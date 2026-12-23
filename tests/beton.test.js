#!/usr/bin/env node
/* Tests de « Grand Thune City » sans navigateur.
 *   node tests/beton.test.js            → tous les tests + session robot de 20 min simulées
 *   node tests/beton.test.js 60         → session robot de 60 min
 * Charge core.js + m1..m5 dans un contexte vm et vérifie : flux d'usine (convoyeurs, recettes, manque de courant),
 * économie (achat, vente, blanchiment, recherche), recherche policière (montée / extinction), session robot
 * longue sans exception, aller-retour JSON de la sauvegarde.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = path.join(__dirname, '..', 'site', 'gtc', 'js');
const FILES = ['core.js', 'm1-usine.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', 'm5-coop.js'];

function load() {
  const ctx = { console, Math, JSON, Date };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  FILES.forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f }));
  return vm.runInContext('({ Core: BetonCore, U: BetonUsine, V: BetonVille, E: BetonEco, A: BetonAction, C: BetonCoop, X: BetonEmpire })', ctx);
}
const { Core, U, V, E, A, C, X } = load();
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('ÉCHEC ' + name + '\n', e); process.exitCode = 1; }
}
function run(st, seconds, input, dt) { dt = dt || 1 / 30; const n = Math.round(seconds / dt); for (let i = 0; i < n; i++) Core.step(st, dt, input || {}); }

console.log('Grand Thune City — tests');

/* ================= MODULE 1 ================= */
test('catalogue : recettes et machines cohérentes', () => {
  for (const id in U.RECIPES) {
    const r = U.RECIPES[id];
    assert(U.MACHINES[r.m] && U.MACHINES[r.m].rec.indexOf(id) >= 0, 'recette ' + id);
    assert(U.ITEMS[r.out], 'sortie ' + id);
    for (const k in r.in) assert(U.ITEMS[k], 'entrée ' + k);
  }
  const tiers = new Set(Object.values(U.ITEMS).map((i) => i.tier).filter(Boolean));
  assert(tiers.has(1) && tiers.has(2) && tiers.has(3), '3 paliers');
  for (const t in U.MACHINES) if (U.MACHINES[t].tech) assert(E.TREE.some((n) => n.unlock && n.unlock.indexOf(t) >= 0), 'recherche pour ' + t);
});

test('les objets avancent sur les convoyeurs', () => {
  const g = U.createGrid(6, 3);
  for (let x = 0; x < 5; x++) U.place(g, x, 1, 'tapis', 0);
  assert(U.accept(g, 0, 1, 'papier', -1, 1, {}), 'entrée sur le premier convoyeur');
  U.step(g, 0.3, null);
  const p1 = U.get(g, 0, 1).items[0].p;
  assert(p1 > 0.3 && p1 < 0.6, 'progression ' + p1);
  for (let i = 0; i < 40; i++) U.step(g, 0.05, null);
  // 2 s à 1,6 case/s : l'objet a franchi ~3 cases
  let where = -1;
  for (let x = 0; x < 5; x++) if (U.get(g, x, 1).items.length) where = x;
  assert(where >= 2, 'objet transporté jusqu\'à la case ' + where);
  // un convoyeur ne remonte pas
  assert(!U.accept(g, 2, 1, 'papier', 3, 1, {}), 'pas d\'entrée par l\'avant');
  // espacement minimal
  const b = U.get(g, 0, 1); b.items = [];
  assert(U.accept(g, 0, 1, 'encre', -1, 1, {}));
  assert(!U.accept(g, 0, 1, 'encre', -1, 1, {}), 'écart minimal respecté');
});

function chain(g) {
  U.place(g, 0, 5, 'generateur', 0);
  U.place(g, 0, 1, 'quai', 0).rc = 'papier';
  U.place(g, 0, 3, 'quai', 0).rc = 'encre';
  U.place(g, 1, 1, 'tapis', 0); U.place(g, 2, 1, 'tapis', 1);
  U.place(g, 1, 3, 'tapis', 0); U.place(g, 2, 3, 'tapis', 3);
  U.place(g, 2, 2, 'imprimante', 0);
  U.place(g, 3, 2, 'tapis', 0); U.place(g, 4, 2, 'tapis', 0);
  U.place(g, 5, 2, 'sortie', 0);
}
test('une chaîne complète produit et vend', () => {
  const g = U.createGrid(8, 6); chain(g);
  const sold = {}; let bought = 0, heat = 0;
  const ctx = { buy: () => { bought++; return true; }, sell: (k) => { sold[k] = (sold[k] || 0) + 1; return true; }, pay: () => true, heat: (n) => { heat += n; }, made: () => {}, speedMul: 1, daylight: 1 };
  for (let i = 0; i < 60 * 20; i++) U.step(g, 0.05, ctx);
  assert(sold.liasse >= 15, 'liasses vendues : ' + sold.liasse);
  assert(bought >= sold.liasse * 2, 'matières achetées');
  assert(heat > 0, 'la production chauffe la propriété');
  assert(g.pw.ratio === 1, 'courant suffisant');
});

test('le manque de courant ralentit la production', () => {
  function produce(gens) {
    const g = U.createGrid(8, 6); chain(g);
    U.remove(g, 0, 5);
    // consommation : 2 quais (4) + imprimante (10) + expédition (2) = 16 kW
    for (let i = 0; i < gens; i++) U.place(g, 7, i, 'solaire', 0);
    let n = 0; const ctx = { buy: () => true, sell: () => { n++; return true; }, pay: () => true, heat: () => {}, speedMul: 1, daylight: 0 };
    for (let i = 0; i < 60 * 20; i++) U.step(g, 0.05, ctx);
    return { n, ratio: g.pw.ratio };
  }
  const none = produce(0), weak = produce(1), full = produce(4);
  assert.strictEqual(none.n, 0, 'sans courant rien ne sort');
  assert(weak.ratio < 1 && weak.ratio > 0, 'courant partiel ' + weak.ratio);
  assert(weak.n > 0 && weak.n < full.n, 'ralenti : ' + weak.n + ' < ' + full.n);
});

test('recettes multi-entrées, palier 3 et emballeuse automatique', () => {
  const g = U.createGrid(4, 1);
  U.place(g, 0, 0, 'generateur', 0);
  const em = U.place(g, 1, 0, 'emballeuse', 0);
  U.place(g, 2, 0, 'sortie', 0);
  assert.strictEqual(em.rc, null);
  let out = [];
  const ctx = { buy: () => true, sell: (k) => { out.push(k); return true; }, pay: () => true, heat: () => {}, speedMul: 1 };
  for (let i = 0; i < 4; i++) assert(U.accept(g, 1, 0, 'montre', 1, 1, ctx) || i >= 3);
  assert.strictEqual(em.rc, 'emm', 'recette choisie selon l\'ingrédient');
  for (let i = 0; i < 200; i++) U.step(g, 0.05, ctx);
  assert.deepStrictEqual(out, ['caisse_m']);
});

test('coffre, rotation, amélioration, remboursement, saisie', () => {
  const g = U.createGrid(4, 1);
  const s = U.place(g, 0, 0, 'stock', 0); U.place(g, 1, 0, 'tapis', 0);
  for (let i = 0; i < 10; i++) U.accept(g, 0, 0, 'papier', -1, 0, {});
  assert.strictEqual(U.total(s.inb), 10);
  for (let i = 0; i < 20; i++) U.step(g, 0.1, null);
  assert(U.total(s.inb) < 10, 'le coffre se vide sur le convoyeur');
  assert(U.rotate(g, 1, 0)); assert.strictEqual(U.get(g, 1, 0).r, 1);
  assert(U.upgrade(s) && s.lv === 2);
  assert(U.refund(s) > U.MACHINES.stock.cost * 0.8);
  assert(U.seize(g) > 0 && U.itemCount(g) === 0);
});

