#!/usr/bin/env node
/* Alerte de sauvegarde de Grand Thune City dans un vrai navigateur, stockage réellement rempli. Environ 30 s.
 *   node tests/gtc-sauvegarde.e2e.js [photos]      photos : dossier où ranger les images */
'use strict';
const assert = require('assert'), path = require('path'), N = require('../tools/navigateur.js'), PH = process.argv[2];
const vu = (p) => p.evaluate(() => { const e = document.getElementById('sauve'), r = e.getBoundingClientRect(); return { la: !e.hidden && r.width > 0, t: document.getElementById('sauve-t').textContent, dedans: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }; });
/* Remplit le stockage jusqu'au dernier caractère, comme d'autres jeux du même site pourraient le faire. */
const remplir = () => { let n = 1 << 20, i = 0; while (n) { try { localStorage.setItem('bourrage' + i, 'x'.repeat(n)); i++; } catch (e) { n >>= 1; } } };
const vider = () => Object.keys(localStorage).filter((k) => /^bourrage/.test(k)).forEach((k) => localStorage.removeItem(k));
const pret = (p) => p.waitForFunction(() => window.GTC3D && GTC3D.pret && GTC3D.charge() == null, { timeout: 90000 });
async function page(br, u, tel, q) { const x = await br.createBrowserContext(), p = await x.newPage(); if (tel) await N.phone(p, { small: tel === 'petit' }); else { await p.setViewport({ width: 1100, height: 620 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); } p.boites = 0; p.on('dialog', (d) => { p.boites++; d.accept(); }); await p.goto(u + 'gtc/index.html?gfx=bas' + (q || ''), { waitUntil: 'load', timeout: 90000 }); await pret(p); return p; }
const photo = (p, n) => (PH ? p.screenshot({ path: path.join(PH, n + '.png') }) : null);

async function plein(br, u, tel) {
  const p = await page(br, u, tel); await p.evaluate(remplir); await p.evaluate(() => document.getElementById('btn-new').click()); await p.waitForFunction(() => BetonUI.mode() === 'game'); await p.waitForFunction(() => !document.getElementById('sauve').hidden, { timeout: 6000 });
  await N.wait(900); let v = await vu(p); assert(v.la && v.dedans && /Plus de place/.test(v.t), JSON.stringify(v)); await photo(p, 'alerte-' + (tel || 'ordi'));
  const cache = await p.evaluate(() => { const r = document.getElementById('sauve').getBoundingClientRect(); return ['btn-pause', 'btn-phone'].filter((i) => { const b = document.getElementById(i).getBoundingClientRect(); return b.width && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top; }); }); assert.deepStrictEqual(cache, [], 'bouton caché par l’alerte');
  await p.evaluate(() => document.getElementById('sauve-p').click()); assert(await p.evaluate(() => document.getElementById('sauve').classList.contains('petit'))); await photo(p, 'alerte-reduite-' + (tel || 'ordi')); await N.wait(4500); assert((await vu(p)).la, 'réduite, mais toujours là');
  assert(await p.evaluate(() => document.querySelectorAll('.toast.bad').length) <= 1, 'pas de répétition');
  await p.evaluate(() => { document.getElementById('btn-pause').click(); document.getElementById('p-quit').click(); }); await N.wait(200); assert(await p.evaluate(() => BetonUI.mode() === 'game' && /perds/.test(document.getElementById('dlg-card').textContent)), 'quitter demande une confirmation'); await photo(p, 'quitter-' + (tel || 'ordi'));
  await p.evaluate(() => document.getElementById('cf-no').click()); await p.evaluate(vider); await p.evaluate(() => document.getElementById('sauve-r').click()); await N.wait(200); assert(!(await vu(p)).la, 'alerte levée'); assert(await p.evaluate(() => !!BetonCore.load()), 'partie enregistrée');
  await p.evaluate(() => { document.getElementById('p-quit').click(); }); await N.wait(200); assert.strictEqual(await p.evaluate(() => BetonUI.mode()), 'title', 'quitte sans question'); assert.deepStrictEqual(p.erreurs, []); await p.close(); return 'stockage plein (' + (tel || 'ordinateur') + ') : alerte, réduction, départ confirmé, retour à la normale';
}
async function illisible(br, u) {
  const p = await page(br, u); await p.evaluate(() => { const s = BetonCore.newGame(4); s.money.propre = 7777; BetonCore.save(s); BetonCore.load(); const k = BetonCore.SAVE_KEY; localStorage.setItem(k, localStorage.getItem(k).slice(0, 300)); }); await p.reload({ waitUntil: 'load' }); await pret(p);
  await p.evaluate(() => document.getElementById('btn-continue').click()); assert(await p.evaluate(() => BetonUI.mode() === 'title' && /copie de secours existe/.test(document.getElementById('dlg-card').textContent))); await photo(p, 'abimee');
  assert.strictEqual(await p.evaluate(() => localStorage.getItem(BetonCore.SAVE_KEY).length), 300, 'rien écrasé avant l’accord'); await p.evaluate(() => document.getElementById('cf-ok').click()); await N.wait(300); const r = await p.evaluate(() => ({ m: BetonUI.mode(), a: BetonUI.state().money.propre, c: localStorage.getItem(BetonCore.SAVE_KEY + '.illisible').length })); assert(r.m === 'game' && r.a >= 7777 && r.c === 300, JSON.stringify(r)); assert.deepStrictEqual(p.erreurs, []); await p.close(); return 'partie abîmée : copie de secours reprise, fichier abîmé gardé';
}
async function bloque(br, u) { // le navigateur refuse tout accès, comme avec les données de sites bloquées
  const x = await br.createBrowserContext(), p = await x.newPage(); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); p.on('dialog', (d) => d.accept()); await p.evaluateOnNewDocument(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('refusé', 'SecurityError'); } })); await p.goto(u + 'gtc/index.html?gfx=bas', { waitUntil: 'load' }); await pret(p);
  await p.evaluate(() => document.getElementById('btn-new').click()); await p.waitForFunction(() => !document.getElementById('sauve').hidden, { timeout: 6000 }); assert(/refuse/.test((await vu(p)).t)); assert.deepStrictEqual(p.erreurs, []); await p.close(); return 'stockage interdit : le jeu tourne et prévient';
}
async function coop(br, u) { // hôte : session réelle, sans réseau
  const p = await page(br, u); await p.evaluate(() => { const C = BetonCoop, me = C.loadMe(), w = C.newWorld(3, me); C.saveWorld(w); BetonUI.startGame(w, { kind: 'host', me: me.id, canPause: false, save: () => { const ok = C.saveWorld(w); C.saveMe(me); return ok; }, step() {}, act() {}, hudExtra() {}, optionsExtra: () => '' }); });
  await N.wait(300); assert(!(await vu(p)).la); await p.evaluate(remplir); await p.evaluate(() => { BetonUI.state().remplissage = 'x'.repeat(3e5); }); await p.waitForFunction(() => !document.getElementById('sauve').hidden, { timeout: 9000 }); await N.wait(4500); assert((await vu(p)).la, 'la fiche enregistrée ne cache pas le monde raté'); await p.close(); return 'hôte de coop : le monde non enregistré est signalé';
}
(async () => {
  const s = await N.serve(), br = await N.launch(); let ko = 0; const cas = [['plein', () => plein(br, s.url)], ['telephone', () => plein(br, s.url, 'telephone')], ['petit', () => plein(br, s.url, 'petit')], ['illisible', () => illisible(br, s.url)], ['bloque', () => bloque(br, s.url)], ['coop', () => coop(br, s.url)]];
  const un = async () => { let k; while ((k = cas.shift())) { const [n, f] = k, t = Date.now(); try { console.log('  ok  ' + await f() + ' (' + Math.round((Date.now() - t) / 1000) + ' s)'); } catch (e) { ko++; console.error('  ÉCHEC ' + n + ' : ' + (e.stack || e)); } } }; await Promise.all([un(), un(), un()]);
  await br.close(); s.close(); process.exit(ko ? 1 : 0);
})();
