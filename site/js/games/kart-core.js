/* Turbo Galets — logique pure (circuits, physique arcade ASSISTÉE, objets, robots). Sans DOM.
 * Partagé par l'hôte (autorité) et les clients (prédiction de leur propre kart, décor).
 * Expose global.KartLib ; le jeu est enregistré dans kart.js.
 *
 * Conduite (refonte « tout le monde peut jouer ») :
 *  - accélération automatique, pas de frein ;
 *  - le kart suit tout seul la courbe de la piste : la direction ne sert qu'à se décaler à gauche / à droite
 *    (entrée unique s ∈ [-1, 1]) ; au neutre, il revient doucement vers le milieu ;
 *  - dans les virages, la vitesse pousse un peu vers l'extérieur (il faut « tenir » le virage) ;
 *  - bords doux : le kart glisse le long du bord au lieu de s'arrêter ;
 *  - tenir le virage vers l'intérieur assez longtemps = dérapage automatique qui charge un mini-turbo,
 *    relâcher (ou sortir du virage) = turbo.
 */
(function (global) {
  'use strict';
  var K = global.KartLib = global.KartLib || {};

  var LAPS = 3, STEP = 2, HW = 10.5, CURB = 1.2, WALL = 14.5, KR = 1.25, EDGE = HW + 0.4;
  var MAXS = 31, TURBO_S = 44, ACC = 20, LATV = 11, CENTER = 0.16, CF = 0.11;
  var SUB = 1 / 60, END_AFTER = 20, MAX_RACE = 240;
  var ITEMS = ['turbo', 'huile', 'fusee', 'bouclier'];
  K.C = { LAPS: LAPS, STEP: STEP, HW: HW, CURB: CURB, WALL: WALL, EDGE: EDGE, MAXS: MAXS, TURBO_S: TURBO_S, ITEMS: ITEMS, END_AFTER: END_AFTER };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrapA(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r1(v) { return Math.round(v * 10) / 10; }
  K.clamp = clamp; K.wrapA = wrapA;

  /* --------------------------- circuits --------------------------- */
  // Points de contrôle [x, z, y] parcourus par une spline de Catmull-Rom fermée (agrandie ×sc puis lissée).
  var CIRCUITS = {
    anneau: {
      n: 'Anneau des Galets', sc: 1.15,
      pts: [[0, -100, 0], [60, -104, 0], [118, -86, 0], [146, -36, 0], [134, 14, 0.5], [96, 30, 1], [70, 54, 1], [80, 96, 1.5], [52, 132, 1],
        [-6, 140, 0.5], [-58, 126, 0], [-74, 86, 0], [-112, 64, 0], [-138, 18, 0], [-128, -44, 0], [-74, -92, 0]],
      ramps: [], pads: [{ at: 0.6, lat: 0 }, { at: 0.93, lat: -3 }],
      boxes: [0.2, 0.46, 0.76]
    },
    huit: {
      n: 'Le Grand Huit',
      fn: function (t) { var a = t * Math.PI * 2 + Math.PI / 2; return [150 * Math.sin(a), 78 * Math.sin(2 * a), 7.5 * (1 + Math.cos(a)) / 2]; },
      ramps: [], pads: [{ at: 0.16, lat: 0 }, { at: 0.66, lat: 0 }],
      boxes: [0.09, 0.4, 0.6, 0.88]
    },
    col: {
      n: 'Col des Cimes', sc: 1.1,
      pts: [[0, -110, 0], [70, -112, 2], [120, -84, 6], [128, -30, 11], [96, 6, 15], [50, 8, 17], [28, 40, 19], [56, 76, 21], [108, 86, 22], [130, 128, 20],
        [90, 160, 16], [26, 150, 12], [-30, 126, 9], [-50, 80, 8], [-96, 66, 7], [-130, 26, 5], [-126, -36, 3], [-80, -88, 1]],
      ramps: [{ at: 0.075, len: 14, h: 2.6 }, { at: 0.555, len: 14, h: 2.4 }, { at: 0.83, len: 12, h: 2.2 }],
      pads: [{ at: 0.3, lat: 0 }],
      boxes: [0.2, 0.45, 0.7]
    }
  };
  K.CIRCUITS = CIRCUITS;
  K.CIRCUIT_IDS = ['anneau', 'huit', 'col'];

  function catmull(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t, o = [];
    for (var i = 0; i < 3; i++) o.push(0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
    return o;
  }
  // lissage (moyenne glissante circulaire) : adoucit les épingles pour une piste large
  function smooth(raw, win, iter) {
    var n = raw.length;
    for (var it = 0; it < iter; it++) {
      var out = [];
      for (var i = 0; i < n; i++) {
        var sx = 0, sz = 0;
        for (var d = -win; d <= win; d++) { var q = raw[(i + d + n) % n]; sx += q[0]; sz += q[1]; }
        out.push([sx / (2 * win + 1), sz / (2 * win + 1), raw[i][2]]);
      }
      raw = out;
    }
    return raw;
  }

  var cache = {};
  K.track = function (id) {
    if (!CIRCUITS[id]) id = 'anneau';
    if (cache[id]) return cache[id];
    var C = CIRCUITS[id], raw = [], i, j;
    if (C.fn) { for (i = 0; i < 1600; i++) raw.push(C.fn(i / 1600)); }
    else {
      var sc = C.sc || 1, P = C.pts.map(function (p) { return [p[0] * sc, p[1] * sc, p[2]]; }), n = P.length;
      for (i = 0; i < n; i++) for (j = 0; j < 40; j++) raw.push(catmull(P[(i - 1 + n) % n], P[i], P[(i + 1) % n], P[(i + 2) % n], j / 40));
      raw = smooth(raw, 6, 5);
    }
    // abscisse curviligne (plan xz)
    var cum = [0];
    for (i = 1; i <= raw.length; i++) { var a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    var total = cum[raw.length], N = Math.round(total / STEP), L = N * STEP, pts = [], k = 0;
    for (i = 0; i < N; i++) {
      var s = i * total / N;
      while (cum[k + 1] < s) k++;
      var u = (s - cum[k]) / (cum[k + 1] - cum[k] || 1), A = raw[k], B = raw[(k + 1) % raw.length];
      pts.push({ x: A[0] + (B[0] - A[0]) * u, z: A[1] + (B[1] - A[1]) * u, y: A[2] + (B[2] - A[2]) * u, s: i * STEP, ramp: 0, pad: 0 });
    }
    // tremplins : montée linéaire puis chute franche (le kart décolle)
    (C.ramps || []).forEach(function (r) {
      var i0 = Math.round(r.at * N), m = Math.round(r.len / STEP);
      for (var q = 0; q <= m; q++) { var p = pts[(i0 + q) % N]; p.y += r.h * q / m; p.ramp = q === m ? 2 : 1; }
    });
    (C.pads || []).forEach(function (pd) {
      var i0 = Math.round(pd.at * N);
      for (var q = 0; q < 4; q++) pts[(i0 + q) % N].pad = 1 + (pd.lat + 10);
    });
    for (i = 0; i < N; i++) {
      var pn = pts[(i + 1) % N], pp = pts[(i - 1 + N) % N], p = pts[i];
      var tx = pn.x - pp.x, tz = pn.z - pp.z, l = Math.hypot(tx, tz) || 1;
      p.tx = tx / l; p.tz = tz / l; p.nx = -p.tz; p.nz = p.tx; // droite = (-tz, tx)
      p.h = Math.atan2(p.tx, p.tz);
    }
    for (i = 0; i < N; i++) {
      var q1 = pts[(i + 2) % N], q0 = pts[(i - 2 + N) % N];
      pts[i].curv = wrapA(q1.h - q0.h) / (4 * STEP); // > 0 : virage à gauche
    }
    // courbure « à venir » lissée (sur ~16 m) pour l'aide, le dérapage et les robots
    for (i = 0; i < N; i++) { var cs = 0; for (j = 0; j < 8; j++) cs += pts[(i + j) % N].curv; pts[i].ca = cs / 8; }
    var T = { id: id, n: C.n, p: pts, N: N, L: L, boxes: [], pads: [] };
    (C.boxes || []).forEach(function (f) {
      var s = f * L;
      [-7.5, -2.5, 2.5, 7.5].forEach(function (lat) { var q = K.posAt(T, s, lat); T.boxes.push({ x: q.x, z: q.z, y: q.y, s: s, lat: lat }); });
    });
    var mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
    pts.forEach(function (p) { mnx = Math.min(mnx, p.x); mxx = Math.max(mxx, p.x); mnz = Math.min(mnz, p.z); mxz = Math.max(mxz, p.z); });
    T.bounds = { x0: mnx, x1: mxx, z0: mnz, z1: mxz };
    cache[id] = T;
    return T;
  };

  K.posAt = function (T, s, lat) {
    s = ((s % T.L) + T.L) % T.L;
    var f = s / STEP, i = Math.floor(f) % T.N, u = f - Math.floor(f), A = T.p[i], B = T.p[(i + 1) % T.N];
    var x = A.x + (B.x - A.x) * u, z = A.z + (B.z - A.z) * u, y = A.y + (B.y - A.y) * u;
    var nx = A.nx + (B.nx - A.nx) * u, nz = A.nz + (B.nz - A.nz) * u;
    return { x: x + nx * lat, z: z + nz * lat, y: y, h: Math.atan2(A.tx + (B.tx - A.tx) * u, A.tz + (B.tz - A.tz) * u), si: i };
  };

  // Recherche locale du point de piste le plus proche (gère le croisement du huit)
  K.locate = function (T, o) {
    var N = T.N, best = o.si, bd = 1e18;
    for (var d = -5; d <= 9; d++) {
      var j = ((o.si + d) % N + N) % N, p = T.p[j], dx = o.x - p.x, dz = o.z - p.z;
      var dd = dx * dx + dz * dz + (Math.abs(p.y - o.y) > 4.5 ? 1e5 : 0);
      if (dd < bd) { bd = dd; best = j; }
    }
    var P = T.p[best], al = (o.x - P.x) * P.tx + (o.z - P.z) * P.tz;
    if (al < 0) { best = (best - 1 + N) % N; P = T.p[best]; al = (o.x - P.x) * P.tx + (o.z - P.z) * P.tz; }
    var Q = T.p[(best + 1) % N], u = clamp(al / STEP, 0, 1.2);
    o.si = best;
    o.lat = (o.x - P.x) * P.nx + (o.z - P.z) * P.nz;
    o.ts = P.s + al;
    return P.y + (Q.y - P.y) * Math.min(u, 1);
  };

  function env(theme) {
    var id = theme && theme.id ? theme.id : theme;
    return { g: id === 'espace' ? 14 : 32, grip: id === 'noel' ? 0.85 : 1, id: id || '' };
  }
  K.env = env;

  /* --------------------------- physique d'un kart --------------------------- */
  // k : {x,z,y,vy,h,vx,vz,f,air,si,lat,ts,prog,dd,dc,dl,dh,dg,tb,sp,shd,off,edge,stk,bump}
  function stepKart(k, inp, dt, T, E) {
    var st = inp ? clamp(+inp.s || 0, -1, 1) : 0;
    if (k.sp > 0) st = 0;
    var P = T.p[k.si], N = T.N;
    if (k.auto) st = clamp(((k.lane || 0) - k.lat) * 0.25, -0.7, 0.7);
    var ch = Math.cos(k.h), sh = Math.sin(k.h);
    var f = k.vx * sh + k.vz * ch, l = k.vx * -ch + k.vz * sh;
    // ----- vitesse (accélération automatique)
    var maxS = MAXS * (k.cat || 1);
    if (k.off) maxS *= 0.72;
    if (k.edge) maxS *= 0.93;
    if (k.tb > 0) maxS = Math.max(maxS, TURBO_S);
    if (k.auto) maxS = 24;
    var accel = k.tb > 0 ? ACC * 3 : ACC;
    if (k.sp > 0) f *= Math.exp(-2.4 * dt);
    else if (f < maxS) f += accel * Math.max(0.2, 1 - f / maxS) * dt * (k.air ? 0.3 : 1);
    if (f > maxS) f = Math.max(maxS, f - 22 * dt);
    if (f < 0) f = Math.min(0, f + 30 * dt);
    // ----- direction assistée : cap de la piste un peu devant + décalage latéral voulu
    var look = 2 + Math.max(0, f) * 0.1, hA = K.posAt(T, (k.ts || P.s) + look, 0).h;
    var ca = T.p[(k.si + 2) % N].ca;
    var spdK = clamp(f / 14, 0, 1);
    var vlat = st * LATV * (0.5 + 0.5 * spdK);
    if (Math.abs(st) < 0.15 && !k.auto) vlat -= k.lat * CENTER;               // retour doux au milieu
    vlat += ca * f * f * CF * (k.dd ? 0.2 : 1);                                // la vitesse pousse vers l'extérieur du virage
    // bords doux : on ralentit l'approche puis on glisse le long du bord
    if (vlat > 0 && k.lat > EDGE - 3.5) vlat *= clamp((EDGE - k.lat) / 3.5, 0, 1);
    if (vlat < 0 && k.lat < -EDGE + 3.5) vlat *= clamp((EDGE + k.lat) / 3.5, 0, 1);
    if (k.lat > EDGE) vlat = Math.min(vlat, -(k.lat - EDGE) * 2.5);
    if (k.lat < -EDGE) vlat = Math.max(vlat, (-EDGE - k.lat) * 2.5);
    k.edge = Math.abs(k.lat) > EDGE - 0.6 && (st * k.lat > 0 || ca * k.lat > 0.0) ? 1 : 0;
    var want = hA - Math.atan2(vlat, Math.max(f, 7));
    var dh = wrapA(want - k.h), rate = k.air ? 1.5 : k.sp > 0 ? 2.5 : 7.5;
    k.h = wrapA(k.h + clamp(dh * rate * dt, -3.6 * dt, 3.6 * dt));
    // ----- dérapage automatique : tenir le virage vers l'intérieur
    var into = st * ca < 0 && Math.abs(st) > 0.5 && Math.abs(ca) > 0.007;
    var canDrift = !k.air && f > 15 && k.sp <= 0 && !k.auto;
    if (!k.dd) {
      k.dh = into && canDrift ? (k.dh || 0) + dt : 0;
      if (k.dh > 0.22) { k.dd = st > 0 ? 1 : -1; k.dc = 0; k.dl = 0; k.dg = 0; k.hop = 0.25; k.dh = 0; }
    } else {
      var hold = st * k.dd > 0.3 && canDrift;
      k.dg = into ? 0 : (k.dg || 0) + dt;                                         // virage fini ?
      if (hold && into) { k.dc += dt; k.dl = k.dc > 1.5 ? 2 : k.dc > 0.6 ? 1 : 0; }
      if (!hold || k.dg > 0.35) {
        if (k.dl > 0 && k.sp <= 0) { k.tb = Math.max(k.tb, k.dl === 2 ? 1.4 : 0.8); k.boostN = (k.boostN || 0) + 1; }
        k.dd = 0; k.dc = 0; k.dl = 0; k.dg = 0;
      }
    }
    if (k.hop > 0) k.hop -= dt;
    // ----- vitesses
    var grip = 9 * E.grip * (k.air ? 0.15 : 1);
    l *= Math.exp(-grip * dt);
    ch = Math.cos(k.h); sh = Math.sin(k.h);
    k.vx = sh * f - ch * l; k.vz = ch * f + sh * l; k.f = f;
    k.x += k.vx * dt; k.z += k.vz * dt;
    var oldS = k.ts;
    var gy = K.locate(T, k);
    // murs (rarement touchés grâce aux bords doux) : on glisse, sans rebond
    var lim = WALL - KR;
    if (Math.abs(k.lat) > lim) {
      var Pw = T.p[k.si], sg = k.lat > 0 ? 1 : -1, over = k.lat - sg * lim;
      k.x -= Pw.nx * over; k.z -= Pw.nz * over; k.lat = sg * lim;
      var vn = k.vx * Pw.nx + k.vz * Pw.nz;
      if (vn * sg > 0) { k.vx -= Pw.nx * vn; k.vz -= Pw.nz * vn; k.vx *= 0.99; k.vz *= 0.99; if (vn * sg > 4) k.bumpN = (k.bumpN || 0) + 1; }
    }
    k.off = Math.abs(k.lat) > HW + CURB * 0.8;
    // progression (tours)
    var dS = k.ts - oldS;
    if (dS > T.L / 2) dS -= T.L; else if (dS < -T.L / 2) dS += T.L;
    k.prog += dS;
    // vertical
    if (k.air) {
      k.vy -= E.g * dt; k.y += k.vy * dt;
      if (k.y <= gy) { k.y = gy; k.air = false; k.land = Math.min(1, -k.vy / 12); k.vy = 0; }
    } else {
      var ball = k.y + k.vy * dt - 0.5 * E.g * dt * dt;
      if (gy < ball - 0.06 && k.vy > 1.5) { k.air = true; k.y = ball; k.vy -= E.g * dt; }
      else { k.vy = (gy - k.y) / dt; k.y = gy; if (k.vy > 14) k.vy = 14; }
    }
    // plaques turbo (larges)
    var pP = T.p[k.si];
    if (!k.air && pP.pad && Math.abs(k.lat - (pP.pad - 11)) < 4.2) k.tb = Math.max(k.tb, 1.0);
    // coincé ? petit coup de pouce automatique
    if (!k.auto && k.sp <= 0 && f < 4 && k.go) { k.stk = (k.stk || 0) + dt; if (k.stk > 1.2) { k.stk = 0; k.tb = Math.max(k.tb, 0.6); } } else k.stk = 0;
    if (k.tb > 0) k.tb -= dt;
    if (k.sp > 0) k.sp -= dt;
    if (k.shd > 0) k.shd -= dt;
    return k;
  }
  K.stepKart = stepKart;

  function newKart(T, p, i) {
    var row = Math.floor(i / 2), col = i % 2;
    var s = -8 - row * 8.5 - col * 3, lat = col ? 4.2 : -4.2;
    var q = K.posAt(T, s, lat);
    var k = { pid: p.pid, human: !p.bot, x: q.x, z: q.z, y: q.y, vy: 0, h: q.h, vx: 0, vz: 0, f: 0, air: false, si: q.si, lat: lat, ts: 0, prog: 0,
      dd: 0, dc: 0, dl: 0, dh: 0, dg: 0, tb: 0, sp: 0, shd: 0, off: false, edge: 0, hop: 0, item: '', rl: 0, lap: 1, fin: 0, rank: i, auto: false,
      lane: ((i * 37) % 7 - 3) * 1.3, inp: { s: 0 }, cat: 1, bumpN: 0, boostN: 0, go: false };
    K.locate(T, k);
    k.prog = k.ts > T.L / 2 ? k.ts - T.L : k.ts;
    return k;
  }

  /* --------------------------- hôte --------------------------- */
  K.hostInit = function (players, opts) {
    opts = opts || {};
    var cid = K.CIRCUIT_IDS.indexOf(opts.circuit) >= 0 ? opts.circuit : K.CIRCUIT_IDS[Math.floor(Math.random() * 3)];
    var T = K.track(cid), th = opts.theme && opts.theme.id ? opts.theme.id : (typeof opts.theme === 'string' ? opts.theme : 'printemps');
    var st = { c: cid, th: th, T: T, E: env(th), t: -3.4, acc: 0, karts: [], boxes: T.boxes.map(function () { return 0; }),
      oils: [], rockets: [], ev: [], evN: 0, nid: 1, order: [], firstFin: 0, done: false, reported: false, tick: 0, snap: null };
    players.slice().forEach(function (p, i) { st.karts.push(newKart(T, p, i)); });
    return st;
  };
  function kartOf(st, pid) { for (var i = 0; i < st.karts.length; i++) if (st.karts[i].pid === pid) return st.karts[i]; return null; }
  function ev(st, type, pid, extra) { st.evN++; st.ev.push({ n: st.evN, k: type, p: pid, i: extra || '' }); if (st.ev.length > 10) st.ev.shift(); }

  K.hostInput = function (st, pid, m) {
    var k = kartOf(st, pid); if (!k || !m || typeof m !== 'object') return;
    if (m.t === 'in') {
      k.inp = { s: clamp(Math.round((+m.s || 0) * 20) / 20, -1, 1) };
    } else if (m.t === 'use') {
      if (st.t < 0 || k.fin || !k.item || k.rl > 0 || k.sp > 0) return;
      useItem(st, k);
    }
  };
  K.hostLeave = function (st, pid) {
    st.karts = st.karts.filter(function (k) { return k.pid !== pid; });
    st.order = st.order.filter(function (p) { return p !== pid; });
  };

  function ranked(st) {
    return st.karts.slice().sort(function (a, b) {
      if (a.fin && b.fin) return a.fin - b.fin;
      if (a.fin) return -1; if (b.fin) return 1;
      return b.prog - a.prog;
    });
  }

  function pickItem(rank, n) {
    var f = n > 1 ? rank / (n - 1) : 0;
    var w = { turbo: 18 + 34 * f, huile: 40 - 32 * f, fusee: rank === 0 ? 3 : 12 + 24 * f, bouclier: 30 - 14 * f };
    var tot = 0, k; for (k in w) tot += w[k];
    var r = Math.random() * tot;
    for (k in w) { r -= w[k]; if (r <= 0) return k; }
    return 'turbo';
  }

  function useItem(st, k) {
    var it = k.item; k.item = '';
    if (it === 'turbo') k.tb = Math.max(k.tb, 1.8 + (k.rank > 0 ? 0.4 : 0));
    else if (it === 'bouclier') k.shd = 10;
    else if (it === 'huile') {
      var bx = k.x - Math.sin(k.h) * 3.8, bz = k.z - Math.cos(k.h) * 3.8;
      st.oils.push({ id: st.nid++, x: bx, z: bz, y: k.y, t: 25, arm: 0.4 });
      if (st.oils.length > 10) st.oils.shift();
    } else if (it === 'fusee') {
      var rk = ranked(st), idx = rk.indexOf(k), tgt = null;
      for (var i = idx - 1; i >= 0; i--) if (!rk[i].fin) { tgt = rk[i].pid; break; }
      st.rockets.push({ id: st.nid++, own: k.pid, tg: tgt, x: k.x + Math.sin(k.h) * 2.5, z: k.z + Math.cos(k.h) * 2.5, y: k.y + 0.8, h: k.h, si: k.si, lat: k.lat, ts: k.ts, life: 7 });
    }
    ev(st, 'use', k.pid, it);
  }

  function hit(st, k, why) {
    if (k.fin) return;
    if (k.shd > 0) { k.shd = 0; ev(st, 'block', k.pid, why); return; }
    k.sp = why === 'fusee' ? 1.3 : 0.95; k.tb = 0; k.dd = 0; k.dl = 0; k.dc = 0; k.dh = 0;
    if (why === 'fusee') { k.vy = 7; k.air = true; }
    ev(st, 'hit', k.pid, why);
  }

  function physics(st, dt) {
    var T = st.T, E = st.E, ks = st.karts, i, j;
    var rk = ranked(st), n = ks.length;
    // rattrapage léger : les derniers vont un peu plus vite (un peu plus pour les humains)
    rk.forEach(function (k, r) { var f = n > 1 ? r / (n - 1) : 0; k.rank = r; k.cat = 1 + f * (k.human ? 0.12 : 0.06); });
    for (i = 0; i < n; i++) {
      var k = ks[i];
      k.go = true;
      stepKart(k, k.inp, dt, T, E);
      if (!k.fin && k.prog >= LAPS * T.L) {
        k.fin = Math.max(0.01, st.t); k.auto = true; k.item = ''; st.order.push(k.pid); ev(st, 'fin', k.pid, String(st.order.length));
        if (!st.firstFin) st.firstFin = st.t;
      }
      var lap = Math.max(1, Math.min(LAPS, Math.floor(k.prog / T.L) + 1));
      if (lap > k.lap && !k.fin) { k.lap = lap; ev(st, 'lap', k.pid, String(lap)); }
    }
    // collisions entre karts (bousculades)
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      var a = ks[i], b = ks[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
      if (d2 > 4 * KR * KR || d2 < 1e-6 || Math.abs(a.y - b.y) > 2) continue;
      var d = Math.sqrt(d2), nx = dx / d, nz = dz / d, ov = 2 * KR - d;
      var wa = a.shd > 0 || a.tb > 0 ? 0.25 : 0.5, wb = b.shd > 0 || b.tb > 0 ? 0.25 : 0.5;
      if (wa === wb) { wa = wb = 0.5; } else { var s = wa + wb; wa /= s; wb /= s; }
      a.x -= nx * ov * wa; a.z -= nz * ov * wa; b.x += nx * ov * wb; b.z += nz * ov * wb;
      var rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv < 0) {
        var imp = -rv * 0.8 + 2;
        a.vx -= nx * imp * wa * 2; a.vz -= nz * imp * wa * 2; b.vx += nx * imp * wb * 2; b.vz += nz * imp * wb * 2;
        if (-rv > 2.5) { a.bumpN++; b.bumpN++; }
      }
    }
    // boîtes
    st.boxes.forEach(function (t, bi) {
      if (t > 0) { st.boxes[bi] = Math.max(0, t - dt); return; }
      var B = T.boxes[bi];
      for (var q = 0; q < n; q++) {
        var k = ks[q], dx = k.x - B.x, dz = k.z - B.z;
        if (dx * dx + dz * dz < 6.3 && Math.abs(k.y - B.y) < 3) {
          st.boxes[bi] = 3;
          if (!k.item && !k.rl && !k.fin) { k.rl = 1.1; k.next = pickItem(k.rank, n); ev(st, 'box', k.pid); }
          break;
        }
      }
    });
    ks.forEach(function (k) { if (k.rl > 0) { k.rl -= dt; if (k.rl <= 0) { k.rl = 0; k.item = k.next || 'turbo'; ev(st, 'item', k.pid, k.item); } } });
    // flaques
    st.oils = st.oils.filter(function (o) {
      o.t -= dt; if (o.arm > 0) o.arm -= dt;
      if (o.t <= 0) return false;
      if (o.arm > 0) return true;
      for (var q = 0; q < n; q++) {
        var k = ks[q], dx = k.x - o.x, dz = k.z - o.z;
        if (dx * dx + dz * dz < 4 && !k.air && Math.abs(k.y - o.y) < 2) { hit(st, k, 'huile'); return false; }
      }
      return true;
    });
    // fusées chercheuses
    st.rockets = st.rockets.filter(function (r) {
      r.life -= dt; if (r.life <= 0) return false;
      var tg = r.tg ? kartOf(st, r.tg) : null, ax, az;
      if (tg && tg.fin) tg = null;
      var near = tg && Math.hypot(tg.x - r.x, tg.z - r.z) < 30;
      if (near) { ax = tg.x; az = tg.z; }
      else { var q = K.posAt(T, r.ts + 14, tg ? clamp(tg.lat, -7, 7) : r.lat * 0.8); ax = q.x; az = q.z; }
      var want = Math.atan2(ax - r.x, az - r.z), da = wrapA(want - r.h);
      r.h = wrapA(r.h + clamp(da, -7 * dt, 7 * dt));
      var spd = 60;
      r.x += Math.sin(r.h) * spd * dt; r.z += Math.cos(r.h) * spd * dt;
      var gy = K.locate(T, r);
      if (Math.abs(r.lat) > WALL - 0.5) { var P = T.p[r.si], sg = r.lat > 0 ? 1 : -1; r.x -= P.nx * (r.lat - sg * (WALL - 0.5)); r.z -= P.nz * (r.lat - sg * (WALL - 0.5)); }
      r.y += (gy + 0.9 - r.y) * Math.min(1, dt * 10);
      for (var q2 = 0; q2 < n; q2++) {
        var k = ks[q2]; if (k.pid === r.own && r.life > 6.4) continue;
        var dx = k.x - r.x, dz = k.z - r.z;
        if (dx * dx + dz * dz < 5.3 && Math.abs(k.y - r.y) < 2.5) { hit(st, k, 'fusee'); return false; }
      }
      return true;
    });
  }

  K.hostTick = function (st, dt) {
    if (st.done) { if (!st.reported) { st.reported = true; return { ranking: st.ranking }; } return null; }
    st.tick++;
    if (st.t < 0) {
      st.t += dt;
      st.karts.forEach(function (k) { k.vx = k.vz = 0; });
      if (st.t >= 0) ev(st, 'go', '');
      st.snap = null;
      return null;
    }
    st.acc += dt;
    while (st.acc >= SUB) { st.acc -= SUB; st.t += SUB; physics(st, SUB); }
    st.snap = null;
    var active = st.karts.filter(function (k) { return !k.fin; });
    if (!st.karts.length || !active.length || (st.firstFin && st.t - st.firstFin >= END_AFTER) || st.t >= MAX_RACE) {
      st.done = true;
      st.ranking = ranked(st).map(function (k) { return k.pid; });
      st.reported = true;
      return { ranking: st.ranking };
    }
    return null;
  };

  K.snapshot = function (st, pid) {
    if (!st.snap || st.snapTick !== st.tick) {
      st.snapTick = st.tick;
      var bm = ''; st.boxes.forEach(function (t) { bm += t > 0 ? '0' : '1'; });
      st.snap = {
        c: st.c, th: st.th, t: r2(st.t), L: LAPS, done: st.done, endIn: st.firstFin ? Math.max(0, Math.ceil(END_AFTER - (st.t - st.firstFin))) : -1,
        k: st.karts.map(function (k) {
          return { p: k.pid, x: r2(k.x), z: r2(k.z), y: r2(k.y), h: Math.round(k.h * 1000) / 1000, vx: r1(k.vx), vz: r1(k.vz), vy: r1(k.vy), a: k.air ? 1 : 0,
            si: k.si, dd: k.dd, dl: k.dl, tb: r1(Math.max(0, k.tb)), sp: r1(Math.max(0, k.sp)), sh: k.shd > 0 ? 1 : 0,
            it: k.item, rl: k.rl > 0 ? 1 : 0, lap: k.lap, rk: k.rank + 1, fin: k.fin ? r2(k.fin) : 0, pr: r1(k.prog / st.T.L), off: k.off ? 1 : 0,
            bu: k.bumpN % 100, s: k.inp.s, ct: Math.round(k.cat * 100) / 100 };
        }),
        b: bm,
        o: st.oils.map(function (o) { return [o.id, r1(o.x), r1(o.z), r1(o.y)]; }),
        r: st.rockets.map(function (r) { return [r.id, r1(r.x), r1(r.z), r1(r.y), Math.round(r.h * 100) / 100, r.tg || '']; }),
        ev: st.ev
      };
    }
    return st.snap;
  };

  /* --------------------------- robot --------------------------- */
  // Le robot choisit une position latérale cible et pousse le stick vers elle.
  //  facile : vise mal (zigzague), réagit mollement, ne dérape jamais, utilise peu ses objets ;
  //  normal : sa propre file, dérape parfois ;
  //  fort   : corde intérieure dans les virages (dérapages chargés), vise plaques turbo et boîtes.
  K.bot = function (s, pid, lv) {
    if (!s || s.t < -0.3 || s.done) return null;
    var me = null; for (var i = 0; i < s.k.length; i++) if (s.k[i].p === pid) me = s.k[i];
    if (!me || me.fin) return null;
    var T = K.track(s.c), N = T.N;
    var hsh = 0; for (i = 0; i < pid.length; i++) hsh = (hsh * 31 + pid.charCodeAt(i)) % 997;
    var o = { x: me.x, z: me.z, y: me.y, si: me.si }; K.locate(T, o);
    var f = me.vx * Math.sin(me.h) + me.vz * Math.cos(me.h);
    var ahead = T.p[(o.si + Math.round(6 + Math.max(0, f) * 0.35)) % N], ca = ahead.ca;
    var tgt;
    if (lv === 'facile') tgt = Math.sin(s.t * 0.55 + hsh) * 7.5 + Math.sin(s.t * 1.7 + hsh * 2) * 2.5;
    else if (lv === 'fort') {
      tgt = Math.abs(ca) > 0.007 ? -Math.sign(ca) * 8.5 : ((hsh % 5) - 2) * 0.8;
      // plaque turbo devant ?
      for (var d = 4; d < 30; d += 2) { var pp = T.p[(o.si + d) % N]; if (pp.pad) { tgt = pp.pad - 11; break; } }
      if (!me.it && !me.rl) {
        for (i = 0; i < T.boxes.length; i++) {
          if (s.b.charAt(i) !== '1') continue;
          var ds = ((T.boxes[i].s - o.ts) % T.L + T.L) % T.L;
          if (ds > 6 && ds < 45) { tgt = T.boxes[i].lat; break; }
        }
      }
    } else tgt = Math.abs(ca) > 0.012 && (hsh + Math.floor(s.t / 6)) % 3 !== 0 ? -Math.sign(ca) * 6.5 : ((hsh % 7) - 3) * 1.3;
    var gain = lv === 'facile' ? 0.12 : lv === 'fort' ? 0.3 : 0.22;
    var steer = (tgt - o.lat) * gain + ca * f * f * CF / LATV * (lv === 'facile' ? 0.3 : 0.9);
    if (lv !== 'facile' && Math.abs(ca) > 0.007 && tgt * ca < 0 && Math.abs(o.lat - tgt) < 3) steer = -Math.sign(ca) * (lv === 'fort' ? 0.95 : 0.7); // tient le virage → dérapage
    steer = clamp(steer, lv === 'facile' ? -0.45 : -1, lv === 'facile' ? 0.45 : 1);
    if (me.it && !me.rl && Math.random() < (me.it === 'huile' ? 0.02 : 0.035) * (lv === 'facile' ? 0.3 : lv === 'fort' ? 2 : 1)) return { t: 'use' };
    return { t: 'in', s: Math.round(steer * 20) / 20 };
  };
})(typeof window !== 'undefined' ? window : globalThis);