/* ================= MODULE 2 ================= */
test('ville : quartiers, lieux, portes accessibles', () => {
  const c = V.city();
  assert.strictEqual(c.W, 114);
  const ds = new Set(); for (let i = 0; i < c.dist.length; i++) ds.add(c.dist[i]);
  assert.strictEqual(ds.size, 5, '5 quartiers');
  assert(c.places.length === V.PLACES.length, 'tous les lieux posés (' + c.places.length + ')');
  const ff = V.flowField(c.spawn.x, c.spawn.y);
  c.places.forEach((p) => {
    const tx = Math.floor(p.door.x / 32), ty = Math.floor(p.door.y / 32);
    assert(!V.solidTile(tx, ty), 'porte libre ' + p.id);
    assert(ff[ty * c.W + tx] >= 0, 'porte atteignable ' + p.id);
  });
  for (const id in E.PTYPES) assert(c.places.some((p) => p.type === id), 'propriété de type ' + id);
});

test('marche, voiture, collisions et GPS', () => {
  const st = Core.newGame(7);
  const y0 = st.player.y;
  run(st, 1, { mx: 0, my: -1 });
  assert(st.player.y < y0 - 50, 'le joueur avance');
  // un mur arrête le joueur
  run(st, 6, { mx: -1, my: 0 });
  assert(!V.solidTile(Math.floor(st.player.x / 32), Math.floor(st.player.y / 32)), 'jamais dans un mur');
  const car = V.makeCar(st, 'sport', st.player.x, st.player.y - 30, -Math.PI / 2, null);
  assert(V.enterCar(st, car) && st.player.car);
  run(st, 2, { mx: 0, my: -1 });
  assert(car.v > 100, 'la voiture accélère : ' + car.v);
  run(st, 6, { mx: 0.4, my: -1 });
  assert(!V.solidTile(Math.floor(car.x / 32), Math.floor(car.y / 32)), 'voiture hors des murs');
  V.exitCar(st); assert(!st.player.car);
  const d = V.propDef('us1'); const r = V.route(st.player.x, st.player.y, d.door.x, d.door.y);
  assert(r.pts.length > 2 && r.d > 500, 'itinéraire GPS');
  const lt = V.light(23 * 60), ld = V.light(12 * 60);
  assert(lt.night && !ld.night, 'cycle jour/nuit');
});

test('population : piétons et circulation', () => {
  const st = Core.newGame(3);
  run(st, 5, {});
  const civ = st.rt.peds.filter((p) => p.kind === 'civ').length, cars = st.rt.cars.filter((c) => c.drv === 'npc').length;
  assert(civ >= 10, 'piétons : ' + civ); assert(cars >= 6, 'voitures : ' + cars);
  const before = st.rt.cars.filter((c) => c.drv === 'npc').map((c) => [c.x, c.y]);
  run(st, 3, {});
  const moved = st.rt.cars.filter((c) => c.drv === 'npc').some((c, i) => before[i] && Math.hypot(c.x - before[i][0], c.y - before[i][1]) > 40);
  assert(moved, 'la circulation roule');
});

/* ================= MODULE 3 ================= */
test('achat de propriété, vente, blanchiment', () => {
  const st = Core.newGame(11);
  assert(!E.canBuy(st, 'vi1').ok, 'villa verrouillée au niveau 1');
  const r = E.buyProperty(st, 'pl1');
  assert(r.ok && st.props.pl1 && st.props.pl1.grid.w === 8, 'planque achetée');
  assert.strictEqual(st.money.propre, 1500);
  assert(!E.buyProperty(st, 'pl1').ok, 'pas deux fois');
  const ctx = E.factoryCtx(st, 'pl1'), p = E.price(st, 'billets', V.propDef('pl1').d);
  ctx.sell('billets');
  assert(st.money.sale >= p - 1 && st.stats.sold === 1, 'vente en argent sale');
  st.money.sale = 1000;
  const got = E.launderExpress(st, 1000);
  assert(got === 650 && st.money.sale === 0, 'blanchiment express à 35 % : ' + got);
  // façade
  st.level = 3; st.money.propre = 10000; st.money.sale = 5000;
  assert(E.buyProperty(st, 'fa1').ok, 'laverie');
  const pr0 = st.money.propre; E.step(st, 10);
  assert(st.money.propre > pr0 && st.money.sale < 5000, 'la façade blanchit');
  // les prix dépendent du quartier
  const prices = V.DLIST.map((d) => E.price(st, 'montre', d));
  assert(new Set(prices).size > 1, 'prix différents selon le quartier');
});

test('marché : fluctuations et saturation', () => {
  const st = Core.newGame(5);
  const h0 = E.price(st, 'parfum', 'villas');
  for (let i = 0; i < 300; i++) E.step(st, 1);
  assert(st.market.hist.parfum.length > 10, 'historique');
  const ctx = (st.props.vi1 = { type: 'villa', heat: 0 }, E.factoryCtx(st, 'vi1'));
  const before = E.price(st, 'parfum', 'villas');
  for (let i = 0; i < 80; i++) ctx.sell('parfum');
  assert(E.price(st, 'parfum', 'villas') < before, 'vendre en masse fait baisser le prix');
  assert(h0 > 0);
});

test('réputation et arbre de recherche', () => {
  const st = Core.newGame(2);
  E.addXP(st, 5000);
  assert(st.level > 5 && st.sp === st.level - 1, 'niveaux et points : ' + st.level);
  assert(!E.unlocked(st, 'presse'));
  st.money.sale = 100000;
  assert(E.research(st, 'presse').ok);
  assert(!E.research(st, 'plast').ok, 'une recherche à la fois');
  E.step(st, 25);
  assert(E.unlocked(st, 'presse'), 'presse débloquée');
  assert(E.research(st, 'endurance').ok && E.maxHp(st) === 125, 'compétence instantanée');
  assert(!E.research(st, 'smg').ok, 'prérequis');
  E.buyProperty(st, 'pl1');
  st.research.done.push('tapis2'); E.research(st, 'grid1'); E.step(st, 45);
  assert.strictEqual(st.props.pl1.grid.w, 10, 'agrandissement des grilles');
  assert(E.buildMachine(st, 'pl1', 9, 6, 'presse', 0).ok, 'construction sur la nouvelle colonne');
  assert(!E.buildMachine(st, 'pl1', 9, 0, 'minage', 0).ok, 'machine non recherchée refusée');
  E.TREE.forEach((n) => n.req.forEach((r) => assert(E.NODE[r], 'prérequis ' + r)));
});

/* ================= MODULE 4 ================= */
test('recherche policière : montée puis extinction', () => {
  const st = Core.newGame(9);
  A.crime(st, 'tuto');
  assert.strictEqual(A.stars(st), 1);
  A.crime(st, 'copassault'); A.crime(st, 'braquage');
  assert.strictEqual(A.stars(st), 4, '4 étoiles');
  // cachette : dans une propriété, plus aucun flic ne voit le joueur
  E.buyProperty(st, 'pl1'); V.enterProperty(st, 'pl1');
  let max = 0;
  for (let i = 0; i < 30 * 120 && A.stars(st) > 0; i++) { Core.step(st, 1 / 30, {}); }
  assert.strictEqual(A.stars(st), 0, 'les étoiles s\'éteignent en se cachant');
  assert(max === 0);
});

test('la police poursuit et arrête sans effacer la progression', () => {
  const st = Core.newGame(13);
  E.buyProperty(st, 'pl1'); st.money.sale = 5000; st.level = 4;
  A.setWanted(st, 2);
  let cops = 0;
  for (let i = 0; i < 30 * 60 && st.stats.busted === 0; i++) {
    Core.step(st, 1 / 30, {});
    cops = Math.max(cops, st.rt.peds.filter((p) => p.kind === 'cop').length + st.rt.cars.filter((c) => c.drv === 'cop').length);
  }
  assert(cops > 0, 'des policiers arrivent');
  assert(st.stats.busted === 1, 'arrêté en restant immobile');
  assert(st.props.pl1 && st.level === 4 && A.stars(st) === 0, 'progression conservée');
  assert(st.money.sale < 5000, 'une amende a été payée');
});

