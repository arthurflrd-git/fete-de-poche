/* Bastion de Poche : rôles, tours, pièges, monstres, boss, votes, événements, mécanismes, robustesse et équilibrage.
 *   node tests/jeux/bastion.test.js
 *   node tests/jeux/bastion.test.js grille 2 2,4 normal,facile normal,difficile    (parties par carte, joueurs, robots, difficultés) */
'use strict';
const { makeContext } = require('../run.js');
const { Core, errors, ctx } = makeContext(['bastion']);
const g = Core.games.bastion, B = ctx.BastionCore, T = B._t;
const J = (x) => JSON.parse(JSON.stringify(x));
let N = 0;
function ok(c, m) { if (!c) { console.log('  ✗ ' + m); console.error(new Error(m).stack); process.exit(1); } }
function test(name, f) { const r = f(); N++; console.log('  ✓ ' + name + (r ? ' — ' + r : '')); }
const near = (a, b, e) => Math.abs(a - b) <= (e === undefined ? 1e-6 : e);
const pl = (n, bot) => Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'P' + i, bot: !!bot }));
const tick = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = g.hostTick(st, 0.05) || r; return r; };
const inp = (st, pid, m) => g.hostInput(st, pid, m), snap = (st, pid) => J(g.snapshot(st, pid || 'p0'));
const who = (st, r) => Object.keys(st.pl).find((p) => st.pl[p].r.indexOf(r) >= 0);
const code = (st, pid) => (st.pl[pid].er || [0, ''])[1];
const evs = (st, k) => st.ev.filter((e) => e[1] === k);

// partie arrivée à la première préparation
function start(n, o) { const st = g.hostInit(pl(n), Object.assign({ carte: 'clairiere', diff: 'normal' }, o)); tick(st, 14.1); ok(st.ph === 'show', 'show : ' + st.ph); tick(st, 3.7); ok(st.ph === 'prep', 'prep : ' + st.ph); return st; }
// bac à sable : en vague, sans aucun monstre prévu, ressources pleines
function sand(n, o) { const st = start(n, o); T.launch(st); st.q = [{ at: 1e9, k: 0, p: 0 }]; st.en = []; st.res = [900, 900, 900]; st.wave = 1; st.pasT = 1e9; return st; }
const tower = (st, s, k, x) => { st.slots[s] = Object.assign({ k: k, lv: 1, sp: 0, hp: 100, ko: false, b: 1, cd: 0, cd2: 0, jam: 0, tune: 0, over: 0, hot: 0, sup: 0, sn: 0, cold: 0, shots: 0, tg: 0, paid: [40, 0, 0], at: st.T }, x); return st.slots[s]; };

// partie entière jouée par des robots ; un seul relevé commun par pas (les champs privés sont remis pour chacun)
function play(n, o, lv, extra) {
  const P = pl(n, true), st = g.hostInit(P, o); const cds = B.CDS.slice(), cd = [], bk = [0, 0]; let r = null, t = 0, max = 0, k = 0;
  while (!r && t < 1500) {
    const base = g.snapshot(st, 'p0'); if (k++ % 40 === 0) max = Math.max(max, Buffer.byteLength(JSON.stringify(base)));
    P.forEach((p) => { const me = st.pl[p.pid]; if (!me) return; base.r = me.r; for (let q = 0; q < cds.length; q++) cd[q] = Math.round((me.cd[cds[q]] || 0) * 10); base.c = cd; base.am = Math.floor(me.am); bk[0] = me.stock; bk[1] = Math.round(me.pre * 100); base.bk = bk; const m = g.bot(base, p.pid, lv || 'normal'); if (m) inp(st, p.pid, m); });
    r = g.hostTick(st, 0.05); t += 0.05; if (extra) extra(st, t);
  }
  ok(r, 'partie sans fin (' + n + ' joueurs, ' + JSON.stringify(o) + ', vague ' + st.wave + ')');
  return { st, r, t, max };
}

if (process.argv[2] === 'grille') {
  const [, , , c, ns, lvs, ds] = process.argv;
  (ds || 'normal').split(',').forEach((d) => (lvs || 'normal').split(',').forEach((lv) => (ns || '2,4,8').split(',').forEach((n) => {
    const all = []; const by = B.MAP_IDS.map((m) => { const L = []; for (let i = 0; i < (+c || 1); i++) { const x = play(+n, { carte: m, diff: d }, lv); all.push(x); L.push(x.r.coop.stars + (x.r.coop.win ? '' : 'x' + x.st.wave)); } return m + '[' + L + ']'; });
    const mean = (f) => all.reduce((a, x) => a + f(x), 0) / all.length, tt = all.map((x) => x.t / 60);
    console.log([d, 'robots ' + lv, n + ' j', mean((x) => x.r.coop.stars).toFixed(2) + ' étoiles', Math.round(100 * mean((x) => x.r.coop.win ? 1 : 0)) + ' % gagné', mean((x) => x.t / 60).toFixed(1) + ' min [' + Math.min(...tt).toFixed(1) + '-' + Math.max(...tt).toFixed(1) + ']', 'max ' + Math.max(...all.map((x) => x.max)) + ' o', by.join(' ')].join(' · '));
  })));
  process.exit(0);
}

