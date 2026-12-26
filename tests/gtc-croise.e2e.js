#!/usr/bin/env node
/* Grand Thune City : croisements entre vol, usine, garde-robe, photo, dialogues filmés, vue 2D/3D et carte graphique, dans un vrai navigateur.
 * node tests/gtc-croise.e2e.js [nom]   (sans nom : tout, en parallèle) */
'use strict';
const assert = require('assert'), N = require('../tools/navigateur.js');
async function page(br, url) {
  const p = await br.newPage(); await p.setViewport({ width: 1100, height: 620 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|net::ERR|404/.test(m.text())) p.erreurs.push(m.text().slice(0, 500)); });
  await p.goto(url, { waitUntil: 'load', timeout: 90000 }); await p.waitForFunction(() => typeof GTC3D !== 'undefined' && GTC3D.pret && BetonUI.mode() === 'game', { timeout: 60000 });
  await p.evaluate(() => {
    const T = window.T = {}, V = BetonVille, s = () => BetonUI.state(), G = GTC3D; s().tuto.done = true; s().waypoint = null; s().raidCd = 1e9; BetonUI.closeDlg();
    T.s = s; T.mode = () => G.cine.mode(); T.emet = (k, d) => BetonCore.emit(s(), k, d); T.n = (n) => new Promise((r) => { let k = n; (function f() { if (k-- <= 0) r(); else requestAnimationFrame(f); })(); });
    T.vol = (h) => { const st = s(); V.exitCar(st); st.player.para = null; const x = V.nodeXY(5), y = V.nodeXY(5), c = V.makeCar(st, 'libellule', x, y, 0, null, { pret: true }); V.enterCar(st, c); c.x = x; c.y = y; c.h = h; c.v = 200; c.a = 0.4; };
    T.voile = (h) => { T.vol(h); V.exitCar(s()); }; T.haut = () => { const c = s().rt.playerCar; return c ? c.h || 0 : s().player.para ? s().player.para.h : 0; };
    T.cam = () => { const c = G.ctx().camera.position; return { x: c.x, y: c.z, h: c.y }; }; T.pres = () => { const q = V.playerPos(s()), c = T.cam(); return Math.hypot(q.x - c.x, q.y - c.y, T.haut() - c.h); };
    T.vu = (q) => { const e = document.querySelector(q); return !!e && !e.hidden && e.getClientRects().length > 0; };
    /* L'image est-elle vraiment dessinée ? Écart de luminosité sur une petite copie. */
    T.image = () => { let r = 0; const st = s(); G.photographier(st, {}, 200, (src) => { const c = document.createElement('canvas'); c.width = 40; c.height = 24; const g = c.getContext('2d'); g.drawImage(src, 0, 0, 40, 24); const d = g.getImageData(0, 0, 40, 24).data; let a = 255, b = 0; for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; a = Math.min(a, l); b = Math.max(b, l); } r = b - a; }); return r; };
    const gl = G.ctx().renderer.getContext(); T.perte = gl.getExtension('WEBGL_lose_context');
  }); return p;
}
const att = (p, f, ...a) => p.waitForFunction(f, { timeout: 20000 }, ...a), net = (p) => assert.deepStrictEqual(p.erreurs, []);
const OUVRE = { photo: () => BetonSceneUI.ouvrirPhoto(), moment: () => T.emet('storyOk', { id: 'a1m1', n: 'Essai', reward: 900, xp: 50, t: 61 }), dialogue: () => { const m = BetonEmpire.SM.a1m1; T.emet('storyStart', { id: m.id, n: m.n, intro: m.intro, who: m.who }); }, essai: () => BetonSceneUI.ouvrirGarde(false) };
const ouvre = async (p, k) => { await p.evaluate('(' + OUVRE[k] + ')()'); await att(p, (k) => T.mode() === k, k); };
const fermer = (p) => p.evaluate(() => { BetonSceneUI.fermer(true); BetonUI.closeDlg(); });

