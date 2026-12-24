/* Motos Fluo : pilotage, bord, saut, traînées, frôlement, retour, pistes, bonus, points doublés, réseau, robustesse.
 *   node tests/jeux/motos.test.js */
'use strict';
const { makeContext } = require('../run.js');
const { Core, errors, ctx } = makeContext(['motos']);
const g = Core.games.motos, C = ctx.MotosCore, J = (x) => JSON.parse(JSON.stringify(x));
let N = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); console.error(new Error(m).stack); process.exit(1); } }
function test(name, f) { f(); N++; console.log('  ✓ ' + name); }
const pl = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const tick = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = g.hostTick(st, 0.05) || r; return r; };
const mv = (st, p, x, z) => g.hostInput(st, p, { t: 'mv', x, z }), saut = (st, p) => g.hostInput(st, p, { t: 'bt', id: 'saut', d: 1 });
const near = (a, b, e) => Math.abs(a - b) < e;
// piste vide et lancée : ni étincelle, ni bonus ; chaque moto rangée loin des autres
function sand(n, piste) {
  const st = g.hostInit(pl(n), { piste: piste || 'velodrome' }); tick(st, C.PRES_S + 0.05); ok(st.ph === 'run', 'phase ' + st.ph);
  st.orbs = []; st.nb = 1e9; st.tremplins = piste ? st.tremplins : []; st.ids.forEach((p, i) => pose(st, p, 0, -8 + i * 2, Math.PI / 2)); return st;
}
function pose(st, p, x, z, a) { const b = st.pl[p]; Object.assign(b, { x, z, a, y: 0, vy: 0, gh: 0, on: 1, bo: 0, cd: 0, fr: 0, pc: 0, pw: '', tr: [], coupe: 1, ix: 0, iz: 0 }); return b; }
// mur : traînée ancienne de p1, le long de z, en x donné ; p1 est rangé loin
function mur(st, x, geante, age) { const b = pose(st, 'p1', -6, -8, -Math.PI / 2); for (let z = -4; z <= 4.01; z += 0.4) b.tr.push([x, z, st.T - (age == null ? 1 : age), z < -3.9 ? 1 : 0, geante ? 1 : 0]); b.seq = b.tr.length; return b; }

