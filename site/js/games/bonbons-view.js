/* Braquage de Bonbons — affichage (three.js via Party3D). Rien n'est exécuté au chargement.
 * Un gâteau géant vu de haut : la fabrique au centre, huit repaires en sucrerie autour, contour d'encre partout.
 * Toutes les sucreries (sol, piles sur les têtes, butin des bases) passent par un InstancedMesh par sorte. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', S = null, TAU = Math.PI * 2;
  function C() { return global.BonbonsCore; }
  function P3() { return global.Party3D; }

  /* ------------------------------ ambiance selon le thème ------------------------------ */
  var AMB = {
    printemps: { sky: '#FF9CC4', sky2: '#FFE9C9', fog: '#FFD3DC', sea: '#FFB3CF', acc: '#FF4F8B', acc2: '#FFD23F', light: '#FFF8EE' },
    noel: { sky: '#2A2F7E', sky2: '#9CB6F5', fog: '#B9C9F7', sea: '#7F9CE8', acc: '#E63946', acc2: '#FFD23F', light: '#FFF6EA' },
    foret: { sky: '#1F8F7A', sky2: '#D6F5B0', fog: '#A9E0B4', sea: '#5CC49A', acc: '#FF8A3D', acc2: '#FFE066', light: '#FFFDF0' },
    plage: { sky: '#22B8E8', sky2: '#FFF3C4', fog: '#BDEBF2', sea: '#53CBE8', acc: '#FF6B4A', acc2: '#FFE066', light: '#FFFFFF' },
    halloween: { sky: '#3A1465', sky2: '#FF8F5A', fog: '#9A4F92', sea: '#6B35A0', acc: '#FF7A1A', acc2: '#A6F05A', light: '#FFE6D2' },
    espace: { sky: '#0A0A33', sky2: '#6A4FD8', fog: '#4A3FA8', sea: '#2F2A86', acc: '#FF4FD8', acc2: '#3DF5FF', light: '#F1EEFF' }
  };
  var SOL = { fabrique: ['#FFE9C2', '#96DCC4', '#FF8FB8'], riviere: ['#FFD08A', '#F7B765', '#E8A25E'], rayons: ['#E2CCFF', '#BE9DF5', '#A98BEB'], gelee: ['#FFE9A8', '#FFC4D8', '#FF9F6B'] };
  var TEINTES = ['#FF4F6D', '#FFC21A', '#2EC4B6', '#9B5DE5', '#FF8A1F', '#3A86FF'];
  function sweetCtx(ctx) {
    var id = ctx.theme && AMB[ctx.theme.id] ? ctx.theme.id : 'printemps', a = S.amb = AMB[id], c = Object.create(ctx);
    Object.defineProperty(c, 'theme', { value: { id: 'printemps', n: 'Confiserie', deco: ['fleur'], palette: { sky: a.sky, sky2: a.sky2, ground: '#FFF1DC', ground2: '#FFC9A3', accent: a.acc, accent2: a.acc2, ink: INK, text: '#FFFFFF', fog: a.fog, light: a.light, hazard: a.sea } } });
    return c;
  }

  /* ------------------------------ pictos ------------------------------ */
  var K = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function sv(x) { return '<svg viewBox="0 0 48 48" aria-hidden="true">' + x + '</svg>'; }
  var IC = {
    gum: sv('<path d="M6 32 C2 24 12 22 14 16 C17 8 30 8 32 16 C36 22 46 24 42 33 C38 42 28 38 23 41 C16 43 9 40 6 32 Z" fill="#FF7FC0" ' + K + '/><path d="M15 26 Q19 19 26 19" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>'),
    boite: sv('<path d="M8 26 H40 V44 H8 Z" fill="#3A86FF" ' + K + '/><path d="M24 26 L17 22 L31 18 L18 14" fill="none" ' + K + '/><circle cx="23" cy="10" r="7" fill="#FFD23F" ' + K + '/><path d="M16 35 H32" stroke="#fff" stroke-width="4"/>'),
    leurre: sv('<path d="M12 24 L3 16 V32 Z M36 24 L45 16 V32 Z" fill="#FF4F6D" ' + K + '/><circle cx="24" cy="24" r="13" fill="#FF4F6D" ' + K + '/><path d="M18 19 L22 23 M22 19 L18 23 M26 19 L30 23 M30 19 L26 23 M18 31 Q24 27 30 31" fill="none" ' + K + ' stroke-width="2.5"/>'),
    aimant: sv('<path d="M8 8 V26 A16 16 0 0 0 40 26 V8 H29 V26 A5 5 0 0 1 19 26 V8 Z" fill="#E63946" ' + K + '/><path d="M8 8 H19 V16 H8 Z M29 8 H40 V16 H29 Z" fill="#E8ECF7" ' + K + '/>'),
    turbo: sv('<path d="M27 3 L9 27 H22 L18 45 L39 19 H26 Z" fill="#FFD23F" ' + K + '/>'),
    cadenas: sv('<path d="M14 22 V15 A10 10 0 0 1 34 15 V22" fill="none" stroke="#1E1A3A" stroke-width="9"/><path d="M14 22 V15 A10 10 0 0 1 34 15 V22" fill="none" stroke="#E8ECF7" stroke-width="3.5"/><rect x="7" y="21" width="34" height="23" rx="6" fill="#FFB020" ' + K + '/><circle cx="24" cy="31" r="3.5" fill="#1E1A3A"/><path d="M24 32 V38" ' + K + '/>'),
    vide: sv('<path d="M10 16 H38 V40 H10 Z" fill="#fff" fill-opacity=".35" stroke="#1E1A3A" stroke-width="3" stroke-dasharray="5 5"/><path d="M19 26 C19 19 29 19 29 25 C29 29 24 28 24 32 M24 36 V36.5" ' + K + ' fill="none"/>'),
    sac: sv('<path d="M12 24 L3 16 V32 Z M36 24 L45 16 V32 Z" fill="#FF8FC2" ' + K + '/><circle cx="24" cy="24" r="13" fill="#FF8FC2" ' + K + '/><path d="M19 17 Q26 24 19 31" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'),
    pluie: sv('<path d="M10 22 A9 9 0 0 1 14 6 A11 11 0 0 1 34 8 A8 8 0 0 1 38 22 Z" fill="#fff" ' + K + '/><circle cx="13" cy="33" r="5" fill="#FF4F6D" ' + K + ' stroke-width="2.5"/><circle cx="26" cy="39" r="5" fill="#FFD23F" ' + K + ' stroke-width="2.5"/><circle cx="37" cy="31" r="5" fill="#2EC4B6" ' + K + ' stroke-width="2.5"/>'),
    coffre: sv('<path d="M6 24 V18 A12 12 0 0 1 18 8 H30 A12 12 0 0 1 42 18 V24 Z" fill="#C9793A" ' + K + '/><path d="M6 24 H42 V41 H6 Z" fill="#E39A4F" ' + K + '/><path d="M20 20 H28 V31 H20 Z" fill="#FFD23F" ' + K + '/>'),
    train: sv('<path d="M7 34 V20 H27 V9 H41 V34 Z" fill="#E63946" ' + K + '/><path d="M31 14 H37 V20 H31 Z" fill="#CFF3FF" ' + K + ' stroke-width="2.5"/><path d="M11 20 V11 H18 V20" fill="#FFD23F" ' + K + '/><circle cx="15" cy="37" r="6" fill="#FFF4E0" ' + K + '/><circle cx="34" cy="37" r="6" fill="#FFF4E0" ' + K + '/>')
  };
  var EVN = { pluie: 'Pluie de bonbons', coffre: 'Coffre géant', train: 'Train de sucre' };
  var EVD = { pluie: 'Pluie de bonbons au centre !', coffre: 'Un coffre géant va tomber : fonce dedans !', train: 'Le train de sucre arrive : gare aux rails !' };

  /* ------------------------------ montage ------------------------------ */
  function mount(el, ctx) {
    S = { el: el, ctx: ctx, ip: P3().interp({ delay: 0.1, jump: 3.2 }), snap: null, by: {}, lastEv: null, view: null, key: '', pl: {}, un: {}, ur: {}, rings: [], mt: 0, bk: '' };
    el.classList.add('bb-root');
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'fonce', label: 'Foncer' }, { id: 'objet', label: 'Piège' }], onButton: onButton });
    var x = document.createElement('div'); x.className = 'bb-ui';
    x.innerHTML = '<div class="bb-pills"><span class="bb-sac"><i>' + IC.sac + '</i><b></b><em></em></span><canvas class="bb-map" width="168" height="168"></canvas><span class="bb-ev hide"></span></div>' +
      '<div class="bb-al hide" role="alert"></div><div class="bb-card hide" role="status"><small>Arène</small><h3></h3><p></p><div><i>' + IC.sac + '</i><span>Pile de 6 ou plus : +1 par bonbon déposé… mais tu es plus lent !</span></div></div><div class="bb-rush"></div>';
    el.appendChild(x); S.x = x; S.map = x.querySelector('.bb-map');
    var bs = S.ctl.el.querySelector('.p3-b2 span'); if (bs) { bs.innerHTML = '<u class="bb-ico">' + IC.vide + '</u>'; S.bico = bs.querySelector('u'); }
    S.h = P3().create(el, sweetCtx(ctx), { frame: frame, fog: [40, 130], particles: false });
    S.h.then(function (v) { if (!v || !S) return; S.view = v; initWorld(v); if (S.snap) setArena(S.snap); });
  }
  function onButton(id, d) {
    if (!S || !d || !S.snap || S.snap.ph !== 'run' || S.ctx.spectating) return; var me = S.by[S.ctx.me]; if (!me) return;
    if (id === 'objet' && !me[7]) { S.ctx.sfx('error'); S.hud.note('Ramasse un cadeau d’abord', 1200); } else S.ctx.vibrate(12);
  }

  /* ------------------------------ géométrie : fusion lisse, couleurs par sommet ------------------------------ */
  function Solid(T) { this.T = T; this.p = []; this.n = []; this.c = []; this.col = new T.Color(); this.w = null; this.v = new T.Matrix4(); }
  Solid.prototype.add = function (geo, m, color) {
    var g = geo.index ? geo.toNonIndexed() : geo.clone(); if (this.w) m = this.v.multiplyMatrices(this.w, m); g.applyMatrix4(m); var a = g.attributes.position.array, b = g.attributes.normal.array, c = this.col.set(color), i;
    for (i = 0; i < a.length; i++) { this.p.push(a[i]); this.n.push(b[i]); } for (i = 0; i < a.length; i += 3) this.c.push(c.r, c.g, c.b); g.dispose(); return this;
  };
  Solid.prototype.quad = function (a, b, c, d, color) { // à plat, vers le haut
    var q = this.col.set(color), P = this.p, N = this.n, L = this.c; [a, b, c, a, c, d].forEach(function (k) { P.push(k[0], k[1], k[2]); N.push(0, 1, 0); L.push(q.r, q.g, q.b); });
  };
  Solid.prototype.geo = function () { var T = this.T, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); return g; };
  function hull(T, g, w) { // coque d'encre : la même forme, gonflée, vue de l'intérieur
    var a = g.attributes.position.array, n = g.attributes.normal.array, p = new Float32Array(a.length), i, h = new T.BufferGeometry(); for (i = 0; i < a.length; i++) p[i] = a[i] + n[i] * w; h.setAttribute('position', new T.BufferAttribute(p, 3)); return h;
  }
  function duo(geo, w, own) { // maillage + son contour
    var T = S.T, g = new T.Group(); g.add(new T.Mesh(geo, S.vm)); g.add(new T.Mesh(hull(T, geo, w), S.ink)); void own; return g;
  }
  function drop(o) { if (!o) return; S.view.scene.remove(o); o.traverse(function (m) { if (m.geometry && !m.geometry.keep) m.geometry.dispose(); if (m.userData.own && m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }

  /* ------------------------------ monde commun ------------------------------ */
  function initWorld(v) {
    var T = S.T = v.THREE, a = S.amb; v.groundY = 0; S.D = new T.Object3D(); S.col = new T.Color();
    S.G = { s: new T.SphereGeometry(0.5, 9, 7), s6: new T.SphereGeometry(0.5, 7, 5), cone: new T.ConeGeometry(0.5, 1, 9), c5: new T.ConeGeometry(0.5, 1, 5), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 11), cy8: new T.CylinderGeometry(0.5, 0.5, 1, 7), c6: new T.CylinderGeometry(0.5, 0.5, 1, 6, 1, true), box: new T.BoxGeometry(1, 1, 1), tor: new T.TorusGeometry(0.5, 0.13, 5, 12) };
    S.vm = new T.MeshLambertMaterial({ vertexColors: true }); S.ink = new T.MeshBasicMaterial({ color: new T.Color(INK), side: T.BackSide });
    function flat(g) { g.rotateX(-Math.PI / 2); return g; }
    S.disc = flat(new T.CircleGeometry(1, 30)); S.ring = flat(new T.RingGeometry(0.84, 1, 36)); S.disc.keep = S.ring.keep = true;
    function mb(c, o) { return new T.MeshBasicMaterial({ color: new T.Color(c), transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide }); }
    S.mRed = mb('#FF3B4E', 0.85); S.mWhite = mb('#FFFFFF', 0.85); S.mMe = mb('#FFD23F', 0.95); S.mShade = mb('#1E1A3A', 0.28); S.mBeam = mb('#FFF07A', 0.42); S.mBeamR = mb('#FF3B4E', 0.42);
    S.mGlass = new T.MeshLambertMaterial({ color: 0xDFF6FF, transparent: true, opacity: 0.38, depthWrite: false });
    v.scene.traverse(function (o) { if (o.isLight) o.intensity *= 0.86; });
    var sea = new T.Mesh(new T.CircleGeometry(260, 36), new T.MeshLambertMaterial({ color: new T.Color(a.sea) })); sea.rotation.x = -Math.PI / 2; sea.position.y = -4.5; v.scene.add(sea);
    models(T, v); sweets(T, v);
    // jauge au-dessus des têtes, flèche vers la base
    var sh = new T.Shape(); sh.moveTo(-0.2, 0); sh.lineTo(-0.2, 0.55); sh.lineTo(-0.5, 0.55); sh.lineTo(0, 1.1); sh.lineTo(0.5, 0.55); sh.lineTo(0.2, 0.55); sh.lineTo(0.2, 0); var ag = new T.ShapeGeometry(sh); ag.rotateX(Math.PI / 2); ag.scale(1, 1, 1);
    S.arrow = new T.Group(); S.arM = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, fog: false, depthTest: false }); var am = new T.Mesh(ag, S.arM), ai = new T.Mesh(ag, new T.MeshBasicMaterial({ color: new T.Color(INK), side: T.DoubleSide, fog: false, depthTest: false })); ai.scale.set(1.4, 1, 1.28); ai.position.z = -0.12; ai.renderOrder = 8; am.renderOrder = 9; S.arrow.add(ai); S.arrow.add(am); S.arrow.visible = false; v.scene.add(S.arrow);
    S.halo = new T.Mesh(S.ring, S.mMe); S.halo.renderOrder = 2; v.scene.add(S.halo);
  }
  // une sorte = un modèle instancié + sa coque d'encre
  function sweets(T, v) {
    var m = v.m4, G = S.G, W = '#FFFFFF', M = {}, q;
    function mk() { return new Solid(T); }
    q = mk(); q.add(G.s6, m(0, 0, 0, 0.52, 0.48, 0.52), W); [-1, 1].forEach(function (d) { q.add(G.c5, m(d * 0.36, 0, 0, 0.4, 0.3, 0.3, 0, 0, d * Math.PI / 2), '#F4F0FF'); }); q.add(G.cy8, m(0, 0.02, 0, 0.15, 0.5, 0.53), '#FFFFFF'); M.b = [q, 0.36, 230, 0.05];
    q = mk(); q.add(G.cyl, m(0, 0, 0, 0.72, 0.16, 0.72), W); q.add(G.cyl, m(0, 0.02, 0, 0.42, 0.17, 0.42), '#FFFDF7'); q.add(G.cy8, m(0, 0.04, 0, 0.2, 0.18, 0.2), W); q.add(G.cy8, m(0, 0, 0.56, 0.09, 0.5, 0.09, Math.PI / 2, 0, 0), '#FFFDF7'); M.s = [q, 0.26, 150, 0.05];
    q = mk(); q.add(G.box, m(0, 0, 0, 0.74, 0.2, 0.52), '#7A4423'); [-1, 1].forEach(function (i) { [-1, 1].forEach(function (j) { q.add(G.box, m(i * 0.17, 0.1, j * 0.12, 0.26, 0.09, 0.18), '#9A5A30'); }); }); q.add(G.box, m(-0.27, 0, 0, 0.26, 0.23, 0.56), '#FFD23F'); M.c = [q, 0.28, 80, 0.05];
    q = mk(); q.add(G.box, m(0, 0, 0, 0.46, 0.38, 0.46), '#5BE08A'); q.add(G.box, m(-0.08, 0.2, -0.08, 0.2, 0.03, 0.2), '#C8FFD9'); q.add(G.s6, m(0.2, -0.14, 0.2, 0.26, 0.16, 0.26), '#46C274'); q.add(G.s6, m(-0.2, -0.14, 0.16, 0.24, 0.14, 0.24), '#46C274'); M.g = [q, 0.38, 80, 0.05];
    q = mk(); q.add(G.s6, m(0, -0.08, 0, 0.42, 0.42, 0.36), '#FF5D3D'); q.add(G.s6, m(0, 0.2, 0.02, 0.36, 0.32, 0.32), '#FF7A52'); [-1, 1].forEach(function (d) { q.add(G.s6, m(d * 0.14, 0.36, 0, 0.14), '#FF5D3D'); q.add(G.s6, m(d * 0.2, -0.02, 0.14, 0.16, 0.14, 0.2), '#FF7A52'); q.add(G.c5, m(d * 0.07, 0.24, 0.18, 0.05), INK); }); M.o = [q, 0.5, 80, 0.045];
    q = mk(); q.add(G.s6, m(0, 0, 0, 0.48), '#B14BFF'); for (var i = 0; i < 8; i++) { var a = i * 0.785, y = i % 2 ? 0.16 : -0.1; q.add(G.c5, m(Math.sin(a) * 0.28, y, Math.cos(a) * 0.28, 0.13, 0.26, 0.13, Math.PI / 2 - y, a, 0), '#FFE066'); } q.add(G.c5, m(0, 0.32, 0, 0.13, 0.26, 0.13), '#FFE066'); M.p = [q, 0.46, 70, 0.045];
    q = mk(); q.add(G.cyl, m(0, 0, 0, 1.5, 0.26, 1.5), '#FF4F8B'); q.add(G.cyl, m(0, 0.02, 0, 1.12, 0.28, 1.12), '#FFFFFF'); q.add(G.cyl, m(0, 0.04, 0, 0.74, 0.29, 0.74), '#FF4F8B'); q.add(G.cyl, m(0, 0.06, 0, 0.34, 0.3, 0.34), '#FFFFFF'); q.add(G.cy8, m(0, 0, 1.15, 0.16, 1, 0.16, Math.PI / 2, 0, 0), '#FFFDF7'); M.G = [q, 0.4, 30, 0.06];
    q = mk(); q.add(G.box, m(0, -0.08, 0, 0.92, 0.42, 0.62), '#D98B43'); q.add(G.cyl, m(0, 0.13, 0, 0.6, 0.92, 0.5, 0, 0, Math.PI / 2), '#B96A2C'); [-0.36, 0.36].forEach(function (x) { q.add(G.box, m(x, -0.08, 0, 0.1, 0.45, 0.66), '#FFD23F'); }); q.add(G.box, m(0, 0.08, 0.32, 0.2, 0.22, 0.08), '#FFD23F'); M.K = [q, 0.6, 30, 0.05];
    q = mk(); q.add(G.s6, m(0, -0.04, 0, 0.6, 0.5, 0.6), '#FFF4E0'); q.add(G.c5, m(0, 0.3, 0, 0.3, 0.26, 0.3, Math.PI, 0, 0), '#FFF4E0'); q.add(G.cy8, m(0, 0.2, 0, 0.2, 0.08, 0.2), '#E63946'); q.add(G.cyl, m(0, -0.02, 0.27, 0.24, 0.1, 0.24, Math.PI / 2, 0, 0), '#E63946'); M.v = [q, 0.46, 110, 0.05];
    S.K = {}; Object.keys(M).forEach(function (k) {
      var g = M[k][0].geo(), n = M[k][2], im = new T.InstancedMesh(g, S.vm, n), hu = new T.InstancedMesh(hull(T, g, M[k][3]), S.ink, n), w = new T.Color(1, 1, 1); for (var i = 0; i < n; i++) im.setColorAt(i, w);
      im.frustumCulled = hu.frustumCulled = false; im.count = hu.count = 0; v.scene.add(im); v.scene.add(hu); S.K[k] = { im: im, hu: hu, n: n, h: M[k][1], c: 0, tint: k === 'b' || k === 's' };
    });
  }
  function put(k, id, x, y, z, rx, ry, rz, sc, hot) {
    var o = S.K[k], D = S.D; if (!o || o.c >= o.n) return; D.position.set(x, y, z); D.rotation.set(rx, ry, rz); D.scale.setScalar(sc); D.updateMatrix(); o.im.setMatrixAt(o.c, D.matrix); o.hu.setMatrixAt(o.c, D.matrix);
    if (hot) S.col.setRGB(1, 0.35, 0.3); else S.col.set(o.tint ? TEINTES[id % 6] : '#FFFFFF'); o.im.setColorAt(o.c, S.col); o.c++;
  }
  function models(T, v) {
    var m = v.m4, G = S.G, q, i, gl = {}; function mk() { return new Solid(T); }
    // vigile : distributeur de boules de gomme à roulette, casquette bleue
    q = mk(); q.add(G.cyl, m(0, 0.22, 0, 0.5, 0.36, 0.5, 0, 0, Math.PI / 2), '#35304F'); q.add(G.cyl, m(0, 0.72, 0, 1.06, 0.6, 1.0), '#E63946'); q.add(G.cyl, m(0, 0.46, 0, 1.16, 0.14, 1.1), '#B8283A'); q.add(G.box, m(0, 0.7, 0.5, 0.36, 0.32, 0.1), '#FFD23F'); q.add(G.s, m(0, 1.36, 0, 1.12, 0.98, 1.08), '#CFF3FF');
    for (i = 0; i < 9; i++) { var a = i * 0.7; q.add(G.s6, m(Math.sin(a) * 0.42, 1.12 + (i % 3) * 0.05, Math.cos(a) * 0.4, 0.27), TEINTES[i % 6]); }
    [-1, 1].forEach(function (d) { q.add(G.s6, m(d * 0.2, 1.44, 0.46, 0.27, 0.32, 0.16), '#FFFFFF'); q.add(G.s6, m(d * 0.18, 1.42, 0.55, 0.13, 0.17, 0.1), INK); q.add(G.box, m(d * 0.22, 1.66, 0.5, 0.32, 0.08, 0.1, 0, 0, d * 0.4), INK); q.add(G.s6, m(d * 0.68, 0.78, 0.18, 0.24, 0.24, 0.62), '#FFFDF7'); });
    q.add(G.cyl, m(0, 1.86, -0.04, 1.0, 0.26, 1.0), '#2B5FC7'); q.add(G.cyl, m(0, 2.02, -0.04, 1.2, 0.16, 1.14), '#3A86FF'); q.add(G.box, m(0, 1.78, 0.52, 0.8, 0.08, 0.4), '#1B3F8F'); q.add(G.s6, m(0, 1.92, 0.48, 0.2, 0.2, 0.1), '#FFD23F'); gl.vig = q.geo();
    // paquet cadeau
    q = mk(); q.add(G.box, m(0, 0.36, 0, 0.72, 0.6, 0.72), '#FFFDF7'); q.add(G.box, m(0, 0.36, 0, 0.18, 0.62, 0.75), '#FF4F8B'); q.add(G.box, m(0, 0.36, 0, 0.75, 0.62, 0.18), '#FF4F8B'); [-1, 1].forEach(function (d) { q.add(G.s6, m(d * 0.19, 0.78, 0, 0.36, 0.22, 0.18, 0, 0, d * 0.5), '#FFD23F'); }); gl.gift = q.geo();
    q = mk(); q.add(G.cyl, m(0, 0.04, 0, 1.7, 0.1, 1.6), '#FF7FC0'); [[0.7, 0.4, 0.9], [-0.7, 0.3, 0.8], [0.2, -0.75, 0.9], [-0.35, 0.72, 0.7]].forEach(function (p) { q.add(G.cyl, m(p[0], 0.04, p[1], p[2], 0.09, p[2]), '#FF7FC0'); }); q.add(G.s6, m(0.2, 0.12, 0.1, 0.5, 0.24, 0.44), '#FFA6D5'); q.add(G.s6, m(-0.4, 0.1, -0.2, 0.32, 0.18, 0.3), '#FFA6D5'); gl.gum = q.geo();
    q = mk(); q.add(G.box, m(0, 0.32, 0, 0.8, 0.6, 0.8), '#3A86FF'); q.add(G.box, m(0, 0.32, 0, 0.84, 0.18, 0.84), '#FFD23F'); q.add(G.box, m(0, 0.66, 0, 0.88, 0.1, 0.88), '#2B5FC7'); q.add(G.s6, m(0, 0.78, 0, 0.26), '#FF4F6D'); gl.box = q.geo();
    // train de sucre
    q = mk(); q.add(G.box, m(0, 0.42, 0, 1.2, 0.3, 1.7), '#35304F'); q.add(G.cyl, m(0, 0.92, 0.25, 0.94, 1.1, 0.94, Math.PI / 2, 0, 0), '#E63946'); q.add(G.box, m(0, 1.1, -0.5, 1.15, 1.2, 0.7), '#E63946'); q.add(G.box, m(0, 1.78, -0.5, 1.35, 0.16, 0.92), '#FFD23F'); q.add(G.cone, m(0, 1.62, 0.5, 0.56, 0.6, 0.56, Math.PI, 0, 0), '#FFD23F'); q.add(G.cyl, m(0, 0.92, 0.84, 0.7, 0.1, 0.7, Math.PI / 2, 0, 0), '#FFF4E0');
    [-1, 1].forEach(function (d) { q.add(G.s6, m(d * 0.17, 1.02, 0.9, 0.2, 0.26, 0.1), INK); [-0.5, 0.45].forEach(function (z) { q.add(G.cyl, m(d * 0.6, 0.3, z, 0.6, 0.16, 0.6, 0, 0, Math.PI / 2), '#FFFDF7'); q.add(G.cy8, m(d * 0.66, 0.3, z, 0.26, 0.1, 0.26, 0, 0, Math.PI / 2), '#FF4F8B'); }); }); gl.loco = q.geo();
    q = mk(); q.add(G.box, m(0, 0.62, 0, 1.2, 0.62, 1.42), '#FF8FC2'); q.add(G.box, m(0, 0.92, 0, 1.28, 0.12, 1.5), '#FFFDF7'); for (i = 0; i < 9; i++) q.add(G.s6, m((i % 3 - 1) * 0.36, 1.05 + (i === 4 ? 0.2 : 0), (Math.floor(i / 3) - 1) * 0.42, 0.46), TEINTES[i % 6]); [-1, 1].forEach(function (d) { [-0.42, 0.42].forEach(function (z) { q.add(G.cyl, m(d * 0.6, 0.3, z, 0.52, 0.16, 0.52, 0, 0, Math.PI / 2), '#FFFDF7'); }); }); gl.wag = q.geo();
    // cadenas de base
    q = mk(); q.add(G.tor, m(0, 0.38, 0, 0.62, 0.8, 0.8), '#E8ECF7'); q.add(G.box, m(0, 0, 0, 0.92, 0.74, 0.36), '#FFB020'); q.add(G.cyl, m(0, 0.05, 0.16, 0.2, 0.1, 0.2, Math.PI / 2, 0, 0), INK); q.add(G.box, m(0, -0.12, 0.18, 0.08, 0.22, 0.05), INK); gl.lock = q.geo();
    q = mk(); q.add(G.cyl, m(0, 0.1, 0, 0.62, 0.2, 0.62), '#35304F'); q.add(G.s, m(0, 0.24, 0, 0.5, 0.7, 0.5), '#FF3B4E'); gl.siren = q.geo();
    for (i in gl) gl[i].keep = true; S.gl = gl;
  }

  /* ------------------------------ repaires (toujours tournés vers la caméra) ------------------------------ */
  function repaire(Q, k, c) {
    var m = S.view.m4, G = S.G, sh = P3().shade, D = [-1, 1], i;
    switch (k) {
      case 0: Q.add(G.box, m(0, 0.85, 0, 2.3, 1.1, 1.1), c); Q.add(G.box, m(0, 0.5, 0, 2.34, 0.22, 1.14), '#FFFDF7'); Q.add(G.box, m(-0.35, 1.06, 0.54, 1.1, 0.46, 0.08), '#5B3A2A'); Q.add(G.box, m(-0.35, 1.36, 0.72, 1.3, 0.1, 0.46, 0.3, 0, 0), '#FF8FC2'); Q.add(G.box, m(0.82, 1.06, 0.54, 0.5, 0.46, 0.08), '#CFF3FF'); D.forEach(function (d) { Q.add(G.cyl, m(d * 0.7, 0.28, 0.5, 0.54, 0.2, 0.54, Math.PI / 2, 0, 0), '#35304F'); Q.add(G.cy8, m(d * 0.7, 0.28, 0.6, 0.24, 0.1, 0.24, Math.PI / 2, 0, 0), '#FFFDF7'); }); Q.add(G.cone, m(0, 1.72, 0, 0.5, 0.8, 0.5, Math.PI, 0, 0), '#F0B060'); Q.add(G.s, m(0, 2.2, 0, 0.74), '#FF8FC2'); Q.add(G.s6, m(0.1, 2.6, 0, 0.22), '#E63946'); break;
      case 1: Q.add(G.s, m(0, 1.05, 0, 2.2, 1.6, 1.5), '#FFA3C4'); D.forEach(function (d) { Q.add(G.cone, m(d * 0.52, 1.86, 0.2, 0.46, 0.5, 0.26, 0, 0, -d * 0.35), '#FF7FAE'); Q.add(G.s6, m(d * 0.42, 1.32, 0.64, 0.2, 0.26, 0.12), INK); Q.add(G.s6, m(d * 0.13, 1.02, 0.92, 0.1, 0.16, 0.08), INK); Q.add(G.cy8, m(d * 0.6, 0.24, 0.26, 0.4, 0.5, 0.4), '#FF7FAE'); }); Q.add(G.cyl, m(0, 1.02, 0.78, 0.62, 0.26, 0.5, Math.PI / 2, 0, 0), '#FF7FAE'); Q.add(G.box, m(0, 1.84, 0, 0.6, 0.12, 0.16), INK); Q.add(G.tor, m(0, 0.72, 0, 2.0, 1.4, 1.6, Math.PI / 2, 0, 0), c); break;
      case 2: Q.add(G.s, m(0, 0.35, -0.1, 2.7, 2.2, 1.6), '#7CCB5A'); Q.add(G.s6, m(-0.8, 0.5, 0.4, 0.9, 0.7, 0.6), '#94DB6E'); Q.add(G.cyl, m(0.05, 0.62, 0.62, 1.05, 0.2, 1.15, Math.PI / 2, 0, 0), '#8B5A2B'); Q.add(G.cyl, m(0.05, 0.6, 0.7, 0.8, 0.12, 0.9, Math.PI / 2, 0, 0), '#3B2440'); Q.add(G.cy8, m(0.7, 1.7, -0.1, 0.09, 1.3, 0.09), '#FFFDF7'); Q.add(G.box, m(1.08, 2.08, -0.1, 0.7, 0.46, 0.07), c); D.forEach(function (d) { Q.add(G.s6, m(-0.35 + d * 0.16, 1.6, 0, 0.2, 0.72, 0.16, 0, 0, -d * 0.12), '#FFFDF7'); }); Q.add(G.s6, m(-0.35, 1.34, 0.05, 0.5, 0.42, 0.42), '#FFFDF7'); D.forEach(function (d) { Q.add(G.s6, m(-0.35 + d * 0.1, 1.4, 0.26, 0.08), INK); }); break;
      case 3: for (i = 0; i < 12; i++) Q.add(G.cy8, m(Math.sin(i * 0.5236) * 0.78, 0.5, Math.cos(i * 0.5236) * 0.62, 0.42, 1, 0.42), i % 2 ? c : sh(c, 0.25)); Q.add(G.s, m(0, 1.12, 0, 2.2, 0.8, 1.7), '#FFFDF7'); Q.add(G.s, m(0, 1.5, 0, 1.6, 0.72, 1.3), '#FFE3EF'); Q.add(G.s, m(0, 1.84, 0, 0.98, 0.62, 0.86), '#FFFDF7'); Q.add(G.s6, m(0, 2.22, 0, 0.46), '#E63946'); for (i = 0; i < 7; i++) Q.add(G.cy8, m(Math.sin(i * 2.1) * 0.8, 1.36 + (i % 3) * 0.12, 0.5 + Math.cos(i) * 0.12, 0.08, 0.26, 0.08, 0.5, 0, i), TEINTES[i % 6]); break;
      case 4: Q.add(G.s, m(0, 0.95, 0, 1.9, 1.6, 1.5), c); Q.add(G.cyl, m(0, 0.16, 0, 1.2, 0.24, 1), sh(c, -0.25)); Q.add(G.s, m(0, 1.66, 0, 1.1, 0.42, 0.9), sh(c, 0.3)); Q.add(G.s6, m(0, 1.98, 0, 0.3), '#FFD23F'); Q.add(G.tor, m(-1.02, 1.0, 0, 0.9, 1.0, 1.1), sh(c, -0.25)); Q.add(G.cone, m(1.12, 1.16, 0, 0.5, 1.1, 0.5, 0, 0, -0.85), sh(c, -0.1)); for (i = 0; i < 5; i++) Q.add(G.s6, m((i - 2) * 0.32, 0.95, 0.68 - Math.abs(i - 2) * 0.05, 0.24, 0.24, 0.12), '#FFFDF7'); break;
      case 5: Q.add(G.cyl, m(0, 0.85, 0, 1.7, 1.5, 1.4), '#D7F4FF'); for (i = 0; i < 14; i++) Q.add(G.s6, m(((i % 5) - 2) * 0.33, 0.35 + Math.floor(i / 5) * 0.4, 0.62 - Math.abs((i % 5) - 2) * 0.1, 0.4, 0.4, 0.3), TEINTES[i % 6]); Q.add(G.cyl, m(0, 1.72, 0, 1.86, 0.34, 1.54), c); Q.add(G.s, m(0, 1.98, 0, 0.5, 0.42, 0.5), sh(c, -0.2)); Q.add(G.cyl, m(0, 0.1, 0, 1.86, 0.2, 1.54), sh(c, -0.2)); break;
      case 6: Q.add(G.cyl, m(0, 0.5, 0, 2.3, 1, 1.7), '#FFFDF7'); for (i = 0; i < 6; i++) Q.add(G.box, m(Math.sin(i * 1.047 + 0.52) * 1.12, 0.5, Math.cos(i * 1.047 + 0.52) * 0.83, 0.5, 1.02, 0.12, 0, i * 1.047 + 0.52, 0), c); Q.add(G.cone, m(0, 1.52, 0, 2.7, 1.1, 2.0), c); Q.add(G.cone, m(0, 1.78, 0, 1.6, 0.74, 1.2), '#FFFDF7'); Q.add(G.cone, m(0, 1.98, 0, 0.94, 0.5, 0.72), c); Q.add(G.s6, m(0, 2.3, 0, 0.26), '#FFD23F'); Q.add(G.box, m(0, 0.42, 0.82, 0.62, 0.84, 0.1), '#3B2440'); break;
      default: Q.add(G.box, m(0, 0.95, 0, 2, 1.7, 1.3), '#AEB8CC'); Q.add(G.box, m(0, 0.95, 0.66, 1.6, 1.34, 0.12), c); Q.add(G.tor, m(0.1, 0.98, 0.78, 0.72, 0.72, 0.7), '#FFFDF7'); for (i = 0; i < 3; i++) Q.add(G.box, m(0.1, 0.98, 0.8, 0.09, 0.86, 0.09, 0, 0, i * 1.047), '#FFFDF7'); Q.add(G.s6, m(0.1, 0.98, 0.84, 0.24), '#FFD23F'); D.forEach(function (d) { Q.add(G.box, m(d * 0.75, 0.08, 0, 0.36, 0.2, 1.3), '#6C7690'); }); Q.add(G.s6, m(-0.55, 1.98, 0, 0.5), '#FF8FC2'); Q.add(G.s6, m(0.2, 1.96, 0.1, 0.44), '#FFD23F');
    }
  }

  /* ------------------------------ arène ------------------------------ */
  function setArena(sn) {
    var v = S.view, key = sn.ar + sn.n + sn.B.map(function (b) { return b[0]; }).join(); if (!v || S.key === key) return; if (S.key && S.key.indexOf(sn.ar + sn.n) === 0) return; // un départ ne change pas le décor
    S.key = key; var T = S.T, A = S.A = C().arena(sn.ar, sn.n), G = S.G, m = v.m4, R = A.R, a = S.amb, so = SOL[sn.ar], mix = P3().mix, sh = P3().shade, i, j, an;
    drop(S.world); var W = S.world = new T.Group(); v.scene.add(W); var Q = new Solid(T), F = new Solid(T), H = new Solid(T); // Q : sol, F : décor à contour, H : lointain
    // sol en damier rayonnant
    var nr = Math.round(R / 1.5), ns = 40; for (i = 0; i < nr; i++) for (j = 0; j < ns; j++) { var r0 = R * i / nr, r1 = R * (i + 1) / nr, a0 = j / ns * TAU, a1 = (j + 1) / ns * TAU, kk = Math.floor(j / (i < 3 ? 4 : 2)); Q.quad([Math.sin(a0) * r0, 0, Math.cos(a0) * r0], [Math.sin(a0) * r1, 0, Math.cos(a0) * r1], [Math.sin(a1) * r1, 0, Math.cos(a1) * r1], [Math.sin(a1) * r0, 0, Math.cos(a1) * r0], (i + kk) % 2 ? so[0] : so[1]); }
    // gâteau : génoise, crème, coulures
    H.add(v.geo.cyl24, m(0, -0.42, 0, R + 1.9, 0.8, R + 1.9), '#FFFDF7'); H.add(v.geo.cyl24, m(0, -1.5, 0, R + 1.7, 1.4, R + 1.7), '#E9A765'); H.add(v.geo.cyl24, m(0, -2.4, 0, R + 1.72, 0.5, R + 1.72), so[2]); H.add(v.geo.cyl24, m(0, -3.5, 0, R + 1.7, 1.8, R + 1.7), '#E9A765'); H.add(v.geo.cyl24, m(0, -4.4, 0, R + 4.2, 0.3, R + 4.2), '#FFFFFF');
    for (i = 0; i < 36; i++) { an = i / 36 * TAU; H.add(G.s6, m(Math.sin(an) * (R + 1.75), -0.75 - (i % 3) * 0.22, Math.cos(an) * (R + 1.75), 1.5, 1.1 + (i % 3) * 0.5, 0.7, 0, an, 0), '#FFFDF7'); }
    // bordure en sucre d'orge
    var nb = Math.round(R * 2.9) * 2; for (i = 0; i < nb; i++) { an = (i + 0.5) / nb * TAU; F.add(G.c6, m(Math.sin(an) * (R + 0.22), 0.16, Math.cos(an) * (R + 0.22), 0.42, TAU * (R + 0.22) / nb + 0.03, 0.42, 0, an, Math.PI / 2), i % 2 ? '#FFFFFF' : a.acc); }
    decor(H, R, a);
    // bases
    S.bs = A.bases.map(function (b, k) {
      var pl = S.ctx.player(sn.B[k][0]) || { color: '#8D99AE', name: '?' }, c = pl.color || '#8D99AE', me = sn.B[k][0] === S.ctx.me, br = C().BASE_R, ox = Math.sin(b.a), oz = Math.cos(b.a), x = ox * (R + 0.75), z = oz * (R + 0.75) - (oz > 0.5 ? 0 : 0.1);
      Q.add(v.geo.cyl24, m(b.x, 0.012, b.z, br, 0.03, br), INK); Q.add(v.geo.cyl24, m(b.x, 0.022, b.z, br - 0.1, 0.03, br - 0.1), c); Q.add(v.geo.cyl24, m(b.x, 0.03, b.z, br - 0.42, 0.03, br - 0.42), mix(c, '#FFFFFF', 0.62)); for (j = 0; j < 5; j++) { an = j / 5 * TAU; Q.add(G.cy8, m(b.x + Math.sin(an) * 0.52, 0.034, b.z + Math.cos(an) * 0.52, 0.44, 0.03, 0.44), mix(c, '#FFFFFF', 0.35)); }
      F.w = new T.Matrix4().makeRotationY(Math.max(-0.5, Math.min(0.5, -ox * 0.5))).setPosition(x, -0.1, z); repaire(F, k % 8, c); F.w = null;
      var o = { x: b.x, z: b.z, bx: x, bz: z, c: c, me: me, sc: -1, lab: null, t: 0 }; var gr = o.g = new T.Group(); W.add(gr);
      o.al = new T.Mesh(S.ring, S.mRed); o.al.position.set(b.x, 0.09, b.z); o.al.renderOrder = 3; gr.add(o.al); o.si = new T.Mesh(S.gl.siren, S.vm); o.si.position.set(x + 1.15, 1.5, z); gr.add(o.si);
      o.do = new T.Mesh(S.domeG || (S.domeG = (function () { var g = new T.SphereGeometry(1, 18, 9, 0, TAU, 0, Math.PI / 2); g.keep = true; return g; })()), S.mGlass); o.do.position.set(b.x, 0, b.z); o.do.renderOrder = 5; gr.add(o.do); o.lk = duo(S.gl.lock, 0.05); o.lk.children[1].geometry.keep = false; o.lk.position.set(b.x, 1.7, b.z); gr.add(o.lk);
      var cv = document.createElement('canvas'); cv.width = 192; cv.height = 80; o.cv = cv; var tx = new T.CanvasTexture(cv), sp = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false })); sp.userData.own = true; sp.renderOrder = 7; gr.add(sp); o.sp = sp; o.tx = tx; return o;
    });
    machine(F, A, a);
    // obstacles
    var hq = 0; A.O.forEach(function (o, k) {
      var dx = o.x2 - o.x1, dz = o.z2 - o.z1, L = Math.sqrt(dx * dx + dz * dz), cx = (o.x1 + o.x2) / 2, cz = (o.z1 + o.z2) / 2, ry = Math.atan2(dx, dz), r = o.r, n;
      if (o.k === 'mur') { n = Math.max(2, Math.round(L / 0.62)); for (j = 0; j <= n; j++) { var x = o.x1 + dx * j / n, z = o.z1 + dz * j / n, h = 0.86 + (j % 2) * 0.16; F.add(G.cyl, m(x, h / 2, z, r * 1.9, h, r * 1.9), j % 2 ? a.acc2 : '#FF8FC2'); F.add(G.s, m(x, h, z, r * 1.9, 0.42, r * 1.9), j % 2 ? '#FFE680' : '#FFB5D6'); } }
      else if (o.k === 'caisse') { n = 3; for (j = 0; j < n; j++) { var t = (j + 0.5) / n; F.w = new T.Matrix4().makeRotationY(ry).setPosition(o.x1 + dx * t, 0, o.z1 + dz * t); F.add(G.box, m(0, 0.4, 0, 0.8, 0.8, L / n + 0.2), j % 2 ? '#D98B43' : '#EBA75C'); F.add(G.box, m(0, 0.4, 0, 0.84, 0.16, L / n + 0.24), '#B96A2C'); F.add(G.box, m(0, 0.81, 0, 0.5, 0.05, L / n - 0.1), '#FFE3B8'); F.w = null; } }
      else if (o.k === 'guimauve') { var col = ['#FFB5D6', '#FFFDF7', '#B8E8FF'][k % 3]; F.add(G.cyl, m(cx, 0.42, cz, r * 2, 0.84, r * 2), col); F.add(G.s, m(cx, 0.84, cz, r * 1.96, 0.34, r * 1.96), mix(col, '#FFFFFF', 0.5)); if (r > 0.8) { F.add(G.cyl, m(cx + 0.1, 1.2, cz, r * 1.2, 0.5, r * 1.2), ['#FFFDF7', '#FFB5D6', '#FFE680'][k % 3]); F.add(G.s, m(cx + 0.1, 1.45, cz, r * 1.16, 0.24, r * 1.16), '#FFFFFF'); } }
      else if (o.k === 'rayon') { F.w = new T.Matrix4().makeRotationY(ry).setPosition(cx, 0, cz); F.add(G.box, m(0, 0.4, 0, r * 2, 0.8, L + r), '#A56BE0'); F.add(G.box, m(0, 0.84, 0, r * 2.2, 0.1, L + r * 1.2), '#FFFDF7'); for (j = -1; j <= 1; j++) { var cc = TEINTES[(hq++) % 6]; F.add(G.cy8, m(0, 1.06, j * L * 0.32, 0.4, 0.38, 0.4), cc); F.add(G.cy8, m(0, 1.27, j * L * 0.32, 0.44, 0.09, 0.44), TEINTES[(hq + 2) % 6]); } F.w = null; }
      else { n = Math.max(2, Math.round(L / 0.72)); for (j = 0; j <= n; j++) F.add(G.s6, m(o.x1 + dx * j / n, 0.34, o.z1 + dz * j / n, r * 2.15, 1.25, r * 2.15), j % 2 ? '#FF5D7E' : '#FF86A0'); }
    });
    // rivière de chocolat, tapis roulant, tremplins
    S.spin = null; S.belt = null;
    if (A.river) {
      var V = A.river; ringQ(Q, V.r0 - 0.12, V.r1 + 0.12, 0.012, '#5A2E17', 56); ringQ(Q, V.r0, V.r1, 0.02, '#8A4B26', 56); var Z = new Solid(T); for (i = 0; i < 26; i++) { var rr = V.r0 + 0.25 + (i * 0.37 % 1) * (V.r1 - V.r0 - 0.5), as = i / 26 * TAU, al = 0.7 / rr; for (j = 0; j < 3; j++) { var q0 = as + al * j / 3, q1 = as + al * (j + 1) / 3; Z.quad([Math.sin(q0) * rr, 0.035, Math.cos(q0) * rr], [Math.sin(q0) * (rr + 0.12), 0.035, Math.cos(q0) * (rr + 0.12)], [Math.sin(q1) * (rr + 0.12), 0.035, Math.cos(q1) * (rr + 0.12)], [Math.sin(q1) * rr, 0.035, Math.cos(q1) * rr], i % 2 ? '#B0683A' : '#6E3A1C'); } } S.spin = new T.Mesh(Z.geo(), S.vm); W.add(S.spin);
      V.br.forEach(function (b) { F.w = new T.Matrix4().makeRotationY(b); var L = V.r1 - V.r0 + 0.5, mid = (V.r0 + V.r1) / 2; F.add(G.box, m(0, 0.04, mid, V.w * 2, 0.08, L), '#F0B868'); for (j = 0; j < 4; j++) F.add(G.box, m(0, 0.085, mid - L / 2 + (j + 0.5) * L / 4, V.w * 2, 0.03, 0.09), '#C98A3C'); [-1, 1].forEach(function (d) { F.add(G.box, m(d * V.w, 0.14, mid, 0.14, 0.2, L), '#FFFDF7'); }); F.w = null; });
    }
    if (A.belt) { ringQ(Q, A.belt.r0, A.belt.r1 + 0.12, 0.012, INK, 48); var Y = new Solid(T), nn = 28; for (i = 0; i < nn; i++) { var b0 = i / nn * TAU, b1 = (i + 1) / nn * TAU, c1 = i % 2 ? '#6C7690' : '#7F8AA6', ri = A.belt.r0, ro = A.belt.r1; Y.quad([Math.sin(b0) * ri, 0.03, Math.cos(b0) * ri], [Math.sin(b0) * ro, 0.03, Math.cos(b0) * ro], [Math.sin(b1) * ro, 0.03, Math.cos(b1) * ro], [Math.sin(b1) * ri, 0.03, Math.cos(b1) * ri], c1); if (i % 4 === 0) { var md = (ri + ro) / 2, w = 0.34; [[0, w], [0, -w]].forEach(function (s) { var e = b0 + 0.02; Y.quad([Math.sin(e) * (md + s[1]), 0.045, Math.cos(e) * (md + s[1])], [Math.sin(e + 0.1) * (md + s[1]), 0.045, Math.cos(e + 0.1) * (md + s[1])], [Math.sin(e + 0.25) * md, 0.045, Math.cos(e + 0.25) * md], [Math.sin(e + 0.15) * md, 0.045, Math.cos(e + 0.15) * md], '#FFD23F'); }); } } S.dbl = S.dbl || new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); S.belt = new T.Mesh(Y.geo(), S.dbl); W.add(S.belt); }
    S.pads = A.pads.map(function (p) { return { x: p.x, z: p.z, a: Math.atan2(p.tx - p.x, p.tz - p.z), b: 0 }; }); S.pm = null;
    if (S.pads.length) { var pq = new Solid(T); pq.add(G.cyl, m(0, 0.1, 0, 1.5, 0.2, 1.5), '#2EC4B6'); pq.add(G.s, m(0, 0.2, 0, 1.24, 0.3, 1.24), '#8DF5E4'); pq.add(G.cone, m(0, 0.34, 0.12, 0.5, 0.5, 0.12, Math.PI / 2, 0, 0), '#FFFFFF'); pq.add(G.box, m(0, 0.34, -0.2, 0.2, 0.1, 0.3), '#FFFFFF'); var pg = pq.geo(); S.pm = [new T.InstancedMesh(pg, S.vm, S.pads.length), new T.InstancedMesh(hull(T, pg, 0.05), S.ink, S.pads.length)]; S.pads.forEach(function (p, i) { S.pm[0].setColorAt(i, S.col.setRGB(1, 1, 1)); }); /* le matériau est partagé avec les bonbons teintés : la teinte est obligatoire (three r128) */ S.pm.forEach(function (o) { o.frustumCulled = false; W.add(o); }); }
    var fg = F.geo(); W.add(new T.Mesh(Q.geo(), S.vm)); W.add(new T.Mesh(fg, S.vm)); W.add(new T.Mesh(hull(T, fg, 0.055), S.ink)); W.add(new T.Mesh(H.geo(), S.vm));
    // rails, visibles seulement quand le train passe
    var Rr = new Solid(T), nt = Math.round(A.rp * 5); for (i = 0; i < nt; i++) { an = i / nt * TAU; Rr.add(G.box, m(Math.sin(an) * A.rp, 0.05, Math.cos(an) * A.rp, 1.5, 0.05, 0.34, 0, an + Math.PI / 2, 0), '#B96A2C'); } ringQ(Rr, A.rp - 0.6, A.rp - 0.48, 0.09, '#FFFFFF', 60); ringQ(Rr, A.rp + 0.48, A.rp + 0.6, 0.09, '#FFFFFF', 60); S.rail = new T.Mesh(Rr.geo(), S.vm); S.rail.visible = false; W.add(S.rail);
    S.train = [0, 1, 2, 3].map(function (k) { var d = duo(k ? S.gl.wag : S.gl.loco, 0.05); d.visible = false; W.add(d); return d; });
    v.arenaCam(0, 0, R + 1.7, { tilt: 60, top: 0.13, bottom: 0.1, follow: function () { return S.camT || { x: 0, z: 0 }; }, followAmt: 0, lerp: 5 }); S.ip.reset();
  }
  function ringQ(Q, r0, r1, y, c, n) { for (var i = 0; i < n; i++) { var a = i / n * TAU, b = (i + 1) / n * TAU; Q.quad([Math.sin(a) * r0, y, Math.cos(a) * r0], [Math.sin(a) * r1, y, Math.cos(a) * r1], [Math.sin(b) * r1, y, Math.cos(b) * r1], [Math.sin(b) * r0, y, Math.cos(b) * r0], c); } }
  function machine(F, A, a) { // la fabrique : basse, pour ne rien cacher derrière
    var v = S.view, T = S.T, m = v.m4, G = S.G, r = A.m, i; F.add(v.geo.cyl24, m(0, 0.45, 0, r * 0.97, 0.9, r * 0.97), a.acc); F.add(v.geo.cyl24, m(0, 0.12, 0, r, 0.24, r), '#FFFDF7'); F.add(v.geo.cyl24, m(0, 0.95, 0, r * 1.02, 0.16, r * 1.02), '#FFFDF7');
    for (i = 0; i < 10; i++) { var an = (i + 0.5) / 10 * TAU; F.add(G.s, m(Math.sin(an) * r * 0.97, 0.5, Math.cos(an) * r * 0.97, 0.42), i % 2 ? a.acc2 : '#CFF3FF'); }
    F.add(v.geo.cyl24, m(0, 1.12, 0, r * 0.66, 0.3, r * 0.66), a.acc2); for (i = 0; i < 26; i++) { var b = i * 2.4, d = Math.sqrt(i / 26) * r * 0.5; F.add(G.s6, m(Math.sin(b) * d, 1.42 + (1 - i / 26) * 0.42, Math.cos(b) * d, 0.46), TEINTES[i % 6]); }
    [-1, 1].forEach(function (d) { F.add(G.cyl, m(d * r * 0.8, 1.35, -r * 0.3, 0.42, 1.1, 0.42), '#AEB8CC'); F.add(G.cyl, m(d * r * 0.8, 1.9, -r * 0.3, 0.56, 0.16, 0.56), '#E63946'); });
    var dome = new T.Mesh(new T.SphereGeometry(r * 0.66, 18, 8, 0, TAU, 0, Math.PI / 2), S.mGlass); dome.position.y = 1.26; dome.renderOrder = 4; S.world.add(dome);
    var q = new Solid(T); q.add(G.cyl, m(0, 0, 0, 0.7, 0.36, 0.7), '#FFFDF7'); q.add(G.cyl, m(0, 0.3, 0.32, 0.5, 0.95, 0.5, 0.9, 0, 0), '#E63946'); q.add(G.cyl, m(0, 0.58, 0.68, 0.66, 0.2, 0.66, 0.9, 0, 0), '#FFD23F'); S.noz = duo(q.geo(), 0.05); S.noz.position.y = 1.26 + r * 0.66; S.world.add(S.noz);
  }
  function decor(H, R, a) { // jardin de sucreries géantes autour du gâteau
    var v = S.view, m = v.m4, G = S.G, r = P3().rng(77), i, k, y = -4.4;
    for (i = 0; i < 20; i++) {
      var an = i / 20 * TAU + r() * 0.2, d = R + 7 + (i % 3) * 4.5 + r() * 2, x = Math.sin(an) * d, z = Math.cos(an) * d, s = 1.5 + r() * 1.2, c = TEINTES[i % 6]; if (z > R * 0.6) { s *= 0.6; y = -4.9; } else y = -4.4;
      if (i % 4 === 0) { H.add(G.cy8, m(x, y + s * 1.4, z, s * 0.24, s * 3, s * 0.24), '#FFFFFF'); [2.4, 1.75, 1.1, 0.5].forEach(function (w, j) { H.add(G.cyl, m(x, y + s * 3.4, z + j * 0.03, s * w, s * (0.4 + j * 0.03), s * w, Math.PI / 2 - 0.35, 0, 0), j % 2 ? '#FFFFFF' : c); }); }
      else if (i % 4 === 1) { H.add(G.cone, m(x, y + s * 1.1, z, s * 2.6, s * 2.6, s * 2.6), c); H.add(G.s, m(x, y + s * 0.5, z, s * 2.6, s * 2, s * 2.6), c); H.add(G.s6, m(x - s * 0.4, y + s * 1.6, z + s * 0.5, s * 0.34), '#FFFFFF'); }
      else if (i % 4 === 2) { H.add(G.cy8, m(x, y + s * 1.1, z, s * 0.4, s * 2.4, s * 0.4), '#C98A5A'); for (k = 0; k < 4; k++) H.add(G.s, m(x + Math.sin(k * 1.6) * s * 0.7, y + s * (2.6 + (k % 2) * 0.5), z + Math.cos(k * 1.6) * s * 0.5, s * 1.7), k % 2 ? '#FFB5D6' : '#FFD0E6'); }
      else { for (k = 0; k < 6; k++) H.add(G.cy8, m(x, y + s * (0.3 + k * 0.5), z, s * 0.46, s * 0.52, s * 0.46), k % 2 ? '#FFFFFF' : a.acc); for (k = 0; k < 6; k++) H.add(G.cy8, m(x + s * (0.55 - Math.cos(k * 0.6) * 0.55), y + s * (3.1 + Math.sin(k * 0.6) * 0.55), z, s * 0.46, s * 0.42, s * 0.46, 0, 0, -k * 0.6), k % 2 ? '#FFFFFF' : a.acc); }
    }
  }
  function drawLabel(o, sc, lock) {
    var g = o.cv.getContext('2d'); g.clearRect(0, 0, 192, 80); g.lineJoin = 'round'; g.fillStyle = INK; rr(g, 26, 8, 140, 64, 30); g.fill(); g.fillStyle = o.me ? '#FFD23F' : '#FFFDF7'; rr(g, 32, 14, 128, 52, 25); g.fill(); g.fillStyle = o.c; g.beginPath(); g.arc(56, 40, 15, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
    g.font = '400 42px "Bagel Fat One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText(String(sc), 112, 43); o.tx.needsUpdate = true; void lock;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  /* ------------------------------ joueurs ------------------------------ */
  function perso(pid) {
    var v = S.view, T = S.T, av = v.avatar(pid), pl = S.ctx.player(pid) || {}, o = { av: av, tag: av.tag, mark: av.marker, lx: 0, lz: 0, ux: 0, uz: 0, vx: 0, vz: 0, n: 0, pop: 0, me: pid === S.ctx.me, c: pl.color || '#fff' }; av.tag = av.marker = null; // on place nous-mêmes l'étiquette (sous les pieds)
    var g = o.bar = new T.Group(), bg = new T.Mesh(S.barG || (S.barG = (function () { var q = new T.PlaneGeometry(1, 1); q.keep = true; return q; })()), new T.MeshBasicMaterial({ color: new T.Color(INK), depthTest: false, fog: false })), fi = new T.Mesh(S.barG, new T.MeshBasicMaterial({ color: 0x2EE6A8, depthTest: false, fog: false })); bg.scale.set(1.5, 0.36, 1); fi.position.z = 0.01; bg.renderOrder = 13; fi.renderOrder = 14; g.add(bg); g.add(fi); g.visible = false; v.scene.add(g); o.fi = fi; o.bgm = bg.material;
    S.pl[pid] = o; return o;
  }
  function oust(pid) { var o = S.pl[pid]; if (!o) return; S.view.scene.remove(o.bar); o.bgm.dispose(); o.fi.material.dispose(); if (o.tag) { o.tag.material.map.dispose(); o.tag.material.dispose(); } S.view.removeAvatar(pid); delete S.pl[pid]; }
  function pileX(o, i) { return Math.pow(i + 1, 1.45) * 0.028; }
  function animPl(o, e, p, dt, t, tk) {
    var v = S.view, f = e[5], fly = f & 4, stun = f & 2, win = S.snap.ph === 'end' && S.snap.fin && S.snap.fin[0] && S.snap.fin[0][0] === e[0], n = e[6].length, i, sc = 1.32;
    v.animAvatar(o.av, { x: p.x, y: p.y, z: p.z, a: p.a, air: !!fly, stun: !!stun, dash: !!(f & 1), win: win, scale: sc, arms: n && !fly && !stun ? 2.75 : undefined, hide: (f & 8) && !stun && Math.sin(t * 32) < -0.45 }, dt);
    // la pile se penche avec un ressort : elle part en arrière quand on démarre
    var ax = (e[13] - o.vx) * 0.5, az = (e[14] - o.vz) * 0.5; o.vx = e[13]; o.vz = e[14]; o.ux += -ax * 0.9; o.uz += -az * 0.9; o.ux += (-e[13] * 0.12 - o.lx) * 60 * dt; o.uz += (-e[14] * 0.12 - o.lz) * 60 * dt; var dm = Math.exp(-5 * dt); o.ux *= dm; o.uz *= dm; o.lx += o.ux * dt; o.lz += o.uz * dt; var lm = 2.2, ll = Math.sqrt(o.lx * o.lx + o.lz * o.lz); if (ll > lm) { o.lx *= lm / ll; o.lz *= lm / ll; }
    if (n > o.n) o.pop = 1; o.n = n; o.pop = Math.max(0, o.pop - dt * 5);
    var y = p.y + 1.42 + (o.av.g.position.y || 0), hot = e[11];
    for (i = 0; i < n; i++) { var k = e[6][i], h = S.K[k].h * 1.12, b = pileX(o, i), last = i === n - 1 ? o.pop : 0, s = Math.sin(t * 5 + i * 0.7) * 0.012 * i; y += h / 2; put(k, i * 5 + e[0].length + (k === 'v' ? 3 : 0), p.x + o.lx * b + s, y + last * 0.5, p.z + o.lz * b, -o.lz * 0.03 * i, i * 1.3 + p.a, o.lx * 0.03 * i, 1.12 + last * 0.4, k === 'p' && hot > 0.55 && Math.sin(t * (10 + hot * 26)) > 0); y += h / 2; }
    if (hot > 0.4 && Math.random() < hot * 0.4) v.burst(p.x, y, p.z, { color: ['#FFD23F', '#B14BFF'], count: 1, speed: 2.5, size: 0.12, life: 0.35 });
    var top = y;
    if (f & 64 && Math.random() < 0.7) v.dust(p.x, 0, p.z, { count: 1, color: '#FFE066' }); if (f & 1) v.dust(p.x, 0, p.z, { count: 1, color: '#FFFFFF' }); if (f & 128 && Math.random() < 0.35) v.dust(p.x, 0, p.z, { count: 1, color: '#8A4B26' });
    if (f & 16 && Math.random() < 0.25) v.dust(p.x, 0, p.z, { count: 1, color: '#FF7FC0' }); if (f & 32) { o.mag = (o.mag || 0) + dt; if (o.mag > 0.35) { o.mag = 0; choc(p.x, p.z, 3, true); } }
    if (o.tag) { o.tag.scale.set(1.6 * tk, 0.4 * tk, 1); o.tag.position.set(0, 0.1, 0.62 + 0.2 * tk); o.av.root.rotation.y && o.tag.position.applyAxisAngle(S.up || (S.up = new S.T.Vector3(0, 1, 0)), -o.av.root.rotation.y); }
    if (o.mark) { var ms = 0.26 * tk; o.mark.scale.set(ms, ms * 0.9, ms); o.mark.position.y = top - p.y + 0.35 + 0.2 * tk + Math.sin(t * 5) * 0.08; }
    // jauge : vert = dépôt, rouge = vol, jaune = ramassage lourd
    var g = e[10], show = (e[9] === 2 || (e[9] === 3 && g > 0.25) || (e[9] === 1 && o.me)) && S.snap.ph === 'run'; o.bar.visible = show; if (show) { o.bar.position.set(p.x, top + 0.55, p.z); o.bar.quaternion.copy(v.camera.quaternion); o.bar.scale.setScalar(Math.min(1.5, tk)); o.g = (o.g || 0) + (g - (o.g || 0)) * Math.min(1, dt * 18); var w = Math.max(0.02, 1.34 * Math.min(1, o.g)); o.fi.scale.set(w, 0.2, 1); o.fi.position.x = -0.67 + w / 2; o.fi.material.color.set(e[9] === 2 ? '#FF3B4E' : e[9] === 1 ? '#2EE6A8' : '#FFD23F'); } else o.g = 0;
  }

  /* ------------------------------ image ------------------------------ */
  function pool(name, list, make, upd) { var st = S.un[name] || (S.un[name] = {}), seen = {}; list.forEach(function (e) { seen[e[0]] = 1; var o = st[e[0]] || (st[e[0]] = make(e)); upd(o, e); }); for (var id in st) if (!seen[id]) { drop(st[id]); delete st[id]; } }
  function fitCam(v) {
    var R = S.A.R + 1.7, small = v.w < 520 || v.h < 520, view = S.snap.ph === 'ann' || S.snap.ph === 'end' || !S.by[S.ctx.me] ? R : Math.min(R, v.portrait ? (small ? 7.7 : 10.5) : small ? 8.3 : 10.5); v.cam.r = view; v.cam.followAmt = view >= R ? 0 : Math.min(1, (R - view * 0.86) / (S.A.R - 2)); v.cam.top = v.portrait ? 0.17 : 0.12; v.cam.bottom = v.portrait ? 0.13 : 0.03; S.zoom = view < R - 1;
  }
  function frame(dt, v, t) {
    var sn = S && S.snap; if (!sn || !S.A) return; fitCam(v); var i, k, keep = {}, tk = Math.max(1, Math.min(2.4, v.camera.position.distanceTo(v.cam.look) / 14)), T = S.T; for (k in S.K) S.K[k].c = 0;
    if (S.belt) S.belt.rotation.y += dt * (sn.ph === 'run' ? S.A.belt.w : 0); if (S.spin) S.spin.rotation.y += dt * 0.12; S.noz.rotation.y += dt * 1.6; S.nk = Math.max(0, (S.nk || 0) - dt * 4); S.noz.scale.setScalar(1 + S.nk * 0.3);
    sn.P.forEach(function (e) { var p = S.ip.get(e[0]); if (!p) return; keep[e[0]] = 1; animPl(S.pl[e[0]] || perso(e[0]), e, p, dt, t, tk); }); for (k in S.pl) if (!keep[k]) oust(k);
    var me = S.pl[S.ctx.me], mp = me ? me.av.root.position : null; S.camT = mp; S.halo.visible = !!mp; if (mp) { S.halo.position.set(mp.x, 0.07, mp.z); S.halo.scale.setScalar(0.78); }
    // sucreries au sol ; un anneau rouge marque MES faux bonbons
    var lures = []; for (i = 0; i < sn.L.length; i++) { var e = sn.L[i], q = S.ip.get('l' + e[0]) || { x: e[2], z: e[3], y: e[4] || 0 }, big = e[1] === 'G' || e[1] === 'K', y = q.y + (big ? 0.35 : 0.3), bob = q.y > 0.15 ? 0 : Math.sin(t * 3 + e[0]) * 0.05; put(e[1], e[0], q.x, y + bob, q.z, q.y > 0.3 ? t * 7 : big ? 0.5 : 0.25, t * (q.y > 0.3 ? 5 : 1.1) + e[0], 0, big ? 1.15 : 1.3); if (e[5]) lures.push([e[0], q.x, q.z]); }
    pool('lure', lures, function () { var m = new T.Mesh(S.ring, S.mRed); v.scene.add(m); return m; }, function (m, e) { m.position.set(e[1], 0.08, e[2]); m.scale.setScalar(0.85 + Math.sin(t * 6) * 0.1); });
    // butin exposé dans chaque base
    for (i = 0; i < S.bs.length; i++) {
      var b = S.bs[i], d = sn.B[i], gone = !d[0]; b.g.visible = !gone; if (gone) continue; var nb = Math.min(12, Math.ceil(d[1] / 9)); for (k = 0; k < nb; k++) { var row = k < 5 ? 0 : k < 9 ? 1 : 2, kx = row ? row === 1 ? k - 5 - 1.5 : k - 9 - 1 : k - 2; put(k % 3 === 2 ? 's' : 'b', k + i, b.bx + kx * 0.52, 0.22 + row * 0.36, b.bz + (b.z > 0 ? -1.05 : 1.05) * (Math.abs(b.bz) > 3 ? 1 : 0.9), 0.4, k * 1.7, 0, 1); }
      var al = d[3], lk = d[2]; b.al.visible = !!al; if (al) b.al.scale.setScalar(C().BASE_R * (1.02 + 0.12 * Math.sin(t * 14))); b.si.visible = !!al; b.si.rotation.y = t * 9; b.si.scale.setScalar(1 + 0.25 * Math.abs(Math.sin(t * 12))); b.do.visible = b.lk.visible = !!lk; if (lk) { b.do.scale.set(1.75, 1.35 + Math.sin(t * 4) * 0.03, 1.75); b.lk.rotation.y = Math.sin(t * 2) * 0.6; b.lk.position.y = 1.75 + Math.sin(t * 3) * 0.08; }
      b.t -= dt; if (b.sc !== d[1] && b.t <= 0) { b.sc = d[1]; b.t = 0.15; b.up = 1; drawLabel(b, d[1], lk); } b.up = Math.max(0, (b.up || 0) - dt * 4); var ls = (b.me ? 0.98 : 0.8) * Math.min(2.1, tk) * (1 + b.up * 0.16); b.sp.scale.set(ls * 2.2, ls * 0.92, 1); if (b.bz > 4) b.sp.position.set(b.bx, 0.2, b.bz + 1.15 + ls * 0.4); else b.sp.position.set(b.bx, 2.75 + ls * 0.3, b.bz);
    }
    for (k in S.K) { var o = S.K[k]; o.im.count = o.hu.count = o.c; if (o.c) { o.im.instanceMatrix.needsUpdate = o.hu.instanceMatrix.needsUpdate = true; o.im.instanceColor.needsUpdate = true; } }
    if (S.pm) { S.pads.forEach(function (p, i) { p.b = Math.max(0, p.b - dt * 2.4); var D = S.D; D.position.set(p.x, 0, p.z); D.rotation.set(0, p.a, 0); D.scale.set(1 + p.b * 0.2, 1 + Math.sin(p.b * 18) * p.b * 0.7 + Math.sin(t * 4 + p.x) * 0.06, 1 + p.b * 0.2); D.updateMatrix(); S.pm[0].setMatrixAt(i, D.matrix); S.pm[1].setMatrixAt(i, D.matrix); }); S.pm[0].instanceMatrix.needsUpdate = S.pm[1].instanceMatrix.needsUpdate = true; }
    // cadeaux et pièges
    pool('U', sn.U, function (e) { var g = duo(S.gl.gift, 0.05); g.position.set(e[1], 0, e[2]); v.scene.add(g); return g; }, function (g, e) { g.position.y = 0.12 + Math.abs(Math.sin(t * 3.2 + e[0])) * 0.28; g.rotation.y = t * 1.5 + e[0]; g.scale.setScalar(1.15); });
    pool('TR', sn.TR, function (e) { var g = duo(e[1] ? S.gl.box : S.gl.gum, 0.045), r = new T.Mesh(S.ring, v.mat((S.ctx.player(e[4]) || {}).color || '#fff')); r.position.y = 0.04; r.scale.setScalar(e[1] ? 0.72 : 1.3); g.add(r); g.position.set(e[2], 0, e[3]); g.rotation.y = e[0]; g.userData.t = t; v.scene.add(g); return g; }, function (g, e) { var k = Math.min(1, (t - g.userData.t) * 4); g.scale.set(k, k * (1 + (e[1] ? Math.abs(Math.sin(t * 4)) * 0.12 : 0)), k); });
    guards(sn, dt, t, v); evFrame(sn, dt, t, v);
    // flèche : rouge vers ma base cambriolée, à ma couleur quand je suis chargé
    var mb = S.mine; S.arrow.visible = false; if (mb && mp && sn.ph === 'run') { var dx = mb.x - mp.x, dz = mb.z - mp.z, dd = Math.sqrt(dx * dx + dz * dz), al2 = sn.B[S.mi][3], pi = S.by[S.ctx.me][6].length; if (dd > 3.2 && (al2 || pi >= 4)) { S.arrow.visible = true; S.arrow.position.set(mp.x + dx / dd * 1.5, 0.25, mp.z + dz / dd * 1.5); S.arrow.rotation.y = Math.atan2(dx, dz); S.arrow.scale.setScalar((al2 ? 1.5 : 1) * (1 + Math.sin(t * (al2 ? 16 : 6)) * 0.12)); S.arM.color.set(al2 ? '#FF3B4E' : '#FFD23F'); } }
    for (i = S.rings.length - 1; i >= 0; i--) { var r = S.rings[i]; r.t += dt; if (r.t > 0.5) { v.scene.remove(r.m); S.rings.splice(i, 1); } else r.m.scale.setScalar(r.r * (r.inv ? 1 - r.t * 1.8 : 0.3 + r.t * 1.4)); }
    if (t - S.mt > 0.1) { S.mt = t; minimap(sn); }
  }
  function choc(x, z, r, inv) { if (S.rings.length > 14) { S.view.scene.remove(S.rings[0].m); S.rings.shift(); } var m = new S.T.Mesh(S.ring, inv ? S.mRed : S.mWhite); m.position.set(x, 0.12, z); S.view.scene.add(m); S.rings.push({ m: m, t: 0, r: r, inv: inv }); }
  function guards(sn, dt, t, v) {
    var T = S.T; pool('V', sn.V.map(function (g, i) { return ['g' + i].concat(g); }), function () {
      var g = new T.Group(), b = duo(S.gl.vig, 0.05); g.add(b); var bg = new T.RingGeometry(0.4, 5.6, 14, 1, Math.PI / 2 - 0.52, 1.04); bg.rotateX(-Math.PI / 2); bg.rotateY(Math.PI); var be = new T.Mesh(bg, S.mBeam); be.position.y = 0.06; be.renderOrder = 2; g.add(be); v.scene.add(g); g.userData = { b: b, be: be }; return g;
    }, function (g, e) { var p = S.ip.get(e[0]) || { x: e[1], z: e[2], a: e[3] }, m = e[4]; g.position.set(p.x, 0, p.z); g.rotation.y = p.a; var b = g.userData.b, be = g.userData.be; be.visible = m < 3; be.material = m ? S.mBeamR : S.mBeam; b.rotation.z = m === 3 ? 0.9 + Math.sin(t * 20) * 0.08 : Math.sin(t * (m === 2 ? 22 : 7)) * 0.07; b.position.y = m === 1 ? Math.abs(Math.sin(t * 16)) * 0.4 : m === 3 ? 0.2 : 0; b.scale.setScalar(m === 4 ? 1.1 + Math.sin(t * 16) * 0.05 : 1.08); if (m === 3 && Math.random() < 0.2) v.burst(p.x, 1.8, p.z, { color: ['#FFD23F'], count: 1, speed: 2, life: 0.4 }); });
  }
  function evFrame(sn, dt, t, v) {
    var E = sn.E, T = S.T, i, late = Math.max(-0.1, Math.min(0.2, S.ip.now() - sn.T)); S.rail.visible = !!(E && E[0] === 'train'); var tr = E && E[0] === 'train' && E[1] > -0.5;
    for (i = 0; i < 4; i++) { var w = S.train[i]; w.visible = !!tr; if (!tr) continue; var et = E[1] + late, q = C().trainPos(S.A, { a0: E[3], dir: E[4], t: et }, i), s = Math.max(0.01, Math.min(1, (et + 0.5) * 2, (11 - et) * 2)); w.position.set(q[0], Math.abs(Math.sin(t * 12 + i)) * 0.05, q[1]); w.rotation.y = q[2] + E[4] * Math.PI / 2; w.scale.setScalar(s * 1.12); if (!i && Math.random() < 0.5) v.dust(q[0], 1.9, q[1], { count: 1, color: '#FFFFFF', size: 0.6 }); }
    pool('C', E && E[0] === 'coffre' && E[1] < 1e5 ? [[E[2], E]] : [], function () {
      var g = new T.Group(), b = duo(S.K.K.im.geometry, 0.02); b.children[0].geometry = S.K.K.im.geometry; S.K.K.im.geometry.keep = true; b.scale.setScalar(2.1); g.add(b); var r = new T.Mesh(S.ring, S.mRed); r.position.y = 0.08; g.add(r); var bk = new T.Mesh(S.barG, new T.MeshBasicMaterial({ color: new T.Color(INK), depthTest: false, fog: false })), fi = new T.Mesh(S.barG, new T.MeshBasicMaterial({ color: 0xFFD23F, depthTest: false, fog: false })); bk.userData.own = fi.userData.own = true; bk.renderOrder = 13; fi.renderOrder = 14; bk.scale.set(2.4, 0.42, 1); var bar = new T.Group(); bar.add(bk); fi.position.z = 0.01; bar.add(fi); g.add(bar); v.scene.add(g); g.userData = { b: b, r: r, bar: bar, fi: fi }; return g;
    }, function (g, p) { var e = p[1], u = g.userData, et = e[1] + late, y = et < 0 ? Math.min(14, Math.pow(Math.max(0, -et), 1.4) * 9) : 0; g.position.set(e[3], 0, e[4]); u.b.position.y = y + 0.62; u.b.rotation.y = Math.sin(t * 1.3) * 0.2; S.ck = Math.max(0, (S.ck || 0) - dt * 5); u.b.scale.set(2.1 + S.ck * 0.4, 2.1 - S.ck * 0.5, 2.1 + S.ck * 0.4); u.r.visible = true; u.r.material = et < 0 ? S.mRed : S.mMe; u.r.scale.setScalar(1.85 + Math.sin(t * 8) * 0.08); u.bar.visible = et >= 0; u.bar.position.set(0, 2.6, 0); u.bar.quaternion.copy(v.camera.quaternion); var w = Math.max(0.02, 2.24 * e[5]); u.fi.scale.set(w, 0.26, 1); u.fi.position.x = -1.12 + w / 2; });
  }
  function minimap(sn) {
    var on = S.zoom && sn.ph === 'run'; S.map.style.display = on ? '' : 'none'; if (!on) return; var g = S.map.getContext('2d'), R = S.A.R, k = 76 / (R + 0.6); g.clearRect(0, 0, 168, 168); function dot(x, z, r, c, w) { g.beginPath(); g.arc(84 + x * k, 84 + z * k, r, 0, 7); g.fillStyle = c; g.fill(); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } }
    dot(0, 0, 79, '#FFFDF7', 5); dot(0, 0, S.A.m * k, S.amb.acc, 3); if (sn.E) { if (sn.E[0] === 'coffre') dot(sn.E[3], sn.E[4], 11, '#D98B43', 3); else { g.beginPath(); g.arc(84, 84, (sn.E[0] === 'train' ? S.A.rp : S.A.R * 0.45) * k, 0, 7); g.lineWidth = 7; g.strokeStyle = sn.E[0] === 'train' ? '#E63946' : '#FFC21A'; g.setLineDash([9, 7]); g.stroke(); g.setLineDash([]); } }
    S.bs.forEach(function (b, i) { if (!sn.B[i][0]) return; var al = sn.B[i][3] && Math.sin(S.view.time * 14) > 0; g.fillStyle = al ? '#FF3B4E' : b.c; g.strokeStyle = INK; g.lineWidth = 3.5; var s = b.me ? 13 : 9.5; g.beginPath(); g.rect(84 + b.x * k - s, 84 + b.z * k - s, s * 2, s * 2); g.fill(); g.stroke(); if (b.me) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(84 + b.x * k, 84 + b.z * k - 7); g.lineTo(84 + b.x * k + 7, 84 + b.z * k + 5); g.lineTo(84 + b.x * k - 7, 84 + b.z * k + 5); g.fill(); } });
    sn.V.forEach(function (q) { dot(q[0], q[1], 6, q[3] === 2 ? '#FF3B4E' : '#35304F'); }); sn.P.forEach(function (e) { if (e[0] !== S.ctx.me) dot(e[1], e[2], 4 + Math.min(5, e[6].length * 0.5), S.pl[e[0]] ? S.pl[e[0]].c : '#999', 2); }); var me = S.by[S.ctx.me]; if (me) dot(me[1], me[2], 8, '#FFD23F', 4);
  }

  /* ------------------------------ instantanés, événements, interface ------------------------------ */
  function q(s) { return S.x.querySelector(s); }
  function set(el, k, val) { if (el['_' + k] !== val) { el['_' + k] = val; if (k === 'html') el.innerHTML = val; else el.textContent = val; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nm(pid) { return pid === S.ctx.me ? 'Toi' : (S.ctx.player(pid) || { name: '?' }).name; }
  function render(sn, ctx) {
    if (!S) return; S.ctx = ctx; S.snap = sn; S.by = {}; S.mi = -1; sn.P.forEach(function (e) { S.by[e[0]] = e; }); sn.B.forEach(function (b, i) { if (b[0] === ctx.me) S.mi = i; });
    if (S.view) setArena(sn); S.mine = S.bs && S.mi >= 0 ? S.bs[S.mi] : null; var m = {}, me = S.by[ctx.me];
    sn.P.forEach(function (e) { m[e[0]] = { x: e[1], z: e[2], y: e[3], a: e[4] }; }); sn.V.forEach(function (g, i) { m['g' + i] = { x: g[0], z: g[1], a: g[2] }; }); sn.L.forEach(function (l) { m['l' + l[0]] = { x: l[2], z: l[3], y: l[4] || 0 }; }); S.ip.push(sn.T, m);
    S.hud.countdown(sn.ph === 'cd' ? sn.cd : sn.ph === 'run' ? 0 : null); S.hud.timer(sn.left); S.hud.scores(sn.B.filter(function (b) { return b[0]; }).map(function (b) { return { pid: b[0], v: b[1] }; }).sort(function (a, b) { return b.v - a.v; }));
    S.el.classList.toggle('bb-many', sn.P.length > 4); S.el.classList.toggle('bb-hot', !!sn.rush && sn.ph === 'run');
    var card = q('.bb-card'), A = C().ARENES[sn.ar]; card.classList.toggle('hide', sn.ph !== 'ann'); if (sn.ph === 'ann') { set(card.querySelector('h3'), 'txt', A.n); set(card.querySelector('p'), 'txt', A.d); }
    q('.bb-pills').classList.toggle('hide', sn.ph === 'ann' || sn.ph === 'end'); var sac = q('.bb-sac'); sac.classList.toggle('hide', !me); if (me) { var full = me[6].length >= C().MAXN; var bel = me[6].length >= C().BEAU; set(sac.querySelector('b'), 'txt', (me[12] + (bel ? me[6].length : 0)) * (sn.rush ? 2 : 1)); set(sac.querySelector('em'), 'txt', full ? 'Plein !' : bel ? 'Belle pile !' : sn.rush ? 'Double !' : 'sur ta tête'); sac.classList.toggle('full', full); sac.classList.toggle('bel', bel); }
    var ev = q('.bb-ev'), E = sn.E && sn.E[1] < 1e5 ? sn.E : null; ev.classList.toggle('hide', !E); if (E) set(ev, 'html', IC[E[0]] + esc(EVN[E[0]]) + (E[1] < 0 ? ' · ' + Math.ceil(-E[1]) : ''));
    S.ctl.enable((sn.ph === 'run' || sn.ph === 'cd') && !ctx.spectating); if (me) S.ctl.cooldown('fonce', sn.ph === 'run' ? me[8] : 0);
    if (S.bico) { var k = me && me[7] ? C().ITEMS[me[7] - 1] : 'vide'; if (S.bk !== k) { S.bk = k; S.bico.innerHTML = IC[k]; S.ctl.el.querySelector('.p3-b2').classList.toggle('bb-full', k !== 'vide'); } }
    var al = q('.bb-al'), th = S.mi >= 0 && sn.ph === 'run' ? sn.B[S.mi][3] : 0; al.classList.toggle('hide', !th); if (th) set(al, 'txt', 'Au voleur ! ' + (th === 1 ? 'On' : nm(th)) + ' vide ta base'); if (th && !S.wasAl) S.alT = 0; S.wasAl = !!th; if (th && !(S.alT > sn.T)) { S.alT = sn.T + 0.7; ctx.tone(980, 0.1, 'square'); setTimeout(function () { if (S) S.ctx.tone(720, 0.12, 'square'); }, 160); }
    if (sn.ph === 'run' && sn.left <= 10 && sn.left !== S.lastL) { S.lastL = sn.left; if (sn.left > 0) ctx.sfx('tick'); }
    if (sn.ph === 'end' && sn.fin && !S.ended) {
      S.ended = true; ctx.sfx(sn.fin[0] && sn.fin[0][0] === ctx.me ? 'fanfare' : 'win'); if (S.view) { var w = S.bs && S.bs[sn.B.findIndex(function (b) { return sn.fin[0] && b[0] === sn.fin[0][0]; })]; S.view.confetti(w ? w.x : 0, 3, w ? w.z : 0, { count: 90, speed: 7 }); }
      S.hud.end('Braquage de Bonbons', sn.fin.map(function (f) { return { pid: f[0], v: f[1], sub: f[2] ? f[2] + ' volé' + (f[2] > 1 ? 's' : '') : 'zéro vol' }; })); var mine = sn.fin.filter(function (f) { return f[0] === ctx.me; })[0]; if (mine && ctx.trophy) ctx.trophy('bonbons', mine[1]);
    }
    events(sn, ctx);
  }
  function pos(pid) { var o = S.pl[pid]; return o ? o.av.root.position : { x: 0, y: 0, z: 0 }; }
  function events(sn, ctx) {
    var ev = sn.ev || [], v = S.view, me = ctx.me; if (S.lastEv === null) S.lastEv = ev.length ? ev[ev.length - 1][0] : 0;
    ev.forEach(function (e) {
      if (e[0] <= S.lastEv) return; S.lastEv = e[0]; if (!v || !S.A) return; var k = e[1], a = e[2], mine = a === me, w = typeof a === 'string' ? pos(a) : null, b;
      switch (k) {
        case 'prend': if (mine) { ctx.tone(420 + e[4] * 45, 0.07, 'triangle'); ctx.vibrate(8); if (e[3] === 'piquant') S.hud.note('Bonbon piquant : dépose-le vite, il va exploser !', 1900); if (e[3] === 'geante') S.hud.note('Sucette géante : 10 points, mais très lourde', 1800); if (e[3] === 'coffre') S.hud.note('Coffre surprise : de 6 à 20 points', 1700); if (e[4] === C().MAXN) S.hud.note('Pile au maximum : va déposer !', 1500); } break;
        case 'pose_': b = S.bs[S.snap.B.findIndex(function (q) { return q[0] === a; })]; if (b) { v.burst(b.x, 0.6, b.z, { color: ['#FFD23F', '#FFFFFF', b.c], count: mine ? 6 : 3, speed: 4 }); if (e[4] >= 6) v.popText(b.x, 2, b.z, '+' + e[4], '#2EE6A8'); } if (mine) { ctx.tone(620 + (e[0] % 6) * 70, 0.08); ctx.vibrate(10); if (e[5] === 0) ctx.sfx('ding'); else if (e[4] < 6) v.popText(w.x + Math.random() - 0.5, 1.8, w.z, '+' + e[4], '#2EE6A8', { size: 0.8, life: 0.7 }); } break;
        case 'belle': v.popText(w.x, 3, w.z, 'Miam !', '#FFD23F'); if (mine) S.hud.note('Belle pile : +1 par bonbon', 1400); break;
        case 'gicle': v.burst(e[4], 1.6, e[5], { color: TEINTES, count: 8 + e[3] * 2, speed: 6 }); break;
        case 'fonce': v.dust(w.x, 0, w.z, { count: 6, color: '#FFFFFF' }); if (mine) { ctx.sfx('whoosh'); ctx.vibrate(18); } break;
        case 'tampon': v.popText(e[5], 2.3, e[6], ['Paf !', 'Boum !', 'Oups !'][e[0] % 3], '#FFD23F'); choc(e[5], e[6], 1.8); v.flash(e[3], '#FFFFFF', 0.3); if (mine) { ctx.sfx('go'); ctx.vibrate(40); v.shake(0.3); } if (e[3] === me) { ctx.sfx('bad'); ctx.vibrate([60, 30, 60]); v.shake(0.55); if (e[4]) S.hud.note(nm(a) + ' t’a fait lâcher ' + e[4] + ' bonbon' + (e[4] > 1 ? 's' : ''), 1500); } break;
        case 'front': v.burst(e[2], 1, e[3], { color: ['#FFD23F', '#FFFFFF'], count: 14 }); ctx.tone(150, 0.08, 'square'); break;
        case 'alarme': if (e[3] === me) { S.hud.note('L’alarme sonne : ne traîne pas !', 1500); ctx.tone(880, 0.12, 'square'); } if (S.snap.B[a] && S.snap.B[a][0] === me) ctx.vibrate([50, 50, 50]); break;
        case 'vole': b = S.bs[e[3]]; v.popText(b.x, 2.2, b.z, '-' + e[4], '#FF6B81'); if (mine) { ctx.sfx('play'); ctx.vibrate(20); } break;
        case 'ferme': if (S.snap.B[a] && S.snap.B[a][0] === me) S.hud.note('Ta base s’est verrouillée un moment', 1600); ctx.tone(300, 0.1, 'square'); break;
        case 'zap': v.burst(w.x, 1, w.z, { color: ['#3DF5FF', '#FFFFFF'], count: 16 }); v.flash(a, '#3DF5FF', 0.4); if (mine) { S.hud.note('Base cadenassée !', 1300); ctx.sfx('bad'); ctx.vibrate(60); } break;
        case 'stop': if (mine || e[3] === me) { S.hud.big(mine ? 'Voleur stoppé !' : 'Pris !', 1000, mine ? 'go small' : 'bad small'); if (mine) ctx.sfx('win'); } break;
        case 'repere': v.popText(w.x, 2.6, w.z, 'Halte !', '#FF6B81'); if (mine) { S.hud.note('Le vigile t’a vu : file à ta base !', 1600); ctx.sfx('alert'); ctx.vibrate([40, 40, 40]); } break;
        case 'arrete': v.popText(w.x, 2.4, w.z, 'Saisi !', '#FF6B81'); choc(w.x, w.z, 2); if (mine) { S.hud.big('Confisqué !', 1100, 'bad small'); ctx.sfx('bad'); ctx.vibrate(120); v.shake(0.5); } break;
        case 'seme': if (mine) S.hud.note('Vigile semé !', 1200); break;
        case 'robot': v.popText(w.x, 2.4, w.z, 'Bzzz !', '#3DF5FF'); if (mine) ctx.sfx('go'); break;
        case 'cadeau': v.burst(e[4], 0.8, e[5], { color: ['#FF4F8B', '#FFD23F', '#FFFFFF'], count: 14 }); if (mine) { ctx.sfx('ding'); S.hud.note(C().ITEM_N[e[3]], 1700); } break;
        case 'util': if (mine) { ctx.sfx(e[3] === 'gum' || e[3] === 'boite' || e[3] === 'leurre' ? 'play' : 'go'); ctx.vibrate(20); } if (e[3] === 'cadenas') { b = S.bs[S.snap.B.findIndex(function (q) { return q[0] === a; })]; if (b) choc(b.x, b.z, 3); } break;
        case 'colle': v.popText(w.x, 2.2, w.z, 'Collé !', '#FF9FD2'); if (mine) { ctx.sfx('bad'); ctx.vibrate(60); } else if (e[3] === me) ctx.sfx('ding'); break;
        case 'boing': v.popText(e[4], 2.2, e[5], 'Boing !', '#7FC4FF'); v.burst(e[4], 0.7, e[5], { color: ['#3A86FF', '#FFD23F'], count: 18, speed: 8 }); ctx.tone(260, 0.1); ctx.tone(520, 0.18); if (mine) { v.shake(0.4); ctx.vibrate(70); } break;
        case 'leurre': if (mine) S.hud.note('C’était un faux bonbon !', 1500); else if (e[3] === me) { S.hud.note(nm(a) + ' a mordu à ton faux bonbon !', 1600); ctx.sfx('win'); } break;
        case 'boum': v.burst(a, 1, e[3], { color: TEINTES, count: 40, speed: 10, size: 0.26 }); choc(a, e[3], 3); v.popText(a, 2.6, e[3], 'BOUM !', '#FF7A1A', { size: 1.4 }); ctx.tone(70, 0.4, 'sawtooth'); if (e[4] === me) { ctx.sfx('error'); ctx.vibrate(110); v.shake(0.8); } break;
        case 'fond': if (mine && !(S.foT > sn.T)) { S.foT = sn.T + 6; S.hud.note('Ton chocolat fond : il perd de la valeur !', 1500); } break;
        case 'saut': S.pads.forEach(function (p) { if (Math.abs(p.x - w.x) + Math.abs(p.z - w.z) < 2.2) p.b = 1; }); if (mine) { ctx.tone(330, 0.1); ctx.tone(660, 0.14); ctx.vibrate(20); } break;
        case 'pose': v.dust(w.x, 0, w.z, { count: 6, color: '#FFFFFF' }); break;
        case 'event': S.hud.note(EVD[a] || '', 2300); ctx.sfx('turn'); break;
        case 'pose_c': choc(a, e[3], 4); v.dust(a, 0, e[3], { count: 12, color: '#FFFFFF', size: 0.8, speed: 4 }); v.shake(0.4); ctx.tone(80, 0.3, 'sawtooth'); break;
        case 'cogne': S.ck = 1; v.burst(e[3], 1.2, e[4], { color: ['#D98B43', '#FFD23F'], count: 5 * e[5] }); if (mine) { ctx.sfx('tap'); ctx.vibrate(15 * e[5]); } break;
        case 'ouvert': v.confetti(a, 1.6, e[3], { count: 50 }); choc(a, e[3], 4); v.shake(0.35); ctx.sfx('win'); break;
        case 'tchou': v.popText(w.x, 2.4, w.z, 'Tchou !', '#FF6B81'); if (mine) { ctx.sfx('bad'); ctx.vibrate(90); v.shake(0.6); } break;
        case 'rush': S.hud.big('Tout compte double !', 1700, 'go small'); S.hud.note('30 secondes : rien n’est joué', 2200); ctx.sfx('fanfare'); ctx.vibrate([40, 40, 40]); break;
      }
    });
  }
  function unmount() {
    if (!S) return; S.el.classList.remove('bb-root', 'bb-many', 'bb-hot');
    if (S.view) { for (var p in S.pl) oust(p); [S.vm, S.ink, S.dbl, S.mRed, S.mWhite, S.mMe, S.mShade, S.mBeam, S.mBeamR, S.mGlass].forEach(function (m) { if (m) m.dispose(); }); for (var k in S.gl) S.gl[k].dispose(); for (k in S.G) S.G[k].dispose(); [S.disc, S.ring, S.domeG, S.barG].forEach(function (g) { if (g) g.dispose(); }); }
    S.h.dispose(); S.ctl.dispose(); S.hud.dispose(); if (S.x.parentNode) S.x.parentNode.removeChild(S.x); S = null;
  }
  global.BonbonsView = { mount: mount, render: render, unmount: unmount, _dbg: function () { return S; } };
})(typeof window !== 'undefined' ? window : globalThis);