/* ---------- fiche et contenu ---------- */
test('fiche : coopération, 2 à 8, options, robots à niveaux, quatre règles courtes', () => {
  ok(g.coop && g.min === 2 && g.max === 8 && g.botLevels && g.orient === 'any', 'fiche');
  ok(g.options[0].choices[0][0] === 'random' && g.options[0].choices.length === 5, 'cartes'); ok(g.options[1].choices.length === 3, 'difficultés');
  ok(g.steps.length === 4 && g.steps.every((s) => { const w = s.t.split(/\s+/).length; return w >= 3 && w <= 8 && /<svg/.test(s.ico); }), 'règles');
});
test('contenu annoncé : 7 tours à deux spécialités, 5 pièges, 12 monstres, 3 boss, 7 événements, 16 cadeaux, 4 pouvoirs', () => {
  ok(B.TOWERS.length === 7 && B.TOWERS.every((t) => t.sp.length === 2), 'tours'); ok(B.TRAPS.length === 5, 'pièges'); ok(B.MOBS.filter((m) => m.boss).length === 3 && B.MOBS.filter((m) => !m.boss).length >= 9, 'monstres');
  ok(B.EVENTS.filter(Boolean).length === 7 && B.UPS.length === 16 && B.POWERS.length === 4 && B.REQS.length === 8, 'le reste');
});
test('cartes : chemins jusqu’au bastion, emplacements hors du chemin, pièges dessus, tout sur le plateau', () => {
  B.MAP_IDS.forEach((id) => { const M = B.map(id); ok(M.slots.length >= 12 && M.spots.length === 6 && M.nodes.length === 4, id + ' : contenu');
    M.paths.forEach((p, i) => { const e = B.along(p, p.len, 0, {}); ok(Math.hypot(e.x - M.base[0], e.z - M.base[1]) < 2.6, id + ' : chemin ' + i + ' n’arrive pas au bastion'); ok(p.len > (i < M.np ? 25 : 10), id + ' : trop court'); });
    const d = (x, z) => { let b = 1e9; for (let q = 0; q < M.np; q++) { const p = M.paths[q]; for (let s = 0; s < p.len; s += 0.1) { const o = B.along(p, s, 0, {}); b = Math.min(b, Math.hypot(o.x - x, o.z - z)); } } return b; };
    M.slots.forEach((s, i) => { ok(d(s.x, s.z) > 1, id + ' : emplacement ' + i + ' sur le chemin (' + d(s.x, s.z).toFixed(2) + ')'); M.slots.forEach((q, j) => ok(j <= i || Math.hypot(q.x - s.x, q.z - s.z) > 1.7, id + ' : emplacements collés')); });
    M.spots.forEach((s, i) => ok(d(s.x, s.z) < 0.4, id + ' : piège ' + i + ' à côté du chemin')); M.nodes.forEach((s) => ok(M.slots.every((q) => Math.hypot(q.x - s.x, q.z - s.z) > 1.3), id + ' : filon sur un emplacement'));
    ok(M.nodes.filter((q) => q.k === 0).length === 2 && M.nodes.filter((q) => q.k === 1).length === 2, id + ' : filons'); });
});

/* ---------- rôles ---------- */
test('rôles, 2 à 8 joueurs : tous tenus, un seul chacun dès cinq, jamais plus de deux fois le même', () => {
  for (let n = 1; n <= 8; n++) for (let k = 0; k < 12; k++) {
    const st = g.hostInit(pl(n), {}); for (let i = 0; i < n; i++) if (Math.random() < 0.6) inp(st, 'p' + i, { t: 'role', r: B.ROLES[Math.floor(Math.random() * 5)] }); tick(st, 14.2);
    const c = {}; Object.values(st.pl).forEach((p) => { ok(p.r.length >= 1, 'sans rôle'); if (n >= 5) ok(p.r.length === 1, 'fusion à ' + n); p.r.forEach((r) => { c[r] = (c[r] || 0) + 1; }); });
    ok(B.ROLES.every((r) => c[r] >= 1), n + ' joueurs : rôle oublié ' + JSON.stringify(c)); ok(Object.values(c).every((x) => x <= Math.ceil(n / 5) && x <= 2), 'trop de doublons'); }
});
test('rôle déjà pris : refusé avec une explication ; un robot cède sa place ; choix unanime = départ sans attendre', () => {
  const st = g.hostInit(pl(5), {}); inp(st, 'p0', { t: 'role', r: 'def' }); inp(st, 'p1', { t: 'role', r: 'def' }); ok(!st.pl.p1.pick && code(st, 'p1') === 'equipe', 'doublon accepté');
  B.ROLES.forEach((r, i) => { if (r !== 'def') inp(st, 'p' + (i > 2 ? i : i + 1), { t: 'role', r }); }); ok(Object.values(st.pl).every((p) => p.pick), 'tous choisis'); tick(st, 3.5); ok(st.ph === 'show', 'attente inutile');
  const b = g.hostInit([{ pid: 'p0' }, { pid: 'p1', bot: true }], {}); inp(b, 'p1', { t: 'role', r: 'def' }); inp(b, 'p0', { t: 'role', r: 'def' }); ok(b.pl.p0.pick === 'def' && !b.pl.p1.pick, 'le robot garde la place');
});
test('chaque geste est réservé à son rôle', () => {
  const st = sand(5), M = { batir: { t: 'build', s: 0, k: 0 }, inge: { t: 'fix', s: 99 }, def: { t: 'shot', x: 0, z: 0 }, gest: { t: 'har', k: 0 }, spec: { t: 'pow', k: 0, x: 0, z: 0 } }; st.hp = 50;
  B.ROLES.forEach((r) => B.ROLES.forEach((q) => { const p = who(st, q); st.pl[p].er = null; st.pl[p].tk = 0; if (q !== r) { inp(st, p, M[r]); ok(code(st, p) === 'role', q + ' a pu faire ' + r); } })); ok(!st.slots[0] && st.hp === 50, 'effet malgré le refus');
});
test('téléphone posé : le rôle qu’il était seul à tenir est confié à un joueur actif, sans lui être retiré', () => {
  const st = start(5), z = who(st, 'batir'); for (let i = 0; i < 40; i++) { tick(st, 1); Object.keys(st.pl).forEach((p) => { if (p !== z) inp(st, p, { t: 'rdy' }); }); }
  const h = Object.keys(st.pl).filter((p) => st.pl[p].r.indexOf('batir') >= 0); ok(h.length === 2 && h.indexOf(z) >= 0, 'renfort ' + h);
});

