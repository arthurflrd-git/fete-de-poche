#!/usr/bin/env node
/* Chute Libre : circuits, physique, obstacles, manches, messages, robots, snapshots.  node tests/jeux/chute.test.js */
'use strict';
const assert = require('assert');
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['chute']);
const K = ctx.ChuteCore, G = Core.games.chute, DT = K.DT;
const ok = (t, f) => { const r = f(); console.log('  ✓ ' + t + (r ? ' — ' + r : '')); };
const pl = (n) => [...Array(n)].map((_, i) => ({ pid: i ? 'b' + i : 'h', name: 'J' + i }));
const game = (n, o) => G.hostInit(pl(n), o || {});
const toRun = (st) => { let g = 0; while (st.ph === 'cd' && g++ < 200) G.hostTick(st, 0.05); assert.strictEqual(st.ph, 'run'); return st; };
const bots = (st, lv, skip) => st.pids.forEach((p) => { if (skip && skip[p] || st.gone[p]) return; const m = G.bot(G.snapshot(st, p), p, lv || 'normal'); if (m) G.hostInput(st, p, m); });
const secOf = (c, t) => c.segs.find((s) => s.t === t);
const free = () => ({ ti: [], dr: [] });
// pose un personnage libre à (x, d) sur le sol
function put(c, x, d, T) { const p = K.newPlayer(c, 0), g = K.ground(c, x, d, 1e6, T || 0, free()); p.x = x; p.d = d; p.y = g.y; p.vx = p.vy = p.vd = 0; p.gr = true; p.go = g.o; p.gk = g.kind; p.gs = g.s; p.gm = g.m; p.gmx = g.mx; p.inv = 0; return p; }