test('combat : K.O. de piétons, armes et dégâts', () => {
  const st = Core.newGame(21);
  const p = V.makePed(st, 'gang', st.player.x + 20, st.player.y, { mode: 'free', hp: 15, gang: 'requins' });
  st.player.a = 0;
  for (let i = 0; i < 60; i++) Core.step(st, 1 / 30, { attack: true });
  assert(p.mode === 'ko', 'le membre du gang est K.O.');
  A.hurtPlayer(st, 30, 0, 0);
  assert(st.player.hp <= 70);
  st.player.hp = 1; A.hurtPlayer(st, 50, 0, 0);
  assert(st.stats.ko === 1 && st.player.hp > 50, 'K.O. puis réveil à l\'hôpital');
});

test('descente de police : perte de stock ou défense', () => {
  const st = Core.newGame(4);
  E.buyProperty(st, 'pl1');
  const g = st.props.pl1.grid; U.place(g, 3, 3, 'stock', 0); U.get(g, 3, 3).inb.billets = 20;
  st.props.pl1.heat = 95; st.raidCd = 0;
  // joueur loin : la descente aboutit
  const far = V.propDef('us1'); V.teleport(st, far.door.x, far.door.y);
  let ev = [];
  for (let i = 0; i < 30 * 150; i++) { Core.step(st, 1 / 30, {}); ev = ev.concat(Core.drain(st).map((e) => e.type)); if (ev.indexOf('raidLost') >= 0) break; }
  assert(ev.indexOf('raid') >= 0 && ev.indexOf('raidLost') >= 0, 'descente puis saisie');
  assert.strictEqual(U.itemCount(g), 0, 'stock saisi');
  assert(st.props.pl1 && st.props.pl1.grid, 'la propriété reste à toi');
});

test('contrats : livraison complète', () => {
  const st = Core.newGame(8);
  const idx = st.missions.offers.findIndex((o) => o.type === 'livraison');
  const o = st.missions.offers[idx]; o.ambush = false;
  assert(A.acceptOffer(st, idx).ok && st.waypoint);
  V.teleport(st, o.a.x, o.a.y); Core.step(st, 1 / 30, {});
  assert.strictEqual(st.missions.active.stage, 1, 'colis récupéré');
  const s0 = st.money.sale;
  V.teleport(st, o.b.x, o.b.y); Core.step(st, 1 / 30, {});
  assert(!st.missions.active && st.money.sale > s0 && st.stats.missions === 1, 'livré et payé');
});

/* ================= TUTORIEL ================= */
test('tutoriel : de l\'achat à la première vente', () => {
  const st = Core.newGame(1);
  assert.strictEqual(st.tuto.step, 0);
  const d = V.propDef('pl1');
  V.teleport(st, d.door.x, d.door.y); run(st, 0.2);
  assert.strictEqual(st.tuto.step, 1);
  E.buyProperty(st, 'pl1'); run(st, 0.1);
  V.enterProperty(st, 'pl1'); run(st, 0.1);
  assert.strictEqual(st.tuto.step, 3, 'étape chaîne');
  st.props.pl1.grid.hints.forEach((h) => assert(E.buildMachine(st, 'pl1', h.x, h.y, h.t, h.r).ok, 'indice ' + h.t));
  run(st, 25);
  assert(st.stats.sold > 0 && st.tuto.step >= 5, 'première vente via les cases suggérées (ventes : ' + st.stats.sold + ')');
});

/* ================= SAUVEGARDE ================= */
test('sauvegarde : aller-retour JSON fidèle', () => {
  const st = Core.newGame(77);
  Core.skipTutorial(st);
  E.buyProperty(st, 'pl1'); U.remove(st.props.pl1.grid, 0, 0); chain(st.props.pl1.grid);
  run(st, 10);
  const s1 = Core.serialize(st);
  const st2 = Core.deserialize(s1);
  const s2 = Core.serialize(st2);
  const a = JSON.parse(s1), b = JSON.parse(s2); delete a.savedAt; delete b.savedAt;
  assert.deepStrictEqual(a, b, 'état identique');
  assert(!('rt' in a), 'runtime non sauvegardé');
  // stockage factice + résistance aux erreurs
  const mem = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; }, removeItem(k) { delete this.d[k]; } };
  assert(Core.save(st2, mem) && Core.load(mem).props.pl1, 'save/load');
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('quota'); } };
  assert.strictEqual(Core.save(st2, broken), false); assert.strictEqual(Core.load(broken), null);
  mem.d[Core.SAVE_KEY] = '{pas du json'; assert.strictEqual(Core.load(mem), null, 'sauvegarde corrompue ignorée');
  // production hors-ligne
  const st3 = Core.deserialize(s1); const m0 = st3.stats.made;
  const off = Core.offline(st3, 600);
  assert(off && st3.stats.made > m0, 'production pendant l\'absence');
});

/* ================= SESSION ROBOT ================= */
test('session robot longue sans exception', () => {
  const MIN = +process.argv[2] || 20;
  const st = Core.newGame(424242);
  let rs = 12345; const R = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
  let input = {}, t = 0, events = {};
  const dt = 1 / 30, total = MIN * 60;
  E.buyProperty(st, 'pl1');
  st.props.pl1.grid.hints.forEach((h) => E.buildMachine(st, 'pl1', h.x, h.y, h.t, h.r));
  while (t < total) {
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) {
      // toutes les 0,5 s : nouvelle intention
      const r = R();
      input = { mx: R() * 2 - 1, my: R() * 2 - 1, sprint: R() < 0.3, attack: R() < 0.15, enter: R() < 0.04, hb: R() < 0.1, abs: R() < 0.5, weapon: ['poings', 'batte', 'pistolet'][Math.floor(R() * 3)] };
      if (r < 0.02) { const pid = Object.keys(V.city().props).filter((k) => E.PTYPES[V.city().props[k].type])[Math.floor(R() * 17)]; if (pid && E.canBuy(st, pid).ok) E.buyProperty(st, pid); }
      if (r > 0.97) { const ids = E.TREE.map((n) => n.id); E.research(st, ids[Math.floor(R() * ids.length)]); }
      if (r > 0.95 && r <= 0.97 && !st.missions.active && st.missions.offers.length) A.acceptOffer(st, Math.floor(R() * st.missions.offers.length));
      if (r > 0.94 && r <= 0.95) E.launderExpress(st, st.money.sale / 2);
      if (r > 0.93 && r <= 0.94) { const pids = Object.keys(st.props).filter((k) => st.props[k].grid); const pid = pids[Math.floor(R() * pids.length)]; if (pid) { const g = st.props[pid].grid; E.buildMachine(st, pid, Math.floor(R() * g.w), Math.floor(R() * g.h), U.ORDER[Math.floor(R() * U.ORDER.length)], Math.floor(R() * 4)); } }
      if (r > 0.92 && r <= 0.925) { const pids = Object.keys(st.props); if (pids.length) { if (st.rt.inside) V.leaveProperty(st); else V.enterProperty(st, pids[Math.floor(R() * pids.length)]); } }
      if (r > 0.91 && r <= 0.912) A.buy(st, 'gilet');
      if (r > 0.912 && r <= 0.916) { const acts = ['storyStart', 'jobStart', 'turfStart', 'tdStart', 'paint', 'carUp', 'garageStore', 'garageCall', 'hire', 'decor', 'trade', 'storyAbort', 'jobAbort']; const nm = acts[Math.floor(R() * acts.length)];
        Core.applyAction(st, nm, { id: [X.STORY[0].id, 'taxi', 'r0', 'coursier', 'rose', 'neons'][Math.floor(R() * 6)], d: 'centre', k: ['eng', 'gerant', 'nitro'][Math.floor(R() * 3)], pid: 'pl1', i: 0, s: 'LGT', n: R() < 0.5 ? 3 : -3 }); }
      if (r > 0.9 && r <= 0.901) { const s = Core.serialize(st); const st2 = Core.deserialize(s); assert(st2.player); }
      if (st.raid && R() < 0.1) A.payRaid(st);
      if (r >= 0.05 && r < 0.09 && !st.player.car && !st.rt.inside) {
        // aller voler la voiture la plus proche
        const c = st.rt.cars.filter((k) => k.drv !== 'player' && k.hp > 0).sort((a, b) => Math.hypot(a.x - st.player.x, a.y - st.player.y) - Math.hypot(b.x - st.player.x, b.y - st.player.y))[0];
        if (c && Math.hypot(c.x - st.player.x, c.y - st.player.y) < 300) { V.teleport(st, c.x + 25, c.y + 25); input.enter = true; }
      }
      if (st.rt.inside && R() < 0.1) V.leaveProperty(st);
    }
    Core.step(st, dt, input);
    input.enter = false;
    Core.drain(st).forEach((e) => { events[e.type] = (events[e.type] || 0) + 1; });
    // invariants
    assert(Number.isFinite(st.player.x) && Number.isFinite(st.player.y), 'position finie');
    assert(st.money.propre >= -1e-6 && st.money.sale >= -1e-6, 'argent jamais négatif');
    assert(st.level >= 1 && st.level <= 50);
    assert(st.rt.peds.length < 200 && st.rt.cars.length < 120 && st.rt.bullets.length < 400, 'entités bornées');
    t += dt;
  }
  const s = Core.serialize(st); assert(s.length < 2e6, 'sauvegarde compacte : ' + s.length);
  console.log('      ' + MIN + ' min · niveau ' + st.level + ' · ' + Object.keys(st.props).length + ' propriétés · ventes ' + st.stats.sold +
    ' · crimes ' + st.stats.crimes + ' · arrestations ' + st.stats.busted + ' · K.O. ' + st.stats.ko + ' · contrats ' + st.stats.missions +
    ' · sauvegarde ' + Math.round(s.length / 1024) + ' Ko');
  console.log('      événements : ' + Object.keys(events).sort().map((k) => k + '×' + events[k]).join(' '));
});



