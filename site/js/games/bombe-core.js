/* Bombe Minute (id: bombe) — règles pures : arènes, déplacement, bombes, manches, robots. Aucun DOM.
 * Des artificiers se disputent leur atelier : labyrinthe en grille, manches de moins d'une minute, dernier debout.
 *
 * Grille W × H (nombres impairs). Une case = 1 unité, centre de la case (c, r) en x = c, z = r. Indice i = r * W + c.
 *   plan(arene, W, H)   → décor fixe, identique partout (piliers, tapis, miroirs, portes, glace, tuyaux, départs)
 *   dyn                 → ce qui change : 0 vide, 1 caisse, 2 baril, 3 bloc tombé, 4 barricade
 *   monde(plan, dyn, t, bombes) → ce que lisent le déplacement, les explosions et les robots (hôte ET téléphone : prédiction)
 * Déplacement « sur rails » : un joueur est toujours au milieu d'un couloir, avec glissement automatique aux intersections.
 */
(function (global) {
  'use strict';
  var DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
  var STEP = 1 / 40, CD_S = 3.4, RES_S = 3.6, FLAME_S = 0.45, FREEZE_S = 1.5, INV_S = 1.4, PASS_S = 5;
  var ROUND_S = 54, SHRINK_AT = 25, RAIN_AT = 39, WARN_S = 1.3, GATE_S = 5, MAX_CAP = 5, MAX_RANGE = 6, MAX_TURBO = 4;
  var SPEED = 3.7, TURBO = 0.4, BELT = 1.35, ROLL = 6;
  // cases fixes
  var SOL = 0, PILIER = 1, TAPIS = 2, MIROIR = 3, PORTE = 4, GLACE = 5, TUYAU = 6;
  // types de bombes
  var K = { petard: 0, vrille: 1, toupie: 2, tele: 3, givre: 4, bouquet: 5, mine: 6, mini: 7, baril: 8 };
  var FUSE = [2.4, 2.4, 2.6, 9, 1.9, 2.4, 25, 1.7, 0.1];
  // objets à ramasser : 0-3 bonus immédiats, 4-12 pouvoirs (un seul à la fois, bouton « Pouvoir »)
  var ITEMS = [
    { id: 'petard', n: 'Pétard en plus', w: 16 }, { id: 'portee', n: 'Portée +1', w: 16 }, { id: 'turbo', n: 'Semelles turbo', w: 12 }, { id: 'bouclier', n: 'Bouclier', w: 7 },
    { id: 'vrille', n: 'Vrille', w: 7, ch: 2, k: K.vrille, d: 'traverse les caisses' },
    { id: 'toupie', n: 'Toupie', w: 8, ch: 3, k: K.toupie, d: 'roule tout droit, et se pousse' },
    { id: 'tele', n: 'Télécommande', c: 'Télé', w: 6, ch: 2, k: K.tele, d: 'explose quand tu rappuies' },
    { id: 'givre', n: 'Givre', w: 7, ch: 2, k: K.givre, d: 'gèle au lieu d’éliminer' },
    { id: 'bouquet', n: 'Bouquet', w: 7, ch: 2, k: K.bouquet, d: 'éclate en étoile' },
    { id: 'mine', n: 'Mine', w: 6, ch: 2, k: K.mine, d: 'invisible, saute sous les pieds' },
    { id: 'caisse', n: 'Barricade', c: 'Mur', w: 5, ch: 3, d: 'bouche le passage devant toi' },
    { id: 'passe', n: 'Passe-caisse', c: 'Passe', w: 5, ch: 1, d: 'traverse les caisses 5 s' },
    { id: 'saut', n: 'Saut éclair', c: 'Saut', w: 7, ch: 2, d: 'téléporte 3 cases devant toi' }
  ];
  var IT = {}; ITEMS.forEach(function (o, i) { IT[o.id] = i; });
  var ARENES = [
    { id: 'atelier', n: 'L’atelier', d: 'Les tapis roulants emportent tout, bombes comprises.' },
    { id: 'miroirs', n: 'La galerie des miroirs', d: 'Entre dans un miroir, ressors par son jumeau.' },
    { id: 'ecluses', n: 'Les écluses', d: 'Les portes s’ouvrent et se ferment à tour de rôle.' },
    { id: 'froid', n: 'La chambre froide', d: 'Ça glisse ! Et les bombes se poussent sur la glace.' },
    { id: 'tuyaux', n: 'La tuyauterie', d: 'Le feu qui entre dans un tuyau ressort par l’autre.' },
    { id: 'reserve', n: 'La réserve', d: 'Pousse les barils de poudre : tout saute en chaîne.' }
  ];
  function r2(x) { return Math.round(x * 100) / 100; }
  function rng(seed) { return global.Party3D ? global.Party3D.rng(seed) : Math.random; }
  function size(n) { return n <= 3 ? [9, 11] : n === 4 ? [9, 13] : n <= 6 ? [11, 13] : [11, 15]; }
  function arene(id) { for (var i = 0; i < ARENES.length; i++) if (ARENES[i].id === id) return ARENES[i]; return null; }

  /* ================================ décor fixe ================================ */
  var plans = {};
  function plan(ar, W, H) {
    var key = ar + W + 'x' + H; if (plans[key]) return plans[key];
    var N = W * H, s = [], dir = [], twin = [], grp = [], mc = (W - 1) / 2, mr = (H - 1) / 2, c, r;
    for (var i = 0; i < N; i++) { s.push(SOL); dir.push(-1); twin.push(-1); grp.push(0); }
    function at(a, b) { return b * W + a; }
    for (r = 1; r < H; r += 2) for (c = 1; c < W; c += 2) s[at(c, r)] = PILIER;
    function pair(kind, a, b) { s[a] = kind; s[b] = kind; twin[a] = b; twin[b] = a; }
    if (ar === 'atelier') {
      for (c = 2; c < W - 3; c++) { s[at(c, 2)] = TAPIS; dir[at(c, 2)] = 1; s[at(c + 1, H - 3)] = TAPIS; dir[at(c + 1, H - 3)] = 3; }
      for (r = 2; r < H - 3; r++) { s[at(W - 3, r)] = TAPIS; dir[at(W - 3, r)] = 2; s[at(2, r + 1)] = TAPIS; dir[at(2, r + 1)] = 0; }
    } else if (ar === 'miroirs') {
      pair(MIROIR, at(mc, 2), at(mc, H - 3)); pair(MIROIR, at(2, mr), at(W - 3, mr));
    } else if (ar === 'ecluses') {
      for (c = 1; c < W; c += 2) [4, H - 5].forEach(function (q) { s[at(c, q)] = PORTE; grp[at(c, q)] = 0; });
      for (r = 1; r < H; r += 2) [4, W - 5].forEach(function (q) { s[at(q, r)] = PORTE; grp[at(q, r)] = 1; });
    } else if (ar === 'froid') {
      for (r = 2; r <= H - 3; r++) for (c = 2; c <= W - 3; c++) if (s[at(c, r)] === SOL) s[at(c, r)] = GLACE;
    } else if (ar === 'tuyaux') {
      var tr = H < 13 ? 2 : 4; // sinon la case entre deux tuyaux serait murée
      pair(TUYAU, at(2, tr), at(W - 3, H - 1 - tr)); pair(TUYAU, at(W - 3, tr), at(2, H - 1 - tr));
    }
    var P = { ar: ar, W: W, H: H, N: N, s: s, dir: dir, twin: twin, grp: grp,
      starts: [at(0, 0), at(W - 1, H - 1), at(W - 1, 0), at(0, H - 1), at(0, mr), at(W - 1, mr), at(mc, 0), at(mc, H - 1)] };
    plans[key] = P; return P;
  }
  // portes : le groupe `open` est ouvert ; `warn` = bascule dans moins d'une seconde
  function gates(t) { var k = Math.floor(Math.max(0, t) / GATE_S); return { open: k % 2, warn: Math.max(0, t) - k * GATE_S > GATE_S - 1 }; }

  /* bombs : liste d'objets {k, x, z} (x, z = position) ; seules les mines ne bloquent pas */
  function monde(P, dyn, t, bombs) {
    var at = {};
    for (var i = 0; i < bombs.length; i++) { var b = bombs[i]; if (b.k !== K.mine) at[Math.round(b.z) * P.W + Math.round(b.x)] = b; }
    return { P: P, W: P.W, H: P.H, dyn: dyn, open: gates(t).open, bomb: at };
  }
  function cellOf(M, x, z) { return Math.round(z) * M.W + Math.round(x); }
  function fixed(M, i) { // obstacle qu'aucun pouvoir ne traverse
    var s = M.P.s[i]; return s === PILIER || s === TUYAU || (s === PORTE && M.P.grp[i] !== M.open) || M.dyn[i] === 3;
  }
  function passable(M, p, c, r) {
    if (c < 0 || r < 0 || c >= M.W || r >= M.H) return false;
    var i = r * M.W + c;
    if (fixed(M, i)) return false;
    var d = M.dyn[i]; if (d && !(p.pass > 0)) return false;
    if (M.bomb[i] && i !== cellOf(M, p.x, p.z) && !(p.on === i && p.onT > 0)) return false; // on = bombe que je viens de poser, un peu en avance
    return true;
  }

  /* ================================ déplacement (hôte + prédiction du téléphone) ================================
   * p = {x, z, d (direction 0-3), ix, iz, turbo, pass, fz (gelé), sl (glissade en cours ou -1)} */
  function advance(M, p, d, dist) {
    var alongX = d === 1 || d === 3, sg = d === 1 || d === 2 ? 1 : -1;
    var c = Math.round(p.x), r = Math.round(p.z), start = dist;
    var pos = alongX ? p.x : p.z, ctr = alongX ? c : r, perp = alongX ? p.z : p.x, pc = alongX ? r : c, off = perp - pc;
    if (passable(M, p, c + DX[d], r + DZ[d])) {
      if (Math.abs(off) > 1e-4) { var m = Math.min(Math.abs(off), dist); perp -= (off > 0 ? 1 : -1) * m; dist -= m; if (alongX) p.z = perp; else p.x = perp; }
      if (dist > 0) {
        pos += sg * dist; var nc = Math.round(pos), over = (pos - nc) * sg;
        if (over > 0) {
          var fc = alongX ? nc : c, fr = alongX ? r : nc;
          if (!passable(M, p, fc + DX[d], fr + DZ[d]) && nc !== ctr) { pos = nc; dist -= over; }
        }
        if (alongX) p.x = pos; else p.z = pos;
      }
      p.d = d; return start;
    }
    // bloqué : finir jusqu'au centre de la case, puis glisser vers le couloir ouvert le plus proche
    var oa = (pos - ctr) * sg;
    if (oa < -1e-4) { var q = Math.min(-oa, dist); pos += sg * q; if (alongX) p.x = pos; else p.z = pos; p.d = d; return q; }
    if (oa > 1e-4) { var q2 = Math.min(oa, dist); pos -= sg * q2; if (alongX) p.x = pos; else p.z = pos; return q2; }
    var tries = [], pd = p.d;
    if (pd >= 0 && (pd % 2) !== (d % 2)) { var ps = pd === 1 || pd === 2 ? 1 : -1; if (off * ps > -0.45 && Math.abs(off) > 0.02) tries.push(ps); }
    if (Math.abs(off) > 0.02) tries.push(off > 0 ? 1 : -1);
    for (var k = 0; k < tries.length; k++) {
      var s = tries[k], sc = alongX ? c : c + s, sr = alongX ? r + s : r;
      if (passable(M, p, sc, sr) && passable(M, p, sc + DX[d], sr + DZ[d])) {
        var go = Math.min(Math.abs(pc + s - perp), dist); perp += s * go; if (alongX) p.z = perp; else p.x = perp;
        return go;
      }
    }
    return 0;
  }
  function wantDirs(p) {
    var ax = Math.abs(p.ix), az = Math.abs(p.iz);
    if (Math.max(ax, az) < 0.25) return [-1, -1];
    var dx = p.ix > 0 ? 1 : 3, dz = p.iz > 0 ? 2 : 0, horiz = ax > az;
    // un pouce n'est jamais parfaitement droit : on garde l'axe en cours tant que l'écart est faible
    if (p.d >= 0 && Math.abs(ax - az) < 0.15) horiz = p.d % 2 === 1;
    return horiz ? [dx, az > 0.38 ? dz : -1] : [dz, ax > 0.38 ? dx : -1];
  }
  function moveSpeed(p) { return SPEED + TURBO * (p.turbo || 0); }
  function stepMove(M, p, dt) {
    var x0 = p.x, z0 = p.z;
    if (p.fz > 0) { p.mv = false; return; }
    var i = cellOf(M, p.x, p.z), kind = M.P.s[i], w = wantDirs(p), d = w[0], d2 = w[1], dist = moveSpeed(p) * dt;
    if (kind === GLACE && !(M.dyn[i] === 3)) {
      dist *= 1.2;
      var c = Math.round(p.x), r = Math.round(p.z), centered = Math.abs(p.x - c) + Math.abs(p.z - r) < dist * 0.75;
      if (p.sl >= 0 && d !== (p.sl + 2) % 4) {
        if (!centered) { d = p.sl; d2 = -1; }
        else if (d < 0 || !passable(M, p, c + DX[d], r + DZ[d])) d = passable(M, p, c + DX[p.sl], r + DZ[p.sl]) ? p.sl : d;
      }
    }
    if (d >= 0) {
      var used = advance(M, p, d, dist);
      if (used < dist * 0.5 && d2 >= 0) advance(M, p, d2, dist - used);
    }
    if (kind === TAPIS && M.dyn[i] !== 3) {
      var bd = M.P.dir[i], keep = p.d; advance(M, p, bd, BELT * dt); p.d = d >= 0 ? keep : p.d;
    }
    var mx = p.x - x0, mz = p.z - z0, l = Math.abs(mx) + Math.abs(mz);
    p.mv = l > 1e-4;
    p.sl = p.mv && d >= 0 && M.P.s[cellOf(M, p.x, p.z)] === GLACE ? (Math.abs(mx) > Math.abs(mz) ? (mx > 0 ? 1 : 3) : (mz > 0 ? 2 : 0)) : -1;
  }

  /* ================================ explosions ================================
   * blast(M, k, i, range) → { cells: [indices touchés], tips } ; ne modifie rien (aussi utilisé pour montrer le danger). */
  function blast(M, k, i, range) {
    var out = [i], seen = {}, relay = {}; seen[i] = 1;
    function add(j) { if (!seen[j]) { seen[j] = 1; out.push(j); } }
    function ray(from, d, n, pierce) { // renvoie la dernière case atteinte
      var c = from % M.W, r = (from - c) / M.W, last = from;
      for (var q = 1; q <= n; q++) {
        c += DX[d]; r += DZ[d]; if (c < 0 || r < 0 || c >= M.W || r >= M.H) break;
        var j = r * M.W + c;
        if (M.P.s[j] === TUYAU && M.dyn[j] !== 3) { if (!relay[j]) { var tw = M.P.twin[j]; relay[j] = 1; relay[tw] = 1; if (M.dyn[tw] !== 3) for (var e = 0; e < 4; e++) ray(tw, e, 2, false); } break; }
        if (fixed(M, j)) break;
        add(j); last = j;
        if (M.dyn[j] && !(pierce && M.dyn[j] !== 2)) break;
      }
      return last;
    }
    var n = k === K.mine || k === K.mini ? Math.min(range, 1) : k === K.bouquet ? 2 : k === K.baril ? 2 : range;
    var tips = [];
    for (var d = 0; d < 4; d++) tips.push(ray(i, d, n, k === K.vrille));
    if (k === K.bouquet) tips.forEach(function (t) { if (t !== i && !M.dyn[t]) for (var e = 0; e < 4; e++) ray(t, e, 1, false); });
    return out;
  }

  /* temps avant danger pour chaque case (Infinity = sûr), réactions en chaîne comprises.
   * bombs : [{k, x, z, fuse, range}] ; flames : [cases] ; warns : [[case, t]] */
  function dangerMap(M, bombs, flames, warns, extra) {
    var N = M.P.N, t = new Array(N), i, j, B = [];
    for (i = 0; i < N; i++) t[i] = Infinity;
    for (i = 0; i < bombs.length + (extra ? 1 : 0); i++) {
      var b = i < bombs.length ? bombs[i] : extra;
      if (b.k === K.mine && !(b.fuse < 2)) { B.push({ t: 0.35, cells: [cellOf(M, b.x, b.z)], at: -1 }); continue; }
      var at = cellOf(M, b.x, b.z);
      if (b.rolling >= 0) { // toupie en mouvement : on surveille tout le couloir devant elle
        var c = at % M.W, r = (at - c) / M.W, path = [at];
        for (j = 0; j < 12; j++) { c += DX[b.rolling]; r += DZ[b.rolling]; if (c < 0 || r < 0 || c >= M.W || r >= M.H) break; var nx = r * M.W + c; if (fixed(M, nx) || M.dyn[nx] || M.bomb[nx]) break; path.push(nx); }
        B.push({ t: 0.7, cells: path.concat(blast(M, b.k, path[path.length - 1], b.range)), at: at }); continue;
      }
      B.push({ t: b.fuse, cells: blast(M, b.k, at, b.range), at: at });
    }
    for (var pass = 0, ch = true; ch && pass < 6; pass++) {
      ch = false;
      for (i = 0; i < B.length; i++) for (j = 0; j < B.length; j++) if (i !== j && B[j].at >= 0 && B[j].t > B[i].t + 0.08 && B[i].cells.indexOf(B[j].at) >= 0) { B[j].t = B[i].t + 0.07; ch = true; }
    }
    B.forEach(function (o) { o.cells.forEach(function (q) { if (o.t < t[q]) t[q] = o.t; }); });
    (flames || []).forEach(function (q) { t[q] = 0; });
    (warns || []).forEach(function (w) { if (w[1] < t[w[0]]) t[w[0]] = w[1]; });
    return t;
  }

  /* ================================ partie ================================ */
  function hostInit(players, opts) {
    opts = opts || {};
    var ids = players.map(function (p) { return p.pid; }), n = ids.length;
    var nr = opts.manches === 'court' ? 2 : (n <= 3 ? 5 : 4) + (opts.manches === 'long' ? 3 : 0);
    var st = { ids: ids, n: n, T: 0, ph: 'cd', t: 0, acc: 0, rd: -1, nr: nr, fixe: arene(opts.arene) ? opts.arene : null, bonus: opts.bonus || 'normal',
      seed: opts.seed || Math.floor(Math.random() * 1e9) + 1, pl: {}, gone: {}, ev: [], evn: 0, uid: 0, done: false, hist: [], bag: [] };
    st.rnd = rng(st.seed);
    ids.forEach(function (pid, i) { st.pl[pid] = { pid: pid, i: i, sc: 0, wins: 0, ko: 0, ix: 0, iz: 0 }; });
    newRound(st);
    return st;
  }
  function active(st) { return st.ids.filter(function (pid) { return !st.gone[pid]; }); }
  function alive(st) { return st.ids.filter(function (pid) { return !st.gone[pid] && st.pl[pid].al; }); }
  function shuffle(st, a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(st.rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function newRound(st) {
    st.rd++; st.ph = 'cd'; st.t = 0; st.acc = 0;
    if (!st.bag.length) st.bag = shuffle(st, ARENES.map(function (a) { return a.id; }));
    var ar = st.fixe || st.bag.pop(), who = active(st), sz = size(Math.max(2, who.length));
    st.ar = ar; st.P = plan(ar, sz[0], sz[1]);
    var P = st.P, W = P.W, H = P.H, N = P.N, dyn = [], i;
    for (i = 0; i < N; i++) dyn.push(0);
    // caisses : tirage symétrique (4 quarts identiques) pour que tous les coins se valent
    var free = {}, starts = P.starts.slice(0, who.length > 4 ? 8 : 4);
    starts.forEach(function (s) { var sc = s % W, sr = (s - sc) / W; for (var q = 0; q < N; q++) { var qc = q % W, qr = (q - qc) / W; if (Math.abs(qc - sc) + Math.abs(qr - sr) <= 2) free[q] = 1; } });
    var dens = who.length <= 3 ? 0.46 : 0.52, barrels = 0;
    for (var r = 0; r <= (H - 1) / 2; r++) for (var c = 0; c <= (W - 1) / 2; c++) {
      var grp = [r * W + c, r * W + W - 1 - c, (H - 1 - r) * W + c, (H - 1 - r) * W + W - 1 - c], k = P.s[grp[0]];
      if (k !== SOL && k !== GLACE) continue;
      if (grp.some(function (g) { return free[g]; })) continue;
      var roll = st.rnd(), v = 0;
      if (ar === 'reserve' && roll < 0.2) { v = 2; barrels++; } else if (roll < (k === GLACE ? 0.24 : dens + (ar === 'reserve' ? 0.12 : 0))) v = 1;
      grp.forEach(function (g) { dyn[g] = v; });
    }
    if (ar === 'reserve' && !barrels) [2 * W + 4, 2 * W + W - 5, (H - 3) * W + 4, (H - 3) * W + W - 5].forEach(function (g) { dyn[g] = 2; });
    st.dyn = dyn; st.bombs = []; st.flames = []; st.items = {}; st.warn = []; st.queue = []; st.born = {}; st.deaths = []; st.res = null; st.gate = 0;
    st.shrinkAt = Math.max(16, SHRINK_AT - 2 * st.rd); st.rainAt = Math.max(30, RAIN_AT - 2 * st.rd); st.rainT = 0; st.dropT = 9; st.tEnd = ROUND_S;
    // ordre de fermeture : anneaux extérieurs, deux cases opposées à la fois
    var order = [], rings = (W - 5) / 2;
    for (var g2 = 0; g2 < rings; g2++) {
      var ring = [], x0 = g2, z0 = g2, x1 = W - 1 - g2, z1 = H - 1 - g2, x, z;
      for (x = x0; x < x1; x++) ring.push(z0 * W + x);
      for (z = z0; z < z1; z++) ring.push(z * W + x1);
      for (x = x1; x > x0; x--) ring.push(z1 * W + x);
      for (z = z1; z > z0; z--) ring.push(z * W + x0);
      for (i = 0; i < ring.length / 2; i++) order.push([ring[i], ring[i + ring.length / 2]]);
    }
    st.close = order; st.closeI = 0; st.closeDt = 21 / order.length;
    // pouvoir de départ, le même pour tous
    var pw = 4 + Math.floor(st.rnd() * 9); st.startPw = pw;
    var place = shuffle(st, P.starts.slice(0, who.length <= 4 ? 4 : 8));
    if (who.length === 2) { place = P.starts.slice(0, 2); if (st.rnd() < 0.5) place.reverse(); }
    who.forEach(function (pid, j) {
      var p = st.pl[pid], s = place[j], c2 = s % W, r2_ = (s - c2) / W;
      p.x = c2; p.z = r2_; p.d = r2_ < (H - 1) / 2 ? 2 : 0; p.al = true; p.cap = 2; p.range = 2; p.turbo = 0; p.sh = 0; p.pass = 0; p.fz = 0; p.sl = -1; p.inv = 0;
      p.pw = pw; p.ch = Math.min(2, ITEMS[pw].ch); p.tp = -1; p.wantB = -1; p.wantP = false; p.on = -1; p.onT = 0; p.ed = 0; p.ecd = 0; p.ghost = 0; p.mv = false; p.rk = 0; p.ko0 = p.ko; p.gain = 0; p.push = 0;
    });
    st.who = who; st.n0 = who.length;
  }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); while (st.ev.length > 12) st.ev.shift(); }
  function world(st) { return monde(st.P, st.dyn, st.t, st.bombs); }
  function addBomb(st, k, i, range, pid, o) {
    var c = i % st.P.W, b = { id: ++st.uid, k: k, x: c, z: (i - c) / st.P.W, fuse: FUSE[k], range: range, o: pid, roll: -1, age: 0 };
    if (o) for (var q in o) b[q] = o[q];
    st.bombs.push(b); return b;
  }
  function bombFree(st, M, i) { return i >= 0 && i < M.P.N && !fixed(M, i) && !M.dyn[i] && !M.bomb[i] && !st.bombs.some(function (b) { return b.k === K.mine && cellOf(M, b.x, b.z) === i; }); }
  function liveCount(st, pid) { var n = 0; st.bombs.forEach(function (b) { if (b.o === pid && b.k === K.petard) n++; }); return n; }

  function putBomb(st, p, want) {
    var M = world(st), i = cellOf(M, p.x, p.z);
    // le téléphone voit son personnage un peu en avance : on accepte la case voisine qu'il annonce
    if (want >= 0 && want < M.P.N && want !== i) { var c = want % M.W, r = (want - c) / M.W; if (Math.abs(c - p.x) + Math.abs(r - p.z) <= 1.05 && bombFree(st, M, want)) i = want; }
    if (liveCount(st, p.pid) >= p.cap || !bombFree(st, M, i)) { event(st, ['non', p.i]); return false; }
    addBomb(st, K.petard, i, p.range, p.pid); event(st, ['pose', p.i]);
    if (i !== cellOf(M, p.x, p.z)) { p.on = i; p.onT = 0.45; }
    return true;
  }
  function usePower(st, p) {
    var M = world(st), it = ITEMS[p.pw], i = cellOf(M, p.x, p.z), c = Math.round(p.x), r = Math.round(p.z), k, j;
    // une télécommandée est posée : le bouton la déclenche
    var tb = st.bombs.filter(function (b) { return b.k === K.tele && b.o === p.pid; })[0];
    if (tb) { tb.fuse = Math.min(tb.fuse, 0.02); event(st, ['clic', p.i]); return true; }
    if (!it || p.pw < 4 || p.ch <= 0) { event(st, ['non', p.i]); return false; }
    var ok = false;
    if (it.k !== undefined) {
      if (bombFree(st, M, i)) {
        var b = addBomb(st, it.k, i, it.k === K.vrille ? p.range + 2 : it.k === K.toupie ? Math.max(2, p.range) : p.range, p.pid);
        if (it.k === K.toupie) { b.roll = p.d; b.spd = ROLL; }
        ok = true;
      }
    } else if (it.id === 'caisse') {
      var nc = c + DX[p.d], nr = r + DZ[p.d]; j = nr * M.W + nc;
      if (nc >= 0 && nr >= 0 && nc < M.W && nr < M.H && bombFree(st, M, j) && !occupied(st, M, j) && st.P.s[j] !== MIROIR) { st.dyn[j] = 4; delete st.items[j]; event(st, ['mur', j]); ok = true; }
    } else if (it.id === 'passe') { p.pass = PASS_S; ok = true; } else if (it.id === 'saut') {
      for (k = 3; k > 0 && !ok; k--) {
        var tc = c + DX[p.d] * k, tr = r + DZ[p.d] * k; j = tr * M.W + tc;
        if (tc >= 0 && tr >= 0 && tc < M.W && tr < M.H && !fixed(M, j) && !M.dyn[j] && !M.bomb[j]) { event(st, ['saut', p.i, i, j]); p.x = tc; p.z = tr; p.sl = -1; p.tp = j; ok = true; }
      }
    }
    if (!ok) { event(st, ['non', p.i]); return false; }
    p.ch--; event(st, ['pw', p.i, p.pw]);
    if (p.ch <= 0 && it.id !== 'tele') p.pw = 0;
    return true;
  }
  function occupied(st, M, j) { return alive(st).some(function (pid) { var p = st.pl[pid]; return cellOf(M, p.x, p.z) === j; }); }

  function explode(st, b) {
    var M = world(st), i = cellOf(M, b.x, b.z), cells = blast(M, b.k, i, b.range), k = st.bombs.indexOf(b);
    if (k >= 0) st.bombs.splice(k, 1);
    var fl = { id: ++st.uid, k: b.k, o: b.o, age: 0, cells: cells, cold: b.k === K.givre };
    st.flames.push(fl);
    cells.forEach(function (j) {
      var d = st.dyn[j];
      if (d === 1 || d === 4) { st.dyn[j] = 0; event(st, ['caisse', j]); if (d === 1) maybeDrop(st, j); }
      else if (d === 2) { st.dyn[j] = 0; st.queue.push({ t: 0.12, i: j, o: b.o }); }
      else if (st.items[j] !== undefined && !(st.born[j] > st.T - 0.6)) delete st.items[j];
      st.bombs.forEach(function (q) { if (cellOf(M, q.x, q.z) === j) q.fuse = Math.min(q.fuse, 0.07); });
    });
  }
  function drawItem(st) {
    var tot = 0, x; ITEMS.forEach(function (o) { tot += o.w; }); x = st.rnd() * tot;
    for (var i = 0; i < ITEMS.length; i++) { x -= ITEMS[i].w; if (x <= 0) return i; }
    return 0;
  }
  function maybeDrop(st, j) { if (st.rnd() < (st.bonus === 'beaucoup' ? 0.9 : st.bonus === 'rare' ? 0.25 : 0.55)) { st.items[j] = drawItem(st); st.born[j] = st.T; } }
  function hit(st, p, by, cold, crush) {
    if (!p.al || p.inv > 0) return;
    if (cold) { if (p.fz <= 0) { p.fz = FREEZE_S; p.inv = 0; p.cold = st.T; event(st, ['gel', p.i]); } return; }
    if (p.sh > 0) { p.sh = 0; p.inv = INV_S; event(st, ['bouc', p.i]); if (crush) nudge(st, p); return; }
    p.al = false; p.pass = 0; p.fz = 0; p.killer = by && by !== p.pid && st.pl[by] ? by : null;
    st.deaths.push(p.pid); p.gd = 1.1; p.dx = p.x; p.dz = p.z;
    if (p.killer && !st.gone[p.killer]) st.pl[p.killer].ko++;
    event(st, ['mort', p.i, r2(p.x), r2(p.z), p.killer ? st.pl[p.killer].i : -1, crush ? 1 : 0]);
  }
  // pousse un joueur hors d'une case devenue solide, vers la case libre la plus proche
  function nudge(st, p) {
    var M = world(st), i = cellOf(M, p.x, p.z), seen = {}, q = [i]; seen[i] = 1;
    while (q.length) {
      var j = q.shift(), c = j % M.W, r = (j - c) / M.W;
      if (j !== i && !fixed(M, j) && !M.dyn[j] && !M.bomb[j]) { p.x = c; p.z = r; p.sl = -1; p.tp = j; event(st, ['saut', p.i, i, j]); return true; }
      for (var d = 0; d < 4; d++) { var a = c + DX[d], b = r + DZ[d], n = b * M.W + a; if (a >= 0 && b >= 0 && a < M.W && b < M.H && !seen[n]) { seen[n] = 1; q.push(n); } }
    }
    return false;
  }

  /* bord de l'arène : les éliminés marchent sur le mur d'enceinte et lancent de petits pétards */
  function edgeLen(P) { return 2 * (P.W + 1) + 2 * (P.H + 1); }
  function edgePos(P, s) {
    var a = P.W + 1, b = P.H + 1, L = 2 * (a + b); s = ((s % L) + L) % L;
    if (s < a) return { x: -1 + s, z: -1, d: 2, tx: 1, tz: 0 };
    s -= a; if (s < b) return { x: P.W, z: -1 + s, d: 3, tx: 0, tz: 1 };
    s -= b; if (s < a) return { x: P.W - s, z: P.H, d: 0, tx: -1, tz: 0 };
    s -= a; return { x: -1, z: P.H - s, d: 1, tx: 0, tz: -1 };
  }
  function edgeNear(P, x, z) { var best = 0, bd = 1e9; for (var s = 0; s < edgeLen(P); s += 0.5) { var e = edgePos(P, s), d = (e.x - x) * (e.x - x) + (e.z - z) * (e.z - z); if (d < bd) { bd = d; best = s; } } return best; }
  function edgeTarget(st, M, s) { // case visée par un lancer depuis le bord
    var e = edgePos(st.P, s), c = Math.round(Math.max(0, Math.min(M.W - 1, e.x))), r = Math.round(Math.max(0, Math.min(M.H - 1, e.z))), k = 0, best = -1, bs = -1e9;
    if (e.x < 0 || e.x >= M.W) c = e.x < 0 ? 0 : M.W - 1; if (e.z < 0 || e.z >= M.H) r = e.z < 0 ? 0 : M.H - 1;
    for (; k < 7 && c >= 0 && r >= 0 && c < M.W && r < M.H; k++, c += DX[e.d], r += DZ[e.d]) {
      var j = r * M.W + c; if (fixed(M, j) || M.dyn[j] || M.bomb[j]) continue;
      var v = -Math.abs(k - 3);
      alive(st).forEach(function (pid) { var p = st.pl[pid], dd = Math.abs(p.x - c) + Math.abs(p.z - r); if (dd <= 1.4) v = Math.max(v, 20 - dd * 4 - k * 0.1); });
      if (v > bs) { bs = v; best = j; }
    }
    return best;
  }
  function edgeCd(st) { return 3 + 0.35 * Math.max(0, st.n0 - alive(st).length - 1); }

  /* ------------------------------ un pas de simulation ------------------------------ */
  function step(st, dt) {
    st.t += dt;
    var P = st.P, W = P.W, M = world(st), i, j, g = gates(st.t);
    // portes : tout ce qui se trouve dans l'embrasure est poussé, les bombes sautent
    if (st.ar === 'ecluses' && g.open !== st.gate) {
      st.gate = g.open; event(st, ['porte']);
      alive(st).forEach(function (pid) { var p = st.pl[pid]; if (fixed(M, cellOf(M, p.x, p.z))) nudge(st, p); });
      st.bombs.forEach(function (b) { if (fixed(M, cellOf(M, b.x, b.z))) b.fuse = Math.min(b.fuse, 0.05); });
    }
    // joueurs
    st.who.forEach(function (pid) {
      if (st.gone[pid]) return;
      var p = st.pl[pid];
      if (!p.al) { stepEdge(st, p, dt); return; }
      p.onT = Math.max(0, (p.onT || 0) - dt); p.inv = Math.max(0, p.inv - dt); var wasFz = p.fz; p.fz = Math.max(0, p.fz - dt); if (wasFz > 0 && p.fz <= 0) p.inv = 0.35;
      if (p.pass > 0) {
        p.pass = Math.max(0, p.pass - dt);
        if (!p.pass) { j = cellOf(M, p.x, p.z); if (st.dyn[j] === 1 || st.dyn[j] === 4) { st.dyn[j] = 0; event(st, ['caisse', j]); } else if (st.dyn[j] === 2) nudge(st, p); }
      }
      if (p.fz <= 0) {
        if (p.wantB !== -1) { putBomb(st, p, p.wantB); M = world(st); }
        if (p.wantP) { usePower(st, p); M = world(st); }
      }
      p.wantB = -1; p.wantP = false;
      stepMove(M, p, dt);
      pushThings(st, M, p, dt);
      i = cellOf(M, p.x, p.z);
      if (p.tp >= 0 && p.tp !== i) p.tp = -1;
      if (P.s[i] === MIROIR && st.dyn[i] !== 3 && p.tp < 0 && Math.abs(p.x - i % W) + Math.abs(p.z - Math.floor(i / W)) < 0.18) {
        var tw = P.twin[i];
        if (st.dyn[tw] !== 3) { p.x = tw % W; p.z = Math.floor(tw / W); p.tp = tw; event(st, ['miroir', p.i, i, tw]); i = tw; }
      }
      if (st.items[i] !== undefined) pick(st, p, i);
    });
    stepBombs(st, dt);
    // barils touchés
    for (i = st.queue.length - 1; i >= 0; i--) { var q = st.queue[i]; q.t -= dt; if (q.t <= 0) { st.queue.splice(i, 1); explode(st, { k: K.baril, x: q.i % W, z: Math.floor(q.i / W), range: 2, o: q.o }); } }
    // flammes
    for (i = st.flames.length - 1; i >= 0; i--) {
      var f = st.flames[i]; f.age += dt; if (f.age >= FLAME_S) { st.flames.splice(i, 1); continue; }
      st.who.forEach(function (pid) { var p = st.pl[pid]; if (!st.gone[pid] && p.al && f.cells.indexOf(cellOf(M, p.x, p.z)) >= 0) hit(st, p, f.o, f.cold); });
    }
    // caisse surprise livrée en cours de manche
    st.dropT -= dt;
    if (st.dropT <= 0 && st.bonus !== 'rare') { st.dropT = st.bonus === 'beaucoup' ? 2.5 : 5; j = freeCell(st); if (j >= 0) { st.items[j] = drawItem(st); st.born[j] = st.T; event(st, ['livre', j]); } }
    // les murs se referment
    while (st.closeI < st.close.length && st.t >= st.shrinkAt + st.closeI * st.closeDt) { if (!st.closeI) event(st, ['murs']); st.close[st.closeI++].forEach(function (c) { st.warn.push({ i: c, t: WARN_S }); }); }
    for (i = st.warn.length - 1; i >= 0; i--) { st.warn[i].t -= dt; if (st.warn[i].t <= 0) { j = st.warn[i].i; st.warn.splice(i, 1); fall(st, j); } }
    // bouquet final : pluie de pétards
    if (st.t >= st.rainAt) {
      if (!st.rainOn) { st.rainOn = true; event(st, ['pluie']); }
      st.rainT -= dt;
      if (st.rainT <= 0) {
        var late = (st.t - st.rainAt) / 12; st.rainT = Math.max(0.3, 1.1 - late * 0.75);
        j = freeCell(st); if (j >= 0) addBomb(st, late > 0.6 && st.rnd() < 0.5 ? K.petard : K.mini, j, late > 0.6 ? 3 : 1, null, { fuse: 1.7, sky: 1 });
      }
    } else st.rainOn = false;
  }
  function freeCell(st) {
    var M = world(st), L = [];
    for (var i = 0; i < M.P.N; i++) if (bombFree(st, M, i) && st.items[i] === undefined && M.P.s[i] !== MIROIR && !occupied(st, M, i) && !st.warn.some(function (w) { return w.i === i; })) L.push(i);
    return L.length ? L[Math.floor(st.rnd() * L.length)] : -1;
  }
  function fall(st, j) {
    var M = world(st); st.dyn[j] = 3; delete st.items[j]; event(st, ['bloc', j]);
    st.bombs = st.bombs.filter(function (b) { return cellOf(M, b.x, b.z) !== j; });
    alive(st).forEach(function (pid) { var p = st.pl[pid]; if (cellOf(M, p.x, p.z) === j) { if (p.inv > 0) nudge(st, p); else hit(st, p, null, false, true); } });
  }
  function pick(st, p, i) {
    var t = st.items[i], it = ITEMS[t]; delete st.items[i];
    if (t === 0) p.cap = Math.min(MAX_CAP, p.cap + 1); else if (t === 1) p.range = Math.min(MAX_RANGE, p.range + 1); else if (t === 2) p.turbo = Math.min(MAX_TURBO, p.turbo + 1); else if (t === 3) p.sh = 1;
    else if (p.pw === t) p.ch = Math.min(4, p.ch + it.ch); else { p.pw = t; p.ch = it.ch; }
    event(st, ['obj', p.i, i, t]);
  }
  // pousser une toupie, un baril, ou n'importe quelle bombe posée sur la glace
  function pushThings(st, M, p, dt) {
    var w = wantDirs(p)[0]; if (w < 0 || p.fz > 0) { p.push = 0; return; }
    var c = Math.round(p.x), r = Math.round(p.z), a = c + DX[w], b = r + DZ[w], j = b * M.W + a;
    if (a < 0 || b < 0 || a >= M.W || b >= M.H || Math.abs(p.x - c) + Math.abs(p.z - r) > 0.06) { p.push = 0; return; }
    var bo = M.bomb[j];
    if (bo && bo.roll < 0 && (bo.k === K.toupie || M.P.s[j] === GLACE)) {
      p.push += dt; if (p.push > 0.08) { bo.roll = w; bo.spd = bo.k === K.toupie ? ROLL : 4.6; bo.pushed = p.pid; p.push = 0; event(st, ['pousse', p.i]); }
      return;
    }
    if (st.dyn[j] === 2) {
      p.push += dt;
      var a2 = a + DX[w], b2 = b + DZ[w], j2 = b2 * M.W + a2;
      if (p.push > 0.22 && a2 >= 0 && b2 >= 0 && a2 < M.W && b2 < M.H && bombFree(st, M, j2) && !occupied(st, M, j2) && M.P.s[j2] === SOL) { st.dyn[j] = 0; st.dyn[j2] = 2; delete st.items[j2]; p.push = 0; event(st, ['baril', j, j2]); }
      return;
    }
    p.push = 0;
  }
  function stepBombs(st, dt) {
    var M = world(st), W = M.W, L = st.bombs.slice();
    L.forEach(function (b) {
      if (st.bombs.indexOf(b) < 0) return;
      b.age += dt;
      var i = cellOf(M, b.x, b.z), d = b.roll, sp = b.spd || ROLL;
      if (b.k === K.mine) {
        if (b.trig) { b.fuse -= dt; if (b.fuse <= 0) { explode(st, b); return; } }
        else if (b.age > 1 && alive(st).some(function (pid) { var p = st.pl[pid]; return pid !== b.o && cellOf(M, p.x, p.z) === i; })) { b.trig = true; b.fuse = 0.28; event(st, ['mine', i]); }
        else if (b.age > FUSE[K.mine]) { st.bombs.splice(st.bombs.indexOf(b), 1); }
        else if (b.fuse < 1) { explode(st, b); }
        return;
      }
      if (d < 0 && M.P.s[i] === TAPIS && st.dyn[i] !== 3) { d = M.P.dir[i]; sp = BELT; }
      else if (d < 0) { // rattrape le milieu de la case
        var ox = Math.round(b.x) - b.x, oz = Math.round(b.z) - b.z, mm = BELT * dt; b.x += Math.max(-mm, Math.min(mm, ox)); b.z += Math.max(-mm, Math.min(mm, oz));
      }
      if (d >= 0) {
        var c = Math.round(b.x), r = Math.round(b.z), a = c + DX[d], q = r + DZ[d], j = q * W + a;
        // recentrage sur l'axe perpendiculaire (virage d'un tapis)
        var perp = d % 2 ? b.z - r : b.x - c, dist = sp * dt;
        if (Math.abs(perp) > 1e-4) { var mv = Math.min(Math.abs(perp), dist); if (d % 2) b.z -= (perp > 0 ? 1 : -1) * mv; else b.x -= (perp > 0 ? 1 : -1) * mv; dist -= mv; }
        var ok = a >= 0 && q >= 0 && a < W && q < M.H && !fixed(M, j) && !st.dyn[j] && (!M.bomb[j] || M.bomb[j] === b) && !(b.roll >= 0 && occupied(st, M, j));
        var along = ((d % 2 ? b.x - c : b.z - r)) * (d === 1 || d === 2 ? 1 : -1);
        if (ok || along < -1e-4) {
          var go = ok ? dist : Math.min(dist, -along); b.x += DX[d] * go; b.z += DZ[d] * go;
          var ni = cellOf(M, b.x, b.z); if (ni !== i) { if (M.bomb[i] === b) delete M.bomb[i]; M.bomb[ni] = b; if (M.P.s[ni] === MIROIR && b.roll >= 0 && !b.tpd) { var tw = M.P.twin[ni]; if (st.dyn[tw] !== 3 && !M.bomb[tw]) { delete M.bomb[ni]; M.bomb[tw] = b; b.x = tw % W; b.z = Math.floor(tw / W); b.tpd = 1; } } }
        } else {
          b.x = c + (d % 2 ? 0 : b.x - c); b.z = r + (d % 2 ? b.z - r : 0);
          if (b.roll >= 0) { b.roll = -1; b.tpd = 0; if (b.k === K.toupie) b.fuse = Math.min(b.fuse, 0.85); }
        }
      }
      b.fuse -= dt; if (b.fuse <= 0) { explode(st, b); M = world(st); }
    });
  }
  function stepEdge(st, p, dt) {
    if (p.gd > 0) { p.gd -= dt; if (p.gd <= 0) { p.ed = edgeNear(st.P, p.x, p.z); p.ecd = 1; } return; }
    p.ecd = Math.max(0, p.ecd - dt);
    var f = edgePos(st.P, p.ed + 0.02), b = edgePos(st.P, p.ed - 0.02), pf = p.ix * f.tx + p.iz * f.tz, pb = -(p.ix * b.tx + p.iz * b.tz), v = 0;
    if (pf > 0.3 && pf >= pb) v = 1; else if (pb > 0.3) v = -1;
    p.ed += v * 5.2 * dt; var L = edgeLen(st.P); p.ed = ((p.ed % L) + L) % L;
    var e = edgePos(st.P, p.ed); p.x = e.x; p.z = e.z; p.mv = v !== 0; if (v) p.ea = Math.atan2(v * e.tx, v * e.tz); else p.ea = Math.atan2(DX[e.d], DZ[e.d]);
    if ((p.wantB !== -1 || p.wantP) && p.ecd <= 0) {
      var M = world(st), j = edgeTarget(st, M, p.ed);
      if (j >= 0) { addBomb(st, K.mini, j, 1, p.pid, { fuse: 1.7, sky: 2, fx: r2(p.x), fz2: r2(p.z) }); p.ecd = edgeCd(st); event(st, ['lance', p.i]); }
    }
    p.wantB = -1; p.wantP = false;
  }

  /* ------------------------------ manches et score ------------------------------
   * Fin de manche : 1er +3, 2e +2, 3e +1 (jamais au tout premier éliminé), +1 par adversaire éliminé.
   * Éliminés au même instant = même place (la moins bonne) ; plus personne debout ou temps écoulé : +2 pour chaque dernier. Dernière manche ×2. */
  function settleDeaths(st) {
    if (!st.deaths.length) return;
    var left = alive(st).length, place = left + st.deaths.length, last = left === 0;
    st.deaths.forEach(function (pid) { var p = st.pl[pid]; p.rk = last ? 1 : place; p.tie = last && st.deaths.length > 1 || last; });
    st.deaths = [];
  }
  function finishRound(st) {
    var al = alive(st), mult = st.rd === st.nr - 1 ? 2 : 1, who = st.who.filter(function (pid) { return !st.gone[pid]; });
    al.forEach(function (pid) { st.pl[pid].rk = 1; st.pl[pid].tie = al.length > 1; });
    var firsts = who.filter(function (pid) { return st.pl[pid].rk === 1; });
    who.forEach(function (pid) {
      var p = st.pl[pid], ko = p.ko - p.ko0, base = p.rk === 1 ? (firsts.length > 1 ? 2 : 3) : p.rk >= st.n0 ? 0 : Math.max(0, 4 - p.rk);
      p.gain = (base + ko) * mult; p.sc += p.gain; if (p.rk === 1 && firsts.length === 1) p.wins++;
    });
    st.res = who.slice().sort(function (a, b) { return st.pl[a].rk - st.pl[b].rk || st.pl[b].gain - st.pl[a].gain; }).map(function (pid) { var p = st.pl[pid]; return [p.i, p.rk, p.gain, p.ko - p.ko0]; });
    st.hist.push({ ar: st.ar, t: r2(st.t), first: firsts.slice() });
    st.ph = 'res'; st.t0 = st.t; st.t = 0;
  }
  function ranks(st) {
    var L = active(st).sort(function (a, b) { return cmp(st.pl[a], st.pl[b]); }), out = {};
    function cmp(a, b) { return b.sc - a.sc || b.wins - a.wins || b.ko - a.ko; }
    L.forEach(function (pid, i) { out[pid] = i && cmp(st.pl[L[i - 1]], st.pl[pid]) === 0 ? out[L[i - 1]] : i; });
    return { ranking: L, ranks: out };
  }
  function hostTick(st, dt) {
    st.T += dt;
    if (st.done) return null;
    if (st.ph === 'end') { st.done = true; return ranks(st); }
    if (active(st).length < 2 && st.ph !== 'res') { settleDeaths(st); finishRound(st); }
    if (st.ph === 'cd') { st.t += dt; if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; st.acc = 0; } return null; }
    if (st.ph === 'res') { st.t += dt; if (st.t >= RES_S) { if (st.rd >= st.nr - 1 || active(st).length < 2) st.ph = 'end'; else newRound(st); } return null; }
    st.acc += dt;
    while (st.acc >= STEP - 1e-9 && st.ph === 'run') {
      st.acc -= STEP; step(st, STEP); settleDeaths(st);
      var n = alive(st).length;
      if (n <= 1 || st.t >= st.tEnd) { if (!st.endT) st.endT = st.T + (n === 1 ? 0.5 : 0); if (st.T >= st.endT) { st.endT = 0; finishRound(st); } }
    }
    return null;
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || typeof m !== 'object' || st.gone[pid]) return;
    if (m.t === 'mv') { var v = global.Party3D.readMove(m); p.ix = v.x; p.iz = v.z; return; }
    if (st.ph !== 'run' || m.r !== st.rd) return;
    if (m.t === 'b') { p.wantB = typeof m.c === 'number' && isFinite(m.c) && m.c >= 0 && m.c < st.P.N ? Math.floor(m.c) : -2; }
    else if (m.t === 'p') p.wantP = true;
  }
  function hostLeave(st, pid) {
    var p = st.pl[pid]; if (!p || st.gone[pid]) return;
    st.gone[pid] = true; p.al = false; st.bombs.forEach(function (b) { if (b.o === pid && (b.k === K.mine || b.k === K.tele)) b.fuse = Math.min(b.fuse, 0.5); });
  }
  function hostConn(st, pid, on) { var p = st.pl[pid]; if (p && !on) { p.ix = 0; p.iz = 0; } }

  /* ------------------------------ snapshot ------------------------------ */
  function snapshot(st, pid) {
    var me = st.pl[pid], P = [], run = st.ph === 'run';
    st.who.forEach(function (id) {
      if (st.gone[id]) return;
      var p = st.pl[id], fl = (p.al ? 1 : 0) | (p.fz > 0 ? 2 : 0) | (p.sh ? 4 : 0) | (p.pass > 0 ? 8 : 0) | (p.inv > 0 ? 16 : 0) | (p.mv ? 32 : 0) | (!p.al && p.gd > 0 ? 64 : 0) | (liveTele(st, id) ? 128 : 0);
      var a = p.al ? Math.atan2(DX[p.d], DZ[p.d]) : (p.ea || 0);
      P.push([id, p.i, r2(p.x), r2(p.z), r2(a), fl, Math.max(0, p.cap - liveCount(st, id)), p.range, p.turbo, p.pw, p.ch, p.sc, p.al ? r2(p.pass) : r2(p.ecd), p.al ? 0 : r2(p.ed)]);
    });
    var B = [];
    st.bombs.forEach(function (b) {
      var hid = 0;
      if (b.k === K.mine && b.o !== pid && b.age > 1 && !b.trig) { if (!me || !me.al || Math.abs(me.x - b.x) + Math.abs(me.z - b.z) > 1.6) return; hid = 1; } // secret : révélée seulement de tout près
      B.push([b.id, b.k, r2(b.x), r2(b.z), b.k === K.mine && !b.trig ? 9 : r2(Math.max(0, b.fuse)), b.range, b.o ? st.pl[b.o].i : -1, b.roll, b.sky || 0, r2(b.age), hid].concat(b.sky === 2 ? [b.fx, b.fz2] : []));
    });
    var s = { T: r2(st.T), ph: st.ph, rd: st.rd, nr: st.nr, ar: st.ar, w: st.P.W, h: st.P.H, t: r2(st.ph === 'res' ? st.t0 : st.t), cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0,
      left: run ? Math.ceil(Math.max(0, st.tEnd - st.t)) : null, dyn: st.dyn.join(''), I: Object.keys(st.items).map(function (k) { return [+k, st.items[k]]; }),
      B: B, F: st.flames.map(function (f) { return [f.id, f.k, f.o ? st.pl[f.o].i : -1, f.cells]; }), W: st.warn.map(function (w) { return [w.i, r2(w.t)]; }), P: P, ev: st.ev, pw0: st.startPw };
    if (run && me && !st.gone[pid] && !me.al && !(me.gd > 0)) s.tg = edgeTarget(st, world(st), me.ed); // où tombera mon lancer
    if (st.ph === 'res' || st.ph === 'end') { s.res = st.res; if (st.ph === 'end' || st.rd >= st.nr - 1) s.fin = 1; }
    return s;
  }
  function liveTele(st, pid) { return st.bombs.some(function (b) { return b.k === K.tele && b.o === pid; }); }
  function readBombs(snap) { return snap.B.map(function (b) { return { id: b[0], k: b[1], x: b[2], z: b[3], fuse: b[4], range: b[5], oi: b[6], rolling: b[7], sky: b[8], age: b[9], hid: b[10] }; }); }
  function readDyn(snap) { var a = [], s = snap.dyn; for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i) - 48); return a; }

  /* ================================ robots ================================ */
  var LV = {
    facile: { think: 0.4, flee: 0.75, see: 2, check: 0.94, margin: 0.05, wander: 0.35, power: 0.05, aggro: 0.3, item: 4, edge: 0.03, pose: 0.16 },
    normal: { think: 0.6, flee: 0.9, see: 2.6, check: 0.98, margin: 0.12, wander: 0.12, power: 0.15, aggro: 0.6, item: 8, edge: 0.12, pose: 0.45 },
    fort: { think: 1, flee: 1, see: 99, check: 1, margin: 0.28, wander: 0, power: 0.7, aggro: 1, item: 14, edge: 0.6, pose: 0.75, trap: true }
  };
  // parcours en largeur dans le temps : chemins qui évitent les cases au moment où elles explosent
  function explore(M, p, D, sp, extraAt) {
    var N = M.P.N, from = cellOf(M, p.x, p.z), dist = new Array(N), par = new Array(N), q = [from], i;
    for (i = 0; i < N; i++) dist[i] = -1;
    dist[from] = 0; par[from] = -1;
    for (var h = 0; h < q.length; h++) {
      var j = q[h], c = j % M.W, r = (j - c) / M.W;
      for (var d = 0; d < 4; d++) {
        var a = c + DX[d], b = r + DZ[d]; if (a < 0 || b < 0 || a >= M.W || b >= M.H) continue;
        var n = b * M.W + a; if (dist[n] >= 0 || !passable(M, p, a, b) || n === extraAt) continue;
        var t = (dist[j] + 1) / sp, dz = D[n];
        if (dz < Infinity && t > dz - 0.22 && t - 1 / sp < dz + FLAME_S + 0.1) continue; // la case saute quand on y passe
        dist[n] = dist[j] + 1; par[n] = j; q.push(n);
      }
    }
    return { dist: dist, par: par, order: q, from: from };
  }
  function firstStep(E, goal) { var j = goal, g = 0; while (E.par[j] >= 0 && E.par[j] !== E.from && g++ < 300) j = E.par[j]; return j; }
  function hash(pid, k) { var h = k | 0; for (var i = 0; i < pid.length; i++) h = (h * 31 + pid.charCodeAt(i)) | 0; return ((h >>> 0) % 997) / 997; }
  function bot(snap, pid, level) {
    if (snap.ph !== 'run') return null;
    var L = LV[level] || LV.normal, me = null, i;
    for (i = 0; i < snap.P.length; i++) if (snap.P[i][0] === pid) me = snap.P[i];
    if (!me || (me[5] & 2)) return null;
    var P = plan(snap.ar, snap.w, snap.h), al = me[5] & 1;
    var foes = snap.P.filter(function (e) { return e[0] !== pid && (e[5] & 1); });
    if (!al) { // sur le bord : se placer face à un joueur puis lancer
      if (me[5] & 64 || Math.random() > 0.3) return null;
      if (!foes.length) return null;
      var f = foes[Math.floor(hash(pid, Math.floor(snap.t / 4)) * foes.length)], e = edgePos(P, me[13]), hz = e.d % 2 === 0;
      var gap = hz ? f[2] - e.x : f[3] - e.z;
      if (Math.abs(gap) < 0.8) { if (me[12] <= 0 && Math.random() < L.edge) return { t: 'b', r: snap.rd, c: -1 }; return { t: 'mv', x: 0, z: 0 }; }
      return hz ? { t: 'mv', x: gap > 0 ? 1 : -1, z: 0 } : { t: 'mv', x: 0, z: gap > 0 ? 1 : -1 };
    }
    var dyn = readDyn(snap), B = readBombs(snap).filter(function (b) { return !(b.k === K.mine && b.oi === me[1]); });
    var M = monde(P, dyn, snap.t, B), p = { x: me[2], z: me[3], pass: me[5] & 8 ? 1 : 0 }, sp = SPEED + TURBO * me[8];
    var flames = []; snap.F.forEach(function (x) { flames = flames.concat(x[3]); });
    // une télécommandée ennemie peut sauter à tout moment
    var seen = B.map(function (b) { return b.k === K.tele ? { k: b.k, x: b.x, z: b.z, range: b.range, fuse: b.oi === me[1] ? 4 : 0.9, rolling: -1 } : b; });
    var D = dangerMap(M, seen, flames, snap.W), here = cellOf(M, p.x, p.z), shut = snap.t;
    if (Math.random() > (D[here] < L.see ? L.flee : L.think)) return null;
    var ctr = Math.abs(p.x - here % P.W) + Math.abs(p.z - Math.floor(here / P.W)) < 0.3; // au milieu de sa case : on ne pose que là
    function go(cell) { // direction vers une case voisine (ou recentrage)
      var c = cell % P.W, r = (cell - c) / P.W, dx = c - p.x, dz = r - p.z;
      if (Math.abs(dx) < 0.08 && Math.abs(dz) < 0.08) return { t: 'mv', x: 0, z: 0 };
      if (cell !== here) { var hc = here % P.W; return c !== hc ? { t: 'mv', x: c > hc ? 1 : -1, z: 0 } : { t: 'mv', x: 0, z: r > Math.floor(here / P.W) ? 1 : -1 }; }
      return Math.abs(dx) > Math.abs(dz) ? { t: 'mv', x: dx > 0 ? 1 : -1, z: 0 } : { t: 'mv', x: 0, z: dz > 0 ? 1 : -1 };
    }
    var E = explore(M, p, D, sp);
    // éviter les cases qui vont être murées : préférer le centre quand les murs se referment
    function centre(j) { var c = j % P.W, r = (j - c) / P.W; return Math.abs(c - (P.W - 1) / 2) / P.W + Math.abs(r - (P.H - 1) / 2) / P.H; }
    var late = shut > 21 ? 6 : 0;
    // 1. en danger : fuir par le chemin le plus court vers une case sûre
    if (D[here] < L.see) {
      var best = -1, bv = 1e9;
      E.order.forEach(function (j) { if (D[j] < Infinity) return; var v = E.dist[j] + centre(j) * late * 0.4 + hash(pid, j) * 0.3; if (exits(j) < 2) v += 0.7; if (v < bv) { bv = v; best = j; } });
      if (best >= 0) return go(firstStep(E, best));
      // aucune issue : pouvoirs de la dernière chance, sinon la case qui saute le plus tard
      if (me[10] > 0 && (me[9] === IT.passe || me[9] === IT.saut) && Math.random() < L.power + 0.1) return { t: 'p', r: snap.rd };
      var w = here, wv = D[here]; E.order.forEach(function (j) { if (D[j] > wv) { wv = D[j]; w = j; } });
      return go(firstStep(E, w));
    }
    function exits(j) { var c = j % P.W, r = (j - c) / P.W, n = 0; for (var d = 0; d < 4; d++) if (passable(M, p, c + DX[d], r + DZ[d])) n++; return n; }
    // toupie, tapis, glace : si la prochaine case saute, on attend
    if (Math.random() < L.wander) { var nb = E.order.filter(function (j) { return E.dist[j] === 1 && D[j] === Infinity; }); if (nb.length) return go(nb[Math.floor(Math.random() * nb.length)]); }
    // 2. télécommande : appuyer quand un adversaire est dans la zone et moi non
    if (me[5] & 128) {
      var tb = B.filter(function (b) { return b.k === K.tele && b.oi === me[1]; })[0];
      if (tb) { var tc = blast(M, tb.k, cellOf(M, tb.x, tb.z), tb.range); if (tc.indexOf(here) < 0 && foes.some(function (x) { return tc.indexOf(cellOf(M, x[2], x[3])) >= 0; }) && Math.random() < L.power + 0.1) return { t: 'p', r: snap.rd }; }
    }
    function survives(k, range) { // puis-je me sauver si je pose ici ?
      if (Math.random() > L.check) return true;
      var ex = { k: k, x: here % P.W, z: Math.floor(here / P.W), fuse: k === K.toupie ? 1.2 : FUSE[k] > 5 ? 2 : FUSE[k], range: range, rolling: k === K.toupie ? dirOf(me[4]) : -1 };
      var D2 = dangerMap(M, seen, flames, snap.W, ex), E2 = explore(M, p, D2, sp - L.margin * 2);
      return E2.order.some(function (j) { return D2[j] === Infinity; });
    }
    var at = {}; foes.forEach(function (x) { at[cellOf(M, x[2], x[3])] = x; });
    var hits = blast(M, K.petard, here, me[7]), foeHit = hits.some(function (j) { return at[j]; }), crates = 0; hits.forEach(function (j) { if (dyn[j] === 1 || dyn[j] === 2) crates++; });
    // robots forts : poser quand un adversaire proche n'a plus aucune issue, et ne pas se laisser enfermer
    var close = L.trap ? foes.filter(function (x) { return Math.abs(x[2] - p.x) + Math.abs(x[3] - p.z) < 4.5; }) : [];
    if (close.length && ctr && me[6] > 0 && !M.bomb[here]) {
      var bx = { k: K.petard, x: here % P.W, z: Math.floor(here / P.W), fuse: FUSE[0], range: me[7], rolling: -1 }, D3 = dangerMap(M, seen, flames, snap.W, bx);
      if (close.some(function (x) { var q = { x: x[2], z: x[3], pass: x[5] & 8 }; if (D3[cellOf(M, q.x, q.z)] === Infinity) return false; var E3 = explore(M, q, D3, SPEED + TURBO * x[8], here); return !E3.order.some(function (j) { return D3[j] === Infinity; }); }) && survives(K.petard, me[7])) return { t: 'b', r: snap.rd, c: here };
    }
    // 3. attaquer
    var pw = me[10] > 0 ? ITEMS[me[9]] : null, free = !M.bomb[here] && ctr;
    if (pw && me[9] >= 4 && Math.random() < L.power) {
      var kk = pw.k, use = false;
      if (kk === K.toupie) { var dd = dirOf(me[4]), c = here % P.W, r = Math.floor(here / P.W); for (i = 1; i < 9; i++) { c += DX[dd]; r += DZ[dd]; if (c < 0 || r < 0 || c >= P.W || r >= P.H) break; var q = r * P.W + c; if (fixed(M, q) || dyn[q] || M.bomb[q]) break; if (at[q] && i > 1) use = true; } }
      else if (kk === K.mine) use = exits(here) >= 2 && Math.random() < 0.08;
      else if (kk !== undefined) { var hh = blast(M, kk, here, kk === K.vrille ? me[7] + 2 : me[7]); use = hh.some(function (j) { return at[j]; }) || (kk === K.vrille || kk === K.bouquet) && hh.filter(function (j) { return dyn[j] === 1; }).length >= 3; }
      else if (pw.id === 'caisse') { var nd = dirOf(me[4]), fc = here % P.W + DX[nd], fr = Math.floor(here / P.W) + DZ[nd]; use = foes.some(function (x) { return Math.abs(x[2] - fc) + Math.abs(x[3] - fr) < 2.2; }) && Math.random() < 0.15; }
      else if (pw.id === 'passe') use = E.order.length < 6 && Math.random() < 0.1;
      if (use && (kk === undefined || (free && survives(kk, me[7] + 2)))) return { t: 'p', r: snap.rd };
    }
    if (free && me[6] > 0 && P.s[here] !== MIROIR && ((foeHit && Math.random() < L.aggro) || crates >= (shut < 24 ? 1 : 2) && Math.random() < L.pose) && survives(K.petard, me[7])) return { t: 'b', r: snap.rd, c: here };
    // 4. choisir où aller : bonus, caisses, adversaires
    var items = {}; snap.I.forEach(function (x) { items[x[0]] = x[1]; });
    var goal = -1, gv = -1e9;
    E.order.forEach(function (j) {
      if (D[j] < Infinity || j === here && E.order.length > 1 && !items[j]) return;
      var v = -E.dist[j] * 1.0 + hash(pid, j) * 0.8 - centre(j) * late, c = j % P.W, r = (j - c) / P.W;
      if (items[j] !== undefined) v += L.item + (items[j] === IT.bouclier ? 3 : 0);
      if (me[6] > 0) for (var d = 0; d < 4; d++) { var a = c + DX[d], b = r + DZ[d]; if (a >= 0 && b >= 0 && a < P.W && b < P.H) { var dj = dyn[b * P.W + a]; if (dj === 1) v += 2.2; } }
      foes.forEach(function (x) { var dd = Math.abs(x[2] - c) + Math.abs(x[3] - r); v += Math.max(0, 7 - dd) * 0.55 * L.aggro; if (dd < 0.9) v -= 2; });
      if (exits(j) < 2) v -= close.length ? 6 : 1;
      if (v > gv) { gv = v; goal = j; }
    });
    if (goal < 0) return { t: 'mv', x: 0, z: 0 };
    return go(goal === here ? here : firstStep(E, goal));
  }
  function dirOf(a) { return ((Math.round(-a / (Math.PI / 2)) + 2) % 4 + 4) % 4; }

  global.BombeCore = { DX: DX, DZ: DZ, K: K, IT: IT, ITEMS: ITEMS, ARENES: ARENES, FUSE: FUSE, FLAME_S: FLAME_S, CD_S: CD_S, RES_S: RES_S, ROUND_S: ROUND_S, PASS_S: PASS_S, STEP: STEP, WARN_S: WARN_S,
    SOL: SOL, PILIER: PILIER, TAPIS: TAPIS, MIROIR: MIROIR, PORTE: PORTE, GLACE: GLACE, TUYAU: TUYAU,
    size: size, arene: arene, plan: plan, gates: gates, monde: monde, passable: passable, fixed: fixed, cellOf: cellOf, stepMove: stepMove, blast: blast, dangerMap: dangerMap, explore: explore,
    edgePos: edgePos, edgeLen: edgeLen, edgeTarget: edgeTarget, edgeCd: edgeCd, dirOf: dirOf, readBombs: readBombs, readDyn: readDyn,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot,
    _t: { step: step, addBomb: addBomb, explode: explode, world: world, alive: alive, newRound: newRound, finishRound: finishRound, usePower: usePower, putBomb: putBomb, ranks: ranks, fall: fall, hit: hit } };
})(typeof window !== 'undefined' ? window : globalThis);