ok('5 circuits, 6 à 10 épreuves chacun, tous avec un choix sûr / risqué et des noms propres', () => {
  assert(K.CIRC_IDS.length >= 4);
  const seq = new Set();
  K.CIRC_IDS.forEach((id) => { const c = K.build(id, 5); assert(c.segs.length >= 6 && c.segs.length <= 10, id); assert(c.segs.some((s) => s.t === 'fourche')); c.segs.forEach((s) => assert(s.n && s.n.length > 3)); assert.strictEqual(new Set(c.segs.map((s) => s.n)).size, c.segs.length); seq.add(c.segs.map((s) => s.t).join()); });
  assert.strictEqual(seq.size, K.CIRC_IDS.length);
  return K.CIRC_IDS.map((i) => K.build(i, 5).segs.length).join(', ') + ' épreuves';
});
ok('le parcours descend toujours et se régénère à l’identique depuis la graine', () => {
  K.CIRC_IDS.forEach((id) => { for (let s = 1; s < 12; s++) { const c = K.build(id, s * 77); for (let i = 1; i < c.cps.length; i++) assert(c.cps[i].y < c.cps[i - 1].y - 1 && c.cps[i].d > c.cps[i - 1].d); assert(c.pool.y < c.cps[c.cps.length - 1].y - 15); } });
  const a = JSON.stringify(K.build('foire', 99).hz); for (let i = 0; i < 40; i++) K.build('jouets', i + 1000); assert.strictEqual(JSON.stringify(K.build('foire', 99).hz), a);
});
ok('points de contrôle fréquents (moins de 55 m) et sol sous chaque départ, à 8', () => {
  K.CIRC_IDS.forEach((id) => { const c = K.build(id, 3); c.cps.forEach((cp, k) => { if (k) assert(cp.d - c.cps[k - 1].d < 55, id + ' ' + (cp.d - c.cps[k - 1].d)); for (let s = 0; s < 8; s++) { const p = K.newPlayer(c, s); p.cp = k; K.place(c, p); const g = K.ground(c, p.x, p.d, p.y + 0.1, 0, free()); assert(Math.abs(g.y - cp.y) < 0.05, id + ' cp' + k + ' place ' + s); } }); });
});
ok('piment : les obstacles tournent plus ou moins vite', () => {
  const v = [0, 1, 2].map((k) => Math.abs(K.build('foire', 8, k).hz.find((h) => h.t === 'hm').w)); assert(v[0] < v[1] && v[1] < v[2]);
});
ok('courir, sauter, plonger', () => {
  const c = K.build('dejeuner', 4), p = put(c, 0, -5);
  for (let i = 0; i < 30; i++) K.step(c, p, 0, 1, i * DT, free()); assert(p.vd > 6.5 && p.vd < 8, 'vitesse ' + p.vd);
  K.jump(p); let top = p.y; const y0 = p.y; for (let i = 0; i < 30; i++) { K.step(c, p, 0, 1, 1, free()); top = Math.max(top, p.y); } assert(top - y0 > 1.2 && top - y0 < 2, 'hauteur ' + (top - y0));
  const q = put(c, 0, -5); K.dive(q); K.step(c, q, 0, 1, 1, free()); assert(q.bel > 0 && q.vd > 10); const dn = q.dn; K.dive(q); K.step(c, q, 0, 1, 1, free()); assert.strictEqual(q.dn, dn, 'pas deux plongeons d’affilée');
});
ok('sol glissant : on dérape ; toboggan : on file tout seul', () => {
  const c = K.build('dejeuner', 4), s = secOf(c, 'savonnette'), p = put(c, 0, s.d0 + 1.2), n = put(c, 0, -5);
  p.vx = n.vx = 6; for (let i = 0; i < 12; i++) { K.step(c, p, 0, 0, 0, free()); K.step(c, n, 0, 0, 0, free()); } assert(p.vx > 4 && n.vx < 1, p.vx + ' ' + n.vx);
  const t = secOf(c, 'toboggan'), q = put(c, 0, t.d0 + 6); let mx = 0; for (let i = 0; i < 160; i++) { K.step(c, q, 0, 0, 0, free()); mx = Math.max(mx, q.vd); } assert(mx > 9, 'glisse à ' + mx);
});
function hitTest(id, type, make) { // cherche un instant où l'obstacle touche un joueur immobile
  const c = K.build(id, 21), h = c.hz.find((x) => x.t === type); assert(h, type);
  for (let T = 5; T < 14; T += DT) { const p = make(c, h, T); K.step(c, p, 0, 0, T, free()); if (p.rag > 0) return p; }
  assert.fail(type + ' ne touche jamais');
}
ok('chaque obstacle met en vrille : marteau, barre, gant, boulet', () => {
  const a = hitTest('foire', 'hm', (c, h, T) => put(c, h.x, h.d, T)); assert(a.gam === 1 && a.hitBy === 'marteau' && Math.abs(a.vx) > 8);
  const b = hitTest('foire', 'sw', (c, h, T) => put(c, h.x + 2, h.d, T)); assert.strictEqual(b.hitBy, 'barre');
  const g = hitTest('foire', 'pi', (c, h, T) => put(c, 0, h.d, T)); assert(g.hitBy === 'gant');
  const o = hitTest('foire', 'bl', (c, h, T) => put(c, K.strAt(c.strips[h.s], h.d0 + 15, {}).x, h.d0 + 15, T)); assert(o.hitBy === 'boulet' && o.vd > 8, 'le boulet pousse vers le bas');
});
ok('on se relève en moins de 1,3 s, puis on est protégé un instant', () => {
  const c = K.build('foire', 21), p = put(c, 0, -5); K.knock(p, 0, 5, 1, 1.0, 'marteau'); let t = 0; while (p.rag > 0) { K.step(c, p, 0, 0, 0, free()); t += DT; assert(t < 1.3); } assert(p.inv > 0.5);
});
ok('coussins et plots font rebondir, anneaux accélèrent, souffleries poussent et portent', () => {
  const c = K.build('foire', 21), b = c.boxes.find((x) => x.bo), p = put(c, b.x, b.d); p.y += 2; p.gr = false; p.go = null; for (let i = 0; i < 40 && !p.bn; i++) K.step(c, p, 0, 0, 0, free()); assert(p.bn === 1 && p.vy > 9);
  const h = c.hz.find((x) => x.t === 'bp'), q = put(c, h.x, h.d - 1.3); q.vd = 9; for (let i = 0; i < 20 && !q.bn; i++) K.step(c, q, 0, 1, 0, free()); assert(q.bn === 1 && q.vd < 0);
  const r = c.hz.find((x) => x.t === 'ring'), a = put(c, r.x, r.d - 1); a.vd = 9; for (let i = 0; i < 20 && !a.rn; i++) K.step(c, a, 0, 0, 0, free()); assert(a.rn === 1 && a.vd > 12);
  const c2 = K.build('buanderie', 21), f = c2.hz.find((x) => x.t === 'fan'); let T = 0; while (!K.fanOn(f, T)) T += 0.05; const w = put(c2, 0, f.d); for (let i = 0; i < 12; i++) K.step(c2, w, 0, 0, T, free()); assert(Math.abs(w.vx) > 0.5 && Math.sign(w.vx) === Math.sign(f.ax));
  const u = c2.hz.find((x) => x.t === 'up'), z = put(c2, 0, u.d0 - 0.5); for (let i = 0; i < 160; i++) K.step(c2, z, 0, 1, 0, free()); assert(z.falls === 0 && z.d > u.d1, 'le souffle porte jusqu’en face');
});
ok('plateformes mobiles et manèges emportent le joueur ; tapis qui changent de sens', () => {
  const c = K.build('dejeuner', 21), b = c.boxes.find((x) => x.mv && Math.abs(x.mv.ax) > 1), A = {}; let T = 3; K.boxAt(b, T, A); const p = put(c, A.x, A.d, T), dx = p.x - A.x; for (let i = 0; i < 90; i++) { K.step(c, p, 0, 0, T, free()); T += DT; } K.boxAt(b, T, A); assert(Math.abs(p.x - A.x - dx) < 0.1 && p.gr);
  const f = K.build('foire', 21), d = f.discs[0], q = put(f, d.x + 2, d.d, 0); for (let i = 0; i < 60; i++) K.step(f, q, 0, 0, 0, free()); assert(Math.abs(q.d - d.d) > 1 && Math.abs(Math.hypot(q.x - d.x, q.d - d.d) - 2) < 0.1);
  const e = K.build('chantier', 21).strips.find((s) => s.cv).cv, v = [...Array(60)].map((_, i) => K.cvAt(e, i * 0.1)); assert(Math.max(...v) > 3 && Math.min(...v) < -3);
});
ok('dalles : tremblent, tombent, reviennent', () => {
  const st = toRun(game(2, { circuit: 'dejeuner' })), b = st.c.boxes.find((x) => x.ti !== undefined), p = st.P.h; Object.assign(p, { x: b.x, d: b.d, y: b.y, vd: 0, vx: 0, gr: true, go: b, gk: 'b' }); G.hostTick(st, 0.05);
  assert.strictEqual(st.ti[b.ti], 1); let g = 0; while (st.ti[b.ti] === 1 && g++ < 30) G.hostTick(st, 0.05); assert.strictEqual(st.ti[b.ti], 2); assert(!K.solid(b, st)); p.d = 0; p.y = 0; p.x = 0; g = 0; while (st.ti[b.ti] === 2 && g++ < 80) G.hostTick(st, 0.05); assert.strictEqual(st.ti[b.ti], 0); assert(K.solid(b, st));
});
ok('portes : au moins une vraie par mur, secret jamais envoyé, fausse = gamelle, vraie = passage', () => {
  for (let k = 0; k < 60; k++) { const st = game(2, { circuit: 'foire', piment: k % 3 ? 'fort' : undefined }); st.c.rows.forEach((r) => { let n = 0; for (let q = 0; q < r.n; q++) if (st.real[r.i0 + q]) n++; assert(n >= 1 && n < 4); }); assert(!('real' in G.snapshot(st, 'h')) && !/real/.test(JSON.stringify(G.snapshot(st, 'h')))); }
  const st = toRun(game(2, { circuit: 'foire' })), r = st.c.rows[0]; st.real[r.i0] = true; st.real[r.i0 + 1] = false;
  const run = (k) => { const b = st.c.boxes.find((x) => x.dr === r.i0 + k), p = st.P.h; Object.assign(p, { x: b.x, d: b.d - 2, y: K.ground(st.c, b.x, b.d - 2, 1e6, 0, st).y, vx: 0, vd: 5, gr: true, go: null, inv: 0, rag: 0, gam: 0 }); p.ix = 0; p.iz = 1; for (let i = 0; i < 14; i++) G.hostTick(st, 0.05); return p; };
  const f = run(1); assert(st.dr[r.i0 + 1] === 2 && f.gam === 1 && f.d < r.d); const v = run(0); assert(st.dr[r.i0] === 1 && v.d > r.d && v.gam === 0);
});
ok('chute dans le vide : retour au dernier drapeau en moins de 1,5 s, partout', () => {
  let worst = 0;
  K.CIRC_IDS.forEach((id) => { const c = K.build(id, 31); c.cps.forEach((cp, k) => { const p = K.newPlayer(c, 2); p.cp = k; K.place(c, p); p.x = 30; p.d = cp.d + 6; p.gr = false; p.go = null; let t = 0; while (p.rs === 0 && t < 5) { K.step(c, p, 0, 0, t, free()); t += DT; } worst = Math.max(worst, t); assert(p.falls === 1 && p.cp === k); }); });
  assert(worst < 1.5, 'pire : ' + worst.toFixed(2)); return 'pire cas ' + worst.toFixed(2) + ' s';
});
ok('coup de pouce : 4 chutes au même endroit = étape suivante', () => {
  const c = K.build('foire', 3), p = K.newPlayer(c, 0); for (let k = 0; k < 4; k++) { p.x = 40; p.y = -40; p.gr = false; p.go = null; const rs = p.rs; for (let i = 0; i < 300 && p.rs === rs; i++) K.step(c, p, 0, 0, 0, free()); } assert.strictEqual(p.cp, 1);
});
ok('plongeon sur un voisin : il part en vrille, une seule fois, jamais pendant sa protection', () => {
  const st = toRun(game(2, { circuit: 'jouets' })), a = st.P.h, b = st.P.b1; a.x = 0; a.d = -3; b.x = 0; b.d = -1.4; a.y = b.y = 0; b.inv = 0; a.iz = 1; G.hostInput(st, 'h', { t: 'i', r: 0, x: 0, z: 1, j: 0, p: 1 }); for (let i = 0; i < 8; i++) G.hostTick(st, 0.05);
  assert(b.gam === 1 && b.hitBy === 'plongeon' && st.tot.h.vic === 1); assert(st.ev.some((e) => e[1] === 'gam' && e[2] === 'b1' && e[5] === 'h'));
});
ok('aide aux derniers : un peu plus rapide, plafonnée à 10 %', () => { const st = toRun(game(2, {})); st.P.h.d = 200; st.P.h.y = K.ground(st.c, 0, 200, 1e6, 0, st).y; G.hostTick(st, 0.05); assert(st.P.b1.aid > 0.05 && st.P.b1.aid <= 0.1 && st.P.h.aid === 0); });

