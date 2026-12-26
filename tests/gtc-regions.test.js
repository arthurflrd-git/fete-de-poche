#!/usr/bin/env node
/* Régions de Grand Thune City (simulation) : registre, voyages, sauvegardes, coop, absence de doublons et de fuites. Environ 15 s.
 * La deuxième région vient de tests/aides/region-essai.js : elle n'existe pas dans le jeu publié. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), crypto = require('crypto');
require('v8').setFlagsFromString('--expose_gc'); const gc = vm.runInNewContext('gc');
const DIR = path.join(__dirname, '..', 'site', 'gtc', 'js'), DT = 1 / 30, PL = 'port-lagune', PT = 'port-temoin';
const FICHIERS = ['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', 'm7-ville-vivante.js', 'm8-large.js', 'm9-rue.js', 'm10-scene.js', 'm11-voyage.js', 'm5-coop.js'];
function charger(essai) {
  const c = { console, Math, JSON, Date }; c.globalThis = c; vm.createContext(c); const lire = (f, n) => vm.runInContext(fs.readFileSync(f, 'utf8'), c, { filename: n });
  FICHIERS.forEach((f) => lire(path.join(DIR, f), f)); if (essai) lire(path.join(__dirname, 'aides', 'region-essai.js'), 'region-essai.js');
  return vm.runInContext('({ Core: BetonCore, R: BetonRegions, V: BetonVille, E: BetonEco, A: BetonAction, X: BetonEmpire, L: BetonLarge, S: BetonScene, Rue: BetonRue, G: BetonVoyage, C: BetonCoop })', c);
}
const J = charger(true), { Core, R, V, E, A, X, L, S, Rue, G, C } = J;
let nb = 0, ko = 0; function test(n, f) { try { f(); nb++; console.log('  ok  ' + n); } catch (e) { ko++; console.log('ÉCHEC ' + n + '\n ' + String(e.stack).split('\n').slice(0, 5).join('\n ')); } }
const pas = (st, s, inp) => { for (let i = 0, n = Math.round(s / DT); i < n; i++) Core.step(st, DT, typeof inp === 'function' ? inp(i) : inp || {}); return Core.drain(st); };
function partie(g) { const st = Core.newGame(g || 5); Core.skipTutorial(st); st.level = 12; st.money.propre = 1e6; pas(st, 0.5); return st; }
function voiture(st, type) { const p = V.playerPos(st), c = V.makeCar(st, type || 'berline', p.x, p.y, 0, null, { pris: true }); V.enterCar(st, c); return c; }
function aller(st, lid, type) { // se place au départ, avec le véhicule voulu, et part
  V.suivre(st); const v = R.lien(lid, st.region); if (st.player.car) V.lacherVehicule(st); V.teleport(st, v.ici.x, v.ici.y); if (type !== null) voiture(st, type); A.clearPolice(st); st.wanted.lvl = 0; return Core.applyAction(st, 'voyage', { l: lid });
}
const uniques = (l, k) => new Set(l.map((o) => o[k])).size === l.length;
const empreinte = (c) => { const o = {}; ['W', 'H', 'P', 'NB', 'blds', 'trees', 'lamps', 'places', 'decos', 'parking', 'spawn', 'docks'].forEach((k) => { o[k] = c[k]; }); o.tiles = [...c.tiles]; o.dist = [...c.dist]; return crypto.createHash('md5').update(JSON.stringify(o)).digest('hex').slice(0, 12); };
console.log('Grand Thune City — les régions');

/* ---------- registre ---------- */
test('Port-Lagune est la région par défaut et son plan n’a pas bougé d’une tuile', () => {
  const seul = charger(false); assert.deepStrictEqual([...seul.R.liste()], [PL]); const st = seul.Core.newGame(5); assert.strictEqual(st.region, PL);
  assert.strictEqual(empreinte(seul.V.city()), '1cacc2d57b66', 'plan de la version publiée'); assert.strictEqual(seul.V.W, 114); assert.strictEqual(seul.V.NB, 8);
  assert.strictEqual(seul.G.pres(st), null, 'aucun accès dans le jeu actuel'); assert.strictEqual(seul.Core.applyAction(st, 'voyage', { l: 'x' }).ok, false);
});
test('registre : doublons, fiches incomplètes et liens faux refusés', () => {
  const f = R.fiche(PL), base = { id: 'xx', NB: 3, ordre: ['q'], quartiers: { q: { n: 'q', i: 0 } }, quartier: () => 'q', construire: () => 0 };
  assert.throws(() => R.ajouter({ ...f }), /déjà déclarée/); assert.throws(() => R.ajouter({ ...base, id: 'Pas Bon' }), /invalide/); assert.throws(() => R.ajouter({ ...base, construire: null }), /incomplète/);
  assert.throws(() => R.ajouter({ ...base, lieux: [{ id: 'pl1' }] }), /lieu déjà pris/); assert.throws(() => R.ajouter({ ...base, quartiers: { q: { i: 0 }, centre: {} } }), /quartier déjà pris/);
  assert.throws(() => R.relier({ id: 'te_auto', type: 'train', a: {}, b: {} })); assert.throws(() => R.relier({ id: 'zz', type: 'fusée', a: { region: PL }, b: { region: PT } }), /type inconnu/); assert.strictEqual(R.fiche('xx'), null, 'rien de gardé après un refus');
  ['constructor', '__proto__', 'toString'].forEach((k) => { assert.strictEqual(R.fiche(k), null); assert.strictEqual(R.lien(k, PL), null); });
});
test('liens : quatre types, dans les deux sens, inactifs tant que la région d’en face n’existe pas', () => {
  assert.deepStrictEqual([...R.liens(PL)].map((l) => l.type), ['autoroute', 'tunnel', 'train', 'ferry']); assert.strictEqual(R.liens(PT).length, 4); assert.strictEqual(R.lien('te_futur', PL), null); assert.strictEqual(R.lien('te_auto', PT).dest.id, PL);
});

