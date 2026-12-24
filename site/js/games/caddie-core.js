/* Caddie Derby — règles pures (circuits, physique qui chasse, bonus, événements, robots). Sans DOM.
 * Un circuit = un couloir (ligne brisée aux angles arrondis, demi-largeur hw) + des raccourcis étroits qui
 * partent et reviennent sur ce couloir. Le caddie avance tout seul ; on le dirige librement (il chasse de
 * l'arrière et rebondit sur les rayons), « Dérape » fait un petit saut puis un dérapage qui charge un boost.
 * Le même pas de physique (step) sert à l'hôte (60 Hz) et à la prédiction du téléphone. */
(function (global) {
  'use strict';
  var C = global.CaddieCore = {};
  var SUB = 1 / 60, G = 23, R = 0.95, LAPS = 3, CLOSE_S = 18, MAX_RUN = 140;
  var PRES_S = 4.6, CD_S = 3.2, RES_S = 7, RESF_S = 4.5;
  var MAXS = 16.8, BOOST = 25.5, CHARGE = [0.5, 1.15, 1.95], CHARGE_T = [0, 0.7, 1.25, 1.9];
  var PTS = [10, 8, 6, 5, 4, 3, 2, 1], BASKET = 2, MAXART = 20;
  C.K = { LAPS: LAPS, CLOSE_S: CLOSE_S, PTS: PTS, BASKET: BASKET, R: R, CHARGE: CHARGE, MAXS: MAXS, BOOST: BOOST, PRES_S: PRES_S, CD_S: CD_S, RES_S: RES_S, RESF_S: RESF_S, MAX_RUN: MAX_RUN, MAXART: MAXART };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrapA(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r1(v) { return Math.round(v * 10) / 10; }
  C.clamp = clamp; C.wrapA = wrapA;
  var rand = Math.random;

  /* ------------------------------ circuits ------------------------------
   * at: [i, u] = entre l'angle i et l'angle i+1. lat > 0 : à droite de la piste.
   * obs (obstacles) : pyr/vitre = se casse ; dur = fixe ; mou = rebondit sans mal ; lourd = envoie valser ; ressort = projette en l'air ;
   *   porte = fermée une partie du temps. mov : {amp, per, ph} va-et-vient en largeur, {balaye} traversée, {long} va-et-vient en longueur. */
  var CIRCUITS = {
    supermarche: {
      n: 'Supermarché', sous: 'Hyper Galère', hw: 5, r: 6.5,
      pts: [[-15, 30], [40, 30], [40, -30], [25, -30], [25, 11], [10, 11], [10, -30], [-5, -30], [-5, 11], [-20, 11], [-20, -30], [-35, -30], [-35, 30]],
      boites: [[1, 0.35], [5, 0.62], [11, 0.3]],
      rampes: [{ at: [1, 0.62], len: 4, h: 1.2, lat: 2.3, w: 4 }, { at: [11, 0.66], len: 4, h: 1.3, lat: -1.5, w: 5.5 }],
      or: [{ at: [0, 0.45], lat: -2.4 }, { at: [9, 0.5], lat: 2.6 }],
      zones: [],
      obs: [{ k: 'pyr', at: [0, 0.68], lat: 0.4 }, { k: 'pyr', at: [3, 0.72], lat: 2.4 }, { k: 'pyr', at: [5, 0.32], lat: -2.4 }, { k: 'pyr', at: [7, 0.5], lat: 0 },
        { k: 'pyr', at: [11, 0.5], lat: 2.6 },
        { k: 'mou', v: 'mamie', at: [7, 0.8], long: 8, per: 11, lat: 2.4 }, { k: 'mou', v: 'mamie', at: [11, 0.85], amp: 3.2, per: 7 }],
      racc: [{ n: 'Chambre froide', a: [3, 0.66], b: [5, 0.34], hw: 2.1, glace: true, porte: { v: 'porte', u: 0.5, per: 5, ferme: 1.9 } }]
    },
    parking: {
      n: 'Parking', sous: 'Niveau −1, place 404', hw: 5.4, r: 6.5,
      pts: [[-14, 30], [22, 30], [22, 12], [48, 12], [48, -32], [26, -32], [26, -10], [4, -10], [4, -32], [-44, -32], [-44, -8], [-22, -8], [-22, 10], [-44, 10], [-44, 30]],
      boites: [[2, 0.5], [6, 0.5], [9, 0.55]],
      rampes: [{ at: [0, 0.35], len: 1.6, h: 0.42, lat: 0, w: 11, bosse: true }, { at: [8, 0.3], len: 4.2, h: 1.4, lat: -1.6, w: 5.6 }, { at: [9, 0.2], len: 1.6, h: 0.42, lat: 0, w: 11, bosse: true }, { at: [3, 0.72], len: 1.6, h: 0.42, lat: 0, w: 11, bosse: true }],
      or: [{ at: [4, 0.5], lat: 2.4 }, { at: [12, 0.5], lat: -2.4 }],
      zones: [],
      obs: [{ k: 'porte', v: 'barriere', at: [13, 0.55], lat0: -5.2, lat1: 0.4, per: 5.5, ferme: 2.6 },
        { k: 'lourd', v: 'voiture', at: [3, 0.28], amp: 7, per: 7, bias: 6.2 }, { k: 'lourd', v: 'voiture', at: [8, 0.72], amp: 7, per: 6, bias: -6.4, ph: 2 },
        { k: 'dur', v: 'plot', at: [1, 0.52], lat: 0 }, { k: 'dur', v: 'plot', at: [10, 0.5], lat: -0.4 }, { k: 'dur', v: 'plot', at: [6, 0.82], lat: 2.2 },
        { k: 'pyr', v: 'caddies', at: [8, 0.14], lat: 2.6 }, { k: 'mou', v: 'pigeon', at: [14, 0.55], amp: 2.6, per: 5 }],
      racc: [{ n: 'Saut des berlines', a: [3, 0.44], b: [5, 0.86], hw: 2.7, saut: { u0: 0.32, u1: 0.68, len: 3.6, h: 1.45, v: 'autos' } }]
    },
    entrepot: {
      n: 'Entrepôt', sous: 'Quai de livraison', hw: 5, r: 6.5,
      pts: [[-20, 32], [40, 32], [40, 8], [14, 8], [14, -12], [40, -12], [40, -34], [-8, -34], [-8, 8], [-26, 8], [-26, -34], [-44, -34], [-44, 32]],
      boites: [[2, 0.55], [7, 0.75], [11, 0.4]],
      rampes: [{ at: [6, 0.36], len: 4.5, h: 1.5, lat: 0, w: 10 }, { at: [11, 0.62], len: 4, h: 1.2, lat: 2.2, w: 4.4 }],
      trous: [{ at: [6, 0.36], de: 4.5, len: 5 }],
      or: [{ at: [6, 0.2], lat: 0 }, { at: [4, 0.5], lat: -2.4 }],
      zones: [{ k: 'tapis', at: [0, 0.4], len: 17, lat0: 0.4, lat1: 5, v: 6 }, { k: 'tapis', at: [0, 0.4], len: 17, lat0: -5, lat1: -0.4, v: -4.5 }, { k: 'tapis', at: [9, 0.35], len: 14, lat0: -5, lat1: -0.6, v: 6 }],
      obs: [{ k: 'lourd', v: 'fenwick', at: [7, 0.52], amp: 3.4, per: 6 }, { k: 'lourd', v: 'fenwick', at: [11, 0.8], amp: 3.4, per: 7, ph: 1.4 },
        { k: 'pyr', v: 'cartons', at: [1, 0.55], lat: -1.5 }, { k: 'pyr', v: 'cartons', at: [3, 0.5], lat: 1.8 }, { k: 'pyr', v: 'cartons', at: [9, 0.72], lat: 2.2 }, { k: 'dur', v: 'futs', at: [11, 0.22], lat: -2.4 }, { k: 'dur', v: 'futs', at: [6, 0.8], lat: 2.4 }],
      racc: [{ n: 'Tapis des colis', a: [7, 0.44], b: [9, 0.52], hw: 2.1, tapis: 5, porte: { v: 'presse', u: 0.5, per: 3.6, ferme: 1.2 } }]
    },
    galerie: {
      n: 'Galerie marchande', sous: 'Escalators en folie', hw: 5.4, r: 7,
      pts: [[-16, 33], [46, 33], [46, 3], [22, 3], [22, -33], [-2, -33], [-2, 5], [-24, 5], [-24, -33], [-48, -33], [-48, 33]],
      alt: [[[3, 0.22], 0], [[3, 0.72], 4], [[9, 0.12], 4], [[9, 0.34], 0]],
      boites: [[1, 0.5], [5, 0.3], [9, 0.62]],
      rampes: [{ at: [9, 0.78], len: 4, h: 1.3, lat: 1.5, w: 5 }, { at: [5, 0.68], len: 3.6, h: 1.1, lat: -2.2, w: 4 }],
      or: [{ at: [2, 0.5], lat: 0 }, { at: [7, 0.3], lat: 2.6 }],
      zones: [{ k: 'tapis', v: 'esc', at: [3, 0.22], len: 18, lat0: 0.4, lat1: 5.4, v2: 1, vit: 6.5 }, { k: 'tapis', at: [3, 0.22], len: 18, lat0: -5.4, lat1: -0.4, vit: -4 }, { k: 'tapis', at: [9, 0.12], len: 14.5, lat0: -5.4, lat1: -0.4, vit: 6.5 }, { k: 'tapis', at: [9, 0.12], len: 14.5, lat0: 0.4, lat1: 5.4, vit: -4 }],
      obs: [{ k: 'dur', v: 'fontaine', at: [0, 0.62], lat: 0, r: 1.9 }, { k: 'dur', v: 'pot', at: [4, 0.5], lat: -2.2 }, { k: 'dur', v: 'pot', at: [6, 0.5], lat: 1.6 },
        { k: 'lourd', v: 'laveuse', at: [1, 0.82], amp: 3.4, per: 7 }, { k: 'mou', v: 'mamie', at: [5, 0.5], amp: 3, per: 6 }, { k: 'mou', v: 'mamie', at: [8, 0.5], amp: 2.8, per: 7, ph: 2 }, { k: 'pyr', v: 'cadeaux', at: [9, 0.52], lat: -2.2 }, { k: 'pyr', v: 'cadeaux', at: [10, 0.55], lat: 1.8 }],
      racc: [{ n: 'Saut de la mezzanine', a: [7, 0.62], b: [9, 0.44], hw: 2.6, chute: 0.45, vitre: 0.3 }]
    },
    jouets: {
      n: 'Magasin de jouets', sous: 'Rayon des grands enfants', hw: 5, r: 6.5,
      pts: [[0, 33], [36, 33], [47, 8], [24, -2], [45, -17], [37, -37], [6, -31], [4, 0], [-14, 7], [-14, -36], [-45, -36], [-35, -8], [-47, 14], [-35, 33]],
      boites: [[0, 0.5], [5, 0.45], [9, 0.42]],
      rampes: [{ at: [8, 0.55], len: 4.2, h: 1.6, lat: 0, w: 5 }, { at: [5, 0.75], len: 3.8, h: 1.2, lat: -2, w: 4.4 }],
      or: [{ at: [6, 0.4], lat: 2.2 }, { at: [10, 0.5], lat: 0 }],
      zones: [],
      obs: [{ k: 'lourd', v: 'train', at: [9, 0.72], balaye: 26, per: 7, n: 3, r: 1.1 }, { k: 'lourd', v: 'train', at: [6, 0.62], balaye: 24, per: 8, n: 3, r: 1.1, ph: 3 },
        { k: 'ressort', v: 'diable', at: [3, 0.45], lat: 1.6 }, { k: 'ressort', v: 'diable', at: [11, 0.5], lat: -1.6 }, { k: 'ressort', v: 'diable', at: [13, 0.6], lat: 2 },
        { k: 'mou', v: 'ballon', at: [1, 0.55], amp: 3, per: 4, r: 1.2 }, { k: 'mou', v: 'ballon', at: [12, 0.5], amp: 3, per: 5, r: 1.2 }, { k: 'pyr', v: 'cubes', at: [4, 0.5], lat: 0 }, { k: 'pyr', v: 'cubes', at: [8, 0.25], lat: -2.2 }, { k: 'pyr', v: 'cubes', at: [0, 0.8], lat: -2 }],
      racc: [{ n: 'Tunnel à billes', a: [1, 0.86], b: [3, 0.8], hw: 2.2, bille: { per: 4.4 } }]
    }
  };
  C.CIRCUITS = CIRCUITS;
  C.IDS = ['supermarche', 'parking', 'entrepot', 'galerie', 'jouets'];
  var OBS = { pyr: { r: 1.05 }, dur: { r: 0.8 }, mou: { r: 0.85 }, lourd: { r: 1.35 }, ressort: { r: 0.95 }, porte: { r: 0.5 } };

  /* ligne brisée aux angles arrondis, échantillonnée tous les ~1 m */
  function route(pts, rad, closed) {
    var raw = [], n = pts.length, cs = [], i, k;
    function cum() { var l = 0; for (var q = 1; q < raw.length; q++) l += Math.hypot(raw[q][0] - raw[q - 1][0], raw[q][1] - raw[q - 1][1]); return l; }
    for (i = 0; i < n; i++) {
      var B = pts[i], A = pts[(i - 1 + n) % n], D = pts[(i + 1) % n];
      if (!closed && (i === 0 || i === n - 1)) { raw.push(B); cs.push(cum()); continue; }
      var ux = B[0] - A[0], uz = B[1] - A[1], lu = Math.hypot(ux, uz), vx = D[0] - B[0], vz = D[1] - B[1], lv = Math.hypot(vx, vz);
      ux /= lu; uz /= lu; vx /= lv; vz /= lv;
      var ang = Math.acos(clamp(ux * vx + uz * vz, -1, 1));
      if (ang < 0.02) { raw.push(B); cs.push(cum()); continue; }
      var t = Math.min(rad * Math.tan(ang / 2), lu * 0.48, lv * 0.48), rr = t / Math.tan(ang / 2), sg = ux * vz - uz * vx > 0 ? 1 : -1;
      var px = B[0] - ux * t, pz = B[1] - uz * t, cx = px - uz * sg * rr, cz = pz + ux * sg * rr, a0 = Math.atan2(pz - cz, px - cx), m = Math.max(4, Math.ceil(ang * rr / 0.8));
      for (k = 0; k <= m; k++) { var a = a0 + sg * ang * k / m; raw.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]); if (k === Math.floor(m / 2)) cs.push(cum()); }
    }
    if (closed) raw.push(raw[0]);
    var acc = [0]; for (i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    var L = acc[acc.length - 1], N = Math.round(L), ds = L / N, p = [], j = 0, cnt = closed ? N : N + 1;
    for (i = 0; i < cnt; i++) {
      var s = Math.min(i * ds, L - 1e-6); while (acc[j + 1] < s) j++;
      var u = (s - acc[j]) / ((acc[j + 1] - acc[j]) || 1);
      p.push({ x: raw[j][0] + (raw[j + 1][0] - raw[j][0]) * u, z: raw[j][1] + (raw[j + 1][1] - raw[j][1]) * u, y: 0, s: i * ds });
    }
    for (i = 0; i < cnt; i++) {
      var q1 = p[closed ? (i + 1) % cnt : Math.min(i + 1, cnt - 1)], q0 = p[closed ? (i - 1 + cnt) % cnt : Math.max(i - 1, 0)], tx = q1.x - q0.x, tz = q1.z - q0.z, l = Math.hypot(tx, tz) || 1;
      p[i].tx = tx / l; p[i].tz = tz / l; p[i].nx = -tz / l; p[i].nz = tx / l; p[i].h = Math.atan2(tx, tz);
    }
    return { p: p, n: cnt, L: L, ds: ds, closed: closed, cs: cs, rampes: [], trous: [], zones: [], hw: 5 };
  }

  var cache = {};
  C.track = function (id, mir) {
    if (!CIRCUITS[id]) id = 'supermarche';
    var key = id + (mir ? '*' : ''); if (cache[key]) return cache[key];
    var D = CIRCUITS[id], sg = mir ? -1 : 1, T = route(D.pts.map(function (p) { return [p[0] * sg, p[1]]; }), D.r, true);
    T.id = id; T.mir = !!mir; T.hw = D.hw; T.n0 = D.n; T.D = D; T.obs = []; T.boites = []; T.racc = [];
    var nc = T.cs.length;
    function S(at) { var a = T.cs[at[0]], b = at[0] + 1 < nc ? T.cs[at[0] + 1] : T.L + T.cs[0]; return (a + (b - a) * at[1]) % T.L; }
    T.S = S;
    (D.alt || []).length && T.p.forEach(function (p) {
      var A = D.alt, y = A[A.length - 1][1], prev = null;
      for (var i = 0; i < A.length; i++) { var s = S(A[i][0]); if (p.s <= s) { if (!prev) { y = A[0][1]; break; } var u = (p.s - prev[0]) / (s - prev[0]); y = prev[1] + (A[i][1] - prev[1]) * u; break; } prev = [s, A[i][1]]; }
      p.y = y;
    });
    function lr(a, b) { return mir ? [-b, -a] : [a, b]; }
    (D.rampes || []).forEach(function (q) { var l = lr(q.lat - q.w / 2, q.lat + q.w / 2); T.rampes.push({ s: S(q.at), len: q.len, h: q.h, l0: Math.max(l[0], -T.hw), l1: Math.min(l[1], T.hw), bosse: !!q.bosse }); });
    (D.trous || []).forEach(function (q) { var s = S(q.at) + q.de; T.trous.push({ s: s, len: q.len }); });
    (D.or || []).forEach(function (q) { T.zones.push({ k: 'or', s: S(q.at), len: 4, l0: q.lat * sg - 1.5, l1: q.lat * sg + 1.5 }); });
    (D.zones || []).forEach(function (q) { var l = lr(q.lat0, q.lat1); T.zones.push({ k: q.k, s: S(q.at), len: q.len, l0: l[0], l1: l[1], v: q.vit || q.v || 0 }); });
    // raccourcis
    D.racc.forEach(function (q, idx) {
      var sa = S(q.a), sb = S(q.b), a = C.pos(T, sa, 0), b = C.pos(T, sb, 0);
      var P = route([[a.x, a.z], [b.x, b.z]], 4, false);
      P.sa = sa; P.sb = sb; P.gain = ((sb - sa) % T.L + T.L) % T.L; P.hw = q.hw; P.nom = q.n; P.D = q; P.idx = idx + 1;
      P.p.forEach(function (p) { var u = p.s / P.L; p.y = q.chute ? (u < q.chute ? a.y : b.y) : a.y + (b.y - a.y) * u; });
      if (q.glace) P.zones.push({ k: 'glace', s: 0, len: P.L, l0: -9, l1: 9 });
      if (q.tapis) P.zones.push({ k: 'tapis', s: T.hw - 1, len: P.L - T.hw * 2 + 2, l0: -q.hw, l1: q.hw, v: q.tapis });
      if (q.saut) { P.rampes.push({ s: q.saut.u0 * P.L - q.saut.len, len: q.saut.len, h: q.saut.h, l0: -q.hw, l1: q.hw }); P.trous.push({ s: q.saut.u0 * P.L, len: (q.saut.u1 - q.saut.u0) * P.L, v: q.saut.v }); }
      T.racc.push(P);
      if (q.porte) T.obs.push({ k: 'porte', v: q.porte.v, path: idx + 1, s: q.porte.u * P.L, lat0: -q.hw, lat1: q.hw, per: q.porte.per, ferme: q.porte.ferme, ph: 0, r: 0.5 });
      if (q.vitre) T.obs.push({ k: 'pyr', v: 'vitre', path: idx + 1, s: q.vitre * P.L, lat: 0, r: 1.9 });
      if (q.bille) T.obs.push({ k: 'mou', v: 'bille', path: idx + 1, s: P.L * 0.5, lat: 0, long: P.L * 0.5 - T.hw - 0.5, per: q.bille.per, ph: 0, r: 1.05 });
    });
    D.obs.forEach(function (q) {
      var o = { k: q.k, v: q.v || q.k, path: 0, s: S(q.at), lat: (q.lat || 0) * sg, r: q.r || OBS[q.k].r, amp: q.amp || 0, per: q.per || 0, ph: q.ph || 0, bias: (q.bias || 0) * sg, long: q.long || 0, balaye: q.balaye || 0, n: q.n || 1 };
      if (q.k === 'porte') { var l = lr(q.lat0, q.lat1); o.lat0 = l[0]; o.lat1 = l[1]; o.ferme = q.ferme; }
      T.obs.push(o);
    });
    T.obs.forEach(function (o, i) { o.i = i; o.mov = !!(o.amp || o.long || o.balaye); if (!o.mov && o.k !== 'porte') { var P = o.path ? T.racc[o.path - 1] : T, q = C.pos(P, o.s, o.lat); o.x = q.x; o.z = q.z; o.y = q.y; o.h = q.h; } });
    D.boites.forEach(function (at) { [-3.3, -1.1, 1.1, 3.3].forEach(function (lat) { var s = S(at), q = C.pos(T, s, lat); T.boites.push({ s: s, lat: lat, x: q.x, z: q.z, y: q.y }); }); });
    cache[key] = T;
    return T;
  };

  // position sur un chemin (s en mètres, lat à droite)
  C.pos = function (P, s, lat) {
    if (P.closed) s = ((s % P.L) + P.L) % P.L; else s = clamp(s, 0, P.L - 1e-4);
    var f = s / P.ds, i = Math.floor(f), u = f - i, A = P.p[i % P.n], B = P.p[P.closed ? (i + 1) % P.n : Math.min(i + 1, P.n - 1)];
    var nx = A.nx + (B.nx - A.nx) * u, nz = A.nz + (B.nz - A.nz) * u;
    return { x: A.x + (B.x - A.x) * u + nx * (lat || 0), z: A.z + (B.z - A.z) * u + nz * (lat || 0), y: A.y + (B.y - A.y) * u, h: Math.atan2(A.tx + (B.tx - A.tx) * u, A.tz + (B.tz - A.tz) * u), i: i % P.n };
  };
  var N1 = { i: 0, s: 0, lat: 0, d: 0 }, N2 = { i: 0, s: 0, lat: 0, d: 0 };
  function near(P, i0, win, x, z, out) {
    var bd = 1e9, bi = 0, a, b;
    if (P.closed) { a = i0 - win; b = i0 + win; } else { a = Math.max(0, i0 - win); b = Math.min(P.n - 1, i0 + win); }
    for (var q = a; q <= b; q++) { var j = P.closed ? ((q % P.n) + P.n) % P.n : q, p = P.p[j], dx = x - p.x, dz = z - p.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = j; } }
    var A = P.p[bi], al = (x - A.x) * A.tx + (z - A.z) * A.tz;
    out.i = bi; out.lat = (x - A.x) * A.nx + (z - A.z) * A.nz; out.s = A.s + al; out.d = bd;
    if (P.closed) { if (out.s < 0) out.s += P.L; else if (out.s >= P.L) out.s -= P.L; }
    return out;
  }
  C.near = near;
  function dS(T, a, b) { var d = (b - a) % T.L; if (d > T.L / 2) d -= T.L; else if (d < -T.L / 2) d += T.L; return d; }
  C.dS = dS;

  /* Situe le caddie (couloir ou raccourci), renvoie la pénétration dans le mur (> 0 = dehors) et sa normale sortante. */
  var W = { pen: 0, nx: 0, nz: 0, tx: 0, tz: 0 };
  function locate(T, k, r) {
    var m = near(T, k.i, k.path ? 1 : 9, k.x, k.z, N1), pm = Math.abs(m.lat) - (T.hw - r), best = null, bp = 1e9, j, P;
    if (k.path) { // en raccourci : a-t-on rejoint le couloir (sortie, ou retour à l'entrée) ?
      P = T.racc[k.path - 1];
      var ib = Math.round(P.sb / T.ds) % T.n, ia = Math.round(P.sa / T.ds) % T.n;
      near(T, ib, 14, k.x, k.z, m); pm = Math.abs(m.lat) - (T.hw - r);
      if (pm > 0 && k.rs < P.L * 0.5) { near(T, ia, 14, k.x, k.z, m); pm = Math.abs(m.lat) - (T.hw - r); }
    }
    if (pm <= 0) { k.path = 0; k.i = m.i; k.s = m.s; k.lat = m.lat; W.pen = 0; return 0; }
    for (j = 0; j < T.racc.length; j++) {
      P = T.racc[j];
      if (k.path !== j + 1 && Math.abs(dS(T, m.s, P.sa)) > 13 && Math.abs(dS(T, m.s, P.sb)) > 13) continue;
      near(P, P.n >> 1, P.n, k.x, k.z, N2);
      var pc = Math.abs(N2.lat) - (P.hw - r); if (N2.s < 0 || N2.s > P.L) pc = 1e8;
      if (pc < bp) { bp = pc; best = { P: P, j: j + 1, s: N2.s, lat: N2.lat, i: N2.i }; }
    }
    var A;
    if (best && (bp <= 0 || bp < pm)) {
      k.path = best.j; k.rs = best.s; k.lat = best.lat; k.s = (best.P.sa + best.P.gain * clamp(best.s / best.P.L, 0, 1)) % T.L; k.i = Math.floor(k.s / T.ds) % T.n;
      W.pen = Math.max(0, bp); A = best.P.p[best.i];
    } else { k.path = 0; k.i = m.i; k.s = m.s; k.lat = m.lat; W.pen = pm; A = T.p[m.i]; }
    var sg = k.lat > 0 ? 1 : -1; W.nx = A.nx * sg; W.nz = A.nz * sg; W.tx = A.tx; W.tz = A.tz;
    return W.pen;
  }
  C.locate = locate;
  function pathOf(T, k) { return k.path ? T.racc[k.path - 1] : T; }
  function inSeg(P, s, z) { var d = s - z.s; if (P.closed) { if (d < 0) d += P.L; } return d >= 0 && d < z.len ? d : -1; }
  function ground(T, k) {
    var P = pathOf(T, k), s = k.path ? k.rs : k.s, i, d;
    for (i = 0; i < P.trous.length; i++) if (inSeg(P, s, P.trous[i]) >= 0) return -99;
    var y = C.pos(P, s, 0).y;
    for (i = 0; i < P.rampes.length; i++) { var q = P.rampes[i]; if (k.lat >= q.l0 && k.lat <= q.l1 && (d = inSeg(P, s, q)) >= 0) y += q.h * (q.bosse ? Math.sin(d / q.len * Math.PI) : d / q.len); }
    return y;
  }
  C.ground = ground;

  /* ------------------------------ physique d'un caddie ------------------------------
   * k : x z y vy h vx vz w(vitesse de rotation) path i s rs lat air dd(sens dérapage) dc(charge) dn(bouton tenu) hop bo(boost s)
   *     sp(tête-à-queue) sl(savonné) lent(promo) dep(repose) inv(invincible) cat go auto stk */
  function newKart(T, i) {
    var row = Math.floor(i / 2), s = T.L - 3.5 - row * 4.4 - (i % 2) * 2, lat = i % 2 ? 2.1 : -2.1, q = C.pos(T, s, lat);
    return { x: q.x, z: q.z, y: q.y, vy: 0, h: q.h, vx: 0, vz: 0, w: 0, path: 0, i: q.i, s: s, rs: 0, lat: lat, air: false, at: 0, trick: 0, dd: 0, dc: 0, dn: 0, dw: 0, bo: 0, sp: 0, sl: 0, lent: 0, dep: 0, inv: 0,
      cat: 1, auto: false, stk: 0, sref: s, rev: 0, is: 0, id: 0, bang: 0, bangN: 0, pop: 0, fell: 0, land: 0 };
  }
  C.newKart = newKart;
  function lvl(dc) { return dc >= CHARGE[2] ? 3 : dc >= CHARGE[1] ? 2 : dc >= CHARGE[0] ? 1 : 0; }
  C.level = lvl;
  function endDrift(k, ok) { var l = lvl(k.dc); if (ok && l && k.sp <= 0) { k.bo = Math.max(k.bo, CHARGE_T[l]); k.pop = l; } k.dd = 0; k.dc = 0; k.dw = 0; }
  function repose(T, k) {
    var P = pathOf(T, k), s = k.path ? P.sa + 1 : k.s;
    if (!k.path) T.trous.forEach(function (t) { var d = dS(T, t.s, k.s); if (d > -7 && d < t.len + 2) s = t.s + t.len + 2; });
    var q = C.pos(T, s, 0); k.path = 0; k.i = q.i; k.s = ((s % T.L) + T.L) % T.L; k.rs = 0; k.lat = 0; k.x = q.x; k.z = q.z; k.y = q.y + 5; k.h = q.h; k.vx = k.vz = k.vy = 0; k.w = 0;
    k.dep = 0.9; k.inv = 2; k.sp = 0; k.sl = 0; k.bo = 0; k.air = true; k.stk = 0; k.rev = 0; k.sref = k.s; endDrift(k, false);
  }
  C.repose = repose;

  function step(T, k, st, dn, dt) {
    if (k.dep > 0) { // la grue du magasin le repose sur la piste
      k.dep -= dt; var gy0 = ground(T, k); k.y = gy0 + Math.max(0, k.dep / 0.9) * 5; if (k.dep <= 0) { k.dep = 0; k.y = gy0; k.air = false; k.land = 1; }
      k.dn = dn; return;
    }
    var i, P = pathOf(T, k), s = k.path ? k.rs : k.s;
    if (k.sp > 0) { st = 0; }
    // boutons : petit saut, puis dérapage si on tourne
    var press = dn && !k.dn; k.dn = dn;
    if (press && k.sp <= 0) {
      if (k.air && k.at > 0.18 && !k.trick) { k.trick = 1; } // figure en l'air = boost à l'atterrissage
      else if (!k.air) { k.vy = 4.3; k.air = true; k.at = 0; k.dw = 0.32; }
    }
    if (k.dw > 0) { k.dw -= dt; if (dn && Math.abs(st) > 0.3 && !k.dd) { k.dd = st > 0 ? 1 : -1; k.dc = 0; k.dw = 0; } }
    else if (dn && !k.dd && !k.air && Math.abs(st) > 0.75 && k.sp <= 0) { k.dd = st > 0 ? 1 : -1; k.dc = 0; }
    if (k.dd && (!dn || k.sp > 0)) endDrift(k, k.sp <= 0);

    var sh = Math.sin(k.h), ch = Math.cos(k.h), f = k.vx * sh + k.vz * ch, l = -k.vx * ch + k.vz * sh;
    // zones au sol
    var grip = k.dd ? 2.2 : 4.6, floor = 0;
    if (!k.air) for (i = 0; i < P.zones.length; i++) {
      var z = P.zones[i]; if (k.lat < z.l0 || k.lat > z.l1 || inSeg(P, s, z) < 0) continue;
      if (z.k === 'or') { if (k.bo < 0.75) { k.bo = 0.95; k.pop = 9; } } else if (z.k === 'glace') grip *= 0.5; else if (z.k === 'tapis') floor = z.v;
    }
    if (k.sl > 0) grip *= 0.18;
    if (k.air) grip = 0.3;
    // vitesse
    var maxS = MAXS * k.cat * (k.dd ? 0.96 : 1); if (k.lent > 0) maxS *= 0.55; if (k.bo > 0) maxS = Math.max(maxS, BOOST * (k.lent > 0 ? 0.7 : 1)); if (k.auto) maxS = 11;
    if (k.sp > 0) f *= Math.exp(-1.9 * dt);
    else if (f < maxS) f += (k.bo > 0 ? 42 : 13) * Math.max(0.12, 1 - Math.max(0, f) / maxS) * dt * (k.air ? 0.3 : 1) + (f < 6 ? 6 * dt : 0);
    else f = Math.max(maxS, f - (k.lent > 0 ? 26 : 9) * dt);
    // direction : inertie de rotation (roulettes capricieuses)
    var sk = clamp(f / 7, 0.25, 1), tw = k.dd ? -(k.dd * 1.45 + st * 1.5) : -st * 2.35;
    if (k.sl > 0) tw *= 0.45; if (k.air) tw *= 0.45; if (k.sp > 0) tw = 0;
    k.w += (tw * sk - k.w) * Math.min(1, (k.dd ? 9 : 7) * dt);
    k.h = wrapA(k.h + k.w * dt);
    // petites aides : tout droit, il se remet dans l'axe ; à contresens, il fait demi-tour
    var th = C.pos(P, s + (k.path ? 2 : 3), 0).h, da = wrapA(th - k.h);
    if (!k.dd && k.sp <= 0) { if (Math.abs(st) < 0.15 && Math.abs(da) < 1.2) k.h = wrapA(k.h + da * 1.5 * dt); if (Math.abs(da) > 1.9) { k.rev += dt; if (k.rev > 0.5) k.h = wrapA(k.h + (da > 0 ? 1 : -1) * 4.2 * dt); } else k.rev = 0; }
    // le dérapage garde de la vitesse
    var l0 = l; l *= Math.exp(-grip * dt); if (!k.air && f > 0) f += Math.abs(l0 - l) * (k.dd ? 0.55 : 0.3);
    sh = Math.sin(k.h); ch = Math.cos(k.h); k.vx = sh * f - ch * l; k.vz = ch * f + sh * l;
    if (k.dd) { if (!k.air) k.dc += dt * (0.75 + 0.45 * Math.max(0, st * k.dd)); if (f < 5) endDrift(k, false); }
    var A0 = C.pos(P, s, 0);
    k.x += (k.vx + Math.sin(A0.h) * floor) * dt; k.z += (k.vz + Math.cos(A0.h) * floor) * dt;
    // murs : ça tape et ça repart
    var pen = locate(T, k, R);
    if (pen > 0) {
      k.x -= W.nx * pen; k.z -= W.nz * pen; k.lat -= (k.lat > 0 ? 1 : -1) * pen;
      var vn = k.vx * W.nx + k.vz * W.nz;
      if (vn > 0) {
        k.vx -= W.nx * vn * 1.42; k.vz -= W.nz * vn * 1.42; var kt = 1 - Math.min(0.3, vn * 0.022); k.vx *= kt; k.vz *= kt;
        if (vn > 3) { k.bang = Math.max(k.bang, vn); k.bangN++; if (vn > 7 && k.dd) endDrift(k, false); }
        var hd = Math.atan2(W.tx, W.tz), dh = wrapA(hd - k.h); if (Math.abs(dh) < 1.9) k.h = wrapA(k.h + dh * Math.min(1, 0.12 + vn * 0.05));
      }
    }
    // vertical
    var gy = ground(T, k);
    if (k.air) {
      k.at += dt; k.vy -= G * dt; k.y += k.vy * dt;
      if (gy > -50 && k.y <= gy && k.vy <= 0) {
        if (gy - k.y > 1.1) { k.fell++; repose(T, k); return; }
        k.land = Math.min(1, -k.vy / 12); k.y = gy; k.vy = 0; k.air = false; if (k.trick) { k.trick = 0; k.bo = Math.max(k.bo, 0.8); k.pop = 8; } k.at = 0;
      }
    } else {
      var bal = k.y + k.vy * dt - 0.5 * G * dt * dt;
      if (gy < bal - 0.05) { k.air = true; k.at = 0; k.vy = Math.min(k.vy, 7.5); k.y = Math.max(bal, gy); }
      else { if (gy - k.y > 0.7) { k.x -= k.vx * dt; k.z -= k.vz * dt; k.vx *= -0.4; k.vz *= -0.4; } else { k.vy = clamp((gy - k.y) / dt, -9, 7.5); k.y = gy; } }
    }
    if (k.y < -3.2) { k.fell++; repose(T, k); return; }
    // jamais coincé
    if (Math.abs(dS(T, k.sref, k.s)) > 2.5) { k.sref = k.s; k.stk = 0; } else if (!k.air || k.stk > 2) { k.stk += dt; if (k.stk > 2.6) { repose(T, k); return; } }
    if (k.bo > 0) k.bo -= dt; if (k.sp > 0) k.sp -= dt; if (k.sl > 0) k.sl -= dt; if (k.lent > 0) k.lent -= dt; if (k.inv > 0) k.inv -= dt;
  }
  C.step = step;

  /* cercles d'un obstacle à l'instant t (mêmes positions chez tout le monde) */
  C.obsAt = function (T, o, t, out) {
    out.length = 0; var P = o.path ? T.racc[o.path - 1] : T, q, i;
    if (o.k === 'porte') {
      if (C.doorOpen(o, t) > 0.35) return out;
      var n = Math.max(2, Math.round((o.lat1 - o.lat0) / 0.9)); for (i = 0; i <= n; i++) { q = C.pos(P, o.s, o.lat0 + (o.lat1 - o.lat0) * i / n); out.push([q.x, q.z, o.r, q.h, q.y]); }
      return out;
    }
    if (o.balaye) { for (i = 0; i < o.n; i++) { var u = ((t + o.ph) / o.per) % 1, la = -o.balaye + 2 * o.balaye * u - i * 2.3, lm = P.hw + 2.2, hid = Math.abs(la) > lm; la = clamp(la, -lm, lm); /* hors de l'allée : caché dans les rayons (rayon nul) */ q = C.pos(P, o.s, 0); var A = P.p[q.i]; out.push([q.x + A.nx * la, q.z + A.nz * la, hid ? 0 : o.r, Math.atan2(A.nx, A.nz), q.y]); } return out; }
    if (o.long) { var a = (t + o.ph) / o.per * Math.PI * 2; q = C.pos(P, o.s + Math.sin(a) * o.long, o.lat); out.push([q.x, q.z, o.r, q.h + (Math.cos(a) > 0 ? 0 : Math.PI), q.y]); return out; }
    if (o.amp) {
      var b = (t + o.ph) / o.per * Math.PI * 2, lat = o.bias ? o.bias - (o.bias > 0 ? 1 : -1) * Math.max(0, Math.sin(b)) * o.amp + (o.bias > 0 ? 1 : -1) * 1.6 : Math.sin(b) * o.amp;
      q = C.pos(P, o.s, lat); var dir = o.bias ? (o.bias > 0 ? -1 : 1) : (Math.cos(b) > 0 ? 1 : -1); out.push([q.x, q.z, o.r, q.h - dir * Math.PI / 2, q.y]); return out;
    }
    out.push([o.x, o.z, o.r, o.h, o.y]); return out;
  };
  // 0 = fermée, 1 = grande ouverte
  C.doorOpen = function (o, t) { var u = (t + (o.ph || 0)) % o.per; if (u < o.ferme) return u < 0.25 ? 1 - u / 0.25 : u > o.ferme - 0.25 ? 1 - (o.ferme - u) / 0.25 : 0; return 1; };

  /* ------------------------------ bonus et événements ------------------------------ */
  C.ITEMS = ['soda', 'savon', 'pasteque', 'promo', 'carton', 'baguette', 'farine', 'echange'];
  C.ITEM_N = { soda: 'Soda secoué', savon: 'Savon renversé', pasteque: 'Pastèque', promo: 'Étiquette −50 %', carton: 'Carton blindé', baguette: 'Baguette XXL', farine: 'Sac de farine', echange: 'Erreur de caisse' };
  C.pick = function (rank, n, r) {
    var f = n > 1 ? rank / (n - 1) : 0.5, w = { savon: 30 - 22 * f, carton: 26 - 14 * f, farine: 20 - 8 * f, pasteque: 14 + 8 * f, baguette: 9 + 7 * f, soda: 6 + 26 * f, promo: f < 0.25 ? 0 : 16 * f, echange: f < 0.5 ? 0 : (f - 0.35) * 20 };
    var tot = 0, k; for (k in w) tot += w[k];
    r = (r === undefined ? rand() : r) * tot; for (k in w) { if (w[k] <= 0) continue; r -= w[k]; if (r <= 0) return k; }
    return 'soda';
  };
  C.EVTS = ['nettoyage', 'promo', 'palette', 'panne', 'gratuit', 'ballons', 'poulet'];
  C.micText = function (k, al, id) {
    var z = id === 'parking' ? 'rangée' : id === 'entrepot' ? 'travée' : id === 'galerie' ? 'boutique' : 'allée';
    return { nettoyage: 'Nettoyage ' + z + ' ' + al + ' !', promo: 'Promo éclair ' + z + ' ' + al + ' : tapis dorés !', palette: 'Palette en traversée, ' + z + ' ' + al + ' !', panne: 'Panne de courant… restez calmes !',
      gratuit: 'Distribution gratuite ' + z + ' ' + al + ' !', ballons: 'Ballons en liberté ' + z + ' ' + al + ' !', poulet: 'Un poulet rôti s’est échappé, attrapez-le !', ferme: 'Le magasin ferme dans ' + CLOSE_S + ' secondes !' }[k] || '';
  };
  var EK = C.EK = { flaque: 0, savon: 1, pasteque: 2, farine: 3, or: 4, palette: 5, ballon: 6, poulet: 7 };

  /* ------------------------------ hôte ------------------------------ */
  C.hostInit = function (players, opts) {
    opts = opts || {};
    var nm = opts.manches === '2' ? 2 : opts.manches === '1' ? 1 : 3, list = [], bag = C.IDS.slice(), i;
    if (C.IDS.indexOf(opts.circuit) >= 0) for (i = 0; i < nm; i++) list.push([opts.circuit, i % 2]);
    else for (i = 0; i < nm; i++) list.push([bag.splice(Math.floor(rand() * bag.length), 1)[0], 0]);
    var st = { T: 0, ph: 'pres', t: 0, acc: 0, man: 0, list: list, fou: opts.micro === 'fou', carts: [], ev: [], evN: 0, nid: 1, tick: 0, over: false, res: null };
    players.forEach(function (p) { st.carts.push({ pid: p.pid, human: !p.bot, tot: 0, last: 99, stats: { choc: 0, art: 0 } }); });
    startManche(st);
    return st;
  };
  function startManche(st) {
    var L = st.list[st.man], T = st.track = C.track(L[0], L[1]);
    st.ph = 'pres'; st.t = 0; st.rt = 0; st.acc = 0; st.ents = []; st.arts = []; st.boites = T.boites.map(function () { return 0; }); st.broken = T.obs.map(function () { return 0; }); st.first = 0; st.close = 0; st.order = [];
    st.mic = null; st.micT = 6 + rand() * 3; st.off = 0; st.bag = []; st.res = null; st.artT = 0;
    // grille : ordre inverse du classement à partir de la 2e manche, tirage au sort à la 1re
    var g = st.carts.slice(); if (st.man) g.sort(function (a, b) { return a.tot - b.tot; }); else for (var i = g.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), x = g[i]; g[i] = g[j]; g[j] = x; }
    g.forEach(function (c, idx) {
      var k = newKart(T, idx), q; for (q in k) c[q] = k[q];
      c.prog = c.s - T.L; c.lap = 1; c.rank = idx; c.fin = 0; c.item = ''; c.rl = 0; c.shd = 0; c.bag = 0; c.far = -5; c.savon = 0; c.arts = 5; c.canon = 0; c.is = 0; c.id = 0; c.bangN = 0; c.safe = 0;
    });
    for (var a = 0; a < 14; a++) addArt(st);
  }
  function ev(st, k, pid, x) { st.ev.push([++st.evN, k, pid || '', x === undefined ? '' : x]); if (st.ev.length > 14) st.ev.shift(); }
  function cart(st, pid) { for (var i = 0; i < st.carts.length; i++) if (st.carts[i].pid === pid) return st.carts[i]; return null; }
  function freeAt(T, s, lat, m) { for (var i = 0; i < T.obs.length; i++) { var o = T.obs[i]; if (!o.path && Math.abs(dS(T, o.s, s)) < m && (o.mov || o.k === 'porte' || Math.abs(o.lat - lat) < m)) return false; } for (i = 0; i < T.trous.length; i++) if (Math.abs(dS(T, T.trous[i].s, s)) < 12) return false; return true; }
  function addArt(st, s, lat, fall) {
    var T = st.track, tries = 0; if (st.arts.length >= 30) st.arts.shift();
    if (s === undefined) do { s = rand() * T.L; lat = (rand() * 2 - 1) * (T.hw - 1.4); } while (!freeAt(T, s, lat, 3) && ++tries < 12);
    var q = C.pos(T, s, lat); st.arts.push({ id: st.nid++, k: Math.floor(rand() * 6), x: q.x, z: q.z, y: q.y, a: fall ? 0.7 : 0 });
  }
  function spill(st, c, n) {
    n = Math.min(n, c.arts); if (n <= 0) return; c.arts -= n;
    for (var i = 0; i < n; i++) {
      if (st.arts.length >= 30) st.arts.shift();
      var P = pathOf(st.track, c), s = (c.path ? c.rs : c.s) + (rand() - 0.7) * 4, lat = clamp(c.lat + (rand() - 0.5) * 5, -P.hw + 0.8, P.hw - 0.8), q = C.pos(P, s, lat);
      st.arts.push({ id: st.nid++, k: Math.floor(rand() * 6), x: q.x, z: q.z, y: q.y, a: 0.7 });
    }
    ev(st, 'tombe', c.pid, n);
  }
  function ent(st, k, x, z, y, life, o) { var e = { id: st.nid++, k: k, x: x, z: z, y: y, h: 0, life: life, arm: 0, own: '' }; for (var q in (o || {})) e[q] = o[q]; st.ents.push(e); if (st.ents.length > 26) st.ents.shift(); return e; }

  function hurt(st, c, kind, dur, by) {
    if (c.fin || c.inv > 0 || c.dep > 0) return false;
    if (c.shd > 0) { c.shd = 0; c.inv = 0.8; ev(st, 'bloque', c.pid, kind); return false; }
    if (kind === 'savon' || kind === 'flaque') { if (c.sl > 0.3) return false; c.sl = 1.15; c.w += (rand() < 0.5 ? -1 : 1) * 2.6; endDrift(c, false); ev(st, 'glisse', c.pid, kind); return true; }
    c.sp = dur; c.bo = 0; c.inv = dur + 1.3; endDrift(c, false); c.stats.choc++;
    ev(st, 'choc', c.pid, kind); spill(st, c, 3); return true;
  }

  function use(st, c) {
    var T = st.track, it = c.item, sh = Math.sin(c.h), ch = Math.cos(c.h); c.item = '';
    if (it === 'soda') c.bo = Math.max(c.bo, 2.1);
    else if (it === 'savon') c.savon = 1;
    else if (it === 'pasteque') ent(st, 'pasteque', c.x + sh * 2.2, c.z + ch * 2.2, c.y, 4.5, { h: c.h, own: c.pid, arm: 0.35, path: c.path, i: c.i, rs: c.rs, s: c.s, lat: c.lat });
    else if (it === 'carton') c.shd = 12;
    else if (it === 'baguette') c.bag = 5;
    else if (it === 'farine') { for (var i = 0; i < 2; i++) ent(st, 'farine', c.x - sh * (3 + i * 3), c.z - ch * (3 + i * 3), c.y, 7, { own: c.pid, arm: 0.5 }); }
    else if (it === 'promo') { var n = 0; ranked(st).slice(0, c.rank).reverse().forEach(function (o) { if (n < 3 && !o.fin) { n++; if (o.shd > 0) { o.shd = 0; ev(st, 'bloque', o.pid, 'promo'); } else if (o.inv <= 0) { o.lent = 2.8; ev(st, 'solde', o.pid); } } }); if (!n) c.bo = Math.max(c.bo, 1); }
    else if (it === 'echange') {
      var o = ranked(st)[c.rank - 1];
      if (o && !o.fin && o.dep <= 0 && o.prog - c.prog < T.L * 0.6) {
        ['x', 'z', 'y', 'h', 'vx', 'vz', 'vy', 'path', 'i', 's', 'rs', 'lat', 'prog', 'air', 'sref', 'lap'].forEach(function (q) { var v = c[q]; c[q] = o[q]; o[q] = v; });
        [c, o].forEach(function (q) { q.inv = Math.max(q.inv, 1.4); q.stk = 0; endDrift(q, false); }); ev(st, 'echange', c.pid, o.pid);
      } else c.bo = Math.max(c.bo, 1.4);
    }
    ev(st, 'util', c.pid, it);
  }

  C.hostInput = function (st, pid, m) {
    var c = cart(st, pid); if (!c || !m || typeof m !== 'object' || st.over) return;
    function s(v) { v = +v; return isFinite(v) ? clamp(v, -1, 1) : 0; }
    if (m.t === 'mv') c.is = s(m.x);
    else if (m.t === 'in') { c.is = s(m.s); setD(st, c, m.d ? 1 : 0); }
    else if (m.t === 'bt' && m.id === 'saut') setD(st, c, m.d === 1 ? 1 : 0);
    else if (m.t === 'bt' && m.id === 'obj' && m.d === 1) { if (st.ph === 'run' && !c.fin && c.item && c.rl <= 0 && c.sp <= 0 && c.dep <= 0) use(st, c); }
  };
  // départ canon : appuyer sur « Dérape » juste avant le « Partez ! »
  function setD(st, c, d) { if (d && !c.id && st.ph === 'cd') c.canon = CD_S - st.t < 0.75 ? 1 : 0; c.id = d; }
  C.hostLeave = function (st, pid) { st.carts = st.carts.filter(function (c) { return c.pid !== pid; }); };
  C.hostConn = function (st, pid, on) { var c = cart(st, pid); if (c && !on) { c.is = 0; c.id = 0; } };

  function ranked(st) { return st.carts.slice().sort(function (a, b) { if (a.fin || b.fin) return (a.fin || 1e9) - (b.fin || 1e9); return b.prog - a.prog; }); }
  C.ranked = ranked;

  /* événements annoncés au micro */
  C.startEvent = function (st, k) {
    var T = st.track, live = st.carts.filter(function (c) { return !c.fin; }), lead = 0, i, q;
    live.forEach(function (c) { lead = Math.max(lead, c.prog); });
    var s0 = lead + 34 + rand() * 24, tr = 0; while (!freeAt(T, s0 % T.L, 0, 7) && tr++ < 30) s0 += 4;
    s0 = ((s0 % T.L) + T.L) % T.L;
    var al = 0; for (i = 0; i < T.cs.length; i++) if (T.cs[i] <= s0) al = i; al = al % 9 + 1;
    st.micN = (st.micN || 0) + 1; st.mic = { n: st.micN, k: k, al: al, t: 4.5 }; ev(st, 'micro', '', k);
    if (k === 'nettoyage') for (i = 0; i < 5; i++) { q = C.pos(T, s0 + i * 3.2, ((i * 2) % 5 - 2) * T.hw * 0.36); ent(st, 'flaque', q.x, q.z, q.y, 18); }
    else if (k === 'promo') for (i = 0; i < 3; i++) { q = C.pos(T, s0 + i * 5, (i - 1) * 2.8); ent(st, 'or', q.x, q.z, q.y, 18, { h: q.h }); }
    else if (k === 'palette') { q = C.pos(T, s0, 0); ent(st, 'palette', q.x, q.z, q.y, 16, { s: s0, t0: st.rt, h: q.h }); }
    else if (k === 'panne') st.off = 8.5;
    else if (k === 'gratuit') for (i = 0; i < 12; i++) addArt(st, s0 + i * 1.6, (rand() * 2 - 1) * (T.hw - 1.4), true);
    else if (k === 'ballons') for (i = 0; i < 5; i++) { q = C.pos(T, s0 + i * 4, (rand() * 2 - 1) * 3); ent(st, 'ballon', q.x, q.z, q.y, 13, { path: 0, i: q.i, s: s0 + i * 4, rs: 0, lat: 0, vx: (rand() - 0.5) * 9, vz: (rand() - 0.5) * 9, vy: 4, by: q.y }); }
    else if (k === 'poulet') { var m = live.length ? live[Math.floor(live.length / 2)].prog : 0; ent(st, 'poulet', 0, 0, 0, 16, { s: m + 22, lat: 0 }); }
  };

  function moveEnts(st, dt) {
    var T = st.track, cs = st.carts;
    st.ents = st.ents.filter(function (e) {
      e.life -= dt; if (e.arm > 0) e.arm -= dt; if (e.life <= 0) return false;
      var q, i, c, r = 1.35, pen;
      if (e.k === 'pasteque') {
        e.x += Math.sin(e.h) * 29 * dt; e.z += Math.cos(e.h) * 29 * dt; pen = locate(T, e, 0.6);
        if (pen > 0) { e.x -= W.nx * pen; e.z -= W.nz * pen; var vx = Math.sin(e.h), vz = Math.cos(e.h), vn = vx * W.nx + vz * W.nz; if (vn > 0) e.h = Math.atan2(vx - 2 * vn * W.nx, vz - 2 * vn * W.nz); }
        // elle suit l'allée : redressée doucement vers l'axe, attirée par un caddie proche
        var P = pathOf(T, e), want = C.pos(P, (e.path ? e.rs : e.s) + 7, e.lat * 0.7), da = wrapA(Math.atan2(want.x - e.x, want.z - e.z) - e.h);
        cs.forEach(function (o) { var d = Math.hypot(o.x - e.x, o.z - e.z), a; if (o.pid !== e.own && d < 9 && Math.abs(a = wrapA(Math.atan2(o.x - e.x, o.z - e.z) - e.h)) < 0.7) da = a; });
        e.h = wrapA(e.h + clamp(da, -4 * dt, 4 * dt)); q = ground(T, e); if (q > -50) e.y = q; r = 1.7;
      } else if (e.k === 'palette') { var a2 = (st.rt - e.t0) / 5 * Math.PI * 2; q = C.pos(T, e.s, Math.sin(a2) * (T.hw - 1.3)); e.x = q.x; e.z = q.z; e.y = q.y; r = 2.2; }
      else if (e.k === 'ballon') {
        e.x += e.vx * dt; e.z += e.vz * dt; e.vy -= 14 * dt; e.y += e.vy * dt; pen = locate(T, e, 0.8);
        if (pen > 0) { e.x -= W.nx * pen; e.z -= W.nz * pen; var vb = e.vx * W.nx + e.vz * W.nz; if (vb > 0) { e.vx -= 1.9 * vb * W.nx; e.vz -= 1.9 * vb * W.nz; } }
        var gb = ground(T, e); if (gb < -50) gb = T.p[e.i].y; if (e.y < gb) { e.y = gb; e.vy = 6.5; } r = 1.75;
      } else if (e.k === 'poulet') { e.s += 14.5 * dt; e.lat = Math.sin(e.s * 0.16) * 2.6; q = C.pos(T, e.s, e.lat); e.x = q.x; e.z = q.z; e.y = q.y; e.h = q.h; r = 1.9; }
      else if (e.k === 'farine') r = 2.7; else if (e.k === 'or') r = 1.7;
      for (i = 0; i < cs.length; i++) {
        c = cs[i]; if (c.fin || c.dep > 0) continue;
        var dx = c.x - e.x, dz = c.z - e.z, d2 = dx * dx + dz * dz; if (d2 > r * r || Math.abs(c.y - e.y) > 2.2) continue;
        if (e.own === c.pid && e.arm > 0) continue;
        var hi = c.y - e.y > 0.35;
        if (e.k === 'flaque' || e.k === 'savon') { if (hi || c.air) continue; if (hurt(st, c, e.k) && e.k === 'savon') return false; }
        else if (e.k === 'pasteque') { hurt(st, c, 'pasteque', 1.15); ev(st, 'splash', '', [r1(e.x), r1(e.z), r1(e.y)]); return false; }
        else if (e.k === 'farine') { if (e.own !== c.pid && c.far <= -5 && c.inv <= 0) { if (c.shd > 0) { c.shd = 0; c.inv = 1; ev(st, 'bloque', c.pid, 'farine'); } else { c.far = 2.8; ev(st, 'farine', c.pid); } } }
        else if (e.k === 'or') { if (c.bo < 0.8 && !c.air) { c.bo = 1.1; c.pop = 9; } }
        else if (e.k === 'palette') { bounce(st, c, e.x, e.z, r, 0.6, 'palette', true); }
        else if (e.k === 'ballon') { bounce(st, c, e.x, e.z, r, 0.5, 'ballon', false); e.vx = c.vx * 0.9 - dx * 3; e.vz = c.vz * 0.9 - dz * 3; e.vy = 7; }
        else if (e.k === 'poulet') { c.arts = Math.min(MAXART, c.arts + 5); c.bo = Math.max(c.bo, 1.6); ev(st, 'poulet', c.pid); return false; }
      }
      return true;
    });
  }
  // rebond du caddie sur un cercle fixe ou mobile
  function bounce(st, c, x, z, rad, e, kind, heavy) {
    var dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz) || 0.01, nx = dx / d, nz = dz / d, vn = c.vx * nx + c.vz * nz;
    c.x = x + nx * rad; c.z = z + nz * rad;
    if (vn < 0) { c.vx -= nx * vn * (1 + e); c.vz -= nz * vn * (1 + e); }
    if (heavy) { c.vx += nx * 5; c.vz += nz * 5; if (vn < -6) { hurt(st, c, kind, 0.75); return; } }
    // on s'écarte vers le côté libre, pour ne jamais rester nez contre l'obstacle
    var P = pathOf(st.track, c), A = C.pos(P, c.path ? c.rs : c.s, 0), al = -(nx * Math.sin(A.h) + nz * Math.cos(A.h));
    if (al > 0.5) { var side = (nx * -Math.cos(A.h) + nz * Math.sin(A.h)) >= 0 ? 1 : -1; if (Math.abs(c.lat) > P.hw - 2.2) side = c.lat > 0 ? -1 : 1; c.vx += -Math.cos(A.h) * side * 4.5; c.vz += Math.sin(A.h) * side * 4.5; }
    if (vn < -3) { c.bang = Math.max(c.bang, -vn); c.bangN++; }
  }

  var tmp = [];
  function physics(st, dt) {
    var T = st.track, cs = st.carts, n = cs.length, i, j, c, o;
    st.rt += dt;
    var rk = ranked(st), lead = rk[0] ? rk[0].prog : 0;
    rk.forEach(function (q, r) { q.rank = r; q.cat = 1 + clamp((lead - q.prog - 6) / 70, 0, 1) * (q.human ? 0.1 : 0.07); });
    for (i = 0; i < n; i++) {
      c = cs[i]; var s0 = c.s, is = c.is, id = c.id, fell = c.fell;
      if (c.fin) { var dr = C.drive(T, c, { lane: ((i % 4) - 1.5) * 2, t: st.rt, calm: true }); is = dr.s; id = 0; c.auto = true; }
      step(T, c, is, id, dt);
      if (c.fell !== fell) { ev(st, 'plouf', c.pid); spill(st, c, 2); }
      c.prog += dS(T, s0, c.s);
      if (c.bang > 0) { var b = c.bang; c.bang = 0; if (!c.fin && c.inv <= 0) { if (b > 9.5) { spill(st, c, 2); c.stats.choc++; ev(st, 'boum', c.pid, Math.round(b)); } else if (b > 5.5) { if (rand() < 0.5) spill(st, c, 1); ev(st, 'boum', c.pid, Math.round(b)); } } }
      if (c.pop) { ev(st, 'boost', c.pid, c.pop); c.pop = 0; }
      if (c.shd > 0) c.shd -= dt; if (c.bag > 0) c.bag -= dt; if (c.far > -5) c.far -= dt;
      if (c.savon > 0) { var b4 = Math.ceil(c.savon * 4); c.savon -= dt; if (Math.ceil(c.savon * 4) !== b4 && !c.air) ent(st, 'savon', c.x - Math.sin(c.h) * 2.4, c.z - Math.cos(c.h) * 2.4, c.y, 16, { own: c.pid, arm: 0.6 }); }
      if (c.rl > 0) { c.rl -= dt; if (c.rl <= 0) { c.rl = 0; c.item = c.next; ev(st, 'recu', c.pid, c.item); } }
      var lap = clamp(Math.floor(c.prog / T.L) + 1, 1, LAPS);
      if (!c.fin && lap > c.lap) { c.lap = lap; ev(st, 'tour', c.pid, lap); }
      if (!c.fin && c.prog >= LAPS * T.L) { st.order.push(c.pid); c.fin = st.rt; c.item = ''; c.rl = 0; ev(st, 'fini', c.pid, st.order.length); if (!st.first) { st.first = st.rt; st.close = CLOSE_S; st.micN = (st.micN || 0) + 1; st.mic = { n: st.micN, k: 'ferme', al: 0, t: 4 }; } }
    }
    // caddies entre eux
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      c = cs[i]; o = cs[j]; var dx = o.x - c.x, dz = o.z - c.z, d2 = dx * dx + dz * dz; if (Math.abs(c.y - o.y) > 1.5 || c.dep > 0 || o.dep > 0) continue;
      if (d2 < 7.3) { if (c.bag > 0 && !o.fin && o.inv <= 0) whack(st, c, o); else if (o.bag > 0 && !c.fin && c.inv <= 0) whack(st, o, c); }
      if (d2 > 4 * R * R || d2 < 1e-6) continue;
      var d = Math.sqrt(d2), nx = dx / d, nz = dz / d, ov = 2 * R - d, mc = c.shd > 0 || c.bo > 0 ? 2.4 : 1, mo = o.shd > 0 || o.bo > 0 ? 2.4 : 1, wc = mo / (mc + mo), wo = 1 - wc;
      c.x -= nx * ov * wc; c.z -= nz * ov * wc; o.x += nx * ov * wo; o.z += nz * ov * wo;
      var rv = (o.vx - c.vx) * nx + (o.vz - c.vz) * nz;
      if (rv < 0) {
        var im = -rv * 1.6 + 2.6; c.vx -= nx * im * wc; c.vz -= nz * im * wc; o.vx += nx * im * wo; o.vz += nz * im * wo;
        if (-rv > 4 && !c.fin && !o.fin) { ev(st, 'pousse', c.pid, o.pid); if (rand() < 0.6) spill(st, mc >= mo ? o : c, 1); }
      }
    }
    // obstacles du magasin
    for (j = 0; j < T.obs.length; j++) {
      o = T.obs[j]; if (st.broken[j] > 0) { st.broken[j] -= dt; continue; }
      var near2 = false; for (i = 0; i < n && !near2; i++) { c = cs[i]; if (c.path === o.path && Math.abs(o.path ? c.rs - o.s : dS(T, c.s, o.s)) < (o.long || 0) + 4) near2 = true; } if (!near2) continue;
      C.obsAt(T, o, st.rt, tmp);
      for (var q = 0; q < tmp.length; q++) for (i = 0; i < n; i++) {
        c = cs[i]; if (c.dep > 0) continue; var cc = tmp[q], ex = c.x - cc[0], ez = c.z - cc[1], rr = cc[2] + R * 0.85; if (ex * ex + ez * ez > rr * rr || c.y - cc[4] > (o.k === 'porte' ? 1.6 : 1.3) || c.y - cc[4] < -1.5) continue;
        if (o.k === 'pyr') { if (st.broken[j] > 0) continue; st.broken[j] = 10; var bo = c.bo > 0 ? 0.88 : 0.6; c.vx *= bo; c.vz *= bo; ev(st, 'casse', c.pid, j); if (!c.fin) for (var a = 0; a < 2; a++) { var P = pathOf(T, c); if (!c.path) addArt(st, c.s + 5 + rand() * 6, (rand() * 2 - 1) * (P.hw - 1.4), true); } }
        else if (o.k === 'ressort') { if (c.air) continue; c.vy = 9.5; c.air = true; c.at = 0; c.y += 0.05; ev(st, 'boing', c.pid, j); }
        else if (o.k === 'mou') { bounce(st, c, cc[0], cc[1], rr, 0.6, o.v, false); if (!c.fin && c.safe <= 0) { c.safe = 0.8; ev(st, 'pardon', c.pid, j); } }
        else bounce(st, c, cc[0], cc[1], rr, 0.5, o.v, o.k === 'lourd');
      }
    }
    cs.forEach(function (q) { if (q.safe > 0) q.safe -= dt; });
    // cartons surprise
    for (j = 0; j < st.boites.length; j++) {
      if (st.boites[j] > 0) { st.boites[j] -= dt; continue; }
      var B = T.boites[j]; for (i = 0; i < n; i++) { c = cs[i]; if (c.fin || c.path || Math.abs(c.y - B.y) > 2.4 || (c.x - B.x) * (c.x - B.x) + (c.z - B.z) * (c.z - B.z) > 2.6) continue; st.boites[j] = 3.5; ev(st, 'boite', c.pid, j); if (!c.item && !c.rl) { c.rl = 0.9; c.next = C.pick(c.rank, n); } break; }
    }
    // articles à ramasser
    st.arts = st.arts.filter(function (a) {
      if (a.a > 0) { a.a -= dt; return true; }
      for (var i2 = 0; i2 < n; i2++) { var q2 = cs[i2]; if (!q2.fin && q2.arts < MAXART && Math.abs(q2.y - a.y) < 1.6 && (q2.x - a.x) * (q2.x - a.x) + (q2.z - a.z) * (q2.z - a.z) < 2.2) { q2.arts++; q2.stats.art++; ev(st, 'miam', q2.pid, a.k); return false; } }
      return true;
    });
    st.artT += dt; if (st.artT > 1.1) { st.artT = 0; if (st.arts.length < 12 + n) addArt(st); }
    moveEnts(st, dt);
    // micro
    if (st.off > 0) st.off -= dt;
    if (st.mic) { st.mic.t -= dt; if (st.mic.t <= 0) st.mic = null; }
    if (!st.first) { st.micT -= dt; if (st.micT <= 0) { st.micT = st.fou ? 6.5 + rand() * 2.5 : 12 + rand() * 4; if (!st.bag.length) st.bag = C.EVTS.slice().sort(function () { return rand() - 0.5; }); C.startEvent(st, st.bag.pop()); } }
  }
  function whack(st, a, b) {
    var sd = b.lat >= a.lat ? 1 : -1, A = C.pos(pathOf(st.track, b), b.path ? b.rs : b.s, 0);
    if (hurt(st, b, 'baguette', 0.7)) { b.vx += -Math.cos(A.h) * sd * 8; b.vz += Math.sin(A.h) * sd * 8; }
  }

  function closeManche(st) {
    var rk = ranked(st), mul = st.man === st.list.length - 1 && st.list.length > 1 ? 2 : 1, best = 0;
    rk.forEach(function (c) { best = Math.max(best, c.arts); });
    st.res = rk.map(function (c, i) { var p = (PTS[i] || 1) * mul, b = best > 0 && c.arts === best ? BASKET : 0; c.last = i; c.tot += p + b; return [c.pid, i + 1, c.fin ? r1(c.fin) : 0, c.arts, p, b, c.tot]; });
    st.ph = 'res'; st.t = 0; st.off = 0; st.mic = null; ev(st, 'res', '', st.man);
  }
  C.finalRanks = function (st) {
    var l = st.carts.slice().sort(function (a, b) { return b.tot - a.tot || a.last - b.last; }), out = {}; l.forEach(function (c, i) { out[c.pid] = i; }); return out;
  };

  C.hostTick = function (st, dt) {
    if (st.over) return null;
    st.T += dt; st.t += dt; st.tick++; st.snap = null;
    if (!st.carts.length) { st.over = true; return { ranking: [] }; }
    if (st.ph === 'pres') { if (st.t >= PRES_S) { st.ph = 'cd'; st.t = 0; st.carts.forEach(function (c) { c.canon = 0; }); } return null; }
    if (st.ph === 'cd') { if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; ev(st, 'go'); st.carts.forEach(function (c) { if (c.canon && c.id) { c.bo = 1.1; c.vx = Math.sin(c.h) * 9; c.vz = Math.cos(c.h) * 9; ev(st, 'boost', c.pid, 7); } c.id = 0; c.dn = 0; }); } return null; }
    st.acc += dt; while (st.acc >= SUB) { st.acc -= SUB; if (st.ph === 'run' && st.first) st.close -= SUB; physics(st, SUB); }
    if (st.ph === 'run') {
      var left = st.carts.filter(function (c) { return !c.fin; });
      // si tous les humains sont arrivés, on n'attend pas les robots plus de 3 s
      if (st.first && st.close > 3 && st.carts.some(function (c) { return c.human; }) && !left.some(function (c) { return c.human; })) st.close = 3;
      if (!left.length || (st.first && st.close <= 0) || st.rt >= MAX_RUN) closeManche(st);
      return null;
    }
    var lastOne = st.man >= st.list.length - 1;
    if (st.t >= (lastOne ? RESF_S : RES_S)) {
      if (lastOne) { st.over = true; st.ph = 'fin'; return { ranks: C.finalRanks(st) }; }
      st.man++; startManche(st);
    }
    return null;
  };

  C.snapshot = function (st) {
    if (st.snap) return st.snap;
    var L = st.list[st.man];
    var s = { p: st.ph, T: r2(st.T), t: r2(st.rt), c: L, m: [st.man, st.list.length], cd: st.ph === 'cd' ? r2(CD_S - st.t) : st.ph === 'pres' ? 9 : 0, fe: st.ph === 'run' && st.first ? Math.max(0, Math.ceil(st.close)) : -1, off: st.off > 0 ? 1 : 0,
      C: st.carts.map(function (c) {
        var fl = (c.air ? 1 : 0) | (c.sl > 0 ? 2 : 0) | (c.lent > 0 ? 4 : 0) | (c.shd > 0 ? 8 : 0) | (c.bag > 0 ? 16 : 0) | (c.far > 0 ? 32 : 0) | (c.rl > 0 ? 64 : 0) | (c.dep > 0 ? 128 : 0) | (c.inv > 0 ? 256 : 0) | (c.trick ? 512 : 0) | (c.dn ? 1024 : 0);
        return [c.pid, r2(c.x), r2(c.z), r2(c.y), r2(c.h), r1(c.vx), r1(c.vz), fl, r1(c.is), c.dd, r2(c.dc), r1(Math.max(0, c.bo)), r1(Math.max(0, c.sp)), c.item, c.rank + 1, c.lap, c.fin ? r1(c.fin) : 0, c.arts, c.path, c.i, r1(c.prog), c.tot, r2(c.cat), r1(c.vy), r1(c.w)];
      }),
      b: st.boites.map(function (t) { return t > 0 ? 0 : 1; }).join(''), k: st.broken.map(function (t) { return t > 0 ? 0 : 1; }).join(''),
      e: st.ents.map(function (e) { return [e.id, EK[e.k], r1(e.x), r1(e.z), r1(e.y), r1(e.h)]; }), a: st.arts.map(function (a) { return [a.id, a.k, r1(a.x), r1(a.z), r1(a.y)]; }),
      mic: st.mic ? [st.mic.n, st.mic.k, st.mic.al] : null, ev: st.ev };
    if (st.res && (st.ph === 'res' || st.ph === 'fin')) s.R = st.res;
    st.snap = s; return s;
  };
  // indices du tableau d'un caddie dans le snapshot
  C.I = { pid: 0, x: 1, z: 2, y: 3, h: 4, vx: 5, vz: 6, fl: 7, is: 8, dd: 9, dc: 10, bo: 11, sp: 12, item: 13, rank: 14, lap: 15, fin: 16, arts: 17, path: 18, i: 19, prog: 20, tot: 21, cat: 22, vy: 23, w: 24 };

  /* ------------------------------ pilote automatique (robots, arrivés, absents) ------------------------------ */
  // k : {x z y h vx vz path i s rs lat dd dc} ; o : {lane, t, calm, avoid:[[s,lat,r]], wantCut, drift, noise}
  C.drive = function (T, k, o) {
    var P = pathOf(T, k), s = k.path ? k.rs : k.s, f = k.vx * Math.sin(k.h) + k.vz * Math.cos(k.h), la = 4.5 + Math.max(0, f) * 0.42;
    var lane = o.lane || 0, i, tgt = null, lim = P.hw - 1.35;
    var hA = C.pos(P, s, 0).h, turn = 0;
    if (k.path) { lane = 0; if (s + la > P.L) tgt = C.pos(T, P.sb + (s + la - P.L), 0); }
    else {
      turn = wrapA(C.pos(T, s + la + 7, 0).h - hA);
      if (Math.abs(turn) > 0.35 && !o.calm) lane = lane * 0.4 + (turn > 0 ? -1 : 1) * (o.cut === undefined ? 2.2 : o.cut);
      (o.avoid || []).forEach(function (a) { // [s, lat, rayon] : on passe du côté le plus large
        var ds = dS(T, s, a[0]); if (ds < 0.5 || ds > 15) return; var m = a[2] + 1.5; if (Math.abs(lane - a[1]) >= m) return;
        var L1 = a[1] - m, L2 = a[1] + m; lane = L1 < -lim ? L2 : L2 > lim ? L1 : Math.abs(k.lat - L1) < Math.abs(k.lat - L2) ? L1 : L2;
      });
      if (o.wantCut) for (i = 0; i < T.racc.length; i++) { var Q = T.racc[i], da = dS(T, s, Q.sa); if (da < la + 1 && da > -3) { tgt = C.pos(Q, Math.max(1, la - da), 0); turn = 0; } }
    }
    lane = clamp(lane, -lim, lim);
    if (!tgt) tgt = C.pos(P, s + la, lane);
    var a = wrapA(Math.atan2(tgt.x - k.x, tgt.z - k.z) - k.h), st = clamp(-a * (o.gain || 2.1), -1, 1), d = 0;
    if (o.drift && !k.path && f > 11) {
      var need = wrapA(C.pos(T, s + 9, 0).h - k.h), into = -Math.sign(need);
      if (!k.dd) { if (Math.abs(need) > 0.75) { d = 1; st = into; } }
      else { d = 1; if (Math.abs(need) < 0.24 || (need > 0 ? -1 : 1) !== k.dd || Math.abs(k.lat) > lim + 0.6 && k.lat * k.dd < 0 && Math.abs(need) < 0.4) d = 0; else st = clamp(-a * 2.4, -1, 1); }
    }
    return { s: Math.round(st * 20) / 20, d: d };
  };

  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; }
  var OB = [];
  C.bot = function (s, pid, lv) {
    if (!s || (s.p !== 'run' && s.p !== 'cd')) return null;
    var I = C.I, me = null, i; for (i = 0; i < s.C.length; i++) if (s.C[i][0] === pid) me = s.C[i];
    if (!me || me[I.fin]) return null;
    var hs = hash(pid);
    if (s.p === 'cd') { if (lv === 'facile') return null; var go = s.cd < 0.5 && (lv === 'fort' || hs % 3 === 0); return { t: 'in', s: 0, d: go ? 1 : 0 }; }
    var T = C.track(s.c[0], s.c[1]), k = { x: me[1], z: me[2], y: me[3], h: me[4], vx: me[5], vz: me[6], path: me[I.path], i: me[I.i], s: 0, rs: 0, lat: 0, dd: me[I.dd], dc: me[I.dc] };
    if (k.path) k.rs = near(T.racc[k.path - 1], 0, 999, k.x, k.z, N2).s;
    locate(T, k, R);
    var fl = me[I.fl], f = Math.max(4, Math.hypot(k.vx, k.vz)), noise = lv === 'facile' ? 0.42 : lv === 'fort' ? 0.03 : 0.14;
    if (fl & 32) noise += 0.5; if (s.off) noise += lv === 'fort' ? 0.05 : 0.15;
    // bonus
    var it = me[I.item];
    if (it && !(fl & 64) && me[I.sp] <= 0) {
      var ahead = 99, behind = 99; s.C.forEach(function (o) { if (o === me || o[I.fin]) return; var d = o[I.prog] - me[I.prog]; if (d > 0) ahead = Math.min(ahead, d); else behind = Math.min(behind, -d); });
      var ok = it === 'pasteque' ? ahead < 32 : it === 'savon' || it === 'farine' ? behind < 16 : it === 'baguette' ? Math.min(ahead, behind) < 7 : it === 'soda' ? !k.dd && Math.abs(wrapA(C.pos(T, k.s + 16, 0).h - k.h)) < 0.4 && !k.path : it === 'carton' ? (behind < 14 || me[I.rank] < 3) : true;
      var pr = lv === 'facile' ? 0.012 : lv === 'fort' ? 0.25 : 0.07; if (lv === 'facile' ? rand() < pr : ok ? rand() < pr : rand() < 0.002) return { t: 'bt', id: 'obj', d: 1 };
    }
    // obstacles devant
    var av = [], blind = lv === 'facile' && (hs + Math.floor(s.t / 3)) % 5 < 2;
    if (!blind) {
      T.obs.forEach(function (o, idx) {
        if (o.path || s.k.charAt(idx) === '0' || o.k === 'ressort') return; var ds = dS(T, k.s, o.s); if (ds < -1 || ds > 17 + (o.long || 0)) return;
        if (o.k === 'porte') { var om = (o.lat0 + o.lat1) / 2; av.push([o.s, om, (o.lat1 - o.lat0) / 2 - 0.4]); return; }
        C.obsAt(T, o, s.t + Math.max(0, ds) / f, OB).forEach(function (c) { near(T, Math.round(o.s / T.ds) % T.n, 12, c[0], c[1], N2); if (Math.abs(N2.lat) < T.hw + 1) av.push([N2.s, N2.lat, c[2]]); });
      });
      s.e.forEach(function (e) { var kd = e[1]; if (kd === EK.or || kd === EK.poulet || kd === EK.pasteque || kd === EK.ballon) return; near(T, k.i + 7, 12, e[2], e[3], N2); if (Math.abs(N2.lat) < T.hw && N2.d < 60) av.push([N2.s, N2.lat, kd === EK.farine ? 1.8 : kd === EK.palette ? 1.4 : 0.7]); });
    }
    // couloir visé : sa file, un carton surprise ou un tapis doré à portée
    var lane = ((hs % 7) - 3) * 0.9; if (lv === 'facile') lane = Math.sin(s.t * 0.9 + hs) * 3.6;
    else if (!blind) {
      var tb = 99;
      if (!it && !(fl & 64)) T.boites.forEach(function (B, bi) { if (s.b.charAt(bi) !== '1') return; var ds = dS(T, k.s, B.s); if (ds > 2 && ds < 22) { var sc = Math.abs(B.lat - k.lat); if (sc < tb) { tb = sc; lane = B.lat; } } });
      if (tb > 90 && lv === 'fort') T.zones.forEach(function (z) { var ds = dS(T, k.s, z.s); if (ds > -2 && ds < 16 && (z.k === 'or' || z.v > 0)) lane = (z.l0 + z.l1) / 2; });
    }
    // raccourci : seulement si la porte sera ouverte (fort) ou au petit bonheur
    var cut = false; T.racc.forEach(function (P) {
      var ds = dS(T, k.s, P.sa); if (ds < -4 || ds > 15) return; var roll = (hs + me[I.lap] * 7 + s.m[0] * 3) % 10; if (roll >= (lv === 'fort' ? 8 : lv === 'normal' ? 3 : 0)) return;
      cut = true; T.obs.forEach(function (o) { if (o.path === P.idx && o.k === 'porte' && lv === 'fort') { var eta = (Math.max(0, ds) + o.s) / 11; if (C.doorOpen(o, s.t + eta) < 0.6 || C.doorOpen(o, s.t + eta + 0.35) < 0.6) cut = false; } });
    });
    var r = C.drive(T, k, { lane: lane, avoid: av, wantCut: cut, drift: lv === 'facile' ? false : lv === 'fort' || (hs + Math.floor(s.t / 5)) % 3 > 0, cut: lv === 'fort' ? 2.9 : lv === 'facile' ? 0.3 : 1.8, gain: lv === 'facile' ? 1.5 : 2.2 });
    r.s = clamp(r.s + Math.sin(s.t * 5.3 + hs) * noise + (rand() - 0.5) * noise, -1, 1);
    // saute les flaques et fait des figures sur les tremplins
    if (lv !== 'facile' && !r.d && !(fl & 1024)) {
      if ((fl & 1) && !(fl & 512) && me[I.vy] > 0.5 && me[I.vy] < 5 && rand() < (lv === 'fort' ? 0.35 : 0.1)) r.d = 1;
      else if (lv === 'fort') s.e.forEach(function (e) { if (e[1] > 1) return; var dx = e[2] - k.x, dz = e[3] - k.z, al = dx * Math.sin(k.h) + dz * Math.cos(k.h); if (al > 0.5 && al < 3.4 && Math.abs(dx * -Math.cos(k.h) + dz * Math.sin(k.h)) < 1.4) { r.d = 1; r.s = 0; } });
    }
    return { t: 'in', s: Math.round(r.s * 20) / 20, d: r.d };
  };
})(typeof window !== 'undefined' ? window : globalThis);
