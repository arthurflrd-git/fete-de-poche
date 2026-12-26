#!/usr/bin/env node
/* Prototype des années 1980 dans Chrome, TOUJOURS en rendu logiciel (la carte graphique du PC n'est pas utilisée ; aucune vitesse n'est mesurée). Environ 1 min.
 *   node tests/gtc-prototype.e2e.js [pc|tel|normal]   (sans nom : les trois, deux à la fois)
 * pc : 17 h 45 puis 22 h, mémoire du décor, libération vers Port-Lagune et retour ; tel : téléphone simulé, qualité basse ; normal : le jeu ordinaire n'en voit rien. */
'use strict';
process.env.RENDU = 'logiciel';
const assert = require('assert'), path = require('path'), N = require('../tools/navigateur.js'), MEM = require('../tools/memoire-gtc.js'), BUDGET = 60, D = { timeout: 200000, polling: 500 };
async function ouvrir(br, u, q, tel) {
  const p = await br.newPage(), req = []; p.fautes = []; p.on('pageerror', (e) => p.fautes.push(String(e.stack || e).slice(0, 400))); p.on('console', (m) => { if ((m.type() === 'error' || /THREE\.|GL_INVALID/.test(m.text())) && !/favicon|net::/.test(m.text())) p.fautes.push(m.text().slice(0, 400)); }); p.on('request', (r) => req.push(r.url())); p.demandes = req;
  if (tel) await N.phone(p, { landscape: true }); else await p.setViewport({ width: 640, height: 360 }); await p.evaluateOnNewDocument(MEM.espion);
  await p.evaluateOnNewDocument(() => { if (!localStorage.getItem('beton.save.v1')) localStorage.setItem('beton.save.v1', 'TEMOIN'); window.ECRITS = []; const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { ECRITS.push(k); return f.call(this, k, v); }; });
  await p.goto(u + 'gtc/index.html?' + q, { waitUntil: 'load', timeout: 90000 }); await p.waitForFunction(() => GTC3D.pret && GTC3D.charge() == null && GTC3D.chantier() == null, D); return p;
}
const decor = (l) => l.filter((t) => /costa-80|kit-rue|norme|outils/.test(t.o)), somme = (l) => l.reduce((s, t) => s + t.mo, 0);
const passer = (p, r) => p.evaluate((r) => { const st = BetonUI.state(); st.region = r; BetonVille.suivre(st); const c = BetonVille.city().spawn; st.rt.cars = []; st.rt.peds = []; BetonVille.teleport(st, c.x, c.y); }, r).then(() => N.wait(400)).then(() => p.waitForFunction((r) => { let n = 0; GTC3D.ctx().scene.traverse((m) => { if (m.name === 'region-' + r) n++; }); return n && GTC3D.charge() == null && GTC3D.chantier() == null; }, D, r));
const ESSAIS = {
  async pc(br, u) {
    const p = await ouvrir(br, u, 'proto=costa-80&gfx=moyen'); let s = await p.evaluate(() => ({ r: BetonUI.state().region, h: BetonUI.state().clock / 60, mode: BetonUI.mode(), kit: 0 })); assert.strictEqual(s.r, 'costa-80'); assert(Math.abs(s.h - 17.75) < 0.6, 'heure ' + s.h); assert.strictEqual(s.mode, 'game');
    await p.evaluate(() => { BetonUI.state().clock = 22 * 60; }); await p.waitForFunction(() => GTC3D.ctx().nuit > 0.8, { timeout: 60000, polling: 300 }); /* la nuit tombe en douceur : quelques secondes d'images */ s = await p.evaluate(() => ({ nuit: GTC3D.ctx().nuit, i: GTC3D.stats() })); assert(s.nuit > 0.8, 'nuit ' + s.nuit); assert(s.i.appels <= 140, 'appels ' + s.i.appels); assert(s.i.triangles <= 350000, 'triangles ' + s.i.triangles);
    let m = await MEM.releve(p), d = decor(m.l), mo = somme(d); console.log('    décor du prototype : ' + d.length + ' textures, ' + mo.toFixed(1) + ' Mo ; toutes textures : ' + m.mo.toFixed(0) + ' Mo ; géométrie ' + m.tampons.toFixed(0) + ' Mo ; ' + s.i.appels + ' appels, ' + s.i.triangles + ' triangles'); assert(d.length > 8 && mo <= BUDGET, 'budget dépassé : ' + mo.toFixed(1));
    const g = await p.evaluate(() => { const V = BetonVille, st = BetonUI.state(); return { tel: st.rt.peds.filter((q) => q.kind === 'civ').map((q) => GTC3D.ctx().p.persos.etat(q.id)).filter((e) => e && e.tel).length, trois: st.rt.peds.filter((q) => q.cl80).length, mer: st.rt.cars.filter((c) => V.tileAt(c.x, c.y) === V.WATER).length }; }); assert.deepStrictEqual(g, { tel: 0, trois: 3, mer: 0 });
    const geos = []; for (let i = 0; i < 2; i++) { await passer(p, 'port-lagune'); m = await MEM.releve(p); const reste = m.l.filter((t) => /costa-80|kit-rue/.test(t.o)); assert.strictEqual(reste.length, 0, 'textures non libérées : ' + reste.map((t) => t.o).join(', ')); assert.strictEqual(await p.evaluate(() => { let n = 0; GTC3D.ctx().scene.traverse((o) => { if (/^kit-/.test(o.name)) n++; }); return n; }), 0); assert.strictEqual(await p.evaluate(() => GTC3D.ctx().p.costa80 || null), null); await passer(p, 'costa-80'); m = await MEM.releve(p); geos.push(somme(decor(m.l))); }
    assert(Math.abs(geos[1] - geos[0]) < 0.5, 'la mémoire grossit à chaque retour : ' + geos); const e = await p.evaluate(() => { BetonUI.session().save(); return [ECRITS, localStorage.getItem('beton.save.v1')]; }); assert.deepStrictEqual(e, [[], 'TEMOIN'], 'le stockage du joueur a changé'); assert.deepStrictEqual(p.fautes, []);
  },
  async tel(br, u) {
    const p = await ouvrir(br, u, 'proto=costa-80&heure=22&gfx=bas', true), m = await MEM.releve(p), mo = somme(decor(m.l)), s = await p.evaluate(() => GTC3D.stats()); console.log('    téléphone simulé : décor ' + mo.toFixed(1) + ' Mo, toutes textures ' + m.mo.toFixed(0) + ' Mo, ' + s.appels + ' appels, ' + s.triangles + ' triangles'); assert(mo <= 30, 'textures ' + mo); assert(m.mo <= 150); assert.deepStrictEqual(await p.evaluate(() => ECRITS), []); assert.deepStrictEqual(p.fautes, []);
  },
  async normal(br, u) {
    const p = await ouvrir(br, u, 'dev=jeu&gfx=bas'), s = await p.evaluate(() => ({ p: GTCProto, l: [...BetonRegions.liste()], ep: Object.keys(GTC3D.epoques || {}).length, kit: typeof GTC3D.kitRue, g: BetonUI.state().region })); assert.deepStrictEqual(s, { p: null, l: ['port-lagune'], ep: 0, kit: 'undefined', g: 'port-lagune' }); assert.strictEqual(p.demandes.filter((r) => /costa-80|kit-rue|epoque-80/.test(r)).length, 0); assert.deepStrictEqual(p.fautes, []);
  }
};
(async () => {
  const noms = process.argv.slice(2).filter((n) => ESSAIS[n]), l = noms.length ? noms : ['pc', 'tel', 'normal'], srv = await N.serve(); let ko = 0; async function file() { let n; while ((n = l.shift())) { const br = await N.launch(), t = Date.now(); try { await ESSAIS[n](br, srv.url); console.log('✓ ' + n + ' (' + ((Date.now() - t) / 1000).toFixed(0) + ' s)'); } catch (e) { ko++; console.log('✗ ' + n + ' : ' + String(e.stack || e).slice(0, 900)); } await br.close(); } }
  await Promise.all([file(), file()]); srv.close(); process.exit(ko ? 1 : 0);
})();
