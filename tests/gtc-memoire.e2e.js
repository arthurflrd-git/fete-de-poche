#!/usr/bin/env node
/* Mémoire de Grand Thune City dans Chrome (voir docs/TECHNIQUE.md) : rien ne s'accumule, et rien d'utile n'est supprimé trop tôt. Environ 1 min 30.
 *   node tests/gtc-memoire.e2e.js [regions|lieux|perte|flux|telephone]   (sans nom : tout, deux à la fois) ; CYCLES=8 pour insister */
'use strict';
const assert = require('assert'), N = require('../tools/navigateur.js'), M = require('../tools/memoire-gtc.js'), CYCLES = +process.env.CYCLES || 4;
/* Relevé complet : textures, tampons, toiles vivantes et mémoire JavaScript, ménage fait. */
async function etat(p) { await N.wait(500); const r = await M.releve(p); r.js = await M.menage(p); r.toiles = await p.evaluate(() => MEM.vivantes().reduce((s, c) => s + c.mo, 0)); assert(!r.err, r.err); return r; }
const suite = (l, k) => l.map((e) => Math.round(e[k] * 10) / 10).join(' → ');
/* Du deuxième tour au dernier, chaque compteur reste stable (le premier tour peut encore préparer ce qui n'avait jamais servi). */
function stable(l, quoi) { const a = l[1], z = l[l.length - 1]; [['n', 0], ['mo', 0.1], ['tampons', 1.5], ['cibles', 0.1], ['programmes', 1], ['toiles', 1], ['js', 5]].forEach(([k, t]) => assert(z[k] <= a[k] + t, quoi + ' : ' + k + ' augmente : ' + suite(l, k))); assert.strictEqual(z.crees - z.detruites, z.n, 'chaque texture créée est encore là, ou détruite'); }
/* La même vue, à la même heure, rue vide : pour comparer deux images. */
const vue = (p, x, y, a) => p.evaluate((x, y, a) => { const st = BetonUI.state(), g = document.createElement('canvas'); g.width = 320; g.height = 180; let r = null; st.clock = 780; st.weather.k = 'soleil'; st.rt.cars = st.rt.cars.filter((c) => c === st.rt.playerCar); st.rt.peds = []; BetonVille.teleport(st, x, y); st.player.a = a; GTC3D.camera.yaw = a; GTC3D.camera.init = false; const t = st.t; st.t = 1200;
  for (let i = 0; i < 3; i++) GTC3D.photographier(st, {}, 320, (c) => { const k = g.getContext('2d', { willReadFrequently: true }); k.drawImage(c, 0, 0, 320, 180); r = Array.from(k.getImageData(0, 0, 320, 180).data); }); st.t = t; g.width = 0; return r; }, x, y, a);
const ecart = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
/* Plein midi, ciel stable, lampadaires éteints : l'image ne change plus d'elle-même. */
const midi = async (p, n) => { for (let i = 0; i < n; i++) { await p.evaluate(() => { const s = BetonUI.state(); s.clock = 780; s.weather.k = 'soleil'; }); await N.wait(500); } };
const garder = (n, d) => { if (process.env.PHOTOS) require('fs').writeFileSync(require('path').join(process.env.PHOTOS, n + '.ppm'), Buffer.concat([Buffer.from('P6 320 180 255\n'), Buffer.from(d.filter((v, i) => i % 4 < 3))])); };
const POINTS = [[2210, 1392, 0], [2020, 948, 1.57], [624, 2320, 0], [4992, 2336, 3.14]]; // centre, îlots de la norme graphique, quais, île

