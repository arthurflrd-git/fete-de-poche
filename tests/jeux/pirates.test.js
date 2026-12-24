/* Pirates ! : ports, navigation, canons automatiques, éperon, naufrage, livraison, galion, tourbillon, courants, kraken, bonus, réseau, robustesse.
 *   node tests/jeux/pirates.test.js */
'use strict';
const { makeContext } = require('../run.js');
const { Core, errors, ctx } = makeContext(['pirates']);
const g = Core.games.pirates, C = ctx.PiratesCore, J = (x) => JSON.parse(JSON.stringify(x));
let N = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); console.error(new Error(m).stack); process.exit(1); } }
function test(name, f) { f(); N++; console.log('  ✓ ' + name); }
const pl = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const tick = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = g.hostTick(st, 0.05) || r; return r; };
const mv = (st, p, x, z) => g.hostInput(st, p, { t: 'mv', x, z }), act = (st, p) => g.hostInput(st, p, { t: 'bt', id: 'act', d: 1 });
const pose = (st, p, x, z, a) => Object.assign(st.pl[p], { x, z, a: a || 0, v: 0, kx: 0, kz: 0, ix: 0, iz: 0, on: 1, pr: 0, inv: 0, ep: 0, cd: 0, sau: 0, tire: [9, 9] });
const H = Math.hypot;
// mer lancée sans rien dessus : ni trésor, ni bonus, ni galion ; joueurs éloignés les uns des autres
function sand(n, mer, garde) {
  const st = g.hostInit(pl(n), { mer: mer || 'archipel' }); tick(st, C.PRES_S + 0.05); ok(st.ph === 'run', 'phase ' + st.ph);
  Object.assign(st, { tr: [], bon: [], sa: [], nb: 1e9, ns: 1e9, nt: 1e9, ng: 9 }); if (!garde) st.M = Object.assign({}, st.M, { o: [], tour: null, flux: null, tent: false });
  st.ids.forEach((p, i) => pose(st, p, -6 + i * 4, i % 2 ? 5 : -5)); return st;
}