/* ---------- voyages ---------- */
test('voyage : refusé recherché, en mission, en activité, en intérieur, à pied sur l’autoroute, trop loin', () => {
  const st = partie(), dit = (r) => { assert.strictEqual(r.ok, false); assert.strictEqual(st.region, PL); return r.why; };
  V.teleport(st, 100, 100); voiture(st); assert(/Rejoins/.test(dit(Core.applyAction(st, 'voyage', { l: 'te_auto' })))); assert(/voiture/.test(dit(aller(st, 'te_auto', null)))); assert(/voiture/.test(dit(aller(st, 'te_tun', 'bateau'))));
  const v = R.lien('te_train', PL); V.lacherVehicule(st); V.teleport(st, v.ici.x, v.ici.y); const t = () => dit(Core.applyAction(st, 'voyage', { l: 'te_train' }));
  A.setWanted(st, 2); assert(/police/.test(t())); A.clearPolice(st); st.wanted.lvl = 0; st.raid = { pid: 'pl1', t: 50 }; assert(/descente/.test(t())); st.raid = null; st.job = { k: 'taxi' }; assert(/activité/.test(t())); st.job = null;
  st.turf.atk = { d: 'port' }; assert(/quartier/i.test(t())); st.turf.atk = null; st.story.active = { id: 'a1m1' }; assert(/mission/.test(t())); st.story.active = null; st.tuto.done = false; assert(/tutoriel/.test(t())); st.tuto.done = true; assert(Core.applyAction(st, 'voyage', { l: 'te_train' }).ok);
});
test('voyage : voiture gardée par autoroute, tunnel et ferry (état compris), laissée au train', () => {
  for (const [l, garde] of [['te_auto', 1], ['te_tun', 1], ['te_ferry', 1], ['te_train', 0]]) {
    const st = partie(); const v = R.lien(l, PL); V.teleport(st, v.ici.x, v.ici.y); const c = voiture(st, 'sport'); c.col = '#123456'; c.hp = 61; c.cm = { paint: null, moteur: 2, pneus: 1, arm: 1, nitro: 1 }; const r = Core.applyAction(st, 'voyage', { l }); assert(r.ok, l + ' : ' + r.why);
    assert.strictEqual(st.region, PT); const ev = Core.drain(st).filter((e) => e.type === 'voyage')[0]; assert(ev && ev.data.n === 'Port-Témoin' && ev.data.dit); pas(st, 0.3); const p = V.playerPos(st);
    assert(Math.hypot(p.x - v.vers.x, p.y - v.vers.y) < 200, 'arrivée au bon endroit'); assert(!V.solidTile(Math.floor(p.x / 32), Math.floor(p.y / 32)));
    if (garde) { const k = st.rt.playerCar; assert(k && k.type === 'sport' && k.col === '#123456' && Math.round(k.hp) === 61 && k.cm.moteur === 2, l); } else assert(!st.player.car && !st.rt.playerCar);
  }
});
test('30 allers-retours : aucun doublon de personnage, voiture, place ou événement, rien ne s’accumule', () => {
  const st = partie(), ref = []; let arr = 0;
  for (let i = 0; i < 30; i++) {
    const va = aller(st, i % 2 ? 'te_auto' : 'te_ferry'); assert(va.ok, va.why); assert.strictEqual(st.rt.cars.length + st.rt.peds.length + st.rt.bullets.length, 0, 'rue vide à l’arrivée'); arr += pas(st, 2).filter((e) => e.type === 'voyage').length;
    assert(st.rt.peds.length > 3 && st.rt.cars.length > 2, 'la rue se repeuple : ' + st.rt.peds.length + ' / ' + st.rt.cars.length); assert(st.rt.cars.every((c) => c.x > -200 && c.x < V.W * 32 + 200), 'voitures dans la région');
    const re = aller(st, i % 3 ? 'te_tun' : 'te_auto'); assert(re.ok, re.why); arr += pas(st, 2).filter((e) => e.type === 'voyage').length; const rt = st.rt;
    assert(uniques(rt.cars, 'id') && uniques(rt.peds, 'id'), 'identifiants uniques'); const sp = rt.cars.filter((c) => c.spot); assert(uniques(sp, 'spot'), 'une voiture par place'); assert.strictEqual(rt.cars.filter((c) => c.drv === 'player').length, 1); ref.push([rt.cars.length, rt.peds.length, Object.keys(rt).length]);
  }
  assert.strictEqual(arr, 60, 'un seul événement par voyage'); const m = (k, a, b) => ref.slice(a, b).reduce((s, r) => s + r[k], 0) / (b - a); [0, 1].forEach((k) => assert(m(k, 20, 30) < m(k, 0, 10) * 1.35 + 2, 'population stable')); assert(ref[29][2] <= ref[2][2] + 3);
  assert.strictEqual(empreinte(V.city()), '1cacc2d57b66', 'Port-Lagune rechargé à l’identique'); assert.deepStrictEqual(Object.keys(st.regions).sort(), [PL, PT]);
});
test('mémoire : une seule région à la fois, aucune fuite sur 60 changements', () => {
  const st = partie(), tas = () => { gc(); gc(); return process.memoryUsage(); }; let a, i; for (i = 0; i < 80; i++) { if (i === 20) a = tas(); G.installer(st, i % 2 ? PL : PT); V.city(); Rue.lieux(); Rue.scenes(st.day, 700 + i); L.toit(500, 500); pas(st, 0.1); }
  const b = tas(), d = (b.heapUsed - a.heapUsed + b.arrayBuffers - a.arrayBuffers) / 1e6; assert(d < 1.5, 'mémoire gagnée : ' + d.toFixed(2) + ' Mo'); console.log('       (' + d.toFixed(2) + ' Mo après 60 changements)');
});
test('caches : boutique, portes, scènes, toits et tremplins suivent la région', () => {
  const st = partie(); const b = S.boutique(), n = Rue.lieux().abris.length; assert(b && n); const r = L.RAMPES[0]; assert(L.rampeProche(r.x, r.y)); assert.strictEqual(X.goldSpots().length, 24);
  G.installer(st, PT); assert.strictEqual(S.boutique(), null); assert.notStrictEqual(Rue.lieux().abris.length, n); assert.strictEqual(L.rampeProche(r.x, r.y), null); assert.strictEqual(X.goldSpots().length, 0); assert.strictEqual(V.W, 72); assert.strictEqual(V.city().ile, null); for (let h = 0; h < 24; h++) Rue.scenes(3, h * 60);
  G.installer(st, PL); assert.deepStrictEqual({ ...S.boutique() }, { ...b }); assert.strictEqual(Rue.lieux().abris.length, n); assert(V.city().ile && L.rampeProche(r.x, r.y));
});

