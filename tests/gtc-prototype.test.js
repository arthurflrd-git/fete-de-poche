#!/usr/bin/env node
/* Prototype des années 1980 (étape 5), règles et fichiers, sans navigateur : il n'existe pas dans le jeu normal, il roule, il ne touche à aucune sauvegarde. Environ 5 s. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const SITE = path.join(__dirname, '..', 'site', 'gtc'), DIR = path.join(SITE, 'js'), DT = 1 / 30, ID = 'costa-80';
const FICHIERS = ['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', 'm7-ville-vivante.js', 'm8-large.js', 'm9-rue.js', 'm10-scene.js', 'm11-voyage.js', 'm5-coop.js'];
function charger(proto, stockage) {
  const c = { console, Math, JSON, Date, localStorage: stockage }; c.globalThis = c; vm.createContext(c); const lire = (f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), c, { filename: f });
  FICHIERS.forEach(lire); if (proto) { c.GTCProto = { region: ID, heure: 1065, entree: null }; lire('regions/costa-80.js'); }
  return Object.assign(vm.runInContext('({ Core: BetonCore, R: BetonRegions, V: BetonVille, A: BetonAction, X: BetonEmpire })', c), { c });
}
function prototypeJs(recherche) { // exécute prototype.js avec une adresse donnée
  const ecrits = [], c = { location: { search: recherche }, document: { currentScript: { src: 'js/prototype.js?v=1' }, write: (s) => ecrits.push(s) } }; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(DIR, 'prototype.js'), 'utf8'), c); return { P: vm.runInContext('GTCProto', c), ecrits };
}
let ko = 0; function test(n, f) { try { f(); console.log('✓ ' + n); } catch (e) { ko++; console.log('✗ ' + n + '\n    ' + String(e.stack).split('\n').slice(0, 5).join('\n    ')); } }

test('sans ?proto=, rien n’est chargé ; avec un nom inconnu non plus', () => {
  ['', '?gfx=bas', '?proto=', '?proto=inconnu', '?proto=constructor', '?proto=__proto__'].forEach((q) => { const r = prototypeJs(q); assert.strictEqual(r.P, null, q); assert.strictEqual(r.ecrits.length, 0, q); });
  const page = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'); assert(!/costa-80|kit-rue|epoque-80/.test(page), 'la page ne cite aucun fichier du prototype'); const o = (f) => page.indexOf('src="js/' + f + '?'); assert(o('regions.js') > 0 && o('regions.js') < o('prototype.js') && o('3d/persos.js') < o('prototype.js') && o('prototype.js') < o('ui.js'), 'prototype.js est lu après les régions et la 3D, avant ui.js');
});
test('avec ?proto=costa-80, tous les fichiers demandés existent ; l’heure est bornée', () => {
  const r = prototypeJs('?proto=costa-80&heure=22'); assert.strictEqual(r.P.region, ID); assert.strictEqual(r.P.heure, 1320); assert.strictEqual(prototypeJs('?proto=costa-80&heure=99').P.heure, 1065); assert(r.ecrits.length >= 4);
  r.ecrits.forEach((s) => { const f = /src="(js\/[^?"]+)/.exec(s)[1]; assert(fs.existsSync(path.join(SITE, f)), f); });
});
test('la région n’est pas dans le jeu normal, et aucune route n’y mène', () => {
  const N = charger(false); assert.deepStrictEqual([...N.R.liste()], ['port-lagune']); const P = charger(true); assert.strictEqual(P.R.fiche(ID).id, ID); assert.strictEqual(P.R.DEFAUT, 'port-lagune'); assert.strictEqual(P.Core.newGame(5).region, 'port-lagune', 'une partie ordinaire commence toujours à Port-Lagune');
});
test('10 minutes dans la rue : circulation et passants présents, jamais en mer, mêmes tirages à chaque fois', () => {
  const tour = () => { const { Core, V } = charger(true), st = Core.newGame(5, ID); Core.skipTutorial(st); let mer = 0, aut = 0, max = 0, gens = 0, n = 0; for (let i = 0; i < 18000; i++) { Core.step(st, DT, { mx: Math.sin(i / 200) * 0.6, my: Math.cos(i / 170) * 0.6 }); if (i % 30) continue; Core.drain(st); n++; st.rt.cars.forEach((c) => { if (V.tileAt(c.x, c.y) === V.WATER) mer++; if (c.type !== 'berline' && c.drv === 'npc') aut++; }); max = Math.max(max, st.rt.cars.filter((c) => c.drv === 'npc').length); gens += st.rt.peds.length; } return { mer, aut, max, gens: gens / n, x: st.player.x, y: st.player.y }; };
  const a = tour(), b = tour(); assert.strictEqual(a.mer, 0, 'voitures en mer'); assert.strictEqual(a.aut, 0, 'modèles d’une autre époque'); assert(a.max >= 3, 'circulation : ' + a.max); assert(a.gens >= 4, 'passants : ' + a.gens); assert.deepStrictEqual(a, b);
});
test('aucun carrefour en mer ; la règle ne change rien à Port-Lagune', () => {
  const { V } = charger(true); V.activer(ID); assert(V.hors(0, 1)); assert(!V.hors(1, 1)); assert(V.hors(4, 1)); assert(V.hors(1, -1)); V.activer('port-lagune'); for (let i = -1; i <= V.NB + 1; i++) for (let j = -1; j <= V.NB + 1; j++) assert.strictEqual(V.hors(i, j), i < 0 || j < 0 || i > V.NB || j > V.NB);
});
test('en prototype, aucune écriture ; la partie du joueur reste identique à l’octet près', () => {
  const m = new Map([['beton.save.v1', 'PARTIE DU JOUEUR'], ['autre', '1']]), s = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }, avant = JSON.stringify([...m]);
  const { Core } = charger(true, s); Core.sansSauver(); const st = Core.newGame(5, ID); Core.skipTutorial(st); for (let i = 0; i < 300; i++) Core.step(st, DT, {}); assert.strictEqual(Core.save(st), true, 'le jeu croit avoir sauvé : pas d’alerte'); Core.ecrire('beton.save.v1', () => 'x'); assert.strictEqual(JSON.stringify([...m]), avant);
  const n = charger(false, s); assert.strictEqual(n.Core.ecrire('essai', () => 'y'), true); assert.strictEqual(m.get('essai'), 'y', 'le jeu normal sauvegarde toujours');
});
test('règles d’époque : ni téléphone de poche, ni marque réelle, ni image à télécharger', () => {
  const E = {}; const c = { GTC3D: E }; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(DIR, '3d/epoque-80.js'), 'utf8'), c); const ep = E.epoques['annees-80']; let g = 7; const alea = () => (g = g * 16807 % 2147483647) / 2147483647, choix = (t) => t[Math.floor(alea() * t.length)];
  for (let i = 0; i < 400; i++) { const A = { fem: i % 2 === 0, tel: 1 + i % 3, tet: 1, gros: 1, objs: ['sacdos', 'tel'] }; ep.tenue(A, i < 3 ? { cl80: ['retraite', 'employee', 'livreur'][i] } : {}, { chev: '#17110F' }, choix, alea); assert.strictEqual(A.tel, 0); assert(!A.objs.some((o) => /tel|sacdos/.test(o))); }
  /* proportions communes à tout le jeu : tête d'environ un septième et demi de la taille, jamais agrandie (sauf un peu chez l'enfant) */
  const pe = fs.readFileSync(path.join(DIR, '3d/persos.js'), 'utf8'), tet = [...pe.matchAll(/A\.tet = ([\d.]+)/g)].map((m) => +m[1]); assert(tet.length >= 4 && tet.every((v) => v <= 0.92 || v === 1.16), 'têtes : ' + tet);
  assert.strictEqual(ep.look({ type: 'berline' }), 'ministre8'); assert.strictEqual(ep.look({ type: 'police' }), null);
  ['3d/corps.js', '3d/persos.js', '3d/kit-rue.js', '3d/costa-80.js', '3d/epoque-80.js', 'regions/costa-80.js', 'prototype.js'].forEach((f) => { const t = fs.readFileSync(path.join(DIR, f), 'utf8'); assert(!/https?:|\.png|\.jpe?g|\.glb|\.gltf|\.webp|fetch\(|XMLHttp|TextureLoader/i.test(t), f + ' : tout est fabriqué sur place'); assert(!/\bvice\b|\bmiami\b|leonida|rockstar|\bGTA\b|\bford\b|chevrolet|cadillac|coca|pepsi|sony|marlboro/i.test(t), f + ' : nom réel ou d’un jeu existant'); });
});
process.exit(ko ? 1 : 0);
