#!/usr/bin/env node
/* Grand Thune City sans aucun serveur extérieur : toute adresse étrangère au site est bloquée. Environ 30 s.
 *   node tests/gtc-local.e2e.js            → jeu, polices et bibliothèques, sur ordinateur et téléphone
 *   node tests/gtc-local.e2e.js salon      → en plus, un vrai salon à deux par le serveur public de PeerJS (internet nécessaire) */
'use strict';
const assert = require('assert'), N = require('../tools/navigateur.js');

async function ouvrir(br, u, q, tel, libre) {
  const p = await br.newPage(); p.dehors = [];
  if (tel) await N.phone(p, {}); else { await p.setViewport({ width: 1100, height: 620 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); }
  if (!libre) { await p.setRequestInterception(true); p.on('request', (r) => { const a = r.url(); if (a.startsWith(u) || /^(data|blob):/.test(a)) return r.continue(); p.dehors.push(a); r.abort(); }); }
  p.absents = []; p.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) p.absents.push(r.status() + ' ' + r.url()); });
  await p.goto(u + 'gtc/index.html' + q, { waitUntil: 'load', timeout: 90000 }); return p;
}
async function coupe(br, u, tel) {
  const p = await ouvrir(br, u, '?dev=jeu' + (tel ? '-touch' : ''), tel); await p.waitForFunction(() => window.GTC3D && GTC3D.pret && GTC3D.charge() == null && BetonUI.mode() === 'game', { timeout: 90000 });
  const r = await p.evaluate(async () => {
    await document.fonts.ready; await Promise.all([document.fonts.load('400 20px Bungee', 'É'), document.fonts.load('700 20px Rubik', 'é')]);
    const o = document.createElement('div'); new QRCode(o, { text: 'https://exemple.test/?coop=ABCD', width: 148, height: 148 });
    return { rev: THREE.REVISION, d3: GTC3D.is3D(), peer: typeof Peer, net: BetonNet.available(), qr: !!o.querySelector('canvas,img'), polices: ['Bungee', 'Rubik'].map((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded')) };
  });
  assert.deepStrictEqual(r, { rev: '128', d3: true, peer: 'function', net: true, qr: true, polices: [true, true] }); assert.deepStrictEqual(p.dehors, [], 'demande extérieure'); assert.deepStrictEqual(p.absents, [], 'fichier absent'); assert.deepStrictEqual(p.erreurs, []);
  await p.close(); return (tel ? 'téléphone' : 'ordinateur') + ' : 3D, polices, coop et code QR chargés depuis le site, 0 demande extérieure';
}
/* Vrai salon : deux navigateurs séparés, l'hôte crée, l'invité entre le code, tous deux jouent. */
async function salon(br, u) {
  const nav = [await br.createBrowserContext(), await br.createBrowserContext()], A = await ouvrir(nav[0], u, '?gfx=bas', false, true), B = await ouvrir(nav[1], u, '?gfx=bas', false, true);
  for (const [p, n] of [[A, 'Hôte'], [B, 'Invité']]) { await p.waitForFunction(() => window.GTC3D && GTC3D.pret && window.BetonCoopUI, { timeout: 90000 }); await p.evaluate(() => BetonCoopUI.menu('')); await p.waitForSelector('#cp-name'); await p.evaluate((n) => { document.getElementById('cp-name').value = n; }, n); }
  await A.evaluate(() => document.getElementById('cp-create').click()); await A.waitForSelector('.lobby-code', { timeout: 30000 });
  const code = await A.evaluate(() => document.querySelector('.lobby-code').textContent.trim()); assert(await A.$('#cp-qr canvas, #cp-qr img'), 'code QR dans le salon');
  await B.evaluate((c) => { document.getElementById('cp-code').value = c; document.getElementById('cp-join').click(); }, code);
  await A.waitForFunction(() => document.querySelectorAll('.plist > div').length === 2, { timeout: 30000 }); await A.evaluate(() => document.getElementById('cp-go').click());
  for (const p of [A, B]) await p.waitForFunction(() => BetonUI.mode() === 'game' && BetonUI.state().rt.mates && BetonUI.state().rt.mates.length === 1, { timeout: 60000 });
  const lieu = (p) => p.evaluate(() => { const m = BetonUI.state().rt.mates[0]; return [m.x, m.y]; }), av = await lieu(A); await B.evaluate(() => BetonUI.closeDlg()); await B.bringToFront(); await B.keyboard.down('s'); await N.wait(1500); await B.keyboard.up('s'); await N.wait(500);
  const ap = await lieu(A), d = Math.hypot(ap[0] - av[0], ap[1] - av[1]); assert(d > 10, 'l’hôte voit l’invité marcher (' + d + ')'); assert.deepStrictEqual(A.erreurs.concat(B.erreurs), []); return 'vrai salon à deux : code, liaison, déplacement vu par l’hôte (' + Math.round(d) + ' unités)';
}
(async () => {
  const serveur = await N.serve(), br = await N.launch(), u = serveur.url || serveur; let ko = 0;
  const cas = [['ordinateur', () => coupe(br, u, false)], ['telephone', () => coupe(br, u, true)]]; if (process.argv.includes('salon')) cas.push(['salon', () => salon(br, u)]);
  for (const [n, f] of cas) try { console.log('  ok  ' + await f()); } catch (e) { ko++; console.error('  ÉCHEC ' + n + ' : ' + (e.stack || e)); }
  await br.close(); if (serveur.close) serveur.close(); process.exit(ko ? 1 : 0);
})();
