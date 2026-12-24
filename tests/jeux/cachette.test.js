/* Cache-Cache Objets : pièces, rôles, déguisement, chercheurs, points, étoiles, bruit, secrets, départs, parties entières.
 *   node tests/jeux/cachette.test.js */
'use strict';
const { makeContext } = require('../run.js');
const { Core, errors, ctx } = makeContext(['cachette']);
const g = Core.games.cachette, C = ctx.CachetteCore, J = (x) => JSON.parse(JSON.stringify(x));
let N = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); console.error(new Error(m).stack); process.exit(1); } }
function test(name, f) { f(); N++; console.log('  ✓ ' + name); }
const pl = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const tick = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = g.hostTick(st, 0.05) || r; return r; };
const mv = (st, p, x, z) => g.hostInput(st, p, { t: 'mv', x, z }), un = (st, p) => g.hostInput(st, p, { t: 'bt', id: 'un', d: 1 }), deux = (st, p) => g.hostInput(st, p, { t: 'bt', id: 'deux', d: 1 });
const near = (a, b, e) => Math.abs(a - b) < e;
// p0 cherche, les autres sont cachés ; recherche lancée ; décor réduit à deux objets connus
function sand(n, ph) {
  const st = g.hostInit(pl(n), { carte: 'salon' }); st.equipes[0] = ['p0']; st.dep = ['p0']; st.ids.forEach((p) => { st.pl[p].r = p === 'p0' ? 1 : 0; });
  tick(st, C.PRES_S + 0.05); if (ph !== 'cache') tick(st, C.CACHE_S + 0.05); ok(st.ph === (ph || 'run'), 'phase ' + st.ph);
  st.P.blocs = []; st.P.props = [[0, 0, 0, 0], [1, 3, 0, 0]]; st.br = [0, 0]; st.et = [[901, -6, 5], [902, -6, 4], [903, -6, 3]]; st.ids.forEach((p, i) => pose(st, p, -5 + i * 1.4, -4)); return st;
}
function pose(st, p, x, z, a) { return Object.assign(st.pl[p], { x, z, a: a || 0, ix: 0, iz: 0, so: 0, c1: 0, c2: 0 }); }

