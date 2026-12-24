/* La Lave Monte : montagnes, saut, étages, lave, brûlure, poussée, fantômes, âmes, effondrement, cristaux, points, réseau, robustesse.
 *   node tests/jeux/lave.test.js */
'use strict';
const { makeContext } = require('../run.js');
const { Core, errors, ctx } = makeContext(['lave']);
const g = Core.games.lave, C = ctx.LaveCore, J = (x) => JSON.parse(JSON.stringify(x)), H = Math.hypot;
let N = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); console.error(new Error(m).stack); process.exit(1); } }
function test(name, f) { f(); N++; console.log('  ✓ ' + name); }
const pl = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const tick = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = g.hostTick(st, 0.05) || r; return r; };
const mv = (st, p, x, z) => g.hostInput(st, p, { t: 'mv', x, z }), bt = (st, p, id) => g.hostInput(st, p, { t: 'bt', id, d: 1 });
const kase = (i, j) => (j + 6) * C.NI + i + 7;
// montagne plate, lave au repos : on règle les étages à la main ; i de -7 à 7, j de -6 à 6
function plat(n, regle) {
  const st = g.hostInit(pl(n), { tour: 'pyramide' }); tick(st, C.PRES_S + 0.05); ok(st.ph === 'run', 'phase ' + st.ph); st.M = Object.assign({}, st.M, { r: [], min: 0 }); st.H = st.H.map(() => 1); if (regle) regle(st);
  st.t = 1; st.nq = st.nc = 1e9; st.cri = []; st.Q = []; st.F = []; st.ids.forEach((p, i) => pose(st, p, -5 + i * 3, 4)); return st;
}
function pose(st, p, i, j) { const b = st.pl[p], c = kase(i, j); return Object.assign(b, { x: C.cx(st.M, c), z: C.cz(st.M, c), y: st.H[c] * C.PAS, a: 0, vx: 0, vz: 0, vy: 0, ix: 0, iz: 0, vie: 1, air: 0, so: 0, po: 0, cd: 0, pr: 0, br: 0, cr: 0, par: '', tp: 0, js: 0 }); }