test('pilotage : la moto va vers la direction poussée à l’écran, quel que soit son cap', () => {
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const a of [0, 1.6, 3.1, -1.6]) {
    const st = sand(2); pose(st, 'p1', 0, 9, Math.PI / 2); const b = pose(st, 'p0', 0, 0, a); mv(st, 'p0', x, z); tick(st, 1);
    ok(near(C.wrap(b.a - Math.atan2(x, z)), 0, 0.05), 'cap ' + b.a);
  }
});
test('sans toucher au joystick : elle roule tout droit', () => { const st = sand(2); pose(st, 'p1', 0, 9, 1.5); const b = pose(st, 'p0', -5, 0, Math.PI / 2); tick(st, 1); ok(b.x > 0.5 && near(b.z, 0, 0.01), b.x + ' ' + b.z); });
test('bord : on glisse le long, jamais de chute', () => {
  const st = sand(2); st.R0 = st.R = 9; const b = pose(st, 'p0', 5, 0, Math.PI / 2); mv(st, 'p0', 1, 0);
  for (let i = 0; i < 200; i++) { g.hostTick(st, 0.05); st.pl.p1.tr = []; ok(Math.hypot(b.x, b.z) <= st.R, 'dehors'); } ok(b.on && b.chutes === 0, 'chute au bord');
});
test('traînée adverse : chute, +5 au propriétaire, retour après 2 s, protégé', () => {
  const st = sand(3); mur(st, 3); pose(st, 'p2', 0, 9, 1.5); const b = pose(st, 'p0', 0, 0, Math.PI / 2); mv(st, 'p0', 1, 0);
  // aide coupée : le mur est trop long pour être évité
  tick(st, 0.6); ok(!b.on && b.chutes === 1, 'pas de chute'); ok(st.pl.p1.score === 5 && st.pl.p1.ko === 1 && b.score === 0, 'score ' + st.pl.p1.score);
  tick(st, C.MORT_S - 0.4); ok(!b.on, 'revenu trop tôt'); tick(st, 0.5); ok(b.on && b.gh > 0, 'pas revenu'); ok(Math.hypot(b.x, b.z) < st.R, 'hors piste');
});
test('sa propre traînée est sans danger', () => { const st = sand(2); pose(st, 'p1', 0, 9, 1.5); const b = pose(st, 'p0', 0, 0, 0); for (let i = 0; i < 80; i++) { const a = i * 0.16; mv(st, 'p0', Math.sin(a), Math.cos(a)); g.hostTick(st, 0.05); st.pl.p1.tr = []; } ok(b.on && !b.chutes && b.tr.length > 10, 'chute'); });
test('traînée toute fraîche : pas encore dangereuse', () => { const st = sand(2); mur(st, 1.2, false, 0); const b = pose(st, 'p0', 0, 0, Math.PI / 2); mv(st, 'p0', 1, 0); tick(st, 0.3); ok(b.on, 'chute sur une traînée de 0,3 s'); });
test('saut : passe par-dessus une traînée, puis recharge', () => {
  const st = sand(2); mur(st, 2.2); const b = pose(st, 'p0', 0, 0, Math.PI / 2); mv(st, 'p0', 1, 0); tick(st, 0.1); saut(st, 'p0'); ok(b.vy > 0, 'pas de saut'); tick(st, 0.7); ok(b.on && b.x > 3, 'tombé, x=' + b.x);
  ok(b.cd > 0, 'pas de recharge'); saut(st, 'p0'); ok(b.vy <= 0, 'double saut'); tick(st, C.SAUT_CD); st.pl.p1.tr = []; ok(b.cd === 0, 'recharge ' + b.cd);
});
test('traînée géante : trop haute pour le saut', () => { const st = sand(2); mur(st, 2.2, true); const b = pose(st, 'p0', 0, 0, Math.PI / 2); mv(st, 'p0', 1, 0); tick(st, 0.1); saut(st, 'p0'); tick(st, 0.5); ok(!b.on, 'passé'); });
test('frôler une traînée adverse : saut rechargé et accélération', () => { const st = sand(2); mur(st, 0.5); const b = pose(st, 'p0', 0, -3, 0); b.cd = 3; tick(st, 0.1); ok(b.on && b.cd === 0 && b.bo > 0 && b.frole === 1, J(b.cd) + ' ' + b.bo); });
test('les traînées s’effacent', () => { const st = sand(2); mur(st, 5); tick(st, st.vie); ok(st.pl.p1.tr.every((q) => st.T - q[2] <= st.vie), 'vieille traînée'); });
test('aide : la moto s’écarte seule quand c’est libre à côté', () => {
  const st = sand(2); const m = mur(st, 2); m.tr = m.tr.filter((q) => q[1] <= 0.3); m.seq = m.tr.length; const b = pose(st, 'p0', 0, 0, Math.PI / 2); let chute = 0;
  mv(st, 'p0', 1, 0); tick(st, 0.7); chute = b.chutes; ok(!chute, 'pas évité');
});
test('tremplin, portail, plot, cratère', () => {
  let st = sand(2, 'velodrome'), b; b = pose(st, 'p0', st.tremplins[0][0] - 1.5, 0, Math.PI / 2); tick(st, 0.3); ok(b.y > 0.3, 'tremplin');
  st = sand(2, 'portails'); b = pose(st, 'p0', st.portails[0][0], st.portails[0][1], 0); g.hostTick(st, 0.05); ok(Math.hypot(b.x - st.portails[1][0], b.z - st.portails[1][1]) < 1, 'portail'); ok(b.tr.length === 0 || b.tr[0][3] === 1, 'ruban tiré entre les portails');
  st = sand(2, 'flipper'); b = pose(st, 'p0', -2.2, 0, Math.PI / 2); tick(st, 0.4); ok(b.on && Math.abs(C.wrap(b.a - Math.PI / 2)) > 1, 'plot');
  st = sand(2, 'cratere'); b = pose(st, 'p0', -st.trou - 0.5, 0, Math.PI / 2); mv(st, 'p0', 1, 0); tick(st, 0.5); ok(!b.on && st.pl.p1.score === 0, 'trou'); 
});
test('bonus : fantôme traverse, gomme efface les autres seulement, géante dure', () => {
  let st = sand(2); mur(st, 2); let b = pose(st, 'p0', 0, 0, Math.PI / 2); mv(st, 'p0', 1, 0); C.prendre(st, b, 'fantome'); tick(st, 0.8); ok(b.on && b.x > 3, 'fantôme'); ok(b.tr.length === 0, 'un fantôme ne laisse rien'); tick(st, 4); ok(b.pw === '', 'fin du fantôme');
  st = sand(3); mur(st, 5); b = pose(st, 'p0', 0, 0, 0); tick(st, 0.5); const n = b.tr.length; C.prendre(st, b, 'gomme'); ok(n > 0 && b.tr.length === n && !st.pl.p1.tr.length && !st.pl.p2.tr.length, 'gomme');
  C.prendre(st, b, 'geante'); tick(st, 0.5); ok(b.tr[b.tr.length - 1][4] === 1, 'géante');
});
test('étincelle : +1, et une nouvelle apparaît', () => { const st = sand(2); st.orbs = [[900, 1, 0]]; const b = pose(st, 'p0', 0, 0, Math.PI / 2); tick(st, 0.2); ok(b.score === 1 && !st.orbs.length, 'score ' + b.score); tick(st, 2.1); ok(st.orbs.length === 1 && st.orbs[0][0] !== 900, 'pas de nouvelle étincelle'); });
test('fin de manche : points doublés et piste rétrécie', () => {
  const st = sand(2), R = st.R; st.t = C.RUN_S - C.FINAL_S + 0.1; st.orbs = [[900, 1, 0]]; const b = pose(st, 'p0', 0, 0, Math.PI / 2); tick(st, 0.2); ok(b.score === 2, 'double ' + b.score); ok(g.snapshot(st).x2 === 1, 'x2');
  st.t = C.RUN_S - 1; tick(st, 0.1); ok(st.R < R * 0.7, 'R ' + st.R); st.ids.forEach((p) => ok(Math.hypot(st.pl[p].x, st.pl[p].z) <= st.R, 'hors piste'));
});
test('codage des traînées fidèle, jusqu’au bord de la plus grande piste', () => { const t = [[17.7, -17.7, 0, 1, 0], [0, 3.33, 0, 0, 1], [-12.25, 8.5, 0, 0, 0]]; C.decode(C.encode(t)).forEach((p, i) => { ok(near(p[0], t[i][0], 0.011) && near(p[1], t[i][1], 0.011), 'position ' + p); ok(p[2] === t[i][3] && p[3] === t[i][4], 'drapeaux'); }); });
test('réseau : 8 joueurs, message sous 4 Ko, sans état caché', () => { const st = g.hostInit(pl(8), {}); let mx = 0; for (let i = 0; i < 1500; i++) { g.hostTick(st, 0.05); if (i % 5 === 0) { const s = g.snapshot(st, 'p1'); mx = Math.max(mx, JSON.stringify(s).length); } } ok(mx < 4096, mx + ' octets'); ok(!('_st' in J(g.snapshot(st))), 'état envoyé'); });
test('classement : score, puis piégés ; vraies égalités partagées', () => { const st = sand(4); Object.assign(st.pl.p0, { score: 5, ko: 1 }); Object.assign(st.pl.p1, { score: 9 }); Object.assign(st.pl.p2, { score: 5, ko: 2 }); Object.assign(st.pl.p3, { score: 5, ko: 1 }); const r = C.rangs(st); ok(r.p1 === 0 && r.p2 === 1 && r.p0 === 2 && r.p3 === 2, JSON.stringify(r)); });
test('entrées invalides et départs : aucun plantage', () => {
  const st = sand(3); [null, {}, { t: 'mv', x: 'a', z: 1 }, { t: 'mv', x: NaN }, { t: 'mv', x: 1e9, z: 0 }, { t: 'bt', id: 'x', d: 1 }, { t: 'bt' }].forEach((m) => g.hostInput(st, 'p0', m)); g.hostInput(st, 'inconnu', { t: 'mv', x: 1, z: 0 });
  ok(Math.hypot(st.pl.p0.ix, st.pl.p0.iz) <= 1.001, 'vitesse trichée'); g.hostConn(st, 'p0', false); ok(st.pl.p0.ix === 0, 'coupure'); g.hostLeave(st, 'p2'); tick(st, 1); ok(!g.snapshot(st).P.some((e) => e[0] === 'p2'), 'parti'); g.hostLeave(st, 'p1'); const r = tick(st, 0.1); ok(r && r.ranks && r.ranks.p0 === 0, 'fin à un seul joueur');
});
test('chaque piste et chaque durée vont au bout', () => { Object.keys(C.PISTES).forEach((k) => { const st = g.hostInit(pl(3), { piste: k, manches: '1' }); let r = null, i = 0; for (; i < 4000 && !r; i++) { r = g.hostTick(st, 0.05); if (i % 4 === 0) { const s = g.snapshot(st); st.ids.forEach((p) => { const m = g.bot(s, p, 'normal'); if (m) g.hostInput(st, p, m); }); } } ok(r && Object.keys(r.ranks).length === 3, k); ok(near(i * 0.05, C.PRES_S + C.RUN_S, 0.3), k + ' ' + i * 0.05); }); });
test('2, 3, 4 et 8 joueurs : partie entière', () => { [2, 3, 4, 8].forEach((n) => { const st = g.hostInit(pl(n), { manches: '1' }); let r = null; for (let i = 0; i < 2000 && !r; i++) { r = g.hostTick(st, 0.05); if (i % 6 === 0) { const s = g.snapshot(st); st.ids.forEach((p) => { const m = g.bot(s, p, 'fort'); if (m) g.hostInput(st, p, m); }); } } ok(r && Object.keys(r.ranks).length === n && Math.min(...Object.values(r.ranks)) === 0, n + ' joueurs'); ok(st.ids.reduce((a, p) => a + st.pl[p].score, 0) > 0, 'personne ne marque'); }); });
ok(!errors || !errors.length, 'erreurs : ' + JSON.stringify(errors));
console.log(N + ' vérifications, tout est vert.');
