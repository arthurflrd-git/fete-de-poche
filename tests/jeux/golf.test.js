#!/usr/bin/env node
/* Golf de l'Impossible : trous, physique de balle, objets, manches, messages, robots, snapshots.  node tests/jeux/golf.test.js */
'use strict';
const assert = require('assert');
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['golf']);
const K = ctx.GolfCore, G = Core.games.golf, DT = K.DT, M0 = K.mods(null);
const ok = (t, f) => { const r = f(); console.log('  ✓ ' + t + (r ? ' — ' + r : '')); };
const pl = (n) => [...Array(n)].map((_, i) => ({ pid: i ? 'b' + i : 'h', name: 'J' + i }));
const game = (n, o) => G.hostInit(pl(n), o || {});
const toPlay = (st) => { let g = 0; while (st.ph !== 'jeu' && g++ < 200) G.hostTick(st, 0.05); assert.strictEqual(st.ph, 'jeu'); return st; };
const on = (id, n, o) => { const st = game(n || 2, Object.assign({ surprises: 'non' }, o)); st.list = st.list.map(() => id); K.startHole(st); return toPlay(st); };
const tir = (st, p, a, w) => G.hostInput(st, p, { t: 'tir', h: st.h, n: st.P[p].n, a, p: w });
const run = (st, s) => { let r = null; for (let i = 0; i < s * 20 && !r; i++) r = G.hostTick(st, 0.05); return r; };
const bots = (st, lv) => st.pids.forEach((p) => { if (st.gone[p]) return; const m = G.bot(G.snapshot(st, p), p, lv || 'normal'); if (m) G.hostInput(st, p, m); });
const at = (H, x, z, T) => { const y = K.topY(H, x, z, 0.05), b = K.newBall(x, z, y); b.f = K.floorAt(H, x, z, y + 0.3, T || 0).f; b.st = 1; return b; };
const go = (H, b, T, s, M, ev) => { for (let i = 0; i < s / DT && b.st < 3; i++) { K.step(H, b, T + i * DT, DT, M || M0, ev || null); if (b.st === 0 && i > 30) break; } return b; };
const UP = Math.PI; // vers le haut de l'écran

ok('18 trous, 3 parcours de 6, noms et pars', () => {
  assert.strictEqual(K.TROU_IDS.length, 18); assert.strictEqual(K.PARC_IDS.length, 3); const s = new Set();
  K.PARC_IDS.forEach((p) => { assert.strictEqual(K.PARCOURS[p].l.length, 6); K.PARCOURS[p].l.forEach((t) => s.add(t)); }); assert.strictEqual(s.size, 18);
  K.TROU_IDS.forEach((t) => { const H = K.hole(t); assert(H.n.length > 4 && H.par >= 2 && H.par <= 4); });
});
ok('chaque trou : les 8 départs sont sur le sol, le trou aussi (même quand il bouge), un chemin existe', () => {
  K.TROU_IDS.forEach((t) => { const H = K.hole(t); for (let q = 0; q < 4; q++) for (let r = 0; r < 2; r++) assert(K.topY(H, (q - 1.5) * 0.62, 0.6 + r * 0.62) !== null, t); for (let T = 0; T < 9; T += 0.3) assert(K.topY(H, K.cupAt(H, T), H.cup.z) !== null, t + ' trou dans le vide'); assert(K.dist(t, 0, 0.6) < 60, t + ' injoignable'); });
});
K.PARC_IDS.forEach((pc) => ok('« ' + K.PARCOURS[pc].n + ' » : chaque trou est rentré par des robots', () => K.PARCOURS[pc].l.map((id) => {
  let inn = 0, tot = 0, sum = 0; for (let k = 0; k < 2; k++) { const st = on(id, 4); let g = 0; while (st.ph === 'jeu' && g++ < 1500) { bots(st, 'normal'); G.hostTick(st, 0.05); } st.pids.forEach((p) => { tot++; if (st.sc[p][0] < K.RATE) inn++; sum += st.sc[p][0]; }); }
  assert(inn >= tot * 0.6, id + ' ' + inn + '/' + tot); return id + ' ' + (sum / tot).toFixed(1);
}).join(', ')));
ok('surprises : les 18 trous restent faisables avec chacune des 4 règles', () => {
  K.SURP_IDS.forEach((s) => K.TROU_IDS.forEach((id) => {
    let done = false; for (let k = 0; k < 4 && !done; k++) { const st = on(id, 2); st.sp = { id: s, a: 1 + k }; st.M = K.mods(st.sp); let g = 0; while (st.ph === 'jeu' && !st.rk && g++ < 1400) { bots(st, 'normal'); G.hostTick(st, 0.05); } done = st.rk > 0; } assert(done, id + ' + ' + s);
  }));
});

