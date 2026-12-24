/* Turbo Baston — règles pures (sans DOM) : arènes, conduite des bolides, dégâts, gadgets, quatre modes, robots.
 * Conventions : sol = plan xz, cap h = atan2(vx, vz) ; droite de l'écran = +x, bas = +z ; le pouce donne la direction. */
(function (global) {
  'use strict';
  var C = {}, rand = Math.random;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrapA(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function r1(v) { return Math.round(v * 10) / 10; } function r2(v) { return Math.round(v * 100) / 100; }
  C.clamp = clamp; C.wrapA = wrapA;
  var R = 1.1, G = 24, MANCHES = 3, PRES1_S = 8.5, PRES_S = 5.5, CD_S = 3.2, RES_S = 6, RESF_S = 4.5, PTS = [10, 7, 5, 4, 3, 2, 1, 0];
  var K = C.K = { R: R, MANCHES: MANCHES, PRES1_S: PRES1_S, PRES_S: PRES_S, CD_S: CD_S, RES_S: RES_S, RESF_S: RESF_S, PTS: PTS, COL_S: 72, ELIM_S: 78, FOAM_S: 38, FOAM_D: 24, FERME_S: 14, COURSE_MAX: 100, DEAD_S: 2.2, TURBO_V: 23 };
  C.MODES = ['survie', 'elim', 'course', 'collecte'];
  C.MODE_N = { survie: 'Dernier debout', elim: 'Lanterne rouge', course: 'Rallye piégé', collecte: 'Chasse aux boulons' };
  C.MODE_T = { survie: 'Casse les autres et reste entier !', elim: 'À chaque gong, le plus petit score sort !', course: 'Passe les portes dans l’ordre !', collecte: 'Ramasse des boulons, dépose-les au coffre !' };

  /* ------------------------------ châssis ------------------------------ */
  C.CH = {
    puce: { n: 'La Puce', d: 'vive et légère', v: 15.6, acc: 1.12, turn: 1.1, hp: 95, m: 0.88, atk: 1 },
    buggy: { n: 'Le Buggy', d: 'bon partout', v: 15.35, acc: 1, turn: 1, hp: 100, m: 1, atk: 1 },
    pickup: { n: 'Le Pick-up', d: 'lourd et costaud', v: 14.9, acc: 0.95, turn: 0.95, hp: 106, m: 1.14, atk: 1 }
  };
  C.CHS = ['puce', 'buggy', 'pickup'];

  /* ------------------------------ arènes ------------------------------
   * positions multipliées par l'échelle (selon le nombre de joueurs), tailles fixes.
   * box [x, z, l, p, angle, hauteur, sorte] · rond [x, z, r, hauteur, sorte] · rampe [x, z, larg, long, cap, haut] · boost [x, z, cap]
   * trappe [x, z, r, période, ouverte, phase] · presse [x, z, r, période, phase] · tour [x, z, y, phase] · glisse [x, z, r] · tapis [x, z, hx, hz, vx, vz]
   * bumper [x, z, r] · bras [x, z, demi-longueur, période] · ressort [x, z] · canard [rx, rz, période, phase] · portes [x, z] · caisses [x, z] · coffre [x, z] */
  var ARENES = C.ARENES = {
    chambre: { n: 'La chambre', sous: 'Tapis de jeu', hx: 21, hz: 21, cut: 7,
      box: [[0, 0, 5, 5, 0, 3, 'cubes'], [-10.5, -9.5, 6, 2.4, 0.5, 1.5, 'livres'], [10.5, 9.5, 6, 2.4, 0.5, 1.5, 'livres'], [10.5, -9.5, 6.5, 1.1, -0.7, 1.1, 'crayon'], [-10.5, 9.5, 6.5, 1.1, -0.7, 1.1, 'crayon']],
      rond: [], rampe: [[0, -11.5, 5, 5, Math.PI / 2, 1.7], [0, 11.5, 5, 5, -Math.PI / 2, 1.7]], boost: [[-17, 0, Math.PI], [17, 0, 0]], tour: [[0, 0, 3.4, 0]],
      portes: [[14.5, -15], [16.5, 6], [6, 16.5], [-6, 5.5], [-14.5, 15], [-16.5, -6], [-6, -16.5], [6, -5.5]],
      caisses: [[-17.5, -9], [17.5, 9], [9, -17.5], [-9, 17.5], [-6.5, 0], [6.5, 0], [0, 17.5], [0, -17.5]], coffre: [[-12, 2], [12, -2], [3, 16.5], [-3, -16.5]] },
    bain: { n: 'La baignoire', sous: 'Attention au siphon', hx: 25, hz: 18, cut: 9,
      box: [[8.5, -9.5, 4.4, 2.5, 0.4, 1.3, 'savon'], [-8.5, 9.5, 4.4, 2.5, 0.4, 1.3, 'savon']],
      rond: [[-8.5, -9.5, 1.5, 4, 'flacon'], [8.5, 9.5, 1.5, 4, 'flacon'], [-20, 0, 1.2, 2, 'gobelet'], [20, 0, 1.2, 2, 'gobelet']],
      trappe: [[0, 0, 2.7, 7, 2.6, 0, 'siphon']], glisse: [[-11.5, 0, 5.2], [11.5, 0, 5.2]], canard: [[17, 13, 17, 0], [17, 13, 17, 8.5]], boost: [[0, -14.5, Math.PI / 2], [0, 14.5, -Math.PI / 2]],
      portes: [[17, -8], [18, 7], [9, 14.5], [0, 7], [-9, 14.5], [-18, 7], [-17, -8], [-7, -14.5], [0, -7], [7, -14.5]],
      caisses: [[-4.5, -4.5], [4.5, 4.5], [-15, 11], [15, -11], [-15, -11], [15, 11], [0, 10], [0, -10]], coffre: [[-15, 5], [15, -5], [5, 13], [-5, -13]] },
    atelier: { n: 'L’atelier', sous: 'Presses et trappes', hx: 22, hz: 20, cut: 4,
      box: [[-11, -12, 5.4, 2.6, 0, 2, 'outils'], [11, 12, 5.4, 2.6, 0, 2, 'outils']],
      rond: [[0, 0, 1.7, 2.6, 'pilier'], [11, -12, 1.6, 2.2, 'pot'], [-11, 12, 1.6, 2.2, 'pot']],
      presse: [[-9.5, 0, 2.5, 4.4, 0], [9.5, 0, 2.5, 4.4, 2.2]], trappe: [[0, -9.5, 2.4, 6, 2.2, 0, 'trappe'], [0, 9.5, 2.4, 6, 2.2, 3, 'trappe']],
      tapis: [[-18, 0, 2, 8, 0, -6.5], [18, 0, 2, 8, 0, 6.5]], tour: [[0, 0, 2.8, 0.6]], boost: [[0, -16.5, Math.PI / 2], [0, 16.5, -Math.PI / 2]],
      portes: [[16, -16], [18, 7], [5.5, 5], [6, 16.5], [-16, 16], [-18, -7], [-5.5, -5], [-6, -16.5]],
      caisses: [[-5, 5], [5, -5], [-16, -7], [16, 7], [15, -10], [-15, 10], [6, 13], [-6, -13]], coffre: [[-14, 6], [14, -6], [5.5, -15.5], [-5.5, 15.5]] },
    flipper: { n: 'Le flipper', sous: 'Ça rebondit de partout', hx: 19, hz: 24, cut: 9,
      box: [[-10, -15, 6, 1.1, 0.7, 1.4, 'rail'], [10, 15, 6, 1.1, 0.7, 1.4, 'rail']], rond: [],
      bumper: [[0, -11, 1.8], [0, 11, 1.8], [-9, 0, 1.8], [9, 0, 1.8]], bras: [[0, 0, 3.4, 4.6]], boost: [[-15.5, 3, Math.PI], [15.5, -3, 0]], ressort: [[-10, 12], [10, -12]], trappe: [[0, -19, 2, 6.5, 2.2, 0, 'trou'], [0, 19, 2, 6.5, 2.2, 3.2, 'trou']],
      portes: [[14, -13], [15, 9], [6, 6.5], [5, 17], [-8, 18], [-14, 13], [-15, -9], [-6, -6.5], [-5, -17], [8, -18]],
      caisses: [[-5, -5], [5, 5], [-14, -4], [14, 4], [-6, 15], [6, -15], [5, -6], [-5, 6]], coffre: [[-13, 6], [13, -6], [6, 12], [-6, -12]] }
  };
  C.IDS = Object.keys(ARENES);
  C.scale = function (n) { return [0.86, 0.86, 0.86, 0.88, 0.92, 0.96, 1, 1.05, 1.1][clamp(n, 0, 8)]; };

  var cache = {}, CELL = 1.5;
  C.arena = function (id, n) {
    var k = C.scale(n), key = id + k; if (cache[key]) return cache[key];
    var D = ARENES[id], A = { id: id, k: k, n: D.n, hx: D.hx * k, hz: D.hz * k, cut: D.cut * k, planes: [], fields: {} }, i;
    function P(l) { return (l || []).map(function (q) { var o = q.slice(); o[0] *= k; o[1] *= k; return o; }); }
    ['box', 'rond', 'rampe', 'boost', 'trappe', 'presse', 'tour', 'glisse', 'tapis', 'bumper', 'bras', 'ressort', 'portes', 'caisses', 'coffre'].forEach(function (q) { A[q] = P(D[q]); });
    A.canard = (D.canard || []).map(function (q) { return [q[0] * k, q[1] * k, q[2], q[3]]; });
    A.planes = [[1, 0, A.hx], [-1, 0, A.hx], [0, 1, A.hz], [0, -1, A.hz]];
    var s = Math.SQRT1_2, d = (A.hx + A.hz - A.cut) * s; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { A.planes.push([q[0] * s, q[1] * s, d]); });
    A.box.forEach(function (b) { b.c = Math.cos(b[4]); b.s = Math.sin(b[4]); });
    A.rampe.forEach(function (b) { b.c = Math.cos(b[4]); b.s = Math.sin(b[4]); });
    A.len = 0; for (i = 0; i < A.portes.length; i++) { var a = A.portes[i], b = A.portes[(i + 1) % A.portes.length]; A.len += Math.hypot(a[0] - b[0], a[1] - b[1]); }
    A.tours = clamp(Math.round(({ atelier: 860, flipper: 680, chambre: 480 }[id] || 600) / A.len), 3, 7);
    // grille de circulation des robots
    A.gx = Math.ceil(A.hx * 2 / CELL) + 1; A.gz = Math.ceil(A.hz * 2 / CELL) + 1; A.free = new Uint8Array(A.gx * A.gz);
    for (var gz = 0; gz < A.gz; gz++) for (var gx = 0; gx < A.gx; gx++) A.free[gz * A.gx + gx] = isFree(A, gx * CELL - A.hx, gz * CELL - A.hz) ? 1 : 0;
    return (cache[key] = A);
  };
  function isFree(A, x, z) {
    var m = 1.35, i, q; for (i = 0; i < 8; i++) { q = A.planes[i]; if (q[0] * x + q[1] * z > q[2] - m) return false; }
    for (i = 0; i < A.box.length; i++) { q = A.box[i]; var l = loc(q, x, z); if (Math.abs(l[0]) < q[2] / 2 + m && Math.abs(l[1]) < q[3] / 2 + m) return false; }
    for (i = 0; i < A.rampe.length; i++) { q = A.rampe[i]; l = loc(q, x, z); if (Math.abs(l[0]) < q[2] / 2 + m && Math.abs(l[1]) < q[3] / 2 + m) return false; }
    function c(L, ir, e) { return L.some(function (o) { return Math.hypot(x - o[0], z - o[1]) < o[ir] + e; }); }
    return !(c(A.rond, 2, m) || c(A.trappe, 2, 0.8) || c(A.presse, 2, 0.8) || c(A.bumper, 2, m) || c(A.bras, 2, 0.9));
  }
  function loc(b, x, z) { var dx = x - b[0], dz = z - b[1]; return [dx * b.c - dz * b.s, dx * b.s + dz * b.c]; }
  C.loc = loc; C.isFree = isFree;
  function cell(A, x, z) { return clamp(Math.round((z + A.hz) / CELL), 0, A.gz - 1) * A.gx + clamp(Math.round((x + A.hx) / CELL), 0, A.gx - 1); }
  function freeCell(A, x, z) { var c = cell(A, x, z); if (A.free[c]) return c; if (!A.near) A.near = {}; if (A.near[c] !== undefined) return A.near[c]; var p0 = cpos(A, c); x = p0[0]; z = p0[1]; var b = 1e9, bi = c; for (var i = 0; i < A.free.length; i++) if (A.free[i]) { var p = cpos(A, i), d = Math.hypot(p[0] - x, p[1] - z); if (d < b) { b = d; bi = i; } } return (A.near[c] = bi); }
  function cpos(A, i) { return [(i % A.gx) * CELL - A.hx, Math.floor(i / A.gx) * CELL - A.hz]; }
  C.snapFree = function (A, x, z) { return A.free[cell(A, x, z)] ? [x, z] : cpos(A, freeCell(A, x, z)); };
  // pour poser une voiture : le point exact doit être libre, pas seulement sa case
  C.snapSafe = function (A, x, z) { return isFree(A, x, z) ? [x, z] : cpos(A, freeCell(A, x, z)); };
  var N8 = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
  C.field = function (A, x, z) { // distances vers une cible (mises en cache)
    var t = freeCell(A, x, z); if (A.fields[t]) return A.fields[t];
    var F = new Uint16Array(A.free.length).fill(65535), Q = [t], h = 0; F[t] = 0;
    while (h < Q.length) { var c = Q[h++], cx = c % A.gx, cz = (c - cx) / A.gx, d = F[c]; for (var i = 0; i < 8; i++) { var nx = cx + N8[i][0], nz = cz + N8[i][1]; if (nx < 0 || nz < 0 || nx >= A.gx || nz >= A.gz) continue; var n = nz * A.gx + nx; if (!A.free[n] || (i > 3 && (!A.free[cz * A.gx + nx] || !A.free[nz * A.gx + cx]))) continue; if (d + N8[i][2] < F[n]) { F[n] = d + N8[i][2]; Q.push(n); } } }
    return (A.fields[t] = F);
  };
  C.sees = function (A, x0, z0, x1, z1) { var d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.8); for (var i = 1; i < n; i++) if (!A.free[cell(A, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)]) return false; return true; };
  C.route = function (A, x, z, tx, tz) { // prochain point à viser pour rejoindre (tx, tz) en contournant les obstacles
    if (C.sees(A, x, z, tx, tz)) return [tx, tz];
    var F = C.field(A, tx, tz), c = freeCell(A, x, z), best = cpos(A, c);
    for (var s = 0; s < 9; s++) { var cx = c % A.gx, cz = (c - cx) / A.gx, bn = -1, bd = F[c]; for (var i = 0; i < 8; i++) { var nx = cx + N8[i][0], nz = cz + N8[i][1]; if (nx < 0 || nz < 0 || nx >= A.gx || nz >= A.gz) continue; var n = nz * A.gx + nx; if (F[n] < bd) { bd = F[n]; bn = n; } } if (bn < 0) break; c = bn; var p = cpos(A, c); if (s && !C.sees(A, x, z, p[0], p[1])) break; best = p; }
    return best;
  };

  /* pièges : tout est calculé d'après l'heure de la manche, donc identique chez tout le monde */
  C.trou = function (q, t) { var u = (t + q[5]) % q[3]; return u < q[4] ? (u < 0.25 ? u / 0.25 : u > q[4] - 0.25 ? (q[4] - u) / 0.25 : 1) : 0; }; // 0 fermée → 1 ouverte
  C.trouSoon = function (q, t, d) { return C.trou(q, t) > 0 || C.trou(q, t + d) > 0 || C.trou(q, t + d / 2) > 0; };
  C.presse = function (q, t) { var u = (t + q[4]) % q[3], b = q[3] - 1.1; return u < b ? 0 : u < b + 0.14 ? (u - b) / 0.14 : u < b + 0.6 ? 1 : 1 - (u - b - 0.6) / 0.5; }; // 0 levée → 1 au sol
  C.presseSoon = function (q, t, d) { var u = (t + q[4]) % q[3]; return u > q[3] - 1.1 - d; };
  C.canard = function (q, t) { var a = (t + q[3]) / q[2] * Math.PI * 2; return [Math.cos(a) * q[0], Math.sin(a) * q[1], Math.atan2(-Math.sin(a) * q[0], Math.cos(a) * q[1])]; };
  C.bras = function (q, t) { return t / q[3] * Math.PI * 2; };

  /* ------------------------------ conduite (partagée hôte / prédiction) ------------------------------ */
  function hauteur(A, x, z, t) {
    for (var i = 0; i < A.trappe.length; i++) { var q = A.trappe[i]; if (C.trou(q, t) > 0.6 && Math.hypot(x - q[0], z - q[1]) < q[2] - 0.35) return -99; }
    for (i = 0; i < A.rampe.length; i++) { q = A.rampe[i]; var l = loc(q, x, z); if (Math.abs(l[0]) < q[2] / 2 && Math.abs(l[1]) < q[3] / 2) return q[5] * (l[1] / q[3] + 0.5); }
    return 0;
  }
  C.hauteur = hauteur;
  var hit = { vn: 0, nx: 0, nz: 0, k: '' };
  function push(c, nx, nz, pen, e) { c.x += nx * pen; c.z += nz * pen; var vn = -(c.vx * nx + c.vz * nz); if (vn > 0) { c.vx += nx * vn * (1 + e); c.vz += nz * vn * (1 + e); if (vn > hit.vn) { hit.vn = vn; hit.nx = nx; hit.nz = nz; } } }
  C.step = function (A, c, ix, iz, on, t, dt) {
    var H = C.CH[c.ch] || C.CH.buggy, mg = Math.min(1, Math.hypot(ix, iz)), i, q, l; hit.vn = 0; hit.k = '';
    if (c.stun > 0) { c.stun -= dt; mg = 0; on = 0; }
    var sh = Math.sin(c.h), ch = Math.cos(c.h), f = c.vx * sh + c.vz * ch, s = c.vx * ch - c.vz * sh, grip = 6, slow = c.glue > 0 ? 0.5 : 1;
    if (!c.air) for (i = 0; i < A.glisse.length; i++) { q = A.glisse[i]; if (Math.hypot(c.x - q[0], c.z - q[1]) < q[2]) { grip = 1; } }
    if (!on) c.tl = 0; var tu = on && c.tb > 0 && !c.tl && mg > 0.1; if (tu) { c.tb -= dt * 0.55; if (c.tb <= 0) { c.tb = 0; c.tl = 1; } }
    c.tu = tu ? 1 : 0;
    if (mg > 0.12) {
      var d = wrapA(Math.atan2(ix, iz) - c.h), rate = 5.4 * H.turn * (0.6 + 0.4 * Math.min(1, Math.abs(f) / 7)) * (c.air ? 0.4 : 1);
      c.w += (clamp(d * 7, -rate, rate) - c.w) * Math.min(1, dt * 14); c.h = wrapA(c.h + c.w * dt); sh = Math.sin(c.h); ch = Math.cos(c.h); f = c.vx * sh + c.vz * ch; s = c.vx * ch - c.vz * sh; // la vitesse garde sa direction : c'est ça, la glisse
      var al = Math.max(0.15, Math.cos(d)), top = (tu || c.bst > 0 ? K.TURBO_V : H.v) * slow * Math.max(0.35, mg) * (0.45 + 0.55 * al);
      if (!c.air) { if (f < top) f += Math.min(top - f, (tu || c.bst > 0 ? 46 : 25) * H.acc * al * dt); else f += (top - f) * Math.min(1, dt * 2.2); }
      if (tu) grip *= 0.8;
    } else { c.w *= Math.exp(-6 * dt); if (c.stun > 0) { c.h = wrapA(c.h + 9 * dt * (c.sg || 1)); sh = Math.sin(c.h); ch = Math.cos(c.h); f = c.vx * sh + c.vz * ch; s = c.vx * ch - c.vz * sh; } if (!c.air) f *= Math.exp(-(c.stun > 0 ? 1.6 : 1.9) * dt); }
    if (c.air) grip = 0.2; if (c.stun > 0) grip = 1.6;
    if (c.bst > 0) c.bst -= dt;
    var s0 = s; s *= Math.exp(-grip * dt); if (mg > 0.12 && !c.air) f += Math.abs(s0 - s) * 0.9;
    c.dr = !c.air && Math.abs(s) > 3.5 && mg > 0.3 && c.stun <= 0 ? 1 : 0;
    if (!tu) c.tb = Math.min(1, c.tb + dt * (0.075 + (c.dr ? 0.42 : 0)));
    sh = Math.sin(c.h); ch = Math.cos(c.h); c.vx = sh * f + ch * s; c.vz = ch * f - sh * s;
    var mx = c.vx, mz = c.vz;
    if (!c.air) { for (i = 0; i < A.tapis.length; i++) { q = A.tapis[i]; if (Math.abs(c.x - q[0]) < q[2] && Math.abs(c.z - q[1]) < q[3]) { mx += q[4]; mz += q[5]; } }
      for (i = 0; i < A.trappe.length; i++) { q = A.trappe[i]; if (q[6] === 'siphon' && C.trou(q, t) > 0) { var ex = q[0] - c.x, ez = q[1] - c.z, ed = Math.hypot(ex, ez); if (ed < 8 && ed > 0.3) { var pu = 6.5 * (1 - ed / 8); mx += ex / ed * pu - ez / ed * pu * 0.5; mz += ez / ed * pu + ex / ed * pu * 0.5; } } } }
    var ox = c.x, oz = c.z; c.x += mx * dt; c.z += mz * dt;
    for (i = 0; i < 8; i++) { q = A.planes[i]; var pen = q[0] * c.x + q[1] * c.z - (q[2] - R); if (pen > 0) push(c, -q[0], -q[1], pen, 0.4); }
    for (i = 0; i < A.box.length; i++) { q = A.box[i]; if (c.y > q[5] - 0.25) continue; l = loc(q, c.x, c.z); var hw = q[2] / 2, hd = q[3] / 2, px = clamp(l[0], -hw, hw), pz = clamp(l[1], -hd, hd), dx = l[0] - px, dz = l[1] - pz, dd = Math.hypot(dx, dz); if (dd >= R) continue;
      if (dd < 1e-4) { if (hw - Math.abs(l[0]) < hd - Math.abs(l[1])) { dx = l[0] < 0 ? -1 : 1; dz = 0; pen = hw - Math.abs(l[0]) + R; } else { dx = 0; dz = l[1] < 0 ? -1 : 1; pen = hd - Math.abs(l[1]) + R; } } else { dx /= dd; dz /= dd; pen = R - dd; }
      push(c, dx * q.c + dz * q.s, -dx * q.s + dz * q.c, pen, 0.4); }
    for (i = 0; i < A.rond.length; i++) { q = A.rond[i]; if (c.y > q[3] - 0.25) continue; ronde(c, q[0], q[1], q[2], 0.4); }
    for (i = 0; i < A.bumper.length; i++) { q = A.bumper[i]; if (c.y > 1.8) continue; if (ronde(c, q[0], q[1], q[2], 0.2)) { hit.k = 'bumper'; hit.i = i; var bx = (c.x - q[0]) / (q[2] + R), bz = (c.z - q[1]) / (q[2] + R), bv = c.vx * bx + c.vz * bz; if (bv < 19) { c.vx += bx * (19 - bv); c.vz += bz * (19 - bv); } } }
    for (i = 0; i < A.bras.length; i++) { q = A.bras[i]; if (c.y > 1.4) continue; var an = C.bras(q, t), ax = Math.sin(an), az = Math.cos(an), u = clamp((c.x - q[0]) * ax + (c.z - q[1]) * az, -q[2], q[2]); if (ronde(c, q[0] + ax * u, q[1] + az * u, 0.55, 0.3)) { var wv = u * Math.PI * 2 / q[3] * 1.6; c.vx += az * wv; c.vz -= ax * wv; hit.k = 'bras'; } }
    for (i = 0; i < A.canard.length; i++) { q = C.canard(A.canard[i], t); if (c.y < 2 && ronde(c, q[0], q[1], 1.5, 0.7)) { hit.k = 'canard'; hit.i = i; } }
    // plaques et ressorts
    if (!c.air) {
      for (i = 0; i < A.boost.length; i++) { q = A.boost[i]; if (c.bst < 0.3 && c.vx * Math.sin(q[2]) + c.vz * Math.cos(q[2]) > -0.5 && Math.hypot(c.x - q[0], c.z - q[1]) < 1.9) { c.bst = 0.8; c.vx = c.vx * 0.3 + Math.sin(q[2]) * 23; c.vz = c.vz * 0.3 + Math.cos(q[2]) * 23; c.pop = 1; } }
      for (i = 0; i < A.ressort.length; i++) { q = A.ressort[i]; if (Math.hypot(c.x - q[0], c.z - q[1]) < 1.7) { c.vy = 11; c.air = 1; c.y += 0.05; c.pop = 2; var rv = Math.hypot(c.vx, c.vz); if (rv < 8) { var ra = mg > 0.12 ? Math.atan2(ix, iz) : c.h; c.vx = Math.sin(ra) * 8; c.vz = Math.cos(ra) * 8; } } }
    }
    // hauteur
    var gy = hauteur(A, c.x, c.z, t);
    if (c.air) { c.vy -= G * dt; c.y += c.vy * dt; if (gy > -50 && c.y <= gy && c.vy <= 0 && c.y > -1) { c.land = Math.min(1, -c.vy / 12); c.y = gy; c.vy = 0; c.air = 0; } }
    else if (gy < -50) { c.air = 1; c.vy = -2; }
    else if (gy - c.y > 0.55) { c.x = ox; c.z = oz; c.vx *= -0.4; c.vz *= -0.4; hit.vn = Math.max(hit.vn, 6); }
    else { var vy = (gy - c.y) / dt; if (gy < c.y - 0.12) { c.air = 1; c.vy = clamp(c.vyp || 0, 0, 8.5); } else { c.vyp = vy; c.y = gy; } if (gy === 0) c.vyp = 0; }
    if (c.glue > 0) c.glue -= dt; if (c.inv > 0) c.inv -= dt;
    c.wall = Math.max(c.wall || 0, hit.k ? 0 : hit.vn); if (hit.k) { c.hk = hit.k; c.hi = hit.i || 0; }
  };
  function ronde(c, x, z, r, e) { var dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz) || 0.01; if (d >= r + R) return false; push(c, dx / d, dz / d, r + R - d, e); return true; }

  /* ------------------------------ gadgets ------------------------------ */
  C.ITEMS = ['ventouses', 'canard', 'bulle', 'klaxon', 'aimant', 'grappin', 'ressort', 'slime'];
  C.ITEM_N = { ventouses: 'Lance-ventouses', canard: 'Canard piégé', bulle: 'Bulle blindée', klaxon: 'Méga klaxon', aimant: 'Super aimant', grappin: 'Grappin yoyo', ressort: 'Ressort à pattes', slime: 'Pot de slime' };
  C.pick = function (f, r) { // f = 0 en tête … 1 dernier
    var w = { ventouses: 14 + 8 * f, canard: 20 - 8 * f, bulle: 18 - 6 * f, klaxon: 13, aimant: 8 + 6 * f, grappin: 8 + 9 * f, ressort: 10, slime: 16 - 7 * f }, t = 0, k; for (k in w) t += w[k]; r = (r === undefined ? rand() : r) * t; for (k in w) { r -= w[k]; if (r <= 0) return k; } return 'klaxon';
  };
  var EK = C.EK = { canard: 0, slime: 1, cle: 2, boulon: 3, or: 4 }, SK = C.SK = { ventouse: 0, mousse: 1, eau: 2 };

  /* ------------------------------ hôte ------------------------------ */
  C.hostInit = function (players, opts) {
    opts = opts || {};
    var plan = [], ms = shuffle(C.MODES), as = shuffle(C.IDS), i, nb = opts.mode === 'survie' ? MANCHES + 1 : MANCHES; // les manches de survie sont plus courtes
    for (i = 0; i < nb; i++) plan.push([C.MODES.indexOf(opts.mode) >= 0 ? opts.mode : ms[i], C.IDS.indexOf(opts.arene) >= 0 ? opts.arene : as[i]]);
    var st = { T: 0, ph: 'pres', t: 0, acc: 0, man: 0, plan: plan, n0: players.length, cars: [], ev: [], evN: 0, nid: 1, over: false };
    players.forEach(function (p, i) { st.cars.push({ pid: p.pid, human: !p.bot, ch: C.CHS[Math.floor(rand() * 3)], tot: 0, last: 9, ix: 0, iz: 0, on: 0 }); });
    startManche(st); return st;
  };
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function startManche(st) {
    var P = st.plan[st.man], n = st.cars.length, i; st.mode = P[0]; var A = st.A = C.arena(P[1], st.n0);
    st.ph = 'pres'; st.t = 0; st.rt = 0; st.acc = 0; st.shots = []; st.ents = []; st.links = []; st.res = null; st.out = 0; st.first = 0; st.close = 0; st.foam = 0; st.gong = st.mode === 'elim' ? K.ELIM_S / Math.max(1, n - 1) : 0; st.gongT = st.gong; st.cof = 0; st.cofT = 18; st.keyT = 6; st.tourT = A.tour.map(function (q) { return 2 + q[3]; });
    st.boites = A.caisses.map(function (q, k) { return k < 3 + Math.ceil(n * 0.7) ? 0 : -1; });
    // départ : grille devant la première porte (course) ou cercle face au centre
    var order = st.cars.slice(); if (st.man) order.sort(function (a, b) { return a.tot - b.tot; }); else order = shuffle(order);
    var spots = [], g0 = A.portes[0], gl = A.portes[A.portes.length - 1], dx = g0[0] - gl[0], dz = g0[1] - gl[1], dl = Math.hypot(dx, dz);
    if (st.mode === 'course') { var L = []; for (i = 0; i < A.free.length; i++) if (A.free[i]) { var p = cpos(A, i), al = ((g0[0] - p[0]) * dx + (g0[1] - p[1]) * dz) / dl, la = Math.abs((g0[0] - p[0]) * dz - (g0[1] - p[1]) * dx) / dl; if (al > 4.6) L.push([al + la * 1.1 + (al > dl + 6 ? 50 : 0), p]); } L.sort(function (a, b) { return a[0] - b[0]; }); L.forEach(function (q) { if (spots.length < n && spots.every(function (s) { return Math.hypot(s[0] - q[1][0], s[1] - q[1][1]) > 2.7; })) spots.push(q[1]); }); }
    else for (i = 0; i < n; i++) { var a = (i + 0.5) / n * Math.PI * 2, sp = C.snapSafe(A, Math.sin(a) * A.hx * 0.74, Math.cos(a) * A.hz * 0.74); for (var tr = 0; tr < 12 && spots.some(function (s) { return Math.hypot(s[0] - sp[0], s[1] - sp[1]) < 3; }); tr++) sp = C.snapSafe(A, Math.sin(a + tr * 0.2) * A.hx * (0.74 - tr * 0.02), Math.cos(a + tr * 0.2) * A.hz * 0.7); spots.push(sp); }
    order.forEach(function (c, k) {
      var s = spots[k] || [0, 0], nx = C.route(A, s[0], s[1], st.mode === 'course' ? g0[0] : 0, st.mode === 'course' ? g0[1] : 0);
      reset(c, s[0], s[1], Math.atan2(nx[0] - s[0], nx[1] - s[1])); c.inv = 0; c.item = ''; c.rl = 0; c.sc = 0; c.bag = 0; c.kos = 0; c.dmg = 0; c.drone = 0; c.place = 0; c.gate = 0; c.lap = 0; c.fin = 0; c.dead = 0; c.cd = 0; c.on = 0; c.by = ''; c.byT = 0;
    });
    if (st.mode === 'collecte') for (i = 0; i < 9 + n * 2; i++) boulon(st);
  }
  function reset(c, x, z, h) { c.x = x; c.z = z; c.y = 0; c.vy = 0; c.vx = c.vz = 0; c.h = h; c.w = 0; c.hp = C.CH[c.ch].hp; c.tb = 0.5; c.tl = 0; c.tu = 0; c.dr = 0; c.stun = 0; c.sg = 1; c.glue = 0; c.bst = 0; c.air = 0; c.bul = 0; c.mag = 0; c.inv = 1.6; c.wall = 0; c.hk = ''; c.pop = 0; c.land = 0; c.hc = 0; c.stk = 0; c.sx = x; c.sz = z; c.vyp = 0; }
  function ev(st, k, pid, x) { st.ev.push([++st.evN, k, pid || '', x === undefined ? '' : x]); if (st.ev.length > 14) st.ev.shift(); }
  function car(st, pid) { for (var i = 0; i < st.cars.length; i++) if (st.cars[i].pid === pid) return st.cars[i]; return null; }
  function live(c) { return !c.drone && !(c.dead > 0) && !c.fin; }
  function ent(st, k, x, z, o) { var e = { id: st.nid++, k: k, x: x, z: z, own: '', arm: 0, life: 99 }; for (var q in (o || {})) e[q] = o[q]; st.ents.push(e); if (st.ents.length > 46) st.ents.shift(); return e; }
  function spot(st, r) { var A = st.A, x, z, t = 0; do { x = (rand() * 2 - 1) * A.hx; z = (rand() * 2 - 1) * A.hz; } while ((!A.free[cell(A, x, z)] || (r && Math.hypot(x, z) > r)) && ++t < 80); return C.snapSafe(A, x, z); }
  function boulon(st, x, z) { var p = x === undefined ? spot(st) : C.snapSafe(st.A, x, z), or = x === undefined && rand() < 0.1; ent(st, or ? 'or' : 'boulon', p[0], p[1], { arm: x === undefined ? 0 : 0.6 }); }
  function spill(st, c, n) { n = Math.min(n, c.bag); if (n <= 0) return; c.bag -= n; for (var i = 0; i < n && i < 10; i++) { var a = rand() * 6.28, d = 1.8 + rand() * 2.6; boulon(st, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d); } ev(st, 'perd', c.pid, n); }

  /* dégâts : la bulle bloque tout ; le dernier à avoir touché gagne le K.-O. */
  function hurt(st, c, d, by, kind, soft) {
    if (!live(c) || c.inv > 0 || d <= 0 || st.ph !== 'run') return 0;
    if (c.bul > 0) { ev(st, 'pare', c.pid); return 0; }
    if (st.mode === 'survie' && kind !== 'bain') d *= 0.42; // manches plus longues
    d = Math.min(d, soft ? c.hp - 1 : c.hp); if (d <= 0) return 0; c.hp -= d;
    var o = by && by !== c.pid ? car(st, by) : null; if (o) { c.by = by; c.byT = 5; o.dmg += d; if (st.mode === 'elim' && !o.drone) o.sc += d; }
    if (d >= 3) ev(st, 'aie', c.pid, [kind, Math.round(d), o ? o.pid : '']);
    if (st.mode === 'collecte' && d >= 8 && c.bag) spill(st, c, Math.ceil(c.bag * 0.4));
    if (c.hp <= 0.01) ko(st, c);
    return d;
  }
  function ko(st, c) {
    var o = c.byT > 0 ? car(st, c.by) : null; c.hp = 0; c.item = ''; c.rl = 0; c.mag = 0; c.tu = 0;
    ev(st, 'ko', c.pid, [o ? o.pid : '', r1(c.x), r1(c.z)]); if (o) { o.kos++; if (st.mode === 'elim' && !o.drone) o.sc += 15; }
    if (st.mode === 'collecte') spill(st, c, c.bag);
    if (st.mode === 'survie') st.dying.push(c); else c.dead = K.DEAD_S;
    st.links = st.links.filter(function (l) { return l.a !== c.pid && l.b !== c.pid; });
  }
  function toDrone(st, c, place) { c.place = place; c.drone = 1; c.dead = 0; c.y = 4.5; c.vx = c.vz = 0; c.cd = 1.5; c.stun = 0; c.item = ''; c.inv = 0; c.bul = c.mag = 0; ev(st, 'sort', c.pid, place); }
  function respawn(st, c) {
    var A = st.A, p, h; if (st.mode === 'course') { var g = A.portes[(c.gate + A.portes.length - 1) % A.portes.length], n = A.portes[c.gate]; p = c.gate || c.lap ? C.snapSafe(A, g[0], g[1]) : C.snapSafe(A, c.sx, c.sz); var r = C.route(A, p[0], p[1], n[0], n[1]); h = Math.atan2(r[0] - p[0], r[1] - p[1]); }
    else { var b = -1; for (var i = 0; i < 8; i++) { var q = spot(st, st.foam || 0), m = 99; st.cars.forEach(function (o) { if (o !== c && live(o)) m = Math.min(m, Math.hypot(o.x - q[0], o.z - q[1])); }); if (m > b) { b = m; p = q; } } h = Math.atan2(-p[0], -p[1]); }
    var hp = c.hp; reset(c, p[0], p[1], h); if (hp > 0) c.hp = hp; c.dead = 0; ev(st, 'retour', c.pid);
  }

  function use(st, c) {
    var it = c.item, sh = Math.sin(c.h), ch = Math.cos(c.h); c.item = ''; ev(st, 'util', c.pid, it);
    if (it === 'ventouses') [-0.16, 0, 0.16].forEach(function (a) { st.shots.push({ id: st.nid++, k: 'ventouse', x: c.x + sh * 1.6, z: c.z + ch * 1.6, y: c.y + 0.8, vx: Math.sin(c.h + a) * 30, vz: Math.cos(c.h + a) * 30, vy: 0, own: c.pid, life: 0.95 }); });
    else if (it === 'canard') { var p = [c.x - sh * 2.4, c.z - ch * 2.4]; ent(st, 'canard', p[0], p[1], { own: c.pid, arm: 0.8, life: 22 }); }
    else if (it === 'bulle') c.bul = 5;
    else if (it === 'klaxon') onde(st, c, 8.5, 9, 'klaxon');
    else if (it === 'aimant') c.mag = 3.2;
    else if (it === 'slime') { for (var i = 0; i < 3; i++) ent(st, 'slime', c.x - sh * (2.6 + i * 2.2), c.z - ch * (2.6 + i * 2.2), { own: c.pid, arm: 0.6, life: 11 }); }
    else if (it === 'ressort') { c.vy = 10.5; c.air = 1; c.y += 0.05; c.saut = 1; c.vx += sh * 5; c.vz += ch * 5; }
    else if (it === 'grappin') { var b = null, bd = 17; st.cars.forEach(function (o) { if (o === c || !live(o)) return; var d = Math.hypot(o.x - c.x, o.z - c.z), a = Math.abs(wrapA(Math.atan2(o.x - c.x, o.z - c.z) - c.h)); if (a < 0.75 && d + a * 5 < bd) { bd = d + a * 5; b = o; } }); if (b) st.links.push({ a: c.pid, b: b.pid, t: 1 }); else c.bst = 0.9; }
  }
  function onde(st, c, rad, dmg, kind) {
    ev(st, 'onde', c.pid, [r1(c.x), r1(c.z), rad]);
    st.cars.forEach(function (o) { if (o === c || !live(o)) return; var dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz) || 0.1; if (d > rad) return; var f = 1 - d / rad * 0.6; if (o.bul <= 0) { o.vx += dx / d * 21 * f; o.vz += dz / d * 21 * f; } hurt(st, o, dmg * f, c.pid, kind); });
    st.ents = st.ents.filter(function (e) { return e.k !== 'canard' || Math.hypot(e.x - c.x, e.z - c.z) > rad; });
  }

  C.hostInput = function (st, pid, m) { if (m && m.t !== 'mv' && (m.t !== 'in' || m.g)) st.snk = '';
    var c = car(st, pid); if (!c || !m || typeof m !== 'object' || st.over) return;
    function mv() { var x = +m.x, z = +m.z; if (!isFinite(x) || !isFinite(z)) x = z = 0; var l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } c.ix = x; c.iz = z; }
    if (m.t === 'mv') mv();
    else if (m.t === 'in') { mv(); c.on = m.b === 1 ? 1 : 0; if (m.g === 1) gadget(st, c); }
    else if (m.t === 'bt' && m.id === 'turbo') c.on = m.d === 1 ? 1 : 0;
    else if (m.t === 'bt' && m.id === 'gadget' && m.d === 1) gadget(st, c);
    else if (m.t === 'ch' && typeof m.k === 'string' && C.CHS.indexOf(m.k) >= 0 && st.ph === 'pres' && st.man === 0) { c.ch = m.k; c.hp = C.CH[m.k].hp; }
  };
  function gadget(st, c) {
    if (st.ph !== 'run' || c.fin || c.dead > 0) return;
    if (c.drone) { if (c.cd > 0) return; c.cd = 3; st.shots.push({ id: st.nid++, k: 'eau', x: c.x, z: c.z, y: 4, vx: c.vx * 0.35, vz: c.vz * 0.35, vy: 0, own: c.pid, life: 3 }); ev(st, 'util', c.pid, 'eau'); return; }
    if (c.item && c.rl <= 0 && c.stun <= 0) use(st, c);
  }
  C.hostLeave = function (st, pid) { st.snk = ''; st.cars = st.cars.filter(function (c) { return c.pid !== pid; }); st.links = st.links.filter(function (l) { return l.a !== pid && l.b !== pid; }); st.left = 1; };
  C.hostConn = function (st, pid, on) { st.snk = ''; var c = car(st, pid); if (c && !on) { c.ix = c.iz = 0; c.on = 0; } };

  /* classement en direct selon le mode (valeur affichée incluse) */
  C.score = function (st, c) { var A = st.A; if (st.mode === 'survie') return c.drone ? -c.place : c.hp; if (st.mode === 'elim') return c.drone ? -c.place : c.sc; if (st.mode === 'collecte') return c.sc; if (c.fin) return 1e4 - c.fin; var g = A.portes[c.gate], p = A.portes[(c.gate + A.portes.length - 1) % A.portes.length]; return c.lap * A.portes.length + c.gate + clamp(1 - Math.hypot(g[0] - c.x, g[1] - c.z) / (Math.hypot(g[0] - p[0], g[1] - p[1]) + 4), 0, 0.99); };
  function ranked(st) { return st.cars.slice().sort(function (a, b) { return C.score(st, b) - C.score(st, a); }); }

  function physics(st, dt) {
    var A = st.A, cs = st.cars, n = cs.length, i, j, c, o, q; st.rt += dt; st.dying = [];
    for (i = 0; i < n; i++) {
      c = cs[i]; if (c.byT > 0) c.byT -= dt; if (c.hc > 0) c.hc -= dt;
      if (c.drone) { if (c.cd > 0) c.cd -= dt; c.vx += (c.ix * 14 - c.vx) * Math.min(1, dt * 5); c.vz += (c.iz * 14 - c.vz) * Math.min(1, dt * 5); c.x = clamp(c.x + c.vx * dt, -A.hx, A.hx); c.z = clamp(c.z + c.vz * dt, -A.hz, A.hz); if (Math.hypot(c.vx, c.vz) > 1) c.h = Math.atan2(c.vx, c.vz); continue; }
      if (c.dead > 0) { c.dead -= dt; if (c.dead <= 0) { c.hp = 0; respawn(st, c); } continue; }
      if (c.fin) { c.ix = c.iz = 0; c.on = 0; }
      var a0 = c.air; C.step(A, c, c.ix, c.iz, c.on, st.rt, dt);
      if (c.y < -4) { hurt(st, c, 20, '', 'trou'); if (c.dead > 0 || st.dying.indexOf(c) >= 0) continue; c.vx = c.vz = 0; respawn(st, c); continue; }
      if (c.pop) { ev(st, c.pop === 1 ? 'plaque' : 'hop', c.pid); c.pop = 0; }
      if (c.hk) { if (c.hc <= 0) { ev(st, c.hk, c.pid, c.hi); c.hc = 0.3; } c.hk = ''; }
      if (c.wall > 0) { if (c.wall > 11 && c.hc <= 0) { hurt(st, c, (c.wall - 9) * 0.45, c.byT > 3.5 ? c.by : '', 'mur', true); c.hc = 0.35; } c.wall = 0; }
      if (a0 && !c.air && c.saut) { c.saut = 0; onde(st, c, 5.5, 14, 'ressort'); } 
      if (c.bul > 0) c.bul -= dt;
      if (c.mag > 0) { c.mag -= dt; for (j = 0; j < n; j++) { o = cs[j]; if (o === c || !live(o) || o.bul > 0) continue; var mx = c.x - o.x, mz = c.z - o.z, md = Math.hypot(mx, mz); if (md < 12 && md > 1) { o.vx += mx / md * 34 * dt; o.vz += mz / md * 34 * dt; } } }
      // presse
      for (j = 0; j < A.presse.length; j++) { q = A.presse[j]; var pv = C.presse(q, st.rt); if (pv > 0.6 && Math.hypot(c.x - q[0], c.z - q[1]) < q[2] + 0.3 && c.y < 2) { if (C.presse(q, st.rt - dt * 1.5) <= 0.6 || c.inv <= 0) { if (hurt(st, c, 24, '', 'presse')) { c.stun = 0.8; c.inv = Math.max(c.inv, 1); c.plat = 1; } } if (live(c)) ronde(c, q[0], q[1], q[2], 0.2); } }
      if (c.rl > 0) { c.rl -= dt; if (c.rl <= 0) { c.rl = 0; c.item = c.next; ev(st, 'recu', c.pid, c.item); } }
      // jamais coincé : la main du géant le repose
      if (Math.hypot(c.ix, c.iz) > 0.5 && !c.fin) { if (Math.hypot(c.x - c.sx, c.z - c.sz) > 1.6) { c.sx = c.x; c.sz = c.z; c.stk = 0; } else { c.stk += dt; if (c.stk > 3.5) { c.stk = 0; respawn(st, c); } } } else c.stk = 0;
    }
    // voitures entre elles : ça dépend de la vitesse ET de l'angle
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      c = cs[i]; o = cs[j]; if (!live(c) || !live(o) || Math.abs(c.y - o.y) > 1.3) continue;
      var dx = o.x - c.x, dz = o.z - c.z, d2 = dx * dx + dz * dz; if (d2 > 4 * R * R || d2 < 1e-6) continue;
      var d = Math.sqrt(d2), nx = dx / d, nz = dz / d, mc = C.CH[c.ch].m * (c.bul > 0 ? 2.5 : 1), mo = C.CH[o.ch].m * (o.bul > 0 ? 2.5 : 1), wc = mo / (mc + mo), wo = 1 - wc, ov = 2 * R - d;
      c.x -= nx * ov * wc; c.z -= nz * ov * wc; o.x += nx * ov * wo; o.z += nz * ov * wo;
      var vc = c.vx * nx + c.vz * nz, vo = -(o.vx * nx + o.vz * nz), rv = vc + vo; if (rv <= 0) continue;
      var im = rv * 1.55 + 2; c.vx -= nx * im * wc; c.vz -= nz * im * wc; o.vx += nx * im * wo; o.vz += nz * im * wo;
      if (rv > 5) { choc(st, c, o, nx, nz, vc, rv); choc(st, o, c, -nx, -nz, vo, rv); ev(st, 'choc', c.pid, [o.pid, Math.round(rv)]); }
      if (c.mag > 0 && o.hc <= 0) { hurt(st, o, 9, c.pid, 'aimant'); o.hc = 0.6; } if (o.mag > 0 && c.hc <= 0) { hurt(st, c, 9, o.pid, 'aimant'); c.hc = 0.6; }
    }
    // grappins
    st.links = st.links.filter(function (l) { l.t -= dt; var a = car(st, l.a), b = car(st, l.b); if (!a || !b || !live(a) || !live(b) || l.t <= 0) return false; var x = a.x - b.x, z = a.z - b.z, dd = Math.hypot(x, z) || 1; if (dd < 2.7) { hurt(st, b, 13, a.pid, 'grappin'); b.stun = Math.max(b.stun, 0.5); return false; } var f = b.bul > 0 ? 0 : 75 * dt; b.vx += x / dd * f; b.vz += z / dd * f; a.vx -= x / dd * 22 * dt; a.vz -= z / dd * 22 * dt; return true; });
    projectiles(st, dt); objets(st, dt); 
    // tourelles à mousse
    A.tour.forEach(function (q, k) { st.tourT[k] -= dt; if (st.tourT[k] > 0) return; st.tourT[k] = 2.3; var b = null, bd = 19; cs.forEach(function (o) { if (!live(o) || o.inv > 0) return; var d = Math.hypot(o.x - q[0], o.z - q[1]); if (d > 3.6 && d < bd) { bd = d; b = o; } }); if (!b) return; var tt = bd / 17, tx = b.x + b.vx * tt * 0.6 - q[0], tz = b.z + b.vz * tt * 0.6 - q[1], dd = Math.hypot(tx, tz) || 1; st.shots.push({ id: st.nid++, k: 'mousse', x: q[0], z: q[1], y: q[2], vx: tx / dd * 17, vz: tz / dd * 17, vy: (0.6 - q[2]) / (dd / 17) + G * 0.35 * dd / 34, own: '', life: 3 }); ev(st, 'tir', '', k); });
    if (st.dying.length) { var al = cs.filter(live).filter(function (q) { return st.dying.indexOf(q) < 0; }).length; st.dying.forEach(function (q) { toDrone(st, q, al + 1); }); }
  }
  function choc(st, a, b, nx, nz, va, rv) { // a tape b
    if (b.hc > 0 || va < 2) return; var fa = Math.sin(a.h) * nx + Math.cos(a.h) * nz, fb = Math.sin(b.h) * nx + Math.cos(b.h) * nz, front = fa > 0.65 ? 1 : fa > 0 ? 0.55 : 0.15, ang = Math.abs(fb) < 0.55 ? 1.35 : fb > 0 ? 1.05 : 0.7;
    var d = clamp((rv - 4.5) * 1.25, 0, 22) * front * ang * C.CH[a.ch].atk * clamp(va / rv + 0.25, 0.3, 1) * (a.tu || a.bst > 0 ? 1.15 : 1); if (hurt(st, b, d, a.pid, Math.abs(fb) < 0.55 ? 'flanc' : 'choc')) { b.hc = 0.35; if (d > 13 && live(b)) { b.stun = 0.35; b.sg = rand() < 0.5 ? -1 : 1; } }
  }
  function projectiles(st, dt) {
    var A = st.A; st.shots = st.shots.filter(function (s) {
      s.life -= dt; s.x += s.vx * dt; s.z += s.vz * dt; if (s.k !== 'ventouse') { s.vy -= G * (s.k === 'eau' ? 1 : 0.35) * dt; s.y += s.vy * dt; } var i, q;
      if (s.k === 'eau') { if (s.y > 0.2) return true; ev(st, 'plouf', '', [r1(s.x), r1(s.z)]); st.cars.forEach(function (o) { if (!live(o)) return; var dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz) || 0.1; if (d < 3) { if (o.bul <= 0) { o.vx += dx / d * 11; o.vz += dz / d * 11; } hurt(st, o, 5, s.own, 'eau', true); } }); return false; }
      if (s.life <= 0 || s.y < 0.1) { return false; }
      for (i = 0; i < 8; i++) { q = A.planes[i]; if (q[0] * s.x + q[1] * s.z > q[2]) return false; }
      if (s.k === 'ventouse' || s.y < 1.2) { for (i = 0; i < A.box.length; i++) { q = A.box[i]; if (q[5] < s.y) continue; var l = loc(q, s.x, s.z); if (Math.abs(l[0]) < q[2] / 2 && Math.abs(l[1]) < q[3] / 2) return false; } for (i = 0; i < A.rond.length; i++) { q = A.rond[i]; if (q[3] > s.y && Math.hypot(s.x - q[0], s.z - q[1]) < q[2]) return false; } }
      for (i = 0; i < st.cars.length; i++) { var o = st.cars[i]; if (!live(o) || o.pid === s.own || Math.abs(o.y + 0.6 - s.y) > 1.5 || Math.hypot(o.x - s.x, o.z - s.z) > 1.45) continue;
        if (o.bul > 0 && s.k === 'ventouse') { s.vx *= -1; s.vz *= -1; s.own = o.pid; s.life = 0.9; ev(st, 'pare', o.pid); return true; }
        o.vx += s.vx * (s.k === 'mousse' ? 0.55 : 0.22); o.vz += s.vz * (s.k === 'mousse' ? 0.55 : 0.22); hurt(st, o, s.k === 'mousse' ? 6 : 8, s.own, s.k); return false; }
      return true;
    });
  }
  function objets(st, dt) {
    var A = st.A, cs = st.cars, i, c;
    st.ents = st.ents.filter(function (e) {
      if (e.arm > 0) e.arm -= dt; e.life -= dt; if (e.life <= 0) return false;
      for (i = 0; i < cs.length; i++) {
        c = cs[i]; if (!live(c) || c.y > 1.4) continue; var dx = c.x - e.x, dz = c.z - e.z, d = Math.hypot(dx, dz);
        if (e.k === 'boulon' || e.k === 'or') { if (c.mag > 0 && d < 12 && e.arm <= 0) { e.x += dx / (d || 1) * 16 * dt; e.z += dz / (d || 1) * 16 * dt; } if (d < 1.9 && e.arm <= 0) { c.bag += e.k === 'or' ? 3 : 1; ev(st, 'boulon', c.pid, c.bag); return false; } continue; }
        if (e.k === 'cle') { if (d < 1.9 && c.hp < C.CH[c.ch].hp) { c.hp = Math.min(C.CH[c.ch].hp, c.hp + 30); ev(st, 'repare', c.pid); return false; } continue; }
        if (e.own === c.pid && (e.k === 'slime' || e.arm > 0)) continue;
        if (e.k === 'slime') { if (d < 1.9 && e.arm <= 0 && c.bul <= 0) { if (c.glue <= 0) ev(st, 'colle', c.pid); c.glue = Math.max(c.glue, 0.9); } }
        else if (e.k === 'canard' && d < 2 && e.arm <= 0) { ev(st, 'coin', '', [r1(e.x), r1(e.z)]); if (hurt(st, c, 20, e.own, 'canard')) { c.vx += dx / (d || 1) * 8; c.vz += dz / (d || 1) * 8; if (live(c)) { c.vy = 6; c.air = 1; c.y += 0.05; c.stun = 0.6; } } return false; }
      }
      return true;
    });
    for (i = 0; i < st.boites.length; i++) {
      if (st.boites[i] < 0) continue; if (st.boites[i] > 0) { st.boites[i] = Math.max(0, st.boites[i] - dt); continue; } var B = A.caisses[i];
      for (var j = 0; j < cs.length; j++) { c = cs[j]; if (!live(c) || c.item || c.rl > 0 || c.y > 1.6 || Math.hypot(c.x - B[0], c.z - B[1]) > 1.9) continue; st.boites[i] = 6; c.rl = 0.8; var rk = ranked(st).indexOf(c); c.next = C.pick(cs.length > 1 ? rk / (cs.length - 1) : 0.5); ev(st, 'boite', c.pid, i); break; }
    }
  }

  /* règles de fin et de points de chaque mode */
  function mode(st, dt) {
    var A = st.A, cs = st.cars, al = cs.filter(function (c) { return !c.drone; }), n = cs.length;
    if (st.mode !== 'collecte') { st.keyT -= dt; if (st.keyT <= 0) { st.keyT = 11 - Math.min(5, n * 0.6); if (st.ents.filter(function (e) { return e.k === 'cle'; }).length < 3) { var p = spot(st, st.foam || 0); ent(st, 'cle', p[0], p[1], { life: 16 }); } } }
    if (st.mode === 'survie') {
      var hum = al.some(function (c) { return c.human; }); st.fast = (st.fast || 0) + (hum ? 0 : dt); if (!hum && st.rt < K.FOAM_S) st.rtF = K.FOAM_S; var ft = st.rt - K.FOAM_S + Math.min(st.fast, 30); // plus d'humain en piste : la mousse accélère
      if (ft > 0) { if (!st.foam) ev(st, 'mousse'); var R0 = Math.hypot(A.hx, A.hz) * 0.86; st.foam = Math.max(4.5, R0 - (R0 - 4.5) * ft / K.FOAM_D); if (ft > K.FOAM_D + 10) st.foam = Math.max(0.1, 4.5 - (ft - K.FOAM_D - 10) * 0.6); al.forEach(function (c) { if (Math.hypot(c.x, c.z) > st.foam) { c.fo = (c.fo || 0) + dt; if (c.fo > 0.4) { c.fo = 0; var bl = c.bul; c.bul = 0; st.dying = st.dying || []; hurt(st, c, 4.5, c.byT > 0 ? c.by : '', 'bain'); c.bul = bl; } } }); if (st.dying.length) { var k = al.filter(function (c) { return st.dying.indexOf(c) < 0 && !c.drone; }).length; st.dying.forEach(function (c) { if (!c.drone) toDrone(st, c, k + 1); }); st.dying = []; } }
      al = cs.filter(function (c) { return !c.drone; }); if (al.length <= 1) { if (al[0]) al[0].place = 1; return finish(st, function (c) { return c.place; }); }
    } else if (st.mode === 'elim') {
      if (al.length > 1) { st.gongT -= dt; if (st.gongT <= 0) { var L = al.slice().sort(function (a, b) { return Math.round(a.sc) - Math.round(b.sc) || a.dmg - b.dmg || a.kos - b.kos || a.hp - b.hp || rand() - 0.5; }), lo = L[0]; ev(st, 'gong', lo.pid); toDrone(st, lo, al.length); al.forEach(function (c) { c.sc = 0; }); st.gongT = st.gong; al = al.filter(function (c) { return c !== lo; }); } }
      if (al.length <= 1) { if (al[0]) al[0].place = 1; return finish(st, function (c) { return c.place; }); }
    } else if (st.mode === 'course') {
      cs.forEach(function (c) { if (!live(c)) return; var g = A.portes[c.gate]; if (Math.hypot(c.x - g[0], c.z - g[1]) < 3.9) { c.gate++; if (c.gate >= A.portes.length) c.gate = 0; if (c.gate === 1) { if (c.lap0) { c.lap++; if (c.lap >= A.tours) { c.fin = st.rt; c.place = cs.filter(function (o) { return o.fin; }).length; ev(st, 'fini', c.pid, c.place); if (!st.first) { st.first = st.rt; st.close = K.FERME_S; } return; } ev(st, 'tour', c.pid, c.lap + 1); } c.lap0 = 1; } ev(st, 'porte', c.pid, c.gate); } });
      if (st.first) st.close -= dt; var hu = cs.filter(function (c) { return c.human && !c.fin; }).length;
      if (st.first && !hu && cs.some(function (c) { return c.human; })) st.close = Math.min(st.close, 3);
      if (!cs.some(function (c) { return !c.fin; }) || (st.first && st.close <= 0) || st.rt > K.COURSE_MAX) { var rk = ranked(st); return finish(st, function (c) { return rk.indexOf(c) + 1; }); }
    } else {
      st.cofT -= dt; if (st.cofT <= 0) { st.cofT = 18; st.cof = (st.cof + 1 + Math.floor(rand() * (A.coffre.length - 1))) % A.coffre.length; ev(st, 'coffre'); }
      var K0 = A.coffre[st.cof]; cs.forEach(function (c) { if (!live(c) || !c.bag || Math.hypot(c.x - K0[0], c.z - K0[1]) > 2.9) return; var b = c.bag + (c.bag >= 10 ? 4 : c.bag >= 5 ? 1 : 0); c.sc += b; c.bag = 0; ev(st, 'depot', c.pid, b); });
      if (st.ents.filter(function (e) { return e.k === 'boulon' || e.k === 'or'; }).length < 8 + n * 2 && rand() < dt * (1.2 + n * 0.55)) boulon(st);
      if (st.rt >= K.COL_S) return finish(st, function (c) { return 1 + cs.filter(function (o) { return o.sc > c.sc; }).length; });
    }
    if (n <= 1) return finish(st, function () { return 1; });
  }
  function finish(st, place) {
    if (st.ph !== 'run') return; st.ph = 'res'; st.t = 0;
    st.res = st.cars.map(function (c) { var p = clamp(place(c) || 1, 1, 8), pt = PTS[p - 1]; c.last = p; c.tot += pt; c.tu = 0; return [c.pid, p, st.mode === 'course' ? r1(c.fin) : st.mode === 'collecte' ? c.sc : c.kos, pt, c.tot]; }).sort(function (a, b) { return a[1] - b[1] || b[4] - a[4]; });
    ev(st, 'res');
  }
  C.finalRanks = function (st) { var L = st.cars.slice().sort(function (a, b) { return b.tot - a.tot || a.last - b.last; }), o = {}, r = 0; L.forEach(function (c, i) { if (i && (c.tot !== L[i - 1].tot || c.last !== L[i - 1].last)) r = i; o[c.pid] = r; }); return o; };

  C.hostTick = function (st, dt) {
    if (st.over) return null; dt = Math.min(0.2, dt); st.T += dt; st.t += dt;
    if (!st.cars.length || (st.left && st.cars.length < 2 && st.ph !== 'fin' && st.ph !== 'res')) { st.over = true; st.ph = 'fin'; if (!st.res) st.res = st.cars.map(function (c) { return [c.pid, 1, 0, 0, c.tot]; }); return { ranks: C.finalRanks(st) }; }
    if (st.ph === 'pres') { if (st.t >= (st.man ? PRES_S : PRES1_S)) { st.ph = 'cd'; st.t = 0; } }
    else if (st.ph === 'cd') { if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; ev(st, 'go'); st.cars.forEach(function (c) { c.inv = 1; }); } }
    else if (st.ph === 'run') { st.acc += dt; while (st.acc >= 1 / 60 - 1e-9 && st.ph === 'run') { st.acc -= 1 / 60; physics(st, 1 / 60); mode(st, 1 / 60); } }
    else if (st.ph === 'res' && st.t >= (st.man >= st.plan.length - 1 ? RESF_S : RES_S)) { if (st.man >= st.plan.length - 1) { st.over = true; st.ph = 'fin'; return { ranks: C.finalRanks(st) }; } st.man++; st.cars.forEach(function (c) { c.lap0 = 0; }); st.fast = 0; startManche(st); }
    return null;
  };

  C.I = { pid: 0, x: 1, z: 2, y: 3, h: 4, vx: 5, vz: 6, hp: 7, tb: 8, fl: 9, item: 10, ch: 11, val: 12, rank: 13, gate: 14, lap: 15, bag: 16, tot: 17, w: 18, vy: 19, fin: 20, cd: 21, kos: 22 };
  C.F = { air: 1, turbo: 2, stun: 4, bulle: 8, aimant: 16, colle: 32, inv: 64, drift: 128, drone: 256, mort: 512, rl: 1024, plat: 2048, lock: 4096, bst: 8192 };
  // l'instantané est le même pour tous (rien de secret) : calculé une fois par pas, pas une fois par joueur
  C.snapshot = function (st) {
    var k = st.ph + '|' + st.man + '|' + st.T + '|' + st.t + '|' + st.cars.length; if (st.snk !== k || !st.sn) { st.snk = k; st.sn = snap(st); }
    var o = {}; for (var i in st.sn) o[i] = st.sn[i]; return o;
  };
  function snap(st) {
    var rk = ranked(st), F = C.F, A = st.A, s = { p: st.ph, T: r2(st.T), t: r2(st.rt), a: [A.id, st.n0], mo: st.mode, m: [st.man, st.plan.length], cd: st.ph === 'cd' ? r1(CD_S - st.t) : 0, pt: st.ph === 'pres' ? r1((st.man ? PRES_S : PRES1_S) - st.t) : 0 };
    s.C = st.cars.map(function (c) {
      var fl = (c.air ? F.air : 0) | (c.tu ? F.turbo : 0) | (c.stun > 0 ? F.stun : 0) | (c.bul > 0 ? F.bulle : 0) | (c.mag > 0 ? F.aimant : 0) | (c.glue > 0 ? F.colle : 0) | (c.inv > 0 ? F.inv : 0) | (c.dr ? F.drift : 0) | (c.drone ? F.drone : 0) | (c.dead > 0 ? F.mort : 0) | (c.rl > 0 ? F.rl : 0) | (c.tl ? F.lock : 0) | (c.bst > 0 ? F.bst : 0);
      return [c.pid, r2(c.x), r2(c.z), r2(c.y), r2(c.h), r1(c.vx), r1(c.vz), Math.ceil(c.hp), r2(c.tb), fl, c.item, C.CHS.indexOf(c.ch), st.mode === 'survie' ? Math.ceil(c.hp) : Math.round(c.sc), rk.indexOf(c) + 1, c.gate, c.lap, c.bag, c.tot, r1(c.w), r1(c.vy), r1(c.fin), r1(c.cd > 0 ? c.cd : c.dead), c.kos];
    });
    s.b = st.boites.map(function (b) { return b === 0 ? '1' : '0'; }).join('');
    s.e = st.ents.map(function (e) { return [e.id, EK[e.k], r1(e.x), r1(e.z)]; }); s.s = st.shots.map(function (e) { return [e.id, SK[e.k], r1(e.x), r1(e.z), r1(e.y), r1(Math.atan2(e.vx, e.vz))]; });
    if (st.links.length) s.l = st.links.map(function (l) { return [l.a, l.b]; });
    if (st.mode === 'survie') s.f = r1(st.foam); else if (st.mode === 'elim') s.g = [r1(st.gongT), r1(st.gong)]; else if (st.mode === 'collecte') { s.k = [st.cof, r1(st.cofT)]; s.r = Math.max(0, Math.ceil(K.COL_S - st.rt)); } else s.fe = st.first ? Math.max(0, Math.ceil(st.close)) : -1;
    s.ev = st.ev; if (st.res && (st.ph === 'res' || st.ph === 'fin')) s.R = st.res; return s;
  }

  /* ------------------------------ robots ------------------------------ */
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; }
  var memo = {}; // par robot : [dernier temps, durée à pousser sans avancer, fin de la manœuvre, côté]
  C.bot = function (s, pid, lv) {
    if (!s || s.p !== 'run') return null; var I = C.I, F = C.F, me = null, i; for (i = 0; i < s.C.length; i++) if (s.C[i][0] === pid) me = s.C[i]; if (!me || me[I.fin]) return null;
    var A = C.arena(s.a[0], s.a[1]), x = me[1], z = me[2], fl = me[I.fl], hs = hash(pid), fort = lv === 'fort', fac = lv === 'facile'; if (fl & F.mort) return null;
    var foes = s.C.filter(function (c) { return c !== me && !(c[I.fl] & (F.drone | F.mort)) && !c[I.fin]; }), tx = 0, tz = 0, fight = null, b = 0, g = 0, sp = Math.hypot(me[5], me[6]);
    function dist(q) { return Math.hypot(q[1] - x, q[2] - z); }
    if (fl & F.drone) { foes.sort(function (a, c) { return dist(a) - dist(c); }); var t = foes[0]; if (!t) return { t: 'in', x: 0, z: 0, b: 0, g: 0 }; var lx = t[1] + t[5] * 0.45 - x, lz = t[2] + t[6] * 0.45 - z, ld = Math.hypot(lx, lz) || 1; return { t: 'in', x: r2(lx / Math.max(3, ld)), z: r2(lz / Math.max(3, ld)), b: 0, g: ld < 2.4 && me[I.cd] <= 0 && rand() < (fac ? 0.1 : 0.5) ? 1 : 0 }; }
    // coincé contre un obstacle : on recule en braquant, une fois à gauche, une fois à droite, puis on suit la route
    var mm = memo[pid]; if (!mm || s.t < mm[0] || s.t > mm[0] + 2) mm = memo[pid] = [s.t, 0, -9, hs % 2 ? 1 : -1]; var dm = s.t - mm[0]; mm[0] = s.t; if (sp < 2.2 && !(fl & (F.stun | F.air))) mm[1] += dm; else mm[1] = Math.max(0, mm[1] - dm); if (mm[1] > 0.4 && s.t > mm[2]) { mm[2] = s.t + 0.95; mm[3] = -mm[3]; mm[1] = 0; }
    var hpm = C.CH[C.CHS[me[I.ch]]].hp, low = me[I.hp] < hpm * (fort ? 0.55 : 0.38), blind = fac && s.t > mm[2] + 3 && (hs + Math.floor(s.t / 2.5)) % 4 < 2, goal = null, gd = 1e9;
    function want(px, pz, w) { var d = Math.hypot(px - x, pz - z) * (w || 1); if (d < gd) { gd = d; goal = [px, pz]; } }
    var need = !me[I.item] && !(fl & F.rl);
    if (s.mo === 'course') { var P = A.portes[me[I.gate]], N = A.portes[(me[I.gate] + 1) % A.portes.length], pd = Math.hypot(P[0] - x, P[1] - z), cut = fort ? (A.id === 'chambre' ? 1.2 : 2.2) : fac ? 0 : 1.6, nl = Math.hypot(N[0] - P[0], N[1] - P[1]) || 1; goal = [P[0] + (N[0] - P[0]) / nl * cut, P[1] + (N[1] - P[1]) / nl * cut]; void pd; if (need && !fac) A.caisses.forEach(function (B, k) { if (s.b.charAt(k) !== '1') return; var d1 = Math.hypot(B[0] - x, B[1] - z), d2 = Math.hypot(B[0] - P[0], B[1] - P[1]); if (d1 + d2 < pd + 1.6 && d1 > 1.5) goal = [B[0], B[1]]; }); }
    else {
      if (s.mo === 'collecte') {
        var bag = me[I.bag], kd = Math.hypot(A.coffre[s.k[0]][0] - x, A.coffre[s.k[0]][1] - z), full = fort ? (bag >= 10 || (bag >= 5 && kd < 13) || (s.r < 12 && bag > 0)) : fac ? bag >= 3 : bag >= 6 || (s.r < 10 && bag > 0), kf = A.coffre[s.k[0]]; if (bag >= 2 && Math.hypot(kf[0] - x, kf[1] - z) < 7) full = true; if (full) { goal = [kf[0], kf[1]]; gd = -1; }
        else s.e.forEach(function (e) { if (e[1] === EK.boulon || e[1] === EK.or) { var w = e[1] === EK.or ? 0.5 : 1; if (fort) { var clos = foes.some(function (o) { return Math.hypot(o[1] - e[2], o[2] - e[3]) + 2 < Math.hypot(e[2] - x, e[3] - z); }); if (clos) w *= 1.6; } want(e[2], e[3], w); } });
        if (!full && !fac) foes.forEach(function (o) { if (o[I.bag] >= 5 && dist(o) < 9) { fight = o; } });
      } else {
        if (low || (fort && me[I.hp] < hpm - 30)) s.e.forEach(function (e) { if (e[1] === EK.cle) want(e[2], e[3], low ? 0.25 : 0.8); });
        if (need) A.caisses.forEach(function (B, k) { if (s.b.charAt(k) === '1' && !(s.f && Math.hypot(B[0], B[1]) > s.f - 1)) want(B[0], B[1], fort ? 1 : 1.1); });
        var best = null, bs = 1e9; foes.forEach(function (o) { if (o[I.fl] & (F.inv | F.bulle)) return; var d = dist(o) + (fort ? o[I.hp] * 0.1 : 0) + ((hs + hash(o[0])) % 7) * 0.8; if (s.mo === 'elim' && fort && o[I.rank] === s.C.length) d -= 3; if (d < bs) { bs = d; best = o; } });
        if (best && !(low && goal && fort) && (bs < (need ? 9 : 40) || !goal)) fight = best;
      }
      if (!goal && !fight) goal = [Math.sin(s.t * 0.4 + hs) * A.hx * 0.6, Math.cos(s.t * 0.4 + hs) * A.hz * 0.6];
      if (s.f && Math.hypot(x, z) > s.f - 3 && !blind) { fight = null; goal = [0.1, 0.1]; if (!isFree(A, 0, 0)) { var aa = Math.atan2(x, z); goal = [Math.sin(aa) * Math.min(4, s.f - 1.5), Math.cos(aa) * Math.min(4, s.f - 1.5)]; } }
    }
    var aim = goal, fd = 99;
    if (fight) { fd = dist(fight); var ld2 = clamp(fd / 17, 0, 0.8) * (fort ? 1 : fac ? 0 : 0.6); aim = [fight[1] + fight[5] * ld2, fight[2] + fight[6] * ld2];
      // après un choc, on reprend de l'élan au lieu de pousser
      if (fd < 4.5 && sp < 8 && !fac && (hs + Math.floor(s.t * 1.1)) % 2) { var ba = Math.atan2(x - fight[1], z - fight[2]) + 0.7; aim = [x + Math.sin(ba) * 8, z + Math.cos(ba) * 8]; } var sf = C.snapFree(A, aim[0], aim[1]); aim = sf; }
    if (fort && s.mo !== 'course' && low && !fight) { foes.forEach(function (o) { if (dist(o) < 5) { b = 1; } }); }
    if (blind) { var ab = Math.atan2(aim[0] - x, aim[1] - z), lb = Math.min(6, Math.hypot(aim[0] - x, aim[1] - z)); if (!C.sees(A, x, z, x + Math.sin(ab) * lb, z + Math.cos(ab) * lb)) blind = false; } // même distrait, il ne vise pas à travers un obstacle
    var w = blind ? aim : C.route(A, x, z, aim[0], aim[1]), a = Math.atan2(w[0] - x, w[1] - z), dl = Math.hypot(w[0] - x, w[1] - z), da = Math.abs(wrapA(a - me[4]));
    // canards et slime sur la route : on contourne
    if (!blind) { var dodge = 0; s.e.forEach(function (e) { if (e[1] > 1) return; var ex = e[2] - x, ez = e[3] - z, ed = Math.hypot(ex, ez), ea = wrapA(Math.atan2(ex, ez) - a); if (ed < 7 && Math.abs(ea) < 0.45) dodge = (ea > 0 ? -1 : 1) * 0.65; }); a += dodge;
      A.canard.forEach(function (q) { var c = C.canard(q, s.t + 0.5), ex = c[0] - x, ez = c[1] - z, ed = Math.hypot(ex, ez), ea = wrapA(Math.atan2(ex, ez) - a); if (ed < 6 && Math.abs(ea) < 0.5) a += (ea > 0 ? -1 : 1) * 0.6; }); }
    // contre-braquage : on vise un peu à l'opposé de la dérive
    if (sp > 5 && !fac) { var der = wrapA(Math.atan2(me[5], me[6]) - a); if (Math.abs(der) < 1.7) a -= clamp(der * (fort ? 0.6 : 0.4), -0.6, 0.6) * Math.min(1, sp / 13); }
    a += Math.sin(s.t * 3.1 + hs) * (fort ? 0.02 : fac ? 0.38 : 0.12);
    if (s.t < mm[2]) a += mm[3] * 1.9;
    // siphon : on s'éloigne à fond
    var suck = false; A.trappe.forEach(function (q) { if (q[6] === 'siphon' && !blind && C.trouSoon(q, s.t, 0.5)) { var d = Math.hypot(x - q[0], z - q[1]); if (d < 5.5) { suck = true; a = Math.atan2(x - q[0], z - q[1]) + 0.4; } } });
    var m = 1; if (s.mo === 'course' && da > 1 && dl < 7) m = 0.62; if (fac) m *= s.mo === 'collecte' ? 0.72 : 0.86;
    if (suck) b = 1; else if (!(fl & F.lock)) { if (fight && da < 0.3 && fd < 13 && fd > 2.5 && (me[I.tb] > 0.2 || fl & F.turbo)) b = fac ? 0 : fort ? 1 : (hs + Math.floor(s.t)) % 3 ? 1 : 0; else if (!fight && da < 0.22 && dl > (s.mo === 'course' && Math.hypot(aim[0] - x, aim[1] - z) < 14 && A.id === 'chambre' ? 99 : 8) && me[I.tb] > (fl & F.turbo ? 0.05 : 0.55)) b = fac ? 0 : fort || s.mo === 'course' ? (fort || (hs + Math.floor(s.t)) % 2 ? 1 : 0) : 0; }
    // gadgets
    var it = me[I.item]; if (it && rand() < (fort ? 0.3 : fac ? 0.03 : 0.12)) {
      var nd = 99, front = 99, back = 99; foes.forEach(function (o) { if (o[I.fl] & (F.inv | F.bulle)) return; var d = dist(o), e = Math.abs(wrapA(Math.atan2(o[1] - x, o[2] - z) - me[4])); nd = Math.min(nd, d); if (e < 0.35) front = Math.min(front, d); if (e > 2.2) back = Math.min(back, d); });
      g = fac ? (rand() < 0.4 || nd < 8 ? 1 : 0) : it === 'ventouses' ? front < 15 : it === 'grappin' ? front < 14 && front > 4 : it === 'klaxon' ? nd < 6 : it === 'aimant' ? nd < 9 || (s.mo === 'collecte' && rand() < 0.2) : it === 'ressort' ? nd < 5 && nd > 2 : it === 'bulle' ? nd < 6 || (s.f && Math.hypot(x, z) > s.f) : back < 12 || rand() < 0.06; g = g ? 1 : 0;
    }
    return { t: 'in', x: r2(Math.sin(a) * m), z: r2(Math.cos(a) * m), b: b, g: g };
  };
  global.TurboCore = C;
})(typeof window !== 'undefined' ? window : globalThis);
