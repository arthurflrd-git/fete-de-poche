/* Bataille de boules de neige (id: neige) — bataille libre en 3D, 2 à 8 joueurs, 90 s.
 * Joystick pour bouger ; « Lancer » : boule à visée automatique (adversaire visible le plus proche, en priorité devant soi),
 * trajectoire en cloche avec temps de vol (on peut esquiver) ; maintenir « Lancer » = super boule (plus grosse, plus rapide, 2 pts).
 * 3 boules max : on recharge sur les tas de neige ou en maintenant « Ramasser ». Les murs, arbres et fortins arrêtent les boules.
 * Touché = +1 pour le lanceur, la victime est gelée 1,2 s puis invulnérable un instant ; pas d'élimination.
 * Bonus : boule géante (éclabousse autour), triple tir, bonhomme bouclier. 15 dernières secondes : « Tempête », points ×2.
 * Classement : points, puis le moins de touches reçues. Le décor suit le thème (boules de sable à la plage, etc.).
 * Hôte autoritaire (60 Hz en sous-pas) ; les boules sont envoyées par paramètres de tir et recalculées côté client.
 */
(function (global) {
  'use strict';
  var R = 11, PR = 0.45, STEP = 1 / 60, GAME_S = 90, CD_S = 3, STORM_AT = 75, AMMO = 3, SPD = 5.4, SPD_CHG = 3.3;
  var CHG_T = 0.7, FZ = 1.2, INV = 2.6, THROW_CD = 0.3, PILE_R = 1.1, PILE_DT = 0.26, SCOOP_T = 0.5, Y0 = 1.0;
  var KINDS = [
    { br: 0.2, v: 13, pts: 1, yt: 0.62, splash: 0 },     // normale
    { br: 0.32, v: 19, pts: 2, yt: 0.62, splash: 0 },    // super (chargée)
    { br: 0.52, v: 11.5, pts: 2, yt: 0.75, splash: 1.6 } // géante (bonus)
  ];
  var PW_N = { g: 3, t: 3 }, SHIELD_HITS = 2, SHIELD_S = 15;
  function P3() { return global.Party3D; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function wrapA(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

  /* ------------------------------ terrain (pur, déterministe) ------------------------------ */
  // obstacle = capsule {x1,z1,x2,z2,r,h,k,v} : k = 'mur' | 'tour' | 'arbre' | 'gros'
  var LC = {};
  function layout(seed) {
    if (LC[seed]) return LC[seed];
    var rnd = P3().rng(seed), O = [], piles = [[0, 0]];
    var rot = Math.floor(rnd() * 6) * Math.PI / 3 + rnd() * 0.4;
    function ob(x1, z1, x2, z2, r, h, k) { O.push({ x1: r2(x1), z1: r2(z1), x2: r2(x2), z2: r2(z2), r: r, h: h, k: k, v: Math.floor(rnd() * 1000) }); }
    function wall(x1, z1, x2, z2) { ob(x1, z1, x2, z2, 0.38, 1.15, 'mur'); }
    function pt(a, d) { return [Math.sin(a) * d, Math.cos(a) * d]; }
    // fortin central (avec un tas de neige au milieu : très disputé)
    if (rnd() < 0.5) {
      var h = 2.5, g = 0.8, ra = rnd() < 0.5 ? 0 : Math.PI / 4;
      for (var s = 0; s < 4; s++) {
        var a = ra + s * Math.PI / 2, nx = Math.sin(a), nz = Math.cos(a), tx = Math.cos(a), tz = -Math.sin(a);
        wall(nx * h - tx * h, nz * h - tz * h, nx * h - tx * g, nz * h - tz * g);
        wall(nx * h + tx * g, nz * h + tz * g, nx * h + tx * h, nz * h + tz * h);
        ob(nx * h + tx * h, nz * h + tz * h, nx * h + tx * h, nz * h + tz * h, 0.55, 1.8, 'tour');
      }
    } else {
      var rr = 2.7, o0 = rot + Math.PI / 6;
      for (var i = 0; i < 3; i++) {
        var b0 = o0 + i * Math.PI * 2 / 3 + 0.38, b1 = o0 + (i + 1) * Math.PI * 2 / 3 - 0.38, bm = (b0 + b1) / 2;
        var p0 = pt(b0, rr), pm = pt(bm, rr), p1 = pt(b1, rr);
        wall(p0[0], p0[1], pm[0], pm[1]); wall(pm[0], pm[1], p1[0], p1[1]);
        ob(pm[0], pm[1], pm[0], pm[1], 0.55, 1.8, 'tour');
      }
    }
    // anneau du milieu : 6 abris variés
    var types = ['mur', 'arbres', 'chevron', 'gros', 'mur', 'arbres'];
    for (var q = types.length - 1; q > 0; q--) { var j = Math.floor(rnd() * (q + 1)), tmp = types[q]; types[q] = types[j]; types[j] = tmp; }
    types.forEach(function (ty, k) {
      var a = rot + k * Math.PI / 3, d = 6.3 + rnd() * 0.5, c = pt(a, d), tx = Math.cos(a), tz = -Math.sin(a), nx = Math.sin(a), nz = Math.cos(a);
      if (ty === 'mur') { var L = 1.4 + rnd() * 0.3; wall(c[0] - tx * L, c[1] - tz * L, c[0] + tx * L, c[1] + tz * L); }
      else if (ty === 'chevron') {
        wall(c[0] - tx * 1.5 + nx * 0.7, c[1] - tz * 1.5 + nz * 0.7, c[0], c[1]);
        wall(c[0], c[1], c[0] + tx * 1.5 + nx * 0.7, c[1] + tz * 1.5 + nz * 0.7);
      } else if (ty === 'arbres') {
        var n = 2 + (rnd() < 0.4 ? 1 : 0);
        for (var m = 0; m < n; m++) { var off = (m - (n - 1) / 2) * 1.15, j2 = (rnd() - 0.5) * 0.6; ob(c[0] + tx * off + nx * j2, c[1] + tz * off + nz * j2, c[0] + tx * off + nx * j2, c[1] + tz * off + nz * j2, 0.5, 2.6, 'arbre'); }
      } else ob(c[0], c[1], c[0], c[1], 0.85, 1.6, 'gros');
    });
    // tas de neige extérieurs
    for (var p = 0; p < 4; p++) { var pp = pt(rot + Math.PI / 6 + p * Math.PI / 2, 8.6); piles.push([r2(pp[0]), r2(pp[1])]); }
    // bordure : quelques arbres et petits murets
    for (var e = 0; e < 6; e++) {
      if (rnd() < 0.3) continue;
      var ae = rot + e * Math.PI / 3 + (rnd() - 0.5) * 0.3, ce = pt(ae, 9.7);
      if (rnd() < 0.6) ob(ce[0], ce[1], ce[0], ce[1], 0.5, 2.6, 'arbre');
      else { var te = [Math.cos(ae) * 0.8, -Math.sin(ae) * 0.8]; wall(ce[0] - te[0], ce[1] - te[1], ce[0] + te[0], ce[1] + te[1]); }
    }
    var out = { O: O, piles: piles, rot: rot };
    LC[seed] = out;
    return out;
  }
  // vecteur (point → point le plus proche du segment de l'obstacle)
  function closest(o, px, pz) {
    var dx = o.x2 - o.x1, dz = o.z2 - o.z1, l2 = dx * dx + dz * dz;
    var t = l2 > 1e-9 ? clamp(((px - o.x1) * dx + (pz - o.z1) * dz) / l2, 0, 1) : 0;
    return [o.x1 + dx * t, o.z1 + dz * t];
  }
  function ptSeg(px, pz, ax, az, bx, bz) {
    var dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 > 1e-9 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
    var cx = ax + dx * t - px, cz = az + dz * t - pz; return Math.sqrt(cx * cx + cz * cz);
  }
  function cross(ax, az, bx, bz) { return ax * bz - az * bx; }
  function segSeg(ax, az, bx, bz, cx, cz, dx, dz) {
    var r1x = bx - ax, r1z = bz - az, r2x = dx - cx, r2z = dz - cz, den = cross(r1x, r1z, r2x, r2z);
    if (Math.abs(den) > 1e-9) {
      var t = cross(cx - ax, cz - az, r2x, r2z) / den, u = cross(cx - ax, cz - az, r1x, r1z) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0;
    }
    return Math.min(ptSeg(ax, az, cx, cz, dx, dz), ptSeg(bx, bz, cx, cz, dx, dz), ptSeg(cx, cz, ax, az, bx, bz), ptSeg(dx, dz, ax, az, bx, bz));
  }
  function blocked(L, ax, az, bx, bz, pad) {
    for (var i = 0; i < L.O.length; i++) { var o = L.O[i]; if (segSeg(ax, az, bx, bz, o.x1, o.z1, o.x2, o.z2) < o.r + pad) return true; }
    return false;
  }
  // visée automatique : me = {x, z, a}, list = [{pid, x, z, inv}] (sans moi). Renvoie la cible ou null.
  function autoAim(L, me, list) {
    var cand = list.filter(function (o) { return !o.inv; });
    if (!cand.length) cand = list;
    var best = [null, null, null], bs = [1e9, 1e9, 1e9];
    cand.forEach(function (o) {
      var dx = o.x - me.x, dz = o.z - me.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d < 0.3 || d > 13) return;
      var ang = Math.abs(wrapA(Math.atan2(dx, dz) - me.a)), vis = !blocked(L, me.x, me.z, o.x, o.z, 0.12);
      var cone = ang < 1.25, sc = d * (1 + ang * 0.8);
      var tier = vis && cone ? 0 : vis && d < 11 ? 1 : cone ? 2 : -1;
      if (tier < 0) return;
      if (tier === 1) sc = d;
      if (sc < bs[tier]) { bs[tier] = sc; best[tier] = o; }
    });
    return best[0] || best[1] || best[2] || null;
  }
  // trajectoire : paramètres d'une boule à partir du tir (x0, z0 → tx, tz) et du type
  function ballInfo(x0, z0, tx, tz, k) {
    var K = KINDS[k] || KINDS[0], dx = tx - x0, dz = tz - z0, D = Math.sqrt(dx * dx + dz * dz);
    if (D < 1e-3) { dx = 0; dz = 1; D = 1; }
    var ux = dx / D, uz = dz / D; D = Math.max(1.5, D);
    return { D: D, ux: ux, uz: uz, v: K.v, br: K.br, yt: K.yt, arc: clamp(D * (k === 2 ? 0.11 : 0.07), 0.25, k === 2 ? 1.3 : 0.85) };
  }
  function ballY(I, s) { var u = s / I.D; return Y0 + (I.yt - Y0) * u + I.arc * 4 * u * (1 - u); }

  /* ------------------------------ hôte ------------------------------ */
  function hostInit(players, opts) {
    var seed = (Math.random() * 1e9) >>> 0 || 7;
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'cd', t: 0, acc: 0, pl: {}, B: [], bid: 0, U: [], uid: 0, ev: [], evn: 0,
      done: false, gone: {}, seed: seed, L: layout(seed), storm: false, nextPu: 6, rnd: P3().rng(seed ^ 0x5bd1e995) };
    var n = st.ids.length, a0 = st.L.rot + Math.PI / 6;
    st.ids.forEach(function (pid, i) {
      var a = a0 + i / n * Math.PI * 2, x = Math.sin(a) * 8.2, z = Math.cos(a) * 8.2;
      var p = { x: x, z: z, vx: 0, vz: 0, ix: 0, iz: 0, a: a + Math.PI, sc: 0, ht: 0, am: AMMO, cd: 0, fz: 0, inv: 0, chg: 0, rel: null,
        scH: false, sct: 0, pt: 0, pw: '', pwn: 0, sh: 0, shT: 0 };
      collideObs(st.L, p);
      st.pl[pid] = p;
    });
    return st;
  }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); if (st.ev.length > 16) st.ev.shift(); }
  function collideObs(L, p) {
    for (var i = 0; i < L.O.length; i++) {
      var o = L.O[i], c = closest(o, p.x, p.z), dx = p.x - c[0], dz = p.z - c[1], d = Math.sqrt(dx * dx + dz * dz), m = o.r + PR;
      if (d < m) {
        if (d < 1e-5) { dx = p.x || 1; dz = p.z; d = Math.sqrt(dx * dx + dz * dz) || 1; }
        var nx = dx / d, nz = dz / d; p.x = c[0] + nx * m; p.z = c[1] + nz * m;
        var vn = p.vx * nx + p.vz * nz; if (vn < 0) { p.vx -= vn * nx; p.vz -= vn * nz; }
      }
    }
    var dd = Math.sqrt(p.x * p.x + p.z * p.z);
    if (dd > R - PR) { p.x *= (R - PR) / dd; p.z *= (R - PR) / dd; }
  }
  function others(st, pid) {
    var out = [];
    Object.keys(st.pl).forEach(function (q) { if (q !== pid) { var o = st.pl[q]; out.push({ pid: q, x: o.x, z: o.z, vx: o.vx, vz: o.vz, inv: o.inv > 0 }); } });
    return out;
  }
  function throwBall(st, pid, p, sup, aim) {
    if (p.am <= 0 || p.fz > 0) return;
    var k = p.pw === 'g' && p.pwn > 0 ? 2 : sup ? 1 : 0, K = KINDS[k], tx, tz;
    if (aim) {
      var ax = aim[0] - p.x, az = aim[1] - p.z, ad = Math.sqrt(ax * ax + az * az) || 1, dc = clamp(ad, 1.5, 13);
      tx = p.x + ax / ad * dc; tz = p.z + az / ad * dc;
    } else {
      var tg = autoAim(st.L, p, others(st, pid));
      if (tg) {
        var d0 = Math.sqrt((tg.x - p.x) * (tg.x - p.x) + (tg.z - p.z) * (tg.z - p.z)), ft = d0 / K.v;
        tx = tg.x + tg.vx * ft * 0.55; tz = tg.z + tg.vz * ft * 0.55;
      } else { tx = p.x + Math.sin(p.a) * 9; tz = p.z + Math.cos(p.a) * 9; }
    }
    var base = Math.atan2(tx - p.x, tz - p.z), dist = Math.sqrt((tx - p.x) * (tx - p.x) + (tz - p.z) * (tz - p.z));
    p.a = base; p.am--; p.cd = THROW_CD;
    var shots = [0];
    if (p.pwn > 0 && p.pw === 't') shots = [-0.24, 0, 0.24];
    if (p.pwn > 0 && (p.pw === 't' || p.pw === 'g')) { p.pwn--; if (!p.pwn) p.pw = ''; }
    shots.forEach(function (off) {
      var a = base + off, ux = Math.sin(a), uz = Math.cos(a), x0 = p.x + ux * 0.5, z0 = p.z + uz * 0.5;
      var b = { id: ++st.bid, o: pid, x0: r2(x0), z0: r2(z0), tx: r2(p.x + ux * dist), tz: r2(p.z + uz * dist), T0: r2(st.T), k: k, s: 0 };
      b.I = ballInfo(b.x0, b.z0, b.tx, b.tz, k);
      b.s = (st.T - b.T0) * b.I.v;
      st.B.push(b);
    });
    while (st.B.length > 48) st.B.shift();
  }
  function tryHit(st, b, pid, direct) {
    var p = st.pl[pid]; if (!p || pid === b.o) return false;
    if (p.inv > 0) return false;
    if (p.sh > 0) { p.sh--; if (!p.sh) p.shT = 0; event(st, ['blk', b.id, pid, r2(p.x), r2(p.z)]); return true; }
    var K = KINDS[b.k], pts = K.pts * (st.storm ? 2 : 1);
    p.fz = FZ; p.inv = INV; p.chg = 0; p.rel = null; p.ht++;
    var kn = direct ? 4.5 : 3, dx = b.I.ux, dz = b.I.uz;
    if (!direct) { var ex = p.x - b.hx, ez = p.z - b.hz, el = Math.sqrt(ex * ex + ez * ez); if (el > 0.05) { dx = ex / el; dz = ez / el; } }
    p.vx += dx * kn; p.vz += dz * kn;
    var o = st.pl[b.o]; if (o) o.sc += pts;
    event(st, ['hit', b.id, pid, b.o, pts, r2(p.x), r2(p.z)]);
    return true;
  }
  function impact(st, b, x, z, y, vic, surf) {
    b.dead = true; b.hx = x; b.hz = z;
    var K = KINDS[b.k];
    event(st, ['sp', b.id, r2(x), r2(z), r2(Math.max(0, y)), b.k, surf, r2(b.s)]);
    if (vic) tryHit(st, b, vic, true);
    if (K.splash) Object.keys(st.pl).forEach(function (pid) {
      if (pid === vic) return;
      var p = st.pl[pid], dx = p.x - x, dz = p.z - z;
      if (dx * dx + dz * dz < K.splash * K.splash) tryHit(st, b, pid, false);
    });
  }
  function stepBalls(st, dt) {
    var L = st.L;
    for (var i = 0; i < st.B.length; i++) {
      var b = st.B[i]; if (b.dead) continue;
      var I = b.I; b.s += I.v * dt;
      var x = b.x0 + I.ux * b.s, z = b.z0 + I.uz * b.s, y = ballY(I, b.s), inA = x * x + z * z < (R + 0.25) * (R + 0.25);
      if (inA) {
        var hitO = false;
        for (var k = 0; k < L.O.length; k++) {
          var o = L.O[k]; if (y > o.h + 0.35) continue;
          var c = closest(o, x, z), dx = x - c[0], dz = z - c[1];
          if (dx * dx + dz * dz < (o.r + I.br) * (o.r + I.br)) { hitO = true; break; }
        }
        if (hitO) { impact(st, b, x, z, y, null, 1); continue; }
        var vic = null, bd = 1e9;
        for (var pid in st.pl) {
          if (pid === b.o) continue;
          var p = st.pl[pid], px = x - p.x, pz = z - p.z, d2 = px * px + pz * pz, rr = PR + I.br;
          if (d2 < rr * rr && y < 1.45 && d2 < bd) { bd = d2; vic = pid; }
        }
        if (vic) { impact(st, b, x, z, y, vic, 2); continue; }
        if (y <= 0) { impact(st, b, x, z, 0, null, 0); continue; }
      } else if (y < -5 || b.s > I.D + 14) b.dead = true;
    }
    st.B = st.B.filter(function (b) { return !b.dead; });
  }
  function spawnPu(st) {
    var L = st.L;
    for (var tries = 0; tries < 30; tries++) {
      var a = st.rnd() * Math.PI * 2, d = 2 + Math.sqrt(st.rnd()) * 7.5, x = Math.sin(a) * d, z = Math.cos(a) * d, ok = true;
      L.O.forEach(function (o) { var c = closest(o, x, z); if ((c[0] - x) * (c[0] - x) + (c[1] - z) * (c[1] - z) < (o.r + 1) * (o.r + 1)) ok = false; });
      L.piles.forEach(function (pp) { if ((pp[0] - x) * (pp[0] - x) + (pp[1] - z) * (pp[1] - z) < 4) ok = false; });
      st.U.forEach(function (u) { if ((u.x - x) * (u.x - x) + (u.z - z) * (u.z - z) < 9) ok = false; });
      if (!ok) continue;
      var r = st.rnd(), kind = r < 0.36 ? 'g' : r < 0.72 ? 't' : 'b';
      st.U.push({ id: ++st.uid, x: r2(x), z: r2(z), k: kind, life: 14 });
      return;
    }
  }
  function physics(st, dt) {
    var L = st.L, ids = Object.keys(st.pl);
    ids.forEach(function (pid) {
      var p = st.pl[pid];
      p.cd = Math.max(0, p.cd - dt); p.fz = Math.max(0, p.fz - dt); p.inv = Math.max(0, p.inv - dt);
      if (p.sh > 0) { p.shT -= dt; if (p.shT <= 0) p.sh = 0; }
      var free = p.fz <= 0;
      // ramasser (immobile) / tas de neige
      var scooping = free && p.scH && p.am < AMMO;
      if (scooping) { p.sct += dt; if (p.sct >= SCOOP_T) { p.sct = 0; p.am++; } } else p.sct = 0;
      var onPile = false;
      for (var k = 0; k < L.piles.length; k++) { var pp = L.piles[k], dx = p.x - pp[0], dz = p.z - pp[1]; if (dx * dx + dz * dz < PILE_R * PILE_R) onPile = true; }
      if (onPile && p.am < AMMO) { p.pt += dt; if (p.pt >= PILE_DT) { p.pt = 0; p.am++; } } else p.pt = Math.min(p.pt, PILE_DT * 0.6);
      // charge / tir
      if (!free) { p.chg = 0; p.rel = null; }
      if (p.chg > 0) p.chg = Math.min(1, p.chg + dt / CHG_T);
      if (p.rel && p.cd <= 0) { var rl = p.rel; p.rel = null; throwBall(st, pid, p, rl.sup, rl.aim); }
      // déplacement
      var ix = free && !scooping ? p.ix : 0, iz = free && !scooping ? p.iz : 0, sp = p.chg > 0 ? SPD_CHG : SPD;
      if (free) { var kk = 1 - Math.exp(-14 * dt); p.vx += (ix * sp - p.vx) * kk; p.vz += (iz * sp - p.vz) * kk; }
      else { var dmp = Math.exp(-5 * dt); p.vx *= dmp; p.vz *= dmp; }
      p.x += p.vx * dt; p.z += p.vz * dt;
      collideObs(L, p);
      if (p.chg > 0) {
        var tg = autoAim(L, p, others(st, pid));
        if (tg) p.a = Math.atan2(tg.x - p.x, tg.z - p.z);
      } else if (free && (ix * ix + iz * iz) > 0.04) p.a = Math.atan2(ix, iz);
      // bonus
      for (var u = st.U.length - 1; u >= 0; u--) {
        var U = st.U[u];
        if ((U.x - p.x) * (U.x - p.x) + (U.z - p.z) * (U.z - p.z) < 0.95 * 0.95) {
          if (U.k === 'b') { p.sh = SHIELD_HITS; p.shT = SHIELD_S; }
          else { p.pw = U.k; p.pwn = PW_N[U.k]; p.am = AMMO; }
          event(st, ['pu', pid, U.k, U.x, U.z]);
          st.U.splice(u, 1);
        }
      }
    });
    // joueurs entre eux : on se pousse
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var a = st.pl[ids[i]], b = st.pl[ids[j]], dx2 = b.x - a.x, dz2 = b.z - a.z, d = Math.sqrt(dx2 * dx2 + dz2 * dz2);
      if (d >= PR * 2 || d < 1e-6) continue;
      var ov = (PR * 2 - d) / 2, nx = dx2 / d, nz = dz2 / d;
      a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov;
    }
    stepBalls(st, dt);
    // apparition des bonus
    st.U.forEach(function (U) { U.life -= dt; });
    st.U = st.U.filter(function (U) { return U.life > 0; });
    st.nextPu -= dt;
    if (st.nextPu <= 0) { st.nextPu = st.storm ? 4 : 7; if (st.U.length < (st.storm ? 3 : 2)) spawnPu(st); }
  }
  function ranking(st) {
    var all = st.ids.slice();
    return all.sort(function (a, b) {
      var pa = st.pl[a], pb = st.pl[b];
      if (!pa || !pb) return (pa ? -1 : 1) - (pb ? -1 : 1);
      if (pb.sc !== pa.sc) return pb.sc - pa.sc;
      if (pa.ht !== pb.ht) return pa.ht - pb.ht;
      return st.ids.indexOf(a) - st.ids.indexOf(b);
    });
  }
  function hostTick(st, dt) {
    if (st.ph === 'cd') { st.T += dt; st.t += dt; if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; } return null; }
    if (st.ph === 'end') { st.T += dt; if (!st.done) { st.done = true; return { ranking: ranking(st) }; } return null; }
    st.acc += dt; st.t += dt;
    while (st.acc >= STEP) { st.acc -= STEP; physics(st, STEP); st.T += STEP; }
    if (!st.storm && st.t >= STORM_AT) { st.storm = true; st.nextPu = 1; event(st, ['storm']); }
    if (st.t >= GAME_S) { st.ph = 'end'; st.t = 0; st.B = []; }
    return null;
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || st.ph !== 'run') return;
    if (m.t === 'mv') { var v = P3().readMove(m); p.ix = v.x; p.iz = v.z; return; }
    if (m.t !== 'bt') return;
    if (m.id === 'tir') {
      if (m.d === 1) { if (p.fz <= 0 && p.am > 0 && p.chg <= 0 && !p.rel) p.chg = 0.001; }
      else if (p.chg > 0) {
        var aim = null, tx = +m.tx, tz = +m.tz;
        if (m.tx != null && isFinite(tx) && isFinite(tz)) aim = [clamp(tx, -R - 3, R + 3), clamp(tz, -R - 3, R + 3)];
        p.rel = { sup: p.chg >= 1, aim: aim }; p.chg = 0;
      }
    } else if (m.id === 'ram') p.scH = m.d === 1;
  }
  function hostLeave(st, pid) { st.gone[pid] = true; delete st.pl[pid]; }
  function flags(p) {
    return (p.fz > 0 ? 1 : 0) | (p.inv > 0 ? 2 : 0) | (p.chg > 0 ? 4 : 0) | (p.scH && p.fz <= 0 && p.am < AMMO ? 8 : 0) | (p.sh > 0 ? 16 : 0) |
      (p.pw === 'g' ? 32 : 0) | (p.pw === 't' ? 64 : 0) | (p.chg >= 1 ? 128 : 0);
  }
  function snapshot(st) {
    var P = [];
    st.ids.forEach(function (pid) {
      var p = st.pl[pid]; if (!p) return;
      P.push([pid, r2(p.x), r2(p.z), r2(p.a), p.sc, flags(p), p.am, p.ht, r1(p.vx), r1(p.vz), r1(p.chg), p.pwn, r1(p.sct / SCOOP_T)]);
    });
    return { T: r2(st.T), ph: st.ph, cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0, left: st.ph === 'run' ? Math.ceil(GAME_S - st.t) : null,
      seed: st.seed, storm: st.storm ? 1 : 0, P: P,
      B: st.B.map(function (b) { return [b.id, b.o, b.x0, b.z0, b.tx, b.tz, b.T0, b.k]; }),
      U: st.U.map(function (u) { return [u.id, u.x, u.z, u.k]; }), ev: st.ev };
  }

  /* ------------------------------ robots ------------------------------ */
  function ent(e) { return { pid: e[0], x: e[1], z: e[2], a: e[3], sc: e[4], f: e[5], am: e[6], vx: e[8], vz: e[9], chg: e[10], inv: !!(e[5] & 2) }; }
  function mv(x, z) { var l = Math.sqrt(x * x + z * z) || 1; if (l < 1) l = 1; return { t: 'mv', x: r2(x / l), z: r2(z / l) }; }
  function bot(snap, pid, level) {
    if (snap.ph !== 'run') return null;
    var lv = level === 'fort' ? 2 : level === 'facile' ? 0 : 1;
    var me = null, foes = [];
    snap.P.forEach(function (e) { var o = ent(e); if (e[0] === pid) me = o; else foes.push(o); });
    if (!me || (me.f & 1)) return null;
    if (Math.random() > [0.4, 0.7, 0.95][lv]) return null;
    var L = layout(snap.seed);
    function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z)); }
    var vis = foes.filter(function (o) { return !blocked(L, me.x, me.z, o.x, o.z, 0.12); });
    var tgt = null, td = 1e9;
    (vis.length ? vis : foes).forEach(function (o) { var d = dist(me, o) + (o.inv ? 6 : 0); if (d < td) { td = d; tgt = o; } });
    var tDist = tgt ? dist(me, tgt) : 99, tVis = tgt && vis.indexOf(tgt) >= 0;
    function aimAt(o) {
      if (lv === 0) return [o.x + (Math.random() - 0.5) * 2.6, o.z + (Math.random() - 0.5) * 2.6];
      var k = me.f & 128 ? 1 : (me.f & 32 ? 2 : 0), v = KINDS[k].v, ft = dist(me, o) / v;
      var px = o.x + o.vx * ft, pz = o.z + o.vz * ft; ft = Math.sqrt((px - me.x) * (px - me.x) + (pz - me.z) * (pz - me.z)) / v;
      return [r2(o.x + o.vx * ft * 0.95), r2(o.z + o.vz * ft * 0.95)];
    }
    // 1) en train de charger : lâcher
    if (me.f & 4) {
      var wantSuper = lv === 2 && tgt && tDist > 5.5 && !(me.f & 32);
      if (!tVis && Math.random() < 0.85) return lv === 2 && tgt ? mv(tgt.x - me.x, tgt.z - me.z) : null;
      if (wantSuper && !(me.f & 128) && tgt && !tgt.inv) return null;
      var msg = { t: 'bt', id: 'tir', d: 0 };
      if (tgt && lv !== 1) { var am = aimAt(tgt); msg.tx = am[0]; msg.tz = am[1]; }
      return msg;
    }
    // 2) esquive des boules qui arrivent
    var dodgeP = [0.04, 0.3, 0.9][lv];
    for (var i = 0; i < (snap.B || []).length; i++) {
      var B = snap.B[i]; if (B[1] === pid) continue;
      var I = ballInfo(B[2], B[3], B[4], B[5], B[7]), s = (snap.T - B[6]) * I.v;
      var bx = B[2] + I.ux * s, bz = B[3] + I.uz * s, rx = me.x - bx, rz = me.z - bz;
      var tc = (rx * I.ux + rz * I.uz) / I.v;
      if (tc < 0.04 || tc > 0.75) continue;
      var cx = rx - I.ux * tc * I.v, cz = rz - I.uz * tc * I.v;
      if (cx * cx + cz * cz < 1.0 && Math.random() < dodgeP) {
        var sd = cross(I.ux, I.uz, rx, rz) >= 0 ? 1 : -1;
        if (me.f & 8) return { t: 'bt', id: 'ram', d: 0 };
        return mv(-I.uz * sd, I.ux * sd);
      }
    }
    // 3) plus de munitions : tas de neige ou ramasser à l'abri
    var pile = null, pd = 1e9;
    L.piles.forEach(function (pp) { var d = Math.sqrt((pp[0] - me.x) * (pp[0] - me.x) + (pp[1] - me.z) * (pp[1] - me.z)); if (d < pd) { pd = d; pile = pp; } });
    var threat = tgt && tVis && tDist < 6;
    if (me.f & 8) {
      if (me.am >= AMMO || (me.am >= 1 && threat && lv > 0) || Math.random() < (lv === 0 ? 0.05 : 0)) return { t: 'bt', id: 'ram', d: 0 };
      return null;
    }
    if (me.am === 0 || (me.am < 2 && pd < 2.2 && lv > 0)) {
      var farPile = pd > [99, 6, 4.5][lv];
      if (farPile) {
        if (lv === 2 && tgt && tVis) {
          // se cacher derrière l'obstacle le plus proche avant de ramasser
          var spot = null, sdd = 1e9;
          L.O.forEach(function (o) {
            var c = closest(o, me.x, me.z), nx = c[0] - tgt.x, nz = c[1] - tgt.z, nl = Math.sqrt(nx * nx + nz * nz) || 1;
            var sx = c[0] + nx / nl * (o.r + 0.75), sz = c[1] + nz / nl * (o.r + 0.75), d = Math.sqrt((sx - me.x) * (sx - me.x) + (sz - me.z) * (sz - me.z));
            if (d < sdd && sx * sx + sz * sz < (R - 1) * (R - 1)) { sdd = d; spot = [sx, sz]; }
          });
          if (spot && sdd > 0.5 && sdd < 5) return mv(spot[0] - me.x, spot[1] - me.z);
        }
        return { t: 'bt', id: 'ram', d: 1 };
      }
      if (pd > 0.5) return mv(pile[0] - me.x, pile[1] - me.z);
      return { t: 'mv', x: 0, z: 0 };
    }
    // 4) bonus proche
    var pu = null, ud = [1.5, 4, 6.5][lv];
    (snap.U || []).forEach(function (u) { var d = Math.sqrt((u[1] - me.x) * (u[1] - me.x) + (u[2] - me.z) * (u[2] - me.z)); if (d < ud) { ud = d; pu = u; } });
    if (pu && (!threat || lv === 2)) return mv(pu[1] - me.x, pu[2] - me.z);
    if (!tgt) return mv(-me.x, -me.z);
    // 5) lancer
    var range = [7, 9, 11][lv], rate = [0.12, 0.22, 0.7][lv];
    if (tVis && tDist < range && !tgt.inv && Math.random() < rate) return { t: 'bt', id: 'tir', d: 1 };
    // 6) se placer : distance idéale + pas de côté
    var want = [3, 5.5, 6.5][lv], dx = tgt.x - me.x, dz = tgt.z - me.z, l = Math.sqrt(dx * dx + dz * dz) || 1, ux = dx / l, uz = dz / l;
    var radial = tVis ? clamp((tDist - want) / 2, -1, 1) : 1;
    var side = lv === 0 ? 0 : (Math.floor(snap.T / (lv === 2 ? 1.3 : 2.2) + pid.length * 7 + pid.charCodeAt(pid.length - 1)) % 2 ? 1 : -1) * (lv === 2 ? 0.9 : 0.6);
    if (Math.random() < 0.5) return mv(ux * radial - uz * side, uz * radial + ux * side);
    return null;
  }

  /* ------------------------------ client ------------------------------ */
  var STY = {
    noel: { name: 'neige', title: 'Bataille de boules de neige', ball: '#FFFFFF', wall: '#BFDDF8', wall2: '#7CA6D8', cap: '#FFFFFF', pile: '#FFFFFF', ice: '#A8E1FF', style: 'bricks', tree: 'sapin', big: 'bonhomme', ground: ['#EEF5FF', '#CCDDF5'] },
    printemps: { name: 'mousse', title: 'Bataille de boules de mousse', ball: '#FFF0F7', wall: '#5BB84A', wall2: '#3E8E3A', cap: '#FFC2DD', pile: '#FFE3F1', ice: '#FFC2E4', style: 'hedge', tree: 'arbre-fleuri', big: 'buisson' },
    foret: { name: 'neige', title: 'Bataille de boules de neige', ball: '#FFFFFF', wall: '#8B5A2B', wall2: '#6B4423', cap: '#FFFFFF', pile: '#FFFFFF', ice: '#B8E6FF', style: 'logs', tree: 'pin', big: 'rocher' },
    plage: { name: 'sable', title: 'Bataille de boules de sable', ball: '#F2C46D', wall: '#F2D08A', wall2: '#D9A95A', cap: '#F7DFA4', pile: '#EFC779', ice: '#FFE7A8', style: 'castle', tree: 'palmier', big: 'coquillage' },
    halloween: { name: 'slime', title: 'Bataille de boules de slime', ball: '#9BE564', wall: '#8A80A6', wall2: '#5E5470', cap: '#B4ADC8', pile: '#9BE564', ice: '#B6FF8A', style: 'bricks', tree: 'arbre-mort', big: 'citrouille' },
    espace: { name: 'glace', title: 'Bataille de boules de glace', ball: '#BFF8FF', wall: '#9AA3D6', wall2: '#6A6F98', cap: '#3DF5FF', pile: '#9FF3FF', ice: '#7FEFFF', style: 'panel', tree: 'fusee', big: 'asteroide' }
  };
  function sty(th) { return STY[th && th.id] || STY.noel; }
  var PU_INFO = { g: ['Boule géante !', '#FF8A3D'], t: ['Triple tir !', '#3A86FF'], b: ['Bonhomme bouclier !', '#2EE6A8'] };

  var S = null;
  function mount(el, ctx) {
    var th = ctx.theme || (global.Themes && global.Themes.get('noel'));
    S = { ctx: ctx, th: th, sty: sty(th), ip: P3().interp({ delay: 0.1, jump: 3 }), snap: null, lastEv: null, view: null, built: false,
      balls: {}, pus: {}, ice: {}, shields: {}, hands: {}, decals: [], pending: [], meAm: null, stormOn: false, throwAnim: {}, seenBall: {}, ended: false };
    el.classList.add('ng-root');
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'tir', label: 'Lancer' }, { id: 'ram', label: 'Ramasser' }], onButton: onButton });
    var x = document.createElement('div');
    x.className = 'ng-ui';
    x.innerHTML = '<div class="ng-ammo"><i></i><i></i><i></i><span class="ng-pw"></span></div><div class="ng-storm">Tempête ! Points ×2</div>';
    el.appendChild(x); S.ui = x;
    S.h = P3().create(el, ctx, { frame: frame });
    S.h.then(function (v) {
      if (!v || !S) return;
      S.view = v;
      initDyn(v);
    });
  }
  function onButton(id, d) {
    if (!S || !S.snap || S.snap.ph !== 'run' || S.ctx.spectating) return;
    var me = myEnt();
    if (id === 'tir' && d) {
      if (me && me[6] === 0) { S.hud.note('Plus de boules ! Va sur un tas ou « Ramasser »', 1800); S.ctx.sfx('error'); }
      else S.ctx.vibrate(10);
    }
  }
  function myEnt() { var r = null; if (S && S.snap) S.snap.P.forEach(function (e) { if (e[0] === S.ctx.me) r = e; }); return r; }

  // objets dynamiques partagés
  function initDyn(v) {
    var T = v.THREE, st = S.sty;
    S.ballMat = new T.MeshLambertMaterial({ color: new T.Color(st.ball), emissive: new T.Color(st.ball).multiplyScalar(0.18) });
    S.superMat = new T.MeshLambertMaterial({ color: new T.Color(st.ball), emissive: new T.Color('#5FC8FF').multiplyScalar(0.55) });
    S.giantMat = new T.MeshLambertMaterial({ color: new T.Color(st.ball), emissive: new T.Color('#FF8A3D').multiplyScalar(0.3) });
    S.ballGeo = new T.IcosahedronGeometry(0.5, 1);
    S.outMat = new T.MeshBasicMaterial({ color: 0x1E1A3A, side: T.BackSide });
    S.iceGeo = new T.BoxGeometry(1.05, 1.35, 1.05);
    S.iceMat = new T.MeshLambertMaterial({ color: new T.Color(st.ice), transparent: true, opacity: 0.55, emissive: new T.Color(st.ice).multiplyScalar(0.25), depthWrite: false });
    S.iceEdge = new T.EdgesGeometry(S.iceGeo);
    S.iceLineMat = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    S.decalGeo = new T.CircleGeometry(0.5, 10); S.decalGeo.rotateX(-Math.PI / 2);
    // anneau de visée
    var rg = new T.RingGeometry(0.55, 0.72, 24); rg.rotateX(-Math.PI / 2);
    S.aim = new T.Mesh(rg, new T.MeshBasicMaterial({ color: 0xFF4F6D, transparent: true, opacity: 0.9, depthWrite: false }));
    S.aim.renderOrder = 2; S.aim.visible = false; v.scene.add(S.aim);
    var tick = new T.Group();
    for (var i = 0; i < 4; i++) { var m = new T.Mesh(v.geo.box, S.aim.material); m.scale.set(0.08, 0.02, 0.28); var a = i * Math.PI / 2; m.position.set(Math.sin(a) * 0.86, 0, Math.cos(a) * 0.86); m.rotation.y = a; tick.add(m); }
    S.aim.add(tick);
    S.dots = [];
    var dm = new T.MeshBasicMaterial({ color: 0xFFD23F, transparent: true, opacity: 0.95, depthWrite: false }); S.dotMat = dm;
    for (var k = 0; k < 12; k++) { var dd = new T.Mesh(v.geo.sph, dm); dd.scale.setScalar(0.14); dd.visible = false; v.scene.add(dd); S.dots.push(dd); }
    // tempête : flocons rapides
    var pts = [], R0 = P3().rng(77);
    for (var j = 0; j < 520; j++) pts.push((R0() - 0.5) * 40, R0() * 16, (R0() - 0.5) * 40);
    var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    var dot = v.canvasTex(32, 32, function (g) { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 12, 0, 7); g.fill(); });
    S.storm = new T.Points(pg, new T.PointsMaterial({ color: new T.Color(st.ball === '#FFFFFF' ? '#FFFFFF' : st.ball), size: 0.26, map: dot, transparent: true, opacity: 0, depthWrite: false, alphaTest: 0.05 }));
    S.storm.frustumCulled = false; v.scene.add(S.storm);
    S.lights = []; v.scene.traverse(function (o) { if (o.isLight) S.lights.push([o, o.intensity]); });
  }

  function buildScene(v, L) {
    var T = v.THREE, G = v.geo, m4 = v.m4, st = S.sty, P = v.palette, sh = P3().shade, mix = P3().mix;
    var rnd = P3().rng((S.snap.seed ^ 0x2545F491) >>> 0);
    v.ground({ radius: R + 0.35, rings: 6, color: st.ground ? st.ground[0] : undefined, color2: st.ground ? st.ground[1] : undefined });
    v.decorRing(R + 1.6, 22, { seed: S.snap.seed % 997 + 1 });
    var M = v.merger();
    function wallSeg(o) {
      var dx = o.x2 - o.x1, dz = o.z2 - o.z1, len = Math.sqrt(dx * dx + dz * dz), ry = Math.atan2(-dz, dx), cx = (o.x1 + o.x2) / 2, cz = (o.z1 + o.z2) / 2;
      var ux = dx / len, uz = dz / len, th2 = o.r * 2, h = o.h;
      function at(t, y, sx, sy, sz, c, side) { M.add(G.box, m4(cx + ux * t, y, cz + uz * t, sx, sy, sz, 0, ry, 0), c, side); }
      if (st.style === 'hedge') {
        at(0, h * 0.45, len + th2 * 0.6, h * 0.9, th2, st.wall, st.wall2);
        for (var b = 0; b <= Math.round(len / 0.6); b++) { var tb = -len / 2 + b * len / Math.max(1, Math.round(len / 0.6)); M.add(G.ico, m4(cx + ux * tb, h * 0.92, cz + uz * tb, 0.75, 0.55, 0.75, 0, b, 0), b % 2 ? st.wall : sh(st.wall, 0.12)); if (rnd() < 0.5) M.add(G.sph, m4(cx + ux * tb + (rnd() - 0.5) * 0.3, h * 1.12, cz + uz * tb, 0.16), st.cap); }
        return;
      }
      if (st.style === 'logs') {
        for (var l2 = 0; l2 < 3; l2++) M.add(G.cyl10, m4(cx, 0.2 + l2 * 0.37, cz, 0.42 * 2, len + th2 * 0.5, 0.42 * 2, 0, ry, Math.PI / 2), l2 % 2 ? st.wall : sh(st.wall, 0.1), st.wall2);
        at(0, h + 0.03, len + 0.1, 0.12, th2 * 0.9, st.cap);
        [-1, 1].forEach(function (sd) { M.add(G.cyl6, m4(cx + ux * sd * len / 2, h * 0.55, cz + uz * sd * len / 2, 0.12, h * 1.15, 0.12), '#5A3A1E'); });
        return;
      }
      if (st.style === 'panel') {
        at(0, h * 0.5, len + th2 * 0.4, h, th2, st.wall, st.wall2);
        at(0, h * 0.55, len + th2 * 0.42, 0.12, th2 * 1.05, st.cap);
        at(0, h + 0.05, len + th2 * 0.5, 0.1, th2 * 1.15, sh(st.wall, -0.25));
        return;
      }
      // briques en quinconce (neige, pierre, château de sable)
      var rows = 3, bh = h / rows, nb = Math.max(2, Math.round(len / 0.62));
      for (var r = 0; r < rows; r++) {
        var shift = r % 2 ? 0.5 : 0, cnt = nb + (r % 2 ? 1 : 0);
        for (var i = 0; i < cnt; i++) {
          var t0 = -len / 2 + (i - shift) * len / nb, t1 = Math.min(len / 2, t0 + len / nb); t0 = Math.max(-len / 2, t0);
          if (t1 - t0 < 0.05) continue;
          var c = rnd() < 0.5 ? st.wall : mix(st.wall, st.wall2, 0.35);
          at((t0 + t1) / 2, bh * (r + 0.5), (t1 - t0) - 0.05, bh - 0.05, th2, c, mix(st.wall, st.wall2, 0.5));
        }
      }
      if (st.style === 'castle') {
        for (var mm = 0; mm < nb; mm += 1) if (mm % 2 === 0) at(-len / 2 + (mm + 0.5) * len / nb, h + 0.15, len / nb * 0.8, 0.3, th2, st.cap, st.wall2);
      } else {
        at(0, h + 0.06, len + th2 * 0.3, 0.16, th2 * 1.15, st.cap);
        for (var k = 0; k < Math.round(len * 1.5); k++) M.add(G.sph, m4(cx + ux * (rnd() - 0.5) * len, h + 0.12, cz + uz * (rnd() - 0.5) * len, 0.22 + rnd() * 0.15, 0.14, 0.22 + rnd() * 0.15), st.cap);
      }
    }
    function tower(o) {
      var x = o.x1, z = o.z1;
      if (st.style === 'hedge') { M.add(G.ico, m4(x, 0.9, z, 1.3, 1.8, 1.3), st.wall); M.add(G.sph, m4(x, 1.7, z, 0.4), st.cap); return; }
      if (st.style === 'logs') { M.add(G.cyl10, m4(x, 0.9, z, 1.1, 1.8, 1.1), st.wall, st.wall2); M.add(G.cyl10, m4(x, 1.82, z, 1.0, 0.04, 1.0), '#D9A066'); M.add(G.sph, m4(x, 1.86, z, 0.7, 0.2, 0.7), st.cap); return; }
      var col = st.style === 'panel' ? st.wall : mix(st.wall, st.wall2, 0.2);
      M.add(G.cyl6, m4(x, 0.9, z, 0.58, 1.8, 0.58, 0, 0.3, 0), col, mix(st.wall, st.wall2, 0.55));
      M.add(G.cyl6, m4(x, 1.85, z, 0.66, 0.12, 0.66, 0, 0.3, 0), st.cap);
      M.add(G.cone6, m4(x, 2.25, z, 0.62, 0.7, 0.62, 0, 0.3, 0), P.accent);
      M.add(G.cyl10, m4(x, 2.85, z, 0.05, 0.6, 0.05), '#5A4A3A');
      M.add(G.box, m4(x + 0.2, 3.0, z, 0.36, 0.22, 0.03), P.accent2);
    }
    L.O.forEach(function (o) {
      if (o.k === 'mur') wallSeg(o);
      else if (o.k === 'tour') tower(o);
      else if (o.k === 'arbre') { v.deco(st.tree, o.x1, 0, o.z1, (st.tree === 'palmier' ? 0.8 : st.tree === 'arbre-fleuri' ? 0.95 : 1.2) + (o.v % 5) * 0.04); M.add(G.cyl10, m4(o.x1, 0.02, o.z1, 1.2, 0.05, 1.2), sh(P.ground, -0.08)); }
      else if (o.k === 'gros') { v.deco(st.big, o.x1, st.big === 'asteroide' ? -1.3 : 0, o.z1, st.big === 'bonhomme' ? 2.1 : st.big === 'coquillage' ? 2.1 : 1.8); if (st.big === 'asteroide') M.add(G.dode, m4(o.x1, 0.7, o.z1, 1.8, 1.4, 1.7, 0.4, o.v, 0), '#8A8FB8'); }
    });
    // tas de neige : petits monticules + anneau au sol
    S.pileRings = [];
    L.piles.forEach(function (pp, i) {
      var x = pp[0], z = pp[1];
      M.add(G.ico, m4(x, 0.12, z, 1.7, 0.55, 1.6, 0, i, 0), st.pile, mix(st.pile, st.wall2, 0.35));
      M.add(G.ico, m4(x + 0.28, 0.32, z - 0.1, 0.95, 0.55, 0.9, 0, i * 2, 0), st.pile, mix(st.pile, st.wall2, 0.3));
      M.add(G.ico, m4(x - 0.3, 0.26, z + 0.22, 0.75, 0.45, 0.7, 0, i * 3, 0), st.pile);
      for (var k = 0; k < 3; k++) { var a = k * 2.1 + i; M.add(G.ico1, m4(x + Math.sin(a) * 0.45, 0.55 + (k === 1 ? 0.12 : 0), z + Math.cos(a) * 0.45, 0.34), st.ball); }
      // petit fanion pour repérer le tas de loin
      var fx = x + 0.75, fz = z - 0.55;
      M.add(G.cyl10, m4(fx, 0.8, fz, 0.07, 1.6, 0.07), '#6B4A2E');
      M.add(G.box, m4(fx + 0.26, 1.42, fz, 0.5, 0.32, 0.04), P.accent);
      M.add(G.sph, m4(fx, 1.64, fz, 0.13), '#FFD23F');
      var rg = new T.RingGeometry(PILE_R - 0.12, PILE_R, 28); rg.rotateX(-Math.PI / 2);
      var ring = new T.Mesh(rg, new T.MeshBasicMaterial({ color: new T.Color(P.accent2 === '#2A9D5C' ? '#2EE6A8' : P.accent2), transparent: true, opacity: 0.8, depthWrite: false }));
      ring.position.set(x, 0.04, z); ring.renderOrder = 1; v.scene.add(ring); S.pileRings.push(ring);
    });
    // petits détails au sol (touffes, cailloux), hors obstacles
    for (var d = 0; d < 46; d++) {
      var a2 = rnd() * Math.PI * 2, dd = 1 + Math.sqrt(rnd()) * (R - 1.4), x2 = Math.sin(a2) * dd, z2 = Math.cos(a2) * dd, ok = true;
      L.O.forEach(function (o) { var c = closest(o, x2, z2); if ((c[0] - x2) * (c[0] - x2) + (c[1] - z2) * (c[1] - z2) < (o.r + 0.4) * (o.r + 0.4)) ok = false; });
      if (!ok) continue;
      if (rnd() < 0.6) M.add(G.ico, m4(x2, 0.02, z2, 0.5 + rnd() * 0.5, 0.18, 0.4 + rnd() * 0.4, 0, rnd() * 3, 0), mix(P.ground, '#FFFFFF', 0.35));
      else M.add(G.dode, m4(x2, 0.06, z2, 0.25, 0.18, 0.22, rnd(), rnd() * 3, 0), sh(P.ground2, -0.25));
    }
    v.add(M.mesh());
  }

  function render(snap, ctx) {
    if (!S) return;
    S.ctx = ctx;
    var prev = S.snap; S.snap = snap;
    var ents = {};
    snap.P.forEach(function (e) { ents[e[0]] = { x: e[1], z: e[2], a: e[3], f: 'f' + e[5], c: e[10] }; });
    S.ip.push(snap.T, ents);
    S.hud.countdown(snap.ph === 'cd' ? snap.cd : 0);
    S.hud.timer(snap.left, 15);
    var rows = snap.P.map(function (e) { return { pid: e[0], v: e[4], ht: e[7] }; }).sort(function (a, b) { return b.v - a.v || a.ht - b.ht; });
    S.hud.scores(rows.map(function (r) { return { pid: r.pid, v: r.v }; }));
    S.ctl.enable(snap.ph === 'run' && !ctx.spectating);
    var me = myEnt();
    if (me) {
      var am = me[6], f = me[5];
      if (S.meAm !== null && am > S.meAm && snap.ph === 'run') { ctx.tone(660 + am * 140, 0.06, 'triangle'); }
      S.meAm = am;
      var key = am + ':' + (f & 96) + ':' + me[11] + ':' + (f & 16);
      if (S.uiKey !== key) {
        S.uiKey = key;
        var is = S.ui.querySelectorAll('.ng-ammo i');
        for (var i = 0; i < is.length; i++) is[i].className = i < am ? 'on' + (f & 32 ? ' g' : f & 64 ? ' t' : '') : '';
        var pw = S.ui.querySelector('.ng-pw');
        pw.textContent = (f & 32 ? 'Géante ×' + me[11] : f & 64 ? 'Triple ×' + me[11] : '') + (f & 16 ? (f & 96 ? ' · ' : '') + 'Bouclier' : '');
        pw.classList.toggle('on', !!(f & 112));
        S.ui.querySelector('.ng-ammo').classList.toggle('empty', am === 0);
      }
      S.ctl.setLabel('tir', f & 128 ? 'Super !' : f & 4 ? 'Charge…' : 'Lancer');
      S.ctl.cooldown('tir', am === 0 ? 1 : 0);
      S.ctl.cooldown('ram', f & 8 ? 1 - me[12] : 0);
      if ((f & 128) && !(S.wasFull)) { ctx.tone(1046, 0.08, 'square'); ctx.vibrate(15); }
      S.wasFull = !!(f & 128);
    }
    if (snap.storm && !S.stormOn) {
      S.stormOn = true; S.ui.querySelector('.ng-storm').classList.add('on');
      S.hud.big('Tempête !', 1600, 'bad'); ctx.sfx('alert'); ctx.vibrate([40, 40, 40]);
      setTimeout(function () { if (S) S.hud.note('Les 15 dernières secondes : chaque touche vaut double !', 2200); }, 900);
    }
    if (prev && prev.ph === 'cd' && snap.ph === 'run') setTimeout(function () { if (S) S.hud.note('Les tas de neige rechargent tes boules', 2200); }, 1000);
    if (snap.ph === 'end' && !S.ended) {
      S.ended = true;
      S.hud.big('Terminé !', 1400);
      ctx.sfx(rows[0] && rows[0].pid === ctx.me ? 'fanfare' : 'win');
      S.ui.querySelector('.ng-storm').classList.remove('on');
      setTimeout(function () {
        if (S && S.snap && S.snap.ph === 'end') S.hud.end(S.sty.title, rows.map(function (r) { return { pid: r.pid, v: r.v + ' pt' + (r.v > 1 ? 's' : ''), sub: r.ht + ' touché' + (r.ht > 1 ? 's' : '') }; }));
      }, 900);
    }
    // boules : nouvelles → lancer (animation + son)
    (snap.B || []).forEach(function (b) {
      if (S.seenBall[b[0]]) return;
      S.seenBall[b[0]] = 1;
      S.throwAnim[b[1]] = 0.32;
      if (b[1] === ctx.me) { ctx.sfx('whoosh'); }
    });
    var evs = snap.ev || [];
    if (S.lastEv === null) S.lastEv = evs.length ? evs[evs.length - 1][0] : 0;
    evs.forEach(function (e) {
      if (e[0] <= S.lastEv) return;
      S.lastEv = e[0];
      var ty = e[1];
      if (ty === 'sp' || ty === 'hit' || ty === 'blk') {
        var bid = e[2], b = S.balls[bid];
        if (b && !b.gone) { if (ty === 'sp') b.endS = e[8]; b.pend.push(e); }
        else S.pending.push(e);
      } else if (ty === 'pu') playPu(e);
    });
  }

  function playEv(e) {
    var v = S.view, ctx = S.ctx; if (!v) return;
    var st = S.sty, ty = e[1];
    if (ty === 'sp') {
      var x = e[3], z = e[4], y = e[5], k = e[6], big = k === 2 ? 2.4 : k === 1 ? 1.5 : 1;
      v.burst(x, Math.max(0.15, y), z, { color: [st.ball, st.ball, st.ice], count: Math.round(12 * big), speed: 3.5 * Math.sqrt(big), size: 0.12 * Math.sqrt(big), life: 0.6 });
      v.dust(x, Math.max(0, y - 0.2), z, { count: Math.round(4 * big), color: st.ball, size: 0.35 * Math.sqrt(big) });
      if (e[7] === 0 || y < 0.3) addDecal(x, z, 0.7 * big);
      var me = S.mePos;
      if (me) { var d = Math.sqrt((me.x - x) * (me.x - x) + (me.z - z) * (me.z - z)); if (d < 7) ctx.tone(180 - d * 8 + Math.random() * 30, 0.05, 'sawtooth'); }
      if (k === 2) v.shake(0.35);
    } else if (ty === 'hit') {
      var vic = e[3], thr = e[4], pts = e[5], hx = e[6], hz = e[7], pl = ctx.player(thr);
      v.flash(vic, '#FFFFFF', 0.35);
      v.burst(hx, 0.9, hz, { color: [st.ice, '#FFFFFF', st.ball], count: 22, speed: 5, size: 0.14 });
      v.popText(hx, 1.9, hz, '+' + pts, pl ? pl.color : '#FFD23F', { size: pts > 1 ? 1.4 : 1.1 });
      if (vic === ctx.me) { v.shake(0.7); ctx.sfx('bad'); ctx.vibrate([60, 30, 40]); S.hud.big('Gelé !', 900, 'bad'); }
      else if (thr === ctx.me) { v.shake(0.22); ctx.sfx('ding'); ctx.vibrate(25); if (pts > 1) S.hud.big('+' + pts + ' !', 700, 'go'); }
    } else if (ty === 'blk') {
      v.burst(e[4], 0.8, e[5], { color: ['#FFFFFF', '#2EE6A8'], count: 16, speed: 4 });
      v.popText(e[4], 1.8, e[5], 'Bloqué !', '#2EE6A8', { size: 0.9 });
      if (e[3] === ctx.me) { ctx.sfx('turn'); ctx.vibrate(20); }
    }
  }
  function playPu(e) {
    var v = S.view, ctx = S.ctx; if (!v) return;
    var info = PU_INFO[e[3]] || ['Bonus !', '#FFD23F'];
    v.confetti(e[4], 0.8, e[5], { count: 24 });
    v.popText(e[4], 1.9, e[5], info[0].replace(' !', ''), info[1], { size: 0.8 });
    if (e[2] === ctx.me) { ctx.sfx('join'); ctx.vibrate(30); S.hud.big(info[0], 1000, 'small'); }
  }
  function addDecal(x, z, s) {
    var v = S.view, T = v.THREE;
    if (S.decals.length >= 26) { var o = S.decals.shift(); v.scene.remove(o.m); o.m.material.dispose(); }
    var m = new T.Mesh(S.decalGeo, new T.MeshBasicMaterial({ color: new T.Color(S.sty.ball), transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    m.position.set(x, 0.02 + S.decals.length * 0.0005, z); m.scale.set(s, 1, s * (0.8 + Math.random() * 0.3)); m.rotation.y = Math.random() * 3; m.renderOrder = 1;
    v.scene.add(m); S.decals.push({ m: m, t: 0 });
  }

  function makeIcon(v, k) {
    var T = v.THREE, g = new T.Group(), G = v.geo, st = S.sty;
    var col = PU_INFO[k][1];
    if (k === 'g') { var b = new T.Mesh(S.ballGeo, S.giantMat); b.scale.setScalar(0.75); g.add(b); }
    else if (k === 't') [-0.28, 0, 0.28].forEach(function (o, i) { var b2 = new T.Mesh(S.ballGeo, S.ballMat); b2.scale.setScalar(0.36); b2.position.set(o, i === 1 ? 0.2 : 0, 0); g.add(b2); });
    else {
      var wm = v.mat('#FFFFFF'); var s1 = new T.Mesh(G.sph, wm); s1.scale.setScalar(0.5); s1.position.y = -0.12; g.add(s1);
      var s2 = new T.Mesh(G.sph, wm); s2.scale.setScalar(0.34); s2.position.y = 0.26; g.add(s2);
      var hat = new T.Mesh(G.cyl10, v.mat('#2EE6A8')); hat.scale.set(0.26, 0.18, 0.26); hat.position.y = 0.48; g.add(hat);
      var nose = new T.Mesh(G.cone8, v.mat('#FF8A3D')); nose.scale.set(0.06, 0.18, 0.06); nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.27, 0.18); g.add(nose);
    }
    var halo = new T.Mesh(G.tor, new T.MeshBasicMaterial({ color: new T.Color(col), transparent: true, opacity: 0.85 }));
    halo.scale.set(1.3, 1.3, 0.28); halo.rotation.x = Math.PI / 2; halo.position.y = -0.55; g.add(halo); g.userData.halo = halo;
    var sh = v.blob(0.9); g.userData.sh = sh;
    void st;
    return g;
  }
  function makeShield(v) {
    var T = v.THREE, G = v.geo, g = new T.Group(), wm = v.mat('#FFFFFF');
    var a = new T.Mesh(G.sph, wm); a.scale.setScalar(0.42); a.position.y = 0.21; g.add(a);
    var b = new T.Mesh(G.sph, wm); b.scale.setScalar(0.3); b.position.y = 0.53; g.add(b);
    var n = new T.Mesh(G.cone8, v.mat('#FF8A3D')); n.scale.set(0.05, 0.16, 0.05); n.rotation.x = Math.PI / 2; n.position.set(0, 0.54, 0.16); g.add(n);
    var sc = new T.Mesh(G.tor, v.mat('#2EE6A8')); sc.scale.set(0.3, 0.3, 0.5); sc.rotation.x = Math.PI / 2; sc.position.y = 0.38; g.add(sc);
    [-0.06, 0.06].forEach(function (d) { var e = new T.Mesh(G.sph, v.mat('#1E1A3A')); e.scale.setScalar(0.05); e.position.set(d, 0.6, 0.13); g.add(e); });
    v.scene.add(g);
    return g;
  }
  function handFor(v, av) {
    if (S.hands[av.pid]) return S.hands[av.pid];
    var T = v.THREE, g = new T.Group();
    for (var i = 0; i < 3; i++) { var b = new T.Mesh(S.ballGeo, S.ballMat); b.scale.setScalar(0.22); b.position.set((i - 1) * 0.12, i === 1 ? 0.06 : 0, 0); g.add(b); }
    g.position.set(0, -0.36, 0.06);
    av.arms[1].add(g);
    S.hands[av.pid] = g;
    return g;
  }

  function frame(dt, v, t) {
    if (!S || !S.snap || !S.view) return;
    var snap = S.snap, ctx = S.ctx;
    if (!S.built) { S.built = true; S.L = layout(snap.seed); buildScene(v, S.L); }
    // caméra : on voit autour de soi (plus large en paysage), recentrée en douceur sur son personnage
    var camKey = v.portrait ? 'p' : 'l';
    if (S.camKey !== camKey) {
      S.camKey = camKey;
      var spect = ctx.spectating && !S.mePos;
      v.arenaCam(0, 0, spect ? R + 0.5 : v.portrait ? 6.4 : 7.2, { tilt: v.portrait ? 64 : 55, follow: function () { return S && S.mePos; }, followAmt: v.portrait ? 0.85 : 0.75, top: 0.1, bottom: 0.03, lerp: 3.5 });
    }
    var L = S.L, rt = S.ip.now(), keep = {}, list = [], meO = null, winner = null;
    if (snap.ph === 'end') { var best = -1; snap.P.forEach(function (e) { if (e[4] > best) { best = e[4]; winner = e[0]; } }); }
    var latest = {}; snap.P.forEach(function (e) { latest[e[0]] = e; });
    S.ip.ids().forEach(function (pid) {
      var o = S.ip.get(pid); if (!o) return;
      keep[pid] = 1;
      var f = parseInt(String(o.f).slice(1), 10) || 0, le = latest[pid];
      var av = v.avatar(pid), fz = !!(f & 1), inv = !!(f & 2) && !fz, chg = !!(f & 4), scoop = !!(f & 8);
      var blink = inv && Math.floor(t * 12) % 2 === 0;
      v.animAvatar(av, { x: o.x + (fz ? Math.sin(t * 60) * 0.025 : 0), z: o.z, a: o.a, arms: fz ? 2.5 : undefined, win: winner === pid, hide: blink, scale: 1.25 }, dt);
      if (fz) { av.g.rotation.x = 0; av.g.position.y = 0; }
      // bras : charge / lancer / ramasser
      var ta = S.throwAnim[pid] || 0;
      if (ta > 0) {
        S.throwAnim[pid] = Math.max(0, ta - dt);
        var k = 1 - ta / 0.32; av.arms[1].rotation.set(2.6 - k * 4.0, 0, 0.25);
      } else if (chg && !fz) {
        var c = o.c || 0; av.arms[1].rotation.set(1.4 + c * 1.3, 0, 0.3 + Math.sin(t * 30) * 0.05 * c);
        av.g.rotation.x = -0.12 * c;
      } else if (scoop) {
        av.g.rotation.x = 0.75; av.g.position.y = -0.08;
        av.arms[0].rotation.set(-1.2 + Math.sin(t * 14) * 0.3, 0, -0.2); av.arms[1].rotation.set(-1.2 - Math.sin(t * 14) * 0.3, 0, 0.2);
        if (Math.random() < dt * 10) v.dust(o.x + Math.sin(o.a) * 0.5, 0, o.z + Math.cos(o.a) * 0.5, { count: 1, color: S.sty.pile, size: 0.3 });
      }
      // boules en main
      var hand = handFor(v, av), am = le ? le[6] : 0;
      hand.visible = am > 0 && !fz && !blink;
      var n3 = (f & 64) ? Math.min(3, am) : Math.min(1, am);
      for (var hi = 0; hi < 3; hi++) hand.children[hi].visible = hi < n3 && (n3 === 3 || hi === 1);
      var hs = (f & 32) ? 2.1 : chg ? 1 + (o.c || 0) * 0.6 : 1;
      hand.scale.setScalar(hs);
      hand.children[1].material = (f & 32) ? S.giantMat : (f & 128) ? S.superMat : S.ballMat;
      // glaçon
      var ic = S.ice[pid];
      if (fz && !ic) {
        ic = new v.THREE.Group(); var cube = new v.THREE.Mesh(S.iceGeo, S.iceMat), ln = new v.THREE.LineSegments(S.iceEdge, S.iceLineMat);
        ic.add(cube); ic.add(ln); ic.userData.t = 0; v.scene.add(ic); S.ice[pid] = ic;
      }
      if (ic) {
        if (!fz) { v.burst(o.x, 0.7, o.z, { color: [S.sty.ice, '#FFFFFF'], count: 14, speed: 4, size: 0.16 }); v.scene.remove(ic); delete S.ice[pid]; }
        else { ic.userData.t += dt; var sc = Math.min(1, ic.userData.t / 0.12) * (1 + Math.max(0, 0.15 - ic.userData.t) * 2); ic.scale.setScalar(sc * (av.scale || 1)); ic.position.set(o.x, 0.66, o.z); ic.rotation.y = o.a; }
      }
      // bonhomme bouclier
      var shd = S.shields[pid];
      if ((f & 16) && !shd) { shd = S.shields[pid] = makeShield(v); v.burst(o.x, 0.6, o.z, { color: ['#FFFFFF', '#2EE6A8'], count: 12 }); }
      if (shd) {
        if (!(f & 16)) { v.burst(shd.position.x, 0.5, shd.position.z, { color: ['#FFFFFF'], count: 14, speed: 3.5 }); v.scene.remove(shd); delete S.shields[pid]; }
        else { var sa = t * 3 + pid.length; shd.position.set(o.x + Math.sin(sa) * 0.85, Math.abs(Math.sin(t * 9)) * 0.08, o.z + Math.cos(sa) * 0.85); shd.rotation.y = sa + Math.PI / 2; }
      }
      // traces de pas
      if (!fz && av.sp > 2 && Math.random() < dt * 6) v.dust(o.x, 0, o.z, { count: 1, size: 0.25, speed: 0.6 });
      if (pid === ctx.me) { meO = { x: o.x, z: o.z, a: o.a, f: f, c: o.c || 0, am: am }; S.mePos = { x: o.x, z: o.z }; }
      else list.push({ pid: pid, x: o.x, z: o.z, inv: !!(f & 2) });
    });
    v.prune(keep);
    Object.keys(S.ice).forEach(function (pid) { if (!keep[pid]) { v.scene.remove(S.ice[pid]); delete S.ice[pid]; } });
    Object.keys(S.shields).forEach(function (pid) { if (!keep[pid]) { v.scene.remove(S.shields[pid]); delete S.shields[pid]; } });
    Object.keys(S.hands).forEach(function (pid) { if (!v.avatars[pid]) delete S.hands[pid]; });
    // visée automatique (affichage seulement)
    var tg = null;
    if (meO && snap.ph === 'run' && !(meO.f & 1) && meO.am > 0 && !ctx.spectating) tg = autoAim(L, meO, list);
    if (tg) {
      S.aim.visible = true;
      S.aim.position.set(tg.x, 0.05, tg.z);
      var pulse = 1 + Math.sin(t * 8) * 0.06 + (meO.f & 4 ? 0.25 + meO.c * 0.3 : 0);
      S.aim.scale.setScalar(pulse); S.aim.rotation.y = t * 2;
      S.aim.material.color.set(meO.f & 128 ? '#5FC8FF' : '#FF4F6D');
    } else S.aim.visible = false;
    var showDots = tg && (meO.f & 4);
    if (showDots) S.dotMat.color.set(meO.f & 128 ? '#5FC8FF' : '#FFD23F');
    for (var di = 0; di < S.dots.length; di++) {
      var dot = S.dots[di];
      if (!showDots) { dot.visible = false; continue; }
      var Ii = ballInfo(meO.x, meO.z, tg.x, tg.z, meO.f & 128 ? 1 : 0), ss = (di + ((t * 2) % 1)) / S.dots.length * Ii.D;
      dot.visible = true; dot.position.set(meO.x + Ii.ux * ss, ballY(Ii, ss), meO.z + Ii.uz * ss);
    }
    // boules
    var inSnap = {};
    (snap.B || []).forEach(function (b) {
      inSnap[b[0]] = 1;
      if (!S.balls[b[0]]) {
        var I = ballInfo(b[2], b[3], b[4], b[5], b[7]);
        var m = new v.THREE.Mesh(S.ballGeo, b[7] === 2 ? S.giantMat : b[7] === 1 ? S.superMat : S.ballMat);
        m.scale.setScalar(I.br * 2.2); var ol = new v.THREE.Mesh(S.ballGeo, S.outMat); ol.scale.setScalar(1.16); m.add(ol); v.scene.add(m);
        S.balls[b[0]] = { m: m, sh: v.blob(I.br * 2.2), I: I, x0: b[2], z0: b[3], T0: b[6], k: b[7], endS: null, pend: [], gone: false };
      }
    });
    Object.keys(S.balls).forEach(function (id) {
      var B = S.balls[id], I = B.I, s = Math.max(0, (rt - B.T0) * I.v);
      if (!inSnap[id]) B.gone = true;
      var done = false;
      if (B.endS != null && s >= B.endS) { s = B.endS; done = true; }
      else if (B.gone && B.endS == null && (s > I.D + 14 || (B.pend.length && s > I.D))) done = true;
      var x = B.x0 + I.ux * s, z = B.z0 + I.uz * s, y = ballY(I, s);
      if (y < -6) done = true;
      B.m.position.set(x, Math.max(y, -6), z); B.m.rotation.x += dt * 8; B.m.rotation.y += dt * 5;
      B.m.visible = s > 0.01 || rt >= B.T0;
      var onIsland = x * x + z * z < (R + 0.3) * (R + 0.3);
      B.sh.visible = onIsland && y > -0.2; B.sh.position.set(x, 0.03, z);
      var hs = clamp(1 - y * 0.25, 0.4, 1) * I.br * 2.4; B.sh.scale.set(hs, 1, hs);
      if (B.k > 0 && Math.random() < dt * 30) v.dust(x, y - 0.1, z, { count: 1, color: B.k === 2 ? '#FFD9B0' : '#CFF0FF', size: 0.22 * I.br / 0.2, speed: 0.3 });
      if (done) {
        B.pend.forEach(playEv);
        v.scene.remove(B.m); v.scene.remove(B.sh); delete S.balls[id];
      }
    });
    if (S.pending.length) { S.pending.forEach(playEv); S.pending = []; }
    // bonus au sol
    var seenU = {};
    (snap.U || []).forEach(function (u) {
      seenU[u[0]] = 1;
      var g = S.pus[u[0]];
      if (!g) { g = S.pus[u[0]] = makeIcon(v, u[3]); g.position.set(u[1], 0.9, u[2]); g.userData.sh.position.set(u[1], 0.03, u[2]); g.userData.born = t; v.scene.add(g); v.burst(u[1], 0.6, u[2], { color: [PU_INFO[u[3]][1], '#FFFFFF'], count: 12 }); }
      var age = t - g.userData.born, k2 = Math.min(1, age / 0.35);
      g.scale.setScalar(k2 * (1 + Math.sin(t * 5 + u[0]) * 0.05));
      g.position.y = 0.95 + Math.sin(t * 3 + u[0]) * 0.15; g.rotation.y = t * 1.8;
      g.userData.halo.scale.set(1.3 + Math.sin(t * 6) * 0.1, 1.3 + Math.sin(t * 6) * 0.1, 0.28);
    });
    Object.keys(S.pus).forEach(function (id) { if (!seenU[id]) { var g = S.pus[id]; v.scene.remove(g); v.scene.remove(g.userData.sh); delete S.pus[id]; } });
    // tas : anneaux qui pulsent
    if (S.pileRings) S.pileRings.forEach(function (r, i) { var s2 = 1 + Math.sin(t * 3 + i) * 0.06; r.scale.set(s2, 1, s2); r.material.opacity = 0.55 + Math.sin(t * 3 + i) * 0.25; });
    // taches au sol
    for (var q = S.decals.length - 1; q >= 0; q--) {
      var dc = S.decals[q]; dc.t += dt;
      if (dc.t > 4) { v.scene.remove(dc.m); dc.m.material.dispose(); S.decals.splice(q, 1); continue; }
      dc.m.material.opacity = dc.t < 3 ? 0.85 : 0.85 * (4 - dc.t);
    }
    // tempête
    var target = snap.storm && snap.ph === 'run' ? 1 : 0;
    S.stormK = (S.stormK || 0) + (target - (S.stormK || 0)) * Math.min(1, dt * 1.5);
    var sk = S.stormK;
    S.storm.material.opacity = sk * 0.9;
    if (sk > 0.01) {
      var pa = S.storm.geometry.attributes.position, arr = pa.array;
      for (var j = 0; j < arr.length; j += 3) {
        arr[j] += dt * 9; arr[j + 1] -= dt * (5 + (j % 5)); arr[j + 2] += dt * 3;
        if (arr[j + 1] < -1) { arr[j + 1] += 16; } if (arr[j] > 20) arr[j] -= 40; if (arr[j + 2] > 20) arr[j + 2] -= 40;
      }
      pa.needsUpdate = true;
      S.storm.position.set(v.cam.look.x, 0, v.cam.look.z);
    }
    S.lights.forEach(function (l) { l[0].intensity = l[1] * (1 - sk * 0.25); });
    if (sk > 0.3 && Math.random() < dt * 0.6) v.shake(0.08);
  }

  function unmount() {
    if (!S) return;
    S.h.dispose(); S.ctl.dispose(); S.hud.dispose();
    if (S.ui && S.ui.parentNode) S.ui.parentNode.removeChild(S.ui);
    S = null;
  }

  Core.registerGame({
    id: 'neige', n: 'Bataille de boules de neige',
    desc: 'Bataille libre ! Lance des boules sur les autres (visée automatique), cache-toi derrière les murs et recharge sur les tas. Chaque touche gèle la cible et rapporte 1 point. Les 15 dernières secondes valent double.',
    how: 'Joystick : bouger · « Lancer » (maintenir = super boule) · « Ramasser » : refaire des boules',
    min: 2, max: 8, orient: 'any', botLevels: true,
    icon: '<svg viewBox="0 0 64 64"><path d="M8 50 Q20 40 34 46 Q46 38 58 48 L58 58 L8 58 Z" fill="#E8F2FF" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/>' +
      '<circle cx="38" cy="24" r="13" fill="#FFFFFF" stroke="#1E1A3A" stroke-width="3"/><path d="M31 19 Q35 15 40 16" fill="none" stroke="#9CCBF0" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M8 20 H20 M6 28 H18 M10 36 H22" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/><circle cx="14" cy="47" r="4" fill="#FFFFFF" stroke="#1E1A3A" stroke-width="2.5"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, snapshot: snapshot, bot: bot,
    mount: mount, render: render, unmount: unmount,
    _test: { layout: layout, autoAim: autoAim, ballInfo: ballInfo, ballY: ballY, blocked: blocked }
  });
})(typeof window !== 'undefined' ? window : globalThis);
