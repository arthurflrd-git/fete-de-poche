#!/usr/bin/env node
/* Tests de « Bombe Minute » : node tests/jeux/bombe.test.js */
'use strict';
const assert = require('assert');
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['bombe']);
const g = Core.games.bombe, C = ctx.BombeCore, T = C._t, K = C.K, IT = C.IT;
const pls = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const sec = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = g.hostTick(st, 0.05) || r; return r; };
let n = 0;
function test(name, fn) { try { const x = fn(); n++; console.log('  ✓ ' + name + (x ? ' — ' + x : '')); } catch (e) { console.error('  ✗ ' + name + '\n' + e.stack); process.exit(1); } }
// manche vide : plus de caisses, tout le monde prêt à jouer, sans fermeture ni pluie
function arena(nb, ar, o) {
  const st = g.hostInit(pls(nb), Object.assign({ arene: ar || 'miroirs', seed: 5 }, o)); sec(st, C.CD_S + 0.05); assert.equal(st.ph, 'run');
  st.dyn = st.dyn.map(() => 0); st.items = {}; st.shrinkAt = 1e9; st.rainAt = 1e9; st.dropT = 1e9; st.tEnd = 1e9; st.t = 0;
  st.ids.forEach((id) => { st.pl[id].inv = 0; });
  return st;
}
const put = (st, id, c, r) => Object.assign(st.pl[id], { x: c, z: r, tp: -1, sl: -1 });
const cell = (st, c, r) => r * st.P.W + c;
const inp = (st, id, m) => g.hostInput(st, id, m);
const live = (st) => T.alive(st).join();

