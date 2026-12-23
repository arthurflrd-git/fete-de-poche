/* Démo du kit 3D (id: demo3d) — caché (jamais dans la rotation ni le salon) : ?dev=demo3d&bots=3
 * Ramasse les étoiles dans l'arène ; « Élan » pour foncer et bousculer. Sert d'exemple minimal de Party3D.
 * Hôte autoritaire (60 Hz en sous-pas), clients interpolés.
 */
(function (global) {
  'use strict';
  var R = 9, PR = 0.5, GAME_S = 40, CD_S = 3, STEP = 1 / 60, NSTARS = 5;
  function r2(x) { return Math.round(x * 100) / 100; }

  /* ------------------------------ hôte ------------------------------ */
  function hostInit(players) {
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'cd', t: 0, acc: 0, pl: {}, stars: [], sid: 0, ev: [], evn: 0, done: false, gone: {} };
    var n = st.ids.length;
    st.ids.forEach(function (pid, i) {
      var a = i / n * Math.PI * 2;
      st.pl[pid] = { x: Math.sin(a) * R * 0.6, z: Math.cos(a) * R * 0.6, vx: 0, vz: 0, ix: 0, iz: 0, a: a + Math.PI, sc: 0, dash: 0, cd: 0, stun: 0, want: false };
    });
    for (var k = 0; k < NSTARS; k++) addStar(st);
    return st;
  }
  function addStar(st) {
    for (var tries = 0; tries < 20; tries++) {
      var a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (R - 1);
      var x = Math.cos(a) * d, z = Math.sin(a) * d, ok = true;
      st.stars.forEach(function (s) { if ((s.x - x) * (s.x - x) + (s.z - z) * (s.z - z) < 4) ok = false; });
      if (ok || tries === 19) { st.stars.push({ id: ++st.sid, x: x, z: z, k: Math.random() < 0.15 ? 3 : 1 }); return; }
    }
  }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); if (st.ev.length > 8) st.ev.shift(); }
  function physics(st, dt) {
    var ids = Object.keys(st.pl);
    ids.forEach(function (pid) {
      var p = st.pl[pid];
      p.cd = Math.max(0, p.cd - dt); p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt);
      if (p.want) {
        p.want = false;
        if (p.cd <= 0 && p.stun <= 0) {
          var dx = p.ix, dz = p.iz, l = Math.sqrt(dx * dx + dz * dz);
          if (l < 0.2) { dx = Math.sin(p.a); dz = Math.cos(p.a); l = 1; }
          p.vx += dx / l * 11; p.vz += dz / l * 11; p.dash = 0.3; p.cd = 1.4;
        }
      }
      var acc = p.stun > 0 ? 0 : 30;
      p.vx += p.ix * acc * dt; p.vz += p.iz * acc * dt;
      var k = Math.exp(-(p.dash > 0 ? 1.5 : 5) * dt);
      p.vx *= k; p.vz *= k;
      p.x += p.vx * dt; p.z += p.vz * dt;
      var sp = p.vx * p.vx + p.vz * p.vz;
      if (sp > 0.5 && p.stun <= 0) p.a = Math.atan2(p.vx, p.vz);
      var d = Math.sqrt(p.x * p.x + p.z * p.z);
      if (d > R - PR) { var nx = p.x / d, nz = p.z / d, vn = p.vx * nx + p.vz * nz; p.x = nx * (R - PR); p.z = nz * (R - PR); if (vn > 0) { p.vx -= 1.6 * vn * nx; p.vz -= 1.6 * vn * nz; } }
    });
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var a = st.pl[ids[i]], b = st.pl[ids[j]];
      var dx = b.x - a.x, dz = b.z - a.z, dd = Math.sqrt(dx * dx + dz * dz);
      if (dd >= PR * 2 || dd < 1e-6) continue;
      var nx2 = dx / dd, nz2 = dz / dd, ov = PR * 2 - dd;
      a.x -= nx2 * ov / 2; a.z -= nz2 * ov / 2; b.x += nx2 * ov / 2; b.z += nz2 * ov / 2;
      var vr = (b.vx - a.vx) * nx2 + (b.vz - a.vz) * nz2;
      if (vr < 0) {
        var ma = a.dash > 0 ? 3 : 1, mb = b.dash > 0 ? 3 : 1, jm = -1.9 * vr / (1 / ma + 1 / mb);
        a.vx -= jm / ma * nx2; a.vz -= jm / ma * nz2; b.vx += jm / mb * nx2; b.vz += jm / mb * nz2;
        if (a.dash > 0 && b.dash <= 0) { b.stun = 0.6; event(st, ['hit', r2(b.x), r2(b.z), ids[j]]); }
        else if (b.dash > 0 && a.dash <= 0) { a.stun = 0.6; event(st, ['hit', r2(a.x), r2(a.z), ids[i]]); }
      }
    }
    // étoiles
    ids.forEach(function (pid) {
      var p = st.pl[pid];
      for (var s = st.stars.length - 1; s >= 0; s--) {
        var o = st.stars[s];
        if ((o.x - p.x) * (o.x - p.x) + (o.z - p.z) * (o.z - p.z) < 0.85 * 0.85) {
          p.sc += o.k; st.stars.splice(s, 1);
          event(st, ['star', r2(o.x), r2(o.z), pid, o.k]);
          addStar(st);
        }
      }
    });
  }
  function ranking(st) {
    return st.ids.slice().sort(function (a, b) { return (st.gone[a] ? -1 : st.pl[a].sc) < (st.gone[b] ? -1 : st.pl[b].sc) ? 1 : -1; });
  }
  function hostTick(st, dt) {
    st.T += dt; st.t += dt;
    if (st.ph === 'cd') { if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; } return null; }
    if (st.ph === 'end') { if (!st.done) { st.done = true; return { ranking: ranking(st) }; } return null; }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; physics(st, STEP); }
    if (st.t >= GAME_S) { st.ph = 'end'; st.t = 0; }
    return null;
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || st.ph !== 'run') return;
    if (m.t === 'mv') { var v = global.Party3D.readMove(m); p.ix = v.x; p.iz = v.z; }
    else if (m.t === 'bt' && m.id === 'dash' && m.d === 1) p.want = true;
  }
  function hostLeave(st, pid) { st.gone[pid] = true; delete st.pl[pid]; }
  function snapshot(st) {
    var P = [];
    Object.keys(st.pl).forEach(function (pid) { var p = st.pl[pid]; P.push([pid, r2(p.x), r2(p.z), r2(p.a), p.sc, (p.dash > 0 ? 1 : 0) | (p.stun > 0 ? 2 : 0), r2(p.cd)]); });
    return { T: r2(st.T), ph: st.ph, cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0, left: st.ph === 'run' ? Math.ceil(GAME_S - st.t) : null, P: P,
      S: st.stars.map(function (s) { return [s.id, r2(s.x), r2(s.z), s.k]; }), ev: st.ev };
  }
  function bot(snap, pid) {
    if (snap.ph !== 'run') return null;
    var me = null; snap.P.forEach(function (e) { if (e[0] === pid) me = e; });
    if (!me) return null;
    var best = null, bd = 1e9;
    snap.S.forEach(function (s) { var d = Math.hypot(s[1] - me[1], s[2] - me[2]) / s[3]; if (d < bd) { bd = d; best = s; } });
    if (!best) return { t: 'mv', x: 0, z: 0 };
    var dx = best[1] - me[1], dz = best[2] - me[2], l = Math.hypot(dx, dz) || 1;
    if (me[6] === 0 && l > 4 && Math.random() < 0.05) return { t: 'bt', id: 'dash', d: 1 };
    if (Math.random() < 0.3) return { t: 'mv', x: r2(dx / l), z: r2(dz / l) };
    return null;
  }

  /* ------------------------------ client ------------------------------ */
  var S = null;
  function mount(el, ctx) {
    S = { ctx: ctx, ip: global.Party3D.interp(), snap: null, lastEv: null, stars: {}, view: null };
    S.hud = global.Party3D.hud(el, ctx);
    S.ctl = global.Party3D.controls(el, ctx, { buttons: [{ id: 'dash', label: 'Élan' }],
      onButton: function (id, d) { if (d && S && S.view) { ctx.sfx('whoosh'); ctx.vibrate(15); } } });
    S.h = global.Party3D.create(el, ctx, { frame: frame });
    S.h.then(function (v) {
      if (!v || !S) return;
      S.view = v;
      v.ground({ radius: R, rings: 5 });
      v.decorRing(R + 1, 18);
      v.arenaCam(0, 0, R + 0.4);
      var T = v.THREE;
      S.starGeo = new T.OctahedronGeometry(0.42, 0);
      S.matStar = new T.MeshLambertMaterial({ color: 0xFFD23F, emissive: 0x6B4A00 });
      S.matGold = new T.MeshLambertMaterial({ color: 0xFF4F9A, emissive: 0x5A0030 });
    });
  }
  function render(snap, ctx) {
    if (!S) return;
    S.ctx = ctx;
    var prev = S.snap; S.snap = snap;
    var ents = {};
    snap.P.forEach(function (e) { ents[e[0]] = { x: e[1], z: e[2], a: e[3], f: e[5] }; });
    S.ip.push(snap.T, ents);
    S.hud.countdown(snap.ph === 'cd' ? snap.cd : 0);
    S.hud.timer(snap.left);
    var rows = snap.P.map(function (e) { return { pid: e[0], v: e[4] }; }).sort(function (a, b) { return b.v - a.v; });
    S.hud.scores(rows);
    S.ctl.enable(snap.ph === 'run' && !ctx.spectating);
    var me = null; snap.P.forEach(function (e) { if (e[0] === ctx.me) me = e; });
    if (me) S.ctl.cooldown('dash', me[6] / 1.4);
    if (snap.ph === 'end' && (!prev || prev.ph !== 'end')) {
      S.hud.big('Terminé !', 1400);
      ctx.sfx(rows[0] && rows[0].pid === ctx.me ? 'fanfare' : 'win');
      setTimeout(function () { if (S && S.snap && S.snap.ph === 'end') S.hud.end('Chasse aux étoiles', rows.map(function (r) { return { pid: r.pid, v: r.v + ' ★' }; })); }, 900);
    }
    // événements (effets) depuis la dernière fois
    var evs = snap.ev || [];
    if (S.lastEv === null) S.lastEv = evs.length ? evs[evs.length - 1][0] : 0;
    evs.forEach(function (e) {
      if (e[0] <= S.lastEv) return;
      S.lastEv = e[0];
      var v = S.view; if (!v) return;
      if (e[1] === 'star') {
        v.burst(e[2], 0.6, e[3], { color: e[5] > 1 ? ['#FF4F9A', '#FFFFFF'] : ['#FFD23F', '#FFFFFF'], count: e[5] > 1 ? 26 : 14 });
        v.popText(e[2], 1.4, e[3], '+' + e[5], e[5] > 1 ? '#FF4F9A' : '#FFD23F');
        if (e[4] === ctx.me) { ctx.sfx('ding'); ctx.vibrate(20); }
      } else if (e[1] === 'hit') {
        v.dust(e[2], 0, e[3], { count: 8 }); v.flash(e[4], '#FFFFFF', 0.3);
        if (e[4] === ctx.me) { v.shake(0.5); ctx.sfx('bad'); ctx.vibrate(40); }
      }
    });
  }
  function frame(dt, v, t) {
    if (!S || !S.snap) return;
    var keep = {};
    S.ip.ids().forEach(function (pid) {
      var o = S.ip.get(pid); if (!o) return;
      keep[pid] = 1;
      var av = v.avatar(pid);
      var wasDash = av.o && av.o.dash;
      v.animAvatar(av, { x: o.x, z: o.z, a: o.a, dash: !!(o.f & 1), stun: !!(o.f & 2), win: S.snap.ph === 'end' && S.snap.P[0] && isWinner(pid) }, dt);
      if ((o.f & 1) && !wasDash) v.dust(o.x, 0, o.z, { count: 5 });
    });
    v.prune(keep);
    // étoiles (pas d'interpolation : immobiles)
    var seen = {};
    S.snap.S.forEach(function (s) {
      seen[s[0]] = 1;
      var m = S.stars[s[0]];
      if (!m && S.starGeo) {
        m = new v.THREE.Mesh(S.starGeo, s[3] > 1 ? S.matGold : S.matStar);
        m.position.set(s[1], 0.7, s[2]); m.userData.born = t; m.userData.sh = v.blob(0.6); m.userData.sh.position.set(s[1], 0.03, s[2]);
        if (s[3] > 1) m.scale.setScalar(1.35);
        v.scene.add(m); S.stars[s[0]] = m;
      }
      if (m) {
        var age = t - m.userData.born, k = Math.min(1, age / 0.3) * (s[3] > 1 ? 1.35 : 1);
        m.scale.set(k, k * 1.25, k);
        m.rotation.y = t * 2.5 + s[0];
        m.position.y = 0.75 + Math.sin(t * 3 + s[0]) * 0.15;
      }
    });
    Object.keys(S.stars).forEach(function (id) { if (!seen[id]) { v.scene.remove(S.stars[id]); v.scene.remove(S.stars[id].userData.sh); delete S.stars[id]; } });
  }
  function isWinner(pid) {
    var best = -1; S.snap.P.forEach(function (e) { if (e[4] > best) best = e[4]; });
    return S.snap.P.some(function (e) { return e[0] === pid && e[4] === best; });
  }
  function unmount() {
    if (!S) return;
    S.h.dispose(); S.ctl.dispose(); S.hud.dispose();
    S = null;
  }

  Core.registerGame({
    id: 'demo3d', n: 'Chasse aux étoiles (démo 3D)', hidden: true,
    desc: 'Ramasse un maximum d’étoiles dans l’arène. Les roses valent 3 !',
    how: 'Joystick : bouger · « Élan » : foncer et bousculer',
    min: 1, max: 8, orient: 'any',
    icon: '<svg viewBox="0 0 64 64"><path d="M32 6 L39 24 L58 25 L43 37 L48 56 L32 45 L16 56 L21 37 L6 25 L25 24 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, snapshot: snapshot, bot: bot,
    mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
