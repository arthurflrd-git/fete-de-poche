#!/usr/bin/env node
/* Bugs entre les nouveautés de Grand Thune City (vol, île, tremplins, garde-robe, usine) et le reste du jeu, sans navigateur :
 *   node tests/gtc-croise.test.js
 * Police, missions, descentes, sauvegarde et coop pendant un vol, un saut ou une descente en parachute ; données malformées. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), DIR = path.join(__dirname, '..', 'site', 'gtc', 'js');
const c = { console, Math, JSON, Date }; c.globalThis = c; vm.createContext(c);
['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', 'm7-ville-vivante.js', 'm8-large.js', 'm9-rue.js', 'm10-scene.js', 'm11-voyage.js', 'm5-coop.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), c, { filename: f }));
const { Core, V, X, C, L, A, E, B } = vm.runInContext('({ Core: BetonCore, V: BetonVille, X: BetonEmpire, C: BetonCoop, L: BetonLarge, A: BetonAction, E: BetonEco, B: BetonScene })', c);
const T = V.T, DT = 1 / 30;
let nb = 0; const test = (nom, f) => { try { f(); nb++; console.log('  ok  ' + nom); } catch (e) { process.exitCode = 1; console.error('ÉCHEC ' + nom + '\n   ' + (e.message.slice(0, 400) + '\n' + (e.stack || '')).split('\n').slice(0, 4).join('\n   ')); } };
const neuf = (g) => { const st = Core.newGame(g || 7); Core.skipTutorial(st); st.level = 9; st.raidCd = 1e9; Core.drain(st); return st; };
const pas = (st, s, inp) => { const ev = []; for (let i = 0; i < Math.round(s / DT); i++) { Core.step(st, DT, typeof inp === 'function' ? inp(i) : inp || {}); ev.push(...Core.drain(st)); } return ev; };
/* Joueur en vol à (x, y), à la hauteur h. */
const enVol = (st, x, y, h, a) => { const k = L.donner(st, 'libellule', { x, y, a: a || 0 }); k.h = k.pal = h; k.v = 200; k.volT = 9; return k; };
const enVoile = (st, x, y, h) => { const k = enVol(st, x, y, h); V.exitCar(st); Core.drain(st); assert(st.player.para, 'sous la voile'); return k; };
const ausol = (st) => [V.WATER, V.BUILD].indexOf(V.tileAt(st.player.x, st.player.y)) < 0;
/* Tout nombre de l'état doit rester un vrai nombre. */
const sain = (o, chemin, vus) => { vus = vus || new Set(); if (typeof o === 'number') { assert(isFinite(o), 'nombre invalide : ' + chemin); return; } if (!o || typeof o !== 'object' || vus.has(o)) return; vus.add(o); for (const k in o) sain(o[k], chemin + '.' + k, vus); };

/* ================= parachute ================= */
test('sous la voile, « Entrer » ne téléporte pas dans une voiture au sol ni dans l’avion quitté', () => {
  const st = neuf(), p = V.lanePt(4, 4, 0); enVoile(st, p.x, p.y, 420); V.makeCar(st, 'sport', p.x, p.y, 0, null, { pret: true, parked: true, keep: true });
  pas(st, 0.5, (i) => ({ enter: i % 3 === 0 })); assert(!st.player.car && st.player.para, 'toujours sous la voile');
});
test('sous la voile, ni coup de poing ni tir sur les gens au sol', () => {
  const st = neuf(), p = V.lanePt(4, 4, 0); enVoile(st, p.x, p.y, 420); const q = V.makePed(st, 'civ', st.player.x + 14, st.player.y, { keep: true, mode: 'wait' }); st.player.weapon = 'poings';
  const ev = pas(st, 0.6, () => { q.x = st.player.x + 14; q.y = st.player.y; return { attack: true, attackPressed: true }; }); assert(q.hp === 30 && !ev.some((e) => e.type === 'swing' || e.type === 'shot'), 'pv ' + q.hp);
});
test('téléportation, entrée dans l’usine et véhicule prêté replient la voile', () => {
  let st = neuf(); enVoile(st, 60 * T, 60 * T, 420); V.teleport(st, 1000, 1000); assert(!st.player.para, 'téléportation');
  st = neuf(); st.money.propre = 1e6; E.buyProperty(st, 'pl1'); enVol(st, 60 * T, 60 * T, 420); assert(V.enterProperty(st, 'pl1')); assert(!st.player.para && st.rt.inside === 'pl1', 'usine'); pas(st, 1); V.leaveProperty(st); const d = V.propDef('pl1').door; pas(st, 0.2); assert(Math.hypot(st.player.x - d.x, st.player.y - d.y) < 30 && !st.player.para, 'on ressort à la porte, pas en l’air');
  st = neuf(); enVol(st, 60 * T, 60 * T, 420); assert(Core.applyAction(st, 'jobStart', { id: 'anneaux' }).ok); assert(!st.player.para && st.rt.playerCar);
  for (const ac of X.ACTIVITIES) { const s = neuf(); s.level = 30; enVol(s, 60 * T, 60 * T, 420); const r = Core.applyAction(s, 'jobStart', { id: ac.id }); assert(!(s.player.car && s.player.para), ac.id + ' : dans un véhicule ET sous la voile'); assert(r.ok || r.why, ac.id); pas(s, 0.5); }
});
test('arrêté ou K.O. sous la voile ou en vol : au sol devant la porte, sans parachute', () => {
  for (const f of ['busted', 'wasted']) for (const g of [enVol, enVoile]) { const st = neuf(); g(st, L.SOMMET.x, L.SOMMET.y, 300); st.wanted.lvl = 2; A[f](st); assert(!st.player.para && !st.player.car, f); pas(st, 0.3); assert(ausol(st) && V.districtAt(st.player.x, st.player.y) !== 'ile'); }
});