ok('messages invalides, en double, en retard ou avant le départ : ignorés sans casse', () => {
  const st = game(2, {}); G.hostInput(st, 'h', { t: 'i', r: 0, x: 0, z: 1, j: 1, p: 0 }); assert.strictEqual(st.P.h.jb, 0, 'pas de saut avant le départ'); toRun(st);
  [null, undefined, 3, 'x', [], {}, { t: 'mv' }, { t: 'i', x: NaN, z: 'a' }, { t: 'i', x: 1e9, z: -1e9, j: {}, p: [] }, { t: 'i', r: 7, x: 1, z: 1, j: 9 }].forEach((m) => { G.hostInput(st, 'h', m); G.hostInput(st, 'inconnu', m); });
  assert(Math.hypot(st.P.h.ix, st.P.h.iz) <= 1.0001); const js = st.P.h.js; G.hostInput(st, 'h', { t: 'i', r: 0, x: 0, z: 0, j: js + 1, p: 0 }); G.hostTick(st, 0.05); const jn = st.P.h.jn; assert(jn >= 1); G.hostInput(st, 'h', { t: 'i', r: 0, x: 0, z: 0, j: js + 1, p: 0 }); for (let i = 0; i < 30; i++) G.hostTick(st, 0.05); assert.strictEqual(st.P.h.jn, jn, 'le même numéro ne refait pas sauter');
  G.hostInput(st, 'h', { t: 'i', r: 5, x: 1, z: 0, j: 99, p: 0 }); G.hostTick(st, 0.05); assert.strictEqual(st.P.h.jn, jn);
});
ok('fin de manche : 20 s après le premier, points 10-8-6…, cumul et ex æquo', () => {
  const st = toRun(game(3, { manches: '3' })); st.P.h.d = st.c.fin.d + 1; G.hostTick(st, 0.05); assert.strictEqual(st.P.h.fin, 1); assert(st.left > 19 && st.left <= 20);
  st.P.b1.d = 60; st.P.b1.y = -5; let t = 0; while (st.ph === 'run') { G.hostTick(st, 0.05); t += 0.05; } assert(t > 19 && t < 20.2, 'durée ' + t); assert.deepStrictEqual([st.pts.h, st.pts.b1, st.pts.b2], [10, 8, 6]);
  const s2 = game(4, {}); s2.pts = { h: 18, b1: 24, b2: 18, b3: 10 }; assert.deepStrictEqual({ ...K.ranks(s2) }, { h: 1, b1: 0, b2: 1, b3: 3 });
});
ok('tous arrivés : on enchaîne tout de suite ; personne n’avance : la manche s’arrête quand même', () => {
  const st = toRun(game(2, { manches: '3' })); st.P.h.d = st.P.b1.d = st.c.fin.d + 1; let t = 0; while (st.ph === 'run') { G.hostTick(st, 0.05); t += 0.05; } assert(t < 2); while (st.ph === 'res') { G.hostTick(st, 0.05); t += 0.05; } assert(st.round === 1 && st.ph === 'cd' && t < 8);
  const s2 = toRun(game(2, { manches: '1' })); t = 0; let r = null; while (!r && t < 200) { r = G.hostTick(s2, 0.05); t += 0.05; } assert(r && r.ranks && t < K.LIMIT + 9); assert.strictEqual(G.hostTick(s2, 0.05), null, 'résultat rendu une seule fois');
});
ok('trois circuits différents tirés au hasard ; options respectées', () => {
  for (let i = 0; i < 20; i++) assert.strictEqual(new Set(game(2, {}).list).size, 3);
  assert.deepStrictEqual([...game(2, { circuit: 'jouets', manches: '5' }).list], Array(5).fill('jouets')); assert.strictEqual(game(2, { manches: '1' }).n, 1); assert.strictEqual(game(2, { piment: 'fort' }).piment, 2);
  G.options.forEach((o) => o.choices.forEach((c) => { const st = game(2, { [o.id]: c[0] }); assert(G.snapshot(st, 'h').c); }));
});
K.CIRC_IDS.forEach((id) => ok('« ' + K.CIRCUITS[id].n + ' » : des robots normaux arrivent en bas (3 graines, chemin sûr et risqué)', () => {
  let fin = 0, tot = 0, tm = [];
  for (let k = 0; k < 3; k++) { const st = toRun(game(4, { circuit: id, manches: '1' })); let g = 0; while (st.ph === 'run' && g++ < 3000) { bots(st); G.hostTick(st, 0.05); } st.pids.forEach((p) => { tot++; if (st.P[p].fin) { fin++; tm.push(st.P[p].finT); } }); }
  assert(fin / tot >= 0.75, fin + '/' + tot); return fin + '/' + tot + ' arrivés, ' + (tm.reduce((a, b) => a + b, 0) / tm.length).toFixed(0) + ' s en moyenne';
}));
ok('départ en pleine manche, puis dernier seul : la partie se termine', () => {
  const st = toRun(game(3, { manches: '1' })); G.hostLeave(st, 'b1'); G.hostLeave(st, 'b2'); let r = null, g = 0; while (!r && g++ < 4000) { bots(st); r = G.hostTick(st, 0.05); } assert.deepStrictEqual({ ...r.ranks }, { h: 0 }); assert.strictEqual(G.snapshot(st, 'h').P.length, 1);
  const s2 = toRun(game(2, {})); G.hostLeave(s2, 'h'); G.hostLeave(s2, 'b1'); r = null; g = 0; while (!r && g++ < 400) r = G.hostTick(s2, 0.05); assert(r, 'plus personne');
});
ok('déconnexion : le joystick se relâche, le retour reprend la main', () => { const st = toRun(game(2, {})); G.hostInput(st, 'b1', { t: 'i', r: 0, x: 1, z: 0, j: 0, p: 0 }); G.hostConn(st, 'b1', false); assert.strictEqual(st.P.b1.ix, 0); G.hostConn(st, 'b1', true); G.hostInput(st, 'b1', { t: 'i', r: 0, x: 0, z: 1, j: 0, p: 0 }); assert.strictEqual(st.P.b1.iz, 1); });
ok('snapshot : moins de 4 Ko à 8 joueurs tout au long d’une partie, état physique fidèle', () => {
  const st = game(8, { manches: '1' }); let max = 0, g = 0, r = null; while (!r && g++ < 4000) { bots(st); r = G.hostTick(st, 0.05); if (g % 5 === 0) max = Math.max(max, JSON.stringify(G.snapshot(st, 'b3')).length); } assert(max < 4000, max + ' octets'); assert(!('me' in G.snapshot(st, 'spectateur')));
  const s2 = toRun(game(2, { circuit: 'foire' })); for (let i = 0; i < 60; i++) { bots(s2); G.hostTick(s2, 0.05); } const s = G.snapshot(s2, 'h'), p = K.hydrate(s2.c, s.me, s.T, K.world(s)); assert(Math.abs(p.d - s2.P.h.d) < 0.01 && p.gr === s2.P.h.gr); return max + ' octets au plus';
});
ok('durée d’une partie complète (3 manches) à 2, 4 et 8 joueurs', () => [2, 4, 8].map((n) => { const st = game(n, {}); let t = 0, r = null; while (!r && t < 600) { bots(st, 'facile'); r = G.hostTick(st, 0.05); t += 0.05; } assert(r && t > 120 && t < 330, n + ' joueurs : ' + t); return n + ' : ' + (t / 60).toFixed(1) + ' min'; }).join(', '));
ok('session complète avec exclusion et coupure', () => { const r = simulate(Core, errors, { n: 4, start: { mode: 'single', gid: 'chute' }, kickAt: 20, offAt: 10, backAt: 12 }); return r.simSeconds + ' s'; });
assert.strictEqual(errors.length, 0, errors.join());
