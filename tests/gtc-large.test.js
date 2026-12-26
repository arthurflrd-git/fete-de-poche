#!/usr/bin/env node
/* Le large de Grand Thune City (île Bigorne, engins volants, tremplins), sans navigateur : node tests/gtc-large.test.js
 * Île accessible, vol complet par un robot, sauts, collisions, activités, missions, ancienne sauvegarde, coop. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), DIR = path.join(__dirname, '..', 'site', 'gtc', 'js');
function charger(sans) {
  const c = { console, Math, JSON, Date }; c.globalThis = c; vm.createContext(c);
  ['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', 'm7-ville-vivante.js', 'm8-large.js', 'm9-rue.js', 'm10-scene.js', 'm11-voyage.js', 'm5-coop.js'].filter((f) => f !== sans).forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), c, { filename: f }));
  return vm.runInContext('({ Core: BetonCore, V: BetonVille, X: BetonEmpire, C: BetonCoop, L: typeof BetonLarge === "undefined" ? null : BetonLarge })', c);
}
const { Core, V, X, C, L } = charger(), T = V.T, DT = 1 / 60;
let nb = 0; const test = (nom, f) => { try { f(); nb++; console.log('  ok  ' + nom); } catch (e) { process.exitCode = 1; console.error('ÉCHEC ' + nom + '\n', e); } };
const neuf = (g) => { const st = Core.newGame(g || 7); Core.skipTutorial(st); st.level = 9; Core.drain(st); return st; };
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const vers = (k, g) => { const d = V.angDiff(Math.atan2(g.y - k.y, g.x - k.x), k.a); return { mx: borne(d * 2.2, -1, 1), my: Math.abs(d) > 1.2 ? -0.5 : -1 }; };
const tuiles = (f) => { for (let j = 0; j < L.N; j++) for (let i = 0; i < L.N; i++) f((L.X0 + i + 0.5) * T, (L.Y0 + j + 0.5) * T, L.TU()[j * L.N + i]); };

test('la ville ne bouge pas : mêmes tuiles, mêmes lieux, mêmes trajets qu’avant l’île', () => {
  const A = charger('m8-large.js'); assert(!A.L); let n = 0;
  for (let y = 0; y < V.H; y++) for (let x = 0; x < V.W; x++) { assert.strictEqual(V.tileAt((x + 0.5) * T, (y + 0.5) * T), A.V.tileAt((x + 0.5) * T, (y + 0.5) * T)); n++; }
  assert.strictEqual(JSON.stringify(V.city().places), JSON.stringify(A.V.city().places)); assert.strictEqual(JSON.stringify(V.city().docks), JSON.stringify(A.V.city().docks)); assert(n > 12000);
  const r = (M) => JSON.stringify(M.V.route(500, 500, 2500, 2900)); assert.strictEqual(r({ V }), r(A));
});
test('l’île existe pour toute la simulation : tuiles, quartier, sol, bâtiments, GPS', () => {
  let terre = 0, bat = 0; tuiles((x, y, t) => { assert.strictEqual(V.tileAt(x, y), t); if (t !== V.WATER) { terre++; assert.strictEqual(V.districtAt(x, y), 'ile'); assert(L.sol(x, y) > -6); } else assert.strictEqual(L.sol(x, y), -7); if (t === V.BUILD) { bat++; assert(L.toit(x, y) > L.relief(x, y) + 10 && V.solidTile(Math.floor(x / T), Math.floor(y / T))); } });
  assert(terre > 450 && terre < 900 && bat > 40, terre + ' ' + bat); assert(L.sol(L.SOMMET.x, L.SOMMET.y) > 165, 'sommet');
  const r = V.route(1000, 1000, L.SOMMET.x, L.SOMMET.y); assert(r.pts.length > 6 && dist(r.pts[r.pts.length - 1], L.SOMMET) < 1, 'GPS jusqu’au sommet');
  const o = V.pushOut((L.X0 + 9.2) * T, (L.Y0 + 12) * T, 9); assert(o.hit, 'les murs repoussent');
});
test('chaque lieu, engin, habitant, objet et tremplin de l’île est sur un sol libre', () => {
  L.SPOTS.forEach((s) => { const t = V.tileAt(s.x, s.y); assert(t !== V.BUILD, s.id); if (!V.CARS[s.t].vol) assert(t !== V.WATER, s.id); });
  L.OBJETS.concat([L.PISTE, L.HANGAR, L.SOMMET, L.CRIQUE]).forEach((q, i) => assert([V.BUILD, V.WATER].indexOf(V.tileAt(q.x, q.y)) < 0, 'objet ' + i));
  assert.strictEqual(L.RAMPES.length, 12); L.RAMPES.forEach((r) => { assert([V.BUILD, V.WATER].indexOf(V.tileAt(r.x, r.y)) < 0, r.id); V.city().places.forEach((p) => assert(dist(p.door, r) > 75, r.id + ' devant ' + p.id)); if (r.x < V.W * T) assert(V.tileAt(r.x, r.y) !== V.ROAD, r.id + ' sur la chaussée'); });
});
test('accès à pied et par la mer : du ponton jusqu’au sommet, sans mur ni saut', () => {
  const st = neuf(), d = L.DOCKS[0]; V.teleport(st, d.x + 70, d.y + 40); const r = V.route(st.player.x, st.player.y, L.SOMMET.x, L.SOMMET.y).pts; let i = 1;
  for (let k = 0; k < 60 * 200 && i < r.length; k++) { const q = r[i], a = Math.atan2(q.y - st.player.y, q.x - st.player.x); if (dist(q, st.player) < 24) i++; Core.step(st, DT, { mx: Math.cos(a), my: Math.sin(a), sprint: true }); }
  Core.drain(st); assert(dist(st.player, L.SOMMET) < 60, 'arrivé au sommet, reste ' + Math.round(dist(st.player, L.SOMMET))); assert(L.sol(st.player.x, st.player.y) > 160);
  const s2 = neuf(), dk = V.city().docks[0], b = V.makeCar(s2, 'bateau', dk.x, dk.y, 0, null, { pret: true }); s2.player.x = dk.x; s2.player.y = dk.y; V.enterCar(s2, b); let mini = 1e9;
  for (let k = 0; k < 60 * 40 && mini > 130; k++) { mini = Math.min(mini, dist(b, d)); Core.step(s2, DT, vers(b, d)); } assert(mini <= 130, 'le hors-bord atteint le ponton ' + mini);
});

test('vol complet d’un débutant : gaz à fond, décollage, tour, descente, posé sur la piste', () => {
  const st = neuf(), k = L.donner(st, 'libellule', L.PISTE); let t = 0, dec = 0, hm = 0; assert(k && st.rt.playerCar === k);
  for (; t < 8; t += DT) { Core.step(st, DT, { my: -1 }); if (!dec && k.h > 0) dec = t; hm = Math.max(hm, k.h || 0); } assert(dec > 0 && dec < 3, 'décolle tout seul : ' + dec); assert(hm > 100, 'monte tout seul : ' + hm);
  const h0 = k.h; for (let i = 0; i < 240; i++) Core.step(st, DT, {}); assert(k.h > 0 && k.hp === k.maxhp, 'mains libres : il reste en l’air');
  const app = { x: L.PISTE.x - 900, y: L.PISTE.y }; for (let i = 0; i < 60 * 40 && dist(k, app) > 130; i++) Core.step(st, DT, vers(k, app)); assert(h0 && dist(k, app) <= 130, 'retour face à la piste');
  let pose = 0; for (let i = 0; i < 60 * 30 && !pose; i++) { const q = { x: L.PISTE.x + 400, y: L.PISTE.y }, o = vers(k, q); o.my = k.x > L.PISTE.x - 520 ? 1 : -1; Core.step(st, DT, o); if (!(k.h > 0)) pose = 1; }
  for (let i = 0; i < 120; i++) Core.step(st, DT, { my: 1 }); const ev = Core.drain(st); assert(pose && k.hp > k.maxhp * 0.7, 'posé en douceur, reste ' + k.hp); assert(ev.some((e) => e.type === 'large' && e.data.k === 'pose')); assert.strictEqual(st.large.vols, 1);
});
test('décollage et amerrissage sur l’eau, et l’engin contourne ou survole les tours', () => {
  const st = neuf(), q = { x: (V.W + 8) * T, y: 1500, a: Math.PI / 2 }, k = L.donner(st, 'libellule', q); for (let i = 0; i < 300; i++) Core.step(st, DT, { my: -1 }); assert(k.h > 20, 'décolle de l’eau');
  for (let i = 0; i < 60 * 25 && k.h > 0; i++) Core.step(st, DT, { my: 1 }); assert(!(k.h > 0) && V.tileAt(k.x, k.y) === V.WATER && k.hp > 60, 'amerrit');
  const s2 = neuf(), p = L.donner(s2, 'martinet', { x: 10 * T, y: 57 * T, a: 0 }); p.h = p.pal = 150; p.v = 300; let dedans = 0, bas = 1e9; for (let i = 0; i < 60 * 14; i++) { Core.step(s2, DT, { my: -1 }); if (p.h > 0 && L.toit(p.x, p.y) > p.h + 4) dedans++; bas = Math.min(bas, p.hp); } assert.strictEqual(dedans, 0, 'jamais dans un immeuble'); assert(bas > 0 || s2.player.para || !s2.player.car, 'jamais éliminé');
});
test('sauter en vol : parachute, atterrissage au sec, aucun dégât, jamais éliminé', () => {
  [[L.P(12, 24)], [L.P(-6, 20)], [{ x: 57 * T, y: 57 * T }], [{ x: 30 * T, y: 40 * T }]].forEach(([q], n) => {
    const st = neuf(n + 3), k = L.donner(st, 'libellule', q), pv = st.player.hp; k.h = 500; k.v = 200; for (let i = 0; i < 20; i++) Core.step(st, DT, { my: -1 }); assert(V.exitCar(st) && st.player.para && !st.player.car);
    for (let i = 0; i < 60 * 40 && st.player.para; i++) Core.step(st, DT, { mx: Math.sin(i / 40) }); assert(!st.player.para, 'posé'); assert(V.tileAt(st.player.x, st.player.y) !== V.WATER && V.tileAt(st.player.x, st.player.y) !== V.BUILD && st.player.hp >= pv);
    for (let i = 0; i < 600; i++) Core.step(st, DT, {}); assert(!(k.h > 0), 'l’engin vide redescend aussi');
  });
});

test('les 12 tremplins font vraiment sauter, mesurent en mètres et gardent le record', () => {
  L.RAMPES.forEach((r) => {
    const D = r.x > V.W * T ? 110 : 230, st = neuf(), k = V.makeCar(st, 'sport', r.x - r.c * D, r.y - r.s * D, r.a, null, { pret: true }); st.player.x = k.x; st.player.y = k.y; V.enterCar(st, k); let h = 0, ev = [];
    for (let i = 0; i < 60 * 5; i++) { Core.step(st, DT, { my: ev.length ? 1 : -1 }); h = Math.max(h, k.h > 0 ? k.h - Math.max(0, L.relief(k.x, k.y)) : 0); ev = ev.concat(Core.drain(st).filter((e) => e.type === 'large' && e.data.k === 'saut')); }
    assert(ev.length === 1 && ev[0].data.d > 14, r.id + ' : ' + JSON.stringify(st.large.sauts)); assert(h > 14 && k.hp > 0, r.id); assert.strictEqual(st.large.sauts[r.id], ev[0].data.d); assert(!(k.h > 0));
  });
  const st = neuf(), a = st.money.propre, r = L.RAMPES[1], k = V.makeCar(st, 'moto', r.x - r.c * 230, r.y - r.s * 230, r.a, null, { pret: true }); st.player.x = k.x; st.player.y = k.y; V.enterCar(st, k); for (let i = 0; i < 300; i++) Core.step(st, DT, { my: -1 }); assert(st.large.sauts[r.id] > 14 && st.money.propre > a, 'les motos sautent et la prime est versée');
});
test('un tremplin pris de côté repousse ; la circulation ordinaire n’en approche pas', () => {
  const r = L.RAMPES[1], st = neuf(), k = V.makeCar(st, 'citadine', r.x - r.s * 60, r.y + r.c * 60, Math.atan2(-r.c, r.s), null, { pret: true }); st.player.x = k.x; st.player.y = k.y; V.enterCar(st, k); let h = 0; for (let i = 0; i < 90; i++) { Core.step(st, DT, { my: -1 }); h = Math.max(h, k.h || 0); } assert.strictEqual(h, 0);
  const s2 = neuf(11); V.teleport(s2, r.x + 60, r.y); let sur = 0; for (let i = 0; i < 60 * 25; i++) { Core.step(s2, DT, {}); if (s2.rt.cars.some((c) => c.drv === 'npc' && L.hRampe(c.x, c.y) > 0)) sur++; } assert.strictEqual(sur, 0);
});

const jouer = (id) => { // robot des trois activités
  const st = neuf(); V.teleport(st, L.PISTE.x, L.PISTE.y + 40); assert(Core.applyAction(st, 'jobStart', { id }).ok, id); const ev = [];
  for (let i = 0; i < 60 * 170 && st.job; i++) { const k = st.rt.playerCar, g = st.job.tgt; if (id === 'largage' && k && k.h > 0) { const f = 0.45 * k.v * (k.h - Math.max(0, L.sol(k.x, k.y))) / L.CHUTE; if (Math.hypot(k.x + Math.cos(k.a) * f - g.x, k.y + Math.sin(k.a) * f - g.y) < 22) Core.applyAction(st, 'larguer'); } Core.step(st, DT, k && g ? vers(k, g) : {}); Core.drain(st).forEach((e) => ev.push(e)); } return { st, ev };
};
test('les trois activités se terminent, paient et notent une médaille', () => ['anneaux', 'largage', 'tourile'].forEach((id) => { const o = jouer(id); assert(!o.st.job && o.ev.some((e) => e.type === 'jobOk'), id); assert(o.st.side.best[id] > 0 && o.st.money.propre > neuf().money.propre, id); if (id === 'anneaux') assert(o.st.large.martinet, 'le Martinet est débloqué'); }));
test('les trois missions du large se jouent jusqu’au bout', () => {
  ['il1', 'il2', 'il3'].forEach((id) => {
    const st = neuf(); X.SM[id].req.forEach((r) => { st.story.done.push(r); }); st.large.martinet = true; const m = X.pos(X.SM[id].at); V.teleport(st, m.x, m.y); const r = Core.applyAction(st, 'storyStart', { id }); assert(r.ok, id + ' ' + r.why); let g = 0;
    for (let i = 0; i < 60 * 260 && st.story.active; i++) {
      const a = st.story.active, s = X.SM[id].steps[a.i], k = st.rt.playerCar, t = a.tgt; let inp = {};
      if (s.k === 'car' && t && !k) { const c = st.rt.cars.filter((q) => q.type === s.car).sort((p, q) => dist(p, t) - dist(q, t))[0]; if (c) { V.teleport(st, c.x, c.y); V.enterCar(st, c); } }
      else if ((s.k === 'goto' || s.k === 'hold') && t) { if (k) V.exitCar(st); if (dist(st.player, t) > 40 && i > g) { V.teleport(st, t.x, t.y); g = i + 120; } }
      else if (k && t) {
        if (s.k === 'pose') { const loin = { x: L.PISTE.x - 900, y: L.PISTE.y }; if (!a.appr && dist(k, loin) > 150) inp = vers(k, loin); else { a.appr = 1; inp = vers(k, { x: L.PISTE.x + 600, y: L.PISTE.y }); inp.my = k.x > L.PISTE.x - 560 || !(k.h > 0) ? 1 : -1; } }
        else { inp = vers(k, t); if (s.k === 'largue' && k.h > 0) { const f = 0.45 * k.v * (k.h - Math.max(0, L.sol(k.x, k.y))) / L.CHUTE; if (Math.hypot(k.x + Math.cos(k.a) * f - t.x, k.y + Math.sin(k.a) * f - t.y) < 26) Core.applyAction(st, 'larguer'); } }
      }
      Core.step(st, DT, inp); Core.drain(st);
    }
    assert(!st.story.active && st.story.done.indexOf(id) >= 0, id + ' bloquée à ' + JSON.stringify(st.story.active));
  });
});
test('bigornes d’or et boutique du bazar', () => {
  const st = neuf(); L.OBJETS.forEach((q) => { V.teleport(st, q.x, q.y); for (let i = 0; i < 20; i++) Core.step(st, DT, {}); }); assert.strictEqual(st.large.obj.length, 5); assert(L.RAYON.length >= 4);
  V.teleport(st, L.LIEUX[0].door.x, L.LIEUX[0].door.y); const a = st.money.propre; assert(Core.applyAction(st, 'ileAchat', { id: 'fumee' }).ok && st.large.fumee && st.money.propre < a);
});

test('sauvegarde : une ancienne partie s’ouvre, une nouvelle garde ses records, on ne reste pas suspendu en l’air', () => {
  const A = charger('m8-large.js'), old = A.Core.newGame(3); A.Core.skipTutorial(old); for (let i = 0; i < 120; i++) A.Core.step(old, DT, {}); const st = Core.deserialize(A.Core.serialize(old)); assert(st.large && st.large.obj.length === 0); assert(Math.abs(st.player.x - old.player.x) < 1); for (let i = 0; i < 300; i++) Core.step(st, DT, {});
  st.large.sauts.haie = 31.5; st.large.martinet = true; const k = L.donner(st, 'libellule', L.P(8, 27, { a: 0 })); k.h = 300; k.v = 200; Core.step(st, DT, {}); const s = Core.deserialize(Core.serialize(st)); assert(s.large.sauts.haie === 31.5 && s.large.martinet && !s.player.para); for (let i = 0; i < 60; i++) Core.step(s, DT, {}); assert(V.tileAt(s.player.x, s.player.y) !== V.WATER && V.tileAt(s.player.x, s.player.y) !== V.BUILD);
});
test('coop : l’invité vole, l’hôte et l’autre joueur voient la même altitude, le parachute aussi', () => {
  const m = {}, me = C.loadMe({ getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }), st = C.newWorld(777, me), q = [], G = {};
  const host = new C.Host(st, { send: (p, x) => q.push([p, JSON.stringify(x)]), broadcast: (x) => Object.keys(G).forEach((p) => q.push([p, JSON.stringify(x)])), close: () => {} });
  ['i1', 'i2'].forEach((id) => { const g = G[id] = new C.Guest(null, { id, name: id, level: 9, xp: 0, xpFrac: 0, sp: 0 }); host.onConnect(id); g.tr = { send: (x) => q.push(['h', JSON.stringify(x), id]) }; g.hello(); });
  let now = 1000; const livrer = () => { while (q.length) { const [a, x, de] = q.shift(); if (a === 'h') host.onMessage(de, JSON.parse(x)); else G[a].onMessage(JSON.parse(x), now); } };
  livrer(); host.start(); livrer(); const pas = (s, f) => { for (let i = 0; i < s * 30; i++) { now += 1000 / 30; host.step(1 / 30, {}, now); Core.drain(st); for (const id in G) { G[id].frame(1 / 30, id === 'i1' && f ? f(G[id].st) : {}, now); Core.drain(G[id].st); } livrer(); } };
  pas(1); const s1 = st.coop.players.i1.s; const pl = s1.player; pl.x = L.PISTE.x; pl.y = L.PISTE.y; pas(1);
  const c = V.makeCar(st, 'libellule', L.PISTE.x, L.PISTE.y, 0, null, { pret: true, keep: true }), g = G.i1, monte = () => ({ my: -1 });
  C.swapIn(st, 'i1'); V.enterCar(st, c); C.swapIn(st, me.id); pas(0.6); assert(g.st.rt.playerCar && g.st.rt.playerCar.id === c.id, 'l’invité est à bord');
  pas(6, monte); const moi = g.st.rt.playerCar, h = st.rt.cars.find((x) => x.id === c.id), a = G.i2.st.rt.cars.find((x) => x.id === c.id); assert(moi && moi.h > 60, 'l’invité vole ' + (moi && moi.h)); assert(h && Math.abs(h.h - moi.h) < 60, 'hôte : ' + (h && h.h) + ' / ' + moi.h); if (a) assert(Math.abs(a.h - moi.h) < 90, 'autre invité : ' + a.h);
  let une = true; pas(0.5, () => { const e = une; une = false; return { enter: e }; }); assert(g.st.player.para, 'parachute chez l’invité'); const v = G.i2.buf[G.i2.buf.length - 1].pl.find((p) => p.id === 'i1'); assert(v && v.ph > 0, 'voile visible chez les autres'); pas(14); assert(!g.st.player.para);
});
console.log(process.exitCode ? '\nDes tests échouent.' : '\n' + nb + ' tests réussis.');