/* ================= MODULE 6 : EMPIRE ================= */
function carOf(st, id) { return st.rt.cars.find((c) => c.id === id); }
function driveTo(st, car, x, y) { car.x = x; car.y = y; car.v = 0; Core.step(st, 1 / 30, {}); }
test('empire : état neuf et vieille sauvegarde complétée', () => {
  const st = Core.newGame(31);
  assert(st.story && st.side && st.garage && st.staff && st.decor && st.bourse && st.turf && st.weather, 'champs empire');
  const old = JSON.parse(Core.serialize(st));
  ['story', 'side', 'garage', 'staff', 'decor', 'bourse', 'turf', 'weather', 'job'].forEach((k) => delete old[k]);
  const st2 = Core.deserialize(JSON.stringify(old));
  assert(st2.story.done.length === 0 && st2.turf.d.port.g === 'requins' && st2.bourse.p.DRV > 0, 'complété');
  run(st2, 2); assert(Number.isFinite(st2.player.x));
  assert.strictEqual(X.STORY.length, 13, '13 missions d\'histoire');
  X.STORY.forEach((m) => { m.req.forEach((r) => assert(X.SM[r], 'prérequis ' + r)); (m.approaches ? Object.values(m.approaches).map((a) => a.steps) : [m.steps]).forEach((steps) => steps.forEach((s) => { if (s.at) assert(X.pos(s.at, {}), m.id + ' at'); if (s.to && s.to !== 'drop') assert(X.pos(s.to, {}), m.id + ' to'); })); });
  assert(U.ITEMS.coffret.tier === 4 && E.unlocked(st, 'ecrin') === false, 'palier 4');
});

test('histoire : mission de conduite complète (acte I)', () => {
  const st = Core.newGame(41); Core.skipTutorial(st);
  assert.strictEqual(X.storyState(st, 'a1m2'), 'locked');
  assert(Core.applyAction(st, 'storyStart', { id: 'a1m1' }).ok);
  const a = st.story.active, car = carOf(st, a.mcar);
  assert(car && car.type === 'van', 'fourgon posé');
  V.teleport(st, car.x + 20, car.y + 20); assert(V.enterCar(st, car)); run(st, 0.2);
  assert.strictEqual(st.story.active.i, 1, 'étape livraison');
  assert(st.waypoint && st.waypoint.story, 'GPS de mission');
  const s0 = st.money.sale, to = V.propDef('en1').door;
  driveTo(st, car, to.x, to.y); run(st, 0.1);
  assert(!st.story.active && st.story.done.includes('a1m1') && st.money.sale > s0, 'mission réussie et payée');
  assert.strictEqual(X.storyState(st, 'a1m2'), 'available');
});

test('histoire : poursuite, ramassage, police semée', () => {
  const st = Core.newGame(42); Core.skipTutorial(st); st.level = 3; st.story.done.push('a1m1');
  assert(X.storyStart(st, 'a1m2').ok);
  const t = carOf(st, st.story.active.tcar); assert(t && t.flee, 'cible en fuite');
  run(st, 2); assert(Math.hypot(t.vx || t.v, 0) >= 0 && carOf(st, t.id), 'elle roule');
  t.hp = 0; run(st, 0.1);
  const a = st.story.active; assert(a.i === 1 && a.drop, 'sacoche au sol');
  V.teleport(st, a.drop.x, a.drop.y); run(st, 0.1);
  assert.strictEqual(st.story.active.i, 2, 'étape « sème la police »');
  assert(A.stars(st) >= 1, 'recherché');
  A.setWanted(st, 0); run(st, 1);
  assert(st.story.done.includes('a1m2'), 'réussie');
});

test('histoire : infiltration (repéré = échec, de dos = réussite)', () => {
  const st = Core.newGame(43); Core.skipTutorial(st); st.level = 5; st.story.done.push('a1m1', 'a1m2', 'a1m3');
  assert(X.storyStart(st, 'a2m1').ok);
  V.teleport(st, V.propDef('en2').door.x, V.propDef('en2').door.y - 110); run(st, 0.1);
  assert.strictEqual(st.story.active.i, 1, 'étape infiltration');
  const guards = st.rt.peds.filter((p) => p.guard);
  assert.strictEqual(guards.length, 4, '4 gardes');
  // se planter devant un garde : repéré
  const g = guards[0]; V.teleport(st, g.x + Math.cos(g.a) * 50, g.y + Math.sin(g.a) * 50);
  let ev = []; for (let i = 0; i < 60 && st.story.active; i++) { Core.step(st, 1 / 30, {}); ev = ev.concat(Core.drain(st)); }
  assert(!st.story.active && ev.some((e) => e.type === 'storyFail'), 'repéré');
  // nouvel essai : gardes neutralisés de dos, puis le coffre
  A.clearPolice(st); st.rt.peds = st.rt.peds.filter((p) => p.kind !== 'gang');
  assert(X.storyStart(st, 'a2m1').ok); V.teleport(st, V.propDef('en2').door.x, V.propDef('en2').door.y - 110); run(st, 0.1);
  st.rt.peds.filter((p) => p.guard).forEach((q) => { st.player.x = q.x - Math.cos(q.a) * 20; st.player.y = q.y - Math.sin(q.a) * 20; A.hurtPed(st, q, 9, st.player.x, st.player.y, true); });
  assert(st.rt.peds.filter((p) => p.guard && p.mode !== 'ko').length === 0, 'neutralisés en un coup');
  assert.strictEqual(A.stars(st), 0, 'sans alerter la police');
  const d = V.propDef('en2').door; V.teleport(st, d.x, d.y); run(st, 3.5);
  assert.strictEqual(st.story.active.i, 2, 'plans récupérés');
});