/* ---------- construire ---------- */
test('bâtir : prix exact, chantier au marteau, puis la tour sert ; case prise et manque expliqués', () => {
  const st = sand(5), b = who(st, 'batir'), c = B.cost(st, 'build', 0); inp(st, b, { t: 'build', s: 3, k: 0 }); ok(st.slots[3] && near(st.res[0], 900 - c[0], 0.01), 'payé'); inp(st, b, { t: 'build', s: 3, k: 1 }); ok(code(st, b) === 'pris' && st.slots[3].k === 0, 'case prise');
  let n = 0; while (st.slots[3].b < 1 && n++ < 40) { inp(st, b, { t: 'ham', s: 3 }); tick(st, 0.15); } ok(n < 14, 'chantier trop long ' + n);
  st.res = [5, 5, 0]; inp(st, b, { t: 'build', s: 4, k: 0 }); ok(!st.slots[4] && code(st, b) === 'bois', 'crédit'); ok(B.ERR[code(st, b)], 'texte du refus');
});
test('deux constructeurs, même case, même instant : un seul paie', () => { const st = sand(6), L = Object.keys(st.pl); st.pl[L[0]].r = ['batir']; st.pl[L[1]].r = ['batir']; inp(st, L[0], { t: 'build', s: 5, k: 0 }); const r = st.res.slice(); inp(st, L[1], { t: 'build', s: 5, k: 5 }); ok(st.slots[5].k === 0 && J(st.res) + '' === r + '', 'double achat'); });
test('démonter : tout est rendu dans les 9 secondes, 70 % ensuite (aucune erreur définitive)', () => {
  const run = (w) => { const st = sand(5), b = who(st, 'batir'), r = st.res[0]; inp(st, b, { t: 'build', s: 1, k: 0 }); if (w) st.slots[1].at = st.T - w; inp(st, b, { t: 'sell', s: 1 }); ok(!st.slots[1], 'encore là'); return r - st.res[0]; }, c = B.cost({ up: [], evt: 0 }, 'build', 0)[0]; ok(near(run(0), 0, 0.01), 'erreur payante'); ok(near(run(12), c - Math.round(c * 0.7), 0.01), 'reprise ' + run(12));
});
test('améliorer : niveau 2, puis choix de la spécialité obligatoire, puis changement possible', () => {
  const st = sand(5), e = who(st, 'inge'); B.TOWERS.forEach((t, k) => { tower(st, k, k); st.res = [900, 900, 900]; inp(st, e, { t: 'up', s: k }); ok(st.slots[k].lv === 2, t.n + ' niveau 2'); inp(st, e, { t: 'up', s: k }); ok(st.slots[k].lv === 2 && code(st, e) === 'spe', 'spécialité à choisir'); inp(st, e, { t: 'up', s: k, k: 1 }); ok(st.slots[k].lv === 3 && st.slots[k].sp === 1, 'niveau 3'); inp(st, e, { t: 'up', s: k, k: 2 }); ok(st.slots[k].sp === 2, 'changement'); });
  tower(st, 8, 0, { b: 0.5 }); inp(st, e, { t: 'up', s: 8 }); ok(st.slots[8].lv === 1 && code(st, e) === 'chantier', 'chantier');
});
test('bricoler : décoincer, réparer, régler ; surcharge puis recharge ; bastion réparé contre de la pierre', () => {
  const st = sand(5), e = who(st, 'inge'), t = tower(st, 0, 0, { jam: 13, hp: 20, ko: true }); for (let i = 0; i < 60 && (t.jam > 0 || t.hp < 100 || t.tune < 98); i++) { inp(st, e, { t: 'fix', s: 0 }); tick(st, 0.15); } ok(t.jam <= 0 && !t.ko && t.hp === 100 && t.tune > 80, 'état');
  inp(st, e, { t: 'over', s: 0 }); ok(t.over > 0, 'surcharge'); inp(st, e, { t: 'over', s: 0 }); ok(code(st, e) === 'recharge', 'recharge');
  st.hp = 60; const p = st.res[1], c = B.patchCost(0)[1]; tick(st, 0.2); const p1 = st.res[1]; inp(st, e, { t: 'fix', s: 99 }); ok(st.hp === 64 && near(p1 - st.res[1], c, 0.01) && p, 'bastion'); st.hp = st.mhp; tick(st, 2.2); inp(st, e, { t: 'fix', s: 99 }); ok(code(st, e) === 'neuf', 'inutile');
});
test('chaque tour (chaque niveau, chaque spécialité) agit sur les monstres à portée', () => {
  B.TOWERS.slice(0, 6).forEach((D, k) => [[1, 0], [2, 0], [3, 1], [3, 2]].forEach(([lv, sp]) => { const st = sand(5), M = st.M, s = M.slots[4]; tower(st, 4, k, { lv, sp });
    let bs = 0, bd = 1e9; for (let q = 0; q < M.paths[0].len; q += 0.2) { const o = B.along(M.paths[0], q, 0, {}), d = Math.hypot(o.x - s.x, o.z - s.z); if (d < bd) { bd = d; bs = q; } }
    let p = 0; if (bd > 3) { p = 1; bd = 1e9; for (let q = 0; q < M.paths[1].len; q += 0.2) { const o = B.along(M.paths[1], q, 0, {}), d = Math.hypot(o.x - s.x, o.z - s.z); if (d < bd) { bd = d; bs = q; } } }
    const L = []; for (let i = 0; i < 4; i++) { const e = T.spawn(st, 0, p, Math.max(0, bs - i * 0.3)); e.hp = e.mhp = 4000; L.push(e); } let sl = 0; for (let i = 0; i < 60; i++) { tick(st, 0.05); if (L.some((e) => e.slow > 0 || e.frz > 0 || e.stun > 0)) sl = 1; }
    const dmg = L.reduce((a, e) => a + 4000 - e.hp, 0); ok(dmg > 0 || sl, D.n + ' niveau ' + lv + ' spé ' + sp + ' sans effet'); }));
});
test('fanfare : la tour voisine tire plus vite ; grosse caisse : le sol est étourdi', () => {
  const run = (f) => { const st = sand(5), M = st.M; let a = 0, b = 1, bd = 9; M.slots.forEach((s, i) => M.slots.forEach((q, j) => { const d = Math.hypot(s.x - q.x, s.z - q.z); if (i !== j && d < bd) { bd = d; a = i; b = j; } })); tower(st, a, 0); if (f) tower(st, b, 6, { lv: f, sp: f === 3 ? 2 : 0 }); let stun = 0; const p = [0, 1].map((q) => { let k = 9, z = 0; for (let l = 0; l < M.paths[q].len; l += 0.2) { const o = B.along(M.paths[q], l, 0, {}), d = Math.hypot(o.x - M.slots[a].x, o.z - M.slots[a].z); if (d < k) { k = d; z = l; } } return [k, q, z]; }).sort((x, y) => x[0] - y[0])[0];
    for (let i = 0; i < 200; i++) { if (!st.en.length) T.spawn(st, 0, p[1], p[2]); const e = st.en[0]; e.hp = e.mhp = 1e6; e.s = p[2]; if (e.stun > 0) stun = 1; tick(st, 0.05); } return [st.slots[a].shots, stun]; };
  const a = run(0), b = run(1), c = run(3); ok(b[0] > a[0] && c[0] > b[0], 'cadence ' + [a[0], b[0], c[0]]); ok(!a[1] && c[1], 'grosse caisse');
});
test('pièges : les cinq se posent, agissent, s’usent et se reprennent', () => {
  B.TRAPS.forEach((D, k) => { const st = sand(5), b = who(st, 'batir'), M = st.M; let j = 0; while (!(M.spots[j].s[0] > 3)) j++; st.pl[b].stock = 2; inp(st, b, { t: 'trap', s: 40 + j, k }); ok(st.spots[j] && st.spots[j].k === k, D.n + ' non posé : ' + code(st, b)); if (k === 0) ok(st.pl[b].stock === 1, 'réserve');
    const e = T.spawn(st, 2, 0, M.spots[j].s[0] - 0.9); e.hp = e.mhp = 5000; const h = st.spots[j].hp, s0 = e.s; let act = false; for (let i = 0; i < 50 && !act; i++) { tick(st, 0.05); const q = st.spots[j]; act = !q || q.hp < h; } ok(act, D.n + ' ne s’use pas'); if (k === 0) ok(e.s < M.spots[j].s[0], 'barricade traversée'); if (k === 1) ok(e.tar > 0, 'goudron'); if (k === 2) ok(e.s < s0, 'ressort'); if (k === 3 || k === 4) { tick(st, 0.2); ok(e.hp < 5000, 'dégâts'); }
    if (st.spots[j]) { inp(st, b, { t: 'untrap', s: 40 + j }); ok(!st.spots[j], 'repris'); } });
  const st = sand(5), b = who(st, 'batir'); st.pl[b].stock = 0; inp(st, b, { t: 'trap', s: 40, k: 0 }); ok(code(st, b) === 'stock', 'sans réserve'); for (let i = 0; i < 80; i++) { inp(st, b, { t: 'ham' }); tick(st, 0.15); } ok(st.pl[b].stock === 3, 'le marteau remplit la réserve (3 au plus)');
});

