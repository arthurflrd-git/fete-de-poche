/* Grand Parcours — course d'obstacles 3D (id: parcours)
 * Fichiers : parcours-world.js (parcours + physique, pur), parcours-view.js (rendu three.js + commandes),
 * ce fichier (logique hôte, snapshot, robot, enregistrement).
 * Hôte autoritaire : physique à 60 Hz en sous-pas, snapshots 20 Hz. Le client prédit son propre
 * personnage avec la même physique (parcours régénéré depuis la graine) et se recale en douceur.
 * Fin : 30 s après l'arrivée de la moitié des joueurs, ou 150 s de course.
 * Classement : ordre d'arrivée, puis point de contrôle atteint, puis distance.
 */
(function (global) {
  'use strict';
  var LIMIT = 150, AFTER = 30, CD = 3.5;
  function W() { return global.ParcoursWorld; }
  function r2(v) { return Math.round(v * 100) / 100; }

  function hostInit(players, opts) {
    var seed = (opts && opts.seed) || ((Math.random() * 2147483647) | 0) || 1;
    var c = W().build(seed);
    var st = { seed: seed, c: c, T: 0, ph: 'cd', cd: CD, run: 0, left: null, acc: 0, P: {}, pids: [], fin: [], gone: {},
      tiles: [], tileT: [], done: false, reported: false };
    for (var i = 0; i < c.nTiles; i++) { st.tiles.push(0); st.tileT.push(0); }
    players.forEach(function (pl, i) {
      var p = W().newPlayer(c, i);
      p.pid = pl.pid; p.ix = 0; p.iz = 0; p.js = 0; p.ps = 0; p.ack = 0; p.pq = false; p.fin = 0; p.finT = 0;
      st.P[pl.pid] = p; st.pids.push(pl.pid);
    });
    return st;
  }
  function active(st) { return st.pids.filter(function (pid) { return !st.gone[pid]; }); }
  function progress(st, p) { return p.cp * 1000 + Math.max(-999, Math.min(999, p.z - st.c.cps[p.cp].z)); }
  function ranking(st) {
    return active(st).sort(function (a, b) {
      var pa = st.P[a], pb = st.P[b];
      if (pa.fin && pb.fin) return pa.fin - pb.fin;
      if (pa.fin || pb.fin) return pa.fin ? -1 : 1;
      return progress(st, pb) - progress(st, pa);
    });
  }

  function physStep(st) {
    var w = W(), c = st.c, DT = w.DT;
    st.T += DT;
    if (st.ph === 'cd') { st.cd -= DT; if (st.cd <= 0) { st.cd = 0; st.ph = 'run'; } return; }
    if (st.ph !== 'run') return;
    st.run += DT;
    // trappes : tremblent puis tombent, reviennent 3 s plus tard
    for (var t = 0; t < st.tiles.length; t++) {
      if (st.tiles[t] === 0) continue;
      st.tileT[t] -= DT;
      if (st.tileT[t] <= 0) { if (st.tiles[t] === 1) { st.tiles[t] = 2; st.tileT[t] = 3; } else st.tiles[t] = 0; }
    }
    var ids = active(st), list = ids.map(function (pid) { return st.P[pid]; });
    list.forEach(function (p) {
      if (p.pq) { p.pq = false; if (w.dash(p)) p.hitSet = {}; }
      w.step(c, p, p.ix, p.iz, st.T, st.tiles);
      if (p.atFin && !p.fin) { st.fin.push(p.pid); p.fin = st.fin.length; p.finT = st.run; }
      if (p.gr && p.gb >= 0) { var b = c.boxes[p.gb]; if (b.ti !== undefined && st.tiles[b.ti] === 0) { st.tiles[b.ti] = 1; st.tileT[b.ti] = 0.45; } }
    });
    // coups d'épaule + séparation douce
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p.dead > 0) continue;
      for (var j = i + 1; j < list.length; j++) {
        var q = list[j];
        if (q.dead > 0) continue;
        var dx = q.x - p.x, dz = q.z - p.z, dy = q.y - p.y, d = Math.sqrt(dx * dx + dz * dz);
        if (Math.abs(dy) > 0.85) continue;
        [[p, q, 1], [q, p, -1]].forEach(function (pr) {
          var a = pr[0], b = pr[1];
          if (a.dash > 0 && d < 1.3 && !(a.hitSet && a.hitSet[b.pid]) && b.inv <= 0) {
            var nx = (dx * pr[2]) / (d || 1), nz = (dz * pr[2]) / (d || 1);
            if (d < 0.05) { nx = Math.sin(a.yaw); nz = Math.cos(a.yaw); }
            a.hitSet = a.hitSet || {}; a.hitSet[b.pid] = 1;
            w.knock(b, nx * 10, 5, nz * 10); b.inv = 0.25;
            a.vx *= 0.3; a.vz *= 0.3; a.dash = 0;
          }
        });
        if (d < 0.62 && d > 1e-4) { var push = (0.62 - d) / 2; dx /= d; dz /= d; p.x -= dx * push; p.z -= dz * push; q.x += dx * push; q.z += dz * push; }
      }
    }
    // fin de course
    var nFin = 0; list.forEach(function (p) { if (p.fin) nFin++; });
    if (st.left === null && list.length && nFin >= Math.ceil(list.length / 2)) st.left = AFTER;
    if (list.length && nFin === list.length) st.left = Math.min(st.left === null ? 2 : st.left, 2);
    if (st.left !== null) st.left -= DT;
    if (st.run >= LIMIT || (st.left !== null && st.left <= 0) || !list.length) { st.done = true; st.ph = 'end'; }
  }

  function hostTick(st, dt) {
    if (!st.done) {
      st.acc += dt;
      var n = 0;
      while (st.acc >= W().DT - 1e-9 && n++ < 20) { st.acc -= W().DT; physStep(st); if (st.done) break; }
    }
    if (st.done && !st.reported) { st.reported = true; return { ranking: ranking(st) }; }
    return null;
  }

  function hostInput(st, pid, m) {
    var p = st.P[pid];
    if (!p || st.gone[pid] || !m || m.t !== 'i') return;
    var x = +m.x, z = +m.z;
    if (!isFinite(x)) x = 0; if (!isFinite(z)) z = 0;
    var l = Math.sqrt(x * x + z * z); if (l > 1) { x /= l; z /= l; }
    p.ix = x; p.iz = z;
    if (typeof m.s === 'number' && isFinite(m.s)) p.ack = m.s | 0;
    var j = m.j | 0, q = m.p | 0;
    if (j !== p.js) { p.js = j; if (st.ph === 'run') p.jb = 0.15; }
    if (q !== p.ps) { p.ps = q; if (st.ph === 'run') p.pq = true; }
  }
  function hostLeave(st, pid) { st.gone[pid] = true; }

  function snapshot(st, pid) {
    var P = [], ids = active(st), rank = ranking(st);
    ids.forEach(function (id) {
      var p = st.P[id];
      var f = (p.gr ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.dash > 0 ? 4 : 0) | (p.dead > 0 ? 8 : 0) | (p.fin ? 16 : 0);
      P.push([id, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), f, p.cp, p.fin, rank.indexOf(id) + 1]);
    });
    var ti = [];
    for (var t = 0; t < st.tiles.length; t++) if (st.tiles[t]) ti.push(t, st.tiles[t]);
    var s = { ph: st.ph, T: Math.round(st.T * 1000) / 1000, cd: Math.round(st.cd * 10) / 10, run: Math.round(st.run * 10) / 10,
      left: st.left === null ? (st.run > LIMIT - 30 ? Math.max(0, Math.ceil(LIMIT - st.run)) : null) : Math.max(0, Math.ceil(st.left)),
      seed: st.seed, P: P, ti: ti, nf: st.fin.length };
    var me = st.P[pid];
    if (me && !st.gone[pid]) {
      s.me = { a: me.ack, js: me.js, ps: me.ps, x: r2(me.x), y: r2(me.y), z: r2(me.z), vx: r2(me.vx), vy: r2(me.vy), vz: r2(me.vz),
        yaw: r2(me.yaw), g: me.gr ? 1 : 0, gb: me.gb, st: r2(me.stun), iv: r2(me.inv), ds: r2(me.dash), dc: r2(me.dcd), dd: r2(me.dead),
        cp: me.cp, rs: me.rs, hk: me.hk, fin: me.fin, ft: r2(me.finT), rank: rank.indexOf(pid) + 1 };
    }
    return s;
  }

  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (!s || !s.me || s.ph !== 'run') return null;
    var w = W(), c = w.build(s.seed), me = s.me;
    var tiles = [];
    for (var i = 0; i < s.ti.length; i += 2) tiles[s.ti[i]] = s.ti[i + 1];
    var mv = w.botMove(c, { x: me.x, y: me.y, z: me.z, gr: !!me.g, dead: me.dd }, s.T, tiles);
    var sp = LV(lv, 0.82, 0.93, 1);
    var msg = { t: 'i', x: Math.round(mv.x * sp * 100) / 100, z: Math.round(mv.z * sp * 100) / 100, j: me.js, p: me.ps };
    if (mv.jump && Math.random() < LV(lv, 0.6, 0.85, 1)) msg.j = (me.js + 1) | 0;
    if (me.dc <= 0 && !me.st && Math.random() < LV(lv, 0.02, 0.08, 0.15)) {
      for (var k = 0; k < s.P.length; k++) {
        var o = s.P[k];
        if (o[0] === pid) continue;
        var dx = o[1] - me.x, dz = o[3] - me.z;
        if (dx * dx + dz * dz < 1.4 && Math.abs(o[2] - me.y) < 0.8 && dx * Math.sin(me.yaw) + dz * Math.cos(me.yaw) > 0) { msg.p = (me.ps + 1) | 0; break; }
      }
    }
    return msg;
  }

  function V() { return global.ParcoursView; }
  Core.registerGame({
    id: 'parcours', n: 'Grand Parcours',
    desc: 'Course d’obstacles en 3D : sauts, marteaux, trappes, rouleaux… Arrive le premier au sommet ! Tu peux bousculer les autres avec « Pousser ».',
    min: 2, max: 8, orient: 'any',
    icon: '<svg viewBox="0 0 64 64"><path d="M6 52 H22 V40 H36 V28 H50 V16" fill="none" stroke="#1E1A3A" stroke-width="7" stroke-linejoin="round"/><path d="M6 52 H22 V40 H36 V28 H50 V16" fill="none" stroke="#2EE6A8" stroke-width="3.5" stroke-linejoin="round"/><path d="M50 16 V4 L60 8 L50 12" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="14" cy="42" r="6" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true,
    mount: function (el, ctx) { V().mount(el, ctx); },
    render: function (s, ctx) { V().render(s, ctx); },
    unmount: function () { V().unmount(); },
    _test: { ranking: ranking, physStep: physStep }
  });
})(typeof window !== 'undefined' ? window : globalThis);
