#!/usr/bin/env node
/* Photographie Grand Thune City (vue 3D).
 *   node tools/photo-gtc.js jeu                    scène ?dev=jeu, photos à 2 et 5 s, écran d'ordinateur
 *   node tools/photo-gtc.js nuit-swat --at 2,4     toute scène ?dev= de ui.js ; « titre » = écran titre
 *   --mobile --paysage --petit   téléphone       --gfx bas|moyen|haut      --out dossier   --q "vue=2d"
 *   --js "code"   exécuté avant chaque photo (st = BetonUI.state(), V = BetonVille, G = GTC3D)
 *   --cam "x,y,h,vx,vy,vh"   caméra libre placée en x,y,h et regardant vx,vy,vh   --heure 14   --sanshud */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), N = require('./navigateur.js');
const A = process.argv.slice(2), sc = A[0] && !A[0].startsWith('--') ? A[0] : 'jeu';
const arg = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1]; }, has = (k) => A.indexOf('--' + k) >= 0;
(async () => {
  const out = path.resolve(arg('out', path.join(os.tmpdir(), 'gtc-photos'))); fs.mkdirSync(out, { recursive: true });
  const srv = await N.serve(), br = await N.launch(); let code = 0;
  try {
    const p = await br.newPage(), mob = has('mobile') || has('petit') || has('paysage');
    if (mob) await N.phone(p, { landscape: has('paysage'), small: has('petit') });
    else { await p.setViewport({ width: 1280, height: 720 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push('exception : ' + String(e.stack || e).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|net::ERR/.test(m.text())) p.erreurs.push('console : ' + m.text().slice(0, 500)); }); }
    await p.goto(srv.url + 'gtc/index.html?gfx=' + arg('gfx', 'moyen') + (sc === 'titre' ? '' : '&dev=' + sc + (mob ? '-touch' : '')) + (arg('q') ? '&' + arg('q') : ''), { waitUntil: 'load' });
    if (!/vue=2d/.test(arg('q', ''))) await p.waitForFunction(() => window.GTC3D && (GTC3D.pret || GTC3D.erreur), { timeout: 60000 });
    if (arg('heure')) await p.evaluate((h) => { const s = BetonUI.state(); if (s) s.clock = h * 60; }, +arg('heure'));
    if (has('sanshud')) await p.addStyleTag({ content: '#hud,#city-ov,.toasts{display:none!important}' });
    if (arg('cam')) await p.evaluate((c) => { const x = GTC3D.ctx(), f = x.renderer.render.bind(x.renderer); x.renderer.render = (s, k) => { if (k === x.camera) { k.position.set(c[0], c[2], c[1]); k.lookAt(c[3], c[5], c[4]); k.updateMatrixWorld(); } f(s, k); }; }, arg('cam').split(',').map(Number));
    const t0 = Date.now();
    for (const t of arg('at', '2,5').split(',').map(Number)) {
      await N.wait(Math.max(0, t * 1000 - (Date.now() - t0)));
      if (arg('js')) { await p.evaluate('(()=>{const st=BetonUI.state(),V=BetonVille,G=GTC3D;' + arg('js') + '})()'); await N.wait(500); }
      const f = path.join(out, sc + (mob ? '-mobile' : '') + (has('paysage') ? '-paysage' : '') + '-' + arg('nom', '') + t + 's.png'); await p.screenshot({ path: f }); console.log(f);
    }
    console.log(JSON.stringify(await p.evaluate(() => GTC3D.stats())));
    if (p.erreurs.length) { code = 1; console.log('ERREURS :\n' + [...new Set(p.erreurs)].slice(0, 8).join('\n')); } else console.log('aucune erreur JavaScript');
  } catch (e) { code = 1; console.error(e.message); }
  await br.close(); srv.close(); process.exit(code);
})();