/* Un plan filmé interrompu par le passage en 2D ou par la perte de la carte graphique rend toujours la caméra. */
async function camera(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu'); const ko = [];
  for (const k of Object.keys(OUVRE)) for (const cas of ['2d', 'perte']) {
    await ouvre(p, k); await N.wait(120);
    await p.evaluate((c) => { if (c === '2d') GTC3D.reglerVue('2d'); else T.perte.loseContext(); }, cas); await att(p, () => !GTC3D.is3D()); await N.wait(150);
    await fermer(p); await p.evaluate((c) => { if (c === '2d') GTC3D.reglerVue('3d'); else T.perte.restoreContext(); }, cas); await att(p, () => GTC3D.is3D() && GTC3D.charge() == null); await N.wait(500);
    const r = await p.evaluate(() => ({ mode: T.mode(), pres: Math.round(T.pres()), filtre: document.querySelector('#city3d').style.filter, cls: document.body.className, avance: BetonUI.state().t })); r.avance = await att(p, (t) => BetonUI.state().t > t, r.avance).then(() => 1, () => 0); // le jeu repart, même sur un PC chargé
    if (r.mode || r.pres > 260 || r.filtre || /en-photo|en-garde|tournage/.test(r.cls) || !(r.avance > 0)) ko.push(k + ' ' + cas + ' ' + JSON.stringify(r)); await fermer(p); await p.evaluate(() => GTC3D.cine.finir(true));
  }
  assert.deepStrictEqual(ko, []); net(p); return 'photo, réussite, dialogue et cabine interrompus par la 2D ou la carte graphique';
}
/* En avion ou sous la voile : les plans filmés visent le joueur là-haut, pas le sol en dessous. */
async function altitude(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu'), ko = [];
  for (const [v, h] of [['vol', 500], ['voile', 400]]) {
    await p.evaluate((v, h) => T[v](h), v, h); await N.wait(700);
    await ouvre(p, 'moment'); await N.wait(150); let r = await p.evaluate(() => [Math.round(T.cam().h), Math.round(T.haut())]); if (Math.abs(r[0] - r[1]) > 120) ko.push(v + ' réussite : caméra ' + r); await fermer(p); await p.evaluate(() => GTC3D.cine.finir(true)); await N.wait(200);
    await p.evaluate((v, h) => T[v](h), v, h); await N.wait(700); await ouvre(p, 'photo'); await N.wait(300); r = await p.evaluate(() => { const o = GTC3D.cine.vus(T.s()), a = GTC3D.cine.acteurs()[0]; return [Math.round(T.cam().h), Math.round(T.haut()), a ? Math.round(a.hs || 0) : null, !!o.vus.moi]; }); if (Math.abs(r[0] - r[1]) > 200 || (v === 'voile' && !r[3]) || r[2] != null) ko.push(v + ' photo : ' + r); await fermer(p); await N.wait(700);
    await p.evaluate((v, h) => T[v](h), v, h); await N.wait(300); await ouvre(p, 'dialogue'); await N.wait(200); r = await p.evaluate(() => { const a = GTC3D.cine.acteurs().find((q) => q.moi); return [a ? Math.round(a.hs || 0) : null, Math.round(T.haut())]; }); if (r[0] != null && Math.abs(r[0] - r[1]) > 30) ko.push(v + ' téléphone : ' + r); await fermer(p); await N.wait(200);
  }
  assert.deepStrictEqual(ko, []); net(p); return 'réussite, photo et appel en vol et sous la voile';
}
/* 2D/3D, qualité et carte graphique perdue : en vol, dans l'usine, puis au retour en ville. */
async function rendu(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu'), ko = []; await p.evaluate(() => { T.s().money.propre = 1e6; if (!T.s().props.pl1) BetonEco.buyProperty(T.s(), 'pl1'); });
  const verif = async (nom, cachee) => { /* cachee : ville à repeindre, derrière l'usine ; elle le sera au retour */ await N.wait(350); const r = await p.evaluate((cachee) => { const c = document.querySelector('#city3d'), R = GTC3D.ctx().renderer, o = R.getPixelRatio(); return { d3: GTC3D.is3D(), dyn: cachee ? 99 : Math.round(T.image()), w: Math.abs(c.width - innerWidth * o) < 3, asp: Math.abs(GTC3D.ctx().camera.aspect - innerWidth / innerHeight) < 0.02 }; }, !!cachee); if (!r.d3 || r.dyn < 25 || !r.w || !r.asp) ko.push(nom + ' ' + JSON.stringify(r)); };
  const tour = async (nom) => { for (const g of ['moyen', 'haut', 'bas']) { await p.evaluate((g) => GTC3D.reglerGfx(g), g); await verif(nom + ' ' + g); } await p.evaluate(() => GTC3D.reglerVue('2d')); await N.wait(300); assert(await p.evaluate(() => !GTC3D.is3D())); await p.evaluate(() => GTC3D.reglerVue('3d')); await verif(nom + ' retour 3D'); await p.evaluate(() => T.perte.loseContext()); await N.wait(400); await p.evaluate(() => T.perte.restoreContext()); await att(p, () => GTC3D.is3D() && GTC3D.charge() == null); await verif(nom + ' carte graphique', nom === 'usine'); };
  await p.evaluate(() => T.vol(500)); await N.wait(400); const h0 = await p.evaluate(() => T.haut()); await tour('vol'); assert(h0 > 300 && await p.evaluate(() => !!T.s().rt.playerCar && T.s().rt.playerCar.h > 100), 'toujours en vol');
  await p.evaluate(() => { const s = T.s(), d = BetonVille.propDef('pl1').door; BetonVille.exitCar(s); s.player.para = null; BetonVille.teleport(s, d.x, d.y); }); await N.wait(300); await p.keyboard.press('e'); await att(p, () => T.vu('#pd-enter')); await p.click('#pd-enter'); await att(p, () => T.vu('#factory')); await N.wait(400); await tour('usine'); assert(await p.evaluate(() => T.vu('#factory') && GTC3D.usine !== null));
  await p.click('#f-back'); await att(p, () => !T.vu('#factory')); await N.wait(300); await att(p, () => GTC3D.charge() == null); await verif('ville'); const r = await p.evaluate(() => T.pres()); assert(r < 260, 'caméra au joueur : ' + r); assert.deepStrictEqual(ko, []); net(p); return 'qualité, 2D/3D et carte graphique en vol, à l’usine et en ville';
}
/* Ce qui se passe pendant qu'on est dans l'usine : K.O., arrestation, réussite, appel, descente. */
async function usine(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu'), ko = []; await p.evaluate(() => { T.s().money.propre = 1e6; if (!T.s().props.pl1) BetonEco.buyProperty(T.s(), 'pl1'); });
  const entre = async () => { await p.evaluate(() => { const s = T.s(), d = BetonVille.propDef('pl1').door; BetonVille.teleport(s, d.x, d.y); }); await N.wait(250); await p.keyboard.press('e'); await att(p, () => T.vu('#pd-enter')); await p.click('#pd-enter'); await att(p, () => T.vu('#factory')); await N.wait(150); };
  await entre(); await ouvre(p, 'dialogue').catch(() => {}); assert(await p.evaluate(() => T.vu('#dlg')), 'appel lisible dans l’usine'); await fermer(p); assert(await p.evaluate(() => T.vu('#factory')), 'l’usine reste ouverte');
  await p.evaluate(OUVRE.moment.toString().replace(/^\(\) => /, '')); await N.wait(300); assert.strictEqual(await p.evaluate(() => T.mode()), ''); 
  for (const [nom, f] of [['K.O.', () => { BetonAction.wasted(T.s()); }], ['arrestation', () => { T.s().wanted.lvl = 1; BetonAction.busted(T.s()); }], ['descente ici même', () => { T.s().raid = { pid: 'pl1', t: 90, spawned: false, name: 'Test' }; }]]) { if (!await p.evaluate(() => T.vu('#factory'))) await entre(); await p.evaluate(f); await N.wait(2300); if (await p.evaluate(() => T.vu('#factory') || document.body.classList.contains('infac') || document.body.classList.contains('salle3d') || !!T.s().rt.inside)) { ko.push(nom + ' : l’usine reste affichée'); await p.evaluate(() => document.querySelector('#f-back').click()); } await p.evaluate(() => { BetonSceneUI.fermer(true); BetonUI.closeDlg(); }); await N.wait(200); }
  await p.evaluate(() => { const s = T.s(); s.raid = null; s.wanted.lvl = 0; s.rt.peds = []; s.player.hp = 100; }); await entre(); /* depuis cette usine, on défend une autre propriété */ await p.evaluate(() => { const s = T.s(); s.props.pl2 = JSON.parse(JSON.stringify(s.props.pl1)); s.raid = { pid: 'pl2', t: 90, spawned: false, name: 'Test' }; const r = BetonUI.act('tdStart'); if (!r.ok) throw new Error(r.why); }); await att(p, () => T.vu('#td')); await N.wait(300); await p.evaluate(() => { const s = T.s(); s.raid = null; T.emet('raidWon', { name: 'Test' }); }); await att(p, () => !T.vu('#td')); await N.wait(400); assert(await p.evaluate(() => T.vu('#factory')), 'retour dans l’usine après la défense'); assert(await p.evaluate(() => T.image()) > 25);
  assert.deepStrictEqual(ko, []); net(p); return 'K.O., arrestation, appel, réussite et défense depuis l’usine';
}
/* Trente allers-retours : ni géométries, ni textures, ni mémoire qui s'accumulent. */
async function memoire(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu'); await p.evaluate(() => { T.s().money.propre = 1e6; if (!T.s().props.pl1) BetonEco.buyProperty(T.s(), 'pl1'); const s = T.s(), d = BetonVille.propDef('pl1').door; BetonVille.teleport(s, d.x, d.y); });
  const tours = (n) => p.evaluate(async (n) => { for (let i = 0; i < n; i++) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', bubbles: true })); await T.n(4); document.dispatchEvent(new KeyboardEvent('keyup', { key: 'e', code: 'KeyE', bubbles: true })); document.querySelector('#pd-enter').click(); await T.n(3); if (!T.vu('#factory')) throw new Error('usine fermée au tour ' + i); document.querySelector('#f-back').click(); await T.n(2); BetonSceneUI.ouvrirGarde(false); await T.n(2); BetonSceneUI.fermer(); await T.n(2); BetonSceneUI.ouvrirPhoto(); await T.n(2); BetonSceneUI.fermer(true); await T.n(2); } }, n);
  const cdp = await p.createCDPSession(), mes = async () => { await cdp.send('HeapProfiler.collectGarbage'); const m = await p.metrics(), s = await p.evaluate(() => { const q = GTC3D.stats(); return [q.geos, q.textures, GTC3D.ctx().renderer.info.programs.length]; }); return { geos: s[0], tex: s[1], prog: s[2], tas: m.JSHeapUsedSize / 1048576, noeuds: m.Nodes, ecoutes: m.JSEventListeners }; };
  await tours(3); const a = await mes(); await tours(30); const b = await mes(), t = Object.keys(a).map((k) => k + ' ' + Math.round(a[k]) + '→' + Math.round(b[k])).join(' · ');
  assert(b.geos - a.geos < 25 && b.tex - a.tex < 10 && b.tas - a.tas < 12 && b.noeuds - a.noeuds < 400 && b.ecoutes - a.ecoutes < 60, t); net(p); return 'trente allers-retours usine, garde-robe, photo : ' + t;
}
/* À deux, la partie continue : un dialogue, un K.O. ou une arrestation pendant la garde-robe et la photo. */
async function adeux(br, u) {
  const p = await page(br, u + 'gtc/index.html?gfx=bas&dev=jeu'); await p.evaluate(() => { const s = BetonUI.session(); s.kind = 'essai'; s.canPause = false; }); const ko = [];
  for (const k of ['essai', 'photo']) for (const cas of ['dialogue', 'ko', 'raid']) {
    await p.evaluate(() => { const m = BetonEmpire.SM.a1m1, q = BetonEmpire.pos(m.at); BetonVille.teleport(T.s(), q.x, q.y); T.s().player.hp = 100; }); await N.wait(200); await ouvre(p, k); await N.wait(100);
    if (cas === 'dialogue') await p.evaluate(() => { T.s().story.done = []; T.s().story.active = null; const r = BetonUI.act('storyStart', { id: 'a1m1' }); if (!r.ok) throw new Error(r.why); }); else if (cas === 'ko') await p.evaluate(() => BetonAction.wasted(T.s())); else await p.evaluate(() => T.emet('raid', { name: 'Test' }));
    await N.wait(500); const r = await p.evaluate(() => ({ mode: T.mode(), dlg: T.vu('#dlg'), st: T.vu('#sous-titres'), garde: document.body.classList.contains('en-garde'), photo: document.body.classList.contains('en-photo') }));
    if ((r.garde && r.mode !== 'essai') || (r.photo && r.mode !== 'photo') || (r.dlg && (r.garde || r.photo))) ko.push(k + '+' + cas + ' ' + JSON.stringify(r)); await p.evaluate(() => { if (T.s().story.active) BetonUI.act('storyAbort'); }); await fermer(p); await N.wait(300); const f = await p.evaluate(() => [T.mode(), Math.round(T.pres()), document.body.className]); if (f[0] || f[1] > 260 || /en-|tournage/.test(f[2])) ko.push(k + '+' + cas + ' après ' + f);
  }
  /* le prénom d'un équipier qui vole ou descend en parachute est à sa hauteur, pas au sol */
  const h = await p.evaluate(async () => { const s = T.s(), q = BetonVille.playerPos(s), pr = GTC3D.projeter, r = {}, k = BetonVille.makeCar(s, 'libellule', q.x + 60, q.y, 0, 'player', { keep: true }); k.h = 420; s.rt.mates = [{ id: 'a', name: 'Ana', col: '#fff', x: q.x - 40, y: q.y, a: 0, carId: 0, inside: '', ph: 390 }, { id: 'b', name: 'Bob', col: '#fff', x: k.x, y: k.y, a: 0, carId: k.id, inside: '' }]; GTC3D.projeter = function (x, y, h, o) { s.rt.mates.forEach((m) => { if (Math.abs(x - m.x) < 1 && Math.abs(y - m.y) < 1) r[m.id] = Math.max(r[m.id] || 0, h); }); return pr(x, y, h, o); }; for (let i = 0; i < 4; i++) { k.h = 420; await T.n(1); } GTC3D.projeter = pr; s.rt.mates = []; k.dead = true; return r; });
  if (!(h.a > 380 && h.b > 380)) ko.push('prénoms au sol : ' + JSON.stringify(h));
  assert.deepStrictEqual(ko, []); net(p); return 'dialogue, K.O. et descente pendant la garde-robe et la photo à plusieurs';
}
/* Vraie interface d'invité, reliée à un hôte complet dans la même page (160 ms de retard) : usine, vol, voile, tenue achetée, fin brutale. */
async function invite(br, u) {
  const p = await br.newPage(); await p.setViewport({ width: 1100, height: 620 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|net::ERR|404/.test(m.text())) p.erreurs.push(m.text().slice(0, 500)); });
  await p.goto(u + 'gtc/index.html?gfx=bas', { waitUntil: 'load', timeout: 90000 }); await p.waitForFunction(() => GTC3D.pret, { timeout: 60000 });
  await p.evaluate(() => {
    const C = BetonCoop, V = BetonVille, W = window.W = { fin: null, coupe: false }, st = W.st = C.newWorld(777, { id: 'hote', name: 'Hote' }); st.raidCd = 1e9; st.money.propre = 1e6; BetonEco.buyProperty(st, 'pl1'); let rap = null; const vers = (f, x) => { const t = JSON.stringify(x); setTimeout(() => { if (!W.coupe) f(JSON.parse(t)); }, 80); };
    W.h = new C.Host(st, { send: (id, x) => vers((m) => rap.onMessage(m), x), broadcast: (x) => rap && vers((m) => rap.onMessage(m), x), close() {} });
    BetonNet.join = (code, r) => { rap = r; W.fin = () => { W.coupe = true; r.onClose(); }; W.h.onConnect('x'); setTimeout(() => r.onOpen(), 50); return { send: (x) => vers((m) => W.h.onMessage('x', m), x), destroy() {}, close() {} }; };
    W.h.start(); W.iv = setInterval(() => { W.h.step(1 / 30, {}, Date.now()); BetonCore.drain(st); }, 33);
    W.moi = () => { const id = Object.keys(st.coop.players).find((k) => k !== 'hote'); return { id, s: st.coop.players[id].s, live: st.coop.players[id].live }; }; W.comme = (f) => { const k = st.coop.cur; C.swapIn(st, W.moi().id); f(st); C.swapIn(st, k); };
    W.vu = (q) => { const e = document.querySelector(q); return !!e && !e.hidden && e.getClientRects().length > 0; }; document.querySelector('#btn-coop').click();
  });
  await p.evaluate(() => { const n = document.querySelector('#cp-name'); n.value = 'Invitee'; document.querySelector('#cp-code').value = 'ABCD'; document.querySelector('#cp-join').click(); }); await att(p, () => BetonUI.mode() === 'game' && BetonUI.session().kind === 'guest'); await N.wait(600); await p.evaluate(() => BetonUI.closeDlg());
  /* usine : elle reste ouverte malgré le retard, puis une descente met tout le monde dehors */
  await p.evaluate(() => W.comme((s) => { const d = BetonVille.propDef('pl1').door; BetonVille.teleport(s, d.x, d.y); })); await N.wait(700); await p.keyboard.press('e'); await att(p, () => W.vu('#pd-enter')); await p.click('#pd-enter'); await N.wait(2200); assert(await p.evaluate(() => W.vu('#factory') && W.moi().live.inside === 'pl1'), 'l’usine reste ouverte chez l’invité');
  await p.evaluate(() => { W.st.raid = { pid: 'pl1', t: 90, spawned: false, name: 'Test' }; W.comme((s) => BetonVille.leaveProperty(s)); }); await N.wait(2600); { const e = await p.evaluate(() => [W.vu('#factory'), W.moi().live.inside, BetonUI.state().rt.inside]); assert(!e[0] && !e[1], 'sorti de l’usine par la descente : ' + JSON.stringify(e)); }; await p.evaluate(() => { W.st.raid = null; W.st.rt.peds = []; W.st.wanted.lvl = 0; });
  /* vol, 2D/3D en vol, saut, puis atterrissage */
  await p.evaluate(() => W.comme((s) => { const x = BetonVille.nodeXY(5), y = x, c = BetonVille.makeCar(s, 'libellule', x, y, 0, null, { pret: true }); s.player.x = x; s.player.y = y; s.player.grace = 60; BetonVille.enterCar(s, c); c.h = 500; c.v = 220; })); await att(p, () => { const c = BetonUI.state().rt.playerCar; return c && c.h > 0; }); const h = () => p.evaluate(() => { const s = BetonUI.state(), c = s.rt.playerCar, l = W.moi().live.playerCar; return [c ? c.h : 0, l ? l.h : 0, s.player.para ? 1 : 0, W.moi().s.player.para ? 1 : 0]; }); await p.keyboard.down('z'); let r = await h(); assert(r[0] > 300 && Math.abs(r[0] - r[1]) < 120, 'altitudes : ' + r);
  await p.evaluate(() => GTC3D.reglerVue('2d')); await N.wait(400); await p.evaluate(() => GTC3D.reglerVue('3d')); await N.wait(500); r = await h(); assert(r[0] > 200 && Math.abs(r[0] - r[1]) < 120, 'altitudes après la 2D : ' + r); await p.keyboard.up('z'); await p.keyboard.press('e'); await N.wait(120); await p.keyboard.press('e'); await att(p, () => BetonUI.state().player.para && W.moi().s.player.para).catch(() => {}); r = await h(); assert(!r[0] && r[2] && r[3], 'sous la voile des deux côtés : ' + r);
  await p.evaluate(() => W.comme((s) => BetonAction.wasted(s))); await N.wait(700); r = await h(); assert(!r[2] && !r[3], 'K.O. sous la voile : ' + r);
  /* tenue achetée puis fin brutale : gardée sur l'appareil */
  await p.evaluate(() => { W.comme((s) => { s.player.hp = 100; const b = BetonScene.boutique(); BetonVille.teleport(s, b.x, b.y); }); W.st.money.propre = 1e5; }); await N.wait(700); await p.evaluate(() => BetonUI.act('vetAchat', { id: 'v-cire' })); await N.wait(2600); assert(await p.evaluate(() => BetonUI.state().garde.a.includes('v-cire')), 'achat reçu'); const cle = await p.evaluate(() => { localStorage.removeItem("beton.coopme.v1"); W.fin(); clearInterval(W.iv); return Object.keys(localStorage).filter((k) => localStorage[k].includes('v-cire')); }); assert(cle.length, 'la tenue achetée est perdue à la coupure'); await att(p, () => BetonUI.mode() === 'title');
  net(p); return 'invité : usine, descente, vol, 2D/3D, voile, K.O., tenue gardée après une coupure';
}
(async () => {
  const s = await N.serve(), un = process.argv[2]; let ko = 0; const L = [camera, altitude, rendu, usine, memoire, adeux, invite].filter((f) => !un || un.split(',').indexOf(f.name) >= 0);
  await Promise.all(L.map(async (f, n) => { await N.wait(n * 700);  const br = await N.launch(), t = Date.now(); try { console.log('  ok  ' + await f(br, s.url) + ' (' + Math.round((Date.now() - t) / 1000) + ' s)'); } catch (e) { ko++; console.log('  ÉCHEC ' + f.name + ' : ' + (e.stack || e)); } await br.close(); }));
  s.close(); process.exit(ko ? 1 : 0);
})();
