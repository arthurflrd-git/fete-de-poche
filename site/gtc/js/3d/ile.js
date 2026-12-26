/* Grand Thune City 3D — partie « ile » : l'île Bigorne (relief, village, piste, observatoire, forêt), les 12 tremplins de la ville
 * et de l'île, et les repères du large (anneaux, bouées, cibles de largage, colis, bigornes d'or).
 * Le relief vient de BetonLarge : mêmes sommets et mêmes triangles que la simulation. Rien ici ne modifie la partie.
 */
GTC3D.parties.ile = function* (ctx) { // par étapes : « yield » rend la main à la page (chantier.js)
  'use strict';
  if (typeof BetonLarge === 'undefined') return {};
  var THREE = ctx.THREE, V = ctx.V, L = BetonLarge, T = ctx.T, MER = ctx.MER, X0 = L.X0 * T, Y0 = L.Y0 * T, N = L.N, NV = L.NV, COTE = N * T, PI = Math.PI;
  var HS = L.HS(), TU = L.TU(), min = Math.min, max = Math.max, abs = Math.abs, cos = Math.cos, sin = Math.sin, hyp = Math.hypot, CX = X0 + COTE / 2, CY = Y0 + COTE / 2;
  var graine = 77; function alea() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
  function entre(a, b) { return a + (b - a) * alea(); }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lisse(a, b, v) { v = borne((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function lin(h, k) { var c = new THREE.Color(h).convertSRGBToLinear(); if (k) c.multiplyScalar(k); return [c.r, c.g, c.b]; }
  function toile(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texture(c, srgb, rep) { var t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = min(ctx.q.niveau > 1 ? 8 : 4, ctx.renderer.capabilities.getMaxAnisotropy()); t.jetable = true; return t; }
  var groupe = new THREE.Group(), pres = new THREE.Group(); groupe.name = 'ile'; ctx.scene.add(groupe); groupe.add(pres); // pres : détails coupés de loin

  /* Loin de l'île, on commence à jouer sans l'attendre : elle se construit ensuite, avant d'être visible depuis les rues ou le large. */
  yield { partie: { manque: function (rayon) {
    var p = ctx.foyer(); return hyp(max(X0 - p.x, 0, p.x - X0 - COTE), max(Y0 - p.y, 0, p.y - Y0 - COTE)) < rayon + 1200 || L.RAMPES.some(function (r) { return hyp(r.x - p.x, r.y - p.y) < rayon; });
  } } };

  /* ================= relief ================= */
  function haut(u, v) { // hauteur du maillage, mer comprise
    var x = borne(u * 2, 0, NV - 1.001), y = borne(v * 2, 0, NV - 1.001), i = x | 0, j = y | 0; x -= i; y -= j; i += j * NV; var a = HS[i], b = HS[i + 1], c = HS[i + NV], d = HS[i + NV + 1];
    return x + y < 1 ? a + (b - a) * x + (c - a) * y : d + (c - d) * (1 - x) + (b - d) * (1 - y);
  }
  function pente(u, v) { return hyp(haut(u + 0.5, v) - haut(u - 0.5, v), haut(u, v + 0.5) - haut(u, v - 0.5)) / T; }
  function voieA(u, v) { var d = 99; L.VOIES.forEach(function (w) { for (var k = 1; k < w.p.length; k++) { var a = w.p[k - 1], b = w.p[k], x = b[0] - a[0], y = b[1] - a[1], q = borne(((u - a[0]) * x + (v - a[1]) * y) / (x * x + y * y), 0, 1); d = min(d, hyp(u - a[0] - x * q, v - a[1] - y * q)); } }); return d; }
  function rect(r, u, v) { return hyp(max(r.u - u, 0, u - r.u - r.w), max(r.v - v, 0, v - r.v - r.h)); }

  var arbres = []; // [espèce, u, v, échelle, teinte]
  (function planter() {
    var essais = 0, obst = L.SPOTS.concat(L.DOCKS, L.OBJETS, L.CIBLES, [L.SOMMET, L.CRIQUE]).map(function (o) { return [o.x / T - L.X0, o.y / T - L.Y0]; }), nb = { p: 0, b: 0, f: 0 };
    L.HABITANTS.forEach(function (h) { h.p.forEach(function (q) { obst.push(q); }); });
    function libre(u, v) {
      if (TU[(v | 0) * N + (u | 0)] !== V.GRASS || voieA(u, v) < 1.5 || u > 5 && u < 29 && v > 25 && v < 28.9) return false;
      if (L.BATS.some(function (b) { return rect(b, u, v) < 0.9; }) || obst.some(function (o) { return hyp(o[0] - u, o[1] - v) < 1.5; }) || arbres.some(function (a) { return hyp(a[1] - u, a[2] - v) < (a[0] === 'pin' ? 0.62 : 0.95); })) return false;
      return !L.RAMPES.some(function (r) { var x = (u + L.X0) * T - r.x, y = (v + L.Y0) * T - r.y, a = x * r.c + y * r.s, w = -x * r.s + y * r.c; return a > -190 && a < 430 && abs(w) < 62; });
    }
    while (arbres.length < 190 && essais++ < 9000) {
      var u = entre(1, N - 1), v = entre(1, N - 1), m = L.marge(u, v), h = haut(u, v), s = pente(u, v); if (m < 1 || s > 0.95 || !libre(u, v)) continue;
      var bois = sin(u * 0.55 + 0.4) + cos(v * 0.5 - u * 0.2) + (u > 12 && v < 12 ? 0.5 : 0);
      if (m < 2.5 && h < 9) { if (nb.p < 34) { nb.p++; arbres.push(['palmier', u, v, entre(0.8, 1.15), alea()]); } }
      else if (h > 120) { if (alea() < 0.25) arbres.push(['pin', u, v, entre(0.55, 0.8), alea()]); }
      else if (bois > -0.1 && h > 4) { arbres.push([alea() < 0.2 ? 'arbreA' : 'pin', u, v, entre(0.72, 1.12), alea()]); nb.b++; }
      else if (nb.f < 26) { nb.f++; arbres.push(['arbreB', u, v, entre(0.62, 0.9), alea()]); }
    }
  })();

  function* peindreSol(S) { // image du sol : sable, herbe, roche, chemins, routes et piste, vus de dessus
    var n = 512, c = toile(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data, i, j, k, q = n / N;
    var SAB = [205, 178, 124], HUM = [150, 122, 82], H1 = [92, 128, 54], H2 = [126, 142, 66], ROC = [122, 112, 100], ROC2 = [88, 80, 78], VASE = [66, 104, 98];
    for (j = 0; j < n; j++) { if (j % 48 === 47) yield; for (i = 0; i < n; i++) {
      var u = (i + 0.5) / q, v = (j + 0.5) / q, m = L.marge(u, v), h = haut(u, v), s = pente(u, v), b = sin(u * 2.3 + sin(v * 1.7) * 1.3) * 0.5 + sin(v * 3.1 - u * 1.2 + sin(u * 4.1) * 0.8) * 0.3 + sin(u * 9.7 + v * 7.1) * 0.12;
      var sab = 1 - lisse(1.15, 1.75, m + b * 0.28), hu = 1 - lisse(0.1, 0.62, m + b * 0.05), ro = lisse(0.62, 1.05, s + b * 0.12), va = 1 - lisse(-0.75, -0.1, m), t = lisse(8, 120, h) * 0.75 + b * 0.35; k = (j * n + i) * 4;
      for (var e = 0; e < 3; e++) {
        var w = H1[e] + (H2[e] - H1[e]) * borne(t, 0, 1); w += (SAB[e] - w) * sab; w += (HUM[e] - w) * hu * 0.75; w += (ROC[e] + (ROC2[e] - ROC[e]) * borne(0.5 + b, 0, 1) - w) * ro; w += (VASE[e] - w) * va; d[k + e] = w * (1 + b * 0.07);
      }
      d[k + 3] = 255;
    } }
    g.putImageData(im, 0, 0); yield;
    var C = toile(S, S), z = C.getContext('2d'), r, a, x, y; z.imageSmoothingEnabled = true; z.drawImage(c, 0, 0, S, S); z.scale(S / N, S / N); z.lineJoin = z.lineCap = 'round';
    for (i = 0; i < 2600; i++) { u = entre(0, N); v = entre(0, N); m = L.marge(u, v); if (m < 0.3) continue; r = m > 1.6; z.fillStyle = r ? ['rgba(40,72,22,.22)', 'rgba(150,170,70,.2)', 'rgba(210,190,90,.14)', 'rgba(230,120,150,.3)'][i % 11 ? i % 3 : 3] : 'rgba(255,240,200,.18)'; a = entre(0.03, r ? 0.2 : 0.08); z.beginPath(); z.ellipse(u, v, a, a * 0.6, alea() * 3, 0, 7); z.fill(); }
    arbres.forEach(function (t) { x = z.createRadialGradient(t[1], t[2], 0, t[1], t[2], 0.62 * t[3]); x.addColorStop(0, 'rgba(24,26,14,.62)'); x.addColorStop(1, 'rgba(24,26,14,0)'); z.fillStyle = x; z.fillRect(t[1] - 1, t[2] - 1, 2, 2); });
    function ligne(p, l, col, tirets) { z.beginPath(); p.forEach(function (o, k) { if (k) z.lineTo(o[0], o[1]); else z.moveTo(o[0], o[1]); }); z.setLineDash(tirets || []); z.lineWidth = l; z.strokeStyle = col; z.stroke(); z.setLineDash([]); }
    /* place du village, cour du hangar, terrasse du sommet : dalles */
    [[3, 10, 3.1, 14.1], [13, 22.8, 9, 3.1], [19.8, 9, 5.4, 4.6]].forEach(function (o, k) {
      z.save(); z.beginPath(); z.rect(o[0], o[1], o[2], o[3]); z.clip(); z.fillStyle = ['#a89474', '#8b8a86', '#a59a8a'][k]; z.fillRect(o[0], o[1], o[2], o[3]);
      for (y = 0; y < o[3]; y += 0.34) for (x = (Math.round(y / 0.34) % 2) * -0.25; x < o[2]; x += 0.5) { z.fillStyle = 'rgba(' + (alea() < 0.5 ? '255,240,214' : '60,46,40') + ',' + entre(0.03, 0.16) + ')'; z.fillRect(o[0] + x + 0.015, o[1] + y + 0.015, 0.47, 0.31); }
      z.restore(); z.strokeStyle = 'rgba(70,56,46,.5)'; z.lineWidth = 0.06; z.strokeRect(o[0], o[1], o[2], o[3]);
    });
    [[[7.4, 17], [5, 17]], [[8.4, 19], [7, 19]], [[12.4, 3.2 + 3.6], [12.2, 8.9]], [[15.4, 26], [15.4, 29.6]], [[27, 21.5], [30.2, 21.5]], [[22, 12.2], [22, 13.8]]].forEach(function (p) { ligne(p, 0.7, 'rgba(150,122,84,.55)'); ligne(p, 0.46, 'rgba(178,150,106,.8)'); });
    L.VOIES.forEach(function (w) { ligne(w.p, 2.16, 'rgba(96,84,62,.55)'); });
    L.VOIES.forEach(function (w) { ligne(w.p, 1.86, '#54515a'); }); L.VOIES.forEach(function (w) { ligne(w.p, 1.72, w.k === 'lacet' ? '#5e5b61' : '#5a5762'); ligne(w.p, 0.05, 'rgba(236,214,150,.85)', [0.34, 0.3]); });
    /* piste */
    z.fillStyle = 'rgba(96,84,62,.55)'; z.fillRect(5.85, 25.9, 22.4, 2.2); z.fillStyle = '#4b4953'; z.fillRect(6, 26, 22.1, 2);
    for (i = 0; i < 80; i++) { z.fillStyle = 'rgba(' + (i % 2 ? '20,18,24' : '130,126,132') + ',.10)'; z.fillRect(entre(6, 26), entre(26, 27.8), entre(0.6, 3), entre(0.03, 0.16)); }
    z.fillStyle = '#e6e2d8'; for (x = 9.6; x < 25; x += 1.5) z.fillRect(x, 26.96, 0.85, 0.08); z.fillRect(6.1, 26.06, 21.9, 0.05); z.fillRect(6.1, 27.89, 21.9, 0.05);
    for (y = 26.24; y < 27.8; y += 0.24) { z.fillRect(6.5, y, 1, 0.12); z.fillRect(26.7, y, 1, 0.12); }
    z.font = '900 0.8px Rubik, sans-serif'; z.textAlign = 'center'; z.textBaseline = 'middle'; [[8.5, PI / 2], [25.9, -PI / 2]].forEach(function (o) { z.save(); z.translate(o[0], 27); z.rotate(o[1]); z.fillText('BG', 0, 0.03, 1.5); z.restore(); });
    /* cible peinte devant l'observatoire, terrain de boules au village */
    z.strokeStyle = 'rgba(255,214,120,.8)'; z.lineWidth = 0.07; [0.3, 0.7].forEach(function (r) { z.beginPath(); z.arc(22.5, 13, r, 0, 7); z.stroke(); });
    var gr = toile(128, 128), p = gr.getContext('2d'), di = p.createImageData(128, 128); for (i = 0; i < 16384; i++) { k = 128 + (alea() - 0.5) * 120; di.data[i * 4] = di.data[i * 4 + 1] = di.data[i * 4 + 2] = k; di.data[i * 4 + 3] = 255; } p.putImageData(di, 0, 0);
    return { sol: texture(C, true), grain: texture(gr, false, true) };
  }
  yield; yield* (function* terrain() {
    var ps = [], ns = [], us = [], ix = [], i, j, k, e = PAS_(), x, y; function PAS_() { return COTE / (NV - 1); }
    function h(i, j) { return HS[borne(j, 0, NV - 1) * NV + borne(i, 0, NV - 1)]; }
    for (j = 0; j < NV; j++) for (i = 0; i < NV; i++) { ps.push(i * e, h(i, j), j * e); x = (h(i - 1, j) - h(i + 1, j)) / (2 * e); y = (h(i, j - 1) - h(i, j + 1)) / (2 * e); k = 1 / hyp(x, 1, y); ns.push(x * k, k, y * k); us.push(i / (NV - 1), 1 - j / (NV - 1)); }
    for (j = 0; j < NV - 1; j++) for (i = 0; i < NV - 1; i++) { k = j * NV + i; if (max(HS[k], HS[k + 1], HS[k + NV], HS[k + NV + 1]) < -20) continue; ix.push(k, k + NV, k + 1, k + NV + 1, k + 1, k + NV); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(us, 2)); g.setIndex(ix); g.computeBoundingSphere();
    var t = yield* peindreSol(ctx.q.niveau > 0 && !ctx.leger ? 2048 : 1024), m = new THREE.MeshLambertMaterial({ map: t.sol });
    m.onBeforeCompile = function (s) { s.uniforms.uGrain = { value: t.grain }; s.fragmentShader = 'uniform sampler2D uGrain;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= .62 + .42 * texture2D(uGrain, vUv * 61.).g + .34 * texture2D(uGrain, vUv * 13.3).g;'); };
    var o = new THREE.Mesh(g, m); o.position.set(X0, 0, Y0); o.receiveShadow = true; o.name = 'ile-relief'; o.renderOrder = 1; groupe.add(o);
  })();

  /* ================= atlas des objets : 8 × 8 cases de 256 × 128, avec les fenêtres allumées ================= */
  var EC = ctx.leger ? 0.5 : 1, AT = toile(2048 * EC, 1024 * EC), EM = toile(2048 * EC, 1024 * EC), ga = AT.getContext('2d'), ge = EM.getContext('2d'), nCase = 0; ga.scale(EC, EC); ge.scale(EC, EC); ge.fillStyle = '#000'; ge.fillRect(0, 0, 2048, 1024);
  function carreau(dessin) { var k = nCase++; [ga, ge].forEach(function (g) { g.save(); g.translate(k % 8 * 256, (k >> 3) * 128); g.beginPath(); g.rect(0, 0, 256, 128); g.clip(); }); dessin(ga, ge); ga.restore(); ge.restore(); return k; }
  function planches(g, n, f) { for (var i = 0; i < n; i++) { g.fillStyle = 'rgba(' + (alea() < 0.5 ? '0,0,0' : '255,255,255') + ',' + entre(0.02, f || 0.1) + ')'; g.fillRect(0, i * 128 / n, 256, 128 / n); g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(0, i * 128 / n, 256, 1.6); } }
  function uni(g, c) { g.fillStyle = c; g.fillRect(0, 0, 256, 128); }
  var BLANC = carreau(function (g) { uni(g, '#fff'); }), LAMES = carreau(function (g) { uni(g, '#fff'); planches(g, 9); });
  var TUILES = carreau(function (g) { uni(g, '#e6e0da'); for (var y = 0; y < 8; y++) for (var x = -1; x < 16; x++) { var a = x * 16 + y % 2 * 8; g.fillStyle = 'rgba(' + (alea() < 0.5 ? '0,0,0' : '255,240,220') + ',' + entre(0, 0.2) + ')'; g.fillRect(a, y * 16, 15, 16); g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(a, y * 16 + 13, 16, 3); g.fillRect(a, y * 16, 1.4, 16); } });
  var TOLE = carreau(function (g) { uni(g, '#eceae6'); for (var x = 0; x < 256; x += 8) { var l = g.createLinearGradient(x, 0, x + 8, 0); l.addColorStop(0, 'rgba(0,0,0,.3)'); l.addColorStop(0.5, 'rgba(255,255,255,.2)'); l.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = l; g.fillRect(x, 0, 8, 128); } });
  var PIERRE = carreau(function (g) { uni(g, '#d8d2c6'); for (var y = 0; y < 6; y++) for (var x = -1; x < 8; x++) { g.fillStyle = 'rgba(' + (alea() < 0.5 ? '0,0,0' : '255,250,235') + ',' + entre(0.03, 0.2) + ')'; g.fillRect(x * 34 + y % 2 * 17 + 1.5, y * 21.4 + 1.5, 31, 18.6); } });
  var PONT = carreau(function (g) { uni(g, '#d2bd9c'); for (var x = 0; x < 16; x++) { g.fillStyle = 'rgba(' + (alea() < 0.5 ? '40,24,12' : '255,235,200') + ',' + entre(0.03, 0.22) + ')'; g.fillRect(x * 16, 0, 15, 128); g.fillStyle = 'rgba(20,12,8,.6)'; g.fillRect(x * 16 + 14.6, 0, 1.6, 128); g.fillRect(x * 16 + 6, 8, 2, 2); g.fillRect(x * 16 + 6, 118, 2, 2); } });
  var CHEVRON = carreau(function (g) { uni(g, '#e9e4d8'); g.fillStyle = '#ff6a2a'; for (var x = -1; x < 4; x++) { g.beginPath(); g.moveTo(x * 64 + 10, 0); g.lineTo(x * 64 + 42, 0); g.lineTo(x * 64 + 74, 64); g.lineTo(x * 64 + 42, 128); g.lineTo(x * 64 + 10, 128); g.lineTo(x * 64 + 42, 64); g.fill(); } for (x = 0; x < 256; x += 32) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, 0, 1.6, 128); } g.fillStyle = '#2c2a34'; g.fillRect(0, 0, 256, 7); g.fillRect(0, 121, 256, 7); });
  var RAYE = carreau(function (g) { for (var x = 0; x < 16; x++) { g.fillStyle = x % 2 ? '#fff' : '#ff5a48'; g.fillRect(x * 16, 0, 16, 128); } });
  var NOIR = carreau(function (g, e) { var l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#141318'); l.addColorStop(1, '#3a3634'); g.fillStyle = l; g.fillRect(0, 0, 256, 128); g.fillStyle = '#5b5148'; g.fillRect(14, 74, 60, 54); g.fillStyle = '#8a4b34'; g.fillRect(180, 60, 50, 68); g.fillStyle = '#c8b070'; g.fillRect(96, 92, 40, 36); [40, 120, 200].forEach(function (x) { g.fillStyle = e.fillStyle = '#ffd79a'; g.fillRect(x, 6, 24, 5); e.globalAlpha = 0.25; e.fillRect(x - 24, 11, 72, 117); e.globalAlpha = 1; }); });
  var LAMPE = carreau(function (g, e) { uni(g, '#ffe6b0'); uni(e, '#ffd08a'); }), LUEUR = carreau(function (g, e) { uni(g, '#9fe8ff'); uni(e, '#6fd8ff'); });
  var ENSEIGNE = carreau(function (g, e) { uni(g, '#1d5f63'); [g, e].forEach(function (k, i) { k.fillStyle = i ? '#c89a50' : '#ffe2a0'; k.font = '900 44px Rubik, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('LE BAZAR', 128, 44, 230); k.font = '700 24px Rubik, sans-serif'; k.fillText('gaufres · voiles · colle', 128, 92, 226); }); g.strokeStyle = '#ffe2a0'; g.lineWidth = 4; g.strokeRect(6, 6, 244, 116); });
  var PANNEAU = carreau(function (g) { uni(g, '#f1e7cf'); g.fillStyle = '#2f5d8c'; g.font = '900 40px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PORT-BIGORNE', 128, 44, 230); g.font = '700 22px Rubik, sans-serif'; g.fillStyle = '#c0433a'; g.fillText('142 habitants, 6 000 mouettes', 128, 92, 232); g.strokeStyle = '#2f5d8c'; g.lineWidth = 5; g.strokeRect(5, 5, 246, 118); });
  function fenetre(g, e, x, y, w, h, vol, allume) {
    if (vol) { g.fillStyle = vol; g.fillRect(x - w * 0.5, y, w * 0.44, h); g.fillRect(x + w * 1.06, y, w * 0.44, h); g.fillStyle = 'rgba(0,0,0,.25)'; for (var k = 3; k < h; k += 6) { g.fillRect(x - w * 0.46, y + k, w * 0.36, 1.5); g.fillRect(x + w * 1.1, y + k, w * 0.36, 1.5); } }
    g.fillStyle = '#f3ecdc'; g.fillRect(x - 4, y - 4, w + 8, h + 8); var l = g.createLinearGradient(x, y, x + w, y + h); l.addColorStop(0, '#3c5a72'); l.addColorStop(0.5, '#7fa6b8'); l.addColorStop(1, '#2c4458'); g.fillStyle = l; g.fillRect(x, y, w, h);
    if (allume) { e.fillStyle = allume; e.fillRect(x, y, w, h); e.fillStyle = 'rgba(0,0,0,.45)'; e.fillRect(x + 2, y, w * 0.18, h); e.fillRect(x + w * 0.8, y, w * 0.18, h); }
    g.fillStyle = '#f3ecdc'; g.fillRect(x + w / 2 - 1.5, y, 3, h); g.fillRect(x, y + h * 0.42, w, 3); e.fillStyle = '#000'; e.fillRect(x + w / 2 - 1.5, y, 3, h); e.fillRect(x, y + h * 0.42, w, 3);
    g.fillStyle = '#7a4a2c'; g.fillRect(x - 6, y + h + 4, w + 12, 8); for (k = 0; k < 7; k++) { g.fillStyle = ['#e8486a', '#ffcf4a', '#f3f0ff', '#4f8a3a'][k % 4]; g.beginPath(); g.arc(x - 3 + k * (w + 6) / 6, y + h + 2, 4, 0, 7); g.fill(); }
  }
  var VOLETS = ['#2c6e78', '#c0433a', '#f3ecdc', '#3f5b8a', '#e8b23e', '#4a7a4a'];
  function facade(col, porte, nf, i) { // porte : -1 sans, sinon position 0-1
    return carreau(function (g, e) {
      uni(g, col); planches(g, 11, 0.09); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 112, 256, 16); g.fillStyle = '#efe6d4'; g.fillRect(0, 0, 7, 128); g.fillRect(249, 0, 7, 128);
      for (var k = 0; k < nf; k++) { var x = 256 * (k + 0.5) / nf - 18; if (porte >= 0 && abs(x + 18 - porte * 256) < 44) continue; fenetre(g, e, x, 34, 36, 50, VOLETS[(i + k * (nf > 2 ? 0 : 1)) % 6], (i * 3 + k) % 5 < 3 ? ['#ffc873', '#ffb45a', '#ffe0a8'][(i + k) % 3] : null); }
      if (porte >= 0) { x = porte * 256 - 21; g.fillStyle = '#f3ecdc'; g.fillRect(x - 5, 20, 52, 108); g.fillStyle = VOLETS[(i + 2) % 6]; g.fillRect(x, 25, 42, 103); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 6, 72, 30, 40); g.fillStyle = '#8fb4c4'; g.fillRect(x + 8, 34, 26, 28); e.fillStyle = '#ffca80'; e.fillRect(x + 8, 34, 26, 28); g.fillStyle = '#e8c050'; g.beginPath(); g.arc(x + 36, 80, 3, 0, 7); g.fill(); }
    });
  }

  /* ================= volumes ================= */
  function Tas() { this.p = []; this.n = []; this.u = []; this.c = []; this.o = [0, 0, 0]; this.k = 1; this.s = 0; }
  Tas.prototype = {
    en: function (x, y, z, a) { this.o = [x, y, z]; this.k = cos(a || 0); this.s = sin(a || 0); return this; }, // repère local, tourné de a autour de la verticale
    pt: function (q) { return [this.o[0] + q[0] * this.k + q[2] * this.s, this.o[1] + q[1], this.o[2] - q[0] * this.s + q[2] * this.k]; },
    tri: function (a, b, c, cas, col, uv) { this.poly([a, b, c], cas, col, uv || [[0, 0], [1, 0], [0.5, 1]]); },
    quad: function (a, b, c, d, cas, col, ru, rv) { ru = ru || 1; rv = rv || 1; this.poly([a, b, c, d], cas, col, [[0, 0], [ru, 0], [ru, rv], [0, rv]]); },
    poly: function (P, cas, col, uv) {
      var q = P.map(this.pt, this), a = q[0], b = q[1], c = q[2], x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2, l = hyp(nx, ny, nz) || 1, i, k, t; cas = cas || 0; col = col || [1, 1, 1];
      for (i = 2; i < q.length; i++) for (k = 0; k < 3; k++) { t = k ? i - 2 + k : 0; this.p.push(q[t][0], q[t][1], q[t][2]); this.n.push(nx / l, ny / l, nz / l); this.c.push(col[0], col[1], col[2]); this.u.push((cas % 8 + 0.012 + uv[t][0] * 0.976) / 8, 1 - ((cas >> 3) + 0.985 - uv[t][1] * 0.97) / 8); }
    },
    boite: function (x, y, z, lx, h, lz, cas, col, dess) { var a = x - lx / 2, b = x + lx / 2, c = z - lz / 2, d = z + lz / 2, H = y + h; this.quad([a, y, d], [b, y, d], [b, H, d], [a, H, d], cas, col); this.quad([b, y, c], [a, y, c], [a, H, c], [b, H, c], cas, col); this.quad([b, y, d], [b, y, c], [b, H, c], [b, H, d], cas, col); this.quad([a, y, c], [a, y, d], [a, H, d], [a, H, c], cas, col); this.quad([a, H, d], [b, H, d], [b, H, c], [a, H, c], dess != null ? dess : cas, col); },
    cyl: function (x, y, z, r0, r1, h, n, cas, col, sans) { for (var i = 0; i < n; i++) { var a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, H = y + h, p = [x + sin(a) * r0, y, z + cos(a) * r0], q = [x + sin(b) * r0, y, z + cos(b) * r0], r = [x + sin(b) * r1, H, z + cos(b) * r1], s = [x + sin(a) * r1, H, z + cos(a) * r1]; if (r1 < 0.01) this.tri(p, q, r, cas, col); else { this.quad(p, q, r, s, cas, col); if (!sans) this.tri(s, r, [x, H, z], cas, col); } } },
    barre: function (a, b, e, cas, col) { // poutre carrée entre deux points
      var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hyp(dx, dy, dz) || 1, v = new THREE.Vector3(dx / l, dy / l, dz / l), w = new THREE.Vector3(0, 1, 0); if (abs(v.y) > 0.95) w.set(1, 0, 0); var s = new THREE.Vector3().crossVectors(v, w).normalize().multiplyScalar(e / 2), t = new THREE.Vector3().crossVectors(s, v).normalize().multiplyScalar(e / 2);
      function q(o, i, j) { return [o[0] + s.x * i + t.x * j, o[1] + s.y * i + t.y * j, o[2] + s.z * i + t.z * j]; } var S = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (var k = 0; k < 4; k++) { var m = S[k], n = S[(k + 1) % 4]; this.quad(q(b, m[0], m[1]), q(b, n[0], n[1]), q(a, n[0], n[1]), q(a, m[0], m[1]), cas, col); }
    },
    roc: function (x, y, z, r, col) { var g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position.array, i, k, v = [], f = {}; for (i = 0; i < a.length; i += 3) { k = Math.round(a[i] * 50) + ',' + Math.round(a[i + 1] * 50) + ',' + Math.round(a[i + 2] * 50); f[k] = f[k] || entre(0.72, 1.18); v.push([x + a[i] * r * f[k], y + a[i + 1] * r * f[k] * 0.72, z + a[i + 2] * r * f[k]]); } for (i = 0; i < v.length; i += 3) { k = entre(0.86, 1.12); this.tri(v[i], v[i + 1], v[i + 2], PIERRE, [col[0] * k, col[1] * k, col[2] * k]); } },
    maille: function (mat, nom) { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); var m = new THREE.Mesh(g, mat); m.name = nom; m.castShadow = m.receiveShadow = true; return m; }
  };
  var A = new Tas(), B = new Tas(), D = new Tas(), G = new Tas(); // village, piste et levant, sommet, tremplins
  var lampes = [], BOIS = lin('#8a6040'), BOISC = lin('#b08a5c'), CREME = lin('#d8cfbc'), METAL = lin('#8d9299'), ROUGE = lin('#c23b30'), SOMBRE = lin('#33303a'), TOILEC = ['#e8604c', '#f2c14e', '#2ea6a0', '#e98aa6', '#4f86c6'].map(function (c) { return lin(c, 0.85); });
  function mx(u) { return X0 + u * T; } function mz(v) { return Y0 + v * T; }
  function tasDe(u, v) { return u > 18 && v < 15.5 ? D : v > 22 && u > 11 || u > 27 ? B : A; }
  function lampe(Q, x, z, sol, h, col) { Q.en(x, sol, z); Q.cyl(0, 0, 0, 1.1, 0.7, h, 6, BLANC, SOMBRE, true); Q.boite(0, h, 0, 3.4, 4.4, 3.4, LAMPE, [1, 1, 1]); Q.cyl(0, h + 4.4, 0, 3.2, 0, 2.4, 6, BLANC, SOMBRE); lampes.push([x, sol + h + 2, z, 30, col || [1, 0.68, 0.34], sol]); }

  function maison(b, i) {
    var ew = b.f === 'e' || b.f === 'o', Q = tasDe(b.u, b.v), W = (ew ? b.h : b.w) * T - 7, P = (ew ? b.w : b.h) * T - 9, H = Math.round(b.z * 0.66), F = b.z + 3, r = { s: 0, e: PI / 2, n: PI, o: -PI / 2 }[b.f], col = b.c, mur = lin(col), toit = lin(b.t, 1.15), x = W / 2, z = P / 2, d = 4.5, baz = b.k === 'bazar', cap = b.k === 'capitainerie', k;
    Q.en(mx(b.u + b.w / 2), b.sol, mz(b.v + b.h / 2), r); var fa = facade(col, baz ? 0.5 : i % 2 ? 0.27 : 0.73, baz ? 4 : 3, i), co = facade(col, -1, 2, i + 1);
    Q.boite(0, -9, 0, W + 3, 11, P + 3, PIERRE, lin('#9a8e80'));
    Q.quad([-x, 1, z], [x, 1, z], [x, H, z], [-x, H, z], fa); Q.quad([x, 1, -z], [-x, 1, -z], [-x, H, -z], [x, H, -z], co); Q.quad([x, 1, z], [x, 1, -z], [x, H, -z], [x, H, z], co); Q.quad([-x, 1, -z], [-x, 1, z], [-x, H, z], [-x, H, -z], co);
    Q.tri([x, H, z], [x, H, -z], [x, F - 1, 0], LAMES, mur); Q.tri([-x, H, -z], [-x, H, z], [-x, F - 1, 0], LAMES, mur);
    var e = H - (F - H) * d / z, bx = x + d, bz = z + d; // pans du toit et rives
    Q.quad([-bx, e, bz], [bx, e, bz], [bx, F, 0], [-bx, F, 0], TUILES, toit); Q.quad([bx, e, -bz], [-bx, e, -bz], [-bx, F, 0], [bx, F, 0], TUILES, toit); Q.quad([-bx, F - 1.8, 0], [bx, F - 1.8, 0], [bx, e - 1.8, bz], [-bx, e - 1.8, bz], LAMES, CREME); Q.quad([bx, F - 1.8, 0], [-bx, F - 1.8, 0], [-bx, e - 1.8, -bz], [bx, e - 1.8, -bz], LAMES, CREME);
    [1, -1].forEach(function (s) { Q.quad([-bx, e - 1.8, s * bz], [bx, e - 1.8, s * bz], [bx, e, s * bz], [-bx, e, s * bz], BLANC, CREME); Q.quad([bx, e - 1.8, -s * bz], [-bx, e - 1.8, -s * bz], [-bx, e, -s * bz], [bx, e, -s * bz], BLANC, CREME); Q.barre([s * bx, e - 0.6, bz], [s * bx, F - 0.6, 0], 2, BLANC, CREME); Q.barre([s * bx, F - 0.6, 0], [s * bx, e - 0.6, -bz], 2, BLANC, CREME); });
    k = i % 2 ? 0.55 : -0.55; Q.boite(x * k, F - 9, -z * 0.35, 6, 13, 6, PIERRE, lin('#a8604a')); Q.boite(x * k, F + 4, -z * 0.35, 7.4, 1.4, 7.4, BLANC, SOMBRE);
    if (baz) { // auvent rayé, enseigne, étals de bric-à-brac
      for (k = -1; k <= 1; k += 2) Q.cyl(k * x * 0.92, 0, z + 14, 0.8, 0.8, 13, 5, BLANC, CREME, true); Q.quad([-x, 13, z + 15], [x, 13, z + 15], [x, 18, z + 0.5], [-x, 18, z + 0.5], RAYE); Q.quad([x, 13, z + 15], [-x, 13, z + 15], [-x, 18, z + 0.5], [x, 18, z + 0.5], RAYE, [0.6, 0.6, 0.6]); Q.quad([-x, 10.6, z + 15], [x, 10.6, z + 15], [x, 13, z + 15], [-x, 13, z + 15], RAYE);
      Q.boite(0, e + 2.5, bz + 0.6, 46, 11, 1.6, ENSEIGNE); for (k = 0; k < 6; k++) { var kx = (k < 3 ? -34 + k * 9 : 16 + (k - 3) * 9); Q.boite(kx, 0, z + 7, 8, 5 + k % 3, 7, LAMES, k % 2 ? BOISC : BOIS); Q.cyl(kx, 5 + k % 3, z + 7, 3, 2.2, 2.4, 6, BLANC, TOILEC[k % 5]); }
    } else {
      var px = (i % 2 ? 0.27 : 0.73) * W - x; Q.boite(px, -3, z + 5, 14, 4.2, 9, LAMES, BOISC); Q.quad([px - 9, H - 3, z + 10], [px + 9, H - 3, z + 10], [px + 9, H, z], [px - 9, H, z], TUILES, toit); Q.quad([px + 9, H - 3.4, z + 10], [px - 9, H - 3.4, z + 10], [px - 9, H - 0.4, z], [px + 9, H - 0.4, z], BLANC, CREME); [-8, 8].forEach(function (s) { Q.boite(px + s, 0, z + 9, 1.2, H - 3, 1.2, BLANC, CREME); });
      if (i % 3 === 0) { Q.boite(-px * 0.9, 0, z + 5, 14, 4.4, 4.6, LAMES, BOIS); Q.boite(-px * 0.9, 4.4, z + 5, 12, 1.6, 3.4, BLANC, lin('#5b8a3c')); } else { Q.cyl(-px * 0.9, 0, z + 5, 3, 3.4, 7, 8, LAMES, BOISC); Q.cyl(-px * 0.9 + 7, 0, z + 5, 2.6, 2.6, 5, 7, LAMES, TOILEC[i % 5]); }
    }
    if (cap) { Q.cyl(0, F, 0, 0.7, 0.5, 24, 5, BLANC, CREME, true); Q.quad([0, F + 14, 0], [13, F + 14, 0], [13, F + 22, 0], [0, F + 22, 0], RAYE); Q.quad([13, F + 14, 0], [0, F + 14, 0], [0, F + 22, 0], [13, F + 22, 0], RAYE); }
  }
  function cloche(b) { // campanile du village
    A.en(mx(b.u + 0.5), b.sol, mz(b.v + 0.5)); var H = b.z - 24, c = lin(b.c, 0.86), k; A.boite(0, -8, 0, 27, 12, 27, PIERRE, lin('#9a8e80')); A.boite(0, 4, 0, 23, H - 4, 23, PIERRE, c); A.boite(0, H, 0, 27, 2.4, 27, BLANC, CREME);
    for (k = 0; k < 4; k++) A.boite(k % 2 ? 9.6 : -9.6, H + 2.4, k < 2 ? 9.6 : -9.6, 4, 12, 4, PIERRE, c); A.boite(0, H + 14.4, 0, 27, 2.2, 27, BLANC, CREME); A.cyl(0, H + 3.6, 0, 6, 2.6, 8.4, 9, BLANC, lin('#b98a2e')); A.barre([-9, H + 13, 0], [9, H + 13, 0], 1.6, BLANC, BOIS);
    A.en(mx(b.u + 0.5), b.sol, mz(b.v + 0.5), PI / 4); A.cyl(0, H + 16.6, 0, 21, 0, 23, 4, TUILES, lin(b.t)); A.en(mx(b.u + 0.5), b.sol, mz(b.v + 0.5)); A.cyl(0, b.z + 14, 0, 0.5, 0.5, 9, 4, BLANC, SOMBRE, true); A.boite(3, b.z + 19, 0, 8, 2.6, 0.8, BLANC, lin('#d8a83a'));
    [[0, 11.7, 0], [PI / 2, 11.7, 0], [PI, 11.7, 0], [-PI / 2, 11.7, 0]].forEach(function (o) { A.en(mx(b.u + 0.5), b.sol, mz(b.v + 0.5), o[0]); A.boite(0, H - 15, 11.6, 11, 11, 0.8, LAMPE, [0.95, 0.9, 0.8]); A.barre([0, H - 9.5, 12.3], [0, H - 5.4, 12.3], 0.9, BLANC, SOMBRE); A.barre([0, H - 9.5, 12.3], [3, H - 8, 12.3], 0.9, BLANC, SOMBRE); });
  }
  function hangar(b) { // voûte en tôle, ouverte côté piste
    var W = b.w * T - 8, P = b.h * T - 6, x = W / 2, z = P / 2, n = 12, c = lin(b.c), r = lin(b.t), k, m = 9, Q = B, pr = []; Q.en(mx(b.u + b.w / 2), b.sol, mz(b.v + b.h / 2));
    for (k = 0; k <= n; k++) { var a = PI * k / n; pr.push([-cos(a) * x, m + sin(a) * (b.z - m)]); } Q.boite(0, -8, 0, W + 4, 8.6, P + 4, PIERRE, lin('#9a968e'));
    [-1, 1].forEach(function (s) { Q.boite(s * x, 0, 0, 3, m, P, TOLE, c); });
    for (k = 0; k < n; k++) { var p = pr[k], q = pr[k + 1], tc = k % 4 === 1 ? r : c; Q.quad([p[0], p[1], -z], [p[0], p[1], z], [q[0], q[1], z], [q[0], q[1], -z], TOLE, tc); Q.quad([q[0], q[1] - 1, -z], [q[0], q[1] - 1, z], [p[0], p[1] - 1, z], [p[0], p[1] - 1, -z], BLANC, [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4]); }
    var dos = pr.map(function (p) { return [p[0], p[1], -z + 1]; }); for (k = 0; k < n; k++) { Q.tri(dos[k + 1], dos[k], [0, m, -z + 1], TOLE, c); Q.tri([pr[k][0], pr[k][1], z - 2], [pr[k + 1][0], pr[k + 1][1], z - 2], [0, b.z * 0.72, z - 2], TOLE, k % 2 ? r : c); } Q.quad([x, 0, -z], [-x, 0, -z], [-x, m, -z], [x, m, -z], TOLE, c);
    Q.quad([-x + 3, 0, -z + 3], [x - 3, 0, -z + 3], [x - 3, b.z * 0.72, -z + 3], [-x + 3, b.z * 0.72, -z + 3], NOIR); Q.quad([-x, 0.7, z], [x, 0.7, z], [x, 0.7, -z], [-x, 0.7, -z], BLANC, lin('#6d6a68'));
    Q.cyl(-x + 14, 0.7, 4, 4, 4, 11, 9, BLANC, ROUGE); Q.cyl(-x + 23, 0.7, 6, 4, 4, 11, 9, BLANC, TOILEC[1]); Q.boite(x - 15, 0.7, -6, 16, 9, 26, LAMES, BOISC); Q.boite(x - 15, 9.7, -10, 9, 5, 9, BLANC, TOILEC[2]); lampes.push([mx(b.u + 2), b.sol + 26, mz(b.v + 2), 46, [1, 0.72, 0.4], b.sol]);
  }
  function vigie(b) { // petite tour de la piste
    var Q = B, k; Q.en(mx(b.u + 0.5), b.sol, mz(b.v + 0.5), PI / 8); for (k = 0; k < 4; k++) Q.cyl(0, k * 9.5, 0, 12.4 - k * 0.8, 11.6 - k * 0.8, 9.5, 8, LAMES, k % 2 ? lin(b.t) : lin('#ddd6c8'), true);
    Q.cyl(0, 38, 0, 9, 15, 3, 8, BLANC, CREME); Q.cyl(0, 41, 0, 13, 15.5, 10, 8, LUEUR, [0.42, 0.6, 0.68], true); for (k = 0; k < 8; k++) { var a = k / 8 * 2 * PI; Q.barre([sin(a) * 13, 41, cos(a) * 13], [sin(a) * 15.5, 51, cos(a) * 15.5], 1.1, BLANC, CREME); } Q.cyl(0, 51, 0, 17.5, 16, 2, 8, BLANC, lin(b.t)); Q.cyl(0, 53, 0, 15, 3, 4, 8, BLANC, SOMBRE); Q.cyl(0, 57, 0, 0.5, 0.4, 15, 4, BLANC, ROUGE, true); Q.boite(0, 72, 0, 2.4, 2.4, 2.4, LAMPE, [1, 0.3, 0.2]); lampes.push([mx(b.u + 0.5), b.sol + 73, mz(b.v + 0.5), 34, [1, 0.16, 0.1], null]);
  }
  function observatoire(b) { // salle basse, grande coupole fendue, lunette
    var Q = D, cx = mx(b.u + b.w / 2), cz = mz(b.v + b.h / 2), c = lin(b.c, 0.86), k, j, n = 18, R = 25, y0 = 22; Q.en(cx, b.sol, cz);
    Q.boite(0, -14, 0, b.w * T - 2, 16, b.h * T - 2, PIERRE, lin('#a0968a')); var fa = facade('#e9e2d2', 0.5, 4, 2), co = facade('#e9e2d2', -1, 2, 3), x = b.w * T / 2 - 4, z = b.h * T / 2 - 4, H = 18; Q.quad([-x, 1, z], [x, 1, z], [x, H, z], [-x, H, z], fa); Q.quad([x, 1, -z], [-x, 1, -z], [-x, H, -z], [x, H, -z], co); Q.quad([x, 1, z], [x, 1, -z], [x, H, -z], [x, H, z], co); Q.quad([-x, 1, -z], [-x, 1, z], [-x, H, z], [-x, H, -z], co);
    Q.boite(0, H, 0, 2 * x + 4, 2.2, 2 * z + 4, BLANC, CREME); Q.cyl(8, H + 2, 0, R + 1.5, R + 1.5, 3.4, n, BLANC, lin('#7c8a92')); y0 = H + 5; var t = lin(b.t, 0.92), t2 = lin('#dfe6e6', 0.85);
    for (j = 0; j < 5; j++) for (k = 0; k < n; k++) { var a = (k + 0.5) / n * 2 * PI, b2 = (k + 1.5) / n * 2 * PI, e = j / 5 * PI / 2, f = (j + 1) / 5 * PI / 2; if ((k === 3 || k === 4) && j < 5) continue; var P = function (a, e) { return [8 + sin(a) * cos(e) * R, y0 + sin(e) * R * 0.94, cos(a) * cos(e) * R]; }; if (j < 4) Q.quad(P(a, e), P(b2, e), P(b2, f), P(a, f), TOLE, k % 3 ? t : t2, 0.12, 1); else Q.tri(P(a, e), P(b2, e), P(b2, f), BLANC, k % 3 ? t : t2); }
    Q.cyl(8, y0, 0, R - 2, 0, R * 0.8, 10, BLANC, lin('#241d3c')); a = 4.5 / n * 2 * PI; Q.barre([8, y0 + 5, 0], [8 + sin(a) * 26, y0 + 22, cos(a) * 26], 6, BLANC, lin('#e6e0d2')); Q.barre([8 + sin(a) * 26, y0 + 22, cos(a) * 26], [8 + sin(a) * 34, y0 + 27, cos(a) * 34], 7.4, BLANC, lin('#c8963a'));
    Q.boite(-34, H + 2, 6, 1.6, 12, 1.6, BLANC, SOMBRE); Q.cyl(-34, H + 14, 6, 1, 7, 3, 9, BLANC, CREME, true); lampes.push([cx, b.sol + 13, cz + z + 6, 40, [1, 0.7, 0.4], b.sol]);
    /* belvédère : garde-corps, longue-vue, bancs */
    var bord = [[19.9, 9.1], [19.9, 13.5], [25.1, 13.5], [25.1, 9.1]]; Q.en(0, 0, 0); for (k = 0; k < 3; k++) { var p = bord[k], q = bord[k + 1], m = Math.round(hyp(q[0] - p[0], q[1] - p[1]) / 0.8); for (j = 0; j < m; j++) { var u1 = p[0] + (q[0] - p[0]) * j / m, v1 = p[1] + (q[1] - p[1]) * j / m, u2 = p[0] + (q[0] - p[0]) * (j + 1) / m, v2 = p[1] + (q[1] - p[1]) * (j + 1) / m; if (voieA((u1 + u2) / 2, (v1 + v2) / 2) < 1.35 || L.RAMPES.some(function (r) { return hyp(r.x - mx(u1), r.y - mz(v1)) < 74; })) continue; var h1 = haut(u1, v1), h2 = haut(u2, v2); Q.boite(mx(u1), h1 - 1, mz(v1), 1.6, 10, 1.6, BLANC, CREME); Q.barre([mx(u1), h1 + 8.4, mz(v1)], [mx(u2), h2 + 8.4, mz(v2)], 1.2, BLANC, CREME); Q.barre([mx(u1), h1 + 4.6, mz(v1)], [mx(u2), h2 + 4.6, mz(v2)], 0.8, BLANC, CREME); } }
    Q.en(mx(24.5), L.HT, mz(10.2), 0.4); Q.cyl(0, 0, 0, 2, 1.2, 9, 6, BLANC, lin('#2f5d8c'), true); Q.barre([-3, 9.5, 0], [6, 12, 0], 3.2, BLANC, lin('#c8963a'));
  }
  L.BATS.forEach(function (b, i) { ({ cloche: cloche, hangar: hangar, vigie: vigie, observatoire: observatoire }[b.k] || maison)(b, i); });

  /* pontons : planches, pilotis, bollards, cordages */
  L.PONTONS.forEach(function (p, i) {
    var Q = p.u > 20 ? B : A, x0 = mx(p.u), x1 = mx(p.u + p.w), z0 = mz(p.v) + 2, z1 = mz(p.v + p.h) - 2, x; Q.en(0, 0, 0);
    for (x = x0; x < x1 - 1; x += 32) { Q.quad([x, 1.6, z1], [x + 32, 1.6, z1], [x + 32, 1.6, z0], [x, 1.6, z0], PONT, [0.86, 0.84, 0.8]); Q.quad([x, -0.6, z1], [x + 32, -0.6, z1], [x + 32, 1.6, z1], [x, 1.6, z1], LAMES, BOIS); Q.quad([x + 32, -0.6, z0], [x, -0.6, z0], [x, 1.6, z0], [x + 32, 1.6, z0], LAMES, BOIS); [z0, z1].forEach(function (z) { Q.cyl(x + 4, -26, z, 2, 2, 32, 6, LAMES, BOIS); }); }
    var bout = p.u > 20 ? x1 : x0; Q.quad([bout, -0.6, z0], [bout, -0.6, z1], [bout, 1.6, z1], [bout, 1.6, z0], LAMES, BOIS); if (p.u > 20) Q.quad([bout, -0.6, z1], [bout, -0.6, z0], [bout, 1.6, z0], [bout, 1.6, z1], LAMES, BOIS);
    for (x = x0 + 26; x < x1; x += 44) { Q.cyl(x, 1.6, z0 + 3, 1.8, 2.3, 4, 6, BLANC, SOMBRE); } lampe(Q, p.u > 20 ? x1 - 6 : x0 + 6, z1 - 3, 1.6, 22);
    if (i < 2) { Q.en(x0 + 92, 1.6, z1 - 5, 0.3); [0, 1, 2].forEach(function (k) { Q.boite(k * 7 - 7, k === 1 ? 5 : 0, 0, 7.4, 5, 5.4, TOLE, TOILEC[(k + i * 2) % 5]); }); Q.boite(0, 0, 0, 7.4, 5, 5.4, LAMES, BOISC); }
  });
  /* village : réverbères, bancs, fontaine, séchoirs à filets, barques, guirlandes de fanions */
  [[5.95, 11.6], [8.3, 14], [5.95, 16], [8.3, 17.9], [5.95, 20.4], [8.3, 23.2], [12.2, 18.1], [17.6, 16.6]].forEach(function (q) { lampe(A, mx(q[0]), mz(q[1]), haut(q[0], q[1]), 26); });
  yield;
  (function village() {
    var Q = A, k, j, a; Q.en(mx(4.5), 1.8, mz(17)); Q.cyl(0, -1, 0, 17, 16, 5, 14, PIERRE, lin('#b0a290')); Q.cyl(0, 3.4, 0, 14, 14, 0.8, 14, BLANC, lin('#3f98a8')); Q.cyl(0, 3, 0, 3.6, 2.4, 10, 8, PIERRE, lin('#b0a290')); Q.cyl(0, 13, 0, 1.5, 7, 2.4, 10, BLANC, lin('#b0a290'));
    for (k = 0; k < 7; k++) { a = k * 1.05; Q.cyl(cos(a) * (6 - k * 0.8), 15 + k * 1.9, sin(a) * (6 - k * 0.8) * 0.4, 3.6 - k * 0.42, 3 - k * 0.4, 3, 7, BLANC, lin(k % 2 ? '#c8963a' : '#e2b654')); } // la bigorne géante
    [[3.6, 14.6, 0], [3.6, 18.9, 0], [5.4, 13.6, PI], [5.5, 22, PI]].forEach(function (b) { Q.en(mx(b[0]), haut(b[0], b[1]), mz(b[1]), b[2]); Q.boite(0, 4, 0, 5, 1, 20, LAMES, BOISC); Q.boite(-2.4, 5, 0, 1, 6, 20, LAMES, BOISC); [-8, 8].forEach(function (z) { Q.boite(0, 0, z, 4, 4, 1.4, BLANC, SOMBRE); }); });
    [[3.3, 21.4], [3.3, 22.6]].forEach(function (b, i) { var x = mx(b[0]), z = mz(b[1]), h = haut(b[0], b[1]); Q.en(x, h, z); [-13, 13].forEach(function (d) { Q.barre([-3, 0, d], [0, 15, d], 1.1, BLANC, BOIS); Q.barre([3, 0, d], [0, 15, d], 1.1, BLANC, BOIS); }); Q.barre([0, 15, -15], [0, 15, 15], 1, BLANC, BOIS); for (k = -5; k <= 5; k++) { Q.barre([0, 15, k * 2.4], [k % 2 * 0.8 + 0.6, 3 + abs(k) % 3, k * 2.4 + 0.6], 0.34, BLANC, lin(i ? '#3c8f8a' : '#c87a3a')); if (k % 2) Q.boite(0.7, 8 + k % 3 * 2, k * 2.4, 1.5, 1.5, 1.5, BLANC, TOILEC[(k + 5) % 5]); } for (j = 5; j < 15; j += 3) Q.barre([0.8, j, -12], [0.8, j, 12], 0.3, BLANC, lin(i ? '#3c8f8a' : '#c87a3a')); });
    /* barques tirées au sec et parasols de la grande plage */
    function barque(u, v, a, c) { var S = tasDe(u, v), n = 5, k2, w = [0, 5.4, 6.6, 5.8, 3], xs = [18, 9, 0, -9, -16]; S.en(mx(u), haut(u, v) - 0.6, mz(v), a); for (k2 = 0; k2 < n - 1; k2++) [1, -1].forEach(function (s) { var p = [xs[k2], 0, 0], q = [xs[k2 + 1], 0, 0], r = [xs[k2 + 1], 6, s * w[k2 + 1]], t = [xs[k2], k2 ? 6 : 8.4, s * w[k2]], f = s > 0 ? [q, p, t, r] : [p, q, r, t]; S.poly(f, LAMES, k2 % 4 === 0 ? c : CREME, [[0, 0], [1, 0], [1, 1], [0, 1]]); S.poly(f.slice().reverse(), LAMES, BOISC, [[0, 0], [1, 0], [1, 1], [0, 1]]); }); S.quad([-16, 0, -1], [-16, 0, 1], [-16, 6, 3], [-16, 6, -3], LAMES, c); S.boite(-3, 3.6, 0, 3, 0.8, 12, LAMES, BOISC); S.boite(6, 3.6, 0, 3, 0.8, 10, LAMES, BOISC); }
    barque(2.7, 12.6, 0.4, TOILEC[2]); barque(2.6, 23.4, -0.5, TOILEC[0]); barque(12.9, 7.1, 1.2, TOILEC[1]); barque(24.3, 30, 2.6, TOILEC[4]);
    [[12.4, 29.9], [13.9, 30.3], [18.7, 30.1], [20.5, 29.8], [22.4, 30.1], [10.9, 7.4]].forEach(function (p, i) { var S = tasDe(p[0], p[1]), h = haut(p[0], p[1]), c = TOILEC[i % 5]; S.en(mx(p[0]), h, mz(p[1]), i); S.barre([0, -1, 0], [1.5, 24, 0], 0.9, BLANC, CREME); for (k = 0; k < 8; k++) { a = k / 8 * 2 * PI; var b = (k + 1) / 8 * 2 * PI, P1 = [1.5 + sin(a) * 15, 20, cos(a) * 15], P2 = [1.5 + sin(b) * 15, 20, cos(b) * 15]; S.tri(P1, P2, [1.5, 25.5, 0], BLANC, k % 2 ? CREME : c); S.tri(P2, P1, [1.5, 25.2, 0], BLANC, [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5]); } S.boite(12, 0.2, 3, 22, 0.6, 9, RAYE, c); });
    /* fanions entre les maisons */
    [[[8.8, 12.6, 43], [5.4, 14, 41]], [[8.8, 15.2, 44], [5.4, 16, 41]], [[8.8, 19.6, 43], [5.4, 20.4, 41]], [[8.8, 22.8, 43], [5.4, 23.9, 44]]].forEach(function (f, i) { var p = f[0], q = f[1], n = 11, o = null; Q.en(0, 0, 0); for (k = 0; k <= n; k++) { var t = k / n, r = [mx(p[0] + (q[0] - p[0]) * t), 2 + p[2] + (q[2] - p[2]) * t - sin(t * PI) * 5, mz(p[1] + (q[1] - p[1]) * t)]; if (o) { Q.barre(o, r, 0.3, BLANC, SOMBRE); var m = [(o[0] + r[0]) / 2, (o[1] + r[1]) / 2 - 5, (o[2] + r[2]) / 2]; Q.tri(o, r, m, BLANC, TOILEC[(k + i) % 5]); Q.tri(r, o, m, BLANC, TOILEC[(k + i) % 5]); } o = r; } Q.boite(o[0], 0, o[2], 1.3, o[1] + 1, 1.3, BLANC, CREME); });
    Q.en(mx(6.1), haut(6.1, 15), mz(14.95), PI / 2); [-13, 13].forEach(function (x) { Q.boite(x, 0, 0, 1.4, 13, 1.4, BLANC, BOIS); }); Q.boite(0, 12, 0, 30, 14, 1.4, PANNEAU);
    /* la petite serre et les potagers derrière les maisons */
    [[15.2, 20.3], [11.2, 16]].forEach(function (p) { Q.en(mx(p[0]), haut(p[0], p[1]), mz(p[1])); for (k = 0; k < 3; k++) { Q.boite(0, -0.6, k * 8 - 8, 26, 1.8, 4.4, BLANC, lin('#5a3f2c')); for (j = 0; j < 5; j++) Q.cyl(-10 + j * 5, 1, k * 8 - 8, 1.7, 0.4, 3, 5, BLANC, k % 2 ? lin('#c8783a') : lin('#4f8a3a')); } });
  })();
  /* balises de piste et rochers */
  for (var bp = 0; bp <= 10; bp++) [25.82, 28.18].forEach(function (v) { var u = 6.3 + bp * 2.14; if (voieA(u, v) < 1.1 && u < 9.5 || voieA(u, v) < 0.95) return; B.en(mx(u), haut(u, v), mz(v)); B.cyl(0, 0, 0, 1.1, 0.9, 2.4, 6, BLANC, SOMBRE); B.boite(0, 2.4, 0, 1.8, 1.6, 1.8, LAMPE); lampes.push([mx(u), haut(u, v) + 3.4, mz(v), 13, bp % 10 ? [1, 0.78, 0.4] : [0.2, 1, 0.45], null]); });
  yield;
  (function roches() {
    var n = 0, k = 0, c = [lin('#8b8176'), lin('#75706e'), lin('#9a8b78')]; while (n < 54 && k++ < 4000) { var u = entre(0.5, 33.5), v = entre(0.5, 33.5), m = L.marge(u, v), s = pente(u, v), crique = hyp(u - 12.4, v - 2.2) < 5.4; if (!(m > -0.9 && m < (crique ? 0.6 : 0.25) && (crique || alea() < 0.22) || s > 0.75 && m > 1.5 && alea() < 0.6)) continue; if (voieA(u, v) < 1.6 || v > 24.5 && u > 4 && m > 0 || u < 6.5 && v > 9 && v < 25 || hyp(u - 12.4, v - 6.6) < 1.6 || L.PONTONS.some(function (p) { return rect(p, u, v) < 2.4; }) || L.RAMPES.some(function (r) { return hyp(r.x / T - L.X0 - u, r.y / T - L.Y0 - v) < 4; }) || L.OBJETS.some(function (o) { return hyp(o.x / T - L.X0 - u, o.y / T - L.Y0 - v) < 1; })) continue; var r = s > 0.75 ? entre(5, 11) : entre(6, 17), Q = tasDe(u, v); Q.en(0, 0, 0); Q.roc(mx(u), max(haut(u, v), -14) + r * 0.12, mz(v), r, c[n % 3]); n++; }
  })();

  /* ================= tremplins ================= */
  L.RAMPES.forEach(function (r) {
    var n = 4, k, h = r.h, l = r.l / 2 - 0.2, w = r.w / 2 - 0.2, W = r.w / 2; G.en(0, 0, 0);
    function p(a, b, d, y) { var x = r.x + r.c * a - r.s * b, z = r.y + r.s * a + r.c * b, s = L.sol(r.x + r.c * borne(a, -l, l) - r.s * borne(b, -w, w), r.y + r.s * borne(a, -l, l) + r.c * borne(b, -w, w)), rh = h * (borne(a, -l, l) / r.l + 0.5); return [x, y != null ? s - rh + y : s + d, z]; }
    for (k = 0; k < n; k++) { var a = -r.l / 2 + r.l * k / n, b = a + r.l / n; G.quad(p(a, W, 0.35), p(b, W, 0.35), p(b, -W, 0.35), p(a, -W, 0.35), CHEVRON, [0.92, 0.9, 0.88]); G.quad(p(a, W, 0, -3), p(b, W, 0, -3), p(b, W, 0.35), p(a, W, 0.35), LAMES, BOIS); G.quad(p(b, -W, 0, -3), p(a, -W, 0, -3), p(a, -W, 0.35), p(b, -W, 0.35), LAMES, BOIS); }
    b = r.l / 2; G.quad(p(b, W, 0, -3), p(b, -W, 0, -3), p(b, -W, 0.35), p(b, W, 0.35), CHEVRON, [0.7, 0.68, 0.66]);
    [W, -W].forEach(function (s) { G.barre(p(-b, s, 1), p(b, s, 1), 1.8, BLANC, TOILEC[r.i % 5]); var q = p(b, s, 0); G.boite(q[0], q[1] - h - 2, q[2], 2.4, h + 13, 2.4, BLANC, SOMBRE); G.boite(q[0], q[1] + 11, q[2], 3.4, 3.4, 3.4, LAMPE, [1, 0.62, 0.3]); lampes.push([q[0], q[1] + 12.6, q[2], 15, [1, 0.45, 0.14], null]); var t = [q[0] + r.c * 1.2, q[1] + 10, q[2] + r.s * 1.2]; G.tri(t, [t[0] - r.s * s * 0.42, t[1] - 3, t[2] + r.c * s * 0.42], [t[0], t[1] - 6, t[2]], BLANC, ROUGE); G.tri([t[0], t[1] - 6, t[2]], [t[0] - r.s * s * 0.42, t[1] - 3, t[2] + r.c * s * 0.42], t, BLANC, ROUGE); });
  });

  var texA = texture(AT, true), texE = texture(EM, true), MAT = new THREE.MeshLambertMaterial({ map: texA, emissiveMap: texE, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true });
  var mA = A.maille(MAT, 'ile-village'), mB = B.maille(MAT, 'ile-piste'), mD = D.maille(MAT, 'ile-sommet'), mG = G.maille(MAT, 'tremplins'); groupe.add(mA, mB, mD); ctx.scene.add(mG);
  if (document.fonts && document.fonts.load) document.fonts.load('900 40px Rubik').then(function () { /* les lettres restent celles de la police de secours si la police arrive tard */ }).catch(function () {});

  /* manche à air */
  var manche = new THREE.Group(); (function () { var S = new Tas(), k, x = 0; for (k = 0; k < 5; k++) { var a = 4.6 - k * 0.62, b = a - 0.62; for (var i = 0; i < 8; i++) { var p = i / 8 * 2 * PI, q = (i + 1) / 8 * 2 * PI, f = [[x, cos(p) * a, sin(p) * a], [x + 5.4, cos(p) * b, sin(p) * b], [x + 5.4, cos(q) * b, sin(q) * b], [x, cos(q) * a, sin(q) * a]], c = k % 2 ? CREME : lin('#e8602c'); S.poly(f, BLANC, c, [[0, 0], [1, 0], [1, 1], [0, 1]]); S.poly(f.slice().reverse(), BLANC, [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7], [[0, 0], [1, 0], [1, 1], [0, 1]]); } x += 5.4; } S.en(0, -36, 0); S.cyl(0, 0, 0, 0.9, 0.7, 40, 6, BLANC, CREME, true); var m = S.maille(MAT, 'ile-manche'); m.castShadow = false; manche.add(m); var u = 23, v = 24.9; manche.position.set(mx(u), haut(u, v) + 36, mz(v)); pres.add(manche); })();

  /* ================= forêt : modèles du mobilier, deux niveaux de détail ================= */
  var MO = ctx.partie('mobilier'), VG = MO && MO.vegetation, bois = [], PRES = 265, halos = null;
  yield;
  (function foret() {
    if (!VG) return; var LOIN = { pin: 'loinPin', palmier: 'loinPalmier', arbreA: 'loinArbre', arbreB: 'loinArbre' }, par = {}, FL = [lin('#a05fd0'), lin('#e0608f'), lin('#d8402a'), lin('#ee9fc4'), lin('#e8a23a')], o = new THREE.Object3D();
    arbres.forEach(function (a) {
      var t = 0.82 + a[4] * 0.36, c = a[0] === 'arbreB' ? FL[(a[4] * 4.99) | 0] : [t, t, 0.72 + a[4] * 0.2], cl = a[0] === 'arbreB' ? c : [VG.haut[0] * c[0] * 0.9, VG.haut[1] * c[1] * 0.9, VG.haut[2] * c[2] * 0.9]; if (a[0] === 'palmier') cl = c;
      o.position.set(mx(a[1]), haut(a[1], a[2]) - 1.2, mz(a[2])); o.rotation.y = a[4] * 40; o.scale.set(a[3], a[3] * (0.95 + a[4] * 0.2), a[3]); o.updateMatrix(); var m = o.matrix.elements.slice();
      (par[a[0]] || (par[a[0]] = [])).push({ x: o.position.x, z: o.position.z, m: m, c: c, l: false }); (par[LOIN[a[0]]] || (par[LOIN[a[0]]] = [])).push({ x: o.position.x, z: o.position.z, m: m, c: cl, l: true });
    });
    for (var nom in par) { var l = par[nom], ty = VG.types[nom], me = new THREE.InstancedMesh(ty.geo, ty.o.veg > 1 ? VG.touffe : VG.vert, l.length); me.frustumCulled = false; me.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.length * 3), 3); me.customDepthMaterial = VG.profondeur; me.receiveShadow = true; me.castShadow = !l[0].l; me.name = 'ile-' + nom; me.count = 0; me.userData.l = l; bois.push(me); groupe.add(me); }
    /* lueurs des lampes : mêmes halos que la ville */
    if (VG.halo) { halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), VG.halo, lampes.length); halos.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(lampes.length * 3), 3); lampes.forEach(function (q, i) { var e = halos.instanceMatrix.array, k = i * 16; e[k] = q[3]; e[k + 5] = e[k + 10] = e[k + 15] = 1; e[k + 12] = q[0]; e[k + 13] = q[1]; e[k + 14] = q[2]; halos.instanceColor.setXYZ(i, q[4][0], q[4][1], q[4][2]); }); halos.frustumCulled = false; halos.renderOrder = 6; halos.name = 'ile-halos'; ctx.scene.add(halos); }
  })();
  var triX = 1e9, triZ = 0;
  function trierBois(x, z) {
    if (abs(x - triX) + abs(z - triZ) < 24) return; triX = x; triZ = z; var r = PRES * [0.6, 1, 1.25][ctx.q.niveau], i, k, n, l, me, d;
    for (i = 0; i < bois.length; i++) { me = bois[i]; l = me.userData.l; n = 0; for (k = 0; k < l.length; k++) { d = hyp(l[k].x - x, l[k].z - z) < r; if (d === l[k].l) continue; me.instanceMatrix.array.set(l[k].m, n * 16); me.instanceColor.array.set(l[k].c, n * 3); n++; } me.count = n; me.visible = n > 0; me.instanceMatrix.needsUpdate = me.instanceColor.needsUpdate = true; }
  }

  /* ================= repères du jeu ================= */
  var OBJ = new THREE.Object3D(), coul = new THREE.Color(); OBJ.rotation.order = 'YXZ';
  function lot(geo, mat, n, ordre) { var m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.visible = false; m.renderOrder = ordre || 0; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); ctx.scene.add(m); return m; }
  function mettre(m, i, col, k) { OBJ.updateMatrix(); m.setMatrixAt(i, OBJ.matrix); coul.set(col).convertSRGBToLinear().multiplyScalar(k == null ? 1 : k); m.setColorAt(i, coul); }
  function finir(m, n) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  var gAnn = new THREE.TorusGeometry(56, 3.4, 8, 40), mAnn = lot(gAnn, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }), 24, 0);
  var mVoile = lot(new THREE.CircleGeometry(54, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), 2, 7);
  var S1 = new Tas(); (function bouee() { S1.cyl(0, -3, 0, 7, 9, 5, 10, BLANC, [1, 1, 1]); S1.cyl(0, 2, 0, 9, 7.6, 4, 10, BLANC, [0.9, 0.9, 0.9]); S1.cyl(0, 6, 0, 5, 1.4, 17, 8, BLANC, [1, 1, 1]); S1.boite(0, 23, 0, 4, 4, 4, LAMPE); })();
  var tBou = S1.maille(MAT, 'bouee'), mBou = lot(tBou.geometry, MAT, 26, 0);
  var S2 = new Tas(); (function bigorne() { for (var k = 0; k < 15; k++) { var a = k * 0.62, r = 4.6 * (1 - k / 16), e = 3.6 * (1 - k / 17); S2.en(cos(a) * r * 0.55, 1 + k * 0.72, sin(a) * r * 0.55, a); S2.cyl(0, 0, 0, e, e * 0.8, e * 0.9, 7, BLANC, k % 3 ? [0.72, 0.36, 0.04] : [0.8, 0.6, 0.22]); } })();
  var mBig = lot(S2.maille(MAT, 'bigorne').geometry, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a2000 }), 5, 0);
  var S3 = new Tas(); (function colis() { S3.boite(0, 0, 0, 9, 8, 9, LAMES, BOISC); S3.boite(0, 0, 0, 9.6, 8.4, 2, BLANC, ROUGE); S3.boite(0, 0, 0, 2, 8.4, 9.6, BLANC, ROUGE); for (var k = 0; k < 8; k++) { var a = k / 8 * 2 * PI, b = (k + 1) / 8 * 2 * PI, p = [sin(a) * 15, 24, cos(a) * 15], q = [sin(b) * 15, 24, cos(b) * 15], c = k % 2 ? CREME : TOILEC[k / 2 % 5]; S3.tri(p, q, [0, 31, 0], BLANC, c); S3.tri(q, p, [0, 30.6, 0], BLANC, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6]); S3.barre([0, 8, 0], p, 0.4, BLANC, SOMBRE); } })();
  var mCol = lot(S3.maille(MAT, 'colis').geometry, MAT, 1, 0);
  var gRond = new THREE.RingGeometry(0.72, 1, 40); gRond.rotateX(-PI / 2); var mRond = lot(gRond, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, fog: false }), 6, 8);

  function anneaux(pts, i0, n, t) {
    var i, q, k = n, p; for (i = i0; i < pts.length && k < 24; i++, k++) {
      q = pts[i]; p = i ? pts[i - 1] : null; var s = pts[i + 1] || q, a = p ? Math.atan2(s[1] - p[1], s[0] - p[0]) : Math.atan2(s[1] - q[1], s[0] - q[0]), act = i === i0; OBJ.position.set(q[0], q[2], q[1]); OBJ.rotation.set(0, PI / 2 - a, 0); OBJ.scale.setScalar(act ? 1.04 + sin(t * 5) * 0.05 : 0.94); mettre(mAnn, k, act ? '#FFC93C' : i === i0 + 1 ? '#FF7A45' : '#7C6BD8', act ? 1.5 : i === i0 + 1 ? 0.9 : 0.5); if (act) { mettre(mVoile, 0, '#FFC93C', 1.2); finir(mVoile, 1); }
    } return k;
  }
  function majReperes(st, t) {
    var j = st.job, a = st.story && st.story.active, n = 0, r = 0, b = 0, i, q, h, c = null, g; finir(mVoile, 0);
    if (j && j.k === 'anneaux' && j.pts) n = anneaux(j.pts, j.i || 0, 0, t); if (a && a.an && a.an.pts) n = anneaux(a.an.pts, a.an.i || 0, n, t); finir(mAnn, n);
    if (j && j.k === 'tourile' && j.pts) { g = (j.i || 0) - (j.i || 0) % 12; for (i = g; i < g + 12 && i < j.pts.length; i++) { q = j.pts[i]; h = sin(t * 1.6 + i) * 1.2; OBJ.position.set(q[0], MER + h, q[1]); OBJ.rotation.set(sin(t * 1.3 + i) * 0.1, i, cos(t * 1.1 + i) * 0.1); OBJ.scale.setScalar(i === j.i ? 1.5 : 1.1); mettre(mBou, b++, i < j.i ? '#6f7f86' : i === j.i ? '#ffb02a' : i % 2 ? '#ff5a48' : '#2ec4b6'); } } finir(mBou, b);
    /* largage : cible peinte au sol, point d'arrivée prévu, colis sous sa voile */
    var lg = j && j.k === 'largage' ? j : a && a.larg ? a : null, col = lg && lg.col;
    if (lg && lg.tgt) {
      OBJ.rotation.set(0, 0, 0); h = max(L.sol(lg.tgt.x, lg.tgt.y), MER) + 1.6; for (i = 0; i < 3; i++) { OBJ.position.set(lg.tgt.x, h, lg.tgt.y); OBJ.scale.setScalar([100, 55, 26][i] * (1 + sin(t * 4 - i) * 0.02)); mettre(mRond, r++, i % 2 ? '#F5F1E8' : '#FF5A48'); }
      c = st.player.car && st.rt.playerCar; if (!col && c && c.h > 0) { var x = c.x, y = c.y, k = 0; for (i = 0; i < 3; i++) { k = 0.45 * c.v * max(0, c.h - max(L.sol(x, y), 0)) / L.CHUTE; x = c.x + cos(c.a) * k; y = c.y + sin(c.a) * k; } var bon = hyp(x - lg.tgt.x, y - lg.tgt.y) < 55; OBJ.position.set(x, max(L.sol(x, y), L.toit(x, y)) + 2.2, y); OBJ.scale.setScalar(22 + (bon ? sin(t * 12) * 3 : 0)); mettre(mRond, r++, bon ? '#7CFF8A' : '#5EF0FF', 1.3); }
    }
    finir(mRond, r); if (col) { OBJ.position.set(col.x, col.h, col.y); OBJ.rotation.set(sin(t * 3) * 0.14, t * 0.6, cos(t * 2.4) * 0.14); OBJ.scale.setScalar(1.25); mettre(mCol, 0, '#ffffff'); } finir(mCol, col ? 1 : 0);
    i = r = 0; if (st.large && ctx.camera.position.x > X0 - 700) for (; i < L.OBJETS.length; i++) { if (st.large.obj && st.large.obj.indexOf(i) >= 0) continue; q = L.OBJETS[i]; OBJ.position.set(q.x, max(L.sol(q.x, q.y), MER) + 6 + sin(t * 2 + i) * 1.6, q.y); OBJ.rotation.set(0, t * 1.4 + i, 0.2); OBJ.scale.setScalar(1.15); mettre(mBig, r++, '#ffffff', 1); } finir(mBig, r);
  }

  return {
    vue: { arbres: arbres, groupe: groupe },
    maj: function (v) {
      var c = ctx.camera.position, d = hyp(max(X0 - c.x, 0, c.x - X0 - COTE), max(Y0 - c.z, 0, c.z - Y0 - COTE)), n = ctx.nuit != null ? ctx.nuit : v.lum ? min(1, v.lum.dark / 0.5) : 0, t = v.st ? v.t % 3600 : 0;
      groupe.visible = v.film || v.demo ? d < 4000 : d < [1500, 2300, 3400][ctx.q.niveau] + max(0, c.y - 60) * 9; // depuis les rues du centre, la ville la cache
      pres.visible = d < 900; if (halos) halos.visible = groupe.visible && n > 0.05 || n > 0.05 && v.demo; MAT.emissiveIntensity = 0.16 + n * 1.05;
      if (groupe.visible) trierBois(c.x, c.z); if (pres.visible) { manche.rotation.set(0, -0.5 + sin(t * 0.4) * 0.25, -0.22 + sin(t * 2.3) * 0.1); }
      if (v.st && !v.demo && !v.film) majReperes(v.st, t); else [mAnn, mVoile, mBou, mBig, mCol, mRond].forEach(function (m) { m.visible = false; });
    },
    qualite: function () { triX = 1e9; }
  };
};