/* ---------- autres rôles ---------- */
test('défenseur : tir au doigt et automatique, munitions, boulet, filet qui cloue les volants, marque', () => {
  const st = sand(5), d = who(st, 'def'), e = T.spawn(st, 0, 0, 5); e.hp = e.mhp = 9000; const h0 = e.hp; inp(st, d, { t: 'shot', x: e.x, z: e.z }); const a = h0 - e.hp; ok(a > 0, 'tir'); tick(st, 0.15); const h1 = e.hp; inp(st, d, { t: 'shot' }); ok(h1 - e.hp > 0 && a > (h1 - e.hp) * 1.2, 'viser doit payer davantage');
  for (let i = 0; i < 30; i++) { inp(st, d, { t: 'shot' }); tick(st, 0.12); } ok(st.pl[d].am < 1.5, 'munitions sans fin'); tick(st, 6); ok(st.pl[d].am >= 5, 'munitions revenues');
  const f = T.spawn(st, 3, 0, 6); f.hp = f.mhp = 9000; inp(st, d, { t: 'net', x: f.x, z: f.z }); ok(f.net > 0, 'filet'); inp(st, d, { t: 'net', x: f.x, z: f.z }); ok(code(st, d) === 'recharge', 'recharge'); inp(st, d, { t: 'mark', x: f.x, z: f.z }); ok(f.mark > 0, 'marque'); const h = f.hp; inp(st, d, { t: 'ball', x: f.x, z: f.z }); tick(st, 0.7); ok(f.hp < h, 'boulet');
});
test('gestionnaire : récolte aux deux filons, lutins, livraison, motivation ; éclats pour tous, une seule fois', () => {
  const st = sand(5), p = who(st, 'gest'); st.res = [500, 500, 0]; inp(st, p, { t: 'har', k: 0 }); ok(st.res[0] > 500 && st.res[1] === 500, 'bois'); tick(st, 0.15); const s1 = st.res[1]; inp(st, p, { t: 'har', k: 1 }); ok(st.res[1] > s1 + 2, 'pierre');
  for (let i = 0; i < 40; i++) { st.pl[p].tk = 0; inp(st, p, { t: 'har', s: 60 }); } ok(code(st, p) === 'filon', 'filon épuisé'); tick(st, 4); st.pl[p].er = null; inp(st, p, { t: 'har', s: 60 }); ok(!st.pl[p].er, 'filon revenu');
  const w = st.work.slice(); inp(st, p, { t: 'work', d: 1 }); ok(st.work[0] === w[0] + 1 && st.work[1] === w[1] - 1, 'répartition'); st.res = [999, 999, 0]; inp(st, p, { t: 'hire' }); ok(st.work[0] + st.work[1] === w[0] + w[1] + 1, 'lutin'); st.work = [5, 5]; inp(st, p, { t: 'hire' }); ok(code(st, p) === 'lutins', 'dix lutins au plus');
  const i0 = T.income(st)[0]; inp(st, p, { t: 'mot' }); ok(T.income(st)[0] > i0 * 1.8, 'motivation'); const t = tower(st, 0, 0); st.pl[p].cd.sup = 0; inp(st, p, { t: 'sup', s: 0 }); ok(t.sup > 0, 'livraison');
  st.res[2] = 0; st.loot = [{ id: 71, x: 0, z: 0, v: 5, k: 0, t: 9 }]; inp(st, 'p0', { t: 'loot', i: 71 }); inp(st, 'p1', { t: 'loot', i: 71 }); ok(st.res[2] === 5 && !st.loot.length, 'éclats ' + st.res[2]);
});
test('spécialiste : quatre pouvoirs, recharge, canaliser accélère, visée automatique', () => {
  const st = sand(5), p = who(st, 'spec'), e = T.spawn(st, 0, 0, 9); e.hp = e.mhp = 9e4; inp(st, p, { t: 'pow', k: 1, x: e.x, z: e.z }); ok(e.frz > 0, 'gel'); inp(st, p, { t: 'pow', k: 1, x: e.x, z: e.z }); ok(code(st, p) === 'recharge', 'recharge'); const h = e.hp; inp(st, p, { t: 'pow', k: 0 }); tick(st, 1); ok(e.hp < h, 'braises en visée automatique'); e.frz = 0; const s = e.s; inp(st, p, { t: 'pow', k: 2, x: e.x, z: e.z }); tick(st, 0.6); ok(e.s < s, 'tornade');
  const M = st.M, t = tower(st, 2, 0, { hp: 30, jam: 9 }); inp(st, p, { t: 'pow', k: 3, x: M.slots[2].x, z: M.slots[2].z }); ok(t.hp > 60 && t.jam === 0, 'rosée'); const c = st.pl[p].cd.p0; inp(st, p, { t: 'chan' }); ok(st.pl[p].cd.p0 < c - 0.3, 'canaliser');
});
test('mécanisme de chaque carte : barrières, pont, vague, tortue chatouillée', () => {
  B.MAP_IDS.forEach((id) => { const st = sand(5, { carte: id }), p = who(st, 'spec'), M = st.M, s = id === 'pont' ? (M.br[0] + M.br[1]) / 2 : 9, e = T.spawn(st, 0, 0, s); e.hp = e.mhp = 1000; st.mech = 0; inp(st, p, { t: 'mech' }); ok(st.mech > 5, id + ' : recharge');
    if (id === 'clairiere') { e.s = M.gate[0] - 0.6; tick(st, 2.5); ok(e.s < M.gate[0], 'barrière franchie'); } if (id === 'pont') ok(e.hp < 700 && e.s < M.br[0], 'plouf'); if (id === 'ile') ok(e.s < s - 4 && e.wet > 0, 'vague'); if (id === 'tortue') ok(e.stun > 1 && e.hp < 1000, 'secousse'); inp(st, p, { t: 'mech' }); ok(code(st, p) === 'recharge', id); });
});
test('marée et nage : la carte change toute seule', () => { ['ile', 'tortue'].forEach((id) => { const st = sand(4, { carte: id }), v = {}; st.pasT = 1; for (let i = 0; i < 1400; i++) { st.t = 1; tick(st, 0.05); v[st.pas ? 1 : 0] = 1; } ok(v[0] && v[1], id + ' reste figée'); }); });

