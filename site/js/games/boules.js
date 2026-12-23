/* Bataille de boules (id: boules) — bataille vue de dessus (boules de neige, citrouilles, ballons d'eau… selon le thème).
 * Joystick pour bouger (on lance dans la direction où l'on regarde, avec une petite aide à la visée),
 * bouton « Lancer » (3 munitions qui se rechargent). 3 touches = éliminé. Abris pour se cacher, bonus au sol
 * (cœur, triple lancer, vitesse). Après 18 s une tempête resserre l'arène. Dernier debout gagne la manche.
 * Classement : points de survie cumulés (nombre de joueurs survécus par manche, +1 au seul survivant),
 * puis manches gagnées, puis temps de survie total, puis éliminations (dernier coup porté), puis dernière manche.
 */
(function (global) {
  'use strict';
  var W = 14, H = 20, PR = 0.5, BR = 0.2, STEP = 1 / 60, HP = 3, AMMO = 3, RELOAD = 1.0, BSPD = 11, BLIFE = 0.85;
  var ZONE_AT = 18, ZONE_S = 22, ZMIN = 2.4, Z0 = Math.sqrt(W * W + H * H) / 2 + 0.5;
  var CFG = { ready: 2.2, inter: 3, roundMax: 50, gameS: 44, maxRounds: 5 };
  var PROJ = {
    noel: ['Boules de neige', '#FFFFFF', '#9CCBF0', 'ball'], halloween: ['Citrouilles', '#FF7A1A', '#2A9D5C', 'pumpkin'],
    printemps: ['Ballons d’eau', '#FF7EB6', '#8FD3FF', 'balloon'], plage: ['Ballons d’eau', '#3EC1F0', '#FFFFFF', 'balloon'],
    foret: ['Pommes de pin', '#8B5A2B', '#D9A066', 'cone'], espace: ['Boules plasma', '#3DF5FF', '#FF4FD8', 'plasma']
  };
  var WALL = { noel: '#A9D6F5', printemps: '#5BB84A', foret: '#8B5A2B', plage: '#F2D08A', halloween: '#7A7090', espace: '#7C82B5' };
  function K() { return global.PartyKit; }
  function E() { return global.PartyKit.Elim; }

  /* ------------------------------ HÔTE ------------------------------ */
  function hostInit(players, opts) {
    var st = E().init(players, CFG);
    st.th = opts && opts.theme ? opts.theme.id : '';
    st.ko = {}; st.ids.forEach(function (p) { st.ko[p] = 0; });
    st.nid = 1;
    newRound(st);
    return st;
  }
  function newRound(st) {
    var live = E().begin(st), n = live.length, off = Math.random() * 6.283, spawns = [];
    st.p = {}; st.b = []; st.spl = []; st.it = []; st.acc = 0; st.ispawn = 4; st.zr = Z0;
    live.forEach(function (pid, i) {
      var a = off + i / n * 6.283, x = W / 2 + Math.cos(a) * 5, y = H / 2 + Math.sin(a) * 7.6;
      spawns.push([x, y]);
      var l = K().len(W / 2 - x, H / 2 - y) || 1;
      st.p[pid] = { x: x, y: y, ix: 0, iy: 0, fx: (W / 2 - x) / l, fy: (H / 2 - y) / l, kx: 0, ky: 0, hp: HP, inv: 0, cd: 0, am: AMMO, rl: 0,
        tri: 0, sp: 0, zt: 0, by: null, dead: false, wt: false };
    });
    // abris : murets et éléments de décor ronds, loin des points de départ
    st.ob = []; var tries = 0, nob = 5 + Math.floor(Math.random() * 3);
    while (st.ob.length < nob && tries++ < 300) {
      var wall = Math.random() < 0.55, x = 2 + Math.random() * (W - 4), y = 2.6 + Math.random() * (H - 5.2), o;
      if (wall) { var hz = Math.random() < 0.5, L = 2.2 + Math.random() * 1.4; o = { k: 0, x: x, y: y, w: hz ? L : 0.9, h: hz ? 0.9 : L }; }
      else o = { k: 1, x: x, y: y, r: 0.7 + Math.random() * 0.3, d: Math.floor(Math.random() * 5) };
      var ok = spawns.every(function (s) { return K().len(s[0] - x, s[1] - y) > 2.6; }) &&
        st.ob.every(function (q) { return K().len(q.x - x, q.y - y) > 3.1; });
      if (ok) st.ob.push(o);
    }
  }
  function inOb(o, x, y, r) {
    if (o.k === 1) return K().len(x - o.x, y - o.y) < o.r + r;
    return Math.abs(x - o.x) < o.w / 2 + r && Math.abs(y - o.y) < o.h / 2 + r;
  }
  function pushOut(p, o) {
    if (o.k === 1) {
      var dx = p.x - o.x, dy = p.y - o.y, d = Math.sqrt(dx * dx + dy * dy), m = o.r + PR;
      if (d < m) { if (d < 1e-4) { dx = 1; dy = 0; d = 1; } p.x = o.x + dx / d * m; p.y = o.y + dy / d * m; }
      return;
    }
    var cx = K().clamp(p.x, o.x - o.w / 2, o.x + o.w / 2), cy = K().clamp(p.y, o.y - o.h / 2, o.y + o.h / 2);
    var ex = p.x - cx, ey = p.y - cy, e = Math.sqrt(ex * ex + ey * ey);
    if (e >= PR) return;
    if (e < 1e-4) { // centre dans le rectangle : sortir par le côté le plus proche
      var l = p.x - (o.x - o.w / 2), r = (o.x + o.w / 2) - p.x, t = p.y - (o.y - o.h / 2), b = (o.y + o.h / 2) - p.y, mn = Math.min(l, r, t, b);
      if (mn === l) p.x = o.x - o.w / 2 - PR; else if (mn === r) p.x = o.x + o.w / 2 + PR; else if (mn === t) p.y = o.y - o.h / 2 - PR; else p.y = o.y + o.h / 2 + PR;
      return;
    }
    p.x = cx + ex / e * PR; p.y = cy + ey / e * PR;
  }
  function hurt(st, pid, by) {
    var p = st.p[pid]; if (!p || p.dead) return;
    p.hp--; p.inv = 0.8; if (by) p.by = by;
    if (p.hp <= 0) { p.dead = true; E().kill(st, pid); if (p.by && p.by !== pid && st.ko[p.by] != null) st.ko[p.by]++; }
  }
  function throwBall(st, pid, p) {
    var PK = K(), dx = p.fx, dy = p.fy, best = null, ba = 0.3;
    // aide à la visée : cible vivante la plus alignée dans un cône étroit
    st.live.forEach(function (q) {
      var o = st.p[q]; if (q === pid || !o || o.dead) return;
      var ox = o.x - p.x, oy = o.y - p.y, d = PK.len(ox, oy); if (d > 10 || d < 1e-3) return;
      var an = Math.acos(PK.clamp((ox * dx + oy * dy) / d, -1, 1)); if (an < ba) { ba = an; best = [ox / d, oy / d]; }
    });
    if (best) { dx = best[0]; dy = best[1]; }
    var ang = Math.atan2(dy, dx), spread = p.tri > 0 ? [-0.24, 0, 0.24] : [0];
    spread.forEach(function (s) {
      var a = ang + s, cx = Math.cos(a), cy = Math.sin(a);
      st.b.push({ id: st.nid++, o: pid, x: p.x + cx * (PR + 0.15), y: p.y + cy * (PR + 0.15), vx: cx * BSPD, vy: cy * BSPD, t: 0 });
    });
    p.am--; p.cd = 0.3; p.fx = dx; p.fy = dy;
  }
  function physics(st, dt) {
    var PK = K(), ids = st.live;
    ids.forEach(function (pid) {
      var p = st.p[pid]; if (!p || p.dead) return;
      p.inv = Math.max(0, p.inv - dt); p.cd = Math.max(0, p.cd - dt); p.tri = Math.max(0, p.tri - dt); p.sp = Math.max(0, p.sp - dt);
      if (p.am < AMMO) { p.rl += dt; if (p.rl >= RELOAD) { p.rl = 0; p.am++; } } else p.rl = 0;
      var il = Math.sqrt(p.ix * p.ix + p.iy * p.iy);
      if (il > 0.25) { p.fx = p.ix / il; p.fy = p.iy / il; }
      if (p.wt) { p.wt = false; if (p.cd <= 0 && p.am > 0) throwBall(st, pid, p); }
      var spd = p.sp > 0 ? 6.6 : 4.6, kd = Math.exp(-7 * dt);
      p.kx *= kd; p.ky *= kd;
      p.x += (p.ix * spd + p.kx) * dt; p.y += (p.iy * spd + p.ky) * dt;
      st.ob.forEach(function (o) { pushOut(p, o); });
      p.x = PK.clamp(p.x, PR, W - PR); p.y = PK.clamp(p.y, PR, H - PR);
    });
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var A = st.p[ids[i]], B = st.p[ids[j]]; if (!A || !B || A.dead || B.dead) continue;
      var dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < PR * 2 && d > 1e-4) { var ov = (PR * 2 - d) / 2; A.x -= dx / d * ov; A.y -= dy / d * ov; B.x += dx / d * ov; B.y += dy / d * ov; }
    }
    // projectiles
    st.b = st.b.filter(function (b) {
      b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
      var hit = b.t >= BLIFE || b.x < 0 || b.y < 0 || b.x > W || b.y > H || st.ob.some(function (o) { return inOb(o, b.x, b.y, BR); });
      if (hit) { st.spl.push({ id: b.id, x: b.x, y: b.y, k: 0, a: 0 }); return false; }
      for (var k = 0; k < ids.length; k++) {
        var q = ids[k], p = st.p[q]; if (q === b.o || !p || p.dead) continue;
        if (PK.len(p.x - b.x, p.y - b.y) < PR + BR) {
          if (p.inv <= 0) { var sl = PK.len(b.vx, b.vy) || 1; p.kx += b.vx / sl * 7; p.ky += b.vy / sl * 7; hurt(st, q, b.o); }
          st.spl.push({ id: b.id, x: b.x, y: b.y, k: 1, a: 0 });
          return false;
        }
      }
      return true;
    });
    st.spl = st.spl.filter(function (s) { s.a += dt; return s.a < 0.5; });
    // bonus
    st.it = st.it.filter(function (it) {
      it.ttl -= dt; if (it.ttl <= 0) return false;
      for (var k = 0; k < ids.length; k++) {
        var p = st.p[ids[k]]; if (!p || p.dead) continue;
        if (PK.len(p.x - it.x, p.y - it.y) < PR + 0.45) {
          if (it.t === 'hp') p.hp = Math.min(HP, p.hp + 1); else if (it.t === 'tri') p.tri = 6; else p.sp = 5;
          p.am = AMMO; return false;
        }
      }
      return true;
    });
    // tempête
    ids.forEach(function (pid) {
      var p = st.p[pid]; if (!p || p.dead) return;
      if (PK.len(p.x - W / 2, p.y - H / 2) > st.zr) { p.zt += dt; if (p.zt >= 1.4) { p.zt = 0; hurt(st, pid, null); } } else p.zt = Math.max(0, p.zt - dt);
    });
  }
  function freeSpot(st) {
    for (var t = 0; t < 30; t++) {
      var x = 1.5 + Math.random() * (W - 3), y = 1.5 + Math.random() * (H - 3);
      if (K().len(x - W / 2, y - H / 2) > st.zr - 1) continue;
      if (!st.ob.some(function (o) { return inOb(o, x, y, 0.6); })) return [x, y];
    }
    return null;
  }
  function play(st, dt) {
    st.zr = st.rt < ZONE_AT ? Z0 : Math.max(ZMIN, Z0 - (Z0 - ZMIN) * (st.rt - ZONE_AT) / ZONE_S);
    st.ispawn -= dt;
    if (st.ispawn <= 0) {
      st.ispawn = 4.5 + Math.random() * 2.5;
      var sp = st.it.length < 2 ? freeSpot(st) : null;
      if (sp) { var r = Math.random(); st.it.push({ id: st.nid++, t: r < 0.4 ? 'hp' : r < 0.72 ? 'tri' : 'sp', x: sp[0], y: sp[1], ttl: 8 }); }
    }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; physics(st, STEP); }
  }
  function hostTick(st, dt) {
    return E().tick(st, dt, function (d) { play(st, d); }, function () { newRound(st); }, function (p) { return st.ko[p]; });
  }
  function hostInput(st, pid, m) {
    var p = st.p[pid]; if (!p || p.dead || !m) return;
    if (m.t === 'mv') { var v = K().vec(m); p.ix = v.x; p.iy = v.y; }
    else if (m.t === 'throw' && st.ph === 'play') p.wt = true;
  }
  function hostLeave(st, pid) { E().leave(st, pid); var p = st.p[pid]; if (p) p.dead = true; }
  function snapshot(st, pid) {
    var r2 = K().r2, r1 = K().r1;
    var s = {
      T: r2(st.T), ph: st.ph, rd: st.rd, rem: st.ph === 'ready' ? r2(CFG.ready - st.pt) : 0, th: st.th,
      ids: st.live, me: pid, al: E().left(st).length, zr: st.zr < Z0 ? r2(st.zr) : -1, zw: st.ph === 'play' && st.rt < ZONE_AT ? Math.ceil(ZONE_AT - st.rt) : -1,
      p: st.live.map(function (q) { var p = st.p[q]; return [r2(p.x), r2(p.y), p.hp, p.dead ? 0 : 1, r1(Math.atan2(p.fy, p.fx)), p.inv > 0 ? 1 : 0, p.am, p.cd > 0 ? 1 : 0, p.tri > 0 ? 1 : 0, p.sp > 0 ? 1 : 0, r1(p.zt)]; }),
      b: st.ph !== 'play' ? [] : st.b.map(function (b) { return [b.id, r2(b.x), r2(b.y), r2(b.t / BLIFE)]; }),
      spl: st.spl.map(function (q) { return [q.id, r2(q.x), r2(q.y), q.k]; }),
      it: st.it.map(function (it) { return [it.id, it.t, r2(it.x), r2(it.y), r1(it.ttl)]; }),
      ob: st.ob.map(function (o) { return o.k ? [1, r2(o.x), r2(o.y), r2(o.r), o.d] : [0, r2(o.x), r2(o.y), r2(o.w), r2(o.h)]; }),
      sc: st.sc, wins: st.wins, ko: st.ko, win: st.win, ord: st.ph === 'inter' ? st.order : null
    };
    if (st.ph === 'over') s.rk = E().ranking(st, function (p) { return st.ko[p]; });
    return s;
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play') return Math.random() < 0.05 ? { t: 'mv', x: 0, y: 0 } : null;
    var i = s.ids.indexOf(pid); if (i < 0) return null;
    var me = s.p[i]; if (!me[3]) return null;
    if (Math.random() < LV(lv, 0.5, 0.2, 0.04)) return null;
    var tg = null, td = 1e9;
    s.p.forEach(function (o, j) { if (j === i || !o[3]) return; var d = Math.hypot(o[0] - me[0], o[1] - me[1]); if (d < td) { td = d; tg = o; } });
    var mx = 0, my = 0, cz = Math.hypot(me[0] - W / 2, me[1] - H / 2);
    if (s.zr > 0 && cz > s.zr - 1.2) { mx = (W / 2 - me[0]) / cz; my = (H / 2 - me[1]) / cz; }
    else if (tg) {
      var dx = (tg[0] - me[0]) / td, dy = (tg[1] - me[1]) / td, diff = Math.atan2(dy, dx) - me[4];
      while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
      if (me[6] > 0 && !me[7] && td < 9 && Math.abs(diff) < LV(lv, 0.5, 0.35, 0.25) && Math.random() < LV(lv, 0.12, 0.3, 0.7)) return { t: 'throw' };
      if (me[6] > 0 && td < 9 && Math.random() < 0.3) return { t: 'mv', x: Math.round(dx * 8) / 20, y: Math.round(dy * 8) / 20 };
      var side = (Math.floor(s.T / 1.7) + i) % 2 ? 1 : -1;
      if (td > 6) { mx = dx; my = dy; } else if (td < 3.2) { mx = -dx + -dy * side * 0.5; my = -dy + dx * side * 0.5; } else { mx = -dy * side + dx * 0.2; my = dx * side + dy * 0.2; }
      var best = null, bd = 1e9;
      s.it.forEach(function (it) { var d = Math.hypot(it[2] - me[0], it[3] - me[1]); if (d < bd) { bd = d; best = it; } });
      if (best && bd < 4.5 && (me[2] < HP || best[1] !== 'hp')) { mx = (best[2] - me[0]) / bd; my = (best[3] - me[1]) / bd; }
    }
    var nz = LV(lv, 1.1, 0.5, 0.2); mx += (Math.random() - 0.5) * nz; my += (Math.random() - 0.5) * nz;
    var l = Math.hypot(mx, my) || 1;
    return { t: 'mv', x: Math.round(mx / l * 20) / 20, y: Math.round(my / l * 20) / 20 };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var v = null;
  function proj(th) { return PROJ[th] || ['Boules', '#FFFFFF', '#FFD23F', 'ball']; }
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk bo"><div class="pk-hud"><span class="pk-pill bo-rd">Manche 1</span><span class="pk-pill bo-al">—</span><span class="pk-pill sun bo-sc">0 pt</span></div>' +
      '<div class="bo-me"></div><button class="pk-btn bo-throw">Lancer<span class="bo-am"></span></button><div class="pk-hint">Glisse pour bouger · « Lancer » vise devant toi</div></div>';
    var root = el.querySelector('.bo');
    v = { el: el, root: root, ctx: ctx, ip: PK.Interp(0.1), fx: PK.FX(), cv: PK.canvas(root), snap: null, t: 0, hud: '' };
    root.insertBefore(v.cv.cv, root.firstChild);
    v.send = PK.sender(ctx);
    var thr = function () {
      if (!v || !v.snap || v.snap.ph !== 'play') return;
      var s = v.snap, i = s.ids.indexOf(ctx.me), me = i >= 0 ? s.p[i] : null;
      if (!me || !me[3]) return;
      ctx.send({ t: 'throw' });
      if (me[6] > 0) { ctx.sfx('whoosh'); ctx.vibrate(12); } else ctx.sfx('error');
    };
    v.joy = PK.joystick(root, function (x, y) { v.send.set(x, y); }, { onAction: thr });
    var btn = root.querySelector('.bo-throw');
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); btn.classList.add('press'); thr(); });
    btn.addEventListener('pointerup', function () { btn.classList.remove('press'); });
    v.stop = PK.loop(frame);
  }
  function name(pid) { return (v.ctx.player(pid) || { name: '?' }).name; }
  function hearts(n) { var h = ''; for (var i = 0; i < HP; i++) h += '<i class="' + (i < n ? 'on' : '') + '"></i>'; return h; }
  function render(s, ctx) {
    if (!v) return;
    v.ctx = ctx; var prev = v.snap, PK = K(); v.snap = s; v.ip.push(s);
    var q = function (c) { return v.root.querySelector(c); };
    q('.bo-rd').textContent = 'Manche ' + s.rd;
    var mi = s.ids.indexOf(ctx.me), me = mi >= 0 ? s.p[mi] : null, dead = me && !me[3] && s.ph === 'play';
    q('.bo-al').innerHTML = dead ? 'Éliminé <small>spectateur</small>' : s.zw > 0 && s.zw <= 5 ? 'Tempête <small>' + s.zw + ' s</small>' : s.al + ' <small>en vie</small>';
    q('.bo-al').className = 'pk-pill bo-al' + (s.zw > 0 && s.zw <= 5 ? ' hot' : '');
    var sc = s.sc[ctx.me] || 0; q('.bo-sc').textContent = sc + ' pt' + (sc > 1 ? 's' : '');
    var hud = me ? hearts(me[3] ? me[2] : 0) + (me[8] ? '<b>×3</b>' : '') + (me[9] ? '<b>»</b>' : '') : '';
    if (hud !== v.hud) { v.hud = hud; q('.bo-me').innerHTML = hud; }
    var am = me ? me[6] : 0, amS = new Array(AMMO + 1).join('.').split('').map(function (x, k) { return '<i class="' + (k < am ? 'on' : '') + '"></i>'; }).join('');
    var ae = q('.bo-am'); if (ae.innerHTML !== amS) ae.innerHTML = amS;
    q('.bo-throw').classList.toggle('cd', !me || !me[3] || am <= 0);
    if (!prev || prev.ph !== s.ph || prev.rd !== s.rd) {
      if (s.ph === 'ready') { PK.banner(v.root, 'Manche ' + s.rd, 'small'); }
      if (s.ph === 'play') { PK.banner(v.root, 'À l’attaque !'); ctx.sfx('go'); ctx.vibrate(30); }
      if (s.ph === 'inter') {
        var w = s.win;
        PK.banner(v.root, w === ctx.me ? 'Invaincu !' : w ? name(w) + ' gagne' : 'Égalité !', w === ctx.me ? 'gold small' : 'small');
        ctx.sfx(w === ctx.me ? 'win' : 'ding');
      }
      if (s.ph === 'over' && s.rk) {
        PK.endBoard(v.root, ctx, s.rk.map(function (p) { return { pid: p, val: s.sc[p] + ' pts', sub: (s.wins[p] ? s.wins[p] + ' manche' + (s.wins[p] > 1 ? 's' : '') + ' · ' : '') + (s.ko[p] || 0) + ' KO' }; }), 'Bataille terminée');
        ctx.sfx('fanfare');
      }
    }
    if (prev && prev.rd === s.rd) {
      var pj = proj(s.th), seen = {};
      prev.spl.forEach(function (x) { seen[x[0]] = 1; });
      s.spl.forEach(function (x) {
        if (seen[x[0]]) return;
        var p = toScreen(x[1], x[2]);
        v.fx.burst(p.x, p.y, [pj[1], pj[2], '#fff'], x[3] ? 16 : 8, x[3] ? 170 : 100, 0.5, 5);
      });
      if (s.zr > 0 && prev.zr < 0) { PK.banner(v.root, 'Tempête !', 'bad small'); ctx.sfx('alert'); }
      s.ids.forEach(function (pid, i) {
        var j = prev.ids.indexOf(pid); if (j < 0) return;
        var a = prev.p[j], b = s.p[i], p = toScreen(b[0], b[1]);
        if (b[2] < a[2]) {
          v.fx.text(p.x, p.y - 34, b[3] ? '-1' : 'KO !', b[3] ? '#FF6B81' : '#FFD23F', b[3] ? 20 : 26);
          if (!b[3]) v.fx.burst(p.x, p.y, ['#fff', (ctx.player(pid) || {}).color || '#fff', pj[1]], 26, 240, 0.8, 6);
          if (pid === ctx.me) { ctx.sfx(b[3] ? 'bad' : 'bad'); ctx.vibrate(b[3] ? 60 : [90, 40, 140]); v.fx.shake(b[3] ? 9 : 14); if (!b[3]) PK.banner(v.root, 'Éliminé !', 'bad'); }
          else { ctx.sfx('tap'); v.fx.shake(3); }
        }
        if (b[2] > a[2]) { v.fx.text(p.x, p.y - 34, '+1 ♥', '#FF6B81', 18); if (pid === ctx.me) ctx.sfx('win'); }
        if (!a[8] && b[8]) { v.fx.text(p.x, p.y - 34, 'Triple !', '#FFD23F', 18); if (pid === ctx.me) ctx.sfx('win'); }
        if (!a[9] && b[9]) { v.fx.text(p.x, p.y - 34, 'Vitesse !', '#7FE7FF', 18); if (pid === ctx.me) ctx.sfx('win'); }
      });
    }
  }
  var geo = { ox: 0, oy: 0, sc: 1 };
  function toScreen(x, y) { return { x: geo.ox + x * geo.sc, y: geo.oy + y * geo.sc }; }
  function drawProj(g, kind, c1, c2, x, y, r, t) {
    g.strokeStyle = '#1E1A3A'; g.lineWidth = Math.max(1.5, r * 0.3);
    if (kind === 'plasma') {
      g.fillStyle = c2; g.globalAlpha = 0.45; g.beginPath(); g.arc(x, y, r * 1.6, 0, 6.283); g.fill(); g.globalAlpha = 1;
      g.fillStyle = c1; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * 0.45, 0, 6.283); g.fill(); return;
    }
    if (kind === 'cone') {
      g.fillStyle = c1; g.beginPath(); g.ellipse(x, y, r * 0.8, r * 1.15, t * 6, 0, 6.283); g.fill(); g.stroke();
      g.strokeStyle = c2; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - r * 0.5, y); g.lineTo(x + r * 0.5, y); g.moveTo(x - r * 0.3, y - r * 0.5); g.lineTo(x + r * 0.3, y - r * 0.5); g.stroke(); return;
    }
    g.fillStyle = c1; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.stroke();
    if (kind === 'pumpkin') { g.strokeStyle = 'rgba(30,26,58,.45)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, r * 0.45, r, 0, 0, 6.283); g.stroke(); g.strokeStyle = c2; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.3, y - r * 1.4); g.stroke(); }
    else if (kind === 'balloon') { g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, 6.283); g.fill(); g.fillStyle = c1; g.beginPath(); g.moveTo(x, y + r); g.lineTo(x - r * 0.3, y + r * 1.35); g.lineTo(x + r * 0.3, y + r * 1.35); g.fill(); }
    else { g.fillStyle = c2; g.globalAlpha = 0.7; g.beginPath(); g.arc(x + r * 0.25, y + r * 0.25, r * 0.55, 0, 6.283); g.fill(); g.globalAlpha = 1; }
  }
  function frame(dt) {
    var PK = K(), c = v.cv, g = c.g, ctx = v.ctx, pal = PK.pal(ctx);
    c.resize(); v.t += dt; v.fx.update(dt);
    var Wd = c.w, Hd = c.h, top = 72, bot = 14;
    geo.sc = Math.min((Wd - 16) / W, (Hd - top - bot) / H);
    geo.ox = (Wd - W * geo.sc) / 2; geo.oy = top + (Hd - top - bot - H * geo.sc) / 2;
    var S = geo.sc, sm = v.ip.sample(), s = sm ? sm.b : null, th = s ? s.th : (ctx.theme && ctx.theme.id), pj = proj(th);
    var bg = g.createLinearGradient(0, 0, 0, Hd); bg.addColorStop(0, pal.sky); bg.addColorStop(1, PK.shade(pal.sky2 || pal.sky, -0.3));
    g.fillStyle = bg; g.fillRect(0, 0, Wd, Hd);
    var o = v.fx.offset(); g.save(); g.translate(o.x, o.y);
    g.fillStyle = PK.shade(pal.ground2, -0.4); PK.round(g, geo.ox - 5, geo.oy + 5, W * S + 10, H * S + 10, 18); g.fill();
    g.fillStyle = pal.ground; PK.round(g, geo.ox - 5, geo.oy - 5, W * S + 10, H * S + 10, 18); g.fill();
    g.strokeStyle = '#1E1A3A'; g.lineWidth = 4; g.stroke();
    // marquages au sol
    g.strokeStyle = PK.shade(pal.ground2, -0.1); g.globalAlpha = 0.6; g.lineWidth = 3; g.setLineDash([10, 8]);
    g.beginPath(); g.moveTo(geo.ox + 8, geo.oy + H * S / 2); g.lineTo(geo.ox + W * S - 8, geo.oy + H * S / 2); g.stroke();
    g.beginPath(); g.arc(geo.ox + W * S / 2, geo.oy + H * S / 2, S * 2, 0, 6.283); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    if (s) {
      var a = sm.a, kk = sm.k, decos = PK.decos(ctx), wc = WALL[th] || pal.ground2;
      // bonus
      s.it.forEach(function (it) {
        if (it[4] < 2 && Math.sin(v.t * 20) < 0) return;
        var p = toScreen(it[2], it[3]), bob = Math.sin(v.t * 5 + it[0]) * 3, r = S * 0.42;
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(p.x, p.y + r * 0.8, r * 0.8, r * 0.3, 0, 0, 6.283); g.fill();
        g.fillStyle = it[1] === 'hp' ? '#FF6B81' : it[1] === 'tri' ? '#FFD23F' : '#7FE7FF'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 3;
        g.beginPath(); g.arc(p.x, p.y - 5 + bob, r, 0, 6.283); g.fill(); g.stroke();
        g.fillStyle = '#1E1A3A'; g.font = Math.round(r * 1.05) + 'px "Bagel Fat One", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(it[1] === 'hp' ? '♥' : it[1] === 'tri' ? '×3' : '»', p.x, p.y - 4 + bob);
      });
      // entités triées en y : abris + joueurs
      var ents = [];
      s.ob.forEach(function (ob) { ents.push({ y: ob[2] + (ob[0] ? 0 : ob[4] / 2), ob: ob }); });
      s.ids.forEach(function (pid, i) {
        var pb = s.p[i], j = a.rd === s.rd ? a.ids.indexOf(pid) : -1, pa = j >= 0 ? a.p[j] : pb;
        ents.push({ y: PK.lerp(pa[1], pb[1], kk), pid: pid, x: PK.lerp(pa[0], pb[0], kk), p: pb });
      });
      ents.sort(function (p, q) { return p.y - q.y; });
      var D = PR * 2 * S * 1.3;
      ents.forEach(function (e) {
        if (e.ob) {
          var ob = e.ob, p = toScreen(ob[1], ob[2]);
          if (ob[0] === 1) {
            g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(p.x, p.y + ob[3] * S * 0.7, ob[3] * S, ob[3] * S * 0.4, 0, 0, 6.283); g.fill();
            PK.draw(g, PK.deco(decos[ob[4] % decos.length]), p.x, p.y - ob[3] * S * 0.35, ob[3] * S * 2.6);
          } else {
            var w = ob[3] * S, h = ob[4] * S, dep = Math.max(6, S * 0.35);
            g.fillStyle = PK.shade(wc.charAt(0) === '#' ? wc : '#888888', -0.35); g.strokeStyle = '#1E1A3A'; g.lineWidth = 3;
            PK.round(g, p.x - w / 2, p.y - h / 2, w, h + dep * 0.6, 7); g.fill(); g.stroke();
            g.fillStyle = wc; PK.round(g, p.x - w / 2, p.y - h / 2 - dep * 0.4, w, h, 7); g.fill(); g.stroke();
            g.strokeStyle = 'rgba(30,26,58,.18)'; g.lineWidth = 2;
            if (w > h) { for (var bx = p.x - w / 2 + S * 0.7; bx < p.x + w / 2 - 4; bx += S * 0.7) { g.beginPath(); g.moveTo(bx, p.y - h / 2 - dep * 0.4 + 3); g.lineTo(bx, p.y + h / 2 - dep * 0.4 - 3); g.stroke(); } }
            else { for (var by = p.y - h / 2 + S * 0.7; by < p.y + h / 2 - 4; by += S * 0.7) { g.beginPath(); g.moveTo(p.x - w / 2 + 3, by - dep * 0.4); g.lineTo(p.x + w / 2 - 3, by - dep * 0.4); g.stroke(); } }
          }
          return;
        }
        var pl = ctx.player(e.pid) || { skin: 'robot', color: '#999', name: '?' }, sp = toScreen(e.x, e.y), b = e.p;
        if (!b[3]) {
          g.globalAlpha = 0.45; g.fillStyle = pj[1]; g.beginPath(); g.ellipse(sp.x, sp.y + D * 0.2, D * 0.6, D * 0.3, 0, 0, 6.283); g.fill(); g.globalAlpha = 1;
          return;
        }
        if (b[9] && Math.random() < 0.4) v.fx.burst(sp.x, sp.y + D * 0.3, '#7FE7FF', 1, 30, 0.3, 4);
        // flèche de visée
        var fa = b[4], ax = sp.x + Math.cos(fa) * D * 0.78, ay = sp.y + Math.sin(fa) * D * 0.78;
        g.save(); g.translate(ax, ay); g.rotate(fa); g.fillStyle = e.pid === ctx.me ? '#FFD23F' : '#fff'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(D * 0.22, 0); g.lineTo(-D * 0.1, -D * 0.16); g.lineTo(-D * 0.1, D * 0.16); g.closePath(); g.fill(); g.stroke(); g.restore();
        var flick = b[5] && Math.sin(v.t * 40) > 0;
        PK.drawPlayer(g, pl, sp.x, sp.y, D, { ring: e.pid === ctx.me ? '#FFD23F' : b[10] > 0 ? '#FF4F6D' : null, alpha: flick ? 0.45 : 1 });
        // cœurs
        for (var hI = 0; hI < HP; hI++) {
          var hx = sp.x + (hI - 1) * 11, hy = sp.y - D * 0.72;
          g.fillStyle = hI < b[2] ? '#FF4F6D' : 'rgba(30,26,58,.35)'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(hx, hy + 4); g.bezierCurveTo(hx - 7, hy - 1, hx - 3, hy - 7, hx, hy - 3); g.bezierCurveTo(hx + 3, hy - 7, hx + 7, hy - 1, hx, hy + 4); g.fill(); g.stroke();
        }
        if (e.pid === ctx.me) PK.meMarker(g, sp.x, sp.y - D * 1.0, v.t);
        else if (Wd > 360) { g.font = '800 11px "Bricolage Grotesque", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 3; g.strokeText(pl.name, sp.x, sp.y + D * 0.72); g.fillText(pl.name, sp.x, sp.y + D * 0.72); }
      });
      // projectiles (en cloche)
      var bm = {}; a.b.forEach(function (b) { bm[b[0]] = b; });
      s.b.forEach(function (b) {
        var pa = bm[b[0]] || b, x = PK.lerp(pa[1], b[1], kk), y = PK.lerp(pa[2], b[2], kk), t = PK.lerp(pa[3], b[3], kk);
        var p = toScreen(x, y), z = Math.sin(Math.min(1, t) * Math.PI) * S * 0.7, r = Math.max(4, BR * S * 1.4);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(p.x, p.y, r, r * 0.45, 0, 0, 6.283); g.fill();
        drawProj(g, pj[3], pj[1], pj[2], p.x, p.y - z, r, t);
      });
      // tempête
      if (s.zr > 0) {
        var cx = geo.ox + W * S / 2, cy = geo.oy + H * S / 2, zr = (a.zr > 0 ? PK.lerp(a.zr, s.zr, kk) : s.zr) * S;
        g.save(); g.beginPath(); g.rect(0, 0, Wd, Hd); g.arc(cx, cy, zr, 0, 6.283, true); g.clip();
        g.fillStyle = PK.shade(pal.hazard, -0.5); g.globalAlpha = 0.45; g.fillRect(0, 0, Wd, Hd); g.restore(); g.globalAlpha = 1;
        g.strokeStyle = pal.hazard; g.lineWidth = 4; g.setLineDash([14, 10]); g.lineDashOffset = -v.t * 30;
        g.beginPath(); g.arc(cx, cy, zr, 0, 6.283); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
      }
      if (s.ph === 'ready') {
        var n = Math.ceil(s.rem || 0);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (n > 0) { g.font = '64px "Bagel Fat One", system-ui'; g.lineWidth = 6; g.strokeStyle = '#1E1A3A'; g.strokeText(n, Wd / 2, Hd / 2); g.fillStyle = '#fff'; g.fillText(n, Wd / 2, Hd / 2); }
        g.font = '800 15px "Bricolage Grotesque", system-ui'; g.lineWidth = 4; g.strokeStyle = '#1E1A3A'; g.strokeText('Armes : ' + pj[0].toLowerCase(), Wd / 2, Hd / 2 + 52); g.fillStyle = '#fff'; g.fillText('Armes : ' + pj[0].toLowerCase(), Wd / 2, Hd / 2 + 52);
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
    id: 'boules', n: 'Bataille de boules', hidden: true,
    desc: 'Bataille vue de dessus : lance tes boules (neige, citrouilles, ballons d’eau… selon le décor), cache-toi derrière les abris. 3 touches et c’est fini !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><rect x="6" y="38" width="30" height="14" rx="5" fill="#C9D8F2" stroke="#1E1A3A" stroke-width="3"/><circle cx="46" cy="22" r="11" fill="#FFFFFF" stroke="#1E1A3A" stroke-width="3"/><circle cx="49" cy="25" r="5" fill="#9CCBF0"/><path d="M10 22 Q22 8 34 18" fill="none" stroke="#1E1A3A" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round"/><circle cx="20" cy="30" r="7" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="3"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
