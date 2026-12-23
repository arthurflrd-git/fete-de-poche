#!/usr/bin/env node
/* Lanceur de tests sans navigateur.
 *   node tests/run.js                 → tous les jeux (4 robots) + une soirée complète
 *   node tests/run.js cards 6         → un jeu, N joueurs robots
 *   node tests/run.js cards 3 20      → 20 parties
 * Charge core.js + les jeux (site/js/games/*.js) dans un contexte vm avec un DOM factice,
 * simule des parties entières avec les fonctions bot() des jeux, vérifie qu'un classement
 * complet est rendu, que les points sont attribués et qu'aucune exception n'est levée.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const SITE = path.join(__dirname, '..', 'site');

function makeContext() {
  const errors = [];
  const noop = () => {};
  const fakeEl = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : fakeEl()), apply: () => fakeEl(), set: () => true });
  const ctx = {
    console: { log: console.log, warn: noop, error: (...a) => { errors.push(a.map(String).join(' ')); } },
    Math, JSON, Date, setTimeout, clearTimeout, setInterval, clearInterval, performance: { now: () => Date.now() },
    document: fakeEl(), requestAnimationFrame: (f) => setTimeout(f, 16), navigator: {}
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const load = (f) => vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx, { filename: f });
  load('js/themes.js');
  load('js/skins.js');
  load('js/core.js');
  const games = fs.readdirSync(path.join(SITE, 'js', 'games')).filter((f) => f.endsWith('.js'));
  games.forEach((f) => load('js/games/' + f));
  return { ctx, errors, Core: ctx.Core };
}

function simulate(Core, errors, opts) {
  const sent = { meta: 0, g: 0 }, metas = [];
  const io = {
    sendTo: (pid, m) => { sent[m.t === 'meta' ? 'meta' : 'g']++; },
    broadcast: (m) => { sent.meta++; metas.push(m); }
  };
  const s = Core.createSession(io);
  const seenThemes = new Set();
  const players = [];
  for (let i = 0; i < opts.n; i++) players.push({ pid: i === 0 ? 'h' : 'b' + i, name: 'Robot' + i, color: '#f00', avatar: 'rond', connected: true, bot: true });
  s.setPlayers(players);
  const ok = s.start(opts.start);
  if (!ok) throw new Error('start a échoué : ' + s.error);
  const DT = 0.05, MAX = opts.maxSim || 60 * 40;
  let t = 0, rounds = [];
  let lastRes = null;
  while (s.phase !== 'final' && t < MAX) {
    s.tick(DT); t += DT;
    if (s.phase === 'game' && !s.theme) throw new Error('aucun thème transmis au jeu');
    if (s.lastResult && s.lastResult !== lastRes) { lastRes = s.lastResult; rounds.push({ ...lastRes, t: Math.round(t) }); }
    if (opts.kickAt && t >= opts.kickAt && !opts._kicked && s.phase === 'game') {
      opts._kicked = true; s.setPlayers(players.filter((p) => p.pid !== 'b2'));
    }
  }
  if (s.lastResult && s.lastResult !== lastRes) rounds.push({ ...s.lastResult, t: Math.round(t) });
  if (s.phase !== 'final') throw new Error('pas terminé après ' + MAX + ' s simulées (phase ' + s.phase + ', jeu ' + s.gid + ')');
  const pids = s.players.map((p) => p.pid);
  rounds.forEach((r) => {
    const set = new Set(r.ranking);
    if (set.size !== r.ranking.length) throw new Error('classement avec doublons ' + r.ranking);
    pids.forEach((p) => { if (!set.has(p)) throw new Error('classement incomplet pour ' + r.gid + ' : ' + p + ' absent'); });
    if (r.points[r.ranking[0]] !== 10) throw new Error('le 1er devrait avoir 10 points');
  });
  const total = Object.values(s.scores).reduce((a, b) => a + b, 0);
  if (!total) throw new Error('aucun point attribué');
  if (errors.length) throw new Error('erreurs console : ' + errors.slice(0, 3).join(' | '));
  if (!sent.g) throw new Error('aucun snapshot envoyé');
  return { rounds, scores: s.scores, simSeconds: Math.round(t), sent };
}

function unitCards(Core) {
  const g = Core.games.cards;
  const deck = g._test.makeDeck();
  if (deck.length !== 108) throw new Error('paquet : ' + deck.length + ' cartes au lieu de 108');
  // règle « Dernière ! »
  const st = g.hostInit([{ pid: 'a', name: 'A' }, { pid: 'b', name: 'B' }]);
  st.order = ['a', 'b']; st.turn = 0; st.pending = 0;
  st.hands.a = [{ id: 900, c: 'fr', v: '5' }, { id: 901, c: 'fr', v: '6' }];
  st.discard.push({ id: 902, c: 'fr', v: '1' }); st.color = 'fr';
  g.hostInput(st, 'a', { t: 'play', id: 900 });
  if (st.hands.a.length !== 1 || !st.vuln || st.vuln.pid !== 'a') throw new Error('vulnérabilité non posée');
  g.hostInput(st, 'b', { t: 'catch' });
  if (st.hands.a.length !== 1) throw new Error('« Pris ! » accepté avant 3 s');
  for (let i = 0; i < 70; i++) g.hostTick(st, 0.05);
  g.hostInput(st, 'b', { t: 'catch' });
  if (st.hands.a.length !== 3) throw new Error('« Pris ! » après 3 s : A devrait avoir 3 cartes, a ' + st.hands.a.length);
  // cumul +2
  const s2 = g.hostInit([{ pid: 'a', name: 'A' }, { pid: 'b', name: 'B' }, { pid: 'c', name: 'C' }]);
  s2.order = ['a', 'b', 'c']; s2.turn = 0; s2.dir = 1;
  s2.discard.push({ id: 910, c: 'me', v: '3' }); s2.color = 'me';
  s2.hands.a.push({ id: 911, c: 'me', v: '+2' }); s2.hands.b.push({ id: 912, c: 'la', v: '+2' });
  const nc = s2.hands.c.length;
  g.hostInput(s2, 'a', { t: 'play', id: 911 });
  g.hostInput(s2, 'b', { t: 'play', id: 912 });
  if (s2.pending !== 4) throw new Error('cumul +2 : attendu 4, obtenu ' + s2.pending);
  g.hostInput(s2, 'c', { t: 'draw' });
  if (s2.hands.c.length !== nc + 4 || s2.order[s2.turn] !== 'a') throw new Error('pioche du cumul incorrecte');
  // minuteur 20 s → pioche auto
  const before = s2.hands.a.length;
  for (let i = 0; i < 20 / 0.05 + 2; i++) g.hostTick(s2, 0.05);
  if (s2.hands.a.length !== before + 1) throw new Error('pas de pioche automatique après 20 s');
  console.log('  ✓ tests unitaires Couleurs folles (paquet, Dernière/Pris, cumul +2, minuteur)');
}

function unitReflex(Core) {
  const g = Core.games.reflex;
  const st = g.hostInit([{ pid: 'a' }, { pid: 'b' }]);
  let guard = 0; while (st.phase !== 'go' && guard++ < 400) g.hostTick(st, 0.05);
  // b arrive en premier sur le réseau mais avec un temps mesuré plus long : a doit gagner
  g.hostInput(st, 'b', { t: 'tap', r: st.round, ms: 300 });
  g.hostInput(st, 'a', { t: 'tap', r: st.round, ms: 250 });
  g.hostTick(st, 0.05);
  if (st.scores.a !== 3 || st.scores.b !== 2) throw new Error('équité réflexes : ' + JSON.stringify(st.scores));
  const s2 = g.hostInit([{ pid: 'a' }, { pid: 'b' }]);
  while (s2.phase !== 'wait') g.hostTick(s2, 0.05);
  g.hostInput(s2, 'a', { t: 'tap', r: s2.round, early: true });
  while (s2.phase !== 'result') { if (s2.phase === 'go') g.hostInput(s2, 'b', { t: 'tap', r: s2.round, ms: 400 }); g.hostTick(s2, 0.05); }
  if (s2.scores.a !== -1) throw new Error('faux départ non pénalisé');
  console.log('  ✓ tests unitaires Réflexes (équité par temps mesuré, faux départ)');
}

function unitParty(Core) {
  // mini-jeux de fête (PartyKit) : règles clés
  const P = Core.games.patate, st = P.hostInit([{ pid: 'a' }, { pid: 'b' }, { pid: 'c' }, { pid: 'd' }]);
  while (st.ph !== 'play') P.hostTick(st, 0.05);
  st.holder = 'a'; st.cd = 0; st.from = 'b';
  P.hostInput(st, 'c', { t: 'pass', to: 'd' }); if (st.fly) throw new Error('patate : un non-porteur a pu passer');
  P.hostInput(st, 'a', { t: 'pass', to: 'b' }); if (st.fly) throw new Error('patate : renvoi direct accepté');
  P.hostInput(st, 'a', { t: 'pass', to: 'c' }); if (!st.fly || st.fly.to !== 'c') throw new Error('patate : passe refusée');
  const B = Core.games.ballons, sb = B.hostInit([{ pid: 'a' }, { pid: 'b' }]);
  while (sb.ph !== 'play') B.hostTick(sb, 0.05);
  const list = B._test.sched(sb.seed), late = list[list.length - 1];
  B.hostInput(sb, 'a', { t: 'pop', id: late.id }); if (sb.sc.a !== 0) throw new Error('ballons : ballon pas encore à l\u2019écran accepté');
  for (let i = 0; i < 40; i++) B.hostTick(sb, 0.05);
  const vis = list.find((b) => b.type === 0 && b.t0 < 1.8);
  B.hostInput(sb, 'a', { t: 'pop', id: vis.id }); B.hostInput(sb, 'a', { t: 'pop', id: vis.id });
  if (sb.sc.a !== 1) throw new Error('ballons : score ' + sb.sc.a + ' au lieu de 1 (double éclatement ?)');
  const F = Core.games.fragile, sf = F.hostInit([{ pid: 'a' }, { pid: 'b' }]);
  while (sf.ph !== 'play') F.hostTick(sf, 0.05);
  sf.pl.a.x = -1; F.hostTick(sf, 0.05); if (sf.pl.a.st === 0) throw new Error('fragile : hors grille sans tomber');
  const T = Core.games.tresor, m = T._test.makeMap(12345);
  const seen = new Set(), q = [[1, 1]]; seen.add('1,1');
  while (q.length) { const [x, y] = q.shift(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const k = (x + dx) + ',' + (y + dy); if (!seen.has(k) && m.g[y + dy] && m.g[y + dy][x + dx] === 0) { seen.add(k); q.push([x + dx, y + dy]); } }); }
  if (seen.size !== m.floor.length) throw new Error('trésor : donjon non connexe');
  return 'patate (passes), ballons (validation), fragile (chute), trésor (donjon connexe)';
}

function unitParcours(Core, ctx) {
  const g = Core.games.parcours, W = ctx.ParcoursWorld;
  const pl = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
  // chute dans le vide → réapparition au dernier point de contrôle
  const st = g.hostInit(pl(2), { seed: 12345 });
  for (let i = 0; i < 80; i++) g.hostTick(st, 0.05);
  if (st.ph !== 'run') throw new Error('compte à rebours non terminé');
  const p = st.P.p0, c = st.c;
  p.cp = 2; p.x = 30; p.y = c.cps[2].y + 1; p.z = c.cps[2].z; p.vx = p.vy = p.vz = 0; p.gr = false;
  const rs = p.rs;
  for (let i = 0; i < 60 && p.rs === rs; i++) g.hostTick(st, 0.05);
  if (p.rs !== rs + 1 || p.falls !== 1) throw new Error('pas de réapparition après une chute');
  if (Math.abs(p.z - c.cps[2].z) > 2 || Math.abs(p.y - c.cps[2].y) > 0.01 || Math.abs(p.x) > 3) throw new Error('réapparition hors du point de contrôle : ' + [p.x, p.y, p.z].map((x) => x.toFixed(2)));
  // la physique tient debout : rester immobile sur le départ ne fait pas tomber
  const q = st.P.p1; const y0 = q.y;
  for (let i = 0; i < 40; i++) g.hostTick(st, 0.05);
  if (q.falls || Math.abs(q.y - y0) > 0.01) throw new Error('un joueur immobile tombe du départ');
  // coup d'épaule : projette un voisin
  const s2 = g.hostInit(pl(2), { seed: 7 });
  for (let i = 0; i < 80; i++) g.hostTick(s2, 0.05);
  const a = s2.P.p0, b = s2.P.p1; a.x = 0; a.z = 0; a.yaw = 0; b.x = 0; b.z = 0.9;
  g.hostInput(s2, 'p0', { t: 'i', x: 0, z: 0, j: 0, p: 1 });
  g.hostTick(s2, 0.05);
  if (!(b.vz > 3) || b.hk !== 1) throw new Error('le coup d\u2019épaule ne pousse pas');
  // course complète avec robots : classement complet, au moins un arrivé, snapshot léger
  let finishers = 0, maxSnap = 0;
  for (let k = 0; k < 3; k++) {
    const s3 = g.hostInit(pl(8), { seed: 1000 + k }); let res = null, t = 0;
    while (!res && t < 200) {
      for (const id of s3.pids) { const sn = g.snapshot(s3, id); maxSnap = Math.max(maxSnap, JSON.stringify(sn).length); const m = g.bot(sn, id); if (m) g.hostInput(s3, id, m); }
      res = g.hostTick(s3, 0.05); t += 0.05;
    }
    if (!res || res.ranking.length !== 8 || new Set(res.ranking).size !== 8) throw new Error('classement incomplet');
    finishers += s3.fin.length;
    if (s3.fin.length && res.ranking[0] !== s3.fin[0]) throw new Error('le premier arrivé n\u2019est pas 1er');
  }
  if (!finishers) throw new Error('aucun robot n\u2019a fini le parcours');
  if (maxSnap > 4000) throw new Error('snapshot trop gros : ' + maxSnap);
  // déterminisme du parcours (hôte et client régénèrent le même)
  if (JSON.stringify(W.build(4242).boxes.slice(0, 40)) !== JSON.stringify(W.build(4242).boxes.slice(0, 40))) throw new Error('parcours non déterministe');
  return 'chute → point de contrôle, coup d\u2019épaule, ' + finishers + '/24 robots arrivés, snapshot max ' + maxSnap + ' o';
}

function unitSkinsThemes(ctx) {
  const { Skins, Themes } = ctx;
  if (Skins.SKINS.length < 12) throw new Error('il faut 12 skins');
  Skins.SKINS.forEach((s) => { const svg = Skins.svg(s.id, '#3A86FF', 40); if (!/^<svg/.test(svg) || svg.length < 200) throw new Error('SVG du skin ' + s.id); });
  // faux THREE minimal pour vérifier que makeSkin3D construit un groupe sans planter
  class V { set() { return this; } }
  class Obj { constructor() { this.position = new V(); this.scale = new V(); this.rotation = { x: 0, y: 0, z: 0 }; this.children = []; } add(c) { this.children.push(c); } }
  const geo = function () {};
  const THREE = { Group: Obj, Mesh: class extends Obj { constructor(g, m) { super(); this.material = m; } }, Color: function (c) { this.c = c; },
    MeshLambertMaterial: function (o) { this.o = o; }, SphereGeometry: geo, ConeGeometry: geo, BoxGeometry: geo, CylinderGeometry: geo, TorusGeometry: geo };
  Skins.SKINS.forEach((s) => { const g = Skins.makeSkin3D(THREE, { skin: s.id, color: '#FF5D5D' }); if (g.children.length < 4 || !g.userData.body) throw new Error('3D du skin ' + s.id); });
  if (Themes.THEMES.length < 6) throw new Error('il faut au moins 6 thèmes');
  Themes.THEMES.forEach((t) => { ['sky', 'ground', 'accent', 'ink', 'fog', 'hazard'].forEach((k) => { if (!/^#[0-9A-Fa-f]{6}$/.test(t.palette[k])) throw new Error('palette ' + t.id + '.' + k); }); t.deco.forEach((d) => { if (Themes.DECO_NAMES.indexOf(d) < 0) throw new Error('déco inconnue ' + d); }); });
  if (!Themes.resolve('random').id || Themes.resolve('noel').id !== 'noel') throw new Error('Themes.resolve');
  return Skins.SKINS.length + ' skins (SVG + 3D), ' + Themes.THEMES.length + ' thèmes';
}

function unitKart(Core) {
  const g = Core.games.kart, K = g._test;
  const race = (circuit, n, theme) => {
    const pl = []; for (let i = 0; i < n; i++) pl.push({ pid: 'k' + i });
    const st = g.hostInit(pl, { circuit, theme: { id: theme || 'foret' } });
    let res = null, t = 0;
    while (!res && t < 400) { pl.forEach((p) => { const m = g.bot(g.snapshot(st, p.pid), p.pid); if (m) g.hostInput(st, p.pid, m); }); res = g.hostTick(st, 0.05); t += 0.05; }
    if (!res) throw new Error(circuit + ' : course non terminée');
    if (res.ranking.length !== n || new Set(res.ranking).size !== n) throw new Error(circuit + ' : classement ' + res.ranking);
    const fins = res.ranking.map((pid) => st.karts.find((k) => k.pid === pid).fin).filter((f) => f);
    for (let i = 1; i < fins.length; i++) if (fins[i] < fins[i - 1]) throw new Error(circuit + ' : ordre d’arrivée incohérent');
    if (fins.length < n - 1) throw new Error(circuit + ' : seulement ' + fins.length + '/' + n + ' robots à l’arrivée');
    if (JSON.stringify(g.snapshot(st, 'k0')).length > 4096) throw new Error('snapshot trop gros');
    return Math.round(fins[0]);
  };
  const times = K.CIRCUIT_IDS.map((c, i) => c + ' ' + race(c, i === 1 ? 8 : 4, ['noel', 'espace', 'plage'][i]) + ' s');
  // circuits : pas de chevauchement sauf le pont du huit (dénivelé > 5)
  K.CIRCUIT_IDS.forEach((c) => {
    const T = K.track(c);
    for (let i = 0; i < T.N; i += 2) for (let j = i + 30; j < T.N - 30 + i && j < T.N; j += 2) {
      const a = T.p[i], b = T.p[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) < 2 * K.C.WALL + 1 && Math.abs(a.y - b.y) < 5) throw new Error(c + ' : tronçons qui se chevauchent ' + i + '/' + j);
    }
  });
  // passage sous le pont : le kart du bas reste en bas
  const T8 = K.track('huit'), E = K.env('foret');
  let low = 0; for (let i = 0; i < T8.N; i++) if (T8.p[i].y < T8.p[low].y) low = i;
  const q = K.posAt(T8, T8.p[low].s - 30, 0);
  const kk = { x: q.x, z: q.z, y: q.y, vy: 0, h: q.h, vx: Math.sin(q.h) * 25, vz: Math.cos(q.h) * 25, air: false, si: q.si, ts: 0, prog: 0, dd: 0, dc: 0, dl: 0, tb: 0, sp: 0, mg: 0, shd: 0, mgT: 0, auto: true, lane: 0 };
  K.locate(T8, kk);
  for (let i = 0; i < 120; i++) { K.stepKart(kk, null, 1 / 60, T8, E); if (kk.y > 3) throw new Error('le kart est monté sur le pont au croisement'); }
  // objets
  const st = g.hostInit([{ pid: 'a' }, { pid: 'b' }], { circuit: 'anneau', theme: { id: 'foret' } });
  for (let i = 0; i < 80; i++) g.hostTick(st, 0.05);
  const A = st.karts[0], Bk = st.karts[1];
  g.hostInput(st, 'a', { t: 'in', s: 'x', b: {}, d: 5 }); g.hostInput(st, 'a', null); g.hostInput(st, 'zz', { t: 'use' });
  if (A.inp.s !== 0) throw new Error('entrée invalide non filtrée');
  A.item = 'turbo'; g.hostInput(st, 'a', { t: 'use' });
  let vmax = 0;
  for (let i = 0; i < 25; i++) { const m = g.bot(g.snapshot(st, 'a'), 'a'); if (m && m.t === 'in') g.hostInput(st, 'a', m); g.hostTick(st, 0.05); vmax = Math.max(vmax, Math.hypot(A.vx, A.vz)); }
  if (vmax <= K.C.MAXS + 1) throw new Error('turbo sans effet : ' + vmax);
  Bk.shd = 5; st.oils.push({ id: 99, x: Bk.x, z: Bk.z, y: Bk.y, t: 10, arm: 0 }); g.hostTick(st, 0.05);
  if (Bk.sp > 0 || Bk.shd > 0) throw new Error('le bouclier n’a pas protégé');
  st.oils.push({ id: 98, x: Bk.x, z: Bk.z, y: Bk.y, t: 10, arm: 0 }); g.hostTick(st, 0.05);
  if (!(Bk.sp > 0)) throw new Error('la flaque n’a pas fait glisser');
  // fusée vers le kart devant
  for (let i = 0; i < 40; i++) g.hostTick(st, 0.05);
  const back = st.karts.slice().sort((x, y) => x.prog - y.prog)[0], front = st.karts.find((k) => k !== back);
  front.shd = 0; front.sp = 0; back.item = 'fusee'; back.sp = 0; g.hostInput(st, back.pid, { t: 'use' });
  let hitOk = false; for (let i = 0; i < 160 && !hitOk; i++) { g.hostTick(st, 0.05); if (front.sp > 0) hitOk = true; }
  if (!hitOk) throw new Error('la fusée n’a pas touché le kart de devant');
  // tour : reculer sur la ligne ne compte pas
  const s2 = g.hostInit([{ pid: 'a' }, { pid: 'b' }], { circuit: 'anneau' });
  const k2 = s2.karts[0]; s2.t = 0.01;
  k2.h += Math.PI; k2.inp = { s: 0, b: 0, d: 0 };
  for (let i = 0; i < 100; i++) g.hostTick(s2, 0.05);
  if (k2.lap !== 1 || k2.prog > 0) throw new Error('marche arrière : tour compté (' + k2.lap + ', ' + k2.prog + ')');
  return 'courses ' + times.join(', ') + ' ; objets, pont, tours OK';
}

function unitCoreFeatures(Core) {
  // options de jeu : déclarées par le jeu, filtrées, fusionnées dans opts de hostInit
  const kart = Core.games.kart;
  if (!kart.options.length || kart.options[0].id !== 'circuit') throw new Error('kart : option circuit absente');
  if (JSON.stringify(Core.gameOptions('kart', { circuit: 'huit', x: 1 })) !== '{"circuit":"huit"}') throw new Error('gameOptions ne filtre pas');
  if (Object.keys(Core.gameOptions('kart', { circuit: 'lune' })).length) throw new Error('valeur inconnue acceptée');
  let seen = null;
  const prev = kart.hostInit;
  kart.hostInit = function (pl, o) { seen = o; return prev.call(this, pl, o); };
  try {
    const mk = () => { const s = Core.createSession({ sendTo() {}, broadcast() {} }); s.setPlayers([{ pid: 'h', name: 'A', connected: true, bot: true }, { pid: 'b1', name: 'B', connected: true, bot: true }]); return s; };
    let s = mk(); s.start({ mode: 'single', gid: 'kart', gopts: { kart: { circuit: 'huit' } } });
    if (!seen || seen.circuit !== 'huit' || seen.gopts) throw new Error('circuit non transmis à hostInit : ' + JSON.stringify(seen && seen.circuit));
    if (s.state.c !== 'huit') throw new Error('le kart n’a pas pris le circuit choisi (' + s.state.c + ')');
    s = mk(); s.start({ mode: 'single', gid: 'kart', gopts: { kart: { circuit: 'random' } } });
    if ('circuit' in seen) throw new Error('« Aléatoire » devrait laisser le jeu tirer');
    s = mk(); s.start({ mode: 'single', gid: 'kart', gopts: { kart: { circuit: '<script>' } } });
    if ('circuit' in seen) throw new Error('valeur invalide transmise');
    // via la commande réseau de l'hôte
    s = mk(); s.input('h', { _core: 'start', opts: { mode: 'single', gid: 'kart', gopts: { kart: { circuit: 'col' } } } });
    if (seen.circuit !== 'col') throw new Error('_core start : options perdues');
  } finally { kart.hostInit = prev; }
  // orientation : parcours jouable dans les deux sens, kart en paysage
  if (Core.games.parcours.orient !== 'any') throw new Error('parcours devrait être orient:any');
  const s = Core.createSession({ sendTo() {}, broadcast() {} });
  s.setPlayers([{ pid: 'h', name: 'A', connected: true, bot: true }, { pid: 'b1', name: 'B', connected: true, bot: true }]);
  s.start({ mode: 'single', gid: 'parcours' });
  if (s.meta.orient !== 'any') throw new Error('meta.orient = ' + s.meta.orient);
  // un jeu sans options : tableau vide, options mal formées ignorées
  const g = Core.registerGame({ id: '_t', n: 'T', hostInit: () => ({}), hostInput() {}, hostTick: () => ({ ranking: [] }), snapshot: () => ({}), mount() {}, render() {}, options: [{ id: 'a' }, { id: 'b', n: 'B', choices: [[1, 'un']] }] });
  if (g.options.length !== 1) throw new Error('options mal formées non filtrées');
  delete Core.games._t; Core.order.splice(Core.order.indexOf('_t'), 1);
  return 'options (circuit), orient:any OK';
}

function unitNet() {
  const mk = (search) => {
    const sent = [];
    const c = { console: { log() {}, warn() {}, error() {} }, Math, JSON, Date, setTimeout, clearTimeout, setInterval, clearInterval, URLSearchParams, location: { search } };
    c.globalThis = c; c.window = c; vm.createContext(c);
    vm.runInContext(fs.readFileSync(path.join(SITE, 'js/net.js'), 'utf8'), c, { filename: 'net.js' });
    return { Net: c.Net, sent };
  };
  // horloge de l'hôte estimée par le ping
  let { Net } = mk('');
  if (Net.LAG !== 0) throw new Error('lag sans paramètre');
  Net.mode = 'client';
  const now = Date.now();
  Net._onPong({ ts: now - 100, ht: now - 50 + 5000 }); // l'hôte a répondu à mi-chemin
  if (Math.abs(Net.clockOffset() - 5000) > 15) throw new Error('décalage ' + Net.clockOffset());
  Net._onPong({ ts: Date.now() - 400, ht: Date.now() + 9000 }); // échange lent : ignoré
  if (Math.abs(Net.clockOffset() - 5000) > 15) throw new Error('un ping lent a faussé l’horloge : ' + Net.clockOffset());
  if (Math.abs(Net.hostNow() - Date.now() - Net.clockOffset()) > 5) throw new Error('hostNow');
  Net.mode = 'host'; if (Math.abs(Net.hostNow() - Date.now()) > 5) throw new Error('hostNow sur l’hôte');
  // ?lag= : envois retardés, ordre conservé
  ({ Net } = mk('?lag=120'));
  if (Net.LAG !== 120) throw new Error('LAG = ' + Net.LAG);
  const got = [], t0 = Date.now();
  const conn = { open: true, send: (o) => got.push([o.i, Date.now() - t0]) };
  for (let i = 0; i < 20; i++) Net._rawSend(conn, { i });
  return new Promise((res, rej) => setTimeout(() => {
    if (got.length !== 20) return rej(new Error(got.length + ' messages reçus sur 20'));
    if (got.some((g, i) => g[0] !== i)) return rej(new Error('ordre non conservé'));
    if (got[0][1] < 70) return rej(new Error('pas de retard (' + got[0][1] + ' ms)'));
    res('horloge hôte, ?lag=120 (1er reçu à ' + got[0][1] + ' ms, ordre OK)');
  }, 400));
}

function unitStaticSite() {
  // GitHub Pages sert le site sous /<dépôt>/ : aucun chemin absolu, et chaque fichier référencé doit exister
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|data:|#|mailto:)/.test(u));
  const bad = refs.filter((u) => u.startsWith('/'));
  if (bad.length) throw new Error('chemins absolus : ' + bad.join(', '));
  const missing = refs.filter((u) => !fs.existsSync(path.join(SITE, u.split('?')[0])));
  if (missing.length) throw new Error('fichiers manquants : ' + missing.join(', '));
  const games = fs.readdirSync(path.join(SITE, 'js', 'games')).filter((f) => f.endsWith('.js'));
  const notLinked = games.filter((f) => refs.indexOf('js/games/' + f) < 0);
  if (notLinked.length) throw new Error('jeux non branchés dans index.html : ' + notLinked.join(', '));
  const man = JSON.parse(fs.readFileSync(path.join(SITE, 'manifest.webmanifest'), 'utf8'));
  man.icons.forEach((i) => { if (i.src.startsWith('/') || !fs.existsSync(path.join(SITE, i.src))) throw new Error('icône du manifeste : ' + i.src); });
  ['js', 'css'].forEach((d) => {
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) return walk(f);
      const t = fs.readFileSync(f, 'utf8');
      const m = t.match(/(?:url\(\s*['"]?|(?:src|href)\s*=\s*['"])\/(?!\/)[\w-]/);
      if (m) throw new Error('chemin absolu dans ' + path.relative(SITE, f) + ' : ' + m[0]);
    });
    walk(path.join(SITE, d));
  });
  return refs.length + ' fichiers locaux, tous relatifs et présents ; manifeste OK';
}

async function main() {
  const [gameArg, nArg, repArg] = process.argv.slice(2);
  const { Core, errors, ctx } = makeContext();
  let fail = 0;
  const run = (label, fn) => { try { const r = fn(); if (r && r.then) return r.then((x) => console.log('  ✓ ' + label + ' — ' + x), (e) => { fail++; console.log('  ✗ ' + label + ' : ' + e.message); }); console.log('  ✓ ' + label + (r ? ' — ' + r : '')); } catch (e) { fail++; console.log('  ✗ ' + label + ' : ' + e.message); errors.length = 0; } };
  const ids = gameArg && gameArg !== 'all' ? [gameArg] : Core.order;
  console.log('Jeux chargés : ' + Core.order.join(', '));
  if (!gameArg || gameArg === 'all') {
    run('site statique : chemins relatifs, manifeste', () => unitStaticSite());
    run('cœur : options de jeu, orientation', () => unitCoreFeatures(Core));
    await run('réseau : horloge hôte, latence simulée', () => unitNet());
    run('skins et thèmes', () => unitSkinsThemes(ctx));
    run('unitaires cards', () => unitCards(Core));
    run('unitaires reflex', () => unitReflex(Core));
    if (Core.games.kart) run('unitaires kart', () => unitKart(Core));
    if (Core.games.parcours) run('unitaires parcours', () => unitParcours(Core, ctx));
    if (Core.games.patate && Core.games.ballons && Core.games.fragile && Core.games.tresor) run('unitaires mini-jeux de fête', () => unitParty(Core));
  }
  const counts = nArg ? [+nArg] : [2, 4, 8];
  const reps = +repArg || 3;
  ids.forEach((id) => {
    if (!Core.games[id]) { fail++; console.log('  ✗ jeu inconnu ' + id); return; }
    counts.forEach((n) => {
      for (let k = 0; k < reps; k++) {
        run(id + ' — ' + n + ' joueurs #' + (k + 1), () => {
          const r = simulate(Core, errors, { n, start: { mode: 'single', gid: id } });
          return 'fini en ' + r.simSeconds + ' s simulées, 1er : ' + r.rounds[0].ranking[0] + ', snapshots : ' + r.sent.g;
        });
      }
    });
    run(id + ' — exclusion d\u2019un joueur en cours de partie', () => {
      const r = simulate(Core, errors, { n: 4, start: { mode: 'single', gid: id }, kickAt: 8 });
      return 'classement ' + r.rounds[0].ranking.join(',');
    });
  });
  if (!gameArg || gameArg === 'all') {
    run('soirée complète (tous les jeux, 5 joueurs)', () => {
      const r = simulate(Core, errors, { n: 5, start: { mode: 'party', count: 0 } });
      return r.rounds.map((x) => x.gid).join(' → ') + ' ; scores ' + JSON.stringify(r.scores);
    });
    run('soirée en 5 manches (jeux répétés)', () => {
      const r = simulate(Core, errors, { n: 3, start: { mode: 'party', count: 5 } });
      if (r.rounds.length !== 5) throw new Error(r.rounds.length + ' manches');
      return r.rounds.map((x) => x.gid).join(' → ');
    });
  }
  console.log(fail ? '\n' + fail + ' échec(s)' : '\nTout est vert.');
  process.exit(fail ? 1 : 0);
}
main();