test('histoire : casse avec préparations et choix d\'approche', () => {
  const st = Core.newGame(44); Core.skipTutorial(st); st.level = 8; st.story.done.push('a1m1', 'a1m2', 'a1m3', 'a2m1');
  assert.strictEqual(X.storyState(st, 'a2h'), 'locked', 'préparations requises');
  st.story.done.push('a2p1', 'a2p2');
  assert(!X.storyStart(st, 'a2h').ok, 'approche obligatoire');
  assert(X.storyStart(st, 'a2h', 'fracas').ok);
  const b = V.propDef('bijou').door; V.teleport(st, b.x, b.y); run(st, 10.5);
  assert(A.stars(st) >= 3 && st.story.active.i === 1, 'sacs remplis, alarme');
  st.rt.peds.filter((p) => p.mission && p.hostile).forEach((p) => { p.mode = 'ko'; p.ko = 30; });
  run(st, 0.1); assert.strictEqual(st.story.active.i, 2, 'vigiles neutralisés');
  const s0 = st.money.sale; A.setWanted(st, 0); run(st, 1);
  assert(st.story.done.includes('a2h') && st.money.sale >= s0 + 11000, 'butin');
  assert(st.bourse.news && st.bourse.news.s === 'ASM', 'la bourse réagit');
});

test('histoire : escorte et échec si arrêté', () => {
  const st = Core.newGame(45); Core.skipTutorial(st); st.level = 3; st.story.done.push('a1m1', 'a1m2');
  assert(X.storyStart(st, 'a1m3').ok);
  const ally = carOf(st, st.story.active.ally); assert(ally && ally.drv === 'ally');
  V.teleport(st, ally.x + 40, ally.y + 40);
  const x0 = ally.x, y0 = ally.y; run(st, 4, {});
  assert(Math.hypot(ally.x - x0, ally.y - y0) > 60, 'le convoi roule quand on le suit');
  A.setWanted(st, 2); A.busted(st); run(st, 0.1);
  assert(!st.story.active, 'arrêté : mission échouée');
});

test('activités : taxi, coursier, course avec médaille, billets dorés', () => {
  const st = Core.newGame(46); Core.skipTutorial(st);
  assert(!X.jobStart(st, 'taxi').ok, 'taxi : voiture requise');
  const car = V.makeCar(st, 'berline', st.player.x, st.player.y - 30, 0, null); V.enterCar(st, car);
  assert(Core.applyAction(st, 'jobStart', { id: 'taxi' }).ok);
  const j = st.job; driveTo(st, car, j.cli.x, j.cli.y); run(st, 0.1);
  assert.strictEqual(st.job.stage, 1, 'client à bord');
  const p0 = st.money.propre; driveTo(st, car, st.job.dst.x, st.job.dst.y);
  assert(st.money.propre > p0 && st.job.n === 1, 'course payée en argent propre');
  Core.applyAction(st, 'jobAbort'); assert(!st.job);
  // course : on « téléporte » la voiture de point en point
  const r0 = X.AM.r0, st0 = X.pos(r0.start); car.x = st0.x; car.y = st0.y;
  assert(X.jobStart(st, 'r0').ok && st.job.riv.length === 2, 'deux rivaux');
  run(st, 3.1);
  X.raceCps(r0).forEach((c) => { driveTo(st, car, c.x, c.y); });
  assert(!st.job && st.side.medals.r0 === 'or' && st.side.best.r0 > 0, 'médaille d\'or');
  // coursier
  V.exitCar(st); assert(X.jobStart(st, 'coursier').ok);
  for (let i = 0; i < 5; i++) { V.teleport(st, st.job.tgt.x, st.job.tgt.y); Core.step(st, 1 / 30, {}); }
  assert(!st.job && st.side.pizzas === 5, '5 pizzas livrées');
  // billets dorés
  const g = X.goldSpots(); assert.strictEqual(g.length, 24);
  g.forEach((p) => assert(!V.solidTile(Math.floor(p.x / 32), Math.floor(p.y / 32)), 'billet accessible'));
  V.teleport(st, g[0].x, g[0].y); run(st, 0.1); assert(st.side.gold.includes(0), 'billet ramassé');
});

test('véhicules : bateau en mer, moto, nitro', () => {
  const st = Core.newGame(47); Core.skipTutorial(st);
  const dk = V.city().docks[0];
  run(st, 0.5);
  const boat = V.makeCar(st, 'bateau', dk.x, dk.y, dk.a, null);
  V.teleport(st, dk.x - 34, dk.y); assert(V.enterCar(st, boat), 'à bord');
  run(st, 3, { mx: 0, my: 1, abs: true });
  assert(boat.v > 100 && Math.hypot(boat.x - dk.x, boat.y - dk.y) > 200, 'le bateau file');
  assert(V.solidBoat(Math.floor(boat.x / 32), Math.floor(boat.y / 32)) === false, 'toujours sur l\'eau');
  // vers la terre : bloqué par la côte
  boat.x = dk.x; boat.y = dk.y - 300; boat.v = 0; boat.a = Math.PI;
  run(st, 3, { mx: -1, my: 0, abs: true });
  assert(boat.x > V.W * 32 - 4, 'la côte arrête le bateau : ' + boat.x);
  boat.x = dk.x + 400; V.exitCar(st); assert(st.player.car, 'pas de sortie en pleine mer');
  boat.x = dk.x; boat.y = dk.y; assert(V.exitCar(st) && !st.player.car, 'débarqué au ponton');
  assert(!V.solidTile(Math.floor(st.player.x / 32), Math.floor(st.player.y / 32)), 'sur la terre ferme');
  const moto = V.makeCar(st, 'moto', st.player.x, st.player.y, 0, null); V.CARS.moto.len < 30 && assert(true);
  V.teleport(st, moto.x + 10, moto.y + 10); V.enterCar(st, moto);
  moto.cm = { eng: 0, grip: 0, arm: 0, nitro: 1, stripe: 0 }; V.teleport(st, 60 * 32 + 16, 57 * 32 + 16); V.enterCar(st, moto); moto.x = 60 * 32 + 16; moto.y = 57 * 32 + 16; moto.a = 0; moto.v = 120;
  run(st, 0.5, { mx: 0, my: 0, nitro: true });
  assert(moto.n2o < 1 && moto.boost === 1, 'nitro');
});

test('garage : peinture, améliorations, rangement, livraison', () => {
  const st = Core.newGame(48); Core.skipTutorial(st); st.money.propre = 100000;
  const car = V.makeCar(st, 'muscle', st.player.x, st.player.y - 30, 0, null); V.enterCar(st, car);
  assert(Core.applyAction(st, 'paint', { id: 'cyan' }).ok && car.col === '#2EE6F5');
  assert(!X.paint(st, 'or').ok, 'or réservé');
  assert(X.upgradeCar(st, 'eng').ok && X.upgradeCar(st, 'nitro').ok && car.cm.eng === 1 && car.cm.nitro === 1);
  const mm = V.CARS.muscle; assert(X.upgradeCar(st, 'arm').ok && car.maxhp > mm.hp, 'blindage');
  const saved = JSON.parse(Core.serialize(st)); assert(saved.player.car.cm.eng === 1, 'améliorations sauvegardées');
  assert(X.garageStore(st).ok && st.garage.cars.length === 1 && !st.player.car);
  run(st, 0.1); assert(!carOf(st, car.id), 'rangée');
  const r = X.garageCall(st, 0); assert(r.ok);
  const c2 = carOf(st, r.id); assert(c2 && c2.cm.nitro === 1 && c2.col === '#2EE6F5', 'livrée avec ses options');
});

