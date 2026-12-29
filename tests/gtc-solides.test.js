#!/usr/bin/env node
/* Grand Thune City : rien ne se traverse (ponts-routes, glissières, piles, arbres, poteaux, monuments, montagnes) et la conduite reste posée. Sans navigateur : node tests/gtc-solides.test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), DIR = path.join(__dirname, '..', 'site', 'gtc', 'js');
const c = { console, Math, JSON, Date }; c.globalThis = c; vm.createContext(c);
['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'regions/atlas.js', 'm2-ville.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), c, { filename: f }));
const { Core, V, A } = vm.runInContext('({ Core: BetonCore, V: BetonVille, A: BetonAtlas })', c), T = V.T, DT = 1 / 60;
let nb = 0; const test = (nom, f) => { try { f(); nb++; console.log('  ok  ' + nom); } catch (e) { process.exitCode = 1; console.error('ÉCHEC ' + nom + '\n', e.message); } };

function partie() { const st = Core.newGame(3); st.region = 'monde'; V.suivre(st); st.rt.cars = []; st.rt.peds = []; return st; }
const st0 = partie(), plan = V.city(), PONT = A.PONT, DEMI = A.DEMI;
/* Une voiture au volant, ou le joueur à pied, posé en (x, y) tourné vers a. */
function poser(x, y, a, type) {
  const st = partie(); st.player.x = x; st.player.y = y; st.player.a = a;
  if (!type) return { st, m: st.player };
  const k = V.makeCar(st, type, x, y, a, null, { pret: true }); V.enterCar(st, k); k.x = x; k.y = y; return { st, m: k };
}
/* Fonce tout droit pendant « s » secondes, vers (dx, dy). */
function foncer(e, dx, dy, s, voir) {
  for (let i = 0; i < s / DT; i++) { const q = e.st.player.car ? { my: -1 } : { mx: dx, my: dy, sprint: true }; V.step(e.st, DT, q, 'me'); if (voir && voir(e.m, i) === false) break; }
}

