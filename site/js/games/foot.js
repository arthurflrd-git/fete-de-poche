/* Foot-boom (id: foot) — foot en 3D, 2 équipes automatiques, ballon géant rebondissant.
 * Joystick : courir (le ballon colle un peu devant soi = dribble) · « Tir » : frappe visée automatiquement
 * (but adverse, coéquipier ou dégagement) · « Élan » : foncer et bousculer (étourdit l'adversaire).
 * Bonus toutes les ~20 s : méga-ballon, aimant, super-tir. Match de 90 s (chrono arrêté pendant les buts),
 * but en or en cas d'égalité. Hôte autoritaire (60 Hz en sous-pas), clients interpolés (kit Party3D).
 */
(function (global) {
  'use strict';
  var HX = 14, HZ = 8.5, RC = 2.6, GW = 5.2, GH = 2.1, GD = 1.8, PR = 0.45, BR = 0.6, BRM = 1.15;
  var GAME_S = 90, CD_S = 3, GOAL_S = 2.8, KO_S = 1.4, GOLD_MAX = 30, STEP = 1 / 60;
  var SPEED_ACC = 34, DAMP = 5, DASH_V = 13, DASH_CD = 1.5, KICK_CD = 0.3, STUN = 0.9;
  var BON_EVERY = 20, BON_FIRST = 14, BON_LIFE = 12;
  var TEAMS = [{ n: 'Flammes', c: '#FF5A4F', d: '#C7342C' }, { n: 'Vagues', c: '#2E9BFF', d: '#1C64C2' }];
  var BONUS = { mega: 'Méga-ballon', aimant: 'Aimant', super: 'Super-tir' };
  var BKEYS = ['mega', 'aimant', 'super'];
  function r2(x) { return Math.round(x * 100) / 100; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function sgn(x) { return x < 0 ? -1 : 1; }

  // positions d'engagement de l'équipe 0 (attaque vers +x) ; l'équipe 1 est en miroir
  var FORM = [[], [[-4, 0]], [[-3.6, 0], [-10, 0]], [[-3.6, 0], [-7.5, -3.6], [-7.5, 3.6]], [[-3.6, -2.2], [-3.6, 2.2], [-8, 0], [-11.6, 0]]];

  /* ------------------------------ hôte ------------------------------ */
  function hostInit(players) {
    var ids = players.map(function (p) { return p.pid; });
    var sh = ids.slice();
    for (var i = sh.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = sh[i]; sh[i] = sh[j]; sh[j] = t; }
    var st = { ids: ids, T: 0, ph: 'cd', t: 0, play: 0, acc: 0, pl: {}, sc: [0, 0], gold: false, goldT: 0, ev: [], evn: 0, done: false, gone: {},
      ball: null, touches: [], bon: null, bid: 0, nextBon: BON_FIRST, mega: 0, lastGoal: null, rk: null, win: -1, wallT: 0, koTeam: -1 };
    var first = Math.random() < 0.5 ? 0 : 1;
    sh.forEach(function (pid, k) {
      st.pl[pid] = { tm: (k + first) % 2, x: 0, z: 0, vx: 0, vz: 0, ix: 0, iz: 0, a: 0, dash: 0, cd: 0, stun: 0, kcd: 0, kbuf: 0, want: false, nod: 0, drib: false,
        kickT: 0, mag: 0, sup: 0, g: 0, as: 0, tc: 0, boost: 1 };
    });
    balance(st);
    kickoff(st, -1);
    return st;
  }
  function teamOf(st, tm) { return st.ids.filter(function (pid) { return st.pl[pid] && st.pl[pid].tm === tm; }); }
  function balance(st) {
    var a = teamOf(st, 0).length, b = teamOf(st, 1).length;
    Object.keys(st.pl).forEach(function (pid) {
      var p = st.pl[pid], mine = p.tm === 0 ? a : b, other = p.tm === 0 ? b : a;
      p.boost = mine < other && mine > 0 ? Math.min(1.16, Math.sqrt(other / mine)) : 1;
    });
  }
  function kickoff(st, concededTeam) {
    st.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: st.mega > 0 ? BRM : BR, fire: 0 };
    st.touches = [];
    st.koTeam = concededTeam;
    [0, 1].forEach(function (tm) {
      var list = teamOf(st, tm), F = FORM[Math.min(4, list.length)] || [];
      list.forEach(function (pid, k) {
        var p = st.pl[pid], f = F[k] || [-6 - k, (k % 2 ? 1 : -1) * 2];
        var fx = f[0];
        if (k === 0 && tm === concededTeam) fx = -1.6;
        p.x = tm === 0 ? fx : -fx; p.z = f[1] * (tm === 0 ? 1 : -1);
        p.vx = p.vz = 0; p.a = tm === 0 ? Math.PI / 2 : -Math.PI / 2; p.dash = 0; p.stun = 0; p.kbuf = 0; p.want = false;
      });
    });
  }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); if (st.ev.length > 8) st.ev.shift(); }

  // cercle de rayon r confiné dans le terrain (rectangle aux coins arrondis) ; renvoie la vitesse d'impact
  function walls(o, r, e, noX) {
    var imp = 0, ax = Math.abs(o.x), az = Math.abs(o.z);
    if (ax > HX - RC && az > HZ - RC && !noX) {
      var cx = sgn(o.x) * (HX - RC), cz = sgn(o.z) * (HZ - RC), dx = o.x - cx, dz = o.z - cz, d = hyp(dx, dz), lim = RC - r;
      if (d > lim) {
        var nx = dx / d, nz = dz / d; o.x = cx + nx * lim; o.z = cz + nz * lim;
        var vn = o.vx * nx + o.vz * nz; if (vn > 0) { o.vx -= (1 + e) * vn * nx; o.vz -= (1 + e) * vn * nz; imp = vn; }
      }
      return imp;
    }
    if (az > HZ - r) { o.z = sgn(o.z) * (HZ - r); if (o.vz * sgn(o.z) > 0) { imp = Math.abs(o.vz); o.vz = -o.vz * e; } }
    if (!noX && ax > HX - r) { o.x = sgn(o.x) * (HX - r); if (o.vx * sgn(o.x) > 0) { imp = Math.max(imp, Math.abs(o.vx)); o.vx = -o.vx * e; } }
    return imp;
  }

  function touch(st, pid) {
    var L = st.touches, last = L[L.length - 1], p = st.pl[pid];
    if (last && last.pid === pid) { last.t = st.T; return; }
    L.push({ pid: pid, tm: p.tm, t: st.T });
    if (L.length > 6) L.shift();
    p.tc++;
  }

  // visée automatique : but adverse si on regarde à peu près vers lui, sinon passe à un coéquipier, sinon dégagement
  function aim(st, pid) {
    var p = st.pl[pid], b = st.ball, dirX = p.tm === 0 ? 1 : -1, gx = dirX * (HX + 0.3);
    var dx = p.ix, dz = p.iz, l = hyp(dx, dz);
    if (l < 0.25) { dx = Math.sin(p.a); dz = Math.cos(p.a); } else { dx /= l; dz /= l; }
    var tgx = gx - b.x, tgz = -b.z, tgl = hyp(tgx, tgz) || 1, cosG = (dx * tgx + dz * tgz) / tgl;
    if (tgl < 17 && cosG > 0.34) {
      var kz = null, kd = 1e9;
      Object.keys(st.pl).forEach(function (q) { var o = st.pl[q]; if (o.tm === p.tm) return; var d = hyp(o.x - gx, o.z); if (d < kd && d < 5) { kd = d; kz = o.z; } });
      var tz = kz === null ? clamp(b.z * 0.3, -1.4, 1.4) : (kz > 0 ? -1 : 1) * (GW / 2 - 0.95);
      tz += (Math.random() - 0.5) * (tgl / 17) * 2.4;
      var sx = gx - b.x, sz = tz - b.z, sl = hyp(sx, sz) || 1;
      return { x: sx / sl, z: sz / sl, sp: 22, vy: 1.4 + tgl * 0.12, k: 's' };
    }
    var best = null, bc = 0.76;
    Object.keys(st.pl).forEach(function (q) {
      if (q === pid) return; var o = st.pl[q]; if (o.tm !== p.tm) return;
      var ox = o.x + o.vx * 0.35 - b.x, oz = o.z + o.vz * 0.35 - b.z, od = hyp(ox, oz); if (od < 2.5 || od > 18) return;
      var c = (dx * ox + dz * oz) / od; if (c > bc) { bc = c; best = { x: ox / od, z: oz / od, d: od }; }
    });
    if (best) return { x: best.x, z: best.z, sp: clamp(8 + best.d * 0.75, 10, 19), vy: best.d > 9 ? 3.6 : 0.8, k: 'p' };
    // jamais vers son propre but : dégagement en diagonale vers l'avant et le côté
    var ox = -dirX * HX - b.x, oz = -b.z, ol = hyp(ox, oz) || 1;
    if (ol < 13 && (dx * ox + dz * oz) / ol > 0.3) {
      var sz = b.z !== 0 ? sgn(b.z) : sgn(dz || 1), cx = dirX * 0.75, cz = sz * 0.66, cl = hyp(cx, cz);
      return { x: cx / cl, z: cz / cl, sp: 19, vy: 5.5, k: 'c' };
    }
    if (cosG > 0.55) { var mx = dx + tgx / tgl, mz = dz + tgz / tgl, ml = hyp(mx, mz) || 1; return { x: mx / ml, z: mz / ml, sp: 20, vy: 5, k: 'c' }; }
    return { x: dx, z: dz, sp: 18, vy: 4.5, k: 'c' };
  }

  function doKick(st, pid) {
    var p = st.pl[pid], b = st.ball, A = aim(st, pid), sup = p.sup > 0;
    var sp = sup ? 31 : A.sp;
    b.vx = A.x * sp + p.vx * 0.15; b.vz = A.z * sp + p.vz * 0.15; b.vy = sup ? 1.2 : A.vy;
    if (b.y < 0.05) b.y = 0.05;
    if (sup) { p.sup = 0; b.fire = 1.6; }
    p.kcd = KICK_CD; p.kbuf = 0; p.nod = 0.35; p.kickT = 0.25;
    p.a = Math.atan2(A.x, A.z);
    touch(st, pid);
    event(st, ['kick', r2(b.x), r2(b.z), pid, sup ? 'f' : A.k]);
  }

  function goal(st, scoringTeam) {
    var L = st.touches, last = L[L.length - 1], scorer = null, assist = null, og = 0;
    if (last && st.pl[last.pid]) {
      if (last.tm === scoringTeam) {
        scorer = last.pid; st.pl[scorer].g++;
        for (var i = L.length - 2; i >= 0; i--) {
          if (L[i].tm !== scoringTeam) break;
          if (L[i].pid !== scorer && st.T - L[i].t < 8) { assist = L[i].pid; if (st.pl[assist]) st.pl[assist].as++; break; }
        }
      } else og = 1;
    }
    st.sc[scoringTeam]++;
    st.lastGoal = { tm: scoringTeam, by: scorer };
    event(st, ['goal', r2(st.ball.x), r2(st.ball.z), scoringTeam, scorer, assist, og]);
    st.ph = 'goal'; st.t = 0;
    if (st.gold) { st.win = scoringTeam; }
  }

  function physics(st, dt) {
    var ids = Object.keys(st.pl), b = st.ball, live = st.ph === 'run';
    st.wallT = Math.max(0, st.wallT - dt);
    if (st.mega > 0) { st.mega = Math.max(0, st.mega - dt); if (st.mega === 0) event(st, ['megaoff', r2(b.x), r2(b.z)]); }
    var tr = st.mega > 0 ? BRM : BR;
    b.r += (tr - b.r) * Math.min(1, dt * 6);
    b.fire = Math.max(0, b.fire - dt);
    // joueurs
    ids.forEach(function (pid) {
      var p = st.pl[pid];
      p.cd = Math.max(0, p.cd - dt); p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt);
      p.kcd = Math.max(0, p.kcd - dt); p.kbuf = Math.max(0, p.kbuf - dt); p.nod = Math.max(0, p.nod - dt); p.kickT = Math.max(0, p.kickT - dt);
      p.mag = Math.max(0, p.mag - dt); p.sup = Math.max(0, p.sup - dt);
      var ix = live ? p.ix : (st.ph === 'goal' ? p.ix : 0), iz = live ? p.iz : (st.ph === 'goal' ? p.iz : 0);
      if (p.want) {
        p.want = false;
        if (p.cd <= 0 && p.stun <= 0 && live) {
          var dx = ix, dz = iz, l = hyp(dx, dz);
          if (l < 0.2) { dx = Math.sin(p.a); dz = Math.cos(p.a); l = 1; }
          p.vx += dx / l * DASH_V; p.vz += dz / l * DASH_V; p.dash = 0.3; p.cd = DASH_CD;
          event(st, ['dash', r2(p.x), r2(p.z), pid]);
        }
      }
      var acc = p.stun > 0 ? 0 : SPEED_ACC * p.boost;
      p.vx += ix * acc * dt; p.vz += iz * acc * dt;
      var k = Math.exp(-(p.dash > 0 ? 1.4 : DAMP) * dt);
      p.vx *= k; p.vz *= k;
      p.x += p.vx * dt; p.z += p.vz * dt;
      var sp = p.vx * p.vx + p.vz * p.vz;
      if (sp > 0.6 && p.stun <= 0 && p.kickT <= 0) p.a = Math.atan2(p.vx, p.vz);
      walls(p, PR, 0.5, false);
      p.drib = false;
    });
    // collisions entre joueurs (bousculade)
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var A = st.pl[ids[i]], B = st.pl[ids[j]];
      var dx2 = B.x - A.x, dz2 = B.z - A.z, dd = hyp(dx2, dz2);
      if (dd >= PR * 2 || dd < 1e-6) continue;
      var nx = dx2 / dd, nz = dz2 / dd, ov = PR * 2 - dd;
      A.x -= nx * ov / 2; A.z -= nz * ov / 2; B.x += nx * ov / 2; B.z += nz * ov / 2;
      var vr = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
      if (vr < 0) {
        var ma = A.dash > 0 ? 3 : 1, mb = B.dash > 0 ? 3 : 1, jm = -1.9 * vr / (1 / ma + 1 / mb);
        A.vx -= jm / ma * nx; A.vz -= jm / ma * nz; B.vx += jm / mb * nx; B.vz += jm / mb * nz;
        if (live && A.tm !== B.tm) {
          if (A.dash > 0 && B.dash <= 0 && B.stun <= 0) { B.stun = STUN; event(st, ['hit', r2(B.x), r2(B.z), ids[j], ids[i]]); }
          else if (B.dash > 0 && A.dash <= 0 && A.stun <= 0) { A.stun = STUN; event(st, ['hit', r2(A.x), r2(A.z), ids[i], ids[j]]); }
        }
      }
    }
    // ballon
    b.vy -= 20 * dt; b.y += b.vy * dt;
    if (b.y < 0) { b.y = 0; if (b.vy < -2) { b.vy = -b.vy * 0.55; if (b.vy > 3 && live) event(st, ['bounce', r2(b.x), r2(b.z)]); } else b.vy = 0; }
    var fr = Math.exp(-(b.y < 0.02 ? 0.85 : 0.12) * dt);
    b.vx *= fr; b.vz *= fr;
    var bs = hyp(b.vx, b.vz); if (bs > 34) { b.vx *= 34 / bs; b.vz *= 34 / bs; }
    b.x += b.vx * dt; b.z += b.vz * dt;
    var r = b.r;
    if (live || st.ph === 'cd' || st.ph === 'ko') {
      // contacts joueur ↔ ballon + dribble
      var drib = null, dribD = 1e9;
      ids.forEach(function (pid) {
        var p = st.pl[pid]; if (b.y > 1.35) return;
        var dx = b.x - p.x, dz = b.z - p.z, d = hyp(dx, dz) || 1e-4, min = PR + r;
        if (d < min) {
          var nx = dx / d, nz = dz / d; b.x = p.x + nx * min; b.z = p.z + nz * min;
          var vrel = (b.vx - p.vx) * nx + (b.vz - p.vz) * nz;
          if (vrel < 0) {
            var e = p.dash > 0 ? 0.95 : 0.35;
            if (b.fire > 0 && st.touches.length && st.pl[st.touches[st.touches.length - 1].pid] && st.pl[st.touches[st.touches.length - 1].pid].tm !== p.tm && p.stun <= 0) {
              p.stun = STUN; p.vx += b.vx * 0.4; p.vz += b.vz * 0.4; event(st, ['burn', r2(p.x), r2(p.z), pid]);
              b.vx *= 0.75; b.vz *= 0.75;
            } else {
              b.vx -= (1 + e) * vrel * nx; b.vz -= (1 + e) * vrel * nz;
              if (p.dash > 0) { b.vx += nx * 4; b.vz += nz * 4; b.vy = Math.max(b.vy, 2.5); }
            }
            if (live) touch(st, pid);
          }
        }
        if (p.stun > 0 || p.nod > 0 || b.y > 0.45) return;
        var psp = hyp(p.vx, p.vz), reach = PR + r + (p.mag > 0 ? 0.9 : 0.45);
        if (p.mag > 0 && d < 4.5 && d > reach * 0.8) { b.vx -= dx / d * 30 * dt; b.vz -= dz / d * 30 * dt; }
        if (d > reach || psp < 0.8) return;
        var fx = p.vx / psp, fz = p.vz / psp, front = (dx * fx + dz * fz) / d;
        if (front < 0.25 && p.mag <= 0) return;
        var rv = hyp(b.vx - p.vx, b.vz - p.vz); if (rv > (p.mag > 0 ? 16 : 10)) return;
        if (d < dribD) { dribD = d; drib = pid; }
      });
      if (drib && live) {
        var p = st.pl[drib], psp = hyp(p.vx, p.vz), fx = p.vx / psp, fz = p.vz / psp;
        var tx = p.x + fx * (PR + r + 0.08), tz = p.z + fz * (PR + r + 0.08);
        var kk = p.mag > 0 ? 18 : 13;
        b.vx += ((tx - b.x) * kk + (p.vx - b.vx) * 6) * dt; b.vz += ((tz - b.z) * kk + (p.vz - b.vz) * 6) * dt;
        p.drib = true; touch(st, drib);
      }
      // frappes
      if (live) ids.forEach(function (pid) {
        var p = st.pl[pid];
        if (p.kbuf <= 0 || p.kcd > 0 || p.stun > 0) return;
        var d = hyp(b.x - p.x, b.z - p.z);
        if (d < PR + r + 0.8 && b.y < 1.5) doKick(st, pid);
      });
    }
    // murs, poteaux, buts
    var inGoal = Math.abs(b.x) > HX;
    if (!inGoal) {
      var mouth = Math.abs(b.z) < GW / 2 - r * 0.15 && b.y + r * 1.6 < GH;
      // poteaux
      [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sz) {
          var px = sx * HX, pz = sz * GW / 2, dx = b.x - px, dz = b.z - pz, d = hyp(dx, dz), min = r + 0.13;
          if (d < min && d > 1e-4 && b.y < GH) {
            var nx = dx / d, nz = dz / d; b.x = px + nx * min; b.z = pz + nz * min;
            var vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vz -= 1.7 * vn * nz; if (-vn > 5 && live) event(st, ['post', r2(px), r2(pz)]); }
          }
        });
      });
      var imp = walls(b, r, 0.78, mouth && Math.abs(b.x) > HX - RC);
      if (mouth && Math.abs(b.x) > HX - RC) { if (Math.abs(b.z) > HZ - r) b.z = sgn(b.z) * (HZ - r); }
      if (imp > 7 && st.wallT <= 0 && live) { st.wallT = 0.2; event(st, ['wall', r2(b.x), r2(b.z), Math.round(imp)]); }
    } else {
      var lim = GW / 2 - r;
      if (Math.abs(b.z) > lim) { b.z = sgn(b.z) * lim; b.vz = -b.vz * 0.25; }
      if (b.y + 2 * r > GH) { b.y = GH - 2 * r; if (b.vy > 0) b.vy = -b.vy * 0.2; }
      var back = HX + GD - r;
      if (Math.abs(b.x) > back) { b.x = sgn(b.x) * back; b.vx = -b.vx * 0.15; b.vz *= 0.5; }
      if (live && Math.abs(b.x) > HX + r * 0.35) goal(st, b.x > 0 ? 0 : 1);
    }
    // bonus
    if (live && st.bon) {
      st.bon.life -= dt;
      if (st.bon.life <= 0) { event(st, ['bonoff', r2(st.bon.x), r2(st.bon.z)]); st.bon = null; }
      else ids.forEach(function (pid) {
        if (!st.bon) return;
        var p = st.pl[pid];
        if (hyp(p.x - st.bon.x, p.z - st.bon.z) < PR + 0.7) {
          var ty = st.bon.ty;
          if (ty === 'mega') st.mega = 10; else if (ty === 'aimant') p.mag = 8; else p.sup = 12;
          event(st, ['bonus', r2(st.bon.x), r2(st.bon.z), pid, ty]);
          st.bon = null;
        }
      });
    }
  }
  function spawnBonus(st) {
    var best = null, bd = -1;
    for (var k = 0; k < 12; k++) {
      var x = (Math.random() * 2 - 1) * (HX - 5), z = (Math.random() * 2 - 1) * (HZ - 2.2), md = 1e9;
      Object.keys(st.pl).forEach(function (pid) { var p = st.pl[pid]; md = Math.min(md, hyp(p.x - x, p.z - z)); });
      md = Math.min(md, hyp(st.ball.x - x, st.ball.z - z) + 1);
      if (md > bd) { bd = md; best = [x, z]; }
    }
    var ty = BKEYS[Math.floor(Math.random() * 3)];
    st.bon = { id: ++st.bid, ty: ty, x: best[0], z: best[1], life: BON_LIFE };
    event(st, ['spawn', r2(best[0]), r2(best[1]), ty]);
  }

  function ranking(st) {
    var win = st.win;
    function key(pid) {
      var p = st.pl[pid]; if (!p || st.gone[pid]) return -1e9;
      return (win >= 0 && p.tm === win ? 1e6 : 0) + p.g * 10000 + p.as * 100 + Math.min(99, p.tc);
    }
    return st.ids.slice().sort(function (a, b) { return key(b) - key(a); });
  }
  function finish(st) {
    if (st.win < 0 && st.sc[0] !== st.sc[1]) st.win = st.sc[0] > st.sc[1] ? 0 : 1;
    st.ph = 'end'; st.t = 0; st.rk = ranking(st);
  }
  function hostTick(st, dt) {
    st.T += dt; st.t += dt;
    if (st.ph === 'end') { if (!st.done) { st.done = true; return { ranking: st.rk }; } return null; }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; physics(st, STEP); }
    if (st.ph === 'cd') { if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; } return null; }
    if (st.ph === 'goal') {
      if (st.t >= GOAL_S) {
        if (st.gold || (st.play >= GAME_S && st.sc[0] !== st.sc[1])) { finish(st); return null; }
        kickoff(st, st.lastGoal ? 1 - st.lastGoal.tm : -1); st.ph = 'ko'; st.t = 0;
      }
      return null;
    }
    if (st.ph === 'ko') { if (st.t >= KO_S) { st.ph = 'run'; st.t = 0; } return null; }
    // run
    st.play += dt;
    if (st.gold) st.goldT += dt;
    if (!st.bon && st.play >= st.nextBon) { spawnBonus(st); st.nextBon = st.play + BON_EVERY; }
    if (st.play >= GAME_S && !st.gold) {
      if (st.sc[0] === st.sc[1] && Object.keys(st.pl).length > 1) { st.gold = true; event(st, ['gold', 0, 0]); }
      else finish(st);
    } else if (st.gold && st.goldT >= GOLD_MAX) finish(st);
    return null;
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m) return;
    if (m.t === 'mv') { var v = global.Party3D.readMove(m); p.ix = v.x; p.iz = v.z; }
    else if (m.t === 'bt' && m.d === 1) {
      if (m.id === 'tir') p.kbuf = 0.28;
      else if (m.id === 'elan') p.want = true;
    }
  }
  function hostLeave(st, pid) {
    st.gone[pid] = true; delete st.pl[pid];
    st.touches = st.touches.filter(function (t) { return t.pid !== pid; });
    balance(st);
  }
  function snapshot(st) {
    var P = [];
    Object.keys(st.pl).forEach(function (pid) {
      var p = st.pl[pid];
      var f = (p.dash > 0 ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.drib ? 4 : 0) | (p.kickT > 0 ? 8 : 0) | (p.mag > 0 ? 16 : 0) | (p.sup > 0 ? 32 : 0);
      P.push([pid, r2(p.x), r2(p.z), r2(p.a), f, p.tm, Math.round(p.cd / DASH_CD * 20) / 20, p.g, p.as, r2(p.vx), r2(p.vz)]);
    });
    var b = st.ball;
    var left = st.ph === 'cd' ? GAME_S : st.ph === 'end' ? 0 : Math.max(0, GAME_S - st.play);
    return { T: r2(st.T), ph: st.ph, cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0, left: Math.ceil(left), gold: st.gold ? 1 : 0, sc: st.sc,
      P: P, B: [r2(b.x), r2(b.y), r2(b.z), r2(b.vx), r2(b.vz), r2(b.r), b.fire > 0 ? 1 : 0],
      bon: st.bon ? [st.bon.id, st.bon.ty, r2(st.bon.x), r2(st.bon.z), r2(st.bon.life)] : null, mega: Math.ceil(st.mega),
      gt: st.ph === 'goal' ? r2(st.t) : -1, lg: st.lastGoal ? st.lastGoal.tm : -1, win: st.win, rk: st.rk, ev: st.ev };
  }

  /* ------------------------------ robots ------------------------------ */
  var LV = {
    facile: { react: 0.35, mag: 0.72, noise: 0.55, predict: 0, behind: false, dash: 0.01, range: 9, around: 0 },
    normal: { react: 0.65, mag: 0.9, noise: 0.22, predict: 0.2, behind: true, dash: 0.05, range: 12, around: 1 },
    fort: { react: 1, mag: 1, noise: 0.05, predict: 0.4, behind: true, dash: 0.14, range: 14, around: 1 }
  };
  function bot(snap, pid, level) {
    if (snap.ph !== 'run') return snap.ph === 'ko' || snap.ph === 'cd' ? null : (Math.random() < 0.05 ? { t: 'mv', x: 0, z: 0 } : null);
    var L = LV[level] || LV.normal;
    if (Math.random() > L.react) return null;
    var me = null, mates = [], opps = [];
    snap.P.forEach(function (e) { if (e[0] === pid) me = e; });
    if (!me) return null;
    snap.P.forEach(function (e) { if (e[5] === me[5]) mates.push(e); else opps.push(e); });
    mates.sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
    var B = snap.B, bx = B[0], bz = B[2], r = B[5], dirX = me[5] === 0 ? 1 : -1, ownX = -dirX * HX, oppX = dirX * HX;
    var mx = me[1], mz = me[2];
    var dBall = hyp(bx - mx, bz - mz);
    // rôles : le plus proche du ballon y va ; à 3+, le premier (par pid) garde le but
    var chaser = null, cd = 1e9;
    mates.forEach(function (e, i) {
      var d = hyp(bx - e[1], bz - e[2]);
      if (mates.length >= 3 && i === 0 && Math.abs(bx - ownX) > 7) d += 100;
      if (d < cd) { cd = d; chaser = e[0]; }
    });
    var role = 'chase';
    if (chaser !== pid) {
      var idx = mates.indexOf(me);
      if (mates.length >= 3 && idx === 0) role = 'keep';
      else {
        // le non-chasseur le plus proche de son but défend, les autres attaquent
        var def = null, dd = 1e9;
        mates.forEach(function (e, i) { if (e[0] === chaser || (mates.length >= 3 && i === 0)) return; var d = Math.abs(e[1] - ownX); if (d < dd) { dd = d; def = e[0]; } });
        role = mates.length >= 3 && def === pid && mates.length < 4 ? 'fwd' : def === pid ? 'def' : 'fwd';
        if (mates.length === 2) role = 'def';
      }
      if (dBall < 1.6) role = 'chase';
    }
    var tx, tz, kick = false, dash = false;
    if (role === 'chase') {
      var t = L.predict * Math.min(1.2, dBall / 7);
      var px = clamp(bx + B[3] * t, -HX + 0.5, HX - 0.5), pz = clamp(bz + B[4] * t, -HZ + 0.5, HZ - 0.5);
      var gx = oppX - px, gz = (level === 'fort' ? 0 : 0) - pz, gl = hyp(gx, gz) || 1; gx /= gl; gz /= gl;
      var rx = mx - px, rz = mz - pz, rl = hyp(rx, rz) || 1;
      var side = (rx * gx + rz * gz) / rl; // > 0 : je suis entre le ballon et le but adverse (mauvais côté)
      if (!L.behind) { tx = px; tz = pz; }
      else if (side > -0.1 && rl < 3.5 && L.around) {
        var sx = -gz, sz = gx; if (rx * sx + rz * sz < 0) { sx = -sx; sz = -sz; }
        tx = px - gx * 1.3 + sx * 1.4; tz = pz - gz * 1.3 + sz * 1.4;
      } else if (rl > 1.4) { tx = px - gx * (PR + r + 0.3); tz = pz - gz * (PR + r + 0.3); }
      else { tx = px + gx * 2; tz = pz + gz * 2; }
      var dGoal = hyp(oppX - bx, bz);
      var close = dBall < PR + r + 0.6 && B[1] < 1.2;
      if (close) {
        var facing = ((bx - mx) * (oppX - mx) + (bz - mz) * (0 - mz)) / ((dBall || 1) * (hyp(oppX - mx, mz) || 1));
        var pressed = opps.some(function (o) { return hyp(o[1] - mx, o[2] - mz) < 1.8; });
        if (dGoal < L.range && facing > 0.2) kick = true;
        else if (!L.behind && Math.random() < 0.08) kick = true;
        else if (pressed && facing > -0.2 && Math.random() < (level === 'fort' ? 0.5 : 0.2)) kick = true;
        else if (Math.abs(mx - ownX) < 6 && facing > -0.3) kick = true; // dégagement devant son but
        if ((me[4] & 32) && dGoal < 20 && facing > 0) kick = true;
      }
      // tacle : un adversaire porte le ballon tout près
      if (me[6] === 0 && Math.random() < L.dash * 3) {
        opps.forEach(function (o) {
          if (!(o[4] & 4)) return;
          var od = hyp(o[1] - mx, o[2] - mz); if (od < 2.6 && od > 0.6) { dash = true; tx = o[1]; tz = o[2]; }
        });
      }
      if (!dash && me[6] === 0 && dBall > 4 && dBall < 9 && Math.random() < L.dash * 0.5) dash = true;
    } else if (role === 'keep') {
      tx = ownX + dirX * 1.1; tz = clamp(bz * 0.45, -GW / 2 + 0.4, GW / 2 - 0.4);
      if (dBall < 2 && Math.abs(bx - ownX) < 6) { tx = bx; tz = bz; if (dBall < PR + r + 0.6) kick = true; }
    } else if (role === 'def') {
      var k = 0.38; tx = ownX + (bx - ownX) * k; tz = bz * k * 0.9;
      if (Math.abs(bx - ownX) < 7) { tx = ownX + dirX * 2; tz = clamp(bz * 0.5, -2.4, 2.4); }
    } else {
      tx = clamp(bx + dirX * 5, -HX + 2, HX - 2); tz = bz > 0 ? -3 : 3;
      if (dBall < 2.2 && B[1] < 1.2) { tx = bx; tz = bz; if (dBall < PR + r + 0.6) kick = true; }
    }
    if (kick && me[6] >= 0) return { t: 'bt', id: 'tir', d: 1 };
    // nouveau ballon bonus tout près ? on le ramasse (normal/fort)
    if (snap.bon && level !== 'facile' && role !== 'keep') { var bd = hyp(snap.bon[2] - mx, snap.bon[3] - mz); if (bd < 4 && bd < dBall) { tx = snap.bon[2]; tz = snap.bon[3]; } }
    var dx = tx - mx, dz = tz - mz, l = hyp(dx, dz);
    if (dash) { if (l > 0.3) return { t: 'bt', id: 'elan', d: 1 }; }
    if (l < 0.25) return { t: 'mv', x: 0, z: 0 };
    var a = Math.atan2(dx, dz) + (Math.random() - 0.5) * L.noise * Math.PI;
    var mag = L.mag * Math.min(1, l / 0.9);
    return { t: 'mv', x: r2(Math.sin(a) * mag), z: r2(Math.cos(a) * mag) };
  }

  /* ------------------------------ client ------------------------------ */
  var S = null;
  function P3() { return global.Party3D; }
  function mount(el, ctx) {
    var root = document.createElement('div'); root.className = 'ft'; el.appendChild(root);
    S = { ctx: ctx, el: root, ip: P3().interp({ delay: 0.1, jump: 4 }), snap: null, lastEv: null, view: null, ex: {}, theta: null, thT: 0, fx: 0, fz: 0, D: 20,
      lastMv: '', lastMvAt: 0, bonM: null, bonId: 0, crowdExcite: 0, net: [], radarAt: 0, ballQ: null, lastPh: null, trailT: 0, endShown: false, myTeam: -1 };
    S.hud = P3().hud(root, ctx);
    var board = document.createElement('div'); board.className = 'ft-ui';
    board.innerHTML = '<div class="ft-board"><div class="ft-tm ft-a"><span class="ft-n">' + TEAMS[0].n + '</span><b class="ft-s">0</b></div>' +
      '<div class="ft-clock">1:30</div><div class="ft-tm ft-b"><b class="ft-s">0</b><span class="ft-n">' + TEAMS[1].n + '</span></div></div>' +
      '<canvas class="ft-radar" width="132" height="80"></canvas><div class="ft-pill"></div><div class="ft-arrow"><i></i></div>';
    root.appendChild(board);
    S.ui = { board: board, sA: board.querySelector('.ft-a .ft-s'), sB: board.querySelector('.ft-b .ft-s'), clock: board.querySelector('.ft-clock'), radar: board.querySelector('.ft-radar'),
      pill: board.querySelector('.ft-pill'), arrow: board.querySelector('.ft-arrow'), cache: {} };
    S.ctl = P3().controls(root, ctx, { send: false, buttons: [{ id: 'tir', label: 'Tir' }, { id: 'elan', label: 'Élan' }],
      onButton: function (id, d) {
        if (!S) return;
        if (!ctx.spectating) ctx.send({ t: 'bt', id: id, d: d ? 1 : 0 });
        if (d && id === 'elan') { ctx.vibrate(15); }
      } });
    S.h = P3().create(root, ctx, { frame: frame, fog: [30, 110] });
    S.h.then(function (v) {
      if (!v || !S) return;
      S.view = v;
      buildWorld(v);
    });
  }

  /* --------- décor : terrain, filets, tribunes, projecteurs --------- */
  function buildWorld(v) {
    var T = v.THREE, G = v.geo, P = v.palette, m4 = v.m4, sh = P3().shade, mix = P3().mix;
    v.ground({ w: 2 * (HX + GD) + 9, d: 2 * HZ + 12, y: -0.08, pattern: 'none', color: mix(P.ground2, '#FFFFFF', 0.1), tile: 4 });
    v.groundY = 0;
    var M = v.merger();
    // pelouse rayée
    var g1 = mix(P.ground, '#4CBF56', 0.55), g2 = sh(g1, -0.1), NS = 14;
    for (var i = 0; i < NS; i++) {
      var x0 = -HX + (i + 0.5) * (2 * HX / NS);
      M.add(G.box, m4(x0, -0.04, 0, 2 * HX / NS, 0.08, 2 * HZ), i % 2 ? g1 : g2, sh(P.ground2, -0.15));
    }
    // intérieur des buts teinté
    [-1, 1].forEach(function (s, k) { M.add(G.box, m4(s * (HX + GD / 2), -0.035, 0, GD, 0.08, GW), mix(TEAMS[s < 0 ? 0 : 1].c, '#FFFFFF', 0.55)); });
    // lignes blanches
    var W = '#FFFFFF', lw = 0.13, ly = 0.006;
    function line(x0, z0, x1, z1) { var dx = x1 - x0, dz = z1 - z0, l = hyp(dx, dz); M.add(G.box, m4((x0 + x1) / 2, ly, (z0 + z1) / 2, l + lw, 0.02, lw, 0, -Math.atan2(dz, dx), 0), W); }
    function arc(cx, cz, rr, a0, a1, n) { for (var k = 0; k < n; k++) { var t0 = a0 + (a1 - a0) * k / n, t1 = a0 + (a1 - a0) * (k + 1) / n; line(cx + Math.cos(t0) * rr, cz + Math.sin(t0) * rr, cx + Math.cos(t1) * rr, cz + Math.sin(t1) * rr); } }
    var bi = 0.45, bx = HX - bi, bz = HZ - bi, rc = RC - bi;
    line(-bx + rc, -bz, bx - rc, -bz); line(-bx + rc, bz, bx - rc, bz); line(-bx, -bz + rc, -bx, bz - rc); line(bx, -bz + rc, bx, bz - rc);
    arc(bx - rc, bz - rc, rc, 0, Math.PI / 2, 6); arc(-bx + rc, bz - rc, rc, Math.PI / 2, Math.PI, 6); arc(-bx + rc, -bz + rc, rc, Math.PI, Math.PI * 1.5, 6); arc(bx - rc, -bz + rc, rc, Math.PI * 1.5, Math.PI * 2, 6);
    line(0, -bz, 0, bz); arc(0, 0, 2.7, 0, Math.PI * 2, 28);
    M.add(G.cyl10, m4(0, ly, 0, 0.36, 0.02, 0.36), W);
    [-1, 1].forEach(function (s) {
      var gx = s * bx;
      line(gx, -4.6, gx - s * 4.2, -4.6); line(gx - s * 4.2, -4.6, gx - s * 4.2, 4.6); line(gx - s * 4.2, 4.6, gx, 4.6);
      line(gx, -3.2, gx - s * 1.7, -3.2); line(gx - s * 1.7, -3.2, gx - s * 1.7, 3.2); line(gx - s * 1.7, 3.2, gx, 3.2);
      M.add(G.cyl10, m4(gx - s * 3, ly, 0, 0.3, 0.02, 0.3), W);
      arc(gx - s * 4.2, 0, 1.6, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2, 10);
    });
    // palissades (coins arrondis) avec panneaux colorés ; ouvertures des buts
    var cols = [P.accent, '#FFFFFF', P.accent2, '#FFD23F'], BH = 0.75, BT = 0.32, ci = 0;
    function board(x0, z0, x1, z1) {
      var dx = x1 - x0, dz = z1 - z0, l = hyp(dx, dz); if (l < 0.05) return;
      var ang = -Math.atan2(dz, dx), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, c = cols[ci++ % cols.length];
      M.add(G.box, m4(cx, BH / 2, cz, l + 0.02, BH, BT, 0, ang, 0), sh(c, 0.15), c);
      M.add(G.box, m4(cx, BH + 0.06, cz, l + 0.04, 0.12, BT + 0.1, 0, ang, 0), '#2A2440', '#1E1A3A');
    }
    var ox = HX + BT / 2, oz = HZ + BT / 2, orc = RC + BT / 2;
    function seg(x0, z0, x1, z1, n) { for (var k = 0; k < n; k++) board(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n, x0 + (x1 - x0) * (k + 1) / n, z0 + (z1 - z0) * (k + 1) / n); }
    seg(-HX + RC, -oz, HX - RC, -oz, 8); seg(-HX + RC, oz, HX - RC, oz, 8);
    [-1, 1].forEach(function (s) { seg(s * ox, -HZ + RC, s * ox, -GW / 2 - 0.15, 2); seg(s * ox, GW / 2 + 0.15, s * ox, HZ - RC, 2); });
    [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, Math.PI * 1.5]].forEach(function (q) {
      var cx = q[0] * (HX - RC), cz = q[1] * (HZ - RC);
      for (var k = 0; k < 4; k++) { var a0 = q[2] + k / 4 * Math.PI / 2, a1 = q[2] + (k + 1) / 4 * Math.PI / 2; board(cx + Math.cos(a0) * orc, cz + Math.sin(a0) * orc, cx + Math.cos(a1) * orc, cz + Math.sin(a1) * orc); }
    });
    // cadres des buts (poteaux blancs à bandes de l'équipe)
    [-1, 1].forEach(function (s) {
      var tc = TEAMS[s < 0 ? 0 : 1].c, gx = s * HX;
      [-1, 1].forEach(function (zz) {
        M.add(G.cyl10, m4(gx, GH / 2, zz * GW / 2, 0.26, GH, 0.26), '#FFFFFF');
        M.add(G.cyl10, m4(gx, 0.25, zz * GW / 2, 0.3, 0.5, 0.3), tc);
        M.add(G.cyl10, m4(gx + s * GD, GH / 2, zz * GW / 2, 0.14, GH, 0.14), '#E8ECF7');
        M.add(G.box, m4(gx + s * GD / 2, GH, zz * GW / 2, GD, 0.1, 0.1), '#E8ECF7');
        M.add(G.box, m4(gx + s * GD / 2, 0.05, zz * GW / 2, GD, 0.1, 0.1), '#E8ECF7');
      });
      M.add(G.box, m4(gx, GH, 0, 0.24, 0.24, GW + 0.24), '#FFFFFF');
      M.add(G.box, m4(gx + s * GD, GH, 0, 0.12, 0.12, GW), '#E8ECF7');
      M.add(G.box, m4(gx + s * GD, 0.05, 0, 0.12, 0.1, GW), '#E8ECF7');
    });
    // tribunes sur les 4 côtés (gradins bas pour ne pas cacher le jeu)
    var seats = [], stCol = sh(P.ground2, -0.25), stTop = mix(P.ground2, '#FFFFFF', 0.25);
    function stand(cx, cz, len, ang, rows) {
      var ca = Math.cos(ang), sa = Math.sin(ang);
      for (var rI = 0; rI < rows; rI++) {
        var off = 1.3 + rI * 0.75, hh = 0.35 + rI * 0.38;
        var px = cx + sa * off, pz = cz + ca * off;
        M.add(G.box, m4(px, hh / 2 - 0.05, pz, len, hh, 0.75, 0, ang, 0), stTop, stCol);
        var n = Math.floor(len / 0.62);
        for (var s2 = 0; s2 < n; s2++) {
          var u = -len / 2 + (s2 + 0.5) * len / n + (Math.random() - 0.5) * 0.15;
          if (Math.random() < 0.12) continue;
          seats.push([px + ca * u, hh, pz - sa * u, Math.random() * 6.28, rI]);
        }
      }
    }
    stand(0, -HZ - 0.2, 2 * (HX - RC) + 1, Math.PI, 3);
    stand(0, HZ + 0.2, 2 * (HX - RC) + 1, 0, 2);
    [-1, 1].forEach(function (s) {
      [-1, 1].forEach(function (zz) { stand(s * (HX + 0.2), zz * (GW / 2 + 0.3 + (HZ - RC - GW / 2 - 0.3) / 2), HZ - RC - GW / 2 - 0.3, s * Math.PI / 2, 2); });
    });
    // projecteurs aux coins
    var lamps = [];
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(function (q) {
      var x = q[0] * (HX + 3.4), z = q[1] * (HZ + 3.4);
      M.add(G.cyl6, m4(x, 3.5, z, 0.16, 7, 0.16), '#5B5F7A');
      M.add(G.box, m4(x, 7.2, z, 1.8, 1.1, 0.35, -0.5 * q[1], Math.atan2(q[0], q[1]), 0), '#2A2440');
      lamps.push([x, z, q]);
    });
    v.add(M.mesh());
    // lampes lumineuses (non éclairées)
    var lampMat = new T.MeshBasicMaterial({ color: 0xFFF6C8 });
    lamps.forEach(function (l) {
      for (var k = 0; k < 4; k++) {
        var mm = new T.Mesh(G.box, lampMat), ang = Math.atan2(l[2][0], l[2][1]);
        mm.scale.set(0.34, 0.34, 0.1);
        var lx = (k % 2 - 0.5) * 0.8, ly2 = (Math.floor(k / 2) - 0.5) * 0.5;
        mm.position.set(l[0] - Math.cos(ang) * lx * -1, 7.2 + ly2, l[1] + Math.sin(ang) * lx);
        mm.rotation.set(-0.5 * l[2][1], ang, 0);
        mm.position.x -= Math.sin(ang) * 0.2; mm.position.z -= Math.cos(ang) * 0.2;
        v.add(mm);
      }
    });
    // filets (texture quadrillée transparente)
    var netTex = v.canvasTex(64, 64, function (g, w, h) { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 5; for (var k = 0; k <= 64; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 64); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(64, k); g.stroke(); } });
    netTex.wrapS = netTex.wrapT = T.RepeatWrapping;
    [-1, 1].forEach(function (s, k) {
      var grp = new T.Group(); grp.position.set(s * HX, 0, 0);
      function pane(w, h, x, y, z, ry, rx, rpx, rpy) {
        var tx = netTex.clone(); tx.needsUpdate = true; tx.repeat.set(rpx, rpy);
        var me = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.75, side: T.DoubleSide, depthWrite: false }));
        me.position.set(x, y, z); me.rotation.set(rx || 0, ry || 0, 0); grp.add(me); return me;
      }
      var back = pane(GW, GH, s * GD, GH / 2, 0, Math.PI / 2, 0, GW * 2.2, GH * 2.2);
      pane(GD, GH, s * GD / 2, GH / 2, GW / 2, 0, 0, GD * 2.2, GH * 2.2); pane(GD, GH, s * GD / 2, GH / 2, -GW / 2, 0, 0, GD * 2.2, GH * 2.2);
      pane(GD, GW, s * GD / 2, GH, 0, 0, -Math.PI / 2, GD * 2.2, GW * 2.2);
      v.add(grp); S.net[s < 0 ? 0 : 1] = { g: grp, back: back, k: 0 };
      // écusson d'équipe derrière le but
      var lab = v.label(TEAMS[s < 0 ? 0 : 1].n.toUpperCase(), { size: 1.3, color: TEAMS[s < 0 ? 0 : 1].c });
      lab.position.set(s * (HX + GD + 3.2), 3.6, 0); v.add(lab);
    });
    // supporters (instances animées)
    var n = seats.length, body = new T.InstancedMesh(G.ico, new T.MeshLambertMaterial({ color: 0xffffff }), n), head = new T.InstancedMesh(G.sph, new T.MeshLambertMaterial({ color: 0xffffff }), n);
    var skins = ['#FFD9B8', '#E8B48A', '#B9805A', '#7A4E33', '#FFE3C7'], pal = [TEAMS[0].c, TEAMS[1].c, P.accent, P.accent2, '#FFD23F', '#FFFFFF', '#2EE6A8', '#9B5DE5'];
    var c = new T.Color();
    seats.forEach(function (s, k) {
      var tc = s[2] < 0 ? (Math.random() < 0.5 ? TEAMS[0].c : TEAMS[1].c) : pal[Math.floor(Math.random() * pal.length)];
      if (Math.abs(s[0]) > HX) tc = s[0] < 0 ? TEAMS[0].c : TEAMS[1].c;
      if (Math.random() < 0.3) tc = pal[Math.floor(Math.random() * pal.length)];
      body.setColorAt(k, c.set(tc)); head.setColorAt(k, c.set(skins[k % skins.length]));
    });
    body.frustumCulled = false; head.frustumCulled = false;
    v.add(body); v.add(head);
    S.crowd = { body: body, head: head, seats: seats, D: new T.Object3D() };
    v.decorRing(Math.max(HX, HZ) + 8, 22, { spread: 8 });
    // ballon : icosaèdre à facettes, « pentagones » colorés
    var bg = new T.IcosahedronGeometry(1, 1).toNonIndexed(), pos = bg.attributes.position.array, colA = [];
    var ico0 = new T.IcosahedronGeometry(1, 0), vp = ico0.attributes.position.array, V0 = [];
    for (var q = 0; q < vp.length; q += 3) { var vv = new T.Vector3(vp[q], vp[q + 1], vp[q + 2]).normalize(); if (!V0.some(function (w) { return w.distanceTo(vv) < 0.01; })) V0.push(vv); }
    var pc = ['#FF4F9A', '#FFD23F', '#2EE6A8', '#3A86FF'], cc = new T.Color(), cen = new T.Vector3();
    for (var f = 0; f < pos.length; f += 9) {
      cen.set((pos[f] + pos[f + 3] + pos[f + 6]) / 3, (pos[f + 1] + pos[f + 4] + pos[f + 7]) / 3, (pos[f + 2] + pos[f + 5] + pos[f + 8]) / 3).normalize();
      var bi2 = -1, bd = 0; V0.forEach(function (w, wi) { var d = w.dot(cen); if (d > bd) { bd = d; bi2 = wi; } });
      cc.set(bd > 0.9 ? pc[bi2 % 4] : '#FFFFFF');
      for (var kk = 0; kk < 3; kk++) colA.push(cc.r, cc.g, cc.b);
    }
    bg.setAttribute('color', new T.Float32BufferAttribute(colA, 3)); bg.computeVertexNormals();
    var ball = new T.Group(), core = new T.Mesh(bg, new T.MeshLambertMaterial({ vertexColors: true }));
    var outl = new T.Mesh(bg, new T.MeshBasicMaterial({ color: 0x1E1A3A, side: T.BackSide })); outl.scale.setScalar(1.09);
    var fireM = new T.Mesh(G.ico1, new T.MeshBasicMaterial({ color: 0xFF7A1A, transparent: true, opacity: 0.45, depthWrite: false })); fireM.scale.setScalar(1.35 * 2); fireM.visible = false;
    ball.add(core); ball.add(outl); ball.add(fireM);
    v.add(ball);
    S.ball = { g: ball, core: core, fire: fireM, sh: v.blob(1.3), ring: null, px: 0, pz: 0 };
    // marqueur au sol sous le ballon (anneau)
    var ring = new T.Mesh(new T.RingGeometry(0.85, 1, 28), new T.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.5, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; v.add(ring); S.ball.ring = ring;
  }

  /* --------- extras par joueur : anneau d'équipe, brassard, étoiles d'étourdissement --------- */
  function extras(v, pid, tm) {
    var e = S.ex[pid]; if (e && e.tm === tm) return e;
    var av = v.avatar(pid), T = v.THREE, G = v.geo;
    if (e) { av.root.remove(e.grp); }
    var grp = new T.Group(), col = TEAMS[tm].c;
    var ring = new T.Mesh(new T.RingGeometry(0.5, 0.66, 24), new T.MeshBasicMaterial({ color: new T.Color(col), transparent: true, opacity: 0.9, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.025; ring.renderOrder = 2; grp.add(ring);
    var band = new T.Mesh(G.tor, v.mat(col)); band.rotation.x = Math.PI / 2; band.scale.set(0.82, 0.82, 0.55); band.position.y = 0.42; av.g.add(band);
    var stars = new T.Group(); stars.position.y = 1.2; stars.visible = false;
    for (var k = 0; k < 3; k++) { var s = new T.Mesh(G.octa, new T.MeshBasicMaterial({ color: 0xFFD23F })); s.scale.setScalar(0.18); s.position.set(Math.cos(k * 2.09) * 0.38, 0, Math.sin(k * 2.09) * 0.38); stars.add(s); }
    grp.add(stars);
    var aura = new T.Mesh(new T.TorusGeometry(0.75, 0.05, 6, 24), new T.MeshBasicMaterial({ color: 0xFF4F9A, transparent: true, opacity: 0.8 }));
    aura.rotation.x = Math.PI / 2; aura.position.y = 0.5; aura.visible = false; grp.add(aura);
    av.root.add(grp);
    e = S.ex[pid] = { tm: tm, grp: grp, ring: ring, stars: stars, aura: aura, band: band };
    return e;
  }

  function teamOfMe(snap, ctx) { var t = -1; snap.P.forEach(function (e) { if (e[0] === ctx.me) t = e[5]; }); return t; }
  function fmt(t) { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }

  function render(snap, ctx) {
    if (!S) return;
    S.ctx = ctx;
    var prev = S.snap; S.snap = snap;
    var ents = {};
    snap.P.forEach(function (e) { ents[e[0]] = { x: e[1], z: e[2], a: e[3], f: String(e[4]), tm: String(e[5]) }; });
    ents.__ball = { x: snap.B[0], y: snap.B[1], z: snap.B[2], r: snap.B[5] };
    S.ip.push(snap.T, ents);
    S.myTeam = teamOfMe(snap, ctx);
    S.hud.countdown(snap.ph === 'cd' ? snap.cd : 0);
    // tableau de score
    var u = S.ui, c = u.cache;
    if (c.a !== snap.sc[0]) { c.a = snap.sc[0]; u.sA.textContent = snap.sc[0]; if (prev) bump(u.sA); }
    if (c.b !== snap.sc[1]) { c.b = snap.sc[1]; u.sB.textContent = snap.sc[1]; if (prev) bump(u.sB); }
    var clk = snap.gold ? 'BUT EN OR' : fmt(snap.left);
    if (c.clk !== clk) { c.clk = clk; u.clock.textContent = clk; u.clock.classList.toggle('hot', !snap.gold && snap.left <= 10 && snap.ph !== 'cd'); u.clock.classList.toggle('gold', !!snap.gold); }
    var mineCls = S.myTeam === 0 ? 'me-a' : S.myTeam === 1 ? 'me-b' : '';
    if (c.mine !== mineCls) { c.mine = mineCls; u.board.classList.remove('me-a', 'me-b'); if (mineCls) u.board.classList.add(mineCls); }
    var me = null; snap.P.forEach(function (e) { if (e[0] === ctx.me) me = e; });
    S.ctl.enable((snap.ph === 'run' || snap.ph === 'goal') && !ctx.spectating && !!me);
    if (me) {
      S.ctl.cooldown('elan', me[6]);
      S.ctl.setLabel('tir', (me[4] & 32) ? 'SUPER' : 'Tir');
      var pill = (me[4] & 32) ? '🔥 Super-tir prêt !' : (me[4] & 16) ? '🧲 Aimant actif' : snap.mega ? '⚽ Méga-ballon ' + snap.mega + ' s' : '';
      if (c.pill !== pill) { c.pill = pill; u.pill.textContent = pill; u.pill.classList.toggle('on', !!pill); }
    }
    if (snap.ph === 'cd' && (!prev || prev.ph !== 'cd') && S.myTeam >= 0 && !ctx.spectating) {
      S.hud.note('Tu joues chez les ' + TEAMS[S.myTeam].n + ' — marque dans le but ' + (S.myTeam === 0 ? 'bleu' : 'rouge') + ' !', 3200);
    }
    if (snap.ph === 'ko' && prev && prev.ph !== 'ko') S.hud.big('Engagement !', 1100, 'small');
    if (snap.ph === 'end' && !S.endShown) {
      S.endShown = true;
      var w = snap.win;
      var title = w < 0 ? 'Match nul !' : 'Victoire des ' + TEAMS[w].n + ' !';
      S.hud.big(w < 0 ? 'Fin du match' : (w === S.myTeam ? 'Victoire !' : 'Fin du match'), 1600, w === S.myTeam ? 'go' : '');
      ctx.sfx(w >= 0 && w === S.myTeam ? 'fanfare' : 'win');
      setTimeout(function () {
        if (!S || !S.snap || S.snap.ph !== 'end') return;
        var stats = {}; S.snap.P.forEach(function (e) { stats[e[0]] = e; });
        var rows = (S.snap.rk || []).filter(function (pid) { return stats[pid]; }).map(function (pid) {
          var e = stats[pid];
          return { pid: pid, v: e[7] + (e[7] > 1 ? ' buts' : ' but'), sub: TEAMS[e[5]].n + (e[8] ? ' · ' + e[8] + ' passe' + (e[8] > 1 ? 's' : '') : '') };
        });
        S.hud.end(title + '  ' + S.snap.sc[0] + ' – ' + S.snap.sc[1], rows);
      }, 1300);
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
  function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  function pname(pid) { var p = S.ctx.player && S.ctx.player(pid); return p ? p.name : '?'; }

  function playEvent(e, ctx) {
    var v = S.view, type = e[1], x = e[2], z = e[3];
    if (type === 'goal') {
      var tm = e[4], scorer = e[5], assist = e[6], og = e[7], mine = tm === S.myTeam;
      S.hud.big('BUT !', 2000, mine || S.myTeam < 0 ? 'go' : 'bad');
      var txt = og ? 'Contre son camp ! Point pour les ' + TEAMS[tm].n : scorer ? pname(scorer) + ' marque pour les ' + TEAMS[tm].n + (assist ? ' (passe de ' + pname(assist) + ')' : '') : 'But des ' + TEAMS[tm].n + ' !';
      S.hud.note(txt, 2600);
      ctx.sfx(mine ? 'fanfare' : S.myTeam < 0 ? 'win' : 'bad'); ctx.vibrate(mine ? [60, 40, 60] : 80);
      if (scorer === ctx.me) ctx.trophy && ctx.trophy('foot', 1);
      S.crowdExcite = 3.2; S.goalSide = x > 0 ? 1 : -1;
      if (v) {
        v.shake(0.9);
        var gx = S.goalSide * (HX + 0.8);
        v.confetti(gx, 2.4, -GW / 2, { count: 50 }); v.confetti(gx, 2.4, GW / 2, { count: 50 }); v.confetti(gx, 1.5, 0, { count: 40, color: [TEAMS[tm].c, '#FFFFFF', '#FFD23F'] });
        v.burst(x, 1, z, { color: [TEAMS[tm].c, '#FFFFFF'], count: 34, speed: 9 });
        S.fireworks = 2.4;
        var n = S.net[S.goalSide < 0 ? 0 : 1]; if (n) n.k = 1;
      }
      return;
    }
    if (!v) return;
    if (type === 'kick') {
      var pid = e[4], kind = e[5];
      v.dust(x, 0.1, z, { count: kind === 'f' ? 10 : 5 });
      v.burst(x, 0.5, z, { color: kind === 'f' ? ['#FF7A1A', '#FFD23F', '#FF3D3D'] : ['#FFFFFF', '#FFD23F'], count: kind === 'f' ? 26 : 8, speed: kind === 'f' ? 8 : 4, size: 0.14 });
      if (kind === 'f') { v.shake(0.45); ctx.tone(110, 0.25, 'sawtooth'); }
      if (pid === ctx.me) { ctx.tone(kind === 's' ? 220 : 300, 0.08, 'square'); ctx.vibrate(18); if (kind === 'p') v.popText(x, 1.6, z, 'Passe !', '#2EE6A8'); }
      else ctx.tone(kind === 's' ? 170 : 240, 0.05, 'triangle');
    } else if (type === 'hit') {
      v.dust(x, 0, z, { count: 10 }); v.flash(e[4], '#FFFFFF', 0.35);
      v.burst(x, 1, z, { color: ['#FFD23F', '#FFFFFF'], count: 10, speed: 5 });
      if (e[4] === ctx.me) { v.shake(0.55); ctx.sfx('bad'); ctx.vibrate(60); }
      else if (e[5] === ctx.me) { ctx.sfx('tap'); v.popText(x, 1.8, z, 'Bam !', '#FF4F9A'); }
    } else if (type === 'burn') {
      v.burst(x, 0.8, z, { color: ['#FF7A1A', '#FFD23F', '#FF3D3D'], count: 22, speed: 6 }); v.flash(e[4], '#FF7A1A', 0.5);
      v.popText(x, 1.8, z, 'Brûlé !', '#FF7A1A');
      if (e[4] === ctx.me) { v.shake(0.6); ctx.vibrate(80); }
    } else if (type === 'post') {
      v.popText(x, 2.6, z, 'Poteau !', '#FFFFFF'); v.shake(0.35); ctx.sfx('alert'); S.crowdExcite = Math.max(S.crowdExcite, 1);
    } else if (type === 'wall') {
      v.dust(x, 0.4, z, { count: 4, color: '#FFFFFF' }); ctx.tone(90 + Math.min(10, e[4]) * 6, 0.06, 'square');
    } else if (type === 'bounce') {
      ctx.tone(140, 0.04, 'sine');
    } else if (type === 'dash') {
      v.dust(x, 0, z, { count: 6 });
      if (e[4] === ctx.me) ctx.sfx('whoosh');
    } else if (type === 'spawn') {
      v.burst(x, 1, z, { color: ['#FFD23F', '#FFFFFF', '#FF4F9A'], count: 18, speed: 5 });
      S.hud.note('Bonus : ' + BONUS[e[4]] + ' !', 1600); ctx.sfx('join');
    } else if (type === 'bonus') {
      v.burst(x, 1, z, { color: ['#FFD23F', '#FFFFFF', '#2EE6A8'], count: 26, speed: 6 });
      v.popText(x, 2, z, BONUS[e[5]] + ' !', '#FFD23F', { size: 1.1 });
      if (e[4] === ctx.me) { ctx.sfx('ding'); ctx.vibrate(30); }
      else S.hud.note(pname(e[4]) + ' : ' + BONUS[e[5]], 1400);
    } else if (type === 'gold') {
      S.hud.big('But en or !', 1800, 'go'); S.hud.note('Égalité : le prochain but gagne !', 2400); ctx.sfx('alert');
    } else if (type === 'megaoff') {
      v.burst(x, 1, z, { color: ['#FFFFFF'], count: 12, speed: 4 });
    }
  }

  // caméra : suit le ballon ; mon équipe attaque toujours vers la droite (paysage) ou vers le haut (portrait)
  function camTheta(v) {
    var tm = S.myTeam;
    if (tm < 0) tm = 0;
    if (!v.portrait) return tm === 0 ? 0 : Math.PI;
    return tm === 0 ? -Math.PI / 2 : Math.PI / 2;
  }
  function frame(dt, v, t) {
    if (!S || !S.snap || !S.ball) return;
    var snap = S.snap, ctx = S.ctx, T = v.THREE;
    // joueurs
    var keep = {};
    S.ip.ids().forEach(function (pid) {
      if (pid === '__ball') return;
      var o = S.ip.get(pid); if (!o) return;
      keep[pid] = 1;
      var f = +o.f, tm = +o.tm;
      var av = v.avatar(pid), ex = extras(v, pid, tm);
      var win = snap.ph === 'end' && snap.win === tm;
      var cele = snap.ph === 'goal' && snap.lg === tm;
      v.animAvatar(av, { x: o.x, z: o.z, a: o.a, dash: !!(f & 1), stun: !!(f & 2), win: win || cele, groundY: 0, scale: 1.35 }, dt);
      if (f & 8) { av.g.rotation.x = -0.35; av.feet[0].position.z = av.fb[0].z + 0.35; av.feet[0].position.y = av.fb[0].y + 0.15; }
      ex.stars.visible = !!(f & 2); if (f & 2) ex.stars.rotation.y = t * 6;
      ex.aura.visible = !!(f & 48);
      if (f & 48) { ex.aura.material.color.set((f & 32) ? '#FF7A1A' : '#FF4F9A'); ex.aura.rotation.z = t * 4; var sc = 1 + Math.sin(t * 10) * 0.08; ex.aura.scale.set(sc, sc, sc); if ((f & 32) && Math.random() < dt * 14) v.burst(o.x, 0.3, o.z, { color: ['#FF7A1A', '#FFD23F'], count: 1, speed: 1.2, gravity: -3, size: 0.12, life: 0.5 }); }
      ex.ring.material.opacity = (f & 4) ? 1 : 0.8;
      var rs = (f & 4) ? 1.2 + Math.sin(t * 12) * 0.06 : 1; ex.ring.scale.set(rs, rs, rs);
    });
    v.prune(keep);
    Object.keys(S.ex).forEach(function (pid) { if (!keep[pid]) delete S.ex[pid]; });
    // ballon
    var b = S.ip.get('__ball'), B = S.ball;
    if (b) {
      var r = b.r || BR;
      B.g.position.set(b.x, b.y + r, b.z); B.g.scale.setScalar(r);
      var mx = b.x - B.px, mz = b.z - B.pz, dist = hyp(mx, mz);
      if (dist > 0.0001 && dist < 3) {
        var ax = new T.Vector3(mz, 0, -mx).normalize(), q = new T.Quaternion().setFromAxisAngle(ax, dist / r);
        B.core.quaternion.premultiply(q);
      }
      var spd = dt > 0 ? dist / dt : 0;
      B.px = b.x; B.pz = b.z;
      B.sh.position.set(b.x, 0.03, b.z); var ss = r * 2.2 * clamp(1 - b.y * 0.15, 0.4, 1); B.sh.scale.set(ss, 1, ss);
      B.ring.position.set(b.x, 0.02, b.z); B.ring.scale.setScalar(r * 1.35 + Math.sin(t * 6) * 0.05); B.ring.material.opacity = 0.35 + Math.min(0.4, b.y * 0.2);
      var fire = !!snap.B[6]; B.fire.visible = fire; if (fire) { B.fire.rotation.y = t * 9; B.fire.scale.setScalar(1.25 + Math.sin(t * 30) * 0.1); }
      S.trailT -= dt;
      if (spd > 13 && S.trailT <= 0) { S.trailT = 0.03; v.burst(b.x, b.y + r, b.z, { color: fire ? ['#FF7A1A', '#FFD23F', '#FF3D3D'] : ['#FFFFFF', '#FFF2B3'], count: fire ? 3 : 1, speed: 0.6, gravity: 0, size: fire ? 0.22 : 0.14, life: 0.35 }); }
    }
    // bonus
    var bon = snap.bon;
    if (bon && bon[0] !== S.bonId) { removeBonus(v); S.bonId = bon[0]; S.bonM = makeBonus(v, bon[1]); S.bonM.position.set(bon[2], 0, bon[3]); S.bonM.userData.born = t; }
    if (!bon && S.bonM) { removeBonus(v); S.bonId = 0; }
    if (S.bonM) {
      var age = t - S.bonM.userData.born, k = Math.min(1, age / 0.35), blink = bon[4] < 3 ? (Math.sin(t * 20) > 0 ? 1 : 0.3) : 1;
      S.bonM.userData.item.rotation.y = t * 2.2; S.bonM.userData.item.position.y = 1 + Math.sin(t * 3) * 0.18;
      S.bonM.scale.setScalar(k * (0.85 + 0.15 * blink));
      S.bonM.userData.beam.material.opacity = 0.25 + Math.sin(t * 5) * 0.08;
    }
    // filets (bombés après un but)
    S.net.forEach(function (n) { if (!n) return; n.k = Math.max(0, n.k - dt * 1.6); var bulge = Math.sin(n.k * Math.PI) * 0.5; n.g.scale.set(1 + bulge * 0.35, 1, 1 + bulge * 0.08); });
    // feux d'artifice après un but
    if (S.fireworks > 0) {
      S.fireworks -= dt;
      if (Math.random() < dt * 5) {
        var fx = (Math.random() - 0.5) * 2 * HX, fz = -HZ - 3 - Math.random() * 4;
        v.burst(fx, 7 + Math.random() * 4, fz, { color: [['#FF4F9A', '#FFD23F'], ['#2EE6A8', '#FFFFFF'], ['#3A86FF', '#FFD23F']][Math.floor(Math.random() * 3)], count: 26, speed: 7, gravity: 5, life: 1.1, size: 0.2 });
      }
    }
    // supporters
    if (S.crowd) {
      S.crowdExcite = Math.max(0, S.crowdExcite - dt);
      var Cr = S.crowd, D = Cr.D, ex2 = Math.min(1, S.crowdExcite), endW = snap.ph === 'end' ? 0.6 : 0;
      for (var i = 0; i < Cr.seats.length; i++) {
        var s = Cr.seats[i], amp = 0.04 + Math.max(ex2, endW) * 0.4, hop = Math.abs(Math.sin(t * (ex2 > 0 ? 9 : 2.2) + s[3])) * amp;
        D.position.set(s[0], s[1] + 0.25 + hop, s[2]); D.rotation.set(0, s[3], 0); D.scale.set(0.42, 0.55, 0.42); D.updateMatrix(); Cr.body.setMatrixAt(i, D.matrix);
        D.position.y += 0.4; D.scale.set(0.3, 0.3, 0.3); D.updateMatrix(); Cr.head.setMatrixAt(i, D.matrix);
      }
      Cr.body.instanceMatrix.needsUpdate = true; Cr.head.instanceMatrix.needsUpdate = true;
    }
    // caméra
    var thT = camTheta(v);
    if (S.theta === null) S.theta = thT; else S.theta += P3().wrapA(thT - S.theta) * Math.min(1, dt * 3);
    var por = v.portrait, el = (por ? 62 : 52) * Math.PI / 180, vfov = por ? 60 : 44;
    if (v.camera.fov !== vfov) { v.camera.fov = vfov; v.camera.updateProjectionMatrix(); }
    var aspect = v.w / v.h, tanV = Math.tan(vfov * Math.PI / 360), tanH = tanV * aspect;
    var A = por ? HZ + 0.9 : 11.5, Bd = por ? 11 : HZ + 2;
    var Dd = Math.max(A / tanH, Bd * Math.sin(el) / tanV);
    var bx = b ? b.x : 0, bz = b ? b.z : 0, fxT, fzT;
    if (snap.ph === 'goal' && S.goalSide) { fxT = S.goalSide * (HX - 3); fzT = 0; Dd *= 0.72; }
    else if (snap.ph === 'end') { fxT = 0; fzT = 0; Dd *= 1.02; }
    else {
      fxT = clamp(bx * (por ? 0.55 : 0.75), -(por ? 5 : 5.5), por ? 5 : 5.5);
      fzT = clamp(bz * (por ? 0.3 : 0.4), -2.5, 2.5);
    }
    var kc = Math.min(1, dt * 3.2);
    S.fx += (fxT - S.fx) * kc; S.fz += (fzT - S.fz) * kc; S.D += (Dd - S.D) * Math.min(1, dt * 2.5);
    var ce = Math.cos(el) * S.D, cam = v.cam;
    cam.mode = 'free';
    cam.look.set(S.fx, 0, S.fz);
    cam.pos.set(S.fx + Math.sin(S.theta) * ce, Math.sin(el) * S.D, S.fz + Math.cos(S.theta) * ce);
    cam.init = true;
    v.scene.fog.near = S.D + 10; v.scene.fog.far = S.D + 80;
    // entrée : joystick écran → monde (selon l'angle de la caméra)
    sendMove(v);
    // flèche vers mon joueur s'il sort de l'écran ; mini-carte
    pointer(v);
    if (t - S.radarAt > 0.066) { S.radarAt = t; radar(v); }
  }
  function sendMove(v) {
    var c = S.ctl.vec(), th = S.theta || 0, rx = Math.cos(th), rz = -Math.sin(th), dx = Math.sin(th), dz = Math.cos(th);
    var wx = c.x * rx + c.z * dx, wz = c.x * rz + c.z * dz;
    wx = Math.round(wx * 20) / 20; wz = Math.round(wz * 20) / 20;
    var key = wx + ',' + wz, now = performance.now();
    if (key === S.lastMv || now - S.lastMvAt < 55) return;
    S.lastMv = key; S.lastMvAt = now;
    if (!S.ctx.spectating) S.ctx.send({ t: 'mv', x: wx, z: wz });
  }
  function pointer(v) {
    var av = v.avatars[S.ctx.me], ar = S.ui.arrow;
    if (!av || S.ctx.spectating) { ar.style.display = 'none'; return; }
    var p = new v.THREE.Vector3(av.root.position.x, 0.6, av.root.position.z).project(v.camera);
    var out = p.z > 1 || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.92;
    if (!out) { if (ar.style.display !== 'none') ar.style.display = 'none'; return; }
    var x = p.x, y = p.y; if (p.z > 1) { x = -x; y = -y; }
    var m = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.82), ex = x / m, ey = y / m;
    ar.style.display = 'block';
    ar.style.left = ((ex + 1) / 2 * 100) + '%'; ar.style.top = ((1 - ey) / 2 * 100) + '%';
    ar.style.transform = 'translate(-50%,-50%) rotate(' + Math.atan2(-y, x) + 'rad)';
  }
  function radar(v) {
    var cv = S.ui.radar, g = cv.getContext('2d'), por = v.portrait;
    var W = por ? 80 : 132, H = por ? 132 : 80;
    if (cv.width !== W) { cv.width = W; cv.height = H; }
    var th = S.theta || 0, rx = Math.cos(th), rz = -Math.sin(th), dx = Math.sin(th), dz = Math.cos(th);
    var sc = (W - 10) / (por ? 2 * HZ : 2 * HX + 2 * GD), sc2 = (H - 10) / (por ? 2 * HX + 2 * GD : 2 * HZ); sc = Math.min(sc, sc2);
    function pt(x, z) { return [W / 2 + (x * rx + z * rz) * sc, H / 2 + (x * dx + z * dz) * sc]; }
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(30,26,58,0.55)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5;
    var c = [pt(-HX, -HZ), pt(HX, -HZ), pt(HX, HZ), pt(-HX, HZ)];
    g.beginPath(); g.moveTo(c[0][0], c[0][1]); for (var i = 1; i < 4; i++) g.lineTo(c[i][0], c[i][1]); g.closePath(); g.stroke();
    var m0 = pt(0, -HZ), m1 = pt(0, HZ); g.beginPath(); g.moveTo(m0[0], m0[1]); g.lineTo(m1[0], m1[1]); g.stroke();
    [-1, 1].forEach(function (s) {
      var a = pt(s * HX, -GW / 2), b2 = pt(s * (HX + GD), GW / 2);
      g.fillStyle = TEAMS[s < 0 ? 0 : 1].c; g.fillRect(Math.min(a[0], b2[0]), Math.min(a[1], b2[1]), Math.abs(b2[0] - a[0]) || 3, Math.abs(b2[1] - a[1]) || 3);
    });
    S.snap.P.forEach(function (e) {
      var o = S.ip.get(e[0]) || { x: e[1], z: e[2] }, p = pt(o.x, o.z), me = e[0] === S.ctx.me;
      g.beginPath(); g.arc(p[0], p[1], me ? 4.5 : 3.2, 0, 7); g.fillStyle = TEAMS[e[5]].c; g.fill();
      g.lineWidth = me ? 2 : 1; g.strokeStyle = me ? '#FFFFFF' : '#1E1A3A'; g.stroke();
    });
    var b = S.ip.get('__ball'); if (b) { var bp = pt(b.x, b.z); g.beginPath(); g.arc(bp[0], bp[1], 3, 0, 7); g.fillStyle = '#FFD23F'; g.fill(); g.strokeStyle = '#1E1A3A'; g.lineWidth = 1; g.stroke(); }
  }

  function makeBonus(v, ty) {
    var T = v.THREE, G = v.geo, grp = new T.Group(), item = new T.Group();
    var col = ty === 'mega' ? '#FFD23F' : ty === 'aimant' ? '#FF4F9A' : '#FF7A1A';
    var pad = new T.Mesh(new T.RingGeometry(0.55, 0.85, 24), new T.MeshBasicMaterial({ color: new T.Color(col), transparent: true, opacity: 0.85, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2; pad.position.y = 0.03; grp.add(pad);
    var beam = new T.Mesh(new T.CylinderGeometry(0.55, 0.7, 6, 12, 1, true), new T.MeshBasicMaterial({ color: new T.Color(col), transparent: true, opacity: 0.25, depthWrite: false, side: T.DoubleSide }));
    beam.position.y = 3; grp.add(beam);
    var box = new T.Mesh(G.box, v.mat(col, { emissive: new T.Color(col).multiplyScalar(0.25) })); box.scale.setScalar(0.62); box.rotation.set(0.6, 0, 0.6); item.add(box);
    var edge = new T.Mesh(G.box, new T.MeshBasicMaterial({ color: 0x1E1A3A, side: T.BackSide })); edge.scale.setScalar(0.7); edge.rotation.copy(box.rotation); item.add(edge);
    if (ty === 'mega') { var bl = new T.Mesh(G.ico1, v.mat('#FFFFFF')); bl.scale.setScalar(0.5); bl.position.y = 0.65; item.add(bl); }
    else if (ty === 'aimant') { var tor = new T.Mesh(new T.TorusGeometry(0.28, 0.1, 6, 12, Math.PI), v.mat('#E63946')); tor.position.y = 0.72; tor.rotation.z = Math.PI; item.add(tor); }
    else { var fl = new T.Mesh(G.cone6, v.mat('#FFD23F')); fl.scale.set(0.25, 0.55, 0.25); fl.position.y = 0.8; item.add(fl); }
    var lab = v.label(BONUS[ty], { size: 1.0, color: col }); lab.position.y = 2.4; grp.add(lab);
    grp.add(item); grp.userData.item = item; grp.userData.beam = beam;
    v.add(grp);
    var shd = v.blob(1); shd.position.y = 0.03; grp.add(shd);
    return grp;
  }
  function removeBonus(v) {
    if (!S.bonM) return;
    v.scene.remove(S.bonM);
    S.bonM.traverse(function (o) { if (o.material && o.material.map) o.material.map.dispose(); });
    S.bonM = null;
  }
  function unmount() {
    if (!S) return;
    S.h.dispose(); S.ctl.dispose(); S.hud.dispose();
    if (S.el.parentNode) S.el.parentNode.removeChild(S.el);
    S = null;
  }

  Core.registerGame({
    id: 'foot', n: 'Foot-boom',
    desc: 'Foot en 3D, deux équipes, un ballon géant qui rebondit partout. Dribble en courant dans le ballon, frappe (visée automatique), bouscule les adversaires et ramasse les bonus !',
    how: 'Joystick : courir · « Tir » : frapper (vise tout seul) · « Élan » : foncer et bousculer',
    min: 2, max: 8, orient: 'any', botLevels: true,
    icon: '<svg viewBox="0 0 64 64"><path d="M6 50 L14 44 M8 58 L18 50 M16 60 L22 52" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/><circle cx="36" cy="30" r="22" fill="#FFFFFF" stroke="#1E1A3A" stroke-width="3"/><path d="M36 20 L45 27 L42 38 L30 38 L27 27 Z" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M36 20 V9 M45 27 L56 23 M42 38 L49 47 M30 38 L23 47 M27 27 L16 23" stroke="#1E1A3A" stroke-width="3"/><path d="M50 6 L54 12 L60 10" fill="none" stroke="#FFD23F" stroke-width="3" stroke-linecap="round"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, snapshot: snapshot, bot: bot,
    mount: mount, render: render, unmount: unmount,
    _test: { walls: walls, aim: aim, C: { HX: HX, HZ: HZ, GW: GW } }
  });
})(typeof window !== 'undefined' ? window : globalThis);
