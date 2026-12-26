#!/usr/bin/env node
/* Inventaire de la mémoire graphique de Grand Thune City (voir docs/TECHNIQUE.md) : chaque texture vivante, sa taille, d'où elle vient, quand elle a servi.
 *   node tools/memoire-gtc.js [--gfx bas|moyen|beau] [--tours 3] [--detail] [--mobile] [--site <dossier>]
 * Compte ce que la page demande vraiment à WebGL (création, envoi, destruction) ; « sert » : liée pendant une image récente. */
'use strict';
const path = require('path'), arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, a = (n) => process.argv.includes('--' + n);
const site = arg('site'), N = require('./navigateur.js'), S = site ? require(path.resolve(site, '..', 'tools/navigateur.js')) : N;
const ESSAI = path.join(__dirname, '..', 'tests/aides/region-essai.js');

function espion() { // dans la page, avant tout le reste
  const M = window.MEM = { t: new Map(), rb: new Map(), tampons: new Map(), image: 0, crees: 0, detruites: 0 }, P = WebGL2RenderingContext.prototype, lie = {}, ici = (g, c) => { const k = g.getParameter(c === g.TEXTURE_2D ? g.TEXTURE_BINDING_2D : g.TEXTURE_BINDING_CUBE_MAP); return k && M.t.get(k); };
  M.toiles = []; const cr = Document.prototype.createElement; Document.prototype.createElement = function (n) { const e = cr.apply(this, arguments); if (String(n).toLowerCase() === 'canvas') { const s = new Error().stack.split('\n').slice(2, 5).map((q) => (q.match(/([\w-]+)\.js[^:]*:(\d+)/) || []).slice(1).join(':')).filter(Boolean).join(' < '); M.toiles.push([new WeakRef(e), s]); } return e; };
  M.vivantes = () => M.toiles.map(([w, s]) => { const c = w.deref(); return c && c.width * c.height ? { mo: c.width * c.height * 4 / 1048576, l: c.width, h: c.height, o: s } : null; }).filter(Boolean);
  const OCT = { 5121: 1, 5126: 4, 5131: 2, 5125: 4, 5123: 2, 34042: 4 }, NB = { 6408: 4, 6407: 3, 6403: 1, 33319: 2, 6402: 1, 34041: 1, 6406: 1, 6409: 1, 6410: 2 };
  const poser = (n, f) => { const o = P[n]; P[n] = function () { const r = o.apply(this, arguments); try { f(this, arguments, r); } catch (e) { M.err = String(e); } return r; }; };
  poser('createTexture', (g, x, r) => { M.crees++; M.t.set(r, { niv: {}, l: 0, h: 0, vu: M.image }); }); poser('deleteTexture', (g, x) => { if (M.t.delete(x[0])) M.detruites++; });
  poser('bindTexture', (g, x) => { const t = x[1] && M.t.get(x[1]); if (t) { if (t.vu !== M.image) t.vues = (t.vues || 0) + (M.net ? 1 : 0); t.vu = M.image; } });
  poser('texImage2D', (g, x) => { const t = ici(g, x[0] === g.TEXTURE_2D ? g.TEXTURE_2D : g.TEXTURE_CUBE_MAP); if (!t) return; const long = x.length > 6, s = x[x.length - 1], w = long ? x[3] : s.width || s.videoWidth, h = long ? x[4] : s.height, f = long ? x[6] : x[3], ty = long ? x[7] : x[4]; if (!x[1]) { t.l = w; t.h = h; } t.niv[x[0] + ':' + x[1]] = w * h * (ty === 34042 ? 4 : (OCT[ty] || 1) * (NB[f] || 4)); });
  poser('generateMipmap', (g, x) => { const t = ici(g, x[0]); if (t) t.mip = 1; });
  poser('bindBuffer', (g, x) => { lie[x[0]] = x[1]; }); poser('bufferData', (g, x) => { const b = lie[x[0]]; if (b) M.tampons.set(b, typeof x[1] === 'number' ? x[1] : x[1].byteLength); }); poser('deleteBuffer', (g, x) => M.tampons.delete(x[0]));
  let rb = null; poser('bindRenderbuffer', (g, x) => { rb = x[1]; }); poser('renderbufferStorage', (g, x) => M.rb.set(rb, x[2] * x[3] * 4)); poser('renderbufferStorageMultisample', (g, x) => M.rb.set(rb, x[1] * x[3] * x[4] * 4)); poser('deleteRenderbuffer', (g, x) => M.rb.delete(x[0]));
  M.taille = (t) => { let s = 0; for (const k in t.niv) s += t.niv[k]; return t.mip ? s * 4 / 3 : s; };
  let T; Object.defineProperty(window, 'THREE', { configurable: true, get: () => T, set: (v) => { // origine de chaque texture : fichier et ligne qui l'ont créée
    T = v; queueMicrotask(() => { const suivre = (n) => { const C = T[n]; T[n] = class extends C { constructor(...x) { super(...x); const l = new Error().stack.split('\n').slice(2).filter((s) => /\/gtc\/js\//.test(s) && !/chantier|moteur/.test(s)).slice(0, 3).map((s) => (s.match(/([\w-]+)\.js[^:]*:(\d+)/) || []).slice(1).join(':')), o = l.join(' < ') || 'three'; if (this.isTexture) this.gtcOrigine = o; if (this.texture) { this.texture.gtcOrigine = o + ' (cible)'; } } }; };
    M.noms = () => { const m = new Map(), g = window.GTC3D && GTC3D.ctx(); if (!g) return m; M.vues.forEach((x) => { const p = g.renderer.properties.get(x).__webglTexture; if (p) m.set(p, x); }); return m; };
    M.vues = new Set(); ['CanvasTexture', 'DataTexture', 'DepthTexture', 'WebGLRenderTarget'].forEach(suivre); const E = T.EventDispatcher.prototype.addEventListener; T.EventDispatcher.prototype.addEventListener = function (n, f) { if (n === 'dispose' && this.isTexture) M.vues.add(this); if (n === 'dispose' && this.isWebGLRenderTarget) M.vues.add(this.texture); return E.call(this, n, f); };
    const D = T.EventDispatcher.prototype.removeEventListener; T.EventDispatcher.prototype.removeEventListener = function (n, f) { if (n === 'dispose') M.vues.delete(this.isWebGLRenderTarget ? this.texture : this); return D.call(this, n, f); }; // sinon l'outil retiendrait lui-même les textures détruites
    });
  } });
  addEventListener('webglcontextlost', () => { M.t.clear(); M.rb.clear(); M.tampons.clear(); M.crees = M.detruites = 0; }, true); // la carte graphique a tout oublié
  addEventListener('DOMContentLoaded', () => { const d = BetonRender.draw; BetonRender.draw = function (x, y, o) { M.image++; const c = GTC3D.ctx(); if (M.net && c && GTC3D.pret) c.renderer.state.reset(); return d(x, y, o); }; });
  M.releve = () => {
    const noms = M.noms ? M.noms() : new Map(), c = GTC3D.ctx(), R = c.ressources(c.scene).textures, l = []; let tas = 0;
    M.t.forEach((t, k) => { const x = noms.get(k), im = x && x.image, cv = im && im.getContext ? im.width * im.height * 4 : im && im.data ? im.data.byteLength : 0; tas += cv; l.push({ id: x ? x.id : 0, vues: t.vues || 0, o: x ? x.gtcOrigine || 'three' : '(interne)', l: t.l, h: t.h, mo: M.taille(t) / 1048576, scene: !!x && R.has(x), depuis: M.image - t.vu, vive: !!x }); });
    let tp = 0, rbo = 0; M.tampons.forEach((v) => tp += v); M.rb.forEach((v) => rbo += v); return { l, n: M.t.size, mo: l.reduce((s, t) => s + t.mo, 0), tas: tas / 1048576, tampons: tp / 1048576, cibles: rbo / 1048576, crees: M.crees, detruites: M.detruites, programmes: c.renderer.info.programs.length, err: M.err, three: c.renderer.info.memory.textures };
  };
}
exports.espion = espion;
exports.ouvrir = async (br, url, gfx, tel) => {
  const p = await br.newPage(); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); p.on('console', (m) => { if (/GL_|THREE|GTC3D/.test(m.text()) && !/Context (Lost|Restored)/.test(m.text())) p.erreurs.push(m.text().slice(0, 300)); });
  if (tel) await N.phone(p, { dpr: 2 }); else await p.setViewport({ width: 1280, height: 720 }); await p.evaluateOnNewDocument(espion); await p.goto(url + 'gtc/index.html?dev=jeu&gfx=' + gfx, { waitUntil: 'load' }); await exports.fini(p); await p.addScriptTag({ path: ESSAI });
  await p.evaluate(() => { const st = BetonUI.state(); st.tuto.done = true; st.raidCd = 1e9; if (st.story) st.story.active = null; BetonUI.closeDlg(); }); return p;
};
exports.fini = (p) => p.waitForFunction(() => GTC3D.pret && GTC3D.charge() == null && GTC3D.chantier() == null && !document.getElementById('trajet').classList.contains('la'), { timeout: 40000 });
/* Mémoire privée réelle des processus de Chrome (Mo) : page et carte graphique. */
exports.chrome = async (br) => {
  const c = await br.target().createCDPSession(), { processInfo } = await c.send('SystemInfo.getProcessInfo'); await c.detach(); const o = {};
  for (const q of processInfo) { if (!/renderer|GPU/.test(q.type)) continue; let v = 0; try { v = process.platform === 'win32' ? +require('child_process').execFileSync('powershell', ['-NoProfile', '-Command', '(Get-Process -Id ' + q.id + ').PrivateMemorySize64']).toString() : 0; } catch (e) { /* processus fini */ } o[q.type] = Math.max(o[q.type] || 0, v / 1048576); } return o;
};
exports.menage = async (p) => { const c = await p.createCDPSession(); await c.send('HeapProfiler.enable'); for (let i = 0; i < 3; i++) await c.send('HeapProfiler.collectGarbage'); const h = await c.send('Runtime.getHeapUsage'); await c.detach(); return (h.usedSize + (h.backingStorageSize || 0)) / 1048576; };
exports.releve = async (p) => { await p.evaluate(() => { MEM.net = 1; }); await N.wait(700); return p.evaluate(() => { const r = MEM.releve(); MEM.net = 0; return r; }); };
/* Visite de toute la ville (jour, nuit, pluie, quatre directions) : quelles textures ne servent jamais ? */
exports.visite = async (p, pas) => p.evaluate(async (pas) => {
  const st = BetonUI.state(), V = BetonVille, T = 32, im = () => new Promise((r) => requestAnimationFrame(r)); MEM.net = 1; MEM.t.forEach((t) => { t.vues = 0; }); let n = 0; const pts = [];
  for (let j = 1; j < V.NB; j += pas) for (let i = 1; i < V.NB; i += pas) pts.push([V.nodeXY(i), V.nodeXY(j)]); const I = typeof BetonLarge !== 'undefined' && BetonLarge.PISTE; if (I) for (const d of [[0, 0], [500, -300], [900, 200], [300, 500]]) pts.push([I.x + d[0], I.y + d[1]]);
  for (const [h, m] of [[780, 'soleil'], [60, 'pluie'], [1140, 'orage']]) for (const q of pts) { st.clock = h; st.weather.k = m; st.player.hp = 100; V.teleport(st, q[0], q[1]); GTC3D.camera.init = false; for (let a = 0; a < 4; a++) { GTC3D.camera.yaw = st.player.a = a * Math.PI / 2; await im(); await im(); n += 2; } }
  const r = MEM.releve(); MEM.net = 0; r.images = n; r.points = pts.length; return r;
}, pas || 1);
exports.voyage = async (p) => { const r = await p.evaluate(() => { const l = BetonRegions.lien('te_train', BetonUI.state().region).ici; BetonVille.teleport(BetonUI.state(), l.x, l.y); return BetonUI.act('voyage', { l: 'te_train' }); }); if (!r || !r.ok) throw new Error('voyage refusé'); await N.wait(300); await exports.fini(p); };

if (require.main === module) (async () => {
  const s = await S.serve(), br = await N.launch(), gfx = arg('gfx', 'moyen');
  const suivi = async (n, r) => { ligne(n, r); if (a('chrome')) { const tas = await exports.menage(p0); await N.wait(1200); const c = await exports.chrome(br); console.log(''.padEnd(26) + '     Chrome : page ' + Math.round(c.renderer) + ' Mo, carte graphique ' + Math.round(c.GPU) + ' Mo, JavaScript ' + Math.round(tas) + ' Mo'); } }; let p0;
  const ligne = (n, r) => console.log(n.padEnd(26) + String(r.n).padStart(4) + ' textures ' + r.mo.toFixed(1).padStart(6) + ' Mo | copies en mémoire vive ' + r.tas.toFixed(1).padStart(6) + ' | géométrie ' + r.tampons.toFixed(1).padStart(5) + ' | tampons d’image ' + r.cibles.toFixed(1) + ' | programmes ' + r.programmes + ' | créées ' + r.crees + ', détruites ' + r.detruites + (r.err ? ' ERREUR ' + r.err : ''));
  try {
    const p = p0 = await exports.ouvrir(br, s.url, gfx, a('mobile')); let r = await exports.releve(p); ligne('ville complète', r);
    if (a('detail')) { const g = {}; r.l.forEach((t) => { const k = [t.o, t.l + '×' + t.h, t.scene ? 'scène' : 'HORS scène', t.depuis < 5 ? 'sert' : t.depuis + ' images'].join(' | '); (g[k] = g[k] || [0, 0])[0]++; g[k][1] += t.mo; }); Object.entries(g).sort((x, y) => y[1][1] - x[1][1]).forEach(([k, v]) => console.log('   ' + v[1].toFixed(2).padStart(6) + ' Mo  ×' + v[0] + '  ' + k)); }
    if (a('chrome')) { const tas = await exports.menage(p); await N.wait(1500); const v = await p.evaluate(() => MEM.vivantes()), c = await exports.chrome(br); console.log('Chrome : page ' + Math.round(c.renderer) + ' Mo, carte graphique ' + Math.round(c.GPU) + ' Mo ; JavaScript ' + Math.round(tas) + ' Mo ; ' + v.length + ' toiles vivantes, ' + v.reduce((s, x) => s + x.mo, 0).toFixed(1) + ' Mo'); if (a('detail')) v.sort((x, y) => y.mo - x.mo).slice(0, 45).forEach((x) => console.log('  ' + x.mo.toFixed(2).padStart(6) + ' Mo  ' + x.l + '×' + x.h + '  ' + x.o)); }
    if (a('usage')) { r = await exports.visite(p, 1); console.log('Visite : ' + r.points + ' points, ' + r.images + ' images'); r.l.sort((x, y) => x.vues - y.vues || y.mo - x.mo).slice(0, +arg('lignes', 40)).forEach((t) => console.log('  ' + String(t.vues).padStart(5) + ' images  ' + t.mo.toFixed(2).padStart(6) + ' Mo  ' + t.l + '×' + t.h + '  ' + t.o)); }
    for (let i = 0; i < +arg('tours', 3); i++) { await exports.voyage(p); await suivi('région d’essai ' + (i + 1), await exports.releve(p)); await exports.voyage(p); await suivi('retour ' + (i + 1), r = await exports.releve(p)); }
    if (p.erreurs.length) console.log('ERREURS', p.erreurs.slice(0, 5));
  } finally { await br.close(); s.close(); }
})();