ok('puissance : plus on tire, plus ça va loin ; la balle s’arrête', () => {
  const H = K.hole('aimants'); let last = 0; [0.1, 0.3, 0.5].forEach((p) => { const b = at(H, 3.4, 1); K.shoot(b, UP, p); go(H, b, 0, 9); assert.strictEqual(b.st, 0); assert(1 - b.z > last + 0.3, String(b.z)); last = 1 - b.z; });
});
ok('jamais à travers un mur : 6 000 tirs à pleine puissance dans tous les sens', () => {
  const boite = K.hole('aimants'); let n = 0;
  for (let i = 0; i < 6000; i++) { const b = at(boite, (Math.random() - 0.5) * 7, -15 + Math.random() * 16); K.shoot(b, Math.random() * 6.283, 1); for (let k = 0; k < 90; k++) K.step(boite, b, k * DT, DT, M0, null); if (b.st > 2) { assert.notStrictEqual(b.st, 4, 'sortie'); continue; } assert(Math.abs(b.x) < 3.95 && b.z > -15.95 && b.z < 1.95, b.x + ' ' + b.z); n++; }
  return n + ' trajectoires contrôlées';
});
ok('même graine, même tir = même trajectoire (physique déterministe)', () => { const H = K.hole('kraken'), r = () => { const b = at(H, 0, 0.6); K.shoot(b, UP + 0.02, 0.9); go(H, b, 3.7, 6); return [b.x, b.y, b.z, b.st].join(); }; assert.strictEqual(r(), r()); });
ok('arrêt garanti : après 9 s au plus on peut toujours rejouer, sur les 18 trous', () => {
  K.TROU_IDS.forEach((id) => { const H = K.hole(id); for (let k = 0; k < 14; k++) { const b = at(H, 0, 0.6); K.shoot(b, UP + (Math.random() - 0.5) * 2, 0.3 + Math.random() * 0.7); let t = 0, T = Math.random() * 30; while (b.st < 3 && !K.canShoot(b)) { K.step(H, b, T + t, DT, M0, null); t += DT; assert(t < 14, id + ' bloquée'); } } });
});
ok('aucune balle ne disparaît : toujours sur un sol, dans un engin, rentrée ou à l’eau', () => {
  K.TROU_IDS.forEach((id) => { const H = K.hole(id); for (let k = 0; k < 40; k++) { const b = at(H, 0, 0.6); K.shoot(b, Math.random() * 6.283, Math.random()); go(H, b, Math.random() * 30, 14); assert([b.x, b.y, b.z].every(isFinite)); if (b.st < 2) assert(b.x > H.bb[0] - 0.5 && b.x < H.bb[2] + 0.5 && b.z > H.bb[1] - 0.5 && b.z < H.bb[3] + 0.5 && b.y > -1.5, id); } });
});
ok('le trou : avale une balle calme, laisse passer une fusée', () => {
  const H = K.hole('aimants'), a = at(H, 0, H.cup.z - 0.8); a.vz = 4; go(H, a, 0, 2); assert.strictEqual(a.st, 3);
  const b = at(H, 0, H.cup.z - 0.8); b.vz = 14; for (let i = 0; i < 20; i++) K.step(H, b, 0, DT, M0, null); assert(b.st !== 3 && b.z > H.cup.z + 0.4);
});
ok('sols : le sable freine, le tapis entraîne, la bosse repousse', () => {
  const s = K.hole('bouffi'), a = at(s, -4, -11.2); a.vz = -4; const z0 = a.z; go(s, a, 0, 4); const d1 = z0 - a.z; assert(d1 > 0.2 && d1 < 1.2, 'sable ' + d1);
  const t = K.hole('tapis'), b = at(t, -2, -5); for (let i = 0; i < 90; i++) K.step(t, b, 0, DT, M0, null); assert(b.z < -6.5, 'tapis ' + b.z); const c = at(t, 0, -6); for (let i = 0; i < 90; i++) K.step(t, c, 0, DT, M0, null); assert(c.z > -4.5);
  const h = K.hole('citrouille'), e = at(h, 0, -8.2); go(h, e, 0, 4); assert(e.z > -7.9, 'pente ' + e.z);
});
function evs(id, x, z, vx, vz, T, s) { const H = K.hole(id), l = [], b = at(H, x, z, T); b.vx = vx; b.vz = vz; go(H, b, T || 0, s || 2, M0, (t) => l.push(t)); return { b, l, H }; }
ok('champignon : renvoie plus fort', () => { const r = evs('radis', 0, -9, 0, -4, 0, 0.8); assert(r.l.includes('champi')); assert(r.b.z > -9.8); });
ok('canon : envoie la balle dans les airs jusqu’à l’île d’en face ; le canon indécis change de cible', () => {
  const r = evs('abordage', 0, -2.8, 0, -4, 0, 6); assert(r.l.includes('canon') && r.l.includes('feu') && r.b.z < -10.5 && r.b.st < 4); const X = new Set(); for (let T = 0; T < 6; T += 0.5) { const q = evs('bouffi', 0, -2.2, 0, -4, T, 6); assert(q.l.includes('feu')); X.add(Math.round(q.b.x)); } assert(X.size >= 3);
});
ok('taupes, portails, ressort, looping, tremplin', () => {
  const t = evs('taupes', 0, -5, 0, -3, 0, 1.6); assert(t.l.includes('sort') && t.b.z < -8);
  let p = null; for (let T = 0; T < 6 && !p; T += 0.2) { const q = evs('portes', 0, -4, 0, -5, T, 1.5); if (q.l.includes('portail')) p = q; } assert(p && p.b.z < -8);
  const r = evs('tonneaux', 0, -3.6, 0, -7, 0, 2); assert(r.l.includes('ressort') && r.b.y > 1.3, 'arrive en haut');
  const l = evs('huit', 0, -5, 0, -12, 0, 2); assert(l.l.includes('loop') && l.b.z < -8.6); const m = evs('huit', 0, -5, 0, -6, 0, 1); assert(m.l.includes('rate') && m.b.z > -6.4, 'trop lent : on redescend');
  const j = evs('mare', 0, -3, 0, -11, 0, 2); assert(j.b.z < -11 && j.b.st < 4, 'tremplin ' + j.b.z);
});
ok('moulin, tentacules, pistons : touchent et laissent passer selon le moment', () => {
  const pass = (id, x, z, vz, zz) => { let y = 0, n = 0; for (let T = 0; T < 12; T += 0.15) { const r = evs(id, x, z, 0, vz, T, 1.4); if (r.b.z < zz || r.b.st === 3) y++; else n++; } assert(y > 5 && n > 5, id + ' ' + y + '/' + n); return id + ' ' + Math.round(y / (y + n) * 100) + ' %'; };
  return [pass('moulin', 0, -5.5, -9, -8), pass('kraken', -1.9 + 1.2, -5.5, -11, -9.5), pass('pistons', -1, -2.8, -9, -5.2)].join(', ') + ' de passages';
});
ok('ventilateur et aimants : poussent, attirent, repoussent', () => {
  const H = K.hole('soufflerie'); let T = 0; const v = H.ob[0]; while (!K.windOn(v, T)) T += 0.1; const w = at(H, 0, -5); for (let i = 0; i < 60; i++) K.step(H, w, T, DT, M0, null); assert(w.x > 0.3);
  const A = K.hole('aimants'), a = at(A, -1.2, -5); for (let i = 0; i < 60; i++) K.step(A, a, 0, DT, M0, null); assert(a.x < -1.25); const r = at(A, 0.7, -12); for (let i = 0; i < 60; i++) K.step(A, r, 0, DT, M0, null); assert(r.x > 0.9);
});
ok('radeau : emporte la balle posée dessus', () => { const H = K.hole('radeaux'), f = H.fl.find((x) => x.mv); let T = 0; const b = K.newBall(K.flOff(f, T), -5.2, 0); b.f = f.i; for (let i = 0; i < 200; i++) { K.step(H, b, T, DT, M0, null); T += DT; } assert(Math.abs(b.x - K.flOff(f, T)) < 0.15 && b.st < 2); });