/* ---------- monstres et boss ---------- */
test('monstres : gélimou se divise, pétard explose, dévisseur coince, infirmier soigne, taupe creuse, chapardeur vole', () => {
  let st = sand(5), e = T.spawn(st, 4, 0, 6); T.touch(st, e, 1e9, { src: 'def', pierce: 1 }); tick(st, 0.1); ok(st.en.filter((x) => x.k === 5).length >= 2, 'division'); ok(st.kills >= 1, 'compté');
  st = sand(5); const d = st.M.slots.findIndex((s) => { let b = 9; for (let q = 4; q < st.M.paths[0].len; q += 0.2) { const o = B.along(st.M.paths[0], q, 0, {}); b = Math.min(b, Math.hypot(o.x - s.x, o.z - s.z)); } return b < 2; }), t = tower(st, d, 6, { hp: 100 }); e = T.spawn(st, 7, 0, 3.1); e.hp = e.mhp = 1e6; let j = false; for (let i = 0; i < 700 && !j; i++) { tick(st, 0.05); j = t.jam > 0; } ok(j, 'dévisseur');
  st = sand(5); const a = T.spawn(st, 2, 0, 6), inf = T.spawn(st, 6, 0, 6); a.hp = a.mhp * 0.3; inf.tm = 0.1; tick(st, 0.3); ok(a.hp > a.mhp * 0.35, 'soin');
  st = sand(5); e = T.spawn(st, 9, 0, 2); const s = {}; for (let i = 0; i < 120; i++) { tick(st, 0.05); s[e.ug ? 1 : 0] = 1; } ok(s[0] && s[1], 'taupe');
  st = sand(5); st.res = [500, 500, 0]; st.work = [0, 0]; e = T.spawn(st, 10, 0, st.M.paths[0].len - 0.5); tick(st, 0.4); ok(st.res[0] < 420, 'vol'); st = sand(5); e = T.spawn(st, 0, 0, st.M.paths[0].len - 0.5); tick(st, 0.4); ok(st.hp < 100 && st.leaks === 1, 'morsure');
});
test('combos : glace puis choc, eau puis éclair, goudron puis feu', () => {
  const st = sand(5), one = (f, o) => { const e = T.spawn(st, 2, 0, 5); e.hp = e.mhp = 1e6; f(e); const n = st.combos; for (let i = 0; i < 80; i++) { f(e); T.touch(st, e, 5, o); } return st.combos - n; }; ok(one((e) => { e.frz = 2; }, { src: 'def', pid: 'p0', heavy: 1 }) > 0, 'brisé'); ok(one((e) => { e.wet = 2; }, { src: 'tour', elec: 1 }) > 0, 'court-jus'); ok(one((e) => { e.tar = 2; e.bt = 0; }, { src: 'tour', fire: 1 }) > 0, 'brasier');
});
test('boss : Glouton ouvre la bouche (tir doublé), Baronne refroidit et appelle, Colosse perd son armure', () => {
  let st = sand(5), e = T.spawn(st, 12, 0, 5); e.hp = e.mhp = 1e6; e.act = 0; const hit = () => { const h = e.hp; T.touch(st, e, 1000, { src: 'def', pid: 'p0' }); return h - e.hp; }, a = hit(); let o = false; for (let i = 0; i < 300 && !o; i++) { tick(st, 0.05); o = e.act === 1; } ok(o && hit() > a * 1.8, 'bouche');
  st = sand(5); e = T.spawn(st, 13, 0, 6); e.hp = e.mhp = 1e6; st.M.slots.forEach((s, i) => tower(st, i, 6)); let c = false; for (let i = 0; i < 700; i++) { tick(st, 0.05); if (st.slots.some((t) => t && t.cold > 0)) c = true; } ok(c && st.en.some((x) => x.k === 3), 'baronne');
  st = sand(5); e = T.spawn(st, 14, 0, 6); const ar = e.arm; e.hp = e.mhp * 0.6; tick(st, 0.1); const a1 = e.arm; e.hp = e.mhp * 0.3; tick(st, 0.1); ok(ar > a1 && e.arm === 0 && e.rage && st.en.length > 2, 'colosse'); T.touch(st, e, 1e9, { src: 'def', pierce: 1 }); ok(st.bosses === 1, 'vaincu et compté');
});
test('les trois boss viennent aux vagues 3, 6 et 9, le Colosse en dernier', () => { for (let i = 0; i < 10; i++) { const st = g.hostInit(pl(3), {}); ok(st.bossOrder[2] === 14 && new Set(st.bossOrder).size === 3, 'ordre'); } });

