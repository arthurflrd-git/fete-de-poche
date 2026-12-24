/* Braquage de Bonbons : ramassage, dépôt, vol, pièges, vigile, événements, dernière ligne droite, arènes, robustesse.
 *   node tests/jeux/bonbons.test.js */
'use strict';
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['bonbons']);
const g = Core.games.bonbons, C = ctx.BonbonsCore;
let N = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); console.error(new Error(m).stack); process.exit(1); } }
function test(name, f) { const t = Date.now(); f(); N++; console.log('  ✓ ' + name + (process.env.CHRONO ? ' ' + (Date.now() - t) + ' ms' : '')); }
const pl = (n) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const tick = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = g.hostTick(st, 0.05) || r; return r; };
const bt = (st, p, id, d) => g.hostInput(st, p, { t: 'bt', id, d: d === undefined ? 1 : d });
const mv = (st, p, x, z) => g.hostInput(st, p, { t: 'mv', x, z });
const saw = (st, k) => st.ev.filter((e) => e[1] === k);
// partie lancée, sans bonbons ni cadeaux ni événements : bac à sable (arène « rivière », grande zone libre devant les bases)
function sand(n, o) {
  const st = g.hostInit(pl(n), Object.assign({ arene: 'riviere', vigile: 'aucun', seed: 5 }, o)); tick(st, 4.05); tick(st, 3.05); ok(st.ph === 'run', 'phase ' + st.ph);
  st.L = []; st.U = []; st.nextS = st.nextU = st.nextE = 1e9; return st;
}
const give = (st, p, ks) => { ks.split('').forEach((c) => { const k = C.BYC[c]; st.pl[p].pile.push({ k, v: C.SWEETS[k].v, t: 0 }); }); C.weigh(st.pl[p]); };
const at = (st, p, x, z) => { const q = st.pl[p]; q.x = x; q.z = z; q.vx = q.vz = 0; };
// point libre : sur la ronde, à l'angle demandé (jamais d'obstacle), loin des bases
const free = (st, a) => [Math.sin(a) * st.A.rp, Math.cos(a) * st.A.rp];
const home = (st, p) => st.A.bases[st.pl[p].i];

