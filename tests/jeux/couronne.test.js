/* La Couronne : arènes, relief, bord du vide, bond, vol, onde, poids, projecteur, bonus, points, retour, réseau, robustesse.
 *   node tests/jeux/couronne.test.js */
'use strict';
const { makeContext } = require('../run.js');
const { Core, errors, ctx } = makeContext(['couronne']);
const g = Core.games.couronne, C = ctx.CouronneCore, J = (x) => JSON.parse(JSON.stringify(x));
let N = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); console.error(new Error(m).stack); process.exit(1); } }
function test(name, f) { f(); N++; console.log('  ✓ ' + name); }
const pl = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const tick = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = g.hostTick(st, 0.05) || r; return r; };
const mv = (st, p, x, z) => g.hostInput(st, p, { t: 'mv', x, z }), act = (st, p) => g.hostInput(st, p, { t: 'bt', id: 'act', d: 1 });
const pose = (st, p, x, z, y) => Object.assign(st.pl[p], { x, z, y: y || 0, a: 0, vx: 0, vz: 0, vy: 0, ix: 0, iz: 0, on: 1, air: 0, bond: 0, so: 0, cd: 0, pr: 0, fu: 0, lent: 0, jete: 0, colle: 0, pw: '' });
// arène lancée, sans bonus ni projecteur utile, joueurs rangés sur une ligne dégagée
function sand(n, arene, vide) {
  const st = g.hostInit(pl(n), { arene: arene || 'cour' }); tick(st, C.PRES_S + 0.05); ok(st.ph === 'run', 'phase ' + st.ph); st.nb = 1e9; st.bon = [];
  if (vide !== false) { st.M = Object.assign({}, st.M, { b: [], r: [], l: [[-9, -7]] }); st.lo = [0]; st.lt = 1e9; }
  st.ids.forEach((p, i) => pose(st, p, -7 + i * 2, 5)); st.C = { roi: '', x: 9, z: -6, y: 0, po: 0, pt: 0, t: 0 }; return st;
}
const roi = (st, p) => { C.prendre(st, st.pl[p]); Object.assign(st.pl[p], { pr: 0, fu: 0, lent: 0 }); };