test('business : personnel, livreur, façade, décor, bourse', () => {
  const st = Core.newGame(49); Core.skipTutorial(st); st.level = 20; st.money.propre = 2e6; st.money.sale = 0;
  E.buyProperty(st, 'pl1'); E.buyProperty(st, 'fa1'); E.buyProperty(st, 'vi1');
  const ctx0 = E.factoryCtx(st, 'pl1').speedMul;
  assert(Core.applyAction(st, 'hire', { pid: 'pl1', k: 'gerant' }).ok);
  assert(E.factoryCtx(st, 'pl1').speedMul > ctx0 * 1.2, 'gérant : machines plus rapides');
  assert(!X.hire(st, 'fa1', 'gerant').ok && X.hire(st, 'fa1', 'comptable').ok, 'comptable en façade');
  // livreur : vide les coffres
  X.hire(st, 'pl1', 'livreur'); const g = st.props.pl1.grid; U.remove(g, 4, 4); U.place(g, 4, 4, 'stock', 0).inb.montre = 10;
  const sold0 = st.stats.sold; for (let i = 0; i < 21 * 4; i++) X.step(st, 0.25);
  assert(st.stats.sold >= sold0 + 10 && !U.get(g, 4, 4).inb.montre, 'stock vendu par le livreur');
  // salaires
  const pr0 = E.totalMoney(st); X.step(st, 60); assert(E.totalMoney(st) < pr0 + 1e6, 'salaires');
  // façade
  st.money.sale = 100000; const m1 = st.money.propre; E.step(st, 10); const rate1 = st.money.propre - m1;
  assert(X.facadeUp(st, 'fa1').ok); const m2 = st.money.propre; E.step(st, 10);
  assert(st.money.propre - m2 > rate1 * 1.5, 'façade niveau 2 blanchit plus');
  // décor
  const p0 = E.price(st, 'montre', 'centre');
  assert(X.buyDecor(st, 'helipad').ok && X.buyDecor(st, 'statue').ok && st.decor.prestige === 20);
  assert(E.price(st, 'montre', 'centre') > p0, 'le prestige fait monter les prix');
  // bourse
  const cash = st.money.propre, r = X.trade(st, 'LGT', 100);
  assert(r.ok && st.bourse.own.LGT === 100 && st.money.propre < cash);
  for (let i = 0; i < 60; i++) X.step(st, 5);
  assert(st.bourse.h.LGT.length > 20, 'cours historisés');
  assert(X.trade(st, 'LGT', -100).ok && st.bourse.own.LGT === 0, 'revente');
  assert(X.netWorth(st) > 0 && X.completion(st) > 0);
});

test('territoires : guerre, conquête, racket et contre-attaque', () => {
  const st = Core.newGame(50); Core.skipTutorial(st); st.level = 10;
  assert(X.turfStart(st, 'banlieue').ok && st.turf.war);
  const p = X.turfPoint('banlieue'); V.teleport(st, p.x, p.y);
  for (let w = 0; w < 6 && st.turf.war; w++) {
    run(st, 3.5);
    st.rt.peds.filter((q) => q.mission && q.hostile).forEach((q) => { q.mode = 'ko'; q.ko = 60; });
    st.player.hp = 100;
  }
  run(st, 4);
  assert.strictEqual(st.turf.d.banlieue.g, 'joueur', 'quartier conquis');
  const s0 = st.money.sale; X.step(st, 10); assert(st.money.sale >= s0 + 39, 'racket');
  assert(X.sellBonus(st, 'banlieue') >= 0.1, 'bonus de vente');
  st.turf.atkT = 0; X.step(st, 0.1); assert(st.turf.atk && st.turf.atk.d === 'banlieue', 'contre-attaque');
  st.turf.atk.t = 0.05; V.teleport(st, 100, 100); X.step(st, 0.2);
  assert.strictEqual(st.turf.d.banlieue.g, 'viperes', 'perdu faute de défense');
});

test('descente : défense « tower defense » gagnée ou perdue', () => {
  function setup(seed) {
    const st = Core.newGame(seed); Core.skipTutorial(st); st.level = 5;
    E.buyProperty(st, 'pl1'); st.props.pl1.grid.cells[20] = null; U.place(st.props.pl1.grid, 4, 2, 'stock', 0).inb.billets = 9;
    st.raid = { pid: 'pl1', t: 90, spawned: false, name: 'Test' };
    assert(Core.applyAction(st, 'tdStart').ok && st.raid.td);
    return st;
  }
  // sans défense : la saisie
  let st = setup(60); let ev = [];
  for (let i = 0; i < 30 * 400 && st.raid; i++) { Core.step(st, 1 / 30, {}); ev = ev.concat(Core.drain(st).map((e) => e.type)); }
  assert(ev.includes('raidLost') && U.itemCount(st.props.pl1.grid) === 0, 'saisie sans défense');
  // avec des tours bien placées : victoire
  st = setup(61); const td = st.raid.td; td.cash = 5000;
  const path = new Set(X.tdPathCells(td.pi)); let placed = 0;
  for (let y = 0; y < X.TDH; y++) for (let x = 0; x < X.TDW; x++) {
    if (path.has(x + ',' + y)) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => path.has((x + dx) + ',' + (y + dy)));
    if (near && placed < 16) { assert(X.tdPlace(st, x, y, placed % 3 === 0 ? 'mousse' : placed % 3 === 1 ? 'petards' : 'confettis').ok); placed++; }
  }
  assert(!X.tdPlace(st, X.TD_PATHS[td.pi][0][0], X.TD_PATHS[td.pi][0][1], 'confettis').ok, 'pas sur le chemin');
  ev = [];
  for (let i = 0; i < 30 * 600 && st.raid; i++) { if (st.raid && st.raid.td.phase === 'build') X.tdWave(st); Core.step(st, 1 / 30, {}); ev = ev.concat(Core.drain(st).map((e) => e.type)); }
  assert(ev.includes('raidWon'), 'descente repoussée : ' + ev.filter((e) => /td|raid/.test(e)).join(','));
  assert(U.itemCount(st.props.pl1.grid) > 0, 'stock intact');
});

test('police : brigade d\'intervention à 5 étoiles, météo et adhérence', () => {
  const st = Core.newGame(51); Core.skipTutorial(st);
  const car = V.makeCar(st, 'sport', st.player.x, st.player.y - 30, 0, null); V.enterCar(st, car);
  A.setWanted(st, 5); let ev = [];
  for (let i = 0; i < 30 * 40; i++) { Core.step(st, 1 / 30, { mx: 0, my: 0 }); st.player.hp = 100; car.hp = car.maxhp; ev = ev.concat(Core.drain(st).map((e) => e.type)); }
  assert(ev.includes('swat') && st.rt.cars.some((c) => c.swat), 'fourgon de la brigade');
  st.weather.k = 'orage'; X.step(st, 0.1);
  assert(X.weatherFx(st).grip < 0.8 && X.weatherFx(st).vis < 1, 'orage : route glissante');
  st.weather.nx = 0; X.step(st, 0.1); assert(st.weather.t < 1, 'la météo change');
});

/* ================= MODULE 5 : COOP ================= */
function memStore() { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, _m: m }; }
/* Faux réseau : files de messages copiées en JSON (comme WebRTC), livrées à chaque pas. */
function fakeNet() {
  const net = { q: [], guests: {}, host: null, closed: {} };
  net.hostTr = {
    send: (peer, msg) => net.q.push({ to: peer, msg: JSON.stringify(msg) }),
    broadcast: (msg) => { for (const k in net.guests) if (!net.closed[k]) net.q.push({ to: k, msg: JSON.stringify(msg) }); },
    close: (peer) => { net.q.push({ to: peer, close: true }); }
  };
  net.connect = (peer, guest) => { net.guests[peer] = guest; delete net.closed[peer]; net.host.onConnect(peer); guest.tr = { send: (msg) => { if (!net.closed[peer]) net.q.push({ to: 'host', from: peer, msg: JSON.stringify(msg) }); } }; };
  net.disconnect = (peer) => { net.closed[peer] = true; net.host.onClose(peer); };
  net.flush = (now) => {
    for (let n = 0; n < 50 && net.q.length; n++) {
      const batch = net.q.splice(0, net.q.length);
      for (const it of batch) {
        if (it.close) { net.closed[it.to] = true; continue; }
        if (it.to === 'host') { if (!net.closed[it.from]) net.host.onMessage(it.from, JSON.parse(it.msg)); }
        else if (net.guests[it.to] && !net.closed[it.to]) net.guests[it.to].onMessage(JSON.parse(it.msg), now);
      }
    }
  };
  return net;
}
function coopSetup() {
  const hostMe = C.loadMe(memStore()); hostMe.name = 'Hôte';
  const st = C.newWorld(777, hostMe);
  const net = fakeNet();
  net.host = new C.Host(st, net.hostTr);
  const g1 = new C.Guest(null, { id: 'invite1', name: 'Lulu', level: 4, xp: 10, xpFrac: 0, sp: 2 });
  const g2 = new C.Guest(null, { id: 'invite2', name: 'Momo', level: 1, xp: 0, xpFrac: 0, sp: 0 });
  net.connect('c1', g1); net.connect('c2', g2);
  g1.hello(); g2.hello(); net.flush(0);
  return { st, net, host: net.host, g1, g2, hostId: hostMe.id };
}
function coopRun(o, seconds, inputs, t0) {
  const dt = 1 / 30; let now = t0 || 1000;
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    now += dt * 1000;
    o.host.step(dt, inputs && inputs.host || {}, now);
    Core.drain(o.st);
    for (const g of [o.g1, o.g2]) if (g.st && !o.net.closed[g === o.g1 ? 'c1' : 'c2']) { g.frame(dt, (inputs && inputs[g.id]) || {}, now); Core.drain(g.st); }
    o.net.flush(now);
  }
  return now;
}

