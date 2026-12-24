#!/usr/bin/env node
/* Tests de « Nuit des Relais » : node tests/jeux/relais.test.js */
'use strict';
const assert = require('assert');
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['relais']);
const g = Core.games.relais, C = ctx.RelaisCore, T = C._t, U = C.UI;
const pls = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const R = (id) => C.ROLES.findIndex((r) => r.id === id), IT = (id) => C.ITEMS.findIndex((r) => r.id === id);
const hyp = Math.hypot;
let n = 0;
function test(name, fn) { try { const x = fn(); n++; console.log('  ✓ ' + name + (x ? ' — ' + x : '')); } catch (e) { console.error('  ✗ ' + name + '\n' + e.stack); process.exit(1); } }
const sec = (st, s, each) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) { r = g.hostTick(st, 0.05) || r; if (each) each(st); } return r; };
const inp = (st, id, m) => g.hostInput(st, id, m);
// nuit calme : rôles choisis, aucune vague, sol dégagé
function calme(roles, o) {
  const st = g.hostInit(pls(roles.length), Object.assign({ arene: 'lande', seed: 7 }, o)); roles.forEach((r, i) => inp(st, 'p' + i, { t: 'role', k: R(r) })); sec(st, 1.4); sec(st, C.CD_S + 0.05); assert.equal(st.ph, 'run');
  st.waveT = 1e9; st.plan = []; st.pi = 0; st.E = []; st.M = Object.assign({}, st.M, { obs: [] }); st.ids.forEach((id) => { st.pl[id].atkT = 1e9; st.pl[id].skT = 0; st.pl[id].crit = 0; }); return st;
}
const put = (st, id, x, z) => Object.assign(st.pl[id], { x, z, vx: 0, vz: 0 });
const mob = (st, k, x, z, o) => { const e = T.spawn(st, k, x, z, Object.assign({ born: 0, t: 1e9 }, o)); T.grid(st); return e; };
const evs = (st, t) => st.ev.filter((e) => e[1] === t);

