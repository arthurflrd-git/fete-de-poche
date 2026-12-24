/* Chute Libre — règles pures (hôte, prédiction du client, robots, tests). Aucun DOM.
 *   ChuteCore.build(circuit, seed)      parcours déterministe (mis en cache)
 *   ChuteCore.newPlayer(c, slot) · step(c, p, ix, fw, T, st, dt) · jump(p) · dive(p)
 *   ChuteCore.create / tick / input / snapshot / bot …   partie complète en plusieurs manches
 *
 * Repère : on avance le long de d (croissant) en DESCENDANT (y décroissant) ; x = latéral.
 * L'affichage place le parcours vers −z (z = −d) : « haut du joystick » = vers le bas de la piste.
 * Tout ce qui bouge ne dépend que de l'heure T (le client le recalcule à l'identique), sauf les dalles (st.ti)
 * et les portes (st.dr) dont l'état est tenu par l'hôte. Les vraies portes sont un secret de l'hôte.
 */
(function (global) {
  'use strict';
  var DT = 1 / 60, G = 24, R = 0.34, H = 0.95, RUN = 7.2, JUMP = 8.7, STEPUP = 0.42, BK = 4, TAU = Math.PI * 2;
  var CD = 4.2, LIMIT = 100, AFTER = 20, BOARD = 5.5, PTS = [10, 8, 6, 5, 4, 3, 2, 1], DEAD = 0.45;

  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function wrapA(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
  function hash(s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h; }
  function val(f, k) { return typeof f === 'function' ? f(k) : f; }

  /* =============================== circuits =============================== */
  // names : ce que devient chaque épreuve dans cet univers (affiché en entrant dans la section)
  var CIRCUITS = {
    foire: { n: 'Foire en l’air', segs: ['toboggan', 'carrousel', 'marteaux', 'coussins', 'boulets', 'portes', 'fourche', 'savonnette', 'gants'],
      names: { toboggan: 'Grand huit sans wagon', carrousel: 'Manèges fous', marteaux: 'Maillets de foire', coussins: 'Châteaux gonflables', boulets: 'Ballons échappés', portes: 'Palais des portes', fourche: 'Ticket tranquille ou risqué', savonnette: 'Barbe à papa collante', gants: 'Stand de boxe', plongeon: 'Le grand plongeon' } },
    dejeuner: { n: 'Petit-déj renversé', segs: ['savonnette', 'dalles', 'boulets', 'toboggan', 'mobiles', 'marteaux', 'fourche', 'coussins', 'gants'],
      names: { savonnette: 'Tartine trop beurrée', dalles: 'Biscottes fragiles', boulets: 'Avalanche d’oranges', toboggan: 'Coulée de sirop', mobiles: 'Tasses volantes', marteaux: 'Cuillères géantes', fourche: 'Tiède ou brûlant', coussins: 'Crêpes sauteuses', gants: 'Grille-pain nerveux', plongeon: 'Tout droit dans le bol' } },
    buanderie: { n: 'Grande lessive', segs: ['soufflerie', 'coussins', 'savonnette', 'carrousel', 'portes', 'toboggan', 'dalles', 'fourche', 'boulets'],
      names: { soufflerie: 'Sèche-cheveux géants', coussins: 'Piles de linge', savonnette: 'Savon par terre', carrousel: 'Essorage', portes: 'Le bon hublot', toboggan: 'Tuyau de vidange', dalles: 'Bulles qui éclatent', fourche: 'Cycle doux ou intensif', boulets: 'Chaussettes en boule', plongeon: 'Bain moussant' } },
    chantier: { n: 'Chantier dans les nuages', segs: ['escalator', 'mobiles', 'marteaux', 'fourche', 'boulets', 'gants', 'soufflerie', 'carrousel', 'toboggan'],
      names: { escalator: 'Tapis capricieux', mobiles: 'Palettes en grève', marteaux: 'Boules de démolition', fourche: 'Avec ou sans casque', boulets: 'Barils en cavale', gants: 'Pistons mal réglés', soufflerie: 'Ventilation générale', carrousel: 'Bétonnières', toboggan: 'Goulotte à gravats', plongeon: 'Cuve de béton frais' } },
    jouets: { n: 'Chambre de géant', segs: ['gants', 'savonnette', 'carrousel', 'escalator', 'portes', 'fourche', 'mobiles', 'boulets', 'toboggan'],
      names: { gants: 'Diables en boîte', savonnette: 'Le flipper', carrousel: 'Toupies', escalator: 'Rails du petit train', portes: 'Livres animés', fourche: 'Notice ou pas notice', mobiles: 'Cubes baladeurs', boulets: 'Sac de billes', toboggan: 'Circuit de voitures', plongeon: 'Piscine à balles' } }
  };
  var CIRC_IDS = Object.keys(CIRCUITS);

  /* =============================== construction =============================== */
  // bande : dessus paramétré par d ; x, y, w = nombre ou fonction de k (0..1)
  function strip(c, o) {
    var n = Math.max(1, Math.round(o.d1 - o.d0)), X = [], Y = [], W = [];
    for (var i = 0; i <= n; i++) { var k = i / n; X.push(c.mx * val(o.x || 0, k)); Y.push(o.y ? val(o.y, k) : o.y0 + (o.y1 - o.y0) * k); W.push(val(o.w, k)); }
    var rail = o.rail || 0;
    if (c.mx < 0) rail = ((rail & 1) << 1) | ((rail & 2) >> 1);
    var s = { id: c.strips.length, d0: o.d0, d1: o.d1, n: n, st: (o.d1 - o.d0) / n, X: X, Y: Y, W: W, s: o.s || 'n', rail: rail, rh: o.rh || 1, k: o.k || o.s || 'n', cv: o.cv || null, sec: c.sec };
    c.strips.push(s);
    return s;
  }
  function strAt(s, d, o) {
    var f = clamp((d - s.d0) / s.st, 0, s.n), i = Math.min(s.n - 1, Math.floor(f)), k = f - i;
    o.x = s.X[i] + (s.X[i + 1] - s.X[i]) * k; o.y = s.Y[i] + (s.Y[i + 1] - s.Y[i]) * k; o.w = s.W[i] + (s.W[i + 1] - s.W[i]) * k;
    o.m = (s.Y[i + 1] - s.Y[i]) / s.st; o.mx = (s.X[i + 1] - s.X[i]) / s.st;
    return o;
  }
  // boîte : y = dessus
  function box(c, o) {
    var b = { id: c.boxes.length, x: c.mx * (o.x || 0), y: o.y, d: o.d, hx: o.w / 2, hd: o.l / 2, h: o.h || 0.8, k: o.k || 'm', sec: c.sec };
    if (o.mv) b.mv = { ax: c.mx * (o.mv.ax || 0), ay: o.mv.ay || 0, ad: o.mv.ad || 0, w: o.mv.w, ph: o.mv.ph };
    if (o.bo) b.bo = o.bo;
    if (o.ti !== undefined) b.ti = o.ti;
    if (o.dr !== undefined) b.dr = o.dr;
    c.boxes.push(b);
    return b;
  }
  function boxAt(b, T, o) {
    o.x = b.x; o.y = b.y; o.d = b.d;
    if (b.mv) { var s = Math.sin(b.mv.w * T + b.mv.ph); o.x += b.mv.ax * s; o.y += b.mv.ay * s; o.d += b.mv.ad * s; }
    return o;
  }
  function disc(c, o) { var q = { id: c.discs.length, x: c.mx * (o.x || 0), y: o.y, d: o.d, r: o.r, w: o.w || 0, s: o.s || 'n', k: o.k || 'disc', sec: c.sec }; c.discs.push(q); return q; }
  function haz(c, h) {
    if (h.x !== undefined) h.x *= c.mx;
    if (h.side) h.side *= c.mx;
    if (h.ax) h.ax *= c.mx;
    h.id = c.hz.length; h.sec = c.sec; c.hz.push(h); return h;
  }
  function wp(c, x, d, br) { c.wps.push({ x: c.mx * x, d: d, br: br || 0 }); }
  function pad(c, d, y, w, l) {
    l = l || 4; w = w || 10;
    strip(c, { d0: d, d1: d + l, x: 0, y0: y, y1: y, w: w, k: 'pad' });
    c.cps.push({ d: d + 1.6, x: 0, y: y });
    wp(c, 0, d + l - 1.4);
    return d + l;
  }

  var SEG = {
    marteaux: function (c, d, y, Q) {
      var L = 23, y1 = y - 5.2;
      strip(c, { d0: d, d1: d + L, y0: y, y1: y1, w: 5 });
      for (var i = 0; i < 4; i++) {
        var h = d + 4.5 + i * 5, yy = y + (y1 - y) * (h - d) / L;
        haz(c, { t: 'hm', x: 0, y: yy + 6.2, d: h, L: 5.3, A: 1.0, w: TAU / (2.7 + Q() * 0.7), ph: i * 1.9 + Q() * 1.5, r: 0.85, d0: h - 1.6, d1: h + 1.6 });
      }
      wp(c, 0, d + L * 0.5); wp(c, 0, d + L - 0.8);
      return { d: d + L + 0.6, y: y1 - 1 };
    },
    toboggan: function (c, d, y, Q) {
      var L = 46, drop = 18, a = 4.2 + Q() * 1.6, turns = 1 + Math.round(Q()) * 0.5;
      var xf = function (k) { return Math.sin(k * TAU * turns) * a * Math.sin(Math.min(1, Math.min(k, 1 - k) * 5) * Math.PI / 2); };
      var yf = function (k) { return y - drop * (k * 0.6 + (3 * k * k - 2 * k * k * k) * 0.4); };
      var s = strip(c, { d0: d, d1: d + L, x: xf, y: yf, w: function (k) { return k < 0.08 ? 8 - k / 0.08 * 2.8 : 5.2; }, s: 'g', rail: 3, rh: 2.4 });
      var o = {};
      [0.3, 0.5, 0.68, 0.84].forEach(function (k, i) {
        strAt(s, d + L * k, o);
        var sd = (i % 2 ? 1 : -1) * (Q() < 0.5 ? 1 : -1);
        if (i === 1 || i === 3) haz(c, { t: 'ring', x: c.mx * o.x - sd * 1.2, y: o.y + 0.7, d: d + L * k, r: 1.15, d0: d + L * k - 2, d1: d + L * k + 2 });
        haz(c, { t: 'bp', x: c.mx * o.x + sd * 1.25, y: o.y, d: d + L * k, r: 0.55, d0: d + L * k - 2, d1: d + L * k + 2 });
      });
      for (var q = 1; q <= 8; q++) wp(c, xf(q / 8), d + L * q / 8 - 0.5);
      return { d: d + L + 1.2, y: y - drop - 1.6 };
    },
    savonnette: function (c, d, y, Q) {
      var L = 30, y1 = y - 8.5;
      strip(c, { d0: d, d1: d + L, y0: y, y1: y1, w: 10, s: 's' });
      for (var i = 0; i < 5; i++) {
        var row = d + 4.5 + i * 5, xs = i % 2 ? [-3.6, 0, 3.6] : [-1.9, 1.9];
        xs.forEach(function (x) { haz(c, { t: 'bp', x: x + (Q() - 0.5) * 1.1, y: y + (y1 - y) * (row - d) / L, d: row + (Q() - 0.5) * 1.2, r: 0.62, d0: row - 2, d1: row + 2 }); });
      }
      wp(c, 0, d + L * 0.35); wp(c, 0, d + L * 0.7); wp(c, 0, d + L - 0.6);
      return { d: d + L + 0.9, y: y1 - 1.1 };
    },
    mobiles: function (c, d, y, Q) {
      var d0 = d, n = 5, yy = y;
      for (var i = 0; i < n; i++) {
        d += 1.2; yy -= 1.0;
        var kd = i % 3, mv = kd === 0 ? { ax: 1.7, w: TAU / (3.6 + Q() * 1.2), ph: Q() * TAU } : kd === 1 ? { ay: 0.8, w: TAU / (3 + Q()), ph: Q() * TAU } : { ax: -1.5, ad: 0.3, w: TAU / (3.4 + Q()), ph: Q() * TAU };
        var b = box(c, { x: -1.2, y: yy, d: d + 1.7, w: 4, l: 3.4, h: 0.7, k: 'm', mv: mv });
        c.wps.push({ x: b.x, d: d + 1.7, b: b.id, br: 1, f: c.forks });
        d += 3.4;
      }
      // chemin risqué : une poutre toute droite (plus court, très étroit)
      strip(c, { d0: d0, d1: d + 0.6, x: 3.7, y0: y, y1: yy - 0.4, w: 0.95, k: 'beam' });
      for (var q = 0; q <= 5; q++) c.wps.push({ x: c.mx * 3.7, d: d0 + 0.6 + (d - d0 - 0.8) * q / 5, br: 2, f: c.forks });
      c.forks++;
      return { d: d + 1.2, y: yy - 1 };
    },
    dalles: function (c, d, y, Q) {
      var rows = 8, p = 2.75;
      d += 0.6;
      for (var r = 0; r < rows; r++) {
        y -= 0.55;
        for (var q = 0; q < 3; q++) box(c, { x: (q - 1) * p, y: y, d: d + r * p + 1.3, w: 2.6, l: 2.6, h: 0.45, k: 't', ti: c.nT++ });
        wp(c, (Math.floor(Q() * 3) - 1) * p, d + r * p + 1.3);
      }
      return { d: d + rows * p + 0.7, y: y - 1 };
    },
    soufflerie: function (c, d, y, Q) {
      var L = 20, y1 = y - 3, sd = Q() < 0.5 ? -1 : 1;
      strip(c, { d0: d, d1: d + L, y0: y, y1: y1, w: 4 });
      for (var i = 0; i < 3; i++) {
        var a = d + 2.5 + i * 6, s = i % 2 ? -sd : sd, yy = y + (y1 - y) * (a + 2 - d) / L;
        haz(c, { t: 'fan', x: s * 5.2, side: s, ax: -s * 19, d: a + 2, y: yy, d0: a, d1: a + 4, y0: yy - 2, y1: yy + 3.4, P: 2.8, on: 0.5, ph: i * 0.37 });
      }
      var g = d + L; // grand saut porté par un souffle vertical
      haz(c, { t: 'up', x: 0, d: g + 4.6, y: y1 - 6, d0: g + 0.1, d1: g + 9, y0: y1 - 7, y1: y1 + 2.4, hw: 5.5 });
      wp(c, 0, d + L * 0.33); wp(c, 0, d + L * 0.66); wp(c, 0, g - 0.6); wp(c, 0, g + 5);
      return { d: g + 9, y: y1 - 1.5 };
    },
    coussins: function (c, d, y, Q) {
      var x = 0;
      d += 1.6;
      for (var i = 0; i < 4; i++) {
        y -= i ? 2.1 : 2.4;
        x = i === 0 ? 0 : clamp(x + (Q() < 0.5 ? -1 : 1) * (1 + Q() * 0.9), -2.4, 2.4);
        box(c, { x: x, y: y, d: d + 2.5, w: 5.4, l: 5, h: 1.3, k: 'b', bo: 10.6 });
        wp(c, x, d + 2.5);
        if (i === 1) box(c, { x: x > 0 ? x - 4.4 : x + 4.4, y: y + 0.5, d: d + 2.3, w: 2.2, l: 2.2, h: 1.6, k: 'bb', bo: 16.5 }); // super ressort : saute une étape si on vise bien
        d += 5 + 1.7;
      }
      return { d: d - 0.6, y: y - 1.9 };
    },
    boulets: function (c, d, y, Q) {
      var L = 36, y1 = y - 11.5, a = 2.2;
      var s = strip(c, { d0: d, d1: d + L, x: function (k) { return Math.sin(k * TAU) * a; }, y0: y, y1: y1, w: 8, rail: 3, rh: 0.7 });
      haz(c, { t: 'bl', s: s.id, lanes: [-0.72, -0.24, 0.24, 0.72], hs: Math.floor(Q() * 1e6), P: 0.85, sp: 12, r: 0.85, d: d, d0: d - 1, d1: d + L + 1 });
      for (var q = 1; q <= 4; q++) wp(c, Math.sin(q / 4 * TAU) * a, d + L * q / 4 - 0.6);
      return { d: d + L + 0.7, y: y1 - 1.1 };
    },
    portes: function (c, d, y, Q) {
      var L = 24, y1 = y - 3.6;
      strip(c, { d0: d, d1: d + L, y0: y, y1: y1, w: 10, rail: 3, rh: 2.6 });
      for (var r = 0; r < 3; r++) {
        var dd = d + 5 + r * 7, yy = y + (y1 - y) * (dd - d) / L, row = { d: dd, i0: c.nD, n: 4, y: yy };
        for (var q = 0; q < 4; q++) box(c, { x: (q - 1.5) * 2.5, y: yy + 2.7, d: dd, w: 2.44, l: 0.5, h: 2.9, k: 'door', dr: c.nD++ });
        c.rows.push(row);
        wp(c, 0, dd + 2.5);
      }
      void Q;
      wp(c, 0, d + L - 0.8);
      return { d: d + L + 0.6, y: y1 - 1 };
    },
    carrousel: function (c, d, y, Q) {
      var r = 3.5;
      for (var i = 0; i < 4; i++) {
        var cd = d + 0.5 + r + i * (2 * r + 0.55), dir = i % 2 ? -1 : 1, x = i === 0 ? 0 : (i % 2 ? 1.1 : -1.1);
        y -= 0.9;
        disc(c, { x: x, y: y, d: cd, r: r, w: dir * (0.8 + Q() * 0.35) });
        if (i > 0) haz(c, { t: 'sw', x: x, y: y + 0.42, d: cd, L: r - 0.15, n: i === 3 ? 2 : 1, w: -dir * (1.5 + Q() * 0.5), ph: Q() * TAU, th: 0.2, d0: cd - r, d1: cd + r });
        wp(c, x + (i % 2 ? -1.2 : 1.2) * (i ? 1 : 0), cd); wp(c, x * 0.5, cd + r - 0.7);
      }
      return { d: d + 0.5 + 4 * (2 * r + 0.55), y: y - 1 };
    },
    gants: function (c, d, y, Q) {
      var L = 26, y1 = y - 7.5, sd = Q() < 0.5 ? -1 : 1;
      strip(c, { d0: d, d1: d + L, y0: y, y1: y1, w: 5.6 });
      for (var i = 0; i < 5; i++) {
        var h = d + 4 + i * 4.6, s = i % 2 ? -sd : sd, yy = y + (y1 - y) * (h - d) / L;
        haz(c, { t: 'pi', x: s * 4.6, side: s, y: yy + 0.75, d: h, len: 3.9, P: 2.5 + Q() * 0.5, ph: Q(), hx: 0.75, hy: 0.7, hd: 0.7, d0: h - 1.5, d1: h + 1.5 });
      }
      wp(c, 0, d + L * 0.33); wp(c, 0, d + L * 0.66); wp(c, 0, d + L - 0.7);
      return { d: d + L + 0.8, y: y1 - 1.1 };
    },
    escalator: function (c, d, y, Q) {
      var L = 28, y1 = y - 9, ph = Q() * 6;
      for (var i = 0; i < 3; i++) {
        strip(c, { d0: d, d1: d + L, x: (i - 1) * 2.7, y0: y, y1: y1, w: 2.7, s: 't', cv: { v: 4.3, P: 5.4, ph: ph + i * 1.8 } });
      }
      for (var q = 0; q < 4; q++) {
        var x = (Math.floor(Q() * 3) - 1) * 2.7, dd = d + 6 + q * 5.5;
        box(c, { x: x, y: y + (y1 - y) * (dd - d) / L + 0.85, d: dd, w: 2.3, l: 0.9, h: 1.3, k: 'crate' });
      }
      wp(c, 0, d + L * 0.33); wp(c, 0, d + L * 0.66); wp(c, 0, d + L - 0.7);
      return { d: d + L + 0.7, y: y1 - 1 };
    },
    fourche: function (c, d, y, Q) {
      var L = 36, y1 = y - 12, f = c.forks++;
      // A : large, tranquille, mais il faut sauter des haies ; B : glissade étroite sans bord, anneaux turbo et un marteau
      var xa = function (k) { return -3.4 - Math.sin(k * Math.PI) * 2.2; }, xb = function (k) { return 3.3 + Math.sin(k * Math.PI) * 2.6; };
      var sa = strip(c, { d0: d, d1: d + L, x: xa, y0: y, y1: y1, w: 4.6, rail: 3, rh: 0.7 });
      var sb = strip(c, { d0: d, d1: d + L, x: xb, y0: y, y1: y1, w: function (k) { return k < 0.1 ? 3.6 - k * 10 : 2.6; }, s: 'g', k: 'risk' });
      var o = {};
      for (var i = 0; i < 4; i++) {
        var h = d + 6.5 + i * 7; strAt(sa, h, o);
        box(c, { x: c.mx * o.x, y: o.y + 0.75, d: h, w: 4.5, l: 0.5, h: 1.1, k: 'hedge' });
      }
      [0.25, 0.5, 0.8].forEach(function (k) { strAt(sb, d + L * k, o); haz(c, { t: 'ring', x: c.mx * o.x, y: o.y + 0.7, d: d + L * k, r: 1.2, d0: d + L * k - 2, d1: d + L * k + 2 }); });
      var hh = d + L * 0.64; strAt(sb, hh, o);
      haz(c, { t: 'hm', x: c.mx * o.x, y: o.y + 6.2, d: hh, L: 5.3, A: 1.05, w: TAU / (2.6 + Q() * 0.5), ph: Q() * TAU, r: 0.8, d0: hh - 1.6, d1: hh + 1.6 });
      for (var q = 1; q <= 6; q++) {
        var k = q / 6;
        c.wps.push({ x: c.mx * xa(k), d: d + L * k - 0.7, br: 1, f: f }); c.wps.push({ x: c.mx * xb(k), d: d + L * k - 0.7, br: 2, f: f });
      }
      c.signs.push({ d: d - 0.9, y: y, xa: c.mx * -3.4, xb: c.mx * 3.3 });
      return { d: d + L + 0.8, y: y1 - 1.1 };
    },
    plongeon: function (c, d, y, Q) {
      var L = 30, drop = 13;
      var yf = function (k) { return k < 0.86 ? y - drop * (k / 0.86) : y - drop + Math.pow((k - 0.86) / 0.14, 2) * 1.0; };
      strip(c, { d0: d, d1: d + L, y: yf, w: function (k) { return k < 0.1 ? 9 - k * 36 : 5.4; }, s: 'g', rail: 3, rh: 2.4, k: 'g' });
      [0.4, 0.7].forEach(function (k, i) { haz(c, { t: 'ring', x: i ? 1.1 : -1.1, y: yf(k) + 0.7, d: d + L * k, r: 1.2, d0: d + L * k - 2, d1: d + L * k + 2 }); });
      void Q;
      for (var q = 1; q <= 4; q++) wp(c, 0, d + L * q / 4 - 0.5);
      var py = y - drop - 12, pd = d + L + 14;
      c.pool = { x: 0, d: pd, y: py, r: 11 };
      disc(c, { x: 0, y: py, d: pd, r: 11, w: 0, s: 'p', k: 'pool' });
      c.fin = { d: d + L + 3, y: yf(1) };
      wp(c, 0, pd);
      return { d: pd + 11, y: py };
    }
  };

  var cache = {}, cacheN = 0;
  function build(id, seed, piment) { // piment : 0 doux, 1 normal, 2 fort (vitesse des obstacles)
    if (!CIRCUITS[id]) id = CIRC_IDS[0];
    seed = (seed >>> 0) || 1; if (piment === undefined) piment = 1;
    var key = id + ':' + seed + ':' + piment;
    if (cache[key]) return cache[key];
    if (cacheN++ > 24) { cache = {}; cacheN = 0; }
    var Q = rng(seed), C = CIRCUITS[id];
    var c = { id: id, seed: seed, mx: Q() < 0.5 ? 1 : -1, strips: [], boxes: [], discs: [], hz: [], cps: [], wps: [], segs: [], rows: [], signs: [], nT: 0, nD: 0, forks: 0, sec: 0, bk: {}, lo: {} };
    strip(c, { d0: -7, d1: 3.5, y0: 0, y1: 0, w: 12, k: 'start', rail: 3, rh: 0.8 });
    c.cps.push({ d: 0, x: 0, y: 0 });
    var d = 3.5, y = 0;
    C.segs.forEach(function (t, i) {
      if (i) { d = pad(c, d, y, SEGW[t] || 10); }
      c.sec = i;
      var r = SEG[t](c, d, y, Q);
      c.segs.push({ t: t, n: C.names[t], d0: d - (i ? 4 : 0), d1: r.d });
      d = r.d; y = r.y;
    });
    d = pad(c, d, y); c.sec = C.segs.length;
    var rf = SEG.plongeon(c, d, y, Q);
    c.segs.push({ t: 'plongeon', n: C.names.plongeon, d0: d - 4, d1: rf.d });
    c.end = rf.d; c.yEnd = rf.y; c.len = c.fin.d;
    c.wps.sort(function (a, b) { return a.d - b.d; });
    var vit = [0.72, 1, 1.25][piment] || 1;
    c.hz.forEach(function (h) { if (h.t === 'hm' || h.t === 'sw') h.w *= vit; else if (h.t === 'pi') h.P /= vit; else if (h.t === 'bl') h.P /= vit; });
    index(c);
    return (cache[key] = c);
  }
  var SEGW = { fourche: 13, mobiles: 10.5, savonnette: 10, portes: 10 };

  function index(c) {
    function put(kind, o, a, b, lowY) {
      for (var i = Math.floor((a - 0.6) / BK); i <= Math.floor((b + 0.6) / BK); i++) { var q = c.bk[i] || (c.bk[i] = { s: [], b: [], c: [], h: [] }); q[kind].push(o); }
      if (lowY !== undefined) for (var k = Math.floor((a - 7) / 2); k <= Math.floor((b + 7) / 2); k++) if (c.lo[k] === undefined || lowY < c.lo[k]) c.lo[k] = lowY;
    }
    c.strips.forEach(function (s) {
      put('s', s, s.d0, s.d1);
      for (var i = 0; i <= s.n; i++) { var dd = s.d0 + i * s.st; for (var k = Math.floor((dd - 6) / 2); k <= Math.floor((dd + 6) / 2); k++) if (c.lo[k] === undefined || s.Y[i] < c.lo[k]) c.lo[k] = s.Y[i]; }
    });
    c.boxes.forEach(function (b) { var e = b.mv ? Math.abs(b.mv.ad) : 0, solidOnly = b.k === 'door' || b.k === 'crate' || b.k === 'hedge'; put('b', b, b.d - b.hd - e, b.d + b.hd + e, solidOnly ? undefined : b.y - (b.mv ? Math.abs(b.mv.ay) : 0)); });
    c.discs.forEach(function (q) { put('c', q, q.d - q.r, q.d + q.r, q.y); });
    c.hz.forEach(function (h) { put('h', h, h.d0, h.d1); });
  }
  function killY(c, d) { var k = Math.floor(d / 2), v = c.lo[k]; return (v === undefined ? c.yEnd : v) - 4.6; }

  /* =============================== requêtes =============================== */
  var A = { x: 0, y: 0, d: 0 }, S1 = { x: 0, y: 0, w: 0, m: 0, mx: 0 };
  var GR = { y: -1e9, s: 'n', m: 0, mx: 0, o: null, kind: '' };
  function solid(b, st) { return !(b.ti !== undefined && st && st.ti[b.ti] === 2) && !(b.dr !== undefined && st && st.dr[b.dr] === 1); }
  // surface la plus haute sous (x, d) ne dépassant pas yTop → GR
  function ground(c, x, d, yTop, T, st) {
    GR.y = -1e9; GR.o = null; GR.m = 0; GR.mx = 0; GR.s = 'n';
    var q = c.bk[Math.floor(d / BK)]; if (!q) return GR;
    var i;
    for (i = 0; i < q.s.length; i++) {
      var s = q.s[i]; if (d < s.d0 || d > s.d1) continue;
      strAt(s, d, S1);
      if (Math.abs(x - S1.x) > S1.w / 2 + 0.1 || S1.y > yTop || S1.y <= GR.y) continue;
      GR.y = S1.y; GR.m = S1.m; GR.mx = S1.mx; GR.s = s.s; GR.o = s; GR.kind = 's';
    }
    for (i = 0; i < q.b.length; i++) {
      var b = q.b[i]; if (!solid(b, st)) continue;
      boxAt(b, T, A);
      if (Math.abs(x - A.x) > b.hx + 0.12 || Math.abs(d - A.d) > b.hd + 0.12 || A.y > yTop || A.y <= GR.y) continue;
      GR.y = A.y; GR.m = 0; GR.mx = 0; GR.s = 'n'; GR.o = b; GR.kind = 'b';
    }
    for (i = 0; i < q.c.length; i++) {
      var o = q.c[i], dx = x - o.x, dd = d - o.d;
      if (dx * dx + dd * dd > (o.r + 0.1) * (o.r + 0.1) || o.y > yTop || o.y <= GR.y) continue;
      GR.y = o.y; GR.m = 0; GR.mx = 0; GR.s = o.s; GR.o = o; GR.kind = 'c';
    }
    return GR;
  }
  function cvAt(cv, T) { var u = ((T + cv.ph) / cv.P) % 1; if (u < 0) u += 1; var k = Math.sin(u * TAU) * 3; return clamp(k, -1, 1) * cv.v; }
  // boulets : f(x, y, d, age, k) pour chaque boulet présent
  function balls(c, h, T, f) {
    var s = c.strips[h.s], L = s.d1 - s.d0 - 0.6, life = L / h.sp;
    for (var k = Math.floor(T / h.P); k >= 0; k--) {
      var age = T - k * h.P; if (age > life) break;
      var hsh = Math.imul((k + 1) ^ h.hs, 2654435761) >>> 0;
      if ((hsh >>> 20) % 6 === 0) continue; // un trou de temps en temps
      var lane = h.lanes[(hsh >>> 7) % h.lanes.length], d = s.d0 + 0.3 + age * h.sp;
      strAt(s, d, S1);
      f(S1.x + lane * (S1.w / 2), S1.y + h.r + (age < 0.4 ? (0.4 - age) * 9 : 0), d, age, k);
    }
  }
  function pistonExt(h, T) { // 0 rentré … 1 sorti
    var u = (T / h.P + h.ph) % 1;
    return u < 0.07 ? u / 0.07 : u < 0.25 ? 1 : u < 0.6 ? 1 - (u - 0.25) / 0.35 : 0;
  }
  function pistonWarn(h, T) { return (T / h.P + h.ph) % 1 > 0.82; }
  function fanOn(h, T) { return (T / h.P + h.ph) % 1 < h.on; }
  function hammerAng(h, T) { return h.A * Math.sin(h.w * T + h.ph); }

  /* =============================== physique =============================== */
  function newPlayer(c, slot) {
    var p = { slot: slot || 0, x: 0, y: 0, d: 0, vx: 0, vy: 0, vd: 0, yaw: 0, gr: true, gs: 'n', gm: 0, go: null, gk: '', co: 0, jb: 0, dq: false, dcd: 0, bel: 0, bg: 0, rag: 0, inv: 0, dead: 0, turbo: 0, wob: 0, roll: 0,
      wx: 0, wy: 0, cp: 0, rs: 0, fc: 0, hk: 0, jn: 0, bn: 0, dn: 0, rn: 0, gam: 0, falls: 0, aid: 0, atFin: false, door: -1, slide: 0, hitBy: '', air: 0 };
    place(c, p);
    return p;
  }
  function place(c, p) {
    var cp = c.cps[p.cp] || c.cps[0], s = p.slot % 8, w = 1.7;
    p.x = cp.x + ((s % 4) - 1.5) * w; p.d = cp.d + (s >= 4 ? -1.1 : 0.2); p.y = cp.y;
    if (p.cp === 0) p.d = cp.d + (s >= 4 ? -2.2 : 0);
    p.vx = p.vy = p.vd = 0; p.yaw = 0; p.gr = true; p.gs = 'n'; p.gm = 0; p.go = null; p.rag = p.bel = p.bg = p.dead = p.turbo = p.wob = p.roll = p.co = p.jb = 0; p.dq = false; p.door = -1;
  }
  function knock(p, vx, vy, vd, dur, by) {
    p.vx = vx; p.vd = vd; p.vy = Math.max(p.gr ? 0 : p.vy, vy);
    p.rag = dur * (1 - p.aid * 2); p.inv = p.rag + 0.9; p.bel = 0; p.gr = false; p.go = null; p.wob = 0; p.turbo = 0;
    p.gam++; p.hk = (p.hk + 1) | 0; p.hitBy = by || '';
  }
  function respawn(c, p) {
    if (++p.fc >= 4 && p.cp + 1 < c.cps.length) { p.cp++; p.fc = 0; p.help = (p.help | 0) + 1; } // coup de pouce : 4 chutes au même endroit = étape suivante
    place(c, p);
    p.y += 1.6; p.gr = false; p.inv = 1.6; p.rs = (p.rs + 1) | 0;
  }

  function walls(c, p, ox, T, st, axis) {
    var q = c.bk[Math.floor(p.d / BK)]; if (!q) return;
    var i;
    if (axis === 0) for (i = 0; i < q.s.length; i++) { // bords des toboggans
      var s = q.s[i]; if (!s.rail || p.d < s.d0 || p.d > s.d1) continue;
      strAt(s, p.d, S1);
      if (p.y < S1.y - 0.7 || p.y > S1.y + s.rh) continue;
      var l = S1.x - S1.w / 2, r = S1.x + S1.w / 2;
      if ((s.rail & 1) && ox > l - 0.2 && p.x < l + R) { p.x = l + R; if (p.vx < 0) p.vx = p.rag > 0 ? -p.vx * 0.5 : Math.max(p.vx * -0.15, 0); }
      if ((s.rail & 2) && ox < r + 0.2 && p.x > r - R) { p.x = r - R; if (p.vx > 0) p.vx = p.rag > 0 ? -p.vx * 0.5 : Math.min(p.vx * -0.15, 0); }
    }
    for (i = 0; i < q.b.length; i++) {
      var b = q.b[i]; if (!solid(b, st)) continue;
      boxAt(b, T, A);
      if (p.y >= A.y - 0.02 || p.y + H <= A.y - b.h) continue;
      var dx = p.x - A.x, dd = p.d - A.d;
      if (Math.abs(dx) >= b.hx + R || Math.abs(dd) >= b.hd + R) continue;
      if (A.y - p.y <= STEPUP && p.vy <= 2) { if (b.bo) continue; p.y = A.y; continue; }
      if (axis === 0) {
        if (Math.abs(dx) < b.hx && Math.abs(dd) >= b.hd - 0.02) continue; // contact de face : traité par l'axe d
        p.x = A.x + (dx < 0 ? -1 : 1) * (b.hx + R + 1e-4); if (p.vx * dx < 0) p.vx *= -0.2;
      } else {
        p.d = A.d + (dd < 0 ? -1 : 1) * (b.hd + R + 1e-4);
        if (p.vd * dd < 0) { if (b.dr !== undefined && p.vd > 0) p.door = b.dr; else p.vd *= p.rag > 0 ? -0.4 : -0.05; if (b.dr !== undefined) p.vd = 0; }
      }
    }
  }

  function hazards(c, p, T) {
    var q = c.bk[Math.floor(p.d / BK)]; if (!q) return;
    for (var i = 0; i < q.h.length; i++) {
      var h = q.h[i]; if (p.d < h.d0 - 0.6 || p.d > h.d1 + 0.6) continue;
      if (h.t === 'bp') {
        var bx = p.x - h.x, bd = p.d - h.d, l2 = bx * bx + bd * bd, rr = h.r + R;
        if (l2 < rr * rr && p.y < h.y + 1.15 && p.y > h.y - 0.6) {
          var l = Math.sqrt(l2) || 1; if (l2 < 1e-6) { bx = 1; }
          var nx = bx / l, nd = bd / l, vn = p.vx * nx + p.vd * nd;
          p.x = h.x + nx * rr; p.d = h.d + nd * rr;
          if (vn < 0) {
            p.bn = (p.bn + 1) | 0;
            if (vn < -11.5 && p.inv <= 0) knock(p, nx * 7, 6, Math.max(2, nd * 5), 0.6, 'plot');
            else { var out = Math.min(8.5, -vn * 0.5 + 5); p.vx += (out - vn) * nx; p.vd += (out - vn) * nd; if (p.gr) { p.vy = 3.6; p.gr = false; p.go = null; } p.wob = 0.28; p.bel = 0; }
          }
        }
        continue;
      }
      if (h.t === 'ring') {
        if (p.turbo <= 0.5 && Math.abs(p.d - h.d) < 0.45 && Math.abs(p.x - h.x) < h.r && p.y + 0.5 > h.y - h.r && p.y + 0.5 < h.y + h.r && p.rag <= 0) { p.vd = Math.min(20, Math.max(p.vd, 9) + 5); p.turbo = 0.8; p.rn = (p.rn + 1) | 0; }
        continue;
      }
      if (h.t === 'fan') {
        if (p.d > h.d0 && p.d < h.d1 && p.y > h.y0 && p.y < h.y1 && Math.abs(p.x) < 6 && fanOn(h, T)) p.wx = h.ax * (p.gr && p.bel > 0 ? 0.35 : 1);
        continue;
      }
      if (h.t === 'up') {
        if (p.d > h.d0 && p.d < h.d1 && p.y > h.y0 && p.y < h.y1 && Math.abs(p.x - h.x) < h.hw) { p.wy = 5.2; }
        continue;
      }
      if (p.inv > 0 || p.rag > 0) continue;
      if (h.t === 'hm') {
        var th = hammerAng(h, T), hx = h.x + h.L * Math.sin(th), hy = h.y - h.L * Math.cos(th);
        var dz = Math.max(0, Math.abs(p.d - h.d) - 0.55), cy = clamp(hy, p.y + 0.2, p.y + 0.75), ex = p.x - hx, ey = cy - hy;
        if (ex * ex + ey * ey + dz * dz < (R + h.r) * (R + h.r)) {
          var om = Math.cos(h.w * T + h.ph), sg = Math.abs(om) > 0.25 ? (om > 0 ? 1 : -1) : (ex > 0 ? 1 : -1);
          knock(p, sg * 10.5, 7.5, Math.max(p.vd * 0.4, 2), 1.0, 'marteau');
        }
      } else if (h.t === 'sw') {
        if (p.y > h.y + h.th || p.y + H < h.y - h.th) continue;
        for (var n = 0; n < h.n; n++) {
          var a = h.w * T + h.ph + n * TAU / h.n, sx = Math.sin(a), sd = Math.cos(a), rx = p.x - h.x, rd = p.d - h.d, t = rx * sx + rd * sd;
          if (t < 0 || t > h.L) continue;
          var qx = rx - t * sx, qd = rd - t * sd;
          if (qx * qx + qd * qd < (R + h.th) * (R + h.th)) { var g = h.w > 0 ? 1 : -1; knock(p, sd * g * 8.5 + sx * 2, 6, -sx * g * 8.5 + sd * 2, 0.85, 'barre'); break; }
        }
      } else if (h.t === 'pi') {
        var e = pistonExt(h, T), px = h.x - h.side * h.len * e;
        if (e > 0.05 && Math.abs(p.x - px) < h.hx + R && Math.abs(p.d - h.d) < h.hd + R && p.y < h.y + h.hy && p.y + H > h.y - h.hy) knock(p, -h.side * 10, 6.5, 2.5, 0.95, 'gant');
      } else if (h.t === 'bl') {
        var hit = 0, kx = 0, lim = (R + h.r) * (R + h.r);
        balls(c, h, T, function (x, y, d) {
          if (hit) return;
          var ax = p.x - x, ad = p.d - d, ay = clamp(y, p.y + 0.2, p.y + 0.75) - y;
          if (ax * ax + ad * ad + ay * ay < lim) { hit = 1; kx = ax; }
        });
        if (hit) knock(p, (kx >= 0 ? 1 : -1) * 3.6, 7, 12, 1.05, 'boulet');
      }
    }
  }

  // un pas de simulation ; ix = latéral (−1..1), fw = vers l'avant (−1..1)
  function step(c, p, ix, fw, T, st, dt) {
    dt = dt || DT;
    if (p.dead > 0) {
      p.dead -= dt; p.vy = Math.max(-9, p.vy - G * dt); p.y += p.vy * dt; p.x += p.vx * dt * 0.4; p.d += p.vd * dt * 0.4;
      if (p.dead <= 0) respawn(c, p);
      return;
    }
    // porté par ce qui bouge
    if (p.gr && p.go) {
      if (p.gk === 'b' && p.go.mv) { boxAt(p.go, T, A); var ax = A.x, ay = A.y, ad = A.d; boxAt(p.go, T + dt, A); p.x += A.x - ax; p.y += A.y - ay; p.d += A.d - ad; }
      else if (p.gk === 'c' && p.go.w) { var an = p.go.w * dt, cs = Math.cos(an), sn = Math.sin(an), rx = p.x - p.go.x, rd = p.d - p.go.d; p.x = p.go.x + rx * cs + rd * sn; p.d = p.go.d - rx * sn + rd * cs; p.yaw += an; }
    }
    var il = Math.sqrt(ix * ix + fw * fw); if (il > 1) { ix /= il; fw /= il; il = 1; }
    var rag = p.rag > 0, spd = RUN * (1 + p.aid), gs = p.gr ? p.gs : '', m = p.gr ? p.gm : 0;
    var wl = p.wx || 0; p.wx = 0; p.wy = 0; // vent du pas précédent : il décale aussi ceux qui courent
    if (p.dcd > 0) p.dcd -= dt;
    if (p.turbo > 0) p.turbo -= dt;
    if (p.wob > 0) p.wob -= dt;
    if (p.roll > 0) p.roll -= dt;
    // plongeon
    if (p.dq) {
      p.dq = false;
      if (!rag && p.dcd <= 0 && p.bel <= 0) {
        var ux = ix, ud = fw; if (il < 0.2) { ux = Math.sin(p.yaw); ud = Math.cos(p.yaw); } else { ux /= il; ud /= il; }
        var cur = Math.max(0, p.vx * ux + p.vd * ud), ns = Math.max(cur + 0.8, 10.4);
        p.vx = ux * ns; p.vd = ud * ns; p.vy = p.gr || p.co > 0 ? 4.4 : Math.max(p.vy, 2.4);
        p.yaw = Math.atan2(ux, ud); p.gr = false; p.go = null; p.co = 0; p.bel = 0.01; p.bg = 0; p.dcd = 1.15; p.dn = (p.dn + 1) | 0; p.hs = null; gs = '';
      }
    }
    var bel = p.bel > 0;
    if (bel) p.bel += dt;
    // vitesse horizontale
    var tx, td, acc, dx, dd, dl, mx;
    if (!p.gr) {
      acc = rag ? 0 : bel ? 7 : p.wob > 0 ? 8 : 21;
      if (acc && il > 0.05) {
        tx = ix * spd; td = fw * spd;
        if (fw > 0 && p.vd > td) td = Math.max(td, p.vd - 5 * dt); // on garde (presque) son élan
        dx = tx - p.vx; dd = td - p.vd; dl = Math.sqrt(dx * dx + dd * dd); mx = acc * dt; if (dl > mx) { dx *= mx / dl; dd *= mx / dl; }
        p.vx += dx; p.vd += dd;
      } else if (acc && !bel) { var dr = Math.exp(-1.2 * dt); p.vx *= dr; p.vd *= dr; }
    } else if (gs === 'g') { // toboggan : assis, ça file tout seul
      var cx = p.gmx || 0;
      p.vd += (-m * G * 0.95 / (1 + m * m) + fw * 4) * dt; p.vd -= p.vd * (p.turbo > 0 ? 0.3 : 0.52) * dt;
      if (p.vd < 5) p.vd += 14 * dt;
      p.vx += ix * 27 * dt; p.vx -= p.vx * 3.1 * dt;
      p.x += cx * p.vd * dt * 0.9;
      p.bel = 0; p.slide += p.vd * dt;
    } else if (rag || bel) {
      var fr = gs === 's' ? 1.5 : gs === 'p' ? 14 : rag ? 8.5 : 6.5;
      p.vd += -m * G * (gs === 's' ? 0.75 : 0.7) * dt; if (gs === 's' && p.vd > 13) p.vd = 13;
      var sp = Math.sqrt(p.vx * p.vx + p.vd * p.vd), ns2 = Math.max(0, sp - fr * dt); if (sp > 1e-6) { p.vx *= ns2 / sp; p.vd *= ns2 / sp; }
      if (bel) { p.vx += ix * 9 * dt; p.bg += dt; p.slide += sp * dt; if (p.bg > 0.32 && (ns2 < 7.4 || p.bg > 0.95)) { p.bel = 0; } }
    } else {
      var boost = fw > 0 ? 1 - clamp(m, -0.5, 0) * 0.85 : 1, k2 = p.wob > 0 ? 0.35 : 1;
      tx = ix * spd + wl * 0.21; td = fw * spd * boost;
      if (gs === 'p') { tx *= 0.55; td *= 0.55; }
      if (gs === 's') { p.vd += -m * G * 0.42 * dt; acc = 12; if (p.vd > 11.5) p.vd -= (p.vd - 11.5) * 2 * dt; if (il < 0.05) acc = 1.5; else if (fw > 0 && p.vd > td) td = p.vd; }
      else { acc = 52; if (p.vd * p.vd + p.vx * p.vx > (spd * boost + 0.6) * (spd * boost + 0.6)) acc = 19; }
      acc *= k2; dx = tx - p.vx; dd = td - p.vd; dl = Math.sqrt(dx * dx + dd * dd); mx = acc * dt; if (dl > mx) { dx *= mx / dl; dd *= mx / dl; }
      p.vx += dx; p.vd += dd;
      if (gs === 's') p.slide += p.vd * dt;
    }
    if (p.gr && gs === 't' && p.go && p.go.cv) p.d += cvAt(p.go.cv, T) * dt;
    // orientation
    if (!rag && !bel) {
      var ty = gs === 'g' ? Math.atan2(p.vx * 0.4 + (p.gmx || 0) * p.vd, Math.max(1, p.vd)) : il > 0.15 ? Math.atan2(ix, fw) : p.yaw;
      p.yaw = wrapA(p.yaw + clamp(wrapA(ty - p.yaw), -13 * dt, 13 * dt));
    }
    // saut
    if (p.jb > 0) p.jb -= dt;
    p.co = p.gr ? 0.11 : p.co - dt;
    if (p.jb > 0 && p.co > 0 && !rag && (!bel || p.bg > 0.2)) {
      p.vy = JUMP + (p.gr ? Math.max(-3, Math.min(0, m * p.vd * 0.35)) : 0); p.gr = false; p.go = null; p.co = 0; p.jb = 0; p.bel = 0; p.jn = (p.jn + 1) | 0;
    }
    // vertical et déplacement
    var wasGr = p.gr, prevY = p.y, ox = p.x;
    hazards(c, p, T);
    if (p.wx) p.vx += p.wx * dt;
    if (!p.gr) {
      p.vy -= G * dt;
      if (p.wy) p.vy += (p.wy + 2 - p.vy) * Math.min(1, 9 * dt) + G * dt * 0.8;
      if (p.vy < -26) p.vy = -26;
      p.air += dt;
    }
    wasGr = wasGr && p.gr;
    p.x += p.vx * dt; walls(c, p, ox, T, st, 0);
    p.d += p.vd * dt; walls(c, p, ox, T, st, 1);
    var gy;
    if (wasGr) {
      ground(c, p.x, p.d, p.y + STEPUP + Math.max(0, m) * 0.5, T + dt, st);
      gy = GR.y;
      if (gy > p.y - 0.34 - Math.abs(m) * Math.abs(p.vd) * dt * 2 - (p.go && p.go.mv ? 0.2 : 0)) landOn(p, gy, 0);
      else { p.gr = false; p.go = null; p.vy = Math.min(2.5, m * p.vd); p.air = 0; } // on quitte le bord en gardant la pente
    } else {
      p.y += p.vy * dt;
      ground(c, p.x, p.d, Math.max(prevY, p.y) + 0.3, T + dt, st);
      gy = GR.y;
      if (p.y <= gy && p.vy <= GR.m * p.vd + 1.5) landOn(p, gy, p.vy);
    }
    // piscine d'arrivée : on ne sort plus
    if (c.fin && p.d >= c.fin.d) p.atFin = true;
    if (p.atFin) { var pl = c.pool, ex = p.x - pl.x, ed = p.d - pl.d, el = Math.sqrt(ex * ex + ed * ed); if (p.y < pl.y + 1.5 && el > pl.r - 0.6) { p.x = pl.x + ex / el * (pl.r - 0.6); p.d = pl.d + ed / el * (pl.r - 0.6); } }
    if (p.rag > 0) p.rag -= dt;
    if (p.inv > 0) p.inv -= dt;
    // points de contrôle
    if (p.gr) for (var k = p.cp + 1; k < c.cps.length; k++) { var cp = c.cps[k]; if (p.d >= cp.d - 1.7 && p.y < cp.y + 1.5) { p.cp = k; p.fc = 0; } else break; }
    // dans le vide
    if (!p.atFin && p.y < killY(c, p.d)) { p.dead = DEAD; p.falls++; p.gam++; p.gr = false; p.go = null; p.rag = 0; p.bel = 0; }
    else if (p.atFin && p.y < c.pool.y - 3) { p.y = c.pool.y; p.vy = 0; p.gr = true; }
  }
  function landOn(p, gy, vy) {
    var o = GR.o;
    if (o && o.bo && (vy < -1 || p.vy <= 0)) {
      p.y = gy; p.vy = o.bo * (p.rag > 0 ? 0.75 : 1); p.gr = false; p.go = null; p.co = 0; p.bn = (p.bn + 1) | 0; p.bel = 0; p.air = 0;
      return;
    }
    if (p.rag > 0 && vy < -4) { p.y = gy + 0.01; p.vy = -vy * 0.42; p.gr = false; p.go = null; return; } // rebond de poupée molle
    if (vy < -13 && GR.s === 'n' && p.rag <= 0 && p.bel <= 0) p.roll = 0.45; // grosse chute : roulade
    p.y = gy; p.vy = 0; p.gr = true; p.gs = GR.s; p.gm = GR.m; p.gmx = GR.mx; p.go = o; p.gk = GR.kind; p.air = 0;
  }
  function jump(p) { p.jb = 0.14; }
  function dive(p) { p.dq = true; }

  /* =============================== partie =============================== */
  function create(players, opts) {
    opts = opts || {};
    var R0 = opts.rnd || Math.random;
    var n = opts.manches === '1' ? 1 : opts.manches === '5' ? 5 : 3, list = [];
    var pool = CIRC_IDS.slice();
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(R0() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    for (i = 0; i < n; i++) list.push(CIRCUITS[opts.circuit] ? opts.circuit : pool[i % pool.length]);
    var st = { T: 0, pids: [], P: {}, pl: {}, gone: {}, off: {}, pts: {}, wins: {}, tot: {}, round: 0, n: n, list: list, rnd: R0, ph: 'cd', t: 0, acc: 0, ev: [], evn: 0, done: false, reported: false, res: null,
      piment: opts.piment === 'doux' ? 0 : opts.piment === 'fort' ? 2 : 1, cacheT: -1 };
    players.forEach(function (p, i2) { st.pids.push(p.pid); st.pts[p.pid] = 0; st.wins[p.pid] = 0; st.tot[p.pid] = { gam: 0, slide: 0, bn: 0, dn: 0, vic: 0 }; st.pl[p.pid] = i2; });
    startRound(st);
    return st;
  }
  function active(st) { return st.pids.filter(function (p) { return !st.gone[p]; }); }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); if (st.ev.length > 10) st.ev.shift(); }
  function startRound(st) {
    st.seed = 1 + Math.floor(st.rnd() * 2147483000);
    st.cid = st.list[st.round]; st.c = build(st.cid, st.seed, st.piment);
    st.ph = 'cd'; st.t = 0; st.run = 0; st.left = null; st.fin = []; st.res = null; st.P = {};
    st.ti = []; st.tt = []; st.dr = []; st.real = [];
    for (var i = 0; i < st.c.nT; i++) { st.ti.push(0); st.tt.push(0); }
    st.c.rows.forEach(function (row) { // 1 ou 2 vraies portes sur 4, jamais zéro
      var good = {}, k = st.piment === 2 ? 1 : st.piment === 0 ? 3 : 2; while (k-- > 0) good[Math.floor(st.rnd() * row.n)] = 1;
      for (var q = 0; q < row.n; q++) { st.dr.push(0); st.real.push(!!good[q]); }
    });
    // on change de ligne de départ à chaque manche
    active(st).forEach(function (pid, i2) { var p = newPlayer(st.c, (i2 + st.round * 3) % 8); p.pid = pid; p.ix = 0; p.iz = 0; p.js = 0; p.ps = 0; p.ack = 0; p.finT = 0; p.fin = 0; st.P[pid] = p; });
    event(st, ['new']);
  }
  function progress(st, p) { return p.fin ? 1e6 - p.fin : p.d - (p.dead > 0 ? 3 : 0); }
  function order(st) { return active(st).filter(function (x) { return st.P[x]; }).sort(function (a, b) { return progress(st, st.P[b]) - progress(st, st.P[a]) || st.pl[a] - st.pl[b]; }); }

  function phys(st) {
    var c = st.c, ids = active(st), i, j, ord = order(st), lead = ord.length ? st.P[ord[0]].d : 0;
    for (i = 0; i < st.ti.length; i++) if (st.ti[i]) { st.tt[i] -= DT; if (st.tt[i] <= 0) { if (st.ti[i] === 1) { st.ti[i] = 2; st.tt[i] = 2.4; } else st.ti[i] = 0; } }
    ids.forEach(function (pid) {
      var p = st.P[pid]; if (!p) return;
      p.aid = p.fin ? 0 : clamp((lead - p.d - 9) / 45, 0, 1) * 0.1;
      var h0 = p.help | 0, g0 = p.gam, f0 = p.falls, b0 = p.bn, cp0 = p.cp;
      step(c, p, p.ix, p.iz, st.T, st);
      if (p.door >= 0) {
        var k = p.door; p.door = -1;
        if (st.dr[k] !== 1) {
          if (st.real[k]) { st.dr[k] = 1; p.vd = Math.max(p.vd, p.bel > 0 ? 9 : 4); event(st, ['porte', k, pid, 1]); }
          else { var was = st.dr[k]; st.dr[k] = 2; if (p.inv <= 0 || !was) { knock(p, (st.rnd() - 0.5) * 3, 5, -5.5, 0.6, 'porte'); event(st, ['porte', k, pid, 0]); } }
        }
      }
      if (p.gr && p.gk === 'b' && p.go && p.go.ti !== undefined && st.ti[p.go.ti] === 0) { st.ti[p.go.ti] = 1; st.tt[p.go.ti] = st.piment === 2 ? 0.4 : 0.55; }
      if (p.falls > f0) event(st, ['vide', pid]);
      else if (p.gam > g0) event(st, ['gam', pid, p.hitBy, p.gam]);
      if ((p.help | 0) > h0) event(st, ['bulle', pid]);
      if (p.bn > b0) st.tot[pid].bn++;
      if (p.cp > cp0) p.cpT = st.run;
      if (p.atFin && !p.fin) { st.fin.push(pid); p.fin = st.fin.length; p.finT = st.run; event(st, ['fin', pid, p.fin]); }
    });
    // contacts entre joueurs : bousculade douce, plongeon = gamelle
    for (i = 0; i < ids.length; i++) for (j = i + 1; j < ids.length; j++) {
      var a = st.P[ids[i]], b = st.P[ids[j]]; if (!a || !b || a.dead > 0 || b.dead > 0) continue;
      var dx = b.x - a.x, dd = b.d - a.d, l2 = dx * dx + dd * dd; if (l2 > 1.4 || Math.abs(a.y - b.y) > 0.9) continue;
      var l = Math.sqrt(l2) || 0.01; if (l < 0.02) { dx = 0.01; l = 0.01; }
      tackle(st, a, b, dx / l, dd / l, l); tackle(st, b, a, -dx / l, -dd / l, l);
      if (l < 0.66) { var pu = (0.66 - l) / 2; a.x -= dx / l * pu; a.d -= dd / l * pu; b.x += dx / l * pu; b.d += dd / l * pu; }
    }
  }
  function tackle(st, a, b, nx, nd, l) {
    if (a.bel <= 0 || a.fin || b.fin || l > 1.15 || b.inv > 0 || b.rag > 0) return;
    if (a.vx * nx + a.vd * nd < 4) return;
    knock(b, nx * 8 + a.vx * 0.3, 5.5, nd * 7 + a.vd * 0.3, 0.7, 'plongeon');
    st.tot[a.pid].vic++; event(st, ['gam', b.pid, 'plongeon', b.gam, a.pid]);
  }
  function endRound(st) {
    var ord = order(st), rows = [];
    ord.forEach(function (pid, i) {
      var p = st.P[pid], g = PTS[i] || 1, t = st.tot[pid];
      st.pts[pid] += g; if (i === 0) st.wins[pid]++;
      t.gam += p.gam; t.slide += p.slide; t.dn += p.dn;
      rows.push([pid, g, st.pts[pid], p.fin ? r2(p.finT) : 0, p.gam]);
    });
    st.res = rows; st.ph = 'res'; st.t = 0;
  }
  // petits titres de fin (jamais méchants) : [pid, titre, valeur]
  function awards(st) {
    var ids = active(st), out = [], used = {};
    [['gam', 'Pro de la gamelle', 'gamelles'], ['vic', 'Boulet humain', 'plaquages'], ['slide', 'Fesses en feu', 'm glissés'], ['bn', 'Balle rebondissante', 'rebonds'], ['dn', 'Champion de plongeon', 'plongeons']].forEach(function (d) {
      var best = null; ids.forEach(function (p) { if (!used[p] && st.tot[p][d[0]] > 0 && (!best || st.tot[p][d[0]] > st.tot[best][d[0]])) best = p; });
      if (best) { used[best] = 1; out.push([best, d[1], Math.round(st.tot[best][d[0]]) + ' ' + d[2]]); }
    });
    return out;
  }
  function ranks(st) {
    var ids = active(st), out = {};
    ids.forEach(function (p) { out[p] = ids.filter(function (q) { return st.pts[q] > st.pts[p]; }).length; });
    return out;
  }

  function tick(st, dt) {
    if (st.done) { if (!st.reported) { st.t += dt; if (st.t >= 3.5) { st.reported = true; return { ranks: ranks(st) }; } } return null; }
    st.acc += dt;
    var g = 0;
    while (st.acc >= DT - 1e-9 && g++ < 30) {
      st.acc -= DT; st.T += DT; st.t += DT;
      var ids = active(st);
      if (st.ph === 'cd') { if (st.t >= CD) { st.ph = 'run'; st.t = 0; } }
      else if (st.ph === 'run') {
        st.run += DT; phys(st);
        if (st.left === null && st.fin.length) st.left = AFTER;
        if (st.left !== null) st.left -= DT;
        var all = ids.every(function (p) { return st.P[p] && st.P[p].fin; });
        if (all) st.left = Math.min(st.left === null ? 1.6 : st.left, 1.6);
        if (st.run >= LIMIT || (st.left !== null && st.left <= 0) || !ids.length) endRound(st);
      } else if (st.ph === 'res') {
        if (st.t >= (st.round + 1 >= st.n ? 3 : BOARD)) {
          if (st.round + 1 >= st.n || !ids.length) { st.ph = 'end'; st.t = 0; st.done = true; st.aw = awards(st); break; }
          st.round++; startRound(st);
        }
      }
    }
    return null;
  }
  function input(st, pid, m) {
    var p = st.P[pid]; if (!p || st.gone[pid] || !m || typeof m !== 'object' || m.t !== 'i') return;
    if (m.r !== undefined && m.r !== st.round) return; // message d'une manche précédente
    var x = +m.x, z = +m.z; if (!isFinite(x)) x = 0; if (!isFinite(z)) z = 0;
    var l = Math.sqrt(x * x + z * z); if (l > 1) { x /= l; z /= l; }
    p.ix = x; p.iz = z;
    if (typeof m.s === 'number' && isFinite(m.s)) p.ack = m.s | 0;
    var j = m.j | 0, q = m.p | 0;
    if (j !== p.js) { p.js = j; if (st.ph === 'run') jump(p); }
    if (q !== p.ps) { p.ps = q; if (st.ph === 'run') dive(p); }
  }
  function leave(st, pid) { if (st.P[pid] || st.pids.indexOf(pid) >= 0) st.gone[pid] = true; st.cacheT = -1; }
  function conn(st, pid, on) { st.off[pid] = !on; var p = st.P[pid]; if (p && !on) { p.ix = 0; p.iz = 0; } }

  function flags(p) { return (p.gr ? 1 : 0) | (p.rag > 0 ? 2 : 0) | (p.bel > 0 ? 4 : 0) | (p.dead > 0 ? 8 : 0) | (p.fin ? 16 : 0) | (p.gr && p.gs === 'g' ? 32 : 0) | (p.inv > 0 && p.rag <= 0 ? 64 : 0) | (p.turbo > 0 ? 128 : 0) | (p.roll > 0 ? 256 : 0); }
  function snapshot(st, pid) {
    if (st.cacheT !== st.T || st.cacheP !== st.ph) { // partie commune, calculée une fois par tour de boucle
      st.cacheT = st.T; st.cacheP = st.ph;
      var P = [], ord = order(st);
      active(st).forEach(function (id) { var p = st.P[id]; if (p) P.push([id, r2(p.x), r2(p.y), r2(p.d), r2(p.yaw), flags(p), ord.indexOf(id) + 1, p.gam, p.fin, st.pts[id]]); });
      var ti = []; for (var i = 0; i < st.ti.length; i++) if (st.ti[i]) ti.push(i, st.ti[i]);
      st.common = { P: P, ti: ti, dr: st.dr.join('') };
    }
    var s = { T: r3(st.T), ph: st.ph, r: st.round, n: st.n, c: st.cid, seed: st.seed, pi: st.piment, cd: st.ph === 'cd' ? r2(Math.max(0, CD - st.t)) : 0, run: Math.floor(st.run),
      left: st.ph !== 'run' ? null : st.left !== null ? Math.max(0, Math.ceil(st.left)) : st.run > LIMIT - 20 ? Math.ceil(LIMIT - st.run) : null,
      P: st.common.P, ti: st.common.ti, dr: st.common.dr, ev: st.ev };
    if (st.res && (st.ph === 'res' || st.ph === 'end')) s.res = st.res;
    if (st.aw) s.aw = st.aw;
    var me = st.P[pid];
    if (me && !st.gone[pid]) s.me = { a: me.ack, js: me.js, ps: me.ps, x: r3(me.x), y: r3(me.y), d: r3(me.d), vx: r2(me.vx), vy: r2(me.vy), vd: r2(me.vd), yaw: r2(me.yaw), g: me.gr ? 1 : 0, rag: r2(Math.max(0, me.rag)), bel: r2(me.bel), bg: r2(me.bg),
      dc: r2(Math.max(0, me.dcd)), inv: r2(Math.max(0, me.inv)), dd: r2(Math.max(0, me.dead)), tu: r2(Math.max(0, me.turbo)), wo: r2(Math.max(0, me.wob)), cp: me.cp, rs: me.rs, hk: me.hk, aid: r3(me.aid), fin: me.fin, ft: r2(me.finT), sl: me.slot };
    return s;
  }
  // état physique reconstruit depuis un snapshot (client et robots)
  function hydrate(c, me, T, st, p) {
    p = p || newPlayer(c, me.sl);
    p.slot = me.sl; p.x = me.x; p.y = me.y; p.d = me.d; p.vx = me.vx; p.vy = me.vy; p.vd = me.vd; p.yaw = me.yaw; p.gr = !!me.g; p.rag = me.rag; p.bel = me.bel; p.bg = me.bg; p.dcd = me.dc; p.inv = me.inv; p.dead = me.dd; p.turbo = me.tu; p.wob = me.wo; p.cp = me.cp; p.aid = me.aid;
    p.atFin = !!me.fin; p.door = -1; p.go = null;
    if (p.gr) { ground(c, p.x, p.d, p.y + 0.3, T, st); if (GR.o && GR.y > p.y - 0.4) { p.go = GR.o; p.gk = GR.kind; p.gs = GR.s; p.gm = GR.m; p.gmx = GR.mx; } }
    return p;
  }
  function world(s) { // état des dalles et portes d'un snapshot
    var st = { ti: [], dr: [] }, i;
    for (i = 0; i < s.ti.length; i += 2) st.ti[s.ti[i]] = s.ti[i + 1];
    for (i = 0; i < s.dr.length; i++) st.dr.push(+s.dr[i]);
    return st;
  }

  /* =============================== robots =============================== */
  function LV(l, a, b, c) { return l === 'facile' ? a : l === 'fort' ? c : b; }
  // point visé à `ahead` mètres devant, en suivant l'embranchement choisi
  function aimAt(c, d, ahead, br, T, out) {
    var a = null, b = null, W = c.wps;
    for (var i = 0; i < W.length; i++) {
      var w = W[i]; if (w.br && w.br !== br(w.f)) continue;
      if (w.d > d + ahead) { b = w; break; }
      a = w;
    }
    function gx(w) { if (w.b !== undefined) { boxAt(c.boxes[w.b], T, A); return A.x; } return w.x; }
    if (!b) { out.x = 0; out.d = d + 5; return out; }
    if (!a || a.d < d - 6) { out.x = gx(b); out.d = b.d; return out; }
    var k = clamp((d + ahead - a.d) / (b.d - a.d), 0, 1); out.x = gx(a) + (gx(b) - gx(a)) * k; out.d = d + ahead; return out;
  }
  var AIM = { x: 0, d: 0 }, CAND = [[0, 0, 0], [0, 1, 0], [-0.7, 0, 0], [0.7, 0, 0], [-0.5, 1, 0], [0.5, 1, 0], [9, 0, 0], [0, 0, 1], [-1.3, 0, 0], [1.3, 0, 0]], SIM = null;
  function bot(s, pid, lv) {
    if (!s || !s.me || s.ph !== 'run') return null;
    var me = s.me, h = hash(pid), every = LV(lv, 7, 4, 3), tk = Math.floor(s.T * 20 + 0.5) + h;
    if (me.fin) return Math.random() < 0.02 ? msg(s, Math.random() - 0.5, Math.random() - 0.5, true, false) : null;
    if (tk % every || me.dd > 0 || me.rag > 0) return null;
    var c = build(s.c, s.seed, s.pi), st = world(s);
    var mood = (tk / every | 0) % 9;
    if (lv === 'facile' && Math.random() < 0.1) return msg(s, (Math.random() - 0.5) * 1.4, Math.random() * 0.8, Math.random() < 0.12, false);
    var br = function (f) { var u = hash(pid + ':' + s.r + ':' + f) % 100; return u < LV(lv, 25, 35, 55) ? 2 : 1; };
    // portes : la plus proche déjà ouverte, sinon une porte encore inconnue
    var row = null; c.rows.forEach(function (r) { if (me.d > r.d - 7 && me.d < r.d - 0.1) row = r; });
    if (row) {
      var best = -1, bs = 1e9;
      for (var q = 0; q < row.n; q++) {
        var b = doorBox(c, row.i0 + q), v = st.dr[row.i0 + q];
        if (v === 2) continue;
        var sc = Math.abs(b.x - me.x) + (v === 1 ? -4 : 0) + (hash(pid + s.r + row.i0 + ':' + q) % 40) / 10; if (sc < bs) { bs = sc; best = q; }
      }
      if (best >= 0) { var t = doorBox(c, row.i0 + best), ex = t.x - me.x, near = row.d - me.d; return msg(s, clamp(ex * 1.1, -1, 1), Math.abs(ex) > 0.9 && near < 2 ? 0.1 : 1, false, lv !== 'facile' && Math.abs(ex) < 0.3 && near < 3 && near > 2 && Math.random() < 0.3); }
    }
    var ahead = clamp(2.6 + me.vd * 0.28, 3, 7);
    aimAt(c, me.d, ahead, br, s.T, AIM);
    var ax = AIM.x - me.x + (lv === 'facile' ? (mood - 4) * 0.12 : lv === 'fort' ? 0 : (mood - 4) * 0.05), ad = AIM.d - me.d, base = Math.atan2(ax, ad);
    var nc = LV(lv, 6, 9, 10), hor = LV(lv, 16, 24, 28), bestS = -1e9, bi = 0, blind = Math.random() < LV(lv, 0.3, 0.06, 0);
    for (var i = 0; i < nc; i++) {
      var C = CAND[i]; if (C[2] && (lv === 'facile' || me.dc > 0 || blind)) continue;
      if (blind && i > 1) break;
      SIM = hydrate(c, me, s.T, st, SIM); SIM.falls = 0; SIM.hk = 0; SIM.rn = 0; SIM.jb = 0; SIM.dq = false; SIM.air = 0;
      var an = base + C[0], ix = C[0] === 9 ? 0 : Math.sin(an), fw = C[0] === 9 ? 0 : Math.cos(an), score = 0, Ts = s.T + 0.03, bad = 0;
      if (C[1]) jump(SIM); if (C[2]) dive(SIM);
      for (var k = 0; k < hor && !bad; k++) { step(c, SIM, ix, fw, Ts, st, 1 / 30); Ts += 1 / 30; if (SIM.hk) { bad = 9 - k * 0.1; if (SIM.hitBy === 'boulet') bad *= 0.5; } if (SIM.falls) bad = 16 - k * 0.15; }
      if (!bad && !SIM.gr && !SIM.atFin && !overUp(c, SIM)) { ground(c, SIM.x + SIM.vx * 0.15, SIM.d + SIM.vd * 0.15, SIM.y + 0.2, Ts, st); if (GR.y < SIM.y - 9) bad = 7; }
      aimAt(c, SIM.d, 0.01, br, Ts, AIM);
      score = (SIM.d - me.d) - bad * (blind ? 0.2 : 1) - Math.abs(SIM.x - AIM.x) * 0.55 + SIM.rn * 1.5 - (C[1] ? 0.35 : 0) - (C[2] ? LV(lv, 3, 1.3, 0.7) : 0) - Math.abs(C[0] === 9 ? 0 : C[0]) * 0.1;
      if (score > bestS) { bestS = score; bi = i; }
    }
    var W2 = CAND[bi], an2 = base + W2[0], sp = LV(lv, 0.92, 1, 1);
    if (W2[0] === 9) return msg(s, 0, 0, false, false);
    return msg(s, Math.sin(an2) * sp, Math.cos(an2) * sp, !!W2[1], !!W2[2]);
  }
  function overUp(c, p) { return c.hz.some(function (h) { return h.t === 'up' && p.d > h.d0 && p.d < h.d1 && p.y > h.y0; }); }
  function doorBox(c, k) { if (!c.dbox) { c.dbox = []; c.boxes.forEach(function (b) { if (b.dr !== undefined) c.dbox[b.dr] = b; }); } return c.dbox[k]; }
  function msg(s, x, z, j, p) { return { t: 'i', r: s.r, x: r2(x), z: r2(z), j: (s.me.js + (j ? 1 : 0)) | 0, p: (s.me.ps + (p ? 1 : 0)) | 0 }; }

  global.ChuteCore = {
    DT: DT, G: G, R: R, H: H, RUN: RUN, CD: CD, LIMIT: LIMIT, AFTER: AFTER, BOARD: BOARD, PTS: PTS, CIRCUITS: CIRCUITS, CIRC_IDS: CIRC_IDS,
    rng: rng, build: build, strAt: strAt, boxAt: boxAt, ground: ground, balls: balls, pistonExt: pistonExt, pistonWarn: pistonWarn, fanOn: fanOn, hammerAng: hammerAng, cvAt: cvAt, killY: killY, solid: solid,
    newPlayer: newPlayer, place: place, step: step, jump: jump, dive: dive, knock: knock, hydrate: hydrate, world: world,
    create: create, tick: tick, input: input, leave: leave, conn: conn, snapshot: snapshot, bot: bot, order: order, ranks: ranks, awards: awards, endRound: endRound, startRound: startRound
  };
})(typeof window !== 'undefined' ? window : globalThis);
