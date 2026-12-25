#!/usr/bin/env node
/* Essai des commandes et de la vue 3D de Grand Thune City dans Chrome (environ 40 s).
 *   node tests/gtc3d.e2e.js            commandes PC et tactiles, caméra, options, vue 2D de secours
 *   node tests/gtc3d.e2e.js --ips      en plus : images/s sur la carte graphique du PC (fermer les autres programmes) */
'use strict';
const assert = require('assert'), N = require('../tools/navigateur.js'), IPS = process.argv.includes('--ips');
async function page(br, url, mob) {
  const p = await br.newPage();
  if (mob) await N.phone(p, {}); else { await p.setViewport({ width: 1280, height: 720 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|net::ERR/.test(m.text())) p.erreurs.push(m.text().slice(0, 400)); }); }
  await p.goto(url, { waitUntil: 'load' }); return p;
}
const pret = (p) => p.waitForFunction(() => GTC3D.pret, { timeout: 60000 });
const etat = (p) => p.evaluate(() => { const s = BetonUI.state(), c = s.rt.playerCar; return { x: s.player.x, y: s.player.y, yaw: GTC3D.camera.yaw, car: !!s.player.car, cx: c && c.x, cy: c && c.y, a: c && c.a, v: c && c.v }; });
/* Laisse passer du temps de JEU (le PC peut être chargé), 20 s réelles au plus. */
const jouer = async (p, s) => { const t = await p.evaluate(() => BetonUI.state().t); await p.waitForFunction((a) => BetonUI.state().t > a, { timeout: 20000 }, t + s); };
async function pc(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu'); await pret(p); await N.wait(800);
  let a = await etat(p); await p.keyboard.down('z'); await jouer(p, 1.3); await p.keyboard.up('z'); let b = await etat(p);
  let d = Math.atan2(b.y - a.y, b.x - a.x); assert(Math.hypot(b.x - a.x, b.y - a.y) > 15, 'Z fait avancer'); assert(Math.abs(Math.atan2(Math.sin(d - a.yaw), Math.cos(d - a.yaw))) < 0.6, 'Z avance vers le fond de l’image');
  await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(900, 300, { steps: 6 }); await p.mouse.up(); let c = await etat(p); assert(Math.abs(c.yaw - b.yaw) > 0.1, 'la souris tourne la caméra');
  await p.evaluate(() => { const s = BetonUI.state(), V = BetonVille, n = V.nodeXY(4); V.teleport(s, n + 16, n + 120); s.rt.cars = []; s.rt.spawnT = 6; /* rue dégagée */ const k = V.makeCar(s, 'sport', n + 16, n + 120, -Math.PI / 2, null); s.wanted.lvl = 0; V.enterCar(s, k); });
  await N.wait(300); a = await etat(p); assert(a.car, 'en voiture'); await p.keyboard.down('z'); await jouer(p, 1.3); b = await etat(p); assert(b.v > 40, 'la voiture accélère : ' + b.v);
  await p.keyboard.down('d'); await jouer(p, 0.4); await p.keyboard.up('d'); await p.keyboard.up('z'); c = await etat(p); assert(c.a !== b.a, 'la voiture tourne');
  for (let i = 0; i < 3; i++) await p.keyboard.press('v');
  await p.evaluate(() => GTC3D.reglerVue('2d')); await N.wait(300); assert(!(await p.evaluate(() => GTC3D.is3D())), 'vue 2D'); await p.evaluate(() => GTC3D.reglerVue('3d')); await N.wait(300); assert(await p.evaluate(() => GTC3D.is3D()), 'retour 3D');
  assert.deepStrictEqual(p.erreurs, []); return 'commandes PC, caméra, conduite, passage 2D/3D';
}
async function tactile(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu-touch', true); await pret(p); await N.wait(800);
  const a = await etat(p), t = await p.touchscreen.touchStart(90, 700); await t.move(90, 640); await jouer(p, 1.3); await t.end(); const b = await etat(p);
  assert(Math.hypot(b.x - a.x, b.y - a.y) > 15, 'le joystick fait avancer');
  const g = await p.touchscreen.touchStart(300, 330); await g.move(240, 330); await g.move(180, 330); await g.end(); const c = await etat(p); assert(Math.abs(c.yaw - b.yaw) > 0.1, 'glisser tourne la caméra');
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'pas de débordement');
  assert.deepStrictEqual(p.erreurs, []); return 'commandes tactiles';
}
async function secours(br, u) {
  const p = await br.newPage(); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e)));
  await p.evaluateOnNewDocument(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t) { return /webgl/.test(t) ? null : g.apply(this, arguments); }; });
  await p.goto(u + 'gtc/index.html?dev=jeu', { waitUntil: 'load' }); await p.waitForFunction(() => GTC3D.erreur, { timeout: 60000 }); await N.wait(500);
  assert(!(await p.evaluate(() => GTC3D.is3D()))); assert(await p.evaluate(() => BetonUI.state().t > 0), 'le jeu tourne'); assert.deepStrictEqual(p.erreurs, []); return 'sans WebGL : vue 2D conservée';
}
async function ips(u) {
  const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((f) => require('fs').existsSync(f));
  const br = await require('puppeteer-core').launch({ executablePath: exe, headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  try {
    for (const q of ['bas', 'moyen', 'haut']) {
      const p = await page(br, u + 'gtc/index.html?dev=course&gfx=' + q); await pret(p); await N.wait(4000);
      console.log('  ' + q + ' : ' + await p.evaluate(() => new Promise((ok) => { let n = 0, t0 = performance.now(), g = GTC3D.ctx().renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); (function f() { n++; const t = performance.now() - t0; t < 6000 ? requestAnimationFrame(f) : ok(Math.round(n / t * 1000) + ' images/s · ' + JSON.stringify(GTC3D.stats()) + ' · ' + (e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?')); })(); })));
      await p.close();
    }
  } finally { await br.close(); }
}
(async () => {
  const s = await N.serve(); let ko = 0;
  await Promise.all([pc, tactile, secours].map(async (f) => { const br = await N.launch(); try { console.log('  ok  ' + await f(br, s.url)); } catch (e) { ko++; console.log('  ÉCHEC ' + f.name + ' : ' + (e.stack || e)); } await br.close(); }));
  if (IPS) await ips(s.url);
  s.close(); process.exit(ko ? 1 : 0);
})();
