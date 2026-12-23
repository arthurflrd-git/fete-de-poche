/* Pêche aux pièces (id: peche) — pluie de pièces sur une arène commune : glisse ton panier pour attraper,
 * pousse les autres paniers (ils sont solides), évite les bombes (−3 et sonné).
 * Monde : largeur W unités (selon le nombre de joueurs) × 14 de haut ; paniers sur y = FLOOR.
 */
(function (global) {
  'use strict';
  var H = 14, FLOOR = 12.6, GAME_S = 45, READY_S = 1.5, BODY = 1.15, CATCH = 0.95, BSPEED = 10;
  var TYPES = { 1: { v: 1 }, 2: { v: 3 }, 3: { v: 5 }, 4: { v: -3 } }; // pièce, gros sac, étoile, bombe
  function K() { return global.PartyKit; }

  function hostInit(players) {
    var n = players.length, W = Math.max(9, n * 1.55 + 2);
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'ready', pt: 0, W: W, b: {}, it: [], nid: 1, spawn: 0, sc: {}, n3: {}, ev: [], gone: {}, reported: false };
    st.ids.forEach(function (pid, i) { st.b[pid] = { x: (i + 0.5) / n * W, tx: (i + 0.5) / n * W, stun: 0, catches: 0 }; st.sc[pid] = 0; st.n3[pid] = 0; });
    return st;
  }
  function spawn(st) {
    var r = Math.random(), type = r < 0.58 ? 1 : r < 0.74 ? 2 : r < 0.79 ? 3 : 4;
    var prog = st.pt / GAME_S;
    st.it.push({ id: st.nid++, x: 0.6 + Math.random() * (st.W - 1.2), y: -0.6, vy: (3.2 + Math.random() * 2.2) * (1 + prog * 0.6) * (type === 3 ? 1.35 : 1), sw: Math.random() * 6.28, type: type });
  }
  function hostTick(st, dt) {
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.T += dt; st.pt += dt;
    if (st.ph === 'ready') { if (st.pt >= READY_S) { st.ph = 'play'; st.pt = 0; } return null; }
    if (st.pt >= GAME_S && !st.it.length) { st.ph = 'over'; return null; }
    var live = st.ids.filter(function (p) { return !st.gone[p]; });
    // paniers
    live.forEach(function (pid) {
      var b = st.b[pid];
      b.stun = Math.max(0, b.stun - dt);
      if (b.stun > 0) return;
      var d = b.tx - b.x, mx = BSPEED * dt;
      b.x += Math.max(-mx, Math.min(mx, d));
    });
    // collisions 1D (paniers solides)
    var order = live.slice().sort(function (a, c) { return st.b[a].x - st.b[c].x; });
    for (var it = 0; it < 4; it++) {
      for (var i = 0; i < order.length - 1; i++) {
        var A = st.b[order[i]], B = st.b[order[i + 1]], ov = BODY - (B.x - A.x);
        if (ov > 0) { var wa = A.stun > 0 ? 0.2 : 0.5; A.x -= ov * wa; B.x += ov * (1 - wa); }
      }
      order.forEach(function (p) { var b = st.b[p]; b.x = Math.max(BODY / 2, Math.min(st.W - BODY / 2, b.x)); });
    }
    // objets
    var rate = 2.2 + st.pt / GAME_S * 2.6 + live.length * 0.15;
    if (st.pt < GAME_S) { st.spawn += dt * rate; while (st.spawn >= 1) { st.spawn -= 1; spawn(st); } }
    st.ev = st.ev.filter(function (e) { return st.T - e[3] < 0.6; });
    for (var k = st.it.length - 1; k >= 0; k--) {
      var o = st.it[k], py = o.y;
      o.y += o.vy * dt; o.sw += dt * 3;
      if (py < FLOOR - 0.2 && o.y >= FLOOR - 0.2) {
        var best = null, bd = CATCH;
        live.forEach(function (pid) { var dd = Math.abs(st.b[pid].x - o.x); if (dd < bd) { bd = dd; best = pid; } });
        if (best) {
          var val = TYPES[o.type].v; st.sc[best] += val; if (o.type === 3) st.n3[best]++;
          if (o.type === 4) st.b[best].stun = 1.1;
          st.b[best].catches++;
          st.ev.push([o.id, best, val, st.T, Math.round(o.x * 10) / 10]);
          st.it.splice(k, 1); continue;
        }
      }
      if (o.y > H + 0.5) st.it.splice(k, 1);
    }
    return null;
  }
  function ranking(st) { return K().rank(st.ids, function (p) { return [st.gone[p] ? -1 : 0, st.sc[p], st.n3[p]]; }); }
  function hostInput(st, pid, m) {
    var b = st.b[pid]; if (!b || !m || m.t !== 'x') return;
    var x = +m.x; if (!isFinite(x)) return;
    b.tx = Math.max(0, Math.min(st.W, x));
  }
  function hostLeave(st, pid) { st.gone[pid] = true; }
  function snapshot(st, pid) {
    var r2 = K().r2, ids = st.ids.filter(function (p) { return !st.gone[p]; });
    return {
      T: r2(st.T), ph: st.ph, me: pid, W: st.W, tl: Math.max(0, Math.ceil(GAME_S - (st.ph === 'play' ? st.pt : 0))), rem: st.ph === 'ready' ? r2(READY_S - st.pt) : 0,
      ids: ids, b: ids.map(function (p) { var b = st.b[p]; return [r2(b.x), b.stun > 0 ? 1 : 0]; }),
      it: st.it.map(function (o) { return [o.id, r2(o.x + Math.sin(o.sw) * 0.12), r2(o.y), o.type, r2(o.vy)]; }),
      sc: st.sc, n3: st.n3, ev: st.ev.map(function (e) { return [e[0], e[1], e[2], e[4]]; })
    };
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play' || Math.random() < LV(lv, 0.65, 0.4, 0.12)) return null;
    var i = s.ids.indexOf(pid); if (i < 0) return null;
    var bx = s.b[i][0], best = null, bs = -1e9;
    s.it.forEach(function (o) {
      var t = (FLOOR - 0.2 - o[2]) / o[4]; if (t < 0) return;
      var reach = Math.abs(o[1] - bx) / BSPEED;
      var val = TYPES[o[3]].v;
      if (val < 0) return;
      if (reach > t + 0.1) return;
      var sc = val * 3 - t * 2 - Math.abs(o[1] - bx) * 0.3;
      if (sc > bs) { bs = sc; best = o; }
    });
    var tx = best ? best[1] : bx + (Math.random() - 0.5) * 2;
    if (lv === 'facile') tx += (Math.random() - 0.5) * 3; // vise approximativement
    // éviter une bombe qui tombe juste au-dessus
    if (lv !== 'facile' || Math.random() < 0.5) s.it.forEach(function (o) { if (o[3] === 4 && o[2] > FLOOR - 4 && Math.abs(o[1] - tx) < CATCH + 0.2) tx = o[1] + (tx >= o[1] ? 1.4 : -1.4); });
    return { t: 'x', x: Math.round(tx * 10) / 10 };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk pc"><div class="pk-hud"><span class="pk-pill pc-t">45 s</span><span class="pk-pill pc-lead"></span><span class="pk-pill sun pc-sc">0</span></div><div class="pk-hint">Glisse le doigt pour déplacer ton panier</div></div>';
    var root = el.querySelector('.pc');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0.08), fx: PK.FX(), cv: PK.canvas(root), snap: null, t: 0, tx: null, keys: {}, seen: {}, lastSend: 0, sentX: null, clouds: [] };
    root.insertBefore(v.cv.cv, root.firstChild);
    for (var i = 0; i < 5; i++) v.clouds.push({ x: Math.random(), y: 0.08 + Math.random() * 0.4, s: 0.6 + Math.random() * 0.7, v: 0.01 + Math.random() * 0.02 });
    v.down = function (e) { e.preventDefault(); v.drag = e.pointerId; try { root.setPointerCapture(e.pointerId); } catch (er) {} aim(e); };
    v.move = function (e) { if (v.drag === e.pointerId) aim(e); };
    v.up = function (e) { if (v.drag === e.pointerId) v.drag = null; };
    v.kd = function (e) { var k = e.key; if (k === 'ArrowLeft' || k === 'q' || k === 'a') v.keys.l = true; else if (k === 'ArrowRight' || k === 'd') v.keys.r = true; else return; e.preventDefault(); };
    v.ku = function (e) { var k = e.key; if (k === 'ArrowLeft' || k === 'q' || k === 'a') v.keys.l = false; if (k === 'ArrowRight' || k === 'd') v.keys.r = false; };
    root.addEventListener('pointerdown', v.down); root.addEventListener('pointermove', v.move);
    root.addEventListener('pointerup', v.up); root.addEventListener('pointercancel', v.up);
    global.addEventListener('keydown', v.kd); global.addEventListener('keyup', v.ku);
    v.stop = PK.loop(frame);
  }
  var geo = { ox: 0, oy: 0, u: 20 };
  function aim(e) {
    var r = v.root.getBoundingClientRect();
    v.tx = (e.clientX - r.left - geo.ox) / geo.u;
    sendX();
  }
  function sendX() {
    if (v.tx == null || !v.snap) return;
    v.tx = Math.max(0, Math.min(v.snap.W, v.tx));
    var now = performance.now(), x = Math.round(v.tx * 10) / 10;
    if (x === v.sentX) return;
    if (now - v.lastSend < 50) { clearTimeout(v.st); v.st = setTimeout(sendX, 55); return; }
    v.lastSend = now; v.sentX = x; v.ctx.send({ t: 'x', x: x });
  }
  function wx(x) { return geo.ox + x * geo.u; }
  function wy(y) { return geo.oy + y * geo.u; }
  function render(s, ctx) {
    if (!v) return;
    var PK = K(), prev = v.snap; v.snap = s; v.ctx = ctx; v.ip.push(s);
    var q = function (c) { return v.root.querySelector(c); };
    var tl = q('.pc-t'); tl.textContent = s.tl + ' s'; tl.className = 'pk-pill pc-t' + (s.ph === 'play' && s.tl <= 10 ? ' hot' : '');
    q('.pc-sc').textContent = (s.sc[ctx.me] || 0) + ' pts';
    var lead = s.ids.slice().sort(function (a, b) { return s.sc[b] - s.sc[a]; })[0];
    q('.pc-lead').innerHTML = lead ? '<small>1er</small> ' + PK.esc((ctx.player(lead) || { name: '?' }).name) : '';
    s.ev.forEach(function (e) {
      if (v.seen[e[0]]) return; v.seen[e[0]] = 1;
      var x = wx(e[3]), y = wy(FLOOR - 0.4), mine = e[1] === ctx.me;
      if (e[2] < 0) { v.fx.burst(x, y, ['#1E1A3A', '#FF5A1F', '#FFD23F'], 20, 220); v.fx.text(x, y - 20, String(e[2]), '#FF6B81', 26); if (mine) { ctx.sfx('bad'); ctx.vibrate([90, 40, 90]); v.fx.shake(12); } }
      else { v.fx.burst(x, y, e[2] >= 5 ? ['#FFD23F', '#FF4FD8', '#fff'] : ['#FFD23F', '#fff'], e[2] >= 3 ? 16 : 8, 140, 0.5, 4); v.fx.text(x, y - 20, '+' + e[2], e[2] >= 5 ? '#FF9CF0' : '#FFD23F', e[2] >= 3 ? 26 : 20); if (mine) { ctx.sfx(e[2] >= 5 ? 'win' : e[2] >= 3 ? 'ding' : 'tap'); ctx.vibrate(e[2] >= 3 ? 30 : 10); } }
    });
    if (!prev || prev.ph !== s.ph) {
      if (s.ph === 'play') { PK.banner(v.root, 'Attrapez !'); ctx.sfx('go'); }
      if (s.ph === 'over') {
        var ids = s.ids.slice().sort(function (a, b) { return (s.sc[b] - s.sc[a]) || (s.n3[b] - s.n3[a]); });
        PK.endBoard(v.root, ctx, ids.map(function (p) { return { pid: p, val: s.sc[p] + ' pts', sub: s.n3[p] ? s.n3[p] + ' étoile' + (s.n3[p] > 1 ? 's' : '') : '' }; }), 'Pêche terminée');
        ctx.sfx('fanfare');
      }
    }
  }
  function drawItem(g, type, x, y, u, t) {
    g.save(); g.translate(x, y); g.strokeStyle = '#1E1A3A'; g.lineWidth = Math.max(2, u * 0.09);
    if (type === 1) {
      var sx = Math.abs(Math.cos(t * 4)) * 0.75 + 0.25;
      g.fillStyle = '#FFD23F'; g.beginPath(); g.ellipse(0, 0, u * 0.34 * sx, u * 0.34, 0, 0, 6.283); g.fill(); g.stroke();
      g.fillStyle = '#FFF1A8'; g.beginPath(); g.ellipse(-u * 0.08 * sx, -u * 0.08, u * 0.08 * sx, u * 0.12, 0, 0, 6.283); g.fill();
    } else if (type === 2) {
      g.fillStyle = '#C98A3A'; g.beginPath(); g.moveTo(-u * 0.38, u * 0.4); g.quadraticCurveTo(-u * 0.5, -u * 0.1, -u * 0.14, -u * 0.22); g.lineTo(-u * 0.2, -u * 0.42); g.lineTo(u * 0.2, -u * 0.42); g.lineTo(u * 0.14, -u * 0.22); g.quadraticCurveTo(u * 0.5, -u * 0.1, u * 0.38, u * 0.4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#FFD23F'; g.font = Math.round(u * 0.42) + 'px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('3', 0, u * 0.1);
    } else if (type === 3) {
      g.rotate(t * 3); g.fillStyle = '#FF7AE0'; g.beginPath();
      for (var i = 0; i < 10; i++) { var r = i % 2 ? u * 0.2 : u * 0.46, a = i / 10 * 6.283 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fill(); g.stroke();
    } else {
      g.fillStyle = '#2B2238'; g.beginPath(); g.arc(0, u * 0.05, u * 0.36, 0, 6.283); g.fill(); g.stroke();
      g.fillStyle = '#5A4E72'; g.fillRect(-u * 0.1, -u * 0.42, u * 0.2, u * 0.12);
      g.strokeStyle = '#1E1A3A'; g.beginPath(); g.moveTo(0, -u * 0.42); g.quadraticCurveTo(u * 0.15, -u * 0.6, u * 0.28, -u * 0.55); g.stroke();
      g.fillStyle = Math.floor(t * 12) % 2 ? '#FFD23F' : '#FF5A1F'; g.beginPath(); g.arc(u * 0.3, -u * 0.56, u * 0.09, 0, 6.283); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-u * 0.12, -u * 0.06, u * 0.07, 0, 6.283); g.fill();
    }
    g.restore();
  }
  function frame(dt) {
    var PK = K(), cv = v.cv, g = cv.g, ctx = v.ctx, pal = PK.pal(ctx), s = v.snap;
    cv.resize(); v.t += dt; v.fx.update(dt);
    var Wp = cv.w, Hp = cv.h;
    var sky = g.createLinearGradient(0, 0, 0, Hp); sky.addColorStop(0, pal.sky); sky.addColorStop(1, pal.sky2);
    g.fillStyle = sky; g.fillRect(0, 0, Wp, Hp);
    v.clouds.forEach(function (c) {
      c.x = (c.x + c.v * dt) % 1.2; var x = c.x * Wp * 1.1 - Wp * 0.1, y = c.y * Hp, r = 26 * c.s;
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.arc(x + r, y + 4, r * 0.8, 0, 6.283); g.arc(x - r, y + 6, r * 0.7, 0, 6.283); g.fill();
    });
    if (!s) return;
    if (v.keys.l || v.keys.r) { if (v.tx == null) { var mi0 = s.ids.indexOf(ctx.me); v.tx = mi0 >= 0 ? s.b[mi0][0] : s.W / 2; } v.tx += ((v.keys.r ? 1 : 0) - (v.keys.l ? 1 : 0)) * BSPEED * dt; sendX(); }
    geo.u = Math.min(Wp / s.W, (Hp - 40) / H); geo.ox = (Wp - s.W * geo.u) / 2; geo.oy = Hp - H * geo.u;
    var u = geo.u, o = v.fx.offset();
    g.save(); g.translate(o.x, o.y);
    // sol + décor
    var gy = wy(FLOOR + 0.45);
    g.fillStyle = pal.ground2; g.fillRect(0, gy, Wp, Hp - gy);
    g.fillStyle = pal.ground; g.fillRect(0, gy, Wp, Math.max(6, u * 0.35));
    g.strokeStyle = '#1E1A3A'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, gy); g.lineTo(Wp, gy); g.stroke();
    var dn = PK.decos(ctx);
    for (var d = 0; d < 6; d++) { g.globalAlpha = 0.9; PK.draw(g, PK.deco(dn[d % dn.length]), (d + 0.5) / 6 * Wp, gy - u * 0.2 + (d % 2) * 6, u * 1.3); }
    g.globalAlpha = 1;
    var sm = v.ip.sample();
    if (sm) {
      var a = sm.a, b = sm.b, k = sm.k, aIt = {};
      a.it.forEach(function (o2) { aIt[o2[0]] = o2; });
      b.it.forEach(function (o2) {
        var p = aIt[o2[0]] || o2, x = PK.lerp(p[1], o2[1], k), y = PK.lerp(p[2], o2[2], k);
        if (y < -1) return;
        if (o2[3] === 4) { g.fillStyle = 'rgba(255,60,60,.18)'; g.fillRect(wx(x) - u * 0.4, wy(y), u * 0.8, wy(FLOOR) - wy(y)); }
        drawItem(g, o2[3], wx(x), wy(y), u, v.t + o2[0]);
      });
      // paniers
      b.ids.forEach(function (pid, i) {
        var j = a.ids.indexOf(pid), x = PK.lerp(j >= 0 ? a.b[j][0] : b.b[i][0], b.b[i][0], k), stun = b.b[i][1];
        var pl = ctx.player(pid) || { skin: 'robot', color: '#999', name: '?' }, cx = wx(x), cy = wy(FLOOR);
        var bw = u * 1.3, bh = u * 0.75, wob = stun ? Math.sin(v.t * 30) * 4 : 0;
        PK.drawPlayer(g, pl, cx + wob, cy - bh * 0.55, u * 1.05);
        g.fillStyle = pl.color; g.strokeStyle = '#1E1A3A'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(cx - bw / 2 + wob, cy - bh * 0.2); g.lineTo(cx + bw / 2 + wob, cy - bh * 0.2); g.lineTo(cx + bw * 0.38 + wob, cy + bh * 0.6); g.lineTo(cx - bw * 0.38 + wob, cy + bh * 0.6); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(30,26,58,.35)'; g.lineWidth = 2; g.beginPath();
        for (var l = 1; l < 3; l++) { var yy = cy - bh * 0.2 + l * bh * 0.27; g.moveTo(cx - bw * 0.46 + wob, yy); g.lineTo(cx + bw * 0.46 + wob, yy); }
        g.stroke();
        g.fillStyle = PK.shade(pl.color, 0.35); g.strokeStyle = '#1E1A3A'; g.lineWidth = 3; PK.round(g, cx - bw * 0.55 + wob, cy - bh * 0.32, bw * 1.1, bh * 0.22, 5); g.fill(); g.stroke();
        if (stun) { g.font = Math.round(u * 0.45) + 'px system-ui'; g.textAlign = 'center'; g.fillStyle = '#FFD23F'; g.fillText('✦ ✦', cx, cy - bh * 1.5); }
        if (pid === ctx.me) PK.meMarker(g, cx, cy - u * 1.35, v.t);
        else if (Wp / b.ids.length > 80) { g.font = '800 11px "Bricolage Grotesque", system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 3; g.strokeText(pl.name, cx, cy + bh + 6); g.fillText(pl.name, cx, cy + bh + 6); }
      });
      if (v.tx != null && v.drag != null) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(wx(v.tx), wy(FLOOR - 1.6)); g.lineTo(wx(v.tx), wy(FLOOR + 0.4)); g.stroke(); g.setLineDash([]); }
    }
    if (s.ph === 'ready' && s.rem > 0) {
      g.font = '64px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#1E1A3A';
      g.strokeText(Math.ceil(s.rem), Wp / 2, Hp * 0.4); g.fillStyle = '#fff'; g.fillText(Math.ceil(s.rem), Wp / 2, Hp * 0.4);
    }
    v.fx.draw(g);
    g.restore();
  }
  function unmount() {
    if (!v) return;
    v.stop(); v.cv.destroy(); clearTimeout(v.st);
    global.removeEventListener('keydown', v.kd); global.removeEventListener('keyup', v.ku);
    v.el.innerHTML = ''; v = null;
  }

  Core.registerGame({
    id: 'peche', n: 'Pêche aux pièces', retired: true,
    desc: 'Glisse ton panier pour attraper les pièces qui tombent… et évite les bombes !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><circle cx="22" cy="14" r="7" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3"/><circle cx="42" cy="22" r="6" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3"/><path d="M8 36 H56 L50 58 H14 Z" fill="#FF8A3D" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M12 46 H52" stroke="#1E1A3A" stroke-width="2.5" opacity=".4"/><rect x="6" y="32" width="52" height="7" rx="3" fill="#FFB27A" stroke="#1E1A3A" stroke-width="3"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