/* ================= police ================= */
test('barrages : seulement devant un joueur au sol, jamais au large ni sous un avion', () => {
  for (const [x, y, h] of [[60 * T, 60 * T, 400], [L.PISTE.x, L.PISTE.y, 400], [(V.W + 14) * T, 60 * T, 0]]) {
    const st = neuf(), k = h ? enVol(st, x, y, h) : L.donner(st, 'bateau', { x, y, a: 0 }); let n = 0; for (let i = 0; i < 60; i++) { st.wanted.lvl = 4.5; st.rt.blockT = 0; k.x = x; k.y = y; n += pas(st, DT).filter((e) => e.type === 'roadblock').length; } assert.strictEqual(n, 0, 'barrage à h ' + h + ' : ' + n);
  }
  const st = neuf(), p = V.lanePt(4, 4, 0), k = V.makeCar(st, 'sport', p.x, p.y, 0, null, { pret: true }); st.player.x = p.x; st.player.y = p.y; V.enterCar(st, k); st.wanted.lvl = 4.5; st.rt.blockT = 0; assert(pas(st, 1).some((e) => e.type === 'roadblock'), 'au sol, le barrage existe toujours');
});
test('en avion on sème la police et l’hélicoptère, et aucune balle ne touche', () => {
  const st = neuf(), k = enVol(st, 50 * T, 57 * T, 400); A.setWanted(st, 5); const pv = k.hp; let t = 0; for (; t < 150 && A.stars(st) > 0; t += 1) pas(st, 1, { my: -1 }); assert(A.stars(st) === 0, 'étoiles restantes ' + st.wanted.lvl); assert(k.hp === pv && k.h > 0);
});
test('la police ne tire pas en continu sur un joueur hors de portée en l’air', () => {
  const st = neuf(), p = V.lanePt(4, 4, 0), k = enVol(st, p.x, p.y, 300); for (let i = 0; i < 4; i++) A.spawnCop(st, p.x + 60 + i * 12, p.y + 20, {}); st.wanted.lvl = 3.5; st.wanted.seen = true; let n = 0;
  for (let i = 0; i < 120; i++) { k.x = p.x; k.y = p.y; n += pas(st, DT, {}).filter((e) => e.type === 'shot').length; } assert(n <= 2, n + ' tirs vers le ciel');
});

/* ================= missions et activités en avion ================= */
test('survoler ne valide pas : livraison, colis, points de mission, braquage, billets dorés', () => {
  const st = neuf(); st.missions.active = { type: 'livraison', title: 'x', a: { x: 60 * T, y: 60 * T }, b: { x: 64 * T, y: 60 * T }, stage: 0, t: 0, time: 99, reward: 500 }; enVol(st, 60 * T, 60 * T, 400); pas(st, 0.5); assert.strictEqual(st.missions.active.stage, 0, 'colis pris depuis le ciel');
  st.rt.playerCar.x = 60 * T; st.missions.active.stage = 1; st.missions.active.b = { x: st.rt.playerCar.x, y: st.rt.playerCar.y }; pas(st, 0.3); assert(st.missions.active, 'livré depuis le ciel');
  const g = X.goldSpots()[3], s2 = neuf(); enVol(s2, g.x, g.y, 400); pas(s2, 0.3); assert.strictEqual(s2.side.gold.length, 0, 'billet doré ramassé depuis le ciel');
  const m = X.STORY.find((q) => q.steps && q.steps[0].k === 'goto'), s3 = neuf(); m.req.forEach((r) => s3.story.done.push(r)); s3.level = 40; assert(Core.applyAction(s3, 'storyStart', { id: m.id }).ok); const p = X.pos(m.steps[0].to); enVol(s3, p.x, p.y, 400); pas(s3, 0.2); assert.strictEqual(s3.story.active.i, 0, m.id + ' validée depuis le ciel');
  assert(/pose-toi/i.test(X.storyText(s3).text), 'le bandeau explique quoi faire : ' + X.storyText(s3).text);
  L.donner(s3, 'libellule', { x: p.x, y: p.y, a: 0 }); s3.rt.playerCar.v = 0; pas(s3, 0.2); assert(!s3.story.active || s3.story.active.i > 0, 'au sol, l’étape se valide');
});
test('courses de rue, taxi, coursier : pas de triche par les airs', () => {
  const st = neuf(); st.level = 30; assert(Core.applyAction(st, 'jobStart', { id: X.ACTIVITIES.find((a) => a.k === 'coursier').id }).ok); const j = st.job; enVol(st, j.tgt.x, j.tgt.y, 400); st.job = j; pas(st, 0.2); assert.strictEqual(j.n, 0, 'pizza livrée depuis le ciel');
  const s2 = neuf(); s2.level = 30; const tx = X.ACTIVITIES.find((a) => a.k === 'taxi'); enVol(s2, 60 * T, 60 * T, 400); const r = Core.applyAction(s2, 'jobStart', { id: tx.id }); assert(!r.ok, 'taxi en avion');
});
test('gardes d’une infiltration : ils ne repèrent pas un avion à 400 de haut', () => {
  const st = neuf(), m = X.STORY.find((q) => q.steps && q.steps.some((s) => s.k === 'stealth')), i = m.steps.findIndex((s) => s.k === 'stealth'); m.req.forEach((r) => st.story.done.push(r)); st.level = 40; assert(Core.applyAction(st, 'storyStart', { id: m.id }).ok); const a = st.story.active; a.i = i - 1; const p = X.pos(m.steps[i].at, a); const k = enVol(st, p.x, p.y, 400); X.nextStep(st, a);
  for (let n = 0; n < 60; n++) { k.x = p.x; k.y = p.y; pas(st, DT); } assert(st.story.active === a && a.i === i && !(a.d.hold > 0), 'repéré ou validé depuis le ciel');
});
test('descente de police : survoler la planque ne déclenche pas l’assaut', () => {
  const st = neuf(); st.money.propre = 1e6; E.buyProperty(st, 'pl1'); const d = V.propDef('pl1').door; st.raid = { pid: 'pl1', t: 60, spawned: false, name: 'x' }; enVol(st, d.x, d.y, 400); pas(st, 0.3); assert(st.raid && !st.raid.spawned); V.teleport(st, d.x, d.y); pas(st, 0.3); assert(st.raid.spawned, 'à la porte, l’assaut commence');
});

