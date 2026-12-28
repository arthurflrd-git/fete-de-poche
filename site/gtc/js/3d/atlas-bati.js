/* Grand Thune City 3D — « bâti » du monde continu : matières réalistes et modelage des bâtiments, chaussées et ouvrages.
 * Appelé par atlas-decor.js. Matières reprises de la norme graphique (3d/norme.js) : façades avec relief et usure, bitume, dalles,
 * vitrines à vraie profondeur. Tout est peint ici au chargement ; aucun fichier image.
 * Économie : une matière = un lot fusionné ; les façades tiennent dans 512 × 512 (4 travées × 4 étages de 20 unités) ;
 * le relief modelé (balcons, corniches, gardes-corps) est rangé par bloc et n'est dessiné que de près. */
GTC3D.atlasBati = function* (ctx, O) {
  'use strict';
  var THREE = ctx.THREE, V = ctx.V, T = V.T, P = V.P, TR = ctx.TROTTOIR, PI = Math.PI;
  var C = O.C, alea = O.alea, pris = O.pris, mb = O.mb, pt = O.pt, cadre = O.cadre, toile = O.toile, texture = O.texture, BLANC = O.BLANC;
  var petit = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), K = ctx.leger ? 0.5 : 1;
  var U = { nuit: { value: 0 }, hum: { value: 0 }, t: { value: 0 }, part: { value: 0 } };
  function grande(w, h) { var c = toile(w * K, h * K); c.getContext('2d').scale(K, K); return c; }
  function norme(fin) { return GTC3D.norme({ THREE: THREE, U: U, toile: toile, grande: grande, texture: texture, bruit: O.bruit, alea: alea, pris: pris, matiere: O.matiere, aniso: Math.min(4, O.aniso), sobre: ctx.q.niveau < 1, pas: P * T, rue: 2 * T, fin: fin }); }
  var NO = norme(petit || ctx.leger ? 1 : 2), NF = norme(1); // façades : 512 px suffisent, les arêtes viennent du modelage
  var M = {}, ECH = { verre: 64, mur: 64, brique: 64, tole: 64, bandeaux: 64, balcon: 64, pierre: 64, beton: 48, tuile: 32, metal: 48, garde: 32, vitrine: 1, rue: 128, auto: 256, trottoir: 64, marque: 40, herbe: 128 };

  /* ====================================================================== façades : une case de 128 = une travée d'un étage */
  function voile(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  function coulure(p, x, y, w, h) { var l = p.g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, 'rgba(66,52,38,' + (0.08 + p.r() * 0.14) + ')'); l.addColorStop(1, 'rgba(66,52,38,0)'); voile(p.g, x, y, w, h, l); }
  var PEINDRE = {
    /* mur-rideau : allège opaque, montants fins, quelques ouvrants et stores */
    verre: function (p, x, y, i, j, r) {
      p.vitre(x, y, 128, 128); if (r() < 0.55) p.stores(x + 3, y + 4, 61, 92); if (r() < 0.55) p.stores(x + 65, y + 4, 60, 92);
      var k = r(); if (k < 0.14) p.ombre(x + 3, y + 4, 61, 92, 0.5); else if (k < 0.24) p.jour(x + 65, y + 4, 60, 92, 0.12);
      p.plein(x, y + 98, 128, 30, '#8d9496', 60, 40); p.jour(x, y + 98, 128, 2, 0.8); p.ombre(x, y + 124, 128, 4, 0.7);
      p.plein(x, y, 4, 128, '#d4d6d4', 70, 60); p.plein(x + 62, y, 3, 98, '#b6babb', 70, 60); p.plein(x, y, 128, 3, '#d4d6d4', 70, 60); p.plein(x, y + 68, 128, 2, '#a9adae', 70, 60);
    },
    /* enduit : fenêtre en retrait, appui saillant, volet roulant ou rideau, climatiseur */
    mur: function (p, x, y, i, j, r) {
      var wx = x + 30, wy = y + 24, w = 68, h = 76;
      if (r() < 0.2) voile(p.g, x + r() * 40, y + r() * 30, 50 + r() * 50, 30 + r() * 40, r() < 0.5 ? 'rgba(255,248,232,.12)' : 'rgba(70,56,42,.1)');
      p.plein(wx - 7, wy - 9, w + 14, h + 16, '#d9d2c4'); p.plein(wx, wy, w, h, '#4a453e'); p.vitre(wx + 5, wy + 5, w - 10, h - 8); p.stores(wx + 5, wy + 5, w - 10, h - 8);
      p.plein(wx + w / 2 - 2, wy + 5, 4, h - 8, '#e6e2d8'); p.plein(wx + 5, wy + 26, w - 10, 3, '#d8d4ca'); p.ombre(wx, wy, w, 12, 0.65); p.ombre(wx, wy, 7, h, 0.45);
      var v = r(); if (v < 0.22) { var vh = 16 + r() * 44; p.plein(wx + 4, wy + 3, w - 8, vh, '#c9c3b4', 120); for (var k = 6; k < vh; k += 6) p.ombre(wx + 4, wy + k, w - 8, 1.5, 0.35); }
      p.plein(wx - 10, wy + h + 2, w + 20, 9, '#e4ded0'); p.jour(wx - 10, wy + h + 2, w + 20, 2, 0.7); p.ombre(wx - 8, wy + h + 11, w + 16, 6, 0.55); coulure(p, wx - 8, wy + h + 13, 8 + r() * 10, 30); coulure(p, wx + w - 4, wy + h + 13, 6 + r() * 8, 24);
      if (r() < 0.16) { p.plein(wx + 14, wy + h - 20, 40, 26, '#c6c6c0', 130, 40); p.ombre(wx + 20, wy + h - 15, 28, 16, 0.4); p.ombre(wx + 14, wy + h + 6, 40, 7, 0.5); }
      p.ombre(x, y, 128, 1.5, 0.12);
    },
    /* bandeaux de béton et vitrage continu */
    bandeaux: function (p, x, y, i, j, r) {
      p.plein(x, y, 128, 128, '#d2cdc2'); p.vitre(x, y + 30, 128, 66); p.stores(x + 2, y + 32, 60, 60); p.stores(x + 66, y + 32, 60, 60); p.ombre(x, y + 30, 128, 13, 0.65);
      for (var k = 0; k < 128; k += 32) p.plein(x + k, y + 30, 3, 66, '#53575a', 100, 60); p.plein(x, y + 76, 128, 2, '#53575a', 100, 60);
      p.plein(x, y + 96, 128, 6, '#b9b4a8'); p.jour(x, y + 96, 128, 2, 0.8); p.ombre(x, y + 102, 128, 5, 0.4); if (r() < 0.6) coulure(p, x + r() * 100, y + 106, 6 + r() * 22, 22); p.ombre(x + 127, y, 1.5, 30, 0.3);
    },
    brique: function (p, x, y, i, j, r) {
      var g = p.g, a, b; for (b = 0; b < 21; b++) for (a = -1; a < 7; a++) { var bx = x + a * 21 + (b % 2) * 10, k = r(), x0 = Math.max(bx, x), x1 = Math.min(bx + 19.5, x + 128); if (x1 <= x0) continue; voile(g, x0, y + b * 6.1, x1 - x0, 5, k < 0.5 ? 'rgba(52,20,12,' + k * 0.55 + ')' : 'rgba(232,180,140,' + (k - 0.5) * 0.4 + ')'); voile(g, x0, y + b * 6.1 + 5, x1 - x0, 1.1, 'rgba(206,194,176,.36)'); }
      p.plein(x + 30, y + 17, 68, 12, '#bdb3a0'); p.plein(x + 34, y + 29, 60, 76, '#d5cdbd'); p.vitre(x + 39, y + 34, 50, 68); p.stores(x + 39, y + 34, 50, 68); p.plein(x + 39, y + 64, 50, 4, '#d5cdbd'); p.plein(x + 62, y + 34, 3, 68, '#d5cdbd'); p.ombre(x + 34, y + 29, 60, 11, 0.6); p.ombre(x + 34, y + 29, 6, 76, 0.4);
      p.plein(x + 28, y + 105, 72, 8, '#bdb3a0'); p.ombre(x + 30, y + 113, 68, 5, 0.5); coulure(p, x + 32, y + 117, 14, 11);
    },
    /* appartements : grande baie coulissante derrière un balcon modelé */
    balcon: function (p, x, y, i, j, r) {
      p.plein(x, y, 128, 128, '#dad5ca'); p.plein(x + 14, y + 20, 100, 108, '#565a5c', 100, 50); p.vitre(x + 19, y + 25, 90, 103); p.stores(x + 19, y + 25, 44, 103); p.stores(x + 65, y + 25, 44, 103);
      p.plein(x + 62, y + 25, 4, 103, '#c9cac6', 90, 60); p.ombre(x + 14, y + 20, 100, 24, 0.6); p.ombre(x, y, 128, 10, 0.45); p.ombre(x + 14, y + 20, 8, 108, 0.4); p.plein(x, y, 6, 128, '#c9c3b6'); if (r() < 0.3) { p.plein(x + 80, y + 96, 26, 32, '#b9bab4', 130, 30); p.ombre(x + 84, y + 100, 18, 18, 0.35); }
    },
    /* pierre de taille : hautes fenêtres, linteaux, refends */
    pierre: function (p, x, y, i, j, r) {
      var k; for (k = 0; k < 128; k += 32) { p.ombre(x, y + k + 31, 128, 1.5, 0.22); p.ombre(x + ((k / 32) % 2 ? 20 : 74), y + k, 1.5, 31, 0.18); if (r() < 0.5) voile(p.g, x + r() * 90, y + k, 30, 30, 'rgba(86,70,50,.09)'); }
      p.plein(x + 32, y + 12, 64, 108, '#d8d0bc'); p.vitre(x + 40, y + 22, 48, 92); p.stores(x + 40, y + 22, 48, 92); p.plein(x + 62, y + 22, 4, 92, '#cfc8b6'); p.plein(x + 40, y + 48, 48, 3, '#cfc8b6'); p.ombre(x + 40, y + 22, 48, 11, 0.6); p.ombre(x + 40, y + 22, 7, 92, 0.45);
      p.plein(x + 28, y + 6, 72, 9, '#e0d8c4'); p.ombre(x + 30, y + 15, 68, 5, 0.45); p.plein(x + 28, y + 114, 72, 8, '#e0d8c4'); p.ombre(x + 30, y + 122, 68, 5, 0.5);
    },
    /* bardage de tôle : nervures, rouille, une rangée d'impostes */
    tole: function (p, x, y, i, j, r) {
      var k; for (k = 0; k < 128; k += 16) { p.jour(x + k, y, 4, 128, 0.55); p.ombre(x + k + 9, y, 4, 128, 0.35); }
      p.ombre(x, y + 126, 128, 2, 0.5); if (j === 0) { p.plein(x + 20, y + 40, 88, 42, '#5a5e60', 110, 60); p.vitre(x + 24, y + 44, 80, 34); p.plein(x + 62, y + 44, 3, 34, '#8a8e8c'); p.ombre(x + 24, y + 44, 80, 7, 0.55); }
      for (k = 0; k < 3; k++) if (r() < 0.4) { var rx = x + r() * 110, ry = y + r() * 60, l = p.g.createLinearGradient(0, ry, 0, ry + 60); l.addColorStop(0, 'rgba(118,62,28,.5)'); l.addColorStop(1, 'rgba(118,62,28,0)'); voile(p.g, rx, ry, 3 + r() * 12, 60, l); }
    }
  };
  var FOND = { verre: ['#b9bfc0', 70], mur: ['#d2cbbd', 228], bandeaux: ['#d2cdc2', 215], brique: ['#94614e', 232], balcon: ['#dad5ca', 222], pierre: ['#cfc5ae', 224], tole: ['#c2c4c1', 135] };
  var noms = Object.keys(FOND), n;
  for (n = 0; n < noms.length; n++) M[noms[n]] = NF.matFacade(yield* NF.facade(FOND[noms[n]][0], FOND[noms[n]][1], PEINDRE[noms[n]], 3101 + n));
  /* patine plus légère que dans la zone d'essai (les tours en prennent trop) ; mur-rideau : le ciel se reflète franchement */
  noms.forEach(function (nom) { var m = M[nom], avant = m.onBeforeCompile; m.onBeforeCompile = function (s) { avant(s); s.fragmentShader = s.fragmentShader.replace('0.45 ), 1.0 ), brut * lt, vitre', '0.45 ), ' + (nom === 'brique' || nom === 'tole' ? '0.8' : '0.5') + ' ), brut * lt, vitre'); if (nom === 'verre') s.fragmentShader = s.fragmentShader.replace('vec3( 0.13, 0.13, 0.125 ), vitre', 'vec3( 0.34, 0.37, 0.4 ), vitre'); }; m.customProgramCacheKey = function () { return 'atlas-' + (nom === 'verre' ? 'rideau' : nom === 'brique' || nom === 'tole' ? 'patine' : 'facade'); }; });
  M.verre.envMapIntensity = 1.35;

  /* ====================================================================== matières simples */
  function simple(nom, c, doux) { M[nom] = NO.matSimple(texture(c, true), nom, doux); }
  (function () {
    var r = alea(3201), c = toile(256, 256), g = O.matiere(c, '#dcd8ce', 0.22, 0.12, 4, r), i; // béton coulé : bullage, reprises, coulures
    for (i = 0; i < 260; i++) voile(g, r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2, 'rgba(50,44,36,' + (0.15 + r() * 0.3) + ')');
    for (i = 0; i < 22; i++) { var x = r() * 256, y = r() * 200, l = g.createLinearGradient(0, y, 0, y + 70); l.addColorStop(0, 'rgba(60,48,36,' + (0.1 + r() * 0.16) + ')'); l.addColorStop(1, 'rgba(60,48,36,0)'); voile(g, x, y, 2 + r() * 7, 70, l); }
    voile(g, 0, 0, 1.5, 256, 'rgba(46,40,34,.4)'); simple('beton', c, 0.2);
  })();
  (function () {
    var r = alea(3203), c = toile(256, 256), g = c.getContext('2d'), x, y; voile(g, 0, 0, 256, 256, '#6c655e'); // tuiles canal passées
    for (y = 0; y < 8; y++) for (x = -1; x < 9; x++) { var k = 160 + r() * 62 | 0, px = x * 32 + (y & 1) * 16, l = g.createLinearGradient(px, 0, px + 32, 0); l.addColorStop(0, 'rgb(' + (k * 0.55 | 0) + ',' + (k * 0.52 | 0) + ',' + (k * 0.5 | 0) + ')'); l.addColorStop(0.45, 'rgb(' + k + ',' + (k - 8) + ',' + (k - 16) + ')'); l.addColorStop(1, 'rgb(' + (k * 0.6 | 0) + ',' + (k * 0.56 | 0) + ',' + (k * 0.54 | 0) + ')'); voile(g, px + 1.5, y * 32, 29, 30, l); voile(g, px, y * 32 + 28, 32, 4, 'rgba(18,12,10,.5)'); }
    O.salir(c, 0.3, 0.12, r); simple('tuile', c, 0.3);
  })();
  M.beton.side = THREE.DoubleSide; // parapets et tabliers : des rubans vus des deux côtés
  M.metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.5, envMapIntensity: 1.05, side: THREE.DoubleSide });
  (function () { // garde-corps : barreaux découpés ; 32 unités par répétition en largeur
    var c = toile(256, 64), g = c.getContext('2d'), i; g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 9); g.fillRect(0, 56, 256, 4); for (i = 0; i < 256; i += 21.33) g.fillRect(i, 0, 4.5, 64); g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(0, 14, 256, 38); // verre fumé derrière les barreaux
    var t = texture(c, true); M.garde = new THREE.MeshLambertMaterial({ vertexColors: true, map: t, alphaTest: 0.3, side: THREE.DoubleSide, alphaToCoverage: true });
  })();
  M.vitrine = NO.matVitrine();
  yield;

  /* ====================================================================== sols : bitume, dalles, béton d'autoroute, peinture usée */
  M.rue = NO.matSol(yield* NO.bitume(), 'route', 1, 0.9, true);
  M.trottoir = NO.matSol(yield* NO.trottoir(), 'dalle', 0.85, 0.8, false);
  var texAuto = (function () { // 208 unités en travers, 256 en long : deux chaussées de béton, joints, traces de roues, reprises en bitume
    var n = petit || ctx.leger ? 512 : 1024, r = alea(3205), c = toile(n, n), g = O.matiere(c, '#8b867c', 0.2, 0.2, 4, r), i, k = 1024 / 208;
    g.scale(n / 1024, n / 1024); function x(u) { return (u + 104) * k; }
    for (i = 0; i < 9000; i++) voile(g, r() * 1024, r() * 1024, 1 + r() * 2.4, 1 + r() * 2.4, r() < 0.5 ? 'rgba(225,218,204,' + (0.08 + r() * 0.2) + ')' : 'rgba(34,31,28,' + (0.1 + r() * 0.22) + ')');
    [-66, -26, 26, 66].forEach(function (u) { [-8, 8].forEach(function (e) { var a = x(u + e - 6), b = x(u + e + 6), d = g.createLinearGradient(a, 0, b, 0); d.addColorStop(0, 'rgba(34,30,26,0)'); d.addColorStop(0.5, 'rgba(34,30,26,.3)'); d.addColorStop(1, 'rgba(34,30,26,0)'); voile(g, a, 0, b - a, 1024, d); });
      var h = g.createLinearGradient(x(u - 6), 0, x(u + 6), 0); h.addColorStop(0, 'rgba(24,20,18,0)'); h.addColorStop(0.5, 'rgba(24,20,18,.16)'); h.addColorStop(1, 'rgba(24,20,18,0)'); voile(g, x(u - 6), 0, 12 * k, 1024, h); });
    voile(g, x(46), 0, 40 * k, 420, 'rgba(36,35,36,.34)'); voile(g, x(-46), 600, 38 * k, 260, 'rgba(36,35,36,.26)');
    g.strokeStyle = 'rgba(28,26,24,.5)'; g.lineWidth = 2; for (i = 0; i < 26; i++) { var px = r() * 1024, py = r() * 1024, a = r() * 6.3, j; g.beginPath(); g.moveTo(px, py); for (j = 0; j < 9; j++) { a += (r() - 0.5); px += Math.cos(a) * 16; py += Math.sin(a) * 16; g.lineTo(px, py); } g.stroke(); }
    [-87, -46, -8, 8, 46, 87].forEach(function (u) { voile(g, x(u) - 1.5, 0, 3, 1024, 'rgba(30,28,26,.45)'); }); for (i = 0; i < 1024; i += 256) voile(g, 0, i, 1024, 3.5, 'rgba(30,27,24,.55)'); // joints de dilatation
    function peint(u, y, l, h, col) { voile(g, x(u) - l / 2, y, l, h, col); for (var q = 0; q < h * l / 70; q++) voile(g, x(u) - l / 2 + r() * l, y + r() * h, 1 + r() * 3, 1 + r() * 4, 'rgba(120,113,102,' + (0.3 + r() * 0.5) + ')'); }
    [-1, 1].forEach(function (s) { var d = g.createLinearGradient(x(s * 104), 0, x(s * 88), 0); d.addColorStop(0, 'rgba(70,56,40,.42)'); d.addColorStop(1, 'rgba(70,56,40,0)'); voile(g, x(s * 96) - 8 * k, 0, 16 * k, 1024, d);
      peint(s * 8, 0, 9, 1024, '#c59a32'); peint(s * 87, 0, 10, 1024, '#cfccc2'); for (var y = 0; y < 1024; y += 512) peint(s * 46, y, 9, 205, '#cfccc2'); });
    return c;
  })();
  M.auto = NO.matSol(yield* NO.sol(texAuto, 90, 222, 110), 'auto', 0.9, 0.8, false); M.auto.polygonOffset = true; M.auto.polygonOffsetFactor = -2; M.auto.polygonOffsetUnits = -6;
  (function () { // peinture routière écaillée : les trous laissent voir l'enrobé
    var n = 256, r = alea(3206), c = toile(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data, a = O.bruit(n, 16, 4, r), k;
    for (k = 0; k < n * n; k++) { var v = 214 + (a[k] - 0.5) * 120 + (r() - 0.5) * 50, trou = a[k] + (r() - 0.5) * 0.3 < 0.27; d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = v; d[k * 4 + 3] = trou ? 0 : 255; } g.putImageData(im, 0, 0);
    M.marque = new THREE.MeshLambertMaterial({ vertexColors: true, map: texture(c, true), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 });
  })();
  (function () { // herbe et terre : touffes et plaques sèches, pour que les pelouses et bas-côtés ne soient pas des aplats
    var r = alea(3207), c = toile(512, 512), g = O.matiere(c, '#c4c2b4', 0.4, 0.3, 4, r), i;
    for (i = 0; i < 9000; i++) { var k = r(); voile(g, r() * 512, r() * 512, 1 + r() * 2, 2 + r() * 4, k < 0.45 ? 'rgba(40,46,24,.3)' : k < 0.8 ? 'rgba(240,236,200,.22)' : 'rgba(150,112,70,.3)'); }
    for (i = 0; i < 26; i++) { var x = r() * 512, y = r() * 512, q = 14 + r() * 40, l = g.createRadialGradient(x, y, 2, x, y, q); l.addColorStop(0, r() < 0.5 ? 'rgba(160,130,86,.34)' : 'rgba(50,62,30,.28)'); l.addColorStop(1, 'rgba(120,100,60,0)'); voile(g, x - q, y - q, q * 2, q * 2, l); }
    M.herbe = new THREE.MeshLambertMaterial({ vertexColors: true, map: texture(c, true), side: THREE.DoubleSide });
  })();
  yield;

  /* ====================================================================== enseignes génériques des rez-de-chaussée */
  var NOMS = [['ÉPICERIE DU COIN', '#3f5a48', '#e8e0cc'], ['CAFÉ CENTRAL', '#5a3428', '#e8d8b8'], ['PRESSING', '#35506a', '#e6e6de'], ['BOULANGERIE', '#7a5a30', '#f0e4c8'], ['PHARMACIE', '#e4e2d8', '#2f6a48'], ['OPTIQUE', '#2c3036', '#d8d4c8'], ['LIBRAIRIE', '#4a2c34', '#e4d6bc'], ['COIFFURE', '#d8d0c0', '#4a3a34'],
    ['CHAUSSURES', '#6a5040', '#eee4d0'], ['ASSURANCES', '#2f4458', '#dfe2e0'], ['QUINCAILLERIE', '#8a4a2c', '#f0e8d8'], ['RESTAURANT', '#30403a', '#dcc890'], ['FLEURS', '#e0dccc', '#4a6440'], ['IMMOBILIER', '#3a3a40', '#cfc8b8'], ['SPORT & PLEIN AIR', '#2c5a62', '#e8e6da'], ['DÉPÔT-VENTE', '#b8a47c', '#3a3028']];
  var texEns = (function () { var c = grande(1024, 512), g = c.getContext('2d'); NOMS.forEach(function (e, i) { NO.enseigne(g, { x: i % 2 * 512, y: (i >> 1) * 64, w: 512, h: 64, texte: e[0], fond: e[1], encre: e[2] }, i); }); return texture(c, true, false); })();
  M.ens = new THREE.MeshLambertMaterial({ vertexColors: true, map: texEns, emissiveMap: texEns, emissive: 0x222222 });
  function place(i) { var x = i % 2 * 512, y = (i >> 1) * 64; return { u0: (x + 2) / 1024, u1: (x + 510) / 1024, v0: 1 - (y + 62) / 512, v1: 1 - (y + 2) / 512 }; }

  /* ====================================================================== teintes : celles de la ville, passées par le soleil */
  var cache = {};
  function teinte(hex, k, gris) {
    gris = gris == null ? 0.46 : gris; var cle = hex + '/' + (k || 1) + '/' + gris; if (cache[cle]) return cache[cle];
    var v = parseInt(hex.slice(1), 16), R = v >> 16, G = v >> 8 & 255, B = v & 255, l = R * 0.3 + G * 0.59 + B * 0.11, monte = l < 110 ? (110 - l) * 0.45 : 0;
    var f = function (c, chaud) { return Math.max(0, Math.min(255, Math.round((c + (l - c) * gris + monte) * (k || 1) * 1.02 + chaud))); };
    var x = new THREE.Color(f(R, 24) / 255, f(G, 20) / 255, f(B, 14) / 255).convertSRGBToLinear(); return (cache[cle] = [x.r, x.g, x.b]);
  }

  /* ====================================================================== modelage */
  /* quatre murs : une travée tous les 20, un étage tous les 20 environ. g : tirage des fenêtres éclairées. */
  function murs(l, x0, z0, x1, z1, h0, h1, col, g) {
    var i, cotes = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]];
    for (i = 0; i < 4; i++) { var c = cotes[i], w = Math.hypot(c[2] - c[0], c[3] - c[1]), u = Math.max(1, Math.round(w / 20)) / 4, v = Math.max(1, Math.round((h1 - h0) / 20)) / 4; l.quad([c[0], h0, c[1]], [c[2], h0, c[3]], [c[2], h1, c[3]], [c[0], h1, c[1]], 0, 0, u, v, col, null, g || 0); }
  }
  function acrotere(l, x0, z0, x1, z1, h, col) { l.boite(x0 - 1.2, h - 1.5, z0 - 1.2, x1 + 1.2, h + 4, z0 + 2, col, 63); l.boite(x0 - 1.2, h - 1.5, z1 - 2, x1 + 1.2, h + 4, z1 + 1.2, col, 63); l.boite(x0 - 1.2, h - 1.5, z0 + 2, x0 + 2, h + 4, z1 - 2, col, 63); l.boite(x1 - 2, h - 1.5, z0 + 2, x1 + 1.2, h + 4, z1 - 2, col, 63); }
  function quadUni(l, F, u0, h0, u1, h1, n, col) { var e = l.ech; l.quad(pt(F, u0, h0, n), pt(F, u1, h0, n), pt(F, u1, h1, n), pt(F, u0, h1, n), u0 / e, h0 / e, u1 / e, h1 / e, col); }
  function toiture(sac, x0, z0, x1, z1, h, r, rive) {
    var t = sac.de('beton'), be = sac.de('beton'), me = sac.de('metal'), w = x1 - x0, d = z1 - z0, i;
    O.plan(t, x0, z0, x1, z1, h, C('#8c8880', 0.85 + r() * 0.3)); acrotere(be, x0, z0, x1, z1, h, rive);
    if (w < 30 || d < 30) return;
    var ex = x0 + 6 + r() * (w - 30), ez = z0 + 6 + r() * (d - 30); be.boite(ex, h, ez, ex + 16, h + 13, ez + 14, rive); be.boite(ex - 1, h + 13, ez - 1, ex + 17, h + 14.5, ez + 15, C('#8a857a')); // édicule d'escalier
    for (i = 0; i < 3 + (r() * 3 | 0); i++) { var px = x0 + 6 + r() * (w - 24), pz = z0 + 6 + r() * (d - 24); me.boite(px, h + 1.2, pz, px + 9 + r() * 5, h + 6 + r() * 3, pz + 8, C('#a8aaa6')); me.cyl(px + 5, pz + 4, 2.6, 2.6, h + 7, h + 9, 8, C('#4a4c4c'), 1); }
    me.boite(x0 + 4, h + 0.6, z0 + d * 0.3, x1 - 8, h + 3, z0 + d * 0.3 + 3, C('#8c8e8a')); // gaine
    if (r() < 0.3) { var cx = x0 + w * (0.3 + r() * 0.4), cz = z0 + d * (0.3 + r() * 0.4); [-5, 5].forEach(function (a) { [-5, 5].forEach(function (b) { me.boite(cx + a - 0.7, h, cz + b - 0.7, cx + a + 0.7, h + 10, cz + b + 0.7, C('#5c5048')); }); }); be.cyl(cx, cz, 9, 9, h + 10, h + 27, 12, C('#8c7058'), 0); me.cyl(cx, cz, 10, 0.6, h + 27, h + 33, 12, C('#6a625a'), 0); }
    if (r() < 0.35) { me.cyl(x0 + 8, z0 + 8, 0.7, 0.3, h, h + 24 + r() * 20, 5, C('#9a9c9c'), 0); }
  }
  var STYLES = { metropole: ['verre', 'bandeaux', 'pierre'], riviera: ['balcon', 'mur', 'verre'], balneaire: ['balcon', 'mur', 'bandeaux'], neon: ['verre', 'bandeaux', 'mur'], industrie: ['brique', 'pierre', 'mur'], ponts: ['brique', 'pierre', 'verre'], port: ['brique', 'mur', 'balcon'], desert: ['mur', 'brique', 'pierre'], lacs: ['mur', 'pierre', 'brique'], neige: ['mur', 'brique', 'pierre'] };
  var THEMES = [1, 2, 3, 4, 7, 1, 3, 6, 5, 0];
  /* rez-de-chaussée : vitrines à profondeur, piliers, portes, stores ou auvent, bandeau d'enseigne */
  function commerce(sac, x0, z0, x1, z1, r, col, style) {
    var be = sac.de('beton'), vi = sac.de('vitrine'), en = sac.de('ens'), dv = sac.de('beton'), me = sac.de('metal'), cote, store = C(pris(r, ['#6a2e2a', '#2e4a44', '#35455e', '#8a7040', '#484848', '#a89878']));
    var pilier = style === 'hall' ? C('#b9b4aa') : col;
    for (cote = 0; cote < 4; cote++) {
      var F = cadre(cote, x0, z0, x1, z1), n = Math.max(1, Math.round(F.L / 42)), pas = F.L / n, i;
      for (i = 0; i < n; i++) {
        var a = i * pas + 2, b = (i + 1) * pas - 2, w = b - a, k = r();
        if (style !== 'hall' && k < 0.13) { quadUni(dv, F, a, TR, b, TR + 16.5, -1.4, C(pris(r, ['#8a8a84', '#5a6058', '#7a6850']))); for (var la = 2; la < 16; la += 2.6) mb(me, F, a, TR + la, b, TR + la + 0.7, -1.4, -0.9, C('#9a9a94')); continue; } // rideau baissé // rideau baissé
        var th = style === 'hall' ? 4 : THEMES[(r() * THEMES.length) | 0];
        vi.quad(pt(F, a, TR + 2, -1.6), pt(F, b, TR + 2, -1.6), pt(F, b, TR + 16.5, -1.6), pt(F, a, TR + 16.5, -1.6), 0, 0, w, 14.5, BLANC, null, th + Math.min(255, Math.floor(w)) / 256);
        mb(me, F, a, TR + 16.5, b, TR + 17.2, -1.8, -0.6, C('#3c3e3e')); mb(me, F, a + w * 0.62, TR + 2, a + w * 0.62 + 0.8, TR + 16.5, -1.7, -1, C('#3c3e3e'));
        mb(be, F, a, TR, b, TR + 2, -1.8, -0.2, C('#6a655c')); // soubassement
        if (style !== 'hall' && r() < 0.45) { var sc = r() < 0.7 ? store : C(pris(r, ['#7a3a2e', '#3a5a4a', '#b0a48a'])); var e = sac.de('beton').ech; be.quad(pt(F, a, TR + 14, 7), pt(F, b, TR + 14, 7), pt(F, b, TR + 18.6, 0.2), pt(F, a, TR + 18.6, 0.2), a / e, 0, b / e, 0.2, sc); quadUni(be, F, a, TR + 12.6, b, TR + 14, 7, sc); }
      }
      for (i = 0; i <= n; i++) { var u = i * pas; mb(be, F, Math.max(-0.6, u - 2.2), TR, Math.min(F.L + 0.6, u + 2.2), TR + 19, -1.8, 0.8, pilier); }
      mb(be, F, -0.8, TR + 17.2, F.L + 0.8, TR + 19.4, -1.8, 1.2, pilier);
      if (style === 'hall') mb(me, F, F.L * 0.36, TR + 17, F.L * 0.64, TR + 18.2, 0, 4.5, C('#6a6c6a'));
      else for (i = 0; i < n; i++) if (r() < 0.7) { var lw = Math.min(pas - 6, 36), m = (i + 0.5) * pas, o = place((r() * NOMS.length) | 0); O.image(en, F, o, m - lw / 2, TR + 19.5, m + lw / 2, TR + 19.5 + lw / 8, 1.3); }
    }
  }
  /* balcons filants : dalle et garde-corps à chaque étage, refends de séparation */
  function balcons(det, x0, z0, x1, z1, h0, h1, col, r) {
    var be = det.de('beton'), ga = det.de('garde'), nf = Math.max(1, Math.round((h1 - h0) / 20)), fh = (h1 - h0) / nf, cote, j, sail = 6, rail = C(r() < 0.5 ? '#d8d6ce' : '#54585a'), deux = r() < 0.5;
    for (cote = 0; cote < 4; cote++) {
      if (deux && cote % 2) continue;
      var F = cadre(cote, x0, z0, x1, z1), L = F.L - 3;
      for (j = 0; j < nf; j++) { var h = h0 + j * fh; if (h < TR + 22) continue; mb(be, F, 3, h - 1.4, L, h + 0.4, 0, sail, col, true); ga.quad(pt(F, 3, h + 0.4, sail - 0.3), pt(F, L, h + 0.4, sail - 0.3), pt(F, L, h + 7.4, sail - 0.3), pt(F, 3, h + 7.4, sail - 0.3), 0, 0, (L - 3) / 32, 1, rail); }
      for (j = 1; j < 3; j++) { var u = F.L * j / 3; mb(be, F, u - 0.6, h0 + 20, u + 0.6, h1, 0, sail - 0.5, col, true); }
    }
  }
  /* corniches, pilastres d'angle, descentes d'eau, climatiseurs */
  function reliefs(det, x0, z0, x1, z1, h0, h1, col, r, style) {
    var be = det.de('beton'), me = be, nf = Math.max(1, Math.round((h1 - h0) / 20)), fh = (h1 - h0) / nf, cote, j, i, pas = style === 'bandeaux' || style === 'pierre' ? 1 : style === 'verre' ? 4 : 2;
    var saillie = style === 'bandeaux' ? 2.6 : style === 'pierre' ? 1.8 : style === 'verre' ? 1 : 1.2, teint = style === 'brique' ? C('#b8ac98') : col;
    for (cote = 0; cote < 4; cote++) {
      var F = cadre(cote, x0, z0, x1, z1), nb = Math.max(1, Math.round(F.L / 20)), bw = F.L / nb;
      for (j = pas; j < nf; j += pas) { var h = h0 + j * fh; mb(be, F, -0.5, h - 0.9, F.L + 0.5, h + 0.9, 0, saillie, teint, true); }
      if (style === 'verre') for (i = 1; i < nb; i += 2) mb(me, F, i * bw - 0.35, h0, i * bw + 0.35, h1, 0, 1.4, C('#b4b8ba'), true);
      else if (style === 'bandeaux' || style === 'pierre') for (i = 0; i <= nb; i += 3) { var u = Math.min(F.L - 1.2, Math.max(1.2, i * bw)); mb(be, F, u - 1.4, h0, u + 1.4, h1, 0, saillie + 0.6, teint, true); }
      if (style === 'mur' || style === 'brique') {
        for (i = 0; i < nb; i++) for (j = 0; j < nf; j++) { if (r() > 0.09 || h0 + j * fh < TR + 20) continue; var um = (i + 0.5) * bw, hh = h0 + j * fh + 2; mb(me, F, um - 4, hh, um + 4, hh + 4.5, 0, 3.4, C('#b8b8b0')); }
        if (r() < 0.8) { var ud = r() < 0.5 ? 2.4 : F.L - 2.4; mb(me, F, ud - 0.6, h0, ud + 0.6, h1, 0, 1.3, C('#6c6a62'), true); }
        if (nb > 3 && r() < 0.3) { var ue = (1 + (r() * (nb - 1) | 0)) * bw; mb(be, F, ue - 2, h0, ue + 2, h1 + 3, 0, 2.6, teint, true); }
      }
    }
  }
  /* maisons : soubassement, porte, garage, débords de toit */
  function maison(sac, b, amb, r, x0, z0, x1, z1, h) {
    var be = sac.de('beton'), mat = amb === 'ponts' || amb === 'neige' || amb === 'lacs' && r() < 0.5 ? 'brique' : 'mur';
    var m = 10 + r() * 8, a = x0 + m, bb = z0 + m, c = x1 - m, d = z1 - m, he = Math.max(30, h), col = teinte(b.wall || '#c9c0b0', 0.92 + r() * 0.2), trim = C('#cfc9bc');
    murs(sac.de(mat), a, bb, c, d, TR, he, col, r());
    be.boite(a - 0.8, TR, bb - 0.8, c + 0.8, TR + 3, d + 0.8, C('#8c8578'), 63);
    var me = sac.de('metal'), dv = sac.de('beton'), F = cadre(0, a, bb, c, d), L = F.L, um = L * (0.3 + r() * 0.4);
    mb(be, F, um - 6, TR, um + 6, TR + 18, -0.5, 1, trim); quadUni(dv, F, um - 4.4, TR, um + 4.4, TR + 16, 1.2, C(pris(r, ['#6a4a38', '#3f5650', '#7a3a32', '#4a5468']))); mb(me, F, um + 2.6, TR + 8, um + 3.4, TR + 9, 1.2, 1.8, C('#b8a870'));
    mb(be, F, um - 10, TR + 19, um + 10, TR + 21, 0, 10, trim); mb(be, F, um - 9.5, TR, um - 8, TR + 19, 8.4, 9.9, trim); mb(be, F, um + 8, TR, um + 9.5, TR + 19, 8.4, 9.9, trim); mb(be, F, um - 11, TR, um + 11, TR + 1.6, 0, 11, C('#9a958a'));
    var G = cadre(1, a, bb, c, d); if (G.L > 34) { mb(be, G, G.L * 0.5 - 14, TR, G.L * 0.5 + 14, TR + 18, -0.5, 0.8, trim); quadUni(dv, G, G.L * 0.5 - 12.6, TR, G.L * 0.5 + 12.6, TR + 16.6, 1, C(pris(r, ['#b8b4a8', '#8a8478', '#d0cabb']))); }
    if (amb === 'desert' || amb === 'riviera' && b.kind === 'villa') {
      toiture(sac, a, bb, c, d, he, r, col); be.boite(a - 3, he * 0.55, d, c + 3, he * 0.55 + 2, d + 11, trim, 63);
    } else {
      var neige = amb === 'neige', hz = he + (neige ? 30 : 20), mz = (bb + d) / 2, o = 6, tu = sac.de('tuile'), ct = neige ? C('#e4eaf0') : teinte(b.roof || '#8a6a58', 0.85 + r() * 0.3), ec = (c - a + 2 * o) / 32, lg = Math.hypot(mz - bb + o, hz - he + 2) / 32;
      tu.quad([a - o, he - 2, d + o], [c + o, he - 2, d + o], [c + o, hz, mz], [a - o, hz, mz], 0, 0, ec, lg, ct);
      tu.quad([c + o, he - 2, bb - o], [a - o, he - 2, bb - o], [a - o, hz, mz], [c + o, hz, mz], 0, 0, ec, lg, ct);
      var sous = C('#8c8478'); be.quad([a - o, he - 2.6, d + o], [a - o, hz - 0.6, mz], [c + o, hz - 0.6, mz], [c + o, he - 2.6, d + o], 0, 0, 1, 1, sous); be.quad([c + o, he - 2.6, bb - o], [c + o, hz - 0.6, mz], [a - o, hz - 0.6, mz], [a - o, he - 2.6, bb - o], 0, 0, 1, 1, sous);
      be.boite(a - o, he - 3.4, d + o - 1, c + o, he - 1.6, d + o + 0.8, trim, 63); be.boite(a - o, he - 3.4, bb - o - 0.8, c + o, he - 1.6, bb - o + 1, trim, 63); // gouttières
      me.boite(a - o, hz - 0.8, mz - 1.4, c + o, hz + 0.8, mz + 1.4, C('#8a7a6a'));
      be.trig([a, he, d], [a, hz - 3, mz], [a, he, bb], col); be.trig([c, he, bb], [c, hz - 3, mz], [c, he, d], col);
      be.boite(a + 8, he, mz - 12, a + 16, hz + 8, mz - 4, C('#8a5a48')); be.boite(a + 7, hz + 8, mz - 13, a + 17, hz + 10, mz - 3, C('#6a6258'));
    }
  }
  function hangar(sac, b, r, x0, z0, x1, z1, h) {
    var be = sac.de('beton'), me = sac.de('metal'), dv = sac.de('beton'), col = teinte(b.wall || '#b8b8b0', 0.85 + r() * 0.3), toit = teinte(b.roof || '#8a8078', 0.9), i, cote;
    var a = x0 + 4, c = x1 - 4, d = z0 + 4, e = z1 - 4;
    murs(sac.de(r() < 0.3 ? 'brique' : 'tole'), a, d, c, e, TR, h, col);
    be.boite(a - 0.8, TR, d - 0.8, c + 0.8, TR + 6, e + 0.8, C('#9a958a'), 63);
    for (cote = 0; cote < 4; cote += 2) {
      var F = cadre(cote, a, d, c, e), n = Math.max(1, Math.floor(F.L / 70)), pas = F.L / n, ht = Math.min(h - TR - 6, 30);
      for (i = 0; i < n; i++) { var m = (i + 0.5) * pas; if (ht < 12) break; mb(me, F, m - 17, TR, m + 17, TR + ht + 2, -0.5, 0.9, C('#5a5c58')); quadUni(dv, F, m - 15.4, TR, m + 15.4, TR + ht, 1.1, C(pris(r, ['#8a8e8a', '#6a7a86', '#a08a60', '#7a5648']))); mb(be, F, m - 19, TR, m - 17.6, TR + 9, 1, 4, C('#c8a02c')); mb(be, F, m + 17.6, TR, m + 19, TR + 9, 1, 4, C('#c8a02c')); }
      for (i = 0; i <= n; i++) mb(me, F, Math.max(0, i * pas - 1.2), TR, Math.min(F.L, i * pas + 1.2), h, 0, 1.6, C('#6a6c68'), true);
    }
    if (r() < 0.5) {
      var k = Math.max(2, Math.round((c - a) / 60)), p = (c - a) / k, tl = sac.de('beton'), ti = sac.de('beton');
      for (i = 0; i < k; i++) { var u = a + i * p; tl.quad([u, h, e], [u + p, h + 16, e], [u + p, h + 16, d], [u, h, d], 0, 0, (e - d) / 64, p / 64, toit); me.quad([u + p, h, e], [u + p, h, d], [u + p, h + 16, d], [u + p, h + 16, e], 0, 0, 1, 1, C('#5a6c76')); ti.trig([u, h, e], [u + p, h, e], [u + p, h + 16, e], col); ti.trig([u + p, h, d], [u, h, d], [u + p, h + 16, d], col); }
    } else {
      toiture(sac, a, d, c, e, h, r, C('#8c8a82'));
    }
    if (r() < 0.4) { me.cyl(a - 1.5, d + 10, 2.4, 2.4, TR, h + 18, 8, C('#8c8880'), 1); }
  }
  /* un bâtiment de la ville ; det : lots du relief modelé, dessinés de près seulement */
  function batiment(sac, det, b, amb, r, haut) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, h = haut;
    if (b.kind === 'house' || b.kind === 'villa') return maison(sac, b, amb, r, x0, z0, x1, z1, h);
    if (b.kind === 'hangar') return hangar(sac, b, r, x0, z0, x1, z1, h);
    var tour = b.kind === 'tower', k = r(), jeu = STYLES[amb] || STYLES.metropole, style = jeu[k < 0.46 ? 0 : k < 0.76 ? 1 : 2];
    if (!tour && style === 'verre') style = jeu[0] === 'verre' ? jeu[1] : jeu[0];
    var col = style === 'verre' ? teinte(pris(r, ['#8fa0a8', '#7c94a0', '#a8a49a', '#8c9c94', '#6c7884']), 1.05) : style === 'brique' ? teinte(pris(r, ['#e8ddd2', '#d8c8c0', '#f0e6d6', '#c8b4a8']), 1.1) : teinte(b.wall || '#c9c0b0', 0.9 + r() * 0.22, amb === 'riviera' || amb === 'balneaire' || amb === 'port' ? 0.3 : 0.46);
    var rive = style === 'brique' || style === 'verre' ? C(pris(r, ['#b0a898', '#8c8a84', '#c4bcaa'])) : col, g = r(), m = 3, h0 = TR + 19.4;
    var lobby = tour && (style === 'verre' || style === 'bandeaux' || r() < 0.4);
    function corps(mx, ha, hb) { // un volume : murs et relief
      var a = x0 + mx, c = x1 - mx, d = z0 + mx, e = z1 - mx;
      murs(sac.de(style), a, d, c, e, ha, hb, col, g);
      reliefs(det, a, d, c, e, ha, hb, col, r, style);
      if (style === 'balcon') balcons(det, a, d, c, e, ha, hb, col, r);
    }
    commerce(sac, x0 + m, z0 + m, x1 - m, z1 - m, r, rive, lobby ? 'hall' : 'rue');
    sac.de('beton').boite(x0 + m - 1.6, h0 - 0.2, z0 + m - 1.6, x1 - m + 1.6, h0 + 0.8, z1 - m + 1.6, rive, 63);
    if (tour && h > 190 && r() < 0.6) { // tour en retraits
      var h1 = h * (0.55 + r() * 0.15), e = Math.min(b.w, b.h) * T * 0.16, a1 = x0 + m + 3, a2 = z0 + m + 3, b1 = x1 - m - 3, b2 = z1 - m - 3;
      corps(m + 3, h0, h1); toiture(sac, a1, a2, b1, b2, h1, r, rive);
      corps(m + 3 + e, h1, h); toiture(sac, a1 + e, a2 + e, b1 - e, b2 - e, h, r, rive);
      if (r() < 0.5) { sac.de('metal').cyl((x0 + x1) / 2, (z0 + z1) / 2, 2, 0.6, h, h + 46, 5, C('#c8ccd2'), 1); sac.de('lueur').boite((x0 + x1) / 2 - 1.5, h + 46, (z0 + z1) / 2 - 1.5, (x0 + x1) / 2 + 1.5, h + 49, (z0 + z1) / 2 + 1.5, C('#ff4040')); }
    } else { corps(m, h0, Math.max(h, h0 + 20)); toiture(sac, x0 + m, z0 + m, x1 - m, z1 - m, Math.max(h, h0 + 20), r, rive); }
    if (amb === 'neon' && h > 60) { // liserés de néon : arêtes et bandeau, l'identité de Neo Kyoto
      var tu = sac.de('lueur'), T1 = ['#ff3d9a', '#2fe6ff', '#b16cff', '#ffd23a', '#48ff9a'], c1 = C(T1[(r() * 5) | 0]), c2 = C(T1[(r() * 5) | 0]), yb = 34 + r() * (h - 52), e = 1.3;
      [[x0 + m, z0 + m], [x1 - m, z1 - m]].forEach(function (p) { tu.boite(p[0] - e, TR + 30, p[1] - e, p[0] + e, h, p[1] + e, c1); });
      [z0 + m, z1 - m].forEach(function (z) { tu.boite(x0 + m, yb, z - e, x1 - m, yb + 2.2, z + e, c2); }); [x0 + m, x1 - m].forEach(function (x) { tu.boite(x - e, yb, z0 + m, x + e, yb + 2.2, z1 - m, c2); });
    }
    if (amb === 'neon' && h > 60) { // enseignes lumineuses verticales
      var lu = sac.de('lueur'), me = sac.de('metal'), NEONS = ['#c84a80', '#3ab8c8', '#8a68c0', '#c8a040', '#48b880'], i;
      for (i = 0; i < 2; i++) { var F = cadre((r() * 4) | 0, x0 + m, z0 + m, x1 - m, z1 - m), u = 6 + r() * (F.L - 14), ht = 24 + r() * Math.min(60, h - 50); mb(me, F, u, TR + 24, u + 8, TR + 24 + ht, 0, 4, C('#262830')); for (var j = 0; j < ht - 8; j += 9) quadUni(lu, F, u + 1.5, TR + 28 + j, u + 6.5, TR + 33 + j, 4.3, C(NEONS[(i * 2 + (j / 9 | 0)) % 5 === 0 ? i : (i + 2) % 5])); }
    }
  }
  /* au loin : les mêmes matières, sans relief */
  function silhouette(sac, b, amb, h, r) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, petite = b.kind === 'house' || b.kind === 'villa', m = petite ? 20 : 9;
    var mat = b.kind === 'tower' && r() < 0.5 ? 'verre' : 'mur';
    var col = mat === 'verre' ? teinte('#8c9ca4') : amb === 'industrie' || amb === 'ponts' ? C('#b89484') : teinte(b.wall || '#c9c0b0', 0.95);
    if (h < 24) return;
    murs(sac.de(mat), x0 + m, z0 + m, x1 - m, z1 - m, TR, h - 3, col, r()); O.plan(sac.de('uni'), x0 + m, z0 + m, x1 - m, z1 - m, h - 3, C('#7c7870'));
  }

  return {
    M: M, ECH: ECH, U: U, murs: murs, acrotere: acrotere, batiment: batiment, silhouette: silhouette, teinte: teinte,
    OMBRE: { verre: 1, mur: 1, brique: 1, tole: 1, bandeaux: 1, balcon: 1, pierre: 1, beton: 1, uni: 1 },
    textures: [texEns],
    maj: function (nuit, v) { var h = v && v.st ? (v.st.clock / 60) % 24 : 12; U.nuit.value = nuit; U.hum.value = ctx.humide || 0; U.t.value = v && v.t ? v.t % 3600 : 0; U.part.value = nuit * (h > 17 ? 0.5 : h < 1.5 ? 0.36 : h < 5 ? 0.18 : 0.26); M.ens.emissive.setScalar(0.04 + nuit * 0.55); if (ctx.env && !ctx.scene.environment) M.metal.envMap = ctx.env; }
  };
};