/* ---------- vagues, votes, événements ---------- */
test('« Prêt » : l’attente s’écourte seulement quand tout le monde est prêt', () => { const st = start(3); tick(st, 2); inp(st, 'p0', { t: 'rdy' }); inp(st, 'p1', { t: 'rdy' }); tick(st, 2); ok(st.ph === 'prep', 'trop tôt'); inp(st, 'p2', { t: 'rdy' }); tick(st, 1.2); ok(st.ph === 'wave' && st.wave === 1, 'lancée'); });
test('vague finie : prime, vote, cadeau, préparation suivante', () => { const st = sand(3); st.q = []; const r = st.res[0]; tick(st, 0.1); ok(st.ph === 'vote' && st.res[0] >= Math.min(999, r + 16) - 0.01, 'prime'); ok(new Set(st.vote.o).size === 3, 'trois cadeaux différents'); const o = st.vote.o[1]; ['p0', 'p1', 'p2'].forEach((p) => inp(st, p, { t: 'vote', w: 1, i: 1 })); tick(st, 1.8); ok(st.vote && st.vote.res === 1 && st.vote.tie === 0 && st.up[o] === 1, 'majorité'); inp(st, 'p0', { t: 'vote', w: 1, i: 0 }); ok(st.vote.v.p0 === 1, 'vote tardif'); tick(st, 3); ok(st.ph === 'prep' && st.next.w === 2, 'suite'); });
test('vote : on peut changer d’avis, égalité tranchée entre les premiers et annoncée, aucun vote prévu', () => {
  const v = () => { const st = sand(4); st.q = []; tick(st, 0.1); return st; }; for (let i = 0; i < 30; i++) { const st = v(); inp(st, 'p0', { t: 'vote', w: 1, i: 1 }); inp(st, 'p0', { t: 'vote', w: 1, i: 0 }); inp(st, 'p1', { t: 'vote', w: 1, i: 2 }); ok(Object.keys(st.vote.v).length === 2, 'une voix chacun'); T.endVote(st); ok(st.vote.tie === 1 && st.vote.res !== 1, 'égalité ' + st.vote.res); }
  const st = v(); inp(st, 'p0', { t: 'vote', w: 7, i: 0 }); inp(st, 'p0', { t: 'vote', w: 1, i: 9 }); ok(!Object.keys(st.vote.v).length, 'vote invalide'); tick(st, 10.2); ok(st.vote.tie === 2 && st.vote.res >= 0, 'personne'); const s = snap(st); ok(s.V[2] === st.vote.res && s.V[3] === 2, 'annoncé');
});
test('les 16 cadeaux s’appliquent sans erreur', () => { B.UPS.forEach((u, i) => { const st = sand(3); st.vote = { o: [i, i, i], v: { p0: 0 }, res: -1, tie: 0 }; st.ph = 'vote'; const m = st.mhp; T.endVote(st); ok(st.up[i] === 1, u.n); if (u.id === 'murs') ok(st.mhp === m + 10, 'murs'); tick(st, 6); }); });
test('les 7 événements surviennent, sont annoncés et jamais répétés ; tous jouables', () => {
  const seen = {}; for (let i = 0; i < 60; i++) { const st = start(3); [2, 4, 5, 7, 8].forEach((w) => { st.wave = w - 1; st.crate = null; T.startPrep(st, false); ok(st.evt > 0, 'sans événement'); seen[st.evt] = 1; }); ok(new Set(st.usedEv).size === st.usedEv.length, 'répété'); } ok(Object.keys(seen).length === 7, 'vus ' + Object.keys(seen));
  for (let k = 1; k <= 7; k++) { const st = sand(3); st.evt = k; tower(st, 0, 0); for (let i = 0; i < 6; i++) T.spawn(st, i, 0, i); tick(st, 12); } const st = start(3), c = B.cost({ up: st.up, evt: 0 }, 'build', 5)[0]; st.evt = 2; ok(B.cost(st, 'build', 5)[0] < c * 0.75, 'marchand');
});
test('colis géant : tout le monde tape, récompense ; sinon il repart, sans bloquer', () => {
  const mk = () => { const st = start(3); st.wave = 1; st.usedEv = [1, 2, 3, 4, 5, 7]; T.startPrep(st, false); ok(st.crate, 'colis'); return st; }; let st = mk(); const r = st.res[0]; for (let i = 0; i < 60 && st.crate; i++) { ['p0', 'p1', 'p2'].forEach((p) => inp(st, p, { t: 'box' })); tick(st, 0.15); } ok(!st.crate && st.res[0] > r + 40, 'récompense'); st = mk(); tick(st, 14); ok(!st.crate && st.ph === 'wave', 'reparti');
});
test('Grand Boum : à 100, chacun tape, plus on est nombreux plus il frappe', () => {
  const run = (k) => { const st = sand(5), e = T.spawn(st, 0, 0, 6); e.hp = e.mhp = 1e5; inp(st, 'p0', { t: 'ult' }); ok(!st.ultOn, 'trop tôt'); st.ult = 100; for (let i = 0; i < k; i++) { inp(st, 'p' + i, { t: 'ult' }); inp(st, 'p' + i, { t: 'ult' }); } tick(st, 5.3); ok(!st.ultOn && st.ult < 100, 'fini'); return 1e5 - e.hp; }; const a = run(1), b = run(5); ok(a > 0 && b > a * 1.4, a + ' puis ' + b);
});
test('demandes : visibles par tous, limitées, exaucées par un autre joueur seulement', () => {
  const st = sand(5), i = who(st, 'inge'), a = Object.keys(st.pl).find((p) => p !== i), t = tower(st, 3, 0, { hp: 40 }); B.REQS.forEach((r, k) => { st.pl[a].rq = 0; inp(st, a, { t: 'req', k, s: 3 }); }); ok(st.reqs.length <= 5, 'inondation'); st.reqs = []; st.pl[a].rq = 0; inp(st, a, { t: 'req', k: 2, s: 3 }); inp(st, a, { t: 'req', k: 0, s: 3 }); ok(st.reqs.length === 1, 'délai'); const q = snap(st, i).Q; ok(q.length === 1 && q[0][3] === 3, 'lieu'); for (let n = 0; n < 4; n++) { inp(st, i, { t: 'fix', s: 3 }); tick(st, 0.15); } ok(!st.reqs.length && st.helped === 1 && t.hp > 40, 'exaucée'); inp(st, a, { t: 'req', k: 7 }); tick(st, 12); ok(!st.reqs.length, 'elle s’efface seule');
});

