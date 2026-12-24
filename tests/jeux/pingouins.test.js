/* Pingouins en Furie : règles, arènes, règles spéciales, bonus, dangers, bouée, nageurs, scores, robustesse.
 *   node tests/jeux/pingouins.test.js */
'use strict';
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['pingouins']);
const g = Core.games.pingouins, C = ctx.PingouinsCore;
const J = (x) => JSON.parse(JSON.stringify(x));
let N = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); console.error(new Error(m).stack); process.exit(1); } }
function test(name, f) { f(); N++; console.log('  ✓ ' + name); }
const pl = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const tick = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = g.hostTick(st, 0.05) || r; return r; };
// manche lancée, sans danger ni bonus ni fonte : bac à sable
function sand(n, o) {
  const st = g.hostInit(pl(n), Object.assign({ arene: 'banquise', regle: 'aucune', seed: 7 }, o)); tick(st, 3.65); tick(st, 3.05); ok(st.ph === 'run', 'phase ' + st.ph);
  st.nextH = 1e9; st.nextU = 1e9; Object.values(st.pl).forEach((p, i) => { p.x = -3 + i * 2.2; p.z = -2.5; p.vx = p.vz = 0; }); return st;
}
const bt = (st, p, id, d) => g.hostInput(st, p, { t: 'bt', id, d });
const mv = (st, p, x, z) => g.hostInput(st, p, { t: 'mv', x, z });

