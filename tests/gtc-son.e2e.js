#!/usr/bin/env node
/* Le son dans le vrai jeu (Chrome, environ 40 s) : chaque nouveauté déclenche son propre son, sans erreur, sans trop de sources ni de calcul.
 *   node tests/gtc-son.e2e.js */
'use strict';
const assert = require('assert'), N = require('../tools/navigateur.js');
async function page(br, url) {
  const p = await br.newPage(); await p.setViewport({ width: 800, height: 450 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); p.on('console', (m) => { if ((m.type() === 'error' || /^audio/.test(m.text())) && !/favicon|net::ERR|404/.test(m.text())) p.erreurs.push(m.text().slice(0, 400)); });
  await p.evaluateOnNewDocument(() => {
    window.SON = { n: {}, src: 0, max: 0, t: 0, k: 0, pire: 0 }; const f = AudioContext.prototype.createBufferSource; AudioContext.prototype.createBufferSource = function () { const s = f.call(this), st = s.start.bind(s); s.start = (...a) => { SON.max = Math.max(SON.max, ++SON.src); s.addEventListener('ended', () => SON.src--); st(...a); }; return s; };
    addEventListener('DOMContentLoaded', () => { BetonAudio.espion = (n) => { SON.n[n] = (SON.n[n] || 0) + 1; }; const l = BetonAudio.loops; BetonAudio.loops = function () { const t = performance.now(); l.apply(this, arguments); const d = performance.now() - t; SON.t += d; SON.k++; SON.pire = Math.max(SON.pire, d); }; });
  });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => GTC3D.pret && !document.getElementById('trajet').classList.contains('la'), { timeout: 60000 }); await p.mouse.click(400, 5); await p.evaluate(() => BetonAudio.unlock()); return p;
}
const att = async (p, ...noms) => { for (const n of noms) await p.waitForFunction((n) => SON.n[n], { timeout: 15000 }, n).catch(() => { throw new Error('son absent : ' + n); }); }, emet = (p, k, d) => p.evaluate((k, d) => BetonCore.emit(BetonUI.state(), k, d), k, d);
async function finir(p, nom) { const s = await p.evaluate(() => SON); assert.deepStrictEqual(p.erreurs, [], nom); assert(s.t / s.k < 1, 'coût moyen ' + s.t / s.k); assert(s.max <= 24, 'sources ' + s.max); await p.close(); return nom + ' : ' + Object.keys(s.n).join(', ') + ' | sources ' + s.max + ' | ' + (s.t / s.k).toFixed(3) + ' ms par image, pire ' + s.pire.toFixed(1); }
const cas = {
  async usine(br, u) { const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu-usine'); await att(p, 'vente', 'm_papier'); await p.evaluate(() => { const b = [...document.querySelectorAll('#f-tools button')].find((q) => q.dataset.t === 'tapis'); b.click(); }); for (let i = 0; i < 9; i++) await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await att(p, 'pose_tapis'); return finir(p, 'usine'); },
  async defense(br, u) { const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=td'); await p.waitForFunction(() => !document.querySelector('#td').hidden); await N.wait(600); /* le son vient d’être débloqué : il lui faut quelques images */ await p.evaluate(() => document.querySelector('#td-wave').click()); await att(p, 'vague', 'tour_confettis'); return finir(p, 'défense'); },
  async rue(br, u) {
    const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu'); const va = async (k, h) => { await aller(k, h, 640); await N.wait(2500); await aller(k, h, 40); }, aller = (k, h, e) => p.evaluate((k, h, e) => { // la scène s'installe de loin, jamais sous les yeux du joueur
       const s = BetonUI.state(); s.weather.k = 'clair'; s.day = 2; s.clock = h * 60; const q = BetonRue.scenes(2, h * 60).find((o) => o.k === k); const l = BetonVille.pushOut(q.x + e, q.y + (e > 99 ? e : 40), 8); BetonVille.teleport(s, l.x, l.y); }, k, h, e);
    await va('marche', 9); await p.waitForFunction(() => SON.n.crieur || SON.n.caisse || SON.n.balance || SON.n.sacpapier, { timeout: 20000 }); await va('concert', 18); await p.waitForFunction(() => SON.src >= 6, { timeout: 15000 });
    await emet(p, 'klaxon', await p.evaluate(() => { const q = BetonVille.playerPos(BetonUI.state()); return { x: q.x + 90, y: q.y }; })); await att(p, 'klaxonrue');
    await p.evaluate(() => { BetonUI.closeDlg(); const s = BetonUI.state(), m = BetonEmpire.SM.a1m1, q = BetonEmpire.pos(m.at); BetonVille.teleport(s, q.x, q.y); BetonCore.emit(s, 'storyStart', { id: m.id, n: m.n, intro: m.intro, who: m.who }); }); await att(p, 'scene'); await p.click('#tk-next'); await att(p, 'replique'); await p.click('#tk-skip'); await p.waitForFunction(() => !GTC3D.cine.mode());
    await p.evaluate(() => BetonSceneUI.ouvrirGarde(true)); await att(p, 'rideau'); await p.click('[data-e]'); await att(p, 'tissu'); await p.click('#gr-x'); await N.wait(500); await p.keyboard.press('o'); await att(p, 'objectif'); await p.waitForFunction(() => GTC3D.cine.mode() === 'photo'); await p.click('#ph-clic'); await att(p, 'photo', 'tirage'); return finir(p, 'rue et scène');
  },
  async ile(br, u) {
    const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=large-village'); await p.evaluate(() => { const s = BetonUI.state(); s.weather.k = 'clair'; s.clock = 599; }); await att(p, 'clocher', 'oiseauile');
    for (const d of [{ k: 'decolle', son: 'nitro' }, { k: 'pose', eau: true, son: 'eau' }, { k: 'largue', son: 'esquive' }, { k: 'recep', f: 0.7 }]) await emet(p, 'large', d); await att(p, 'decolle', 'amerrit', 'largue', 'recep');
    await p.evaluate(() => BetonLarge.vitrine(BetonUI.state(), 'large-saut')); await p.keyboard.down('z'); await att(p, 'envol'); await p.keyboard.up('z'); return finir(p, 'île et vol');
  }
};
(async () => {
  const s = await N.serve(), br = await N.launch(), choix = process.argv[2]; let ko = 0;
  for (const k in cas) if (!choix || choix === k) { try { console.log('  ok  ' + await cas[k](br, s.url)); } catch (e) { ko++; console.log('  ÉCHEC ' + k + ' : ' + (e.stack || e)); } }
  await br.close(); s.close(); process.exit(ko ? 1 : 0);
})();
