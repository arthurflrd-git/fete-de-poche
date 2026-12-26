/* Grand Thune City 3D — « norme » : standard graphique réaliste, réutilisable par toute ville (voir docs/NORME-GRAPHIQUE.md).
 * Quatre outils : façades et sols avec relief et usure, matières simples patinées, vitrines à vraie profondeur, étalonnage des couleurs.
 * Économie : relief, rugosité et vitres tiennent dans UNE texture, lue à la place de l'ancien masque ; la saleté est une texture commune ;
 * l'usure (coulures, creux sombres) est calculée une fois au chargement. Aucun fichier image, tout est peint ici.
 * « monde » décide où la norme s'applique (zone d'essai). Adresse « ?norme=0 » : ancien rendu partout, pour comparer.
 */
GTC3D.norme = function (o) {
  'use strict';
  var THREE = o.THREE, U = o.U, toile = o.toile, bruit = o.bruit, alea = o.alea, pris = o.pris, fin = o.fin; // fin : 2 (PC) ou 1 (téléphone), finesse des textures
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ====================================================================== textures */
  function donnees(d, n, srgb) {
    var t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = o.aniso; if (srgb) t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; t.jetable = true; return t;
  }
  /* Saleté commune : R grandes taches, G coulures, B grain moyen, A petites taches. */
  var sale = (function () {
    var n = 256, r = alea(9001), a = bruit(n, 4, 5, r), b = bruit(n, 16, 3, r), c = bruit(n, 32, 3, r), e = bruit(n, 8, 4, r), d = new Uint8Array(n * n * 4), k;
    for (k = 0; k < n * n; k++) { d[k * 4] = borne((a[k] - 0.5) * 2 + 0.5, 0, 1) * 255; d[k * 4 + 1] = borne((b[k] - 0.5) * 2 + 0.5, 0, 1) * 255; d[k * 4 + 2] = borne((c[k] - 0.5) * 2 + 0.5, 0, 1) * 255; d[k * 4 + 3] = borne((e[k] - 0.5) * 2.4 + 0.5, 0, 1) * 255; }
    return donnees(d, n);
  })();
  /* Flou en boîte, répétable, deux passes : sert aux creux sombres. */
  function flou(S, n, q) {
    var A = new Float32Array(n * n), B = new Float32Array(n * n), x, y, s, k, l = 2 * q + 1;
    for (y = 0; y < n; y++) { s = 0; for (k = -q; k <= q; k++) s += S[y * n + ((k + n) & (n - 1))]; for (x = 0; x < n; x++) { A[y * n + x] = s / l; s += S[y * n + ((x + q + 1) & (n - 1))] - S[y * n + ((x - q + n) & (n - 1))]; } }
    for (x = 0; x < n; x++) { s = 0; for (k = -q; k <= q; k++) s += A[((k + n) & (n - 1)) * n + x]; for (y = 0; y < n; y++) { B[y * n + x] = s / l; s += A[((y + q + 1) & (n - 1)) * n + x] - A[((y - q + n) & (n - 1)) * n + x]; } }
    return B;
  }
  function lire(c) { return c.getContext('2d').getImageData(0, 0, c.width, c.width).data; }
  /* Relief → texture : R, G pente ; B rugosité ; A libre (vitre pour une façade, creux pour un sol). */
  function relief(H, n, force, rugo, libre) {
    var d = new Uint8Array(n * n * 4), x, y, k, j, m = n - 1;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      k = y * n + x; j = ((n - 1 - y) * n + x) * 4; // la toile a son origine en haut, la texture en bas
      d[j] = borne(127.5 - (H[y * n + ((x + 1) & m)] - H[y * n + ((x - 1 + n) & m)]) * force, 0, 255); d[j + 1] = borne(127.5 + (H[((y + 1) & m) * n + x] - H[((y - 1 + n) & m) * n + x]) * force, 0, 255); d[j + 2] = rugo[k]; d[j + 3] = libre[k];
    }
    return donnees(d, n);
  }

  /* ====================================================================== façades
   * Reprend les dessins de façade existants à double finesse, en déduit le relief, puis vieillit : creux sombres, coulures sous les
   * rebords, couleurs passées, grain. peindre(o, x, y, i, j, r) est le même contrat que FAC dans « monde ». */
  var PASTEL = ['#d3c9b6', '#cbbfa8', '#c2ae92', '#d2bda4', '#b5baa9', '#bf9a82'];
  /* Grain, taches et coulures : calculés une fois, décalés d'une façade à l'autre. */
  var cache = {}; function* bruits(n) { var r = alea(9050), a, b, c; a = bruit(n, 32, 3, r); yield; b = bruit(n, 3, 4, r); yield; c = bruit(n, 24, 2, r); yield; cache[n] = [a, b, c]; }
  function* facade(fond, rugo, peindre, graine, reglage) { // par étapes : « yield » rend la main à la page
    var q = reglage || {}, n = 512 * fin, r = alea(graine), c = toile(n, n), g = c.getContext('2d'), hc = toile(n, n), h = hc.getContext('2d'), mc = toile(n, n), m = mc.getContext('2d'), x, y, k;
    g.fillStyle = fond; g.fillRect(0, 0, n, n); [g, h, m].forEach(function (t) { t.scale(fin, fin); }); h.fillStyle = 'rgb(140,140,140)'; h.fillRect(0, 0, 512, 512); m.fillStyle = 'rgb(0,' + rugo + ',0)'; m.fillRect(0, 0, 512, 512);
    function haut(px, py, w, l, v) { h.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; h.fillRect(px, py, w, l); }
    var p = {
      g: g, m: m, r: r, pal: q.pal || PASTEL,
      vitre: function (px, py, w, l) { // verre sombre et neutre : c'est le ciel reflété qui l'éclaire
        var t = g.createLinearGradient(px, py, px + w * 0.25, py + l), e = r() * 14 | 0; t.addColorStop(0, 'rgb(' + (62 + e) + ',' + (70 + e) + ',' + (72 + e) + ')'); t.addColorStop(0.45, 'rgb(34,39,42)'); t.addColorStop(1, 'rgb(20,22,24)'); g.fillStyle = t; g.fillRect(px, py, w, l);
        m.fillStyle = 'rgb(255,' + (22 + e) + ',0)'; m.fillRect(px, py, w, l); haut(px, py, w, l, 40);
      },
      plein: function (px, py, w, l, col, rg, mt) { g.fillStyle = col; g.fillRect(px, py, w, l); m.fillStyle = 'rgb(0,' + (rg == null ? rugo : Math.max(rg, 90)) + ',' + (mt || 0) + ')'; m.fillRect(px, py, w, l); haut(px, py, w, l, w >= 120 && l >= 120 ? 140 : w < 8 || l < 8 ? 178 : 160); },
      ombre: function (px, py, w, l, a) { g.fillStyle = 'rgba(14,11,12,' + a * 0.8 + ')'; g.fillRect(px, py, w, l); if (w < 4 || l < 4) haut(px, py, w, l, 96); }, jour: function (px, py, w, l, a) { g.fillStyle = 'rgba(255,248,232,' + a * 0.4 + ')'; g.fillRect(px, py, w, l); if (l < 9) haut(px, py, w, l, 190); },
      stores: function (px, py, w, l) { // stores, voilages ou pièce vide derrière la vitre
        var t = r(), hh = l * (0.25 + r() * 0.6), i;
        if (t < 0.36) { g.fillStyle = 'rgba(196,188,170,.62)'; g.fillRect(px, py, w, hh); g.fillStyle = 'rgba(52,46,42,.42)'; for (i = 0; i < hh; i += 3) g.fillRect(px, py + i, w, 1); }
        else if (t < 0.7) { var b = pris(r, ['198,188,168', '168,160,146', '150,128,108', '134,140,138']); for (i = 0; i < w; i += 3) { var u = i / w; if (u > 0.3 && u < 0.7) continue; g.fillStyle = 'rgba(' + b + ',' + (0.4 + 0.25 * Math.sin(i * 1.3)) + ')'; g.fillRect(px + i, py, 3, l); } }
      }
    };
    for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) peindre(p, x * 128, y * 128, x, y, r);
    yield; if (!cache[n]) { yield* bruits(n); } var D = g.getImageData(0, 0, n, n), d = D.data, hd = lire(hc), md = lire(mc), N2 = n * n, H = new Float32Array(N2), ru = new Uint8Array(N2), vi = new Uint8Array(N2), b = cache[n], grain = b[0], taches = b[1], col = b[2], dec = (r() * n | 0) * n;
    for (k = 0; k < N2; k++) H[k] = hd[k * 4] / 255;
    yield; var F = flou(H, n, 5 * fin); yield; var G = flou(H, n, 18 * fin), coule = new Float32Array(n); yield; H = flou(H, n, 1); yield;
    for (y = -n >> 1; y < n; y++) { if (y > 0 && y % 256 === 0) yield; for (x = 0; x < n; x++) { // de haut en bas : l'eau laisse une trace sous chaque rebord (demi-tour à vide pour que le motif se répète)
      var yy = (y + n) % n; k = yy * n + x; var bord = H[((yy - 2 + n) % n) * n + x] - H[k]; coule[x] = Math.max(coule[x] * (1 - 0.011 / fin), bord > 0.06 ? borne((col[dec + x] - 0.36) * 3.2, 0, 1) : 0); if (y < 0) continue;
      var kb = (k + dec) % N2, v = md[k * 4] > 128, j = k * 4, creux = borne(1 - Math.max(0, F[k] - H[k]) * 1.5 - Math.max(0, G[k] - H[k]) * 0.7, 0.32, 1), R = d[j], V = d[j + 1], B = d[j + 2], l = R * 0.32 + V * 0.56 + B * 0.12, s = v ? 0.3 : 0.26 + 0.3 * (Math.max(R, V, B) - Math.min(R, V, B)) / 255;
      var u2 = v ? creux * (0.94 + 0.12 * taches[kb]) : creux * (1 + (taches[kb] - 0.5) * 0.42 + (grain[kb] - 0.5) * 0.24) * (1 - 0.34 * coule[x]);
      d[j] = (R + (l * 1.03 - R) * s) * u2; d[j + 1] = (V + (l - V) * s) * u2 * (v ? 1 : 1 - 0.02 * coule[x]); d[j + 2] = (B + (l * 0.94 - B) * s) * u2 * (v ? 1 : 1 - 0.07 * coule[x]);
      ru[k] = borne(md[j + 1] + (v ? taches[kb] * 26 : (grain[kb] - 0.5) * 60 - 14), 12, 255); vi[k] = v ? 255 : 0; if (!v) H[k] += (grain[kb] - 0.5) * 0.05;
    } }
    g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(D, 0, 0); yield; return { map: o.texture(c, true), relief: relief(H, n, 330, ru, vi) };
  }

  /* ====================================================================== sols peints */
  function* sol(c, force, rugo, creuse) { // la hauteur se lit dans la clarté : joints, fissures et graviers sont plus sombres
    var n = c.width, d = lire(c), H = new Float32Array(n * n), ru = new Uint8Array(n * n), cr = new Uint8Array(n * n), k, F; for (k = 0; k < n * n; k++) H[k] = d[k * 4 + 1] / 255; yield; F = flou(H, n, 8); yield;
    for (k = 0; k < n * n; k++) { var e = H[k] - F[k]; ru[k] = borne(rugo - e * 260, 60, 255); cr[k] = borne(255 + Math.min(0, e) * creuse, 60, 255); } yield; return { map: o.texture(c, true), relief: relief(H, n, force, ru, cr) };
  }
  function trait(g, r, x, y, n, pas, lw, col) { var a = r() * 6.28, i; g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); for (i = 0; i < n; i++) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * pas; y += Math.sin(a) * pas; g.lineTo(x, y); } g.stroke(); }
  function* bitume() { // enrobé usé : granulats clairs, fissures fines, joints de goudron
    var n = 512 * fin, r = alea(9011), c = toile(n, n), g = o.matiere(c, '#5b5955', 0.24, 0.26, 4, r), i, s = n / 1024; g.scale(s, s);
    for (i = 0; i < 16000; i++) { var k = r(); g.fillStyle = k < 0.46 ? 'rgba(178,172,160,' + (0.08 + r() * 0.24) + ')' : k < 0.54 ? 'rgba(150,124,98,.24)' : 'rgba(24,23,23,' + (0.12 + r() * 0.24) + ')'; var t = 1 + r() * 1.5; g.fillRect(r() * 1024, r() * 1024, t, t * (0.6 + r() * 0.6)); }
    for (i = 0; i < 22; i++) trait(g, r, r() * 1024, r() * 1024, 10, 13, 0.9 + r() * 0.8, 'rgba(22,21,21,.55)');
    for (i = 0; i < 3; i++) trait(g, r, r() * 1024, r() * 1024, 12, 26, 3 + r() * 2, 'rgba(30,29,29,.45)');
    yield; return yield* sol(c, 150, 226, 220);
  }
  function* trottoir() { // béton balayé, dalles de 1,6 m, bords arrondis, chewing-gums et auréoles
    var n = 512, r = alea(9021), c = toile(n, n), g = o.matiere(c, '#a39d92', 0.24, 0.15, 4, r), x, y, i, d = 128;
    for (i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,250,238,.07)' : 'rgba(40,34,30,.09)'; g.fillRect(r() * n, r() * n, 26 + r() * 60, 1); }
    for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) {
      var k = r(); g.fillStyle = k < 0.6 ? 'rgba(52,45,38,' + k * 0.24 + ')' : 'rgba(255,246,228,' + (k - 0.6) * 0.3 + ')'; g.fillRect(x * d, y * d, d, d);
      if (r() < 0.3) trait(g, r, x * d + 20 + r() * 80, y * d + 4, 7, 17, 1.3, 'rgba(38,33,30,.6)');
    }
    for (i = 0; i < 5; i++) { var a = r() * n, b = r() * n, q = 16 + r() * 40, t = g.createRadialGradient(a, b, q * 0.5, a, b, q); t.addColorStop(0, 'rgba(50,42,36,.13)'); t.addColorStop(0.85, 'rgba(50,42,36,.2)'); t.addColorStop(1, 'rgba(50,42,36,0)'); g.fillStyle = t; g.fillRect(a - q, b - q, q * 2, q * 2); }
    for (i = 0; i < 60; i++) { g.fillStyle = 'rgba(34,31,30,' + (0.2 + r() * 0.3) + ')'; g.beginPath(); g.arc(r() * n, r() * n, 1.2 + r() * 2, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(62,55,48,.8)'; g.lineWidth = 2.4; for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) g.strokeRect(x * d, y * d, d, d);
    yield; return yield* sol(c, 110, 222, 170);
  }

  /* ====================================================================== shaders */
  var LECT = '#if __VERSION__ >= 300\n#define lireNiv( t, u, l ) textureLod( t, u, l )\n#else\n#define lireNiv( t, u, l ) texture2D( t, u )\n#endif\n';
  var TETE = 'uniform sampler2D uSale, uRel; uniform float uHum, uNuit, uPart, uT; varying float vG; varying vec3 vM, vNw;\n';
  /* Usure selon la position dans la ville : casse la répétition, salit le pied des murs, coule sur les parois. */
  var USURE = 'vec3 vieillir( vec3 c, float fort ) {\n vec3 a = abs( vNw ); bool plat = a.y > 0.7; vec2 q = plat ? vM.xz : vec2( vM.x + vM.z, vM.y );\n vec4 s = texture2D( uSale, q * 0.0043 );\n#ifdef SOBRE\n vec4 t = s;\n#else\n vec4 t = texture2D( uSale, plat ? q * 0.021 : q * vec2( 0.034, 0.0047 ) );\n#endif\n'
    + ' c *= 1.0 + fort * ( ( s.r - 0.5 ) * 0.34 + ( t.b - 0.5 ) * 0.12 ); if ( ! plat ) { c *= 1.0 - fort * 0.2 * smoothstep( 0.55, 0.95, t.g ); float pied = exp( - max( vM.y - 1.6, 0.0 ) * 0.16 ); c = mix( c, c * vec3( 0.46, 0.42, 0.38 ), fort * pied * ( 0.45 + 0.75 * s.a ) ); }\n return c;\n}\n';
  /* Repère du mur ou du sol : la ville n'a que des murs droits, pas besoin de dérivées. */
  var PENTE = '#ifndef SOBRE\nvec3 Nw = normalize( vNw ); bool plat = abs( Nw.y ) > 0.7; vec3 Tw = plat ? vec3( 1.0, 0.0, 0.0 ) : normalize( vec3( Nw.z, 0.0, - Nw.x ) ), Bw = plat ? vec3( 0.0, 0.0, - 1.0 ) : vec3( 0.0, 1.0, 0.0 ); vec2 pe = ( rel.xy * 2.0 - 1.0 ) * uForce; normal = normalize( ( viewMatrix * vec4( Tw * pe.x + Bw * pe.y + Nw, 0.0 ) ).xyz );\n#endif\n';
  /* Qualité « bas » : ni relief ni seconde couche de saleté (invisibles à cette finesse), seuls ces shaders sont refaits. */
  var mats = [], sobre = !!o.sobre;
  function qualite(niv) { var s = niv < 1; if (s === sobre) return; sobre = s; mats.forEach(function (m) { m.defines = m.defines || {}; if (s) m.defines.SOBRE = 1; else delete m.defines.SOBRE; m.needsUpdate = true; }); }
  function greffe(mat, cle, uni, f) {
    uni = uni || {}; uni.uSale = { value: sale }; uni.uHum = U.hum; uni.uNuit = U.nuit; uni.uPart = U.part; uni.uT = U.t;
    mat.onBeforeCompile = function (s) {
      for (var k in uni) s.uniforms[k] = uni[k];
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aG; varying float vG; varying vec3 vM, vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG; vM = position; vNw = normal;');
      s.fragmentShader = LECT + s.fragmentShader.replace('#include <common>', '#include <common>\n' + TETE + USURE); f(s);
    };
    mats.push(mat); if (sobre) mat.defines = Object.assign(mat.defines || {}, { SOBRE: 1 });
    mat.customProgramCacheKey = function () { return 'norme-' + cle; }; mat.extensions = { derivatives: true }; return mat;
  }
  function rempl(s, a, b) { s.fragmentShader = s.fragmentShader.replace('#include <' + a + '>', b); }
  var FEN = 'float hz( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }\n';
  function matFacade(t) {
    return greffe(new THREE.MeshStandardMaterial({ vertexColors: true, map: t.map, roughness: 1, metalness: 0 }), 'facade', { uRel: { value: t.relief }, uForce: { value: 1 } }, function (s) {
      s.fragmentShader = 'uniform float uForce;\n' + s.fragmentShader.replace('void main() {', FEN + 'void main() {');
      rempl(s, 'map_fragment', '#include <map_fragment>\nvec4 rel = texture2D( uRel, vUv ); float vitre = rel.a;');
      rempl(s, 'color_fragment', '#include <color_fragment>\nfloat lt = dot( vColor, vec3( 0.3, 0.59, 0.11 ) ); vec3 brut = diffuseColor.rgb / max( vColor, vec3( 0.02 ) ); diffuseColor.rgb = mix( vieillir( brut * mix( vColor, vec3( lt * 1.03, lt, lt * 0.93 ), 0.45 ), 1.0 ), brut * lt, vitre );');
      rempl(s, 'roughnessmap_fragment', 'float roughnessFactor = rel.b;'); rempl(s, 'metalnessmap_fragment', 'float metalnessFactor = 0.0;');
      rempl(s, 'normal_fragment_maps', PENTE);
      rempl(s, 'emissivemap_fragment', 'vec2 ce = vUv * 4.0; float fl = clamp( max( fwidth( ce.x ), fwidth( ce.y ) ) * 1.6 - 0.45, 0.0, 1.0 ); if ( uPart > 0.0 && vitre > 0.02 ) { vec2 id = floor( ce ) + 91.0; float gb = floor( vG * 997.0 + 0.5 ); id += vec2( mod( gb * 7.0, 211.0 ), mod( gb * 13.0, 173.0 ) ); float h1 = hz( id ), h2 = hz( id.yx + 5.0 ), al = mix( step( h1, uPart ), uPart * 0.85, fl );'
        + ' vec3 te = mix( vec3( 1.0, 0.5, 0.2 ), vec3( 1.0, 0.72, 0.42 ), fract( h1 * 41.0 ) ); te = mix( te, vec3( 0.42, 0.62, 0.9 ), step( 0.93, fract( h2 * 23.0 ) ) ); totalEmissiveRadiance += vitre * al * te * ( 0.14 + 0.4 * fract( h1 * 17.0 ) ) * ( 0.35 + 5.0 * min( diffuseColor.g, 0.2 ) ); }');
      s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix( material.specularColor, vec3( 0.13, 0.13, 0.125 ), vitre );'); // double vitrage : reflet franc sans teinte métallique
    });
  }
  /* Sols. voie : traces de roues, taches d'huile et poussière des caniveaux, calculées depuis la grille des rues (o.pas, o.rue en unités). */
  function matSol(t, cle, mouille, force, voie) {
    return greffe(new THREE.MeshStandardMaterial({ vertexColors: true, map: t.map, roughness: 1, metalness: 0 }), cle, { uRel: { value: t.relief }, uForce: { value: force }, uMou: { value: mouille } }, function (s) {
      s.fragmentShader = 'uniform float uForce, uMou;\n' + s.fragmentShader; rempl(s, 'map_fragment', '#include <map_fragment>\nvec4 rel = texture2D( uRel, vUv ), s2 = texture2D( uSale, vM.xz * 0.0067 ); float poli = 0.0;\ndiffuseColor.rgb *= rel.a * ( 0.74 + 0.34 * s2.r + 0.2 * s2.b );');
      rempl(s, 'color_fragment', 'float lt = dot( vColor, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb *= mix( vColor, vec3( lt * 1.03, lt, lt * 0.95 ), 0.75 );\n' + (voie ? 'vec2 mo = mod( vM.xz, ' + o.pas.toFixed(1) + ' ); bool ax = mo.x < ' + o.rue.toFixed(1) + ', az = mo.y < ' + o.rue.toFixed(1) + '; float la = ax ? mo.x : mo.y, mi = ' + (o.rue / 2).toFixed(1) + ', dd = abs( abs( la - mi ) - mi * 0.5 ), seul = ax && az ? 0.35 : 1.0;\n'
        + 'float roue = smoothstep( 4.2, 0.6, abs( dd - 6.6 ) ) * seul * ( 0.55 + 0.6 * s2.r ), huile = smoothstep( 4.0, 0.0, dd ) * seul * smoothstep( 0.35, 0.8, s2.a ), rive = smoothstep( mi - 6.0, mi - 0.5, abs( la - mi ) ) * ( ax && az ? 0.0 : 1.0 );\n'
        + 'diffuseColor.rgb *= 1.0 - 0.2 * roue - 0.26 * huile; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.145, 0.125, 0.098 ) * ( 0.6 + 0.8 * s2.b ), rive * 0.62 * s2.a + rive * 0.12 ); poli = roue * 0.16 + huile * 0.2;'
        : 'diffuseColor.rgb *= 1.0 - 0.3 * smoothstep( 0.55, 0.95, s2.a );'));
      rempl(s, 'roughnessmap_fragment', 'float flaque = smoothstep( 0.55, 0.3, s2.r ) * uHum * uMou; diffuseColor.rgb *= 1.0 - uHum * uMou * 0.4 - flaque * 0.2; float roughnessFactor = mix( clamp( rel.b - poli, 0.0, 1.0 ), mix( 0.4, 0.05, flaque ), uHum * uMou );');
      rempl(s, 'normal_fragment_maps', 'rel.xy = mix( rel.xy, vec2( 0.5 ), flaque );\n' + PENTE);
    });
  }
  /* Matières simples (enduits, béton moulé, zinc, toits) : éclairage par sommet conservé, donc presque gratuit. */
  function matSimple(map, cle, doux) {
    return greffe(new THREE.MeshLambertMaterial({ vertexColors: true, map: map }), 'simple', { uDoux: { value: doux } }, function (s) {
      s.fragmentShader = 'uniform float uDoux;\n' + s.fragmentShader; rempl(s, 'color_fragment', '#include <color_fragment>\nfloat mx = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), mn = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ), lu = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = vieillir( mix( diffuseColor.rgb, vec3( lu * 1.04, lu, lu * 0.95 ), uDoux * ( 0.35 + 0.45 * ( mx - mn ) / max( mx, 0.02 ) ) ) * 0.96 + vec3( 0.026, 0.023, 0.019 ), 1.0 );');
    });
  }

  /* ====================================================================== vitrines : une vraie pièce derrière la vitre
   * Le regard est prolongé jusqu'au mur du fond, aux côtés, au sol ou au plafond ; un second plan (comptoir, mannequins, clients) passe devant.
   * Deux lectures de texture, aucun triangle. uv = position sur la vitre en unités ; aG = thème + largeur / 256. */
  var THEMES = ['laverie', 'rayons', 'mode', 'cafe', 'banque', 'electro', 'fleurs', 'coiffeur'], VERS = { epicerie: 1, livres: 1, jouets: 1, disques: 1, boulangerie: 3, resto: 3, pizzeria: 3, hall: 4, police: 4, hopital: 4, bijoux: 4, soleil: 7, autos: 4 };
  function theme(v) { var i = THEMES.indexOf(v); return i >= 0 ? i : VERS[v] == null ? 1 : VERS[v]; }
  var MATES = ['#8c3a30', '#b08a4a', '#4a6660', '#c9bda2', '#5c4a62', '#40566e', '#9a6a5a', '#6a7a52', '#d8d2c2', '#3a3a40'];
  function boite(g, x, y, w, h, col, k) { g.fillStyle = col; g.fillRect(x, y, w, h); var t = g.createLinearGradient(x, 0, x + w, 0); t.addColorStop(0, 'rgba(255,255,255,' + 0.16 * (k || 1) + ')'); t.addColorStop(0.3, 'rgba(255,255,255,0)'); t.addColorStop(1, 'rgba(0,0,0,' + 0.4 * (k || 1) + ')'); g.fillStyle = t; g.fillRect(x, y, w, h); }
  function rayon(g, r, x, y, w, h, n, hh, cols) { for (var i = 0; i < n; i++) { var b = y + (i + 1) * h / n, a = x, e = h / n; g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x, b - e, w, e); while (a < x + w - 5) { var c = pris(r, cols || MATES), k = 1 + (r() * 5 | 0), lw = 4 + r() * 7, l = e * (0.4 + r() * 0.42) * (hh || 1); while (k-- && a < x + w - 5) { boite(g, a, b - l, lw, l, c); g.fillStyle = 'rgba(240,234,220,.45)'; g.fillRect(a + 1, b - l * 0.62, lw - 2, l * 0.24); a += lw + 0.8; } } g.fillStyle = '#7d7468'; g.fillRect(x, b, w, 3); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, b + 3, w, 3); } }
  function client(g, r, x, sol, t, haut, bas, dos) { // silhouette humaine sobre, de dos ou de trois quarts
    var p = pris(r, ['#a8775a', '#7a5038', '#c79a7c', '#5c3b2a']), ch = pris(r, ['#1d1714', '#3a281c', '#6a5a4c']); g.save(); g.translate(x, sol); g.scale(t, t); boite(g, -8, -44, 7.4, 44, bas); boite(g, 0.6, -44, 7.4, 44, bas); g.fillStyle = '#1c1a1a'; g.fillRect(-9, -3, 9, 3); g.fillRect(0.4, -3, 9, 3);
    g.fillStyle = haut; g.beginPath(); g.moveTo(-10, -42); g.lineTo(-11.5, -74); g.quadraticCurveTo(-10, -80, -3.5, -81); g.lineTo(3.5, -81); g.quadraticCurveTo(10, -80, 11.5, -74); g.lineTo(10, -42); g.fill(); boite(g, -15, -77, 5, 32, haut); boite(g, 10.2, -77, 5, 32, haut); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(3, -78, 8, 36); g.fillStyle = p; g.fillRect(-14.4, -45, 4, 5); g.fillRect(10.6, -45, 4, 5); g.fillRect(-2.6, -85, 5.2, 6);
    g.beginPath(); g.ellipse(0, -91, 5.4, 7, 0, 0, 7); g.fill(); g.fillStyle = ch; g.beginPath(); g.ellipse(0, dos ? -92 : -94.6, 6, dos ? 7 : 4.6, 0, 0, 7); g.fill(); g.restore();
  }
  var DECORS = [
    function (f, d, r) { // laverie : deux rangs de tambours en inox, tables de pliage
      var i, j; boite(f, 0, 0, 512, 256, '#b9b8ac', 0.3); f.fillStyle = 'rgba(80,84,80,.25)'; for (i = 0; i < 512; i += 16) f.fillRect(i, 0, 1, 256); for (i = 0; i < 256; i += 16) f.fillRect(0, i, 512, 1);
      for (j = 0; j < 2; j++) for (i = 0; i < 8; i++) { var x = 6 + i * 63, y = 66 + j * 92; boite(f, x, y, 60, 90, j ? '#a8a9a5' : '#b6b6b0', 0.7); f.fillStyle = '#4b4e50'; f.fillRect(x + 4, y + 5, 52, 12); f.fillStyle = '#c9c4b4'; f.fillRect(x + 7, y + 8, 18, 6); f.fillStyle = r() < 0.4 ? '#c04a34' : '#6a8a5a'; f.fillRect(x + 46, y + 9, 5, 4); var c = f.createRadialGradient(x + 26, y + 48, 4, x + 30, y + 52, 26); c.addColorStop(0, '#5a6468'); c.addColorStop(0.7, '#15191b'); c.addColorStop(0.72, '#d6d6d0'); c.addColorStop(0.92, '#7c7e7c'); c.addColorStop(1, '#5e605e'); f.fillStyle = c; f.beginPath(); f.arc(x + 30, y + 52, 25, 0, 7); f.fill(); if (r() < 0.45) { f.fillStyle = pris(r, MATES); f.globalAlpha = 0.6; f.beginPath(); f.arc(x + 30, y + 58, 15, 0.1, 3); f.fill(); f.globalAlpha = 1; } }
      f.fillStyle = '#8c4034'; f.fillRect(0, 46, 512, 9); boite(d, 60, 172, 190, 8, '#c8c2b0'); boite(d, 70, 180, 6, 76, '#5e5e5c'); boite(d, 232, 180, 6, 76, '#5e5e5c'); for (i = 0; i < 4; i++) boite(d, 84 + i * 34, 150 + i % 2 * 6, 26, 22 - i % 2 * 6, pris(r, MATES)); boite(d, 330, 196, 120, 7, '#b0643a'); for (i = 0; i < 4; i++) boite(d, 334 + i * 30, 160, 24, 38, '#b56a3e'); boite(d, 340, 203, 5, 53, '#4a4a4a'); boite(d, 436, 203, 5, 53, '#4a4a4a'); client(d, r, 286, 256, 1.42, '#6a7276', '#2f3a4c', true);
    },
    function (f, d, r) { // rayons : épicerie, libraire, disquaire, jouets
      boite(f, 0, 0, 512, 256, '#a69c84', 0.3); rayon(f, r, 6, 52, 500, 190, 5, 1.05); f.fillStyle = '#e4dcc4'; f.fillRect(0, 34, 512, 14); f.fillStyle = '#7c2c22'; f.fillRect(0, 46, 512, 3); rayon(d, r, 26, 150, 170, 106, 3, 1); boite(d, 20, 144, 182, 7, '#8a8272'); rayon(d, r, 316, 150, 170, 106, 3, 1); boite(d, 310, 144, 182, 7, '#8a8272'); client(d, r, 256, 256, 1.45, '#7a5a42', '#38404a', true);
    },
    function (f, d, r) { // vêtements : portants, piles, mannequins
      var i; boite(f, 0, 0, 512, 256, '#b7a998', 0.3); for (i = 0; i < 2; i++) { boite(f, 20, 62 + i * 92, 472, 4, '#6a625a'); for (var a = 24; a < 488; a += 7 + r() * 3) boite(f, a, 68 + i * 92, 6.5, 46 + r() * 22, pris(r, MATES)); }
      [90, 256, 422].forEach(function (x, k) { boite(d, x - 26, 238, 52, 18, '#cfc6b4'); d.save(); d.translate(x, 238); d.scale(1.5, 1.5); d.fillStyle = '#c9bca8'; d.fillRect(-2, -12, 4, 12); d.beginPath(); d.ellipse(0, -100, 5, 7, 0, 0, 7); d.fill(); d.fillRect(-2, -94, 4, 6); d.restore(); var c = ['#7c3f38', '#3e5262', '#a08a5c'][k]; d.fillStyle = c; d.beginPath(); d.moveTo(x - 18, 108); d.lineTo(x + 18, 108); d.lineTo(x + 14, 158); d.lineTo(x + 28, 222); d.lineTo(x - 28, 222); d.lineTo(x - 14, 158); d.fill(); d.fillStyle = 'rgba(0,0,0,.25)'; d.beginPath(); d.moveTo(x + 3, 108); d.lineTo(x + 18, 108); d.lineTo(x + 14, 158); d.lineTo(x + 28, 222); d.lineTo(x + 8, 222); d.fill(); });
    },
    function (f, d, r) { // café, restaurant, boulangerie : comptoir, ardoise, tables
      var i; boite(f, 0, 0, 512, 256, '#8a6a4c', 0.3); f.fillStyle = 'rgba(0,0,0,.22)'; for (i = 0; i < 512; i += 32) f.fillRect(i, 120, 2, 136); boite(f, 30, 50, 150, 64, '#262a28', 0.4); f.fillStyle = 'rgba(232,226,206,.6)'; for (i = 0; i < 6; i++) f.fillRect(42, 60 + i * 9, 50 + r() * 70, 2.4); rayon(f, r, 210, 46, 280, 84, 2, 0.95, ['#6a7a52', '#7a4a2c', '#c9bda2', '#8c3a30', '#3a3a40']); boite(f, 180, 152, 332, 104, '#5a3a26', 0.5); boite(f, 176, 146, 336, 8, '#b9b0a0'); boite(f, 220, 118, 60, 30, '#9a9c9a'); client(f, r, 350, 176, 1.05, '#d8d2c4', '#222', false);
      [80, 420].forEach(function (x) { boite(d, x - 40, 186, 80, 6, '#c2b69c'); boite(d, x - 3, 192, 6, 64, '#4a4644'); boite(d, x - 62, 166, 5, 90, '#4e3424'); boite(d, x - 62, 206, 24, 5, '#4e3424'); boite(d, x + 57, 166, 5, 90, '#4e3424'); boite(d, x + 38, 206, 24, 5, '#4e3424'); boite(d, x - 12, 174, 7, 12, '#e0dccf'); boite(d, x + 10, 170, 6, 16, '#7a3a28'); }); client(d, r, 248, 256, 1.42, '#5a6670', '#2c2a2c', true);
    },
    function (f, d, r) { // banque, hall : guichets vitrés, plantes
      var i; boite(f, 0, 0, 512, 256, '#a8a08e', 0.3); boite(f, 20, 150, 472, 106, '#5c402a', 0.5); boite(f, 14, 144, 484, 7, '#c8c0b0'); for (i = 0; i < 4; i++) { var x = 40 + i * 116; boite(f, x, 66, 4, 80, '#8a7a58'); boite(f, x + 88, 66, 4, 80, '#8a7a58'); boite(f, x, 62, 92, 6, '#8a7a58'); if (r() < 0.75) client(f, r, x + 46, 196, 1.12, pris(r, ['#40566e', '#6a6258', '#d2ccbe']), '#222', false); f.fillStyle = 'rgba(210,226,224,.13)'; f.fillRect(x + 4, 68, 84, 76); boite(f, x + 10, 170, 72, 66, '#6e4e34', 0.6); }
      [60, 452].forEach(function (x) { boite(d, x - 16, 216, 32, 40, '#8c6a52'); for (i = 0; i < 26; i++) { d.save(); d.translate(x, 218); d.rotate(-1.2 + r() * 2.4); d.fillStyle = pris(r, ['#3f5a38', '#2f4630', '#5a7048']); d.beginPath(); d.ellipse(0, -30 - r() * 14, 4.5, 26, 0, 0, 7); d.fill(); d.restore(); } }); boite(d, 176, 206, 160, 10, '#5a4a40'); boite(d, 176, 176, 160, 32, '#6a564a'); boite(d, 186, 216, 6, 40, '#33302e'); boite(d, 320, 216, 6, 40, '#33302e');
    },
    function (f, d, r) { // électroménager : murs de téléviseurs à tube
      var i, j; boite(f, 0, 0, 512, 256, '#6a665e', 0.3); for (j = 0; j < 3; j++) { boite(f, 0, 106 + j * 60, 512, 5, '#8a8272'); for (i = 0; i < 7; i++) { var x = 8 + i * 72, y = 58 + j * 60; boite(f, x, y, 62, 48, j % 2 ? '#4a3626' : '#2c2b2a'); var t = f.createLinearGradient(x, y, x + 46, y + 40); t.addColorStop(0, pris(r, ['#8aa6b0', '#a8a08c', '#7a94a8', '#46524c'])); t.addColorStop(1, '#22303a'); f.fillStyle = t; f.beginPath(); f.rect(x + 4, y + 5, 42, 37); f.fill(); f.fillStyle = '#b8b2a4'; f.fillRect(x + 50, y + 8, 8, 4); f.fillRect(x + 50, y + 16, 8, 4); } }
      for (i = 0; i < 3; i++) { boite(d, 40 + i * 160, 200, 110, 56, '#7a7264'); boite(d, 56 + i * 160, 150, 78, 50, '#3a2c22'); d.fillStyle = '#5c7480'; d.fillRect(62 + i * 160, 156, 50, 38); d.fillStyle = 'rgba(255,255,255,.2)'; d.fillRect(64 + i * 160, 158, 16, 12); }
    },
    function (f, d, r) { // fleuriste
      var i; function touffe(g, x, y, l) { for (var k = 0; k < 34; k++) { g.fillStyle = pris(r, k < 20 ? ['#3a5234', '#4c6a40', '#2c4030'] : l); g.beginPath(); g.arc(x + (r() - 0.5) * 40, y - r() * 38, 2.6 + r() * 4, 0, 7); g.fill(); } } boite(f, 0, 0, 512, 256, '#8f907e', 0.3); for (var j = 0; j < 3; j++) { for (i = 0; i < 10; i++) { boite(f, 14 + i * 50, 104 + j * 62, 30, 22, pris(r, ['#8a5a40', '#6a706e', '#a89c84'])); touffe(f, 29 + i * 50, 106 + j * 62, pris(r, [['#b8685e', '#d8c8b8'], ['#c8a04c', '#e0d4a8'], ['#8a6a94', '#c8b4c8'], ['#dcd4c4', '#c4a49c']])); } boite(f, 0, 126 + j * 62, 512, 4, '#6a5a44'); }
      for (i = 0; i < 6; i++) { boite(d, 30 + i * 80, 212, 44, 44, pris(r, ['#7a5a44', '#6c7270', '#8f8672'])); touffe(d, 52 + i * 80, 214, pris(r, [['#b05a52', '#e0ccb8'], ['#c69a44', '#ded09c'], ['#e0d8ca', '#c8a89c']])); }
    },
    function (f, d, r) { // coiffeur, institut : miroirs et fauteuils
      var i; boite(f, 0, 0, 512, 256, '#b8ad9e', 0.3); for (i = 0; i < 4; i++) { var x = 20 + i * 124; boite(f, x, 54, 96, 106, '#6e5a42'); var t = f.createLinearGradient(x, 54, x + 96, 160); t.addColorStop(0, '#a4acac'); t.addColorStop(0.5, '#6c7678'); t.addColorStop(1, '#878e8c'); f.fillStyle = t; f.fillRect(x + 5, 59, 86, 96); f.fillStyle = 'rgba(255,240,206,.8)'; for (var k = 0; k < 6; k++) f.fillRect(x + 12 + k * 14, 50, 5, 5); boite(f, x - 4, 166, 104, 8, '#cfc8ba'); rayon(f, r, x + 8, 150, 60, 16, 1, 0.9); }
      for (i = 0; i < 3; i++) { x = 70 + i * 150; boite(d, x, 150, 46, 58, '#5c2f2a'); boite(d, x - 8, 200, 62, 14, '#4c2723'); boite(d, x + 18, 214, 10, 30, '#8a8c8a'); boite(d, x + 2, 244, 42, 8, '#6a6c6a'); } client(d, r, 268, 256, 1.42, '#d4cec0', '#2c2c30', true);
    }
  ];
  /* autres : facultatif, décors propres à une région ou à une époque, par numéro de thème — { 1: function (fond, devant, tirage, outils) {…} }. Sans lui, rien ne change. */
  function matVitrine(autres) {
    var c = o.grande(2048, 1024), g = c.getContext('2d'); DECORS.forEach(function (peindre, i) { if (autres && autres[i]) { var peint = autres[i], outils = { boite: boite, client: client, pris: pris }; peindre = function (f, d, r) { peint(f, d, r, outils); }; }
      var f = toile(512, 256), d = toile(512, 256), a = f.getContext('2d'), b = d.getContext('2d'), x = i % 4 * 512, y = (i >> 2) * 512; peindre(a, b, alea(9100 + i));
      var l = a.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, 'rgba(255,244,220,.2)'); l.addColorStop(0.4, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.38)'); a.fillStyle = l; a.fillRect(0, 0, 512, 256); g.drawImage(f, x, y); g.drawImage(d, x, y + 256);
    });
    var t = o.texture(c, true, false); t.premultiplyAlpha = false;
    return greffe(new THREE.MeshStandardMaterial({ vertexColors: true, map: t, roughness: 0.07, metalness: 0, envMapIntensity: 1.15 }), 'vitrine', {}, function (s) {
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'vec4 decor( float id, float rang, vec2 q, float niv ) { q = clamp( q, 0.012, 0.988 ); vec2 c = vec2( mod( id, 4.0 ), floor( id / 4.0 ) ); return mapTexelToLinear( lireNiv( map, vec2( ( c.x + q.x ) * 0.25, 1.0 - ( c.y * 2.0 + rang + 1.0 - q.y ) * 0.25 ), niv ) ); }\nvoid main() {');
      rempl(s, 'map_fragment', [
        'vec3 Nw = normalize( vNw ), rd = vM - cameraPosition; float loin = length( rd ); rd /= loin; vec3 d = vec3( dot( rd, vec3( Nw.z, 0.0, - Nw.x ) ), rd.y, max( 0.02, - dot( rd, Nw ) ) );',
        'float id = floor( vG ), larg = fract( vG ) * 256.0, PR = 44.0, HV = 25.4, niv = clamp( log2( loin / 62.0 ), 0.0, 4.0 ); vec3 p = vec3( vUv, 0.0 );',
        'vec3 t3 = vec3( ( d.x > 0.0 ? larg - p.x : - p.x ) / ( abs( d.x ) < 0.001 ? 0.001 : d.x ), ( d.y > 0.0 ? HV - p.y : - p.y ) / ( abs( d.y ) < 0.001 ? 0.001 : d.y ), PR / d.z ); float te = min( t3.x, min( t3.y, t3.z ) ); vec3 h = p + d * te, piece;',
        'if ( te == t3.z ) piece = decor( id, 0.0, h.xy / vec2( larg, HV ), niv ).rgb;',
        'else if ( te == t3.x ) piece = decor( id, 0.0, vec2( h.z / PR * 0.8 + 0.1, h.y / HV ), niv ).rgb * 0.72;',
        'else if ( d.y < 0.0 ) { vec2 ca = fract( h.xz / 6.0 ); float jo = smoothstep( 0.0, 0.05, min( ca.x, ca.y ) ); piece = mix( vec3( 0.12 ), vec3( 0.3, 0.27, 0.23 ), jo ) * mix( 1.0, 0.72, step( 0.5, fract( ( floor( h.x / 6.0 ) + floor( h.z / 6.0 ) ) * 0.5 ) ) ); }',
        'else { vec2 ca = fract( vec2( h.x / 15.0, h.z / 14.0 ) ); float tube = step( abs( ca.x - 0.5 ), 0.36 ) * step( abs( ca.y - 0.5 ), 0.12 ); piece = mix( vec3( 0.36, 0.35, 0.32 ), vec3( 2.6, 2.45, 2.1 ), tube ); }',
        'float bord = min( min( h.x, larg - h.x ), min( h.y, HV - h.y ) ); if ( te == t3.z ) piece *= 0.55 + 0.45 * smoothstep( 0.0, 5.0, bord ); else piece *= 1.0 - 0.45 * smoothstep( 0.45, 1.0, h.z / PR );',
        'vec3 q = p + d * ( 11.0 / d.z ); if ( q.x > 0.0 && q.x < larg && q.y > 0.0 && q.y < HV ) { vec4 av = decor( id, 1.0, q.xy / vec2( larg, HV ), niv ); piece = mix( piece, av.rgb, av.a ); }',
        'vec4 sa = texture2D( uSale, vec2( vM.x + vM.z, vM.y ) * 0.02 ); float voile = 0.008 + 0.025 * sa.r + 0.06 * exp( - p.y * 0.35 ); diffuseColor = vec4( vec3( voile ), 1.0 );'].join('\n'));
      rempl(s, 'color_fragment', '');
      rempl(s, 'roughnessmap_fragment', 'float roughnessFactor = roughness + 0.12 * sa.a;');
      rempl(s, 'emissivemap_fragment', 'float fr = pow( 1.0 - clamp( d.z, 0.0, 1.0 ), 4.0 ); totalEmissiveRadiance += piece * ( 0.62 - 0.06 * uNuit ) * ( 1.0 - 0.75 * fr );');
      s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3( 0.075 );');
    });
  }

  /* ====================================================================== enseignes : caissons, tôle peinte, lettres rapportées ; police sobre, teintes passées */
  function passer(hex, k, clair) { if (hex.length === 4) hex = hex.replace(/\w/g, '$&$&'); var c = parseInt(hex.slice(1), 16), R = c >> 16, V = c >> 8 & 255, B = c & 255, l = R * 0.3 + V * 0.59 + B * 0.11; return 'rgb(' + [R, V, B].map(function (v, i) { return Math.round(borne((v + (l - v) * k) * (clair || 1) + (2 - i) * 3, 0, 255)); }).join(',') + ')'; }
  var POLICES = ['700 #px "Helvetica Neue", Helvetica, Arial, sans-serif', '700 #px Georgia, "Times New Roman", serif', '700 #px "Arial Narrow", "Roboto Condensed", Arial, sans-serif', 'italic 700 #px Georgia, "Times New Roman", serif'];
  function lettres(g, t, x, y, lw, taille, pol, col, ombre) { var s = taille; g.textAlign = 'center'; g.textBaseline = 'middle'; do { g.font = POLICES[pol].replace('#', s); s--; } while (s > 9 && g.measureText(t).width > lw); if (ombre) { g.fillStyle = ombre; g.fillText(t, x + 1.5, y + 2.5); } g.fillStyle = col; g.fillText(t, x, y); return s; }
  function patine(g, w, h, r) { var i, l; for (i = 0; i < 26; i++) { var x = r() * w; l = g.createLinearGradient(0, 0, 0, h * (0.4 + r() * 0.6)); l.addColorStop(0, 'rgba(56,40,26,' + (0.05 + r() * 0.2) + ')'); l.addColorStop(1, 'rgba(56,40,26,0)'); g.fillStyle = l; g.fillRect(x, 0, 1 + r() * 7, h); } l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(0,0,0,.22)'); l.addColorStop(0.2, 'rgba(0,0,0,0)'); l.addColorStop(0.8, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.26)'); g.fillStyle = l; g.fillRect(0, 0, w, h); }
  /* e : { x, y, w, h, texte, fond, encre, haut (enseigne verticale), sous (ligne du bas) } */
  function enseigne(g, e, no) {
    var r = alea(9300 + no), w = e.w, h = e.h, st = no % 3, caisson = passer('#e6dfca', 0.1), fond = passer(e.fond, 0.42, 1.1), encre = passer(e.encre, 0.45, 0.94); g.save(); g.translate(e.x, e.y); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    if (e.haut) { g.fillStyle = fond; g.fillRect(0, 0, w, h); g.strokeStyle = encre; g.lineWidth = 2; g.strokeRect(7, 7, w - 14, h - 14); var n = e.texte.length, p = (h - 40) / n; for (var k = 0; k < n; k++) lettres(g, e.texte.charAt(k), w / 2, 20 + p * (k + 0.5), w - 26, Math.min(44, p * 0.86), 0, encre, 'rgba(0,0,0,.45)'); }
    else if (e.sous) { g.fillStyle = caisson; g.fillRect(0, 0, w, h); g.fillStyle = fond; g.fillRect(0, h - 25, w, 25); lettres(g, e.texte, w / 2, (h - 24) / 2 + 2, w - 40, 44, 0, passer(e.fond, 0.25, 1.15)); lettres(g, e.sous, w / 2, h - 12, w - 60, 15, 2, caisson); }
    else if (st === 0) { g.fillStyle = caisson; g.fillRect(0, 0, w, h); lettres(g, e.texte, w / 2, h / 2 + 1, w - 44, 36, no % 4, passer(e.fond, 0.3)); g.fillStyle = passer(e.fond, 0.35); g.fillRect(0, h - 6, w, 6); }
    else if (st === 1) { g.fillStyle = fond; g.fillRect(0, 0, w, h); lettres(g, e.texte, w / 2, h / 2 + 1, w - 60, 34, 1 + no % 3, encre, 'rgba(0,0,0,.4)'); g.strokeStyle = encre; g.globalAlpha = 0.6; g.lineWidth = 1.5; g.strokeRect(8, 8, w - 16, h - 16); g.globalAlpha = 1; }
    else { boite(g, 0, 0, w, h, passer('#4a4540', 0.3), 0.4); for (k = 0; k < w; k += 27) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(k, 0, 1.5, h); } lettres(g, e.texte, w / 2, h / 2 + 1, w - 50, 36, 2, encre, 'rgba(0,0,0,.6)'); }
    patine(g, w, h, r); g.restore();
  }

  return { repos: function () { cache = {}; }, qualite: qualite, facade: facade, matFacade: matFacade, bitume: bitume, trottoir: trottoir, matSol: matSol, matSimple: matSimple, matVitrine: matVitrine, theme: theme, enseigne: enseigne,
    greffe: greffe, rempl: rempl, relief: relief, sol: sol, flou: flou, lire: lire, passer: passer, patine: patine, lettres: lettres, PENTE: PENTE }; // de quoi écrire d'autres matières de la même famille (voir kit-rue.js)
};