test('arènes : départs sur du sol, tout est accessible, plan symétrique, assez de place pour 2 à 8', () => {
  for (const a of C.ARENES) for (const nb of [2, 3, 4, 5, 6, 7, 8]) {
    const [W, H] = C.size(nb), P = C.plan(a.id, W, H);
    P.starts.slice(0, nb).forEach((s) => assert.notEqual(P.s[s], C.PILIER));
    for (let t = 0; t < 10; t += 5) { const M = C.monde(P, P.s.map(() => 0), t, []), E = C.explore(M, { x: 0, z: 0 }, P.s.map(() => Infinity), 4); const libres = P.s.filter((k, i) => !C.fixed(M, i)).length; assert.equal(E.order.length, libres, a.id + ' ' + nb + ' : cases isolées'); }
    for (let i = 0; i < P.N; i++) assert.equal(P.s[i], P.s[P.N - 1 - i], a.id + ' non symétrique');
    const st = g.hostInit(pls(nb), { arene: a.id }), used = new Set();
    st.ids.forEach((id) => { const p = st.pl[id], i = cell(st, p.x, p.z); used.add(i); const M = T.world(st); let ex = 0; for (let d = 0; d < 4; d++) if (C.passable(M, p, p.x + C.DX[d], p.z + C.DZ[d])) ex++; assert(ex >= 2, 'départ enfermé ' + a.id); });
    assert.equal(used.size, nb);
    for (let i = 0; i < st.P.N; i++) assert.equal(st.dyn[i], st.dyn[st.P.N - 1 - i], 'caisses inéquitables');
  }
  return C.ARENES.length + ' arènes × 7 effectifs';
});
test('déplacement : couloirs, arrêt contre un pilier, glissement dans le virage, vitesse', () => {
  const st = arena(2), p = st.pl.p0; put(st, 'p0', 0, 0); put(st, 'p1', 8, 10);
  inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); sec(st, 1); assert(Math.abs(p.x - 3.7) < 0.15 && p.z === 0, 'x=' + p.x);
  put(st, 'p0', 0, 1); inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); sec(st, 0.5); assert(p.x === 0 && p.z === 1, 'bloqué par le pilier');
  // virage demandé un peu tôt puis un peu tard : on entre quand même dans le couloir
  for (const x0 of [1.6, 2.35]) { put(st, 'p0', x0, 0); p.d = x0 < 2 ? 1 : 3; inp(st, 'p0', { t: 'mv', x: 0, z: 1 }); sec(st, 0.8); assert(p.x === 2 && p.z > 1.2, 'virage raté depuis ' + x0 + ' : ' + p.x + ',' + p.z); }
  // pouce en diagonale : on suit l'axe libre
  put(st, 'p0', 0, 1); p.d = 1; inp(st, 'p0', { t: 'mv', x: 0.8, z: 0.6 }); sec(st, 0.5); assert(p.z > 1.5, 'diagonale');
  p.turbo = 4; put(st, 'p0', 0, 0); inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); sec(st, 1); assert(p.x > 5, 'turbo ' + p.x);
  put(st, 'p0', 0, 0); inp(st, 'p0', { t: 'mv', x: -1, z: 0 }); sec(st, 0.3); assert.equal(p.x, 0);
});
test('le joueur reste toujours sur la grille (marche au hasard, toutes arènes, avec caisses)', () => {
  for (const a of C.ARENES) { const st = arena(4, a.id), R = ctx.Party3D.rng(9); st.dyn = st.dyn.map((_, i) => R() < 0.15 && st.P.s[i] === 0 ? 1 : 0);
    st.ids.forEach((id) => { st.pl[id].inv = 1e9; });
    for (let k = 0; k < 1500; k++) { if (k % 7 === 0) st.ids.forEach((id) => inp(st, id, { t: 'mv', x: R() * 2 - 1, z: R() * 2 - 1 })); g.hostTick(st, 0.05); const M = T.world(st);
      st.ids.forEach((id) => { const p = st.pl[id], i = C.cellOf(M, p.x, p.z); assert(p.x >= 0 && p.z >= 0 && p.x <= st.P.W - 1 && p.z <= st.P.H - 1); assert(Math.min(Math.abs(p.x - Math.round(p.x)), Math.abs(p.z - Math.round(p.z))) < 0.11, a.id + ' hors rails ' + p.x + ',' + p.z); assert(!C.fixed(M, i), a.id + ' dans un mur'); }); } }
});
test('prédiction : le téléphone rejoue exactement le même trajet que l’hôte', () => {
  const st = arena(2, 'froid'), me = { x: 0, z: 2, d: 2, ix: 0, iz: 0, sl: -1, turbo: 0, pass: 0, fz: 0 }; put(st, 'p0', 0, 2); st.pl.p0.d = 2; put(st, 'p1', 8, 10); const R = ctx.Party3D.rng(3);
  for (let k = 0; k < 400; k++) { if (k % 6 === 0) { me.ix = Math.round((R() * 2 - 1) * 5) / 5; me.iz = Math.round((R() * 2 - 1) * 5) / 5; const v = ctx.Party3D.readMove({ x: me.ix, z: me.iz }); me.ix = v.x; me.iz = v.z; inp(st, 'p0', { t: 'mv', x: me.ix, z: me.iz }); }
    const s0 = st.acc; g.hostTick(st, 0.05); const steps = Math.round((s0 + 0.05 - st.acc) / C.STEP); for (let q = 0; q < steps; q++) C.stepMove(T.world(st), me, C.STEP);
    assert(Math.abs(me.x - st.pl.p0.x) + Math.abs(me.z - st.pl.p0.z) < 1e-6, 'écart au pas ' + k); }
});
test('pétard : mèche de 2,4 s, croix exacte, piliers et caisses arrêtent le feu', () => {
  const st = arena(2, 'atelier'); st.P = C.plan('miroirs', 9, 11); put(st, 'p0', 4, 4); put(st, 'p1', 8, 10); st.dyn[cell(st, 6, 4)] = 1; st.dyn[cell(st, 7, 4)] = 1;
  inp(st, 'p0', { t: 'b', r: 0, c: cell(st, 4, 4) }); sec(st, 0.05); assert.equal(st.bombs.length, 1); const b = st.bombs[0]; b.range = 3;
  put(st, 'p0', 0, 0); sec(st, 2.2); assert.equal(st.bombs.length, 1, 'trop tôt'); sec(st, 0.25); assert.equal(st.bombs.length, 0, 'trop tard');
  assert.deepEqual([...st.flames[0].cells].sort((a, c) => a - c), [[4, 1], [4, 2], [4, 3], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [4, 5], [4, 6], [4, 7]].map(([c, r]) => cell(st, c, r)).sort((a, c) => a - c));
  assert.equal(st.dyn[cell(st, 6, 4)], 0); assert.equal(st.dyn[cell(st, 7, 4)], 1, 'la 2e caisse doit tenir');
});
test('nombre de pétards limité, une seule bombe par case, bombe infranchissable', () => {
  const st = arena(2), p = st.pl.p0; put(st, 'p0', 0, 0); put(st, 'p1', 8, 10); p.inv = 99;
  inp(st, 'p0', { t: 'b', r: 0, c: 0 }); sec(st, 0.05); inp(st, 'p0', { t: 'b', r: 0, c: 0 }); sec(st, 0.05); assert.equal(st.bombs.length, 1, 'deux bombes sur la même case');
  put(st, 'p0', 2, 0); inp(st, 'p0', { t: 'b', r: 0, c: 2 }); sec(st, 0.05); put(st, 'p0', 4, 0); inp(st, 'p0', { t: 'b', r: 0, c: 4 }); sec(st, 0.05); assert.equal(st.bombs.length, 2, 'limite de 2');
  inp(st, 'p0', { t: 'mv', x: -1, z: 0 }); sec(st, 0.8); assert.equal(p.x, 3, 'traverse une bombe');
});
test('bombe posée en courant avec du retard réseau : on n’est jamais bloqué par sa propre bombe', () => {
  const st = arena(2, 'atelier'); put(st, 'p0', 5.4, 0); st.pl.p0.d = 1; put(st, 'p1', 8, 10); inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); inp(st, 'p0', { t: 'b', r: 0, c: 6 }); sec(st, 0.05); assert.equal(st.bombs[0].x, 6); sec(st, 0.45); assert(st.pl.p0.x > 6.6, 'bloqué en ' + st.pl.p0.x); inp(st, 'p0', { t: 'mv', x: -1, z: 0 }); sec(st, 1); assert(st.pl.p0.x >= 7, 'on ne revient pas dessus');
});
test('réactions en chaîne : bombes, barils, tout saute à la suite', () => {
  const st = arena(2, 'reserve'); put(st, 'p0', 0, 10); put(st, 'p1', 8, 10); st.dyn[cell(st, 4, 0)] = 2;
  T.addBomb(st, K.petard, cell(st, 0, 0), 2, 'p0', { fuse: 0.05 }); T.addBomb(st, K.petard, cell(st, 2, 0), 2, 'p1', { fuse: 9 });
  const seen = new Set(); for (let i = 0; i < 16; i++) { g.hostTick(st, 0.05); st.flames.forEach((f) => seen.add(f.k + ':' + f.o)); }
  assert.deepEqual([...seen].sort(), ['0:p0', '0:p1', '8:p1']); assert.equal(st.dyn[cell(st, 4, 0)], 0);
  const D = C.dangerMap(C.monde(st.P, st.dyn, 0, []), [{ k: 0, x: 0, z: 0, fuse: 0.5, range: 2, rolling: -1 }, { k: 0, x: 2, z: 0, fuse: 2.4, range: 2, rolling: -1 }], [], []); assert(D[4] < 0.7, 'la zone de danger annonce la chaîne');
});
test('chaque pouvoir : vrille, toupie, télécommande, givre, bouquet, mine, barricade, passe-caisse, saut', () => {
  const give = (st, id, t, ch) => { st.pl[id].pw = IT[t]; st.pl[id].ch = ch || 1; }; const use = (st, id) => { inp(st, id, { t: 'p', r: st.rd }); sec(st, 0.05); };
  let st = arena(2); put(st, 'p0', 0, 0); put(st, 'p1', 8, 10); [1, 2, 3].forEach((c) => { st.dyn[c] = 1; }); give(st, 'p0', 'vrille'); use(st, 'p0'); assert.equal(st.bombs[0].k, K.vrille); put(st, 'p0', 8, 8); sec(st, 2.45); assert.deepEqual([st.dyn[1], st.dyn[2], st.dyn[3]], [0, 0, 0], 'vrille');
  assert.equal(st.pl.p0.ch, 0); use(st, 'p0'); assert.equal(st.bombs.length, 0, 'charge épuisée');
  st = arena(2); put(st, 'p0', 0, 0); st.pl.p0.d = 1; put(st, 'p1', 8, 10); st.dyn[6] = 1; give(st, 'p0', 'toupie'); use(st, 'p0'); put(st, 'p0', 0, 10); sec(st, 1); const tb = st.bombs[0]; assert(Math.abs(tb.x - 5) < 0.01 && tb.roll < 0, 'toupie arrêtée en ' + tb.x);
  put(st, 'p0', 5, 0); tb.fuse = 2; put(st, 'p0', 6, 0); st.dyn[6] = 0; inp(st, 'p0', { t: 'mv', x: -1, z: 0 }); sec(st, 0.3); assert(tb.roll === 3 || tb.x < 4.5, 'toupie poussée'); inp(st, 'p0', { t: 'mv', x: 0, z: 0 });
  st = arena(2); put(st, 'p0', 0, 0); put(st, 'p1', 8, 10); give(st, 'p0', 'tele', 1); use(st, 'p0'); put(st, 'p0', 8, 0); sec(st, 4); assert.equal(st.bombs.length, 1, 'attend'); assert(g.snapshot(st, 'p0').P[0][5] & 128); use(st, 'p0'); sec(st, 0.05); assert.equal(st.bombs.length, 0, 'déclenchée'); assert.equal(st.flames[0].k, K.tele);
  st = arena(2); put(st, 'p1', 2, 0); put(st, 'p0', 0, 0); give(st, 'p0', 'givre'); use(st, 'p0'); put(st, 'p0', 8, 10); sec(st, 1.9); assert(st.pl.p1.al && st.pl.p1.fz > 1, 'gelé, pas éliminé'); inp(st, 'p1', { t: 'mv', x: 1, z: 0 }); const x0 = st.pl.p1.x; sec(st, 0.5); assert.equal(st.pl.p1.x, x0, 'immobile'); sec(st, 1.4); assert(st.pl.p1.x > x0, 'dégelé');
  const M = C.monde(C.plan('atelier', 9, 11), Array(99).fill(0), 0, []); assert(C.blast(M, K.bouquet, 4 * 9 + 4, 5).length > C.blast(M, K.petard, 4 * 9 + 4, 2).length + 3, 'étoile');
  st = arena(2); put(st, 'p0', 4, 0); put(st, 'p1', 8, 10); give(st, 'p0', 'mine'); use(st, 'p0'); sec(st, 1.2); assert.equal(st.bombs.length, 1, 'le poseur ne déclenche pas'); assert.equal(g.snapshot(st, 'p0').B.length, 1); assert.equal(g.snapshot(st, 'p1').B.length, 0, 'secret'); assert(!JSON.stringify(g.snapshot(st, 'p1')).includes('"mine",4]')); put(st, 'p0', 0, 10); put(st, 'p1', 5, 0); assert.equal(g.snapshot(st, 'p1').B.length, 1, 'visible de tout près'); put(st, 'p1', 4, 0); sec(st, 0.5); assert(!st.pl.p1.al, 'mine'); assert.equal(st.pl.p0.ko, 1);
  st = arena(2); put(st, 'p0', 0, 0); st.pl.p0.d = 1; put(st, 'p1', 8, 10); give(st, 'p0', 'caisse', 2); use(st, 'p0'); assert.equal(st.dyn[1], 4); use(st, 'p0'); assert.equal(st.pl.p0.ch, 1, 'pas de charge perdue si la case est prise');
  st = arena(2); put(st, 'p0', 0, 0); put(st, 'p1', 8, 10); st.dyn[1] = st.dyn[2] = 1; give(st, 'p0', 'passe'); use(st, 'p0'); inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); sec(st, 0.8); assert(st.pl.p0.x > 2.5, 'passe-caisse'); put(st, 'p0', 2, 0); inp(st, 'p0', { t: 'mv', x: 0, z: 0 }); st.pl.p0.pass = 0.05; sec(st, 0.1); assert.equal(st.dyn[2], 0, 'la caisse craque à la fin du pouvoir');
  st = arena(2); put(st, 'p0', 0, 0); st.pl.p0.d = 1; put(st, 'p1', 8, 10); st.dyn[1] = 1; give(st, 'p0', 'saut'); use(st, 'p0'); assert.equal(st.pl.p0.x, 3); put(st, 'p0', 8, 0); st.pl.p0.d = 1; give(st, 'p0', 'saut'); use(st, 'p0'); assert.equal(st.pl.p0.ch, 1, 'saut impossible contre le mur');
  return '7 types de bombes, 3 pouvoirs de déplacement';
});
test('bonus : pétard, portée, turbo, bouclier (absorbe un coup), plafonds, pouvoir cumulé ou remplacé', () => {
  const st = arena(2), p = st.pl.p0; put(st, 'p1', 8, 10); const take = (t) => { put(st, 'p0', 2, 0); st.items[2] = IT[t]; sec(st, 0.05); assert.equal(st.items[2], undefined); };
  p.ch = 0; take('petard'); assert.equal(p.cap, 3); take('portee'); assert.equal(p.range, 3); take('turbo'); assert.equal(p.turbo, 1); for (let i = 0; i < 9; i++) { take('petard'); take('portee'); take('turbo'); } assert.deepEqual([p.cap, p.range, p.turbo], [5, 6, 4]);
  take('vrille'); assert.deepEqual([p.pw, p.ch], [IT.vrille, 2]); take('vrille'); assert.equal(p.ch, 4); take('vrille'); assert.equal(p.ch, 4); take('saut'); assert.deepEqual([p.pw, p.ch], [IT.saut, 2]);
  take('bouclier'); T.hit(st, p, 'p1', false); assert(p.al && !p.sh && p.inv > 1); T.hit(st, p, 'p1', false); assert(p.al, 'répit'); p.inv = 0; T.hit(st, p, 'p1', false); assert(!p.al); assert.equal(st.pl.p1.ko, 1);
});
test('mécanismes : tapis, miroirs, portes, glace, tuyaux, barils poussés', () => {
  let st = arena(2, 'atelier'); put(st, 'p0', 3, 2); put(st, 'p1', 8, 10); const b = T.addBomb(st, K.petard, cell(st, 4, 2), 1, null, { fuse: 9 }); sec(st, 1); assert(b.x > 4.9, 'bombe emportée ' + b.x); assert(st.pl.p0.x > 3.5, 'joueur emporté');
  st = arena(2, 'miroirs'); put(st, 'p0', 4, 1); put(st, 'p1', 8, 10); inp(st, 'p0', { t: 'mv', x: 0, z: 1 }); for (let i = 0; i < 20 && st.pl.p0.z < 5; i++) g.hostTick(st, 0.05); assert(st.pl.p0.z >= 7.9, 'miroir vers ' + st.pl.p0.z);
  st = arena(2, 'ecluses'); const i0 = cell(st, 1, 4), i1 = cell(st, 4, 1); let M = T.world(st); assert(!C.fixed(M, i0) && C.fixed(M, i1)); put(st, 'p0', 1, 4); put(st, 'p1', 8, 10); st.t = 4.9; const bg = T.addBomb(st, K.petard, cell(st, 7, 4), 1, null, { fuse: 9 }); assert(C.gates(4.9).warn); sec(st, 0.2); M = T.world(st); assert(C.fixed(M, i0) && !C.fixed(M, i1), 'bascule'); assert(st.pl.p0.al && Math.round(st.pl.p0.x) !== 1, 'poussé hors de la porte'); assert(!st.bombs.includes(bg), 'bombe écrasée par la porte');
  st = arena(2, 'froid'); put(st, 'p0', 2, 1); put(st, 'p1', 8, 10); inp(st, 'p0', { t: 'mv', x: 0, z: 1 }); sec(st, 0.5); inp(st, 'p0', { t: 'mv', x: 0, z: 0 }); const z0 = st.pl.p0.z; sec(st, 0.6); assert(st.pl.p0.z > z0 + 1.5, 'glisse'); const bi = T.addBomb(st, K.petard, cell(st, 4, 4), 1, null, { fuse: 9 }); put(st, 'p0', 3, 4); inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); sec(st, 0.6); assert(bi.x > 5, 'bombe poussée sur la glace');
  st = arena(2, 'tuyaux'); const P = st.P, inn = cell(st, 2, 2), out = P.twin[inn]; let c = C.blast(T.world(st), K.petard, cell(st, 0, 2), 2); assert(c.includes(out - 1) && c.includes(out + 1) && c.includes(out - P.W) && !c.includes(inn), 'le feu ressort en croix');
  st = arena(2, 'reserve'); st.dyn[2] = 2; put(st, 'p0', 1, 0); put(st, 'p1', 8, 10); inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); sec(st, 0.35); assert.deepEqual([st.dyn[2], st.dyn[3]], [0, 2]); st.dyn[4] = 1; sec(st, 1.5); assert.equal(st.dyn[3], 2, 'baril bloqué par la caisse');
});
test('murs qui se referment : annoncés, écrasent, bouclier sauve, puis bouquet final', () => {
  const st = arena(3); put(st, 'p0', 0, 0); put(st, 'p1', 4, 4); put(st, 'p2', 8, 10); st.pl.p2.sh = 1; st.shrinkAt = 0.1; st.rainAt = 1e9; sec(st, 0.3); assert(st.warn.length >= 2 && st.dyn[0] === 0); assert(g.snapshot(st, 'p0').W.length >= 2); sec(st, 1.3); assert.equal(st.dyn[0], 3); assert(!st.pl.p0.al, 'écrasé'); assert(st.pl.p2.al && !st.pl.p2.sh, 'bouclier'); assert.notEqual(st.dyn[cell(st, Math.round(st.pl.p2.x), Math.round(st.pl.p2.z))], 3);
  st.pl.p1.inv = st.pl.p2.inv = 1e9; sec(st, 26); assert.equal(st.closeI, st.close.length); assert(st.dyn.filter((d) => d !== 3).length >= 25, 'il reste un centre'); st.rainAt = 0; sec(st, 3); assert(st.bombs.length > 0 || st.flames.length > 0, 'pluie'); assert(st.bombs.every((b) => b.o === null));
});
test('scores exacts : 3 / 2 / 1 / 0, +1 par élimination, ex æquo, dernière manche doublée', () => {
  let st = arena(4); const kill = (id, by) => { st.pl[id].inv = 0; T.hit(st, st.pl[id], by, false); }; put(st, 'p0', 0, 0); put(st, 'p1', 8, 0); put(st, 'p2', 0, 12); put(st, 'p3', 8, 12);
  kill('p3', 'p0'); sec(st, 0.1); kill('p2', 'p1'); sec(st, 0.1); kill('p1', null); sec(st, 0.8); assert.equal(st.ph, 'res'); assert.deepEqual(['p0', 'p1', 'p2', 'p3'].map((x) => st.pl[x].sc), [4, 3, 1, 0]);
  st = arena(4); kill('p3', null); kill('p2', null); sec(st, 0.1); kill('p1', null); sec(st, 0.8); assert.deepEqual(['p0', 'p1', 'p2', 'p3'].map((x) => st.pl[x].sc), [3, 2, 0, 0], 'deux premiers éliminés ensemble');
  st = arena(4); kill('p3', null); sec(st, 0.1); kill('p2', null); kill('p1', 'p0'); kill('p0', null); sec(st, 0.2); assert.equal(st.ph, 'res'); assert.deepEqual(['p0', 'p1', 'p2', 'p3'].map((x) => st.pl[x].sc), [3, 2, 2, 0], 'triple égalité'); assert.equal(st.pl.p0.wins, 0);
  st = arena(2); st.rd = st.nr - 1; kill('p1', 'p0'); sec(st, 0.8); assert.equal(st.pl.p0.sc, 8, 'double');
  st = arena(2); kill('p0', 'p0'); sec(st, 0.8); assert.deepEqual([st.pl.p0.ko, st.pl.p1.sc], [0, 3], 'pas de point pour soi-même');
  st = arena(2); st.tEnd = 0.2; sec(st, 0.3); assert.equal(st.ph, 'res'); assert.deepEqual([st.pl.p0.sc, st.pl.p1.sc], [2, 2], 'temps écoulé');
  st = g.hostInit(pls(3), {}); st.pl.p0.sc = 5; st.pl.p1.sc = 5; st.pl.p2.sc = 9; assert.deepEqual({ ...T.ranks(st).ranks }, { p2: 0, p0: 1, p1: 1 });
});
test('éliminé : marche sur le mur en moins de 2 s, lance un petit pétard, recharge, peut marquer', () => {
  const st = arena(3); put(st, 'p0', 4, 0); put(st, 'p1', 4, 1); put(st, 'p2', 8, 10); T.hit(st, st.pl.p0, null, false); inp(st, 'p0', { t: 'b', r: 0 }); sec(st, 0.5); assert.equal(st.bombs.length, 0); sec(st, 1.8); const p = st.pl.p0; assert(p.z === -1 || p.x === -1 || p.x === 9 || p.z === 11, 'sur le mur');
  const s = g.snapshot(st, 'p0'); assert(s.tg >= 0, 'cible montrée'); assert.equal(g.snapshot(st, 'p1').tg, undefined); inp(st, 'p0', { t: 'b', r: 0 }); sec(st, 0.05); assert.equal(st.bombs.length, 1); assert.equal(st.bombs[0].k, K.mini); inp(st, 'p0', { t: 'b', r: 0 }); sec(st, 0.05); assert.equal(st.bombs.length, 1, 'recharge'); sec(st, 1.75); assert(!st.pl.p1.al, 'touché depuis le bord'); assert.equal(p.ko, 1);
  const L = C.edgeLen(st.P); for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { inp(st, 'p0', { t: 'mv', x, z }); const e = p.ed; for (let i = 0; i < 100; i++) { const q = C.edgePos(st.P, p.ed); assert(q.x === -1 || q.x === st.P.W || q.z === -1 || q.z === st.P.H); if (st.ph === 'run') g.hostTick(st, 0.05); } assert(p.ed >= 0 && p.ed < L); }
});
test('messages invalides, en double, en retard ou d’une autre manche : ignorés', () => {
  const st = arena(2); put(st, 'p0', 0, 0); put(st, 'p1', 8, 10);
  [null, 0, 'x', [], {}, { t: 'mv' }, { t: 'mv', x: 'a', z: NaN }, { t: 'mv', x: Infinity, z: 1 }, { t: 'b' }, { t: 'b', r: 3 }, { t: 'b', r: '0' }, { t: 'p', r: 1 }, { t: 'zz', r: 0 }].forEach((m) => { inp(st, 'p0', m); inp(st, 'inconnu', m); }); sec(st, 0.1); assert.equal(st.bombs.length, 0); assert.equal(st.pl.p0.x, 0);
  inp(st, 'p0', { t: 'mv', x: 99, z: 0 }); assert.equal(st.pl.p0.ix, 1); inp(st, 'p0', { t: 'mv', x: 0, z: 0 });
  for (const c of [NaN, -5, 1e9, 50, '3', null, 0.4]) inp(st, 'p0', { t: 'b', r: 0, c }); sec(st, 0.05); assert.equal(st.bombs.length, 1); assert.deepEqual([st.bombs[0].x, st.bombs[0].z], [0, 0], 'pas de pose à distance');
  const s2 = g.hostInit(pls(2), {}); inp(s2, 'p0', { t: 'b', r: 0, c: 0 }); sec(s2, 0.1); assert.equal(s2.bombs.length, 0, 'pendant le compte à rebours');
  // deux joueurs posent au même instant sur la même case : une seule bombe
  const s3 = arena(2); put(s3, 'p0', 2, 0); put(s3, 'p1', 2, 0); inp(s3, 'p0', { t: 'b', r: 0, c: 2 }); inp(s3, 'p1', { t: 'b', r: 0, c: 2 }); sec(s3, 0.05); assert.equal(s3.bombs.length, 1);
});
test('manches : numéro, arènes toutes différentes au hasard, options, remise à zéro', () => {
  for (const [nb, o, nr] of [[2, {}, 5], [4, {}, 4], [8, { manches: 'court' }, 2], [4, { manches: 'long' }, 7], [3, { manches: 'bidon' }, 5]]) assert.equal(g.hostInit(pls(nb), o).nr, nr);
  const st = g.hostInit(pls(4), {}), ars = [];
  for (let r = 0; r < 4; r++) { ars.push(st.ar); assert.equal(st.rd, r); assert.equal(g.snapshot(st, 'p0').pw0, st.startPw); sec(st, C.CD_S + 0.1); st.pl.p1.cap = 5; st.pl.p1.turbo = 3; ['p1', 'p2', 'p3'].forEach((id) => { st.pl[id].inv = 0; st.pl[id].sh = 0; T.hit(st, st.pl[id], null, false); }); sec(st, 0.8); assert.equal(st.ph, 'res'); if (r < 3) { sec(st, C.RES_S + 0.05); assert.equal(st.pl.p1.cap, 2); assert.equal(st.pl.p1.turbo, 0); assert(st.pl.p1.al); } }
  assert.equal(new Set(ars).size, 4); const res = sec(st, C.RES_S + 0.2); assert.equal(res.ranking[0], 'p0'); assert.equal(res.ranking.length, 4); assert.equal(sec(st, 2), null, 'résultat rendu une seule fois');
  g.options.forEach((o) => o.choices.forEach((c) => assert(c[0] && c[1]))); assert.equal(g.options[0].choices[0][0], 'random');
  const many = (b) => { let k = 0; for (let i = 0; i < 40; i++) { const s = arena(2, 'miroirs', { bonus: b, seed: i + 1 }); s.dyn[1] = 1; T.explode(s, T.addBomb(s, 0, 0, 2, null)); if (s.items[1] !== undefined) k++; } return k; }; assert(many('beaucoup') > many('normal') && many('normal') > many('rare'));
});
test('joueur exclu, déconnecté puis revenu, dernier joueur seul', () => {
  let st = arena(3); inp(st, 'p1', { t: 'mv', x: 1, z: 0 }); g.hostConn(st, 'p1', false); assert.equal(st.pl.p1.ix, 0); g.hostConn(st, 'p1', true); g.hostLeave(st, 'p2'); g.hostLeave(st, 'p2'); g.hostLeave(st, 'zz'); sec(st, 0.5); assert.equal(live(st), 'p0,p1'); assert(!g.snapshot(st, 'p0').P.some((e) => e[0] === 'p2'));
  g.hostLeave(st, 'p1'); let r = null, t = 0; while (!r && t < 20) { r = g.hostTick(st, 0.05); t += 0.05; } assert(r && r.ranking[0] === 'p0' && t < 8, 'fin rapide');
  for (const ph of ['cd', 'res']) { st = g.hostInit(pls(2), {}); if (ph === 'res') { sec(st, 3.5); T.hit(st, st.pl.p0, null, false); sec(st, 1); } assert.equal(st.ph, ph); g.hostLeave(st, 'p0'); r = null; t = 0; while (!r && t < 20) { r = g.hostTick(st, 0.05); t += 0.05; } assert(r, 'bloqué pendant ' + ph); }
});
test('téléphones posés sur la table : la partie se termine seule', () => { const st = g.hostInit(pls(3), {}); let r = null, t = 0; while (!r && t < 400) { r = g.hostTick(st, 0.05); t += 0.05; } assert(r); return Math.round(t) + ' s'; });
test('chaque arène va au bout avec des robots ; durée, taille des snapshots, attente des éliminés', () => {
  let big = 0; const dur = {};
  for (const nb of [2, 3, 4, 8]) { let tot = 0, k = 0; for (const a of nb === 8 ? ['random'] : nb === 3 ? C.ARENES.slice(0, 3).map((x) => x.id) : nb === 4 ? C.ARENES.slice(3).map((x) => x.id) : ['random', 'random']) {
    const st = g.hostInit(pls(nb), a === 'random' ? {} : { arene: a }); let r = null, t = 0; while (!r && t < 600) { st.ids.forEach((id) => { const s = g.snapshot(st, id), m = g.bot(s, id, 'normal'); if (m) inp(st, id, m); }); big = Math.max(big, JSON.stringify(g.snapshot(st, 'p0')).length); r = g.hostTick(st, 0.05); t += 0.05; st.who.forEach((id) => assert(st.pl[id].al || !(st.pl[id].gd > 1.2))); }
    assert(r && r.ranking.length === nb); tot += t; k++; } dur[nb] = Math.round(tot / k); assert(dur[nb] > 70 && dur[nb] < 300, nb + ' joueurs : ' + dur[nb] + ' s'); }
  assert(big < 4096, 'snapshot ' + big); return 'durées ' + JSON.stringify(dur) + ' s, snapshot max ' + big + ' o';
});
test('session complète du cœur, 5 joueurs', () => { const r = simulate(Core, errors, { n: 5, start: { mode: 'single', gid: 'bombe', gopts: { bombe: { arene: 'froid', manches: 'court' } } } }); assert.equal(r.rounds[0].ranking.length, 5); });
assert.equal(errors.length, 0, errors.join());
console.log(n + ' tests réussis');
