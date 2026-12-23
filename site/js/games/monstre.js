/* Le Monstre (id: monstre) — un contre tous, vue de dessus, chacun voit sa propre caméra.
 * À chaque manche un joueur est le Monstre (Charge, Rugissement, Pièges) ; les autres doivent survivre 60 s :
 * sprint (endurance), buissons (invisible au monstre au-delà de 2 cases), 3 lanternes qui éblouissent le monstre,
 * cages : un survivant libre qui reste 3 s à côté libère les prisonniers.
 * Brouillard : le monstre voit un cercle + un cône ; les survivants voient plus loin. Le snapshot est filtré PAR JOUEUR
 * (positions invisibles = 0), donc un téléphone ne reçoit jamais la position cachée du monstre / des survivants.
 * Carte : graine par manche, régénérée à l'identique côté client (makeMap).
 */
(function (global) {
  'use strict';
  var W = 17, H = 23, ROUND_S = 60, ROLE_S = 4, END_S = 4.5;
  var SR = 0.3, MR = 0.42, SPD = 3.0, SPRINT = 4.4, MSPD = 3.35, CHARGE_V = 8.5, CHARGE_T = 0.55;
  var CD_C = 6, CD_R = 12, CD_T = 7, MAX_TRAPS = 3, ROAR_R = 4.5, SLOW_T = 2.5, SNARE_T = 2.2, CATCH_D = 0.78;
  var VIS_M = 3.5, VIS_CONE = 7, CONE_A = 0.7, VIS_S = 6.5, BUSH_HIDE = 2, GEN_T = 5, RESCUE_T = 3, GEN_STUN = 2.2, REVEAL_T = 3, INV_T = 2;
  var GEN_D = 1.35, CAGE_D = 1.45;
  var PTS = { catch: 3, all: 5, survive: 4, rescue: 3, gen: 2, allgen: 2 };
  var CX = 8, CY = 11;
  function K() { return global.PartyKit; }

  /* ---------------- carte déterministe ---------------- */
  var mapCache = {};
  function solid(t) { return t === 1 || t === 3 || t === 4; }
  function opaque(t) { return t === 1 || t === 3; }
  function makeMap(seed) {
    if (mapCache[seed]) return mapCache[seed];
    var r = K().rng(seed), g = [], x, y, i;
    for (y = 0; y < H; y++) { g.push([]); for (x = 0; x < W; x++) g[y].push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? 1 : 0); }
    var res = {};
    function reserve(cx, cy, rad) { for (var yy = cy - rad; yy <= cy + rad; yy++) for (var xx = cx - rad; xx <= cx + rad; xx++) res[xx + ',' + yy] = 1; }
    function ri(a, b) { return a + Math.floor(r() * (b - a + 1)); }
    reserve(CX, CY, 1);
    // cages : une en haut, une en bas, une sur un côté au milieu
    var cages = [[ri(3, 13), ri(3, 5)], [ri(3, 13), ri(17, 19)], [r() < 0.5 ? 3 : 13, ri(9, 13)]];
    cages.forEach(function (c) { g[c[1]][c[0]] = 4; reserve(c[0], c[1], 1); });
    // lanternes (générateurs) éloignées les unes des autres
    var gens = [], tries = 0;
    while (gens.length < 3 && tries++ < 500) {
      x = ri(2, W - 3); y = ri(2, H - 3);
      if (res[x + ',' + y]) continue;
      var ok = gens.every(function (q) { return Math.abs(q[0] - x) + Math.abs(q[1] - y) >= 8; }) && cages.every(function (q) { return Math.abs(q[0] - x) + Math.abs(q[1] - y) >= 4; });
      if (!ok && tries < 400) continue;
      gens.push([x, y]); g[y][x] = 3; reserve(x, y, 1);
    }
    function connected() {
      var tot = 0, seen = {}, q = [[CX, CY]], n = 0;
      for (var yy = 1; yy < H - 1; yy++) for (var xx = 1; xx < W - 1; xx++) if (!solid(g[yy][xx])) tot++;
      seen[CX + ',' + CY] = 1;
      while (q.length) {
        var c = q.pop(); n++;
        for (var d = 0; d < 4; d++) {
          var nx = c[0] + [1, -1, 0, 0][d], ny = c[1] + [0, 0, 1, -1][d], k = nx + ',' + ny;
          if (!seen[k] && !solid(g[ny][nx])) { seen[k] = 1; q.push([nx, ny]); }
        }
      }
      return n === tot;
    }
    var shapes = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]]];
    var rocks = 0; tries = 0;
    while (rocks < 64 && tries++ < 600) {
      var sh = shapes[Math.floor(r() * shapes.length)], ox = ri(1, W - 2), oy = ri(1, H - 2);
      var cells = sh.map(function (c) { return [ox + c[0], oy + c[1]]; });
      if (!cells.every(function (c) { return c[0] > 0 && c[1] > 0 && c[0] < W - 1 && c[1] < H - 1 && g[c[1]][c[0]] === 0 && !res[c[0] + ',' + c[1]]; })) continue;
      cells.forEach(function (c) { g[c[1]][c[0]] = 1; });
      if (!connected()) { cells.forEach(function (c) { g[c[1]][c[0]] = 0; }); continue; }
      rocks += cells.length;
    }
    // buissons
    for (i = 0, tries = 0; i < 10 && tries < 200; tries++) {
      x = ri(1, W - 2); y = ri(1, H - 2);
      if (g[y][x] !== 0 || (Math.abs(x - CX) <= 1 && Math.abs(y - CY) <= 1)) continue;
      g[y][x] = 2; i++;
      var grow = ri(1, 3), bx = x, by = y;
      for (var k2 = 0; k2 < grow; k2++) {
        var d2 = Math.floor(r() * 4), nx = bx + [1, -1, 0, 0][d2], ny = by + [0, 0, 1, -1][d2];
        if (g[ny][nx] === 0 && !(Math.abs(nx - CX) <= 1 && Math.abs(ny - CY) <= 1)) { g[ny][nx] = 2; bx = nx; by = ny; }
      }
    }
    // départs des survivants : sol le plus proche de points éloignés du centre
    var anchors = [[2, 2], [14, 20], [14, 2], [2, 20], [8, 2], [8, 20], [2, 11], [14, 11]], used = {}, spawns = [];
    anchors.forEach(function (a) {
      var best = null, bd = 1e9;
      for (var yy = 1; yy < H - 1; yy++) for (var xx = 1; xx < W - 1; xx++) {
        if (g[yy][xx] !== 0 || used[xx + ',' + yy]) continue;
        var dd = Math.abs(xx - a[0]) + Math.abs(yy - a[1]); if (dd < bd) { bd = dd; best = [xx, yy]; }
      }
      used[best[0] + ',' + best[1]] = 1; spawns.push([best[0] + 0.5, best[1] + 0.5]);
    });
    var floor = [];
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) if (!solid(g[y][x])) floor.push([x, y]);
    var m = { g: g, cages: cages, gens: gens, spawns: spawns, floor: floor };
    var keys = Object.keys(mapCache); if (keys.length > 6) delete mapCache[keys[0]];
    mapCache[seed] = m;
    return m;
  }
  function tile(m, x, y) { var cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= W || cy >= H ? 1 : m.g[cy][cx]; }
  function hits(m, x, y, rad) { return solid(tile(m, x - rad, y - rad)) || solid(tile(m, x + rad, y - rad)) || solid(tile(m, x - rad, y + rad)) || solid(tile(m, x + rad, y + rad)); }
  function los(m, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, n = Math.ceil(Math.sqrt(dx * dx + dy * dy) / 0.3);
    for (var i = 1; i < n; i++) if (opaque(tile(m, ax + dx * i / n, ay + dy * i / n))) return false;
    return true;
  }
  function angDiff(a, b) { var d = Math.abs(a - b) % 6.2832; return d > 3.1416 ? 6.2832 - d : d; }
  function inBush(m, p) { return tile(m, p.x, p.y) === 2; }
  // déplacement avec glissement le long des murs ; renvoie true si bloqué
  function moveBody(m, p, vx, vy, h, rad) {
    var nx = p.x + vx * h, ny = p.y + vy * h, blocked = false;
    if (!hits(m, nx, p.y, rad)) p.x = nx; else if (vx) blocked = true;
    if (!hits(m, p.x, ny, rad)) p.y = ny; else if (vy) blocked = true;
    var ax = Math.abs(vx), ay = Math.abs(vy);
    if (ax > 0.3 && ax >= ay) { var ty = p.y + (Math.floor(p.y) + 0.5 - p.y) * Math.min(1, 6 * h); if (!hits(m, p.x, ty, rad) && blocked) p.y = ty; }
    else if (ay > 0.3) { var tx = p.x + (Math.floor(p.x) + 0.5 - p.x) * Math.min(1, 6 * h); if (!hits(m, tx, p.y, rad) && blocked) p.x = tx; }
    return blocked;
  }

  /* ---------------- hôte ---------------- */
  function active(st) { return st.ids.filter(function (p) { return !st.gone[p]; }); }
  function survivors(st) { return active(st).filter(function (p) { return p !== st.mon; }); }
  function hostInit(players) {
    var ids = players.map(function (p) { return p.pid; });
    var order = ids.slice();
    for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
    var st = { ids: ids, order: order, T: 0, ph: 'role', pt: 0, rd: 1, nr: Math.max(1, Math.min(4, ids.length)), mon: null, monCount: {}, monHist: [],
      pl: {}, sc: {}, rs: {}, catches: {}, rescues: {}, gone: {}, ev: [], evId: 0, res: null, reported: false };
    ids.forEach(function (p) { st.sc[p] = 0; st.catches[p] = 0; st.rescues[p] = 0; st.monCount[p] = 0; });
    startRound(st);
    return st;
  }
  function pickMonster(st) {
    var act = active(st);
    return act.slice().sort(function (a, b) { return (st.monCount[a] - st.monCount[b]) || (st.order.indexOf(a) - st.order.indexOf(b)); })[0];
  }
  function startRound(st) {
    st.seed = K().seed(); st.ph = 'role'; st.pt = 0; st.res = null;
    var m = makeMap(st.seed);
    st.mon = pickMonster(st); st.monCount[st.mon]++; st.monHist.push(st.mon);
    st.gens = [0, 0, 0]; st.cages = m.cages.map(function () { return { rp: 0 }; }); st.traps = []; st.flash = 0;
    st.ids.forEach(function (p) { st.rs[p] = 0; });
    var k = 0;
    active(st).forEach(function (pid) {
      var isM = pid === st.mon, sp = isM ? [CX + 0.5, CY + 0.5] : m.spawns[k++ % m.spawns.length];
      st.pl[pid] = { x: sp[0], y: sp[1], ix: 0, iy: 0, spr: 0, sprA: 0, sta: 1, ex: 0, cag: -1, slow: 0, snare: 0, inv: 0, rev: 0, fa: Math.PI / 2,
        stun: 0, chT: 0, cdC: 0, cdR: 0, cdT: 0, roar: 0 };
    });
  }
  function event(st, o) { o.id = ++st.evId; o.T = Math.round(st.T * 100) / 100; st.ev.push(o); if (st.ev.length > 16) st.ev.shift(); }
  function addPts(st, pid, n) { st.rs[pid] = (st.rs[pid] || 0) + n; st.sc[pid] = (st.sc[pid] || 0) + n; }
  function endRound(st, why) {
    if (st.ph !== 'play') { st.ph = 'end'; st.pt = 0; st.res = { why: why }; return; }
    st.ph = 'end'; st.pt = 0;
    if (why === 'time' || why === 'left') survivors(st).forEach(function (p) { if (st.pl[p].cag < 0) addPts(st, p, PTS.survive); });
    if (why === 'all') addPts(st, st.mon, PTS.all);
    st.res = { why: why };
  }
  function catchSurv(st, m, pid) {
    var p = st.pl[pid], M = st.pl[st.mon], best = 0, bd = -1;
    m.cages.forEach(function (c, i) { var d = Math.hypot(c[0] + 0.5 - M.x, c[1] + 0.5 - M.y); if (d > bd) { bd = d; best = i; } });
    var n = survivors(st).filter(function (q) { return st.pl[q].cag === best; }).length, c = m.cages[best];
    p.cag = best; p.x = c[0] + 0.5 + [0, -0.18, 0.18, 0, -0.18, 0.18, 0][n % 7]; p.y = c[1] + 0.5 + [0, 0.1, 0.1, -0.15, -0.15, -0.15, 0.2][n % 7];
    p.spr = 0; p.sprA = 0; p.snare = 0; p.slow = 0; p.ix = 0; p.iy = 0; st.cages[best].rp = 0;
    addPts(st, st.mon, PTS.catch); st.catches[st.mon]++;
    event(st, { k: 'catch', who: pid, by: st.mon, x: K().r2(M.x), y: K().r2(M.y) });
  }
  function freeCage(st, m, ci, rescuers) {
    var c = m.cages[ci], spots = [];
    [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (d) { if (!solid(m.g[c[1] + d[1]][c[0] + d[0]])) spots.push(d); });
    var freed = survivors(st).filter(function (q) { return st.pl[q].cag === ci; });
    freed.forEach(function (q, i) {
      var p = st.pl[q], d = spots[i % spots.length] || [0, 1];
      p.cag = -1; p.x = c[0] + 0.5 + d[0]; p.y = c[1] + 0.5 + d[1]; p.inv = INV_T;
    });
    rescuers.forEach(function (q) { addPts(st, q, PTS.rescue * freed.length); st.rescues[q] += freed.length; });
    event(st, { k: 'rescue', who: freed, by: rescuers, x: c[0] + 0.5, y: c[1] + 0.5 });
  }
  function hostTick(st, dt) {
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.T += dt; st.pt += dt;
    if (st.ph === 'role') { if (st.pt >= ROLE_S) { st.ph = 'play'; st.pt = 0; } return null; }
    if (st.ph === 'end') {
      if (st.pt >= END_S) { if (st.rd >= st.nr || active(st).length < 2) st.ph = 'over'; else { st.rd++; startRound(st); } }
      return null;
    }
    var m = makeMap(st.seed), M = st.pl[st.mon], surv = survivors(st);
    if (!M || st.gone[st.mon]) { endRound(st, 'left'); return null; }
    if (!surv.length) { endRound(st, 'empty'); return null; }
    // minuteurs
    st.flash = Math.max(0, st.flash - dt);
    ['stun', 'cdC', 'cdR', 'cdT', 'roar', 'rev'].forEach(function (k) { M[k] = Math.max(0, M[k] - dt); });
    surv.forEach(function (q) { var p = st.pl[q]; ['slow', 'snare', 'inv', 'rev'].forEach(function (k) { p[k] = Math.max(0, p[k] - dt); }); });
    st.traps.forEach(function (t) { t.arm = Math.max(0, t.arm - dt); });
    var steps = Math.max(1, Math.round(dt / (1 / 60))), h = dt / steps;
    for (var s = 0; s < steps; s++) {
      // monstre
      if (M.stun <= 0) {
        if (M.chT > 0) {
          M.chT = Math.max(0, M.chT - h);
          if (moveBody(m, M, Math.cos(M.fa) * CHARGE_V, Math.sin(M.fa) * CHARGE_V, h, MR)) { M.chT = 0; M.stun = 0.45; event(st, { k: 'bonk', x: K().r2(M.x), y: K().r2(M.y) }); }
        } else {
          moveBody(m, M, M.ix * MSPD, M.iy * MSPD, h, MR);
          if (M.ix * M.ix + M.iy * M.iy > 0.04) M.fa = Math.atan2(M.iy, M.ix);
        }
      }
      // survivants
      surv.forEach(function (q) {
        var p = st.pl[q];
        if (p.cag >= 0) return;
        var mv = p.ix * p.ix + p.iy * p.iy > 0.04;
        p.sprA = 0;
        if (p.snare > 0) { p.sta = Math.min(1, p.sta + 0.2 * h); return; }
        var sp = SPD;
        if (p.spr && mv && !p.ex && p.slow <= 0 && p.sta > 0) { sp = SPRINT; p.sprA = 1; p.sta -= 0.42 * h; if (p.sta <= 0) { p.sta = 0; p.ex = 1; } }
        else { p.sta = Math.min(1, p.sta + 0.2 * h); if (p.ex && p.sta > 0.35) p.ex = 0; }
        if (p.slow > 0) sp *= 0.55;
        moveBody(m, p, p.ix * sp, p.iy * sp, h, SR);
      });
      // pièges, captures
      for (var i = 0; i < surv.length; i++) {
        var q = surv[i], p = st.pl[q];
        if (p.cag >= 0) continue;
        for (var j = st.traps.length - 1; j >= 0; j--) {
          var t = st.traps[j];
          if (t.arm <= 0 && p.inv <= 0 && Math.hypot(t.x - p.x, t.y - p.y) < 0.5) {
            st.traps.splice(j, 1); p.snare = SNARE_T; p.rev = 2.5; p.sprA = 0;
            event(st, { k: 'trap', who: q, x: K().r2(p.x), y: K().r2(p.y) });
          }
        }
        if (M.stun <= 0 && p.inv <= 0 && Math.hypot(M.x - p.x, M.y - p.y) < CATCH_D + (M.chT > 0 ? 0.12 : 0)) catchSurv(st, m, q);
      }
    }
    // lanternes
    var free = surv.filter(function (q) { return st.pl[q].cag < 0; });
    m.gens.forEach(function (gp, gi) {
      if (st.gens[gi] >= 1) return;
      var near = free.filter(function (q) { var p = st.pl[q]; return Math.hypot(gp[0] + 0.5 - p.x, gp[1] + 0.5 - p.y) < GEN_D; });
      if (!near.length) return;
      st.gens[gi] = Math.min(1, st.gens[gi] + dt * Math.min(2, near.length) / GEN_T);
      if (st.gens[gi] >= 1) {
        M.stun = Math.max(M.stun, GEN_STUN); M.chT = 0; st.flash = REVEAL_T;
        near.forEach(function (q) { addPts(st, q, PTS.gen); });
        var all = st.gens.every(function (x) { return x >= 1; });
        if (all) { M.stun = Math.max(M.stun, GEN_STUN * 1.6); free.forEach(function (q) { addPts(st, q, PTS.allgen); }); }
        event(st, { k: all ? 'allgen' : 'gen', g: gi, by: near, x: gp[0] + 0.5, y: gp[1] + 0.5 });
      }
    });
    // cages
    m.cages.forEach(function (c, ci) {
      var pris = surv.some(function (q) { return st.pl[q].cag === ci; }), cg = st.cages[ci];
      if (!pris) { cg.rp = 0; return; }
      var near = free.filter(function (q) { var p = st.pl[q]; return p.snare <= 0 && Math.hypot(c[0] + 0.5 - p.x, c[1] + 0.5 - p.y) < CAGE_D; });
      if (near.length) { cg.rp += dt / RESCUE_T; if (cg.rp >= 1 - 1e-9) { cg.rp = 0; freeCage(st, m, ci, near); } }
      else cg.rp = Math.max(0, cg.rp - dt * 2);
    });
    if (surv.every(function (q) { return st.pl[q].cag >= 0; })) { endRound(st, 'all'); return null; }
    if (st.pt >= ROUND_S) endRound(st, 'time');
    return null;
  }
  function ranking(st) { return K().rank(st.ids, function (p) { return [st.gone[p] ? -1 : 0, st.sc[p], st.catches[p] + st.rescues[p]]; }); }
  function hostInput(st, pid, msg) {
    var p = st.pl[pid];
    if (!p || !msg || st.gone[pid] || typeof msg !== 'object') return;
    if (msg.t === 'mv') { var v = K().vec(msg); p.ix = v.x; p.iy = v.y; return; }
    if (msg.t === 'sp') { p.spr = msg.on ? 1 : 0; return; }
    if (msg.t !== 'ab' || pid !== st.mon || st.ph !== 'play' || p.stun > 0) return;
    if (msg.k === 'c' && p.cdC <= 0 && p.chT <= 0) {
      if (p.ix * p.ix + p.iy * p.iy > 0.04) p.fa = Math.atan2(p.iy, p.ix);
      p.chT = CHARGE_T; p.cdC = CD_C; event(st, { k: 'charge' });
    } else if (msg.k === 'r' && p.cdR <= 0) {
      p.cdR = CD_R; p.roar = 1.5;
      survivors(st).forEach(function (q) {
        var s = st.pl[q];
        if (s.cag < 0 && Math.hypot(s.x - p.x, s.y - p.y) < ROAR_R) { s.slow = SLOW_T; s.rev = 1.5; }
      });
      event(st, { k: 'roar', x: K().r2(p.x), y: K().r2(p.y) });
    } else if (msg.k === 't' && p.cdT <= 0) {
      p.cdT = CD_T;
      if (st.traps.length >= MAX_TRAPS) st.traps.shift();
      st.traps.push({ x: K().r2(p.x), y: K().r2(p.y), arm: 0.6 });
    }
  }
  function hostLeave(st, pid) {
    st.gone[pid] = true;
    if (st.ph === 'over') return;
    if (active(st).length < 2) { st.ph = 'over'; return; }
    if (pid === st.mon && (st.ph === 'play' || st.ph === 'role')) endRound(st, 'left');
  }
  // visibilité vue par « viewer »
  function monSees(st, m, M, S) {
    if (S.cag >= 0 || S.rev > 0) return true;
    var dx = S.x - M.x, dy = S.y - M.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d <= 1.2) return true;
    if (inBush(m, S) && d > BUSH_HIDE) return false;
    if (!(d <= VIS_M || (d <= VIS_CONE && angDiff(Math.atan2(dy, dx), M.fa) <= CONE_A))) return false;
    return los(m, M.x, M.y, S.x, S.y);
  }
  function survSees(st, m, S, M) {
    if (M.roar > 0 || st.flash > 0) return true;
    var d = Math.hypot(S.x - M.x, S.y - M.y);
    return d <= 1.5 || (d <= VIS_S && los(m, S.x, S.y, M.x, M.y));
  }
  function visible(st, m, pid, q) {
    if (q === pid || st.ph === 'end' || st.ph === 'over') return true;
    var me = st.pl[pid], o = st.pl[q];
    if (!me) return q !== st.mon;
    if (pid === st.mon) return monSees(st, m, me, o);
    if (q === st.mon) return survSees(st, m, me, o);
    return true;
  }
  function snapshot(st, pid) {
    var PK = K(), r2 = PK.r2, r1 = PK.r1, m = makeMap(st.seed), ids = active(st), me = st.pl[pid], isM = pid === st.mon, M = st.pl[st.mon];
    var p = ids.map(function (q) {
      var o = st.pl[q];
      if (!o || !visible(st, m, pid, q)) return 0;
      var f = (inBush(m, o) ? 1 : 0) | (o.snare > 0 ? 2 : 0) | (o.slow > 0 ? 4 : 0) | (o.inv > 0 ? 8 : 0) | (o.sprA ? 16 : 0) |
        (o.stun > 0 ? 32 : 0) | (o.chT > 0 ? 64 : 0) | (o.roar > 0 ? 128 : 0) | (o.rev > 0 ? 256 : 0);
      return [r2(o.x), r2(o.y), o.cag >= 0 ? 1 : 0, f];
    });
    var mi = ids.indexOf(st.mon), monVis = mi >= 0 && p[mi];
    var tr = st.traps.filter(function (t) { return isM || (me && t.arm <= 0 && Math.hypot(t.x - me.x, t.y - me.y) < 1.6); }).map(function (t) { return [t.x, t.y, t.arm > 0 ? 1 : 0]; });
    var my = !me ? [] : isM ? [r1(me.cdC), r1(me.cdR), r1(me.cdT), st.traps.length] : [r2(me.sta), me.ex, r1(me.snare), r1(me.slow), me.spr];
    return {
      T: r2(st.T), ph: st.ph, rd: st.rd, nr: st.nr, seed: st.seed, me: pid, mon: st.mon, ids: ids, p: p,
      fa: monVis && M ? r2(M.fa) : null,
      tl: st.ph === 'play' ? Math.max(0, Math.ceil(ROUND_S - st.pt)) : st.ph === 'role' ? ROUND_S : 0,
      rc: st.ph === 'role' ? Math.max(0, Math.ceil(ROLE_S - st.pt)) : 0,
      g: st.gens.map(r2), cg: st.cages.map(function (c) { return r2(c.rp); }), tr: tr, my: my, fl: st.flash > 0 ? 1 : 0,
      sc: st.sc, rs: st.rs, ca: st.catches, re: st.rescues, res: st.res,
      ev: st.ev.filter(function (e) { return st.T - e.T < 2; })
    };
  }

  /* ---------------- robots (sans état, ne lisent que leur snapshot) ---------------- */
  function bfs(m, sx, sy, goal, maxD) {
    var prev = {}, seen = {}, q = [[sx, sy, 0]], k0 = sx + ',' + sy, best = null;
    seen[k0] = 1;
    for (var qi = 0; qi < q.length; qi++) {
      var c = q[qi];
      var gv = goal(c[0], c[1], c[2]);
      if (gv === true) { best = c; break; }
      if (typeof gv === 'number' && (!best || gv > best[3])) best = [c[0], c[1], c[2], gv];
      if (maxD && c[2] >= maxD) continue;
      for (var d = 0; d < 4; d++) {
        var nx = c[0] + [1, -1, 0, 0][d], ny = c[1] + [0, 0, 1, -1][d], nk = nx + ',' + ny;
        if (seen[nk] || nx < 0 || ny < 0 || nx >= W || ny >= H || solid(m.g[ny][nx])) continue;
        seen[nk] = 1; prev[nk] = c[0] + ',' + c[1]; q.push([nx, ny, c[2] + 1]);
      }
    }
    if (!best) return null;
    var step = best[0] + ',' + best[1];
    while (prev[step] && prev[step] !== k0) step = prev[step];
    var t = step.split(',').map(Number);
    return { x: t[0], y: t[1], gx: best[0], gy: best[1], d: best[2] };
  }
  function steer(me, path, tx, ty) {
    if (!path && tx == null) return { t: 'mv', x: 0, y: 0 };
    var x = path ? path.x + 0.5 : tx, y = path ? path.y + 0.5 : ty;
    if (path && path.d === 0 && tx != null) { x = tx; y = ty; }
    var dx = x - me[0], dy = y - me[1], l = Math.hypot(dx, dy);
    if (l < 0.08) return { t: 'mv', x: 0, y: 0 };
    return { t: 'mv', x: Math.round(dx / l * 20) / 20, y: Math.round(dy / l * 20) / 20 };
  }
  function near(cx, cy, d) { return function (x, y) { return Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < d; }; }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  // facile : avance moins vite et repère le monstre plus tard ; fort : fuit plus tôt
  function bot(s, pid, lv) {
    var m = botCore(s, pid, lv);
    if (m && m.t === 'mv' && lv === 'facile') { m.x = Math.round(m.x * 14) / 20; m.y = Math.round(m.y * 14) / 20; }
    return m;
  }
  function botCore(s, pid, lv) {
    if (s.ph !== 'play' || Math.random() < LV(lv, 0.4, 0.08, 0)) return null;
    var i = s.ids.indexOf(pid), me = i >= 0 ? s.p[i] : 0; if (!me) return null;
    var m = makeMap(s.seed), sx = Math.floor(me[0]), sy = Math.floor(me[1]);
    if (pid === s.mon) {
      if (me[3] & 32) return null;
      var tg = [];
      s.ids.forEach(function (q, j) { var o = s.p[j]; if (q !== pid && o && !o[2] && !(o[3] & 8)) tg.push({ x: o[0], y: o[1], d: Math.hypot(o[0] - me[0], o[1] - me[1]), b: o[3] & 1 }); });
      tg.sort(function (a, b) { return a.d - b.d; });
      if (tg.length) {
        var t0 = tg[0];
        if (s.my[1] <= 0 && (tg.filter(function (t) { return t.d < ROAR_R - 0.5; }).length >= 2 || (t0.d < 3 && Math.random() < 0.15))) return { t: 'ab', k: 'r' };
        if (s.my[0] <= 0 && t0.d < 3.8 && t0.d > 1 && s.fa != null && angDiff(Math.atan2(t0.y - me[1], t0.x - me[0]), s.fa) < 0.3 && los(m, me[0], me[1], t0.x, t0.y)) return { t: 'ab', k: 'c' };
        var gx = Math.floor(t0.x), gy = Math.floor(t0.y);
        return steer(me, bfs(m, sx, sy, function (x, y) { return x === gx && y === gy; }), t0.x, t0.y);
      }
      // patrouille : lanternes en cours d'allumage, sinon cages pleines, sinon point au hasard (change toutes les 6 s)
      var goals = [];
      m.gens.forEach(function (gp, gi) { if (s.g[gi] > 0 && s.g[gi] < 1) goals.push([gp[0] + 0.5, gp[1] + 0.5, GEN_D, s.g[gi] + 1]); });
      if (s.my[2] <= 0 && s.my[3] < MAX_TRAPS) {
        var setTrap = m.gens.some(function (gp, gi) { return s.g[gi] < 1 && Math.hypot(gp[0] + 0.5 - me[0], gp[1] + 0.5 - me[1]) < 1.6; }) ||
          m.cages.some(function (c) { return Math.hypot(c[0] + 0.5 - me[0], c[1] + 0.5 - me[1]) < 1.6; });
        if (setTrap && Math.random() < 0.3) return { t: 'ab', k: 't' };
      }
      if (!goals.length) {
        s.ids.forEach(function (q, j) { var o = s.p[j]; if (o && o[2] && Math.hypot(o[0] - me[0], o[1] - me[1]) > 3.5 && ((Math.floor(s.T / 8) + j) % 3 === 0)) goals.push([Math.floor(o[0]) + 0.5, Math.floor(o[1]) + 0.5, 2.2, 0.5]); });
      }
      if (goals.length) {
        goals.sort(function (a, b) { return b[3] - a[3]; });
        var gg = goals[0];
        return steer(me, bfs(m, sx, sy, near(gg[0], gg[1], gg[2])));
      }
      var openG = m.gens.filter(function (gp, gi) { return s.g[gi] < 1 && Math.hypot(gp[0] + 0.5 - me[0], gp[1] + 0.5 - me[1]) > 2.5; });
      if (openG.length && Math.floor(s.T / 7) % 3 !== 2) { var og = openG[Math.floor(s.T / 7) % openG.length]; return steer(me, bfs(m, sx, sy, near(og[0] + 0.5, og[1] + 0.5, 2))); }
      var rr = K().rng(s.seed + Math.floor(s.T / 6) * 7919), f = m.floor[Math.floor(rr() * m.floor.length)];
      if (f[0] === sx && f[1] === sy) return { t: 'mv', x: 0, y: 0 };
      return steer(me, bfs(m, sx, sy, function (x, y) { return x === f[0] && y === f[1]; }));
    }
    // survivant
    if (me[2] || (me[3] & 2)) return null;
    var mo = s.p[s.ids.indexOf(s.mon)], wantSpr = 0, act = null;
    var md = mo ? Math.hypot(mo[0] - me[0], mo[1] - me[1]) : 99;
    if (mo && (md < LV(lv, 3.5, 5.5, 7) && (!(mo[3] & 32) || md < 2.2))) {
      var path = bfs(m, sx, sy, function (x, y, d) {
        if (d === 0) return -99;
        return Math.hypot(x + 0.5 - mo[0], y + 0.5 - mo[1]) + (m.g[y][x] === 2 ? 1.5 : 0) - d * 0.12;
      }, 7);
      act = steer(me, path);
      wantSpr = md < LV(lv, 2.5, 4.2, 5.5) ? 1 : 0;
    } else {
      var cagesFull = [];
      s.ids.forEach(function (q, j) { var o = s.p[j]; if (q !== s.mon && o && o[2]) cagesFull.push([Math.floor(o[0]) + 0.5, Math.floor(o[1]) + 0.5]); });
      var tgt = null;
      if (cagesFull.length) {
        cagesFull.sort(function (a, b) { return Math.hypot(a[0] - me[0], a[1] - me[1]) - Math.hypot(b[0] - me[0], b[1] - me[1]); });
        tgt = [cagesFull[0][0], cagesFull[0][1], CAGE_D - 0.25];
      } else {
        var open = [];
        m.gens.forEach(function (gp, gi) { if (s.g[gi] < 1) open.push([gp[0] + 0.5, gp[1] + 0.5, GEN_D - 0.25]); });
        if (open.length) {
          var hsh = 0; for (var c = 0; c < pid.length; c++) hsh += pid.charCodeAt(c);
          open.sort(function (a, b) { return Math.hypot(a[0] - me[0], a[1] - me[1]) - Math.hypot(b[0] - me[0], b[1] - me[1]); });
          tgt = open[(hsh + Math.floor(s.T / 15)) % 3 === 0 && open.length > 1 ? 1 : 0];
        }
      }
      if (tgt) {
        if (Math.hypot(tgt[0] - me[0], tgt[1] - me[1]) < tgt[2]) act = { t: 'mv', x: 0, y: 0 };
        else act = steer(me, bfs(m, sx, sy, near(tgt[0], tgt[1], tgt[2])));
      } else if (m.g[sy][sx] === 2) act = { t: 'mv', x: 0, y: 0 };
      else act = steer(me, bfs(m, sx, sy, function (x, y) { return m.g[y][x] === 2; }));
    }
    if (s.my[4] !== wantSpr) return { t: 'sp', on: wantSpr };
    return act;
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var NAMES = { noel: 'Grand Frimas', halloween: 'Ogre Potiron', foret: 'Croc-Fougère', espace: 'Glouk l’Étoilé', plage: 'Pince-Marée', printemps: 'Reine Bzzz' };
  function monKind(ctx) { var id = ctx && ctx.theme && ctx.theme.id; return NAMES[id] ? id : 'ombre'; }
  function monName(kind) { return NAMES[kind] || 'Ombre-Griffe'; }
  var INK = '#1E1A3A';
  function blob(g, cx, cy, rx, ry, n, jag, rot) {
    g.beginPath();
    for (var i = 0; i <= n * 2; i++) {
      var a = (i / (n * 2)) * 6.2832 + (rot || 0), k = i % 2 ? 1 - jag : 1;
      var x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  }
  function ell(g, x, y, rx, ry, fill, stroke) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.2832); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke !== false) g.stroke(); }
  function eyes(g, x1, x2, y, r, col, angry) {
    ell(g, x1, y, r, r * 1.1, col || '#fff'); ell(g, x2, y, r, r * 1.1, col || '#fff');
    g.fillStyle = INK; g.beginPath(); g.arc(x1 + r * 0.25, y + r * 0.15, r * 0.45, 0, 6.2832); g.arc(x2 + r * 0.25, y + r * 0.15, r * 0.45, 0, 6.2832); g.fill();
    if (angry) { g.lineWidth = 3.5; g.beginPath(); g.moveTo(x1 - r * 1.2, y - r * 1.6); g.lineTo(x1 + r * 0.9, y - r * 0.8); g.moveTo(x2 + r * 1.2, y - r * 1.6); g.lineTo(x2 - r * 0.9, y - r * 0.8); g.stroke(); g.lineWidth = 3; }
  }
  function fangs(g, x, y, w, h) {
    g.fillStyle = '#3A0F1E'; K().round(g, x - w / 2, y - h / 2, w, h, h / 2); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath();
    g.moveTo(x - w * 0.35, y - h / 2); g.lineTo(x - w * 0.22, y + h * 0.35); g.lineTo(x - w * 0.1, y - h / 2);
    g.moveTo(x + w * 0.35, y - h / 2); g.lineTo(x + w * 0.22, y + h * 0.35); g.lineTo(x + w * 0.1, y - h / 2); g.fill();
  }
  // dessin original du monstre selon le thème ; S = taille en px, dir = ±1 (regard), st = {stun, charge, t}
  function drawMonster(g, kind, x, y, S, t, dir, st) {
    st = st || {};
    var bob = Math.sin(t * (st.moving ? 10 : 3)) * (st.moving ? 2.5 : 1.2);
    g.save(); g.translate(x, y); g.scale(S / 100, S / 100);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, 42, 34, 9, 0, 0, 6.2832); g.fill();
    if (st.charge) g.rotate(dir * 0.18);
    g.translate(0, bob); g.scale(dir < 0 ? -1 : 1, 1);
    g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
    if (kind === 'noel') {
      g.fillStyle = '#E7EEF9'; blob(g, -34, 12, 11, 12, 6, 0.25); g.fill(); g.stroke(); blob(g, 34, 12, 11, 12, 6, 0.25); g.fill(); g.stroke();
      g.fillStyle = '#C9D3E6'; g.beginPath(); g.moveTo(-22, -26); g.quadraticCurveTo(-34, -40, -26, -48); g.quadraticCurveTo(-24, -36, -14, -32); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(22, -26); g.quadraticCurveTo(34, -40, 26, -48); g.quadraticCurveTo(24, -36, 14, -32); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#F7FAFF'; blob(g, 0, 4, 34, 38, 14, 0.1, t * 0.3); g.fill(); g.stroke();
      ell(g, 0, -6, 20, 16, '#8EC9E8');
      eyes(g, -8, 8, -10, 5, '#fff', true);
      fangs(g, 0, 5, 20, 8);
      g.fillStyle = '#E7EEF9'; ell(g, -14, 38, 10, 6, '#E7EEF9'); ell(g, 14, 38, 10, 6, '#E7EEF9');
    } else if (kind === 'halloween') {
      g.strokeStyle = '#2E6B2A'; g.lineWidth = 5; g.beginPath(); g.moveTo(-28, 10); g.quadraticCurveTo(-46, 4, -42, 22); g.moveTo(28, 10); g.quadraticCurveTo(46, 4, 42, 22); g.stroke();
      g.strokeStyle = INK; g.lineWidth = 3;
      ell(g, -18, 8, 20, 32, '#E8701A'); ell(g, 18, 8, 20, 32, '#E8701A'); ell(g, 0, 8, 22, 34, '#FF8A1F');
      g.fillStyle = '#3E8B2E'; g.beginPath(); g.moveTo(-4, -24); g.quadraticCurveTo(-6, -36, 4, -40); g.lineTo(7, -36); g.quadraticCurveTo(2, -32, 4, -25); g.closePath(); g.fill(); g.stroke();
      var glow = 0.75 + 0.25 * Math.sin(t * 7);
      g.fillStyle = 'rgba(255,225,77,' + glow + ')';
      g.beginPath(); g.moveTo(-18, -4); g.lineTo(-6, -2); g.lineTo(-13, -14); g.closePath(); g.moveTo(18, -4); g.lineTo(6, -2); g.lineTo(13, -14); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-20, 12); g.lineTo(-13, 18); g.lineTo(-8, 12); g.lineTo(-3, 20); g.lineTo(3, 12); g.lineTo(8, 20); g.lineTo(13, 12); g.lineTo(20, 12); g.quadraticCurveTo(0, 34, -20, 12); g.closePath(); g.fill(); g.stroke();
    } else if (kind === 'foret') {
      g.fillStyle = '#6E5E52'; g.beginPath(); g.moveTo(24, 22); g.quadraticCurveTo(48, 20, 44, -2); g.quadraticCurveTo(40, 14, 22, 12); g.fill(); g.stroke();
      ell(g, 0, 14, 30, 28, '#7A6A5C');
      g.fillStyle = '#CDBBA6'; g.beginPath(); g.moveTo(-12, 0); g.lineTo(-6, 8); g.lineTo(0, 2); g.lineTo(6, 8); g.lineTo(12, 0); g.lineTo(10, 30); g.lineTo(-10, 30); g.closePath(); g.fill();
      g.fillStyle = '#8A796A'; g.beginPath(); g.moveTo(-20, -24); g.lineTo(-24, -48); g.lineTo(-6, -32); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(20, -24); g.lineTo(24, -48); g.lineTo(6, -32); g.closePath(); g.fill(); g.stroke();
      ell(g, 0, -16, 23, 20, '#8A796A');
      ell(g, 0, -4, 12, 9, '#CDBBA6');
      g.fillStyle = INK; ell(g, 0, -9, 4, 3, INK);
      ell(g, -9, -20, 4.5, 3.5, '#FFD23F'); ell(g, 9, -20, 4.5, 3.5, '#FFD23F');
      g.fillStyle = INK; g.fillRect(-10, -22, 2, 4); g.fillRect(8, -22, 2, 4);
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(-16, -28); g.lineTo(-4, -24); g.moveTo(16, -28); g.lineTo(4, -24); g.stroke(); g.lineWidth = 3;
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-6, 2); g.lineTo(-4, 8); g.lineTo(-2, 2); g.moveTo(6, 2); g.lineTo(4, 8); g.lineTo(2, 2); g.fill();
      ell(g, -14, 40, 9, 5, '#6E5E52'); ell(g, 14, 40, 9, 5, '#6E5E52');
    } else if (kind === 'espace') {
      g.strokeStyle = INK; g.beginPath(); g.moveTo(-10, -26); g.quadraticCurveTo(-18, -44, -24, -46); g.moveTo(10, -26); g.quadraticCurveTo(18, -44, 24, -46); g.stroke();
      ell(g, -24, -46, 5, 5, '#FF4FD8'); ell(g, 24, -46, 5, 5, '#FF4FD8');
      for (var k = -1.5; k <= 1.5; k++) ell(g, k * 16, 38, 8, 6, '#3FB84F');
      g.fillStyle = '#6BE36B'; blob(g, 0, 6, 32, 34, 9, 0.06, Math.sin(t * 2) * 0.2); g.fill(); g.stroke();
      ell(g, -8, 18, 6, 4, 'rgba(255,255,255,.25)', false);
      eyes(g, -13, 13, -8, 7, '#fff', false); ell(g, 0, -22, 8, 8, '#fff');
      g.fillStyle = INK; g.beginPath(); g.arc(2, -21, 3.6, 0, 6.2832); g.fill();
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(-24, -18); g.lineTo(-6, -14); g.moveTo(24, -18); g.lineTo(6, -14); g.stroke(); g.lineWidth = 3;
      fangs(g, 0, 12, 28, 10);
    } else if (kind === 'plage') {
      var op = 0.35 + 0.3 * Math.abs(Math.sin(t * 4));
      g.lineWidth = 4; g.strokeStyle = '#B83220';
      for (var l = 0; l < 3; l++) { g.beginPath(); g.moveTo(-28, 14 + l * 7); g.lineTo(-44, 22 + l * 9); g.moveTo(28, 14 + l * 7); g.lineTo(44, 22 + l * 9); g.stroke(); }
      g.strokeStyle = INK; g.lineWidth = 3;
      [-1, 1].forEach(function (sd) {
        g.beginPath(); g.moveTo(sd * 24, 0); g.lineTo(sd * 36, -10); g.stroke();
        g.fillStyle = '#FF5A3C'; g.beginPath(); g.arc(sd * 40, -16, 15, -1.5708 + op, -1.5708 - op + 6.2832); g.lineTo(sd * 40, -16); g.closePath(); g.fill(); g.stroke();
      });
      g.beginPath(); g.moveTo(-8, -8); g.lineTo(-11, -26); g.moveTo(8, -8); g.lineTo(11, -26); g.stroke();
      ell(g, 0, 12, 34, 24, '#FF5A3C');
      ell(g, -10, 4, 8, 4, 'rgba(255,255,255,.3)', false);
      eyes(g, -11, 11, -28, 6, '#fff', true);
      g.beginPath(); g.moveTo(-10, 18); g.quadraticCurveTo(0, 12, 10, 18); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-6, 16); g.lineTo(-4, 21); g.lineTo(-2, 15); g.moveTo(6, 16); g.lineTo(4, 21); g.lineTo(2, 15); g.fill();
    } else if (kind === 'printemps') {
      var fl = Math.abs(Math.sin(t * 28));
      g.fillStyle = 'rgba(220,240,255,.75)';
      g.save(); g.translate(-22, -16); g.rotate(-0.5); g.scale(1, 0.4 + fl * 0.6); ell(g, -10, 0, 18, 11); g.restore();
      g.save(); g.translate(22, -16); g.rotate(0.5); g.scale(1, 0.4 + fl * 0.6); ell(g, 10, 0, 18, 11); g.restore();
      g.fillStyle = '#2B2140'; g.beginPath(); g.moveTo(-6, 38); g.lineTo(0, 50); g.lineTo(6, 38); g.closePath(); g.fill(); g.stroke();
      g.save(); g.beginPath(); g.ellipse(0, 12, 28, 30, 0, 0, 6.2832); g.fillStyle = '#FFD23F'; g.fill(); g.clip();
      g.fillStyle = '#2B2140'; g.fillRect(-30, 6, 60, 8); g.fillRect(-30, 22, 60, 8); g.restore();
      ell(g, 0, 12, 28, 30, null);
      g.beginPath(); g.moveTo(-6, -30); g.quadraticCurveTo(-12, -46, -20, -44); g.moveTo(6, -30); g.quadraticCurveTo(12, -46, 20, -44); g.stroke();
      ell(g, -20, -44, 3.5, 3.5, '#2B2140'); ell(g, 20, -44, 3.5, 3.5, '#2B2140');
      ell(g, 0, -18, 18, 16, '#FFC21F');
      ell(g, -8, -20, 6, 7, '#2B2140'); ell(g, 8, -20, 6, 7, '#2B2140');
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-6, -23, 2, 0, 6.2832); g.arc(10, -23, 2, 0, 6.2832); g.fill();
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(-16, -30); g.lineTo(-4, -26); g.moveTo(16, -30); g.lineTo(4, -26); g.stroke(); g.lineWidth = 3;
      g.beginPath(); g.moveTo(-6, -8); g.lineTo(0, -11); g.lineTo(6, -8); g.stroke();
    } else {
      g.fillStyle = '#3A2A7A'; g.beginPath(); g.moveTo(-18, -28); g.lineTo(-30, -48); g.lineTo(-8, -34); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(18, -28); g.lineTo(30, -48); g.lineTo(8, -34); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#5B3FD1'; blob(g, 0, 6, 32, 36, 10, 0.12, t * 0.4); g.fill(); g.stroke();
      eyes(g, -10, 10, -8, 6, '#FFF36B', true);
      fangs(g, 0, 10, 22, 8);
    }
    g.restore();
  }

  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk mo"><div class="pk-hud"><span class="pk-pill mo-rd">Manche 1</span><span class="pk-pill mo-t">60 s</span><span class="pk-pill sun mo-sc">0</span></div>' +
      '<div class="mo-sub"><span class="mo-role-chip"></span><span class="mo-gens"></span></div>' +
      '<div class="mo-sta"><i></i></div>' +
      '<button class="pk-btn mo-b mo-spr" data-k="spr">Sprint</button>' +
      '<button class="pk-btn mo-b mo-c" data-k="c"><span>Charge</span></button>' +
      '<button class="pk-btn mo-b mo-r" data-k="r"><span>Rugir</span></button>' +
      '<button class="pk-btn mo-b mo-tr" data-k="t"><span>Piège</span></button>' +
      '<div class="pk-hint mo-hint"></div><div class="mo-msg"></div><div class="mo-card"></div><div class="mo-flash"></div></div>';
    var root = el.querySelector('.mo');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0.1), fx: PK.FX(), cv: PK.canvas(root), snap: null, t: 0, bake: null, bakeKey: '', cam: null, camSeed: 0,
      evSeen: 0, strs: {}, beat: 0, fog: document.createElement('canvas') };
    root.insertBefore(v.cv.cv, root.firstChild);
    v.send = PK.sender(ctx);
    v.joy = PK.joystick(root, function (x, y) { v.send.set(x, y); });
    var spr = function (on) { if (v && v.snap && v.snap.mon !== ctx.me) ctx.send({ t: 'sp', on: on ? 1 : 0 }); };
    var ab = function (k) {
      var s = v && v.snap; if (!s || s.ph !== 'play' || s.mon !== ctx.me) return;
      var cd = s.my[{ c: 0, r: 1, t: 2 }[k]]; if (cd > 0) { ctx.sfx('error'); return; }
      ctx.send({ t: 'ab', k: k }); ctx.vibrate(25); ctx.sfx(k === 'c' ? 'whoosh' : 'tap');
    };
    root.querySelectorAll('.mo-b').forEach(function (b) {
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation(); b.classList.add('press');
        if (b.dataset.k === 'spr') { spr(true); try { b.setPointerCapture(e.pointerId); } catch (er) {} } else ab(b.dataset.k);
      });
      var up = function () { b.classList.remove('press'); if (b.dataset.k === 'spr') spr(false); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    v.kd = function (e) {
      if (e.repeat) return;
      var k = e.key.toLowerCase();
      if (k === ' ' || k === 'shift') { e.preventDefault(); if (v.snap && v.snap.mon === ctx.me) ab('c'); else spr(true); }
      else if (k === 'e') ab('r'); else if (k === 'f') ab('t');
    };
    v.ku = function (e) { var k = e.key.toLowerCase(); if (k === ' ' || k === 'shift') spr(false); };
    global.addEventListener('keydown', v.kd); global.addEventListener('keyup', v.ku);
    v.stop = PK.loop(frame);
  }
  function setH(sel, html) { if (v.strs[sel] === html) return; v.strs[sel] = html; v.root.querySelector(sel).innerHTML = html; }
  function pname(ctx, pid) { return (ctx.player(pid) || { name: '?' }).name; }
  function bolt(on) { return '<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="8" fill="' + (on ? '#FFE14D' : '#4A4560') + '" stroke="#1E1A3A" stroke-width="2.5"/><path d="M11 4 L6 11 H10 L9 16 L14 9 H10 Z" fill="' + (on ? '#1E1A3A' : '#8A85A0') + '"/></svg>'; }
  function portrait(kind, size) {
    var c = document.createElement('canvas'), d = Math.min(2, global.devicePixelRatio || 1);
    c.width = size * d; c.height = size * d; c.style.width = size + 'px'; c.style.height = size + 'px';
    var g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); drawMonster(g, kind, size / 2, size * 0.47, size * 0.82, 0.3, 1, {});
    return c;
  }
  function roleCard(s, ctx) {
    var card = v.root.querySelector('.mo-card'), PK = K(), kind = monKind(ctx), isM = s.mon === ctx.me;
    card.className = 'mo-card on ' + (isM ? 'is-mon' : 'is-surv');
    card.innerHTML = '<div class="mo-cin"><div class="mo-rdl">Manche ' + s.rd + ' / ' + s.nr + '</div>' +
      '<h3>' + (isM ? 'Tu es le Monstre&nbsp;!' : 'Survis 60&nbsp;secondes&nbsp;!') + '</h3><div class="mo-por"></div>' +
      (isM ? '<p class="mo-who">Tu incarnes <b>' + PK.esc(monName(kind)) + '</b></p><ul><li><b>Attrape</b> les survivants en les touchant</li><li><b>Charge</b> : ruée rapide</li><li><b>Rugir</b> : ralentit ceux qui sont près</li><li><b>Piège</b> : pose des ronces invisibles</li></ul><p class="mo-tip">Ta vue est limitée : cherche-les !</p>'
        : '<p class="mo-who">Le monstre : <b>' + PK.esc(pname(ctx, s.mon)) + '</b> (' + PK.esc(monName(kind)) + ')</p><ul><li><b>Sprint</b> : maintiens le bouton</li><li><b>Buissons</b> : invisible de loin</li><li><b>3 lanternes</b> : reste à côté pour éblouir le monstre</li><li><b>Cages</b> : reste 3 s à côté pour libérer</li></ul>') +
      '<div class="mo-cd">' + (s.rc || '') + '</div></div>';
    card.querySelector('.mo-por').appendChild(portrait(kind, 92));
    ctx.vibrate(isM ? [140, 60, 220] : [60, 40, 60]);
    ctx.sfx(isM ? 'alert' : 'turn');
    if (isM) { PK.tone(110, 0.5, 'sawtooth'); PK.tone(82, 0.7, 'sawtooth'); }
  }
  function roundCard(s, ctx) {
    var card = v.root.querySelector('.mo-card'), PK = K(), why = s.res && s.res.why;
    var title = why === 'all' ? 'Tous attrapés !' : why === 'left' ? 'Le monstre est parti' : why === 'empty' ? 'Plus de survivants' : 'Temps écoulé : bravo les survivants !';
    var ids = s.ids.slice().sort(function (a, b) { return (s.rs[b] || 0) - (s.rs[a] || 0); });
    card.className = 'mo-card on is-end';
    card.innerHTML = '<div class="mo-cin"><div class="mo-rdl">Fin de la manche ' + s.rd + ' / ' + s.nr + '</div><h3 class="sm">' + PK.esc(title) + '</h3>' +
      ids.map(function (p) {
        var you = p === ctx.me;
        return '<div class="pk-row' + (you ? ' me' : '') + '">' + ctx.avatar(p, 28) + '<span class="n">' + PK.esc(pname(ctx, p)) + (p === s.mon ? ' <em>monstre</em>' : '') + '</span><b>+' + (s.rs[p] || 0) + '</b><em>' + (s.sc[p] || 0) + ' pts</em></div>';
      }).join('') + '</div>';
  }
  function render(s, ctx) {
    if (!v) return;
    var PK = K(), prev = v.snap; v.snap = s; v.ctx = ctx; v.ip.push(s);
    var isM = s.mon === ctx.me, mi = s.ids.indexOf(ctx.me), me = mi >= 0 ? s.p[mi] : 0;
    v.root.classList.toggle('as-mon', isM); v.root.classList.toggle('as-surv', !isM);
    setH('.mo-rd', 'Manche ' + s.rd + '<small>/' + s.nr + '</small>');
    var tl = v.root.querySelector('.mo-t'); tl.textContent = s.tl + ' s'; tl.className = 'pk-pill mo-t' + (s.ph === 'play' && s.tl <= 10 ? ' hot' : '');
    setH('.mo-sc', (s.sc[ctx.me] || 0) + '<small>pts</small>');
    setH('.mo-gens', s.g.map(function (x) { return bolt(x >= 1); }).join(''));
    setH('.mo-role-chip', isM ? 'Monstre' : me && me[2] ? 'En cage' : me && (me[3] & 1) ? 'Caché' : 'Survivant');
    v.root.querySelector('.mo-role-chip').className = 'mo-role-chip' + (isM ? ' mon' : me && me[2] ? ' cage' : me && (me[3] & 1) ? ' hid' : '');
    if (isM) {
      ['c', 'r', 'tr'].forEach(function (k, i) {
        var b = v.root.querySelector('.mo-' + k), cd = s.my[i] || 0, tot = [CD_C, CD_R, CD_T][i];
        b.classList.toggle('cd', cd > 0); b.style.setProperty('--cd', Math.min(1, cd / tot).toFixed(2));
        b.dataset.n = cd > 0 ? Math.ceil(cd) : '';
      });
      v.root.querySelector('.mo-tr span').textContent = 'Piège ' + (MAX_TRAPS - (s.my[3] || 0));
    } else {
      var sta = s.my[0] == null ? 1 : s.my[0];
      var bar = v.root.querySelector('.mo-sta i'); bar.style.width = Math.round(sta * 100) + '%';
      v.root.querySelector('.mo-sta').className = 'mo-sta' + (s.my[1] ? ' ex' : '') + (me && (me[3] & 16) ? ' on' : '');
      v.root.querySelector('.mo-spr').classList.toggle('cd', !!(s.my[1] || s.my[3] > 0));
    }
    var hint = isM ? 'Glisse pour bouger · touche-les pour les attraper' : me && me[2] ? 'Attends qu’un ami reste 3 s près de ta cage' : 'Glisse pour bouger · cache-toi, allume les lanternes';
    setH('.mo-hint', s.ph === 'play' ? hint : '');
    var msg = '';
    if (s.ph === 'play' && !isM && me) {
      if (me[2]) msg = 'Tu es en cage !';
      else if (me[3] & 2) msg = 'Pris dans les ronces !';
      else if (me[3] & 4) msg = 'Ralenti !';
    }
    if (s.ph === 'play' && isM && me && (me[3] & 32)) msg = s.fl ? 'Ébloui !' : 'Sonné !';
    setH('.mo-msg', msg ? '<span>' + PK.esc(msg) + '</span>' : '');
    // phases
    var newPh = !prev || prev.ph !== s.ph || prev.rd !== s.rd;
    if (newPh) {
      var card = v.root.querySelector('.mo-card');
      if (s.ph === 'role') roleCard(s, ctx);
      else if (s.ph === 'end') { roundCard(s, ctx); ctx.sfx(s.res && s.res.why === 'all' ? (isM ? 'win' : 'bad') : (isM ? 'bad' : 'win')); }
      else { card.className = 'mo-card'; card.innerHTML = ''; }
      if (s.ph === 'play') { PK.banner(v.root, isM ? 'Chasse !' : 'Cours !', isM ? 'bad' : 'gold'); ctx.sfx('go'); }
      if (s.ph === 'over') {
        var ids = s.ids.slice().sort(function (a, b) { return (s.sc[b] - s.sc[a]) || ((s.ca[b] + s.re[b]) - (s.ca[a] + s.re[a])); });
        PK.endBoard(v.root, ctx, ids.map(function (p) {
          var sub = []; if (s.ca[p]) sub.push(s.ca[p] + ' capture' + (s.ca[p] > 1 ? 's' : '')); if (s.re[p]) sub.push(s.re[p] + ' sauvetage' + (s.re[p] > 1 ? 's' : ''));
          return { pid: p, val: s.sc[p] + ' pts', sub: sub.join(', ') };
        }), 'Le Monstre : bilan');
        ctx.sfx('fanfare');
      }
    }
    if (s.ph === 'role') { var cdEl = v.root.querySelector('.mo-cd'); if (cdEl && cdEl.textContent !== String(s.rc)) { cdEl.textContent = s.rc; if (s.rc) ctx.sfx('tick'); } }
    // évènements
    s.ev.forEach(function (e) {
      if (e.id <= v.evSeen) return;
      v.evSeen = e.id;
      if (!prev) return;
      onEvent(e, s, ctx, isM);
    });
  }
  function onEvent(e, s, ctx, isM) {
    var PK = K(), sp = e.x != null ? toScreen(e.x, e.y) : null;
    if (e.k === 'catch') {
      if (sp) { v.fx.burst(sp.x, sp.y, ['#FF4F6D', '#fff', '#FFD23F'], 20, 200); v.fx.text(sp.x, sp.y - 20, 'Attrapé !', '#FF6B81'); }
      if (e.who === ctx.me) { PK.banner(v.root, 'Attrapé !', 'bad'); ctx.vibrate([200, 80, 200]); ctx.sfx('bad'); v.fx.shake(14); }
      else if (isM) { PK.banner(v.root, '+' + PTS.catch, 'gold'); ctx.vibrate(60); ctx.sfx('win'); v.fx.shake(8); }
      else ctx.sfx('alert');
    } else if (e.k === 'rescue') {
      if (sp) { v.fx.burst(sp.x, sp.y, ['#2EE6A8', '#fff', '#FFD23F'], 22, 180); v.fx.text(sp.x, sp.y - 24, 'Libérés !', '#2EE6A8'); }
      if (e.who.indexOf(ctx.me) >= 0) { PK.banner(v.root, 'Libre !', 'gold'); ctx.vibrate([40, 30, 40]); ctx.sfx('win'); }
      else if (e.by.indexOf(ctx.me) >= 0) { PK.banner(v.root, 'Sauvetage !', 'gold'); ctx.vibrate(40); ctx.sfx('win'); }
      else ctx.sfx('ding');
    } else if (e.k === 'gen' || e.k === 'allgen') {
      var fl = v.root.querySelector('.mo-flash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
      if (sp) v.fx.burst(sp.x, sp.y, ['#FFE14D', '#fff'], 26, 220);
      PK.banner(v.root, isM ? 'Ébloui !' : e.k === 'allgen' ? 'Toutes allumées !' : 'Lanterne allumée !', isM ? 'bad' : 'gold');
      ctx.sfx(isM ? 'bad' : 'ding'); ctx.vibrate(isM ? [80, 40, 80] : 40); if (isM) v.fx.shake(10);
    } else if (e.k === 'roar') {
      PK.tone(70, 0.6, 'sawtooth'); PK.tone(96, 0.45, 'square');
      v.fx.shake(isM ? 6 : 10); if (!isM) ctx.vibrate([100, 30, 100]);
    } else if (e.k === 'trap') {
      if (e.who === ctx.me) { PK.banner(v.root, 'Piégé !', 'bad'); ctx.vibrate([60, 30, 160]); ctx.sfx('bad'); }
      else if (isM) { PK.banner(v.root, 'Un piège a pris !', 'small'); ctx.sfx('ding'); ctx.vibrate(30); }
      if (sp) v.fx.burst(sp.x, sp.y, ['#5BB84A', '#2E6B2A', '#fff'], 14, 140);
    } else if (e.k === 'bonk' && isM) { ctx.sfx('bad'); v.fx.shake(8); }
  }
  var geo = { ox: 0, oy: 0, c: 40 };
  function toScreen(x, y) { return { x: geo.ox + x * geo.c, y: geo.oy + y * geo.c }; }
  function bakeMap(m, pal, c, dark) {
    var PK = K(), oc = document.createElement('canvas'), dpr = Math.min(2, global.devicePixelRatio || 1);
    while (W * c * dpr > 2400 && dpr > 1) dpr -= 0.25;
    oc.width = Math.ceil(W * c * dpr); oc.height = Math.ceil(H * c * dpr);
    var g = oc.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var x, y, r = PK.rng(m.floor.length * 13 + m.gens[0][0]), decoN = PK.decos(v.ctx);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      g.fillStyle = (x + y) % 2 ? pal.ground : PK.shade(pal.ground, dark ? 0.06 : -0.06);
      g.fillRect(x * c, y * c, c + 0.5, c + 0.5);
    }
    // touffes au sol
    g.fillStyle = PK.shade(pal.ground2, dark ? 0.15 : -0.1);
    for (var i = 0; i < 90; i++) { var fx = r() * W * c, fy = r() * H * c; g.beginPath(); g.arc(fx, fy, c * (0.04 + r() * 0.05), 0, 6.283); g.fill(); }
    // cages (sol)
    m.cages.forEach(function (cg) { g.fillStyle = 'rgba(30,26,58,.35)'; PK.round(g, cg[0] * c - c * 0.15, cg[1] * c - c * 0.15, c * 1.3, c * 1.3, c * 0.3); g.fill(); });
    // buissons
    var bush = PK.lum(pal.ground) > 0.5 ? '#3E8B4A' : '#2C6A38';
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (m.g[y][x] === 2) {
      g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x * c + c / 2, y * c + c * 0.78, c * 0.55, c * 0.2, 0, 0, 6.283); g.fill();
      g.fillStyle = bush; g.strokeStyle = INK; g.lineWidth = 2;
      for (var b = 0; b < 4; b++) { var ang = b * 1.57 + 0.6, bx = x * c + c / 2 + Math.cos(ang) * c * 0.22, by = y * c + c / 2 + Math.sin(ang) * c * 0.2; g.beginPath(); g.arc(bx, by, c * 0.32, 0, 6.283); g.fill(); g.stroke(); }
      g.beginPath(); g.arc(x * c + c / 2, y * c + c / 2, c * 0.3, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x * c + c * 0.38, y * c + c * 0.36, c * 0.1, 0, 6.283); g.fill();
    }
    // rochers / blocs
    var top = dark ? PK.shade(pal.ground, 0.35) : PK.shade(pal.ground2, -0.3), face = dark ? PK.shade(pal.ground, 0.12) : PK.shade(pal.ground2, -0.52);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (m.g[y][x] === 1) {
      var below = y < H - 1 && m.g[y + 1][x] !== 1, lift = c * 0.26;
      if (below) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x * c, (y + 1) * c, c, c * 0.2); g.fillStyle = face; g.fillRect(x * c, y * c + c - lift, c, lift); }
      g.fillStyle = top; g.fillRect(x * c, y * c, c, c - (below ? lift : 0));
    }
    g.strokeStyle = INK; g.lineWidth = 2;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (m.g[y][x] === 1) {
      g.beginPath();
      if (y > 0 && m.g[y - 1][x] !== 1) { g.moveTo(x * c, y * c); g.lineTo(x * c + c, y * c); }
      if (y < H - 1 && m.g[y + 1][x] !== 1) { g.moveTo(x * c, y * c + c); g.lineTo(x * c + c, y * c + c); }
      if (x > 0 && m.g[y][x - 1] !== 1) { g.moveTo(x * c, y * c); g.lineTo(x * c, y * c + c); }
      if (x < W - 1 && m.g[y][x + 1] !== 1) { g.moveTo(x * c + c, y * c); g.lineTo(x * c + c, y * c + c); }
      g.stroke();
    }
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) if (m.g[y][x] === 1 && r() < 0.3) PK.draw(g, PK.deco(decoN[Math.floor(r() * decoN.length)]), x * c + c / 2, y * c + c * 0.38, c * 0.95);
    return oc;
  }
  function drawGen(g, x, y, c, prog, t) {
    var PK = K(), on = prog >= 1;
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y + c * 0.38, c * 0.4, c * 0.13, 0, 0, 6.283); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2.5;
    g.fillStyle = '#5A5470'; PK.round(g, x - c * 0.32, y + c * 0.05, c * 0.64, c * 0.34, c * 0.08); g.fill(); g.stroke();
    g.fillStyle = '#3B3650'; g.fillRect(x - c * 0.06, y - c * 0.32, c * 0.12, c * 0.38); g.strokeRect(x - c * 0.06, y - c * 0.32, c * 0.12, c * 0.38);
    g.fillStyle = on ? '#FFF4A8' : prog > 0 ? 'rgb(' + Math.round(120 + prog * 120) + ',' + Math.round(110 + prog * 110) + ',90)' : '#6E6A80';
    g.beginPath(); g.arc(x, y - c * 0.38, c * 0.2, 0, 6.283); g.fill(); g.stroke();
    if (prog > 0 && !on) {
      g.strokeStyle = '#FFD23F'; g.lineWidth = Math.max(3, c * 0.09);
      g.beginPath(); g.arc(x, y - c * 0.05, c * 0.62, -1.57, -1.57 + prog * 6.283); g.stroke();
    }
    if (!on) { g.fillStyle = '#FFE14D'; g.font = '800 ' + Math.round(c * 0.26) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⚡', x, y + c * 0.22); }
  }
  function drawGlow(g, x, y, R, col, a) {
    var gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 6.283); g.fill();
  }
  function drawCageBars(g, x, y, c, rp) {
    g.strokeStyle = INK; g.lineWidth = 3;
    g.fillStyle = 'rgba(160,170,190,.35)'; K().round(g, x - c * 0.55, y - c * 0.7, c * 1.1, c * 1.15, c * 0.12); g.fill(); g.stroke();
    g.strokeStyle = '#C8CEDA'; g.lineWidth = Math.max(2, c * 0.06);
    for (var i = 1; i < 5; i++) { var bx = x - c * 0.55 + i * c * 0.22; g.beginPath(); g.moveTo(bx, y - c * 0.68); g.lineTo(bx, y + c * 0.43); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = 2.5; g.fillStyle = '#8A90A6'; K().round(g, x - c * 0.62, y - c * 0.8, c * 1.24, c * 0.18, c * 0.06); g.fill(); g.stroke();
    if (rp > 0) {
      g.strokeStyle = '#2EE6A8'; g.lineWidth = Math.max(4, c * 0.11);
      g.beginPath(); g.arc(x, y - c * 0.1, c * 0.85, -1.57, -1.57 + rp * 6.283); g.stroke();
    }
  }
  function drawTrap(g, x, y, c, arming, t) {
    g.save(); g.globalAlpha = arming ? 0.5 : 0.95;
    g.fillStyle = 'rgba(30,26,58,.45)'; g.beginPath(); g.ellipse(x, y, c * 0.36, c * 0.24, 0, 0, 6.283); g.fill();
    g.strokeStyle = '#3E7B2E'; g.lineWidth = Math.max(2, c * 0.07);
    for (var i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x, y, c * (0.18 + i * 0.07), c * (0.12 + i * 0.05), i * 0.9, 0, 5); g.stroke(); }
    g.fillStyle = '#E8ECF5'; g.strokeStyle = INK; g.lineWidth = 1.2;
    for (var k = 0; k < 7; k++) { var a = k * 0.9 + 0.3, px = x + Math.cos(a) * c * 0.3, py = y + Math.sin(a) * c * 0.2; g.beginPath(); g.moveTo(px - c * 0.04, py); g.lineTo(px, py - c * 0.1); g.lineTo(px + c * 0.04, py); g.closePath(); g.fill(); g.stroke(); }
    g.restore();
  }
  function edgeArrow(g, Wp, Hp, x, y, col, label) {
    var M = 28, top = 86;
    var bot = Hp - 130;
    if (x > M && x < Wp - M && y > top && y < bot) return;
    var cx = Wp / 2, cy = Hp / 2, dx = x - cx, dy = y - cy, k = Math.min((Wp / 2 - M) / Math.abs(dx || 1e-6), (Hp / 2 - M - 30) / Math.abs(dy || 1e-6));
    var ax = cx + dx * k, ay = K().clamp(cy + dy * k, top, bot), a = Math.atan2(dy, dx);
    g.save(); g.translate(ax, ay);
    g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, 13, 0, 6.283); g.fill(); g.stroke();
    g.rotate(a); g.beginPath(); g.moveTo(22, 0); g.lineTo(13, -7); g.lineTo(13, 7); g.closePath(); g.fill(); g.stroke();
    g.rotate(-a); g.fillStyle = INK; g.font = '800 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 1);
    g.restore();
  }
  function frame(dt) {
    var PK = K(), cv = v.cv, g = cv.g, ctx = v.ctx, pal = PK.pal(ctx);
    cv.resize(); v.t += dt; v.fx.update(dt);
    var Wp = cv.w, Hp = cv.h, s = v.snap;
    var dark = PK.lum(pal.ground) < 0.35;
    g.fillStyle = PK.shade(pal.sky, -0.55); g.fillRect(0, 0, Wp, Hp);
    if (!s) return;
    var m = makeMap(s.seed), c = Math.round(PK.clamp(Math.min(Wp / 9.5, (Hp - 40) / 12.5), 26, 62));
    var key = s.seed + ':' + c + ':' + (ctx.theme ? ctx.theme.id : '');
    if (key !== v.bakeKey) { v.bakeKey = key; v.bake = bakeMap(m, pal, c, dark); v.bakeTries = 0; }
    else if (v.bakeTries < 20 && (v.bakeTries = (v.bakeTries || 0) + 1) % 10 === 0) v.bake = bakeMap(m, pal, c, dark);
    var sm = v.ip.sample(), isM = s.mon === ctx.me, kind = monKind(ctx);
    // entités interpolées (seulement si visibles dans les deux snapshots de la même manche)
    var list = [], meP = null;
    if (sm) {
      var a = sm.a, b = sm.b, kk = sm.k;
      b.ids.forEach(function (pid, i) {
        var pb = b.p[i]; if (!pb) return;
        var j = a.seed === b.seed ? a.ids.indexOf(pid) : -1, pa = j >= 0 && a.p[j] ? a.p[j] : pb;
        var o = { pid: pid, x: PK.lerp(pa[0], pb[0], kk), y: PK.lerp(pa[1], pb[1], kk), cag: pb[2], f: pb[3], mon: pid === b.mon, mv: Math.abs(pa[0] - pb[0]) + Math.abs(pa[1] - pb[1]) > 0.01, dx: pb[0] - pa[0] };
        list.push(o); if (pid === ctx.me) meP = o;
      });
    }
    var target = meP || { x: CX + 0.5, y: CY + 0.5 };
    if (!v.cam || v.camSeed !== s.seed) { v.cam = { x: target.x, y: target.y }; v.camSeed = s.seed; }
    var kc = 1 - Math.exp(-dt * 10); v.cam.x += (target.x - v.cam.x) * kc; v.cam.y += (target.y - v.cam.y) * kc;
    var o = v.fx.offset();
    geo.c = c; geo.ox = Math.round(Wp / 2 - v.cam.x * c + o.x); geo.oy = Math.round(Hp / 2 + 14 - v.cam.y * c + o.y);
    g.save(); g.translate(geo.ox, geo.oy);
    if (v.bake) g.drawImage(v.bake, 0, 0, W * c, H * c);
    // lanternes, cages, pièges (sous le brouillard)
    m.gens.forEach(function (gp, gi) { drawGen(g, gp[0] * c + c / 2, gp[1] * c + c / 2, c, s.g[gi], v.t); });
    m.cages.forEach(function (cg) { g.strokeStyle = 'rgba(30,26,58,.5)'; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.arc(cg[0] * c + c / 2, cg[1] * c + c / 2, CAGE_D * c, 0, 6.283); g.stroke(); g.setLineDash([]); });
    s.tr.forEach(function (t) { drawTrap(g, t[0] * c, t[1] * c, c, t[2], v.t); });
    g.restore();
    // brouillard
    if (meP && (s.ph === 'play' || s.ph === 'role')) {
      var fs = 0.5, fw = Math.ceil(Wp * fs), fh = Math.ceil(Hp * fs), fc = v.fog;
      if (fc.width !== fw || fc.height !== fh) { fc.width = fw; fc.height = fh; }
      var fg = fc.getContext('2d');
      fg.globalCompositeOperation = 'source-over'; fg.clearRect(0, 0, fw, fh);
      fg.fillStyle = isM ? 'rgba(6,4,18,.93)' : 'rgba(6,4,18,.8)'; fg.fillRect(0, 0, fw, fh);
      fg.globalCompositeOperation = 'destination-out';
      var px = (geo.ox + meP.x * c) * fs, py = (geo.oy + meP.y * c) * fs;
      var hole = function (R) { var gr = fg.createRadialGradient(px, py, 0, px, py, R); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.72, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); return gr; };
      var R1 = (isM ? VIS_M : VIS_S) * c * fs;
      fg.fillStyle = hole(R1); fg.beginPath(); fg.arc(px, py, R1, 0, 6.283); fg.fill();
      if (isM && s.fa != null) {
        var R2 = VIS_CONE * c * fs; fg.fillStyle = hole(R2);
        fg.beginPath(); fg.moveTo(px, py); fg.arc(px, py, R2, s.fa - CONE_A, s.fa + CONE_A); fg.closePath(); fg.fill();
      }
      // lanternes allumées : petite zone éclairée pour tous
      m.gens.forEach(function (gp, gi) { if (s.g[gi] >= 1) { var gx = (geo.ox + (gp[0] + 0.5) * c) * fs, gy = (geo.oy + (gp[1] + 0.5) * c) * fs, R = 1.6 * c * fs, gr = fg.createRadialGradient(gx, gy, 0, gx, gy, R); gr.addColorStop(0, 'rgba(0,0,0,.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); fg.fillStyle = gr; fg.beginPath(); fg.arc(gx, gy, R, 0, 6.283); fg.fill(); } });
      g.drawImage(fc, 0, 0, Wp, Hp);
    }
    g.save(); g.translate(geo.ox, geo.oy);
    m.gens.forEach(function (gp, gi) { if (s.g[gi] >= 1) drawGlow(g, gp[0] * c + c / 2, gp[1] * c + c * 0.12, c * (1.1 + 0.08 * Math.sin(v.t * 5 + gi)), 'rgba(255,240,150,A)', 0.55); });
    // entités (le serveur n'envoie que ce que je peux voir)
    var byCage = {};
    list.sort(function (p, q) { return p.y - q.y; }).forEach(function (p) {
      var x = p.x * c, y = p.y * c, pl = ctx.player(p.pid) || { skin: 'robot', color: '#999', name: '?' };
      if (p.mon) {
        var dir = p.dx < -0.005 ? -1 : p.dx > 0.005 ? 1 : (v.lastDir || 1); v.lastDir = dir;
        if (p.f & 128) { g.strokeStyle = 'rgba(255,79,109,.7)'; g.lineWidth = 4; for (var k = 0; k < 3; k++) { var rr = ((v.t * 3 + k / 3) % 1) * ROAR_R * c; g.globalAlpha = 1 - rr / (ROAR_R * c); g.beginPath(); g.arc(x, y, rr, 0, 6.283); g.stroke(); } g.globalAlpha = 1; }
        if (p.f & 64) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; for (var l = 0; l < 4; l++) { var oy2 = (l - 1.5) * c * 0.25; g.beginPath(); g.moveTo(x - dir * c * 0.8, y + oy2 - c * 0.2); g.lineTo(x - dir * c * (1.3 + Math.random() * 0.4), y + oy2 - c * 0.2); g.stroke(); } }
        if (!isM && (s.fl || (p.f & 128))) drawGlow(g, x, y - c * 0.3, c * 1.3, 'rgba(255,60,90,A)', 0.35);
        drawMonster(g, kind, x, y - c * 0.35, c * 1.7, v.t, dir, { moving: p.mv, charge: p.f & 64 });
        if (p.f & 32) { g.font = Math.round(c * 0.5) + 'px system-ui'; g.textAlign = 'center'; g.fillStyle = '#FFE14D'; for (var st = 0; st < 3; st++) { var an = v.t * 6 + st * 2.1; g.fillText('✦', x + Math.cos(an) * c * 0.6, y - c * 1.3 + Math.sin(an) * c * 0.15); } }
        if (isM) PK.meMarker(g, x, y - c * 1.35, v.t, '#FF4F6D');
        return;
      }
      if (p.cag) { var ck = Math.floor(p.x) + ',' + Math.floor(p.y); byCage[ck] = 1; }
      var alpha = (p.f & 1) ? 0.55 : (p.f & 8) && Math.floor(v.t * 10) % 2 ? 0.45 : 1;
      var d = c * (p.cag ? 0.62 : 0.95);
      if (p.f & 16) v.fx.burst(x, y + d * 0.3, 'rgba(255,255,255,.6)', 1, 30, 0.25, 5);
      PK.drawPlayer(g, pl, x, y - c * 0.1, d, { ring: p.pid === ctx.me ? '#FFD23F' : (p.f & 256) && isM ? '#FF4F6D' : null, alpha: alpha });
      if (p.f & 1) { g.fillStyle = 'rgba(62,139,74,.8)'; g.strokeStyle = INK; g.lineWidth = 1.5; for (var bl = 0; bl < 3; bl++) { g.beginPath(); g.arc(x + (bl - 1) * d * 0.32, y + d * 0.25, d * 0.22, 0, 6.283); g.fill(); g.stroke(); } }
      if (p.f & 2) drawTrap(g, x, y + d * 0.25, c, 0, v.t);
      if (p.f & 4 && !p.cag) { g.fillStyle = '#7FD3FF'; g.font = '800 ' + Math.round(c * 0.3) + 'px system-ui'; g.textAlign = 'center'; g.fillText('~', x, y - d * 0.75); }
      if (!p.cag && p.pid !== ctx.me && Wp > 330) { g.font = '800 ' + Math.max(10, Math.round(c * 0.26)) + 'px "Bricolage Grotesque", system-ui'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 3; g.strokeText(pl.name, x, y + d * 0.78); g.fillText(pl.name, x, y + d * 0.78); }
      if (p.pid === ctx.me && !p.cag) PK.meMarker(g, x, y - d * 0.75, v.t);
    });
    m.cages.forEach(function (cg, ci) { drawCageBars(g, cg[0] * c + c / 2, cg[1] * c + c / 2, c, s.cg[ci] || 0); });
    g.restore();
    // flèches hors écran
    if (s.ph === 'play') {
      if (!isM) {
        m.gens.forEach(function (gp, gi) { if (s.g[gi] < 1) { var q = toScreen(gp[0] + 0.5, gp[1] + 0.5); edgeArrow(g, Wp, Hp, q.x, q.y, '#FFE14D', '⚡'); } });
        Object.keys(byCage).forEach(function (k) { var xy = k.split(',').map(Number), q = toScreen(xy[0] + 0.5, xy[1] + 0.5); edgeArrow(g, Wp, Hp, q.x, q.y, '#2EE6A8', '!'); });
        list.forEach(function (p) { if (p.mon) { var q = toScreen(p.x, p.y); edgeArrow(g, Wp, Hp, q.x, q.y, '#FF4F6D', '!'); } });
      } else {
        m.gens.forEach(function (gp, gi) { if (s.g[gi] > 0 && s.g[gi] < 1) { var q = toScreen(gp[0] + 0.5, gp[1] + 0.5); edgeArrow(g, Wp, Hp, q.x, q.y, '#FFE14D', '⚡'); } });
      }
      // battement de cœur quand le monstre est tout près
      if (!isM && meP && !meP.cag) {
        var mon = list.filter(function (p) { return p.mon; })[0], md = mon ? Math.hypot(mon.x - meP.x, mon.y - meP.y) : 99;
        v.beat -= dt;
        if (md < 4.5 && v.beat <= 0) { PK.tone(58, 0.12, 'sine'); setTimeout(function () { PK.tone(52, 0.1, 'sine'); }, 140); v.beat = 0.35 + md * 0.12; }
        if (md < 4.5) { var vg = g.createRadialGradient(Wp / 2, Hp / 2, Math.min(Wp, Hp) * 0.3, Wp / 2, Hp / 2, Math.max(Wp, Hp) * 0.7); vg.addColorStop(0, 'rgba(255,30,60,0)'); vg.addColorStop(1, 'rgba(255,30,60,' + (0.35 * (1 - md / 4.5) * (0.7 + 0.3 * Math.sin(v.t * 9))).toFixed(3) + ')'); g.fillStyle = vg; g.fillRect(0, 0, Wp, Hp); }
      }
    }
    v.fx.draw(g);
  }
  function unmount() {
    if (!v) return;
    v.stop(); v.joy.destroy(); v.send.destroy(); v.cv.destroy();
    global.removeEventListener('keydown', v.kd); global.removeEventListener('keyup', v.ku);
    v.el.innerHTML = ''; v = null;
  }

  Core.registerGame({
    id: 'monstre', n: 'Le Monstre',
    desc: 'Un joueur est le Monstre, les autres doivent survivre 60 s : cachez-vous, allumez les lanternes et libérez vos amis des cages. Chacun sera le monstre à son tour !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><path d="M14 22 L10 8 L22 16 Z M50 22 L54 8 L42 16 Z" fill="#7A4FD1" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M10 36 C10 14 54 14 54 36 C54 52 44 58 32 58 C20 58 10 52 10 36 Z" fill="#5B3FD1" stroke="#1E1A3A" stroke-width="3"/><ellipse cx="23" cy="32" rx="6" ry="7" fill="#FFF36B" stroke="#1E1A3A" stroke-width="2.5"/><ellipse cx="41" cy="32" rx="6" ry="7" fill="#FFF36B" stroke="#1E1A3A" stroke-width="2.5"/><circle cx="24" cy="33" r="2.6" fill="#1E1A3A"/><circle cx="42" cy="33" r="2.6" fill="#1E1A3A"/><path d="M16 24 L28 28 M48 24 L36 28" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/><path d="M20 44 H44 L40 50 H24 Z" fill="#3A0F1E" stroke="#1E1A3A" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 44 L26 49 L28 44 M36 44 L38 49 L40 44" fill="#fff"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount,
    _test: { makeMap: makeMap, los: los, C: { ROUND_S: ROUND_S, ROLE_S: ROLE_S, END_S: END_S, RESCUE_T: RESCUE_T, PTS: PTS, CAGE_D: CAGE_D, GEN_D: GEN_D, BUSH_HIDE: BUSH_HIDE }, drawMonster: drawMonster }
  });
})(typeof window !== 'undefined' ? window : globalThis);
