#!/usr/bin/env node
/* Cuisine Panique : tests des règles. node tests/jeux/cuisine.test.js */
'use strict';
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['cuisine']);
const K = ctx.CuisineCore, G = Core.games.cuisine;
let n = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); throw new Error('échec : ' + m); } }
function test(name, f) { const d = f(); ok(errors.length === 0, 'erreurs : ' + errors.slice(0, 2).join(' | ')); n++; console.log('  ✓ ' + name + (d ? ' (' + d + ')' : '')); }
const P = (k) => Array.from({ length: k }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const mk = (map, k, df) => { const s = K.hostInit(P(k), { cuisine: map, difficulte: df }); s.nextE = 1e9; s.nextV = 1e9; return s; };
const go = (s, sec) => { let r = null; for (let t = 0; t < sec - 1e-9; t += 0.05) r = K.hostTick(s, 0.05) || r; return r; };
const run = (map, k, df) => { const s = mk(map, k, df); go(s, 3.3); ok(s.ph === 'run', 'départ'); return s; };
const find = (s, t) => s.L.sta.findIndex((x, i) => x.t === t);
const bin = (s, k) => s.L.sta.findIndex((x) => x.k === k);
// place un joueur face à un poste
function face(s, pid, i) { const p = s.pl[pid], c = s.nav.acc[i][0], f = s.nav.fl[c], S = s.L.sta[i]; p.x = f[0] - s.L.ox; p.z = f[1] - s.L.oz; p.vx = p.vz = 0; p.ix = p.iz = 0; p.a = Math.atan2(S.x - p.x, S.z - p.z); K.resolve(s, p); }
function A(s, pid, i) { if (i !== undefined) face(s, pid, i); G.hostInput(s, pid, { t: 'bt', id: 'a', d: 1 }); G.hostInput(s, pid, { t: 'bt', id: 'a', d: 0 }); }
const B = (s, pid, d) => G.hostInput(s, pid, { t: 'bt', id: 'b', d });
const plateau = (s) => { const x = find(s, '='); s.sta[x].it = null; return x; };
const order = (s, r, t) => { s.orders = [{ id: ++s.oid, r, t: t || 60, T: 60 }]; s.nextO = 1e9; };

test('fiche : options, règles, commandes, robots par niveau', () => {
  ok(G.coop && G.botLevels && G.steps.length === 4 && G.how, 'fiche');
  ok(G.options[0].choices[0][0] === 'random' && G.options[0].choices.length === 6 && G.options[1].choices.length === 3, 'options');
  G.steps.forEach((s) => { const w = s.t.replace(/[:,]/g, '').split(/\s+/).length; ok(w >= 3 && w <= 8, 'mots : ' + s.t); });
});
test('au moins 8 recettes, étapes différentes, toutes au menu d’une cuisine', () => {
  ok(K.REC.length >= 8, 'nombre'); const keys = new Set(K.REC.map((r) => r.c.slice().sort().join())); ok(keys.size === K.REC.length, 'recettes identiques');
  const used = new Set(); K.MAP_IDS.forEach((m) => K.MAPS[m].menu.forEach((r) => used.add(r))); ok(used.size === K.REC.length, 'recette jamais servie : ' + used.size);
  K.REC.forEach((r) => r.c.forEach((x) => { const g = K.ING[x.slice(0, 2)]; ok(g, 'ingrédient ' + x); ok((g.r[g.r.length - 1] || 'R') === x.charAt(2), 'étape finale ' + x); }));
});
K.MAP_IDS.forEach((m) => [0, 1].forEach((big) => test(K.MAPS[m].n + (big ? ' (grande)' : ' (petite)') + ' : postes et recettes faisables', () => {
  const s = mk(m, big ? 8 : 3), L = s.L; ok(!!big === L.big, 'taille');
  L.grid.forEach((r) => ok(r.length === L.W, 'ligne ' + r));
  L.sta.forEach((x, i) => ok(s.nav.acc[i].length > 0, x.t + ' inaccessible en ' + x.c + ',' + x.r));
  'BFAESXP'.split('').forEach((t) => ok(L.sta.some((x) => x.t === t), 'poste ' + t));
  const need = new Set(); L.menu.forEach((r) => K.REC[r].c.forEach((x) => { need.add(x.slice(0, 2)); if (K.ING[x.slice(0, 2)].r.includes('M')) ok(L.sta.some((q) => q.t === 'M'), 'mixeur'); }));
  need.forEach((k) => ok(L.sta.some((q) => q.k === k), 'bac ' + k)); ok(need.size === L.bins.length, 'bac inutile');
  // zones : chacune a quelqu'un au départ, et un passage commun (plan de travail ou tapis)
  if (s.nav.nr > 1) { const z = new Set(Object.values(s.pl).map((p) => { const c = s.nav.fl.findIndex((f) => Math.abs(f[0] - L.ox - p.x) < 0.1 && Math.abs(f[1] - L.oz - p.z) < 0.1); return s.nav.reg[c]; })); ok(z.size === s.nav.nr, 'zone vide au départ'); ok(s.nav.regs.some((r) => Object.keys(r).length === s.nav.nr), 'pas de passage'); }
  const pos = Object.values(s.pl); pos.forEach((a, i) => pos.forEach((b, j) => { if (i < j) ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.6, 'départs superposés'); }));
})));
test('chaîne complète : prendre, couper, dresser, servir, score exact', () => {
  const s = run('mamie', 2); order(s, 0, 60); s.combo = 0;
  A(s, 'p0', bin(s, 'sa')); ok(K.code(s.pl.p0.it) === 'saR', 'salade');
  const b = find(s, 'B'); A(s, 'p0', b); ok(K.code(s.sta[b].it) === 'saR' && !s.pl.p0.it, 'sur la planche');
  face(s, 'p0', b); ok(s.pl.p0.lb === 'Couper', 'libellé ' + s.pl.p0.lb); B(s, 'p0', 1); go(s, 1); ok(s.sta[b].it.s === 'R', 'trop tôt'); go(s, 1.1); ok(s.sta[b].it.s === 'C', 'coupé'); B(s, 'p0', 0);
  A(s, 'p0', b); const c = plateau(s); s.sta[c].it = { pl: 1, c: [] }; A(s, 'p0', c); ok(K.code(s.sta[c].it) === 'PsaC', 'dans l’assiette');
  s.pl.p1.it = { k: 'ch', s: 'C' }; A(s, 'p1', c); ok(K.code(s.sta[c].it) === 'PsaCchC', 'complète');
  A(s, 'p1', c); s.orders[0].t = 30; A(s, 'p1', find(s, 'S'));
  const v = K.REC[0].v; ok(s.served === 1 && s.coins === v + Math.round(v * 0.25), 'pièces ' + s.coins); ok(s.pl.p1.it === null && !s.orders.some((o) => o.id === 1 || o.t === 30), 'servi');
});
test('marteler le bouton coupe plus vite que le garder appuyé', () => {
  const T = (h) => { const s = run('mamie', 2), b = find(s, 'B'); s.sta[b].it = { k: 'sa', s: 'R', p: 0 }; face(s, 'p0', b); let t = 0; B(s, 'p0', 1); while (s.sta[b].it.s === 'R' && t < 5) { if (h) { B(s, 'p0', 0); B(s, 'p0', 1); } K.hostTick(s, 0.05); t += 0.05; } return t; };
  const a = T(false), b = T(true); ok(b < a * 0.6, a + ' / ' + b); return a.toFixed(1) + ' s contre ' + b.toFixed(1) + ' s';
});
test('cuisson : cuit, puis brûlé, puis feu ; l’extincteur l’éteint', () => {
  const s = run('mamie', 2), f = find(s, 'F'); s.pl.p0.it = { k: 'ca', s: 'R', p: 0 }; A(s, 'p0', f); ok(s.sta[f].it, 'posé');
  go(s, 6.5); ok(s.sta[f].it.s === 'R', 'pas encore'); go(s, 1); ok(s.sta[f].it.s === 'K', 'cuit'); go(s, 10.2); ok(s.sta[f].it.s === 'B' && s.burnt === 1, 'brûlé'); go(s, 7.2); ok(s.sta[f].fire > 0, 'feu');
  ok(K.landOK(s, f, { k: 'ca', s: 'R' }) === false, 'poste en feu inutilisable');
  A(s, 'p0', find(s, 'X')); ok(s.pl.p0.it.x, 'extincteur'); face(s, 'p0', f); ok(s.pl.p0.lb === 'Éteindre', 'libellé'); B(s, 'p0', 1); go(s, 2); ok(s.sta[f].fire === 0 && s.fires === 1, 'éteint');
});
test('un feu oublié finit par s’éteindre et ne dépasse jamais cinq postes', () => {
  const s = run('mamie', 2); K.ignite(s, find(s, 'F')); let m = 0; for (let i = 0; i < 40; i++) { go(s, 1); m = Math.max(m, s.sta.filter((x) => x.fire > 0).length); } ok(m <= 5 && m >= 1, 'max ' + m);
  const e = run('mamie', 2, 'facile'); K.ignite(e, find(e, 'F')); go(e, K.FIRE_LIFE + 1); ok(!e.sta.some((x) => x.fire > 0), 'encore en feu'); return 'au plus ' + m;
});
test('mixeur : mixe seul et ne brûle pas', () => { const s = run('cloison', 2), m = find(s, 'M'); s.sta[m].it = { k: 'cx', s: 'R', p: 0 }; go(s, 4.7); ok(s.sta[m].it.s === 'M', 'mixé'); go(s, 30); ok(s.sta[m].it.s === 'M', 'reste bon'); });
test('un poulpe se coupe puis se cuit ; les mauvais postes refusent', () => {
  const s = run('cloison', 2), it = { k: 'po', s: 'R' }; ok(K.next(it) === 'C', 'couper'); it.s = 'C'; ok(K.next(it) === 'K', 'cuire'); it.s = 'K'; ok(K.next(it) === null, 'prêt'); it.s = 'B'; ok(K.next(it) === 'X', 'jeter');
  s.pl.p1.it = { k: 'po', s: 'R', p: 0 }; const f = find(s, 'F'); face(s, 'p1', f); A(s, 'p1'); ok(!s.sta[f].it && s.pl.p1.it, 'cru sur le feu refusé');
});
test('assiette : seuls les mélanges du menu sont acceptés, sans doublon', () => {
  const s = run('mamie', 2), pl = { pl: 1, c: ['saC'] }; ok(K.canAdd(s, pl, { k: 'ch', s: 'C' }), 'chaussette'); ok(!K.canAdd(s, pl, { k: 'sa', s: 'C' }), 'doublon'); ok(!K.canAdd(s, pl, { k: 'ca', s: 'K' }), 'canard'); ok(!K.canAdd(s, pl, { k: 'ch', s: 'R' }), 'non coupée');
});
test('passe-plat : plat jamais commandé refusé, assiette conservée', () => { const s = run('mamie', 2); order(s, 1); s.pl.p0.it = { pl: 1, c: ['saC', 'chC'] }; const i = find(s, 'S'); face(s, 'p0', i); ok(s.pl.p0.la === null, 'libellé'); A(s, 'p0'); ok(s.pl.p0.it && s.served === 0, 'gardée'); });
test('deux commandes identiques : la plus pressée est servie', () => { const s = run('mamie', 2); s.orders = [{ id: 1, r: 0, t: 50, T: 60 }, { id: 2, r: 0, t: 10, T: 60 }]; s.nextO = 1e9; s.pl.p0.it = { pl: 1, c: ['chC', 'saC'] }; A(s, 'p0', find(s, 'S')); ok(s.orders.length === 1 && s.orders[0].id === 1, 'reste la 1'); });
test('commande ratée : pièces perdues, série cassée, jamais sous zéro', () => { const s = run('mamie', 2); order(s, 0, 0.2); s.coins = 3; s.combo = 4; go(s, 0.4); ok(s.missed === 1 && s.combo === 0 && s.coins === 0, 'pénalité ' + s.coins); });
test('assiettes sales : retour à l’évier, lavage, réutilisation ; propres en facile', () => {
  const s = run('mamie', 2); order(s, 0); s.pl.p0.it = { pl: 1, c: ['saC', 'chC'] }; A(s, 'p0', find(s, 'S')); go(s, 6.3); const e = find(s, 'E'); ok(s.sta[e].dirty === 1, 'sale'); face(s, 'p0', e); ok(s.pl.p0.lb === 'Laver', 'libellé'); B(s, 'p0', 1); go(s, 1.9); B(s, 'p0', 0); ok(s.sta[e].dirty === 0 && s.sta[e].n === 1, 'propre'); A(s, 'p0', e); ok(s.pl.p0.it.pl, 'prise');
  const f = run('mamie', 2, 'facile'); order(f, 0); f.pl.p0.it = { pl: 1, c: ['saC', 'chC'] }; const a = find(f, 'A'), n0 = f.sta[a].n; A(f, 'p0', find(f, 'S')); go(f, 5.3); ok(f.sta[a].n === n0 + 1, 'pile');
});
test('lancer à un coéquipier : attrapé en vol', () => {
  const s = run('mamie', 2), a = s.pl.p0, b = s.pl.p1; a.x = -3; a.z = 2; b.x = 1; b.z = 2; a.a = Math.PI / 2; a.it = { k: 'sa', s: 'R', p: 0 }; K.resolve(s, a); B(s, 'p0', 1); ok(!a.it && s.fly.length === 1, 'en l’air'); go(s, 1); ok(K.code(b.it) === 'saR' && b.s.cat === 1, 'attrapé');
});
test('lancer sans personne : l’ingrédient tombe au sol et se ramasse', () => {
  const s = run('mamie', 2), a = s.pl.p0; s.pl.p1.x = -3; s.pl.p1.z = -2; s.pl.p1.it = { x: 1 }; a.x = -3.5; a.z = 2; a.a = Math.PI / 2; a.it = { k: 'pa', s: 'R', p: 0 }; K.resolve(s, a); B(s, 'p0', 1); go(s, 1.2); ok(s.fl.length === 1, 'au sol'); const f = s.fl[0]; a.x = f.x; a.z = f.z; a.ix = a.iz = 0; K.resolve(s, a); A(s, 'p0'); ok(K.code(a.it) === 'paR' && !s.fl.length, 'ramassé');
});
test('poubelle : ingrédient jeté, assiette vidée mais gardée ; bac : on peut reposer', () => {
  const s = run('mamie', 2), p = find(s, 'P'); s.pl.p0.it = { k: 'sa', s: 'B' }; A(s, 'p0', p); ok(!s.pl.p0.it, 'jeté'); s.pl.p0.it = { pl: 1, c: ['saC'] }; A(s, 'p0', p); ok(s.pl.p0.it.pl && !s.pl.p0.it.c.length, 'vidée'); s.pl.p0.it = { k: 'sa', s: 'R', p: 0 }; A(s, 'p0', bin(s, 'sa')); ok(!s.pl.p0.it, 'reposé');
});
test('deux gestes au même instant sur le même objet : un seul l’obtient', () => {
  const s = run('mamie', 2), c = s.L.sta.findIndex((x, i) => x.t === '=' && s.nav.acc[i].length === 1); s.sta[c].it = { k: 'pa', s: 'R', p: 0 }; face(s, 'p0', c); face(s, 'p1', c); A(s, 'p0'); A(s, 'p1'); ok((s.pl.p0.it ? 1 : 0) + (s.pl.p1.it ? 1 : 0) === 1, 'dupliqué');
});
test('conservation : assiettes et extincteurs ne disparaissent jamais', () => {
  ['mamie', 'usine', 'cloison'].forEach((m) => { const s = K.hostInit(P(4), { cuisine: m }); const cnt = () => { let pl = s.dirtyQ.length, x = 0; s.sta.forEach((q, i) => { if ('AE'.includes(s.L.sta[i].t)) pl += q.n + (q.dirty || 0); if (q.it && q.it.pl) pl++; if (q.it && q.it.x) x++; }); s.ids.forEach((q) => { const p = s.pl[q]; if (p && p.it && p.it.pl) pl++; if (p && p.it && p.it.x) x++; }); return pl + '/' + x; }; const c0 = cnt(); let r = null, k = 0; while (!r && k++ < 5000) { s.ids.forEach((q) => { const mm = s.pl[q] && K.bot(K.snapshot(s, q), q, 'normal'); if (mm) G.hostInput(s, q, mm); }); r = K.hostTick(s, 0.05); if (k === 1500) G.hostLeave(s, 'p2'); ok(cnt() === c0, m + ' à ' + (k / 20) + ' s : ' + cnt() + ' au lieu de ' + c0); } });
});
test('déblocage progressif : deux recettes au départ, cinq à la fin', () => { const s = run('mamie', 2); ok(s.open === 2, 'départ'); s.t = 41; go(s, 0.1); ok(s.open === 3, '40 s'); s.t = 131; go(s, 0.2); ok(s.open === 5, 'fin ' + s.open); ok(s.ev.some((e) => e[1] === 'new'), 'annonce'); });
Object.keys(K.EVENTS).forEach((k) => test('événement « ' + k + ' » : annoncé puis déclenché', () => {
  const s = run(k === 'vague' ? 'bateau' : 'mamie', 4); order(s, 0); ok(K.announce(s, k), 'annonce'); ok(s.ann && s.ann.t >= 1 && s.ann.t <= 2 && s.ev[s.ev.length - 1][1] === 'ann', 'délai'); const o0 = s.orders.length; go(s, 0.9); ok(s.ann, 'trop tôt'); go(s, 1.15);
  ok(!s.ann, 'déclenché');
  if (k === 'feu') ok(s.sta.some((x) => x.fire > 0), 'feu');
  if (k === 'panne') { const i = s.sta.findIndex((x) => x.brk > 0); ok(i >= 0, 'panne'); face(s, 'p0', i); ok(s.pl.p0.lb === 'Réparer', 'libellé'); B(s, 'p0', 1); go(s, 2.2); ok(s.sta[i].brk === 0 && s.pl.p0.s.fix === 1, 'réparé'); }
  if (k === 'glisse') { ok(s.slip > 0, 'glisse'); go(s, 9.2); ok(s.slip === 0, 'fini'); }
  if (k === 'avalanche') ok(s.orders.length >= o0 + 3 && s.orders.length <= 6, 'commandes ' + s.orders.length);
  if (k === 'pluie') { ok(s.rain.length > 0, 'pluie'); go(s, 4); ok(s.fl.length > 0 && !s.rain.length, 'au sol'); }
  if (k === 'chat') { ok(s.ent[0].k === 'chat', 'chat'); go(s, 30); ok(!s.ent.length, 'reparti'); }
  if (k === 'chariot') { ok(s.ent[0].k === 'chariot', 'chariot'); go(s, 9); ok(!s.ent.length, 'fini'); }
  if (k === 'colis') { ok(s.crate, 'colis'); const c = s.coins, p = s.pl.p0, cr = s.crate, f = [[1, 0], [-1, 0], [0, 1], [0, -1]].find((d) => !K.solid(s, cr.c + d[0], cr.r + d[1])); p.it = null; p.stun = 0; p.x = cr.x + f[0]; p.z = cr.z + f[1]; p.a = Math.atan2(-f[0], -f[1]); K.resolve(s, p); ok(p.lb === 'Déballer', 'libellé ' + p.lb); B(s, 'p0', 1); go(s, 1.3); ok(!s.crate && s.coins === c + 8, 'déballé'); }
  if (k === 'vague') ok(Math.abs(s.tilt) > 1.5, 'penche ' + s.tilt);
}));
test('chat : vole un ingrédient, le lâche quand on l’approche', () => {
  const s = run('mamie', 2); s.ids.forEach((q, i) => { s.pl[q].x = -3 + i; s.pl[q].z = 2.6; }); const c = s.L.sta.findIndex((x, i) => x.t === 'B' && s.nav.acc[i].length); s.sta[c].it = { k: 'sa', s: 'C', p: 0 }; order(s, 4);
  const e = s.nav.fl.findIndex((f) => f[0] === 8 && f[1] === 1); s.ent.push({ k: 'chat', id: 99, x: 3.5, z: -3, a: 0, ph: 'in', t: 16, home: e, tgt: -1, it: null, w: 0 }); let t = 0; while (!(s.ent[0] && s.ent[0].it) && t < 14) { go(s, 0.1); t += 0.1; } ok(s.ent[0].it && !s.sta[c].it, 'volé'); s.pl.p0.it = { x: 1 }; s.pl.p0.x = s.ent[0].x + 0.3; s.pl.p0.z = s.ent[0].z; s.ent[0].ph = 'in'; go(s, 0.1); ok(!s.ent[0].it && s.fl.length === 1, 'lâché');
});
test('route : camion annoncé 1,7 s avant, renverse sans bloquer', () => {
  const s = run('route', 2); s.nextV = 0; go(s, 0.1); ok(s.road && s.road.t > 1.5, 'annonce'); const r = s.L.road[s.road.l] - s.L.oz; s.pl.p0.x = 0; s.pl.p0.z = r; s.pl.p0.it = { k: 'sa', s: 'C', p: 0 }; let hit = false; for (let i = 0; i < 80; i++) { go(s, 0.05); if (s.pl.p0.stun > 0) hit = true; } ok(hit && s.pl.p0.stun === 0 && !s.pl.p0.it, 'renversé'); const p = s.pl.p0; ok(!K.solid(s, Math.round(p.x + s.L.ox), Math.round(p.z + s.L.oz)), 'coincé');
});
test('tapis roulant : les objets font le tour sans se perdre', () => { const s = run('usine', 2), b = s.L.belt; s.sta[b[0]].it = { k: 'pa', s: 'R', p: 0 }; const seen = new Set(); for (let i = 0; i < 200; i++) { go(s, 0.05); const j = b.findIndex((q) => s.sta[q].it); ok(j >= 0, 'perdu'); seen.add(j); } ok(seen.size === b.length, 'cases ' + seen.size); });
test('cuisine coupée en deux : le portillon s’ouvre si un côté se vide', () => {
  ['cloison', 'usine'].forEach((m) => { const s = run(m, 2); go(s, 2); ok(!s.gate, 'fermé'); G.hostLeave(s, 'p1'); go(s, 1.2); ok(s.gate && s.nav.nr === 1, m + ' ouvert'); ok(s.L.sta.every((x, i) => x.t === 'g' || s.nav.acc[i].length), 'tout accessible'); });
});
test('colis : ne coupe jamais un passage, 200 tirages', () => { K.MAP_IDS.forEach((m) => { const s = run(m, 4), nr = s.nav.nr; for (let i = 0; i < 40; i++) { const c = K.crateCell(s); ok(c, 'case'); s.crate = { c: c[0], r: c[1], p: 0, x: 0, z: 0, t: 9 }; K.nav(s); ok(s.nav.nr === nr && s.L.sta.every((x, j) => s.nav.acc[j].length), m); s.crate = null; K.nav(s); } }); });
test('messages invalides, inconnus, trop tôt, en double', () => {
  const s = mk('mamie', 2), p = s.pl.p0; G.hostInput(s, 'p0', { t: 'mv', x: 1, z: 0 }); ok(p.ix === 0, 'avant le départ'); go(s, 3.3);
  [null, undefined, 5, 'x', {}, { t: 'mv' }, { t: 'mv', x: 'a', z: NaN }, { t: 'mv', x: Infinity, z: 0 }, { t: 'bt' }, { t: 'bt', id: 'z', d: 1 }, { t: 'bt', id: 'a', d: 'oui' }, { t: 'zz', x: 1 }].forEach((m) => { G.hostInput(s, 'p0', m); G.hostInput(s, 'inconnu', m); });
  ok(p.ix === 0 && p.iz === 0 && !p.it, 'état changé'); G.hostInput(s, 'p0', { t: 'mv', x: 50, z: 0 }); ok(Math.abs(p.ix - 1) < 1e-9, 'norme'); G.hostInput(s, 'p0', { t: 'mv', x: 0, z: 0 });
  face(s, 'p0', bin(s, 'sa')); G.hostInput(s, 'p0', { t: 'bt', id: 'a', d: 1 }); G.hostInput(s, 'p0', { t: 'bt', id: 'a', d: 1 }); ok(K.code(p.it) === 'saR', 'double appui');
});
test('déconnexion : les commandes sont relâchées ; exclusion : l’objet est rendu', () => {
  const s = run('mamie', 3); G.hostInput(s, 'p0', { t: 'mv', x: 1, z: 0 }); G.hostConn(s, 'p0', false); ok(s.pl.p0.ix === 0, 'arrêté'); G.hostConn(s, 'p0', true); G.hostInput(s, 'p0', { t: 'mv', x: 0, z: 1 }); ok(s.pl.p0.iz === 1, 'reprend');
  s.pl.p1.it = { x: 1 }; s.sta[find(s, 'X')].it = null; G.hostLeave(s, 'p1'); ok(s.sta.some((x) => x.it && x.it.x), 'extincteur rendu'); G.hostLeave(s, 'p1'); G.hostInput(s, 'p1', { t: 'mv', x: 1, z: 0 }); ok(!s.pl.p1, 'parti');
});
test('fin à 3 min 30, un seul résultat ; tout le monde parti : fin propre', () => {
  const s = run('mamie', 2); s.t = K.GAME_S - 0.1; let c = 0, r; for (let i = 0; i < 40; i++) { const x = K.hostTick(s, 0.05); if (x) { c++; r = x; } } ok(c === 1 && r.coop && r.coop.stars === 0 && r.coop.win === false && r.coop.lines.length <= 5, 'résultat'); const sn = K.snapshot(s, 'p0'); ok(sn.end && sn.end.ti.p0, 'écran de fin');
  const e = run('usine', 2); G.hostLeave(e, 'p0'); G.hostLeave(e, 'p1'); ok(go(e, 1.5).coop, 'vide');
});
test('étoiles : seuils exacts et croissants selon le nombre de joueurs', () => {
  const s = mk('mamie', 4); [[s.goal[0] - 1, 0], [s.goal[0], 1], [s.goal[1], 2], [s.goal[2], 3]].forEach(([c, e]) => { s.coins = c; ok(K.starsOf(s) === e, c + ' → ' + e); });
  K.MAP_IDS.forEach((m) => { const a = mk(m, 2).goal, b = mk(m, 8).goal, f = mk(m, 4, 'facile').goal, d = mk(m, 4).goal; ok(a[0] < a[1] && a[1] < a[2] && b[1] > a[1] * 2 && f[1] < d[1], m); });
});
test('snapshot : sous 4 Ko à 8 joueurs, nombres finis, pas de champ inutile', () => { let max = 0; K.MAP_IDS.forEach((m) => { const s = K.hostInit(P(8), { cuisine: m, difficulte: 'difficile' }); let r = null, k = 0; while (!r && k++ < 5000) { s.ids.forEach((q) => { const x = K.bot(K.snapshot(s, q), q, 'normal'); if (x) G.hostInput(s, q, x); }); r = K.hostTick(s, 0.05); if (k % 20 === 0) { const j = JSON.stringify(K.snapshot(s, 'p3')); ok(!/null,null|NaN/.test(j), 'nombre'); max = Math.max(max, Buffer.byteLength(j)); } } }); ok(max < 4000, max); return max + ' octets au plus'; });
test('personne ne reste coincé dans un mur, même bousculé au hasard', () => { K.MAP_IDS.forEach((m) => { const s = K.hostInit(P(8), { cuisine: m, difficulte: 'difficile' }); for (let k = 0; k < 2400; k++) { s.ids.forEach((q) => { if (Math.random() < 0.1) G.hostInput(s, q, { t: 'mv', x: Math.random() * 2 - 1, z: Math.random() * 2 - 1 }); if (Math.random() < 0.05) G.hostInput(s, q, { t: 'bt', id: Math.random() < 0.5 ? 'a' : 'b', d: Math.random() < 0.6 ? 1 : 0 }); }); K.hostTick(s, 0.05); if (k % 10 === 0) s.ids.forEach((q) => { const p = s.pl[q]; ok(isFinite(p.x + p.z) && !K.solid(s, Math.round(p.x + s.L.ox), Math.round(p.z + s.L.oz)), m + ' ' + q + ' dans un mur'); }); } }); });
const avg = {};
function games(m, k, lv, df, reps) { let c = 0, st = 0; for (let r = 0; r < reps; r++) { const s = K.hostInit(P(k), { cuisine: m, difficulte: df }); let res = null, i = 0; while (!res && i++ < 5000) { s.ids.forEach((q) => { const x = K.bot(K.snapshot(s, q), q, lv); if (x) G.hostInput(s, q, x); }); res = K.hostTick(s, 0.05); } ok(res && i * 0.05 > 210 && i * 0.05 < 216, 'durée ' + i * 0.05); c += s.coins; st += res.coop.stars; ok(s.served > 0 || lv === 'facile', m + ' : rien servi'); } return [c / reps, st / reps]; }
K.MAP_IDS.forEach((m) => test(K.MAPS[m].n + ' : partie complète à 2, 3, 4 et 8, robots fort > normal > facile', () => {
  const out = [2, 3, 4, 8].map((k) => games(m, k, 'normal', 'normale', 1)[1]); const f = games(m, 4, 'facile', 'normale', 2), a = games(m, 4, 'normal', 'normale', 2), g = games(m, 4, 'fort', 'normale', 2); ok(g[0] > a[0] && a[0] > f[0], [f[0], a[0], g[0]].join(' < ')); return 'étoiles ' + out.join('/') + ', pièces ' + [f, a, g].map((x) => Math.round(x[0])).join(' < ');
}));
['facile', 'difficile'].forEach((d) => test('difficulté « ' + d + ' » jouable', () => { const r = games('mamie', 4, 'normal', d, 2); return Math.round(r[0]) + ' pièces, ' + r[1] + ' étoile(s)'; }));
test('soirée : le cœur attribue les mêmes points à tous', () => { const r = simulate(Core, errors, { n: 3, start: { mode: 'single', gid: 'cuisine' } }); return 'fini en ' + r.simSeconds + ' s'; });
console.log('  ' + n + ' vérifications vertes.');
process.exit(0);
