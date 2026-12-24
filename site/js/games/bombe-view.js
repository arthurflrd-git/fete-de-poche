/* Bombe Minute (id: bombe) — affichage. Un atelier d'artificiers vu de dessus : toute l'arène tient à l'écran.
 * Téléphone couché : la grille est tournée d'un quart de tour (le long côté devient horizontal), joystick compris.
 * Mon personnage est prédit localement (même code de déplacement que l'hôte) ; les autres sont interpolés.
 */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', S = null, C = null;
  function P3() { return global.Party3D; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  // palette de chaque arène : sol ×2, mur, bord, pilier (dessus, côtés), lueur
  var LOOK = {
    atelier: { f: ['#E3C795', '#D2B07A'], wall: '#B8402F', cap: '#E0A040', pil: ['#3D5AA8', '#2B3F7A'], pic: '#F2C14E' },
    miroirs: { f: ['#CDB9E6', '#B9A2D8'], wall: '#5B3FA0', cap: '#E3A93F', pil: ['#6C52BD', '#40307C'], pic: '#BFF3FF' },
    ecluses: { f: ['#A9D6C8', '#93C5B6'], wall: '#17696B', cap: '#E8BC4E', pil: ['#357A8B', '#214A5C'], pic: '#7FE3F0' },
    froid: { f: ['#BCD0DF', '#A9C1D3'], wall: '#2C5289', cap: '#C4D6E6', pil: ['#4C7DBB', '#2F568C'], pic: '#9BE1FF' },
    tuyaux: { f: ['#E2BFA6', '#D1AA8E'], wall: '#7A3F29', cap: '#C97C3E', pil: ['#7A6087', '#4E3F57'], pic: '#E9A05B' },
    reserve: { f: ['#D3CB9C', '#C1B884'], wall: '#4F5D31', cap: '#D9942F', pil: ['#5F6B75', '#434C55'], pic: '#E8483F' }
  };
  var PAIR = ['#FF4F9A', '#1FB5A8'];
  var ICO_BG = ['#FF6B5E', '#FF9F43', '#35C2E0', '#3A86FF', '#9B5DE5', '#F15BB5', '#3A3560', '#6FCBF0', '#FF4F9A', '#5C6B3A', '#C98F4E', '#2EC4A0', '#FFD23F'];

  /* ================================ pictogrammes (atlas 3D et boutons) ================================ */
  function star(g, x, y, r, n, k) { g.beginPath(); for (var i = 0; i < n * 2; i++) { var a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fs(g, c) { g.fillStyle = c; g.fill(); g.stroke(); }
  function line(g, pts) { g.beginPath(); for (var i = 0; i < pts.length; i += 2) g[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]); g.stroke(); }
  // dessin dans un carré de 100 × 100
  function drawItem(g, t, noCard) {
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 7;
    if (!noCard) { rr(g, 7, 7, 86, 86, 24); fs(g, ICO_BG[t]); }
    var W = '#FFFDF7';
    switch (t) {
      case 0: rr(g, 32, 36, 36, 44, 8); fs(g, W); line(g, [32, 52, 68, 52]); line(g, [50, 36, 50, 26, 62, 20]); star(g, 66, 20, 10, 4, 0.4); g.lineWidth = 3; fs(g, '#FFD23F'); break;
      case 1: g.lineWidth = 20; line(g, [50, 22, 50, 78]); line(g, [22, 50, 78, 50]); g.strokeStyle = W; g.lineWidth = 9; line(g, [50, 22, 50, 78]); line(g, [22, 50, 78, 50]); break;
      case 2: g.beginPath(); g.moveTo(56, 18); g.lineTo(28, 56); g.lineTo(47, 56); g.lineTo(42, 82); g.lineTo(72, 43); g.lineTo(53, 43); g.closePath(); fs(g, W); break;
      case 3: g.beginPath(); g.moveTo(50, 20); g.lineTo(76, 29); g.quadraticCurveTo(76, 66, 50, 82); g.quadraticCurveTo(24, 66, 24, 29); g.closePath(); fs(g, W); line(g, [39, 50, 48, 60, 62, 40]); break;
      case 4: g.beginPath(); g.moveTo(50, 16); g.lineTo(70, 74); g.lineTo(30, 74); g.closePath(); fs(g, W); g.lineWidth = 6; line(g, [41, 42, 60, 48]); line(g, [36, 58, 65, 65]); break;
      case 5: g.beginPath(); g.moveTo(24, 40); g.lineTo(76, 40); g.lineTo(50, 82); g.closePath(); fs(g, W); rr(g, 42, 18, 16, 22, 5); fs(g, '#FFD23F'); break;
      case 6: rr(g, 28, 38, 44, 42, 8); fs(g, W); line(g, [60, 38, 68, 18]); g.beginPath(); g.arc(50, 58, 9, 0, 7); g.lineWidth = 5; fs(g, '#E8483F'); break;
      case 7: g.lineWidth = 8; for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3 + Math.PI / 2, x = Math.cos(a) * 30, y = Math.sin(a) * 30; line(g, [50 - x, 50 - y, 50 + x, 50 + y]); } g.strokeStyle = W; g.lineWidth = 3; for (i = 0; i < 3; i++) { a = i * Math.PI / 3 + Math.PI / 2; x = Math.cos(a) * 30; y = Math.sin(a) * 30; line(g, [50 - x, 50 - y, 50 + x, 50 + y]); } g.strokeStyle = INK; g.lineWidth = 5; star(g, 50, 50, 13, 6, 0.6); fs(g, W); break;
      case 8: star(g, 50, 52, 33, 5, 0.45); fs(g, W); g.fillStyle = '#FF4F9A'; g.beginPath(); g.arc(50, 52, 7, 0, 7); g.fill(); break;
      case 9: g.beginPath(); g.ellipse(50, 60, 30, 15, 0, 0, 7); fs(g, W); g.beginPath(); g.arc(50, 50, 8, 0, 7); fs(g, '#E8483F'); line(g, [26, 40, 20, 32]); line(g, [74, 40, 80, 32]); break;
      case 10: rr(g, 24, 26, 52, 50, 6); fs(g, W); line(g, [24, 26, 76, 76]); line(g, [76, 26, 24, 76]); break;
      case 11: g.setLineDash([1, 12]); rr(g, 44, 24, 36, 52, 6); g.stroke(); g.setLineDash([]); g.strokeStyle = INK; g.lineWidth = 16; line(g, [18, 50, 62, 50]); line(g, [48, 34, 64, 50, 48, 66]); g.strokeStyle = W; g.lineWidth = 6; line(g, [18, 50, 62, 50]); line(g, [48, 34, 64, 50, 48, 66]); break;
      case 12: g.beginPath(); g.arc(28, 62, 11, 0, 7); g.setLineDash([2, 9]); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(28, 62, 45, -1.35, -0.42); g.stroke(); star(g, 72, 50, 19, 4, 0.42); g.lineWidth = 5; fs(g, W); break;
    }
  }
  var icoCache = {};
  function icoURL(t) { if (!icoCache[t]) { var cv = document.createElement('canvas'); cv.width = cv.height = 100; drawItem(cv.getContext('2d'), t); icoCache[t] = cv.toDataURL(); } return icoCache[t]; }
  // cases de l'atlas (8 × 8, 128 px)
  var AT = { danger: 16, warn: 17, glow: 18, chev: 19, ring: 20, swirl: 21, spark: 22, blast: 23, target: 24, shadow: 25, solid: 26, gate: 27 };
  function atlas(v) {
    var tx = v.canvasTex(1024, 1024, function (g) {
      function cell(i, fn) { g.save(); g.translate((i % 8) * 128, Math.floor(i / 8) * 128); g.beginPath(); g.rect(1, 1, 126, 126); g.clip(); g.scale(1.28, 1.28); fn(); g.restore(); }
      C.ITEMS.forEach(function (o, i) { cell(i, function () { drawItem(g, i); }); });
      cell(AT.danger, function () { rr(g, 7, 7, 86, 86, 16); g.fillStyle = 'rgba(255,255,255,.62)'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(34, 34); g.lineTo(66, 66); g.moveTo(66, 34); g.lineTo(34, 66); g.stroke(); });
      cell(AT.warn, function () { rr(g, 4, 4, 92, 92, 6); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill(); g.save(); g.clip(); g.lineWidth = 11; g.strokeStyle = '#fff'; for (var k = -100; k < 100; k += 26) line(g, [k, 100, k + 100, 0]); g.restore(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke(); });
      cell(AT.glow, function () { var gr = g.createRadialGradient(50, 50, 4, 50, 50, 48); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 100, 100); });
      cell(AT.chev, function () { g.lineWidth = 15; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#fff'; line(g, [24, 64, 50, 38, 76, 64]); });
      cell(AT.ring, function () { g.lineWidth = 12; g.strokeStyle = '#fff'; g.beginPath(); g.arc(50, 50, 38, 0, 7); g.stroke(); });
      cell(AT.swirl, function () { g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = '#fff'; for (var k = 0; k < 3; k++) { g.beginPath(); for (var q = 0; q < 20; q++) { var a = k * 2.09 + q * 0.17, r = 5 + q * 2; g[q ? 'lineTo' : 'moveTo'](50 + Math.cos(a) * r, 50 + Math.sin(a) * r); } g.stroke(); } });
      cell(AT.spark, function () { star(g, 50, 50, 46, 4, 0.22); g.fillStyle = '#fff'; g.fill(); g.save(); g.translate(50, 50); g.rotate(Math.PI / 4); g.translate(-50, -50); star(g, 50, 50, 28, 4, 0.25); g.fill(); g.restore(); });
      cell(AT.blast, function () { g.lineCap = 'round'; g.strokeStyle = '#fff'; for (var k = 0; k < 12; k++) { var a = k * Math.PI / 6, l = k % 2 ? 34 : 45; g.lineWidth = k % 2 ? 5 : 8; line(g, [50 + Math.cos(a) * 15, 50 + Math.sin(a) * 15, 50 + Math.cos(a) * l, 50 + Math.sin(a) * l]); } g.fillStyle = '#fff'; g.beginPath(); g.arc(50, 50, 13, 0, 7); g.fill(); });
      cell(AT.target, function () { g.lineWidth = 9; g.strokeStyle = '#fff'; g.beginPath(); g.arc(50, 50, 30, 0, 7); g.stroke(); [[50, 6, 50, 32], [50, 68, 50, 94], [6, 50, 32, 50], [68, 50, 94, 50]].forEach(function (l) { line(g, l); }); });
      cell(AT.shadow, function () { var gr = g.createRadialGradient(50, 50, 4, 50, 50, 46); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 100, 100); });
      cell(AT.solid, function () { rr(g, 3, 3, 94, 94, 10); g.fillStyle = '#fff'; g.fill(); });
      cell(AT.gate, function () { g.lineWidth = 9; g.strokeStyle = '#fff'; g.setLineDash([16, 12]); rr(g, 8, 8, 84, 84, 10); g.stroke(); });
    });
    tx.anisotropy = 4; return tx;
  }

  /* un seul maillage pour toutes les images plates (sol ou face caméra) : 1 appel de dessin */
  function Quads(v, tex, max, order) {
    var T = v.THREE, g = new T.BufferGeometry(), pos = new Float32Array(max * 12), uv = new Float32Array(max * 8), col = new Float32Array(max * 16), idx = [], n = 0;
    for (var i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    var ap = new T.BufferAttribute(pos, 3), au = new T.BufferAttribute(uv, 2), ac = new T.BufferAttribute(col, 4);
    ap.setUsage(T.DynamicDrawUsage); au.setUsage(T.DynamicDrawUsage); ac.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', ap); g.setAttribute('uv', au); g.setAttribute('color', ac); g.setIndex(idx);
    var me = new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, transparent: true, vertexColors: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    me.frustumCulled = false; me.renderOrder = order; v.scene.add(me);
    function put(cell, c, a) {
      var u0 = (cell % 8) / 8 + 0.002, v1 = 1 - Math.floor(cell / 8) / 8 - 0.002, u1 = u0 + 0.121, v0 = v1 - 0.121, k = n * 8, q = n * 16;
      uv[k] = u0; uv[k + 1] = v0; uv[k + 2] = u1; uv[k + 3] = v0; uv[k + 4] = u1; uv[k + 5] = v1; uv[k + 6] = u0; uv[k + 7] = v1;
      for (var j = 0; j < 4; j++) { col[q + j * 4] = c[0]; col[q + j * 4 + 1] = c[1]; col[q + j * 4 + 2] = c[2]; col[q + j * 4 + 3] = a; }
      n++;
    }
    return {
      begin: function () { n = 0; },
      // à plat sur le sol, tournée de `ang` autour de y (ang = 0 : le haut du dessin vers -z)
      flat: function (x, y, z, s, ang, cell, c, a) {
        if (n >= max) return; var h = s / 2, co = Math.cos(ang) * h, si = Math.sin(ang) * h, k = n * 12;
        pos[k] = x - co + si; pos[k + 1] = y; pos[k + 2] = z + si + co; pos[k + 3] = x + co + si; pos[k + 4] = y; pos[k + 5] = z - si + co;
        pos[k + 6] = x + co - si; pos[k + 7] = y; pos[k + 8] = z - si - co; pos[k + 9] = x - co - si; pos[k + 10] = y; pos[k + 11] = z + si - co;
        put(cell, c, a);
      },
      bill: function (x, y, z, s, rot, cell, c, a) { // face à la caméra
        if (n >= max) return; var e = v.camera.matrixWorld.elements, h = s / 2, co = Math.cos(rot) * h, si = Math.sin(rot) * h, k = n * 12, P = [[-co + si, -si - co], [co + si, si - co], [co - si, si + co], [-co - si, -si + co]];
        for (var j = 0; j < 4; j++) { var r = P[j][0], u = P[j][1]; pos[k + j * 3] = x + e[0] * r + e[4] * u; pos[k + j * 3 + 1] = y + e[1] * r + e[5] * u; pos[k + j * 3 + 2] = z + e[2] * r + e[6] * u; }
        put(cell, c, a);
      },
      end: function () { g.setDrawRange(0, n * 6); ap.needsUpdate = au.needsUpdate = ac.needsUpdate = true; me.visible = n > 0; }
    };
  }
  var rgbC = {};
  function rgb(h) { if (!rgbC[h]) { var n = parseInt(h.slice(1), 16); rgbC[h] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; } return rgbC[h]; }
  var WHITE = [1, 1, 1];

  /* ================================ montage ================================ */
  function mount(el, ctx) {
    C = global.BombeCore;
    S = { el: el, ctx: ctx, snap: null, view: null, ip: P3().interp({ delay: 0.1, jump: 1.6 }), lastEv: null, rot: 0, arKey: '', me: null, hist: [], idx: {}, col: {}, flames: [], known: {}, blocks: {}, dying: {}, boomAt: 0,
      active: -9, mv: { x: 0, z: 0 }, sentMv: '0,0', sentAt: 0, mvT: 0, camKey: '', camAt: -9, doorY: {}, ghost: {}, rd: -1, ph: '', mat4s: null };
    var ui = document.createElement('div'); ui.className = 'bm-ui';
    ui.innerHTML = '<div class="bm-stats"></div><div class="bm-card hide"></div><div class="bm-res hide"></div>';
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'b', label: 'Bombe', color: '#FF5D4F' }, { id: 'p', label: 'Pouvoir', color: '#FFD23F' }], send: false, onMove: onMove, onButton: onButton });
    el.appendChild(ui); S.ui = ui; S.stats = ui.querySelector('.bm-stats'); S.card = ui.querySelector('.bm-card'); S.resEl = ui.querySelector('.bm-res');
    S.bB = S.ctl.el.querySelector('[data-id="b"]'); S.bP = S.ctl.el.querySelector('[data-id="p"]');
    S.bB.insertAdjacentHTML('beforeend', '<u class="bm-dots"></u>');
    S.bP.insertAdjacentHTML('afterbegin', '<img class="bm-pi" alt="" draggable="false">'); S.bP.insertAdjacentHTML('beforeend', '<u class="bm-ch"></u>');
    S.h = P3().create(el, ctx, { frame: frame, particles: false });
    S.h.then(function (v) { if (!v || !S) return; S.view = v; init(v); });
  }
  function meEnt() { var r = null; if (S && S.snap) S.snap.P.forEach(function (e) { if (e[0] === S.ctx.me) r = e; }); return r; }
  // joystick (écran) → grille
  function onMove(x, z) {
    if (!S) return;
    S.mv = S.rot ? { x: -z, z: x } : { x: x, z: z };
    if (x || z) S.active = now();
    var wait = 45 - (performance.now() - S.sentAt);
    if (wait <= 0) flush(); else if (!S.mvT) S.mvT = setTimeout(flush, wait);
  }
  function flush() {
    if (!S) return; S.mvT = 0;
    var q = { x: Math.round(S.mv.x * 5) / 5, z: Math.round(S.mv.z * 5) / 5 }, k = q.x + ',' + q.z;
    if (k === S.sentMv) return; S.sentMv = k; S.sentAt = performance.now();
    S.ctx.send({ t: 'mv', x: q.x, z: q.z });
  }
  function now() { return performance.now() / 1000; }
  function onButton(id, d) {
    if (!S || !d || !S.snap || S.snap.ph !== 'run' || S.ctx.spectating) return;
    var me = meEnt(); if (!me) return;
    var al = me[5] & 1, cell = -1;
    S.ctx.vibrate(12);
    if (al && S.me && S.M) cell = C.cellOf(S.M, S.me.x, S.me.z);
    if (id === 'b' || !al) { if (al && me[6] <= 0) { S.ctx.sfx('error'); return; } S.ctx.send({ t: 'b', r: S.snap.rd, c: cell }); if (!al && me[12] > 0) S.ctx.sfx('error'); }
    else { if (!(me[5] & 128) && (me[9] < 4 || me[10] <= 0)) { S.hud.note('Casse des caisses pour trouver un pouvoir', 1500); S.ctx.sfx('error'); return; } S.ctx.send({ t: 'p', r: S.snap.rd }); }
  }

  /* ------------------------------ géométries partagées ------------------------------ */
  function init(v) {
    var T = v.THREE, G = v.geo, m4 = v.m4;
    S.tex = atlas(v); S.qg = Quads(v, S.tex, 900, 2); S.qb = Quads(v, S.tex, 420, 6);
    S.im = [];
    // teinte du propriétaire : seulement sur les parties blanches (étiquettes crème et encre gardent leur couleur)
    var tint = new T.MeshLambertMaterial({ vertexColors: true });
    tint.onBeforeCompile = function (sh) { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', 'vColor = vec3(1.0);\n#ifdef USE_COLOR\nvColor *= color;\n#endif\n#ifdef USE_INSTANCING_COLOR\nfloat hiC = max(vColor.r, max(vColor.g, vColor.b)), loC = min(vColor.r, min(vColor.g, vColor.b));\nif (hiC - loC < 0.012 && loC > 0.5) vColor.xyz *= instanceColor.xyz;\n#endif'); };
    function inst(build, max, mt) { var M = v.merger(); build(M); var im = new T.InstancedMesh(M.geometry(), mt || v.vmat, max), w = new T.Color(1, 1, 1); for (var i = 0; i < max; i++) im.setColorAt(i, w); im.count = 0; im.frustumCulled = false; im.visible = false; v.scene.add(im); S.im.push(im); return im; }
    S.crate = inst(function (M) {
      M.add(G.box, m4(0, 0.38, 0, 0.88, 0.74, 0.88), '#DDA765', '#BE8447'); M.add(G.box, m4(0, 0.39, 0, 0.92, 0.77, 0.16), '#F4E2BE', '#D9BE8C'); M.add(G.box, m4(0, 0.39, 0, 0.16, 0.775, 0.92), '#F4E2BE', '#D9BE8C');
      M.add(G.octa, m4(0, 0.79, 0, 0.42, 0.12, 0.42, 0, 0.4, 0), '#E8483F'); M.add(G.box, m4(0, 0.03, 0, 0.94, 0.06, 0.94), '#6B4423');
    }, 170);
    S.barrel = inst(function (M) { M.add(G.cyl10, m4(0, 0.4, 0, 0.8, 0.8, 0.8), '#7A3B2B', '#C0392B'); [0.14, 0.66].forEach(function (y) { M.add(G.cyl10, m4(0, y, 0, 0.86, 0.09, 0.86), '#F2C14E'); }); M.add(G.cyl10, m4(0, 0.81, 0, 0.62, 0.04, 0.62), '#2B2238'); M.add(G.octa, m4(0, 0.86, 0, 0.36, 0.1, 0.36), '#FFD23F'); }, 60);
    S.block = inst(function (M) { M.add(G.box, m4(0, 0.42, 0, 0.98, 0.84, 0.98), '#6A6590', '#443F68'); M.add(G.box, m4(0, 0.86, 0, 0.7, 0.06, 0.7), '#8A85B5', '#5E5985'); [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { M.add(G.sph, m4(a * 0.4, 0.85, b * 0.4, 0.12), '#F2C14E'); }); }); }, 170);
    S.door = inst(function (M) { M.add(G.box, m4(0, 0.33, 0, 0.94, 0.66, 0.94), '#F4C95D', '#D9962E'); for (var k = -1; k <= 1; k++) M.add(G.box, m4(k * 0.3, 0.335, 0, 0.13, 0.67, 0.96), INK, '#2B2550'); }, 60);
    var F = '#FFF4E0';
    var B = [
      function (M) { M.add(G.cyl10, m4(0, 0.33, 0, 0.6, 0.58, 0.6), '#FFFFFF'); M.add(G.cyl10, m4(0, 0.09, 0, 0.66, 0.09, 0.66), INK); M.add(G.cyl10, m4(0, 0.58, 0, 0.66, 0.09, 0.66), INK); M.add(G.cyl10, m4(0, 0.64, 0, 0.54, 0.05, 0.54), '#FFFFFF'); M.add(G.cyl10, m4(0, 0.34, 0, 0.63, 0.12, 0.63), F); M.add(G.cyl10, m4(0.03, 0.74, 0, 0.07, 0.22, 0.07, 0, 0, -0.35), INK); },
      function (M) { M.add(G.cone8, m4(0, 0.5, 0, 0.66, 1, 0.66), '#FFFFFF'); for (var k = 0; k < 3; k++) M.add(G.cyl10, m4(0, 0.16 + k * 0.23, 0, 0.62 - k * 0.15, 0.07, 0.62 - k * 0.15, 0.2, 0, 0.12), INK); M.add(G.cyl10, m4(0, 0.05, 0, 0.7, 0.08, 0.7), '#F2C14E'); },
      function (M) { M.add(G.cone8, m4(0, 0.24, 0, 0.8, 0.46, 0.8, Math.PI, 0, 0), '#FFFFFF'); M.add(G.cyl10, m4(0, 0.5, 0, 0.82, 0.12, 0.82), INK); M.add(G.cyl10, m4(0, 0.58, 0, 0.66, 0.08, 0.66), F); [0, 1, 2].forEach(function (k) { M.add(G.box, m4(Math.sin(k * 2.09) * 0.24, 0.63, Math.cos(k * 2.09) * 0.24, 0.14, 0.03, 0.24, 0, k * 2.09, 0), '#E8483F'); }); M.add(G.cyl10, m4(0, 0.76, 0, 0.13, 0.32, 0.13), '#F2C14E'); },
      function (M) { M.add(G.box, m4(0, 0.28, 0, 0.62, 0.5, 0.52), '#FFFFFF'); M.add(G.box, m4(0, 0.06, 0, 0.68, 0.1, 0.58), INK); M.add(G.box, m4(0, 0.55, 0, 0.5, 0.05, 0.4), F); M.add(G.sph, m4(0, 0.6, 0.02, 0.24, 0.18, 0.24), '#FF3D3D'); M.add(G.cyl10, m4(0.24, 0.8, -0.16, 0.05, 0.6, 0.05), INK); M.add(G.sph, m4(0.24, 1.1, -0.16, 0.14), '#FFD23F'); },
      function (M) { M.add(G.ico, m4(0, 0.4, 0, 0.76), '#BDEBFF', '#7CC7EE'); [0, 1, 2].forEach(function (k) { M.add(G.box, m4(0, 0.42, 0, 0.9, 0.07, 0.07, 0, k * Math.PI / 3, 0), '#FFFFFF'); }); M.add(G.box, m4(0, 0.42, 0, 0.07, 0.9, 0.07), '#FFFFFF'); },
      function (M) { for (var k = 0; k < 5; k++) { var a = k * 1.2566; M.add(G.cyl10, m4(Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2, 0.2, 0.66, 0.2, Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22), k % 2 ? '#FFFFFF' : F); M.add(G.cone8, m4(Math.cos(a) * 0.29, 0.77, Math.sin(a) * 0.29, 0.24, 0.24, 0.24, Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22), ['#FF4F9A', '#FFD23F', '#2EE6A8', '#3A86FF', '#FF8A3D'][k]); } M.add(G.cyl10, m4(0, 0.3, 0, 0.62, 0.12, 0.62), INK); },
      function (M) { M.add(G.cyl10, m4(0, 0.07, 0, 0.74, 0.14, 0.74), '#FFFFFF', '#C9CED8'); M.add(G.cyl10, m4(0, 0.04, 0, 0.8, 0.08, 0.8), INK); M.add(G.sph, m4(0, 0.16, 0, 0.26, 0.18, 0.26), '#FF3D3D'); [0, 1, 2, 3].forEach(function (k) { M.add(G.sph, m4(Math.cos(k * 1.57 + 0.78) * 0.26, 0.15, Math.sin(k * 1.57 + 0.78) * 0.26, 0.1), INK); }); },
      function (M) { M.add(G.cyl10, m4(0, 0.25, 0, 0.36, 0.46, 0.36), '#FFFFFF'); M.add(G.cyl10, m4(0, 0.07, 0, 0.42, 0.08, 0.42), INK); M.add(G.cyl10, m4(0, 0.43, 0, 0.42, 0.07, 0.42), INK); M.add(G.cyl10, m4(0, 0.48, 0, 0.32, 0.05, 0.32), '#FFFFFF'); M.add(G.cyl10, m4(0.02, 0.56, 0, 0.06, 0.18, 0.06), INK); }
    ];
    S.bim = B.map(function (b) { return inst(b, 44, tint); });
    var pg = new T.OctahedronGeometry(0.5, 0), pm = new T.MeshBasicMaterial({ color: 0xffffff }), wc = new T.Color(1, 1, 1);
    S.petal = new T.InstancedMesh(pg, pm, 720); for (var i = 0; i < 720; i++) S.petal.setColorAt(i, wc); S.petal.count = 0; S.petal.frustumCulled = false; v.scene.add(S.petal);
    S.iceMat = new T.MeshLambertMaterial({ color: 0xA8E1FF, transparent: true, opacity: 0.6, emissive: 0x2A6A8A, depthWrite: false }); S.bubMat = new T.MeshLambertMaterial({ color: 0x7FC4FF, transparent: true, opacity: 0.34, emissive: 0x2A5AAA, depthWrite: false });
    S.aura = {}; S.D = new T.Object3D(); S.tc = new T.Color();
    v.cam.mode = 'free';
    // le décor autour suit le thème, mais l'atelier garde ses vraies couleurs : lumière presque blanche
    v.scene.traverse(function (o) { if (o.isLight) o.color.lerp(S.tc.set('#FFFFFF'), 0.8); });
  }
  function color(i) { return S.col[i] || '#B9B4D8'; }
  function setInst(im, k, x, y, z, s, ry, sy, c, rx) {
    var D = S.D; D.position.set(x, y, z); D.rotation.set(rx || 0, ry || 0, 0); D.scale.set(s, sy == null ? s : sy, s); D.updateMatrix(); im.setMatrixAt(k, D.matrix);
    if (c) { S.tc.set(c); im.setColorAt(k, S.tc); }
  }
  function doneInst(im, n) { im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }
  // case → scène
  function X(x, z) { return S.rot ? z - (S.H - 1) / 2 : x - (S.W - 1) / 2; }
  function Z(x, z) { return S.rot ? (S.W - 1) / 2 - x : z - (S.H - 1) / 2; }
  function yawS(a) { return S.rot ? a + Math.PI / 2 : a; }

  /* ------------------------------ décor de l'arène ------------------------------ */
  function kill(o) { S.view.scene.remove(o); o.traverse(function (q) { if (q.geometry) q.geometry.dispose(); }); }
  function build(v, s) {
    var key = s.ar + s.w + 'x' + s.h + 'r' + S.rot; if (S.arKey === key) return;
    S.arKey = key; S.W = s.w; S.H = s.h; S.P = C.plan(s.ar, s.w, s.h); S.camKey = ''; S.camAt = -9; S.dynStr = '';
    if (S.stat) kill(S.stat); if (S.isle) kill(S.isle); if (S.ring) kill(S.ring);
    var G = v.geo, m4 = v.m4, L = LOOK[s.ar], M = v.merger(), W = s.w, H = s.h, P = S.P, mix = P3().mix, sh = P3().shade, ox = (W - 1) / 2, oz = (H - 1) / 2, c, r, i, wh = 0.5;
    M.add(G.box, m4(0, -0.42, 0, W + 2.5, 0.72, H + 2.5), L.cap, sh(L.wall, -0.35));
    for (r = 0; r < H; r++) for (c = 0; c < W; c++) {
      i = r * W + c; var x = c - ox, z = r - oz, k = P.s[i], base = L.f[(c + r) % 2], a = null;
      if (k === C.GLACE) base = (c + r) % 2 ? '#8CCDEB' : '#9BD8F2'; else if (k === C.TAPIS) base = (c + r) % 2 ? '#5A5478' : '#544E72';
      M.add(G.box, m4(x, -0.04, z, 0.985, 0.08, 0.985), base, sh(base, -0.2));
      if (k === C.PILIER) pillar(M, G, m4, s.ar, L, x, z, c + r * 3);
      else if (k === C.MIROIR) { a = PAIR[(i < P.twin[i] ? i : P.twin[i]) % 2 ? 0 : 1]; a = mirrorCol(P, i); M.add(G.cyl10, m4(x, 0.03, z, 0.96, 0.08, 0.96), a, sh(a, -0.3)); M.add(G.cyl10, m4(x, 0.075, z, 0.78, 0.03, 0.78), '#FFFFFF'); [0, 1, 2, 3].forEach(function (q) { M.add(G.octa, m4(x + (q % 2 ? 0.42 : -0.42), 0.18, z + (q > 1 ? 0.42 : -0.42), 0.14, 0.34, 0.14), '#FFF2B8'); }); }
      else if (k === C.PORTE) { var hz = P.grp[i] === 0; [-1, 1].forEach(function (q) { M.add(G.box, m4(x + (hz ? 0 : q * 0.47), 0.3, z + (hz ? q * 0.47 : 0), 0.14, 0.6, 0.14), INK); M.add(G.sph, m4(x + (hz ? 0 : q * 0.47), 0.64, z + (hz ? q * 0.47 : 0), 0.2), hz ? '#FF8A3D' : '#3A86FF'); }); }
      else if (k === C.TUYAU) {
        a = mirrorCol(P, i); M.add(G.box, m4(x, 0.3, z, 0.74, 0.6, 0.74), '#C9803F', '#9E5E2B'); [0, 1, 2, 3].forEach(function (q) { var dx = [0, 1, 0, -1][q], dz = [-1, 0, 1, 0][q]; M.add(G.cyl10, m4(x + dx * 0.38, 0.34, z + dz * 0.38, 0.6, 0.18, 0.6, dz ? Math.PI / 2 : 0, 0, dx ? Math.PI / 2 : 0), a); M.add(G.cyl10, m4(x + dx * 0.475, 0.34, z + dz * 0.475, 0.42, 0.02, 0.42, dz ? Math.PI / 2 : 0, 0, dx ? Math.PI / 2 : 0), INK); });
        M.add(G.cyl10, m4(x, 0.68, z, 0.6, 0.16, 0.6), a); M.add(G.cyl10, m4(x, 0.77, z, 0.4, 0.03, 0.4), INK);
      }
    }
    // mur d'enceinte : promenade des éliminés
    function wall(x, z, n) { M.add(G.box, m4(x, wh / 2 - 0.05, z, 0.99, wh, 0.99), L.wall, sh(L.wall, -0.28)); M.add(G.box, m4(x, wh - 0.03, z, 0.8, 0.05, 0.8), n % 2 ? sh(L.wall, 0.16) : sh(L.wall, 0.28)); }
    for (c = -1; c <= W; c++) { wall(c - ox, -1 - oz, c + 1); wall(c - ox, H - oz, c + 1); }
    for (r = 0; r < H; r++) { wall(-1 - ox, r - oz, r); wall(W - ox, r - oz, r); }
    // fusées et lampions aux coins, hors du labyrinthe
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q, n) {
      var x = q[0] * (ox + 1), z = q[1] * (oz + 1), cl = ['#FF4F9A', '#FFD23F', '#2EE6A8', '#3A86FF'][n];
      M.add(G.cyl10, m4(x, 0.62, z, 0.7, 0.3, 0.7), L.cap); 
    });
    var g = new v.THREE.Group(); g.add(M.mesh()); g.rotation.y = S.rot ? Math.PI / 2 : 0; v.scene.add(g); S.stat = g;
    var w = (S.rot ? H : W) + 5.4, d = (S.rot ? W : H) + 5.4, D = v.merger();
    S.isle = v.ground({ w: w, d: d, y: -0.8, tile: 1.6, thickness: 1.4 });
    // matériel d'artificier posé sur l'île, en haut et en bas de l'arène
    var rnd = P3().rng(77), hx = w / 2 - 0.8, hz2 = d / 2 - 0.75;
    function rocket(x, z, s2, cl) { var y = -0.8; D.add(G.cyl10, m4(x, y + 0.75 * s2, z, 0.34 * s2, 0.8 * s2, 0.34 * s2), cl); D.add(G.cone8, m4(x, y + 1.35 * s2, z, 0.46 * s2, 0.42 * s2, 0.46 * s2), '#FFF4E0'); D.add(G.cyl10, m4(x, y + 0.75 * s2, z, 0.36 * s2, 0.12 * s2, 0.36 * s2), '#FFD23F'); D.add(G.cyl10, m4(x + 0.14 * s2, y + 0.4 * s2, z, 0.05, 0.9 * s2, 0.05), '#8B5A2B'); }
    function spool(x, z) { var y = -0.8; D.add(G.cyl10, m4(x, y + 0.3, z, 0.6, 0.5, 0.6), '#F2C14E'); [0.05, 0.57].forEach(function (q) { D.add(G.cyl10, m4(x, y + q, z, 0.9, 0.1, 0.9), '#A0703C'); }); }
    for (i = 0; i < 9; i++) { var px = -hx + i * hx / 4 + (rnd() - 0.5) * 0.4; [-1, 1].forEach(function (q) { var t = rnd(); if (t < 0.55) rocket(px, q * hz2, 0.9 + rnd() * 0.5, ['#E8483F', '#3A86FF', '#2EC4A0', '#9B5DE5', '#FF8A3D'][Math.floor(rnd() * 5)]); else if (t < 0.8) spool(px, q * hz2); }); }
    S.isle.add(D.mesh());
    S.ring = v.decorRing(Math.max(w, d) / 2 + 1.5, 14, { seed: 31, y: -2.2, spread: 4 });
    v.groundY = 0;
    if (!S.sea) v.scene.traverse(function (o) { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.width === 900) { S.sea = o; o.material.color.lerp(new v.THREE.Color(v.palette.sky), 0.45); } });
  }
  function mirrorCol(P, i) { var a = Math.min(i, P.twin[i]), q = P.s.indexOf(P.s[i]); return a === q ? PAIR[0] : PAIR[1]; }
  function pillar(M, G, m4, ar, L, x, z, n) {
    var t = L.pil[0], s = L.pil[1];
    M.add(G.box, m4(x, 0.36, z, 0.94, 0.72, 0.94), t, s);
    if (ar === 'atelier') { M.add(G.cyl10, m4(x, 0.86, z, 0.56, 0.3, 0.56), n % 3 ? '#E8483F' : '#2EC4A0'); [0.73, 1.0].forEach(function (y) { M.add(G.cyl10, m4(x, y, z, 0.76, 0.07, 0.76), '#F2C14E'); }); }
    else if (ar === 'miroirs') { M.add(G.box, m4(x, 0.74, z, 0.7, 0.06, 0.7), '#F2B84B'); M.add(G.octa, m4(x, 1.02, z, 0.42, 0.6, 0.42), L.pic); }
    else if (ar === 'ecluses') { M.add(G.box, m4(x, 0.74, z, 0.72, 0.05, 0.72), '#7FE3F0'); M.add(G.cyl10, m4(x, 0.82, z, 0.36, 0.2, 0.36), '#F4C95D'); }
    else if (ar === 'froid') { M.add(G.ico, m4(x, 0.74, z, 0.66, 0.3, 0.66, 0, n, 0), '#F4FAFF', '#D3E6F5'); }
    else if (ar === 'tuyaux') { M.add(G.cyl10, m4(x, 0.82, z, 0.6, 0.22, 0.6), '#D98A4B'); M.add(G.sph, m4(x, 0.95, z, 0.5, 0.3, 0.5), '#E9A05B'); }
    else { M.add(G.box, m4(x, 0.75, z, 0.72, 0.06, 0.72), '#2F363D'); [-0.16, 0.16].forEach(function (d) { M.add(G.cone8, m4(x + d, 0.95, z, 0.26, 0.4, 0.26), '#E8483F'); }); }
  }

  /* ------------------------------ caméra : tout le mur d'enceinte entre le score et les boutons ------------------------------ */
  function fit(v) {
    if (v.time - S.camAt < 0.7 && S.camKey) return;
    S.camAt = v.time;
    var R0 = v.canvas.getBoundingClientRect(), port = v.portrait, top = 12, bot = 10, side = 6;
    if (port) { var sc = S.hud.el.querySelector('.p3-top').getBoundingClientRect(), b = S.bB.getBoundingClientRect(); top = Math.max(60, sc.bottom - R0.top + 14); bot = Math.max(90, R0.bottom - b.top + 8); if (S.stats.offsetHeight) top = Math.max(top, S.stats.getBoundingClientRect().bottom - R0.top + 10); }
    var key = [v.w, v.h, S.W, S.H, S.rot, Math.round(top / 6), Math.round(bot / 6)].join(); if (key === S.camKey) return;
    S.camKey = key;
    var cam = v.camera, el = (port ? 64 : 62) * Math.PI / 180, hx = (S.rot ? S.H : S.W) / 2 + 1.05, hz = (S.rot ? S.W : S.H) / 2 + 1.05, pts = [[-hx, 0, hz], [hx, 0, hz], [-hx, 0.6, -hz], [hx, 0.6, -hz], [-hx, 0.6, hz], [hx, 0.6, hz]];
    cam.fov = 34; cam.aspect = v.w / v.h; cam.updateProjectionMatrix();
    var yLo = -1 + 2 * bot / v.h, yHi = 1 - 2 * top / v.h, xL = 1 - 2 * side / v.w, lz = 0, d = 30, p = new v.THREE.Vector3();
    function ext(dd, z) { cam.position.set(0, Math.sin(el) * dd, z + Math.cos(el) * dd); cam.lookAt(0, 0, z); cam.updateMatrixWorld(); var e = { x: 0, y0: 9, y1: -9 }; pts.forEach(function (q) { p.set(q[0], q[1], q[2]).project(cam); e.x = Math.max(e.x, Math.abs(p.x)); e.y0 = Math.min(e.y0, p.y); e.y1 = Math.max(e.y1, p.y); }); return e; }
    for (var it = 0; it < 7; it++) {
      var lo = 5, hi = 150; for (var k = 0; k < 24; k++) { var m = (lo + hi) / 2, e = ext(m, lz); if (e.x <= xL && e.y1 - e.y0 <= yHi - yLo) hi = m; else lo = m; } d = hi;
      var e2 = ext(d, lz); lz -= ((e2.y0 + e2.y1) / 2 - (yLo + yHi) / 2) * d * 0.33;
    }
    v.cam.pos.set(0, Math.sin(el) * d, lz + Math.cos(el) * d); v.cam.look.set(0, 0, lz); v.cam.init = true;
    v.scene.fog.near = d + 10; v.scene.fog.far = d + 90;
  }

  /* ------------------------------ réception d'un snapshot ------------------------------ */
  function render(snap, ctx) {
    if (!S) return;
    S.ctx = ctx; var prev = S.snap; S.snap = snap; S.at = now();
    var ents = {};
    snap.P.forEach(function (e) { S.idx[e[1]] = e[0]; if (!S.col[e[1]]) { var pl = ctx.player(e[0]); S.col[e[1]] = (pl && pl.color) || '#B9B4D8'; } ents[e[0]] = { x: e[2], z: e[3], a: e[4] }; });
    snap.B.forEach(function (b) { ents['#' + b[0]] = { x: b[2], z: b[3] }; });
    S.ip.push(snap.T, ents);
    if (snap.rd !== S.rd) { S.rd = snap.rd; S.me = null; S.hist = []; S.flames = []; S.known = {}; S.dying = {}; S.doorY = {}; S.ip.reset(); S.ip.push(snap.T, ents); S.fresh = true; }
    S.dyn = C.readDyn(snap); S.bombs = C.readBombs(snap); S.P = C.plan(snap.ar, snap.w, snap.h); S.W = snap.w; S.H = snap.h;
    S.M = C.monde(S.P, S.dyn, snap.t, S.bombs);
    S.danger = snap.ph === 'run' ? C.dangerMap(S.M, S.bombs.filter(function (b) { return !(b.k === C.K.mine && b.fuse > 5); }).map(function (b) { return b.k === C.K.tele ? { k: b.k, x: b.x, z: b.z, range: b.range, fuse: Math.min(b.fuse, 1.2), rolling: -1 } : b; }), [], []) : null;
    snap.F.forEach(function (f) { if (S.known[f[0]]) return; S.known[f[0]] = 1; S.flames.push({ t: 0, k: f[1], c: f[2] < 0 ? '#FF8A3D' : color(f[2]), cells: f[3] }); boom(f); });
    reconcile(snap, meEnt());
    hud(snap, prev, ctx);
    events(snap, ctx);
  }
  function reconcile(snap, e) {
    if (!e || !(e[5] & 1)) { S.me = null; return; }
    if (!S.me) S.me = { x: e[2], z: e[3], d: C.dirOf(e[4]), sl: -1, ix: 0, iz: 0 };
    var m = S.me, best = 1e9; m.turbo = e[8]; m.pass = e[5] & 8 ? 1 : 0; m.fz = e[5] & 2 ? 1 : 0;
    // l'hôte est en retard sur moi : sa position doit se trouver sur mon chemin récent
    S.hist.forEach(function (h) { var d = Math.abs(h[0] - e[2]) + Math.abs(h[1] - e[3]); if (d < best) { best = d; S.hb = h; } });
    if (snap.ph !== 'run' || m.fz || best > 1.3) { m.x = e[2]; m.z = e[3]; m.sl = -1; S.hist = [[m.x, m.z, now()]]; }
    else if (best > 0.25 && S.hb) { m.x += (e[2] - S.hb[0]) * 0.5; m.z += (e[3] - S.hb[1]) * 0.5; S.hist.forEach(function (h) { h[0] += (e[2] - S.hb[0]) * 0.5; h[1] += (e[3] - S.hb[1]) * 0.5; }); }
  }
  function boom(f) {
    var ctx = S.ctx, v = S.view, t = now();
    if (t - S.boomAt > 0.09) { S.boomAt = t; if (f[1] === C.K.givre) { ctx.tone(1400, 0.25, 'sine'); ctx.tone(1050, 0.4, 'triangle'); } else { ctx.tone(f[1] === C.K.mini ? 120 : 78, 0.32, 'sawtooth'); ctx.tone(f[1] === C.K.mini ? 90 : 46, 0.42, 'square'); } }
    if (!v || !S.W) return;
    var i = f[3][0], x = i % S.W, z = Math.floor(i / S.W), me = S.me, near = me ? Math.abs(me.x - x) + Math.abs(me.z - z) : 9;
    v.shake(near < 4 ? 0.34 : 0.12); if (near < 3) ctx.vibrate(35);
    v.burst(X(x, z), 0.5, Z(x, z), { color: f[1] === C.K.givre ? ['#BDEBFF', '#FFFFFF'] : [f[2] < 0 ? '#FF8A3D' : color(f[2]), '#FFD23F', '#FFFFFF'], count: f[1] === C.K.bouquet ? 40 : 18, speed: 7, size: 0.16 });
  }
  function nm(i) { var p = S.ctx.player(S.idx[i]); return p ? p.name : '?'; }
  function events(snap, ctx) {
    var ev = snap.ev || [];
    if (S.lastEv === null) S.lastEv = ev.length ? ev[ev.length - 1][0] : 0;
    ev.forEach(function (e) {
      if (e[0] <= S.lastEv) return; S.lastEv = e[0];
      var v = S.view, mine = S.idx[e[2]] === ctx.me, W = S.W, x, z;
      function at(i) { x = i % W; z = Math.floor(i / W); return [X(x, z), Z(x, z)]; }
      var q;
      switch (e[1]) {
        case 'pose': if (mine) ctx.tone(330, 0.07, 'triangle'); break;
        case 'pw': if (mine) ctx.sfx('play'); break;
        case 'non': if (mine) ctx.sfx('error'); break;
        case 'clic': ctx.tone(1600, 0.05, 'square'); break;
        case 'caisse': if (v) { q = at(e[2]); v.burst(q[0], 0.4, q[1], { color: ['#DDA765', '#F4E2BE', '#BE8447'], count: 9, speed: 4, size: 0.2 }); } break;
        case 'mur': ctx.tone(200, 0.08, 'square'); if (v) { q = at(e[2]); v.dust(q[0], 0, q[1], { count: 5 }); } break;
        case 'obj': if (v) { q = at(e[3]); v.burst(q[0], 0.6, q[1], { color: [ICO_BG[e[4]], '#FFFFFF'], count: 12, speed: 4 }); }
          if (mine) { ctx.sfx('ding'); ctx.vibrate(20); var it = C.ITEMS[e[4]]; if (it.d) S.hud.note(it.n + ' : ' + it.d, 2300); else if (v) v.popText(q[0], 1.2, q[1], ['+1 pétard', '+1 portée', '+ vite', 'Bouclier'][e[4]], '#FFD23F', { size: 1.25 }); }
          break;
        case 'mort': S.dying[e[2]] = { t: 0, x: e[3], z: e[4] };
          if (v) { x = e[3]; z = e[4]; v.confetti(X(x, z), 0.8, Z(x, z), { count: 34, color: [color(e[2]), '#FFFFFF', '#2B2238'] }); v.dust(X(x, z), 0.2, Z(x, z), { count: 9, color: '#4A4560', size: 0.7 }); if (e[5] >= 0) v.popText(X(x, z), 1.4, Z(x, z), '+1', color(e[5]), { size: 1.5 }); }
          if (mine) { ctx.sfx('bad'); ctx.vibrate([60, 40, 90]); if (v) v.shake(0.7); S.hud.big(e[6] ? 'Écrabouillé !' : e[5] >= 0 ? 'Grillé par ' + nm(e[5]) + ' !' : 'Boum… raté !', 1500, 'small'); setTimeout(function () { if (S && S.snap && S.snap.ph === 'run') S.hud.note('Depuis le mur, lance des pétards !', 3000); }, 1500); }
          else { ctx.tone(520, 0.12, 'triangle'); ctx.tone(260, 0.3, 'triangle'); if (S.idx[e[5]] === ctx.me) { ctx.sfx('win'); S.hud.note('Tu as éliminé ' + nm(e[2]) + ' !', 1700); } }
          break;
        case 'gel': ctx.tone(1800, 0.2, 'sine'); if (mine) { ctx.vibrate(60); S.hud.note('Gelé !', 1100); } break;
        case 'bouc': ctx.tone(900, 0.2, 'square'); if (v) v.flash(S.idx[e[2]], '#7FC4FF', 0.5); if (mine) S.hud.note('Bouclier cassé !', 1300); break;
        case 'saut': case 'miroir': ctx.tone(700, 0.08, 'sine'); ctx.tone(1300, 0.16, 'sine'); if (v) { q = at(e[3]); v.burst(q[0], 0.5, q[1], { color: ['#FFFFFF', color(e[2])], count: 10, gravity: 0 }); q = at(e[4]); v.burst(q[0], 0.5, q[1], { color: ['#FFFFFF', color(e[2])], count: 10, gravity: 0 }); } break;
        case 'mine': ctx.sfx('alert'); break;
        case 'pousse': if (mine) ctx.tone(240, 0.1, 'triangle'); break;
        case 'baril': ctx.tone(130, 0.1, 'triangle'); break;
        case 'porte': ctx.tone(180, 0.12, 'square'); break;
        case 'livre': if (v) { q = at(e[2]); v.burst(q[0], 1, q[1], { color: ['#FFFFFF', '#FFD23F'], count: 8, speed: 3 }); } break;
        case 'bloc': if (v) { q = at(e[2]); v.dust(q[0], 0, q[1], { count: 3 }); } if (now() - (S.thud || 0) > 0.12) { S.thud = now(); ctx.tone(95, 0.12, 'square'); } break;
        case 'murs': S.hud.big('Les murs se referment !', 1700, 'small'); ctx.sfx('alert'); break;
        case 'pluie': S.hud.big('Bouquet final !', 1700, 'go'); ctx.sfx('alert'); break;
        case 'lance': ctx.sfx('whoosh'); break;
      }
    });
  }
  function hud(snap, prev, ctx) {
    var me = meEnt(), run = snap.ph === 'run', phNew = !prev || prev.ph !== snap.ph || prev.rd !== snap.rd;
    S.hud.countdown(snap.ph === 'cd' ? Math.min(3, snap.cd) : 0);
    S.hud.timer(snap.left);
    S.hud.scores(snap.P.map(function (e) { return { pid: e[0], v: e[11], out: run && !(e[5] & 1) }; }).sort(function (a, b) { return b.v - a.v; }));
    S.ctl.enable((run || snap.ph === 'cd') && !ctx.spectating);
    if (me) {
      var al = me[5] & 1, tl = me[5] & 128, h = '';
      S.ctl.setLabel('b', al ? 'Bombe' : 'Lancer'); S.ctl.cooldown('b', al ? 0 : me[12] / 3.6);
      for (var i = 0; i < me[6] && al; i++) h += '<i></i>'; setH(S.bB.querySelector('.bm-dots'), h); S.bB.classList.toggle('vide', !!al && me[6] <= 0);
      var has = al && (me[10] > 0 || tl) && me[9] >= 4, im = S.bP.querySelector('.bm-pi');
      S.ctl.setLabel('p', tl ? 'Boum !' : has ? C.ITEMS[me[9]].c || C.ITEMS[me[9]].n : 'Pouvoir'); S.bP.classList.toggle('vide', !has); S.bP.classList.toggle('pret', !!tl); S.bP.classList.toggle('bm-off', !al);
      if (has) { var u = icoURL(me[9]); if (im._u !== u) { im._u = u; im.src = u; } } im.style.display = has ? '' : 'none';
      setH(S.bP.querySelector('.bm-ch'), has && !tl ? '×' + me[10] : '');
      setH(S.stats, al ? '<span><img src="' + icoURL(1) + '" alt="Portée">' + me[7] + '</span><span><img src="' + icoURL(2) + '" alt="Vitesse">' + me[8] + '</span>' + (me[5] & 4 ? '<span><img src="' + icoURL(3) + '" alt="Bouclier"></span>' : '') : '<span class="k">Sur le mur</span>');
    }
    if (snap.ph === 'cd') {
      var a = C.arene(snap.ar), it = C.ITEMS[snap.pw0];
      setH(S.card, '<em>Manche ' + (snap.rd + 1) + ' sur ' + snap.nr + (snap.rd === snap.nr - 1 ? ' · points ×2' : '') + '</em><h4>' + a.n + '</h4><p>' + a.d + '</p><div class="pw"><img src="' + icoURL(snap.pw0) + '" alt=""><span><b>' + it.n + '</b><i>' + it.d + '</i></span></div>');
    }
    S.card.classList.toggle('hide', snap.ph !== 'cd'); S.ctl.el.classList.toggle('bm-cd', !run); S.hud.el.classList.toggle('bm-fin', snap.ph === 'res' || snap.ph === 'end'); S.stats.style.display = snap.ph === 'res' || snap.ph === 'end' ? 'none' : '';
    if (snap.ph === 'res' && phNew && snap.res) {
      var w = snap.res.filter(function (r) { return r[1] === 1; }), nw = w.length;
      var ttl = nw === 1 ? (S.idx[w[0][0]] === ctx.me ? 'Manche gagnée !' : nm(w[0][0]) + ' gagne la manche !') : 'Égalité !';
      setH(S.resEl, '<h4>' + esc(ttl) + '</h4><div class="bm-rows">' + snap.res.map(function (r, k) { var id = S.idx[r[0]]; return '<div class="' + (id === ctx.me ? 'me' : '') + '" style="animation-delay:' + k * 0.07 + 's">' + ctx.avatar(id, 30) + '<span>' + esc(nm(r[0])) + '</span>' + (r[3] ? '<small>' + r[3] + ' éliminé' + (r[3] > 1 ? 's' : '') + '</small>' : '') + '<b>+' + r[2] + '</b></div>'; }).join('') + '</div>');
      ctx.sfx(w.some(function (r) { return S.idx[r[0]] === ctx.me; }) ? 'fanfare' : 'win');
      if (S.view) w.forEach(function (r) { snap.P.forEach(function (e) { if (e[1] === r[0]) S.view.confetti(X(e[2], e[3]), 1.4, Z(e[2], e[3]), { count: 60 }); }); });
    }
    S.resEl.classList.toggle('hide', snap.ph !== 'res');
    if (snap.ph === 'end' && phNew) {
      var rows = snap.P.slice().sort(function (a, b) { return b[11] - a[11]; });
      S.hud.end('Extinction des feux', rows.map(function (e) { return { pid: e[0], v: e[11] + ' pt' + (e[11] > 1 ? 's' : '') }; })); ctx.sfx('fanfare');
      if (rows[0] && rows[0][0] === ctx.me) ctx.trophy('bombe', rows[0][11]);
    }
    if (snap.ph !== 'end') S.hud.end(null);
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function setH(e, h) { if (e._h !== h) { e._h = h; e.innerHTML = h; } }

  /* ------------------------------ image par image ------------------------------ */
  // fond les petites pièces d'un personnage en un seul maillage (8 joueurs = 8 × 6 appels au lieu de 8 × 18)
  function compact(v, av) {
    if (av.compact) return; av.compact = true;
    var T = v.THREE, keep = [av.body].concat(av.feet), pos = [], col = [], out = [], m = new T.Matrix4(), p = new T.Vector3(), c;
    av.g.updateMatrixWorld(true); var inv = new T.Matrix4().copy(av.g.matrixWorld).invert();
    av.g.traverse(function (o) { if (!o.isMesh || keep.indexOf(o) >= 0 || av.arms.indexOf(o.parent) >= 0 || o.material.transparent) return; out.push(o); });
    if (out.length < 2) return;
    out.forEach(function (o) {
      m.multiplyMatrices(inv, o.matrixWorld); var g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, a = g.attributes.position, vc = g.attributes.color; c = o.material.color;
      for (var i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m); pos.push(p.x, p.y, p.z); if (vc) col.push(vc.getX(i), vc.getY(i), vc.getZ(i)); else col.push(c.r, c.g, c.b); }
      o.parent.remove(o);
    });
    var bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); bg.computeVertexNormals();
    var mt = new T.MeshLambertMaterial({ vertexColors: true }); av.g.add(new T.Mesh(bg, mt)); av.mats.push(mt);
    av.base = av.mats.map(function (q) { return q.color.clone(); });
  }
  function soot(av, on) { if (av.soot === on || !av.base) return; av.soot = on; av.mats.forEach(function (m, i) { if (!av.base[i]) av.base[i] = m.color.clone(); m.color.copy(av.base[i]).multiplyScalar(on ? 0.42 : 1); }); }
  function aura(v, id, kind) {
    var a = S.aura[id];
    if (!a) { a = S.aura[id] = { ice: new v.THREE.Mesh(v.geo.box, S.iceMat), bub: new v.THREE.Mesh(v.geo.ico1, S.bubMat) }; a.ice.scale.set(0.95, 1.2, 0.95); a.bub.scale.setScalar(1.45); v.scene.add(a.ice); v.scene.add(a.bub); }
    a.ice.visible = kind === 'ice'; a.bub.visible = kind === 'bub'; return a;
  }
  function frame(dt, v, t) {
    if (!S || !S.snap || !S.qg) return;
    var s = S.snap, rot = v.portrait ? 0 : 1;
    if (rot !== S.rot) { S.rot = rot; S.mv = { x: 0, z: 0 }; flush(); }
    build(v, s); fit(v);
    var P = S.P, W = S.W, H = S.H, run = s.ph === 'run', el = run ? now() - S.at : 0, g = S.qg, b = S.qb, i, k, x, z, a, tt = s.t + el, gt = C.gates(tt);
    g.begin(); b.begin();
    // sol animé : tapis, miroirs, portes
    for (i = 0; i < P.N; i++) {
      k = P.s[i]; if (k < 2 || k === C.GLACE || k === C.TUYAU || S.dyn[i] === 3) continue;
      var cx = i % W, cz = (i - cx) / W; x = X(cx, cz); z = Z(cx, cz);
      if (k === C.TAPIS) { var d = P.dir[i], ang = -d * Math.PI / 2 + (S.rot ? Math.PI / 2 : 0); for (var q = 0; q < 2; q++) { var f = ((tt * C_BELT + q * 0.5) % 1) - 0.5, ox = C.DX[d] * f, oz = C.DZ[d] * f; g.flat(X(cx + ox, cz + oz), 0.012, Z(cx + ox, cz + oz), 0.62, ang, AT.chev, rgb('#FFD23F'), 0.85 - Math.abs(f) * 1.1); } }
      else if (k === C.MIROIR) { a = rgb(mirrorCol(P, i)); g.flat(x, 0.11, z, 0.82, t * 2.6, AT.swirl, a, 0.95); g.flat(x, 0.02, z, 1.25 + Math.sin(t * 3) * 0.1, 0, AT.ring, a, 0.4); }
      else if (k === C.PORTE && P.grp[i] === gt.open && !(gt.warn && run)) g.flat(x, 0.02, z, 0.9, 0, AT.gate, rgb(INK), 0.22);
      else if (k === C.PORTE && gt.warn && run) g.flat(x, 0.02, z, 0.98, 0, AT.gate, rgb('#FF4F5E'), Math.sin(t * 22) > 0 ? 0.95 : 0.25);
    }
    if (s.ar === 'ecluses') {
      var nd = 0; for (i = 0; i < P.N; i++) if (P.s[i] === C.PORTE && S.dyn[i] !== 3) { cx = i % W; cz = (i - cx) / W; var shut = P.grp[i] !== gt.open; var y = S.doorY[i] == null ? (shut ? 0 : -0.74) : S.doorY[i]; y += ((shut ? 0 : -0.74) - y) * Math.min(1, dt * 14); S.doorY[i] = y; setInst(S.door, nd++, X(cx, cz), y, Z(cx, cz), 1, S.rot ? Math.PI / 2 : 0); }
      doneInst(S.door, nd);
    } else doneInst(S.door, 0);
    // caisses, barils, blocs
    if (S.dynStr !== s.dyn || S.warnN !== s.W.length || s.W.length) {
      S.dynStr = s.dyn; S.warnN = s.W.length; var n1 = 0, n2 = 0, n3 = 0;
      for (i = 0; i < P.N; i++) { k = S.dyn[i]; if (!k) continue; cx = i % W; cz = (i - cx) / W; x = X(cx, cz); z = Z(cx, cz); if (k === 2) setInst(S.barrel, n2++, x, 0, z, 1); else if (k === 3) setInst(S.block, n3++, x, 0, z, 1); else setInst(S.crate, n1++, x, 0, z, 1, 0, 1, k === 4 ? '#8FF0C8' : '#FFFFFF'); }
      s.W.forEach(function (w) { var f = clamp((w[1] - el) / C.WARN_S, 0, 1); cx = w[0] % W; cz = (w[0] - cx) / W; setInst(S.block, n3++, X(cx, cz), f * 3.6, Z(cx, cz), 1); });
      doneInst(S.crate, n1); doneInst(S.barrel, n2); doneInst(S.block, n3);
    }
    // zones de danger : ambre puis rouge clignotant
    if (S.danger && run) for (i = 0; i < P.N; i++) {
      var tl = S.danger[i] - el; if (!(tl < 30)) continue;
      cx = i % W; cz = (i - cx) / W; var hot = tl < 0.8, pu = hot ? 0.75 + 0.25 * Math.sin(t * 26) : 0.68 + 0.14 * Math.sin(t * 6);
      g.flat(X(cx, cz), 0.022, Z(cx, cz), 0.97, 0, AT.danger, rgb(hot ? '#FF1F35' : '#FF6A1F'), clamp(pu, 0.2, 1));
    }
    s.W.forEach(function (w) { cx = w[0] % W; cz = (w[0] - cx) / W; g.flat(X(cx, cz), 0.03, Z(cx, cz), 1, 0, AT.warn, rgb('#5B2FC9'), 0.65 + 0.35 * Math.sin(t * 18)); });
    // bonus
    s.I.forEach(function (o) { cx = o[0] % W; cz = (o[0] - cx) / W; x = X(cx, cz); z = Z(cx, cz); g.flat(x, 0.015, z, 0.8, 0, AT.shadow, rgb(INK), 0.45); b.bill(x, 0.42 + Math.sin(t * 3.4 + o[0]) * 0.06, z, 0.86, Math.sin(t * 2 + o[0]) * 0.07, o[1], WHITE, 1); });
    if (s.tg >= 0 && !S.ctx.spectating) { cx = s.tg % W; cz = (s.tg - cx) / W; g.flat(X(cx, cz), 0.035, Z(cx, cz), 1.25 + Math.sin(t * 8) * 0.12, t, AT.target, rgb('#E8206A'), 1); }
    // bombes
    var cnt = [0, 0, 0, 0, 0, 0, 0, 0];
    S.bombs.forEach(function (o, n) {
      var raw = s.B[n], e = S.ip.get('#' + o.id) || o, age = o.age + el, fu = o.fuse - el, y = 0, bx = X(e.x, e.z), bz = Z(e.x, e.z), sc = 1, ry = 0, rx = 0, kk = Math.min(7, o.k);
      if (o.sky === 1 && age < 0.55) { y = (1 - age / 0.55) * 9; rx = age * 9; }
      if (o.sky === 2 && age < 0.5) { var fq = age / 0.5; bx = X(raw[11], raw[12]) * (1 - fq) + bx * fq; bz = Z(raw[11], raw[12]) * (1 - fq) + bz * fq; y = 0.5 * (1 - fq) + Math.sin(fq * Math.PI) * 2.2; rx = fq * 9; }
      if (o.k !== C.K.mine) sc = 1 + Math.sin(age * (fu < 0.8 ? 34 : 11)) * (fu < 0.8 ? 0.1 : 0.05); if (age < 0.15) sc *= 0.5 + age / 0.3;
      if (o.rolling >= 0) ry = t * 20; else if (o.k === C.K.toupie) ry = t * 6;
      g.flat(bx, 0.03, bz, 0.95, 0, AT.shadow, rgb(INK), 0.55);
      if (o.oi >= 0 && !o.hid) g.flat(bx, 0.034, bz, 1.02, 0, AT.ring, rgb(color(o.oi)), 0.95);
      if (o.hid) sc *= 0.75;
      setInst(S.bim[kk], cnt[kk]++, bx, y, bz, sc, ry, sc, o.k === C.K.givre ? '#FFFFFF' : o.oi >= 0 ? color(o.oi) : '#FFB25A', rx);
      if (o.k !== C.K.mine && o.k !== C.K.givre) b.bill(bx + 0.06, y + (kk === 7 ? 0.68 : kk === 3 ? 1.12 : 0.9), bz, (0.42 + Math.random() * 0.25) * (kk === 7 ? 0.8 : 1), t * 9, AT.spark, rgb(o.k === C.K.tele ? '#FF3D3D' : Math.random() < 0.5 ? '#FFE680' : '#FFFFFF'), 1);
    });
    for (k = 0; k < 8; k++) doneInst(S.bim[k], cnt[k]);
    // flammes : gerbes de feu d'artifice
    var np = 0;
    for (k = S.flames.length - 1; k >= 0; k--) {
      var fl = S.flames[k]; fl.t += dt; var fr = fl.t / 0.5; if (fr >= 1) { S.flames.splice(k, 1); continue; }
      var cold = fl.k === C.K.givre, c1 = cold ? '#8FDCFF' : fl.c, up = fr < 0.18 ? fr / 0.18 : 1, al = fr > 0.6 ? (1 - fr) / 0.4 : 1;
      for (var m = 0; m < fl.cells.length; m++) {
        i = fl.cells[m]; cx = i % W; cz = (i - cx) / W; x = X(cx, cz); z = Z(cx, cz);
        g.flat(x, 0.04, z, 1.02, 0, AT.solid, rgb(cold ? '#4FB9F0' : '#FF5A1F'), al * 0.92); g.flat(x, 0.045, z, 0.72, 0, AT.solid, rgb(cold ? '#E9FAFF' : '#FFE14D'), al);
        b.bill(x, 0.55, z, 1.35 * up + fr * 0.3, i + fr, AT.blast, rgb(c1), al); b.bill(x, 0.6, z, 0.85 * up, -i - fr * 2, AT.blast, rgb(cold ? '#FFFFFF' : '#FFF3B0'), al);
        for (q = 0; q < 3 && np < 720; q++) { var an = i * 1.7 + q * 2.09 + fr * 2, rd = 0.18 + fr * 0.36; setInst(S.petal, np++, x + Math.cos(an) * rd, 0.3 + fr * 1.5 - fr * fr * 0.7 + q * 0.08, z + Math.sin(an) * rd, 0.24 * (1 - fr) + 0.03, an, null, q ? c1 : cold ? '#FFFFFF' : '#FFD23F'); }
      }
    }
    doneInst(S.petal, np);
    players(dt, v, t, g, b, s, run, el);
    g.end(); b.end();
  }
  var C_BELT = 1.35;
  function predict(dt, e) {
    var m = S.me, tn = now(); if (!m) return null;
    var use = !S.ctx.spectating && (S.mv.x || S.mv.z || tn - S.active < 0.35) && tn - S.active < 1e9 && S.active > 0;
    if (S.mv.x || S.mv.z) S.active = tn;
    if (S.snap.ph === 'run' && use && !m.fz) {
      m.ix = S.mv.x; m.iz = S.mv.z; var left = Math.min(dt, 0.1);
      while (left > 1e-5) { var st = Math.min(left, C.STEP); C.stepMove(S.M, m, st); left -= st; }
    } else { var o = S.ip.get(e[0]) || { x: e[2], z: e[3] }, kk = Math.min(1, dt * 14); if (Math.abs(o.x - m.x) + Math.abs(o.z - m.z) > 1.5) kk = 1; m.x += (o.x - m.x) * kk; m.z += (o.z - m.z) * kk; m.d = C.dirOf(e[4]); }
    S.hist.push([m.x, m.z, tn]); while (S.hist.length && tn - S.hist[0][2] > 0.6) S.hist.shift();
    return m;
  }
  function players(dt, v, t, g, b, s, run, el) {
    var keep = {}, win = s.ph === 'end' ? Math.max.apply(null, s.P.map(function (e) { return e[11]; })) : -1;
    s.P.forEach(function (e) {
      var pid = e[0], me = pid === S.ctx.me, o = S.ip.get(pid); if (!o) return; keep[pid] = 1;
      var fl = e[5], al = fl & 1, px = o.x, pz = o.z, a = o.a, y = 0, av = v.avatar(pid), dead = false, sc = 1.08; compact(v, av);
      if (me && al) { var m = predict(dt, e); if (m) { px = m.x; pz = m.z; if (S.mv.x || S.mv.z) a = Math.atan2(C.DX[m.d], C.DZ[m.d]); } }
      var dy = S.dying[e[1]];
      if (!al) {
        if (dy && (fl & 64)) { dy.t += dt; px = dy.x; pz = dy.z; y = Math.max(0, 9 * dy.t - 8.5 * dy.t * dy.t) + 0.1; dead = true; sc = 1.25; }
        else { y = 0.5; sc = 0.86; if (dy) delete S.dying[e[1]]; if (Math.random() < dt * 2) v.dust(X(px, pz), 1.2, Z(px, pz), { count: 1, color: '#5A5470', size: 0.3, speed: 0.4 }); }
      } else if (fl & 8) y = 0.12 + Math.sin(t * 9) * 0.05;
      soot(av, !al);
      var x = X(px, pz), z = Z(px, pz), won = (s.ph === 'res' && s.res && s.res.some(function (r) { return r[0] === e[1] && r[1] === 1; })) || (s.ph === 'end' && e[11] === win);
      v.animAvatar(av, { x: x, y: y, z: z, a: won ? 0 : yawS(a), dead: dead, stun: dead, air: dead, scale: sc, win: won, groundY: al || dead ? 0 : 0.47, hide: al && (fl & 16) && run && Math.sin(t * 30) > 0.35 }, dt);
      if (av.tag) av.tag.visible = s.ph === 'cd';
      if (av.marker) av.marker.visible = false;
      if (me && !dead) { var my = y + 1.5 + Math.sin(t * 5) * 0.1; b.bill(x, my, z, 1.02, Math.PI, AT.chev, rgb(INK), 1); b.bill(x, my, z, 0.72, Math.PI, AT.chev, rgb('#FFD23F'), 1); }
      if (al) { g.flat(x, 0.028, z, me ? 1.16 + Math.sin(t * 5) * 0.06 : 0.98, 0, AT.ring, rgb(me ? '#FFFFFF' : S.col[e[1]]), me ? 0.95 : 0.9); if (me) g.flat(x, 0.03, z, 0.98, 0, AT.ring, rgb(S.col[e[1]]), 1); }
      if (fl & 8) b.bill(x, 1.5, z, 0.5, 0, 11, WHITE, 1);
      var au = aura(v, pid, al && fl & 2 ? 'ice' : al && fl & 4 ? 'bub' : ''); au.ice.position.set(x, 0.58, z); au.bub.position.set(x, 0.55, z); au.bub.rotation.y = t;
      if (!al && !dead && !me && e[12] < 0.4) b.bill(x, y + 1.15, z, 0.4, t * 5, AT.spark, rgb('#FFD23F'), 1);
    });
    for (var id in S.aura) if (!keep[id]) { v.scene.remove(S.aura[id].ice); v.scene.remove(S.aura[id].bub); delete S.aura[id]; }
    v.prune(keep);
  }
  function unmount() {
    if (!S) return;
    clearTimeout(S.mvT); if (S.tex) S.tex.dispose();
    S.h.dispose(); S.ctl.dispose(); S.hud.dispose(); if (S.ui.parentNode) S.ui.parentNode.removeChild(S.ui);
    S = null;
  }
  global.BombeView = { _s: function () { return S; }, mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
