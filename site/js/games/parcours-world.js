/* Grand Parcours — monde partagé hôte / client (pur, sans DOM : chargé aussi par tests/run.js)
 *   ParcoursWorld.build(seed)            parcours déterministe (mis en cache par graine)
 *   ParcoursWorld.newPlayer(c, slot)     état physique d'un joueur posé au départ
 *   ParcoursWorld.step(c, p, ix, iz, T, tiles)   un pas fixe de 1/60 s (hôte ET prédiction client)
 *   ParcoursWorld.dash(p)                coup d'épaule (renvoie true si lancé)
 *   ParcoursWorld.groundAt / boxAt / balls / botMove …
 * Repère : le parcours avance vers +z, x latéral, y vers le haut. Un personnage ≈ 0,9 de haut.
 * Les objets mobiles ne dépendent que du temps T (pas d'état) : le client les recalcule à l'identique.
 */
(function (global) {
  'use strict';
  var DT = 1 / 60, G = 26, JUMP_V = 9.2, SPEED = 6.2, R = 0.32, PR = R, H = 0.9, STEP = 0.42, BK = 4;
  var TAU = Math.PI * 2;
  var A = { x: 0, y: 0, z: 0 }, lastHX = 0;

  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function shuffle(a, R) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ------------------------------ construction ------------------------------ */
  // o : x, y (dessus), z0, z1, w (largeur), d (épaisseur), k (sorte), mv, cv, bo, ti
  function box(c, o) {
    var hy = (o.d || 1.2) / 2;
    var b = { id: c.boxes.length, k: o.k || 'g', x: o.x || 0, y: o.y - hy, z: (o.z0 + o.z1) / 2, hx: o.w / 2, hy: hy, hz: (o.z1 - o.z0) / 2 };
    if (o.mv) b.mv = o.mv;
    if (o.cv) b.cv = o.cv;
    if (o.bo) b.bo = o.bo;
    if (o.ti !== undefined) b.ti = o.ti;
    c.boxes.push(b);
    return b;
  }
  function boxAt(b, T, out) {
    out.x = b.x; out.y = b.y; out.z = b.z;
    var m = b.mv;
    if (m) { var s = Math.sin(m.w * T + m.ph) * m.a; out.x += m.ax * s; out.y += m.ay * s; out.z += m.az * s; }
    return out;
  }
  function wp(c, x, z, y, b) { var w = { x: x, z: z, y: y }; if (b !== undefined) w.b = b; c.wps.push(w); }
  function pad(c, z, y) {
    box(c, { x: 0, y: y, z0: z, z1: z + 4, w: 9, k: 'p' });
    c.cps.push({ x: 0, y: y, z: z + 2 });
    c.vis.push({ t: 'flag', z: z + 2, y: y });
    wp(c, 0, z + 2, y);
    return z + 4;
  }

  var NAMES = {
    sauts: 'Les sauts', mobiles: 'Plateformes mobiles', balayeuse: 'La balayeuse', marteaux: 'Les marteaux',
    trappes: 'Les trappes', rouleaux: 'Les rouleaux', tapis: 'Tapis roulants', trampolines: 'Trampolines',
    poutres: 'Les poutres', escalade: 'Escalade finale'
  };

  var SEG = {
    sauts: function (c, z, y, R) {
      var n = 4 + (R() < 0.5 ? 1 : 0), x = 0;
      for (var i = 0; i < n; i++) {
        var dy = i === n - 1 ? 0 : clamp((R() - 0.4) * 1.6, -0.7, 0.95);
        var gap = dy > 0.5 ? 1.7 + R() * 0.7 : 1.8 + R() * 1.1;
        var len = 2.6 + R() * 2.2, w = 3 + R() * 3;
        x = clamp(x + (R() - 0.5) * 4, -2.5, 2.5);
        z += gap; y += dy;
        box(c, { x: x, y: y, z0: z, z1: z + len, w: w });
        wp(c, x, z + len / 2, y);
        z += len;
      }
      return { z: z + 1.8, y: y };
    },
    mobiles: function (c, z, y, R) {
      for (var i = 0; i < 3; i++) {
        var kind = Math.floor(R() * 3), len = 3.2;
        z += 1.5;
        var mv = kind === 0 ? { ax: 1, ay: 0, az: 0, a: 2.2, w: TAU / (3.2 + R() * 1.2), ph: R() * TAU }
          : kind === 1 ? { ax: 0, ay: 0, az: 1, a: 1.0, w: TAU / (2.8 + R()), ph: R() * TAU }
            : { ax: 0, ay: 1, az: 0, a: 1.1, w: TAU / (3 + R()), ph: R() * TAU };
        var b = box(c, { x: 0, y: y, z0: z, z1: z + len, w: 3.4, d: 0.8, k: 'm', mv: mv });
        wp(c, 0, z + len / 2, y, b.id);
        z += len;
      }
      return { z: z + 1.5, y: y };
    },
    balayeuse: function (c, z, y, R) {
      z += 1.5;
      var L = 10.5, zc = z + L / 2, side = R() < 0.5 ? -1 : 1;
      box(c, { x: 0, y: y, z0: z, z1: z + L, w: 10.5 });
      box(c, { x: 0, y: y + 1.4, z0: zc - 0.4, z1: zc + 0.4, w: 0.8, d: 1.4, k: 'post' });
      c.hz.push({ t: 'sw', x: 0, z: zc, y: y + 0.42, L: 5.1, w: (R() < 0.5 ? -1 : 1) * (1.6 + R() * 0.6), ph: R() * TAU, n: 2, th: 0.2, z0: z, z1: z + L });
      wp(c, side * 2.6, z + 1.5, y); wp(c, side * 2.8, zc, y); wp(c, side * 2.6, z + L - 1.5, y);
      return { z: z + L + 1.5, y: y };
    },
    marteaux: function (c, z, y, R) {
      z += 1.5;
      var L = 15;
      box(c, { x: 0, y: y, z0: z, z1: z + L, w: 4.2, k: 'k' });
      for (var i = 0; i < 3; i++) {
        var zh = z + 3 + i * 4.5;
        c.hz.push({ t: 'hm', px: 0, py: y + 5.6, pz: zh, L: 4.8, A: 1.0, w: TAU / (2.3 + R() * 0.7), ph: i * 1.9 + R(), r: 0.8, z0: zh - 1.5, z1: zh + 1.5 });
        c.vis.push({ t: 'frame', z: zh, y: y, py: y + 5.6 });
      }
      wp(c, 0, z + 1, y); wp(c, 0, z + L / 2, y); wp(c, 0, z + L - 1, y);
      return { z: z + L + 1.5, y: y };
    },
    trappes: function (c, z, y, R) {
      z += 1.5;
      var rows = 5, pitch = 2.85;
      for (var r = 0; r < rows; r++) {
        for (var col = 0; col < 3; col++) box(c, { x: (col - 1) * pitch, y: y, z0: z + r * pitch, z1: z + r * pitch + 2.6, w: 2.6, d: 0.5, k: 't', ti: c.nTiles++ });
        wp(c, (Math.floor(R() * 3) - 1) * pitch, z + r * pitch + 1.3, y);
      }
      return { z: z + rows * pitch - 0.25 + 1.5, y: y };
    },
    rouleaux: function (c, z, y, R) {
      z += 1.6;
      var len = 15, rise = 3;
      c.ramps.push({ x0: -4, x1: 4, z0: z, z1: z + len, y0: y, y1: y + rise });
      box(c, { x: 0, y: y + rise, z0: z + len, z1: z + len + 3, w: 8 });
      c.hz.push({ t: 'bl', lanes: [-3, -1, 1, 3], hs: Math.floor(R() * 1e6), P: 0.8, sp: 5.2, r: 0.62,
        rz0: z, rz1: z + len, ry0: y, ry1: y + rise, z0: z - 4, z1: z + len + 1 });
      c.vis.push({ t: 'tube', z: z + len + 0.6, y: y + rise });
      wp(c, 0, z + 0.6, y); wp(c, 0, z + len / 2, y + rise / 2); wp(c, 0, z + len + 1.5, y + rise);
      return { z: z + len + 3, y: y + rise };
    },
    tapis: function (c, z, y, R) {
      var dirs = shuffle([{ x: 3.2, z: 0 }, { x: -3.2, z: 0 }, { x: 0, z: -3.2 }], R);
      z += 1.2;
      dirs.forEach(function (d) {
        box(c, { x: 0, y: y, z0: z, z1: z + 4.5, w: 6.5, k: 'c', cv: d });
        if (R() < 0.6) box(c, { x: (R() < 0.5 ? -1 : 1) * 1.8, y: y + 0.9, z0: z + 1.7, z1: z + 2.7, w: 1, d: 0.9, k: 'w' });
        wp(c, 0, z + 2.25, y);
        z += 4.5;
      });
      return { z: z + 1.2, y: y };
    },
    trampolines: function (c, z, y, R) {
      for (var i = 0; i < 2; i++) {
        z += 1.4;
        box(c, { x: 0, y: y, z0: z, z1: z + 2.6, w: 2.6, d: 0.8, k: 'b', bo: 15.5 });
        wp(c, 0, z + 1.3, y);
        z += 2.6 + 2.4; y += 3;
        box(c, { x: 0, y: y, z0: z, z1: z + 4, w: 5 });
        wp(c, 0, z + 2, y);
        z += 4;
      }
      return { z: z + 1.4, y: y };
    },
    poutres: function (c, z, y, R) {
      var xs = [-1.4, 0, 1.4];
      for (var i = 0; i < 3; i++) {
        var bx = xs[Math.floor(R() * 3)], len = 5 + R() * 1.5;
        box(c, { x: bx, y: y, z0: z, z1: z + len, w: 0.9, d: 0.6, k: 'k' });
        if (i === 1 || R() < 0.3) c.hz.push({ t: 'pu', x: bx, y: y + 0.5, z: z + len / 2, hx: 0.45, hy: 0.5, hz: 0.45, a: 1.6, w: TAU / (2 + R()), ph: R() * TAU, z0: z + len / 2 - 1, z1: z + len / 2 + 1 });
        wp(c, bx, z + 0.5, y); wp(c, bx, z + len - 0.5, y);
        z += len;
        if (i < 2) { box(c, { x: 0, y: y, z0: z, z1: z + 2.4, w: 4.6 }); wp(c, 0, z + 1.2, y); z += 2.4; }
      }
      return { z: z, y: y };
    },
    escalade: function (c, z, y, R) {
      z += 1.6;
      var x = 0;
      for (var i = 0; i < 5; i++) {
        y += i === 0 ? 0.8 : 1;
        var w = 3.2 + R() * 2, len = 2.4;
        x = clamp(x + (R() - 0.5) * 2.4, -2, 2);
        box(c, { x: x, y: y, z0: z, z1: z + len, w: w });
        wp(c, x, z + len / 2, y);
        z += len + (i < 4 && R() < 0.5 ? 0.9 : 0);
      }
      z += 1;
      box(c, { x: 0, y: y, z0: z, z1: z + 10, w: 12 });
      box(c, { x: -6.3, y: y + 1.2, z0: z, z1: z + 10, w: 0.6, d: 2.4, k: 'w' });
      box(c, { x: 6.3, y: y + 1.2, z0: z, z1: z + 10, w: 0.6, d: 2.4, k: 'w' });
      box(c, { x: 0, y: y + 1.2, z0: z + 10, z1: z + 10.6, w: 13.2, d: 2.4, k: 'w' });
      c.fin = { z: z + 3.5, y: y };
      c.vis.push({ t: 'arch', z: z + 3.5, y: y });
      wp(c, 0, z + 6, y);
      return { z: z + 10.6, y: y };
    }
  };
  var POOL = ['sauts', 'mobiles', 'balayeuse', 'marteaux', 'trappes', 'rouleaux', 'tapis', 'trampolines', 'poutres'];

  var cache = {};
  function build(seed) {
    seed = seed >>> 0;
    if (cache[seed]) return cache[seed];
    var R = rng(seed);
    var c = { seed: seed, boxes: [], ramps: [], hz: [], cps: [], wps: [], segs: [], vis: [], nTiles: 0, bk: {} };
    // départ
    box(c, { x: 0, y: 0, z0: -5, z1: 4, w: 12, d: 1.6 });
    box(c, { x: -6.3, y: 1.2, z0: -5, z1: 4, w: 0.6, d: 2.4, k: 'w' });
    box(c, { x: 6.3, y: 1.2, z0: -5, z1: 4, w: 0.6, d: 2.4, k: 'w' });
    box(c, { x: 0, y: 1.2, z0: -5.6, z1: -5, w: 13.2, d: 2.4, k: 'w' });
    c.cps.push({ x: 0, y: 0, z: 0 });
    c.vis.push({ t: 'gate', z: 3.2, y: 0 });
    var z = 4, y = 0;
    var order = shuffle(POOL, R).slice(0, 7);
    // les rouleaux et trampolines montent : on évite de les mettre tout au début pour la lisibilité
    order.forEach(function (t, i) {
      if (i > 0) z = pad(c, z, y);
      var z0 = z, r = SEG[t](c, z, y, R);
      c.segs.push({ t: t, n: NAMES[t], z0: z0, z1: r.z });
      z = r.z; y = r.y;
    });
    z = pad(c, z, y);
    var zf = z, rf = SEG.escalade(c, z, y, R);
    c.segs.push({ t: 'escalade', n: NAMES.escalade, z0: zf, z1: rf.z });
    c.wps.sort(function (a, b) { return a.z - b.z; });
    c.zEnd = rf.z;
    // seaux par tranche de z (élargis du rayon du joueur et de l'amplitude des mouvements)
    c.boxes.forEach(function (b) {
      var m = b.mv, ext = (m && m.az ? m.a : 0) + PR + 0.05;
      var i0 = Math.floor((b.z - b.hz - ext) / BK), i1 = Math.floor((b.z + b.hz + ext) / BK);
      for (var i = i0; i <= i1; i++) (c.bk[i] = c.bk[i] || []).push(b.id);
    });
    cache[seed] = c;
    return c;
  }

  /* ------------------------------ requêtes ------------------------------ */
  function solid(b, tiles) { return !(b.ti !== undefined && tiles && tiles[b.ti] === 2); }
  function rampH(r, z) { return r.y0 + (z - r.z0) / (r.z1 - r.z0) * (r.y1 - r.y0); }
  // dessus le plus haut sous (x, z) qui ne dépasse pas yTop (−1e9 si vide)
  function groundAt(c, x, z, yTop, T, tiles) {
    var best = -1e9, list = c.bk[Math.floor(z / BK)];
    if (list) for (var i = 0; i < list.length; i++) {
      var b = c.boxes[list[i]];
      if (!solid(b, tiles)) continue;
      boxAt(b, T, A);
      if (Math.abs(x - A.x) <= b.hx && Math.abs(z - A.z) <= b.hz) { var top = A.y + b.hy; if (top <= yTop && top > best) best = top; }
    }
    for (var k = 0; k < c.ramps.length; k++) {
      var r = c.ramps[k];
      if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { var h = rampH(r, z); if (h <= yTop && h > best) best = h; }
    }
    return best;
  }
  // boules qui roulent : appelle f(x, y, z, s) pour chaque boule vivante
  function balls(h, T, f) {
    var len = h.rz1 - h.rz0, rise = h.ry1 - h.ry0, life = len / h.sp + 1.6, n = h.lanes.length;
    for (var k = Math.floor(T / h.P); k >= 0; k--) {
      var age = T - k * h.P;
      if (age > life) break;
      var hsh = Math.imul((k + 1) ^ h.hs, 2654435761) >>> 0, lane = h.lanes[(hsh >>> 7) % n];
      var s = age * h.sp, z = h.rz1 - 0.2 - s, y;
      if (z >= h.rz0) y = h.ry0 + (z - h.rz0) / len * rise + h.r;
      else { var tf = (h.rz0 - z) / h.sp; y = h.ry0 + h.r - 0.5 * G * tf * tf; }
      f(lane, y, z, s);
    }
  }

  /* ------------------------------ physique ------------------------------ */
  function newPlayer(c, slot) {
    var p = { slot: slot, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, gr: true, gb: 0, co: 0, jb: 0, stun: 0, inv: 0, dash: 0, dcd: 0, dead: 0,
      cp: 0, rs: 0, hk: 0, jn: 0, bn: 0, dn: 0, falls: 0, atFin: false };
    place(c, p);
    return p;
  }
  function place(c, p) {
    var cp = c.cps[p.cp] || c.cps[0], s = p.slot % 8;
    p.x = cp.x + ((s % 4) - 1.5) * 1.6; p.z = cp.z + (s >= 4 ? -1.5 : 0); p.y = cp.y;
    p.vx = p.vy = p.vz = 0; p.yaw = 0; p.gr = true; p.gb = -1; p.stun = 0; p.dash = 0; p.dead = 0;
  }
  function knock(p, vx, vy, vz) {
    p.vx = vx; p.vz = vz; p.vy = Math.max(p.vy, vy);
    p.stun = 0.6; p.inv = 0.5; p.dash = 0; p.gr = false; p.gb = -1;
    p.hk = (p.hk + 1) | 0;
  }
  function dash(p) {
    if (p.dcd > 0 || p.dead > 0 || p.stun > 0) return false;
    p.dcd = 1.4; p.dash = 0.2;
    p.vx = Math.sin(p.yaw) * 11; p.vz = Math.cos(p.yaw) * 11;
    p.dn = (p.dn + 1) | 0;
    return true;
  }

  function collideH(c, p, axis, T, tiles) {
    var list = c.bk[Math.floor(p.z / BK)];
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var b = c.boxes[list[i]];
      if (!solid(b, tiles)) continue;
      boxAt(b, T, A);
      var top = A.y + b.hy, bot = A.y - b.hy;
      if (p.y >= top - 1e-3 || p.y + H <= bot) continue;
      var dx = p.x - A.x, dz = p.z - A.z;
      if (R + b.hx - Math.abs(dx) <= 0 || R + b.hz - Math.abs(dz) <= 0) continue;
      if (top - p.y <= STEP && p.vy <= 2) { p.y = top; p.vy = 0; p.gr = true; p.gb = b.id; continue; }
      if (axis === 0) { p.x = A.x + (dx < 0 ? -1 : 1) * (R + b.hx + 1e-4); if (p.vx * dx < 0) p.vx = 0; }
      else { p.z = A.z + (dz < 0 ? -1 : 1) * (R + b.hz + 1e-4); if (p.vz * dz < 0) p.vz = 0; }
    }
  }
  function land(p, b, top) {
    p.y = top;
    if (b.bo) { p.vy = b.bo; p.gr = false; p.gb = -1; p.co = 0; p.bn = (p.bn + 1) | 0; }
    else { p.vy = 0; p.gr = true; p.gb = b.id; }
  }
  function collideV(c, p, prevY, T, tiles) {
    var list = c.bk[Math.floor(p.z / BK)];
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var b = c.boxes[list[i]];
      if (!solid(b, tiles)) continue;
      boxAt(b, T, A);
      var top = A.y + b.hy, bot = A.y - b.hy;
      if (Math.abs(p.x - A.x) >= R + b.hx || Math.abs(p.z - A.z) >= R + b.hz) continue;
      if (p.y >= top || p.y + H <= bot) continue;
      if (p.vy <= 0.5 && prevY >= top - 0.08 - (b.mv ? 0.2 : 0)) land(p, b, top);
      else if (p.vy > 0 && prevY + H <= bot + 0.08) { p.y = bot - H; p.vy = 0; }
      else if (top - p.y < 0.5) land(p, b, top);
    }
  }
  function collideRamps(c, p, wasGr) {
    for (var k = 0; k < c.ramps.length; k++) {
      var r = c.ramps[k];
      if (p.x < r.x0 || p.x > r.x1 || p.z < r.z0 || p.z > r.z1) continue;
      var h = rampH(r, p.z);
      if (p.vy <= 0.5 && p.y <= h + (wasGr ? 0.3 : 0.02) && p.y >= h - 0.8) { p.y = h; p.vy = 0; p.gr = true; p.gb = -2; }
    }
  }
  function segDist2(px, py, pz, x, y, z) { // distance² d'un point au segment vertical du joueur
    var cy = clamp(py, y + 0.25, y + 0.65), dx = px - x, dy = py - cy, dz = pz - z;
    return dx * dx + dy * dy + dz * dz;
  }
  // teste les pièges ; si apply, applique le choc. Renvoie le type touché (ou null)
  function hazards(c, p, T, apply, inflate) {
    var hit = null, rr = R + (inflate || 0);
    for (var i = 0; i < c.hz.length && !hit; i++) {
      var h = c.hz[i];
      if (p.z < h.z0 - 1.5 || p.z > h.z1 + 1.5) continue;
      if (h.t === 'sw') {
        if (p.y > h.y + h.th || p.y + H < h.y - h.th) continue;
        for (var n = 0; n < h.n; n++) {
          var a = h.w * T + h.ph + n * Math.PI, sx = Math.sin(a), sz = Math.cos(a);
          var rx = p.x - h.x, rz = p.z - h.z, t = rx * sx + rz * sz;
          if (t < 0 || t > h.L) continue;
          var qx = rx - t * sx, qz = rz - t * sz;
          if (qx * qx + qz * qz < (rr + h.th) * (rr + h.th)) {
            hit = 'sw';
            if (apply) { var sg = h.w > 0 ? 1 : -1; knock(p, sz * sg * 10 + sx * 2, 5.5, -sx * sg * 10 + sz * 2); }
            break;
          }
        }
      } else if (h.t === 'hm') {
        var ph = h.w * T + h.ph, th = h.A * Math.sin(ph);
        var hx = h.px + h.L * Math.sin(th), hy = h.py - h.L * Math.cos(th);
        var dz = Math.max(0, Math.abs(p.z - h.pz) - 0.6);
        var cy = clamp(hy, p.y + 0.25, p.y + 0.65), dx = p.x - hx, dy = cy - hy;
        if (dx * dx + dy * dy + dz * dz < (rr + h.r) * (rr + h.r)) {
          hit = 'hm';
          if (apply) { var om = h.A * h.w * Math.cos(ph), s2 = Math.abs(om) > 0.3 ? (om > 0 ? 1 : -1) : (dx > 0 ? 1 : -1); knock(p, s2 * 12, 6, 0); }
        }
      } else if (h.t === 'pu') {
        var ps = h.w * T + h.ph, bx = h.x + h.a * Math.sin(ps);
        if (Math.abs(p.x - bx) < rr + h.hx && Math.abs(p.z - h.z) < rr + h.hz && p.y < h.y + h.hy && p.y + H > h.y - h.hy) {
          hit = 'pu';
          if (apply) { var vv = h.a * h.w * Math.cos(ps), s3 = Math.abs(vv) > 0.3 ? (vv > 0 ? 1 : -1) : (p.x > bx ? 1 : -1); knock(p, s3 * 10, 4.5, 0); }
        }
      } else if (h.t === 'bl') {
        var lim = (rr + h.r) * (rr + h.r), bxh = 0;
        balls(h, T, function (x, y, z) { if (!hit && segDist2(x, y, z, p.x, p.y, p.z) < lim) { hit = 'bl'; bxh = x; } });
        if (hit) lastHX = bxh;
        if (hit && apply) knock(p, (p.x >= bxh ? 1 : -1) * 3, 6, -10);
      }
    }
    return hit;
  }
  function respawn(c, p) {
    place(c, p);
    p.y = (c.cps[p.cp] || c.cps[0]).y; p.inv = 1.2; p.rs = (p.rs + 1) | 0;
  }

  function step(c, p, ix, iz, T, tiles) {
    var dt = DT;
    if (p.dead > 0) {
      p.dead -= dt; p.vy -= G * dt; p.y += p.vy * dt; p.x += p.vx * dt * 0.5; p.z += p.vz * dt * 0.5;
      if (p.dead <= 0) respawn(c, p);
      return;
    }
    // porté par une plateforme mobile / un tapis
    if (p.gr && p.gb >= 0) {
      var gb = c.boxes[p.gb];
      if (gb.mv) { boxAt(gb, T, A); var ax = A.x, ay = A.y, az = A.z; boxAt(gb, T + dt, A); p.x += A.x - ax; p.y += A.y - ay; p.z += A.z - az; }
      if (gb.cv) { p.x += gb.cv.x * dt; p.z += gb.cv.z * dt; }
    }
    // commande
    var il = Math.sqrt(ix * ix + iz * iz);
    if (il > 1) { ix /= il; iz /= il; il = 1; }
    if (p.dash <= 0) {
      var ctl = p.stun > 0 ? 0.25 : 1, acc = (p.gr ? 55 : 22) * (p.stun > 0 ? 0.12 : 1);
      var dvx = ix * SPEED * ctl - p.vx, dvz = iz * SPEED * ctl - p.vz, dl = Math.sqrt(dvx * dvx + dvz * dvz), mx = acc * dt;
      if (dl > mx) { dvx *= mx / dl; dvz *= mx / dl; }
      p.vx += dvx; p.vz += dvz;
    }
    if (il > 0.15 && p.stun <= 0) {
      var ty = Math.atan2(ix, iz), d = ty - p.yaw;
      while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      p.yaw += clamp(d, -14 * dt, 14 * dt);
    }
    // saut (tampon + temps de grâce)
    if (p.jb > 0) p.jb -= dt;
    p.co = p.gr ? 0.1 : p.co - dt;
    if (p.jb > 0 && p.co > 0 && p.stun <= 0.2) { p.vy = JUMP_V; p.gr = false; p.gb = -1; p.co = 0; p.jb = 0; p.jn = (p.jn + 1) | 0; }
    p.vy -= G * dt; if (p.vy < -28) p.vy = -28;
    // déplacement + collisions
    var wasGr = p.gr;
    p.gr = false; p.gb = -1;
    p.x += p.vx * dt; collideH(c, p, 0, T, tiles);
    p.z += p.vz * dt; collideH(c, p, 1, T, tiles);
    var prevY = p.y;
    p.y += p.vy * dt; collideV(c, p, prevY, T, tiles);
    collideRamps(c, p, wasGr);
    if (!p.gr && wasGr && p.vy <= 0) { // descendre une petite marche sans décoller
      var g = groundAt(c, p.x, p.z, p.y + 0.01, T, tiles);
      if (g > p.y - 0.3) { p.y = g; p.vy = 0; p.gr = true; var l2 = c.bk[Math.floor(p.z / BK)] || []; for (var i = 0; i < l2.length; i++) { var bb = c.boxes[l2[i]]; boxAt(bb, T, A); if (solid(bb, tiles) && Math.abs(A.y + bb.hy - g) < 1e-6 && Math.abs(p.x - A.x) <= bb.hx && Math.abs(p.z - A.z) <= bb.hz) { p.gb = bb.id; break; } } if (p.gb < 0) p.gb = -2; }
    }
    // minuteurs
    if (p.stun > 0) p.stun -= dt;
    if (p.inv > 0) p.inv -= dt;
    if (p.dash > 0) { p.dash -= dt; if (p.dash <= 0) { p.vx *= 0.5; p.vz *= 0.5; } }
    if (p.dcd > 0) p.dcd -= dt;
    // pièges
    if (p.inv <= 0) hazards(c, p, T, true);
    // points de contrôle, arrivée, chute
    for (var k = p.cp + 1; k < c.cps.length; k++) {
      var cp = c.cps[k];
      if (p.gr && p.z >= cp.z - 2 && p.z <= cp.z + 2.5 && p.y >= cp.y - 0.3) p.cp = k;
    }
    if (c.fin && p.z >= c.fin.z && p.y >= c.fin.y - 0.6) p.atFin = true;
    if (p.y < (c.cps[p.cp] || c.cps[0]).y - 9) { p.dead = 0.9; p.falls++; p.gr = false; }
  }

  /* ------------------------------ robots ------------------------------ */
  // renvoie { x, z, jump } : suit les points de passage, saute aux trous et aux marches, évite les pièges
  function botMove(c, me, T, tiles, rnd) {
    rnd = rnd || Math.random;
    var out = { x: 0, z: 0, jump: false };
    if (me.dead > 0) return out;
    var w = null;
    for (var i = 0; i < c.wps.length; i++) if (c.wps[i].z > me.z + 0.8) { w = c.wps[i]; break; }
    var tx, tz;
    if (!w) { tx = 0; tz = me.z + 5; }
    else if (w.b !== undefined) { boxAt(c.boxes[w.b], T, A); tx = A.x; tz = A.z; }
    else { tx = w.x; tz = w.z; }
    var dx = tx - me.x, dz = tz - me.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    dx /= d; dz /= d;
    var mx = dx, mz = dz;
    if (me.gr) {
      var g = groundAt(c, me.x + dx * 0.75, me.z + dz * 0.75, me.y + 1.6, T, tiles);
      if (g > me.y + STEP && g < me.y + 1.5) out.jump = true;
      else if (g < me.y - 0.6) {
        var dirs = [[dx, dz], [0, 1]], jumped = false;
        for (var q = 0; q < 2 && !jumped; q++) {
          var ex = dirs[q][0], ez = dirs[q][1];
          for (var s = 1.6; s <= 4.3; s += 0.45) {
            var lg = groundAt(c, me.x + ex * s, me.z + ez * s, me.y + 1.2, T + s / SPEED, tiles);
            if (lg > me.y - 1.2) { jumped = true; mx = ex; mz = ez; break; }
          }
        }
        if (jumped) out.jump = true;
        else if (g > me.y - 4 && w && w.y < me.y - 0.3) { /* on descend volontairement */ }
        else if (Math.abs(tx - me.x) > 0.5) { mx = tx > me.x ? 1 : -1; mz = -0.15; }
        else { mx = -dx * 0.25; mz = -dz * 0.25; }
      }
      var probe = { x: me.x + dx * 1.2, y: me.y, z: me.z + dz * 1.2, inv: 0, dead: 0 };
      var hz = hazards(c, probe, T + 0.3, false, 0.3);
      if (hz === 'sw') out.jump = true;
      else if (hz === 'hm' || hz === 'pu') { if (!hazards(c, me, T + 0.15, false, 0.2)) { mx = -dx * 0.3; mz = -dz * 0.3; } }
      else if (hz === 'bl') {
        if (hazards(c, me, T + 0.22, false, 0.15) === 'bl') out.jump = true;
        else { mx = me.x > 3 ? -1 : me.x < -3 ? 1 : (me.x >= lastHX ? 1 : -1); mz = 0.15; }
      }
    }
    if (rnd() < 0.03) { mx = 0; mz = 0; }
    out.x = mx; out.z = mz;
    return out;
  }

  global.ParcoursWorld = {
    DT: DT, G: G, R: R, H: H, SPEED: SPEED, JUMP_V: JUMP_V, NAMES: NAMES,
    rng: rng, build: build, boxAt: boxAt, groundAt: groundAt, balls: balls, rampH: rampH,
    newPlayer: newPlayer, place: place, step: step, dash: dash, knock: knock, hazards: hazards, botMove: botMove
  };
})(typeof window !== 'undefined' ? window : globalThis);
