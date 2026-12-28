/* Grand Thune City 3D — la nature du monde continu : végétation, plages, massifs et grain du sol (utilisé par atlas-decor.js).
 * Tout est peint au chargement : un seul atlas découpé pour les feuillages (une matière, donc un appel de dessin par espèce et par
 * morceau), deux toiles de sol (herbe, sable) posées selon la position dans le monde, une toile de roche pour les montagnes. */
GTC3D.nature = function (ctx, O, opt) {
  'use strict';
  var THREE = ctx.THREE, C = O.C, Lot = O.Lot, alea = O.alea, PI = Math.PI, A = BetonAtlas, T = BetonVille.T, TR = ctx.TROTTOIR;
  var TERRE = opt.TERRE, clim = opt.clim;

  /* ====================================================================== l'atlas découpé (4 × 4 cases de 256) */
  var TAILLE = ctx.leger ? 512 : 1024;
  var FRONDE = 0, FRONDE_SECHE = 1, FEUILLES = 2, FLEURS = 3, BRANCHE = 4, BRANCHE_NEIGE = 5, ECORCE = 6, UNI = 7, PIN = 8, FEUILLU = 9, HERBES = 10, ALGUES = 11, TISSU = 12, PIN_NEIGE = 13, PALMIER_LOIN = 14, FLEURI = 15;
  var texAtlas = (function () {
    var c = O.toile(1024, 1024), g = c.getContext('2d'), r = alea(911);
    function dans(i, f) { g.save(); g.translate(i % 4 * 256, Math.floor(i / 4) * 256); g.beginPath(); g.rect(2, 2, 252, 252); g.clip(); f(); g.restore(); }
    function hsl(h, s, l) { return 'hsl(' + h.toFixed(0) + ',' + s.toFixed(0) + '%,' + l.toFixed(0) + '%)'; }
    function trait(x0, y0, x1, y1, l, col) { g.strokeStyle = col; g.lineWidth = l; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    function feuille(x, y, a, lg, la, col) { g.fillStyle = col; g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(lg * 0.45, -la, lg, 0); g.quadraticCurveTo(lg * 0.45, la, 0, 0); g.fill(); g.restore(); }
    /* palmes : nervure de gauche (attache) à droite (pointe), folioles serrées de part et d'autre */
    function fronde(h, s, l, trous) {
      for (var x = 8; x < 236; x += 5.2) {
        var k = x / 244, lg = 118 * Math.sin(Math.PI * (0.12 + k * 0.82)) + 16;
        [-1, 1].forEach(function (c) { if (r() < trous) return; var a = c * (1.12 - k * 0.62 + (r() - 0.5) * 0.16); feuille(x, 128, a, lg * (0.85 + r() * 0.25), 5.4, hsl(h + r() * 14 - 7, s + r() * 10, l + r() * 12 - 6 + (c < 0 ? 4 : -2))); });
      }
      trait(2, 128, 246, 128, 4.5, hsl(h - 22, s - 8, l + 10));
    }
    dans(FRONDE, function () { fronde(92, 42, 29, 0.04); });
    dans(FRONDE_SECHE, function () { fronde(36, 34, 40, 0.22); });
    /* bouquet de feuilles : des centaines de petites feuilles, sombres au fond, claires devant */
    function bouquet(h, s, l, fleurs) {
      var i, a, d, x, y;
      for (i = 0; i < 16; i++) { a = r() * 6.28; trait(128, 128, 128 + Math.cos(a) * 92 * r(), 128 + Math.sin(a) * 92 * r(), 2.2, '#4a3726'); }
      for (i = 0; i < 620; i++) {
        a = r() * 6.28; d = Math.pow(r(), 0.62) * 112; x = 128 + Math.cos(a) * d; y = 128 + Math.sin(a) * d * 0.94;
        var clair = i / 620 * 17 - 7 + (128 - y) / 18;
        feuille(x, y, a + (r() - 0.5) * 2.2, 13 + r() * 9, 6, fleurs && r() < 0.8 ? hsl(338 + r() * 16, 45 + r() * 20, 66 + clair * 0.8) : hsl(h + r() * 22 - 11, s + r() * 12 - 6, l + clair + r() * 6));
      }
    }
    dans(FEUILLES, function () { bouquet(94, 38, 28); });
    dans(FLEURS, function () { bouquet(94, 30, 30, true); });
    function branche(neige) {
      for (var x = 6; x < 238; x += 4) {
        var k = x / 244, lg = 104 * (1 - k * 0.82) + 14;
        [-1, 1].forEach(function (c) { for (var n = 0; n < 3; n++) { var a = c * (0.5 + r() * 0.75), L = lg * (0.55 + r() * 0.5); trait(x, 128 + c * 2, x + Math.cos(a) * L, 128 + Math.sin(a) * L, 2.6, neige && r() < (c < 0 ? 0.75 : 0.25) ? hsl(206, 25, 82 + r() * 14) : hsl(128 + r() * 34, 24 + r() * 14, 16 + r() * 17)); } });
      }
      trait(2, 128, 240, 128, 4, neige ? '#dde6ec' : '#3d3022');
    }
    dans(BRANCHE, function () { branche(false); });
    dans(BRANCHE_NEIGE, function () { branche(true); });
    /* écorce : anneaux et fibres, en gris brun */
    dans(ECORCE, function () {
      g.fillStyle = '#a59886'; g.fillRect(0, 0, 256, 256);
      for (var y = 0; y < 256; y += 21) { g.fillStyle = 'rgba(40,30,20,0.42)'; g.fillRect(0, y, 256, 5); g.fillStyle = 'rgba(235,225,205,0.25)'; g.fillRect(0, y + 5, 256, 4); }
      for (var i = 0; i < 700; i++) { var x = r() * 256, y2 = r() * 256; trait(x, y2, x + r() * 4 - 2, y2 + 8 + r() * 22, 1.6, r() < 0.6 ? 'rgba(45,34,24,0.45)' : 'rgba(230,220,200,0.32)'); }
    });
    dans(UNI, function () { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); });
    /* arbres entiers, pour les pentes au loin */
    function pin(neige) {
      trait(128, 250, 128, 180, 9, '#3a2c1e');
      g.fillStyle = neige ? '#4d6660' : '#1d2f22'; g.beginPath(); g.moveTo(128, 16); g.lineTo(190, 215); g.lineTo(66, 215); g.fill();
      for (var i = 0; i < 560; i++) { var k = r(), y = 228 - k * 214, demi = (1 - k) * 88 + 5, x = 128 + (r() * 2 - 1) * demi, c = x < 128 ? -1 : 1; trait(x, y, x + c * (5 + r() * 12), y + 4 + r() * 9, 4.5, neige && r() < 0.42 ? hsl(205, 22, 78 + r() * 16) : hsl(132 + r() * 30, 24 + r() * 12, 14 + r() * 14 + k * 7)); }
    }
    dans(PIN, function () { pin(false); });
    dans(PIN_NEIGE, function () { pin(true); });
    function houppier(fleurs) {
      trait(128, 252, 128, 150, 11, '#46342a');
      g.fillStyle = fleurs ? '#a8607a' : '#33461f'; g.beginPath(); g.ellipse(128, 108, 78, 62, 0, 0, 6.3); g.fill();
      for (var i = 0; i < 700; i++) { var a = r() * 6.28, d = Math.sqrt(r()), x = 128 + Math.cos(a) * d * 108, y = 108 + Math.sin(a) * d * 90 * (0.8 + 0.3 * r()); feuille(x, y, r() * 6.28, 14 + r() * 8, 7, fleurs ? hsl(338 + r() * 16, 45 + r() * 20, 58 + r() * 14 + (170 - y) / 10) : hsl(84 + r() * 34, 30 + r() * 14, 20 + r() * 10 + (170 - y) / 12)); }
    }
    dans(FEUILLU, function () { houppier(false); });
    dans(FLEURI, function () { houppier(true); });
    dans(PALMIER_LOIN, function () {
      g.strokeStyle = '#6e604e'; g.lineWidth = 11; g.beginPath(); g.moveTo(112, 254); g.quadraticCurveTo(112, 160, 132, 76); g.stroke();
      for (var i = 0; i < 15; i++) {
        var a = -Math.PI / 2 + (i - 7) * 0.4 + (r() - 0.5) * 0.3, L = 78 + r() * 34, ex = 132 + Math.cos(a) * L, ey = 76 + Math.sin(a) * L * 0.6 + Math.abs(i - 7) * 8 + 12, mx = 132 + Math.cos(a) * L * 0.5, my = 76 + Math.sin(a) * L * 0.7 - 16;
        var col = hsl(i > 12 || i < 2 ? 52 : 90 + r() * 16, 40, 27 + r() * 10);
        for (var k = 0.12; k <= 1; k += 0.07) { var x = (1 - k) * (1 - k) * 132 + 2 * k * (1 - k) * mx + k * k * ex, y = (1 - k) * (1 - k) * 76 + 2 * k * (1 - k) * my + k * k * ey, lg = 26 * Math.sin(Math.PI * (0.15 + k * 0.8)); trait(x, y, x + Math.cos(a) * 6 - 4, y + lg * 0.8, 6, col); trait(x, y, x + Math.cos(a) * 6 + 4, y - lg * 0.35, 6, col); }
      }
    });
    dans(HERBES, function () {
      for (var i = 0; i < 190; i++) { var x = 128 + (r() - 0.5) * 170, h = 70 + r() * 150 * (1 - Math.abs(x - 128) / 150), p = (x - 128) * 0.55 + (r() - 0.5) * 60, col = r() < 0.25 ? hsl(46, 34, 52 + r() * 14) : hsl(70 + r() * 36, 28 + r() * 16, 28 + r() * 20); g.strokeStyle = col; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, 254); g.quadraticCurveTo(x + p * 0.2, 254 - h * 0.7, x + p, 254 - h); g.stroke(); }
    });
    dans(ALGUES, function () {
      for (var i = 0; i < 900; i++) { var a = r() * 6.28, d = Math.pow(r(), 0.8), x = 128 + Math.cos(a) * d * 122, y = 128 + Math.sin(a) * d * 74, b = r() * 6.28; if (r() < 0.93) trait(x, y, x + Math.cos(b) * (6 + r() * 16), y + Math.sin(b) * (6 + r() * 16), 2 + r() * 3, hsl(20 + r() * 24, 34 + r() * 20, 18 + r() * 24)); else { g.fillStyle = r() < 0.5 ? '#e8e2d4' : '#8d8a80'; g.beginPath(); g.arc(x, y, 2 + r() * 3.5, 0, 6.3); g.fill(); } }
    });
    dans(TISSU, function () { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#b9b9b9'; for (var x = 20; x < 256; x += 56) g.fillRect(x, 0, 22, 256); for (var i = 0; i < 900; i++) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(r() * 256, r() * 256, 3, 3); } });

    var d = c;
    if (TAILLE !== 1024) { d = O.toile(TAILLE, TAILLE); d.getContext('2d').drawImage(c, 0, 0, TAILLE, TAILLE); }
    /* les pixels vides prennent la couleur moyenne de leur case : sinon les bords découpés virent au noir de loin */
    var px = d.getContext('2d').getImageData(0, 0, TAILLE, TAILLE).data, data = new Uint8Array(px), cote = TAILLE / 4, i, x, y;
    for (i = 0; i < 16; i++) {
      var x0 = i % 4 * cote, y0 = Math.floor(i / 4) * cote, R = 0, G = 0, B = 0, n = 0, k;
      for (y = y0; y < y0 + cote; y++) for (x = x0; x < x0 + cote; x++) { k = (y * TAILLE + x) * 4; if (data[k + 3] > 180) { R += data[k]; G += data[k + 1]; B += data[k + 2]; n++; } }
      if (!n) continue;
      for (y = y0; y < y0 + cote; y++) for (x = x0; x < x0 + cote; x++) { k = (y * TAILLE + x) * 4; if (data[k + 3] < 40) { data[k] = R / n; data[k + 1] = G / n; data[k + 2] = B / n; } }
    }
    var t = new THREE.DataTexture(data, TAILLE, TAILLE, THREE.RGBAFormat);
    /* niveaux réduits calculés ici : l'opacité y est renforcée, sinon les feuillages s'évaporent au loin */
    var niveaux = [{ data: data, width: TAILLE, height: TAILLE }], src = data, w = TAILLE, niv = 0;
    while (w > 1) {
      var m = w >> 1, out = new Uint8Array(m * m * 4), pleine = new Uint8Array(m * m * 4); niv++;
      for (y = 0; y < m; y++) for (x = 0; x < m; x++) for (var k2 = 0; k2 < 4; k2++) pleine[(y * m + x) * 4 + k2] = (src[(2 * y * w + 2 * x) * 4 + k2] + src[(2 * y * w + 2 * x + 1) * 4 + k2] + src[((2 * y + 1) * w + 2 * x) * 4 + k2] + src[((2 * y + 1) * w + 2 * x + 1) * 4 + k2]) / 4;
      out.set(pleine); var gain = 1 + Math.min(niv, 5) * 0.24; for (x = 3; x < out.length; x += 4) out[x] = Math.min(255, out[x] * gain);
      niveaux.push({ data: out, width: m, height: m }); src = pleine; w = m;
    }
    t.mipmaps = niveaux;
    t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = false; t.anisotropy = O.aniso; t.needsUpdate = true;
    return t;
  })();

  /* Feuillage éclairé de la même façon des deux côtés : les cartes portent des normales « rondes », celles du houppier. */
  var matFeuille = new THREE.MeshLambertMaterial({ map: texAtlas, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.36 });
  matFeuille.onBeforeCompile = function (s) { s.fragmentShader = s.fragmentShader.replace(/\( gl_FrontFacing \)/g, '( true )'); };
  matFeuille.customProgramCacheKey = function () { return 'gtc-feuille'; };
  var matOmbre = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: texAtlas, alphaTest: 0.36, side: THREE.DoubleSide });

  /* ====================================================================== outils de modelage */
  function uv(i, s, t) { return [(i % 4 + 0.012 + s * 0.976) / 4, (Math.floor(i / 4) + 0.012 + t * 0.976) / 4]; }
  /* Carte découpée a,b,c,d ; coins de la case donnés dans le même ordre ; centre (facultatif) : normales tournées depuis ce point. */
  function carte(l, a, b, c, d, i, col, centre, st) {
    var s = st || [[0, 1], [1, 1], [1, 0], [0, 0]];
    l.quadUV(a, b, c, d, uv(i, s[0][0], s[0][1]), uv(i, s[1][0], s[1][1]), uv(i, s[2][0], s[2][1]), uv(i, s[3][0], s[3][1]), col);
    if (!centre) return;
    var q = [a, b, c, d], n = l.n.length - 12, k;
    for (k = 0; k < 4; k++) { var x = q[k][0] - centre[0], y = q[k][1] - centre[1], z = q[k][2] - centre[2], m = Math.hypot(x, y, z) || 1; l.n[n + k * 3] = x / m; l.n[n + k * 3 + 1] = y / m * 0.75 + 0.35; l.n[n + k * 3 + 2] = z / m; }
  }
  /* Tronc ou branche : anneaux de centres pts et de rayons ray, habillés d'une case de l'atlas. */
  function tube(l, pts, ray, n, i, col) {
    function pt(k, a) { var p = pts[k], R = ray[k]; return [p[0] + Math.cos(a) * R, p[1], p[2] + Math.sin(a) * R]; }
    for (var k = 0; k + 1 < pts.length; k++) for (var j = 0; j < n; j++) {
      var a = -j / n * 2 * PI, b = -(j + 1) / n * 2 * PI;
      carte(l, pt(k, a), pt(k, b), pt(k + 1, b), pt(k + 1, a), i, col, null, [[j / n, 1], [(j + 1) / n, 1], [(j + 1) / n, 0], [j / n, 0]]);
      var m = l.n.length - 12, q = [a, b, b, a], v; for (v = 0; v < 4; v++) { l.n[m + v * 3] = Math.cos(q[v]); l.n[m + v * 3 + 1] = 0.15; l.n[m + v * 3 + 2] = Math.sin(q[v]); }
    }
  }
  /* Formes pleines (boîtes, cylindres) : toute la surface prend la case blanche. */
  function solide(l, f) { var n = l.u.length, m = uv(UNI, 0.5, 0.5); f(); for (var k = n; k < l.u.length; k += 2) { l.u[k] = m[0]; l.u[k + 1] = m[1]; } }
  function ton(col, k) { return [col[0] * k, col[1] * k, col[2] * k]; }
  var BLANC = [1, 1, 1];

  function geometrie(l) {
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(l.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(l.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(l.c, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(l.i), 1)); g.computeBoundingSphere(); return g;
  }
  function modele(f) { var l = new Lot(64); f(l, alea(31)); return geometrie(l); }

  /* ---------- les espèces ---------- */
  function palmier(l, r) {
    var pts = [], ray = [], k, i, H = 70;
    for (k = 0; k <= 5; k++) { var t = k / 5; pts.push([9 * t * t - 1.5 * Math.sin(t * PI), H * t, 2 * Math.sin(t * PI * 1.3)]); ray.push(k ? 2.6 - 1.1 * t : 3.6); }
    tube(l, pts, ray, 5, ECORCE, C('#9a8a76'));
    var tete = pts[5], cx = tete[0], cy = tete[1], cz = tete[2];
    tube(l, [[cx, cy - 2, cz], [cx, cy + 3, cz], [cx, cy + 8, cz]], [2.2, 2.6, 0.6], 5, UNI, C('#6c7a3a'));
    for (i = 0; i < 15; i++) {
      var seche = i >= 13, a = i * 2.39996 + r() * 0.3, monte = seche ? -0.5 : i < 4 ? 1.05 - r() * 0.2 : 0.55 - (i - 4) * 0.075 + r() * 0.15, L = seche ? 22 : i < 4 ? 26 : 35 + r() * 6, chute = seche ? 0.45 : 0.55 + r() * 0.3, large = seche ? 6 : 10;
      var dx = Math.cos(a), dz = Math.sin(a), av = null, seg = 3;
      for (k = 0; k <= seg; k++) {
        var u = k / seg, d = L * u * Math.cos(monte * (1 - u * 0.6)), y = cy + 4 + L * (Math.sin(monte) * u - chute * u * u), w = large * (k === seg ? 0.55 : 1);
        var p = [cx + dx * d, y, cz + dz * d], pli = w * 0.34;
        var q = { g: [p[0] + dz * w, y - pli, p[2] - dx * w], m: p, d: [p[0] - dz * w, y - pli, p[2] + dx * w], u: u };
        if (av) {
          var col = ton(seche ? BLANC : C('#e6f0d0'), seche ? 0.8 : 0.82 + r() * 0.3), ctr = [cx + dx * L * 0.3, cy - 14, cz + dz * L * 0.3], cel = seche ? FRONDE_SECHE : FRONDE;
          carte(l, av.g, q.g, q.m, av.m, cel, col, ctr, [[av.u, 0], [u, 0], [u, 0.5], [av.u, 0.5]]);
          carte(l, av.m, q.m, q.d, av.d, cel, col, ctr, [[av.u, 0.5], [u, 0.5], [u, 1], [av.u, 1]]);
        }
        av = q;
      }
    }
    for (i = 0; i < 3; i++) { var b = i * 2.1; solide(l, function () { l.boule(cx + Math.cos(b) * 2.8, cy - 1, cz + Math.sin(b) * 2.8, 2, 2.4, 2, 4, 2, C('#5d5020')); }); }
  }
  /* Une carte de bouquet, orientée au hasard, autour d'un point. */
  function bouquet(l, r, p, demi, cel, col, centre) {
    var a = r() * 6.28, b = (r() - 0.5) * 2.2, ux = Math.cos(a) * demi, uz = Math.sin(a) * demi, vx = -Math.sin(a) * Math.sin(b) * demi, vy = Math.cos(b) * demi, vz = Math.cos(a) * Math.sin(b) * demi;
    carte(l, [p[0] - ux - vx, p[1] - vy, p[2] - uz - vz], [p[0] + ux - vx, p[1] - vy, p[2] + uz - vz], [p[0] + ux + vx, p[1] + vy, p[2] + uz + vz], [p[0] - ux + vx, p[1] + vy, p[2] - uz + vz], cel, col, centre);
  }
  function arbre(cel, teinte) {
    return function (l, r) {
      var bois = C('#6a5545'), i;
      tube(l, [[0, 0, 0], [0.4, 9, 0.2], [0, 22, 0]], [3.6, 2.4, 1.8], 5, ECORCE, bois);
      [[11, 36, 4], [-10, 34, 7], [-2, 40, -11]].forEach(function (b) { tube(l, [[0, 17, 0], b], [1.7, 0.5], 3, ECORCE, bois); });
      var centre = [0, 35, 0];
      for (i = 0; i < 34; i++) {
        var a = i * 2.39996, y = 1 - (i + 0.5) / 34 * 1.7, q = Math.sqrt(Math.max(0, 1 - y * y)), k = 0.55 + r() * 0.45;
        var p = [Math.cos(a) * q * 20 * k, 36 + y * 15 * k, Math.sin(a) * q * 20 * k];
        bouquet(l, r, p, 8.8 + r() * 3.5, cel, ton(teinte, 0.62 + 0.42 * (y + 1) / 2 * (0.6 + k * 0.4) + r() * 0.12), centre);
      }
    };
  }
  function conifere(neige) {
    return function (l, r) {
      var i, j, cel = neige ? BRANCHE_NEIGE : BRANCHE, clair = neige ? BLANC : C('#d4e2d0');
      tube(l, [[0, 0, 0], [0, 30, 0], [0, 62, 0]], [2.8, 1.8, 0.3], 4, ECORCE, C('#5a483a'));
      for (i = 0; i < 7; i++) {
        var t = i / 7, y = 11 + t * 52, L = 21 * (1 - t * 0.86) + 3, col = ton(clair, 0.6 + t * 0.4 + r() * 0.15);
        for (j = 0; j < 4; j++) {
          var a = j / 4 * 6.283 + i * 1.7 + r() * 0.4, dx = Math.cos(a), dz = Math.sin(a), w = L * 0.6, bas = y - L * 0.34;
          var o = [0, y + 1, 0], e = [dx * L, bas, dz * L], og = [dz * w * 0.5, y - 2.5, -dx * w * 0.5], od = [-dz * w * 0.5, y - 2.5, dx * w * 0.5], eg = [e[0] + dz * w, bas - 2.5, e[2] - dx * w], ed = [e[0] - dz * w, bas - 2.5, e[2] + dx * w], ctr = [0, y - 18, 0];
          carte(l, og, eg, e, o, cel, col, ctr, [[0, 0], [1, 0], [1, 0.5], [0, 0.5]]);
          carte(l, o, e, ed, od, cel, col, ctr, [[0, 0.5], [1, 0.5], [1, 1], [0, 1]]);
        }
      }
      for (j = 0; j < 3; j++) { var b = j * 1.047, x = Math.cos(b) * 13, z = Math.sin(b) * 13; carte(l, [-x, 6, -z], [x, 6, z], [x, 68, z], [-x, 68, -z], neige ? PIN_NEIGE : PIN, ton(clair, 0.62), [0, 30, 0]); }
    };
  }
  /* Arbre au loin : deux cartes croisées. */
  function lointain(cel, larg, haut) {
    return function (l) { for (var j = 0; j < 2; j++) { var x = j ? 0 : larg / 2, z = j ? larg / 2 : 0; carte(l, [-x, -2, -z], [x, -2, z], [x, haut, z], [-x, haut, -z], cel, BLANC, [0, haut * 0.35, 0]); } };
  }
  function buisson(l, r) {
    for (var i = 0; i < 11; i++) { var a = i * 2.39996, d = i < 3 ? 1.5 : 7 + r() * 3; bouquet(l, r, [Math.cos(a) * d, 3 + r() * (i < 3 ? 7 : 3), Math.sin(a) * d], 4.5 + r() * 2.5, FEUILLES, ton(C('#e2ecd0'), 0.6 + r() * 0.45), [0, 0, 0]); }
  }
  function touffe(l, r) {
    for (var i = 0; i < 7; i++) {
      var a = r() * 3.14, x = (r() - 0.5) * 20, z = (r() - 0.5) * 20, w = 4 + r() * 3, h = 5 + r() * 5, ux = Math.cos(a) * w, uz = Math.sin(a) * w;
      carte(l, [x - ux, -0.5, z - uz], [x + ux, -0.5, z + uz], [x + ux, h, z + uz], [x - ux, h, z - uz], HERBES, ton(BLANC, 0.8 + r() * 0.35), [x, -12, z]);
    }
  }
  /* Saguaro : colonnes côtelées aux bouts arrondis. */
  function cactus(l) {
    var v = C('#56703f');
    function colonne(pts, R) {
      var n = pts.length, ray = pts.map(function (p, k) { return k === n - 1 ? R * 0.2 : k === n - 2 ? R * 0.78 : R; });
      function pt(k, j) { var a = -j / 12 * 2 * PI, q = ray[k] * (j % 2 ? 0.82 : 1.06); return [pts[k][0] + Math.cos(a) * q, pts[k][1], pts[k][2] + Math.sin(a) * q]; }
      for (var k = 0; k + 1 < n; k++) for (var j = 0; j < 12; j++) carte(l, pt(k, j), pt(k, j + 1), pt(k + 1, j + 1), pt(k + 1, j), UNI, ton(v, j % 2 ? 0.95 : 1.2), [pts[k][0], pts[k][1] - 2, pts[k][2]]);
    }
    colonne([[0, 0, 0], [0, 18, 0], [0, 35, 0], [0, 39, 0]], 4);
    colonne([[2, 14, 0], [9, 16, 0], [10, 22, 0], [10, 29, 0], [10, 31.5, 0]], 2.5);
    colonne([[-2, 9, 0], [-8.5, 11, 0.5], [-9, 17, 0.5], [-9, 22, 0.5], [-9, 24.5, 0.5]], 2.4);
  }
  /* Bloc de roche : sphère cabossée, à facettes. */
  function rocher(l, r) {
    function roc(cx, cz, R, h) {
      var n = 6, m = 3, P = [], i, j;
      for (j = 0; j <= m; j++) for (P.push([]), i = 0; i < n; i++) { var t = j / m * PI * 0.62, a = -i / n * 6.283 + j * 0.3, q = 0.72 + r() * 0.5; P[j].push([cx + Math.sin(t) * Math.cos(a) * R * q, Math.cos(t) * h * (0.8 + r() * 0.35) - (j === m ? 1.5 : 0), cz + Math.sin(t) * Math.sin(a) * R * q]); }
      P[0] = P[0].map(function () { return [cx, h, cz]; });
      for (j = 0; j < m; j++) for (i = 0; i < n; i++) carte(l, P[j + 1][i], P[j + 1][(i + 1) % n], P[j][(i + 1) % n], P[j][i], UNI, ton(C('#968c80'), 0.7 + r() * 0.5));
    }
    roc(0, 0, 10, 8); roc(9, 4, 5, 4.5);
  }
  /* ---------- la plage ---------- */
  function parasol(a, b) {
    return function (l) {
      solide(l, function () { l.cyl(0, 0, 0.6, 0.6, 0, 22, 5, C('#c9c4b8'), 0); l.boule(0, 25.4, 0, 0.9, 1.1, 0.9, 5, 3, C('#c9c4b8')); });
      for (var i = 0; i < 12; i++) {
        var p = i / 12 * 6.283, q = (i + 1) / 12 * 6.283, col = C(i % 2 ? a : b), R = 15;
        var p0 = [Math.cos(p) * R, 19.5, Math.sin(p) * R], p1 = [Math.cos(q) * R, 19.5, Math.sin(q) * R], m0 = [p0[0] * 0.55, 23.4, p0[2] * 0.55], m1 = [p1[0] * 0.55, 23.4, p1[2] * 0.55];
        carte(l, p0, p1, m1, m0, UNI, col, [0, 8, 0]); carte(l, m0, m1, [0, 25, 0], [0, 25, 0], UNI, col, [0, 8, 0]);
        carte(l, [p0[0], 17.8, p0[2]], [p1[0], 17.8, p1[2]], p1, p0, UNI, ton(col, 0.85), [0, 16, 0]);
      }
    };
  }
  function transat(l) {
    var bois = C('#b9a78a'), toileC = C('#e8e4da');
    solide(l, function () { [-4, 4].forEach(function (x) { l.boite(x - 0.5, 2.6, -9, x + 0.5, 3.4, 8, bois); l.boite(x - 0.5, 0, -8, x + 0.5, 2.6, -7, bois); l.boite(x - 0.5, 0, 6, x + 0.5, 2.6, 7, bois); l.barre([x, 3, -5], [x, 10, -11], 0.45, bois); }); });
    carte(l, [-3.6, 3.6, 8], [3.6, 3.6, 8], [3.6, 3.6, -5], [-3.6, 3.6, -5], TISSU, toileC);
    carte(l, [-3.6, 3.6, -5], [3.6, 3.6, -5], [3.6, 10.2, -11], [-3.6, 10.2, -11], TISSU, toileC);
  }
  function serviette(l) { carte(l, [-5, 0.35, 10], [5, 0.35, 10], [5, 0.35, -10], [-5, 0.35, -10], TISSU, BLANC); }
  function algues(l) { carte(l, [-16, 0.3, 10], [16, 0.3, 10], [16, 0.3, -10], [-16, 0.3, -10], ALGUES, BLANC); }

  var ESPECES = {
    palmier: modele(palmier), sapin: modele(conifere(false)), enneige: modele(conifere(true)),
    feuillu: modele(arbre(FEUILLES, C('#e8f0d8'))), cerisier: modele(arbre(FLEURS, BLANC)),
    cactus: modele(cactus), buisson: modele(buisson), rocher: modele(rocher), touffe: modele(touffe),
    loinPin: modele(lointain(PIN, 40, 68)), loinNeige: modele(lointain(PIN_NEIGE, 40, 68)), loinFeuillu: modele(lointain(FEUILLU, 46, 54)),
    loinPalmier: modele(lointain(PALMIER_LOIN, 74, 90)), loinFleurs: modele(lointain(FLEURI, 44, 50)),
    parasolR: modele(parasol('#d9698f', '#eee7dc')), parasolB: modele(parasol('#2f93a6', '#3aa4b4')), parasolJ: modele(parasol('#d8a63a', '#e5bc55')),
    transat: modele(transat), serviette: modele(serviette), algues: modele(algues)
  };
  var SANS_OMBRE = { touffe: 1, serviette: 1, algues: 1, loinPin: 1, loinNeige: 1, loinFeuillu: 1 };
  /* Au-delà d'une courte distance : deux cartes croisées à la place du modèle, et les menus objets disparaissent. */
  var AU_LOIN = { palmier: 'loinPalmier', sapin: 'loinPin', enneige: 'loinNeige', feuillu: 'loinFeuillu', cerisier: 'loinFleurs', touffe: '', algues: '', serviette: '', buisson: '', rocher: '', transat: '' };
  var SERVIETTES = ['#d96a8a', '#3a8aa8', '#e0b44a', '#6aa87a', '#c4523a', '#e8e4da', '#7a62a8'];
  var VERGE = { desert: ['cactus', 'rocher', 'rocher', 'buisson'], neige: ['enneige', 'enneige', 'sapin', 'rocher'], sud: ['palmier', 'palmier', 'buisson', 'feuillu', 'touffe'], vert: ['feuillu', 'sapin', 'buisson', 'feuillu', 'touffe'] };

  /* ---------- planter puis verser : un maillage instancié par espèce ---------- */
  var mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), vUp = new THREE.Vector3(0, 1, 0), vP = new THREE.Vector3(), vS = new THREE.Vector3(), coul = new THREE.Color();
  function Bois() { this.l = {}; }
  Bois.prototype.planter = function (e, x, z, ech, tour, h) { (this.l[e] || (this.l[e] = [])).push(x, h || 0, z, ech, tour); };
  /* Un maillage instancié autour du point (ox, oz). */
  function semer(e, a, ox, oz, ombre) {
    var n = a.length / 5, base = ESPECES[e], g = new THREE.BufferGeometry(), k, ray = 0;
    ['position', 'normal', 'uv', 'color'].forEach(function (nom) { g.setAttribute(nom, base.getAttribute(nom)); }); g.setIndex(base.getIndex());
    var m = new THREE.InstancedMesh(g, matFeuille, n), hm = 0;
    for (k = 0; k < n; k++) {
      var x = a[k * 5], z = a[k * 5 + 2], s = a[k * 5 + 3], v = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, w = v * 7.13 % 1;
      quat.setFromAxisAngle(vUp, a[k * 5 + 4]); vP.set(x - ox, a[k * 5 + 1], z - oz); vS.set(s, s * (0.86 + w * 0.3), s); mat4.compose(vP, quat, vS); m.setMatrixAt(k, mat4); ray = Math.max(ray, Math.hypot(x - ox, z - oz)); hm = Math.max(hm, a[k * 5 + 1]);
      if (e === 'serviette') coul.set(SERVIETTES[(v * SERVIETTES.length) | 0]).convertSRGBToLinear(); else coul.setRGB(0.84 + v * 0.26, 0.86 + w * 0.2, 0.84 + v * 0.14);
      m.setColorAt(k, coul);
    }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, hm / 2, 0), Math.hypot(ray, hm / 2) + 110);
    m.castShadow = !!ombre && !SANS_OMBRE[e]; m.receiveShadow = e === 'serviette' || e === 'algues'; m.customDepthMaterial = matOmbre; return m;
  }
  Bois.prototype.verser = function (groupe, ombre) {
    for (var e in this.l) {
      var a = this.l[e], x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, k;
      for (k = 0; k < a.length; k += 5) { x0 = Math.min(x0, a[k]); x1 = Math.max(x1, a[k]); z0 = Math.min(z0, a[k + 2]); z1 = Math.max(z1, a[k + 2]); }
      var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ray = Math.hypot(x1 - x0, z1 - z0) / 2, pres = semer(e, a, cx, cz, ombre), loin = AU_LOIN[e];
      if (loin === undefined) { pres.position.set(cx, 0, cz); pres.updateMatrix(); groupe.add(pres); continue; }
      var lod = new THREE.LOD(); lod.position.set(cx, 0, cz);
      lod.addLevel(pres, 0); lod.addLevel(loin ? semer(loin, a, cx, cz, false) : new THREE.Object3D(), ray * 0.75 + (loin ? 520 : 900)); groupe.add(lod);
    }
  };

  /* ====================================================================== le sol : herbe et sable selon la teinte */
  function solToile(graine, sable) {
    var n = 512, c = O.toile(n, n), r = alea(graine), g = O.matiere(c, sable ? '#dcd6ca' : '#c6c9b6', sable ? 0.22 : 0.62, sable ? 0.16 : 0.2, sable ? 6 : 8, r), i, x, y;
    function partout(x, y, f) { f(x, y); if (x < 16) f(x + n, y); if (x > n - 16) f(x - n, y); if (y < 16) f(x, y + n); if (y > n - 16) f(x, y - n); }
    if (sable) {
      for (i = 0; i < 1400; i++) partout(r() * n, r() * n, (function (w, h, a, o) { return function (x, y) { g.fillStyle = 'rgba(105,85,62,' + o + ')'; g.beginPath(); g.ellipse(x, y, w, h, a, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,250,240,0.3)'; g.beginPath(); g.ellipse(x, y + h, w, h * 0.5, a, 0, 6.3); g.fill(); }; })(1.5 + r() * 5, 1 + r() * 3, r() * 3, (0.08 + r() * 0.16).toFixed(2)));
      for (i = 0; i < 500; i++) { g.fillStyle = r() < 0.6 ? 'rgba(90,66,44,0.55)' : 'rgba(255,252,244,0.75)'; g.fillRect(r() * n, r() * n, 1 + r() * 2.5, 1 + r() * 2); }
    } else {
      for (i = 0; i < 5200; i++) partout(r() * n, r() * n, (function (dx, dy, col) { return function (x, y) { g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); }; })((r() - 0.5) * 9, -3 - r() * 9, r() < 0.42 ? 'rgba(55,68,30,0.5)' : r() < 0.7 ? 'rgba(232,238,190,0.55)' : r() < 0.88 ? 'rgba(198,170,104,0.55)' : 'rgba(40,46,28,0.4)'));
      for (i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(122,96,70,0.35)' : 'rgba(240,238,222,0.45)'; g.beginPath(); g.arc(r() * n, r() * n, 0.8 + r() * 2.4, 0, 6.3); g.fill(); }
    }
    return O.texture(c, true);
  }
  var texHerbe = solToile(601, false), texSable = solToile(602, true);
  function monde(s, apres) {
    s.vertexShader = 'varying vec3 vMonde;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vMonde = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    s.fragmentShader = 'varying vec3 vMonde;\n' + s.fragmentShader.replace('#include <map_fragment>', apres);
  }
  /* Remplace la toile grise du sol : l'herbe là où la teinte est verte, le sable là où elle tire sur le rouge, et de grandes plaques. */
  function habillerSol(m) {
    m.map = texHerbe; m.needsUpdate = true;
    m.onBeforeCompile = function (s) {
      s.uniforms.gtcSable = { value: texSable };
      monde(s, [
        'vec2 pm = vMonde.xz + vMonde.yy;',
        'float sec = step( vColor.g * 1.02, vColor.r );',
        'vec3 tHerbe = mapTexelToLinear( texture2D( map, pm / 190.0 ) ).rgb, tSable = mapTexelToLinear( texture2D( gtcSable, pm / 240.0 ) ).rgb;',
        'float grand = texture2D( map, pm.yx / 2300.0 ).g, moyen = texture2D( gtcSable, pm / 830.0 ).g;',
        'vec3 herbe = tHerbe * 1.3 * mix( vec3( 0.66, 0.74, 0.6 ), vec3( 1.34, 1.2, 0.92 ), clamp( ( grand - 0.45 ) * 2.6, 0.0, 1.0 ) ) * ( 0.55 + moyen * 0.66 );',
        'vec3 sable = tSable * ( 0.62 + grand * 0.35 + moyen * 0.22 );',
        'float gris = dot( vColor.rgb, vec3( 0.3, 0.55, 0.15 ) );',
        'herbe *= mix( vec3( gris ) / max( vColor.rgb, vec3( 0.01 ) ), vec3( 1.0 ), 0.72 ) * 0.92;',
        'diffuseColor.rgb *= mix( herbe, sable, sec );'
      ].join('\n'));
      s.fragmentShader = 'uniform sampler2D gtcSable;\n' + s.fragmentShader;
    };
    m.customProgramCacheKey = function () { return 'gtc-sol'; };
  }

  /* ====================================================================== la plage d'un bloc (la mer est au sud) */
  function plage(bois, x0, z0, larg, r, amb) {
    var parasols = amb === 'riviera' ? 'parasolR' : amb === 'balneaire' ? 'parasolB' : 'parasolJ', x, i, j;
    for (j = 0; j < 3; j++) for (x = x0 + 28 + j * 9; x < x0 + larg - 20; x += 52) {
      if (r() < 0.18) continue;
      var px = x + (r() - 0.5) * 8, pz = z0 + 96 + j * 52 + (r() - 0.5) * 8;
      bois.planter(parasols, px, pz, 0.95 + r() * 0.12, r() * 6, TR);
      for (i = -1; i <= 1; i += 2) if (r() < 0.8) bois.planter('transat', px + i * 9, pz + 6, 1, (r() - 0.5) * 0.25, TR);
    }
    for (i = 0; i < 9; i++) bois.planter('serviette', x0 + 14 + r() * (larg - 28), z0 + 232 + r() * 52, 0.95, (r() - 0.5) * 0.9, TR + r() * 0.1);
    for (x = x0 - 40; x < x0 + larg + 40; x += 19) { if (r() < 0.8) bois.planter('algues', x + r() * 12, z0 + larg - 17 + Math.sin(x / 61) * 7 + r() * 7, 0.55 + r() * 0.7, (r() - 0.5) * 0.8, TR + r() * 0.15); }
    for (i = 0; i < 16; i++) bois.planter('algues', x0 + r() * larg, z0 + 60 + r() * (larg - 80), 0.14 + r() * 0.26, r() * 6, TR + 0.05);
    for (i = 0; i < 34; i++) bois.planter('touffe', x0 + r() * larg, z0 + 6 + r() * r() * 74, 0.7 + r() * 0.8, r() * 6, TR);
    for (i = 0; i < 4; i++) bois.planter('buisson', x0 + r() * larg, z0 + 8 + r() * 30, 0.7 + r() * 0.5, r() * 6, TR);
  }
  /* Le rivage de la campagne : laisses de mer et herbes des dunes là où la terre touche l'eau. */
  function littoral(bois, x0, z0, cote, r, terreA) {
    for (var i = 0; i < 700; i++) {
      var x = x0 + r() * cote, z = z0 + r() * cote, tx = Math.floor(x / T), ty = Math.floor(z / T);
      if (!terreA(tx, ty) || A.zoneDe(x, z, 40) || A.surRoute(x, z, 130) || clim(x, z) === 'neige') continue;
      if (terreA(tx + 4, ty) && terreA(tx - 4, ty) && terreA(tx, ty + 4) && terreA(tx, ty - 4)) continue;
      var bord = !terreA(tx + 1, ty) || !terreA(tx - 1, ty) || !terreA(tx, ty + 1) || !terreA(tx, ty - 1);
      bois.planter(bord ? 'algues' : 'touffe', x, z, bord ? 0.6 + r() * 0.7 : 0.8 + r() * 1.1, r() * 6);
    }
  }

  /* ====================================================================== les massifs : relief bruité, roche, neige, forêts */
  function hasard(i, j) { var h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
  function bruit(x, y) { var i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); var u = hasard(i, j), v = hasard(i + 1, j), w = hasard(i, j + 1), z = hasard(i + 1, j + 1); return u + (v - u) * a + (w - u) * b + (u - v - w + z) * a * b; }
  /* Arêtes : bruit replié, quatre octaves, 0 à 1. */
  function aretes(x, y) { var s = 0, amp = 0.55, p = 1, k; for (k = 0; k < 4; k++) { var v = 1 - Math.abs(bruit(x, y) * 2 - 1); v *= v; s += v * amp * p; p = 0.45 + v * 0.75; x = x * 2.07 + 17.3; y = y * 2.07 + 5.1; amp *= 0.52; } return Math.min(1, s); }
  function lisse(a, b, v) { var k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }

  var texRoche = (function () {
    var n = 512, c = O.toile(n, n), r = alea(77), g = O.matiere(c, '#c4c2bc', 0.75, 0.22, 7, r), i;
    for (i = 0; i < 1100; i++) { var x = r() * n, y = r() * n, l = 3 + r() * 14; g.strokeStyle = r() < 0.6 ? 'rgba(40,34,30,0.22)' : 'rgba(255,252,244,0.26)'; g.lineWidth = 0.8 + r() * 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.5, y + (r() - 0.5) * 8); g.lineTo(x + l, y + (r() - 0.5) * 12); g.stroke(); }
    return O.texture(c, true);
  })();
  /* Roche plaquée sur les trois plans : pas d'étirement sur les parois. */
  var matMont = new THREE.MeshLambertMaterial({ map: texRoche, vertexColors: true });
  matMont.onBeforeCompile = function (s) {
    s.vertexShader = 'varying vec3 vPente;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vPente = normal;');
    monde(s, [
      'vec3 pds = pow( abs( normalize( vPente ) ), vec3( 4.0 ) ); pds /= pds.x + pds.y + pds.z;',
      'vec3 gros = texture2D( map, vMonde.zy / 620.0 ).rgb * pds.x + texture2D( map, vMonde.xz / 620.0 ).rgb * pds.y + texture2D( map, vMonde.xy / 620.0 ).rgb * pds.z;',
      'vec3 fin = texture2D( map, vMonde.zy / 140.0 ).rgb * pds.x + texture2D( map, vMonde.xz / 140.0 ).rgb * pds.y + texture2D( map, vMonde.xy / 140.0 ).rgb * pds.z;',
      'diffuseColor.rgb *= mapTexelToLinear( vec4( gros, 1.0 ) ).rgb * ( 0.35 + fin.g * 1.0 ) * 1.55;'
    ].join('\n'));
    s.fragmentShader = 'varying vec3 vPente;\n' + s.fragmentShader;
    s.vertexShader = s.vertexShader.replace('void main() {', 'void main() {\n');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vPente;\nvarying vec3 vMonde;', 'varying vec3 vPente; varying vec3 vMonde;');
  };
  matMont.customProgramCacheKey = function () { return 'gtc-mont'; };

  var fixes = [];
  /* Un massif : grille en anneaux, dans un rayon m[2] × S (les autoroutes ont déjà borné ce rayon). */
  function massif(m, num, lot, bois) {
    var cx = m[0] * A.S, cz = m[1] * A.S, R = m[2] * A.S; if (R < 60) return;
    var k = clim(cx, cz), neige = k === 'neige' || m[1] < 140, mesa = k === 'desert', NA = 48, NR = 18, r = alea(404 + num * 17), ox = r() * 90, oz = r() * 90;
    var H = R * (mesa ? 0.42 : neige ? 0.78 : 0.5) * (0.85 + r() * 0.3);
    var cimes = [[0, 0, 1]], i, j; for (i = 0; i < 3; i++) { var a = r() * 6.28, d = 0.3 + r() * 0.3; cimes.push([Math.cos(a) * d, Math.sin(a) * d, 0.5 + r() * 0.35]); }
    function rayon(a) { return R * (0.8 + 0.2 * bruit(Math.cos(a) * 2.6 + ox, Math.sin(a) * 2.6 + oz)); }
    function haut(x, z) {
      var dx = x - cx, dz = z - cz, q = Math.hypot(dx, dz) / rayon(Math.atan2(dz, dx)); if (q >= 0.999) return 0;
      var n = aretes(x / 330 + ox, z / 330 + oz), fin = bruit(x / 70 + oz, z / 70 + ox);
      if (mesa) { var e = (1 - q) * 2.1 + (n - 0.5) * 0.55, p = lisse(0.3, 0.46, e) * 0.62 + lisse(0.72, 0.84, e) * 0.38; return H * (p + lisse(0, 0.3, e) * 0.1 + (fin - 0.5) * 0.035) * lisse(0, 0.08, 1 - q); }
      var s = 0; for (var c = 0; c < cimes.length; c++) { var C0 = cimes[c], v = Math.max(0, 1 - Math.hypot(dx / R - C0[0], dz / R - C0[1]) / (1 - Math.hypot(C0[0], C0[1]) * 0.5)); s = Math.max(s, Math.pow(v, 1.35) * C0[2]); }
      return H * Math.max(0, (s * (0.45 + n * 0.85) + Math.pow(1 - q, 2) * 0.12 + (fin - 0.5) * 0.06 * s) * lisse(0, 0.22, 1 - q));
    }
    var sol = C(TERRE[k], k === 'neige' ? 1 : 1.05), roche = C(mesa ? '#b0663f' : neige ? '#77797c' : '#8a857a'), roche2 = C(mesa ? '#c98e5c' : neige ? '#65676b' : '#9a9284'),
      bas = C(k === 'sud' ? '#47662f' : mesa ? '#a9764c' : neige ? '#4d5a48' : '#4c5f33'), pre = C(neige ? '#77786a' : '#77764c'), blanc = C('#eef2f7');
    function couleur(x, z, y, ny) {
      var f = y / H, n = bruit(x / 120 + 3, z / 120 + 9), n2 = bruit(x / 41, z / 41), col;
      if (mesa) { var bande = bruit(y / 17 + n * 0.8, num); col = ny > 0.8 ? O.melange(bas, roche2, n) : O.melange(roche, roche2, lisse(0.3, 0.7, bande)); if (bande > 0.72) col = ton(col, 1.18); }
      else {
        col = O.melange(bas, pre, lisse(0.16, 0.46, f + (n - 0.5) * 0.35));
        col = O.melange(col, O.melange(roche, roche2, n), lisse(0.3, 0.52, (1 - ny) * 1.25 + (f - 0.42) * 0.9 + (n2 - 0.5) * 0.3));
        if (neige) col = O.melange(col, blanc, lisse(0.3, 0.46, f + (n - 0.5) * 0.3 + (n2 - 0.5) * 0.18) * lisse(0.3, 0.62, ny + (n2 - 0.5) * 0.3));
      }
      col = O.melange(sol, col, lisse(0.004, 0.09, f));
      var k2 = 0.84 + n2 * 0.3; return ton(col, k2);
    }
    var base = lot.p.length / 3, hauts = [];
    for (j = 0; j <= NR; j++) for (i = 0; i < NA; i++) {
      var an = -(i + (j % 2) * 0.5) / NA * 6.283, q = j / NR, rr = rayon(an) * q, x = cx + Math.cos(an) * rr, z = cz + Math.sin(an) * rr, y = j === NR ? -1.5 : haut(x, z);
      var e = 26, nx = haut(x - e, z) - haut(x + e, z), nz = haut(x, z - e) - haut(x, z + e), ny = 2 * e, l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      hauts.push(y); lot.s(x, y, z, nx, ny, nz, 0, 0, couleur(x, z, y, ny));
    }
    for (j = 0; j < NR; j++) for (i = 0; i < NA; i++) {
      var a0 = base + j * NA + i, a1 = base + j * NA + (i + 1) % NA, b0 = a0 + NA, b1 = a1 + NA;
      if (j % 2) { lot.tri(a0, b1, b0); lot.tri(a0, a1, b1); } else { lot.tri(a0, a1, b0); lot.tri(a1, b1, b0); }
    }
    /* altitude lue sur le maillage lui-même (plus grossier que la fonction) : rien ne s'enfonce ni ne flotte */
    function pose(a, q) {
      function anneau(j) { var u = ((a / 6.283 * NA - (j % 2) * 0.5) % NA + NA) % NA, i0 = Math.floor(u), k = u - i0; return hauts[j * NA + i0] * (1 - k) + hauts[j * NA + (i0 + 1) % NA] * k; }
      var v = Math.min(NR - 0.001, q * NR), j0 = Math.floor(v), k = v - j0; return anneau(j0) * (1 - k) + anneau(j0 + 1) * k;
    }
    /* les pentes boisées et les éboulis du pied */
    var essence = neige ? 'loinNeige' : 'loinPin', nb = mesa ? 0 : Math.round(R * R / 2600);
    for (i = 0; i < nb; i++) {
      var ta = r() * 6.283, tq = Math.sqrt(r()) * 0.97, tr = rayon(-ta) * tq, tx = cx + Math.cos(-ta) * tr, tz = cz + Math.sin(-ta) * tr, ty = pose(ta, tq);
      if (ty > H * (neige ? 0.36 : 0.56) || bruit(tx / 210 + oz, tz / 210) < 0.38) continue;
      if (Math.abs(pose(ta, Math.min(0.99, tq + 0.05)) - ty) > rayon(-ta) * 0.065) continue;
      bois.planter(!neige && ty < H * 0.16 && r() < 0.55 ? 'loinFeuillu' : essence, tx, tz, 0.7 + r() * 0.6, r() * 6, ty - 3);
    }
    for (i = 0; i < 14; i++) { var ra = r() * 6.283, q = 0.82 + r() * 0.17, rq = rayon(-ra) * q; bois.planter('rocher', cx + Math.cos(-ra) * rq, cz + Math.sin(-ra) * rq, 0.8 + r() * r() * 2.6, r() * 6, pose(ra, q) - 2.5); }
  }
  /* Tous les massifs, réunis en quatre maillages (un par quart du pays). */
  function* massifs(fixe) {
    var parts = {}, i;
    for (i = 0; i < A.MASSIFS.length; i++) {
      var m = A.MASSIFS[i], cle = Math.floor(m[0] / 190) + ':' + Math.floor(m[1] / 190), p = parts[cle] || (parts[cle] = { lot: new Lot(64), bois: new Bois() });
      massif(m, i, p.lot, p.bois);
      yield;
    }
    for (var k in parts) {
      var l = parts[k].lot, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(l.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(l.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(l.c, 3));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(l.i), 1)); g.computeBoundingSphere();
      var me = new THREE.Mesh(g, matMont); me.matrixAutoUpdate = false; me.receiveShadow = true; fixe.add(me); fixes.push(me);
      var gr = new THREE.Group(); parts[k].bois.verser(gr, false); fixe.add(gr); fixes.push.apply(fixes, gr.children);
      yield;
    }
  }

  function liberer() {
    Object.keys(ESPECES).forEach(function (k) { ESPECES[k].dispose(); });
    fixes.forEach(function (o) { o.traverse(function (m) { if (m.isInstancedMesh) m.dispose(); if (m.geometry) m.geometry.dispose(); }); });
    [texAtlas, texHerbe, texSable, texRoche, matFeuille, matOmbre, matMont].forEach(function (x) { x.dispose(); });
  }
  return { Bois: Bois, VERGE: VERGE, habillerSol: habillerSol, massifs: massifs, plage: plage, littoral: littoral, liberer: liberer };
};
