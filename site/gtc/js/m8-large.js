/* Grand Thune City — MODULE 8 « Le large ».
 * Île Bigorne (relief, village de Port-Bigorne, piste, forêt, crique, observatoire), engins volants à flotteurs,
 * parachute, tremplins et records de saut, activités et missions du large.
 * Sans DOM. Se branche sur BetonVille par poserIle(…) ; m2 appelle piloter / parachuter / planer / sauter.
 *   c.h : altitude absolue d'un véhicule en l'air (0 = il touche le sol ou l'eau). pl.para = { h, vz, t } : joueur sous sa voile.
 */
var BetonLarge = (function () {
  'use strict';
  var V = BetonVille, Core = BetonCore, X = typeof BetonEmpire !== 'undefined' ? BetonEmpire : null, E = typeof BetonEco !== 'undefined' ? BetonEco : null;
  var T = V.T, ROAD = V.ROAD, WALK = V.WALK, GRASS = V.GRASS, BUILD = V.BUILD, WATER = V.WATER, PLAZA = V.PLAZA, PI = Math.PI;
  var min = Math.min, max = Math.max, abs = Math.abs, cos = Math.cos, sin = Math.sin, hyp = Math.hypot;
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lisse(v, a, b) { v = borne((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function mix(a, b, k) { return a + (b - a) * k; }

  /* ================= l'île : 34 × 34 tuiles à l'est de la ville ================= */
  var X0 = 140, Y0 = 46, N = 34, PAS = 16, NV = N * 2 + 1, MER = -7, HT = 176; // HT : hauteur du sommet
  function P(u, v, o) { o = o || {}; o.x = (X0 + u) * T; o.y = (Y0 + v) * T; return o; }
  V.DISTRICTS.ile = { n: 'Île Bigorne', i: 5, ground: '#4F9A5A', mini: '#5FBF7A' };

  /* Chaussées : points (u, v, hauteur ou rien) suivis par la voie ; le relief s'aligne dessus. */
  var VOIES = [
    { k: 'rue', p: [[7, 11.6], [7, 17], [7, 24], [7.8, 25.6], [9, 26.6]] },
    { k: 'rue', p: [[7, 17], [15, 17], [20, 18.5], [25.2, 18.9], [27.5, 21], [27.4, 24], [26.2, 26.4]] },
    { k: 'lacet', p: [[7, 11.6, 3], [8.5, 9.6, 6], [12, 8.7, 14], [15.5, 8, 33], [18.5, 6.4, 63], [22, 6.1, 98], [25.4, 8, 131], [26.3, 11.6, 158], [24.6, 15, 170], [21.4, 15.1, 174], [21.1, 13.6, HT]] }
  ];
  /* Bâtiments : tuiles u, v, largeur, profondeur, hauteur z ; mur, toit ; f = côté de la porte. */
  var BATS = [
    { u: 9, v: 11, w: 2, h: 2, z: 27, k: 'maison', c: '#E8604C', t: '#5B4038', f: 'o' }, { u: 9, v: 14, w: 2, h: 2, z: 32, k: 'maison', c: '#F2C14E', t: '#3E6B8A', f: 'o' },
    { u: 9, v: 18, w: 3, h: 2, z: 30, k: 'bazar', c: '#2EA6A0', t: '#8A3B3B', f: 'o' }, { u: 9, v: 22, w: 2, h: 2, z: 29, k: 'maison', c: '#4F86C6', t: '#6B4A3A', f: 'o' },
    { u: 12, v: 12, w: 2, h: 2, z: 30, k: 'maison', c: '#F7E8C8', t: '#B5533C', f: 's' }, { u: 12, v: 14, w: 2, h: 2, z: 25, k: 'maison', c: '#9BC56B', t: '#5B4038', f: 's' },
    { u: 13, v: 18, w: 2, h: 2, z: 31, k: 'maison', c: '#E98AA6', t: '#47577A', f: 'n' }, { u: 16, v: 14, w: 2, h: 2, z: 27, k: 'maison', c: '#F59B52', t: '#3F5B52', f: 's' },
    { u: 12, v: 21, w: 2, h: 2, z: 28, k: 'maison', c: '#B9A5E0', t: '#7A4032', f: 'o' },
    { u: 4, v: 10, w: 2, h: 2, z: 26, k: 'capitainerie', c: '#F5F1E8', t: '#2F5D8C', f: 'e' }, { u: 5, v: 24, w: 1, h: 1, z: 78, k: 'cloche', c: '#F5F1E8', t: '#C0433A', f: 'e' },
    { u: 14, v: 23, w: 4, h: 2, z: 38, k: 'hangar', c: '#8FA3AD', t: '#D8583E', f: 's' }, { u: 20, v: 23, w: 1, h: 1, z: 56, k: 'vigie', c: '#F5F1E8', t: '#D8583E', f: 's' },
    { u: 21, v: 10, w: 3, h: 2, z: 44, k: 'observatoire', c: '#F1ECE2', t: '#6FA8B8', f: 's' }
  ];
  var PONTONS = [{ u: 0, v: 15, w: 4, h: 1 }, { u: 0, v: 20, w: 4, h: 1 }, { u: 30, v: 21, w: 3, h: 1 }];
  var PLACES_PLATES = [{ u: 3, v: 10, w: 5.2, h: 14, d: 1.2 }, { u: 5.5, v: 25.6, w: 23, h: 2.8, d: 1.6, h0: 1.5 }, { u: 13, v: 22.8, w: 9, h: 3, d: 1.2, h0: 1.5 }, { u: 19.8, v: 9, w: 5.4, h: 4.6, d: 1.4, h0: HT }];

  function bute(u, v, w, h, x, y) { var a = max(u - x, 0, x - u - w), b = max(v - y, 0, y - v - h); return Math.sqrt(a * a + b * b); } // distance à un rectangle
  /* Marge à l'intérieur des côtes, en tuiles (négatif : en mer). */
  function marge(u, v) {
    var a = u - 17, b = v - 17.3, t = Math.atan2(b, a), m = 13.4 + 0.75 * sin(3 * t + 1.1) + 0.55 * sin(5 * t + 2.4) + 0.3 * sin(9 * t) - hyp(a, b);
    m = max(m, 1.5 - bute(4.6, 11, 4, 12.5, u, v), 1.7 - bute(7, 26, 20.5, 1.6, u, v));           // village et piste toujours au sec
    m = max(m, 1.5 + 0.45 * sin(u * 0.8 + 1) - bute(11, 27.5, 13, 2.6, u, v));                           // la grande plage, au sud
    m = min(m, hyp(u - 12.4, v - 2.2) - 3.7);                                                        // la crique, au nord-ouest
    return m;
  }
  function segment(px, py, a, b, o) {
    var x = b[0] - a[0], y = b[1] - a[1], k = borne(((px - a[0]) * x + (py - a[1]) * y) / (x * x + y * y || 1), 0, 1);
    o.k = k; o.d = hyp(px - a[0] - x * k, py - a[1] - y * k); return o;
  }
  var tmp = { k: 0, d: 0 };
  function nature(u, v) { // relief avant travaux
    var m = marge(u, v); if (m < 0.5) return m < -0.4 ? max(-46, MER - 0.2 + (m + 0.4) * 22) : (m - 0.5) * 8;
    var c = lisse(m, 0.4, 2.6), d1 = hyp(u - 22.5, v - 11.3) / 9.6, d2 = hyp(u - 15.5, v - 11) / 5.5, h = 0.8 + lisse(m, 0.5, 5) * 3;
    if (d1 < 1) h += 182 * Math.pow(1 - d1 * d1, 1.7) * c; if (d2 < 1) h += 26 * Math.pow(1 - d2 * d2, 2) * c;
    return h + (sin(u * 1.7 + v) + sin(v * 2.1 - u * 0.6)) * min(3.2, h * 0.05) + (m < 1.4 ? 0 : 0);
  }
  var HS = null, TU = null, HB = null; // sommets du relief (pas de 16), tuiles, hauteur des bâtiments
  function pointVoie(q) { return q[2] != null ? q[2] : nature(q[0], q[1]); }
  function construire() {
    var i, j, k, u, v; HS = new Float32Array(NV * NV); TU = new Uint8Array(N * N); HB = new Float32Array(N * N);
    BATS.forEach(function (b) { b.sol = b.k === 'observatoire' ? HT : b.k === 'hangar' || b.k === 'vigie' ? 1.5 : max(1.2, nature(b.u + b.w / 2, b.v + b.h / 2)); b.top = b.sol + b.z; });
    VOIES.forEach(function (w) { w.p.forEach(function (q) { q[2] = pointVoie(q); }); });
    for (j = 0; j < NV; j++) for (i = 0; i < NV; i++) {
      u = i / 2; v = j / 2; var h = nature(u, v), m = marge(u, v), s = 0, sh = 0, p;
      if (m > -0.4) {
        PLACES_PLATES.forEach(function (r) { p = 1 - lisse(bute(r.u, r.v, r.w, r.h, u, v), 0, r.d); h = mix(h, r.h0 != null ? r.h0 : min(h, 1.8), p * (m > 0.5 ? 1 : lisse(m, -0.4, 0.5))); });
        var bd = 9, bh = 0; // chaussée la plus proche
        VOIES.forEach(function (w) { for (k = 0; k < w.p.length - 1; k++) { segment(u, v, w.p[k], w.p[k + 1], tmp); if (tmp.d < bd) { bd = tmp.d; bh = mix(w.p[k][2], w.p[k + 1][2], tmp.k); } } });
        if (bd < 2.6) h = mix(h, bh, 1 - lisse(bd, 1.05, 2.6));
        BATS.forEach(function (b) { p = 1 - lisse(bute(b.u, b.v, b.w, b.h, u, v), 0.15, 1.1); if (p > 0) h = mix(h, b.sol, p); });
      }
      HS[j * NV + i] = Math.round(h * 100) / 100;
    }
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      u = i + 0.5; v = j + 0.5; if (marge(u, v) < 0.35) { TU[j * N + i] = WATER; continue; }
      k = GRASS; if (u > 3 && u < 6 && v > 10 && v < 24 || bute(13, 22.8, 9, 3, u, v) < 0.1 || bute(19.8, 9, 5.4, 4.6, u, v) < 0.1) k = PLAZA;
      VOIES.forEach(function (w) { for (var q = 0; q < w.p.length - 1; q++) if (segment(u, v, w.p[q], w.p[q + 1], tmp).d < 1) k = ROAD; });
      if (j >= 26 && j < 28 && i >= 6 && i < 28) k = ROAD;
      TU[j * N + i] = k;
    }
    BATS.forEach(function (b) { for (j = b.v; j < b.v + b.h; j++) for (i = b.u; i < b.u + b.w; i++) { TU[j * N + i] = BUILD; HB[j * N + i] = b.top; } });
    PONTONS.forEach(function (b) { for (j = b.v; j < b.v + b.h; j++) for (i = b.u; i < b.u + b.w; i++) if (TU[j * N + i] === WATER) TU[j * N + i] = WALK; });
  }
  construire();
  /* Relief exact (même découpage en triangles que le maillage 3D). */
  function relief(x, y) {
    x = (x / T - X0) * 2; y = (y / T - Y0) * 2; if (!(x > 0 && y > 0 && x < NV - 1 && y < NV - 1)) return 0;
    var i = x | 0, j = y | 0, t = TU[(j >> 1) * N + (i >> 1)]; if (t === WATER) return 0; if (t === WALK) return 1.6;
    x -= i; y -= j; i += j * NV; var a = HS[i], b = HS[i + 1], c = HS[i + NV], d = HS[i + NV + 1];
    var h = x + y < 1 ? a + (b - a) * x + (c - a) * y : d + (c - d) * (1 - x) + (b - d) * (1 - y); return h < -5 ? -5 : h;
  }

  /* ================= engins ================= */
  V.CARS.libellule = { n: 'Hydro-ULM Libellule', v: 290, acc: 190, grip: 5, steer: 2.5, hp: 120, len: 46, wid: 24, vol: true, vdec: 130, mont: 95, vire: 1.6 };
  V.CARS.martinet = { n: 'Hydravion Martinet', v: 450, acc: 290, grip: 5, steer: 2.3, hp: 150, len: 58, wid: 26, vol: true, vdec: 185, mont: 150, vire: 1.75 };
  var LIVREES = [{ id: 'corail', n: 'Corail', col: '#FF6B4A' }, { id: 'lagon', n: 'Lagon', col: '#2EC4B6' }, { id: 'soleil', n: 'Soleil', col: '#FFC93C' }, { id: 'nuit', n: 'Nuit étoilée', col: '#4B3FA8' }];
  /* Emplacements : i = île, v = ville. Le Martinet n'apparaît qu'une fois débloqué. */
  var SPOTS = [
    P(12.4, 25.2, { id: 'il_ulm', t: 'libellule', a: 0.35 }), P(19, 24.9, { id: 'il_mar', t: 'martinet', a: 0.35 }), P(2, 21.75, { id: 'il_ulm2', t: 'libellule', a: PI }),
    P(6.4, 13, { id: 'il_van', t: 'van', a: PI / 2 }), P(7.6, 21, { id: 'il_moto', t: 'moto', a: -PI / 2 }), P(24.5, 13.2, { id: 'il_cit', t: 'citadine', a: 1.9 }),
    { id: 'vi_ulm', t: 'libellule', x: (V.W + 0.95) * T, y: (6 * V.P + 3) * T, a: PI / 2 }, { id: 'vi_ulm2', t: 'libellule', x: (2 * V.P + 3) * T, y: -0.95 * T, a: 0 }, { id: 'vi_mar', t: 'martinet', x: (V.W + 0.95) * T, y: (3 * V.P + 6) * T, a: PI / 2 }
  ];
  var DOCKS = [P(2, 14.25, { id: 'dk_ile', a: PI, n: 'Ponton de Port-Bigorne' }), P(2, 19.25, { id: 'dk_ile2', a: PI, n: 'Quai des Casiers' }), P(31.6, 20.2, { id: 'dk_ile3', a: 0, n: 'Ponton du Levant' })];
  var LIEUX = [{ id: 'bazar', type: 'ile', d: 'ile', name: 'Bazar de Goémone', door: P(8.5, 19), center: P(10.5, 19) }];
  var PISTE = P(8.2, 27, { a: 0 }), HANGAR = P(16, 25.5), SOMMET = P(22.5, 12.6), PLACE = P(5, 17), CRIQUE = P(12.4, 6.6);
  var HABITANTS = [
    { p: [[5, 12.5], [5, 21.5]], col: '#F2C14E' }, { p: [[7.2, 12], [7.2, 22]], col: '#4F86C6' }, { p: [[9, 17], [19, 17.7]], col: '#E8604C' }, { p: [[4.4, 15.5], [1, 15.5]], col: '#2EA6A0', g: 'peche' },
    { p: [[5.4, 18.4]], col: '#E98AA6', g: 'parle', a: 0 }, { p: [[5.4, 19.4]], col: '#9BC56B', g: 'parle', a: 0 }, { p: [[16.4, 25.4], [19.5, 25.4]], col: '#D8583E' }, { p: [[21.6, 13.1]], col: '#B9A5E0', g: 'parle', a: 2.4 }, { p: [[7.5, 29.6], [13, 30]], col: '#5EF0FF' }
  ];
  var OBJETS = [P(0.6, 20.5), P(12.6, 6.7), P(24.8, 9.6), P(18.5, 21), P(25.2, 28.7)]; // bigornes d'or

  /* Tremplins : posés sur les trottoirs, les places et l'île, jamais sur une voie (x, y : centre ; a : sens du saut). */
  var RAMPES = [];
  function rampe(id, n, x, y, a, l, h, w) { RAMPES.push({ i: RAMPES.length, id: id, n: n, x: x, y: y, a: a, l: l || 66, h: h || 17, w: w || 34, c: cos(a), s: sin(a) }); }
  function rampeIle(id, n, u, v, a, l, h, w) { var q = P(u, v); rampe(id, n, q.x, q.y, a, l, h, w); }
  var CASES = {};
  function rangerRampes() {
    CASES = {};
    RAMPES.forEach(function (r) {
      var e = hyp(r.l, r.w) / 2 + 4;
      for (var j = Math.floor((r.y - e) / T); j <= Math.floor((r.y + e) / T); j++) for (var i = Math.floor((r.x - e) / T); i <= Math.floor((r.x + e) / T); i++) CASES[i + j * 4096] = r;
    });
  }
  function rampeProche(x, y) { return ICI && CASES[Math.floor(x / T) + Math.floor(y / T) * 4096] || null; } // tremplins de Port-Lagune seulement
  function dessus(r, x, y, b) { var u = (x - r.x) * r.c + (y - r.y) * r.s, w = -(x - r.x) * r.s + (y - r.y) * r.c; return abs(u) <= r.l / 2 + (b || 0) && abs(w) <= r.w / 2 + (b || 0) ? u : null; }
  /* Hauteur ajoutée par un tremplin en (x, y). */
  function hRampe(x, y) { var r = rampeProche(x, y); if (!r) return 0; var u = dessus(r, x, y); return u == null ? 0 : r.h * (u / r.l + 0.5); }

  /* Sol affiché : route 0, trottoir 1,6, mer −7, relief de l'île, tremplins. */
  function sol(x, y) {
    var t = V.tileAt(x, y); if (t === WATER) return MER;
    return (ICI && x > X0 * T ? relief(x, y) : t === ROAD ? 0 : 1.6) + hRampe(x, y);
  }
  /* Sommet du bâtiment à cet endroit (0 : rien) — mêmes hauteurs que la 3D. */
  var HV = null, ICI = V.a('large'); // ICI : l'île et les tremplins existent dans la région en cours
  BetonRegions.sur(function () { HV = null; ICI = V.a('large'); });
  function hBat(b) { return b.landmark ? 760 : b.kind === 'tower' ? b.z * 2.1 : b.kind === 'shop' ? b.z * 1.5 : b.z; }
  function toitT(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= V.W || ty >= V.H) { if (!ICI) return 0; tx -= X0; ty -= Y0; return tx < 0 || ty < 0 || tx >= N || ty >= N ? 0 : HB[ty * N + tx]; }
    if (!HV) { HV = new Float32Array(V.W * V.H); V.city().blds.forEach(function (b) { for (var y = b.y; y < b.y + b.h; y++) for (var x = b.x; x < b.x + b.w; x++) HV[y * V.W + x] = hBat(b); }); }
    return HV[ty * V.W + tx];
  }
  function toit(x, y) { return toitT(Math.floor(x / T), Math.floor(y / T)); }

  /* ================= chemins (GPS) ================= */
  function cheminIle(fx, fy, tx, ty) { // plus court chemin sur l'île : la route coûte moins que l'herbe
    var d = new Float32Array(N * N).fill(1e9), av = new Int16Array(N * N).fill(-1), fait = new Uint8Array(N * N);
    function cas(x, y) { return borne(Math.floor(x / T) - X0, 0, N - 1) + borne(Math.floor(y / T) - Y0, 0, N - 1) * N; }
    var a = cas(tx, ty), b = cas(fx, fy), file = [a], q, i; d[a] = 0;
    while (file.length) {
      var bi = 0; for (i = 1; i < file.length; i++) if (d[file[i]] < d[file[bi]]) bi = i;
      q = file[bi]; file[bi] = file[file.length - 1]; file.pop(); if (fait[q]) continue; fait[q] = 1; if (q === b) break;
      for (i = 0; i < 4; i++) {
        if (i === 0 && q % N === 0 || i === 1 && q % N === N - 1) continue;
        var n = q + (i === 0 ? -1 : i === 1 ? 1 : i === 2 ? -N : N); if (n < 0 || n >= N * N || fait[n]) continue;
        var t = TU[n]; if (t === BUILD || t === WATER) continue; var c = d[q] + (t === ROAD ? 1 : t === GRASS ? 2.4 : 1.4); if (c < d[n]) { d[n] = c; av[n] = q; file.push(n); }
      }
    }
    var pts = [{ x: fx, y: fy }], der = 0; q = b;
    while (q !== a && av[q] >= 0) { var s = av[q]; if (s - q !== der) pts.push(P(q % N + 0.5, Math.floor(q / N) + 0.5)); der = s - q; q = s; }
    pts.push({ x: tx, y: ty }); return pts;
  }
  function route(fx, fy, tx, ty, base) {
    var pts, iF = fx > X0 * T && V.tileAt(fx, fy) !== WATER, iT = tx > X0 * T && V.tileAt(tx, ty) !== WATER, vF = V.tileAt(fx, fy) !== WATER && !iF, vT = tx < V.W * T && V.tileAt(tx, ty) !== WATER;
    var dk = V.city().docks[0], q = DOCKS[0];
    if (ILE.direct) pts = [{ x: fx, y: fy }, { x: tx, y: ty }];
    else if (iF && iT) pts = cheminIle(fx, fy, tx, ty);
    else if (iF && vT) pts = cheminIle(fx, fy, q.x + 70, q.y + 40).concat([{ x: q.x, y: q.y }, { x: dk.x, y: dk.y }], base(dk.x - 60, dk.y, tx, ty).pts.slice(1));
    else if (vF && iT) pts = base(fx, fy, dk.x - 60, dk.y).pts.concat([{ x: dk.x, y: dk.y }, { x: q.x, y: q.y }], cheminIle(q.x + 70, q.y + 40, tx, ty).slice(1));
    else pts = [{ x: fx, y: fy }, { x: tx, y: ty }];
    var L = 0; for (var i = 1; i < pts.length; i++) L += hyp(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return { pts: pts, d: L };
  }

  /* ================= population de l'île ================= */
  function peupler(st, first, distAll) {
    var rt = st.rt, i, k, d, L = st.large || {}; rt.spotT = rt.spotT || {};
    SPOTS.concat(DOCKS).forEach(function (s) {
      d = distAll(st, s.x, s.y); if (d > 1100 || d < (first || rt.ileNeuve ? 0 : 400) || s.t === 'martinet' && !L.martinet || rt.spotT[s.id] > st.t) return;
      for (k = 0; k < rt.cars.length; k++) if (rt.cars[k].spot === s.id) return;
      var ty = s.t || 'bateau', c = V.makeCar(st, ty, s.x, s.y, s.a, null, { spot: s.id, parked: true, pret: true }); rt.spotT[s.id] = st.t + 45;
      if (V.CARS[ty].vol) c.col = L.livree || (ty === 'martinet' ? '#4B3FA8' : '#FF6B4A'); else if (ty === 'bateau') c.col = '#2EC4B6';
    });
    if (distAll(st, (X0 + 14) * T, (Y0 + 17) * T) < 1400) HABITANTS.forEach(function (h, n) {
      if (rt.spotT['h' + n] > st.t) return; for (k = 0; k < rt.peds.length; k++) if (rt.peds[k].ile === n + 1) return;
      var q = P(h.p[0][0], h.p[0][1]); d = distAll(st, q.x, q.y); if (d < (first || rt.ileNeuve ? 0 : 420)) return; rt.spotT['h' + n] = st.t + 40;
      V.makePed(st, 'civ', q.x, q.y, { mode: 'pose', ile: n + 1, col: h.col, geste: h.g, a: h.a || 0, vx: 0, vy: 0, et: 0 });
    });
    rt.ileNeuve = false;
  }
  function stepHabitants(st, dt) {
    var L = st.rt.peds, i, p, h, q, dx, dy, d;
    for (i = 0; i < L.length; i++) {
      p = L[i]; if (!p.ile || p.mode === 'ko' || p.mode === 'flee' || p.mode === 'dodge' || p.mode === 'etourdi') continue;
      p.mode = 'pose'; h = HABITANTS[p.ile - 1]; q = h.p[p.et % h.p.length]; dx = (X0 + q[0]) * T - p.x; dy = (Y0 + q[1]) * T - p.y; d = hyp(dx, dy);
      if (d < 8) { p.vx = p.vy = 0; if (h.a != null) p.a = h.a; p.att = (p.att || 0) + dt; p.geste = h.g; if (h.p.length > 1 && p.att > 2.5 + p.ile % 4) { p.att = 0; p.et++; } }
      else { p.vx = dx / d * 34; p.vy = dy / d * 34; p.geste = undefined; }
    }
  }

  var ILE = { x0: X0, y0: Y0, W: N, H: N, tiles: TU, mer: 76, direct: false, docks: DOCKS, places: LIEUX, relief: relief, route: route, peupler: peupler, n: 'Île Bigorne' };
  V.poserIle(ILE);

  /* ================= vol ================= */
  var PLAF = 900, CROIS = 230;
  function dire(st, o) { if (!st.rt.guest) Core.emit(st, 'large', o); }
  function murAir(h) { return function (tx, ty) { return V.horsMer(tx, ty) || toitT(tx, ty) > h; }; }
  /* Altitude à viser près d'un objectif en l'air (anneau, largage) : l'engin s'y met tout seul. */
  function guide(st, c) {
    var g = st.job && st.job.tgt && st.job.tgt.h > 0 ? st.job.tgt : st.story && st.story.active && st.story.active.tgt; if (!g || !(g.h > 0)) return 0;
    return hyp(g.x - c.x, g.y - c.y) < 1300 ? g.h : 0;
  }
  function angle(c, input, thr, steer) { return steer; }
  function voler(st, c, thr, steer, input, dt) {
    var C = V.CARS[c.type], mm = V.carMods(st, c), vmax = C.v * mm.v, bas = !!input.hb || !input.abs && thr < -0.75, haut = !!input.nitro, fx = cos(c.a), fy = sin(c.a), ml = hyp(input.mx || 0, input.my || 0);
    if (input.abs) { steer = ml > 0.15 ? borne(V.angDiff(Math.atan2(input.my, input.mx), c.a) * 1.4, -1, 1) : 0; thr = ml > 0.15 ? ml : 0; }
    // bords de la carte : le vent ramène doucement vers le large
    var x1 = (V.W + (ICI ? ILE.mer : 36) - 7) * T, x0 = -29 * T, y1 = (V.H + 29) * T, dehors = c.x > x1 || c.x < x0 || c.y > y1 || c.y < x0;
    if (dehors) { steer = borne(V.angDiff(Math.atan2(V.H * T / 2 - c.y, (V.W + 20) * T / 2 - c.x), c.a) * 1.6, -1, 1); if (!c.vent) dire(st, { text: 'Le vent te ramène vers ' + V.region().n + '.', son: 'nav' }); c.vent = 1; } else c.vent = 0;
    // vitesse : lâcher le joystick suffit pour voler droit
    var but = vmax * (thr > 0.05 ? 0.74 + 0.26 * min(1, thr) : thr < -0.05 ? 0.58 : 0.8); if (bas) but = min(but, vmax * 0.72);
    c.v += (but - c.v) * min(1, dt * 1.1); c.vol = (c.vol || 0) + (steer - (c.vol || 0)) * min(1, dt * 4.5);
    c.a += c.vol * C.vire * (0.72 + 0.28 * vmax / max(vmax * 0.5, c.v)) * dt; c.vs = 0; c.skid = false; c.brk = bas; c.boost = haut ? 1 : 0;
    // altitude voulue
    var g0 = sol(c.x, c.y), t0 = toit(c.x, c.y), vz, g = guide(st, c), devant = 0, k, d, x, y, th;
    if (c.pal == null) c.pal = max(c.h, g0 + CROIS * 0.6);
    c.rel = max(0, (c.rel || 0) - dt);
    if (haut) { c.pal = min(PLAF, c.h + C.mont * 0.7); c.rel = 1.5; }
    else if (bas) { c.pal = max(g0, c.h - 40); c.rel = 2.2; }
    else if (g) { if (c.rel <= 0) c.pal = g; }
    else if (thr > 0.85 && c.rel <= 0) c.pal = max(c.pal, g0 + CROIS, c.volT > 4 ? min(620, c.pal + 16 * dt) : 0); // gaz à fond : il continue de grimper doucement
    vz = bas ? -92 : borne((c.pal - c.h) * 1.5, -70, C.mont);
    // bâtiments et reliefs devant : il monte tout seul
    for (k = 1; k <= 5; k++) {
      d = c.v * k * 0.24; x = c.x + cos(c.a + c.vol * 0.12 * k) * d; y = c.y + sin(c.a + c.vol * 0.12 * k) * d; th = toit(x, y);
      if (th > 0) th += 20; else { th = sol(x, y); th = th > g0 + 9 ? th + 16 : 0; }
      if (th > c.h && (th - c.h) / (k * 0.24) > devant) devant = (th - c.h) / (k * 0.24);
    }
    if (devant > 0) { vz = max(vz, min(C.mont * 2.1, devant * 1.25 + 24)); c.pal = max(c.pal, c.h); c.v -= c.v * min(0.5, devant / 900) * dt; }
    if (!t0 && c.h - g0 < 70) vz = max(vz, -(c.h - g0) * 1.15 - 13); // arrondi avant de toucher
    c.vz = (c.vz || 0) + (vz - (c.vz || 0)) * min(1, dt * (devant > 0 ? 7 : 3.4));
    c.h = min(PLAF, c.h + c.vz * dt); c.x += fx * c.v * dt; c.y += fy * c.v * dt; c.volT = (c.volT || 0) + dt;
    // toit sous les flotteurs : coussin d'air ; façade : on glisse le long
    t0 = toit(c.x, c.y);
    if (t0 > 0 && c.h < t0 + 14) {
      if (t0 - c.h < 26) { c.h += min(t0 + 14 - c.h, dt * 190); c.vz = max(c.vz, 30); c.pal = max(c.pal, t0 + 30); }
      else heurt(st, c, C, dt);
    } else { var nx = c.x + cos(c.a) * C.len * 0.42, ny = c.y + sin(c.a) * C.len * 0.42; if (toit(nx, ny) > c.h + 6) heurt(st, c, C, dt); }
    var o = V.pushOut(c.x, c.y, 12, V.horsMer); c.x = o.x; c.y = o.y;
    // contact avec le sol ou l'eau
    g0 = sol(c.x, c.y);
    if (!toit(c.x, c.y) && c.h <= g0 + 0.6) {
      if (bas || c.vz > -26 && c.pal < g0 + 12 || c.hp <= 0) poser(st, c, g0);
      else { c.h = g0 + 1.2; c.vz = max(c.vz, 34); c.pal = max(c.pal, g0 + 30); } // relief qui monte : il rebondit dessus
    }
  }
  function heurt(st, c, C, dt) {
    var r = C.wid * 0.6, px = c.x + cos(c.a) * C.len * 0.2, py = c.y + sin(c.a) * C.len * 0.2, o = V.pushOut(px, py, r, murAir(c.h)); if (!o.hit) o = V.pushOut(px = c.x, py = c.y, r, murAir(c.h)); if (!o.hit) return;
    c.x += o.x - px; c.y += o.y - py; var fx = cos(c.a), fy = sin(c.a), into = -(fx * o.nx + fy * o.ny) * c.v;
    if (into <= 0) return;
    var vx = fx * c.v + o.nx * into * 1.15, vy = fy * c.v + o.ny * into * 1.15; c.a += borne(V.angDiff(Math.atan2(vy, vx), c.a), -1.2, 1.2) * 0.8; c.v = max(c.v * 0.62, V.CARS[c.type].v * 0.45);
    if (into > 90) { c.hp = max(0, c.hp - (into - 60) * 0.09); if (!st.rt.guest) Core.emit(st, 'crash', { x: c.x, y: c.y, h: c.h, f: min(1, into / 300) }); }
  }
  function poser(st, c, g0) {
    var eau = V.tileAt(c.x, c.y) === WATER, doux = (c.vz || 0) > -34; c.h = 0; c.pal = null; c.v *= 0.93; if ((c.volT || 0) > 4) dire(st, { k: 'pose', eau: eau, doux: doux, x: c.x, y: c.y, text: doux ? (eau ? 'Amerrissage de velours !' : 'Atterrissage impeccable !') : (eau ? 'Plouf ! Posé quand même.' : 'Ça secoue, mais c’est posé !'), ton: 'good', son: eau ? 'eau' : 'nav' });
    if (st.large && !st.rt.guest && c.volT > 4) st.large.poses = (st.large.poses || 0) + 1; c.vz = 0; c.volT = 0; c.vol = 0;
  }
  function rouler(st, c, thr, steer, input, dt) { // au sol ou sur l'eau : comme une voiture, puis il décolle tout seul
    var C = V.CARS[c.type], eau = V.tileAt(c.x, c.y) === WATER, bas = !!input.hb;
    V.drive(c, thr * (eau ? 0.9 : 1), steer * (c.v > 70 ? 0.7 : 1), bas, dt, V.carMods(st, c)); if (bas && eau) c.v -= c.v * min(1, dt * 1.5); V.carWalls(st, c); c.skid = false;
    if (c.v > C.vdec && thr > 0.3 && !bas && c.hp > 0) { c.h = max(0.8, sol(c.x, c.y) + 0.8); c.vz = 26; c.pal = max(c.h, 0) + CROIS; c.rel = 0; c.vol = 0; c.volT = 0; if (!st.rt.guest) { Core.emit(st, 'large', { k: 'decolle', x: c.x, y: c.y, eau: eau, son: 'nitro' }); if (st.large) st.large.vols = (st.large.vols || 0) + 1; } }
  }
  /* Quitter un engin en l'air : la voile s'ouvre. */
  function sauter(st, c, casse) {
    var pl = st.player, rt = st.rt; pl.para = { h: c.h, vz: casse ? 40 : 0, t: 0 }; pl.x = c.x; pl.y = c.y; pl.a = c.a; pl.moving = 0; pl.nauf = 0; pl.roule = 0;
    c.drv = null; c.parked = true; c.pal = null; rt.playerCar = null; pl.car = null; if (!V.CARS[c.type].vol) c.h = 0;
    if (!rt.guest) { Core.emit(st, 'exitCar', {}); dire(st, { k: 'para', x: c.x, y: c.y, h: c.h, text: casse ? 'Éjecté ! Ta voile s’ouvre : joystick pour la diriger.' : 'Parachute ouvert : joystick pour le diriger.', son: 'esquive' }); }
    return true;
  }
  function parachuter(st, input, dt) {
    var pl = st.player, p = pl.para, mx = input.mx || 0, my = input.my || 0, ml = hyp(mx, my), v; p.t += dt;
    p.vz += ((p.t < 0.45 ? -120 : input.hb || input.sprint ? -120 : -52) - p.vz) * min(1, dt * 4); p.h += p.vz * dt;
    if (ml > 0.15) { var d = V.angDiff(Math.atan2(my, mx), pl.a); pl.a += borne(d, -2.4 * dt, 2.4 * dt); }
    v = p.t < 0.45 ? 40 : ml > 0.15 ? 105 : 62; pl.moving = 0;
    var tt = toit(pl.x, pl.y); if (tt > 0 && p.h < tt + 9) { if (tt - p.h < 24) { p.h = tt + 9; v = 120; } }
    pl.x += cos(pl.a) * v * dt; pl.y += sin(pl.a) * v * dt; var o = V.pushOut(pl.x, pl.y, 9, murAir(p.h)); if (o.hit) { pl.x = o.x; pl.y = o.y; pl.a += dt * 3; }
    var g = sol(pl.x, pl.y); if (toit(pl.x, pl.y) || p.h > g) return;
    pl.para = null; if (st.rt.guest) return;
    if (V.tileAt(pl.x, pl.y) === WATER) { // à l'eau : la berge voisine, sinon la vedette
      var l = V.landNear(pl.x, pl.y); if (l) { pl.x = l.x; pl.y = l.y; dire(st, { k: 'plouf', x: l.x, y: l.y, text: 'Les pieds dans l’eau, la tête sèche.', son: 'eau' }); return; }
      var a = V.aTerre(pl.x, pl.y); pl.x = a.x; pl.y = a.y; Core.emit(st, 'repeche', { n: 'le ponton le plus proche' }); return;
    }
    var q = V.pushOut(pl.x, pl.y, 8); pl.x = q.x; pl.y = q.y; dire(st, { k: 'parapose', x: pl.x, y: pl.y, text: 'Réception en douceur.', ton: 'good', son: 'nav' });
  }
  /* Engin abandonné en vol : lui aussi descend sous une voile. */
  function planer(st, c, dt) {
    c.v += (40 - c.v) * min(1, dt * 1.2); c.vz = (c.vz || 0) + (-105 - (c.vz || 0)) * min(1, dt * 5); c.h += c.vz * dt; c.toile = 1; if (c.h > 60) c.a += 0.5 * dt; c.x += cos(c.a) * c.v * dt; c.y += sin(c.a) * c.v * dt;
    var o = V.pushOut(c.x, c.y, 12, murAir(c.h)); c.x = o.x; c.y = o.y; var g = sol(c.x, c.y), t = toit(c.x, c.y);
    if (c.h <= (t || g)) { c.h = 0; c.v = 0; c.vz = 0; c.toile = 0; if (t || !V.CARS[c.type].vol && V.tileAt(c.x, c.y) === WATER) c.dead = true; }
  }

  /* ================= tremplins et sauts ================= */
  var G = 185, PALIERS = [14, 24, 35], MED = ['bronze', 'argent', 'or'], PRIMES = [300, 900, 2200];
  function surRampe(st, c, input, dt) { // après la conduite au sol
    var r = c.rmp != null ? RAMPES[c.rmp] : null, p = rampeProche(c.x, c.y), u = p ? dessus(p, c.x, c.y) : null, k;
    if (r && (!p || p !== r || u == null)) {
      c.rmp = null; k = (c.x - r.x) * r.c + (c.y - r.y) * r.s;
      if (k > 0 && c.v > 80 && cos(c.a - r.a) > 0.5) { // il quitte la lèvre du tremplin
        c.h = max(0.5, sol(c.x - r.c * (k - r.l / 2 + 2), c.y - r.s * (k - r.l / 2 + 2))); if (c.h < r.h * 0.6) c.h = relief(c.x, c.y) + r.h; c.vz = c.v * r.h / r.l * 1.25 + 16; c.sx = c.x; c.sy = c.y; c.sr = r.i; c.vs = 0; return;
      }
    }
    if (p && u != null && c.rmp == null) {
      if (u < 0 && cos(c.a - p.a) > 0.4) c.rmp = p.i; else ecarter(c, p); // par derrière ou de côté : le flanc repousse
    }
    if (c.rmp == null && c.v > 60) { // coup de pouce : le tremplin attire la voiture qui le vise
      for (k = 0; k < RAMPES.length; k++) {
        p = RAMPES[k]; var dx = c.x - p.x, dy = c.y - p.y; if (dx > 200 || dx < -200 || dy > 200 || dy < -200) continue;
        u = dx * p.c + dy * p.s; var w = -dx * p.s + dy * p.c, e = V.angDiff(p.a, c.a); if (u > -p.l / 2 || u < -p.l / 2 - 120 || abs(w) > 44 || abs(e) > 0.5) continue;
        var kk = min(1, dt * 3.2); c.x += p.s * w * kk * 0.6; c.y -= p.c * w * kk * 0.6; c.a += (e - borne(w / 90, -0.3, 0.3) * 0) * kk; break;
      }
    } else if (c.rmp != null) { p = RAMPES[c.rmp]; c.a += V.angDiff(p.a, c.a) * min(1, dt * 5); }
  }
  function ecarter(c, r) { var w = -(c.x - r.x) * r.s + (c.y - r.y) * r.c, s = w < 0 ? -1 : 1, m = r.w / 2 + 3 - abs(w); if (m > 0) { c.x += -r.s * s * min(m, 5); c.y += r.c * s * min(m, 5); c.v *= 0.97; } }
  function enAir(st, c, steer, dt) {
    var C = V.CARS[c.type], haut = c.h; c.a += steer * 0.7 * dt; c.vz -= G * dt; c.h += c.vz * dt; c.x += cos(c.a) * c.v * dt; c.y += sin(c.a) * c.v * dt; c.vs = 0; c.skid = false; c.brk = false;
    var o = V.pushOut(c.x, c.y, C.wid * 0.6, function (tx, ty) { return V.horsMer(tx, ty) || toitT(tx, ty) > haut + 3; }); if (o.hit) { c.x = o.x; c.y = o.y; if (c.v > 120 && !st.rt.guest) Core.emit(st, 'crash', { x: c.x, y: c.y, f: min(1, c.v / 400) }); c.v *= 0.4; }
    var g = sol(c.x, c.y); if (c.h > g || toit(c.x, c.y)) { if (toit(c.x, c.y) && c.h < toit(c.x, c.y) + 1) { c.h = toit(c.x, c.y) + 1; c.vz = 24; } return; }
    var dist = c.sx == null ? 0 : hyp(c.x - c.sx, c.y - c.sy) / 10, sr = c.sr; c.h = 0; c.recep = min(1, -c.vz / 160); c.vz = 0; c.v *= 0.95;
    if (V.tileAt(c.x, c.y) === WATER) { var l = V.landNear(c.x, c.y); if (l) { c.x = l.x; c.y = l.y; } else { c.x = c.sx - cos(c.a) * 90; c.y = c.sy - sin(c.a) * 90; } o = V.pushOut(c.x, c.y, C.wid * 0.6); c.x = o.x; c.y = o.y; c.v = 0; dire(st, { k: 'plouf', x: c.x, y: c.y, text: 'Plouf ! La grue de quai te repose au sec.', son: 'eau' }); }
    c.sx = null; if (!st.rt.guest) { Core.emit(st, 'large', { k: 'recep', x: c.x, y: c.y, f: c.recep }); if (sr != null && dist > 4) noterSaut(st, sr, dist, c); }
  }
  function noterSaut(st, i, d, c) {
    var L = st.large, r = RAMPES[i], b = L.sauts[r.id] || 0, m0 = medSaut(b), m1 = medSaut(d), gain = 0, n = 0, k; d = Math.round(d * 10) / 10;
    for (k = m0; k < m1; k++) gain += PRIMES[k];
    if (d > b) L.sauts[r.id] = d; L.max = max(L.max || 0, d); if (gain) { st.money.propre += gain; if (E) E.addXP(st, 60 * m1); }
    var gros = m1 > m0; for (k = 0; k < RAMPES.length; k++) if (L.sauts[RAMPES[k].id] >= PALIERS[0]) n++;
    dire(st, { k: 'saut', i: i, d: d, x: c.x, y: c.y, medal: m1 ? MED[m1 - 1] : null, rec: d > b && b > 0, titre: gros ? 'Grand saut : ' + txtM(d) : null, ton: d > b ? 'good' : 'info', son: gros ? 'level' : 'nav',
      text: gros ? r.n + ' · ' + MED[m1 - 1] + ' · +' + Core.fmt(gain) : r.n + ' : ' + txtM(d) + (d > b ? ' · record !' : ' · record ' + txtM(b)) });
    if (n === RAMPES.length && !L.tousSauts) { L.tousSauts = 1; st.money.propre += 12000; dire(st, { titre: 'Cascadeur de Port-Lagune', text: 'Les ' + n + ' tremplins sont validés : +' + Core.fmt(12000), son: 'level' }); }
  }
  function medSaut(d) { return d >= PALIERS[2] ? 3 : d >= PALIERS[1] ? 2 : d >= PALIERS[0] ? 1 : 0; }
  function txtM(d) { return String(Math.round(d * 10) / 10).replace('.', ',') + ' m'; }
  /* Correction de volant des poursuivants pour contourner un tremplin. */
  function ecart(c) {
    for (var k = 0; k < RAMPES.length; k++) {
      var r = RAMPES[k], dx = r.x - c.x, dy = r.y - c.y; if (dx > 150 || dx < -150 || dy > 150 || dy < -150) continue;
      var av = dx * cos(c.a) + dy * sin(c.a), la = -dx * sin(c.a) + dy * cos(c.a); if (av > -10 && av < 140 && abs(la) < 40) return la > 0 ? -0.8 : 0.8;
    }
    return 0;
  }

  /* Point d'entrée de m2 : vrai si le déplacement est entièrement géré ici. */
  function piloter(st, c, thr, steer, input, dt) {
    var C = V.CARS[c.type]; ILE.direct = false; if (!C || C.boat) return false;
    if (C.vol) {
      if (c.h > 0) { ILE.direct = true; voler(st, c, thr, steer, input, dt); if (c.hp <= 0 && c.h > 0 && !st.rt.guest) { c.burnT = 5; Core.emit(st, 'carDead', { x: c.x, y: c.y, h: c.h }); sauter(st, c, true); } }
      else rouler(st, c, thr, steer, input, dt);
      return true;
    }
    if (c.recep > 0) c.recep = max(0, c.recep - dt * 2.5);
    if (c.h > 0) { enAir(st, c, steer, dt); return true; }
    V.drive(c, thr, steer, !!input.hb, dt, V.carMods(st, c)); V.carWalls(st, c); surRampe(st, c, input, dt); return true;
  }

  /* ================= activités ================= */
  var MSG = { bas: 'Frein : descendre', };
  function neuf() { return { obj: [], sauts: {}, max: 0, vols: 0, martinet: false, livree: null, fumee: false, voile: 0, sommet: 0 }; }
  function init(st) { st.large = neuf(); }
  function afterLoad(st) {
    if (!st.large || typeof st.large !== 'object') st.large = {}; var f = neuf(), k; for (k in f) if (st.large[k] === undefined) st.large[k] = f[k];
    if (st.player.para) st.player.para = null; if (st.rt) st.rt.ileNeuve = true;
    if (!st.player.car && V.solidTile(Math.floor(st.player.x / T), Math.floor(st.player.y / T))) { var o = V.aTerre(st.player.x, st.player.y); st.player.x = o.x; st.player.y = o.y; } // enregistré sous la voile, au-dessus de la mer ou d'un toit
  }
  function piloteVol(st) { var c = st.player.car && st.rt.playerCar; return c && V.CARS[c.type].vol ? c : null; }
  function donner(st, type, q, col) { // engin prêté, joueur à bord, à un endroit précis
    if (st.player.car && !V.exitCar(st)) return null; st.player.para = null;
    var L = st.rt.cars, i; for (i = 0; i < L.length; i++) if (L[i].drv === null && hyp(L[i].x - q.x, L[i].y - q.y) < 60) L[i].dead = true; // place libre
    st.rt.cars = L.filter(function (c) { return !c.dead; });
    var c = V.makeCar(st, type, q.x, q.y, q.a, null, { keep: true, pret: true, parked: true, col: col || st.large.livree || '#FF6B4A' }); st.player.x = q.x; st.player.y = q.y; V.enterCar(st, c); return c;
  }
  function rendre(st, j) { var c = X.outils.findCar(st, j.veh); if (c) c.keep = false; }
  function classer(st, act, j, v, medal) {
    var b = st.side.best[act.id], mieux = b == null || (act.plus ? v > b : v < b), prime = { or: 3200, argent: 1700, bronze: 800 }[medal] || 0;
    if (mieux) st.side.best[act.id] = Math.round(v * 100) / 100; j.vieux = b || 0; j.rec = mieux && b != null; X.noterMedaille(st, act.id, medal);
    st.money.propre += prime; j.earned += prime; j.medal = medal; j.txt = String(Math.round(v * 10) / 10).replace('.', ',') + ' ' + act.unite + (j.rec ? ' · record battu !' : ''); E.addXP(st, 90 + (medal === 'or' ? 220 : medal ? 110 : 0));
    if (medal && medal !== 'bronze' && act.k === 'anneaux') debloquer(st);
  }
  function medTemps(act, t) { return t <= act.paliers[2] ? 'or' : t <= act.paliers[1] ? 'argent' : t <= act.paliers[0] ? 'bronze' : null; }
  function debloquer(st) { if (st.large.martinet) return; st.large.martinet = true; st.rt.ileNeuve = true; dire(st, { titre: 'Martinet débloqué', text: 'L’hydravion rapide t’attend à la piste de l’île et au quai est de la ville.', son: 'level' }); }
  function anneaux(L) { return L.map(function (q) { var p = P(q[0], q[1]); return [Math.round(p.x), Math.round(p.y), q[2]]; }); }
  var TOUR = anneaux([[25, 27, 75], [31.5, 23, 130], [34, 15, 190], [29.5, 6.5, 215], [21, 0, 190], [11, 0.5, 130], [2.5, 6, 90], [-3.5, 14, 100], [-4, 24, 130], [2, 32, 150], [12, 34.5, 170], [22, 29, 200], [23, 19, 255], [22.4, 11.3, 285], [15, 6.5, 190], [8, 11, 95], [4.6, 18, 70], [5, 27, 90], [14, 29.5, 80], [23, 27.4, 60]]);
  var CIBLES = [P(-1.5, 11.5, { n: 'le radeau des Casiers' }), P(5, 17, { n: 'la place du village' }), P(12.4, 6.7, { n: 'la plage de la crique' }), P(22.5, 13, { n: 'la terrasse de l’observatoire' }), P(35, 17, { n: 'la bouée du Levant' }), P(18, 30.2, { n: 'la grande plage' })];
  var TOUR_MER = (function () { var L = [], i, a, r; for (i = 0; i < 24; i++) { a = PI + (i + 1) / 12 * 2 * PI; r = i % 2 ? 18.3 : 21.5; L.push([Math.round((X0 + 17 + cos(a) * r) * T), Math.round((Y0 + 17.3 + sin(a) * r) * T)]); } return L; })();
  /* Le joueur traverse-t-il l'anneau q = [x, y, h] ? */
  function dansAnneau(x, y, h, q) { return abs(x - q[0]) < 62 && abs(y - q[1]) < 62 && hyp(x - q[0], y - q[1]) < 62 && abs(h - q[2]) < 58; }

  /* Colis largué : chute à vitesse constante sous sa petite voile. */
  function larguer(st) {
    var c = piloteVol(st), j = st.job && st.job.k === 'largage' ? st.job : st.story && st.story.active && st.story.active.larg ? st.story.active : null;
    if (!c || !(c.h > 0)) return { ok: false, why: 'Il faut être en vol' }; if (!j) return { ok: false, why: 'Aucun colis à bord' }; if (j.col) return { ok: false, why: 'Un colis tombe déjà' };
    j.col = { x: Math.round(c.x), y: Math.round(c.y), h: Math.round(c.h), vx: Math.round(cos(c.a) * c.v * 0.45), vy: Math.round(sin(c.a) * c.v * 0.45) }; Core.emit(st, 'large', { k: 'largue', x: c.x, y: c.y, h: c.h, son: 'esquive' }); return { ok: true };
  }
  var CHUTE = 140;
  function tomber(st, j, q, dt) { // points du colis à l'arrivée, null tant qu'il tombe
    var o = j.col; if (!o) return null; o.x += o.vx * dt; o.y += o.vy * dt; o.h -= CHUTE * dt; if (o.h > max(sol(o.x, o.y), toit(o.x, o.y))) return null;
    var d = hyp(o.x - q.x, o.y - q.y), p = d < 26 ? 100 : d < 55 ? 70 : d < 100 ? 35 : 0; j.col = null; Core.emit(st, 'large', { k: 'colis', x: o.x, y: o.y, p: p, text: p === 100 ? 'En plein cœur ! +100' : p ? 'Bien visé : +' + p : 'À côté…', ton: p ? 'good' : 'info', son: p ? 'coin' : 'error' }); return p;
  }

  if (X) {
    X.CAST.zinc = { n: 'Colette Zinc', col: '#FF7A45', skin: '#E0AC69', hat: 'cap' };
    X.CAST.goemone = { n: 'Mamie Goémone', col: '#2EA6A0', skin: '#F1C27D', hat: 'marin' };
    X.CAST.lunule = { n: 'Professeur Lunule', col: '#8F7BE0', skin: '#C68642', hat: 'none' };
    X.ACTIVITIES.push(
      { id: 'anneaux', k: 'anneaux', n: 'Ronde des anneaux', d: 'Une Libellule t’est prêtée. Traverse les 20 anneaux autour de l’île : elle prend la bonne hauteur toute seule, tu n’as qu’à viser.', start: { x: PISTE.x + 40, y: PISTE.y - 70 }, lvl: 2, unite: 's', paliers: [60, 42, 31] },
      { id: 'largage', k: 'largage', n: 'Colis volants', d: 'Largue 6 colis sur leurs cibles : place le rond au sol sur la cible, puis touche « Larguer ».', start: { x: HANGAR.x, y: HANGAR.y }, lvl: 2, plus: true, unite: 'points', paliers: [250, 400, 520] },
      { id: 'tourile', k: 'tourile', n: 'Tour de Bigorne', d: 'Deux tours de l’île en hors-bord, en slalom entre les bouées.', start: { x: DOCKS[0].x + 60, y: DOCKS[0].y + 40 }, lvl: 2, unite: 's', paliers: [70, 54, 45] });
    X.ACTIVITIES.forEach(function (a) { X.AM[a.id] = a; });
    X.METIERS.anneaux = {
      grace: 14,
      debut: function (st, act, j) { if (st.rt.inside) return 'Sors d’abord'; var p = piloteVol(st), c; if (p && p.type === 'libellule') { p.x = PISTE.x; p.y = PISTE.y; p.a = 0; p.v = 0; p.h = 0; p.hp = p.maxhp; c = p; } else c = donner(st, 'libellule', PISTE); if (!c) return 'Descends d’abord de ton véhicule'; c.v = 0; j.veh = c.id; j.i = 0; j.pts = TOUR; j.t = 0; j.tgt = { x: TOUR[0][0], y: TOUR[0][1], h: TOUR[0][2] }; return null; },
      pas: function (st, act, j, dt, o) {
        var c = o.car, q = j.pts[j.i]; if (j.t > 170) return X.jobEnd(st, false, 'Trop tard, les anneaux s’éteignent.');
        if (!c || !dansAnneau(c.x, c.y, c.h || 0, q)) return; j.i++; j.n = j.i; Core.emit(st, 'raceCp', { i: j.i, n: j.pts.length });
        if (j.i >= j.pts.length) { classer(st, act, j, j.t, medTemps(act, j.t)); return X.jobEnd(st, true, 'Ronde bouclée'); }
        q = j.pts[j.i]; j.tgt = { x: q[0], y: q[1], h: q[2] };
      },
      fin: rendre,
      texte: function (j, act) { return { title: act.n, text: 'Anneau ' + min(j.i + 1, j.pts.length) + '/' + j.pts.length + ' · ' + j.t.toFixed(1).replace('.', ',') + ' s · or : ' + act.paliers[2] + ' s' }; }
    };
    X.METIERS.largage = {
      grace: 14,
      debut: function (st, act, j) { if (st.rt.inside) return 'Sors d’abord'; var c = piloteVol(st) || donner(st, 'libellule', PISTE); if (!c) return 'Descends d’abord de ton véhicule'; j.veh = c.id; j.i = 0; j.sc = 0; j.time = 150; j.col = null; cible(j); return null; },
      pas: function (st, act, j, dt, o) {
        j.time -= dt; var p = tomber(st, j, CIBLES[j.i], dt);
        if (p != null) { j.sc += p; j.i++; j.n = j.i; if (j.i < CIBLES.length) cible(j); }
        if (j.i >= CIBLES.length || j.time <= 0) { classer(st, act, j, j.sc, j.sc >= act.paliers[2] ? 'or' : j.sc >= act.paliers[1] ? 'argent' : j.sc >= act.paliers[0] ? 'bronze' : null); return X.jobEnd(st, j.sc > 0, 'Soute vide'); }
      },
      fin: rendre,
      texte: function (j, act) { return { title: act.n + ' · ' + j.sc + ' pts', text: (j.i < CIBLES.length ? 'Colis ' + (j.i + 1) + '/6 : ' + CIBLES[j.i].n : 'Terminé') + ' · ' + max(0, Math.ceil(j.time)) + ' s' }; }
    };
    X.METIERS.tourile = {
      grace: 14,
      debut: function (st, act, j) { if (st.rt.inside) return 'Sors d’abord'; var pc = st.player.car && st.rt.playerCar, c = pc && V.CARS[pc.type].boat ? pc : donner(st, 'bateau', DOCKS[0], '#2EC4B6'); if (!c) return 'Descends d’abord de ton véhicule'; j.veh = c.id; j.i = 0; j.t = 0; j.pts = TOUR_MER; j.tgt = { x: TOUR_MER[0][0], y: TOUR_MER[0][1] }; return null; },
      pas: function (st, act, j, dt, o) {
        if (j.t > 180) return X.jobEnd(st, false, 'La marée est repartie sans toi.'); if (!o.car || !V.CARS[o.car.type].boat || hyp(o.car.x - j.tgt.x, o.car.y - j.tgt.y) > 105) return;
        j.i++; j.n = j.i; Core.emit(st, 'raceCp', { i: j.i, n: j.pts.length }); if (j.i >= j.pts.length) { classer(st, act, j, j.t, medTemps(act, j.t)); return X.jobEnd(st, true, 'Tour bouclé'); }
        j.tgt = { x: j.pts[j.i][0], y: j.pts[j.i][1] };
      },
      fin: rendre,
      texte: function (j, act) { return { title: act.n + ' · tour ' + (j.i < 12 ? 1 : 2) + '/2', text: 'Bouée ' + min(24, j.i + 1) + '/24 · ' + j.t.toFixed(1).replace('.', ',') + ' s · or : ' + act.paliers[2] + ' s' }; }
    };

    /* ---- étapes de mission ---- */
    X.ETAPES.anneaux = {
      debut: function (st, a, s) { a.an = { pts: s.pts, i: 0 }; a.tgt = { x: s.pts[0][0], y: s.pts[0][1], h: s.pts[0][2] }; },
      pas: function (st, a, s) {
        var q = a.an.pts[a.an.i], ok = V.anchors(st).some(function (o) { return o.car && dansAnneau(o.x, o.y, o.h || 0, q); }); a.prog = a.an.i / a.an.pts.length; if (!ok) return;
        a.an.i++; Core.emit(st, 'raceCp', { i: a.an.i, n: a.an.pts.length }); if (a.an.i >= a.an.pts.length) { a.an = null; return X.nextStep(st, a); } q = a.an.pts[a.an.i]; a.tgt = { x: q[0], y: q[1], h: q[2] };
      },
      texte: function (a, s) { return s.label + (a.an ? ' · ' + (a.an.i + 1) + '/' + a.an.pts.length : ''); }
    };
    X.ETAPES.largue = {
      debut: function (st, a, s) { a.larg = 1; a.col = null; a.d.i = 0; a.tgt = { x: s.pts[0].x, y: s.pts[0].y, h: 170 }; },
      pas: function (st, a, s, dt) {
        var q = s.pts[a.d.i], p = tomber(st, a, q, dt); a.prog = a.d.i / s.pts.length; if (!p) return;
        a.d.i++; if (a.d.i >= s.pts.length) { a.larg = 0; return X.nextStep(st, a); } q = s.pts[a.d.i]; a.tgt = { x: q.x, y: q.y, h: 170 };
      },
      texte: function (a, s) { var q = s.pts[(a.d && a.d.i) || 0]; return s.label + ' : ' + (q ? q.n : ''); }
    };
    X.ETAPES.pose = { // se poser près d'un point
      debut: function (st, a, s) { a.tgt = { x: s.at.x, y: s.at.y }; },
      pas: function (st, a, s) { var L = st.rt.cars, i, c; for (i = 0; i < L.length; i++) { c = L[i]; if (c.drv === 'player' && V.CARS[c.type].vol && !(c.h > 0) && abs(c.v) < 70 && hyp(c.x - s.at.x, c.y - s.at.y) < (s.r || 330)) return X.nextStep(st, a); } },
      texte: function (a, s) { return s.label; }
    };
    X.ACTS.push('Le large · Île Bigorne'); var ACTE = X.ACTS.length - 1;
    [
      { id: 'il1', act: ACTE, n: 'Baptême de l’air', who: 'zinc', at: { x: HANGAR.x, y: HANGAR.y }, lvl: 3, req: [], reward: 2500, xp: 500, unlock: 'aile',
        intro: [['zinc', 'Colette Zinc, mécano, pilote et championne locale de sieste sous une aile. Tu sais voler ?'], ['toi', 'Des voitures, oui.'], ['zinc', 'Pareil, avec moins de feux rouges. Gaz à fond, elle décolle toute seule. Frein pour descendre. Voilà, tu as ton brevet.']],
        outro: [['zinc', 'Tu l’as rendue entière ! Personne ne fait jamais ça. Tiens, le Martinet est à toi quand tu veux. Il est rapide. Très.']],
        effet: function (st) { debloquer(st); },
        steps: [{ k: 'car', car: 'libellule', at: { x: PISTE.x, y: PISTE.y }, col: '#FF6B4A', label: 'Monte dans la Libellule, au bout de la piste' },
          { k: 'anneaux', pts: [TOUR[0], TOUR[1], TOUR[2], TOUR[3], TOUR[5], TOUR[7], TOUR[8], TOUR[9]], cp: true, label: 'Gaz à fond ! Traverse les anneaux' },
          { k: 'pose', at: P(16, 27), label: 'Reviens te poser sur la piste (frein pour descendre)' }] },
      { id: 'il2', act: ACTE, n: 'La tournée de Goémone', who: 'goemone', at: { x: LIEUX[0].door.x, y: LIEUX[0].door.y }, lvl: 4, req: ['il1'], reward: 6000, xp: 900,
        intro: [['goemone', 'Mon facteur a le mal de mer. Et le vertige. Et la flemme. Tu livrerais mes confitures d’algue ?'], ['toi', 'Je sonne et je les pose ?'], ['goemone', 'Tu les lâches d’en haut. Les bocaux sont solides. Les clients aussi.']],
        outro: [['goemone', 'Trois bocaux, trois sourires, un seul carreau cassé. Je te garde une tartine à vie.']],
        steps: [{ k: 'car', car: 'libellule', at: { x: PISTE.x, y: PISTE.y }, col: '#2EC4B6', label: 'Prends la Libellule chargée de bocaux' },
          { k: 'largue', pts: [CIBLES[2], CIBLES[3], CIBLES[0]], cp: true, label: 'Largue un bocal sur' },
          { k: 'pose', at: P(16, 27), label: 'Rentre te poser sur la piste' }] },
      { id: 'il3', act: ACTE, n: 'Le caillou tombé du ciel', who: 'lunule', at: { x: SOMMET.x, y: SOMMET.y }, lvl: 6, req: ['il1'], reward: 12000, xp: 1600,
        intro: [['lunule', 'Cette nuit, un caillou est tombé du ciel ! Enfin, « un caillou »… Il fait bip.'], ['toi', 'Les cailloux ne font pas bip.'], ['lunule', 'Exactement ! Va dans la crique avant que quelqu’un d’autre s’en aperçoive. Ensuite il faudra le semer. Oui, le semer. Il y a peut-être un propriétaire.']],
        outro: [['lunule', 'C’était un réveil. Un réveil qui tombe du ciel tous les matins à sept heures. La science avance !']],
        steps: [{ k: 'goto', to: { x: CRIQUE.x, y: CRIQUE.y }, r: 75, cp: true, label: 'Descends à la crique (route, bateau ou vol)' },
          { k: 'hold', at: { x: CRIQUE.x, y: CRIQUE.y }, r: 95, t: 8, label: 'Déterre le caillou qui fait bip' },
          { k: 'car', car: 'martinet', at: { x: PISTE.x, y: PISTE.y }, col: '#4B3FA8', cp: true, label: 'Il attire un drone ! Prends le Martinet, sur la piste' },
          { k: 'anneaux', time: 90, pts: [TOUR[1], TOUR[4], TOUR[6]].concat([[Math.round(V.W * T * 0.86), Math.round(V.H * T * 0.42), 320], [Math.round(V.W * T * 0.55), Math.round(V.H * T * 0.2), 420], [Math.round(V.W * T * 0.5), Math.round(V.H * T * 0.72), 460], [Math.round(V.W * T * 0.98), Math.round(V.H * T * 0.78), 260]], [TOUR[9], TOUR[13]]), label: 'Sème le drone : file d’anneau en anneau' },
          { k: 'pose', at: P(16, 27), r: 420, label: 'Pose-toi à l’abri, sur la piste' }] }
    ].forEach(function (m) { X.STORY.push(m); X.SM[m.id] = m; });
  }
  function cible(j) { var q = CIBLES[j.i]; j.tgt = { x: q.x, y: q.y, h: 150 }; }

  /* Les 12 tremplins. En ville : jardins et cours, avec une rue à franchir ; jamais devant une porte ni sur une voie. */
  function rampeVille(id, n, tx, ty, d) { rampe(id, n, (tx + 0.5) * T, (ty + 0.5) * T, d * PI / 2); }
  rampeVille('haie', 'Saute-haie des Villas', 20, 12, 2); rampeVille('gazon', 'Vol au-dessus du gazon', 17, 23, 1); rampeVille('hangars', 'Entre deux hangars', 102, 21, 2); rampeVille('lilas', 'La rue des Lilas', 12, 63, 0);
  rampeVille('linge', 'Le fil à linge', 47, 105, 2); rampeVille('docks', 'Le grand conteneur', 92, 62, 0); rampeVille('impasse', 'L’impasse volante', 67, 77, 0); rampeVille('neon', 'Le tremplin Néon', 58, 47, 3);
  rampeIle('lunule', 'Le saut de Lunule', 20.4, 12.7, PI, 66, 10); rampeIle('sable', 'Le ricochet de la plage', 15.4, 29.3, 0); rampeIle('pre', 'Le pré qui rebondit', 15.6, 20.5, 0); rampeIle('vertige', 'Le saut du Vertige', 26.9, 13.9, 1.42, 66, 9);
  rangerRampes();

  /* ================= boutique ================= */
  var RAYON = [
    { id: 'gaufre', n: 'Gaufre à l’iode', d: 'Santé au maximum. Goût : discutable.', p: 60 },
    { id: 'coque', n: 'Trousse à rustines', d: 'Répare entièrement l’engin garé le plus proche.', p: 250 },
    { id: 'fumee', n: 'Fumigènes de voltige', d: 'Un ruban de couleur te suit en vol. Pour toujours.', p: 2500, seul: 1 },
    { id: 'voile', n: 'Voile « Grosse Bigorne »', d: 'Un parachute rayé avec une bigorne qui sourit.', p: 900, seul: 1 }
  ];
  function acheter(st, id) {
    var L = st.large, liv = LIVREES.filter(function (q) { return q.id === id; })[0], it = liv ? { id: id, n: liv.n, p: 1200 } : RAYON.filter(function (q) { return q.id === id; })[0], c; if (!it) return { ok: false, why: '?' };
    if (it.seul && L[id]) return { ok: false, why: 'Déjà à toi' }; if (liv && L.livree === liv.col) return { ok: false, why: 'Déjà peint' };
    if (id === 'coque') { c = V.nearCar(st, 400); if (!c || c.hp >= c.maxhp) return { ok: false, why: 'Rien à réparer ici' }; }
    if (E.totalMoney(st) < it.p) return { ok: false, why: 'Pas assez d’argent' }; E.spend(st, it.p, 'any');
    if (id === 'gaufre') st.player.hp = E.maxHp(st); else if (id === 'coque') c.hp = c.maxhp; else if (liv) { L.livree = liv.col; st.rt.cars.forEach(function (k) { if (V.CARS[k.type].vol) k.col = liv.col; }); } else L[id] = id === 'voile' ? 1 : true;
    dire(st, { text: it.n + ' : merci !', ton: 'good', son: 'buy' }); return { ok: true };
  }
  function action(st, name, a) { if (name === 'larguer') return larguer(st); if (name === 'ileAchat') return acheter(st, a.id); return null; }

  /* ================= pas ================= */
  /** @param {Partie} st @param {number} dt */
  function stepMe(st, dt) {
    if (!st.large) afterLoad(st); ILE.direct = false; var L = st.large, c = piloteVol(st), pl = st.player, i, q, x, y;
    if (c && pl.aile !== c.id) { pl.aile = c.id; if ((L.vols || 0) < 3) dire(st, { k: 'aide', text: 'Gaz à fond : tu décolles tout seul. Frein : descendre. Relâche : tu voles droit.', son: 'nav' }); } else if (!c) pl.aile = 0;
    if (st.rt.inside || !ICI) return; x = c ? c.x : pl.x; y = c ? c.y : pl.y; if (st.player.car && st.rt.playerCar) { x = st.rt.playerCar.x; y = st.rt.playerCar.y; }
    if (x < X0 * T - 60) return; var h = c ? V.vol(c) : pl.para ? 99 : 0; if (h > 60) return;
    for (i = 0; i < OBJETS.length; i++) if (L.obj.indexOf(i) < 0) { q = OBJETS[i]; if (abs(q.x - x) < 34 && abs(q.y - y) < 34) {
      L.obj.push(i); st.money.propre += 800; E.addXP(st, 80); var tous = L.obj.length === OBJETS.length; if (tous) st.money.propre += 15000;
      dire(st, { k: 'objet', x: q.x, y: q.y, titre: tous ? 'Les 5 bigornes d’or !' : null, text: tous ? 'Collection complète : +' + Core.fmt(15000) : 'Bigorne d’or ' + L.obj.length + '/5 · +' + Core.fmt(800), ton: 'good', son: tous ? 'level' : 'coin' });
    } }
    if (!L.sommet && hyp(SOMMET.x - x, SOMMET.y - y) < 90) { L.sommet = 1; st.money.propre += 500; E.addXP(st, 100); dire(st, { titre: 'Belvédère de Bigorne', text: 'Toute la ville dans la main : +' + Core.fmt(500), son: 'level' }); }
  }
  function step(st, dt) {
    stepHabitants(st, dt); var L = st.rt.cars, i, c, r, a = st.story && st.story.active, s = a && a.mcar && X && X.SM[a.id].steps[a.i];
    /* Mission « monte dans l'engin » : un autre engin du même modèle, garé à côté, convient aussi. */
    if (s && s.k === 'car' && V.CARS[s.car] && V.CARS[s.car].vol) for (i = 0; i < L.length; i++) if (L[i].drv === 'player' && L[i].type === s.car && L[i].id !== a.mcar) { a.mcar = L[i].id; a.ents.push(L[i].id); L[i].keep = true; break; }
    for (i = 0; i < L.length; i++) { c = L[i]; if (c.drv === 'player' || c.h > 0 || c.drv == null && c.parked && abs(c.v) < 1) continue; r = rampeProche(c.x, c.y); if (r && dessus(r, c.x, c.y, 6) != null) ecarter(c, r); }
  }

  /* Scènes de vérification (?dev=large-…) : ile, vol, piste, saut, village, sommet, crique, para, anneaux, largage, mer. */
  function vitrine(st, nom) {
    function a(q) { V.teleport(st, q.x, q.y); st.rt.ileNeuve = true; st.rt.spawnT = 0; }
    st.level = 9; st.clock = /nuit/.test(nom) ? 22.5 * 60 : 15 * 60; st.player.grace = 5; var c;
    if (/village/.test(nom)) { a(P(7, 19)); st.player.a = -PI / 2; } else if (/sommet/.test(nom)) { a(P(20.6, 13.3)); st.player.a = PI; } else if (/crique/.test(nom)) { a(P(12.4, 7.2)); st.player.a = -PI / 2; }
    else if (/anneaux|largage|mer/.test(nom)) { a(PISTE); X.jobStart(st, /anneaux/.test(nom) ? 'anneaux' : /largage/.test(nom) ? 'largage' : 'tourile'); }
    else if (/saut/.test(nom)) { var r = RAMPES[/ile/.test(nom) ? 8 : /docks/.test(nom) ? 5 : 0], d = /ile/.test(nom) ? 110 : 280; a({ x: r.x - r.c * d, y: r.y - r.s * d }); c = V.makeCar(st, 'sport', r.x - r.c * d, r.y - r.s * d, r.a, null, { pret: true, col: '#FF4F9A' }); V.enterCar(st, c); }
    else if (/vol|para|piste/.test(nom)) {
      var q = /ville/.test(nom) ? { x: 40 * T, y: 60 * T, a: 0.4 } : /piste/.test(nom) ? PISTE : P(-8, 24, { a: -0.25 }); a(q); c = donner(st, /martinet/.test(nom) ? 'martinet' : 'libellule', q);
      if (!/piste/.test(nom)) { c.x = q.x; c.y = q.y; c.h = /ville/.test(nom) ? 380 : 200; c.v = 260; c.pal = c.h; c.volT = 9; } if (/para/.test(nom)) { c.h = 420; sauter(st, c); }
    } else a(P(7, 21));
    Core.drain(st);
  }

  return {
    vitrine: vitrine, ILE: ILE, X0: X0, Y0: Y0, N: N, NV: NV, HT: HT, P: P, HS: function () { return HS; }, TU: function () { return TU; }, marge: marge, relief: relief, sol: sol, toit: toit, toitT: toitT, hBat: hBat, VOIES: VOIES, BATS: BATS, PONTONS: PONTONS, DOCKS: DOCKS, LIEUX: LIEUX, SPOTS: SPOTS,
    PISTE: PISTE, HANGAR: HANGAR, SOMMET: SOMMET, CRIQUE: CRIQUE, HABITANTS: HABITANTS, OBJETS: OBJETS, CIBLES: CIBLES, TOUR: TOUR, TOUR_MER: TOUR_MER, LIVREES: LIVREES, RAYON: RAYON, PALIERS: PALIERS, CHUTE: CHUTE,
    RAMPES: RAMPES, rampe: rampe, rampeIle: rampeIle, rangerRampes: rangerRampes, hRampe: hRampe, rampeProche: rampeProche, dessus: dessus, ecart: ecart, medSaut: medSaut, txtM: txtM,
    piloter: piloter, parachuter: parachuter, planer: planer, sauter: sauter, larguer: larguer, donner: donner, debloquer: debloquer, peupler: peupler,
    init: init, afterLoad: afterLoad, stepMe: stepMe, step: step, action: action
  };
})();
