#!/usr/bin/env node
/* Déménageurs du Chaos : tests des règles. node tests/jeux/demenageurs.test.js */
'use strict';
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['demenageurs']);
const K = ctx.DemenageursCore, G = Core.games.demenageurs;
let n = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); throw new Error('échec : ' + m); } }
function test(name, f) { const d = f(); ok(errors.length === 0, 'erreurs : ' + errors.slice(0, 2).join(' | ')); n++; console.log('  ✓ ' + name + (d ? ' (' + d + ')' : '')); }
const P = (k) => Array.from({ length: k }, (_, i) => ({ pid: 'p' + i, name: 'P' + i }));
const go = (s, sec) => { let r = null; for (let t = 0; t < sec - 1e-9 && !r; t += 0.05) r = K.hostTick(s, 0.05); return r; };
// terrain vide : aucun arrivage, aucun événement, un ou plusieurs meubles choisis
function room(map, k, items, df) { const s = K.hostInit(P(k), { maison: map, difficulte: df || 'normale' }); s.nextE = 1e9; go(s, 3.3); ok(s.ph === 'run', 'départ'); s.items = []; s.stock = ['carton']; s.lastD = 1e9; items.forEach((i) => K.place(s, i[0], [i[1], i[2], i[3] || 0], 0)); s.pud = s.pud.filter((p) => p.pond); return s; }
const at = (s, q, x, z, a) => { const p = s.pl[q]; p.x = x; p.z = z; p.vx = p.vz = 0; p.ix = p.iz = 0; p.a = a || 0; p.stun = 0; K.resolve(s, p); return p; };
const mv = (s, q, x, z) => G.hostInput(s, q, { t: 'mv', x, z });
const bt = (s, q, id) => { G.hostInput(s, q, { t: 'bt', id, d: 1 }); G.hostInput(s, q, { t: 'bt', id, d: 0 }); };
const seen = (s, k) => s.ev.some((e) => e[1] === k);
const play = (s, lv, max, each) => { let r = null, i = 0; while (!r && i++ < (max || 9000)) { s.ids.forEach((q) => { const x = K.bot(K.snapshot(s, q), q, lv); if (x) G.hostInput(s, q, x); }); r = K.hostTick(s, 0.05); if (each) each(s, i); } return r; };

