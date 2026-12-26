#!/usr/bin/env node
/* Mesure le chargement et la fluidité de Grand Thune City dans Chrome (environ 40 s par passage).
 *   node tools/mesure-gtc.js                          démarrage : blocages, durée, mémoire
 *   node tools/mesure-gtc.js --trajet                 en plus : traversée de la ville en 20 s (images, appels, mémoire)
 *   --cpu 4        processeur ralenti 4 fois (téléphone modeste)      --mobile   écran de téléphone
 *   --gfx moyen    bas | moyen | haut                                 --fois 3   nombre de passages (médiane)
 *   --site <dossier>   autre version du site à comparer               --profil   fonctions les plus lentes
 * « blocage » : tâche de plus de 50 ms ; pendant ce temps, la page ne répond ni au doigt ni au clavier. */
'use strict';
const path = require('path'), A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1]; }, has = (k) => A.includes('--' + k);
const http = require('http'), fs = require('fs'), N = require('./navigateur.js'), SITE = arg('site', null), CPU = +arg('cpu', 1), GFX = arg('gfx', 'moyen'), FOIS = +arg('fois', 1);
const med = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1], r1 = (v) => Math.round(v * 10) / 10;

function espion() { // dans la page, avant tout script
  const M = window.MES = { longues: [], parties: {}, images: [], pret: 0, joue: 0 };
  new PerformanceObserver((l) => l.getEntries().forEach((e) => M.longues.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ['longtask'] });
  document.addEventListener('DOMContentLoaded', () => { const P = window.GTC3D && GTC3D.parties; for (const n in P) { const f = P[n]; if (typeof f !== 'function') continue; P[n] = function (c) { const t = performance.now(), o = f(c); M.parties[n] = (M.parties[n] || 0) + performance.now() - t; return o; }; } });
  let av = 0; const f = (t) => { if (av) M.images.push([Math.round(t), Math.round((t - av) * 10) / 10]); av = t; if (!M.pret && window.GTC3D && GTC3D.pret) M.pret = performance.now(); requestAnimationFrame(f); }; requestAnimationFrame(f);
  M.memoire = () => { // octets de géométrie et de texture tenus par la scène
    const G = new Set(), X = new Set(); let g = 0, x = 0; GTC3D.ctx().scene.traverse((o) => { if (o.geometry) G.add(o.geometry); [].concat(o.material || []).forEach((m) => { for (const k in m) if (m[k] && m[k].isTexture) X.add(m[k]); }); if (o.instanceMatrix) g += o.instanceMatrix.array.byteLength; });
    const B = new Set(); G.forEach((q) => { for (const k in q.attributes) { const a = q.attributes[k]; B.add(a.isInterleavedBufferAttribute ? a.data : a); } if (q.index) B.add(q.index); }); B.forEach((a) => { g += a.array.byteLength; });
    X.forEach((t) => { const i = t.image; if (i && i.width) x += i.width * i.height * 4 * (t.generateMipmaps ? 1.33 : 1); }); return { geometrie: g / 1048576, textures: x / 1048576 };
  };
}
async function passage(url) {
  const b = await N.launch(), p = await b.newPage(), c = await p.createCDPSession(); try {
    if (has('mobile')) await N.phone(p, { dpr: 2 }); else await p.setViewport({ width: 1280, height: 720 });
    if (CPU > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    await p.evaluateOnNewDocument(espion); if (has('profil')) { await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 1000 }); await c.send('Profiler.start'); }
    await p.goto(url + 'gtc/index.html?dev=jeu&gfx=' + GFX, { waitUntil: 'load' });
    await p.waitForFunction(() => window.GTC3D && GTC3D.pret && (!GTC3D.chantier || GTC3D.chantier() == null) && GTC3D.is3D(), { timeout: 170000, polling: 250 }); const complet = await p.evaluate(() => performance.now()); await N.wait(2500);
    if (has('profil')) profil((await c.send('Profiler.stop')).profile);
    const R = await p.evaluate(() => { const M = MES, l = M.longues, G = GTC3D.stats(); return { pret: M.pret, blocage: l.reduce((s, e) => s + e[1] - 50, 0), pire: l.reduce((s, e) => Math.max(s, e[1]), 0), nombre: l.length, plus200: l.filter((e) => e[1] > 200).length, parties: M.parties, longues: l.filter((e) => e[1] > 100), ...M.memoire(), geos: G.geos, tex: G.textures, appels: G.appels, triangles: G.triangles }; });
    R.complet = complet; if (has('trajet')) Object.assign(R, await trajet(p));
    await c.send('HeapProfiler.collectGarbage'); const h = await c.send('Runtime.getHeapUsage'); R.tas = (h.usedSize + (h.backingStorageSize || 0)) / 1048576; return R;
  } finally { await b.close(); }
}
/* Traversée : le joueur glisse d'un bout à l'autre de la ville, comme en voiture rapide (165 unités par seconde), puis revient. */
async function trajet(p) {
  await p.evaluate(() => { MES.images.length = 0; MES.longues.length = 0; MES.app = []; MES.tri = []; MES.geo = []; const st = BetonUI.state(), L = [[1824, 400], [1824, 2100], [3200, 2100], [3200, 3200], [1376, 3200]], t0 = performance.now(); st.clock = 780; let d = 0;
    const id = setInterval(() => { let s = (performance.now() - t0) / 1000 * 300, k = 0; while (k < L.length - 1) { d = Math.hypot(L[k + 1][0] - L[k][0], L[k + 1][1] - L[k][1]); if (s < d) break; s -= d; k++; } if (k >= L.length - 1) { clearInterval(id); MES.fin = 1; return; }
      st.player.x = L[k][0] + (L[k + 1][0] - L[k][0]) * s / d; st.player.y = L[k][1] + (L[k + 1][1] - L[k][1]) * s / d; st.player.a = Math.atan2(L[k + 1][1] - L[k][1], L[k + 1][0] - L[k][0]); st.player.hp = 100; const g = GTC3D.stats(); MES.app.push(g.appels); MES.tri.push(g.triangles); MES.geo.push(MES.memoire().geometrie); }, 100); });
  await p.waitForFunction(() => MES.fin, { timeout: 90000, polling: 250 });
  return p.evaluate(() => { const l = MES.images.map((e) => e[1]).sort((a, b) => a - b), q = (k) => l[Math.floor(l.length * k)], moy = (a) => a.reduce((x, y) => x + y, 0) / a.length; return { t_ips: 1000 / moy(l), t_mediane: q(0.5), t_95: q(0.95), t_99: q(0.99), t_pire: l[l.length - 1], t_blocages: MES.longues.length, t_appels: moy(MES.app), t_appelsMax: Math.max(...MES.app), t_triangles: moy(MES.tri), t_geoMin: Math.min(...MES.geo), t_geoMax: Math.max(...MES.geo) }; });
}
function profil(P) { // temps inclusif par fonction
  const N1 = new Map(P.nodes.map((n) => [n.id, n])), soi = new Map(), inc = new Map(), pere = new Map(); P.nodes.forEach((n) => (n.children || []).forEach((k) => pere.set(k, n.id)));
  P.samples.forEach((s, i) => soi.set(s, (soi.get(s) || 0) + P.timeDeltas[i] / 1000));
  for (const [id, t] of soi) { const vu = new Set(); let k = id; while (k != null) { const f = N1.get(k).callFrame, c = f.functionName + ' ' + path.basename(f.url.split('?')[0]) + ':' + (f.lineNumber + 1); if (!vu.has(c)) { vu.add(c); inc.set(c, (inc.get(c) || 0) + t); } k = pere.get(k); } }
  [...inc].sort((a, b) => b[1] - a[1]).slice(0, +arg('lignes', 70)).forEach(([c, t]) => console.log(String(Math.round(t)).padStart(7) + ' ms  ' + c));
}
function servir(dossier) { // une autre version du site
  if (!dossier) return N.serve(); const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
  return new Promise((ok) => { const s = http.createServer((q, r) => { let f = path.join(dossier, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); }); }).listen(0, '127.0.0.1', () => ok({ url: 'http://127.0.0.1:' + s.address().port + '/', close: () => s.close() })); });
}
(async () => {
  const s = await servir(SITE), L = []; for (let i = 0; i < FOIS; i++) L.push(await passage(s.url)); s.close(); const R = {};
  for (const k in L[0]) if (typeof L[0][k] === 'number') R[k] = r1(med(L.map((l) => l[k]))); if (has('json')) { console.log(JSON.stringify(R)); return; }
  console.log((SITE || 'site actuel') + ' — ' + GFX + (CPU > 1 ? ', processeur ÷' + CPU : '') + (has('mobile') ? ', téléphone' : '') + ', ' + FOIS + ' passage(s)'); for (const k in R) console.log('  ' + k.padEnd(13) + R[k]);
  console.log('  parties (ms)  ' + Object.entries(L[0].parties).map(([k, v]) => k + ' ' + Math.round(v)).join(', ')); console.log('  blocages > 100 ms [début, durée]  ' + L[0].longues.map((e) => '[' + e + ']').join(' '));
})().catch((e) => { console.error(e); process.exit(1); });
