/* Turbo Galets — construction du monde 3D (three.js r128) : piste, terrain, décor thématique, karts.
 * Rien n'est exécuté au chargement (fichier aussi chargé par les tests Node) : tout passe par KartView.build(THREE, …).
 * Géométries fusionnées (couleurs par sommet) pour limiter les appels de dessin sur téléphone.
 */
(function (global) {
  'use strict';
  var KV = global.KartView = {};
  var K = function () { return global.KartLib; };

  function rng(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
  function hash2(x, z) { var h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, z) {
    var xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    var a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function mix(c1, c2, t) { var a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16); var r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t), g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t), bl = Math.round((a & 255) * (1 - t) + (b & 255) * t); return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1); }
  KV.mix = mix;

  /* Fusion de géométries (non indexées) avec couleur par sommet */
  function Merger(THREE) {
    var pos = [], col = [], baseCache = {};
    var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), C = new THREE.Color();
    function base(geo) { var id = geo.uuid; if (!baseCache[id]) baseCache[id] = (geo.index ? geo.toNonIndexed() : geo).attributes.position.array; return baseCache[id]; }
    function pushArr(arr, mat, color) {
      C.set(color); var el = mat.elements;
      for (var i = 0; i < arr.length; i += 3) {
        var x = arr[i], y = arr[i + 1], z = arr[i + 2];
        pos.push(el[0] * x + el[4] * y + el[8] * z + el[12], el[1] * x + el[5] * y + el[9] * z + el[13], el[2] * x + el[6] * y + el[10] * z + el[14]);
        col.push(C.r, C.g, C.b);
      }
    }
    return {
      add: function (geo, color, x, y, z, sx, sy, sz, ry, rx, rz) {
        e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); q.setFromEuler(e); v.set(x || 0, y || 0, z || 0);
        sc.set(sx || 1, sy === undefined ? (sx || 1) : sy, sz === undefined ? (sx || 1) : sz); m4.compose(v, q, sc);
        pushArr(base(geo), m4, color);
      },
      addMatrix: function (geo, matrix, color) { pushArr(base(geo), matrix, color); },
      tri: function (a, b, c, color) { C.set(color); pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (var i = 0; i < 3; i++) col.push(C.r, C.g, C.b); },
      quad: function (a, b, c, d, color) { this.tri(a, b, c, color); this.tri(a, c, d, color); },
      count: function () { return pos.length / 3; },
      build: function () {
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
      }
    };
  }
  KV.Merger = Merger;

  function canvasTex(THREE, w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); t.anisotropy = 2; return t;
  }

  var FALLBACK = { id: 'printemps', palette: { sky: '#8FD3FF', sky2: '#FFE3F1', ground: '#8EDB6A', ground2: '#5BB84A', accent: '#FF7EB6', accent2: '#FFD23F', ink: '#2E3A1F', text: '#1E1A3A', fog: '#DDF2FF', light: '#FFFFFF', hazard: '#5AB4E8' } };

  /* ------------------------------------------------------------------ */
  KV.build = function (THREE, T, theme) {
    theme = theme && theme.palette ? theme : FALLBACK;
    var P = theme.palette, tid = theme.id, C = K().C;
    var scene = new THREE.Scene();
    var geos = [], mats = [], texs = [];
    function G(g) { geos.push(g); return g; }
    function M(m) { mats.push(m); return m; }
    var world = { scene: scene, dispose: dispose, animated: [] };

    var fogCol = tid === 'espace' ? '#120F38' : P.fog;
    scene.fog = new THREE.Fog(new THREE.Color(fogCol), tid === 'espace' ? 220 : 140, tid === 'espace' ? 900 : 560);
    scene.background = new THREE.Color(P.sky);

    // lumières
    scene.add(new THREE.HemisphereLight(new THREE.Color(mix(P.sky2, '#ffffff', 0.4)), new THREE.Color(mix(P.ground2, '#000000', 0.3)), tid === 'halloween' ? 0.75 : 0.85));
    var sun = new THREE.DirectionalLight(new THREE.Color(P.light), tid === 'halloween' ? 0.55 : 0.75);
    sun.position.set(80, 160, 60); scene.add(sun);

    // ciel (dôme dégradé)
    var skyG = G(new THREE.SphereGeometry(1100, 24, 14));
    var sc = [], sp = skyG.attributes.position, c1 = new THREE.Color(P.sky), c2 = new THREE.Color(tid === 'espace' ? '#2B1B6B' : P.sky2), tmp = new THREE.Color();
    for (var i = 0; i < sp.count; i++) { var yy = sp.getY(i) / 1100; var t = Math.max(0, Math.min(1, (yy + 0.05) / 0.55)); tmp.copy(c2).lerp(c1, Math.pow(t, 0.8)); sc.push(tmp.r, tmp.g, tmp.b); }
    skyG.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    var sky = new THREE.Mesh(skyG, M(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
    sky.renderOrder = -10; scene.add(sky); world.sky = sky;

    /* --------- hachage spatial des points de piste --------- */
    var CELL = 24, grid = {};
    T.p.forEach(function (p, idx) { var key = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL); (grid[key] = grid[key] || []).push(idx); });
    function nearest(x, z, rad) {
      var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), R = Math.ceil(rad / CELL), bd = 1e18, by = 0, miny = 1e9;
      for (var a = -R; a <= R; a++) for (var b = -R; b <= R; b++) {
        var L = grid[(cx + a) + ',' + (cz + b)]; if (!L) continue;
        for (var j = 0; j < L.length; j++) { var p = T.p[L[j]], d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; by = p.y; } if (d < 30 * 30 && p.y < miny) miny = p.y; }
      }
      if (bd > 1e17) { // loin de la piste : recherche grossière
        for (var k2 = 0; k2 < T.N; k2 += 4) { var p2 = T.p[k2], d2 = (p2.x - x) * (p2.x - x) + (p2.z - z) * (p2.z - z); if (d2 < bd) { bd = d2; by = p2.y; } }
        return { d: Math.sqrt(bd), y: by };
      }
      return { d: Math.sqrt(bd), y: miny < 1e9 ? Math.min(miny, by) : by };
    }
    var hillAmp = tid === 'espace' ? 6 : tid === 'plage' ? 0 : tid === 'noel' ? 16 : 12;
    var baseY = T.id === 'col' ? -2 : 0;
    function ty0(y, d) { return y + (baseY - y) * Math.min(1, (d - 60) / 120); }
    function terrainH(x, z) {
      var n = nearest(x, z, 72), d = n.d, ty = d > 60 ? ty0(n.y, d) : n.y;
      var h = ty - 0.4;
      if (d > 22) {
        var k = Math.min(1, (d - 22) / 60);
        if (tid === 'plage') h -= Math.min(5, (d - 22) * 0.06) + vnoise(x * 0.03, z * 0.03) * 0.6;
        else {
          var target = baseY + (T.id === 'col' ? 10 : 0) + hillAmp * (vnoise(x * 0.018, z * 0.018) * 1.3 + vnoise(x * 0.05, z * 0.05) * 0.35);
          if (tid === 'espace') target -= Math.max(0, 1 - Math.hypot(((x % 90) + 90) % 90 - 45, ((z % 90) + 90) % 90 - 45) / 18) * 3;
          h = h + (target - h) * k * k;
          h += k * k * Math.max(0, d - 110) * 0.07;
        }
      }
      return { h: h, d: d };
    }
    world.terrainH = function (x, z) { return terrainH(x, z).h; };

    /* --------- terrain --------- */
    var B = T.bounds, PADW = 240, x0 = B.x0 - PADW, x1 = B.x1 + PADW, z0 = B.z0 - PADW, z1 = B.z1 + PADW;
    var CS = 7, nx = Math.ceil((x1 - x0) / CS), nz = Math.ceil((z1 - z0) / CS);
    var hv = [], dv = [];
    for (var iz = 0; iz <= nz; iz++) for (var ix = 0; ix <= nx; ix++) {
      var X = x0 + ix * CS + (ix > 0 && ix < nx ? (hash2(ix, iz) - 0.5) * 2.2 : 0), Z = z0 + iz * CS + (iz > 0 && iz < nz ? (hash2(iz, ix) - 0.5) * 2.2 : 0);
      var th = terrainH(X, Z); hv.push([X, th.h, Z]); dv.push(th.d);
    }
    var tm = Merger(THREE);
    var gA = P.ground, gB = P.ground2, near = mix(P.ground, P.ground2, 0.35);
    if (tid === 'espace') { gA = '#8A8FB8'; gB = '#5A5F88'; }
    for (iz = 0; iz < nz; iz++) for (ix = 0; ix < nx; ix++) {
      var i0 = iz * (nx + 1) + ix, i1 = i0 + 1, i2 = i0 + nx + 1, i3 = i2 + 1;
      [[i0, i2, i1], [i1, i2, i3]].forEach(function (tr) {
        var a = hv[tr[0]], b = hv[tr[1]], c = hv[tr[2]];
        var cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
        var dd = (dv[tr[0]] + dv[tr[1]] + dv[tr[2]]) / 3;
        var slope = Math.max(Math.abs(a[1] - b[1]), Math.abs(a[1] - c[1]), Math.abs(b[1] - c[1])) / CS;
        var nn = vnoise(cx * 0.04, cz * 0.04);
        var col = mix(gA, gB, Math.min(1, nn * 0.8 + slope * 0.9));
        if (dd < 24) col = mix(col, near, 0.5);
        if (tid === 'plage' && cy < -1.2) col = mix(P.ground, '#D9B46A', 0.6);
        if (tid === 'noel' && slope > 0.6) col = mix(col, '#9FB4E0', 0.5);
        if (tid === 'foret' && hash2(cx, cz) > 0.82) col = mix(col, '#7A9A3A', 0.5);
        tm.tri(a, b, c, col);
      });
    }
    var landMat = M(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    scene.add(new THREE.Mesh(G(tm.build()), landMat));

    if (tid === 'plage') {
      var sea = new THREE.Mesh(G(new THREE.PlaneGeometry(3000, 3000)), M(new THREE.MeshLambertMaterial({ color: new THREE.Color(P.hazard), transparent: true, opacity: 0.88 })));
      sea.rotation.x = -Math.PI / 2; sea.position.y = -1.6; scene.add(sea); world.sea = sea;
    }

    /* --------- piste --------- */
    var road = Merger(THREE), glow = Merger(THREE);
    var N = T.N, HW = C.HW, CURB = C.CURB, WALL = C.WALL;
    var asphalt = tid === 'espace' ? '#4A4870' : tid === 'noel' ? '#566078' : tid === 'halloween' ? '#3E3450' : tid === 'plage' ? '#6E6A6A' : '#5B5E6A';
    var asphalt2 = mix(asphalt, '#ffffff', 0.05);
    var curbA = P.accent, curbB = '#FFFFFF', wallA = tid === 'noel' ? '#E63946' : P.accent, wallB = tid === 'halloween' ? '#2A1F3A' : '#F7F3EA';
    var shoulder = tid === 'espace' ? '#6E7099' : mix(P.ground2, '#3a3a3a', 0.15);
    function pt(i, lat, dy) { var p = T.p[(i + N) % N]; return [p.x + p.nx * lat, p.y + (dy || 0), p.z + p.nz * lat]; }
    for (i = 0; i < N; i++) {
      var j = i + 1, p = T.p[i], pn = T.p[j % N];
      var curvy = Math.abs(p.curv) > 0.011 || Math.abs(pn.curv) > 0.011;
      var rc = p.ramp && pn.ramp ? ((i % 2) ? P.accent2 : '#2A2440') : (Math.floor(i / 3) % 2 ? asphalt : asphalt2);
      road.quad(pt(i, -HW, 0.05), pt(i, HW, 0.05), pt(j, HW, 0.05), pt(j, -HW, 0.05), rc);
      // lignes de bord + pointillés
      if (!(p.ramp && pn.ramp)) {
        road.quad(pt(i, -HW + 0.35, 0.07), pt(i, -HW + 0.75, 0.07), pt(j, -HW + 0.75, 0.07), pt(j, -HW + 0.35, 0.07), '#F2EFE6');
        road.quad(pt(i, HW - 0.75, 0.07), pt(i, HW - 0.35, 0.07), pt(j, HW - 0.35, 0.07), pt(j, HW - 0.75, 0.07), '#F2EFE6');
        if (i % 4 < 2) road.quad(pt(i, -0.25, 0.07), pt(i, 0.25, 0.07), pt(j, 0.25, 0.07), pt(j, -0.25, 0.07), '#F2EFE6');
      }
      // bordures
      [-1, 1].forEach(function (sg) {
        var a1 = sg < 0 ? -HW - CURB : HW, a2 = sg < 0 ? -HW : HW + CURB;
        var cc = curvy ? (i % 2 ? curbA : curbB) : shoulder;
        road.quad(pt(i, a1, curvy ? 0.12 : 0.04), pt(i, a2, curvy ? 0.12 : 0.04), pt(j, a2, curvy ? 0.12 : 0.04), pt(j, a1, curvy ? 0.12 : 0.04), cc);
        var b1 = sg < 0 ? -WALL - 0.6 : HW + CURB, b2 = sg < 0 ? -HW - CURB : WALL + 0.6;
        road.quad(pt(i, b1, 0.02), pt(i, b2, 0.02), pt(j, b2, 0.02), pt(j, b1, 0.02), (Math.floor(i / 2) % 2) ? mix(P.ground, shoulder, 0.55) : mix(P.ground, shoulder, 0.45));
        // flanc (talus / tablier de pont)
        var e = sg * (WALL + 0.6);
        road.quad(pt(i, e, 0.02), pt(j, e, 0.02), pt(j, e, -1.6), pt(i, e, -1.6), mix(P.ground2, '#2a2a2a', 0.35));
        // muret : blocs alternés
        var w1 = sg * WALL, w2 = sg * (WALL + 0.7), hgt = 1.15;
        var wc = (Math.floor(i / 3) % 2) ? wallA : wallB;
        road.quad(pt(i, w1, 0), pt(j, w1, 0), pt(j, w1, hgt), pt(i, w1, hgt), wc);
        road.quad(pt(i, w2, 0), pt(j, w2, 0), pt(j, w2, hgt), pt(i, w2, hgt), mix(wc, '#000000', 0.2));
        road.quad(pt(i, w1, hgt), pt(j, w1, hgt), pt(j, w2, hgt), pt(i, w2, hgt), mix(wc, '#ffffff', 0.25));
      });
      // dessous du tablier
      road.quad(pt(i, WALL + 0.6, -1.6), pt(i, -WALL - 0.6, -1.6), pt(j, -WALL - 0.6, -1.6), pt(j, WALL + 0.6, -1.6), mix(P.ground2, '#202020', 0.5));
      // plaques turbo (lumineuses)
      if (p.pad) {
        var pl = p.pad - 11;
        glow.tri(pt(i, pl - 2.4, 0.1), pt(i, pl, 0.1).map(function (v, k) { return k === 1 ? v : v; }), pt(j, pl, 0.1), '#3DF5FF');
        var tip = pt(j, pl, 0.1), bl = pt(i, pl - 2.6, 0.1), br2 = pt(i, pl + 2.6, 0.1);
        glow.tri(bl, br2, tip, (i % 2) ? '#3DF5FF' : '#FFFFFF');
      }
    }
    // piliers sous les parties surélevées (pont du huit)
    var pillarG = G(new THREE.BoxGeometry(1, 1, 1));
    for (i = 0; i < N; i += 5) {
      var pp = T.p[i]; if (pp.y < 3) continue;
      [-WALL + 1, WALL - 1].forEach(function (lat) {
        var px = pp.x + pp.nx * lat, pz = pp.z + pp.nz * lat, ok = true;
        for (var q = 0; q < N; q++) { var o = T.p[q]; if (o.y < pp.y - 3 && Math.hypot(o.x - px, o.z - pz) < WALL + 3) { ok = false; break; } }
        if (!ok) return;
        var g0 = terrainH(px, pz).h, hh = pp.y - 1.6 - g0;
        if (hh > 0.5) road.add(pillarG, mix(P.ground2, '#888888', 0.5), px, g0 + hh / 2, pz, 1.6, hh, 1.6);
      });
    }
    var roadMat = M(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    var roadMesh = new THREE.Mesh(G(road.build()), roadMat); scene.add(roadMesh);
    if (glow.count()) { var gm = new THREE.Mesh(G(glow.build()), M(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }))); scene.add(gm); world.padMesh = gm; }

    // ligne de départ (damier) + portique
    var chk = canvasTex(THREE, 128, 32, function (g, w, h) { for (var a = 0; a < 16; a++) for (var b = 0; b < 4; b++) { g.fillStyle = (a + b) % 2 ? '#1E1A3A' : '#FFFFFF'; g.fillRect(a * 8, b * 8, 8, 8); } });
    chk.magFilter = THREE.NearestFilter; texs.push(chk);
    var p0 = T.p[0];
    var line = new THREE.Mesh(G(new THREE.PlaneGeometry(HW * 2, 3)), M(new THREE.MeshLambertMaterial({ map: chk })));
    line.rotation.x = -Math.PI / 2; line.rotation.z = Math.atan2(p0.tx, p0.tz) + Math.PI; line.position.set(p0.x, p0.y + 0.09, p0.z);
    line.rotation.order = 'YXZ'; line.rotation.set(-Math.PI / 2, Math.atan2(p0.tx, p0.tz), 0); scene.add(line);
    var gantry = Merger(THREE), bx = G(new THREE.BoxGeometry(1, 1, 1)), hd = Math.atan2(p0.tx, p0.tz);
    [-1, 1].forEach(function (sg) { var q = pt(0, sg * (WALL + 0.9), 0); gantry.add(bx, '#1E1A3A', q[0], q[1] + 4, q[2], 1.1, 8, 1.1, hd); gantry.add(bx, P.accent2, q[0], q[1] + 8.3, q[2], 1.6, 0.6, 1.6, hd); });
    gantry.add(bx, P.accent, p0.x, p0.y + 7.6, p0.z, (WALL + 1.4) * 2, 1.9, 0.8, hd);
    scene.add(new THREE.Mesh(G(gantry.build()), M(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))));
    var ban = canvasTex(THREE, 512, 64, function (g, w, h) {
      g.fillStyle = P.accent; g.fillRect(0, 0, w, h);
      g.font = '900 44px "Bagel Fat One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = '#1E1A3A'; g.strokeText('TURBO GALETS', w / 2, h / 2 + 2); g.fillStyle = '#FFF4E0'; g.fillText('TURBO GALETS', w / 2, h / 2 + 2);
    }); texs.push(ban);
    [-1, 1].forEach(function (sg) {
      var bm = new THREE.Mesh(G(new THREE.PlaneGeometry((WALL + 1) * 1.6, 1.7)), M(new THREE.MeshBasicMaterial({ map: ban })));
      bm.position.set(p0.x - p0.tx * 0.45 * sg, p0.y + 7.6, p0.z - p0.tz * 0.45 * sg);
      bm.rotation.y = hd + (sg > 0 ? Math.PI : 0); scene.add(bm);
    });

    /* --------- décor --------- */
    var deco = Merger(THREE), dglow = Merger(THREE);
    var cone = G(new THREE.ConeGeometry(1, 1, 7)), cyl = G(new THREE.CylinderGeometry(1, 1, 1, 7)), sph = G(new THREE.SphereGeometry(1, 8, 6)),
      ico = G(new THREE.IcosahedronGeometry(1, 0)), dode = G(new THREE.DodecahedronGeometry(1, 0)), box = bx, tor = G(new THREE.TorusGeometry(1, 0.28, 5, 12)),
      oct = G(new THREE.OctahedronGeometry(1, 0));
    var R = rng(T.N * 131 + (tid || 'x').charCodeAt(0) * 7);
    var trunk = '#6B4A2E';
    var D = {
      sapin: function (x, y, z, s) { deco.add(cyl, trunk, x, y + 0.8 * s, z, 0.35 * s, 1.6 * s); [0, 1, 2].forEach(function (k) { var r = (2.4 - k * 0.6) * s, yy = y + (1.8 + k * 1.5) * s; deco.add(cone, '#1F6B4A', x, yy, z, r, 2.2 * s, r, k); deco.add(cone, '#FFFFFF', x, yy + 0.7 * s, z, r * 0.55, 0.9 * s, r * 0.55, k); }); if (R() < 0.3) dglow.add(oct, '#FFD23F', x, y + 6.4 * s, z, 0.45 * s); },
      pin: function (x, y, z, s) { deco.add(cyl, trunk, x, y + 1 * s, z, 0.4 * s, 2 * s); var g = R() < 0.5 ? '#2E6B34' : '#3F7F3A'; [0, 1, 2].forEach(function (k) { var r = (2.6 - k * 0.7) * s; deco.add(cone, g, x, y + (2.4 + k * 1.6) * s, z, r, 2.6 * s, r, k * 0.7); }); },
      arbre: function (x, y, z, s, c) { deco.add(cyl, trunk, x, y + 1.3 * s, z, 0.4 * s, 2.6 * s); deco.add(ico, c, x, y + 3.6 * s, z, 2.3 * s, 2 * s, 2.3 * s, R() * 3); deco.add(ico, mix(c, '#ffffff', 0.15), x + 0.9 * s, y + 4.4 * s, z + 0.4 * s, 1.3 * s, 1.2 * s, 1.3 * s, R() * 3); },
      fleur: function (x, y, z, s) { var cs = [P.accent, P.accent2, '#FFFFFF', '#B57BFF', '#FF6B4A']; deco.add(cyl, '#3C8C3A', x, y + 0.4 * s, z, 0.06 * s, 0.8 * s); deco.add(ico, cs[Math.floor(R() * cs.length)], x, y + 0.9 * s, z, 0.38 * s); deco.add(sph, '#FFD23F', x, y + 0.98 * s, z, 0.14 * s); },
      tulipe: function (x, y, z, s) { deco.add(cyl, '#3C8C3A', x, y + 0.5 * s, z, 0.07 * s, 1 * s); deco.add(cone, R() < 0.5 ? '#FF4F6B' : '#FF9F1C', x, y + 1.25 * s, z, 0.32 * s, -0.6 * s, 0.32 * s); },
      champignon: function (x, y, z, s) { deco.add(cyl, '#FFF4E0', x, y + 0.5 * s, z, 0.3 * s, 1 * s); deco.add(sph, '#E63946', x, y + 1.05 * s, z, 0.9 * s, 0.5 * s, 0.9 * s); deco.add(sph, '#FFFFFF', x + 0.4 * s, y + 1.35 * s, z + 0.2 * s, 0.15 * s); },
      rocher: function (x, y, z, s, c) { deco.add(dode, c || '#8C8A90', x, y + 0.4 * s, z, 1.4 * s, (0.8 + R() * 0.6) * s, 1.2 * s, R() * 6, R(), R()); },
      souche: function (x, y, z, s) { deco.add(cyl, '#7A5435', x, y + 0.4 * s, z, 0.8 * s, 0.8 * s); deco.add(cyl, '#C9A16B', x, y + 0.82 * s, z, 0.7 * s, 0.05 * s); },
      buisson: function (x, y, z, s) { deco.add(ico, '#4E8F3A', x, y + 0.6 * s, z, 1.2 * s, 0.9 * s, 1.2 * s, R()); deco.add(ico, '#5FA048', x + 0.8 * s, y + 0.5 * s, z, 0.8 * s, 0.7 * s, 0.8 * s, R()); },
      bonhomme: function (x, y, z, s, ry) { deco.add(sph, '#FFFFFF', x, y + 0.9 * s, z, 1.1 * s); deco.add(sph, '#FFFFFF', x, y + 2.3 * s, z, 0.75 * s); deco.add(cone, '#FF8A1F', x + Math.sin(ry) * 0.8 * s, y + 2.3 * s, z + Math.cos(ry) * 0.8 * s, 0.15 * s, 0.7 * s, 0.15 * s, ry, Math.PI / 2); deco.add(cyl, '#1E1A3A', x, y + 3.15 * s, z, 0.55 * s, 0.7 * s); deco.add(cyl, '#1E1A3A', x, y + 2.85 * s, z, 0.8 * s, 0.1 * s); deco.add(tor, '#E63946', x, y + 1.8 * s, z, 0.62 * s, 0.62 * s, 0.62 * s, 0, Math.PI / 2); },
      cadeau: function (x, y, z, s, ry) { var c = [P.accent, P.accent2, '#3A86FF', '#FFD23F'][Math.floor(R() * 4)]; deco.add(box, c, x, y + 0.6 * s, z, 1.2 * s, 1.2 * s, 1.2 * s, ry); deco.add(box, '#FFF4E0', x, y + 0.61 * s, z, 1.25 * s, 1.22 * s, 0.25 * s, ry); deco.add(box, '#FFF4E0', x, y + 0.61 * s, z, 0.25 * s, 1.22 * s, 1.25 * s, ry); },
      sucre: function (x, y, z, s) { for (var k = 0; k < 6; k++) deco.add(cyl, k % 2 ? '#E63946' : '#FFFFFF', x, y + (0.4 + k * 0.7) * s, z, 0.28 * s, 0.7 * s); deco.add(tor, '#E63946', x + 0.6 * s, y + 4.3 * s, z, 0.6 * s, 0.6 * s, 0.9 * s, 0, 0, 0); },
      palmier: function (x, y, z, s, ry) { var lx = Math.sin(ry), lz = Math.cos(ry), hx = x, hy = y, hz = z; for (var k = 0; k < 6; k++) { var bend = k * k * 0.06 * s; deco.add(cyl, k % 2 ? '#A97C50' : '#8E6640', x + lx * bend, y + (0.6 + k * 1.1) * s, z + lz * bend, (0.42 - k * 0.03) * s, 1.15 * s, (0.42 - k * 0.03) * s, ry, k * 0.06); hx = x + lx * bend; hy = y + (0.6 + k * 1.1) * s; hz = z + lz * bend; } for (var f = 0; f < 6; f++) { var a = f / 6 * Math.PI * 2; deco.add(box, f % 2 ? '#2FA84F' : '#3DBE5A', hx + Math.sin(a) * 1.4 * s, hy + 0.3 * s, hz + Math.cos(a) * 1.4 * s, 0.9 * s, 0.12 * s, 3 * s, a, 0.35); } deco.add(sph, '#6B4A2E', hx, hy - 0.2 * s, hz + 0.3 * s, 0.3 * s); },
      parasol: function (x, y, z, s) { var c = R() < 0.5 ? P.accent : P.accent2; deco.add(cyl, '#FFFFFF', x, y + 1.4 * s, z, 0.08 * s, 2.8 * s); deco.add(cone, c, x, y + 3 * s, z, 2 * s, 0.8 * s, 2 * s); deco.add(box, '#FFFFFF', x + 1.2 * s, y + 0.15 * s, z, 1 * s, 0.15 * s, 2.2 * s); },
      bouee: function (x, y, z, s) { deco.add(tor, '#FF4F4F', x, y + 0.3 * s, z, 0.8 * s, 0.8 * s, 0.8 * s, 0, Math.PI / 2); },
      citrouille: function (x, y, z, s, ry) { deco.add(sph, '#FF7A1A', x, y + 0.7 * s, z, 1.1 * s, 0.75 * s, 1.1 * s, ry); deco.add(cyl, '#3F6B2A', x, y + 1.5 * s, z, 0.12 * s, 0.4 * s); var ex = Math.sin(ry), ez = Math.cos(ry); [-0.35, 0.35].forEach(function (o) { dglow.add(box, '#FFE066', x + ex * 1.02 * s + ez * o * s, y + 0.85 * s, z + ez * 1.02 * s - ex * o * s, 0.25 * s, 0.22 * s, 0.1 * s, ry); }); dglow.add(box, '#FFE066', x + ex * 1.0 * s, y + 0.5 * s, z + ez * 1.0 * s, 0.6 * s, 0.12 * s, 0.1 * s, ry); },
      tombe: function (x, y, z, s, ry) { deco.add(box, '#8C8AA0', x, y + 0.7 * s, z, 1 * s, 1.4 * s, 0.3 * s, ry); deco.add(cyl, '#8C8AA0', x, y + 1.4 * s, z, 0.5 * s, 0.3 * s, 0.5 * s, ry, Math.PI / 2); },
      arbremort: function (x, y, z, s) { deco.add(cyl, '#3A2A3A', x, y + 2 * s, z, 0.35 * s, 4 * s); for (var k = 0; k < 4; k++) { var a = k * 1.7 + R(); deco.add(cyl, '#3A2A3A', x + Math.sin(a) * 0.9 * s, y + (2.6 + k * 0.5) * s, z + Math.cos(a) * 0.9 * s, 0.12 * s, 2 * s, 0.12 * s, a, 0.9); } },
      lanterne: function (x, y, z, s) { deco.add(cyl, '#2A1F3A', x, y + 1.6 * s, z, 0.1 * s, 3.2 * s); dglow.add(oct, P.accent2, x, y + 3.4 * s, z, 0.35 * s); },
      cratere: function (x, y, z, s) { deco.add(tor, '#6E7099', x, y + 0.05, z, 2.6 * s, 2.6 * s, 1.6 * s, R() * 3, Math.PI / 2); },
      antenne: function (x, y, z, s) { deco.add(cyl, '#C9CED8', x, y + 1.5 * s, z, 0.12 * s, 3 * s); deco.add(cone, '#E8ECF5', x, y + 3.2 * s, z, 1.3 * s, -0.6 * s, 1.3 * s, 0, 0.5); dglow.add(sph, '#FF4FD8', x, y + 3.5 * s, z, 0.18 * s); },
      fusee: function (x, y, z, s) { deco.add(cyl, '#F2F4FA', x, y + 3 * s, z, 0.8 * s, 6 * s); deco.add(cone, P.accent, x, y + 7 * s, z, 0.8 * s, 2 * s); for (var k = 0; k < 3; k++) deco.add(box, P.accent, x + Math.sin(k * 2.1) * 0.9 * s, y + 0.8 * s, z + Math.cos(k * 2.1) * 0.9 * s, 0.15 * s, 1.6 * s, 1 * s, k * 2.1); dglow.add(sph, '#3DF5FF', x, y + 4.5 * s, z + 0.75 * s, 0.25 * s); },
      cristal: function (x, y, z, s) { dglow.add(oct, R() < 0.5 ? '#3DF5FF' : '#FF4FD8', x, y + 1 * s, z, 0.6 * s, 1.5 * s, 0.6 * s, R() * 3); }
    };
    var sets = {
      noel: [['sapin', 6], ['sapin', 6], ['bonhomme', 2], ['cadeau', 2], ['sucre', 1], ['rocher', 1]],
      printemps: [['arbre', 4, '#FFB3D1'], ['arbre', 3, '#FFFFFF'], ['arbre', 3, '#7CCB5A'], ['fleur', 6], ['tulipe', 5], ['champignon', 1]],
      foret: [['pin', 7], ['arbre', 3, '#4E8F3A'], ['arbre', 2, '#E07A2E'], ['champignon', 2], ['souche', 2], ['buisson', 3], ['rocher', 2]],
      plage: [['palmier', 6], ['parasol', 2], ['bouee', 1], ['rocher', 1, '#C9A36B']],
      halloween: [['arbremort', 4], ['citrouille', 4], ['tombe', 4], ['lanterne', 1], ['rocher', 1, '#4A4060']],
      espace: [['rocher', 4, '#7A7EA8'], ['cratere', 3], ['antenne', 1], ['cristal', 3], ['fusee', 0.3]]
    };
    var set = sets[tid] || sets.printemps, tot = 0;
    set.forEach(function (e) { tot += e[1]; });
    function pick() { var r = R() * tot; for (var q = 0; q < set.length; q++) { r -= set[q][1]; if (r <= 0) return set[q]; } return set[0]; }
    var small = { fleur: 1, tulipe: 1, champignon: 1, bouee: 1, citrouille: 1, cadeau: 1, cristal: 1 };
    var placed = 0, tries = 0;
    while (placed < 420 && tries < 5000) {
      tries++;
      var ii = Math.floor(R() * N), pp2 = T.p[ii], side = R() < 0.5 ? -1 : 1, dist = WALL + 3 + Math.pow(R(), 1.6) * 110;
      var X = pp2.x + pp2.nx * side * dist + (R() - 0.5) * 8, Z = pp2.z + pp2.nz * side * dist + (R() - 0.5) * 8;
      var tt = terrainH(X, Z); if (tt.d < WALL + 2.5) continue;
      if (tid === 'plage' && tt.h < -1.3) continue;
      var e2 = pick(), s = (0.75 + R() * 0.6) * (small[e2[0]] ? 1.4 : 1);
      if (small[e2[0]] && tt.d > 45) continue;
      D[e2[0]](X, tt.h, Z, s, e2[2] || R() * 6.28);
      placed++;
    }
    // rangée de petits décors le long des murets
    for (i = 0; i < N; i += 7) {
      var pq = T.p[i];
      [-1, 1].forEach(function (sg) {
        if (R() < 0.35) return;
        var X = pq.x + pq.nx * sg * (WALL + 2.6), Z = pq.z + pq.nz * sg * (WALL + 2.6), tt = terrainH(X, Z);
        if (tt.d < WALL + 2) return;
        var kind = { noel: 'cadeau', printemps: 'fleur', foret: 'champignon', plage: 'bouee', halloween: 'citrouille', espace: 'cristal' }[tid] || 'fleur';
        if (tid === 'printemps' && R() < 0.5) kind = 'tulipe';
        D[kind](X, Math.max(tt.h, pq.y - 0.4), Z, 1 + R() * 0.4, Math.atan2(-pq.nx * sg, -pq.nz * sg));
      });
    }
    // montagnes lointaines
    var far = Merger(THREE), cxm = (B.x0 + B.x1) / 2, czm = (B.z0 + B.z1) / 2, rad = Math.max(B.x1 - B.x0, B.z1 - B.z0) / 2 + 300;
    if (tid !== 'plage') for (i = 0; i < 36; i++) {
      var a = i / 36 * Math.PI * 2 + R() * 0.1, rr = rad + R() * 120, hgt = (tid === 'espace' ? 40 : 70) + R() * 90;
      var mc = tid === 'noel' ? '#C9D8F2' : tid === 'espace' ? '#3A3C6A' : tid === 'halloween' ? '#2A1F40' : mix(P.ground2, P.fog, 0.45);
      far.add(cone, mc, cxm + Math.cos(a) * rr, baseY - 5 + hgt / 2, czm + Math.sin(a) * rr, 60 + R() * 50, hgt, 60 + R() * 50, R() * 3);
      if (tid === 'noel' || (tid !== 'espace' && tid !== 'halloween' && hgt > 130)) far.add(cone, '#FFFFFF', cxm + Math.cos(a) * rr, baseY - 5 + hgt * 0.85, czm + Math.sin(a) * rr, 18, hgt * 0.32, 18, R() * 3);
    }
    if (far.count()) scene.add(new THREE.Mesh(G(far.build()), M(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))));
    scene.add(new THREE.Mesh(G(deco.build()), M(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))));
    if (dglow.count()) scene.add(new THREE.Mesh(G(dglow.build()), M(new THREE.MeshBasicMaterial({ vertexColors: true }))));

    // ciel : étoiles, planètes, particules
    if (tid === 'espace' || tid === 'halloween' || tid === 'noel') {
      var sv = [], nS = tid === 'espace' ? 1400 : 500;
      for (i = 0; i < nS; i++) { var u = R() * 2 * Math.PI, w = R() * 0.9 + 0.08, rS = 950; sv.push(Math.cos(u) * Math.cos(w * 1.4) * rS, Math.sin(w * 1.4) * rS, Math.sin(u) * Math.cos(w * 1.4) * rS); }
      var sg2 = G(new THREE.BufferGeometry()); sg2.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3));
      var stars = new THREE.Points(sg2, M(new THREE.PointsMaterial({ color: 0xffffff, size: tid === 'espace' ? 3 : 2, sizeAttenuation: false, fog: false })));
      scene.add(stars); world.stars = stars;
    }
    if (tid === 'espace') {
      [[P.accent, 120, -500, 260, -600], [P.accent2, 60, 600, 200, -300], ['#FFD23F', 35, -200, 380, 700]].forEach(function (pl) {
        var m = new THREE.Mesh(G(new THREE.SphereGeometry(pl[1], 20, 14)), M(new THREE.MeshLambertMaterial({ color: new THREE.Color(pl[0]), fog: false })));
        m.position.set(pl[2], pl[3], pl[4]); scene.add(m);
      });
      var ring = new THREE.Mesh(G(new THREE.TorusGeometry(190, 14, 3, 40)), M(new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFB3F0'), fog: false, transparent: true, opacity: 0.6 })));
      ring.position.set(-500, 260, -600); ring.rotation.x = 1.2; scene.add(ring);
    }
    if (tid === 'halloween' || tid === 'noel') {
      var moon = new THREE.Mesh(G(new THREE.SphereGeometry(40, 16, 12)), M(new THREE.MeshBasicMaterial({ color: new THREE.Color(tid === 'halloween' ? '#FFE9A8' : '#FFFFFF'), fog: false })));
      moon.position.set(-420, 320, -520); scene.add(moon);
    }
    var pcol = { noel: '#FFFFFF', printemps: '#FFB3D1', foret: '#E07A2E', halloween: '#9BE564', espace: null, plage: null }[tid];
    if (pcol) {
      var pv = [], NP = tid === 'noel' ? 700 : 260;
      for (i = 0; i < NP; i++) pv.push((R() - 0.5) * 120, R() * 40, (R() - 0.5) * 120);
      var pg = G(new THREE.BufferGeometry()); pg.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
      var parts = new THREE.Points(pg, M(new THREE.PointsMaterial({ color: new THREE.Color(pcol), size: tid === 'noel' ? 3 : 3.5, sizeAttenuation: false, transparent: true, opacity: 0.9 })  /* taille en pixels : un pétale proche de la caméra ne devient plus un grand carré */));
      parts.frustumCulled = false; scene.add(parts);
      world.particles = { pts: parts, fall: tid === 'noel' ? 4 : tid === 'halloween' ? -0.3 : 2.2, sway: tid === 'halloween' ? 2 : 1.2 };
    }

    /* --------- boîtes à objets --------- */
    var boxG = G(new THREE.IcosahedronGeometry(1.05, 0)), bcols = [];
    var bc = ['#FF4F9A', '#FFD23F', '#3DF5FF', '#7B61FF', '#2EE6A8'];
    var bgN = boxG.attributes.position.count;
    for (i = 0; i < bgN; i++) { tmp.set(bc[Math.floor(i / 3) % bc.length]); bcols.push(tmp.r, tmp.g, tmp.b); }
    boxG.setAttribute('color', new THREE.Float32BufferAttribute(bcols, 3));
    var boxM = M(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.9, emissive: new THREE.Color('#40306A'), flatShading: true }));
    var qTex = canvasTex(THREE, 64, 64, function (g) { g.font = '900 52px "Bagel Fat One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#1E1A3A'; g.strokeText('?', 32, 35); g.fillStyle = '#FFFFFF'; g.fillText('?', 32, 35); }); texs.push(qTex);
    var qMat = M(new THREE.SpriteMaterial({ map: qTex, depthTest: true }));
    world.boxes = T.boxes.map(function (b, k) {
      var g = new THREE.Group(), m = new THREE.Mesh(boxG, boxM), q = new THREE.Sprite(qMat);
      q.scale.set(1.2, 1.2, 1); g.add(m); g.add(q);
      g.position.set(b.x, b.y + 1.5, b.z); g.userData = { m: m, ph: k * 0.7, s: 1 };
      scene.add(g); return g;
    });

    function dispose() {
      geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); texs.forEach(function (t) { t.dispose(); });
    }
    world.G = G; world.M = M; world.texs = texs; world.canvasTex = canvasTex;
    return world;
  };

  /* ------------------------------------------------------------------ */
  /* Kart d'un joueur : châssis + personnage fusionnés (2–3 appels de dessin) */
  KV.makeKart = function (THREE, world, player, isMe) {
    var col = player.color || '#3A86FF', dark = mix(col, '#000000', 0.45), INK = '#1E1A3A';
    var root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    var m = Merger(THREE);
    var box = world.G(new THREE.BoxGeometry(1, 1, 1)), cyl = world.G(new THREE.CylinderGeometry(1, 1, 1, 10)), sph = world.G(new THREE.SphereGeometry(1, 10, 7));
    m.add(box, INK, 0, 0.36, 0, 1.75, 0.28, 2.5);
    m.add(box, col, 0, 0.62, -0.15, 1.5, 0.42, 1.7);
    m.add(sph, col, 0, 0.58, 0.85, 0.72, 0.32, 0.85);
    m.add(box, mix(col, '#ffffff', 0.3), 0, 0.82, 0.55, 0.9, 0.08, 0.6);
    m.add(box, INK, 0, 0.42, 1.38, 1.5, 0.22, 0.25);
    m.add(box, '#FFE066', -0.5, 0.5, 1.5, 0.3, 0.12, 0.05); m.add(box, '#FFE066', 0.5, 0.5, 1.5, 0.3, 0.12, 0.05);
    m.add(box, dark, -0.55, 1.0, -1.15, 0.1, 0.55, 0.1); m.add(box, dark, 0.55, 1.0, -1.15, 0.1, 0.55, 0.1);
    m.add(box, col, 0, 1.3, -1.2, 1.9, 0.1, 0.5);
    m.add(box, INK, 0, 1.36, -1.2, 1.95, 0.05, 0.12);
    m.add(cyl, '#9AA0B0', -0.35, 0.5, -1.35, 0.1, 0.35, 0.1, 0, Math.PI / 2); m.add(cyl, '#9AA0B0', 0.35, 0.5, -1.35, 0.1, 0.35, 0.1, 0, Math.PI / 2);
    [[-0.98, 0.85, 0.42], [0.98, 0.85, 0.42], [-1.0, -0.85, 0.48], [1.0, -0.85, 0.48]].forEach(function (w) {
      m.add(cyl, '#23202E', w[0], w[2], w[1], w[2], 0.42, w[2], 0, 0, Math.PI / 2);
      m.add(cyl, '#D8DCE6', w[0] + (w[0] > 0 ? 0.22 : -0.22), w[2], w[1], w[2] * 0.45, 0.02, w[2] * 0.45, 0, 0, Math.PI / 2);
    });
    // personnage (opaque fusionné, transparent à part)
    var hero = (global.Skins && global.Skins.makeSkin3D) ? global.Skins.makeSkin3D(THREE, { skin: player.skin, color: col }) : null;
    var transp = [];
    if (hero) {
      hero.scale.set(1.35, 1.35, 1.35); hero.position.set(0, 0.62, -0.3); hero.updateMatrixWorld(true);
      hero.traverse(function (o) {
        if (!o.isMesh) return;
        if (o.material.transparent) { transp.push(o); return; }
        m.addMatrix(o.geometry, o.matrixWorld, '#' + o.material.color.getHexString());
      });
    }
    var kmesh = new THREE.Mesh(world.G(m.build()), world.M(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    body.add(kmesh);
    transp.forEach(function (o) {
      var mm = new THREE.Mesh(o.geometry, o.material); o.matrixWorld.decompose(mm.position, mm.quaternion, mm.scale); body.add(mm);
    });
    // flamme turbo
    var flameM = world.M(new THREE.MeshBasicMaterial({ color: 0xFFB020, transparent: true, opacity: 0.9 }));
    var flame = new THREE.Group();
    [-0.35, 0.35].forEach(function (x) { var f = new THREE.Mesh(world.G(new THREE.ConeGeometry(0.22, 1.4, 6)), flameM); f.rotation.x = -Math.PI / 2; f.position.set(x, 0.5, -2.1); flame.add(f); });
    flame.visible = false; body.add(flame);
    // étincelles de dérapage
    var sparkM = world.M(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
    var sparks = new THREE.Group();
    [-1.0, 1.0].forEach(function (x) { var s = new THREE.Mesh(world.G(new THREE.OctahedronGeometry(0.32, 0)), sparkM); s.position.set(x, 0.25, -1.05); sparks.add(s); });
    sparks.visible = false; body.add(sparks);
    // bouclier
    var shield = new THREE.Mesh(world.G(new THREE.IcosahedronGeometry(2.1, 1)), world.M(new THREE.MeshBasicMaterial({ color: 0x7FE7FF, transparent: true, opacity: 0.22, depthWrite: false, wireframe: false })));
    shield.position.y = 0.9; shield.visible = false; root.add(shield);
    var shieldW = new THREE.Mesh(shield.geometry, world.M(new THREE.MeshBasicMaterial({ color: 0xBFF6FF, wireframe: true, transparent: true, opacity: 0.5 })));
    shield.add(shieldW);
    // aimant : anneau
    var magnet = new THREE.Mesh(world.G(new THREE.TorusGeometry(1.9, 0.12, 4, 24)), world.M(new THREE.MeshBasicMaterial({ color: 0xFF4FD8, transparent: true, opacity: 0.8 })));
    magnet.rotation.x = Math.PI / 2; magnet.position.y = 0.4; magnet.visible = false; root.add(magnet);
    // ombre douce
    if (!world.shadowTex) {
      world.shadowTex = world.canvasTex(THREE, 64, 64, function (g) { var gr = g.createRadialGradient(32, 32, 4, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
      world.texs.push(world.shadowTex);
      world.shadowMat = world.M(new THREE.MeshBasicMaterial({ map: world.shadowTex, transparent: true, depthWrite: false }));
      world.shadowGeo = world.G(new THREE.PlaneGeometry(3.4, 4));
    }
    var shadow = new THREE.Mesh(world.shadowGeo, world.shadowMat); shadow.rotation.x = -Math.PI / 2;
    world.scene.add(shadow);
    // étiquette (autres joueurs)
    var tag = null;
    if (!isMe) {
      var tt = world.canvasTex(THREE, 256, 64, function (g, w, h) {
        g.font = '800 34px "Bricolage Grotesque", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        var name = String(player.name || '?').slice(0, 12), tw = g.measureText(name).width + 34;
        g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 5;
        var x0 = (w - tw) / 2; g.beginPath(); if (g.roundRect) g.roundRect(x0, 8, tw, 48, 22); else g.rect(x0, 8, tw, 48); g.fill(); g.stroke();
        g.fillStyle = '#FFFFFF'; g.lineWidth = 6; g.strokeText(name, w / 2, 33); g.fillText(name, w / 2, 33);
      });
      world.texs.push(tt);
      tag = new THREE.Sprite(world.M(new THREE.SpriteMaterial({ map: tt, depthTest: false, transparent: true, sizeAttenuation: false })));
      tag.scale.set(0.21, 0.0525, 1); tag.position.y = 2.6; tag.renderOrder = 5; root.add(tag);
    }
    world.scene.add(root);
    return { root: root, body: body, flame: flame, flameM: flameM, sparks: sparks, sparkM: sparkM, shield: shield, magnet: magnet, shadow: shadow, tag: tag, hero: hero };
  };

  KV.makeOil = function (THREE, world) {
    if (!world.oilGeo) {
      var mm = Merger(THREE), cg = world.G(new THREE.CylinderGeometry(1, 1, 0.06, 14));
      mm.add(cg, '#15101F', 0, 0.03, 0, 1.7, 1, 1.5); mm.add(cg, '#15101F', 0.9, 0.035, 0.6, 0.9, 1, 0.8); mm.add(cg, '#4A3B6B', -0.4, 0.07, 0.2, 0.5, 1, 0.4); mm.add(cg, '#2A2040', 0.3, 0.07, -0.5, 0.3, 1, 0.25);
      world.oilGeo = world.G(mm.build()); world.oilMat = world.M(new THREE.MeshLambertMaterial({ vertexColors: true }));
    }
    var m = new THREE.Mesh(world.oilGeo, world.oilMat); world.scene.add(m); return m;
  };
  KV.makeRocket = function (THREE, world) {
    if (!world.rocketGeo) {
      var mm = Merger(THREE), cy = world.G(new THREE.CylinderGeometry(1, 1, 1, 8)), co = world.G(new THREE.ConeGeometry(1, 1, 8)), bx = world.G(new THREE.BoxGeometry(1, 1, 1));
      mm.add(cy, '#E63946', 0, 0, 0, 0.32, 1.5, 0.32, 0, Math.PI / 2);
      mm.add(co, '#FFFFFF', 0, 0, 1.05, 0.32, 0.6, 0.32, 0, Math.PI / 2);
      mm.add(bx, '#1E1A3A', 0, 0, -0.6, 1.1, 0.06, 0.4); mm.add(bx, '#1E1A3A', 0, 0, -0.6, 0.06, 1.1, 0.4);
      world.rocketGeo = world.G(mm.build()); world.rocketMat = world.M(new THREE.MeshLambertMaterial({ vertexColors: true }));
      world.rflameMat = world.M(new THREE.MeshBasicMaterial({ color: 0xFFC040 })); world.rflameGeo = world.G(new THREE.ConeGeometry(0.25, 1.2, 6));
    }
    var g = new THREE.Group(), m = new THREE.Mesh(world.rocketGeo, world.rocketMat), f = new THREE.Mesh(world.rflameGeo, world.rflameMat);
    f.rotation.x = -Math.PI / 2; f.position.z = -1.3; g.add(m); g.add(f); g.scale.set(1.3, 1.3, 1.3); world.scene.add(g); g.userData.f = f; return g;
  };

  /* Particules (étincelles, flammes, poussière, étoiles de choc) : un seul nuage de points recyclé */
  KV.makeFx = function (THREE, world, max) {
    max = max || 600;
    var pos = new Float32Array(max * 3), col = new Float32Array(max * 3), P = [], head = 0, C = new THREE.Color();
    for (var i = 0; i < max; i++) { P.push({ life: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, g: 0, r: 1, gr: 1, b: 1, t0: 1 }); pos[i * 3 + 1] = -999; }
    var geo = world.G(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var dot = world.canvasTex(THREE, 32, 32, function (g) { var gr = g.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
    world.texs.push(dot);
    var pts = new THREE.Points(geo, world.M(new THREE.PointsMaterial({ size: 0.38, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    pts.frustumCulled = false; world.scene.add(pts);
    return {
      emit: function (x, y, z, vx, vy, vz, color, life, grav) {
        var p = P[head]; head = (head + 1) % max;
        C.set(color); p.r = C.r; p.gr = C.g; p.b = C.b;
        p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.t0 = life; p.g = grav || 0;
      },
      update: function (dt) {
        for (var i = 0; i < max; i++) {
          var p = P[i], j = i * 3;
          if (p.life <= 0) { if (pos[j + 1] !== -999) { pos[j + 1] = -999; } continue; }
          p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          var a = Math.max(0, p.life / p.t0);
          pos[j] = p.x; pos[j + 1] = p.life > 0 ? p.y : -999; pos[j + 2] = p.z;
          col[j] = p.r * a; col[j + 1] = p.gr * a; col[j + 2] = p.b * a;
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