test('déroulé : annonce, compte à rebours, 172 s de jeu, soit 3 minutes en tout', () => {
  const st = g.hostInit(pl(2), {}); let t = 0, r = null; ok(st.ph === 'ann', 'annonce'); while (!r && t < 400) { r = g.hostTick(st, 0.05); t += 0.05; } ok(Math.abs(t - 179) < 1.5, 'durée ' + t); ok(st.ph === 'end', 'fin'); ok(!tick(st, 1), 'résultat donné une seule fois');
});
test('ramassage automatique : chaque sorte, sa valeur, son poids, sa durée', () => {
  C.KINDS.forEach((k) => { const st = sand(2), [x, z] = free(st, 1); at(st, 'p0', x, z); C.addSweet(st, k, x + 0.3, z, k === 'coffre' ? { v: 9 } : {}); const d = C.SWEETS[k].p; if (d > 0.3) { tick(st, d - 0.15); ok(!st.pl.p0.pile.length, k + ' trop tôt'); } tick(st, 0.35); const p = st.pl.p0; ok(p.pile.length === 1 && p.pile[0].k === k && p.w === C.SWEETS[k].w, k + ' non ramassé'); ok(p.pile[0].v === (k === 'coffre' ? 9 : C.SWEETS[k].v), k + ' valeur'); });
});
test('la pile ralentit, jusqu’à 14 sucreries au maximum', () => {
  const run = (ks) => { const st = sand(2), [x, z] = free(st, 0.785); at(st, 'p0', x, z); give(st, 'p0', ks); mv(st, 'p0', -Math.cos(0.785), Math.sin(0.785)); tick(st, 0.5); return Math.hypot(st.pl.p0.vx, st.pl.p0.vz); };
  const a = run(''), b = run('bbbbbb'), c = run('bbbbbbbbbbbb'); ok(a > b * 1.25 && b > c * 1.15, [a, b, c].join(' ')); ok(run('G') < a * 0.75, 'sucette géante trop légère');
  const st = sand(2), [x, z] = free(st, 1); at(st, 'p0', x, z); give(st, 'p0', 'b'.repeat(14)); C.addSweet(st, 'bonbon', x, z); tick(st, 1); ok(st.pl.p0.pile.length === 14 && st.L.length === 1, 'pile pleine');
});
test('dépôt : une par une, valeur exacte, +1 chacune à partir de 6, seulement chez soi', () => {
  let st = sand(2), h = home(st, 'p0'); at(st, 'p0', h.x, h.z); give(st, 'p0', 'bsG'); tick(st, 0.2); ok(st.B[0].sc === 0, 'la géante prend son temps'); tick(st, 1.2); ok(st.B[0].sc === 13 && !st.pl.p0.pile.length, 'score ' + st.B[0].sc);
  st = sand(2); at(st, 'p0', h.x, h.z); give(st, 'p0', 'bbbbbb'); tick(st, 1.4); ok(st.B[0].sc === 12 && saw(st, 'belle').length === 1, 'belle pile ' + st.B[0].sc);
  st = sand(2); const [x, z] = free(st, 1.57); at(st, 'p0', x, z); give(st, 'p0', 'bbb'); tick(st, 1); ok(st.B[0].sc === 0 && st.pl.p0.pile.length === 3, 'dépôt hors base');
});
test('vol : jauge, alarme et voleur signalés, butin transporté, puis volet qui se ferme', () => {
  const st = sand(2), h = home(st, 'p1'), [x, z] = free(st, 0); at(st, 'p1', x, z); st.B[1].sc = 40; at(st, 'p0', h.x, h.z); tick(st, 0.4); let s = g.snapshot(st, 'p1'); ok(s.B[1][3] === 'p0', 'propriétaire non prévenu'); ok(st.B[1].sc === 40, 'trop tôt');
  tick(st, 0.7); ok(st.B[1].sc === 35 && st.pl.p0.pile[0].k === 'butin' && st.pl.p0.pile[0].v === 5, 'le premier se fait prendre 5'); tick(st, 3); ok(st.B[1].lock > 0 && saw(st, 'ferme').length === 1, 'verrouillée après 4 vols'); const sc = st.B[1].sc; tick(st, 2); ok(st.B[1].sc === sc, 'vol à travers le volet'); ok(sc + st.pl.p0.vol === 40, 'rien ne se perd');
  const h0 = home(st, 'p0'); at(st, 'p0', h0.x, h0.z); tick(st, 1.2); ok(st.B[0].sc === st.pl.p0.vol, 'butin déposé');
  const s2 = sand(2); s2.B[0].sc = 60; s2.B[1].sc = 30; at(s2, 'p0', h.x, h.z); at(s2, 'p1', x, z); tick(s2, 1.05); ok(s2.B[1].sc === 27, 'un second ne perd que 3'); const s3 = sand(2); at(s3, 'p0', h.x, h.z); tick(s3, 2); ok(!s3.pl.p0.pile.length && !s3.B[1].al, 'base vide');
});
test('deux voleurs en même temps dans la même base : aucun point créé ni perdu', () => { const st = sand(3), h = home(st, 'p2'), [x, z] = free(st, 0); at(st, 'p2', x, z); st.B[2].sc = 7; at(st, 'p0', h.x - 0.7, h.z); at(st, 'p1', h.x + 0.7, h.z); tick(st, 4); const v = st.pl.p0.vol + st.pl.p1.vol; ok(st.B[2].sc >= 0 && st.B[2].sc + v === 7, st.B[2].sc + ' + ' + v); });
test('foncer : fait gicler une partie de la pile, sonne, puis courte protection', () => {
  const st = sand(2), [x, z] = free(st, 1.2), a = st.pl.p0, b = st.pl.p1; at(st, 'p0', x, z); at(st, 'p1', x + Math.cos(1.2) * 1.6, z - Math.sin(1.2) * 1.6); give(st, 'p1', 'bbbbbbbbbb'); mv(st, 'p0', b.x - a.x, b.z - a.z); bt(st, 'p0', 'fonce'); tick(st, 0.25);
  ok(b.pile.length === 5 && b.stun > 0 && b.inv > 0, 'pile ' + b.pile.length); ok(st.L.length + a.pile.length === 5, 'au sol ' + st.L.length); ok(a.cd > 0, 'recharge'); const v = a.cd; bt(st, 'p0', 'fonce'); tick(st, 0.05); ok(a.cd < v, 'pas de double ruée'); a.cd = 0; a.vx = a.vz = 0; at(st, 'p0', b.x - 0.95, b.z); mv(st, 'p0', 1, 0); bt(st, 'p0', 'fonce'); tick(st, 0.1); ok(saw(st, 'tampon').length === 1, 'protégé un instant');
});
test('deux ruées face à face : chacun recule, une sucrerie tombe', () => { const st = sand(2), [x, z] = free(st, 0); at(st, 'p0', x - 1.1, z + 0.4); at(st, 'p1', x + 1.1, z + 0.4); give(st, 'p0', 'bbb'); give(st, 'p1', 'bbb'); mv(st, 'p0', 1, 0); mv(st, 'p1', -1, 0); bt(st, 'p0', 'fonce'); bt(st, 'p1', 'fonce'); tick(st, 0.15); ok(saw(st, 'front').length === 1 && st.pl.p0.pile.length === 2 && st.pl.p1.pile.length === 2, 'choc ' + st.pl.p0.pile.length); });
test('effets : chocolat qui fond, piquant qui explose, gomme qui colle, ourson qui fuit', () => {
  let st = sand(2), [x, z] = free(st, 1); at(st, 'p0', x, z); give(st, 'p0', 'c'); tick(st, 3.6); ok(st.pl.p0.pile[0].v === 3, 'fond'); tick(st, 14); ok(st.pl.p0.pile[0].v === 1, 'jamais sous 1');
  st = sand(2); at(st, 'p0', x, z); give(st, 'p0', 'bbbp'); tick(st, 8.8); ok(!saw(st, 'boum').length && g.snapshot(st).P[0][11] > 0.9, 'prévenu'); tick(st, 0.4); ok(saw(st, 'boum').length === 1 && st.pl.p0.pile.length === 1, 'explose');
  st = sand(2); at(st, 'p0', x, z); give(st, 'p0', 'gbbg'); C.scatter(st, 'p0', 99); ok(st.pl.p0.pile.length === 2 && st.pl.p0.pile.every((s) => s.k === 'gomme'), 'les gommes restent');
  st = sand(2); at(st, 'p0', x, z); C.addSweet(st, 'ourson', x + 1.8, z); const o = st.L[0], d0 = 1.8; tick(st, 0.4); ok(Math.hypot(o.x - x, o.z - z) > d0 + 0.3, 'fuit');
});
test('6 objets : chacun fait ce qu’il annonce', () => {
  const base = (k) => { const st = sand(2), [x, z] = free(st, 1.57); at(st, 'p0', x, z); at(st, 'p1', ...free(st, 4.71)); st.pl.p0.a = 1.57; st.pl.p0.it = k; bt(st, 'p0', 'objet'); tick(st, 0.05); ok(!st.pl.p0.it && saw(st, 'util').length === 1, k + ' non utilisé'); return st; };
  let st = base('gum'), t = st.TR[0]; tick(st, 0.6); at(st, 'p0', t.x, t.z); tick(st, 0.1); ok(!st.pl.p0.gum, 'son propre piège'); at(st, 'p0', ...free(st, 0)); at(st, 'p1', t.x, t.z); tick(st, 0.05); ok(st.pl.p1.gum > 1, 'collé'); mv(st, 'p1', 1, 0); tick(st, 0.4); ok(Math.hypot(st.pl.p1.vx, st.pl.p1.vz) < 1.2, 'presque arrêté');
  st = base('boite'); t = st.TR[0]; tick(st, 0.6); at(st, 'p0', ...free(st, 0)); give(st, 'p1', 'bbbb'); at(st, 'p1', t.x, t.z); tick(st, 0.05); ok(st.pl.p1.fly && st.pl.p1.pile.length === 2 && !st.TR.length, 'boîte'); tick(st, 1); const q = { x: st.pl.p1.x, z: st.pl.p1.z, vx: 0, vz: 0 }; ok(!st.pl.p1.fly && !C.solid(st.A, q, C.PR - 0.03, 0), 'atterrit au propre');
  st = base('leurre'); ok(st.L.length === 1 && st.L[0].lure === 'p0', 'leurre posé'); at(st, 'p0', ...free(st, 0)); give(st, 'p1', 'bbbb'); at(st, 'p1', st.L[0].x, st.L[0].z); tick(st, 1.1); ok(saw(st, 'leurre').length === 1 && st.pl.p1.pile.length < 4, 'explose');
  st = base('aimant'); C.addSweet(st, 'bonbon', st.pl.p0.x, st.pl.p0.z - 3); tick(st, 1.2); ok(st.pl.p0.pile.length === 1, 'attire'); st = base('turbo'); mv(st, 'p0', 0, 1); tick(st, 0.4); ok(Math.hypot(st.pl.p0.vx, st.pl.p0.vz) > 7, 'plus vite');
  st = base('cadenas'); st.B[0].sc = 20; const h = home(st, 'p0'); at(st, 'p1', h.x + 0.8, h.z); tick(st, 0.1); ok(saw(st, 'zap').length === 1 && st.pl.p1.stun > 0 && st.B[0].sc === 20, 'repousse');
});
test('faux bonbon : secret pour les autres, marqué chez son propriétaire', () => { const st = sand(2); st.pl.p0.it = 'leurre'; bt(st, 'p0', 'objet'); tick(st, 0.05); const a = g.snapshot(st, 'p0').L[0], b = g.snapshot(st, 'p1').L[0]; ok(a[5] === 1, 'non marqué'); ok(b.length <= 5 && !b[5] && JSON.stringify(g.snapshot(st, 'p1').L).indexOf('p0') < 0, 'fuite'); ok(!g.snapshot(st, 'p1').ev.some((e) => e.indexOf('leurre') >= 0) && g.snapshot(st, 'p0').ev.some((e) => e.indexOf('leurre') >= 0), 'pose annoncée aux autres'); const n = st.L.length; tick(st, 1); ok(st.L.length === n, 'on ne ramasse pas le sien'); });
test('cadeau : un seul le prend ; mains vides : le bouton ne fait rien', () => { const st = sand(2), [x, z] = free(st, 0); at(st, 'p0', x - 0.5, z + 0.3); at(st, 'p1', x + 0.5, z + 0.3); st.U.push({ id: 9, x, z: z + 0.3, k: 'turbo', t: 9 }); tick(st, 0.05); ok((st.pl.p0.it ? 1 : 0) + (st.pl.p1.it ? 1 : 0) === 1 && !st.U.length, 'partagé'); const q = st.pl.p0.it ? 'p1' : 'p0'; bt(st, q, 'objet'); tick(st, 0.05); ok(!saw(st, 'util').length, 'sans objet'); });
test('vigile : repère, prévient, confisque ; ignore les petites piles ; se fait semer à la base ; se fait sonner', () => {
  const mk = (n) => { const st = sand(2, { vigile: 'random' }), v = st.V[0], a = 1.57; ok(st.V.length === 1, 'un vigile'); v.x = Math.sin(a) * st.A.rp; v.z = Math.cos(a) * st.A.rp; v.dir = 1; v.a = a + 1.57; at(st, 'p1', ...free(st, 4.71)); at(st, 'p0', ...free(st, a + 0.4)); give(st, 'p0', 'b'.repeat(n)); return st; };
  let st = mk(8); tick(st, 0.1); ok(st.V[0].m === 'alerte' && saw(st, 'repere').length === 1, 'repéré ' + st.V[0].m); tick(st, 3); ok(saw(st, 'arrete').length === 1 && st.pl.p0.pile.length <= 4, 'confisqué'); st = mk(2); tick(st, 1); ok(st.V[0].m === 'ronde', 'petite pile');
  st = mk(8); tick(st, 0.1); const h = home(st, 'p0'); at(st, 'p0', h.x, h.z); tick(st, 1); ok(st.V[0].m === 'ronde' && saw(st, 'seme').length === 1, 'semé'); st = mk(0); const v = st.V[0], p = st.pl.p0; mv(st, 'p0', v.x - p.x, v.z - p.z); bt(st, 'p0', 'fonce'); tick(st, 0.35); ok(v.m === 'ko', 'sonné ' + v.m); tick(st, 3.4); ok(v.m === 'ronde', 'repart');
  ok(g.hostInit(pl(8), {}).V.length === 2 && g.hostInit(pl(2), { vigile: 'double' }).V.length === 2 && !g.hostInit(pl(8), { vigile: 'aucun' }).V.length, 'option');
});
test('événements : pluie, coffre et train, annoncés 3 s avant, dans chaque arène', () => {
  C.ARENE_IDS.forEach((arene) => [2, 5, 8].forEach((n) => {
    let st = sand(n, { arene }); C.startEvent(st, 'pluie'); tick(st, 2.9); ok(!st.L.length, 'trop tôt'); tick(st, 3); ok(st.L.length + st.ids.reduce((a, q) => a + st.pl[q].pile.length, 0) >= 5, 'pluie'); tick(st, 5); ok(!st.E, 'pluie finie');
    st = sand(n, { arene }); C.startEvent(st, 'coffre'); const E = st.E; tick(st, 3.1); at(st, 'p0', E.x + 1.4, E.z); for (let i = 0; i < 400 && st.E; i++) { const p = st.pl.p0, d = Math.hypot(p.x - E.x, p.z - E.z); mv(st, 'p0', d > 1.5 ? E.x - p.x : 0, d > 1.5 ? E.z - p.z : 0); g.hostTick(st, 0.05); } ok(saw(st, 'ouvert').length === 1 && !st.E, arene + ' : coffre fermé'); ok(st.L.some((s) => s.k === 'coffre') || st.pl.p0.pile.some((s) => s.k === 'coffre'), 'gros lot');
    st = sand(n, { arene }); C.startEvent(st, 'train'); let hit = false; tick(st, 2.9); at(st, 'p0', ...C.trainPos(st.A, Object.assign({}, st.E, { t: 0.6 }), 0).slice(0, 2)); give(st, 'p0', 'bbbbbb'); for (let i = 0; i < 40; i++) { g.hostTick(st, 0.05); hit = hit || saw(st, 'tchou').length > 0; } ok(hit && st.pl.p0.pile.length < 6, arene + ' : train sans effet'); ok(st.L.length > 0, 'sème'); tick(st, 12); ok(!st.E, 'train parti');
  }));
  const st = g.hostInit(pl(4), { vigile: 'aucun' }), seen = new Set(); for (let i = 0; i < 3500; i++) { g.hostTick(st, 0.05); st.ev.forEach((e) => { if (e[1] === 'event') seen.add(e[2]); }); } ok(seen.size === 3, 'les trois passent dans une partie');
});
test('30 dernières secondes : annoncées, dépôts doublés', () => { const st = sand(2), h = home(st, 'p0'); st.t = C.RUN_S - C.RUSH - 0.1; at(st, 'p0', h.x, h.z); tick(st, 0.2); ok(st.rush && saw(st, 'rush').length === 1 && g.snapshot(st).rush === 1, 'annonce'); give(st, 'p0', 'sss'); tick(st, 0.8); ok(st.B[0].sc === 12, 'doublé ' + st.B[0].sc); give(st, 'p0', 'bbbbbb'); tick(st, 1.4); ok(st.B[0].sc === 36, 'belle pile doublée ' + st.B[0].sc); });
test('classement : exact, ex æquo au même rang', () => { const st = sand(4); [10, 25, 10, 3].forEach((v, i) => { st.B[i].sc = v; at(st, 'p' + i, ...free(st, i)); }); st.t = C.RUN_S - 0.04; const r = tick(st, 0.1); ok(r && r.ranks.p1 === 0 && r.ranks.p0 === 1 && r.ranks.p2 === 1 && r.ranks.p3 === 3, JSON.stringify(r)); ok(g.snapshot(st).fin[0][0] === 'p1', 'tableau'); });
test('4 arènes de 2 à 8 joueurs : bases équitables, libres, toutes accessibles', () => {
  C.ARENE_IDS.forEach((k) => { for (let n = 2; n <= 8; n++) { const A = C.arena(k, n), D = [];
    A.bases.forEach((b, i) => { const p = { x: b.x, z: b.z, vx: 0, vz: 0 }; ok(!C.solid(A, p, C.PR, 0), k + n + ' : base encombrée'); ok(Math.abs(Math.hypot(b.x, b.z) - Math.hypot(A.bases[0].x, A.bases[0].z)) < 1e-6, 'distance'); A.bases.forEach((c, j) => { if (j !== i) { const w = C.walk(A, b.x, b.z, c.x, c.z); ok(w < 60, k + n + ' : base ' + i + ' coupée de ' + j); ok(Math.hypot(b.x - c.x, b.z - c.z) > 2 * C.BASE_R + 0.5, k + n + ' : bases collées'); } });
      // même décor vu de chaque base : on tourne l'arène et on compare la place libre
      let free = ''; for (let r = 1; r < 14; r++) for (let a = 0; a < 48; a++) { const an = b.a + a / 48 * 6.2831853, q = { x: Math.sin(an) * r * A.R / 14, z: Math.cos(an) * r * A.R / 14, vx: 0, vz: 0 }; free += C.solid(A, q, 0.3, 0) ? '1' : '0'; } D.push(free); });
    D.forEach((f) => { let d = 0; for (let i = 0; i < f.length; i++) if (f[i] !== D[0][i]) d++; ok(d <= 6, k + n + ' : arène inégale (' + d + ')'); }); } });
});
test('particularités : tapis qui emporte, rivière qui freine sauf sur les ponts, tremplins qui atterrissent au propre', () => {
  let st = sand(2, { arene: 'fabrique' }), p = st.pl.p0; at(st, 'p0', 0, 3.2); tick(st, 0.5); ok(p.x > 0.6, 'tapis ' + p.x); C.addSweet(st, 'bonbon', 0, -3.2); const b = st.L[0]; tick(st, 0.5); ok(b.x < -0.6, 'bonbons aussi');
  st = sand(4); const V = st.A.river, r = (V.r0 + V.r1) / 2; ok(C.inRiver(st.A, 0, r), 'dans l’eau'); ok(!C.inRiver(st.A, Math.sin(V.br[0]) * r, Math.cos(V.br[0]) * r), 'pont'); at(st, 'p0', 0, r); mv(st, 'p0', 1, 0); tick(st, 0.3); ok(st.pl.p0.vx < 4, 'freine');
  for (let n = 2; n <= 8; n++) { const A = C.arena('gelee', n); ok(A.pads.length === (n < 4 ? n * 3 : n < 7 ? n * 2 : n), 'tremplins'); A.pads.forEach((q) => { const e = { x: q.tx, z: q.tz, vx: 0, vz: 0 }; ok(!C.solid(A, e, C.PR - 0.05, 0), n + ' : atterrissage dans un mur'); A.pads.forEach((o) => ok(Math.hypot(o.x - q.tx, o.z - q.tz) > 0.72, n + ' : rebond sans fin')); }); }
  st = sand(4, { arene: 'gelee' }); const q = st.A.pads[0]; at(st, 'p0', q.x, q.z); tick(st, 0.05); ok(st.pl.p0.fly, 'saute'); tick(st, 1); ok(!st.pl.p0.fly && Math.hypot(st.pl.p0.x - q.tx, st.pl.p0.z - q.tz) < 1.2, 'arrive');
});
test('messages invalides, en double, hors phase : ignorés', () => {
  const st = sand(2), p = st.pl.p0; [null, 5, 'x', {}, { t: 'mv' }, { t: 'mv', x: 'a', z: NaN }, { t: 'mv', x: Infinity, z: 1 }, { t: 'bt' }, { t: 'bt', id: 'zz', d: 1 }, { t: 'bt', id: 'fonce', d: 'x' }].forEach((m) => g.hostInput(st, 'p0', m)); g.hostInput(st, 'inconnu', { t: 'mv', x: 1, z: 0 }); tick(st, 0.2); ok(isFinite(p.x + p.z) && !saw(st, 'fonce').length, 'état abîmé'); mv(st, 'p0', 900, 0); ok(p.ix === 1, 'norme bornée');
  const s2 = g.hostInit(pl(2), {}); bt(s2, 'p0', 'fonce'); ok(!s2.pl.p0.want, 'pendant l’annonce'); const x = s2.pl.p0.x; mv(s2, 'p0', 1, 0); tick(s2, 3); ok(s2.pl.p0.x === x, 'bouge trop tôt'); bt(st, 'p0', 'fonce'); bt(st, 'p0', 'fonce'); tick(st, 0.05); ok(saw(st, 'fonce').length === 1, 'double appui');
});
test('départ : pile rendue, base fermée, dernier restant gagne ; coupure puis retour', () => {
  const st = sand(3), h = home(st, 'p1'); give(st, 'p1', 'bbg'); st.B[1].sc = 30; at(st, 'p1', ...free(st, 2)); g.hostLeave(st, 'p1'); ok(st.L.length === 3 && !st.pl.p1, 'pile au sol'); g.hostInput(st, 'p1', { t: 'mv', x: 1, z: 0 }); at(st, 'p0', h.x, h.z); tick(st, 2); ok(st.B[1].sc === 30, 'on ne vole pas un absent'); ok(g.snapshot(st).B[1][0] === '', 'base masquée');
  mv(st, 'p0', 1, 0); g.hostConn(st, 'p0', false); ok(st.pl.p0.ix === 0, 'arrêté'); g.hostConn(st, 'p0', true); mv(st, 'p0', 0, 1); ok(st.pl.p0.iz === 1, 'revenu'); g.hostLeave(st, 'p1'); g.hostLeave(st, 'p0'); const r = tick(st, 0.1); ok(r && r.ranks.p2 === 0 && r.ranks.p1 > 0, 'fin ' + JSON.stringify(r));
});
test('options : hasard en premier, arène imposée', () => { g.options.forEach((o) => ok(o.choices[0][0] === 'random', 'hasard')); C.ARENE_IDS.forEach((a) => ok(g.hostInit(pl(3), { arene: a }).ar === a, a)); });
test('parties complètes de robots dans chaque arène à 2, 3, 4 et 8 : durée, scores, retournements, snapshot', () => {
  let mx = 0, k = 0, lead = 0, games = 0; const D = {};
  C.ARENE_IDS.forEach((arene, i) => [2, 3, 4, 8].forEach((n) => { const st = g.hostInit(pl(n), { arene }); let r = null, t = 0, top = ''; while (!r && t < 400) { for (let j = 0; j < n; j++) { const s = g.snapshot(st, 'p' + j), m = g.bot(s, 'p' + j, ['facile', 'normal', 'fort'][(i + j) % 3]); if (m) g.hostInput(st, 'p' + j, m); } if (k++ % 7 === 0) mx = Math.max(mx, JSON.stringify(g.snapshot(st, 'p0')).length); r = g.hostTick(st, 0.05); t += 0.05; Object.values(st.pl).forEach((p) => ok(isFinite(p.x + p.z + p.vx) && Math.hypot(p.x, p.z) < st.A.R + 0.1, 'position')); const b = st.B.slice().sort((u, v) => v.sc - u.sc)[0]; if (b.sc && b.pid !== top) { top = b.pid; lead++; } }
    ok(r && Object.keys(r.ranks).length === n, arene + n + ' : pas finie'); ok(t > 175 && t < 183, 'durée ' + t); st.B.forEach((b) => ok(b.sc > 15 && Number.isInteger(b.sc), arene + n + ' : score ' + b.sc)); D[n] = Math.round(t); games++; }));
  ok(mx < 4000, 'snapshot ' + mx); ok(lead / games > 2, 'trop peu de retournements'); console.log('      durées ' + JSON.stringify(D) + ' s, snapshot max ' + mx + ' o, ' + (lead / games).toFixed(1) + ' changements de tête par partie');
});
test('dans le cœur : exclusion et coupure réseau en pleine partie', () => { simulate(Core, errors, { n: 4, start: { mode: 'single', gid: 'bonbons' }, kickAt: 60, offAt: 20, backAt: 45 }); });
ok(!errors.length, 'erreurs console : ' + errors[0]);
console.log(N + ' vérifications bonbons');
