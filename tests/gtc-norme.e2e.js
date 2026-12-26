#!/usr/bin/env node
/* Norme graphique de Grand Thune City (3d/norme.js) dans Chrome, environ 20 s.
 *   node tests/gtc-norme.e2e.js          zone d'essai, reste de la ville, budgets, téléphone
 *   node tests/gtc-norme.e2e.js --cout   en plus : temps d'une image, ancien et nouveau rendu, sur la carte graphique (fermer les autres programmes) */
'use strict';
const assert = require('assert'), N = require('../tools/navigateur.js'), COUT = process.argv.includes('--cout');
const DEDANS = [2020, 948], DEHORS = [624, 2320], CAM = [2210, 1392, 20, 1900, 1340, 30];
async function page(b, u, q, mob) {
  const p = await b.newPage(); if (mob) await N.phone(p, {}); else { await p.setViewport({ width: 1280, height: 720 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); }
  p.on('console', (m) => { if (/THREE\.|GTC3D|monde :|shader/i.test(m.text())) p.erreurs.push(m.text().slice(0, 500)); }); // shader refusé, bâtiment en échec
  await p.goto(u + 'gtc/index.html?dev=jeu' + (mob ? '-touch' : '') + q, { waitUntil: 'load' }); await p.waitForFunction(() => window.GTC3D && GTC3D.pret, { timeout: 60000 }); return p;
}
const aller = async (p, c) => { await p.evaluate((c) => { const s = BetonUI.state(); s.clock = 780; BetonVille.teleport(s, c[0], c[1]); GTC3D.camera.init = false; }, c); await N.wait(900); return p.evaluate(() => GTC3D.ctx().grade.x); };
const lots = (p) => p.evaluate(() => { const l = []; GTC3D.ctx().scene.traverse((o) => { if (/^monde-.*_n$/.test(o.name)) l.push(o.name.slice(6, -2)); }); return [...new Set(l)]; });
/* Scène figée : même image rendue plusieurs fois, attente réelle de la carte graphique ; médiane en ms. */
const image = (p, n) => p.evaluate((c, n) => {
  const s = BetonUI.state(), x = GTC3D.ctx(), r = x.renderer, g = r.getContext(), k = x.camera, px = new Uint8Array(4), l = []; s.rt.cars = s.rt.cars.filter((a) => a === s.rt.playerCar); s.rt.peds = [];
  k.position.set(c[0], c[2], c[1]); k.lookAt(c[3], c[5], c[4]); k.updateMatrixWorld();
  for (let i = 0; i < n; i++) { const a = performance.now(); r.render(x.scene, k); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); l.push(performance.now() - a); } l.sort((a, b) => a - b); return { ms: l[l.length >> 1], appels: r.info.render.calls, tri: r.info.render.triangles };
}, CAM, n);
async function zone(b, u) {
  const p = await page(b, u, '&gfx=moyen'), l = await lots(p); ['route', 'dalle', 'uni', 'ens', 'vitrine'].forEach((n) => assert(l.includes(n), 'matière « ' + n + ' » présente')); assert(l.length > 8, 'façades de la norme présentes : ' + l);
  assert.strictEqual(await aller(p, DEDANS), 1, 'couleurs étalonnées dans la zone'); const i = await image(p, 4); assert(i.appels <= 180, 'au plus 180 appels de dessin : ' + i.appels); assert(i.tri <= 350000, 'au plus 350 000 triangles : ' + i.tri);
  assert.strictEqual(await aller(p, DEHORS), 0, 'couleurs d’origine hors de la zone'); assert.deepStrictEqual(p.erreurs, []); return 'zone d’essai : ' + l.length + ' matières, ' + i.appels + ' appels ; reste de la ville inchangé';
}
async function ancien(b, u) { const p = await page(b, u, '&gfx=moyen&norme=0'); assert.deepStrictEqual(await lots(p), [], 'norme=0 : aucune matière nouvelle'); assert.strictEqual(await aller(p, DEDANS), 0); assert.deepStrictEqual(p.erreurs, []); return 'norme=0 : ancien rendu complet'; }
async function telephone(b, u) { const p = await page(b, u, '&gfx=bas', true); assert.strictEqual(await aller(p, DEDANS), 1); assert(await p.evaluate(() => { let n = 0; GTC3D.ctx().scene.traverse((o) => { if (/_n$/.test(o.name) && o.material.map) n = Math.max(n, o.material.map.image.width); }); return n <= 2048; })); assert.deepStrictEqual(p.erreurs, []); return 'téléphone : textures réduites, aucune erreur'; }
async function cout(u) {
  const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((f) => require('fs').existsSync(f)), b = await require('puppeteer-core').launch({ executablePath: exe, headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  try { for (const g of ['bas', 'moyen', 'haut']) { const l = []; for (const q of ['&norme=0', '']) { const p = await page(b, u, '&gfx=' + g + q); await aller(p, DEDANS); l.push((await image(p, 60)).ms); await p.close(); } console.log('  ' + g + ' : ancien ' + l[0].toFixed(1) + ' ms, norme ' + l[1].toFixed(1) + ' ms'); } } finally { await b.close(); }
}
(async () => {
  const s = await N.serve(); let ko = 0;
  await Promise.all([zone, ancien, telephone].map(async (f) => { const b = await N.launch(); try { console.log('  ok  ' + await f(b, s.url)); } catch (e) { ko++; console.log('  ÉCHEC ' + f.name + ' : ' + e.message); } await b.close(); }));
  if (COUT) await cout(s.url); s.close(); process.exit(ko ? 1 : 0);
})();
