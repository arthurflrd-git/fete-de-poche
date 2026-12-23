/* Peinture express (id: peinture) — 2 à 8 joueurs, ~80 s, tout le monde en même temps.
 * Chacun peint le sol de l'arène de sa couleur en marchant dessus. Bombes de peinture à ramasser et lancer,
 * rouleau turbo, « Élan » pour bousculer (la victime lâche une flaque de ta couleur). Plus grande surface gagne.
 * Hôte autoritaire (60 Hz en sous-pas), clients interpolés. Grille 24×24 (masque circulaire) envoyée en RLE
 * avec un numéro de version : le client ne redessine que les cases qui ont changé (maillage instancié).
 */
(function (global) {
  'use strict';
  var N = 24, TS = 0.75, R = N * TS / 2, PR = 0.42, WALL = R - 0.38;
  var GAME_S = 80, CD_S = 3, LDL_S = 15, STEP = 1 / 60;
  var SPD = 5.3, SPD_ROLL = 7.4, BRUSH = 0.62, BRUSH_ROLL = 1.12, BRUSH_DASH = 0.85;
  var DASH_V = 13, DASH_T = 0.28, DASH_CD = 1.5, STUN_HIT = 0.85, STUN_BOMB = 0.6;
  var BOMB_R = 2.15, BOMB_DIST = 5.2, BOMB_FLY = 0.55, BOMB_MAX = 2, ROLL_S = 6;
  var LET = '.abcdefgh';
  function r2(x) { return Math.round(x * 100) / 100; }
  function r1(x) { return Math.round(x * 10) / 10; }

  /* ---------------------------- grille ---------------------------- */
  var MASK = [], NVALID = 0;
  (function () {
    var lim = (N / 2 - 0.3) * (N / 2 - 0.3);
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var cx = i + 0.5 - N / 2, cz = j + 0.5 - N / 2, ok = cx * cx + cz * cz <= lim ? 1 : 0;
      MASK.push(ok); NVALID += ok;
    }
  })();
  function tx(i) { return (i + 0.5 - N / 2) * TS; }
  function encode(g) {
    var out = '', k = 0, L = g.length;
    while (k < L) {
      var v = g[k], n = 1;
      while (k + n < L && g[k + n] === v) n++;
      out += LET[v] + (n > 1 ? n : '');
      k += n;
    }
    return out;
  }
  function decodeInto(s, g) {
    var k = 0, re = /([.a-h])(\d*)/g, m;
    while ((m = re.exec(s)) && k < g.length) {
      var v = LET.indexOf(m[1]), n = m[2] ? +m[2] : 1;
      for (var q = 0; q < n && k < g.length; q++) g[k++] = v;
    }
    return g;
  }
  var botCache = { s: null, g: null };
  function decodeCached(s) {
    if (botCache.s === s) return botCache.g;
    botCache.g = decodeInto(s, new Array(N * N)); botCache.s = s;
    return botCache.g;
  }

  /* ------------------------------ hôte ------------------------------ */
  function hostInit(players) {
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'cd', t: 0, acc: 0, pl: {}, g: [], cnt: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      gv: 1, gvC: 0, rle: '', items: [], iid: 0, bombs: [], bid: 0, spawnT: 1.2, ev: [], evn: 0, done: false, gone: {}, ldl: false };
    for (var k = 0; k < N * N; k++) st.g.push(0);
    var n = st.ids.length;
    st.ids.forEach(function (pid, i) {
      var a = i / n * Math.PI * 2 + 0.4;
      var p = { idx: i + 1, x: Math.sin(a) * R * 0.62, z: Math.cos(a) * R * 0.62, vx: 0, vz: 0, ix: 0, iz: 0, a: a + Math.PI,
        dash: 0, dcd: 0, stun: 0, bombs: 0, roll: 0, wDash: false, wBomb: false };
      st.pl[pid] = p;
      paint(st, p.x, p.z, 1.05, p.idx);
    });
    return st;
  }
  function setTile(st, k, idx) {
    var old = st.g[k];
    if (old === idx || !MASK[k]) return 0;
    if (old) st.cnt[old]--;
    if (idx) st.cnt[idx]++;
    st.g[k] = idx; st.gv++;
    return 1;
  }
  function paint(st, x, z, r, idx) {
    var i0 = Math.max(0, Math.floor((x - r) / TS + N / 2)), i1 = Math.min(N - 1, Math.floor((x + r) / TS + N / 2));
    var j0 = Math.max(0, Math.floor((z - r) / TS + N / 2)), j1 = Math.min(N - 1, Math.floor((z + r) / TS + N / 2));
    var got = 0, rr = (r + 0.12) * (r + 0.12);
    for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
      var dx = tx(i) - x, dz = tx(j) - z;
      if (dx * dx + dz * dz <= rr) got += setTile(st, j * N + i, idx);
    }
    return got;
  }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); if (st.ev.length > 10) st.ev.shift(); }
  function spawnItem(st) {
    for (var tries = 0; tries < 25; tries++) {
      var a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (WALL - 1.0);
      var x = Math.cos(a) * d, z = Math.sin(a) * d, ok = true;
      st.items.forEach(function (o) { if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < 6) ok = false; });
      for (var pid in st.pl) { var p = st.pl[pid]; if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < 4) ok = false; }
      if (ok || tries === 24) {
        st.items.push({ id: ++st.iid, k: Math.random() < 0.3 ? 'r' : 'b', x: r2(x), z: r2(z) });
        return;
      }
    }
  }
  function throwBomb(st, pid, p) {
    var dx = Math.sin(p.a), dz = Math.cos(p.a);
    if (p.ix * p.ix + p.iz * p.iz > 0.04) { var l = Math.sqrt(p.ix * p.ix + p.iz * p.iz); dx = p.ix / l; dz = p.iz / l; }
    // visée assistée : un adversaire dans le cône avant (±35°) entre 2,5 et 7,5 m
    var best = null, bs = -1;
    for (var q in st.pl) {
      if (q === pid) continue;
      var o = st.pl[q], ox = o.x - p.x, oz = o.z - p.z, d = Math.sqrt(ox * ox + oz * oz);
      if (d < 2.5 || d > 7.5) continue;
      var c = (ox * dx + oz * dz) / d;
      if (c > 0.82 && c > bs) { bs = c; best = { x: o.x, z: o.z, d: d }; }
    }
    var x1, z1;
    if (best) { x1 = best.x; z1 = best.z; } else { x1 = p.x + dx * BOMB_DIST; z1 = p.z + dz * BOMB_DIST; }
    var dl = Math.sqrt(x1 * x1 + z1 * z1), lim = WALL - 0.4;
    if (dl > lim) { x1 *= lim / dl; z1 *= lim / dl; }
    st.bombs.push({ id: ++st.bid, pid: pid, idx: p.idx, x0: p.x, z0: p.z, x1: x1, z1: z1, t: 0 });
    p.bombs--;
    event(st, ['throw', r2(p.x), r2(p.z), pid]);
  }
  function physics(st, dt) {
    var ids = Object.keys(st.pl);
    ids.forEach(function (pid) {
      var p = st.pl[pid];
      p.dcd = Math.max(0, p.dcd - dt); p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt); p.roll = Math.max(0, p.roll - dt);
      if (p.wDash) {
        p.wDash = false;
        if (p.dcd <= 0 && p.stun <= 0) {
          var dx = p.ix, dz = p.iz, l = Math.sqrt(dx * dx + dz * dz);
          if (l < 0.2) { dx = Math.sin(p.a); dz = Math.cos(p.a); l = 1; }
          p.vx = dx / l * DASH_V; p.vz = dz / l * DASH_V; p.dash = DASH_T; p.dcd = DASH_CD;
          p.a = Math.atan2(dx, dz);
          event(st, ['dash', r2(p.x), r2(p.z), pid]);
        }
      }
      if (p.wBomb) { p.wBomb = false; if (p.bombs > 0 && p.stun <= 0) throwBomb(st, pid, p); }
      if (p.dash <= 0) {
        var sp = p.roll > 0 ? SPD_ROLL : SPD, tvx = p.stun > 0 ? 0 : p.ix * sp, tvz = p.stun > 0 ? 0 : p.iz * sp;
        var k = 1 - Math.exp(-(p.stun > 0 ? 4 : 11) * dt);
        p.vx += (tvx - p.vx) * k; p.vz += (tvz - p.vz) * k;
      } else { var kd = Math.exp(-1.2 * dt); p.vx *= kd; p.vz *= kd; }
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (p.stun <= 0 && (p.vx * p.vx + p.vz * p.vz) > 0.6) p.a = Math.atan2(p.vx, p.vz);
      var d = Math.sqrt(p.x * p.x + p.z * p.z);
      if (d > WALL) { var nx = p.x / d, nz = p.z / d, vn = p.vx * nx + p.vz * nz; p.x = nx * WALL; p.z = nz * WALL; if (vn > 0) { p.vx -= 1.5 * vn * nx; p.vz -= 1.5 * vn * nz; } }
      if (p.stun <= 0) paint(st, p.x, p.z, p.roll > 0 ? BRUSH_ROLL : p.dash > 0 ? BRUSH_DASH : BRUSH, p.idx);
    });
    // collisions entre joueurs (l'élan pousse fort et éclabousse la victime)
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var a = st.pl[ids[i]], b = st.pl[ids[j]];
      var dx2 = b.x - a.x, dz2 = b.z - a.z, dd = Math.sqrt(dx2 * dx2 + dz2 * dz2);
      if (dd >= PR * 2 || dd < 1e-6) continue;
      var nx2 = dx2 / dd, nz2 = dz2 / dd, ov = PR * 2 - dd;
      a.x -= nx2 * ov / 2; a.z -= nz2 * ov / 2; b.x += nx2 * ov / 2; b.z += nz2 * ov / 2;
      var vr = (b.vx - a.vx) * nx2 + (b.vz - a.vz) * nz2;
      if (vr < 0) {
        var ma = a.dash > 0 ? 4 : 1, mb = b.dash > 0 ? 4 : 1, jm = -1.8 * vr / (1 / ma + 1 / mb);
        a.vx -= jm / ma * nx2; a.vz -= jm / ma * nz2; b.vx += jm / mb * nx2; b.vz += jm / mb * nz2;
        if (a.dash > 0 && b.dash <= 0 && b.stun <= 0) hit(st, ids[i], a, ids[j], b, nx2, nz2);
        else if (b.dash > 0 && a.dash <= 0 && a.stun <= 0) hit(st, ids[j], b, ids[i], a, -nx2, -nz2);
      }
    }
    // ramassage
    ids.forEach(function (pid) {
      var p = st.pl[pid];
      for (var s = st.items.length - 1; s >= 0; s--) {
        var o = st.items[s];
        if ((o.x - p.x) * (o.x - p.x) + (o.z - p.z) * (o.z - p.z) > 0.85 * 0.85) continue;
        if (o.k === 'b') { if (p.bombs >= BOMB_MAX) continue; p.bombs++; }
        else p.roll = ROLL_S;
        st.items.splice(s, 1);
        event(st, ['pick', o.x, o.z, pid, o.k]);
      }
    });
    // bombes en vol
    for (var q = st.bombs.length - 1; q >= 0; q--) {
      var B = st.bombs[q]; B.t += dt;
      if (B.t < BOMB_FLY) continue;
      st.bombs.splice(q, 1);
      var got = paint(st, B.x1, B.z1, BOMB_R, B.idx);
      for (var pid2 in st.pl) {
        if (pid2 === B.pid) continue;
        var o2 = st.pl[pid2], ex = o2.x - B.x1, ez = o2.z - B.z1, ed = Math.sqrt(ex * ex + ez * ez);
        if (ed > BOMB_R) continue;
        o2.stun = Math.max(o2.stun, STUN_BOMB);
        if (ed < 0.05) { ex = 1; ez = 0; ed = 1; }
        o2.vx += ex / ed * 7; o2.vz += ez / ed * 7;
      }
      event(st, ['boom', r2(B.x1), r2(B.z1), B.pid, got]);
    }
  }
  function hit(st, apid, a, vpid, v, nx, nz) {
    v.stun = STUN_HIT;
    v.vx = nx * 10; v.vz = nz * 10;
    a.dash = 0; a.vx *= 0.3; a.vz *= 0.3;
    var got = paint(st, v.x, v.z, 1.3, a.idx);
    event(st, ['hit', r2(v.x), r2(v.z), vpid, apid, got]);
  }
  function score(st, pid) { return st.gone[pid] || !st.pl[pid] ? -1 : st.cnt[st.pl[pid].idx]; }
  function ranking(st) {
    return st.ids.slice().sort(function (a, b) { return score(st, b) - score(st, a); });
  }
  function hostTick(st, dt) {
    st.T += dt; st.t += dt;
    if (st.ph === 'cd') { if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; } return null; }
    if (st.ph === 'end') { if (!st.done) { st.done = true; return { ranking: ranking(st) }; } return null; }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; physics(st, STEP); }
    if (!st.ldl && GAME_S - st.t <= LDL_S) { st.ldl = true; event(st, ['ldl', 0, 0]); }
    st.spawnT -= dt * (st.ldl ? 2 : 1);
    var maxI = st.ldl ? 7 : 4;
    if (st.spawnT <= 0) { st.spawnT = 3.4 + Math.random() * 1.2; if (st.items.length < maxI) spawnItem(st); }
    if (st.t >= GAME_S) { st.ph = 'end'; st.t = 0; st.items = []; st.bombs = []; }
    return null;
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || st.ph !== 'run') return;
    if (m.t === 'mv') { var v = global.Party3D.readMove(m); p.ix = v.x; p.iz = v.z; }
    else if (m.t === 'bt' && m.d === 1) { if (m.id === 'elan') p.wDash = true; else if (m.id === 'bombe') p.wBomb = true; }
  }
  function hostLeave(st, pid) {
    var p = st.pl[pid]; if (!p) return;
    for (var k = 0; k < st.g.length; k++) if (st.g[k] === p.idx) setTile(st, k, 0);
    st.gone[pid] = true; delete st.pl[pid];
  }
  function snapshot(st) {
    if (st.gvC !== st.gv) { st.rle = encode(st.g); st.gvC = st.gv; }
    var P = [];
    Object.keys(st.pl).forEach(function (pid) {
      var p = st.pl[pid];
      P.push([pid, r2(p.x), r2(p.z), r2(p.a), (p.dash > 0 ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.roll > 0 ? 4 : 0), p.bombs, r2(p.dcd / DASH_CD), Math.ceil(p.roll)]);
    });
    return { T: r2(st.T), ph: st.ph, cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0, left: st.ph === 'run' ? r1(GAME_S - st.t) : null, ldl: st.ldl ? 1 : 0,
      o: st.ids, P: P, gv: st.gv, G: st.rle,
      I: st.items.map(function (o) { return [o.id, o.k, o.x, o.z]; }),
      B: st.bombs.map(function (b) { var f = b.t / BOMB_FLY; return [b.id, r2(b.x0 + (b.x1 - b.x0) * f), r2(b.z0 + (b.z1 - b.z0) * f), r2(0.9 + 4.2 * f * (1 - f)), b.pid]; }),
      ev: st.ev };
  }

  /* ------------------------------ robots ------------------------------ */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85EBCA6B); h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  var CANDS = [];
  (function () { for (var j = 1; j < N; j += 2) for (var i = 1; i < N; i += 2) { var x = (i - N / 2) * TS, z = (j - N / 2) * TS; if (x * x + z * z < (WALL - 0.6) * (WALL - 0.6)) CANDS.push([x, z]); } })();
  function areaGain(g, mi, x, z, rad, wEnemy) {
    var i0 = Math.max(0, Math.floor((x - rad) / TS + N / 2)), i1 = Math.min(N - 1, Math.floor((x + rad) / TS + N / 2));
    var j0 = Math.max(0, Math.floor((z - rad) / TS + N / 2)), j1 = Math.min(N - 1, Math.floor((z + rad) / TS + N / 2));
    var s = 0, n = 0, rr = rad * rad;
    for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
      var k = j * N + i; if (!MASK[k]) continue;
      var dx = tx(i) - x, dz = tx(j) - z; if (dx * dx + dz * dz > rr) continue;
      n++; var v = g[k]; if (v !== mi) s += v ? wEnemy : 1;
    }
    return { s: s, n: n };
  }
  function bot(snap, pid, level) {
    if (snap.ph !== 'run') return null;
    var me = null; for (var q = 0; q < snap.P.length; q++) if (snap.P[q][0] === pid) me = snap.P[q];
    if (!me) return null;
    var lv = level === 'facile' ? 0 : level === 'fort' ? 2 : 1;
    var mi = snap.o.indexOf(pid) + 1, x = me[1], z = me[2], a = me[3], stun = me[4] & 2, bombs = me[5], dcd = me[6];
    if (stun) return null;
    var g = decodeCached(snap.G);
    var fx = Math.sin(a), fz = Math.cos(a);
    // bombe : lancer si la zone d'impact devant vaut le coup
    if (bombs > 0) {
      if (lv === 0) { if (Math.random() < 0.02) return { t: 'bt', id: 'bombe', d: 1 }; }
      else {
        var lx = x + fx * BOMB_DIST, lz = z + fz * BOMB_DIST, dl = Math.sqrt(lx * lx + lz * lz);
        if (dl > WALL - 0.4) { lx *= (WALL - 0.4) / dl; lz *= (WALL - 0.4) / dl; }
        var ag = areaGain(g, mi, lx, lz, BOMB_R, 1);
        var thr = lv === 2 ? 0.55 : 0.45;
        if (ag.n > 8 && ag.s / ag.n > thr && Math.random() < (lv === 2 ? 0.5 : 0.08)) return { t: 'bt', id: 'bombe', d: 1 };
        if (bombs >= BOMB_MAX && snap.left < 4 && Math.random() < 0.2) return { t: 'bt', id: 'bombe', d: 1 };
      }
    }
    // élan : bousculer un adversaire proche devant soi
    if (dcd === 0) {
      for (var e = 0; e < snap.P.length; e++) {
        var o = snap.P[e]; if (o[0] === pid || (o[4] & 2)) continue;
        var ox = o[1] - x, oz = o[2] - z, d = Math.sqrt(ox * ox + oz * oz);
        if (d < 2.6 && d > 0.3 && (ox * fx + oz * fz) / d > 0.5 && Math.random() < [0.01, 0.06, 0.3][lv]) return { t: 'bt', id: 'elan', d: 1 };
      }
    }
    var tx2, tz2;
    if (lv === 0) {
      // facile : se promène vers des points au hasard, change d'idée toutes les ~3 s
      var w = Math.floor(snap.T / 3), h1 = hash(pid + ':' + w), h2 = hash(pid + '/' + w);
      var ang = h1 * Math.PI * 2, dist = Math.sqrt(h2) * (WALL - 1);
      tx2 = Math.cos(ang) * dist; tz2 = Math.sin(ang) * dist;
      if (Math.random() > 0.35) return null;
    } else {
      var best = null, bs = -1, wE = lv === 2 ? 1.3 : 1, rad = lv === 2 ? 1.9 : 1.5;
      for (var c = 0; c < CANDS.length; c++) {
        var cx = CANDS[c][0], cz = CANDS[c][1], dx = cx - x, dz = cz - z, dd = Math.sqrt(dx * dx + dz * dz) + 0.01;
        if (dd < 0.9) continue;
        var gain = areaGain(g, mi, cx, cz, rad, wE).s;
        var dir = (dx * fx + dz * fz) / dd;
        var sc = gain * (1 + (lv === 2 ? 0.55 : 0.25) * dir) / (dd + 2.5);
        if (lv === 1) sc *= 0.75 + 0.5 * hash(pid + c + ':' + Math.floor(snap.T / 2));
        if (sc > bs) { bs = sc; best = CANDS[c]; }
      }
      tx2 = best ? best[0] : 0; tz2 = best ? best[1] : 0;
      // bonus à portée
      var range = lv === 2 ? 6 : 3.5, bi = null, bd = 1e9;
      snap.I.forEach(function (it) {
        if (it[1] === 'b' && bombs >= BOMB_MAX) return;
        var d2 = Math.sqrt((it[2] - x) * (it[2] - x) + (it[3] - z) * (it[3] - z));
        if (d2 < range && d2 < bd) { bd = d2; bi = it; }
      });
      if (bi) { tx2 = bi[2]; tz2 = bi[3]; }
      if (Math.random() > (lv === 2 ? 0.9 : 0.55)) return null;
    }
    var vx = tx2 - x, vz = tz2 - z, l = Math.sqrt(vx * vx + vz * vz) || 1, mag = [0.72, 0.9, 1][lv];
    return { t: 'mv', x: r2(vx / l * mag), z: r2(vz / l * mag) };
  }

  /* ------------------------------ client ------------------------------ */
  var INK = '#1E1A3A', TILE_TOP = 0.08;
  var RIM_COLS = ['#FF5D5D', '#FF9F1C', '#FFD23F', '#8BD346', '#2EC4B6', '#3A86FF', '#9B5DE5', '#F15BB5'];
  var S = null;
  function colorOf(pid) { var p = S && S.ctx && S.ctx.player(pid); return (p && p.color) || '#BBBBBB'; }
  function mount(el, ctx) {
    var P3 = global.Party3D;
    S = { ctx: ctx, ip: P3.interp(), ipB: P3.interp({ jump: 9 }), snap: null, lastEv: null, view: null, grid: [], gv: 0, anim: {}, items: {}, bombs: {},
      dirty: true, endShown: false, ldlShown: false, held: {}, rollers: {}, rings: {}, trailT: 0 };
    for (var k = 0; k < N * N; k++) S.grid.push(0);
    S.hud = P3.hud(el, ctx);
    S.hud.el.classList.add('pe-hud');
    S.bar = document.createElement('div');
    S.bar.className = 'pe-bar';
    S.hud.el.appendChild(S.bar);
    S.ctl = P3.controls(el, ctx, { buttons: [{ id: 'elan', label: 'Élan' }, { id: 'bombe', label: 'Bombe' }],
      onButton: function (id, d) { if (!d || !S || !S.view) return; if (id === 'elan') ctx.vibrate(12); } });
    S.h = P3.create(el, ctx, { frame: frame });
    S.h.then(function (v) { if (!v || !S) return; S.view = v; build(v); S.dirty = true; applyGrid(); });
  }

  function build(v) {
    var T = v.THREE, P = v.palette, P3 = global.Party3D, G = v.geo, m4 = v.m4;
    v.ground({ radius: R + 0.95, pattern: 'none', color: P3.mix(P.ground2, INK, 0.3), thickness: 1.4 });
    // dalles « toile » (claires pour que la peinture ressorte), fusionnées en un seul maillage
    var M = v.merger();
    var c1 = P3.mix('#F6F3FA', P.ground, 0.08), c2 = P3.mix('#E2DDEC', P.ground, 0.1), side = P3.mix('#D9D4E6', P.ground2, 0.35);
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      if (!MASK[j * N + i]) continue;
      M.add(G.box, m4(tx(i), TILE_TOP - 0.06, tx(j), TS * 0.94, 0.12, TS * 0.94), (i + j) % 2 ? c1 : c2, side);
    }
    // muret de bord multicolore + coulures de peinture sur le flanc de l'île
    var segs = 44;
    for (var s = 0; s < segs; s++) {
      var a = (s + 0.5) / segs * Math.PI * 2, rr = R + 0.38, col = RIM_COLS[s % 8];
      M.add(G.box, m4(Math.sin(a) * rr, 0.2, Math.cos(a) * rr, 0.36, 0.4, 2 * Math.PI * rr / segs * 0.9, 0, a + Math.PI / 2, 0), P3.shade(col, 0.15), P3.shade(col, -0.15));
      M.add(G.box, m4(Math.sin(a) * rr, 0.42, Math.cos(a) * rr, 0.42, 0.06, 2 * Math.PI * rr / segs * 0.92, 0, a + Math.PI / 2, 0), '#FFFFFF', '#FFFFFF');
      if (s % 2 === 0) {
        var R2 = R + 0.97, len = 0.35 + ((s * 37) % 7) * 0.12, col2 = RIM_COLS[(s * 3) % 8];
        M.add(G.box, m4(Math.sin(a) * R2, -len / 2, Math.cos(a) * R2, 0.22, len, 0.08, 0, a, 0), col2, col2);
        M.add(G.sph, m4(Math.sin(a) * R2, -len, Math.cos(a) * R2, 0.24, 0.3, 0.14, 0, a, 0), col2);
      }
    }
    // pots de peinture géants à l'arrière de l'arène
    [[-1, -1], [1, -1]].forEach(function (d, n) {
      var x = d[0] * (R + 2.1) * 0.7, z = -(R + 2.1) * 0.72, col = n ? '#3A86FF' : '#F15BB5', col2 = n ? '#FFD23F' : '#2EC4B6';
      M.add(G.cyl24, m4(x, -0.6, z, 2.1, 1.6, 2.1), P3.shade(P.ground, -0.15), P3.shade(P.ground2, -0.3));
      M.add(G.cyl24, m4(x, 0.95, z, 1.5, 1.7, 1.5), '#E8ECF4', '#C9CFDC');
      M.add(G.cyl24, m4(x, 0.85, z, 1.53, 0.7, 1.53), col, P3.shade(col, -0.1));
      M.add(G.cyl24, m4(x, 1.82, z, 1.4, 0.06, 1.4), col, col);
      for (var q = 0; q < 6; q++) { var qa = q * 1.05 + n; M.add(G.box, m4(x + Math.sin(qa) * 0.74, 1.55 - q % 3 * 0.12, z + Math.cos(qa) * 0.74, 0.2, 0.5 + q % 3 * 0.25, 0.08, 0, qa, 0), col); }
      M.add(G.tor, m4(x, 1.95, z, 0.9, 0.9, 0.9, 0, 0, 0.25), '#9AA0A6');
      // pinceau planté
      M.add(G.cyl10, m4(x + 0.25, 2.5, z + 0.1, 0.12, 1.6, 0.12, 0.15, 0, -0.25), '#C68A4E');
      M.add(G.box, m4(x + 0.06, 1.75, z + 0.0, 0.42, 0.34, 0.16, 0.15, 0, -0.25), '#C9CFDC');
      M.add(G.box, m4(x - 0.02, 1.5, z - 0.02, 0.44, 0.3, 0.18, 0.15, 0, -0.25), col2);
    });
    v.add(M.mesh());
    v.decorRing(R + 3.4, 18, { skip: function (x, z) { return z < -R && Math.abs(x) < R + 4; } });
    // couche de peinture : un dôme instancié par case (relief + bavures entre voisines)
    var dome = new T.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    var mat = new T.MeshLambertMaterial({ color: 0xffffff });
    var im = new T.InstancedMesh(dome, mat, N * N);
    im.frustumCulled = false;
    var D = new T.Object3D(), white = new T.Color(1, 1, 1);
    for (var k = 0; k < N * N; k++) { D.position.set(0, -5, 0); D.scale.set(0.001, 0.001, 0.001); D.updateMatrix(); im.setMatrixAt(k, D.matrix); im.setColorAt(k, white); }
    v.add(im);
    S.paint = im; S.D = D; S.colTmp = new T.Color();
    // bonus : géométries et matériaux partagés
    S.matOutline = new T.MeshBasicMaterial({ color: new T.Color(INK), side: T.BackSide });
    S.footGeo = new T.RingGeometry(0.46, 0.6, 28); S.footGeo.rotateX(-Math.PI / 2);
    S.footGeo2 = new T.RingGeometry(0.42, 0.65, 28); S.footGeo2.rotateX(-Math.PI / 2);
    S.ringGeo = new T.RingGeometry(0.62, 0.85, 24); S.ringGeo.rotateX(-Math.PI / 2);
    S.camMode = null;
  }

  function tileMatrix(k, s) {
    var i = k % N, j = (k - i) / N, D = S.D;
    var lvl = (i % 2) + 2 * (j % 2), h = 0.13 + lvl * 0.022, rot = ((i * 7 + j * 13) % 10) * 0.63;
    var sx = TS * (1.3 + ((i * 3 + j * 5) % 4) * 0.04);
    D.position.set(tx(i), TILE_TOP - 0.015, tx(j));
    D.rotation.set(0, rot, 0);
    var sy = s > 1 ? 1 + (s - 1) * 2.5 : s;
    D.scale.set(sx * Math.max(0.001, s), h * 2 * Math.max(0.001, sy), sx * Math.max(0.001, s));
    D.updateMatrix();
    return D.matrix;
  }
  function tileColor(k, v) {
    var c = S.colTmp, pid = S.snap && S.snap.o[v - 1];
    c.set(colorOf(pid));
    var i = k % N, j = (k - i) / N, f = (((i * 11 + j * 17) % 5) - 2) * 0.035;
    if (f > 0) c.lerp(new S.view.THREE.Color(1, 1, 1), f); else c.multiplyScalar(1 + f);
    return c;
  }
  function applyGrid() {
    if (!S || !S.view || !S.paint || !S.snap) return;
    var g = S.next; if (!g) return;
    var t = S.view.time, any = false, im = S.paint, full = S.dirty;
    for (var k = 0; k < N * N; k++) {
      var v = g[k];
      if (!full && v === S.grid[k]) continue;
      var was = S.grid[k];
      S.grid[k] = v; any = true;
      if (v) { im.setColorAt(k, tileColor(k, v)); S.anim[k] = { t: t, out: false, fresh: !was }; }
      else if (was || full) S.anim[k] = { t: t, out: true };
    }
    S.dirty = false;
    if (any && im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  function render(snap, ctx) {
    if (!S) return;
    S.ctx = ctx;
    var prev = S.snap; S.snap = snap;
    var ents = {};
    snap.P.forEach(function (e) { ents[e[0]] = { x: e[1], z: e[2], a: e[3], f: e[4], b: e[5] }; });
    S.ip.push(snap.T, ents);
    var be = {}; snap.B.forEach(function (b) { be[b[0]] = { x: b[1], z: b[2], y: b[3], p: b[4] }; });
    S.ipB.push(snap.T, be);
    if (snap.gv !== S.gv) { S.gv = snap.gv; S.next = decodeInto(snap.G, S.next || new Array(N * N)); applyGrid(); }
    S.hud.countdown(snap.ph === 'cd' ? snap.cd : 0);
    S.hud.timer(snap.left, LDL_S);
    // territoire
    var cnt = {}; for (var k = 0; k < N * N; k++) { var v = S.next ? S.next[k] : 0; if (v) cnt[v] = (cnt[v] || 0) + 1; }
    var present = {}; snap.P.forEach(function (e) { present[e[0]] = 1; });
    var rows = snap.o.filter(function (pid) { return present[pid]; }).map(function (pid) {
      var c = cnt[snap.o.indexOf(pid) + 1] || 0; return { pid: pid, n: c, pct: Math.round(c / NVALID * 100) };
    }).sort(function (a, b) { return b.n - a.n; });
    S.rows = rows;
    S.hud.scores(rows.map(function (r) { return { pid: r.pid, v: r.pct + '%', color: colorOf(r.pid) }; }));
    renderBar(rows, ctx, snap);
    var me = null; snap.P.forEach(function (e) { if (e[0] === ctx.me) me = e; });
    S.ctl.enable(snap.ph === 'run' && !ctx.spectating && !!me);
    if (me) {
      S.ctl.cooldown('elan', me[6]);
      S.ctl.cooldown('bombe', me[5] > 0 ? 0 : 1);
      S.ctl.setLabel('bombe', me[5] > 1 ? 'Bombe ×2' : 'Bombe');
    }
    if (snap.ldl && !S.ldlShown && snap.ph === 'run') {
      S.ldlShown = true;
      S.hud.big('Dernière ligne droite !', 1900, 'small');
      ctx.sfx('alert'); ctx.vibrate([30, 40, 30]);
      if (S.view) S.view.shake(0.3);
    }
    if (snap.ph === 'end' && (!prev || prev.ph !== 'end')) {
      S.hud.big('Terminé !', 1300);
      var win = rows[0] && rows[0].pid === ctx.me;
      ctx.sfx(win ? 'fanfare' : 'win');
      setTimeout(function () {
        if (!S || !S.snap || S.snap.ph !== 'end') return;
        S.endShown = true;
        S.hud.end('Peinture express', S.rows.map(function (r) { return { pid: r.pid, v: r.pct + ' %', sub: r.n + ' cases' }; }));
      }, 700);
      if (S.view && rows[0]) { var w0 = S.ip.latest(rows[0].pid); if (w0) S.view.confetti(w0.x, 1.5, w0.z, { count: 70 }); }
    }
    // événements
    var evs = snap.ev || [];
    if (S.lastEv === null) S.lastEv = evs.length ? evs[evs.length - 1][0] : 0;
    evs.forEach(function (e) {
      if (e[0] <= S.lastEv) return;
      S.lastEv = e[0];
      playEvent(e, ctx);
    });
  }
  function renderBar(rows, ctx, snap) {
    var key = rows.map(function (r) { return r.pid + r.n; }).join() + ctx.me + (snap.ldl ? 'L' : '');
    if (S.barKey === key) return; S.barKey = key;
    var html = rows.filter(function (r) { return r.n > 0; }).map(function (r) {
      var w = r.n / NVALID * 100;
      return '<i class="' + (r.pid === ctx.me ? 'me' : '') + '" style="width:' + w.toFixed(2) + '%;background:' + colorOf(r.pid) + '">' + (w >= 8 ? r.pct + '%' : '') + '</i>';
    }).join('');
    S.bar.innerHTML = '<div class="pe-track">' + html + '</div>';
    S.bar.classList.toggle('ldl', !!snap.ldl && snap.ph === 'run');
  }
  function playEvent(e, ctx) {
    var v = S.view, type = e[1], x = e[2], z = e[3], pid = e[4];
    var mine = pid === ctx.me;
    if (type === 'ldl') return;
    if (!v) return;
    var col = colorOf(pid);
    if (type === 'pick') {
      var isB = e[5] === 'b';
      v.burst(x, 0.7, z, { color: isB ? ['#FF4F9A', '#FFFFFF', '#FFD23F'] : ['#FFD23F', '#FFFFFF'], count: 16, speed: 4 });
      v.popText(x, 1.4, z, isB ? 'Bombe !' : 'Rouleau !', isB ? '#FF7EB6' : '#FFD23F');
      if (mine) { if (isB) { ctx.tone(660, 0.07); ctx.tone(990, 0.12); } else ctx.sfx('ding'); ctx.vibrate(20); }
    } else if (type === 'throw') {
      if (mine) { ctx.sfx('whoosh'); ctx.vibrate(15); }
    } else if (type === 'dash') {
      v.dust(x, TILE_TOP, z, { count: 6 });
      if (mine) ctx.sfx('whoosh');
    } else if (type === 'boom') {
      v.burst(x, 0.4, z, { color: [col, col, '#FFFFFF'], count: 46, speed: 8, size: 0.24, life: 0.9 });
      v.burst(x, 0.3, z, { color: [col], count: 20, speed: 3.5, size: 0.32, up: 0.5, life: 1 });
      v.dust(x, TILE_TOP, z, { count: 10, color: col, size: 0.7, speed: 3 });
      if (e[5] > 0) v.popText(x, 1.6, z, '+' + e[5], col, { size: 1.25 });
      var my = S.ip.latest(ctx.me), near = my && Math.hypot(my.x - x, my.z - z) < 5;
      v.shake(mine ? 0.45 : near ? 0.35 : 0.15);
      if (mine || near) { ctx.tone(95, 0.22, 'sawtooth'); ctx.tone(180, 0.1, 'square'); ctx.vibrate(35); }
    } else if (type === 'hit') {
      var acol = colorOf(e[5]);
      v.burst(x, 0.6, z, { color: [acol, acol, '#FFFFFF'], count: 24, speed: 6 });
      v.flash(pid, '#FFFFFF', 0.35);
      v.popText(x, 1.7, z, 'Splash !', acol);
      if (mine) { v.shake(0.55); ctx.sfx('bad'); ctx.vibrate(50); }
      else if (e[5] === ctx.me) { ctx.tone(520, 0.08); ctx.tone(780, 0.1); ctx.vibrate(25); }
    }
  }

  function heldBomb(v, av, n) {
    var h = S.held[av.pid];
    if (!h) {
      var T = v.THREE, g = new T.Group();
      var b = new T.Mesh(v.geo.sph, v.mat('#FF4F9A', { emissive: new T.Color('#3A0018') })); b.scale.setScalar(0.42);
      var o = new T.Mesh(v.geo.sph, S.matOutline); o.scale.setScalar(0.48);
      var knot = new T.Mesh(v.geo.cone6, v.mat('#FFD23F')); knot.scale.set(0.1, 0.12, 0.1); knot.position.y = 0.24;
      g.add(b); g.add(o); g.add(knot); g.position.set(0, -0.42, 0.05);
      av.arms[1].add(g);
      var g2 = g.clone(); g2.position.set(0, -0.42, 0.05); av.arms[0].add(g2);
      h = S.held[av.pid] = { g: g, g2: g2 };
    }
    h.g.visible = n > 0; h.g2.visible = n > 1;
  }
  function roller(v, av, on, t) {
    var r = S.rollers[av.pid];
    if (!r && !on) return;
    if (!r) {
      var T = v.THREE, g = new T.Group(), col = colorOf(av.pid);
      var cyl = new T.Mesh(v.geo.cyl10, v.mat(col)); cyl.scale.set(0.34, 1.1, 0.34); cyl.rotation.z = Math.PI / 2;
      var out = new T.Mesh(v.geo.cyl10, S.matOutline); out.scale.set(0.4, 1.15, 0.4); out.rotation.z = Math.PI / 2;
      var arm = new T.Mesh(v.geo.box, v.mat('#9AA0A6')); arm.scale.set(0.05, 0.05, 0.5); arm.position.set(0, 0.2, -0.25); arm.rotation.x = -0.6;
      var spin = new T.Group(); spin.add(cyl); spin.add(out);
      g.add(spin); g.add(arm); g.position.set(0, 0.17, 0.66);
      av.root.add(g);
      r = S.rollers[av.pid] = { g: g, spin: spin };
    }
    r.g.visible = on;
    if (on) r.spin.rotation.x = t * 12;
  }

  function frame(dt, v, t) {
    if (!S || !S.snap) return;
    // caméra : arène entière en paysage ; en portrait, plus près et qui suit mon perso
    var cm = v.portrait && !S.ctx.spectating ? 'p' : 'l';
    if (S.camMode !== cm) {
      S.camMode = cm;
      if (cm === 'p') v.arenaCam(0, 0, R * 0.72, { follow: function () { return S && S.myPos; }, followAmt: 0.6, tilt: 66, top: 0.12 });
      else v.arenaCam(0, 0, R + 0.7, { follow: function () { return S && S.myPos; }, followAmt: 0.1, top: 0.17 });
    }
    var snap = S.snap, keep = {}, ended = snap.ph === 'end';
    var winner = ended && S.rows && S.rows[0] ? S.rows[0].pid : null;
    S.trailT += dt;
    var trail = S.trailT > 0.07; if (trail) S.trailT = 0;
    S.ip.ids().forEach(function (pid) {
      var o = S.ip.get(pid); if (!o) return;
      keep[pid] = 1;
      var av = v.avatar(pid);
      var wasDash = av.o && av.o.dash;
      v.animAvatar(av, { x: o.x, y: TILE_TOP + 0.04, z: o.z, a: o.a, dash: !!(o.f & 1), stun: !!(o.f & 2), win: pid === winner, groundY: TILE_TOP + 0.12 }, dt);
      if ((o.f & 1) && !wasDash) v.dust(o.x, TILE_TOP, o.z, { count: 5 });
      heldBomb(v, av, o.b | 0);
      var rg = S.rings[pid];
      if (!rg) {
        rg = S.rings[pid] = new v.THREE.Mesh(S.footGeo, new v.THREE.MeshBasicMaterial({ color: new v.THREE.Color(colorOf(pid)), transparent: true, opacity: 0.95, depthWrite: false }));
        var rgo = new v.THREE.Mesh(S.footGeo2, new v.THREE.MeshBasicMaterial({ color: new v.THREE.Color(INK), transparent: true, opacity: 0.8, depthWrite: false }));
        rgo.position.y = -0.005; rg.add(rgo); rg.renderOrder = 2; v.scene.add(rg);
      }
      rg.position.set(o.x, TILE_TOP + 0.15, o.z);
      var pulse = pid === S.ctx.me ? 1 + Math.sin(t * 6) * 0.06 : 1;
      rg.scale.set(pulse, 1, pulse);
      roller(v, av, !!(o.f & 4), t);
      if (pid === S.ctx.me) S.myPos = { x: o.x, z: o.z };
      if (trail && av.sp > 1.5 && snap.ph === 'run') {
        var c = colorOf(pid);
        v.burst(o.x - Math.sin(o.a) * 0.3, TILE_TOP + 0.15, o.z - Math.cos(o.a) * 0.3, { color: [c], count: (o.f & 4) ? 3 : 1, speed: 1.8, size: 0.1, life: 0.45, up: 0.8 });
      }
    });
    v.prune(keep);
    Object.keys(S.rings).forEach(function (pid) { if (!keep[pid]) { v.scene.remove(S.rings[pid]); delete S.rings[pid]; } });
    // animation des cases peintes
    var im = S.paint;
    if (im) {
      var changed = false;
      for (var k in S.anim) {
        var A = S.anim[k], f = (t - A.t) / 0.28, s;
        if (A.out) s = Math.max(0, 1 - f);
        else if (f < 1) { var u = f - 1; s = 1 + 2.2 * u * u * u + 1.2 * u * u; if (A.fresh) s = Math.max(0.05, s); }
        else s = 1;
        im.setMatrixAt(+k, tileMatrix(+k, s)); changed = true;
        if (f >= 1) delete S.anim[k];
      }
      if (changed) im.instanceMatrix.needsUpdate = true;
    }
    // bonus au sol
    var seen = {};
    (ended ? [] : snap.I).forEach(function (it) {
      var id = it[0]; seen[id] = 1;
      var m = S.items[id];
      if (!m) { m = S.items[id] = makeItem(v, it[1]); m.g.position.set(it[2], 0, it[3]); m.born = t; }
      var age = t - m.born, k2 = Math.min(1, age / 0.35); k2 = k2 < 1 ? k2 * (1.3 - 0.3 * k2) : 1;
      m.inner.scale.setScalar(k2);
      m.inner.position.y = 0.85 + Math.sin(t * 3 + id) * 0.13;
      m.inner.rotation.y = t * 2 + id;
      m.ring.scale.setScalar(1 + Math.sin(t * 5 + id) * 0.08);
    });
    Object.keys(S.items).forEach(function (id) { if (!seen[id]) { v.scene.remove(S.items[id].g); delete S.items[id]; } });
    // bombes en vol
    var bseen = {};
    S.ipB.ids().forEach(function (id) {
      var o = S.ipB.get(id); if (!o) return;
      bseen[id] = 1;
      var m = S.bombs[id];
      if (!m) {
        var T = v.THREE, g = new T.Group(), col = colorOf(o.p);
        var b = new T.Mesh(v.geo.sph, v.mat(col)); b.scale.setScalar(0.75);
        var ou = new T.Mesh(v.geo.sph, S.matOutline); ou.scale.setScalar(0.84);
        g.add(b); g.add(ou); v.scene.add(g);
        m = S.bombs[id] = { g: g, sh: v.blob(0.8), col: col };
      }
      m.g.position.set(o.x, o.y, o.z); m.g.rotation.x += dt * 9; m.g.rotation.z += dt * 5;
      m.sh.position.set(o.x, TILE_TOP + 0.13, o.z);
      if (Math.random() < 0.5) v.burst(o.x, o.y, o.z, { color: [m.col], count: 1, speed: 0.6, size: 0.12, life: 0.35 });
    });
    Object.keys(S.bombs).forEach(function (id) { if (!bseen[id]) { v.scene.remove(S.bombs[id].g); v.scene.remove(S.bombs[id].sh); delete S.bombs[id]; } });
  }
  function makeItem(v, k) {
    var T = v.THREE, g = new T.Group(), inner = new T.Group();
    if (k === 'b') {
      var b = new T.Mesh(v.geo.sph, v.mat('#FF4F9A', { emissive: new T.Color('#4A0024') })); b.scale.setScalar(1.0);
      var o = new T.Mesh(v.geo.sph, S.matOutline); o.scale.setScalar(1.12);
      var spot = new T.Mesh(v.geo.sph, v.mat('#FFFFFF')); spot.scale.set(0.26, 0.2, 0.12); spot.position.set(-0.2, 0.22, 0.38);
      var knot = new T.Mesh(v.geo.cone6, v.mat('#FFD23F')); knot.scale.set(0.2, 0.26, 0.2); knot.position.y = 0.56;
      inner.add(b); inner.add(o); inner.add(spot); inner.add(knot);
    } else {
      var col = '#FFD23F';
      var cyl = new T.Mesh(v.geo.cyl10, v.mat(col, { emissive: new T.Color('#3A2A00') })); cyl.scale.set(0.55, 1.2, 0.55); cyl.rotation.z = Math.PI / 2;
      var out = new T.Mesh(v.geo.cyl10, S.matOutline); out.scale.set(0.63, 1.27, 0.63); out.rotation.z = Math.PI / 2;
      var h1 = new T.Mesh(v.geo.box, v.mat('#9AA0A6')); h1.scale.set(0.08, 0.6, 0.08); h1.position.set(0.62, 0.3, 0);
      var h2 = new T.Mesh(v.geo.box, v.mat('#9AA0A6')); h2.scale.set(0.64, 0.08, 0.08); h2.position.set(0.3, 0.6, 0);
      var hd = new T.Mesh(v.geo.cyl10, v.mat('#E63946')); hd.scale.set(0.16, 0.55, 0.16); hd.position.set(0, 0.85, 0);
      inner.add(cyl); inner.add(out); inner.add(h1); inner.add(h2); inner.add(hd);
    }
    var ring = new T.Mesh(S.ringGeo, new T.MeshBasicMaterial({ color: new T.Color(k === 'b' ? '#FF4F9A' : '#FFD23F'), transparent: true, opacity: 0.85, depthWrite: false }));
    ring.position.y = TILE_TOP + 0.14;
    g.add(inner); g.add(ring);
    var sh = v.blob(0.9); v.scene.remove(sh); sh.position.y = TILE_TOP + 0.12; g.add(sh);
    v.scene.add(g);
    return { g: g, inner: inner, ring: ring };
  }
  function unmount() {
    if (!S) return;
    S.h.dispose(); S.ctl.dispose(); S.hud.dispose();
    S = null;
  }

  Core.registerGame({
    id: 'peinture', n: 'Peinture express',
    desc: 'Peins le sol de ta couleur en marchant dessus ! Bombes de peinture, rouleau turbo et bousculades : la plus grande surface gagne.',
    how: 'Joystick : bouger et peindre · « Élan » : foncer et éclabousser · « Bombe » : lancer une bombe ramassée',
    min: 2, max: 8, orient: 'any', botLevels: true,
    icon: '<svg viewBox="0 0 64 64"><path d="M8 44c6-6 14-2 20-6s10-10 18-8 10 10 8 16-10 10-18 9-14 2-20-1-12-5-8-10z" fill="#F15BB5" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="52" cy="22" r="4" fill="#F15BB5" stroke="#1E1A3A" stroke-width="3"/><rect x="12" y="8" width="34" height="13" rx="5" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3"/><path d="M46 14h6v12H30v8" fill="none" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><rect x="26" y="34" width="8" height="16" rx="3" fill="#3A86FF" stroke="#1E1A3A" stroke-width="3"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, snapshot: snapshot, bot: bot,
    mount: mount, render: render, unmount: unmount,
    _test: { encode: encode, decodeInto: decodeInto, NVALID: NVALID }
  });
})(typeof window !== 'undefined' ? window : globalThis);
