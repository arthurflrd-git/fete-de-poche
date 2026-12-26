#!/usr/bin/env node
/* Usine et plan de défense en 3D dans Chrome (environ 1 min) : souris, doigt, clavier, quarts de tour, vue 2D de secours.
 *   node tests/gtc-usine.e2e.js          --ips : en plus, images/s d'une grande usine pleine sur la carte graphique du PC */
'use strict';
const assert = require('assert'), N = require('../tools/navigateur.js'), IPS = process.argv.includes('--ips');
async function page(br, url, mob, o) {
  const p = await br.newPage(); if (mob) await N.phone(p, o || {}); else { await p.setViewport({ width: 1280, height: 720 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|net::ERR|404/.test(m.text())) p.erreurs.push(m.text().slice(0, 400)); }); }
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => (GTC3D.pret || GTC3D.erreur) && !document.getElementById('trajet').classList.contains('la'), { timeout: 60000 }); return p;
}
const salle = (p) => p.waitForFunction(() => document.body.classList.contains('salle3d') && BetonUsine3D.scene().v && BetonUsine3D.scene().v.cam && Math.abs(BetonUsine3D.scene().v.yaw - BetonUsine3D.scene().v.q * Math.PI / 2) < 1e-3, { timeout: 20000 });
/* Pixel d'une case, vérifié avec la caméra de three.js : le calcul et l'image doivent coïncider. */
const pixel = (p, x, y, cv) => p.evaluate((x, y, cv) => {
  const S = BetonUsine3D.scene(), c = S.v.cam, r = document.querySelector(cv || '#f-canvas').getBoundingClientRect(), e = BetonPlan3D.ecran(c, x + 0.5, y + 0.5, 0), T = GTC3D.ctx().THREE, w = new T.Vector3(x + 0.5 - c.gw / 2, 0, y + 0.5 - c.gh / 2).project(S.cam);
  return { x: r.x + e.x, y: r.y + e.y, ecart: Math.hypot((w.x + 1) / 2 * c.W - e.x, (1 - w.y) / 2 * c.H - e.y) };
}, x, y, cv);
const cell = (p, x, y) => p.evaluate((x, y) => { const c = BetonUsine.get(BetonUI.state().props.pl1.grid, x, y); return c && c.t + c.r; }, x, y);
const outil = (p, t) => p.evaluate((t) => { [...document.querySelectorAll('#f-tools button')].find((b) => b.dataset.t === t).click(); }, t);
async function pose(p, x, y) { const e = await pixel(p, x, y); assert(e.ecart < 0.6, 'écart avec la caméra : ' + e.ecart); await p.mouse.move(e.x, e.y); await N.wait(60); await p.mouse.click(e.x, e.y); await N.wait(60); }
async function souris(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu-usine'); await salle(p); await outil(p, 'stock'); await pose(p, 7, 0); assert.strictEqual(await cell(p, 7, 0), 'stock0');
  const libres = [[4, 5], [2, 5], [7, 5], [4, 0]];
  for (let i = 0; i < 4; i++) { await outil(p, i % 2 ? 'presse' : 'imprimante'); await pose(p, ...libres[i]); assert(await cell(p, ...libres[i]), 'quart de tour ' + i); await p.keyboard.press('v'); await N.wait(500); await salle(p); }
  // tracer un convoyeur en glissant, avec un angle
  await outil(p, 'tapis'); let e = await pixel(p, 3, 4); await p.mouse.move(e.x, e.y); await p.mouse.down(); for (const q of [[4, 4], [5, 4], [5, 3]]) { e = await pixel(p, ...q); await p.mouse.move(e.x, e.y, { steps: 8 }); } await p.mouse.up();
  assert.deepStrictEqual([await cell(p, 3, 4), await cell(p, 4, 4), await cell(p, 5, 4), await cell(p, 5, 3)], ['tapis0', 'tapis0', 'tapis3', 'tapis3']);
  // zoom à la molette, puis démolition ; clic droit : l'outil est reposé
  e = await pixel(p, 5, 3); await p.mouse.move(e.x, e.y); for (let i = 0; i < 4; i++) await p.mouse.wheel({ deltaY: -100 }); await N.wait(200); e = await pixel(p, 5, 3); await outil(p, 'delete'); await p.mouse.click(e.x, e.y); await N.wait(80); assert.strictEqual(await cell(p, 5, 3), null, 'démoli');
  await p.mouse.click(e.x, e.y, { button: 'right' }); assert(await p.evaluate(() => document.querySelector('#f-tools .sel').dataset.t === ''), 'outil reposé');
  // réglages : recette, amélioration, rotation
  e = await pixel(p, 2, 2); await p.mouse.click(e.x, e.y); await p.waitForFunction(() => !document.querySelector('#f-panel').hidden); await p.evaluate(() => document.querySelector('#fp-up').click()); await p.evaluate(() => document.querySelector('#fp-rot').click()); assert(await p.evaluate(() => { const c = BetonUsine.get(BetonUI.state().props.pl1.grid, 2, 2); return c.lv === 2 && c.r === 1; }));
  // clavier seul
  await p.keyboard.press('Escape'); await outil(p, 'stock'); await p.evaluate(() => { const g = BetonUI.state().props.pl1.grid; g.cells[4 * 8 + 1] = null; }); await p.keyboard.press('v'); await N.wait(400);
  for (let i = 0; i < 9; i++) { await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowUp'); } const avant = await p.evaluate(() => BetonUI.state().props.pl1.grid.cells.filter((c) => c && c.t === 'stock').length); for (let i = 0; i < 6; i++) { await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); } assert(await p.evaluate(() => BetonUI.state().props.pl1.grid.cells.filter((c) => c && c.t === 'stock').length) > avant, 'pose au clavier');
  // passage en 2D dans l'usine, retour en 3D, sortie dans la ville
  await p.evaluate(() => GTC3D.reglerVue('2d')); await N.wait(300); assert(await p.evaluate(() => !document.body.classList.contains('salle3d') && document.querySelector('#f-canvas').width > 500), 'dessin 2D'); await p.evaluate(() => GTC3D.reglerVue('3d')); await salle(p);
  await p.evaluate(() => document.querySelector('#f-back').click()); await N.wait(500); assert(await p.evaluate(() => !document.body.classList.contains('salle3d') && GTC3D.stats().appels > 40), 'la ville revient');
  assert.deepStrictEqual(p.erreurs, []); return 'souris et clavier : pose sous 4 angles, tracé, zoom, démolition, réglages, 2D ↔ 3D';
}
async function doigt(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=tuto-planque-touch', true); await salle(p); await outil(p, 'imprimante'); let e = await pixel(p, 4, 4), f = await pixel(p, 2, 2);
  const t = await p.touchscreen.touchStart(e.x, e.y); await N.wait(80); assert(await p.evaluate(() => Object.values(BetonUsine3D.scene().fant).some((l) => l.n > 1)), 'fantôme sous le doigt'); await t.move(f.x, f.y); await N.wait(80); assert.strictEqual(await cell(p, 2, 2), null, 'rien avant de lever le doigt'); await t.end(); await N.wait(80); assert.strictEqual(await cell(p, 2, 2), 'imprimante0');
  await outil(p, 'tapis'); e = await pixel(p, 3, 2); f = await pixel(p, 4, 2); const g = await p.touchscreen.touchStart(e.x, e.y); await g.move((e.x + f.x) / 2, (e.y + f.y) / 2); await g.move(f.x, f.y); await g.end(); assert.deepStrictEqual([await cell(p, 3, 2), await cell(p, 4, 2)], ['tapis0', 'tapis0']);
  for (const [x, y] of [[1, 1], [1, 3], [2, 1], [2, 3]]) { await p.evaluate((x, y) => { const h = BetonUI.state().props.pl1.grid.hints.find((q) => q.x === x && q.y === y); BetonUI.applyAction ? BetonCore.applyAction(BetonUI.state(), 'build', { pid: 'pl1', x, y, t: h.t, r: h.r }) : 0; }, x, y); }
  await outil(p, 'sortie'); e = await pixel(p, 5, 2); await p.touchscreen.tap(e.x, e.y); await N.wait(100); assert(await cell(p, 5, 2)); await p.waitForFunction(() => BetonUI.state().stats.sold > 0, { timeout: 40000 });
  const z = await pixel(p, 4, 3), a = await p.touchscreen.touchStart(z.x - 30, z.y), b = await p.touchscreen.touchStart(z.x + 30, z.y); await a.move(z.x - 90, z.y); await b.move(z.x + 90, z.y); await a.end(); await b.end(); assert(await p.evaluate(() => BetonUsine3D.scene().v.zoom > 2), 'pincer zoome');
  assert.deepStrictEqual(p.erreurs, []); return 'doigt : fantôme puis pose au lever, tracé, tutoriel jusqu’à la vente, pincement';
}
async function defense(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=td'); await salle(p); await p.evaluate(() => { const t = BetonUI.state().raid.td; t.cash = 900; t.bt = 60; }); const td = () => p.evaluate(() => BetonUI.state().raid.td.tw.map((t) => t[0] + ',' + t[1] + t[2] + t[3]));
  let e = await pixel(p, 5, 4, '#td-canvas'); await p.mouse.move(e.x, e.y); await N.wait(80); await p.mouse.click(e.x, e.y); assert((await td()).includes('5,4confettis1')); await p.keyboard.press('v'); await N.wait(500); await salle(p);
  await p.keyboard.press('4'); e = await pixel(p, 9, 1, '#td-canvas'); await p.mouse.click(e.x, e.y); assert((await td()).includes('9,1vigile1'), 'après un quart de tour'); await p.mouse.click(e.x, e.y); await p.mouse.click(e.x, e.y); assert((await td()).includes('9,1vigile2'), 'améliorée');
  await p.keyboard.press(' '); await p.waitForFunction(() => { const r = BetonUI.state().raid; return r && r.td.en.length > 2; }, { timeout: 20000 }); assert(await p.evaluate(() => BetonUsine3D.scene().gens.agent.n > 0), 'la brigade est visible'); await p.keyboard.press('Escape'); await N.wait(400); assert(await p.evaluate(() => document.querySelector('#td').hidden && GTC3D.stats().appels > 40), 'retour en ville');
  assert.deepStrictEqual(p.erreurs, []); return 'défense : pose et amélioration sous deux angles, clavier, vague, retour en ville';
}
async function secours(br, u) {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 720 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e))); await p.goto(u + 'gtc/index.html?vue=2d&dev=jeu-usine', { waitUntil: 'load' }); await N.wait(700);
  await outil(p, 'stock'); const e = await p.evaluate(() => { const c = document.querySelector('#f-canvas'), r = c.getBoundingClientRect(), s = Math.floor(Math.min((r.width - 16) / 8, (r.height - 16) / 6)); return { x: r.x + r.width / 2 + 3.5 * s, y: r.y + r.height / 2 - 2.5 * s }; }); await p.mouse.click(e.x, e.y); assert.strictEqual(await cell(p, 7, 0), 'stock0');
  await p.goto(u + 'gtc/index.html?vue=2d&dev=td', { waitUntil: 'load' }); await N.wait(700); const q = await p.evaluate(() => { const r = document.querySelector('#td-canvas').getBoundingClientRect(), s = Math.floor(Math.min(r.width / 12.4, r.height / 7.4)); BetonUI.state().raid.td.cash = 500; return { x: r.x + r.width / 2 - 0.5 * s, y: r.y + r.height / 2 + s }; }); await p.mouse.click(q.x, q.y); assert(await p.evaluate(() => BetonUI.state().raid.td.tw.some((t) => t[0] === 5 && t[1] === 4)), 'défense 2D');
  assert.deepStrictEqual(p.erreurs, []); return 'vue 2D : pose dans l’usine et sur le plan de défense';
}
async function ips(u) {
  const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((f) => require('fs').existsSync(f)), br = await require('puppeteer-core').launch({ executablePath: exe, headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  try {
    for (const [sc, q] of [['jeu-usine-plein-usine', 'moyen'], ['jeu-usine-plein-usine', 'haut'], ['td', 'moyen']]) {
      const p = await page(br, u + 'gtc/index.html?dev=' + sc + '&gfx=' + q); await N.wait(4000);
      console.log('  ' + sc + ' ' + q + ' : ' + await p.evaluate(() => new Promise((ok) => { let n = 0, max = 0, tr = 0, t0 = performance.now(); (function f() { n++; const s = GTC3D.stats(), t = performance.now() - t0; max = Math.max(max, s.appels); tr = Math.max(tr, s.triangles); t < 5000 ? requestAnimationFrame(f) : ok(Math.round(n / t * 1000) + ' images/s · au plus ' + max + ' appels, ' + tr + ' triangles'); })(); }))); await p.close();
    }
  } finally { await br.close(); }
}
(async () => {
  const s = await N.serve(); let ko = 0; if (!process.argv.includes('--seul')) await Promise.all([souris, doigt, defense, secours].map(async (f) => { const br = await N.launch(); try { console.log('  ok  ' + await f(br, s.url)); } catch (e) { ko++; console.log('  ÉCHEC ' + f.name + ' : ' + (e.stack || e)); } await br.close(); }));
  if (IPS) await ips(s.url); s.close(); process.exit(ko ? 1 : 0);
})();