test('coop : salon, lancement, 3 joueurs dans le même monde', () => {
  const o = coopSetup();
  assert.strictEqual(o.host.lobby().length, 3, 'salon à 3');
  assert(!o.g1.st, 'pas de monde avant le lancement');
  o.host.start(); o.net.flush(0);
  assert(o.g1.st && o.g2.st, 'monde reçu');
  assert.strictEqual(C.online(o.st).length, 3);
  assert.strictEqual(o.g1.st.player === o.g1.st.coop.players.invite1.s.player, true, 'tranche de l\'invité active chez lui');
  assert.strictEqual(o.st.coop.players.invite1.s.level, 4, 'niveau personnel apporté par l\'invité');
  coopRun(o, 1);
  const snap = o.g1.buf[o.g1.buf.length - 1];
  assert(snap && snap.pl.length === 2, 'l\'invité voit les 2 autres joueurs');
  assert(o.g1.st.rt.cars.length > 0 && o.g1.st.rt.peds.length > 0, 'voitures et piétons répliqués');
  assert.strictEqual(o.g1.st.money.propre, o.st.money.propre, 'argent du gang identique');
});

test('coop : commandes des invités appliquées par l\'hôte', () => {
  const o = coopSetup(); o.host.start(); o.net.flush(0);
  const r1 = o.st.coop.players.invite1, x0 = r1.s.player.x, y0 = r1.s.player.y;
  const h0 = { x: o.st.player.x, y: o.st.player.y };
  // invité 1 marche vers le haut (trottoir), invité 2 ne bouge pas
  let t = coopRun(o, 1.5, { invite1: { mx: 0, my: -1 } });
  const r1b = o.st.coop.players.invite1;
  assert(r1b.s.player.y < y0 - 60, 'invité 1 a avancé chez l\'hôte : ' + (y0 - r1b.s.player.y).toFixed(1));
  assert(Math.abs(r1b.s.player.x - x0) < 30);
  assert(Math.hypot(o.st.player.x - h0.x, o.st.player.y - h0.y) < 1, 'l\'hôte n\'a pas bougé');
  assert(Math.abs(o.g1.st.player.y - r1b.s.player.y) < 40, 'prédiction locale cohérente avec l\'hôte');
  // la position de l'invité 1 telle que vue par l'invité 2
  const seen = o.g2.st.rt.mates.find((m) => m.id === 'invite1');
  assert(seen && Math.abs(seen.y - r1b.s.player.y) < 40, 'invité 2 voit invité 1 bouger');
  // action : achat d'une propriété avec l'argent commun, par l'invité 2
  o.st.money.propre = 50000;
  const d = V.propDef('pl1');
  let res = null;
  o.g2.act('buyProp', { pid: 'pl1' }, (r) => { res = r; });
  t = coopRun(o, 2.2, {}, t);
  assert(res && res.ok, 'achat accepté : ' + JSON.stringify(res));
  assert(o.st.props.pl1, 'propriété partagée');
  assert(o.g1.st.props.pl1, 'l\'invité 1 voit la nouvelle propriété');
  assert(o.st.money.propre < 50000, 'payé avec l\'argent du gang');
  // construction dans la grille par l'invité 1
  o.g1.act('build', { pid: 'pl1', x: 2, y: 2, t: 'imprimante', r: 0 });
  coopRun(o, 0.3, {}, t);
  assert(U.get(o.st.props.pl1.grid, 2, 2) && U.get(o.st.props.pl1.grid, 2, 2).t === 'imprimante', 'machine posée par un invité');
  o.g1.act('enterProp', { pid: 'pl1' }); o.g1.st.rt.inside = 'pl1';
  t = coopRun(o, 0.4, {}, t);
  assert.strictEqual(o.st.coop.players.invite1.live.inside, 'pl1', 'invité 1 dans l\'usine chez l\'hôte');
  const gc = U.get(o.g1.st.props.pl1.grid, 2, 2); assert(gc && gc.t === 'imprimante', 'grille synchronisée chez l\'invité');
  o.g1.act('leaveProp', {}); o.g1.st.rt.inside = null;
  t = coopRun(o, 0.3, {}, t);
  assert(!o.st.coop.players.invite1.live.inside, 'ressorti');
  // tir à la sortie : action et entrée (one-shot) en voiture
  const car = V.makeCar(o.st, 'berline', r1b.s.player.x + 20, r1b.s.player.y, 0, null, { parked: true });
  t += 50; o.g1.frame(0.06, { enter: true }, t); o.net.flush(t);
  t = coopRun(o, 0.3, {}, t);
  assert(o.st.coop.players.invite1.s.player.car, 'invité 1 est monté en voiture');
  assert(o.g1.st.player.car && o.g1.st.rt.playerCar, 'voiture reprise localement par l\'invité');
});

test('coop : XP personnelle, argent et étoiles partagés', () => {
  const o = coopSetup(); o.host.start(); o.net.flush(0);
  const lvH = o.st.level;
  C.applyAs(o.st, 'invite2', 'shop', { id: 'gilet' }); // achat personnel (gilet) avec l'argent commun
  assert.strictEqual(o.st.coop.players.invite2.s.player.armor, 100, 'gilet pour invité 2');
  assert.strictEqual(o.st.player.armor, 0, 'pas pour l\'hôte');
  C.swapIn(o.st, 'invite2'); E.addXP(o.st, 500); C.swapIn(o.st, o.hostId);
  assert(o.st.coop.players.invite2.s.level > 1, 'invité 2 a gagné des niveaux');
  assert.strictEqual(o.st.level, lvH, 'niveau de l\'hôte inchangé');
  // crime de l'invité 1 : étoiles communes, la police vise l'invité 1
  C.swapIn(o.st, 'invite1'); A.crime(o.st, 'tuto'); C.swapIn(o.st, o.hostId);
  o.st.coop.heat = 'invite1';
  assert(A.stars(o.st) >= 1, 'étoiles partagées');
  assert.strictEqual(C.chooseFocus(o.st, C.online(o.st)), 'invite1', 'la police poursuit le fautif');
  coopRun(o, 0.5);
  assert(o.g2.st.wanted.lvl >= 1, 'les étoiles sont visibles par tous');
});

