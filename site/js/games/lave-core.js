/* La Lave Monte (id: lave) — règles pures, sans DOM.
 * Une montagne de blocs, la lave qui la noie étage par étage, et des blocs qui tremblent puis s'effondrent. Grimper, pousser les autres.
 * 1 point par seconde en vie, +5 pour celui qui fait tomber quelqu'un, +2 par cristal, +5 aux survivants de la manche.
 * Toucher la lave fait rebondir une fois, brûlé ; la deuxième fois, on devient fantôme.
 * Le fantôme vole, fait « Bouh ! » (repousse les grimpeurs) et revient à la vie avec 3 âmes, ou aussitôt s'il fait tomber quelqu'un.
 */
(function (global) {
  'use strict';
  var STEP = 1 / 60, PI = Math.PI, NI = 15, NJ = 13, CASE = 1.35, PAS = 1.1; // grille de blocs, largeur d'un bloc, hauteur d'un étage
  var SPD = 5, RAY = 0.34, MARCHE = 0.38, G = 21, SAUT = 7.9, REBOND = 11.5, BRULE_S = 6;
  var POUSSE_V = 9.5, POUSSE_S = 0.22, POUSSE_CD = 1.5, POUSSE_R = 1, CHOC = 7.5, VOL_V = 6.4, BOUH_R = 2.2, BOUH_CD = 3.2, BOUH_V = 6.5, AMES = 3, PROT_S = 1.8, CREDIT_S = 4;
  var PRES_S = 4.5, RUN_S = 64, INTER_S = 4.5, DEB = 9, FINM = 46, MONTE_S = 2.2, TREMBLE_S = 1.5, PTS_CHUTE = 5, PTS_FIN = 5, PTS_CRI = 2;
  var CARTES = {
    pyramide: { n: 'La pyramide', d: 'Grimpe, étage après étage', effondre: 1 },
    aiguilles: { n: 'Les aiguilles', d: 'Saute de pilier en pilier', effondre: 2.2 },
    colimacon: { n: 'Le colimaçon', d: 'Un seul chemin… et des ressorts', effondre: 1.5 },
    pics: { n: 'Les deux pics', d: 'Choisis ton sommet', effondre: 1 }
  };

  function r2(x) { return Math.round(x * 100) / 100; }
  function wrap(a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function melange(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function alea(s) { var a = (s >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // étage d'un bloc (-9 = pas de bloc) ; i de -7 à 7, j de -6 à 6 ; a : demi-largeur du sommet en plus
  var FORME = {
    pyramide: function (i, j, a, R) { var d = Math.max(Math.abs(i) - a, Math.abs(j)), h = Math.min(5, 6 - d); if (Math.abs(i) + Math.abs(j) > 11) return -9; return h < 4 && h > 0 && R() < 0.14 ? h + 1 : h; },
    aiguilles: function (i, j, a, R) { var u = i + 7, v = j + 6; if (u % 3 === 2 || v % 3 === 2) return -9; var p = Math.floor(u / 3), q = Math.floor(v / 3); if ((q === 4) && p % 2) return -9; var d = Math.abs(p - 1.5) - 0.5 + Math.abs(q - 2); return Math.max(0, 4 - d); },
    colimacon: function (i, j, a) { // rampe en spirale : deux étages par tour ; chaque tour commence contre la fin du précédent
      var d = Math.max(Math.abs(i) - a, Math.abs(j)); if (d <= 1) return 6;
      var g = d >= 5 ? 0 : d >= 3 ? 1 : 2, A = d + a, B = d, x = g === 2 ? -A : -2 * g, q = A - x; // avancée le long de l'anneau : sud, est, nord, ouest
      q = j === B && i >= x ? i - x : i === A ? q + B - j : j === -B ? q + 2 * B + A - i : i === -A ? q + 2 * B + 2 * A + j + B : q + 4 * B + 3 * A + i;
      return g * 2 + Math.round(q / (4 * A + 4 * B) * 8) / 4;
    },
    pics: function (i, j, a, R) { var d = Math.min(Math.max(Math.abs(i - 4), Math.abs(j)), Math.max(Math.abs(i + 4), Math.abs(j))), h = Math.min(5, 6 - d); if (Math.abs(i) <= 1 && Math.abs(j) <= 1) h = 4; return h < 4 && h > 0 && R() < 0.14 ? h + 1 : h; }
  };
  var cache = {};
  function terrain(id, n, seed) { // identique chez l'hôte et sur les téléphones
    var c = id + '|' + n + '|' + seed; if (cache[c]) return cache[c];
    var k = r2(0.92 + n * 0.025), t;
    for (var e = 0; e < 40; e++) {
      var R = alea(seed + e * 7919); t = { id: id, k: k, C: CASE * k, X: NI * CASE * k / 2, Z: NJ * CASE * k / 2, h: [], r: [], min: 99, max: -9 };
      for (var j = 0; j < NJ; j++) for (var i = 0; i < NI; i++) { var h = FORME[id](i - 7, j - 6, n > 4 ? 2 : 1, R); t.h.push(h); if (h > -9) { t.min = Math.min(t.min, h); t.max = Math.max(t.max, h); } }
      if (id === 'colimacon') t.r = [[-6, 0], [6, -3], [0, 5], [-4, -3], [4, 3]].map(function (q) { return (q[1] + 6) * NI + q[0] + 7; });
      var top = t.h.indexOf(t.max), D = distances(t, top, t.h, -9), bad = t.h.some(function (h, c2) { return h > -9 && D[c2] === undefined; }); if (!bad) break;
    }
    t.et = Math.ceil(t.max - t.min - 0.01); if (Object.keys(cache).length > 24) cache = {}; return cache[c] = t;
  }
  function cx(t, c) { return ((c % NI) - (NI - 1) / 2) * t.C; }
  function cz(t, c) { return (Math.floor(c / NI) - (NJ - 1) / 2) * t.C; }
  function bloc(t, x, z) { var i = Math.floor(x / t.C + NI / 2), j = Math.floor(z / t.C + NJ / 2); return i < 0 || j < 0 || i >= NI || j >= NJ ? -1 : j * NI + i; }
  // nombre de blocs jusqu'à « but », en remontant : de c vers k possible si k n'est pas plus haut d'un étage que c (saut), trou d'un bloc franchissable
  function distances(t, but, H, bas) {
    var D = [], f = [but], i = 0; D[but] = 0;
    while (i < f.length) {
      var c = f[i++], x = c % NI, z = (c - x) / NI;
      for (var q = 0; q < 8; q++) { var dx = [1, -1, 0, 0, 2, -2, 0, 0][q], dz = [0, 0, 1, -1, 0, 0, 2, -2][q], u = x + dx, v = z + dz, k = v * NI + u; if (u < 0 || v < 0 || u >= NI || v >= NJ || D[k] !== undefined || H[k] <= bas) continue;
        if (q > 3) { var m = (z + dz / 2) * NI + x + dx / 2; if (H[m] > Math.min(H[c], H[k]) - 0.5 && H[m] > bas) continue; } // le saut long ne sert qu'au-dessus d'un trou
        var res = t.r.indexOf(k) >= 0 ? 2.2 : 1.05; if (H[c] - H[k] > res) continue; D[k] = D[c] + (q > 3 ? 2 : 1); f.push(k); }
    }
    return D;
  }

  /* ------------------------------ mise en place ------------------------------ */
  function hostInit(players, opts) {
    opts = opts || {};
    var ids = players.map(function (p) { return p.pid; }), st = { ids: ids, n: ids.length, T: 0, acc: 0, rd: 0, N: +opts.manches || 2, ph: 'pres', t: 0, pl: {}, ev: [], en: 0, oid: 0, done: false,
      cartes: opts.tour && CARTES[opts.tour] ? [opts.tour] : melange(Object.keys(CARTES)) };
    ids.forEach(function (p) { st.pl[p] = { pid: p, score: 0, pousses: 0, morts: 0, vivant: 0, ix: 0, iz: 0 }; });
    manche(st);
    return st;
  }
  function manche(st) {
    st.rd++; st.ph = 'pres'; st.t = 0; st.map = st.cartes[(st.rd - 1) % st.cartes.length]; st.seed = 1 + Math.floor(Math.random() * 99999); st.M = terrain(st.map, st.n, st.seed);
    st.H = st.M.h.slice(); st.F = []; st.Q = []; st.cri = []; st.ame = []; st.nq = 7; st.nc = 3; st.na = 0; st.et = -1; st.D = null; st.lv = laveY(st);
    // départs : blocs du bas, le plus loin possible les uns des autres
    var C = []; st.H.forEach(function (h, c) { if (h > -9 && h <= st.M.min + 1.3 && (st.map !== 'colimacon' || h > 0.4) && st.M.r.indexOf(c) < 0) C.push(c); });
    var pris = [C[Math.floor(Math.random() * C.length)]]; while (pris.length < st.n) { var b = C[0], bd = -1; C.forEach(function (c) { var d = Math.min.apply(null, pris.map(function (p) { return hyp(cx(st.M, p) - cx(st.M, c), cz(st.M, p) - cz(st.M, c)); })); if (d > bd) { bd = d; b = c; } }); pris.push(b); }
    melange(pris); st.ids.forEach(function (p, i) { var b2 = st.pl[p]; poser(st, b2, pris[i]); b2.pr = 0; b2.ix = b2.iz = 0; });
  }
  function poser(st, b, c) { b.x = cx(st.M, c); b.z = cz(st.M, c); b.y = st.H[c] * PAS; b.a = Math.atan2(-b.x, -b.z); b.vx = b.vz = b.vy = 0; b.vie = 1; b.air = 0; b.po = b.cd = b.so = b.br = b.cr = 0; b.pr = PROT_S; b.par = ''; b.am = 0; b.tp = 0; b.js = 0; b.sm = 0; }
  function ev(st, k, x, z, a, c, y) { st.ev.push([++st.en, k, r2(x), r2(z), a || '', c == null ? '' : c, r2(y || 0)]); if (st.ev.length > 14) st.ev.shift(); }
  function noye(st, c) { return st.H[c] * PAS < st.lv + 0.05; }
  function sec(st) { var L = []; for (var c = 0; c < st.H.length; c++) if (st.H[c] > -9 && !noye(st, c) && !(st.et < st.M.et - 1 && st.H[c] <= st.M.min + st.et + 1 && prochaine(st) < 3)) L.push(c); return L; }
  // montée par étages : la lave noie l'étage k à l'instant quand(k), en MONTE_S secondes
  function quand(st, k) { return DEB + (FINM - DEB) * k / Math.max(1, st.M.et - 1); }
  function prochaine(st) { return st.et + 1 < st.M.et ? quand(st, st.et + 1) - st.t : 99; }
  function laveY(st) {
    var y = st.M.min * PAS - 1.3; if (st.ph !== 'run') return y;
    for (var k = 0; k < st.M.et; k++) { var u = borne((st.t - quand(st, k)) / MONTE_S, 0, 1); if (u <= 0) break; var av = k ? (st.M.min + k - 1) * PAS + 0.2 : y, ap = (st.M.min + k) * PAS + 0.2; y = av + (ap - av) * u; }
    return y;
  }

  /* ------------------------------ grimpeurs ------------------------------ */
  function hauteur(st, x, z) { var c = bloc(st.M, x, z); return c < 0 || st.H[c] <= -9 ? -99 : st.H[c] * PAS; }
  function meurt(st, b) {
    b.vie = 0; b.morts++; b.am = 0; b.cd = 1; b.so = 0; b.br = 0; b.y = Math.max(b.y, st.lv) + 1; b.vx = b.vz = 0; b.po = 0;
    var a = st.pl[b.par]; ev(st, 'mort', b.x, b.z, b.pid, b.cr > 0 && a ? b.par : '', st.lv);
    if (a && a !== b && b.cr > 0) { a.score += PTS_CHUTE; a.pousses++; ev(st, 'plus', a.x, a.z, a.pid, PTS_CHUTE, a.y); if (!a.vie) revivre(st, a); }
    b.par = ''; b.cr = 0;
  }
  function revivre(st, b) { // sur un bloc sec, dégagé et plutôt haut
    var best = null, bs = -99; sec(st).forEach(function (c) { if (st.Q.some(function (q) { return q.c === c; }) || st.M.r.indexOf(c) >= 0) return; var x = cx(st.M, c), z = cz(st.M, c), d = 5; st.ids.forEach(function (p) { var o = st.pl[p]; if (o.vie && o !== b) d = Math.min(d, hyp(o.x - x, o.z - z)); }); var s = d + Math.min(3, st.H[c] - st.lv / PAS) + Math.random(); if (s > bs) { bs = s; best = c; } });
    if (best === null) return; poser(st, b, best); ev(st, 'vie', b.x, b.z, b.pid, '', b.y);
  }
  function chasser(st, o, b, v) { // o est repoussé par b
    var d = hyp(o.x - b.x, o.z - b.z) || 0.01, dx = (o.x - b.x) / d, dz = (o.z - b.z) / d; if (d < 0.05) { dx = Math.sin(b.a); dz = Math.cos(b.a); }
    o.vx = dx * v; o.vz = dz * v; o.vy = 3.6; o.air = 1; o.so = 0.42; o.po = 0; o.par = b.pid; o.cr = CREDIT_S; ev(st, 'choc', o.x, o.z, o.pid, b.pid, o.y);
  }
  function sauter(st, b) { if (b.air && b.tp <= 0) { b.js = 0.14; return; } b.vy = SAUT; b.air = 1; b.tp = 0; b.js = 0; b.y += 0.02; ev(st, 'saut', b.x, b.z, b.pid, '', b.y); }
  function action(st, b, id) {
    if (!b.vie) { // fantôme
      if (b.cd > 0) return; b.cd = BOUH_CD; ev(st, 'bouh', b.x, b.z, b.pid, '', b.y);
      st.ids.forEach(function (p) { var o = st.pl[p]; if (o.vie && o.pr <= 0 && hyp(o.x - b.x, o.z - b.z) < BOUH_R && Math.abs(o.y - b.y) < 3) chasser(st, o, b, BOUH_V); }); return;
    }
    if (b.so > 0) return; if (id === 'saut') { sauter(st, b); return; }
    if (b.cd > 0) return; if (hyp(b.ix, b.iz) > 0.25) b.a = Math.atan2(b.ix, b.iz);
    // petite aide : on se tourne vers quelqu'un presque en face
    var best = null, bd = 2.3; st.ids.forEach(function (p) { var o = st.pl[p], d = hyp(o.x - b.x, o.z - b.z); if (o !== b && o.vie && d < bd && Math.abs(o.y - b.y) < 1.2 && Math.abs(wrap(Math.atan2(o.x - b.x, o.z - b.z) - b.a)) < 0.9) { bd = d; best = o; } });
    if (best) b.a = Math.atan2(best.x - b.x, best.z - b.z);
    b.po = POUSSE_S; b.cd = POUSSE_CD; b.vx = Math.sin(b.a) * POUSSE_V; b.vz = Math.cos(b.a) * POUSSE_V; ev(st, 'pousse', b.x, b.z, b.pid, '', b.y);
  }
  function grimper(st, b, dt) {
    var t = st.M, C = t.C, m = hyp(b.ix, b.iz), k = b.so > 0 ? 0.7 : b.po > 0 ? 0 : b.air ? 5 : 14, i;
    ['cd', 'so', 'pr', 'po', 'br', 'cr', 'tp', 'js'].forEach(function (q) { if (b[q] > 0) b[q] = Math.max(0, b[q] - dt); });
    if (m > 0.12 && b.so <= 0 && b.po <= 0) { var w = Math.atan2(b.ix, b.iz); b.a = wrap(b.a + borne(wrap(w - b.a), -15 * dt, 15 * dt)); }
    if (b.so > 0) { b.vx *= 1 - k * dt; b.vz *= 1 - k * dt; } else { b.vx += (b.ix * SPD - b.vx) * Math.min(1, k * dt); b.vz += (b.iz * SPD - b.vz) * Math.min(1, k * dt); }
    b.x += b.vx * dt; b.z += b.vz * dt;
    // blocs plus hauts : on glisse le long
    var bi = Math.floor(b.x / C + NI / 2), bj = Math.floor(b.z / C + NJ / 2);
    for (var u = bi - 1; u <= bi + 1; u++) for (var v = bj - 1; v <= bj + 1; v++) {
      if (u < 0 || v < 0 || u >= NI || v >= NJ) continue; var c = v * NI + u, h = st.H[c] * PAS; if (st.H[c] <= -9 || h <= b.y + MARCHE) continue;
      var x = cx(t, c), z = cz(t, c), px = borne(b.x, x - C / 2, x + C / 2), pz = borne(b.z, z - C / 2, z + C / 2), dx = b.x - px, dz = b.z - pz, d = hyp(dx, dz); if (d >= RAY) continue;
      if (d > 0.001) { b.x = px + dx / d * RAY; b.z = pz + dz / d * RAY; } else { var ex = C / 2 - Math.abs(b.x - x), ez = C / 2 - Math.abs(b.z - z); if (b.y < h - 1.6) continue; if (ex < ez) b.x = x + (b.x < x ? -1 : 1) * (C / 2 + RAY); else b.z = z + (b.z < z ? -1 : 1) * (C / 2 + RAY); }
    }
    b.x = borne(b.x, -t.X - 2.5, t.X + 2.5); b.z = borne(b.z, -t.Z - 2.5, t.Z + 2.5);
    var s = hauteur(st, b.x, b.z);
    if (!b.air && s < b.y - MARCHE) { b.air = 1; b.vy = 0; b.tp = 0.12; } // petit délai pour sauter après avoir quitté le bord
    if (b.air) { b.vy -= G * dt; b.y += b.vy * dt; if (b.vy <= 0 && b.y <= s && b.y > s - 1) { b.y = s; b.vy = 0; b.air = 0; ev(st, 'pose', b.x, b.z, b.pid, '', b.y); if (t.r.indexOf(bloc(t, b.x, b.z)) >= 0) ressort(st, b); else if (b.js > 0) sauter(st, b); } }
    else { b.y = s; if (t.r.indexOf(bloc(t, b.x, b.z)) >= 0) { var rc = bloc(t, b.x, b.z); if (hyp(b.x - cx(t, rc), b.z - cz(t, rc)) < 0.5) ressort(st, b); } }
    if (b.y <= st.lv + 0.02 && b.vy <= 0) { // lave !
      if (b.br > 0) { meurt(st, b); return; }
      b.br = BRULE_S; b.vy = REBOND; b.air = 1; b.y = st.lv + 0.05; b.so = 0; b.vx *= 0.3; b.vz *= 0.3; b.tp = 0; ev(st, 'brule', b.x, b.z, b.pid, '', b.y);
    }
    if (b.br > 0 && !b.air && b.br < BRULE_S - 3) b.br = 0; // au sec 3 s : le feu s'éteint
    b.vivant += dt; b.sm += dt; if (b.sm >= 1) { b.sm -= 1; b.score++; }
    for (i = st.cri.length - 1; i >= 0; i--) { var o = st.cri[i]; if (hyp(o.x - b.x, o.z - b.z) < 0.8 && Math.abs(o.y - b.y) < 1.2) { st.cri.splice(i, 1); b.score += PTS_CRI; ev(st, 'cristal', o.x, o.z, b.pid, PTS_CRI, o.y); } }
  }
  function ressort(st, b) { b.vy = 11; b.air = 1; b.y += 0.03; b.tp = 0; ev(st, 'hop', b.x, b.z, b.pid, '', b.y); }
  function hanter(st, b, dt) {
    if (b.cd > 0) b.cd = Math.max(0, b.cd - dt); var m = hyp(b.ix, b.iz), k = Math.min(1, 6 * dt); b.vx += (b.ix * VOL_V - b.vx) * k; b.vz += (b.iz * VOL_V - b.vz) * k; if (m > 0.12) b.a = wrap(b.a + borne(wrap(Math.atan2(b.ix, b.iz) - b.a), -9 * dt, 9 * dt));
    b.x = borne(b.x + b.vx * dt, -st.M.X - 1, st.M.X + 1); b.z = borne(b.z + b.vz * dt, -st.M.Z - 1, st.M.Z + 1); var y = Math.max(hauteur(st, b.x, b.z), st.lv) + 0.7; b.y += (y - b.y) * Math.min(1, 7 * dt);
    for (var i = st.ame.length - 1; i >= 0; i--) { var o = st.ame[i]; if (hyp(o.x - b.x, o.z - b.z) < 1) { st.ame.splice(i, 1); b.am++; ev(st, 'ame', o.x, o.z, b.pid, b.am, o.y); if (b.am >= AMES) { revivre(st, b); return; } } }
  }
  function contacts(st) {
    var L = st.ids.map(function (p) { return st.pl[p]; }).filter(function (b) { return b.vie; });
    for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) {
      var a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz); if (d > POUSSE_R || Math.abs(a.y - b.y) > 0.95) continue;
      if (a.po > 0 && b.pr <= 0 && b.so <= 0) { a.po = 0; a.vx *= 0.1; a.vz *= 0.1; chasser(st, b, a, CHOC); } else if (b.po > 0 && a.pr <= 0 && a.so <= 0) { b.po = 0; b.vx *= 0.1; b.vz *= 0.1; chasser(st, a, b, CHOC); }
      if (d < 0.64) { d = d || 0.01; var k = (0.64 - d) / 2; a.x -= dx / d * k; a.z -= dz / d * k; b.x += dx / d * k; b.z += dz / d * k; }
    }
  }

  /* ------------------------------ montagne ------------------------------ */
  function effondre(st, dt) {
    st.Q = st.Q.filter(function (q) { q.t -= dt; if (q.t > 0) return true; ev(st, 'tombe', cx(st.M, q.c), cz(st.M, q.c), '', q.c, st.H[q.c] * PAS); st.H[q.c] = -9; st.F.push(q.c); st.D = null; st.cri = st.cri.filter(function (o) { return o.c !== q.c; }); return false; });
    st.nq -= dt; if (st.nq > 0) return; st.nq = CARTES[st.map].effondre * (0.7 + Math.random() * 0.6) * (st.t > FINM ? 0.75 : 1);
    var L = sec(st); if (L.length - st.Q.length <= st.ids.length + 4) return; // il reste toujours de quoi tenir debout
    var b = st.pl[st.ids[Math.floor(Math.random() * st.ids.length)]], c = -1; if (Math.random() < 0.45 && b.vie) c = bloc(st.M, b.x, b.z); if (L.indexOf(c) < 0) c = L[Math.floor(Math.random() * L.length)];
    if (st.M.r.indexOf(c) >= 0 || st.Q.some(function (q) { return q.c === c; })) return;
    // les blocs que la lave n'atteindra jamais : il en faut assez pour finir la manche
    function fin(k) { return st.H[k] > st.M.min + st.M.et - 1 + 0.2; } if (fin(c) && L.filter(function (k) { return fin(k) && !st.Q.some(function (q) { return q.c === k; }); }).length <= st.ids.length + 3) return;
    // jamais un bloc dont l'absence couperait la montagne en deux
    var H = st.H.slice(); H[c] = -9; st.Q.forEach(function (q) { H[q.c] = -9; }); var top = -1; H.forEach(function (h, k) { if (top < 0 || h > H[top]) top = k; }); var D = distances(st.M, top, H, st.lv / PAS), reste = L.filter(function (k) { return H[k] > -9; }); if (reste.some(function (k) { return D[k] === undefined && st.H[k] > st.lv / PAS; }) && Math.random() < 0.9) return;
    st.Q.push({ c: c, t: TREMBLE_S }); ev(st, 'tremble', cx(st.M, c), cz(st.M, c), '', c, st.H[c] * PAS);
  }
  function semer(st, dt) {
    var L; st.nc -= dt; if (st.nc <= 0) { st.nc = 2.4; if (st.cri.length < 2 + st.ids.length / 2) { L = sec(st).filter(function (c) { return st.H[c] * PAS < st.lv + 3.2 && st.M.r.indexOf(c) < 0 && !st.cri.some(function (o) { return o.c === c; }); }); if (L.length) { var c = L[Math.floor(Math.random() * L.length)]; st.cri.push({ id: ++st.oid, c: c, x: cx(st.M, c), z: cz(st.M, c), y: st.H[c] * PAS }); } } }
    st.cri = st.cri.filter(function (o) { return o.y > st.lv; });
    var f = st.ids.filter(function (p) { return !st.pl[p].vie; }).length; st.na -= dt; if (st.na <= 0) { st.na = 0.9; if (f && st.ame.length < 3 + f) { var a = Math.random() * 2 * PI, d = 0.35 + Math.random() * 0.6; st.ame.push({ id: ++st.oid, x: Math.cos(a) * d * st.M.X, z: Math.sin(a) * d * st.M.Z, y: 0 }); } }
    if (!f) st.ame = []; st.ame.forEach(function (o) { o.y = Math.max(hauteur(st, o.x, o.z), st.lv) + 0.8; });
  }
  function pas(st, dt) {
    st.T += dt; st.t += dt; if (st.ph !== 'run') return;
    var e = -1; while (e + 1 < st.M.et && st.t >= quand(st, e + 1)) e++; if (e > st.et) { st.et = e; ev(st, 'monte', 0, 0, '', e); st.D = null; }
    st.lv = laveY(st);
    st.ids.forEach(function (p) { var b = st.pl[p]; if (b.vie) grimper(st, b, dt); else hanter(st, b, dt); });
    contacts(st); effondre(st, dt); semer(st, dt);
  }
  function rangs(st) {
    function cle(p) { return st.pl[p].score * 100 + st.pl[p].pousses; }
    var o = st.ids.slice().sort(function (a, b) { return cle(b) - cle(a); }), r = {}, k = 0; o.forEach(function (p, i) { if (i && cle(p) !== cle(o[i - 1])) k = i; r[p] = k; }); return r;
  }
  function hostTick(st, dt) {
    if (st.done) return null;
    if (st.ids.length < 2) { st.done = true; st.ph = 'fin'; return { ranks: rangs(st) }; }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; pas(st, STEP); }
    if (st.ph === 'pres' && st.t >= PRES_S) { st.ph = 'run'; st.t = 0; }
    else if (st.ph === 'run' && st.t >= RUN_S) {
      st.t = 0; st.ids.forEach(function (p) { var b = st.pl[p]; if (b.vie) { b.score += PTS_FIN; ev(st, 'sauf', b.x, b.z, p, PTS_FIN, b.y); } });
      if (st.rd >= st.N) { st.ph = 'fin'; st.done = true; return { ranks: rangs(st) }; } st.ph = 'inter';
    } else if (st.ph === 'inter' && st.t >= INTER_S) manche(st);
    return null;
  }
  function hostInput(st, pid, m) {
    var b = st.pl[pid]; if (!b || !m || st.ph === 'fin' || st.ids.indexOf(pid) < 0) return;
    if (m.t === 'mv') { var x = +m.x, z = +m.z; if (!isFinite(x) || !isFinite(z)) return; var l = hyp(x, z); if (l > 1) { x /= l; z /= l; } b.ix = x; b.iz = z; }
    else if (m.t === 'bt' && (m.id === 'saut' || m.id === 'pousse') && m.d === 1 && st.ph === 'run') action(st, b, m.id);
  }
  function hostLeave(st, pid) { var i = st.ids.indexOf(pid); if (i < 0) return; st.ids.splice(i, 1); st.pl[pid].vie = 0; }
  function hostConn(st, pid, on) { var b = st.pl[pid]; if (b && !on) b.ix = b.iz = 0; }

  /* ------------------------------ réseau ------------------------------ */
  // P : [pid, x, z, y, cap, état (0 fantôme, 1 debout, 2 en l'air, 3 pousse, 4 projeté), brûlé, recharge 0..1, score, âmes, protégé]
  // F : blocs tombés ; Q : blocs qui tremblent ; K : cristaux [id, x, z, y] ; A : âmes [id, x, z, y] ; L : [hauteur de lave, secondes avant la montée, hauteur du prochain étage noyé]
  function snapshot(st) {
    var pr = st.ph === 'run' ? prochaine(st) : 99, s = {
      T: r2(st.T), ph: st.ph, rd: st.rd, N: st.N, map: st.map, n: st.n, seed: st.seed, left: st.ph === 'run' ? Math.max(0, Math.ceil(RUN_S - st.t)) : null, cd: st.ph === 'pres' ? r2(Math.max(0, PRES_S - st.t)) : 0,
      P: st.ids.map(function (p) { var b = st.pl[p]; return [p, r2(b.x), r2(b.z), r2(b.y), r2(b.a), !b.vie ? 0 : b.so > 0 ? 4 : b.po > 0 ? 3 : b.air ? 2 : 1, b.br > 0 ? 1 : 0, r2(b.cd / (b.vie ? POUSSE_CD : BOUH_CD)), b.score, b.am, b.vie && b.pr > 0 ? 1 : 0]; }),
      F: st.F, Q: st.Q.map(function (q) { return q.c; }), K: st.cri.map(function (o) { return [o.id, r2(o.x), r2(o.z), r2(o.y)]; }), A: st.ame.map(function (o) { return [o.id, r2(o.x), r2(o.z), r2(o.y)]; }),
      L: [r2(st.lv), pr < 99 ? Math.ceil(pr) : 0, r2((st.M.min + st.et + 1) * PAS)], ev: st.ev
    };
    if (st.ph === 'inter' || st.ph === 'fin') { var r = rangs(st); s.R = st.ids.map(function (p) { var b = st.pl[p]; return [p, r[p], b.score, b.pousses, b.morts]; }); }
    Object.defineProperty(s, '_st', { value: st, enumerable: false }); // réservé aux robots de l'hôte, jamais envoyé
    return s;
  }

  /* ------------------------------ robots ------------------------------ */
  var NIV = {
    facile: { agit: 0.5, pousse: 0.08, bruit: 0.6, marge: 1.2, cri: 0.8 },
    normal: { agit: 0.55, pousse: 0.12, bruit: 0.35, marge: 1.2, cri: 1 },
    fort: { agit: 0.75, pousse: 0.2, bruit: 0.2, marge: 2, cri: 1.4 }
  };
  function versCase(st, b, c) { return Math.atan2(cx(st.M, c) - b.x, cz(st.M, c) - b.z); }
  function bot(s, pid, lv) {
    var st = s._st, b = st && st.pl[pid], L = NIV[lv] || NIV.normal, a, t = st && st.M;
    if (!b || s.ph !== 'run' || Math.random() > L.agit) return null;
    var autres = st.ids.map(function (p) { return st.pl[p]; }).filter(function (o) { return o !== b && o.vie; });
    function vers(x, z) { a = Math.atan2(x - b.x, z - b.z) + (Math.random() - 0.5) * L.bruit; return { t: 'mv', x: r2(Math.sin(a)), z: r2(Math.cos(a)) }; }
    if (!b.vie) {
      var cib = null, cd = 99; autres.forEach(function (o) { var d = hyp(o.x - b.x, o.z - b.z); if (d < cd) { cd = d; cib = o; } });
      if (cib && b.cd <= 0 && cd < BOUH_R - 0.4 && Math.random() < L.pousse * 2) return { t: 'bt', id: 'pousse', d: 1 };
      var am = null, ad = 99; st.ame.forEach(function (o) { var d = hyp(o.x - b.x, o.z - b.z); if (d < ad) { ad = d; am = o; } });
      if (am && (ad < cd + 2 || b.cd > 1)) return vers(am.x, am.z); return cib ? vers(cib.x, cib.z) : null;
    }
    if (b.so > 0) return null;
    var moi = bloc(t, b.x, b.z); if (moi < 0) return b.air ? vers(0, 0) : { t: 'bt', id: 'saut', d: 1 };
    // pousser quelqu'un qui est à portée, surtout s'il est au bord de quelque chose de plus bas
    if (b.cd <= 0 && b.br <= 0) for (var i = 0; i < autres.length; i++) { var o = autres[i], d = hyp(o.x - b.x, o.z - b.z); if (d < 1.7 && Math.abs(o.y - b.y) < 0.8 && o.pr <= 0) { var der = hauteur(st, o.x + (o.x - b.x) / d * 1.6, o.z + (o.z - b.z) / d * 1.6); if (Math.random() < L.pousse * (der < o.y - 0.5 ? 1.4 : 0.25)) { if (Math.abs(wrap(Math.atan2(o.x - b.x, o.z - b.z) - b.a)) < 0.9) return { t: 'bt', id: 'pousse', d: 1 }; return vers(o.x, o.z); } } }
    // bloc visé : assez haut pour la suite, pas trop loin, loin de la foule, pas en train de trembler
    var bas = st.lv / PAS, H = st.H, best = moi, bs = -99, D = null, trem = {}; st.Q.forEach(function (q) { trem[q.c] = 1; });
    var dMoi = depuis(st, moi), seuil = t.min + st.et + 1 + (prochaine(st) < 4 ? 1 : 0);
    dMoi.f.forEach(function (c) { var h = H[c], v = -dMoi.d[c] * 0.55 + Math.min(h - bas, 2 + L.marge) * (prochaine(st) < 6 ? 1.6 : 0.9); if (h < seuil - 0.01) v -= 4; if (trem[c]) v -= 5; if (c === moi) v += 0.3; if (t.r.indexOf(c) >= 0) v -= 1.5; autres.forEach(function (o) { if (hyp(o.x - cx(t, c), o.z - cz(t, c)) < 1.3) v -= 0.8; }); if (L.cri) st.cri.forEach(function (o) { if (o.c === c) v += 2.6 * L.cri; }); if (v > bs) { bs = v; best = c; } });
    if (best === moi) { if (hyp(cx(t, moi) - b.x, cz(t, moi) - b.z) < 0.25) return { t: 'mv', x: 0, z: 0 }; return vers(cx(t, moi), cz(t, moi)); }
    var c2 = best; for (var g = 0; g < 60 && dMoi.p[c2] !== moi; g++) c2 = dMoi.p[c2];
    var saute = H[c2] * PAS > b.y + MARCHE || Math.abs(c2 % NI - moi % NI) > 1 || Math.abs(Math.floor(c2 / NI) - Math.floor(moi / NI)) > 1, dx = cx(t, c2) - b.x, dz = cz(t, c2) - b.z, dir = Math.atan2(dx, dz);
    if (saute && !b.air && t.r.indexOf(moi) < 0 && Math.abs(wrap(dir - Math.atan2(b.ix, b.iz))) < 0.7 && hyp(b.ix, b.iz) > 0.5 && hyp(dx, dz) < (Math.abs(c2 - moi) === 1 || Math.abs(c2 - moi) === NI ? 1.25 : 2.3) * t.C) return { t: 'bt', id: 'saut', d: 1 };
    return vers(cx(t, c2), cz(t, c2));
  }
  function depuis(st, c0) { // blocs atteignables depuis c0, avec le chemin
    var H = st.H, t = st.M, d = {}, p = {}, f = [c0], i = 0, bas = st.lv / PAS + 0.02; d[c0] = 0; if (H[c0] <= -9) { var x0 = c0 % NI, z0 = (c0 - x0) / NI; }
    while (i < f.length) {
      var c = f[i++], x = c % NI, z = (c - x) / NI, hc = H[c] <= -9 ? 99 : H[c], n = t.r.indexOf(c) >= 0 ? 2.2 : 1.05; if (d[c] > 9) continue;
      for (var q = 0; q < 8; q++) { var dx = [1, -1, 0, 0, 2, -2, 0, 0][q], dz = [0, 0, 1, -1, 0, 0, 2, -2][q], u = x + dx, v = z + dz, k = v * NI + u; if (u < 0 || v < 0 || u >= NI || v >= NJ || d[k] !== undefined || H[k] <= bas || H[k] - hc > n) continue; if (q > 3) { var m = (z + dz / 2) * NI + x + dx / 2; if (H[m] > bas) continue; } d[k] = d[c] + (q > 3 ? 2 : 1); p[k] = c; f.push(k); }
    }
    return { d: d, f: f, p: p };
  }

  global.LaveCore = { NIV: NIV, CARTES: CARTES, NI: NI, NJ: NJ, PAS: PAS, SPD: SPD, AMES: AMES, BOUH_R: BOUH_R, BOUH_CD: BOUH_CD, POUSSE_CD: POUSSE_CD, PRES_S: PRES_S, RUN_S: RUN_S, INTER_S: INTER_S, TREMBLE_S: TREMBLE_S, PROT_S: PROT_S, DEB: DEB, PTS_CHUTE: PTS_CHUTE, PTS_FIN: PTS_FIN, PTS_CRI: PTS_CRI,
    terrain: terrain, cx: cx, cz: cz, bloc: bloc, distances: distances, hauteur: hauteur, wrap: wrap, revivre: revivre, laveY: laveY, quand: quand, rangs: rangs, sec: sec, chasser: chasser,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