async function regions(br, u) {
  const p = await M.ouvrir(br, u, 'moyen'), depart = await etat(p), l = [], la = []; assert(depart.tas < 40, 'copies d’images encore gardées : ' + depart.tas.toFixed(1) + ' Mo');
  for (let i = 0; i < CYCLES; i++) { await M.voyage(p); la.push(await etat(p)); await M.voyage(p); l.push(await etat(p)); }
  stable(l, 'Port-Lagune'); stable(la, 'région d’essai'); assert.strictEqual(l[0].n, depart.n, 'mêmes textures au retour'); assert(la[0].mo < depart.mo / 4, 'le décor quitté rend ses textures'); assert.deepStrictEqual(p.erreurs, []);
  return CYCLES + ' allers-retours : textures ' + suite(l, 'n') + ' ; JavaScript ' + suite(l, 'js') + ' Mo ; toiles ' + suite(l, 'toiles') + ' Mo';
}
/* Usine, cabine d'essayage, mode photo et qualité : ouverts et fermés en boucle. */
async function lieux(br, u) {
  const p = await M.ouvrir(br, u, 'moyen'), l = []; await p.evaluate(() => { const g = BetonUI.state(); g.cash = 1e6; g.props.pl1 = g.props.pl1 || BetonEco.buyProperty(g, 'pl1'); });
  for (let i = 0; i < CYCLES; i++) {
    await p.evaluate(() => { BetonSceneUI.ouvrirGarde(false); }); await p.waitForFunction(() => GTC3D.cine.mode() === 'essai', { timeout: 15000 }); await N.wait(300); await p.evaluate(() => BetonSceneUI.fermer(true));
    await p.evaluate(() => { BetonSceneUI.ouvrirPhoto(); }); await p.waitForFunction(() => GTC3D.cine.mode() === 'photo', { timeout: 15000 }); await p.evaluate(() => document.getElementById('ph-clic').click()); await N.wait(900); await p.evaluate(() => { BetonSceneUI.fermer(); BetonSceneUI.fermer(true); });
    for (const q of ['bas', 'haut', 'moyen']) { await p.evaluate((q) => GTC3D.reglerGfx(q), q); await N.wait(150); await M.fini(p); await N.wait(200); }
    l.push(await etat(p));
  }
  stable(l, 'cabine, photo, qualité'); assert.deepStrictEqual(p.erreurs, []); await p.close();
  const q = await br.newPage(), f = []; q.erreurs = []; q.on('pageerror', (e) => q.erreurs.push(String(e))); await q.setViewport({ width: 1280, height: 720 }); await q.evaluateOnNewDocument(M.espion); await q.goto(u + 'gtc/index.html?dev=usine&gfx=moyen', { waitUntil: 'load' }); await M.fini(q);
  for (let i = 0; i < CYCLES; i++) { await q.evaluate(() => document.getElementById('f-back').click()); await q.waitForFunction(() => document.getElementById('factory').hidden && GTC3D.charge() == null, { timeout: 8000 }); await N.wait(600);
    await q.evaluate(() => { const s = BetonUI.state(), d = BetonVille.propDef('pl1').door; BetonVille.teleport(s, d.x, d.y); s.wanted.lvl = 0; }); await N.wait(500); await q.keyboard.press('e'); await N.wait(400); await q.evaluate(() => { document.getElementById('pd-enter').click(); }); await q.waitForFunction(() => !document.getElementById('factory').hidden, { timeout: 8000 }); await N.wait(900); f.push(await etat(q)); }
  stable(f, 'usine'); assert.deepStrictEqual(q.erreurs, []); return CYCLES + ' tours : textures ' + suite(l, 'n') + ' ; JavaScript ' + suite(l, 'js') + ' Mo ; usine ' + suite(f, 'n') + ', ' + suite(f, 'js') + ' Mo';
}
/* La carte graphique redémarre (veille, téléphone chargé) : les images rendues sont repeintes, la ville redevient la même, deux fois de suite. */
async function perte(br, u) {
  const p = await M.ouvrir(br, u, 'moyen'), ref = [], d = []; await midi(p, 16); for (const q of POINTS) { await vue(p, ...q); await N.wait(700); ref.push(await vue(p, ...q)); garder('perte-avant-' + ref.length, ref[ref.length - 1]); } const a = await etat(p), t = [];
  for (let i = 0; i < 2; i++) {
    await p.evaluate(() => { const x = window.PERTE = window.PERTE || GTC3D.ctx().renderer.getContext().getExtension('WEBGL_lose_context'); x.loseContext(); }); await p.waitForFunction(() => !GTC3D.is3D()); await N.wait(300); const t0 = Date.now(); await p.evaluate(() => PERTE.restoreContext());
    await p.waitForFunction(() => GTC3D.is3D()); await N.wait(200); await M.fini(p); t.push(((Date.now() - t0) / 1000).toFixed(1)); await midi(p, 6); for (const q of POINTS) { await vue(p, ...q); await N.wait(700); const im = await vue(p, ...q), e = ecart(ref[d.length % POINTS.length], im); garder('perte-apres-' + (d.length + 1), im); d.push(+e.toFixed(2)); assert(e < 4, 'image différente en ' + q + ' : ' + e.toFixed(1) + ' sur 255'); }
    const b = await etat(p); assert.strictEqual(b.n, a.n, 'mêmes textures'); assert(b.tas < 40, 'copies de nouveau rendues : ' + b.tas); assert(b.js < a.js + 6, 'JavaScript : ' + a.js + ' → ' + b.js);
  }
  /* Appareil très rapide : tous les travaux tiennent dans une seule image. Les copies doivent être rendues quand même. */
  await p.evaluate(() => { const c = GTC3D.ctx().chantier, f = c.avancer; c.avancer = () => f(1e9); PERTE.loseContext(); }); await p.waitForFunction(() => !GTC3D.is3D()); await N.wait(300); await p.evaluate(() => PERTE.restoreContext()); await p.waitForFunction(() => GTC3D.is3D()); await N.wait(200); await M.fini(p); await N.wait(700);
  const vite = await etat(p); assert(vite.tas < 40, 'copies rendues même si tout finit en une image : ' + vite.tas);
  assert.deepStrictEqual(p.erreurs, []); return 'ville repeinte en ' + t.join(' puis ') + ' s ; écart d’image ' + d.join(' / ') + ' sur 255';
}
/* Grande région simulée : quartiers construits et rendus sans cesse. Une matière créée tard, ou un quartier reconstruit, trouve toujours ses images. */
async function flux(br, u) {
  const p = await br.newPage(); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e))); p.on('console', (m) => { if (/GL_|THREE|GTC3D/.test(m.text())) p.erreurs.push(m.text().slice(0, 300)); });
  await p.setViewport({ width: 1000, height: 600 }); await p.evaluateOnNewDocument(M.espion); await N.moteurGTC(p, (G) => { G.flux = { proche: 250, charge: 400, libere: 600 }; });
  await p.goto(u + 'gtc/index.html?dev=jeu&gfx=moyen&secteur=1', { waitUntil: 'load' }); await M.fini(p); await p.evaluate(() => { const st = BetonUI.state(); st.tuto.done = true; st.raidCd = 1e9; st.story.active = null; BetonUI.closeDlg(); });
  const ref = [], l = []; await midi(p, 16); for (let i = 0; i < 3; i++) { await midi(p, 2); for (let k = 0; k < POINTS.length - 1; k++) { const q = POINTS[k]; await vue(p, ...q); await N.wait(300); await M.fini(p); await N.wait(500); const im = await vue(p, ...q); garder('flux-' + i + '-' + k, im); if (i) { const e = ecart(ref[k], im); assert(e < 4, 'quartier différent après reconstruction : ' + e.toFixed(1)); } else ref.push(im); } l.push(await etat(p)); }
  stable(l, 'grande région'); assert.deepStrictEqual(p.erreurs, []); assert(await p.evaluate(() => GTC3D.ctx().p.monde.secteurs.liste.some((s) => s.etat === 0)), 'des quartiers sont bien rendus'); return '3 tours : textures ' + suite(l, 'n') + ' ; géométrie ' + suite(l, 'tampons') + ' Mo ; JavaScript ' + suite(l, 'js') + ' Mo';
}
/* Téléphone : grandes images à demi-taille, enseignes repeintes et carte graphique perdue comprises ; ordinateur et qualité « Beau » : images entières. */
async function telephone(br, u) {
  const p = await M.ouvrir(br, u, 'moyen', true), a = await etat(p), grandes = (r) => r.l.filter((t) => t.l * t.h > 1024 * 1024 && t.mo > 6).length; assert(a.mo <= 150, 'textures sur téléphone : ' + a.mo.toFixed(0) + ' Mo'); assert.strictEqual(grandes(a), 0);
  await p.evaluate(() => { window.PERTE = GTC3D.ctx().renderer.getContext().getExtension('WEBGL_lose_context'); PERTE.loseContext(); }); await p.waitForFunction(() => !GTC3D.is3D()); await N.wait(300); await p.evaluate(() => PERTE.restoreContext()); await p.waitForFunction(() => GTC3D.is3D()); await N.wait(200); await M.fini(p);
  const b = await etat(p); assert(b.mo <= a.mo + 0.1 && b.n === a.n, 'après redémarrage : ' + b.mo); assert.deepStrictEqual(p.erreurs, []); await p.close();
  const q = await M.ouvrir(br, u, 'haut', true), c = await etat(q); assert(grandes(c) >= 6, '« Beau » garde les images entières'); assert.deepStrictEqual(q.erreurs, []); return 'textures ' + a.mo.toFixed(0) + ' Mo, ' + b.mo.toFixed(0) + ' après redémarrage de la carte ; « Beau » : ' + c.mo.toFixed(0) + ' Mo';
}
(async () => {
  const s = await N.serve(), TOUT = { regions, lieux, perte, flux, telephone }, choix = Object.keys(TOUT).filter((k) => process.argv.includes(k)), file = choix.length ? choix : Object.keys(TOUT); let ko = 0;
  const un = async () => { let k; while ((k = file.shift())) { const br = await N.launch(); try { console.log('  ok  ' + k + ' : ' + await TOUT[k](br, s.url)); } catch (e) { ko++; console.log('  ÉCHEC ' + k + ' : ' + (e.stack || e).toString().slice(0, 700)); } await br.close(); } };
  await Promise.all([un(), un()]); s.close(); process.exit(ko ? 1 : 0);
})();