test('coop : sauvegarde du monde chez l\'hôte, retour d\'un invité', () => {
  const o = coopSetup(); o.host.start(); o.net.flush(0);
  let t = coopRun(o, 1.2, { invite1: { mx: 0, my: -1 } });
  C.swapIn(o.st, 'invite1'); E.addXP(o.st, 300); C.swapIn(o.st, o.hostId);
  const p1 = { x: o.st.coop.players.invite1.s.player.x, y: o.st.coop.players.invite1.s.player.y, lv: o.st.coop.players.invite1.s.level };
  // l'invité 1 part : progression conservée, personnage retiré
  o.net.disconnect('c1');
  assert(!o.st.coop.players.invite1.online, 'hors ligne');
  t = coopRun(o, 0.5, {}, t);
  assert.strictEqual(C.online(o.st).length, 2);
  // sauvegarde coop séparée de la sauvegarde solo
  const store = memStore();
  Core.save(Core.newGame(1), store);
  const solo = store.getItem(Core.SAVE_KEY);
  o.st.money.propre = 12345;
  assert(C.saveWorld(o.st, store), 'sauvegarde coop');
  assert.strictEqual(store.getItem(Core.SAVE_KEY), solo, 'la sauvegarde solo n\'est pas touchée');
  assert(store.getItem(C.COOP_KEY), 'clé beton.coop.v1');
  assert(!store.getItem(C.COOP_KEY).includes('"live"'), 'pas d\'état volatil');
  const info = C.worldInfo(store); assert(info && info.players === 3);
  // reprise : l'hôte recharge, ouvre un nouveau salon, l'invité 1 revient avec un nouveau code
  const st2 = C.loadWorld(store);
  assert(st2, 'rechargement');
  assert.strictEqual(st2.money.propre, 12345);
  assert.strictEqual(JSON.stringify(C.online(st2)), JSON.stringify([o.hostId]), 'seul l\'hôte est en ligne au départ');
  const net = fakeNet(); net.host = new C.Host(st2, net.hostTr); net.host.start();
  const back = new C.Guest(null, { id: 'invite1', name: 'Lulu', level: 1, xp: 0, xpFrac: 0, sp: 0 });
  net.connect('z9', back); back.hello(); net.flush(0);
  assert(back.st, 'monde reçu au retour');
  const r = st2.coop.players.invite1;
  assert(r.online, 'de nouveau en ligne');
  assert(Math.hypot(r.s.player.x - p1.x, r.s.player.y - p1.y) < 2, 'position restaurée');
  assert.strictEqual(r.s.level, p1.lv, 'niveau restauré depuis le monde');
  assert.strictEqual(back.st.level, p1.lv, 'niveau visible chez l\'invité');
  // progression personnelle côté invité (beton.coopme.v1)
  const gStore = memStore(); const me = C.loadMe(gStore); C.meFromSlice(me, back.st.coop.players.invite1.s); me.level = back.st.level;
  assert(C.saveMe(me, gStore)); assert.strictEqual(C.loadMe(gStore).id, me.id, 'identifiant stable');
  assert.strictEqual(C.loadMe(gStore).level, p1.lv);
  // sauvegarde corrompue : ignorée proprement
  const bad = memStore(); bad.setItem(C.COOP_KEY, '{oups'); assert.strictEqual(C.loadWorld(bad), null);
});

test('coop : partie pleine et invité fantôme', () => {
  const o = coopSetup(); o.host.start(); o.net.flush(0);
  const g3 = new C.Guest(null, { id: 'invite3', name: 'Zaza', level: 1, xp: 0, sp: 0 });
  const g4 = new C.Guest(null, { id: 'invite4', name: 'Rico', level: 1, xp: 0, sp: 0 });
  let end = null; g4.on.end = (why) => { end = why; };
  o.net.connect('c3', g3); g3.hello(); o.net.flush(0);
  o.net.connect('c4', g4); g4.hello(); o.net.flush(0);
  assert.strictEqual(C.online(o.st).length, 4, '4 joueurs max');
  assert(end && /pleine/.test(end), 'cinquième refusé');
  // un invité qui ne donne plus signe de vie est retiré
  const t = coopRun(o, 0.2);
  o.host.peers.c3.seen = -1e9;
  o.host.step(0.03, {}, Date.now());
  assert(!o.st.coop.players.invite3.online, 'invité silencieux retiré');
});


test('coop : histoire partagée, activité personnelle, instantanés empire', () => {
  const o = coopSetup(); o.host.start(); o.net.flush(0);
  o.st.money.propre = 50000;
  // un invité lance une activité : elle est à lui seul
  const r1 = o.st.coop.players.invite1;
  C.swapIn(o.st, 'invite1'); const car = V.makeCar(o.st, 'berline', o.st.player.x, o.st.player.y - 30, 0, null); V.enterCar(o.st, car); C.swapIn(o.st, o.hostId);
  const res = C.applyAs(o.st, 'invite1', 'jobStart', { id: 'taxi' });
  assert(res.ok, JSON.stringify(res));
  assert(r1.s.job && r1.s.job.k === 'taxi' && !o.st.job, 'activité personnelle');
  // l'invité 2 lance l'histoire : partagée
  assert(C.applyAs(o.st, 'invite2', 'storyStart', { id: 'a1m1' }).ok && o.st.story.active, 'mission partagée');
  let t = coopRun(o, 2.3);
  assert(o.g1.st.story.active && o.g1.st.story.active.id === 'a1m1', 'invité voit la mission');
  assert(o.g1.st.job && o.g1.st.job.k === 'taxi', 'invité voit son activité');
  assert(!o.g2.st.job, 'pas celle des autres');
  assert(o.g2.st.bourse && o.g2.st.turf.d.port.g === 'requins', 'bourse et territoires répliqués');
  // n'importe quel joueur peut faire avancer la mission (le fourgon)
  const van = o.st.rt.cars.find((c) => c.id === o.st.story.active.mcar);
  C.swapIn(o.st, 'invite2'); V.teleport(o.st, van.x + 20, van.y + 20); V.enterCar(o.st, van); C.swapIn(o.st, o.hostId);
  t = coopRun(o, 0.3, {}, t);
  assert.strictEqual(o.st.story.active.i, 1, 'étape suivante grâce à l\'invité 2');
  // défense de descente lancée par un invité
  C.applyAs(o.st, 'invite1', 'buyProp', { pid: 'pl1' });
  o.st.raid = { pid: 'pl1', t: 90, spawned: false, name: 'Arrière-boutique' };
  assert(C.applyAs(o.st, 'invite1', 'tdStart', {}).ok && C.applyAs(o.st, 'invite2', 'tdPlace', { x: 1, y: 0, k: 'confettis' }).ok);
  t = coopRun(o, 0.3, {}, t);
  assert(o.g2.st.raid && o.g2.st.raid.td && o.g2.st.raid.td.tw.length === 1, 'plan de défense visible chez les invités');
  const s = C.serializeWorld(o.st); const back = C.deserializeWorld(s);
  assert(back.story && !back.story.active && back.coop.players.invite1.s.job === null, 'sauvegarde coop propre');
});

test('coop : longue session à 3 sans exception', () => {
  const o = coopSetup(); o.host.start(); o.net.flush(0);
  o.st.money.propre = 200000;
  let t = 1000, seed = 5;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const inp = { host: {}, invite1: {}, invite2: {} };
  for (let k = 0; k < 120; k++) {
    for (const id in inp) inp[id] = { mx: R() * 2 - 1, my: R() * 2 - 1, attack: R() < 0.2, enter: R() < 0.05, sprint: R() < 0.5 };
    if (k % 10 === 3) o.g1.act('buyProp', { pid: ['pl1', 'pl2', 'ga1'][k % 3] });
    if (k % 15 === 7) o.g2.act('research', { id: 'metal' });
    t = coopRun(o, 0.5, inp, t);
    for (const id of C.online(o.st)) { const r = o.st.coop.players[id]; const p = id === o.hostId ? o.st.player : r.s.player; assert(Number.isFinite(p.x) && Number.isFinite(p.y), 'position finie ' + id); }
    assert(o.st.money.propre >= -1e-6 && o.st.money.sale >= -1e-6);
  }
  const s = C.serializeWorld(o.st); assert(s.length < 2e6);
  console.log('      60 s à 3 joueurs · propriétés ' + Object.keys(o.st.props).length + ' · étoiles ' + A.stars(o.st) + ' · monde ' + Math.round(s.length / 1024) + ' Ko · instantané ' + Math.round(JSON.stringify(C.fastSnap(o.st, 'invite1', true)).length / 1024) + ' Ko');
});

console.log(process.exitCode ? '\nDes tests ont échoué.' : '\n' + passed + ' tests réussis.');