/* ---------- ce qui continue, ce qui attend ---------- */
test('usines : production, prix et revenus continuent ailleurs ; ni descente, ni entrée, ni achat à distance', () => {
  const st = partie(42); Core.skipTutorial(st); assert(Core.applyAction(st, 'buyProp', { pid: 'pl1' }).ok); const prix = E.propPrice(st, 'us1'), nom = V.propDef('pl1').name; st.props.pl1.heat = 95; st.raidCd = 0;
  assert(aller(st, 'te_auto').ok); assert.strictEqual(V.propDef('pl1').name, nom); assert.strictEqual(V.propDef('pl1').ailleurs, PL); assert.strictEqual(E.propPrice(st, 'us1'), prix); const av = st.stats.play; pas(st, 45); assert(!st.raid, 'pas de descente loin du joueur'); assert(st.stats.play > av + 40);
  assert.strictEqual(V.enterProperty(st, 'pl1'), false); assert(/région/.test(Core.applyAction(st, 'buyProp', { pid: 'us1' }).why)); assert(E.price(st, 'puce', 'port') > 0 && E.price(st, 'puce', 'te_haut') > 0); assert(st.market.d.te_haut && st.market.d.centre);
  assert(Core.applyAction(st, 'buyProp', { pid: 'te_pl' }).ok); assert(aller(st, 'te_auto').ok); assert(st.props.te_pl && st.props.pl1); assert.strictEqual(V.propDef('te_pl').name, 'Planque témoin'); pas(st, 1);
});
test('histoire, radars, territoires, île : en sommeil ailleurs, intacts au retour', () => {
  const st = partie(7), dispo = [...X.availableStories(st)].map((m) => m.id); assert(dispo.length); const turf = JSON.stringify(st.turf.d); assert(aller(st, 'te_auto').ok); assert.strictEqual(X.availableStories(st).length, 0); assert(/Port-Lagune/.test(X.storyStart(st, dispo[0]).why)); assert(/région/.test(X.turfStart(st, 'port').why));
  assert.deepStrictEqual([...X.activites()].map((a) => a.id), ['te_course']); assert(/Port-Lagune/.test(X.jobStart(st, 'r0').why)); voiture(st); pas(st, 20); assert.strictEqual(st.rt.renc || null, null); assert(X.jobStart(st, 'te_course').ok, 'activité apportée par la région'); X.jobAbort(st); pas(st, 1);
  A.clearPolice(st); st.wanted.lvl = 0; const r = aller(st, 'te_auto'); assert(r.ok, r.why); assert.deepStrictEqual([...X.availableStories(st)].map((m) => m.id), dispo); assert.strictEqual(JSON.stringify(st.turf.d), turf);
});
test('arrestation et K.O. : commissariat et clinique de la région', () => {
  const st = partie(9); assert(aller(st, 'te_train', null).ok); const pres = (id) => { const d = V.propDef(id).door; return Math.hypot(st.player.x - d.x, st.player.y - d.y) < 60; }; A.busted(st); assert(pres('te_po')); A.wasted(st); assert(pres('te_ho'));
});

