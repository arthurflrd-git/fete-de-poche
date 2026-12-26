#!/usr/bin/env node
/* Régions de Grand Thune City dans Chrome : chargement, libération et retour, avec la région de banc d'essai (tests/aides/region-essai.js). Environ 1 min.
 *   node tests/gtc-regions.e2e.js [cycles|bouton|sauvegarde|telephone|coop|vue2d|coupure]   (sans nom : tout, trois à la fois)
 *   --photos <dossier> : garde les images avant, ailleurs, après */
'use strict';
const assert = require('assert'), path = require('path'), fs = require('fs'), N = require('../tools/navigateur.js');
const ESSAI = path.join(__dirname, 'aides', 'region-essai.js'), iP = process.argv.indexOf('--photos'), PHOTOS = iP > 0 ? process.argv[iP + 1] : null, CYCLES = +process.env.CYCLES || 6;
/* Compte ce que la carte graphique garde vraiment : créations moins suppressions, relevées à la source. */
const COMPTER = () => {
  const n = window.GPU = {}; ['Texture', 'Buffer', 'Program', 'Shader', 'Framebuffer', 'Renderbuffer', 'VertexArray'].forEach((k) => {
    n[k] = 0; [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach((C) => { const P = C && C.prototype; if (!P || !P['create' + k] || !Object.prototype.hasOwnProperty.call(P, 'create' + k)) return; const c = P['create' + k], d = P['delete' + k], vus = new WeakSet(); P['create' + k] = function () { n[k]++; return c.apply(this, arguments); }; P['delete' + k] = function (o) { if (o && !vus.has(o)) { vus.add(o); n[k]--; } return d.apply(this, arguments); }; });
  });
};
async function page(br, u, q, o) {
  o = o || {}; const p = await br.newPage(); if (o.tel) await N.phone(p, {}); else await p.setViewport({ width: 1100, height: 620 }); p.erreurs = p.erreurs || [];
  if (!o.tel) p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 500)));
  p.on('console', (m) => { if ((m.type() === 'error' || /THREE\.|GTC3D/.test(m.text())) && !/favicon|net::ERR/.test(m.text())) p.erreurs.push(m.text().slice(0, 500)); });
  await p.evaluateOnNewDocument(COMPTER); await p.goto(u + 'gtc/index.html?' + q, { waitUntil: 'load', timeout: 90000 }); if (!o.sans) await outils(p); if (!o.libre) await pret(p); return p;
}
const pret = (p) => p.waitForFunction(() => (/vue=2d/.test(location.search) || GTC3D.pret && GTC3D.charge() == null) && BetonUI.mode() === 'game', { timeout: 90000 });
async function outils(p) {
  await p.addScriptTag({ path: ESSAI });
  await p.evaluate(() => {
    const T = window.T = {}, V = BetonVille, s = T.s = () => BetonUI.state();
    T.calme = () => { const st = s(); st.tuto.done = true; st.waypoint = null; st.raidCd = 1e9; st.wanted.lvl = 0; st.wanted.heat = 0; if (st.story) st.story.active = null; st.job = null; st.raid = null; BetonUI.closeDlg(); };
    T.aller = (id) => { T.calme(); const l = BetonRegions.lien(id, s().region).ici; V.teleport(s(), l.x, l.y); };
    T.voyage = (id) => { T.aller(id); return BetonUI.act('voyage', { l: id }); };
    T.fini = () => (!GTC3D.is3D() || GTC3D.charge() == null && T.scene().noms.join() === 'region-' + s().region) && !document.getElementById('trajet').classList.contains('la');
    T.scene = () => { const o = { noms: [], n: 0, lum: 0 }; GTC3D.ctx().scene.traverse((m) => { o.n++; if (m.isLight) o.lum++; if (/^region-/.test(m.name)) o.noms.push(m.name); }); return o; };
    T.tel = (o) => { if (document.getElementById('phone').hidden) document.getElementById('btn-phone').click(); document.querySelector('[data-tab="' + o + '"]').click(); };
    /* Image de référence : même point, même heure, rue vide, temps arrêté. */
    T.image = (x, y) => { const st = s(), g = document.createElement('canvas'); g.width = 320; g.height = 180; let r = null; st.clock = 780; st.weather.k = 'soleil'; st.rt.cars = st.rt.cars.filter((c) => c === st.rt.playerCar); st.rt.peds = []; V.teleport(st, x, y); st.player.a = 0; GTC3D.camera.init = false; const t0 = st.t; st.t = 1200; // feux tricolores figés
      for (let i = 0; i < 3; i++) GTC3D.photographier(st, {}, 320, (c) => { const k = g.getContext('2d'); k.drawImage(c, 0, 0, 320, 180); r = Array.from(k.getImageData(0, 0, 320, 180).data); }); st.t = t0; return r; };
  });
}
const etat = async (p) => { // attend la ville complète (elle finit de se construire en jouant), laisse quelques images, vide la mémoire inutile, puis relève
  await p.waitForFunction(() => GTC3D.chantier() == null, { timeout: 60000 }); await N.wait(500); const c = await p.createCDPSession(); await c.send('HeapProfiler.enable'); await c.send('HeapProfiler.collectGarbage'); await c.send('HeapProfiler.collectGarbage'); const m = await c.send('Runtime.getHeapUsage'), h = m.usedSize + (m.backingStorageSize || 0); await c.detach();
  return p.evaluate((h) => { const i = GTC3D.ctx().renderer.info, s = T.scene(), st = T.s(); return { region: st.region, geos: i.memory.geometries + (GTC3D.ctx().p.monde && GTC3D.ctx().p.monde.rendus ? GTC3D.ctx().p.monde.rendus() : 0), textures: i.memory.textures, programmes: i.programs.length, objets: s.n, lumieres: s.lum, groupes: s.noms, gpu: Object.assign({}, GPU), voitures: st.rt.cars.length, passants: st.rt.peds.length, tas: +(h / 1048576).toFixed(1) }; }, h);
};
async function voyage(p, id) { const r = await p.evaluate((id) => T.voyage(id), id); assert(r && r.ok, 'voyage ' + id + ' : ' + JSON.stringify(r)); await p.waitForFunction(() => T.fini(), { timeout: 60000 }); }
const photo = async (p, n) => { if (PHOTOS) { fs.mkdirSync(PHOTOS, { recursive: true }); await p.screenshot({ path: path.join(PHOTOS, n + '.png') }); } };
const ppm = (n, d) => { if (PHOTOS) fs.writeFileSync(path.join(PHOTOS, n + '.ppm'), Buffer.concat([Buffer.from('P6 320 180 255\n'), Buffer.from(d.filter((v, i) => i % 4 < 3))])); };
const ecart = (a, b) => { let s = 0, m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); s += d; if (d > 24) m++; } return { moyen: +(s / a.length).toFixed(3), gros: +(m / a.length * 100).toFixed(3) }; };

