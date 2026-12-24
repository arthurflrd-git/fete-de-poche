/* Bastion de Poche — affichage 3D : une maquette de champ de bataille, un petit château à ressort, des monstres ridicules.
 * Aucune règle ici : tout vient des snapshots (BastionCore donne la carte et la position des monstres).
 *   BastionView.create(el, ctx) → {
 *     sync(snap, ctx)          nouveau snapshot
 *     event(e)                 effet ponctuel [n, type, …] (joué une seule fois par bastion.js)
 *     tap(px, py)              ce qui se trouve sous le doigt → { x, z, mob, loot, spot, slot, node, base }
 *     screen(lieu, h)          position à l'écran d'un lieu codé
 *     select(lieu) · tab(role) · arm(rayon | 0) · zoom(bool) · dispose() }
 * Séries en InstancedMesh, décor fusionné, aucun objet créé à chaque image (hors effets ponctuels).
 */
(function (global) {
  'use strict';
  var C = null, PI = Math.PI;
  var PAL = {
    clairiere: { top: '#79B552', top2: '#6CA847', path: '#C98F4A', path2: '#BA7F3C', edge: '#8F6F52', stone: '#B9B3A6', water: '#4FB3DF' },
    pont: { top: '#A3AF4C', top2: '#95A243', path: '#CE9A5E', path2: '#C08A4D', edge: '#7E6A5C', stone: '#A9A6B5', water: '#3E9FD8' },
    ile: { top: '#5FB06A', top2: '#E8C983', path: '#C98F5C', path2: '#BC8250', edge: '#D9B878', stone: '#F0DDB4', water: '#2FB3CC' },
    tortue: { top: '#4C9C7C', top2: '#3B866A', path: '#D0A052', path2: '#C08E42', edge: '#3B7F63', stone: '#E9C46A', water: '#3AA0C9' }
  };
  var LEAF = { noel: ['#2F8F5B', '#FFFFFF'], printemps: ['#FFB3D4', '#FF8FBE'], foret: ['#3E7D45', '#2F6B3A'], plage: ['#3DB56B', '#2EAA5C'], halloween: ['#7A5AA0', '#5B4377'], espace: ['#7FE7F2', '#C58BFF'] };
  var MOBCOL = ['#A06BE0', '#B9E04F', '#7C8DB5', '#E85D5D', '#5FDC8E', '#7BE8A4', '#FFD9E6', '#F2B93B', '#4C8DE8', '#9A6B4B', '#8A90A6', '#EE4D3D', '#7A4FBF', '#C9DDF5', '#93A1C4'];
  var ST = { ko: '💥', jam: '🔧', sn: '💫', cold: '🤧', hot: '🥵', over: '⚡', sup: '📦', site: '🔨', low: '🩹', mer: '🌊' };

  function create(el, ctx) {
    C = global.BastionCore;
    var P3 = global.Party3D, mix = P3.mix, shade = P3.shade, clamp = P3.clamp;
    var S = null, M = null, v = null, dead = false, W = null, tabNow = 'batir', sel = -1, armR = 0, zoomed = false, aimP = { x: 0, z: 0, on: false }, queue = [];
    var h = P3.create(el, ctx, { frame: frame, particles: false });
    h.then(function (view) { if (!view || dead) return; v = view; if (S) build(); });

    /* ------------------------------ petites aides de modelage ------------------------------ */
    var lowTor = null;
    function Mod() {   // assemble des primitives en une seule géométrie
      var m = v.merger(), G = v.geo; if (!lowTor) lowTor = new v.THREE.TorusGeometry(0.5, 0.18, 4, 10);
      function A(g) { return function (x, y, z, sx, sy, sz, c, rx, ry, rz, c2) { m.add(g, v.m4(x, y, z, sx, sy, sz, rx, ry, rz), c, c2); return k; }; }
      var k = { m: m, box: A(G.box), cyl: A(G.cyl10), hex: A(G.cyl6), cone: A(G.cone8), cone6: A(G.cone6), ico: A(G.ico), sph: function (x, y, z, sx, sy, sz, c, rx, ry, rz, c2) { return (Math.max(sx, sy, sz) < 0.42 ? k.ico : k.sph1)(x, y, z, sx, sy, sz, c, rx, ry, rz, c2); }, sph1: A(G.sph), dode: A(G.dode), tor: A(lowTor), octa: A(G.octa), disc: A(G.cyl24),
        eyes: function (x, y, z, s, c) { [-1, 1].forEach(function (d) { k.ico(d * x, y, z, s, s * 1.15, s * 0.7, c || '#FFFFFF'); k.ico(d * x * 0.92, y - s * 0.05, z + s * 0.3, s * 0.45, s * 0.55, s * 0.35, '#1E1A3A'); }); return k; },
        geo: function () { return m.geometry(); }, mesh: function () { return m.mesh(); } };
      return k;
    }
    function inst(geo, n, mat) {
      var im = new v.THREE.InstancedMesh(geo, mat || v.vmat, n), w = new v.THREE.Color(1, 1, 1);
      for (var i = 0; i < n; i++) im.setColorAt(i, w);
      im.count = 0; im.frustumCulled = false; im.visible = false; v.scene.add(im); return im;
    }
    function put(im, i, x, y, z, sx, sy, sz, rx, ry, rz, col) { im.setMatrixAt(i, v.m4(x, y, z, sx, sy, sz, rx, ry, rz)); if (col) im.setColorAt(i, col); }
    function done(im, n) { im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }

    /* ------------------------------ construction du plateau ------------------------------ */
    function build() {
      var T = v.THREE, i;
      M = C.map(S.m); var P = PAL[M.id], th = v.theme, L = LEAF[th.id] || LEAF.printemps;
      var p = { top: mix(P.top, th.palette.ground2, 0.16), top2: mix(P.top2, th.palette.ground2, 0.14) };
      W = { t: 0, recs: {}, list: [], tw: [], traps: [], av: {}, proj: [], bolts: [], rings: [], nodeK: [0, 0, 0, 0], nodeN: [6, 6, 6, 6], lo: {}, hp: 100, hurt: 0, col: new T.Color(), key: 0, lift: 0, tide: 0, tilt: 0, zone: [], shots: {}, crateK: 0, flashG: 0 };
      if (M.id === 'ile' || M.id === 'tortue') v.ground({ radius: M.id === 'ile' ? 9.4 : 3, y: -2.4, pattern: 'none', under: false, edge: false, seaY: -1.15 });
      else v.ground({ radius: 9.7, y: -1.6, pattern: 'none', edge: false });
      v.groundY = 0;
      terrain(P, p);
      deco(P, p, L);
      W.root = new T.Group();
      bastion();
      if (M.id === 'pont') bridge(P);
      if (M.id === 'clairiere') gates();
      if (M.id === 'tortue') turtle();
      if (M.river || M.tide) {
        W.water = new T.Mesh(M.river ? new T.PlaneGeometry(19.4, 2.9) : new T.RingGeometry(6, 13, 40, 1), new T.MeshLambertMaterial({ color: new T.Color(P.water), transparent: true, opacity: M.river ? 0.92 : 0.5, depthWrite: false }));
        W.water.rotation.x = -PI / 2; W.water.position.y = M.river ? -0.34 : -0.62; v.scene.add(W.water);
        W.waterTop = M.river ? -0.34 : -0.62;
      }
      v.decorRing(M.id === 'tortue' ? 14 : 13, M.id === 'tortue' ? 9 : 13, { y: M.id === 'ile' || M.id === 'tortue' ? -0.4 : -0.8, spread: 5, seed: 77 + M.i });
      nodes(L);
      mobMeshes();
      misc();
      zoomSet();
      // compile tout de suite les séries, pour éviter un à-coup au premier monstre
      queue.forEach(function (e) { event(e); }); queue = [];
      sync(S, ctx);
    }
    function terrain(P, p) {
      var m = Mod(), rings = [], k, a, RN = 14, SEG = 44, R0 = P3.rng(11 + M.i), i, j;
      for (i = 0; i <= RN; i++) { var row = []; for (j = 0; j < SEG; j++) { var r = i / RN * 9.7, jit = i > 0 && i < RN ? (R0() - 0.5) * 0.3 : 0; a = (j + (i % 2) * 0.5) / SEG * PI * 2; var x = Math.cos(a) * (r + jit), z = Math.sin(a) * (r + jit); row.push([x, M.y(x, z), z]); } rings.push(row); }
      if (M.river) return river(P, p, m);
      function tri(A, B, D) {
        var cx = (A[0] + B[0] + D[0]) / 3, cz = (A[2] + B[2] + D[2]) / 3, d = Math.sqrt(cx * cx + cz * cz), c;
        if (M.id === 'ile') c = d > 7.6 ? mix(P.top2, '#FFFFFF', R0() * 0.12) : d > 6.2 ? mix(P.top2, p.top, 0.2 + R0() * 0.2) : R0() < 0.5 ? p.top : mix(p.top, '#FFFFFF', 0.07);
        else if (M.id === 'tortue') { var hx = Math.round(cx / 2.7 + (Math.round(cz / 2.4) % 2) * 0.5), hz = Math.round(cz / 2.4); c = mix(p.top, p.top2, ((hx * 7 + hz * 13) % 5 + 5) % 5 / 4); if (d > 8.6) c = mix(P.edge, p.top2, 0.4); }
        else c = R0() < 0.5 ? p.top : p.top2;
        poly(m.m, A, B, D, c);
      }
      for (i = 0; i < RN; i++) for (j = 0; j < SEG; j++) { var q = (j + 1) % SEG, A = rings[i][j], B = rings[i][q], D = rings[i + 1][j], E = rings[i + 1][q]; if (i % 2) { tri(A, E, D); tri(A, B, E); } else { tri(A, B, D); tri(B, E, D); } }
      for (j = 0; j < SEG; j++) { var n = (j + 1) % SEG, U = rings[RN][j], V = rings[RN][n], dy = M.id === 'ile' ? 1.5 : 1.7, Ud = [U[0] * 0.97, U[1] - dy, U[2] * 0.97], Vd = [V[0] * 0.97, V[1] - dy, V[2] * 0.97]; poly(m.m, U, V, Ud, P.edge); poly(m.m, V, Vd, Ud, shade(P.edge, -0.15)); }
      roads(m, P); W.ter = m.mesh(); v.scene.add(W.ter);
    }
    function poly(m, A, B, D, c) {
      var e = W.col.set(c), ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = D[0] - A[0], wy = D[1] - A[1], wz = D[2] - A[2], ny = uz * wx - ux * wz;
      void uy; void wy;
      if (ny < -1e-6) { var t = B; B = D; D = t; }
      m.pos.push(A[0], A[1], A[2], B[0], B[1], B[2], D[0], D[1], D[2]);
      for (var k = 0; k < 3; k++) m.col.push(e.r, e.g, e.b);
    }
    function river(P, p, m) {   // deux rives et un canal
      var R0 = P3.rng(5), x, z, ST_ = 0.95;
      function chord(z) { return Math.sqrt(Math.max(0, 9.7 * 9.7 - z * z)); }
      [[-9.65, -1.4], [1.4, 9.65]].forEach(function (b) {
        for (z = b[0]; z < b[1] - 0.01; z += ST_) {
          var z1 = Math.min(b[1], z + ST_), c0 = chord(z), c1 = chord(z1), N = Math.max(2, Math.round(Math.max(c0, c1) * 2 / 1.1));
          for (var i = 0; i < N; i++) {
            var f0 = i / N * 2 - 1, f1 = (i + 1) / N * 2 - 1, A = [f0 * c0, 0, z], B = [f1 * c0, 0, z], D = [f0 * c1, 0, z1], E = [f1 * c1, 0, z1];
            poly(m.m, A, B, D, R0() < 0.5 ? p.top : p.top2); poly(m.m, B, E, D, R0() < 0.5 ? p.top : p.top2);
          }
          [-1, 1].forEach(function (s) { m.box(s * (c0 + c1) / 2 * 0.985, -0.8, (z + z1) / 2, 0.5, 1.6, z1 - z + 0.05, P.edge, 0, 0, 0); });
        }
      });
      [-1.42, 1.42].forEach(function (q) { m.box(0, -0.75, q, 19.1, 1.5, 0.16, mix(p.top2, '#000000', 0.08), 0, 0, 0, P.edge); });
      m.box(0, -1.25, 0, 19, 0.3, 2.8, shade(P.water, -0.35));
      for (x = -8.5; x < 9; x += 1.9) if (Math.abs(x) > 1.6) m.dode(x + R0(), -0.45, (R0() - 0.5) * 1.9, 0.5, 0.35, 0.45, '#8C93A8', 0, x, 0);
      roads(m, P); W.ter = m.mesh(); v.scene.add(W.ter);
    }
    function roads(m, P) {
      var o = {}, q = {}, R0 = P3.rng(3), n;
      for (n = 0; n < M.np; n++) {
        var pa = M.paths[n], s, st = 0.42;
        for (s = 0; s < pa.len - 0.2; s += st) {
          C.along(pa, s, 0, o); C.along(pa, Math.min(pa.len, s + st), 0, q);
          if (M.river && (Math.abs(o.z) < 1.35 || Math.abs(q.z) < 1.35)) continue;
          var W0 = 0.72, dy = 0.05 + n * 0.012;
          var A = [o.x - o.tz * W0, 0, o.z + o.tx * W0], B = [o.x + o.tz * W0, 0, o.z - o.tx * W0], D = [q.x - q.tz * W0, 0, q.z + q.tx * W0], E = [q.x + q.tz * W0, 0, q.z - q.tx * W0];
          [A, B, D, E].forEach(function (z) { z[1] = M.y(z[0], z[2]) + dy; });
          var c = Math.floor(s / 0.84) % 2 ? P.path : P.path2; poly(m.m, A, B, D, c); poly(m.m, B, E, D, c);
          if (Math.round(s / st) % 5 === 0) [-1, 1].forEach(function (d) {
            var x = o.x - o.tz * 0.86 * d, z = o.z + o.tx * 0.86 * d;
            if (M.paths.slice(0, M.np).some(function (z2, i) { return i !== n && near(z2, x, z) < 0.75; })) return;
            var g = 0.2 + R0() * 0.12; m.dode(x, M.y(x, z) + 0.06, z, g * 1.3, g, g, R0() < 0.25 ? shade(P.stone, 0.25) : P.stone, 0, s, 0);
          });
        }
      }
    }
    function near(pa, x, z) { var b = 1e9; for (var i = 0; i < pa.n; i += 2) { var d = (pa.X[i] - x) * (pa.X[i] - x) + (pa.Z[i] - z) * (pa.Z[i] - z); if (d < b) b = d; } return Math.sqrt(b); }
    function hyp(x, z) { return Math.sqrt(x * x + z * z); }
    function deco(P, p, L) {
      var m = Mod(), R0 = P3.rng(91 + M.i), put_ = [], n = 0, th = v.theme.id, BU = [shade(P.top2, -0.22), shade(P.top2, -0.32)];
      for (var t = 0; t < 900 && n < 20; t++) {
        var a = R0() * PI * 2, r = Math.sqrt(R0()) * 9.2, x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (M.river && Math.abs(z) < 2) continue;
        var ok = hyp(x - M.base[0], z - M.base[1]) > 2.4 && M.paths.slice(0, M.np).every(function (q) { return near(q, x, z) > 1.25; }) && M.slots.every(function (s) { return hyp(s.x - x, s.z - z) > 1.35; }) && M.nodes.every(function (s) { return hyp(s.x - x, s.z - z) > 1.6; }) && put_.every(function (s) { return hyp(s[0] - x, s[1] - z) > 1; });
        if (!ok) continue; put_.push([x, z]); n++;
        var y = M.y(x, z), s = 0.55 + R0() * 0.4, k = R0(), far = r > 6;
        if (far && k < 0.42) tree(m, x, y, z, s * 1.45, L, th);
        else if (k < 0.68) { m.ico(x, y + 0.16 * s, z, 0.9 * s, 0.6 * s, 0.8 * s, BU[0]); m.ico(x + 0.35 * s, y + 0.12 * s, z + 0.1, 0.55 * s, 0.42 * s, 0.5 * s, BU[1]); }
        else if (k < 0.85) { m.cyl(x, y + 0.14 * s, z, 0.16 * s, 0.3 * s, 0.16 * s, '#FFF4E0'); m.sph(x, y + 0.32 * s, z, 0.55 * s, 0.32 * s, 0.55 * s, M.id === 'ile' ? '#FF9C87' : '#F26B5E'); }
        else { m.dode(x, y + 0.14 * s, z, 0.7 * s, 0.5 * s, 0.6 * s, '#A9AEBF', 0, a, 0); }
      }
      if (M.id === 'tortue') {   // petit village sur la carapace
        [[-1.9, -8.2, 0.4], [2.2, -8, -0.3], [2.3, -5.9, 0.2]].forEach(function (q, i) { var y = M.y(q[0], q[1]); m.box(q[0], y + 0.3, q[1], 0.7, 0.6, 0.6, ['#FFF3DC', '#FFE0B8', '#F9D5D0'][i], 0, q[2], 0); m.cone6(q[0], y + 0.85, q[1], 0.6, 0.55, 0.6, ['#F26B5E', '#4C8DE8', '#F5B82E'][i], 0, q[2], 0); m.box(q[0] + Math.sin(q[2]) * 0.31, y + 0.2, q[1] + Math.cos(q[2]) * 0.31, 0.2, 0.38, 0.05, '#7A4B2E', 0, q[2], 0); });
      }
      // panneaux d'entrée : c'est par là qu'ils arrivent
      M.ent.forEach(function (e, i) { var o = C.along(M.paths[Math.min(i, M.np - 1)], 1.3, 1.25, {}), y = M.y(o.x, o.z); m.box(o.x, y + 0.45, o.z, 0.1, 0.9, 0.1, '#8B5A2B'); m.box(o.x, y + 0.85, o.z, 0.75, 0.42, 0.08, '#F26B5E', 0, 0.2, 0.06); m.box(o.x, y + 0.88, o.z + 0.05, 0.12, 0.22, 0.05, '#FFF3DC', 0, 0.2, 0.06); m.box(o.x, y + 0.72, o.z + 0.05, 0.12, 0.07, 0.05, '#FFF3DC', 0, 0.2, 0.06); });
      v.scene.add(m.mesh());
    }
    function tree(m, x, y, z, s, L, th) {
      if (th === 'espace') { m.octa(x, y + 0.6 * s, z, 0.5 * s, 1.4 * s, 0.5 * s, L[0], 0, x, 0.15); m.octa(x + 0.3 * s, y + 0.35 * s, z, 0.32 * s, 0.8 * s, 0.32 * s, L[1], 0, 0, -0.3); return; }
      m.hex(x, y + 0.3 * s, z, 0.12 * s, 0.6 * s, 0.12 * s, '#8B5A2B');
      if (th === 'plage') { for (var i = 0; i < 5; i++) { var a = i * 1.2566; m.box(x + Math.cos(a) * 0.4 * s, y + 1.15 * s, z + Math.sin(a) * 0.4 * s, 0.95 * s, 0.07 * s, 0.28 * s, L[i % 2], 0, -a, -0.4); } m.hex(x, y + 0.8 * s, z, 0.1 * s, 0.7 * s, 0.1 * s, '#A0703C'); }
      else if (th === 'printemps') { m.ico(x, y + 1 * s, z, 1.25 * s, 1.1 * s, 1.2 * s, L[0]); m.ico(x + 0.35 * s, y + 0.8 * s, z + 0.25 * s, 0.7 * s, 0.65 * s, 0.7 * s, L[1]); }
      else { m.cone6(x, y + 0.85 * s, z, 0.62 * s, 0.9 * s, 0.62 * s, L[0]); m.cone6(x, y + 1.3 * s, z, 0.45 * s, 0.75 * s, 0.45 * s, th === 'noel' ? '#4FAE78' : L[1]); if (th === 'noel') m.cone6(x, y + 1.6 * s, z, 0.2 * s, 0.3 * s, 0.2 * s, '#FFFFFF'); }
    }
    // le bastion : un jouet mécanique, avec sa grosse clé de laiton
    function bastion() {
      var T = v.THREE, m = Mod(), x, i, wall = '#FFE9C9', wall2 = '#F2CFA0', roof = '#F26B5E', brass = '#F5B82E';
      m.cyl(0, 0.12, 0, 3.3, 0.24, 3.3, '#B9B3C9'); m.cyl(0, 0.3, 0, 3, 0.18, 3, '#D5D0E0');
      m.cyl(0, 0.85, 0, 2.3, 1.1, 2.3, wall, 0, 0, 0, wall2);
      for (i = 0; i < 10; i++) { var a = i / 10 * PI * 2; m.box(Math.cos(a) * 1.08, 1.5, Math.sin(a) * 1.08, 0.36, 0.28, 0.3, wall, 0, -a, 0); }
      [0.785, 2.356, 3.927, 5.498].forEach(function (a, k) { var X = Math.cos(a) * 1.18, Z = Math.sin(a) * 1.18; m.cyl(X, 0.95, Z, 0.72, 1.6, 0.72, wall2, 0, 0, 0, wall); m.cone(X, 2.05, Z, 1, 0.75, 1, k % 2 ? roof : shade(roof, -0.1)); m.sph(X, 2.45, Z, 0.14, 0.14, 0.14, brass); });
      m.cyl(0, 1.8, 0, 1.15, 1.1, 1.15, wall, 0, 0, 0, wall2); m.cone(0, 2.85, 0, 1.7, 1.15, 1.7, roof); m.sph(0, 3.45, 0, 0.2, 0.2, 0.2, brass);
      var d = M.id === 'tortue' ? 0 : 0;   // porte tournée vers l'arrivée du chemin
      var e = M.paths[0], ax = e.X[e.n - 3] - M.base[0], az = e.Z[e.n - 3] - M.base[1], an = Math.atan2(ax, az) + d;
      function rot(X, Y, Z, sx, sy, sz, c, g) { var c1 = Math.cos(an), s1 = Math.sin(an); m[g || 'box'](X * c1 + Z * s1, Y, -X * s1 + Z * c1, sx, sy, sz, c, 0, an, 0); }
      rot(0, 0.7, 1.12, 0.9, 0.95, 0.16, '#7A4B2E'); rot(0, 0.72, 1.2, 0.72, 0.78, 0.06, '#A0683E'); rot(0, 0.75, 1.24, 0.08, 0.78, 0.04, brass); rot(0.2, 0.72, 1.26, 0.1, 0.1, 0.06, brass);
      rot(-0.26, 1.95, 0.55, 0.2, 0.26, 0.08, '#1E1A3A'); rot(0.26, 1.95, 0.55, 0.2, 0.26, 0.08, '#1E1A3A'); rot(0, 1.64, 0.58, 0.34, 0.07, 0.06, '#1E1A3A');
      W.keep = new T.Group(); W.keep.position.set(M.base[0], M.y(M.base[0], M.base[1]), M.base[1]); W.keep.add(m.mesh());
      var k = Mod(); k.cyl(0, 0, 0, 0.16, 0.8, 0.16, brass, PI / 2, 0, 0); k.tor(-0.3, 0, -0.45, 0.62, 0.62, 0.5, brass); k.tor(0.3, 0, -0.45, 0.62, 0.62, 0.5, brass);
      W.key = k.mesh(); W.key.position.set(-Math.sin(an) * 1.5, 1.05, -Math.cos(an) * 1.5); W.key.rotation.y = an; W.keep.add(W.key);
      var f = Mod(); f.box(0.36, 0, 0, 0.72, 0.4, 0.04, brass); f.box(0.36, 0, 0.03, 0.2, 0.2, 0.03, roof, 0, 0, 0.78);
      W.flag = f.mesh(); W.flag.position.set(0, 3.95, 0); W.keep.add(W.flag); var po = Mod(); po.cyl(0, 3.8, 0, 0.06, 0.8, 0.06, '#7A4B2E'); W.keep.add(po.mesh());
      v.scene.add(W.keep); W.door = an;
    }
    function bridge(P) {
      var T = v.THREE, m = Mod(), i; W.br = [];
      for (i = 0; i < 5; i++) m.box(0, 0.02, 0.14 + i * 0.28, 2, 0.12, 0.24, i % 2 ? '#B97A48' : '#C98B56');
      [-0.98, 0.98].forEach(function (x) { m.box(x, 0.2, 0.7, 0.1, 0.1, 1.4, '#8B5A2B'); m.box(x, 0.12, 1.3, 0.14, 0.34, 0.14, '#8B5A2B'); });
      var g = m.geo();
      [-1, 1].forEach(function (d) { var gr = new T.Group(), me = new T.Mesh(g, v.vmat); if (d > 0) me.rotation.y = PI; gr.position.set(0, 0, d * 1.42); gr.add(me); v.scene.add(gr); W.br.push(gr); });
      var t = Mod(); [[-1.35, -1.75], [1.35, -1.75], [-1.35, 1.75], [1.35, 1.75]].forEach(function (q) { t.cyl(q[0], 0.55, q[1], 0.55, 1.1, 0.55, '#FFE9C9'); t.cone(q[0], 1.35, q[1], 0.8, 0.6, 0.8, '#4C8DE8'); }); v.scene.add(t.mesh()); void P;
    }
    function gates() {
      var T = v.THREE; W.gates = [];
      M.gate.forEach(function (s, i) {
        var o = C.along(M.paths[i], s, 0, {}), g = new T.Group(), b = new T.Group(), a = Mod(), n = Mod(), k;
        a.box(-1.05, 0.45, 0, 0.26, 0.9, 0.26, '#8B5A2B'); a.box(1.05, 0.4, 0, 0.2, 0.8, 0.2, '#8B5A2B'); a.sph(-1.05, 0.98, 0, 0.3, 0.3, 0.3, '#F5B82E');
        for (k = 0; k < 6; k++) { n.box(0.2 + k * 0.36, 0, 0, 0.36, 0.2, 0.16, k % 2 ? '#FFFFFF' : '#F26B5E'); n.box(0.2 + k * 0.36, -0.24, 0, 0.08, 0.34, 0.08, '#FFFFFF'); }
        g.add(a.mesh()); b.add(n.mesh()); b.position.set(-1.05, 0.72, 0); g.add(b); g.position.set(o.x, M.y(o.x, o.z), o.z); g.rotation.y = Math.atan2(o.tx, o.tz); v.scene.add(g); W.gates.push(b);
      });
    }
    function turtle() {
      var T = v.THREE, sk = '#9BD68B', sk2 = '#7FC276', m = Mod(), g = new T.Group();
      m.sph(0, 0.1, 0, 2.6, 2.2, 2.6, sk); m.sph(0, -0.55, 0.9, 2.2, 1.2, 2.4, sk2); m.sph(0, 0.2, -1, 2, 1.7, 1.4, sk);
      m.ico(-0.95, 0.75, -0.5, 0.75, 0.85, 0.75, '#FFFFFF'); m.ico(0.95, 0.75, -0.5, 0.75, 0.85, 0.75, '#FFFFFF'); m.ico(-1.02, 0.85, -0.78, 0.36, 0.42, 0.3, '#1E1A3A'); m.ico(1.02, 0.85, -0.78, 0.36, 0.42, 0.3, '#1E1A3A');
      m.sph(-1.2, 0.15, -0.6, 0.5, 0.3, 0.4, '#FFB3C7'); m.sph(1.2, 0.15, -0.6, 0.5, 0.3, 0.4, '#FFB3C7');
      m.cyl(0, 1.25, 0.2, 1.5, 0.14, 1.5, '#F4C95D'); m.cyl(0, 1.5, 0.2, 0.9, 0.5, 0.9, '#F4C95D'); m.cyl(0, 1.38, 0.2, 0.94, 0.16, 0.94, '#F26B5E');
      g.add(m.mesh()); g.position.set(0, -0.1, 11.2); g.rotation.x = -0.3; v.scene.add(g); W.head = g; W.flip = [];
      [[-9.4, -5.6, 0.7], [9.4, -5.6, -0.7], [-8.4, 8, 2.3], [8.4, 8, -2.3]].forEach(function (q, i) { var f = Mod(), n = new T.Group(); f.sph(0, 0, 0, 1.9, 0.6, 4, i % 2 ? sk : sk2); f.sph(0.3, 0.2, 0.6, 0.6, 0.3, 0.8, sk2); f.sph(-0.3, 0.22, -0.4, 0.5, 0.25, 0.6, sk); n.add(f.mesh()); n.position.set(q[0], -0.75, q[1]); n.rotation.y = q[2] + (i < 2 ? PI : 0); v.scene.add(n); W.flip.push(n); });
      var t = Mod(); t.cone(0, 0, 0, 1.1, 1.8, 0.8, sk, -PI / 2, 0, 0); var tm = t.mesh(); tm.position.set(0, -0.75, -10.4); v.scene.add(tm); W.tail = tm;
    }
    function nodes(L) {
      W.nodes = M.nodes.map(function (q, i) {
        var m = Mod(), k;
        if (q.k === 0) { for (k = 0; k < 3; k++) { var a = k * 2.1 + i; tree(m, Math.cos(a) * 0.6, 0, Math.sin(a) * 0.5, 0.95 + k * 0.12, ['#5FAF5A', '#4C9A4C'], L === LEAF.plage ? 'plage' : 'foret'); } m.cyl(0.1, 0.16, 0.75, 0.28, 0.8, 0.28, '#B97A48', 0, 0, PI / 2); m.cyl(0.1, 0.4, 0.78, 0.26, 0.7, 0.26, '#C98B56', 0, 0.2, PI / 2); }
        else { m.dode(0, 0.4, 0, 1.4, 1.1, 1.2, '#98A2BE', 0, i, 0); m.dode(0.65, 0.25, 0.4, 0.8, 0.65, 0.75, '#B3BCD3', 0, 1, 0); m.dode(-0.6, 0.22, 0.45, 0.75, 0.55, 0.7, '#8791AF', 0, 2, 0); m.octa(0.1, 0.95, 0.3, 0.22, 0.5, 0.22, '#BFE9FF', 0, 0, 0.3); }
        var me = m.mesh(); me.position.set(q.x, M.y(q.x, q.z), q.z); v.scene.add(me); return me;
      });
    }
    /* ------------------------------ monstres ------------------------------ */
    function mobGeo(k) {
      var m = Mod(), I = '#1E1A3A', w = '#FFFFFF', c = MOBCOL[k], i;
      switch (k) {
        case 0: m.sph(0, 0.42, 0, 0.9, 0.8, 0.85, c); m.box(0, 0.3, 0.38, 0.5, 0.2, 0.12, I); for (i = -2; i < 3; i++) m.box(i * 0.1, 0.36, 0.45, 0.07, 0.09, 0.05, w); m.eyes(0.17, 0.58, 0.36, 0.2); m.cone(-0.26, 0.86, 0, 0.16, 0.3, 0.16, '#FFE08A', 0, 0, 0.35); m.cone(0.26, 0.86, 0, 0.16, 0.3, 0.16, '#FFE08A', 0, 0, -0.35); m.ico(-0.2, 0.06, 0.1, 0.24, 0.14, 0.32, shade(c, -0.25)); m.ico(0.2, 0.06, 0.1, 0.24, 0.14, 0.32, shade(c, -0.25)); break;
        case 1: m.sph(0, 0.2, 0, 0.55, 0.42, 1.1, c); m.sph(0, 0.42, 0.42, 0.42, 0.5, 0.4, c); m.cyl(0, 0.52, -0.2, 0.34, 0.8, 0.34, '#EE4D3D', PI / 2, 0, 0); m.cone(0, 0.52, 0.32, 0.34, 0.3, 0.34, w, PI / 2, 0, 0); m.cone(0, 0.52, -0.78, 0.3, 0.5, 0.3, '#FFB02E', -PI / 2, 0, 0); m.eyes(0.13, 0.78, 0.45, 0.2); m.box(0.24, 0.52, -0.45, 0.2, 0.05, 0.3, '#F5B82E'); m.box(-0.24, 0.52, -0.45, 0.2, 0.05, 0.3, '#F5B82E'); break;
        case 2: m.sph(0, 0.62, 0, 1.1, 0.95, 1.1, c); m.cyl(0, 0.42, 0, 1.18, 0.12, 1.18, shade(c, 0.3)); m.cyl(0, 0.24, 0, 0.9, 0.36, 0.9, '#5C4A6E'); m.tor(0, 1.12, 0, 0.3, 0.3, 0.3, I); m.box(-0.62, 0.6, 0, 0.2, 0.1, 0.3, I); m.box(0.62, 0.6, 0, 0.2, 0.1, 0.3, I); m.eyes(0.18, 0.28, 0.42, 0.17, '#FFE66D'); break;
        case 3: m.sph(0, 1.25, 0, 0.95, 1.05, 0.95, c); m.sph(-0.2, 1.5, 0.28, 0.2, 0.26, 0.12, '#FFC9C9'); m.cone(0, 0.72, 0, 0.18, 0.16, 0.18, shade(c, -0.2)); m.cyl(0, 0.55, 0, 0.04, 0.3, 0.04, w); m.sph(0, 0.25, 0, 0.62, 0.52, 0.6, '#A8794F'); for (i = 0; i < 7; i++) m.cone6(Math.cos(i * 0.9) * 0.22, 0.42 + (i % 2) * 0.08, -0.12 + Math.sin(i * 0.9) * 0.16, 0.08, 0.22, 0.08, '#6B4A33', -0.5, i, 0); m.eyes(0.12, 0.3, 0.26, 0.15); m.ico(0, 0.2, 0.32, 0.1, 0.08, 0.08, I); break;
        case 4: case 5: m.box(0, 0.45, 0, 0.92, 0.85, 0.85, c); m.box(0, 0.9, 0, 0.7, 0.12, 0.64, shade(c, 0.35)); m.box(0, 0.05, 0, 1.05, 0.1, 0.98, shade(c, -0.15)); m.eyes(0.2, 0.56, 0.44, 0.24); m.box(0, 0.28, 0.44, 0.3, 0.08, 0.04, I); m.sph(-0.25, 0.75, 0.3, 0.14, 0.14, 0.1, w); break;
        case 6: m.ico(0, 0.45, 0, 0.95, 0.85, 0.85, c); m.ico(-0.3, 0.35, 0.05, 0.5, 0.5, 0.5, w); m.ico(0.3, 0.35, 0.05, 0.5, 0.5, 0.5, w); m.cyl(0, 0.9, 0, 0.55, 0.24, 0.5, w); m.box(0, 0.92, 0.25, 0.22, 0.07, 0.04, '#EE4D3D'); m.box(0, 0.92, 0.25, 0.07, 0.2, 0.04, '#EE4D3D'); m.eyes(0.15, 0.52, 0.38, 0.17); m.sph(0, 0.38, 0.42, 0.1, 0.07, 0.05, '#FF7EA8'); break;
        case 7: m.sph(0, 0.42, 0, 0.6, 0.78, 0.55, c); m.box(0, 0.3, 0, 0.62, 0.22, 0.56, '#4C8DE8'); m.cone(-0.38, 0.72, 0, 0.16, 0.42, 0.1, c, 0, 0, 1.1); m.cone(0.38, 0.72, 0, 0.16, 0.42, 0.1, c, 0, 0, -1.1); m.eyes(0.14, 0.6, 0.25, 0.2); m.box(0, 0.42, 0.28, 0.26, 0.05, 0.04, I); m.box(0.42, 0.62, 0.1, 0.1, 0.75, 0.1, '#C9D2E3', 0, 0, -0.25); m.tor(0.52, 1, 0.1, 0.3, 0.3, 0.4, '#C9D2E3'); break;
        case 8: m.sph(0, 0.38, 0, 0.66, 0.7, 0.62, c); m.eyes(0.14, 0.45, 0.28, 0.17); m.cyl(0.0, 0.95, 0, 0.06, 0.7, 0.06, '#8B5A2B'); m.cone(0, 1.36, 0, 1.75, 0.46, 1.75, '#FF6FA5'); m.cone(0, 1.42, 0, 1.1, 0.42, 1.1, '#FFD1E1'); m.sph(0, 1.66, 0, 0.12, 0.12, 0.12, '#F5B82E'); break;
        case 9: m.sph(0, 0.4, 0, 0.78, 0.75, 0.85, c); m.sph(0, 0.36, 0.42, 0.28, 0.2, 0.22, '#FF9DB0'); m.eyes(0.16, 0.56, 0.32, 0.12); m.sph(0, 0.72, -0.02, 0.66, 0.36, 0.66, '#F5B82E'); m.cyl(0, 0.82, 0.3, 0.2, 0.1, 0.2, '#FFF7C9', PI / 2, 0, 0); m.box(-0.36, 0.18, 0.32, 0.22, 0.1, 0.24, '#FFE3C2'); m.box(0.36, 0.18, 0.32, 0.22, 0.1, 0.24, '#FFE3C2'); break;
        case 10: m.sph(0, 0.42, 0, 0.62, 0.78, 0.58, c); m.box(0, 0.6, 0.2, 0.62, 0.18, 0.26, I); m.eyes(0.14, 0.6, 0.31, 0.14); m.cone(-0.2, 0.9, 0, 0.18, 0.24, 0.12, c); m.cone(0.2, 0.9, 0, 0.18, 0.24, 0.12, c); m.ico(0.05, 0.62, -0.46, 0.8, 0.85, 0.7, '#D9A05B'); m.box(0.05, 1.02, -0.4, 0.22, 0.16, 0.2, '#B97A48'); m.octa(0.2, 1.1, -0.42, 0.2, 0.26, 0.2, '#B58CFF'); break;
        case 11: m.cyl(0, 0.5, 0, 0.5, 0.85, 0.5, c); m.cyl(0, 0.5, 0, 0.53, 0.2, 0.53, '#FFE08A'); m.cyl(0, 0.95, 0, 0.4, 0.08, 0.4, '#FFF3DC'); m.cyl(0.06, 1.1, 0, 0.05, 0.28, 0.05, I, 0, 0, -0.4); m.octa(0.13, 1.28, 0, 0.26, 0.3, 0.26, '#FFD23F'); m.eyes(0.13, 0.7, 0.22, 0.17); m.box(0, 0.34, 0.26, 0.22, 0.06, 0.03, I); m.ico(-0.16, 0.05, 0.1, 0.2, 0.12, 0.28, I); m.ico(0.16, 0.05, 0.1, 0.2, 0.12, 0.28, I); break;
      }
      return m.geo();
    }
    function mobMeshes() {
      var T = v.THREE, k; W.mob = [];
      for (k = 0; k < 12; k++) W.mob.push(inst(mobGeo(k), 64));
      var d = Mod(); d.dode(0, 0.1, 0, 0.9, 0.45, 0.9, '#8A6142'); d.dode(0.3, 0.16, 0.25, 0.4, 0.3, 0.4, '#A67B55'); d.dode(-0.3, 0.12, -0.2, 0.4, 0.28, 0.4, '#6F4C33'); W.mound = inst(d.geo(), 24);
      var pl = new T.PlaneGeometry(1, 1), b1 = new T.MeshBasicMaterial({ color: 0x1E1A3A, fog: false, depthTest: false }), b2 = new T.MeshBasicMaterial({ color: 0xffffff, fog: false, depthTest: false });
      W.bar0 = inst(pl, 80, b1); W.bar1 = inst(pl, 80, b2); W.bar0.renderOrder = 6; W.bar1.renderOrder = 7;
      var sg = new T.CircleGeometry(0.5, 14); sg.rotateX(-PI / 2);
      W.shade = inst(sg, 100, new T.MeshBasicMaterial({ color: 0x1E1A3A, transparent: true, opacity: 0.24, depthWrite: false })); W.shade.renderOrder = 1;
      var mk = Mod(); mk.cone(0, 0, 0, 0.42, 0.5, 0.42, '#FF3B3B', PI, 0, 0); mk.box(0, 0.42, 0, 0.16, 0.36, 0.16, '#FF3B3B'); W.mark = inst(mk.geo(), 12);
      var nt = Mod(); for (k = 0; k < 6; k++) { var a = k / 6 * PI; nt.box(0, 0.05, 0, 1.3, 0.05, 0.05, '#FFF3DC', 0, a, 0); nt.tor(0, 0.1 + (k % 3) * 0.24, 0, 1.25 - (k % 3) * 0.36, 1.25 - (k % 3) * 0.36, 0.25, '#FFF3DC', PI / 2, 0, 0); } W.net = inst(nt.geo(), 12);
      var ic = Mod(); ic.octa(0, 0.45, 0, 1.15, 1.3, 1.15, '#BFF0FF'); W.ice = inst(ic.geo(), 40, new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false }));
      W.boss = [bossGlouton(), bossBaronne(), bossColosse()];
      W.boss.forEach(function (b) { b.g.visible = false; v.scene.add(b.g); });
    }
    function part(g, m, x, y, z) { var me = m.mesh(); me.position.set(x || 0, y || 0, z || 0); g.add(me); return me; }
    function bossGlouton() {
      var g = new v.THREE.Group(), m = Mod(), c = '#7A4FBF', b = {}; b.g = g;
      m.sph(0, 0.95, -0.25, 2.5, 1.8, 2.2, c); m.sph(0, 0.5, 0, 2.7, 1, 2.3, '#5E3A9C'); for (var i = 0; i < 7; i++) m.sph(Math.cos(i * 2.4) * 0.8, 1.2 + (i % 3) * 0.2, -0.4 + Math.sin(i * 2.4) * 0.6, 0.35, 0.25, 0.35, '#F5B82E');
      m.sph(-1.05, 0.2, 0.7, 0.8, 0.4, 1, '#5E3A9C'); m.sph(1.05, 0.2, 0.7, 0.8, 0.4, 1, '#5E3A9C'); m.cyl(0, 1.92, -0.3, 0.8, 0.3, 0.8, '#FFD23F'); for (i = 0; i < 5; i++) m.cone(Math.cos(i * 1.257) * 0.33, 2.18, -0.3 + Math.sin(i * 1.257) * 0.33, 0.2, 0.3, 0.2, '#FFD23F');
      part(g, m);
      m = Mod(); m.sph(0, 0.25, 0.4, 2.1, 0.8, 1.6, '#8E62D6'); m.eyes(0.5, 0.75, 0.75, 0.62); for (i = -3; i < 4; i++) m.cone(i * 0.24, -0.1, 1.05 - Math.abs(i) * 0.09, 0.2, 0.26, 0.14, '#FFFFFF', PI, 0, 0); b.top = part(g, m, 0, 1, 0.2);
      m = Mod(); m.sph(0, 0, 0.45, 2, 0.6, 1.5, '#6B45AA'); m.sph(0, 0.16, 0.5, 1.6, 0.35, 1.2, '#D9365E'); m.sph(0, 0.3, 0.75, 0.7, 0.18, 0.9, '#FF7EA8'); for (i = -3; i < 4; i++) m.cone(i * 0.24, 0.28, 1.05 - Math.abs(i) * 0.09, 0.18, 0.22, 0.14, '#FFFFFF'); b.jaw = part(g, m, 0, 0.72, 0.2);
      return b;
    }
    function bossBaronne() {
      var g = new v.THREE.Group(), m = Mod(), b = { g: g }, i;
      m.ico(0, 1, 0, 2, 1.5, 1.6, '#DCE9FA'); m.ico(-0.85, 0.75, 0.1, 1.2, 1.1, 1.1, '#C6D8F0'); m.ico(0.85, 0.75, 0.1, 1.2, 1.1, 1.1, '#C6D8F0'); m.ico(0, 0.5, 0.2, 1.7, 0.8, 1.2, '#B5C9E6'); m.eyes(0.36, 1.2, 0.72, 0.42); m.box(-0.38, 1.52, 0.75, 0.42, 0.09, 0.08, '#1E1A3A', 0, 0, -0.35); m.box(0.38, 1.52, 0.75, 0.42, 0.09, 0.08, '#1E1A3A', 0, 0, 0.35);
      for (i = 0; i < 5; i++) m.ico(-0.5 + i * 0.25, 0.48, 0.82, 0.2, 0.2, 0.2, '#FFFFFF'); part(g, m);
      m = Mod(); m.sph(-0.55, 0, 0, 0.55, 0.5, 0.4, '#FF9DB8'); m.sph(0.55, 0, 0, 0.55, 0.5, 0.4, '#FF9DB8'); m.sph(0, -0.12, 0.05, 0.28, 0.24, 0.24, '#7A2E55'); b.mouth = part(g, m, 0, 0.9, 0.75);
      m = Mod(); m.cyl(0, 0.5, 0, 0.08, 1.2, 0.08, '#8B5A2B'); m.cone(0, 1.15, 0, 2.9, 0.8, 2.9, '#8E5BD6'); m.cone(0, 1.22, 0, 1.9, 0.75, 1.9, '#B58CFF'); m.sph(0, 1.62, 0, 0.18, 0.18, 0.18, '#FFD23F'); m.box(0.5, 0.1, 0.1, 0.5, 0.3, 0.1, '#FF6FA5', 0, 0, 0.3); b.hat = part(g, m, 0, 1.5, -0.75); b.hat.scale.setScalar(0.82); b.hat.rotation.x = -0.55; return b;
    }
    function bossColosse() {
      var g = new v.THREE.Group(), m = Mod(), b = { g: g };
      m.cyl(-0.45, 0.35, 0, 0.6, 0.7, 0.6, '#6D7693'); m.cyl(0.45, 0.35, 0, 0.6, 0.7, 0.6, '#6D7693'); m.cyl(0, 1.2, 0, 1.6, 1.2, 1.4, '#A97B4F'); m.sph(0, 2.15, 0.05, 1, 0.85, 0.9, '#E8B98A'); m.eyes(0.22, 2.2, 0.45, 0.26); m.box(0, 1.9, 0.47, 0.5, 0.12, 0.08, '#1E1A3A'); m.box(-0.12, 1.92, 0.5, 0.1, 0.1, 0.05, '#FFFFFF'); m.sph(0, 2.02, 0.5, 0.22, 0.2, 0.22, '#F26B5E'); part(g, m);
      m = Mod(); m.cyl(0, 2.6, 0, 1.25, 0.6, 1.15, '#93A1C4'); m.cyl(0, 2.34, 0, 1.4, 0.1, 1.3, '#C9D2E3'); m.box(1, 2.4, 0, 0.8, 0.12, 0.2, '#1E1A3A'); m.cone(-0.3, 3, 0, 0.25, 0.4, 0.25, '#F5B82E'); b.p1 = part(g, m);
      m = Mod(); m.cyl(0, 1.25, 0.1, 1.85, 1, 1.6, '#C9D2E3', 0, 0, 0, '#93A1C4'); m.disc(0, 1.3, 0.92, 0.5, 0.1, 0.5, '#F5B82E', PI / 2, 0, 0); m.disc(0, 1.3, 0.98, 0.3, 0.08, 0.3, '#F26B5E', PI / 2, 0, 0); m.sph(-1, 1.8, 0, 0.8, 0.6, 0.8, '#93A1C4'); m.sph(1, 1.8, 0, 0.8, 0.6, 0.8, '#93A1C4'); b.p2 = part(g, m);
      m = Mod(); m.cyl(0, -0.45, 0, 0.42, 1, 0.42, '#A97B4F'); m.sph(0, -1, 0, 0.6, 0.55, 0.6, '#E8B98A'); m.disc(0, -1.15, 0.55, 0.55, 0.12, 0.55, '#3E4664', PI / 2, 0, 0); m.box(0, -1.1, 0.15, 0.14, 0.14, 0.7, '#3E4664'); b.a1 = part(g, m, -1.05, 1.75, 0);
      m = Mod(); m.cyl(0, -0.45, 0, 0.42, 1, 0.42, '#A97B4F'); m.sph(0, -1, 0, 0.6, 0.55, 0.6, '#E8B98A'); m.cyl(0, -1.1, 0.4, 0.12, 1, 0.12, '#8B5A2B', PI / 2, 0, 0); m.sph(0, -1.1, 1, 0.45, 0.2, 0.6, '#C9D2E3'); b.a2 = part(g, m, 1.05, 1.75, 0); return b;
    }

    /* ------------------------------ tours, pièges, objets ------------------------------ */
    var tgeo = {};
    function towerGeo(k, lv, sp) {
      var key = k + '-' + lv + '-' + sp; if (tgeo[key]) return tgeo[key];
      var b = Mod(), t = Mod(), i, wood = '#B97A48', wood2 = '#8B5A2B', rim = ['', '#C98B56', '#C9D2E3', '#FFD23F'][lv], hy = 1, sc = sp === 1 ? '#FF7A3D' : '#49C6F0';
      b.cyl(0, 0.1, 0, 1.55, 0.2, 1.55, '#C9C4D6', 0, 0, 0, '#A49EB8'); b.cyl(0, 0.24, 0, 1.3, 0.1, 1.3, rim);
      if (lv > 1) for (i = 0; i < lv * 2; i++) b.sph(Math.cos(i * PI / lv) * 0.66, 0.24, Math.sin(i * PI / lv) * 0.66, 0.2, 0.2, 0.2, rim);
      switch (k) {
        case 0: b.hex(0, 0.6, 0, 0.3, 0.7, 0.3, wood, 0, 0, 0, wood2); b.cyl(0, 0.95, 0, 0.8, 0.12, 0.8, '#5DAE5A'); hy = 1.12;
          t.box(0, 0, 0, 0.26, 0.2, 1, wood); t.box(0, 0.02, 0.3, 1.1, 0.12, 0.14, wood2, 0, 0, 0); t.box(-0.5, 0.02, 0.18, 0.12, 0.12, 0.3, wood2, 0, 0.5, 0); t.box(0.5, 0.02, 0.18, 0.12, 0.12, 0.3, wood2, 0, -0.5, 0);
          for (i = 0; i < lv; i++) { var x = (i - (lv - 1) / 2) * 0.28; t.cone(x, 0.22, 0.4, 0.26, 0.9, 0.26, '#FF8A2E', PI / 2, 0, 0); t.cone(x, 0.24, -0.16, 0.2, 0.34, 0.2, '#5DC25A', -PI / 2, 0, 0); } break;
        case 1: b.box(0, 0.55, 0, 1, 0.55, 1, wood, 0, 0, 0, wood2); b.disc(-0.52, 0.42, 0, 0.3, 0.12, 0.3, '#5A4634', 0, 0, PI / 2); b.disc(0.52, 0.42, 0, 0.3, 0.12, 0.3, '#5A4634', 0, 0, PI / 2); hy = 0.95;
          t.box(-0.3, 0.05, 0, 0.12, 0.5, 0.12, wood2); t.box(0.3, 0.05, 0, 0.12, 0.5, 0.12, wood2); t.box(0, 0.35, -0.2, 0.16, 0.14, 1.15, wood, -0.45, 0, 0); t.cyl(0, 0.68, -0.68, 0.72 + lv * 0.08, 0.18, 0.72 + lv * 0.08, '#F2C078'); t.sph(0, 0.8, -0.68, 0.6 + lv * 0.08, 0.3, 0.6 + lv * 0.08, '#FFF3F7'); t.ico(0, 0.98, -0.68, 0.2, 0.2, 0.2, '#EE3D5A'); break;
        case 2: b.cyl(0, 0.6, 0, 0.6, 0.7, 0.6, '#7FCBEA', 0, 0, 0, '#5AAFD6'); b.cone(0, 1.05, 0, 0.75, 0.35, 0.75, '#FFFFFF'); hy = 1.4;
          t.tor(0, 0, 0, 1.15, 1.15, 0.7, '#5AAFD6'); for (i = 0; i < 3 + lv - 1; i++) { var a = i / (2 + lv) * PI * 2; t.box(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0, 0.46, 0.2, 0.07, i % 2 ? '#FFFFFF' : '#D3F2FF', 0.35, 0, a); } t.ico(0, 0, 0.08, 0.26, 0.26, 0.2, '#F5B82E'); break;
        case 3: b.cyl(0, 0.5, 0, 0.9, 0.5, 0.9, '#5B4B8A', 0, 0, 0, '#463A70'); hy = 0.8;
          for (i = 0; i < 2 + lv; i++) t.tor(0, i * 0.17, 0, 0.72 - i * 0.07, 0.72 - i * 0.07, 0.75, i % 2 ? '#F5B82E' : '#E8853A', PI / 2, 0, 0); var ty = (2 + lv) * 0.17 + 0.2; t.sph(0, ty, 0, 0.66, 0.6, 0.66, '#FFE66D'); t.eyes(0.13, ty + 0.05, 0.27, 0.17); t.box(-0.14, ty + 0.2, 0.31, 0.2, 0.05, 0.05, '#1E1A3A', 0, 0, -0.4); t.box(0.14, ty + 0.2, 0.31, 0.2, 0.05, 0.05, '#1E1A3A', 0, 0, 0.4); t.box(0, ty - 0.14, 0.32, 0.16, 0.05, 0.04, '#1E1A3A'); break;
        case 4: b.cyl(0, 0.42, 0, 0.35, 0.4, 0.35, wood2); b.sph(0, 0.78, 0, 1.15, 0.5, 1.15, '#F2B23B'); b.sph(0, 1.06, 0, 1.05, 0.46, 1.05, '#FFCB4F'); b.sph(0, 1.32, 0, 0.8, 0.42, 0.8, '#F2B23B'); if (lv > 1) b.sph(0, 1.54, 0, 0.5, 0.34, 0.5, '#FFCB4F'); b.sph(0, 0.86, 0.5, 0.3, 0.3, 0.16, '#5A3A1E'); hy = 1.1;
          for (i = 0; i < 2 + lv; i++) { var q = i / (2 + lv) * PI * 2, bx = Math.cos(q) * 0.85, bz = Math.sin(q) * 0.85, by = (i % 2) * 0.35; t.ico(bx, by, bz, 0.2, 0.17, 0.26, '#FFD23F', 0, -q, 0); t.ico(bx, by, bz, 0.21, 0.18, 0.09, '#1E1A3A', 0, -q, 0); t.ico(bx, by + 0.12, bz, 0.3, 0.05, 0.12, '#FFFFFF', 0, -q, 0); } break;
        case 5: b.box(0, 0.75, 0, 0.75, 1.05, 0.75, wood, 0, 0, 0, wood2); b.box(0, 1.28, 0, 1.05, 0.14, 1.05, '#C98B56'); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.box(q[0] * 0.44, 0.7, q[1] * 0.44, 0.14, 1.15, 0.14, wood2); }); hy = 1.55;
          t.box(0, 0, 0, 0.24, 0.24, 1.3, wood2); t.box(0, 0.05, 0.35, 1.5, 0.12, 0.16, '#4C8DE8'); t.cyl(0, 0.2, 0.3, 0.07, 1.4, 0.07, '#FFF3DC', PI / 2, 0, 0); t.cone(0, 0.2, 0.75, 0.42 + lv * 0.1, 0.6, 0.42 + lv * 0.1, '#FF6FA5', PI / 2, 0, 0); t.cone(0, 0.2, 0.88, 0.25 + lv * 0.06, 0.5, 0.25 + lv * 0.06, '#FFFFFF', PI / 2, 0, 0); break;
        case 6: b.cyl(0, 0.4, 0, 0.9, 0.24, 0.9, '#5B4B8A'); hy = 0.52;
          t.cyl(0, 0.3, 0, 0.95, 0.55, 0.95, '#FFFFFF', 0, 0, 0, '#EE4D3D'); t.cyl(0, 0.05, 0, 1.02, 0.09, 1.02, '#FFD23F'); t.cyl(0, 0.56, 0, 1.02, 0.09, 1.02, '#FFD23F'); t.sph(-0.22, 0.7, 0.1, 0.16, 0.12, 0.16, wood); t.box(-0.42, 0.85, 0.1, 0.5, 0.05, 0.05, wood2, 0, 0, -0.6);
          for (i = 0; i < lv; i++) { var y = (i - (lv - 1) / 2) * 0.9; t.cone(Math.sin(y) * 0.5, 0.95 + (i % 2) * 0.12, Math.cos(y) * 0.45, 0.42, 0.55, 0.42, '#FFD23F', -PI / 2 + 0.35, y, 0); t.cyl(Math.sin(y) * 0.2, 0.84, Math.cos(y) * 0.12, 0.1, 0.5, 0.1, '#F2A92E', PI / 2 - 0.2, y, 0); } break;
      }
      if (sp) { b.octa(0.62, 0.55, 0.62, 0.24, 0.42, 0.24, sc); b.octa(-0.62, 0.55, 0.62, 0.24, 0.42, 0.24, sc); b.octa(0.62, 0.55, -0.62, 0.24, 0.42, 0.24, sc); b.octa(-0.62, 0.55, -0.62, 0.24, 0.42, 0.24, sc); }
      return (tgeo[key] = { b: b.geo(), t: t.geo(), y: hy });
    }
    function trapGeo(k) {
      var key = 't' + k; if (tgeo[key]) return tgeo[key]; var m = Mod(), i;
      if (k === 0) { for (i = 0; i < 5; i++) { m.box(-0.72 + i * 0.36, 0.45, 0, 0.3, 0.9 + (i % 2) * 0.12, 0.2, i % 2 ? '#C98B56' : '#B97A48', 0, 0, (i - 2) * 0.03); m.cone6(-0.72 + i * 0.36, 1 + (i % 2) * 0.06, 0, 0.16, 0.22, 0.14, '#C98B56'); } m.box(0, 0.6, 0.12, 1.8, 0.14, 0.1, '#8B5A2B'); m.box(0, 0.25, 0.12, 1.8, 0.14, 0.1, '#8B5A2B'); }
      if (k === 1) { m.disc(0, 0.05, 0, 0.75, 0.06, 1, '#2B2238'); m.disc(0.2, 0.08, 0.1, 0.4, 0.04, 0.5, '#4A3D63'); m.sph(-0.3, 0.1, -0.4, 0.3, 0.16, 0.3, '#4A3D63'); m.sph(0.35, 0.1, 0.5, 0.22, 0.14, 0.22, '#5E4F7D'); }
      if (k === 2) { for (i = 0; i < 4; i++) m.tor(0, 0.08 + i * 0.09, 0, 0.55, 0.55, 0.4, '#C9D2E3', PI / 2, 0, 0); m.cyl(0, 0.44, 0, 1.2, 0.1, 1.2, '#F26B5E'); m.cyl(0, 0.5, 0, 0.7, 0.05, 0.7, '#FFFFFF'); m.cyl(0, 0.53, 0, 0.32, 0.05, 0.32, '#F26B5E'); }
      if (k === 3) { var cs = ['#4C8DE8', '#F5B82E', '#F26B5E', '#5DC25A', '#B58CFF']; for (i = 0; i < 12; i++) m.ico(Math.cos(i * 2.4) * (0.15 + i * 0.045), 0.14, Math.sin(i * 2.4) * (0.15 + i * 0.045), 0.24, 0.24, 0.24, cs[i % 5]); }
      if (k === 4) { m.sph(0, 0.2, 0, 0.85, 0.5, 0.85, '#FF6FA5'); m.cyl(0, 0.46, 0, 0.34, 0.12, 0.34, '#FFD23F'); for (i = 0; i < 6; i++) m.ico(Math.cos(i) * 0.36, 0.3, Math.sin(i) * 0.36, 0.13, 0.13, 0.13, i % 2 ? '#FFFFFF' : '#49C6F0'); }
      return (tgeo[key] = m.geo());
    }
    function icon(txt, bg) {
      var T = v.THREE, tx = v.canvasTex(96, 96, function (g) { g.fillStyle = '#1E1A3A'; g.beginPath(); g.arc(48, 48, 45, 0, 7); g.fill(); g.fillStyle = bg || '#FFFDF7'; g.beginPath(); g.arc(48, 48, 38, 0, 7); g.fill(); g.font = '48px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 48, 52); });
      return new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false });
    }
    function misc() {
      var T = v.THREE, i, m;
      W.ic = {}; for (var k in ST) W.ic[k] = icon(ST[k], { ko: '#FFB3B3', jam: '#FFE08A', site: '#FFE9C9', over: '#FFF27A', sup: '#C9F2C2' }[k]);
      // emplacements libres et points de piège
      m = Mod(); m.disc(0, 0.04, 0, 0.78, 0.08, 0.78, '#FFF3DC', 0, 0, 0, '#1E1A3A'); m.disc(0, 0.06, 0, 0.66, 0.08, 0.66, '#D9CDB8'); m.box(0, 0.12, 0, 0.62, 0.05, 0.17, '#7A6A58'); m.box(0, 0.12, 0, 0.17, 0.05, 0.62, '#7A6A58'); W.slotI = inst(m.geo(), 16);
      m = Mod(); for (i = 0; i < 8; i++) { var a = i / 8 * PI * 2; m.box(Math.cos(a) * 0.52, 0.1, Math.sin(a) * 0.52, 0.12, 0.05, 0.28, '#F26B5E', 0, -a, 0); } m.box(0, 0.1, 0, 0.34, 0.05, 0.1, '#F26B5E', 0, 0.78, 0); m.box(0, 0.1, 0, 0.34, 0.05, 0.1, '#F26B5E', 0, -0.78, 0); W.spotI = inst(m.geo(), 8);
      // projectiles
      function pj(f) { var q = Mod(); f(q); return inst(q.geo(), 40); }
      W.pj = [pj(function (q) { q.cone(0, 0, 0, 0.24, 0.8, 0.24, '#FF8A2E', PI / 2, 0, 0); q.cone(0, 0, -0.45, 0.18, 0.26, 0.18, '#5DC25A', -PI / 2, 0, 0); }), pj(function (q) { q.cyl(0, 0, 0, 0.7, 0.18, 0.7, '#F2C078'); q.sph(0, 0.12, 0, 0.6, 0.3, 0.6, '#FFF3F7'); q.ico(0, 0.3, 0, 0.2, 0.2, 0.2, '#EE3D5A'); }), null, null,
        pj(function (q) { q.ico(0, 0, 0, 0.24, 0.22, 0.34, '#FFD23F'); q.ico(0, 0, 0, 0.25, 0.23, 0.1, '#1E1A3A'); q.ico(0, 0.14, 0, 0.36, 0.05, 0.14, '#FFFFFF'); }), pj(function (q) { q.cyl(0, 0, -0.3, 0.07, 1, 0.07, '#FFF3DC', PI / 2, 0, 0); q.cone(0, 0, 0.3, 0.6, 0.6, 0.6, '#FF6FA5', PI / 2, 0, 0); }), null,
        pj(function (q) { q.box(0, 0, 0, 0.1, 0.1, 0.7, '#FFFFFF'); q.cone(0, 0, 0.42, 0.24, 0.3, 0.24, '#F26B5E', PI / 2, 0, 0); }), pj(function (q) { q.dode(0, 0, 0, 0.8, 0.8, 0.8, '#3E3A5C'); q.ico(0.15, 0.2, 0.2, 0.2, 0.2, 0.2, '#8A86AD'); }), pj(function (q) { q.disc(0, 0, 0, 0.5, 0.1, 0.5, '#3E4664'); q.box(0, 0, 0.75, 0.16, 0.1, 0.7, '#3E4664'); }),
        pj(function (q) { q.tor(0, 0, 0, 0.9, 0.9, 0.3, '#FFF3DC', PI / 2, 0, 0); q.box(0, 0, 0, 0.9, 0.05, 0.05, '#FFF3DC'); q.box(0, 0, 0, 0.05, 0.05, 0.9, '#FFF3DC'); })];
      // éclats, sacs, lutins, poules
      m = Mod(); m.octa(0, 0, 0, 0.42, 0.6, 0.42, '#C79BFF'); m.octa(0, 0.02, 0, 0.2, 0.68, 0.2, '#F3E4FF'); W.gem = inst(m.geo(), 16);
      m = Mod(); m.ico(0, 0.2, 0, 0.8, 0.75, 0.7, '#D9A05B'); m.box(0, 0.6, 0, 0.24, 0.16, 0.24, '#B97A48'); W.sack = inst(m.geo(), 8);
      m = Mod(); m.sph(0, 0.2, 0, 0.34, 0.4, 0.3, '#5DAE5A'); m.sph(0, 0.44, 0, 0.28, 0.26, 0.26, '#FFD9B8'); m.cone(0, 0.68, 0, 0.32, 0.42, 0.32, '#F26B5E'); m.ico(0, 0.42, 0.14, 0.08, 0.08, 0.08, '#F2A37E'); W.elf = inst(m.geo(), 12);
      m = Mod(); m.sph(0, 0.3, 0, 0.55, 0.5, 0.62, '#FFFFFF'); m.sph(0, 0.58, 0.22, 0.28, 0.3, 0.26, '#FFFFFF'); m.cone(0, 0.56, 0.4, 0.12, 0.2, 0.12, '#FFB02E', PI / 2, 0, 0); m.box(0, 0.76, 0.22, 0.06, 0.14, 0.2, '#EE4D3D'); m.eyes(0.08, 0.62, 0.32, 0.07, '#1E1A3A'); m.cone(0, 0.45, -0.32, 0.3, 0.4, 0.2, '#F2F2F2', -0.8, 0, 0); W.hen = inst(m.geo(), 2);
      m = Mod(); m.box(0, 0.8, 0, 1.6, 1.5, 1.6, '#C98B56', 0, 0, 0, '#B97A48'); [-0.75, 0.75].forEach(function (x) { m.box(x, 0.8, 0, 0.16, 1.6, 1.68, '#8B5A2B'); }); m.box(0, 0.8, 0, 0.36, 1.56, 1.66, '#F26B5E'); m.box(0, 0.8, 0, 1.66, 1.56, 0.36, '#F26B5E'); m.tor(-0.25, 1.75, 0, 0.6, 0.5, 0.5, '#F26B5E', 0, 0, 0.4); m.tor(0.25, 1.75, 0, 0.6, 0.5, 0.5, '#F26B5E', 0, 0, -0.4); W.crate = m.mesh(); W.crate.visible = false; v.scene.add(W.crate);
      // anneaux de sélection, de portée, de visée
      function ring(r0, r1, c, o) { var q = new T.Mesh(new T.RingGeometry(r0, r1, 40), new T.MeshBasicMaterial({ color: new T.Color(c), transparent: true, opacity: o, depthWrite: false, depthTest: false, side: T.DoubleSide })); q.rotation.x = -PI / 2; q.visible = false; q.renderOrder = 5; v.scene.add(q); return q; }
      W.selR = ring(0.82, 1, '#FFFFFF', 0.95); W.selR2 = ring(1, 1.09, '#1E1A3A', 0.9); W.ranR = ring(0.975, 1, '#FFFFFF', 0.85); W.ranD = ring(0, 0.975, '#FFFFFF', 0.12);
      for (i = 0; i < 8; i++) { var r = ring(0.72, 1, '#FFFFFF', 0.8); W.rings.push({ m: r, t: 9, d: 1, r: 1 }); }
      for (i = 0; i < 4; i++) { var z = ring(0, 1, '#FFFFFF', 0.4); W.zone.push(z); }
      m = Mod(); for (i = 0; i < 6; i++) m.tor(Math.sin(i * 1.7) * 0.12, 0.25 + i * 0.42, Math.cos(i * 1.7) * 0.12, 0.8 + i * 0.42, 0.8 + i * 0.42, 0.9, i % 2 ? '#E6F2FF' : '#B9D2EE', PI / 2, 0, 0); W.torn = [m.mesh(), null]; W.torn[1] = new T.Mesh(W.torn[0].geometry, v.vmat); W.torn.forEach(function (q) { q.visible = false; v.scene.add(q); });
      // éclairs
      var lg = new T.BufferGeometry(); W.lpos = new Float32Array(3 * 2 * 160); lg.setAttribute('position', new T.BufferAttribute(W.lpos, 3)); W.line = new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xFFF27A, fog: false })); W.line.frustumCulled = false; W.line.visible = false; W.line.renderOrder = 8; v.scene.add(W.line);
    }
    // les joueurs : personnages fusionnés en un seul maillage chacun (8 joueurs = 8 appels de dessin)
    function avatar(i) {
      var pid = S.i[i]; if (W.av[pid]) return W.av[pid];
      var a = v.avatar(pid), m = v.merger(), T = v.THREE; a.root.position.set(0, 0, 0); a.root.updateMatrixWorld(true);
      var parts = [], g = a.g;
      g.traverse(function (o) { if (o.isMesh) parts.push(o); });
      parts.forEach(function (o) {
        if (o.material.transparent && o.material.opacity < 0.6) return;
        if (o.material.vertexColors) { var G = o.geometry, P = G.attributes.position.array, K = G.attributes.color.array, t = new T.Vector3(); for (var q = 0; q < P.length; q += 3) { t.set(P[q], P[q + 1], P[q + 2]).applyMatrix4(o.matrixWorld); m.pos.push(t.x, t.y, t.z); m.col.push(K[q], K[q + 1], K[q + 2]); } }
        else m.add(o.geometry, o.matrixWorld, '#' + o.material.color.getHexString());
      });
      var me = m.mesh(), tag = null;
      if (a.tag) { tag = a.tag; a.root.remove(tag); v.scene.add(tag); }
      else if (a.marker) { tag = a.marker; a.root.remove(tag); v.scene.add(tag); }
      delete v.avatars[pid]; v.scene.remove(a.root); v.scene.remove(a.shadow); v.scene.add(me);
      var o = { m: me, tag: tag, mine: !a.tag, x: M.base[0], z: M.base[1] + 2, y: 0, tx: 0, tz: 0, hop: 0, act: 0, a: 0, pid: pid };
      W.av[pid] = o; return o;
    }

    /* ------------------------------ données de l'hôte ------------------------------ */
    function sync(s, c) {
      ctx = c || ctx; var first = !S; S = s;
      if (!v) return; if (!W) { build(); return; } void first;
      var i, e, r, o = {};
      if (!s.E) return;
      // monstres
      for (i = 0; i < W.list.length; i++) W.list[i].seen = false;
      for (i = 0; i < s.E.length; i++) {
        e = s.E[i]; r = W.recs[e[0]];
        if (!r) { r = { id: e[0], k: e[1], p: e[2], s: e[3] / 10, ph: (e[0] * 1.7) % 6, flash: 0, hp: e[4], a: 0, born: W.t, spin: 0, x: 0, y: 0, z: 0, yo: 0 }; C.mobPos(M, r.k, r.p, r.s, r.id, o); r.x = o.x; r.z = o.z; r.a = Math.atan2(o.tx, o.tz); W.recs[e[0]] = r; W.list.push(r); }
        if (e[4] < r.hp) r.flash = Math.min(1, 0.35 + (r.hp - e[4]) / 30);
        r.hp = e[4]; r.f = e[5]; r.ts = e[3] / 10; if (r.p !== e[2]) { r.p = e[2]; r.s = r.ts; } if (Math.abs(r.ts - r.s) > 3) r.s += (r.ts - r.s) * 0.5; r.seen = true;
      }
      for (i = W.list.length - 1; i >= 0; i--) { r = W.list[i]; if (r.seen) continue; gone(r); delete W.recs[r.id]; W.list.splice(i, 1); }
      towersSync(s); trapsSync(s);
      for (i = 0; i < W.nodeN.length; i++) W.nodeN[i] = s.N[i];
      if (s.hp < W.hp && s.ph !== 'fin') { W.hurt = 1; v.shake(Math.min(0.7, 0.2 + (W.hp - s.hp) * 0.05)); v.dust(M.base[0], W.keep.position.y + 1, M.base[1] + 0.8, { count: 5 }); }
      W.hp = s.hp;
    }
    function gone(r) {
      if (S.ph === 'fin' && !S.F[0]) return;
      var len = M.paths[Math.min(r.p, M.paths.length - 1)].len, y = r.y + 0.5;
      if (r.p < 50 && r.s > len - 1.3 && !(r.hp < 8)) { v.dust(r.x, y - 0.4, r.z, { count: 4, color: '#FF6B6B' }); return; }
      v.burst(r.x, y, r.z, { color: [MOBCOL[r.k], shade(MOBCOL[r.k], 0.4), '#FFFFFF'], count: r.k > 11 ? 40 : 9, speed: r.k > 11 ? 8 : 4, size: r.k > 11 ? 0.32 : 0.17 });
      v.dust(r.x, y - 0.3, r.z, { count: 3, color: '#FFFFFF', size: 0.4 });
    }
    function towersSync(s) {
      var seen = {}, T = v.THREE;
      s.S.forEach(function (t) {
        var i = t[0], w = W.tw[i], key = t[1] + '-' + t[2] + '-' + t[3], P = M.slots[i]; seen[i] = 1;
        if (!w) { w = W.tw[i] = { g: new T.Group(), key: '', sh: t[8], rec: 0, a: 0, ta: 0, grow: 0, bump: 1 }; w.b = new T.Mesh(towerGeo(t[1], t[2], t[3]).b, v.vmat); w.t = new T.Mesh(w.b.geometry, v.vmat); w.g.add(w.b); w.g.add(w.t); w.ic = new T.Sprite(W.ic.site); w.ic.visible = false; w.ic.renderOrder = 9; v.scene.add(w.ic); w.g.position.set(P.x, M.y(P.x, P.z), P.z); w.y = w.g.position.y; v.scene.add(w.g); }
        if (w.key !== key) { var q = towerGeo(t[1], t[2], t[3]); w.b.geometry = q.b; w.t.geometry = q.t; w.t.position.y = q.y; w.hy = q.y; if (w.key) w.bump = 1; w.key = key; }
        w.d = t;
        if (t[8] !== w.sh) { w.sh = t[8]; if (t[7] >= 100) shotFx(w, t, P); }
      });
      for (var i = 0; i < W.tw.length; i++) if (W.tw[i] && !seen[i]) { v.scene.remove(W.tw[i].g); v.scene.remove(W.tw[i].ic); W.tw[i] = null; v.dust(M.slots[i].x, 0.3, M.slots[i].z, { count: 8 }); }
    }
    function trapsSync(s) {
      var seen = {}, T = v.THREE;
      s.B.forEach(function (b) { var i = b[0], w = W.traps[i], P = M.spots[i]; seen[i] = 1; if (w && w.k !== b[1]) { v.scene.remove(w.m); w = null; } if (!w) { w = W.traps[i] = { k: b[1], m: new T.Mesh(trapGeo(b[1]), v.vmat), pop: 1 }; w.m.position.set(P.x, M.y(P.x, P.z) + 0.05, P.z); w.m.rotation.y = P.a; v.scene.add(w.m); } if (b[2] < w.hp) w.pop = Math.max(w.pop, 0.35); w.hp = b[2]; w.cd = b[3]; });
      for (var i = 0; i < W.traps.length; i++) if (W.traps[i] && !seen[i]) { v.scene.remove(W.traps[i].m); W.traps[i] = null; }
    }
    function shotFx(w, t, P) {
      w.rec = 1; var k = t[1], r = W.recs[t[9]], T = C.TOWERS[k];
      if (k === 2) { ringFx(P.x, w.y + 0.1, P.z, T.r * C.LVR[t[2]], '#D3F2FF', 0.45, 0.35); return; }
      if (k === 6 || k === 3) return;
      if (!r) return; w.ta = Math.atan2(r.x - P.x, r.z - P.z);
      var n = t[3] === 1 && k === 0 ? 3 : 1; for (var i = 0; i < n; i++) shoot(k, P.x + Math.sin(w.ta) * 0.4, w.y + (w.hy || 1) + 0.25, P.z + Math.cos(w.ta) * 0.4, r, null, T.v, k === 1 ? 2.2 : k === 4 ? 0.5 : 0.1, (i - (n - 1) / 2) * 0.5);
    }
    function shoot(k, x, y, z, rec, to, speed, arc, side) {
      if (W.proj.length > 60) W.proj.shift();
      var tx = rec ? rec.x : to.x, tz = rec ? rec.z : to.z, d = Math.max(0.5, hyp(tx - x, tz - z));
      W.proj.push({ k: k, x: x, y: y, z: z, rec: rec, tx: tx + (side || 0), ty: rec ? rec.y + 0.5 : to.y || 0.4, tz: tz, t: 0, d: d / (speed || 12), arc: arc || 0, end: to && to.end, col: to && to.col });
    }
    function ringFx(x, y, z, r, c, o, d) { var b = W.rings[0]; for (var i = 1; i < W.rings.length; i++) if (W.rings[i].t / W.rings[i].d > b.t / b.d) b = W.rings[i]; b.t = 0; b.d = d || 0.5; b.r = r; b.o = o || 0.8; b.m.material.color.set(c); b.m.position.set(x, y + 0.12, z); }
    function bolt(x0, y0, z0, x1, y1, z1) { if (W.bolts.length > 24) W.bolts.shift(); W.bolts.push([x0, y0, z0, x1, y1, z1, 0.16]); }

    // textes volants : ceux de party3d sont coupés au-delà de six lettres, on dessine donc les longs nous-mêmes
    var says = [];
    function say(x, y, z, text, color, o) {
      o = o || {}; text = String(text).replace(/ ([!?])/g, '\u00a0$1');
      if (text.length < 6) { v.popText(x, y, z, text, color, o); return; }
      if (says.length >= 5) unsay(says.shift());
      var T = v.THREE, tx = v.canvasTex(512, 96, function (g, w, h) {
        g.font = '400 60px "Bagel Fat One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#1E1A3A';
        g.strokeText(text, w / 2, h / 2 + 3, w - 20); g.fillStyle = color || '#FFD23F'; g.fillText(text, w / 2, h / 2 + 3, w - 20);
      });
      var s = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false })); s.renderOrder = 12; s.visible = false; v.scene.add(s);
      says.push({ s: s, t: 0, x: x, y: y, z: z, k: o.size || 1 });
    }
    function unsay(p) { v.scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); }
    function saysFrame(dt) {
      for (var i = says.length - 1; i >= 0; i--) {
        var p = says[i]; p.t += dt; var f = p.t / 1.2; if (f >= 1) { unsay(p); says.splice(i, 1); continue; }
        var h = (v.portrait ? 1.15 : 1) * p.k * (f < 0.12 ? 0.4 + f * 6.5 : f < 0.22 ? 1.18 - (f - 0.12) * 1.8 : 1) * (zoomed ? 0.65 : 1), lim = v.portrait ? 6.4 : 8;
        p.s.visible = true; p.s.scale.set(h * 5.33, h, 1); p.s.position.set(P3.clamp(p.x, -lim, lim), p.y + f * 1.2, p.z); p.s.material.opacity = f > 0.7 ? (1 - f) / 0.3 : 1;
      }
    }

    /* ------------------------------ effets ponctuels ------------------------------ */
    function yAt(x, z) { return M.y(x, z); }
    function locP(l) { return C.place(M, l); }
    var CBT = { brise: ['Brisé !', '#9BE8FF'], jus: ['Court-jus !', '#FFF27A'], brasier: ['Brasier !', '#FF9A3D'], miam: ['En plein dedans !', '#FF7EA8'] };
    function event(e) {
      if (!v || !W) { if (queue.length < 20) queue.push(e); return; }
      var x, z, y, P, i, t = e[1];
      function xz(n) { x = e[n] / 10; z = e[n + 1] / 10; y = yAt(x, z); }
      function av(i2) { return S.i[i2] !== undefined && S.P[i2] ? avatar(i2) : null; }
      function who(i2, k) { var a = av(i2); if (a) a.act = k || 1; return a; }
      var pc = function (i2) { var p = ctx.player && ctx.player(S.i[i2]); return p ? p.color : '#FFFFFF'; };
      switch (t) {
        case 'cb': xz(3); P = CBT[e[2]]; if (W.t - (W.cbT || -9) > 0.7) { W.cbT = W.t; say(x, y + 1.5, z, P[0], P[1], { size: 1.15 }); } v.burst(x, y + 0.6, z, { color: [P[1], '#FFFFFF'], count: 14 }); break;
        case 'bk': xz(3); v.confetti(x, y + 1.5, z, { count: 90, speed: 7 }); ringFx(x, y, z, 5, '#FFD23F', 1, 0.9); v.shake(0.8); break;
        case 'bm': xz(2); ringFx(x, y, z, e[4] / 10, '#FFB02E', 1, 0.4); v.burst(x, y + 0.4, z, { color: e[5] ? ['#FF6FA5', '#FFD23F', '#49C6F0', '#5DC25A'] : ['#FFB02E', '#FF6B3D', '#FFFFFF'], count: 26, speed: 6 }); v.shake(0.25); break;
        case 'sur': ringFx(M.base[0], W.keep.position.y, M.base[1], 11, '#FFD23F', 1, 1.1); v.confetti(M.base[0], 3, M.base[1], { count: 60, speed: 8, color: ['#FFD23F', '#FFFFFF'] }); v.shake(1); break;
        case 'fin': if (e[2]) { for (i = 0; i < 4; i++) v.confetti(M.base[0] + (i - 1.5) * 2, 3 + i % 2, M.base[1], { count: 50, speed: 7 }); } else { v.shake(1); v.dust(M.base[0], 1, M.base[1], { count: 24, size: 0.9 }); } break;
        case 'ok': P = locP(e[2]); if (P) { v.burst(P.x, yAt(P.x, P.z) + 1.2, P.z, { color: ['#FFD23F', '#FFFFFF'], count: 14 }); if (W.tw[e[2]]) W.tw[e[2]].bump = 1; } break;
        case 'bz': P = locP(e[2]); ringFx(P.x, yAt(P.x, P.z), P.z, 4, '#FFFFFF', 1, 0.6); break;
        case 'gc': P = locP(e[2]); ringFx(P.x, yAt(P.x, P.z), P.z, 3.6, '#FFD23F', 1, 0.45); if (W.tw[e[2]]) W.tw[e[2]].bump = 1; break;
        case 'el': P = locP(e[2]); var w = W.tw[e[2]]; if (!w) break; w.rec = 1; x = P.x; z = P.z; y = w.y + (w.hy || 1) + 0.9; for (i = 3; i < e.length; i++) { var r = W.recs[e[i]]; if (!r) continue; bolt(x, y, z, r.x, r.y + 0.5, r.z); x = r.x; y = r.y + 0.5; z = r.z; } break;
        case 'jam': P = locP(e[2]); say(P.x, yAt(P.x, P.z) + 2, P.z, 'Coincée !', '#FFB02E'); break;
        case 'un': P = locP(e[2]); say(P.x, yAt(P.x, P.z) + 2, P.z, 'Réparée !', '#9BF0B4'); break;
        case 'hl': xz(2); ringFx(x, y, z, 2.3, '#FF9DC2', 0.8, 0.6); break;
        case 'bs': v.shake(0.5); v.burst(M.base[0], W.keep.position.y + 1, M.base[1], { color: ['#FFE9C9', '#F26B5E'], count: 16 }); break;
        case 'mi': xz(2); say(x, y + 3, z, 'Miam !', '#FF7EA8'); break;
        case 'ge': xz(2); say(x, y + 3.2, z, 'Aaaah…', '#FF7EA8', { size: 1.2 }); break;
        case 'so': xz(2); ringFx(x, y, z, 3.4, '#DCE9FA', 1, 0.7); v.dust(x, y + 0.8, z, { count: 18, color: '#FFFFFF', speed: 6, size: 0.6 }); say(x, y + 3.4, z, 'Pfffou !', '#DCE9FA', { size: 1.2 }); break;
        case 'pl': xz(2); v.burst(x, y + 1.8, z, { color: ['#C9D2E3', '#93A1C4', '#F5B82E'], count: 44, speed: 8, size: 0.34 }); say(x, y + 3.6, z, 'Badaboum !', '#FFD23F', { size: 1.3 }); v.shake(0.6); break;
        case 'pt': xz(2); ringFx(x, y, z, 3.4, '#FFB02E', 1, 0.5); v.dust(x, y, z, { count: 14, speed: 5 }); v.shake(0.55); break;
        case 'ca': xz(2); P = locP(e[4]); shoot(9, x, y + 2, z, null, { x: P.x, z: P.z, y: 1 }, 11, 2, 0); break;
        case 'po': xz(2); W.henT = { x: x, z: z, t: 0.3 }; break;
        case 'fo': xz(2); bolt(x - 1, 9, z - 2, x, y, z); bolt(x + 0.3, 8, z - 1, x, y, z); ringFx(x, y, z, 1.3, '#FFF27A', 1, 0.35); W.flashG = 0.25; break;
        case 'ub': if (e[2] > 0) { ringFx(M.base[0], W.keep.position.y, M.base[1], 16, '#FF6FA5', 1, 1); ringFx(M.base[0], W.keep.position.y, M.base[1], 12, '#FFD23F', 1, 0.8); v.shake(1); W.flashG = 0.5; v.confetti(M.base[0], 3, M.base[1], { count: 80, speed: 10 }); } break;
        case 'co': P = cratePos(); if (e[2]) { v.confetti(P.x, 1.5, P.z, { count: 60, speed: 6 }); say(P.x, 2.4, P.z, '+' + e[3], '#FFD23F', { size: 1.4 }); } else v.dust(P.x, 0.5, P.z, { count: 12 }); break;
        case 'bu': P = locP(e[2]); v.dust(P.x, yAt(P.x, P.z), P.z, { count: 7 }); who(e[3], 1); break;
        case 'hm': P = locP(e[2]); v.burst(P.x, yAt(P.x, P.z) + 0.8, P.z, { color: ['#FFE9C9', '#FFD23F'], count: 4, speed: 3 }); if (W.tw[e[2]]) W.tw[e[2]].bump = Math.max(W.tw[e[2]].bump, 0.5); who(e[3], 1); break;
        case 'fx': P = locP(e[2]); v.burst(P.x, yAt(P.x, P.z) + 1.1, P.z, { color: e[4] === 3 ? ['#9BF0E6'] : ['#9BF0B4', '#FFFFFF'], count: 4, speed: 2.5 }); if (e[4] === 4) say(P.x, 3.8, P.z, '+4', '#9BF0B4', { size: 1.2 }); who(e[3], 1); break;
        case 'up': P = locP(e[2]); v.confetti(P.x, yAt(P.x, P.z) + 1.4, P.z, { count: 24, speed: 3 }); say(P.x, yAt(P.x, P.z) + 2.2, P.z, 'Niveau ' + e[3], '#FFD23F'); ringFx(P.x, yAt(P.x, P.z), P.z, 1.8, '#FFD23F', 1, 0.6); who(e[4], 1); break;
        case 'ov': P = locP(e[2]); ringFx(P.x, yAt(P.x, P.z), P.z, 1.9, '#FFF27A', 1, 0.6); say(P.x, yAt(P.x, P.z) + 2.2, P.z, 'Surcharge !', '#FFF27A'); who(e[3], 1); break;
        case 'su': P = locP(e[2]); say(P.x, yAt(P.x, P.z) + 2.2, P.z, 'Livré !', '#C9F2C2'); who(e[3], 1); break;
        case 'd': xz(3); var a1 = who(e[2], 1); var rr = W.recs[e[5]]; if (a1) shoot(7, a1.x, a1.y + 0.8, a1.z, rr || null, { x: x, z: z, y: y + 0.3 }, 26, 0.2, 0); break;
        case 'bo': xz(3); var a2 = who(e[2], 1); if (a2) shoot(8, a2.x, a2.y + 1, a2.z, null, { x: x, z: z, y: y, end: 'boulet' }, hyp(a2.x - x, a2.z - z) / 0.55, 4, 0); break;
        case 'nt': xz(3); var a3 = who(e[2], 1); if (a3) shoot(10, a3.x, a3.y + 1, a3.z, null, { x: x, z: z, y: y + 0.5 }, 30, 1, 0); ringFx(x, y, z, 1.5, '#FFF3DC', 1, 0.6); break;
        case 'mk': who(e[2], 1); break;
        case 'ha': P = M.nodes[e[2]]; W.nodeK[e[2]] = 1; y = yAt(P.x, P.z); v.burst(P.x, y + 0.9, P.z, { color: P.k ? ['#B3BCD3', '#FFFFFF'] : ['#C98B56', '#5DAE5A'], count: 5, speed: 3 }); say(P.x, y + 1.6, P.z, '+' + e[3], P.k ? '#D9E2FF' : '#FFD9A0', { size: 0.9 }); who(e[4], 1); break;
        case 'lo': xz(3); v.burst(x, y + 0.5, z, { color: ['#C79BFF', '#FFFFFF'], count: 9 }); if (e[5]) say(x, y + 1, z, '+' + e[5], '#D9B8FF'); break;
        case 'tr': P = M.spots[e[2]]; if (W.traps[e[2]]) W.traps[e[2]].pop = 1; v.burst(P.x, 0.4, P.z, { color: ['#F26B5E', '#4C8DE8', '#F5B82E'], count: 10 }); break;
        case 'br': P = M.spots[e[2]]; v.burst(P.x, 0.5, P.z, { color: ['#C98B56', '#8B5A2B'], count: 14 }); break;
        case 'pw': xz(3); who(e[5], 1); ringFx(x, y, z, C.POWERS[e[2]].r, ['#FF7A3D', '#BFF0FF', '#DCE9FA', '#9BF0B4'][e[2]], 1, 0.7);
          if (e[2] === 0) v.burst(x, y + 2, z, { color: ['#FF7A3D', '#FFD23F'], count: 30, speed: 4, up: 0.2 }); else if (e[2] === 1) v.burst(x, y + 0.3, z, { color: ['#BFF0FF', '#FFFFFF', '#7FCBEA'], count: 34, speed: 6 }); else if (e[2] === 3) v.burst(x, y + 0.6, z, { color: ['#9BF0B4', '#D3FFE2', '#7FE7F2'], count: 34, speed: 5, gravity: 2 }); break;
        case 'mh': W.mechT = 1; if (M.id === 'ile') W.wave = 1; if (M.id === 'tortue') { v.shake(0.9); say(0, 2.6, 11, 'Hi hi hi !', '#D3FFE2', { size: 1.6 }); } if (M.id === 'pont') { v.burst(0, 0.2, 0, { color: ['#7FCBEA', '#FFFFFF'], count: 40, speed: 7 }); say(0, 1.6, 0, 'Plouf !', '#BFE9FF', { size: 1.5 }); } break;
        case 'mc': break;
      }
      void pc;
    }
    function cratePos() { var P = M.paths[0], o = C.along(P, P.len * 0.62, 0, {}); return o; }

    /* ------------------------------ chaque image ------------------------------ */
    var o = {}, K = null;
    function frame(dt, view, t) {
      if (!W || !S || dead) return;
      W.t = t; K = K || { w: new v.THREE.Color(), a: new v.THREE.Color(), ice: new v.THREE.Color(0.6, 1.1, 1.6), burn: new v.THREE.Color(1.7, 0.9, 0.5), bee: new v.THREE.Color(1.25, 1.2, 0.5), wet: new v.THREE.Color(0.75, 0.85, 1.15), one: new v.THREE.Color(1, 1, 1) };
      var i, q = v.camera.quaternion, nb = 0, ns = 0;
      terrainAnim(dt, t); saysFrame(dt);
      if (!S.E) { players(dt, t, 0); return; }
      ns = mobsFrame(dt, t, q); nb = W.nb;
      nb = towersFrame(dt, t, nb, q);
      for (i = 0; i < W.traps.length; i++) { var w = W.traps[i]; if (!w) continue; w.pop = Math.max(0, w.pop - dt * 3); var sy = w.k === 2 ? (w.cd ? 0.6 : 1) + w.pop * 1.4 : 1 + w.pop * 0.3; w.m.scale.set(1 + w.pop * 0.1, sy, 1 + w.pop * 0.1); if (w.k === 0) { w.m.rotation.z = w.pop * Math.sin(t * 50) * 0.1; if (w.hp < 100 && nb < 78) nb = bar(nb, M.spots[i].x, w.m.position.y + 1.35, M.spots[i].z, w.hp / 100, 1, q); } }
      W.bar0.count = nb; W.bar1.count = nb; done(W.bar0, nb); done(W.bar1, nb);
      objects(dt, t); projectiles(dt, t); selection(dt, t);
      players(dt, t, ns);
    }
    function bar(n, x, y, z, f, w, q) {
      var c = K.a; w *= 0.95;
      K.m = K.m || new v.THREE.Matrix4(); K.p = K.p || new v.THREE.Vector3(); K.s = K.s || new v.THREE.Vector3();
      K.p.set(x, y, z); K.s.set(w + 0.1, 0.21, 1); K.m.compose(K.p, q, K.s); W.bar0.setMatrixAt(n, K.m);
      var r = K.r = K.r || new v.THREE.Vector3(); r.set(-(1 - f) * w / 2, 0, 0.01).applyQuaternion(q); K.p.add(r); K.s.set(Math.max(0.02, w * f), 0.11, 1); K.m.compose(K.p, q, K.s); W.bar1.setMatrixAt(n, K.m);
      c.setRGB(f > 0.5 ? 0.36 : 1, f > 0.5 ? 0.9 : f > 0.25 ? 0.72 : 0.3, f > 0.5 ? 0.45 : 0.25); W.bar1.setColorAt(n, c);
      return n + 1;
    }
    function mobsFrame(dt, t, q) {
      var L = W.list, i, k, r, n = W.cnt || (W.cnt = new Int32Array(12)), nb = 0, ns = 0, nm = 0, nd = 0, nn = 0, ni = 0, col;
      for (k = 0; k < 12; k++) n[k] = 0; for (k = 0; k < 3; k++) W.boss[k].on = false;
      for (i = 0; i < L.length; i++) {
        r = L[i]; k = r.k; var D = C.MOBS[k], f = r.f, still = f & 6;
        r.s += (r.ts - r.s) * Math.min(1, dt * 9); C.mobPos(M, k, r.p, r.s, r.id, o);
        var kx = Math.min(1, dt * 14); r.x += (o.x - r.x) * kx; r.z += (o.z - r.z) * kx;
        var ta = o.sab ? 0 : Math.atan2(o.tx, o.tz + 0.55); r.a += P3.wrapA(ta - r.a) * Math.min(1, dt * 8);
        if (!still) r.ph += dt * (4 + D.v * 3.4); if (f & 4) r.spin += dt * 9; else r.spin *= Math.max(0, 1 - dt * 8);
        var air = (D.fly || D.air) && !(f & 256), gy = yAt(r.x, r.z), yo = o.sab ? 1.7 : air ? 1.25 + Math.sin(t * 2 + r.id) * 0.18 : (f & 1024) ? 0 : Math.abs(Math.sin(r.ph)) * 0.16; r.yo += (yo - r.yo) * Math.min(1, dt * 12); r.y = gy + r.yo;
        r.flash = Math.max(0, r.flash - dt * 4.5); var fl = r.flash, sc = D.sz * 1.12 * Math.min(1, (t - r.born) * 4 + 0.3), ug = f & 128;
        col = K.w; col.copy(f & 2 ? K.ice : f & 8 ? K.burn : f & 64 ? K.bee : f & 32 ? K.wet : K.one); if (fl > 0) { col.r += fl * 1.6; col.g += fl * 1.6; col.b += fl * 1.6; }
        if (!air || true) put(W.shade, ns++, r.x, gy + 0.09, r.z, D.sz * 0.95, 1, D.sz * 0.95);
        if (D.boss) { bossFrame(W.boss[k - 12], r, k, dt, t, fl); r.top = D.sz * 1.35; if (f & 16) put(W.mark, nm++, r.x, r.y + 3.6 + Math.sin(t * 6) * 0.1, r.z, 1.3); if (f & 256 && nn < 12) put(W.net, nn++, r.x, r.y, r.z, 2.2, 2.4, 2.2, 0, t, 0); continue; }
        if (ug) { put(W.mound, nd++, r.x, gy + 0.02, r.z, 0.9 + Math.sin(t * 14 + r.id) * 0.06, 0.9, 0.9, 0, r.a, 0); continue; }
        var sq = still ? 1 : 1 + Math.sin(r.ph * 2) * 0.07, roll = still ? 0 : Math.sin(r.ph) * 0.12, pit = f & 1024 ? Math.sin(t * 16) * 0.25 : 0; if (o.sab) roll = Math.sin(t * 22) * 0.2;
        put(W.mob[k], n[k]++, r.x, r.y, r.z, sc * (2 - sq), sc * sq, sc * (2 - sq), pit - 0.42, r.a + r.spin, roll, col);
        if (f & 2 && ni < 40) put(W.ice, ni++, r.x, r.y - 0.05, r.z, sc * 1.15, sc, sc * 1.15, 0, r.id, 0);
        if (f & 16 && nm < 12) put(W.mark, nm++, r.x, r.y + 1.7 * D.sz + Math.sin(t * 6) * 0.1, r.z, 0.75); if (f & 256 && nn < 12) put(W.net, nn++, r.x, r.y, r.z, 0.95, 1.1, 0.95, 0, r.id, 0);
        if (r.hp < 100 && nb < 60) nb = bar(nb, r.x, r.y + (k === 3 ? 2.35 : k === 8 ? 2.3 : 1.62) * D.sz, r.z, r.hp / 100, 0.85, q);
        if (f & 8 && Math.random() < dt * 5) v.dust(r.x, r.y + 0.6, r.z, { count: 1, color: '#FF9A3D', size: 0.3 });
      }
      for (k = 0; k < 12; k++) done(W.mob[k], n[k]); done(W.mound, nd); done(W.mark, nm); done(W.net, nn); done(W.ice, ni);
      for (k = 0; k < 3; k++) W.boss[k].g.visible = W.boss[k].on; W.nb = nb; return ns;
    }
    function bossFrame(b, r, k, dt, t, fl) {
      b.on = true; var g = b.g, s = (k === 14 ? 1.02 : 1.1) * Math.min(1, (t - r.born) * 1.5 + 0.2), f = r.f, act = f & 512, fz = f & 2; g.position.set(r.x, r.y, r.z); g.rotation.x = -0.38; g.rotation.y = r.a + (f & 4 ? Math.sin(t * 20) * 0.15 : 0);
      var w = fz ? 0 : Math.sin(r.ph); g.scale.set(s * (1 + fl * 0.05), s * (1 + (fz ? 0 : Math.sin(r.ph * 2) * 0.03) + fl * 0.07), s);
      b.o = (b.o || 0) + ((act ? 1 : 0) - (b.o || 0)) * Math.min(1, dt * 10);
      if (k === 12) { b.top.rotation.x = -b.o * 0.75; b.top.position.y = 1 + b.o * 0.35; b.jaw.position.y = 0.72 - b.o * 0.3; b.jaw.rotation.x = b.o * 0.35; g.rotation.z = w * 0.05; if (act && Math.random() < dt * 14) { var a = r.a + (Math.random() - 0.5) * 1.6, d = 2.5 + Math.random(); v.dust(r.x + Math.sin(a) * d, r.y + 0.6, r.z + Math.cos(a) * d, { count: 1, color: '#FFFFFF', size: 0.3 }); } }
      else if (k === 13) { b.hat.rotation.y = t * 1.4; b.hat.position.y = 1.5 + Math.sin(t * 3) * 0.06; b.mouth.scale.setScalar(1 + b.o * 0.7 + Math.sin(t * 30) * b.o * 0.08); g.rotation.z = Math.sin(t * 1.6) * 0.08; }
      else { b.a1.rotation.x = -b.o * 2.6 + w * 0.5 * (1 - b.o); b.a2.rotation.x = -b.o * 2.6 - w * 0.5 * (1 - b.o); b.p1.visible = !(f & 4096); b.p2.visible = !(f & 6144); g.rotation.z = w * 0.07; }
      if (fl > 0.3 && Math.random() < dt * 20) v.burst(r.x, r.y + 1.4, r.z, { color: ['#FFFFFF'], count: 2, speed: 3 });
    }
    function towersFrame(dt, t, nb, q) {
      for (var i = 0; i < W.tw.length; i++) {
        var w = W.tw[i]; if (!w) continue; var d = w.d, f = d[5], b = d[7] / 100, P = M.slots[i], k = d[1], off = f & 43 || b < 1;
        w.rec = Math.max(0, w.rec - dt * 5); w.bump = Math.max(0, w.bump - dt * 3.2); w.grow += (b - w.grow) * Math.min(1, dt * 8);
        var s = (1.02 + 0.07 * d[2]) * (1 + Math.sin(w.bump * PI) * 0.16), sy = s * (0.25 + 0.75 * w.grow) * (1 - Math.sin(w.bump * PI) * 0.1);
        w.g.scale.set(s, sy, s); w.t.visible = b >= 0.6;
        w.g.rotation.z = f & 2 ? 0.16 : f & 1 ? Math.sin(t * 24) * 0.03 : 0;
        w.a += P3.wrapA(w.ta - w.a) * Math.min(1, dt * 12);
        if (k === 2) { w.t.rotation.y = Math.sin(t * 0.7) * 0.5; w.t.rotation.z += dt * (off ? 0.6 : 9 * (f & 4 ? 2 : 1)); }
        else if (k === 4) w.t.rotation.y += dt * (off ? 0.3 : 2.4 * (f & 4 ? 2 : 1));
        else if (k === 6) { var bt = off ? 0 : Math.abs(Math.sin(t * (f & 4 ? 12 : 6))); w.t.scale.set(1 + bt * 0.06, 1 - bt * 0.1, 1 + bt * 0.06); }
        else if (k === 3) { w.t.rotation.y = w.a; w.t.scale.setScalar(1 + w.rec * 0.18); }
        else { w.t.rotation.y = w.a; w.t.rotation.x = k === 1 ? w.rec * 0.9 : -w.rec * 0.12; }
        var ic = b < 1 ? 'site' : f & 2 ? 'ko' : f & 1 ? 'jam' : f & 32 ? 'sn' : f & 64 ? 'cold' : f & 8 ? 'hot' : f & 4 ? 'over' : f & 16 ? 'sup' : f & 128 ? 'mer' : d[4] < 60 ? 'low' : null;
        w.ic.visible = !!ic; if (ic) { w.ic.material = W.ic[ic]; var z = (ic === 'ko' || ic === 'jam' ? 0.95 + Math.sin(t * 8) * 0.12 : 0.72) * (v.portrait ? 1.1 : 1); w.ic.scale.set(z, z, 1); w.ic.position.set(P.x, w.y + 2.75, P.z); }
        if (d[4] < 100 && b >= 1 && nb < 78) nb = bar(nb, P.x, w.y + 0.12, P.z + 1.1, d[4] / 100, 1.1, q);
        if ((f & 2 || d[4] < 35) && Math.random() < dt * 4) v.dust(P.x, w.y + 1.2, P.z, { count: 1, color: '#6A6480', size: 0.45 });
        if (f & 4 && Math.random() < dt * 9) v.burst(P.x, w.y + 1.4, P.z, { color: ['#FFF27A'], count: 1, speed: 3 });
      }
      return nb;
    }
    function objects(dt, t) {
      var i, n = 0, m = 0, s = S;
      for (i = 0; i < s.L.length; i++) { var l = s.L[i], x = l[1] / 10, z = l[2] / 10, y = yAt(x, z); if (l[4]) put(W.sack, m++, x, y + Math.abs(Math.sin(t * 4 + i)) * 0.15, z, 0.8); else { var k = 0.85 + Math.min(0.6, l[3] * 0.09); put(W.gem, n++, x, y + 0.55 + Math.sin(t * 3 + l[0]) * 0.12, z, k, k, k, 0, t * 2 + l[0], 0); } }
      done(W.gem, n); done(W.sack, m);
      // emplacements libres (plus visibles pour qui construit)
      n = 0; var bat = tabNow === 'batir'; for (i = 0; i < M.slots.length; i++) if (!W.tw[i]) { var P = M.slots[i], a = bat ? 1 + Math.sin(t * 3.4 + i) * 0.05 : 0.72; put(W.slotI, n++, P.x, yAt(P.x, P.z) + 0.02, P.z, a, 1, a); } done(W.slotI, n);
      n = 0; for (i = 0; i < M.spots.length; i++) if (!W.traps[i]) { var Q = M.spots[i], b = bat ? 1.05 : 0.6; put(W.spotI, n++, Q.x, yAt(Q.x, Q.z) + 0.04, Q.z, b, 1, b, 0, Q.a, 0); } done(W.spotI, n);
      // filons
      for (i = 0; i < W.nodes.length; i++) { W.nodeK[i] = Math.max(0, W.nodeK[i] - dt * 5); var f = 0.66 + 0.34 * Math.min(1, W.nodeN[i] / 5), g = Math.sin(W.nodeK[i] * PI); W.nodes[i].scale.set(f * (1 + g * 0.12), f * (1 - g * 0.18), f * (1 + g * 0.12)); W.nodes[i].rotation.z = Math.sin(W.nodeK[i] * 12) * 0.05; }
      // lutins : ils font l'aller-retour entre les filons et le bastion
      n = 0; var tot = s.I[2] + s.I[3], still = s.evt === 5; for (i = 0; i < tot && i < 12; i++) { var kind = i < s.I[2] ? 0 : 1, nd = null, c = 0; for (var j = 0; j < M.nodes.length; j++) if (M.nodes[j].k === kind) { if (c === i % 2) nd = M.nodes[j]; c++; } if (!nd) continue; var sp = s.I[5] ? 0.34 : 0.15, u = still ? 0.12 : (t * sp + i * 0.37) % 2, go = u < 1, e = go ? u : 2 - u, x2 = nd.x + (M.base[0] - nd.x) * (0.1 + e * 0.78), z2 = nd.z + 0.8 + (M.base[1] - nd.z - 0.8) * (0.1 + e * 0.78) + ((i % 3) - 1) * 0.4; if (M.river && Math.abs(z2) < 1.4) x2 *= 0.1; put(W.elf, n++, x2, yAt(x2, z2) + (still ? 0 : Math.abs(Math.sin(t * 9 + i)) * 0.12), z2, 1, 1, 1, still ? -1.2 : 0, Math.atan2(M.base[0] - nd.x, M.base[1] - nd.z) + (go ? 0 : PI), 0); } done(W.elf, n);
      if (s.up[15]) { var ht = W.henT, hx = Math.sin(W.door), hz = Math.cos(W.door); if (ht) { ht.t -= dt; if (ht.t <= 0) ht = W.henT = null; } for (i = 0; i < 2; i++) { var px = M.base[0] + hx * 2 + (i ? 0.8 : -0.8) * hz, pz = M.base[1] + hz * 2 - (i ? 0.8 : -0.8) * hx, pk = 0; if (ht && i === 0) { pk = Math.sin(ht.t / 0.3 * PI); px += (ht.x - px) * pk * 0.8; pz += (ht.z - pz) * pk * 0.8; } put(W.hen, i, px, yAt(px, pz) + pk * 0.7 + Math.abs(Math.sin(t * 5 + i * 2)) * 0.05, pz, 1, 1, 1, 0, W.door + Math.sin(t + i) * 0.5, 0); } done(W.hen, 2); }
      // colis géant
      W.crate.visible = !!s.C; if (s.C) { var cp = cratePos(); if (W.crateHp !== s.C[0]) { W.crateHp = s.C[0]; W.crateK = 1; } W.crateK = Math.max(0, W.crateK - dt * 5); W.crate.position.set(cp.x, yAt(cp.x, cp.z), cp.z); W.crate.scale.set(1 + W.crateK * 0.12, 1 - W.crateK * 0.14, 1 + W.crateK * 0.12); W.crate.rotation.z = Math.sin(t * 34) * 0.06 * W.crateK; }
      // zones
      var Z = s.Z || [], tn = 0; for (i = 0; i < 4; i++) { var zq = Z[i], me = W.zone[i]; if (!zq || zq[0] === 2) { me.visible = false; } if (!zq) continue; var zx = zq[1] / 10, zz = zq[2] / 10, zy = yAt(zx, zz), zr = zq[3] / 10; if (zq[0] === 2) { var tr = W.torn[tn++]; if (tr) { tr.visible = true; tr.position.set(zx + Math.sin(t * 7) * 0.2, zy, zz + Math.cos(t * 7) * 0.2); tr.rotation.y = t * 14; tr.scale.set(1.15, 1.1, 1.15); if (Math.random() < dt * 20) v.dust(zx, zy, zz, { count: 2, speed: 5 }); } continue; } me.visible = true; me.material.color.set(zq[0] === 0 ? '#FF6B2E' : '#7FF0A8'); me.material.opacity = 0.3 + Math.sin(t * 12) * 0.08; me.position.set(zx, zy + 0.12, zz); me.scale.set(zr, zr, 1); if (zq[0] === 0 && Math.random() < dt * 24) { var za = Math.random() * 6.28, zd = Math.sqrt(Math.random()) * zr; v.burst(zx + Math.cos(za) * zd, zy + 0.2, zz + Math.sin(za) * zd, { color: ['#FF7A3D', '#FFD23F'], count: 2, speed: 2.4, gravity: -3, life: 0.5 }); } }
      for (i = tn; i < 2; i++) W.torn[i].visible = false;
    }
    function projectiles(dt, t) {
      var L = W.proj, i, n = W.pn || (W.pn = new Int32Array(11)), j, w = 0; for (i = 0; i < 11; i++) n[i] = 0;
      for (i = 0; i < L.length; i++) {
        var p = L[i]; p.t += dt; if (p.rec && W.recs[p.rec.id]) { p.tx = p.rec.x; p.tz = p.rec.z; p.ty = p.rec.y + 0.5; }
        var f = p.t / p.d; if (f >= 1) { if (p.end === 'boulet') { ringFx(p.tx, p.ty, p.tz, 1.9, '#3E3A5C', 1, 0.45); v.burst(p.tx, p.ty + 0.3, p.tz, { color: ['#3E3A5C', '#FFB02E', '#FFFFFF'], count: 24, speed: 6 }); v.shake(0.3); } else if (p.k === 1) { v.burst(p.tx, p.ty, p.tz, { color: ['#FFF3F7', '#F2C078', '#EE3D5A'], count: 10, speed: 4 }); ringFx(p.tx, p.ty - 0.4, p.tz, 1.4, '#FFF3F7', 0.8, 0.3); } continue; }
        var x = p.x + (p.tx - p.x) * f, z = p.z + (p.tz - p.z) * f, y = p.y + (p.ty - p.y) * f + Math.sin(f * PI) * p.arc, im = W.pj[p.k]; L[w++] = p;
        if (!im || n[p.k] >= 40) continue; j = n[p.k]++;
        var a = Math.atan2(p.tx - p.x, p.tz - p.z), pt = p.arc > 1 ? (f - 0.5) * 1.6 : 0; if (p.k === 8 || p.k === 9 || p.k === 10 || p.k === 1) put(im, j, x, y, z, 1, 1, 1, t * 9, a, 0); else put(im, j, x, y, z, 1, 1, 1, pt, a, 0);
      }
      L.length = w; for (i = 0; i < 11; i++) if (W.pj[i]) done(W.pj[i], n[i]);
      // anneaux
      for (i = 0; i < W.rings.length; i++) { var r = W.rings[i]; r.t += dt; var q = r.t / r.d; r.m.visible = q < 1; if (q < 1) { var s = r.r * (0.25 + 0.75 * Math.sqrt(q)); r.m.scale.set(s, s, 1); r.m.material.opacity = (1 - q) * r.o; } }
      // éclairs en zigzag
      var B = W.bolts, k = 0, A = W.lpos; w = 0;
      for (i = 0; i < B.length; i++) { var b = B[i]; b[6] -= dt; if (b[6] <= 0) continue; B[w++] = b; var px = b[0], py = b[1], pz = b[2]; for (j = 1; j <= 6 && k < 150 * 6; j++) { var g = j / 6, jx = j < 6 ? (Math.random() - 0.5) * 0.45 : 0, jy = j < 6 ? (Math.random() - 0.5) * 0.45 : 0, nx = b[0] + (b[3] - b[0]) * g + jx, ny = b[1] + (b[4] - b[1]) * g + jy, nz = b[2] + (b[5] - b[2]) * g + jx; A[k++] = px; A[k++] = py; A[k++] = pz; A[k++] = nx; A[k++] = ny; A[k++] = nz; px = nx; py = ny; pz = nz; } }
      B.length = w; W.line.visible = k > 0; if (k) { W.line.geometry.attributes.position.needsUpdate = true; W.line.geometry.setDrawRange(0, k / 3); }
    }
    function selection(dt, t) {
      var P = sel >= 0 ? locP(sel) : null, on = !!P; W.selR.visible = W.selR2.visible = on;
      if (on) { var y = yAt(P.x, P.z) + 0.16, s = (sel === 99 ? 2.1 : sel >= 60 ? 1.5 : sel >= 40 ? 0.95 : 1.12) + Math.sin(t * 6) * 0.05; W.selR.position.set(P.x, y, P.z); W.selR.scale.set(s, s, 1); W.selR2.position.set(P.x, y, P.z); W.selR2.scale.set(s, s, 1); }
      var R = 0, c = '#FFFFFF', w = sel >= 0 && sel < 40 ? W.tw[sel] : null;
      if (w) R = C.TOWERS[w.d[1]].r * C.LVR[w.d[2]] * (1 + 0.1 * (S.up[2] || 0)) * (S.evt === 3 ? 0.84 : 1); else if (on && sel < 40 && preview >= 0) { R = C.TOWERS[preview].r; c = '#FFE08A'; }
      W.ranR.visible = W.ranD.visible = R > 0; if (R) { W.ranR.position.set(P.x, y + 0.02, P.z); W.ranD.position.copy(W.ranR.position); W.ranR.scale.set(R, R, 1); W.ranD.scale.set(R, R, 1); W.ranR.material.color.set(c); W.ranD.material.color.set(c); } void dt;
    }
    var preview = -1;
    function terrainAnim(dt, t) {
      W.key.rotation.z = t * (S.ph === 'wave' ? 1.6 : 0.5); W.flag.rotation.y = Math.sin(t * 2.2) * 0.35 + 0.3; W.hurt = Math.max(0, W.hurt - dt * 3);
      var lost = S.F && !S.F[0], f = S.hp / S.mh; W.tilt += ((lost ? 0.5 : f < 0.35 ? 0.05 : 0) - W.tilt) * Math.min(1, dt * 2); W.keep.rotation.z = W.tilt + Math.sin(t * 40) * W.hurt * 0.04; W.keep.rotation.x = -W.tilt * 0.4; W.keep.scale.set(1 + W.hurt * 0.05, 1 - W.hurt * 0.08 - (lost ? W.tilt * 0.5 : 0), 1 + W.hurt * 0.05);
      if ((f < 0.4 || lost) && Math.random() < dt * (lost ? 14 : 3)) v.dust(M.base[0] + (Math.random() - 0.5) * 2, W.keep.position.y + 2, M.base[1], { count: 1, color: '#5C5670', size: 0.6 });
      var act = S.X && S.X[1], pas = S.X && S.X[2];
      if (W.br) { W.lift += ((act ? 1 : 0) - W.lift) * Math.min(1, dt * 5); W.br[0].rotation.x = -W.lift * 1.15; W.br[1].rotation.x = W.lift * 1.15; W.water.position.y = -0.34 + Math.sin(t * 1.5) * 0.03; }
      if (W.gates) { W.lift += ((act ? 1 : 0) - W.lift) * Math.min(1, dt * 7); W.gates[0].rotation.z = W.gates[1].rotation.z = (1 - W.lift) * 1.35; }
      if (M.tide) { W.tide += ((pas ? 1 : 0) - W.tide) * Math.min(1, dt * 1.2); W.wave = Math.max(0, (W.wave || 0) - dt * 0.7); W.water.position.y = -0.62 + W.tide * 0.72 + Math.sin(t * 1.4) * 0.04 + Math.sin(W.wave * PI) * 0.7; W.water.material.opacity = 0.5 + W.tide * 0.12; }
      if (W.head) { var g = W.mechT = Math.max(0, (W.mechT || 0) - dt * 0.6); W.head.position.y = -0.1 + Math.sin(t * 1.1) * 0.22; W.head.rotation.y = PI + Math.sin(t * 0.5) * 0.18 + Math.sin(t * 30) * g * 0.2; W.head.rotation.z = Math.sin(t * 26) * g * 0.15; var sp = pas ? 4 : 1.3; W.sw = (W.sw || 0) + dt * sp; W.flip.forEach(function (n, i) { n.rotation.x = Math.sin(W.sw + (i % 2) * 0.5 + (i > 1 ? 1.5 : 0)) * 0.28; }); W.tail.rotation.y = Math.sin(t * 2.4) * 0.35; }
      if (W.flashG > 0) { W.flashG = Math.max(0, W.flashG - dt); v.renderer.toneMappingExposure = 1; }
    }
    function players(dt, t, ns) {
      var i, n = S.i.length, per = {};
      for (i = 0; i < n; i++) {
        var p = S.P[i], a = W.av[S.i[i]]; if (!p) { if (a) { v.scene.remove(a.m); if (a.tag) v.scene.remove(a.tag); delete W.av[S.i[i]]; } continue; }
        a = avatar(i); var l = p[1], P = locP(l) || locP(99), k = per[l] = (per[l] || 0) + 1, an = l === 99 || l < 0 ? W.door + (k % 2 ? 1 : -1) * (0.55 + Math.floor(k / 2) * 0.55) : -0.7 + (k - 1) * 0.9, r = l === 99 || l < 0 ? 2.05 : l >= 60 ? 1.5 : 1.15;
        var tx = P.x + Math.sin(an) * r, tz = P.z + Math.cos(an) * r, dx = tx - a.x, dz = tz - a.z, d = hyp(dx, dz), sp = Math.min(d, dt * (6 + d * 2.5));
        if (d > 0.02) { a.x += dx / d * sp; a.z += dz / d * sp; } var mv = d > 0.3; if (mv) a.a += P3.wrapA(Math.atan2(dx, dz) - a.a) * Math.min(1, dt * 12); else a.a += P3.wrapA(Math.atan2(P.x - a.x, P.z - a.z) * (l === 99 ? 0 : 1) - a.a) * Math.min(1, dt * 6);
        a.act = Math.max(0, a.act - dt * 4.5); a.hop += dt * (mv ? 11 : 3); var win = S.F && S.F[0], gy = Math.max(yAt(a.x, a.z), M.river && Math.abs(a.z) < 1.4 ? 0 : -9), hop = mv ? Math.abs(Math.sin(a.hop)) * 0.45 : win ? Math.abs(Math.sin(t * 7 + i)) * 0.5 : Math.sin(a.act * PI) * 0.28; a.y = gy + hop;
        var off = p[2]; a.m.position.set(a.x, a.y, a.z); a.m.rotation.set(Math.sin(a.act * PI) * 0.35 - 0.4, a.a, off ? 1.2 : mv ? Math.sin(a.hop) * 0.12 : 0); var s = 1.12 * (1 + Math.sin(a.hop) * 0.02); a.m.scale.set(s, s * (1 - Math.sin(a.act * PI) * 0.08), s);
        if (ns < 98) put(W.shade, ns++, a.x, gy + 0.08, a.z, 0.8, 1, 0.8);
        if (a.tag) { a.tag.position.set(a.x, a.y + 1.75 + (a.mine ? Math.sin(t * 5) * 0.08 : 0), a.z); if (a.mine) a.tag.scale.set(0.34, 0.32, 0.34); else { var ts = v.portrait ? 3.4 : 2.7; a.tag.scale.set(ts, ts * 0.25, 1); } }
      }
      done(W.shade, ns);
    }

    /* ------------------------------ caméra, doigt ------------------------------ */
    function zoomSet() {
      var P = zoomed ? (sel >= 0 ? locP(sel) : { x: 0, z: 0 }) : null, tilt = 63;
      if (P) v.arenaCam(P.x * 0.75, P.z * 0.75, 5.6, { tilt: tilt, top: 0.1, bottom: 0.05, lerp: 5 });
      else if (M.id === 'tortue') v.arenaCam(0, 0.9, 10.3, { tilt: 60, top: 0.09, bottom: 0, lerp: 5 });
      else v.arenaCam(0, 0.1, 10.1, { tilt: tilt, top: 0.1, bottom: 0.01, lerp: 5 });
    }
    var tv = null;
    function proj(x, y, z) { tv = tv || new v.THREE.Vector3(); tv.set(x, y, z).project(v.camera); return { x: (tv.x + 1) / 2 * v.w, y: (1 - tv.y) / 2 * v.h }; }
    function screen(l, hgt) { if (!v || !W) return null; var P = locP(l); if (!P) return null; return proj(P.x, yAt(P.x, P.z) + (hgt || 0), P.z); }
    function tap(px, py) {
      if (!v || !W || !S.E) return null;
      var T = v.THREE, ray = W.ray || (W.ray = new T.Raycaster()), nd = W.nd || (W.nd = new T.Vector2()), out = {}, i, q, d, y = 0;
      nd.set(px / v.w * 2 - 1, 1 - py / v.h * 2); ray.setFromCamera(nd, v.camera); var O = ray.ray.origin, D = ray.ray.direction, x = 0, z = 0;
      for (i = 0; i < 4; i++) { var k = (y - O.y) / D.y; x = O.x + D.x * k; z = O.z + D.z * k; y = yAt(x, z); }
      out.x = Math.round(x * 10) / 10; out.z = Math.round(z * 10) / 10;
      function best(n, lim, f) { var b = null, bd = lim; for (var j = 0; j < n; j++) { var r = f(j); if (!r) continue; d = hyp(r.p.x - px, r.p.y - py); if (d < bd) { bd = d; b = { id: r.id, d: d, x: r.x, z: r.z }; } } return b; }
      out.mob = best(W.list.length, 46, function (j) { var r = W.list[j]; if (r.f & 128) return null; return { id: r.id, p: proj(r.x, r.y + 0.5 * C.MOBS[r.k].sz, r.z), x: Math.round(r.x * 10) / 10, z: Math.round(r.z * 10) / 10 }; });
      out.loot = best(S.L.length, 34, function (j) { var l = S.L[j], lx = l[1] / 10, lz = l[2] / 10; return { id: l[0], p: proj(lx, yAt(lx, lz) + 0.5, lz), x: lx, z: lz }; });
      out.slot = best(M.slots.length, 44, function (j) { var s = M.slots[j]; return { id: j, p: proj(s.x, yAt(s.x, s.z) + (W.tw[j] ? 0.7 : 0.1), s.z) }; });
      out.spot = best(M.spots.length, 34, function (j) { var s = M.spots[j]; return { id: 40 + j, p: proj(s.x, yAt(s.x, s.z) + 0.2, s.z) }; });
      out.node = best(M.nodes.length, 46, function (j) { var s = M.nodes[j]; return { id: 60 + j, p: proj(s.x, yAt(s.x, s.z) + 0.6, s.z) }; });
      q = proj(M.base[0], W.keep.position.y + 1.4, M.base[1]); d = hyp(q.x - px, q.y - py); out.base = d < 46 ? { id: 99, d: d } : null;
      return out;
    }
    return {
      sync: sync, event: event, tap: tap, screen: screen,
      ready: function () { return !!W; }, view: function () { return v; },
      select: function (l) { sel = l; if (zoomed && v && W) zoomSet(); }, tab: function (r) { tabNow = r; }, preview: function (k) { preview = k; }, arm: function (r) { armR = r; void aimP; void armR; },
      zoom: function (z) { zoomed = z; if (v && W) zoomSet(); },
      aimFx: function (x, z, r, c) { if (v && W) ringFx(x, yAt(x, z), z, r, c, 0.9, 0.4); },
      dispose: function () { dead = true; if (v) says.forEach(unsay); says.length = 0; h.dispose(); for (var k in tgeo) { var g = tgeo[k]; [].concat(g.b ? [g.b, g.t] : g).forEach(function (x) { x.dispose(); }); } if (lowTor) lowTor.dispose(); W = null; v = null; }
    };
  }
  global.BastionView = { create: create, MOBCOL: MOBCOL };
})(typeof window !== 'undefined' ? window : globalThis);
