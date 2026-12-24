/* Caddie Derby — monde 3D (cinq magasins), caddies, effets. three.js via Party3D.
 * Rien n'est exécuté au chargement : tout passe par CaddieView.world(v, …), .cart(v, …), .model(v, …). */
(function (global) {
  'use strict';
  var CV = global.CaddieView = {}, INK = '#1E1A3A';
  function P3() { return global.Party3D; }
  function CC() { return global.CaddieCore; }

  /* ------------------------------ ambiance de chaque magasin ------------------------------ */
  var AMB = CV.AMB = {
    supermarche: { sky: ['#FFF3D6', '#FFE2A8', '#F7D58C'], fog: '#FFE9BE', near: 34, far: 120, hemi: 0.72, sun: 0.4, tile: ['#FFF8E8', '#F4E3C0', '#D9C299'], lane: ['#FFE7A6', '#F7CE6E'], edge: '#E63946', top: '#C8452F', back: '#E9D7B0', wall: ['#F9E3AE', '#E63946'], h: 2.7, ceil: ['#FFF6E0', '#EAD9B4'], lamp: '#FFFFFF', c: '#E63946', c2: '#FFD23F' },
    parking: { sky: ['#20263F', '#2C3556', '#39446B'], fog: '#2B3454', near: 26, far: 105, hemi: 0.8, sun: 0.5, tile: ['#545A6E', '#4E5468', '#474D61'], lane: ['#6C738C', '#5F667F'], edge: '#FFD23F', top: '#3E445A', back: '#3E445A', wall: ['#5B6279', '#FFD23F'], h: 1.2, ceil: ['#3A4159', '#323951'], lamp: '#D9F4FF', c: '#3A86FF', c2: '#FFD23F' },
    entrepot: { sky: ['#23324A', '#3B5068', '#5C7388'], fog: '#4B6076', near: 30, far: 115, hemi: 0.78, sun: 0.42, tile: ['#A9B4BC', '#A0ABB4', '#8E99A3'], lane: ['#C2CBD1', '#AAB5BE'], edge: '#FF8A3D', top: '#8C6A45', back: '#2F5D9B', wall: ['#6F8494', '#FF8A3D'], h: 3.6, ceil: ['#33445A', '#2B3A4E'], lamp: '#FFE9B0', c: '#FF8A3D', c2: '#2F7DD1' },
    galerie: { sky: ['#7CC7F2', '#BFE6FA', '#F3EFFF'], fog: '#E9E4FA', near: 40, far: 135, hemi: 0.74, sun: 0.4, tile: ['#FBF6FF', '#EADFF6', '#D3C3E6'], lane: ['#FBE3F0', '#EDBFDA'], edge: '#9B5DE5', top: '#B9A2D6', back: '#D8C9EA', wall: ['#EDE2F8', '#9B5DE5'], h: 3.7, ceil: null, lamp: '#FFF4D6', c: '#9B5DE5', c2: '#FF7EB6' },
    jouets: { sky: ['#46B6FF', '#8FD9FF', '#C8F0FF'], fog: '#BDEBFF', near: 36, far: 125, hemi: 0.76, sun: 0.4, tile: ['#8EE0B0', '#7FD6A3', '#5FBF8A'], lane: ['#6A79E0', '#5160C8'], edge: '#FFD23F', top: '#FF8A3D', back: '#FFB347', wall: ['#FF9CC8', '#3A86FF'], h: 2.9, ceil: ['#8FD9FF', '#8FD9FF'], lamp: '#FFF1A8', c: '#FF4F9A', c2: '#2EE6A8' }
  };

  /* ------------------------------ dessins des rayons (canvas) ------------------------------ */
  function rr(g, x, y, w, h, r, fill, lw) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (lw !== 0) { g.lineWidth = lw || 4; g.strokeStyle = INK; g.stroke(); } }
  function ci(g, x, y, r, fill, lw) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (lw !== 0) { g.lineWidth = lw || 4; g.strokeStyle = INK; g.stroke(); } }
  var sh = function (c, f) { return P3().shade(c, f); };
  var PROD = {
    boite: function (g, x, y, w, h, c) { rr(g, x + 3, y - h, w - 6, h, 5, c); g.fillStyle = '#FFF8E8'; g.fillRect(x + 9, y - h * 0.62, w - 18, h * 0.32); g.fillStyle = sh(c, -0.3); g.fillRect(x + 7, y - h + 7, w - 14, 5); },
    cereale: function (g, x, y, w, h, c) { rr(g, x + 3, y - h, w - 6, h, 3, c); ci(g, x + w / 2, y - h * 0.42, w * 0.26, '#FFF8E8', 3); g.fillStyle = '#FFFFFF'; g.fillRect(x + 9, y - h + 8, w - 18, 8); },
    bouteille: function (g, x, y, w, h, c) { rr(g, x + w * 0.36, y - h, w * 0.28, h * 0.4, 4, sh(c, -0.25), 3); rr(g, x + 5, y - h * 0.7, w - 10, h * 0.7, 9, c); g.fillStyle = '#FFF8E8'; g.fillRect(x + 7, y - h * 0.42, w - 14, h * 0.2); },
    fruit: function (g, x, y, w, h, c) { rr(g, x + 2, y - h * 0.45, w * 2 - 4, h * 0.45, 3, '#B9814A'); for (var i = 0; i < 4; i++) ci(g, x + w * (0.3 + i * 0.46), y - h * 0.52 - (i % 2) * 7, w * 0.24, c, 3); },
    lait: function (g, x, y, w, h, c) { g.beginPath(); g.moveTo(x + 5, y); g.lineTo(x + 5, y - h * 0.7); g.lineTo(x + w / 2, y - h); g.lineTo(x + w - 5, y - h * 0.7); g.lineTo(x + w - 5, y); g.closePath(); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.fillStyle = c; g.fillRect(x + 7, y - h * 0.4, w - 14, h * 0.24); },
    pain: function (g, x, y, w, h, c) { g.beginPath(); g.ellipse(x + w, y - h * 0.3, w * 0.92, h * 0.3, 0, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.beginPath(); for (var i = 0; i < 3; i++) { g.moveTo(x + w * (0.5 + i * 0.4), y - h * 0.5); g.lineTo(x + w * (0.7 + i * 0.4), y - h * 0.22); } g.lineWidth = 3; g.stroke(); },
    chips: function (g, x, y, w, h, c) { g.beginPath(); g.moveTo(x + 6, y); g.quadraticCurveTo(x, y - h / 2, x + 6, y - h); g.lineTo(x + w - 6, y - h); g.quadraticCurveTo(x + w, y - h / 2, x + w - 6, y); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); ci(g, x + w / 2, y - h * 0.45, w * 0.24, '#FFE680', 3); },
    ours: function (g, x, y, w, h, c) { ci(g, x + w * 0.24, y - h * 0.88, w * 0.15, c, 3); ci(g, x + w * 0.76, y - h * 0.88, w * 0.15, c, 3); rr(g, x + w * 0.14, y - h * 0.5, w * 0.72, h * 0.5, 12, c, 3); ci(g, x + w / 2, y - h * 0.66, w * 0.34, c, 3); ci(g, x + w * 0.38, y - h * 0.7, 3, INK, 0); ci(g, x + w * 0.62, y - h * 0.7, 3, INK, 0); ci(g, x + w / 2, y - h * 0.58, w * 0.12, '#FFF4E0', 2); },
    cube: function (g, x, y, w, h, c) { rr(g, x + 3, y - w + 3, w - 6, w - 6, 4, c); g.fillStyle = '#FFFDF7'; g.font = '700 ' + Math.round(w * 0.6) + 'px "Bagel Fat One",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ABCOZ'.charAt(Math.floor(x) % 5), x + w / 2, y - w / 2 + 2); },
    auto: function (g, x, y, w, h, c) { rr(g, x + w * 0.4, y - h * 0.62, w * 1.1, h * 0.36, 8, '#CFEFFF', 3); rr(g, x + 4, y - h * 0.42, w * 1.9, h * 0.3, 8, c, 4); ci(g, x + w * 0.5, y - 9, 10, '#3A3560', 3); ci(g, x + w * 1.5, y - 9, 10, '#3A3560', 3); },
    balle: function (g, x, y, w, h, c) { ci(g, x + w / 2, y - w / 2 + 3, w / 2 - 4, c); g.beginPath(); g.arc(x + w * 0.3, y - w / 2, w * 0.4, -0.9, 0.9); g.lineWidth = 5; g.strokeStyle = '#FFFFFF'; g.stroke(); },
    robot: function (g, x, y, w, h, c) { rr(g, x + w * 0.2, y - h * 0.95, w * 0.6, h * 0.36, 5, c, 3); rr(g, x + w * 0.12, y - h * 0.55, w * 0.76, h * 0.55, 5, sh(c, 0.3), 3); ci(g, x + w * 0.38, y - h * 0.77, 4, '#FFFFFF', 2); ci(g, x + w * 0.62, y - h * 0.77, 4, '#FFFFFF', 2); },
    colis: function (g, x, y, w, h, c) { rr(g, x + 2, y - h, w * 2 - 4, h, 3, c); g.fillStyle = 'rgba(255,240,200,.75)'; g.fillRect(x + w - 6, y - h + 3, 12, h - 6); rr(g, x + 12, y - h * 0.4, w * 0.6, h * 0.24, 2, '#FFFDF7', 2); },
    fut: function (g, x, y, w, h, c) { rr(g, x + 4, y - h, w * 1.6, h, 6, c); g.beginPath(); g.moveTo(x + 5, y - h * 0.66); g.lineTo(x + w * 1.6 + 2, y - h * 0.66); g.moveTo(x + 5, y - h * 0.33); g.lineTo(x + w * 1.6 + 2, y - h * 0.33); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); }
  };
  var RAYONS = { // [produit, largeur, hauteur, couleurs, pas]
    supermarche: [['boite', 34, 52, ['#E63946', '#2EAA5C']], ['cereale', 46, 64, ['#FF8A3D', '#3A86FF', '#9B5DE5']], ['bouteille', 32, 66, ['#2EAA5C', '#6B2D5C']], ['fruit', 42, 62, ['#FF8A3D', '#7CCB5A', '#E63946'], 2], ['lait', 38, 62, ['#3A86FF', '#FF7EB6'], 1, '#BFE4F5'], ['pain', 46, 60, ['#E0A050', '#C9853C'], 2], ['bouteille', 44, 58, ['#FF7EB6', '#3DC7D6', '#FFD23F']], ['chips', 48, 64, ['#FFD23F', '#E63946', '#2EE6A8']]],
    entrepot: [['colis', 56, 60, ['#C99B62', '#B98A52'], 2], ['colis', 42, 50, ['#D9B27A', '#B98A52', '#C99B62'], 2], ['fut', 40, 62, ['#3A86FF', '#E63946'], 1.75], ['colis', 74, 66, ['#C99B62'], 2], ['colis', 48, 40, ['#E8D3A8', '#C99B62'], 2], ['fut', 40, 62, ['#FFD23F', '#2EAA5C'], 1.75], ['colis', 64, 56, ['#B98A52', '#D9B27A'], 2], ['colis', 38, 66, ['#C99B62', '#D9B27A'], 2]],
    jouets: [['ours', 50, 62, ['#C98B4E', '#FF9CC8', '#8FD3FF']], ['cube', 48, 48, ['#E63946', '#3A86FF', '#2EAA5C', '#FFB020']], ['auto', 46, 56, ['#FF4F9A', '#2EE6A8', '#FFD23F'], 2.1], ['balle', 54, 54, ['#E63946', '#3A86FF', '#FF8A3D']], ['robot', 48, 64, ['#9B5DE5', '#3DC7D6', '#FF8A3D']], ['ours', 44, 58, ['#FFD23F', '#B79CED']], ['cereale', 58, 64, ['#FF4F9A', '#3DC7D6', '#FFD23F']], ['cube', 40, 40, ['#FF8A3D', '#9B5DE5', '#2EE6A8']]]
  };
  var SHOPS = [['Chaussures', '#E63946'], ['Fleurs', '#2EAA5C'], ['Lunettes', '#3A86FF'], ['Café', '#8B5A2B'], ['Mode', '#FF4F9A'], ['Glaces', '#3DC7D6'], ['Bijoux', '#9B5DE5'], ['Soldes', '#FF8A3D']];
  function cell(g, id, k, W, H) {
    var i, j, x;
    if (id === 'galerie') {
      var s = SHOPS[k]; g.fillStyle = '#FFFDF7'; g.fillRect(0, 0, W, H);
      rr(g, 6, 6, W - 12, 58, 14, s[1], 5); g.font = '400 42px "Bagel Fat One","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#FFFFFF'; g.strokeStyle = INK; g.lineWidth = 8; g.lineJoin = 'round'; g.strokeText(s[0], W / 2, 37); g.fillText(s[0], W / 2, 37);
      rr(g, 18, 80, W * 0.6, H - 104, 8, '#BFE9F7', 5); rr(g, W * 0.68, 80, W * 0.27, H - 80, 8, '#6E8FB3', 5); rr(g, W * 0.7, 160, 10, 34, 4, '#FFD23F', 3);
      for (i = 0; i < 4; i++) { x = 40 + i * 70; if (k === 0) { g.beginPath(); g.moveTo(x, 200); g.lineTo(x + 4, 170); g.quadraticCurveTo(x + 20, 184, x + 48, 188); g.lineTo(x + 48, 200); g.closePath(); g.fillStyle = ['#E63946', '#FFD23F', '#3A86FF', '#2EE6A8'][i]; g.fill(); g.lineWidth = 4; g.stroke(); } else if (k === 1 || k === 5) { rr(g, x + 10, 184, 28, 32, 5, k === 1 ? '#C9853C' : '#E0A050', 4); ci(g, x + 24, 168, 20, ['#FF7EB6', '#FFD23F', '#B79CED', '#FF8A3D'][i], 4); } else if (k === 4 || k === 7) { rr(g, x + 4, 130, 42, 60, 10, ['#FF4F9A', '#3A86FF', '#FFD23F', '#2EE6A8'][i], 4); ci(g, x + 25, 114, 13, '#F2C9A0', 4); rr(g, x + 20, 190, 9, 26, 2, '#8A7FA8', 3); } else ci(g, x + 24, 180, 18, ['#FFD23F', '#3DC7D6', '#FF7EB6', '#C98B4E'][i], 4); }
      g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(40, H - 26); g.lineTo(120, 84); g.lineTo(150, 84); g.lineTo(70, H - 26); g.fill();
      g.fillStyle = '#D3C3E6'; g.fillRect(0, H - 22, W * 0.68, 22); return;
    }
    var p = RAYONS[id][k], bg = id === 'entrepot' ? '#22324A' : p[4] && typeof p[4] === 'string' ? '#2F6F9E' : id === 'jouets' ? ['#FFE9A8', '#BDEBFF', '#FFD0E4', '#CFF7DF'][k % 4] : '#8A5A3C';
    if (p[5]) bg = '#2F6F9E';
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var rows = 3, rh = H / rows, step = p[1] * (p[4] || 1), PR = PROD[p[0]];
    for (j = 0; j < rows; j++) {
      var by = (j + 1) * rh - 14; g.fillStyle = 'rgba(20,16,40,.22)'; g.fillRect(0, j * rh, W, 16);
      var off = id === 'entrepot' ? 34 : 6, nb = Math.floor((W - off * 1.6) / step), col = p[3][j % p[3].length];
      for (i = 0; i < nb; i++) { if ((i * 7 + j * 3 + k) % 11 === 0) continue; PR(g, off + i * step, by, p[1], Math.min(p[2], rh - 18), id === 'jouets' || id === 'entrepot' ? p[3][(i + j) % p[3].length] : col); }
      g.fillStyle = id === 'entrepot' ? '#FF8A3D' : id === 'jouets' ? ['#FF4F9A', '#3A86FF', '#FFB020'][j] : '#FFF4DC'; g.fillRect(0, by, W, 14); g.fillStyle = INK; g.fillRect(0, by, W, 3); g.fillRect(0, by + 13, W, 3);
      if (id !== 'entrepot') for (i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#FFD23F' : '#FFFFFF'; g.fillRect(22 + i * 100, by + 3, 30, 10); }
    }
    if (id === 'entrepot') { [0, W - 22].forEach(function (x2) { rr(g, x2, -8, 22, H + 16, 2, '#2F7DD1', 4); for (i = 0; i < 7; i++) ci(g, x2 + 11, 18 + i * 38, 4, INK, 0); }); }
    else { rr(g, -4, -8, 12, H + 16, 2, id === 'jouets' ? '#FFFDF7' : '#C8452F', 3); rr(g, W - 8, -8, 12, H + 16, 2, id === 'jouets' ? '#FFFDF7' : '#C8452F', 3); }
  }
  // quadrilatères texturés fusionnés
  function Quads(T) { this.T = T; this.p = []; this.u = []; }
  Quads.prototype.add = function (a, b, c, d, u0, v0, u1, v1) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]); this.u.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
  Quads.prototype.mesh = function (mat) { var g = new this.T.BufferGeometry(); g.setAttribute('position', new this.T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new this.T.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); return new this.T.Mesh(g, mat); };
  var colT = null;
  function quad(M, a, b, c, d, color) { colT = colT && colT.isColor ? colT : new M.T.Color(); colT.set(color); M.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]); for (var i = 0; i < 6; i++) M.col.push(colT.r, colT.g, colT.b); }

  /* ------------------------------ modèles (primitives fusionnées, centrés en 0, avant = +z) ------------------------------ */
  // b(forme, x, y, z, sx, sy, sz, couleur, rx, ry, rz)
  function voiture(b, c) {
    b('box', 0, 0.52, 0, 1.75, 0.55, 3.9, c); b('box', 0, 0.98, -0.25, 1.5, 0.55, 2.1, '#CFEFFF'); b('box', 0, 1.27, -0.25, 1.42, 0.08, 1.9, c);
    [[-0.84, 1.2], [0.84, 1.2], [-0.84, -1.2], [0.84, -1.2]].forEach(function (w) { b('cyl10', w[0], 0.34, w[1], 0.68, 0.26, 0.68, '#23203A', 0, 0, Math.PI / 2); });
    b('box', -0.55, 0.6, 1.96, 0.36, 0.2, 0.06, '#FFF6B0'); b('box', 0.55, 0.6, 1.96, 0.36, 0.2, 0.06, '#FFF6B0'); b('box', -0.6, 0.62, -1.96, 0.3, 0.16, 0.06, '#FF4F4F'); b('box', 0.6, 0.62, -1.96, 0.3, 0.16, 0.06, '#FF4F4F'); b('box', 0, 0.3, 1.95, 1.7, 0.16, 0.12, '#C9CED8'); b('box', 0, 0.3, -1.95, 1.7, 0.16, 0.12, '#C9CED8');
  }
  function plante(b, x, z, s) { b('cyl10', x, 0.35 * s, z, 0.9 * s, 0.7 * s, 0.9 * s, '#C9653C'); for (var i = 0; i < 5; i++) { var a = i * 1.257; b('box', x + Math.cos(a) * 0.35 * s, 1.15 * s, z + Math.sin(a) * 0.35 * s, 0.9 * s, 0.05, 0.3 * s, i % 2 ? '#2EAA5C' : '#48C978', 0, -a, 0.75); } b('ico', x, 1.1 * s, z, 0.6 * s, 0.9 * s, 0.6 * s, '#2EAA5C'); }
  var MODELS = {
    pyr: function (b) { for (var l = 0; l < 4; l++) for (var i = 0; i < 4 - l; i++) for (var j = 0; j < (l ? 1 : 2) + (l < 2 ? 1 : 0); j++) b('cyl10', (i - (3 - l) / 2) * 0.52, 0.27 + l * 0.52, (j - 0.5) * 0.5, 0.48, 0.5, 0.48, (i + l) % 2 ? '#E63946' : '#FFD23F'); b('box', 0, 2.55, 0, 1.3, 0.46, 0.06, '#FFFDF7'); b('box', 0, 2.55, 0.04, 1.1, 0.26, 0.05, '#E63946'); },
    cartons: function (b) { b('box', -0.45, 0.45, 0, 0.9, 0.9, 0.9, '#C99B62', 0, 0.1); b('box', 0.5, 0.4, 0.1, 0.8, 0.8, 0.8, '#B98A52', 0, -0.2); b('box', 0, 1.25, 0, 0.85, 0.75, 0.85, '#D9B27A', 0, 0.4); b('box', 0, 1.26, 0, 0.18, 0.78, 0.88, '#FFF4DC', 0, 0.4); b('box', -0.45, 0.46, 0, 0.18, 0.92, 0.93, '#FFF4DC', 0, 0.1); b('box', 0.05, 1.86, 0, 0.5, 0.45, 0.5, '#C99B62', 0, -0.3); },
    caddies: function (b) { for (var i = 0; i < 4; i++) { var z = -1 + i * 0.55; b('box', 0, 0.85, z, 1.2, 0.55, 0.9, i % 2 ? '#B9C4D6' : '#D5DDEA'); b('box', 0, 1.18, z - 0.5, 1.25, 0.1, 0.1, '#FF8A3D'); b('box', 0, 0.35, z, 1, 0.08, 0.9, '#7C879C'); b('sph', -0.45, 0.14, z + 0.3, 0.28, 0.28, 0.28, INK); b('sph', 0.45, 0.14, z + 0.3, 0.28, 0.28, 0.28, INK); } },
    cadeaux: function (b) { [['#FF4F9A', -0.5, 0.45, 0.9], ['#3A86FF', 0.5, 0.4, 0.8], ['#FFD23F', 0, 1.2, 0.75]].forEach(function (q) { b('box', q[1], q[2], 0, q[3], q[3], q[3], q[0], 0, q[1]); b('box', q[1], q[2], 0, q[3] * 1.03, q[3] * 1.03, 0.16, '#FFFDF7', 0, q[1]); b('tor', q[1], q[2] + q[3] * 0.58, 0, 0.36, 0.36, 0.4, '#FFFDF7', 0, q[1] + 0.6); }); },
    cubes: function (b) { [['#E63946', -0.55, 0.5, 0], ['#3A86FF', 0.55, 0.5, 0.1], ['#FFD23F', 0, 1.5, 0]].forEach(function (q, i) { b('box', q[1], q[2], q[3], 1, 1, 1, q[0], 0, i * 0.3 - 0.2); b('box', q[1], q[2], q[3], 0.62, 0.62, 1.05, '#FFFDF7', 0, i * 0.3 - 0.2); }); b('cone6', 0, 2.35, 0, 0.62, 0.75, 0.62, '#2EE6A8'); },
    vitre: function (b) { b('box', 0, 1, 0, 4.9, 1.9, 0.08, '#A9E7F7'); b('box', 0, 0.06, 0, 5, 0.14, 0.24, '#C9A227'); b('box', 0, 1.98, 0, 5, 0.12, 0.2, '#C9A227'); b('box', -1.2, 1.1, 0.06, 0.16, 1.5, 0.04, '#FFFFFF', 0, 0, -0.5); b('box', -0.8, 1.1, 0.06, 0.08, 1.4, 0.04, '#FFFFFF', 0, 0, -0.5); b('box', 1.3, 1, 0, 0.9, 0.5, 0.14, '#E63946'); },
    plot: function (b) { b('box', 0, 0.12, 0, 1.5, 0.24, 1.5, '#3A4159'); for (var i = 0; i < 5; i++) b('box', 0, 0.5 + i * 0.6, 0, 1.05, 0.6, 1.05, i % 2 ? '#2A2440' : '#FFD23F'); b('box', 0, 4.3, 0, 1, 2, 1, '#7A8199'); },
    futs: function (b) { [[-0.45, 0, '#3A86FF'], [0.45, 0.1, '#E63946'], [0, -0.55, '#FFD23F']].forEach(function (q) { b('cyl10', q[0], 0.6, q[1], 0.85, 1.2, 0.85, q[2]); b('cyl10', q[0], 0.4, q[1], 0.9, 0.08, 0.9, INK); b('cyl10', q[0], 0.85, q[1], 0.9, 0.08, 0.9, INK); }); },
    pot: function (b) { b('box', 0, 0.3, 0, 1.5, 0.6, 1.5, '#FFFDF7'); b('box', 0, 0.62, 0, 1.6, 0.08, 1.6, '#9B5DE5'); plante(b, 0, 0, 1.25); },
    fontaine: function (b) { b('cyl24', 0, 0.3, 0, 1.95, 0.6, 1.95, '#D3C3E6'); b('cyl24', 0, 0.61, 0, 1.7, 0.06, 1.7, '#5AC8F0'); b('cyl10', 0, 1.1, 0, 0.6, 1.2, 0.6, '#EADFF6'); b('cyl24', 0, 1.7, 0, 0.9, 0.16, 0.9, '#D3C3E6'); b('cyl24', 0, 1.8, 0, 0.75, 0.05, 0.75, '#8FE1FF'); b('sph', 0, 2.2, 0, 0.7, 0.9, 0.7, '#BDF0FF'); },
    mamie: function (b) { b('cone6', 0, 0.62, -0.25, 0.5, 1.25, 0.46, '#9B5DE5'); b('sph', 0, 1.42, -0.25, 0.52, 0.52, 0.52, '#F6CFA8'); b('sph', 0, 1.62, -0.36, 0.56, 0.42, 0.5, '#E8ECF7'); b('sph', 0, 1.86, -0.45, 0.28, 0.28, 0.28, '#E8ECF7'); b('box', -0.12, 1.44, 0.02, 0.18, 0.14, 0.04, INK); b('box', 0.12, 1.44, 0.02, 0.18, 0.14, 0.04, INK); b('box', 0, 0.75, 0.55, 0.66, 0.85, 0.42, '#2EAA5C'); b('box', 0, 0.75, 0.78, 0.4, 0.3, 0.04, '#FFD23F'); b('box', 0, 1.24, 0.15, 0.6, 0.06, 0.6, '#8A8FA8'); b('sph', -0.25, 0.16, 0.6, 0.3, 0.3, 0.3, INK); b('sph', 0.25, 0.16, 0.6, 0.3, 0.3, 0.3, INK); b('sph', 0.36, 0.95, 0.05, 0.18, 0.18, 0.4, '#9B5DE5'); },
    voiture: function (b) { voiture(b, '#FF4F9A'); },
    fenwick: function (b) { b('box', 0, 0.62, -0.35, 1.3, 0.75, 1.7, '#FF8A3D'); b('box', 0, 1.05, -0.95, 1.3, 0.5, 0.5, INK); b('box', -0.55, 1.6, -0.3, 0.09, 1.3, 0.09, INK); b('box', 0.55, 1.6, -0.3, 0.09, 1.3, 0.09, INK); b('box', 0, 2.28, -0.4, 1.3, 0.1, 1.2, '#FFD23F'); b('sph', 0, 1.45, -0.4, 0.5, 0.55, 0.5, '#F6CFA8'); b('sph', 0, 1.7, -0.4, 0.56, 0.35, 0.56, '#FFD23F'); b('box', -0.35, 1.3, 0.6, 0.12, 2.4, 0.12, '#5E6880'); b('box', 0.35, 1.3, 0.6, 0.12, 2.4, 0.12, '#5E6880'); b('box', -0.35, 0.2, 1.2, 0.14, 0.08, 1.2, '#5E6880'); b('box', 0.35, 0.2, 1.2, 0.14, 0.08, 1.2, '#5E6880'); b('box', 0, 0.7, 1.25, 1.1, 0.9, 1, '#C99B62'); b('box', 0, 0.71, 1.25, 0.2, 0.92, 1.03, '#FFF4DC'); [[-0.65, 0.3], [0.65, 0.3], [-0.65, -0.95], [0.65, -0.95]].forEach(function (w) { b('cyl10', w[0], 0.3, w[1], 0.6, 0.24, 0.6, INK, 0, 0, Math.PI / 2); }); },
    laveuse: function (b) { b('box', 0, 0.65, -0.1, 1.3, 0.8, 1.8, '#2EE6A8'); b('box', 0, 1.15, -0.7, 1.1, 0.4, 0.5, '#1FA37A'); b('cyl10', 0, 0.16, 1, 1.9, 0.24, 1.2, '#3A86FF'); b('sph', 0, 1.65, -0.2, 0.5, 0.55, 0.5, '#F6CFA8'); b('box', 0, 1.2, -0.2, 0.6, 0.6, 0.4, '#3A86FF'); b('box', 0, 1.95, -0.15, 0.6, 0.12, 0.75, '#E63946'); b('cyl10', 0.55, 1.7, -0.9, 0.08, 1.1, 0.08, INK); b('sph', 0.55, 2.3, -0.9, 0.28, 0.28, 0.28, '#FF8A3D'); },
    loco: function (b) { b('box', 0, 0.55, 0, 1.5, 0.45, 2.1, '#E63946'); b('cyl10', 0, 1.05, 0.35, 1, 1.3, 1, '#3A86FF', Math.PI / 2); b('box', 0, 1.35, -0.65, 1.4, 1.2, 0.8, '#FFD23F'); b('box', 0, 2, -0.65, 1.6, 0.14, 1, '#E63946'); b('cyl10', 0, 1.8, 0.65, 0.36, 0.7, 0.36, INK); b('sph', 0, 1.05, 1.02, 0.4, 0.4, 0.2, '#FFF6B0'); [-0.7, 0, 0.7].forEach(function (z) { [-0.75, 0.75].forEach(function (x) { b('cyl10', x, 0.3, z, 0.6, 0.16, 0.6, '#2EE6A8', 0, 0, Math.PI / 2); }); }); },
    wagon: function (b) { b('box', 0, 0.8, 0, 1.4, 0.9, 1.9, '#2EAA5C'); b('sph', -0.3, 1.35, 0.4, 0.6, 0.6, 0.6, '#FF8A3D'); b('sph', 0.3, 1.35, -0.2, 0.7, 0.7, 0.7, '#FF4F9A'); b('sph', -0.2, 1.35, -0.5, 0.55, 0.55, 0.55, '#FFD23F'); [-0.6, 0.6].forEach(function (z) { [-0.7, 0.7].forEach(function (x) { b('cyl10', x, 0.3, z, 0.6, 0.16, 0.6, INK, 0, 0, Math.PI / 2); }); }); },
    diable: function (b) { b('box', 0, 0.45, 0, 1.3, 0.9, 1.3, '#9B5DE5'); b('box', 0, 0.45, 0, 1.34, 0.3, 1.34, '#FFD23F'); b('box', 0, 0.95, -0.7, 1.3, 0.08, 1.2, '#7A3FC4', -0.9); },
    clown: function (b) { for (var i = 0; i < 4; i++) b('tor', 0, 0.15 + i * 0.2, 0, 0.6, 0.6, 0.5, '#C9CED8', Math.PI / 2); b('sph', 0, 1.15, 0, 0.85, 0.85, 0.85, '#FFF4E0'); b('sph', 0, 1.12, 0.42, 0.26, 0.26, 0.26, '#E63946'); b('sph', -0.42, 1.3, 0, 0.42, 0.42, 0.42, '#FF8A3D'); b('sph', 0.42, 1.3, 0, 0.42, 0.42, 0.42, '#FF8A3D'); b('cone8', 0, 1.75, 0, 0.5, 0.7, 0.5, '#2EE6A8'); b('sph', -0.16, 1.27, 0.36, 0.12, 0.16, 0.08, INK); b('sph', 0.16, 1.27, 0.36, 0.12, 0.16, 0.08, INK); },
    ballon: function (b) { b('ico1', 0, 1.2, 0, 2.4, 2.4, 2.4, '#FF4F9A'); b('tor', 0, 1.2, 0, 2.05, 2.05, 1.1, '#FFFDF7'); b('tor', 0, 1.2, 0, 2.05, 2.05, 1.1, '#FFD23F', Math.PI / 2); },
    bille: function (b) { b('ico1', 0, 1.05, 0, 2.1, 2.1, 2.1, '#3DC7D6'); b('tor', 0, 1.05, 0, 1.8, 1.8, 1, '#FF8A3D', 0.5, 0.4); },
    pigeon: function (b) { b('sph', 0, 0.55, 0, 0.75, 0.65, 1.05, '#8A93AB'); b('sph', 0, 0.95, 0.42, 0.45, 0.45, 0.45, '#5E6880'); b('cone8', 0, 0.92, 0.72, 0.14, 0.26, 0.14, '#FFB020', Math.PI / 2); b('sph', -0.17, 1.02, 0.56, 0.14, 0.14, 0.08, '#FFFFFF'); b('sph', 0.17, 1.02, 0.56, 0.14, 0.14, 0.08, '#FFFFFF'); b('box', 0, 0.55, -0.62, 0.36, 0.08, 0.5, '#5E6880', 0.3); b('box', -0.14, 0.14, 0, 0.07, 0.3, 0.07, '#FF8A3D'); b('box', 0.14, 0.14, 0, 0.07, 0.3, 0.07, '#FF8A3D'); },
    // événements et bonus
    flaque: function (b) { b('cyl24', 0, 0.03, 0, 1.3, 0.05, 1.1, '#4DB8F0'); b('cyl24', 0.7, 0.03, 0.4, 0.7, 0.05, 0.6, '#4DB8F0'); b('cyl24', -0.2, 0.06, -0.2, 0.7, 0.03, 0.5, '#A5E3FF'); b('box', -1, 0.45, -0.5, 0.6, 0.95, 0.06, '#FFD23F', -0.25); b('box', -1, 0.45, -0.3, 0.6, 0.95, 0.06, '#FFD23F', 0.25); b('box', -1, 0.5, -0.26, 0.12, 0.42, 0.07, INK, 0.25); },
    savon: function (b) { b('cyl24', 0, 0.03, 0, 1.15, 0.05, 1, '#FF9CC8'); b('cyl24', 0.1, 0.06, 0, 0.7, 0.03, 0.6, '#FFD6E8'); [[0.5, 0.3, 0.4], [-0.5, 0.22, 0.3], [0.1, 0.35, -0.5], [-0.3, 0.2, -0.4], [0.8, 0.2, -0.1]].forEach(function (q) { b('ico1', q[0], q[1] * 0.7, q[2], q[1] * 1.7, q[1] * 1.7, q[1] * 1.7, '#FFF4FA'); }); },
    pasteque: function (b) { b('ico1', 0, 0.75, 0, 1.5, 1.5, 1.5, '#2EAA5C'); [0, 0.8, 1.6, 2.4].forEach(function (a) { b('tor', 0, 0.75, 0, 1.36, 1.36, 0.35, '#14693A', 0, a); }); },
    farine: function (b) { [[0, 0.9, 0, 2.6], [1.3, 0.7, 0.4, 1.8], [-1.2, 0.8, -0.3, 2], [0.3, 0.7, -1.3, 1.8], [-0.4, 1.7, 0.4, 1.7], [0.6, 0.6, 1.3, 1.6]].forEach(function (q) { b('ico', q[0], q[1], q[2], q[3], q[3] * 0.8, q[3], '#FFFFFF', q[3], q[0]); }); },
    palette: function (b) { b('box', 0, 0.12, 0, 2.6, 0.12, 2.2, '#C9853C'); b('box', 0, 0.02, 0.8, 2.6, 0.1, 0.24, '#8B5A2B'); b('box', 0, 0.02, -0.8, 2.6, 0.1, 0.24, '#8B5A2B'); [[-0.65, 0.65, -0.5, '#D9B27A'], [0.65, 0.65, -0.5, '#C99B62'], [-0.65, 0.65, 0.55, '#C99B62'], [0.65, 0.65, 0.55, '#D9B27A'], [0, 1.6, 0, '#E8D3A8']].forEach(function (q) { b('box', q[0], q[1], q[2], 1.2, 0.95, 1, q[3]); b('box', q[0], q[1], q[2], 0.2, 0.97, 1.02, '#FFF4DC'); }); b('box', 0, 2.5, 0, 1.6, 0.7, 0.08, '#FFD23F'); b('box', 0, 2.55, 0.05, 0.14, 0.34, 0.06, INK); b('box', 0, 2.29, 0.05, 0.14, 0.12, 0.06, INK); },
    bballon: function (b) { b('ico1', 0, 0.8, 0, 1.6, 1.6, 1.6, '#FF8A3D'); b('tor', 0, 0.8, 0, 1.36, 1.36, 0.4, INK); b('tor', 0, 0.8, 0, 1.36, 1.36, 0.4, INK, 0, 1.57); },
    poulet: function (b) { b('sph', 0, 0.85, 0, 1.05, 0.85, 1.25, '#D98A3D'); b('sph', 0, 1.05, -0.35, 0.8, 0.6, 0.6, '#E8A050'); b('sph', -0.5, 0.95, 0.1, 0.35, 0.3, 0.7, '#C97A2E'); b('sph', 0.5, 0.95, 0.1, 0.35, 0.3, 0.7, '#C97A2E'); b('sph', -0.17, 1.35, 0.42, 0.26, 0.3, 0.12, '#FFFFFF'); b('sph', 0.17, 1.35, 0.42, 0.26, 0.3, 0.12, '#FFFFFF'); b('sph', -0.17, 1.35, 0.5, 0.12, 0.14, 0.08, INK); b('sph', 0.17, 1.35, 0.5, 0.12, 0.14, 0.08, INK); },
    jambe: function (b) { b('cyl10', 0, -0.25, 0, 0.2, 0.5, 0.2, '#C97A2E'); b('sph', -0.07, -0.52, 0, 0.18, 0.18, 0.18, '#FFF4E0'); b('sph', 0.07, -0.52, 0, 0.18, 0.18, 0.18, '#FFF4E0'); },
    or: function (b) { b('box', 0, 0.03, 0, 3, 0.05, 3.4, '#FFC21A'); [-0.9, 0.3].forEach(function (z) { b('box', -0.5, 0.07, z + 0.3, 1.3, 0.04, 0.36, '#FFFDF7', 0, 0.75); b('box', 0.5, 0.07, z + 0.3, 1.3, 0.04, 0.36, '#FFFDF7', 0, -0.75); }); },
    baguette: function (b) { b('sph', 0, 0, 1, 0.42, 0.36, 2.9, '#E0A050'); [0, 0.55, 1.1, 1.65, 2.1].forEach(function (z) { b('box', 0, 0.16, z - 0.05, 0.34, 0.06, 0.1, '#FFE3B0', 0, 0.6); }); },
    boite: function (b) { b('box', 0, 0.75, 0, 1.75, 1.3, 2.2, '#C99B62'); b('box', 0, 0.76, 0, 0.3, 1.33, 2.24, '#FFF4DC'); b('box', -1.05, 1.5, 0, 0.7, 0.05, 2.1, '#D9B27A', 0, 0, 0.7); b('box', 1.05, 1.5, 0, 0.7, 0.05, 2.1, '#D9B27A', 0, 0, -0.7); b('box', 0.4, 0.9, 1.12, 0.6, 0.4, 0.04, '#E63946'); }
  };
  function builder(v, M) { return function (g, x, y, z, sx, sy, sz, c, rx, ry, rz) { M.add(v.geo[g], v.m4(x, y, z, sx, sy, sz, rx, ry, rz), c, sh(c, -0.14)); }; }
  // géométrie partagée d'un modèle (une fois par vue)
  CV.geo = function (v, name) { var K = v._cd || (v._cd = {}); if (!K[name]) { var M = v.merger(); MODELS[name](builder(v, M)); K[name] = M.geometry(); } return K[name]; };
  CV.model = function (v, name) { return new v.THREE.Mesh(CV.geo(v, name), v.vmat); };

  /* ------------------------------ le caddie ------------------------------ */
  CV.cart = function (v, color) {
    var M = v.merger(), b = builder(v, M), i, wire = '#D9E1EE', dark = '#7C879C', w = 0.62, L = 0.95;
    // panier en fil de fer : rebord, barreaux, fond
    [[0.55, 0.86], [0.82, 0.93], [1.12, 1]].forEach(function (r) { var k = r[1]; b('box', -w * k, r[0], 0, 0.05, 0.05, L * 2 * k, wire); b('box', w * k, r[0], 0, 0.05, 0.05, L * 2 * k, wire); b('box', 0, r[0], L * k, w * 2 * k, 0.05, 0.05, wire); b('box', 0, r[0], -L * k, w * 2 * k, 0.05, 0.05, wire); });
    for (i = 0; i < 6; i++) { var z = -0.75 + i * 0.3; b('box', -w * 0.93, 0.82, z, 0.035, 0.6, 0.035, wire, 0, 0, 0.14); b('box', w * 0.93, 0.82, z, 0.035, 0.6, 0.035, wire, 0, 0, -0.14); }
    for (i = 0; i < 4; i++) b('box', -0.42 + i * 0.28, 0.82, L * 0.93, 0.035, 0.6, 0.035, wire, 0.14);
    b('box', 0, 0.52, 0, w * 1.7, 0.05, L * 1.7, dark); b('box', 0, 0.86, L + 0.02, 0.8, 0.36, 0.06, color); b('box', 0, 0.86, L + 0.06, 0.5, 0.12, 0.03, '#FFFDF7');
    // châssis, roulettes, poignée, fanion
    b('box', -0.42, 0.3, 0, 0.07, 0.07, 1.7, dark); b('box', 0.42, 0.3, 0, 0.07, 0.07, 1.7, dark); b('box', 0, 0.3, 0.8, 0.9, 0.07, 0.07, dark); b('box', 0, 0.3, -0.8, 0.9, 0.07, 0.07, dark);
    [[-0.45, 0.8], [0.45, 0.8], [-0.45, -0.8], [0.45, -0.8]].forEach(function (q) { b('cyl10', q[0], 0.15, q[1], 0.3, 0.13, 0.3, INK, 0, 0, Math.PI / 2); b('box', q[0], 0.27, q[1], 0.17, 0.14, 0.1, color); });
    b('box', -0.55, 1.2, -1.08, 0.06, 0.06, 0.4, dark, -0.5); b('box', 0.55, 1.2, -1.08, 0.06, 0.06, 0.4, dark, -0.5); b('cyl10', 0, 1.3, -1.24, 0.16, 1.24, 0.16, color, 0, 0, Math.PI / 2);
    b('cyl10', 0.6, 1.7, -0.95, 0.045, 1.3, 0.045, INK); b('cone8', 0.6, 2.2, -1.22, 0.4, 0.55, 0.06, color, -Math.PI / 2);
    return new v.THREE.Mesh(M.geometry(), v.vmat);
  };

  /* ------------------------------ construction d'un magasin ------------------------------ */
  CV.world = function (v, T, theme) {
    var THREE = v.THREE, id = T.id, A = AMB[id], C = CC(), g = new THREE.Group(), geos = [], mats = [], texs = [], basics = [], R = P3().rng(T.n * 7 + (T.mir ? 5 : 1)), i, j;
    var pal = (theme && theme.palette) || { accent: A.c, accent2: A.c2 };
    function own(m) { geos.push(m.geometry); g.add(m); return m; }
    function tex(w, h, draw) { var t = v.canvasTex(w, h, draw); t.anisotropy = 4; texs.push(t); return t; }
    function mat(o, basic) { var m = basic ? new THREE.MeshBasicMaterial(o) : new THREE.MeshLambertMaterial(o); mats.push(m); if (basic) basics.push([m, m.color.clone()]); return m; }
    var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; T.p.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
    var MG = id === 'parking' ? 17 : 15; x0 -= MG; x1 += MG; z0 -= MG; z1 += MG;
    // sol carrelé
    var ft = tex(256, 256, function (c) {
      for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) { c.fillStyle = A.tile[(i + j) % 2]; c.fillRect(i * 128, j * 128, 128, 128); c.strokeStyle = A.tile[2]; c.lineWidth = 3; c.strokeRect(i * 128 + 1, j * 128 + 1, 126, 126); }
      if (id === 'parking') { c.fillStyle = 'rgba(0,0,0,.13)'; for (i = 0; i < 26; i++) c.fillRect(R() * 256, R() * 256, 3 + R() * 9, 2 + R() * 4); }
      if (id === 'jouets') { c.fillStyle = 'rgba(255,255,255,.4)'; [[64, 64], [192, 192]].forEach(function (q) { c.beginPath(); for (i = 0; i < 10; i++) { var a = i / 10 * 6.283 - 1.57, r = i % 2 ? 11 : 26; c.lineTo(q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r); } c.fill(); }); }
      if (id === 'galerie') { c.fillStyle = 'rgba(155,93,229,.18)'; [[0, 0], [128, 128], [256, 0], [0, 256], [256, 256]].forEach(function (q) { c.save(); c.translate(q[0], q[1]); c.rotate(0.785); c.fillRect(-22, -22, 44, 44); c.restore(); }); }
    });
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping; var fw = x1 - x0, fd = z1 - z0; ft.repeat.set(fw / 5, fd / 5);
    var fl = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), mat({ map: ft })); fl.rotation.x = -Math.PI / 2; fl.position.set((x0 + x1) / 2, -0.03, (z0 + z1) / 2); own(fl);
    // piste
    var M = v.merger(), B = builder(v, M), hw = T.hw;
    function pt(P, s, lat, dy) { var q = C.pos(P, s, lat); return [q.x, q.y + (dy || 0), q.z]; }
    function band(P, s0, s1, l0, l1, dy, col, st) { st = st || 1; for (var s = s0; s < s1 - 1e-3; s += st) { var e = Math.min(s1, s + st); quad(M, pt(P, s, l0, dy), pt(P, s, l1, dy), pt(P, e, l1, dy), pt(P, e, l0, dy), typeof col === 'function' ? col(s) : col); } }
    var holes = T.trous.map(function (t) { return [t.s, t.s + t.len]; });
    function strip(P, a, b) {
      for (var cq = 0; cq < 4; cq++) (function (cq) { band(P, a, b, -P.hw + cq * P.hw / 2, -P.hw + (cq + 1) * P.hw / 2, 0, function (s) { return (Math.floor(s / 2.5) + cq) % 2 ? A.lane[0] : A.lane[1]; }, 2.5); })(cq);
      [-1, 1].forEach(function (sd) { var e = sd < 0 ? [-P.hw, -P.hw + 0.32] : [P.hw - 0.32, P.hw]; band(P, a, b, e[0], e[1], 0.012, function (s) { return Math.floor(s / 2) % 2 ? A.edge : '#FFFDF7'; }, 2); });
    }
    var cuts = [0].concat(holes.reduce(function (o, h) { return o.concat(h); }, []), [T.L]); for (i = 0; i < cuts.length; i += 2) strip(T, cuts[i], cuts[i + 1]);
    T.trous.forEach(function (t) { band(T, t.s, t.s + t.len, -hw, hw, 0.004, '#0E1220', 1); band(T, t.s + t.len, t.s + t.len + 0.7, -hw, hw, 0.02, '#FFD23F'); [-1, 1].forEach(function (sd) { band(T, t.s, t.s + t.len, sd < 0 ? -hw : hw - 0.4, sd < 0 ? -hw + 0.4 : hw, 0.02, '#26304A'); }); });
    // flancs de la mezzanine
    for (i = 0; i < T.n; i += 2) { var pa = T.p[i], pb = T.p[(i + 2) % T.n]; if (pa.y + pb.y < 0.05) continue; [-1, 1].forEach(function (sd) { var a = [pa.x + pa.nx * sd * hw, pa.y, pa.z + pa.nz * sd * hw], b = [pb.x + pb.nx * sd * hw, pb.y, pb.z + pb.nz * sd * hw], a0 = [a[0], -0.03, a[2]], b0 = [b[0], -0.03, b[2]]; if (sd > 0) quad(M, a, a0, b0, b, '#C3ADDD'); else quad(M, b, b0, a0, a, '#C3ADDD'); }); }
    // flèches au sol
    for (i = 0; i < T.L; i += 24) { var near = T.trous.some(function (t) { return Math.abs(C.dS(T, t.s, i)) < 14; }) || T.zones.some(function (z) { var d = C.dS(T, z.s, i); return d > -5 && d < z.len + 1; }) || T.rampes.some(function (z) { var d = C.dS(T, z.s, i); return d > -5 && d < z.len + 1; }); if (near || i < 6) continue; [0, 1.5].forEach(function (o) { [-1, 1].forEach(function (sd) { var a = pt(T, i + o + 1.6, 0, 0.02), b = pt(T, i + o + 0.2, sd * 1.7, 0.02), c = pt(T, i + o - 0.6, sd * 1.7, 0.02), d = pt(T, i + o + 0.8, 0, 0.02); if (sd > 0) quad(M, d, c, b, a, '#FFFDF7'); else quad(M, a, b, c, d, '#FFFDF7'); }); }); }
    // ligne de départ
    for (i = 0; i < 2; i++) for (j = 0; j < 10; j++) band(T, i * 0.8, i * 0.8 + 0.8, -hw + j * hw / 5, -hw + (j + 1) * hw / 5, 0.025, (i + j) % 2 ? INK : '#FFFFFF');
    // tremplins
    function ramp(P, r) {
      var n = r.bosse ? 4 : 1; for (var q = 0; q < n; q++) { var u0 = q / n, u1 = (q + 1) / n, h0 = r.bosse ? Math.sin(u0 * Math.PI) * r.h : u0 * r.h, h1 = r.bosse ? Math.sin(u1 * Math.PI) * r.h : u1 * r.h, k = r.bosse ? 12 : 6, wd = (r.l1 - r.l0) / k;
        for (var m = 0; m < k; m++) quad(M, pt(P, r.s + u0 * r.len, r.l0 + m * wd, h0 + 0.03), pt(P, r.s + u0 * r.len, r.l0 + (m + 1) * wd, h0 + 0.03), pt(P, r.s + u1 * r.len, r.l0 + (m + 1) * wd, h1 + 0.03), pt(P, r.s + u1 * r.len, r.l0 + m * wd, h1 + 0.03), r.bosse ? (m % 2 ? '#FFD23F' : INK) : (m % 2 ? A.c : '#FFFDF7')); }
      if (r.bosse) return; var e = r.s + r.len - 0.01; [[r.l0, -1], [r.l1, 1]].forEach(function (q) { var a = pt(P, r.s, q[0], 0), b = pt(P, e, q[0], r.h + 0.03), c = pt(P, e, q[0], 0); if (q[1] > 0) quad(M, a, c, b, b, INK); else quad(M, b, c, a, a, INK); }); quad(M, pt(P, e, r.l0, r.h), pt(P, e, r.l1, r.h), pt(P, e, r.l1, 0), pt(P, e, r.l0, 0), INK);
    }
    T.rampes.forEach(function (r) { ramp(T, r); });
    T.racc.forEach(function (P) {
      var hs = P.trous, a = hw - 0.6, b = P.L - hw + 0.6, c0 = hs.length ? hs[0].s : b;
      var glace = P.zones.some(function (z) { return z.k === 'glace'; });
      if (glace) { band(P, a, b, -P.hw, P.hw, 0.01, function (s) { return Math.floor(s / 2) % 2 ? '#BDEBFF' : '#DDF6FF'; }, 2); }
      else if (P.D.chute) { band(P, a, P.D.chute * P.L, -P.hw, P.hw, 0.01, function (s) { return Math.floor(s) % 2 ? A.c2 : '#FFFDF7'; }); var ya = P.p[0].y, yb = P.p[P.n - 1].y, se = P.D.chute * P.L; quad(M, pt(P, se - 0.01, -P.hw, 0), pt(P, se - 0.01, P.hw, 0), (function (q) { q[1] = yb; return q; })(pt(P, se - 0.01, P.hw, 0)), (function (q) { q[1] = yb; return q; })(pt(P, se - 0.01, -P.hw, 0)), '#C3ADDD'); band(P, se, b, -P.hw, P.hw, 0.01, function (s) { return Math.floor(s) % 2 ? A.c2 : '#FFFDF7'; }); }
      else { band(P, a, c0, -P.hw, P.hw, 0.01, function (s) { return Math.floor(s) % 2 ? A.c2 : sh(A.c2, 0.35); }); if (hs.length) { band(P, hs[0].s, hs[0].s + hs[0].len, -P.hw, P.hw, 0.006, '#141A2C'); band(P, hs[0].s + hs[0].len, b, -P.hw, P.hw, 0.01, A.c2); } }
      P.rampes.forEach(function (r) { ramp(P, r); });
      if (hs.length && hs[0].v === 'autos') { var n2 = Math.max(2, Math.round(hs[0].len / 2.4)); for (i = 0; i < n2; i++) { var q = C.pos(P, hs[0].s + (i + 0.5) * hs[0].len / n2, 0); car(q.x, 0, q.z, q.h + Math.PI / 2, ['#E63946', '#FFFDF7', '#2EE6A8', '#FFD23F'][i % 4], 0.82); } }
    });
    function car(x, y, z, h, col, s) { s = s || 1; voiture(function (gn, bx, by, bz, sx, sy, sz, c, rx, ry, rz) { if (gn === 'cyl10') { gn = 'box'; } var cs = Math.cos(h), sn = Math.sin(h); M.add(v.geo[gn], v.m4(x + (bx * cs + bz * sn) * s, y + by * s, z + (-bx * sn + bz * cs) * s, (rz ? sy : sx) * s, (rz ? 0.6 : sy) * s, (rz ? 0.6 : sz) * s, 0, h, 0), c, sh(c, -0.16)); }, col); }

    /* ---- rayons de part et d'autre ---- */
    var atlas = id === 'parking' ? null : tex(1024, 1024, function (c) { for (var k = 0; k < 8; k++) { c.save(); c.translate((k % 2) * 512, Math.floor(k / 2) * 256); c.beginPath(); c.rect(0, 0, 512, 256); c.clip(); cell(c, id, k, 512, 256); c.restore(); } });
    var Q = new Quads(THREE), H = A.h, PW = id === 'parking' ? 4.7 : id === 'galerie' ? 5.4 : 4.2, kc = 0, DEP = id === 'parking' ? 2 : 2.1, carCols = ['#E63946', '#3A86FF', '#FFD23F', '#F2F4FA', '#2EE6A8', '#9B5DE5', '#FF8A3D', '#5E6880'];
    function inside(x, z, P0, m) { // dans un autre couloir ?
      if (P0 !== T) { for (var a = 0; a < T.n; a += 1) { var p = T.p[a]; if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < (hw + m) * (hw + m)) return true; } }
      for (var r = 0; r < T.racc.length; r++) { var P = T.racc[r]; if (P === P0) continue; for (a = 0; a < P.n; a++) { p = P.p[a]; if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < (P.hw + m) * (P.hw + m)) return true; } }
      return false;
    }
    function panel(a, b, sd, ya, yb) {
      var dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.35) return; dx /= l; dz /= l; var ox = -dz * sd, oz = dx * sd, k = kc % 8, cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, y = Math.max(ya, yb), ry = Math.atan2(dx, dz);
      if (id === 'parking') { if (l > 4.2 && R() < 0.86) car(cx + ox * 1.15, 0, cz + oz * 1.15, ry + (R() < 0.5 ? Math.PI : 0), carCols[Math.floor(R() * 8)], 1); else if (l > 1) { M.add(v.geo.box, v.m4(cx + ox * 0.3, 0.35, cz + oz * 0.3, 0.3, 0.7, l, 0, ry, 0), '#FFD23F', '#2A2440'); } M.add(v.geo.box, v.m4(cx + ox * 0.08, 0.1, cz + oz * 0.08, 0.16, 0.2, l, 0, ry, 0), '#FFFDF7', '#C9CED8'); return; }
      var u0 = (k % 2) * 0.5 + 0.004, v1 = 1 - Math.floor(k / 2) * 0.25 - 0.004, v0 = v1 - 0.242, u1 = u0 + 0.492 * (id === 'galerie' ? 1 : 0.76) * Math.min(1, l / PW), h = H, A1 = [a[0], ya, a[1]], B1 = [b[0], yb, b[1]], A2 = [a[0], ya + h, a[1]], B2 = [b[0], yb + h, b[1]];
      if (sd < 0) Q.add(A1, B1, B2, A2, u0, v0, u1, v1); else Q.add(B1, A1, A2, B2, u0, v0, u1, v1);
      // dessus et dos du meuble
      var oA = [a[0] + ox * DEP, ya + h, a[1] + oz * DEP], oB = [b[0] + ox * DEP, yb + h, b[1] + oz * DEP], tc = id === 'jouets' ? ['#FF8A3D', '#3A86FF', '#FF4F9A', '#2EE6A8'][k % 4] : A.top;
      if (sd < 0) { quad(M, A2, B2, oB, oA, tc); quad(M, oA, oB, [oB[0], 0, oB[2]], [oA[0], 0, oA[2]], A.back); } else { quad(M, oA, oB, B2, A2, tc); quad(M, [oA[0], 0, oA[2]], [oB[0], 0, oB[2]], oB, oA, A.back); }
      M.add(v.geo.box, v.m4(cx + ox * 0.04, y + h - 0.02, cz + oz * 0.04, 0.16, 0.16, l + 0.05, 0, ry, 0), id === 'supermarche' ? '#FFD23F' : A.c);
      if (l > 2.5 && id !== 'galerie') for (var q = 0; q < 2; q++) { if (R() < 0.3) continue; var t = (R() - 0.5) * (l - 1.4), s = 0.5 + R() * 0.5, d = 0.7 + R() * 0.6, bx = cx + dx * t + ox * d, bz = cz + dz * t + oz * d, bc = id === 'entrepot' ? ['#C99B62', '#B98A52', '#D9B27A'][q] : id === 'jouets' ? carCols[Math.floor(R() * 8)] : ['#C99B62', '#E63946', '#2EAA5C', '#FFF4DC', '#3A86FF'][Math.floor(R() * 5)]; if (id === 'jouets' && R() < 0.4) M.add(v.geo.ico1, v.m4(bx, y + h + s * 0.6, bz, s * 1.3, s * 1.3, s * 1.3), bc); else M.add(v.geo.box, v.m4(bx, y + h + s * 0.45, bz, s * 1.3, s * 0.9, s, 0, ry + R(), 0), bc, sh(bc, -0.18)); }
    }
    function walls(P, s0, s1) {
      [-1, 1].forEach(function (sd) {
        var a = null, ya = 0, len = 0, prev = null, py = 0, lat = sd * (P.hw + 0.28);
        for (var s = s0; s <= s1 + 0.01; s += 0.5) {
          var q = C.pos(P, Math.min(s, s1), lat), p = [q.x, q.z];
          if (inside(q.x, q.z, P, 0.3)) { if (a) panel(a, prev, sd, ya, py); a = null; prev = null; kc++; continue; }
          if (!a) { a = p; ya = q.y; len = 0; } else len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
          prev = p; py = q.y;
          if (len >= PW) { panel(a, p, sd, ya, q.y); a = p; ya = q.y; len = 0; if (R() < 0.55 || id === 'galerie') kc++; }
        }
        if (a && prev) panel(a, prev, sd, ya, py); kc += 3;
      });
    }
    walls(T, 0, T.L); T.racc.forEach(function (P) { walls(P, 0, P.L); });
    /* ---- murs du bâtiment ---- */
    var WH = id === 'parking' ? 5.2 : id === 'entrepot' ? 11 : 8.5; [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]].forEach(function (w) { var n = 8; for (i = 0; i < n; i++) { var ax = w[0] + (w[2] - w[0]) * i / n, az = w[1] + (w[3] - w[1]) * i / n, bx = w[0] + (w[2] - w[0]) * (i + 1) / n, bz = w[1] + (w[3] - w[1]) * (i + 1) / n, c = i % 2 ? A.wall[0] : sh(A.wall[0], -0.06); quad(M, [bx, 0, bz], [ax, 0, az], [ax, WH, az], [bx, WH, bz], c); } var e = 0.05; quad(M, [w[2] * (1 - e * 0.02), WH * 0.62, w[3] * (1 - e * 0.02)], [w[0] * (1 - e * 0.02), WH * 0.62, w[1] * (1 - e * 0.02)], [w[0] * (1 - e * 0.02), WH * 0.74, w[1] * (1 - e * 0.02)], [w[2] * (1 - e * 0.02), WH * 0.74, w[3] * (1 - e * 0.02)], A.wall[1]); });
    /* ---- remplissage des zones vides ---- */
    var spots = [];
    for (var X = x0 + 4; X < x1 - 3; X += 6.5) for (var Z = z0 + 4; Z < z1 - 3; Z += 6.5) { var px = X + (R() - 0.5) * 1.5, pz = Z + (R() - 0.5) * 1.5, dm = 1e9; for (i = 0; i < T.n; i += 2) { var pp = T.p[i], dd = (pp.x - px) * (pp.x - px) + (pp.z - pz) * (pp.z - pz); if (dd < dm) dm = dd; } if (dm < (hw + 5) * (hw + 5) || inside(px, pz, T, 2.6)) continue; spots.push([px, pz]); }
    spots.forEach(function (q, n) { FILL[id](function (gn, x, y, z, sx, sy, sz, c, rx, ry, rz) { B(gn, q[0] + x, y, q[1] + z, sx, sy, sz, c, rx, ry, rz); }, n, R, function (x, z, h, c) { car(q[0] + x, 0, q[1] + z, h, c, 1); }); });
    // plafonniers au-dessus de la piste
    var lampM = v.merger(), LY = id === 'parking' ? 4.7 : id === 'entrepot' ? 8.6 : 7; for (i = 0; i < T.L; i += id === 'galerie' ? 22 : 13) { var lq = C.pos(T, i, 0), yy = LY + lq.y * 0.6; if (id === 'jouets') lampM.add(v.geo.ico1, v.m4(lq.x, yy, lq.z, 1, 1, 1), ['#FFF1A8', '#FFC2DD', '#C8F0FF'][Math.floor(i / 13) % 3]); else if (id === 'entrepot' || id === 'galerie') { lampM.add(v.geo.cone8, v.m4(lq.x, yy, lq.z, 1.7, 0.8, 1.7), A.lamp); } else lampM.add(v.geo.box, v.m4(lq.x, yy, lq.z, 0.4, 0.12, 5, 0, lq.h, 0), A.lamp); B('box', lq.x, yy + 0.18, lq.z, 0.6, 0.12, id === 'supermarche' || id === 'parking' ? 5.3 : 0.6, INK, 0, lq.h, 0); }
    var lampMat = mat({ vertexColors: true }, true), lamps = own(lampM.mesh(lampMat));
    if (A.ceil) { var ct = tex(128, 128, function (c) { c.fillStyle = A.ceil[0]; c.fillRect(0, 0, 128, 128); if (id === 'jouets') { c.fillStyle = '#FFFFFF'; [[40, 70, 20], [62, 62, 26], [86, 72, 18]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], q[2], 0, 7); c.fill(); }); } else { c.strokeStyle = A.ceil[1]; c.lineWidth = 8; c.strokeRect(0, 0, 128, 128); } }); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(fw / 9, fd / 9); var ce = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), mat({ map: ct }, true)); ce.rotation.x = Math.PI / 2; ce.position.set((x0 + x1) / 2, WH, (z0 + z1) / 2); own(ce); }
    else for (i = 0; i <= 8; i++) { B('box', x0 + fw * i / 8, WH + 1, (z0 + z1) / 2, 0.35, 0.5, fd, '#FFFFFF'); B('box', (x0 + x1) / 2, WH + 1, z0 + fd * i / 8, fw, 0.5, 0.35, '#FFFFFF'); }
    // portique de départ
    var sp = C.pos(T, 0, 0), sx = Math.cos(sp.h), sz = -Math.sin(sp.h);
    [-1, 1].forEach(function (d) { for (i = 0; i < 6; i++) B('box', sp.x + sx * d * (hw + 0.1), 0.45 + i * 0.9, sp.z + sz * d * (hw + 0.1), 0.5, 0.9, 0.5, i % 2 ? '#FFFDF7' : pal.accent, 0, sp.h); });
    B('box', sp.x, 5, sp.z, hw * 2 + 1, 1.5, 0.3, INK, 0, sp.h);
    own(M.mesh()); if (atlas) own(Q.mesh(mat({ map: atlas })));
    function board(txt, w, h, bg, col, x, y, z, ry, both) { var t = tex(512, Math.round(512 * h / w), function (c, W, H2) { c.fillStyle = bg; c.fillRect(0, 0, W, H2); c.lineWidth = 14; c.strokeStyle = INK; c.strokeRect(0, 0, W, H2); c.font = '400 ' + Math.round(H2 * 0.62) + 'px "Bagel Fat One","Arial Black",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; var k = Math.min(1, (W - 50) / c.measureText(txt).width); c.save(); c.translate(W / 2, H2 / 2 + H2 * 0.03); c.scale(k, 1); if (col !== INK) { c.lineWidth = 16; c.strokeText(txt, 0, 0); } c.fillStyle = col; c.fillText(txt, 0, 0); c.restore(); }); var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat({ map: t, side: both ? THREE.DoubleSide : THREE.FrontSide }, true)); m.position.set(x, y, z); m.rotation.y = ry; own(m); return m; }
    board('CADDIE DERBY', hw * 2 + 0.6, 1.3, pal.accent, '#FFFDF7', sp.x - Math.sin(sp.h) * 0.2, 5, sp.z - Math.cos(sp.h) * 0.2, sp.h + Math.PI); board('CADDIE DERBY', hw * 2 + 0.6, 1.3, pal.accent, '#FFFDF7', sp.x + Math.sin(sp.h) * 0.2, 5, sp.z + Math.cos(sp.h) * 0.2, sp.h);
    // panneaux suspendus
    var NOMS = { supermarche: ['Fruits', 'Conserves', 'Biscuits', 'Surgelés', 'Boissons', 'Lessive'], parking: ['Sortie', 'Niveau −1', 'Caisse', 'Rangée B', 'Sens unique', 'Ralentir'], entrepot: ['Quai 7', 'Travée C', 'Fragile', 'Haut ↑', 'Retours', 'Quai 3'], galerie: ['Étage', 'Cinéma', 'Mode', 'Glaces', 'Sortie', 'Accueil'], jouets: ['Peluches', 'Cubes', 'Trains', 'Ballons', 'Robots', 'Billes'] }[id];
    for (i = 0; i < 6; i++) { var qs = C.pos(T, (0.08 + i / 6) * T.L, 0), hy = (id === 'parking' ? 3.9 : 5.4) + qs.y; board(NOMS[i], 4.2, 1.05, i % 2 ? A.c2 : A.c, i % 2 ? INK : '#FFFDF7', qs.x, hy, qs.z, qs.h + Math.PI); }
    // enseigne des raccourcis
    T.racc.forEach(function (P) { var q = C.pos(P, hw + 0.6, 0); board(P.nom, P.hw * 2 + 0.4, 0.8, '#FFFDF7', '#E63946', q.x, q.y + 3.1, q.z, q.h + Math.PI); });
    // clin d'œil au thème choisi
    var names = v.decoNames(), dn = ((theme && theme.deco) || []).filter(function (n) { return names.indexOf(n) >= 0; });
    if (dn.length) spots.slice().sort(function () { return R() - 0.5; }).slice(0, 5).forEach(function (q, n) { var d = v.deco(dn[n % dn.length], q[0], 0.9, q[1], 1.7); geos.push(d.geometry); g.add(d); });

    /* ---- objets animés ---- */
    var W = { g: g, T: T, A: A, obs: [], zones: [], basics: basics, tick: tick, dispose: dispose, x0: x0, x1: x1, z0: z0, z1: z1 };
    var chev = tex(64, 64, function (c) { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#C9CED8'; c.beginPath(); c.moveTo(0, 44); c.lineTo(32, 12); c.lineTo(64, 44); c.lineTo(64, 64); c.lineTo(32, 32); c.lineTo(0, 64); c.fill(); });
    chev.wrapS = chev.wrapT = THREE.RepeatWrapping;
    function zone(P, z) {
      var t2 = chev.clone(); t2.needsUpdate = true; t2.repeat.set(1, 1); texs.push(t2); var q = new Quads(THREE), st = 1, wd = z.l1 - z.l0, nu = Math.max(1, Math.round(wd / 1.6)); for (var s = 0; s < z.len; s += st) { var e = Math.min(z.len, s + st); q.add(pt(P, z.s + s, z.l1, 0.035), pt(P, z.s + s, z.l0, 0.035), pt(P, z.s + e, z.l0, 0.035), pt(P, z.s + e, z.l1, 0.035), 0, s / 1.6, nu, e / 1.6); }
      q.p.length && (function () { for (var a = 0; a < q.p.length; a += 9) { for (var b = 0; b < 3; b++) { var tmpv = q.p[a + 3 + b]; q.p[a + 3 + b] = q.p[a + 6 + b]; q.p[a + 6 + b] = tmpv; } } for (a = 0; a < q.u.length; a += 6) { for (b = 0; b < 2; b++) { tmpv = q.u[a + 2 + b]; q.u[a + 2 + b] = q.u[a + 4 + b]; q.u[a + 4 + b] = tmpv; } } })();
      var c = z.k === 'or' ? '#FFC21A' : z.v > 0 ? '#3DDC84' : '#FF6B6B', m = own(q.mesh(mat({ map: t2, color: new THREE.Color(c), side: THREE.DoubleSide }, true))); W.zones.push({ t: t2, v: z.k === 'or' ? 3 : z.v * 0.6, m: m });
    }
    T.zones.forEach(function (z) { zone(T, z); }); T.racc.forEach(function (P) { P.zones.forEach(function (z) { if (z.k === 'tapis') zone(P, z); }); });
    T.obs.forEach(function (o) {
      var P = o.path ? T.racc[o.path - 1] : T, root = new THREE.Group(), x = { o: o, root: root, on: true, k: 1, parts: [] };
      if (o.k === 'porte') {
        var q = C.pos(P, o.s, (o.lat0 + o.lat1) / 2), w = o.lat1 - o.lat0 + 0.6, m2 = v.merger(), b2 = builder(v, m2); root.position.set(q.x, q.y, q.z); root.rotation.y = q.h;
        if (o.v === 'barriere') { var sdg = o.lat0 < -3 ? 1 : -1; for (i = 0; i < 6; i++) b2('box', -sdg * (i + 0.5) * w / 6, 0, 0, w / 6, 0.22, 0.12, i % 2 ? '#FFFFFF' : '#E63946'); var arm = new THREE.Mesh(m2.geometry(), v.vmat); geos.push(arm.geometry); arm.position.set(sdg * w / 2, 0.95, 0); root.add(arm); x.arm = arm; x.sd = sdg; var m3 = v.merger(); builder(v, m3)('box', sdg * (w / 2 + 0.2), 0.7, 0, 0.6, 1.4, 0.6, '#FFD23F'); var po = new THREE.Mesh(m3.geometry(), v.vmat); geos.push(po.geometry); root.add(po); }
        else if (o.v === 'presse') { b2('box', 0, 0.75, 0, w, 1.5, 1.4, '#FF8A3D'); b2('box', 0, 0.08, 0, w + 0.02, 0.18, 1.42, INK); b2('box', 0, 3, 0, 0.5, 3, 0.5, '#8A93AB'); for (i = 0; i < 4; i++) b2('box', -w / 2 + (i + 0.5) * w / 4, 0.9, 0.72, w / 9, 0.9, 0.03, INK, 0, 0, 0.4); }
        else { b2('box', 0, 1.15, 0, w, 2.3, 0.22, '#DDF6FF'); for (i = 0; i < 4; i++) b2('box', -w / 2 + (i + 0.5) * w / 4, 1.15, 0.12, 0.1, 2.2, 0.04, '#8FD3F0'); b2('box', 0, 1.5, 0.14, 1.1, 0.5, 0.04, '#3A86FF'); }
        if (!x.arm) { var me = new THREE.Mesh(m2.geometry(), v.vmat); geos.push(me.geometry); root.add(me); x.door = me; var fr = v.merger(), bf = builder(v, fr); [-1, 1].forEach(function (d) { bf('box', d * (w / 2 + 0.15), 1.4, 0, 0.3, 2.8, 0.5, INK); }); bf('box', 0, 2.85, 0, w + 0.6, 0.3, 0.5, INK); var fm = new THREE.Mesh(fr.geometry(), v.vmat); geos.push(fm.geometry); root.add(fm); }
      } else if (o.balaye) { for (i = 0; i < o.n; i++) { var c1 = CV.model(v, i ? 'wagon' : 'loco'); root.add(c1); x.parts.push(c1); } root.position.set(0, 0, 0); var rm = v.merger(), rb = builder(v, rm), rq = C.pos(P, o.s, 0), A9 = P.p[rq.i], rh = Math.atan2(A9.nx, A9.nz); [-0.5, 0.5].forEach(function (d) { rm.add(v.geo.box, v.m4(rq.x + A9.tx * d, 0.05, rq.z + A9.tz * d, 0.14, 0.1, hw * 2 + 3, 0, rh, 0), '#C9CED8'); }); for (i = -6; i <= 6; i++) rm.add(v.geo.box, v.m4(rq.x + A9.nx * i, 0.025, rq.z + A9.nz * i, 1.7, 0.05, 0.35, 0, rh, 0), '#8B5A2B'); var rr2 = new THREE.Mesh(rm.geometry(), v.vmat); geos.push(rr2.geometry); g.add(rr2); }
      else {
        var nm = MODELS[o.v] ? o.v : 'pyr', me2 = CV.model(v, nm); root.add(me2); x.main = me2; if (o.v === 'diable') { x.clown = CV.model(v, 'clown'); x.clown.position.y = 0.7; root.add(x.clown); }
        if (!o.mov) { root.position.set(o.x, o.y, o.z); root.rotation.y = o.h + Math.PI; }
      }
      g.add(root); W.obs.push(x);
    });
    var tmp = [];
    function tick(dt, t, brk) {
      W.zones.forEach(function (z) { z.t.offset.y = (z.t.offset.y - z.v * dt) % 1; });
      W.obs.forEach(function (x, n) {
        var o = x.o;
        if (o.k === 'porte') { var op = C.doorOpen(o, t); if (x.arm) x.arm.rotation.z = x.sd * -op * 1.25; else if (o.v === 'presse') x.door.position.y = op * 2.1 ; else { x.door.position.x = op * (o.lat1 - o.lat0 + 0.4); x.door.scale.x = 1 - op * 0.8; } return; }
        if (o.balaye) { C.obsAt(T, o, t, tmp); tmp.forEach(function (c, i2) { var p = x.parts[i2]; p.visible = c[2] > 0; p.position.set(c[0], c[4], c[1]); p.rotation.y = c[3]; }); return; }
        if (o.mov) { C.obsAt(T, o, t, tmp); var c = tmp[0]; x.root.position.set(c[0], c[4], c[1]); if (o.v === 'ballon' || o.v === 'bille') { x.main.position.y = o.v === 'ballon' ? Math.abs(Math.sin(t * 3)) * 0.8 : 0; x.main.rotation.y = t * 1.5; } else { var dh = CC().wrapA(c[3] - x.root.rotation.y); x.root.rotation.y += dh * Math.min(1, dt * 8); x.root.position.y += o.v === 'mamie' || o.v === 'pigeon' ? Math.abs(Math.sin(t * 7)) * 0.1 : 0; } return; }
        if (x.clown) { x.pop = Math.max(0, (x.pop || 0) - dt * 1.6); var ks = 0.45 + Math.sin(t * 3 + n) * 0.06 + x.pop * 1.1; x.clown.scale.set(1, ks, 1); return; }
        var on = brk.charAt(n) !== '0'; x.k += ((on ? 1 : 0) - x.k) * Math.min(1, dt * (on ? 5 : 30)); x.root.visible = x.k > 0.03; x.root.scale.setScalar(Math.max(0.01, x.k));
      });
    }
    function dispose() { v.scene.remove(g); geos.forEach(function (q) { q.dispose(); }); mats.forEach(function (q) { q.dispose(); }); texs.forEach(function (q) { q.dispose(); }); }
    v.scene.add(g);
    return W;
  };

  /* éléments posés dans les espaces vides : b(forme, x, y, z, …) relatif à l'emplacement */
  var FILL = {
    supermarche: function (b, n, R) {
      if (n % 3 === 0) { b('box', 0, 0.45, 0, 3.2, 0.9, 2.4, '#B9814A'); for (var i = 0; i < 9; i++) b('sph', -1.1 + (i % 3) * 1.1, 1.05, -0.8 + Math.floor(i / 3) * 0.8, 0.95, 0.7, 0.75, ['#FF8A3D', '#7CCB5A', '#E63946'][i % 3]); b('box', 0, 2.2, 0, 2.2, 0.8, 0.1, '#FFD23F'); b('box', 0, 1.6, 0, 0.1, 1, 0.1, INK); }
      else if (n % 3 === 1) { b('box', 0, 0.55, 0, 1.4, 1.1, 4, '#FFFDF7'); b('box', 0, 1.13, 0.3, 1, 0.08, 3, '#3A3560'); b('box', 0.2, 1.6, -1.6, 0.8, 0.7, 0.3, '#5E6880'); b('box', 0, 2.9, -1.6, 0.12, 1.9, 0.12, INK); b('box', 0, 3.9, -1.6, 1.1, 0.7, 0.2, R() < 0.5 ? '#2EE6A8' : '#E63946'); }
      else for (var j = 0; j < 3; j++) { b('box', -1.4 + j * 1.4, 0.6, 0, 1.2, 1.2, 1.2, ['#E63946', '#FFD23F', '#2EAA5C'][j]); if (j < 2) b('box', -0.7 + j * 1.4, 1.75, 0, 1.1, 1.1, 1.1, ['#3A86FF', '#FF8A3D'][j]); }
    },
    parking: function (b, n, R, car) {
      if (n % 4 === 0) { for (var i = 0; i < 6; i++) b('box', 0, 0.45 + i * 0.9, 0, 1.2, 0.9, 1.2, i < 2 ? (i % 2 ? INK : '#FFD23F') : '#7A8199'); b('box', 0, 5.1, 0, 2.4, 0.4, 2.4, '#6B7289'); }
      else { car(0, 0, Math.floor(R() * 2) * Math.PI + 1.57 * (n % 2), ['#E63946', '#3A86FF', '#FFD23F', '#F2F4FA', '#2EE6A8', '#9B5DE5', '#FF8A3D'][Math.floor(R() * 7)]); b('box', -2.6, 0.01, 0, 0.12, 0.03, 4.6, '#FFFDF7'); b('box', 2.6, 0.01, 0, 0.12, 0.03, 4.6, '#FFFDF7'); }
    },
    entrepot: function (b, n, R) {
      if (n % 5 === 4) { b('box', 0, 3, 0, 3.4, 6, 2.6, ['#E63946', '#2F7DD1', '#2EAA5C'][Math.floor(R() * 3)]); for (var i = 0; i < 5; i++) b('box', -1.4 + i * 0.7, 3, 1.32, 0.16, 5.6, 0.08, '#26304A'); }
      else { b('box', 0, 0.12, 0, 3.2, 0.2, 2.6, '#C9853C'); var h = 1 + Math.floor(R() * 3); for (var k = 0; k < h; k++) for (var j = 0; j < 2; j++) { b('box', -0.8 + j * 1.6, 0.85 + k * 1.25, 0, 1.5, 1.2, 2.3, (k + j) % 2 ? '#C99B62' : '#D9B27A'); b('box', -0.8 + j * 1.6, 0.86 + k * 1.25, 0, 0.24, 1.22, 2.34, '#FFF4DC'); } }
    },
    galerie: function (b, n) {
      if (n % 3 === 0) { b('cyl24', 0, 0.35, 0, 1.7, 0.7, 1.7, '#FFFDF7'); b('cyl24', 0, 0.72, 0, 1.5, 0.08, 1.5, '#8B5A2B'); plante(b, 0, 0, 2.2); }
      else if (n % 3 === 1) { b('box', 0, 0.5, 0, 2.6, 1, 2.6, '#FF7EB6'); b('box', 0, 1.05, 0, 2.8, 0.12, 2.8, '#FFFDF7'); [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]].forEach(function (q) { b('box', q[0], 1.9, q[1], 0.12, 1.7, 0.12, '#9B5DE5'); }); b('cone8', 0, 3.2, 0, 4.4, 1.1, 4.4, '#FFD23F'); }
      else { b('box', 0, 0.45, 0, 3, 0.16, 0.9, '#C98B4E'); b('box', -1.1, 0.2, 0, 0.2, 0.4, 0.8, INK); b('box', 1.1, 0.2, 0, 0.2, 0.4, 0.8, INK); b('cyl10', 0, 1.9, -1.3, 0.16, 3.8, 0.16, INK); b('box', 0, 3.4, -1.3, 1.5, 1.9, 0.14, '#3DC7D6'); }
    },
    jouets: function (b, n, R) {
      var c = ['#E63946', '#3A86FF', '#FFD23F', '#2EAA5C', '#9B5DE5', '#FF8A3D'];
      if (n % 4 === 0) { var f = n % 8 ? '#FF9CC8' : '#C98B4E'; b('sph', 0, 1.5, 0, 3, 3, 2.6, f); b('sph', 0, 3.6, 0.1, 2.2, 2, 2, f); b('sph', -0.85, 4.5, 0, 0.8, 0.8, 0.5, f); b('sph', 0.85, 4.5, 0, 0.8, 0.8, 0.5, f); b('sph', 0, 3.3, 1, 0.9, 0.7, 0.5, '#FFF4E0'); b('sph', -0.4, 3.9, 1, 0.22, 0.26, 0.14, INK); b('sph', 0.4, 3.9, 1, 0.22, 0.26, 0.14, INK); b('sph', -1.4, 1.8, 0.8, 0.9, 1.4, 0.9, f); b('sph', 1.4, 1.8, 0.8, 0.9, 1.4, 0.9, f); }
      else { for (var i = 0; i < 3; i++) { var k = Math.floor(R() * 6), y = i < 2 ? 0.8 : 2.4, x = i < 2 ? -0.95 + i * 1.9 : 0; b('box', x, y, 0, 1.6, 1.6, 1.6, c[k], 0, R() * 0.5); b('box', x, y, 0, 1, 1, 1.64, '#FFFDF7', 0, 0); } if (n % 2) b('cone6', 0, 4, 0, 1.1, 1.5, 1.1, c[n % 6]); }
    }
  };

  /* ------------------------------ carte miniature ------------------------------ */
  CV.map = function (cv, T) {
    var g = cv.getContext('2d'), W = cv.width, H = cv.height, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; T.p.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
    var k = Math.min((W - 26) / (x1 - x0), (H - 26) / (z1 - z0)), ox = (W - (x1 - x0) * k) / 2 - x0 * k, oz = (H - (z1 - z0) * k) / 2 - z0 * k, A = AMB[T.id];
    var base = document.createElement('canvas'); base.width = W; base.height = H; var b = base.getContext('2d');
    function line(P, w, c, close) { b.beginPath(); P.p.forEach(function (p, i) { b[i ? 'lineTo' : 'moveTo'](p.x * k + ox, p.z * k + oz); }); if (close) b.closePath(); b.lineWidth = w; b.strokeStyle = c; b.lineJoin = 'round'; b.stroke(); }
    line(T, 15, INK, true); T.racc.forEach(function (P) { line(P, 8, INK); }); line(T, 9, '#FFFDF7', true); T.racc.forEach(function (P) { line(P, 3, A.c2); });
    var s = T.p[0]; b.fillStyle = '#E63946'; b.fillRect(s.x * k + ox - 3, s.z * k + oz - 8, 5, 16);
    return function (list) { g.clearRect(0, 0, W, H); g.drawImage(base, 0, 0); list.forEach(function (q) { g.beginPath(); g.arc(q.x * k + ox, q.z * k + oz, q.me ? 10 : 7, 0, 7); g.fillStyle = q.c; g.fill(); g.lineWidth = q.me ? 5 : 3; g.strokeStyle = q.me ? '#FFFFFF' : INK; g.stroke(); if (q.me) { g.beginPath(); g.arc(q.x * k + ox, q.z * k + oz, 12.5, 0, 7); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); } }); };
  };
})(typeof window !== 'undefined' ? window : globalThis);