/* ================= sauvegarde ================= */
const recharge = (st) => Core.deserialize(Core.serialize(st));
test('sauvegarde sous la voile au-dessus de la mer, d’un immeuble, de l’île : on se réveille au sec et libre', () => {
  const b = V.city().blds.find((q) => q.w > 5 && q.h > 5);
  for (const [n, x, y] of [['mer', (V.W + 14) * T, 60 * T], ['immeuble', (b.x + b.w / 2) * T, (b.y + b.h / 2) * T], ['île', L.SOMMET.x + 60, L.SOMMET.y], ['bout du monde', -20 * T, 40 * T]]) {
    const st = neuf(); enVoile(st, x, y, 420); const s = recharge(st); pas(s, 0.5); assert(!s.player.para && ausol(s), n); const x0 = s.player.x, y0 = s.player.y; let d = 0; for (let a = 0; a < 8; a++) { pas(s, 0.4, { mx: Math.cos(a * 0.8), my: Math.sin(a * 0.8) }); d = Math.max(d, Math.hypot(s.player.x - x0, s.player.y - y0)); } assert(d > 15, n + ' : coincé');
  }
});
test('sauvegarde en plein vol, en plein saut de chaque tremplin, posé sur l’eau : on repart sans être coincé', () => {
  let st = neuf(); enVol(st, (V.W + 14) * T, 60 * T, 300); let s = recharge(st); pas(s, 0.2); assert(s.rt.playerCar.h > 200 && s.rt.playerCar.v > 50, 'le vol continue');
  L.RAMPES.forEach((r) => {
    const D = r.x > V.W * T ? 110 : 230; st = neuf(); const k = V.makeCar(st, 'sport', r.x - r.c * D, r.y - r.s * D, r.a, null, { pret: true }); st.player.x = k.x; st.player.y = k.y; V.enterCar(st, k); let haut = 0; for (let i = 0; i < 240 && !(k.h > 0 && k.vz < 0); i++) { pas(st, DT, { my: -1 }); haut = Math.max(haut, k.h || 0); }
    s = recharge(st); pas(s, 0.4); const p = s.rt.playerCar; assert(p, r.id); assert(!V.pushOut(p.x, p.y, 8).hit, r.id + ' : dans un mur ou dans l’eau'); const x0 = p.x, y0 = p.y; let d = 0; for (const my of [-1, 1]) { pas(s, 1.6, { my }); d = Math.max(d, Math.hypot(p.x - x0, p.y - y0)); } assert(d > 25, r.id + ' : voiture coincée ' + d);
  });
});
test('mission ou descente en cours, vol, puis rechargement : rien ne casse', () => {
  const st = neuf(); assert(Core.applyAction(st, 'storyStart', { id: 'il1' }).ok); st.money.propre = 1e6; E.buyProperty(st, 'pl1'); st.raid = { pid: 'pl1', t: 60, spawned: false, name: 'x' }; enVol(st, 60 * T, 60 * T, 400); Core.applyAction(st, 'tdStart'); const s = recharge(st); pas(s, 5); sain(s, 'st');
});
/* ================= rue ================= */
test('la circulation ne freine pas pour un avion qui passe au-dessus', () => {
  const roule = (h) => { const st = neuf(4), p = V.lanePt(3, 4, 0); V.teleport(st, p.x + 260, p.y + 60); st.rt.peds = []; st.rt.cars = []; st.rt.spawnT = 1e9; const q = V.makeCar(st, 'berline', p.x - 330, p.y, 0, 'npc', { nav: { i: 3, j: 4, d: 0, next: 0 }, cruise: 110 }); q.v = 90; let d = 0, x = q.x, y = q.y; const k = h ? enVol(st, q.x + 60, q.y, h) : null; for (let i = 0; i < 75; i++) { if (k) { k.x = q.x + 60; k.y = q.y; k.a = 0; k.v = 0; } st.rt.peds = []; pas(st, DT); d += Math.hypot(q.x - x, q.y - y); x = q.x; y = q.y; } return d; };
  const libre = roule(0), dessous = roule(300); assert(dessous > libre * 0.85, 'libre ' + Math.round(libre) + ', sous l’avion ' + Math.round(dessous));
});
/* ================= coop ================= */
/* Hôte et invités reliés par une file mémoire ; retard : messages livrés après n images. poids : octets reçus par i1. */
function reseau(n, retard) {
  const m = {}, me = C.loadMe({ getItem: () => null, setItem() {} }), st = C.newWorld(777, me), q = [], G = {}, R = { st, G, me, t: 0, poids: [0, 0], lourd: 0, now: 1000, mes: [] };
  st.raidCd = 1e9; let im = 0; const dire = (a, x, de) => q.push([a, JSON.stringify(x), de, im + (retard || 0)]);
  const host = R.host = new C.Host(st, { send: (p, x) => dire(p, x), broadcast: (x) => Object.keys(G).forEach((p) => dire(p, x)), close: () => {} });
  R.livrer = (tout) => { for (let i = 0; i < q.length;) { if (!tout && q[i][3] > im) { i++; continue; } const [a, x, de] = q.splice(i, 1)[0]; if (a === 'h') host.onMessage(de, JSON.parse(x)); else if (G[a]) { if (a === 'i1') { R.poids[0] += x.length; R.poids[1]++; R.lourd = Math.max(R.lourd, x.length); } G[a].onMessage(JSON.parse(x), R.now); } } };
  R.entre = (id, prof) => { const g = G[id] = new C.Guest(null, Object.assign({ id, name: id, level: 9, xp: 0, xpFrac: 0, sp: 0 }, prof || {})); host.onConnect(id); g.tr = { send: (x) => dire('h', x, id) }; g.hello(); R.livrer(true); return g; };
  for (let i = 1; i <= n; i++) R.entre('i' + i); host.start(); R.livrer(true);
  R.pas = (s, f, fh) => { const ev = []; for (let i = 0; i < Math.round(s * 30); i++) { im++; R.now += 1000 / 30; host.step(1 / 30, fh ? fh(st) : {}, R.now); ev.push(...Core.drain(st)); for (const id in G) if (G[id].st) { G[id].frame(1 / 30, id === 'i1' && f ? f(G[id].st, i) : {}, R.now); ev.push(...Core.drain(G[id].st).map((e) => ({ type: e.type, data: e.data, chez: id }))); } R.livrer(); } return ev; };
  R.comme = (id, f) => { const k = st.coop.cur; C.swapIn(st, id); const r = f(st); C.swapIn(st, k); return r; };
  R.s = (id) => (st.coop.cur === id ? { player: st.player, live: st.rt } : { player: st.coop.players[id].s.player, live: st.coop.players[id].live });
  return R;
}
/* L'invité i1 en vol à (x, y, h), chez l'hôte puis chez lui. */
const invitVol = (R, x, y, h) => { R.comme('i1', (st) => { enVol(st, x, y, h); }); R.pas(0.5); const g = R.G.i1.st; assert(g.rt.playerCar && g.rt.playerCar.h > h - 90, 'l’invité vole chez lui : ' + (g.rt.playerCar && g.rt.playerCar.h)); return g; };

