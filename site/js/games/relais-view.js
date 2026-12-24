/* Nuit des Relais (id: relais) — affichage. La nuit vue d'un peu haut, la caméra suit mon personnage.
 * Lisibilité : créatures sombres cernées d'un trait clair, halos additifs autour des relais, dangers toujours orange → rouge.
 * Mon personnage est prédit localement (même code de déplacement que l'hôte), les autres sont interpolés.
 */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', S = null, C = null;
  function P3() { return global.Party3D; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function now() { return performance.now() / 1000; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function setH(e, h) { if (e._h !== h) { e._h = h; e.innerHTML = h; } }
  function tog(e, c, on) { on = !!on; if (e['_' + c] !== on) { e['_' + c] = on; e.classList.toggle(c, on); } }

  var LOOK = {
    lande: { f: ['#3F5E92', '#385486'], rock: ['#6A6FA8', '#454A80'], tuft: '#4E8A9A', deep: '#1B2350' },
    marais: { f: ['#3E6B78', '#37606E'], rock: ['#5E7F6A', '#3B5A50'], tuft: '#6FA05A', deep: '#142F42' },
    gare: { f: ['#5B5385', '#524A7A'], rock: ['#8A5F6E', '#5E4058'], tuft: '#7A6CA8', deep: '#221B47' }
  };
  // ciel : du bleu nuit à l'aube
  var SKY = [['#0D1033', '#1C1E55', '#2C2A6B'], ['#141447', '#2B2468', '#453277'], ['#2A2A73', '#7A4A96', '#E0797F'], ['#5B8BD9', '#F7A38B', '#FFD79A']];

  /* ================================ pictogrammes (repère 48 × 48) : tracés [d, couleur] ================================ */
  function ci(x, y, r) { return 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0z'; }
  function st(x, y, r, n, k) { var d = ''; for (var i = 0; i < n * 2; i++) { var a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); } return d + 'z'; }
  var W = '#FFFDF7', Y = '#FFD23F', R = '#FF5D4F', FL = 'M24 5c8 9 13 14 13 23a13 13 0 0 1-26 0c0-5 3-8 5-12 2 3 3 4 4 4 1-5 1-9 4-15z', FLI = 'M24 25c4 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z', HE = 'M24 40C10 30 7 23 9 16c2-6 11-7 15 0 4-7 13-6 15 0 2 7-1 14-15 24z', GO = 'M24 6c8 12 12 17 12 23a12 12 0 0 1-24 0c0-6 4-11 12-23z', BO = 'M28 4L11 27h11l-4 17 19-25H26z';
  var ICO = {
    braise: [[FL, '#FF7A3D'], [FLI, Y]], huile: [[GO, '#E0B92E'], ['M18 30c0 4 2 6 5 7', null]], orage: [[BO, '#FFE14D']],
    pluie: [['M12 26a8 8 0 0 1 2-15 11 11 0 0 1 21 3 6 6 0 0 1 0 12z', W], ['M15 31l-3 7M24 31l-3 9M33 31l-3 7', null]],
    tambour: [['M9 20l3 18c3 4 21 4 24 0l3-18z', '#FF5FA8'], ['M9 20c0-7 30-7 30 0s-30 7-30 0z', W], ['M8 6l14 12M40 6L28 18', null]],
    rempart: [['M24 5l16 5c0 17-4 26-16 33C12 36 8 27 8 10z', '#7BE0A8'], ['M24 13v20M15 21h18', null]],
    guet: [['M4 24q20-24 40 0-20 24-40 0z', W], [ci(24, 24, 8), '#B79CFF'], [ci(24, 24, 3), INK]], aimant: [['M31 5a19 19 0 1 0 11 28A17 17 0 0 1 31 5z', '#5FE3E3'], [st(35, 15, 6, 4, 0.4), Y]],
    force: [['M7 15h7v18H7zM34 15h7v18h-7z', R], ['M14 21h20v6H14z', W]], cadence: [[ci(24, 26, 15), W], ['M24 17v10l7 4M20 6h8', null]], portee: [['M6 28l24-14 5 9L11 37z', Y], ['M30 14l7-4 6 11-8 2z', W]],
    multi: [[ci(17, 18, 9), Y], [ci(31, 30, 9), R]], perce: [['M18 8h10v32H18z', '#B79CFF'], ['M4 24h36M31 15l10 9-10 9', null]], crit: [[st(24, 24, 20, 8, 0.55), Y], ['M24 15v11M24 32v1', null]],
    vite: [['M10 8h13v17l14 5c4 2 3 9 3 9H10z', '#4DB8FF'], ['M10 32h29M2 18h5M2 25h5', null]], vie: [[HE, R], ['M24 17v12M18 23h12', null, W]], regen: [['M9 19h25v13c0 6-4 9-9 9h-7c-5 0-9-3-9-9z', W], ['M34 22c8-1 8 11 0 11M16 6c-3 4 3 5 0 9M26 6c-3 4 3 5 0 9', null]],
    esquive: [['M37 13A17 17 0 1 0 41 27', null], ['M39 4v12H27z', Y]], esqboum: [[st(24, 24, 21, 9, 0.62), R], [st(24, 24, 11, 6, 0.55), Y]], recup: [['M12 6h24M12 42h24', null], ['M14 6h20c0 11-8 12-8 18s8 7 8 18H14c0-11 8-12 8-18S14 17 14 6z', '#9BE1FF']],
    zone: [[ci(24, 24, 19), '#B79CFF'], [ci(24, 24, 11), W], [ci(24, 24, 4), R]], armure: [['M15 6l9 5 9-5 9 9-6 6v20H12V21l-6-6z', '#4DB8FF'], ['M24 11v30M12 27h24M12 34h24', null]], epines: [[st(24, 24, 21, 10, 0.6), '#A36A3A'], [ci(24, 26, 9), '#F4D2A8'], [ci(21, 25, 1), INK], [ci(27, 25, 1), INK]],
    poches: [['M11 17h26l4 19c0 5-34 5-34 0z', '#FF8A3D'], ['M16 17c0-14 16-14 16 0', null], ['M17 25h14v9H17z', Y]], secours: [['M7 14h34v26H7z', W], ['M18 14V8h12v6', null], ['M21 19h6v5h5v6h-5v5h-6v-5h-5v-6h5z', R]], allume: [['M21 20h6v24h-6z', '#F4D2A8'], ['M24 3c6 7 7 9 7 13a7 7 0 0 1-14 0c0-4 1-6 7-13z', '#FF7A3D']],
    souffle: [[HE, '#FF8FC2'], ['M12 24h7l3-6 4 12 3-6h7', null]], vampire: [['M6 23h36c0 11-7 17-18 17S6 34 6 23z', '#9B5DE5'], [ci(17, 21, 5), W], [ci(29, 20, 6), W], [ci(17, 21, 1), INK], [ci(29, 20, 1), INK]], dos: [[ci(15, 14, 7), Y], [ci(33, 14, 7), '#2EE6A8'], ['M6 41c0-22 17-22 17 0zM25 41c0-22 17-22 17 0z', W]],
    brule: [['M4 27h26v7H4z', '#A36A3A'], ['M36 12c8 10 9 13 9 18a9 9 0 0 1-18 0c0-5 1-8 9-18z', '#FF7A3D']], givre: [['M24 4v40M7 14l34 20M41 14L7 34M18 7l6 6 6-6M18 41l6-6 6 6', null]], eclat: [['M13 22h22l-4 21H17z', R], [ci(15, 17, 7), W], [ci(25, 12, 8), W], [ci(34, 18, 6), W]],
    luciole: [['M17 20C4 12 6 4 20 14zM31 20C44 12 42 4 28 14z', '#BDEBFF'], ['M24 12c8 0 8 9 7 15H17c-1-6-1-15 7-15z', '#5B3FD1'], ['M17 27h14c0 10-3 15-7 15s-7-5-7-15z', Y]], maitre: [['M7 14l9 9 8-15 8 15 9-9-3 26H10z', Y], [ci(24, 32, 3), R]],
    soupe: [['M6 23h36c0 11-7 17-18 17S6 34 6 23z', '#FF8A3D'], ['M16 7c-4 5 4 6 0 11M25 5c-4 6 4 7 0 13M34 7c-4 5 4 6 0 11', null]], lanterne: [['M14 17h20v22H14z', Y], ['M11 17l13-11 13 11zM12 39h24v4H12z', '#5B3FD1']], pause: [[ci(24, 25, 17), W], ['M19 17v16M29 17v16', null]], etoile: [[st(24, 25, 20, 5, 0.48), Y]],
    sifflet: [['M5 15h27a13 13 0 1 1-13 14l-14-4z', '#2EE6A8'], [ci(32, 28, 5), W]], bulle: [[ci(24, 24, 18), '#8FD8FF'], ['M14 21a11 11 0 0 1 8-8', null, W]]
  };
  function svg(id, cls) { return '<svg viewBox="0 0 48 48"' + (cls ? ' class="' + cls + '"' : '') + '>' + ICO[id].map(function (p) { return '<path d="' + p[0] + '" fill="' + (p[1] || 'none') + '" stroke="' + (p[2] || INK) + '" stroke-width="' + (p[1] ? 3 : 4) + '" stroke-linejoin="round" stroke-linecap="round"/>'; }).join('') + '</svg>'; }
  function pic(g, id) { g.lineJoin = g.lineCap = 'round'; ICO[id].forEach(function (p) { var d = new Path2D(p[0]); if (p[1]) { g.fillStyle = p[1]; g.fill(d); } g.lineWidth = p[1] ? 3 : 4; g.strokeStyle = p[2] || INK; g.stroke(d); }); }
  var TIP = { braise: 'Avec Verse-huile : « Brasier ! »', huile: 'Avec Souffle-braise : « Brasier ! »', orage: 'Avec Arrose-lune : « Court-circuit ! »', pluie: 'Avec Porte-orage : « Court-circuit ! »', tambour: 'Avec Garde-rempart : « Rempart en fanfare ! »', rempart: 'Avec Tambour de nuit : « Rempart en fanfare ! »', guet: 'Un ami tape ta cible : « Tir croisé ! »', aimant: 'Près du feu d’un ami : « Siphon ! »' };
  var CCOL = { brasier: '#FF8A3D', circuit: '#FFE14D', vapeur: '#BDEBFF', croise: '#B79CFF', siphon: '#5FE3E3', fanfare: '#7BE0A8', traine: '#FF6B81' };
  var EVT = { ruee: ['La ruée !', 'Ils arrivent tous du même côté'], nuee: ['Nuée de gobe-lueurs !', 'Protégez les relais'], cercle: ['Encerclés !', 'Dos à dos !'], brouillard: ['Le brouillard se lève', 'Restez groupés'], panne: ['Un relais lâche !', 'Suis la flèche pour le rallumer'], etoiles: ['Pluie d’étoiles !', 'Évite les ronds, ramasse les bonus'], dore: ['Un Noirot doré !', 'Attrapez-le, il est plein de bonus'] };

  /* ================================ atlas et lots d'images ================================ */
  var AT = { glow: 8, ring: 9, disc: 10, lane: 11, cone: 12, crown: 13, puddle: 14, flame: 15, solid: 16, swirl: 17, drop: 18, note: 19, target: 20, spark: 21, shadow: 22, soft: 23, bar: 24, chev: 25, dash: 26, bubble: 27, fin: 28 };
  function atlas(v) {
    var tx = v.canvasTex(1536, 1536, function (g) {
      function cell(i, fn) { g.save(); g.translate((i % 8) * 192, Math.floor(i / 8) * 192); g.beginPath(); g.rect(1, 1, 190, 190); g.clip(); g.scale(1.92, 1.92); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; fn(); g.restore(); }
      function arc(r) { g.beginPath(); g.arc(50, 50, r, 0, 7); }
      function rad(a, b, c) { var q = g.createRadialGradient(50, 50, 1, 50, 50, 49); q.addColorStop(0, 'rgba(255,255,255,' + a + ')'); q.addColorStop(0.5, 'rgba(255,255,255,' + b + ')'); q.addColorStop(1, 'rgba(255,255,255,' + (c || 0) + ')'); g.fillStyle = q; }
      C.ITEMS.forEach(function (o, i) { cell(i, function () { arc(44); g.fillStyle = ['#7A3FC0', '#2B6FC7', '#3A3560', '#C0392B', '#A8286F', '#2456A8'][i]; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.translate(17, 16); g.scale(1.38, 1.38); pic(g, o.id); }); });
      cell(AT.glow, function () { rad(1, 0.35); g.fillRect(0, 0, 100, 100); });
      cell(AT.soft, function () { var q = g.createRadialGradient(50, 50, 1, 50, 50, 49); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.72, 'rgba(255,255,255,.55)'); q.addColorStop(0.9, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 100, 100); });
      cell(AT.ring, function () { g.lineWidth = 5; arc(46); g.stroke(); });
      cell(AT.disc, function () { arc(48); g.fill(); });
      cell(AT.lane, function () { g.fillRect(3, 3, 94, 94); });
      cell(AT.cone, function () { g.beginPath(); g.moveTo(50, 50); g.arc(50, 50, 48, Math.PI / 2 - 0.68, Math.PI / 2 + 0.68); g.closePath(); g.fill(); });
      cell(AT.crown, function () { g.beginPath(); g.arc(50, 50, 48, 0, 7); g.arc(50, 50, 48 * 3.1 / 9, 0, 7, true); g.fill('evenodd'); });
      cell(AT.puddle, function () { g.beginPath(); for (var i = 0; i <= 40; i++) { var a = i / 40 * 6.283, r = 42 + 4 * Math.sin(a * 5) + 2.5 * Math.sin(a * 3 + 1); g[i ? 'lineTo' : 'moveTo'](50 + Math.cos(a) * r, 50 + Math.sin(a) * r); } g.closePath(); g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; g.lineWidth = 3; g.stroke(); g.beginPath(); g.ellipse(36, 34, 11, 5, -0.6, 0, 7); g.fill(); });
      cell(AT.flame, function () { g.translate(2, 0); g.scale(2, 2); g.fill(new Path2D(FL)); g.globalCompositeOperation = 'destination-out'; g.fill(new Path2D(FLI)); });
      cell(AT.solid, function () { g.fillRect(0, 0, 100, 100); });
      cell(AT.bar, function () { g.beginPath(); g.moveTo(14, 6); g.arcTo(98, 6, 98, 94, 12); g.arcTo(98, 94, 2, 94, 12); g.arcTo(2, 94, 2, 6, 12); g.arcTo(2, 6, 98, 6, 12); g.fill(); });
      cell(AT.swirl, function () { g.lineWidth = 3.6; for (var k = 0; k < 3; k++) { g.beginPath(); for (var q = 0; q < 26; q++) { var a = k * 2.09 + q * 0.16, r = 3 + q * 1.75; g[q ? 'lineTo' : 'moveTo'](50 + Math.cos(a) * r, 50 + Math.sin(a) * r); } g.stroke(); } });
      cell(AT.drop, function () { g.lineWidth = 9; g.beginPath(); g.moveTo(50, 12); g.lineTo(50, 88); g.stroke(); });
      cell(AT.note, function () { g.lineWidth = 8; g.beginPath(); g.moveTo(40, 74); g.lineTo(40, 20); g.lineTo(74, 14); g.lineTo(74, 64); g.stroke(); g.beginPath(); g.ellipse(30, 76, 13, 10, 0, 0, 7); g.ellipse(64, 66, 13, 10, 0, 0, 7); g.fill(); });
      cell(AT.target, function () { g.lineWidth = 8; arc(30); g.stroke(); [[50, 4, 50, 30], [50, 70, 50, 96], [4, 50, 30, 50], [70, 50, 96, 50]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }); });
      cell(AT.spark, function () { g.scale(100 / 48, 100 / 48); g.fill(new Path2D(st(24, 24, 23, 4, 0.2))); });
      cell(AT.shadow, function () { rad(0.9, 0.5); g.fillRect(0, 0, 100, 100); });
      cell(AT.chev, function () { g.lineWidth = 16; g.beginPath(); g.moveTo(22, 64); g.lineTo(50, 36); g.lineTo(78, 64); g.stroke(); });
      cell(AT.dash, function () { g.lineWidth = 5; g.setLineDash([13, 10]); arc(46); g.stroke(); });
      cell(AT.fin, function () { g.lineWidth = 1.6; g.setLineDash([6, 5]); arc(48); g.stroke(); });
      cell(AT.bubble, function () { rad(0, 0.08, 0.5); arc(48); g.fill(); g.lineWidth = 4; g.stroke(); g.lineWidth = 7; g.beginPath(); g.arc(50, 50, 36, 3.6, 4.5); g.stroke(); });
    });
    tx.anisotropy = 4; return tx;
  }
  // un maillage dynamique par lot : tout ce qui est plat ou face caméra
  function Quads(v, tex, max, order, add, over) {
    var T = v.THREE, g = new T.BufferGeometry(), pos = new Float32Array(max * 12), uv = new Float32Array(max * 8), col = new Float32Array(max * 16), idx = [], n = 0;
    for (var i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    var ap = new T.BufferAttribute(pos, 3), au = new T.BufferAttribute(uv, 2), ac = new T.BufferAttribute(col, 4);
    [ap, au, ac].forEach(function (a) { a.setUsage(T.DynamicDrawUsage); });
    g.setAttribute('position', ap); g.setAttribute('uv', au); g.setAttribute('color', ac); g.setIndex(idx);
    var me = new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, transparent: true, vertexColors: true, depthWrite: false, depthTest: !over, fog: false, side: T.DoubleSide, blending: add ? T.AdditiveBlending : T.NormalBlending }));
    me.frustumCulled = false; me.renderOrder = order; v.scene.add(me);
    function put(cell, c, a) {
      var u0 = (cell % 8) / 8 + 0.002, v1 = 1 - Math.floor(cell / 8) / 8 - 0.002, u1 = u0 + 0.121, v0 = v1 - 0.121, k = n * 8, q = n * 16;
      uv[k] = u0; uv[k + 1] = v0; uv[k + 2] = u1; uv[k + 3] = v0; uv[k + 4] = u1; uv[k + 5] = v1; uv[k + 6] = u0; uv[k + 7] = v1;
      for (var j = 0; j < 4; j++) { col[q + j * 4] = c[0]; col[q + j * 4 + 1] = c[1]; col[q + j * 4 + 2] = c[2]; col[q + j * 4 + 3] = a; }
      n++;
    }
    return {
      begin: function () { n = 0; },
      // à plat : sx = largeur, sz = longueur ; ang = 0 : le bas du dessin vers +z
      flat: function (x, y, z, sx, sz, ang, cell, c, a) {
        if (n >= max || a <= 0) return; var co = Math.cos(ang), si = Math.sin(ang), w = sx / 2, h = sz / 2, k = n * 12;
        for (var j = 0; j < 4; j++) { var lx = j === 0 || j === 3 ? -w : w, lz = j < 2 ? h : -h; pos[k + j * 3] = x + lx * co + lz * si; pos[k + j * 3 + 1] = y; pos[k + j * 3 + 2] = z - lx * si + lz * co; }
        put(cell, c, a);
      },
      bill: function (x, y, z, sx, sy, rot, cell, c, a) {
        if (n >= max || a <= 0) return; var e = v.camera.matrixWorld.elements, co = Math.cos(rot), si = Math.sin(rot), w = sx / 2, h = sy / 2, k = n * 12;
        for (var j = 0; j < 4; j++) { var lx = j === 0 || j === 3 ? -w : w, ly = j < 2 ? -h : h, r = lx * co - ly * si, u = lx * si + ly * co; pos[k + j * 3] = x + e[0] * r + e[4] * u; pos[k + j * 3 + 1] = y + e[1] * r + e[5] * u; pos[k + j * 3 + 2] = z + e[2] * r + e[6] * u; }
        put(cell, c, a);
      },
      end: function () { g.setDrawRange(0, n * 6); ap.needsUpdate = au.needsUpdate = ac.needsUpdate = true; me.visible = n > 0; }
    };
  }
  var rgbC = {};
  function rgb(h) { if (!rgbC[h]) { var n = parseInt(h.slice(1), 16); rgbC[h] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; } return rgbC[h]; }

  /* ================================ montage ================================ */
  function mount(el, ctx) {
    C = global.RelaisCore;
    S = { el: el, ctx: ctx, snap: null, view: null, ip: P3().interp({ delay: 0.1, jump: 5 }), lastEv: null, idx: {}, role: {}, E: {}, sh: {}, me: null, hist: [], mv: { x: 0, z: 0 }, arcs: [], fx: [], cam: null, arKey: '', skyK: -1, tide: 0, at: 0, relK: [], arrows: [], stepT: 0, booms: 0 };
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'esq', label: 'Esquive', color: '#2EE6A8' }, { id: 'comp', label: 'Compétence', color: '#FFD23F' }], onMove: function (x, z) { if (S) S.mv = { x: x, z: z }; }, onButton: onButton });
    var ui = document.createElement('div'); ui.className = 'rl-ui';
    ui.innerHTML = '<div class="rl-fog"></div><div class="rl-slow"></div><div class="rl-hurt"></div><div class="rl-arr"></div>' +
      '<div class="rl-top"><div class="rl-l1"><b class="rl-h"></b><div class="rl-night"><i></i></div><b class="rl-lv"></b></div><div class="rl-l2"><div class="rl-hp"><i></i><b></b></div><div class="rl-team"></div></div><div class="rl-boss hide"><b></b><div><i></i></div></div></div>' +
      '<div class="rl-combo"></div><div class="rl-pick hide"></div><div class="rl-up hide"></div><div class="rl-end hide"></div>';
    el.appendChild(ui); S.ui = ui;
    ['fog', 'slow', 'hurt', 'arr', 'top', 'h', 'night', 'lv', 'hp', 'team', 'boss', 'combo', 'pick', 'up', 'end'].forEach(function (k) { S['$' + k] = ui.querySelector('.rl-' + k); });
    S.bC = S.ctl.el.querySelector('[data-id="comp"]'); S.bC.insertAdjacentHTML('afterbegin', '<em class="rl-ic"></em>');
    for (var i = 0; i < 9; i++) { var a = document.createElement('div'); a.className = 'rl-a'; a.innerHTML = '<u></u><span></span>'; a.style.display = 'none'; S.$arr.appendChild(a); S.arrows.push(a); }
    S.$pick.addEventListener('pointerdown', function (e) { var b = e.target.closest && e.target.closest('[data-k]'); if (b) pickRole(+b.getAttribute('data-k')); });
    S.$up.addEventListener('pointerdown', function (e) { var b = e.target.closest && e.target.closest('[data-k]'); if (b) pickUp(+b.getAttribute('data-k')); });
    S.key = function (e) { var k = +e.key; if (!S || !S.snap || !(k >= 1)) return; if (S.snap.ph === 'choix') pickRole(k - 1); else if (S.snap.of) pickUp(k - 1); };
    global.addEventListener('keydown', S.key);
    S.h = P3().create(el, ctx, { frame: frame, particles: false });
    var wrap = el.querySelector('.p3'); if (wrap) S.wrap = wrap;
    sky(0);
    S.h.then(function (v) { if (!v || !S) return; S.view = v; init(v); });
  }
  function meEnt() { var r = null; if (S && S.snap) for (var i = 0; i < S.snap.P.length; i++) if (S.snap.P[i][0] === S.ctx.me) r = S.snap.P[i]; return r; }
  function pickRole(k) { if (!S || S.ctx.spectating || S.snap.ph !== 'choix' || k >= C.ROLES.length) return; S.ctx.send({ t: 'role', k: k }); S.ctx.sfx('play'); S.ctx.vibrate(12); }
  function pickUp(k) { if (!S || S.ctx.spectating || !S.snap.of || !(k < S.snap.of.length) || S.sentUp === S.snap.on) return; S.sentUp = S.snap.on; S.ctx.send({ t: 'up', n: S.snap.on, k: k }); S.ctx.sfx('ding'); S.ctx.vibrate(20); var c = S.$up.querySelectorAll('[data-k]')[k]; if (c) c.classList.add('pris'); }
  function onButton(id, d) {
    if (!S || !d || !S.snap || S.snap.ph !== 'run' || S.ctx.spectating) return;
    var me = meEnt(); if (!me || me[8] & 1) return;
    if (id === 'esq') {
      if (me[10] > 0.04 || (S.daAt && now() - S.daAt < 0.5)) { S.ctx.tone(180, 0.06, 'triangle'); return; }
      S.daAt = now(); var m = S.me; if (m) { var l = Math.sqrt(S.mv.x * S.mv.x + S.mv.z * S.mv.z); m.ddx = l > 0.2 ? S.mv.x / l : Math.sin(m.a); m.ddz = l > 0.2 ? S.mv.z / l : Math.cos(m.a); m.dashT = 0.24; }
      S.ctx.sfx('whoosh'); S.ctx.vibrate(15);
    } else if (me[9] > 0.03) S.ctx.tone(180, 0.06, 'triangle'); else S.ctx.vibrate(25);
  }

  /* ------------------------------ créatures : une géométrie et un contour par espèce ------------------------------ */
  var PI = Math.PI;
  function bestiaire(G) { // p(géométrie, x, y, z, sx, sy, sz, couleur, rx, ry, rz, sansContour)
    function eyes(p, y, z, s, d, c) { [-1, 1].forEach(function (q) { p(G.sph, q * d, y, z, s, s * 1.15, s * 0.6, c || '#FFFFFF', 0, 0, 0, 1); p(G.sph, q * d * 0.86, y - s * 0.06, z + s * 0.27, s * 0.46, s * 0.56, s * 0.3, INK, 0, 0, 0, 1); }); }
    function feet(p, d, s, c) { [-1, 1].forEach(function (q) { p(G.sph, q * d, s * 0.35, 0.05, s, s * 0.7, s * 1.3, c); }); }
    return [
      function (p) { p(G.ico1, 0, 0.45, 0, 0.84, 0.78, 0.78, '#5B45A8'); eyes(p, 0.56, 0.3, 0.27, 0.17); feet(p, 0.2, 0.24, '#3B2A78'); p(G.cone8, -0.1, 0.92, 0, 0.1, 0.32, 0.1, '#8E7BE0', 0, 0, 0.35); p(G.cone8, 0.12, 0.94, 0, 0.1, 0.36, 0.1, '#8E7BE0', 0, 0, -0.3); },
      function (p) { p(G.cone8, 0, 0.62, 0, 0.7, 1.24, 0.7, '#2F8F9E'); p(G.sph, 0, 0.98, 0.02, 0.6, 0.56, 0.56, '#3BAFBD'); eyes(p, 1.02, 0.22, 0.2, 0.14, '#FFF3B0'); p(G.cone8, 0.05, 0.62, -0.42, 0.34, 0.8, 0.3, '#2F8F9E', -1.1); [-1, 1].forEach(function (q) { p(G.cone8, q * 0.4, 0.66, 0.12, 0.16, 0.5, 0.16, '#3BAFBD', 0, 0, q * 2.1); }); },
      function (p) { p(G.ico1, 0, 0.86, 0, 0.5, 0.46, 0.66, '#B0468F'); eyes(p, 0.92, 0.26, 0.24, 0.14, '#FFE14D'); [-1, 1].forEach(function (q) { p(G.sph, q * 0.46, 0.98, -0.08, 0.72, 0.1, 0.52, '#E07AC0', 0, 0, q * 0.4); p(G.cone8, q * 0.12, 1.2, 0.16, 0.05, 0.3, 0.05, '#E07AC0', 0, 0, -q * 0.4); }); p(G.sph, 0, 0.78, -0.34, 0.36, 0.34, 0.3, '#FFD23F'); },
      function (p) { p(G.ico1, 0, 0.5, 0, 0.94, 0.94, 0.88, '#3F8F4E'); p(G.cyl10, 0, 0.62, 0.5, 0.42, 0.34, 0.42, '#7FD16B', PI / 2); p(G.cyl10, 0, 0.62, 0.68, 0.3, 0.04, 0.3, INK, PI / 2, 0, 0, 1); eyes(p, 0.98, 0.2, 0.26, 0.22); feet(p, 0.26, 0.28, '#2C6A3A'); p(G.sph, 0.3, 0.72, -0.24, 0.24, 0.24, 0.24, '#7FD16B'); p(G.sph, -0.28, 0.5, -0.32, 0.2, 0.2, 0.2, '#7FD16B'); },
      function (p) { p(G.ico1, 0, 0.92, 0, 1.76, 1.7, 1.6, '#7A4FC0'); p(G.sph, 0, 0.74, 0.42, 1.12, 1.0, 0.8, '#B79CFF'); eyes(p, 1.32, 0.6, 0.34, 0.26); [-0.24, 0, 0.24].forEach(function (x) { p(G.cone8, x, 1.0, 0.76, 0.14, 0.18, 0.1, '#FFFFFF', PI, 0, 0, 1); }); feet(p, 0.46, 0.5, '#54309A'); [-1, 1].forEach(function (q) { p(G.cone8, q * 0.5, 1.75, 0, 0.3, 0.5, 0.24, '#54309A', 0, 0, -q * 0.4); }); },
      function (p) { p(G.ico, 0, 0.5, 0, 0.84, 0.84, 0.84, '#E8483F'); p(G.sph, 0, 0.5, 0.18, 0.5, 0.5, 0.5, '#FFB347', 0, 0, 0, 1); eyes(p, 0.62, 0.36, 0.2, 0.14); [0, 1, 2, 3, 4].forEach(function (k) { var a = k * 1.2566; p(G.cone8, Math.sin(a) * 0.36, 0.82, Math.cos(a) * 0.36 - 0.06, 0.14, 0.3, 0.14, '#FFD23F', Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7); }); p(G.cyl10, 0, 1.02, 0, 0.07, 0.3, 0.07, '#FFF4E0', 0.3); },
      function (p) { p(G.cone8, 0, 0.6, 0, 1.0, 1.2, 1.0, '#5B7BE0'); p(G.sph, 0, 1.12, 0, 0.62, 0.6, 0.6, '#A9BEFF'); eyes(p, 1.16, 0.24, 0.2, 0.15); p(G.sph, 0, 0.98, 0.3, 0.16, 0.2, 0.1, '#FF8FC2', 0, 0, 0, 1); p(G.tor, 0, 1.52, 0, 0.46, 0.46, 0.4, '#FFD23F', PI / 2); [-1, 1].forEach(function (q) { p(G.sph, q * 0.46, 0.76, 0.1, 0.2, 0.44, 0.2, '#A9BEFF', 0, 0, q * 0.7); }); },
      function (p) { p(G.ico1, 0, 0.5, 0, 0.96, 0.9, 0.9, '#FFC83D'); eyes(p, 0.62, 0.36, 0.3, 0.19); feet(p, 0.22, 0.27, '#D98F1A'); p(G.octa, 0, 1.16, 0, 0.36, 0.44, 0.2, '#FFF3B0'); },
      function (p) { p(G.ico1, 0, 1.4, 0, 2.7, 2.6, 2.5, '#5B45A8'); p(G.sph, 0, 1.1, 0.6, 1.8, 1.6, 1.4, '#8E7BE0'); eyes(p, 1.95, 1.0, 0.62, 0.44); [-1, 1].forEach(function (q) { p(G.box, q * 0.44, 2.22, 1.08, 0.6, 0.14, 0.2, '#3B2A78', 0, 0, q * 0.24, 1); }); feet(p, 0.7, 0.8, '#3B2A78'); p(G.cone8, 0.1, 2.95, -0.1, 1.5, 1.3, 1.5, '#FF5FA8', 0, 0, -0.25); p(G.sph, 0.32, 3.62, -0.1, 0.4, 0.4, 0.4, '#FFFFFF'); [-0.4, 0, 0.4].forEach(function (x) { p(G.cone8, x, 1.36, 1.22, 0.2, 0.3, 0.14, '#FFFFFF', PI, 0, 0, 1); }); },
      function (p) { p(G.cone8, 0, 1.3, 0, 2.3, 2.6, 2.3, '#1F7F8A'); p(G.sph, 0, 2.3, 0, 1.3, 1.2, 1.2, '#4FD0DB'); eyes(p, 2.36, 0.48, 0.42, 0.3, '#FFF3B0'); p(G.tor, 0, 1.72, 0, 1.25, 1.25, 0.9, '#FFFFFF', PI / 2); [0, 1, 2, 3, 4].forEach(function (k) { var a = k * 1.2566; p(G.cone8, Math.sin(a) * 0.36, 3.0, Math.cos(a) * 0.36, 0.22, 0.6, 0.22, '#FFD23F'); }); p(G.sph, 0, 2.02, 0.56, 0.22, 0.12, 0.1, '#FF4F6D', 0, 0, 0, 1); [-1, 1].forEach(function (q) { p(G.cone8, q * 1.0, 1.5, 0.3, 0.4, 1.3, 0.4, '#4FD0DB', 0, 0, q * 2.2); }); },
      function (p) { p(G.ico1, 0, 1.2, 0, 3.7, 2.7, 3.4, '#3E3152'); p(G.ico1, 0.7, 2.2, -0.4, 1.9, 1.7, 1.8, '#4E3F66'); p(G.ico1, -0.9, 1.9, -0.3, 1.5, 1.3, 1.5, '#4E3F66'); eyes(p, 1.85, 1.36, 0.74, 0.55, '#FFB347'); p(G.sph, 0.95, 2.72, 0.42, 0.44, 0.46, 0.26, '#FFB347', 0, 0, 0, 1); p(G.sph, 0.95, 2.7, 0.54, 0.2, 0.24, 0.1, INK, 0, 0, 0, 1); p(G.sph, 0, 0.92, 1.42, 1.5, 0.7, 0.5, '#FF6A1F', 0, 0, 0, 1); [-0.45, -0.1, 0.3].forEach(function (x) { p(G.box, x, 1.14, 1.64, 0.22, 0.24, 0.1, '#FFF4E0', 0, 0, 0.1, 1); }); [-1, 1].forEach(function (q) { p(G.ico1, q * 1.75, 0.6, 0.6, 1.1, 1.0, 1.1, '#3E3152'); }); },
      function (p) { p(G.ico1, 0, 1.75, 0, 1.6, 1.6, 2.0, '#7A2F5C'); p(G.sph, 0, 1.6, -1.0, 1.5, 1.4, 1.6, '#FFD23F'); eyes(p, 2.05, 0.76, 0.52, 0.36, '#FFFFFF'); [-1, 1].forEach(function (q) { p(G.sph, q * 1.5, 2.3, -0.3, 2.3, 0.2, 1.7, '#D05FA0', 0, q * 0.3, q * 0.5); p(G.sph, q * 1.2, 1.5, -0.9, 1.5, 0.16, 1.1, '#FF8FC2', 0, -q * 0.3, -q * 0.3); p(G.cone8, q * 0.34, 2.75, 0.5, 0.1, 0.9, 0.1, '#FFD23F', 0.5, 0, -q * 0.5); p(G.sph, q * 0.58, 3.1, 0.72, 0.24, 0.24, 0.24, '#FFF3B0'); }); p(G.tor, 0, 1.62, -0.42, 1.5, 1.5, 1.2, INK); },
      function (p) { p(G.cone8, 0, 1.2, 0, 2.5, 2.4, 2.2, '#2B3A86'); p(G.cyl10, 0, 2.6, 0.1, 2.1, 0.5, 2.1, '#FFD23F', PI / 2); p(G.cyl10, 0, 2.6, 0.38, 1.76, 0.04, 1.76, '#FFFDF7', PI / 2, 0, 0, 1); eyes(p, 2.72, 0.42, 0.4, 0.38, '#BDEBFF'); p(G.box, 0, 2.38, 0.46, 0.1, 0.62, 0.05, INK, 0, 0, 0.7, 1); p(G.box, 0.12, 2.3, 0.46, 0.08, 0.44, 0.05, '#E8483F', 0, 0, -1.2, 1); [-1, 0, 1].forEach(function (q) { p(G.cone8, q * 0.55, 3.86 - Math.abs(q) * 0.16, 0, 0.36, 0.66, 0.36, '#8FA4FF', 0, 0, -q * 0.3); }); [-1, 1].forEach(function (q) { p(G.cone8, q * 1.1, 1.5, 0.3, 0.44, 1.4, 0.44, '#3F52B0', 0, 0, q * 2.3); p(G.sph, q * 1.6, 1.06, 0.4, 0.4, 0.4, 0.4, '#FFFDF7'); }); }
    ];
  }
  function init(v) {
    var T = v.THREE, G = v.geo, m4 = v.m4, i;
    S.tex = atlas(v); S.qg = Quads(v, S.tex, 260, 2); S.qa = Quads(v, S.tex, 260, 3, true); S.qb = Quads(v, S.tex, 420, 8, false, true);
    S.D = new T.Object3D(); S.tc = new T.Color(); S.tv = new T.Vector3();
    var w = new T.Color(1, 1, 1), om = new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide, fog: false });
    function inst(geo, mt, max) { var im = new T.InstancedMesh(geo, mt, max); for (var q = 0; q < max; q++) im.setColorAt(q, w); im.count = 0; im.visible = false; im.frustumCulled = false; v.scene.add(im); return im; }
    S.mob = bestiaire(G).map(function (b, k) {
      var M = v.merger(), O = v.merger(), t = k > 9 ? 0.16 : k > 7 ? 0.14 : k === 4 ? 0.12 : 0.1;
      b(function (g, x, y, z, sx, sy, sz, c, rx, ry, rz, no) { M.add(g, m4(x, y, z, sx, sy, sz, rx, ry, rz), c, P3().shade(c, -0.18)); if (!no) O.add(g, m4(x, y, z, sx + t, sy + t, sz + t, rx, ry, rz), '#FFFFFF'); });
      var max = k === 0 ? 60 : k < 7 ? 40 : 4; return { b: inst(M.geometry(), new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x15122a }), max), o: inst(O.geometry(), om, max), n: 0, max: max };
    });
    S.orb = inst(G.ico, new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), 60);
    S.moon = (function () { var M = v.merger(); M.add(G.box, m4(-0.17, 0, 0, 0.18, 0.12, 0.6, 0, 0.5, 0), '#FFFFFF'); M.add(G.box, m4(0.17, 0, 0, 0.18, 0.12, 0.6, 0, -0.5, 0), '#FFFFFF'); return inst(M.geometry(), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), 30); })();
    S.dome = [0, 1, 2].map(function () { var m = new T.Mesh(new T.SphereGeometry(1, 18, 10, 0, PI * 2, 0, PI / 2), new T.MeshBasicMaterial({ color: 0x7BE0A8, transparent: true, opacity: 0.2, depthWrite: false, fog: false, side: T.DoubleSide })); m.visible = false; m.renderOrder = 7; v.scene.add(m); return m; });
    S.arcL = (function () { var g = new T.BufferGeometry(); S.arcP = new Float32Array(3600); g.setAttribute('position', new T.BufferAttribute(S.arcP, 3).setUsage(T.DynamicDrawUsage)); var m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xFFF6B0, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = 9; v.scene.add(m); return m; })();
    S.lights = []; v.scene.traverse(function (o) { if (o.isLight) S.lights.push(o); });
    S.pl = []; for (i = 0; i < 3; i++) { var p = new T.PointLight(0xFFC46B, 0, 9, 1.6); p.position.set(0, -50, 0); v.scene.add(p); S.pl.push(p); }
    v.cam.mode = 'free'; S.skyK = -1;
  }

  /* ------------------------------ ciel et lumière : de la nuit à l'aube ------------------------------ */
  function sky(ck) {
    var k = clamp(ck, 0, 1), q = Math.round(k * 60); if (q === S.skyK) return; S.skyK = q;
    var f = k < 0.7 ? k / 0.7 : k < 0.93 ? 1 + (k - 0.7) / 0.23 : 2 + (k - 0.93) / 0.07, i = Math.min(2, Math.floor(f)), t = f - i, mix = P3().mix, a = SKY[i], b = SKY[i + 1], c = [0, 1, 2].map(function (j) { return mix(a[j], b[j], t); });
    if (S.wrap) S.wrap.style.background = 'linear-gradient(180deg,' + c[0] + ' 0%,' + c[1] + ' 50%,' + c[2] + ' 90%)';
    var v = S.view; if (!v || !S.lights) return;
    v.scene.fog.color.set(c[1]); var d = clamp(f - 1, 0, 2) / 2;
    S.lights.forEach(function (l, n) { l.color.set(mix(n ? '#C5CCFF' : '#A5B0FF', n ? '#FFD9A8' : '#FFF1E0', d)); l.intensity = n ? 0.5 + 0.25 * d : 0.8 + 0.2 * d; if (l.groundColor) l.groundColor.set(mix('#2A2560', '#8A6A9A', d)); });
    if (S.sea) S.sea.material.color.set(mix(LOOK[S.snap.ar].deep, '#D98A8A', d * 0.7));
  }

  /* ------------------------------ décor ------------------------------ */
  function build(v, s) {
    var key = s.ar + s.n; if (S.arKey === key) return; S.arKey = key;
    var M0 = S.M = C.carte(s.ar, s.n), L = LOOK[s.ar], R = M0.R, T = v.THREE, G = v.geo, m4 = v.m4, M = v.merger(), rnd = P3().rng(41), sh = P3().shade, i, a, x, z, r;
    v.ground({ radius: R + 0.5, color: L.f[0], color2: L.f[1], thickness: 1.4 });
    v.scene.traverse(function (o) { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.width === 900) { S.sea = o; o.material.color.set(L.deep); } });
    var dr = v.decorRing(R + 2, 12, { seed: 7, y: -2.4, spread: 4 }); dr.material = new T.MeshLambertMaterial({ vertexColors: true, color: 0x6E74B8 }); v.groundY = 0;
    // bord : bornes et cordes de lampions
    for (i = 0; i < 28; i++) { a = i / 28 * PI * 2; x = Math.sin(a) * (R + 0.42); z = Math.cos(a) * (R + 0.42); M.add(G.cyl6, m4(x, 0.22, z, 0.13, 0.5, 0.13), '#8A7FD0', '#5B4FA0'); if (i % 2) M.add(G.octa, m4(x, 0.58, z, 0.26, 0.3, 0.26), i % 4 === 1 ? '#FFD98A' : '#9BE1FF'); }
    M0.obs.forEach(function (o, k) {
      var q = o.r;
      if (s.ar === 'marais') { M.add(G.cyl10, m4(o.x, 0.45, o.z, q * 1.9, 0.9, q * 1.9), '#8A6A4A', '#5E4634'); M.add(G.cyl10, m4(o.x, 0.92, o.z, q * 1.5, 0.05, q * 1.5), '#C9A070'); M.add(G.sph, m4(o.x + q * 0.7, 1.0, o.z + q * 0.3, q * 0.9, 0.36, q * 0.9), '#D05FA0'); M.add(G.cyl10, m4(o.x + q * 0.7, 0.7, o.z + q * 0.3, 0.14, 0.6, 0.14), '#F4E2D0'); }
      else if (s.ar === 'gare') { M.add(G.box, m4(o.x, 0.36, o.z, q * 1.7, 0.72, q * 1.2, 0, k, 0), L.rock[0], L.rock[1]); M.add(G.box, m4(o.x, 0.4, o.z, q * 1.74, 0.12, q * 1.24, 0, k, 0), '#FFD23F'); M.add(G.box, m4(o.x + 0.1, 0.92, o.z, q * 1.05, 0.44, q * 0.8, 0, k + 0.6, 0), '#4DA0B8', '#2F6F88'); }
      else { M.add(G.dode, m4(o.x, 0.5, o.z, q * 2.1, 1.25 + q * 0.5, q * 2.1, 0.1, k * 2, 0), L.rock[0], L.rock[1]); M.add(G.sph, m4(o.x - q * 0.2, 0.86 + q * 0.3, o.z, q * 1.2, 0.3, q * 1.1), '#5FB0A0'); }
    });
    for (i = 0; i < 70; i++) { a = rnd() * 6.283; r = Math.sqrt(rnd()) * R * 0.95; x = Math.sin(a) * r; z = Math.cos(a) * r; if (s.ar === 'gare' && Math.abs(z) < 1.9) continue; for (var k = 0; k < 3; k++) M.add(G.cone6, m4(x + (k - 1) * 0.11, 0.12, z + (k % 2) * 0.07, 0.05, 0.26 + rnd() * 0.14, 0.05, 0, 0, (1 - k) * 0.3), L.tuft); }
    if (s.ar === 'gare') {
      for (x = -R; x <= R; x += 1.05) if (Math.abs(x) < R - 0.2) M.add(G.box, m4(x, 0.05, 0, 0.34, 0.08, 2.5), '#7A5A48', '#54392E');
      [-0.85, 0.85].forEach(function (q) { M.add(G.box, m4(0, 0.13, q, 2 * R * 0.99, 0.1, 0.13), '#C5CCE8', '#8088B0'); });
      [-1, 1].forEach(function (q) { var e = q * (R * 0.9); M.add(G.cyl10, m4(e, 1.0, -2.1, 0.12, 2, 0.12), '#3A3560'); M.add(G.sph, m4(e, 2.1, -2.1, 0.5, 0.5, 0.5), '#E8483F'); });
      S.train = train3D(v);
    }
    if (s.ar === 'marais') { S.water = M0.eau.map(function (w) { var m = new T.Mesh(G.cyl24, new T.MeshLambertMaterial({ color: 0x3FA8D8, transparent: true, opacity: 0.55, emissive: 0x123A5A, depthWrite: false })); m.position.set(w.x, 0, w.z); m.renderOrder = 1; v.scene.add(m); M.add(G.cyl24, m4(w.x, 0.04, w.z, w.r, 0.03, w.r), '#8FB07A'); M.add(G.cyl24, m4(w.x, 0.05, w.z, w.r * 0.94, 0.03, w.r * 0.94), '#4A7F86'); return m; }); }
    if (s.ar === 'lande') S.lysM = M0.lys.map(function (l) { var q = v.merger(), k; q.add(G.cyl6, m4(0, 0.5, 0, 0.06, 1, 0.06), '#5FB08A'); for (k = 0; k < 6; k++) q.add(G.cone8, m4(Math.sin(k * 1.047) * 0.24, 1.12, Math.cos(k * 1.047) * 0.24, 0.26, 0.62, 0.16, Math.cos(k * 1.047) * 0.75, 0, -Math.sin(k * 1.047) * 0.75), '#FFFFFF', '#E8C8FF'); q.add(G.sph, m4(0, 1.12, 0, 0.3), '#FFE14D'); var m = q.mesh(); m.position.set(l.x, 0, l.z); v.scene.add(m); return m; });
    // relais : socle fusionné, lampe à part (allumée ou éteinte)
    M0.rel.forEach(function (o) {
      M.add(G.cyl10, m4(o.x, 0.1, o.z, 1.5, 0.2, 1.5), '#8A7FD0', '#5B4FA0'); M.add(G.cyl10, m4(o.x, 0.28, o.z, 1.1, 0.2, 1.1), '#6A5FC0', '#453A90'); M.add(G.cyl6, m4(o.x, 0.95, o.z, 0.26, 1.3, 0.26), '#5B3FD1', '#4530A8');
      M.add(G.cyl10, m4(o.x, 1.62, o.z, 0.86, 0.14, 0.86), '#FFD23F', '#C98F1A'); [0, 1, 2, 3].forEach(function (k) { var b = k * PI / 2 + PI / 4; M.add(G.cyl6, m4(o.x + Math.sin(b) * 0.36, 2.04, o.z + Math.cos(b) * 0.36, 0.045, 0.8, 0.045), '#4530A8'); }); M.add(G.cone8, m4(o.x, 2.72, o.z, 1.2, 0.6, 1.2), '#FF4F9A', '#C02F72'); M.add(G.sph, m4(o.x, 3.05, o.z, 0.2), '#FFD23F');
    });
    S.lamp = M0.rel.map(function (o) { var m = new T.Mesh(G.octa, new T.MeshBasicMaterial({ color: 0xFFF3B0, fog: false })); m.position.set(o.x, 2.06, o.z); v.scene.add(m); return m; });
    v.scene.add(M.mesh());
    var near = M0.rel; S.pl.forEach(function (p, k) { var q = near[Math.floor(k * near.length / 3)]; p.position.set(q.x, 2.4, q.z); p.k = Math.floor(k * near.length / 3); });
    S.cam = null; S.skyK = -1;
  }
  function train3D(v) {
    var G = v.geo, m4 = v.m4, M = v.merger(), i; // avant du train en x = 0, il roule vers +x
    M.add(G.box, m4(-1.5, 0.95, 0, 2.6, 1.1, 1.7), '#4FD0DB', '#2F8F9E'); M.add(G.cyl10, m4(-0.9, 1.6, 0, 1.3, 2.0, 1.3, 0, 0, PI / 2), '#8FF0F5', '#4FD0DB'); M.add(G.box, m4(-2.4, 2.0, 0, 1.0, 1.2, 1.7), '#2F6F88'); M.add(G.cyl10, m4(-0.4, 2.5, 0, 0.42, 0.8, 0.42), '#2B2550'); M.add(G.cone8, m4(0.25, 0.6, 0, 1.6, 0.9, 1.7, 0, 0, -PI / 2), '#FFD23F'); [-1, 1].forEach(function (q) { M.add(G.sph, m4(0.1, 1.75, q * 0.34, 0.3, 0.4, 0.34), '#FFFFFF'); M.add(G.sph, m4(0.22, 1.73, q * 0.34, 0.16, 0.2, 0.18), INK); });
    for (i = 0; i < 2; i++) { var x = -4.6 - i * 2.9; M.add(G.box, m4(x, 1.15, 0, 2.6, 1.5, 1.7), i ? '#7A6CD0' : '#5B8BE0', i ? '#54489A' : '#3F62A8'); M.add(G.box, m4(x, 1.95, 0, 2.7, 0.16, 1.8), '#FFD23F'); [-0.8, 0, 0.8].forEach(function (q) { M.add(G.box, m4(x + q, 1.35, 0, 0.5, 0.5, 1.76), '#FFF3B0'); }); }
    for (i = 0; i < 9; i++) M.add(G.cyl10, m4(-0.7 - i * 1.0, 0.36, 0, 0.62, 1.86, 0.62, PI / 2), '#2B2550');
    var m = M.mesh(); m.visible = false; v.scene.add(m); return m;
  }

  /* ================================ réception d'un snapshot ================================ */
  function render(snap, ctx) {
    if (!S) return;
    S.ctx = ctx; var prev = S.snap; S.snap = snap; S.at = now(); S.M = C.carte(snap.ar, snap.n);
    var ents = {}, i, e;
    snap.P.forEach(function (q) { S.idx[q[1]] = q[0]; S.role[q[1]] = q[2]; ents[q[0]] = { x: q[3], z: q[4], a: q[5] }; });
    S.ip.push(snap.T, ents);
    // créatures : cible de position, éclat blanc quand elles perdent de la vie
    var L = snap.E || [], K = S.E, seq = S.seq = (S.seq || 0) + 1;
    for (i = 0; i < L.length; i += 5) {
      e = K[L[i]]; var kd = L[i + 1] >> 8, x = L[i + 2] / 10, z = L[i + 3] / 10;
      if (!e) e = K[L[i]] = { k: kd, x: x, z: z, a: 0, t: 0, f: 0, hp: L[i + 4], hit: 0, ph: (L[i] % 97) * 0.4, tx: x, tz: z, vx: 0, vz: 0 };
      if (L[i + 4] < e.hp) e.hit = 0.12; e.vx = e.vx * 0.6 + (x - e.tx) * 0.4; e.vz = e.vz * 0.6 + (z - e.tz) * 0.4; e.tx = x; e.tz = z; e.f = L[i + 1] & 255; e.hp = L[i + 4]; e.seq = seq;
    }
    var nb = 0; for (var id in K) if (K[id].seq !== seq) { e = K[id]; delete K[id]; if (S.view && snap.ph === 'run' && nb++ < 6) { S.view.burst(e.x, 0.6, e.z, { color: ['#8E7BE0', '#FFFFFF', e.k === 7 ? '#FFD23F' : '#5B45A8'], count: 7, speed: 4, size: 0.16 }); S.fx.push({ k: 'puff', x: e.x, z: e.z, t: 0, d: 0.35, r: C.KINDS[e.k].r * 2.6, c: '#C9B6FF' }); } }
    if (nb && now() - (S.popAt || 0) > 0.09) { S.popAt = now(); ctx.tone(300 + Math.random() * 180, 0.05, 'triangle'); }
    L = snap.S || []; K = S.sh;
    for (i = 0; i < L.length; i += 6) { e = K[L[i]] || (K[L[i]] = { x: L[i + 2] / 10, z: L[i + 3] / 10, n: true }); e.k = L[i + 1]; e.tx = L[i + 2] / 10; e.tz = L[i + 3] / 10; e.a = L[i + 4] / 40; e.v = L[i + 5]; e.seq = seq; e.at = 0; }
    for (id in K) if (K[id].seq !== seq) delete K[id];
    reconcile(snap, meEnt()); hud(snap, prev, ctx); events(snap, ctx);
  }
  function reconcile(snap, e) {
    if (!e) { S.me = null; return; }
    if (!S.me) { S.me = { x: e[3], z: e[4], a: e[5], vx: 0, vz: 0, ix: 0, iz: 0, dashT: 0, ddx: 0, ddz: 0 }; S.hist = []; }
    var m = S.me, best = 1e9, hb = null; m.spd = e[13]; m.down = !!(e[8] & 1);
    S.hist.forEach(function (h) { var d = Math.abs(h.x - e[3]) + Math.abs(h.z - e[4]); if (d < best) { best = d; hb = h; } });
    if (snap.ph !== 'run' || best > 2.6) { m.x = e[3]; m.z = e[4]; S.hist = [{ x: m.x, z: m.z }]; }
    else if (hb && best > 0.16) { var q = best > 1 ? 0.4 : 0.22, dx = (e[3] - hb.x) * q, dz = (e[4] - hb.z) * q; m.x += dx; m.z += dz; S.hist.forEach(function (h) { h.x += dx; h.z += dz; }); }
  }
  function nm(i) { var p = S.ctx.player(S.idx[i]); return p ? p.name : 'Un ami'; }
  function arc(p) { if (S.arcs.length < 12) S.arcs.push({ p: p, t: 0 }); }
  function fx(k, x, z, r, c, d, o) { var f = { k: k, x: x, z: z, r: r, c: c, t: 0, d: d || 0.4 }; if (o) for (var q in o) f[q] = o[q]; S.fx.push(f); if (S.fx.length > 40) S.fx.shift(); }
  function events(snap, ctx) {
    var ev = snap.ev || [];
    if (S.lastEv === null) S.lastEv = ev.length ? ev[ev.length - 1][0] : 0;
    ev.forEach(function (e) {
      if (e[0] <= S.lastEv) return; S.lastEv = e[0];
      var v = S.view, mine = S.idx[e[2]] === ctx.me, K, t = now(), q;
      switch (e[1]) {
        case 'combo': q = CCOL[e[2]]; S.$combo.textContent = C.COMBOS[e[2]]; S.$combo.style.color = q; S.$combo.classList.remove('on'); void S.$combo.offsetWidth; S.$combo.classList.add('on'); ctx.tone(660, 0.08, 'triangle'); ctx.tone(990, 0.16, 'triangle'); fx('ring', e[3], e[4], 3, q, 0.5); if (v) v.burst(e[3], 0.8, e[4], { color: [q, '#FFFFFF'], count: 14, speed: 6 }); break;
        case 'arc': arc(e.slice(2)); if (t - (S.zapT || 0) > 0.15) { S.zapT = t; ctx.tone(1500, 0.03, 'sawtooth'); } break;
        case 'foudre': arc([e[2], e[3], e[2], e[3]]); S.arcs[S.arcs.length - 1].sky = 1; fx('glow', e[2], e[3], 3, '#FFF6B0', 0.3); if (t - (S.thuT || 0) > 0.2) { S.thuT = t; ctx.tone(110, 0.3, 'sawtooth'); } break;
        case 'pop': fx('ring', e[2], e[3], e[4] ? 2.8 : 2, '#FFD23F', 0.35); if (v) v.burst(e[2], 0.6, e[3], { color: ['#FFFFFF', '#FFE9B0'], count: 12, speed: 6 }); break;
        case 'aie': if (mine) { ctx.vibrate(e[3] > 12 ? 60 : 30); ctx.tone(150, 0.12, 'square'); S.$hurt.classList.remove('on'); void S.$hurt.offsetWidth; S.$hurt.classList.add('on'); if (v) v.shake(clamp(e[3] / 60, 0.12, 0.5)); } if (v) v.flash(S.idx[e[2]], '#FF3D5E', 0.25); break;
        case 'chute': if (v) { v.dust(e[3], 0.2, e[4], { count: 8, color: '#C9B6FF' }); } if (mine) { ctx.sfx('bad'); ctx.vibrate([60, 40, 90]); S.hud.big('À terre !', 1300, 'bad'); S.hud.note('Rampe vers un ami, il te relèvera', 2600); } else { ctx.sfx('alert'); S.hud.note(nm(e[2]) + ' est à terre ! Va te mettre à côté', 2400); } break;
        case 'releve': ctx.sfx('ding'); if (v) { var av = v.avatars[S.idx[e[2]]]; if (av) v.confetti(av.px, 1, av.pz, { count: 18 }); } if (mine) S.hud.note(e[3] >= 0 ? nm(e[3]) + ' t’a relevé !' : 'Tu te relèves !', 1600); else if (S.idx[e[3]] === ctx.me) { S.hud.note('Tu as relevé ' + nm(e[2]) + ' !', 1600); ctx.sfx('win'); } break;
        case 'souffle': if (mine) { S.hud.big('Second souffle !', 1200, 'small go'); ctx.sfx('win'); } break;
        case 'niveau': ctx.tone(523, 0.1, 'triangle'); ctx.tone(784, 0.2, 'triangle'); break;
        case 'choisi': if (v) { var a2 = v.avatars[S.idx[e[2]]]; if (a2) v.popText(a2.px, 1.9, a2.pz, '+', '#FFD23F', { size: 1.2 }); } break;
        case 'comp': comp(e, mine, v); break;
        case 'bonus': if (mine || e[3] === 1 || e[3] === 2 || e[3] === 4) S.hud.note(C.ITEMS[e[3]].n + ' : ' + C.ITEMS[e[3]].d.toLowerCase(), 1900); if (mine) { ctx.sfx('ding'); ctx.vibrate(20); } if (e[3] === 2) ctx.tone(1300, 0.4, 'sine'); break;
        case 'ping': fx('ring', e[2], e[3], 0.9, '#7BE0A8', 0.25); break;
        case 'flaque': fx('splash', e[2], e[3], 2.4, '#E0B92E', 0.4); break;
        case 'boum': if (v) { v.shake(0.14); if (e[2] === 1) fx('lane', e[3], e[4], e[6], '#FFFFFF', 0.25, { a: e[5], w: e[7] }); else { fx('disc', e[3], e[4], e[6], '#FFFFFF', 0.25); v.dust(e[3], 0.1, e[4], { count: 6, color: '#C9B6FF', speed: 3 }); } } if (t - S.booms > 0.1) { S.booms = t; ctx.tone(70, 0.22, 'square'); } break;
        case 'noir': S.hud.big('Plus de lumière !', 1700, 'bad'); S.hud.note('Rallumez un relais : le noir vous épuise', 3000); ctx.sfx('alert'); break;
        case 'rallume': ctx.tone(660, 0.12, 'sine'); ctx.tone(880, 0.12, 'sine'); ctx.tone(1320, 0.3, 'sine'); K = S.M.rel[e[2]]; fx('glow', K.x, K.z, 12, '#FFD98A', 0.9); if (v) v.confetti(K.x, 2.2, K.z, { count: 26, color: ['#FFD23F', '#FFFFFF'] }); S.hud.note(mine2(e[3]) ? 'Relais rallumé, bravo !' : 'Relais rallumé !', 1500); break;
        case 'eteint': ctx.tone(330, 0.2, 'sawtooth'); ctx.tone(165, 0.4, 'sawtooth'); S.hud.note('Un relais s’éteint ! Suis la flèche', 2200); break;
        case 'lys': K = S.M.lys[e[2]]; if (K) { fx('ring', K.x, K.z, 9.2, '#FFFFFF', 0.45); fx('glow', K.x, K.z, 11, '#E8C8FF', 0.5); ctx.tone(1200, 0.25, 'sine'); } break;
        case 'rage': K = C.KINDS[e[2]]; S.hud.note(K.n + ' se fâche !', 1700); ctx.tone(90, 0.5, 'sawtooth'); if (v) v.shake(0.4); break;
        case 'appel': case 'chant': fx('ring', e[2], e[3], e[1] === 'chant' ? 7 : 5, e[1] === 'chant' ? '#8FA4FF' : '#C9B6FF', 0.6); if (e[1] === 'chant') ctx.tone(700, 0.15, 'sine'); break;
        case 'boss': K = C.KINDS[e[2]]; S.hud.big(K.n + ' !', 2300, 'small bad'); ctx.sfx('alert'); ctx.tone(65, 0.9, 'sawtooth'); ctx.vibrate([80, 60, 80]); if (v) v.shake(0.6); break;
        case 'mini': K = C.KINDS[e[2]]; S.hud.big(K.n + ' !', 1700, 'small'); ctx.sfx('alert'); break;
        case 'bossmort': case 'minimort': K = C.KINDS[e[2]]; if (v) { v.confetti(e[3], 1.6, e[4], { count: e[1] === 'bossmort' ? 90 : 40, speed: 6 }); v.shake(0.5); } fx('glow', e[3], e[4], 14, '#FFF3B0', 0.8); if (e[1] === 'bossmort') { S.hud.big('Boss chassé !', 1800, 'go'); ctx.sfx('fanfare'); } else { S.hud.note(K.n + ' est chassé !', 1600); ctx.sfx('win'); } break;
        case 'evt': q = EVT[e[2]]; if (q) { S.hud.big(q[0], 1700, 'small'); S.hud.note(q[1], 2600); ctx.sfx('alert'); } break;
        case 'cloche': S.hud.note('Ding ! Quitte les rails !', 2600); ctx.tone(1100, 0.3, 'sine'); setTimeout(function () { if (S) S.ctx.tone(1100, 0.4, 'sine'); }, 380); break;
        case 'fin': if (e[2]) { ctx.sfx('fanfare'); if (v && S.me) for (q = 0; q < 4; q++) v.confetti(S.me.x + (q - 1.5) * 2, 2, S.me.z - 1, { count: 40 }); } else ctx.sfx('bad'); break;
      }
    });
  }
  function mine2(i) { return S.idx[i] === S.ctx.me; }
  function comp(e, mine, v) {
    var r = C.ROLES[e[3]], x = e[4], z = e[5], ctx = S.ctx, vol = mine;
    fx('ring', x, z, 5, r.c, 0.45); if (v) { v.burst(x, 0.6, z, { color: [r.c, '#FFFFFF'], count: vol ? 16 : 8, speed: 5 }); }
    if (!mine) return; ctx.vibrate(35);
    if (r.id === 'braise') ctx.tone(140, 0.35, 'sawtooth'); else if (r.id === 'huile' || r.id === 'pluie') { ctx.tone(500, 0.1, 'sine'); ctx.tone(300, 0.25, 'sine'); } else if (r.id === 'tambour') { ctx.tone(120, 0.12, 'triangle'); ctx.tone(180, 0.2, 'triangle'); } else if (r.id === 'aimant') ctx.tone(220, 0.5, 'sine'); else ctx.sfx('play');
  }

  /* ================================ HUD ================================ */
  function hud(snap, prev, ctx) {
    var me = meEnt(), run = snap.ph === 'run', end = snap.ph === 'end', phNew = !prev || prev.ph !== snap.ph;
    S.hud.countdown(snap.ph === 'cd' ? snap.cd : 0);
    if (snap.ph === 'cd' && phNew) S.hud.note(C.arene(snap.ar).d, 6500);
    S.ctl.enable((run || snap.ph === 'cd') && !ctx.spectating);
    tog(S.el, 'rl-choix', snap.ph === 'choix'); tog(S.el, 'rl-fini', end);
    tog(S.$pick, 'hide', snap.ph !== 'choix'); if (snap.ph === 'choix') { pickPanel(snap, me, ctx); return; }
    var ck = snap.ck / 1000; setH(S.$h, C.hour(ck)); S.$night.style.setProperty('--n', (ck * 100).toFixed(1) + '%');
    if (!S.$night._m) { S.$night._m = 1; S.$night.insertAdjacentHTML('beforeend', [0.29, 0.58, 0.86].map(function (q) { return '<u style="left:' + q * 100 + '%"></u>'; }).join('')); }
    setH(S.$lv, 'Niv. ' + (snap.lv || 1)); S.$lv.style.setProperty('--x', (snap.xp || 0) + '%');
    if (me) {
      var r = C.ROLES[me[2]], f = me[6] / me[7]; S.$hp.firstChild.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; setH(S.$hp.lastChild, me[8] & 1 ? 'À terre' : me[6] + ' / ' + me[7]); tog(S.$hp, 'bas', f < 0.35);
      setH(S.bC.querySelector('.rl-ic'), svg(r.id)); S.ctl.cooldown('comp', me[9]); S.ctl.cooldown('esq', me[10]); tog(S.bC, 'pret', run && me[9] <= 0 && !(me[8] & 1)); tog(S.ctl.el, 'rl-bas', me[8] & 1);
    }
    setH(S.$team, snap.P.filter(function (e) { return e[0] !== ctx.me; }).map(function (e) { return '<div class="' + (e[8] & 1 ? 'bas' : '') + '" style="--c:' + C.ROLES[Math.max(0, e[2])].c + '">' + ctx.avatar(e[0], 26) + '<i style="--h:' + Math.round(clamp(e[6] / e[7], 0, 1) * 20) * 5 + '%"></i></div>'; }).join(''));
    tog(S.$boss, 'hide', !snap.B); if (snap.B) { setH(S.$boss.firstChild, C.KINDS[snap.B[0]].n); S.$boss.lastChild.firstChild.style.width = snap.B[1] + '%'; }
    tog(S.$fog, 'on', snap.fg); tog(S.$slow, 'on', snap.on != null);
    var show = run && snap.on != null && !ctx.spectating; tog(S.$up, 'hide', !show); tog(S.el, 'rl-choisit', show && !!snap.of);
    if (show) {
      if (snap.of) {
        setH(S.$up, '<h4>Niveau ' + snap.lv + ' : choisis !</h4><div class="rl-t"><i></i></div><div class="rl-cs">' + snap.of.map(function (u, k) { var q = C.UPS[u], n = (snap.up && snap.up[u]) || 0; return '<button data-k="' + k + '">' + svg(q.id) + '<b>' + q.n + '</b><span>' + (q.id === 'maitre' ? C.ROLES[me[2]].up : q.d) + '</span>' + (n ? '<em>' + (n + 1) + 'e fois</em>' : '') + '</button>'; }).join('') + '</div>');
        S.$up.style.setProperty('--t', clamp(snap.ot / C.UP_S, 0, 1).toFixed(3));
      } else setH(S.$up, '<p>' + (snap.ow > 1 ? snap.ow + ' amis choisissent encore…' : 'Un ami choisit encore…') + '</p>');
    }
    if (snap.res) endPanel(snap, ctx);
  }
  function pickPanel(snap, me, ctx) {
    var by = {}; snap.P.forEach(function (e) { if (e[2] >= 0) by[e[2]] = e[0]; }); var mine = me && me[2] >= 0 ? me[2] : -1;
    setH(S.$pick, '<h4>' + (mine < 0 ? 'Choisis ton rôle' : C.ROLES[mine].n + ' !') + ' <u>' + snap.left + '</u></h4><p>' + (mine < 0 ? 'Tenez jusqu’à l’aube, relais allumés' : TIP[C.ROLES[mine].id]) + '</p><div class="rl-roles">' + C.ROLES.map(function (r, k) {
      var o = by[k]; return '<button data-k="' + k + '" class="' + (k === mine ? 'moi' : o ? 'pris' : '') + '" style="--c:' + r.c + '">' + svg(r.id) + '<b>' + r.n + '</b><span>' + r.d + '</span>' + (o ? '<i>' + ctx.avatar(o, 28) + '</i>' : '') + '</button>';
    }).join('') + '</div>');
  }
  function endPanel(snap, ctx) {
    var r = snap.res; tog(S.$end, 'hide', false);
    function ln(ok, t) { return '<li class="' + (ok ? 'ok' : '') + '">' + (ok ? '★' : '☆') + ' ' + t + '</li>'; }
    var mx = Math.max(1, Math.floor(snap.n / 3));
    setH(S.$end, '<h4>' + esc(r.l) + '</h4><ul>' + (r.w ? ln(1, 'Tenir jusqu’à l’aube') + ln(r.okL, 'Relais allumés 95 % du temps') + ln(r.okF, '3 boss chassés, ' + (snap.n < 3 ? 'aucune chute' : mx + ' chute' + (mx > 1 ? 's' : '') + ' au plus')) : ln(r.s, 'Atteindre la fin de la nuit')) + '</ul><div class="rl-merci">' + r.P.map(function (p) {
      var t = p[4] ? p[4] + (p[4] > 1 ? ' amis relevés' : ' ami relevé') : p[5] ? p[5] + (p[5] > 1 ? ' relais rallumés' : ' relais rallumé') : p[3] + ' monstres chassés'; return '<div>' + ctx.avatar(S.idx[p[0]], 28) + '<span><b>' + esc(nm(p[0])) + '</b>' + t + '</span></div>';
    }).join('') + '</div>');
  }

  /* ================================ image par image ================================ */
  function compact(v, av) { // une seule géométrie pour les petites pièces d'un personnage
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
  }
  function setInst(im, k, x, y, z, sx, sy, sz, ry, c, m, rx) { var D = S.D; D.position.set(x, y, z); D.rotation.set(rx || 0, ry, 0); D.scale.set(sx, sy, sz); D.updateMatrix(); im.setMatrixAt(k, D.matrix); S.tc.setRGB(c[0] * m, c[1] * m, c[2] * m); im.setColorAt(k, S.tc); }
  function done(im, n) { im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } }
  var ONE = [1, 1, 1], LAV = [0.79, 0.71, 1], aO = {}, NOE = [], SHC = ['#FF4F8A', '#FF9A3D', '#6FD0FF', '#D8C8FF', '#7FF5F5', '#F0C840'];

  function frame(dt, v, t) {
    if (!S || !S.snap || !S.qg) return;
    var s = S.snap, el = Math.min(0.25, now() - S.at), run = s.ph === 'run', slow = s.on != null ? 0.1 : 1, g = S.qg, a = S.qa, b = S.qb, M, i, k, e, x, z, f, c, n;
    build(v, s); M = S.M; sky(s.ck / 1000 || 0);
    g.begin(); a.begin(); b.begin();

    /* ---- joueurs ---- */
    var keep = {}, cx = 0, cz = 0, cn = 0, meP = null;
    for (i = 0; i < s.P.length; i++) {
      e = s.P[i]; var id = e[0], me = id === S.ctx.me, fl = e[8], q = S.ip.get(id) || { x: e[3], z: e[4], a: e[5] }; keep[id] = 1;
      if (me && S.me && (run || s.ph === 'cd')) {
        var m = S.me; if (run) { m.ix = S.mv.x; m.iz = S.mv.z; C.movePlayer(M, m, dt * slow); S.stepT += dt; if (S.stepT > 0.014) { S.stepT = 0; S.hist.push({ x: m.x, z: m.z }); if (S.hist.length > 17) S.hist.shift(); } }
        q.x = m.x; q.z = m.z; q.a = m.a;
      }
      var av = v.avatar(id); compact(v, av); aO.x = q.x; aO.z = q.z; aO.a = q.a; aO.y = 0; aO.dash = !!(fl & 2) || (me && S.me && S.me.dashT > 0); aO.dead = false; aO.win = s.ph === 'end' && s.res && s.res.w; aO.hide = s.ph === 'choix'; aO.arms = av.hitT > 0 ? 1.5 : null; aO.scale = 1.12;
      if (av.nA !== e[12]) { if (av.nA != null) av.hitT = 0.16; av.nA = e[12]; } av.hitT = Math.max(0, (av.hitT || 0) - dt);
      v.animAvatar(av, aO, dt); if (fl & 1) { av.g.rotation.x = -1.35; av.g.position.y = 0.3; }
      if (av.tag) av.tag.visible = s.ph === 'cd'; if (av.marker) av.marker.visible = false;
      if (s.ph === 'choix') continue;
      c = rgb(C.ROLES[Math.max(0, e[2])].c); x = q.x; z = q.z;
      if (me) meP = q; if (!(fl & 1)) { cx += x; cz += z; cn++; }
      g.flat(x, 0.07, z, 1.25, 1.25, 0, AT.ring, me ? ONE : c, me ? 1 : 0.9); a.flat(x, 0.06, z, 4.2, 4.2, 0, AT.glow, c, me ? 0.34 : 0.22);
      if (me) { var ar = S.me ? S.me.a : q.a; g.flat(x + Math.sin(ar) * 0.86, 0.075, z + Math.cos(ar) * 0.86, 0.42, 0.42, ar + PI, AT.chev, rgb('#FFD23F'), 1); }
      if (fl & 128) b.bill(x, 0.72, z, 1.75, 1.75, 0, AT.bubble, rgb('#8FD8FF'), 0.7);
      if (fl & 8) a.flat(x, 0.08, z, 2.6, 2.6, t * 3, AT.spark, rgb('#FFD23F'), 0.9);
      if (fl & 16) for (k = 0; k < 3; k++) { f = (t * 0.8 + k / 3) % 1; b.bill(x + Math.sin(k * 2.1 + t) * 0.6, 0.6 + f * 1.3, z, 0.34, 0.34, 0, AT.note, rgb('#FF8FC2'), 1 - f); }
      for (k = 0; k < e[14]; k++) { f = t * 3 + k * 6.283 / e[14]; a.bill(x + Math.sin(f) * 1.5, 0.8, z + Math.cos(f) * 1.5, 0.7, 0.7, 0, AT.glow, rgb('#E8FF7A'), 1); }
      f = e[6] / e[7];
      if (fl & 1) { bar(b, x, 1.35, z, 1.5, 0.24, e[11], '#2EE6A8'); g.flat(x, 0.08, z, 3.8, 3.8, t * 0.6, AT.dash, rgb('#FF8FA3'), 0.65 + 0.35 * Math.sin(t * 6)); }
      else if (s.ph !== 'end') bar(b, x, 1.72, z, me ? 1.3 : 1.05, me ? 0.2 : 0.16, f, f < 0.35 ? '#FF4F5E' : me ? '#2EE6A8' : '#A8E6FF');
      if (fl & 512) b.bill(x, 2.2, z, 0.5, 0.5, 0, AT.swirl, rgb('#FFD23F'), 1);
    }
    v.prune(keep);

    /* ---- relais ---- */
    var RL = s.R || NOE;
    for (i = 0; i < M.rel.length; i++) {
      var o = M.rel[i], l = RL.length ? RL[i * 2] / 100 : 1, ff = RL.length ? RL[i * 2 + 1] : 1, on = ff & 1, w = S.relK[i] == null ? 1 : S.relK[i]; w += ((on ? 0.45 + 0.55 * l : 0) - w) * Math.min(1, dt * 4); S.relK[i] = w;
      var fk = 1 + Math.sin(t * 7 + i * 2) * 0.03 + (on && l < 0.3 ? Math.sin(t * 24) * 0.12 : 0);
      g.flat(o.x, 0.05, o.z, 10.5 * fk, 10.5 * fk, 0, AT.soft, rgb('#E89A52'), 0.62 * w); a.flat(o.x, 0.055, o.z, 5, 5, 0, AT.glow, rgb('#FF9A3D'), 0.45 * w); a.bill(o.x, 2.05, o.z, 3.4 * fk, 3.4 * fk, 0, AT.glow, rgb('#FFC46B'), 0.8 * w);
      g.flat(o.x, 0.065, o.z, 2 * C.HALO, 2 * C.HALO, t * 0.05, AT.fin, rgb(on ? '#FFE9A8' : '#8FA4FF'), on ? 0.75 : 0.5);
      var lp = S.lamp[i]; lp.material.color.set(on ? '#FFF3B0' : '#4A4580'); lp.scale.setScalar(on ? 0.62 + 0.08 * Math.sin(t * 5 + i) : 0.5); lp.rotation.y = t;
      if (run && (l < 0.98 || !on)) bar(b, o.x, 3.45, o.z, 1.9, 0.27, l, on ? (l < 0.35 ? '#FF6B4F' : '#FFD23F') : '#8FA4FF');
      if (ff & 4) { f = (t * 1.4) % 1; g.flat(o.x, 0.09, o.z, 4.6 * (1 - f * 0.7), 4.6 * (1 - f * 0.7), 0, AT.ring, rgb('#2EE6A8'), f); }
      if (ff & 2) g.flat(o.x, 0.09, o.z, 2.6 + Math.sin(t * 16) * 0.3, 2.6 + Math.sin(t * 16) * 0.3, 0, AT.ring, rgb('#FF4F5E'), 0.9);
    }
    for (i = 0; i < S.pl.length; i++) S.pl[i].intensity = 1.1 * (S.relK[S.pl[i].k] || 0);

    /* ---- mécanismes d'arène ---- */
    if (S.lysM) for (i = 0; i < S.lysM.length; i++) { var cd = s.L ? s.L[i] : 0, sc = cd > 0 ? 0.55 + 0.3 * (1 - cd / 16) : 1 + Math.sin(t * 3 + i) * 0.05; o = M.lys[i]; S.lysM[i].scale.setScalar(sc); S.lysM[i].rotation.y = Math.sin(t + i) * 0.2; if (!cd) { a.flat(o.x, 0.05, o.z, 3.2, 3.2, 0, AT.glow, rgb('#E8C8FF'), 0.6 + 0.2 * Math.sin(t * 3 + i)); g.flat(o.x, 0.07, o.z, 2, 2, t * 0.4, AT.dash, ONE, 0.6); } }
    if (S.water) { f = C.maree((s.sc || 0) + el * slow); for (i = 0; i < S.water.length; i++) { var wm = S.water[i], wr = M.eau[i].r; wm.visible = f > 0.02; wm.scale.set(wr * (0.5 + 0.5 * f), 0.05 + 0.14 * f, wr * (0.5 + 0.5 * f)); wm.position.y = 0.06 + 0.1 * f + Math.sin(t * 2 + i) * 0.01; if (f > 0.1) g.flat(M.eau[i].x, 0.27, M.eau[i].z, wr * (1 + ((t * 0.4 + i * 0.3) % 1)), wr * (1 + ((t * 0.4 + i * 0.3) % 1)), 0, AT.ring, rgb('#BDEBFF'), 0.5 * f * (1 - (t * 0.4 + i * 0.3) % 1)); } }
    if (S.train) {
      var tr = C.train((s.sc || 0) + (run ? el * slow : 0), M.R); S.train.visible = run && tr.x !== null;
      if (tr.x !== null) { S.train.position.set(tr.x, 0.04 + Math.abs(Math.sin(t * 18)) * 0.04, 0); S.train.rotation.y = tr.dir > 0 ? 0 : PI; a.flat(tr.x + tr.dir * 3, 0.16, 0, 5, 5, 0, AT.glow, rgb('#FFF3B0'), 0.8); if (run && t - (S.chuT || 0) > 0.13) { S.chuT = t; v.shake(0.1); S.ctx.tone(85, 0.06, 'square'); } }
      if (run && tr.warn) { f = 0.35 + 0.25 * Math.sin(t * 12); g.flat(0, 0.2, 0, 2 * M.R, 2 * C.TRAIN.w, 0, AT.lane, rgb('#FF3D3D'), f); for (i = 0; i < 7; i++) { x = ((t * 6 * tr.dir + i * 4) % 28 + 28) % 28 - 14; if (Math.abs(x) < M.R - 0.8) g.flat(x, 0.21, 0, 1.4, 1.4, tr.dir > 0 ? -PI / 2 : PI / 2, AT.chev, ONE, 0.9); } }
    }

    /* ---- zones ---- */
    var nd = 0, Z = s.Z || NOE;
    for (i = 0; i < Z.length; i++) {
      var zz = Z[i], ty = zz[1], r = zz[4] / 10, life = zz[5], al = clamp(life * 1.5, 0, 1); x = zz[2] / 10; z = zz[3] / 10;
      if (ty === 'feu' || ty === 'brasier') { var hot = ty === 'brasier'; a.flat(x, 0.08, z, r * 2.5, r * 2.5, 0, AT.soft, rgb(hot ? '#E0400F' : '#D9581A'), 0.5 * al); g.flat(x, 0.085, z, r * 2, r * 2, t * 0.3, AT.fin, rgb('#FFD23F'), al); n = hot ? 13 : 9; for (k = 0; k < n; k++) { f = (t * 1.6 + k * 0.37 + zz[0]) % 1; var fa = k * 2.4 + zz[0], fr = r * (0.25 + 0.62 * ((k * 0.61) % 1)); b.bill(x + Math.sin(fa) * fr, 0.4 + f * 0.7, z + Math.cos(fa) * fr, (1 - f * 0.6) * (hot ? 1.05 : 0.85), (1 - f * 0.4) * (hot ? 1.25 : 1), Math.sin(t * 9 + k) * 0.15, AT.flame, rgb(k % 2 ? '#FFB02E' : '#FF6A1F'), al * (1 - f) * 0.9); } }
      else if (ty === 'huile') { g.flat(x, 0.08, z, r * 2.1, r * 2.1, zz[0], AT.puddle, rgb('#B8931A'), 0.72 * al); a.flat(x, 0.085, z, r * 1.8, r * 1.8, t * 0.3, AT.swirl, rgb('#FFE680'), 0.25 * al); }
      else if (ty === 'averse') { g.flat(x, 0.08, z, r * 2, r * 2, 0, AT.disc, rgb('#3A9BE8'), 0.26 * al); g.flat(x, 0.085, z, r * 2, r * 2, 0, AT.ring, rgb('#8FD8FF'), 0.9 * al); for (k = 0; k < 14; k++) { f = (t * 2.2 + k * 0.31) % 1; fa = k * 2.4; fr = r * Math.sqrt((k + 0.5) / 14); b.bill(x + Math.sin(fa) * fr, 3 * (1 - f), z + Math.cos(fa) * fr, 0.22, 0.7, 0, AT.drop, rgb('#A8E0FF'), 0.8 * al); } }
      else if (ty === 'dome' && nd < 3) { var dm = S.dome[nd++]; dm.visible = true; dm.position.set(x, 0, z); dm.scale.setScalar(r * (1 + Math.sin(t * 4) * 0.01)); dm.material.opacity = 0.2 * al; g.flat(x, 0.08, z, r * 2, r * 2, 0, AT.ring, rgb('#7BE0A8'), al); }
      else if (ty === 'aura') { f = 1 - life / 0.8; g.flat(x, 0.09, z, r * 2 * f, r * 2 * f, 0, AT.ring, rgb('#FF8FC2'), 1 - f); }
      else if (ty === 'puits') { g.flat(x, 0.08, z, r * 2, r * 2, 0, AT.disc, rgb('#0E2A55'), 0.4 * al); a.flat(x, 0.085, z, r * 2, r * 2, -t * 5, AT.swirl, rgb('#5FE3E3'), al); a.flat(x, 0.09, z, r * 0.9, r * 0.9, 0, AT.glow, ONE, al); }
      else if (ty === 'goudron') { g.flat(x, 0.08, z, r * 2.1, r * 2.1, zz[0], AT.puddle, rgb('#241A30'), 0.85 * al); g.flat(x, 0.085, z, r * 2, r * 2, 0, AT.fin, rgb('#FF6A1F'), al); }
    }
    for (; nd < 3; nd++) S.dome[nd].visible = false;

    /* ---- attaques annoncées : contour rouge, remplissage qui grandit ---- */
    var X = s.X || NOE;
    for (i = 0; i < X.length; i++) {
      var tl = X[i], left = Math.max(0, tl[7] - el * slow), pr = 1 - left / tl[8], rr = tl[5] / 10, ww = tl[6] / 10, sh = tl[1], cc = rgb(left < 0.35 ? '#FF1F3D' : '#FF6A1F'), bl = left < 0.35 && Math.sin(t * 30) > 0 ? 0.95 : 0.6; x = tl[2] / 10; z = tl[3] / 10;
      if (sh === 0) { g.flat(x, 0.1, z, rr * 2, rr * 2, 0, AT.disc, cc, 0.3); g.flat(x, 0.105, z, rr * 2 * pr, rr * 2 * pr, 0, AT.disc, cc, bl * 0.7); g.flat(x, 0.11, z, rr * 2, rr * 2, 0, AT.ring, ONE, 0.95); }
      else if (sh === 3) { g.flat(x, 0.1, z, rr * 2, rr * 2, 0, AT.crown, cc, 0.25 + 0.45 * pr); g.flat(x, 0.11, z, ww * 2, ww * 2, t, AT.ring, rgb('#2EE6A8'), 1); g.flat(x, 0.105, z, ww * 2, ww * 2, 0, AT.disc, rgb('#2EE6A8'), 0.25); }
      else { var sa = Math.sin(tl[4]), ca = Math.cos(tl[4]); if (sh === 1) { g.flat(x + sa * rr / 2, 0.1, z + ca * rr / 2, ww, rr, tl[4], AT.lane, cc, 0.34); g.flat(x + sa * rr * pr / 2, 0.105, z + ca * rr * pr / 2, ww, rr * pr, tl[4], AT.lane, cc, bl * 0.7); [-1, 1].forEach(function (d) { g.flat(x + sa * rr / 2 + ca * d * ww / 2, 0.11, z + ca * rr / 2 - sa * d * ww / 2, 0.1, rr, tl[4], AT.solid, ONE, 0.9); }); } else { g.flat(x, 0.1, z, rr * 2, rr * 2, tl[4], AT.cone, cc, 0.34); g.flat(x, 0.105, z, rr * 2 * pr, rr * 2 * pr, tl[4], AT.cone, cc, bl * 0.8); } }
    }

    /* ---- créatures ---- */
    for (k = 0; k < S.mob.length; k++) S.mob[k].n = 0;
    var sm = 1 - Math.exp(-dt * 13);
    for (i in S.E) {
      e = S.E[i]; var mo = S.mob[e.k], KD = C.KINDS[e.k], big = e.k > 7, fl2 = e.f; if (mo.n >= mo.max) continue;
      e.t += dt; e.hit = Math.max(0, e.hit - dt); e.x += (e.tx - e.x) * sm; e.z += (e.tz - e.z) * sm;
      var sp = e.vx * e.vx + e.vz * e.vz, ta = sp > 0.0012 ? Math.atan2(e.vx, e.vz) : e.a, da = Math.atan2(Math.sin(ta - e.a), Math.cos(ta - e.a)); e.a += da * Math.min(1, dt * 7);
      var ya = Math.atan2(Math.sin(e.a) , Math.cos(e.a) + 0.75), bob = Math.sin(t * (big ? 5 : 11) + e.ph), stun = fl2 & 16, born = fl2 & 32 ? clamp(e.t / 0.6, 0.05, 1) : 1, sq = stun ? 0 : bob * (big ? 0.035 : 0.09), y = e.k === 2 ? 0.12 + bob * 0.1 : stun ? 0 : Math.abs(bob) * (big ? 0.06 : 0.1), ps = fl2 & 64 && !big ? 1.2 + 0.08 * Math.sin(t * 40) : 1;
      var bx = e.x + (stun ? Math.sin(t * 40 + e.ph) * 0.03 : 0), ss = ps * born, c2 = fl2 & 16 ? rgb('#9BE1FF') : fl2 & 1 ? rgb('#FF8A2E') : fl2 & 8 ? rgb('#FF4FD0') : fl2 & 4 ? rgb('#FFD23F') : fl2 & 2 ? rgb('#4DB8FF') : fl2 & 128 || (big && fl2 & 64) ? rgb('#FF4F5E') : e.k === 7 ? rgb('#FFF3B0') : LAV;
      setInst(mo.b, mo.n, bx, y, e.z, ss * (1 - sq * 0.5), ss * (1 + sq), ss * (1 - sq * 0.5), ya, ONE, e.hit > 0 ? 3.2 : 1); setInst(mo.o, mo.n, bx, y - 0.02, e.z, ss * (1 - sq * 0.5), ss * (1 + sq), ss * (1 - sq * 0.5), ya, e.hit > 0 ? ONE : c2, 1); mo.n++;
      g.flat(e.x, 0.066, e.z, KD.r * 2.7, KD.r * 2.7, 0, AT.shadow, rgb('#0A0A22'), 0.6);
      if (fl2 & 8) b.bill(e.x, (big ? 1.8 : 0.6), e.z, KD.r * 2.6, KD.r * 2.6, t * 1.5, AT.target, rgb('#FF6FE0'), 0.95);
      if (fl2 & 1) { f = (t * 2 + e.ph) % 1; b.bill(e.x, 0.8 * KD.r * 2 + f * 0.6, e.z, 0.6, 0.7, 0, AT.flame, rgb('#FF8A2E'), 1 - f); }
      if (e.k === 7) a.flat(e.x, 0.07, e.z, 3.4, 3.4, t, AT.spark, rgb('#FFD23F'), 0.8);
      if (!big && e.hp < 20 && KD.hp > 45) bar(b, e.x, KD.r * 2 + 0.7, e.z, 1.0, 0.15, e.hp / 20, '#FF6B81');
    }
    for (k = 0; k < S.mob.length; k++) { done(S.mob[k].b, S.mob[k].n); done(S.mob[k].o, S.mob[k].n); }

    /* ---- tirs ---- */
    n = 0; var nm2 = 0;
    for (i in S.sh) {
      e = S.sh[i]; e.at += dt * slow; var px = e.tx + Math.sin(e.a) * e.v * Math.min(e.at, 0.12), pz = e.tz + Math.cos(e.a) * e.v * Math.min(e.at, 0.12); e.x += Math.sin(e.a) * e.v * dt * slow; e.z += Math.cos(e.a) * e.v * dt * slow; e.x += (px - e.x) * Math.min(1, dt * 10); e.z += (pz - e.z) * Math.min(1, dt * 10); c = rgb(SHC[e.k]);
      if (e.k === 4) { if (nm2 < 30) setInst(S.moon, nm2++, e.x, 0.75, e.z, 1.2, 1.2, 1.2, t * 16, c, 1); }
      else if (n < 60) setInst(S.orb, n++, e.x, 0.72, e.z, e.k === 0 ? 0.52 : e.k === 5 ? 0.46 : 0.24, e.k === 0 ? 0.52 : e.k === 5 ? 0.46 : 0.24, e.k === 0 ? 0.52 : e.k === 5 ? 0.46 : 0.72, e.a, e.k === 0 ? ONE : c, 1);
      if (e.k === 0) { b.bill(e.x, 0.72, e.z, 1.0, 1.0, 0, AT.ring, rgb('#FF2F6A'), 1); a.flat(e.x, 0.07, e.z, 1.9, 1.9, 0, AT.glow, rgb('#FF2F6A'), 0.9); } else a.flat(e.x, 0.07, e.z, 1.7, 1.7, 0, AT.glow, c, 0.5);
    }
    done(S.orb, n); done(S.moon, nm2);

    /* ---- bonus au sol ---- */
    (s.I || NOE).forEach(function (o) { var ix = o[2] / 10, iz = o[3] / 10; if (o[4] && Math.sin(t * 14) > 0.3) return; a.flat(ix, 0.07, iz, 2.6, 2.6, 0, AT.glow, ONE, 0.5); b.bill(ix, 0.75 + Math.sin(t * 3.4 + o[0]) * 0.09, iz, 1.05, 1.05, Math.sin(t * 2 + o[0]) * 0.08, o[1], ONE, 1); });

    /* ---- effets courts ---- */
    for (i = S.fx.length - 1; i >= 0; i--) {
      o = S.fx[i]; o.t += dt; f = o.t / o.d; if (f >= 1) { S.fx.splice(i, 1); continue; } c = rgb(o.c); var gr = 1 - (1 - f) * (1 - f);
      if (o.k === 'ring') g.flat(o.x, 0.12, o.z, o.r * gr, o.r * gr, 0, AT.ring, c, 1 - f); else if (o.k === 'glow') a.flat(o.x, 0.12, o.z, o.r, o.r, 0, AT.glow, c, 1 - f); else if (o.k === 'splash') g.flat(o.x, 0.09, o.z, o.r * gr, o.r * gr, 0, AT.puddle, c, 0.8 * (1 - f)); else if (o.k === 'puff') b.bill(o.x, 0.6 + f * 0.5, o.z, o.r * (0.6 + gr * 0.6), o.r * (0.6 + gr * 0.6), 0, AT.bubble, c, 1 - f);
      else if (o.k === 'lane') g.flat(o.x + Math.sin(o.a) * o.r / 2, 0.12, o.z + Math.cos(o.a) * o.r / 2, o.w, o.r, o.a, AT.lane, c, 0.8 * (1 - f)); else a.flat(o.x, 0.12, o.z, o.r * 2, o.r * 2, 0, AT.disc, c, 0.6 * (1 - f));
    }
    arcs(dt); 
    // lucioles d'ambiance
    for (i = 0; i < 16; i++) { f = i * 2.4; r = M.R * Math.sqrt((i + 0.5) / 16) * 0.95; a.bill(Math.sin(f + t * 0.08) * r, 1 + Math.sin(t * 0.9 + i) * 0.5, Math.cos(f + t * 0.08) * r, 0.34, 0.34, 0, AT.glow, rgb(i % 3 ? '#E8FF9A' : '#9BE1FF'), 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7)); }
    g.end(); a.end(); b.end();
    camera(v, dt, meP, cn ? cx / cn : 0, cn ? cz / cn : 0, s); arrows(v, s, meP);
  }
  function bar(b, x, y, z, w, h, f, c) { f = clamp(f, 0, 1); b.bill(x, y, z, w + 0.1, h + 0.1, 0, AT.bar, rgb(INK), 0.95); if (f > 0.02) b.bill(x - w * (1 - f) / 2, y, z, w * f, h, 0, AT.solid, rgb(c), 1); }
  // éclairs : rubans brisés face caméra
  function arcs(dt) {
    var P = S.arcP, n = 0, e = S.view.camera.matrixWorld.elements, max = P.length - 54;
    for (var i = S.arcs.length - 1; i >= 0; i--) {
      var q = S.arcs[i]; q.t += dt; if (q.t > 0.2) { S.arcs.splice(i, 1); continue; } var L = q.p;
      for (var j = 0; j + 3 < L.length; j += 2) {
        var x0 = L[j], z0 = L[j + 1], x1 = L[j + 2], z1 = L[j + 3], y0 = q.sky ? 9 : 0.8, y1 = q.sky ? 0.1 : 0.7, px = x0, py = y0, pz = z0, w = (q.sky ? 0.13 : 0.075) * (1 - q.t / 0.26);
        for (var k = 1; k <= 5; k++) {
          var f = k / 5, jt = k < 5 ? (q.sky ? 0.7 : 0.34) : 0, nx = x0 + (x1 - x0) * f + (Math.random() - 0.5) * jt, ny = y0 + (y1 - y0) * f + (Math.random() - 0.5) * jt, nz = z0 + (z1 - z0) * f + (Math.random() - 0.5) * jt; if (n > max) break;
          var dr = (nx - px) * e[0] + (nz - pz) * e[2], du = (nx - px) * e[4] + (ny - py) * e[5] + (nz - pz) * e[6], l = Math.sqrt(dr * dr + du * du) || 1, ox = -du / l * w, ou = dr / l * w, ax = e[0] * ox + e[4] * ou, ay = e[5] * ou, az = e[2] * ox + e[6] * ou;
          P[n++] = px - ax; P[n++] = py - ay; P[n++] = pz - az; P[n++] = nx - ax; P[n++] = ny - ay; P[n++] = nz - az; P[n++] = nx + ax; P[n++] = ny + ay; P[n++] = nz + az; P[n++] = px - ax; P[n++] = py - ay; P[n++] = pz - az; P[n++] = nx + ax; P[n++] = ny + ay; P[n++] = nz + az; P[n++] = px + ax; P[n++] = py + ay; P[n++] = pz + az; px = nx; py = ny; pz = nz;
        }
      }
    }
    S.arcL.visible = n > 0; S.arcL.geometry.setDrawRange(0, n / 3); S.arcL.geometry.attributes.position.needsUpdate = true;
  }
  function camera(v, dt, me, gx, gz, s) {
    var cam = v.camera, M = S.M, tn = Math.tan(17 * PI / 180), as = v.w / v.h, el = (v.portrait ? 60 : 56) * PI / 180, boss = s.B && C.KINDS[s.B[0]].boss ? 1.08 : 1;
    if (cam.fov !== 34) { cam.fov = 34; cam.updateProjectionMatrix(); }
    var small = Math.min(v.w, v.h), half = small > 600 ? 9 : 7, d = Math.max(half / (tn * as), (small > 600 ? 8.2 : 6.4) / tn) * boss, x = me ? me.x : gx, z = me ? me.z : gz;
    if (s.ph === 'choix') { x = Math.sin(v.time * 0.15) * 3; z = 0; } else if (s.ph === 'end') { d *= 0.9; }
    var hw = d * tn * as, hh = d * tn / Math.sin(el), lx = Math.max(0, M.R + 1.6 - hw), up = v.portrait ? 0.62 : 0.75, lz = Math.max(0.6, M.R + 1.8 - hh * up); x = clamp(x, -lx, lx); z = clamp(z, -lz, lz) + (v.portrait ? hh * 0.06 : 0.3);
    if (!S.cam) S.cam = { x: x, z: z, d: d }; var k = 1 - Math.exp(-dt * 6), c = S.cam; c.x += (x - c.x) * k; c.z += (z - c.z) * k; c.d += (d - c.d) * Math.min(1, dt * 2.5);
    v.cam.look.set(c.x, 0, c.z); v.cam.pos.set(c.x, Math.sin(el) * c.d, c.z + Math.cos(el) * c.d); v.cam.init = true; v.scene.fog.near = c.d + 14; v.scene.fog.far = c.d + 80;
  }
  // flèches de bord d'écran : relais en détresse et amis à terre
  function arrows(v, s, me) {
    var n = 0, i, p = S.tv, W2 = v.w, H2 = v.h, top = 112, bot = v.portrait ? 200 : 64;
    function add(x, y, z, cls, html) {
      if (n >= S.arrows.length) return; p.set(x, y, z).project(v.camera); var sx = (p.x + 1) / 2 * W2, sy = (1 - p.y) / 2 * H2, m = 26; if (sx > 8 && sx < W2 - 8 && sy > top - 40 && sy < H2 - 10) return;
      var ax = clamp(sx, m, W2 - m), ay = clamp(sy, top, H2 - bot), a = Math.atan2(sy - ay, sx - ax), e = S.arrows[n++]; e.style.display = ''; e.style.transform = 'translate(' + ax.toFixed(1) + 'px,' + ay.toFixed(1) + 'px)'; if (e._c !== cls) { e._c = cls; e.className = 'rl-a ' + cls; } e.firstChild.style.transform = 'rotate(' + a.toFixed(2) + 'rad)'; setH(e.lastChild, html);
    }
    if (s.ph === 'run') {
      s.P.forEach(function (e) { if (e[0] !== S.ctx.me && e[8] & 1) add(e[3], 0.5, e[4], 'sos', S.ctx.avatar(e[0], 26)); });
      if (s.R) for (i = 0; i < S.M.rel.length; i++) if (!(s.R[i * 2 + 1] & 1) || s.R[i * 2] < 55 || s.R[i * 2 + 1] & 2) add(S.M.rel[i].x, 1, S.M.rel[i].z, s.R[i * 2 + 1] & 1 ? 'feu' : 'noir', svg('lanterne'));
    }
    for (; n < S.arrows.length; n++) S.arrows[n].style.display = 'none';
  }
  function unmount() {
    if (!S) return; global.removeEventListener('keydown', S.key);
    ['rl-choix', 'rl-fini', 'rl-choisit'].forEach(function (c) { S.el.classList.remove(c); S.el['_' + c] = false; });
    S.ctl.dispose(); S.hud.dispose(); S.h.dispose(); if (S.ui.parentNode) S.ui.parentNode.removeChild(S.ui); S = null;
  }
  global.RelaisView = { _s: function () { return S; }, mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