/* ---------- sauvegardes ---------- */
test('anciennes sauvegardes : rouvertes à Port-Lagune sans rien perdre', () => {
  const O = JSON.parse(fs.readFileSync(path.join(__dirname, 'gtc-sauvegardes-v1.json'), 'utf8')); let n = 0;
  for (const k in O) {
    const brut = typeof O[k] === 'string' ? JSON.parse(O[k]) : JSON.parse(JSON.stringify(O[k])); if (!brut || brut.v !== 1) continue; n++; assert(!('region' in brut), 'référence d’avant les régions'); const av = JSON.parse(JSON.stringify(brut)), st = brut.coop && brut.coop.players ? C.deserializeWorld(brut) : Core.deserialize(brut); assert.strictEqual(st.region, PL);
    ['money', 'level', 'xp', 'sp', 'day', 'clock', 'stats', 'research'].forEach((c) => { if (av[c] !== undefined && !(av.coop && /level|xp|sp/.test(c))) assert.deepStrictEqual(JSON.parse(JSON.stringify(st[c])), av[c], k + ' : ' + c); }); assert.deepStrictEqual(Object.keys(st.props), Object.keys(av.props)); if (av.story) assert.deepStrictEqual([...st.story.done], av.story.done); pas(st, 2);
    const re = JSON.parse(Core.serialize(st)); assert.strictEqual(re.region, PL); assert.strictEqual(re.v, 1, 'même numéro de format');
  } assert(n >= 3, n + ' sauvegardes relues');
});
test('nouvelle sauvegarde faite dans une autre région : rechargée sur place, voiture et biens compris', () => {
  const st = partie(11); assert(Core.applyAction(st, 'buyProp', { pid: 'pl1' }).ok); assert(aller(st, 'te_auto', 'muscle').ok); pas(st, 1); const p = V.playerPos(st), txt = Core.serialize(st); G.installer(partie(1), PL); const b = Core.deserialize(txt); assert.strictEqual(b.region, PT); assert.strictEqual(V.region().id, PT); pas(b, 0.2); const q = V.playerPos(b);
  assert(Math.hypot(p.x - q.x, p.y - q.y) < 60); assert.strictEqual(b.rt.playerCar.type, 'muscle'); assert(b.props.pl1.grid); assert.strictEqual(b.regions[PL].parti, 1); assert(aller(b, 'te_auto').ok); assert.strictEqual(b.region, PL);
});
test('région inconnue (jeu plus ancien que la sauvegarde) : retour au départ, rien de perdu', () => {
  const st = partie(12); assert(aller(st, 'te_auto').ok); st.regions[PT].tresor = 7; const seul = charger(false), b = seul.Core.deserialize(Core.serialize(st)), s = seul.V.city().spawn; assert.strictEqual(b.region, PL); assert.strictEqual(b.regionPerdue, PT); assert(Math.hypot(b.player.x - s.x, b.player.y - s.y) < 40); assert(!b.player.car); assert.strictEqual(b.money.propre, st.money.propre); assert.strictEqual(b.regions[PT].tresor, 7); for (let i = 0; i < 60; i++) seul.Core.step(b, DT, {});
});
test('deux parties ouvertes dans deux régions (titre et jeu) : le moteur suit la bonne', () => {
  const a = partie(1), b = partie(2); assert(aller(b, 'te_auto').ok); for (let i = 0; i < 20; i++) { Core.step(a, DT, {}); assert.strictEqual(V.region().id, PL); Core.step(b, DT, {}); assert.strictEqual(V.region().id, PT); } assert(a.rt.cars.length && a.region === PL);
});

