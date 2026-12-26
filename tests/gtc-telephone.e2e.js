#!/usr/bin/env node
/* L'outil d'essai sur vrai téléphone (tools/telephone.js), avec un téléphone simulé qui passe par l'adresse du réseau. Environ 20 s.
 *   node tests/gtc-telephone.e2e.js [photos] */
'use strict';
const assert = require('assert'), http = require('http'), path = require('path'), N = require('../tools/navigateur.js'), T = require('../tools/telephone.js'), PH = process.argv[2];
const brut = (u, chemin) => new Promise((ok) => { const a = new URL(u); http.get({ host: a.hostname, port: a.port, path: chemin }, (r) => { r.resume(); ok(r.statusCode); }); });
(async () => {
  const s = await T.lancer({ port: 0 }), br = await N.launch(); let ko = 0;
  try {
    for (const c of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/CLAUDE.md', '/..%5cpackage.json', '/__essai/..%2f..%2fpackage.json']) assert((await brut(s.url, c)) >= 400, 'fichier hors du site servi : ' + c); console.log('  ok  seul le dossier site/ est servi');
    const p = await br.newPage(); await N.phone(p, { dpr: 2 }); await p.goto(s.url, { waitUntil: 'load', timeout: 60000 }); await p.waitForFunction(() => window.GTC3D && GTC3D.pret, { timeout: 60000 }); await p.tap('#btn-new'); await p.waitForFunction(() => BetonUI.mode() === 'game' && GTC3D.charge() == null, { timeout: 60000 }); await N.wait(7000);
    const m = s.releves[0]; assert(m, 'relevé reçu'); assert(m.ips > 0 && m.ville > 0 && m.jouable > 0 && m.textures > 50 && m.textures < 160, JSON.stringify(m)); assert.deepStrictEqual(m.erreurs, []); assert.deepStrictEqual(p.erreurs, []); if (PH) await p.screenshot({ path: path.join(PH, 'essai-tel.png') }); console.log('  ok  téléphone simulé : ' + m.ips + ' images/s, ville en ' + m.ville + ' s, textures ' + m.textures + ' Mo, relevé reçu par le PC');
    const q = await br.newPage(); await q.setViewport({ width: 1100, height: 900 }); await q.goto(s.page, { waitUntil: 'load' }); await q.waitForSelector('#r table', { timeout: 8000 }); assert(await q.$('#qr canvas, #qr img')); if (PH) await q.screenshot({ path: path.join(PH, 'essai-pc.png') }); console.log('  ok  page du PC : code QR et mesures');
  } catch (e) { ko = 1; console.error('  ÉCHEC ' + (e.stack || e)); }
  await br.close(); s.close(); process.exit(ko);
})();