ok('à l’eau : retour à la position d’avant, un coup de plus, une seule fois', () => {
  const st = on('soufflerie'), b = st.P.h; b.x = 2; b.z = -7; b.qx = 2; b.qz = -7; tir(st, 'h', Math.PI / 2, 0.6); assert.strictEqual(b.n, 1); run(st, 2.2); assert.strictEqual(b.n, 2); assert(Math.abs(b.x - 2) < 0.4 && Math.abs(b.z + 7) < 0.4 && b.st < 2); assert(st.ev.some((e) => e[1] === 'plouf' && e[2] === 'h'));
});
ok('poussé à l’eau par quelqu’un d’autre : aucune pénalité', () => {
  const st = on('soufflerie'), a = st.P.h, b = st.P.b1; a.solid = b.solid = true; b.x = b.qx = 2.5; b.z = b.qz = -7.2; b.n = 1; a.x = 1; a.z = -7.2; tir(st, 'h', Math.PI / 2, 0.55); run(st, 2.5); assert(st.tot.b1.plouf >= 1, 'pas tombée'); assert.strictEqual(b.n, 1);
});
ok('chocs entre balles : oui par défaut, désactivables, jamais au départ', () => {
  const T = (o, solid) => { const st = on('aimants', 2, o), a = st.P.h, b = st.P.b1; b.solid = solid; b.x = 3; b.z = -1; a.x = 3; a.z = 0.6; tir(st, 'h', UP, 0.35); run(st, 1.5); return Math.abs(b.z + 1); };
  assert(T({}, true) > 0.5); assert.strictEqual(T({ chocs: 'non' }, true), 0); assert.strictEqual(T({}, false), 0);
});
ok('tout le monde joue en même temps', () => { const st = on('radis', 8); st.pids.forEach((p) => tir(st, p, UP, 0.3)); G.hostTick(st, 0.05); st.pids.forEach((p) => { assert.strictEqual(st.P[p].n, 1); assert.strictEqual(st.P[p].st, 1); }); });
ok('messages invalides, en double, en retard, hors tour : ignorés', () => {
  const st = game(2, { surprises: 'non' }); tir(st, 'h', UP, 0.5); assert.strictEqual(st.P.h.n, 0, 'pas avant le départ'); toPlay(st);
  [null, undefined, 4, 'x', [], {}, { t: 'tir' }, { t: 'tir', h: 0, n: 0, a: NaN, p: 1 }, { t: 'tir', h: 0, n: 0, a: 1, p: 0 }, { t: 'tir', h: 0, n: 0, a: 1, p: '1' }, { t: 'tir', h: 3, n: 0, a: 1, p: 1 }, { t: 'tir', h: 0, n: 5, a: 1, p: 1 }, { t: 'tir', h: 0, n: 0, a: Infinity, p: 1 }, { t: 'fun', h: 0, k: 'conf' }, { t: 'fun', h: 0, k: '__proto__' }].forEach((m) => { G.hostInput(st, 'h', m); G.hostInput(st, 'inconnu', m); });
  assert.strictEqual(st.P.h.n, 0); assert.strictEqual(st.ev.length, 0);
  G.hostInput(st, 'h', { t: 'tir', h: 0, n: 0, a: UP, p: 0.3 }); G.hostInput(st, 'h', { t: 'tir', h: 0, n: 0, a: UP, p: 0.3 }); G.hostInput(st, 'h', { t: 'tir', h: 0, n: 1, a: UP, p: 0.3 }); assert.strictEqual(st.P.h.n, 1, 'un seul coup tant que la balle roule');
  G.hostInput(st, 'b1', { t: 'tir', h: 0, n: 0, a: UP, p: 99 }); assert(Math.hypot(st.P.b1.vx, st.P.b1.vz) <= K.speed(1) + 0.01, 'puissance plafonnée');
});
ok('8 coups au plus, puis « raté » : 9 points', () => { const st = on('aimants'); for (let i = 0; i < 9; i++) { tir(st, 'h', UP + (i % 2 ? Math.PI : 0), 0.05); run(st, 1.5); } assert.strictEqual(st.P.h.n, 8); assert(st.P.h.out); st.P.b1.st = 3; st.P.b1.n = 2; run(st, 2.5); assert.deepStrictEqual([st.sc.h[0], st.sc.b1[0]], [9, 2]); });
ok('60 s par trou : la partie avance même si personne ne joue', () => { const st = on('radis'); let t = 0; while (st.ph === 'jeu') { G.hostTick(st, 0.05); t += 0.05; assert(t < 68); } assert(t > 59.9); assert.strictEqual(st.sc.h[0], 9); });
ok('tous rentrés : on enchaîne tout de suite', () => { const st = on('radis', 3); st.pids.forEach((p, i) => { st.P[p].st = 3; st.P[p].n = i + 1; }); let t = 0; while (st.ph === 'jeu') { G.hostTick(st, 0.05); t += 0.05; } assert(t < 2); while (st.h === 0) { G.hostTick(st, 0.05); t += 0.05; } assert(t < 8 && st.ph === 'vue'); assert.deepStrictEqual(st.pids.map((p) => st.sc[p][0]), [1, 2, 3]); });
ok('classement au total des coups, ex æquo compris', () => { const st = game(4, { longueur: '3' }); st.sc = { h: [2, 3, 1], b1: [1, 1, 2], b2: [3, 2, 1], b3: [9, 1, 1] }; assert.deepStrictEqual({ ...K.ranks(st) }, { b1: 0, h: 1, b2: 1, b3: 3 }); });
ok('ceux qui ont fini s’amusent sans gêner : temps de recharge, souffle léger vers le trou', () => {
  const st = on('radis', 3); st.P.h.st = 3; tir(st, 'b1', UP, 0.4); run(st, 0.2); const v0 = Math.hypot(st.P.b1.vx, st.P.b1.vz), z = st.P.b1.vz; G.hostInput(st, 'h', { t: 'fun', h: 0, k: 'vent', o: 'b1' }); const dv = Math.hypot(st.P.b1.vx, st.P.b1.vz) - v0; assert(dv <= 0.46 && st.P.b1.vz !== z); const n = st.en; G.hostInput(st, 'h', { t: 'fun', h: 0, k: 'conf' }); assert.strictEqual(st.en, n, 'recharge'); run(st, 5.1); G.hostInput(st, 'h', { t: 'fun', h: 0, k: 'bravo', o: 'zzz' }); assert(st.ev.some((e) => e[1] === 'bravo'));
  G.hostInput(st, 'b2', { t: 'fun', h: 0, k: 'conf' }); assert(!st.ev.some((e) => e[1] === 'conf'), 'réservé à ceux qui ont fini');
});
ok('options : parcours, longueur, mélange, surprises', () => {
  K.PARC_IDS.forEach((p) => { const st = game(2, { parcours: p }); assert.deepStrictEqual([...st.list], [...K.PARCOURS[p].l]); const l9 = game(2, { parcours: p, longueur: '9' }).list; assert.strictEqual(new Set(l9).size, 9); const l3 = game(2, { parcours: p, longueur: '3' }).list; assert(l3.length === 3 && l3.every((t) => K.OF[t] === p)); });
  const seen = new Set(); for (let i = 0; i < 60; i++) { const s = game(2, { parcours: 'mix' }); assert.strictEqual(new Set(s.list).size, 6); s.list.forEach((t) => seen.add(t)); } assert.strictEqual(seen.size, 18); const pc = new Set(); for (let i = 0; i < 80; i++) pc.add(game(2, {}).pc); assert.strictEqual(pc.size, 4);
  const sp = new Set(); for (let i = 0; i < 150; i++) { const s = game(2, {}); assert.strictEqual(s.sp, null, 'jamais au premier trou'); s.h = 1; K.startHole(s); if (s.sp) sp.add(s.sp.id); const q = game(2, { surprises: 'non' }); q.h = 1; K.startHole(q); assert.strictEqual(q.sp, null); } assert.strictEqual(sp.size, 4);
  G.options.forEach((o) => o.choices.forEach((c) => assert(G.snapshot(game(2, { [o.id]: c[0] }), 'h').id)));
});
ok('départ d’un joueur, puis de tous ; déconnexion et retour', () => {
  const st = on('radis', 3); G.hostLeave(st, 'b1'); assert.strictEqual(G.snapshot(st, 'h').P.length, 2); st.P.h.st = 3; st.P.h.n = 2; st.P.b2.st = 3; st.P.b2.n = 1; run(st, 2); assert.strictEqual(st.ph, 'carte', 'on n’attend pas le parti');
  G.hostLeave(st, 'b2'); let r = null, g = 0; while (!r && g++ < 9000) { bots(st, 'fort'); r = G.hostTick(st, 0.05); } assert.deepStrictEqual({ ...r.ranks }, { h: 0 }); assert.strictEqual(G.hostTick(st, 0.05), null, 'résultat rendu une fois');
  const s2 = on('radis'); G.hostLeave(s2, 'h'); G.hostLeave(s2, 'b1'); assert(run(s2, 5), 'plus personne');
});
ok('snapshot : moins de 4 Ko à 8 joueurs et 9 trous', () => { const st = game(8, { longueur: '9', chocs: 'non' }); let max = 0, g = 0, r = null; while (!r && g++ < 14000) { bots(st, 'facile'); r = G.hostTick(st, 0.05); if (g % 7 === 0) max = Math.max(max, JSON.stringify(G.snapshot(st, 'b3')).length); } assert(r && max < 4000, String(max)); return max + ' octets au plus'; });
ok('durée d’une partie (6 trous) à 2, 4 et 8 joueurs', () => [2, 4, 8].map((n) => { const st = game(n, {}); let t = 0, r = null; while (!r && t < 700) { bots(st, 'normal'); r = G.hostTick(st, 0.05); t += 0.05; } assert(r && t > 90 && t < 440, n + ' : ' + t); return n + ' : ' + (t / 60).toFixed(1) + ' min'; }).join(', '));
ok('session complète avec exclusion et coupure', () => { const r = simulate(Core, errors, { n: 4, start: { mode: 'single', gid: 'golf' }, kickAt: 20, offAt: 10, backAt: 12 }); return r.simSeconds + ' s'; });
assert.strictEqual(errors.length, 0, errors.join());
