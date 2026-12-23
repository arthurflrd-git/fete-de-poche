/* Arène (id: arene) — sumo vu de dessus sur une plateforme qui rétrécit.
 * Joystick pour bouger, bouton « Élan » pour foncer et pousser. Dernier debout gagne la manche ;
 * plusieurs manches tant qu'il reste du temps. L'hôte simule (60 Hz en sous-pas), les clients interpolent.
 */
(function (global) {
  'use strict';
  var R0 = 9, RMIN = 3.2, SHRINK_S = 22, PR = 0.7, ROUND_MAX = 30, READY_S = 1.6, INTER_S = 2.8, GAME_S = 50, MAX_ROUNDS = 3;
  var STEP = 1 / 60;
  function K() { return global.PartyKit; }

  function hostInit(players, opts) {
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'ready', pt: 0, rd: 0, el: 0, sc: {}, ko: {}, acc: 0,
      ice: !!(opts && opts.theme && opts.theme.id === 'noel'), gone: {}, reported: false, order: [] };
    st.ids.forEach(function (p) { st.sc[p] = 0; st.ko[p] = 0; });
    newRound(st);
    return st;
  }
  function newRound(st) {
    st.rd++; st.ph = 'ready'; st.pt = 0; st.R = R0; st.rt = 0; st.out = []; st.lastWin = null;
    var live = st.ids.filter(function (p) { return !st.gone[p]; }), n = live.length;
    var off = Math.random() * Math.PI * 2;
    st.pl = {};
    live.forEach(function (pid, i) {
      var a = off + i / n * Math.PI * 2, r = R0 * 0.62;
      st.pl[pid] = { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, ix: 0, iy: 0, fx: -Math.cos(a), fy: -Math.sin(a), dash: 0, cd: 0, st: 0, f: 0, h: 0, by: null, byT: 0, wantDash: false };
    });
  }
  function alive(st) { return Object.keys(st.pl).filter(function (p) { return st.pl[p].st === 0; }); }

  function physics(st, dt) {
    var acc = st.ice ? 15 : 30, drag = st.ice ? 1.5 : 4.2;
    var ids = Object.keys(st.pl);
    ids.forEach(function (pid) {
      var p = st.pl[pid];
      p.cd = Math.max(0, p.cd - dt); p.dash = Math.max(0, p.dash - dt); p.byT = Math.max(0, p.byT - dt);
      if (p.st === 2) return;
      if (p.st === 1) { p.f += dt / 0.7; p.x += p.vx * dt; p.y += p.vy * dt; if (p.f >= 1) p.st = 2; return; }
      if (p.wantDash) {
        p.wantDash = false;
        if (p.cd <= 0) {
          var dx = p.ix, dy = p.iy, l = Math.sqrt(dx * dx + dy * dy);
          if (l < 0.2) { dx = p.fx; dy = p.fy; l = 1; }
          p.vx += dx / l * 13; p.vy += dy / l * 13; p.dash = 0.28; p.cd = 1.5; p.h++;
        }
      }
      p.vx += p.ix * acc * dt; p.vy += p.iy * acc * dt;
      var k = Math.exp(-(p.dash > 0 ? drag * 0.35 : drag) * dt);
      p.vx *= k; p.vy *= k;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.ix || p.iy) { var il = Math.sqrt(p.ix * p.ix + p.iy * p.iy); p.fx = p.ix / il; p.fy = p.iy / il; }
    });
    // collisions entre joueurs
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var a = st.pl[ids[i]], b = st.pl[ids[j]];
      if (a.st || b.st) continue;
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d >= PR * 2 || d < 1e-6) continue;
      var nx = dx / d, ny = dy / d, ov = PR * 2 - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      var ma = a.dash > 0 ? 3 : 1, mb = b.dash > 0 ? 3 : 1;
      var vr = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vr < 0) {
        var jmp = -(1 + 0.95) * vr / (1 / ma + 1 / mb);
        a.vx -= jmp / ma * nx; a.vy -= jmp / ma * ny; b.vx += jmp / mb * nx; b.vy += jmp / mb * ny;
        if (a.dash > 0) { b.vx += nx * 3.5; b.vy += ny * 3.5; }
        if (b.dash > 0) { a.vx -= nx * 3.5; a.vy -= ny * 3.5; }
        if (-vr > 2) { a.h++; b.h++; a.by = ids[j]; a.byT = 3; b.by = ids[i]; b.byT = 3; }
      }
    }
    // chutes
    ids.forEach(function (pid) {
      var p = st.pl[pid];
      if (p.st === 0 && Math.sqrt(p.x * p.x + p.y * p.y) > st.R) {
        p.st = 1; p.f = 0; st.out.push(pid);
        if (p.by && p.byT > 0 && st.pl[p.by] && p.by !== pid) st.ko[p.by]++;
      }
    });
  }

  function endRound(st) {
    var surv = alive(st);
    // points de manche : nombre de joueurs « survécus » ; les survivants à égalité au sommet
    var order = st.out.slice(); // ordre de chute
    var n = Object.keys(st.pl).length;
    order.forEach(function (pid, i) { st.sc[pid] += i; });
    surv.forEach(function (pid) { st.sc[pid] += surv.length === 1 ? n : n - 1; });
    st.lastWin = surv.length === 1 ? surv[0] : null;
    st.ph = 'inter'; st.pt = 0;
  }

  function hostTick(st, dt) {
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.T += dt; st.pt += dt;
    if (st.ph === 'ready') { if (st.pt >= READY_S) { st.ph = 'play'; st.pt = 0; } return null; }
    if (st.ph === 'inter') {
      if (st.pt >= INTER_S) {
        if (st.rd >= MAX_ROUNDS || st.el > GAME_S - 12) st.ph = 'over';
        else newRound(st);
      }
      return null;
    }
    // play
    st.el += dt; st.rt += dt;
    st.R = R0 - (R0 - RMIN) * Math.min(1, st.rt / SHRINK_S);
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; physics(st, STEP); }
    var a = alive(st), falling = Object.keys(st.pl).some(function (p) { return st.pl[p].st === 1; });
    if ((a.length <= 1 && !falling) || st.rt >= ROUND_MAX) endRound(st);
    return null;
  }
  function ranking(st) {
    return K().rank(st.ids, function (p) { return [st.gone[p] ? -1 : 0, st.sc[p], st.ko[p]]; });
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m) return;
    if (m.t === 'mv') { var v = K().vec(m); p.ix = v.x; p.iy = v.y; }
    else if (m.t === 'dash' && st.ph === 'play') p.wantDash = true;
  }
  function hostLeave(st, pid) {
    st.gone[pid] = true;
    var p = st.pl[pid]; if (p && p.st === 0) { p.st = 1; p.f = 0; st.out.push(pid); }
  }
  function snapshot(st, pid) {
    var r2 = K().r2, ids = Object.keys(st.pl);
    return {
      T: r2(st.T), ph: st.ph, rd: st.rd, R: r2(st.R), tl: Math.max(0, Math.ceil(ROUND_MAX - st.rt)), rem: st.ph === 'ready' ? r2(READY_S - st.pt) : 0,
      ids: ids, me: pid, ice: st.ice ? 1 : 0,
      p: ids.map(function (q) { var p = st.pl[q]; return [r2(p.x), r2(p.y), p.st, p.st === 1 ? r2(p.f) : 0, p.dash > 0 ? 1 : 0, r2(p.cd), p.h]; }),
      sc: st.sc, ko: st.ko, win: st.lastWin, out: st.out.slice()
    };
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play') return Math.random() < 0.05 ? { t: 'mv', x: 0, y: 0 } : null;
    var i = s.ids.indexOf(pid); if (i < 0) return null;
    var me = s.p[i]; if (me[2] !== 0) return null;
    var d = Math.sqrt(me[0] * me[0] + me[1] * me[1]);
    if (lv === 'facile' && Math.random() < 0.45) return null;
    if (d > s.R - LV(lv, 1.0, 1.7, 2.3)) return { t: 'mv', x: -me[0] / d, y: -me[1] / d };
    var best = null, bd = 1e9;
    s.p.forEach(function (o, j) { if (j === i || o[2] !== 0) return; var dd = Math.hypot(o[0] - me[0], o[1] - me[1]); if (dd < bd) { bd = dd; best = o; } });
    if (!best) return { t: 'mv', x: -me[0] / (d || 1) * 0.5, y: -me[1] / (d || 1) * 0.5 };
    if (bd < 3 && me[5] <= 0 && Math.random() < LV(lv, 0.05, 0.12, 0.3)) {
      // le fort attend d'être plus près du centre que sa cible pour la pousser vers le bord
      if (lv !== 'fort' || Math.hypot(best[0], best[1]) > d - 0.3) return { t: 'dash' };
    }
    if (Math.random() < LV(lv, 0.4, 0.3, 0.1)) return null;
    var nz = LV(lv, 2.5, 1.5, 0.6);
    var dx = best[0] - me[0] + (Math.random() - 0.5) * nz, dy = best[1] - me[1] + (Math.random() - 0.5) * nz, l = Math.hypot(dx, dy) || 1;
    return { t: 'mv', x: Math.round(dx / l * 20) / 20, y: Math.round(dy / l * 20) / 20 };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk ar"><div class="pk-hud"><span class="pk-pill ar-rd">Manche 1</span><span class="pk-pill ar-t">30</span><span class="pk-pill sun ar-sc">0 pt</span></div>' +
      '<button class="pk-btn ar-dash">Élan</button><div class="pk-hint">Glisse pour bouger · « Élan » pour pousser</div></div>';
    var root = el.querySelector('.ar');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0.1), fx: PK.FX(), cv: PK.canvas(root), snap: null, prev: null, t: 0, deco: [], ban: '' };
    root.insertBefore(v.cv.cv, root.firstChild);
    var rnd = PK.rng(7), names = PK.decos(ctx);
    for (var i = 0; i < 10; i++) v.deco.push({ a: rnd() * 6.283, r: 1.25 + rnd() * 0.5, n: names[i % names.length], s: 0.6 + rnd() * 0.5, sp: (rnd() - 0.5) * 0.15 });
    v.send = PK.sender(ctx);
    var dash = function () { if (v && v.snap && v.snap.ph === 'play') { ctx.send({ t: 'dash' }); ctx.sfx('whoosh'); ctx.vibrate(15); } };
    v.joy = PK.joystick(root, function (x, y) { v.send.set(x, y); }, { onAction: dash });
    var btn = root.querySelector('.ar-dash');
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); btn.classList.add('press'); dash(); });
    btn.addEventListener('pointerup', function () { btn.classList.remove('press'); });
    v.stop = PK.loop(frame);
  }
  function render(s, ctx) {
    if (!v) return;
    v.ctx = ctx; var prev = v.snap; v.snap = s; v.ip.push(s);
    var q = function (c) { return v.root.querySelector(c); };
    q('.ar-rd').textContent = 'Manche ' + s.rd;
    var tl = q('.ar-t'); tl.textContent = s.ph === 'play' ? s.tl + ' s' : '—'; tl.className = 'pk-pill ar-t' + (s.ph === 'play' && s.tl <= 5 ? ' hot' : '');
    q('.ar-sc').textContent = (s.sc[ctx.me] || 0) + ' pt' + ((s.sc[ctx.me] || 0) > 1 ? 's' : '');
    var mi = s.ids.indexOf(ctx.me), mine = mi >= 0 ? s.p[mi] : null;
    q('.ar-dash').classList.toggle('cd', !!(mine && mine[5] > 0));
    if (!prev || prev.ph !== s.ph || prev.rd !== s.rd) {
      if (s.ph === 'ready') { K().banner(v.root, 'Manche ' + s.rd, 'small'); }
      if (s.ph === 'play') { K().banner(v.root, 'Poussez !'); ctx.sfx('go'); ctx.vibrate(30); }
      if (s.ph === 'inter') {
        var w = s.win;
        K().banner(v.root, w === ctx.me ? 'Gagné !' : w ? (ctx.player(w) || { name: '?' }).name + ' gagne' : 'Égalité !', w === ctx.me ? 'gold' : 'small');
        ctx.sfx(w === ctx.me ? 'win' : 'ding');
      }
      if (s.ph === 'over') {
        var ids = s.ids.slice().sort(function (a, b) { return (s.sc[b] - s.sc[a]) || (s.ko[b] - s.ko[a]); });
        K().endBoard(v.root, ctx, ids.map(function (p) { return { pid: p, val: s.sc[p] + ' pts', sub: s.ko[p] ? s.ko[p] + ' poussé' + (s.ko[p] > 1 ? 's' : '') : '' }; }), 'Arène terminée');
        ctx.sfx('fanfare');
      }
    }
    if (prev && prev.rd === s.rd) {
      s.ids.forEach(function (pid, i) {
        var j = prev.ids.indexOf(pid); if (j < 0) return;
        var a = prev.p[j], b = s.p[i];
        if (a[2] === 0 && b[2] === 1) {
          var sp = toScreen(b[0], b[1]); v.fx.burst(sp.x, sp.y, ['#fff', (ctx.player(pid) || {}).color || '#fff'], 18, 200);
          if (pid === ctx.me) { ctx.sfx('bad'); ctx.vibrate([80, 40, 120]); K().banner(v.root, 'Tombé !', 'bad'); } else ctx.sfx('whoosh');
        }
        if (b[6] > a[6] && b[2] === 0) {
          var p2 = toScreen(b[0], b[1]);
          if (b[4]) v.fx.burst(p2.x, p2.y, '#fff', 6, 90, 0.35, 4);
          else { v.fx.burst(p2.x, p2.y, ['#FFD23F', '#fff'], 10, 150, 0.4, 5); v.fx.shake(pid === ctx.me ? 10 : 4); if (pid === ctx.me) { ctx.sfx('tap'); ctx.vibrate(35); } }
        }
      });
    }
  }
  var geo = { cx: 0, cy: 0, sc: 1 };
  function toScreen(x, y) { return { x: geo.cx + x * geo.sc, y: geo.cy + y * geo.sc }; }
  function frame(dt) {
    var PK = K(), c = v.cv, g = c.g, ctx = v.ctx, pal = PK.pal(ctx);
    c.resize(); v.t += dt; v.fx.update(dt);
    var W = c.w, H = c.h;
    geo.cx = W / 2; geo.cy = H * 0.47; geo.sc = Math.min(W, H * 0.86) / (2 * (R0 + 1.2));
    var sm = v.ip.sample();
    // fond : le vide
    var bg = g.createRadialGradient(geo.cx, geo.cy, 10, geo.cx, geo.cy, Math.max(W, H) * 0.75);
    bg.addColorStop(0, PK.shade(pal.hazard, -0.15)); bg.addColorStop(1, PK.shade(pal.sky, -0.45));
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var o = v.fx.offset(); g.save(); g.translate(o.x, o.y);
    // remous du vide
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 3;
    for (var k = 0; k < 5; k++) { var rr = ((v.t * 30 + k * 60) % 300) + R0 * geo.sc; g.beginPath(); g.arc(geo.cx, geo.cy, rr, 0, 6.283); g.stroke(); }
    v.deco.forEach(function (d) {
      d.a += d.sp * dt;
      var r = R0 * geo.sc * d.r, x = geo.cx + Math.cos(d.a) * r, y = geo.cy + Math.sin(d.a) * r * 0.9;
      g.globalAlpha = 0.55; PK.draw(g, PK.deco(d.n), x, y, 64 * d.s * Math.min(1.4, geo.sc / 18)); g.globalAlpha = 1;
    });
    if (sm) {
      var s = sm.b, a = sm.a, kk = sm.k;
      var R = (a.rd === s.rd ? PK.lerp(a.R, s.R, kk) : s.R) * geo.sc;
      // plateforme : tranche + dessus
      var thick = Math.max(10, R * 0.12);
      g.fillStyle = PK.shade(pal.ground2, -0.35); g.strokeStyle = '#1E1A3A'; g.lineWidth = 4;
      g.beginPath(); g.ellipse(geo.cx, geo.cy + thick, R, R, 0, 0, 6.283); g.fill(); g.stroke();
      g.fillRect(geo.cx - R, geo.cy, R * 2, thick);
      var pg = g.createRadialGradient(geo.cx - R * 0.3, geo.cy - R * 0.3, R * 0.1, geo.cx, geo.cy, R);
      pg.addColorStop(0, pal.ground); pg.addColorStop(1, pal.ground2);
      g.fillStyle = pg; g.beginPath(); g.arc(geo.cx, geo.cy, R, 0, 6.283); g.fill(); g.stroke();
      // bord dangereux (clignote quand ça rétrécit vite)
      if (s.ph === 'play') {
        g.strokeStyle = pal.accent; g.globalAlpha = 0.5 + 0.4 * Math.sin(v.t * 8); g.lineWidth = Math.max(4, geo.sc * 0.35); g.setLineDash([12, 10]);
        g.beginPath(); g.arc(geo.cx, geo.cy, R - g.lineWidth / 2 - 2, 0, 6.283); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      }
      g.strokeStyle = 'rgba(30,26,58,.18)'; g.lineWidth = 2;
      g.beginPath(); g.arc(geo.cx, geo.cy, R * 0.5, 0, 6.283); g.stroke();
      g.beginPath(); g.arc(geo.cx, geo.cy, Math.min(R * 0.12, 20), 0, 6.283); g.stroke();
      // joueurs (triés en y)
      var list = s.ids.map(function (pid, i) {
        var pb = s.p[i], j = a.rd === s.rd ? a.ids.indexOf(pid) : -1, pa = j >= 0 ? a.p[j] : pb;
        return { pid: pid, x: PK.lerp(pa[0], pb[0], kk), y: PK.lerp(pa[1], pb[1], kk), st: pb[2], f: pb[3], dash: pb[4] };
      }).sort(function (p, q) { return p.y - q.y; });
      var D = PR * 2 * geo.sc * 1.25;
      list.forEach(function (p) {
        if (p.st === 2) return;
        var pl = ctx.player(p.pid) || { skin: 'robot', color: '#999', name: '?' };
        var sp = toScreen(p.x, p.y), sc = p.st === 1 ? Math.max(0.05, 1 - p.f) : 1;
        if (p.dash && Math.random() < 0.7) v.fx.burst(sp.x, sp.y + D * 0.2, pl.color, 1, 30, 0.3, 7);
        PK.drawPlayer(g, pl, sp.x, sp.y + (p.st === 1 ? p.f * 40 : 0), D * sc, { ring: p.pid === ctx.me ? '#FFD23F' : p.dash ? '#fff' : null, alpha: p.st === 1 ? 1 - p.f * 0.6 : 1 });
        if (p.st === 0) {
          if (p.pid === ctx.me) PK.meMarker(g, sp.x, sp.y - D * 0.6, v.t);
          else if (W > 360) { g.font = '800 11px "Bricolage Grotesque", system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 3; g.strokeText(pl.name, sp.x, sp.y + D * 0.68); g.fillText(pl.name, sp.x, sp.y + D * 0.68); }
        }
      });
      if (s.ph === 'ready') {
        g.font = '64px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
        var n = Math.ceil(s.rem || 0); if (n > 0) { g.lineWidth = 6; g.strokeStyle = '#1E1A3A'; g.strokeText(n, geo.cx, geo.cy); g.fillStyle = '#fff'; g.fillText(n, geo.cx, geo.cy); }
      }
    }
    v.fx.draw(g);
    g.restore();
  }
  function unmount() {
    if (!v) return;
    v.stop(); v.joy.destroy(); v.send.destroy(); v.cv.destroy(); v.el.innerHTML = ''; v = null;
  }

  Core.registerGame({
    id: 'arene', n: 'Arène',
    desc: 'Pousse les autres hors de la plateforme qui rétrécit : le dernier debout gagne la manche !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="40" rx="26" ry="14" fill="#7A4FD1" stroke="#1E1A3A" stroke-width="3"/><ellipse cx="32" cy="35" rx="26" ry="14" fill="#2EE6A8" stroke="#1E1A3A" stroke-width="3"/><circle cx="23" cy="30" r="7" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="3"/><circle cx="41" cy="33" r="7" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3"/><path d="M30 30 L35 31" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