test('lieux : relais dedans et accessibles, départs libres, 3 à 5 relais, même carte sur chaque téléphone', () => {
  for (const a of C.ARENES) for (let nb = 2; nb <= 8; nb++) {
    const M = C.carte(a.id, nb); assert(M.rel.length >= 3 && M.rel.length <= 5); M.rel.forEach((r) => assert(hyp(r.x, r.z) < M.R - 2)); assert(M.obs.length >= 4);
    M.obs.forEach((o) => { assert(hyp(o.x, o.z) + o.r < M.R); M.rel.forEach((r) => assert(hyp(o.x - r.x, o.z - r.z) > o.r + 1.8, a.id + ' : relais coincé')); if (a.id === 'gare') assert(Math.abs(o.z) > o.r + C.TRAIN.w, 'obstacle sur les rails'); });
    if (a.id === 'gare') M.rel.forEach((r) => assert(Math.abs(r.z) > C.TRAIN.w + 0.8, 'relais sur les rails'));
    const st = g.hostInit(pls(nb), { arene: a.id }); assert.equal(st.ar, a.id); st.ids.forEach((id) => { const p = st.pl[id]; M.obs.forEach((o) => assert(hyp(p.x - o.x, p.z - o.z) > o.r + C.PR)); });
    // marche tout droit de chaque relais au suivant : on finit toujours par arriver (les obstacles ronds glissent)
    M.rel.forEach((r, i) => { const q = M.rel[(i + 1) % M.rel.length], p = { x: r.x * 0.75, z: r.z * 0.75, vx: 0, vz: 0, a: 0, dashT: 0, spd: 1 }; let t = 0; while (hyp(q.x - p.x, q.z - p.z) > 1.8 && t < 14) { const d = hyp(q.x - p.x, q.z - p.z); p.ix = (q.x - p.x) / d + Math.sin(t * 3) * 0.35; p.iz = (q.z - p.z) / d + Math.cos(t * 3) * 0.35; C.movePlayer(M, p, 0.05); t += 0.05; } assert(t < 14, a.id + ' ' + nb + ' : trajet impossible'); });
  }
  assert.equal(new Set(Array.from({ length: 40 }, () => g.hostInit(pls(3), {}).ar)).size, 3, 'hasard'); return '3 lieux × 7 effectifs';
});
test('choix du rôle : un rôle par personne, on peut changer, choix automatique à 14 s', () => {
  const st = g.hostInit(pls(3), {}); inp(st, 'p0', { t: 'role', k: 2 }); inp(st, 'p1', { t: 'role', k: 2 }); assert.equal(st.pl.p0.role, 2); assert.equal(st.pl.p1.role, -1, 'rôle déjà pris'); inp(st, 'p0', { t: 'role', k: 4 }); inp(st, 'p1', { t: 'role', k: 2 }); assert.deepEqual([st.pl.p0.role, st.pl.p1.role], [4, 2]);
  [-1, 8, 1.5, 'a', null, undefined].forEach((k) => inp(st, 'p2', { t: 'role', k })); assert.equal(st.pl.p2.role, -1);
  sec(st, C.PICK_S + 0.1); assert.equal(st.ph, 'cd'); assert(st.pl.p2.role >= 0); assert.equal(new Set(st.ids.map((i) => st.pl[i].role)).size, 3); inp(st, 'p0', { t: 'role', k: 7 }); assert.equal(st.pl.p0.role, 4, 'trop tard'); assert.equal(st.pl.p0.hp, C.ROLES[4].hp);
  const s8 = g.hostInit(pls(8), {}); sec(s8, 14.1); assert.equal(new Set(s8.ids.map((i) => s8.pl[i].role)).size, 8);
});
test('déplacement, bord, relais solides, esquive (vitesse, invincible, recharge), appui en avance gardé', () => {
  const st = calme(['braise', 'huile']), p = st.pl.p0; put(st, 'p0', 0, 0); inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); sec(st, 1); assert(p.x > 3.7 && p.x < 4.5, 'x=' + p.x); sec(st, 5); assert(hyp(p.x, p.z) <= st.M.R - C.PR + 1e-6);
  const r = st.rel[0]; put(st, 'p0', r.x, r.z + 0.2); sec(st, 0.05); assert(hyp(p.x - r.x, p.z - r.z) >= 0.9);
  put(st, 'p0', 0, 0); inp(st, 'p0', { t: 'mv', x: -1, z: 0 }); inp(st, 'p0', { t: 'bt', id: 'esq', d: 1 }); sec(st, 0.1); assert(p.dashT > 0); assert.equal(T.hurtP(st, p, 50, null), false, 'invincible'); sec(st, 0.2); assert(p.x < -3, 'esquive ' + p.x); const x = p.x; inp(st, 'p0', { t: 'mv', x: 0, z: 0 }); inp(st, 'p0', { t: 'bt', id: 'esq', d: 1 }); sec(st, 0.5); assert(Math.abs(p.x - x) < 1, 'recharge'); assert(p.daT > 1);
  p.daT = 0.12; inp(st, 'p0', { t: 'bt', id: 'esq', d: 1 }); sec(st, 0.25); assert(p.daT > 1.5, 'appui juste avant la fin de la recharge');
});
test('l’attaque de base vise toute seule et touche, pour les 8 rôles', () => {
  C.ROLES.forEach((r) => { const st = calme([r.id, r.id === 'huile' ? 'braise' : 'huile']); put(st, 'p1', 9, 0); put(st, 'p0', 0, 0); st.pl.p0.atkT = 0; const e = mob(st, 4, 0, 2.6, { hp: 1e4, mhp: 1e4, stun: 99 }); sec(st, 3); assert(e.hp < 1e4 - 20, r.id + ' ne touche pas : ' + e.hp); const far = calme([r.id, 'aimant' === r.id ? 'huile' : 'aimant']); put(far, 'p1', -9, 0); put(far, 'p0', 9, 0); far.pl.p0.atkT = 0; const f = mob(far, 0, -4, 0, { stun: 99, hp: 1e4 }); sec(far, 1); assert.equal(f.hp, 1e4, r.id + ' hors de portée'); });
});
test('les 8 compétences : effet, recharge, version « Grand maître »', () => {
  const use = (r, o) => { const st = calme([r, r === 'tambour' ? 'rempart' : 'tambour']); put(st, 'p0', 0, 0); put(st, 'p1', 1.5, 0); const L = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => mob(st, 0, Math.sin(k) * 3, 3 + Math.cos(k), { hp: 500, mhp: 500, stun: 99 })); if (o) o(st); inp(st, 'p0', { t: 'bt', id: 'comp', d: 1 }); sec(st, 0.1); assert(st.pl.p0.skT > 5, r + ' : recharge'); return { st, L }; }, M = (st) => { st.pl.p0.up[U.maitre] = 1; };
  const z = (q, t) => q.st.Z.filter((x) => x.t === t);
  let q = use('braise'), rr = z(q, 'feu')[0].r; assert(q.L.some((e) => e.burn > 0)); assert(z(use('braise', M), 'feu')[0].r > rr);
  q = use('huile'); assert.equal(z(q, 'huile').length, 1); assert(q.L.some((e) => e.oil > 0)); assert.equal(z(use('huile', M), 'huile').length, 2);
  q = use('orage'); assert.equal(q.L.filter((e) => e.hp < 500).length, 6); assert.equal(use('orage', M).L.filter((e) => e.hp < 500).length, 8);
  q = use('pluie'); sec(q.st, 1); assert.equal(z(q, 'averse').length, 1); assert(use('pluie', M).st.Z.some((x) => x.follow)); const h = use('pluie', (st) => { st.pl.p1.hp = 50; }); sec(h.st, 3); assert(h.st.pl.p1.hp > 60, 'soin');
  q = use('tambour', (st) => { st.pl.p1.hp = 50; }); assert(q.st.pl.p1.hp >= 74 && q.st.pl.p1.aura > 4); assert(use('tambour', M).st.pl.p1.aura > 7);
  q = use('rempart'); assert(q.st.pl.p1.sh > 20); T.spawn(q.st, 3, 0, 6, { born: 0 }); q.st.S.push({ id: 1e6, k: 0, x: 0, z: 2.5, vx: 0, vz: -5, a: 0, life: 3, dmg: 9, o: -1, hit: [] }); sec(q.st, 0.2); assert(!q.st.S.some((s) => s.id === 1e6), 'le dôme arrête les tirs');
  q = use('guet'); assert.equal(q.L.filter((e) => e.mark > 0).length, 5); assert.equal(use('guet', M).L.filter((e) => e.mark > 0).length, 8);
  q = use('aimant'); const s0 = Math.max(...q.L.map((e) => hyp(e.x - z(q, 'puits')[0].x, e.z - z(q, 'puits')[0].z))); sec(q.st, 1.5); assert(Math.max(...q.L.map((e) => hyp(e.x - q.L[0].x, e.z - q.L[0].z))) < s0 + 1.5, 'aspiration');
});
test('les 7 combos se déclenchent et sont annoncés', () => {
  const seen = (st, id) => assert(evs(st, 'combo').some((e) => e[2] === id) && st.comboC[id] > 0, id), duo = (a, b) => { const st = calme([a, b]); put(st, 'p0', 0, 0); put(st, 'p1', 1, 0); return [st, mob(st, 4, 0, 3, { hp: 5000, mhp: 5000, stun: 99 })]; };
  let [st, e] = duo('huile', 'braise'); T.hurtE(st, e, 1, st.pl.p0, 'huile'); T.hurtE(st, e, 1, st.pl.p1, 'feu'); seen(st, 'brasier'); assert(st.Z.some((z) => z.t === 'brasier')); [st, e] = duo('huile', 'braise'); T.zone(st, 'huile', 0, 3, 3, 7, st.pl.p0); T.zone(st, 'feu', 1, 3, 2, 4, st.pl.p1); sec(st, 0.5); assert(st.Z.filter((z) => z.t === 'brasier').length >= 1, 'la nappe s’embrase');
  [st, e] = duo('pluie', 'orage'); T.hurtE(st, e, 1, st.pl.p0, 'eau'); const h = e.hp; T.hurtE(st, e, 10, st.pl.p1, 'foudre'); seen(st, 'circuit'); assert(Math.abs(h - e.hp - 18) < 0.01, 'foudre ×1,8 sur un monstre mouillé');
  [st, e] = duo('pluie', 'braise'); T.hurtE(st, e, 1, st.pl.p0, 'eau'); T.hurtE(st, e, 1, st.pl.p1, 'feu'); seen(st, 'vapeur');
  [st, e] = duo('guet', 'rempart'); e.mark = 5; e.markBy = 'p0'; const h2 = e.hp; T.hurtE(st, e, 10, st.pl.p1, ''); seen(st, 'croise'); assert(Math.abs(h2 - e.hp - 16) < 0.01); const c = st.comboC.croise; T.hurtE(st, e, 10, st.pl.p0, ''); assert.equal(st.comboC.croise, c, 'pas de combo tout seul');
  [st, e] = duo('aimant', 'braise'); for (let k = 0; k < 5; k++) mob(st, 0, k * 0.4 - 1, 3, { hp: 900, stun: 99 }); T.zone(st, 'puits', 0, 3, 4, 2, st.pl.p0); T.zone(st, 'feu', 0, 3, 2, 3, st.pl.p1); sec(st, 0.2); seen(st, 'siphon');
  [st] = duo('tambour', 'rempart'); inp(st, 'p0', { t: 'bt', id: 'comp', d: 1 }); inp(st, 'p1', { t: 'bt', id: 'comp', d: 1 }); sec(st, 0.2); seen(st, 'fanfare');
  [st] = duo('tambour', 'huile'); st.pl.p1.aura = 3; inp(st, 'p1', { t: 'bt', id: 'esq', d: 1 }); sec(st, 0.1); seen(st, 'traine'); assert.equal(Object.keys(C.COMBOS).length, 7);
});
test('niveau : 3 propositions différentes, ralenti, choix en parallèle, automatique à 8 s', () => {
  const st = calme(['braise', 'huile', 'orage']); st.xp = 1e4; g.hostTick(st, 0.05); st.xp = 0; assert.equal(st.lvl, 2); const s0 = g.snapshot(st, 'p0'), s1 = g.snapshot(st, 'p1'); assert.equal(new Set(s0.of).size, 3); assert.notEqual(JSON.stringify(s0.of) + JSON.stringify(s1.of), JSON.stringify(s1.of) + JSON.stringify(s1.of)); assert.equal(s0.ow, 3);
  const c0 = st.sc; sec(st, 1); assert(st.sc - c0 < 0.16, 'ralenti'); const u = s0.of[1]; inp(st, 'p0', { t: 'up', n: s0.on, k: 1 }); inp(st, 'p0', { t: 'up', n: s0.on, k: 0 }); assert.deepEqual(Object.keys(st.pl.p0.up), [String(u)], 'un seul choix'); [{ t: 'up', n: 99, k: 0 }, { t: 'up', n: s0.on, k: 3 }, { t: 'up', n: s0.on, k: -1 }, { t: 'up', n: s0.on, k: 'x' }].forEach((m) => inp(st, 'p1', m)); assert.equal(st.pl.p1.lu, 0);
  sec(st, 7.2); assert.equal(st.offer, null); assert.equal(st.pl.p1.lu + st.pl.p2.lu, 2, 'automatique'); inp(st, 'p1', { t: 'up', n: s0.on, k: 0 }); assert.equal(st.pl.p1.lu, 1, 'en retard');
  T.levelUp(st); st.xp = 0; ['p0', 'p1'].forEach((id) => inp(st, id, { t: 'up', n: st.offN, k: 0 })); g.hostLeave(st, 'p2'); sec(st, 0.1); assert.equal(st.offer, null, 'un départ ne bloque pas le choix');
});
test('les ' + C.UPS.length + ' améliorations ont un effet, un maximum, un texte et sont bien proposées', () => {
  assert(C.UPS.length >= 20); C.UPS.forEach((u) => assert(u.n && (u.d || u.id === 'maitre') && (u.d || '').length < 50)); const w = (id, k, fn) => { const st = calme(['guet', 'tambour']); put(st, 'p0', 0, 0); put(st, 'p1', 8, 0); if (k) st.pl.p0.up[U[id]] = k; return fn(st, st.pl.p0); }, cmp = (id, fn, sign) => { const a = w(id, 0, fn), b = w(id, UPm(id), fn); assert(sign > 0 ? b > a + 1e-6 : b < a - 1e-6, id + ' : ' + a + ' → ' + b); }, UPm = (id) => C.UPS[U[id]].max || 3;
  const tir = (o) => (st, p) => { p.atkT = 0; const L = (o || [[0, 3]]).map((q) => mob(st, 4, q[0], q[1], { hp: 1e4, mhp: 1e4, stun: 99 })); sec(st, 4); return L.reduce((s, e) => s + 1e4 - e.hp, 0); };
  cmp('force', tir(), 1); cmp('cadence', tir(), 1); cmp('crit', tir(), 1); cmp('portee', tir([[0, 11.2]]), 1); cmp('multi', tir([[0, 4], [1.2, 4], [-1.2, 4]]), 1); cmp('perce', tir([[0, 2], [0, 4.2], [0, 6.4], [0, 8.4]]), 1); cmp('dos', (st, p) => { put(st, 'p1', 1, 0); return tir()(st, p); }, 1);
  cmp('vite', (st, p) => { inp(st, 'p0', { t: 'mv', x: 0, z: 1 }); sec(st, 1); return p.z; }, 1); cmp('regen', (st, p) => { p.hp = 10; sec(st, 2); return p.hp; }, 1); cmp('armure', (st, p) => { T.hurtP(st, p, 30, null); return p.hp; }, 1);
  cmp('esquive', (st, p) => { inp(st, 'p0', { t: 'bt', id: 'esq', d: 1 }); sec(st, 0.05); return p.daT; }, -1); cmp('recup', (st, p) => { mob(st, 0, 0, 3, {}); inp(st, 'p0', { t: 'bt', id: 'comp', d: 1 }); sec(st, 0.05); return p.skT; }, -1); cmp('esqboum', (st) => { const e = mob(st, 4, 1, 0, { hp: 1e4, mhp: 1e4 }); inp(st, 'p0', { t: 'bt', id: 'esq', d: 1 }); sec(st, 0.05); return 1e4 - e.hp; }, 1);
  cmp('zone', (st) => { st.pl.p0.role = R('huile'); T.skill(st, st.pl.p0, C.ROLES[R('huile')]); return st.Z[0].r; }, 1); cmp('epines', (st, p) => { const e = mob(st, 4, 0, 1, { hp: 1e3, mhp: 1e3 }); T.hurtP(st, p, 5, e); return 1e3 - e.hp; }, 1); cmp('poches', (st, p) => { T.drop(st, 3, 0, IT('bulle')); st.I[0].x = 3; st.I[0].z = 0; sec(st, 1.5); return p.sh; }, 1);
  cmp('secours', (st, p) => { put(st, 'p1', 1, 0); st.pl.p1.down = true; st.pl.p1.hp = 0; sec(st, 1); return st.pl.p1.rev; }, 1); cmp('allume', (st, p) => { const r = st.rel[0]; r.l = 0; r.on = false; put(st, 'p0', r.x, r.z + 1.3); sec(st, 1); return r.l; }, 1); cmp('vampire', (st, p) => { p.hp = 20; T.hurtE(st, mob(st, 0, 0, 3), 1e4, p, ''); return p.hp; }, 1); cmp('luciole', (st) => { const e = mob(st, 4, 0, 1.8, { hp: 1e4, mhp: 1e4, stun: 99 }); sec(st, 2); return 1e4 - e.hp; }, 1);
  const many = (f) => (st, p) => { let k = 0; for (let i = 0; i < 60; i++) k += f(st, p, i); return k; }; cmp('brule', many((st, p) => { const e = mob(st, 4, 0, 3); T.hurtE(st, e, 1, p, ''); return e.burn > 0 ? 1 : 0; }), 1); cmp('givre', many((st, p) => { const e = mob(st, 4, 0, 3); T.hurtE(st, e, 1, p, ''); return e.slow > 0 ? 1 : 0; }), 1); cmp('eclat', many((st, p) => { st.E = []; const e = mob(st, 0, 0, 3), f = mob(st, 4, 1, 3, { hp: 1e4, mhp: 1e4 }); T.hurtE(st, e, 1e4, p, ''); return f.hp < 1e4 ? 1 : 0; }), 1);
  w('vie', 0, (st, p) => { st.offer = { p0: [U.vie, 0, 1] }; p.hp = 30; T.pick(st, p, 0); assert.deepEqual([p.mhp, p.hp], [120, 75]); }); w('souffle', 1, (st, p) => { T.hurtP(st, p, 999, null); assert(!p.down && p.hp > 0); p.inv = 0; T.hurtP(st, p, 999, null); assert(p.down, 'une seule fois'); });
  const st = calme(['huile', 'guet']), vus = new Set(); st.lvl = 6; for (let i = 0; i < 600; i++) ['p0', 'p1'].forEach((id) => T.roll(st, st.pl[id]).forEach((u) => { vus.add(u); if (id === 'p0') assert.notEqual(u, U.perce, 'tir traversant inutile pour ce rôle'); })); assert.equal(vus.size, C.UPS.length); C.UPS.forEach((u, i) => { st.pl.p0.up[i] = u.max || 3; }); assert.equal(T.roll(st, st.pl.p0).length, 0); T.levelUp(st); sec(st, 8.2); assert.equal(st.offer, null, 'tout au maximum : pas de blocage');
});
test('bonus au sol : les 6 effets, disparition après 22 s', () => {
  const f = (id, pre, chk) => { const st = calme(['braise', 'huile']); put(st, 'p0', 0, 0); put(st, 'p1', 6, 0); pre(st); T.drop(st, 0, 0, IT(id)); sec(st, 0.05); assert.equal(st.I.length, 0); chk(st, st.pl.p0); };
  f('soupe', (st) => { st.pl.p0.hp = 30; }, (st, p) => assert(Math.abs(p.hp - 70) < 0.5)); f('lanterne', (st) => { st.rel[0].l = 20; st.rel[0].on = false; }, (st) => assert(st.rel[0].on && st.rel[0].l === 55)); f('etoile', () => {}, (st, p) => { const e = mob(st, 4, 0, 3, { hp: 1e3, mhp: 1e3 }); T.hurtE(st, e, 10, p, ''); assert(e.hp <= 980.01); }); f('sifflet', (st) => { st.pl.p0.skT = st.pl.p1.skT = 9; }, (st, p) => assert(p.skT === 0 && st.pl.p1.skT <= 0.05)); f('bulle', () => {}, (st, p) => { assert(p.sh >= 39); T.hurtP(st, p, 10, null); assert.equal(p.hp, p.mhp); });
  f('pause', () => {}, (st) => { assert(evs(st, 'bonus').length); const e = mob(st, 0, 0, 6); sec(st, 1); assert.equal(e.z, 6, 'figé'); sec(st, 5); assert(e.z < 6); }); const st = calme(['braise', 'huile']); T.drop(st, 5, 5, 0); sec(st, 22.2); assert.equal(st.I.length, 0);
});
test('chute, relève à côté d’un ami (2,8 s), relève tout seul après 18 s, défaite si tous à terre', () => {
  const st = calme(['braise', 'huile', 'orage']), p = st.pl.p0; put(st, 'p0', 0, 0); put(st, 'p1', 8, 0); put(st, 'p2', 9, 0); T.hurtP(st, p, 999, null); assert(p.down && st.falls === 1); inp(st, 'p0', { t: 'mv', x: 0, z: 1 }); sec(st, 1); assert(p.z > 0.8 && p.z < 1.6, 'rampe'); inp(st, 'p0', { t: 'mv', x: 0, z: 0 }); inp(st, 'p0', { t: 'bt', id: 'comp', d: 1 }); sec(st, 0.1); assert.equal(st.Z.length, 0, 'pas de compétence à terre');
  put(st, 'p1', p.x + 1, p.z); sec(st, 2.6); assert(p.down); sec(st, 0.4); assert(!p.down && p.hp >= p.mhp * 0.49 && st.pl.p1.revs === 1); put(st, 'p1', 8, 0); p.inv = 0; T.hurtP(st, p, 999, null); sec(st, 17.8); assert(p.down); sec(st, 0.4); assert(!p.down, 'personne n’attend plus de 18 s');
  st.ids.forEach((id) => { st.pl[id].inv = 0; T.hurtP(st, st.pl[id], 999, null); }); const r = sec(st, 0.2); assert(r && !r.coop.win && r.coop.stars === 0); assert(/22 h|23 h/.test(r.coop.label), r.coop.label);
});
test('relais : grignotés, éteints, rallumés à côté ; tout éteint épuise le groupe ; la lumière soigne', () => {
  const st = calme(['braise', 'huile']), r = st.rel[0], p = st.pl.p0; put(st, 'p0', 0, 0); put(st, 'p1', 1, 0); mob(st, 2, r.x, r.z + 1.2, { hp: 1e4 }); sec(st, 3); assert(r.l < 92 && r.on); st.E = []; T.drain(st, r, 0, 200); assert(!r.on && evs(st, 'eteint').length === 1); put(st, 'p0', r.x, r.z + 1.4); sec(st, 3); assert(!r.on && r.l > 25); sec(st, 1.5); assert(r.on && p.relit === 1 && evs(st, 'rallume').length); p.hp = 50; sec(st, 2); assert(p.hp > 51.5);
  put(st, 'p0', 0, 0); st.rel.forEach((q, i) => T.drain(st, q, i, 999)); p.hp = 50; sec(st, 2); assert(p.hp < 47 && evs(st, 'noir').length <= 1); assert.equal(st.dark, 1); sec(st, 60); assert(st.ph === 'end' || p.down || p.hp < 40, 'le noir finit par gagner');
});
test('6 espèces ordinaires : chacune fait ce qu’elle doit', () => {
  const duo = () => { const st = calme(['tambour', 'huile']); put(st, 'p0', 0, 0); put(st, 'p1', -9, 0); return st; }; let st = duo(); mob(st, 0, 0, 4, { rel: false }); sec(st, 2.5); assert(st.pl.p0.hp < 110, 'Noirot mord');
  st = duo(); let e = mob(st, 1, 0, 4, { t: 0 }); sec(st, 0.1); assert(st.X.some((x) => x.s === 1), 'bond annoncé'); sec(st, 1.4); assert(st.pl.p0.hp < 110, 'Filoche bondit'); st = duo(); e = mob(st, 2, 0, 1, { rel: true }); sec(st, 3); const r = st.rel.reduce((m, q) => Math.min(m, q.l), 100); assert(r < 100, 'Gobe-lueur mange la lumière');
  st = duo(); mob(st, 3, 0, 6, { t: 0 }); sec(st, 0.9); assert(st.S.some((s) => s.o < 0), 'Crachotte crache'); sec(st, 1.6); assert(st.pl.p0.hp < 110); st = duo(); mob(st, 4, 0, 2.4, { t: 0, rel: false }); sec(st, 0.2); assert(st.X.some((x) => x.s === 0)); assert.equal(st.pl.p0.hp, 110, 'annoncé avant de frapper'); sec(st, 1.2); assert(st.pl.p0.hp < 110);
  st = duo(); e = mob(st, 5, 0, 1.5); const v = mob(st, 0, 0.8, 1.6, { stun: 99, hp: 60, mhp: 60 }); sec(st, 0.2); assert(e.fuse); sec(st, 1.2); assert(!st.E.includes(e) && st.pl.p0.hp < 110 && v.hp < 60, 'Pétouille explose, même sur les siens'); st = duo(); e = mob(st, 6, 0, 6, { t: 0 }); const b = mob(st, 0, 1, 6, { hp: 5, mhp: 20, stun: 99 }); sec(st, 0.1); assert(b.hp > 10 && b.hot > 0, 'Berceuse soigne');
  st = duo(); e = mob(st, 7, 0, 3); const h = st.pl.p0.hp; sec(st, 3); assert(hyp(e.x, e.z) > 3 && st.pl.p0.hp >= h, 'le Noirot doré fuit'); T.hurtE(st, e, 1e5, st.pl.p0, ''); assert.equal(st.I.length, 2); st = duo(); mob(st, 7, 0, 3, { hp: 1e9 }); sec(st, 17); assert.equal(st.E.length, 0, 'il finit par partir');
});
test('2 mini-boss et 3 boss : attaques toutes annoncées et évitables, colère, récompense', () => {
  for (const k of [8, 9, 10, 11, 12]) { const st = calme(['tambour', 'huile']); st.ids.forEach((id) => { st.pl[id].hp = st.pl[id].mhp = 1e6; }); put(st, 'p0', 0, 0); put(st, 'p1', 3, 3); const b = mob(st, k, 0, 5, { t: 0.1 }), shapes = new Set(); let xs = new Set(), sh = 0;
    sec(st, 45, () => { st.X.forEach((x) => { if (!xs.has(x.id)) { xs.add(x.id); shapes.add(x.s); if (x.dmg > 0) assert(x.T >= 0.55, 'trop rapide'); } }); if (st.S.some((s) => s.o < 0)) sh++; }); assert(xs.size >= 3 && (shapes.size >= 2 || k < 10 || sh > 0), C.KINDS[k].n + ' ' + [...shapes]); assert(st.pl.p0.hp < 1e6); b.hp = b.mhp * 0.4; sec(st, 0.1); assert(b.rage && evs(st, 'rage').length === 1); st.pl.p0.hp = 60; st.pl.p0.mhp = 110; st.pl.p1.down = true; st.xp = -1e9; st.I = []; b.x = 0; b.z = 6; put(st, 'p0', -9, -3); put(st, 'p1', 9, -3); T.hurtE(st, b, 1e7, st.pl.p0, ''); sec(st, 0.05); assert(st.I.length >= 2 && !st.E.includes(b)); if (k > 9) { assert.equal(st.bossDone, 1); assert(!st.pl.p1.down, 'le groupe est relevé'); assert(!st.S.some((s) => s.o < 0)); } }
  [[0, 0, 0, 3, 0], [1, 0, 0, 8, 2], [2, 0, 0, 6, 0.7], [3, 0, 0, 9, 3]].forEach(([s, x, z, r, w]) => { const q = { s, x, z, a: 0, r, w }; assert.equal(C.inside(q, 0, 0, 0), s !== 3); assert.equal(C.inside(q, 0, -r - 1, 0), false); assert.equal(C.inside(q, 0, 5, 0), s !== 0); });
});
test('mécanismes des lieux : lys, marée, train annoncé 3 s avant', () => {
  let st = calme(['braise', 'huile']), l = st.lys[0]; const e = mob(st, 0, l.x + 2, l.z, { hp: 500, mhp: 500 }); put(st, 'p0', l.x, l.z); sec(st, 0.05); assert(e.stun > 2 && e.hp < 500 && l.cd > 15); sec(st, 16.1); assert(l.cd <= 16);
  st = calme(['orage', 'huile'], { arene: 'marais' }); const w = st.M.eau[0]; const run = (sc) => { st.sc = sc; put(st, 'p0', w.x - 1, w.z); st.pl.p0.vx = 0; inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); sec(st, 0.5); return st.pl.p0.x - w.x + 1; }; assert(run(20) < run(5) * 0.8, 'l’eau ralentit'); st.sc = 20; const f = mob(st, 4, w.x, w.z, { hp: 1e3, mhp: 1e3 }); T.hurtE(st, f, 10, st.pl.p0, 'foudre'); assert(f.hp < 985, 'l’eau conduit la foudre'); assert.equal(C.maree(5), 0); assert.equal(C.maree(20), 1);
  st = calme(['braise', 'huile'], { arene: 'gare' }); st.sc = 14.7; put(st, 'p0', 0, 0.2); put(st, 'p1', 0, 5); const g1 = mob(st, 4, 2, 0, { stun: 99, hp: 300, mhp: 300 }); sec(st, 0.2); assert(evs(st, 'cloche').length); sec(st, 2.9); assert.equal(st.pl.p0.hp, 100); assert(g1.hp > 0); sec(st, 2.6); assert(st.pl.p0.hp < 100 && Math.abs(st.pl.p0.z) > 1.3, 'poussé hors des rails'); assert(g1.hp <= 0, 'écrasé'); assert.equal(st.pl.p1.hp, 105);
});
test('nuit : vagues, 7 événements, 3 mini-boss et les 3 boss dans un ordre variable', () => {
  const ordres = new Set(), vus = new Set(); for (let i = 1; i < 30; i++) { const st = g.hostInit(pls(3), { seed: i * 97 }); ordres.add(st.bosses.join()); st.plan.forEach((q) => vus.add(q.k)); assert.deepEqual([...st.bosses].sort((a, b) => a - b), [10, 11, 12]); assert.equal(st.plan.filter((q) => q.k === 'mini').length, 3); } assert.equal(ordres.size, 6); assert.equal(vus.size, 9);
  ['ruee', 'nuee', 'cercle', 'brouillard', 'panne', 'etoiles', 'dore'].forEach((k) => { const st = calme(['tambour', 'huile']); st.clock = 0.4; st.plan = [{ at: 0.4, k }]; sec(st, 0.1); assert(evs(st, 'evt').some((e) => e[2] === k)); if (k === 'panne') assert.equal(st.rel.filter((r) => r.on).length, st.rel.length - 1); else if (k === 'brouillard') assert.equal(g.snapshot(st, 'p0').fg, 1); else if (k === 'etoiles') { sec(st, 5); assert(st.I.length > 0); } else assert(st.E.length > 0, k); });
  const st = calme(['tambour', 'huile']); st.waveT = 0.1; sec(st, 0.3); assert(st.E.length > 0 && st.waveT > 5); for (let i = 0; i < 200; i++) T.wave(st, 50, [0]); assert(st.E.length <= T.cap(st) && T.cap(Object.assign({}, st, { n: 8 })) <= 60);
});
test('étoiles exactes : aube 1, + lumière 95 %, + trois boss sans trop de chutes ; défaite tardive 1', () => {
  const f = (win, lit, falls, boss, nb, clock) => T.result(Object.assign(g.hostInit(pls(nb || 3), {}), { win, litSum: lit, litT: 1, falls, bossDone: boss, clock: clock == null ? 1 : clock })).stars; assert.equal(f(true, 1, 0, 3), 3); assert.equal(f(true, 0.95, 1, 3), 3); assert.equal(f(true, 0.94, 1, 3), 2); assert.equal(f(true, 1, 2, 3), 2); assert.equal(f(true, 1, 0, 2), 2); assert.equal(f(true, 0.5, 9, 3), 1); assert.equal(f(true, 1, 1, 3, 2), 2); assert.equal(f(true, 1, 2, 3, 8), 3); assert.equal(f(false, 1, 0, 2, 3, 0.8), 1); assert.equal(f(false, 1, 0, 2, 3, 0.7), 0);
  const st = calme(['braise', 'huile']); st.clock = 0.9999; const r = sec(st, 0.3); assert(r.coop.win && r.coop.lines.length <= 5 && r.coop.lines.every((l) => l.length === 2)); assert.equal(sec(st, 2), null, 'résultat rendu une fois'); assert(g.snapshot(st, 'p0').res.w === 1); assert.equal(C.hour(0), '22 h 00'); assert.equal(C.hour(1), '6 h 00');
});
test('messages invalides ou en trop, deux actions au même instant', () => {
  const st = calme(['braise', 'huile']); [null, 0, 'x', [], {}, { t: 'mv' }, { t: 'mv', x: 'a', z: NaN }, { t: 'mv', x: Infinity, z: 0 }, { t: 'bt' }, { t: 'bt', id: 'zz', d: 1 }, { t: 'bt', id: 'comp', d: 0 }, { t: 'up', n: 0, k: 0 }, { t: 'zz' }].forEach((m) => { inp(st, 'p0', m); inp(st, 'inconnu', m); }); sec(st, 0.2); assert.equal(st.Z.length, 0); assert(Math.abs(st.pl.p0.vx) < 1e-6); inp(st, 'p0', { t: 'mv', x: 50, z: 0 }); assert.equal(st.pl.p0.ix, 1); inp(st, 'p0', { t: 'mv', x: 0, z: 0 });
  mob(st, 4, 0, 3, { hp: 1e4 }); for (let i = 0; i < 5; i++) ['p0', 'p1'].forEach((id) => inp(st, id, { t: 'bt', id: 'comp', d: 1 })); sec(st, 0.4); assert.equal(st.Z.filter((z) => z.o === 'p0').length + st.Z.filter((z) => z.o === 'p1').length >= 2, true); assert(st.pl.p0.skT > 7 && st.pl.p1.skT > 6); const s = g.hostInit(pls(2), {}); inp(s, 'p0', { t: 'bt', id: 'comp', d: 1 }); assert.equal(s.pl.p0.wantS, 0, 'pas avant la nuit');
});
test('départ, déconnexion et retour, dernier joueur seul, tout le monde parti', () => {
  const st = calme(['braise', 'huile', 'orage']); inp(st, 'p0', { t: 'mv', x: 1, z: 0 }); g.hostConn(st, 'p0', false); assert.equal(st.pl.p0.ix, 0); g.hostConn(st, 'p0', true); g.hostLeave(st, 'p1'); g.hostLeave(st, 'p1'); g.hostLeave(st, 'zz'); sec(st, 0.2); assert.equal(g.snapshot(st, 'p0').P.length, 2); g.hostLeave(st, 'p2'); sec(st, 2); assert.equal(st.ph, 'run', 'seul, la nuit continue'); T.hurtP(st, st.pl.p0, 999, null); const r = sec(st, 0.2); assert(r && !r.coop.win);
  for (const ph of ['choix', 'cd', 'run']) { const s = g.hostInit(pls(2), {}); if (ph !== 'choix') sec(s, 14.1); if (ph === 'run') sec(s, 4); assert.equal(s.ph, ph); g.hostLeave(s, 'p0'); g.hostLeave(s, 'p1'); assert(sec(s, 0.5), 'bloqué pendant ' + ph); }
});
test('téléphones posés sur la table : la partie se termine quand même', () => { const st = g.hostInit(pls(3), {}); let r = null, t = 0; while (!r && t < 900) { r = g.hostTick(st, 0.05); t += 0.05; } assert(r); return Math.round(t) + ' s'; });
test('snapshot : secrets, pire cas sous 4 Ko, seulement des nombres finis', () => {
  const st = calme(C.ROLES.map((r) => r.id)); assert.equal(g.snapshot(st, 'p0').of, undefined); T.levelUp(st); assert.notDeepEqual(g.snapshot(st, 'p0').of, undefined); assert.equal(JSON.stringify(g.snapshot(st, 'p0')).split('"of"').length, 2);
  for (let i = 0; i < 55; i++) mob(st, i % 7, Math.sin(i) * 9.87, Math.cos(i) * 9.87); mob(st, 12, 0, 5); for (let i = 0; i < 60; i++) st.S.push({ id: 90000 + i, k: 0, x: -9.9, z: -9.9, vx: -5, vz: -5, a: 1, life: 9, dmg: 1, o: -1, hit: [] }); for (let i = 0; i < 14; i++) { T.tele(st, null, 0, -9.9, -9.9, 1.23, 9.9, 9.9, 1.55, 5); T.zone(st, 'brasier', -9.9, -9.9, 2.55, 3.3, st.pl.p0); } for (let i = 0; i < 9; i++) T.drop(st, i, i); const s = JSON.stringify(g.snapshot(st, 'p0')); assert(s.length < 4096, s.length); assert(!/null|NaN/.test(s)); return 'pire cas ' + s.length + ' o';
});
test('nuits complètes avec robots : chaque lieu, difficulté, durée et effectif ; 5 à 10 minutes', () => {
  const out = []; let big = 0;
  for (const [nb, o] of [[2, { arene: 'lande', difficulte: 'facile' }], [3, { arene: 'marais' }], [4, { arene: 'gare', duree: 'courte' }], [2, { arene: 'gare', difficulte: 'dur' }], [8, { arene: 'lande' }]]) {
    const st = g.hostInit(pls(nb), o); let r = null, t = 0, tick = 0; while (!r && t < 900) { st.ids.forEach((id) => { const s = g.snapshot(st, id), m = g.bot(s, id, 'normal'); if (m) inp(st, id, m); }); r = g.hostTick(st, 0.05); t += 0.05; if (++tick % 20 === 0) { const s = JSON.stringify(g.snapshot(st, 'p0')); big = Math.max(big, s.length); assert(!/null|NaN/.test(s)); } assert(st.E.length <= 60); }
    assert(r && r.coop.stars >= 0 && r.coop.stars <= 3); if (r.coop.win) assert(t > (o.duree === 'courte' ? 240 : 330) && t < 600, 'durée ' + t); out.push(nb + ' j ' + Math.round(t) + ' s ' + (r.coop.win ? '★'.repeat(r.coop.stars) : 'perdu')); }
  assert(big < 4096); return out.join(', ') + ', snapshot max ' + big + ' o';
});
test('session complète du cœur, 4 joueurs, résultat coopératif', () => { const r = simulate(Core, errors, { n: 4, start: { mode: 'single', gid: 'relais', gopts: { relais: { arene: 'lande', difficulte: 'facile', duree: 'courte' } } } }); assert(r.rounds[0].coop && r.rounds[0].coop.label); });
assert.equal(errors.length, 0, errors.join());
console.log(n + ' tests réussis');
