/* Golf de l'Impossible — vue : trois univers, objets animés, visée au doigt, caméra, interface. */
(function (global) {
  'use strict';
  var V = null, INK = '#1E1A3A', WY = -1.15;
  function K() { return global.GolfCore; }
  function P3() { return global.Party3D; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // sol (2 tons), bois, côtés, rebord (dessus, côté), eau (2 tons), ciel, objets
  var STY = {
    jardin: { g1: '#9BE05C', g2: '#86D14A', wo: '#E8B06A', wo2: '#DDA05A', sd: '#A5683C', r1: '#FFF6DC', r2: '#E9C98F', w1: '#58C9EA', w2: '#7EDCF4', fo: '#D8F7FF', sky: ['#7CCBF2', '#D9F3E4'], a1: '#FF4F5E', a2: '#FFD23F', sa: '#D9A25E', sa2: '#CF9550', be: '#5A4A3A' },
    iles: { g1: '#FFE7AE', g2: '#FFDB92', wo: '#C98650', wo2: '#BA7743', sd: '#D9935A', r1: '#FF6F4E', r2: '#C94A34', w1: '#19B3C6', w2: '#3CCBD6', fo: '#CFFAF2', sky: ['#3FB2E6', '#FFE9C4'], a1: '#FF6F4E', a2: '#FFD23F', sa: '#E9B566', sa2: '#DEA757', be: '#5A4A3A' },
    usine: { g1: '#7C83EA', g2: '#6D73DC', wo: '#46C7BE', wo2: '#38B8AF', sd: '#3A2F7A', r1: '#FFC928', r2: '#E08A12', w1: '#FF6FB0', w2: '#FF8FC4', fo: '#FFD3E8', sky: ['#2E2468', '#8A4FB8'], a1: '#FF4F8E', a2: '#36E0C2', sa: '#B98BE0', sa2: '#AB7BD6', be: '#2C2750' }
  };
  var COLS = ['#FF5A7A', '#38B6FF', '#FFC400'], PCOL = ['#3DF0FF', '#FF9A2E'];

  /* ================================ construction du trou ================================ */
  function tri(M, a, b, c, col, k) {
    var ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2]; if (uz * vx - ux * vz < 0) { var t = b; b = c; c = t; } // toujours vers le haut
    M.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); M.c1.set(col); for (var i = 0; i < 3; i++) M.col.push(M.c1.r * k, M.c1.g * k, M.c1.b * k);
  }
  function quad(M, a, b, c, d, col, k) { // paroi : on laisse l'ordre donné, dessinée des deux côtés
    M.c1.set(col); [a, b, c, a, c, d].forEach(function (p) { M.pos.push(p[0], p[1], p[2]); M.col.push(M.c1.r * k, M.c1.g * k, M.c1.b * k); });
  }
  function clip(p, ax, lim, keepLow) { // coupe un polygone convexe par une droite x=lim ou z=lim
    var o = [];
    for (var i = 0; i < p.length; i++) {
      var a = p[i], b = p[(i + 1) % p.length], da = keepLow ? lim - a[ax] : a[ax] - lim, db = keepLow ? lim - b[ax] : b[ax] - lim;
      if (da >= 0) o.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) { var t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return o;
  }
  function prism(M, x0, z0, y0, x1, z1, y1, w, h, top, side) {
    var dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
    var a = [x0 + nx, y0 + h, z0 + nz], b = [x1 + nx, y1 + h, z1 + nz], c = [x1 - nx, y1 + h, z1 - nz], d = [x0 - nx, y0 + h, z0 - nz];
    function dn(p, y) { return [p[0], y, p[2]]; }
    tri(M, a, b, c, top, 1); tri(M, a, c, d, top, 1);
    quad(M, a, b, dn(b, y1 - 0.02), dn(a, y0 - 0.02), side, 0.92); quad(M, c, d, dn(d, y0 - 0.02), dn(c, y1 - 0.02), side, 0.84);
    quad(M, b, c, dn(c, y1 - 0.02), dn(b, y1 - 0.02), side, 0.8); quad(M, d, a, dn(a, y0 - 0.02), dn(d, y0 - 0.02), side, 0.8);
  }
  function floorMesh(M, H, f, S, E, ox) {
    var C = K(), n = f.p.length, i, x, z;
    var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; f.p.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); });
    var c1 = S.g1, c2 = S.g2, sx = 1, sz = 1;
    if (f.k === 'wood') { c1 = S.wo; c2 = S.wo2; sx = 50; sz = 0.5; } else if (f.k === 'sand') { c1 = S.sa; c2 = S.sa2; } else if (f.k === 'belt') { c1 = c2 = S.be; } else if (f.k === 'ice') { c1 = '#D8F6FF'; c2 = '#BDEBFA'; }
    function y(px, pz) { return C.planeY(H, f, px, pz); }
    function put(cell, col) { for (var q = 1; q + 1 < cell.length; q++) { var a = cell[0], b = cell[q], c = cell[q + 1]; tri(M, [a[0] - ox, y(a[0], a[1]), a[1]], [b[0] - ox, y(b[0], b[1]), b[1]], [c[0] - ox, y(c[0], c[1]), c[1]], col, 1); } }
    for (var cz = Math.floor(z0 / sz) * sz; cz < z1 - 1e-6; cz += sz) for (var cx = sx > 9 ? x0 : Math.floor(x0 / sx) * sx; cx < x1 - 1e-6; cx += sx) {
      var cell = clip(clip(clip(clip(f.p, 0, cx, false), 0, cx + sx, true), 1, cz, false), 1, cz + sz, true); if (cell.length < 3) continue;
      var odd = (Math.round(cx / sx) + Math.round(cz / sz)) & 1; if (sx > 9) odd = Math.round(cz / sz) & 1;
      var col = odd ? c2 : c1, bump = H.bo.some(function (b) { return cx < b.x + b.r && cx + sx > b.x - b.r && cz < b.z + b.r && cz + sz > b.z - b.r; });
      if (!bump) { put(cell, col); continue; }
      for (z = cz; z < cz + sz - 1e-6; z += 0.25) for (x = cx; x < cx + sx - 1e-6; x += 0.25) {
        var sub = clip(clip(clip(clip(cell, 0, x, false), 0, x + 0.25, true), 1, z, false), 1, z + 0.25, true); if (sub.length < 3) continue;
        var cc = col; H.bo.forEach(function (b) {
          var dx = x + 0.125 - b.x, dz = z + 0.125 - b.z, d = Math.hypot(dx, dz); if (d > b.r) return;
          if (H.id === 'citrouille') cc = Math.sin(Math.atan2(dx, dz) * 9) > 0.55 ? '#E8701A' : '#FF9430'; else cc = P3().mix(col, '#FFFFFF', 0.34 * (0.5 + 0.5 * Math.cos(Math.PI * d / b.r)));
        });
        put(sub, cc);
      }
    }
    for (i = 0; i < n; i++) { // tranches
      var a = f.p[i], b = f.p[(i + 1) % n], ya = f.y + f.gz * (a[1] - f.zr), yb = f.y + f.gz * (b[1] - f.zr), lo = f.mv ? -0.45 : WY - 0.3;
      quad(M, [a[0] - ox, ya, a[1]], [b[0] - ox, yb, b[1]], [b[0] - ox, Math.max(lo, yb - 0.22), b[1]], [a[0] - ox, Math.max(lo, ya - 0.22), a[1]], P3().shade(c2, -0.18), 0.95);
      quad(M, [a[0] - ox, Math.max(lo, ya - 0.22), a[1]], [b[0] - ox, Math.max(lo, yb - 0.22), b[1]], [b[0] - ox, lo, b[1]], [a[0] - ox, lo, a[1]], f.k === 'wood' || f.mv ? P3().shade(S.wo, -0.3) : S.sd, 0.9);
      E.push(a[0] - ox, ya + 0.012, a[1], b[0] - ox, yb + 0.012, b[1]);
    }
  }

  /* -------- objets de décor par univers -------- */
  function islet(M, G, m4, x, z, r, S, top) { M.add(G.cyl10, m4(x, WY + 0.1, z, r * 2.3, 0.6, r * 2.3), top, S.sd); M.add(G.cyl10, m4(x, WY + 0.02, z, r * 2.8, 0.06, r * 2.8), S.fo); }
  var PROPS = {
    jardin: [
      function (M, G, m, x, z, s, S) { islet(M, G, m, x, z, s, S, '#8A5A34'); var y = WY + 0.35; M.add(G.cone8, m(x, y + 0.75 * s, z, 1.3 * s, 1.7 * s, 1.3 * s, Math.PI, 0, 0.12), '#FF8A2B'); for (var i = 0; i < 5; i++) M.add(G.cone6, m(x + Math.sin(i * 1.26) * 0.3 * s, y + 2.1 * s, z + Math.cos(i * 1.26) * 0.3 * s, 0.16 * s, 1.3 * s, 0.16 * s, Math.cos(i * 1.26) * 0.4, 0, -Math.sin(i * 1.26) * 0.4), i % 2 ? '#3FA84A' : '#57C15A'); },
      function (M, G, m, x, z, s, S) { islet(M, G, m, x, z, s, S, '#8A5A34'); var y = WY + 0.4; M.add(G.ico1, m(x, y + 0.7 * s, z, 1.5 * s), '#7FD65A'); for (var i = 0; i < 7; i++) M.add(G.ico, m(x + Math.sin(i * 0.9) * 0.85 * s, y + 0.45 * s, z + Math.cos(i * 0.9) * 0.85 * s, 0.95 * s, 0.7 * s, 0.95 * s, i, i, 0), i % 2 ? '#57B848' : '#9BE36E'); },
      function (M, G, m, x, z, s, S) { islet(M, G, m, x, z, s, S, '#8A5A34'); var y = WY + 0.4; M.add(G.ico1, m(x, y + 0.6 * s, z, 1.5 * s, 1.4 * s, 1.5 * s), '#FF4F7A'); M.add(G.cone8, m(x, y + 0.05 * s, z, 0.5 * s, 0.6 * s, 0.5 * s, Math.PI, 0, 0), '#FFF1F5'); for (var i = 0; i < 4; i++) M.add(G.sph, m(x + Math.sin(i * 1.57) * 0.4 * s, y + 1.7 * s, z + Math.cos(i * 1.57) * 0.4 * s, 0.4 * s, 1.3 * s, 0.16 * s, 0, i * 1.57, 0.35), '#4DB34F'); },
      function (M, G, m, x, z, s, S) { islet(M, G, m, x, z, s * 0.8, S, '#7CCB4B'); var y = WY + 0.4; M.add(G.cyl6, m(x, y + 1.3 * s, z, 0.1 * s, 2.6 * s, 0.1 * s), '#3E8E3A'); for (var i = 0; i < 10; i++) M.add(G.octa, m(x + Math.sin(i * 0.628) * 0.72 * s, y + 2.7 * s + Math.cos(i * 0.628) * 0.72 * s, z, 0.42 * s, 0.75 * s, 0.14 * s, 0, 0, -i * 0.628), '#FFD23F'); M.add(G.sph, m(x, y + 2.7 * s, z + 0.05, 1 * s, 1 * s, 0.3 * s), '#7A4A20'); },
      function (M, G, m, x, z, s, S) { for (var i = 0; i < 3; i++) { var a = i * 2.1; M.add(G.cyl10, m(x + Math.sin(a) * s, WY + 0.05, z + Math.cos(a) * s, 1.5 * s, 0.07, 1.5 * s), i % 2 ? '#3FA566' : '#52BC74'); } M.add(G.octa, m(x, WY + 0.3, z + s, 0.7 * s, 0.5 * s, 0.7 * s), '#FF9CC8'); M.add(G.octa, m(x, WY + 0.4, z + s, 0.4 * s, 0.5 * s, 0.4 * s, 0, 0.8, 0), '#FFE3F0'); },
      function (M, G, m, x, z, s, S) { islet(M, G, m, x, z, s, S, '#7CCB4B'); var y = WY + 0.4; M.add(G.cyl10, m(x, y + 0.7 * s, z, 1.4 * s, 1.4 * s, 1.4 * s), '#4AA3E8'); M.add(G.cyl10, m(x + 1 * s, y + 0.9 * s, z, 0.24 * s, 1.3 * s, 0.24 * s, 0, 0, -0.9), '#3A8FD6'); M.add(G.cone8, m(x + 1.5 * s, y + 1.35 * s, z, 0.7 * s, 0.4 * s, 0.7 * s, 0, 0, 2.2), '#FFD23F'); M.add(G.tor, m(x - 0.8 * s, y + 0.8 * s, z, 1.1 * s, 1.1 * s, 0.7 * s), '#3A8FD6'); }
    ],
    iles: [
      function (M, G, m, x, z, s, S) { islet(M, G, m, x, z, s, S, '#FFE3A1'); var y = WY + 0.4; for (var i = 0; i < 5; i++) M.add(G.cyl6, m(x + i * i * 0.05 * s, y + (0.3 + i * 0.5) * s, z, 0.15 * s, 0.56 * s, 0.15 * s, 0, 0, -i * 0.09), i % 2 ? '#A8743C' : '#B98548'); for (i = 0; i < 6; i++) { var a = i * 1.05; M.add(G.octa, m(x + 0.8 * s + Math.sin(a) * 0.75 * s, y + 2.45 * s, z + Math.cos(a) * 0.75 * s, 0.5 * s, 0.12 * s, 1.9 * s, 0.35, a, 0), i % 2 ? '#2FA65A' : '#45C06E'); } M.add(G.sph, m(x + 0.8 * s, y + 2.25 * s, z + 0.25 * s, 0.3 * s), '#7A4A20'); },
      function (M, G, m, x, z, s, S) { var y = WY; M.add(G.dode, m(x, y + 0.4 * s, z, 1.9 * s, 1.5 * s, 1.6 * s, 0, s, 0), '#8C7B8F'); M.add(G.dode, m(x + 1 * s, y + 0.2 * s, z + 0.4 * s, 1 * s, 0.9 * s, 0.9 * s), '#A5929F'); M.add(G.cyl10, m(x, WY + 0.02, z, 3 * s, 0.06, 3 * s), S.fo); M.add(G.sph, m(x + 0.1 * s, y + 1.2 * s, z, 0.6 * s, 0.36 * s, 0.45 * s), '#FF5A3C'); [-1, 1].forEach(function (d) { M.add(G.sph, m(x + d * 0.35 * s, y + 1.4 * s, z + 0.15 * s, 0.22 * s), '#FF5A3C'); M.add(G.sph, m(x + 0.1 * s + d * 0.1 * s, y + 1.45 * s, z + 0.15 * s, 0.13 * s), '#FFFFFF'); }); },
      function (M, G, m, x, z, s, S) { islet(M, G, m, x, z, s, S, '#FFE3A1'); var y = WY + 0.4; M.add(G.box, m(x, y + 0.35 * s, z, 1.3 * s, 0.7 * s, 0.9 * s, 0, 0.4, 0), '#9A5A2C'); M.add(G.cyl10, m(x, y + 0.72 * s, z, 0.9 * s, 1.3 * s, 0.7 * s, 0, 0.4, Math.PI / 2), '#B8703A'); M.add(G.box, m(x, y + 0.6 * s, z, 0.24 * s, 0.9 * s, 1 * s, 0, 0.4, 0), '#FFD23F'); for (var i = 0; i < 5; i++) M.add(G.cyl10, m(x + Math.sin(i * 1.3) * 1 * s, y + 0.05, z + Math.cos(i * 1.3) * 0.9 * s, 0.32 * s, 0.08, 0.32 * s), '#FFD23F'); },
      function (M, G, m, x, z, s, S) { var y = WY; M.add(G.box, m(x, y + 0.5 * s, z, 2.6 * s, 1 * s, 1.3 * s, 0, 0.5, 0.16), '#8E5430'); M.add(G.box, m(x, y + 1.05 * s, z, 2.8 * s, 0.16 * s, 1.45 * s, 0, 0.5, 0.16), '#C98650'); M.add(G.cyl6, m(x, y + 2.2 * s, z, 0.08 * s, 2.6 * s, 0.08 * s, 0, 0, 0.16), '#6B4226'); M.add(G.box, m(x - 0.2 * s, y + 2.4 * s, z, 1.5 * s, 1.1 * s, 0.06 * s, 0, 0.5, 0.16), '#FFF6E3'); M.add(G.box, m(x - 0.2 * s, y + 2.4 * s, z, 1.52 * s, 0.25 * s, 0.08 * s, 0, 0.5, 0.16), '#FF6F4E'); M.add(G.cyl10, m(x, WY + 0.02, z, 4 * s, 0.05, 3 * s), S.fo); },
      function (M, G, m, x, z, s, S) { M.add(G.tor, m(x, WY + 0.12, z, 1.3 * s, 1.3 * s, 1.1 * s, Math.PI / 2 + 0.15, 0, 0), '#FF5A5A'); M.add(G.tor, m(x, WY + 0.13, z, 1.33 * s, 1.33 * s, 0.6 * s, Math.PI / 2 + 0.15, 0, 0.7), '#FFFFFF'); }
    ],
    usine: [
      function (M, G, m, x, z, s, S) { var y = WY; M.add(G.cyl10, m(x, y + 1 * s, z, 1.9 * s, 2.4 * s, 1.9 * s), '#36C9BE'); M.add(G.sph, m(x, y + 2.2 * s, z, 1.9 * s, 1.1 * s, 1.9 * s), '#5FE3D8'); M.add(G.cyl10, m(x, y + 0.6 * s, z, 2 * s, 0.24 * s, 2 * s), '#FFC928'); M.add(G.cyl10, m(x, y + 1.6 * s, z, 2 * s, 0.24 * s, 2 * s), '#FFC928'); M.add(G.cyl10, m(x, y + 1.15 * s, z + 0.95 * s, 0.7 * s, 0.14 * s, 0.7 * s, Math.PI / 2, 0, 0), '#FFFFFF'); M.add(G.box, m(x + 0.1 * s, y + 1.22 * s, z + 1.05 * s, 0.07 * s, 0.3 * s, 0.05, 0, 0, -0.7), '#FF4F5E'); M.add(G.cyl10, m(x, WY + 0.02, z, 2.7 * s, 0.05, 2.7 * s), S.fo); },
      function (M, G, m, x, z, s, S) { var y = WY + 1.1 * s, a = s * 3; M.add(G.cyl6, m(x, WY + 0.4 * s, z, 0.2 * s, 1.6 * s, 0.2 * s), '#3A2F7A'); M.add(G.cyl10, m(x, y, z, 2 * s, 0.4 * s, 2 * s, Math.PI / 2 - 0.3, 0, 0), '#FFC928'); for (var i = 0; i < 8; i++) M.add(G.box, m(x + Math.sin(i * 0.785 + a) * 1.08 * s, y + Math.cos(i * 0.785 + a) * 1.03 * s, z - Math.cos(i * 0.785 + a) * 0.3 * s, 0.4 * s, 0.42 * s, 0.36 * s, -0.3, 0, -(i * 0.785 + a)), '#FFC928'); M.add(G.cyl10, m(x, y + 0.04, z + 0.06, 0.8 * s, 0.46 * s, 0.8 * s, Math.PI / 2 - 0.3, 0, 0), '#E08A12'); },
      function (M, G, m, x, z, s, S) { var y = WY; [0, 1, 2].forEach(function (i) { var h = (1.6 + ((i * 7 + Math.round(s * 9)) % 3) * 0.7) * s; M.add(G.cyl10, m(x + (i - 1) * 0.75 * s, y + h / 2, z + (i % 2) * 0.4, 0.6 * s, h, 0.6 * s), ['#FF6F9E', '#9B7BFF', '#46C7BE'][i]); M.add(G.cyl10, m(x + (i - 1) * 0.75 * s, y + h, z + (i % 2) * 0.4, 0.78 * s, 0.22 * s, 0.78 * s), '#FFF4FA'); }); M.add(G.cyl10, m(x, WY + 0.02, z, 3.2 * s, 0.05, 2.2 * s), S.fo); },
      function (M, G, m, x, z, s, S) { var y = WY + 0.3; M.add(G.box, m(x, y + 0.6 * s, z, 1.7 * s, 1.5 * s, 1.2 * s, 0, 0.3, 0), '#8A6BFF'); M.add(G.box, m(x, y + 1.4 * s, z, 1.8 * s, 0.2 * s, 1.3 * s, 0, 0.3, 0), '#FFC928'); M.add(G.cyl10, m(x + 0.18 * s, y + 0.7 * s, z + 0.6 * s, 0.9 * s, 0.1 * s, 0.9 * s, Math.PI / 2, 0.3, 0), '#36E0C2'); [0, 1, 2].forEach(function (i) { M.add(G.sph, m(x + (i - 1) * 0.5 * s, y + 1.65 * s, z, 0.3 * s), ['#FF4F5E', '#FFD23F', '#36E0C2'][i]); }); },
      function (M, G, m, x, z, s, S) { for (var i = 0; i < 3; i++) { var a = i * 2.3; M.add(G.cyl10, m(x + Math.sin(a) * 0.9 * s, WY + 0.1, z + Math.cos(a) * 0.9 * s, 1.2 * s, 0.24, 1.2 * s, 0.15, 0, 0.1), '#E2A35C'); for (var k = 0; k < 4; k++) M.add(G.ico, m(x + Math.sin(a) * 0.9 * s + Math.sin(k * 1.7) * 0.32 * s, WY + 0.25, z + Math.cos(a) * 0.9 * s + Math.cos(k * 1.7) * 0.32 * s, 0.2 * s), '#6B3A1E'); } }
    ]
  };

  function flag(v, W, H, S) {
    var T = v.THREE, g = new T.Group(), R = W.M0.R, tx = v.canvasTex(128, 128, function (c, w) { var gr = c.createRadialGradient(64, 64, 8, 64, 64, 62); gr.addColorStop(0, '#05030F'); gr.addColorStop(0.72, '#171230'); gr.addColorStop(0.74, '#FFFDF7'); gr.addColorStop(0.9, '#FFFDF7'); gr.addColorStop(0.91, INK); gr.addColorStop(1, INK); c.fillStyle = gr; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill(); void w; });
    var d = new T.Mesh(new T.CircleGeometry(R * 1.32, 28), new T.MeshBasicMaterial({ map: tx, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); d.rotation.x = -Math.PI / 2; d.position.y = 0.02; g.add(d); W.own.push(tx, d.material);
    var M = v.merger(), G = v.geo, m = v.m4; for (var i = 0; i < 6; i++) M.add(G.cyl10, m(0, 0.2 + i * 0.4, 0, 0.09, 0.4, 0.09), i % 2 ? '#FFFFFF' : S.a1); M.add(G.sph, m(0, 2.45, 0, 0.22), S.a2); g.add(M.mesh());
    var fg = new T.PlaneGeometry(1.15, 0.72, 8, 1); fg.translate(0.6, 0, 0); var fm = new T.MeshLambertMaterial({ color: new T.Color(S.a1), side: T.DoubleSide, emissive: new T.Color(S.a1), emissiveIntensity: 0.25 }), fl = new T.Mesh(fg, fm); fl.position.y = 2; g.add(fl); W.own.push(fm);
    var hole = new T.Mesh(G.sph, W.halo); hole.scale.set(0.001, 0.001, 0.001); g.add(hole);
    if (H.cup.ax) { // la bestiole qui promène le trou
      var B = v.merger(); if (W.th === 'usine') { B.add(G.box, m(0, 0.35, -0.95, 0.9, 0.5, 0.5), '#36E0C2'); B.add(G.box, m(0, 0.7, -0.95, 0.5, 0.25, 0.4), '#FFC928'); [-1, 1].forEach(function (k) { B.add(G.cyl10, m(k * 0.3, 0.14, -0.95, 0.28, 0.6, 0.28, Math.PI / 2, 0, 0), INK); B.add(G.sph, m(k * 0.15, 0.72, -0.74, 0.16), '#FFFFFF'); B.add(G.sph, m(k * 0.15, 0.72, -0.67, 0.08), INK); }); }
      else { B.add(G.sph, m(0.1, 0.16, -0.95, 1.5, 0.34, 0.5), '#F5B971'); B.add(G.ico1, m(-0.1, 0.55, -0.95, 0.95, 0.95, 0.6), '#C46BE0'); B.add(G.tor, m(-0.1, 0.55, -0.64, 0.5, 0.5, 0.3), '#F0B4FF'); [-1, 1].forEach(function (k) { B.add(G.cyl6, m(0.72, 0.5, -0.95 + k * 0.12, 0.035, 0.6, 0.035), '#F5B971'); B.add(G.sph, m(0.72, 0.82, -0.95 + k * 0.12, 0.18), '#FFFFFF'); B.add(G.sph, m(0.79, 0.82, -0.9 + k * 0.12, 0.09), INK); }); }
      var bm = B.mesh(); g.add(bm); W.bug = bm;
    }
    W.g.add(g); W.cup = g; W.flag = fl;
  }

  function buildObj(v, W, H, S, o, M) {
    var T = v.THREE, G = v.geo, m = v.m4, y = o.y, g = null, B, i, a, th = W.th;
    function grp() { g = new T.Group(); W.g.add(g); return g; }
    if (o.t === 'champi') {
      B = v.merger(); var r = o.r;
      if (th === 'jardin') { B.add(G.cyl10, m(0, 0.25, 0, r * 1.2, 0.5, r * 1.2), '#FFF1D8'); B.add(G.sph, m(0, 0.55, 0, r * 2.5, 0.85, r * 2.5), '#FF4F5E'); for (i = 0; i < 6; i++) B.add(G.sph, m(Math.sin(i * 1.05) * r * 0.75, 0.78, Math.cos(i * 1.05) * r * 0.75, 0.24, 0.12, 0.24), '#FFFFFF'); B.add(G.sph, m(0, 0.95, 0, 0.3, 0.12, 0.3), '#FFFFFF'); }
      else if (th === 'iles') { B.add(G.cyl10, m(0, 0.32, 0, r * 2, 0.64, r * 2), '#FFF3DA', '#FF6F4E'); B.add(G.cyl10, m(0, 0.1, 0, r * 2.16, 0.14, r * 2.16), '#FFD23F'); B.add(G.cyl10, m(0, 0.58, 0, r * 2.16, 0.14, r * 2.16), '#FFD23F'); B.add(G.cyl10, m(0, 0.67, 0, r * 1.7, 0.05, r * 1.7), '#FFFBEF'); }
      else { B.add(G.cyl10, m(0, 0.15, 0, r * 2.2, 0.3, r * 2.2), '#3A2F7A'); B.add(G.cyl10, m(0, 0.42, 0, r * 1.8, 0.4, r * 1.8), '#FFFFFF', '#FF4F8E'); B.add(G.cyl10, m(0, 0.66, 0, r * 2.2, 0.14, r * 2.2), '#FF4F8E'); B.add(G.octa, m(0, 0.75, 0, r * 1.1, 0.2, r * 1.1), '#FFD23F'); }
      grp().add(B.mesh()); g.position.set(o.x, y, o.z);
    } else if (o.t === 'roc') {
      if (th === 'iles') { M.add(G.dode, m(o.x, y + 0.35, o.z, o.r * 2.3, 0.95, o.r * 2.2, 0, 1, 0), '#A08FA0'); M.add(G.dode, m(o.x + 0.2, y + 0.75, o.z, 0.5, 0.4, 0.5), '#B9A8B6'); }
      else { M.add(G.cyl10, m(o.x, y + 0.32, o.z, o.r * 2, 0.64, o.r * 2), '#E27D4C'); M.add(G.cyl10, m(o.x, y + 0.62, o.z, o.r * 2.3, 0.18, o.r * 2.3), '#F29A66'); M.add(G.cyl10, m(o.x, y + 0.72, o.z, o.r * 1.8, 0.04, o.r * 1.8), '#7A4A2A'); M.add(G.ico, m(o.x, y + 0.95, o.z, 0.6), '#57B848'); M.add(G.ico, m(o.x + 0.2, y + 1.15, o.z, 0.36), '#FF9CC8'); }
    } else if (o.t === 'moulin') {
      // moulin à poivre : deux jambes, un gros corps, un bouton doré
      [-1, 1].forEach(function (k) { M.add(G.box, m(o.x + k * 1.05, y + 0.6, o.z - 0.55, 0.45, 1.2, 0.8), '#B5552F'); });
      M.add(G.cyl10, m(o.x, y + 1.75, o.z - 0.75, 2.5, 1.3, 1.5), '#C9653A'); M.add(G.cyl10, m(o.x, y + 2.55, o.z - 0.75, 2.05, 0.4, 1.3), '#FFF1D8'); M.add(G.sph, m(o.x, y + 3.1, o.z - 0.75, 1.9, 1.2, 1.3), '#C9653A'); M.add(G.sph, m(o.x, y + 3.85, o.z - 0.75, 0.5), '#FFD23F');
      [-1, 1].forEach(function (k) { M.add(G.sph, m(o.x + k * 0.4, y + 3.15, o.z - 0.15, 0.42, 0.42, 0.2), '#FFFFFF'); M.add(G.sph, m(o.x + k * 0.36, y + 3.12, o.z - 0.05, 0.2, 0.2, 0.12), INK); });
      B = v.merger(); for (i = 0; i < o.n; i++) { a = i * Math.PI * 2 / o.n; var L = o.H - 0.14; B.add(G.box, m(Math.sin(a) * L / 2, -Math.cos(a) * L / 2, 0, 0.12, L, 0.12, 0, 0, a), '#8B5A2B'); B.add(G.box, m(Math.sin(a) * L * 0.64, -Math.cos(a) * L * 0.64, 0, 0.42, L * 0.7, 0.07, 0, 0, a), i % 2 ? '#FFFFFF' : S.a2); } B.add(G.sph, m(0, 0, 0.1, 0.5), S.a1);
      grp().add(B.mesh()); g.position.set(o.x, y + o.H, o.z); 
    } else if (o.t === 'bar') {
      B = v.merger(); B.add(G.ico1, m(0, 0.35, 0, 1.05, 1.1, 1.05), '#A64FD6'); [-1, 1].forEach(function (k) { B.add(G.sph, m(k * 0.2, 0.72, 0.36, 0.26), '#FFFFFF'); B.add(G.sph, m(k * 0.2, 0.74, 0.47, 0.13), INK); });
      for (i = 0; i < o.n; i++) { a = i * Math.PI * 2 / o.n; for (var s = 0; s < 7; s++) { var q = 0.45 + s * (o.L - 0.35) / 6.6, w = 0.52 - s * 0.045; B.add(G.sph, m(Math.sin(a) * q, 0.27 + (s === 6 ? 0.16 : 0), Math.cos(a) * q, w, w, 0.5, 0, a, 0), s % 2 ? '#C573EE' : '#A64FD6'); if (s < 6) B.add(G.sph, m(Math.sin(a) * q, 0.27 + w * 0.45, Math.cos(a) * q, 0.16, 0.08, 0.16), '#FFD3F0'); } }
      grp().add(B.mesh()); g.position.set(o.x, y, o.z);
    } else if (o.t === 'bloc') {
      B = v.merger();
      if (o.f === 'pulse') { var d = o.ax > 0 ? 1 : -1; B.add(G.box, m(0, 0.45, 0, o.hx * 2, 0.9, o.hz * 2), '#FF4F8E'); B.add(G.box, m(d * (o.hx - 0.12), 0.45, 0, 0.28, 1, o.hz * 2 + 0.12), '#FFD23F'); B.add(G.cyl10, m(-d * 1.6, 0.45, 0, 0.4, 1.8, 0.4, 0, 0, Math.PI / 2), '#D8DCF5'); [-1, 1].forEach(function (k) { B.add(G.sph, m(d * (o.hx - 0.4) , 0.95, k * 0.22, 0.3), '#FFFFFF'); B.add(G.sph, m(d * (o.hx - 0.3), 1.02, k * 0.22, 0.15), INK); });
        M.add(G.box, m(o.x - d * 0.9, 0.35, o.z, 1.2, 1.9, o.hz * 2 + 0.7), '#4B3FA0'); M.add(G.box, m(o.x - d * 0.9, 1.35, o.z, 1.35, 0.2, o.hz * 2 + 0.85), '#FFC928'); M.add(G.box, m(o.x - d * 0.9, WY - 0.2, o.z, 0.7, 1.6, 0.7), '#3A2F7A'); }
      else { B.add(G.box, m(0, 0.42, 0, o.hx * 2, 0.7, o.hz * 2), '#36C9BE'); for (i = -1; i <= 1; i++) B.add(G.box, m(i * o.hx * 0.62, 0.8, 0, 0.3, 0.08, o.hz * 2 + 0.04), '#FFFFFF'); [-1, 1].forEach(function (k) { B.add(G.sph, m(k * 0.28, 0.92, o.hz * 0.5, 0.34), '#FFFFFF'); B.add(G.sph, m(k * 0.28, 0.96, o.hz * 0.5 + 0.13, 0.17), INK); }); M.add(G.box, m(o.x, 0.03, o.z, (o.ax + o.hx) * 2, 0.05, 0.16), INK); }
      grp().add(B.mesh()); g.position.set(o.x, 0, o.z);
    } else if (o.t === 'aimant') {
      var c = o.f > 0 ? '#FF4F5E' : '#38B6FF'; B = v.merger(); B.add(G.cyl10, m(0, 0.12, 0, 0.75, 0.24, 0.75), '#3A2F7A'); for (i = 0; i <= 8; i++) { a = Math.PI + i * Math.PI / 8; B.add(G.sph, m(Math.cos(a) * 0.42, 0.95 + Math.sin(a) * 0.42, 0, 0.36), c); } [-1, 1].forEach(function (k) { B.add(G.cyl10, m(k * 0.42, 1.12, 0, 0.34, 0.36, 0.34), c); B.add(G.cyl10, m(k * 0.42, 1.36, 0, 0.35, 0.2, 0.35), '#F2F4FF'); });
      grp().add(B.mesh()); g.position.set(o.x, y, o.z);
      for (i = 0; i < 3; i++) { var rm = new T.Mesh(W.ringG, new T.MeshBasicMaterial({ color: new T.Color(c), transparent: true, opacity: 0.4, depthWrite: false })); rm.rotation.x = -Math.PI / 2; rm.position.set(o.x, y + 0.03, o.z); W.own.push(rm.material); W.g.add(rm); W.rings.push({ m: rm, o: o, k: i / 3 }); }
    } else if (o.t === 'vent') {
      var fx = o.ax > 0 ? o.x0 - 0.75 : o.x1 + 0.75, fz = (o.z0 + o.z1) / 2, R = 1.05; M.add(G.box, m(fx, -0.3, fz, 0.5, 1.9, 0.6), '#5B50B8'); 
      B = v.merger(); for (i = 0; i < 14; i++) { a = i / 14 * Math.PI * 2; M.add(G.box, m(fx, 0.95 + Math.cos(a) * R, fz + Math.sin(a) * R, 0.4, 0.22, 0.52, a, 0, 0), i % 2 ? '#FFC928' : '#FFFFFF'); }
      for (i = 0; i < 4; i++) { a = i * Math.PI / 2; B.add(G.box, m(0, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.1, 0.92, 0.42, a, 0.5, 0), '#5FE3D8'); } B.add(G.sph, m(0, 0, 0, 0.4), S.a1);
      grp().add(B.mesh()); g.position.set(fx, 0.95, fz);
      W.zones.push({ o: o });
    } else if (o.t === 'ressort') {
      B = v.merger(); B.add(G.box, m(0, 0.14, 0, o.hx * 2, 0.1, o.hz * 2), '#FFFFFF', S.a1); for (i = 0; i < 7; i++) B.add(G.box, m(-o.hx + (i + 0.5) * o.hx * 2 / 7, 0.2, 0, o.hx / 7, 0.03, o.hz * 2), S.a1); for (i = -2; i <= 2; i++) B.add(G.cyl10, m(i * o.hx * 0.42, 0.06, 0, 0.3, 0.14, 0.3), INK);
      grp().add(B.mesh()); g.position.set(o.x, y, o.z);
      [-1, 1].forEach(function (k) { M.add(G.cyl10, m(o.x + k * (o.hx + 0.4), y + 0.45, o.z, 0.6, 0.9, 0.6), '#B8703A'); M.add(G.cyl10, m(o.x + k * (o.hx + 0.4), y + 0.25, o.z, 0.64, 0.1, 0.64), INK); M.add(G.cyl10, m(o.x + k * (o.hx + 0.4), y + 0.65, o.z, 0.64, 0.1, 0.64), INK); });
    } else if (o.t === 'canon') {
      M.add(G.cyl10, m(o.x, y + 0.03, o.z, o.r * 2.3, 0.06, o.r * 2.3), '#FFD23F'); M.add(G.cyl10, m(o.x, y + 0.05, o.z, o.r * 1.7, 0.06, o.r * 1.7), INK);
      B = v.merger(); B.add(G.cyl10, m(0, 0.62, -0.25, 0.95, 1.5, 0.95, -0.75, 0, 0), '#2F2A55'); B.add(G.cyl10, m(0, 1.08, -0.68, 1.15, 0.24, 1.15, -0.75, 0, 0), S.a1); B.add(G.cyl10, m(0, 0.3, 0.08, 1.05, 0.18, 1.05, -0.75, 0, 0), '#FFD23F'); B.add(G.cyl10, m(0, 1.17, -0.76, 0.72, 0.1, 0.72, -0.75, 0, 0), '#0E0A22'); [-1, 1].forEach(function (k) { B.add(G.cyl10, m(k * 0.6, 0.38, 0, 0.76, 0.18, 0.76, 0, 0, Math.PI / 2), '#C98650'); B.add(G.cyl10, m(k * 0.7, 0.38, 0, 0.26, 0.1, 0.26, 0, 0, Math.PI / 2), '#FFD23F'); });
      grp().add(B.mesh()); g.position.set(o.x, y + 0.06, o.z - 0.55);
      var tm = new T.Mesh(W.ringG, new T.MeshBasicMaterial({ color: new T.Color(S.a1), transparent: true, opacity: 0.9, depthWrite: false })); tm.rotation.x = -Math.PI / 2; tm.scale.set(0.7, 0.7, 1); W.own.push(tm.material); W.g.add(tm); W.obj.push({ o: o, g: tm, t: 'cible' });
    } else if (o.t === 'taupe') {
      var col = COLS[W.nt++ % 3]; [[o.x, o.z, o.r], [o.ex[0], o.ex[1], 0.42]].forEach(function (h, j) {
        for (i = 0; i < 12; i++) { a = i / 12 * Math.PI * 2; if (j === 0 && Math.cos(a) > 0.2) continue; if (j === 1 && Math.sin(a) * o.v[0] + Math.cos(a) * o.v[1] > 2) continue; M.add(G.dode, m(h[0] + Math.sin(a) * h[2] * 1.18, y + 0.12, h[1] + Math.cos(a) * h[2] * 1.18, 0.42, 0.38, 0.42, i, i, 0), i % 2 ? '#8A5A34' : '#A06A3E'); }
        M.add(G.cyl10, m(h[0], y + 0.016, h[1], h[2] * 2.7, 0.02, h[2] * 2.7), col); M.add(G.cyl10, m(h[0], y + 0.03, h[1], h[2] * 1.8, 0.02, h[2] * 1.8), '#120D24');
      });
      B = v.merger(); B.add(G.sph, m(0, 0.15, 0, 0.62, 0.8, 0.55), '#6B4B63'); B.add(G.sph, m(0, 0.22, 0.27, 0.2), '#FF8FB0'); [-1, 1].forEach(function (k) { B.add(G.sph, m(k * 0.14, 0.38, 0.22, 0.14), '#FFFFFF'); B.add(G.sph, m(k * 0.14, 0.38, 0.28, 0.07), INK); }); B.add(G.cone8, m(0, 0.62, 0, 0.5, 0.32, 0.5), col);
      grp().add(B.mesh()); g.position.set(o.x, y, o.z - o.r * 1.15);
    } else if (o.t === 'portail') {
      var pc = PCOL[o.c || 0]; B = v.merger(); for (i = 0; i < 18; i++) { a = i / 18 * Math.PI * 2; B.add(G.box, m(Math.sin(a) * o.hw, 0.82 + Math.cos(a) * 0.85, 0, 0.36, 0.2, 0.3, 0, 0, -a), i % 3 ? pc : '#FFFFFF'); }
      grp().add(B.mesh()); var dm = new T.MeshBasicMaterial({ map: W.swirl, color: new T.Color(pc), transparent: true, opacity: 0.85, side: T.DoubleSide }), dk = new T.Mesh(new T.CircleGeometry(o.hw * 0.95, 24), dm); dk.position.y = 0.82; g.add(dk); W.own.push(dm); g.userData.d = dk; g.position.set(o.x, y, o.z);
      // sortie : même anneau, couché
      var C2 = v.merger(); for (i = 0; i < 14; i++) { a = i / 14 * Math.PI * 2; C2.add(G.box, m(Math.sin(a) * 0.62, 0.06, Math.cos(a) * 0.62, 0.32, 0.12, 0.18, 0, a, 0), i % 3 ? pc : '#FFFFFF'); } var e = new T.Group(), dd = new T.Mesh(new T.CircleGeometry(0.58, 24), dm); dd.rotation.x = -Math.PI / 2; dd.position.y = 0.03; e.add(C2.mesh()); e.add(dd); e.position.set(o.ex[0], o.ey, o.ex[1]); W.g.add(e); W.obj.push({ o: o, g: e, d: dd, t: 'sortie' });
    } else if (o.t === 'loop') {
      var LR = K().LR + 0.12, N = 36, pr = null;
      for (i = 0; i <= N; i++) { a = i / N * Math.PI * 2; var zz = o.z + (o.z1 - o.z) * i / N - Math.sin(a) * LR, yy = y + LR - Math.cos(a) * LR - 0.1, xx = o.x + (i / N - 0.5) * 0.001; if (pr) { var cc = i % 4 < 2 ? S.a1 : '#FFFFFF', w2 = 0.62; quad(M, [pr[0] - w2, pr[1], pr[2]], [pr[0] + w2, pr[1], pr[2]], [xx + w2, yy, zz], [xx - w2, yy, zz], cc, 0.98); [-1, 1].forEach(function (k) { M.add(G.box, m((pr[0] + xx) / 2 + k * (w2 + 0.06), (pr[1] + yy) / 2, (pr[2] + zz) / 2, 0.14, 0.3, 0.32, Math.atan2(-(yy - pr[1]), zz - pr[2]), 0, 0), S.a2); }); } pr = [xx, yy, zz]; }
      [-1, 1].forEach(function (k) { M.add(G.box, m(o.x + k * 1.5, 0.6, (o.z + o.z1) / 2, 0.22, 3.6, 0.22), '#5B50B8'); M.add(G.sph, m(o.x + k * 1.5, 2.5, (o.z + o.z1) / 2, 0.44), '#FFC928'); });
    }
    if (g) W.obj.push({ o: o, g: g, t: o.t, pop: 0 });
  }

  function buildHole(s) {
    var v = V.view, T = v.THREE, C = K(), H = C.hole(s.id), th = C.OF[s.id], S = STY[th], G = v.geo, m = v.m4, W = V.W;
    if (W) dropHole();
    W = V.W = { key: s.h + s.id, H: H, S: S, th: th, M0: C.mods(s.sp), g: new T.Group(), own: [], obj: [], rings: [], zones: [], chev: [], raft: [], nt: 0, halo: v.mat('#000000') };
    v.scene.add(W.g); v.scene.fog.color.set(S.sky[1]); v.root.style.background = 'linear-gradient(180deg,' + S.sky[0] + ',' + S.sky[1] + ' 60%)';
    W.ringG = new T.RingGeometry(0.86, 1, 40); W.own.push(W.ringG);
    W.swirl = v.canvasTex(128, 128, function (c) { c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(64, 64, 64, 0, 7); c.fill(); c.strokeStyle = 'rgba(30,26,58,.75)'; c.lineWidth = 9; for (var k = 0; k < 3; k++) { c.beginPath(); for (var i = 0; i < 30; i++) { var r = i * 2.1, a = i * 0.22 + k * 2.094; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.stroke(); } }); W.own.push(W.swirl);
    var M = v.merger(), E = [];
    H.fl.forEach(function (f) {
      if (f.mv) { var mm = v.merger(), e2 = [], g = new T.Group(); floorMesh(mm, H, f, S, e2, 0); [-1, 1].forEach(function (k) { mm.add(G.cyl10, m(f.cx + k * 1.35, -0.45, f.cz, 0.6, 2.9, 0.6, Math.PI / 2, 0, 0), S.a2); }); g.add(mm.mesh(V.dbl)); g.add(lines(T, e2)); W.g.add(g); W.raft.push({ f: f, g: g }); }
      else { floorMesh(M, H, f, S, E, 0); M.add(G.box, m(f.cx, -900, f.cz, 0.01), '#fff'); }
      if (f.k === 'belt') { var x0 = f.p[0][0], x1 = f.p[1][0], z0 = f.p[0][1], z1 = f.p[2][1]; for (var q = 0; q < Math.floor((z1 - z0) / 1); q++) W.chev.push({ x: (x0 + x1) / 2, z0: z0, L: z1 - z0, k: q, n: Math.floor(z1 - z0), v: f.bz }); }
    });
    H.bo.forEach(function (b) { [0.35, 0.65, 1].forEach(function (q) { var pr = null; for (var k = 0; k <= 32; k++) { var a = k / 32 * Math.PI * 2, x = b.x + Math.sin(a) * b.r * q, z = b.z + Math.cos(a) * b.r * q, y = C.topY(H, x, z, 0.001); if (y !== null && pr) E.push(pr[0], pr[1], pr[2], x, y + 0.02, z); pr = y === null ? null : [x, y + 0.02, z]; } }); });
    // écume au ras de l'eau
    H.fl.forEach(function (f) { if (f.mv) return; var pts = f.e.map(function (e, i) { var p = f.e[(i + f.e.length - 1) % f.e.length], nx = e[2] + p[2], nz = e[3] + p[3]; return [e[0] + nx * 0.34, WY + 0.02, e[1] + nz * 0.34]; }); for (var i = 1; i + 1 < pts.length; i++) tri(M, pts[0], pts[i], pts[i + 1], S.fo, 1); });
    H.sg.forEach(function (w, i) {
      var inner = w.w; prism(M, w.x0, w.z0, w.y0, w.x1, w.z1, w.y1, 0.26, 0.42, inner ? S.a2 : S.r1, inner ? P3().shade(S.a2, -0.2) : S.r2);
      [[w.x0, w.z0, w.y0], [w.x1, w.z1, w.y1]].forEach(function (p) { M.add(G.cyl6, m(p[0], p[2] + 0.24, p[1], 0.2, 0.52, 0.2), inner ? S.a1 : S.r1, inner ? S.a1 : S.r2); }); void i;
    });
    H.ob.forEach(function (o) { buildObj(v, W, H, S, o, M); });
    // tapis de départ
    M.add(G.box, m(0, 0.012, 0.9, 2.7, 0.02, 1.5), '#FFFFFF'); M.add(G.box, m(0, 0.02, 0.9, 2.5, 0.02, 1.3), S.a1);
    // décor autour
    var rnd = P3().rng(77 + s.h * 13 + s.id.length * 7), bb = H.bb, list = PROPS[th];
    for (var i = 0, n = 0; i < 200 && n < 26; i++) {
      var x = (rnd() - 0.5) * 34, z = bb[1] - 7 + rnd() * (bb[3] - bb[1] + 9), sc = 0.75 + rnd() * 0.6, gap = 1.5 + sc;
      if (H.fl.some(function (f) { var ax = f.mv ? f.mv.ax : 0; return f.p.reduce(function (mn, p) { return Math.min(mn, p[0]); }, 99) - gap - ax < x && f.p.reduce(function (mx, p) { return Math.max(mx, p[0]); }, -99) + gap + ax > x && f.p[0][1] < 1e9 && f.p.reduce(function (mn, p) { return Math.min(mn, p[1]); }, 99) - gap < z && f.p.reduce(function (mx, p) { return Math.max(mx, p[1]); }, -99) + gap + (sc > 0.9 ? 1.2 : 0) > z; })) continue;
      if (H.ob.some(function (o) { return o.t === 'vent' && z > o.z0 - 1 && z < o.z1 + 1.5 && Math.abs(x) < 8 && (x < 0) === (o.ax > 0); })) continue;
      if ((W.pp = W.pp || []).some(function (p) { return Math.hypot(p[0] - x, p[1] - z) < 2.9; })) continue;
      W.pp.push([x, z]); list[n % list.length](M, G, m, x, z, sc, S); n++;
    }
    W.g.add(M.mesh(V.dbl)); W.g.add(lines(T, E));
    flag(v, W, H, S);
    // chevrons des tapis roulants
    if (W.chev.length) { var cg = v.merger(); cg.add(G.box, m(-0.28, 0, 0, 0.75, 0.03, 0.2, 0, -0.7, 0), '#fff'); cg.add(G.box, m(0.28, 0, 0, 0.75, 0.03, 0.2, 0, 0.7, 0), '#fff'); W.cim = new T.InstancedMesh(cg.geometry(), new T.MeshBasicMaterial({ color: new T.Color(S.a2) }), W.chev.length); W.cim.frustumCulled = false; W.own.push(W.cim.material); W.g.add(W.cim); }
    // eau
    V.seaTex.needsUpdate = true; V.sea.material.color.set(S.w1); V.sea2.material.color.set(S.w2);
    V.camI = false; V.av = {};
  }
  function lines(T, E) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(E, 3)); return new T.LineSegments(g, V.ink); }
  function dropHole() {
    var W = V.W, G = V.view.geo, shared = {}; Object.keys(G).forEach(function (k) { shared[G[k].uuid] = 1; });
    V.view.scene.remove(W.g); W.g.traverse(function (o) { if (o.geometry && !shared[o.geometry.uuid]) o.geometry.dispose(); }); W.own.forEach(function (o) { o.dispose(); }); V.W = null;
  }

  /* ================================ animation ================================ */
  function animWorld(dt, t) {
    var W = V.W, C = K(), H = W.H, v = V.view, Q = V.o3;
    W.cup.position.set(C.cupAt(H, t), cupY(H, t), H.cup.z);
    if (W.bug) { var dx = Math.cos((t / H.cup.T + (H.cup.ph || 0)) * 6.283); W.bug.scale.x = dx < 0 ? -1 : 1; W.bug.position.y = Math.abs(Math.sin(t * 5)) * 0.05; }
    var fp = W.flag.geometry.attributes.position; for (var i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(t * 6 - fp.getX(i) * 4) * 0.12 * fp.getX(i)); fp.needsUpdate = true;
    W.raft.forEach(function (r) { r.g.position.x = C.flOff(r.f, t); r.g.position.y = Math.sin(t * 2 + r.f.i) * 0.02; });
    W.obj.forEach(function (e) {
      var o = e.o, g = e.g, k; if (e.pop > 0) e.pop = Math.max(0, e.pop - dt * 3);
      if (e.t === 'champi') { k = Math.sin(e.pop * 12) * e.pop * 0.35; g.scale.set(1 + k, 1 - k, 1 + k); }
      else if (e.t === 'moulin') g.rotation.z = o.w * t;
      else if (e.t === 'bar') g.rotation.y = o.w * t;
      else if (e.t === 'bloc') g.position.x = C.blocX(o, t);
      else if (e.t === 'aimant') { g.rotation.y = Math.sin(t * 1.4 + o.i) * 0.5; g.position.y = o.y + Math.sin(t * 3 + o.i) * 0.05; }
      else if (e.t === 'vent') g.rotation.x += dt * (C.windOn(o, t) ? 22 : 2.5);
      else if (e.t === 'ressort') { g.position.y = o.y + Math.sin(e.pop * 14) * e.pop * 0.25; }
      else if (e.t === 'canon') { var to = C.canonTo(o, t); g.rotation.y = Math.atan2(-(to[0] - o.x), -(to[1] - o.z)); k = e.pop; g.scale.set(1 + k * 0.25, 1 - k * 0.2, 1 + k * 0.25); }
      else if (e.t === 'cible') { var c2 = C.canonTo(o, t); g.position.set(c2[0], o.ey + 0.04, c2[1]); k = 0.6 + 0.1 * Math.sin(t * 6); g.scale.set(k, k, 1); }
      else if (e.t === 'taupe') g.position.y = o.y - 0.12 + Math.max(0, Math.sin(t * 1.7 + o.i * 2)) * 0.18 + e.pop * 0.4;
      else if (e.t === 'portail') { g.position.x = C.portX(o, t); g.userData.d.rotation.z = -t * 3; }
      else if (e.t === 'sortie') e.d.rotation.z = t * 3;
    });
    W.rings.forEach(function (r) { var u = (t * 0.6 + r.k) % 1, q = r.o.f > 0 ? 1 - u : u; var s = 0.4 + q * (r.o.r - 0.4); r.m.scale.set(s, s, 1); r.m.material.opacity = 0.55 * Math.sin(u * Math.PI); });
    if (W.cim) { W.chev.forEach(function (c, j) { var u = ((c.k + 0.5 + (c.v * t) % c.n) % c.n + c.n) % c.n; Q.position.set(c.x, 0.03, c.z0 + u * c.L / c.n); Q.rotation.set(0, c.v > 0 ? 0 : Math.PI, 0); var e2 = Math.min(1, Math.min(u, c.n - u) * 3); Q.scale.set(e2, 1, e2); Q.updateMatrix(); W.cim.setMatrixAt(j, Q.matrix); }); W.cim.instanceMatrix.needsUpdate = true; }
    // vent : traits blancs
    var si = 0, im = V.wind; function streak(x, y, z, a, l) { if (si >= 40) return; Q.position.set(x, y, z); Q.rotation.set(0, a, 0); Q.scale.set(0.045, 0.03, l); Q.updateMatrix(); im.setMatrixAt(si++, Q.matrix); }
    W.zones.forEach(function (z) { var o = z.o; if (!C.windOn(o, t)) return; var w = o.x1 - o.x0 + 1; for (var n = 0; n < 9; n++) { var u = (t * 1.1 + n * 0.37) % 1; streak(o.ax > 0 ? o.x0 - 0.5 + u * w : o.x1 + 0.5 - u * w, 0.3 + (n % 3) * 0.3, o.z0 + ((n * 0.618) % 1) * (o.z1 - o.z0), Math.PI / 2, 1.1 * Math.sin(u * Math.PI)); } });
    if (W.M0.wx || W.M0.wz) { var a0 = Math.atan2(W.M0.wx, W.M0.wz), fx = V.cam.lx, fz = V.cam.lz; for (var j2 = 0; j2 < 12; j2++) { var u2 = (t * 0.5 + j2 * 0.29) % 1, off = ((j2 * 0.618) % 1 - 0.5) * 12; streak(fx + Math.sin(a0) * (u2 - 0.5) * 12 + Math.cos(a0) * off, 0.7 + (j2 % 3) * 0.3, fz + Math.cos(a0) * (u2 - 0.5) * 12 - Math.sin(a0) * off, a0, 1.5 * Math.sin(u2 * Math.PI)); } }
    im.count = si; im.instanceMatrix.needsUpdate = true;
    V.seaTex.offset.set(t * 0.012, t * 0.02); V.seaTex2.offset.set(-t * 0.016, t * 0.009);
    void v;
  }
  function cupY(H, t) { return K().topY(H, K().cupAt(H, t), H.cup.z, 0.05) || 0; }

  function ballMesh(pid) {
    var v = V.view, T = v.THREE, pl = V.ctx.player(pid) || { color: '#fff' }, col = pl.color || '#ffffff';
    var tx = v.canvasTex(128, 64, function (c, w, h) { c.fillStyle = '#FFFDF7'; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(0, h * 0.3, w, h * 0.4); c.fillStyle = INK; c.fillRect(0, h * 0.27, w, 3); c.fillRect(0, h * 0.7, w, 3); });
    var g = new T.Group(), b = new T.Mesh(V.bGeo, new T.MeshLambertMaterial({ map: tx, emissive: new T.Color(col), emissiveIntensity: 0.18 })), ol = new T.Mesh(V.bGeo, V.inkB); ol.scale.set(1.16, 1.16, 1.16); g.add(b); g.add(ol); v.scene.add(g);
    var club = v.merger(), m = v.m4, G = v.geo; club.add(G.cyl6, m(0, -0.48, 0, 0.03, 0.95, 0.03), '#D8DCF0'); club.add(G.cyl6, m(0, -0.12, 0, 0.05, 0.3, 0.05), INK); club.add(G.box, m(0, -0.93, 0, 0.3, 0.17, 0.12), col, col);
    var cg = new T.Group(), cm = club.mesh(); cg.add(cm); v.scene.add(cg);
    return { g: g, b: b, club: cg, cm: cm, sh: v.blob(0.62), px: null, sw: 0, a: Math.PI, ax: 0, az: 0, tex: tx, hid: 0, rot: 0 };
  }
  function freeBall(b) { var s = V.view.scene; s.remove(b.g); s.remove(b.club); s.remove(b.sh); b.tex.dispose(); b.b.material.dispose(); b.cm.geometry.dispose(); }

  function frame(dt, v, t) {
    if (!V || !V.snap || !V.view) return;
    var s = V.snap, C = K(); if (!V.W || V.W.key !== s.h + s.id) buildHole(s);
    var W = V.W, H = W.H, tt = V.ip.now(), keep = {}, me = V.ctx.me, i; dt = Math.min(dt, 0.1);
    animWorld(dt, tt);
    var mine = V.ip.get(me);
    s.P.forEach(function (e, idx) {
      var pid = e[0], o = V.ip.get(pid); if (!o) return; keep[pid] = 1;
      var b = V.balls[pid] || (V.balls[pid] = ballMesh(pid)), st = o.st;
      if (b.px === null) { b.px = o.x; b.pz = o.z; b.ax = o.x - 0.6; b.az = o.z; b.ay = o.y; }
      var dx = o.x - b.px, dz = o.z - b.pz, d = Math.hypot(dx, dz); b.px = o.x; b.pz = o.z;
      if (d > 1e-4 && d < 1.5) { V.ax.set(dz / d, 0, -dx / d); V.qt.setFromAxisAngle(V.ax, d / C.BR); b.b.quaternion.premultiply(V.qt); }
      var y = o.y + C.BR, sc = 1; if (st === 3) { b.hid += dt; y -= Math.min(0.75, b.hid * 2.4); if (b.hid > 0.6) sc = 0; } else b.hid = 0;
      if (st === 4) { sc = 0; } if (st === 2 && H.ob.some(function (q) { return (q.t === 'canon' || q.t === 'taupe') && (Math.hypot(q.x - o.x, q.z - o.z) < 0.6 || o.y < -0.3); })) sc = 0;
      b.g.visible = sc > 0; b.g.position.set(o.x, y, o.z);
      var gy = C.floorAt(H, o.x, o.z, o.y + 0.3, tt); b.sh.visible = sc > 0 && gy.f >= 0 && st !== 3; if (gy.f >= 0) { b.sh.position.set(o.x, gy.y + 0.02, o.z); var k = clamp(1 - (o.y - gy.y) * 0.25, 0.4, 1) * 0.62; b.sh.scale.set(k, 1, k); }
      // le joueur se tient à côté de sa balle, club en main
      var aim = pid === me && V.aim && V.aim.on && e[6] ? V.aim : null; if (aim) b.a = aim.a; b.sw = Math.max(0, b.sw - dt);
      var gx, gz, stand = st < 2 && (e[4] === 0 || e[6]); if (stand) V.av[pid] = 1;
      if (st === 3 || e[4] === 5) { var ang = idx * 0.785 + 0.4, hx = C.cupAt(H, tt); gx = hx + Math.sin(ang) * 1.5; gz = H.cup.z + Math.cos(ang) * 1.5; if (e[4] === 5) { gx = o.x + 0.6; gz = o.z; } }
      else { gx = o.x + Math.cos(b.a) * 0.62; gz = o.z - Math.sin(b.a) * 0.62; }
      var fx = gx - b.ax, fz = gz - b.az, fd = Math.hypot(fx, fz), mx = (aim ? 30 : 6.5) * dt; if (!aim && b.sw > 0.25) mx = 0; if (fd > 12) mx = 1e9; if (fd > mx) { fx *= mx / fd; fz *= mx / fd; } b.ax += fx; b.az += fz;
      var fy = C.topY(H, b.ax, b.az, 0.3); if (fy === null) fy = o.y > -0.5 ? Math.max(0, o.y) : 0; if (Math.abs(fy - o.y) > 1 && st === 1) fy = Math.max(fy, 0); b.ay += (fy - b.ay) * Math.min(1, dt * 10);
      var near = pid !== me && mine && Math.hypot(b.ax - mine.x, b.az - mine.z) < 1.5 && mine.st < 2, over = st === 3 || e[4] === 5;
      var face = fd > 0.25 && !aim ? Math.atan2(fx, fz) : over ? 0 : Math.atan2(o.x - b.ax, o.z - b.az);
      v.animAvatar(pid, { x: b.ax, y: b.ay, z: b.az, a: face, scale: 0.72, groundY: b.ay, win: st === 3, stun: e[4] === 5 || st === 4, hide: near }, dt);
      var show = !over && !near && st < 2 && fd < 0.4; b.club.visible = show; if (show) { b.club.position.set(o.x, o.y + 1, o.z); b.club.rotation.set(0, b.a, 0); b.cm.position.z = -0.2; var w = aim ? 0.25 + aim.p * 1.25 : b.sw > 0 ? (b.sw > 0.3 ? 1.2 : -Math.sin((0.3 - b.sw) / 0.3 * Math.PI) * 1.4) : 0.12; b.rot += (w - b.rot) * Math.min(1, dt * 28); b.cm.rotation.x = b.rot; }
    });
    v.prune(keep); Object.keys(V.balls).forEach(function (p) { if (!keep[p]) { freeBall(V.balls[p]); delete V.balls[p]; } });
    // anneau autour de ma balle quand je peux jouer
    var em = null; for (i = 0; i < s.P.length; i++) if (s.P[i][0] === me) em = s.P[i];
    var rdy = s.ph === 'jeu' && em && em[6] && mine; V.ring.visible = !!rdy; if (rdy) { var q = 0.42 + 0.06 * Math.sin(t * 6); V.ring.position.set(mine.x, mine.y + 0.03, mine.z); V.ring.scale.set(q, q, 1); }
    drawAim(rdy ? mine : null, tt); camera(dt, s, em, mine, tt);
  }

  /* ================================ visée ================================ */
  function drawAim(o, tt) {
    var A = V.aim, n = 0, C = K(), im = V.dots, Q = V.o3, W = V.W; V.band.visible = false;
    if (o && A && A.on) {
      var b = C.newBall(o.x, o.z, o.y); b.f = C.floorAt(W.H, b.x, b.z, b.y + 0.3, tt).f; b.gr = b.f >= 0; C.shoot(b, A.a, A.p);
      var L = 2.4 + A.p * 6.2, l = 0, last = 0, px = b.x, pz = b.z, T = tt + 0.25;
      V.tc.set(A.p < 0.5 ? P3().mix('#FFFFFF', '#FFC400', A.p * 2) : P3().mix('#FFD23F', '#FF3D4F', A.p * 2 - 1));
      for (var i = 0; i < 200 && l < L && n < 40; i++) {
        C.step(W.H, b, T, 1 / 100, W.M0, null); T += 0.01; if (b.st > 1) { if (b.st !== 2) break; if (W.H.ob[b.ri].t !== 'loop') break; }
        var d = Math.hypot(b.x - px, b.z - pz); if (d > 1.5) { last = l; } else l += d; px = b.x; pz = b.z;
        if (l - last >= 0.3) { last = l; var k = (1 - l / L * 0.65) * 0.2; Q.position.set(b.x, b.y + 0.08, b.z); Q.rotation.set(0, 0, 0); Q.scale.set(k, 0.04, k); Q.updateMatrix(); im.setMatrixAt(n, Q.matrix); im.setColorAt(n, V.tc); Q.position.y -= 0.03; Q.scale.set(k + 0.085, 0.03, k + 0.085); Q.updateMatrix(); V.dotsI.setMatrixAt(n++, Q.matrix); }
        if (b.st === 0 && i > 5) break;
      }
      var bl = 0.5 + A.p * 1.6; V.band.visible = true; V.band.position.set(o.x - Math.sin(A.a) * (0.25 + bl / 2), o.y + 0.06, o.z - Math.cos(A.a) * (0.25 + bl / 2)); V.band.rotation.y = A.a; V.band.scale.set(0.1 + A.p * 0.12, 0.03, bl); V.band.material.color.copy(V.tc);
    }
    V.dotsI.count = im.count = n; V.dotsI.instanceMatrix.needsUpdate = im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  function pull() { return clamp(Math.min(V.pad.clientWidth, V.pad.clientHeight) * 0.4, 110, 190); }
  function setAim(dx, dy) { // vecteur écran, du doigt au départ
    var d = Math.hypot(dx, dy), A = V.aim, dead = 20, was = A.on;
    A.on = d > dead; if (!A.on) { V.pw.classList.toggle('hide', !A.moved); if (A.moved) { V.pw.classList.add('no'); V.pwT.textContent = 'Relâche pour annuler'; } return; }
    A.moved = true; A.a = Math.atan2(-dx, -dy / 0.82); A.p = clamp((d - dead) / pull(), 0.03, 1);
    if (!was) { V.ctx.sfx('click'); hint(false); }
    V.pw.classList.remove('hide', 'no'); V.pwT.textContent = Math.round(A.p * 100) + ' %'; V.pwB.style.width = A.p * 100 + '%'; V.pwB.style.background = A.p < 0.5 ? '#FFD23F' : A.p < 0.8 ? '#FF9A2E' : '#FF3D4F';
  }
  function endAim(fire) {
    var A = V.aim; V.aim = null; V.pw.classList.add('hide'); if (!A) return;
    if (!fire || !A.on) return;
    var s = V.snap, e = mineE(); if (!s || s.ph !== 'jeu' || !e || e[4] === 3 || e[4] === 5 || V.ctx.spectating) return;
    if (!e[6] || V.sent === s.h + ':' + e[5]) { V.hud.note('Attends que ta balle s’arrête', 1300); return; }
    V.sent = s.h + ':' + e[5]; V.sentT = performance.now(); V.over = false;
    V.ctx.send({ t: 'tir', h: s.h, n: e[5], a: Math.round(A.a * 1e4) / 1e4, p: Math.round(A.p * 1e3) / 1e3 });
    swing(V.ctx.me, A.a); V.ctx.vibrate(20); hint(false);
  }
  function swing(pid, a) { var b = V.balls[pid]; if (b) { b.sw = 0.42; if (a != null) b.a = a; } }
  function mineE() { var s = V.snap, r = null; if (s) s.P.forEach(function (e) { if (e[0] === V.ctx.me) r = e; }); return r; }
  function bind() {
    var pad = V.pad;
    V.on = function (el, ev, fn) { el.addEventListener(ev, fn, { passive: false }); V.off.push(function () { el.removeEventListener(ev, fn); }); };
    V.on(pad, 'pointerdown', function (e) {
      e.preventDefault(); if (V.ptr != null) { V.ptr = null; endAim(false); V.hud.note('Coup annulé', 900); return; } // deuxième doigt : on annule
      var s = V.snap, m = mineE(); if (!s || s.ph !== 'jeu' || !m || V.ctx.spectating) return;
      if (m[4] === 3 || m[4] === 5) { V.watchI++; return; }
      if (e.button) return; V.ptr = e.pointerId; V.p0 = [e.clientX, e.clientY]; V.aim = { on: false, a: 0, p: 0, moved: false }; try { pad.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
    });
    V.on(pad, 'pointermove', function (e) { if (e.pointerId !== V.ptr || !V.aim) return; e.preventDefault(); setAim(e.clientX - V.p0[0], e.clientY - V.p0[1]); });
    V.on(pad, 'pointerup', function (e) { if (e.pointerId !== V.ptr) return; V.ptr = null; endAim(true); });
    V.on(pad, 'pointercancel', function (e) { if (e.pointerId !== V.ptr) return; V.ptr = null; endAim(false); });
    V.on(window, 'blur', function () { V.ptr = null; endAim(false); });
    V.on(window, 'keydown', function (e) { // clavier : flèches pour viser, Espace pour frapper, Échap pour annuler
      var k = e.key, m = mineE(); if (/INPUT|TEXTAREA/.test((e.target || {}).tagName) || !m || V.snap.ph !== 'jeu') return;
      if (k === 'Escape' && V.aim) { V.ptr = null; endAim(false); return; }
      if (k === 'v') { V.over = !V.over; return; }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(k) >= 0) { e.preventDefault(); if (V.ptr != null) return; var K2 = V.kb = V.kb || { a: Math.PI, p: 0.4 }; if (k === 'ArrowLeft') K2.a += 0.05; if (k === 'ArrowRight') K2.a -= 0.05; if (k === 'ArrowUp') K2.p = Math.min(1, K2.p + 0.03); if (k === 'ArrowDown') K2.p = Math.max(0.04, K2.p - 0.03); V.aim = V.aim || { on: false, moved: true }; var d = 20 + K2.p * pull(); setAim(-Math.sin(K2.a) * d, -Math.cos(K2.a) * d * 0.82); }
      if ((k === ' ' || k === 'Enter') && V.aim && V.ptr == null) { e.preventDefault(); endAim(true); }
    });
    V.on(V.ui, 'click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-k]') : null; if (!b) return; var k = b.getAttribute('data-k');
      if (k === 'vue') { V.over = !V.over; V.ctx.sfx('click'); return; }
      var now = performance.now(); if (now < (V.funT || 0)) return; V.funT = now + (k === 'vent' ? 5000 : 1250); b.classList.add('wait'); var tm = setTimeout(function () { b.classList.remove('wait'); }, k === 'vent' ? 5000 : 1250); V.timers.push(tm);
      V.ctx.send({ t: 'fun', h: V.snap.h, k: k, o: V.watch || null });
    });
  }

  /* ================================ caméra ================================ */
  function camera(dt, s, em, mine, tt) {
    var v = V.view, H = V.W.H, C = K(), c = V.cam, P = v.portrait, bb = H.bb, fx, fz, fy = 0, D = P ? 20 : 13.8, over = V.over && !V.aim, tgt = mine;
    var cx = C.cupAt(H, tt), done = !em || em[4] === 3 || em[4] === 5; V.watch = null;
    if (done && s.ph === 'jeu') { var L = s.P.filter(function (e) { return e[4] !== 3 && e[4] !== 5; }); if (L.length) { var w = L[V.watchI % L.length][0]; if (V.doneT > 1.8) { V.watch = w; tgt = V.ip.get(w); } } V.doneT = (V.doneT || 0) + dt; } else V.doneT = 0;
    if (s.ph === 'vue') { // on part du drapeau, puis on revient à la balle
      var u = clamp((C.VUE - s.left - (performance.now() - V.snapAt) / -1000 - 0.9) / 1.9, 0, 1); u = u * u * (3 - 2 * u); fx = cx * (1 - u); fz = (H.cup.z + 1) * (1 - u) + (P ? -3.4 : -0.5) * u; D *= 1 + 0.25 * Math.sin(u * Math.PI); if (!V.camI) { c.lx = fx; c.lz = fz; c.D = D; c.ly = 0; V.camI = true; }
    } else if (over || s.ph === 'carte' || s.ph === 'fin') { fx = (bb[0] + bb[2]) / 2; fz = (bb[1] + bb[3]) / 2 - (P ? 0.9 : 0.4); D = Math.max((bb[3] - bb[1]) * (P ? 1.2 : 1.6), (bb[2] - bb[0]) * (P ? 2.55 : 1)) + 3; }
    else if (tgt) {
      var dz = H.cup.z - tgt.z, dx = cx - tgt.x, d = Math.hypot(dx, dz) || 1, k = Math.min(1, (P ? 3.4 : 2.2) / d); fx = tgt.x * 0.8 + dx * k * 0.45; fz = tgt.z + (dz < 0 ? dz * k : dz * k * 0.6) + (P ? -0.9 : 1.1); fy = Math.max(0, tgt.y * 0.5);
      if (tgt.st === 3) { fx = cx; fz = H.cup.z; D *= 0.72; } if (V.aim && V.aim.on && !V.watch) { D *= 1 + V.aim.p * 0.1; }
    } else { fx = cx; fz = H.cup.z; }
    if (!V.camI) { c.lx = fx; c.lz = fz; c.D = D; c.ly = fy; V.camI = true; }
    var e = 1 - Math.exp(-dt * (s.ph === 'vue' ? 7 : 4.5)); c.lx += (fx - c.lx) * e; c.lz += (fz - c.lz) * e; c.ly += (fy - c.ly) * e; c.D += (D - c.D) * e;
    v.cam.look.set(c.lx, c.ly, c.lz); v.cam.pos.set(c.lx, c.ly + c.D * 0.85, c.lz + c.D * 0.53);
  }

  /* ================================ événements ================================ */
  function pname(p) { var q = V.ctx.player(p); return q ? q.name : 'Quelqu’un'; }
  function say(n, par) { var d = n - par; return n === 1 ? 'Trou en un !' : d <= -2 ? 'Incroyable !' : d === -1 ? 'Un sous le par !' : d === 0 ? 'Dans le par !' : n + ' coups'; }
  function playEv(e) {
    var v = V.view, ctx = V.ctx, ty = e[1], pid = e[2], x = e[3], z = e[4], val = e[5], me = pid === ctx.me; if (!v || !V.W) return;
    var S = V.W.S, H = V.W.H, y = K().topY(H, x, z, 0.3) || 0;
    function pop(t) { V.W.obj.forEach(function (o) { if (o.o.i === val && o.t === t) o.pop = 1; }); }
    function snd(n) { if (me || Math.random() < 0.35) ctx.sfx(n); }
    if (ty === 'tir') { if (!me) swing(pid, null); if (me) ctx.sfx('tap'); v.dust(x, y + 0.1, z, { count: 5 }); }
    else if (ty === 'mur') { if (me) ctx.sfx('click'); v.burst(x, y + 0.25, z, { color: ['#FFFFFF', S.a2], count: 5, speed: 2.5, size: 0.12, life: 0.35 }); }
    else if (ty === 'champi') { pop('champi'); snd('pop'); v.burst(x, y + 0.5, z, { color: [S.a1, '#FFFFFF'], count: 9, speed: 4, size: 0.16 }); if (me) { v.popText(x, y + 1.2, z, 'Boing !', S.a2, { size: 0.7 }); ctx.vibrate(15); } }
    else if (ty === 'ressort') { pop('ressort'); snd('pop'); if (me) v.popText(x, y + 1, z, 'Hop !', '#FFFFFF', { size: 0.7 }); }
    else if (ty === 'canon') { pop('canon'); snd('tick'); }
    else if (ty === 'feu') { pop('canon'); snd('boom'); v.burst(x, y + 1.2, z - 0.6, { color: ['#FFD23F', '#FF7A2E', '#FFFFFF'], count: 18, speed: 6, size: 0.25 }); v.dust(x, y + 1.1, z - 0.8, { count: 10 }); if (me) { v.shake(0.45); ctx.vibrate(50); } }
    else if (ty === 'taupe' || ty === 'sort') { pop('taupe'); snd('pop'); v.dust(x, y + 0.1, z, { count: 8, color: '#A06A3E' }); }
    else if (ty === 'portail') { snd('ding'); v.burst(x, y + 0.4, z, { color: ['#3DF0FF', '#FF9A2E', '#FFFFFF'], count: 14, speed: 4, size: 0.16 }); }
    else if (ty === 'loop') { snd('go'); if (me) v.popText(x, 3.4, z, 'Wouhou !', S.a2, { size: 0.9 }); }
    else if (ty === 'rate') { if (me) V.hud.note('Plus fort pour passer le looping !', 1700); }
    else if (ty === 'boing') { v.dust(x, y + 0.05, z, { count: 5 }); }
    else if (ty === 'choc') { ctx.sfx('click'); v.burst(x, y + 0.3, z, { color: ['#FFD23F', '#FFFFFF'], count: 8, speed: 3, size: 0.15 }); if (val > 4) v.popText(x, y + 1, z, 'Toc !', '#FFFFFF', { size: 0.6 }); }
    else if (ty === 'plouf') { snd('bad'); v.burst(x, WY + 0.2, z, { color: [S.w2, S.fo, '#FFFFFF'], count: 22, speed: 6, size: 0.22, gravity: 14 }); v.popText(x, 0.6, z, me && val ? 'Plouf ! +1' : 'Plouf !', S.fo, { size: 0.8 }); if (me) ctx.vibrate([20, 30, 20]); }
    else if (ty === 'trou') {
      v.confetti(x, y + 0.6, z, { count: val === 1 ? 60 : 26 });
      if (me) { ctx.sfx(val === 1 ? 'fanfare' : val <= H.par ? 'win' : 'ding'); ctx.vibrate([30, 30, 60]); V.hud.big(say(val, H.par), 1900, val === 1 ? 'go' : 'small'); }
      else if (val === 1) { ctx.sfx('fanfare'); V.hud.note('Trou en un pour ' + pname(pid) + ' !', 2300); } else ctx.sfx('ding');
    }
    else if (ty === 'rate_') { if (me) { ctx.sfx('bad'); V.hud.big('Raté !', 1500, 'bad'); } }
    else if (ty === 'conf') { v.confetti(x, y + 1.6, z, { count: 34 }); ctx.sfx('pop'); }
    else if (ty === 'bravo') { v.popText(x, y + 1.7, z, 'Bravo !', S.a2, { size: 0.9 }); clap(pid); }
    else if (ty === 'vent') { v.dust(x, y + 0.3, z, { count: 14, color: '#FFFFFF' }); v.popText(x, y + 1.3, z, 'Pffff…', '#FFFFFF', { size: 0.7 }); }
  }
  function clap(pid) { var c = V.chips[pid]; if (c) { c.classList.remove('clap'); void c.offsetWidth; c.classList.add('clap'); } V.ctx.sfx('tick'); }

  /* ================================ interface ================================ */
  function hint(on) { V.ui.querySelector('.gf-hint').classList.toggle('hide', !on); }
  function q(s) { return V.ui.querySelector(s); }
  function set(k, val, fn) { if (V.c[k] !== val) { V.c[k] = val; fn(val); } }
  function hud(s) {
    var C = K(), H = C.TROUS[s.id], me = mineE(), ctx = V.ctx, th = C.OF[s.id];
    set('hole', s.h + s.id, function () {
      q('.gf-hole').innerHTML = '<b>Trou ' + (s.h + 1) + '/' + s.n + '</b><span>Par ' + H.par + '</span>'; V.ui.setAttribute('data-th', th);
      q('.gf-card').innerHTML = '<em>' + esc(C.PARCOURS[th].n) + ' · trou ' + (s.h + 1) + '</em><h3>' + esc(H.n) + '</h3><p>Par ' + H.par + (s.sp ? '' : ' · ' + C.MAXC + ' coups au plus') + '</p>' + (s.sp ? '<div class="gf-sp"><b>' + esc(C.SURP[s.sp.id].n) + '</b> ' + esc(C.SURP[s.sp.id].d) + '</div>' : '');
      q('.gf-badge').textContent = s.sp ? C.SURP[s.sp.id].n : ''; q('.gf-badge').classList.toggle('hide', !s.sp); V.over = false; V.sent = null; V.watchI = 0;
    });
    set('ph', s.ph, function (p) { q('.gf-card').classList.toggle('hide', p !== 'vue'); if (p === 'jeu') { ctx.sfx('go'); if (s.h === 0) hint(true); } if (p !== 'jeu') { V.ptr = null; endAim(false); hint(false); } V.ui.classList.toggle('table', p === 'carte' || p === 'fin'); if (p === 'carte') ctx.sfx('ding'); if (p === 'fin') ctx.sfx('fanfare'); });
    var sec = Math.ceil(s.left); set('t', s.ph === 'jeu' ? sec : '', function (x) { var e = q('.gf-time'); e.textContent = x === '' ? '' : x + ' s'; e.classList.toggle('hide', x === ''); e.classList.toggle('hot', x !== '' && x <= 10); if (x !== '' && x <= 5 && x > 0) ctx.sfx('tick'); });
    var pk = s.P.map(function (e) { return e[0]; }).join(); set('pk', pk, function () {
      q('.gf-pl').innerHTML = ''; V.chips = {}; s.P.forEach(function (e) { var d = document.createElement('div'); d.className = 'gf-chip' + (e[0] === ctx.me ? ' me' : ''); d.innerHTML = ctx.avatar(e[0], 26) + '<b></b>'; q('.gf-pl').appendChild(d); V.chips[e[0]] = d; });
    });
    s.P.forEach(function (e) { set('c' + e[0], e[4] === 3 ? 'ok' + e[5] : e[4] === 5 ? 'ko' : e[5], function (x) { var d = V.chips[e[0]]; if (!d) return; d.classList.toggle('ok', e[4] === 3); d.classList.toggle('ko', e[4] === 5); d.querySelector('b').textContent = e[4] === 5 ? 'raté' : e[5]; void x; }); });
    if (me) { set('n', me[5], function (n) { if (n > 0) hint(false); q('.gf-coup b').textContent = n; q('.gf-coup').classList.toggle('last', n >= C.MAXC - 1); }); }
    var done = s.ph === 'jeu' && me && (me[4] === 3 || me[4] === 5) && s.P.some(function (e) { return e[4] !== 3 && e[4] !== 5; }); set('fun', !!done, function (x) { q('.gf-fun').classList.toggle('hide', !x); });
    set('w', done && V.watch ? V.watch : '', function (w) { q('.gf-watch').classList.toggle('hide', !w); if (w) q('.gf-watch').innerHTML = ctx.avatar(w, 26) + '<span>Tu regardes <b>' + esc(pname(w)) + '</b></span>'; });
    var ply = s.ph === 'jeu' && me && !done && me[4] !== 3 && me[4] !== 5; set('ply', !!ply, function (x) { q('.gf-coup').classList.toggle('hide', !x); });
    set('ov', V.over, function (x) { q('.gf-vue').classList.toggle('on', x); });
    if (s.ph === 'carte' || s.ph === 'fin') table(s);
    else set('tb', '', function () { q('.gf-tb').classList.add('hide'); });
  }
  function table(s) {
    set('tb', s.ph + s.h, function () {
      var C = K(), ctx = V.ctx, tot = {}, ids = s.P.map(function (e) { return e[0]; }), fin = s.ph === 'fin', i;
      ids.forEach(function (p) { tot[p] = s.sc[p].reduce(function (a, b) { return a + (b || 0); }, 0); }); ids.sort(function (a, b) { return tot[a] - tot[b]; });
      var hs = '', pr = '', pt = 0; for (i = 0; i <= s.h; i++) hs += '<th>' + (i + 1) + '</th>';
      var list = s.pr; for (i = 0; i <= s.h; i++) { pr += '<td>' + (list[i] || '·') + '</td>'; pt += list[i] || 0; }
      var rows = ids.map(function (p, r) {
        var rk = r && tot[p] === tot[ids[r - 1]] ? null : r + 1, t = ''; for (var j = 0; j <= s.h; j++) { var n = s.sc[p][j], pa = list[j]; t += '<td><i class="' + (n == null ? '' : n === 1 ? 'one' : n < pa ? 'lo' : n === pa ? '' : n >= C.RATE ? 'ko' : 'hi') + '">' + (n == null ? '·' : n) + '</i></td>'; }
        return '<tr class="' + (p === ctx.me ? 'me' : '') + '" style="animation-delay:' + r * 0.07 + 's"><td class="r">' + (rk || '=') + '</td><td class="n"><div>' + ctx.avatar(p, 26) + '<span>' + esc(p === ctx.me ? 'Toi' : pname(p)) + '</span></div></td>' + t + '<td class="t">' + tot[p] + '</td></tr>';
      }).join('');
      var ttl = fin ? (tot[ids[0]] === tot[ids[1]] ? 'Égalité en tête !' : (ids[0] === ctx.me ? 'Tu gagnes la partie !' : pname(ids[0]) + ' gagne !')) : C.TROUS[s.id].n;
      q('.gf-tb').innerHTML = '<h3>' + esc(ttl) + '</h3><table><thead><tr><th></th><th class="n">Trou</th>' + hs + '<th class="t">Total</th></tr><tr class="p"><td></td><td class="n">Par</td>' + pr + '<td class="t">' + pt + '</td></tr></thead><tbody>' + rows + '</tbody></table>' +
        (fin && s.aw && s.aw.length ? '<div class="gf-aw">' + s.aw.map(function (a) { return '<div>' + ctx.avatar(a[1], 28) + '<span><b>' + esc(a[0]) + '</b>' + esc(a[2]) + '</span></div>'; }).join('') + '</div>' : fin ? '' : '<p>Le moins de coups gagne. Prochain trou dans un instant…</p>');
      var t = q('.gf-tb'); t.className = 'gf-tb' + (s.h > 5 ? ' long' : ''); void t.offsetWidth; t.classList.add('in');
    });
  }

  /* ================================ montage ================================ */
  function mount(el, ctx) {
    var ui = document.createElement('div'); ui.className = 'gf-ui';
    ui.innerHTML = '<div class="gf-pad"></div><div class="gf-top"><div class="gf-hole"></div><div class="gf-badge hide"></div><div class="gf-time hide"></div></div><div class="gf-pl"></div><div class="gf-card hide"></div>' +
      '<div class="gf-pw hide"><i><u></u></i><b></b></div><div class="gf-hint hide"><svg viewBox="0 0 60 60" width="54" height="54"><circle cx="34" cy="14" r="8" fill="#FFFDF7" stroke="#1E1A3A" stroke-width="3"/><path d="M30 22 L18 42" stroke="#1E1A3A" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/><path class="h" d="M14 40 q-1 -5 3 -5 q3 0 4 5 l6 2 q4 2 3 7 l-2 6 h-11 l-6 -8 q-1 -4 3 -3z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/></svg><span>Pose le doigt, tire en arrière, relâche&nbsp;!</span></div>' +
      '<div class="gf-coup hide"><b>0</b><span>coups<br>sur ' + K().MAXC + '</span></div><button class="gf-vue" data-k="vue" aria-label="Voir tout le trou"><svg viewBox="0 0 32 32" width="30" height="30"><path d="M3 16 Q16 3 29 16 Q16 29 3 16Z" fill="#fff" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="16" cy="16" r="5" fill="#1E1A3A"/></svg></button>' +
      '<div class="gf-watch hide"></div><div class="gf-fun hide"><button data-k="conf">Confettis</button><button data-k="bravo">Applaudir</button><button data-k="vent">Souffler</button></div><div class="gf-tb hide"></div>';
    el.appendChild(ui);
    V = { el: el, ctx: ctx, ui: ui, pad: ui.querySelector('.gf-pad'), pw: ui.querySelector('.gf-pw'), pwT: ui.querySelector('.gf-pw b'), pwB: ui.querySelector('.gf-pw u'), ip: P3().interp({ jump: 2 }), snap: null, snapAt: 0, W: null, view: null, balls: {}, chips: {}, c: {}, off: [], timers: [], lastEv: null, aim: null, ptr: null, over: false, watchI: 0, watch: null, cam: { lx: 0, lz: 0, ly: 0, D: 18 }, camI: false, av: {} };
    V.hud = P3().hud(el, ctx); bind();
    V.h = P3().create(el, ctx, { frame: frame, bg: true, fog: [45, 90] });
    V.h.then(function (v) {
      if (!v || !V) return; var T = v.THREE; V.view = v; v.cam.mode = 'free';
      V.o3 = new T.Object3D(); V.ax = new T.Vector3(); V.qt = new T.Quaternion(); V.tc = new T.Color();
      V.ink = new T.LineBasicMaterial({ color: new T.Color(INK), transparent: true, opacity: 0.5 }); V.inkB = new T.MeshBasicMaterial({ color: new T.Color(INK), side: T.BackSide }); V.dbl = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      V.bGeo = new T.SphereGeometry(K().BR, 14, 10);
      v.scene.children.forEach(function (o) { if (o.isDirectionalLight) { o.intensity *= 0.9; o.position.set(-4, 12, 8); } });
      function wave(seed, n) { return v.canvasTex(256, 256, function (c) { var r = P3().rng(seed); c.clearRect(0, 0, 256, 256); c.strokeStyle = '#FFFFFF'; c.lineWidth = 5; c.lineCap = 'round'; for (var i = 0; i < n; i++) { var x = 20 + r() * 190, y = 14 + r() * 226, w = 16 + r() * 30; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 9, x + w, y); c.stroke(); } }); }
      function plane(y, tex, op) { var g = new T.PlaneGeometry(120, 120), mt = new T.MeshBasicMaterial(tex ? { map: tex, transparent: true, opacity: op, depthWrite: false } : {}), m = new T.Mesh(g, mt); m.rotation.x = -Math.PI / 2; m.position.set(0, y, -8); v.scene.add(m); return m; }
      V.seaTex = wave(5, 13); V.seaTex2 = wave(9, 9); [V.seaTex, V.seaTex2].forEach(function (x) { x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(18, 18); });
      V.sea = plane(WY - 0.08); V.sea2 = plane(WY - 0.05, V.seaTex, 1); V.sea3 = plane(WY - 0.03, V.seaTex2, 0.35); V.sea2.renderOrder = -2; V.sea3.renderOrder = -1;
      V.dots = new T.InstancedMesh(v.geo.cyl10, new T.MeshBasicMaterial({ color: 0xffffff }), 40); V.dots.count = 0; V.dots.frustumCulled = false; v.scene.add(V.dots);
      V.dotsI = new T.InstancedMesh(v.geo.cyl10, new T.MeshBasicMaterial({ color: new T.Color(INK) }), 40); V.dotsI.count = 0; V.dotsI.frustumCulled = false; v.scene.add(V.dotsI);
      V.wind = new T.InstancedMesh(v.geo.box, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }), 40); V.wind.count = 0; V.wind.frustumCulled = false; v.scene.add(V.wind);
      V.band = new T.Mesh(v.geo.box, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); V.band.visible = false; v.scene.add(V.band);
      V.ring = new T.Mesh(new T.RingGeometry(0.8, 1, 32), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })); V.ring.rotation.x = -Math.PI / 2; V.ring.visible = false; v.scene.add(V.ring);
    });
  }
  function render(s, ctx) {
    if (!V || !s || !s.P) return; V.ctx = ctx;
    if (V.snap && V.snap.h !== s.h) V.ip.reset();
    V.snap = s; V.snapAt = performance.now(); var m = {}; s.P.forEach(function (e) { m[e[0]] = { x: e[1], y: e[2], z: e[3], st: e[4] }; }); V.ip.push(s.T, m);
    if (V.sent && performance.now() - V.sentT > 900) { var e0 = mineE(); if (e0 && V.sent === s.h + ':' + e0[5]) V.sent = null; } // coup perdu en route : on peut retirer
    var last = V.lastEv; s.ev.forEach(function (e) { if (last === null || e[0] > last) { if (last !== null) { (function (ev) { V.timers.push(setTimeout(function () { if (V) playEv(ev); }, 90)); })(e); } } V.lastEv = Math.max(V.lastEv || 0, e[0]); }); if (V.lastEv === null) V.lastEv = 0;
    if (V.timers.length > 80) V.timers.splice(0, 40);
    hud(s);
  }
  function unmount() {
    if (!V) return; V.timers.forEach(clearTimeout); V.off.forEach(function (f) { f(); });
    if (V.view && V.W) dropHole(); if (V.view) Object.keys(V.balls).forEach(function (p) { freeBall(V.balls[p]); });
    V.h.dispose(); V.hud.dispose(); if (V.ui.parentNode) V.ui.parentNode.removeChild(V.ui); V = null;
  }
  global.GolfView = { mount: mount, render: render, unmount: unmount, STY: STY, _v: function () { return V; } };
})(typeof window !== 'undefined' ? window : globalThis);