test('il y a des ponts-routes, et on les prend en voiture et à pied d’un bout à l’autre', () => {
  const L = A.ponts(); assert(L.length >= 8, 'ponts : ' + L.length);
  L.forEach((b, n) => [1, -1].forEach((sens) => {
    ['berline', null].forEach((type) => {
      if (!type && n > 2) return;
      const d0 = PONT.RL + 40, e = poser(b.x + b.nx * d0 * sens + b.tx * 8, b.y + b.ny * d0 * sens + b.ty * 8, Math.atan2(-b.ny * sens, -b.nx * sens), type);
      let haut = 0, bout = 1e9, ecart = 0;
      foncer(e, -b.nx * sens, -b.ny * sens, type ? 7 : 7, (m) => { const d = ((m.x - b.x) * b.nx + (m.y - b.y) * b.ny) * sens; haut = Math.max(haut, m.z || 0); bout = Math.min(bout, d); if (Math.abs(d) < PONT.RL) ecart = Math.max(ecart, Math.abs((m.x - b.x) * b.tx + (m.y - b.y) * b.ty)); return d > -PONT.RL - 60; });
      assert(haut === PONT.H, 'pont ' + n + ' ' + type + ' : monte à ' + haut.toFixed(0)); assert(bout < -PONT.RL, 'pont ' + n + ' ' + type + ' sens ' + sens + ' : arrêté à ' + bout.toFixed(0)); assert(ecart <= PONT.L, 'sorti du tablier : ' + ecart);
      assert(!e.m.z, 'redescendu');
    });
  }));
});
test('sous le pont, l’autoroute reste libre ; les flancs des talus et les piles arrêtent', () => {
  const b = A.ponts()[0], a = Math.atan2(b.ty, b.tx);
  let e = poser(b.x + b.nx * 45 - b.tx * 300, b.y + b.ny * 45 - b.ty * 300, a, 'berline'), loin = -300;
  foncer(e, 0, 0, 4, (m) => { loin = (m.x - b.x) * b.tx + (m.y - b.y) * b.ty; assert(!m.z); }); assert(loin > 200, 'bloqué sous le pont à ' + loin);
  [[300, 'berline'], [300, null], [134, 'berline'], [134, null]].forEach(([d, type]) => {
    const depart = d === 134 ? -150 : -170, g = d === 134 ? 18 : 0; // le long de l'autoroute, droit dans un talus ou une pile
    e = poser(b.x + b.nx * d + b.tx * depart, b.y + b.ny * d + b.ty * depart, a, type); let pire = 1e9, dedans = 0;
    foncer(e, b.tx, b.ty, 3, (m) => { const l = (m.x - b.x) * b.tx + (m.y - b.y) * b.ty, u = (m.x - b.x) * b.nx + (m.y - b.y) * b.ny; if (d === 300 && Math.abs(u - 300) < 20 && Math.abs(l) < PONT.L) dedans++; if (d === 134) [-18, 18].forEach((p) => { pire = Math.min(pire, Math.hypot(u - 134, l - p) - 11); }); });
    assert(!dedans, (type || 'piéton') + ' traverse le talus'); if (d === 134) assert(pire > 3, (type || 'piéton') + ' dans la pile : ' + pire.toFixed(1));
  });
});
test('sur un pont au-dessus de l’eau, les parapets retiennent voiture et piéton ; le terre-plein ne se traverse pas', () => {
  let eau = 0, essais = 0;
  A.HW.forEach((h) => {
    for (let s = 700; s < h.len - 700; s += 200) {
      const p = A.au(h, s); if (V.tileAt(p.x, p.y) !== V.ROAD || plan.terre[Math.floor(p.y / T) * V.W + Math.floor(p.x / T)] !== V.WATER) continue;
      eau++; if (essais >= 8) continue; essais++;
      assert(!A.ouvert(h, s), 'ouverture au-dessus de l’eau');
      ['berline', null].forEach((type) => [1, -1].forEach((k) => {
        const e = poser(p.x - p.ty * 60 * k, p.y + p.tx * 60 * k, Math.atan2(p.tx * k, -p.ty * k), type); let max = 0;
        foncer(e, -p.ty * k, p.tx * k, 1.5, (m) => { const r = A.surRoute(m.x, m.y, 300); max = Math.max(max, r ? Math.abs(r.lat) : 999); }); assert(max <= DEMI + 2, h.nom + ' ' + s + ' ' + type + ' passe le parapet : ' + max.toFixed(0));
      }));
    }
  });
  assert(eau > 2, 'ponts sur l’eau : ' + eau);
  const h = A.HW[0], p = A.au(h, h.len * 0.45);
  ['berline', null].forEach((type) => [1, -1].forEach((k) => {
    const e = poser(p.x + p.ty * 45 * k, p.y - p.tx * 45 * k, Math.atan2(p.tx * k, -p.ty * k), type); let franchi = false;
    foncer(e, -p.ty * k, p.tx * k, 1.5, (m) => { const r = A.surRoute(m.x, m.y, 300); if (r && r.lat * k > 0) franchi = true; }); assert(!franchi, (type || 'piéton') + ' traverse le terre-plein');
  }));
});
/* Droit dans un objet rond, depuis le premier côté dégagé : on ne doit jamais entrer dedans. */
function droitDedans(o, r, type, nom) {
  const rayon = type ? V.CARS[type].wid * 0.55 : 8, sondes = type ? [-1, 1].map((s) => s * V.CARS[type].len * 0.28) : [0], recul = r + 90;
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, x = o.x - Math.cos(a) * recul, y = o.y - Math.sin(a) * recul; let libre = true;
    for (let d = 0; d < recul - r - 30; d += 8) if (V.pushOut(x + Math.cos(a) * d, y + Math.sin(a) * d, 16).hit) { libre = false; break; }
    if (!libre) continue;
    const e = poser(x, y, a, type); let pire = 1e9;
    foncer(e, Math.cos(a), Math.sin(a), 2, (m) => { sondes.forEach((s) => { pire = Math.min(pire, Math.hypot(m.x + Math.cos(m.a) * s - o.x, m.y + Math.sin(m.a) * s - o.y) - r - rayon); }); });
    assert(pire > -3, nom + ' (' + (type || 'piéton') + ') traversé de ' + (-pire).toFixed(1)); return true;
  }
  return false;
}
test('arbres, lampadaires, fontaines, cheminées, portiques, affiches, arbres des champs : solides', () => {
  const h = A.HW[0], vus = {}, un = (nom, l, r) => { let n = 0; for (const o of l) { if (n >= 4) break; ['berline', null].forEach((t) => { if (droitDedans(o, r(o), t, nom)) vus[nom] = 1; }); n++; } };
  un('arbre', plan.trees.filter((t, i) => i % 40 === 0), () => 4.5); un('lampadaire', plan.lamps.filter((t, i) => i % 50 === 0), () => 2.2);
  un('fontaine', plan.decos.filter((d) => d.k === 'fountain'), () => 34); un('cheminée', plan.decos.filter((d) => d.k === 'chimney'), () => 11);
  const gs = A.portiques(h)[1], q = A.au(h, gs); un('portique', [{ x: q.x - q.ty * 118, y: q.y + q.tx * 118 }], () => 4);
  un('affiche', A.affiches(h), () => 5);
  const champs = []; for (let i = 0; i < 40 && champs.length < 6; i++) for (let j = 0; j < 40 && champs.length < 6; j++) A.bosquets(i * 1792, j * 1792).forEach((b) => { if (b.e === 'feuillu' && champs.length < 6) champs.push(b); });
  un('arbre des champs', champs, (o) => 4.5 * o.ech); un('arbre du bas-côté', A.verge(h, 1500).filter((b) => b.e === 'feuillu' || b.e === 'sapin'), (o) => 4.5 * o.ech);
  assert(Object.keys(vus).length >= 8, 'objets essayés : ' + Object.keys(vus));
});
test('les montagnes sont solides jusqu’au pied dessiné ; aucun lieu n’est pris dans un objet', () => {
  let n = 0;
  A.MASSIFS.forEach((m, i) => {
    if (m[2] * A.S < 60) return; const ray = A.rayonMassif(i), x = m[0] * A.S, y = m[1] * A.S;
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, p = V.pushOut(x + Math.cos(a) * ray(a) * 0.9, y + Math.sin(a) * ray(a) * 0.9, 8); assert(p.hit, 'massif ' + i + ' traversable'); n++; }
  });
  assert(n > 60);
  V.city().places.forEach((p) => { const o = V.pushOut(p.door.x, p.door.y, 8); assert(Math.hypot(o.x - p.door.x, o.y - p.door.y) < 6, 'porte encombrée : ' + p.id); });
});
test('conduite : accélération progressive, freinage net, rayon de braquage qui grandit, dérapage qui se raccroche', () => {
  const mm = { v: 1, grip: 1 }, k = () => ({ type: 'berline', x: 0, y: 0, a: 0, v: 0, vs: 0, hp: 100 }); let q = k(), t = 0;
  while (q.v < 200 && t < 9) { V.drive(q, 1, 0, false, DT, mm); t += DT; } assert(t > 1.3 && t < 2.5, '0 à 200 en ' + t.toFixed(2));
  q = k(); q.v = 270; let d = 0; t = 0; while (q.v > 1 && t < 3) { V.drive(q, -1, 0, false, DT, mm); t += DT; } d = q.x; assert(d < 140 && t < 1, 'frein ' + d.toFixed(0) + ' en ' + t.toFixed(2));
  V.drive(q, -1, 0, false, DT, mm); assert(q.v >= -1, 'un temps à l’arrêt avant de reculer'); for (let i = 0; i < 90; i++) V.drive(q, -1, 0, false, DT, mm); assert(q.v < -40, 'puis recule');
  const rayon = (v) => { const o = k(); o.v = v; let a = 0; for (let i = 0; i < 120; i++) { if (i === 60) a = o.a; V.drive(o, o.v < v ? 1 : 0, 1, false, DT, mm); } return Math.hypot(o.v, o.vs) / (o.a - a); };
  assert(rayon(80) < 80 && rayon(250) > 130 && rayon(250) < 210, 'rayons ' + rayon(80).toFixed(0) + ' / ' + rayon(250).toFixed(0));
  q = k(); q.v = 230; for (let i = 0; i < 60; i++) V.drive(q, 0.5, 1, true, DT, mm); assert(Math.abs(q.vs) > 30 && Math.abs(q.vs) <= Math.abs(q.v) * 0.56, 'dérapage ' + q.vs); for (let i = 0; i < 45; i++) V.drive(q, 0.5, 0, false, DT, mm); assert(Math.abs(q.vs) < 8, 'raccroche ' + q.vs);
});
console.log('\n' + nb + ' tests réussis.');
