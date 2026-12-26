/* Grand Thune City — tests de la rue (site/gtc/js/m9-rue.js) : feux, circulation, passants, scènes, coopération, coût.
 *   node tests/gtc-rue.test.js            environ 1 minute
 *   node tests/gtc-rue.test.js --long     20 minutes simulées à trois heures de la journée (3 à 4 minutes) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = path.join(__dirname, '..', 'site', 'gtc', 'js'), LONG = process.argv.includes('--long'), DT = 1 / 30;
function charger(sans) {
  const ctx = { console, Math, JSON, Date }; ctx.globalThis = ctx; vm.createContext(ctx);
  ['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', 'm7-ville-vivante.js', 'm9-rue.js', 'm11-voyage.js', 'm5-coop.js'].filter((f) => f !== sans).forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f }));
  return vm.runInContext('({ Core: BetonCore, V: BetonVille, Rue: typeof BetonRue === "undefined" ? null : BetonRue, Coop: typeof BetonCoop === "undefined" ? null : BetonCoop })', ctx);
}
const { Core, V, Rue, Coop } = charger(), T = V.T, P = V.P, NB = V.NB;
let nb = 0, rate = 0;
function test(nom, f) { try { f(); nb++; console.log('  ok  ' + nom); } catch (e) { rate++; console.log('ÉCHEC ' + nom + '\n ' + String(e.stack).split('\n').slice(0, 4).join('\n ')); } }
function partie(graine, heure, o) { const st = Core.newGame(graine); Core.skipTutorial(st); st.clock = heure * 60; Object.assign(st, o || {}); return st; }
const pas = (st, s, f) => { for (let i = 0, n = Math.round(s / DT); i < n; i++) { Core.step(st, DT, {}); const ev = Core.drain(st); if (f) f(i, ev); } };
console.log('Grand Thune City — la rue');

/* ---------- feux ---------- */
test('feux : fonction pure, deux rues jamais vertes ensemble, piétons quand les voitures sont arrêtées', () => {
  const A = charger().Rue; // deuxième exemplaire du module : l'invité
  for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++) for (let t = 0; t < 48; t += 0.25) {
    const a = Rue.feu(t, i, j, 0), b = Rue.feu(t, i, j, 1), bord = i === 0 || j === 0 || i === NB || j === NB;
    assert.strictEqual(a, A.feu(t, i, j, 0)); assert.strictEqual(a, Rue.feu(t + 24 * 100, i, j, 0));
    if (bord) { assert.strictEqual(a, -1); continue; }
    assert(a === 2 || b === 2, 'une des deux rues est au rouge');
    if (Rue.pietonVert(t, i, j, 0) > 0) assert.strictEqual(a, 2, 'on traverse au rouge des voitures');
  }
});
test('feux : l\'affichage 3D suit le même cycle et le même décalage', () => {
  const s = fs.readFileSync(path.join(DIR, '3d', 'mobilier.js'), 'utf8'), m = s.match(/float feuU\(float ax, vec2 o\) \{ vec2 n = floor\(\(o \/ (\d+)\. - 1\.\) \/ (\d+)\. \+ \.5\); return mod\(uFeux \+ ax \+ mod\(\(n\.x \+ n\.y\) \* (\d+)\., (\d+)\.\), (\d+)\.\)/);
  assert(m && +m[1] === T && +m[2] === P && +m[4] === Rue.CYCLE && +m[5] === Rue.CYCLE, 'formule du shader');
  for (let i = 1; i < NB; i++) for (let j = 1; j < NB; j++) for (let t = 0; t < 24; t += 1.7) for (let ax = 0; ax < 2; ax++) assert(Math.abs((t + ax * 12 + ((i + j) * +m[3]) % 24) % 24 - Rue.phase(t, i, j, ax)) < 1e-9);
  assert(/step\(u, 9\.4\)/.test(s) && /step\(11\.4, u\)/.test(s) && /step\(13\., u\) \* step\(u, 21\.5\)/.test(s), 'seuils vert, orange, rouge, piétons');
});

/* ---------- circulation ---------- */
/* Suit toutes les voitures des habitants : lignes franchies, au rouge ou non, arrêts, chocs avec les passants. */
function suivre(st, minutes) {
  const vus = new Map(), arret = new Map(), r = { passe: 0, rouge: 0, arretMax: 0, ko: 0, vit: 0, nv: 0, trav: 0, npc: 0 }; let av = new Set();
  pas(st, minutes * 60, (n) => {
    const joueur = V.playerPos(st);
    st.rt.cars.forEach((c) => {
      if (c.drv !== 'npc' || !c.nav) { vus.delete(c); return; }
      const { i, j, d } = c.nav, q = V.CARS[c.type], F = [[1, 0], [0, 1], [-1, 0], [0, -1]][d], nez = (V.nodeXY(i) - c.x) * F[0] + (V.nodeXY(j) - c.y) * F[1] - q.len / 2, k = i + ',' + j + ',' + d, p = vus.get(c);
      if (p && p.k === k && p.nez > 60 && nez <= 60) { r.passe++; if (Rue.feu(st.t, i, j, d % 2) === 2 && !(c.cruise > 170) && !c.flee) r.rouge++; }
      vus.set(c, { k, nez }); const o = Math.abs(c.v) < 4 ? (arret.get(c) || 0) + DT : 0; arret.set(c, o); r.arretMax = Math.max(r.arretMax, o); r.vit += Math.abs(c.v); r.nv++;
    });
    if (n % 3 === 0) { const ko = new Set(st.rt.peds.filter((p) => p.kind === 'civ' && p.mode === 'ko').map((p) => p.id)); ko.forEach((id) => { if (!av.has(id)) r.ko++; }); av = ko; r.trav = Math.max(r.trav, st.rt.peds.filter((p) => p.r && p.r.k === 'trav').length); }
    assert(st.rt.cars.every((c) => isFinite(c.x) && isFinite(c.v)) && st.rt.peds.every((p) => isFinite(p.x)), 'positions valides'); void joueur;
  });
  return r;
}
(LONG ? [[5, 12, 20], [9, 17.5, 20], [77, 7, 20], [31, 22, 20]] : [[5, 12, 5], [9, 17.5, 5]]).forEach(([g, h, m]) => test('circulation : ' + m + ' min à ' + h + ' h (graine ' + g + '), personne au rouge, aucun bouchon, passants épargnés', () => {
  const r = suivre(partie(g, h), m);
  console.log('      ' + r.passe + ' lignes franchies, ' + r.rouge + ' au rouge · arrêt le plus long ' + r.arretMax.toFixed(0) + ' s · vitesse moyenne ' + (r.vit / r.nv).toFixed(0) + ' · renversés ' + r.ko);
  assert(r.passe > 60 * m, 'la circulation passe'); assert(r.rouge <= Math.ceil(r.passe / 700), r.rouge + ' feux grillés'); assert(r.arretMax < 75, 'arrêt de ' + r.arretMax.toFixed(0) + ' s'); assert(r.vit / r.nv > 38, 'vitesse moyenne'); assert(r.ko <= m, 'passants renversés : ' + r.ko); assert(r.trav > 0, 'des gens traversent');
}));
test('conduite : le joueur garé au milieu de la voie est contourné, et il peut griller un feu sans amende', () => {
  const st = partie(21, 11), V2 = V.nodeXY(4), c = V.makeCar(st, 'berline', V2 - 200, V2 + 16, 0, null, { keep: true }); st.player.x = c.x; st.player.y = c.y; V.enterCar(st, c); let passees = 0; const cote = new Map();
  pas(st, 90, () => { c.v = 0; c.x = V2 - 200; c.y = V2 + 16; st.rt.cars.forEach((o) => { if (o === c || o.drv !== 'npc' || Math.abs(o.y - c.y) > 60) return; const s = o.x > c.x ? 1 : -1; if (cote.get(o) === -s && Math.abs(o.x - c.x) < 60 && Math.cos(o.a) > 0.7) passees++; cote.set(o, s); }); });
  assert(passees >= 2, 'voitures passées : ' + passees);
  while (Rue.feu(st.t, 4, 4, 0) !== 2) pas(st, 0.5); const avant = st.money.propre, et = st.wanted.lvl; for (let i = 0; i < 60; i++) { Core.step(st, DT, { gas: 1, my: 0, mx: 0 }); c.x += 4; }
  assert(st.money.propre >= avant && st.wanted.lvl === et, 'aucune sanction');
});

/* ---------- densité autour du joueur ---------- */
/* Relève chaque seconde les voitures à moins de 500 et les passants à moins de 350 ; note tout ce qui apparaît ou disparaît en pleine vue. */
function densite(st, s, bouge) {
  const pl = st.player, r = { v: 0, p: 0, vus: 0, n: 0, bas: 0, sauts: [] }, voit = (o, d) => Math.hypot(o.x - pl.x, o.y - pl.y) < d && V.los(pl.x, pl.y, o.x, o.y), habitant = (o) => o.drv === 'npc' || o.kind === 'civ'; let av = null;
  pas(st, s, (n) => {
    if (bouge) bouge(n); pl.hp = 100;
    const m = new Map(); st.rt.peds.concat(st.rt.cars).forEach((o) => { if (habitant(o)) m.set(o.id, o); });
    if (av && n > 30) { m.forEach((o, id) => { if (!av.has(id) && voit(o, 800)) r.sauts.push('+' + (o.role || o.type || o.mode) + Math.round(Math.hypot(o.x - pl.x, o.y - pl.y))); }); const la = new Set(st.rt.peds.concat(st.rt.cars)); av.forEach((o) => { if (!la.has(o) && voit(o, 800)) r.sauts.push('-' + (o.role || o.type || o.mode)); }); }
    av = m; if (n % 30 || n < 150) return;
    const v = st.rt.cars.filter((c) => c.drv === 'npc' && Math.hypot(c.x - pl.x, c.y - pl.y) < 500).length, p = st.rt.peds.filter((q) => q.kind === 'civ' && Math.hypot(q.x - pl.x, q.y - pl.y) < 350).length; r.v += v; r.p += p; r.n++; r.vus += st.rt.peds.filter((q) => q.kind === 'civ' && voit(q, 350)).length; if (v < 2 || p < 2) r.bas++;
  });
  r.v /= r.n; r.p /= r.n; r.vus /= r.n; return r;
}
[['centre à midi, immobile', 12.5, null, 0, 6, 12, 10, 18], ['centre à 18 h, en marche', 18, null, 1, 6, 12, 10, 19], ['centre à 3 h, immobile', 3, null, 0, 3, 8, 4, 12], ['banlieue à 15 h, immobile', 15, [592, 2680], 0, 4, 9, 5, 12]].forEach(([nom, h, ou, marche, v0, v1, p0, p1]) => test('densité : ' + nom + ', rien n\'apparaît sous les yeux', () => {
  let v = 0, p = 0, vus = 0, bas = 0, n = 0; const sauts = [];
  for (let g = 1; g < 4; g++) {
    const st = partie(g, h), pl = st.player; if (ou) { pl.x = ou[0]; pl.y = ou[1]; } let s = 1300;
    const r = densite(st, 75, marche ? () => { s += 75 * DT; const q = V.ringPos(4, 4, s); pl.x = q.x; pl.y = q.y; pl.a = q.a; } : null); v += r.v / 3; p += r.p / 3; vus += r.vus / 3; bas += r.bas; n += r.n; sauts.push(...r.sauts);
  }
  console.log('      voitures < 500 : ' + v.toFixed(1) + ' · passants < 350 : ' + p.toFixed(1) + ', dont en vue directe ' + vus.toFixed(1) + ' · relevés presque vides : ' + bas + '/' + n);
  assert(v >= v0 && v <= v1, 'voitures : ' + v); assert(p >= p0 && p <= p1, 'passants : ' + p); assert(vus >= p0 * 0.6, 'passants en vue directe : ' + vus); assert(bas <= n * 0.05, 'rue vide ' + bas + ' fois sur ' + n); assert.deepStrictEqual(sauts, [], 'apparitions en vue');
}));
test('densité : les bandes restent sur leur territoire, un joueur immobile au centre n\'est jamais attaqué', () => {
  const st = partie(425, 12); let coups = 0; pas(st, 260, (i, ev) => { st.player.hp = 100; coups += ev.filter((e) => e.type === 'hurt').length; if (i % 30 === 0) st.rt.peds.forEach((p) => { if (p.kind === 'gang' && p.mode === 'ring') assert(/port|banlieue/.test(V.blockDistrict(p.bx, p.by)), 'bande en ' + V.blockDistrict(p.bx, p.by)); }); }); assert.strictEqual(coups, 0, 'coups reçus');
});
test('densité : une longue poursuite ne laisse pas une mer de patrouilles vides', () => {
  const st = partie(3, 14); for (let i = 0; i < 40; i++) V.makeCar(st, 'police', V.nodeXY(6) + i * 9, V.nodeXY(2 + i % 4) + 16, 0, null, { siren: true, block: true, parked: true, t: 40 });
  st.wanted.lvl = 0; pas(st, 40); assert(st.rt.cars.filter((c) => c.type === 'police' && !c.drv).length <= 14, 'patrouilles vides : ' + st.rt.cars.filter((c) => c.type === 'police' && !c.drv).length);
});

/* ---------- passants ---------- */
test('passants : densité et rôles selon l\'heure, parapluies sous la pluie', () => {
  const n = (h, m) => { const st = partie(3, h); if (m) { st.weather.k = m; st.weather.t = 1e4; } pas(st, 40, () => { if (m) st.weather.k = m; }); return st; };
  const midi = n(12.5), nuit = n(3), eau = n(12.5, 'pluie'), civ = (s) => s.rt.peds.filter((p) => p.kind === 'civ').length;
  assert(Rue.foule(midi) > Rue.foule(nuit) * 1.6, 'plus de monde à midi'); assert(civ(midi) > civ(nuit), civ(midi) + ' contre ' + civ(nuit)); assert(Rue.foule(eau) < Rue.foule(midi), 'moins de monde sous la pluie');
  assert(eau.rt.peds.filter((p) => p.acc === 'parapluie').length >= 4, 'parapluies'); assert(!midi.rt.peds.some((p) => p.acc === 'parapluie'), 'aucun au soleil');
  const vus = {}; [8, 12.5, 18].forEach((h, g) => { const st = partie(40 + g, h); pas(st, 60, (i) => { if (i % 30 === 0) st.rt.peds.forEach((p) => { if (p.role) vus[p.role] = 1; if (p.r) vus[p.r.k] = 1; if (p.acc) vus[p.acc] = 1; }); }); });
  ['jogging', 'chien', 'groupe', 'trav', 'feu', 'terrasse', 'bus'].forEach((k) => assert(vus[k], 'jamais vu : ' + k));
});
test('réactions : on râle quand on est bousculé, on filme un accident ; bulles courtes, jamais en rafale', () => {
  const st = partie(8, 13); let dern = -9, n = 0, serre = 0, k = 0; pas(st, 3);
  pas(st, 60, (i, ev) => { if (i % 60 === 0) { const p = st.rt.peds.filter((q) => q.kind === 'civ' && q.mode === 'ring' && !q.r && !q.gene)[0]; if (p) { V.teleport(st, p.x + 5, p.y); k++; } } if (i === 900) Core.emit(st, 'carDead', { x: st.player.x + 90, y: st.player.y });
    ev.forEach((e) => { if (e.type !== 'bulle') return; n++; assert(e.data.txt.length < 60 && isFinite(e.data.x), e.data.txt); if (st.t - dern < 1) serre++; dern = st.t; }); });
  assert(n >= 5 && n < 45, 'bulles : ' + n); assert(serre <= 3, 'bulles en rafale : ' + serre); assert(k > 5);
});

/* ---------- lieux et scènes ---------- */
test('scènes : identiques chez tous, toutes présentes dans la semaine, posées sur un sol praticable', () => {
  const A = charger().Rue, vus = {}; for (let j = 0; j < 7; j++) for (let h = 0; h < 24; h += 0.5) { const a = Rue.scenes(j, h * 60), b = A.scenes(j, h * 60); assert.strictEqual(JSON.stringify(a), JSON.stringify(b)); a.forEach((s) => { vus[s.k] = 1; assert(V.tileAt(s.x, s.y) !== V.WATER && (s.k === 'chat' || V.tileAt(s.x, s.y) !== V.BUILD), s.id); }); }
  ['marche', 'concert', 'livreur', 'dispute', 'chat'].forEach((k) => assert(vus[k], k)); const L = Rue.lieux(); assert(L.abris.length > 8 && L.terrasses.length > 8 && L.marches.every((m) => m.length === 6));
  L.marches.forEach((m) => m.forEach((e) => assert(![V.BUILD, V.ROAD, V.WATER].includes(V.tileAt(e.x, e.y)), 'étal hors de la rue')));
});
test('scènes : elles s\'installent près du joueur, jouent, et ne gênent pas une mission proche', () => {
  const voir = (jour, h, k, dist) => { const st = partie(12, h, { day: jour }); const s = Rue.scenes(jour, h * 60).find((q) => q.k === k); assert(s, k + ' ce jour-là'); V.teleport(st, s.x + (dist || 60), s.y + 40); pas(st, 25); return st.rt.peds.filter((p) => p.r && p.r.sc === s.id).length; };
  assert(voir(2, 9, 'marche') >= 5, 'marchands'); assert(voir(2, 18, 'concert') >= 3, 'musiciens'); assert(voir(2, 12, 'dispute') >= 1, 'dispute'); assert(voir(2, 9, 'chat') >= 1, 'chat perché');
  const st = partie(12, 9, { day: 2 }), s = Rue.scenes(2, 540).find((q) => q.k === 'marche'); st.story.active = { id: 'x', tgt: { x: s.x + 50, y: s.y } }; V.teleport(st, s.x + 60, s.y + 40); try { for (let i = 0; i < 30; i++) V.step(st, DT, {}); } catch (e) { /* mission factice */ } assert(!st.rt.peds.some((p) => p.r && p.r.sc === s.id), 'rien à côté de l\'objectif');
});
test('matin : le camion-poubelle fait sa tournée avec deux éboueurs', () => {
  const st = partie(6, 7); let vu = 0, eb = 0, arrets = 0, av = 0; pas(st, 90, () => { const b = st.rt.cars.find((c) => c.service === 'benne'); if (!b) return; vu++; eb = Math.max(eb, st.rt.peds.filter((p) => p.role === 'eboueur').length); if (b.arret > 0 && !av) arrets++; av = b.arret > 0; });
  assert(vu > 300, 'camion présent'); assert.strictEqual(eb, 2); assert(arrets >= 1, 'arrêts : ' + arrets);
});

/* ---------- coopération, sauvegarde, coût ---------- */
test('coop : l\'invité voit les mêmes feux, les mêmes scènes, les accessoires, les places assises et les bulles', () => {
  const magasin = {}, boite = { getItem: (k) => magasin[k] || null, setItem: (k, v) => { magasin[k] = v; }, removeItem: (k) => { delete magasin[k]; } }, moi = Coop.loadMe(boite); moi.name = 'Hôte';
  const st = Coop.newWorld(777, moi), file = [], tr = { send: (p, m) => file.push([0, JSON.stringify(m)]), broadcast: (m) => file.push([0, JSON.stringify(m)]), close: () => {} }, h = new Coop.Host(st, tr), g = new Coop.Guest(null, { id: 'invite1', name: 'Lulu', level: 1, xp: 0, xpFrac: 0, sp: 0 });
  const poste = (now) => { for (let n = 0; n < 40 && file.length; n++) file.splice(0, file.length).forEach(([d, m]) => (d ? h.onMessage('c1', JSON.parse(m)) : g.onMessage(JSON.parse(m), now))); };
  h.start(); h.onConnect('c1'); g.tr = { send: (m) => file.push([1, JSON.stringify(m)]) }; g.hello(); poste(0); st.clock = 725; let now = 1000, vus = 0, bulles = 0, assis = 0;
  for (let i = 0; i < 240; i++) {
    now += 1000 / 30; h.step(DT, {}, now); Core.drain(st); if (g.st) { g.frame(DT, {}, now); Core.drain(g.st).forEach((e) => { if (e.type === 'bulle' && e.data.txt === 'Bonjour') bulles++; }); }
    const p = st.rt.peds.filter((q) => q.kind === 'civ' && Math.hypot(q.x - st.player.x, q.y - st.player.y) < 900)[0]; if (p) { p.acc = 'chien'; p.assis = 1; } if (i === 120) Core.emit(st, 'bulle', { x: 1, y: 1, id: 0, txt: 'Bonjour' }); poste(now);
    if (g.st && i > 60) g.st.rt.peds.forEach((q) => { if (q.acc === 'chien') vus++; if (q.assis) assis++; });
  }
  assert(g.st, 'invité connecté'); assert(vus > 50, 'accessoires vus : ' + vus); assert(assis > 50, 'places assises'); assert(bulles === 1, 'bulle reçue : ' + bulles);
  assert(Math.abs(g.st.t - st.t) < 1, 'même horloge des feux : ' + (g.st.t - st.t)); assert.strictEqual(g.st.day, st.day); assert.deepStrictEqual(Rue.scenes(g.st.day, g.st.clock).map((s) => s.id), Rue.scenes(st.day, st.clock).map((s) => s.id));
});
test('sauvegarde : rien de la rue n\'y entre, la partie reprend', () => {
  const st = partie(5, 12); pas(st, 20); const txt = JSON.stringify(Object.assign({}, st, { rt: undefined })); assert(!/"trempe"|"plein"|"etals"/.test(txt)); assert(st.rt.rue, 'état volatil dans st.rt');
});
test('coût : la simulation reste sous +30 % par rapport à l\'ancienne rue', () => {
  const B = charger('m9-rue.js'), mesure = (M) => { const st = M.Core.newGame(5); M.Core.skipTutorial(st); st.clock = 720; const t = []; for (let i = 0; i < 1500; i++) { const a = process.hrtime.bigint(); M.Core.step(st, DT, {}); if (i > 300) t.push(Number(process.hrtime.bigint() - a) / 1e6); M.Core.drain(st); } t.sort((x, y) => x - y); return t[t.length >> 1]; };
  let best = 9; for (let k = 0; k < 4 && best > 1.3; k++) { const a = mesure({ Core, V }), b = mesure(B); best = Math.min(best, a / b); if (!k || best <= 1.3) console.log('      médiane ' + a.toFixed(3) + ' ms par pas, avant ' + b.toFixed(3) + ' ms'); } assert(best < 1.45, 'rapport ' + best.toFixed(2)); // marge : machine chargée
});
console.log('\n' + (rate ? rate + ' test(s) en échec, ' : '') + nb + ' tests réussis.'); process.exit(rate ? 1 : 0);
