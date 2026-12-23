/* Course de pouces (id: pouces) — tape le plus vite possible pour faire courir ton coureur ;
 * glisse vers le haut pour sauter les haies (les percuter = sonné). Piste commune, visible sur chaque téléphone.
 */
(function (global) {
  'use strict';
  var L = 150, READY_S = 1.6, GAME_S = 50, VMAX = 10, BOOST = 0.9, DECAY = 1.6, AIR_S = 0.7, STUN_S = 1.0, MAX_TAPS = 15;
  function K() { return global.PartyKit; }

  function hostInit(players) {
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'ready', pt: 0, pl: {}, gone: {}, first: null, reported: false };
    var r = K().rng(K().seed()), hs = [], x = 22;
    while (x < L - 10) { hs.push(Math.round(x * 10) / 10); x += 15 + r() * 10; }
    st.hs = hs;
    st.ids.forEach(function (pid) { st.pl[pid] = { x: 0, v: 0, air: 0, stun: 0, fin: 0, taps: [], crash: 0, jumps: 0 }; });
    return st;
  }
  function hostTick(st, dt) {
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.T += dt; st.pt += dt;
    if (st.ph === 'ready') { if (st.pt >= READY_S) { st.ph = 'play'; st.pt = 0; } return null; }
    var all = true;
    st.ids.forEach(function (pid) {
      var p = st.pl[pid]; if (st.gone[pid]) return;
      if (p.fin) return;
      all = false;
      if (p.stun > 0) { p.stun = Math.max(0, p.stun - dt); p.v = 0; return; }
      var x0 = p.x;
      if (p.air > 0) p.air = Math.max(0, p.air - dt); else p.v *= Math.exp(-DECAY * dt);
      p.x += p.v * dt;
      for (var i = 0; i < st.hs.length; i++) {
        var h = st.hs[i];
        if (x0 < h && p.x >= h && p.air <= 0) { p.x = h - 0.35; p.v = 0; p.stun = STUN_S; p.crash++; break; }
      }
      if (p.x >= L) { p.x = L; p.fin = Math.round(st.pt * 100) / 100; if (!st.first) st.first = st.pt; }
    });
    if (all || st.pt >= GAME_S || (st.first && st.pt > st.first + 12)) st.ph = 'over';
    return null;
  }
  function ranking(st) {
    return K().rank(st.ids, function (pid) { var p = st.pl[pid]; return [st.gone[pid] ? -1 : 0, p.fin ? 1 : 0, p.fin ? -p.fin : p.x]; });
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || st.ph !== 'play' || p.fin) return;
    if (m.t === 'tap') {
      if (p.stun > 0 || p.air > 0) return;
      var now = st.T; p.taps = p.taps.filter(function (t) { return now - t < 1; });
      if (p.taps.length >= MAX_TAPS) return;
      p.taps.push(now); p.v = Math.min(VMAX, p.v + BOOST);
    } else if (m.t === 'jump') {
      if (p.stun > 0 || p.air > 0) return;
      p.air = AIR_S; p.jumps++; p.v = Math.max(p.v, 2.5);
    }
  }
  function hostLeave(st, pid) { st.gone[pid] = true; }
  function snapshot(st, pid) {
    var r2 = K().r2, ids = st.ids.filter(function (p) { return !st.gone[p]; });
    return {
      T: r2(st.T), ph: st.ph, me: pid, L: L, hs: st.hs, tl: Math.max(0, Math.ceil(GAME_S - (st.ph === 'play' ? st.pt : 0))), rem: st.ph === 'ready' ? r2(READY_S - st.pt) : 0,
      ids: ids, p: ids.map(function (q) { var p = st.pl[q]; return [r2(p.x), r2(p.v), p.air > 0 ? r2(p.air / AIR_S) : 0, p.stun > 0 ? 1 : 0, p.fin, p.crash, p.jumps]; })
    };
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play') return null;
    var i = s.ids.indexOf(pid); if (i < 0) return null;
    var me = s.p[i]; if (me[4] || me[3]) return null;
    var next = null; for (var k = 0; k < s.hs.length; k++) if (s.hs[k] > me[0]) { next = s.hs[k]; break; }
    if (next !== null && !me[2]) { var d = next - me[0]; if (d < me[1] * 0.32 + 0.5 && d > 0.2 && Math.random() < LV(lv, 0.3, 0.55, 0.8)) return { t: 'jump' }; }
    return Math.random() < LV(lv, 0.28, 0.4, 0.5) ? { t: 'tap' } : null;
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk po"><div class="pk-hud"><span class="pk-pill po-t">50 s</span><span class="pk-pill po-pos">—</span><span class="pk-pill sun po-d">0 m</span></div>' +
      '<div class="po-help"><span class="po-tapi">TAPE<br><small>pour courir</small></span><span class="po-swipe">↑ GLISSE<br><small>pour sauter</small></span></div></div>';
    var root = el.querySelector('.po');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0.08), fx: PK.FX(), cv: PK.canvas(root), snap: null, t: 0, cam: 0, ptr: {}, tapN: 0 };
    root.insertBefore(v.cv.cv, root.firstChild);
    v.down = function (e) {
      e.preventDefault();
      v.ptr[e.pointerId] = { y: e.clientY, jumped: false };
      try { root.setPointerCapture(e.pointerId); } catch (er) {}
      run();
    };
    v.move = function (e) { var p = v.ptr[e.pointerId]; if (p && !p.jumped && p.y - e.clientY > 28) { p.jumped = true; jump(); } };
    v.up = function (e) { delete v.ptr[e.pointerId]; };
    v.kd = function (e) {
      if (e.repeat) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'z') { e.preventDefault(); jump(); }
      else if (e.key === ' ' || e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); run(); }
    };
    root.addEventListener('pointerdown', v.down); root.addEventListener('pointermove', v.move);
    root.addEventListener('pointerup', v.up); root.addEventListener('pointercancel', v.up);
    global.addEventListener('keydown', v.kd);
    v.stop = PK.loop(frame);
  }
  function mine() { var s = v.snap; if (!s) return null; var i = s.ids.indexOf(v.ctx.me); return i >= 0 ? s.p[i] : null; }
  function run() {
    var s = v.snap, m = mine(); if (!s || s.ph !== 'play' || !m || m[4] || m[3] || m[2]) return;
    v.ctx.send({ t: 'tap' }); v.tapN++;
    if (v.tapN % 2) v.ctx.sfx('tick');
    v.fx.burst(v.meX || 100, (v.meY || 300) + 18, ['#fff', 'rgba(255,255,255,.6)'], 2, 60, 0.3, 4);
    v.root.querySelector('.po-help').classList.add('gone');
  }
  function jump() {
    var s = v.snap, m = mine(); if (!s || s.ph !== 'play' || !m || m[4] || m[3] || m[2]) return;
    v.ctx.send({ t: 'jump' }); v.ctx.sfx('whoosh'); v.ctx.vibrate(15);
  }
  function render(s, ctx) {
    if (!v) return;
    var PK = K(), prev = v.snap; v.snap = s; v.ctx = ctx; v.ip.push(s);
    var q = function (c) { return v.root.querySelector(c); }, i = s.ids.indexOf(ctx.me), m = i >= 0 ? s.p[i] : null;
    var tl = q('.po-t'); tl.textContent = s.tl + ' s'; tl.className = 'pk-pill po-t' + (s.ph === 'play' && s.tl <= 10 ? ' hot' : '');
    var order = s.ids.slice().sort(function (a, b) { var A = s.p[s.ids.indexOf(a)], B = s.p[s.ids.indexOf(b)]; return ((B[4] ? 1 : 0) - (A[4] ? 1 : 0)) || (A[4] && B[4] ? A[4] - B[4] : B[0] - A[0]); });
    q('.po-pos').textContent = (order.indexOf(ctx.me) + 1) + (order.indexOf(ctx.me) === 0 ? 'er' : 'e') + ' / ' + s.ids.length;
    q('.po-d').textContent = m ? (m[4] ? m[4].toFixed(1) + ' s' : Math.floor(s.L - m[0]) + ' m') : '';
    if (prev && m) {
      var pm = prev.p[prev.ids.indexOf(ctx.me)];
      if (pm && m[5] > pm[5]) { ctx.sfx('bad'); ctx.vibrate([90, 40, 90]); v.fx.shake(12); PK.banner(v.root, 'Aïe !', 'bad'); v.fx.burst(v.meX, v.meY - 10, ['#FFD23F', '#fff'], 14, 160); }
      if (pm && m[4] && !pm[4]) { var rk = order.indexOf(ctx.me); PK.banner(v.root, rk === 0 ? 'Victoire !' : rk + 1 + 'e !', rk === 0 ? 'gold' : 'small'); ctx.sfx(rk === 0 ? 'win' : 'ding'); ctx.vibrate(60); }
    }
    if (!prev || prev.ph !== s.ph) {
      if (s.ph === 'play') { PK.banner(v.root, 'Partez !'); ctx.sfx('go'); ctx.vibrate(40); }
      if (s.ph === 'over') {
        PK.endBoard(v.root, ctx, order.map(function (p) { var d = s.p[s.ids.indexOf(p)]; return { pid: p, val: d[4] ? d[4].toFixed(1) + ' s' : Math.floor(d[0]) + ' m', sub: d[5] ? d[5] + ' chute' + (d[5] > 1 ? 's' : '') : '' }; }), 'Arrivée');
        ctx.sfx('fanfare');
      }
    }
  }
  function frame(dt) {
    var PK = K(), cv = v.cv, g = cv.g, ctx = v.ctx, pal = PK.pal(ctx), s = v.snap;
    cv.resize(); v.t += dt; v.fx.update(dt);
    var W = cv.w, H = cv.h;
    g.fillStyle = pal.ground2; g.fillRect(0, 0, W, H);
    if (!s) return;
    var sm = v.ip.sample(); if (!sm) return;
    var a = sm.a, b = sm.b, k = sm.k, n = b.ids.length;
    var list = b.ids.map(function (pid, i) { var pb = b.p[i], j = a.ids.indexOf(pid), pa = j >= 0 ? a.p[j] : pb; return { pid: pid, i: i, x: PK.lerp(pa[0], pb[0], k), v: pb[1], air: pb[2], stun: pb[3], fin: pb[4] }; });
    var meP = list.filter(function (p) { return p.pid === ctx.me; })[0] || list[0];
    var ppm = Math.max(14, Math.min(26, H / 32));               // pixels par mètre
    var tw = Math.min(W - 70, n * 86), lw = tw / n, ox = (W - 52 - tw) / 2 + 4;
    v.cam += ((meP ? meP.x : 0) - v.cam) * Math.min(1, dt * 10);
    var baseY = H * 0.74;
    function sy(x) { return baseY - (x - v.cam) * ppm; }
    var o = v.fx.offset(); g.save(); g.translate(o.x, o.y);
    // bas-côtés + décor défilant
    var dn = PK.decos(ctx);
    for (var d = Math.floor((v.cam - 20) / 6); d < (v.cam + 40) / 6; d++) {
      var yy = sy(d * 6); if (yy < -60 || yy > H + 60) continue;
      var nm = dn[((d % dn.length) + dn.length) % dn.length];
      PK.draw(g, PK.deco(nm), d % 2 ? ox - 22 : ox + tw + 22, yy, 40);
    }
    // piste
    for (var l = 0; l < n; l++) {
      g.fillStyle = l % 2 ? pal.ground : PK.shade(pal.ground, -0.07);
      g.fillRect(ox + l * lw, 0, lw, H);
    }
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3;
    for (var l2 = 0; l2 <= n; l2++) { g.beginPath(); g.moveTo(ox + l2 * lw, 0); g.lineTo(ox + l2 * lw, H); g.stroke(); }
    g.strokeStyle = '#1E1A3A'; g.lineWidth = 3; g.strokeRect(ox, -5, tw, H + 10);
    // repères tous les 10 m
    g.font = '800 13px "Bricolage Grotesque", system-ui'; g.textAlign = 'left'; g.fillStyle = 'rgba(30,26,58,.55)';
    for (var mk = Math.ceil((v.cam - 15) / 10) * 10; mk < v.cam + 40; mk += 10) {
      if (mk < 0 || mk > s.L) continue; var my = sy(mk);
      g.fillRect(ox, my - 1, tw, 2); g.fillText((s.L - mk) + ' m', ox + 4, my - 4);
    }
    // départ / arrivée
    [[0, false], [s.L, true]].forEach(function (f) {
      var y = sy(f[0]); if (y < -30 || y > H + 30) return;
      var cs = 10;
      for (var cx = 0; cx < tw / cs; cx++) for (var cy = 0; cy < (f[1] ? 3 : 1); cy++) { g.fillStyle = (cx + cy) % 2 ? '#1E1A3A' : '#fff'; g.fillRect(ox + cx * cs, y - cy * cs - cs / 2, cs, cs); }
      if (f[1]) { g.font = '22px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 5; g.strokeText('ARRIVÉE', ox + tw / 2, y - 44); g.fillText('ARRIVÉE', ox + tw / 2, y - 44); }
    });
    // haies
    s.hs.forEach(function (h) {
      var y = sy(h); if (y < -30 || y > H + 30) return;
      for (var l3 = 0; l3 < n; l3++) {
        var x0 = ox + l3 * lw + lw * 0.1, x1 = ox + (l3 + 1) * lw - lw * 0.1;
        g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x0, y + 4, x1 - x0, 6);
        g.fillStyle = '#fff'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 2.5;
        g.fillRect(x0, y - 7, x1 - x0, 10); g.strokeRect(x0, y - 7, x1 - x0, 10);
        g.fillStyle = pal.accent; for (var st2 = 0; st2 < 4; st2++) if (st2 % 2 === 0) g.fillRect(x0 + (x1 - x0) * st2 / 4, y - 6, (x1 - x0) / 4, 8);
      }
      var mp = meP && h > meP.x && h - meP.x < 6;
      if (mp) { g.font = '18px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.fillStyle = '#FFD23F'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 4; var lx = Math.max(ox + 46, Math.min(ox + tw - 46, ox + list.indexOf(meP) * lw + lw / 2)); g.strokeText('↑ SAUTE', lx, y - 16); g.fillText('↑ SAUTE', lx, y - 16); }
    });
    // coureurs
    list.forEach(function (p) {
      var pl = ctx.player(p.pid) || { skin: 'robot', color: '#999' };
      var x = ox + p.i * lw + lw / 2, y = sy(p.x), D = Math.min(lw * 0.85, 58);
      var clampY = Math.max(D * 0.6, Math.min(H - D * 0.3, y));
      var bob = p.v > 0.5 && !p.air ? Math.abs(Math.sin(v.t * (8 + p.v * 1.5))) * 5 : 0;
      var lift = p.air ? Math.sin(p.air * Math.PI) * D * 0.7 : 0;
      if (lift) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, clampY + D * 0.35, D * 0.3, D * 0.1, 0, 0, 6.283); g.fill(); }
      var off = y !== clampY;
      PK.drawPlayer(g, pl, x, clampY - bob - lift, D * (1 + (p.air ? Math.sin(p.air * Math.PI) * 0.25 : 0)), { ring: p.pid === ctx.me ? '#FFD23F' : null, alpha: off ? 0.6 : 1 });
      if (off) { g.font = '800 11px "Bricolage Grotesque", system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 3; var t2 = (p.x > meP.x ? '+' : '') + Math.round(p.x - meP.x) + ' m'; g.strokeText(t2, x, clampY + (y < clampY ? -D * 0.6 : D * 0.6)); g.fillText(t2, x, clampY + (y < clampY ? -D * 0.6 : D * 0.6)); }
      if (p.stun) { g.font = Math.round(D * 0.4) + 'px system-ui'; g.fillStyle = '#FFD23F'; g.fillText('✦', x + Math.cos(v.t * 9) * D * 0.4, clampY - D * 0.6); g.fillText('✦', x - Math.cos(v.t * 9) * D * 0.4, clampY - D * 0.55); }
      if (p.v > 6 && !p.air && Math.random() < 0.4) v.fx.burst(x, clampY + D * 0.4, 'rgba(255,255,255,.7)', 1, 40, 0.3, 4);
      if (p.pid === ctx.me) { v.meX = x; v.meY = clampY; if (!p.fin) PK.meMarker(g, x, clampY - lift - D * 0.75, v.t); }
    });
    g.restore();
    // mini-carte de progression (droite)
    var mx = W - 30, top = 56, bot = H - 30;
    g.fillStyle = 'rgba(30,26,58,.45)'; PK.round(g, mx - 9, top - 8, 18, bot - top + 16, 9); g.fill();
    s.hs.forEach(function (h) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(mx - 6, bot - (h / s.L) * (bot - top), 12, 2); });
    list.slice().sort(function (p, q2) { return (p.pid === ctx.me) - (q2.pid === ctx.me); }).forEach(function (p) {
      var pl = ctx.player(p.pid) || { skin: 'robot', color: '#999' };
      PK.draw(g, PK.skin(pl.skin, pl.color), mx, bot - (p.x / s.L) * (bot - top), p.pid === ctx.me ? 26 : 18);
    });
    if (s.ph === 'ready' && s.rem > 0) {
      g.font = '64px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#1E1A3A';
      g.strokeText(Math.ceil(s.rem), W / 2, H * 0.4); g.fillStyle = '#fff'; g.fillText(Math.ceil(s.rem), W / 2, H * 0.4); g.textBaseline = 'alphabetic';
    }
    v.fx.draw(g);
  }
  function unmount() {
    if (!v) return;
    v.stop(); v.cv.destroy(); global.removeEventListener('keydown', v.kd); v.el.innerHTML = ''; v = null;
  }

  Core.registerGame({
    id: 'pouces', n: 'Course de pouces', retired: true,
    desc: 'Tape le plus vite possible pour courir et glisse vers le haut pour sauter les haies !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><rect x="8" y="6" width="22" height="52" rx="4" fill="#FF8A3D" stroke="#1E1A3A" stroke-width="3"/><rect x="34" y="6" width="22" height="52" rx="4" fill="#FFB27A" stroke="#1E1A3A" stroke-width="3"/><rect x="10" y="30" width="44" height="6" fill="#fff" stroke="#1E1A3A" stroke-width="2.5"/><circle cx="19" cy="46" r="6" fill="#3A86FF" stroke="#1E1A3A" stroke-width="2.5"/><circle cx="45" cy="18" r="6" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="2.5"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
