/* La Couronne (id: couronne) — règles pures, sans DOM.
 * Une seule couronne. La porter rapporte 1 point par seconde (2 sous le projecteur), mais elle s'alourdit : le roi ralentit peu à peu.
 * Un seul bouton : « Bond » pour les autres (toucher le roi en plein bond vole la couronne), « Onde » pour le roi (repousse autour de lui).
 * Le bond vise tout seul le roi s'il est à peu près devant. Après un vol, le nouveau roi est protégé un court instant et détale.
 * On ne tombe jamais dans le vide en marchant : ni en bondissant : seule l'onde du roi (ou une bousculade) y envoie. Retour en jeu 2 s plus tard.
 * Relief : des boîtes de hauteur fixe ; une marche fait 0,3, un muret 0,9 (on bondit dessus), un mur 1,8.
 */
(function (global) {
  'use strict';
  var STEP = 1 / 60, PI = Math.PI;
  var SPD = 5.3, ROI_MAX = 0.98, ROI_MIN = 0.7, LOURD_S = 12, FUITE = 1.3, FUITE_S = 0.9;
  var RAY = 0.36, MARCHE = 0.36, G = 20, BOND_V = 8.2, BOND_Y = 5.4, BOND_CD = 1.7, VOL_R = 1, RESSORT = 10.5;
  var ONDE_R = 2.9, ONDE_V = 8.2, ONDE_CD = 5.5, SONNE_S = 0.55, VOLE_S = 0.9, PROT_S = 1.2;
  var PRES_S = 4.5, RUN_S = 75, FINAL_S = 20, INTER_S = 4.5, MORT_S = 2, LUM_S = 11, LUM_R = 2.3, PTS_VOL = 3;
  // unités pour 4 joueurs environ ; tout est agrandi avec le nombre de joueurs.
  // b : boîtes [x, z, demi-largeur, demi-profondeur, hauteur, genre] ; r : ressorts ; l : places du projecteur ; c : place de la couronne
  // sol : rectangles de sol [x, z, demi-largeur, demi-profondeur] (absent = tout le rectangle X × Z) ; disque : plateau tournant [rayon, vitesse]
  var CARTES = {
    cour: { n: 'La cour du château', d: 'Prends de la hauteur sur l’estrade', X: 11, Z: 8, c: [0, 0],
      b: [[0, 0, 2.5, 1.8, 0.9, 'estrade'], [-2.85, 0, 0.35, 1.1, 0.6, 'marche'], [-3.55, 0, 0.35, 1.1, 0.3, 'marche'], [2.85, 0, 0.35, 1.1, 0.6, 'marche'], [3.55, 0, 0.35, 1.1, 0.3, 'marche'],
        [-7.2, -4.7, 0.8, 0.8, 1.8, 'tour'], [7.2, -4.7, 0.8, 0.8, 1.8, 'tour'], [-7.2, 4.7, 0.8, 0.8, 1.8, 'tour'], [7.2, 4.7, 0.8, 0.8, 1.8, 'tour'], [0, -5, 2.3, 0.4, 0.9, 'muret'], [0, 5, 2.3, 0.4, 0.9, 'muret']],
      r: [[-7.6, 0], [7.6, 0]], l: [[0, 0], [-4.6, -5.4], [4.6, 5.4], [-4.6, 5.4], [4.6, -5.4]] },
    jardin: { n: 'Le jardin royal', d: 'Bondis par-dessus les haies', X: 11, Z: 8, c: [0, 2.6],
      b: [[0, 0, 1.1, 1.1, 1.8, 'fontaine'], [-4.2, -1.9, 0.4, 2.2, 0.9, 'haie'], [4.2, 1.9, 0.4, 2.2, 0.9, 'haie'], [-1.9, -4.5, 1.9, 0.4, 0.9, 'haie'], [1.9, 4.7, 1.9, 0.4, 0.9, 'haie'],
        [-7.6, 3, 1.6, 0.4, 0.9, 'haie'], [7.6, -3, 1.6, 0.4, 0.9, 'haie'], [-7.4, -4.9, 0.4, 1.3, 0.9, 'haie'], [7.4, 4.9, 0.4, 1.3, 0.9, 'haie'], [-4.4, 5.2, 0.6, 0.6, 1.8, 'arbre'], [4.4, -5.2, 0.6, 0.6, 1.8, 'arbre']],
      r: [[-9.3, 0.4], [9.3, -0.4]], l: [[0, 2.9], [-7, 0.4], [7, -0.4], [6, -5.6], [-6, 5.9]] },
    remparts: { n: 'Les remparts du ciel', d: 'Des îles, des ponts… et le vide', X: 11, Z: 8.2, c: [0, 0],
      sol: [[0, 0, 3.6, 2.7], [-7.8, -5.6, 3, 2.4], [7.8, -5.6, 3, 2.4], [-7.8, 5.6, 3, 2.4], [7.8, 5.6, 3, 2.4], [0, -5.6, 4.9, 0.85], [0, 5.6, 4.9, 0.85], [-7.8, 0, 0.95, 3.3], [7.8, 0, 0.95, 3.3], [-5.2, 0, 1.75, 0.85], [5.2, 0, 1.75, 0.85]],
      b: [[-2.1, -1.5, 0.45, 0.45, 0.9, 'muret'], [2.1, 1.5, 0.45, 0.45, 0.9, 'muret'], [-8.6, -6.4, 0.6, 0.6, 1.8, 'tour'], [8.6, 6.4, 0.6, 0.6, 1.8, 'tour']],
      r: [], l: [[0, 0], [-7.6, -5], [7.6, -5.4], [-7.6, 5.4], [7.6, 5]] },
    manege: { n: 'Le grand manège', d: 'Le plateau tourne sous tes pieds', X: 11, Z: 8, c: [0, 3], disque: [4.9, 0.62],
      b: [[0, 0, 0.7, 0.7, 1.8, 'mat'], [-6.9, -3.6, 0.45, 1.5, 0.9, 'muret'], [6.9, 3.6, 0.45, 1.5, 0.9, 'muret'], [-6.9, 4.4, 0.7, 0.7, 1.8, 'tour'], [6.9, -4.4, 0.7, 0.7, 1.8, 'tour']],
      r: [[-9, 0.6], [9, -0.6]], l: [[0, 3], [0, -3], [-8.6, -5], [8.6, 5]] }
  };
  var BONUS = { bottes: { n: 'Bottes', d: 5 }, ressort: { n: 'Super bond', d: 6 }, colle: { n: 'Colle', d: 2.6 } };
  var B_IDS = ['bottes', 'ressort', 'colle'];

  function r2(x) { return Math.round(x * 100) / 100; }
  function wrap(a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function echelle(n) { return r2(0.8 + n * 0.05); }
  var cache = {};
  function terrain(id, k) { // carte à l'échelle, identique chez l'hôte et sur les téléphones
    var c = id + k; if (cache[c]) return cache[c];
    var M = CARTES[id], e = function (q) { return q.map(function (v) { return typeof v === 'number' ? v * k : v; }); };
    return cache[c] = { id: id, k: k, X: M.X * k, Z: M.Z * k, c: e(M.c), r: M.r.map(e), l: M.l.map(e), sol: M.sol ? M.sol.map(e) : null, disque: M.disque ? [M.disque[0] * k, M.disque[1]] : null,
      b: M.b.map(function (q) { return [q[0] * k, q[1] * k, q[2] * k, q[3] * k, q[4], q[5]]; }) };
  }
  // hauteur du sol sous un point ; -99 = vide
  function sol(t, x, z) {
    var h = -99, i, q;
    if (!t.sol) h = 0; else for (i = 0; i < t.sol.length; i++) { q = t.sol[i]; if (Math.abs(x - q[0]) <= q[2] + 0.12 && Math.abs(z - q[1]) <= q[3] + 0.12) { h = 0; break; } }
    for (i = 0; i < t.b.length; i++) { q = t.b[i]; if (q[4] > h && Math.abs(x - q[0]) <= q[2] && Math.abs(z - q[1]) <= q[3]) h = q[4]; }
    return h;
  }

  /* ------------------------------ mise en place ------------------------------ */
  function melange(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function hostInit(players, opts) {
    opts = opts || {};
    var ids = players.map(function (p) { return p.pid; }), st = { ids: ids, k: echelle(ids.length), T: 0, acc: 0, rd: 0, N: +opts.manches || 2, ph: 'pres', t: 0, pl: {}, ev: [], en: 0, oid: 0, done: false, F: {},
      cartes: opts.arene && CARTES[opts.arene] ? [opts.arene] : melange(Object.keys(CARTES)) };
    ids.forEach(function (p) { st.pl[p] = { pid: p, score: 0, vols: 0, roi: 0, chutes: 0, ix: 0, iz: 0 }; });
    manche(st);
    return st;
  }
  function manche(st) {
    st.rd++; st.ph = 'pres'; st.t = 0; st.map = st.cartes[(st.rd - 1) % st.cartes.length]; st.M = terrain(st.map, st.k); st.G = null; st.F = {}; st.bon = []; st.nb = 7;
    var off = Math.random() * 2 * PI, n = st.ids.length;
    st.ids.forEach(function (p, i) { var q = pres(st, off + i / n * 2 * PI), b = st.pl[p]; poser(b, q[0], q[1], Math.atan2(st.M.c[0] - q[0], st.M.c[1] - q[1])); b.ix = b.iz = 0; b.pr = 0; });
    st.li = 0; st.lt = LUM_S; st.lo = melange(st.M.l.map(function (q, i) { return i; }));
    centre(st);
  }
  function poser(b, x, z, a) { b.x = x; b.z = z; b.y = 0; b.a = a; b.vx = b.vz = b.vy = 0; b.on = 1; b.mort = 0; b.air = 0; b.bond = 0; b.so = 0; b.cd = 0; b.pw = ''; b.pt = 0; b.colle = 0; b.pr = 1; b.fu = 0; b.lent = 0; b.jete = 0; }
  function ev(st, k, x, z, a, c) { st.ev.push([++st.en, k, r2(x), r2(z), a || '', c || '']); if (st.ev.length > 10) st.ev.shift(); }
  function libre(st, x, z, m) {
    var t = st.M; if (Math.abs(x) > t.X - m || Math.abs(z) > t.Z - m || sol(t, x, z) !== 0) return false;
    if (t.sol && [[m, 0], [-m, 0], [0, m], [0, -m]].some(function (q) { return sol(t, x + q[0], z + q[1]) < 0; })) return false;
    return !t.b.some(function (q) { return Math.abs(x - q[0]) < q[2] + m && Math.abs(z - q[1]) < q[3] + m; }) && !t.r.some(function (q) { return hyp(x - q[0], z - q[1]) < 0.7 + m; });
  }
  function pres(st, a) { // place libre la plus au bord possible dans cette direction
    for (var d = 0; d < 0.6; d += 0.12) for (var f = 0.84; f > 0.3; f -= 0.05) for (var s = -1; s <= 1; s += 2) { var x = Math.sin(a + d * s) * st.M.X * f, z = Math.cos(a + d * s) * st.M.Z * f; if (libre(st, x, z, 0.6)) return [x, z]; }
    return place(st, 0.6);
  }
  function place(st, m) { var x = 0, z = 0; for (var i = 0; i < 80; i++) { x = (Math.random() * 2 - 1) * st.M.X; z = (Math.random() * 2 - 1) * st.M.Z; if (libre(st, x, z, m)) return [x, z]; } return st.M.c.slice(); }
  function centre(st) { var c = st.M.c; st.C = { roi: '', x: c[0], z: c[1], y: sol(st.M, c[0], c[1]), po: 0, pt: 0, t: 0 }; }
  function lumiere(st) { return st.M.l[st.lo[st.li % st.lo.length]]; }

  /* ------------------------------ couronne ------------------------------ */
  function finale(st) { return st.ph === 'run' && RUN_S - st.t <= FINAL_S; }
  function eclaire(st) { var l = lumiere(st), r = st.pl[st.C.roi]; return !!r && hyp(r.x - l[0], r.z - l[1]) < LUM_R; }
  function prendre(st, b) {
    var C = st.C; C.roi = b.pid; C.po = 0; C.pt = 0; b.pr = PROT_S + st.ids.length * 0.07; b.fu = FUITE_S; b.cd = 0; b.lent = 0.35; b.bond = 0; // lent : l'appui qui visait le bond ne déclenche pas l'onde
  }
  function lacher(st, retour) { // tombe au sol sur place, ou revient à sa place
    var b = st.pl[st.C.roi]; if (!b) return; st.C.roi = '';
    if (retour || sol(st.M, b.x, b.z) < 0) { centre(st); ev(st, 'centre', st.C.x, st.C.z); } else { st.C.x = b.x; st.C.z = b.z; st.C.y = sol(st.M, b.x, b.z); }
    b.cd = 0;
  }
  function voler(st, b, o) {
    var n = PTS_VOL * (finale(st) ? 2 : 1), d = hyp(o.x - b.x, o.z - b.z) || 1, kx = (o.x - b.x) / d, kz = (o.z - b.z) / d; if (d < 0.05) { kx = Math.sin(b.a); kz = Math.cos(b.a); }
    b.score += n; b.vols++; prendre(st, b); if (sol(st.M, b.x, b.z) < 0) b.bond = 1; /* vol au-dessus du vide : le bond va à son terme */ else { b.vx *= 0.4; b.vz *= 0.4; }
    o.vx = kx * 6; o.vz = kz * 6; o.vy = 3; o.air = 1; o.so = VOLE_S; o.cd = 0.4; o.bond = 0;
    ev(st, 'vol', o.x, o.z, b.pid, o.pid + ':' + n);
  }
  function tombe(st, b) {
    if (st.C.roi === b.pid) lacher(st, true);
    b.on = 0; b.mort = MORT_S; b.chutes++; b.bond = 0; ev(st, 'chute', borne(b.x, -st.M.X, st.M.X), borne(b.z, -st.M.Z, st.M.Z), b.pid);
  }
  function action(st, b) {
    if (!b.on || b.so > 0 || b.cd > 0) return;
    if (st.C.roi === b.pid) {
      if (b.lent > 0) return;
      b.cd = ONDE_CD; ev(st, 'onde', b.x, b.z, b.pid);
      st.ids.forEach(function (p) {
        var o = st.pl[p], d = hyp(o.x - b.x, o.z - b.z); if (o === b || !o.on || d > ONDE_R || Math.abs(o.y - b.y) > 1.6) return; d = d || 0.01;
        o.vx = (o.x - b.x) / d * ONDE_V; o.vz = (o.z - b.z) / d * ONDE_V; o.vy = 3.4; o.air = 1; o.so = SONNE_S; o.bond = 0; o.jete = 1; ev(st, 'pousse', o.x, o.z, p);
      });
      return;
    }
    if (b.air) return;
    // aide à la visée : le roi, ou la couronne au sol, s'il est à portée et à peu près devant
    var a = hyp(b.ix, b.iz) > 0.25 ? Math.atan2(b.ix, b.iz) : b.a, C = st.C, r = st.pl[C.roi], tx = r ? r.x + r.vx * 0.2 : C.x, tz = r ? r.z + r.vz * 0.2 : C.z, d2 = hyp(tx - b.x, tz - b.z), va = Math.atan2(tx - b.x, tz - b.z), sup = b.pw === 'ressort' ? 1.25 : 1;
    if (d2 < 4.8 * sup && Math.abs(wrap(va - a)) < (d2 < 2 ? 1.6 : 0.85)) a = va;
    // au-dessus du vide, le bond se raccourcit (ou s'allonge un peu) pour retomber sur le sol : il ne fait jamais tomber tout seul
    if (st.M.sol) { var vol = 2 * BOND_Y / G, fs = [1, 0.9, 1.12, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.15], f = 0; for (var i = 0; i < fs.length; i++) if (sol(st.M, b.x + Math.sin(a) * BOND_V * sup * fs[i] * vol, b.z + Math.cos(a) * BOND_V * sup * fs[i] * vol) >= 0) { f = fs[i]; break; } sup *= f; }
    b.a = a; b.bond = 1; b.air = 1; b.vy = BOND_Y; b.vx = Math.sin(a) * BOND_V * sup; b.vz = Math.cos(a) * BOND_V * sup; b.cd = b.pw === 'ressort' ? 0.75 : BOND_CD; b.y += 0.02;
    ev(st, 'bond', b.x, b.z, b.pid);
  }

  /* ------------------------------ mouvement ------------------------------ */
  function vitesse(st, b) {
    var v = SPD;
    if (st.C.roi === b.pid) v *= b.fu > 0 ? FUITE : ROI_MAX + (ROI_MIN - ROI_MAX) * st.C.po;
    if (b.pw === 'bottes') v *= 1.28;
    if (b.colle > 0) v *= 0.45;
    return v;
  }
  function bouger(st, b, dt) {
    var t = st.M, i, q, h;
    ['cd', 'so', 'pr', 'fu', 'lent', 'colle'].forEach(function (k) { if (b[k] > 0) b[k] = Math.max(0, b[k] - dt); });
    if (b.pw) { b.pt -= dt; if (b.pt <= 0) b.pw = ''; }
    var v = vitesse(st, b), m = hyp(b.ix, b.iz), k = b.so > 0 ? 0 : b.bond ? 0.8 : b.air ? 4 : 13, f = b.so > 0 ? (b.air ? 0.8 : 5) : 0;
    if (m > 0.12 && b.so <= 0 && !b.bond) { var w = Math.atan2(b.ix, b.iz); b.a = wrap(b.a + borne(wrap(w - b.a), -14 * dt, 14 * dt)); }
    if (!b.bond) { b.vx += (b.ix * v - b.vx) * Math.min(1, k * dt); b.vz += (b.iz * v - b.vz) * Math.min(1, k * dt); }
    if (f) { b.vx *= Math.max(0, 1 - f * dt); b.vz *= Math.max(0, 1 - f * dt); }
    var ox = b.x, oz = b.z; b.x += b.vx * dt; b.z += b.vz * dt;
    if (t.disque && !b.air && b.y < 0.05 && hyp(ox, oz) < t.disque[0]) { var g = t.disque[1] * dt; b.x += oz * g; b.z -= ox * g; } // même sens que l'angle a (de +z vers +x)
    if (b.y > -0.4) for (i = 0; i < t.b.length; i++) { // murs : on glisse le long
      q = t.b[i]; if (q[4] <= b.y + MARCHE) continue;
      var cx = borne(b.x, q[0] - q[2], q[0] + q[2]), cz = borne(b.z, q[1] - q[3], q[1] + q[3]), dx = b.x - cx, dz = b.z - cz, d = hyp(dx, dz);
      if (d >= RAY) continue;
      if (d > 0.001) { b.x = cx + dx / d * RAY; b.z = cz + dz / d * RAY; }
      else { var ex = q[2] - Math.abs(b.x - q[0]), ez = q[3] - Math.abs(b.z - q[1]); if (ex < ez) b.x = q[0] + (b.x < q[0] ? -1 : 1) * (q[2] + RAY); else b.z = q[1] + (b.z < q[1] ? -1 : 1) * (q[3] + RAY); }
    }
    b.x = borne(b.x, -t.X + (t.sol ? -3 : RAY), t.X + (t.sol ? 3 : -RAY)); b.z = borne(b.z, -t.Z + (t.sol ? -3 : RAY), t.Z + (t.sol ? 3 : -RAY));
    h = sol(t, b.x, b.z);
    if (!b.air && b.so <= 0) b.jete = 0;
    if (h < 0 && b.y > -0.3 && !b.jete && (!b.bond || (b.vy < 0 && b.y < 0.35 && sol(t, ox, oz) >= 0))) { // sauf en plein bond ou repoussé par l'onde, le bord du vide arrête
      if (sol(t, b.x, oz) >= 0) b.z = oz; else if (sol(t, ox, b.z) >= 0) b.x = ox; else { b.x = ox; b.z = oz; } h = sol(t, b.x, b.z);
    }
    if (b.air || h < b.y - MARCHE) {
      b.air = 1; b.vy -= G * dt; b.y += b.vy * dt;
      if (b.vy <= 0 && b.y <= h && b.y > h - 0.9) { b.y = h; b.vy = 0; b.air = 0; if (b.bond) { b.bond = 0; b.vx *= 0.35; b.vz *= 0.35; } ev(st, 'pose', b.x, b.z, b.pid); }
      if (b.y < -5) { tombe(st, b); return; }
    } else b.y = h;
    if (!b.air) for (i = 0; i < t.r.length; i++) if (hyp(b.x - t.r[i][0], b.z - t.r[i][1]) < 0.75) { b.vy = RESSORT; b.air = 1; b.y += 0.03; ev(st, 'hop', b.x, b.z, b.pid); break; }
    for (i = st.bon.length - 1; i >= 0; i--) if (hyp(b.x - st.bon[i][1], b.z - st.bon[i][2]) < 0.9 && b.y < 1.2) { var o = st.bon[i][3]; st.bon.splice(i, 1); ev(st, 'bonus', b.x, b.z, b.pid, o); bonus(st, b, o); }
  }
  function bonus(st, b, k) {
    if (k === 'colle') { st.ids.forEach(function (p) { if (p !== b.pid) st.pl[p].colle = BONUS.colle.d; }); return; }
    b.pw = k; b.pt = BONUS[k].d; if (k === 'ressort') b.cd = Math.min(b.cd, 0.2);
  }
  function decale(st, b, dx, dz) { if (!b.jete && !b.bond && sol(st.M, b.x + dx, b.z + dz) < 0) return; b.x += dx; b.z += dz; } // on ne pousse pas dans le vide en se frottant
  function contacts(st) {
    var L = st.ids.map(function (p) { return st.pl[p]; }).filter(function (b) { return b.on; }), i, j, a, b, C = st.C, roi = st.pl[C.roi];
    // vol : le bond qui arrive le plus près gagne
    if (roi && roi.pr <= 0) { var best = null, bd = VOL_R; L.forEach(function (o) { var d = hyp(o.x - roi.x, o.z - roi.z); if (o !== roi && o.bond && Math.abs(o.y - roi.y) < 1.3 && d < bd) { bd = d; best = o; } }); if (best) voler(st, best, roi); }
    if (!C.roi) { var bb = null, bm = 0.85; L.forEach(function (o) { var d = hyp(o.x - C.x, o.z - C.z); if (o.so <= 0 && Math.abs(o.y - C.y) < 1.2 && d < bm) { bm = d; bb = o; } }); if (bb) { prendre(st, bb); ev(st, 'prend', bb.x, bb.z, bb.pid); } }
    for (i = 0; i < L.length; i++) for (j = i + 1; j < L.length; j++) {
      a = L[i]; b = L[j]; var dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz); if (d >= 0.7 || Math.abs(a.y - b.y) > 0.9) continue; d = d || 0.01; dx /= d; dz /= d;
      // un bond sur quelqu'un d'autre que le roi le bouscule
      [[a, b, 1], [b, a, -1]].forEach(function (q) { var x = q[0], y = q[1]; if (x.bond && !y.bond && y.so <= 0 && y.pr <= 0 && st.C.roi !== y.pid) { y.vx = dx * q[2] * 6; y.vz = dz * q[2] * 6; y.so = 0.4; ev(st, 'choc', y.x, y.z, y.pid, x.pid); } });
      var k = (0.7 - d) / 2; decale(st, a, -dx * k, -dz * k); decale(st, b, dx * k, dz * k);
    }
  }
  function pas(st, dt) {
    st.T += dt; st.t += dt; if (st.ph !== 'run') return;
    var C = st.C;
    st.ids.forEach(function (p) { var b = st.pl[p]; if (b.on) bouger(st, b, dt); else { b.mort -= dt; if (b.mort <= 0) { var q = place(st, 0.8); poser(b, q[0], q[1], Math.atan2(C.x - q[0], C.z - q[1])); ev(st, 'la', b.x, b.z, p); } } });
    contacts(st);
    var r = st.pl[C.roi];
    if (r) {
      C.x = r.x; C.z = r.z; C.y = r.y; C.po = Math.min(1, C.po + dt / LOURD_S); r.roi += dt; C.pt += dt * (eclaire(st) ? 2 : 1);
      if (C.pt >= 1) { C.pt -= 1; r.score += finale(st) ? 2 : 1; }
    }
    st.lt -= dt; if (st.lt <= 0) { st.lt = LUM_S; st.li++; var l = lumiere(st); ev(st, 'lum', l[0], l[1]); }
    st.nb -= dt; if (st.nb <= 0) { st.nb = 6 + Math.random() * 3; if (st.bon.length < 2) { var q = place(st, 0.8); st.bon.push([++st.oid, q[0], q[1], B_IDS[Math.floor(Math.random() * 3)]]); } }
  }
  function rangs(st) {
    var o = st.ids.slice().sort(function (a, b) { return st.pl[b].score - st.pl[a].score || st.pl[b].vols - st.pl[a].vols; }), r = {}, k = 0;
    o.forEach(function (p, i) { if (i && (st.pl[p].score !== st.pl[o[i - 1]].score || st.pl[p].vols !== st.pl[o[i - 1]].vols)) k = i; r[p] = k; });
    return r;
  }
  function hostTick(st, dt) {
    if (st.done) return null;
    if (st.ids.length < 2) { st.done = true; st.ph = 'fin'; return { ranks: rangs(st) }; }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; pas(st, STEP); }
    if (st.ph === 'pres' && st.t >= PRES_S) { st.ph = 'run'; st.t = 0; }
    else if (st.ph === 'run' && st.t >= RUN_S) { st.t = 0; if (st.rd >= st.N) { st.ph = 'fin'; st.done = true; return { ranks: rangs(st) }; } st.ph = 'inter'; }
    else if (st.ph === 'inter' && st.t >= INTER_S) manche(st);
    return null;
  }
  function hostInput(st, pid, m) {
    var b = st.pl[pid]; if (!b || !m || st.ph === 'fin' || st.ids.indexOf(pid) < 0) return;
    if (m.t === 'mv') { var x = +m.x, z = +m.z; if (!isFinite(x) || !isFinite(z)) return; var l = hyp(x, z); if (l > 1) { x /= l; z /= l; } b.ix = x; b.iz = z; }
    else if (m.t === 'bt' && m.id === 'act' && m.d === 1 && st.ph === 'run') action(st, b);
  }
  function hostLeave(st, pid) { var i = st.ids.indexOf(pid); if (i < 0) return; if (st.C.roi === pid) lacher(st); st.ids.splice(i, 1); st.pl[pid].on = 0; }
  function hostConn(st, pid, on) { var b = st.pl[pid]; if (b && !on) b.ix = b.iz = 0; }

  /* ------------------------------ réseau ------------------------------ */
  // P : [pid, x, z, y, cap, état (0 tombé, 1 debout, 2 en l'air, 3 bond, 4 sonné), recharge 0..1, score, bonus, collé]
  // C : [roi, x, z, y, poids 0..1, protégé, sous le projecteur] ; L : projecteur [x, z, secondes restantes]
  function snapshot(st) {
    var C = st.C, l = lumiere(st), roi = st.pl[C.roi], s = {
      T: r2(st.T), ph: st.ph, rd: st.rd, N: st.N, map: st.map, k: st.k, x2: finale(st) ? 1 : 0,
      left: st.ph === 'run' ? Math.max(0, Math.ceil(RUN_S - st.t)) : null, cd: st.ph === 'pres' ? r2(Math.max(0, PRES_S - st.t)) : 0,
      P: st.ids.map(function (p) { var b = st.pl[p]; return [p, r2(b.x), r2(b.z), r2(b.y), r2(b.a), !b.on ? 0 : b.so > 0 ? 4 : b.bond ? 3 : b.air ? 2 : 1, r2(Math.min(1, b.cd / (C.roi === p ? ONDE_CD : BOND_CD))), b.score, b.pw, b.colle > 0 ? 1 : 0]; }),
      C: [C.roi, r2(C.x), r2(C.z), r2(C.y), r2(C.po), roi && roi.pr > 0 ? 1 : 0, eclaire(st) ? 1 : 0], L: [r2(l[0]), r2(l[1]), Math.ceil(st.lt)],
      B: st.bon.map(function (o) { return [o[0], r2(o[1]), r2(o[2]), o[3]]; }), ev: st.ev
    };
    if (st.ph === 'inter' || st.ph === 'fin') { var r = rangs(st); s.S = st.ids.map(function (p) { var b = st.pl[p]; return [p, r[p], b.score, b.vols, Math.round(b.roi)]; }); }
    Object.defineProperty(s, '_st', { value: st, enumerable: false }); // réservé aux robots de l'hôte, jamais envoyé
    return s;
  }

  /* ------------------------------ robots : carte des distances sur une grille ------------------------------ */
  var CASE = 0.5;
  function grille(st) {
    if (st.G) return st.G;
    var t = st.M, nx = Math.ceil(2 * t.X / CASE), nz = Math.ceil(2 * t.Z / CASE), h = [];
    for (var j = 0; j < nz; j++) for (var i = 0; i < nx; i++) {
      var x = -t.X + (i + 0.5) * CASE, z = -t.Z + (j + 0.5) * CASE, y = sol(t, x, z);
      if (t.b.some(function (q) { return q[4] > y + MARCHE && Math.abs(x - q[0]) < q[2] + 0.3 && Math.abs(z - q[1]) < q[3] + 0.3; })) y = -99;
      h.push(y);
    }
    return st.G = { nx: nx, nz: nz, h: h };
  }
  function cellule(st, x, z) { var g = grille(st); return borne(Math.floor((z + st.M.Z) / CASE), 0, g.nz - 1) * g.nx + borne(Math.floor((x + st.M.X) / CASE), 0, g.nx - 1); }
  function voisins(g, c) { var x = c % g.nx, z = (c - x) / g.nx, o = []; for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) if ((i || j) && x + i >= 0 && x + i < g.nx && z + j >= 0 && z + j < g.nz) o.push(c + i + j * g.nx); return o; }
  function sure(st, c) { var g = grille(st); if (g.h[c] >= 0) return c; var v = voisins(g, c).filter(function (k) { return g.h[k] >= 0; }); return v.length ? v[0] : c; }
  function distances(st, sources, max, avant) { // nombre de cases ; avant = dans le sens de la marche (monter est limité)
    var g = grille(st), d = new Array(g.h.length), f = [], i = 0; sources.forEach(function (c) { d[c] = 0; f.push(c); });
    while (i < f.length) { var c = f[i++]; if (d[c] >= max) continue; voisins(g, c).forEach(function (k) { if (d[k] !== undefined || g.h[k] < 0 || (g.h[c] >= 0 && (avant ? g.h[k] - g.h[c] : g.h[c] - g.h[k]) > MARCHE)) return; d[k] = d[c] + 1; f.push(k); }); }
    return { d: d, f: f };
  }
  function versCouronne(st) { var F = st.F.c; if (!F || st.T - F.T > 0.2 || F.T > st.T) { F = st.F.c = distances(st, [sure(st, cellule(st, st.C.x, st.C.z))], 999, false); F.T = st.T; } return F.d; }
  function point(st, c) { var g = grille(st), x = c % g.nx; return [-st.M.X + (x + 0.5) * CASE, -st.M.Z + ((c - x) / g.nx + 0.5) * CASE]; }
  function chemin(st, b, d) { // descend la carte des distances de quelques cases
    var g = grille(st), c = sure(st, cellule(st, b.x, b.z)), n = 0; if (d[c] === undefined) return null;
    while (n++ < 3 && d[c] > 0) { var m = c; voisins(g, c).forEach(function (k) { if (d[k] !== undefined && d[k] < d[m] && g.h[k] - g.h[c] <= MARCHE) m = k; }); if (m === c) break; c = m; }
    return point(st, c);
  }
  function fuite(st, b, chasse) { // case atteignable la plus sûre, avec un faible pour le projecteur
    var F = st.F.f; if (F && st.T - F.T < 0.22 && F.T <= st.T) return F.q;
    var g = grille(st), dc = distances(st, chasse.map(function (o) { return sure(st, cellule(st, o.x, o.z)); }), 60, true).d, moi = sure(st, cellule(st, b.x, b.z)), A = distances(st, [moi], 13, true), l = lumiere(st), best = moi, bs = -99, i;
    A.f.forEach(function (c) {
      var p = point(st, c), dan = Math.min(24, dc[c] === undefined ? 24 : dc[c]), ouv = voisins(g, c).filter(function (k) { return g.h[k] >= 0; }).length, s = dan - A.d[c] * 0.75 + ouv * 0.35 + (hyp(p[0] - l[0], p[1] - l[1]) < LUM_R - 0.4 ? 5 : 0);
      if (s > bs) { bs = s; best = c; }
    });
    // remonte de la case choisie vers moi pour obtenir le premier tronçon
    var c = best; for (i = 0; i < 40 && A.d[c] > 2; i++) { var m = c; voisins(g, c).forEach(function (k) { if (A.d[k] !== undefined && A.d[k] < A.d[m] && g.h[c] - g.h[k] <= MARCHE) m = k; }); if (m === c) break; c = m; }
    st.F.f = { T: st.T, q: point(st, c) }; return st.F.f.q;
  }
  var NIV = {
    facile: { agit: 0.4, bond: 0.2, port: 4, onde: 0.08, bruit: 0.6 },
    normal: { agit: 0.5, bond: 0.22, port: 3.4, onde: 0.18, bruit: 0.4 },
    fort: { agit: 0.6, bond: 0.25, port: 3.2, onde: 0.22, bruit: 0.3 }
  };
  function bot(s, pid, lv) {
    var st = s._st, b = st && st.pl[pid], L = NIV[lv] || NIV.normal, q, a;
    if (!b || !b.on || s.ph !== 'run' || b.so > 0 || Math.random() > L.agit) return null;
    var C = st.C, autres = st.ids.map(function (p) { return st.pl[p]; }).filter(function (o) { return o !== b && o.on; });
    if (C.roi === pid) {
      var pres1 = autres.filter(function (o) { return hyp(o.x - b.x, o.z - b.z) < ONDE_R - 0.3 && Math.abs(o.y - b.y) < 1.5; });
      if (b.cd <= 0 && b.lent <= 0 && b.pr <= 0.2 && pres1.length && Math.random() < L.onde) return { t: 'bt', id: 'act', d: 1 };
      q = autres.length ? fuite(st, b, autres) : lumiere(st);
      if (hyp(q[0] - b.x, q[1] - b.z) < 0.35) return { t: 'mv', x: 0, z: 0 };
    } else {
      var r = st.pl[C.roi], d = hyp(C.x - b.x, C.z - b.z);
      if (b.cd <= 0 && !b.air && d < L.port && Math.abs(C.y - b.y) < 1.2 && (!r || r.pr <= 0.25) && (r || d > 1.6) && Math.random() < L.bond) return { t: 'bt', id: 'act', d: 1 };
      var bo = null, bd = 4; st.bon.forEach(function (o) { var e = hyp(o[1] - b.x, o[2] - b.z); if (e < bd && d > 4) { bd = e; bo = o; } });
      if (bo && !st.M.sol) q = [bo[1], bo[2]];
      else if (d < 2.4 && Math.abs(C.y - b.y) < 0.4) q = [C.x + (r ? r.vx * 0.25 : 0), C.z + (r ? r.vz * 0.25 : 0)];
      else q = chemin(st, b, versCouronne(st)) || [C.x, C.z];
    }
    a = Math.atan2(q[0] - b.x, q[1] - b.z) + (Math.random() - 0.5) * L.bruit;
    return { t: 'mv', x: r2(Math.sin(a)), z: r2(Math.cos(a)) };
  }

  global.CouronneCore = { NIV: NIV, CARTES: CARTES, BONUS: BONUS, SPD: SPD, LUM_R: LUM_R, ONDE_R: ONDE_R, ONDE_CD: ONDE_CD, BOND_CD: BOND_CD, PROT_S: PROT_S, PRES_S: PRES_S, RUN_S: RUN_S, FINAL_S: FINAL_S, INTER_S: INTER_S, MORT_S: MORT_S, LOURD_S: LOURD_S, PTS_VOL: PTS_VOL,
    terrain: terrain, sol: sol, echelle: echelle, wrap: wrap, prendre: prendre, bonus: bonus, vitesse: vitesse, lumiere: lumiere, distances: distances, cellule: cellule, grille: grille, rangs: rangs,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