test('coop : deux appuis rapprochés sur « Sauter » ouvrent la voile sans remonter dans l’avion', () => {
  const R = reseau(1, 4), g = invitVol(R, 60 * T, 60 * T, 500); R.pas(1.2, (s, i) => ({ enter: i % 4 === 0 && i < 20 })); assert(R.s('i1').player.para && !R.s('i1').player.car, 'hôte'); assert(g.player.para && !g.player.car, 'invité');
});
test('coop : l’invité au volant reçoit l’avion prêté par une activité (changement de véhicule d’un seul coup)', () => {
  const R = reseau(1), p = V.lanePt(4, 4, 0); R.comme('i1', (st) => { st.player.x = p.x; st.player.y = p.y; V.enterCar(st, V.makeCar(st, 'sport', p.x, p.y, 0, null, { pret: true })); }); R.pas(0.5); const g = R.G.i1; assert.strictEqual(g.st.rt.playerCar.type, 'sport');
  g.act('jobStart', { id: 'anneaux' }); R.pas(0.6); assert(R.s('i1').live.playerCar.type === 'libellule', 'chez l’hôte'); assert(g.st.rt.playerCar && g.st.rt.playerCar.type === 'libellule' && g.st.rt.playerCar.id === R.s('i1').live.playerCar.id, 'chez l’invité : ' + (g.st.rt.playerCar && g.st.rt.playerCar.type)); assert.strictEqual(g.st.rt.cars.filter((c) => c.drv === 'player').length, 1, 'un seul véhicule conduit');
});
test('coop : l’invité vole pendant que l’hôte est à l’usine ; police, production et altitude suivent', () => {
  const R = reseau(1), st = R.st; st.money.propre = 1e6; E.buyProperty(st, 'pl1'); V.enterProperty(st, 'pl1'); const g = invitVol(R, 60 * T, 60 * T, 400); R.pas(8, () => ({ my: -1 })); assert.strictEqual(R.s(R.me.id).live.inside, 'pl1'); assert(g.rt.playerCar.h > 300 && Math.abs(g.rt.playerCar.h - R.s('i1').live.playerCar.h) < 40); sain(st, 'hôte'); sain(g, 'invité');
});
test('coop : départ de l’invité en vol, sous la voile et en plein saut ; il revient à pied, au sec', () => {
  for (const cas of ['vol', 'voile', 'mer']) {
    const R = reseau(1), x = cas === 'mer' ? (V.W + 14) * T : 60 * T; invitVol(R, x, 60 * T, 500); if (cas !== 'vol') R.comme('i1', (st) => V.exitCar(st)); R.host.onClose('i1'); delete R.G.i1; const p = R.st.coop.players.i1.s.player; assert(!p.car, cas); R.pas(1); const g = R.entre('i1'); R.pas(0.5); const q = R.s('i1').player; assert(!q.car && !q.para, cas + ' : il revient encore suspendu à sa voile'); assert([V.WATER, V.BUILD].indexOf(V.tileAt(q.x, q.y)) < 0, cas + ' : dans l’eau'); assert(g.st && !g.st.player.para);
  }
});
test('coop : monde sauvegardé pendant que tout le monde vole, puis repris', () => {
  const R = reseau(1), st = R.st; enVoile(st, (V.W + 14) * T, 60 * T, 500); invitVol(R, 60 * T, 60 * T, 400); const s = C.deserializeWorld(C.serializeWorld(st)); assert(!s.player.para, 'l’hôte repris sous sa voile'); for (let i = 0; i < 60; i++) C.step(s, DT, {}); assert(ausol(s) && !s.player.car); sain(s, 'monde');
  assert(R.s('i1').live.playerCar.h > 200 && R.st.player.para, 'enregistrer ne pose personne');
});
test('coop : arrivée d’un invité pendant que l’hôte vole au large', () => {
  const R = reseau(1); enVol(R.st, (V.W + 14) * T, 60 * T, 400); R.pas(1); const g = R.entre('i2'); R.pas(1); const p = R.s('i2').player; assert([V.WATER, V.BUILD].indexOf(V.tileAt(p.x, p.y)) < 0, 'nouveau venu dans la mer'); assert(g.st);
});
test('coop : l’arrestation de l’invité sous la voile le pose au commissariat chez lui aussi', () => {
  const R = reseau(1), g = invitVol(R, 60 * T, 60 * T, 400); R.comme('i1', (st) => V.exitCar(st)); R.pas(0.3); assert(g.player.para); R.comme('i1', (st) => { st.wanted.lvl = 2; A.busted(st); }); R.pas(0.5); const d = V.propDef('police').door; assert(!g.player.para && Math.hypot(g.player.x - d.x, g.player.y - d.y) < 60);
});
test('coop : poids des messages en ville, en vol et sur l’île', () => {
  const R = reseau(1); R.pas(3); const mes = (nom, s, f) => { R.poids = [0, 0]; R.lourd = 0; R.pas(s, f); const k = R.poids[0] / s / 1024; R.mes.push(nom + ' ' + Math.round(k) + ' Ko/s'); return k; };
  const v = mes('ville', 4); invitVol(R, 60 * T, 60 * T, 400); const a = mes('vol', 4, () => ({ my: -1 })); R.comme('i1', (st) => V.teleport(st, L.PISTE.x, L.PISTE.y)); R.pas(2); const i = mes('île', 4); console.log('       ' + R.mes.join(' · ')); assert(v < 260 && a < 260 && i < 200);
});

