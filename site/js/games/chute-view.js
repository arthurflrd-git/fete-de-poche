/* Chute Libre — affichage (three.js via Party3D) : mount / render / unmount.
 * Le décor est reconstruit à l'identique depuis (circuit, graine). Mon personnage est prédit avec la même physique
 * que l'hôte puis recalé en douceur ; les autres sont interpolés. Repère 3D : z = −d (on descend vers le fond de l'écran).
 */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', V = null, TAU = Math.PI * 2;
  function K() { return global.ChuteCore; }
  function P3() { return global.Party3D; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ord(n) { return n === 1 ? '1er' : n + 'e'; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  /* ================================ univers ================================ */
  // g1/g2 : sol en bandes ; sd : tranche ; sl/sl2 : toboggan ; so/so2 : sol glissant ; ra : bords ; a1..a4 : accents
  var STY = {
    foire: { sky: ['#FF8F7A', '#FFC79E', '#FFEFD8'], fog: '#FFDDBB', sea: '#FFE9CF', cl: '#FFF7EA', g1: '#FFF1D6', g2: '#FF6B6B', sd: '#B8324B', sl: '#38BDF0', sl2: '#2AA3DA', so: '#FF9BD2', so2: '#FFB9E0', ra: '#FFC93C', a1: '#FF3D6E', a2: '#FFC93C', a3: '#2EC4B6', a4: '#7B5BE0', pole: '#C96A5A' },
    dejeuner: { sky: ['#6FC8F2', '#C4ECFF', '#FFF4D9'], fog: '#E6F5FA', sea: '#FFF9EA', cl: '#FFFFFF', g1: '#F4C77E', g2: '#E3A052', sd: '#A9642A', sl: '#D97B1F', sl2: '#C2661A', so: '#FFE36E', so2: '#FFEE9E', ra: '#FFFAF0', a1: '#F2385A', a2: '#FFD23F', a3: '#4FB477', a4: '#5A8DEE', pole: '#C98A50' },
    buanderie: { sky: ['#5E82F5', '#A9C9FF', '#F0F6FF'], fog: '#DCE9FF', sea: '#F4F9FF', cl: '#FFFFFF', g1: '#E4EEFF', g2: '#7FB4FF', sd: '#4C6FD0', sl: '#4FD6D2', sl2: '#39BDBE', so: '#7FE0D2', so2: '#A8EDE3', ra: '#FF8FB8', a1: '#FF6FA5', a2: '#FFD23F', a3: '#3BC9A7', a4: '#5B5BD6', pole: '#8AA6E0' },
    chantier: { sky: ['#F0963C', '#FFD48A', '#FFF3D4'], fog: '#FFE6B8', sea: '#FFEFCF', cl: '#FFFAEC', g1: '#B4BCCB', g2: '#97A1B4', sd: '#5A6377', sl: '#FFB01F', sl2: '#F09A10', so: '#8FD3E8', so2: '#B6E6F3', ra: '#FFC21A', a1: '#FF5A2C', a2: '#FFC21A', a3: '#2F9E8F', a4: '#3D5A9E', pole: '#6D7689' },
    jouets: { sky: ['#4A3AA0', '#9B78DB', '#FFC6DC'], fog: '#D9B3E6', sea: '#F2CDEB', cl: '#FFE6F4', g1: '#6FDB9A', g2: '#4CC47E', sd: '#2A8656', sl: '#FF9F1C', sl2: '#F0880A', so: '#6FC7FF', so2: '#9ADAFF', ra: '#3A86FF', a1: '#FF4F6D', a2: '#FFD23F', a3: '#3A86FF', a4: '#9B5DE5', pole: '#8C6BC9' }
  };

  /* ---------- objets de décor flottants, par univers : f(M, G, m4, x, y, z, s, q) ---------- */
  var PROPS = {
    foire: [
      function (M, G, m, x, y, z, s) { // chapiteau
        for (var i = 0; i < 6; i++) { var a = i * TAU / 6; M.add(G.box, m(x + Math.sin(a) * 1.1 * s, y + 0.8 * s, z + Math.cos(a) * 1.1 * s, 1.25 * s, 1.6 * s, 0.1 * s, 0, a, 0), i % 2 ? '#FFF1D6' : '#FF3D6E'); }
        M.add(G.cone6, m(x, y + 2.3 * s, z, 1.7 * s, 1.5 * s, 1.7 * s, 0, 0.52, 0), '#FF3D6E', '#D82A58'); M.add(G.cyl10, m(x, y + 3.2 * s, z, 0.08 * s, 0.7 * s, 0.08 * s), INK); M.add(G.box, m(x + 0.28 * s, y + 3.4 * s, z, 0.5 * s, 0.28 * s, 0.04 * s), '#FFC93C');
        isle(M, G, m, x, y, z, 1.9 * s, '#8EDB6A', '#C96A5A');
      },
      function (M, G, m, x, y, z, s) { // grande roue
        M.add(G.tor, m(x, y + 2.4 * s, z, 4.2 * s, 4.2 * s, 1 * s), '#FFC93C'); M.add(G.cyl10, m(x, y + 2.4 * s, z, 0.7 * s, 0.7 * s, 0.7 * s, Math.PI / 2, 0, 0), '#FF3D6E');
        for (var i = 0; i < 8; i++) { var a = i * TAU / 8; M.add(G.box, m(x + Math.cos(a) * 1.05 * s, y + 2.4 * s + Math.sin(a) * 1.05 * s, z, 2 * s, 0.09 * s, 0.09 * s, 0, 0, a), '#FFF1D6'); M.add(G.sph, m(x + Math.cos(a) * 2.1 * s, y + 2.2 * s + Math.sin(a) * 2.1 * s, z, 0.62 * s, 0.7 * s, 0.62 * s), ['#FF3D6E', '#2EC4B6', '#7B5BE0', '#FFC93C'][i % 4]); }
        [-1, 1].forEach(function (d) { M.add(G.box, m(x + d * 0.8 * s, y + 0.8 * s, z - 0.3 * s, 0.16 * s, 3.4 * s, 0.16 * s, 0, 0, d * 0.42), '#7B5BE0'); });
        isle(M, G, m, x, y - 0.6 * s, z, 1.7 * s, '#8EDB6A', '#C96A5A');
      },
      function (M, G, m, x, y, z, s) { // ballons
        [[0, 0, '#FF3D6E'], [0.7, 0.5, '#2EC4B6'], [-0.6, 0.6, '#FFC93C'], [0.1, 1.1, '#7B5BE0']].forEach(function (b) { M.add(G.ico1, m(x + b[0] * s, y + 2 * s + b[1] * s, z, 0.85 * s, 1.05 * s, 0.85 * s), b[2]); M.add(G.box, m(x + b[0] * 0.5 * s, y + 0.9 * s + b[1] * 0.5 * s, z, 0.03 * s, 1.7 * s, 0.03 * s, 0, 0, -b[0] * 0.5), INK); });
      },
      function (M, G, m, x, y, z, s) { // sucette géante
        M.add(G.cyl10, m(x, y + 1 * s, z, 0.18 * s, 3 * s, 0.18 * s), '#FFFFFF'); M.add(G.cyl24, m(x, y + 3 * s, z, 1.1 * s, 0.35 * s, 1.1 * s, Math.PI / 2, 0, 0), '#FF9BD2'); M.add(G.tor, m(x, y + 3 * s, z + 0.2 * s, 1.5 * s, 1.5 * s, 0.4 * s), '#FFFFFF'); M.add(G.tor, m(x, y + 3 * s, z + 0.22 * s, 0.7 * s, 0.7 * s, 0.4 * s), '#FF3D6E');
      },
      function (M, G, m, x, y, z, s) { // pop-corn
        M.add(G.box, m(x, y + 0.9 * s, z, 1.5 * s, 1.8 * s, 1.1 * s), '#FFF1D6'); [-0.5, 0, 0.5].forEach(function (d) { M.add(G.box, m(x + d * s, y + 0.9 * s, z, 0.25 * s, 1.82 * s, 1.14 * s), '#FF3D6E'); });
        for (var i = 0; i < 9; i++) M.add(G.dode, m(x + (i % 3 - 1) * 0.5 * s, y + (1.95 + (i % 2) * 0.25) * s, z + (Math.floor(i / 3) - 1) * 0.35 * s, 0.6 * s, 0.5 * s, 0.6 * s, i, i, 0), i % 2 ? '#FFF7D6' : '#FFE08A');
      }
    ],
    dejeuner: [
      function (M, G, m, x, y, z, s) { // œuf au plat sur assiette
        M.add(G.cyl24, m(x, y, z, 2.1 * s, 0.2 * s, 2.1 * s, 0.25, 0, 0.12), '#FFFFFF', '#BFD9EE'); M.add(G.cyl10, m(x, y + 0.2 * s, z, 2.6 * s, 0.16 * s, 2.2 * s, 0.25, 0.4, 0.12), '#FFFDF4', '#F1E7D0'); M.add(G.sph, m(x + 0.1 * s, y + 0.35 * s, z, 1.1 * s, 0.7 * s, 1.1 * s), '#FFC02E');
      },
      function (M, G, m, x, y, z, s) { // croissant
        for (var i = 0; i < 7; i++) { var a = -1.25 + i * 0.42, w = 1 - Math.abs(i - 3) * 0.2; M.add(G.ico1, m(x + Math.sin(a) * 1.4 * s, y + 0.8 * s + Math.cos(a) * 1.0 * s, z, 1.0 * w * s, 1.25 * w * s, 1.05 * w * s, 0, 0, -a), i % 2 ? '#E8963C' : '#D9822B'); }
      },
      function (M, G, m, x, y, z, s) { // brique de lait
        M.add(G.box, m(x, y + 1.1 * s, z, 1.4 * s, 2.2 * s, 1.4 * s, 0, 0.5, 0.1), '#FFFFFF'); M.add(G.box, m(x, y + 0.8 * s, z, 1.43 * s, 0.7 * s, 1.43 * s, 0, 0.5, 0.1), '#5A8DEE'); M.add(G.cone6, m(x - 0.12 * s, y + 2.5 * s, z, 0.95 * s, 0.8 * s, 0.95 * s, 0, 0.5, 0.1), '#EAF3FF'); M.add(G.cyl10, m(x + 0.25 * s, y + 2.6 * s, z + 0.35 * s, 0.35 * s, 0.3 * s, 0.35 * s), '#F2385A');
      },
      function (M, G, m, x, y, z, s) { // fraise
        M.add(G.sph, m(x, y + 1.3 * s, z, 1.9 * s, 1.5 * s, 1.9 * s), '#F2385A'); M.add(G.cone8, m(x, y + 0.6 * s, z, 1.75 * s, 1.5 * s, 1.75 * s, Math.PI, 0, 0), '#F2385A', '#D42348'); for (var i = 0; i < 5; i++) { var a = i * 1.2566; M.add(G.box, m(x + Math.cos(a) * 0.4 * s, y + 2.05 * s, z + Math.sin(a) * 0.4 * s, 0.8 * s, 0.1 * s, 0.35 * s, 0, -a, -0.25), '#4FB477'); }
        for (i = 0; i < 8; i++) { a = i * 0.785; M.add(G.box, m(x + Math.cos(a) * 0.9 * s, y + (1 + (i % 2) * 0.4) * s, z + Math.sin(a) * 0.9 * s, 0.09 * s, 0.16 * s, 0.09 * s), '#FFE08A'); }
      },
      function (M, G, m, x, y, z, s) { // mug fumant
        M.add(G.cyl10, m(x, y + 0.9 * s, z, 1.9 * s, 1.8 * s, 1.9 * s), '#4FB477', '#3E9A62'); M.add(G.cyl10, m(x, y + 1.82 * s, z, 1.6 * s, 0.06 * s, 1.6 * s), '#6B3E1E'); M.add(G.tor, m(x + 1.1 * s, y + 0.9 * s, z, 1.1 * s, 1.1 * s, 1 * s), '#3E9A62'); M.add(G.ico, m(x, y + 2.6 * s, z, 0.5 * s), '#FFFFFF'); M.add(G.ico, m(x + 0.2 * s, y + 3.2 * s, z, 0.7 * s), '#FFFFFF');
      },
      function (M, G, m, x, y, z, s) { // céréales
        [[0, 0, '#F2385A'], [1.3, 0.7, '#FFD23F'], [-1.1, 0.9, '#5A8DEE'], [0.3, 1.7, '#4FB477']].forEach(function (c, i) { M.add(G.tor, m(x + c[0] * s, y + c[1] * s + s, z, 1.3 * s, 1.3 * s, 1.5 * s, i, i * 0.7, 0), c[2]); });
      }
    ],
    buanderie: [
      function (M, G, m, x, y, z, s) { // machine à laver
        M.add(G.box, m(x, y + 1.3 * s, z, 2.2 * s, 2.6 * s, 1.9 * s), '#FFFFFF', '#E3ECFA'); M.add(G.cyl24, m(x, y + 1.15 * s, z + 0.96 * s, 0.82 * s, 0.14 * s, 0.82 * s, Math.PI / 2, 0, 0), '#B9C7E3'); M.add(G.cyl24, m(x, y + 1.15 * s, z + 1.02 * s, 0.62 * s, 0.14 * s, 0.62 * s, Math.PI / 2, 0, 0), '#4FD6D2'); M.add(G.box, m(x, y + 2.3 * s, z + 0.97 * s, 2 * s, 0.35 * s, 0.06 * s), '#5B5BD6'); M.add(G.cyl10, m(x + 0.7 * s, y + 2.3 * s, z + 1.02 * s, 0.26 * s, 0.1 * s, 0.26 * s, Math.PI / 2, 0, 0), '#FFD23F');
        isle(M, G, m, x, y, z, 1.9 * s, '#CFE3FF', '#8AA6E0');
      },
      function (M, G, m, x, y, z, s) { // corde à linge
        [-2, 2].forEach(function (d) { M.add(G.cyl10, m(x + d * s, y + 1.3 * s, z, 0.16 * s, 3.4 * s, 0.16 * s), '#B0794A'); });
        M.add(G.box, m(x, y + 2.8 * s, z, 4 * s, 0.05 * s, 0.05 * s), INK);
        [['#FF6FA5', -1.3], ['#FFD23F', 0], ['#3BC9A7', 1.25]].forEach(function (c, i) { M.add(G.box, m(x + c[1] * s, y + 2.15 * s, z, 0.8 * s, 1.15 * s, 0.09 * s, 0.1 * (i - 1), 0, 0), c[0]); if (i !== 1) [-0.5, 0.5].forEach(function (e) { M.add(G.box, m(x + c[1] * s + e * s, y + 2.5 * s, z, 0.4 * s, 0.4 * s, 0.09 * s, 0, 0, e * 0.9), c[0]); }); });
      },
      function (M, G, m, x, y, z, s) { // bidon de lessive
        M.add(G.box, m(x, y + 1.1 * s, z, 1.5 * s, 2.2 * s, 0.9 * s), '#FF6FA5', '#E3578E'); M.add(G.cyl10, m(x - 0.3 * s, y + 2.45 * s, z, 0.7 * s, 0.6 * s, 0.7 * s), '#5B5BD6'); M.add(G.tor, m(x + 0.55 * s, y + 1.9 * s, z, 0.9 * s, 0.9 * s, 0.8 * s), '#E3578E'); M.add(G.cyl24, m(x, y + 1.05 * s, z + 0.46 * s, 0.5 * s, 0.05 * s, 0.5 * s, Math.PI / 2, 0, 0), '#FFFFFF');
      },
      function (M, G, m, x, y, z, s) { // chaussette
        M.add(G.cyl10, m(x, y + 1.7 * s, z, 0.9 * s, 1.9 * s, 0.9 * s), '#FFFFFF'); M.add(G.cyl10, m(x, y + 2.4 * s, z, 0.96 * s, 0.35 * s, 0.96 * s), '#FF6FA5'); M.add(G.cyl10, m(x, y + 1.7 * s, z, 0.95 * s, 0.25 * s, 0.95 * s), '#5B5BD6'); M.add(G.sph, m(x + 0.35 * s, y + 0.6 * s, z, 1.7 * s, 0.95 * s, 0.95 * s), '#FFFFFF'); M.add(G.sph, m(x + 0.95 * s, y + 0.6 * s, z, 0.7 * s, 0.8 * s, 0.85 * s), '#FF6FA5');
      },
      function (M, G, m, x, y, z, s) { // bulles
        [[0, 0, 1.5], [1.2, 0.8, 0.9], [-1, 1, 1.1], [0.3, 1.8, 0.7], [-0.4, -1, 0.8]].forEach(function (b, i) { M.add(G.ico1, m(x + b[0] * s, y + 1.2 * s + b[1] * s, z, b[2] * s), i % 2 ? '#D6F6FF' : '#F3D9FF'); M.add(G.sph, m(x + (b[0] - b[2] * 0.2) * s, y + (1.2 + b[1] + b[2] * 0.22) * s, z + b[2] * 0.4 * s, 0.2 * b[2] * s), '#FFFFFF'); });
      }
    ],
    chantier: [
      function (M, G, m, x, y, z, s) { // grue
        for (var i = 0; i < 6; i++) M.add(G.box, m(x, y + (0.5 + i) * s, z, 0.5 * s, 0.16 * s, 0.5 * s), '#FFC21A'); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { M.add(G.box, m(x + c[0] * 0.24 * s, y + 3 * s, z + c[1] * 0.24 * s, 0.1 * s, 6 * s, 0.1 * s), '#FFC21A'); });
        M.add(G.box, m(x + 1.2 * s, y + 6 * s, z, 5.4 * s, 0.35 * s, 0.35 * s), '#FFC21A'); M.add(G.box, m(x - 1.6 * s, y + 5.6 * s, z, 0.8 * s, 0.7 * s, 0.6 * s), '#5A6377'); M.add(G.box, m(x + 0.1 * s, y + 5.6 * s, z + 0.4 * s, 0.7 * s, 0.7 * s, 0.6 * s), '#FF5A2C'); M.add(G.box, m(x + 3.2 * s, y + 5 * s, z, 0.04 * s, 1.8 * s, 0.04 * s), INK); M.add(G.box, m(x + 3.2 * s, y + 3.9 * s, z, 0.9 * s, 0.5 * s, 0.5 * s), '#B0794A');
        isle(M, G, m, x, y, z, 1.5 * s, '#D9B679', '#8B6B45');
      },
      function (M, G, m, x, y, z, s) { // cône
        M.add(G.box, m(x, y + 0.1 * s, z, 1.7 * s, 0.2 * s, 1.7 * s), '#FF5A2C'); M.add(G.cone8, m(x, y + 1.3 * s, z, 1.3 * s, 2.4 * s, 1.3 * s), '#FF5A2C', '#E8481C'); M.add(G.cyl10, m(x, y + 1.0 * s, z, 0.92 * s, 0.35 * s, 0.92 * s), '#FFFFFF');
      },
      function (M, G, m, x, y, z, s) { // tas de briques
        for (var i = 0; i < 9; i++) M.add(G.box, m(x + ((i % 3) - 1) * 0.95 * s + (i > 5 ? 0.3 * s : 0), y + (0.25 + Math.floor(i / 3) * 0.5) * s, z, 0.88 * s, 0.44 * s, 0.5 * s, 0, (i % 2) * 0.12, 0), i % 2 ? '#C9543B' : '#DE6A4C');
        isle(M, G, m, x, y, z, 1.7 * s, '#D9B679', '#8B6B45');
      },
      function (M, G, m, x, y, z, s) { // panneau attention
        M.add(G.cyl10, m(x, y + 0.9 * s, z, 0.16 * s, 2.4 * s, 0.16 * s), '#5A6377'); M.add(G.box, m(x, y + 2.6 * s, z, 1.7 * s, 1.7 * s, 0.14 * s, 0, 0, Math.PI / 4), '#FFC21A', '#D9A010'); M.add(G.box, m(x, y + 2.8 * s, z + 0.1 * s, 0.24 * s, 0.9 * s, 0.05 * s), INK); M.add(G.box, m(x, y + 2.05 * s, z + 0.1 * s, 0.24 * s, 0.24 * s, 0.05 * s), INK);
      },
      function (M, G, m, x, y, z, s) { // brouette
        M.add(G.box, m(x, y + 1 * s, z, 1.9 * s, 0.8 * s, 1.2 * s, 0, 0, -0.1), '#2F9E8F', '#237D71'); M.add(G.ico, m(x - 0.1 * s, y + 1.5 * s, z, 1.5 * s, 0.7 * s, 1.1 * s), '#C9A36B'); M.add(G.cyl10, m(x + 1.1 * s, y + 0.4 * s, z, 0.8 * s, 0.25 * s, 0.8 * s, Math.PI / 2, 0, 0), INK); [-0.5, 0.5].forEach(function (d) { M.add(G.box, m(x - 1.4 * s, y + 1.05 * s, z + d * s, 1.5 * s, 0.12 * s, 0.12 * s, 0, 0, -0.15), '#B0794A'); });
      }
    ],
    jouets: [
      function (M, G, m, x, y, z, s) { // cubes empilés
        [['#FF4F6D', 0, 0, 0.1], ['#FFD23F', 1.45, 0, -0.2], ['#3A86FF', 0.7, 1.3, 0.35]].forEach(function (c) { M.add(G.box, m(x + (c[1] - 0.7) * s, y + (0.65 + c[2]) * s, z, 1.3 * s, 1.3 * s, 1.3 * s, 0, c[3], 0), c[0]); M.add(G.box, m(x + (c[1] - 0.7) * s, y + (0.65 + c[2]) * s, z + 0.02 * s, 0.8 * s, 0.8 * s, 1.34 * s, 0, c[3], 0), '#FFFFFF'); });
      },
      function (M, G, m, x, y, z, s) { // crayon planté
        M.add(G.cyl6, m(x, y + 1.6 * s, z, 0.5 * s, 3.4 * s, 0.5 * s, 0, 0, 0.18), '#FFD23F', '#E8B21A'); M.add(G.cone6, m(x - 0.42 * s, y + 3.85 * s, z, 0.5 * s, 1 * s, 0.5 * s, 0, 0, 0.18), '#FFE3BF'); M.add(G.cone6, m(x - 0.48 * s, y + 4.15 * s, z, 0.2 * s, 0.4 * s, 0.2 * s, 0, 0, 0.18), INK); M.add(G.cyl6, m(x + 0.33 * s, y - 0.2 * s, z, 0.52 * s, 0.5 * s, 0.52 * s, 0, 0, 0.18), '#FF8FB8');
      },
      function (M, G, m, x, y, z, s) { // canard de bain
        M.add(G.sph, m(x, y + 0.9 * s, z, 2.4 * s, 1.5 * s, 1.7 * s), '#FFD23F'); M.add(G.sph, m(x + 0.7 * s, y + 2 * s, z, 1.25 * s), '#FFD23F'); M.add(G.cone8, m(x + 1.45 * s, y + 1.9 * s, z, 0.6 * s, 0.6 * s, 0.35 * s, 0, 0, -Math.PI / 2), '#FF8A3D'); [-1, 1].forEach(function (d) { M.add(G.sph, m(x + 1.05 * s, y + 2.2 * s, z + d * 0.4 * s, 0.2 * s), INK); }); M.add(G.cone8, m(x - 1.2 * s, y + 1.35 * s, z, 0.7 * s, 0.9 * s, 0.7 * s, 0, 0, 0.9), '#FFD23F');
      },
      function (M, G, m, x, y, z, s) { // anneaux à empiler
        ['#FF4F6D', '#FF9F1C', '#FFD23F', '#4CC47E', '#3A86FF'].forEach(function (c, i) { M.add(G.tor, m(x, y + (0.35 + i * 0.5) * s, z, (2.6 - i * 0.36) * s, (2.6 - i * 0.36) * s, 1.4 * s, Math.PI / 2, 0, 0), c); }); M.add(G.cyl10, m(x, y + 1.4 * s, z, 0.4 * s, 3 * s, 0.4 * s), '#FFF1D6'); M.add(G.sph, m(x, y + 3 * s, z, 0.8 * s), '#9B5DE5');
      },
      function (M, G, m, x, y, z, s) { // fusée jouet
        M.add(G.cyl10, m(x, y + 1.6 * s, z, 1.2 * s, 2.4 * s, 1.2 * s), '#FFFFFF', '#E6E0F5'); M.add(G.cone8, m(x, y + 3.4 * s, z, 1.2 * s, 1.3 * s, 1.2 * s), '#FF4F6D'); M.add(G.sph, m(x, y + 2 * s, z + 0.5 * s, 0.6 * s, 0.6 * s, 0.3 * s), '#3A86FF'); [0, 2.09, 4.19].forEach(function (a) { M.add(G.box, m(x + Math.sin(a) * 0.7 * s, y + 0.7 * s, z + Math.cos(a) * 0.7 * s, 0.14 * s, 1.1 * s, 0.8 * s, 0, a, 0), '#FF4F6D'); }); M.add(G.cone8, m(x, y - 0.2 * s, z, 0.8 * s, 1.3 * s, 0.8 * s, Math.PI, 0, 0), '#FFD23F');
      }
    ]
  };
  function isle(M, G, m, x, y, z, r, top, rock) { M.add(G.cyl6, m(x, y - 0.25, z, r, 0.5, r), top, rock); M.add(G.cone6, m(x, y - 0.5 - r * 0.6, z, r * 0.9, r * 1.2, r * 0.9, Math.PI, 0.4, 0), rock); }

  /* ---------- pièces mobiles, par univers ---------- */
  // tête de marteau centrée en (0,0,0)
  function headGeo(M, G, m, id) {
    if (id === 'foire') { M.add(G.cyl24, m(0, 0, 0, 0.85, 1.7, 0.85, 0, 0, Math.PI / 2), '#FF3D6E', '#FF3D6E'); [-0.6, 0.6].forEach(function (d) { M.add(G.cyl24, m(d, 0, 0, 0.9, 0.24, 0.9, 0, 0, Math.PI / 2), '#FFC93C'); }); M.add(G.cyl10, m(0, 0.9, 0, 0.4, 0.5, 0.4), '#FFC93C'); }
    else if (id === 'dejeuner') { M.add(G.sph, m(0, 0, 0, 1.7, 2.1, 0.7), '#D7DEE8', '#B4BFCE'); M.add(G.sph, m(0, 0, 0.12, 1.25, 1.6, 0.6), '#A9B5C6'); M.add(G.sph, m(0, 0, 0.3, 1.1, 1.4, 0.4), '#F2385A'); }
    else if (id === 'buanderie') { M.add(G.box, m(0, -0.35, 0, 1.9, 0.4, 1.3), '#C9D6EE', '#AEBFE0'); M.add(G.box, m(0, 0.1, 0, 1.6, 0.6, 1.05), '#FF6FA5', '#E3578E'); M.add(G.tor, m(0, 0.55, 0, 1.2, 0.9, 1), '#5B5BD6'); M.add(G.sph, m(0.5, 0.35, 0.35, 0.28), '#FFD23F'); }
    else if (id === 'chantier') { M.add(G.ico1, m(0, 0, 0, 1.75), '#4A5063', '#3A4052'); M.add(G.cyl10, m(0, 0.9, 0, 0.45, 0.4, 0.45), '#2B2F3D'); M.add(G.sph, m(-0.35, 0.35, 0.5, 0.35), '#8D95AA'); }
    else { [-0.42, 0.42].forEach(function (d) { M.add(G.cyl24, m(0, 0, d, 0.9, 0.5, 0.9, Math.PI / 2, 0, 0), d < 0 ? '#9B5DE5' : '#FF4F6D'); M.add(G.cyl24, m(0, 0, d * 1.65, 0.45, 0.06, 0.45, Math.PI / 2, 0, 0), '#FFD23F'); }); M.add(G.cyl10, m(0, 0, 0, 0.7, 0.5, 0.7, Math.PI / 2, 0, 0), '#FFFFFF'); }
  }
  function ballGeo(M, G, m, id) { // rayon 1
    if (id === 'chantier') { M.add(G.cyl24, m(0, 0, 0, 0.92, 2.1, 0.92, 0, 0, Math.PI / 2), '#FF5A2C', '#FF5A2C'); [-0.75, 0, 0.75].forEach(function (d) { M.add(G.cyl24, m(d, 0, 0, 1.0, 0.16, 1.0, 0, 0, Math.PI / 2), '#FFC21A'); }); [-1.06, 1.06].forEach(function (d) { M.add(G.cyl10, m(d, 0.3, 0, 0.4, 0.05, 0.4, 0, 0, Math.PI / 2), INK); }); return; }
    if (id === 'dejeuner') { M.add(G.ico1, m(0, 0, 0, 2), '#FF9A1F', '#F5860A'); M.add(G.cyl10, m(0, 0.98, 0, 0.3, 0.12, 0.3), '#4FB477'); M.add(G.box, m(0.3, 1.02, 0, 0.6, 0.05, 0.3, 0, 0, 0.2), '#4FB477'); return; }
    if (id === 'buanderie') { M.add(G.ico1, m(0, 0, 0, 1.95), '#FFFFFF', '#E8EEFA'); [0, 1.57].forEach(function (a) { M.add(G.tor, m(0, 0, 0, 1.86, 1.86, 0.9, 0, a, 0), a ? '#5B5BD6' : '#FF6FA5'); }); return; }
    if (id === 'jouets') { M.add(G.ico1, m(0, 0, 0, 2), '#7FD6FF', '#58BDF2'); M.add(G.tor, m(0, 0, 0, 1.72, 1.72, 1.6, 0.6, 0.3, 0), '#FFFFFF'); M.add(G.tor, m(0, 0, 0, 1.72, 1.72, 1.2, -0.7, 1.2, 0), '#FF4F6D'); return; }
    M.add(G.ico1, m(0, 0, 0, 1.96), '#FFF1D6', '#FFE4B8'); [0, 1.047, 2.094].forEach(function (a, i) { M.add(G.tor, m(0, 0, 0, 1.76, 1.76, 0.9, 0, a, 0), ['#FF3D6E', '#2EC4B6', '#7B5BE0'][i]); });
  }
  function pistonGeo(M, G, m, id) { // avance vers −x (côté droit) ; demi-tailles 0,75 × 0,7 × 0,7
    if (id === 'dejeuner') { M.add(G.box, m(0, 0, 0, 0.55, 1.4, 1.4), '#E3A052', '#A9642A'); M.add(G.box, m(-0.2, 0, 0, 0.3, 1.15, 1.15), '#F4C77E'); M.add(G.box, m(-0.36, 0.15, 0, 0.1, 0.5, 0.55, 0.3, 0, 0), '#FFE36E'); }
    else if (id === 'chantier') { M.add(G.cyl24, m(-0.2, 0, 0, 0.75, 0.6, 0.75, 0, 0, Math.PI / 2), '#FF5A2C', '#E8481C'); M.add(G.cyl24, m(-0.52, 0, 0, 0.55, 0.1, 0.55, 0, 0, Math.PI / 2), '#FFC21A'); }
    else if (id === 'jouets') { M.add(G.sph, m(0, 0, 0, 1.45, 1.5, 1.45), '#FFF1D6'); [-0.32, 0.32].forEach(function (d) { M.add(G.sph, m(-0.62, 0.2, d, 0.22, 0.32, 0.3), INK); }); M.add(G.sph, m(-0.75, -0.05, 0, 0.35), '#FF4F6D'); M.add(G.cone8, m(0.1, 0.9, 0.35, 0.6, 0.9, 0.6, 0.5, 0, 0), '#9B5DE5'); M.add(G.cone8, m(0.1, 0.9, -0.35, 0.6, 0.9, 0.6, -0.5, 0, 0), '#FFD23F'); }
    else { M.add(G.ico1, m(-0.12, 0.05, 0, 1.5, 1.45, 1.5), '#FF3D6E', '#DB2A58'); M.add(G.sph, m(-0.1, 0.35, 0.65, 0.75, 0.6, 0.55), '#FF3D6E'); M.add(G.cyl10, m(0.62, 0, 0, 1.0, 0.4, 1.0, 0, 0, Math.PI / 2), '#FFFFFF'); }
  }
  function bumperGeo(M, G, m, id) { // rayon 0,6, posé au sol
    if (id === 'dejeuner') { for (var i = 0; i < 7; i++) { var a = i * 0.9; M.add(G.sph, m(Math.sin(a) * 0.33, 0.35 + (i % 3) * 0.25, Math.cos(a) * 0.33, 0.6), i % 2 ? '#F2385A' : '#D92A4C'); } M.add(G.sph, m(0, 1.0, 0, 0.55), '#FF5C7A'); }
    else if (id === 'buanderie') { M.add(G.cyl10, m(0, 0.45, 0, 1.24, 0.9, 1.24), '#FF9CC6', '#F07FB0'); M.add(G.cyl10, m(0, 0.92, 0, 0.9, 0.1, 0.9), '#FFD3E6'); M.add(G.ico, m(0.3, 1.05, 0.1, 0.35), '#FFFFFF'); M.add(G.ico, m(-0.2, 1.05, -0.2, 0.45), '#FFFFFF'); }
    else if (id === 'chantier') { M.add(G.cyl10, m(0, 0.5, 0, 1.2, 1, 1.2), '#FFC21A'); M.add(G.cyl10, m(0, 0.5, 0, 1.24, 0.3, 1.24), INK); M.add(G.sph, m(0, 1, 0, 1.1, 0.5, 1.1), '#FF5A2C'); }
    else if (id === 'foire') { M.add(G.cyl10, m(0, 0.4, 0, 0.7, 0.8, 0.7), '#FFFFFF'); M.add(G.tor, m(0, 0.3, 0, 1.2, 1.2, 1.2, Math.PI / 2, 0, 0), '#FF3D6E'); M.add(G.sph, m(0, 0.95, 0, 1.15, 0.8, 1.15), '#FFC93C'); M.add(G.sph, m(0, 1.3, 0, 0.35), '#FF3D6E'); }
    else { M.add(G.cyl10, m(0, 0.35, 0, 0.8, 0.7, 0.8), '#FFFFFF'); M.add(G.cyl24, m(0, 0.55, 0, 0.62, 0.22, 0.62), '#FF4F6D'); M.add(G.sph, m(0, 0.85, 0, 1.2, 0.7, 1.2), '#FFD23F'); M.add(G.cyl10, m(0, 1.2, 0, 0.5, 0.05, 0.5), '#FF4F6D'); }
  }
  function platGeo(M, G, m, id, w, l, h) { // plateforme mobile, dessus en y = 0
    if (id === 'dejeuner') { M.add(G.cyl24, m(0, -0.1, 0, w * 0.62, 0.2, l * 0.64), '#FFFFFF', '#BFD9EE'); M.add(G.box, m(0, -0.05, 0, w, 0.12, l), '#5A8DEE'); M.add(G.box, m(0, -0.02, 0, w * 0.8, 0.1, l * 0.8), '#FFFFFF'); M.add(G.cyl24, m(0, -0.45, 0, w * 0.4, 0.6, l * 0.4), '#EAF3FF', '#9CC0E8'); }
    else if (id === 'chantier') { for (var i = 0; i < 5; i++) M.add(G.box, m((i - 2) * w / 5, -0.08, 0, w / 5 - 0.08, 0.16, l), i % 2 ? '#D9A066' : '#C98B4E', '#8B5A2B'); [-1, 0, 1].forEach(function (d) { M.add(G.box, m(0, -0.3, d * l * 0.4, w, 0.28, 0.35), '#A9743F'); }); [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(function (c) { M.add(G.box, m(c[0] * w * 0.47, 4, c[1] * l * 0.45, 0.05, 8, 0.05), '#5A6377'); }); }
    else { M.add(G.box, m(0, -h / 2, 0, w, h, l), '#FFD23F', '#E8B21A'); M.add(G.box, m(0, -h / 2 + 0.01, 0, w * 0.78, h, l * 0.78), '#FFF6D6', '#E8B21A'); [-1, 1].forEach(function (d) { M.add(G.box, m(d * w * 0.5, -h / 2, 0, 0.06, h * 0.6, l * 0.6), '#FF4F6D'); }); M.add(G.box, m(0, 0.012, 0, w * 0.4, 0.02, 0.35), '#FF4F6D'); M.add(G.box, m(0, 0.012, 0, 0.35, 0.02, l * 0.4), '#FF4F6D'); }
  }
  function cushGeo(M, G, m, id, big) { // unité : largeur 1, profondeur 1, dessus en y = 0, hauteur 1 vers le bas
    if (id === 'dejeuner') { [0, 1, 2, 3].forEach(function (i) { M.add(G.cyl24, m((i % 2) * 0.02, -0.12 - i * 0.24, 0, 0.55, 0.2, 0.55), i ? '#E9AE5A' : '#F7CF86', '#C98436'); }); M.add(G.cyl24, m(0, -0.01, 0, 0.4, 0.05, 0.4), '#C2661A'); M.add(G.box, m(0, 0.03, 0, 0.16, 0.12, 0.16, 0, 0.5, 0), '#FFE36E'); }
    else if (id === 'buanderie') { ['#FF9CC6', '#FFFFFF', '#8FC2FF', '#FFE58A'].forEach(function (c, i) { M.add(G.box, m((i % 2 - 0.5) * 0.03, -0.13 - i * 0.25, 0, 1, 0.23, 1, 0, (i % 2 - 0.5) * 0.06, 0), c); }); M.add(G.box, m(0, 0.0, 0, 0.18, 0.02, 1.01), '#FFFFFF'); }
    else { M.add(G.box, m(0, -0.5, 0, 0.96, 1, 0.96), big ? '#7B5BE0' : '#2EC4B6', big ? '#5E41BF' : '#219C91'); [-0.36, -0.12, 0.12, 0.36].forEach(function (d) { M.add(G.cyl10, m(d, -0.06, 0, 0.24, 1.02, 0.3, Math.PI / 2, 0, 0), big ? '#FF9BD2' : '#FFC93C', big ? '#FF9BD2' : '#F0B01E'); }); [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(function (c) { M.add(G.cyl10, m(c[0] * 0.46, -0.4, c[1] * 0.46, 0.18, 1.1, 0.18), '#FF3D6E'); }); }
  }

  /* ================================ construction du décor ================================ */
  function quad(M, a, b, c, d, col, sh) { // a,b,c,d sens direct
    var C = M.c1.set(col), r = C.r * sh, g = C.g * sh, bl = C.b * sh, P = M.pos, Q = M.col;
    P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (var i = 0; i < 6; i++) Q.push(r, g, bl);
  }
  function line(E, a, b) { E.push(a[0], a[1], a[2], b[0], b[1], b[2]); }

  function strip3D(M, E, s, S, v) {
    var th = s.k === 'risk' ? 0.35 : s.k === 'beam' ? 0.4 : s.s === 'g' ? 0.4 : 0.7, n = s.n, i, slide = s.s === 'g';
    var hi = s.rail ? (s.rh > 1.5 ? 1.15 : 0.55) : 0, flare = slide && s.rail ? 0.45 : 0.12, tw = 0.16;
    if (s.k === 'pad' || s.k === 'start') { hi = 0.55; }
    for (i = 0; i < n; i++) {
      var z0 = -(s.d0 + i * s.st), z1 = -(s.d0 + (i + 1) * s.st), xa = s.X[i], xb = s.X[i + 1], wa = s.W[i] / 2, wb = s.W[i + 1] / 2, ya = s.Y[i], yb = s.Y[i + 1];
      var A = [xa - wa, ya, z0], B = [xa + wa, ya, z0], C = [xb + wb, yb, z1], D = [xb - wb, yb, z1], alt = Math.floor(i / 2) % 2;
      var c1 = slide ? (alt ? S.sl : S.sl2) : s.s === 's' ? (alt ? S.so : S.so2) : s.s === 't' ? (alt ? '#5A6072' : '#525869') : s.k === 'beam' ? (alt ? S.a1 : '#FFFFFF') : s.k === 'pad' ? '#FFFFFF' : alt ? S.g1 : S.g2;
      if (s.k === 'risk') c1 = alt ? S.a1 : S.a2;
      if (s.k === 'pad' || s.k === 'start') { // damier de point de contrôle
        var nc = Math.max(2, Math.round(s.W[i] / 1.25)), k0;
        for (k0 = 0; k0 < nc; k0++) { var u0 = k0 / nc * 2 - 1, u1 = (k0 + 1) / nc * 2 - 1, col = s.k === 'pad' ? ((k0 + i) % 2 ? '#FFFFFF' : S.a2) : ((k0 + i) % 2 ? S.g1 : S.g2); quad(M, [xa + u0 * wa, ya, z0], [xa + u1 * wa, ya, z0], [xb + u1 * wb, yb, z1], [xb + u0 * wb, yb, z1], col, 1); }
      } else quad(M, A, B, C, D, c1, 1);
      if (slide && s.k !== 'risk') { // filet clair au milieu : on lit la vitesse
        if (i % 3 === 0) quad(M, [xa - 0.12, ya + 0.02, z0], [xa + 0.12, ya + 0.02, z0], [xb + 0.12, yb + 0.02, z1], [xb - 0.12, yb + 0.02, z1], '#FFFFFF', 1);
      }
      if (s.s === 's' && i % 4 === 1) quad(M, [xa - wa * 0.5, ya + 0.02, z0], [xa - wa * 0.5 + 0.9, ya + 0.02, z0], [xb - wb * 0.5 + 0.7, yb + 0.02, z1], [xb - wb * 0.5 - 0.1, yb + 0.02, z1], '#FFFFFF', 1);
      // tranches et dessous
      var sd = s.k === 'risk' ? S.a4 : slide ? S.sl2 : s.k === 'pad' ? S.a4 : S.sd;
      quad(M, [A[0], ya - th, z0], A, D, [D[0], yb - th, z1], sd, 0.82); quad(M, B, [B[0], ya - th, z0], [C[0], yb - th, z1], C, sd, 0.82);
      if (i === 0) quad(M, [A[0], ya - th, z0], [B[0], ya - th, z0], B, A, sd, 0.95);
      if (i === n - 1) quad(M, [C[0], yb - th, z1], [D[0], yb - th, z1], D, C, sd, 0.7);
      line(E, A, D); line(E, B, C); if (i === 0) line(E, A, B); if (i === n - 1) line(E, D, C);
      // bords
      if (hi && s.rail) [[1, -1, A, D], [2, 1, B, C]].forEach(function (r) {
        if (!(s.rail & r[0])) return;
        var g = r[1], a = r[2], d = r[3], a1 = [a[0] + g * flare, a[1] + hi, a[2]], d1 = [d[0] + g * flare, d[1] + hi, d[2]], a2 = [a1[0] + g * tw, a1[1], a1[2]], d2 = [d1[0] + g * tw, d1[1], d1[2]], a3 = [a[0] + g * (tw + 0.05), a[1] - th * 0.5, a[2]], d3 = [d[0] + g * (tw + 0.05), d[1] - th * 0.5, d[2]];
        var inn = slide ? (alt ? S.sl2 : S.sl) : S.ra;
        if (g > 0) { quad(M, d, a, a1, d1, inn, 0.92); quad(M, a1, a2, d2, d1, S.ra, 1); quad(M, a3, d3, d2, a2, slide ? S.sl2 : S.ra, 0.75); }
        else { quad(M, a, d, d1, a1, inn, 0.92); quad(M, a2, a1, d1, d2, S.ra, 1); quad(M, d3, a3, a2, d2, slide ? S.sl2 : S.ra, 0.75); }
        line(E, a2, d2);
      });
      // pilotis
      if (i % 9 === 4 && s.k !== 'beam' && s.k !== 'risk') M.add(v.geo.cyl6, v.m4(xa, ya - th - 13, z0, 0.22, 26, 0.22), S.pole);
    }
  }

  function canvasSign(v, txt, bg, fg, w, h) {
    return v.canvasTex(w || 512, h || 128, function (g, W, H) {
      g.fillStyle = INK; g.fillRect(0, 0, W, H); g.fillStyle = bg; g.fillRect(8, 8, W - 16, H - 16);
      var fs = H * 0.6; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
      do { g.font = '400 ' + fs + 'px "Bagel Fat One", "Arial Black", sans-serif'; fs -= 4; } while (g.measureText(txt).width > W - 40 && fs > 12);
      g.fillText(txt, W / 2, H / 2 + 4);
    });
  }

  function clearWorld() {
    var W = V.W; if (!W || !V.view) return;
    V.view.scene.remove(W.g);
    W.g.traverse(function (o) { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(function (m) { if (m.userData.own) { if (m.map) m.map.dispose(); m.dispose(); } }); });
    V.W = null;
  }
  function own(m) { m.userData.own = true; return m; }

  function buildWorld(id, seed, pi) {
    clearWorld();
    var v = V.view, T = v.THREE, G = v.geo, m4 = v.m4, C = K().build(id, seed, pi), S = STY[id], c = C;
    for (var gk in G) G[gk].userData.keep = true;
    var W = V.W = { key: id + seed + ':' + pi, id: id, c: c, S: S, g: new T.Group(), ham: [], bar: [], disc: [], plat: [], cush: [], ring: [], fan: [], pist: [], ball: [], signs: [], lift: [], chunks: [], tiles: null, sq: {}, segI: -1, tAnim: [], bumpT: {} };
    v.scene.add(W.g);
    function add(o) { W.g.add(o); return o; }
    // ciel, brouillard, mer de nuages (légèrement teintés par le thème de la partie)
    var th = v.palette, mix = P3().mix, sky = [mix(S.sky[0], th.sky, 0.22), mix(S.sky[1], th.sky2, 0.12), S.sky[2]], fog = mix(S.fog, th.fog, 0.1);
    v.root.style.background = 'linear-gradient(180deg,' + sky[0] + ' calc(var(--hz, 40%) - 48%),' + sky[1] + ' calc(var(--hz, 40%) - 13%),' + fog + ' var(--hz, 40%))';
    v.scene.fog.color.set(fog); v.scene.fog.near = 30; v.scene.fog.far = 98; v.camera.far = 170; v.camera.updateProjectionMatrix();
    var geoOf = function (f) { var M = v.merger(); f(M); return M.geometry(); };
    var R = P3().rng(seed ^ 0x5a5a), E = [], ns = c.segs.length, Ms = [], i;
    for (i = 0; i < ns; i++) Ms.push(v.merger());
    c.strips.forEach(function (s) { strip3D(Ms[s.sec], E, s, S, v); });
    // boîtes fixes, cadres des portes, supports des marteaux et des gants
    c.boxes.forEach(function (b) {
      var M = Ms[b.sec], z = -b.d;
      if (b.k === 'crate') {
        if (id === 'jouets') { M.add(G.box, m4(b.x, b.y - 0.55, z, b.hx * 2, 1.1, 0.9), S.a1, '#D93A56'); M.add(G.box, m4(b.x, b.y - 0.05, z, b.hx * 1.2, 0.5, 0.7), S.a2); [-0.7, 0.7].forEach(function (d) { M.add(G.cyl10, m4(b.x + d, b.y - 0.95, z + 0.45, 0.5, 0.12, 0.5, Math.PI / 2, 0, 0), INK); }); }
        else { M.add(G.box, m4(b.x, b.y - 0.6, z, b.hx * 2, 1.2, 0.9), '#D9A066', '#B97D42'); [-0.35, 0.35].forEach(function (d) { M.add(G.box, m4(b.x, b.y - 0.6 + d, z, b.hx * 2 + 0.04, 0.14, 0.94), '#8B5A2B'); }); }
        for (var q = 0; q < 3; q++) M.add(G.box, m4(b.x + (q - 1) * 0.7, b.y - 0.02, z, 0.35, 0.06, 0.95), q % 2 ? INK : '#FFC21A');
      } else if (b.k === 'hedge') {
        var hc = { foire: ['#FF3D6E', '#FFF1D6'], dejeuner: ['#4FB477', '#F2385A'], buanderie: ['#FF9CC6', '#FFFFFF'], chantier: ['#FF5A2C', '#FFFFFF'], jouets: ['#3A86FF', '#FFD23F'] }[id];
        for (q = 0; q < 6; q++) M.add(G.box, m4(b.x + (q - 2.5) * b.hx / 3, b.y - 0.2, z, b.hx / 3, 0.4, 0.5), hc[q % 2]);
        [-1, 0, 1].forEach(function (d) { M.add(G.cyl10, m4(b.x + d * (b.hx - 0.2), b.y - 0.6, z, 0.2, 0.9, 0.2), S.a4); });
      }
    });
    c.rows.forEach(function (r) {
      var M = Ms[c.segs.map(function (s) { return s.t; }).indexOf('portes')], z = -r.d;
      for (q = 0; q <= 4; q++) M.add(G.box, m4((q - 2) * 2.5, r.y + 1.45, z, 0.24, 3.1, 0.62), S.a4);
      M.add(G.box, m4(0, r.y + 3.05, z, 10.4, 0.5, 0.7), S.ra, S.a4);
      for (q = 0; q < 9; q++) M.add(G.sph, m4((q - 4) * 1.15, r.y + 3.38, z, 0.36), [S.a1, S.a2, S.a3][q % 3]);
    });
    var q;
    c.hz.forEach(function (h) {
      var M = Ms[h.sec], z = -h.d;
      if (h.t === 'hm') {
        [-1, 1].forEach(function (d) { M.add(G.cyl6, m4(h.x + d * 6.2, h.y - 5.5, z, 0.26, 13, 0.26, 0, 0, d * 0.1), S.a4); });
        M.add(G.box, m4(h.x, h.y + 0.3, z, 12.2, 0.5, 0.6), S.ra, S.a4); M.add(G.cyl10, m4(h.x, h.y, z, 0.8, 0.9, 0.8, Math.PI / 2, 0, 0), S.a1);
      } else if (h.t === 'pi') { M.add(G.box, m4(h.x + h.side * 1.2, h.y - 0.1, z, 1.3, 1.9, 1.9), S.a4, P3().shade(S.a4, -0.2)); M.add(G.cyl10, m4(h.x + h.side * 0.5, h.y, z, 1.4, 0.2, 1.4, 0, 0, Math.PI / 2), INK); M.add(G.cyl6, m4(h.x + h.side * 1.2, h.y - 13, z, 0.3, 24, 0.3), S.pole); }
      else if (h.t === 'fan') {
        if (id === 'buanderie') { M.add(G.cyl10, m4(h.x + h.side * 1.6, h.y + 1, z, 1.7, 2.2, 1.7, 0, 0, Math.PI / 2), S.a1, '#E3578E'); M.add(G.box, m4(h.x + h.side * 2.2, h.y - 0.3, z, 0.7, 2, 0.7, 0, 0, h.side * 0.25), S.a1, '#E3578E'); }
        else M.add(G.box, m4(h.x + h.side * 1.5, h.y + 0.3, z, 1.6, 3.4, 3), S.a4, P3().shade(S.a4, -0.2));
        M.add(G.tor, m4(h.x + h.side * 0.45, h.y + 1, z, 2.7, 2.7, 1.6, 0, Math.PI / 2, 0), S.a2); M.add(G.cyl6, m4(h.x + h.side * 1.6, h.y - 13, z, 0.3, 24, 0.3), S.pole);
      } else if (h.t === 'up') { M.add(G.cyl24, m4(h.x, h.y - 0.6, z, 4.6, 1.2, 4.6), S.a4, P3().shade(S.a4, -0.2)); M.add(G.tor, m4(h.x, h.y, z, 8.6, 8.6, 2, Math.PI / 2, 0, 0), S.a2); }
      else if (h.t === 'bl') { var s0 = c.strips[h.s]; M.add(G.box, m4(0, s0.Y[0] + 4.6, -s0.d0 + 1.2, 9, 1.8, 1.6), S.a4, P3().shade(S.a4, -0.2)); [-3.2, -1.1, 1.1, 3.2].forEach(function (d) { M.add(G.cyl10, m4(d, s0.Y[0] + 4.5, -s0.d0 + 0.35, 1.7, 0.4, 1.7, Math.PI / 2, 0, 0), INK); }); [-1, 1].forEach(function (d) { M.add(G.cyl6, m4(d * 4.8, s0.Y[0] + 1.5, -s0.d0 + 1.2, 0.3, 7, 0.3), S.ra); }); }
    });
    // arches de point de contrôle
    c.cps.forEach(function (cp, k) {
      var s = c.strips.filter(function (x) { return (x.k === 'pad' || x.k === 'start') && cp.d >= x.d0 && cp.d <= x.d1; })[0]; if (!s) return;
      var M = Ms[s.sec], hw = s.W[0] / 2 - 0.1, z = -(k ? cp.d - 0.6 : 3.2), col = k ? S.a3 : S.a1;
      [-1, 1].forEach(function (d) { for (var e = 0; e < 7; e++) M.add(G.cyl10, m4(d * hw, cp.y + 0.48 + e * 0.95, z, 0.42, 0.95, 0.42), e % 2 ? '#FFFFFF' : col); M.add(G.sph, m4(d * hw, cp.y + 6.9, z, 0.62), S.a2); });
      var n = 10; for (var e = 0; e < n; e++) { var u = (e + 0.5) / n * 2 - 1; M.add(G.cone8, m4(u * hw, cp.y + 6.3 - (1 - u * u) * 0.3, z, 0.8, 0.75, 0.12, Math.PI, 0, 0), [S.a1, S.a2, S.a3, S.a4][e % 4]); }
    });
    // panneaux de l'embranchement
    c.signs.forEach(function (sg) {
      [[sg.xa, 'Tranquille', '#2EC48A'], [sg.xb, 'Risqué !', '#FF4F5E']].forEach(function (a) {
        var p = new T.Mesh(new T.PlaneGeometry(3, 0.85), own(new T.MeshBasicMaterial({ map: canvasSign(v, a[1], a[2], '#FFFFFF') }))); p.position.set(a[0], sg.y + 4.6, -sg.d - 0.2); add(p); W.signs.push({ m: p, d: sg.d });
        [-1.3, 1.3].forEach(function (d) { var po = new T.Mesh(G.cyl10, v.mat(INK)); po.scale.set(0.12, 4.4, 0.12); po.position.set(a[0] + d, sg.y + 2.2, -sg.d - 0.25); add(po); W.signs.push({ m: po, d: sg.d }); });
      });
    });
    // décor flottant de part et d'autre
    var props = PROPS[id], half = 9;
    function yAt(d) { var best = null; c.cps.forEach(function (cp) { if (cp.d <= d) best = cp.y; }); var nx = c.cps.filter(function (cp) { return cp.d > d; })[0]; var pr = c.cps.filter(function (cp) { return cp.d <= d; }).pop(); if (nx && pr) return pr.y + (nx.y - pr.y) * (d - pr.d) / (nx.d - pr.d); return d > c.fin.d ? c.pool.y : best; }
    function secOf(d) { for (var k = ns - 1; k >= 0; k--) if (d >= c.segs[k].d0) return k; return 0; }
    for (var d = -10; d < c.end + 24; d += 6.8) {
      for (var sde = -1; sde <= 1; sde += 2) {
        if (R() < 0.22) continue;
        var far = R() < 0.3, x = sde * (far ? 24 + R() * 16 : half + 2.5 + R() * 6), y = yAt(d) + (far ? 4 - R() * 14 : -1.5 - R() * 5), sc = far ? 2.6 + R() * 2 : 0.9 + R() * 0.65;
        if (Math.abs(x) < 14 && d > c.fin.d - 4) x += sde * 7;
        props[Math.floor(R() * props.length)](Ms[secOf(d)], G, m4, x, y, -d, sc);
        if (R() < 0.5) cloud(Ms[secOf(d)], G, m4, sde * (14 + R() * 26), yAt(d) - 6 - R() * 12 + (R() < 0.3 ? 16 : 0), -d - R() * 5, 1.4 + R() * 2, S.cl, R);
      }
    }
    // bassin d'arrivée
    var ML = Ms[ns - 1], po = c.pool, pz = -po.d;
    ML.add(G.cyl24, m4(po.x, po.y - 1.4, pz, po.r + 1, 2.2, po.r + 1), S.ra, S.a4);
    for (i = 0; i < 28; i++) { var an = i / 28 * TAU; ML.add(G.sph, m4(po.x + Math.sin(an) * (po.r + 0.5), po.y + 0.05, pz + Math.cos(an) * (po.r + 0.5), 1.5, 1.1, 1.5), i % 2 ? '#FFFFFF' : S.a1); }
    var liq = { foire: S.a2, dejeuner: '#FFFDF6', buanderie: '#DDF6FF', chantier: '#A8AFBD', jouets: S.a3 }[id];
    ML.add(G.cyl24, m4(po.x, po.y - 0.22, pz, po.r, 0.3, po.r), liq);
    for (i = 0; i < 90; i++) {
      an = R() * TAU; var rr = Math.sqrt(R()) * (po.r - 0.9), bx = po.x + Math.sin(an) * rr, bz = pz + Math.cos(an) * rr, cc = [S.a1, S.a2, S.a3, S.a4][i % 4];
      if (id === 'dejeuner') { if (i < 60) ML.add(G.tor, m4(bx, po.y + 0.02, bz, 0.9, 0.9, 0.9, Math.PI / 2 + R() * 0.4, R(), 0), cc); }
      else if (id === 'buanderie') ML.add(G.ico, m4(bx, po.y - 0.05, bz, 0.7 + R() * 1.1, 0.5 + R() * 0.5, 0.7 + R() * 1.1, 0, R() * 3, 0), i % 5 ? '#FFFFFF' : '#C9F0FF');
      else if (id === 'chantier') { if (i < 26) ML.add(G.cyl24, m4(bx, po.y - 0.05, bz, 0.4 + R() * 0.6, 0.06, 0.4 + R() * 0.6), i % 2 ? '#BCC3CF' : '#959DAD'); }
      else ML.add(G.ico, m4(bx, po.y - 0.05, bz, 0.95, 0.95, 0.95, R(), R(), 0), cc);
    }
    for (i = 0; i < ns; i++) W.chunks.push({ m: add(new T.Mesh(Ms[i].geometry(), v.vmat)), d: c.segs[i].d0 });
    var eg = new T.BufferGeometry(); eg.setAttribute('position', new T.Float32BufferAttribute(E, 3)); add(new T.LineSegments(eg, V.inkLine));
    var sea = new T.Mesh(new T.PlaneGeometry(700, 900), own(new T.MeshBasicMaterial({ color: new T.Color(P3().mix(S.sea, fog, 0.5)) }))); sea.rotation.x = -Math.PI / 2; sea.position.set(0, po.y - 16, -c.end / 2); add(sea);
    // arrivée : grande banderole au bout du tremplin
    var last = c.strips[c.strips.length - 1], ly = last.Y[last.n], lz = -last.d1 + 0.4;
    var ban = new T.Mesh(new T.PlaneGeometry(9, 1.7), own(new T.MeshBasicMaterial({ map: canvasSign(v, 'ARRIVÉE', S.a1, '#FFFFFF', 512, 96), side: T.DoubleSide }))); ban.position.set(0, ly + 5.4, lz); add(ban);
    [-1, 1].forEach(function (d) { var po2 = new T.Mesh(G.cyl10, v.mat(S.a4)); po2.scale.set(0.45, 9, 0.45); po2.position.set(d * 4.5, ly + 1.8, lz); add(po2); });

    /* ---- pièces mobiles ---- */
    var hg = geoOf(function (M) { headGeo(M, G, m4, id); }), armG = geoOf(function (M) { M.add(G.cyl10, m4(0, -0.5, 0, 1, 1, 1), id === 'chantier' ? '#3A4052' : id === 'dejeuner' ? '#C3CDDB' : '#FFF1D6'); });
    c.hz.forEach(function (h) {
      if (h.t === 'hm') { var g = new T.Group(), hd = new T.Mesh(hg, v.vmat), ar = new T.Mesh(armG, v.vmat); hd.position.y = -h.L; ar.scale.set(0.22, h.L - 0.6, 0.22); g.add(hd); g.add(ar); g.position.set(h.x, h.y, -h.d); add(g); var sh = v.blob(1.9); v.scene.remove(sh); add(sh); W.ham.push({ h: h, g: g, sh: sh }); }
      else if (h.t === 'sw') {
        var bg = geoOf(function (M) { for (var n = 0; n < h.n; n++) for (var e = 0; e < 5; e++) { var L = h.L / 5, a = n * TAU / h.n, r = L * (e + 0.5); M.add(G.cyl10, m4(Math.sin(a) * r, 0, -Math.cos(a) * r, 0.42, L, 0.42, Math.PI / 2, -a, 0), e % 2 ? '#FFFFFF' : S.a1); } M.add(G.cyl10, m4(0, 0, 0, 1, 1.1, 1), S.a2, S.a4); M.add(G.sph, m4(0, 0.62, 0, 0.8), S.a1); });
        var b2 = new T.Mesh(bg, v.vmat); b2.position.set(h.x, h.y, -h.d); add(b2); W.bar.push({ h: h, m: b2 });
      } else if (h.t === 'pi') { var pg = W.pg || (W.pg = geoOf(function (M) { pistonGeo(M, G, m4, id); })), p = new T.Mesh(pg, v.vmat), ax = new T.Mesh(G.cyl10, v.mat(id === 'jouets' ? '#C9CED8' : '#3A4052')); if (h.side < 0) p.rotation.y = Math.PI; ax.rotation.z = Math.PI / 2; add(p); add(ax); W.pist.push({ h: h, m: p, ax: ax, on: false }); }
      else if (h.t === 'ring') { var rg = W.rg || (W.rg = new T.TorusGeometry(1, 0.13, 8, 20)), rm = new T.Mesh(rg, V.ringMat); rm.position.set(h.x, h.y + 0.25, -h.d); rm.scale.setScalar(h.r); add(rm); W.ring.push({ h: h, m: rm }); }
      else if (h.t === 'fan' || h.t === 'up') { var fg = W.fg || (W.fg = geoOf(function (M) { for (var e = 0; e < 4; e++) M.add(G.box, m4(Math.sin(e * 1.5708) * 0.5, Math.cos(e * 1.5708) * 0.5, 0, 0.36, 1, 0.08, 0, 0.5, -e * 1.5708), '#FFFFFF'); M.add(G.sph, m4(0, 0, 0, 0.4), S.a1); })), f = new T.Mesh(fg, v.vmat); if (h.t === 'fan') { f.rotation.order = 'YXZ'; f.rotation.y = Math.PI / 2; f.position.set(h.x + h.side * 0.45, h.y + 1, -h.d); f.scale.setScalar(1.15); } else { f.rotation.x = -Math.PI / 2; f.position.set(h.x, h.y + 0.1, -h.d); f.scale.setScalar(4); } add(f); W.fan.push({ h: h, m: f, a: 0 }); if (h.t === 'up') for (e = 0; e < 4; e++) { var lm = new T.Mesh(G.tor, V.liftMat); lm.rotation.x = -Math.PI / 2; add(lm); W.lift.push({ m: lm, h: h, k: e / 4 }); } }
      else if (h.t === 'bl') { var blg = geoOf(function (M) { ballGeo(M, G, m4, id); }); for (var e = 0; e < 6; e++) { var bm = new T.Mesh(blg, v.vmat); bm.scale.setScalar(h.r); bm.visible = false; var bs = v.blob(2); v.scene.remove(bs); add(bs); add(bm); W.ball.push({ h: h, m: bm, sh: bs }); } }
    });
    var bumps = c.hz.filter(function (h) { return h.t === 'bp'; });
    if (bumps.length) { var bpg = geoOf(function (M) { bumperGeo(M, G, m4, id); }); W.bumps = bumps; W.bumpI = new T.InstancedMesh(bpg, v.vmat, bumps.length); W.bumpI.frustumCulled = false; bumps.forEach(function (h, k) { W.bumpI.setMatrixAt(k, m4(h.x, h.y, -h.d, 1)); }); add(W.bumpI); }
    var skins = { foire: [S.a1, S.g1], dejeuner: ['#D7DEE8', '#F4C77E'], buanderie: ['#8FA6DB', '#F2F6FF'], chantier: ['#FF9A1F', '#D7DCE6'], jouets: [S.a4, S.a2] }[id];
    c.discs.forEach(function (o) {
      if (o.k === 'pool') return;
      var dg = geoOf(function (M) { for (var e = 0; e < 12; e++) { var a0 = e / 12 * TAU, a1 = (e + 1) / 12 * TAU, r = o.r; quad3(M, [0, 0, 0], [Math.sin(a0) * r, 0, Math.cos(a0) * r], [Math.sin(a1) * r, 0, Math.cos(a1) * r], skins[e % 2], 1); } M.add(G.cyl24, m4(0, -0.36, 0, o.r, 0.7, o.r), S.ra, S.a4); M.add(G.cyl24, m4(0, 0.012, 0, o.r * 0.24, 0.03, o.r * 0.24), '#FFFFFF'); M.add(G.cone6, m4(0, -2.4, 0, o.r * 0.55, 3.4, o.r * 0.55, Math.PI, 0, 0), S.a4); });
      var dm = new T.Mesh(dg, v.vmat); dm.position.set(o.x, o.y, -o.d); add(dm); W.disc.push({ o: o, m: dm });
    });
    c.boxes.forEach(function (b) {
      if (b.mv) { var g2 = W['pl' + b.hx] || (W['pl' + b.hx] = geoOf(function (M) { platGeo(M, G, m4, id, b.hx * 2, b.hd * 2, b.h); })), me = new T.Mesh(g2, v.vmat); add(me); W.plat.push({ b: b, m: me }); }
      else if (b.bo) { var kk = b.k === 'bb' ? 'cb' : 'ca', g3 = W[kk] || (W[kk] = geoOf(function (M) { cushGeo(M, G, m4, id, b.k === 'bb'); })), cm = new T.Mesh(g3, v.vmat); cm.position.set(b.x, b.y, -b.d); add(cm); W.cush.push({ b: b, m: cm, t: 0 }); }
    });
    var tiles = c.boxes.filter(function (b) { return b.ti !== undefined; });
    if (tiles.length) {
      var tg = geoOf(function (M) { if (id === 'buanderie') { M.add(G.cyl24, m4(0, -0.14, 0, 1.3, 0.28, 1.3), '#FFFFFF', '#BFE2F5'); M.add(G.cyl24, m4(-0.35, 0.01, -0.4, 0.42, 0.03, 0.3), '#EAF9FF'); } else { M.add(G.box, m4(0, -0.2, 0, 2.5, 0.4, 2.5), '#FFFFFF', '#C9A36B'); for (var e = 0; e < 9; e++) M.add(G.cyl10, m4((e % 3 - 1) * 0.75, 0.005, (Math.floor(e / 3) - 1) * 0.75, 0.22, 0.02, 0.22), '#C9A36B'); } });
      W.tiles = tiles; W.tileI = new T.InstancedMesh(tg, v.vmat, tiles.length); W.tileI.frustumCulled = false; W.tileC = [new T.Color(id === 'buanderie' ? '#BDEBFF' : '#F7CF86'), new T.Color(id === 'buanderie' ? '#E8D4FF' : '#EDB765'), new T.Color('#FF7A6B')];
      tiles.forEach(function (b, k) { W.tileI.setMatrixAt(k, m4(b.x, b.y, -b.d, 1)); W.tileI.setColorAt(k, W.tileC[k % 2]); W.tAnim.push({ s: 0, t: 0 }); }); add(W.tileI);
    }
    if (c.nD) {
      var tex = v.canvasTex(128, 160, function (g, w, h) { doorTex(g, w, h, id, S); });
      W.doorMat = own(new T.MeshLambertMaterial({ map: tex })); W.doors = c.boxes.filter(function (b) { return b.dr !== undefined; }); W.doorI = new T.InstancedMesh(new T.BoxGeometry(2.24, 2.75, 0.3), W.doorMat, W.doors.length); W.doorI.frustumCulled = false;
      var dc = [S.a1, S.a2, S.a3, S.a4].map(function (x2) { return new T.Color(P3().mix(x2, '#FFFFFF', 0.35)); }); W.doorC = dc; W.doorG = new T.Color('#7C7894');
      W.doors.forEach(function (b, k) { W.doorI.setMatrixAt(k, m4(b.x, b.y - 1.38, -b.d, 1)); W.doorI.setColorAt(k, dc[(k * 3 + (k >> 2)) % 4]); }); add(W.doorI);
      W.crossG = geoOf(function (M) { M.add(G.box, m4(0, 0, 0, 2.5, 0.3, 0.14, 0, 0, 0.75), '#FF4F5E'); M.add(G.box, m4(0, 0, 0, 2.5, 0.3, 0.14, 0, 0, -0.75), '#FF4F5E'); });
      W.cross = {}; W.drS = [];
    }
    // flèches des tapis
    var belts = c.strips.filter(function (s) { return s.cv; });
    if (belts.length) {
      var ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute([-0.7, 0, 0.35, 0, 0, -0.45, 0, 0, 0.05, 0, 0, 0.05, 0, 0, -0.45, 0.7, 0, 0.35], 3)); ag.computeVertexNormals();
      W.belts = belts; W.beltN = 14; W.beltI = new T.InstancedMesh(ag, own(new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })), belts.length * 14); W.beltI.frustumCulled = false; W.beltP = belts.map(function () { return 0; });
      for (i = 0; i < belts.length * 14; i++) W.beltI.setColorAt(i, new T.Color('#2EE6A8')); add(W.beltI);
      W.beltC = [new T.Color('#2EE6A8'), new T.Color('#FF5D5D')];
    }
    V.rail = null; railBuild();
  }
  function quad3(M, a, b, c, col, sh) { var C = M.c1.set(col); M.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (var i = 0; i < 3; i++) M.col.push(C.r * sh, C.g * sh, C.b * sh); }
  function cloud(M, G, m, x, y, z, s, col, R) { for (var b = 0; b < 3; b++) M.add(G.ico, m(x + (b - 1) * 1.7 * s, y + (b === 1 ? 0.5 * s : 0), z + R() * s, (2.7 - Math.abs(b - 1) * 0.9) * s, 1.4 * s, 2 * s), col); }
  function doorTex(g, w, h, id, S) {
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h); g.lineWidth = 7; g.strokeStyle = INK; g.strokeRect(3, 3, w - 6, h - 6);
    if (id === 'buanderie') { g.fillStyle = '#DCE6F7'; g.beginPath(); g.arc(w / 2, h * 0.46, 46, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#7FD9E8'; g.beginPath(); g.arc(w / 2, h * 0.46, 32, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#FFF'; g.beginPath(); g.arc(w / 2 - 12, h * 0.38, 8, 0, 7); g.fill(); return; }
    if (id === 'jouets') { g.fillStyle = 'rgba(30,26,58,.16)'; g.fillRect(10, 8, 14, h - 16); g.strokeRect(38, 26, 66, 44); g.lineWidth = 5; [88, 104, 120].forEach(function (y) { g.beginPath(); g.moveTo(42, y); g.lineTo(100, y); g.stroke(); }); return; }
    g.lineWidth = 5; g.fillStyle = 'rgba(30,26,58,.12)'; [[20, 18, 38, 52], [70, 18, 38, 52], [20, 86, 38, 54], [70, 86, 38, 54]].forEach(function (r) { g.fillRect(r[0], r[1], r[2], r[3]); g.strokeRect(r[0], r[1], r[2], r[3]); });
    g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(w - 18, h / 2 - 2, 9, 0, 7); g.fill(); g.stroke();
  }

  /* ================================ animation du décor ================================ */
  function animWorld(dt, v, t, T, cd) { // cd : d de la caméra (on n'anime que ce qui est proche)
    var W = V.W, C = K(), m4 = v.m4, i;
    function near(d) { return d > cd - 14 && d < cd + 88; }
    for (i = 0; i < W.chunks.length; i++) W.chunks[i].m.visible = W.chunks[i].d < cd + 98 && (!W.chunks[i + 1] || W.chunks[i + 1].d > cd - 22);
    for (i = 0; i < W.ham.length; i++) { var h = W.ham[i], on = near(h.h.d); h.g.visible = h.sh.visible = on; if (on) { var a = C.hammerAng(h.h, T); h.g.rotation.z = a; var hx = h.h.x + Math.sin(a) * h.h.L, gr = C.ground(W.c, hx, h.h.d, 1e6, T, V.st); if (gr.y > -1e8 && gr.y < h.h.y) h.sh.position.set(hx, gr.y + 0.05, -h.h.d); else h.sh.visible = false; } }
    for (i = 0; i < W.bar.length; i++) { var b = W.bar[i]; b.m.visible = near(b.h.d); b.m.rotation.y = -(b.h.w * T + b.h.ph); }
    for (i = 0; i < W.disc.length; i++) { var o = W.disc[i]; o.m.visible = near(o.o.d); o.m.rotation.y = -o.o.w * T; }
    for (i = 0; i < W.plat.length; i++) { var p = W.plat[i]; C.boxAt(p.b, T, AT); p.m.position.set(AT.x, AT.y, -AT.d); }
    for (i = 0; i < W.pist.length; i++) {
      var q = W.pist[i], e = C.pistonExt(q.h, T), wr = C.pistonWarn(q.h, T), x = q.h.x - q.h.side * q.h.len * e + (wr ? Math.sin(t * 60) * 0.07 : 0); q.m.visible = q.ax.visible = near(q.h.d); q.m.position.set(x, q.h.y, -q.h.d);
      var x0 = q.h.x + q.h.side * 0.9, l = Math.max(0.05, Math.abs(x0 - x)); q.ax.position.set((x0 + x) / 2, q.h.y, -q.h.d); q.ax.scale.set(0.34, l, 0.34);
      var out = e > 0.5; if (out && !q.on && Math.abs(q.h.d - V.meD) < 9) V.ctx.tone(150, 0.07, 'square'); q.on = out;
    }
    for (i = 0; i < W.signs.length; i++) W.signs[i].m.visible = W.signs[i].d > cd + 5;
    for (i = 0; i < W.lift.length; i++) { var lf = W.lift[i], lu = (t * 0.45 + lf.k) % 1; lf.m.visible = near(lf.h.d); lf.m.position.set(lf.h.x, lf.h.y + 0.6 + lu * 7, -lf.h.d); var ls = (6.5 + lu * 1.5) * Math.min(1, (1 - lu) * 4); lf.m.scale.set(ls, ls, 1.3); }
    for (i = 0; i < W.ring.length; i++) { var r = W.ring[i]; r.m.visible = near(r.h.d); r.m.rotation.z = t * 1.5; var k = r.h.r * (1 + Math.sin(t * 6 + i) * 0.05); r.m.scale.set(k, k, k); }
    for (i = 0; i < W.fan.length; i++) {
      var f = W.fan[i], on2 = f.h.t === 'up' || C.fanOn(f.h, T); f.a += dt * (on2 ? 26 : 3); if (f.h.t === 'fan') f.m.rotation.x = f.a; else f.m.rotation.z = f.a * 0.35;
      if (!near(f.h.d) || Math.abs(f.h.d - V.meD) > 26) continue;
      if (on2 && Math.random() < dt * (f.h.t === 'up' ? 45 : 26)) { if (f.h.t === 'fan') streak(f.h.x, f.h.y + 0.3 + Math.random() * 1.8, -f.h.d + (Math.random() - 0.5) * 3.4, -f.h.side * 17, 0, 0, 0.55); else streak((Math.random() - 0.5) * 8, f.h.y + 0.5, -f.h.d + (Math.random() - 0.5) * 7, 0, 13, 0, 0.65); }
    }
    if (W.ball.length) { i = 0; var bh = W.ball[0].h; if (near(bh.d0) || near(bh.d1)) C.balls(W.c, bh, T, function (x2, y2, d2, age) { var B = W.ball[i++]; if (!B) return; B.m.visible = B.sh.visible = true; B.m.position.set(x2, y2, -d2); B.m.rotation.x = -age * bh.sp / bh.r; B.sh.position.set(x2, y2 - bh.r + 0.06, -d2); }); for (; i < W.ball.length; i++) W.ball[i].m.visible = W.ball[i].sh.visible = false; }
    for (i = 0; i < W.cush.length; i++) { var c = W.cush[i], b3 = c.b; c.t = Math.max(0, c.t - dt * 2.6); var sq = c.t > 0 ? Math.sin(c.t * 16) * c.t * 0.35 : 0; c.m.scale.set(b3.hx * 2 * (1 + sq * 0.25), b3.h * (1 - sq), b3.hd * 2 * (1 + sq * 0.25)); c.m.position.y = b3.y - Math.max(0, sq) * 0.5; }
    if (W.bumps) { var ch = false; for (var kb in W.bumpT) { var bt = W.bumpT[kb] = W.bumpT[kb] - dt * 3; ch = true; var bb = W.bumps[kb], z = bt > 0 ? 1 + Math.sin(bt * 14) * bt * 0.35 : 1; W.bumpI.setMatrixAt(+kb, m4(bb.x, bb.y, -bb.d, z, 2 - z, z)); if (bt <= 0) delete W.bumpT[kb]; } if (ch) W.bumpI.instanceMatrix.needsUpdate = true; }
    if (W.tiles) {
      var dirty = false, dc = false;
      for (i = 0; i < W.tiles.length; i++) {
        var tb = W.tiles[i], an = W.tAnim[i], s = V.st.ti[tb.ti] || 0;
        if (s !== an.s) { an.s = s; an.t = 0; dc = true; W.tileI.setColorAt(i, s ? W.tileC[2] : W.tileC[i % 2]); if (s === 2 && Math.abs(tb.d - V.meD) < 12) v.dust(tb.x, tb.y, -tb.d, { count: 5, color: '#FFFFFF' }); }
        if (!s && an.t > 0.4) continue;
        an.t += dt; dirty = true;
        if (s === 1) W.tileI.setMatrixAt(i, m4(tb.x + Math.sin(t * 55 + i) * 0.05, tb.y + Math.sin(t * 70) * 0.03, -tb.d, 1, 1, 1, Math.sin(t * 50) * 0.02, 0, Math.sin(t * 60) * 0.03));
        else if (s === 2) { var fy = an.t * an.t * 13; W.tileI.setMatrixAt(i, m4(tb.x, tb.y - fy, -tb.d, an.t > 1.3 ? 0.001 : 1, an.t > 1.3 ? 0.001 : 1, an.t > 1.3 ? 0.001 : 1, an.t * 1.5, 0, an.t * (i % 2 ? 1 : -1))); }
        else { var gk = Math.min(1, an.t / 0.3); W.tileI.setMatrixAt(i, m4(tb.x, tb.y, -tb.d, gk, gk, gk)); }
      }
      if (dirty) W.tileI.instanceMatrix.needsUpdate = true; if (dc && W.tileI.instanceColor) W.tileI.instanceColor.needsUpdate = true;
    }
    if (W.doors) {
      for (i = 0; i < W.doors.length; i++) {
        var ds = V.st.dr[i] || 0; if (W.drS[i] === ds) continue; W.drS[i] = ds; var db = W.doors[i];
        if (ds === 1) { W.doorI.setMatrixAt(i, m4(db.x, db.y - 60, -db.d, 0.001)); W.doorI.instanceMatrix.needsUpdate = true; }
        else if (ds === 2) { W.doorI.setColorAt(i, W.doorG); W.doorI.instanceColor.needsUpdate = true; var cr = new v.THREE.Mesh(W.crossG, v.vmat); cr.position.set(db.x, db.y - 1.35, -db.d + 0.3); W.g.add(cr); }
      }
    }
    if (W.belts) {
      for (i = 0; i < W.belts.length; i++) {
        var bs = W.belts[i], cv = C.cvAt(bs.cv, T); W.beltP[i] = (W.beltP[i] + cv * dt) % 2; var len = bs.d1 - bs.d0, m0 = (bs.Y[bs.n] - bs.Y[0]) / len, rx = Math.atan(m0);
        for (var j = 0; j < 14; j++) { var dd = bs.d0 + 1 + ((j * 2 + W.beltP[i] + 2) % (len - 1.5)), n = i * 14 + j; W.beltI.setMatrixAt(n, m4(bs.X[0], bs.Y[0] + (dd - bs.d0) * m0 + 0.03, -dd, 1, 1, cv >= 0 ? 1.2 : -1.2, rx, 0, 0)); W.beltI.setColorAt(n, W.beltC[cv >= 0 ? 0 : 1]); }
      }
      W.beltI.instanceMatrix.needsUpdate = true; W.beltI.instanceColor.needsUpdate = true;
    }
  }
  var AT = { x: 0, y: 0, d: 0 };
  // traits de vent (petits rectangles étirés, en réserve)
  function streak(x, y, z, vx, vy, vz, life) { var L = V.stk; if (!L) return; if (L.list.length >= 60) L.list.shift(); L.list.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, t: 0, m: life }); }
  function animStreaks(dt, v) {
    var L = V.stk, k = 0; if (!L) return;
    for (var i = 0; i < L.list.length; i++) { var p = L.list[i]; p.t += dt; if (p.t > p.m) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; var f = Math.sin(p.t / p.m * Math.PI); L.im.setMatrixAt(k, v.m4(p.x, p.y, p.z, 0.06 + Math.abs(p.vx) * 0.09 * f, 0.06 + Math.abs(p.vy) * 0.12 * f, 0.06 + Math.abs(p.vz) * 0.09 * f)); L.list[k++] = p; }
    L.list.length = k; L.im.count = k; if (k) L.im.instanceMatrix.needsUpdate = true;
  }

  /* ================================ montage ================================ */
  function mount(el, ctx) {
    var box = document.createElement('div'); box.className = 'ch-ui';
    box.innerHTML = '<div class="ch-speed"></div><div class="ch-rail"><div class="ch-line"></div><i class="ch-goal"></i></div>' +
      '<div class="ch-top"><div class="ch-place"><b>–</b><small></small></div><div class="ch-mid"><span class="ch-round"></span><span class="ch-time"></span></div><div class="ch-gam" title="Gamelles"><svg viewBox="0 0 32 32" width="26" height="26"><path d="M16 2 L19 11 L29 8 L22 16 L30 23 L20 21 L17 31 L13 21 L3 25 L9 17 L2 10 L12 11 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="2.4" stroke-linejoin="round"/></svg><b>0</b></div></div>' +
      '<div class="ch-seg"></div><div class="ch-card hide"></div><div class="ch-watch hide"></div><div class="ch-board hide"></div>';
    el.appendChild(box);
    V = { el: el, ctx: ctx, ui: box, ip: P3().interp({ jump: 6 }), snap: null, W: null, view: null, st: { ti: [], dr: [] }, off: null, p: null, hist: [], seq: 0, js: 0, ps: 0, init: false, lastSend: 0, lastEv: null, err: { x: 0, y: 0, d: 0 }, simT: null, mis: 0, cam: { x: 0, y: 4, d: -6, lx: 0, ly: 0, ld: 6, init: false, f: 0 }, meD: 0, ren: {}, watch: null, watchI: 0, c: {}, finAt: 0, lastCp: 0, rail: null, latest: {}, timers: [] };
    V.hud = P3().hud(el, ctx);
    V.ctl = P3().controls(el, ctx, { buttons: [{ id: 'saut', label: 'Sauter' }, { id: 'plonge', label: 'Plonger' }], send: false, onButton: onButton, onMove: function () { send(false); } });
    V.h = P3().create(el, ctx, { frame: frame, bg: true });
    V.h.then(function (v) {
      if (!v || !V) return;
      var T = v.THREE; V.view = v; v.cam.mode = 'free';
      V.inkLine = new T.LineBasicMaterial({ color: new T.Color(INK), transparent: true, opacity: 0.55 });
      V.ringMat = new T.MeshBasicMaterial({ color: 0xFFF04A }); V.liftMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
      v.scene.children.forEach(function (o) { if (o.isLight) o.intensity *= 0.82; });
      V.stk = { list: [], im: new T.InstancedMesh(v.geo.box, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }), 60) }; V.stk.im.count = 0; V.stk.im.frustumCulled = false; v.scene.add(V.stk.im);
      if (V.snap) buildWorld(V.snap.c, V.snap.seed, V.snap.pi);
    });
  }
  function later(ms, f) { V.timers.push(setTimeout(function () { if (V) f(); }, ms)); }

  /* ================================ commandes et prédiction ================================ */
  function canPlay() { var s = V.snap; return s && s.me && s.ph === 'run' && !V.ctx.spectating; }
  function onButton(id, d) {
    if (!V || !d || !V.snap) return;
    if (V.watch !== null) { if (id === 'saut') { V.watchI++; V.ctx.sfx('tap'); } else { V.watch = null; V.noWatch = true; } return; }
    if (!canPlay()) return;
    if (id === 'saut') { V.js = (V.js + 1) | 0; if (V.p) K().jump(V.p); }
    else { V.ps = (V.ps + 1) | 0; if (V.p) K().dive(V.p); }
    send(true);
  }
  function send(force) {
    if (!V || !V.snap || !V.snap.me || !V.init || V.ctx.spectating) return;
    var now = performance.now(); if (!force && now - V.lastSend < 45) { if (!V.sendT) V.sendT = setTimeout(function () { if (V) { V.sendT = 0; send(true); } }, 46 - (now - V.lastSend)); return; } V.lastSend = now;
    var iv = canPlay() && !V.snap.me.fin ? V.ctl.vec() : V.snap.me.fin && V.watch === null ? V.ctl.vec() : { x: 0, z: 0 };
    V.seq++;
    V.ctx.send({ t: 'i', r: V.snap.r, s: V.seq, x: iv.x, z: -iv.z, j: V.js, p: V.ps });
  }
  function hardSync(me, T) {
    var p = V.p, ox = p ? p.x : me.x, oy = p ? p.y : me.y, od = p ? p.d : me.d;
    V.p = K().hydrate(V.W ? V.W.c : K().build(V.snap.c, V.snap.seed, V.snap.pi), me, T, V.st, V.p);
    V.p.hk = me.hk; V.p.rs = me.rs; V.p.jb = 0; V.p.dq = false; V.hist = []; V.mis = 0;
    var ex = ox + V.err.x - me.x, ey = oy + V.err.y - me.y, ed = od + V.err.d - me.d;
    if (Math.abs(ex) + Math.abs(ey) + Math.abs(ed) < 5) { V.err.x = ex; V.err.y = ey; V.err.d = ed; } else V.err.x = V.err.y = V.err.d = 0;
  }
  function reconcile(s) {
    var me = s.me, p = V.p;
    if (!p || s.ph !== 'run' || V.newRound) { V.newRound = false; hardSync(me, s.T); return; }
    p.aid = me.aid; p.gam = 0; if (me.cp > p.cp) p.cp = me.cp;
    // on a prédit un choc ou une réapparition que l'hôte n'a pas encore confirmés : on patiente un peu
    var ahead = ((p.hk - me.hk) | 0) > 0 || ((p.rs - me.rs) | 0) > 0, behind = p.hk < me.hk || p.rs < me.rs;
    if (behind) { hardSync(me, s.T); return; }
    if (ahead) { V.mis += 0.05; if (V.mis > 0.4) hardSync(me, s.T); return; }
    if ((p.dead > 0) !== (me.dd > 0)) { V.mis += 0.05; if (V.mis > 0.35) hardSync(me, s.T); return; }
    V.mis = 0; if (p.dead > 0) return;
    // écart au point le plus proche de ma trajectoire récente (l'hôte me voit avec un léger retard)
    var best = 1e9, bx = 0, by = 0, bd = 0, H = V.hist;
    for (var i = H.length - 1; i >= 0; i--) { var ex = me.x - H[i].x, ey = me.y - H[i].y, ed = me.d - H[i].d, q = ex * ex + ey * ey + ed * ed; if (q < best) { best = q; bx = ex; by = ey; bd = ed; } }
    if (best > 1e8) return;
    if (best > 6) { hardSync(me, s.T); return; }
    var k = best > 0.09 ? 0.25 : best > 0.01 ? 0.06 : 0; if (!k) return;
    bx *= k; by *= k; bd *= k; if (!p.gr || !me.g) by *= 0.6;
    p.x += bx; p.y += by; p.d += bd; V.err.x -= bx; V.err.y -= by; V.err.d -= bd;
    H.forEach(function (h) { h.x += bx; h.y += by; h.d += bd; });
  }
  function predict(dt) { // avance ma simulation au pas fixe
    var s = V.snap, p = V.p; if (!p || !V.W) return;
    if (s.ph !== 'run') { V.acc = 0; return; }
    var iv = (canPlay() && V.watch === null) ? V.ctl.vec() : { x: 0, z: 0 };
    if (V.ctx.spectating) return;
    V.acc = Math.min(0.15, (V.acc || 0) + dt);
    var c = V.W.c, bn = p.bn, rn = p.rn, hk = p.hk, f0 = p.falls, dn = p.dn, jn = p.jn, wasRoll = p.roll;
    while (V.acc >= K().DT) {
      V.acc -= K().DT; V.pT += K().DT;
      K().step(c, p, iv.x, -iv.z, V.pT, V.st);
      V.hist.push({ x: p.x, y: p.y, d: p.d }); if (V.hist.length > 26) V.hist.shift();
    }
    p.door = -1;
    var ctx = V.ctx, v = V.view;
    if (p.jn !== jn) { ctx.tone(330, 0.07, 'triangle'); ctx.tone(520, 0.09, 'triangle'); ctx.vibrate(10); v.dust(p.x, p.y, -p.d, { count: 5, color: '#FFFFFF' }); }
    if (p.dn !== dn) { ctx.sfx('whoosh'); ctx.vibrate(15); v.dust(p.x, p.y, -p.d, { count: 6, color: '#FFFFFF' }); }
    if (p.bn !== bn) { ctx.tone(240 + Math.random() * 60, 0.09, 'sine'); ctx.tone(480, 0.12, 'sine'); ctx.vibrate(18); bounceFx(p.x, p.y, p.d); }
    if (p.rn !== rn) { ctx.tone(700, 0.06, 'square'); ctx.tone(1050, 0.1, 'square'); ctx.vibrate(20); v.burst(p.x, p.y + 0.6, -p.d, { color: ['#FFF04A', '#FFFFFF'], count: 16 }); V.hud.big('Turbo !', 600, 'small'); }
    if (p.hk !== hk) { ctx.sfx('bad'); ctx.vibrate([45, 30, 45]); v.shake(0.55); }
    if (p.falls !== f0) { ctx.tone(500, 0.12, 'sine'); later(110, function () { V.ctx.tone(330, 0.14, 'sine'); }); later(240, function () { V.ctx.tone(190, 0.2, 'sine'); }); }
    if (p.roll > 0 && wasRoll <= 0) { v.dust(p.x, p.y, -p.d, { count: 8, color: '#FFFFFF' }); ctx.tone(120, 0.08, 'sine'); }
  }
  function bounceFx(x, y, d) { // quel coussin / plot vient de servir ?
    var W = V.W; if (!W) return;
    W.cush.forEach(function (c) { if (Math.abs(c.b.x - x) < c.b.hx + 0.5 && Math.abs(c.b.d - d) < c.b.hd + 0.6 && Math.abs(c.b.y - y) < 1.5) { c.t = 0.6; V.view.dust(x, c.b.y, -d, { count: 6, color: '#FFFFFF' }); } });
    if (W.bumps) W.bumps.forEach(function (b, i) { if ((b.x - x) * (b.x - x) + (b.d - d) * (b.d - d) < 1.6) { W.bumpT[i] = 0.6; V.view.burst(b.x, b.y + 1, -b.d, { color: [W.S.a1, W.S.a2, '#FFFFFF'], count: 8, speed: 3 }); } });
  }

  /* ================================ snapshots ================================ */
  function render(s, ctx) {
    if (!V) return;
    V.ctx = ctx;
    var prev = V.snap, now = performance.now() / 1000; V.snap = s;
    var tgt = s.T - now; if (V.off === null || Math.abs(tgt - V.off) > 0.35) { V.off = tgt; V.pT = s.T; } else V.off += (tgt - V.off) * 0.08;
    V.st = K().world(s);
    var ents = {}; V.latest = {};
    s.P.forEach(function (e) { ents[e[0]] = { x: e[1], y: e[2], z: -e[3], a: Math.PI - e[4], f: 'f' + e[5] }; V.latest[e[0]] = e; });
    if (!prev || prev.r !== s.r) { // nouvelle manche
      V.ip.reset(); V.newRound = true; V.watch = null; V.noWatch = false; V.finAt = 0; V.lastCp = 0; V.cam.init = false; V.boardKey = ''; V.p = null; V.err.x = V.err.y = V.err.d = 0;
      if (V.view) buildWorld(s.c, s.seed, s.pi);
      card(s);
    }
    V.ip.push(s.T, ents);
    if (s.me && !ctx.spectating) { if (!V.init) { V.js = s.me.js; V.ps = s.me.ps; V.init = true; } else if (prev && prev.r !== s.r) { V.js = s.me.js; V.ps = s.me.ps; } reconcile(s); }
    V.hud.countdown(s.ph === 'cd' ? (s.cd <= 3 ? s.cd : null) : 0);
    if (prev && prev.ph === 'cd' && s.ph === 'run') V.ui.querySelector('.ch-card').classList.add('hide');
    hud(s); V.ui.classList.toggle('fini', s.ph === 'res' || s.ph === 'end');
    if (s.ph === 'res' || s.ph === 'end') board(s); else V.ui.querySelector('.ch-board').classList.add('hide');
    V.ctl.enable(s.ph === 'run' && !ctx.spectating);
    var evs = s.ev || [];
    if (V.lastEv === null) V.lastEv = evs.length ? evs[evs.length - 1][0] : 0;
    evs.forEach(function (e) { if (e[0] > V.lastEv) { V.lastEv = e[0]; playEv(e); } });
  }
  var OUCH = { marteau: ['Bonk !', 'Dégommé !', 'Paf !'], barre: ['Balayé !', 'Zoup !'], gant: ['Uppercut !', 'Paf !'], boulet: ['Roulé !', 'Strike !'], porte: ['Splat !', 'Fausse porte !'], plongeon: ['Plaqué !', 'Oups pardon !'], plot: ['Boing !'] };
  function tsz(r) { var c = V.view.cam.pos; return clamp(Math.sqrt((c.x - r.x) * (c.x - r.x) + (c.y - r.y) * (c.y - r.y) + (c.z - r.z) * (c.z - r.z)) / 11, 0.35, 1.6); }
  function playEv(e) {
    var v = V.view, ctx = V.ctx, ty = e[1]; if (!v) return;
    var r = V.ren[e[2]], me = e[2] === ctx.me;
    if (ty === 'gam' && r) {
      v.popText(r.x, r.y + 1.7, r.z, pick(OUCH[e[3]] || ['Aïe !']), me ? '#FF6B81' : '#FFFFFF', { size: tsz(r) }); v.burst(r.x, r.y + 0.7, r.z, { color: ['#FFD23F', '#FFFFFF', '#FF6B81'], count: 14, speed: 5 }); v.flash(e[2], '#FFFFFF', 0.2);
      if (e[5] === ctx.me) { ctx.sfx('ding'); V.hud.note('Joli plaquage !', 1200); }
      if (me && e[4] > 0 && e[4] % 5 === 0) V.hud.note(e[4] + ' gamelles ! Quelle constance.', 1800);
    } else if (ty === 'vide' && r) { v.popText(r.x, r.y + 2.2, r.z, pick(['Aaaah…', 'Au revoir !', 'Oups…', 'Trop court !']), '#BFE9FF', { size: tsz(r) }); }
    else if (ty === 'porte') {
      var W = V.W, b = W && W.doors ? W.doors[e[2]] : null; if (!b) return;
      if (e[4]) { v.burst(b.x, b.y - 1.2, -b.d, { color: [W.S.a1, W.S.a2, W.S.a3, '#FFFFFF'], count: 26, speed: 7, size: 0.3 }); if (Math.abs(b.d - V.meD) < 14) { ctx.tone(160, 0.08, 'square'); ctx.sfx('whoosh'); } }
      else { v.dust(b.x, b.y - 1.6, -b.d + 0.4, { count: 8, color: '#FFFFFF' }); if (Math.abs(b.d - V.meD) < 14) ctx.tone(90, 0.12, 'sawtooth'); }
    } else if (ty === 'fin') {
      var pl = ctx.player(e[2]); if (r) v.confetti(r.x, r.y + 2, r.z, { count: 40 });
      if (me) { V.finAt = performance.now(); ctx.sfx(e[3] === 1 ? 'fanfare' : 'win'); ctx.vibrate([30, 40, 30, 40, 60]); V.hud.big(e[3] === 1 ? 'Premier !' : ord(e[3]) + ' en bas\u00a0!', 2200, 'go'); }
      else if (e[3] === 1 && !(V.snap.me && V.snap.me.fin)) { V.hud.note((pl ? pl.name : 'Quelqu’un') + ' est en bas ! Encore 20 s', 2400); ctx.sfx('alert'); }
      else V.hud.note((pl ? pl.name : '?') + ' arrive ' + ord(e[3]), 1500);
    } else if (ty === 'bulle' && me) { V.hud.note('Coup de pouce : étape suivante !', 2000); ctx.sfx('join'); }
  }

  /* ================================ interface ================================ */
  function card(s) {
    var C = K().CIRCUITS[s.c], e = V.ui.querySelector('.ch-card');
    e.innerHTML = '<em>Manche ' + (s.r + 1) + ' sur ' + s.n + '</em><h3>' + esc(C.n) + '</h3><p>Fonce tout en bas. Tous les coups durs sont permis.</p>'; e.classList.toggle('hide', s.ph !== 'cd');
    e.className = 'ch-card c-' + s.c + (s.ph !== 'cd' ? ' hide' : '');
  }
  function railBuild() {
    var W = V.W, line2 = V.ui.querySelector('.ch-line'); if (!W) return;
    var S = W.S, cols = [S.a1, S.a2, S.a3, S.a4], L = W.c.len;
    line2.innerHTML = W.c.segs.map(function (g, i) { var a = Math.max(0, g.d0) / L * 100, b = Math.min(L, i + 1 < W.c.segs.length ? W.c.segs[i + 1].d0 : L) / L * 100; return '<i style="top:' + a.toFixed(1) + '%;height:' + (b - a).toFixed(1) + '%;background:' + cols[i % 4] + '"></i>'; }).join('');
    V.rail = {}; V.ui.querySelectorAll('.ch-dot').forEach(function (d) { d.parentNode.removeChild(d); });
  }
  function hud(s) {
    var q = function (x) { return V.ui.querySelector(x); }, c = V.c, me = V.latest[V.ctx.me], n = s.P.length;
    var pk = me && s.ph !== 'cd' ? me[6] + '/' + n : ''; if (c.pk !== pk) { c.pk = pk; q('.ch-place b').textContent = pk ? ord(me[6]) : ''; q('.ch-place small').textContent = pk ? 'sur ' + n : ''; }
    var rk = 'Manche ' + (s.r + 1) + '/' + s.n; if (c.rk !== rk) { c.rk = rk; q('.ch-round').textContent = rk; }
    var tt = s.ph === 'run' ? (s.left !== null ? s.left + ' s' : Math.floor(s.run / 60) + ':' + ('0' + s.run % 60).slice(-2)) : ''; if (c.tt !== tt) { c.tt = tt; var te = q('.ch-time'); te.textContent = tt; te.classList.toggle('hot', s.left !== null); if (s.left !== null && s.left <= 5 && s.left > 0 && s.me && !s.me.fin) V.ctx.sfx('tick'); }
    var g = me ? me[7] : 0; if (c.g !== g) { c.g = g; var ge = q('.ch-gam b'); ge.textContent = g; var gp = q('.ch-gam'); gp.classList.remove('pop'); void gp.offsetWidth; if (g) gp.classList.add('pop'); }
    if (V.rail) {
      var rail = q('.ch-rail'), L = V.W.c.len, seen = {};
      s.P.forEach(function (e) {
        var d = V.rail[e[0]]; seen[e[0]] = 1;
        if (!d) { d = document.createElement('div'); d.className = 'ch-dot' + (e[0] === V.ctx.me ? ' me' : ''); d.innerHTML = V.ctx.avatar(e[0], e[0] === V.ctx.me ? 30 : 22); var pl = V.ctx.player(e[0]); if (pl) d.style.borderColor = pl.color; rail.appendChild(d); V.rail[e[0]] = d; }
        d.style.top = (clamp(e[8] ? 1 : e[3] / L, 0, 1) * 100).toFixed(1) + '%'; d.classList.toggle('out', !!(e[5] & 8));
      });
      Object.keys(V.rail).forEach(function (k) { if (!seen[k]) { V.rail[k].parentNode && V.rail[k].parentNode.removeChild(V.rail[k]); delete V.rail[k]; } });
    }
    // nom de l'épreuve en cours, point de contrôle
    if (s.me && V.W && s.ph === 'run' && !s.me.fin) {
      var si = -1; V.W.c.segs.forEach(function (x, i) { if (s.me.d >= x.d0 - 0.5) si = i; });
      if (si !== V.W.segI && si >= 0) { V.W.segI = si; var se = q('.ch-seg'); se.textContent = V.W.c.segs[si].n; se.classList.remove('on'); void se.offsetWidth; se.classList.add('on'); }
      if (s.me.cp > V.lastCp) { V.lastCp = s.me.cp; V.ctx.tone(620, 0.06); V.ctx.tone(930, 0.1); var cp = V.W.c.cps[s.me.cp]; if (V.view) V.view.confetti(cp.x, cp.y + 2.4, -cp.d, { count: 16, speed: 3 }); }
    }
  }
  function board(s) {
    var e = V.ui.querySelector('.ch-board'), key = s.ph + s.r + (s.aw ? 1 : 0); if (V.boardKey === key) return; V.boardKey = key; V.watch = null; V.hud.big('', 1); V.ui.querySelector('.ch-seg').classList.remove('on');
    var fin = s.ph === 'end', rows = (s.res || []).slice(), ctx = V.ctx, last = s.r + 1 >= s.n;
    rows.forEach(function (r, i) { r.i = i; });
    if (fin) rows.sort(function (a, b) { return b[2] - a[2] || a.i - b.i; });
    var html = '<h3>' + (fin ? 'Classement final' : s.n > 1 ? 'Manche ' + (s.r + 1) + ' sur ' + s.n : 'Arrivée') + '</h3><div class="ch-rows">' + rows.map(function (r, i) {
      var pl = ctx.player(r[0]), rk = fin ? rows.filter(function (o) { return o[2] > r[2]; }).length + 1 : i + 1;
      return '<div class="ch-row' + (r[0] === ctx.me ? ' me' : '') + '" style="animation-delay:' + (i * 0.09).toFixed(2) + 's"><span class="k">' + rk + '</span>' + ctx.avatar(r[0], 32) + '<span class="n">' + esc(pl ? pl.name : r[0]) + '<small>' + (fin ? '' : (r[3] ? r[3].toFixed(1).replace('.', ',') + ' s' : 'encore en chemin') + ' · ') + r[4] + ' gamelle' + (r[4] > 1 ? 's' : '') + '</small></span>' + (fin ? '' : '<i>+' + r[1] + '</i>') + '<b>' + r[2] + '</b></div>';
    }).join('') + '</div>';
    if (fin && s.aw && s.aw.length) html += '<div class="ch-aw">' + s.aw.slice(0, 4).map(function (a) { var pl = ctx.player(a[0]); return '<div>' + ctx.avatar(a[0], 26) + '<span><b>' + esc(a[1]) + '</b>' + esc(pl ? pl.name : a[0]) + ', ' + esc(a[2]) + '</span></div>'; }).join('') + '</div>';
    else if (!fin && !last) html += '<p class="ch-next">Prochaine descente dans un instant…</p>';
    e.innerHTML = html; e.classList.remove('hide'); e.classList.toggle('fin', fin);
    if (fin) { ctx.sfx(rows[0] && rows[0][0] === ctx.me ? 'fanfare' : 'win'); if (V.view && V.W) V.view.confetti(V.W.c.pool.x, V.W.c.pool.y + 5, -V.W.c.pool.d, { count: 90, speed: 8 }); } else ctx.sfx('turn');
    V.ui.querySelector('.ch-watch').classList.add('hide');
  }

  /* ================================ image par image ================================ */
  function frame(dt, v, t) {
    if (!V || !V.snap || !V.view) return;
    var s = V.snap, ctx = V.ctx, now = performance.now() / 1000;
    if (!V.W || V.W.key !== s.c + s.seed + ':' + s.pi) { buildWorld(s.c, s.seed, s.pi); return; }
    var T = now + V.off; if (V.pT === undefined || Math.abs(V.pT - T) > 0.25) V.pT = T; else V.pT += (T - V.pT) * 0.05;
    predict(dt);
    if (performance.now() - V.lastSend > 500) send(true); // rappel régulier : un message perdu ne bloque jamais le joystick
    var ek = Math.exp(-9 * dt); V.err.x *= ek; V.err.y *= ek; V.err.d *= ek;
    animWorld(dt, v, t, T, V.camD || 0); animStreaks(dt, v);
    // personnages
    var keep = {}, best = null; if (s.res) best = s.res[0][0];
    V.ip.ids().forEach(function (pid) {
      var o = V.ip.get(pid); if (!o) return; keep[pid] = 1;
      var f = parseInt(String(o.f).slice(1), 10) || 0, x = o.x, y = o.y, z = o.z, a = o.a, mine = pid === ctx.me && V.p && !ctx.spectating && s.ph === 'run';
      if (mine) { var p = V.p; x = p.x + V.err.x; y = p.y + V.err.y; z = -(p.d + V.err.d); a = Math.PI - p.yaw; f = (p.gr ? 1 : 0) | (p.rag > 0 ? 2 : 0) | (p.bel > 0 ? 4 : 0) | (p.dead > 0 ? 8 : 0) | (s.me && s.me.fin ? 16 : 0) | (p.gr && p.gs === 'g' ? 32 : 0) | (p.inv > 0 && p.rag <= 0 ? 64 : 0) | (p.turbo > 0 ? 128 : 0) | (p.roll > 0 ? 256 : 0); }
      pose(v, t, dt, pid, x, y, z, a, f, s, best);
    });
    v.prune(keep); Object.keys(V.ren).forEach(function (k) { if (!keep[k]) delete V.ren[k]; });
    camera(dt, v, s);
  }
  var qA = null, vA = null;
  function pose(v, t, dt, pid, x, y, z, a, f, s, best) {
    var R = V.ren[pid] || (V.ren[pid] = { x: x, y: y, z: z, tum: 0, k: 0, vx: 0, vz: 0, seed: pid.length * 3.1 + pid.charCodeAt(pid.length - 1) }), T = v.THREE;
    if (!qA) { qA = new T.Quaternion(); vA = new T.Vector3(); }
    var gr = !!(f & 1), rag = !!(f & 2), bel = !!(f & 4), dead = !!(f & 8), fin = !!(f & 16), sit = !!(f & 32), inv = !!(f & 64), tu = !!(f & 128), roll = !!(f & 256);
    var g = K().ground(V.W.c, x, -z, y + 0.6, s.T, V.st), gy = g.y, slope = g.m, rx = 0;
    if (Math.abs(x - R.x) + Math.abs(z - R.z) < 4) { R.vx += ((x - R.x) / Math.max(dt, 0.001) - R.vx) * 0.2; R.vz += ((z - R.z) / Math.max(dt, 0.001) - R.vz) * 0.2; }
    R.x = x; R.y = y; R.z = z;
    var win = (s.ph === 'res' || s.ph === 'end') && pid === best;
    var av = v.avatar(pid);
    v.animAvatar(av, { x: x, y: y + (V.W.c.pool && fin && y < V.W.c.pool.y + 0.5 ? -0.28 : 0), z: z, a: a, air: !gr && !rag && !dead && !sit, win: win, groundY: gy > -1e8 ? gy + 0.02 : y - 50, hide: inv && !fin && Math.floor(t * 14) % 3 === 0, scale: 1.12 }, dt);
    if (av.tag) { var cdx = x - v.cam.pos.x, cdy = y - v.cam.pos.y, cdz = z - v.cam.pos.z, td = Math.sqrt(cdx * cdx + cdy * cdy + cdz * cdz), tk = clamp(td / 14, 0.3, 1.5); av.tagW = 1.7 * tk; av.tagH = 0.42 * tk; av.tag.visible = td > 3.5 && s.ph !== 'cd'; }
    av.shadow.rotation.x = gy > -1e8 ? Math.atan(slope) : 0;
    var G = av.g, k = Math.min(1, dt * 14);
    if (rag || dead) { // poupée molle : tout tourne et tout flotte
      R.tum += dt * (dead ? 7 : 12); var ph = R.seed;
      G.rotation.set(R.tum, Math.sin(t * 5 + ph) * 0.7, Math.sin(t * 7 + ph) * 0.8);
      qA.setFromEuler(G.rotation); vA.set(0, 0.5, 0).applyQuaternion(qA); G.position.set(-vA.x, 0.5 - vA.y + (gr ? 0 : 0.05), -vA.z);
      av.arms[0].rotation.set(Math.sin(t * 19 + ph) * 1.8, 0, -1.4 - Math.sin(t * 23) * 1.2); av.arms[1].rotation.set(Math.cos(t * 21 + ph) * 1.8, 0, 1.4 + Math.cos(t * 17) * 1.2);
      av.feet[0].position.z = av.fb[0].z + Math.sin(t * 25) * 0.18; av.feet[1].position.z = av.fb[1].z - Math.sin(t * 22) * 0.18;
      R.k = 1; return;
    }
    R.tum = R.tum % TAU; if (R.tum > Math.PI) R.tum -= TAU; R.tum *= Math.exp(-10 * dt);
    if (roll) { R.rl = (R.rl || 0) + dt * 14; rx = R.rl; G.rotation.x = rx; qA.setFromEuler(G.rotation); vA.set(0, 0.45, 0).applyQuaternion(qA); G.position.set(-vA.x, 0.45 - vA.y, -vA.z); av.arms[0].rotation.set(-2, 0, -0.4); av.arms[1].rotation.set(-2, 0, 0.4); return; }
    R.rl = 0;
    var tgt = bel ? 1.35 : sit ? -0.95 + Math.atan(slope) * -0.2 : 0, tilt = (bel || sit) && gr ? -Math.atan(slope) : 0;
    R.lean = (R.lean || 0) + ((tgt + tilt) - (R.lean || 0)) * k;
    if (Math.abs(R.lean) > 0.04) { G.rotation.x = R.lean; G.position.y = bel ? 0.3 : sit ? 0.22 : G.position.y; G.position.z = bel ? -0.35 : sit ? 0.15 : 0; } else { G.position.x = 0; G.position.z = 0; }
    if (bel) { av.arms[0].rotation.set(-2.9, 0, -0.35); av.arms[1].rotation.set(-2.9, 0, 0.35); }
    if (sit) { var wv = Math.sin(t * 9 + R.seed) * 0.35; av.arms[0].rotation.set(0, 0, -2.5 - wv); av.arms[1].rotation.set(0, 0, 2.5 - wv); G.rotation.z = clamp(-R.vx * 0.05, -0.5, 0.5); if (Math.random() < dt * 9) v.dust(x, y, z, { count: 1, color: '#FFFFFF', size: 0.26, speed: 0.7 }); } else if (!bel) G.rotation.z = 0;
    if (tu && Math.random() < dt * 40) v.burst(x, y + 0.4, z, { color: ['#FFF04A', '#FF8A3D'], count: 1, speed: 1.5, life: 0.4 });
    if (bel && gr && Math.random() < dt * 16) v.dust(x, y, z, { count: 1, color: '#FFFFFF', size: 0.3 });
  }

  function camera(dt, v, s) {
    var cam = V.cam, ctx = V.ctx, id = ctx.me, me = V.ren[id], c = V.W.c, P = v.portrait;
    // arrivé en bas : après 2,2 s, on regarde les retardataires
    var others = s.ph === 'run' ? s.P.filter(function (e) { return !e[8] && e[0] !== ctx.me; }).sort(function (a, b) { return a[6] - b[6]; }) : [];
    if (s.ph === 'run' && s.me && s.me.fin && !V.noWatch && others.length && !ctx.spectating && V.finAt && performance.now() - V.finAt > 2200) { V.watch = others[V.watchI % others.length][0]; } else V.watch = null;
    var w = V.ui.querySelector('.ch-watch');
    if (V.c.w !== V.watch) { V.c.w = V.watch; w.classList.toggle('hide', !V.watch); if (V.watch) { var pl = ctx.player(V.watch); w.innerHTML = ctx.avatar(V.watch, 28) + '<span>Tu regardes <b>' + esc(pl ? pl.name : '') + '</b></span>'; } V.ctl.setLabel('saut', V.watch ? 'Suivant' : 'Sauter'); V.ctl.setLabel('plonge', V.watch ? 'Bassin' : 'Plonger'); }
    if (V.watch) me = V.ren[V.watch];
    if (!me) { var any = Object.keys(V.ren)[0]; me = V.ren[any]; } if (!me) return;
    var f = V.latest[V.watch || id] ? V.latest[V.watch || id][5] : 0;
    var tx = me.x, ty = me.y, td = -me.z, spd = Math.sqrt(me.vx * me.vx + me.vz * me.vz); V.meD = V.p && !ctx.spectating ? V.p.d : td;
    var pdead = (V.p && !V.watch && !ctx.spectating) ? V.p.dead > 0 : !!(f & 8);
    var dist = P ? 7.6 : 7.2, hgt = P ? 5.4 : 4.2, ahead = P ? 5.2 : 6, lyo = P ? -1.6 : -0.9;
    var px, py, pd, lx, ly, ld, kk = 1 - Math.exp(-dt * 7);
    if (s.ph === 'cd') { // vue d'ensemble puis on se glisse derrière les personnages
      var u = clamp((3 - s.cd) / 1.7 + 0.0, 0, 1); u = u * u * (3 - 2 * u); var sw = (K().CD - s.cd);
      px = tx * 0.7 * u + (1 - u) * (11 - sw * 3); py = ty + hgt * u + (1 - u) * (8 + sw * 2); pd = td - dist * u - (1 - u) * 8; lx = tx * u; ly = ty + lyo * u - (1 - u) * 7; ld = td + ahead * u + (1 - u) * 22; kk = cam.init ? 1 - Math.exp(-dt * 6) : 1;
    } else if ((s.ph === 'res' || s.ph === 'end') || (s.me && s.me.fin && !V.watch && !ctx.spectating) || (f & 16)) { var po = c.pool, an = v.time * 0.22; px = po.x + Math.sin(an) * 15; py = po.y + 9; pd = po.d - Math.cos(an) * 15 * (P ? 1.25 : 1); lx = po.x; ly = po.y + 0.5; ld = po.d; kk = 1 - Math.exp(-dt * 3); }
    else if (pdead) { px = cam.x; py = cam.y; pd = cam.d; lx = tx; ly = ty; ld = td; kk = 1 - Math.exp(-dt * 16); }
    else { var sp2 = clamp((spd - 9) / 9, 0, 1); px = tx * 0.86; py = ty + hgt + sp2 * 0.5; pd = td - dist - sp2 * 1.4; lx = tx * 0.96; ly = ty + lyo - sp2 * 1.2; ld = td + ahead + sp2 * 2; }
    if (!cam.init) { cam.x = px; cam.y = py; cam.d = pd; cam.lx = lx; cam.ly = ly; cam.ld = ld; cam.init = true; }
    var far = Math.abs(cam.d - pd) > 25, k2 = far ? 1 - Math.exp(-dt * 12) : kk, kd = far ? k2 : 1 - Math.exp(-dt * (s.ph === 'run' && !(f & 16) ? 12 : 4));
    cam.x += (px - cam.x) * k2; cam.y += (py - cam.y) * (py > cam.y ? k2 * 0.7 : k2 * 1.15); cam.d += (pd - cam.d) * kd; cam.lx += (lx - cam.lx) * k2; cam.ly += (ly - cam.ly) * k2; cam.ld += (ld - cam.ld) * kd; V.camD = cam.d;
    v.cam.pos.set(cam.x, cam.y, -cam.d); v.cam.look.set(cam.lx, cam.ly, -cam.ld);
    var fast = s.ph === 'run' && !V.watch ? clamp((spd - 11) / 7, 0, 1) : 0; cam.f += (fast - cam.f) * Math.min(1, dt * 5);
    var fov = (P ? 64 : 54) + cam.f * 9; if (Math.abs(v.camera.fov - fov) > 0.15) { v.camera.fov = fov; v.camera.updateProjectionMatrix(); }
    var op = (cam.f * 0.75).toFixed(2); if (V.c.op !== op) { V.c.op = op; V.ui.querySelector('.ch-speed').style.opacity = op; }
    var pi = Math.atan2(cam.y - cam.ly, Math.hypot(cam.ld - cam.d, cam.lx - cam.x)), hz = Math.round(clamp(50 - 50 * Math.tan(clamp(pi, -1.2, 1.2)) / Math.tan(fov * Math.PI / 360), -20, 120) / 2) * 2; if (V.c.hz !== hz) { V.c.hz = hz; v.root.style.setProperty('--hz', hz + '%'); }
    v.groundY = me.y - 60; // les particules ne rebondissent pas sur un sol imaginaire
  }

  function unmount() {
    if (!V) return;
    V.timers.forEach(clearTimeout); V.h.dispose(); V.ctl.dispose(); V.hud.dispose();
    if (V.ui.parentNode) V.ui.parentNode.removeChild(V.ui);
    V = null; qA = vA = null;
  }

  global.ChuteView = { mount: mount, render: render, unmount: unmount, STY: STY, _v: function () { return V; } };
})(typeof window !== 'undefined' ? window : globalThis);
