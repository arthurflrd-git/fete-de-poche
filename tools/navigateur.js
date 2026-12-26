/* Outils communs : petit serveur de site/ + Chrome sans fenêtre (puppeteer-core, Chrome déjà installé). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const SITE = path.join(__dirname, '..', 'site');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
exports.serve = () => new Promise((ok) => {
  const s = http.createServer((q, r) => {
    let f = path.normalize(path.join(SITE, decodeURIComponent(q.url.split('?')[0])));
    if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); }
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); });
  });
  s.listen(0, '127.0.0.1', () => ok({ url: 'http://127.0.0.1:' + s.address().port + '/', close: () => s.close() }));
});
const CHROMES = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
/* RENDU=logiciel : le processeur dessine tout, la carte graphique du PC n'est jamais utilisée. Plus lent : ne rien conclure sur la vitesse. */
const LOGICIEL = process.env.RENDU === 'logiciel' ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [];
exports.launch = (o) => { // { second: true } : un deuxième navigateur pour le même essai (coopération)
  const exe = CHROMES.find((p) => p && fs.existsSync(p));
  if (!exe) throw new Error('Chrome introuvable : définir la variable CHROME');
  const ouvrir = () => require('puppeteer-core').launch({ executablePath: exe, headless: true, args: [...LOGICIEL, '--no-sandbox', '--mute-audio', '--disable-audio-output', /* sortie audio simulée : les essais ne dépendent pas du périphérique du PC */ '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=WebRtcHideLocalIpsWithMdns', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  return LOGICIEL.length ? patient(ouvrir, o && o.second) : ouvrir();
};
/* En rendu logiciel, un seul navigateur à la fois (sinon le PC sature) et des attentes cinq fois plus longues ; ce que les essais vérifient ne change pas. */
const PATIENCE = 5; let tour = Promise.resolve();
async function patient(ouvrir, second) {
  let libre = () => {}; if (!second) { const avant = tour; tour = new Promise((f) => { libre = f; }); await avant; }
  let br; try { br = await ouvrir(); } catch (e) { libre(); throw e; } br.once('disconnected', libre); const neuve = (o) => { const f = o.newPage.bind(o); o.newPage = async (...x) => { const p = await f(...x), va = p.goto.bind(p), attend = p.waitForFunction.bind(p); p.setDefaultTimeout(30000 * PATIENCE); p.goto = (u, q) => va(u, Object.assign({}, q, { timeout: ((q && q.timeout) || 30000) * PATIENCE })); p.waitForFunction = (g, q, ...y) => attend(g, Object.assign({}, q, { timeout: ((q && q.timeout) || 30000) * PATIENCE }), ...y); return p; }; return o; };
  const ctx = br.createBrowserContext.bind(br); br.createBrowserContext = async (...x) => neuve(await ctx(...x)); return neuve(br);
}
// téléphone type (iPhone 12-15 : 390 × 844) ou petit (360 × 640)
exports.phone = async (page, o) => {
  o = o || {};
  const w = o.small ? 360 : 390, h = o.small ? 640 : 844;
  await page.setUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36');
  await page.setViewport({ width: o.landscape ? h : w, height: o.landscape ? w : h, deviceScaleFactor: o.dpr || 1, isMobile: true, hasTouch: true, isLandscape: !!o.landscape });
  page.erreurs = [];
  page.on('pageerror', (e) => page.erreurs.push('exception : ' + (e.stack || e.message || e).toString().slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|net::ERR/.test(m.text())) page.erreurs.push('console : ' + m.text().slice(0, 400)); });
};
/* Appelle f(GTC3D, arg) dans la page dès que le moteur 3D existe, avant ses modules : three.js, servi avec le site, peut démarrer avant la fin de la page. */
exports.moteurGTC = (page, f, arg) => page.evaluateOnNewDocument('{ let G; Object.defineProperty(window, "GTC3D", { configurable: true, get: () => G, set: (v) => { G = v; (' + f + ')(v, ' + JSON.stringify(arg === undefined ? null : arg) + '); } }); }');
exports.wait = (ms) => new Promise((r) => setTimeout(r, ms));
