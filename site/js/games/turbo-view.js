/* Turbo Baston — monde 3D : quatre arènes à l'échelle d'un jouet, bolides, pièges, objets. three.js via Party3D.
 * Rien n'est exécuté au chargement : tout passe par TurboView.world(v, …), .car(v, …), .model(v, …). */
(function (global) {
  'use strict';
  var TV = global.TurboView = {}, INK = '#1E1A3A', PI = Math.PI;
  function TC() { return global.TurboCore; }
  function sh(c, f) { return global.Party3D.shade(c, f); }

  /* ------------------------------ ambiances ------------------------------ */
  TV.AMB = {
    chambre: { sky: ['#1D2B5E', '#31478C', '#5468B4'], fog: '#3B4F94', hemi: 0.8, sun: 0.5, out: '#8A5B3A', out2: '#7C5033', bord: ['#FF5A4E', '#FFD23F', '#3A86FF', '#2EC27E'], light: '#FFF3DC' },
    bain: { sky: ['#8FE3E8', '#C6F4F2', '#EFFFFB'], fog: '#CFF3F1', hemi: 0.72, sun: 0.36, out: '#8CC8D6', out2: '#79B7C7', bord: ['#FFFFFF', '#EAF7F8'], light: '#FFFFFF' },
    atelier: { sky: ['#3A2618', '#6B4326', '#A56A38'], fog: '#6E472A', hemi: 0.8, sun: 0.52, out: '#54361F', out2: '#472C19', bord: ['#F2B63A', '#2B2735'], light: '#FFE9C6' },
    flipper: { sky: ['#0E0826', '#23104F', '#4A1C86'], fog: '#241150', hemi: 0.92, sun: 0.4, out: '#170B36', out2: '#12082B', bord: ['#FF3D9A', '#33E6FF'], light: '#F3E6FF' }
  };

  /* ------------------------------ petits outils ------------------------------ */
  // b(forme, x, y, z, lx, ly, lz, couleur, rx, ry, rz) : lx, ly, lz = dimensions réelles
  function builder(v, M) {
    var G = v.geo; return function (k, x, y, z, sx, sy, sz, c, rx, ry, rz, side) { if (k === 'cyl6' || k === 'cyl24' || k === 'cone6') { sx /= 2; sz /= 2; } M.add(G[k], v.m4(x, y, z, sx, sy, sz, rx || 0, ry || 0, rz || 0), c, side); };
  }
  function ci(g, x, y, r, fill, lw, st) { g.beginPath(); g.arc(x, y, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = st || INK; g.stroke(); } }
  function re(g, x, y, w, h, a, fill, lw, st) { g.save(); g.translate(x, y); g.rotate(a || 0); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = st || INK; g.stroke(); } g.restore(); }
  function star(g, x, y, r, n, k, fill, a) { g.beginPath(); for (var i = 0; i < n * 2; i++) { var q = (a || 0) + i / n * PI, e = i % 2 ? r * k : r; g.lineTo(x + Math.sin(q) * e, y - Math.cos(q) * e); } g.closePath(); g.fillStyle = fill; g.fill(); }
  function hazard(g, x, y, r0, r1, a, b) { for (var i = 0; i < 24; i++) { g.beginPath(); g.arc(x, y, r1, i / 24 * PI * 2, (i + 1) / 24 * PI * 2); g.arc(x, y, r0, (i + 1) / 24 * PI * 2 + 0.12, i / 24 * PI * 2 + 0.12, true); g.closePath(); g.fillStyle = i % 2 ? a : b; g.fill(); } }

  /* ------------------------------ sols peints (unités du monde) ------------------------------ */
  var SOL = {
    chambre: function (g, A, k, R) {
      g.fillStyle = '#6CC76E'; g.fillRect(-A.hx, -A.hz, A.hx * 2, A.hz * 2);
      for (var i = 0; i < 90; i++) ci(g, (R() * 2 - 1) * A.hx, (R() * 2 - 1) * A.hz, 0.5 + R() * 0.9, i % 2 ? '#79D17A' : '#62BC66');
      ci(g, -11 * k, 2 * k, 4.2, '#4FB6EA', 0.35, '#F4E3B2'); ci(g, -9 * k, 3.4 * k, 2.6, '#4FB6EA'); g.beginPath(); g.moveTo(-13 * k, 2 * k); g.quadraticCurveTo(-11.5 * k, 1 * k, -10 * k, 2 * k); g.lineWidth = 0.25; g.strokeStyle = '#BFE9FB'; g.stroke();
      function route(w, c, d) { g.beginPath(); g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = c; g.setLineDash(d || []); var q = 16.8 * k, c2 = 6 * k; g.moveTo(-q + c2, -q); g.arcTo(q, -q, q, -q + c2, c2); g.arcTo(q, q, q - c2, q, c2); g.arcTo(-q, q, -q, q - c2, c2); g.arcTo(-q, -q, -q + c2, -q, c2); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(-6.3 * k, -q); g.lineTo(-6.3 * k, q); g.moveTo(6.3 * k, -q); g.lineTo(6.3 * k, q); g.stroke(); g.setLineDash([]); }
      route(5.6, '#F6F1E4'); route(5, '#5B6078'); route(0.32, '#FFE27A', [1.5, 1.2]);
      [[11.5, 1, '#FF7A6B', '#C9402F'], [12, -5, '#FFD98A', '#D08A2E'], [-11, -4.6, '#B9A2F2', '#6D4FC4'], [0, 7, '#FF9CC8', '#D1488A'], [0, -7, '#9FE0FF', '#2F7FC4']].forEach(function (h) { re(g, h[0] * k, h[1] * k, 3.6, 3, 0, h[2], 0.25); g.beginPath(); g.moveTo(h[0] * k - 1.8, h[1] * k); g.lineTo(h[0] * k + 1.8, h[1] * k); g.lineWidth = 0.25; g.strokeStyle = INK; g.stroke(); re(g, h[0] * k, h[1] * k - 0.75, 3.35, 1.3, 0, h[3]); });
      for (i = 0; i < 8; i++) { [[-1, -1], [1, 1], [1, -1], [-1, 1]].forEach(function (s) { if (i < 6) re(g, s[0] * 6.3 * k + (i - 2.5) * 0.75, s[1] * 13.2 * k, 0.42, 2, 0, '#FFFFFF'); }); }
      [[9, 13.5], [-13, 13], [13.5, -12.5], [-12, -13], [2.6, 13.6], [-2.5, -13.6]].forEach(function (t) { ci(g, t[0] * k, t[1] * k, 1.1, '#3E9E52', 0.22); ci(g, t[0] * k - 0.3, t[1] * k - 0.3, 0.5, '#58B867'); });
    },
    bain: function (g, A, k) {
      g.fillStyle = '#F4FFFF'; g.fillRect(-A.hx, -A.hz, A.hx * 2, A.hz * 2); var n = 0;
      for (var x = -A.hx; x < A.hx; x += 2.5) for (var z = -A.hz; z < A.hz; z += 2.5) { n++; g.fillStyle = (Math.round(x / 2.5) + Math.round(z / 2.5)) % 2 ? '#8ED6DD' : n % 11 === 0 ? '#FF9CC2' : '#B9E9EC'; g.fillRect(x + 0.07, z + 0.07, 2.36, 2.36); }
      g.lineWidth = 0.5; [9, 12.5, 16].forEach(function (r, i) { g.beginPath(); g.ellipse(0, 0, r * k * 1.25, r * k * 0.86, 0, 0, 7); g.strokeStyle = ['rgba(255,255,255,.55)', 'rgba(255,255,255,.4)', 'rgba(255,255,255,.28)'][i]; g.stroke(); });
      hazard(g, 0, 0, 2.7, 3.35, '#FF4F8B', '#FFFFFF');
    },
    atelier: function (g, A, k, R) {
      var i, z; for (z = -A.hz, i = 0; z < A.hz; z += 3, i++) { g.fillStyle = ['#D9A066', '#CF935A', '#E0AB73'][i % 3]; g.fillRect(-A.hx, z, A.hx * 2, 3); g.fillStyle = 'rgba(90,50,20,.45)'; g.fillRect(-A.hx, z, A.hx * 2, 0.12); g.fillRect(-A.hx + ((i * 11.3) % (A.hx * 2)), z, 0.14, 3); for (var q = 0; q < 5; q++) { g.fillStyle = 'rgba(120,70,30,.22)'; g.fillRect(-A.hx + R() * A.hx * 1.6, z + R() * 2.7, 3 + R() * 7, 0.1); } }
      re(g, 0, 0, 13.5 * k, 27 * k, 0, '#2F8F6E', 0.35, '#F3F0D8'); g.lineWidth = 0.07; g.strokeStyle = 'rgba(243,240,216,.5)'; for (i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(i * k, -13.4 * k); g.lineTo(i * k, 13.4 * k); g.stroke(); } for (i = -13; i <= 13; i++) { g.beginPath(); g.moveTo(-6.7 * k, i * k); g.lineTo(6.7 * k, i * k); g.stroke(); }
      g.lineWidth = 0.18; g.strokeStyle = 'rgba(40,36,70,.55)'; g.beginPath(); g.arc(12 * k, 6 * k, 3, 0.4, 4.6); g.stroke(); g.beginPath(); g.moveTo(-14 * k, 15 * k); g.lineTo(-8 * k, 17.4 * k); g.moveTo(-14 * k, 17.4 * k); g.lineTo(-8 * k, 15 * k); g.stroke();
      [[13, -7], [-13, 6.5], [7.5, 17]].forEach(function (p, j) { star(g, p[0] * k, p[1] * k, 1.7, 9, 0.62, ['rgba(255,90,54,.8)', 'rgba(58,134,255,.75)', 'rgba(255,210,63,.85)'][j], j); });
    },
    flipper: function (g, A, k) {
      var gr = g.createLinearGradient(0, -A.hz, 0, A.hz); gr.addColorStop(0, '#3B1A86'); gr.addColorStop(0.5, '#5B2AA8'); gr.addColorStop(1, '#251064'); g.fillStyle = gr; g.fillRect(-A.hx, -A.hz, A.hx * 2, A.hz * 2);
      for (var i = 0; i < 16; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 40, i / 16 * PI * 2, (i + 0.5) / 16 * PI * 2); g.closePath(); g.fillStyle = 'rgba(255,61,154,.2)'; g.fill(); }
      star(g, 0, 0, 8.4 * k, 8, 0.55, '#FF3D9A'); star(g, 0, 0, 7 * k, 8, 0.55, '#FFB02E'); ci(g, 0, 0, 4.2 * k, '#2B1470', 0.3, '#33E6FF');
      [[0, -11], [0, 11], [-9, 0], [9, 0]].forEach(function (b) { ci(g, b[0] * k, b[1] * k, 3.1, 'rgba(51,230,255,.25)', 0.25, '#33E6FF'); });
      for (i = 0; i < 26; i++) { var a = i / 26 * PI * 2; ci(g, Math.sin(a) * 14.2 * k, Math.cos(a) * 18 * k, 0.5, i % 2 ? '#FFE94A' : '#33E6FF', 0.12); }
      [[-13.5, 13.5], [13.5, -13.5]].forEach(function (p) { star(g, p[0] * k, p[1] * k, 2, 5, 0.45, '#FFE94A', 0.3); }); [[-4.5, -16], [4.5, 16]].forEach(function (p, j) { for (var q = 0; q < 3; q++) { g.beginPath(); g.moveTo(p[0] * k - 1.6, p[1] * k + q * 1.1); g.lineTo(p[0] * k, p[1] * k - 1.1 + q * 1.1); g.lineTo(p[0] * k + 1.6, p[1] * k + q * 1.1); g.lineWidth = 0.45; g.strokeStyle = j ? '#33E6FF' : '#FF3D9A'; g.stroke(); } });
    }
  };

  /* ------------------------------ géants autour de l'arène ------------------------------ */
  var DECOR = {
    chambre: function (b, A) {
      var X = A.hx, Z = A.hz; // lit, livres, ours, crayons
      b('box', 0, 6, -Z - 17, X * 2.6, 9, 15, '#E9EDF9', 0, 0, 0, '#5C78D6'); b('box', 0, 13, -Z - 25, X * 2.7, 20, 2, '#B87845'); [-0.6, 0.15].forEach(function (f, i) { b('box', f * X, 12.2, -Z - 20, 13, 3.4, 7, ['#FFD0E4', '#FFF1B8'][i], 0.25, 0.08 * (i ? 1 : -1), 0); });
      [['#FF5A4E', 9], ['#FFD23F', 8], ['#3A86FF', 8.4]].forEach(function (l, i) { b('box', X + 11, 1.2 + i * 2.4, -4 + i, 13, 2.2, l[1] + 3, l[0], 0, 0.3 - i * 0.22, 0, '#FFF6DC'); });
      var ox = -X - 11, oz = -7; b('sph', ox, 5, oz, 11, 11, 10, '#C98B4E'); b('sph', ox + 0.6, 12, oz, 8.5, 8, 8, '#D79A5C'); b('sph', ox + 3.6, 11, oz + 2.4, 3.8, 3, 3.8, '#F5D9AE'); b('sph', ox + 5, 11.7, oz + 3.3, 1.2, 1, 1.2, INK); [-1, 1].forEach(function (s) { b('sph', ox - 0.5 + s * 2.4, 15.4, oz - s * 2.4, 3.2, 3.2, 3.2, '#C98B4E'); b('sph', ox + 5.5, 2.2, oz + s * 4.4, 6, 4, 4, '#D79A5C'); b('sph', ox + 3.1 - s * 0.8, 13.2, oz + 2.2 + s * 1.2, 0.9, 1, 0.9, INK); });
      [['#2EC27E', -8, 0.5], ['#FF8A3D', 6, -0.35]].forEach(function (c) { var z = Z + 7; b('cyl6', c[1], 0.9, z, 1.9, 13, 1.9, c[0], 0, c[2], PI / 2); }); b('box', X + 9, 2.4, 14, 5, 5, 5, '#FF9CC8', 0, 0.5, 0); b('box', X + 9.4, 6.7, 14, 3.8, 3.8, 3.8, '#7ED9FF', 0, 0.2, 0);
    },
    bain: function (b, A) {
      var X = A.hx, Z = A.hz; b('cyl10', -5, 7, -Z - 6, 2.4, 14, 2.4, '#C9D3DD'); b('cyl10', 5, 7, -Z - 6, 2.4, 14, 2.4, '#C9D3DD'); b('box', 0, 11, -Z - 5, 5, 3, 6, '#DCE4EC'); b('cyl10', 0, 8.6, -Z - 1.4, 2.6, 4, 2.6, '#C9D3DD'); [[-5, '#FF5A6E'], [5, '#3AA0FF']].forEach(function (q) { b('box', q[0], 14.8, -Z - 6, 7, 1.2, 1.6, '#C9D3DD', 0, 0.4, 0); b('cyl10', q[0], 15.4, -Z - 6, 2, 0.7, 2, q[1]); });
      [[-X - 7, -8, '#FF7EB6', '#FFFFFF'], [-X - 8, 2, '#8D6BE8', '#FFE27A'], [X + 7, -6, '#2EC4B6', '#FFFFFF']].forEach(function (q) { b('cyl10', q[0], 6.5, q[1], 6, 13, 6, q[2]); b('cyl10', q[0], 6, q[1], 6.15, 5, 6.15, q[3]); b('cyl10', q[0], 14.4, q[1], 2.6, 3, 2.6, INK); });
      b('box', X + 9, 3, 9, 9, 6, 13, '#FFE27A', 0, 0.25, 0, '#F2B63A'); b('box', 0, 0.9, Z + 8, 24, 1.4, 6, '#FF9CC8', 0, 0.05, 0); b('box', -4, 1.2, Z + 8, 2, 1.6, 6.1, '#FFFFFF', 0, 0.05, 0);
    },
    atelier: function (b, A) {
      var X = A.hx, Z = A.hz; b('cyl10', -9, 2, -Z - 7, 3, 26, 3, '#E0A050', 0, 0, PI / 2 - 0.05); b('box', 6, 3.2, -Z - 7, 6, 5.6, 12, '#6A7287', 0, 0.02, 0); b('box', 6, 3.2, -Z - 0.9, 5, 4.6, 1.4, '#8B94AB');
      [['#FF5A36', -X - 7, -9], ['#3A86FF', -X - 8, 3]].forEach(function (q) { b('cyl10', q[1], 4, q[2], 8, 8, 8, '#DDE7EE'); b('cyl10', q[1], 3, q[2], 7.4, 5, 7.4, q[0]); b('cyl10', q[1], 8.7, q[2], 8.6, 1.4, 8.6, '#F2B63A'); });
      b('cyl6', X + 8, 3, -5, 4.6, 13, 4.6, '#FF5A36', PI / 2, 0, 0); b('cyl10', X + 8, 3, 7, 1.4, 14, 1.4, '#B9C2D3', PI / 2, 0, 0); b('box', X + 9, 5, -20, 12, 10, 8, '#E8482F', 0, 0.3, 0); b('box', X + 9, 11, -20, 7, 1.4, 1.6, '#2B2735', 0, 0.3, 0);
      for (var i = 0; i < 5; i++) { b('cyl6', -14 + i * 7, 0.6, Z + 5 + (i % 2) * 2.4, 3, 1.2, 3, i % 2 ? '#F2B63A' : '#B9C2D3', 0, i, 0); b('cyl10', -14 + i * 7, 1.3, Z + 5 + (i % 2) * 2.4, 1.4, 0.3, 1.4, INK); }
    },
    flipper: function (b, A) {
      var X = A.hx, Z = A.hz, c = ['#FF3D9A', '#33E6FF', '#FFE94A']; b('box', 0, 9, -Z - 9, X * 2.4, 19, 3, '#2B1470'); b('box', 0, 9, -Z - 7.4, X * 2.1, 14, 0.4, '#120A30'); for (var i = 0; i < 9; i++) { b('sph', (i - 4) * X * 0.26, 17.4, -Z - 7, 1.4, 1.4, 1.4, c[i % 3]); b('sph', (i - 4) * X * 0.26, 1.3, -Z - 7, 1.4, 1.4, 1.4, c[(i + 1) % 3]); }
      [-1, 1].forEach(function (s) { b('box', s * (X + 6), 3, 0, 3, 8, Z * 2 + 20, '#3B1A86', 0, 0, 0, '#2B1470'); for (var q = 0; q < 7; q++) b('sph', s * (X + 5), 7.4, (q - 3) * Z * 0.3, 1.2, 1.2, 1.2, c[q % 3]); b('box', s * 7, 1.6, Z + 6, 11, 2, 2.6, '#FFE94A', 0, -s * 0.35, 0); b('cyl10', s * 11.5, 1.6, Z + 4.4, 4, 2.4, 4, '#FF3D9A'); });
    }
  };
  function props(b, A) { // obstacles pleins
    A.box.forEach(function (q) {
      var x = q[0], z = q[1], w = q[2], d = q[3], a = q[4], h = q[5], k = q[6], c = Math.cos(a), s = Math.sin(a); function at(lx, lz) { return [x + lx * c + lz * s, z - lx * s + lz * c]; } function p(f, lx, y, lz, sx, sy, sz, col, rx, ry, rz, side) { var o = at(lx, lz); b(f, o[0], y, o[1], sx, sy, sz, col, rx || 0, a + (ry || 0), rz || 0, side); }
      if (k === 'cubes') { [[-1.25, -1.25, '#FF5A4E'], [1.25, -1.25, '#FFD23F'], [-1.25, 1.25, '#3A86FF'], [1.25, 1.25, '#2EC27E']].forEach(function (e) { p('box', e[0], 1.2, e[1], 2.42, 2.4, 2.42, e[2]); p('box', e[0] + (e[0] > 0 ? 1.22 : -1.22), 1.2, e[1], 0.06, 1.4, 1.4, '#FFF6DC'); p('box', e[0], 1.2, e[1] + (e[1] > 0 ? 1.22 : -1.22), 1.4, 1.4, 0.06, '#FFF6DC'); }); p('box', 0, 2.75, 0, 2.6, 0.9, 2.6, '#FF9CC8'); }
      else if (k === 'livres') { p('box', 0, 0.38, 0, w, 0.74, d, '#8D5BE0', 0, 0, 0, '#FFF6DC'); p('box', -w / 2, 0.38, 0, 0.16, 0.76, d + 0.02, '#8D5BE0'); p('box', 0.2, 1.12, 0, w - 0.7, 0.7, d - 0.3, '#FF8A3D', 0, 0.06, 0, '#FFF6DC'); p('box', 0.2, 1.49, 0, 2, 0.05, 1, '#FFF6DC', 0, 0.06, 0); }
      else if (k === 'crayon') { p('cyl6', -0.4, 0.55, 0, 1.1, w - 1.6, 1.1, '#FFD23F', 0, 0, PI / 2); p('cone6', w / 2 - 0.6, 0.55, 0, 1.1, 1.3, 1.1, '#F6D7A8', 0, 0, -PI / 2); p('box', -w / 2 + 0.3, 0.55, 0, 0.7, 0.95, 0.95, '#FF7EB6'); p('sph', w / 2, 0.55, 0, 0.35, 0.35, 0.35, INK); }
      else if (k === 'savon') { p('box', 0, 0.62, 0, w, 1.2, d, '#FFB3D1', 0, 0, 0, '#FF8FBC'); p('box', 0, 1.24, 0, w * 0.62, 0.08, d * 0.5, '#FFD6E6'); [[-1.5, 1.3, 0.4, 1], [1.2, 1.3, -0.5, 0.8], [2, 1.1, 0.8, 0.6]].forEach(function (e) { p('sph', e[0], e[1], e[2], e[3], e[3], e[3], '#FFFFFF'); }); }
      else if (k === 'outils') { p('box', 0, 0.85, 0, w, 1.7, d, '#E8482F', 0, 0, 0, '#C93A24'); p('box', 0, 1.76, 0, w * 0.96, 0.14, d * 0.9, '#FF6B4E'); p('box', 0, 2.15, 0, w * 0.55, 0.28, 0.4, INK); [-1, 1].forEach(function (e) { p('box', e * w * 0.27, 1.95, 0, 0.3, 0.5, 0.4, INK); p('box', e * w * 0.3, 1.1, d / 2 + 0.03, 0.7, 0.6, 0.1, '#F2B63A'); }); }
      else { p('box', 0, h / 2, 0, w, h, d, '#33E6FF', 0, 0, 0, '#1BA6C9'); p('box', 0, h + 0.08, 0, w + 0.1, 0.16, d * 0.5, '#FFFFFF'); [-1, 1].forEach(function (e) { p('sph', e * w * 0.5, h * 0.6, 0, d * 1.3, h * 1.3, d * 1.3, '#FF3D9A'); }); }
    });
    A.rond.forEach(function (q) {
      var x = q[0], z = q[1], r = q[2], k = q[4]; if (k === 'flacon') { b('cyl10', x, 1.6, z, r * 2, 3.2, r * 2, '#8D6BE8'); b('cyl10', x, 1.5, z, r * 2.06, 1.3, r * 2.06, '#FFF6DC'); b('cyl10', x, 3.5, z, r * 0.9, 0.7, r * 0.9, '#FFE27A'); }
      else if (k === 'gobelet') { b('cyl10', x, 1, z, r * 2, 2, r * 2, '#FF8FBC'); b('cyl10', x, 2.02, z, r * 1.7, 0.06, r * 1.7, INK); b('box', x + 0.2, 2.5, z, 0.3, 2.6, 0.3, '#3AA0FF', 0.2, 0, -0.25); }
      else if (k === 'pilier') { b('cyl24', x, 1.15, z, r * 2, 2.3, r * 2, '#4A5068'); b('cyl24', x, 0.35, z, r * 2.1, 0.3, r * 2.1, '#F2B63A'); b('cyl24', x, 1.9, z, r * 2.1, 0.3, r * 2.1, '#F2B63A'); }
      else { b('cyl10', x, 0.95, z, r * 2, 1.9, r * 2, '#FFFFFF'); b('cyl10', x, 1, z, r * 2.04, 1, r * 2.04, '#3A86FF'); b('cyl10', x, 1.95, z, r * 1.8, 0.08, r * 1.8, '#FF5A36'); b('box', x + 0.4, 2.5, z, 0.35, 2.4, 0.35, '#D9A066', 0.3, 0, -0.35); }
    });
  }

  /* ------------------------------ bolides ------------------------------ */
  function carParts(v, color, ch) {
    var c = color, d = sh(c, -0.25), l = sh(c, 0.3), body = v.merger(), b = builder(v, body), hood = v.merger(), h = builder(v, hood), rear = v.merger(), r = builder(v, rear), W = '#FFFFFF', w, wr;
    function roues(x, z1, z2, dia, ep) { [-1, 1].forEach(function (s) { [z1, z2].forEach(function (z) { b('cyl10', s * x, dia / 2, z, dia, ep, dia, '#2B2747', 0, 0, PI / 2); b('cyl10', s * (x + ep * 0.36), dia / 2, z, dia * 0.5, ep * 0.4, dia * 0.5, '#F4F1FF', 0, 0, PI / 2); }); }); }
    if (ch === 'puce') { // petite boule : ailes rondes et grosse clé dans le dos
      roues(0.78, 0.78, -0.78, 0.74, 0.42); b('box', 0, 0.55, 0, 1.36, 0.5, 2.3, c, 0, 0, 0, d); b('sph', 0, 0.72, 0.75, 1.4, 0.8, 1.3, c); b('box', 0, 0.82, -0.05, 1, 0.1, 0.9, INK);
      b('sph', -0.42, 0.72, 1.24, 0.42, 0.42, 0.3, '#FFF6C8'); b('sph', 0.42, 0.72, 1.24, 0.42, 0.42, 0.3, '#FFF6C8');
      h('sph', 0, 0.95, 0.72, 1.1, 0.42, 1, l); h('box', 0, 1.14, 0.72, 0.26, 0.05, 0.9, W); r('cyl10', 0, 1, -1.35, 0.16, 0.7, 0.16, '#C9D0DE', PI / 2, 0, 0); r('tor', -0.32, 1, -1.7, 0.62, 0.62, 0.5, '#FFD23F'); r('tor', 0.32, 1, -1.7, 0.62, 0.62, 0.5, '#FFD23F');
    } else if (ch === 'pickup') {
      roues(0.86, 0.86, -0.86, 0.96, 0.5); b('box', 0, 0.76, 0, 1.6, 0.56, 2.7, c, 0, 0, 0, d); b('box', 0, 1.06, -0.05, 1.1, 0.12, 0.95, INK); b('box', 0, 1.16, 0.56, 1.45, 0.42, 0.12, '#BFEFFF', -0.35); [-0.76, 0.76].forEach(function (x) { b('box', x, 1.16, -0.95, 0.14, 0.4, 1, d); b('box', x * 0.72, 0.84, 1.38, 0.32, 0.3, 0.1, '#FFF6C8'); });
      h('box', 0, 1.12, 0.98, 1.3, 0.22, 0.74, l, 0.08); h('cyl10', 0, 1.36, 0.98, 0.5, 0.34, 0.5, '#5E6880'); r('box', 0, 0.62, 1.56, 1.8, 0.4, 0.26, '#C9D0DE'); r('box', 0, 0.98, 1.56, 1.3, 0.12, 0.18, '#C9D0DE');
    } else { // buggy : arceau et aileron
      roues(0.84, 0.88, -0.84, 0.86, 0.46); b('box', 0, 0.62, 0, 1.2, 0.46, 2.6, c, 0, 0, 0, d); b('box', 0, 0.66, 1.05, 0.86, 0.34, 0.8, c, 0.12, 0, 0, d); b('box', 0, 0.88, -0.05, 0.96, 0.1, 0.95, INK); [-0.34, 0.34].forEach(function (x) { b('sph', x, 0.8, 1.42, 0.34, 0.34, 0.24, '#FFF6C8'); b('box', x * 1.75, 0.55, 0, 0.3, 0.3, 1.1, d); b('cyl10', x, 0.7, -1.42, 0.2, 0.4, 0.2, '#C9D0DE', PI / 2); });
      h('box', 0, 0.94, 0.9, 0.9, 0.12, 0.86, l, 0.1); h('box', 0, 1.01, 0.9, 0.26, 0.04, 0.86, W, 0.1); r('box', 0, 1.5, -1.15, 1.7, 0.1, 0.5, l, -0.12); [-0.5, 0.5].forEach(function (x) { r('box', x, 1.16, -1.1, 0.12, 0.66, 0.2, INK); });
    }
    void w; void wr; return { body: body, hood: hood, rear: rear };
  }
  // bolide complet : corps + capot + arrière (les deux derniers se décrochent avec les dégâts)
  TV.car = function (v, color, ch) {
    var q = carParts(v, color, ch), g = new v.THREE.Group(), o = { g: g, body: q.body.mesh(), hood: q.hood.mesh(), rear: q.rear.mesh() }; g.add(o.body, o.hood, o.rear); g.scale.setScalar(1.12);
    o.dispose = function () { o.body.geometry.dispose(); o.hood.geometry.dispose(); o.rear.geometry.dispose(); }; return o;
  };

  /* ------------------------------ objets ------------------------------ */
  var MOD = {
    capsule: function (b) { b('sph', 0, -0.05, 0, 1.72, 1.65, 1.72, '#FFFFFF'); b('sph', 0, 0.12, 0, 1.78, 1.6, 1.78, '#FF3D6E'); b('cyl6', 0, 0.9, 0, 0.8, 0.1, 0.8, '#E8FF3A'); b('cyl24', 0, -0.02, 0, 1.92, 0.2, 1.92, INK); b('box', 0, 0.55, 0.66, 0.5, 0.16, 0.16, INK, -0.5); },
    canard: function (b) { b('sph', 0, 0.55, 0, 1.3, 0.95, 1.6, '#FFD23F'); b('sph', 0, 1.25, 0.42, 0.95, 0.95, 0.95, '#FFE066'); b('box', 0, 1.15, 0.98, 0.5, 0.16, 0.4, '#FF7A2E'); [-0.26, 0.26].forEach(function (x) { b('sph', x, 1.4, 0.82, 0.17, 0.2, 0.14, INK); }); b('cone8', 0, 0.85, -0.8, 0.5, 0.6, 0.4, '#FFD23F', -0.9); b('cyl10', 0, 1.85, 0.4, 0.1, 0.4, 0.1, INK); b('sph', 0.05, 2.08, 0.4, 0.26, 0.26, 0.26, '#FF3D3D'); },
    gros: function (b) { b('sph', 0, 0.8, 0, 2.7, 1.8, 3.3, '#FFD23F'); b('sph', 0, 2.2, 0.85, 1.9, 1.8, 1.8, '#FFE066'); b('box', 0, 2, 1.95, 1, 0.3, 0.8, '#FF7A2E'); [-0.5, 0.5].forEach(function (x) { b('sph', x, 2.5, 1.62, 0.32, 0.4, 0.24, INK); b('sph', x * 2.6, 0.95, -0.2, 0.5, 1, 1.7, '#F5BC22'); }); b('cone8', 0, 1.5, -1.6, 1, 1.2, 0.8, '#FFD23F', -0.9); },
    slime: function (b) { b('cyl24', 0, 0.05, 0, 3.4, 0.1, 3.2, '#7BE04A'); b('cyl24', 1.1, 0.06, 0.9, 1.5, 0.12, 1.5, '#7BE04A'); b('cyl24', -1.2, 0.06, -0.8, 1.3, 0.12, 1.3, '#7BE04A'); b('sph', 0.3, 0.12, -0.3, 0.9, 0.5, 0.9, '#A8F57C'); b('sph', -0.7, 0.1, 0.5, 0.6, 0.35, 0.6, '#A8F57C'); },
    cle: function (b) { b('box', 0, 0, 0, 0.4, 1.3, 0.26, '#E9EEF7'); b('tor', 0, -0.85, 0, 0.9, 0.9, 1.1, '#E9EEF7'); b('box', -0.32, 0.95, 0, 0.26, 0.7, 0.28, '#E9EEF7', 0, 0, 0.25); b('box', 0.32, 0.95, 0, 0.26, 0.7, 0.28, '#E9EEF7', 0, 0, -0.25); b('box', 0, 0.6, 0, 0.8, 0.26, 0.28, '#E9EEF7'); b('box', 0, 0, 0.14, 0.24, 0.9, 0.04, '#2EE6A8'); },
    boulon: function (b) { b('cyl6', 0, 0, 0, 1.15, 0.42, 1.15, '#D5DEEC', 0, 0, 0, '#93A0B8'); b('cyl10', 0, 0.02, 0, 0.58, 0.46, 0.58, INK); },
    or: function (b) { b('cyl6', 0, 0, 0, 1.6, 0.6, 1.6, '#FFD23F', 0, 0, 0, '#E09A12'); b('cyl10', 0, 0.02, 0, 0.8, 0.64, 0.8, INK); },
    ventouse: function (b) { b('cyl10', 0, 0, 0, 0.16, 1.1, 0.16, '#3A86FF', PI / 2); b('cone8', 0, 0, 0.66, 0.6, 0.36, 0.6, '#FF5A36', -PI / 2); b('box', 0, 0, -0.5, 0.5, 0.05, 0.3, '#FFD23F'); },
    mousse: function (b) { b('ico1', 0, 0, 0, 0.95, 0.95, 0.95, '#FF8A3D'); b('ico1', 0.1, 0.12, 0.1, 0.85, 0.85, 0.85, '#FFB377'); },
    eau: function (b) { b('sph', 0, 0, 0, 1.1, 1.2, 1.1, '#3AA8FF'); b('cone8', 0, 0.68, 0, 0.36, 0.3, 0.36, '#2279C9', PI); b('sph', -0.2, 0.22, 0.32, 0.26, 0.3, 0.2, '#DDF3FF'); },
    drone: function (b) { b('cyl10', 0, 0, 0, 1.3, 0.34, 1.3, '#FFF6DC', 0, 0, 0, '#FF5A36'); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) { b('box', s[0] * 0.6, 0, s[1] * 0.6, 0.18, 0.14, 1.5, INK, 0, s[0] * s[1] * PI / 4, 0); b('cyl10', s[0] * 1.05, 0.14, s[1] * 1.05, 0.3, 0.3, 0.3, '#FF5A36'); }); b('sph', 0, -0.4, 0, 0.7, 0.7, 0.7, '#3AA8FF'); },
    helices: function (b) { [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) { b('cyl10', s[0] * 1.05, 0.34, s[1] * 1.05, 1.25, 0.03, 1.25, '#E6F4FF'); b('box', s[0] * 1.05, 0.36, s[1] * 1.05, 1.2, 0.04, 0.14, INK, 0, s[0], 0); }); },
    coffre: function (b) { b('sph', 0, 1.6, 0, 3, 2.5, 3.6, '#FF9CC8'); b('cyl10', 0, 1.5, 1.8, 1.3, 0.6, 1.1, '#FF7EB6', PI / 2); [-0.26, 0.26].forEach(function (x) { b('sph', x, 1.5, 2.12, 0.24, 0.34, 0.12, INK); b('sph', x * 2.6, 2.2, 1.42, 0.26, 0.32, 0.2, INK); b('cone8', x * 3, 2.95, 0.85, 0.75, 0.85, 0.5, '#FF7EB6', 0.2); [1, -1].forEach(function (z) { b('cyl10', x * 3, 0.4, z, 0.7, 0.9, 0.7, '#FF7EB6'); }); }); b('box', 0, 2.84, -0.1, 0.36, 0.14, 1.3, INK); },
    bumper: function (b) { b('cyl24', 0, 0.35, 0, 3.6, 0.7, 3.6, '#2B1470'); b('cyl24', 0, 0.95, 0, 3.1, 0.5, 3.1, '#FFFFFF'); b('cyl24', 0, 1.45, 0, 3.7, 0.5, 3.7, '#FF3D9A'); b('cyl24', 0, 1.74, 0, 2.5, 0.12, 2.5, '#FFE94A'); b('cyl24', 0, 1.82, 0, 1.3, 0.12, 1.3, '#FF3D9A'); },
    ressort: function (b) { b('cyl24', 0, 0.06, 0, 3.4, 0.12, 3.4, INK); [0.16, 0.34, 0.52].forEach(function (y, i) { b('tor', 0, y, 0, 2.2 - i * 0.2, 2.2 - i * 0.2, 1.2, '#C9D0DE', PI / 2); }); b('cyl24', 0, 0.74, 0, 2.7, 0.2, 2.7, '#33E6FF'); b('cone8', 0, 0.95, 0, 1.2, 0.3, 1.2, '#FFFFFF'); },
    tour: function (b) { b('cyl10', 0, 0.35, 0, 1.9, 0.7, 1.9, '#5E6880'); b('box', 0, 1.15, 0, 1.6, 1.1, 1.5, '#FF5A36', 0, 0, 0, '#D94423'); b('cyl10', 0, 1.15, 1.2, 0.72, 1.5, 0.72, '#FFD23F', PI / 2); b('cyl10', 0, 1.15, 1.96, 0.9, 0.24, 0.9, INK, PI / 2); [-0.42, 0.42].forEach(function (x) { b('sph', x, 1.82, 0.36, 0.5, 0.5, 0.5, '#FFFFFF'); b('sph', x, 1.84, 0.56, 0.24, 0.24, 0.2, INK); }); },
    presse: function (b, q) { var r = q || 2.5; b('cyl24', 0, 0.9, 0, r * 2, 1.8, r * 2, '#F2B63A', 0, 0, 0, '#D9962A'); b('cyl24', 0, 0.14, 0, r * 2.06, 0.3, r * 2.06, INK); b('cyl24', 0, 1.5, 0, r * 2.06, 0.3, r * 2.06, '#FF5A36'); b('cyl10', 0, 3, 0, 1.2, 2.4, 1.2, '#8B94AB'); b('cyl10', 0, 4.1, 0, 2, 0.5, 2, INK); },
    bras: function (b, q) { var l = q || 3.4; b('box', 0, 0.75, 0, 0.9, 0.6, l * 2, '#FFE94A', 0, 0, 0, '#E0B020'); [-1, 1].forEach(function (s) { b('cyl10', 0, 0.75, s * l, 1.2, 0.9, 1.2, '#FF3D9A'); }); b('cyl10', 0, 0.8, 0, 1.7, 1.6, 1.7, '#33E6FF'); b('cyl10', 0, 1.64, 0, 0.8, 0.12, 0.8, '#FFFFFF'); },
    fleche: function (b) { b('cone6', 0, 0, 0.75, 1.3, 1.3, 0.5, '#E8FF3A', PI / 2); b('box', 0, 0, -0.35, 0.5, 0.25, 1, '#E8FF3A'); },
    portail: function (b) { [-1, 1].forEach(function (s) { b('cyl10', s * 3.9, 2.1, 0, 0.6, 4.2, 0.6, '#FFFFFF', 0, 0, 0, '#E8FF3A'); b('cyl10', s * 3.9, 0.2, 0, 1.5, 0.4, 1.5, INK); b('box', s * 3.9, 2.4, 0, 0.66, 0.7, 0.66, '#FF5A36'); }); b('box', 0, 4.6, 0, 8.6, 1.3, 0.5, '#E8FF3A', 0, 0, 0, '#E8FF3A'); for (var i = 0; i < 7; i++) b('box', -3.6 + i * 1.2, 4.6, 0, 0.5, 1.32, 0.52, INK, 0, 0, -0.45); },
    fanion: function (b) { b('cyl10', 0, 0.8, 0, 0.18, 1.6, 0.18, '#FFFFFF'); b('box', 0.45, 1.4, 0, 0.9, 0.5, 0.06, '#FF5A36'); b('cyl10', 0, 0.08, 0, 0.7, 0.16, 0.7, INK); }
  };
  TV.geo = function (v, name, arg) { v._tb = v._tb || {}; var k = name + (arg || ''); if (!v._tb[k]) { var M = v.merger(); MOD[name](builder(v, M), arg); v._tb[k] = M.geometry(); } return v._tb[k]; };
  TV.model = function (v, name, arg) { return new v.THREE.Mesh(TV.geo(v, name, arg), v.vmat); };

  /* ------------------------------ arène ------------------------------ */
  TV.world = function (v, A) {
    var T = v.THREE, g = new T.Group(), AM = TV.AMB[A.id], geos = [], mats = [], texs = [], C = TC(), R = global.Party3D.rng(77), i, W = { g: g, A: AM }, X = A.hx, Z = A.hz, cu = A.cut;
    function mat(o, basic) { var m = basic ? new T.MeshBasicMaterial(o) : new T.MeshLambertMaterial(o); mats.push(m); return m; }
    function tex(w, h, f) { var t = v.canvasTex(w, h, f); texs.push(t); return t; }
    function mesh(ge, m, own) { if (own) geos.push(ge); var o = new T.Mesh(ge, m); g.add(o); return o; }
    // sol peint
    var oct = [[-X + cu, -Z], [X - cu, -Z], [X, -Z + cu], [X, Z - cu], [X - cu, Z], [-X + cu, Z], [-X, Z - cu], [-X, -Z + cu]], po = [], uv = [];
    for (i = 0; i < 8; i++) { var a = oct[i], b = oct[(i + 1) % 8];[[0, 0], b, a].forEach(function (p) { po.push(p[0], 0, p[1]); uv.push((p[0] + X) / (2 * X), 1 - (p[1] + Z) / (2 * Z)); }); }
    var fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(po, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); fg.computeVertexNormals();
    var sol = tex(1024, 1024, function (c) {
      c.translate(512, 512); c.scale(512 / X, 512 / Z); SOL[A.id](c, A, A.k, R);
      A.presse.forEach(function (q) { ci(c, q[0], q[1], q[2] + 0.9, '#3A3350'); hazard(c, q[0], q[1], q[2] + 0.15, q[2] + 0.9, '#FFD23F', INK); });
      A.trappe.forEach(function (q) { if (q[6] !== 'siphon') { ci(c, q[0], q[1], q[2] + 0.8, INK); hazard(c, q[0], q[1], q[2], q[2] + 0.75, A.id === 'flipper' ? '#FF3D9A' : '#FFD23F', INK); } });
    }); sol.anisotropy = 4; mesh(fg, mat({ map: sol }), true);
    // bordures, obstacles, décor géant : une seule géométrie fusionnée
    var M = v.merger(), B = builder(v, M), M2 = v.merger(), B2 = builder(v, M2);
    B2('box', 0, -1.4, 0, 260, 1, 260, AM.out); if (A.id !== 'flipper') for (i = -7; i <= 7; i++) B2('box', i * 16, -0.88, 0, 0.5, 0.06, 260, AM.out2);
    DECOR[A.id](B2, A);
    for (i = 0; i < 8; i++) {
      var p0 = oct[i], p1 = oct[(i + 1) % 8], dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), n = Math.max(1, Math.round(L / 3.2)), nx = -dz / L, nz = dx / L; // normale vers l'intérieur
      for (var j = 0; j < n; j++) { var f = (j + 0.5) / n, bx = p0[0] + dx * f - nx * 0.7, bz = p0[1] + dz * f - nz * 0.7, co = AM.bord[(i + j) % AM.bord.length];
        if (A.id === 'bain') { B('box', bx - nx * 0.5, 0.1, bz - nz * 0.5, 2.4, 2.6, L / n + 0.02, co, 0, yaw, 0, '#C9E6EA'); }
        else if (A.id === 'flipper') { B('box', bx, 0, bz, 1.4, 2.4, L / n + 0.02, '#2B1470', 0, yaw, 0); B('box', bx, 1.28, bz, 0.5, 0.24, L / n - 0.3, co, 0, yaw, 0); }
        else if (A.id === 'atelier') { B('box', bx, 0, bz, 1.4, 2.2, L / n + 0.02, co, 0, yaw, 0); B('cyl6', bx, 1.16, bz, 0.7, 0.2, 0.7, '#B9C2D3'); }
        else { B('box', bx, 0, bz, 1.4, 2.4, L / n - 0.12, co, 0, yaw, 0); [-0.26, 0.26].forEach(function (e) { B('cyl10', bx + dx / L * e * L / n, 1.32, bz + dz / L * e * L / n, 0.8, 0.26, 0.8, co); }); } }
      B('box', (p0[0] + p1[0]) / 2 - nx * 0.04, 0.03, (p0[1] + p1[1]) / 2 - nz * 0.04, 0.3, 0.08, L, INK, 0, yaw, 0);
    }
    props(B, A);
    A.rampe.forEach(function (q) { // coin incliné
      var w = q[2] / 2, l = q[3] / 2, h = q[5]; function at(lx, y, lz) { return [q[0] + lx * q.c + lz * q.s, y, q[1] - lx * q.s + lz * q.c]; } var a0 = at(-w, 0.02, -l), a1 = at(w, 0.02, -l), t0 = at(-w, h, l), t1 = at(w, h, l), f0 = at(-w, 0, l), f1 = at(w, 0, l);
      function tri(a, b, c, col) { [a, b, c].forEach(function (p) { M.pos.push(p[0], p[1], p[2]); var cc = new T.Color(col); M.col.push(cc.r, cc.g, cc.b); }); } tri(a0, t0, t1, '#FFB347'); tri(a0, t1, a1, '#FFB347'); tri(a0, f0, t0, '#C9742A'); tri(a1, t1, f1, '#C9742A'); tri(f0, f1, t1, '#A95A1C'); tri(f0, t1, t0, '#A95A1C');
      for (var s = 0; s < 3; s++) { var z0 = -l + 0.7 + s * 1.4, y0 = h * (z0 / q[3] + 0.5) + 0.05, y1 = h * ((z0 + 0.6) / q[3] + 0.5) + 0.05, m0 = at(-w * 0.6, y0, z0), m1 = at(0, y1 + 0.02, z0 + 0.6), m2 = at(w * 0.6, y0, z0), k0 = at(0, y1 + h * 0.09, z0 + 1.1); tri(m0, k0, m1, '#FFF6DC'); tri(m1, k0, m2, '#FFF6DC'); }
    });
    var stat = mesh(M.geometry(), v.vmat, true), dec = mesh(M2.geometry(), v.vmat, true); stat.matrixAutoUpdate = dec.matrixAutoUpdate = false;
    // chevrons défilants (plaques de boost et tapis roulants)
    var chev = tex(64, 128, function (c) { c.fillStyle = '#1E1A3A'; c.fillRect(0, 0, 64, 128); for (var q = 0; q < 2; q++) { c.beginPath(); c.moveTo(4, 50 + q * 64); c.lineTo(32, 18 + q * 64); c.lineTo(60, 50 + q * 64); c.lineTo(60, 30 + q * 64); c.lineTo(32, -2 + q * 64); c.lineTo(4, 30 + q * 64); c.fillStyle = '#E8FF3A'; c.fill(); } }); chev.wrapS = chev.wrapT = T.RepeatWrapping; var chev2 = chev.clone(); chev2.needsUpdate = true; texs.push(chev2);
    function plaque(L0, tx, ny, glow) { var P = [], U = [], N = 0; L0.forEach(function (q) { var x = q[0], z = q[1], hw = q[2], hl = q[3], a = q[4], s = Math.sin(a), c = Math.cos(a); [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].reverse().forEach(function (e) { P.push(x + e[0] * hw * c + e[1] * hl * s, ny, z - e[0] * hw * s + e[1] * hl * c); U.push((e[0] + 1) / 2 * (q[5] || 1), (e[1] + 1) / 2 * (q[6] || 1)); }); N++; }); if (!N) return; var ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); ge.computeVertexNormals(); mesh(ge, mat({ map: tx, color: glow || '#FFFFFF', side: T.DoubleSide }, true), true); }
    plaque(A.boost.map(function (q) { return [q[0], q[1], 1.5, 1.9, q[2], 1, 1]; }), chev, 0.045);
    plaque(A.tapis.map(function (q) { return [q[0], q[1], q[2], q[3], q[5] > 0 ? 0 : PI, 1, 4]; }), chev2, 0.04, '#9AA0B8');
    // flaques savonneuses
    if (A.glisse.length) { var wm = mat({ color: '#E9FBFF', transparent: true, opacity: 0.6, depthWrite: false }), bm = v.merger(), bb = builder(v, bm); A.glisse.forEach(function (q) { var o = mesh(v.geo.cyl24, wm); o.scale.set(q[2], 0.02, q[2]); o.position.set(q[0], 0.035, q[1]); for (var e = 0; e < 16; e++) { var a = R() * 6.28, d = q[2] * (0.45 + R() * 0.6), s = 0.3 + R() * 0.7; bb('sph', q[0] + Math.sin(a) * d, 0.08, q[1] + Math.cos(a) * d, s, s * 0.7, s, '#FFFFFF'); } }); mesh(bm.geometry(), v.vmat, true); }
    // trappes : trou noir + couvercle qui se rétracte
    var spir = tex(128, 128, function (c) { c.fillStyle = '#2AA5C4'; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill(); for (var q = 0; q < 5; q++) { c.beginPath(); for (var e = 0; e < 30; e++) { var a = q * 1.257 + e * 0.13, d = 62 - e * 2; c.lineTo(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); } c.lineWidth = 9; c.strokeStyle = '#BFF2FB'; c.stroke(); } c.beginPath(); c.arc(64, 64, 16, 0, 7); c.fillStyle = '#0F2A44'; c.fill(); }), trouT = tex(128, 128, function (c) { var gr = c.createRadialGradient(64, 64, 6, 64, 64, 63); gr.addColorStop(0, '#05030F'); gr.addColorStop(0.75, '#120C2C'); gr.addColorStop(1, '#3A2F6A'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); }), gril = tex(128, 128, function (c) { c.fillStyle = A.id === 'bain' ? '#C9D3DD' : A.id === 'flipper' ? '#33E6FF' : '#8B94AB'; c.fillRect(0, 0, 128, 128); c.strokeStyle = INK; c.lineWidth = 7; for (var q = 1; q < 6; q++) { c.beginPath(); c.moveTo(q * 21, 14); c.lineTo(q * 21, 114); c.stroke(); } c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 58, 0, 7); c.stroke(); });
    var disc = new T.CircleGeometry(1, 28); disc.rotateX(-PI / 2); geos.push(disc); var spM = mat({ map: spir }, true), trM = mat({ map: trouT }, true), grM = mat({ map: gril });
    var trs = A.trappe.map(function (q) { var s = q[6] === 'siphon', h = mesh(disc, s ? spM : trM), l = mesh(disc, grM); h.position.set(q[0], 0.05, q[1]); l.position.set(q[0], 0.07, q[1]); h.scale.setScalar(q[2]); return { q: q, h: h, l: l, s: s }; });
    // presses
    var ombM = mat({ color: '#FF2D3F', transparent: true, opacity: 0.4, depthWrite: false }, true), prs = A.presse.map(function (q) { var m = TV.model(v, 'presse', q[2]); m.position.set(q[0], 6, q[1]); g.add(m); var o = mesh(disc, ombM); o.position.set(q[0], 0.06, q[1]); return { q: q, m: m, o: o }; });
    // mobiles
    var tours = A.tour.map(function (q) { var m = TV.model(v, 'tour'); m.position.set(q[0], q[2] - 0.5, q[1]); g.add(m); return { m: m, a: 0, to: 0, k: 0, q: q }; });
    var bum = A.bumper.map(function (q) { var m = TV.model(v, 'bumper'); m.position.set(q[0], 0, q[1]); g.add(m); return { m: m, k: 0 }; }), res = A.ressort.map(function (q) { var m = TV.model(v, 'ressort'); m.position.set(q[0], 0, q[1]); g.add(m); return { m: m, k: 0, q: q }; });
    var bra = A.bras.map(function (q) { var m = TV.model(v, 'bras', q[2]); m.position.set(q[0], 0, q[1]); g.add(m); return { m: m, q: q }; }), can = A.canard.map(function (q) { var m = TV.model(v, 'gros'); g.add(m); return { m: m, q: q, k: 0 }; });
    v.scene.add(g);
    W.tours = tours; W.bum = bum; W.res = res; W.can = can;
    W.tick = function (dt, t) {
      chev.offset.y = -(v.time * 1.6) % 1; chev2.offset.y = -(v.time * 0.9) % 1; var q, i;
      for (i = 0; i < trs.length; i++) { q = trs[i]; var o = C.trou(q.q, t), so = !o && C.trouSoon(q.q, t, 0.9); q.l.scale.setScalar(Math.max(0.001, q.q[2] * (1 - o))); q.l.position.y = 0.07 + (so ? Math.abs(Math.sin(v.time * 22)) * 0.12 : 0); q.l.visible = o < 0.98; if (q.s) q.h.rotation.y = v.time * 5; }
      for (i = 0; i < prs.length; i++) { q = prs[i]; var p = C.presse(q.q, t), sn = C.presseSoon(q.q, t, 1.1); q.m.position.y = (1 - p) * 5.4 + (p > 0.05 ? 0 : sn ? Math.sin(v.time * 40) * 0.08 - 0.3 : 0); q.o.visible = sn || p > 0; q.o.scale.setScalar(q.q[2] * (p > 0.05 ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(v.time * 9)))); }
      for (i = 0; i < tours.length; i++) { q = tours[i]; q.a += C.wrapA(q.to - q.a) * Math.min(1, dt * 9); q.k = Math.max(0, q.k - dt * 4); q.m.rotation.y = q.a; q.m.scale.setScalar(1.1 + q.k * 0.25); }
      for (i = 0; i < bum.length; i++) { q = bum[i]; q.k = Math.max(0, q.k - dt * 5); q.m.scale.set(1 + q.k * 0.22, 1 + q.k * 0.3, 1 + q.k * 0.22); }
      for (i = 0; i < res.length; i++) { q = res[i]; q.k = Math.max(0, q.k - dt * 3); q.m.scale.y = 1 + Math.sin(q.k * PI) * 2; }
      for (i = 0; i < bra.length; i++) bra[i].m.rotation.y = C.bras(bra[i].q, t);
      for (i = 0; i < can.length; i++) { q = can[i]; var c = C.canard(q.q, t); q.k = Math.max(0, q.k - dt * 3); q.m.position.set(c[0], Math.abs(Math.sin(v.time * 3 + i)) * 0.12, c[1]); q.m.rotation.set(0, c[2], Math.sin(v.time * 4 + i) * 0.07); q.m.scale.set(1 + q.k * 0.25, 1 - q.k * 0.25, 1 + q.k * 0.25); }
    };
    W.dispose = function () { v.scene.remove(g); geos.forEach(function (x) { x.dispose(); }); mats.forEach(function (x) { x.dispose(); }); texs.forEach(function (x) { x.dispose(); }); };
    return W;
  };

  /* mini-carte : contour, obstacles, points d'intérêt, bolides */
  TV.map = function (cv, A) {
    var g = cv.getContext('2d'), S = cv.width, m = Math.max(A.hx, A.hz) + 1.5, k = S / 2 / m; function X(x) { return S / 2 + x * k; }
    return function (cars, o) {
      g.clearRect(0, 0, S, S); var c = A.cut, x = A.hx, z = A.hz; g.beginPath(); [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]].forEach(function (p) { g.lineTo(X(p[0]), X(p[1])); }); g.closePath(); g.fillStyle = 'rgba(30,26,58,.62)'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#E8FF3A'; g.stroke();
      if (o.foam) { g.save(); g.clip(); g.beginPath(); g.rect(0, 0, S, S); g.arc(X(0), X(0), o.foam * k, 0, 7, true); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); g.restore(); }
      g.fillStyle = 'rgba(255,255,255,.45)'; A.box.forEach(function (b) { g.save(); g.translate(X(b[0]), X(b[1])); g.rotate(-b[4]); g.fillRect(-b[2] / 2 * k, -b[3] / 2 * k, b[2] * k, b[3] * k); g.restore(); }); A.rond.concat(A.bumper).forEach(function (b) { g.beginPath(); g.arc(X(b[0]), X(b[1]), b[2] * k, 0, 7); g.fill(); });
      (o.pts || []).forEach(function (p) { g.beginPath(); g.arc(X(p[0]), X(p[1]), p[3] || 4, 0, 7); g.fillStyle = p[2]; g.fill(); if (p[3] > 8) { g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); } });
      cars.forEach(function (q) { g.beginPath(); g.arc(X(q.x), X(q.z), q.me ? 13 : 9, 0, 7); g.fillStyle = q.c; g.fill(); g.lineWidth = q.me ? 6 : 4; g.strokeStyle = q.me ? '#FFFFFF' : INK; g.stroke(); });
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
