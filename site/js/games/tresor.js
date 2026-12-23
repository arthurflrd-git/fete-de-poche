/* Chasse au trésor (id: tresor) — course dans un donjon vu de dessus, carte commune.
 * Ramasse pièces (1) et gemmes (5) ; piques qui sortent en rythme et rochers qui roulent font perdre 3 pièces.
 * La carte, les piques et les rochers sont déterministes (graine + temps hôte T) : seuls joueurs et pièces partent dans le snapshot.
 */
(function (global) {
  'use strict';
  var W = 13, H = 19, GAME_S = 75, READY_S = 1.5, PR = 0.32, SPEED = 4.2, SPIKE_P = 2.4, SPIKE_ON = 0.9, BOULDER_V = 3.2;
  function K() { return global.PartyKit; }

  /* ---------- carte déterministe ---------- */
  var mapCache = {};
  function makeMap(seed) {
    if (mapCache[seed]) return mapCache[seed];
    var r = K().rng(seed), g = [], x, y, i;
    for (y = 0; y < H; y++) { g.push([]); for (x = 0; x < W; x++) g[y].push(1); }
    // labyrinthe (cellules impaires) puis boucles
    var stack = [[1, 1]]; g[1][1] = 0;
    while (stack.length) {
      var c = stack[stack.length - 1], nb = [];
      [[2, 0], [-2, 0], [0, 2], [0, -2]].forEach(function (d) { var nx = c[0] + d[0], ny = c[1] + d[1]; if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && g[ny][nx]) nb.push([nx, ny, d]); });
      if (!nb.length) { stack.pop(); continue; }
      var n = nb[Math.floor(r() * nb.length)];
      g[c[1] + n[2][1] / 2][c[0] + n[2][0] / 2] = 0; g[n[1]][n[0]] = 0; stack.push([n[0], n[1]]);
    }
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) if (g[y][x] && r() < 0.2) {
      if ((g[y][x - 1] === 0 && g[y][x + 1] === 0) || (g[y - 1][x] === 0 && g[y + 1][x] === 0)) g[y][x] = 0;
    }
    function room(cx, cy, w, h) { for (var yy = cy; yy < cy + h; yy++) for (var xx = cx; xx < cx + w; xx++) if (xx > 0 && yy > 0 && xx < W - 1 && yy < H - 1) g[yy][xx] = 0; }
    room(5, 8, 3, 3); room(1, 1, 3, 3); room(W - 4, 1, 3, 3); room(1, H - 4, 3, 3); room(W - 4, H - 4, 3, 3);
    var spawns = [[1.5, 1.5], [W - 1.5, H - 1.5], [W - 1.5, 1.5], [1.5, H - 1.5], [2.5, 2.5], [W - 2.5, H - 2.5], [W - 2.5, 2.5], [2.5, H - 2.5]];
    var safe = function (x, y) { return (x < 4 && (y < 4 || y > H - 5)) || (x > W - 5 && (y < 4 || y > H - 5)); };
    // rochers : lignes droites de sol d'au moins 5 cases
    var runs = [];
    for (y = 1; y < H - 1; y++) { var s0 = -1; for (x = 1; x <= W - 1; x++) { if (x < W - 1 && !g[y][x]) { if (s0 < 0) s0 = x; } else { if (s0 >= 0 && x - s0 >= 5) runs.push({ h: 1, y: y, a: s0, b: x - 1 }); s0 = -1; } } }
    for (x = 1; x < W - 1; x++) { var t0 = -1; for (y = 1; y <= H - 1; y++) { if (y < H - 1 && !g[y][x]) { if (t0 < 0) t0 = y; } else { if (t0 >= 0 && y - t0 >= 5) runs.push({ h: 0, x: x, a: t0, b: y - 1 }); t0 = -1; } } }
    var boulders = [], used = {};
    for (i = 0; i < 40 && boulders.length < 3 && runs.length; i++) {
      var ru = runs[Math.floor(r() * runs.length)], key = (ru.h ? 'h' + ru.y : 'v' + ru.x);
      if (used[key]) continue; used[key] = 1; ru.off = r() * 10; boulders.push(ru);
    }
    var spikes = [], tries = 0;
    while (spikes.length < 12 && tries++ < 400) {
      x = 1 + Math.floor(r() * (W - 2)); y = 1 + Math.floor(r() * (H - 2));
      if (g[y][x] || safe(x, y) || spikes.some(function (s) { return s.x === x && s.y === y; })) continue;
      spikes.push({ x: x, y: y, off: r() * SPIKE_P });
    }
    var floor = [];
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) if (!g[y][x]) floor.push([x, y]);
    var m = { g: g, spikes: spikes, boulders: boulders, spawns: spawns, floor: floor };
    var keys = Object.keys(mapCache); if (keys.length > 6) delete mapCache[keys[0]];
    mapCache[seed] = m;
    return m;
  }
  function spikeState(sp, T) { var ph = (T + sp.off) % SPIKE_P; return ph < SPIKE_ON ? 2 : ph > SPIKE_P - 0.45 ? 1 : 0; } // 2 sorti, 1 bientôt
  function boulderPos(b, T) {
    var L = b.b - b.a, d = (T * BOULDER_V + b.off) % (2 * L), u = d < L ? d : 2 * L - d;
    return b.h ? { x: b.a + 0.5 + u, y: b.y + 0.5, dir: d < L ? 1 : -1 } : { x: b.x + 0.5, y: b.a + 0.5 + u, dir: d < L ? 1 : -1 };
  }
  function wall(m, x, y) { var cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= W || cy >= H || m.g[cy][cx] === 1; }
  function hits(m, x, y) { return wall(m, x - PR, y - PR) || wall(m, x + PR, y - PR) || wall(m, x - PR, y + PR) || wall(m, x + PR, y + PR); }

  /* ---------- hôte ---------- */
  function hostInit(players) {
    var st = { seed: K().seed(), ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'ready', pt: 0, pl: {}, coins: [], sc: {}, gems: {}, gone: {}, spawnT: 0, reported: false };
    var m = makeMap(st.seed);
    st.ids.forEach(function (pid, i) {
      var sp = m.spawns[i % 8];
      st.pl[pid] = { x: sp[0], y: sp[1], ix: 0, iy: 0, stun: 0, inv: 0, hit: 0 };
      st.sc[pid] = 0; st.gems[pid] = 0;
    });
    st.target = 10 + st.ids.length * 2;
    for (var i = 0; i < st.target; i++) addCoin(st, m);
    return st;
  }
  function addCoin(st, m, at, type) {
    var c = at;
    if (!c) {
      for (var t = 0; t < 30; t++) {
        var f = m.floor[Math.floor(Math.random() * m.floor.length)];
        if (st.coins.some(function (k) { return k[0] === f[0] && k[1] === f[1]; })) continue;
        if (m.spikes.some(function (s) { return s.x === f[0] && s.y === f[1]; })) continue;
        c = f; break;
      }
      if (!c) return;
    }
    st.coins.push([c[0], c[1], type || (Math.random() < 0.12 ? 2 : 1)]);
  }
  function hurt(st, m, pid, p, push) {
    if (p.inv > 0 || p.stun > 0) return;
    p.stun = 1.2; p.inv = 2.6; p.hit++;
    var lost = Math.min(3, st.sc[pid]); st.sc[pid] -= lost;
    if (push) { p.x += push.x * 0.4; p.y += push.y * 0.4; if (hits(m, p.x, p.y)) { p.x -= push.x * 0.4; p.y -= push.y * 0.4; } }
    var cx = Math.floor(p.x), cy = Math.floor(p.y), spots = [];
    for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
      var x = cx + dx, y = cy + dy;
      if ((dx || dy) && !wall(m, x + 0.5, y + 0.5) && !st.coins.some(function (k) { return k[0] === x && k[1] === y; })) spots.push([x, y]);
    }
    for (var i = 0; i < lost && spots.length; i++) st.coins.push(spots.splice(Math.floor(Math.random() * spots.length), 1)[0].concat([1]));
  }
  function hostTick(st, dt) {
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.T += dt; st.pt += dt;
    var m = makeMap(st.seed);
    if (st.ph === 'ready') { if (st.pt >= READY_S) { st.ph = 'play'; st.pt = 0; } return null; }
    if (st.pt >= GAME_S) { st.ph = 'over'; return null; }
    var steps = Math.max(1, Math.round(dt / (1 / 60))), h = dt / steps;
    var bs = m.boulders.map(function (b) { return boulderPos(b, st.T); });
    st.ids.forEach(function (pid) {
      var p = st.pl[pid]; if (!p || st.gone[pid]) return;
      p.inv = Math.max(0, p.inv - dt);
      if (p.stun > 0) { p.stun = Math.max(0, p.stun - dt); return; }
      for (var k = 0; k < steps; k++) {
        var nx = p.x + p.ix * SPEED * h, ny = p.y + p.iy * SPEED * h;
        if (!hits(m, nx, p.y)) p.x = nx;
        if (!hits(m, p.x, ny)) p.y = ny;
        // recentrage dans les couloirs
        var ax = Math.abs(p.ix), ay = Math.abs(p.iy);
        if (ax > 0.3 && ax >= ay) { var cy = Math.floor(p.y) + 0.5, ty = p.y + (cy - p.y) * Math.min(1, 10 * h); if (!hits(m, p.x, ty)) p.y = ty; }
        else if (ay > 0.3) { var cx = Math.floor(p.x) + 0.5, tx = p.x + (cx - p.x) * Math.min(1, 10 * h); if (!hits(m, tx, p.y)) p.x = tx; }
      }
      // pièges
      var gx = Math.floor(p.x), gy = Math.floor(p.y);
      m.spikes.forEach(function (s) { if (s.x === gx && s.y === gy && spikeState(s, st.T) === 2) hurt(st, m, pid, p); });
      bs.forEach(function (b) { var dx = p.x - b.x, dy = p.y - b.y; if (dx * dx + dy * dy < 0.62 * 0.62) { var l = Math.sqrt(dx * dx + dy * dy) || 1; hurt(st, m, pid, p, { x: dx / l, y: dy / l }); } });
      // ramassage
      if (p.stun > 0) return;
      for (var i = st.coins.length - 1; i >= 0; i--) {
        var c = st.coins[i], ddx = c[0] + 0.5 - p.x, ddy = c[1] + 0.5 - p.y;
        if (ddx * ddx + ddy * ddy < 0.5 * 0.5) { st.sc[pid] += c[2] === 2 ? 5 : 1; if (c[2] === 2) st.gems[pid]++; st.coins.splice(i, 1); }
      }
    });
    st.spawnT += dt;
    if (st.spawnT > 0.45 && st.coins.length < st.target) { st.spawnT = 0; addCoin(st, m); }
    return null;
  }
  function ranking(st) { return K().rank(st.ids, function (p) { return [st.gone[p] ? -1 : 0, st.sc[p], st.gems[p]]; }); }
  function hostInput(st, pid, m) { var p = st.pl[pid]; if (p && m && m.t === 'mv') { var v = K().vec(m); p.ix = v.x; p.iy = v.y; } }
  function hostLeave(st, pid) { st.gone[pid] = true; }
  function snapshot(st, pid) {
    var r2 = K().r2, ids = st.ids.filter(function (p) { return !st.gone[p]; });
    return {
      T: r2(st.T), ph: st.ph, seed: st.seed, me: pid, tl: Math.max(0, Math.ceil(GAME_S - (st.ph === 'play' ? st.pt : 0))), ids: ids,
      p: ids.map(function (q) { var p = st.pl[q]; return [r2(p.x), r2(p.y), p.stun > 0 ? 1 : 0, p.inv > 0 ? 1 : 0, p.hit]; }),
      c: st.coins, sc: st.sc, gm: st.gems
    };
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play' || Math.random() < LV(lv, 0.45, 0.15, 0.02)) return null;
    var i = s.ids.indexOf(pid); if (i < 0) return null;
    var me = s.p[i], m = makeMap(s.seed);
    var sx = Math.floor(me[0]), sy = Math.floor(me[1]);
    var danger = {};
    var careful = lv !== 'facile' || Math.random() < 0.4;
    if (careful) m.spikes.forEach(function (sp) { if (spikeState(sp, s.T + 0.3) || spikeState(sp, s.T)) danger[sp.x + ',' + sp.y] = 1; });
    if (careful) m.boulders.forEach(function (b) { var bp = boulderPos(b, s.T); danger[Math.floor(bp.x) + ',' + Math.floor(bp.y)] = 1; var bq = boulderPos(b, s.T + 0.3); danger[Math.floor(bq.x) + ',' + Math.floor(bq.y)] = 1; });
    var goal = {}; s.c.forEach(function (c) { goal[c[0] + ',' + c[1]] = c[2]; });
    // BFS jusqu'à la pièce la plus proche (gemme = « plus proche » de 4 cases)
    var prev = {}, q = [[sx, sy, 0]], seen = {}, best = null, bestScore = 1e9;
    seen[sx + ',' + sy] = 1;
    while (q.length) {
      var c = q.shift(), k = c[0] + ',' + c[1];
      if (goal[k]) {
        var sc = c[2] - (goal[k] === 2 ? 4 : 0) + Math.random() * LV(lv, 5, 2, 0.5);
        // le fort laisse tomber les pièces qu'un autre joueur atteindra avant lui
        if (lv === 'fort') s.p.forEach(function (o, j) { if (j !== i && Math.abs(o[0] - c[0] - 0.5) + Math.abs(o[1] - c[1] - 0.5) < c[2] - 1) sc += 4; });
        if (sc < bestScore) { bestScore = sc; best = c; } }
      if (c[2] > bestScore + 4) break;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nx = c[0] + d[0], ny = c[1] + d[1], nk = nx + ',' + ny;
        if (seen[nk] || m.g[ny] === undefined || m.g[ny][nx] !== 0 || (danger[nk] && c[2] < 2)) return;
        seen[nk] = 1; prev[nk] = k; q.push([nx, ny, c[2] + 1]);
      });
    }
    if (!best) return { t: 'mv', x: 0, y: 0 };
    var step = best[0] + ',' + best[1], start = sx + ',' + sy;
    while (prev[step] && prev[step] !== start) step = prev[step];
    var tgt = step.split(',').map(Number);
    if (step === start) tgt = [best[0], best[1]];
    var dx = tgt[0] + 0.5 - me[0], dy = tgt[1] + 0.5 - me[1], l = Math.hypot(dx, dy);
    if (l < 0.05) return null;
    var sp = LV(lv, 0.7, 1, 1);
    return { t: 'mv', x: Math.round(dx / l * sp * 20) / 20, y: Math.round(dy / l * sp * 20) / 20 };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk tr"><div class="pk-hud"><span class="pk-pill tr-t">75 s</span><span class="pk-pill tr-lead"></span><span class="pk-pill sun tr-sc">0</span></div><div class="pk-hint">Glisse n’importe où pour te déplacer</div></div>';
    var root = el.querySelector('.tr');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0.1), fx: PK.FX(), cv: PK.canvas(root), snap: null, t: 0, bake: null, bakeKey: '' };
    root.insertBefore(v.cv.cv, root.firstChild);
    v.send = PK.sender(ctx);
    v.joy = PK.joystick(root, function (x, y) { v.send.set(x, y); });
    v.stop = PK.loop(frame);
  }
  var geo = { ox: 0, oy: 0, c: 20 };
  function render(s, ctx) {
    if (!v) return;
    var PK = K(), prev = v.snap; v.snap = s; v.ctx = ctx; v.ip.push(s);
    var q = function (c) { return v.root.querySelector(c); };
    var tl = q('.tr-t'); tl.textContent = s.tl + ' s'; tl.className = 'pk-pill tr-t' + (s.ph === 'play' && s.tl <= 10 ? ' hot' : '');
    q('.tr-sc').innerHTML = '<svg viewBox="0 0 20 20" width="16" height="16" style="vertical-align:-2px"><circle cx="10" cy="10" r="8" fill="#FFD23F" stroke="#1E1A3A" stroke-width="2.5"/></svg> ' + (s.sc[ctx.me] || 0);
    var lead = s.ids.slice().sort(function (a, b) { return s.sc[b] - s.sc[a]; })[0];
    q('.tr-lead').innerHTML = lead ? '<small>1er</small> ' + PK.esc((ctx.player(lead) || { name: '?' }).name) + ' ' + s.sc[lead] : '';
    if (!prev || prev.ph !== s.ph) {
      if (s.ph === 'ready') PK.banner(v.root, 'Prêts ?', 'small');
      if (s.ph === 'play') { PK.banner(v.root, 'Ramassez !'); ctx.sfx('go'); }
      if (s.ph === 'over') {
        var ids = s.ids.slice().sort(function (a, b) { return (s.sc[b] - s.sc[a]) || (s.gm[b] - s.gm[a]); });
        PK.endBoard(v.root, ctx, ids.map(function (p) { return { pid: p, val: s.sc[p], sub: s.gm[p] ? s.gm[p] + ' gemme' + (s.gm[p] > 1 ? 's' : '') : '' }; }), 'Trésors ramassés');
        ctx.sfx('fanfare');
      }
    }
    if (prev && prev.ph === 'play') {
      s.ids.forEach(function (pid, i) {
        var j = prev.ids.indexOf(pid); if (j < 0) return;
        var b = s.p[i], sx = geo.ox + b[0] * geo.c, sy = geo.oy + b[1] * geo.c, d = s.sc[pid] - prev.sc[pid];
        if (b[4] > prev.p[j][4]) {
          v.fx.burst(sx, sy, ['#FF4F6D', '#fff', '#FFD23F'], 16, 170); v.fx.text(sx, sy - 16, d < 0 ? String(d) : 'Aïe !', '#FF6B81');
          if (pid === ctx.me) { ctx.sfx('bad'); ctx.vibrate([70, 40, 70]); v.fx.shake(10); }
        } else if (d > 0) {
          v.fx.burst(sx, sy, d >= 5 ? ['#3DF5FF', '#fff'] : ['#FFD23F', '#fff'], d >= 5 ? 16 : 7, 120, 0.5, 4);
          v.fx.text(sx, sy - 16, '+' + d, d >= 5 ? '#3DF5FF' : '#FFD23F', d >= 5 ? 26 : 18);
          if (pid === ctx.me) { ctx.sfx(d >= 5 ? 'win' : 'tap'); ctx.vibrate(d >= 5 ? 40 : 12); }
        }
      });
    }
  }
  function bakeMap(m, pal, c, W2, H2) {
    var PK = K(), oc = document.createElement('canvas'), dpr = Math.min(2, global.devicePixelRatio || 1);
    oc.width = Math.ceil(W2 * dpr); oc.height = Math.ceil(H2 * dpr);
    var g = oc.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var x, y, decoN = PK.decos(v.ctx), r = PK.rng(m.floor.length * 7 + 3);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (!m.g[y][x]) {
      g.fillStyle = (x + y) % 2 ? pal.ground : PK.shade(pal.ground, -0.07);
      g.fillRect(x * c, y * c, c + 0.5, c + 0.5);
    }
    // ombre portée des murs sur le sol
    g.fillStyle = 'rgba(0,0,0,.18)';
    for (y = 0; y < H - 1; y++) for (x = 0; x < W; x++) if (m.g[y][x] && !m.g[y + 1][x]) g.fillRect(x * c, (y + 1) * c, c, c * 0.25);
    var dark = PK.lum(pal.ground) < 0.35, top = dark ? PK.shade(pal.ground, 0.3) : PK.shade(pal.ground2, -0.28), face = dark ? PK.shade(pal.ground, 0.1) : PK.shade(pal.ground2, -0.5);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (m.g[y][x]) {
      var lift = c * 0.28;
      if (y === H - 1 || !m.g[y + 1][x]) { g.fillStyle = face; g.fillRect(x * c, y * c + c - lift, c, lift); }
      g.fillStyle = top; g.fillRect(x * c, y * c - (y === 0 ? 0 : lift * 0), c, c - (y === H - 1 || !m.g[y + 1][x] ? lift : 0));
    }
    // contours encre autour des blocs
    g.strokeStyle = '#1E1A3A'; g.lineWidth = 2;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (m.g[y][x]) {
      g.beginPath();
      if (y > 0 && !m.g[y - 1][x]) { g.moveTo(x * c, y * c); g.lineTo(x * c + c, y * c); }
      if (y < H - 1 && !m.g[y + 1][x]) { g.moveTo(x * c, y * c + c); g.lineTo(x * c + c, y * c + c); }
      if (x > 0 && !m.g[y][x - 1]) { g.moveTo(x * c, y * c); g.lineTo(x * c, y * c + c); }
      if (x < W - 1 && !m.g[y][x + 1]) { g.moveTo(x * c + c, y * c); g.lineTo(x * c + c, y * c + c); }
      g.stroke();
    }
    g.lineWidth = 3; g.strokeRect(1, 1, W * c - 2, H * c - 2);
    // décor du thème posé sur quelques murs
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (m.g[y][x] && r() < 0.12) PK.draw(g, PK.deco(decoN[Math.floor(r() * decoN.length)]), x * c + c / 2, y * c + c * 0.4, c * 0.95);
    return oc;
  }
  function frame(dt) {
    var PK = K(), cv = v.cv, g = cv.g, ctx = v.ctx, pal = PK.pal(ctx);
    cv.resize(); v.t += dt; v.fx.update(dt);
    var Wp = cv.w, Hp = cv.h, s = v.snap;
    g.fillStyle = PK.shade(pal.sky, -0.4); g.fillRect(0, 0, Wp, Hp);
    if (!s) return;
    var m = makeMap(s.seed), c = Math.floor(Math.min(Wp / W, (Hp - 46) / H));
    geo.c = c; geo.ox = Math.floor((Wp - c * W) / 2); geo.oy = Math.max(42, Math.floor((Hp - c * H) / 2 + 12));
    var key = s.seed + ':' + c + ':' + (ctx.theme ? ctx.theme.id : '');
    if (key !== v.bakeKey) { v.bakeKey = key; v.bake = bakeMap(m, pal, c, c * W, c * H); v.bakeTries = 0; }
    else if (v.bakeTries < 20 && (v.bakeTries = (v.bakeTries || 0) + 1) % 10 === 0) v.bake = bakeMap(m, pal, c, c * W, c * H); // décor SVG chargé entre-temps
    var o = v.fx.offset();
    g.save(); g.translate(geo.ox + o.x, geo.oy + o.y);
    g.drawImage(v.bake, 0, 0, c * W, c * H);
    var sm = v.ip.sample(), T = sm ? sm.t : s.T;
    // piques
    m.spikes.forEach(function (sp) {
      var st = spikeState(sp, T), x = sp.x * c, y = sp.y * c;
      g.fillStyle = 'rgba(30,26,58,.35)'; g.fillRect(x + c * 0.12, y + c * 0.12, c * 0.76, c * 0.76);
      g.fillStyle = st === 2 ? '#E8ECF5' : st === 1 ? pal.hazard : 'rgba(30,26,58,.5)';
      for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) {
        var px = x + c * (0.3 + a * 0.4), py = y + c * (0.3 + b * 0.4), hh = st === 2 ? c * 0.24 : st === 1 ? c * 0.1 : c * 0.05;
        g.beginPath(); g.moveTo(px - c * 0.1, py + c * 0.08); g.lineTo(px, py + c * 0.08 - hh); g.lineTo(px + c * 0.1, py + c * 0.08); g.closePath(); g.fill();
        if (st === 2) { g.strokeStyle = '#1E1A3A'; g.lineWidth = 1.5; g.stroke(); }
      }
    });
    // pièces / gemmes
    s.c.forEach(function (k, i) {
      var x = k[0] * c + c / 2, y = k[1] * c + c / 2 + Math.sin(v.t * 4 + i) * c * 0.06;
      g.strokeStyle = '#1E1A3A'; g.lineWidth = 2;
      if (k[2] === 2) {
        g.fillStyle = '#3DF5FF'; g.beginPath(); g.moveTo(x, y - c * 0.32); g.lineTo(x + c * 0.26, y - c * 0.05); g.lineTo(x, y + c * 0.32); g.lineTo(x - c * 0.26, y - c * 0.05); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(x - c * 0.06, y - c * 0.18); g.lineTo(x + c * 0.04, y - c * 0.05); g.lineTo(x - c * 0.1, y - c * 0.05); g.fill();
      } else {
        var sx = Math.abs(Math.cos(v.t * 3 + i)) * 0.7 + 0.3;
        g.fillStyle = '#FFD23F'; g.beginPath(); g.ellipse(x, y, c * 0.22 * sx, c * 0.22, 0, 0, 6.283); g.fill(); g.stroke();
        g.fillStyle = '#FFF1A8'; g.beginPath(); g.ellipse(x - c * 0.05 * sx, y - c * 0.05, c * 0.06 * sx, c * 0.08, 0, 0, 6.283); g.fill();
      }
    });
    // rochers
    m.boulders.forEach(function (b) {
      var bp = boulderPos(b, T), x = bp.x * c, y = bp.y * c, rr = c * 0.42;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y + rr * 0.8, rr, rr * 0.3, 0, 0, 6.283); g.fill();
      g.fillStyle = '#9AA0A6'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, rr, 0, 6.283); g.fill(); g.stroke();
      var rot = (b.h ? bp.x : bp.y) * 2.2 * (b.h ? 1 : -1);
      g.save(); g.translate(x, y); g.rotate(rot); g.strokeStyle = '#5E646B'; g.lineWidth = 2;
      g.beginPath(); g.arc(rr * 0.2, -rr * 0.2, rr * 0.25, 0, 6.283); g.moveTo(-rr * 0.6, rr * 0.2); g.lineTo(-rr * 0.1, rr * 0.45); g.stroke(); g.restore();
    });
    // joueurs
    if (sm) {
      var a = sm.a, bb = sm.b, k = sm.k;
      var list = bb.ids.map(function (pid, i) { var pb = bb.p[i], j = a.ids.indexOf(pid), pa = j >= 0 ? a.p[j] : pb; return { pid: pid, x: PK.lerp(pa[0], pb[0], k), y: PK.lerp(pa[1], pb[1], k), stun: pb[2], inv: pb[3] }; })
        .sort(function (p, q) { return p.y - q.y; });
      list.forEach(function (p) {
        var pl = ctx.player(p.pid) || { skin: 'robot', color: '#999' }, x = p.x * c, y = p.y * c;
        var blink = p.inv && !p.stun && Math.floor(v.t * 12) % 2;
        PK.drawPlayer(g, pl, x, y - c * 0.15, c * 1.15, { ring: p.pid === ctx.me ? '#FFD23F' : null, alpha: blink ? 0.4 : 1 });
        if (p.stun) { g.font = Math.round(c * 0.5) + 'px system-ui'; g.textAlign = 'center'; g.fillStyle = '#FFD23F'; g.fillText('✦', x + Math.cos(v.t * 9) * c * 0.35, y - c * 0.75); g.fillText('✦', x - Math.cos(v.t * 9) * c * 0.35, y - c * 0.7); }
        if (p.pid === ctx.me) PK.meMarker(g, x, y - c * 0.8, v.t);
      });
    }
    g.restore();
    v.fx.draw(g);
  }
  function unmount() { if (!v) return; v.stop(); v.joy.destroy(); v.send.destroy(); v.cv.destroy(); v.el.innerHTML = ''; v = null; }

  Core.registerGame({
    id: 'tresor', n: 'Chasse au trésor', retired: true,
    desc: 'Ramasse un max de pièces et de gemmes dans le donjon en évitant piques et rochers !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><path d="M8 28 H56 V54 H8 Z" fill="#B5651D" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M8 28 C8 12 56 12 56 28 Z" fill="#D9822B" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><rect x="27" y="26" width="10" height="12" rx="2" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3"/><circle cx="18" cy="20" r="5" fill="#FFD23F" stroke="#1E1A3A" stroke-width="2.5"/><path d="M44 12 l5 6 -5 6 -5 -6z" fill="#3DF5FF" stroke="#1E1A3A" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount,
    _test: { makeMap: makeMap, spikeState: spikeState, boulderPos: boulderPos }
  });
})(typeof window !== 'undefined' ? window : globalThis);
