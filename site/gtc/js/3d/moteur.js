/* Grand Thune City — moteur 3D : caméra derrière le personnage, qualité automatique, assemblage des parties.
 * Chaque partie vit dans son fichier et s'enregistre dans GTC3D.parties (voir docs/2026-12-25-gtc-3d-design.md).
 * BetonRender garde la même interface : la vue de dessus 2D reste disponible (option, ou appareil sans WebGL).
 */
var GTC3D = (function () {
  'use strict';
  var THREE_URL = '../lib/three-r128/three.min.js';
  var base = {}, k; for (k in BetonRender) base[k] = BetonRender[k];
  var V = BetonVille, T = V.T;
  /* Parties communes, créées une seule fois. Le décor d'une région (fiche.parties3d) vient après « ciel » ; il est créé et libéré avec elle. */
  var AVANT = ['ciel'], APRES = ['vehicules', 'interieur', 'persos', 'effets', 'reperes', 'cinema'];
  var G = { parties: {}, pret: false, actif: false, voulu: true, erreur: null };
  var THREE, renderer, scene, camera, cv3, cvo, W = 1, H = 1, insts = [], ctx = null, haut = null;
  var OPT = { vue: '3d', gfx: 'auto', sens: 1 };
  try { var o0 = JSON.parse(localStorage.getItem('beton.opts') || '{}'); if (o0.vue) OPT.vue = o0.vue; if (o0.gfx) OPT.gfx = o0.gfx; if (o0.sens) OPT.sens = o0.sens; } catch (e) { /* stockage indisponible */ }
  var qp = /[?&]gfx=(\w+)/.exec(location.search); if (qp) OPT.gfx = qp[1];
  if (/[?&]vue=2d/.test(location.search)) OPT.vue = '2d';

  /* ---------- qualité : 0 bas, 1 moyen, 2 haut ---------- */
  var Q = { niveau: 1, pixel: 1, ombres: true }, mesure = { l: [], av: 0, repos: 0 };
  function mobile() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  /* Grandes images peintes à demi-taille sur téléphone : quatre fois moins de mémoire graphique. Décidé une seule fois, avant la première peinture ;
   * la qualité « Beau » les garde entières (au lancement suivant). ?textures=legeres ou completes force le choix. */
  function legeres() { var q = /[?&]textures=(\w+)/.exec(location.search); return q ? q[1] === 'legeres' : mobile() && OPT.gfx !== 'haut'; }
  function reglerQualite(niv, pixel) {
    var o = Q.ombres, neuf = !Q.fait; Q.niveau = niv; Q.ombres = niv >= 1; Q.pixel = pixel || [0.75, 1, 1.5][niv]; mesure = { l: [], av: 0, repos: maintenant() + 1200 };
    if (!renderer) return;
    Q.fait = true; redim();
    if (neuf || niv !== Q.vu || o !== Q.ombres) {
      renderer.shadowMap.enabled = Q.ombres;
      insts.forEach(function (p) { if (p.qualite) p.qualite(Q); });
      if (CH && o !== Q.ombres) refaireProgrammes(); // seul cas où les programmes de la carte graphique changent
    }
    Q.vu = niv;
  }
  /* Tous les programmes sont à refaire : la carte les compile en parallèle derrière l'écran de chargement, partie en pause en solo (sinon : plusieurs secondes de page figée). */
  function refaireProgrammes() {
    scene.traverse(function (o) { if (o.material) [].concat(o.material).forEach(function (m) { m.needsUpdate = true; }); });
    CH.oublier(); CH.demanderScene(); if (!G.pret) return; fige = true; etapes = 0; CH.tache('programmes', CH.programmes(), { rang: -1, fin: function () { fige = false; mesure.repos = maintenant() + 1200; } });
  }
  function maintenant() { return window.performance ? performance.now() : Date.now(); }
  function choisirQualite() { var n = { bas: 0, moyen: 1, haut: 2 }[OPT.gfx]; reglerQualite(n == null ? (mobile() ? 1 : 2) : n); mesure.repos = maintenant() + 3000; }
  document.addEventListener('visibilitychange', function () { mesure = { l: [], av: 0, repos: maintenant() + 1500 }; });
  /* Réglage automatique : baisse tant que l'image rame, ne remonte jamais en pleine partie. Temps réel entre deux images, médiane sur 1,5 s : un à-coup isolé
   * ne compte pas ; ni le chargement (3 s), ni un onglet caché, ni la seconde qui suit un changement. */
  var MARCHES = [[2, 1.5], [1, 1], [1, 0.8], [0, 0.8], [0, 0.55]];
  function surveiller() {
    if (OPT.gfx !== 'auto' || document.hidden) return;
    var t = maintenant(), e = t - mesure.av; mesure.av = t;
    if (CH.reste()) mesure.repos = t + 1500; // des travaux sont en cours : la mesure ne serait pas juste
    if (t < mesure.repos || e > 1000 || e <= 0) return;
    mesure.l.push(e); mesure.t = (mesure.t || 0) + e; if (mesure.t < 1500 || mesure.l.length < 8) return;
    var ips = 1000 / mesure.l.sort(function (a, b) { return a - b; })[mesure.l.length >> 1], i = 0; mesure.l = []; mesure.t = 0;
    if (ips >= 42) return;
    while (i < MARCHES.length && (MARCHES[i][0] > Q.niveau || (MARCHES[i][0] === Q.niveau && MARCHES[i][1] >= Q.pixel))) i++;
    if (ips < 20) i++; // très loin du compte : deux marches d'un coup
    i = Math.min(i, MARCHES.length - 1); if (MARCHES[i][0] < Q.niveau || MARCHES[i][1] < Q.pixel) reglerQualite(MARCHES[i][0], MARCHES[i][1]);
  }

  /* ---------- relief ---------- */
  var TROTTOIR = 1.6, MER = -7;
  var LARGE = typeof BetonLarge !== 'undefined' ? BetonLarge : null; // île et tremplins : même sol que la simulation
  function solY(x, y) {
    if (V.region().monde) { var w = V.tileAt(x, y); return w === V.WATER ? MER : w === V.ROAD || w === V.GRASS && !BetonAtlas.zoneDe(x, y) ? 0 : TROTTOIR; } // grand monde : campagne plate
    if (LARGE) return LARGE.sol(x, y);
    var v = V.tileAt(x, y);
    return v === V.ROAD ? 0 : v === V.WATER ? MER : TROTTOIR;
  }
  /* Hauteur affichée d'un bâtiment (les tours sont étirées pour dessiner une vraie ligne de gratte-ciel). */
  function hauteur(b) { return b.landmark ? 760 : b.kind === 'tower' ? b.z * 2.1 : b.kind === 'shop' ? b.z * 1.5 : b.z; }
  function hauteurTuile(x, y) {
    var tx = Math.floor(x / T), ty = Math.floor(y / T);
    return tx < 0 || ty < 0 || tx >= V.W || ty >= V.H ? LARGE ? LARGE.toitT(tx, ty) : 0 : haut[ty * V.W + tx];
  }

  /* ---------- caméra ---------- */
  var C = { ex: 0, ey: 0, yaw: -Math.PI / 2, pitch: 0.24, dist: 80, mode: 0, libre: 0, vise: 0, viseOn: false, x: 0, y: 0, h: 20, fov: 62, dClip: 80, pente: 0, penteV: 0, init: false, rec: 0 };
  function angD(a, b) { return V.angDiff(a, b); }
  function regarder(dx, dy) { C.yaw += dx * 0.0032 * OPT.sens; C.pitch = Math.max(-0.22, Math.min(1.15, C.pitch + dy * 0.0026 * OPT.sens)); C.libre = 1.6; }
  function changerCamera() { C.mode = (C.mode + 1) % 4; return ['Caméra proche', 'Caméra éloignée', 'Caméra capot', 'Vue conducteur'][C.mode]; }
  var tmpV, tmpL;
  /* Vrai si un point (x, y, hauteur h) touche le décor : relief exact fourni par « monde » (toits, stores, enseignes), sinon hauteur des bâtiments. */
  function touche(x, y, h) {
    var r = ctx.relief; if (!r || r.absent && r.absent(x, y)) return hauteurTuile(x, y) + 2 > h;
    var i = Math.floor(x / r.pas), j = Math.floor(y / r.pas); if (i < 0 || j < 0 || i >= r.n || j >= r.n) return LARGE ? Math.max(hauteurTuile(x, y) + 2, solY(x, y) + 2) > h : false;
    i += j * r.n; return h < r.haut[i] + 3 && h > r.bas[i] - 3;
  }
  /* Recul possible derrière un point avant de toucher un mur. */
  function recul(ox, oy, oh, yaw, pitch, dist) {
    var fx = Math.cos(yaw), fy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    for (var s = 6; s <= dist + 4; s += 5) {
      var bx = ox - fx * cp * s, by = oy - fy * cp * s, bh = oh + sp * s, m = 4 + s * 0.06; // marge : la caméra ne rase pas les stores
      if (touche(bx, by, bh) || touche(bx - fy * m, by + fx * m, bh) || touche(bx + fy * m, by - fx * m, bh)) return Math.max(8, s - 7);
    }
    return dist;
  }
  /* Gros véhicules entre le joueur et la caméra : hauteur du modèle (mesurée sur la 3D), 0 = trop bas pour gêner. Le char-crabe déborde de son emprise. */
  var HAUT_VEH = { camion: 30, van: 22.5, swat: 32, yacht: 35 }, HAUT_LOOK = { depanneuse: 33, benne: 30.6, toupie: 31, crabe: 37, fanfare: 37.5, aquarium: 35.5, ambulance: 25 };
  /* Pente de la caméra (hauteur / recul) nécessaire pour voir le joueur par-dessus les gros véhicules placés derrière lui, 0 si rien ne gêne.
   * L'emprise est allongée dans le sens de la marche : la caméra réagit avant l'arrivée du véhicule. Aucune allocation. */
  function penteVehicules(st, pc, ox, oy, oh, yaw, dist) {
    var cars = st.rt.cars, dx = -Math.cos(yaw), dy = -Math.sin(yaw), pente = 0; if (!cars) return 0;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i], top = c === pc ? 0 : HAUT_LOOK[c.look] || HAUT_VEH[c.type]; if (!top) continue;
      var rx = c.x - ox, ry = c.y - oy; if (rx * rx + ry * ry > 22500) continue;
      var K = V.CARS[c.type], ca = Math.cos(c.a), sa = Math.sin(c.a), v = Math.max(-50, Math.min(50, (c.v || 0) * 0.25)), crabe = c.look === 'crabe';
      rx += ca * v; ry += sa * v; if (K.boat) top += MER;
      var l = (crabe ? 45 : K.len / 2 + 3) + Math.abs(v) + 4, w = (crabe ? 26 : K.wid / 2 + 2) + 4; // demi-emprise et marge
      var u = -(rx * ca + ry * sa), n = rx * sa - ry * ca, du = dx * ca + dy * sa, dn = -dx * sa + dy * ca; // pivot et rayon dans le repère du véhicule
      if (Math.abs(du) < 1e-4) du = 1e-4; if (Math.abs(dn) < 1e-4) dn = 1e-4;
      var a = (-l - u) / du, b = (l - u) / du, e = (-w - n) / dn, g = (w - n) / dn, s0 = Math.max(Math.min(a, b), Math.min(e, g)), s1 = Math.min(Math.max(a, b), Math.max(e, g));
      if (s1 < 10 || s0 > s1 || s0 > dist + 3) continue;
      pente = Math.max(pente, (top + 3 - oh) / Math.max(8, s0 + 4));
    }
    return pente;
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
    if (G.prise && G.prise(st, dt, demo)) { ctx.vue.capot = false; ctx.vue.interieur = null; return; } // la mise en scène (partie « cinema ») tient la caméra
    var portrait = H > W;
    if (demo) {
      var a = st.demoT * 0.045, r = 1120, cx = V.W * T / 2;
      camera.position.set(cx + Math.cos(a) * r, 330 + Math.sin(a * 2.3) * 70, cx + Math.sin(a) * r);
      camera.lookAt(cx + Math.cos(a + 1.9) * 420, 170, cx + Math.sin(a + 1.9) * 420);
      if (camera.fov !== 55) { camera.fov = portrait ? 72 : 55; camera.updateProjectionMatrix(); }
      C.init = false; ctx.vue.capot = false; return;
    }
    ctx.vue.interieur = null;
    var neuf = !C.init, pc = st.player.car && st.rt.playerCar, px = pc ? pc.x : st.player.x, py = pc ? pc.y : st.player.y;
    var bateau = pc && V.CARS[pc.type].boat, k = Math.min(1, dt * 14);
    if (!C.init || Math.hypot(px - C.x, py - C.y) > 260) { C.x = px; C.y = py; C.yaw = pc ? pc.a : st.player.a; C.h = 0; C.init = true; C.libre = 0; C.pitch = 0.22; }
    C.x += (px - C.x) * (pc ? Math.min(1, dt * 22) : k); C.y += (py - C.y) * (pc ? Math.min(1, dt * 22) : k);
    var haut3 = pc ? pc.h || 0 : st.player.para ? st.player.para.h : 0, vole = haut3 > 0 && (!pc || V.CARS[pc.type].vol); // altitude : vol, saut, parachute
    var surPont = (pc ? pc.z : st.player.z) || 0; // sur un pont-route, la caméra monte avec le tablier
    C.h += ((bateau ? MER : Math.max(haut3, solY(px, py) + surPont)) - C.h) * Math.min(1, dt * (haut3 > 0 ? 11 : 8)); if (neuf && haut3 > 0) C.h = haut3;
    C.vole = (C.vole || 0) + ((vole ? 1 : 0) - (C.vole || 0)) * Math.min(1, dt * 1.6); ctx.vue.alt = haut3 > 0 ? Math.max(0, haut3 - Math.max(0, solY(px, py))) : 0;
    C.libre = Math.max(0, C.libre - dt);
    C.vise += ((C.viseOn && !pc ? 1 : 0) - C.vise) * Math.min(1, dt * 10);
    var v = pc ? Math.abs(pc.v) : 0;
    if (C.libre <= 0) { // la caméra revient toute seule derrière
      if (pc) {
        C.marche = pc.v < -40 ? (C.marche || 0) + dt : pc.v > 5 ? 0 : C.marche || 0; // une courte marche arrière ne fait pas tourner l'image
        var anticipe = (pc.vol || 0) * 0.2 * Math.min(1, v / 110) * (pc.v < 0 ? -1 : 1); C.virage = (C.virage || 0) + (anticipe - (C.virage || 0)) * Math.min(1, dt * 3);
        if (v > 14) { var cap = pc.a + (C.marche > 2 ? Math.PI : 0) + C.virage + Math.max(-0.22, Math.min(0.22, -(pc.vs || 0) / 340)); C.yaw += angD(cap, C.yaw) * Math.min(1, dt * (2.6 + v / 110)); }
        C.pitch += (0.17 - C.pitch) * Math.min(1, dt * 1.6);
      } else if (st.player.moving > 0.1 && !C.viseOn) {
        var d = angD(st.player.a, C.yaw); C.yaw += Math.sin(d) * Math.min(1, dt * 1.5);
        C.pitch += (0.2 - C.pitch) * Math.min(1, dt * 0.8);
      }
    }
    C.yaw = angD(C.yaw, 0);
    var L = pc ? V.CARS[pc.type].len : 0, capot = pc && C.mode >= 2 && !V.CARS[pc.type].vol;
    var fiche = pc && C.mode === 3 && ctx.p.interieur && ctx.p.vehicules && ctx.p.vehicules.fiche(pc);
    var loin = C.mode === 1 ? 1.45 : pc && C.mode >= 2 ? 0.8 : 1, dist = (pc ? 52 + L * 1.02 + v * 0.07 : 72 - C.vise * 30) * loin, piv = pc ? 13 + L * 0.12 : 19;
    dist += C.vole * (pc ? 34 : 26); piv += C.vole * (pc ? 5 : 16); if (portrait) dist *= 1.12;
    var fov = (pc ? portrait ? 68 : 52 : portrait ? 74 : 60) + (pc ? Math.min(14, v * 0.032) + (pc.boost > 0 && !C.vole ? 7 : 0) : -C.vise * 12);
    C.fov += (fov - C.fov) * Math.min(1, dt * 5);
    if (Math.abs(camera.fov - C.fov) > 0.05) { camera.fov = C.fov; camera.updateProjectionMatrix(); }
    var fx = Math.cos(C.yaw), fy = Math.sin(C.yaw), cp = Math.cos(C.pitch), sp = Math.sin(C.pitch), sec = G.secousse || 0;
    G.secousse = Math.max(0, sec - dt * 18); if (st.settings && st.settings.shake === false) sec = 0;
    var jx = (Math.random() - 0.5) * sec * 0.35, jy = (Math.random() - 0.5) * sec * 0.35;
    ctx.vue.capot = !!capot;
    if (fiche) { // les yeux du conducteur, portés par la voiture ; la souris ou le doigt tournent la tête
      var o = ctx.p.interieur.oeil(fiche), ci = Math.cos(pc.a), si = Math.sin(pc.a), regard = C.libre > 0 ? angD(C.yaw, pc.a) : 0, leve = C.libre > 0 ? C.pitch - 0.2 : 0, dir = pc.a + regard;
      ctx.vue.interieur = { car: pc, fiche: fiche, regard: regard, hauteur: leve, col: null };
      camera.position.set(pc.x + ci * o[0] - si * o[2] + jx, C.h + o[1] + jy, pc.y + si * o[0] + ci * o[2]);
      var rg = ctx.p.interieur.reglage(portrait), ff = rg.fov; if (camera.fov !== ff) { camera.fov = C.fov = ff; camera.updateProjectionMatrix(); }
      var pi = rg.pente - leve; camera.lookAt(camera.position.x + Math.cos(dir) * Math.cos(pi) * 100, camera.position.y + Math.sin(pi) * 100, camera.position.z + Math.sin(dir) * Math.cos(pi) * 100); return;
    }
    if (capot) {
      var ca = Math.cos(pc.a), sa = Math.sin(pc.a), yy = C.libre > 0 ? C.yaw : pc.a;
      camera.position.set(pc.x + ca * L * 0.12 + jx, C.h + (V.CARS[pc.type].moto ? 17 : 14.5) + jy, pc.y + sa * L * 0.12);
      camera.lookAt(camera.position.x + Math.cos(yy) * 100, camera.position.y - 4, camera.position.z + Math.sin(yy) * 100); return;
    }
    var ep = pc ? 0 : 7 + C.vise * 5, ox = C.x - fy * ep, oy = C.y + fx * ep, oh = C.h + piv; // légèrement par-dessus l'épaule
    if (haut3 > 0) { C.ex = ox - C.x; C.ey = oy - C.y; } // en l'air : aucun mur à éviter à hauteur d'homme
    else if (!pc) { // près d'un mur : l'épaule libre, et un point de vue écarté de la façade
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
    // C.pente : ce qu'il faut ajouter à la pente choisie par le joueur pour passer au-dessus d'un gros véhicule
    var nat = sp / cp, pente = Math.max(0, penteVehicules(st, pc, ox, oy, oh, C.yaw, C.dClip * cp) - nat);
    if (neuf) { C.pente = pente; C.penteV = 0; } else { // ressort amorti : départ et arrivée en douceur
      var om = pente > C.pente ? 9 : 5, pas = Math.min(dt, 0.05), ex = Math.exp(-om * pas), ec2 = C.pente - pente, tp = (C.penteV + om * ec2) * pas;
      C.penteV = (C.penteV - om * tp) * ex; C.pente = Math.max(0, pente + (ec2 + tp) * ex);
    }
    var plonge = Math.min(1, C.pente / 0.8), D = C.dClip + Math.min(0, 44 / (nat + C.pente + 0.01) / cp - C.dClip) * (C.pente > 0 ? Math.min(1, C.pente / 0.3) : 0);
    var sol = C.h + 3, serre = pc ? 0 : Math.max(0, 1 - (D - 8) / 22) * 15; // à l'étroit : par-dessus la tête
    serre = Math.max(serre, C.pente * cp * D);
    while (serre > 0.5 && touche(ox - fx * cp * D, oy - fy * cp * D, Math.max(sol, oh + sp * D + serre))) serre -= 3; // sous un store ou un balcon : on reste dessous
    camera.position.set(ox - fx * cp * D + jx, Math.max(sol, oh + sp * D + serre) + jy, oy - fy * cp * D + jx);
    if (LARGE) camera.position.y = Math.max(camera.position.y, solY(camera.position.x, camera.position.z) + 6);
    var av = (pc ? 34 : 26) * (1 - plonge * 0.8); // on regarde un peu devant et au-dessus : le personnage est dans le bas de l'image
    camera.lookAt(ox + fx * av, oh + (pc ? 5 : 3) - sp * av * 0.9 - plonge * 6, oy + fy * av);
    C.penche = (C.penche || 0) + ((vole && pc ? (pc.vol || 0) * 0.16 : 0) - (C.penche || 0)) * Math.min(1, dt * 3); if (Math.abs(C.penche) > 0.002) camera.rotateZ(-C.penche); // la caméra accompagne le virage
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
  /* Shaders de three r128 allégés, avant toute compilation (mesuré sur GT 710 : ombres et reflets prenaient la moitié de l'image).
   * Ombres douces : même flou en 4 comparaisons faites par la carte (texture de profondeur « gtcOmbre », préparée par « ciel ») au lieu de
   * 16 lectures ; sans WebGL 2, 6 lectures en pleine lumière ou en pleine ombre et 16 sur les bords. Rien pour une face dos au soleil.
   * Ambiance du ciel : harmoniques (LightProbe remplie par « ciel ») au lieu de 8 lectures ; reflets lus seulement sur les matières lisses.
   * Lampe des explosions : ignorée tant qu'elle est éteinte. Si three change, les morceaux absents restent d'origine. */
  function alleger() {
    var K = THREE.ShaderChunk; if (K._gtc) return; K._gtc = true;
    function r(nom, a, b) { var s = K[nom].replace(a, b); if (s === K[nom]) console.warn('GTC3D : shader ' + nom + ' inchangé'); K[nom] = s; }
    var LOD = '#if __VERSION__ >= 300\n#define lireNet( t, u ) textureLod( t, u, 0.0 )\n#else\n#define lireNet( t, u ) texture2D( t, u )\n#endif\n';
    ctx.ombreGL2 = renderer.capabilities.isWebGL2; // « ciel » remplit la valeur ; clone() rend le même objet : tous les matériaux la partagent
    var prof = ctx.texOmbre = new THREE.DepthTexture(16, 16, THREE.UnsignedIntType); prof.minFilter = prof.magFilter = THREE.LinearFilter; prof.clone = function () { return this; };
    /* Étalonnage réaliste (voir « norme ») : x = dosage 0-1, réglé par « monde ». Partagé par tous les matériaux ; à 0, image inchangée. */
    var gr = ctx.grade = new THREE.Vector4(0, 0, 0, 0); gr.clone = function () { return this; };
    ['lambert', 'standard', 'physical', 'phong', 'toon', 'basic', 'sprite'].forEach(function (n) { THREE.ShaderLib[n].uniforms.gtcGrade = { value: gr }; });
    r('tonemapping_pars_fragment', 'uniform float toneMappingExposure;', 'uniform float toneMappingExposure; uniform vec4 gtcGrade;');
    r('tonemapping_pars_fragment', /return saturate\( color \);(\s*\}\s*vec3 CustomToneMapping)/, [
      /* Partout : noirs et blancs francs (courbe douce en gamma), couleurs criardes retenues, roses et violets surtout. */
      'color = saturate( color ); float lu = dot( color, vec3( 0.27, 0.62, 0.11 ) ), sa = max( color.r, max( color.g, color.b ) ) - min( color.r, min( color.g, color.b ) );',
      'color = mix( color, vec3( lu ), clamp( 0.14 * sa + 0.7 * max( 0.0, min( color.r, color.b ) - color.g ), 0.0, 0.4 ) );',
      'vec3 co = sqrt( color ); co = mix( co, co * co * ( 3.0 - 2.0 * co ), 0.16 ); color = co * co; lu = dot( color, vec3( 0.27, 0.62, 0.11 ) ); sa = max( color.r, max( color.g, color.b ) ) - min( color.r, min( color.g, color.b ) );',
      'vec3 gc = mix( color, vec3( lu ), 0.16 + 0.34 * sa + 0.24 * smoothstep( 0.22, 0.02, lu ) ); gc *= mix( vec3( 1.02, 1.0, 0.95 ), vec3( 1.05, 1.0, 0.91 ), smoothstep( 0.02, 0.5, lu ) ); gc *= 1.02 + 0.12 * smoothstep( 0.0, 0.3, lu );',
      'return saturate( mix( color, gc, gtcGrade.x ) );$1'].join('\n'));
    if (ctx.ombreGL2) ['lambert', 'standard', 'physical', 'phong', 'toon'].forEach(function (n) { THREE.ShaderLib[n].uniforms.gtcOmbre = { value: prof }; });
    r('shadowmap_pars_fragment', '#ifdef USE_SHADOWMAP', LOD + '#ifdef USE_SHADOWMAP\n#if __VERSION__ >= 300 && NUM_DIR_LIGHT_SHADOWS > 0\nuniform highp sampler2DShadow gtcOmbre;\n#endif');
    r('shadowmap_pars_fragment', 'unpackRGBAToDepth( texture2D( depths, uv ) )', 'unpackRGBAToDepth( lireNet( depths, uv ) )');
    r('shadowmap_pars_fragment', /(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_VSM \))/, [
      '$1', 'vec2 pas = vec2( 1.0 ) / shadowMapSize, uv = shadowCoord.xy, f = fract( uv * shadowMapSize + 0.5 ); uv -= f * pas; float z = shadowCoord.z;',
      '#if __VERSION__ >= 300 && NUM_DIR_LIGHT_SHADOWS > 0', 'vec2 p0 = 2.0 - f, p1 = 1.0 + f, u0 = uv + ( 1.0 / p0 - 1.0 ) * pas, u1 = uv + ( f / p1 + 1.0 ) * pas;',
      'shadow = ( p0.y * ( p0.x * textureLod( gtcOmbre, vec3( u0, z ), 0.0 ) + p1.x * textureLod( gtcOmbre, vec3( u1.x, u0.y, z ), 0.0 ) ) + p1.y * ( p0.x * textureLod( gtcOmbre, vec3( u0.x, u1.y, z ), 0.0 ) + p1.x * textureLod( gtcOmbre, vec3( u1, z ), 0.0 ) ) ) / 9.0;', '#else',
      '#define OMB( x, y ) texture2DCompare( shadowMap, uv + vec2( x, y ) * pas, z )',
      'float a = OMB( -1.0, -1.0 ), b = OMB( 2.0, -1.0 ), c = OMB( -1.0, 2.0 ), d = OMB( 2.0, 2.0 ), e = OMB( 0.0, 0.0 ), g = OMB( 1.0, 1.0 ), som = a + b + c + d + e + g;',
      'if ( som < 0.5 ) shadow = 0.0; else if ( som < 5.5 ) shadow = ( e + g + OMB( 1.0, 0.0 ) + OMB( 0.0, 1.0 ) + mix( OMB( -1.0, 0.0 ), OMB( 2.0, 0.0 ), f.x ) + mix( OMB( -1.0, 1.0 ), OMB( 2.0, 1.0 ), f.x )',
      '+ mix( OMB( 0.0, -1.0 ), OMB( 0.0, 2.0 ), f.y ) + mix( OMB( 1.0, -1.0 ), OMB( 1.0, 2.0 ), f.y ) + mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y ) ) / 9.0;', '#endif', '$2'].join('\n'));
    r('lights_fragment_begin', /(getPointDirectLightIrradiance\([^;]*;[\s\S]*?)(RE_Direct\([^;]*;)/, '$1if ( directLight.visible ) { $2 }');
    r('lights_fragment_begin', 'bvec2( directLight.visible, receiveShadow ) ) ? getShadow( directionalShadowMap', 'bvec2( dot( geometry.normal, directLight.direction ) > 0.0, receiveShadow ) ) ? getShadow( directionalShadowMap');
    r('lights_fragment_begin', 'irradiance += getLightProbeIrradiance( lightProbe, geometry );', '');
    r('lights_lambert_vertex', 'vIndirectFront += getLightProbeIrradiance( lightProbe, geometry );', ''); r('lights_lambert_vertex', 'vIndirectBack += getLightProbeIrradiance( lightProbe, backGeometry );', '');
    r('cube_uv_reflection_fragment', '#ifdef ENVMAP_TYPE_CUBE_UV', LOD.replace(/lireNet/g, 'lireEnv') + '#ifdef ENVMAP_TYPE_CUBE_UV'); r('cube_uv_reflection_fragment', /texture2D\( envMap, uv \)/g, 'lireEnv( envMap, uv )');
    r('lights_fragment_maps', /iblIrradiance \+= getLightProbeIndirectIrradiance\([^;]*;/, 'iblIrradiance += max( vec3( 0.0 ), getLightProbeIrradiance( lightProbe, geometry ) ) * envMapIntensity;');
    r('lights_fragment_maps', /radiance \+= (getLightProbeIndirectRadiance\( [^;]*material\.specularRoughness[^;]*\));/, [
      '#ifdef ENVMAP_TYPE_CUBE_UV', 'float lisse = smoothstep( 0.86, 0.76, material.specularRoughness ); vec3 refl = iblIrradiance * RECIPROCAL_PI; if ( lisse > 0.0 ) refl = mix( refl, $1, lisse ); radiance += refl;', '#else', 'radiance += $1;', '#endif'].join('\n'));
  }
  function monter(three) {
    THREE = three; tmpV = new THREE.Vector3(); tmpL = new THREE.Vector3();
    cvo = calque('city-ov'); cv3 = calque('city3d');
    renderer = new THREE.WebGLRenderer({ canvas: cv3, antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(60, 1, 2, 9000); scene.add(camera);
    cv3.addEventListener('webglcontextlost', function (e) { e.preventDefault(); G.actif = false; montrer(); });
    cv3.addEventListener('webglcontextrestored', function () { CH.reprendre(); if (copies) { posee = null; copies = 0; } G.actif = G.pret && OPT.vue === '3d'; montrer(); });
    ctx = {
      THREE: THREE, scene: scene, renderer: renderer, camera: camera, V: V, ville: null, T: T, q: Q, leger: legeres(), solY: solY, hauteur: hauteur, hauteurTuile: hauteurTuile,
      TROTTOIR: TROTTOIR, MER: MER, env: null, partie: function (n) { return ctx.p[n] || null; }, p: {}, liberer: liberer, ressources: ressources, classer: classer, foyer: foyer, flux: null, chantier: null, overlay: cvo, cam: C,
      vue: { st: null, dt: 0, t: 0, lum: null, meteo: null, x: 0, y: 0, demo: false, capot: false, W: 1, H: 1 }
    };
    alleger(); CH = ctx.chantier = G.creerChantier(ctx, renderer, scene, camera); choisirQualite(); redim();
    CH.tache('démarrage', demarrer(), { fin: function () { mesure.repos = maintenant() + 3000; G.pret = true; G.actif = OPT.vue === '3d'; C.init = false; montrer(); } });
  }
  /* ---------- construction par étapes (voir chantier.js) : une partie est une fonction, ou un générateur qui rend souvent la main ---------- */
  var CH = null, fige = false, vu = null, titre = false, etapes = 0; // vu : partie affichée ; titre : écran titre, qui filme d'autres quartiers
  /* Point autour duquel construire d'abord : le joueur, ou le sujet filmé sur l'écran titre. Un plan filmé en partie se passe toujours près du joueur. */
  function foyer() { var s = titre && G.sujet; return s ? { x: s.x, y: s.y } : vu && V.region().id === (vu.region || BetonRegions.DEFAUT) ? vu.player.car && vu.rt.playerCar || vu.player : V.city().spawn; }
  function* demarrer() {
    if (!G.parties.ciel) secours(); plan(); yield;
    for (var i = 0; i < AVANT.length; i++) yield* partie(AVANT[i]);
    yield* decor();
    while (V.region().id !== posee) { yield* refaire(); } // la partie reprise est dans une autre région : on ne garde rien de la première
    for (i = 0; i < APRES.length; i++) yield* partie(APRES[i]);
    yield* achever();
  }
  function* decor() { var l = V.region().parties3d; for (var i = 0; i < l.length; i++) yield* partie(l[i], true); }
  function* achever() { CH.sous = 'finition'; ranger(); CH.demanderScene(); yield* CH.programmes(); yield* CH.textures(scene, ressources); while (insts.some(function (p) { return p.manque && p.manque(ctx.flux.proche); })) yield CH.ATTENTE; }
  /* locale : tout ce que la partie ajoute va dans le groupe de la région. « yield { partie: … } » : déjà utilisable, la suite se fait en jouant. */
  function* partie(n, locale) {
    var g, q, r; if (!G.parties[n]) return;
    function pas(f) { etapes++; CH.sous = n; if (!locale) return f(); ctx.scene = racine; try { return f(); } finally { ctx.scene = scene; } }
    try {
      r = pas(function () { return G.parties[n](ctx); });
      if (r && typeof r.next === 'function') for (g = r; ;) {
        if (locale && V.region().id !== posee) { r = null; break; } // région quittée en plein travail
        q = pas(function () { return g.next(); }); if (q.done) { r = q.value; break; }
        if (q.value && q.value.partie) { r = q.value.partie; CH.tache(n, suite(n, g, pas, locale), { rang: 4, groupe: locale ? 'region' : '' }); break; }
        yield q.value;
      }
      ctx.p[n] = r || {};
    } catch (e) { console.error('GTC3D ' + n + ' : ' + (e.stack || e)); }
    finally { if (g && !r) g.return(); }
    if (locale) classer(racine); ranger(); CH.sous = n + ' (programmes)'; CH.demanderScene(); yield;
  }
  function* suite(n, g, pas, locale) {
    var q; try { while (!(q = pas(function () { return g.next(); })).done) { yield q.value; if (locale && V.region().id !== posee) return; } } finally { g.return(); }
    if (q.value && q.value !== ctx.p[n]) { ctx.p[n] = q.value; if (locale) classer(racine); ranger(); } // la partie provisoire laisse la place
    CH.demanderScene(); yield* CH.programmes(); yield* CH.textures(scene, ressources);
  }
  function ranger() { insts = AVANT.concat(V.region().parties3d, APRES).map(function (n) { return ctx.p[n]; }).filter(Boolean); }

  /* ---------- régions : une seule en mémoire, dans son propre groupe ---------- */
  var posee = null, racine = null, change = null; // posee : région affichée ; racine : son groupe ; change : passage en cours
  /* Distances de chargement : proche = prêt avant de jouer ; charge = construit en jouant ; libere = rendu. Une petite ville reste entière ; une grande met ses distances dans sa fiche (flux). */
  var FLUX = { proche: 500, charge: Infinity, libere: Infinity };
  function plan() { // plan et hauteurs de la région en cours
    var c = ctx.ville = V.city(); posee = V.region().id; haut = new Float32Array(V.W * V.H); ctx.flux = G.flux || V.region().flux || FLUX; racine = new THREE.Group(); racine.name = 'region-' + posee; scene.add(racine);
    c.blds.forEach(function (b) { for (var y = b.y; y < b.y + b.h; y++) for (var x = b.x; x < b.x + b.w; x++) haut[y * V.W + x] = hauteur(b); });
  }
  /* À rang égal, three.js dessine d'abord le plus ancien : un décor recréé passerait sur les ombres et les repères. Un rien plus tôt suffit. */
  function classer(o) { o.traverse(function (m) { if (m.renderOrder >= 2 && !m.userData.rang) { m.userData.rang = 1; m.renderOrder -= 0.001; } }); }
  /* Tous les travaux finis : le décor rend ce qui ne servait qu'à le fabriquer (copies : images rendues, à repeindre si la carte graphique redémarre). */
  var copies = 0, travaux = true; // travaux : des travaux ont eu lieu depuis la dernière fois, même s'ils ont tenu dans une seule image
  function repos() { if (CH.reste()) { travaux = true; return; } if (!travaux || !racine) return; travaux = false; copies += CH.rendreCopies(racine, ressources); insts.forEach(function (p) { if (p.repos) p.repos(); }); }
  function vider() {
    copies = 0; travaux = true;
    Object.keys(ctx.p).forEach(function (n) { if (AVANT.indexOf(n) >= 0 || APRES.indexOf(n) >= 0) return; var p = ctx.p[n]; if (p.liberer) p.liberer(); delete ctx.p[n]; });
    if (racine) liberer(racine); racine = null; ctx.relief = null; ctx.ville = null; ctx.grade.x = 0; ranger();
  }
  /* Travaille un temps limité par image, pour que l'écran de trajet reste vivant : libérer, chaque partie du décor, puis les parties communes se recalent. */
  function changer(st) {
    var id = st.region || BetonRegions.DEFAUT; if (!change && id === posee) return false; V.suivre(st);
    if (!change || change.id !== id) { // première image : rien de lourd, l'écran de trajet doit d'abord apparaître
      CH.annuler('region'); change = { id: id }; etapes = 0; CH.tache('région', passage(), { groupe: 'region', fin: function () { change = null; mesure = { l: [], av: 0, repos: maintenant() + 3000 }; } }); return true;
    }
    CH.avancer(22); return true;
  }
  function* passage() {
    yield; yield* refaire(); C.init = false; yield* achever();
  }
  function* refaire() { // un programme en pleine compilation ne se supprime pas proprement : on le laisse finir
    yield* CH.programmes(); vider(); CH.oublier(); yield; plan(); yield; yield* decor(); ranger();
    for (var i = 0; i < insts.length; i++) if (insts[i].region) { try { insts[i].region(); } catch (er) { console.error('GTC3D region : ' + (er.stack || er)); } yield; }
  }
  /* Temps donné aux travaux pendant un chargement : autant que le reste de l'image. Un appareil lent ne passe donc pas son temps à redessiner l'attente. */
  var finTravail = 0; function partTravaux(mini, maxi) { var t = maintenant(), d = Math.min(maxi, Math.max(mini, t - finTravail)); setTimeout(function () { finTravail = maintenant(); }, 0); return d; }
  var retard = false, enPlan = false; // enPlan : la partie a commencé en vue de dessus (téléchargement lent) ; la 3D se prépare sans l'interrompre
  /* Avancement (0 à 1) d'un chargement qui empêche encore de jouer, sinon null : démarrage, autre région, ou quartier du joueur pas encore construit. */
  function perdue() { return !renderer || renderer.getContext().isContextLost(); }
  G.charge = function () { if (OPT.vue !== '3d' || perdue() || enPlan && !G.pret) return null; return !G.pret || change || retard || fige ? Math.min(0.97, 1 - Math.exp(-etapes / (V.region().etapes || 110))) : null; };
  /* Travaux de fond encore en cours (0 à 1), ou null : la ville est complète. */
  G.chantier = function () { return CH && G.pret && !change && !CH.reste() ? null : CH ? CH.part() : 0; };
  G.journal = function () { return CH ? CH.journal : []; };
  function enRetard() { for (var i = 0; i < insts.length; i++) if (insts[i].manque && insts[i].manque(260)) { if (insts[i].secteurs) insts[i].secteurs.lancer(); return true; } return false; } // attendre suppose que les travaux tournent : on les relance au besoin

  /* Libère un objet et tout ce qu'il contient : géométries, matières, textures, sauf ce que le reste de la scène utilise encore. */
  function liberer(o) {
    if (o.parent) o.parent.remove(o); var a = ressources(o), b = ressources(scene); b.textures.add(ctx.env).add(ctx.texOmbre);
    a.instances.forEach(function (m) { m.dispose(); }); a.textures.forEach(function (x) { if (!b.textures.has(x)) x.dispose(); });
    a.matieres.forEach(function (x) { if (!b.matieres.has(x)) x.dispose(); }); a.geometries.forEach(function (x) { if (!b.geometries.has(x)) x.dispose(); });
  }
  function ressources(o) {
    var R = { geometries: new Set(), matieres: new Set(), textures: new Set(), instances: [] };
    function lire(u) { for (var k in u) if (u[k] && u[k].value && u[k].value.isTexture) R.textures.add(u[k].value); }
    function matiere(m) { // textures posées sur la matière, dans ses uniformes, ou ajoutées à la compilation (onBeforeCompile)
      if (R.matieres.has(m)) return; R.matieres.add(m); for (var k in m) if (m[k] && m[k].isTexture) R.textures.add(m[k]); lire(m.uniforms); lire(renderer.properties.get(m).uniforms);
    }
    o.traverse(function (m) { if (m.geometry) R.geometries.add(m.geometry); if (m.isInstancedMesh) R.instances.push(m); [].concat(m.material || [], m.customDepthMaterial || [], m.customDistanceMaterial || []).forEach(matiere); }); return R;
  }
  function secours() {
    var h = new THREE.HemisphereLight(0xbfd8ff, 0x5a5048, 0.9), d = new THREE.DirectionalLight(0xffe0b0, 1.1); d.position.set(0.5, 1, 0.3); scene.add(h, d); scene.background = new THREE.Color(0x7fb0d8);
    var m = new THREE.Mesh(new THREE.PlaneGeometry(V.W * T, V.H * T), new THREE.MeshLambertMaterial({ color: 0x55525f })); m.rotation.x = -Math.PI / 2; m.position.set(V.W * T / 2, -0.5, V.H * T / 2); if (!G.parties.monde) scene.add(m);
  }
  function montrer() { if (!cv3) return; if (!G.actif && G.cine && G.cine.mode()) G.cine.finir(true); // plan filmé interrompu : la caméra revient au joueur
    cv3.style.display = cvo.style.display = G.actif ? 'block' : 'none'; document.body.classList.toggle('vue3d', G.actif); }
  function redim() {
    if (!renderer) return;
    W = Math.max(1, window.innerWidth); H = Math.max(1, window.innerHeight);
    var pr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(Math.max(0.5, Math.min(pr, 2) * (Q.pixel >= 1 ? Math.min(1, Q.pixel / Math.min(pr, 1.5)) : Q.pixel / Math.sqrt(pr)))); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    var od = Math.min(2, pr); cvo.width = Math.round(W * od); cvo.height = Math.round(H * od); ctx.vue.W = W; ctx.vue.H = H; ctx.vue.od = od;
  }

  /* ---------- image ---------- */
  var SEREIN = { rain: 0, fog: 0, cloud: 0.2, grip: 1 };
  function dessiner(st, dt, opts) {
    /* G.sujet, posé par « cinema » : point filmé {x, y}, heure imposée (cabine d'essayage), rue (l'écran titre filme au ras du sol). */
    var v = ctx.vue, sj = G.sujet, heure = st.clock; opts = opts || {}; if (sj && sj.heure != null) st.clock = sj.heure;
    v.st = st; v.dt = dt; v.t = st.t; v.reel = (v.reel || 0) + dt; v.demo = !!opts.demo && !(sj && sj.rue); v.film = !!sj; v.lum = V.light(st.clock);
    v.meteo = typeof BetonEmpire !== 'undefined' && st.weather ? BetonEmpire.weatherFx(st) : { rain: 0, fog: 0, cloud: 0, grip: 1 };
    v.orage = !!(st.weather && st.weather.k === 'orage'); if (sj && sj.heure != null) { v.meteo = SEREIN; v.orage = false; }
    majCamera(st, dt, opts.demo); if (G.retour) G.retour(camera);
    if (sj) { v.x = sj.x; v.y = sj.y; } else if (opts.demo) { v.x = V.W * T / 2; v.y = v.x; } else { v.x = C.x; v.y = C.y; }
    camera.updateMatrixWorld();
    for (var i = 0; i < insts.length; i++) if (insts[i].maj) { try { insts[i].maj(v); } catch (e) { if (!insts[i]._err) { insts[i]._err = 1; console.error('GTC3D maj : ' + (e.stack || e)); } } }
    renderer.render(scene, camera); if (ctx.p.interieur) ctx.p.interieur.dessiner(renderer, v); st.clock = heure;
    surveiller();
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
  BetonRender.draw = function (st, dt, opts) {
    vu = st; var demo = titre = !!(opts && opts.demo);
    if (!on()) { // vue de dessus : au choix, ou en attendant la 3D (en partie, l'écran de chargement couvre tout)
      var c = G.charge(); if (demo || c == null) base.draw(st, dt, opts);
      if (!CH && !demo) enPlan = true; if (CH && !G.pret && OPT.vue === '3d' && !perdue()) CH.avancer(demo ? partTravaux(24, 70) : c == null ? 6 : partTravaux(40, 90)); return;
    }
    if (changer(st)) return;
    if (fige) { etapes++; CH.avancer(10); return; }
    if (CH.reste() || retard) { if ((retard = !demo && enRetard())) { CH.avancer(40); return; } }
    dessiner(st, dt, opts); if (CH.reste()) travaux = true, CH.avancer(demo ? 12 : dt > 0.03 ? 3 : 5); // en jouant : quelques millisecondes par image
    repos();
  };
  /* Usine ou plan de défense à l'écran : la ville n'est pas dessinée, mais ses travaux continuent. */
  G.travailler = function () { if (!CH || OPT.vue !== '3d' || perdue()) return; if (CH.reste()) travaux = true, CH.avancer(!G.pret ? partTravaux(40, 90) : fige ? 10 : 4); if (G.pret && !change) repos(); };
  BetonRender.onEvent = function (st, e) { if (!on()) return base.onEvent(st, e); if (change || (st.region || BetonRegions.DEFAUT) !== posee) return; for (var i = 0; i < insts.length; i++) if (insts[i].evenement) { try { insts[i].evenement(st, e); } catch (er) { console.error('GTC3D evenement : ' + er); } } };
  BetonRender.toWorld = function (x, y) {
    if (!on()) return base.toWorld(x, y);
    tmpV.set(x / W * 2 - 1, -(y / H) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    var s = tmpV.y < -0.02 ? Math.min(600, camera.position.y / -tmpV.y) : 600; return { x: camera.position.x + tmpV.x * s, y: camera.position.z + tmpV.z * s };
  };
  BetonRender.toScreen = function (x, y) { return on() ? projeter(x, y, 0) : base.toScreen(x, y); };
  BetonRender.addShake = function (n) { G.secousse = Math.min(14, (G.secousse || 0) + n); base.addShake(n); };
  BetonRender.floatText = function (x, y, txt, col) { var e = ctx && ctx.p.effets; if (on() && e && e.texte) e.texte(x, y, txt, col); else base.floatText(x, y, txt, col); };
  BetonRender.cam = { get init() { return C.init; }, set init(v) { C.init = v; base.cam.init = v; } };

  G.is3D = on; G.surveiller = surveiller; G.camera = C; G.regarder = regarder; G.changerCamera = changerCamera; G.viser = viser; G.projeter = projeter; G.opt = OPT;
  G.reglerVue = function (vue) { OPT.vue = vue; if (vue === '3d' && !G.pret) lancer(); else { G.actif = vue === '3d'; montrer(); } };
  G.reglerGfx = function (g) { OPT.gfx = g; if (renderer) choisirQualite(); };
  G.viseur = function (v) { C.viseOn = !!v; };
  G.ctx = function () { return ctx; };
  G.recul = recul; G.touche = touche;
  /* Photo : image rendue en grand (côté long demandé) et recopiée tout de suite, avant que le navigateur ne vide la toile. */
  G.photographier = function (st, opts, cote, recevoir) {
    var pr = renderer.getPixelRatio(), k = cote / Math.max(W, H); try { renderer.setPixelRatio(k); renderer.setSize(W, H, false); dessiner(st, 0, opts); recevoir(cv3); } finally { renderer.setPixelRatio(pr); renderer.setSize(W, H, false); }
  };
  G.stats = function () { return renderer ? { appels: renderer.info.render.calls, triangles: renderer.info.render.triangles, geos: renderer.info.memory.geometries, textures: renderer.info.memory.textures, q: Q } : null; };
  return G;
})();
