#!/usr/bin/env node
/* Écriture sûre des sauvegardes de Grand Thune City, sans navigateur :  node tests/gtc-sauvegarde.test.js
 * Stockage plein, bloqué ou menteur ; copie de secours ; partie illisible mise de côté ; anciennes sauvegardes. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), DIR = path.join(__dirname, '..', 'site', 'gtc', 'js');
const c = { console, Math, JSON, Date }; c.globalThis = c; vm.createContext(c);
['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', 'm7-ville-vivante.js', 'm8-large.js', 'm9-rue.js', 'm10-scene.js', 'm11-voyage.js', 'm5-coop.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), c, { filename: f }));
const { Core, C } = vm.runInContext('({ Core: BetonCore, C: BetonCoop })', c), K = Core.SAVE_KEY, F = require('./gtc-sauvegardes-v1.json');
let nb = 0; const test = (nom, f) => { try { f(); nb++; console.log('  ok  ' + nom); } catch (e) { process.exitCode = 1; console.error('ÉCHEC ' + nom + '\n   ' + (e.stack || e).toString().split('\n').slice(0, 5).join('\n   ')); } };
/* Stockage de `max` caractères, comme un navigateur : au-delà, QuotaExceededError et l'ancienne valeur reste. */
function boite(max) {
  const d = {}, taille = () => Object.keys(d).reduce((s, k) => s + k.length + d[k].length, 0);
  return { d, max: max || Infinity, getItem: (k) => (k in d ? d[k] : null), removeItem: (k) => { delete d[k]; }, setItem(k, v) { v = String(v); const a = d[k]; delete d[k]; if (taille() + k.length + v.length > this.max) { if (a !== undefined) d[k] = a; const e = new Error('plein'); e.name = 'QuotaExceededError'; throw e; } d[k] = v; } };
}
const jeu = () => { const st = Core.newGame(5); st.tuto.done = true; return st; };

test('stockage plein : échec annoncé une seule fois, ancienne partie intacte, fin d’alerte dès que ça remarche', () => {
  const b = c.localStorage = boite(), st = jeu(), vu = []; Core.surSauve((e) => vu.push(e.pb)); assert(Core.save(st)); const avant = b.d[K]; assert.deepStrictEqual(vu, []);
  b.max = avant.length + 100; st.remplissage = 'x'.repeat(5000); for (let i = 0; i < 5; i++) assert.strictEqual(Core.save(st), false); assert.deepStrictEqual(vu, ['plein']); assert.strictEqual(b.d[K], avant); assert.strictEqual(Core.etatSauve().cle, K); assert(Core.etatSauve().ok > 0);
  b.max = Infinity; assert(Core.save(st)); assert.deepStrictEqual(vu, ['plein', '']); assert.strictEqual(Core.etatSauve().pb, '');
});
test('la copie de secours cède sa place à la partie en cours, et revient si cela ne suffit pas', () => {
  const b = c.localStorage = boite(), st = jeu(); Core.save(st); assert(Core.load()); assert.strictEqual(b.d[K + '.secours'], b.d[K]);
  b.max = Object.keys(b.d).reduce((s, k) => s + k.length + b.d[k].length, 0) + 50; st.remplissage = 'x'.repeat(2000); assert(Core.save(st), 'la place de la copie suffit'); assert(!(K + '.secours' in b.d));
  b.max = Infinity; Core.load(); const sec = b.d[K + '.secours'], ici = b.d[K]; b.max = Object.keys(b.d).reduce((s, k) => s + k.length + b.d[k].length, 0) + 10; st.remplissage = 'x'.repeat(60000); assert.strictEqual(Core.save(st), false); assert.strictEqual(b.d[K], ici); assert(sec && b.d[K + '.secours'] === sec, 'copie remise en place'); Core.oublierSauve();
});
test('navigateur qui bloque, stockage absent, stockage qui n’enregistre rien sans le dire', () => {
  const st = jeu(), refus = { getItem() { throw new Error('non'); }, setItem() { throw new Error('non'); }, removeItem() { throw new Error('non'); } };
  for (const b of [refus, undefined, { getItem: () => null, setItem() {}, removeItem() {} }]) { c.localStorage = b; assert.strictEqual(Core.save(st), false); assert.strictEqual(Core.etatSauve().pb, 'bloque'); assert.strictEqual(Core.etatSauve().ok, 0); Core.oublierSauve(); }
  c.localStorage = boite(); st.boucle = st; assert.strictEqual(Core.save(st), false); assert.strictEqual(Core.etatSauve().pb, 'contenu'); Core.oublierSauve();
});
test('coop : le monde et la fiche de joueur sont suivis séparément', () => {
  const b = c.localStorage = boite(), me = C.loadMe(), w = C.newWorld(9, me); assert(C.saveWorld(w) && C.saveMe(me)); b.max = 600; w.remplissage = 'x'.repeat(9000);
  assert.strictEqual(C.saveWorld(w), false); C.saveMe(me); b.max = Infinity; assert(C.saveMe(me)); assert.strictEqual(Core.etatSauve().cle, C.COOP_KEY, 'la fiche réussie ne cache pas le monde raté'); assert(C.saveWorld(w)); assert.strictEqual(Core.etatSauve().pb, '');
  assert(C.loadWorld()); b.d[C.COOP_KEY] = '{abîmé'; assert.strictEqual(C.loadWorld(), null); assert.strictEqual(Core.lireSecours(C.COOP_KEY, C.deserializeWorld).coop.host, me.id);
});
test('partie illisible : jamais écrasée en silence, copie de secours utilisable, « tout effacer » efface tout', () => {
  const b = c.localStorage = boite(), st = jeu(); st.money.propre = 4321; Core.save(st); Core.load(); b.d[K] = b.d[K].slice(0, 200); const casse = b.d[K];
  assert.strictEqual(Core.load(), null); assert.strictEqual(b.d[K], casse, 'lire ne modifie rien'); assert.strictEqual(Core.lireSecours(K, Core.deserialize).money.propre, 4321); assert(Core.mettreDeCote(K)); assert.strictEqual(b.d[K + '.illisible'], casse);
  Core.wipe(); assert.deepStrictEqual(Object.keys(b.d), []); assert.strictEqual(Core.mettreDeCote(K), false); assert.strictEqual(Core.lireSecours(K, Core.deserialize), null);
});
test('anciennes sauvegardes : ouvertes, argent et propriétés gardés, copie de secours fidèle au caractère près', () => {
  for (const n of ['solo', 'bateau', 'debut']) { const b = c.localStorage = boite(), t = JSON.stringify(F[n]); b.d[K] = t; const s = Core.load(); assert(s, n); assert.strictEqual(b.d[K + '.secours'], t); assert.strictEqual(s.money.propre, F[n].money.propre); assert.strictEqual(s.v, 1); assert.deepStrictEqual(Object.keys(s.props), Object.keys(F[n].props)); assert(Core.save(s) && Core.load()); }
  const b = c.localStorage = boite(); b.d[C.COOP_KEY] = JSON.stringify(F.coop); assert(C.loadWorld()); assert.strictEqual(b.d[C.COOP_KEY + '.secours'], JSON.stringify(F.coop));
});
console.log(nb + ' vérifications');
