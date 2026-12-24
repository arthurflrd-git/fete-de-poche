#!/usr/bin/env node
/* Lanceur de tests sans navigateur.
 *   node tests/run.js                 → tous les jeux (4 robots) + une soirée complète
 *   node tests/run.js cards 6         → un jeu, N joueurs robots
 *   node tests/run.js cards 3 20      → 20 parties
 *   node tests/run.js golf 4 3        → ne charge QUE les fichiers de ce jeu (catalogue.js)
 *   Tests propres à un jeu : tests/jeux/<id>.test.js ; tout lancer en parallèle : node tests/tout.js
 * Charge core.js + les jeux (site/js/games/*.js) dans un contexte vm avec un DOM factice,
 * simule des parties entières avec les fonctions bot() des jeux, vérifie qu'un classement
 * complet est rendu, que les points sont attribués et qu'aucune exception n'est levée.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const SITE = path.join(__dirname, '..', 'site');

// only : ids des jeux à charger (sinon tout le catalogue)
// Hasard reproductible : mêmes tirages à chaque lancement, ici comme sur GitHub, pour qu'un échec puisse être rejoué.
// GRAINE=7 node tests/run.js … choisit une autre série ; GRAINE=hasard rend de vrais tirages (à lancer de temps en temps).
if (process.env.GRAINE !== 'hasard') {
  let a = (+process.env.GRAINE || 20261224) >>> 0;
  Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function makeContext(only) {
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
  load('js/catalogue.js');
  load('js/plateau.js');
  load('js/core.js');
  load('js/trophees.js');
  // mêmes fichiers et même ordre que js/loader.js dans le navigateur
  const C = ctx.Catalogue, done = {}, absents = [];
  C.GAMES.filter((g) => !only || only.indexOf(g.id) >= 0).forEach((g) => C.files(g.id).forEach((x) => {
    if (!x.js || done[x.js]) return; done[x.js] = 1;
    if (fs.existsSync(path.join(SITE, x.js))) load(x.js); else absents.push(x.js);
  }));
  return { ctx, errors, Core: ctx.Core, Catalogue: C, absents };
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
  const DT = 0.05, MAX = opts.maxSim || 60 * 90;
  let t = 0, rounds = [];
  let lastRes = null;
  while (s.phase !== 'final' && t < MAX) {
    s.tick(DT); t += DT;
    if (s.phase === 'game' && !s.theme) throw new Error('aucun thème transmis au jeu');
    if (s.lastResult && s.lastResult !== lastRes) { lastRes = s.lastResult; rounds.push({ ...lastRes, t: Math.round(t) }); }
    // coupure réseau d'un joueur (il ne répond plus), puis retour éventuel
    if (opts.offAt && s.phase === 'game' && !opts._off && (opts._g = (opts._g || 0) + DT) >= opts.offAt) { opts._off = true; s.setPlayers(s.players.map((p) => p.pid === 'b1' ? { ...p, bot: false, connected: false } : p)); }
    if (opts.backAt && opts._off && !opts._back && (opts._g2 = (opts._g2 || 0) + DT) >= opts.backAt) { opts._back = true; s.setPlayers(s.players.map((p) => p.pid === 'b1' ? { ...p, bot: true, connected: true } : p)); }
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
    if (r.skipped) throw new Error(r.gid + ' : manche annulée (plantage du jeu ?)');
    if (r.coop) {
      const p = r.ranking.map((x) => r.points[x]);
      if (new Set(p).size !== 1) throw new Error('jeu coopératif : points différents ' + p);
      if (!(r.coop.stars >= 0 && r.coop.stars <= 3)) throw new Error('étoiles : ' + r.coop.stars);
    } else if (r.points[r.ranking[0]] !== 10) throw new Error('le 1er devrait avoir 10 points');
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
  // reculer de force sur la ligne (vitesse imposée vers l'arrière à chaque pas)
  const T2 = K.track('anneau');
  for (let i = 0; i < 90; i++) {
    const P2 = T2.p[k2.si]; k2.vx = -P2.tx * 20; k2.vz = -P2.tz * 20; k2.h = P2.h;
    K.stepKart(k2, { s: 0 }, 1 / 60, T2, s2.E);
  }
  if (k2.lap !== 1 || k2.prog > 0) throw new Error('marche arrière : tour compté (' + k2.lap + ', ' + k2.prog + ')');
  // kart retourné : l'aide le remet dans le bon sens tout seul
  k2.h += Math.PI; k2.vx = k2.vz = 0; k2.inp = { s: 0 };
  for (let i = 0; i < 60; i++) g.hostTick(s2, 0.05);
  if (Math.cos(K.wrapA(k2.h - T2.p[k2.si].h)) < 0.9) throw new Error('kart retourné non remis dans le bon sens');
  if (k2.lap !== 1) throw new Error('kart retourné : tour compté');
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

function unitStaticSite(Catalogue) {
  // GitHub Pages sert le site sous /<dépôt>/ : aucun chemin absolu, et chaque fichier référencé doit exister
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|data:|#|mailto:)/.test(u));
  const bad = refs.filter((u) => u.startsWith('/'));
  if (bad.length) throw new Error('chemins absolus : ' + bad.join(', '));
  const missing = refs.filter((u) => !fs.existsSync(path.join(SITE, u.split('?')[0])));
  if (missing.length) throw new Error('fichiers manquants : ' + missing.join(', '));
  // chaque fichier de jeu est déclaré au catalogue, et chaque fichier déclaré existe (code, CSS, illustration)
  const games = fs.readdirSync(path.join(SITE, 'js', 'games')).filter((f) => f.endsWith('.js'));
  const decl = new Set(); Catalogue.GAMES.forEach((g) => Catalogue.files(g.id).forEach((x) => decl.add(x.js || x.css)));
  const notLinked = games.filter((f) => !decl.has('js/games/' + f));
  if (notLinked.length) throw new Error('fichiers de jeu absents de catalogue.js : ' + notLinked.join(', '));
  const lost = [...decl].filter((f) => !fs.existsSync(path.join(SITE, f))).concat(Catalogue.visible().map((g) => 'art/' + g.id + '.svg').filter((f) => !fs.existsSync(path.join(SITE, f))));
  if (lost.length) throw new Error('fichiers déclarés au catalogue mais absents : ' + lost.join(', '));
  const vs = new Set([...html.matchAll(/\?v=([\w.-]+)/g)].map((m) => m[1]));
  if (vs.size !== 1 || !vs.has(Catalogue.VERSION)) throw new Error('version différente entre index.html et catalogue.js : lancer node tools/version.js');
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

function unitChevaux(Core) {
  const g = Core.games.chevaux, X = g._test;
  if (X.PATH.length !== 56 || new Set(X.PATH.map((c) => c.join(','))).size !== 56) throw new Error('parcours : 56 cases distinctes attendues');
  for (let i = 0; i < 56; i++) { const a = X.PATH[i], b = X.PATH[(i + 1) % 56]; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) throw new Error('parcours non continu en ' + i); }
  const pl = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
  const roll = (st, d) => { st.ph = 'rolling'; st.die = d; st.wait = 0; g.hostTick(st, 0.05); };
  const tickUntil = (st, f, max = 400) => { for (let i = 0; i < max && !f(); i++) g.hostTick(st, 0.05); };
  // sortie sur 6 seulement, 3 essais quand tout est à l'écurie
  let st = g.hostInit(pl(2)); const A = st.teams[st.turn], who = A.pids[0];
  if (st.N !== 2 || A.h.join() !== '0,-1') throw new Error('partie rapide : 2 chevaux dont un en piste attendus');
  st.teams.forEach((T) => { T.h = [-1, -1]; });
  roll(st, 5); if (st.ph !== 'pass' || st.tries !== 1) throw new Error('un 5 ne doit pas sortir de cheval (ph ' + st.ph + ')');
  tickUntil(st, () => st.ph === 'roll'); if (st.teams[st.turn] !== A) throw new Error('2e essai refusé');
  roll(st, 6); if (st.ph !== 'pick' || st.moves.length !== 2) throw new Error('un 6 doit permettre de sortir');
  g.hostInput(st, 'zz', { t: 'move', h: 0 }); if (A.h[0] !== -1) throw new Error('un intrus a joué');
  g.hostInput(st, who, { t: 'move', h: 0 }); if (A.h[0] !== 0) throw new Error('cheval non sorti');
  // 6 = rejoue
  tickUntil(st, () => st.ph === 'roll'); if (st.teams[st.turn] !== A) throw new Error('le 6 ne fait pas rejouer');
  // sans 6 : au suivant
  roll(st, 2); tickUntil(st, () => st.ph === 'move'); tickUntil(st, () => st.ph === 'roll');
  if (A.h[0] !== 2 || st.teams[st.turn] === A) throw new Error('après un 2, le tour doit passer (pos ' + A.h[0] + ')');
  // capture
  st = g.hostInit(pl(2)); const T0 = st.teams[st.turn], T1 = st.teams[1 - st.turn];
  T0.h = [10, -1]; const gTarget = X.glob(T0.seat, 13);
  T1.h = [((gTarget - X.glob(T1.seat, 0)) + 56) % 56, -1];
  if (X.glob(T1.seat, T1.h[0]) !== gTarget) throw new Error('test capture mal posé');
  roll(st, 3); g.hostInput(st, T0.pids[0], { t: 'move', h: 0 });
  if (T0.h[0] !== 13 || T1.h[0] !== -1) throw new Error('capture : adversaire non renvoyé à l\u2019écurie');
  if (!st.mv || st.mv.cap.length !== 1) throw new Error('capture non signalée au client');
  // entrée exacte dans l'escalier
  st = g.hostInit(pl(2)); const E = st.teams[st.turn];
  E.h = [58, X.HOME];
  roll(st, 4); if (st.ph !== 'pass') throw new Error('dépassement du sommet accepté');
  st.ph = 'roll'; st.turn = st.teams.indexOf(E); st.tries = 0;
  roll(st, 3); tickUntil(st, () => st.fin || st.finished);
  if (!st.finished || st.ranking[0] !== E.pids[0]) throw new Error('arrivée exacte : victoire attendue');
  if (X.legalMoves([{ seat: 0, h: [54] }], 0, 2)[0].to !== 56) throw new Error('le parcours doit mener à l\u2019escalier');
  // minuteur 15 s : jeu automatique
  st = g.hostInit(pl(3)); const rs = st.rs;
  for (let i = 0; i < 15 / 0.05 + 2; i++) g.hostTick(st, 0.05);
  if (st.rs !== rs + 1) throw new Error('pas de lancer automatique après 15 s');
  // 6 joueurs → 3 équipes de 2, les coéquipiers alternent
  st = g.hostInit(pl(6), { partie: 'complete' });
  if (st.teams.length !== 3 || st.teams.some((t) => t.pids.length !== 2) || st.N !== 4) throw new Error('équipes à 6 joueurs');
  const tm = st.teams[st.turn], first = tm.pids[tm.next % 2];
  for (let k = 0; k < 3; k++) { st.tries = 2; roll(st, 3); tickUntil(st, () => st.ph === 'roll'); }
  if (st.teams[st.turn] !== tm || tm.pids[tm.next % 2] === first) throw new Error('le coéquipier devrait jouer au tour suivant de la couleur');
  // exclusion du joueur dont c'est le tour
  st = g.hostInit(pl(3)); const cur = st.teams[st.turn].pids[0];
  g.hostLeave(st, cur); if (st.teams.length !== 2 || st.ph !== 'roll') throw new Error('exclusion du joueur actif');
  g.hostLeave(st, st.teams[0].pids[0]); if (!st.finished || st.ranking.length !== 1) throw new Error('fin quand il ne reste qu\u2019une couleur');
  // parties complètes entre robots (rapide et complète), durée simulée
  const times = [];
  [[2, 'rapide'], [4, 'rapide'], [4, 'complete'], [7, 'rapide']].forEach(([n, partie]) => {
    const s = g.hostInit(pl(n), { partie }); let res = null, t = 0, maxSnap = 0;
    while (!res && t < 3000) {
      s.teams.forEach((T) => T.pids.forEach((id) => { const sn = g.snapshot(s, id); maxSnap = Math.max(maxSnap, JSON.stringify(sn).length); const m = g.bot(sn, id); if (m) g.hostInput(s, id, m); }));
      res = g.hostTick(s, 0.05); t += 0.05;
    }
    if (!res || res.ranking.length !== n || new Set(res.ranking).size !== n) throw new Error(n + ' robots (' + partie + ') : partie non terminée');
    const W = s.teams.find((T) => T.seat === s.winSeat);
    if (!W || (W.h.some((p) => p !== X.HOME) && s.t < s.maxT) || W.pids.indexOf(res.ranking[0]) < 0) throw new Error('vainqueur incohérent');
    if (maxSnap > 4000) throw new Error('snapshot trop gros : ' + maxSnap);
    times.push(n + ' ' + partie + ' ' + Math.round(t) + ' s');
  });
  return '6 pour sortir, rejoue sur 6, capture, sommet exact, minuteur, équipes, exclusion ; ' + times.join(', ');
}

function unitArcade(Core, ctx) {
  // PartyKit.Elim : points = joueurs survécus, +1 au seul survivant ; éliminés au même pas = même rang
  const E = ctx.PartyKit.Elim, P = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i }));
  let st = E.init(P(4), { ready: 0, inter: 0, roundMax: 99, gameS: 99, maxRounds: 1 });
  E.begin(st); st.step = 1; E.kill(st, 'p0'); st.step = 2; E.kill(st, 'p1'); E.kill(st, 'p2'); E.finish(st);
  if (st.sc.p0 !== 0 || st.sc.p1 !== 1 || st.sc.p2 !== 1 || st.sc.p3 !== 4 || st.win !== 'p3' || st.wins.p3 !== 1) throw new Error('Elim points ' + JSON.stringify(st.sc));
  if (E.ranking(st)[0] !== 'p3') throw new Error('Elim classement');
  st.gone.p3 = true; if (E.ranking(st)[3] !== 'p3') throw new Error('Elim : un joueur parti doit être dernier');
  // traînées : foncer dans le mur élimine ; entrées invalides ignorées
  const tr = Core.games.trainees, a = tr.hostInit(P(2), {});
  a.ph = 'play'; a.pt = 0;
  [null, {}, { t: 'turn', d: 7 }, { t: 'dir', d: 'x' }, { t: 'boost', d: NaN }].forEach((m) => tr.hostInput(a, 'p0', m));
  let r = null; for (let i = 0; i < 4000 && !r; i++) r = tr.hostTick(a, 0.05);
  if (!r || r.ranking.length !== 2) throw new Error('traînées : la partie doit finir (murs)');
  const b = tr.hostInit(P(2), {}); b.ph = 'play'; const bk = b.b.p0; bk.x = 3; bk.y = 3; bk.d = 3; bk.pr = 0.99; b.grid[3 * 30 + 2] = 9;
  tr.hostTick(b, 0.05); if (!bk.dead) throw new Error('traînées : traînée percutée sans crash');
  // météores : le bouclier encaisse un impact, sans bouclier on est éliminé
  const mt = Core.games.meteores, c = mt.hostInit(P(3), {}); c.ph = 'play'; c.spawn = 99; c.ispawn = 99;
  const m0 = c.p.p0, m1 = c.p.p1; m0.sh = 1;
  c.m.push({ id: 900, x: m0.x, y: m0.y, r: 1, w: 0.01, t: 0 }, { id: 901, x: m1.x, y: m1.y, r: 1, w: 0.01, t: 0 });
  mt.hostTick(c, 0.05);
  if (m0.dead || m0.sh || !m1.dead) throw new Error('météores : bouclier ' + JSON.stringify([m0.dead, m0.sh, m1.dead]));
  // boules : 3 touches = éliminé, KO au dernier lanceur
  const bo = Core.games.boules, d = bo.hostInit(P(2), {}); d.ph = 'play'; d.ispawn = 99;
  const t0 = d.p.p0, t1 = d.p.p1; d.ob = [];
  for (let k = 0; k < 3; k++) { t0.inv = 0; d.b.push({ id: 800 + k, o: 'p1', x: t0.x - 0.4, y: t0.y, vx: 11, vy: 0, t: 0 }); bo.hostTick(d, 0.05); }
  if (!t0.dead || d.ko.p1 !== 1 || t1.dead) throw new Error('boules : 3 touches ' + JSON.stringify([t0.hp, d.ko]));
  return 'Elim, traînées, météores, boules OK';
}

function unitMonstre(Core) {
  const g = Core.games.monstre, T = g._test, C = T.C;
  const mk = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'm' + i }));
  const toPlay = (st) => { let k = 0; while (st.ph !== 'play' && k++ < 400) g.hostTick(st, 0.05); };
  const solid = (t) => t === 1 || t === 3 || t === 4;
  const free4 = (m, x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => !solid(m.g[b][a]));
  const far = (m, x, y) => m.floor.slice().sort((a, b) => Math.hypot(b[0] - x, b[1] - y) - Math.hypot(a[0] - x, a[1] - y))[0];
  // cartes : connexes, 3 lanternes + 3 cages accessibles
  for (const seed of [1, 777, 4242, 99999, 123456]) {
    const m = T.makeMap(seed), seen = new Set(['8,11']), q = [[8, 11]];
    while (q.length) { const [x, y] = q.pop(); free4(m, x, y).forEach(([a, b]) => { const k = a + ',' + b; if (!seen.has(k)) { seen.add(k); q.push([a, b]); } }); }
    if (seen.size !== m.floor.length) throw new Error('carte ' + seed + ' non connexe');
    if (m.gens.length !== 3 || m.cages.length !== 3) throw new Error('carte ' + seed + ' : lanternes/cages');
    m.gens.concat(m.cages).forEach(([x, y]) => { if (!free4(m, x, y).length) throw new Error('lanterne/cage inaccessible'); });
  }
  // parties complètes de robots : rotation du monstre, classement cohérent avec les points
  const rot = [];
  for (const n of [2, 4, 8]) {
    const st = g.hostInit(mk(n)); let res = null, t = 0;
    while (!res && t < 700) { st.ids.forEach((p) => { const m = g.bot(g.snapshot(st, p), p); if (m) g.hostInput(st, p, m); }); res = g.hostTick(st, 0.05); t += 0.05; }
    if (!res) throw new Error(n + ' joueurs : partie non terminée');
    const want = Math.min(4, n);
    if (st.monHist.length !== want || new Set(st.monHist).size !== want) throw new Error(n + ' joueurs : rotation ' + st.monHist.join(','));
    if (res.ranking.length !== n || new Set(res.ranking).size !== n) throw new Error('classement ' + res.ranking);
    for (let i = 1; i < n; i++) if (st.sc[res.ranking[i]] > st.sc[res.ranking[i - 1]]) throw new Error('classement non trié par points');
    rot.push(n + 'j ' + want + ' monstres distincts');
  }
  // capture puis sauvetage (3 s à côté de la cage, la présence doit être continue)
  const st = g.hostInit(mk(3)); toPlay(st);
  const m = T.makeMap(st.seed), M = st.pl[st.mon], sv = st.ids.filter((p) => p !== st.mon), A = st.pl[sv[0]], B = st.pl[sv[1]];
  A.x = M.x + 0.5; A.y = M.y; g.hostTick(st, 0.05);
  if (A.cag < 0) throw new Error('pas de capture au contact');
  if (st.rs[st.mon] !== C.PTS.catch) throw new Error('points de capture : ' + st.rs[st.mon]);
  const cg = m.cages[A.cag], nb = free4(m, cg[0], cg[1])[0], away = far(m, cg[0], cg[1]);
  M.x = away[0] + 0.5; M.y = away[1] + 0.5; M.ix = M.iy = 0; M.stun = 99;
  B.x = nb[0] + 0.5; B.y = nb[1] + 0.5; B.ix = B.iy = 0;
  const tick = (s, sec) => { for (let i = 0; i < Math.round(sec / 0.05); i++) g.hostTick(s, 0.05); };
  tick(st, 2); if (A.cag < 0) throw new Error('libéré avant 3 s');
  B.x = away[0] + 0.5; B.y = away[1] + 0.5; tick(st, 0.6);
  B.x = nb[0] + 0.5; B.y = nb[1] + 0.5; tick(st, 2); if (A.cag < 0) throw new Error('le sauvetage interrompu a continué');
  tick(st, 1.2); if (A.cag >= 0) throw new Error('pas libéré après 3 s');
  if (st.rescues[sv[1]] !== 1 || st.rs[sv[1]] < C.PTS.rescue) throw new Error('sauvetage non compté');
  if (Math.hypot(A.x - cg[0] - 0.5, A.y - cg[1] - 0.5) > 1.6 || solid(m.g[Math.floor(A.y)][Math.floor(A.x)])) throw new Error('libéré dans un mur');
  // snapshot par joueur : le monstre caché derrière un mur n'est pas envoyé au survivant (et inversement)
  const s2 = g.hostInit(mk(2)); toPlay(s2);
  const m2 = T.makeMap(s2.seed), mon = s2.mon, su = s2.ids.find((p) => p !== mon), P = s2.pl, mi = s2.ids.indexOf(mon), si = s2.ids.indexOf(su);
  let pair = null;
  for (const a of m2.floor) { if (m2.g[a[1]][a[0]] === 2) continue; for (const b of m2.floor) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > 2.5 && d < 5 && !T.los(m2, a[0] + 0.5, a[1] + 0.5, b[0] + 0.5, b[1] + 0.5)) { pair = [a, b]; break; } } if (pair) break; }
  if (!pair) throw new Error('aucune paire derrière un mur trouvée');
  P[mon].x = pair[0][0] + 0.5; P[mon].y = pair[0][1] + 0.5; P[su].x = pair[1][0] + 0.5; P[su].y = pair[1][1] + 0.5;
  P[mon].fa = Math.atan2(P[su].y - P[mon].y, P[su].x - P[mon].x); P[mon].roar = 0; P[su].rev = 0; s2.flash = 0;
  let ss = g.snapshot(s2, su), sm = g.snapshot(s2, mon);
  if (ss.p[mi] !== 0 || ss.fa !== null || JSON.stringify(ss).indexOf(String(P[mon].x) + ',' + String(P[mon].y)) >= 0) throw new Error('position du monstre caché envoyée au survivant');
  if (sm.p[si] !== 0) throw new Error('survivant derrière un mur visible par le monstre');
  if (!sm.p[mi] || !ss.p[si]) throw new Error('chacun doit recevoir sa propre position');
  P[mon].roar = 1; if (!g.snapshot(s2, su).p[mi]) throw new Error('le rugissement devrait révéler le monstre');
  P[mon].roar = 0; s2.flash = 1; if (!g.snapshot(s2, su).p[mi]) throw new Error('une lanterne devrait révéler le monstre'); s2.flash = 0;
  // buisson : invisible au-delà de 2 cases, visible tout près ; cône de vision
  let bush = null;
  for (const b of m2.floor) { if (m2.g[b[1]][b[0]] !== 2) continue; for (const a of m2.floor) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d >= 2.5 && d <= 3.4 && T.los(m2, a[0] + 0.5, a[1] + 0.5, b[0] + 0.5, b[1] + 0.5)) { bush = [a, b]; break; } } if (bush) break; }
  let bushOk = 'sans buisson testable';
  if (bush) {
    P[mon].x = bush[0][0] + 0.5; P[mon].y = bush[0][1] + 0.5; P[su].x = bush[1][0] + 0.5; P[su].y = bush[1][1] + 0.5;
    P[mon].fa = Math.atan2(P[su].y - P[mon].y, P[su].x - P[mon].x);
    if (g.snapshot(s2, mon).p[si] !== 0) throw new Error('survivant dans un buisson vu de loin');
    const k = 1.6 / Math.hypot(P[mon].x - P[su].x, P[mon].y - P[su].y);
    P[mon].x = P[su].x + (P[mon].x - P[su].x) * k; P[mon].y = P[su].y + (P[mon].y - P[su].y) * k;
    if (!g.snapshot(s2, mon).p[si]) throw new Error('survivant dans un buisson invisible à 1,6 case');
    bushOk = 'buisson OK';
  }
  let cone = null;
  for (const a of m2.floor) { if (m2.g[a[1]][a[0]] === 2) continue; for (const b of m2.floor) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (m2.g[b[1]][b[0]] !== 2 && d > 4.5 && d < 6.5 && T.los(m2, a[0] + 0.5, a[1] + 0.5, b[0] + 0.5, b[1] + 0.5)) { cone = [a, b]; break; } } if (cone) break; }
  P[mon].x = cone[0][0] + 0.5; P[mon].y = cone[0][1] + 0.5; P[su].x = cone[1][0] + 0.5; P[su].y = cone[1][1] + 0.5;
  P[mon].fa = Math.atan2(P[su].y - P[mon].y, P[su].x - P[mon].x);
  if (!g.snapshot(s2, mon).p[si]) throw new Error('survivant dans le cône non vu');
  P[mon].fa += Math.PI; if (g.snapshot(s2, mon).p[si] !== 0) throw new Error('survivant dans le dos vu de loin');
  if (!g.snapshot(s2, su).p[mi]) throw new Error('les survivants voient plus loin que le monstre');
  // entrées : un survivant ne peut pas utiliser les pouvoirs, entrées invalides ignorées
  g.hostInput(s2, su, { t: 'ab', k: 'r' }); g.hostInput(s2, su, null); g.hostInput(s2, su, { t: 'mv', x: 'a', y: 9 }); g.hostInput(s2, 'zz', { t: 'mv', x: 1, y: 0 });
  if (P[mon].roar || P[su].cdR || P[su].ix !== 0) throw new Error('entrée invalide acceptée');
  // lanterne : éblouit le monstre
  const s3 = g.hostInit(mk(2)); toPlay(s3);
  const m3 = T.makeMap(s3.seed), M3 = s3.pl[s3.mon], S3 = s3.pl[s3.ids.find((p) => p !== s3.mon)], gn = m3.gens[0], gnb = free4(m3, gn[0], gn[1])[0], gfar = far(m3, gn[0], gn[1]);
  M3.x = gfar[0] + 0.5; M3.y = gfar[1] + 0.5; M3.ix = M3.iy = 0; S3.x = gnb[0] + 0.5; S3.y = gnb[1] + 0.5;
  tick(s3, 5.3);
  if (s3.gens[0] < 1 || !(M3.stun > 0)) throw new Error('la lanterne n\u2019éblouit pas le monstre');
  // exclusion du monstre en pleine manche → manche suivante avec un autre monstre, partie complète
  const s4 = g.hostInit(mk(4)); toPlay(s4); tick(s4, 2);
  const m4 = s4.mon; g.hostLeave(s4, m4);
  if (s4.ph !== 'end' || s4.res.why !== 'left') throw new Error('le départ du monstre ne clôt pas la manche');
  let r4 = null, t4 = 0;
  while (!r4 && t4 < 600) { s4.ids.filter((p) => !s4.gone[p]).forEach((p) => { const mm = g.bot(g.snapshot(s4, p), p); if (mm) g.hostInput(s4, p, mm); }); r4 = g.hostTick(s4, 0.05); t4 += 0.05; }
  if (!r4 || r4.ranking[3] !== m4 || s4.monHist.slice(1).indexOf(m4) >= 0 || s4.monHist.length !== 4) throw new Error('après exclusion : ' + (r4 && r4.ranking) + ' / ' + s4.monHist);
  const s5 = g.hostInit(mk(2)); toPlay(s5); g.hostLeave(s5, 'm1'); const r5 = g.hostTick(s5, 0.05);
  if (!r5 || r5.ranking[0] !== 'm0') throw new Error('seul restant : partie non terminée');
  return rot.join(', ') + ' ; capture, sauvetage 3 s, mur/rugissement/lanterne/' + bushOk + '/cône, lanterne, exclusion du monstre OK';
}

function unitPlateau(Core, ctx, errors) {
  const P = ctx.Plateau;
  const mk = (n, turns) => P.create(Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i, bot: false })), { map: 'bonbons', turns: turns || 5 });
  const run = (b) => { let g = 0; while (!P.tick(b, 0.05, () => true) && g++ < 4000); if (g >= 4000) throw new Error('tour de plateau sans fin'); };
  const flat = (b) => { b.sp = b.sp.map((x, i) => (i ? 'b' : 's')); };
  // achat d'étoile en passant dessus
  let b = mk(2); flat(b); P.beginTurn(b, 1);
  b.star = 3; Object.assign(b.pl.p0, { c: 20, pos: 0 }); Object.assign(b.pl.p1, { c: 0, pos: 10 });
  b.pl.p0.rolled = true; b.pl.p0.roll = 3; b.pl.p1.rolled = true; b.pl.p1.roll = 1;
  run(b);
  if (b.pl.p0.s !== 1 || b.pl.p0.c !== 20 - b.cost + 3 || b.star === 3) throw new Error('achat d’étoile : ' + JSON.stringify(b.pl.p0) + ' étoile en ' + b.star);
  if (b.pl.p1.pos !== 11 || b.pl.p1.c !== 3) throw new Error('case bleue / déplacement : ' + JSON.stringify(b.pl.p1));
  // pas assez de pièces : pas d'étoile
  b = mk(2); flat(b); P.beginTurn(b, 1); b.star = 2; b.pl.p0.c = 4; b.pl.p0.rolled = true; b.pl.p0.roll = 4; b.pl.p1.rolled = true; b.pl.p1.roll = 1; run(b);
  if (b.pl.p0.s !== 0 || b.pl.p0.c !== 7) throw new Error('étoile achetée sans assez de pièces');
  // objet turbo : +3 cases ; objet utilisé une seule fois
  b = mk(2); flat(b); P.beginTurn(b, 1); b.star = 20; b.pl.p0.it = 'turbo'; b.pl.p0.c = 0;
  P.input(b, 'p0', { a: 'roll', use: true }); P.input(b, 'p0', { a: 'roll', use: false }); P.input(b, 'p1', { a: 'roll' });
  const r0 = b.pl.p0.roll; run(b);
  if (b.pl.p0.pos !== r0 + 3 || b.pl.p0.it !== null) throw new Error('turbo : position ' + b.pl.p0.pos + ' pour un dé de ' + r0);
  // aimant : vole au plus riche
  b = mk(3); flat(b); P.beginTurn(b, 1); b.star = 23; b.pl.p0.it = 'aimant'; b.pl.p0.c = 0; b.pl.p1.c = 9; b.pl.p2.c = 2;
  P.input(b, 'p0', { a: 'roll', use: 1 }); P.input(b, 'p1', { a: 'roll' }); P.input(b, 'p2', { a: 'roll' }); run(b);
  if (b.pl.p1.c !== 9 - 5 + 3 || b.pl.p0.c < 5) throw new Error('aimant : ' + JSON.stringify([b.pl.p0.c, b.pl.p1.c]));
  // entrées invalides ignorées
  b = mk(2); P.beginTurn(b, 1); P.input(b, 'zz', { a: 'roll' }); P.input(b, 'p0', null); P.input(b, 'p0', { a: 'x' });
  if (b.pl.p0.rolled) throw new Error('entrée invalide acceptée');
  // joueur absent : lancer automatique ; minuteur 15 s
  b = mk(2); P.beginTurn(b, 1); P.input(b, 'p0', { a: 'roll' });
  for (let i = 0; i < 40; i++) P.tick(b, 0.05, (pid) => pid !== 'p1');
  if (b.ph === 'roll') throw new Error('joueur déconnecté : pas de lancer automatique');
  // robustesse : 120 tours au hasard, 8 joueurs, objets et événements
  b = P.create(Array.from({ length: 8 }, (_, i) => ({ pid: 'r' + i, bot: true })), { map: 'lune', turns: 30 });
  for (let t = 1; t <= 120; t++) {
    b.map = P.MAPS[t % 3].id; b.sp = P.spaces(b.map);
    P.beginTurn(b, t); run(b);
    P.award(b, P.ranking(b).slice().reverse());
    b.order.forEach((pid) => { const p = b.pl[pid]; if (p.c < 0 || p.pos < 0 || p.pos >= P.N || !Number.isInteger(p.c)) throw new Error('état incohérent ' + JSON.stringify(p)); });
    if (JSON.stringify(P.snapshot(b)).length > 2500) throw new Error('snapshot du plateau trop gros');
  }
  // gains des mini-jeux, étoiles bonus et classement final
  b = mk(3); const g = P.award(b, ['p2', 'p0', 'p1']);
  if (g.p2 !== 10 || g.p0 !== 6 || g.p1 !== 4 || b.pl.p2.wins !== 1) throw new Error('pièces des mini-jeux : ' + JSON.stringify(g));
  b.pl.p1.s = 1; b.pl.p0.steps = 9;
  const fin = P.finalize(b);
  if (fin.bonus.length !== 3 || fin.ranking.length !== 3) throw new Error('finalisation');
  if (b.pl.p2.s !== 2 || b.pl.p0.s !== 1) throw new Error('étoiles bonus : ' + JSON.stringify(fin.bonus));
  // session complète : phase plateau avant chaque mini-jeu, classement final par étoiles
  const metas = [], bs = [];
  const s = Core.createSession({ sendTo() {}, broadcast(m) { if (m.t === 'meta') metas.push(m.phase); else if (m.t === 'b') bs.push(m); } });
  const pl = ['h', 'b1', 'b2', 'b3'].map((pid) => ({ pid, name: pid, connected: true, bot: true }));
  s.setPlayers(pl);
  if (!s.start({ mode: 'plateau', count: 3, map: 'foraine' })) throw new Error(s.error);
  let t = 0, kicked = false;
  while (s.phase !== 'final' && t < 3600) { s.tick(0.05); t += 0.05; if (!kicked && s.phase === 'board' && s.idx === 1) { kicked = true; s.setPlayers(pl.filter((p) => p.pid !== 'b3')); } }
  if (s.phase !== 'final') throw new Error('plateau non terminé');
  const boards = metas.filter((x, i) => x === 'board' && metas[i - 1] !== 'board').length;
  if (boards !== 3) throw new Error(boards + ' phases plateau au lieu de 3');
  if (!s.final || s.final.ranking.length !== 3 || s.final.ranking.indexOf('b3') >= 0) throw new Error('classement final du plateau : ' + JSON.stringify(s.final));
  if (!bs.length || !s.meta.board || s.meta.board.map !== 'foraine') throw new Error('instantanés du plateau absents');
  if (errors.length) throw new Error('erreurs console : ' + errors.slice(0, 2).join(' | '));
  return 'étoile, objets, absent, 120 tours au hasard, bonus, session 3 tours (+ exclusion) en ' + Math.round(t) + ' s simulées';
}

function unitModes(Core) {
  const mkS = (players, log) => { const s = Core.createSession({ sendTo(pid, m) { if (log) log.push([pid, m]); }, broadcast() {} }); s.setPlayers(players); return s; };
  const bots = (n) => Array.from({ length: n }, (_, i) => ({ pid: i ? 'b' + i : 'h', name: 'R' + i, connected: true, bot: true }));
  // équipes : choix du salon respecté, points d'équipe cumulés, 3 contre 2 équitable
  let s = mkS(bots(5));
  s.start({ mode: 'party', count: 2, teams: true, teamOf: { h: 1, b1: 1, b2: 1 } });
  if (s.teamOf.h !== 1 || s.teamOf.b3 !== 0 || s.teamOf.b4 !== 0) throw new Error('répartition des équipes : ' + JSON.stringify(s.teamOf));
  let t = 0; while (s.phase !== 'final' && t < 2400) { s.tick(0.05); t += 0.05; }
  if (s.phase !== 'final' || !(s.teamScores[0] + s.teamScores[1] > 0) || !s.meta.teamScores) throw new Error('scores d’équipe : ' + JSON.stringify(s.teamScores));
  // tout le monde dans la même équipe → rééquilibré
  s = mkS(bots(2)); s.start({ mode: 'party', count: 1, teams: true, teamOf: { h: 0, b1: 0 } });
  if (s.teamOf.h === s.teamOf.b1) throw new Error('une équipe vide');
  // grand écran : l'hôte ne joue pas, reçoit la vue d'un joueur, peut changer de joueur suivi
  const log = [];
  const pl = bots(4); pl[0].bot = false;
  s = mkS(pl, log);
  if (!s.start({ mode: 'single', gid: 'reflex', screen: true })) throw new Error(s.error);
  if (s.gamePids.indexOf('h') >= 0 || 'h' in s.scores) throw new Error('l’écran joue');
  t = 0; while (s.phase !== 'game' && t < 20) { s.tick(0.05); t += 0.05; }
  for (let i = 0; i < 10; i++) s.tick(0.05);
  const specs = log.filter(([pid, m]) => pid === 'h' && m.t === 'g' && m.spec);
  if (!specs.length || s.gamePids.indexOf(specs[0][1].spec) < 0) throw new Error('pas de vue spectateur pour l’écran');
  s.input('h', { _core: 'follow', to: 'b3' }); log.length = 0; for (let i = 0; i < 25; i++) s.tick(0.05);
  if (!log.some(([pid, m]) => pid === 'h' && m.spec === 'b3')) throw new Error('changement de joueur suivi ignoré');
  s.input('h', { _core: 'follow', to: 'h' }); if (s.follow.h !== 'b3') throw new Error('suivi d’un non-joueur accepté');
  const s2 = mkS(bots(1)); if (s2.start({ mode: 'party', screen: true })) throw new Error('soirée lancée sans joueur (écran seul)');
  // « Prêt ! » : intro écourtée quand tous les humains sont prêts ; un invité ne peut pas lancer
  const hp = bots(3); hp[0].bot = false; hp[1].bot = false;
  s = mkS(hp); s.start({ mode: 'single', gid: 'reflex' });
  s.tick(0.05); if (!(s.timer > 5)) throw new Error('intro trop courte : ' + s.timer);
  s.input('h', { _core: 'ready' }); s.tick(0.05); if (!(s.timer > 5)) throw new Error('intro écourtée alors qu’un joueur n’est pas prêt');
  s.input('b1', { _core: 'ready' }); if (!(s.timer <= 0.8)) throw new Error('intro non écourtée : ' + s.timer);
  s.input('b1', { _core: 'lobby' }); if (s.phase === 'lobby') throw new Error('un invité a renvoyé au salon');
  return 'équipes (choix + équilibrage), grand écran + suivi, Prêt ! OK';
}

// petit jeu factice pour tester le cœur sans dépendre d'un vrai jeu
function unitSocle(Core, Catalogue) {
  const T = (id, extra) => Core.registerGame({ id, n: id, hidden: true, hostInit: (p) => ({ p, t: 0, log: [], inp: [] }), hostInput(st, pid, m) { st.inp.push([pid, m]); }, hostTick(st, dt) { st.t += dt; return st.end || null; }, snapshot: () => ({}), mount() {}, render() {}, ...extra });
  const del = (id) => { delete Core.games[id]; Core.order.splice(Core.order.indexOf(id), 1); };
  const mk = (n, bots) => { const s = Core.createSession({ sendTo() {}, broadcast() {} }); s.setPlayers(Array.from({ length: n }, (_, i) => ({ pid: i ? 'p' + i : 'h', name: 'J' + i, connected: true, bot: !!bots }))); return s; };
  const run = (s, sec) => { for (let t = 0; t < sec; t += 0.05) s.tick(0.05); };
  const must = (c, m) => { if (!c) throw new Error(m); };
  T('_a', { bot: () => ({ t: 'x' }), hostConn(st, pid, on) { st.log.push([pid, on]); } });
  try {
    // coopération : mêmes points pour tous, selon les étoiles
    let s = mk(3); s.start({ mode: 'single', gid: '_a' }); run(s, 8); must(s.phase === 'game', 'phase ' + s.phase);
    s.state.end = { coop: { win: true, stars: 2, label: 'ok', lines: [['a', 1]] } }; run(s, 4);
    must(s.phase === 'final' && s.lastResult.coop.win && Object.values(s.lastResult.points).join() === '7,7,7', 'coop : ' + JSON.stringify(s.lastResult));
    must(s.meta.coopTot.stars === 2 && s.meta.history.length === 1, 'bilan coop');
    // ex æquo
    s = mk(4); s.start({ mode: 'single', gid: '_a' }); run(s, 8);
    s.state.end = { ranks: { h: 1, p1: 0, p2: 0, p3: 2 } }; run(s, 4);
    must(s.lastResult.points.p1 === 10 && s.lastResult.points.p2 === 10 && s.lastResult.points.h === 5 && s.lastResult.points.p3 === 3, 'ex æquo : ' + JSON.stringify(s.lastResult.points));
    // coupure : prévenue, puis remplacée par le pilote automatique après 4 s, puis rendue
    s = mk(3); s.start({ mode: 'single', gid: '_a' }); run(s, 8); const st = s.state;
    const cut = (on) => s.setPlayers(s.players.map((p) => p.pid === 'p1' ? { ...p, connected: on } : p));
    cut(false); run(s, 3); must(JSON.stringify(st.log) === '[["p1",false]]' && !st.inp.length, 'coupure : ' + JSON.stringify(st.log) + st.inp.length);
    run(s, 2); must(st.inp.length > 5 && st.inp.every((x) => x[0] === 'p1'), 'pilote automatique absent');
    cut(true); const k = st.inp.length; run(s, 2); must(st.inp.length === k && st.log.length === 2, 'le pilote continue après le retour');
    // l'hôte passe un jeu : aucun point
    s.skip(); must(s.phase === 'final' && s.lastResult.skipped && Object.values(s.lastResult.points).every((x) => x === 0), 'jeu passé');
    s.toLobby();
    // salon : prêt / pas prêt, aperçu de l'hôte, oubli à la déconnexion
    s.input('p1', { _core: 'ready', on: true }); must(s.meta.ready.join() === 'p1', 'prêt au salon');
    s.input('p1', { _core: 'ready', on: true }); s.input('p2', { _core: 'ready', on: true }); s.input('p2', { _core: 'ready', on: false }); must(s.meta.ready.join() === 'p1', 'double appui');
    s.setLobby({ mode: 'single', gid: '_a' }); must(s.meta.lobby.gid === '_a', 'aperçu');
    cut(false); must(!s.ready.p1, 'prêt conservé après une coupure');
    s.input('p2', { _core: 'skip' }); s.input('p2', { _core: 'start', opts: { mode: 'single', gid: '_a' } }); must(s.phase === 'lobby', 'un invité a pris la main');
    // retardataire pendant un jeu : il attend la manche suivante, qui l'inclut
    s = mk(2); s.start({ mode: 'party', picks: ['reflex', 'patate'] }); must(s.playlist.join() === 'reflex,patate', 'programme choisi : ' + s.playlist);
    run(s, 8); s.setPlayers(s.players.concat([{ pid: 'p9', name: 'Tard', connected: true }])); must(s.gamePids.length === 2, 'retardataire dans la manche en cours');
    s.skip(); s.next(); must(s.gamePids.indexOf('p9') >= 0 && s.scores.p9 === 0, 'retardataire oublié à la manche suivante');
    // catégories
    ['chaos', 'defi', 'ensemble'].forEach((c) => {
      s = mk(4); if (!s.start({ mode: 'party', count: 0, cats: [c] })) return;
      must(s.playlist.every((id) => Catalogue.get(id).cats.indexOf(c) >= 0), c + ' : ' + s.playlist);
    });
    for (let i = 0; i < 40; i++) { s = mk(3); s.start({ mode: 'party', count: 12 }); must(s.playlist.length === 12 && s.playlist.every((g, j) => g !== s.playlist[j - 1]), 'même jeu deux fois de suite'); }
    // solo contre des robots : pas de jeu réservé aux humains
    s = mk(3); s.setPlayers(s.players.map((p, i) => ({ ...p, bot: i > 0 }))); s.start({ mode: 'party', count: 0, botLevel: 'normal' });
    must(s.playlist.every((g) => !Catalogue.get(g).humains), 'jeu entre humains proposé en solo');
  } finally { del('_a'); }
  return 'points d’équipe, ex æquo, coupure + pilote automatique, jeu passé, salon, retardataire, catégories';
}

function unitTrophees(ctx) {
  const T = ctx.Trophees, mem = {};
  const store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  T.init(store);
  if (T.hats().length) throw new Error('chapeaux débloqués au départ');
  let got = T.recordRound({ gid: 'reflex', rank: 0, n: 4, mode: 'single' }).map((b) => b.id);
  if (got.indexOf('premier') < 0 || got.indexOf('gagnant') < 0) throw new Error('badges premier/gagnant : ' + got);
  if (T.recordRound({ gid: 'reflex', rank: 0, n: 4 }).length) throw new Error('badge redonné');
  got = T.recordFinal({ mode: 'plateau', rank: 0, stars: 3 }).map((b) => b.id);
  if (got.join() !== 'plateau,etoile') throw new Error('badges plateau : ' + got);
  T.recordBest('eclair', 31);
  T.init(store); // rechargement
  const hats = T.hats();
  ['cotillon', 'couronne', 'paille', 'etoile', 'antennes'].forEach((h) => { if (hats.indexOf(h) < 0) throw new Error('chapeau manquant après rechargement : ' + h); });
  hats.forEach((h) => { if (!ctx.Skins.hat(h)) throw new Error('chapeau sans dessin : ' + h); if (ctx.Skins.svg('chat', '#f00', 40, h).indexOf('class="hat"') < 0) throw new Error('chapeau non dessiné'); });
  if (ctx.Skins.svg('chat', '#f00', 40, 'inconnu').indexOf('class="hat"') >= 0) throw new Error('chapeau inconnu dessiné');
  mem['fdp-stats'] = '{cassé'; T.init(store); if (T.stats.games !== 0) throw new Error('sauvegarde corrompue mal gérée');
  mem['fdp-stats'] = JSON.stringify({ games: 'x', wins: 3 }); T.init(store); if (T.stats.games !== 0 || T.stats.wins !== 3) throw new Error('champs invalides non filtrés');
  if (T.BADGES.length !== ctx.Skins.HATS.length) throw new Error('un chapeau par badge attendu');
  return T.BADGES.length + ' badges / chapeaux, sauvegarde rechargée, données corrompues ignorées';
}

function unitEclair(Core) {
  const g = Core.games.eclair, M = g._test;
  for (let i = 0; i < 300; i++) M.KINDS.forEach((k) => {
    const c = M.make(k);
    if (['couleur', 'compte', 'calcul', 'grand', 'memo', 'fleche'].indexOf(k) >= 0 && !(c.ans >= 0 && c.ans <= 3)) throw new Error(k + ' : réponse ' + c.ans);
    if (k === 'couleur') { const o = c.q.opts[c.ans]; if ((c.q.mode === 'mot' ? o[0] : o[1]) !== c.q.target) throw new Error('couleur : mauvaise réponse'); }
    if (k === 'compte' && c.q.items.filter((x) => x[2] === c.q.shape).length !== c.q.opts[c.ans]) throw new Error('compte faux');
    if (k === 'grand' && c.q.opts[c.ans] !== Math.max.apply(null, c.q.opts)) throw new Error('grand faux');
    if (k === 'memo' && c.q.seq.some((x) => x[0] === c.q.opts[c.ans])) throw new Error('mémoire : la réponse était affichée');
    if (k === 'intrus' && !(c.ans >= 0 && c.ans < 16)) throw new Error('intrus hors grille');
  });
  const st = g.hostInit([{ pid: 'a' }, { pid: 'b' }]);
  st.kinds = ['calcul', 'tap', 'reflexe', 'memo', 'calcul', 'calcul', 'calcul', 'calcul', 'calcul', 'calcul'];
  while (st.ph !== 'q') g.hostTick(st, 0.05);
  for (let i = 0; i < 20; i++) g.hostTick(st, 0.05);
  const ans = st.cur.ans;
  g.hostInput(st, 'a', { t: 'ans', r: 1, a: ans, ms: 700 }); g.hostInput(st, 'a', { t: 'ans', r: 1, a: (ans + 1) % 4, ms: 800 });
  g.hostInput(st, 'b', { t: 'ans', r: 1, a: (ans + 1) % 4, ms: 300 });
  g.hostTick(st, 0.05);
  if (st.ph !== 'res' || st.sc.a !== 5 || st.sc.b !== 0) throw new Error('calcul : ' + JSON.stringify(st.sc));
  while (st.ph !== 'q') g.hostTick(st, 0.05);
  g.hostInput(st, 'a', { t: 'tap', r: 2, n: 500 }); if (st.resp.a.n > 5) throw new Error('taps impossibles acceptés : ' + st.resp.a.n);
  while (st.ph !== 'q' || st.cur.k !== 'reflexe') g.hostTick(st, 0.05);
  g.hostInput(st, 'a', { t: 'tap', r: 3, ms: 250 }); if (!st.resp.a.early) throw new Error('réflexe avant le signal accepté');
  while (st.ph !== 'q' || st.cur.k !== 'memo') g.hostTick(st, 0.05);
  g.hostInput(st, 'b', { t: 'ans', r: 4, a: st.cur.ans, ms: 400 }); if (st.resp.b) throw new Error('mémoire : réponse avant la fin de l’affichage');
  while (st.r < 8 || st.ph !== 'q') g.hostTick(st, 0.05);
  const before = st.sc.b; for (let i = 0; i < 30; i++) g.hostTick(st, 0.05);
  g.hostInput(st, 'b', { t: 'ans', r: st.r, a: st.cur.ans, ms: 1400 });
  while (st.ph === 'q') g.hostTick(st, 0.05);
  if (st.sc.b - before !== 10) throw new Error('points doublés à la fin : ' + (st.sc.b - before));
  return '300 tirages × 10 types justes, une réponse, taps plafonnés, faux départ, mémoire, ×2 final';
}

async function main() {
  const [gameArg, nArg, repArg] = process.argv.slice(2);
  const { Core, errors, ctx, Catalogue } = makeContext(gameArg && gameArg !== 'all' && !/^(socle|soiree)$/.test(gameArg) ? gameArg.split(',') : null);
  let fail = 0;
  const run = (label, fn) => { try { const r = fn(); if (r && r.then) return r.then((x) => console.log('  ✓ ' + label + ' — ' + x), (e) => { fail++; console.log('  ✗ ' + label + ' : ' + e.message); }); console.log('  ✓ ' + label + (r ? ' — ' + r : '')); } catch (e) { fail++; console.log('  ✗ ' + label + ' : ' + e.message); errors.length = 0; } };
  const ids = /^(socle|soiree)$/.test(gameArg) ? [] : gameArg && gameArg !== 'all' ? gameArg.split(',') : Core.order;
  console.log('Jeux chargés : ' + Core.order.join(', '));
  if (!gameArg || gameArg === 'all' || gameArg === 'socle') {
    run('site statique : chemins relatifs, manifeste', () => unitStaticSite(Catalogue));
    run('cœur : options de jeu, orientation', () => unitCoreFeatures(Core));
    await run('réseau : horloge hôte, latence simulée', () => unitNet());
    run('skins et thèmes', () => unitSkinsThemes(ctx));
    run('unitaires cards', () => unitCards(Core));
    run('unitaires reflex', () => unitReflex(Core));
    if (Core.games.chevaux) run('unitaires chevaux', () => unitChevaux(Core));
    if (Core.games.monstre) run('unitaires monstre', () => unitMonstre(Core));
    if (Core.games.kart) run('unitaires kart', () => unitKart(Core));
    if (Core.games.parcours) run('unitaires parcours', () => unitParcours(Core, ctx));
    if (Core.games.trainees && Core.games.meteores && Core.games.boules) run('unitaires arcade (trainees, meteores, boules)', () => unitArcade(Core, ctx));
    if (Core.games.patate && Core.games.ballons && Core.games.fragile && Core.games.tresor) run('unitaires mini-jeux de fête', () => unitParty(Core));
    if (Core.games.eclair) run('unitaires éclair', () => unitEclair(Core));
    run('mode plateau (logique + session)', () => unitPlateau(Core, ctx, errors));
    run('modes : équipes, grand écran, prêt', () => unitModes(Core));
    run('socle : coopération, ex æquo, soirée, salon, absents', () => unitSocle(Core, Catalogue));
    run('trophées et chapeaux (sauvegarde locale)', () => unitTrophees(ctx));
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
    run(id + ' — coupure réseau de 10 s puis retour', () => { const r = simulate(Core, errors, { n: 3, start: { mode: 'single', gid: id }, offAt: 6, backAt: 10 }); return 'fini en ' + r.simSeconds + ' s'; });
    run(id + ' — déconnexion définitive à 2 joueurs', () => { const r = simulate(Core, errors, { n: 2, start: { mode: 'single', gid: id }, offAt: 5 }); return 'fini en ' + r.simSeconds + ' s'; });
  });
  if (!gameArg || gameArg === 'all' || gameArg === 'soiree') {
    run('soirée complète (tous les jeux, 5 joueurs)', () => {
      const r = simulate(Core, errors, { n: 5, start: { mode: 'party', count: 0 }, maxSim: 3600 * 5 });
      return r.rounds.map((x) => x.gid).join(' → ') + ' ; scores ' + JSON.stringify(r.scores) + ' ; ' + Math.round(r.simSeconds / 60) + ' min de jeu';
    });
  }
  if (!gameArg || gameArg === 'all' || gameArg === 'socle') {
    run('plateau complet (5 joueurs, 5 tours, plateau au hasard)', () => {
      const r = simulate(Core, errors, { n: 5, start: { mode: 'plateau', count: 5, map: 'random' } });
      if (r.rounds.length !== 5) throw new Error(r.rounds.length + ' mini-jeux');
      return r.rounds.map((x) => x.gid).join(' → ');
    });
    run('soirée en équipes (6 joueurs, 4 jeux)', () => {
      const r = simulate(Core, errors, { n: 6, start: { mode: 'party', count: 4, teams: true } });
      return r.rounds.map((x) => x.gid + ' ' + x.teamPts.join('-')).join(' → ');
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
if (require.main === module) main();
else module.exports = { makeContext, simulate };
