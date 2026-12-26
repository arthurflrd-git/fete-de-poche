#!/usr/bin/env node
/* Chargement progressif de Grand Thune City dans Chrome (voir docs/CHARGEMENT.md). Environ 1 min.
 *   node tests/gtc-chargement.e2e.js [demarrage|flux|teleport|voyage|qualite|lent|perte|reprise|usine]   (sans nom : tout, deux à la fois) */
'use strict';
const assert = require('assert'), path = require('path'), N = require('../tools/navigateur.js');
const FINI = () => window.GTC3D && GTC3D.pret && GTC3D.charge() == null && GTC3D.chantier() == null;
async function page(br, u, o) {
  o = o || {}; const p = await br.newPage(); p.erreurs = []; await p.setViewport({ width: 1000, height: 600 }); p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400)));
  p.on('console', (m) => { if ((m.type() === 'error' || /THREE\.|GTC3D|GL_INVALID/.test(m.text())) && !/favicon|net::ERR/.test(m.text())) p.erreurs.push(m.text().slice(0, 400)); });
  await p.evaluateOnNewDocument(() => {
    window.LONG = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => LONG.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ['longtask'] });
    window.PAS = [];
  });
  await N.moteurGTC(p, (G, flux) => {
    if (flux) G.flux = flux; let c; const espion = function () { const C = c.apply(this, arguments), s = C.secteurs; C.secteurs = function (o) { const b = o.construire; o.construire = function (x) { window.PAS.push(x.id); return b(x); }; return (window.SEC = s(o)); }; return C; };
    Object.defineProperty(G, 'creerChantier', { get: () => c && espion, set: (f) => { c = f; } });
  }, o.flux || null); // une distance absente vaut l'infini
  if (o.avant) await o.avant(p); await p.goto(u + 'gtc/index.html?dev=jeu&gfx=' + (o.gfx || 'moyen') + (o.q || ''), { waitUntil: 'load', timeout: 90000 }); return p;
}
const attendre = async (p, f, ms) => {
  try { return await p.waitForFunction(f, { timeout: ms || 25000, polling: 40 }); } catch (e) {
    throw new Error(e.message + ' — ' + String(f).slice(0, 90) + ' — ' + await p.evaluate(() => JSON.stringify({ pret: GTC3D.pret, charge: GTC3D.charge(), chantier: GTC3D.chantier(), reste: GTC3D.ctx().chantier.reste(), etats: window.SEC && SEC.liste.map((s) => s.etat).join(''), occupe: window.SEC && SEC.occupe, manque: Object.keys(GTC3D.ctx().p).filter((k) => GTC3D.ctx().p[k].manque && GTC3D.ctx().p[k].manque(260)), foyer: GTC3D.ctx().foyer(), mode: BetonUI.mode(), region: BetonUI.state().region, trajet: document.getElementById('trajet').className })) + ' ' + p.erreurs.join(' | '));
  }
};
const calme = (p) => p.evaluate(() => { const st = BetonUI.state(); st.tuto.done = true; st.raidCd = 1e9; if (st.story) st.story.active = null; st.job = st.raid = null; BetonUI.closeDlg(); });
const aller = (p, x, y) => p.evaluate((x, y) => { const st = BetonUI.state(); st.player.hp = 100; st.wanted.heat = st.wanted.lvl = 0; BetonVille.teleport(st, x, y); }, x, y);

