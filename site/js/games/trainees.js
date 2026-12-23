/* Traînées lumineuses (id: trainees) — motos de lumière sur une grille vue de dessus.
 * Chaque moto avance seule et laisse un mur lumineux ; on tourne à gauche / à droite (boutons, glisser, flèches).
 * Toucher un mur, une traînée (même la sienne) ou la zone qui se resserre élimine. Bouton « Turbo » bref.
 * Dernier debout gagne la manche ; nouvelles manches tant qu'il reste du temps (PartyKit.Elim).
 * Classement : points de survie cumulés (nombre de joueurs survécus par manche, +1 au seul survivant),
 * puis manches gagnées, puis temps de survie total, puis cases parcourues, puis dernière manche.
 * Réseau : les traînées partent en polylignes compactes (2 caractères par sommet), têtes interpolées côté client.
 */
(function (global) {
  'use strict';
  var GW = 30, GH = 44, STEP = 1 / 60, KMAX = 9, SHRINK_AT = 10, SHRINK_EVERY = 2.4;
  var BOOST_S = 0.9, BOOST_CD = 4.5;
  var CFG = { ready: 2.2, inter: 3, roundMax: 55, gameS: 44, maxRounds: 5 };
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  function K() { return global.PartyKit; }
  function E() { return global.PartyKit.Elim; }

  /* ------------------------------ HÔTE ------------------------------ */
  function hostInit(players) {
    var st = E().init(players, CFG);
    st.len = {}; st.ids.forEach(function (p) { st.len[p] = 0; });
    newRound(st);
    return st;
  }
  function newRound(st) {
    var live = E().begin(st).slice();
    for (var i = live.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = live[i]; live[i] = live[j]; live[j] = t; }
    st.k = 0; st.acc = 0; st.grid = []; for (var c = 0; c < GW * GH; c++) st.grid.push(0);
    st.b = {};
    var n = live.length, nb = Math.ceil(n / 2), nt = n - nb, bx = [];
    live.forEach(function (pid, i) {
      var bottom = i < nb, x, y, d;
      if (bottom) { x = Math.round((i + 1) * GW / (nb + 1)); y = GH - 7; d = 0; bx.push(x); }
      else {
        x = Math.round((i - nb + 1) * GW / (nt + 1)); y = 6; d = 2;
        if (bx.some(function (q) { return Math.abs(q - x) < 2; })) x = Math.min(GW - 3, x + 2);
      }
      st.b[pid] = { x: x, y: y, d: d, q: [], pr: 0, bo: 0, cd: 0, v: [[x, y]], dead: false, n: st.live.indexOf(pid) + 1 };
      st.grid[y * GW + x] = st.b[pid].n;
    });
  }
  function inside(st, x, y) { return x >= st.k && y >= st.k && x < GW - st.k && y < GH - st.k; }
  function crash(st, pid) { var b = st.b[pid]; if (b && !b.dead) { b.dead = true; b.bo = 0; E().kill(st, pid); } }
  function speed(st, b) { return (6.6 + Math.min(4, st.rt * 0.07)) * (b.bo > 0 ? 1.85 : 1); }
  function sub(st, dt) {
    var movers = [];
    st.live.forEach(function (pid) {
      var b = st.b[pid]; if (!b || b.dead) return;
      b.cd = Math.max(0, b.cd - dt); b.bo = Math.max(0, b.bo - dt);
      b.pr += speed(st, b) * dt;
      if (b.pr < 1) return;
      b.pr -= 1;
      if (b.q.length) {
        var nd = b.q.shift();
        if (nd !== b.d && nd !== (b.d + 2) % 4) { b.d = nd; b.v.push([b.x, b.y]); }
      }
      movers.push({ pid: pid, b: b, tx: b.x + DX[b.d], ty: b.y + DY[b.d] });
    });
    var bad = {};
    movers.forEach(function (m, i) {
      if (!inside(st, m.tx, m.ty) || st.grid[m.ty * GW + m.tx]) bad[m.pid] = 1;
      movers.forEach(function (o, j) { if (j !== i && o.tx === m.tx && o.ty === m.ty) bad[m.pid] = 1; });
    });
    movers.forEach(function (m) {
      if (bad[m.pid]) { crash(st, m.pid); return; }
      m.b.x = m.tx; m.b.y = m.ty; st.grid[m.ty * GW + m.tx] = m.b.n; st.len[m.pid]++;
    });
  }
  function play(st, dt) {
    var tk = st.rt < SHRINK_AT ? 0 : Math.min(KMAX, 1 + Math.floor((st.rt - SHRINK_AT) / SHRINK_EVERY));
    if (tk > st.k) {
      st.k = tk;
      st.live.forEach(function (pid) { var b = st.b[pid]; if (b && !b.dead && !inside(st, b.x, b.y)) crash(st, pid); });
    }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; sub(st, STEP); }
  }
  function hostTick(st, dt) {
    return E().tick(st, dt, function (d) { play(st, d); }, function () { newRound(st); }, function (p) { return st.len[p]; });
  }
  function hostInput(st, pid, m) {
    var b = st.b[pid]; if (!b || b.dead || !m || st.ph === 'inter' || st.ph === 'over') return;
    var base = b.q.length ? b.q[b.q.length - 1] : b.d, nd = -1;
    if (m.t === 'turn' && (m.d === 1 || m.d === -1)) nd = (base + m.d + 4) % 4;
    else if (m.t === 'dir' && (m.d === 0 || m.d === 1 || m.d === 2 || m.d === 3) && (m.d % 2) !== (base % 2)) nd = m.d;
    else if (m.t === 'boost' && st.ph === 'play' && b.cd <= 0) { b.bo = BOOST_S; b.cd = BOOST_CD; return; }
    if (nd >= 0 && b.q.length < (st.ph === 'ready' ? 1 : 3)) b.q.push(nd);
  }
  function hostLeave(st, pid) { E().leave(st, pid); var b = st.b[pid]; if (b) b.dead = true; }
  function enc(v) { return ABC.charAt(v[0]) + ABC.charAt(v[1]); }
  function snapshot(st, pid) {
    var r2 = K().r2, nk = st.k < KMAX ? SHRINK_AT + st.k * SHRINK_EVERY - st.rt : -1;
    var s = {
      T: r2(st.T), ph: st.ph, rd: st.rd, rem: st.ph === 'ready' ? r2(CFG.ready - st.pt) : 0, k: st.k, nk: st.ph === 'play' ? r2(nk) : -1,
      ids: st.live, me: pid, al: E().left(st).length,
      b: st.live.map(function (q) {
        var b = st.b[q], pr = b.dead ? 0 : Math.min(0.99, b.pr);
        return [r2(b.x + DX[b.d] * pr), r2(b.y + DY[b.d] * pr), b.d, b.dead ? 0 : 1, b.bo > 0 ? 1 : 0, K().r1(b.cd)];
      }),
      tr: st.live.map(function (q) {
        var b = st.b[q], s2 = b.v.map(enc).join(''), l = b.v[b.v.length - 1];
        if (l[0] !== b.x || l[1] !== b.y) s2 += enc([b.x, b.y]);
        return s2;
      }),
      sc: st.sc, wins: st.wins, win: st.win, ord: st.ph === 'inter' ? st.order : null
    };
    if (st.ph === 'over') s.rk = E().ranking(st, function (p) { return st.len[p]; });
    return s;
  }
  function dec(str) {
    var v = [];
    for (var i = 0; i + 1 < str.length; i += 2) v.push([ABC.indexOf(str.charAt(i)), ABC.indexOf(str.charAt(i + 1))]);
    return v;
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play') return null;
    var i = s.ids.indexOf(pid); if (i < 0 || !s.b[i][3]) return null;
    var grid = new Uint8Array(GW * GH);
    s.tr.forEach(function (t) {
      var v = dec(t);
      for (var j = 0; j < v.length; j++) {
        var a = v[j], b = v[j + 1] || a, x = a[0], y = a[1];
        grid[y * GW + x] = 1;
        while (x !== b[0] || y !== b[1]) { x += Math.sign(b[0] - x); y += Math.sign(b[1] - y); grid[y * GW + x] = 1; }
      }
    });
    var me = dec(s.tr[i]), head = me[me.length - 1], d = s.b[i][2];
    s.b.forEach(function (o, j) { if (j === i || !o[3]) return; var hv = dec(s.tr[j]), h = hv[hv.length - 1]; var nx = h[0] + DX[o[2]], ny = h[1] + DY[o[2]]; if (nx >= 0 && ny >= 0 && nx < GW && ny < GH) grid[ny * GW + nx] = 1; });
    function run(dd) {
      var x = head[0], y = head[1], n = 0;
      while (n < LV(lv, 8, 14, 24)) { x += DX[dd]; y += DY[dd]; if (x < s.k || y < s.k || x >= GW - s.k || y >= GH - s.k || grid[y * GW + x]) break; n++; }
      return n;
    }
    var L = (d + 3) % 4, R = (d + 1) % 4, rs = run(d), rl = run(L), rr = run(R);
    // anticipe le resserrement : vise loin du bord
    if (lv === 'facile' && Math.random() < 0.35) return null;
    if (rs < LV(lv, 1, 2, 3) + Math.random() * 2 || (rs < 6 && Math.random() < 0.05)) {
      if (rl === 0 && rr === 0) return null;
      var pick = rl > rr ? L : rr > rl ? R : (Math.random() < 0.5 ? L : R);
      if (Math.max(rl, rr) > rs || rs < 2) return { t: 'dir', d: pick };
    }
    if (rs >= 6 && rl >= 6 && rr >= 6 && Math.random() < 0.03) return { t: 'dir', d: Math.random() < 0.5 ? L : R };
    if (rs >= 10 && s.b[i][5] <= 0 && Math.random() < 0.02) return { t: 'boost' };
    return null;
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk tr"><div class="pk-hud"><span class="pk-pill tr-rd">Manche 1</span><span class="pk-pill tr-al">—</span><span class="pk-pill sun tr-sc">0 pt</span></div>' +
      '<div class="tr-ctl"><button class="tr-b tr-l" aria-label="Tourner à gauche"><svg viewBox="0 0 48 48"><path d="M30 38 V22 a6 6 0 0 0 -6 -6 H14" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M20 7 L10 16 L20 25" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
      '<button class="tr-b tr-boost">Turbo</button>' +
      '<button class="tr-b tr-r" aria-label="Tourner à droite"><svg viewBox="0 0 48 48"><path d="M18 38 V22 a6 6 0 0 1 6 -6 H34" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/><path d="M28 7 L38 16 L28 25" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>' +
      '<div class="tr-hint">Boutons ou glisse pour tourner<span class="tr-pc"> · flèches au clavier, Espace = turbo</span></div></div>';
    var root = el.querySelector('.tr');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0.1), fx: PK.FX(), cv: PK.canvas(root), snap: null, t: 0, sw: null, cache: {}, ctlH: 110 };
    root.insertBefore(v.cv.cv, root.firstChild);
    function playing() { return v && v.snap && (v.snap.ph === 'play' || v.snap.ph === 'ready') && amAlive(); }
    function turn(d) { if (!playing()) return; ctx.send({ t: 'turn', d: d }); ctx.sfx('tap'); ctx.vibrate(8); }
    function dir(d) { if (!playing()) return; ctx.send({ t: 'dir', d: d }); ctx.sfx('tap'); ctx.vibrate(8); }
    function boost() { if (!v || !v.snap || v.snap.ph !== 'play' || !amAlive()) return; ctx.send({ t: 'boost' }); ctx.sfx('whoosh'); ctx.vibrate(20); }
    function btn(cls, fn) {
      var b = root.querySelector(cls);
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); b.classList.add('press'); fn(); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { b.addEventListener(ev, function () { b.classList.remove('press'); }); });
    }
    btn('.tr-l', function () { turn(-1); }); btn('.tr-r', function () { turn(1); }); btn('.tr-boost', boost);
    // glisser (direction absolue), enchaînable dans un même geste
    v.pd = function (e) { if (e.target.closest('.tr-b')) return; e.preventDefault(); v.sw = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
    v.pm = function (e) {
      var s = v.sw; if (!s || s.id !== e.pointerId) return;
      var dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      dir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
      s.x = e.clientX; s.y = e.clientY;
    };
    v.pu = function (e) { if (v.sw && v.sw.id === e.pointerId) v.sw = null; };
    root.addEventListener('pointerdown', v.pd); root.addEventListener('pointermove', v.pm);
    root.addEventListener('pointerup', v.pu); root.addEventListener('pointercancel', v.pu);
    v.kd = function (e) {
      var k = e.key, m = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[k];
      if (m !== undefined) { e.preventDefault(); if (!e.repeat) dir(m); return; }
      var lk = k.toLowerCase();
      if (lk === 'q' || lk === 'a') { if (!e.repeat) turn(-1); }
      else if (lk === 'd' || lk === 'e') { if (!e.repeat) turn(1); }
      else if (k === ' ' || k === 'Shift' || k === 'Enter') { e.preventDefault(); if (!e.repeat) boost(); }
    };
    global.addEventListener('keydown', v.kd);
    v.stop = PK.loop(frame);
  }
  function amAlive() { var s = v.snap; if (!s) return false; var i = s.ids.indexOf(v.ctx.me); return i >= 0 && !!s.b[i][3]; }
  function name(pid) { return (v.ctx.player(pid) || { name: '?' }).name; }
  function render(s, ctx) {
    if (!v) return;
    v.ctx = ctx; var prev = v.snap, PK = K(); v.snap = s; v.ip.push(s);
    var q = function (c) { return v.root.querySelector(c); };
    q('.tr-rd').textContent = 'Manche ' + s.rd;
    var al = q('.tr-al'), mine = s.ids.indexOf(ctx.me);
    var dead = mine >= 0 && !s.b[mine][3] && s.ph === 'play';
    al.innerHTML = dead ? 'Éliminé <small>spectateur</small>' : s.al + ' <small>en vie</small>';
    al.className = 'pk-pill tr-al' + (s.ph === 'play' && s.nk >= 0 && s.nk < 1.2 ? ' hot' : '');
    var sc = s.sc[ctx.me] || 0; q('.tr-sc').textContent = sc + ' pt' + (sc > 1 ? 's' : '');
    q('.tr-boost').classList.toggle('cd', !!(mine >= 0 && (s.b[mine][5] > 0 || !s.b[mine][3])));
    v.root.classList.toggle('dead', dead);
    if (!prev || prev.ph !== s.ph || prev.rd !== s.rd) {
      if (s.ph === 'ready') { PK.banner(v.root, 'Manche ' + s.rd, 'small'); v.fx = PK.FX(); }
      if (s.ph === 'play') { PK.banner(v.root, 'Roulez !'); ctx.sfx('go'); ctx.vibrate(30); }
      if (s.ph === 'inter') {
        var w = s.win;
        PK.banner(v.root, w === ctx.me ? 'Dernier debout !' : w ? name(w) + ' gagne' : 'Égalité !', w === ctx.me ? 'gold small' : 'small');
        ctx.sfx(w === ctx.me ? 'win' : 'ding');
      }
      if (s.ph === 'over' && s.rk) {
        PK.endBoard(v.root, ctx, s.rk.map(function (p) { return { pid: p, val: s.sc[p] + ' pts', sub: s.wins[p] ? s.wins[p] + ' manche' + (s.wins[p] > 1 ? 's' : '') : '' }; }), 'Traînées terminées');
        ctx.sfx('fanfare');
      }
    }
    if (prev && prev.rd === s.rd) {
      if (s.k > prev.k) { ctx.sfx('alert'); v.fx.shake(4); }
      s.ids.forEach(function (pid, i) {
        var j = prev.ids.indexOf(pid); if (j < 0) return;
        if (prev.b[j][3] && !s.b[i][3]) {
          var p = toScreen(s.b[i][0], s.b[i][1]), col = (ctx.player(pid) || {}).color || '#fff';
          v.fx.burst(p.x, p.y, ['#fff', col, PK.pal(ctx).accent2], 26, 260, 0.8, 6);
          v.fx.text(p.x, p.y - 20, 'Crash !', col, 22);
          if (pid === ctx.me) { ctx.sfx('bad'); ctx.vibrate([90, 40, 140]); v.fx.shake(14); PK.banner(v.root, 'Crash !', 'bad'); }
          else { ctx.sfx('whoosh'); v.fx.shake(5); }
        }
        if (!prev.b[j][4] && s.b[i][4]) { var p2 = toScreen(s.b[i][0], s.b[i][1]); v.fx.burst(p2.x, p2.y, ['#fff', PK.pal(ctx).accent2], 10, 140, 0.4, 4); }
      });
    }
  }
  var geo = { ox: 0, oy: 0, c: 10 };
  function toScreen(x, y) { return { x: geo.ox + (x + 0.5) * geo.c, y: geo.oy + (y + 0.5) * geo.c }; }
  function frame(dt) {
    var PK = K(), cv = v.cv, g = cv.g, ctx = v.ctx, pal = PK.pal(ctx);
    cv.resize(); v.t += dt; v.fx.update(dt);
    var W = cv.w, H = cv.h, ctl = v.root.querySelector('.tr-ctl');
    var hint = v.root.querySelector(".tr-hint"), ch = (ctl ? ctl.offsetHeight + 8 : 110) + (hint && hint.offsetParent ? 20 : 0), top = 44;
    geo.c = Math.max(4, Math.min((W - 12) / GW, (H - top - ch - 6) / GH));
    geo.ox = Math.round((W - geo.c * GW) / 2); geo.oy = Math.round(top + (H - top - ch - geo.c * GH) / 2);
    var C = geo.c, bg = PK.shade(pal.sky, -0.55);
    g.fillStyle = PK.shade(pal.sky, -0.25); g.fillRect(0, 0, W, H);
    var o = v.fx.offset(); g.save(); g.translate(o.x, o.y);
    // plateau
    g.fillStyle = '#1E1A3A'; PK.round(g, geo.ox - 6, geo.oy - 6, C * GW + 12, C * GH + 12, 12); g.fill();
    g.fillStyle = bg; g.fillRect(geo.ox, geo.oy, C * GW, C * GH);
    g.lineWidth = 1;
    for (var x = 0; x <= GW; x++) { g.strokeStyle = x % 5 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(geo.ox + x * C + 0.5, geo.oy); g.lineTo(geo.ox + x * C + 0.5, geo.oy + GH * C); g.stroke(); }
    for (var y = 0; y <= GH; y++) { g.strokeStyle = y % 5 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(geo.ox, geo.oy + y * C + 0.5); g.lineTo(geo.ox + GW * C, geo.oy + y * C + 0.5); g.stroke(); }
    var sm = v.ip.sample();
    if (sm) {
      var s = sm.b, a = sm.a, kk = sm.k, k = s.k;
      // zone interdite
      if (k > 0) {
        g.save(); g.beginPath(); g.rect(geo.ox, geo.oy, GW * C, GH * C); g.rect(geo.ox + k * C, geo.oy + (GH - k) * C, (GW - 2 * k) * C, -(GH - 2 * k) * C); g.clip('evenodd');
        g.fillStyle = PK.shade(pal.hazard, -0.45); g.fillRect(geo.ox, geo.oy, GW * C, GH * C);
        g.strokeStyle = pal.hazard; g.globalAlpha = 0.35; g.lineWidth = C * 0.6;
        var off = (v.t * 20) % (C * 3);
        for (var d = -GH * C; d < GW * C + GH * C; d += C * 3) { g.beginPath(); g.moveTo(geo.ox + d + off, geo.oy); g.lineTo(geo.ox + d + off - GH * C, geo.oy + GH * C); g.stroke(); }
        g.restore(); g.globalAlpha = 1;
      }
      var warn = s.ph === 'play' && s.nk >= 0 && s.nk < 1.2;
      g.strokeStyle = warn ? (Math.sin(v.t * 25) > 0 ? '#FF4F6D' : '#fff') : pal.accent;
      g.lineWidth = warn ? 4 : 3; g.strokeRect(geo.ox + k * C, geo.oy + k * C, (GW - 2 * k) * C, (GH - 2 * k) * C);
      // traînées
      g.lineCap = 'square'; g.lineJoin = 'miter';
      var heads = [];
      s.ids.forEach(function (pid, i) {
        var pl = ctx.player(pid) || { color: '#999', skin: 'robot', name: '?' }, pb = s.b[i];
        var j = a.rd === s.rd ? a.ids.indexOf(pid) : -1, pa = j >= 0 ? a.b[j] : pb;
        var hx = PK.lerp(pa[0], pb[0], kk), hy = PK.lerp(pa[1], pb[1], kk);
        if (Math.abs(pa[0] - pb[0]) + Math.abs(pa[1] - pb[1]) > 3) { hx = pb[0]; hy = pb[1]; }
        var str = s.tr[i], vv = v.cache[str] || (v.cache[str] = dec(str));
        var pts = vv.slice(0, pb[3] ? vv.length - 1 : vv.length);
        if (pb[3]) pts.push([hx, hy]);
        var alive = !!pb[3], col = pl.color;
        var passes = [[C * 0.95, 0.28, col], [C * 0.5, 1, col], [C * 0.16, alive ? 0.75 : 0.35, '#fff']];
        passes.forEach(function (ps) {
          g.globalAlpha = ps[1] * (alive ? 1 : 0.55); g.strokeStyle = ps[2]; g.lineWidth = ps[0];
          g.beginPath();
          pts.forEach(function (p, n) { var sp = toScreen(p[0], p[1]); if (n) g.lineTo(sp.x, sp.y); else g.moveTo(sp.x, sp.y); });
          g.stroke();
        });
        g.globalAlpha = 1;
        heads.push({ pid: pid, pl: pl, x: hx, y: hy, d: pb[2], alive: alive, bo: pb[4] });
      });
      if (Object.keys(v.cache).length > 400) v.cache = {};
      // motos
      heads.forEach(function (h) {
        var sp = toScreen(h.x, h.y), ang = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][h.d];
        if (!h.alive) {
          g.globalAlpha = 0.6; g.fillStyle = '#1E1A3A'; g.beginPath(); g.arc(sp.x, sp.y, C * 0.7, 0, 6.283); g.fill(); g.globalAlpha = 1;
          return;
        }
        g.save(); g.translate(sp.x, sp.y); g.rotate(ang);
        if (h.bo) { g.fillStyle = PK.pal(ctx).accent2; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(-C * 0.9, -C * 0.4); g.lineTo(-C * (2 + Math.random()), 0); g.lineTo(-C * 0.9, C * 0.4); g.fill(); g.globalAlpha = 1; }
        g.fillStyle = h.pl.color; g.strokeStyle = '#1E1A3A'; g.lineWidth = Math.max(1.5, C * 0.18);
        PK.round(g, -C * 0.9, -C * 0.5, C * 1.8, C * 1.0, C * 0.45); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(C * 0.55, 0, C * 0.2, 0, 6.283); g.fill();
        g.restore();
        if (h.bo && Math.random() < 0.6) v.fx.burst(sp.x, sp.y, h.pl.color, 1, 40, 0.3, 4);
        var D = Math.max(18, C * 2.3);
        PK.drawPlayer(g, h.pl, sp.x, sp.y - D * 0.55, D, { ring: h.pid === ctx.me ? '#FFD23F' : null });
        if (h.pid === ctx.me) PK.meMarker(g, sp.x, sp.y - D * 1.15, v.t);
      });
      if (s.ph === 'ready') {
        heads.forEach(function (h) {
          var sp = toScreen(h.x + DX[h.d] * 2.2, h.y + DY[h.d] * 2.2);
          g.save(); g.translate(sp.x, sp.y); g.rotate([-Math.PI / 2, 0, Math.PI / 2, Math.PI][h.d]);
          g.globalAlpha = 0.5 + 0.5 * Math.sin(v.t * 8); g.fillStyle = h.pid === ctx.me ? '#FFD23F' : '#fff';
          g.beginPath(); g.moveTo(C * 0.8, 0); g.lineTo(-C * 0.4, -C * 0.7); g.lineTo(-C * 0.4, C * 0.7); g.closePath(); g.fill(); g.restore();
        });
        var n = Math.ceil(s.rem || 0);
        if (n > 0) { g.font = '64px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#1E1A3A'; var cy = geo.oy + GH * C / 2; g.strokeText(n, W / 2, cy); g.fillStyle = '#fff'; g.fillText(n, W / 2, cy); }
      }
    }
    v.fx.draw(g);
    g.restore();
  }
  function unmount() {
    if (!v) return;
    v.stop(); v.cv.destroy();
    global.removeEventListener('keydown', v.kd);
    v.el.innerHTML = ''; v = null;
  }

  Core.registerGame({
    id: 'trainees', n: 'Traînées lumineuses', retired: true,
    desc: 'Ta moto laisse un mur de lumière : tourne pour éviter murs et traînées pendant que l’arène se resserre. Dernier en piste gagne !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><rect x="5" y="5" width="54" height="54" rx="10" fill="#1E1A3A"/><path d="M14 50 V22 H34 V40 H50" fill="none" stroke="#2EE6A8" stroke-width="5" stroke-linecap="square"/><path d="M50 14 H40 V30 H24" fill="none" stroke="#FF4F9A" stroke-width="5" stroke-linecap="square"/><rect x="45" y="36" width="12" height="8" rx="4" fill="#2EE6A8" stroke="#fff" stroke-width="2"/><rect x="17" y="26" width="10" height="8" rx="4" fill="#FF4F9A" stroke="#fff" stroke-width="2"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
