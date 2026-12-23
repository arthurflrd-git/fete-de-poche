/* Pluie de météores (id: meteores) — esquive vue de dessus.
 * Des météores tombent : leur ombre grandit au sol avant l'impact. Joystick pour bouger, bouton « Choc » pour
 * bousculer un voisin (vers une ombre, c'est permis). Bonus : bouclier (encaisse un impact) et vitesse.
 * Dernier debout gagne la manche ; chaque manche est plus rapide que la précédente (PartyKit.Elim).
 * Classement : points de survie cumulés (nombre de joueurs survécus par manche, +1 au seul survivant),
 * puis manches gagnées, puis temps de survie total, puis bonus ramassés, puis dernière manche.
 */
(function (global) {
  'use strict';
  var W = 14, H = 20, PR = 0.55, STEP = 1 / 60;
  var CFG = { ready: 2, inter: 3, roundMax: 40, gameS: 44, maxRounds: 5 };
  var STYLE = { // corps / flamme / nom des projectiles par thème
    noel: ['#EAF6FF', '#7FD3FF', 'Grêlons géants'], printemps: ['#9B7653', '#FF7EB6', 'Météores'], foret: ['#7A5230', '#F2C14E', 'Pommes de pin de feu'],
    plage: ['#B98B53', '#FF6B4A', 'Noix de coco en feu'], halloween: ['#FF7A1A', '#9BE564', 'Citrouilles filantes'], espace: ['#9A9FC8', '#FF3D3D', 'Astéroïdes']
  };
  function K() { return global.PartyKit; }
  function E() { return global.PartyKit.Elim; }

  /* ------------------------------ HÔTE ------------------------------ */
  function hostInit(players, opts) {
    var st = E().init(players, CFG);
    st.th = opts && opts.theme ? opts.theme.id : '';
    st.got = {}; st.ids.forEach(function (p) { st.got[p] = 0; });
    st.nid = 1;
    newRound(st);
    return st;
  }
  function newRound(st) {
    var live = E().begin(st), n = live.length, off = Math.random() * 6.283;
    st.m = []; st.imp = []; st.it = []; st.acc = 0; st.spawn = 0.8; st.ispawn = 3.5;
    st.p = {};
    live.forEach(function (pid, i) {
      var a = off + i / n * 6.283;
      st.p[pid] = { x: W / 2 + Math.cos(a) * 3.6, y: H / 2 + Math.sin(a) * 5, vx: 0, vy: 0, kx: 0, ky: 0, ix: 0, iy: 0, fx: 0, fy: -1,
        sh: 0, sp: 0, dash: 0, cd: 0, stun: 0, inv: 0, wd: false, dead: false };
    });
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function spawnMeteor(st) {
    var rt = st.rt, rk = st.rd - 1, big = Math.random() < 0.08 + rk * 0.03;
    var r = big ? rnd(2.3, 2.9) : rnd(0.8, 1.5) + Math.min(1, rt * 0.03);
    var w = Math.max(0.75, 1.75 - rt * 0.022 - rk * 0.18) * (big ? 1.3 : 1);
    var x = rnd(0.5, W - 0.5), y = rnd(0.5, H - 0.5);
    var tg = E().left(st);
    if (tg.length && Math.random() < 0.38) {
      var p = st.p[tg[Math.floor(Math.random() * tg.length)]];
      x = K().clamp(p.x + p.vx * w * 0.5 + rnd(-1, 1), 0.3, W - 0.3); y = K().clamp(p.y + p.vy * w * 0.5 + rnd(-1, 1), 0.3, H - 0.3);
    }
    st.m.push({ id: st.nid++, x: x, y: y, r: r, w: w, t: 0 });
  }
  function physics(st, dt) {
    var ids = st.live, PK = K();
    ids.forEach(function (pid) {
      var p = st.p[pid]; if (!p || p.dead) return;
      p.cd = Math.max(0, p.cd - dt); p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt);
      p.sp = Math.max(0, p.sp - dt); p.inv = Math.max(0, p.inv - dt);
      if (p.wd) {
        p.wd = false;
        if (p.cd <= 0 && p.stun <= 0) {
          var dx = p.ix, dy = p.iy, l = Math.sqrt(dx * dx + dy * dy);
          if (l < 0.2) { dx = p.fx; dy = p.fy; l = 1; }
          p.kx += dx / l * 11; p.ky += dy / l * 11; p.dash = 0.25; p.cd = 1.6;
        }
      }
      var spd = p.sp > 0 ? 8 : 5.2, ix = p.stun > 0 ? 0 : p.ix, iy = p.stun > 0 ? 0 : p.iy;
      var a = Math.min(1, 14 * dt);
      p.vx += (ix * spd - p.vx) * a; p.vy += (iy * spd - p.vy) * a;
      var kd = Math.exp(-5 * dt); p.kx *= kd; p.ky *= kd;
      p.x += (p.vx + p.kx) * dt; p.y += (p.vy + p.ky) * dt;
      if (p.x < PR) { p.x = PR; p.kx = Math.abs(p.kx) * 0.5; } if (p.x > W - PR) { p.x = W - PR; p.kx = -Math.abs(p.kx) * 0.5; }
      if (p.y < PR) { p.y = PR; p.ky = Math.abs(p.ky) * 0.5; } if (p.y > H - PR) { p.y = H - PR; p.ky = -Math.abs(p.ky) * 0.5; }
      if (ix || iy) { var il = Math.sqrt(ix * ix + iy * iy); if (il > 0.2) { p.fx = ix / il; p.fy = iy / il; } }
    });
    // bousculades
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var A = st.p[ids[i]], B = st.p[ids[j]];
      if (!A || !B || A.dead || B.dead) continue;
      var dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d >= PR * 2 || d < 1e-6) continue;
      var nx = dx / d, ny = dy / d, ov = PR * 2 - d;
      A.x -= nx * ov / 2; A.y -= ny * ov / 2; B.x += nx * ov / 2; B.y += ny * ov / 2;
      var vr = (B.vx + B.kx - A.vx - A.kx) * nx + (B.vy + B.ky - A.vy - A.ky) * ny;
      if (vr < 0) {
        var imp = -vr * 0.9;
        A.kx -= nx * imp; A.ky -= ny * imp; B.kx += nx * imp; B.ky += ny * imp;
        if (A.dash > 0 && B.dash <= 0) { B.kx += nx * 9; B.ky += ny * 9; B.stun = 0.4; A.dash = 0; st.bump = (st.bump || 0) + 1; }
        else if (B.dash > 0 && A.dash <= 0) { A.kx -= nx * 9; A.ky -= ny * 9; A.stun = 0.4; B.dash = 0; st.bump = (st.bump || 0) + 1; }
      }
    }
    // bonus
    st.it = st.it.filter(function (it) {
      it.ttl -= dt; if (it.ttl <= 0) return false;
      for (var k = 0; k < ids.length; k++) {
        var p = st.p[ids[k]]; if (!p || p.dead) continue;
        if (PK.len(p.x - it.x, p.y - it.y) < PR + 0.5) {
          if (it.t === 'sh') p.sh = 1; else p.sp = 5;
          st.got[ids[k]]++; return false;
        }
      }
      return true;
    });
    // météores
    st.m = st.m.filter(function (m) {
      m.t += dt; if (m.t < m.w) return true;
      st.imp.push({ id: m.id, x: m.x, y: m.y, r: m.r, a: 0 });
      ids.forEach(function (pid) {
        var p = st.p[pid]; if (!p || p.dead) return;
        var d = PK.len(p.x - m.x, p.y - m.y);
        if (d < m.r + PR * 0.4) {
          if (p.inv > 0) return;
          if (p.sh) { p.sh = 0; p.inv = 0.7; } else { p.dead = true; E().kill(st, pid); return; }
        }
        if (d < m.r + 1.6 && d > 1e-3) { var f = (m.r + 1.6 - d) * 3; p.kx += (p.x - m.x) / d * f; p.ky += (p.y - m.y) / d * f; }
      });
      return false;
    });
    st.imp = st.imp.filter(function (im) { im.a += dt; return im.a < 0.6; });
  }
  function play(st, dt) {
    var mult = 1 + 0.3 * (st.rd - 1);
    st.spawn -= dt;
    if (st.spawn <= 0) { spawnMeteor(st); st.spawn = Math.max(0.1, 0.66 - st.rt * 0.024) / mult; if (st.rt > 5 && Math.random() < 0.2 + st.rt * 0.01) spawnMeteor(st); }
    st.ispawn -= dt;
    if (st.ispawn <= 0) {
      st.ispawn = rnd(4.5, 6.5);
      if (st.it.length < 2) st.it.push({ id: st.nid++, t: Math.random() < 0.5 ? 'sh' : 'sp', x: rnd(1.5, W - 1.5), y: rnd(1.5, H - 1.5), ttl: 7 });
    }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; physics(st, STEP); }
  }
  function hostTick(st, dt) {
    return E().tick(st, dt, function (d) { play(st, d); }, function () { newRound(st); }, function (p) { return st.got[p]; });
  }
  function hostInput(st, pid, m) {
    var p = st.p[pid]; if (!p || p.dead || !m) return;
    if (m.t === 'mv') { var v = K().vec(m); p.ix = v.x; p.iy = v.y; }
    else if (m.t === 'dash' && st.ph === 'play') p.wd = true;
  }
  function hostLeave(st, pid) { E().leave(st, pid); var p = st.p[pid]; if (p) p.dead = true; }
  function snapshot(st, pid) {
    var r2 = K().r2, r1 = K().r1;
    var s = {
      T: r2(st.T), ph: st.ph, rd: st.rd, rem: st.ph === 'ready' ? r2(CFG.ready - st.pt) : 0, th: st.th,
      ids: st.live, me: pid, al: E().left(st).length,
      p: st.live.map(function (q) { var p = st.p[q]; return [r2(p.x), r2(p.y), p.dead ? 0 : 1, p.sh, p.sp > 0 ? 1 : 0, p.dash > 0 ? 1 : 0, r1(p.cd), p.stun > 0 ? 1 : 0, p.inv > 0 ? 1 : 0]; }),
      m: st.ph !== 'play' ? [] : st.m.map(function (m) { return [m.id, r2(m.x), r2(m.y), r2(m.r), r2(m.t / m.w)]; }),
      imp: st.imp.map(function (m) { return [m.id, r2(m.x), r2(m.y), r2(m.r)]; }),
      it: st.it.map(function (it) { return [it.id, it.t, r2(it.x), r2(it.y), r1(it.ttl)]; }),
      bump: st.bump || 0,
      sc: st.sc, wins: st.wins, win: st.win, ord: st.ph === 'inter' ? st.order : null
    };
    if (st.ph === 'over') s.rk = E().ranking(st, function (p) { return st.got[p]; });
    return s;
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play') return Math.random() < 0.05 ? { t: 'mv', x: 0, y: 0 } : null;
    var i = s.ids.indexOf(pid); if (i < 0) return null;
    var me = s.p[i]; if (!me[2]) return null;
    if (Math.random() < LV(lv, 0.55, 0.25, 0.05)) return null; // réflexes humains
    var fx = 0, fy = 0, danger = 0, margin = LV(lv, 0.8, 1.4, 2.0);
    s.m.forEach(function (m) {
      var dx = me[0] - m[1], dy = me[1] - m[2], d = Math.sqrt(dx * dx + dy * dy), reach = m[3] + margin;
      if (d < reach) { var w = (0.3 + m[4]) * (reach - d) / reach * 3; if (d < 1e-3) { dx = Math.random() - 0.5; dy = 0.5; d = 1; } fx += dx / d * w; fy += dy / d * w; danger += w; }
    });
    // murs et centre
    fx += (W / 2 - me[0]) * 0.04; fy += (H / 2 - me[1]) * 0.03;
    if (me[0] < 1.5) fx += 0.6; if (me[0] > W - 1.5) fx -= 0.6; if (me[1] < 1.5) fy += 0.6; if (me[1] > H - 1.5) fy -= 0.6;
    if (danger < 0.5) {
      var best = null, bd = 1e9;
      s.it.forEach(function (it) { var d = Math.hypot(it[2] - me[0], it[3] - me[1]); if (d < bd) { bd = d; best = it; } });
      if (best && bd < 8) { fx += (best[2] - me[0]) / bd; fy += (best[3] - me[1]) / bd; }
      var near = null, nd = 1e9;
      s.p.forEach(function (o, j) { if (j === i || !o[2]) return; var d = Math.hypot(o[0] - me[0], o[1] - me[1]); if (d < nd) { nd = d; near = o; } });
      if (near && nd < 2.2 && me[6] <= 0 && Math.random() < 0.04) return { t: 'dash' };
      if (near && nd < 5 && Math.random() < 0.3) { fx += (near[0] - me[0]) / nd * 0.5; fy += (near[1] - me[1]) / nd * 0.5; }
    }
    var l = Math.hypot(fx, fy);
    if (l < 0.05) return { t: 'mv', x: 0, y: 0 };
    var k = Math.min(1, l) / l;
    return { t: 'mv', x: Math.round(fx * k * 20) / 20, y: Math.round(fy * k * 20) / 20 };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk mt"><div class="pk-hud"><span class="pk-pill mt-rd">Manche 1</span><span class="pk-pill mt-al">—</span><span class="pk-pill sun mt-sc">0 pt</span></div>' +
      '<button class="pk-btn mt-dash">Choc</button><div class="pk-hint">Glisse pour esquiver · « Choc » pour bousculer</div></div>';
    var root = el.querySelector('.mt');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0.1), fx: PK.FX(), cv: PK.canvas(root), snap: null, t: 0, rings: [], stars: [] };
    root.insertBefore(v.cv.cv, root.firstChild);
    var r = PK.rng(11), names = PK.decos(ctx);
    v.deco = []; for (var i = 0; i < 9; i++) v.deco.push({ x: r() * W, y: r() * H, n: names[i % names.length], s: 0.5 + r() * 0.4, rot: (r() - 0.5) * 0.5 });
    v.send = PK.sender(ctx);
    var dash = function () { if (v && v.snap && v.snap.ph === 'play') { ctx.send({ t: 'dash' }); ctx.sfx('whoosh'); ctx.vibrate(15); } };
    v.joy = PK.joystick(root, function (x, y) { v.send.set(x, y); }, { onAction: dash });
    var btn = root.querySelector('.mt-dash');
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); btn.classList.add('press'); dash(); });
    btn.addEventListener('pointerup', function () { btn.classList.remove('press'); });
    v.stop = PK.loop(frame);
  }
  function style(th) { return STYLE[th] || ['#8A7060', '#FF8A3D', 'Météores']; }
  function name(pid) { return (v.ctx.player(pid) || { name: '?' }).name; }
  function render(s, ctx) {
    if (!v) return;
    v.ctx = ctx; var prev = v.snap, PK = K(); v.snap = s; v.ip.push(s);
    var q = function (c) { return v.root.querySelector(c); };
    q('.mt-rd').textContent = 'Manche ' + s.rd;
    var mi = s.ids.indexOf(ctx.me), mine = mi >= 0 ? s.p[mi] : null, dead = mine && !mine[2] && s.ph === 'play';
    var al = q('.mt-al'); al.innerHTML = dead ? 'Éliminé <small>spectateur</small>' : s.al + ' <small>en vie</small>';
    var sc = s.sc[ctx.me] || 0; q('.mt-sc').textContent = sc + ' pt' + (sc > 1 ? 's' : '');
    q('.mt-dash').classList.toggle('cd', !!(mine && (mine[6] > 0 || !mine[2])));
    if (!prev || prev.ph !== s.ph || prev.rd !== s.rd) {
      if (s.ph === 'ready') { PK.banner(v.root, 'Manche ' + s.rd, 'small'); v.rings = []; }
      if (s.ph === 'play') { PK.banner(v.root, s.rd > 1 ? 'Plus vite !' : 'Esquivez !'); ctx.sfx('go'); ctx.vibrate(30); }
      if (s.ph === 'inter') {
        var w = s.win;
        PK.banner(v.root, w === ctx.me ? 'Survivant !' : w ? name(w) + ' survit' : 'Égalité !', w === ctx.me ? 'gold small' : 'small');
        ctx.sfx(w === ctx.me ? 'win' : 'ding');
      }
      if (s.ph === 'over' && s.rk) {
        PK.endBoard(v.root, ctx, s.rk.map(function (p) { return { pid: p, val: s.sc[p] + ' pts', sub: s.wins[p] ? s.wins[p] + ' manche' + (s.wins[p] > 1 ? 's' : '') : '' }; }), 'Pluie terminée');
        ctx.sfx('fanfare');
      }
    }
    if (prev && prev.rd === s.rd) {
      var st = style(s.th), meP = mine ? toScreen(mine[0], mine[1]) : null;
      var seen = {}; prev.imp.forEach(function (m) { seen[m[0]] = 1; });
      s.imp.forEach(function (m) {
        if (seen[m[0]]) return;
        var p = toScreen(m[1], m[2]);
        v.fx.burst(p.x, p.y, [st[0], st[1], '#fff', '#1E1A3A'], 12 + Math.round(m[3] * 6), 120 + m[3] * 60, 0.7, 6);
        v.rings.push({ x: m[1], y: m[2], r: m[3], a: 0 });
        var dd = meP ? Math.hypot(p.x - meP.x, p.y - meP.y) / geo.sc : 99;
        v.fx.shake(Math.max(2, 12 - dd * 1.5));
        if (dd < 6) { ctx.sfx('draw'); ctx.vibrate(12); }
      });
      s.ids.forEach(function (pid, i) {
        var j = prev.ids.indexOf(pid); if (j < 0) return;
        var a = prev.p[j], b = s.p[i], p = toScreen(b[0], b[1]);
        if (a[2] && !b[2]) {
          v.fx.burst(p.x, p.y, ['#fff', (ctx.player(pid) || {}).color || '#fff', '#1E1A3A'], 22, 220, 0.8, 6);
          v.fx.text(p.x, p.y - 30, 'Écrasé !', '#FF6B81', 20);
          if (pid === ctx.me) { ctx.sfx('bad'); ctx.vibrate([90, 40, 140]); PK.banner(v.root, 'Aïe !', 'bad'); }
        }
        if (a[3] && !b[3] && b[2]) { v.fx.burst(p.x, p.y, ['#7FE7FF', '#fff'], 18, 180, 0.6, 5); v.fx.text(p.x, p.y - 30, 'Bouclier !', '#7FE7FF', 18); if (pid === ctx.me) { ctx.sfx('ding'); ctx.vibrate(40); } }
        if (!a[3] && b[3]) { v.fx.text(p.x, p.y - 30, '+ Bouclier', '#7FE7FF', 16); if (pid === ctx.me) ctx.sfx('win'); }
        if (!a[4] && b[4]) { v.fx.text(p.x, p.y - 30, '+ Vitesse', '#FFD23F', 16); if (pid === ctx.me) ctx.sfx('win'); }
        if (!a[7] && b[7]) { v.fx.burst(p.x, p.y, ['#FFD23F', '#fff'], 10, 160, 0.4, 5); if (pid === ctx.me) { v.fx.text(p.x, p.y - 30, 'Bam !', '#FFD23F', 18); ctx.sfx('tap'); ctx.vibrate(40); v.fx.shake(8); } }
      });
    }
  }
  var geo = { ox: 0, oy: 0, sc: 1 };
  function toScreen(x, y) { return { x: geo.ox + x * geo.sc, y: geo.oy + y * geo.sc }; }
  function frame(dt) {
    var PK = K(), c = v.cv, g = c.g, ctx = v.ctx, pal = PK.pal(ctx);
    c.resize(); v.t += dt; v.fx.update(dt);
    var Wd = c.w, Hd = c.h, top = 46, bot = 14;
    geo.sc = Math.min((Wd - 16) / W, (Hd - top - bot) / H);
    geo.ox = (Wd - W * geo.sc) / 2; geo.oy = top + (Hd - top - bot - H * geo.sc) / 2;
    var S = geo.sc, sm = v.ip.sample(), s = sm ? sm.b : null, st = style(s ? s.th : (ctx.theme && ctx.theme.id));
    var bg = g.createLinearGradient(0, 0, 0, Hd); bg.addColorStop(0, pal.sky); bg.addColorStop(1, PK.shade(pal.sky2 || pal.sky, -0.3));
    g.fillStyle = bg; g.fillRect(0, 0, Wd, Hd);
    var o = v.fx.offset(); g.save(); g.translate(o.x, o.y);
    // sol
    g.fillStyle = PK.shade(pal.ground2, -0.4); PK.round(g, geo.ox - 4, geo.oy + 4, W * S + 8, H * S + 8, 18); g.fill();
    g.fillStyle = pal.ground; PK.round(g, geo.ox - 4, geo.oy - 4, W * S + 8, H * S + 8, 18); g.fill();
    g.strokeStyle = '#1E1A3A'; g.lineWidth = 4; g.stroke();
    g.save(); PK.round(g, geo.ox, geo.oy, W * S, H * S, 14); g.clip();
    g.fillStyle = pal.ground2; g.globalAlpha = 0.35;
    for (var ty = 0; ty < H; ty += 2) for (var tx = (ty / 2) % 2 ? 0 : 2; tx < W; tx += 4) g.fillRect(geo.ox + tx * S, geo.oy + ty * S, 2 * S, 2 * S);
    g.globalAlpha = 0.28;
    v.deco.forEach(function (d) { PK.draw(g, PK.deco(d.n), geo.ox + d.x * S, geo.oy + d.y * S, S * 1.6 * d.s); });
    g.globalAlpha = 1;
    // cratères / ondes
    v.rings = v.rings.filter(function (r) { r.a += dt; return r.a < 2.5; });
    v.rings.forEach(function (r) {
      var p = toScreen(r.x, r.y);
      g.globalAlpha = Math.max(0, 0.45 * (1 - r.a / 2.5)); g.fillStyle = '#1E1A3A';
      g.beginPath(); g.ellipse(p.x, p.y, r.r * S * 0.8, r.r * S * 0.6, 0, 0, 6.283); g.fill();
      if (r.a < 0.5) { g.globalAlpha = 1 - r.a * 2; g.strokeStyle = st[1]; g.lineWidth = 5; g.beginPath(); g.arc(p.x, p.y, r.r * S * (1 + r.a * 2.5), 0, 6.283); g.stroke(); }
    });
    g.globalAlpha = 1;
    if (s) {
      // ombres d'alerte
      s.m.forEach(function (m) {
        var p = toScreen(m[1], m[2]), R = m[3] * S, k = m[4];
        g.globalAlpha = 0.18 + 0.5 * k; g.fillStyle = '#1E1A3A';
        g.beginPath(); g.ellipse(p.x, p.y, R * (0.15 + 0.85 * k), R * (0.12 + 0.68 * k), 0, 0, 6.283); g.fill();
        var blink = k > 0.7 ? (Math.sin(v.t * 40) > 0 ? 1 : 0.4) : 0.7;
        g.globalAlpha = blink; g.strokeStyle = k > 0.7 ? '#FF4F6D' : st[1]; g.lineWidth = 3; g.setLineDash([8, 6]);
        g.beginPath(); g.ellipse(p.x, p.y, R, R * 0.8, 0, 0, 6.283); g.stroke(); g.setLineDash([]);
      });
      g.globalAlpha = 1;
      // bonus
      s.it.forEach(function (it) {
        var p = toScreen(it[2], it[3]), bob = Math.sin(v.t * 5 + it[0]) * 4, r = S * 0.45;
        if (it[4] < 2 && Math.sin(v.t * 20) < 0) return;
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(p.x, p.y + r * 0.9, r * 0.8, r * 0.3, 0, 0, 6.283); g.fill();
        g.fillStyle = it[1] === 'sh' ? '#7FE7FF' : '#FFD23F'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 3;
        g.beginPath(); g.arc(p.x, p.y - 6 + bob, r, 0, 6.283); g.fill(); g.stroke();
        g.fillStyle = '#1E1A3A'; g.font = Math.round(r * 1.1) + 'px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(it[1] === 'sh' ? '◆' : '»', p.x, p.y - 5 + bob);
      });
      // joueurs
      var a = sm.a, kk = sm.k;
      var list = s.ids.map(function (pid, i) {
        var pb = s.p[i], j = a.rd === s.rd ? a.ids.indexOf(pid) : -1, pa = j >= 0 ? a.p[j] : pb;
        return { pid: pid, x: PK.lerp(pa[0], pb[0], kk), y: PK.lerp(pa[1], pb[1], kk), p: pb };
      }).sort(function (p, q) { return p.y - q.y; });
      var D = PR * 2 * S * 1.3;
      list.forEach(function (it) {
        var pl = ctx.player(it.pid) || { skin: 'robot', color: '#999', name: '?' }, sp = toScreen(it.x, it.y), b = it.p;
        if (!b[2]) { g.globalAlpha = 0.5; g.fillStyle = '#1E1A3A'; g.beginPath(); g.ellipse(sp.x, sp.y, D * 0.45, D * 0.25, 0, 0, 6.283); g.fill(); g.globalAlpha = 1; return; }
        if (b[4] && Math.random() < 0.5) v.fx.burst(sp.x, sp.y + D * 0.3, '#FFD23F', 1, 30, 0.3, 5);
        var flick = b[8] && Math.sin(v.t * 40) > 0;
        PK.drawPlayer(g, pl, sp.x, sp.y, D * (b[7] ? 0.9 + Math.sin(v.t * 50) * 0.08 : 1), { ring: it.pid === ctx.me ? '#FFD23F' : b[5] ? '#fff' : null, alpha: flick ? 0.4 : 1 });
        if (b[3]) { g.strokeStyle = '#7FE7FF'; g.globalAlpha = 0.6 + 0.3 * Math.sin(v.t * 6); g.lineWidth = 4; g.beginPath(); g.arc(sp.x, sp.y, D * 0.72, 0, 6.283); g.stroke(); g.globalAlpha = 1; }
        if (it.pid === ctx.me) PK.meMarker(g, sp.x, sp.y - D * 0.7, v.t);
        else if (Wd > 360) { g.font = '800 11px "Bricolage Grotesque", system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 3; g.strokeText(pl.name, sp.x, sp.y + D * 0.72); g.fillText(pl.name, sp.x, sp.y + D * 0.72); }
      });
    }
    g.restore();
    if (s) {
      // météores en chute (au-dessus de tout, venant du haut à droite)
      s.m.forEach(function (m) {
        var p = toScreen(m[1], m[2]), k = m[4], R = m[3] * S, fall = Math.pow(1 - k, 1.4);
        var x = p.x + fall * Hd * 0.35, y = p.y - fall * Hd * 1.05, rr = R * (0.35 + 0.3 * k);
        var tl = g.createLinearGradient(x, y, x + rr * 3, y - rr * 6);
        tl.addColorStop(0, st[1]); tl.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = tl; g.beginPath(); g.moveTo(x - rr * 0.8, y + rr * 0.3); g.lineTo(x + rr * 3.2, y - rr * 6.5); g.lineTo(x + rr * 0.8, y - rr * 0.6); g.closePath(); g.fill();
        g.fillStyle = st[0]; g.strokeStyle = '#1E1A3A'; g.lineWidth = 3;
        g.beginPath(); g.arc(x, y, rr, 0, 6.283); g.fill(); g.stroke();
        g.fillStyle = 'rgba(30,26,58,.25)'; g.beginPath(); g.arc(x - rr * 0.3, y + rr * 0.2, rr * 0.25, 0, 6.283); g.arc(x + rr * 0.35, y - rr * 0.25, rr * 0.18, 0, 6.283); g.fill();
        if (s.th === 'halloween') { g.strokeStyle = '#2A9D5C'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - rr); g.lineTo(x + rr * 0.2, y - rr * 1.35); g.stroke(); }
        if (Math.random() < 0.3) v.fx.burst(x, y, st[1], 1, 40, 0.35, 5);
      });
      if (s.ph === 'ready') {
        var n = Math.ceil(s.rem || 0);
        if (n > 0) { g.font = '64px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#1E1A3A'; g.strokeText(n, Wd / 2, Hd / 2); g.fillStyle = '#fff'; g.fillText(n, Wd / 2, Hd / 2); }
        g.font = '800 15px "Bricolage Grotesque", system-ui'; g.lineWidth = 4; g.strokeText(st[2] + ' en approche !', Wd / 2, Hd / 2 + 52); g.fillStyle = '#fff'; g.fillText(st[2] + ' en approche !', Wd / 2, Hd / 2 + 52);
      }
    }
    v.fx.draw(g);
  }
  function unmount() {
    if (!v) return;
    v.stop(); v.joy.destroy(); v.send.destroy(); v.cv.destroy(); v.el.innerHTML = ''; v = null;
  }

  Core.registerGame({
    id: 'meteores', n: 'Pluie de météores', retired: true,
    desc: 'Des météores s’écrasent là où leur ombre grandit : esquive, ramasse bouclier et vitesse, bouscule les autres. Dernier debout gagne !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><ellipse cx="30" cy="50" rx="20" ry="7" fill="#1E1A3A" opacity=".35"/><ellipse cx="30" cy="50" rx="20" ry="7" fill="none" stroke="#FF4F6D" stroke-width="3" stroke-dasharray="6 4"/><path d="M36 26 L58 4 L50 30 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="34" cy="28" r="11" fill="#9A7653" stroke="#1E1A3A" stroke-width="3"/><circle cx="31" cy="30" r="3" fill="#1E1A3A" opacity=".3"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