/* Le quartier du joueur d'abord ; jouable avant la fin des travaux ; la page n'est jamais figée longtemps. */
async function demarrage(br, u) {
  const p = await page(br, u), carte = await attendre(p, () => window.GTC3D && GTC3D.ctx() && performance.now()); const t0 = await carte.jsonValue();
  await attendre(p, () => GTC3D.pret && GTC3D.charge() == null); const a = await p.evaluate(() => ({ t: performance.now(), pres: SEC.prets(500), tous: SEC.prets(Infinity) })); assert(a.pres, 'voisinage prêt avant de jouer');
  await attendre(p, FINI); const r = await p.evaluate(() => { const f = GTC3D.ctx().foyer(); return { pas: PAS, d: PAS.map((i) => SEC.distance(SEC.liste[i], f)), n: SEC.liste.length, fin: performance.now(), long: LONG }; });
  assert.strictEqual(new Set(r.pas).size, r.n); assert.strictEqual(r.pas.length, r.n, 'aucun secteur construit deux fois'); assert(r.d[0] === 0 && r.d[r.n - 1] >= r.d[1], 'du plus proche au plus lointain');
  const l = r.long.filter((e) => e[0] > t0), pire = Math.max(0, ...l.map((e) => e[1])), jeu = Math.max(0, ...l.filter((e) => e[0] > a.t + 400).map((e) => e[1])); assert(pire < 900, 'page figée ' + pire + ' ms : ' + JSON.stringify(l)); assert(jeu < 250, 'en jouant : ' + jeu + ' ms');
  assert.deepStrictEqual(p.erreurs, []); return 'jouable à ' + Math.round(a.t) + ' ms, ville complète à ' + Math.round(r.fin) + ' ms ; plus long blocage ' + pire + ' ms, en jouant ' + jeu + ' ms';
}
/* Distances courtes, comme une grande région : on traverse la ville ; ce qui s'éloigne est rendu, ce qui revient est identique, rien ne s'accumule. */
async function flux(br, u) {
  const p = await page(br, u, { flux: { proche: 200, charge: 500, libere: 900 }, q: '&secteur=1' }); await attendre(p, FINI); await calme(p);
  const releve = () => p.evaluate(() => { const i = GTC3D.ctx().renderer.info.memory, s = SEC.liste.filter((x) => x.etat === 2), m = GTC3D.ctx().p.monde; let t = 0, o = 0; s.forEach((x) => x.mailles.forEach((k) => { t += k.geometry.index.count / 3; for (const a in k.geometry.attributes) o += k.geometry.attributes[a].array.byteLength; }));
    return { n: s.length, ids: s.map((x) => x.id).join(), t, mo: +(o / 1048576).toFixed(1), geos: i.geometries + m.rendus(), tex: i.textures, loin: s.filter((x) => SEC.distance(x, GTC3D.ctx().foyer()) > 900).length, esq: s.length }; });
  const PTS = [[1872, 2048], [600, 700], [3000, 700], [2900, 2720], [700, 2700]], tours = [];
  for (let k = 0; k < 3; k++) { const l = []; for (const q of PTS) { await aller(p, q[0], q[1]); await N.wait(700); await attendre(p, FINI); await N.wait(600); await attendre(p, FINI); const e = await releve(); assert.strictEqual(e.loin, 0, 'secteurs lointains gardés'); assert(e.n > 3 && e.n < 45, e.n + ' secteurs'); l.push(e); } tours.push(l); }
  for (let i = 0; i < PTS.length; i++) { const a = tours[1][i], b = tours[2][i]; if (a.ids === b.ids) assert.strictEqual(a.t, b.t, 'secteurs reconstruits à l’identique'); assert(Math.abs(b.geos - a.geos) <= 40, 'géométries ' + a.geos + ' puis ' + b.geos); assert(b.tex <= a.tex + 1, 'textures ' + a.tex + ' puis ' + b.tex); }
  const tot = await p.evaluate(() => PAS.length); assert(tot > 64, 'des secteurs ont été reconstruits'); assert.deepStrictEqual(p.erreurs, []);
  return tot + ' constructions en 3 tours ; ' + tours[2].map((e) => e.n).join('/') + ' secteurs sur 64 en mémoire, ' + tours[2].map((e) => e.mo).join('/') + ' Mo ; géométries ' + tours[1].map((e) => e.geos).join('/') + ' → ' + tours[2].map((e) => e.geos).join('/');
}
/* Emmené loin pendant les travaux : écran de chargement si le quartier n'existe pas encore, puis on joue sur un sol réel. */
async function teleport(br, u) {
  const p = await page(br, u, { flux: { proche: 100 }, q: '&secteur=1' }); await attendre(p, () => window.GTC3D && GTC3D.pret && GTC3D.charge() == null); await calme(p);
  const avant = await p.evaluate(() => SEC.de(500, 3200).etat); await aller(p, 500, 3200); await N.wait(60); const ecran = await p.evaluate(() => GTC3D.charge() != null); await attendre(p, () => GTC3D.charge() == null); assert.strictEqual(await p.evaluate(() => SEC.prets(260)), true);
  if (avant !== 2) assert(ecran, 'écran de chargement pendant la construction du quartier'); await attendre(p, FINI); assert.strictEqual(await p.evaluate(() => new Set(PAS).size === PAS.length && PAS.length === 64), true); assert.deepStrictEqual(p.erreurs, []); return 'arrivée dans un quartier absent (état ' + avant + ', écran ' + ecran + ') : construit d’abord, sans doublon';
}
/* Changer de région au milieu des travaux : tout est arrêté et libéré, puis Port-Lagune revient entière. */
async function voyage(br, u) {
  const p = await page(br, u, { q: '&secteur=1', flux: { proche: 100 } }); await p.addScriptTag({ path: path.join(__dirname, 'aides', 'region-essai.js') }); await attendre(p, () => GTC3D.pret && GTC3D.charge() == null); await calme(p); const reste = await p.evaluate(() => SEC.liste.filter((s) => s.etat !== 2).length);
  const partir = async () => { await calme(p); const r = await p.evaluate(() => { const st = BetonUI.state(), l = BetonRegions.lien('te_train', st.region).ici; BetonVille.teleport(st, l.x, l.y); return BetonUI.act('voyage', { l: 'te_train' }); }); assert(r && r.ok, JSON.stringify(r)); await N.wait(200); await attendre(p, () => GTC3D.charge() == null && !document.getElementById('trajet').classList.contains('la')); };
  await partir(); const la = await p.evaluate(() => { const n = []; GTC3D.ctx().scene.traverse((o) => { if (/^region-|^monde-/.test(o.name)) n.push(o.name.split('-').slice(0, 2).join('-')); }); return Array.from(new Set(n)); }); assert.deepStrictEqual(la, ['region-port'], 'plus rien de Port-Lagune : ' + la);
  await partir(); await attendre(p, FINI); assert.strictEqual(await p.evaluate(() => BetonUI.state().region + SEC.liste.filter((s) => s.etat === 2).length), 'port-lagune64'); assert.deepStrictEqual(p.erreurs, []); return 'départ avec ' + reste + ' secteurs en travaux, retour dans une ville entière';
}
/* Changer de qualité recompile les programmes sans figer la page. */
async function qualite(br, u) {
  const p = await page(br, u); await attendre(p, FINI); await N.wait(600); const l = [];
  for (const q of ['bas', 'moyen', 'haut', 'bas']) { await p.evaluate((q) => { LONG.length = 0; GTC3D.reglerGfx(q); }, q); await N.wait(150); await attendre(p, FINI, 20000); await N.wait(500); l.push(await p.evaluate(() => Math.max(0, ...LONG.map((e) => e[1])))); }
  const im = await p.evaluate(() => { const c = GTC3D.ctx(), k = document.createElement('canvas'); k.width = k.height = 32; let r; GTC3D.photographier(BetonUI.state(), {}, 320, (v) => { const g = k.getContext('2d'); g.drawImage(v, 0, 0, 32, 32); r = Array.from(g.getImageData(0, 0, 32, 32).data); }); return new Set(r).size; }); assert(im > 20, 'image vide'); assert(Math.max(...l) < 700, l.join()); assert.deepStrictEqual(p.erreurs, []); return 'plus longs blocages : ' + l.join(' / ') + ' ms';
}
/* Bibliothèque 3D lente à venir : on joue en vue de dessus, puis la 3D arrive d'elle-même, sans écran par-dessus la partie. */
async function lent(br, u) {
  const p = await page(br, u, { avant: async (p) => { await p.setRequestInterception(true); p.on('request', (r) => { if (/three/.test(r.url())) setTimeout(() => r.continue().catch(() => {}), 2500); else r.continue().catch(() => {}); }); } });
  await attendre(p, () => window.BetonUI && BetonUI.mode() === 'game'); await p.evaluate(() => { window.VU = 0; window.T0 = BetonUI.state().t; setInterval(() => { if (!GTC3D.pret && document.getElementById('trajet').classList.contains('la')) VU++; }, 30); }); await attendre(p, () => GTC3D.pret); const r = await p.evaluate(() => ({ vu: VU, t: BetonUI.state().t - T0 })); assert.strictEqual(r.vu, 0, 'écran de chargement par-dessus la partie'); assert(r.t > 1.5, 'la partie avance'); await attendre(p, FINI); assert.strictEqual(await p.evaluate(() => GTC3D.is3D()), true); assert.deepStrictEqual(p.erreurs, []); return 'vue de dessus pendant ' + r.t.toFixed(1) + ' s de jeu, puis 3D';
}
/* Carte graphique perdue puis rendue en plein chargement : il reprend et se termine. */
async function perte(br, u) {
  const p = await page(br, u); await attendre(p, () => window.PAS && PAS.length >= 2 && !GTC3D.pret); await p.evaluate(() => { const x = GTC3D.ctx().renderer.getContext().getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 500); }); await N.wait(250); const c = await p.evaluate(() => GTC3D.charge()); assert.strictEqual(c, null, 'vue de dessus en attendant');
  await attendre(p, FINI, 40000); assert.strictEqual(await p.evaluate(() => GTC3D.is3D() && SEC.prets(Infinity)), true); return 'chargement repris et terminé';
}
/* « Continuer » une partie d'une autre région avant la fin du démarrage : la bonne région, entière, et rien de la première. */
async function reprise(br, u) {
  let p = await page(br, u), aide = path.join(__dirname, 'aides', 'region-essai.js'); await p.addScriptTag({ path: aide }); await attendre(p, FINI); await calme(p); const r = await p.evaluate(() => { const st = BetonUI.state(), l = BetonRegions.lien('te_train', st.region).ici; BetonVille.teleport(st, l.x, l.y); return BetonUI.act('voyage', { l: 'te_train' }); }); assert(r && r.ok); await N.wait(300); await attendre(p, () => GTC3D.charge() == null); await p.evaluate(() => BetonUI.session().save());
  await p.goto(u + 'gtc/index.html?gfx=moyen', { waitUntil: 'load' }); await p.addScriptTag({ path: aide }); await attendre(p, () => window.PAS.length >= 1 && !GTC3D.pret); await p.evaluate(() => document.getElementById('btn-continue').click()); await attendre(p, () => BetonUI.mode() === 'game' && GTC3D.pret && GTC3D.charge() == null && GTC3D.chantier() == null);
  const e = await p.evaluate(() => { const n = new Set(); GTC3D.ctx().scene.traverse((o) => { if (/^region-|^monde-/.test(o.name)) n.add(o.name.split('-').slice(0, 3).join('-')); }); return { r: BetonUI.state().region, n: Array.from(n).sort() }; }); assert.deepStrictEqual(e, { r: 'port-temoin', n: ['region-port-temoin'] }); assert.deepStrictEqual(p.erreurs, []); return 'région de la partie chargée, première abandonnée';
}
/* Entré dans l'usine tout de suite : les travaux continuent, et changer de qualité depuis l'usine aboutit. */
async function usine(br, u) {
  const p = await br.newPage(); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); await p.setViewport({ width: 1000, height: 600 }); await p.goto(u + 'gtc/index.html?dev=usine&gfx=moyen', { waitUntil: 'load' });
  await attendre(p, FINI); assert.strictEqual(await p.evaluate(() => document.getElementById('factory').hidden), false); await p.evaluate(() => GTC3D.reglerGfx('bas')); await N.wait(200); await attendre(p, FINI); await attendre(p, () => !document.getElementById('trajet').classList.contains('la')); assert.deepStrictEqual(p.erreurs, []); return 'ville finie depuis l’usine, qualité changée sur place';
}
(async () => {
  const s = await N.serve(), TOUT = { demarrage, qualite, flux, teleport, voyage, lent, perte, reprise, usine }, choix = Object.keys(TOUT).filter((k) => process.argv.includes(k)), file = choix.length ? choix : Object.keys(TOUT); let ko = 0;
  const un = async () => { let k; while ((k = file.shift())) { const br = await N.launch(); try { console.log('  ok  ' + k + ' : ' + await TOUT[k](br, s.url)); } catch (e) { ko++; console.log('  ÉCHEC ' + k + ' : ' + (e.stack || e)); } await br.close(); } };
  if (file[0] === 'demarrage') { const l = file.splice(1); await un(); file.push(...l); } await Promise.all([un(), un()]); s.close(); process.exit(ko ? 1 : 0); // le démarrage se mesure seul
})();
