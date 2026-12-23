/* Plateformes qui fondent (id: fonte) — 3 étages d'hexagones flottant dans le ciel.
 * Une dalle sur laquelle on marche tremble, rougit puis s'effondre ~0,6 s plus tard.
 * Tomber dans un trou → on atterrit à l'étage du dessous ; tomber du dernier étage → éliminé (plouf !).
 * 3 manches courtes (≤ 38 s chacune) ; points de manche = joueurs qu'on a battus (+1 au vainqueur).
 * Joystick : courir · « Saut » : sauter par-dessus un trou · « Élan » : foncer et bousculer.
 * Hôte autoritaire (60 Hz en sous-pas, positions 2D par étage + chute verticale), clients interpolés.
 */
(function (global) {
  'use strict';
  var S3 = Math.sqrt(3);
  var NF = 3, GAP = 4.5, FY = [GAP * 2, GAP, 0];          // hauteur du dessus de chaque étage (0 = en haut)
  var STEP = 1 / 60, G = 27, JUMP_V = 8.2, SPD = 5.3, PR = 0.38;
  var DROP = 0.6;                                        // délai entre le premier pas et l'effondrement
  var DASH_V = 11.5, DASH_T = 0.2, DASH_CD = 2.2;
  var CD_S = 3, RUN_S = 38, CRUMBLE_AT = 7, SUDDEN_AT = 27, INTER_S = 3.6, MANCHES = 3;
  var OUT_Y = FY[NF - 1] - 2.6, SEA_Y = -12;
  function r2(x) { return Math.round(x * 100) / 100; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* ------------------------- grille hexagonale (pure) ------------------------- */
  // hexagones « pointe en haut » de rayon 1 : centre (√3·(q + r/2), 1,5·r)
  var GRIDS = {};
  function grid(R) {
    if (GRIDS[R]) return GRIDS[R];
    var W = 2 * R + 1, g = { R: R, W: W, n: 0, cx: [], cz: [], q: [], r: [], ring: [], idx: [] };
    for (var k = 0; k < W * W; k++) g.idx.push(-1);
    for (var q = -R; q <= R; q++) {
      for (var r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
        g.idx[(q + R) * W + (r + R)] = g.n++;
        g.q.push(q); g.r.push(r); g.cx.push(S3 * (q + r / 2)); g.cz.push(1.5 * r);
        g.ring.push(Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)));
      }
    }
    g.rad = R * S3 + 1;     // rayon du disque qui contient l'étage
    GRIDS[R] = g;
    return g;
  }
  function tileAt(g, x, z) {
    var qf = (S3 / 3 * x - z / 3), rf = 2 / 3 * z, sf = -qf - rf;
    var q = Math.round(qf), r = Math.round(rf), s = Math.round(sf);
    var dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
    if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
    var R = g.R;
    if (Math.abs(q) > R || Math.abs(r) > R || Math.abs(q + r) > R) return -1;
    return g.idx[(q + R) * g.W + (r + R)];
  }

  /* ---------------------------------- hôte ---------------------------------- */
  function rnd(st) {
    st.rs = (st.rs + 0x6D2B79F5) >>> 0; var t = st.rs;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function hostInit(players, opts) {
    var n = players.length, R = n <= 2 ? 5 : n <= 5 ? 6 : 7;
    var st = { ids: players.map(function (p) { return p.pid; }), n: n, R: R, rs: (opts && opts.seed) || ((Math.random() * 4294967296) >>> 0),
      T: 0, ph: 'cd', t: 0, m: 1, acc: 0, pl: {}, tt: [], cr: [0, 0, 0], ev: [], evn: 0, out: [], pts: {}, surv: {}, gain: null,
      gone: {}, done: false, strs: null, dirty: true, snapT: -1, snapC: null };
    st.ids.forEach(function (pid) { st.pts[pid] = 0; st.surv[pid] = 0; });
    resetManche(st);
    return st;
  }
  function resetManche(st) {
    var g = grid(st.R);
    st.tt = [];
    for (var f = 0; f < NF; f++) { var a = []; for (var i = 0; i < g.n; i++) a.push(-1); st.tt.push(a); }
    st.cr = [0, 0, 0]; st.out = []; st.dirty = true;
    var alive = st.ids.filter(function (pid) { return !st.gone[pid]; }), n = alive.length, off = rnd(st) * Math.PI * 2;
    var rr = Math.min(g.rad - 2.2, 1.6 + n * 0.45);
    alive.forEach(function (pid, i) {
      var a = off + i / Math.max(1, n) * Math.PI * 2, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      st.pl[pid] = { x: x, z: z, y: FY[0], vx: 0, vz: 0, vy: 0, gr: true, f: 0, ix: 0, iz: 0, a: Party3Dyaw(-x, -z), st: 0,
        jb: 0, cy: 0, dash: 0, dcd: 0, stun: 0, et: 0, spl: false };
    });
  }
  function Party3Dyaw(vx, vz) { return Math.atan2(vx, vz); }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); if (st.ev.length > 10) st.ev.shift(); }
  function solid(st, f, i) { return i >= 0 && st.tt[f][i] < DROP; }
  function touch(st, f, i) { if (i >= 0 && st.tt[f][i] < 0) { st.tt[f][i] = 0; st.dirty = true; } }
  function eliminate(st, pid, p) {
    p.st = 1; p.et = st.t; st.out.push(pid);
    event(st, ['out', pid]);
  }
  function physics(st, dt, frozen) {
    var g = grid(st.R), ids = Object.keys(st.pl);
    // dalles qui fondent
    for (var f = 0; f < NF && !frozen; f++) {
      var a = st.tt[f];
      for (var i = 0; i < a.length; i++) {
        var v = a[i];
        if (v < 0 || v >= DROP) continue;
        var c0 = tchar(v); v += dt; a[i] = v >= DROP ? 99 : v;
        if (tchar(a[i]) !== c0) st.dirty = true;
      }
    }
    ids.forEach(function (pid) {
      var p = st.pl[pid];
      if (st.gone[pid]) return;
      p.dcd = Math.max(0, p.dcd - dt); p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt);
      p.jb = Math.max(0, p.jb - dt); p.cy = Math.max(0, p.cy - dt);
      if (p.st === 1) {
        if (p.spl) return;
        p.vy -= G * dt; p.y += p.vy * dt; p.x += p.vx * dt * 0.6; p.z += p.vz * dt * 0.6;
        if (p.y < SEA_Y) { p.spl = true; p.y = SEA_Y; event(st, ['spl', pid, r2(p.x), r2(p.z)]); }
        return;
      }
      if (frozen) return;
      if (p.dash <= 0) {
        var tx = p.stun > 0 ? 0 : p.ix * SPD, tz = p.stun > 0 ? 0 : p.iz * SPD;
        var k = Math.min(1, (p.stun > 0 ? 3 : p.gr ? 16 : 6) * dt);
        p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
      }
      if (p.jb > 0 && (p.gr || p.cy > 0) && p.stun <= 0) {
        p.vy = JUMP_V; p.gr = false; p.cy = 0; p.jb = 0;
        event(st, ['jmp', pid]);
      }
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (p.vx * p.vx + p.vz * p.vz > 0.6 && p.stun <= 0) p.a = Math.atan2(p.vx, p.vz);
      if (p.gr) {
        var ti = tileAt(g, p.x, p.z);
        if (solid(st, p.f, ti)) touch(st, p.f, ti);
        else { p.gr = false; p.vy = 0; p.cy = 0.12; }
      }
      if (!p.gr) {
        var py = p.y;
        p.vy = Math.max(-30, p.vy - G * dt); p.y += p.vy * dt;
        if (p.vy <= 0) {
          var t2 = tileAt(g, p.x, p.z);
          for (var fl = 0; fl < NF; fl++) {
            if (FY[fl] <= py + 1e-6 && FY[fl] >= p.y && solid(st, fl, t2)) {
              var hard = -p.vy;
              p.y = FY[fl]; p.vy = 0; p.gr = true;
              var down = fl > p.f;
              p.f = fl; touch(st, fl, t2);
              if (down) event(st, ['drop', pid, r2(p.x), fl, r2(p.z)]);
              else if (hard > 4) event(st, ['land', pid, r2(p.x), fl, r2(p.z)]);
              break;
            }
          }
        }
        if (!p.gr) {
          for (var f2 = 0; f2 < NF; f2++) if (p.y >= FY[f2] - 0.01) { p.f = Math.max(p.f, f2); break; }
          if (p.y < OUT_Y) eliminate(st, pid, p);
        }
      }
    });
    // bousculades (même hauteur seulement)
    if (frozen) return;
    for (var i1 = 0; i1 < ids.length; i1++) for (var j1 = i1 + 1; j1 < ids.length; j1++) {
      var A = st.pl[ids[i1]], B = st.pl[ids[j1]];
      if (A.st || B.st || st.gone[ids[i1]] || st.gone[ids[j1]] || Math.abs(A.y - B.y) > 0.9) continue;
      var dx = B.x - A.x, dz = B.z - A.z, dd = Math.sqrt(dx * dx + dz * dz);
      if (dd >= PR * 2 || dd < 1e-6) continue;
      var nx = dx / dd, nz = dz / dd, ov = PR * 2 - dd;
      A.x -= nx * ov / 2; A.z -= nz * ov / 2; B.x += nx * ov / 2; B.z += nz * ov / 2;
      var aD = A.dash > 0, bD = B.dash > 0;
      if (aD && !bD) { bump(st, A, B, nx, nz, ids[j1]); }
      else if (bD && !aD) { bump(st, B, A, -nx, -nz, ids[i1]); }
      else {
        var vr = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
        if (vr < 0) { var jm = -vr * 0.9; A.vx -= jm * nx; A.vz -= jm * nz; B.vx += jm * nx; B.vz += jm * nz; }
      }
    }
  }
  function bump(st, A, B, nx, nz, bid) {
    B.vx = nx * 8.5 + A.vx * 0.2; B.vz = nz * 8.5 + A.vz * 0.2; B.stun = 0.42;
    if (B.gr) { B.vy = 3.2; B.gr = false; }
    A.dash = 0; A.vx *= 0.25; A.vz *= 0.25;
    event(st, ['hit', bid, r2(B.x), r2(B.y), r2(B.z)]);
  }
  function tchar(v) { return v < 0 ? '0' : v >= DROP ? '.' : v < DROP * 0.34 ? '1' : v < DROP * 0.67 ? '2' : '3'; }
  function crumble(st, dt) {
    var mt = st.t;
    if (mt < CRUMBLE_AT) return;
    var rate = mt >= SUDDEN_AT ? 3.2 + (mt - SUDDEN_AT) * 0.5 : 0.3 + (mt - CRUMBLE_AT) * 0.075;
    for (var f = 0; f < NF; f++) {
      st.cr[f] += rate * dt;
      while (st.cr[f] >= 1) {
        st.cr[f] -= 1;
        var a = st.tt[f], cand = [];
        for (var i = 0; i < a.length; i++) if (a[i] < 0) cand.push(i);
        if (cand.length) touch(st, f, cand[Math.floor(rnd(st) * cand.length)]);
      }
    }
  }
  function aliveIds(st) { return Object.keys(st.pl).filter(function (pid) { return !st.gone[pid] && st.pl[pid].st === 0; }); }
  // classement d'une manche : debout (plus haut d'abord), puis éliminés du dernier au premier
  function mancheOrder(st) {
    var key = {};
    Object.keys(st.pl).forEach(function (pid) {
      if (st.gone[pid]) return;
      var p = st.pl[pid];
      key[pid] = p.st === 0 ? 1000 + p.y : p.et;
    });
    return key;
  }
  function endManche(st) {
    var key = mancheOrder(st), ids = Object.keys(key), gain = {};
    var alive = aliveIds(st), topK = -1, nTop = 0;
    ids.forEach(function (a) { if (key[a] > topK) { topK = key[a]; nTop = 1; } else if (key[a] === topK) nTop++; });
    ids.forEach(function (a) {
      var beat = 0; ids.forEach(function (b) { if (key[b] < key[a] - 1e-6) beat++; });
      gain[a] = beat + (key[a] === topK && nTop === 1 && alive.indexOf(a) >= 0 ? 1 : 0);
      st.pts[a] += gain[a];
      st.surv[a] += st.pl[a].st === 0 ? st.t + 5 + st.pl[a].y : st.pl[a].et;
    });
    st.gain = ids.sort(function (a, b) { return key[b] - key[a]; }).map(function (pid) { return [pid, gain[pid]]; });
    event(st, ['mend', st.m]);
  }
  function ranking(st) {
    return st.ids.slice().sort(function (a, b) {
      var ga = st.gone[a] ? 1 : 0, gb = st.gone[b] ? 1 : 0;
      if (ga !== gb) return ga - gb;
      if (st.pts[b] !== st.pts[a]) return st.pts[b] - st.pts[a];
      return st.surv[b] - st.surv[a];
    });
  }
  function hostTick(st, dt) {
    st.T += dt; st.t += dt;
    if (st.ph === 'end') { if (!st.done) { st.done = true; return { ranking: ranking(st) }; } return null; }
    if (st.ph === 'cd') { if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; st.acc = 0; } return null; }
    if (st.ph === 'inter') {
      if (st.t >= INTER_S) {
        st.m++; st.t = 0; st.ph = 'cd'; st.gain = null;
        resetManche(st);
        event(st, ['mgo', st.m]);
      }
      // les éliminés finissent leur chute
      st.acc += dt; while (st.acc >= STEP) { st.acc -= STEP; physics(st, STEP, true); }
      return null;
    }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; crumble(st, STEP); physics(st, STEP); }
    var alive = aliveIds(st), live = st.ids.filter(function (pid) { return !st.gone[pid]; }).length;
    if ((live >= 2 && alive.length <= 1) || (live < 2 && alive.length === 0) || st.t >= RUN_S) {
      endManche(st);
      if (st.m >= MANCHES || live < 2) { st.ph = 'end'; st.t = 0; st.done = true; return { ranking: ranking(st) }; }
      st.ph = 'inter'; st.t = 0;
    }
    return null;
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || st.gone[pid]) return;
    if (m.t === 'mv') { var v = global.Party3D.readMove(m); p.ix = v.x; p.iz = v.z; return; }
    if (m.t !== 'bt' || m.d !== 1 || st.ph !== 'run' || p.st !== 0) return;
    if (m.id === 'saut') p.jb = 0.14;
    else if (m.id === 'elan' && p.dcd <= 0 && p.stun <= 0) {
      var dx = p.ix, dz = p.iz, l = Math.sqrt(dx * dx + dz * dz);
      if (l < 0.25) { dx = Math.sin(p.a); dz = Math.cos(p.a); l = 1; }
      p.vx = dx / l * DASH_V; p.vz = dz / l * DASH_V; p.dash = DASH_T; p.dcd = DASH_CD; p.a = Math.atan2(dx, dz);
      event(st, ['dash', pid]);
    }
  }
  function hostLeave(st, pid) {
    st.gone[pid] = true;
    var p = st.pl[pid]; if (p && p.st === 0) { p.st = 1; p.et = st.t; p.spl = true; }
  }
  function floorStrings(st) {
    if (!st.dirty && st.strs) return st.strs;
    st.strs = st.tt.map(function (a) { var s = ''; for (var i = 0; i < a.length; i++) s += tchar(a[i]); return s; });
    st.dirty = false;
    return st.strs;
  }
  function snapshot(st) {
    if (st.snapT === st.T && st.snapC) return st.snapC;   // même instantané pour tout le monde
    var P = [];
    Object.keys(st.pl).forEach(function (pid) {
      if (st.gone[pid]) return;
      var p = st.pl[pid];
      var fl = (p.gr ? 0 : 1) | (p.dash > 0 ? 2 : 0) | (p.stun > 0 ? 4 : 0) | (p.st ? 8 : 0) | (p.spl ? 16 : 0);
      P.push([pid, r2(p.x), r2(p.z), r2(p.y), r2(p.a), fl, p.dcd > 0 ? r2(p.dcd / DASH_CD) : 0, st.pts[pid], p.f]);
    });
    var s = { T: r2(st.T), ph: st.ph, m: st.m, MM: MANCHES, R: st.R, cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0,
      left: st.ph === 'run' ? Math.ceil(RUN_S - st.t) : null, sd: st.ph === 'run' && st.t >= SUDDEN_AT ? 1 : 0,
      F: floorStrings(st), P: P, ev: st.ev, gain: st.gain };
    if (st.ph === 'end') s.rk = ranking(st).filter(function (pid) { return !st.gone[pid]; });
    st.snapT = st.T; st.snapC = s;
    return s;
  }

  /* ---------------------------------- robots ---------------------------------- */
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(snap, pid, lv) {
    if (snap.ph !== 'run') return null;
    var me = null; snap.P.forEach(function (e) { if (e[0] === pid) me = e; });
    if (!me || (me[5] & 8)) return null;
    var g = grid(snap.R), F = snap.F, x = me[1], z = me[2], y = me[3], air = me[5] & 1, f = me[8];
    // « réfléchit lentement » : le facile garde souvent sa commande précédente
    if (Math.random() < LV(lv, 0.45, 0.2, 0)) return null;
    function ch(fl, px, pz) { var i = tileAt(g, px, pz); return i < 0 ? '.' : F[fl].charAt(i); }
    function ok(c) { return c === '0' || c === '1' || c === '2'; }
    if (air) {
      // en l'air : viser la dalle intacte la plus proche de l'étage où l'on va retomber
      var fl = NF - 1; for (var k = 0; k < NF; k++) if (FY[k] <= y + 0.01) { fl = k; break; }
      var best = -1, bd = 1e9;
      for (var i = 0; i < g.n; i++) {
        if (F[fl].charAt(i) !== '0') continue;
        var d = Math.hypot(g.cx[i] - x, g.cz[i] - z); if (d < bd) { bd = d; best = i; }
      }
      if (best < 0 || bd < 0.5) return null;
      var ddx = g.cx[best] - x, ddz = g.cz[best] - z, ll = Math.hypot(ddx, ddz);
      return { t: 'mv', x: r2(ddx / ll), z: r2(ddz / ll) };
    }
    var nd = LV(lv, 8, 12, 16), L = LV(lv, 1.6, 2.7, 3.4), noise = LV(lv, 2.6, 1.2, 0.15);
    var bottom = f === NF - 1, holeCost = bottom ? LV(lv, 3, 7, 9) : LV(lv, 1.2, 2.2, 2.6);
    var bestD = null, bs = -1e9, bestJump = false;
    for (var di = 0; di < nd; di++) {
      var ang = di / nd * Math.PI * 2 + (pid.length % 3) * 0.2, dx = Math.sin(ang), dz = Math.cos(ang);
      var sc = 0, jump = false, ex = x, ez = z, gapRun = 0, blocked = false;
      for (var s = 0.45; s <= L + 1e-6; s += 0.45) {
        var px = x + dx * s, pz = z + dz * s, c = ch(f, px, pz), w = 1 - s / (L + 1) * 0.5;
        if (ok(c)) {
          if (gapRun > 0) { if (gapRun * 0.45 > 2.2) { blocked = true; break; } jump = jump || s - gapRun * 0.45 < 1.2; gapRun = 0; sc -= 0.4; }
          sc += (c === '0' ? 1 : c === '1' ? 0.15 : -0.35) * w;
          ex = px; ez = pz;
        } else if (c === '3') { sc -= 0.8 * w; ex = px; ez = pz; }
        else { gapRun++; }
      }
      if (gapRun > 0 || blocked) sc -= holeCost * (ex === x && ez === z ? 1.3 : 0.8);
      // densité de dalles intactes autour du point d'arrivée (route de secours)
      var dens = 0;
      for (var q = 0; q < 6; q++) { var aa = q * 1.047; if (ch(f, ex + Math.sin(aa) * 1.6, ez + Math.cos(aa) * 1.6) === '0') dens++; }
      sc += dens * LV(lv, 0.1, 0.35, 0.45);
      // en haut : rester au centre ; garder son cap (évite d'hésiter) ; éviter la foule
      sc -= Math.hypot(ex, ez) * 0.07;
      sc += Math.cos(ang - me[4]) * LV(lv, 0.2, 0.5, 0.6);
      snap.P.forEach(function (o) {
        if (o[0] === pid || (o[5] & 8) || Math.abs(o[3] - y) > 1) return;
        if (Math.hypot(o[1] - ex, o[2] - ez) < 1.3) sc -= 0.7;
      });
      sc += Math.random() * noise;
      if (sc > bs) { bs = sc; bestD = [dx, dz]; bestJump = jump; }
    }
    if (!bestD) return null;
    // saut : trou juste devant et du sol plus loin
    var aheadC = ch(f, x + bestD[0] * 0.7, z + bestD[1] * 0.7);
    if (!ok(aheadC) && aheadC !== '3' && Math.random() < LV(lv, 0.35, 0.75, 0.95)) {
      for (var s2 = 1.2; s2 <= 3; s2 += 0.3) if (ok(ch(f, x + bestD[0] * s2, z + bestD[1] * s2))) return { t: 'bt', id: 'saut', d: 1 };
    }
    // fort / normal : bousculer un voisin proche qui est devant
    if (lv !== 'facile' && me[6] === 0) {
      var tgt = null;
      snap.P.forEach(function (o) {
        if (o[0] === pid || (o[5] & 9) || Math.abs(o[3] - y) > 0.5) return;
        var ox = o[1] - x, oz = o[2] - z, d = Math.hypot(ox, oz);
        if (d < 1.6 && d > 0.3 && (ox * Math.sin(me[4]) + oz * Math.cos(me[4])) / d > 0.75) tgt = o;
      });
      if (tgt && Math.random() < LV(lv, 0, 0.03, 0.3)) return { t: 'bt', id: 'elan', d: 1 };
    }
    return { t: 'mv', x: r2(bestD[0]), z: r2(bestD[1]) };
  }

  /* ---------------------------------- client ---------------------------------- */
  var S = null;
  var HOT = ['#FFF1A8', '#FFB347', '#FF4B4B'];
  function mount(el, ctx) {
    var P3 = global.Party3D;
    el.classList.add('fo-root');
    S = { el: el, ctx: ctx, ip: P3.interp({ delay: 0.1, jump: 3 }), snap: null, prev: null, lastEv: null, view: null, floors: null, R: 0, m: 0,
      camY: FY[0], flags: {}, rings: [], sndT: 0, endShown: false };
    S.hud = P3.hud(el, ctx);
    var extra = document.createElement('div');
    extra.className = 'fo-hud';
    extra.innerHTML = '<div class="fo-manche"></div><div class="fo-gauge"></div><div class="fo-spec hide">Éliminé ! Tu regardes les autres…</div>';
    el.appendChild(extra); S.extra = extra;
    S.ctl = P3.controls(el, ctx, { buttons: [{ id: 'saut', label: 'Saut' }, { id: 'elan', label: 'Élan' }],
      onButton: function (id, d) {
        if (!d || !S || !S.snap || S.snap.ph !== 'run') return;
        if (id === 'saut') { ctx.vibrate(12); }
        else { ctx.sfx('whoosh'); ctx.vibrate(18); }
      } });
    S.h = P3.create(el, ctx, { frame: frame, fog: [40, 140] });
    S.h.then(function (v) { if (!v || !S) return; S.view = v; build(v); if (S.snap) setupFloors(S.snap.R); });
  }

  function hexGeo(T) {
    // dalle : prisme hexagonal + incrustation + roche en dessous ; couleurs par sommet (× couleur d'instance)
    var parts = [];
    function add(geo, mtx, top, side, bottom) {
      var g2 = geo.toNonIndexed(); g2.applyMatrix4(mtx);
      var pa = g2.attributes.position.array, col = [], A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
      for (var i = 0; i < pa.length; i += 9) {
        A.set(pa[i], pa[i + 1], pa[i + 2]); B.set(pa[i + 3], pa[i + 4], pa[i + 5]); C.set(pa[i + 6], pa[i + 7], pa[i + 8]);
        var ny = B.sub(A).cross(C.sub(A)).normalize().y, k = ny > 0.5 ? top : ny < -0.5 ? bottom : side;
        for (var j = 0; j < 3; j++) col.push(k, k, k);
      }
      parts.push([pa, col]);
    }
    var M = new T.Matrix4();
    add(new T.CylinderGeometry(0.94, 0.9, 0.42, 6), M.makeTranslation(0, -0.21, 0), 0.9, 0.62, 0.4);
    add(new T.CylinderGeometry(0.64, 0.7, 0.06, 6), M.makeTranslation(0, 0.02, 0), 1.06, 0.8, 0.8);
    var R = new T.Matrix4().makeRotationX(Math.PI), Tm = new T.Matrix4().makeTranslation(0, -0.42 - 0.38, 0), Sm = new T.Matrix4().makeScale(0.82, 0.76, 0.82);
    add(new T.ConeGeometry(1, 1, 6), Tm.multiply(R).multiply(Sm), 0.34, 0.34, 0.3);
    var pos = [], col = [];
    parts.forEach(function (p) { for (var i = 0; i < p[0].length; i++) pos.push(p[0][i]); col = col.concat(p[1]); });
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }
  function floorColors(P) {
    var mix = global.Party3D.mix;
    return [P.accent, P.accent2, mix(P.ground, P.ground2, 0.25)];
  }
  function build(v) {
    var T = v.THREE, P = v.palette, P3 = global.Party3D;
    v.groundY = -60; // particules : pas de rebond sur un sol imaginaire
    S.world = new T.Group(); v.scene.add(S.world);
    S.tileGeo = hexGeo(T);
    // fissures (texture partagée)
    var crackTex = v.canvasTex(128, 128, function (g) {
      g.strokeStyle = 'rgba(30,26,58,0.85)'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(64, 64); g.lineTo(40, 40); g.lineTo(30, 14); g.moveTo(64, 64); g.lineTo(98, 52); g.lineTo(118, 60);
      g.moveTo(64, 64); g.lineTo(70, 96); g.lineTo(56, 120); g.moveTo(40, 40); g.lineTo(14, 52); g.moveTo(98, 52); g.lineTo(104, 24);
      g.moveTo(70, 96); g.lineTo(96, 106); g.stroke();
    });
    var cg = new T.CircleGeometry(0.8, 6); cg.rotateX(-Math.PI / 2); cg.rotateY(Math.PI / 6); cg.translate(0, 0.06, 0);
    S.crackGeo = cg;
    S.crackMat = new T.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    // mer / nuages sous la tour
    var isSpace = v.theme.id === 'espace';
    var sea = new T.Mesh(new T.PlaneGeometry(700, 700), new T.MeshLambertMaterial({ color: new T.Color(isSpace ? P3.mix(P.sky2, P.sky, 0.4) : P.hazard) }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = SEA_Y; S.world.add(sea);
    var M = v.merger(), rng = P3.rng(77), cloud = isSpace ? P3.mix(P.accent2, '#FFFFFF', 0.4) : v.theme.id === 'halloween' ? '#5B4A78' : '#FFFFFF';
    for (var c = 0; c < 26; c++) {
      var a = rng() * Math.PI * 2, d = 5 + rng() * 26, cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = SEA_Y + 1.2 + rng() * 2.5, s = 1.4 + rng() * 1.8;
      for (var b = 0; b < 4; b++) M.add(v.geo.ico, v.m4(cx + (b - 1.5) * s * 0.9, cy + (b === 1 || b === 2 ? s * 0.35 : 0), cz + (rng() - 0.5) * s, s * 2.2, s * 1.2, s * 1.8, 0, rng() * 3, 0), cloud);
    }
    var cm = M.mesh(); cm.material = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.92 }); S.world.add(cm);
    // anneaux des vagues (plouf)
    S.ringGeo = new T.TorusGeometry(1, 0.12, 4, 24); S.ringGeo.rotateX(Math.PI / 2);
    S.ringMat = new T.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.9 });
  }
  function setupFloors(R) {
    var v = S.view; if (!v || S.R === R) return;
    var T = v.THREE, P = v.palette, P3 = global.Party3D, g = grid(R);
    S.R = R; S.g = g;
    if (S.floors) S.floors.forEach(function (fl) { S.world.remove(fl.mesh); S.world.remove(fl.crack); S.world.remove(fl.deco); });
    var cols = floorColors(P);
    S.floors = [];
    for (var f = 0; f < NF; f++) {
      var mat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 1 });
      var mesh = new T.InstancedMesh(S.tileGeo, mat, g.n); mesh.frustumCulled = false;
      var crack = new T.InstancedMesh(S.crackGeo, S.crackMat.clone(), g.n); crack.frustumCulled = false; crack.renderOrder = 2;
      var base = [], tiles = [];
      for (var i = 0; i < g.n; i++) {
        var k = ((g.q[i] - g.r[i]) % 3 + 3) % 3, c = new T.Color(P3.shade(cols[f], k === 0 ? 0.1 : k === 1 ? -0.04 : -0.12));
        if (g.ring[i] === R) c = new T.Color(P3.shade(cols[f], -0.2));
        base.push(c); tiles.push({ c: '0', t0: 0, fall: null, gone: false, rise: 0 });
        mesh.setColorAt(i, c);
      }
      S.world.add(mesh); S.world.add(crack);
      // cristaux qui tournent autour de l'étage
      var dg = new T.Group(), gm = new T.MeshLambertMaterial({ color: new T.Color(P3.shade(cols[f], 0.25)), emissive: new T.Color(P3.shade(cols[f], -0.5)) });
      for (var q = 0; q < 6; q++) {
        var gem = new T.Mesh(v.geo.octa, gm), aa = q / 6 * Math.PI * 2 + Math.PI / 6;
        gem.position.set(Math.sin(aa) * (g.rad + 0.9), FY[f] + 0.6, Math.cos(aa) * (g.rad + 0.9)); gem.scale.set(0.55, 0.95, 0.55);
        dg.add(gem);
      }
      S.world.add(dg);
      S.floors.push({ mesh: mesh, crack: crack, mat: mat, base: base, tiles: tiles, str: null, op: 1, deco: dg, gm: gm });
    }
    // îlots du décor autour de la tour (une seule fois)
    if (!S.decor) {
      S.decor = v.decorRing(g.rad + 3, 16, { y: FY[1] - 1, spread: 7 });
      v.scene.remove(S.decor); S.world.add(S.decor);
    }
    S.camRad = g.rad;
    v.arenaCam(0, 0, g.rad * 0.78, { tilt: 54, follow: camFollow, followAmt: 0.55, top: 0.14, bottom: 0.12, lerp: 3 });
  }
  function camFollow() {
    var o = S.camT; return o || { x: 0, z: 0 };
  }
  var tmpM = null, tmpQ = null, tmpE = null, tmpS = null, tmpP = null, zeroM = null, tmpC = null;
  function updateTiles(v, dt, t) {
    var T = v.THREE, g = S.g;
    if (!tmpM) { tmpM = new T.Matrix4(); tmpQ = new T.Quaternion(); tmpE = new T.Euler(); tmpS = new T.Vector3(); tmpP = new T.Vector3(); zeroM = new T.Matrix4().makeScale(0, 0, 0); tmpC = new T.Color(); }
    var hot = HOT.map(function (h) { return new T.Color(h); });
    for (var f = 0; f < NF; f++) {
      var fl = S.floors[f], mesh = fl.mesh, crack = fl.crack, colDirty = false;
      // fondu des étages au-dessus de la caméra
      var want = FY[f] > S.camY + 1.2 ? 0 : 1;
      fl.op += (want - fl.op) * Math.min(1, dt * 6);
      fl.mat.opacity = fl.op; fl.mat.depthWrite = fl.op > 0.9; crack.material.opacity = fl.op;
      fl.mesh.renderOrder = fl.op > 0.9 ? 0 : 3;
      fl.mesh.visible = crack.visible = fl.op > 0.03;
      fl.deco.rotation.y = t * 0.25 * (f % 2 ? -1 : 1);
      fl.deco.children.forEach(function (gm, k) { gm.position.y = FY[f] + 0.6 + Math.sin(t * 2 + k + f) * 0.25; gm.rotation.y = t * 2 + k; });
      fl.deco.visible = fl.op > 0.5;
      for (var i = 0; i < g.n; i++) {
        var tl = fl.tiles[i], x = g.cx[i], z = g.cz[i], y = FY[f], rx = 0, rz = 0, sc = 1, showCrack = 0;
        if (tl.gone) { mesh.setMatrixAt(i, zeroM); crack.setMatrixAt(i, zeroM); continue; }
        if (tl.rise > 0) { tl.rise = Math.max(0, tl.rise - dt); var e0 = tl.rise / 0.6; y -= e0 * e0 * 6; sc = 1 - e0 * 0.5; }
        if (tl.fall) {
          var F = tl.fall; F.t += dt; F.vy -= 26 * dt; F.y += F.vy * dt; F.rx += F.wx * dt; F.rz += F.wz * dt;
          y = FY[f] + F.y; rx = F.rx; rz = F.rz; sc = F.t > 0.9 ? Math.max(0, 1 - (F.t - 0.9) / 0.5) : 1;
          x += F.dx * F.t; z += F.dz * F.t;
          if (sc <= 0) { tl.gone = true; tl.fall = null; mesh.setMatrixAt(i, zeroM); crack.setMatrixAt(i, zeroM); continue; }
        } else if (tl.c !== '0') {
          var e = Math.min(1, (t - tl.t0) / DROP);
          var amp = 0.02 + e * e * 0.11;
          rx = Math.sin(t * 47 + i * 1.7) * amp; rz = Math.cos(t * 53 + i * 2.3) * amp;
          y -= e * 0.12; showCrack = 0.55 + e * 0.5;
          if (e < 0.5) tmpC.copy(fl.base[i]).lerp(hot[0], e * 2); else tmpC.copy(hot[1]).lerp(hot[2], (e - 0.5) * 2);
          mesh.setColorAt(i, tmpC); colDirty = true; tl.col = true;
        } else if (tl.col) { mesh.setColorAt(i, fl.base[i]); colDirty = true; tl.col = false; }
        tmpE.set(rx, 0, rz); tmpQ.setFromEuler(tmpE); tmpP.set(x, y, z); tmpS.set(sc, sc, sc);
        tmpM.compose(tmpP, tmpQ, tmpS); mesh.setMatrixAt(i, tmpM);
        if (showCrack && !tl.fall) { tmpS.set(showCrack, 1, showCrack); tmpM.compose(tmpP, tmpQ, tmpS); crack.setMatrixAt(i, tmpM); }
        else crack.setMatrixAt(i, zeroM);
      }
      mesh.instanceMatrix.needsUpdate = true; crack.instanceMatrix.needsUpdate = true;
      if (colDirty && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  function applyFloors(snap, t) {
    var v = S.view; if (!v || !S.floors) return;
    var g = S.g, me = myEnt(snap), budget = 8, cols = floorColors(v.palette);
    for (var f = 0; f < NF; f++) {
      var fl = S.floors[f], s = snap.F[f];
      if (fl.str === s) continue;
      var first = fl.str === null;
      for (var i = 0; i < g.n; i++) {
        var c = s.charAt(i), tl = fl.tiles[i];
        if (tl.c === c) continue;
        if (c === '0') { tl.c = '0'; tl.gone = false; tl.fall = null; tl.rise = first ? 0 : 0.35 + g.ring[i] * 0.06 + f * 0.12; continue; }
        if (tl.c === '0' && c !== '.') tl.t0 = t - (c === '1' ? 0 : c === '2' ? DROP * 0.34 : DROP * 0.67);
        if (c === '.') {
          if (first) { tl.gone = true; }
          else if (!tl.fall && !tl.gone) {
            tl.fall = { t: 0, y: 0, vy: 1.5, rx: 0, rz: 0, wx: (Math.random() - 0.5) * 6, wz: (Math.random() - 0.5) * 6, dx: (Math.random() - 0.5) * 0.6, dz: (Math.random() - 0.5) * 0.6 };
            if (budget-- > 0) {
              var wy = FY[f] - S.camY;
              v.burst(g.cx[i], wy - 0.1, g.cz[i], { color: [cols[f], global.Party3D.shade(cols[f], -0.3), '#FFFFFF'], count: 7, speed: 3.2, size: 0.16, gravity: 16, life: 0.9, up: 0.5 });
              v.dust(g.cx[i], wy - 0.3, g.cz[i], { count: 3, color: '#FFFFFF', size: 0.5 });
              if (me && !(me[5] & 8) && me[8] === f && Math.hypot(me[1] - g.cx[i], me[2] - g.cz[i]) < 4.5 && t - S.sndT > 0.07) {
                S.sndT = t; S.ctx.tone(110 + Math.random() * 60, 0.09, 'square');
              }
            }
          }
        }
        tl.c = c;
      }
      fl.str = s;
    }
  }
  function myEnt(snap) { var m = null; snap.P.forEach(function (e) { if (e[0] === S.ctx.me) m = e; }); return m; }
  function render(snap, ctx) {
    if (!S) return;
    S.ctx = ctx;
    var prev = S.snap; S.prev = prev; S.snap = snap;
    if (S.view && S.R !== snap.R) setupFloors(snap.R);
    var ents = {};
    snap.P.forEach(function (e) { ents[e[0]] = { x: e[1], z: e[2], y: e[3], a: e[4] }; S.flags[e[0]] = e[5]; });
    S.ip.push(snap.T, ents);
    S.hud.countdown(snap.ph === 'cd' ? snap.cd : 0);
    S.hud.timer(snap.left, 8);
    var me = myEnt(snap), outMe = !me || !!(me[5] & 8);
    S.ctl.enable(snap.ph === 'run' && !ctx.spectating && !outMe);
    if (me) S.ctl.cooldown('elan', me[6]);
    // scores (points de manche)
    var rows = snap.P.slice().sort(function (a, b) { return b[7] - a[7]; }).map(function (e) { return { pid: e[0], v: e[7], out: !!(e[5] & 8) }; });
    S.hud.scores(rows, { unit: 'pt' });
    hudExtra(snap, me);
    if (snap.ph === 'cd' && (!prev || prev.m !== snap.m || prev.ph !== 'cd')) {
      S.hud.big(snap.m === 1 ? 'Manche 1' : snap.m === snap.MM ? 'Manche finale !' : 'Manche ' + snap.m, 1300, 'small');
      S.endShown = false;
    }
    if (snap.sd && prev && !prev.sd) { S.hud.note('Tout s’effondre !', 1800); ctx.sfx('alert'); }
    if (snap.ph === 'inter' && (!prev || prev.ph !== 'inter') && snap.gain) {
      var w = snap.gain[0];
      S.hud.big(w && w[0] === ctx.me ? 'Manche gagnée !' : 'Fin de manche', 1500, w && w[0] === ctx.me ? 'go' : 'small');
      if (w && w[0] === ctx.me) ctx.sfx('fanfare'); else ctx.sfx('win');
      var mine = null; snap.gain.forEach(function (gg) { if (gg[0] === ctx.me) mine = gg[1]; });
      if (mine !== null) setTimeout(function () { if (S) S.hud.note('+' + mine + ' point' + (mine > 1 ? 's' : '') + ' cette manche', 1800); }, 700);
    }
    if (snap.ph === 'end' && !S.endShown) {
      S.endShown = true;
      var pts = {}; snap.P.forEach(function (e) { pts[e[0]] = e[7]; });
      var rk = snap.rk || rows.map(function (r) { return r.pid; });
      if (snap.gain) S.hud.big(rk[0] === ctx.me ? 'Victoire !' : 'Terminé !', 1300, rk[0] === ctx.me ? 'go' : 'small');
      ctx.sfx(rk[0] === ctx.me ? 'fanfare' : 'win');
      setTimeout(function () {
        if (!S || !S.snap || S.snap.ph !== 'end') return;
        S.hud.end('Plateformes qui fondent', rk.map(function (pid, i) { return { pid: pid, v: (pts[pid] || 0) + ' pt', sub: i === 0 ? 'dernier debout le plus souvent' : '' }; }));
      }, 1000);
    }
    events(snap, ctx);
    applyFloors(snap, S.view ? S.view.time : 0);
  }
  function hudExtra(snap, me) {
    var ex = S.extra; if (!ex) return;
    var mt = 'Manche ' + snap.m + '/' + snap.MM;
    var mEl = ex.querySelector('.fo-manche'); if (mEl.textContent !== mt) mEl.textContent = mt;
    var cnt = [0, 0, 0], mine = me && !(me[5] & 8) ? me[8] : -1;
    snap.P.forEach(function (e) { if (!(e[5] & 8)) cnt[Math.min(NF - 1, e[8])]++; });
    var cols = S.view ? floorColors(S.view.palette) : ['#FF7EB6', '#FFD23F', '#8EDB6A'];
    var html = '';
    for (var f = 0; f < NF; f++) {
      html += '<div class="fo-fl' + (f === mine ? ' me' : '') + '" style="--fc:' + cols[f] + '"><span class="hx"></span><b>' + cnt[f] + '</b>' + (f === mine ? '<i>toi</i>' : '') + '</div>';
    }
    var gEl = ex.querySelector('.fo-gauge'); if (gEl._h !== html) { gEl._h = html; gEl.innerHTML = html; }
    var spec = ex.querySelector('.fo-spec'), showSpec = !!(me && (me[5] & 8)) && snap.ph === 'run';
    spec.classList.toggle('hide', !showSpec);
  }
  function events(snap, ctx) {
    var evs = snap.ev || [];
    if (S.lastEv === null) { S.lastEv = evs.length ? evs[evs.length - 1][0] : 0; return; }
    evs.forEach(function (e) {
      if (e[0] <= S.lastEv) return;
      S.lastEv = e[0];
      var v = S.view, mine = e[2] === ctx.me, cy = S.camY;
      switch (e[1]) {
        case 'jmp': if (mine) { ctx.sfx('whoosh'); } if (v) { var o = S.ip.latest(e[2]); if (o) v.dust(o.x, o.y - cy, o.z, { count: 4 }); } break;
        case 'dash': if (v) { var o2 = S.ip.latest(e[2]); if (o2) v.dust(o2.x, o2.y - cy, o2.z, { count: 6 }); } break;
        case 'land': if (v) v.dust(e[3], FY[e[4]] - cy, e[5], { count: 5 }); if (mine) ctx.tone(180, 0.06, 'sine'); break;
        case 'drop':
          if (v) { v.dust(e[3], FY[e[4]] - cy, e[5], { count: 10 }); v.squash(e[2], 1.4); }
          if (mine) { ctx.tone(330, 0.08, 'triangle'); setTimeout(function () { if (S) S.ctx.tone(196, 0.14, 'triangle'); }, 70); ctx.vibrate(35); if (v) v.shake(0.35); S.hud.note('Étage ' + (e[4] + 1) + (e[4] === NF - 1 ? ' — le dernier !' : ''), 1400); }
          break;
        case 'hit':
          if (v) { v.burst(e[3], e[4] - cy + 0.6, e[5], { color: ['#FFFFFF', '#FFD23F'], count: 12, speed: 4 }); v.flash(e[2], '#FFFFFF', 0.3); v.popText(e[3], e[4] - cy + 1.6, e[5], 'Bim !', '#FFD23F'); }
          if (mine) { ctx.sfx('bad'); ctx.vibrate(45); if (v) v.shake(0.5); } else ctx.tone(260, 0.06, 'square');
          break;
        case 'out':
          if (mine) { ctx.sfx('bad'); ctx.vibrate([90, 40, 160]); S.hud.big('Éliminé !', 1400, 'bad'); }
          else { var pl = ctx.player(e[2]); if (pl) S.hud.note(pl.name + ' est tombé !', 1300); ctx.tone(400, 0.25, 'sawtooth'); }
          break;
        case 'spl':
          if (v) {
            var sy = SEA_Y - cy + 0.1;
            v.burst(e[3], sy, e[4], { color: ['#FFFFFF', '#BFEFFF', v.palette.hazard], count: 30, speed: 7, size: 0.28, gravity: 14, life: 1.1, up: 1.6 });
            for (var k = 0; k < 2; k++) {
              var rg = new v.THREE.Mesh(S.ringGeo, S.ringMat.clone()); rg.position.set(e[3], SEA_Y + 0.1, e[4]); S.world.add(rg);
              S.rings.push({ m: rg, t: -k * 0.18 });
            }
          }
          if (mine) ctx.sfx('whoosh');
          break;
        case 'mgo':
          if (v) v.shake(0.25);
          ctx.sfx('turn');
          break;
      }
    });
  }
  function frame(dt, v, t) {
    if (!S || !S.snap || !S.floors) return;
    var snap = S.snap, keep = {};
    // hauteur suivie : moi (vivant), sinon le plus haut des survivants
    var me = S.ip.get(S.ctx.me), meF = S.flags[S.ctx.me], targetY = FY[0], tgt = null;
    if (me && !(meF & 8)) { targetY = me.y; tgt = me; }
    else {
      var best = -1e9;
      S.ip.ids().forEach(function (pid) { var o = S.ip.get(pid); if (o && !(S.flags[pid] & 8) && o.y > best) { best = o.y; tgt = o; } });
      if (tgt) targetY = tgt.y;
      else if (me) { targetY = Math.max(FY[NF - 1], me.y); tgt = me; }
    }
    S.camY += (targetY - S.camY) * Math.min(1, dt * ((me && !(meF & 8)) ? 5 : 2.5));
    S.world.position.y = -S.camY;
    var watching = !(me && !(meF & 8));
    S.camT = tgt ? { x: tgt.x, z: tgt.z } : null;
    var wantR = watching ? S.camRad * 0.7 : (v.portrait ? 4.2 : 4.4);
    v.cam.r = wantR;
    v.cam.followAmt = watching ? 0.5 : 0.9;
    updateTiles(v, dt, t);
    var g = S.g;
    S.ip.ids().forEach(function (pid) {
      var o = S.ip.get(pid); if (!o) return;
      var fl = S.flags[pid] || 0;
      keep[pid] = 1;
      // ombre : première dalle solide sous le joueur
      var sh = null;
      if (g) {
        var ti = tileAt(g, o.x, o.z);
        for (var f = 0; f < NF && ti >= 0; f++) {
          if (FY[f] > o.y + 0.05) continue;
          var tl = S.floors[f].tiles[ti];
          if (!tl.gone && !tl.fall) { sh = FY[f]; break; }
        }
      }
      v.animAvatar(pid, { x: o.x, y: o.y - S.camY, z: o.z, a: o.a, air: !!(fl & 1), dash: !!(fl & 2), stun: !!(fl & 4), dead: !!(fl & 8),
        hide: !!(fl & 16) || o.y > S.camY + 2.6, groundY: sh == null ? -999 : sh - S.camY, shadow: sh != null,
        win: (snap.ph === 'inter' || snap.ph === 'end') && !(fl & 8) && snap.gain && snap.gain[0] && snap.gain[0][0] === pid }, dt);
    });
    v.prune(keep);
    for (var i = S.rings.length - 1; i >= 0; i--) {
      var r = S.rings[i]; r.t += dt;
      if (r.t < 0) { r.m.visible = false; continue; }
      r.m.visible = true;
      var k = r.t / 1.1; r.m.scale.set(0.5 + k * 3.5, 1, 0.5 + k * 3.5); r.m.material.opacity = Math.max(0, 0.9 * (1 - k));
      if (k >= 1) { S.world.remove(r.m); r.m.material.dispose(); S.rings.splice(i, 1); }
    }
  }
  function unmount() {
    if (!S) return;
    S.h.dispose(); S.ctl.dispose(); S.hud.dispose();
    if (S.extra && S.extra.parentNode) S.extra.parentNode.removeChild(S.extra);
    if (S.el) S.el.classList.remove('fo-root');
    S = null;
  }

  Core.registerGame({
    id: 'fonte', n: 'Plateformes qui fondent',
    desc: 'Trois étages de dalles dans le ciel : chaque dalle touchée fond et s’effondre ! Tombe d’étage en étage… mais ne rate pas le dernier. 3 manches, le dernier debout marque le plus.',
    how: 'Joystick : courir · « Saut » : franchir un trou · « Élan » : bousculer',
    min: 2, max: 8, orient: 'any', botLevels: true,
    icon: '<svg viewBox="0 0 64 64"><path d="M20 8h24l12 10-12 10H20L8 18z" fill="#FF7EB6" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M20 30h24l12 10-12 10H20L8 40z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M26 52l-3 8M38 52l3 8M32 53v7" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, snapshot: snapshot, bot: bot,
    mount: mount, render: render, unmount: unmount,
    _test: { grid: grid, tileAt: tileAt, FY: FY, DROP: DROP }
  });
})(typeof window !== 'undefined' ? window : globalThis);
