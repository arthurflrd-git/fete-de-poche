/* Grand Thune City — moteur 3D : caméra derrière le personnage, qualité automatique, assemblage des parties.
 * Chaque partie vit dans son fichier et s'enregistre dans GTC3D.parties (voir docs/2026-12-25-gtc-3d-design.md).
 * BetonRender garde la même interface : la vue de dessus 2D reste disponible (option, ou appareil sans WebGL).
 */
var GTC3D = (function () {
  'use strict';
  var THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  var base = {}, k; for (k in BetonRender) base[k] = BetonRender[k];
  var V = BetonVille, T = V.T;
  var ORDRE = ['ciel', 'monde', 'mobilier', 'vehicules', 'persos', 'effets', 'reperes'];
  var G = { parties: {}, pret: false, actif: false, voulu: true, erreur: null };
  var THREE, renderer, scene, camera, cv3, cvo, W = 1, H = 1, insts = [], ctx = null, haut = null;
  var OPT = { vue: '3d', gfx: 'auto', sens: 1 };
  try { var o0 = JSON.parse(localStorage.getItem('beton.opts') || '{}'); if (o0.vue) OPT.vue = o0.vue; if (o0.gfx) OPT.gfx = o0.gfx; if (o0.sens) OPT.sens = o0.sens; } catch (e) { /* stockage indisponible */ }
  var qp = /[?&]gfx=(\w+)/.exec(location.search); if (qp) OPT.gfx = qp[1];
  if (/[?&]vue=2d/.test(location.search)) OPT.vue = '2d';

  /* ---------- qualité : 0 bas, 1 moyen, 2 haut ---------- */
  var Q = { niveau: 1, pixel: 1, ombres: true }, mesure = { n: 0, t: 0, calme: 0 };
  function mobile() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  function reglerQualite(niv, pixel) {
    Q.niveau = niv; Q.ombres = niv >= 1; Q.pixel = pixel || [0.75, 1, 1.5][niv];
    if (!renderer) return;
    renderer.shadowMap.enabled = Q.ombres; redim();
    if (scene) scene.traverse(function (o) { if (o.material) [].concat(o.material).forEach(function (m) { m.needsUpdate = true; }); });
    insts.forEach(function (p) { if (p.qualite) p.qualite(Q); });
  }
  function choisirQualite() { var n = { bas: 0, moyen: 1, haut: 2 }[OPT.gfx]; reglerQualite(n == null ? (mobile() ? 1 : 2) : n); mesure = { n: 0, t: 0, calme: 0 }; }
  function surveiller(dt) { // réglage automatique : baisse tant que l'image rame, ne remonte jamais en pleine partie
    if (OPT.gfx !== 'auto' || dt <= 0 || document.hidden) return;
    mesure.n++; mesure.t += dt;
    if (mesure.t < 2.5) return;
    var ips = mesure.n / mesure.t; mesure.n = 0; mesure.t = 0;
    if (ips >= 40 || mesure.calme++ < 1) return; // la première mesure comprend le chargement
    if (Q.pixel > 0.85) reglerQualite(Q.niveau, Math.max(0.8, Q.pixel * 0.75));
    else if (Q.niveau > 0) reglerQualite(Q.niveau - 1, 0.8);
    else if (Q.pixel > 0.55) reglerQualite(0, 0.55);
  }

  /* ---------- relief ---------- */
  var TROTTOIR = 1.6, MER = -7;
  function solY(x, y) {
    var v = V.tileAt(x, y);
    return v === V.ROAD ? 0 : v === V.WATER ? MER : TROTTOIR;
  }
  /* Hauteur affichée d'un bâtiment (les tours sont étirées pour dessiner une vraie ligne de gratte-ciel). */
  function hauteur(b) { return b.landmark ? 760 : b.kind === 'tower' ? b.z * 2.1 : b.kind === 'shop' ? b.z * 1.5 : b.z; }
  function hauteurTuile(x, y) {
    var tx = Math.floor(x / T), ty = Math.floor(y / T);
    return tx < 0 || ty < 0 || tx >= V.W || ty >= V.H ? 0 : haut[ty * V.W + tx];
  }

  /* ---------- caméra ---------- */
  var C = { ex: 0, ey: 0, yaw: -Math.PI / 2, pitch: 0.24, dist: 80, mode: 0, libre: 0, vise: 0, viseOn: false, x: 0, y: 0, h: 20, fov: 62, dClip: 80, init: false, rec: 0 };
  function angD(a, b) { return V.angDiff(a, b); }
  function regarder(dx, dy) { C.yaw += dx * 0.0032 * OPT.sens; C.pitch = Math.max(-0.22, Math.min(1.15, C.pitch + dy * 0.0026 * OPT.sens)); C.libre = 1.6; }
  function changerCamera() { C.mode = (C.mode + 1) % 3; return ['Caméra proche', 'Caméra éloignée', 'Caméra capot'][C.mode]; }
  var tmpV, tmpL;
  /* Recul possible derrière un point avant de toucher un mur. */
  function recul(ox, oy, oh, yaw, pitch, dist) {
    var fx = Math.cos(yaw), fy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    for (var s = 6; s <= dist + 4; s += 5) {
      var bx = ox - fx * cp * s, by = oy - fy * cp * s, bh = oh + sp * s;
      var m = bh > 24 ? 12 : 4; // stores et enseignes dépassent des façades au-dessus des têtes
      if (hauteurTuile(bx, by) + 2 > bh || hauteurTuile(bx - fy * m, by + fx * m) + 2 > bh || hauteurTuile(bx + fy * m, by - fx * m) + 2 > bh) return Math.max(8, s - 7);
    }
    return dist;
  }
  /* Dos au mur : angle le plus proche qui laisse assez de place à la caméra. */
  function degager(x, y, h, yaw, dist) {
    var best = recul(x, y, h, yaw, C.pitch, dist), by = yaw; if (best > dist * 0.62) return yaw;
    for (var i = 1; i <= 10; i++) for (var s = -1; s <= 1; s += 2) {
      var ya = yaw + s * i * 0.28, l = recul(x, y, h, ya, C.pitch, dist);
      if (l > dist * 0.85) return ya; if (l > best + 6) { best = l; by = ya; }
    }
    return by;
  }
  function majCamera(st, dt, demo) {
    var portrait = H > W;
    if (demo) {
      var a = st.demoT * 0.045, r = 1120, cx = V.W * T / 2;
      camera.position.set(cx + Math.cos(a) * r, 330 + Math.sin(a * 2.3) * 70, cx + Math.sin(a) * r);
      camera.lookAt(cx + Math.cos(a + 1.9) * 420, 170, cx + Math.sin(a + 1.9) * 420);
      if (camera.fov !== 55) { camera.fov = portrait ? 72 : 55; camera.updateProjectionMatrix(); }
      C.init = false; ctx.vue.capot = false; return;
    }
    var neuf = !C.init, pc = st.player.car && st.rt.playerCar, px = pc ? pc.x : st.player.x, py = pc ? pc.y : st.player.y;
    var bateau = pc && V.CARS[pc.type].boat, k = Math.min(1, dt * 14);
    if (!C.init || Math.hypot(px - C.x, py - C.y) > 260) { C.x = px; C.y = py; C.yaw = pc ? pc.a : st.player.a; C.h = 0; C.init = true; C.libre = 0; C.pitch = 0.22; }
    C.x += (px - C.x) * (pc ? Math.min(1, dt * 22) : k); C.y += (py - C.y) * (pc ? Math.min(1, dt * 22) : k);
    C.h += ((bateau ? MER : solY(px, py)) - C.h) * Math.min(1, dt * 8);
    C.libre = Math.max(0, C.libre - dt);
    C.vise += ((C.viseOn && !pc ? 1 : 0) - C.vise) * Math.min(1, dt * 10);
    var v = pc ? Math.abs(pc.v) : 0;
    if (C.libre <= 0) { // la caméra revient toute seule derrière
      if (pc) {
        if (v > 14) { var cap = pc.a + (pc.v < -20 ? Math.PI : 0) + Math.max(-0.35, Math.min(0.35, -(pc.vs || 0) / 260)); C.yaw += angD(cap, C.yaw) * Math.min(1, dt * (2 + v / 90)); }
        C.pitch += (0.2 - C.pitch) * Math.min(1, dt * 1.6);
      } else if (st.player.moving > 0.1 && !C.viseOn) {
        var d = angD(st.player.a, C.yaw); C.yaw += Math.sin(d) * Math.min(1, dt * 1.5);
        C.pitch += (0.2 - C.pitch) * Math.min(1, dt * 0.8);
      }
    }
    C.yaw = angD(C.yaw, 0);
    var L = pc ? V.CARS[pc.type].len : 0, capot = pc && C.mode === 2;
    var loin = C.mode === 1 ? 1.45 : 1, dist = (pc ? 66 + L * 1.05 + v * 0.085 : 72 - C.vise * 30) * loin, piv = pc ? 15 + L * 0.13 : 19;
    if (portrait) dist *= 1.12;
    var fov = (portrait ? 74 : 60) + (pc ? Math.min(14, v * 0.032) + (pc.boost > 0 ? 7 : 0) : -C.vise * 12);
    C.fov += (fov - C.fov) * Math.min(1, dt * 5);
    if (Math.abs(camera.fov - C.fov) > 0.05) { camera.fov = C.fov; camera.updateProjectionMatrix(); }
    var fx = Math.cos(C.yaw), fy = Math.sin(C.yaw), cp = Math.cos(C.pitch), sp = Math.sin(C.pitch), sec = G.secousse || 0;
    G.secousse = Math.max(0, sec - dt * 18); if (st.settings && st.settings.shake === false) sec = 0;
    var jx = (Math.random() - 0.5) * sec * 0.35, jy = (Math.random() - 0.5) * sec * 0.35;
    ctx.vue.capot = !!capot;
    if (capot) {
      var ca = Math.cos(pc.a), sa = Math.sin(pc.a), yy = C.libre > 0 ? C.yaw : pc.a;
      camera.position.set(pc.x + ca * L * 0.12 + jx, C.h + (V.CARS[pc.type].moto ? 17 : 14.5) + jy, pc.y + sa * L * 0.12);
      camera.lookAt(camera.position.x + Math.cos(yy) * 100, camera.position.y - 4, camera.position.z + Math.sin(yy) * 100); return;
    }
    var ep = pc ? 0 : 7 + C.vise * 5, ox = C.x - fy * ep, oy = C.y + fx * ep, oh = C.h + piv; // légèrement par-dessus l'épaule
    if (!pc) { // près d'un mur : l'épaule libre, et un point de vue écarté de la façade
      if (hauteurTuile(C.x - fy * 24, C.y + fx * 24) > oh) { ox = C.x + fy * ep; oy = C.y - fx * ep; }
      var ec = V.pushOut(ox, oy, 29); if (neuf) { C.ex = ec.x - C.x; C.ey = ec.y - C.y; }
      C.ex += (ec.x - C.x - C.ex) * Math.min(1, dt * 6); C.ey += (ec.y - C.y - C.ey) * Math.min(1, dt * 6);
      ox = C.x + C.ex; oy = C.y + C.ey;
    }
    if (hauteurTuile(ox, oy) > oh) { ox = C.x; oy = C.y; }
    if (neuf) { C.yaw = degager(ox, oy, oh, C.yaw, dist); fx = Math.cos(C.yaw); fy = Math.sin(C.yaw); }
    else if (C.libre <= 0 && !C.viseOn && !pc && C.dClip < dist * 0.5) C.yaw += angD(degager(ox, oy, oh, C.yaw, dist), C.yaw) * Math.min(1, dt * 2.2);
    var libre = recul(ox, oy, oh, C.yaw, C.pitch, dist);
    C.dClip += (libre - C.dClip) * (libre < C.dClip ? 1 : Math.min(1, dt * 3.5));
    if (neuf) C.dClip = libre;
    var D = C.dClip, sol = C.h + 3, serre = pc ? 0 : Math.max(0, 1 - (D - 8) / 22) * 15; // à l'étroit : par-dessus la tête
    camera.position.set(ox - fx * cp * D + jx, Math.max(sol, oh + sp * D + serre) + jy, oy - fy * cp * D + jx);
    var av = pc ? 34 : 26; // on regarde un peu devant et au-dessus : le personnage est dans le bas de l'image
    camera.lookAt(ox + fx * av, oh + (pc ? 5 : 3) - sp * av * 0.9, oy + fy * av);
  }

  /* ---------- démarrage ---------- */
  function charger() {
    if (window.THREE) return Promise.resolve(window.THREE);
    return new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = THREE_URL; s.onload = function () { ok(window.THREE); }; s.onerror = function () { ko(new Error('three.js indisponible')); };
      document.head.appendChild(s);
    });
  }
  function calque(id) { var c = document.createElement('canvas'); c.id = id; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none'; base.canvas.parentNode.insertBefore(c, base.canvas.nextSibling); return c; }
  function monter(three) {
    THREE = three; tmpV = new THREE.Vector3(); tmpL = new THREE.Vector3();
    cvo = calque('city-ov'); cv3 = calque('city3d');
    renderer = new THREE.WebGLRenderer({ canvas: cv3, antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(60, 1, 2, 9000); scene.add(camera);
    cv3.addEventListener('webglcontextlost', function (e) { e.preventDefault(); G.actif = false; montrer(); });
    cv3.addEventListener('webglcontextrestored', function () { G.actif = OPT.vue === '3d'; montrer(); });
    var c = V.city(); haut = new Float32Array(V.W * V.H);
    c.blds.forEach(function (b) { for (var y = b.y; y < b.y + b.h; y++) for (var x = b.x; x < b.x + b.w; x++) haut[y * V.W + x] = hauteur(b); });
    ctx = {
      THREE: THREE, scene: scene, renderer: renderer, camera: camera, V: V, ville: c, T: T, q: Q, solY: solY, hauteur: hauteur, hauteurTuile: hauteurTuile,
      TROTTOIR: TROTTOIR, MER: MER, env: null, partie: function (n) { return ctx.p[n] || null; }, p: {}, overlay: cvo, cam: C,
      vue: { st: null, dt: 0, t: 0, lum: null, meteo: null, x: 0, y: 0, demo: false, capot: false, W: 1, H: 1 }
    };
    choisirQualite();
    if (!G.parties.ciel) secours();
    ORDRE.forEach(function (n) {
      if (!G.parties[n]) return;
      try { var p = G.parties[n](ctx) || {}; ctx.p[n] = p; insts.push(p); } catch (e) { console.error('GTC3D ' + n + ' : ' + (e.stack || e)); }
    });
    redim(); G.pret = true; G.actif = OPT.vue === '3d'; montrer();
  }
  function secours() {
    var h = new THREE.HemisphereLight(0xbfd8ff, 0x5a5048, 0.9), d = new THREE.DirectionalLight(0xffe0b0, 1.1); d.position.set(0.5, 1, 0.3); scene.add(h, d); scene.background = new THREE.Color(0x7fb0d8);
    var m = new THREE.Mesh(new THREE.PlaneGeometry(V.W * T, V.H * T), new THREE.MeshLambertMaterial({ color: 0x55525f })); m.rotation.x = -Math.PI / 2; m.position.set(V.W * T / 2, -0.5, V.H * T / 2); if (!G.parties.monde) scene.add(m);
  }
  function montrer() { if (!cv3) return; cv3.style.display = cvo.style.display = G.actif ? 'block' : 'none'; document.body.classList.toggle('vue3d', G.actif); }
  function redim() {
    if (!renderer) return;
    W = Math.max(1, window.innerWidth); H = Math.max(1, window.innerHeight);
    var pr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(Math.max(0.5, Math.min(pr, 2) * (Q.pixel >= 1 ? Math.min(1, Q.pixel / Math.min(pr, 1.5)) : Q.pixel / Math.sqrt(pr)))); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    var od = Math.min(2, pr); cvo.width = Math.round(W * od); cvo.height = Math.round(H * od); ctx.vue.W = W; ctx.vue.H = H; ctx.vue.od = od;
  }

  /* ---------- image ---------- */
  function dessiner(st, dt, opts) {
    var v = ctx.vue; opts = opts || {};
    v.st = st; v.dt = dt; v.t = st.t; v.reel = (v.reel || 0) + dt; v.demo = !!opts.demo; v.lum = V.light(st.clock);
    v.meteo = typeof BetonEmpire !== 'undefined' && st.weather ? BetonEmpire.weatherFx(st) : { rain: 0, fog: 0, cloud: 0, grip: 1 };
    v.orage = !!(st.weather && st.weather.k === 'orage');
    majCamera(st, dt, opts.demo);
    if (opts.demo) { v.x = V.W * T / 2; v.y = v.x; } else { v.x = C.x; v.y = C.y; }
    camera.updateMatrixWorld();
    for (var i = 0; i < insts.length; i++) if (insts[i].maj) { try { insts[i].maj(v); } catch (e) { if (!insts[i]._err) { insts[i]._err = 1; console.error('GTC3D maj : ' + (e.stack || e)); } } }
    renderer.render(scene, camera);
    surveiller(dt);
  }
  /* Projette un point du monde (x, y ville, h hauteur) à l'écran. z > 1 : derrière la caméra. */
  function projeter(x, y, h, out) {
    out = out || {}; tmpV.set(x, h || 0, y); tmpL.copy(tmpV).applyMatrix4(camera.matrixWorldInverse); tmpV.project(camera);
    out.x = (tmpV.x * 0.5 + 0.5) * W; out.y = (-tmpV.y * 0.5 + 0.5) * H; out.devant = tmpL.z < -2; out.d = -tmpL.z; return out;
  }
  /* Visée : direction de la caméra, avec une petite aide vers la cible la plus proche du viseur. */
  function viser(st) {
    var px = st.player.x, py = st.player.y, a = C.yaw, best = 0.09, i, p;
    for (i = 0; i < st.rt.peds.length; i++) {
      p = st.rt.peds[i]; if (p.mode === 'ko') continue;
      var d = Math.hypot(p.x - px, p.y - py); if (d > 430 || d < 4) continue;
      var e = Math.abs(angD(Math.atan2(p.y - py, p.x - px), C.yaw)); if (e < best && V.los(px, py, p.x, p.y)) { best = e; a = Math.atan2(p.y - py, p.x - px); }
    }
    return { x: px + Math.cos(a) * 320, y: py + Math.sin(a) * 320, a: a, verrou: best < 0.09 };
  }

  /* ---------- façade BetonRender ---------- */
  function on() { return G.actif && G.pret; }
  BetonRender.init = function (cv) { base.canvas = cv; base.init(cv); if (OPT.vue === '3d') lancer(); };
  var enCours = null;
  function lancer() { return enCours || (enCours = charger().then(monter).catch(function (e) { enCours = null; G.erreur = e; console.warn('3D indisponible, vue de dessus conservée : ' + e.message); })); }
  BetonRender.resize = function () { base.resize(); redim(); };
  BetonRender.draw = function (st, dt, opts) { if (on()) dessiner(st, dt, opts); else base.draw(st, dt, opts); };
  BetonRender.onEvent = function (st, e) { if (!on()) return base.onEvent(st, e); for (var i = 0; i < insts.length; i++) if (insts[i].evenement) { try { insts[i].evenement(st, e); } catch (er) { console.error('GTC3D evenement : ' + er); } } };
  BetonRender.toWorld = function (x, y) {
    if (!on()) return base.toWorld(x, y);
    tmpV.set(x / W * 2 - 1, -(y / H) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    var s = tmpV.y < -0.02 ? Math.min(600, camera.position.y / -tmpV.y) : 600; return { x: camera.position.x + tmpV.x * s, y: camera.position.z + tmpV.z * s };
  };
  BetonRender.toScreen = function (x, y) { return on() ? projeter(x, y, 0) : base.toScreen(x, y); };
  BetonRender.addShake = function (n) { G.secousse = Math.min(14, (G.secousse || 0) + n); base.addShake(n); };
  BetonRender.floatText = function (x, y, txt, col) { var e = ctx && ctx.p.effets; if (on() && e && e.texte) e.texte(x, y, txt, col); else base.floatText(x, y, txt, col); };
  BetonRender.cam = { get init() { return C.init; }, set init(v) { C.init = v; base.cam.init = v; } };

  G.is3D = on; G.camera = C; G.regarder = regarder; G.changerCamera = changerCamera; G.viser = viser; G.projeter = projeter; G.opt = OPT;
  G.reglerVue = function (vue) { OPT.vue = vue; if (vue === '3d' && !G.pret) lancer(); else { G.actif = vue === '3d'; montrer(); } };
  G.reglerGfx = function (g) { OPT.gfx = g; if (renderer) choisirQualite(); };
  G.viseur = function (v) { C.viseOn = !!v; };
  G.ctx = function () { return ctx; };
  G.stats = function () { return renderer ? { appels: renderer.info.render.calls, triangles: renderer.info.render.triangles, geos: renderer.info.memory.geometries, textures: renderer.info.memory.textures, q: Q } : null; };
  return G;
})();