test('montagnes : tout est relié au sommet, départs séparés, de 2 à 8 joueurs, 12 tirages', () => {
  for (const id of Object.keys(C.CARTES)) for (let n = 2; n <= 8; n++) for (let k = 0; k < 12; k++) {
    const st = g.hostInit(pl(n), { tour: id }), t = st.M, D = C.distances(t, t.h.indexOf(t.max), t.h, -9); st.ids.forEach((p) => { const b = st.pl[p], c = C.bloc(t, b.x, b.z); ok(t.h[c] > -9 && D[c] !== undefined, id + n + ' : départ coupé du sommet'); st.ids.forEach((q) => ok(q === p || H(b.x - st.pl[q].x, b.z - st.pl[q].z) > 1.2, id + n + ' : départs collés')); });
    ok(t.h.filter((h) => h >= t.max - 0.01).length >= Math.min(9, n), id + n + ' : sommet trop petit'); ok(t.et >= 4 && t.et <= 6, id + ' étages ' + t.et);
    ok(J(C.terrain(id, n, st.seed).h) + '' === J(t.h) + '', 'tirage différent chez les invités');
  }
});
test('courir : le personnage va où on pousse le joystick, et s’arrête quand on lâche', () => {
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const st = plat(2), b = pose(st, 'p0', 0, 0); mv(st, 'p0', x, z); tick(st, 0.6); ok(b.x * x + b.z * z > 2 && Math.abs(b.x * z) + Math.abs(b.z * x) < 0.05, 'sens'); mv(st, 'p0', 0, 0); tick(st, 0.5); const q = b.x + b.z; tick(st, 0.3); ok(Math.abs(b.x + b.z - q) < 0.02, 'glisse'); }
});
test('saut : on monte un étage, jamais deux ; sans sauter, un étage arrête', () => {
  const un = (h, saute) => { const st = plat(2, (s) => { for (let j = -6; j <= 6; j++) for (let i = 2; i <= 7; i++) s.H[kase(i, j)] = 1 + h; }), b = pose(st, 'p0', 0, 0); mv(st, 'p0', 1, 0); tick(st, 0.35); if (saute) bt(st, 'p0', 'saut'); tick(st, 1); return b.y / C.PAS; };
  ok(un(1, true) === 2, 'un étage : ' + un(1, true)); ok(un(1, false) === 1, 'monte sans sauter'); ok(un(2, true) === 1, 'deux étages');
});
test('saut : on franchit un trou d’un bloc', () => { const st = plat(2, (s) => { for (let j = -6; j <= 6; j++) s.H[kase(2, j)] = -9; }), b = pose(st, 'p0', 0, 0); mv(st, 'p0', 1, 0); while (b.x < C.cx(st.M, kase(1, 0)) + 0.35) tick(st, 0.05); bt(st, 'p0', 'saut'); tick(st, 0.9); ok(b.vie && !b.br && b.x > C.cx(st.M, kase(3, 0)) - 0.6 && b.y > 1, 'tombé ' + b.x + ' ' + b.y); });
test('la lave monte d’étage en étage, dans l’ordre, et s’arrête avant le sommet', () => {
  for (const id of Object.keys(C.CARTES)) { const st = g.hostInit(pl(2), { tour: id }); st.ph = 'run'; let y = -99; for (let t = 0; t < C.RUN_S; t += 0.25) { st.t = t; const v = C.laveY(st); ok(v >= y - 1e-9, id + ' redescend'); y = v; } ok(y < st.M.max * C.PAS - 0.3 && y > (st.M.max - 1.4) * C.PAS, id + ' : fin à ' + y); st.t = C.DEB - 0.1; ok(C.laveY(st) < st.M.min * C.PAS, 'trop tôt'); }
});
test('lave : on rebondit une fois en brûlant, la deuxième fait un fantôme', () => {
  const st = plat(2), b = pose(st, 'p0', 0, 0); st.H = st.H.map(() => -9); tick(st, 1); ok(b.vie && b.br > 0, 'pas de rebond'); const h = b.y; tick(st, 2.5); ok(!b.vie && b.morts === 1, 'toujours vivant ' + h);
});
test('pousser : projette celui d’en face, puis se recharge ; +5 s’il finit dans la lave', () => {
  const st = plat(2, (s) => { for (let j = -6; j <= 6; j++) for (let i = 3; i <= 7; i++) s.H[kase(i, j)] = -9; }), a = pose(st, 'p0', 1, 0), b = pose(st, 'p1', 2, 0), s0 = a.score; mv(st, 'p0', 1, 0); bt(st, 'p0', 'pousse'); mv(st, 'p0', 0, 0); tick(st, 0.3); ok(b.par === 'p0' && b.x > C.cx(st.M, kase(2, 0)) + 0.5, 'pas projeté'); ok(a.cd > 1, 'recharge');
  b.br = 5; tick(st, 1.5); ok(!b.vie, 'survit'); ok(a.pousses === 1 && a.score >= s0 + C.PTS_CHUTE, 'points ' + a.score);
});
test('fantôme : vole partout, 3 âmes le ramènent sur un bloc sec, protégé', () => {
  const st = plat(3), b = pose(st, 'p0', 0, 0); b.vie = 0; b.am = 0; for (let i = 0; i < C.AMES; i++) { st.ame = [{ id: i, x: b.x, z: b.z, y: 0 }]; ok(!b.vie, 'trop tôt'); tick(st, 0.05); } ok(b.vie && b.pr > 1 && C.sec(st).includes(C.bloc(st.M, b.x, b.z)), 'pas revenu');
});
test('fantôme : « Bouh ! » repousse, et faire tomber quelqu’un ramène aussitôt', () => {
  const st = plat(3, (s) => { for (let j = -6; j <= 6; j++) for (let i = 3; i <= 7; i++) s.H[kase(i, j)] = -9; }), f = pose(st, 'p0', 1, 0), b = pose(st, 'p1', 2, 0); f.vie = 0; f.am = 0; b.br = 5; bt(st, 'p0', 'saut'); ok(b.so > 0 && f.cd > 2, 'sans effet'); tick(st, 1.5); ok(!b.vie && f.vie && f.pousses === 1, 'pas revenu');
});
test('les âmes n’apparaissent que s’il y a des fantômes', () => { const st = plat(3); tick(st, 3); ok(!st.ame.length, 'âmes'); st.pl.p0.vie = 0; tick(st, 3); ok(st.ame.length > 0, 'pas d’âmes'); });
test('effondrement : le bloc prévient avant de tomber, et il en reste toujours assez', () => {
  const st = plat(4); st.nq = 0; tick(st, 0.1); ok(st.Q.length === 1 && !st.F.length, 'pas de tremblement'); const c = st.Q[0].c; st.nq = 1e9; tick(st, C.TREMBLE_S + 0.1); ok(st.H[c] === -9 && st.F.includes(c), 'pas tombé');
  for (const id of Object.keys(C.CARTES)) { const s2 = g.hostInit(pl(4), { tour: id }); tick(s2, C.PRES_S + C.RUN_S - 0.5); ok(s2.ph === 'run' && C.sec(s2).length >= 4, id + ' : plus de sol, ' + C.sec(s2).length); }
});
test('points : 1 par seconde en vie, rien en fantôme, cristal +2, survivant +5', () => {
  const st = plat(2), a = pose(st, 'p0', 0, 0), b = pose(st, 'p1', 4, 4); b.vie = 0; a.score = b.score = 0; a.sm = 0; tick(st, 5); ok(Math.abs(a.score - 5) <= 1 && b.score === 0, a.score + ' ' + b.score); const v = a.score; st.cri = [{ id: 1, c: 0, x: a.x, z: a.z, y: a.y }]; a.sm = 0; tick(st, 0.1); ok(a.score === v + C.PTS_CRI, 'cristal'); st.M = Object.assign({}, st.M, { et: 0 }); const w = a.score; a.sm = 0; st.t = C.RUN_S - 0.1; tick(st, 0.2); ok(st.ph === 'inter' && a.score === w + C.PTS_FIN && !b.score, 'survivant ' + (a.score - w));
});
test('ressort du colimaçon : fait monter de deux étages', () => { const st = plat(2, (s) => { s.M = Object.assign({}, s.M, { r: [kase(0, 0)] }); for (let j = -6; j <= 6; j++) for (let i = 1; i <= 7; i++) s.H[kase(i, j)] = 3; }), b = pose(st, 'p0', -1, 0); st.M.r = [kase(0, 0)]; mv(st, 'p0', 1, 0); tick(st, 1.4); ok(b.y >= 3 * C.PAS - 0.01, 'hauteur ' + b.y); });
test('départ d’un joueur ; seul en piste, la partie se termine', () => { const st = plat(3); g.hostLeave(st, 'p1'); tick(st, 0.5); ok(J(g.snapshot(st, 'p0')).P.length === 2, 'reste affiché'); g.hostLeave(st, 'p2'); ok(tick(st, 0.1).ranks.p0 === 0, 'pas fini'); });
test('égalité : même score et mêmes poussées = même rang', () => { const st = plat(3); st.pl.p0.score = st.pl.p1.score = 90; st.pl.p2.score = 1; const r = C.rangs(st); ok(r.p0 === 0 && r.p1 === 0 && r.p2 === 2, JSON.stringify(r)); });
test('messages farfelus : sans effet', () => { const st = plat(2), a = st.pl.p0, q = [a.x, a.z] + ''; [null, {}, { t: 'mv', x: 'a', z: NaN }, { t: 'mv', x: Infinity, z: 0 }, { t: 'bt', id: 'saut', d: 0 }, { t: 'bt', id: 'zzz', d: 1 }].forEach((m) => g.hostInput(st, 'p0', m)); g.hostInput(st, 'inconnu', { t: 'bt', id: 'saut', d: 1 }); mv(st, 'p1', 50, 50); ok(H(st.pl.p1.ix, st.pl.p1.iz) < 1.001, 'triche de vitesse'); tick(st, 0.2); ok([a.x, a.z] + '' === q && !a.air, 'a bougé'); });
test('parties entières de robots : 2 à 8 joueurs, message léger, personne ne reste fantôme', () => {
  let gros = 0; for (const id of Object.keys(C.CARTES)) for (const n of [2, 5, 8]) {
    const st = g.hostInit(pl(n), { tour: id, manches: '1' }); let r = null, t = 0, v = 0, tot = 0;
    while (!r && t < 200) { const s = g.snapshot(st, 'p0'); if (Math.round(t * 20) % 20 === 0) gros = Math.max(gros, JSON.stringify(s).length); st.ids.forEach((p) => { const m = g.bot(s, p, 'normal'); if (m) g.hostInput(st, p, m); const b = st.pl[p]; ok(isFinite(b.x + b.y + b.z), 'position perdue'); if (st.ph === 'run') { tot++; v += b.vie; } }); r = g.hostTick(st, 0.05); t += 0.05; }
    ok(r && Object.keys(r.ranks).length === n, 'pas de résultat'); ok(v / tot > 0.55, id + n + ' : ' + Math.round(v / tot * 100) + ' % du temps en vie');
  }
  ok(gros < 2500, 'message de ' + gros + ' octets');
});
ok(!errors.length, errors.join('\n'));
console.log('La Lave Monte : ' + N + ' vérifications réussies');