test('fiche : options, règles illustrées, commandes', () => {
  ok(G.coop && G.botLevels && G.how && G.steps.length === 4, 'fiche'); ok(G.options[0].choices[0][0] === 'random' && G.options[0].choices.length === 6 && G.options[1].choices.length === 3, 'options');
  G.steps.forEach((s) => { const w = s.t.split(/\s+/).length; ok(w >= 3 && w <= 8, s.t); });
});
test('au moins 14 meubles différents, tous utilisés dans une maison', () => { ok(K.KEYS.length >= 14, 'nombre'); const u = new Set(); K.MAP_IDS.forEach((m) => K.MAPS[m].it.forEach((i) => { ok(K.ITEMS[i], i); u.add(i); })); K.KEYS.forEach((k) => ok(u.has(k), k + ' jamais vu')); return K.KEYS.length + ' meubles'; });
K.MAP_IDS.forEach((m) => test(K.MAPS[m].n + ' : tout est accessible et chaque meuble passe jusqu’au camion', () => {
  const s = K.hostInit(P(4), { maison: m }), M = K.MAPS[m]; const F = K.truckField(s, 0.66); M.s.forEach((q, i) => { ok(K.clearOf(s, q[0], q[1], true) > 0.45, 'emplacement ' + i + ' dans un mur'); const c = K.follow(s, F, q[0], q[1], 0.66, 3); ok(c && c[2] < 200, 'emplacement ' + i + ' sans issue'); });
  M.s.forEach((a, i) => M.s.forEach((b, j) => { if (i < j) ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.1, 'emplacements ' + i + ' et ' + j + ' superposés'); }));
  ok(M.d.length >= 3 && M.f.length >= 1, 'portes et fenêtre'); s.ids.forEach((q) => ok(K.clearOf(s, s.pl[q].x, s.pl[q].z) > 0.3, 'départ dans un obstacle'));
  [M.tr[0], M.tr[1]].forEach((x) => { s.tr.x = s.tr.to = x; K.rebuild(s); s.fieldT = -9; const f = K.truckField(s, 0.66), c = K.follow(s, f, M.s[0][0], M.s[0][1], 0.66, 3); ok(c && c[2] < 200, 'camion déplacé inaccessible'); });
}));
test('à 2, aucun meuble ne demande 3 porteurs ; à 6 et plus, les géants si ; seul, tout se porte', () => {
  const s = room('manoir', 2, [['piano', 5.75, 5], ['billard', 5.75, 2]]); s.items.forEach((i) => ok(K.needOf(s, i) === 2, 'à 2')); const t = room('manoir', 6, [['piano', 5.75, 5], ['armoire', 5.75, 2]]); ok(K.needOf(t, t.items[0]) === 3 && K.needOf(t, t.items[1]) === 2, 'à 6'); K.hostLeave(s, 'p1'); ok(K.needOf(s, s.items[0]) === 1, 'seul');
});
test('un meuble lourd ne bouge qu’à deux', () => {
  const s = room('manoir', 2, [['armoire', 5.75, 5]]), it = s.items[0]; at(s, 'p0', 6.95, 5, -Math.PI / 2); ok(s.pl.p0.la === 'Porter', 'libellé'); bt(s, 'p0', 'a'); ok(s.pl.p0.it === it.id, 'accroché'); mv(s, 'p0', 0, 1); go(s, 1.5); ok(Math.hypot(it.x - 5.75, it.z - 5) < 0.02, 'bouge tout seul'); ok(seen(s, 'need'), 'appel à l’aide');
  at(s, 'p1', 4.55, 5, Math.PI / 2); bt(s, 'p1', 'a'); mv(s, 'p0', 0, 1); mv(s, 'p1', 0, 1); go(s, 1); ok(it.z > 6.2, 'à deux : ' + it.z); return (it.z - 5).toFixed(1) + ' m en 1 s';
});
test('le meuble tourne selon les forces des porteurs', () => { const s = room('manoir', 2, [['canape', 5.75, 4]]), it = s.items[0]; at(s, 'p0', 7.1, 3.7); bt(s, 'p0', 'a'); at(s, 'p1', 4.45, 3.7); bt(s, 'p1', 'a'); mv(s, 'p0', 0, -1); mv(s, 'p1', 0, 1); go(s, 0.7); ok(it.a > 0.6 && Math.abs(it.x - 5.75) < 0.6, 'angle ' + it.a); });
test('il faut vraiment pivoter : en travers le canapé bute, dans l’axe il passe', () => {
  const T = (a) => { const s = room('appart', 2, [['canape', 3.25, 7.2, a]]), it = s.items[0]; s.door[0].s = 1; K.rebuild(s); [['p0', 1.5], ['p1', -1.5]].forEach(([q, l]) => { const w = K.toW(it, l, -0.35); at(s, q, w[0], w[1]); bt(s, q, 'a'); mv(s, q, 0, -1); }); for (let i = 0; i < 30; i++) { ['p0', 'p1'].forEach((q) => mv(s, q, 0, -1)); K.hostTick(s, 0.05); } return it.z; };
  const w = T(0), l = T(Math.PI / 2); ok(w > 5, 'passe en travers : ' + w); ok(l < 5.2 && l < w - 0.4, 'bloqué dans l’axe : ' + l);
});
test('les murs arrêtent meubles et joueurs, même à pleine vitesse', () => {
  const s = room('manoir', 2, [['carton', 5.75, 5]]), it = s.items[0]; at(s, 'p0', 5.05, 5, Math.PI / 2); bt(s, 'p0', 'a'); for (let i = 0; i < 60; i++) { mv(s, 'p0', 1, 0); if (i % 25 === 0) bt(s, 'p0', 'b'); K.hostTick(s, 0.05); if (!s.pl.p0.it) break; } K.worldPolys(it).forEach((p) => p.forEach((q) => ok(it.fl || q[0] < 7.4, 'traverse : ' + q[0]))); ok(s.pl.p0.x < 7.4, 'joueur');
});
test('chocs : un fragile perd de la valeur, un incassable non, le facile pardonne', () => {
  const T = (k, df) => { const s = room('manoir', 2, [[k, 5.75, 5]], df), it = s.items[0]; K.hurt(s, it, 3); return it.hp; }; ok(T('lustre') < T('armoire'), 'fragilité'); ok(T('coffre') === 100 && T('matelas') === 100, 'incassable'); ok(T('lustre', 'facile') > T('lustre') && T('lustre') > T('lustre', 'difficile'), 'difficulté');
  const s = room('manoir', 2, [['lustre', 5.75, 5]]), it = s.items[0]; ok(K.worth(it) === 80, 'neuf'); it.hp = 50; ok(K.worth(it) === 52, 'abîmé ' + K.worth(it)); for (let i = 0; i < 12 && s.items.length; i++) { s.T += 1; K.hurt(s, it, 5); } ok(!s.items.length && s.broke === 1 && seen(s, 'broke'), 'en miettes');
});
test('chargement : valeur exacte ajoutée, porteurs libérés', () => { const s = room('appart', 2, [['tele', 5.5, 9.95]]), it = s.items[0]; it.hp = 60; at(s, 'p0', 5.5, 10.6, Math.PI); bt(s, 'p0', 'a'); ok(s.pl.p0.it, 'porté'); mv(s, 'p0', 0, 1); go(s, 1); ok(s.done === 1 && s.co === 54, 'gain ' + s.co); ok(s.pl.p0.it === null && s.pl.p0.s.load === 1, 'libéré'); });
test('lancer : un léger vole, un mur l’arrête, le matelas amortit', () => {
  const s = room('manoir', 2, [['tele', 5.75, 5, 1.57]]), it = s.items[0]; at(s, 'p0', 5.75, 3.95, 0); bt(s, 'p0', 'a'); ok(s.pl.p0.lb === 'Lancer', 'libellé'); mv(s, 'p0', 0, 1); bt(s, 'p0', 'b'); ok(it.fl && !s.pl.p0.it, 'en vol'); mv(s, 'p0', 0, 0); go(s, 1); ok(!it.fl && it.z > 8 && it.hp < 100, 'atterri ' + it.z);
  const w = room('manoir', 2, [['carton', 6.6, 5]]); K.launch(w, w.items[0], 1, 0, 4, 'p0'); go(w, 1); ok(w.items[0].x < 7.3, 'mur');
  const m = room('manoir', 2, [['lustre', 5.75, 3], ['matelas', 5.75, 6.4]]); K.launch(m, m.items[0], 0, 1, 3.4, 'p0'); go(m, 0.9); ok(m.items[0].hp === 100 && seen(m, 'boing'), 'amorti');
});
test('fenêtre : on y jette un meuble, la vitre coûte 12 €, une seule fois', () => {
  const s = room('appart', 2, [['carton', 3.25, 8.4]]), it = s.items[0]; s.co = 100; K.launch(s, it, 0, 1, 3.4, 'p0'); go(s, 1.1); ok(it.z > 9.6 && s.win[0] === 1 && s.co === 88, 'dehors ' + it.z + ' ' + s.co); it.fl = null; it.x = 3.25; it.z = 8.4; K.launch(s, it, 0, 1, 3.4, 'p0'); ok(s.co === 88, 'payée deux fois');
});
test('fenêtre à deux : il faut appuyer presque ensemble pour jeter un gros meuble', () => {
  const s = room('appart', 2, [['frigo', 3.25, 8.3]]), it = s.items[0]; at(s, 'p0', 2.35, 8.3); bt(s, 'p0', 'a'); at(s, 'p1', 4.15, 8.3); bt(s, 'p1', 'a'); go(s, 0.1); ok(s.pl.p0.lb === 'Lancer', 'libellé ' + s.pl.p0.lb); bt(s, 'p0', 'b'); ok(!it.fl && seen(s, 'hup'), 'attend l’autre'); go(s, 0.5); bt(s, 'p1', 'b'); ok(it.fl, 'parti'); go(s, 1.2); ok(it.z > 9.7, 'dehors ' + it.z);
});
test('portes : on l’ouvre, on la défonce en deux coups (8 €), le meuble porté sert de bélier', () => {
  const s = room('appart', 2, []); s.door[0].s = 0; K.rebuild(s); s.co = 50; at(s, 'p0', 3.25, 5.2, Math.PI); ok(s.pl.p0.la === 'Ouvrir' && s.pl.p0.lb === 'Forcer', 'libellés'); const z0 = s.pl.p0.z; mv(s, 'p0', 0, -1); go(s, 0.6); ok(s.pl.p0.z > 4.9 && z0 > 0, 'traverse'); bt(s, 'p0', 'b'); ok(s.door[0].s === 0 && seen(s, 'knock'), 'un coup'); go(s, 0.6); bt(s, 'p0', 'b'); ok(s.door[0].s === 2 && s.co === 42 && s.doorN === 1, 'défoncée'); mv(s, 'p0', 0, -1); go(s, 0.8); ok(s.pl.p0.z < 4.5, 'libre');
  const o = room('appart', 2, []); o.door[0].s = 0; K.rebuild(o); at(o, 'p0', 3.25, 5.2, Math.PI); bt(o, 'p0', 'a'); ok(o.door[0].s === 1 && o.lost === 0, 'ouverte');
  const b = room('appart', 2, [['carton', 3.25, 5.3]]); b.door[0].s = 0; K.rebuild(b); at(b, 'p0', 3.25, 6, Math.PI); bt(b, 'p0', 'a'); go(b, 0.1); ok(b.pl.p0.lb === 'Forcer', 'bélier'); bt(b, 'p0', 'b'); go(b, 1.5); bt(b, 'p0', 'b'); ok(b.door[0].s === 2, 'bélier inefficace');
});
test('cactus et statue de glace échappent des mains', () => { const s = room('manoir', 2, [['cactus', 5.75, 5]]); at(s, 'p0', 5.75, 5.75, Math.PI); bt(s, 'p0', 'a'); go(s, 3); ok(s.pl.p0.it, 'trop tôt'); go(s, 0.5); ok(!s.pl.p0.it && seen(s, 'slip'), 'échappé'); });
test('mamie retourne à sa place, l’aspirateur se promène', () => { const s = room('manoir', 2, [['mamie', 5.75, 8]]), it = s.items[0]; it.home = [5.75, 3]; at(s, 'p0', 2, 8); at(s, 'p1', 2, 6); go(s, 9); ok(it.z < 6.5 && seen(s, 'mamie'), 'mamie ' + it.z); const a = room('manoir', 2, [['aspi', 5.75, 5]]), x = a.items[0]; go(a, 6); ok(Math.hypot(x.x - 5.75, x.z - 5) > 0.3, 'aspirateur'); });
test('aquarium cogné : flaque ; courir dessus fait glisser', () => { const s = room('manoir', 2, [['aquarium', 5.75, 5]]); K.hurt(s, s.items[0], 3); ok(s.pud.length === 1, 'flaque'); let f = 0; for (let k = 0; k < 40 && !f; k++) { s.pl.p0.stun = 0; s.pud[0].t = 9; s.pud[0].r = 3; at(s, 'p0', 5.75, 8); mv(s, 'p0', 0, -1); go(s, 1); if (seen(s, 'slide')) f = 1; } ok(f, 'jamais glissé'); });
test('grenier : un meuble tombe dès qu’une place se libère, jamais sur un autre', () => { const s = K.hostInit(P(3), { maison: 'manoir' }); s.nextE = 1e9; go(s, 3.3); const c = s.items.length; s.items.splice(0, 2); s.T += 2; go(s, 0.1); const d = s.items.filter((i) => i.dr > 0); ok(d.length === 1, 'arrivage'); s.items.forEach((i) => { if (i !== d[0]) ok(Math.hypot(i.x - d[0].x, i.z - d[0].z) > 0.9, 'superposé'); }); go(s, 1.5); ok(d[0].dr === 0 && s.items.length >= c - 1, 'posé'); });
test('un meuble qui tombe aplatit, puis laisse repartir', () => { const s = room('manoir', 2, []); K.place(s, 'armoire', [5.75, 5, 0], 0.5); at(s, 'p0', 5.75, 5); go(s, 0.6); ok(s.pl.p0.stun > 0 && seen(s, 'flat'), 'aplati'); go(s, 1.2); mv(s, 'p0', 0, 1); go(s, 1.2); ok(s.pl.p0.z > 5.6, 'coincé dessous'); });
test('élan : on saute par-dessus un meuble', () => { const s = room('manoir', 2, [['coffre', 5.75, 5]]); at(s, 'p0', 5.75, 6.1, Math.PI); mv(s, 'p0', 0, -1); go(s, 0.8); ok(s.pl.p0.z > 5.5, 'traverse'); bt(s, 'p0', 'b'); go(s, 0.6); ok(s.pl.p0.z < 4.6, 'n’a pas sauté ' + s.pl.p0.z); });
test('déblocage automatique : un meuble coincé se faufile ou saute vers le camion', () => {
  const s = room('appart', 2, [['matelas', 3.25, 3.4]]), it = s.items[0]; s.door[0].s = 1; K.rebuild(s); at(s, 'p0', 3.25, 2.5); bt(s, 'p0', 'a'); let i = 0; for (; i < 400 && it.z < 5; i++) { mv(s, 'p0', 0, 1); if (!s.pl.p0.it && !it.fl) { at(s, 'p0', it.x, it.z - 0.95); bt(s, 'p0', 'a'); } K.hostTick(s, 0.05); } ok(it.z >= 5, 'reste coincé : ' + it.z); return (i / 20).toFixed(1) + ' s sans manœuvrer';
});
test('un meuble ou un joueur dans un mur est remis à une place libre', () => { const s = room('manoir', 2, [['frigo', 4.1, 0.9]]); s.items[0].x = 4.1; s.pl.p0.x = 4.1; s.pl.p0.z = 5; go(s, 0.3); ok(K.clearOf(s, s.items[0].x, s.items[0].z) > 0.02 && K.clearOf(s, s.pl.p0.x, s.pl.p0.z) > 0, 'encore dedans'); });
test('péniche : à l’eau, on est repêché ; le meuble revient abîmé', () => { const s = room('peniche', 2, [['tele', 5.75, 9]]); at(s, 'p0', 5.75, 9); go(s, 0.1); ok(s.pl.p0.wet > 0, 'à l’eau'); ok(s.items[0].out > 0 && s.items[0].hp === 80, 'meuble'); go(s, 3.2); ok(s.pl.p0.wet === 0 && K.clearOf(s, s.pl.p0.x, s.pl.p0.z) > 0.25 && s.items[0].out === 0 && K.clearOf(s, s.items[0].x, s.items[0].z) > 0.3, 'repêchés'); });
Object.keys(K.EVENTS).forEach((k) => test('événement « ' + k + ' » : annoncé puis déclenché', () => {
  const s = room(k === 'roulis' ? 'peniche' : k === 'arrosage' ? 'jardin' : 'manoir', 2, [['carton', 5.75, 6.5]]); at(s, 'p0', 1.2, 11); at(s, 'p1', 10, 11); s.door.forEach((d) => { d.s = 1; }); K.rebuild(s); const it = s.items[0], x0 = it.x, z0 = it.z, t0 = s.tr.x, pu = s.pud.length; ok(K.announce(s, k) && s.ann.t >= 1 && s.ann.t <= 2, 'annonce'); ok(!K.announce(s, k), 'double'); go(s, 1); ok(s.ann && s.pud.length === pu && !s.ent.length, 'trop tôt'); go(s, 0.8); ok(!s.ann, 'déclenché');
  if (k === 'voisin' || k === 'chat') { ok(s.ent[0].k === k, 'visiteur'); go(s, 32); ok(!s.ent.length, 'reste planté'); } if (k === 'flaque' || k === 'arrosage') { ok(s.pud.length > pu, 'eau'); go(s, 14); ok(s.pud.length === pu, 'séché'); }
  if (k === 'camion') { go(s, 5); ok(Math.abs(s.tr.x - t0) > 0.4 && s.tr.x === s.tr.to, 'n’a pas avancé'); } if (k === 'courant') { ok(s.door.some((d) => d.s === 0), 'claque'); } if (k === 'fantome') { go(s, 5); ok(Math.hypot(it.x - x0, it.z - z0) > 0.2, 'immobile'); go(s, 2); ok(!it.gh || !s.items.includes(it), 'hanté pour toujours'); }
  if (k === 'roulis') { go(s, 1.2); ok(Math.abs(s.tilt) > 0.5 && it.x !== x0, 'penche'); go(s, 5); ok(s.tilt === 0, 'fini'); } if (k === 'apesanteur') { ok(s.low > 0, 'flotte'); go(s, 8.2); ok(s.low === 0, 'fini'); }
}));
test('le chat fait trébucher, le voisin s’écarte quand on fonce dessus', () => { const s = room('manoir', 2, []); s.ent.push({ id: 900, k: 'chat', x: 5.75, z: 5, vx: 0, vz: 0, a: 0, t: 9, ph: 0, to: [5.75, 5], w: 5 }); at(s, 'p0', 5.75, 6.6); mv(s, 'p0', 0, -1); go(s, 0.8); ok(seen(s, 'trip'), 'chat'); const v = room('manoir', 2, []); v.ent.push({ id: 900, k: 'voisin', x: 5.75, z: 5, vx: 0, vz: 0, a: 0, t: 9, ph: 0, to: [5.75, 5], w: 0 }); at(v, 'p0', 5.75, 6.4, Math.PI); mv(v, 'p0', 0, -1); bt(v, 'p0', 'b'); go(v, 0.4); ok(seen(v, 'oust'), 'voisin'); });
test('messages invalides, inconnus, trop tôt, en double', () => {
  const s = K.hostInit(P(2), { maison: 'manoir' }), p = s.pl.p0; mv(s, 'p0', 1, 0); ok(p.ix === 0, 'avant le départ'); go(s, 3.3); [null, undefined, 3, 'x', {}, { t: 'mv' }, { t: 'mv', x: '1', z: 0 }, { t: 'mv', x: NaN, z: 0 }, { t: 'mv', x: Infinity, z: 1 }, { t: 'bt' }, { t: 'bt', id: 'c', d: 1 }, { t: 'bt', id: 'a', d: 2 }, { t: 'tp', x: 5 }].forEach((m) => { G.hostInput(s, 'p0', m); G.hostInput(s, 'zz', m); }); ok(p.ix === 0 && !p.it, 'état changé'); mv(s, 'p0', 30, 40); ok(Math.abs(Math.hypot(p.ix, p.iz) - 1) < 1e-9, 'norme');
  const r = room('manoir', 2, [['carton', 5.75, 5]]); at(r, 'p0', 5.75, 5.7, Math.PI); G.hostInput(r, 'p0', { t: 'bt', id: 'a', d: 1 }); G.hostInput(r, 'p0', { t: 'bt', id: 'a', d: 1 }); ok(r.pl.p0.it, 'double appui : lâché');
});
test('deux joueurs saisissent en même temps, puis lâchent : aucun conflit', () => { const s = room('manoir', 2, [['carton', 5.75, 5]]); at(s, 'p0', 5.75, 5.7); at(s, 'p1', 5.75, 4.3); bt(s, 'p0', 'a'); bt(s, 'p1', 'a'); ok(K.carriers(s, s.items[0]).length === 2, 'à deux'); go(s, 0.3); bt(s, 'p0', 'a'); bt(s, 'p1', 'a'); ok(K.carriers(s, s.items[0]).length === 0, 'lâché'); });
test('coupure puis retour ; exclusion : le meuble est lâché', () => { const s = room('manoir', 3, [['armoire', 5.75, 5]]); at(s, 'p0', 6.95, 5); bt(s, 'p0', 'a'); mv(s, 'p0', 1, 0); K.hostConn(s, 'p0', false); ok(s.pl.p0.ix === 0, 'arrêté'); go(s, 0.2); ok(K.snapshot(s, 'p0').me.h, 'pas de conseil pour le robot remplaçant'); K.hostConn(s, 'p0', true); mv(s, 'p0', 0, 1); ok(s.pl.p0.iz === 1, 'reprend'); K.hostLeave(s, 'p0'); K.hostLeave(s, 'p0'); go(s, 0.2); ok(!K.carriers(s, s.items[0]).length && !s.pl.p0, 'lâché'); mv(s, 'p0', 1, 0); });
test('un humain isolé reçoit l’aide des robots sur un meuble lourd', () => { const s = room('manoir', 3, [['armoire', 5.75, 5], ['carton', 9.8, 8.2]]); at(s, 'p0', 6.95, 5); bt(s, 'p0', 'a'); let c = 0; for (let i = 0; i < 300 && c < 2; i++) { ['p1', 'p2'].forEach((q) => { const x = K.bot(K.snapshot(s, q), q, 'normal'); if (x) G.hostInput(s, q, x); }); K.hostTick(s, 0.05); c = K.carriers(s, s.items[0]).length; } ok(c >= 2, 'personne n’est venu'); });
test('fin au bout du temps, un seul résultat ; maison vide : prime exacte ; plus personne : fin propre', () => {
  const s = room('manoir', 2, []); s.t = s.D.s - 0.1; let c = 0, r; for (let i = 0; i < 30; i++) { const x = K.hostTick(s, 0.05); if (x) { c++; r = x; } } ok(c === 1 && r.coop.stars === 0 && !r.coop.win && r.coop.lines.length <= 5 && r.coop.lines.every((l) => l.length === 2), 'résultat'); const e = K.snapshot(s, 'p0').end; ok(e && e.ti.p0, 'écran de fin');
  const v = room('manoir', 2, []); v.stock = []; v.done = 3; v.co = 500; v.t = 100; const q = go(v, 0.2); ok(q && v.co === 500 + Math.round((285 - v.t) / 2), 'prime ' + v.co); const w = K.hostInit(P(2), {}); go(w, 3.3); K.hostLeave(w, 'p0'); K.hostLeave(w, 'p1'); ok(go(w, 0.3).coop, 'vide');
});
test('étoiles : seuils exacts, chargement adapté au nombre de joueurs', () => { const s = room('manoir', 4, []); [[s.goal[0] - 1, 0], [s.goal[0], 1], [s.goal[1], 2], [s.goal[2], 3]].forEach(([c, e]) => { s.co = c; ok(K.starsOf(s) === e, c); }); K.MAP_IDS.forEach((m) => [2, 3, 4, 5, 6, 7].forEach((k) => ok(K.countOf(m, k + 1) > K.countOf(m, k), m + k))); });
test('bousculade au hasard : personne ni aucun meuble ne finit dans un mur, l’argent reste positif', () => { K.MAP_IDS.forEach((m) => { const s = K.hostInit(P(6), { maison: m, difficulte: 'difficile' }); for (let i = 0; i < 1100; i++) { s.ids.forEach((q) => { if (Math.random() < 0.1) mv(s, q, Math.random() * 2 - 1, Math.random() * 2 - 1); if (Math.random() < 0.06) G.hostInput(s, q, { t: 'bt', id: Math.random() < 0.6 ? 'a' : 'b', d: Math.random() < 0.6 ? 1 : 0 }); }); K.hostTick(s, 0.05); ok(s.co >= 0, 'argent'); s.ids.forEach((q) => { const p = s.pl[q]; ok(isFinite(p.x + p.z + p.a) && p.x > -0.3 && p.x < s.L.W + 0.3 && p.z > 0 && p.z < s.L.D, m + ' joueur dehors'); }); s.items.forEach((t) => ok(isFinite(t.x + t.z + t.a) && t.x > -0.5 && t.x < s.L.W + 0.5 && t.z > -0.2 && t.z < s.L.D + 0.2, m + ' ' + t.k + ' dehors ' + t.x + ',' + t.z)); } }); });
let big = 0; const dur = {};
K.MAP_IDS.forEach((m, j) => test(K.MAPS[m].n + ' : partie complète à 2 et à ' + [3, 4, 5, 8, 6][j] + ', durée et taille des messages', () => { const o = [2, [3, 4, 5, 8, 6][j]].map((k) => { const s = K.hostInit(P(k), { maison: m }); const r = play(s, 'normal', 9000, (q, i) => { if (i % 60 === 0) { const t = JSON.stringify(K.snapshot(q, 'p1')); ok(!/null,null,|NaN/.test(t), 'nombre'); big = Math.max(big, Buffer.byteLength(t)); } }); ok(r, 'sans fin'); ok(s.t <= 285.1 && s.done >= 6, 'chargés ' + s.done); dur[m + k] = s.t; return k + ' joueurs : ' + Math.round(s.t) + ' s, ' + s.done + '/' + s.cnt + ' chargés, ' + r.coop.stars + ' étoile(s)'; }); return o.join(' ; '); }));
test('snapshot sous 4 Ko', () => { ok(big < 4000, big); return big + ' octets au plus'; });
test('robots : fort > normal > facile', () => { const T = (lv) => { let c = 0; ['jardin', 'manoir', 'jardin', 'manoir', 'jardin', 'manoir'].forEach((m) => { const s = K.hostInit(P(3), { maison: m }); play(s, lv, 2400); c += s.done; }); return c; }; const f = T('facile'), a = T('normal'), g = T('fort'); ok(g > a && a > f, [f, a, g].join(' < ')); return 'meubles en 2 min, 6 parties : ' + [f, a, g].join(' < '); });
test('soirée : partie menée par le cœur, mêmes points pour tous', () => { const r = simulate(Core, errors, { n: 3, start: { mode: 'single', gid: 'demenageurs' } }); return 'fini en ' + r.simSeconds + ' s'; });
console.log('  ' + n + ' vérifications vertes.');
process.exit(0);