/* ---------- fin de partie ---------- */
test('étoiles exactes : 3 dès 80 %, 2 dès 45 %, 1 sinon ; défaite 1 étoile si deux boss vaincus', () => {
  [[100, 3], [80, 3], [79, 2], [45, 2], [44, 1], [1, 1]].forEach(([h, s]) => { const st = sand(3); st.hp = h; T.finish(st, true); const r = tick(st, 3); ok(r && r.coop && r.coop.win && r.coop.stars === s, h + ' PV : ' + JSON.stringify(r)); }); [[0, 0], [1, 0], [2, 1]].forEach(([b, s]) => { const st = sand(3); st.bosses = b; T.finish(st, false); const r = tick(st, 3); ok(!r.coop.win && r.coop.stars === s, 'défaite'); });
});
test('le bastion se relève une fois ; pas de défaite avant trois minutes, sauf en difficile ; puis défaite', () => {
  const st = sand(3); st.play = 60; T.bite(st, 500); ok(st.saved && st.hp === 20, 'sursaut'); T.bite(st, 500); ok(st.hp === 1 && st.ph === 'wave', 'trop tôt'); st.play = 200; T.bite(st, 500); ok(st.ph === 'fin' && !st.win, 'défaite'); T.bite(st, 5); T.finish(st, true); ok(!st.win, 'résultat figé'); const d = sand(3, { diff: 'difficile' }); d.play = 60; T.bite(d, 500); T.bite(d, 500); ok(d.ph === 'fin', 'difficile');
});
test('victoire à la neuvième vague ; écran de fin complet, une médaille par personne', () => { const st = sand(4); st.wave = 9; st.q = []; tick(st, 0.1); ok(st.ph === 'fin' && st.win, 'gagné'); const s = snap(st); ok(s.F[0] === 1 && s.A.length === 4 && s.A.every((a) => B.MEDALS[a[0]]), 'fin'); ok(tick(st, 3).coop.stars === 3, 'résultat'); });
test('difficultés et nombre de joueurs : vie, nombre et ressources changent', () => {
  const h = (n, d) => { const st = sand(n, { diff: d }); return T.hpScale(st); }; ok(h(4, 'facile') < h(4, 'normal') && h(4, 'normal') < h(4, 'difficile') && h(2, 'normal') < h(4, 'normal') && h(4, 'normal') < h(8, 'normal'), 'vie'); const q = (n) => { const st = start(n); T.launch(st); return st.q.length; }; ok(q(2) < q(4) && q(4) < q(8), 'nombre'); ok(start(4, { diff: 'facile' }).res[0] > start(4, { diff: 'difficile' }).res[0], 'réserves');
});

/* ---------- robustesse ---------- */
test('messages invalides, répétés, en retard : rien ne casse', () => {
  const bad = [null, 0, 'x', [], {}, { t: 5 }, { t: 'zzz' }, { t: '__proto__' }]; const V = [undefined, null, NaN, Infinity, -1, 1.5, 999, '3', {}, [], 'constructor']; ['role', 'req', 'vote', 'build', 'sell', 'trap', 'untrap', 'ham', 'up', 'fix', 'over', 'shot', 'ball', 'net', 'mark', 'har', 'work', 'hire', 'sup', 'mot', 'chan', 'pow', 'mech', 'loot', 'box', 'ult', 'rdy'].forEach((t) => V.forEach((v) => { bad.push({ t, s: v, k: v, x: v, z: v, i: v, d: v, r: v, w: v }, { t, s: 0, k: 1, x: v, z: 1 }); }));
  [2, 5].forEach((n) => ['roles', 'show', 'prep', 'wave', 'vote', 'fin'].forEach((ph) => { const st = ph === 'roles' ? g.hostInit(pl(n), {}) : ph === 'show' ? (() => { const s = g.hostInit(pl(n), {}); tick(s, 14.1); return s; })() : ph === 'prep' ? start(n) : sand(n); if (ph === 'vote') { st.q = []; tick(st, 0.1); } if (ph === 'fin') T.finish(st, true); if (ph === 'wave') T.spawn(st, 0, 0, 4); ok(st.ph === ph, 'phase ' + ph);
    bad.forEach((m) => { for (let i = 0; i < n; i++) { st.pl['p' + i].tk = 0; inp(st, 'p' + i, m); } inp(st, 'inconnu', m); }); tick(st, 0.5); ok(st.res.every((r) => isFinite(r) && r >= 0) && isFinite(st.hp) && st.en.every((e) => isFinite(e.x + e.z + e.hp + e.s)) && st.zones.every((z) => isFinite(z.x + z.z)), 'valeurs cassées en ' + ph); JSON.stringify(g.snapshot(st, 'p0')); }));
});
test('marteler l’écran ne sert à rien au-delà de dix gestes par seconde', () => { const st = sand(5), p = who(st, 'gest'); st.res = [0, 0, 0]; st.work = [0, 0]; for (let i = 0; i < 100; i++) inp(st, p, { t: 'har', k: 0 }); ok(st.res[0] <= 8, 'rafale ' + st.res[0]); });
test('départs en série : les rôles sont repris, jusqu’au dernier joueur, qui peut finir seul', () => { const st = sand(6); for (let i = 0; i < 5; i++) { g.hostLeave(st, 'p' + i); const c = new Set(); Object.values(st.pl).forEach((p) => p.r.forEach((r) => c.add(r))); ok(c.size === 5, 'rôle perdu après ' + (i + 1) + ' départs'); tick(st, 0.5); snap(st, 'p5'); } g.hostLeave(st, 'p0'); st.wave = 9; st.q = []; const r = tick(st, 4); ok(r && r.coop.win, 'fin en solitaire'); const v = g.hostInit(pl(3), {}); g.hostLeave(v, 'p1'); tick(v, 18); ok(v.ph === 'prep', 'départ pendant les rôles'); });
test('coupure et retour : on n’attend pas l’absent, il retrouve son rôle', () => { const st = start(3), r = st.pl.p2.r.join(); g.hostConn(st, 'p2', false); tick(st, 2); inp(st, 'p0', { t: 'rdy' }); inp(st, 'p1', { t: 'rdy' }); tick(st, 1.2); ok(st.ph === 'wave', 'attend l’absent'); ok(snap(st).P[2][2] === 1, 'affiché absent'); g.hostConn(st, 'p2', true); ok(snap(st, 'p2').r.join() === r && snap(st).P[2][2] === 0, 'revenu'); });
test('chacun ne reçoit que son état privé ; un spectateur n’a pas de rôle', () => { const st = sand(5); st.pl.p1.am = 2; ok(snap(st, 'p0').am === 6 && snap(st, 'p1').am === 2, 'munitions'); const s = snap(st, 'spectateur'); ok(s.r.length === 0 && !s.c, 'spectateur'); ok(!('pl' in s) && !('src' in s) && !/bossOrder/.test(JSON.stringify(s)), 'état interne'); });
test('un duel qui s’éternise se tranche : vague finale coincée finie en moins de cinq minutes', () => { const st = sand(2); st.wave = 9; st.q = []; st.saved = true; st.play = 400; const e = T.spawn(st, 14, 0, 1); e.hp = e.mhp = 1e9; tick(st, 299); ok(st.ph === 'end' || st.ph === 'fin' || st.done, 'interminable : ' + st.ph + ' ' + st.hp); });

