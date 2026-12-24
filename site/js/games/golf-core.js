/* Golf de l'Impossible — cœur pur : trous, physique de balle, tours simultanés, robots (utilisable dans Node).
 * Axes : x vers la droite, z vers le bas de l'écran (on joue vers −z), y vers le haut. b.y = bas de la balle.
 * Tout objet mobile est une fonction du temps T de l'hôte : même T = même monde chez tout le monde.
 */
(function (global) {
  'use strict';
  var DT = 1 / 120, BR = 0.2, WR = 0.13, G = 18, GS = 9, CUP = 0.42, VMAX = 24, MAXC = 8, TIME = 60, VUE = 3.6, CARTE = 5.5, FIN = 5, RATE = 9;
  var MU = { g: 3.2, ice: 0.45, sand: 11, wood: 2.6, belt: 13, boost: 0 };

  /* ================================ petits outils ================================ */
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function R(x0, z0, x1, z1, o) { return F([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], o); }
  function D(x, z, r, n, o) { var p = []; for (var i = 0; i < n; i++) { var a = (i + 0.5) / n * Math.PI * 2; p.push([x + Math.sin(a) * r, z - Math.cos(a) * r]); } return F(p, o); }
  // yz: [zA, yA, zB, yB] = plan incliné suivant z
  function F(p, o) {
    o = o || {};
    var f = { p: p, k: o.k || 'g', y: o.y || 0, gz: 0, zr: 0, bx: o.bx || 0, bz: o.bz || 0, mv: o.mv || null, c: o.c };
    if (o.yz) { f.gz = (o.yz[3] - o.yz[1]) / (o.yz[2] - o.yz[0]); f.zr = o.yz[0]; f.y = o.yz[1]; }
    return f;
  }

  /* ================================ les 18 trous ================================ */
  // op : zones sans rebord · wl : murets · bo : bosses · ob : objets
  var TROUS = {
    radis: { n: 'Premiers radis', par: 2, cup: { x: 0, z: -13.2 }, fl: [R(-3, -15, 3, 2)], bo: [{ x: -1.2, z: -4.5, r: 2, h: 0.55 }, { x: 1.3, z: -7.8, r: 2, h: 0.6 }],
      ob: [{ t: 'champi', x: 0, z: -11, r: 0.55 }] },
    moulin: { n: 'Le moulin à poivre', par: 2, cup: { x: 0, z: -13.5 }, fl: [R(-3, -15.5, 3, 2)], wl: [[-3, -7.5, -0.8, -7.5], [0.8, -7.5, 1.9, -7.5]],
      ob: [{ t: 'moulin', x: 0, z: -7.5, H: 2.4, w: 0.95, n: 4 }, { t: 'roc', x: 2.35, z: -9.6, r: 0.5 }, { t: 'champi', x: -2, z: -11, r: 0.5 }] },
    taupes: { n: 'Taupes express', par: 2, cup: { x: 0, z: -13 }, fl: [R(-3, -14.5, 3, 2)], wl: [[-3, -7.5, 3, -7.5]],
      ob: [{ t: 'taupe', x: -2, z: -6.2, r: 0.55, ex: [2.2, -8.6], v: [-2, -3.6], d: 0.9 }, { t: 'taupe', x: 0, z: -6.2, r: 0.42, ex: [0, -8.6], v: [0, -5.9], d: 0.8 }, { t: 'taupe', x: 2, z: -6.2, r: 0.55, ex: [-2.2, -8.6], v: [2, -3.6], d: 0.9 }, { t: 'champi', x: 0, z: -3.4, r: 0.6 }] },
    mare: { n: 'Le saut de la mare', par: 3, cup: { x: 1.4, z: -15.4 }, fl: [R(-2.5, -4, 2.5, 2), R(-1.5, -7, 1.5, -4, { yz: [-4, 0, -7, 1.2], k: 'wood' }), R(-3, -17, 3, -11), R(-4.7, -1, -2.5, 1), R(-4.7, -13, -3.4, -1, { k: 'wood' }), R(-4.7, -14.4, -3, -13)],
      op: [[-1.7, -11.3, 1.7, -6.8]], ob: [{ t: 'roc', x: -0.6, z: -14, r: 0.55 }] },
    limace: { n: 'La limace en vadrouille', par: 3, cup: { x: 0, z: -11.6, ax: 2.7, T: 8 }, fl: [R(-1.5, -6, 1.5, 2), D(0, -10.4, 5, 8)], ob: [{ t: 'champi', x: 0, z: -8.6, r: 0.6 }] },
    citrouille: { n: 'La grosse citrouille', par: 3, cup: { x: 0, z: -10 }, fl: [R(-1.5, -5, 1.5, 2), R(-4.5, -15, 4.5, -5)], bo: [{ x: 0, z: -10, r: 3.6, h: 1.25 }],
      ob: [{ t: 'champi', x: -3.3, z: -13.8, r: 0.55 }, { t: 'champi', x: 3.3, z: -13.8, r: 0.55 }] },

    abordage: { n: 'À l’abordage', par: 2, cup: { x: 1.2, z: -15.6 }, fl: [R(-3, -5.5, 3, 2), D(0, -14, 3.7, 8), R(3, -4, 5, -2.4, { k: 'wood' }), R(3.7, -14.2, 5, -4, { k: 'wood' }), R(2.6, -14.2, 3.7, -12.8, { k: 'wood' })],
      ob: [{ t: 'canon', x: 0, z: -4, r: 0.7, to: [0, -12.2], tf: 1.15 }, { t: 'roc', x: -0.4, z: -15.4, r: 0.5 }] },
    radeaux: { n: 'Radeaux en folie', par: 3, cup: { x: 0, z: -14.2 }, fl: [R(-2.5, -3.5, 2.5, 2), R(-1.6, -6.7, 1.6, -3.7, { k: 'wood', mv: { ax: 1.7, T: 7, ph: 0 } }), R(-1.6, -9.9, 1.6, -6.9, { k: 'wood', mv: { ax: 1.7, T: 7, ph: 0.5 } }), R(-3, -16, 3, -10.1)],
      op: [[-6, -10.4, 6, -3.3]], ob: [{ t: 'champi', x: 1.5, z: -12, r: 0.55 }] },
    planche: { n: 'La planche', par: 4, cup: { x: 2.3, z: -12.9 }, fl: [R(-3, -3, 3, 2), R(-1, -9, 1, -3, { k: 'wood' }), R(-3.5, -14.2, 3.5, -9)], op: [[-1.4, -8.8, 1.4, -3.2]], wl: [[-0.8, -11.3, 3.5, -11.3]],
      ob: [{ t: 'vent', x0: -1.4, x1: 1.4, z0: -7.4, z1: -4.6, ax: 2.3, az: 0, T: 4.4, on: 0.45 }, { t: 'champi', x: -2.6, z: -13.3, r: 0.5 }] },
    bouffi: { n: 'Le canon indécis', par: 3, cup: { x: 0, z: -17.4 }, fl: [R(-2.5, -5, 2.5, 2), D(-4, -11.6, 1.7, 8, { k: 'sand' }), D(0, -11.6, 1.7, 8), D(4, -11.6, 1.7, 8, { k: 'sand' }), R(-5.2, -14.4, 5.2, -12.8), D(0, -16.6, 2.7, 8)],
      ob: [{ t: 'canon', x: 0, z: -3.6, r: 0.75, to: [-4, -11.4, 4, -11.4], T: 5.5, tf: 1.15 }] },
    tonneaux: { n: 'Les tonneaux sauteurs', par: 3, cup: { x: 0, z: -13.2 }, fl: [R(-3, -6.5, 3, 2), R(-3, -15, 3, -7.2, { y: 1.4 }), R(3, -1, 4.5, 1), R(3, -9.5, 4.5, -1, { yz: [-1, 0, -9.5, 1.4], k: 'wood' }), R(3, -11.2, 4.5, -9.5, { y: 1.4 })],
      op: [[-3.2, -7.4, 3.2, -6.3]], ob: [{ t: 'ressort', x: 0, z: -4.8, hx: 1.7, hz: 0.5, vy: 8.6 }, { t: 'champi', x: -1.5, z: -10.6, r: 0.5 }, { t: 'champi', x: 1.5, z: -10.6, r: 0.5 }] },
    kraken: { n: 'La sieste du kraken', par: 3, cup: { x: 0, z: -16 }, fl: [R(-1.5, -4.8, 1.5, 2), D(0, -9.5, 5.4, 8), R(-1.5, -17.2, 1.5, -14.2)],
      ob: [{ t: 'bar', x: -1.9, z: -8.4, L: 2.2, w: 1.1, n: 2 }, { t: 'bar', x: 1.9, z: -10.8, L: 2.2, w: -1.3, n: 2 }] },

    tapis: { n: 'Les tapis rebelles', par: 3, cup: { x: 0, z: -14 }, fl: [R(-3, -4, 3, 2), R(-3, -10, -1, -4, { k: 'belt', bz: -4 }), R(-1, -10, 1, -4, { k: 'belt', bz: 4.5 }), R(1, -10, 3, -4, { k: 'belt', bz: -4 }), R(-3, -15.6, 3, -10)],
      ob: [{ t: 'bloc', x: 0, z: -12, hx: 0.9, hz: 0.35, ax: 1.7, T: 5 }] },
    aimants: { n: 'Aimants jaloux', par: 3, cup: { x: 0, z: -14.4 }, fl: [R(-4, -16, 4, 2)],
      ob: [{ t: 'aimant', x: -2, z: -5, r: 3, f: 8 }, { t: 'aimant', x: 2, z: -8.6, r: 3, f: 8 }, { t: 'aimant', x: 0, z: -12, r: 2.1, f: -11 }] },
    portes: { n: 'Les portes de nulle part', par: 3, cup: { x: 0, z: -18 }, fl: [R(-3, -6, 3, 2), R(-3, -13, 3, -8), D(0, -17.4, 2.9, 8)],
      ob: [{ t: 'portail', x: 0, z: -5.1, hw: 0.85, ax: 1.9, T: 6, ex: [-2, -8.6], v: [0, -1], c: 0 }, { t: 'portail', x: 0, z: -12.1, hw: 0.85, ax: 1.9, T: 5, ph: 0.4, ex: [0, -15.4], v: [0, -1], c: 1 }] },
    pistons: { n: 'La presse à biscuits', par: 3, cup: { x: 0, z: -14.2 }, fl: [R(-2, -16, 2, 2)],
      ob: [{ t: 'bloc', x: -3.05, z: -4.5, hx: 1, hz: 0.6, ax: 1.9, T: 3.2, f: 'pulse' }, { t: 'bloc', x: 3.05, z: -7.6, hx: 1, hz: 0.6, ax: -1.9, T: 3.2, ph: 0.35, f: 'pulse' }, { t: 'bloc', x: -3.05, z: -10.7, hx: 1, hz: 0.6, ax: 1.9, T: 3.2, ph: 0.7, f: 'pulse' }] },
    soufflerie: { n: 'Courant d’air', par: 3, cup: { x: -1.6, z: -14 }, fl: [R(-3, -15.5, 3, 2)], op: [[2.8, -11.4, 3.6, -3]], wl: [[-3, -12.2, 0.4, -12.2]],
      ob: [{ t: 'vent', x0: -3, x1: 3.6, z0: -6.4, z1: -3.8, ax: 6, az: 0, T: 3.8, on: 0.5 }, { t: 'vent', x0: -3, x1: 3.6, z0: -11, z1: -8.4, ax: 6, az: 0, T: 3.8, on: 0.5, ph: 0.5 }] },
    huit: { n: 'Le grand huit', par: 3, cup: { x: 0, z: -14.2, ax: 2, T: 7.5 }, fl: [R(-2.5, -6, 2.5, 2), R(-1, -9.5, 1, -6, { k: 'wood' }), R(-3, -16, 3, -9.5), R(2.5, -4, 4.7, -2.4), R(3.4, -11.2, 4.7, -4, { k: 'belt', bz: -3.2 }), R(3, -12.6, 4.7, -11.2)],
      ob: [{ t: 'loop', x: 0, z: -6.4, hw: 1, z1: -8.6, min: 8.5 }] }
  };
  var PARCOURS = {
    jardin: { n: 'Potager géant', l: ['radis', 'moulin', 'taupes', 'mare', 'limace', 'citrouille'] },
    iles: { n: 'Îles aux canons', l: ['abordage', 'radeaux', 'planche', 'bouffi', 'tonneaux', 'kraken'] },
    usine: { n: 'Usine Zinzin', l: ['tapis', 'aimants', 'pistons', 'soufflerie', 'portes', 'huit'] }
  };
  var PARC_IDS = Object.keys(PARCOURS), TROU_IDS = Object.keys(TROUS), OF = {};
  PARC_IDS.forEach(function (p) { PARCOURS[p].l.forEach(function (t) { OF[t] = p; }); });
  // surprises : petites règles tirées au hasard
  var SURP = {
    geant: { n: 'Trou géant', d: 'Le trou a pris du ventre.', R: 0.72 },
    rebonds: { n: 'Murs en caoutchouc', d: 'Ça rebondit deux fois plus.', e: 0.95 },
    glisse: { n: 'Sol savonné', d: 'Ta balle glisse plus loin.', fr: 0.5 },
    vent: { n: 'Coup de vent', d: 'Une brise pousse les balles.', w: 1.5 }
  }, SURP_IDS = Object.keys(SURP);

  /* ================================ compilation d'un trou ================================ */
  function inside(f, x, z, m) { // m > 0 : tolérance
    for (var i = 0; i < f.e.length; i++) { var e = f.e[i]; if ((x - e[0]) * e[2] + (z - e[1]) * e[3] > m) return false; }
    return true;
  }
  function planeY(H, f, x, z) {
    var y = f.y + f.gz * (z - f.zr);
    for (var i = 0; i < H.bo.length; i++) { var b = H.bo[i], d = Math.hypot(x - b.x, z - b.z); if (d < b.r) y += b.h * (0.5 + 0.5 * Math.cos(Math.PI * d / b.r)); }
    return y;
  }
  function inOp(H, x, z) { return H.op.some(function (o) { return x >= o[0] && z >= o[1] && x <= o[2] && z <= o[3]; }); }
  function topY(H, x, z, tol) { var best = null; H.fl.forEach(function (f) { if (!f.mv && inside(f, x, z, tol || 0.001)) { var y = planeY(H, f, x, z); if (best === null || y > best) best = y; } }); return best; }
  var cache = {};
  function hole(id) {
    if (cache[id]) return cache[id];
    var S = TROUS[id], H = { id: id, n: S.n, par: S.par, th: OF[id], tee: { x: 0, z: 0.6 }, cup: S.cup, fl: [], bo: S.bo || [], op: S.op || [], ob: [], sg: [], ps: [] };
    S.fl.forEach(function (s) {
      var f = {}; for (var k in s) f[k] = s[k];
      var cx = 0, cz = 0; f.p.forEach(function (q) { cx += q[0] / f.p.length; cz += q[1] / f.p.length; });
      f.cx = cx; f.cz = cz; f.e = [];
      f.p.forEach(function (a, i) { var b = f.p[(i + 1) % f.p.length], nx = b[1] - a[1], nz = a[0] - b[0], l = Math.hypot(nx, nz); nx /= l; nz /= l; if ((cx - a[0]) * nx + (cz - a[1]) * nz > 0) { nx = -nx; nz = -nz; } f.e.push([a[0], a[1], nx, nz, b[0], b[1]]); });
      f.i = H.fl.length; H.fl.push(f);
    });
    function seg(x0, z0, x1, z1, y0, y1, w) { H.sg.push({ x0: x0, z0: z0, x1: x1, z1: z1, y0: y0, y1: y1, h: 0.5, w: w }); }
    // rebords automatiques : partout où un sol fixe donne sur le vide
    H.fl.forEach(function (f) {
      if (f.mv) return;
      f.e.forEach(function (e) {
        var L = Math.hypot(e[4] - e[0], e[5] - e[1]), n = Math.max(1, Math.round(L / 0.1)), st = -1;
        for (var i = 0; i <= n; i++) {
          var ok = false;
          if (i < n) { var t = (i + 0.5) / n, x = e[0] + (e[4] - e[0]) * t + e[2] * 0.1, z = e[1] + (e[5] - e[1]) * t + e[3] * 0.1; ok = !inOp(H, x, z) && !H.fl.some(function (g) { return g !== f && !g.mv && inside(g, x, z, 0.001); }); }
          if (ok && st < 0) st = i;
          if (!ok && st >= 0) {
            var a = st / n, b = i / n, ax = e[0] + (e[4] - e[0]) * a, az = e[1] + (e[5] - e[1]) * a, bx = e[0] + (e[4] - e[0]) * b, bz = e[1] + (e[5] - e[1]) * b;
            seg(ax, az, bx, bz, f.y + f.gz * (az - f.zr), f.y + f.gz * (bz - f.zr), 0); st = -1;
          }
        }
      });
    });
    (S.wl || []).forEach(function (w) { for (var i = 0; i + 3 < w.length; i += 2) seg(w[i], w[i + 1], w[i + 2], w[i + 3], topY(H, w[i], w[i + 1], 0.05) || 0, topY(H, w[i + 2], w[i + 3], 0.05) || 0, 1); });
    (S.ob || []).forEach(function (s, i) { var o = { ph: 0, i: i }; for (var k in s) o[k] = s[k]; if (o.x !== undefined && o.t !== 'bloc') o.y = topY(H, o.x, o.z, 0.05) || 0; else o.y = 0; H.ob.push(o); });
    H.ob.forEach(function (o) { if (o.ex) o.ey = topY(H, o.ex[0], o.ex[1], 0.05) || 0; if (o.t === 'canon') o.ey = topY(H, o.to[0], o.to[1], 0.05) || 0; });
    // rangement des murs par tranches de 2 m
    H.bk = {}; H.sg.forEach(function (s) { for (var k = Math.floor((Math.min(s.z0, s.z1) - 0.5) / 2); k <= Math.floor((Math.max(s.z0, s.z1) + 0.5) / 2); k++) (H.bk[k] = H.bk[k] || []).push(s); });
    var bb = [1e9, 1e9, -1e9, -1e9]; H.fl.forEach(function (f) { var ax = f.mv ? Math.abs(f.mv.ax || 0) : 0; f.p.forEach(function (q) { bb[0] = Math.min(bb[0], q[0] - ax); bb[1] = Math.min(bb[1], q[1]); bb[2] = Math.max(bb[2], q[0] + ax); bb[3] = Math.max(bb[3], q[1]); }); });
    H.bb = bb;
    return (cache[id] = H);
  }

  /* ================================ objets mobiles ================================ */
  var TAU = Math.PI * 2;
  function sn(o, T) { return Math.sin(TAU * (T / o.T + (o.ph || 0))); }
  function flOff(f, T) { return f.mv ? f.mv.ax * sn(f.mv, T) : 0; } // seulement en x
  function cupAt(H, T) { return H.cup.ax ? H.cup.x + H.cup.ax * sn(H.cup, T) : H.cup.x; }
  function pulse(u) { u = ((u % 1) + 1) % 1; return u < 0.5 ? 0 : u < 0.6 ? (u - 0.5) * 10 : u < 0.8 ? 1 : 1 - (u - 0.8) * 5; }
  function blocX(o, T) { return o.x + (o.ax || 0) * (o.f === 'pulse' ? pulse(T / o.T + o.ph) : sn(o, T)); }
  function portX(o, T) { return o.x + (o.ax || 0) * sn(o, T); }
  function windOn(o, T) { return !o.T || (((T / o.T + o.ph) % 1) + 1) % 1 < o.on; }
  function canonTo(o, T) { if (o.to.length < 4) return o.to; var u = 0.5 + 0.5 * sn(o, T); return [o.to[0] + (o.to[2] - o.to[0]) * u, o.to[1] + (o.to[3] - o.to[1]) * u]; }

  /* ================================ physique ================================ */
  function newBall(x, z, y) { return { x: x, y: y || 0, z: z, vx: 0, vy: 0, vz: 0, gr: true, f: -1, sv: 0, st: 0, t: 0, q: 0, ri: -1, rt: 0, pc: 0, rv: 0, qx: x, qy: y || 0, qz: z }; }
  function copyBall(b) { var o = {}; for (var k in b) o[k] = b[k]; return o; }
  // sol le plus haut sous la balle, sans dépasser ymax
  var FA = { y: 0, f: -1 };
  function floorAt(H, x, z, ymax, T) {
    FA.f = -1; var best = -1e9;
    for (var i = 0; i < H.fl.length; i++) { var f = H.fl[i], ox = f.mv ? flOff(f, T) : 0; if (!inside(f, x - ox, z, 0.12)) continue; var y = planeY(H, f, x, z); if (y <= ymax && y > best) { best = y; FA.f = i; } }
    FA.y = best; return FA;
  }
  function hit(b, nx, nz, pen, e, wx, wz) { // rebond sur une normale ; renvoie la vitesse d'impact
    b.x += nx * pen; b.z += nz * pen;
    var vn = (b.vx - wx) * nx + (b.vz - wz) * nz; if (vn >= 0) return 0;
    b.vx -= (1 + e) * vn * nx; b.vz -= (1 + e) * vn * nz; return -vn;
  }
  function circ(b, x, z, r, e, wx, wz) {
    var dx = b.x - x, dz = b.z - z, d2 = dx * dx + dz * dz, m = r + BR; if (d2 >= m * m) return 0;
    var d = Math.sqrt(d2) || 1e-4; return hit(b, dx / d, dz / d, m - d, e, wx, wz) || 0.001;
  }
  function accel(H, b, T, M, out) { // vent et aimants
    out.x = M.wx || 0; out.z = M.wz || 0;
    for (var i = 0; i < H.ob.length; i++) {
      var o = H.ob[i];
      if (o.t === 'vent') { if (b.x > o.x0 && b.x < o.x1 && b.z > o.z0 && b.z < o.z1 && windOn(o, T)) { out.x += o.ax; out.z += o.az; } }
      else if (o.t === 'aimant') { var dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz); if (d < o.r && d > 0.05) { var k = o.f * (1 - d / o.r) / d; out.x += dx * k; out.z += dz * k; } }
    }
    return out;
  }
  var AC = { x: 0, z: 0 };
  var NOMOD = { R: CUP, e: 0.72, fr: 1, wx: 0, wz: 0 };
  function mods(sp) { var s = SURP[sp && sp.id], m = { R: CUP, e: 0.72, fr: 1, wx: 0, wz: 0 }; if (s) { if (s.R) m.R = s.R; if (s.e) m.e = s.e; if (s.fr) m.fr = s.fr; if (s.w) { m.wx = Math.sin(sp.a) * s.w; m.wz = Math.cos(sp.a) * s.w; } } return m; }

  /* Un pas de balle. st : 0 arrêtée, 1 roule, 2 dans un engin, 3 rentrée, 4 à l'eau. cb(type, valeur) : bruitages. */
  function step(H, b, T, dt, M, cb) {
    if (b.st > 2) return;
    b.t += dt; if (b.pc > 0) b.pc -= dt;
    if (b.st === 2) return ride(H, b, T, dt, cb);
    var f = b.gr && b.f >= 0 ? H.fl[b.f] : null, i, o;
    if (f && f.mv) b.x += flOff(f, T + dt) - flOff(f, T);
    accel(H, b, T, M, AC);
    if (b.gr) {
      var gx = 0, gz = 0, mu = 3.2, bx = 0, bz = 0;
      if (f) {
        gz = f.gz; mu = MU[f.k] * (f.k === 'g' || f.k === 'wood' ? M.fr : 1); bx = f.bx; bz = f.bz;
        for (i = 0; i < H.bo.length; i++) { o = H.bo[i]; var ddx = b.x - o.x, ddz = b.z - o.z, dd = Math.hypot(ddx, ddz); if (dd < o.r && dd > 1e-3) { var g = -o.h * 0.5 * Math.PI / o.r * Math.sin(Math.PI * dd / o.r) / dd; gx += ddx * g; gz += ddz * g; } }
      }
      var ax = AC.x - GS * gx, az = AC.z - GS * gz, rx = b.vx - bx, rz = b.vz - bz, sp = Math.hypot(rx, rz);
      if (sp < 0.09 && ax * ax + az * az <= mu * mu) { b.vx = bx; b.vz = bz; }
      else {
        rx += ax * dt; rz += az * dt; sp = Math.hypot(rx, rz) || 1e-6;
        var ns = Math.max(0, sp - (mu + 0.28 * sp) * dt); b.vx = bx + rx * ns / sp; b.vz = bz + rz * ns / sp;
      }
    } else { b.vy -= G * dt; b.vx += AC.x * 0.6 * dt; b.vz += AC.z * 0.6 * dt; }
    var v = Math.hypot(b.vx, b.vz); if (v > VMAX) { b.vx *= VMAX / v; b.vz *= VMAX / v; }
    b.x += b.vx * dt; b.z += b.vz * dt;
    // --- hauteur
    var oy = b.y, h;
    if (b.gr) {
      h = floorAt(H, b.x, b.z, b.y + 0.3, T);
      if (h.f >= 0 && h.y >= b.y - 0.16) {
        var nv = (h.y - b.y) / dt; if (Math.abs(h.y - b.y) > 0.06) nv = 0;
        if (b.sv > 1.2 && b.sv - nv > 1.2) { b.gr = false; b.vy = b.sv; b.y += b.vy * dt; b.sv = 0; b.f = -1; } // tremplin
        else { b.y = h.y; b.sv = nv; b.f = h.f; }
      } else { b.gr = false; b.vy = Math.max(0, b.sv); b.sv = 0; b.f = -1; }
    } else {
      b.y += b.vy * dt; h = floorAt(H, b.x, b.z, oy + 0.06, T);
      if (h.f >= 0 && b.y <= h.y) {
        var lf = H.fl[h.f]; b.y = h.y;
        if (b.vy < -1.7) { if (cb && b.vy < -3) cb('boing', -b.vy); b.vy *= lf.k === 'sand' ? -0.12 : -0.42; var kh = lf.k === 'sand' ? 0.4 : 0.84; b.vx *= kh; b.vz *= kh; }
        else { b.gr = true; b.vy = 0; b.sv = 0; b.f = h.f; }
      }
    }
    // --- falaises : côté d'un sol plus haut
    for (i = 0; i < H.fl.length; i++) {
      o = H.fl[i]; if (o.mv || !inside(o, b.x, b.z, BR * 0.6)) continue;
      var fy = planeY(H, o, b.x, b.z); if (fy <= b.y + 0.3 || b.y < fy - 1.3) continue;
      var bi = 0, bd = -1e9; for (var q = 0; q < o.e.length; q++) { var d = (b.x - o.e[q][0]) * o.e[q][2] + (b.z - o.e[q][1]) * o.e[q][3]; if (d > bd) { bd = d; bi = q; } }
      hit(b, o.e[bi][2], o.e[bi][3], BR * 0.6 - bd, 0.5, 0, 0);
    }
    // --- objets
    for (i = 0; i < H.ob.length; i++) {
      o = H.ob[i]; var s, k, a, dy = b.y - o.y;
      if (o.t === 'champi') { if (dy < 0.9 && dy > -0.3) { s = circ(b, o.x, o.z, o.r, 1, 0, 0); if (s) { v = Math.hypot(b.vx, b.vz) || 1; k = Math.max(v, 6.5) / v; if (v < 0.5) { b.vx = (b.x - o.x) * 9; b.vz = (b.z - o.z) * 9; } else { b.vx *= k; b.vz *= k; } if (cb) cb('champi', o.i); } } }
      else if (o.t === 'roc') { if (dy < 0.8 && dy > -0.3) { s = circ(b, o.x, o.z, o.r, 0.7, 0, 0); if (s > 2 && cb) cb('mur', s); } }
      else if (o.t === 'aimant') { if (dy < 0.8 && dy > -0.3) { s = circ(b, o.x, o.z, 0.34, 0.3, 0, 0); if (s > 1.5 && cb) cb('mur', s); } }
      else if (o.t === 'moulin') {
        if (Math.abs(b.z - o.z) < 0.6 && Math.abs(b.x - o.x) < 2) for (k = 0; k < o.n; k++) {
          a = o.w * T + k * TAU / o.n; var c = Math.cos(a), hh = o.H - (b.y + BR); if (c * (o.H - 0.12) < hh) continue;
          var px = o.x + hh * Math.sin(a) / c; s = circ(b, px, o.z, 0.2, 0.6, hh * o.w / (c * c), 0); if (s > 1 && cb) cb('mur', s);
        }
      } else if (o.t === 'bar') {
        if (dy < 0.7 && dy > -0.3 && Math.hypot(b.x - o.x, b.z - o.z) < o.L + 0.5) {
          s = circ(b, o.x, o.z, 0.35, 0.6, 0, 0); if (s > 1.5 && cb) cb('mur', s);
          for (k = 0; k < o.n; k++) { a = o.w * T + k * TAU / o.n; var ux = Math.sin(a), uz = Math.cos(a), tt = clamp((b.x - o.x) * ux + (b.z - o.z) * uz, 0, o.L); s = circ(b, o.x + ux * tt, o.z + uz * tt, 0.17, 0.6, uz * tt * o.w, -ux * tt * o.w); if (s > 1 && cb) cb('mur', s); }
        }
      } else if (o.t === 'bloc') {
        if (dy < 0.9 && dy > -0.3 && Math.abs(b.z - o.z) < o.hz + 0.4) {
          var x0 = blocX(o, T), wv = (blocX(o, T + dt) - x0) / dt, lx = b.x - x0, lz = b.z - o.z, qx = clamp(lx, -o.hx, o.hx), qz = clamp(lz, -o.hz, o.hz);
          if (qx === lx && qz === lz) { if (o.hx - Math.abs(lx) < o.hz - Math.abs(lz)) { k = lx < 0 ? -1 : 1; s = hit(b, k, 0, o.hx - Math.abs(lx) + BR, 0.4, wv, 0); } else { k = lz < 0 ? -1 : 1; s = hit(b, 0, k, o.hz - Math.abs(lz) + BR, 0.4, wv, 0); } }
          else s = circ(b, x0 + qx, o.z + qz, 0.001, 0.6, wv, 0);
          if (s > 1.5 && cb) cb('mur', s);
        }
      } else if (o.t === 'ressort') { if (b.gr && Math.abs(b.x - o.x) < o.hx && Math.abs(b.z - o.z) < o.hz && b.vx * b.vx + b.vz * b.vz > 0.3) { b.gr = false; b.vy = o.vy; b.f = -1; b.sv = 0; if (cb) cb('ressort', o.i); } }
      else if (b.pc > 0) continue;
      else if (o.t === 'canon' || o.t === 'taupe') { if (Math.abs(dy) < 0.4 && Math.hypot(b.x - o.x, b.z - o.z) < o.r) { b.st = 2; b.ri = i; b.rt = 0; b.x = o.x; b.z = o.z; b.vx = b.vz = b.vy = 0; if (cb) cb(o.t, o.i); return; } }
      else if (o.t === 'portail') {
        if (Math.abs(dy) < 0.8 && Math.abs(b.z - o.z) < 0.25 && Math.abs(b.x - portX(o, T)) < o.hw) {
          v = clamp(Math.hypot(b.vx, b.vz), 3, 9); b.x = o.ex[0]; b.z = o.ex[1]; b.y = o.ey; b.vx = o.v[0] * v; b.vz = o.v[1] * v; b.gr = true; b.sv = 0; b.f = floorAt(H, b.x, b.z, b.y + 0.3, T).f; b.pc = 0.4; if (cb) cb('portail', o.i); return;
        }
      } else if (o.t === 'loop') {
        if (b.gr && b.vz < 0 && b.z < o.z && b.z > o.z - 0.6 && Math.abs(b.x - o.x) < o.hw) {
          if (-b.vz >= o.min) { b.st = 2; b.ri = i; b.rt = 0; b.rv = Math.hypot(b.vx, b.vz); if (cb) cb('loop', o.i); return; }
          b.vz = Math.max(3, -b.vz * 0.75); b.z = o.z + 0.02; if (cb) cb('rate', o.i);
        } else if (b.gr && b.vz > 0 && b.z > o.z1 && b.z < o.z1 + 0.6 && Math.abs(b.x - o.x) < o.hw) { b.vz = -b.vz * 0.6; b.z = o.z1 - 0.02; }
      }
    }
    // --- murs fixes (en dernier : jamais traversés)
    var L = H.bk[Math.floor(b.z / 2)];
    if (L) for (i = 0; i < L.length; i++) {
      var w = L[i], wx = w.x1 - w.x0, wz = w.z1 - w.z0, u = clamp(((b.x - w.x0) * wx + (b.z - w.z0) * wz) / (wx * wx + wz * wz), 0, 1), cx = w.x0 + wx * u, cz = w.z0 + wz * u, ddx2 = b.x - cx, ddz2 = b.z - cz;
      if (ddx2 * ddx2 + ddz2 * ddz2 >= (WR + BR) * (WR + BR)) continue;
      var wy = w.y0 + (w.y1 - w.y0) * u; if (b.y > wy + w.h || b.y < wy - 0.9) continue;
      s = circ(b, cx, cz, WR, M.e, 0, 0); if (s > 2 && cb) cb('mur', s);
    }
    // --- le trou
    var hx = cupAt(H, T), hdx = hx - b.x, hdz = H.cup.z - b.z, hd = Math.hypot(hdx, hdz);
    if (hd < M.R + 0.35 && b.gr) {
      v = Math.hypot(b.vx, b.vz);
      if (hd < M.R && v < 6.5 || hd < M.R * 0.5 && v < 9) { b.st = 3; b.x = hx; b.z = H.cup.z; b.vx = b.vz = b.vy = 0; if (cb) cb('trou', v); return; }
      if (v < 3.5 && hd > 0.05) { b.vx += hdx / hd * 5 * dt; b.vz += hdz / hd * 5 * dt; }
    }
    if (b.y < -1.4) { b.st = 4; b.rt = 0; if (cb) cb('plouf', 0); return; }
    // --- repos
    var ff = b.gr && b.f >= 0 ? H.fl[b.f] : null;
    if (ff && ff.k !== 'belt' && b.vx * b.vx + b.vz * b.vz < 0.008) { b.q += dt; if (b.q > 0.14) { b.st = 0; if (!ff.mv) { b.qx = b.x; b.qy = b.y; b.qz = b.z; } } }
    else { b.q = 0; if (b.st === 0 && (b.vx * b.vx + b.vz * b.vz > 0.09 || !b.gr)) { b.st = 1; b.t = 0; } }
  }
  var LR = 1.5; // rayon du grand huit
  function ride(H, b, T, dt, cb) {
    var o = H.ob[b.ri]; b.rt += dt;
    if (o.t === 'canon') {
      b.x = o.x; b.z = o.z; b.y = o.y + 0.5;
      if (b.rt >= 0.85) { var to = canonTo(o, T), sy = o.y + 0.9; b.st = 1; b.y = sy; b.vx = (to[0] - o.x) / o.tf; b.vz = (to[1] - o.z) / o.tf; b.vy = (o.ey - sy) / o.tf + 0.5 * G * o.tf; b.gr = false; b.f = -1; b.pc = 0.6; b.ri = -1; if (cb) cb('feu', o.i); }
    } else if (o.t === 'taupe') {
      var u = b.rt / o.d; b.x = o.x + (o.ex[0] - o.x) * clamp(u, 0, 1); b.z = o.z + (o.ex[1] - o.z) * clamp(u, 0, 1); b.y = -0.7;
      if (u >= 1) { b.st = 1; b.y = o.ey; b.vx = o.v[0]; b.vz = o.v[1]; b.gr = true; b.sv = 0; b.f = floorAt(H, b.x, b.z, b.y + 0.3, T).f; b.pc = 0.5; b.ri = -1; if (cb) cb('sort', o.i); }
    } else {
      var d = TAU * LR / Math.max(9, b.rv), k = b.rt / d;
      if (k >= 1) { b.st = 1; b.y = o.y; b.z = o.z1; b.vx = 0; b.vz = -Math.min(9.5, b.rv * 0.8); b.gr = true; b.sv = 0; b.f = floorAt(H, b.x, b.z, b.y + 0.3, T).f; b.pc = 0.3; b.ri = -1; return; }
      var a = k * TAU; b.x += (o.x - b.x) * Math.min(1, dt * 6); b.z = o.z + (o.z1 - o.z) * k - Math.sin(a) * LR; b.y = o.y + LR - Math.cos(a) * LR;
    }
  }
  function speed(p) { return 1.2 + 16.3 * Math.pow(clamp(p, 0, 1), 1.35); }
  function shoot(b, a, p) { var v = speed(p); b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; b.st = 1; b.t = 0; b.q = 0; b.sv = 0; }
  function canShoot(b) { return b.st === 0 || (b.st === 1 && b.t > 9 && b.gr); } // arrêt garanti : au bout de 9 s on peut toujours rejouer
  // simule un coup jusqu'à l'arrêt ; sortie : la balle (st 0, 3 ou 4) et sa durée
  function sim(H, b0, T, a, p, M, max, dt) {
    var b = copyBall(b0), t = 0; dt = dt || DT; shoot(b, a, p);
    while (t < (max || 8)) { step(H, b, T + t, dt, M || NOMOD, null); t += dt; if (b.st === 0 || b.st > 2) break; }
    b.dur = t; return b;
  }

  /* ================================ carte des distances (robots, tests) ================================ */
  var CE = 0.4;
  function field(id) {
    var H = hole(id); if (H.field) return H.field;
    var bb = H.bb, W = Math.ceil((bb[2] - bb[0] + 1) / CE), Hh = Math.ceil((bb[3] - bb[1] + 1) / CE), ox = bb[0] - 0.5, oz = bb[1] - 0.5, N = W * Hh, d = new Float64Array(N), kind = new Uint8Array(N), hy = new Float32Array(N), i, j;
    for (j = 0; j < Hh; j++) for (i = 0; i < W; i++) {
      var x = ox + (i + 0.5) * CE, z = oz + (j + 0.5) * CE, n = j * W + i, y = topY(H, x, z, 0.05); d[n] = 1e6; hy[n] = y === null ? -1 : y; kind[n] = y === null ? 1 : 0;
      if (H.fl.some(function (f) { return f.mv && inside(f, x, z, f.mv.ax); })) { kind[n] = 3; hy[n] = 0; }
      if (H.sg.some(function (s) { var wx = s.x1 - s.x0, wz = s.z1 - s.z0, u = clamp(((x - s.x0) * wx + (z - s.z0) * wz) / (wx * wx + wz * wz), 0, 1); return Math.hypot(x - s.x0 - wx * u, z - s.z0 - wz * u) < 0.29; })) kind[n] = 2;
      if (H.ob.some(function (o) { return o.t === 'loop' && Math.abs(x - o.x) < 1 && z < o.z && z > o.z1; })) kind[n] = 2;
    }
    function at(x, z) { return clamp(Math.floor((z - oz) / CE), 0, Hh - 1) * W + clamp(Math.floor((x - ox) / CE), 0, W - 1); }
    var links = {}; function link(a, b, c) { (links[b] = links[b] || []).push([a, c]); } // on remonte depuis le trou
    H.ob.forEach(function (o) {
      if (o.t === 'canon') { for (var u = 0; u <= 1; u += 0.1) { var x1 = o.to[0] + ((o.to.length > 2 ? o.to[2] : o.to[0]) - o.to[0]) * u, m = at(x1, o.to[1]); link(at(o.x, o.z), m, 1.5); } }
      else if (o.t === 'taupe') link(at(o.x, o.z), at(o.ex[0] + o.v[0] * 0.3, o.ex[1] + o.v[1] * 0.3), 1);
      else if (o.t === 'portail') { for (var k = -1; k <= 1; k += 0.25) link(at(o.x + k * (o.ax || 0), o.z), at(o.ex[0], o.ex[1] - 0.3), 2); }
      else if (o.t === 'loop') link(at(o.x, o.z + 0.3), at(o.x, o.z1 - 0.3), 1);
      else if (o.t === 'ressort') for (var q = -o.hx + 0.2; q < o.hx; q += 0.4) link(at(o.x + q, o.z), at(o.x + q, o.z - 3.4), 3);
    });
    var heap = []; function push(n, v) { if (v >= d[n]) return; d[n] = v; heap.push([v, n]); var c = heap.length - 1; while (c > 0) { var p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; var t = heap[p]; heap[p] = heap[c]; heap[c] = t; c = p; } }
    function pop() { var r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; var c = 0; for (;;) { var a = c * 2 + 1, b = a + 1, m = c; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === c) break; var t = heap[m]; heap[m] = heap[c]; heap[c] = t; c = m; } } return r; }
    var ax = H.cup.ax || 0; for (var s = -1; s <= 1; s += 0.2) push(at(H.cup.x + ax * s, H.cup.z), ax ? 0.5 : 0);
    while (heap.length) {
      var e = pop(), n2 = e[1]; if (e[0] > d[n2]) continue;
      (links[n2] || []).forEach(function (l) { if (kind[l[0]] !== 2) push(l[0], e[0] + l[1]); });
      var ci = n2 % W, cj = (n2 / W) | 0;
      for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) {
        if (!di && !dj) continue; var ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= Hh) continue;
        var m2 = nj * W + ni; if (kind[m2] === 2 || (kind[m2] === 0 && kind[n2] === 0 && hy[n2] > hy[m2] + 0.32)) continue; // on ne grimpe pas une falaise
        push(m2, e[0] + Math.hypot(di, dj) * CE * (kind[m2] === 1 ? 3 : kind[m2] === 3 ? 1.6 : 1));
      }
    }
    H.field = { W: W, H: Hh, ox: ox, oz: oz, d: d, kind: kind, at: at };
    return H.field;
  }
  function dist(id, x, z) {
    var F2 = field(id), n = F2.at(x, z), v = F2.d[n]; if (v < 1e5) return v;
    var best = 1e6, i = n % F2.W, j = (n / F2.W) | 0; // collé à un mur : meilleur voisin
    for (var dj = -2; dj <= 2; dj++) for (var di = -2; di <= 2; di++) { var a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < F2.W && b < F2.H) best = Math.min(best, F2.d[b * F2.W + a] + 0.5); }
    return best;
  }
  function way(id, x, z) { // points successifs vers le trou
    var F2 = field(id), n = F2.at(x, z), out = [], i, j, g = 0;
    while (g++ < 90) {
      var bi = -1, bv = F2.d[n]; i = n % F2.W; j = (n / F2.W) | 0;
      for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) { var a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= F2.W || b >= F2.H) continue; var m = b * F2.W + a; if (F2.d[m] < bv) { bv = F2.d[m]; bi = m; } }
      if (bi < 0) break; n = bi; out.push([F2.ox + (n % F2.W + 0.5) * CE, F2.oz + (((n / F2.W) | 0) + 0.5) * CE]);
    }
    return out;
  }
  function value(id, b, dq) { return b.st === 3 ? -10 + b.dur * 0.05 : b.st === 4 ? dq + 9 : dist(id, b.x, b.z) + b.dur * 0.02; }

  /* ================================ partie ================================ */
  function create(players, opts) {
    opts = opts || {};
    var n = opts.longueur === '3' ? 3 : opts.longueur === '9' ? 9 : 6, pc = PARCOURS[opts.parcours] || opts.parcours === 'mix' ? opts.parcours : null, seed = 1 + Math.floor(Math.random() * 1e6), rnd = rng(seed);
    if (!pc) pc = PARC_IDS.concat('mix')[Math.floor(rnd() * 4)];
    function mixed(l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
    var l = pc === 'mix' ? mixed(TROU_IDS) : PARCOURS[pc].l.slice();
    if (pc !== 'mix' && n > 6) l = l.concat(mixed(TROU_IDS.filter(function (t) { return OF[t] !== pc; })));
    if (n < 6 && pc !== 'mix') { var s0 = Math.floor(rnd() * 4); l = l.slice(s0, s0 + 3); }
    l = l.slice(0, n);
    var st = { T: 5 + rnd() * 30, ph: 'vue', left: VUE, h: 0, n: n, pc: pc, list: l, seed: seed, rnd: rnd, chocs: opts.chocs !== 'non', surp: opts.surprises !== 'non', pids: players.map(function (p) { return p.pid; }), P: {}, sc: {}, tot: {}, gone: {}, off: {}, ev: [], en: 0, acc: 0, sp: null, M: NOMOD, done: false };
    st.pids.forEach(function (p) { st.sc[p] = []; st.tot[p] = { plouf: 0, reb: 0, un: 0, choc: 0, m: 0 }; });
    startHole(st); return st;
  }
  function active(st) { return st.pids.filter(function (p) { return !st.gone[p]; }); }
  function startHole(st) {
    st.ph = 'vue'; st.left = VUE; st.ev = []; st.hid = st.list[st.h]; st.H = hole(st.hid); st.endT = 0; st.rk = 0;
    st.sp = st.surp && st.h > 0 && st.rnd() < 0.36 ? { id: SURP_IDS[Math.floor(st.rnd() * SURP_IDS.length)], a: r2(st.rnd() * TAU) } : null; st.M = mods(st.sp);
    var A = active(st), n = A.length;
    A.forEach(function (p, i) { // départs côte à côte, l'ordre tourne à chaque trou
      var k = (i + st.h) % n, row = k < 4 ? 0 : 1, m = row ? n - 4 : Math.min(4, n), q = k % 4, b = newBall((q - (m - 1) / 2) * 0.62, 0.6 + row * 0.62, 0);
      b.f = 0; b.n = 0; b.out = false; b.solid = false; b.pen = 0; b.wait = 0; b.fun = 0; b.r = 0; st.P[p] = b;
    });
  }
  function ev(st, type, pid, x, z, v) { st.en++; st.ev.push([st.en, type, pid, r2(x), r2(z), v === undefined ? 0 : r2(v)]); if (st.ev.length > 14) st.ev.shift(); }
  function finished(b) { return b.st === 3 || b.out; }
  function input(st, pid, m) {
    var b = st.P[pid]; if (!b || !m || typeof m !== 'object' || st.gone[pid] || st.done) return;
    if (m.h !== st.h || st.ph !== 'jeu') return;
    if (m.t === 'tir') {
      if (typeof m.a !== 'number' || typeof m.p !== 'number' || !isFinite(m.a) || !isFinite(m.p) || m.p < 0.02) return;
      if (m.n !== b.n || finished(b) || !canShoot(b) || b.n >= MAXC || st.left <= 0) return;
      b.n++; b.pen = 0; b.solid = true; b.pushed = false; shoot(b, m.a, clamp(m.p, 0, 1)); ev(st, 'tir', pid, b.x, b.z, m.p);
    } else if (m.t === 'fun') { // petits plaisirs de ceux qui ont fini
      if (!finished(b) || ['conf', 'bravo', 'vent'].indexOf(m.k) < 0 || st.T < b.fun) return;
      var o = st.P[m.o]; if (!o || st.gone[m.o] || finished(o)) o = null;
      if (m.k === 'vent' && !o) return;
      b.fun = st.T + (m.k === 'vent' ? 5 : 1.2); ev(st, m.k, pid, o ? o.x : b.x, o ? o.z : b.z);
      if (m.k === 'vent' && o.st === 1 && o.gr) { var w = way(st.hid, o.x, o.z)[2]; if (w) { var dx = w[0] - o.x, dz = w[1] - o.z, d = Math.hypot(dx, dz) || 1; o.vx += dx / d * 0.45; o.vz += dz / d * 0.45; } }
    }
  }
  function balls(st, A) { // chocs entre balles
    for (var i = 0; i < A.length; i++) for (var j = i + 1; j < A.length; j++) {
      var a = st.P[A[i]], b = st.P[A[j]]; if (a.st > 1 || b.st > 1 || !a.solid || !b.solid || a.out || b.out || Math.abs(a.y - b.y) > 0.35) continue;
      var dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= BR * 2 || d < 1e-5) continue;
      var nx = dx / d, nz = dz / d, pen = Math.min(0.02, (BR * 2 - d) / 2), vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; a.x -= nx * pen; a.z -= nz * pen; b.x += nx * pen; b.z += nz * pen;
      if (vn <= 0) continue;
      var k = vn * 0.95, ma = Math.hypot(a.vx, a.vz), mb = Math.hypot(b.vx, b.vz); a.vx -= nx * k; a.vz -= nz * k; b.vx += nx * k; b.vz += nz * k;
      if (ma < mb) { if (a.st === 0) a.pushed = true; } else if (b.st === 0) b.pushed = true; // bousculée à l'arrêt : jamais pénalisée
      if (vn > 1.2) { ev(st, 'choc', A[i], (a.x + b.x) / 2, (a.z + b.z) / 2, vn); st.tot[ma > mb ? A[i] : A[j]].choc++; }
    }
  }
  function closeBall(st, pid) { // compte le trou
    var b = st.P[pid]; st.sc[pid][st.h] = b.st === 3 ? b.n : RATE;
  }
  function tick(st, dt) {
    if (st.done) return null;
    st.T += dt; st.left -= dt;
    var A = active(st);
    if (st.ph === 'vue') { if (st.left <= 0) { st.ph = 'jeu'; st.left = TIME; } return null; }
    if (st.ph === 'carte') { if (st.left <= 0) { if (++st.h >= st.n) { st.h = st.n - 1; st.ph = 'fin'; st.left = FIN; } else startHole(st); } return null; }
    if (st.ph === 'fin') { if (st.left <= 0) { st.done = true; return { ranks: ranks(st) }; } return null; }
    // --- jeu
    st.acc += dt; var t0 = st.T - st.acc, k = 0;
    while (st.acc >= DT - 1e-9 && k++ < 60) {
      st.acc -= DT; t0 += DT;
      A.forEach(function (pid) {
        var b = st.P[pid]; if (b.out || b.st === 3) return;
        if (b.st === 4) { b.rt += DT; if (b.rt > 0.75) { var n = b.n, s = b.solid; b.x = b.qx; b.y = b.qy; b.z = b.qz; b.vx = b.vy = b.vz = 0; b.gr = true; b.st = 0; b.q = 0; b.sv = 0; b.t = 0; b.f = floorAt(st.H, b.x, b.z, b.y + 0.3, t0).f; b.solid = s; b.n = n; b.pushed = false; b.sp = (b.sp || 0) + 1; } return; }
        var w0 = b.st; step(st.H, b, t0, DT, st.M, function (ty, v) {
          if (ty === 'mur' && v < 3.5) { st.tot[pid].reb++; return; }
          if (ty === 'mur' || ty === 'champi') st.tot[pid].reb++;
          if (ty === 'plouf') { if (!b.pushed && !b.pen && b.n > 0) { b.n = Math.min(MAXC, b.n + 1); b.pen = 1; v = 1; } st.tot[pid].plouf++; }
          if (ty === 'trou') { b.r = ++st.rk; v = b.n; if (b.n <= 1) st.tot[pid].un++; }
          ev(st, ty, pid, b.x, b.z, v);
        });
        if (w0 === 0 && b.st === 1 && !b.pushed) b.pushed = true; // poussée par un objet : pas de pénalité
        st.tot[pid].m += Math.hypot(b.vx, b.vz) * DT;
      });
      if (st.chocs) balls(st, A);
    }
    var all = true;
    A.forEach(function (pid) {
      var b = st.P[pid]; if (finished(b)) return;
      if ((b.n >= MAXC && canShoot(b)) || (st.left <= 0 && (canShoot(b) || st.left < -5))) { b.out = true; ev(st, 'rate_', pid, b.x, b.z); return; }
      all = false;
    });
    if (all) { st.endT += dt; if (st.endT > 1.7 || !A.length) { A.forEach(function (p) { closeBall(st, p); }); st.ph = 'carte'; st.left = st.h + 1 >= st.n ? 0.01 : CARTE; if (!A.length) { st.done = true; return { ranks: ranks(st) }; } } }
    return null;
  }
  function total(st, p) { return st.sc[p].reduce(function (a, b) { return a + (b || 0); }, 0); }
  function order(st) { return active(st).sort(function (a, b) { return total(st, a) - total(st, b); }); }
  function ranks(st) { var o = order(st), r = {}; o.forEach(function (p, i) { r[p] = i && total(st, p) === total(st, o[i - 1]) ? r[o[i - 1]] : i; }); return r; }
  function awards(st) {
    var A = active(st), out = [];
    function best(k, n, min, unit) { var b = null; A.forEach(function (p) { if (st.tot[p][k] >= min && (!b || st.tot[p][k] > st.tot[b][k])) b = p; }); if (b) out.push([n, b, Math.round(st.tot[b][k]) + ' ' + (Math.round(st.tot[b][k]) > 1 ? unit[1] : unit[0])]); }
    best('un', 'Coup de génie', 1, ['trou en un', 'trous en un']); best('plouf', 'Pied marin', 1, ['plouf', 'ploufs']); best('reb', 'Flipper humain', 6, ['rebond', 'rebonds']); best('m', 'Grand voyageur', 1, ['m roulé', 'm roulés']); best('choc', 'Auto-tamponneuse', 2, ['choc', 'chocs']);
    return out.slice(0, 4);
  }
  function snapshot(st, pid) {
    var A = active(st), s = { T: Math.round(st.T * 1000) / 1000, ph: st.ph, left: r2(Math.max(0, st.left)), h: st.h, n: st.n, id: st.hid, pc: st.pc, sp: st.sp, k: st.chocs ? 1 : 0, pr: st.list.slice(0, st.h + 1).map(function (t) { return TROUS[t].par; }),
      P: A.map(function (p) { var b = st.P[p]; return [p, r2(b.x), r2(b.y), r2(b.z), b.out ? 5 : b.st, b.n, canShoot(b) && !finished(b) && b.n < MAXC ? 1 : 0, b.r]; }), sc: {}, ev: st.ev };
    A.forEach(function (p) { s.sc[p] = st.sc[p]; });
    if (st.ph === 'fin') s.aw = awards(st);
    void pid; return s;
  }
  function leave(st, pid) { st.gone[pid] = true; }

  /* ================================ robots ================================ */
  var LV = { facile: { n: 9, a: 0.105, p: 0.13, w: [2.8, 6], tol: 99 }, normal: { n: 24, a: 0.045, p: 0.06, w: [2.2, 4.8], tol: 2.5 }, fort: { n: 66, a: 0.012, p: 0.018, w: [1.6, 3.6], tol: 0.8 } };
  var mem = {};
  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) * 0.8165 * 1.4; }
  function bot(s, pid, lv) {
    if (s.ph !== 'jeu') return null;
    var e = null; s.P.forEach(function (q) { if (q[0] === pid) e = q; }); if (!e) return null;
    var L = LV[lv] || LV.normal, H = hole(s.id), M = mods(s.sp), m = mem[pid], key = s.id + '|' + s.h + '|' + e[5];
    if (e[4] === 3 || e[4] === 5) { if (Math.random() < 0.006) { var oth = s.P.filter(function (q) { return q[4] < 3; })[0]; return { t: 'fun', h: s.h, k: oth && Math.random() < 0.3 ? 'vent' : Math.random() < 0.5 ? 'conf' : 'bravo', o: oth ? oth[0] : null }; } return null; }
    if (!e[6]) { if (m) m.at = 0; return null; }
    if (!m || m.key !== key || !m.at || s.T < m.t0) m = mem[pid] = { key: key, at: s.T + L.w[0] + Math.random() * (L.w[1] - L.w[0]), t0: s.T, n: 0, top: [], way: null };
    var b = newBall(e[1], e[3], e[2]); b.f = floorAt(H, b.x, b.z, b.y + 0.3, s.T).f; b.pc = 0;
    var dq = dist(s.id, b.x, b.z), k;
    if (!m.way) { m.way = way(s.id, b.x, b.z); m.way.push([cupAt(H, s.T), H.cup.z]); }
    function run(a, p) { var r = sim(H, b, s.T + 0.05, a, p, M, 7, 1 / 90); return value(s.id, r, dq); }
    for (k = 0; k < 3 && m.n < L.n; k++, m.n++) {
      var a, p, w;
      if (m.top.length && m.n > L.n * 0.6) { w = m.top[Math.floor(Math.random() * m.top.length)]; a = w.a + gauss() * 0.06; p = clamp(w.p + gauss() * 0.07, 0.05, 1); }
      else if (Math.random() < 0.75) { w = m.way[Math.min(m.way.length - 1, Math.floor(Math.pow(Math.random(), 0.7) * m.way.length))]; var dd = Math.hypot(w[0] - b.x, w[1] - b.z); a = Math.atan2(w[0] - b.x, w[1] - b.z) + gauss() * 0.12; p = clamp(Math.pow(clamp((Math.sqrt(2 * 3.9 * dd) - 1.2) / 16.3, 0.01, 1), 1 / 1.35) * (0.85 + Math.random() * 0.6), 0.05, 1); }
      else { a = Math.random() * TAU; p = 0.15 + Math.random() * 0.85; }
      m.top.push({ a: a, p: p, v: run(a, p) }); m.top.sort(function (x, y) { return x.v - y.v; }); if (m.top.length > 4) m.top.pop();
    }
    if (s.T < m.at || m.n < L.n) return null;
    // au moment de tirer, on revérifie le meilleur plan : les objets ont bougé
    var best = null; m.top.forEach(function (q) { var v = L.tol > 50 ? q.v : run(q.a, q.p); if (!best || v < best.v) best = { a: q.a, p: q.p, v: v }; });
    if (best.v > m.top[0].v + L.tol && s.T < m.at + 3) return null;
    if (best.v >= dq - 0.2 && m.n < L.n * 3 && s.T < m.at + 4) { L = { n: m.n + 6 }; m.n -= 6; return null; } // rien de bon : on cherche encore
    m.at = 0;
    return { t: 'tir', h: s.h, n: e[5], a: best.a + gauss() * (LV[lv] || LV.normal).a, p: clamp(best.p * (1 + gauss() * (LV[lv] || LV.normal).p), 0.04, 1) };
  }

  global.GolfCore = { DT: DT, BR: BR, WR: WR, LR: LR, CUP: CUP, MAXC: MAXC, TIME: TIME, VUE: VUE, RATE: RATE, TROUS: TROUS, TROU_IDS: TROU_IDS, PARCOURS: PARCOURS, PARC_IDS: PARC_IDS, OF: OF, SURP: SURP, SURP_IDS: SURP_IDS,
    hole: hole, planeY: planeY, topY: topY, inside: inside, flOff: flOff, cupAt: cupAt, blocX: blocX, portX: portX, windOn: windOn, canonTo: canonTo, floorAt: floorAt, newBall: newBall, copyBall: copyBall, step: step, shoot: shoot, speed: speed, sim: sim, canShoot: canShoot, mods: mods, field: field, dist: dist, way: way,
    create: create, startHole: startHole, input: input, tick: tick, leave: leave, snapshot: snapshot, order: order, ranks: ranks, total: total, awards: awards, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