/* ---------- coopération ---------- */
function reseau() { // hôte et deux invités, messages recopiés comme sur une vraie liaison
  const h = { file: [] }, G2 = {}, st = C.newWorld(9, { id: 'hote', name: 'H' }); st.level = 9; const copie = (m) => JSON.parse(JSON.stringify(m)); let octets = 0;
  const hote = new C.Host(st, { send: (p, m) => { octets += JSON.stringify(m).length; G2[p] && G2[p].onMessage(copie(m), h.t); }, broadcast: (m) => { for (const p in G2) G2[p].onMessage(copie(m), h.t); }, close() {} }); h.t = 1e6;
  const entrer = (id) => { const g = new C.Guest({ send: (m) => h.file.push([id, copie(m)]) }, { id, name: id, level: 3, xp: 0, sp: 0 }); G2[id] = g; g.fin = null; g.on.end = (w) => { g.fin = w; }; hote.onConnect(id); g.hello(); livrer(); return g; }, livrer = () => { h.file.splice(0).forEach(([p, m]) => hote.onMessage(p, m)); };
  const tourner = (s, ih, ii) => { for (let i = 0, n = Math.round(s / DT); i < n; i++) { h.t += DT * 1000; hote.step(DT, ih || {}, h.t); for (const p in G2) { hote.peers[p] && (hote.peers[p].seen = h.t); G2[p].frame(DT, ii || {}, h.t); Core.drain(G2[p].st); } livrer(); Core.drain(st); } };
  return { st, hote, entrer, tourner, livrer, h, G2, octets: () => { const o = octets; octets = 0; return o; } };
}
const partirHote = (N, l, t) => { V.suivre(N.st); C.swapIn(N.st, 'hote'); const v = R.lien(l, N.st.region); if (N.st.player.car) V.lacherVehicule(N.st); V.teleport(N.st, v.ici.x, v.ici.y); if (t) voiture(N.st, t); A.clearPolice(N.st); N.st.wanted.lvl = 0; return C.applyAs(N.st, 'hote', 'voyage', { l }); };
test('coop : à Port-Lagune, les messages n’ont pas un octet de plus', () => { const N = reseau(); assert(!/"rg"/.test(JSON.stringify(C.fastSnap(N.st, 'hote'))) && !('regions' in JSON.parse(JSON.stringify(C.slowSnap(N.st))))); });
test('coop : l’hôte part, tout le groupe suit, sans fantôme ni doublon, plusieurs fois de suite', () => {
  const N = reseau(); N.hote.start(); const a = N.entrer('inva'), b = N.entrer('invb'); N.tourner(2);
  for (let k = 0; k < 6; k++) {
    N.h.file.push(['inva', { k: 'in', rg: k % 2 ? PT : undefined, i: { mx: 1 }, c: { x: 111, y: 111, a: 0 } }]); const r = partirHote(N, k % 2 ? 'te_ferry' : 'te_auto', 'berline'); assert(r.ok, r.why); const ou = k % 2 ? PL : PT; N.livrer(); N.tourner(1.5); assert.strictEqual(N.st.region, ou);
    for (const g of [a, b]) { assert.strictEqual(g.fin, null); assert.strictEqual(g.st.region, ou); const p = g.st.player, q = N.st.coop.players[g.id].s.player; assert(Math.hypot(p.x - q.x, p.y - q.y) < 60, 'même position chez l’hôte et l’invité'); assert(uniques(g.st.rt.cars, 'id') && uniques(g.st.rt.peds, 'id')); assert.strictEqual(g.st.rt.mates.length, 2);
      const ids = new Set(N.st.rt.cars.map((c) => c.id)); assert(g.st.rt.cars.every((c) => ids.has(c.id)), 'aucune voiture de l’ancienne région'); assert(g.st.rt.cars.length > 1 && g.st.rt.peds.length > 1); }
    const h = V.playerPos(N.st); assert(['inva', 'invb'].every((id) => { const q = N.st.coop.players[id].s.player; return Math.hypot(q.x - h.x, q.y - h.y) < 330; }), 'groupe ensemble');
  }
});
test('coop : départ demandé par un invité, voitures des invités gardées, activité d’un ami respectée', () => {
  const N = reseau(); N.hote.start(); const a = N.entrer('inva'); N.tourner(1); const v = R.lien('te_ferry', PL); C.swapIn(N.st, 'inva'); V.teleport(N.st, v.ici.x, v.ici.y); voiture(N.st, 'sport'); C.swapIn(N.st, 'hote'); N.tourner(1);
  N.st.job = { k: 'x', id: 'x' }; C.sync(N.st); let rep = null; a.act('voyage', { l: 'te_ferry' }, (r) => { rep = r; }); N.livrer(); assert(rep && /activité/.test(rep.why)); N.st.job = null; C.sync(N.st); N.st.wanted.lvl = 0; A.clearPolice(N.st); a.act('voyage', { l: 'te_ferry' }, (r) => { rep = r; }); N.livrer(); assert(rep.ok, rep.why); N.tourner(1.5);
  assert.strictEqual(a.st.region, PT); assert.strictEqual(a.st.rt.playerCar && a.st.rt.playerCar.type, 'sport'); assert.strictEqual(N.st.region, PT); N.tourner(1.5, {}, { mx: 1, abs: true }); const q = N.st.coop.players.inva.live.playerCar; assert(q && Math.hypot(q.x - a.st.rt.playerCar.x, q.y - a.st.rt.playerCar.y) < 90, 'l’invité conduit toujours');
});
test('coop : arrivée en cours de route, absent qui revient, monde sauvegardé ailleurs, version sans la région', () => {
  const N = reseau(); N.hote.start(); N.entrer('inva'); N.tourner(1); N.hote.onClose('inva'); delete N.G2.inva; assert(partirHote(N, 'te_auto', 'berline').ok); N.tourner(1); const a = N.entrer('inva'), c = N.entrer('invc'); N.tourner(1); const h = V.playerPos(N.st);
  for (const g of [a, c]) { assert.strictEqual(g.st.region, PT); assert(Math.hypot(g.st.player.x - h.x, g.st.player.y - h.y) < 400, 'près du groupe'); }
  const w = C.deserializeWorld(C.serializeWorld(N.st)); assert.strictEqual(w.region, PT); C.step(w, DT, {}); assert(w.coop.players.inva); const seul = charger(false), vieux = new seul.C.Guest({ send() {} }, { id: 'v', name: 'v' }); let fin = null; vieux.on.end = (t) => { fin = t; }; vieux.onMessage({ k: 'welcome', id: 'inva', world: C.serializeWorld(N.st) }); assert(/recharge/.test(fin)); const re = seul.C.deserializeWorld(C.serializeWorld(N.st)); assert.strictEqual(re.region, PL); seul.C.step(re, DT, {});
});
test('coop : un ami en vol au départ arrive au sol, sans parachute', () => {
  const N = reseau(); N.hote.start(); N.entrer('inva'); N.tourner(1); const st = N.st, r = st.coop.players.inva;
  C.swapIn(st, 'inva'); st.player.car = null; const c = V.makeCar(st, 'libellule', 1500, 1500, 0, null, { pret: true }); V.enterCar(st, c); c.h = 220; C.sync(st); C.swapIn(st, 'hote'); assert(r.live.playerCar && r.live.playerCar.h > 0, 'il vole');
  assert(partirHote(N, 'te_train').ok); assert(!r.s.player.para && !r.s.player.car, 'posé, à pied'); const q = r.s.player, h = V.playerPos(st); assert(Math.hypot(q.x - h.x, q.y - h.y) < 330, 'près du groupe');
});
test('coop : partie reprise depuis une région absente, un ami déjà au salon n’est pas renvoyé', () => {
  const N = reseau(); N.hote.start(); assert(partirHote(N, 'te_train').ok); const seul = charger(false), st = seul.C.deserializeWorld(C.serializeWorld(N.st)); assert(st.regionPerdue); const brut = seul.C.serializeWorld(st); assert(!/regionPerdue/.test(brut));
  const g = new seul.C.Guest({ send() {} }, { id: 'v', name: 'v' }); let fin = null; g.on.end = (t) => { fin = t; }; g.onMessage({ k: 'welcome', id: Object.keys(st.coop.players)[0], world: brut }); assert.strictEqual(fin, null); assert.strictEqual(g.st.region, PL);
});
test('demande de voyage en double, seul ou à deux invités : un seul départ, voiture gardée', () => {
  const N = reseau(); N.hote.start(); const a = N.entrer('inva'), b = N.entrer('invb'); N.tourner(1); const st = N.st, l = R.lien('te_ferry', PL).ici; st.tuto.done = true;
  Object.keys(st.coop.players).forEach((id) => { C.swapIn(st, id); st.player.car = null; V.teleport(st, l.x, l.y); C.sync(st); }); C.swapIn(st, 'hote'); N.tourner(0.5); a.act('voyage', { l: 'te_ferry', de: PL }); b.act('voyage', { l: 'te_ferry', de: PL }); a.act('waypoint', { w: { x: 3500, y: 3500 } }); N.tourner(1); assert.strictEqual(st.region, PT); assert.strictEqual(a.st.region, PT);
  const s = Core.newGame(5); s.tuto.done = true; const c = V.makeCar(s, 'sport', l.x, l.y, 0, null); V.teleport(s, l.x, l.y); V.enterCar(s, c); c.x = l.x; c.y = l.y; assert(Core.applyAction(s, 'voyage', { l: 'te_ferry', de: PL }).ok); assert(!Core.applyAction(s, 'voyage', { l: 'te_ferry', de: PL }).ok); assert(Core.applyAction(s, 'voyage', { l: 'te_ferry', de: PT }).ok); pas(s, 1); assert.strictEqual(s.rt.playerCar && s.rt.playerCar.type, 'sport');
});
test('données de régions abîmées dans la sauvegarde : réparées, le voyage marche', () => {
  for (const mal of [5, 'abc', true, [], null, { 'port-temoin': 5 }, { 'port-lagune': 'x' }]) { const b = JSON.parse(Core.serialize(Core.newGame(6))); b.tuto.done = true; b.regions = mal; const s = Core.deserialize(b), l = R.lien('te_train', PL).ici; V.teleport(s, l.x, l.y); assert(Core.applyAction(s, 'voyage', { l: 'te_train' }).ok, JSON.stringify(mal)); assert(JSON.parse(Core.serialize(s)).regions[PL].parti); }
  for (const mal of [null, 0, '', 7]) { const b = JSON.parse(Core.serialize(Core.newGame(6))); b.region = mal; const s = Core.deserialize(b); assert.strictEqual(s.region, PL); assert(s.regionPerdue); pas(s, 1); }
});
/* ---------- préparation d'une grande ville ---------- */
test('grande ville (24 × 24 blocs) : police, trafic et passants trouvent une place près du joueur ; le GPS va jusqu’au bout', () => {
  const g = charger(true), f = g.R.fiche(PT), N = 24, Q = { gv_centre: { n: 'Centre', i: 0, ground: '#444', mini: '#666', genre: 'centre' }, gv_port: { n: 'Port', i: 1, ground: '#444', mini: '#666', genre: 'port' }, gv_bas: { n: 'Bas', i: 2, ground: '#444', mini: '#666', genre: 'banlieue', bande: { id: 'essai', col: '#123456' } } };
  const plan = (r) => { const p = Object.assign({}, f.construire(Object.assign({}, f, { W: r.W }))), W = r.W; p.NB = N; p.W = p.H = W; p.tiles = new Uint8Array(W * W); p.dist = new Uint8Array(W * W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { p.tiles[y * W + x] = x % 14 < 2 || y % 14 < 2 ? 1 : (x % 14 > 4 && x % 14 < 11 && y % 14 > 4 && y % 14 < 11) ? 4 : 2; p.dist[y * W + x] = Math.min(2, x / W * 3 | 0); } p.blds = []; p.places = []; p.props = {}; p.parking = []; p.spawn = { x: 3 * 32, y: 8 * 32 }; return p; };
  g.R.ajouter({ id: 'grande', n: 'Grande', NB: N, ordre: ['gv_centre', 'gv_port', 'gv_bas'], quartiers: Q, lieux: [], quartier: (bx) => ['gv_centre', 'gv_port', 'gv_bas'][Math.min(2, bx / N * 3 | 0)], construire: plan, epoque: { an: 1984, style: 'annees-80' } });
  const st = g.Core.newGame(3, 'grande'); g.Core.skipTutorial(st); assert.strictEqual(g.V.region().epoque.an, 1984); const bilan = {};
  for (const [bx, by] of [[1, 1], [12, 12], [22, 5]]) {
    g.V.teleport(st, (bx * 14 + 1) * 32, (by * 14 + 1) * 32); const p = g.V.playerPos(st), n = 60, pres = (o, r) => Math.hypot(o.x - p.x, o.y - p.y) < r; let police = 0;
    for (let i = 0; i < n; i++) { if (g.A.spawnCopCar(st)) police++; st.rt.cars = []; } st.rt.peds = []; for (let i = 0; i < 240; i++) g.Core.step(st, DT, {});
    const m = { police: police / n, trafic: st.rt.cars.filter((c) => pres(c, 1300)).length, passants: st.rt.peds.filter((q) => pres(q, 1200)).length, lieux: [...Array(40)].filter(() => { const q = g.V.ringPos(g.V.caseVers(st, N, p.x, 1250), g.V.caseVers(st, N, p.y, 1250), 40); return pres(q, 2600); }).length / 40 };
    for (const k in m) bilan[k] = Math.min(k in bilan ? bilan[k] : 1e9, m[k]);
  }
  assert(bilan.police > 0.9 && bilan.trafic >= 5 && bilan.passants >= 8 && bilan.lieux > 0.85, JSON.stringify(bilan)); console.log('       ' + JSON.stringify(bilan));
  const a = [1.5 * 32, 1.5 * 32], b = [((N - 1) * 14 + 8.5) * 32, (N * 14 + 1) * 32], r = g.V.route(a[0], a[1], b[0], b[1]), biais = r.pts.slice(1).filter((q, i) => Math.min(Math.abs(q.x - r.pts[i].x), Math.abs(q.y - r.pts[i].y)) > 33); assert(!biais.length && r.d > 21000, 'le GPS coupe à travers les immeubles : ' + JSON.stringify(biais) + ' ' + Math.round(r.d));
});
test('gangs : aucun dans un quartier qui n’en déclare pas, quel que soit son genre ; ceux de Port-Lagune inchangés', () => {
  const st = partie(8); V.suivre(st); assert.strictEqual(V.bande('port').id, 'requins'); assert.strictEqual(V.bande('banlieue').id, 'viperes'); assert.strictEqual(V.bande('centre'), null); assert.strictEqual(V.bande('te_quai'), null); assert.strictEqual(V.genre('te_quai'), 'port'); assert.strictEqual(V.genre('port'), 'port'); assert.strictEqual(V.genre('ile'), 'ile');
});
test('époque : une année et un style libres par région, « actuel » par défaut, fiche invalide refusée', () => {
  assert.deepStrictEqual(JSON.stringify(R.fiche(PL).epoque), '{"an":2026,"style":"actuel"}'); assert.strictEqual(R.fiche(PT).epoque.style, 'actuel');
  const g = charger(false), base = { NB: 5, lieux: [], quartier: () => 'z', construire() {} }, q = (k) => ({ ordre: [k], quartiers: { [k]: { n: 'Z', i: 0, ground: '#444', mini: '#444' } } });
  g.R.ajouter(Object.assign({ id: 'futur', n: 'Futur', epoque: { an: 2091, style: 'cyberpunk' } }, base, q('fu'))); assert.strictEqual(g.R.fiche('futur').epoque.style, 'cyberpunk'); assert.throws(() => g.R.ajouter(Object.assign({ id: 'casse', n: 'X', epoque: { an: 0, style: 'Années 80' } }, base, q('ca'))), /époque/);
});
console.log(nb + ' vérifications' + (ko ? ', ' + ko + ' en échec' : '')); process.exit(ko ? 1 : 0);
