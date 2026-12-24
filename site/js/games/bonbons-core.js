/* Braquage de Bonbons (id: bonbons) — règles pures, sans DOM.
 * Une fabrique crache des sucreries au milieu ; chacun a sa base autour. On ramasse (automatique), on empile sur sa tête, on rentre déposer.
 *  · Plus la pile est haute, plus on est lent ; « Foncer » dans quelqu'un fait gicler une partie de sa pile.
 *  · Rester dans la base d'un autre = on lui vole des bonbons, mais l'alarme sonne et une flèche prévient le propriétaire.
 *  · Le vigile de la fabrique poursuit ceux qui passent trop chargés dans son faisceau et leur confisque plus de la moitié de la pile.
 *  · Toutes les 30 s environ : pluie de bonbons, coffre géant ou train de sucre. Les 30 dernières secondes, tout dépôt compte double.
 * Arènes à symétrie de rotation exacte (autant de secteurs que de joueurs, ou un multiple) : toutes les bases se valent, de 2 à 8.
 * Hôte autoritaire, 60 Hz en sous-pas. Un faux bonbon posé en piège est envoyé aux autres comme un vrai (secret).
 */
(function (global) {
  'use strict';
  var Math = global.Math, Object = global.Object; // en local : bien plus rapide dans le bac à sable des tests
  var STEP = 1 / 60, G = 20, PR = 0.45, ANN_S = 4, CD_S = 3, RUN_S = 172, RUSH = 30;
  var SPD = 6.3, DASH_V = 13, DASH_T = 0.26, DASH_CD = 1.5, MAXN = 14, BASE_R = 1.8, PRICK_S = 9, MELT_S = 3.5, BEAU = 6; // BEAU : une pile d'au moins 6 rapporte +1 par bonbon déposé
  // k, lettre, valeur, poids, durée de ramassage, durée de dépôt, fréquence
  var SWEETS = {
    bonbon: { c: 'b', v: 1, w: 1, p: 0.1, d: 0.14, f: 40, n: 'Bonbon' },
    sucette: { c: 's', v: 2, w: 1, p: 0.12, d: 0.15, f: 24, n: 'Sucette' },
    chocolat: { c: 'c', v: 4, w: 1.4, p: 0.15, d: 0.16, f: 12, n: 'Chocolat (il fond !)' },
    gomme: { c: 'g', v: 3, w: 0.8, p: 0.15, d: 0.16, f: 9, n: 'Gomme collante (ne tombe jamais)' },
    ourson: { c: 'o', v: 4, w: 1, p: 0.08, d: 0.16, f: 9, n: 'Ourson fuyard' },
    piquant: { c: 'p', v: 6, w: 1, p: 0.15, d: 0.16, f: 6, n: 'Bonbon piquant (il va exploser !)' },
    geante: { c: 'G', v: 10, w: 7, p: 0.8, d: 0.5, f: 2.5, n: 'Sucette géante (très lourde)' },
    coffre: { c: 'K', v: 12, w: 5, p: 0.9, d: 0.7, f: 0, n: 'Coffre surprise' },
    butin: { c: 'v', v: 3, w: 1, p: 0.12, d: 0.15, f: 0, n: 'Butin volé' }
  };
  var KINDS = Object.keys(SWEETS), BYC = {}; KINDS.forEach(function (k) { BYC[SWEETS[k].c] = k; });
  var ITEMS = ['gum', 'boite', 'leurre', 'aimant', 'turbo', 'cadenas'];
  var ITEM_N = { gum: 'Flaque de chewing-gum', boite: 'Boîte à ressort', leurre: 'Faux bonbon explosif', aimant: 'Aimant à bonbons', turbo: 'Coup de sucre', cadenas: 'Cadenas pour ta base' };
  var ARENES = {
    fabrique: { n: 'La grande fabrique', d: 'Le tapis roulant emporte tout ce qui traîne.' },
    riviere: { n: 'La rivière de chocolat', d: 'On patauge dedans : prends les ponts !' },
    rayons: { n: 'Le labyrinthe des rayons', d: 'On se perd, on se cache, on se fait surprendre.' },
    gelee: { n: 'Les tremplins de gelée', d: 'Bases fortifiées : saute par-dessus les murs.' }
  };
  var ARENE_IDS = Object.keys(ARENES);

  function r2(x) { return Math.round(x * 100) / 100; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function P3() { return global.Party3D; }

  /* ============================== arènes ============================== */
  // { R, m (machine), bases:[{x,z,a}], O: obstacles capsules {x1,z1,x2,z2,r,k}, rp: rayon de ronde (toujours libre), belt, river, pads }
  var AC = {};
  function arena(kind, n) {
    var key = kind + n; if (AC[key]) return AC[key];
    var R = 10.4 + 0.5 * n, A = { kind: kind, n: n, R: R, O: [], bases: [], pads: [], belt: null, river: null }, i, m = n < 4 ? n * 2 : n, D = R - 2.05;
    function pt(a, d) { return [Math.sin(a) * d, Math.cos(a) * d]; }
    function cap(a, b, r, k) { A.O.push({ x1: r2(a[0]), z1: r2(a[1]), x2: r2(b[0]), z2: r2(b[1]), r: r, k: k }); }
    function arc(a0, a1, d, r, k) { var s = Math.max(1, Math.round((a1 - a0) * d / 1.5)); for (var j = 0; j < s; j++) cap(pt(a0 + (a1 - a0) * j / s, d), pt(a0 + (a1 - a0) * (j + 1) / s, d), r, k); }
    for (i = 0; i < n; i++) { var a = i / n * Math.PI * 2, p = pt(a, D); A.bases.push({ x: p[0], z: p[1], a: a }); }
    var S = Math.PI * 2 / m; // un secteur
    if (kind === 'fabrique') {
      A.m = 2.3; A.belt = { r0: 2.3, r1: 4.0, w: 0.6 }; A.rp = 0.43 * R;
      for (i = 0; i < m; i++) { cap(pt((i + 0.5) * S, R * 0.64), pt((i + 0.5) * S, R * 0.9), 0.4, 'mur'); }
      for (i = 0; i < n; i++) { a = A.bases[i].a; var c = pt(a, R * 0.575); cap([c[0] - Math.cos(a) * 1.1, c[1] + Math.sin(a) * 1.1], [c[0] + Math.cos(a) * 1.1, c[1] - Math.sin(a) * 1.1], 0.4, 'caisse'); }
    } else if (kind === 'riviere') {
      A.m = 1.75; A.river = { r0: R * 0.33, r1: R * 0.5, br: [], w: 1.05 }; A.rp = 0.585 * R;
      for (i = 0; i < m; i++) A.river.br.push((i + 0.5) * S);
      for (i = 0; i < m; i++) { var q = pt((i + 0.5) * S, R * 0.79); cap(q, q, 0.95, 'guimauve'); if (m <= 6) { q = pt((i + 0.5) * S, R * 0.94); cap(q, q, 0.6, 'guimauve'); } }
    } else if (kind === 'rayons') {
      A.m = 1.9; A.rp = 0.53 * R; var g1 = 1.6 / (R * 0.39), g2 = 1.7 / (R * 0.68);
      for (i = 0; i < m; i++) { arc(i * S + g1, (i + 1) * S - g1, R * 0.39, 0.36, 'rayon'); arc((i - 0.5) * S + g2, (i + 0.5) * S - g2, R * 0.68, 0.36, 'rayon'); }
    } else {
      A.m = 1.8; A.rp = 0.5 * R; var h = Math.min(0.5 * Math.PI * 2 / n - 0.13, 2.15 / (R * 0.8));
      for (i = 0; i < n; i++) { a = A.bases[i].a; cap(pt(a - h, R * 0.68), pt(a - h, R * 0.985), 0.36, 'gelee'); cap(pt(a + h, R * 0.68), pt(a + h, R * 0.985), 0.36, 'gelee'); }
      // tremplins : du bord vers la fabrique, et de la fabrique vers le devant des bases voisines
      var o, t; if (n < 7) for (i = 0; i < m; i++) { a = (i + 0.5) * S; o = pt(a, R * 0.86); t = pt(a, R * 0.36); A.pads.push({ x: r2(o[0]), z: r2(o[1]), tx: r2(t[0]), tz: r2(t[1]) }); }
      for (i = 0; i < n; i++) { a = A.bases[i].a; o = pt(a, A.m + (n < 7 ? 1.35 : 2.4)); t = pt(a, R * 0.66); A.pads.push({ x: r2(o[0]), z: r2(o[1]), tx: r2(t[0]), tz: r2(t[1]) }); }
    }
    navGrid(A);
    AC[key] = A; return A;
  }
  function closest(o, px, pz, out) {
    var dx = o.x2 - o.x1, dz = o.z2 - o.z1, l2 = dx * dx + dz * dz, t = l2 > 1e-9 ? clamp(((px - o.x1) * dx + (pz - o.z1) * dz) / l2, 0, 1) : 0;
    out[0] = o.x1 + dx * t; out[1] = o.z1 + dz * t; return out;
  }
  var cl = [0, 0];
  // repousse un disque hors de la machine, des obstacles et du bord ; amorti = part de vitesse normale gardée en rebond
  function solid(A, p, r, bounce) {
    var hit = false, d, nx, nz, vn;
    function out(cx, cz, m) {
      var dx = p.x - cx, dz = p.z - cz; d = hyp(dx, dz); if (d >= m) return; if (d < 1e-5) { dx = p.x || 1; dz = p.z || 0.3; d = hyp(dx, dz); }
      nx = dx / d; nz = dz / d; p.x = cx + nx * m; p.z = cz + nz * m; vn = p.vx * nx + p.vz * nz; if (vn < 0) { p.vx -= vn * nx * (1 + bounce); p.vz -= vn * nz * (1 + bounce); } hit = true;
    }
    out(0, 0, A.m + r);
    for (var i = 0; i < A.O.length; i++) { var o = A.O[i]; closest(o, p.x, p.z, cl); out(cl[0], cl[1], o.r + r); }
    d = hyp(p.x, p.z); if (d > A.R - r) { nx = p.x / d; nz = p.z / d; p.x = nx * (A.R - r); p.z = nz * (A.R - r); vn = p.vx * nx + p.vz * nz; if (vn > 0) { p.vx -= vn * nx * (1 + bounce); p.vz -= vn * nz * (1 + bounce); } hit = true; }
    return hit;
  }
  function inRiver(A, x, z) {
    var V = A.river; if (!V) return false; var d = hyp(x, z); if (d < V.r0 || d > V.r1) return false;
    for (var i = 0; i < V.br.length; i++) { var a = V.br[i], s = x * Math.sin(a) + z * Math.cos(a), e = Math.abs(x * Math.cos(a) - z * Math.sin(a)); if (s > 0 && e < V.w) return false; }
    return true;
  }
  function sees(A, ax, az, bx, bz) { // ligne de vue
    var d = hyp(bx - ax, bz - az), n = Math.ceil(d / 0.35);
    for (var s = 1; s < n; s++) { var x = ax + (bx - ax) * s / n, z = az + (bz - az) * s / n; if (hyp(x, z) < A.m) return false; for (var i = 0; i < A.O.length; i++) { closest(A.O[i], x, z, cl); if (hyp(cl[0] - x, cl[1] - z) < A.O[i].r) return false; } }
    return true;
  }
  /* navigation (robots et vigile) : champ de distances vers une case, mémorisé */
  var CS = 0.7;
  function navGrid(A) {
    var N = Math.ceil(A.R / CS) * 2 + 1, H = (N - 1) / 2, g = []; A.N = N; A.H = H; A.F = {}; A.fk = [];
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var x = (i - H) * CS, z = (j - H) * CS, c = 1; if (hyp(x, z) > A.R - PR || hyp(x, z) < A.m + PR + 0.02) c = 0;
      for (var k = 0; k < A.O.length && c; k++) { closest(A.O[k], x, z, cl); if (hyp(cl[0] - x, cl[1] - z) < A.O[k].r + PR + 0.03) c = 0; }
      if (c && inRiver(A, x, z)) c = 2; g.push(c);
    }
    A.g = g;
  }
  function cell(A, x, z) { return clamp(Math.round(z / CS) + A.H, 0, A.N - 1) * A.N + clamp(Math.round(x / CS) + A.H, 0, A.N - 1); }
  function freeCell(A, x, z) { var c = cell(A, x, z); if (A.g[c]) return c; var b = -1, bd = 1e9; for (var dj = -3; dj <= 3; dj++) for (var di = -3; di <= 3; di++) { var q = c + dj * A.N + di; if (A.g[q]) { var qx = (q % A.N - A.H) * CS - x, qz = (Math.floor(q / A.N) - A.H) * CS - z, d = qx * qx + qz * qz; if (d < bd) { bd = d; b = q; } } } return b < 0 ? c : b; }
  function field(A, gx, gz) {
    var c = freeCell(A, gx, gz); if (A.F[c]) return A.F[c];
    var N = A.N, D = new Float32Array(N * N).fill(1e9), Q = [[c]], lv = 0, NB = [[1, 1], [-1, 1], [N, 1], [-N, 1], [N + 1, 1.414], [N - 1, 1.414], [1 - N, 1.414], [-N - 1, 1.414]]; D[c] = 0;
    // file par paliers de 0,5 (coûts 1, 1,4 ; doublés dans la rivière)
    while (lv < Q.length) {
      var q = Q[lv] || [];
      for (var h = 0; h < q.length; h++) { var u = q[h], du = D[u]; if (Math.floor(du * 2) < lv) continue;
        for (var e = 0; e < 8; e++) { var v = u + NB[e][0], w = A.g[v]; if (!w || Math.abs(v % N - u % N) > 1) continue; if (e > 3 && (!A.g[u + (NB[e][0] > 0 ? N : -N)] || !A.g[u + (v % N - u % N)])) continue; var nd = du + NB[e][1] * (w === 2 ? 2 : 1); if (nd < D[v] - 1e-4) { D[v] = nd; var k = Math.floor(nd * 2); (Q[k] = Q[k] || []).push(v); } } }
      lv++;
    }
    A.F[c] = D; A.fk.push(c); if (A.fk.length > 900) delete A.F[A.fk.shift()];
    return D;
  }
  // distance à pied (en unités) et direction conseillée vers un but
  function walk(A, x, z, gx, gz, out) {
    var D = field(A, gx, gz), c = freeCell(A, x, z), N = A.N, d0 = D[c], best = d0, bx = gx - x, bz = gz - z;
    if (d0 * CS > 1.3) { // on vise la meilleure case à deux pas : trajectoire plus lisse
      for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) { if (!i && !j) continue; var q = c + j * N + i; if (!A.g[q] || D[q] > 1e8) continue; if ((Math.abs(i) > 1 || Math.abs(j) > 1) && !A.g[c + Math.round(j / 2) * N + Math.round(i / 2)]) continue; var s = D[q] + hyp(i, j) * 0.15; if (s < best) { best = s; bx = (q % N - A.H) * CS - x; bz = (Math.floor(q / N) - A.H) * CS - z; } }
    }
    var l = hyp(bx, bz) || 1; if (out) { out[0] = bx / l; out[1] = bz / l; } return d0 > 1e8 ? 99 : d0 * CS;
  }

  /* ============================== hôte ============================== */
  function hostInit(players, opts) {
    opts = opts || {}; var seed = (opts.seed >>> 0) || ((Math.random() * 4294967296) >>> 0) || 1, rnd = P3().rng(seed), n = Math.max(2, players.length);
    var ar = ARENES[opts.arene] ? opts.arene : ARENE_IDS[Math.floor(rnd() * ARENE_IDS.length)];
    var st = { ids: players.map(function (p) { return p.pid; }), n: n, rnd: rnd, ar: ar, A: arena(ar, n), T: 0, t: 0, acc: 0, ph: 'ann', pl: {}, B: [], L: [], lid: 0, U: [], TR: [], gone: {}, ev: [], evn: 0, done: false,
      nextS: 0.3, nextU: 5, nextE: 24, E: null, evq: [], rush: false, V: [], vig: opts.vigile || 'random' };
    st.ids.forEach(function (pid, i) {
      var b = st.A.bases[i], ux = Math.sin(b.a), uz = Math.cos(b.a);
      st.B.push({ pid: pid, sc: 0, lock: 0, al: 0, thief: '', hits: 0, hitT: 0 });
      st.pl[pid] = { i: i, x: b.x - ux * 0.6, z: b.z - uz * 0.6, y: 0, vx: 0, vz: 0, ix: 0, iz: 0, a: Math.atan2(-ux, -uz), pile: [], w: 0, dash: 0, cd: 0, want: false, use: false, it: '', stun: 0, inv: 0, gum: 0, mag: 0, tur: 0, fly: null, npk: 0, g: 0, gk: 0, gid: 0, wob: 0, vol: 0, perdu: 0, pose: 0 };
    });
    // vigile(s) : un, ou deux à partir de 6 joueurs
    var nv = st.vig === 'aucun' ? 0 : st.vig === 'double' ? 2 : n >= 6 ? 2 : 1;
    for (var i = 0; i < nv; i++) { var a = rnd() * 6.28 + i * Math.PI; st.V.push({ x: Math.sin(a) * st.A.rp, z: Math.cos(a) * st.A.rp, vx: 0, vz: 0, a: a + Math.PI / 2, dir: i ? -1 : 1, m: 'ronde', t: 0, tg: '', lost: 0 }); }
    for (i = 0; i < 6 + n * 2; i++) { a = rnd() * 6.283; var d = st.A.m + 1.2 + rnd() * (st.A.R * 0.66 - st.A.m - 1.2); addSweet(st, pickKind(st, true), Math.sin(a) * d, Math.cos(a) * d); }
    return st;
  }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); if (st.ev.length > 16) st.ev.shift(); }
  function live(st) { return st.ids.filter(function (p) { return !st.gone[p]; }); }
  function players(st) { return Object.keys(st.pl); }
  function baseOf(st, pid) { for (var i = 0; i < st.B.length; i++) if (st.B[i].pid === pid) return i; return -1; }
  function pickKind(st, soft) {
    var s = 0, k; for (k in SWEETS) if (!(soft && (k === 'geante' || k === 'piquant'))) s += SWEETS[k].f; var r = st.rnd() * s;
    for (k in SWEETS) { if (soft && (k === 'geante' || k === 'piquant')) continue; r -= SWEETS[k].f; if (r < 0) return k; } return 'bonbon';
  }
  function addSweet(st, k, x, z, o) {
    var s = { id: ++st.lid, k: k, v: SWEETS[k].v, x: x, z: z, y: 0, vx: 0, vz: 0, vy: 0, t: 0 }; if (k === 'coffre') s.v = 6 + Math.floor(st.rnd() * 15); // surprise : 6 à 20
    for (var q in o) s[q] = o[q]; solid(st.A, s, 0.3, 0); st.L.push(s);
    if (st.L.length > 34 + st.n * 3) { for (var i = 0; i < st.L.length; i++) if (st.L[i].k === 'bonbon' && st.L[i].t > 4) { st.L.splice(i, 1); break; } }
    return s;
  }
  function spit(st, k) { // la fabrique crache un bonbon en cloche
    var a = st.rnd() * 6.283, d = st.A.m + 1.4 + st.rnd() * (st.A.R * 0.62 - st.A.m - 1), t = 0.95, d0 = st.A.m * 0.5;
    addSweet(st, k || pickKind(st, st.t < 12), 0, 0); var s = st.L[st.L.length - 1]; s.x = Math.sin(a) * d0; s.z = Math.cos(a) * d0; s.y = 3.4; s.vx = Math.sin(a) * (d - d0) / t; s.vz = Math.cos(a) * (d - d0) / t; s.vy = (G * t * t / 2 - 3.4) / t; s.air = 1;
  }
  function weigh(p) { var w = 0; p.pile.forEach(function (s) { w += SWEETS[s.k].w; }); p.w = w; }
  function speed(p) { return SPD * (p.tur > 0 ? 1.45 : 1) / (1 + (p.tur > 0 ? 0.02 : 0.068) * p.w); }
  // fait gicler n sucreries (le haut de la pile d'abord ; les gommes collent)
  function scatter(st, pid, n, x, z) {
    var p = st.pl[pid], out = 0;
    for (var i = p.pile.length - 1; i >= 0 && out < n; i--) {
      var s = p.pile[i]; if (s.k === 'gomme') continue; p.pile.splice(i, 1); out++;
      var a = st.rnd() * 6.283, v = 2.6 + st.rnd() * 3; addSweet(st, s.k, p.x, p.z, { v: s.v, y: 1.2 + i * 0.25, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 3 + st.rnd() * 3, air: 1 });
    }
    weigh(p); p.perdu += out; p.npk = 0.7; if (out) event(st, ['gicle', pid, out, r2(p.x), r2(p.z)]); return out;
  }
  function knock(p, dx, dz, v, stun) { p.vx = dx * v; p.vz = dz * v; p.stun = Math.max(p.stun, stun); p.dash = 0; p.g = 0; }

  /* ---------- joueurs ---------- */
  function stepP(st, pid, p, dt) {
    var A = st.A; ['cd', 'dash', 'stun', 'inv', 'gum', 'mag', 'tur', 'npk', 'wob'].forEach(function (f) { if (p[f] > 0) p[f] = Math.max(0, p[f] - dt); });
    if (p.fly) { var F = p.fly; F.t += dt; var u = Math.min(1, F.t / F.d); p.x = F.x0 + (F.x1 - F.x0) * u; p.z = F.z0 + (F.z1 - F.z0) * u; p.y = 4 * F.h * u * (1 - u); p.want = false; if (u >= 1) { p.fly = null; p.y = 0; p.vx = (F.x1 - F.x0) / F.d * 0.4; p.vz = (F.z1 - F.z0) / F.d * 0.4; event(st, ['pose', pid]); } return; }
    if (p.use) { p.use = false; if (p.it && p.stun <= 0) useItem(st, pid, p); }
    var l = hyp(p.ix, p.iz);
    if (p.want) { p.want = false; if (p.cd <= 0 && p.stun <= 0 && p.gum <= 0) { var dx = p.ix, dz = p.iz, dl = l; if (dl < 0.2) { dx = Math.sin(p.a); dz = Math.cos(p.a); dl = 1; } var v = DASH_V * (p.w > 7 ? 0.78 : 1); p.vx = dx / dl * v; p.vz = dz / dl * v; p.a = Math.atan2(dx, dz); p.dash = DASH_T; p.cd = DASH_CD; event(st, ['fonce', pid]); } }
    if (p.dash <= 0) {
      var sp = p.stun > 0 ? 0 : speed(p) * (inRiver(A, p.x, p.z) ? 0.48 : 1) * (p.gum > 0 ? 0.13 : 1), k = 1 - Math.exp(-(p.stun > 0 ? 3.2 : 11) * dt), ox = p.vx, oz = p.vz;
      p.vx += (p.ix * sp - p.vx) * k; p.vz += (p.iz * sp - p.vz) * k;
      // pile très haute : un demi-tour brusque en fait tomber une
      if (p.pile.length >= 9 && p.wob <= 0 && l > 0.6 && ox * p.ix + oz * p.iz < -1.6) { p.wob = 1.2; scatter(st, pid, 1); }
      if (p.stun <= 0 && l > 0.15) p.a = Math.atan2(p.ix, p.iz);
    }
    p.x += p.vx * dt; p.z += p.vz * dt; belt(A, p, dt); solid(A, p, PR, p.stun > 0 ? 0.5 : 0);
    for (var i = 0; i < A.pads.length; i++) { var q = A.pads[i]; if (hyp(q.x - p.x, q.z - p.z) < 0.72) { fly(p, q.tx, q.tz, 0.85, 3.2); event(st, ['saut', pid]); return; } }
    // chocolat qui fond, bonbon piquant qui chauffe
    for (i = p.pile.length - 1; i >= 0; i--) {
      var s = p.pile[i]; s.t += dt;
      if (s.k === 'chocolat' && s.v > 1 && s.t >= MELT_S) { s.t = 0; s.v--; event(st, ['fond', pid]); }
      if (s.k === 'piquant' && s.t >= PRICK_S) { p.pile.splice(i, 1); blast(st, pid, p.x, p.z, pid); break; }
    }
    if (p.mag > 0) st.L.forEach(function (o) { if (o.lure || o.y > 1) return; var mx = p.x - o.x, mz = p.z - o.z, d = hyp(mx, mz); if (d < 5 && d > 0.3) { o.vx += mx / d * 26 * dt; o.vz += mz / d * 26 * dt; } });
  }
  function belt(A, p, dt) { var B = A.belt; if (!B) return; var d = hyp(p.x, p.z); if (d < B.r0 || d > B.r1 + 0.1) return; var w = B.w * dt, x = p.x; p.x += p.z * w; p.z -= x * w; }
  function fly(p, x, z, d, h) { p.fly = { t: 0, d: d, h: h, x0: p.x, z0: p.z, x1: x, z1: z }; p.dash = 0; p.g = 0; p.a = Math.atan2(x - p.x, z - p.z); }
  function blast(st, owner, x, z, victim) { // explosion sucrée
    event(st, ['boum', r2(x), r2(z), victim || '']);
    players(st).forEach(function (q) {
      var o = st.pl[q], dx = o.x - x, dz = o.z - z, d = hyp(dx, dz); if (d > 2.7 || o.fly) return; if (q !== victim && o.inv > 0) return;
      if (d < 0.1) { dx = -Math.sin(o.a); dz = -Math.cos(o.a); d = 1; } scatter(st, q, Math.ceil(o.pile.length * (q === victim ? 0.55 : 0.3))); knock(o, dx / d, dz / d, 8, q === victim ? 0.9 : 0.5); o.inv = 1.1;
    });
  }
  function hitP(st, pid, by, dx, dz) { // tamponné
    var p = st.pl[pid], q = st.pl[by]; if (p.inv > 0 || p.fly) return;
    var n = scatter(st, pid, Math.max(2, Math.ceil(p.pile.length * 0.42))); knock(p, dx, dz, 8.5, 0.55); p.inv = 1.25; event(st, ['tampon', by, pid, n, r2(p.x), r2(p.z)]);
    // le voleur pris la main dans le sac
    var b = st.B[q.i]; if (hyp(p.x - st.A.bases[q.i].x, p.z - st.A.bases[q.i].z) < BASE_R + 1.2 && b.thief === pid && b.al > 0) event(st, ['stop', by, pid]);
  }
  function collide(st) {
    var ids = players(st);
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var a = st.pl[ids[i]], b = st.pl[ids[j]]; if (a.fly || b.fly) continue; var dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz); if (d > PR * 2 + (a.dash > 0 || b.dash > 0 ? 0.22 : 0) || d < 1e-6) continue;
      var nx = dx / d, nz = dz / d, ov = Math.max(0, PR * 2 - d) / 2; a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov;
      if (a.dash > 0 && b.dash > 0) { knock(a, -nx, -nz, 7, 0.4); knock(b, nx, nz, 7, 0.4); scatter(st, ids[i], 1); scatter(st, ids[j], 1); event(st, ['front', r2((a.x + b.x) / 2), r2((a.z + b.z) / 2)]); }
      else if (a.dash > 0) { a.dash = 0; a.vx *= 0.25; a.vz *= 0.25; hitP(st, ids[j], ids[i], nx, nz); }
      else if (b.dash > 0) { b.dash = 0; b.vx *= 0.25; b.vz *= 0.25; hitP(st, ids[i], ids[j], -nx, -nz); }
    }
  }
  /* ---------- ramassage, dépôt, vol : automatiques, avec jauge ---------- */
  function hands(st, pid, p, dt) {
    if (p.fly || p.stun > 0) { p.g = 0; p.gk = 0; return; }
    var A = st.A, i, b, k, dur;
    // 1. chez soi : déposer une par une (le bas de la pile en dernier)
    var hb = A.bases[p.i];
    if (p.pile.length && hyp(p.x - hb.x, p.z - hb.z) < BASE_R) {
      var s = p.pile[p.pile.length - 1]; dur = SWEETS[s.k].d; if (p.gk !== 1) { p.gk = 1; p.g = 0; p.bel = p.pile.length >= BEAU; if (p.bel) event(st, ['belle', pid, p.pile.length]); } p.g += dt;
      if (p.g >= dur) { p.g = 0; p.pile.pop(); weigh(p); var v = (s.v + (p.bel ? 1 : 0)) * (st.rush ? 2 : 1); st.B[p.i].sc += v; p.pose++; event(st, ['pose_', pid, s.k, v, p.pile.length]); }
      return;
    }
    // 2. chez un autre : voler, avec alarme
    for (i = 0; i < st.B.length; i++) {
      if (i === p.i || st.gone[st.B[i].pid]) continue; b = A.bases[i]; if (hyp(p.x - b.x, p.z - b.z) > BASE_R - 0.1) continue;
      var B = st.B[i];
      if (B.lock > 0) { if (B.zap) { var dx = p.x - b.x, dz = p.z - b.z, d = hyp(dx, dz) || 1; knock(p, dx / d, dz / d, 9, 0.7); event(st, ['zap', pid, i]); } p.g = 0; p.gk = 0; return; }
      if (B.sc <= 0 || p.pile.length >= MAXN) { p.g = 0; p.gk = 0; return; }
      if (p.gk !== 2) { p.gk = 2; p.g = 0; } p.g += dt;
      if (p.g > 0.3) { if (B.al <= 0) event(st, ['alarme', i, pid]); B.al = 2.6; B.thief = pid; }
      if (p.g >= 0.95) {
        p.g = 0; var top = Math.max.apply(null, st.B.map(function (q) { return q.sc; })), v2 = Math.min(B.sc, B.sc === top && B.sc > 12 ? 5 : 3); // le premier se fait voler davantage
        B.sc -= v2; p.pile.push({ k: 'butin', v: v2, t: 0 }); weigh(p); p.vol += v2; B.hits++; B.hitT = 7; event(st, ['vole', pid, i, v2]);
        if (B.hits >= 4) { B.hits = 0; B.lock = 8; B.zap = false; event(st, ['ferme', i]); }
      }
      return;
    }
    // 3. bonbon à portée : ramasser
    if (p.npk > 0 || p.pile.length >= MAXN) { p.g = 0; p.gk = 0; if (p.pile.length >= MAXN && p.npk <= 0) p.gk = 4; return; }
    var best = null, bd = 1e9; st.L.forEach(function (o) { if (o.y > 0.7 || o.lure === pid) return; var d = hyp(o.x - p.x, o.z - p.z), r = SWEETS[o.k].w > 4 ? 1.25 : 0.95; if (d < r && d < bd) { bd = d; best = o; } });
    if (!best) { p.g = 0; p.gk = 0; p.gid = 0; return; }
    if (p.gk !== 3 || p.gid !== best.id) { p.gk = 3; p.gid = best.id; p.g = 0; } p.g += dt; dur = SWEETS[best.k].p;
    if (p.g < dur) return;
    p.g = 0; st.L.splice(st.L.indexOf(best), 1);
    if (best.lure) { event(st, ['leurre', pid, best.lure]); blast(st, best.lure, p.x, p.z, pid); return; }
    p.pile.push({ k: best.k, v: best.v, t: 0 }); weigh(p); event(st, ['prend', pid, best.k, p.pile.length, r2(best.x), r2(best.z)]);
  }

  /* ---------- objets et pièges ---------- */
  function useItem(st, pid, p) {
    var k = p.it, dx = Math.sin(p.a), dz = Math.cos(p.a); p.it = '';
    if (k === 'aimant') p.mag = 5; else if (k === 'turbo') p.tur = 5;
    else if (k === 'cadenas') { var B = st.B[p.i]; B.lock = 14; B.zap = true; B.hits = 0; }
    else if (k === 'leurre') { var s = addSweet(st, st.rnd() < 0.5 ? 'geante' : 'coffre', p.x - dx * 0.9, p.z - dz * 0.9, { lure: pid }); s.v = 0; }
    else { // flaque ou boîte, posée derrière soi
      var t = { id: ++st.lid, k: k, o: pid, x: p.x - dx * 0.95, z: p.z - dz * 0.95, vx: 0, vz: 0, n: k === 'gum' ? 3 : 1, t: 32, arm: 0.5 }; solid(st.A, t, 0.3, 0); st.TR.push(t);
      var mine = st.TR.filter(function (q) { return q.o === pid; }); if (mine.length > 3) st.TR.splice(st.TR.indexOf(mine[0]), 1);
    }
    event(st, ['util', pid, k, r2(p.x), r2(p.z)]);
  }
  function stepTraps(st, dt) {
    st.TR = st.TR.filter(function (t) {
      t.t -= dt; t.arm -= dt; if (t.arm > 0) return t.t > 0;
      players(st).forEach(function (q) {
        var p = st.pl[q]; if (t.n <= 0 || q === t.o || p.fly || p.inv > 0 || p.gum > 0 || hyp(p.x - t.x, p.z - t.z) > (t.k === 'gum' ? 1.15 : 0.8)) return; t.n--;
        if (t.k === 'gum') { p.gum = 1.9; p.dash = 0; event(st, ['colle', q, t.o]); }
        else { scatter(st, q, Math.ceil(p.pile.length * 0.5)); var a = st.rnd() * 6.283, x = p.x + Math.sin(a) * 3.4, z = p.z + Math.cos(a) * 3.4, o = { x: x, z: z, vx: 0, vz: 0 }; solid(st.A, o, PR, 0); solid(st.A, o, PR, 0); fly(p, o.x, o.z, 0.9, 3); p.inv = 1.6; p.stun = 0; event(st, ['boing', q, t.o, r2(t.x), r2(t.z)]); }
      });
      return t.t > 0 && t.n > 0;
    });
    // paquets cadeaux : un bonus au hasard
    st.nextU -= dt; if (st.nextU <= 0) {
      st.nextU = 8 - Math.min(3.5, st.n * 0.5); if (st.U.length < 1 + Math.ceil(st.n / 2)) { var a2 = st.rnd() * 6.283, d = st.A.rp * (0.9 + st.rnd() * 0.45), u = { id: ++st.lid, x: Math.sin(a2) * d, z: Math.cos(a2) * d, vx: 0, vz: 0, k: ITEMS[Math.floor(st.rnd() * ITEMS.length)], t: 20 }; solid(st.A, u, 0.4, 0); st.U.push(u); }
    }
    st.U = st.U.filter(function (u) { u.t -= dt; var got = false; players(st).forEach(function (q) { var p = st.pl[q]; if (got || p.it || p.fly || hyp(p.x - u.x, p.z - u.z) > 0.95) return; got = true; p.it = u.k; event(st, ['cadeau', q, u.k, r2(u.x), r2(u.z)]); }); return !got && u.t > 0; });
  }

  /* ---------- sucreries au sol ---------- */
  function stepSweets(st, dt) {
    var A = st.A;
    st.L.forEach(function (s) {
      s.t += dt;
      if (s.y > 0 || s.vy) { s.vy -= G * dt; s.y += s.vy * dt; s.x += s.vx * dt; s.z += s.vz * dt; if (s.y <= 0) { s.y = 0; if (s.vy < -4) { s.vy *= -0.32; s.vx *= 0.5; s.vz *= 0.5; } else { s.vy = 0; } s.air = 0; } if (!s.air || s.y < 1.1) solid(A, s, 0.3, 0.4); return; }
      if (s.k === 'ourson' && !s.lure) { var b = null, bd = 3.4; players(st).forEach(function (q) { var p = st.pl[q], d = hyp(p.x - s.x, p.z - s.z); if (d < bd && !p.fly) { bd = d; b = p; } }); if (b) { s.vx += (s.x - b.x) / (bd || 1) * 34 * dt; s.vz += (s.z - b.z) / (bd || 1) * 34 * dt; } }
      var k = Math.exp(-5.5 * dt), v = hyp(s.vx, s.vz); if (v > 8) { s.vx *= 8 / v; s.vz *= 8 / v; } s.vx *= k; s.vz *= k; if (v > 0.02) { s.x += s.vx * dt; s.z += s.vz * dt; }
      var x0 = s.x; belt(A, s, dt); if (v > 0.02 || s.x !== x0) solid(A, s, 0.3, 0.3);
    });
    st.L = st.L.filter(function (s) { return s.t < (s.lure ? 40 : s.k === 'coffre' || s.k === 'geante' ? 60 : 34); });
    st.nextS -= dt; var want = 9 + st.n * 2.2; if (st.nextS <= 0) { st.nextS = (st.rush ? 0.62 : 1) * (st.L.length > want ? 1.7 : 1) * 1.55 / (0.75 + st.n * 0.42); spit(st); }
  }

  /* ---------- vigile ---------- */
  var dv = [0, 0];
  function stepGuards(st, dt) {
    var A = st.A, sp;
    st.V.forEach(function (g, gi) {
      g.t += dt; var gx = 0, gz = 0;
      if (g.m === 'ko' || g.m === 'miam') { if (g.t > (g.m === 'ko' ? 3.2 : 2.6)) { g.m = 'ronde'; g.t = 0; } g.vx = g.vz = 0; return; }
      // tamponné de plein fouet : sonné
      players(st).forEach(function (q) { var p = st.pl[q]; if (g.m !== 'ko' && p.dash > 0 && !p.fly && hyp(p.x - g.x, p.z - g.z) < 1.15 && g.m !== 'poursuite') { g.m = 'ko'; g.t = 0; p.dash = 0; var d = hyp(p.x - g.x, p.z - g.z) || 1; p.vx = (p.x - g.x) / d * 5; p.vz = (p.z - g.z) / d * 5; event(st, ['robot', q, gi]); } });
      if (g.m === 'ko') return;
      var best = null, bd = 1e9;
      players(st).forEach(function (q) { var p = st.pl[q], d = hyp(p.x - g.x, p.z - g.z); if (p.pile.length < 3 || p.fly || p.inv > 0 || nearBase(st, p) || d > 5.6) return; if (g.m !== 'poursuite' && d > 1.4 && Math.abs(P3().wrapA(Math.atan2(p.x - g.x, p.z - g.z) - g.a)) > 0.52) return; if (g.m === 'poursuite' && q !== g.tg) return; if (d < bd && sees(A, g.x, g.z, p.x, p.z)) { bd = d; best = q; } });
      if (g.m === 'ronde') { if (best) { g.m = 'alerte'; g.t = 0; g.tg = best; event(st, ['repere', best, gi]); } }
      else if (g.m === 'alerte') { var tp = st.pl[g.tg]; if (!tp) { g.m = 'ronde'; g.t = 0; return; } g.a = Math.atan2(tp.x - g.x, tp.z - g.z); if (g.t > 0.65) { g.m = 'poursuite'; g.t = 0; g.lost = 0; } g.vx = g.vz = 0; return; }
      if (g.m === 'poursuite') {
        var p = st.pl[g.tg]; if (best) g.lost = 0; else g.lost += dt;
        if (!p || g.lost > 1 || g.t > 5.5 || p.pile.length < 1 || nearBase(st, p)) { g.m = 'ronde'; g.t = 0; event(st, ['seme', g.tg]); }
        else if (hyp(p.x - g.x, p.z - g.z) < 1.0 && !p.fly) { var d2 = hyp(p.x - g.x, p.z - g.z) || 1; event(st, ['arrete', g.tg, gi]); scatter(st, g.tg, Math.ceil(p.pile.length * 0.6)); knock(p, (p.x - g.x) / d2, (p.z - g.z) / d2, 7, 1); p.inv = 2; g.m = 'miam'; g.t = 0; return; }
        else { gx = p.x; gz = p.z; }
      }
      sp = g.m === 'poursuite' ? (st.rush ? 5.7 : 5.1) : 2.5;
      if (g.m === 'ronde') { var a = Math.atan2(g.x, g.z) + g.dir * 0.45; gx = Math.sin(a) * A.rp; gz = Math.cos(a) * A.rp; }
      walk(A, g.x, g.z, gx, gz, dv); var w = Math.min(1, dt * 7); g.vx += (dv[0] * sp - g.vx) * w; g.vz += (dv[1] * sp - g.vz) * w; g.x += g.vx * dt; g.z += g.vz * dt; solid(A, g, 0.5, 0);
      g.a += P3().wrapA(Math.atan2(g.vx, g.vz) - g.a) * Math.min(1, dt * 6);
    });
  }
  function nearBase(st, p) { var b = st.A.bases[p.i]; return hyp(p.x - b.x, p.z - b.z) < BASE_R + 0.5; }

  /* ---------- événements ---------- */
  function startEvent(st, k) {
    var A = st.A; st.E = { k: k, t: -3, id: ++st.lid };
    if (k === 'coffre') { var a = st.rnd() * 6.283, o = { x: Math.sin(a) * A.rp, z: Math.cos(a) * A.rp, vx: 0, vz: 0 }; solid(A, o, 0.9, 0); st.E.x = o.x; st.E.z = o.z; st.E.hp = st.E.max = 5 + st.n; st.E.cd = {}; st.E.end = 24; }
    else if (k === 'train') { st.E.a0 = st.rnd() * 6.283; st.E.dir = st.rnd() < 0.5 ? 1 : -1; st.E.end = 11; st.E.nx = 0; st.E.hit = {}; } else { st.E.end = 7; st.E.nx = 0; }
    event(st, ['event', k]);
  }
  function trainPos(A, E, j) { // j = wagon (0 = locomotive)
    var a = E.a0 + E.dir * (E.t * 7.2 - j * 1.75) / A.rp; return [Math.sin(a) * A.rp, Math.cos(a) * A.rp, a];
  }
  function stepEvent(st, dt) {
    var E = st.E, A = st.A;
    if (!E) { st.nextE -= dt; if (st.nextE <= 0 && !st.rush) { if (!st.evq.length) { st.evq = ['pluie', 'coffre', 'train']; for (var i = 2; i > 0; i--) { var j = Math.floor(st.rnd() * (i + 1)), t = st.evq[i]; st.evq[i] = st.evq[j]; st.evq[j] = t; } } startEvent(st, st.evq.pop()); } return; }
    var was = E.t; E.t += dt; if (E.t < 0) return; if (was < 0 && E.k === 'coffre') { event(st, ['pose_c', r2(E.x), r2(E.z)]); players(st).forEach(function (q) { var p = st.pl[q], dx = p.x - E.x, dz = p.z - E.z, d = hyp(dx, dz) || 1; if (d < 1.6 && !p.fly) knock(p, dx / d, dz / d, 7, 0.4); }); }
    if (E.k === 'pluie') { E.nx -= dt; if (E.nx <= 0) { E.nx = 1 / (2 + st.n * 0.55); var a = st.rnd() * 6.283, d = A.m + 1 + Math.sqrt(st.rnd()) * (A.R * 0.66 - A.m - 1); addSweet(st, pickKind(st), Math.sin(a) * d, Math.cos(a) * d, { y: 9, air: 1 }); } }
    else if (E.k === 'train') {
      E.nx -= dt; if (E.nx <= 0) { E.nx = 0.62 - Math.min(0.28, st.n * 0.035); var w = trainPos(A, E, 3), s = E.dir, sd = st.rnd() < 0.5 ? 1 : -1; addSweet(st, pickKind(st), w[0], w[1], { y: 1.4, vy: 3, vx: Math.sin(w[2]) * sd * 2.4, vz: Math.cos(w[2]) * sd * 2.4 }); void s; }
      players(st).forEach(function (q) { var p = st.pl[q]; if (E.hit[q] > E.t || p.fly) return; for (var j = 0; j < 4; j++) { var w = trainPos(A, E, j), dx = p.x - w[0], dz = p.z - w[1], d = hyp(dx, dz); if (d < 1.15) { E.hit[q] = E.t + 1.4; scatter(st, q, Math.ceil(p.pile.length * 0.35)); var o = p.x * Math.sin(w[2]) + p.z * Math.cos(w[2]) > A.rp ? 1 : -1; knock(p, Math.sin(w[2]) * o, Math.cos(w[2]) * o, 9, 0.6); p.inv = 1; event(st, ['tchou', q]); break; } } });
    } else {
      players(st).forEach(function (q) {
        var p = st.pl[q]; if (p.fly) return; var dx = p.x - E.x, dz = p.z - E.z, d = hyp(dx, dz) || 1; if (d < 0.95 + PR) { p.x = E.x + dx / d * (0.95 + PR); p.z = E.z + dz / d * (0.95 + PR); }
        if (d > 1.85) return; if ((E.cd[q] || 0) > E.t) return; var dm = p.dash > 0 ? 3 : 1; E.cd[q] = E.t + (dm === 3 ? 0.35 : 0.6); E.hp -= dm; if (dm === 3) { p.dash = 0; p.vx = dx / d * 4; p.vz = dz / d * 4; }
        event(st, ['cogne', q, r2(E.x), r2(E.z), dm]); if (E.hp > 0 && (dm === 3 || st.rnd() < 0.5)) burstChest(st, E, 1);
      });
      if (E.hp <= 0) { burstChest(st, E, 5 + Math.floor(st.n / 2)); var s2 = burstChest(st, E, 1, 'coffre'); void s2; event(st, ['ouvert', r2(E.x), r2(E.z)]); E.t = 1e6; }
    }
    if (E.t >= E.end) { st.E = null; st.nextE = 17; }
  }
  function burstChest(st, E, n, k) { for (var i = 0; i < n; i++) { var a = st.rnd() * 6.283; addSweet(st, k || pickKind(st), E.x + Math.sin(a) * 1.1, E.z + Math.cos(a) * 1.1, { y: 1.3, vy: 4.5 + st.rnd() * 2, vx: Math.sin(a) * (2.5 + st.rnd() * 2), vz: Math.cos(a) * (2.5 + st.rnd() * 2), air: 1 }); } }

  /* ---------- déroulement ---------- */
  function finalRanks(st) { var L = live(st), rk = {}; function sc(p) { return st.B[baseOf(st, p)].sc; } L.forEach(function (p) { rk[p] = L.filter(function (q) { return sc(q) > sc(p); }).length; }); st.ids.forEach(function (p) { if (st.gone[p]) rk[p] = L.length; }); return rk; }
  function finish(st) { st.ph = 'end'; st.t = 0; st.done = true; event(st, ['fin']); return { ranks: finalRanks(st) }; }
  function hostTick(st, dt) {
    st.T += dt; st.t += dt;
    if (st.ph === 'end') return null;
    if (live(st).length < 2) return finish(st);
    if (st.ph === 'ann') { if (st.t >= ANN_S) { st.ph = 'cd'; st.t = 0; } return null; }
    if (st.ph === 'cd') { if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; st.acc = 0; } return null; }
    st.acc += dt;
    while (st.acc >= STEP) {
      st.acc -= STEP; if (!st.rush && st.t >= RUN_S - RUSH) { st.rush = true; event(st, ['rush']); }
      var ids = players(st), i; for (i = 0; i < ids.length; i++) stepP(st, ids[i], st.pl[ids[i]], STEP);
      collide(st); for (i = 0; i < ids.length; i++) hands(st, ids[i], st.pl[ids[i]], STEP);
      stepTraps(st, STEP); stepSweets(st, STEP); stepGuards(st, STEP); stepEvent(st, STEP);
      st.B.forEach(function (b) { b.al = Math.max(0, b.al - STEP); if (b.al <= 0) b.thief = ''; b.lock = Math.max(0, b.lock - STEP); b.hitT = Math.max(0, b.hitT - STEP); if (b.hitT <= 0) b.hits = 0; });
    }
    return st.t >= RUN_S ? finish(st) : null;
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || typeof m !== 'object' || st.ph === 'end') return;
    if (m.t === 'mv') { var v = P3().readMove(m); p.ix = v.x; p.iz = v.z; }
    else if (m.t === 'bt' && m.d === 1 && st.ph === 'run') { if (m.id === 'fonce') p.want = true; else if (m.id === 'objet') p.use = true; }
  }
  function hostLeave(st, pid) { // sa pile reste au sol, sa base ferme
    var p = st.pl[pid]; if (!p) return; if (st.ph === 'run') { p.pile.forEach(function (s) { if (s.k === 'gomme') s.k = 'bonbon'; }); scatter(st, pid, 99); } st.gone[pid] = true; delete st.pl[pid]; st.TR = st.TR.filter(function (t) { return t.o !== pid; });
  }
  function hostConn(st, pid, on) { var p = st.pl[pid]; if (p && !on) { p.ix = p.iz = 0; p.want = p.use = false; } }

  function snapshot(st, pid) {
    if (st._k !== st.T + st.ph) {
      st._k = st.T + st.ph; var P = [];
      players(st).forEach(function (q) {
        var p = st.pl[q], hot = 0; p.pile.forEach(function (s) { if (s.k === 'piquant') hot = Math.max(hot, s.t / PRICK_S); });
        var f = (p.dash > 0 ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.fly ? 4 : 0) | (p.inv > 0 ? 8 : 0) | (p.gum > 0 ? 16 : 0) | (p.mag > 0 ? 32 : 0) | (p.tur > 0 ? 64 : 0) | (st.A.river && !p.fly && inRiver(st.A, p.x, p.z) ? 128 : 0);
        var dur = p.gk === 1 && p.pile.length ? SWEETS[p.pile[p.pile.length - 1].k].d : p.gk === 2 ? 0.95 : p.gk === 3 ? 0.9 : 1;
        P.push([q, r2(p.x), r2(p.z), r2(p.y), r2(p.a), f, p.pile.map(function (s) { return SWEETS[s.k].c; }).join(''), p.it ? ITEMS.indexOf(p.it) + 1 : 0, r2(p.cd / DASH_CD), p.gk, r1(p.g / dur), r1(hot), p.pile.reduce(function (a, s) { return a + s.v; }, 0), r1(p.vx), r1(p.vz)]);
      });
      var s = st._s = { T: r2(st.T), ph: st.ph, ar: st.ar, n: st.n, cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0, left: st.ph === 'run' ? Math.max(0, Math.ceil(RUN_S - st.t)) : null, rush: st.rush ? 1 : 0, P: P,
        B: st.B.map(function (b) { return [st.gone[b.pid] ? '' : b.pid, b.sc, b.lock > 0 ? (b.zap ? 2 : 1) : 0, b.al > 0 ? b.thief || 1 : 0]; }),
        V: st.V.map(function (g) { return [r2(g.x), r2(g.z), r2(g.a), { ronde: 0, alerte: 1, poursuite: 2, ko: 3, miam: 4 }[g.m], g.m === 'ronde' ? '' : g.tg]; }),
        U: st.U.map(function (u) { return [u.id, r1(u.x), r1(u.z)]; }), TR: st.TR.map(function (t) { return [t.id, t.k === 'gum' ? 0 : 1, r1(t.x), r1(t.z), t.o]; }), ev: st.ev };
      if (st.E) { var E = st.E; s.E = [E.k, r2(E.t), E.id]; if (E.k === 'coffre') s.E.push(r2(E.x), r2(E.z), r2(Math.max(0, E.hp / E.max))); if (E.k === 'train') s.E.push(r2(E.a0), E.dir); }
      if (st.ph === 'end') s.fin = live(st).sort(function (a, b) { return st.B[baseOf(st, b)].sc - st.B[baseOf(st, a)].sc; }).map(function (q) { var p = st.pl[q]; return [q, st.B[p.i].sc, p.vol, p.perdu]; });
      st._base = st.L.map(function (o) { return [o.id, SWEETS[o.k].c, r1(o.x), r1(o.z), r1(o.y), o.lure || '']; });
    }
    // les faux bonbons (et leur pose) ne sont signalés qu'à leur propriétaire
    var out = {}; for (var k in st._s) out[k] = st._s[k];
    out.ev = st.ev.filter(function (e) { return e[1] !== 'util' || e[3] !== 'leurre' || e[2] === pid; });
    out.L = st._base.map(function (o) { var e = o[4] ? o.slice(0, 5) : o.slice(0, 4); if (o[5] && o[5] === pid) { e[4] = o[4]; e[5] = 1; } return e; });
    return out;
  }

  /* ============================== robots ============================== */
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function mv(x, z) { var l = hyp(x, z); if (l < 1e-3) return { t: 'mv', x: 0, z: 0 }; return { t: 'mv', x: r2(x / Math.max(1, l)), z: r2(z / Math.max(1, l)) }; }
  function bot(sn, pid, lv) {
    if (sn.ph !== 'run') return null; var rnd = Math.random; if (rnd() < LV(lv, 0.6, 0.35, 0.05)) return null;
    var me = null, foes = [], A = arena(sn.ar, sn.n), i, my = -1, B = sn.B; sn.P.forEach(function (e) { if (e[0] === pid) me = e; else foes.push(e); }); if (!me || (me[5] & 6)) return null;
    for (i = 0; i < B.length; i++) if (B[i][0] === pid) my = i;
    var x = me[1], z = me[2], pile = me[6].length, val = me[12], home = A.bases[my], dir = [0, 0], left = sn.left, dH = walk(A, x, z, home.x, home.z, dir), hx = dir[0], hz = dir[1], canDash = me[8] <= 0 && !(me[5] & 16);
    if (lv === 'facile' && (sn.T + my * 1.7) % 5 < 1.5 && !me[11]) return mv(0, 0); // le débutant rêvasse
    var atHome = hyp(x - home.x, z - home.z) < BASE_R - 0.35;
    // tamponner une belle pile, ou le voleur chez soi
    if (canDash) for (i = 0; i < foes.length; i++) {
      var o = foes[i]; if (o[5] & 12) continue; var ox = o[1] + o[13] * 0.12 - x, oz = o[2] + o[14] * 0.12 - z, d = hyp(ox, oz), n = o[6].length, thief = B[my][3] === o[0]; if (d > 3 || (n < LV(lv, 5, 4, 4) && !thief)) continue;
      if (rnd() < LV(lv, 0.05, 0.16, 0.55) * (pile > 7 ? 0.4 : 1) && sees(A, x, z, x + ox, z + oz)) { var ang = Math.abs(P3().wrapA(Math.atan2(ox, oz) - me[4])); if (ang < 0.45) return { t: 'bt', id: 'fonce', d: 1 }; if (d < 2.6 && lv !== 'facile') return mv(ox, oz); }
    }
    // vigile
    var flee = null; sn.V.forEach(function (g) { var d = hyp(g[0] - x, g[1] - z); if (pile >= 3 && (g[3] === 2 && g[4] === pid ? d < 7 : g[3] < 3 && d < LV(lv, 0, 2.6, 6) && Math.abs(P3().wrapA(Math.atan2(x - g[0], z - g[1]) - g[2])) < 0.8)) flee = g; });
    // objets
    if (me[7] && rnd() < LV(lv, 0.03, 0.08, 0.2)) {
      var it = ITEMS[me[7] - 1], close = foes.some(function (o) { return hyp(o[1] - x, o[2] - z) < 4; }), use = it === 'aimant' ? sn.L.filter(function (s) { return hyp(s[2] - x, s[3] - z) < 5; }).length >= 3 : it === 'turbo' ? pile >= 5 || !!flee : it === 'cadenas' ? B[my][1] > 15 || !!B[my][3] : it === 'leurre' ? !atHome && close : close || hyp(x - home.x, z - home.z) < 4;
      if (use || lv === 'facile') return { t: 'bt', id: 'objet', d: 1 };
    }
    if (pile && atHome) return Math.random() < 0.3 ? mv(home.x - x, home.z - z) : mv(0, 0);
    var spd = SPD / (1 + 0.068 * pile * 1.2), limit = LV(lv, 4, 7, 7), goHome = pile >= limit || val >= LV(lv, 14, 19, 20) || (pile && left < dH / spd + LV(lv, 1, 3, 4)) || me[11] > LV(lv, 0.8, 0.5, 0.4) || (pile >= 3 && dH < 3.5) || (!!flee && pile >= 3);
    if (goHome) {
      if (flee) { var fx = x - flee[0], fz = z - flee[1], fl = hyp(fx, fz) || 1; if (fl < 2.2 && canDash && flee[3] === 2 && rnd() < LV(lv, 0.05, 0.2, 0.6)) return { t: 'bt', id: 'fonce', d: 1 }; return mv(hx + fx / fl * 0.7, hz + fz / fl * 0.7); }
      if (canDash && dH > 4 && lv === 'fort' && rnd() < 0.12 && pile < 9) return { t: 'bt', id: 'fonce', d: 1 };
      return mv(hx, hz);
    }
    // alarme chez moi : défendre si je ne suis pas trop loin
    if (B[my][3] && dH < LV(lv, 4, 8, 12) && B[my][1] > 3) { for (i = 0; i < foes.length; i++) if (foes[i][0] === B[my][3]) { walk(A, x, z, foes[i][1], foes[i][2], dir); return mv(dir[0], dir[1]); } }
    // choisir un but : valeur ÷ temps (aller, plus une part du retour)
    var best = null, bs = 0, noise = LV(lv, 1.1, 0.6, 0.08);
    function goal(gx, gz, v, extra) { var d = hyp(gx - x, gz - z); if (d > 12) d *= 1.1; var back = hyp(gx - home.x, gz - home.z), s = v / (d + 1.2 + (extra || 0) + back * 0.12) * (1 + (rnd() - 0.5) * noise); if (s > bs) { bs = s; best = [gx, gz]; } }
    sn.L.forEach(function (s) {
      if (s[5] || (s[4] || 0) > 3) return; var S = SWEETS[BYC[s[1]]], v = S.v; if (s[1] === 'G' && (lv === 'facile' || pile > 2)) v = 4; if (s[1] === 'G' || s[1] === 'K') v *= 0.8; if (s[1] === 'p') v = hyp(s[2] - home.x, s[3] - home.z) < 9 ? 5 : 0.5; if (s[1] === 'o') v = LV(lv, 2, 2.6, 3);
      if (lv !== 'facile') sn.L.forEach(function (q) { if (q !== s && Math.abs(q[2] - s[2]) + Math.abs(q[3] - s[3]) < 2.6) v += 0.45; }); // grappes
      if (foes.some(function (o) { return hyp(o[1] - s[2], o[2] - s[3]) < 1.1; })) v *= 0.5; goal(s[2], s[3], v);
    });
    if (!me[7]) sn.U.forEach(function (u) { goal(u[1], u[2], LV(lv, 2, 2.5, 3)); });
    if (sn.E && sn.E[0] === 'coffre' && sn.E[1] > -1) goal(sn.E[3], sn.E[4], LV(lv, 4, 8, 10), 1);
    if (pile < limit - 1) for (i = 0; i < B.length; i++) { // braquage : base riche, propriétaire absent
      if (i === my || !B[i][0] || B[i][2] || B[i][1] < 8) continue; var ow = null; foes.forEach(function (o) { if (o[0] === B[i][0]) ow = o; }); var b = A.bases[i], od = ow ? hyp(ow[1] - b.x, ow[2] - b.z) : 9; goal(b.x, b.z, (od > 5 ? LV(lv, 3, 5.5, 5.5) : 0.8) * (B[i][1] > 25 ? 1.25 : 1) * (left < 45 ? 1.3 : 1), 2.2);
    }
    if (!best) best = [Math.sin(home.a + sn.T * 0.2) * A.rp, Math.cos(home.a + sn.T * 0.2) * A.rp];
    for (i = 0; i < B.length; i++) if (i !== my && hyp(x - A.bases[i].x, z - A.bases[i].z) < BASE_R - 0.5 && best[0] === A.bases[i].x) return mv(0, 0); // on reste pour voler
    walk(A, x, z, best[0], best[1], dir); var tx = dir[0], tz = dir[1];
    if (lv !== 'facile') sn.TR.forEach(function (t) { if (t[4] === pid) return; var dx = x - t[2], dz = z - t[3], d = hyp(dx, dz); if (d < 2 && d > 0.1) { tx += dx / d * 0.9; tz += dz / d * 0.9; } });
    return mv(tx, tz);
  }

  global.BonbonsCore = {
    SWEETS: SWEETS, KINDS: KINDS, BYC: BYC, ITEMS: ITEMS, ITEM_N: ITEM_N, ARENES: ARENES, ARENE_IDS: ARENE_IDS, BASE_R: BASE_R, PR: PR, RUN_S: RUN_S, RUSH: RUSH, MAXN: MAXN, BEAU: BEAU, PRICK_S: PRICK_S,
    arena: arena, solid: solid, inRiver: inRiver, sees: sees, walk: walk, field: field, trainPos: trainPos, startEvent: startEvent, addSweet: addSweet, scatter: scatter, weigh: weigh, speed: speed, finalRanks: finalRanks,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot
  };
})(typeof window !== 'undefined' ? window : globalThis);