test('arènes : départs, projecteur, ressorts et couronne accessibles à pied, de 2 à 8 joueurs', () => {
  for (const id of Object.keys(C.CARTES)) for (let n = 2; n <= 8; n++) {
    const st = g.hostInit(pl(n), { arene: id }), t = st.M, c = C.cellule(st, st.pl.p0.x, st.pl.p0.z), d = C.distances(st, [c], 999, true).d;
    const va = (x, z, q) => ok(d[C.cellule(st, x, z)] !== undefined, id + ' ' + n + ' : ' + q + ' inaccessible');
    st.ids.forEach((p) => { const b = st.pl[p]; ok(C.sol(t, b.x, b.z) === 0, 'départ hors sol'); va(b.x, b.z, 'départ ' + p); st.ids.forEach((o) => { if (o !== p) ok(Math.hypot(b.x - st.pl[o].x, b.z - st.pl[o].z) > 1, id + n + ' : départs collés'); }); });
    t.l.forEach((q) => va(q[0], q[1], 'projecteur')); t.r.forEach((q) => { va(q[0], q[1], 'ressort'); ok(C.sol(t, q[0], q[1]) === 0, 'ressort en hauteur'); }); va(st.C.x, st.C.z, 'couronne');
  }
});
test('courir : le personnage va où on pousse le joystick, et s’arrête quand on lâche', () => {
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const st = sand(2); const b = pose(st, 'p0', 0, 0); mv(st, 'p0', x, z); tick(st, 0.6); ok(b.x * x + b.z * z > 2 && Math.abs(b.x * z) + Math.abs(b.z * x) < 0.05, 'sens ' + b.x + ' ' + b.z); mv(st, 'p0', 0, 0); tick(st, 0.6); const q = b.x; tick(st, 0.3); ok(Math.abs(b.x - q) < 0.02, 'glisse'); }
});
test('relief : les marches se montent à pied, un muret arrête, un bond passe dessus, un mur jamais', () => {
  const k = C.echelle(2), st = sand(2, 'cour', false); let b = pose(st, 'p0', -5.2 * k, 0); mv(st, 'p0', 1, 0); tick(st, 1); ok(b.y === 0.9, 'escalier : hauteur ' + b.y);
  b = pose(st, 'p0', 0, 3.6 * k); mv(st, 'p0', 0, 1); tick(st, 1); ok(b.y === 0 && b.z < 4.6 * k, 'muret traversé ' + b.z);
  act(st, 'p0'); tick(st, 0.6); ok(b.y >= 0.85 || b.z > 5.4 * k, 'bond par-dessus le muret : ' + b.y + ' ' + b.z);
  b = pose(st, 'p0', -7.2 * k, 3 * k); mv(st, 'p0', 0, 1); tick(st, 0.5); act(st, 'p0'); tick(st, 0.4); ok(b.z < 3.9 * k, 'mur franchi ' + b.z);
});
test('vide : on n’y tombe ni en marchant ni en bondissant', () => {
  for (let i = 0; i < 40; i++) { const st = sand(2, 'remparts', false), b = pose(st, 'p0', st.M.sol[1 + i % 4][0], st.M.sol[1 + i % 4][1] + 1), a = i / 40 * 6.283; mv(st, 'p0', Math.sin(a), Math.cos(a)); for (let j = 0; j < 8; j++) { tick(st, 0.5); if (j % 2) act(st, 'p0'); } tick(st, 0.6); ok(st.pl.p0.chutes === 0 && b.y > -0.1, 'chute, angle ' + a + ' y ' + b.y); }
});
test('vol : un bond sur le roi prend la couronne, +3, et le roi volé est sonné un instant', () => {
  const st = sand(2); roi(st, 'p1'); pose(st, 'p1', 0, 3); pose(st, 'p0', 0, 0); act(st, 'p0'); tick(st, 0.4);
  ok(st.C.roi === 'p0', 'pas volée'); ok(st.pl.p0.score === C.PTS_VOL && st.pl.p0.vols === 1, 'points ' + st.pl.p0.score); ok(st.pl.p1.so > 0, 'pas sonné');
});
test('marcher contre le roi ne suffit pas, et le nouveau roi est protégé un court instant', () => {
  let st = sand(2); roi(st, 'p1'); pose(st, 'p1', 0, 1.5); pose(st, 'p0', 0, 0); mv(st, 'p0', 0, 1); tick(st, 0.8); ok(st.C.roi === 'p1', 'volée en marchant');
  st = sand(2); roi(st, 'p1'); pose(st, 'p1', 0, 2.5).pr = 1; pose(st, 'p0', 0, 0); act(st, 'p0'); tick(st, 0.5); ok(st.C.roi === 'p1', 'volée malgré la protection');
});
test('visée : le bond part vers le roi s’il est à peu près devant, sinon tout droit', () => {
  let st = sand(2); roi(st, 'p1'); pose(st, 'p1', 1.6, 3); let b = pose(st, 'p0', 0, 0); mv(st, 'p0', 0, 1); act(st, 'p0'); ok(b.vx > 2, 'pas d’aide');
  st = sand(2); roi(st, 'p1'); pose(st, 'p1', 0, -3.5); b = pose(st, 'p0', 0, 0); mv(st, 'p0', 0, 1); act(st, 'p0'); ok(b.vz > 5 && Math.abs(b.vx) < 0.1, 'demi-tour imposé');
});
test('onde : repousse tout autour, pas au loin, puis se recharge ; l’appui juste après un vol est ignoré', () => {
  const st = sand(3); roi(st, 'p0'); pose(st, 'p0', 0, 0); const a = pose(st, 'p1', 1.5, 0), z = pose(st, 'p2', 6, 0); act(st, 'p0'); tick(st, 0.4); ok(a.x > 3 && z.x === 6, 'repoussé ' + a.x + ' ' + z.x);
  ok(st.pl.p0.cd > 4, 'recharge'); a.x = 1.5; a.so = 0; act(st, 'p0'); ok(a.so === 0, 'deuxième onde trop tôt'); C.prendre(st, st.pl.p1); act(st, 'p1'); ok(st.pl.p1.cd === 0, 'onde partie toute seule');
});
test('onde : elle peut envoyer dans le vide ; retour en jeu 2 s plus tard', () => {
  const st = sand(2, 'remparts', false), s = st.M.sol[1]; roi(st, 'p0'); pose(st, 'p0', s[0], s[1] - s[3] + 1.4); pose(st, 'p1', s[0], s[1] - s[3] + 0.2); st.M = Object.assign({}, st.M, { b: [] }); act(st, 'p0'); tick(st, 1.6); ok(st.pl.p1.chutes === 1 && !st.pl.p1.on, 'pas tombé');
  tick(st, C.MORT_S); ok(st.pl.p1.on && C.sol(st.M, st.pl.p1.x, st.pl.p1.z) === 0, 'pas revenu');
});
test('le roi tombe : la couronne revient à sa place', () => { const st = sand(2, 'remparts', false); roi(st, 'p0'); Object.assign(st.pl.p0, { x: 40, z: 0, y: -4.9, vy: -5, air: 1, jete: 1 }); tick(st, 0.2); ok(!st.C.roi && st.C.x === st.M.c[0] && st.C.z === st.M.c[1], 'couronne perdue'); });
test('poids : la couronne ralentit de plus en plus, jusqu’à un minimum', () => {
  const st = sand(2); roi(st, 'p0'); const v0 = C.vitesse(st, st.pl.p0); ok(v0 < C.SPD, 'roi aussi rapide'); tick(st, C.LOURD_S / 2); const v1 = C.vitesse(st, st.pl.p0); tick(st, C.LOURD_S); const v2 = C.vitesse(st, st.pl.p0); ok(v0 > v1 && v1 > v2 && v2 > C.SPD * 0.65, [v0, v1, v2].join(' '));
});
test('points : 1 par seconde, 2 sous le projecteur, doublés à la fin de la manche', () => {
  const gain = (f, t) => { const st = sand(2); roi(st, 'p0'); pose(st, 'p1', 9, 6); f(st); tick(st, t); return st.pl.p0.score; };
  const a = gain(() => {}, 10), b = gain((st) => { st.M.l = [[st.pl.p0.x, st.pl.p0.z]]; }, 10), c = gain((st) => { st.t = C.RUN_S - C.FINAL_S + 1; }, 10);
  ok(Math.abs(a - 10) <= 1 && Math.abs(b - 20) <= 1 && Math.abs(c - 20) <= 2, [a, b, c].join(' '));
});
test('bonus : bottes, super bond et colle', () => {
  const st = sand(3), p = st.pl; C.bonus(st, p.p0, 'bottes'); ok(C.vitesse(st, p.p0) > C.SPD * 1.2, 'bottes'); C.bonus(st, p.p0, 'colle'); ok(p.p1.colle > 0 && p.p2.colle > 0 && !p.p0.colle && C.vitesse(st, p.p1) < C.SPD / 2, 'colle');
  p.p2.cd = 1.5; C.bonus(st, p.p2, 'ressort'); act(st, 'p2'); tick(st, 0.25); act(st, 'p2'); ok(p.p2.bond, 'super bond'); st.bon = [[7, 0, 0, 'bottes']]; pose(st, 'p1', 0, 0.3); tick(st, 0.1); ok(!st.bon.length && p.p1.pw === 'bottes', 'ramassage'); tick(st, 6); ok(!p.p1.pw, 'fin du bonus');
});
test('le plateau du manège emporte ceux qui sont dessus', () => { const st = sand(2, 'manege', false), b = pose(st, 'p0', 0, 3); tick(st, 1); ok(b.x > 1 && Math.abs(Math.hypot(b.x, b.z) - 3) < 0.15, b.x + ' ' + b.z); });
test('départ d’un joueur : la couronne tombe sur place ; seul en piste, la partie se termine', () => {
  const st = sand(3); roi(st, 'p1'); g.hostLeave(st, 'p1'); ok(!st.C.roi && Math.abs(st.C.x - st.pl.p1.x) < 0.01, 'couronne partie avec lui'); tick(st, 0.5); ok(J(g.snapshot(st, 'p0')).P.length === 2, 'fantôme'); g.hostLeave(st, 'p2'); ok(tick(st, 0.1).ranks.p0 === 0, 'pas fini');
});
test('égalité : même score et mêmes vols = même rang', () => { const st = sand(3); st.pl.p0.score = st.pl.p1.score = 9; const r = C.rangs(st); ok(r.p0 === 0 && r.p1 === 0 && r.p2 === 2, JSON.stringify(r)); });
test('messages farfelus : sans effet', () => { const st = sand(2), a = J([st.pl.p0.x, st.pl.p0.z]); [null, {}, { t: 'mv', x: 'a', z: NaN }, { t: 'mv', x: Infinity, z: 0 }, { t: 'bt', id: 'act', d: 0 }, { t: 'bt', id: 'zzz', d: 1 }].forEach((m) => g.hostInput(st, 'p0', m)); g.hostInput(st, 'inconnu', { t: 'bt', id: 'act', d: 1 }); mv(st, 'p1', 50, 50); ok(Math.hypot(st.pl.p1.ix, st.pl.p1.iz) < 1.001, 'triche de vitesse'); tick(st, 0.2); ok(J([st.pl.p0.x, st.pl.p0.z]) + '' === a + '', 'a bougé'); });
test('parties entières de robots : 2 à 8 joueurs, message léger, la couronne circule', () => {
  let gros = 0; for (const id of Object.keys(C.CARTES)) for (const n of [2, 5, 8]) {
    const st = g.hostInit(pl(n), { arene: id, manches: '1' }); let r = null, t = 0;
    while (!r && t < 200) { const s = g.snapshot(st, 'p0'); if (Math.round(t * 20) % 20 === 0) gros = Math.max(gros, JSON.stringify(s).length); st.ids.forEach((p) => { const m = g.bot(s, p, 'normal'); if (m) g.hostInput(st, p, m); }); st.ids.forEach((p) => { const b = st.pl[p]; ok(isFinite(b.x + b.y + b.z), 'position perdue'); if (!b.air && b.on) ok(C.sol(st.M, b.x, b.z) >= 0 || b.y > -0.1, 'marche dans le vide'); }); r = g.hostTick(st, 0.05); t += 0.05; }
    ok(r && Object.keys(r.ranks).length === n, 'pas de résultat'); ok(st.ids.reduce((a, p) => a + st.pl[p].vols, 0) >= 3, id + n + ' : couronne figée');
  }
  ok(gros < 2500, 'message de ' + gros + ' octets');
});
ok(!errors.length, errors.join('\n'));
console.log('La Couronne : ' + N + ' vérifications réussies');