test('déroulé : annonce, compte à rebours, manche, résultat, manche suivante', () => {
  const st = g.hostInit(pl(4), { seed: 3 }); ok(st.ph === 'ann', 'annonce'); tick(st, 3.65); ok(st.ph === 'cd', 'cd'); tick(st, 3.05); ok(st.ph === 'run', 'run');
  ['p1', 'p2', 'p3'].forEach((p) => { st.pl[p].vie = 0; st.pl[p].x = 40; }); tick(st, 0.1); ok(st.ph === 'inter' && st.win === 'p0', 'fin de manche ' + st.ph);
  tick(st, 4.7); ok(st.ph === 'ann' && st.m === 2, 'manche 2'); ok(st.prog[0][1] === 'aucune' && st.prog[1][1] !== 'aucune', 'la 1re manche est classique, pas la 2e');
  ok(new Set(st.prog.map((p) => p[0])).size === 5, '5 arènes différentes'); ok(new Set(st.prog.slice(1).map((p) => p[1])).size === 4, 'règles toutes différentes');
});
test('commandes : charge + lâcher = glissade, plus longue quand on charge plus', () => {
  const go = (t) => { const st = sand(2); st.pl.p1.x = 0; st.pl.p1.z = 5; const p = st.pl.p0; p.x = -5; p.z = 0; mv(st, 'p0', 1, 0); bt(st, 'p0', 'gliss', 1); tick(st, t); ok(p.chg > 0, 'charge'); bt(st, 'p0', 'gliss', 0); ok(p.bel > 0, 'ventre'); return p.vx; };
  const a = go(0.3), b = go(0.6), c = go(1); ok(b > a + 1 && c > b + 1, 'puissance ' + [a, b, c]);
});
test('charge gardée trop longtemps : le départ se fait tout seul', () => { const st = sand(2), p = st.pl.p0; p.x = 0; p.z = 0; bt(st, 'p0', 'gliss', 1); tick(st, 2.05); ok(p.chg < 0 && p.vx * p.vx + p.vz * p.vz > 9, 'pas parti'); });
test('appui court : pirouette, qui évite un pingouin lancé à fond', () => {
  const run = (hop) => { const st = sand(2), a = st.pl.p0, b = st.pl.p1; a.x = -3; a.z = 0; b.x = 0.4; b.z = 0; mv(st, 'p0', 1, 0); bt(st, 'p0', 'gliss', 1); tick(st, 0.55); if (hop) { tick(st, 0); } bt(st, 'p0', 'gliss', 0); tick(st, 0.05); if (hop) { bt(st, 'p1', 'gliss', 1); bt(st, 'p1', 'gliss', 0); } tick(st, 0.4); return Math.hypot(b.vx, b.vz); };
  ok(run(false) > 4, 'le choc doit projeter'); ok(run(true) < 1, 'la pirouette doit éviter');
});
test('inertie : on glisse encore après avoir lâché le joystick, contre-braquer freine', () => {
  const st = sand(2), p = st.pl.p0; st.pl.p1.z = 6; p.x = -4; p.z = 0; mv(st, 'p0', 1, 0); tick(st, 1); const v = p.vx; mv(st, 'p0', 0, 0); tick(st, 0.4); const v1 = p.vx; ok(v > 3 && v1 > v * 0.45, 'pas assez de glisse ' + v + ' ' + v1); mv(st, 'p0', -1, 0); tick(st, 0.3); ok(p.vx < v1 - 1.5, 'freinage');
});
test('rattrapage au bord : pousser vers la glace sauve, sinon plouf', () => {
  const run = (save) => { const st = sand(2), p = st.pl.p0, R = st.A.R; p.x = R + 0.2; p.z = 0; if (C.pieceAt(st.ice, p.x, p.z) >= 0) p.x += 0.1; mv(st, 'p0', save ? -1 : 0, 0); tick(st, 0.9); return p.st; };
  ok(run(true) === 0, 'aurait dû se rattraper'); ok(run(false) === 1, 'aurait dû tomber');
});
test('bouée : ramené une seule fois, intouchable un instant, puis éliminé', () => {
  const st = sand(3), p = st.pl.p0; p.x = 40; tick(st, 0.1); ok(p.st === 1 && p.back, 'en chute'); ok(C.inGame(st).length === 3, 'toujours en jeu'); tick(st, 1.4); ok(p.st === 0 && p.vie === 0 && p.inv > 0, 'repêché'); ok(C.pieceAt(st.ice, p.x, p.z) >= 0, 'sur la glace');
  p.x = 40; tick(st, 1.8); ok(p.st === 2 && st.out.indexOf('p0') === 0, 'éliminé'); ok(st.ph === 'run', 'la manche continue');
});
test('bouée refusée pendant la débâcle', () => { const st = sand(3); st.t = 27; const p = st.pl.p0; p.x = 40; tick(st, 0.1); ok(!p.back && st.out[0] === 'p0', 'pas de bouée'); });
test('nageur : tourne autour, lance une boule qui touche et compte le plouf', () => {
  const st = sand(3), p = st.pl.p0; p.vie = 0; p.x = 0; p.z = 40; tick(st, 1.2); ok(p.st === 2, 'nage'); const a = p.wa; mv(st, 'p0', 1, 0); tick(st, 1); ok(Math.abs(p.wa - a) > 0.2, 'bouge'); mv(st, 'p0', 0, 0); tick(st, 1);
  const q = st.pl.p1; q.vie = 0; q.x = Math.sin(p.wa) * (st.A.R - 1); q.z = Math.cos(p.wa) * (st.A.R - 1); bt(st, 'p0', 'gliss', 1); tick(st, 0.05); ok(st.B.length === 1, 'boule lancée'); bt(st, 'p0', 'gliss', 0); bt(st, 'p0', 'gliss', 1); tick(st, 0.05); ok(st.B.length <= 1, 'recharge respectée'); tick(st, 0.3); ok(q.by === 'p0', 'touché par le nageur');
  q.x = 40; tick(st, 0.1); ok(st.ko.p0 === 1 && st.pts.p0 === 1, 'plouf crédité');
});
test('scores : 3 / 2 / 1 / 0, doublés à la dernière manche, +1 par plouf provoqué', () => {
  const play = (last) => { const st = sand(4); if (last) st.m = st.MM; ['p3', 'p2', 'p1'].forEach((q) => { st.pl[q].vie = 0; st.pl[q].x = 40; if (q === 'p3') { st.pl[q].by = 'p1'; st.pl[q].byT = 3; } tick(st, 0.1); }); return J(st.pts); };
  ok(JSON.stringify(play(false)) === '{"p0":3,"p1":3,"p2":1,"p3":0}', JSON.stringify(play(false))); ok(JSON.stringify(play(true)) === '{"p0":6,"p1":5,"p2":2,"p3":0}', JSON.stringify(play(true)));
});
test('égalité : tous tombés au même instant, mêmes points et même rang', () => {
  const st = sand(3); st.m = st.MM; Object.values(st.pl).forEach((p) => { p.vie = 0; p.x = 40; }); tick(st, 0.05); ok(st.win === null, 'pas de vainqueur'); const v = Object.values(st.pts); ok(v[0] === v[1] && v[1] === v[2] && v[0] > 0, 'points ' + v);
  const r = tick(st, 4.7); ok(r && new Set(Object.values(r.ranks)).size === 1, 'rangs ' + JSON.stringify(r));
});
test('chaque arène (2 à 8 joueurs) : départs sur la glace, à l’écart des trous, pas empilés', () => {
  let c = 0; C.ARENE_IDS.forEach((ar) => ['aucune', 'chaines'].forEach((regle) => { for (let n = 2; n <= 8; n++) for (let s = 1; s <= 4; s++) {
    const st = g.hostInit(pl(n), { arene: ar, regle, seed: s * 99 }), P = Object.values(st.pl); ok(P.length === n, 'joueurs'); P.forEach((p, i) => { ok(C.pieceAt(st.ice, p.x, p.z) >= 0, ar + ' ' + n + ' : départ dans l’eau'); P.forEach((q, j) => { if (j > i) ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.15, ar + ' ' + n + ' ' + regle + ' : départs empilés ' + Math.hypot(p.x - q.x, p.z - q.z)); }); });
    if (regle === 'chaines') st.pairs.forEach((q) => { const a = st.pl[q[0]], b = st.pl[q[1]]; ok(Math.hypot(a.x - b.x, a.z - b.z) < 3.4, 'corde tendue dès le départ'); }); c++; } })); ok(c === 280, 'combinaisons ' + c);
});
test('arènes déterministes : même graine, même glace chez l’hôte et le téléphone', () => { const a = JSON.stringify(C.arena('banquise', 42, 5)); for (let i = 0; i < 30; i++) C.arena('archipel', i, 4); ok(JSON.stringify(C.arena('banquise', 42, 5)) === a, 'différente'); });
test('la glace fond toujours jusqu’au bout, avec une fissure annoncée avant chaque chute', () => {
  C.ARENE_IDS.forEach((ar) => { const st = sand(2, { arene: ar }); let prev = st.ice.s.slice(); Object.values(st.pl).forEach((p) => { p.igl = 1e9; });
    for (let i = 0; i < 860 && st.ph === 'run'; i++) { g.hostTick(st, 0.05); st.nextH = 1e9; st.ice.s.forEach((s, k) => { if (s === 2 && prev[k] === 0) ok(false, ar + ' : plaque coulée sans prévenir'); }); prev = st.ice.s.slice(); }
    ok(st.ph !== 'run', ar + ' : manche non terminée'); });
});
test('iceberg : penche vers le poids et fait glisser', () => { const st = sand(3, { arene: 'iceberg' }); Object.values(st.pl).forEach((p, i) => { p.x = 3; p.z = -1.5 + i * 1.5; }); tick(st, 0.8); ok(st.tilt.x > 0.04, 'inclinaison ' + st.tilt.x); ok(st.pl.p1.vx > 0.2, 'glisse'); });
test('manège : le plateau emporte, le rouleau bouscule, un saut l’évite', () => {
  const st = sand(2, { arene: 'manege' }), p = st.pl.p0, R = st.A.R; p.x = R * 0.8; p.z = 0; st.pl.p1.x = -R * 0.8; st.bar.a = 0; tick(st, 0.5); ok(Math.abs(p.z) > 0.8, 'emporté ' + p.z);
  const hit = (y) => { const s = sand(2, { arene: 'manege' }), q = s.pl.p0; s.t = 5; s.bar.a = 0; q.x = 0.7; q.z = 4; s.pl.p1.z = -5; s.pl.p1.x = 0; if (y) { q.y = 0.6; q.vy = 5; q.gr = false; } tick(s, 0.2); return q.barT > 0; }; ok(hit(false), 'rouleau sans effet'); ok(!hit(true), 'le saut doit passer');
});
test('archipel : un pont trop chargé casse puis regèle', () => { const st = sand(2, { arene: 'archipel' }), b = st.A.bridges[0], P = st.A.P[b], p = st.pl.p0; st.pl.p1.x = 0; st.pl.p1.z = 0; for (let i = 0; i < 34; i++) { p.x = P.cx; p.z = P.cz; p.vx = p.vz = 0; g.hostTick(st, 0.05); } ok(st.ice.s[b] === 1, 'fissuré'); p.x = 0.5; p.z = 1.4; tick(st, 1.4); ok(st.ice.s[b] === 2, 'cassé'); tick(st, 6.7); ok(st.ice.s[b] === 0, 'regelé'); });
test('7 bonus : chacun fait ce qu’il annonce', () => {
  const use = (k, f) => { const st = sand(2), a = st.pl.p0, b = st.pl.p1; a.x = 0; a.z = 0; b.x = k === 'boule' ? 4 : 2.2; b.z = 0; a.a = Math.PI / 2; a.it = k; a.nb = k === 'boule' ? 3 : 1; bt(st, 'p0', 'bonus', 1); tick(st, 0.05); f(st, a, b); };
  use('poisson', (s, a) => ok(a.big > 8 && !a.it, 'grossit')); use('crampons', (s, a) => { ok(a.cram > 6, 'crampons'); a.vx = 6; tick(s, 0.4); ok(a.vx < 1.5, 'freine fort'); });
  use('boule', (s, a, b) => { ok(a.nb === 2 && s.B.length === 1, 'une boule partie'); tick(s, 0.3); ok(b.by === 'p0' && b.vx > 1, 'touche'); }); use('igloo', (s, a, b) => { ok(a.igl > 4, 'igloo'); const x = a.x; b.vx = -12; b.bel = 1; b.pow = 1; tick(s, 0.4); ok(Math.abs(a.x - x) < 0.4 && b.vx > 0, 'rebondit dessus'); });
  use('morse', (s, a, b) => { ok(s.W.length === 1, 'morse là'); tick(s, 0.4); ok(b.stun > 0 || b.vx > 3, 'renverse'); ok(a.stun === 0, 'épargne son ami'); }); use('piment', (s, a) => { ok(a.pim > 1, 'piment'); tick(s, 0.5); ok(Math.hypot(a.vx, a.vz) > 4, 'fonce'); }); use('cri', (s, a, b) => ok(b.vx > 4 && b.by === 'p0', 'repousse'));
});
test('bonus : ramassés une seule fois, même à deux dessus ; rien sans objet', () => { const st = sand(2), a = st.pl.p0, b = st.pl.p1; a.x = 0; b.x = 1.3; a.z = b.z = 0; st.U.push({ id: 1, k: 'igloo', fr: 0, x: 0.65, z: 0, t: 9 }); tick(st, 0.05); ok((a.it ? 1 : 0) + (b.it ? 1 : 0) === 1 && !st.U.length, 'un seul le prend'); const p = a.it ? b : a, id = a.it ? 'p1' : 'p0'; bt(st, id, 'bonus', 1); tick(st, 0.05); ok(p.igl === 0, 'sans objet'); });
test('dangers : orque, ours, stalactites et vent, annoncés puis efficaces', () => {
  let st = sand(2), a = st.pl.p0, b = st.pl.p1; a.x = 0; a.z = 0; b.x = 4; b.z = 3; C.launchHazard(st, 'orque'); st.H[0].x = 0.4; st.H[0].z = 0; tick(st, 1.55); ok(a.y === 0 && a.stun === 0, 'trop tôt'); tick(st, 0.2); ok(a.y > 0.3, 'projeté'); ok(st.holes.length === 1, 'trou');
  st = sand(2); a = st.pl.p0; b = st.pl.p1; a.x = 0; a.z = 0; b.x = 0; b.z = 5; C.launchHazard(st, 'ours'); Object.assign(st.H[0], { x: 0, z: 0, dx: 1, dz: 0 }); tick(st, 1.6); ok(a.vx === 0, 'trop tôt'); tick(st, 0.6); ok(a.vx > 4 && b.vx === 0, 'balayé, mais pas l’autre');
  st = sand(2); a = st.pl.p0; a.x = 0; a.z = 0; C.launchHazard(st, 'stal'); st.H = st.H.slice(0, 1); st.H[0].x = 0.1; st.H[0].z = 0; tick(st, 1.45); ok(a.stun > 0, 'sonné'); const h = st.holes[0]; tick(st, 0.1); ok(h && C.pieceAt(st.ice, h.x, h.z) === -1, 'trou dans la glace'); a.x = 4; tick(st, 7.2); ok(!st.holes.length && C.pieceAt(st.ice, h.x, h.z) >= 0, 'regelé');
  st = sand(2); a = st.pl.p0; a.x = 0; a.z = 0; C.launchHazard(st, 'vent'); st.wind.x = 1; st.wind.z = 0; tick(st, 1.3); ok(a.vx === 0, 'trop tôt'); tick(st, 0.7); ok(a.vx > 1, 'poussé'); tick(st, 4); ok(!st.wind, 'fini');
});
test('8 règles spéciales : effet réel', () => {
  const st0 = sand(2, { regle: 'geants' }); st0.pl.p0.x = 0; st0.pl.p1.x = 1.5; st0.pl.p0.z = st0.pl.p1.z = 0; tick(st0, 0.05); ok(st0.pl.p1.x - st0.pl.p0.x > 1.65, 'géants');
  const glide = (r) => { const s = sand(2, { regle: r }), p = s.pl.p0; s.pl.p1.z = 5; p.x = -4; p.z = 0; p.vx = 5; tick(s, 1); return p.vx; }; ok(glide('verglas') > glide('aucune') + 1.5, 'verglas');
  let s = sand(2, { regle: 'chaines' }); s.pl.p0.x = -4; s.pl.p1.x = 4; s.pl.p0.z = s.pl.p1.z = 0; tick(s, 0.1); ok(s.pl.p0.vx > 2 && s.pl.p1.vx < -2, 'corde'); s.pl.p1.vie = 0; s.pl.p1.x = 40;
  s = sand(3, { regle: 'bombe' }); Object.values(s.pl).forEach((p, i) => { p.x = i * 3 - 3; p.z = 0; }); tick(s, 1.6); ok(s.bomb, 'bombe donnée'); const h = s.bomb.h, o = Object.keys(s.pl).find((q) => q !== h); s.bomb.cd = 0; s.pl[o].x = s.pl[h].x + 1; s.pl[o].vx = -3; tick(s, 0.05); ok(s.bomb.h === o, 'refilée'); s.bomb.t = 0.04; s.bomb.cd = 9; tick(s, 0.1); ok(!s.bomb && s.pl[o].vy > 2, 'explosion');
  s = sand(2, { regle: 'lune' }); s.pl.p0.x = 0; s.pl.p0.z = 0; bt(s, 'p0', 'gliss', 1); bt(s, 'p0', 'gliss', 0); tick(s, 0.9); ok(s.pl.p0.y > 0.4, 'lune : encore en l’air');
  const bump = (r) => { const q = sand(2, { regle: r }); q.pl.p0.x = -1.2; q.pl.p1.x = 0.3; q.pl.p0.z = q.pl.p1.z = 0; q.pl.p0.vx = 7; tick(q, 0.15); return q.pl.p1.vx; }; ok(bump('bouees') > bump('aucune') * 1.25, 'bouées');
  s = sand(2, { regle: 'boules' }); ok(s.pl.p0.it === 'boule', 'boules'); for (let i = 0; i < 5; i++) { bt(s, 'p0', 'bonus', 1); tick(s, 1); } ok(s.pl.p0.nb === 99, 'sans fin'); ok(g.snapshot(sand(2, { regle: 'nuit' })).rg === 'nuit', 'nuit');
});
test('messages invalides, en double, hors phase : ignorés', () => {
  const st = sand(2), p = st.pl.p0; [null, 5, 'x', {}, { t: 'mv' }, { t: 'mv', x: 'a', z: NaN }, { t: 'bt' }, { t: 'bt', id: 'zz', d: 1 }, { t: 'bt', id: 'gliss', d: 'x' }, { t: 'bt', id: 'bonus', d: 7 }].forEach((m) => g.hostInput(st, 'p0', m)); g.hostInput(st, 'inconnu', { t: 'mv', x: 1, z: 0 });
  mv(st, 'p0', 900, 0); ok(p.ix === 1, 'norme bornée'); bt(st, 'p0', 'gliss', 1); bt(st, 'p0', 'gliss', 1); tick(st, 0.4); bt(st, 'p0', 'gliss', 0); const v = p.vx; bt(st, 'p0', 'gliss', 0); ok(p.vx === v, 'double lâcher'); const s2 = g.hostInit(pl(2), {}); bt(s2, 'p0', 'gliss', 1); tick(s2, 0.1); ok(!s2.pl.p0.armed, 'pendant l’annonce');
});
test('deux glissades face à face : les deux rebondissent', () => { const st = sand(2), a = st.pl.p0, b = st.pl.p1; a.x = -2; b.x = 2; a.z = b.z = 0; mv(st, 'p0', 1, 0); mv(st, 'p1', -1, 0); bt(st, 'p0', 'gliss', 1); bt(st, 'p1', 'gliss', 1); tick(st, 0.5); bt(st, 'p0', 'gliss', 0); bt(st, 'p1', 'gliss', 0); tick(st, 0.25); ok(a.stun > 0 && b.stun > 0, 'sonnés tous les deux'); });
test('départs : porteur de bombe exclu, dernier restant gagne aussitôt, coupure puis retour', () => {
  const st = sand(3, { regle: 'bombe' }); tick(st, 1.6); const h = st.bomb.h; g.hostLeave(st, h); g.hostInput(st, h, { t: 'mv', x: 1, z: 0 }); tick(st, 0.2); ok(!g.snapshot(st).P.some((e) => e[0] === h), 'parti'); const o = Object.keys(st.pl); st.pl[o[0]].ix = 1; g.hostConn(st, o[0], false); ok(st.pl[o[0]].ix === 0, 'arrêté'); g.hostConn(st, o[0], true); g.hostLeave(st, o[0]); const r = tick(st, 0.1); ok(r && r.ranks[o[1]] === 0 && r.ranks[h] > 0, 'fin ' + JSON.stringify(r)); ok(!tick(st, 1), 'résultat donné une seule fois');
});
test('options : 3 et 7 manches, arène et règle imposées', () => { const st = g.hostInit(pl(3), { manches: '7', arene: 'manege', regle: 'lune' }); ok(st.MM === 7 && st.prog.every((p) => p[0] === 'manege' && p[1] === 'lune'), 'imposées'); ok(g.hostInit(pl(3), { manches: '3' }).MM === 3, '3 manches'); g.options.forEach((o) => ok(o.choices[0][0] === 'random', 'hasard en premier')); });
test('parties complètes de robots : chaque arène × chaque règle, à 2, 3, 4 et 8 ; durée et snapshot', () => {
  let mx = 0, k = 0; const T = {};
  const run = (n, o) => { const st = g.hostInit(pl(n), o); let r = null, t = 0; while (!r && t < 600) { for (let i = 0; i < n; i++) { const s = g.snapshot(st, 'p' + i), m = g.bot(s, 'p' + i, ['facile', 'normal', 'fort'][i % 3]); if (m) g.hostInput(st, 'p' + i, m); } if (k++ % 9 === 0) mx = Math.max(mx, JSON.stringify(g.snapshot(st, 'p0')).length); r = g.hostTick(st, 0.05); t += 0.05; Object.values(st.pl).forEach((p) => { if (!isFinite(p.x + p.z + p.y + p.vx)) ok(false, 'position infinie'); }); } ok(r, JSON.stringify(o) + ' : pas finie'); ok(Object.keys(r.ranks).length === n, 'rangs'); return t; };
  C.ARENE_IDS.forEach((arene, i) => ['aucune'].concat(C.REGLE_IDS).forEach((regle, j) => run([2, 3, 4, 8][(i + j) % 4], { arene, regle, manches: '3' })));
  [2, 4, 8].forEach((n) => { T[n] = [run(n, {}), run(n, {})].map(Math.round); T[n].forEach((t) => ok(t > 140 && t < 290, n + ' joueurs : ' + t + ' s')); }); ok(mx < 4000, 'snapshot ' + mx); console.log('      durées ' + JSON.stringify(T) + ' s, snapshot max ' + mx + ' o');
});
test('dans le cœur : exclusion et coupure réseau en pleine partie', () => { simulate(Core, errors, { n: 4, start: { mode: 'single', gid: 'pingouins' }, kickAt: 40, offAt: 15, backAt: 30 }); });
ok(!errors.length, 'erreurs console : ' + errors[0]);
console.log(N + ' vérifications pingouins');