test('une voiture de mission bloquée n’est jamais effacée par la règle anti-bouchon', () => {
  const st = Core.newGame(31); Core.skipTutorial(st); const p = V.lanePt(4, 4, 0), q = V.lanePt(12, 12, 0); V.teleport(st, p.x, p.y);
  const m = V.makeCar(st, 'luxe', q.x, q.y, 0, 'npc', { keep: true, mission: true }), o = V.makeCar(st, 'luxe', q.x + 200, q.y, 0, 'npc', {}); m.stuck = o.stuck = 90; Core.step(st, 1 / 60, {});
  assert(!m.dead && st.rt.cars.indexOf(m) >= 0, 'voiture de mission effacée');
});
test('coop : messages allégés identiques aux complets ; un message perdu est rattrapé en 2 s', () => {
  const R = reseau(1), st = R.st, h = {}, g = {}; let nb = 0, lourd = 0, leger = 0, perdu = 0, repris = -1;
  for (let i = 0; i < 150; i++) {
    R.pas(1 / 15); const plein = JSON.parse(JSON.stringify(C.fastSnap(st, 'i1', false))), env = JSON.stringify(C.alleger(h, C.fastSnap(st, 'i1', false))); lourd += JSON.stringify(plein).length; leger += env.length;
    if (i === 70) continue; // perdu en route
    const r = C.retablir(g, JSON.parse(env)); if (!r) { perdu++; continue; } if (i > 70 && repris < 0) repris = i - 70;
    delete r.d; delete r.n; delete r.id; assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), plein, 'image ' + i); nb++;
  }
  assert(perdu > 0 && repris <= 31, 'reprise après ' + repris); assert(nb > 110); assert(leger < lourd * 0.6, 'gain insuffisant : ' + Math.round(100 * leger / lourd) + ' %'); console.log('       taille : ' + Math.round(100 * leger / lourd) + ' % de l’original');
});

