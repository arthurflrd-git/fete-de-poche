/* Grand Thune City 3D — chantier : construit le monde par petites étapes, sans jamais bloquer la page (voir docs/CHARGEMENT.md).
 *   taches      travaux écrits en générateurs (function*) : « yield » rend la main ; un temps limité leur est donné à chaque image.
 *   programmes  la carte graphique compile tous ses programmes en même temps, pendant que le décor se construit.
 *   secteurs    découpage d'une ville : le plus proche d'abord, le lointain ensuite ; libération de ce qui est trop loin.
 */
GTC3D.creerChantier = function (ctx, renderer, scene, camera) {
  'use strict';
  var ATTENTE = { attente: true }, taches = [], no = 0, tour = 0, journal = [], total = 0, faites = 0;
  function maintenant() { return performance.now(); }

  /* ================= taches =================
   * tache(nom, générateur, { rang, groupe, fin }) : rang (nombre ou fonction) le plus petit d'abord ; groupe : pour annuler d'un coup.
   * Dans un générateur : « yield; » = je peux m'arrêter ici ; « yield ATTENTE; » = rien à faire pour l'instant (la carte graphique travaille). */
  function tache(nom, gen, o) { o = o || {}; var t = { nom: nom, gen: gen, rang: o.rang || 0, groupe: o.groupe || '', fin: o.fin, i: no++, tour: 0 }; taches.push(t); total++; return t; }
  function rang(t) { return typeof t.rang === 'function' ? t.rang() : t.rang; }
  function choisir() { var m = null, r = 0; for (var i = 0; i < taches.length; i++) { var t = taches[i], k; if (t.tour === tour) continue; k = rang(t); if (!m || k < r) { m = t; r = k; } } return m; }
  function retirer(t) { var i = taches.indexOf(t); if (i >= 0) { taches.splice(i, 1); faites++; } if (!taches.length) total = faites = 0; }
  /* Fait avancer les travaux pendant « ms » millisecondes au plus (une étape commencée va au bout). */
  function avancer(ms) {
    var t0 = maintenant(), t, r, a, d; tour++;
    while ((t = choisir())) {
      a = maintenant(); try { r = t.gen.next(); } catch (e) { console.error('GTC3D ' + t.nom + ' : ' + (e.stack || e)); retirer(t); if (t.fin) t.fin(null, e); continue; }
      d = maintenant() - a; if (d > 12) { journal.push([t.nom + (API.sous ? '/' + API.sous : ''), Math.round(d), Math.round(a)]); if (journal.length > 400) journal.shift(); }
      if (r.done) { retirer(t); if (t.fin) t.fin(r.value); } else if (r.value === ATTENTE) t.tour = tour;
      if (maintenant() - t0 >= ms) break;
    }
    return taches.length;
  }
  function annuler(groupe) { taches.slice().forEach(function (t) { if (t.groupe !== groupe) return; try { t.gen.return(); } catch (e) { /* déjà arrêté */ } retirer(t); }); }

  /* ================= programmes de la carte graphique =================
   * three r128 attend chaque programme dès sa création : 50 programmes = 4 s de page figée. Ici, on les demande tous d'abord (three croit
   * qu'ils n'ont aucun réglage), la carte les compile en parallèle, puis three relit les vrais réglages quand ils sont prêts. */
  var gl = renderer.getContext(), PAR = gl.getExtension('KHR_parallel_shader_compile'), vus = new Set(), encours = [], serie = 0, matieres = [], SONDE = 0x91B1, faux = false, cible = null, noirs = {}, LAMPE = new ctx.THREE.PointLight(0, 0);
  renderer.debug.checkShaderErrors = false; // l'erreur éventuelle est lue à la fin : même contrôle, sans attendre
  function cle(m, o) { return m.uuid + (o.isInstancedMesh ? o.instanceColor ? 'c' : 'i' : ''); }
  function sansAttendre(f) { // f crée des programmes ; on ne lit rien de la carte graphique avant qu'elle ait fini
    serie++; var vrai = gl.getProgramParameter, avant = new Set(renderer.info.programs), r;
    faux = true; gl.getProgramParameter = function (p, k) { return k === gl.ACTIVE_UNIFORMS ? 0 : vrai.call(gl, p, k); };
    try { r = f(); } finally { faux = false; delete gl.getProgramParameter; }
    renderer.info.programs.forEach(function (p) { if (avant.has(p)) return; var vide = p.getUniforms(), U = vide.constructor, u = null; p.getUniforms = function () { return u || (faux ? vide : (u = new U(gl, p.program))); }; p.serie = serie; encours.push(p); });
    return r;
  }
  /* Programmes qu'un outil de three crée pour lui-même : f() rend l'outil, mats(outil) ses matières. À faire suivre de « yield* programmes() ». */
  function preparer(f, mats) { var r = sansAttendre(f); mats(r).forEach(function (m) { if (m) matieres.push({ m: m, n: serie }); }); return r; }
  function compiler(objets, ombre) { // objets : { material, geometry, … } ; passe par renderer.compile pour avoir exactement les programmes de l'image
    var br = scene.fog, en = scene.environment, rt = renderer.getRenderTarget();
    scene.traverse = function (f) { objets.forEach(f); };
    /* Le nombre de lampes fait partie du programme : la lampe des explosions (partie « effets ») compte dès le départ. */
    var voir = scene.traverseVisible, points = 0; scene.traverseVisible = function (f) { voir.call(scene, function (o) { if (o.isPointLight) points++; f(o); }); if (!points) f(LAMPE); };
    try {
      if (ombre) { scene.fog = null; scene.environment = null; renderer.setRenderTarget(cible || (cible = new ctx.THREE.WebGLRenderTarget(4, 4))); }
      sansAttendre(function () { renderer.compile(scene, camera); });
    } finally { delete scene.traverse; delete scene.traverseVisible; if (ombre) { scene.fog = br; scene.environment = en; renderer.setRenderTarget(rt); } }
    objets.forEach(function (o) { [].concat(o.material).forEach(function (m) { matieres.push({ m: m, n: serie }); }); });
  }
  /* Demande les programmes des objets pas encore vus. Les ombres ont les leurs : mêmes règles que WebGLShadowMap. */
  function demander(objets) {
    var l = [], om = [], T3 = ctx.THREE;
    objets.forEach(function (o) {
      if (!o.material || o.isSprite && !o.material) return; [].concat(o.material).forEach(function (m) {
        var k = cle(m, o); if (!vus.has(k)) { vus.add(k); l.push(o.isMesh && !Array.isArray(o.material) ? o : { material: m, geometry: o.geometry, isInstancedMesh: o.isInstancedMesh, instanceColor: o.instanceColor }); }
        if (!o.castShadow || !renderer.shadowMap.enabled) return; var c = o.customDepthMaterial, s = m.shadowSide != null ? m.shadowSide : m.side === T3.DoubleSide ? T3.DoubleSide : m.side === T3.BackSide ? T3.FrontSide : T3.BackSide;
        if (c) c.side = s; else c = noirs[s] || (noirs[s] = new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking, side: s })); k = cle(c, o) + s; if (vus.has(k)) return; vus.add(k); om.push({ material: c, geometry: o.geometry, isInstancedMesh: o.isInstancedMesh, instanceColor: o.instanceColor });
      });
    });
    if (l.length) compiler(l); if (om.length) compiler(om, true); return l.length + om.length;
  }
  function demanderScene(racine) { var l = []; (racine || scene).traverse(function (o) { if (o.material) l.push(o); }); return demander(l); }
  /* Attend la carte graphique sans bloquer, puis rend les programmes à three. */
  function* programmes() { // attend ce qui est demandé à cet instant, pas ce que d'autres travaux demanderont entre-temps
    var n = serie; function mien(p) { return p.serie <= n; }
    while (encours.some(mien)) {
      if (PAR) { encours = encours.filter(function (p) { if (!mien(p)) return true; if (!p.program || !gl.getProgramParameter(p.program, SONDE)) return !!p.program; finir(p); return false; }); if (encours.some(mien)) yield ATTENTE; }
      else { finir(encours.shift()); yield; } // vieux navigateur : un programme à la fois
    }
    matieres = matieres.filter(function (e) { if (e.n > n) return true; var q = renderer.properties.get(e.m); q.currentProgram = undefined; q.lightsStateVersion = -1; q.__version = -1; return false; });
  }
  function finir(p) { if (!p.program) return; /* région libérée entre-temps : three a déjà détruit ce programme */ if (!gl.getProgramParameter(p.program, gl.LINK_STATUS) && !gl.isContextLost()) console.error('GTC3D programme : ' + (gl.getProgramInfoLog(p.program) || 'erreur')); p.getUniforms(); }
  /* Envoie les textures une par une : la première image n'a plus rien à préparer. */
  var envoyees = new WeakSet();
  function* textures(racine, lire) { var l = []; lire(racine || scene).textures.forEach(function (t) { if (!envoyees.has(t) && t.image && !t.isDepthTexture && !t.isRenderTargetTexture && t.version > 0) l.push(t); }); for (var i = 0; i < l.length; i++) { envoyees.add(l[i]); renderer.initTexture(l[i]); yield; } }
  function reprendre() { encours = []; matieres = []; PAR = gl.getExtension('KHR_parallel_shader_compile'); oublier(); } // carte graphique réinitialisée : ce qu'on attendait d'elle n'existe plus
  function oublier() { vus.clear(); envoyees = new WeakSet(); } // réglage qui change tous les programmes

  /* Une image peinte par le jeu existe deux fois : dans la carte graphique, et ici (sa toile). Une fois envoyée, la copie d'ici ne sert plus.
   * Seules les textures marquées « jetable » par leur auteur sont concernées : jamais relues ni repeintes, et refaites avec leur région si la
   * carte graphique redémarre. jetable : true, ou une fonction (oui / pas encore). Rend le nombre de copies rendues. */
  function rendreCopies(racine, lire) {
    var n = 0, parImage = new Map(), T3 = ctx.THREE; lire(racine).textures.forEach(function (t) { if (t.image) (parImage.get(t.image) || parImage.set(t.image, []).get(t.image)).push(t); });
    parImage.forEach(function (l, im) {
      if (!l.every(function (t) { var p = renderer.properties.get(t); return !t.taille && (typeof t.jetable === 'function' ? t.jetable() : t.jetable) && p.__webglTexture && p.__version === t.version; })) return;
      l.forEach(function (t) {
        t.taille = { width: im.width, height: im.height }; t.mipmaps = []; t.image = t.isDataTexture ? { data: new Uint8Array([128, 128, 128, 255]), width: 1, height: 1 } : GRIS || (GRIS = gris());
        t.onUpdate = renvoyee; n++;
      }); if (im.getContext) im.width = im.height = 0;
    }); return n;
  }
  function renvoyee(t) { console.error('GTC3D : texture rendue puis renvoyée (' + t.taille.width + '×' + t.taille.height + ')'); }
  var GRIS = null; function gris() { var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 1; g.fillStyle = '#808080'; g.fillRect(0, 0, 1, 1); return c; }

  /* ================= secteurs =================
   * o : { n (blocs par côté de la ville), cote (blocs par secteur), pas (unités par bloc), charge, libere (distances), foyer() → {x, y},
   *       construire(s) : générateur qui remplit s.mailles, liberer(s) } */
  /* construire(s) peut poser s.suite = true : le secteur attend encore la carte graphique, un autre travail mettra etat = 2 ; on passe au suivant. */
  // planchers : on libère toujours plus loin qu'on ne charge, et le moteur attend tout ce qui est à moins de 260 du joueur
  function secteurs(o) {
    var k = Math.ceil(o.n / o.cote), c = o.cote * o.pas, liste = [], S = { liste: liste, k: k, charge: Math.max(400, o.charge || Infinity), libere: Math.max(600, (o.charge || Infinity) + 200, o.libere || Infinity), occupe: false }, i, j, t = 0;
    for (j = 0; j < k; j++) for (i = 0; i < k; i++) liste.push({ id: j * k + i, i: i, j: j, x0: i * c, y0: j * c, x1: Math.min(o.n * o.pas, (i + 1) * c), y1: Math.min(o.n * o.pas, (j + 1) * c), etat: 0, mailles: [] }); // etat : 0 absent, 1 en travaux, 2 prêt
    S.de = function (x, y) { return liste[Math.max(0, Math.min(k - 1, Math.floor(y / c))) * k + Math.max(0, Math.min(k - 1, Math.floor(x / c)))]; };
    S.distance = function (s, p) { return Math.hypot(Math.max(s.x0 - p.x, 0, p.x - s.x1), Math.max(s.y0 - p.y, 0, p.y - s.y1)); };
    S.manquant = function (rayon) { // le plus proche des secteurs absents dans ce rayon
      var p = o.foyer(), m = null, d0 = Infinity; liste.forEach(function (s) { if (s.etat) return; var d = S.distance(s, p); if (d > rayon) return; d += Math.hypot((s.x0 + s.x1) / 2 - p.x, (s.y0 + s.y1) / 2 - p.y) * 1e-4; if (d < d0) { d0 = d; m = s; } }); return m;
    };
    S.construire = function* (rayon) { // un seul secteur en travaux à la fois
      var s; if (S.occupe) return; S.occupe = true;
      try { while ((s = S.manquant(rayon))) { s.etat = 1; try { yield* o.construire(s); if (!s.suite) s.etat = 2; } finally { if (s.etat === 1 && !s.suite) s.etat = 0; } yield; } } finally { S.occupe = false; }
    };
    S.lancer = function () { if (!S.occupe && S.manquant(S.charge)) tache(o.nom || 'secteurs', S.construire(S.charge), { rang: 5, groupe: 'region' }); };
    S.liberer = function (s) { if (s.etat !== 2) return; s.etat = 0; o.liberer(s); };
    /* À chaque image (vérifié deux fois par seconde) : reconstruit ce qui redevient proche, libère ce qui est trop loin. */
    S.maj = function (dt) {
      t -= dt; if (t > 0) return; t = 0.5; var p = o.foyer();
      if (S.libere < Infinity) liste.forEach(function (s) { if (s.etat === 2 && S.distance(s, p) > S.libere) S.liberer(s); });
      S.lancer();
    };
    S.prets = function (rayon) { var p = o.foyer(); return liste.every(function (s) { return s.etat === 2 || S.distance(s, p) > rayon; }); };
    return S;
  }

  var API = { ATTENTE: ATTENTE, sous: '', tache: tache, avancer: avancer, annuler: annuler, reste: function () { return taches.length; }, part: function () { return total ? faites / total : 1; }, journal: journal,
    demander: demander, demanderScene: demanderScene, programmes: programmes, enCours: function () { return encours.length; }, textures: textures, preparer: preparer, oublier: oublier, reprendre: reprendre, rendreCopies: rendreCopies, secteurs: secteurs };
  return API;
};