/* Plusieurs allers-retours : rien en double, rien qui s'accumule, et la même ville au retour. */
async function cycles(br, u) {
  const p = await page(br, u, 'dev=jeu&gfx=moyen'), PTS = [[2210, 1392], [2020, 948], [624, 2320]], ref = [], l = [], la = []; await p.evaluate(() => T.calme()); const midi = async (n) => { for (let i = 0; i < n; i++) { await p.evaluate(() => { T.s().clock = 780; T.s().weather.k = 'soleil'; }); await N.wait(600); } }; await midi(26); // caméra posée, lampadaires éteints, ciel stable (15 s)
  for (const q of PTS) ref.push(await p.evaluate((q) => T.image(q[0], q[1]), q)); const deux = await p.evaluate((q) => T.image(q[0], q[1]), PTS[2]), bruit = ecart(ref[2], deux); await photo(p, 'port-lagune-avant'); const depart = await etat(p);
  for (let i = 0; i < CYCLES; i++) {
    await voyage(p, 'te_train'); la.push(await etat(p)); if (!i) { await N.wait(500); await photo(p, 'port-temoin'); } await voyage(p, 'te_train');
    for (const q of PTS) await p.evaluate((q) => { T.image(q[0], q[1]); }, q); l.push(await etat(p));
  }
  if (process.env.DETAIL) { console.log('départ', JSON.stringify(depart)); l.forEach((e, i) => console.log('ici ' + (i + 1), JSON.stringify(e))); la.forEach((e, i) => console.log('là ' + (i + 1), JSON.stringify(e))); }
  assert.deepStrictEqual(la[0].groupes, ['region-port-temoin'], 'une seule région en mémoire'); assert(la[0].geos < depart.geos && la[0].textures < depart.textures, 'le décor de Port-Lagune est libéré');
  const A = l[1], Z = l[CYCLES - 1]; assert.deepStrictEqual(Z.groupes, ['region-port-lagune']);
  ['geos', 'textures', 'programmes', 'objets', 'lumieres'].forEach((k) => assert(Z[k] <= A[k] + 1, k + ' : ' + l.map((e) => e[k]))); assert(Z.objets <= depart.objets + 2, 'objets de la scène : ' + depart.objets + ' puis ' + Z.objets);
  Object.keys(Z.gpu).forEach((k) => assert(Z.gpu[k] <= A.gpu[k] + 12, 'carte graphique, ' + k + ' : ' + l.map((e) => e.gpu[k]))); assert(Z.tas - A.tas < 6, 'mémoire : ' + l.map((e) => e.tas));
  await midi(8); const d = []; for (let i = 0; i < PTS.length; i++) { const im = await p.evaluate((q) => T.image(q[0], q[1]), PTS[i]), e = ecart(ref[i], im); ppm('point' + i + '-avant', ref[i]); ppm('point' + i + '-apres', im); d.push(e.moyen); assert(e.moyen < 5, 'même image au retour (' + PTS[i] + ') : ' + JSON.stringify(e) + ', bruit ' + JSON.stringify(bruit)); }
  await photo(p, 'port-lagune-apres'); assert.deepStrictEqual(p.erreurs, []);
  return CYCLES + ' allers-retours : ' + [A.geos, Z.geos].join('→') + ' géométries, ' + [A.textures, Z.textures].join('→') + ' textures, ' + [A.programmes, Z.programmes].join('→') + ' programmes, ' + [A.tas, Z.tas].join('→') + ' Mo ; écart d’image ' + d.join(' / ') + ' sur 255 (bruit ' + bruit.moyen + ')';
}
/* Le vrai bouton, au volant : texte, écran de trajet, partie en pause pendant le chargement, voiture gardée, repères et carte. */
async function bouton(br, u) {
  const p = await page(br, u, 'dev=jeu&gfx=bas'); await p.evaluate(() => { T.calme(); const st = T.s(), l = BetonRegions.lien('te_auto', st.region).ici, c = BetonVille.makeCar(st, 'sport', l.x, l.y, 0, null); BetonVille.teleport(st, l.x, l.y); BetonVille.enterCar(st, c); c.x = l.x; c.y = l.y; c.v = 0; });
  await p.waitForFunction(() => /Port-Témoin/.test(document.getElementById('prompt').textContent), { timeout: 8000 }); await photo(p, 'bouton-depart'); await p.keyboard.press('KeyE');
  await p.waitForFunction(() => document.getElementById('trajet').classList.contains('la'), { timeout: 5000 }); await N.wait(150); await photo(p, 'trajet'); const t0 = await p.evaluate(() => T.s().t); await p.waitForFunction(() => GTC3D.charge() == null, { timeout: 60000 }); const t1 = await p.evaluate(() => T.s().t); assert(t1 - t0 < 0.1, 'seul, la partie attend : ' + (t1 - t0));
  await p.waitForFunction(() => T.fini(), { timeout: 20000 }); await N.wait(700); const e = await p.evaluate(() => { const st = T.s(); return { r: st.region, v: st.player.car && st.rt.playerCar.type, n: st.rt.cars.filter((c) => c === st.rt.playerCar).length }; }); assert.deepStrictEqual(e, { r: 'port-temoin', v: 'sport', n: 1 });
  await photo(p, 'port-temoin-voiture'); for (const o of ['carte', 'activites', 'business', 'histoire', 'empire']) { await p.evaluate((o) => T.tel(o), o); await N.wait(250); if (o !== 'empire') await photo(p, 'tel-' + o); }
  const txt = await p.evaluate(() => { T.tel('activites'); return document.getElementById('phone').textContent; }); assert(/Sprint témoin/.test(txt) && !/Radars/.test(txt) && !/Billets dorés/.test(txt), 'activités de la région seulement'); assert.deepStrictEqual(p.erreurs, []); return 'bouton « Partir » au volant, trajet, voiture gardée, téléphone';
}
/* Enregistrer ailleurs puis revenir : même région si elle existe, sinon Port-Lagune sans rien perdre. */
async function sauvegarde(br, u) {
  const p = await page(br, u, 'dev=jeu&gfx=bas'); await voyage(p, 'te_ferry'); await p.evaluate(() => { T.s().money.propre = 4321; BetonUI.session().save(); });
  await p.goto(u + 'gtc/index.html?gfx=bas', { waitUntil: 'load' }); await outils(p); await p.waitForFunction(() => GTC3D.pret, { timeout: 60000 }); await p.click('#btn-continue'); await p.waitForFunction(() => BetonUI.mode() === 'game' && T.fini() && T.s().region === 'port-temoin', { timeout: 60000 });
  let e = await p.evaluate(() => ({ g: T.scene().noms, a: T.s().money.propre })); assert.deepStrictEqual(e.g, ['region-port-temoin'], 'la partie reprend dans sa région'); assert(e.a >= 4321); await p.evaluate(() => BetonUI.session().save());
  await p.goto(u + 'gtc/index.html?gfx=bas', { waitUntil: 'load' }); await p.waitForFunction(() => GTC3D.pret, { timeout: 60000 }); await p.click('#btn-continue'); await p.waitForFunction(() => BetonUI.mode() === 'game' && GTC3D.charge() == null, { timeout: 60000 });
  e = await p.evaluate(() => { const st = BetonUI.state(), v = BetonVille.tileAt(st.player.x, st.player.y); return { r: st.region, a: st.money.propre, sol: v !== BetonVille.WATER && v !== BetonVille.BUILD, m: document.getElementById('toasts').textContent }; }); assert.strictEqual(e.r, 'port-lagune'); assert(e.a >= 4321 && e.sol, JSON.stringify(e)); assert(/absente de cette version/.test(e.m), 'le joueur est prévenu : ' + e.m);
  assert.deepStrictEqual(p.erreurs, []); return 'reprise dans la bonne région ; région absente : retour à Port-Lagune, joueur prévenu';
}
async function telephone(br, u) {
  const p = await page(br, u, 'dev=jeu-touch&gfx=bas', { tel: true }); await p.evaluate(() => T.aller('te_train')); await p.waitForFunction(() => /Partir/.test(document.getElementById('t-enter').textContent), { timeout: 8000 }); await photo(p, 'mobile-depart');
  const b = await p.$('#t-enter'), r = await b.boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.waitForFunction(() => T.s().region === 'port-temoin', { timeout: 8000 }); await N.wait(100); await photo(p, 'mobile-trajet'); await p.waitForFunction(() => T.fini(), { timeout: 60000 }); await N.wait(600); await photo(p, 'mobile-arrivee'); await voyage(p, 'te_tun').catch(() => voyage(p, 'te_train'));
  assert.strictEqual(await p.evaluate(() => T.s().region), 'port-lagune'); assert.deepStrictEqual(p.erreurs, []); return 'téléphone : bouton tactile, aller et retour';
}
/* Vue de dessus : même voyage ; le décor 3D suit quand on y revient. */
async function vue2d(br, u) {
  const p = await page(br, u, 'dev=jeu&gfx=bas'); await p.evaluate(() => GTC3D.reglerVue('2d')); await voyage(p, 'te_train'); await N.wait(400); await photo(p, 'vue2d'); assert.deepStrictEqual((await p.evaluate(() => T.scene())).noms, ['region-port-lagune'], 'en vue de dessus, la 3D attend');
  await p.evaluate(() => GTC3D.reglerVue('3d')); await p.waitForFunction(() => T.scene().noms[0] === 'region-port-temoin' && T.fini(), { timeout: 60000 }); assert.deepStrictEqual(p.erreurs, []); return 'vue de dessus, puis retour en 3D dans la bonne région';
}
/* Deux joueurs, deux navigateurs (relais local au lieu du réseau) : l'invité propose, tout le groupe part, chacun voit la nouvelle région, puis retour. */
async function coop(br, u) {
  const br2 = await N.launch({ second: true }); let h, g; const vers = (p, f, ...a) => p && !p.isClosed() && p.evaluate((f, a) => { if (window.__r) window.__r[f](...a); }, f, a).catch(() => {});
  try {
    h = await page(br, u, 'gfx=bas', { libre: true }); g = await page(br2, u, 'gfx=bas', { libre: true }); for (const p of [h, g]) await p.waitForFunction(() => GTC3D.pret, { timeout: 90000 });
    await h.exposeFunction('__env', (m) => vers(g, 'onMessage', JSON.parse(m))); await g.exposeFunction('__env', (m) => vers(h, 'onMessage', 'c1', JSON.parse(m)));
    await h.evaluate(() => { BetonNet.host = (r) => { window.__r = r; setTimeout(() => r.onReady('ABCD'), 50); const e = (m) => __env(JSON.stringify(m)); return { code: 'ABCD', send: (k, m) => e(m), broadcast: e, close() {}, destroy() {} }; }; });
    await g.evaluate(() => { BetonNet.join = (c, r) => { window.__r = r; setTimeout(() => r.onOpen(), 50); return { send: (m) => __env(JSON.stringify(m)), destroy() {} }; }; });
    const val = (p, o, b) => p.evaluate((o, b) => { document.querySelector('#btn-coop').click(); for (const k in o) document.querySelector(k).value = o[k]; document.querySelector(b).click(); }, o, b);
    await val(h, { '#cp-name': 'Hote' }, '#cp-create'); await h.waitForFunction(() => window.__r && BetonCoopUI.current().code); await vers(h, 'onConnect', 'c1'); await val(g, { '#cp-name': 'Lulu', '#cp-code': 'ABCD' }, '#cp-join'); await h.waitForFunction(() => BetonCoopUI.current().players.length === 2, { timeout: 15000 });
    await h.click('#cp-go'); await g.waitForFunction(() => BetonUI.mode() === 'game' && (BetonUI.state().rt.mates || []).length === 1, { timeout: 20000 });
    const place = (id) => h.evaluate((id) => { T.aller(id); const s = T.s(), l = BetonRegions.lien(id, s.region).ici, o = Object.keys(s.coop.players).find((k) => k !== s.coop.cur), q = s.coop.players[o]; q.s.player.x = l.x + 30; q.s.player.y = l.y; q.s.player.car = null; q.claim = null; }, id);
    const partout = async (r) => { for (const p of [h, g]) await p.waitForFunction((r) => BetonUI.state() && BetonUI.state().region === r && GTC3D.charge() == null && T.scene().noms.join() === 'region-' + r && T.fini(), { timeout: 60000 }, r); };
    for (let i = 0; i < 2; i++) {
      await place('te_train'); await N.wait(700); await h.evaluate(() => { BetonUI.act('voyage', { l: 'te_train' }); }); await partout('port-temoin'); await N.wait(800); if (!i) { await photo(h, 'coop-hote'); await photo(g, 'coop-invite'); }
      const e = await Promise.all([h, g].map((p) => p.evaluate(() => { const s = T.s(), m = s.rt.mates[0]; return { n: s.rt.mates.length, d: Math.round(Math.hypot(m.x - s.player.x, m.y - s.player.y)), jour: s.day }; }))); e.forEach((q) => { assert.strictEqual(q.n, 1, 'un seul coéquipier, pas de double'); assert(q.d < 400, 'le groupe arrive ensemble : ' + q.d); });
      await place('te_train'); await N.wait(700); await h.evaluate(() => { BetonUI.act('voyage', { l: 'te_train' }); }); await partout('port-lagune');
    }
    const a = await g.evaluate(() => [T.s().player.x, T.s().player.y]); await g.keyboard.down('z'); await N.wait(1500); await g.keyboard.up('z'); await h.waitForFunction((a) => Math.hypot(T.s().rt.mates[0].x - a[0], T.s().rt.mates[0].y - a[1]) > 15, { timeout: 10000 }, a);
    assert.deepStrictEqual(h.erreurs.concat(g.erreurs), []); return 'coop à deux : deux allers-retours ensemble, puis déplacements normaux';
  } finally { await br2.close(); }
}
/* La 3D s'arrête en plein chargement (contexte perdu, ou vue de dessus) : jamais d'écran bloqué ; deux appuis sur E : un seul voyage. */
async function coupure(br, u) {
  const p = await page(br, u, 'dev=jeu&gfx=bas'); for (const cas of ['2d', 'perte']) {
    await p.evaluate((cas) => { T.voyage('te_train'); const G = GTC3D, f = () => { if (G.charge() == null) return requestAnimationFrame(f); if (cas === '2d') G.reglerVue('2d'); else { T.x = T.x || G.ctx().renderer.getContext().getExtension('WEBGL_lose_context'); T.x.loseContext(); } T.coupe = cas; }; f(); }, cas);
    await p.waitForFunction((c) => T.coupe === c && !GTC3D.is3D(), { timeout: 20000 }, cas); await p.waitForFunction(() => !document.getElementById('trajet').classList.contains('la'), { timeout: 10000 }); const t = await p.evaluate(() => T.s().t); await p.waitForFunction((t) => T.s().t > t + 0.3, { timeout: 10000 }, t); // la partie continue
    await p.evaluate((cas) => { if (cas === '2d') GTC3D.reglerVue('3d'); else T.x.restoreContext(); }, cas); await p.waitForFunction(() => GTC3D.is3D() && T.fini(), { timeout: 60000 });
  }
  const de = await p.evaluate(() => { T.n = 0; BetonRegions.sur(() => { T.n++; }); T.aller('te_train'); return T.s().region; }); await N.wait(400); await p.keyboard.press('KeyE'); for (let i = 0; i < 5; i++) { await N.wait(120); await p.keyboard.press('KeyE'); } await p.waitForFunction(() => T.fini(), { timeout: 60000 }); await N.wait(300);
  assert.strictEqual(await p.evaluate(() => T.n), 1, 'un seul voyage malgré plusieurs appuis'); assert.notStrictEqual(await p.evaluate(() => T.s().region), de); assert.deepStrictEqual(p.erreurs.filter((e) => !/Context Lost|Context Restored/i.test(e)), []); return '3D coupée pendant le chargement, appuis répétés : rien ne se bloque';
}
(async () => {
  const s = await N.serve(), TOUT = { cycles, bouton, sauvegarde, telephone, vue2d, coop, coupure }, choix = Object.keys(TOUT).filter((k) => process.argv.includes(k)); let ko = 0;
  const file = choix.length ? choix : Object.keys(TOUT), un = async (k) => { const b = await N.launch(); try { console.log('  ok  ' + await TOUT[k](b, s.url)); } catch (e) { ko++; console.log('  ÉCHEC ' + k + ' : ' + (e.stack || e).toString().slice(0, 900)); } await b.close(); };
  await Promise.all([0, 1, 2].map(async () => { while (file.length) await un(file.shift()); })); // trois Chrome à la fois : au-delà, un PC modeste sature et les délais ne veulent plus rien dire
  s.close(); process.exit(ko ? 1 : 0);
})();
