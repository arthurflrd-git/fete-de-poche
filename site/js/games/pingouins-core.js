/* Pingouins en Furie (id: pingouins) — règles pures, sans DOM.
 * Bataille sur glace en 5 manches : le dernier pingouin au sec gagne la manche.
 *  · « Glisser » : appui court = pirouette (saut esquive) ; maintenu puis lâché = glissade sur le ventre (à fond : bond au-dessus des trous).
 *  · « Bonus »   : utilise le bonus ramassé (poisson géant, crampons, boules de neige, igloo, morse, piment, cri polaire).
 *  · Première chute de la manche (avant la mort subite) : une bouée te ramène sur la glace. Une seule fois !
 *  · Éliminé     : on nage autour de l'arène et on lance des boules de neige (« Glisser » devient « Boule »).
 * La glace est un ensemble de plaques convexes (posées sur un ou plusieurs plateaux tournants) qui craquent puis coulent.
 * Décor régénéré chez le client depuis {arène, graine, nombre de joueurs}. Hôte autoritaire, 60 Hz en sous-pas.
 */
(function (global) {
  'use strict';
  var Math = global.Math, Object = global.Object; // en local : bien plus rapide dans le bac à sable des tests
  var STEP = 1 / 60, G = 22, G_LUNE = 7.5, PR = 0.62;
  var ANN_S = 3.6, CD_S = 3, INTER_S = 4.6, MANCHES = 5, RUN_MAX = 46;
  var ACC = 10, SPD = 4.5, MU = 1.2, MU_BEL = 1.05, CHG_T = 0.85, TAP_T = 0.17, HOLD_MAX = 1.9, SLIDE_CD = 0.55, HOP_CD = 0.8, HOP_V = 6.2;
  var CRACK_S = 1.9, HANG_D = 0.5, HANG_T = 0.65, SEA_Y = -1.0, SUDDEN_AT = 26;
  var ITEMS = ['poisson', 'crampons', 'boule', 'igloo', 'morse', 'piment', 'cri'];
  var DUR = { poisson: 9, crampons: 7, igloo: 4.5, piment: 1.7 };

  var ARENES = {
    banquise: { n: 'La banquise', d: 'Elle se casse en morceaux : surveille les fissures !' },
    anneau: { n: 'L’anneau', d: 'Un lac au milieu… et quelqu’un nage dedans.' },
    iceberg: { n: 'L’iceberg', d: 'Il penche du côté où vous êtes le plus lourds.' },
    archipel: { n: 'L’archipel', d: 'Les ponts cassent si on traîne dessus, puis regèlent.' },
    manege: { n: 'Le manège', d: 'Ça tourne ! Saute par-dessus le rouleau de neige.' }
  };
  var REGLES = {
    aucune: { n: 'Manche classique', d: 'Pousse les autres à l’eau, reste au sec.' },
    geants: { n: 'Pingouins géants', d: 'Tout le monde a trop mangé.' },
    verglas: { n: 'Verglas total', d: 'Impossible de freiner. Bonne chance.' },
    chaines: { n: 'Enchaînés par deux', d: 'Une corde te lie à un autre pingouin.' },
    bombe: { n: 'Poisson-bombe', d: 'Touche quelqu’un pour le lui refiler !' },
    nuit: { n: 'Nuit polaire', d: 'On n’y voit que dans la lueur des lanternes.' },
    lune: { n: 'Gravité lunaire', d: 'On rebondit haut, on retombe tard.' },
    bouees: { n: 'Bouées élastiques', d: 'Chaque choc rebondit deux fois plus fort.' },
    boules: { n: 'Boules à volonté', d: 'Tout le monde a des boules de neige sans fin.' }
  };
  var ARENE_IDS = Object.keys(ARENES), REGLE_IDS = Object.keys(REGLES).filter(function (r) { return r !== 'aucune'; });

  function r2(x) { return Math.round(x * 100) / 100; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function P3() { return global.Party3D; }

  /* ============================== glace (géométrie pure) ============================== */
  function clip(poly, nx, nz, c) { // garde la partie n·p ≤ c
    var out = [], n = poly.length;
    for (var i = 0; i < n; i++) {
      var a = poly[i], b = poly[(i + 1) % n], da = a[0] * nx + a[1] * nz - c, db = b[0] * nx + b[1] * nz - c;
      if (da <= 0) out.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { var t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  }
  function finish(poly, o) { // sens direct garanti, centre, rayon englobant
    var A = 0, cx = 0, cz = 0, n = poly.length, i;
    for (i = 0; i < n; i++) { var a = poly[i], b = poly[(i + 1) % n], k = a[0] * b[1] - b[0] * a[1]; A += k; cx += (a[0] + b[0]) * k; cz += (a[1] + b[1]) * k; }
    if (A < 0) poly.reverse();
    cx /= 3 * A; cz /= 3 * A;
    var pc = { p: poly.map(function (q) { return [r2(q[0]), r2(q[1])]; }), cx: cx, cz: cz, r: 0, area: Math.abs(A) / 2, fr: 0, k: 'glace', ring: 0 };
    pc.p.forEach(function (q) { pc.r = Math.max(pc.r, hyp(q[0] - cx, q[1] - cz)); });
    for (var key in o) pc[key] = o[key];
    return pc;
  }
  function inPoly(p, x, z) {
    for (var i = 0, n = p.length; i < n; i++) { var a = p[i], b = p[i + 1 === n ? 0 : i + 1]; if ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false; }
    return true;
  }
  function nearPoly(p, x, z, out) { // point du bord le plus proche → out = [x, z, d]
    var best = 1e9;
    for (var i = 0, n = p.length; i < n; i++) {
      var a = p[i], b = p[i + 1 === n ? 0 : i + 1], dx = b[0] - a[0], dz = b[1] - a[1];
      var t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = a[0] + dx * t, pz = a[1] + dz * t, d = hyp(px - x, pz - z);
      if (d < best) { best = d; out[0] = px; out[1] = pz; }
    }
    out[2] = best; return out;
  }
  function disc(cx, cz, r, n, off) { var o = []; for (var i = 0; i < n; i++) { var a = (off || 0) + i / n * Math.PI * 2; o.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]); } return o; }
  function sectors(P, r0, r1_, n, off, o) {
    for (var i = 0; i < n; i++) {
      var a = off + i / n * Math.PI * 2, b = off + (i + 1) / n * Math.PI * 2;
      var poly = [[Math.sin(a) * r0, Math.cos(a) * r0], [Math.sin(a) * r1_, Math.cos(a) * r1_]];
      if (o.arc) poly.push([Math.sin((a + b) / 2) * r1_, Math.cos((a + b) / 2) * r1_]);
      poly.push([Math.sin(b) * r1_, Math.cos(b) * r1_], [Math.sin(b) * r0, Math.cos(b) * r0]);
      var q = {}; for (var k in o) if (k !== 'arc') q[k] = o[k];
      P.push(finish(poly, q));
    }
  }
  var AC = {};
  // arène complète : { R, Rw (rayon de nage), P: plaques, fr: vitesses des plateaux, spawn, holes }
  function arena(kind, seed, n) {
    var key = kind + ':' + seed + ':' + n;
    if (AC[key]) return AC[key];
    var rnd = P3().rng(seed), R = 6.7 + 0.52 * clamp(n, 2, 8), P = [], A = { kind: kind, R: R, P: P, fr: [0], holes: [], spawn: R * 0.62, bridges: [] };
    var i, j;
    if (kind === 'banquise') {
      // pavage irrégulier (cellules de Voronoï d'une grille hexagonale bruitée)
      var pts = [], sz = R / (n <= 3 ? 2.6 : n <= 5 ? 3 : 3.4), m = 6;
      for (i = -m; i <= m; i++) for (j = -m; j <= m; j++) {
        var x = (i + j / 2) * sz * 1.08, z = j * sz * 0.935, d = hyp(x, z);
        if (d < R * 1.05) pts.push([x + (rnd() - 0.5) * sz * 0.5, z + (rnd() - 0.5) * sz * 0.5]);
      }
      var rim = []; for (i = 0; i < 26; i++) { var aa = i / 26 * Math.PI * 2; rim.push([Math.sin(aa) * R, Math.cos(aa) * R]); }
      pts.forEach(function (a) {
        var poly = rim.slice();
        pts.forEach(function (b) {
          if (a === b || !poly.length) return;
          var nx = b[0] - a[0], nz = b[1] - a[1], l = hyp(nx, nz); if (l > sz * 4) return;
          nx /= l; nz /= l; poly = clip(poly, nx, nz, nx * (a[0] + b[0]) / 2 + nz * (a[1] + b[1]) / 2);
        });
        if (poly.length < 3) return;
        var pc = finish(poly, {}); if (pc.area < 0.7) return;
        pc.ring = hyp(pc.cx, pc.cz) / R; P.push(pc);
      });
      A.spawn = R * 0.6;
    } else if (kind === 'anneau') {
      var ns = n <= 4 ? 14 : 18, r0 = R * 0.36, rm = R * 0.7;
      sectors(P, r0, rm, ns, 0, { ring: 0.5, k: 'int' });
      sectors(P, rm, R * 1.04, ns, Math.PI / ns, { ring: 0.9, k: 'ext', arc: true });
      A.spawn = R * 0.72; A.lac = r0;
    } else if (kind === 'iceberg') {
      P.push(finish(disc(0, 0, R * 0.4, 10, 0.2), { ring: 0, k: 'coeur' }));
      sectors(P, R * 0.4, R * 0.72, 10, 0.2, { ring: 0.6 });
      sectors(P, R * 0.72, R, 10, 0.2 + Math.PI / 10, { ring: 0.95, arc: true });
      A.spawn = R * 0.55;
      var o0 = rnd() * 6;
      for (i = 0; i < 3; i++) A.holes.push([r2(Math.sin(o0 + i * 2.094) * R * 0.78), r2(Math.cos(o0 + i * 2.094) * R * 0.78), 0.85]);
    } else if (kind === 'archipel') {
      var k = n <= 3 ? 4 : n <= 5 ? 5 : 6, rc = R * 0.34, ro = R * (k === 4 ? 0.29 : k === 5 ? 0.27 : 0.25), dO = R * 0.79, isl = [];
      P.push(finish(disc(0, 0, rc, 12, 0), { ring: 0, k: 'ilot' })); isl.push([0, 0, rc]);
      for (i = 0; i < k; i++) { var ai = i / k * Math.PI * 2 + (k % 2 ? 0 : Math.PI / k), c = [Math.sin(ai) * dO, Math.cos(ai) * dO, ro * (0.92 + rnd() * 0.16)]; isl.push(c); P.push(finish(disc(c[0], c[1], c[2], 10, rnd()), { ring: 0.8, k: 'ilot' })); }
      var br = function (a, b, w) {
        var dx = b[0] - a[0], dz = b[1] - a[1], l = hyp(dx, dz), ux = dx / l, uz = dz / l, s = a[2] * 0.9, e = l - b[2] * 0.9;
        P.push(finish([[a[0] + ux * s - uz * w, a[1] + uz * s + ux * w], [a[0] + ux * e - uz * w, a[1] + uz * e + ux * w], [a[0] + ux * e + uz * w, a[1] + uz * e - ux * w], [a[0] + ux * s + uz * w, a[1] + uz * s - ux * w]], { ring: 0.5, k: 'pont' }));
        A.bridges.push(P.length - 1);
      };
      for (i = 1; i <= k; i++) { br(isl[0], isl[i], 0.82); br(isl[i], isl[i % k + 1], 0.7); }
      A.spawn = dO; A.isl = isl;
    } else { // manège : cœur dans un sens, couronne dans l'autre
      P.push(finish(disc(0, 0, R * 0.27, 10, 0), { ring: 0, k: 'coeur', fr: 0 }));
      sectors(P, R * 0.27, R * 0.6, 8, 0, { ring: 0.45, fr: 0 });
      sectors(P, R * 0.6, R, 14, 0, { ring: 0.9, fr: 1, arc: true });
      A.fr = [0.32, -0.42]; A.spawn = R * 0.68; A.bar = n >= 5 ? 2 : 1;
    }
    A.Rw = R * 1.04 + 1.7; A.N = P.length;
    var keys = Object.keys(AC); if (keys.length > 24) delete AC[keys[0]];
    AC[key] = A;
    return A;
  }
  /* « vue de glace » ice = { A, s:[0 solide | 1 fissurée | 2 coulée], fa:[angle des plateaux], hl:[[x, z, r]] (repère monde) } */
  function toLocal(ice, fr, x, z, out) {
    var a = ice.fa[fr]; if (!a) { out[0] = x; out[1] = z; return out; }
    var c = Math.cos(a), s = Math.sin(a); out[0] = x * c - z * s; out[1] = x * s + z * c; return out;
  }
  function toWorld(ice, fr, x, z, out) {
    var a = ice.fa[fr]; if (!a) { out[0] = x; out[1] = z; return out; }
    var c = Math.cos(a), s = Math.sin(a); out[0] = x * c + z * s; out[1] = -x * s + z * c; return out;
  }
  var tl = [0, 0], tn = [0, 0, 0];
  function pieceAt(ice, x, z) { // indice de la plaque qui porte ce point, -1 si eau (ou trou)
    for (var h = 0; h < ice.hl.length; h++) { var H = ice.hl[h]; if ((H[0] - x) * (H[0] - x) + (H[1] - z) * (H[1] - z) < H[2] * H[2]) return -1; }
    var P = ice.A.P, lf = -1;
    for (var i = 0; i < P.length; i++) {
      if (ice.s[i] > 1) continue;
      var p = P[i]; if (p.fr !== lf) { toLocal(ice, p.fr, x, z, tl); lf = p.fr; }
      var dx = tl[0] - p.cx, dz = tl[1] - p.cz; if (dx * dx + dz * dz > p.r * p.r + 0.01) continue;
      if (inPoly(p.p, tl[0], tl[1])) return i;
    }
    return -1;
  }
  // bord de glace le plus proche d'un point dans l'eau → [x, z, distance]
  function nearIce(ice, x, z) {
    var best = [0, 0, 1e9], P = ice.A.P, w = [0, 0];
    for (var h = 0; h < ice.hl.length; h++) {
      var H = ice.hl[h], dx = x - H[0], dz = z - H[1], d = hyp(dx, dz);
      if (d < H[2]) { if (d < 1e-4) { dx = 1; dz = 0; d = 1; return [H[0] + H[2], H[1], H[2]]; } return [H[0] + dx / d * H[2], H[1] + dz / d * H[2], H[2] - d]; }
    }
    for (var i = 0; i < P.length; i++) {
      if (ice.s[i] > 1) continue;
      var p = P[i]; toLocal(ice, p.fr, x, z, tl);
      if (hyp(tl[0] - p.cx, tl[1] - p.cz) - p.r > best[2]) continue;
      nearPoly(p.p, tl[0], tl[1], tn);
      if (tn[2] < best[2]) { toWorld(ice, p.fr, tn[0], tn[1], w); best[0] = w[0]; best[1] = w[1]; best[2] = tn[2]; }
    }
    return best;
  }

  /* ============================== hôte ============================== */
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function hostInit(players, opts) {
    opts = opts || {};
    var seed = (opts.seed >>> 0) || ((Math.random() * 4294967296) >>> 0) || 1;
    var st = { ids: players.map(function (p) { return p.pid; }), n: players.length, seed: seed, rnd: P3().rng(seed), T: 0, t: 0, acc: 0, ph: 'ann', m: 1, MM: +opts.manches || (players.length <= 3 ? 6 : MANCHES),
      pts: {}, wins: {}, ko: {}, surv: {}, gone: {}, ev: [], evn: 0, done: false, gain: null, pl: {} };
    st.ids.forEach(function (p) { st.pts[p] = 0; st.wins[p] = 0; st.ko[p] = 0; st.surv[p] = 0; });
    // programme : arènes toutes différentes (5 manches = 5 arènes), 1re manche classique puis une règle par manche
    var ar = shuffle(ARENE_IDS.slice(), st.rnd), rg = shuffle(REGLE_IDS.slice(), st.rnd);
    // on commence par une arène facile à comprendre
    if (ar[0] === 'manege' || ar[0] === 'archipel') { var k = ar.indexOf('banquise'); ar[k] = ar[0]; ar[0] = 'banquise'; }
    st.prog = [];
    for (var i = 0; i < st.MM; i++) st.prog.push([ARENES[opts.arene] ? opts.arene : ar[i % ar.length], REGLES[opts.regle] ? opts.regle : i === 0 ? 'aucune' : rg[(i - 1) % rg.length]]);
    newRound(st);
    return st;
  }
  function live(st) { return st.ids.filter(function (p) { return !st.gone[p]; }); }
  function newRound(st) {
    var pr = st.prog[st.m - 1], L = live(st), n = L.length;
    st.ar = pr[0]; st.rule = pr[1]; st.aseed = (st.rnd() * 1e9) >>> 0 || 5; st.an = Math.max(2, n);
    var A = st.A = arena(st.ar, st.aseed, st.an);
    st.ice = { A: A, s: A.P.map(function () { return 0; }), fa: A.fr.map(function () { return 0; }), hl: A.holes.map(function (h) { return h.slice(); }) };
    st.ct = A.P.map(function () { return 0; });    // minuteur de fissure
    st.wear = A.P.map(function () { return 0; });  // usure des ponts (archipel)
    st.holes = A.holes.map(function (h, i) { return { id: 900 + i, fr: 0, x: h[0], z: h[1], r: h[2], life: 1e9 }; });
    st.pl = {}; st.out = []; st.U = []; st.uid = st.uid || 0; st.nextU = 3; st.H = []; st.hid = st.hid || 0; st.nextH = 6.5; st.lastH = '';
    st.B = []; st.bid = st.bid || 0; st.W = []; st.wind = null; st.tilt = { x: 0, z: 0, vx: 0, vz: 0 };
    st.bar = { a: st.rnd() * 6, w: 0 }; st.bomb = null; st.nextB = 1.5; st.pairs = []; st.gain = null; st.sudden = false; st.acc = 0; st.endT = 0;
    // départs : seul, ou côte à côte quand on est enchaînés
    var o = shuffle(L.slice(), st.rnd), ch = st.rule === 'chaines', G0 = [], off = st.rnd() * Math.PI * 2, i;
    if (ch) {
      for (i = 0; i + 1 < o.length; i += 2) { st.pairs.push([o[i], o[i + 1], 0]); G0.push([o[i], o[i + 1]]); }
      if (o.length > 2 && o.length % 2) { st.pairs.push([o[o.length - 2], o[o.length - 1], 0]); G0[G0.length - 1].push(o[o.length - 1]); }
    } else G0 = o.map(function (p) { return [p]; });
    var isl = A.isl ? A.isl.length - 1 : 0, ng = G0.length, extra = {};
    G0.forEach(function (gr, gi) {
      var a, d = A.spawn, k = 0;
      if (isl) { k = Math.floor(gi * isl / Math.min(ng, isl)) % isl; a = Math.atan2(A.isl[1 + k][0], A.isl[1 + k][1]); } else a = off + gi / ng * Math.PI * 2;
      gr.forEach(function (pid, j) {
        var sh = gr.length > 1 ? (j - (gr.length - 1) / 2) * 1.7 : 0;
        if (isl && !ch && ng > isl) { extra[k] = (extra[k] || 0) + 1; sh = extra[k] > 1 ? 0.85 : -0.85; } // deux sur le même îlot
        spawnP(st, pid, Math.sin(a) * d + Math.cos(a) * sh, Math.cos(a) * d - Math.sin(a) * sh);
      });
    });
    Object.keys(st.pl).forEach(function (pid) { // jamais au bord d'un trou au départ
      var p = st.pl[pid]; for (var k = 0; k < 40 && (pieceAt(st.ice, p.x, p.z) < 0 || nearHole(st, p.x, p.z) < 1.2); k++) { p.x *= 0.95; p.z *= 0.95; }
    });
  }
  function spawnP(st, pid, x, z) {
    st.pl[pid] = { x: x, z: z, y: 0, vx: 0, vz: 0, vy: 0, gr: true, a: Math.atan2(-x, -z), ix: 0, iz: 0, st: 0, armed: false, tap: 0, chg: -1, bel: 0, pow: 0, cd: 0, stun: 0, tee: 0, fz: 0,
      it: st.rule === 'boules' ? 'boule' : '', nb: st.rule === 'boules' ? 99 : 0, big: 0, cram: 0, igl: 0, pim: 0, by: null, byT: 0, bcd: 0, et: 0, use: false, wa: 0, tcd: 0, barT: 0, hopT: 0, dead: 0, vie: 1, inv: 0 };
  }
  function nearHole(st, x, z) { var m = 99; st.ice.hl.forEach(function (h) { m = Math.min(m, hyp(h[0] - x, h[1] - z) - h[2]); }); return m; }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); if (st.ev.length > 14) st.ev.shift(); }
  function alive(st) { return Object.keys(st.pl).filter(function (p) { return !st.gone[p] && st.pl[p].st === 0; }); }
  function inGame(st) { return Object.keys(st.pl).filter(function (p) { return !st.gone[p] && (st.pl[p].st === 0 || st.pl[p].back); }); } // au sec, ou ramené par sa bouée
  function size(st, p) { return (st.rule === 'geants' ? 1.38 : 1) * (p.big > 0 ? 1.45 : 1); }
  function mass(st, p) { return (p.big > 0 ? 2.6 : 1) * (p.bel > 0 || p.pim > 0 ? 1.6 : 1) * (p.cram > 0 ? 1.9 : 1) * (p.igl > 0 ? 60 : 1); }
  function grav(st) { return st.rule === 'lune' ? G_LUNE : G; }

  function crack(st, i, t) { if (i >= 0 && st.ice.s[i] === 0) { st.ice.s[i] = 1; st.ct[i] = t || CRACK_S; } }
  // part de glace encore debout selon le temps : tout a coulé à 42 s, donc une manche finit toujours
  function keepFrac(t) {
    var K = [[0, 1], [6, 1], [16, 0.78], [26, 0.48], [35, 0.14], [39, 0.05], [41, 0]];
    for (var i = 1; i < K.length; i++) if (t < K[i][0]) { var a = K[i - 1], b = K[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); }
    return 0;
  }
  function stepIce(st, dt) {
    var A = st.A, ice = st.ice, N = 0, tot = 0, i, archi = st.ar === 'archipel';
    for (var f = 0; f < A.fr.length; f++) ice.fa[f] += A.fr[f] * (1 + Math.min(1.1, st.t / 26)) * dt;
    for (i = 0; i < ice.s.length; i++) {
      if (ice.s[i] === 1) { st.ct[i] -= dt; if (st.ct[i] <= 0) { ice.s[i] = 2; st.ct[i] = A.P[i].k === 'pont' ? 6.5 : 0; event(st, ['cou', i]); } }
      else if (ice.s[i] === 2 && A.P[i].k === 'pont' && st.t < SUDDEN_AT) { st.ct[i] -= dt; if (st.ct[i] <= 0) { ice.s[i] = 0; st.wear[i] = 0; event(st, ['gel', i]); } }
      if (A.P[i].k === 'pont') continue;
      tot++; if (ice.s[i] === 0) N++;
    }
    if (archi) A.bridges.forEach(function (b) { if (ice.s[b] === 0 && (st.wear[b] > 1.6 || st.t > SUDDEN_AT + 4)) crack(st, b, 1.2); });
    if (N > Math.ceil(keepFrac(st.t) * tot - 1e-6)) {
      var best = -1, bs = -1e9;
      for (i = 0; i < ice.s.length; i++) if (ice.s[i] === 0 && A.P[i].k !== 'pont') { var sc = A.P[i].ring * (st.ar === 'anneau' ? 0.6 : 2.2) + st.rnd() * 1.1; if (sc > bs) { bs = sc; best = i; } }
      crack(st, best, st.sudden ? 1.5 : CRACK_S);
    }
    // trous : regèlent tout seuls
    st.holes = st.holes.filter(function (h) { h.life -= dt; return h.life > 0; });
    ice.hl = st.holes.map(function (h) { var w = toWorld(ice, h.fr, h.x, h.z, [0, 0]); return [w[0], w[1], h.r * clamp(h.life / 0.8, 0, 1)]; });
  }
  function addHole(st, x, z, r, life) {
    var i = pieceAt(st.ice, x, z); if (i < 0) return;
    var fr = st.A.P[i].fr, l = toLocal(st.ice, fr, x, z, [0, 0]);
    st.holes.push({ id: ++st.hid, fr: fr, x: l[0], z: l[1], r: r, life: life });
  }
  function push(p, dx, dz, v, vy) { if (p.inv > 0) return; p.vx += dx * v; p.vz += dz * v; if (vy) { p.vy = Math.max(p.vy, vy); p.gr = false; p.y = Math.max(p.y, 0.01); } p.chg = -1; p.bel = 0; }
  function blame(p, q) { if (q) { p.by = q; p.byT = 4; } }

  /* ---------- dangers annoncés : orque, ours, stalactites, vent ---------- */
  function pickHazard(st) {
    var w = { orque: 1, ours: 1, stal: 1, vent: 1 };
    if (st.ar === 'anneau') w.orque = 3; if (st.ar === 'iceberg') w.ours = 1.8; if (st.ar === 'archipel') w.vent = 1.8; if (st.ar === 'manege') w.stal = 2;
    w[st.lastH] = 0.15;
    var s = 0, k; for (k in w) s += w[k];
    var r = st.rnd() * s; for (k in w) { r -= w[k]; if (r <= 0) return k; }
    return 'vent';
  }
  function launchHazard(st, k) {
    var al = alive(st), R = st.A.R, t = al.length ? st.pl[al[Math.floor(st.rnd() * al.length)]] : { x: 0, z: 0, vx: 0, vz: 0 }, a;
    st.lastH = k;
    if (k === 'orque') st.H.push({ id: ++st.hid, k: 'orque', x: clamp(t.x + t.vx * 0.6, -R, R), z: clamp(t.z + t.vz * 0.6, -R, R), r: 1.9, t: 0, w: 1.7, end: 3.1 });
    else if (k === 'ours') { // la patte traverse toute l'arène dans une bande annoncée
      a = Math.floor(st.rnd() * 4) * Math.PI / 2 + (st.rnd() - 0.5) * 0.7;
      var dx = Math.sin(a), dz = Math.cos(a), o = clamp(t.x * dz - t.z * dx, -R * 0.7, R * 0.7);
      st.H.push({ id: ++st.hid, k: 'ours', x: r2(dz * o), z: r2(-dx * o), dx: r2(dx), dz: r2(dz), r: 1.45, t: 0, w: 1.7, end: 2.9, s: 0.75, hit: {} });
    } else if (k === 'stal') {
      var n = 3 + Math.floor(st.an / 2);
      for (var i = 0; i < n; i++) {
        var x, z; if (i < 2 && al.length) { t = st.pl[al[Math.floor(st.rnd() * al.length)]]; x = t.x + (st.rnd() - 0.5) * 2; z = t.z + (st.rnd() - 0.5) * 2; }
        else { a = st.rnd() * 6.283; var d = Math.sqrt(st.rnd()) * R * 0.9; x = Math.sin(a) * d; z = Math.cos(a) * d; }
        st.H.push({ id: ++st.hid, k: 'stal', x: x, z: z, r: 1.0, t: -i * 0.28, w: 1.35, end: 1.9 });
      }
    } else { a = st.rnd() * 6.283; st.wind = { x: Math.sin(a), z: Math.cos(a), t: 0, w: 1.4, end: 5.6 }; }
    event(st, ['alerte', k]);
  }
  function stepHazards(st, dt) {
    st.nextH -= dt;
    if (st.nextH <= 0) { launchHazard(st, pickHazard(st)); st.nextH = Math.max(3.4, 7.2 - st.t * 0.12); }
    if (st.wind) { st.wind.t += dt; if (st.wind.t >= st.wind.end) st.wind = null; }
    var al = alive(st), R = st.A.R;
    st.H = st.H.filter(function (h) {
      var before = h.t; h.t += dt;
      if (h.k === 'ours') {
        if (h.t >= h.w && h.t < h.w + h.s) {
          var L = (R + 1.5) * 2, s = -L / 2 + (h.t - h.w) / h.s * L;
          al.forEach(function (pid) {
            var p = st.pl[pid]; if (h.hit[pid] || p.y > 0.75) return;
            var rx = p.x - h.x, rz = p.z - h.z, al2 = rx * h.dx + rz * h.dz, pe = Math.abs(rx * h.dz - rz * h.dx);
            if (pe < h.r + PR * 0.5 && Math.abs(al2 - s) < 1.0) { h.hit[pid] = 1; if (p.igl > 0) return; p.vx = p.vz = 0; push(p, h.dx, h.dz, 9.5 / Math.sqrt(mass(st, p)), 4); p.stun = 0.5; event(st, ['patte', pid, r2(p.x), r2(p.z)]); }
          });
        }
      } else if (before < h.w && h.t >= h.w) {
        al.forEach(function (pid) {
          var p = st.pl[pid], dx = p.x - h.x, dz = p.z - h.z, d = hyp(dx, dz) || 0.01, rr = h.r + PR * 0.6;
          if (p.igl > 0) return;
          if (h.k === 'orque' && d < rr) { push(p, dx / d, dz / d, 7.5 / Math.sqrt(mass(st, p)), 9); p.stun = 0.7; event(st, ['vol', pid]); }
          else if (h.k === 'stal') {
            if (d < rr) { push(p, dx / d, dz / d, 4, 3); p.stun = 0.9; event(st, ['aie', pid]); }
            else if (d < rr + 1.3) push(p, dx / d, dz / d, 2.5, 0);
          }
        });
        if (h.k === 'orque') { if (st.ar === 'banquise' || st.ar === 'anneau') crack(st, pieceAt(st.ice, h.x, h.z), 0.9); addHole(st, h.x, h.z, 1.25, 6); event(st, ['orque', r2(h.x), r2(h.z)]); }
        else { addHole(st, h.x, h.z, 0.85, 7); event(st, ['stal', r2(h.x), r2(h.z)]); }
      }
      return h.t < h.end;
    });
  }

  /* ---------- bonus ---------- */
  function randIce(st, margin) {
    for (var k = 0; k < 40; k++) {
      var a = st.rnd() * 6.283, d = Math.sqrt(st.rnd()) * (st.A.R - 0.8), x = Math.sin(a) * d, z = Math.cos(a) * d, ok = true;
      for (var q = 0; q < 5 && ok; q++) { var i = pieceAt(st.ice, x + (q ? Math.sin(q * 1.57) * margin : 0), z + (q ? Math.cos(q * 1.57) * margin : 0)); if (i < 0 || st.ice.s[i]) ok = false; }
      if (ok) return [x, z];
    }
    return null;
  }
  function stepItems(st, dt) {
    st.nextU -= dt;
    if (st.nextU <= 0 && st.rule !== 'boules') {
      st.nextU = st.an <= 3 ? 4.2 : 3;
      if (st.U.length < 1 + Math.ceil(st.an / 2)) {
        var q = randIce(st, 0.7);
        if (q) { var i = pieceAt(st.ice, q[0], q[1]), fr = st.A.P[i].fr, l = toLocal(st.ice, fr, q[0], q[1], [0, 0]); st.U.push({ id: ++st.uid, k: ITEMS[Math.floor(st.rnd() * ITEMS.length)], fr: fr, x: l[0], z: l[1], t: 13 }); }
      }
    }
    var al = alive(st);
    st.U = st.U.filter(function (u) {
      var w = toWorld(st.ice, u.fr, u.x, u.z, [0, 0]); u.wx = w[0]; u.wz = w[1]; u.t -= dt;
      if (u.t <= 0 || pieceAt(st.ice, w[0], w[1]) < 0) return false;
      for (var i = 0; i < al.length; i++) {
        var p = st.pl[al[i]]; if (p.it || p.y > 0.9) continue;
        if (hyp(p.x - w[0], p.z - w[1]) < PR * size(st, p) + 0.5) { p.it = u.k; p.nb = u.k === 'boule' ? 3 : 1; event(st, ['pris', al[i], u.k, r2(w[0]), r2(w[1])]); return false; }
      }
      return true;
    });
  }
  function aim(st, pid, x, z, a, wide) { // cible la plus proche, de préférence devant
    var best = null, bs = 1e9;
    alive(st).forEach(function (q) {
      if (q === pid) return; var o = st.pl[q], dx = o.x - x, dz = o.z - z, d = hyp(dx, dz); if (d > 15 || d < 0.1) return;
      var an = Math.abs(P3().wrapA(Math.atan2(dx, dz) - a)); var sc = d * (wide ? 1 : 1 + an * 0.9);
      if (sc < bs) { bs = sc; best = o; }
    });
    return best;
  }
  function throwBall(st, pid, x, z, a, k, wide) {
    var o = aim(st, pid, x, z, a, wide), v = k ? 10 : 12.5, dx = Math.sin(a), dz = Math.cos(a);
    if (o) { var d = hyp(o.x - x, o.z - z), ft = d / v; dx = o.x + o.vx * ft * 0.6 - x; dz = o.z + o.vz * ft * 0.6 - z; var l = hyp(dx, dz) || 1; dx /= l; dz /= l; }
    st.B.push({ id: ++st.bid, o: pid, x: x + dx * 0.9, z: z + dz * 0.9, vx: dx * v, vz: dz * v, t: k ? 1.5 : 1.1, k: k });
    if (st.B.length > 16) st.B.shift();
    return Math.atan2(dx, dz);
  }
  function useItem(st, pid, p) {
    var k = p.it; if (!k || p.stun > 0 || p.fz > 0) return;
    if (k === 'boule') { if (p.tcd > 0) return; p.tcd = st.rule === 'boules' ? 0.85 : 0.35; p.a = throwBall(st, pid, p.x, p.z, p.a, 0); if (p.nb < 99) p.nb--; event(st, ['jet', pid]); if (p.nb <= 0) p.it = ''; return; }
    p.it = ''; p.nb = 0;
    if (k === 'poisson') p.big = DUR.poisson;
    else if (k === 'crampons') p.cram = DUR.crampons;
    else if (k === 'igloo') { p.igl = DUR.igloo; p.chg = -1; p.bel = 0; }
    else if (k === 'piment') { p.pim = DUR.piment; p.chg = -1; p.bel = 0; p.pow = 1; }
    else if (k === 'morse') { var dx = Math.sin(p.a), dz = Math.cos(p.a); st.W.push({ id: ++st.bid, o: pid, x: p.x + dx * 1.2, z: p.z + dz * 1.2, dx: dx, dz: dz, t: 0, hit: {} }); }
    else if (k === 'cri') alive(st).forEach(function (q) {
      if (q === pid) return; var o = st.pl[q], dx = o.x - p.x, dz = o.z - p.z, d = hyp(dx, dz) || 0.1;
      if (d < 4.6 && o.igl <= 0) { push(o, dx / d, dz / d, (10.5 - d * 1.2) / Math.sqrt(mass(st, o)), 2.5); o.stun = Math.max(o.stun, 0.35); blame(o, pid); }
    });
    event(st, ['util', pid, k, r2(p.x), r2(p.z)]);
  }
  function stepShots(st, dt) {
    var al = alive(st);
    st.B = st.B.filter(function (b) {
      b.t -= dt; b.x += b.vx * dt; b.z += b.vz * dt; if (b.t <= 0) return false;
      for (var i = 0; i < al.length; i++) {
        var p = st.pl[al[i]]; if (al[i] === b.o || p.st || p.y > 1.2) continue;
        if (hyp(p.x - b.x, p.z - b.z) < PR * size(st, p) + 0.28) {
          if (p.igl > 0) { event(st, ['toc', al[i], r2(b.x), r2(b.z)]); return false; }
          var l = hyp(b.vx, b.vz); push(p, b.vx / l, b.vz / l, (b.k ? 3.4 : 5) / Math.sqrt(mass(st, p)), b.k ? 0 : 1.5); p.stun = Math.max(p.stun, 0.2); blame(p, b.o);
          event(st, ['paf', al[i], b.o, r2(b.x), r2(b.z)]); return false;
        }
      }
      return true;
    });
    st.W = st.W.filter(function (w) { // morse allié
      w.t += dt; w.x += w.dx * 8 * dt; w.z += w.dz * 8 * dt;
      al.forEach(function (pid) {
        var p = st.pl[pid]; if (pid === w.o || w.hit[pid] || p.y > 0.9 || p.igl > 0) return;
        var dx = p.x - w.x, dz = p.z - w.z, d = hyp(dx, dz) || 0.1;
        if (d < 1.15 + PR * size(st, p)) { w.hit[pid] = 1; var ux = w.dx * 0.8 + dx / d * 0.5, uz = w.dz * 0.8 + dz / d * 0.5; push(p, ux, uz, 9.5 / Math.sqrt(mass(st, p)), 4); p.stun = 0.5; blame(p, w.o); event(st, ['morse', pid, r2(p.x), r2(p.z)]); }
      });
      return w.t < 0.3 || (hyp(w.x, w.z) < st.A.R + 3 && w.t < 4);
    });
  }

  /* ---------- règles spéciales ---------- */
  function stepRule(st, dt) {
    var al = alive(st);
    if (st.rule === 'bombe') {
      if (!st.bomb) { st.nextB -= dt; if (st.nextB <= 0 && al.length > 1) { var h = al[Math.floor(st.rnd() * al.length)]; st.bomb = { h: h, t: 7.5, cd: 1 }; event(st, ['bombe', h]); } }
      else {
        var b = st.bomb; b.t -= dt; b.cd -= dt;
        var hp = st.pl[b.h];
        if (!hp || hp.st || st.gone[b.h]) { st.bomb = null; st.nextB = 1.6; }
        else if (b.t <= 0) {
          st.bomb = null; st.nextB = 2.4; event(st, ['boum', b.h, r2(hp.x), r2(hp.z)]);
          al.forEach(function (q) {
            var o = st.pl[q], dx = o.x - hp.x, dz = o.z - hp.z, d = hyp(dx, dz);
            if (q === b.h) { d = hyp(o.x, o.z) || 1; push(o, o.x / d, o.z / d, 10, 8); o.stun = 0.8; o.igl = 0; }
            else if (d < 3.6 && o.igl <= 0) { push(o, dx / (d || 1), dz / (d || 1), 11 - d * 2, 4); o.stun = 0.45; blame(o, b.h); }
          });
        }
      }
    }
    if (st.rule === 'chaines') st.pairs.forEach(function (pr) {
      if (pr[2] < 0) return;
      var a = st.pl[pr[0]], b = st.pl[pr[1]]; if (!a || !b || st.gone[pr[0]] || st.gone[pr[1]]) { pr[2] = -1; return; }
      if (a.st || b.st) { pr[2] += dt; if (pr[2] > 0.8 || (a.st && b.st)) { pr[2] = -1; return; } }
      var dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz), L = 3.4; if (d <= L) return;
      var ux = dx / d, uz = dz / d, f = Math.min(55, (d - L) * 34) * dt;
      if (!a.st) { a.vx += ux * f; a.vz += uz * f; } if (!b.st) { b.vx -= ux * f; b.vz -= uz * f; }
    });
    if (st.ar === 'manege') {
      var w = 0.75 + Math.min(1, st.t / 30) * 0.85, R = st.A.R; st.bar.w = st.t < 2 ? 0 : w; st.bar.a += st.bar.w * dt;
      if (st.bar.w > 0) al.forEach(function (pid) {
        var p = st.pl[pid]; p.barT = Math.max(0, p.barT - dt); if (p.barT > 0 || p.y > 0.42) return;
        for (var k = 0; k < st.A.bar; k++) {
          var an = st.bar.a + k * Math.PI, ux = Math.sin(an), uz = Math.cos(an), s = p.x * ux + p.z * uz, e = p.x * uz - p.z * ux; // e > 0 : côté où va le rouleau
          if (s < 0.5 || s > R + 0.3 || Math.abs(e) > 0.42 + PR * 0.75) continue;
          p.barT = 0.6; if (p.igl > 0) { event(st, ['toc', pid, r2(p.x), r2(p.z)]); continue; }
          var sg = e >= 0 ? 1 : -1; push(p, uz * sg, -ux * sg, (3.6 + w * s * 0.65) / Math.sqrt(mass(st, p)), 3.4); push(p, ux, uz, 1.8, 0); p.stun = 0.35; event(st, ['roul', pid, r2(p.x), r2(p.z)]);
        }
      });
    }
    if (st.ar === 'iceberg') { // l'iceberg penche vers le poids
      var T = st.tilt, sx = 0, sz = 0, mt = 0, k2 = st.an <= 2 ? 0.5 : 0.62;
      al.forEach(function (pid) { var p = st.pl[pid]; if (!p.gr) return; var m = mass(st, p) > 2.5 ? 2.5 : mass(st, p); sx += p.x * m; sz += p.z * m; mt += m; });
      if (mt) { sx /= mt; sz /= mt; }
      var amp = Math.min(1.25, 0.65 + st.t / 45), gx = clamp(sx / st.A.R * k2, -0.42, 0.42) * amp, gz = clamp(sz / st.A.R * k2, -0.42, 0.42) * amp;
      T.vx += ((gx - T.x) * 5 - T.vx * 2.6) * dt; T.vz += ((gz - T.z) * 5 - T.vz * 2.6) * dt; T.x += T.vx * dt; T.z += T.vz * dt;
    }
  }

  /* ---------- pingouins ---------- */
  function launch(st, pid, p, c) {
    var dx = p.ix, dz = p.iz, l = hyp(dx, dz); if (l < 0.25) { dx = Math.sin(p.a); dz = Math.cos(p.a); l = 1; }
    dx /= l; dz /= l; var v = 6.2 + 6.8 * c;
    p.vx = p.vx * 0.25 + dx * v; p.vz = p.vz * 0.25 + dz * v; p.a = Math.atan2(dx, dz); p.bel = 1.5; p.pow = c; p.cd = SLIDE_CD;
    if (c > 0.85) { p.vy = st.rule === 'lune' ? 2.4 : 3.4; p.gr = false; p.y = 0.01; }
    event(st, ['gliss', pid, c > 0.85 ? 2 : 1]);
  }
  function hop(st, pid, p) {
    var l = hyp(p.ix, p.iz); p.vy = st.rule === 'lune' ? 4.6 : HOP_V; p.gr = false; p.y = 0.01; p.cd = HOP_CD; p.hopT = 0.5; p.bel = 0;
    if (l > 0.25) { p.vx = p.vx * 0.6 + p.ix / l * 3.6; p.vz = p.vz * 0.6 + p.iz / l * 3.6; }
    event(st, ['hop', pid]);
  }
  function drop(st, pid, p) {
    p.st = 1; p.et = st.t; p.chg = -1; p.bel = 0; p.gr = false; p.dead = 0; p.big = p.igl = p.pim = p.cram = 0; p.spl = false;
    p.back = p.vie > 0 && st.t < SUDDEN_AT; if (!p.back) st.out.push(pid);
    if (p.by && p.byT > 0 && p.by !== pid && st.pl[p.by] && !st.gone[p.by]) { st.ko[p.by]++; st.pts[p.by]++; event(st, ['plouf', pid, p.by]); } else event(st, ['plouf', pid, 0]);
  }
  function rescue(st, pid, p) { // la bouée le relance sur la glace, un instant intouchable
    var q = null, k; for (k = 0; k < 4 && !q; k++) q = randIce(st, 1.2 - k * 0.3);
    if (!q) { p.back = false; st.out.push(pid); return; }
    p.vie = 0; p.back = false; p.st = 0; p.x = q[0]; p.z = q[1]; p.y = 3.2; p.vy = 0; p.vx = p.vz = 0; p.gr = false; p.stun = 0; p.tee = 0; p.cd = 0.3; p.by = null; p.byT = 0; p.inv = 1.8; p.armed = false; p.tap = 0;
    event(st, ['sauve', pid, r2(p.x), r2(p.z)]);
  }
  function stepP(st, pid, p, dt) {
    var ice = st.ice, g = grav(st), k, l;
    if (p.st === 1) { // chute puis plongeon
      p.vy -= g * dt; p.y += p.vy * dt; p.x += p.vx * dt * 0.7; p.z += p.vz * dt * 0.7; p.dead += dt;
      if (p.y < SEA_Y - 0.3) { p.y = SEA_Y - 0.3; p.vy = 0; if (!p.spl) { p.spl = true; event(st, ['spl', r2(p.x), r2(p.z), pid]); } }
      if (p.back && p.dead > 1.25) { rescue(st, pid, p); return; }
      if (!p.back && p.dead > 1) { p.st = 2; p.wa = Math.atan2(p.x, p.z); p.tcd = 0.8; p.armed = false; p.tap = 0; }
      return;
    }
    if (p.st === 2) { // nageur : tourne autour de l'arène, lance des boules
      p.tcd = Math.max(0, p.tcd - dt); p.y += (SEA_Y + 0.25 - p.y) * Math.min(1, dt * 5);
      var tx = Math.cos(p.wa), tz = -Math.sin(p.wa); p.wa += (p.ix * tx + p.iz * tz) * 5.4 / st.A.Rw * dt;
      var gx = Math.sin(p.wa) * st.A.Rw, gz = Math.cos(p.wa) * st.A.Rw; k = Math.min(1, dt * 4); p.x += (gx - p.x) * k; p.z += (gz - p.z) * k; p.vx = p.vz = 0;
      p.a = p.wa + Math.PI;
      if ((p.armed || p.tap > 0) && st.ph === 'run') { p.armed = false; p.tap = 0; if (p.tcd <= 0) { p.tcd = 2.2; throwBall(st, pid, p.x, p.z, p.a, 1, true); event(st, ['jet', pid]); } }
      return;
    }
    ['cd', 'stun', 'big', 'cram', 'igl', 'pim', 'byT', 'bcd', 'tcd', 'tap', 'hopT', 'inv'].forEach(function (f) { if (p[f] > 0) p[f] = Math.max(0, p[f] - dt); });
    if (p.use) { p.use = false; useItem(st, pid, p); }
    var free = p.stun <= 0 && p.igl <= 0 && p.pim <= 0;
    if (free && p.gr && p.cd <= 0) {
      if (p.tap > 0 && p.chg < 0) { p.tap = 0; hop(st, pid, p); }
      else if (p.armed && p.chg < 0) { p.armed = false; p.chg = 0; p.bel = 0; }
    }
    if (p.chg >= 0) { p.chg += dt; if (p.stun > 0 || !p.gr) p.chg = -1; else if (p.chg > HOLD_MAX) { p.chg = -1; launch(st, pid, p, 1); } }
    // forces
    var mu = MU * (st.rule === 'verglas' ? 0.3 : 1) * (p.cram > 0 ? 3.6 : 1), acc = ACC * (p.cram > 0 ? 2.6 : 1) * (st.rule === 'verglas' ? 0.75 : 1), spd = SPD * (p.igl > 0 ? 0.5 : 1);
    l = hyp(p.ix, p.iz);
    if (p.pim > 0) { // piment : fusée sur le ventre, on tourne avec le joystick
      if (l > 0.2) p.a += clamp(P3().wrapA(Math.atan2(p.ix, p.iz) - p.a), -4.2 * dt, 4.2 * dt);
      p.vx += (Math.sin(p.a) * 11 - p.vx) * Math.min(1, 7 * dt); p.vz += (Math.cos(p.a) * 11 - p.vz) * Math.min(1, 7 * dt);
    } else if (p.gr) {
      if (p.bel > 0) { p.bel -= dt; mu = MU_BEL * (st.rule === 'verglas' ? 0.45 : 1); acc *= 0.85; if (hyp(p.vx, p.vz) < 3 || p.bel <= 0) p.bel = 0; }
      if (p.chg >= 0) acc *= 0.35;
      if (l > 0.05 && p.stun <= 0) { var v0 = (p.vx * p.ix + p.vz * p.iz) / l; if (v0 < spd * l) { p.vx += p.ix * acc * dt; p.vz += p.iz * acc * dt; } }
      if (p.chg >= 0) mu *= 1.8;
      k = Math.exp(-mu * dt); p.vx *= k; p.vz *= k;
      if (st.wind && st.wind.t > st.wind.w && p.igl <= 0) { var wf = (p.cram > 0 ? 1.6 : 5.2) * dt / Math.sqrt(p.big > 0 ? 2 : 1); p.vx += st.wind.x * wf; p.vz += st.wind.z * wf; }
      if (st.ar === 'iceberg' && p.igl <= 0) { var tf = (p.cram > 0 ? 6 : 17) * dt; p.vx += st.tilt.x * tf; p.vz += st.tilt.z * tf; }
    } else if (l > 0.05) { p.vx += p.ix * 3 * dt; p.vz += p.iz * 3 * dt; }
    var sp = hyp(p.vx, p.vz), VM = 17; if (sp > VM) { p.vx *= VM / sp; p.vz *= VM / sp; }
    if (p.stun <= 0 && p.pim <= 0) { if (l > 0.2 && p.bel <= 0) p.a = Math.atan2(p.ix, p.iz); else if (p.bel > 0 && sp > 1) p.a = Math.atan2(p.vx, p.vz); }
    p.x += p.vx * dt; p.z += p.vz * dt;
    // appui
    var pi = pieceAt(ice, p.x, p.z);
    if (!p.gr) {
      p.vy -= g * dt; p.y += p.vy * dt;
      if (p.y <= 0) { if (pi >= 0 || nearIce(ice, p.x, p.z)[2] < HANG_D) { var hard = p.vy < -5; p.y = 0; p.vy = 0; p.gr = true; if (hard) event(st, ['pose', pid]); } else { p.y = 0; drop(st, pid, p); return; } }
      else return;
    }
    if (pi >= 0) {
      p.tee = Math.max(0, p.tee - dt * 0.8);
      var w = st.A.fr[st.A.P[pi].fr]; // le plateau tournant emporte le pingouin
      if (w) { w *= (1 + Math.min(1.1, st.t / 26)); var ox = p.x; p.x += p.z * w * dt; p.z -= ox * w * dt; p.a += w * dt; }
      if (st.ar === 'archipel' && st.A.P[pi].k === 'pont') st.wear[pi] += dt * (p.big > 0 ? 2 : 1);
    } else { // en équilibre au bord : pousser vers la glace pour se rattraper
      var q = nearIce(ice, p.x, p.z); p.tee += dt;
      if (q[2] > HANG_D || p.tee > HANG_T) { p.vy = 1.5; drop(st, pid, p); return; }
      var ux = (q[0] - p.x) / (q[2] || 1), uz = (q[1] - p.z) / (q[2] || 1), to = p.ix * ux + p.iz * uz;
      if (to > 0.25 && p.stun <= 0) { p.vx += ux * 17 * dt; p.vz += uz * 17 * dt; }
    }
  }
  function collide(st) {
    var al = alive(st), rest = st.rule === 'bouees' ? 1.05 : 0.45;
    for (var i = 0; i < al.length; i++) for (var j = i + 1; j < al.length; j++) {
      var a = st.pl[al[i]], b = st.pl[al[j]], dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz), rr = PR * (size(st, a) + size(st, b));
      if (d >= rr || d < 1e-6 || Math.abs(a.y - b.y) > 0.5 || a.inv > 0 || b.inv > 0) continue;
      var nx = dx / d, nz = dz / d, ov = rr - d, ma = mass(st, a), mb = mass(st, b), s = 1 / ma + 1 / mb;
      a.x -= nx * ov * (1 / ma) / s; a.z -= nz * ov * (1 / ma) / s; b.x += nx * ov * (1 / mb) / s; b.z += nz * ov * (1 / mb) / s;
      if (st.bomb && st.bomb.cd <= 0 && (st.bomb.h === al[i] || st.bomb.h === al[j])) { st.bomb.h = st.bomb.h === al[i] ? al[j] : al[i]; st.bomb.cd = 0.7; event(st, ['passe', st.bomb.h]); }
      var vr = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (vr >= 0) continue;
      var J = -(1 + rest) * vr / s, sa = a.bel > 0 || a.pim > 0, sb = b.bel > 0 || b.pim > 0;
      a.vx -= J / ma * nx; a.vz -= J / ma * nz; b.vx += J / mb * nx; b.vz += J / mb * nz;
      if (a.igl > 0 && b.igl <= 0) { b.vx += nx * 4; b.vz += nz * 4; } if (b.igl > 0 && a.igl <= 0) { a.vx -= nx * 4; a.vz -= nz * 4; }
      var f = -vr;
      if (f > 2.2) {
        blame(a, al[j]); blame(b, al[i]);
        if (sa) { a.bel = Math.min(a.bel, 0.25); } if (sb) { b.bel = Math.min(b.bel, 0.25); }
        if (f > 5.5) {
          var up = st.rule === 'lune' ? 3.2 : 2.6;
          if ((sa && !sb) || (sa && sb && a.pow < b.pow - 0.1) || (!sa && !sb && ma >= mb * 1.5)) knock(b, up); else if (sb && !sa || (sa && sb && a.pow > b.pow + 0.1) || (!sa && !sb && mb >= ma * 1.5)) knock(a, up);
          else if (sa && sb) { knock(a, up); knock(b, up); }
          event(st, ['choc', al[i], al[j], r2((a.x + b.x) / 2), r2((a.z + b.z) / 2), f > 9 ? 2 : 1]);
        } else event(st, ['toc', al[i], r2((a.x + b.x) / 2), r2((a.z + b.z) / 2)]);
      }
    }
  }
  function knock(p, up) { if (p.igl > 0) return; p.stun = Math.max(p.stun, 0.38); p.chg = -1; p.bel = 0; if (p.big <= 0) { p.vy = Math.max(p.vy, up); p.gr = false; p.y = Math.max(p.y, 0.01); } }

  /* ---------- déroulement ---------- */
  // points d'une manche : rang 1 → 3, 2 → 2, 3 → 1 (jamais pour le dernier) ; dernière manche doublée ; +1 par plouf provoqué (en direct)
  function roundRanks(st) {
    var key = {}; Object.keys(st.pl).forEach(function (pid) { if (!st.gone[pid]) key[pid] = st.pl[pid].st === 0 || st.pl[pid].back ? 1e6 : st.pl[pid].et; });
    var ids = Object.keys(key).sort(function (a, b) { return key[b] - key[a]; }), rk = {};
    ids.forEach(function (p) { rk[p] = ids.filter(function (q) { return key[q] > key[p] + 1e-6; }).length; });
    return { ids: ids, rk: rk };
  }
  function endRound(st) {
    var R = roundRanks(st), n = R.ids.length, mul = st.m === st.MM ? 2 : 1, nTop = R.ids.filter(function (p) { return R.rk[p] === 0; }).length;
    st.gain = R.ids.map(function (p) {
      var r = R.rk[p], g = (r === 0 || r < n - 1) ? Math.max(0, 3 - r) * mul : 0; if (nTop === n && n > 1) g = mul;
      st.pts[p] += g; if (r === 0 && nTop === 1) st.wins[p]++;
      st.surv[p] += st.pl[p].st === 0 || st.pl[p].back ? st.t + 5 : st.pl[p].et;
      return [p, g, r];
    });
    st.win = nTop === 1 && n ? R.ids[0] : null;
    st.ph = 'inter'; st.t = 0; event(st, ['fin', st.win || 0]);
  }
  function better(st, a, b) { return st.pts[b] - st.pts[a] || st.wins[b] - st.wins[a] || st.ko[b] - st.ko[a]; }
  function finalRanks(st) {
    var L = live(st), rk = {};
    L.forEach(function (p) { rk[p] = L.filter(function (q) { return better(st, p, q) > 0; }).length; });
    st.ids.forEach(function (p) { if (st.gone[p]) rk[p] = L.length; });
    return rk;
  }
  function result(st) { st.done = true; return { ranks: finalRanks(st) }; }
  function hostTick(st, dt) {
    st.T += dt; st.t += dt;
    if (st.ph === 'end') { if (!st.done) return result(st); return null; }
    if (live(st).length < 2) { st.ph = 'end'; st.t = 0; return result(st); }
    if (st.ph === 'ann') { if (st.t >= ANN_S) { st.ph = 'cd'; st.t = 0; } return null; }
    if (st.ph === 'cd') { if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; st.acc = 0; } return null; }
    st.acc += dt;
    if (st.ph === 'inter') {
      while (st.acc >= STEP) { st.acc -= STEP; Object.keys(st.pl).forEach(function (p) { if (st.pl[p].st) stepP(st, p, st.pl[p], STEP); }); }
      if (st.t >= INTER_S) { if (st.m >= st.MM) { st.ph = 'end'; st.t = 0; return result(st); } st.m++; st.t = 0; st.ph = 'ann'; newRound(st); }
      return null;
    }
    var t1 = st.t; st.t -= dt;
    while (st.acc >= STEP) {
      st.acc -= STEP; st.t += STEP;
      if (!st.sudden && st.t >= SUDDEN_AT) { st.sudden = true; event(st, ['subite']); }
      stepIce(st, STEP); stepHazards(st, STEP); stepItems(st, STEP); stepRule(st, STEP);
      var ids = Object.keys(st.pl); for (var i = 0; i < ids.length; i++) if (!st.gone[ids[i]]) stepP(st, ids[i], st.pl[ids[i]], STEP);
      collide(st); stepShots(st, STEP);
      if (inGame(st).length <= 1) { t1 = st.t; endRound(st); return null; }
    }
    st.t = t1;
    if (st.t >= RUN_MAX) endRound(st);
    return null;
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || typeof m !== 'object' || st.gone[pid] || st.ph === 'end') return;
    if (m.t === 'mv') { var v = P3().readMove(m); p.ix = v.x; p.iz = v.z; return; }
    if (m.t !== 'bt' || (st.ph !== 'run' && st.ph !== 'cd')) return;
    if (m.id === 'gliss') {
      if (m.d === 1) { if (p.chg < 0 && !p.armed) { p.armed = true; p.tap = 0; } }
      else if (m.d === 0) {
        if (p.chg >= 0) { var c = p.chg; p.chg = -1; if (c < TAP_T) hop(st, pid, p); else launch(st, pid, p, clamp((c - TAP_T) / (CHG_T - TAP_T), 0, 1)); }
        else if (p.armed) { p.armed = false; p.tap = st.ph === 'run' ? 0.22 : 0; }
      }
    } else if (m.id === 'bonus' && m.d === 1 && st.ph === 'run' && p.st === 0) p.use = true;
  }
  function hostLeave(st, pid) { st.gone[pid] = true; delete st.pl[pid]; if (st.bomb && st.bomb.h === pid) { st.bomb = null; st.nextB = 1.6; } }
  function hostConn(st, pid, on) { var p = st.pl[pid]; if (p && !on) { p.ix = p.iz = 0; if (p.chg >= 0) p.chg = -1; p.armed = false; } }

  function snapshot(st) {
    if (st._sT === st.T && st._s && st._sp === st.ph) return st._s;
    var P = [];
    Object.keys(st.pl).forEach(function (pid) {
      if (st.gone[pid]) return; var p = st.pl[pid];
      var f = (p.gr ? 0 : 1) | (p.bel > 0 ? 2 : 0) | (p.stun > 0 ? 4 : 0) | (p.st === 1 ? 8 : 0) | (p.st === 2 ? 16 : 0) | (p.tee > 0.05 && p.st === 0 && p.gr ? 32 : 0) | (p.big > 0 ? 64 : 0) | (p.cram > 0 ? 128 : 0) | (p.igl > 0 ? 256 : 0) | (p.pim > 0 ? 512 : 0) | (p.hopT > 0 ? 1024 : 0) | (p.vie ? 2048 : 0) | (p.inv > 0 ? 4096 : 0);
      var cd = p.st === 2 ? p.tcd / 2.2 : p.cd / HOP_CD;
      P.push([pid, r2(p.x), r2(p.z), r2(p.y), r2(p.a), f, p.chg < 0 ? 0 : r2(clamp((p.chg - TAP_T) / (CHG_T - TAP_T), 0.01, 1)), r1(p.vx), r1(p.vz), st.pts[pid], p.it ? ITEMS.indexOf(p.it) + 1 : 0, p.nb, r2(clamp(cd, 0, 1))]);
    });
    var s = { T: r2(st.T), ph: st.ph, m: st.m, MM: st.MM, ar: st.ar, rg: st.rule, sd: st.aseed, n: st.an, cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0, left: st.ph === 'run' ? Math.max(0, Math.ceil(42 - st.t)) : null,
      t: st.ph === 'run' ? r1(st.t) : 0, I: st.ice.s.join(''), P: P, U: st.U.map(function (u) { return [u.id, r2(u.wx === undefined ? u.x : u.wx), r2(u.wz === undefined ? u.z : u.wz), ITEMS.indexOf(u.k) + 1]; }), ev: st.ev,
      L: st.holes.map(function (h, i) { var w = st.ice.hl[i] || [h.x, h.z, h.r]; return [h.id, r2(w[0]), r2(w[1]), r2(w[2])]; }) };
    if (st.A.fr[0]) { s.fa = st.ice.fa.map(r2); s.ba = r2(st.bar.a); }
    if (st.ar === 'iceberg') s.tl = [Math.round(st.tilt.x * 1000) / 1000, Math.round(st.tilt.z * 1000) / 1000];
    if (st.H.length) s.H = st.H.filter(function (h) { return h.t >= 0; }).map(function (h) { return [h.id, h.k, r2(h.x), r2(h.z), h.r, r2(h.t), h.w].concat(h.k === 'ours' ? [h.dx, h.dz, h.s] : []); });
    if (st.wind) s.W = [r2(st.wind.x), r2(st.wind.z), st.wind.t > st.wind.w ? 1 : 0];
    if (st.B.length) s.B = st.B.map(function (b) { return [b.id, r2(b.x), r2(b.z), b.k, b.o]; });
    if (st.W.length) s.M = st.W.map(function (w) { return [w.id, r2(w.x), r2(w.z), r2(Math.atan2(w.dx, w.dz)), w.o]; });
    if (st.bomb) s.bo = [st.bomb.h, r1(st.bomb.t)];
    if (st.pairs.length) s.ch = st.pairs.filter(function (p) { return p[2] >= 0; }).map(function (p) { return [p[0], p[1]]; });
    if (st.gain && (st.ph === 'inter' || st.ph === 'end')) { s.gain = st.gain; s.win = st.win; }
    if (st.ph === 'end') s.fin = live(st).sort(function (a, b) { return better(st, a, b); }).map(function (p) { return [p, st.pts[p], st.wins[p], st.ko[p]]; });
    st._sT = st.T; st._s = s; st._sp = st.ph;
    return s;
  }

  /* ============================== robots ============================== */
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  var bc = { s: null, ice: null };
  function iceOf(snap) {
    if (bc.s === snap) return bc.ice;
    var A = arena(snap.ar, snap.sd, snap.n);
    bc.ice = { A: A, s: snap.I.split('').map(Number), fa: snap.fa || [0], hl: snap.L.map(function (h) { return [h[1], h[2], h[3]]; }) }; bc.s = snap;
    return bc.ice;
  }
  function mv(x, z) { var l = hyp(x, z); if (l < 1e-3) return { t: 'mv', x: 0, z: 0 }; if (l < 1) l = 1; return { t: 'mv', x: r2(x / l), z: r2(z / l) }; }
  function danger(snap, ice, x, z, lv) { // 0 = sûr … 3 = à fuir
    var i = pieceAt(ice, x, z); if (i < 0) return 3;
    var d = ice.s[i] === 1 ? LV(lv, 0.5, 1.5, 1.9) : 0;
    (snap.H || []).forEach(function (h) {
      if (h[5] > h[6] + 0.8) return;
      if (h[1] === 'ours') { var pe = Math.abs((x - h[2]) * h[8] - (z - h[3]) * h[7]); if (pe < h[4] + 0.8) d += LV(lv, 0.4, 1.2, 1.8); }
      else if (hyp(x - h[2], z - h[3]) < h[4] + 0.8) d += LV(lv, 0.4, 1.3, 2);
    });
    return d;
  }
  function bot(snap, pid, lv) {
    if (snap.ph !== 'run') return null;
    var me = null, foes = [];
    snap.P.forEach(function (e) { if (e[0] === pid) me = e; else if (!(e[5] & 24)) foes.push(e); });
    if (!me || (me[5] & 8)) return null;
    var x = me[1], z = me[2], vx = me[7], vz = me[8], rnd = Math.random;
    if (me[5] & 16) { // nageur
      if (me[12] <= 0 && rnd() < LV(lv, 0.03, 0.08, 0.2)) return { t: 'bt', id: 'gliss', d: 1 };
      if (rnd() < 0.05) { var s = rnd() < 0.5 ? 1 : -1, wa = Math.atan2(x, z); return mv(Math.cos(wa) * s, -Math.sin(wa) * s); }
      return rnd() < 0.15 ? { t: 'bt', id: 'gliss', d: 0 } : null;
    }
    if (rnd() < LV(lv, 0.5, 0.32, 0)) return null; // réagit lentement
    var ice = iceOf(snap), sp = hyp(vx, vz), look = LV(lv, 0.28, 0.38, 0.55), chg = me[6];
    var here = danger(snap, ice, x, z, lv), soon = danger(snap, ice, x + vx * look, z + vz * look, lv);
    // menace : un pingouin sur le ventre (ou le rouleau) arrive
    var threat = false;
    foes.forEach(function (o) { if (!(o[5] & 514)) return; var dx = x - o[1], dz = z - o[2], d = hyp(dx, dz), v = hyp(o[7], o[8]); if (d < 3.2 && v > 5 && (dx * o[7] + dz * o[8]) / (d * v || 1) > 0.86 && (d - 1.2) / v < 0.28) threat = true; });
    if (snap.ba !== undefined && snap.t > 2) for (var k = 0; k < ice.A.bar; k++) { var an = snap.ba + k * Math.PI, ux = Math.sin(an), uz = Math.cos(an), al = x * ux + z * uz, e = x * uz - z * ux; if (al > 0 && e > 0 && e < 0.95 + al * 0.16) threat = true; }
    if ((snap.M || []).some(function (m) { return m[4] !== pid && hyp(m[1] - x, m[2] - z) < 2.6; })) threat = true;
    if (threat && !(me[5] & 1) && rnd() < LV(lv, 0.12, 0.3, 0.85)) {
      if (chg > 0) return { t: 'bt', id: 'gliss', d: 0 };
      if (me[12] <= 0 && soon < 3) return { t: 'bt', id: 'gliss', d: 1 };
    }
    // direction la plus sûre / la plus intéressante
    var goal = null, bomb = snap.bo && snap.bo[0] === pid, near = null, nd = 1e9;
    foes.forEach(function (o) { var d = hyp(o[1] - x, o[2] - z); if (d < nd) { nd = d; near = o; } });
    if (bomb && near) goal = [near[1], near[2], 1.6];
    else if (!me[10]) { var bd = LV(lv, 3.5, 6, 8); (snap.U || []).forEach(function (u) { var d = hyp(u[1] - x, u[2] - z); if (d < bd) { bd = d; goal = [u[1], u[2], 0.9]; } }); }
    var B = null, bs = -1e9, nD = LV(lv, 8, 12, 16), noise = LV(lv, 1.4, 0.85, 0.1);
    for (var i = 0; i <= nD; i++) {
      var a = i / nD * Math.PI * 2, dx = i === nD ? 0 : Math.sin(a), dz = i === nD ? 0 : Math.cos(a), sc = 0;
      [[0.35, 0.5], [0.8, 1.8]].forEach(function (h, q) {
        var px = x + vx * h[0] + dx * h[1], pz = z + vz * h[0] + dz * h[1]; sc -= danger(snap, ice, px, pz, lv) * (q ? 1 : 1.6);
        if (q && lv !== 'facile') for (var c = 0; c < 6; c++) if (pieceAt(ice, px + Math.sin(c * 1.047) * 1.3, pz + Math.cos(c * 1.047) * 1.3) < 0) sc -= LV(lv, 0, 0.22, 0.3);
      });
      var ex = x + dx * 1.8, ez = z + dz * 1.8;
      if (goal) sc += (hyp(goal[0] - x, goal[1] - z) - hyp(goal[0] - ex, goal[1] - ez)) * 0.5 * goal[2];
      sc -= hyp(ex, ez) / ice.A.R * (snap.ar === 'anneau' ? 0 : 0.5);
      foes.forEach(function (o) { var d = hyp(o[1] - ex, o[2] - ez), run = snap.bo && snap.bo[0] === o[0]; if (d < (run ? 4 : 1.6) && !bomb) sc -= run ? 1.2 : 0.4; });
      if (snap.W) sc -= (dx * snap.W[0] + dz * snap.W[1]) * 0.4;
      if (snap.tl) sc -= (dx * snap.tl[0] + dz * snap.tl[1]) * 2.2;
      sc += rnd() * noise; if (sc > bs) { bs = sc; B = [dx, dz]; }
    }
    // cible à pousser : de l'eau derrière elle, dans l'axe
    var tgt = null, ts = LV(lv, 0.9, 0.8, 0.7);
    foes.forEach(function (o) {
      if (o[5] & 4353) return; var f = 0.35, ox = o[1] + o[7] * f, oz = o[2] + o[8] * f, dx = ox - x, dz = oz - z, d = hyp(dx, dz); if (d < 0.9 || d > 6.2) return;
      dx /= d; dz /= d; var w = 0; for (var s = 1; s <= 5; s++) if (pieceAt(ice, ox + dx * s * 1.05, oz + dz * s * 1.05) < 0) w += (6 - s) * 0.16;
      for (s = 1; s < d; s += 0.8) if (pieceAt(ice, x + dx * s, z + dz * s) < 0) w -= 0.8;
      w += (6 - d) * 0.08 - (o[5] & 64 ? 0.5 : 0) + (o[5] & 4 ? 0.3 : 0) + rnd() * LV(lv, 1, 0.4, 0.1); if (w > ts) { ts = w; tgt = [dx, dz, d]; }
    });
    // bonus
    if (me[10] && rnd() < LV(lv, 0.04, 0.12, 0.35)) {
      var it = ITEMS[me[10] - 1], use = false;
      if (it === 'cri') use = nd < 3.2; else if (it === 'boule') use = nd < 8 && (snap.rg !== 'boules' || rnd() < 0.5); else if (it === 'igloo') use = threat || soon > 1 || nd < 2; else if (it === 'crampons') use = soon >= 2 || !!snap.W || snap.t > 18;
      else if (it === 'morse') { near && (use = nd < 7 && Math.abs(P3().wrapA(Math.atan2(near[1] - x, near[2] - z) - me[4])) < 0.4); } else if (it === 'piment') use = !!tgt && here < 1 && nd < 4 && hyp(x, z) < ice.A.R * 0.55; else use = nd < 5;
      if (lv === 'facile' && it !== 'piment') use = true;
      if (use) return { t: 'bt', id: 'bonus', d: 1 };
    }
    if (chg > 0) {
      if (tgt && here < 2) {
        var want = clamp((tgt[2] - 1) / 5 + LV(lv, 0, 0.25, 0.35), 0.25, 0.8);
        if (chg >= want) return rnd() < 0.5 ? { t: 'bt', id: 'gliss', d: 0 } : mv(tgt[0], tgt[1]);
        return mv(tgt[0], tgt[1]);
      }
      if (here >= 1.5 || chg >= 0.6) { // plus de cible : s'en servir pour fuir vers la direction sûre
        if (rnd() < 0.5) return mv(B[0], B[1]); return { t: 'bt', id: 'gliss', d: 0 };
      }
      return mv(B[0], B[1]);
    }
    if (tgt && me[12] <= 0 && !(me[5] & 3) && here < 1 && soon < 1.5 && sp < 5 && rnd() < LV(lv, 0.05, 0.1, 0.4)) return { t: 'bt', id: 'gliss', d: 1 };
    // plaque qui coule, isolée : bond
    if (here >= 1.5 && lv !== 'facile' && me[12] <= 0 && bs < -3.2 && rnd() < 0.25) return { t: 'bt', id: 'gliss', d: 1 };
    return mv(B[0], B[1]);
  }

  global.PingouinsCore = {
    ARENES: ARENES, REGLES: REGLES, ARENE_IDS: ARENE_IDS, REGLE_IDS: REGLE_IDS, ITEMS: ITEMS, DUR: DUR, PR: PR, SEA_Y: SEA_Y, SUDDEN_AT: SUDDEN_AT, RUN_MAX: RUN_MAX, MANCHES: MANCHES,
    arena: arena, inPoly: inPoly, pieceAt: pieceAt, nearIce: nearIce, toWorld: toWorld, toLocal: toLocal, keepFrac: keepFrac, launchHazard: launchHazard, alive: alive, crack: crack, addHole: addHole, finalRanks: finalRanks, inGame: inGame,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot
  };
})(typeof window !== 'undefined' ? window : globalThis);