/* ================= données malformées ================= */
const BIZ = [undefined, null, -1, 1e999, -1e999, NaN, 1e308, '', 'x', '__proto__', 'constructor', 'toString', [], {}, { x: NaN }, true, '<img src=x onerror=alert(1)>', 'pl1', 0, 1, 2];
test('coop : commandes et actions malformées d’un invité n’abîment jamais le monde de l’hôte', () => {
  const R = reseau(1), st = R.st, h = R.host; st.money.propre = 1e6; E.buyProperty(st, 'pl1'); let g = 5; const al = () => BIZ[(g = (g * 1103515245 + 12345) & 0x7fffffff) % BIZ.length], vrai = ['x', 'y', 'id', 'pid', 'i', 't', 'r', 'k', 'n', 's', 'd', 'f', 'w', 'rc', 'p', 'a'];
  const NOMS = ['buyProp', 'build', 'destroy', 'rotate', 'setBeltRot', 'upgrade', 'recipe', 'research', 'launder', 'shop', 'accept', 'abandon', 'payRaid', 'waypoint', 'enterProp', 'leaveProp', 'storyStart', 'storyAbort', 'storyRetry', 'jobStart', 'jobAbort', 'paint', 'carUp', 'carFix', 'garageStore', 'garageCall', 'garageSell', 'hire', 'fire', 'facadeUp', 'decor', 'trade', 'turfStart', 'tdStart', 'tdPlace', 'tdWave', 'storyChoice', 'rencAbort', 'larguer', 'ileAchat', 'vetAchat', 'vetPorter', 'photoPrise', '__proto__', ''];
  const propre = JSON.stringify(Object.getOwnPropertyNames(vm.runInContext('Object.prototype', c)));
  for (let n = 0; n < 2500; n++) {
    const a = {}; vrai.forEach((k) => { a[k] = al(); }); if (n % 3 === 0) a.pid = 'pl1'; const m = n % 4 ? { k: 'act', q: n, n: NOMS[n % NOMS.length], a: n % 50 ? a : al() } : { k: 'in', i: { mx: al(), my: al(), abs: al(), attack: al(), attackPressed: al(), weapon: al(), enter: al(), esquive: al(), aim: { x: al(), y: al() }, face: al(), aiming: al(), nitro: al() }, c: { x: st.coop.players.i1.s.player.x, y: st.coop.players.i1.s.player.y, a: al(), m: al(), car: n % 8 ? null : { x: al(), y: al(), a: al(), v: al(), h: al() } } };
    h.onMessage('i1', m); if (n % 5 === 0) { h.step(DT, {}, R.now); Core.drain(st); }
    try { sain({ m: st.money, p: st.coop.players.i1.s.player, h: st.player, w: st.wanted, xp: st.xp, b: st.rt.bullets, mk: st.market, bo: st.bourse }, 'st'); assert.strictEqual(JSON.stringify(Object.getOwnPropertyNames(vm.runInContext('Object.prototype', c))), propre, 'prototype pollué'); } catch (e) { e.message += '  après ' + JSON.stringify(m).slice(0, 300); throw e; }
  }
  const s = C.deserializeWorld(C.serializeWorld(st)); for (let i = 0; i < 30; i++) C.step(s, DT, {}); sain(s, 'monde');
});
test('coop : un véhicule conduit par l’invité ne dépasse ni sa vitesse ni le plafond, même s’il ment', () => {
  const R = reseau(1); invitVol(R, 60 * T, 60 * T, 400); const k = R.s('i1').live.playerCar; R.host.onMessage('i1', { k: 'in', i: { my: -1 }, c: { x: k.x, y: k.y, a: 0, m: 0, car: { x: k.x, y: k.y, a: 0, v: 1e9, h: 1e9 } } }); R.host.step(DT, {}, R.now); assert(k.v <= V.CARS.libellule.v * 2.5 && k.h <= 950, 'v ' + k.v + ' h ' + k.h);
});
test('coop : message d’hôte incomplet ou monde abîmé : l’invité ne plante pas', () => {
  const R = reseau(1), g = R.G.i1; for (const m of [null, 5, 'x', {}, { k: 's' }, { k: 's', me: null, cars: 3 }, { k: 'w' }, { k: 'w', gardes: { __proto__x: 1, i1: 5 } }, { k: 'lobby', players: 4 }, { k: 'ar' }]) { g.onMessage(m, R.now); g.frame(DT, {}, R.now); } R.pas(0.5); assert(g.st.props && g.st.market && g.st.rt.cars);
  const g2 = new C.Guest(null, { id: 'z' }); let fin = 0; g2.on.end = () => { fin++; }; g2.onMessage({ k: 'welcome', world: '{"coop":' }); g2.onMessage({ k: 'welcome', world: '{}' }); assert.strictEqual(fin, 2);
});
test('textes d’un autre joueur : balises retirées du nom, tenue réduite à des identifiants connus', () => {
  const R = reseau(0); R.entre('i1', { name: '<img src=x onerror=alert(1)>"&', garde: { t: { co: '<b>', ha: '__proto__', hc: '9<script>' }, a: ['<b>', '__proto__', 'constructor', 'v-cire'], ph: { portrait: '<b>', __proto__: { x: 1 } } } }); const r = R.st.coop.players.i1; assert(!/[<>"&]/.test(r.name)); assert(!/[<>]/.test(JSON.stringify(r.s.garde)) && r.s.garde.a.length === 1); assert(!/[<>]/.test(JSON.stringify(C.fastSnap(R.st, R.me.id).pl)));
});
test('sauvegarde solo malformée : refusée ou réparée, jamais une partie cassée', () => {
  const base = JSON.parse(Core.serialize(neuf())); const casse = [(s) => { s.player.para = 5; }, (s) => { s.player.car = { type: 'soucoupe', col: '#fff' }; }, (s) => { s.player.car = { type: 'libellule', h: 'haut' }; }, (s) => { s.player.car = 5; }, (s) => { s.large = 3; }, (s) => { s.large = { obj: 4, sauts: null }; }, (s) => { s.garde = 'x'; }, (s) => { s.garde = { a: 3, t: 'x', ph: 7 }; }, (s) => { s.player.x = null; }, (s) => { s.waypoint = { x: null }; }, (s) => { s.vie = 0; }];
  casse.forEach((f, i) => { const s = JSON.parse(JSON.stringify(base)); f(s); const r = Core.load({ getItem: () => JSON.stringify(s) }); if (!r) return; try { pas(r, 1, { my: -1 }); sain(r.player, 'player'); L.init && Core.serialize(r); } catch (e) { e.message = 'cas ' + i + ' ' + f + ' : ' + e.message; throw e; } });
});
/* ================= sauvegardes de la version en ligne =================
 * tests/gtc-sauvegardes-v1.json : produites par la version 2D publiée (branche main, 25 décembre 2026), sans retouche. */
test('sauvegardes de la version en ligne : chargées, jouées, resauvées, rechargées sans rien perdre', () => {
  const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'gtc-sauvegardes-v1.json'), 'utf8')), garde = (s) => JSON.stringify([s.level, s.sp, s.story.done, Object.keys(s.props), s.garage.cars, s.side.gold, s.side.best, s.research.done, s.player.ammo.pistolet, s.seed]);
  for (const n of ['solo', 'bateau', 'debut']) {
    const m = {}, boite = { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; } }; m[Core.SAVE_KEY] = JSON.stringify(F[n]); assert.strictEqual(Core.SAVE_KEY, 'beton.save.v1'); const s = Core.load(boite); assert(s, n + ' illisible'); assert.strictEqual(garde(s), garde(F[n]), n); assert(Math.abs(s.money.propre - F[n].money.propre) < 1); s.raidCd = 1e9;
    pas(s, 20); if (n !== 'bateau') pas(s, 4, { mx: 1 }); assert(n === 'bateau' ? s.rt.playerCar.type === 'bateau' : ausol(s), n); assert(s.large && s.garde && s.vie); assert(Core.save(s, boite)); const r = Core.load(boite); assert(r); assert.strictEqual(garde(r), garde(s), n + ' resauvée'); pas(r, 2); sain(r, n); assert(Core.offline(r, 600));
  }
  const m = { [C.COOP_KEY]: JSON.stringify(F.coop) }, boite = { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; } }; assert.strictEqual(C.COOP_KEY, 'beton.coop.v1'); const w = C.loadWorld(boite); assert(w); assert.strictEqual(Object.keys(w.coop.players).sort().join(), 'ami1,hote1'); assert.strictEqual(w.coop.players.ami1.s.level, 7);
  C.addPlayer(w, 'ami1', 'Ami', { level: 7 }); for (let i = 0; i < 200; i++) C.step(w, DT, {}); assert(C.saveWorld(w, boite)); const w2 = C.loadWorld(boite); assert(w2 && w2.coop.players.ami1.s.level === 7 && w2.coop.players.ami1.s.garde && Object.keys(w2.props).length === Object.keys(F.coop.props).length); sain(w2, 'coop');
});
/* ================= m7 : activités et étapes, vues du ciel ================= */
test('activités de voiture refusées ou véhicule échangé quand on arrive en avion', () => {
  const ko = []; for (const ac of X.ACTIVITIES) { if (/^(anneaux|largage|coursier)$/.test(ac.k)) continue; /* vol prévu ; le coursier livre comme il veut, mais posé (test plus haut) */ const s = neuf(); s.level = 30; enVol(s, 60 * T, 60 * T, 400); const r = Core.applyAction(s, 'jobStart', { id: ac.id }); if (r.ok && s.rt.playerCar && V.CARS[s.rt.playerCar.type].vol && s.rt.playerCar.h > 0) ko.push(ac.id); } assert.strictEqual(ko.join(), '');
});
test('photo de mission : pas depuis une voile à 400 m', () => {
  const st = neuf(), m = X.STORY.find((q) => q.steps && q.steps[0].k === 'photo'); m.req.forEach((r) => st.story.done.push(r)); st.level = 40; assert(Core.applyAction(st, 'storyStart', { id: m.id }).ok); const a = st.story.active; pas(st, 0.1);
  const essai = (h) => { for (let r = 70; r < 240; r += 10) for (let k = 0; k < 16; k++) { const x = a.d.x + Math.cos(k * Math.PI / 8) * r, y = a.d.y + Math.sin(k * Math.PI / 8) * r; if (V.tileAt(x, y) === V.BUILD || !V.los(x, y, a.d.x, a.d.y)) continue; st.player.x = x; st.player.y = y; st.player.a = k * Math.PI / 8 + Math.PI; if (h) st.player.para = { h: h, vz: 0, t: 0 }; else st.player.para = null; pas(st, 0.1, h ? {} : {}); if (a.i > 0 || a.d.f > 0 || a.sub === 'cadre') return true; } return false; };
  assert(!essai(400), 'cadré depuis le ciel'); assert(essai(0), 'à pied, ça marche');
});
test('boss : sa charge ne touche pas un parachutiste', () => {
  const st = neuf(), m = X.STORY.find((q) => q.steps && q.steps.some((s) => s.k === 'boss')), i = m.steps.findIndex((s) => s.k === 'boss'); st.story.done = X.STORY.filter((q) => q !== m).map((q) => q.id); st.level = 40; st.story.flags.fin = true; const r = Core.applyAction(st, 'storyStart', { id: m.id, app: Object.keys(m.apps || m.approches || {})[0] }); assert(r.ok, r.why); const a = st.story.active; a.i = i - 1; X.nextStep(st, a); pas(st, 0.1); const b = st.rt.cars.find((q) => q.id === a.tcar); assert(b, 'boss présent'); st.player.hp = 100; st.player.armor = 0;
  for (let n = 0; n < 90; n++) { st.rt.bullets = []; st.player.para = { h: 400, vz: 0, t: 0 }; st.player.x = b.x + Math.cos(b.a) * 14; st.player.y = b.y + Math.sin(b.a) * 14; a.d.e = 'charge'; a.d.t = 3; b.v = 180; const x = st.player.x, y = st.player.y; pas(st, DT); assert(Math.hypot(st.player.x - x, st.player.y - y) < 12, 'bousculé en plein ciel'); } assert.strictEqual(st.player.hp, 100);
});
test('coop : une voiture préparée et sous nitro garde toute sa vitesse chez l’hôte', () => {
  const R = reseau(1), p = V.lanePt(4, 4, 0); R.st.research.done.push('moteur1', 'moteur2'); R.comme('i1', (st) => { st.player.x = p.x; st.player.y = p.y; V.enterCar(st, V.makeCar(st, 'sport', p.x, p.y, 0, null, { pret: true, cm: { eng: 3, nitro: 1 } })); }); R.pas(0.3); const k = R.s('i1').live.playerCar, v = V.CARS.sport.v * V.carMods(R.st, k).v * 1.39; R.host.onMessage('i1', { k: 'in', i: { my: -1 }, c: { x: k.x, y: k.y, a: 0, m: 0, car: { x: k.x, y: k.y, a: 0, v: v, h: 0 } } }); R.host.step(DT, {}, R.now); assert(k.v > v * 0.93, Math.round(k.v) + ' au lieu de ' + Math.round(v));
});
test('police : une étoile en ville fait toujours partir une patrouille, même quand le tirage est mauvais', () => {
  let rate = 0; for (let g = 1; g < 41; g++) { const st = neuf(g); A.setWanted(st, 2); let vu = 0; for (let i = 0; i < 30 * 5 && !vu; i++) { st.player.hp = 100; st.wanted.unseen = 0; Core.step(st, DT, {}); vu = st.rt.cars.filter((q) => q.drv === 'cop').length; } if (!vu) rate++; } assert.strictEqual(rate, 0, rate + ' parties sur 40 sans patrouille en 5 s');
});

console.log(process.exitCode ? '\nDes tests échouent.' : '\n' + nb + ' tests réussis.');