/* ---------- équilibrage ---------- */
let big = 0; const all = [], t0 = Date.now();
test('équilibrage normal, robots normaux, 2-3-4-5-8 joueurs, les 4 cartes', () => {
  const L = []; [2, 3, 4, 5, 8].forEach((n) => { const R = (n === 3 ? B.MAP_IDS.slice(0, 2) : n === 5 ? B.MAP_IDS.slice(2) : n === 8 ? ['clairiere', 'ile'] : B.MAP_IDS).map((m) => play(n, { carte: m, diff: 'normal' }, 'normal')); all.push(...R); const a = R.reduce((x, y) => x + y.t, 0) / R.length / 60; R.forEach((x) => { big = Math.max(big, x.max); ok(x.t > 180 && x.t < 780, n + ' joueurs : ' + (x.t / 60).toFixed(1) + ' min'); }); L.push(n + ' j ' + a.toFixed(1) + ' min ' + R.map((x) => x.r.coop.win ? x.r.coop.stars + '★' : 'perdu').join('/')); });
  const w = all.filter((x) => x.r.coop.win).length, s = all.reduce((a, x) => a + x.r.coop.stars, 0) / all.length, d = all.reduce((a, x) => a + x.t, 0) / all.length / 60; ok(w >= 9, 'victoires ' + w + '/14'); ok(s >= 1.3 && s <= 2.8, 'étoiles ' + s); ok(d >= 6 && d <= 10.5, 'durée ' + d); return w + '/14 gagnées, ' + s.toFixed(2) + ' étoiles, ' + d.toFixed(1) + ' min ; ' + L.join(' ; ');
});
test('niveaux de robots et difficultés dans le bon ordre', () => {
  const run = (n, lv, d, L) => { const R = (L || B.MAP_IDS).map((m) => play(n, { carte: m, diff: d }, lv)); return { s: R.reduce((a, x) => a + x.r.coop.stars, 0) / R.length, w: R.filter((x) => x.r.coop.win).length }; }; const f = run(2, 'facile', 'normal'), F = run(2, 'fort', 'normal'), E = run(2, 'normal', 'facile', ['pont', 'ile']), D = run(2, 'facile', 'difficile', ['clairiere', 'tortue']); ok(F.w === 4 && F.s >= 2.25, 'forts ' + JSON.stringify(F)); ok(f.s < F.s, 'faciles ' + JSON.stringify(f)); ok(E.w === 2 && E.s > D.s, 'facile ' + JSON.stringify(E) + ' difficile ' + JSON.stringify(D)); return 'robots faciles ' + f.w + '/4, forts ' + F.w + '/4 (' + F.s + ' étoiles)';
});
test('relevé sous 4 Ko, même à 8 joueurs avec 56 monstres', () => { const st = sand(8, { carte: 'ile' }); st.M.slots.forEach((s, i) => tower(st, i, i % 7, { lv: 3, sp: 1 })); st.M.spots.forEach((s, i) => { st.spots[i] = { k: 0, hp: 50, m: 100, cd: 0, by: 'p0', id: i, paid: [0, 0, 0], at: 0 }; }); for (let i = 0; i < 56; i++) T.spawn(st, i % 12, 0, i * 0.4); for (let i = 0; i < 20; i++) st.loot.push({ id: 900 + i, x: 3.3, z: -4.4, v: 2, k: 0, t: 9 }); for (let i = 0; i < 5; i++) { st.pl['p' + i].rq = 0; inp(st, 'p' + i, { t: 'req', k: i, s: 3 }); } tick(st, 0.2); const n = Buffer.byteLength(JSON.stringify(g.snapshot(st, 'p0'))); ok(n < 4096 && big < 4096, n + ' o'); return 'pire cas ' + n + ' o, en partie ' + big + ' o'; });
test('aucune erreur avalée en route', () => ok(errors.length === 0, errors.slice(0, 3).join(' | ')));
console.log(N + ' vérifications, parties simulées en ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
process.exit(0);
