/* Pirates ! — affichage (three.js via Party3D). Rien n'est exécuté au chargement.
 * Mer animée aux couleurs du thème, bateaux à la couleur du joueur (le butin s'empile sur le pont), ports, galion, tourbillon, kraken. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', OR = '#FFC928', PI = Math.PI, ECH = 1.25, S = null;
  var MER = { noel: '#1F5488', printemps: '#1A6A9C', foret: '#17625F', plage: '#0F63A0', halloween: '#372A78', espace: '#1F2768' };
  function C() { return global.PiratesCore; }
  function P3() { return global.Party3D; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var K = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function sv(x) { return '<svg viewBox="0 0 48 48" aria-hidden="true">' + x + '</svg>'; }
  var IC = {
    coffre: sv('<path d="M6 22 Q6 9 18 9 H30 Q42 9 42 22 Z" fill="#B5713A" ' + K + '/><path d="M6 22 H42 V40 H6 Z" fill="#8D5328" ' + K + '/><rect x="19" y="18" width="10" height="11" rx="2" fill="#FFC928" ' + K + '/>'),
    port: sv('<path d="M10 42 V6" ' + K + '/><path d="M10 7 H38 L31 15 L38 23 H10 Z" fill="#2EE6A8" ' + K + '/><path d="M4 42 H28" ' + K + '/>'),
    trou: sv('<path d="M5 24 H43 L37 40 H11 Z" fill="#B5713A" ' + K + '/><path d="M24 20 V5 L37 18 Z" fill="#fff" ' + K + '/><path d="M20 28 L25 31 L22 36" fill="none" ' + K + '/>'),
    vent: sv('<path d="M4 17 H29 Q37 17 37 11 Q37 5 31 6 M4 26 H38 Q45 26 44 33 Q42 39 36 36 M4 35 H22" fill="none" ' + K + '/>'),
    canons: sv('<rect x="6" y="10" width="28" height="10" rx="4" fill="#5B5870" ' + K + '/><rect x="6" y="27" width="28" height="10" rx="4" fill="#5B5870" ' + K + '/><circle cx="42" cy="15" r="3.5" fill="#1E1A3A"/><circle cx="42" cy="32" r="3.5" fill="#1E1A3A"/>'),
    coque: sv('<path d="M24 4 L41 10 V24 Q41 38 24 45 Q7 38 7 24 V10 Z" fill="#8FA3C4" ' + K + '/><path d="M24 12 V36 M14 22 H34" ' + K + '/>')
  };
  var B_COL = { vent: '#2F8FE0', canons: '#C4304A', coque: '#6F83A8' };

  /* ------------------------------ montage ------------------------------ */
  function mount(el, ctx) {
    S = { el: el, ctx: ctx, ip: P3().interp({ delay: 0.1, jump: 3 }), snap: null, by: {}, lastEv: null, map: '', world: null, t: null };
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'act', label: 'Éperon' }], onButton: function (id, d) {
      var me = S && S.snap && S.by[ctx.me]; if (!d || !me || S.snap.ph !== 'run' || ctx.spectating) return;
      if (me[7] > 0 || !me[4]) ctx.sfx('error'); else ctx.vibrate(12);
    } });
    var x = document.createElement('div'); x.className = 'pir';
    x.innerHTML = '<div class="pir-ban hide"><i></i><span></span></div><div class="pir-pw hide"><i></i><b></b></div><div class="pir-x2 hide">Trésors doublés</div>' +
      '<div class="pir-card hide"><small></small><h3></h3><p></p></div><div class="pir-inter hide"><h4></h4><div></div></div>';
    el.appendChild(x); S.x = x;
  }
  function $(c) { return S.x.querySelector(c); }
  function monde(id, n) {
    if (S.h) S.h.dispose();
    S.map = id; S.n = n; S.world = null; S.cam = null; S.ip.reset(); S.t = C().terrain(id, n);
    var h = S.h = P3().create(S.el, S.ctx, { frame: frame, fog: [40, 120] });
    h.then(function (v) { if (v && S && S.h === h) decor(v, S.t); });
  }
  function onde(x, z, t) { // hauteur de l'eau ; un creux au milieu du tourbillon
    var y = 0.09 * Math.sin(x * 0.9 + t * 1.3) + 0.06 * Math.sin(z * 1.3 - t * 1.1 + x * 0.4), q = S.t && S.t.tour;
    if (q) { var d = Math.sqrt((x - q[0]) * (x - q[0]) + (z - q[1]) * (z - q[1])) / q[2]; if (d < 1) y = y * d - 1.9 * (1 - d) * (1 - d); }
    return y;
  }

  /* ------------------------------ objets ------------------------------ */
  function plein(T, col, o) { return new T.MeshBasicMaterial(Object.assign({ color: new T.Color(col) }, o || {})); }
  function eau(T, col, op) { return plein(T, col, { transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide }); }
  // coque : sections [z, demi-largeur haut, demi-largeur bas, haut, bas]
  var SEC = [[-1.02, 0.36, 0.26, 0.66, -0.2], [-0.6, 0.47, 0.33, 0.5, -0.24], [0, 0.5, 0.36, 0.42, -0.26], [0.52, 0.4, 0.25, 0.48, -0.24], [0.88, 0.2, 0.08, 0.6, -0.16], [1.12, 0.02, 0.01, 0.72, 0.1]];
  function coqueGeo(T, creux) {
    var p = []; function tri(a, b, c) { p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); } function quad(a, b, c, d) { tri(a, b, c); tri(a, c, d); }
    for (var i = 0; i < SEC.length - 1; i++) {
      var a = SEC[i], b = SEC[i + 1], f = creux;
      if (!f) { quad([b[1], b[3], b[0]], [b[2], b[4], b[0]], [a[2], a[4], a[0]], [a[1], a[3], a[0]]); quad([-a[1], a[3], a[0]], [-a[2], a[4], a[0]], [-b[2], b[4], b[0]], [-b[1], b[3], b[0]]); }
      else quad([-a[1] * 0.93, a[3] - 0.1, a[0]], [-b[1] * 0.93, b[3] - 0.1, b[0]], [b[1] * 0.93, b[3] - 0.1, b[0]], [a[1] * 0.93, a[3] - 0.1, a[0]]);
    }
    if (!creux) { var s = SEC[0]; quad([s[1], s[3], s[0]], [s[2], s[4], s[0]], [-s[2], s[4], s[0]], [-s[1], s[3], s[0]]); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return g;
  }
  function voile(v, l, h, col, motif) {
    var T = v.THREE, g = new T.PlaneGeometry(l, h, 6, 4), p = g.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i) / l * 2, y = p.getY(i) / h * 2; p.setZ(i, 0.24 * (1 - x * x) * (1 - y * y * 0.7)); } g.computeVertexNormals();
    var tx = v.canvasTex(128, 96, function (c) {
      c.fillStyle = '#E9E0CC'; c.fillRect(0, 0, 128, 96); c.fillStyle = col; if (motif) { c.fillRect(0, 0, 128, 16); c.fillRect(0, 80, 128, 16); c.fillStyle = INK; c.beginPath(); c.arc(64, 44, 17, 0, 7); c.fill(); c.fillRect(54, 54, 20, 14); c.fillStyle = '#E9E0CC'; c.beginPath(); c.arc(57, 43, 4.5, 0, 7); c.arc(71, 43, 4.5, 0, 7); c.fill(); c.fillRect(60, 60, 2, 8); c.fillRect(66, 60, 2, 8); }
      else for (var k = 0; k < 3; k++) c.fillRect(k * 48, 0, 24, 96);
    });
    return new T.Mesh(g, new T.MeshLambertMaterial({ map: tx, side: T.DoubleSide }));
  }
  function coffre(v, or) {
    var w = S.world, k = or ? 'or' : 'bois'; if (!w.cof[k]) { var M = v.merger(), a = or ? '#E0A00E' : '#9A5C2C', b = or ? '#B07A08' : '#74421C', c = or ? '#C4203F' : '#D9A521'; M.add(v.geo.box, v.m4(0, 0.17, 0, 0.62, 0.34, 0.42), a, b); M.add(v.geo.cyl10, v.m4(0, 0.34, 0, 0.42, 0.62, 0.34, 0, 0, PI / 2), a, b); [-0.2, 0.2].forEach(function (x) { M.add(v.geo.box, v.m4(x, 0.27, 0, 0.07, 0.54, 0.46), c); }); M.add(v.geo.box, v.m4(0, 0.33, 0.22, 0.14, 0.16, 0.06), or ? '#FFF0A8' : OR); if (or) M.add(v.geo.octa, v.m4(0, 0.62, 0, 0.26, 0.3, 0.26), '#E0284F'); w.cof[k] = M.mesh(); }
    return w.cof[k].clone();
  }
  function bateau(v, col, gros) { // gros = galion
    var T = v.THREE, g = new T.Group(), M = v.merger(), bois = '#A66F3C', bois2 = '#6E4522', c2 = P3().shade(col, -0.18);
    g.pont = new T.Group(); g.add(g.pont);
    M.add(coqueGeo(T, false), v.m4(0, 0, 0), col, col); M.add(coqueGeo(T, true), v.m4(0, 0, 0), bois, bois);
    M.add(coqueGeo(T, false), v.m4(0, -0.12, 0, 1.05, 0.62, 1.02), bois2, bois2);
    M.add(v.geo.box, v.m4(0, 0.62, -0.78, 0.66, 0.3, 0.44), bois, c2); M.add(v.geo.box, v.m4(0, 0.78, -0.78, 0.74, 0.06, 0.52), bois, bois2);
    M.add(v.geo.cyl6, v.m4(0, 0.84, 1.18, 0.035, 0.7, 0.035, PI / 2 - 0.4, 0, 0), bois2);
    [-1, 1].forEach(function (s) { (gros ? [-0.35, 0, 0.35] : [-0.22, 0.24]).forEach(function (z) { M.add(v.geo.cyl10, v.m4(s * 0.52, 0.36, z, 0.15, 0.3, 0.15, 0, 0, PI / 2), '#2B2840'); }); });
    var mats = gros ? [[-0.42, 1.5], [0.1, 1.8], [0.6, 1.4]] : [[0.3, 1.55]];
    g.voiles = []; mats.forEach(function (m, i) {
      M.add(v.geo.cyl6, v.m4(0, 0.35 + m[1] / 2, m[0], 0.045, m[1], 0.045), bois2); M.add(v.geo.box, v.m4(0, m[1] + 0.12, m[0], gros ? 1.1 : 1.16, 0.06, 0.06), bois2);
      var s = voile(v, gros ? 1 : 1.08, m[1] * 0.56, col, gros ? i === 1 : true); s.position.set(0, m[1] * 0.8 - 0.02, m[0] + 0.05); g.pont.add(s); g.voiles.push(s);
    });
    var top = mats[gros ? 1 : 0]; var fa = new T.Mesh(new T.PlaneGeometry(0.42, 0.24, 4, 1).translate(0.21, 0, 0), new T.MeshLambertMaterial({ color: new T.Color(gros ? OR : col), side: T.DoubleSide })); fa.position.set(0, 0.35 + top[1] + 0.1, top[0]); M.add(v.geo.cyl6, v.m4(0, 0.35 + top[1], top[0], 0.03, 0.5, 0.03), bois2); g.pont.add(fa); g.fanion = fa;
    g.pont.add(M.mesh()); return g;
  }
  function coeurs(v, n) { // trois planches de coque au-dessus du bateau
    var w = S.world; if (!w.pv[n]) { var tx = v.canvasTex(128, 40, function (c) { for (var i = 0; i < 3; i++) { c.lineWidth = 6; c.strokeStyle = INK; c.fillStyle = i < n ? (n === 1 ? '#FF4F5E' : '#5CE08A') : 'rgba(30,26,58,.55)'; c.beginPath(); c.rect(7 + i * 39, 8, 34, 22); c.fill(); c.stroke(); } }); w.pv[n] = new v.THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false }); }
    return w.pv[n];
  }

  /* ------------------------------ décor ------------------------------ */
  function sable(M, v, x, z, r, h, vert) { var c = '#C4A462', d = '#9C7D45'; M.add(v.geo.cyl24, v.m4(x, h * 0.25 - 0.3, z, r * 1.12, h * 0.5 + 0.6, r * 1.12), c, d); if (vert) { M.add(v.geo.cyl10, v.m4(x, h * 0.62, z, r * 1.55, h * 0.45, r * 1.55), vert, P3().shade(vert, -0.25)); } }
  function decor(v, t) {
    var T = v.THREE, id = v.theme ? v.theme.id : 'plage', w = S.world = { v: v, b: {}, cof: {}, pv: {}, tr: {}, sa: {}, bon: {}, te: {}, fl: [], ports: [] }, P = v.palette, M = v.merger(), i, R = P3().rng(77);
    var mc = MER[id] || MER.plage, vert = { noel: '#9DB8DC', halloween: '#4C3D66', espace: '#777CA8', foret: '#4E7F36', plage: '#4C8A38' }[id] || '#4A9039', deco = (v.theme.deco || ['rocher']).slice(0, 3);
    // la mer : une nappe facettée qui ondule, puis un grand fond plat
    var LX = t.X * 2 + 22, LZ = t.Z * 2 + 22, nx = v.mobile ? 34 : 46, nz = v.mobile ? 28 : 38, g = new T.PlaneGeometry(LX, LZ, nx, nz).rotateX(-PI / 2);
    w.mer = new T.Mesh(g, new T.MeshPhongMaterial({ color: new T.Color(mc), flatShading: true, shininess: 40, specular: new T.Color('#274A66') })); w.mer.frustumCulled = false; v.add(w.mer);
    var fond = new T.Mesh(new T.RingGeometry(Math.min(LX, LZ) * 0.49, 260, 40, 1).rotateX(-PI / 2), new T.MeshLambertMaterial({ color: new T.Color(P3().shade(mc, -0.08)) })); fond.position.y = -0.25; v.add(fond);
    // écume autour des obstacles et bord de la zone de jeu (bouées)
    var ec = v.merger(), an = new T.RingGeometry(0.86, 1, 26).rotateX(-PI / 2); t.o.forEach(function (q) { ec.add(an, v.m4(q[0], 0.19, q[1], q[2] * 1.32, 1, q[2] * 1.32), '#FFFFFF'); });
    w.ecume = new T.Mesh(ec.geometry(), eau(T, '#FFFFFF', 0.55)); v.add(w.ecume);
    var nb = Math.round((t.X + t.Z) * 1.7); for (i = 0; i < nb; i++) { var a = i / nb * 2 * PI, bx = Math.cos(a) * (t.X + 0.9), bz = Math.sin(a) * (t.Z + 0.9); if (t.p.some(function (q) { return Math.sqrt((q[0] - bx) * (q[0] - bx) + (q[1] - bz) * (q[1] - bz)) < 3.4; })) continue; M.add(v.geo.sph, v.m4(bx, 0.1, bz, 0.5), i % 2 ? '#D8413F' : '#E9E0CC'); M.add(v.geo.cyl6, v.m4(bx, 0.4, bz, 0.04, 0.4, 0.04), INK); }
    t.o.forEach(function (q, n) {
      var x = q[0], z = q[1], r = q[2], k;
      if (q[3] === 'ile') { sable(M, v, x, z, r, 0.7, vert); for (k = 0; k < 3; k++) { var a = k * 2.1 + n; v.deco(deco[(k + n) % deco.length], x + Math.sin(a) * r * 0.42, 0.55, z + Math.cos(a) * r * 0.42, 0.75 + r * 0.2); } }
      else if (q[3] === 'roc') { for (k = 0; k < 4; k++) { var b = k * 1.7 + n, s = r * (k ? 0.95 : 1.5); M.add(v.geo.dode, v.m4(x + (k ? Math.sin(b) * r * 0.55 : 0), k ? 0.15 : 0.45, z + (k ? Math.cos(b) * r * 0.55 : 0), s, s * (k ? 0.8 : 1.3), s, b, b * 2, 0), k % 2 ? '#6A6780' : '#7B7893', '#504D66'); } }
      else if (q[3] === 'epave') { M.add(coqueGeo(T, false), v.m4(x, 0.15, z, r * 1.5, r * 1.6, r * 1.15, 0.35, n ? 0.6 : 2.4, 0.3), '#7A5636', '#5C3F26'); M.add(coqueGeo(T, true), v.m4(x, 0.15, z, r * 1.5, r * 1.6, r * 1.15, 0.35, n ? 0.6 : 2.4, 0.3), '#8D6844'); M.add(v.geo.cyl6, v.m4(x, 1.2, z, 0.09, 2.6, 0.09, 0.5, 0, 0.35), '#5C3F26'); M.add(v.geo.box, v.m4(x - 0.4, 1.9, z + 0.4, 1, 0.08, 0.08, 0, 0.6, 0.35), '#5C3F26'); }
      else { sable(M, v, x, z, r, 0.5, null); M.add(v.geo.cyl24, v.m4(x, 0.7, z, r * 0.98, 0.9, r * 0.98), '#6B4A44', '#4C3431'); M.add(v.geo.cone6, v.m4(x, 1.7, z, r * 0.92, 2.6, r * 0.92), '#7A544C', '#573B37'); M.add(v.geo.cyl10, v.m4(x, 2.55, z, r * 0.62, 0.7, r * 0.62), '#573B37', '#573B37'); M.add(v.geo.cyl10, v.m4(x, 2.92, z, r * 0.5, 0.06, r * 0.5), '#FF7A1A'); for (k = 0; k < 4; k++) { var c = k * 1.6 + 0.4; M.add(v.geo.box, v.m4(x + Math.sin(c) * r * 0.38, 1.9, z + Math.cos(c) * r * 0.38, 0.16, 1.3, 0.1, 0.62 * Math.cos(c), 0, -0.62 * Math.sin(c)), '#FF7A1A'); } w.volcan = [x, z]; }
    });
    // ports
    t.p.forEach(function (q, n) {
      var pid = (S.snap ? S.snap.P : []).filter(function (e) { return e[11] === n; }).map(function (e) { return e[0]; })[0], col = pid ? couleur(pid) : '#8A8798', x = q[0] + Math.sin(q[2]) * 3.7, z = q[1] + Math.cos(q[2]) * 3.7, m = v.merger(), cx = Math.cos(q[2]), sx = Math.sin(q[2]);
      function L(a, b) { return [x + cx * a + sx * b, z - sx * a + cx * b]; } // a : le long du rivage, b : vers le large (extérieur)
      sable(m, v, x, z, 1.75, 0.6, vert);
      var h = L(0.75, 0.55); m.add(v.geo.box, v.m4(h[0], 1.1, h[1], 0.95, 0.8, 0.85, 0, q[2], 0), '#C9A878', '#A88858'); m.add(v.geo.cone6, v.m4(h[0], 1.85, h[1], 0.95, 0.8, 0.95, 0, q[2], 0), col, P3().shade(col, -0.15)); var po = L(0.75, 0.12); m.add(v.geo.box, v.m4(po[0], 0.95, po[1], 0.28, 0.5, 0.08, 0, q[2], 0), INK);
      for (var k = 0; k < 5; k++) { var u = L(0, -1.7 - k * 0.36); m.add(v.geo.box, v.m4(u[0], 0.3, u[1], 0.85, 0.08, 0.3, 0, q[2], 0), k % 2 ? '#A8703F' : '#8D5A30', '#5E3A1E'); if (k % 2 === 0) [-0.45, 0.45].forEach(function (d) { var y = L(d, -1.7 - k * 0.36); m.add(v.geo.cyl6, v.m4(y[0], 0.2, y[1], 0.06, 0.7, 0.06), '#5E3A1E'); }); }
      var d = L(-0.95, 0.5); m.add(v.geo.cyl6, v.m4(d[0], 1.9, d[1], 0.06, 2.6, 0.06), '#5E3A1E'); v.add(m.mesh());
      var f = new T.Mesh(new T.PlaneGeometry(1.25, 0.75, 6, 1).translate(0.62, 0, 0), new T.MeshLambertMaterial({ color: new T.Color(col), side: T.DoubleSide })); f.position.set(d[0], 2.8, d[1]); v.add(f);
      v.deco(deco[n % deco.length], L(-0.6, -0.2)[0], 0.55, L(-0.6, -0.2)[1], 0.7);
      var Rr = C().PORT_R, z1 = new T.Mesh(new T.CircleGeometry(Rr, 40).rotateX(-PI / 2), eau(T, col, 0.32)), z2 = new T.Mesh(new T.RingGeometry(Rr - 0.13, Rr, 48).rotateX(-PI / 2), eau(T, '#FFFFFF', 0.85)); z1.position.set(q[0], 0.19, q[1]); z2.position.set(q[0], 0.21, q[1]); v.add(z1); v.add(z2);
      var pi = new T.Group(), pos = L(0, 0.1); pi.position.set(pos[0], 0.8, pos[1]); pi.rotation.y = q[2]; v.add(pi); w.ports.push({ pid: pid, f: f, pi: pi, n: -1, z: z1, r: z2 });
      if (pid) { var la = v.label(pid === S.ctx.me && !S.ctx.spectating ? 'Ton port' : nom(pid), { size: pid === S.ctx.me ? 0.62 : 0.5, color: pid === S.ctx.me ? OR : '#FFFFFF' }); la.position.set(x, 3.7, z); v.add(la); }
    });
    v.add(M.mesh());
    v.decorRing(t.X + 7, 22, { far: true, spread: 8, y: 2.1, skip: function (x, z) { return Math.abs(x) < t.X + 6 && Math.abs(z) < t.Z + 7; } });
    if (t.tour) { // spirale qui tourne et suit le creux
      var tq = t.tour, tx = v.canvasTex(512, 512, function (c) { c.translate(256, 256); for (var k = 0; k < 7; k++) { c.rotate(2 * PI / 7); c.beginPath(); for (var j = 0; j <= 40; j++) { var r = 12 + j / 40 * 240, a = -j / 40 * 3.4; c[j ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } for (j = 40; j >= 0; j--) { r = 12 + j / 40 * 240; a = -j / 40 * 3.4 + 0.3; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fillStyle = 'rgba(255,255,255,' + (k % 2 ? 0.75 : 0.45) + ')'; c.fill(); } var gr = c.createRadialGradient(0, 0, 8, 0, 0, 90); gr.addColorStop(0, 'rgba(10,16,50,.95)'); gr.addColorStop(1, 'rgba(10,16,50,0)'); c.fillStyle = gr; c.fillRect(-256, -256, 512, 512); });
      var sg = new T.RingGeometry(0.01, tq[2], 48, 14).rotateX(-PI / 2), sp = sg.attributes.position; for (i = 0; i < sp.count; i++) { var dd = Math.sqrt(sp.getX(i) * sp.getX(i) + sp.getZ(i) * sp.getZ(i)) / tq[2]; sp.setY(i, 0.13 - 1.9 * (1 - dd) * (1 - dd)); }
      w.tour = new T.Mesh(sg, new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0.8 })); w.tour.position.set(tq[0], 0, tq[1]); v.add(w.tour);
    }
    if (t.flux) { // chevrons portés par le courant
      var sh = new T.Shape(); sh.moveTo(-0.5, -0.3); sh.lineTo(0, 0.12); sh.lineTo(0.5, -0.3); sh.lineTo(0.5, 0.02); sh.lineTo(0, 0.44); sh.lineTo(-0.5, 0.02); sh.closePath(); var cg = new T.ShapeGeometry(sh).rotateX(PI / 2), cm = eau(T, '#FFFFFF', 0.5);
      for (i = 0; i < 30; i++) { var ch = new T.Mesh(cg, cm); ch.k = i / 30; ch.q = t.flux[0] + (t.flux[1] - t.flux[0]) * (0.3 + 0.4 * (i % 3) / 2); v.add(ch); w.fl.push(ch); }
    }
    // sous mon bateau : champ de tir des deux bords, flèche vers le port
    w.tir = new T.Group(); [1, -1].forEach(function (s, k) { var a = s > 0 ? 0 : PI, m = new T.Mesh(new T.RingGeometry(1, C().PORTEE, 22, 1, a - C().ARC, C().ARC * 2).rotateX(-PI / 2), eau(T, '#FFFFFF', 0.2)); m.position.y = 0.2; w.tir.add(m); w.tir[k] = m; }); v.add(w.tir);
    var fs = new T.Shape(); fs.moveTo(0, 0.7); fs.lineTo(0.5, -0.2); fs.lineTo(0, 0.02); fs.lineTo(-0.5, -0.2); fs.closePath();
    w.fleche = new T.Group(); [[INK, 1.4, 0], [OR, 1, 0.01]].forEach(function (q) { var m = new T.Mesh(new T.ShapeGeometry(fs).rotateX(PI / 2), plein(T, q[0], { side: T.DoubleSide, depthTest: false, transparent: true })); m.scale.setScalar(q[1]); m.position.y = q[2]; m.position.z = q[1] > 1 ? -0.07 : 0; m.renderOrder = 8 + q[2] * 100; w.fleche.add(m); }); v.add(w.fleche);
    w.gal = bateau(v, '#7C2F4E', true); w.gal.scale.set(2.1, 1.7, 2.35); w.gal.visible = false; v.add(w.gal);
    w.sens = null;
  }
  function cible() {
    var me = S.ip.get(S.ctx.me), t = S.t, e = S.by[S.ctx.me]; if (!t) return S.cam; if (!me || !e) return S.cam || { x: 0, z: 0 };
    S.cam = S.cam || { x: 0, z: 0 }; if (!e[4]) { var q = t.p[e[11]]; S.cam.x = q[0]; S.cam.z = q[1]; } else { S.cam.x = me.x + Math.sin(me.a) * 0.9; S.cam.z = me.z + Math.cos(me.a) * 0.9; }
    var po = S.world && S.world.sens, mx = po ? t.X - 3 : t.X - 7, mz = po ? t.Z - 5 : t.Z - 2.5; S.cam.x = P3().clamp(S.cam.x, -mx, mx); S.cam.z = P3().clamp(S.cam.z, -mz, mz); return S.cam;
  }

  /* ------------------------------ chaque image ------------------------------ */
  function frame(dt, v) {
    var w = S && S.world, s = S && S.snap; if (!w || !s || w.v !== v) return;
    var T = v.THREE, t = v.time, tr = S.t, moi = S.ctx.me, keep = {}, i, me = S.by[moi];
    if (w.sens !== v.portrait) { w.sens = v.portrait; v.arenaCam(0, 0, me ? (v.portrait ? 6.6 : 7) : tr.X + 2, { tilt: 55, top: 0.1, bottom: 0.1, follow: cible, followAmt: 1, lerp: 5 }); }
    var p = w.mer.geometry.attributes.position; for (i = 0; i < p.count; i++) p.setY(i, onde(p.getX(i), p.getZ(i), t)); p.needsUpdate = true;
    w.ecume.material.opacity = 0.42 + Math.sin(t * 2) * 0.14; if (w.tour) w.tour.rotation.y = t * 1.5;
    w.fl.forEach(function (c) { var a = -(c.k * 2 * PI + S.ip.now() * 0.24), x = Math.cos(a) * c.q * tr.X, z = Math.sin(a) * c.q * tr.Z, f = C().courant(tr, x, z); c.position.set(x, 0.17, z); c.rotation.y = Math.atan2(f[0], f[1]); });
    if (w.volcan && Math.random() < dt * 5) v.dust(w.volcan[0], 3, w.volcan[1], { count: 1, color: Math.random() < 0.4 ? '#FF9A3C' : '#6D6478', size: 0.7, speed: 0.5 });
    s.P.forEach(function (e) {
      var pid = e[0], o = S.ip.get(pid), b = w.b[pid]; keep[pid] = 1; if (!o) return;
      if (!b) { b = w.b[pid] = bateau(v, couleur(pid)); b.sac = [[-0.2, -0.22], [0.2, -0.22], [-0.17, 0.62], [0.17, 0.62]].map(function (q, k) { var c1 = coffre(v, false), c2 = coffre(v, true), g = new T.Group(); g.add(c1); g.add(c2); g.c = [c1, c2]; g.position.set(q[0], k < 2 ? 0.34 : 0.4, q[1]); g.scale.setScalar(0.62); b.pont.add(g); return g; }); b.h = new T.Sprite(coeurs(v, 3)); b.h.renderOrder = 11; b.h.scale.set(1.35, 0.42, 1); v.add(b.h); b.pr = v.label('PRIME', { size: 0.42, color: OR, depthTest: false }); b.pr.renderOrder = 11; v.add(b.pr); b.bu = new T.Mesh(new T.SphereGeometry(1.35, 18, 12), plein(T, '#FFFFFF', { transparent: true, opacity: 0.2, depthWrite: false })); v.add(b.bu); b.coule = 0; b.pl = 0; v.add(b); b.lx = o.x; b.lz = o.z; b.vi = 0; }
      var y = onde(o.x, o.z, t), vit = Math.sqrt((o.x - b.lx) * (o.x - b.lx) + (o.z - b.lz) * (o.z - b.lz)) / Math.max(dt, 0.001), tour = P3().wrapA(o.a - (b.la == null ? o.a : b.la)) / Math.max(dt, 0.001); b.lx = o.x; b.lz = o.z; b.la = o.a; if (vit > 30) vit = 0; b.vi += (vit - b.vi) * Math.min(1, dt * 6); b.ro = (b.ro || 0) + (P3().clamp(tour * 0.09, -0.32, 0.32) - (b.ro || 0)) * Math.min(1, dt * 6);
      if (e[4]) b.coule = 0; else b.coule = Math.min(1, b.coule + dt / 1.1);
      if (e[4] === 3) { b.vol = Math.min(1, (b.vol || 0) + dt / 0.9); y += Math.sin(b.vol * PI) * 3.4; } else b.vol = 0;
      b.scale.setScalar(ECH); b.visible = b.coule < 1; b.position.set(o.x, y - b.coule * 1.7, o.z); b.rotation.y = o.a + (e[4] === 3 ? b.vol * 9 : 0); b.pont.rotation.z = b.ro + Math.sin(t * 1.7 + o.x) * 0.05; b.pont.rotation.x = -Math.min(0.13, b.vi * 0.014) + Math.sin(t * 1.4 + o.z) * 0.04 - b.coule * 0.9;
      b.voiles.forEach(function (f) { f.scale.z = 0.5 + Math.min(1.5, b.vi * 0.2); }); b.fanion.rotation.y = PI / 2 + Math.sin(t * 7) * 0.3;
      var sac = e[6]; b.sac.forEach(function (g, k) { var c = sac[k]; g.visible = !!c; if (c) { g.c[0].visible = c === '1'; g.c[1].visible = c !== '1'; } });
      var sn = Math.sin(o.a), cs = Math.cos(o.a), ax = o.x - sn * 0.95, az = o.z - cs * 0.95, av = v.avatar(pid); av.px = ax; av.pz = az; av.py = y + 0.98;
      v.animAvatar(av, { x: ax, z: az, y: y + 0.98 - b.coule * 1.7, a: b.rotation.y, scale: 0.88, shadow: false, hide: !e[4], air: e[4] === 3, win: s.ph === 'fin' && S.top === pid, arms: e[4] === 2 ? 2.6 : null }, dt);
      if (av.tag) av.tag.position.y = 1.7; if (av.marker) av.marker.position.y = 1.8;
      b.h.material = coeurs(v, e[5]); b.h.visible = !!e[4] && (e[5] < 3 || pid === moi) && s.ph === 'run'; b.h.position.set(ax, y + (pid === moi ? 3.1 : 3), az);
      b.pr.visible = s.pri === pid && !!e[4] && s.ph === 'run'; b.pr.position.set(ax, y + 3.55, az);
      b.bu.visible = !!e[4] && (!!e[10] || e[9] === 'coque') && s.ph === 'run'; b.bu.position.set(o.x, y + 0.5, o.z); b.bu.material.color.set(e[9] === 'coque' ? '#A9C4F5' : '#FFFFFF'); b.bu.material.opacity = 0.16 + Math.sin(t * 9) * 0.05;
      b.pl -= dt * (0.4 + b.vi); if (b.pl <= 0 && b.vi > 1 && e[4] && e[4] !== 3) { b.pl = 0.75; v.dust(o.x - sn * 1.3, y + 0.02, o.z - cs * 1.3, { count: e[4] === 2 ? 4 : 1, color: '#FFFFFF', size: 0.36, speed: 0.7 }); }
      if (e[5] === 1 && e[4] && Math.random() < dt * 9) v.dust(o.x, y + 0.7, o.z, { count: 1, color: '#4B4660', size: 0.5, speed: 0.5 });
    });
    Object.keys(w.b).forEach(function (k) { if (!keep[k]) { var b = w.b[k];[b, b.h, b.pr, b.bu].forEach(function (o) { v.scene.remove(o); }); delete w.b[k]; } }); v.prune(keep);
    // ports : drapeau, tas de trésors, zone
    w.ports.forEach(function (q) { var e = S.by[q.pid], n = e ? Math.min(12, Math.ceil(e[8] / 3)) : 0; q.f.rotation.y = Math.sin(t * 2.2 + q.f.position.x) * 0.35; if (q.n !== n) { while (q.pi.children.length) q.pi.remove(q.pi.children[0]); for (var k = 0; k < n; k++) { var c = coffre(v, k % 4 === 3), et = k < 6 ? 0 : k < 10 ? 1 : 2, j = et ? (et === 1 ? k - 6 : k - 10) : k, la = et === 0 ? 3 : 2; c.scale.setScalar(0.72); c.position.set((j % la - (la - 1) / 2) * 0.5, et * 0.36, (Math.floor(j / la) - 0.5) * -0.36 - 0.4); q.pi.add(c); } q.n = n; } var mien = q.pid === moi, plein1 = mien && me && me[6]; q.z.material.opacity = plein1 ? 0.42 + Math.sin(t * 6) * 0.16 : 0.26; });
    objets(v, w, s, t, dt);
    var mo = me && S.ip.get(moi), jeu = s.ph === 'run' && mo && me[4] > 0 && me[4] !== 3; w.tir.visible = !!jeu; w.fleche.visible = false;
    if (jeu) {
      w.tir.position.set(mo.x, 0, mo.z); w.tir.rotation.y = mo.a; for (i = 0; i < 2; i++) w.tir[i].material.opacity = me[12] & (i + 1) ? 0.24 : 0.06;
      var q = tr.p[me[11]], dx = q[0] - mo.x, dz = q[1] - mo.z, d = Math.sqrt(dx * dx + dz * dz);
      if ((me[6] || me[5] === 1) && d > C().PORT_R) { var a = Math.atan2(dx, dz), l = 1.75 + Math.sin(t * 7) * 0.12; w.fleche.visible = true; w.fleche.position.set(mo.x + Math.sin(a) * l, 0.4, mo.z + Math.cos(a) * l); w.fleche.rotation.y = a; }
    }
  }
  function objets(v, w, s, t, dt) {
    var T = v.THREE, k = {}, now = S.ip.now();
    s.O.forEach(function (o) {
      var i = o[0], q = S.ip.get('t' + i), g = w.tr[i]; k[i] = 1; if (!q) return;
      if (!g) { g = w.tr[i] = new T.Group(); var c = coffre(v, o[3] > 1), r = new T.Mesh(w.rg || (w.rg = new T.RingGeometry(0.62, 0.76, 28).rotateX(-PI / 2)), o[3] > 1 ? (w.ro || (w.ro = eau(T, OR, 0.9))) : (w.rb || (w.rb = eau(T, '#FFFFFF', 0.75)))); c.scale.setScalar(o[3] > 1 ? 1.25 : 1); g.c = c; r.position.y = 0.12; g.add(c); g.add(r); g.n = 0; v.add(g); }
      g.n = Math.min(1, g.n + dt * 4); g.scale.setScalar(g.n); g.position.set(q.x, onde(q.x, q.z, t) + 0.02, q.z); g.c.rotation.set(Math.sin(t * 2 + i) * 0.14, i + t * 0.4, Math.sin(t * 1.6 + i * 2) * 0.14); g.c.position.y = Math.sin(t * 2.4 + i) * 0.05;
    });
    s.B.forEach(function (o) {
      var i = o[0], g = w.tr[i]; k[i] = 1;
      if (!g) { g = w.tr[i] = new T.Group(); var M = v.merger(), c = B_COL[o[3]]; M.add(v.geo.cyl10, v.m4(0, 0.35, 0, 0.62, 0.8, 0.62), c, c); [0.1, 0.6].forEach(function (y) { M.add(v.geo.cyl10, v.m4(0, y, 0, 0.68, 0.08, 0.68), INK); }); g.c = M.mesh(); g.add(g.c); var l = v.label(C().BONUS[o[3]].n, { size: 0.5, color: '#FFFFFF' }); l.position.y = 1.5; g.add(l); var r = new T.Mesh(new T.RingGeometry(0.62, 0.78, 28).rotateX(-PI / 2), eau(T, c, 0.95)); r.position.y = 0.12; g.add(r); g.n = 0; v.add(g); }
      g.n = Math.min(1, g.n + dt * 4); g.scale.setScalar(g.n); g.position.set(o[1], onde(o[1], o[2], t), o[2]); g.c.rotation.set(Math.sin(t * 1.8 + i) * 0.16, t * 0.8, 0);
    });
    Object.keys(w.tr).forEach(function (i) { if (!k[i]) { v.scene.remove(w.tr[i]); delete w.tr[i]; } });
    k = {}; s.S.forEach(function (o) {
      var i = o[0], q = S.ip.get('s' + i), g = w.sa[i]; k[i] = 1; if (!q) return;
      if (!g) { g = w.sa[i] = new T.Group(); var cs = Math.cos(o[3]), sn = Math.sin(o[3]); [-0.42, 0, 0.42].forEach(function (d, j) { var b = new T.Mesh(w.bg || (w.bg = new T.SphereGeometry(0.15, 8, 6)), v.mat('#22203A')); b.position.set(cs * d + sn * (j === 1 ? 0.2 : 0), 0, -sn * d + cs * (j === 1 ? 0.2 : 0)); g.add(b); }); v.add(g); }
      g.position.set(q.x, 0.5 + Math.sin(PI * Math.min(1, q.f)) * 0.45 - Math.max(0, q.f - 0.75) * 1.4, q.z);
    });
    Object.keys(w.sa).forEach(function (i) { if (!k[i]) { v.scene.remove(w.sa[i]); delete w.sa[i]; } });
    var G = s.G && S.ip.get('G'); w.gal.visible = !!G; if (G) { w.gal.position.set(G.x, onde(G.x, G.z, t) + 0.05, G.z); w.gal.rotation.y = s.G[2] * PI / 2; w.gal.pont.rotation.z = Math.sin(t * 1.2) * 0.04; w.gal.fanion.rotation.y = Math.sin(t * 6) * 0.3 + PI / 2; if (s.G[3] < 3 && Math.random() < dt * 14) v.dust(G.x, 1.4, G.z, { count: 1, color: '#4B4660', size: 0.8 }); }
    k = {}; s.K.forEach(function (o) {
      var i = o[0], g = w.te[i], te = o[3] + Math.max(0, Math.min(0.3, now - s.T + 0.1)); k[i] = 1;
      if (!g) {
        g = w.te[i] = new T.Group(); g.position.set(o[1], 0, o[2]); g.d = new T.Mesh(new T.CircleGeometry(1.6, 36).rotateX(-PI / 2), eau(T, '#E0203F', 0.4)); g.r = new T.Mesh(new T.RingGeometry(1.46, 1.6, 40).rotateX(-PI / 2), eau(T, '#FF3B55', 1)); g.d.position.y = 0.16; g.r.position.y = 0.18; g.add(g.d); g.add(g.r);
        var M = v.merger(); for (var j = 0; j < 9; j++) { var u = j / 8; M.add(v.geo.ico1, v.m4(0, 0.2 + j * 0.42, Math.sin(u * 2.4) * 0.8, 1.15 - u * 0.8, 0.75 - u * 0.25, 1.15 - u * 0.8, 0, j, 0), j % 2 ? '#8E3FA8' : '#7A3396', '#5E2578'); if (j < 7) M.add(v.geo.sph, v.m4(0, 0.2 + j * 0.42, Math.sin(u * 2.4) * 0.8 + 0.5 - u * 0.32, 0.3 - u * 0.12, 0.3 - u * 0.12, 0.2), '#F0B8D8'); } g.t = M.mesh(); g.t.rotation.y = i * 1.3; g.add(g.t); v.add(g);
      }
      g.d.scale.setScalar(Math.min(1, te / 1.4)); g.d.visible = g.r.visible = te < 1.5; g.r.material.opacity = 0.6 + Math.sin(t * 18) * 0.4; var up = te < 1.15 ? 0 : te < 1.4 ? (te - 1.15) / 0.25 : te < 1.8 ? 1 : Math.max(0, 1 - (te - 1.8) / 0.45); g.t.visible = up > 0.01; g.t.position.y = -3.8 + up * 3.7; g.t.rotation.x = Math.sin(t * 9) * 0.12 * up;
    });
    Object.keys(w.te).forEach(function (i) { if (!k[i]) { v.scene.remove(w.te[i]); delete w.te[i]; } });
  }

  /* ------------------------------ à chaque message ------------------------------ */
  function nom(p) { return p === S.ctx.me && !S.ctx.spectating ? 'Toi' : (S.ctx.player(p) || { name: '?' }).name; }
  function couleur(p) { return (S.ctx.player(p) || {}).color || '#FFFFFF'; }
  function gerbe(v, x, z, n, h) { v.burst(x, 0.15, z, { color: ['#FFFFFF', '#CFEFFF'], count: n, speed: h, size: 0.15, up: 1.3 }); }
  function evenement(e) {
    var w = S.world, v = w && w.v, k = e[1], x = e[2], z = e[3], p = e[4], X = S.ctx, me = p === X.me && !X.spectating, c = String(e[5]).split(':'), par = c[0] === X.me && !X.spectating;
    var ici = S.cam ? Math.abs(S.cam.x - x) + Math.abs(S.cam.z - z) < 11 : true;
    if (k === 'touche' || k === 'perce') { if (v) { v.burst(x, 0.6, z, { color: ['#A66F3C', '#FFB03A', '#5E3A1E'], count: 16, speed: 5, size: 0.17 }); v.dust(x, 0.6, z, { count: 4, color: '#5B5670' }); if (me) v.shake(0.45); v.flash(p, '#FF4F6D', 0.35); } if (me) { X.sfx('bad'); X.vibrate(60); } else if (par) { X.sfx('ding'); if (v) v.popText(x, 2.2, z, k === 'perce' ? 'Éperonné !' : 'Touché !', '#FFFFFF', { size: 0.7 }); } }
    else if (k === 'coule') {
      if (v) { gerbe(v, x, z, 26, 7); v.burst(x, 0.5, z, { color: ['#A66F3C', couleur(p), '#FFB03A'], count: 26, speed: 6, size: 0.2 }); v.popText(x, 2.4, z, c[1] ? 'Prime !' : 'Coulé !', c[1] ? OR : '#FF6B81'); if (me || par) v.shake(0.5); }
      if (me) { X.sfx('bad'); X.vibrate([90, 40, 120]); S.hud.big(c[0] === 'kraken' ? 'Coulé par le kraken !' : 'Coulé par ' + nom(c[0]) + ' !', 1500, 'bad small'); } else if (par) { X.sfx('win'); X.vibrate([20, 30, 60]); S.hud.big(c[1] ? 'Prime empochable !' : 'Coulé ! Ramasse tout', 1200, 'go'); } else if (ici) X.sfx('whoosh');
    }
    else if (k === 'pare') { if (v) v.burst(x, 0.8, z, { color: ['#FFFFFF', '#A9C4F5'], count: 8, speed: 3, size: 0.12 }); if (me) X.sfx('tap'); }
    else if (k === 'prend') { if (v) v.burst(x, 0.5, z, { color: [OR, '#FFFFFF'], count: e[5] > 1 ? 18 : 9, speed: 4, size: 0.13 }); if (me) { X.sfx(e[5] > 1 ? 'win' : 'ding'); X.vibrate(20); if (e[5] > 1) S.hud.big('Trésor en or !', 900, 'small'); } }
    else if (k === 'livre') { if (v) { v.popText(x, 2.6, z, '+' + e[5], couleur(p), { size: 1.2 }); v.confetti(x, 1, z, { count: me ? 24 : 10 }); } if (me) { X.sfx('win'); X.vibrate([20, 30, 40]); } }
    else if (k === 'repare') { if (v) v.burst(x, 0.8, z, { color: ['#5CE08A', '#FFFFFF'], count: 8, speed: 3, size: 0.12 }); if (me) X.sfx('tap'); }
    else if (k === 'eperon') { if (v) gerbe(v, x, z, 8, 4); if (me) X.sfx('whoosh'); }
    else if (k === 'plouf') { if (v) gerbe(v, x, z, 9, 4.2); }
    else if (k === 'mur' || k === 'cogne') { if (v) v.burst(x, 0.5, z, { color: ['#8A87A0', '#D9BD7C'], count: 8, speed: 3, size: 0.14 }); if (me) { X.sfx('error'); X.vibrate(30); } }
    else if (k === 'galion') { S.hud.big('Galion en vue !', 1500, 'go'); S.hud.note('Tire dessus : il perd ses trésors', 2600); X.sfx('fanfare'); }
    else if (k === 'gtouche' || k === 'gcoule') { if (v) { v.burst(x, 1, z, { color: ['#A66F3C', OR, '#FFB03A'], count: k === 'gcoule' ? 40 : 18, speed: 6, size: 0.2 }); if (k === 'gcoule') gerbe(v, x, z, 30, 8); } if (par || me) X.sfx('ding'); if (k === 'gcoule') { S.hud.note('Le galion a coulé !', 1600); X.sfx('win'); } }
    else if (k === 'tent') { if (v) { gerbe(v, x, z, 26, 7); if (ici) v.shake(0.3); } if (ici) X.sfx('whoosh'); }
    else if (k === 'avale') { if (v) gerbe(v, x, z, 14, 5); if (me) { X.sfx('alert'); X.vibrate([40, 30, 40, 30, 80]); S.hud.big('Avalé !', 900, 'bad'); } }
    else if (k === 'crache' || k === 'la') { if (v) gerbe(v, x, z, 14, 5); if (me) X.sfx('go'); }
    else if (k === 'bonus') { if (v) v.burst(x, 0.7, z, { color: [B_COL[e[5]], '#FFFFFF'], count: 16, speed: 5, size: 0.14 }); if (me) { X.sfx('fanfare'); S.hud.big(C().BONUS[e[5]].n + ' !', 1000, 'small'); } }
  }
  function tableau(s) { return s.R.slice().sort(function (a, b) { return a[1] - b[1]; }); }
  function stat(e) { return e[3] + (e[3] > 1 ? ' trésors' : ' trésor') + ' · ' + e[4] + (e[4] > 1 ? ' coulés' : ' coulé'); }
  function render(s, ctx) {
    if (!S) return; S.ctx = ctx; var pv = S.snap, neuf = !pv || pv.ph !== s.ph || pv.rd !== s.rd, X = ctx; S.snap = s;
    if (S.map !== s.map || S.n !== s.n || (pv && pv.rd !== s.rd)) monde(s.map, s.n);
    var m = {}; S.by = {}; s.P.forEach(function (e) { S.by[e[0]] = e; m[e[0]] = { x: e[1], z: e[2], a: e[3] }; }); s.O.forEach(function (o) { m['t' + o[0]] = { x: o[1], z: o[2] }; });
    var w = S.world; s.S.forEach(function (o) { m['s' + o[0]] = { x: o[1], z: o[2], f: o[4] }; if (!pv || o[0] <= (S.ds || 0)) return; S.ds = o[0]; if (w) { w.v.dust(o[1], 0.5, o[2], { count: 5, color: '#E8E4F0', size: 0.5 }); w.v.burst(o[1], 0.5, o[2], { color: ['#FFB03A', '#FFE27A'], count: 5, speed: 3, size: 0.12, life: 0.3 }); } var me1 = S.by[X.me]; if (me1 && Math.abs(me1[1] - o[1]) + Math.abs(me1[2] - o[2]) < 1.6) X.tone(120, 0.09, 'square'); });
    if (s.G) m.G = { x: s.G[0], z: s.G[1] };
    S.ip.push(s.T, m);
    var der = s.ev.length ? s.ev[s.ev.length - 1][0] : 0; if (S.lastEv !== null) s.ev.forEach(function (e) { if (e[0] > S.lastEv) evenement(e); }); S.lastEv = der;
    var me = S.by[X.me];
    S.hud.timer(s.left); if (s.ph === 'pres') S.hud.countdown(Math.min(3, s.cd)); else if (neuf && s.ph === 'run') S.hud.countdown(0);
    S.hud.scores(s.P.map(function (e) { return { pid: e[0], v: e[8], color: e[0] === s.pri ? OR : '', out: !e[4] }; }));
    S.ctl.enable(s.ph === 'run' && !!me && !X.spectating); if (me) S.ctl.cooldown('act', me[7]);
    var ban = $('.pir-ban'), n = me ? me[6].length : 0, tx = !me ? '' : !me[4] ? 'Retour au port…' : me[5] === 1 ? 'Ça prend l’eau ! Rentre réparer' : n >= C().SAC ? 'Cale pleine ! Rentre au port' : n ? 'Rapporte ' + (n > 1 ? 'tes ' + n + ' trésors' : 'ton trésor') + ' au port' : 'Repêche un trésor', ic = me && me[5] === 1 ? 'trou' : n ? 'port' : 'coffre';
    ban.classList.toggle('hide', s.ph !== 'run' || !me); ban.classList.toggle('plein', n > 0); ban.classList.toggle('mal', !!me && me[4] > 0 && me[5] === 1); if (ban._t !== tx) { ban._t = tx; ban.querySelector('span').textContent = tx; ban.querySelector('i').innerHTML = IC[ic]; }
    if (s.pri === X.me && pv && pv.pri !== X.me && !X.spectating) S.hud.note('Ta tête est mise à prix !', 2000);
    var pw = $('.pir-pw'), k2 = me ? me[9] : ''; if (pw._k !== k2) { pw._k = k2; pw.classList.toggle('hide', !k2); if (k2) { pw.querySelector('i').innerHTML = IC[k2]; pw.querySelector('b').textContent = C().BONUS[k2].n; } }
    $('.pir-x2').classList.toggle('hide', !s.x2); if (s.x2 && pv && !pv.x2) { S.hud.big('Trésors doublés !', 1500, 'small'); X.sfx('alert'); }
    if (neuf) {
      var ca = $('.pir-card'), it = $('.pir-inter'), M = C().CARTES[s.map]; ca.classList.toggle('hide', s.ph !== 'pres'); it.classList.toggle('hide', s.ph !== 'inter');
      if (s.ph === 'pres') { ca.children[0].textContent = 'Manche ' + s.rd + ' sur ' + s.N; ca.children[1].textContent = M.n; ca.children[2].textContent = M.d; }
      if (s.ph === 'inter') {
        it.firstChild.textContent = 'Après la manche ' + s.rd; X.sfx('ding');
        it.lastChild.innerHTML = tableau(s).map(function (e) { return '<div class="p3-row' + (e[0] === X.me ? ' me' : '') + '"><span class="k">' + (e[1] + 1) + '</span>' + X.avatar(e[0], 28) + '<span class="n">' + esc(nom(e[0])) + ' <em>' + stat(e) + '</em></span><b>' + e[2] + '</b></div>'; }).join('');
      }
      if (s.ph === 'fin') {
        var L = tableau(s); S.top = L.length ? L[0][0] : null; S.hud.end(L.length > 1 && L[1][1] === L[0][1] ? 'Égalité en tête !' : S.top ? (S.top === X.me && !X.spectating ? 'Tu gagnes !' : nom(S.top) + ' gagne !') : 'Terminé', L.map(function (e) { return { pid: e[0], v: e[2], sub: stat(e) }; }));
        X.sfx('fanfare'); if (S.world) S.world.v.confetti(S.cam ? S.cam.x : 0, 3, S.cam ? S.cam.z : 0, { count: 60 });
      }
    }
  }
  function unmount() { if (!S) return; if (S.h) S.h.dispose(); S.ctl.dispose(); S.hud.dispose(); S.el.innerHTML = ''; S = null; }

  global.PiratesView = { mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