test('pièces : identiques partout, rien ne se chevauche, 2 à 8 joueurs', () => {
  for (const k of Object.keys(C.CARTES)) for (const n of [2, 5, 8]) for (let s = 1; s < 12; s++) {
    const a = C.plan(k, s * 7919, n), T = C.CARTES[k].t; ok(JSON.stringify(a) === JSON.stringify(C.plan(k, s * 7919, n)), 'pièce différente'); ok(a.props.length > 30, k + ' ' + a.props.length + ' objets');
    a.props.forEach((p, i) => { ok(Math.abs(p[1]) < a.W && Math.abs(p[2]) < a.D, 'dehors'); a.props.forEach((q, j) => { if (j > i) ok(Math.hypot(p[1] - q[1], p[2] - q[2]) >= T[p[0]][2] + T[q[0]][2] - 0.02, 'chevauchement'); }); });
  }
});
test('chaque type d’objet a son modèle 3D', () => { const src = require('fs').readFileSync(require('path').join(__dirname, '../../site/js/games/cachette-view.js'), 'utf8'); Object.values(C.CARTES).forEach((m) => { ok(m.t.length === 8, 'types'); m.t.forEach((t) => ok(new RegExp('\\n    ' + t[0] + ': \\[').test(src), 'modèle manquant ' + t[0])); m.b.forEach((b) => ok(src.includes("'" + b[4] + "'") || b[4] === 'haie', 'meuble ' + b[4])); }); });
test('chacun commence chercheur autant de fois que les autres', () => { for (let n = 2; n <= 8; n++) { const st = g.hostInit(pl(n), {}), c = {}; st.equipes.forEach((e) => { ok(e.length > 0 && e.length < n, n + ' : ' + e.length + ' chercheurs'); e.forEach((p) => { c[p] = (c[p] || 0) + 1; }); }); ok(Object.keys(c).length === n && new Set(Object.values(c)).size === 1, n + ' ' + JSON.stringify(c)); } });
test('déguisement : copie l’objet voisin, pas un objet lointain', () => {
  const st = sand(2, 'cache'), b = pose(st, 'p1', 3, 1.2); b.ty = 5; un(st, 'p1'); ok(b.ty === 1, 'type ' + b.ty); pose(st, 'p1', -5, -5); b.ty = 5; un(st, 'p1'); ok(b.ty === 5, 'copie à distance');
});
test('immobile, un déguisé est rangé droit comme les vrais objets', () => { const st = sand(2), b = pose(st, 'p1', -4, 3); mv(st, 'p1', 0.6, 0.37); tick(st, 0.3); mv(st, 'p1', 0, 0); tick(st, 0.1); ok(near(b.a / (Math.PI / 4), Math.round(b.a / (Math.PI / 4)), 1e-6), 'cap ' + b.a); });
test('chercheur : trouve un caché (+8), qui devient chercheur ; +5 quand tous sont trouvés', () => {
  const st = sand(3); pose(st, 'p1', -3, 2); pose(st, 'p2', 5, 5); pose(st, 'p0', -3, 1, 0); un(st, 'p0'); ok(st.pl.p1.r === 1 && st.pl.p1.so > 0, 'pas trouvé'); ok(st.pl.p0.score === 8 && st.pl.p0.tr === 1 && st.ph === 'run', 'score ' + st.pl.p0.score);
  pose(st, 'p1', 5, 4, 0); un(st, 'p1'); ok(st.ph === 'inter' && st.pl.p1.g === 8, 'fin ' + st.pl.p1.g); ok(st.pl.p0.score === 13, 'bonus ' + st.pl.p0.score);
});
test('vrai objet : cassé, −1, sonné ; jamais sous zéro dans la manche', () => {
  const st = sand(2), b = pose(st, 'p0', 0, -1.1, 0); un(st, 'p0'); ok(st.br[0] === 1 && b.so > 0 && b.score === 0, 'cassé ' + st.br + ' ' + b.score); const x = b.x; mv(st, 'p0', 1, 0); tick(st, 0.5); ok(b.x === x, 'bouge en étant sonné');
  b.so = 0; b.c1 = 0; b.g = 4; b.score = 10; pose(st, 'p0', 3, -1.1, 0); un(st, 'p0'); ok(b.score === 9 && b.g === 3, 'score ' + b.score);
});
test('frappe dans le vide ou dans le dos : rien', () => { const st = sand(2), b = pose(st, 'p0', 0, -1.1, Math.PI); un(st, 'p0'); ok(!st.br[0] && !b.so, 'touché derrière'); });
test('un caché ne peut pas frapper, un chercheur ne peut pas frapper pendant la préparation', () => { const st = sand(2, 'cache'); pose(st, 'p0', 0, -1.1, 0); un(st, 'p0'); ok(!st.br[0], 'frappe trop tôt'); deux(st, 'p1'); ok(st.pl.p1.score === 0, 'pouet trop tôt'); });
test('étoile +3, pouet +2 avec recharge, un point toutes les 4 s, +10 au bout', () => {
  const st = sand(2), b = pose(st, 'p1', -6, 5); b.tt = 0; tick(st, 0.1); ok(b.score === 3, 'étoile ' + b.score); deux(st, 'p1'); ok(b.score === 5, 'pouet ' + b.score); deux(st, 'p1'); ok(b.score === 5, 'double pouet');
  st.et = [[1, 6, -5], [2, 6, -4], [3, 6, -3]]; pose(st, 'p1', -6, 0).c2 = 5; tick(st, 4); ok(b.score === 6, 'tenir ' + b.score); st.t = st.dur - 0.05; b.tt = 0; tick(st, 0.1); ok(st.ph === 'inter' && b.score === 16, 'survie ' + b.score); ok(st.pl.p0.score === 0, 'chercheur');
});
test('sans pouet, on finit par éternuer', () => { const st = sand(2); st.pl.p1.at = 0.2; const a = st.en; tick(st, 0.4); ok(st.ev.some((e) => e[0] > a && e[1] === 'atchoum'), 'pas d’atchoum'); ok(st.pl.p1.at > 15, 'compteur'); });
test('radar : annonce la chaleur, avec recharge', () => { const st = sand(2); pose(st, 'p1', 6, 5); pose(st, 'p0', -6, -5); deux(st, 'p0'); ok(st.pl.p0.rad[0] === 1 && st.pl.p0.rad[1] === 0, 'froid'); deux(st, 'p0'); ok(st.pl.p0.rad[0] === 1, 'sans recharge'); pose(st, 'p0', 6, 3.6); deux(st, 'p0'); ok(st.pl.p0.rad[1] === 3, 'brûlant'); });
test('secret : le chercheur ne reçoit ni l’identité, ni les cachés pendant la préparation', () => {
  let st = sand(3, 'cache'), s = J(g.snapshot(st, 'p0')); ok(!('c' in s) && !s.H.length, 'fuite en préparation'); s = J(g.snapshot(st, 'p1')); ok(s.c.length === 2 && s.H.length === 2 && !s.K.length, 'vue du caché');
  st = sand(3); s = J(g.snapshot(st, 'p0')); ok(!('c' in s) && s.H.length === 2 && !('_st' in s), 'fuite'); s.H.forEach((h) => ok(!/^p/.test(h[0]), 'identité')); ok(!JSON.stringify(s.ev).includes('"p1"'), 'journal');
  deux(st, 'p1'); s = J(g.snapshot(st, 'p0')); ok(!JSON.stringify(s.ev).includes('p1'), 'le pouet trahit le nom'); s = J(g.snapshot(st, 'p1')); g.voile(s); ok(!('c' in s) && s.me.at === 0, 'spectateur');
});
test('au bilan, tout le monde voit qui était quoi', () => { const st = sand(3); st.t = st.dur; tick(st, 0.1); const s = g.snapshot(st, 'p0'); ok(s.c.length === 2 && s.S.length === 3, 'bilan'); });
test('objets cassés : codage fidèle', () => { const L = Array.from({ length: 77 }, (_, i) => (i * 7) % 3 === 0 ? 1 : 0); ok(JSON.stringify(C.debits(C.bits(L), 77)) === JSON.stringify(L), 'codage'); });
test('collisions : jamais dans un mur, un meuble ou un objet', () => {
  for (const k of Object.keys(C.CARTES)) { const st = g.hostInit(pl(4), { carte: k }); tick(st, C.PRES_S + 0.1); for (let i = 0; i < 1500; i++) { if (i % 8 === 0) st.ids.forEach((p) => { const a = Math.random() * 7; mv(st, p, Math.sin(a), Math.cos(a)); }); g.hostTick(st, 0.05); if (st.ph !== 'cache' && st.ph !== 'run') break; st.ids.forEach((p) => { const b = st.pl[p]; ok(Math.abs(b.x) < st.P.W && Math.abs(b.z) < st.P.D, 'hors de la pièce'); st.P.blocs.forEach((q) => ok(!(Math.abs(b.x - q[0]) < q[2] - 0.05 && Math.abs(b.z - q[1]) < q[3] - 0.05), k + ' dans un meuble')); }); } }
});
test('départs : le dernier chercheur parti est remplacé, le dernier caché parti finit la manche', () => {
  let st = sand(3); g.hostLeave(st, 'p0'); ok(st.ids.filter((p) => st.pl[p].r).length === 1, 'pas de remplaçant'); ok(st.ph === 'run', 'phase'); st = sand(2 + 1); g.hostLeave(st, 'p1'); ok(st.ph === 'run', 'fini trop tôt'); st.pl.p2.r = 1; st = sand(3); st.pl.p1.r = 1; g.hostLeave(st, 'p2'); ok(st.ph === 'inter', 'manche sans caché');
  st = sand(2); g.hostLeave(st, 'p1'); const r = tick(st, 0.1); ok(r && r.ranks.p0 === 0, 'seul');
});
test('entrées invalides : aucun plantage, pas de vitesse trichée', () => { const st = sand(2); [null, {}, { t: 'mv', x: 'a', z: 1 }, { t: 'mv', x: 1e9, z: 0 }, { t: 'bt', id: 'x', d: 1 }, { t: 'bt', id: 'un', d: 0 }].forEach((m) => g.hostInput(st, 'p1', m)); g.hostInput(st, 'zz', { t: 'mv', x: 1, z: 0 }); ok(Math.hypot(st.pl.p1.ix, st.pl.p1.iz) <= 1.001, 'vitesse'); g.hostConn(st, 'p1', false); ok(st.pl.p1.ix === 0, 'coupure'); });
test('classement : score, puis trouvailles ; égalités partagées', () => { const st = sand(4); Object.assign(st.pl.p0, { score: 5, tr: 1 }); st.pl.p1.score = 9; Object.assign(st.pl.p2, { score: 5, tr: 2 }); Object.assign(st.pl.p3, { score: 5, tr: 1 }); const r = C.rangs(st); ok(r.p1 === 0 && r.p2 === 1 && r.p0 === 2 && r.p3 === 2, JSON.stringify(r)); });
test('2, 3, 4 et 8 joueurs : partie entière, messages sous 4 Ko', () => { [2, 3, 4, 8].forEach((n) => { const st = g.hostInit(pl(n), { duree: 'court' }); let r = null, mx = 0; for (let i = 0; i < 9000 && !r; i++) { r = g.hostTick(st, 0.05); if (i % 3 === 0) st.ids.forEach((p) => { const s = g.snapshot(st, p); if (i % 60 === 0) mx = Math.max(mx, JSON.stringify(s).length); const m = g.bot(s, p, 'normal'); if (m) g.hostInput(st, p, m); }); } ok(r && Object.keys(r.ranks).length === n, n + ' joueurs'); ok(mx < 4096, mx + ' octets'); ok(st.ids.some((p) => st.pl[p].score > 0), 'aucun point'); }); });
ok(!errors || !errors.length, 'erreurs : ' + JSON.stringify(errors));
console.log(N + ' vérifications, tout est vert.');
