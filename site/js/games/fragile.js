/* Plateformes fragiles (id: fragile) — grille de dalles qui se fissurent quand on marche dessus puis tombent.
 * Joystick pour bouger, bouton « Saut » pour franchir un trou. On peut bousculer les autres. Dernier sur la grille gagne.
 */
(function (global) {
  'use strict';
  var PR = 0.3, SPEED = 3.3, CRACK_S = 2.4, AUTO = 1.4, READY_S = 1.5, GAME_S = 60, JUMP_S = 0.5, JUMP_CD = 2.2;
  function K() { return global.PartyKit; }

  function hostInit(players) {
    var n = players.length, N = 7 + Math.ceil(n / 2);
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'ready', pt: 0, N: N, tiles: [], crack: [], pl: {}, out: [], gone: {}, rnd: 0, reported: false };
    for (var i = 0; i < N * N; i++) { st.tiles.push(0); st.crack.push(0); }
    st.ids.forEach(function (pid, i) {
      var a = i / n * Math.PI * 2 + Math.PI / 4, r = N * 0.3;
      st.pl[pid] = { x: N / 2 + Math.cos(a) * r, y: N / 2 + Math.sin(a) * r, vx: 0, vy: 0, ix: 0, iy: 0, st: 0, f: 0, air: 0, cd: 0, want: false, jumps: 0 };
    });
    return st;
  }
  // tiles : 0 en place, 2 tombée ; crack = usure (s) : on l'use en restant dessus, au-delà de AUTO elle s'effrite seule, à CRACK_S elle tombe
  function startCrack(st, i) { if (st.tiles[i] === 0 && st.crack[i] < AUTO) st.crack[i] = AUTO; }
  function hostTick(st, dt) {
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.T += dt; st.pt += dt;
    if (st.ph === 'ready') { if (st.pt >= READY_S) { st.ph = 'play'; st.pt = 0; } return null; }
    var N = st.N, ids = Object.keys(st.pl), i;
    for (i = 0; i < N * N; i++) if (st.tiles[i] === 0 && st.crack[i] >= AUTO) { st.crack[i] += dt; if (st.crack[i] >= CRACK_S) st.tiles[i] = 2; }
    // effondrement aléatoire qui accélère
    st.rnd += dt * (0.3 + st.pt / 16 + (st.pt > 40 ? 3 : 0));
    while (st.rnd >= 1) {
      st.rnd -= 1;
      var intact = []; for (i = 0; i < N * N; i++) if (st.tiles[i] === 0 && st.crack[i] < 0.5) intact.push(i);
      if (intact.length) startCrack(st, intact[Math.floor(Math.random() * intact.length)]);
    }
    var steps = Math.max(1, Math.round(dt * 60)), h = dt / steps;
    for (var s = 0; s < steps; s++) {
      ids.forEach(function (pid) {
        var p = st.pl[pid];
        p.cd = Math.max(0, p.cd - h); p.air = Math.max(0, p.air - h);
        if (p.st === 2) return;
        if (p.st === 1) { p.f += h / 0.6; if (p.f >= 1) p.st = 2; return; }
        if (p.want) { p.want = false; if (p.cd <= 0) { p.air = JUMP_S; p.cd = JUMP_CD; p.jumps++; } }
        var sp = SPEED * (p.air > 0 ? 1.35 : 1);
        p.vx += (p.ix * sp - p.vx) * Math.min(1, 14 * h); p.vy += (p.iy * sp - p.vy) * Math.min(1, 14 * h);
        p.x += p.vx * h; p.y += p.vy * h;
      });
      for (var a = 0; a < ids.length; a++) for (var b = a + 1; b < ids.length; b++) {
        var A = st.pl[ids[a]], B = st.pl[ids[b]];
        if (A.st || B.st || (A.air > 0) !== (B.air > 0)) continue;
        var dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < PR * 2 && d > 1e-6) {
          var nx = dx / d, ny = dy / d, ov = PR * 2 - d;
          A.x -= nx * ov / 2; A.y -= ny * ov / 2; B.x += nx * ov / 2; B.y += ny * ov / 2;
          var vr = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
          if (vr < 0) { A.vx += vr * nx * 1.6; A.vy += vr * ny * 1.6; B.vx -= vr * nx * 1.6; B.vy -= vr * ny * 1.6; }
        }
      }
    }
    ids.forEach(function (pid) {
      var p = st.pl[pid]; if (p.st !== 0) return;
      var cx = Math.floor(p.x), cy = Math.floor(p.y), off = cx < 0 || cy < 0 || cx >= N || cy >= N, idx = cy * N + cx;
      if (p.air > 0) { if (off) { /* en l'air au-dessus du vide */ } return; }
      if (off || st.tiles[idx] === 2) { p.st = 1; p.f = 0; st.out.push(pid); return; }
      if (st.crack[idx] < AUTO) st.crack[idx] += dt;
    });
    var alive = ids.filter(function (p) { return st.pl[p].st === 0; }), falling = ids.some(function (p) { return st.pl[p].st === 1; });
    if ((alive.length <= 1 && !falling) || st.pt >= GAME_S) st.ph = 'over';
    return null;
  }
  function ranking(st) {
    var alive = st.ids.filter(function (p) { return st.pl[p] && st.pl[p].st === 0 && !st.gone[p]; });
    return alive.concat(st.out.slice().reverse());
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m) return;
    if (m.t === 'mv') { var v = K().vec(m); p.ix = v.x; p.iy = v.y; }
    else if (m.t === 'jump' && st.ph === 'play') p.want = true;
  }
  function hostLeave(st, pid) { st.gone[pid] = true; var p = st.pl[pid]; if (p && p.st === 0) { p.st = 1; p.f = 0; st.out.push(pid); } }
  function snapshot(st, pid) {
    var r2 = K().r2, ids = Object.keys(st.pl), t = '';
    for (var i = 0; i < st.tiles.length; i++) { var c = st.crack[i]; t += st.tiles[i] === 2 ? '.' : c < 0.5 ? '0' : c < AUTO ? '1' : c < 1.95 ? '2' : '3'; }
    return {
      T: r2(st.T), ph: st.ph, me: pid, N: st.N, tl: Math.max(0, Math.ceil(GAME_S - (st.ph === 'play' ? st.pt : 0))), rem: st.ph === 'ready' ? r2(READY_S - st.pt) : 0,
      tiles: t, ids: ids, out: st.out,
      p: ids.map(function (q) { var p = st.pl[q]; return [r2(p.x), r2(p.y), p.st, r2(p.f), p.air > 0 ? r2(p.air / JUMP_S) : 0, p.cd > 0 ? 1 : 0, p.jumps]; })
    };
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play') return null;
    var i = s.ids.indexOf(pid); if (i < 0) return null;
    var me = s.p[i]; if (me[2] !== 0) return null;
    var N = s.N, T = s.tiles, cx = Math.floor(me[0]), cy = Math.floor(me[1]);
    function ok(x, y) { return x >= 0 && y >= 0 && x < N && y < N && T[y * N + x] === '0'; }
    var best = null, bs = -1e9;
    for (var y = Math.max(0, cy - 3); y <= Math.min(N - 1, cy + 3); y++) for (var x = Math.max(0, cx - 3); x <= Math.min(N - 1, cx + 3); x++) {
      if (!ok(x, y)) continue;
      var sc = 0, blocked = false;
      for (var u = 0.15; u < 1; u += 0.15) { var qx = Math.floor(me[0] + (x + 0.5 - me[0]) * u), qy = Math.floor(me[1] + (y + 0.5 - me[1]) * u), ch = T[qy * N + qx]; if (ch === '.' || ch === '3') blocked = true; }
      if (blocked) { if (me[5]) continue; sc -= 3; }
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) if (ok(x + dx, y + dy)) sc++;
      sc -= Math.hypot(x + 0.5 - me[0], y + 0.5 - me[1]) * 0.8;
      sc -= Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) * 0.25;
      s.p.forEach(function (o, j) { if (j !== i && o[2] === 0 && Math.hypot(o[0] - x - 0.5, o[1] - y - 0.5) < 1) sc -= 2; });
      sc += Math.random() * LV(lv, 4, 1.5, 0.4);
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    if (!best) return Math.random() < 0.05 && !me[5] ? { t: 'jump' } : null;
    var dx2 = best[0] + 0.5 - me[0], dy2 = best[1] + 0.5 - me[1], l = Math.hypot(dx2, dy2);
    // trou entre moi et la cible → sauter
    var mx = Math.floor(me[0] + dx2 / (l || 1) * 0.6), my = Math.floor(me[1] + dy2 / (l || 1) * 0.6);
    if (!me[5] && !me[4] && l > 0.6 && T[my * N + mx] === '.' && Math.random() < LV(lv, 0.35, 0.6, 0.95)) return { t: 'jump' };
    if (Math.random() < LV(lv, 0.5, 0.25, 0.05)) return null;
    if (l < 0.15) return { t: 'mv', x: 0, y: 0 };
    return { t: 'mv', x: Math.round(dx2 / l * 20) / 20, y: Math.round(dy2 / l * 20) / 20 };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk fr"><div class="pk-hud"><span class="pk-pill fr-t">60 s</span><span class="pk-pill sun fr-left"></span></div>' +
      '<button class="pk-btn fr-jump">Saut</button><div class="pk-hint">Glisse pour bouger · « Saut » pour franchir un trou</div></div>';
    var root = el.querySelector('.fr');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0.1), fx: PK.FX(), cv: PK.canvas(root), snap: null, t: 0, falling: [] };
    root.insertBefore(v.cv.cv, root.firstChild);
    v.send = PK.sender(ctx);
    var jump = function () { if (v && v.snap && v.snap.ph === 'play') { ctx.send({ t: 'jump' }); ctx.sfx('whoosh'); ctx.vibrate(15); } };
    v.joy = PK.joystick(root, function (x, y) { v.send.set(x, y); }, { onAction: jump });
    var btn = root.querySelector('.fr-jump');
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); btn.classList.add('press'); jump(); });
    btn.addEventListener('pointerup', function () { btn.classList.remove('press'); });
    v.stop = PK.loop(frame);
  }
  var geo = { ox: 0, oy: 0, c: 30 };
  function render(s, ctx) {
    if (!v) return;
    var PK = K(), prev = v.snap; v.snap = s; v.ctx = ctx; v.ip.push(s);
    var q = function (c) { return v.root.querySelector(c); };
    var tl = q('.fr-t'); tl.textContent = s.tl + ' s'; tl.className = 'pk-pill fr-t' + (s.ph === 'play' && s.tl <= 10 ? ' hot' : '');
    q('.fr-left').textContent = s.p.filter(function (p) { return p[2] === 0; }).length + ' debout';
    var mi = s.ids.indexOf(ctx.me), mine = mi >= 0 ? s.p[mi] : null;
    q('.fr-jump').classList.toggle('cd', !!(mine && mine[5]));
    if (prev && prev.tiles !== s.tiles) {
      for (var i = 0; i < s.tiles.length; i++) {
        if (s.tiles[i] === '.' && prev.tiles[i] !== '.') { v.falling.push({ i: i, t: 0 }); if (Math.random() < 0.5) ctx.sfx('tick'); }
        else if (s.tiles[i] === '1' && prev.tiles[i] === '0') { var x = geo.ox + (i % s.N + 0.5) * geo.c, y = geo.oy + (Math.floor(i / s.N) + 0.5) * geo.c; v.fx.burst(x, y, ['#fff', 'rgba(30,26,58,.6)'], 4, 60, 0.4, 3); }
      }
    }
    if (prev) s.ids.forEach(function (pid, k) {
      var j = prev.ids.indexOf(pid); if (j < 0) return;
      if (prev.p[j][2] === 0 && s.p[k][2] === 1) {
        if (pid === ctx.me) { ctx.sfx('bad'); ctx.vibrate([100, 50, 150]); PK.banner(v.root, 'Plouf !', 'bad'); } else ctx.sfx('whoosh');
      }
      if (s.p[k][6] > prev.p[j][6]) { var px = geo.ox + s.p[k][0] * geo.c, py = geo.oy + s.p[k][1] * geo.c; v.fx.burst(px, py + geo.c * 0.3, '#fff', 8, 90, 0.4, 4); }
    });
    if (!prev || prev.ph !== s.ph) {
      if (s.ph === 'play') { PK.banner(v.root, 'Tenez bon !', 'small'); ctx.sfx('go'); }
      if (s.ph === 'over') {
        var alive = s.ids.filter(function (p, k) { return s.p[k][2] === 0; });
        var order = alive.concat(s.out.slice().reverse());
        PK.endBoard(v.root, ctx, order.map(function (p, k) { return { pid: p, val: alive.indexOf(p) >= 0 ? 'Debout' : 'Tombé', sub: '' }; }), 'Plateformes fragiles');
        ctx.sfx(order[0] === ctx.me ? 'win' : 'fanfare');
      }
    }
  }
  function tile(g, x, y, c, state, pal, t, i) {
    var th = Math.max(5, c * 0.2), sh = state === '3' ? Math.sin(t * 50 + i) * 1.5 : 0;
    x += sh;
    g.fillStyle = K().shade(pal.ground2, -0.35); g.fillRect(x + 1, y + c - 1, c - 2, th);
    g.fillStyle = (i + Math.floor(i / 97)) % 2 ? pal.ground : K().shade(pal.ground, -0.06);
    if (state !== '0') g.fillStyle = state === '1' ? K().shade(pal.ground, -0.12) : state === '2' ? K().shade(pal.ground, -0.22) : K().shade(pal.hazard, 0.25);
    K().round(g, x + 1, y + 1, c - 2, c - 2, Math.min(8, c * 0.15)); g.fill();
    g.strokeStyle = '#1E1A3A'; g.lineWidth = 2; g.stroke();
    if (state !== '0') {
      g.strokeStyle = 'rgba(30,26,58,.75)'; g.lineWidth = 1.6; g.beginPath();
      g.moveTo(x + c * 0.2, y + c * 0.3); g.lineTo(x + c * 0.48, y + c * 0.5); g.lineTo(x + c * 0.4, y + c * 0.8);
      if (state !== '1') { g.moveTo(x + c * 0.48, y + c * 0.5); g.lineTo(x + c * 0.82, y + c * 0.36); g.moveTo(x + c * 0.6, y + c * 0.2); g.lineTo(x + c * 0.55, y + c * 0.45); }
      if (state === '3') { g.moveTo(x + c * 0.48, y + c * 0.5); g.lineTo(x + c * 0.8, y + c * 0.82); g.moveTo(x + c * 0.15, y + c * 0.7); g.lineTo(x + c * 0.4, y + c * 0.65); }
      g.stroke();
    }
  }
  function frame(dt) {
    var PK = K(), cv = v.cv, g = cv.g, ctx = v.ctx, pal = PK.pal(ctx), s = v.snap;
    cv.resize(); v.t += dt; v.fx.update(dt);
    var Wp = cv.w, Hp = cv.h;
    var bg = g.createLinearGradient(0, 0, 0, Hp); bg.addColorStop(0, PK.shade(pal.sky, -0.2)); bg.addColorStop(1, PK.shade(pal.hazard, -0.55));
    g.fillStyle = bg; g.fillRect(0, 0, Wp, Hp);
    if (!s) return;
    var N = s.N, c = Math.floor(Math.min((Wp - 16) / N, (Hp - 150) / N));
    geo.c = c; geo.ox = Math.floor((Wp - c * N) / 2); geo.oy = Math.floor((Hp - c * N) / 2 - 10);
    var o = v.fx.offset(); g.save(); g.translate(o.x, o.y);
    // décor du thème en bordure, très loin en contrebas
    var dn = PK.decos(ctx);
    g.globalAlpha = 0.35;
    for (var d = 0; d < 4; d++) PK.draw(g, PK.deco(dn[d % dn.length]), d % 2 ? Wp - 30 : 30, geo.oy + (d + 0.5) / 4 * c * N, 46);
    g.globalAlpha = 1;
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var i = y * N + x, stt = s.tiles[i];
      if (stt !== '.') tile(g, geo.ox + x * c, geo.oy + y * c, c, stt, pal, v.t, i);
    }
    // dalles qui tombent
    for (var f = v.falling.length - 1; f >= 0; f--) {
      var fl = v.falling[f]; fl.t += dt; if (fl.t > 0.6) { v.falling.splice(f, 1); continue; }
      var sc = 1 - fl.t / 0.6, fx = geo.ox + (fl.i % N + 0.5) * c, fy = geo.oy + (Math.floor(fl.i / N) + 0.5) * c + fl.t * fl.t * 300;
      g.save(); g.globalAlpha = sc; g.translate(fx, fy); g.scale(sc, sc); g.rotate(fl.t * 2); tile(g, -c / 2, -c / 2, c, '3', pal, 0, fl.i); g.restore();
    }
    var sm = v.ip.sample();
    if (sm) {
      var a = sm.a, b = sm.b, k = sm.k;
      var list = b.ids.map(function (pid, i2) { var pb = b.p[i2], j = a.ids.indexOf(pid), pa = j >= 0 ? a.p[j] : pb; return { pid: pid, x: PK.lerp(pa[0], pb[0], k), y: PK.lerp(pa[1], pb[1], k), st: pb[2], f: pb[3], air: PK.lerp(pa[4], pb[4], k) }; })
        .sort(function (p, q) { return p.y - q.y; });
      list.forEach(function (p) {
        if (p.st === 2) return;
        var pl = ctx.player(p.pid) || { skin: 'robot', color: '#999' }, x = geo.ox + p.x * c, y = geo.oy + p.y * c;
        var lift = p.air > 0 ? Math.sin(p.air * Math.PI) * c * 0.6 : 0, scl = p.st === 1 ? Math.max(0.05, 1 - p.f) : 1;
        if (lift) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y + c * 0.3, c * 0.3, c * 0.1, 0, 0, 6.283); g.fill(); }
        PK.drawPlayer(g, pl, x, y - lift - c * 0.1 + (p.st === 1 ? p.f * c : 0), c * 0.95 * scl, { ring: p.pid === ctx.me ? '#FFD23F' : null, alpha: p.st === 1 ? 1 - p.f * 0.5 : 1 });
        if (p.pid === ctx.me && p.st === 0) PK.meMarker(g, x, y - lift - c * 0.7, v.t);
      });
    }
    if (s.ph === 'ready' && s.rem > 0) {
      g.font = '64px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#1E1A3A';
      g.strokeText(Math.ceil(s.rem), Wp / 2, Hp / 2); g.fillStyle = '#fff'; g.fillText(Math.ceil(s.rem), Wp / 2, Hp / 2);
    }
    v.fx.draw(g);
    g.restore();
  }
  function unmount() { if (!v) return; v.stop(); v.joy.destroy(); v.send.destroy(); v.cv.destroy(); v.el.innerHTML = ''; v = null; }

  Core.registerGame({
    id: 'fragile', n: 'Plateformes fragiles', hidden: true,
    desc: 'Les dalles se fissurent sous tes pieds puis tombent : saute les trous et reste le dernier debout !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><g stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"><rect x="6" y="6" width="24" height="24" rx="4" fill="#8EDB6A"/><rect x="34" y="6" width="24" height="24" rx="4" fill="#C9E7A8"/><rect x="6" y="34" width="24" height="24" rx="4" fill="#C9E7A8"/><rect x="38" y="40" width="18" height="18" rx="4" fill="#7FD3FF" transform="rotate(14 47 49)"/></g><path d="M40 12 L46 18 L44 26 M46 18 L54 15" fill="none" stroke="#1E1A3A" stroke-width="2.5" stroke-linecap="round"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
