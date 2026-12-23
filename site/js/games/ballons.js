/* Tir aux ballons (id: ballons) — des ballons montent sur chaque téléphone (même motif pour tous, tiré d'une graine).
 * Tape pour éclater : normal +1, doré +5, noir −3 ; 5 bons d'affilée = +2 bonus. 40 s.
 * Chacun éclate ses propres ballons : l'hôte vérifie l'id et l'instant (temps hôte T) de chaque éclatement.
 */
(function (global) {
  'use strict';
  var GAME_S = 40, READY_S = 1.5;
  var COLS = ['#FF4F6D', '#3A86FF', '#2EE6A8', '#FF8A3D', '#9B5DE5', '#FF7AE0'];
  function K() { return global.PartyKit; }
  var cache = {};
  function sched(seed) {
    if (cache[seed]) return cache[seed];
    var r = K().rng(seed), list = [], t = 0.2, id = 0;
    while (t < GAME_S) {
      var prog = t / GAME_S, u = r();
      var type = u < 0.07 ? 1 : u < 0.22 + prog * 0.08 ? 2 : 0;
      var sp = (0.22 + r() * 0.16) * (1 + prog * 0.7) * (type === 1 ? 1.5 : 1);
      list.push({ id: id++, t0: t, x: 0.1 + r() * 0.8, sp: sp, type: type, c: Math.floor(r() * COLS.length), wob: r() * 6.28, s: type === 1 ? 0.8 : 0.9 + r() * 0.3 });
      t += (0.42 - prog * 0.18) * (0.5 + r());
    }
    var keys = Object.keys(cache); if (keys.length > 4) delete cache[keys[0]];
    return (cache[seed] = list);
  }
  function life(b) { return 1.3 / b.sp; }
  // position normalisée (x ∈ [0,1], y du bas (1.15) vers le haut (−0.15)) à l'instant T de jeu
  function pos(b, T) { var a = T - b.t0; return { x: b.x + Math.sin(a * 2.2 + b.wob) * 0.035, y: 1.15 - a * b.sp, a: a }; }

  function hostInit(players) {
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'ready', pt: 0, seed: K().seed(), sc: {}, pop: {}, streak: {}, gold: {}, gone: {}, reported: false };
    st.ids.forEach(function (p) { st.sc[p] = 0; st.pop[p] = {}; st.streak[p] = 0; st.gold[p] = 0; });
    return st;
  }
  function hostTick(st, dt) {
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.T += dt;
    if (st.ph === 'ready') { st.pt += dt; if (st.pt >= READY_S) { st.ph = 'play'; st.pt = 0; } return null; }
    st.pt += dt;
    if (st.pt >= GAME_S + 1) st.ph = 'over';
    return null;
  }
  function ranking(st) { return K().rank(st.ids, function (p) { return [st.gone[p] ? -1 : 0, st.sc[p], st.gold[p]]; }); }
  function hostInput(st, pid, m) {
    if (!m || m.t !== 'pop' || st.ph !== 'play' || !st.pop[pid]) return;
    var list = sched(st.seed), b = list[m.id | 0];
    if (!b || st.pop[pid][b.id]) return;
    var a = st.pt - b.t0;
    if (a < -0.3 || a > life(b) + 0.7) return; // pas à l'écran à cet instant (marge pour la latence)
    st.pop[pid][b.id] = 1;
    if (b.type === 2) { st.sc[pid] -= 3; st.streak[pid] = 0; }
    else {
      st.sc[pid] += b.type === 1 ? 5 : 1; if (b.type === 1) st.gold[pid]++;
      st.streak[pid]++; if (st.streak[pid] % 5 === 0) st.sc[pid] += 2;
    }
  }
  function hostLeave(st, pid) { st.gone[pid] = true; }
  function snapshot(st, pid) {
    return { T: K().r2(st.pt), ph: st.ph, seed: st.seed, me: pid, tl: Math.max(0, Math.ceil(GAME_S - (st.ph === 'play' ? st.pt : 0))), rem: st.ph === 'ready' ? K().r2(READY_S - st.pt) : 0,
      ids: st.ids.filter(function (p) { return !st.gone[p]; }), sc: st.sc, gold: st.gold, stk: st.streak[pid] || 0, n: Object.keys(st.pop[pid] || {}).length };
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play' || Math.random() > LV(lv, 0.06, 0.1, 0.14)) return null;
    var vis = sched(s.seed).filter(function (b) { var p = pos(b, s.T); return p.y > 0.05 && p.y < 0.95 && (b.type !== 2 || Math.random() < LV(lv, 0.1, 0.03, 0)); });
    if (!vis.length) return null;
    return { t: 'pop', id: vis[Math.floor(Math.random() * vis.length)].id };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk bl"><div class="pk-hud"><span class="pk-pill bl-t">40 s</span><span class="bl-lb"></span><span class="pk-pill sun bl-sc">0</span></div><div class="pk-hint">Tape les ballons · doré +5 · noir −3</div></div>';
    var root = el.querySelector('.bl');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0), fx: PK.FX(), cv: PK.canvas(root), snap: null, t: 0, popped: {}, lbKey: '', localT: 0, streak: 0 };
    root.insertBefore(v.cv.cv, root.firstChild);
    v.down = function (e) { e.preventDefault(); tap(e); };
    root.addEventListener('pointerdown', v.down);
    v.stop = PK.loop(frame);
  }
  function gameT() {
    // temps de jeu estimé : dernier T reçu + temps écoulé localement depuis (borné)
    var s = v.snap; if (!s) return 0;
    if (s.ph !== 'play') return s.ph === 'over' ? GAME_S + 1 : 0;
    return Math.min(GAME_S + 1, v.ip.now());
  }
  function tap(e) {
    var s = v.snap, ctx = v.ctx; if (!s || s.ph !== 'play') return;
    var r = v.root.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, T = gameT();
    var W = v.cv.w, H = v.cv.h, R = Math.min(W, H) * 0.075, hit = null, bestY = -1;
    sched(s.seed).forEach(function (b) {
      if (v.popped[b.id]) return;
      var p = pos(b, T); if (p.a < 0 || p.y < -0.2 || p.y > 1.2) return;
      var bx = p.x * W, by = p.y * H, rr = R * b.s * 1.25;
      var dx = px - bx, dy = py - by;
      if (dx * dx + dy * dy < rr * rr && by > bestY) { bestY = by; hit = { b: b, x: bx, y: by }; }
    });
    if (!hit) { ctx.sfx('tick'); return; }
    var b = hit.b; v.popped[b.id] = 1;
    ctx.send({ t: 'pop', id: b.id });
    var col = b.type === 1 ? ['#FFD23F', '#fff', '#FFB800'] : b.type === 2 ? ['#2B2238', '#5A4E72', '#FF4F6D'] : [COLS[b.c], '#fff'];
    v.fx.burst(hit.x, hit.y, col, b.type === 1 ? 26 : 14, b.type === 1 ? 260 : 180, 0.6, 6);
    if (b.type === 2) { v.fx.text(hit.x, hit.y, '−3', '#FF6B81', 30); ctx.sfx('bad'); ctx.vibrate([80, 40, 80]); v.fx.shake(10); v.streak = 0; }
    else {
      v.streak++;
      var bonus = v.streak % 5 === 0;
      v.fx.text(hit.x, hit.y, b.type === 1 ? '+5' : bonus ? '+1 +2' : '+1', b.type === 1 ? '#FFD23F' : '#fff', b.type === 1 ? 32 : 22);
      ctx.sfx(b.type === 1 ? 'win' : bonus ? 'ding' : 'tap'); ctx.vibrate(b.type === 1 ? 40 : 12);
      if (bonus) K().banner(v.root, 'Série x' + v.streak + ' !', 'small gold');
    }
  }
  function render(s, ctx) {
    if (!v) return;
    var PK = K(), prev = v.snap; v.snap = s; v.ctx = ctx;
    if (s.ph === 'play') v.ip.push(s);
    var q = function (c) { return v.root.querySelector(c); };
    var tl = q('.bl-t'); tl.textContent = s.tl + ' s'; tl.className = 'pk-pill bl-t' + (s.ph === 'play' && s.tl <= 10 ? ' hot' : '');
    q('.bl-sc').textContent = (s.sc[ctx.me] || 0) + ' pts';
    var ids = s.ids.slice().sort(function (a, b) { return s.sc[b] - s.sc[a]; });
    var lb = ids.slice(0, 3).map(function (p) { return '<span class="bl-lbi' + (p === ctx.me ? ' me' : '') + '">' + ctx.avatar(p, 24) + '<b>' + s.sc[p] + '</b></span>'; }).join('');
    if (lb !== v.lbKey) { v.lbKey = lb; q('.bl-lb').innerHTML = lb; }
    if (!prev || prev.ph !== s.ph) {
      if (s.ph === 'play') { PK.banner(v.root, 'Éclatez !'); ctx.sfx('go'); }
      if (s.ph === 'over') {
        PK.endBoard(v.root, ctx, ids.map(function (p) { return { pid: p, val: s.sc[p] + ' pts', sub: s.gold[p] ? s.gold[p] + ' doré' + (s.gold[p] > 1 ? 's' : '') : '' }; }), 'Tir aux ballons');
        ctx.sfx('fanfare');
      }
    }
  }
  function balloon(g, x, y, R, b, t) {
    var col = b.type === 1 ? '#FFD23F' : b.type === 2 ? '#2B2238' : COLS[b.c];
    g.strokeStyle = '#1E1A3A'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y + R * 1.15); g.quadraticCurveTo(x + Math.sin(t * 3 + b.wob) * R * 0.4, y + R * 1.8, x, y + R * 2.5); g.stroke();
    g.fillStyle = col; g.lineWidth = 3;
    g.beginPath(); g.ellipse(x, y, R * 0.86, R * 1.05, 0, 0, 6.283); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - R * 0.16, y + R * 1.22); g.lineTo(x + R * 0.16, y + R * 1.22); g.lineTo(x, y + R * 1.02); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - R * 0.35, y - R * 0.4, R * 0.15, R * 0.28, -0.4, 0, 6.283); g.fill();
    if (b.type === 1) {
      g.fillStyle = '#fff'; var a = t * 4 + b.wob;
      for (var i = 0; i < 3; i++) { var sx = x + Math.cos(a + i * 2.1) * R * 1.3, sy = y + Math.sin(a + i * 2.1) * R * 1.3, ss = R * 0.18; g.beginPath(); g.moveTo(sx, sy - ss); g.lineTo(sx + ss * 0.3, sy); g.lineTo(sx, sy + ss); g.lineTo(sx - ss * 0.3, sy); g.fill(); }
      g.fillStyle = '#B07800'; g.font = Math.round(R * 0.9) + 'px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('5', x, y + R * 0.05);
    } else if (b.type === 2) {
      g.strokeStyle = '#FF4F6D'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - R * 0.45, y - R * 0.3); g.lineTo(x - R * 0.12, y - R * 0.12); g.moveTo(x + R * 0.45, y - R * 0.3); g.lineTo(x + R * 0.12, y - R * 0.12);
      g.moveTo(x - R * 0.3, y + R * 0.4); g.quadraticCurveTo(x, y + R * 0.15, x + R * 0.3, y + R * 0.4); g.stroke(); g.lineCap = 'butt';
    }
  }
  function frame(dt) {
    var PK = K(), cv = v.cv, g = cv.g, ctx = v.ctx, pal = PK.pal(ctx), s = v.snap;
    cv.resize(); v.t += dt; v.fx.update(dt);
    var W = cv.w, H = cv.h;
    var sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, pal.sky); sky.addColorStop(1, pal.sky2);
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    var dn = PK.decos(ctx);
    g.fillStyle = pal.ground2; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.93);
    for (var i = 0; i <= 8; i++) g.quadraticCurveTo((i - 0.5) / 8 * W, H * (0.88 + (i % 2) * 0.03), i / 8 * W, H * 0.93);
    g.lineTo(W, H); g.fill();
    for (var d = 0; d < 5; d++) PK.draw(g, PK.deco(dn[d % dn.length]), (d + 0.5) / 5 * W, H * 0.92, Math.min(70, W / 6));
    if (!s) return;
    var o = v.fx.offset(); g.save(); g.translate(o.x, o.y);
    var T = gameT(), R = Math.min(W, H) * 0.075;
    if (s.ph === 'play' || s.ph === 'over') {
      sched(s.seed).forEach(function (b) {
        if (v.popped[b.id]) return;
        var p = pos(b, T); if (p.a < 0 || p.y < -0.25 || p.y > 1.25) return;
        balloon(g, p.x * W, p.y * H, R * b.s, b, v.t);
      });
    }
    if (s.ph === 'ready' && s.rem > 0) {
      g.font = '64px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#1E1A3A';
      g.strokeText(Math.ceil(s.rem), W / 2, H / 2); g.fillStyle = '#fff'; g.fillText(Math.ceil(s.rem), W / 2, H / 2);
    }
    g.restore();
    v.fx.draw(g);
  }
  function unmount() { if (!v) return; v.stop(); v.cv.destroy(); v.root.removeEventListener('pointerdown', v.down); v.el.innerHTML = ''; v = null; }

  Core.registerGame({
    id: 'ballons', n: 'Tir aux ballons',
    desc: 'Éclate un max de ballons en les tapant : les dorés valent +5, les noirs font perdre 3 points !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><path d="M24 40 Q22 50 26 60" fill="none" stroke="#1E1A3A" stroke-width="2.5"/><ellipse cx="24" cy="24" rx="14" ry="17" fill="#FF4F6D" stroke="#1E1A3A" stroke-width="3"/><path d="M44 46 Q46 54 42 62" fill="none" stroke="#1E1A3A" stroke-width="2.5"/><ellipse cx="44" cy="32" rx="12" ry="14" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3"/><ellipse cx="19" cy="17" rx="3" ry="5" fill="#fff" opacity=".6"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount,
    _test: { sched: sched, pos: pos }
  });
})(typeof window !== 'undefined' ? window : globalThis);