test('ports : un par joueur, bien espacés, sans obstacle, de 2 à 8 joueurs, sur toutes les mers', () => {
  for (const id of Object.keys(C.CARTES)) for (let n = 2; n <= 8; n++) {
    const st = g.hostInit(pl(n), { mer: id }), t = st.M; ok(t.p.length === n && new Set(st.ids.map((p) => st.pl[p].port)).size === n, 'ports partagés');
    t.p.forEach((q, i) => { ok(H(q[0] / t.X, q[1] / t.Z) < 0.95, 'port hors de l’eau'); t.o.forEach((o) => ok(H(q[0] - o[0], q[1] - o[1]) > o[2] + C.PORT_R + 0.5, id + n + ' : port bouché')); t.p.forEach((r, j) => ok(i === j || H(q[0] - r[0], q[1] - r[1]) > C.PORT_R * 2 + 1.5, id + n + ' : ports trop proches')); });
    ok(st.tr.length >= 4 && st.tr.every((o) => t.o.every((q) => H(o.x - q[0], o.z - q[1]) > q[2])), 'trésor dans un rocher');
  }
});
test('naviguer : le bateau va où on pousse le joystick, même en partant dos à la direction', () => {
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const a of [0, 1.6, 3.1]) { const st = sand(2), b = pose(st, 'p0', 0, 0, a); mv(st, 'p0', x, z); tick(st, 1.6); ok(b.x * x + b.z * z > 2.5, 'sens ' + [x, z, a, b.x, b.z]); ok(Math.abs(C.wrap(b.a - Math.atan2(x, z))) < 0.05, 'cap'); }
});
test('les bords et les rochers arrêtent sans bloquer', () => {
  const st = sand(2, 'archipel', true), t = st.M; for (let i = 0; i < 24; i++) { const b = pose(st, 'p0', 0, 0, 0), a = i / 24 * 6.283; mv(st, 'p0', Math.sin(a), Math.cos(a)); tick(st, 4); ok(H(b.x / t.X, b.z / t.Z) < 1 && t.o.every((q) => H(b.x - q[0], b.z - q[1]) > q[2]), 'sorti ' + a); }
});
test('canons : tirent tout seuls sur le côté, jamais devant ni derrière, ni trop loin', () => {
  const essai = (x, z) => { const st = sand(2), b = pose(st, 'p0', 0, 0, 0); b.tire = [0, 0]; pose(st, 'p1', x, z); tick(st, 0.1); return st.sa.filter((s) => s.p === 'p0').length; };
  ok(essai(3, 0) === 1 && essai(-3, 0) === 1, 'muets sur le côté'); ok(!essai(0, 3) && !essai(0, -3), 'tirent dans l’axe'); ok(!essai(C.PORTEE + 1, 0), 'tirent trop loin');
});
test('canons : les deux bords se rechargent séparément', () => { const st = sand(3), b = pose(st, 'p0', 0, 0, 0); b.tire = [0, 0]; pose(st, 'p1', 3, 0); pose(st, 'p2', -3, 0); tick(st, 0.05); ok(st.sa.length === 2, 'salves ' + st.sa.length); ok(b.tire[0] > 2 && b.tire[1] > 2, 'pas de recharge'); });
test('trois impacts coulent, le butin flotte avec une prise en plus, les points marqués restent, retour au port 2 s plus tard', () => {
  const st = sand(2), b = pose(st, 'p1', 0, 0); b.sac = [1, 3]; b.score = 7; st.pl.p0.score = 7; for (let i = 0; i < 3; i++) { b.inv = 0; C.coup(st, b, 'p0'); }
  ok(!b.on && st.pl.p0.coules === 1, 'pas coulé'); ok(J(st.tr.map((o) => o.v).sort()) + '' === '1,1,3', 'butin ' + st.tr.map((o) => o.v)); ok(b.score === 7, 'points perdus'); tick(st, C.MORT_S + 0.1); const q = st.M.p[b.port]; ok(b.on && b.pv === C.PV && H(b.x - q[0], b.z - q[1]) < 0.5, 'pas revenu');
});
test('un même impact ne compte pas deux fois, et on est à l’abri dans son port', () => {
  const st = sand(2), b = pose(st, 'p1', 0, 0); C.coup(st, b, 'p0'); C.coup(st, b, 'p0'); ok(b.pv === C.PV - 1, 'double'); const q = st.M.p[b.port]; pose(st, 'p1', q[0], q[1]); C.coup(st, b, 'p0'); ok(b.pv === C.PV - 1, 'touché au port');
});
test('livrer : les trésors rapportés à son port marquent, pas chez le voisin ; doublés à la fin', () => {
  let st = sand(2), b = st.pl.p0, q = st.M.p[st.pl.p1.port], m = st.M.p[b.port]; b.sac = [1, 3]; pose(st, 'p0', q[0], q[1]); tick(st, 0.1); ok(b.score === 0 && b.sac.length === 2, 'livré ailleurs'); pose(st, 'p0', m[0], m[1]); tick(st, 0.1); ok(b.score === 4 && !b.sac.length, 'score ' + b.score);
  b.sac = [3]; pose(st, 'p0', 0, 0); st.t = C.RUN_S - C.FINAL_S + 1; pose(st, 'p0', m[0], m[1]); tick(st, 0.1); ok(b.score === 10, 'pas doublé ' + b.score);
});
test('repêcher : cale limitée, et plus on est chargé plus on est lent', () => {
  const st = sand(2), b = pose(st, 'p0', 0, 0), v0 = C.vitesse(b); for (let i = 0; i < 6; i++) C.tresor(st, 0.2, 0, 1).t = 1; tick(st, 0.1); ok(b.sac.length === C.SAC && st.tr.length === 6 - C.SAC, 'cale ' + b.sac.length); ok(C.vitesse(b) < v0 * 0.8 && C.vitesse(b) > v0 * 0.6, 'poids');
});
test('éperon : perce, fait tomber le meilleur trésor, puis se recharge', () => {
  const st = sand(2), a = pose(st, 'p0', 0, 0, 0), b = pose(st, 'p1', 0, 3, 1.57); b.sac = [1, 3]; act(st, 'p0'); tick(st, 0.4); ok(b.pv === C.PV - 1, 'coque ' + b.pv); ok(b.sac + '' === '1' && st.tr.some((o) => o.v === 3), 'trésor gardé'); ok(a.cd > 3, 'recharge'); const v = a.ep; act(st, 'p0'); ok(a.ep === v, 'deux de suite');
});
test('port : la coque se répare', () => { const st = sand(2), b = st.pl.p0, q = st.M.p[b.port]; pose(st, 'p0', q[0], q[1]); b.pv = 1; tick(st, 1.2); ok(b.pv === C.PV, 'coque ' + b.pv); });
test('galion : traverse la mer, perd un trésor par impact, puis coule', () => {
  const st = sand(2); st.ng = 0; st.t = C.GALION[0]; tick(st, 0.1); ok(st.gal, 'absent'); st.gal.x = 0; pose(st, 'p0', 0, st.gal.z + 3.5, 1.57); pose(st, 'p1', 0, st.gal.z + 9); let n = 0; for (let i = 0; i < 40 && st.gal; i++) { st.pl.p0.tire = [0, 0]; st.pl.p0.x = st.gal.x; tick(st, 0.45); n++; } ok(!st.gal && st.tr.reduce((a, o) => a + o.v, 0) + st.pl.p0.sac.reduce((a, v) => a + v, 0) >= C.GAL_PV + 2, 'butin ' + n + ' ' + st.tr.length);
  const s2 = sand(2); s2.ng = 0; s2.t = C.GALION[0]; tick(s2, 25); ok(!s2.gal, 'ne part jamais');
});
test('tourbillon : aspire au centre puis recrache sans dégât, et on peut en sortir à la voile', () => {
  let st = sand(2, 'tourbillon', true), b = pose(st, 'p0', 2, 0); tick(st, 6); ok(st.ev.length && b.pv === C.PV && H(b.x, b.z) > 1.4, 'coincé ' + H(b.x, b.z)); st = sand(2, 'tourbillon', true); b = pose(st, 'p0', 2.4, 0, 1.57); mv(st, 'p0', 1, 0); tick(st, 2); ok(H(b.x, b.z) > 4, 'impossible de sortir ' + H(b.x, b.z));
});
test('courants : emportent un bateau arrêté', () => { const st = sand(2, 'courants', true), t = st.M, b = pose(st, 'p0', t.X * 0.6, 0); tick(st, 1.5); ok(H(b.x - t.X * 0.6, b.z) > 2, 'immobile'); });
test('kraken : le cercle prévient avant de frapper, et on peut l’esquiver', () => {
  const st = sand(2, 'kraken', true), b = pose(st, 'p0', 0, 1.5), a = pose(st, 'p1', 6, 5); st.te = [{ id: 1, x: 0, z: 1.5, t: 0 }]; tick(st, 1.2); ok(b.pv === C.PV, 'sans prévenir'); tick(st, 0.4); ok(b.pv === C.PV - 1 && a.pv === C.PV, 'frappe');
});
test('bonus : vent, double canon, coque blindée', () => {
  const st = sand(2), b = pose(st, 'p0', 0, 0), v = C.vitesse(b); C.bonus(b, 'vent'); ok(C.vitesse(b) > v * 1.2, 'vent'); C.bonus(b, 'coque'); C.coup(st, b, 'p1'); b.inv = 0; C.coup(st, b, 'p1'); ok(b.pv === C.PV && !b.pw, 'blindage'); b.inv = 0; C.coup(st, b, 'p1'); ok(b.pv === C.PV - 1, 'blindage éternel'); st.bon = [[9, 0, 0, 'canons']]; tick(st, 0.1); ok(b.pw === 'canons' && !st.bon.length, 'ramassage');
});
test('prime : le premier seul en tête vaut un trésor en or', () => { const st = sand(3), b = st.pl.p1; b.score = 9; st.pl.p0.score = 4; ok(C.prime(st) === 'p1', 'prime'); b.pv = 1; C.coup(st, b, 'p0'); ok(st.tr.some((o) => o.v === 3), 'pas d’or'); st.pl.p0.score = 9; ok(C.prime(st) === '', 'égalité'); });
test('départ d’un joueur : son butin flotte ; seul en mer, la partie se termine', () => { const st = sand(3); st.pl.p1.sac = [1, 1]; g.hostLeave(st, 'p1'); ok(st.tr.length === 2, 'butin perdu'); tick(st, 0.5); ok(J(g.snapshot(st, 'p0')).P.length === 2, 'fantôme'); g.hostLeave(st, 'p2'); ok(tick(st, 0.1).ranks.p0 === 0, 'pas fini'); });
test('égalité : même score et mêmes bateaux coulés = même rang', () => { const st = sand(3); st.pl.p0.score = st.pl.p1.score = 9; const r = C.rangs(st); ok(r.p0 === 0 && r.p1 === 0 && r.p2 === 2, JSON.stringify(r)); });
test('messages farfelus : sans effet', () => { const st = sand(2), a = st.pl.p0, q = [a.x, a.z] + ''; [null, {}, { t: 'mv', x: 'a', z: NaN }, { t: 'mv', x: Infinity, z: 0 }, { t: 'bt', id: 'act', d: 0 }, { t: 'bt', id: 'zzz', d: 1 }].forEach((m) => g.hostInput(st, 'p0', m)); g.hostInput(st, 'inconnu', { t: 'bt', id: 'act', d: 1 }); mv(st, 'p1', 50, 50); ok(H(st.pl.p1.ix, st.pl.p1.iz) < 1.001, 'triche de vitesse'); tick(st, 0.2); ok([a.x, a.z] + '' === q, 'a bougé'); });
test('parties entières de robots : 2 à 8 joueurs, message léger, tout le monde marque', () => {
  let gros = 0; for (const id of Object.keys(C.CARTES)) for (const n of [2, 5, 8]) {
    const st = g.hostInit(pl(n), { mer: id, manches: '1' }); let r = null, t = 0;
    while (!r && t < 200) { const s = g.snapshot(st, 'p0'); if (Math.round(t * 20) % 20 === 0) gros = Math.max(gros, JSON.stringify(s).length); st.ids.forEach((p) => { const m = g.bot(s, p, 'normal'); if (m) g.hostInput(st, p, m); const b = st.pl[p]; ok(isFinite(b.x + b.z + b.a), 'position perdue'); }); r = g.hostTick(st, 0.05); t += 0.05; }
    ok(r && Object.keys(r.ranks).length === n, 'pas de résultat'); ok(st.ids.reduce((a, p) => a + st.pl[p].score, 0) > n * 8, id + n + ' : personne ne livre');
  }
  ok(gros < 2500, 'message de ' + gros + ' octets');
});
ok(!errors.length, errors.join('\n'));
console.log('Pirates ! : ' + N + ' vérifications réussies');
