#!/usr/bin/env node
/* Essai des commandes et de la vue 3D de Grand Thune City dans Chrome (environ 1 min).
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
/* Devant une porte : la souris libérée puis reprise au clavier, et au doigt un seul appui qui ouvre la fenêtre sans la refermer. */
const porte = (p) => p.evaluate(() => { const s = BetonUI.state(), l = BetonVille.city().places.find((q) => q.id === 'pl1'); s.rt.cars = []; s.rt.spawnT = 9; BetonVille.teleport(s, l.door.x, l.door.y); });
const ouvert = (p, q) => p.evaluate((q) => !document.querySelector(q).hidden, q);
async function souris(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas'); await pret(p); await p.click('#btn-new'); await N.wait(900);
  if (await ouvert(p, '#dlg')) { await p.evaluate(() => { const b = [...document.querySelectorAll('#dlg-card button')].pop(); if (b) b.click(); }); await N.wait(600); }
  const pris = () => p.evaluate(() => !!document.pointerLockElement);
  await p.evaluate(() => document.dispatchEvent(new Event('pointerlockerror'))); // refus passager de Chrome
  await p.mouse.click(640, 330); await N.wait(400); assert(await pris(), 'un refus isolé ne désactive pas la capture de la souris');
  assert(/ZQSD/.test(await p.evaluate(() => document.querySelector('#ban-s').textContent)), 'le tutoriel donne les touches');
  await porte(p); await N.wait(400); await p.keyboard.press('e'); await N.wait(400); assert(await ouvert(p, '#dlg'), 'E ouvre la fiche'); assert(!(await pris()), 'souris libre dans une fenêtre');
  await p.evaluate(() => { document.querySelectorAll('#dlg-card button')[0].click(); const s = BetonUI.state(), V = BetonVille, d = V.city().places.find((q) => q.id === 'pl1').door; s.tuto.step = 6; V.makeCar(s, 'citadine', d.x + 26, d.y + 14, 0, null, { keep: true, parked: true }); });
  await N.wait(500); assert(/Monter/.test(await p.evaluate(() => document.querySelector('#prompt').textContent)), 'le tutoriel demande une voiture : elle passe avant la porte');
  await p.evaluate(() => { const s = BetonUI.state(); s.tuto.done = true; BetonVille.teleport(s, s.player.x + 900, s.player.y); s.props.pl1 = s.props.pl1 || { type: 'planque', heat: 40 }; s.raid = { pid: 'pl1', t: 60, spawned: false, name: 'Planque' }; }); await p.waitForFunction(() => !document.querySelector('#alert').hidden && document.querySelector('#alert [data-k="n"]'), { timeout: 15000 }); await p.keyboard.press('n'); await p.waitForFunction(() => !document.querySelector('#td').hidden, { timeout: 15000 }).catch(() => assert.fail('N répond à une descente sans souris'));
  assert.deepStrictEqual(p.erreurs, []); return 'souris capturée, libérée, reprise après un refus ; voiture du tutoriel ; descente au clavier';
}
async function doigt(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu-touch', true); await pret(p); await N.wait(700); await porte(p); await N.wait(500);
  const [x, y] = await p.evaluate(() => { const r = document.querySelector('#t-enter').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.touchscreen.tap(x, y); await N.wait(600); assert(await ouvert(p, '#dlg'), 'la fiche reste ouverte après l’appui');
  const haut = await p.evaluate(() => { BetonUI.toast('Message', 'info'); const t = document.querySelector('.toast').getBoundingClientRect(), c = document.querySelector('#dlg-card').getBoundingClientRect(); return t.bottom <= c.top || t.top < 10; }); assert(haut, 'un message ne couvre pas les boutons de la fenêtre');
  await p.evaluate(() => { document.querySelectorAll('#dlg-card button')[0].click(); document.querySelector('#btn-phone').click(); document.querySelector('[data-tab="garage"]').click(); }); await N.wait(400);
  assert(await p.evaluate(() => { const b = document.querySelector('[data-tab="garage"]').getBoundingClientRect(), n = document.querySelector('#ph-tabs').getBoundingClientRect(); return b.left >= n.left - 1 && b.right <= n.right + 1; }), 'onglet choisi visible');
  assert.deepStrictEqual(p.erreurs, []); return 'au doigt, la fenêtre ouverte par un bouton ne se referme pas';
}
/* Deux joueurs avec l'interface du jeu ; le réseau (PeerJS) est remplacé par un relais local. */
async function coop(br, u) {
  const br2 = await N.launch({ second: true }); let h, g; const vers = (p, f, ...a) => p && !p.isClosed() && p.evaluate((f, a) => { if (window.__r) window.__r[f](...a); }, f, a).catch(() => {});
  try {
    h = await page(br, u + 'gtc/index.html?gfx=bas'); g = await page(br2, u + 'gtc/index.html?gfx=bas'); await pret(h); await pret(g);
    await h.exposeFunction('__env', (m) => vers(g, 'onMessage', JSON.parse(m))); await g.exposeFunction('__env', (m) => vers(h, 'onMessage', 'c1', JSON.parse(m)));
    await h.evaluate(() => { BetonNet.host = (r) => { window.__r = r; setTimeout(() => r.onReady('ABCD'), 50); const e = (m) => __env(JSON.stringify(m)); return { code: 'ABCD', send: (k, m) => e(m), broadcast: e, close() {}, destroy() {} }; }; });
    await g.evaluate(() => { BetonNet.join = (c, r) => { window.__r = r; setTimeout(() => r.onOpen(), 50); return { send: (m) => __env(JSON.stringify(m)), destroy() {} }; }; });
    const val = (p, o, b) => p.evaluate((o, b) => { document.querySelector('#btn-coop').click(); for (const k in o) document.querySelector(k).value = o[k]; document.querySelector(b).click(); }, o, b);
    await val(h, { '#cp-name': 'Hote' }, '#cp-create'); await h.waitForFunction(() => window.__r && BetonCoopUI.current().code); await vers(h, 'onConnect', 'c1');
    await val(g, { '#cp-name': 'Lulu', '#cp-code': 'ABCD' }, '#cp-join'); await h.waitForFunction(() => BetonCoopUI.current().players.length === 2, { timeout: 15000 });
    await h.click('#cp-go'); await g.waitForFunction(() => BetonUI.mode() === 'game' && (BetonUI.state().rt.mates || []).length === 1, { timeout: 20000 });
    const a = await g.evaluate(() => BetonUI.state().player.y); await g.keyboard.down('z'); await N.wait(1500); await g.keyboard.up('z');
    await h.waitForFunction((y) => Math.abs(BetonUI.state().rt.mates[0].y - y) > 20, { timeout: 10000 }, a);
    // l'hôte change d'onglet : plus d'images chez lui, la partie continue chez l'invité
    const t = () => h.evaluate(() => BetonUI.state().t); await h.evaluate(() => { window.requestAnimationFrame = () => 0; }); await N.wait(600); const t0 = await t(); await N.wait(2000); assert(await t() > t0 + 0.8, 'la partie continue quand l’hôte change d’onglet');
    assert.deepStrictEqual(h.erreurs.concat(g.erreurs), []); return 'coop à deux : salon, déplacements, hôte en arrière-plan';
  } finally { await br2.close(); }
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
  await Promise.all([pc, tactile, secours, souris, doigt, coop].map(async (f) => { const br = await N.launch(); try { console.log('  ok  ' + await f(br, s.url)); } catch (e) { ko++; console.log('  ÉCHEC ' + f.name + ' : ' + (e.stack || e)); } await br.close(); }));
  if (IPS) await ips(s.url);
  s.close(); process.exit(ko ? 1 : 0);
})();
