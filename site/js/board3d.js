/* Fête de poche — mode « Plateau » en 3D (three.js r128 via Skins.loadThree). La logique reste dans plateau.js.
 * Utilisé par board-ui.js (qui garde le plateau 2D en secours si WebGL manque).
 *   Board3D.supported()                 → true si WebGL est disponible
 *   Board3D.mount(el, api, onFail)      api : voir board-ui.js ; onFail() si la 3D ne peut pas démarrer
 *   Board3D.render(snap)                snapshot Plateau.snapshot (~10 Hz)
 *   Board3D.unmount()
 * Aucun accès au DOM au chargement.
 */
(function (global) {
  'use strict';
  var INK = '#1E1A3A';
  var SC = 0.36;            // repère 0..100 de Plateau.layout → unités du monde
  var TR = 1.05;            // rayon d'une case
  var v = null;

  var ART = {
    bonbons: { sky: '#8BE6F4', sky2: '#2E9FCB', fog: '#9FE3F2', base: '#3FB4D6', shallow: '#7FDDEB', land: '#FFB8D8', land2: '#FF94C4', side: '#E784B3', road: '#FFF4E0', edge: '#C25A8E', light: '#FFFFFF', ground: '#E784B3' },
    foraine: { sky: '#BFE8FF', sky2: '#79C2EC', fog: '#CBEBFF', base: '#5FAE48', shallow: '#78C25C', land: '#C4EB98', land2: '#A6DB76', side: '#8A6A44', road: '#F6E3B4', edge: '#7A5A36', light: '#FFF8E6', ground: '#4E9A3A' },
    lune: { sky: '#2A1F63', sky2: '#06041A', fog: '#140F36', base: '#6E6A8C', shallow: '#7E7A9C', land: '#CFCCE0', land2: '#B3AFC9', side: '#5D5980', road: '#EDEBF7', edge: '#3E3A60', light: '#DDE6FF', ground: '#4A4670' }
  };
  var TILE = { s: '#FFF4E0', b: '#3A86FF', r: '#FF5D5D', e: '#2EE6A8', c: '#FFD23F', w: '#9B5DE5' };
  var TILE_N = { s: 'Départ', b: '+3 pièces', r: '−3 pièces', e: 'Événement', c: 'Objet', w: 'Trou de ver' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function shade(h, f) { return global.Skins ? global.Skins.shade(h, f) : h; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function nameOf(pid) { var p = v && v.api.player(pid); return p ? p.name : '?'; }

  function supported() {
    try {
      if (typeof document === 'undefined' || !global.WebGLRenderingContext) return false;
      if (global.location && /[?&]board2d=1/.test(global.location.search)) return false;
      var c = document.createElement('canvas');
      return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
    } catch (e) { return false; }
  }

  /* ------------------------------ fusion de géométries (décor statique) ------------------------------ */
  function Merger(T) { this.T = T; this.pos = []; this.col = []; this.c = new T.Color(); this.a = new T.Vector3(); this.b = new T.Vector3(); this.d = new T.Vector3(); }
  Merger.prototype.add = function (geo, m, color) {
    var g = geo.index ? (geo.userData.ni || (geo.userData.ni = geo.toNonIndexed())) : geo;
    var pa = g.attributes.position.array, P = this.pos, C = this.col, A = this.a, B = this.b, Dd = this.d;
    for (var i = 0, f = 0; i < pa.length; i += 9, f++) {
      A.set(pa[i], pa[i + 1], pa[i + 2]).applyMatrix4(m); B.set(pa[i + 3], pa[i + 4], pa[i + 5]).applyMatrix4(m); Dd.set(pa[i + 6], pa[i + 7], pa[i + 8]).applyMatrix4(m);
      P.push(A.x, A.y, A.z, B.x, B.y, B.z, Dd.x, Dd.y, Dd.z);
      var c = this.c.set(typeof color === 'function' ? color(f) : color);
      for (var k = 0; k < 3; k++) C.push(c.r, c.g, c.b);
    }
  };
  Merger.prototype.mesh = function (mat) {
    var T = this.T, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return new T.Mesh(g, mat);
  };
  var O3 = null;
  function M4(x, y, z, sx, sy, sz, rx, ry, rz) {
    O3.position.set(x, y, z); O3.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    O3.rotation.set(rx || 0, ry || 0, rz || 0); O3.updateMatrix();
    return O3.matrix;
  }
  function canvasTex(T, w, h, draw) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    var t = new T.CanvasTexture(cv);
    t.anisotropy = 4;
    return t;
  }
  var GEO = null;
  function geos(T) {
    if (GEO && GEO.T === T) return GEO;
    GEO = {
      T: T, box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 12), cyl6: new T.CylinderGeometry(0.5, 0.5, 1, 6), cyl16: new T.CylinderGeometry(0.5, 0.5, 1, 16),
      cone: new T.ConeGeometry(0.5, 1, 10), cone6: new T.ConeGeometry(0.5, 1, 6), cone8: new T.ConeGeometry(0.5, 1, 8), sph: new T.SphereGeometry(0.5, 10, 8), ico: new T.IcosahedronGeometry(0.5, 0),
      ico1: new T.IcosahedronGeometry(0.5, 1), dode: new T.DodecahedronGeometry(0.5, 0), tor: new T.TorusGeometry(0.5, 0.12, 6, 18), half: new T.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      plane: new T.PlaneGeometry(1, 1), circle: new T.CircleGeometry(0.5, 20), ring: new T.RingGeometry(0.78, 1, 32), octa: new T.OctahedronGeometry(0.5, 0)
    };
    return GEO;
  }

  /* ------------------------------ montage ------------------------------ */
  function mount(root, api, onFail) {
    root.classList.add('b3-on');
    root.innerHTML = '<div class="b3">' +
      '<canvas class="b3-cv"></canvas>' +
      '<div class="b3-hud">' +
      '<div class="b3-top"><span class="b3-chip turn" id="b3-turn"></span><span class="b3-chip next" id="b3-next"></span><span class="b3-chip cost" id="b3-cost"></span></div>' +
      '<ol class="b3-rank" id="b3-rank"></ol>' +
      '<div class="b3-feed" id="b3-feed" aria-live="polite"></div>' +
      '<div class="b3-big" id="b3-big"></div>' +
      '</div>' +
      '<div class="b3-me" id="b3-me"></div>' +
      '<button class="b3-view" id="b3-view" aria-label="Vue d’ensemble" title="Vue d’ensemble"><svg viewBox="0 0 32 32"><path d="M4 9 L12 5 L20 9 L28 5 V23 L20 27 L12 23 L4 27 Z" fill="#FFF4E0" stroke="#1E1A3A" stroke-width="2.6" stroke-linejoin="round"/><path d="M12 5 V23 M20 9 V27" stroke="#1E1A3A" stroke-width="2.2"/></svg></button>' +
      '<div class="b3-load">Chargement du plateau 3D…</div>' +
      '</div>';
    var el = root.querySelector('.b3');
    v = {
      root: root, el: el, api: api, onFail: onFail, token: {}, q: function (s) { return el.querySelector(s); },
      snap: null, mapId: null, T: null, chars: {}, tiles: [], tp: [], fx: [], useItem: false, rolledAt: 0, lastMsg: 0,
      itemAt: {}, viewOver: false, holdOver: 0, inset: { t: 0, b: 0, l: 0, r: 0 }, measured: 0, size: '', lastT: 0, time: 0,
      starIdx: null, hudKey: {}, bigT: 0
    };
    v.onClick = function (e) {
      var b = e.target.closest('[data-bd],#b3-view'); if (!b || !v) return;
      if (b.id === 'b3-view') { v.viewOver = !v.viewOver; b.classList.toggle('on', v.viewOver); api.sfx('tap'); return; }
      if (b.dataset.bd === 'roll') doRoll();
      else if (b.dataset.bd === 'item') { v.useItem = !v.useItem; api.sfx('tap'); renderMe(v.snap, true); }
    };
    v.onKey = function (e) {
      if (!v || e.repeat) return;
      var t = e.target && e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA') return;
      if (e.key === ' ' || e.key === 'Enter') { if (canRoll()) { e.preventDefault(); doRoll(); } }
      else if (e.key === 'v' || e.key === 'V') { v.viewOver = !v.viewOver; v.q('#b3-view').classList.toggle('on', v.viewOver); }
    };
    el.addEventListener('click', v.onClick);
    global.addEventListener('keydown', v.onKey);
    var tok = v.token;
    global.Skins.loadThree().then(function (T) { if (v && v.token === tok) init3D(T); })
      .catch(function () { if (v && v.token === tok) fail(); });
    v.raf = requestAnimationFrame(frame);
  }
  function fail() { var f = v && v.onFail; unmount(); if (f) f(); }

  function canRoll() { var s = v.snap; return !!(s && s.ph === 'roll' && s.pl[v.api.me] && !s.pl[v.api.me].r && !v.rolledAt); }
  function doRoll() {
    if (!canRoll()) return;
    v.api.send({ _b: { a: 'roll', use: v.useItem } }); v.api.sfx('draw'); v.api.vibrate(30);
    v.rolledAt = performance.now();
    var ch = v.chars[v.api.me];
    if (ch) { ch.die.mode = 'spin'; ch.die.spinT = 0; ch.jump = 1; }
    renderMe(v.snap, true);
  }

  function init3D(T) {
    v.T = T; O3 = new T.Object3D();
    var mobile = global.matchMedia && matchMedia('(pointer: coarse)').matches, dpr = global.devicePixelRatio || 1, r;
    try { r = new T.WebGLRenderer({ canvas: v.q('.b3-cv'), antialias: !mobile || dpr < 2, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { fail(); return; }
    r.setPixelRatio(Math.min(dpr, mobile ? 1.5 : 2)); r.setClearColor(0x000000, 0);
    v.renderer = r;
    v.scene = new T.Scene();
    v.camera = new T.PerspectiveCamera(46, 1, 0.1, 600);
    v.camPos = new T.Vector3(0, 40, 40); v.camLook = new T.Vector3(0, 0, 0); v.camInit = false;
    v.tmpV = new T.Vector3(); v.tmpV2 = new T.Vector3();
    v.hemi = new T.HemisphereLight(0xffffff, 0x444466, 0.8); v.scene.add(v.hemi);
    v.sun = new T.DirectionalLight(0xffffff, 0.75); v.sun.position.set(-8, 20, 10); v.scene.add(v.sun);
    v.q('.b3-load').classList.add('hidden');
    if (v.snap) sync(v.snap, null);
  }

  /* ------------------------------ monde ------------------------------ */
  function tilePos(i) { return v.tp[((i % v.tp.length) + v.tp.length) % v.tp.length]; }
  function buildWorld(mapId) {
    var T = v.T, G = geos(T), A = ART[mapId] || ART.bonbons, P = global.Plateau;
    if (v.world) { disposeObj(v.world); v.scene.remove(v.world); }
    var W = new T.Group(); v.world = W; v.scene.add(W);
    v.art = A; v.anim = [];
    v.el.style.background = 'radial-gradient(ellipse at 50% 18%, ' + A.sky + ' 0%, ' + A.sky2 + ' 78%)';
    v.el.dataset.map = mapId;
    v.scene.fog = new T.Fog(new T.Color(A.fog), 70, 230);
    v.hemi.color.set(A.light); v.hemi.groundColor.set(shade(A.ground, -0.3)); v.hemi.intensity = mapId === 'lune' ? 0.9 : 0.78;
    v.sun.color.set(A.light); v.sun.intensity = mapId === 'lune' ? 0.6 : 0.72;

    var lay = P.layout(mapId), sp = P.spaces(mapId);
    v.sp = sp;
    v.tp = lay.map(function (p) { return { x: (p.x - 50) * SC, z: (p.y - 50) * SC }; });
    var cx = 0, cz = 0; v.tp.forEach(function (p) { cx += p.x; cz += p.z; }); cx /= v.tp.length; cz /= v.tp.length;
    v.center = { x: cx, z: cz };
    var rnd = rng(hashStr(mapId));
    var vmat = new T.MeshLambertMaterial({ vertexColors: true });
    var M = new Merger(T);

    // île : contour = boucle des cases élargie, lissée
    function ring(k, add) {
      var pts = v.tp.map(function (p) { var dx = p.x - cx, dz = p.z - cz, l = Math.sqrt(dx * dx + dz * dz) || 1, L = l * k + add; return new T.Vector3(cx + dx / l * L, 0, cz + dz / l * L); });
      return new T.CatmullRomCurve3(pts, true, 'centripetal').getPoints(120);
    }
    function shapeOf(pts) { return new T.Shape(pts.map(function (p) { return new T.Vector2(p.x, -p.z); })); }
    var outer = ring(1, 4.4);
    v.outer = outer;
    var depth = mapId === 'bonbons' ? 1.1 : 0.7;
    var isl = new T.ExtrudeGeometry(shapeOf(outer), { depth: depth, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.45, bevelSegments: 2, curveSegments: 4 });
    var islM = new T.Mesh(isl, [new T.MeshLambertMaterial({ color: A.land }), new T.MeshLambertMaterial({ color: A.side })]);
    islM.rotation.x = -Math.PI / 2; islM.position.y = -(depth + 0.25); W.add(islM);
    var inner = new T.Mesh(new T.ShapeGeometry(shapeOf(ring(0.58, 0))), new T.MeshLambertMaterial({ color: A.land2 }));
    inner.rotation.x = -Math.PI / 2; inner.position.y = 0.01; W.add(inner);
    // sol / mer
    var base = new T.Mesh(new T.CircleGeometry(220, 48), new T.MeshLambertMaterial({ color: A.base }));
    base.rotation.x = -Math.PI / 2; base.position.y = -depth - 0.2; W.add(base);
    var sh = new T.Mesh(new T.ShapeGeometry(shapeOf(ring(1, 7.5))), new T.MeshLambertMaterial({ color: A.shallow }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = -depth - 0.15; W.add(sh);
    if (mapId === 'bonbons') v.anim.push({ o: sh, k: 'tide' });

    // chemin entre les cases
    for (var i = 0; i < v.tp.length; i++) {
      var a = v.tp[i], b = v.tp[(i + 1) % v.tp.length], dx = b.x - a.x, dz = b.z - a.z, L = Math.sqrt(dx * dx + dz * dz), ang = Math.atan2(dx, dz);
      M.add(G.box, M4((a.x + b.x) / 2, 0.05, (a.z + b.z) / 2, 1.05, 0.1, L, 0, ang, 0), A.edge);
      M.add(G.box, M4((a.x + b.x) / 2, 0.09, (a.z + b.z) / 2, 0.72, 0.1, L, 0, ang, 0), A.road);
      // petits points (traces) sur le chemin
      for (var k = 1; k <= 2; k++) { var t = k / 3; M.add(G.cyl, M4(a.x + dx * t, 0.15, a.z + dz * t, 0.26, 0.04, 0.26), shade(A.road, -0.18)); }
    }
    // cases
    v.tiles = [];
    var decalMats = {};
    sp.forEach(function (ty, i) {
      var p = v.tp[i], col = TILE[ty] || TILE.b, g = new T.Group();
      g.position.set(p.x, 0, p.z);
      M.add(G.cyl16, M4(p.x, 0.07, p.z, TR * 2.32, 0.14, TR * 2.32), INK);
      var body = new T.Mesh(G.cyl16, [new T.MeshLambertMaterial({ color: shade(col, -0.28) }), new T.MeshLambertMaterial({ color: col }), new T.MeshLambertMaterial({ color: shade(col, -0.28) })]);
      body.scale.set(TR * 2, 0.36, TR * 2); body.position.y = 0.32; g.add(body);
      if (!decalMats[ty]) decalMats[ty] = new T.MeshBasicMaterial({ map: decalTex(T, ty), transparent: true, depthWrite: false });
      var dg = new T.Group(), dec = new T.Mesh(G.plane, decalMats[ty]); dec.rotation.x = -Math.PI / 2; dec.position.y = 0.505; dec.scale.set(TR * 1.9, TR * 1.9, 1); dg.add(dec); g.add(dg);
      // emblème 3D des cases spéciales, côté extérieur
      var ox = p.x - cx, oz = p.z - cz, ol = Math.sqrt(ox * ox + oz * oz) || 1; ox /= ol; oz /= ol;
      var ex = ox * 1.55, ez = oz * 1.55;
      if (ty === 'c') {
        var gift = new T.Group(); gift.position.set(ex, 0.25, ez);
        var gb = new T.Mesh(G.box, new T.MeshLambertMaterial({ color: '#FF4F9A' })); gb.scale.set(0.62, 0.5, 0.62); gb.position.y = 0.25; gift.add(gb);
        var gl = new T.Mesh(G.box, new T.MeshLambertMaterial({ color: '#FF7BB5' })); gl.scale.set(0.7, 0.14, 0.7); gl.position.y = 0.55; gift.add(gl);
        var rb = new T.MeshLambertMaterial({ color: '#FFF4E0' });
        var r1 = new T.Mesh(G.box, rb); r1.scale.set(0.14, 0.66, 0.72); r1.position.y = 0.3; gift.add(r1);
        var r2 = new T.Mesh(G.box, rb); r2.scale.set(0.72, 0.66, 0.14); r2.position.y = 0.3; gift.add(r2);
        var bow = new T.Mesh(G.tor, rb); bow.scale.set(0.28, 0.28, 0.5); bow.position.y = 0.72; gift.add(bow);
        g.add(gift); v.anim.push({ o: gift, k: 'bob', ph: i, amp: 0.08, spin: 0.6 });
      } else if (ty === 'e') {
        var qb = new T.Mesh(G.box, [0, 1, 2, 3, 4, 5].map(function () { return new T.MeshLambertMaterial({ map: qTex(T) }); }));
        qb.scale.set(0.62, 0.62, 0.62); qb.position.set(ex, 1.0, ez); g.add(qb);
        v.anim.push({ o: qb, k: 'bob', ph: i, amp: 0.15, spin: 1.1, y0: 1.0 });
      } else if (ty === 'w') {
        var por = new T.Group(); por.position.set(ex * 0.9, 0.95, ez * 0.9); por.rotation.y = Math.atan2(ox, oz) + Math.PI / 2;
        var pr = new T.Mesh(G.tor, new T.MeshLambertMaterial({ color: '#C79BFF', emissive: '#4A1A8A' })); pr.scale.set(1.25, 1.25, 1.6); por.add(pr);
        var pd = new T.Mesh(G.circle, new T.MeshBasicMaterial({ color: '#2B0E5A', transparent: true, opacity: 0.85, side: T.DoubleSide })); pd.scale.set(1.15, 1.15, 1); por.add(pd);
        var sw = new T.Mesh(G.ring, new T.MeshBasicMaterial({ color: '#E2C8FF', side: T.DoubleSide, transparent: true, opacity: 0.8 })); sw.scale.set(0.42, 0.42, 1); sw.position.z = 0.01; por.add(sw);
        g.add(por); v.anim.push({ o: sw, k: 'spinz', sp: 3 }); v.anim.push({ o: pr, k: 'spinz', sp: -1 });
      } else if (ty === 's') {
        var arch = new T.Group(); arch.rotation.y = Math.atan2(v.tp[1].x - p.x, v.tp[1].z - p.z) + Math.PI / 2;
        var pm = new T.MeshLambertMaterial({ color: '#FFF4E0' }), pm2 = new T.MeshLambertMaterial({ color: '#FF4F9A' });
        [-1, 1].forEach(function (s) { var po = new T.Mesh(G.cyl, s < 0 ? pm2 : pm); po.scale.set(0.16, 3.4, 0.16); po.position.set(s * 1.25, 1.7, 0); arch.add(po); });
        var ban = new T.Mesh(G.box, new T.MeshLambertMaterial({ map: bannerTex(T) })); ban.scale.set(2.9, 0.6, 0.1); ban.position.y = 3.4; arch.add(ban);
        g.add(arch);
      }
      W.add(g);
      v.tiles.push({ g: g, dg: dg, body: body, bump: 0, ty: ty });
    });

    // décor du plateau
    var placed = [];
    function free(x, z, r) {
      for (var i = 0; i < v.tp.length; i++) { var p = v.tp[i], q = v.tp[(i + 1) % v.tp.length]; if (segDist(x, z, p.x, p.z, q.x, q.z) < r + 1.5) return false; }
      for (var j = 0; j < placed.length; j++) { var d = placed[j]; if (Math.hypot(d.x - x, d.z - z) < r + d.r) return false; }
      return true;
    }
    function spot(rMin, rMax, r, tries) {
      for (var t = 0; t < (tries || 40); t++) {
        var a = rnd() * Math.PI * 2, R = lerp(rMin, rMax, Math.sqrt(rnd()));
        var x = cx + Math.cos(a) * R * 1.12, z = cz + Math.sin(a) * R;
        if (inside(outer, x, z, 1.2) && free(x, z, r)) { placed.push({ x: x, z: z, r: r }); return { x: x, z: z }; }
      }
      return null;
    }
    function spotOut(r) { // autour de l'île (sur le sol / dans l'eau)
      for (var t = 0; t < 30; t++) { var a = rnd() * Math.PI * 2, R = 20 + rnd() * 26, x = cx + Math.cos(a) * R * 1.15, z = cz + Math.sin(a) * R; if (!inside(outer, x, z, -2.5)) return { x: x, z: z }; }
      return null;
    }
    placed.push({ x: cx, z: cz, r: 4.2 });
    var D = DECOR[mapId] || DECOR.bonbons;
    D.center(T, G, M, W, cx, cz, rnd);
    var n, s;
    for (n = 0; n < 16; n++) { s = spot(5, 11, 0.9); if (s) D.small(T, G, M, W, s.x, s.z, rnd); }
    for (n = 0; n < 7; n++) { s = spot(4, 10, 1.6); if (s) D.big(T, G, M, W, s.x, s.z, rnd); }
    for (n = 0; n < 26; n++) { s = spot(13.5, 17.5, 0.8); if (s) D.low(T, G, M, W, s.x, s.z, rnd); }
    for (n = 0; n < 14; n++) { s = spotOut(2); if (s) D.far(T, G, M, W, s.x, s.z, rnd); }
    var stat = M.mesh(vmat); W.add(stat);

    // étoile
    v.star = makeStar(T, G); W.add(v.star.g);
    v.starIdx = null;
    // bornes pour la vue d'ensemble
    v.fitPts = [];
    v.tp.forEach(function (p) {
      var ox = p.x - cx, oz = p.z - cz, ol = Math.sqrt(ox * ox + oz * oz) || 1;
      v.fitPts.push(new T.Vector3(p.x + ox / ol * 1.6, 0, p.z + oz / ol * 1.6), new T.Vector3(p.x, 2.3, p.z));
    });
    v.measured = 0;
  }
  function segDist(px, pz, ax, az, bx, bz) {
    var dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  }
  function inside(pts, x, z, margin) {
    var c = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var a = pts[i], b = pts[j];
      if (((a.z > z) !== (b.z > z)) && (x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x)) c = !c;
    }
    if (!c) return false;
    if (margin > 0) for (var k = 0; k < pts.length; k += 3) if (Math.hypot(pts[k].x - x, pts[k].z - z) < margin) return false;
    return true;
  }

  /* textures */
  function txt(g, t, size, y, fill) {
    g.font = '400 ' + size + 'px "Bagel Fat One", "Arial Rounded MT Bold", "Arial Black", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = size * 0.2; g.strokeStyle = INK; g.strokeText(t, 0, y);
    g.fillStyle = fill || '#fff'; g.fillText(t, 0, y);
  }
  function decalTex(T, ty) {
    return canvasTex(T, 256, 256, function (g) {
      g.translate(128, 128);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 112, 0, Math.PI * 2); g.stroke();
      if (ty === 'b' || ty === 'r') {
        g.fillStyle = ty === 'b' ? '#FFD23F' : '#B8B1C8'; g.strokeStyle = INK; g.lineWidth = 8;
        g.beginPath(); g.arc(0, -38, 34, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = ty === 'b' ? '#E0A800' : '#8E879E'; g.lineWidth = 6; g.beginPath(); g.arc(0, -38, 21, 0, Math.PI * 2); g.stroke();
        txt(g, ty === 'b' ? '+3' : '−3', 82, 42);
      } else if (ty === 'e') txt(g, '?', 170, 12);
      else if (ty === 'c') {
        g.fillStyle = '#FF4F9A'; g.strokeStyle = INK; g.lineWidth = 9;
        g.fillRect(-58, -22, 116, 82); g.strokeRect(-58, -22, 116, 82);
        g.fillRect(-68, -50, 136, 32); g.strokeRect(-68, -50, 136, 32);
        g.fillStyle = '#FFF4E0'; g.fillRect(-12, -50, 24, 110);
        g.beginPath(); g.moveTo(0, -50); g.bezierCurveTo(-40, -100, -70, -60, 0, -50); g.bezierCurveTo(70, -60, 40, -100, 0, -50); g.stroke();
      } else if (ty === 'w') {
        g.strokeStyle = '#fff'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath();
        for (var a = 0; a < Math.PI * 5; a += 0.1) { var r = 8 + a * 6.5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.stroke();
      } else if (ty === 's') {
        for (var y = 0; y < 4; y++) for (var x = 0; x < 6; x++) { g.fillStyle = (x + y) % 2 ? INK : '#fff'; g.fillRect(-66 + x * 22, -78 + y * 22, 22, 22); }
        g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(-66, -78, 132, 88);
        txt(g, 'DÉPART', 46, 50, '#FF4F9A');
      }
    });
  }
  var QTEX = null;
  function qTex(T) {
    if (QTEX && QTEX.T === T) return QTEX.t;
    QTEX = { T: T, t: canvasTex(T, 128, 128, function (g) { g.fillStyle = '#2EE6A8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = INK; g.lineWidth = 10; g.strokeRect(5, 5, 118, 118); g.translate(64, 64); txt(g, '?', 92, 6); }) };
    return QTEX.t;
  }
  function bannerTex(T) {
    return canvasTex(T, 256, 64, function (g) { g.fillStyle = '#FFD23F'; g.fillRect(0, 0, 256, 64); g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(4, 4, 248, 56); g.translate(128, 34); txt(g, 'DÉPART', 40, 0, '#FF4F9A'); });
  }
  var PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
  var DIEMATS = null;
  function dieMats(T) {
    if (DIEMATS && DIEMATS.T === T) return DIEMATS.m;
    var order = [2, 5, 1, 6, 3, 4]; // +x −x +y −y +z −z
    DIEMATS = { T: T, m: order.map(function (n) {
      return new T.MeshLambertMaterial({ map: canvasTex(T, 128, 128, function (g) {
        g.fillStyle = INK; g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#FFFDF7'; g.beginPath(); if (g.roundRect) g.roundRect(6, 6, 116, 116, 22); else g.rect(6, 6, 116, 116); g.fill();
        g.fillStyle = n === 1 ? '#FF4F9A' : INK;
        PIPS[n].forEach(function (p) { g.beginPath(); g.arc(p[0] * 1.28, p[1] * 1.28, n === 1 ? 15 : 11, 0, Math.PI * 2); g.fill(); });
      }) });
    }) };
    return DIEMATS.m;
  }
  function makeDie(T) {
    var G = geos(T), g = new T.Group(), m = new T.Mesh(G.box, dieMats(T));
    m.scale.set(0.62, 0.62, 0.62); g.add(m); g.visible = false;
    return { g: g, m: m, mode: 'off', val: 0, spinT: 0, settle: 0, q0: new T.Quaternion(), q1: new T.Quaternion() };
  }
  function faceQuat(T, n, out) {
    var e = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [0, 0, Math.PI / 2], 5: [0, 0, -Math.PI / 2], 3: [-Math.PI / 2, 0, 0], 4: [Math.PI / 2, 0, 0] }[n] || [0, 0, 0];
    out.setFromEuler(new T.Euler(e[0], e[1], e[2]));
    var tilt = new T.Quaternion().setFromEuler(new T.Euler(0.62, 0, 0));
    return out.premultiply(tilt);
  }
  function makeStar(T, G) {
    var sh = new T.Shape();
    for (var i = 0; i < 10; i++) { var a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.42 : 0.95; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    var geo = new T.ExtrudeGeometry(sh, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 }); geo.center();
    var g = new T.Group(), inner = new T.Group();
    var st = new T.Mesh(geo, new T.MeshLambertMaterial({ color: '#FFD23F', emissive: '#7A5200' }));
    inner.add(st);
    var eyeM = new T.MeshBasicMaterial({ color: INK });
    [-0.17, 0.17].forEach(function (x) { var e = new T.Mesh(G.sph, eyeM); e.scale.set(0.1, 0.17, 0.06); e.position.set(x, 0.08, 0.24); inner.add(e); });
    inner.scale.setScalar(1.45); g.add(inner);
    var glow = new T.Mesh(G.circle, new T.MeshBasicMaterial({ color: '#FFE680', transparent: true, opacity: 0.55, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.scale.set(3, 3, 1); glow.position.y = 0.52;
    var beam = new T.Mesh(new T.CylinderGeometry(0.75, 1.0, 9, 16, 1, true), new T.MeshBasicMaterial({ color: '#FFF3A0', transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide }));
    beam.position.y = 4.5;
    var base = new T.Group(); base.add(glow); base.add(beam);
    return { g: g, inner: inner, base: base, anim: null, hidden: false, pending: null, scale: 1 };
  }

  /* ------------------------------ décors par plateau ------------------------------ */
  var CANDY = ['#FF4F9A', '#3A86FF', '#FFD23F', '#2EE6A8', '#9B5DE5', '#FF8A3D'];
  function stripes(a, b, n) { return function (f) { return Math.floor(f / (n || 2)) % 2 ? a : b; }; }
  var DECOR = {
    bonbons: {
      center: function (T, G, M, W, x, z) {
        // gâteau à étages + sucette géante qui tourne
        M.add(G.cyl16, M4(x, 0.6, z, 6.4, 1.2, 6.4), '#FFB0D2'); M.add(G.cyl16, M4(x, 1.25, z, 6.6, 0.25, 6.6), '#FFF4E0');
        M.add(G.cyl16, M4(x, 1.9, z, 4.6, 1.1, 4.6), '#9B5DE5'); M.add(G.cyl16, M4(x, 2.5, z, 4.8, 0.22, 4.8), '#FFF4E0');
        for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2; M.add(G.sph, M4(x + Math.cos(a) * 3.1, 1.35, z + Math.sin(a) * 3.1, 0.5), CANDY[i % CANDY.length]); }
        M.add(G.cyl, M4(x, 4.2, z, 0.22, 3.4, 0.22), '#FFFDF7');
        var pop = new T.Group(); pop.position.set(x, 6.4, z);
        var disc = new T.Mesh(G.cyl16, new T.MeshLambertMaterial({ color: '#FF4F9A' })); disc.scale.set(3, 0.5, 3); disc.rotation.x = Math.PI / 2; pop.add(disc);
        var sw = new T.Mesh(G.tor, new T.MeshLambertMaterial({ color: '#FFF4E0' })); sw.scale.set(1.9, 1.9, 1.6); pop.add(sw);
        var sw2 = new T.Mesh(G.tor, new T.MeshLambertMaterial({ color: '#FFD23F' })); sw2.scale.set(0.95, 0.95, 1.8); pop.add(sw2);
        W.add(pop); v.anim.push({ o: pop, k: 'spiny', sp: 0.5 });
      },
      small: function (T, G, M, W, x, z, r) {
        var c = CANDY[Math.floor(r() * CANDY.length)], k = r();
        if (k < 0.45) { M.add(G.cone8, M4(x, 0.35, z, 0.9, 0.7, 0.9), c); M.add(G.sph, M4(x, 0.62, z, 0.5, 0.3, 0.5), shade(c, 0.35)); }
        else if (k < 0.75) { M.add(G.cyl, M4(x, 0.55, z, 0.09, 1.1, 0.09), '#FFFDF7'); M.add(G.cyl16, M4(x, 1.25, z, 0.85, 0.2, 0.85, Math.PI / 2, r() * 3, 0), c); M.add(G.tor, M4(x, 1.25, z, 0.5, 0.5, 0.6, 0, 0, 0), '#FFF4E0'); }
        else { M.add(G.sph, M4(x, 0.3, z, 0.6), c); M.add(G.cone6, M4(x - 0.45, 0.3, z, 0.4, 0.4, 0.4, 0, 0, Math.PI / 2), shade(c, -0.15)); M.add(G.cone6, M4(x + 0.45, 0.3, z, 0.4, 0.4, 0.4, 0, 0, -Math.PI / 2), shade(c, -0.15)); }
      },
      low: function (T, G, M, W, x, z, r) { var c = CANDY[Math.floor(r() * CANDY.length)]; M.add(G.cone8, M4(x, 0.25, z, 0.7, 0.5, 0.7), c); M.add(G.sph, M4(x, 0.45, z, 0.4, 0.22, 0.4), shade(c, 0.35)); },
      big: function (T, G, M, W, x, z, r) {
        if (r() < 0.5) { // sucre d'orge
          for (var i = 0; i < 6; i++) M.add(G.cyl, M4(x, 0.25 + i * 0.4, z, 0.36, 0.4, 0.36), i % 2 ? '#FFFDF7' : '#FF4F5E');
          var hook = new T.TorusGeometry(0.45, 0.18, 6, 10, Math.PI); M.add(hook, M4(x + 0.45, 2.45, z, 1), '#FF4F5E');
        } else { // petit gâteau
          M.add(G.cone, M4(x, 0.5, z, 1.5, 1, 1.5, Math.PI), CANDY[Math.floor(r() * 6)]);
          M.add(G.sph, M4(x, 1.15, z, 1.7, 1.0, 1.7), '#FFF4E0'); M.add(G.sph, M4(x, 1.8, z, 0.5), '#FF3355');
        }
      },
      far: function (T, G, M, W, x, z, r) { // îlots de barbe à papa sur l'eau
        var c = r() < 0.5 ? '#FFC2E0' : '#BFE6FF', s = 1.6 + r() * 2;
        M.add(G.ico1, M4(x, -0.6, z, s * 2, s * 1.2, s * 2), c); M.add(G.ico1, M4(x + s * 0.6, -0.4, z, s * 1.3, s, s * 1.3), shade(c, 0.2));
      }
    },
    foraine: {
      center: function (T, G, M, W, x, z) {
        // grande roue
        [-0.7, 0.7].forEach(function (dz) { M.add(G.box, M4(x - 1.0, 3.2, z + dz, 0.3, 6.8, 0.3, 0, 0, -0.3), '#FFFDF7'); M.add(G.box, M4(x + 1.0, 3.2, z + dz, 0.3, 6.8, 0.3, 0, 0, 0.3), '#FFFDF7'); });
        M.add(G.box, M4(x, 0.2, z, 3.6, 0.4, 3.2), '#FF4F9A');
        var wheel = new T.Group(); wheel.position.set(x, 6.4, z);
        var rim = new T.Mesh(G.tor, new T.MeshLambertMaterial({ color: '#FF4F9A' })); rim.scale.set(9, 9, 1.2); wheel.add(rim);
        var rim2 = new T.Mesh(G.tor, new T.MeshLambertMaterial({ color: '#FFD23F' })); rim2.scale.set(4.4, 4.4, 1); wheel.add(rim2);
        var spokeM = new T.MeshLambertMaterial({ color: '#FFFDF7' }), cabs = [];
        for (var i = 0; i < 8; i++) {
          var a = i / 8 * Math.PI * 2, sp = new T.Mesh(G.box, spokeM); sp.scale.set(0.12, 9, 0.12); sp.rotation.z = a; wheel.add(sp);
          var cab = new T.Group(); cab.position.set(Math.cos(a) * 4.5, Math.sin(a) * 4.5, 0);
          var cb = new T.Mesh(G.box, new T.MeshLambertMaterial({ color: CANDY[i % 6] })); cb.scale.set(0.9, 0.7, 0.9); cb.position.y = -0.55; cab.add(cb);
          var ct = new T.Mesh(G.cone6, new T.MeshLambertMaterial({ color: '#FFF4E0' })); ct.scale.set(1.1, 0.4, 1.1); ct.position.y = -0.05; cab.add(ct);
          wheel.add(cab); cabs.push(cab);
        }
        var hub = new T.Mesh(G.cyl16, new T.MeshLambertMaterial({ color: '#FFD23F' })); hub.scale.set(0.9, 2.2, 0.9); hub.rotation.x = Math.PI / 2; wheel.add(hub);
        W.add(wheel); v.anim.push({ o: wheel, k: 'wheel', cabs: cabs, sp: 0.25 });
      },
      small: function (T, G, M, W, x, z, r) {
        var k = r();
        if (k < 0.5) { M.add(G.cyl6, M4(x, 0.4, z, 0.25, 0.8, 0.25), '#8A5A2B'); M.add(G.ico1, M4(x, 1.3, z, 1.3), r() < 0.5 ? '#4FB04A' : '#6CC85A'); }
        else if (k < 0.75) { // ballon
          var b = new T.Group(); b.position.set(x, 0, z);
          var c = CANDY[Math.floor(r() * 6)], ba = new T.Mesh(G.sph, new T.MeshLambertMaterial({ color: c })); ba.scale.set(0.7, 0.85, 0.7); ba.position.y = 2.3; b.add(ba);
          var st = new T.Mesh(G.cyl6, new T.MeshBasicMaterial({ color: INK })); st.scale.set(0.03, 1.9, 0.03); st.position.y = 0.95; b.add(st);
          W.add(b); v.anim.push({ o: b, k: 'bob', ph: x * 3, amp: 0.25, spin: 0, y0: 0 });
        } else { M.add(G.box, M4(x, 0.35, z, 0.9, 0.7, 0.6), '#FFD23F'); M.add(G.box, M4(x, 0.85, z, 1.1, 0.3, 0.8), '#FF4F5E'); }
      },
      low: function (T, G, M, W, x, z, r) { M.add(G.ico, M4(x, 0.25, z, 0.9, 0.55, 0.9), '#4E9A3A'); M.add(G.sph, M4(x + 0.2, 0.5, z, 0.22), CANDY[Math.floor(r() * 6)]); M.add(G.sph, M4(x - 0.25, 0.45, z + 0.1, 0.2), '#FFF4E0'); },
      big: function (T, G, M, W, x, z, r) { // chapiteau rayé
        var c = CANDY[Math.floor(r() * 4)];
        M.add(G.cyl16, M4(x, 0.75, z, 2.8, 1.5, 2.8), stripes(c, '#FFFDF7', 2));
        M.add(G.cone, M4(x, 2.3, z, 3.2, 1.6, 3.2), stripes(c, '#FFFDF7', 1));
        M.add(G.cyl6, M4(x, 3.4, z, 0.06, 0.8, 0.06), INK); M.add(G.box, M4(x + 0.25, 3.65, z, 0.5, 0.3, 0.04), '#FFD23F');
      },
      far: function (T, G, M, W, x, z, r) { M.add(G.cyl6, M4(x, 0, z, 0.5, 2, 0.5), '#6B4423'); M.add(G.cone6, M4(x, 2.6, z, 2.6, 3.4, 2.6), r() < 0.5 ? '#3E8E3A' : '#2F7A35'); }
    },
    lune: {
      center: function (T, G, M, W, x, z) {
        // fusée sur son pas de tir
        M.add(G.cyl16, M4(x, 0.25, z, 5.2, 0.5, 5.2), '#5D5980'); M.add(G.cyl16, M4(x, 0.55, z, 4.2, 0.12, 4.2), '#FFD23F');
        M.add(G.box, M4(x + 2.2, 3.2, z - 0.5, 0.4, 6.4, 0.4), '#FF5D5D'); M.add(G.box, M4(x + 1.5, 4.5, z - 0.5, 1.4, 0.2, 0.2), '#FF5D5D');
        var rk = new T.Group(); rk.position.set(x, 0.6, z);
        var bm = new T.MeshLambertMaterial({ color: '#F2F4FA' }), rm = new T.MeshLambertMaterial({ color: '#FF4F5E' });
        var body = new T.Mesh(G.cyl16, bm); body.scale.set(1.6, 4.2, 1.6); body.position.y = 2.6; rk.add(body);
        var nose = new T.Mesh(G.cone, rm); nose.scale.set(1.6, 1.6, 1.6); nose.position.y = 5.5; rk.add(nose);
        var win = new T.Mesh(G.cyl16, new T.MeshLambertMaterial({ color: '#7FD8FF', emissive: '#1A4A6A' })); win.scale.set(0.8, 0.15, 0.8); win.rotation.x = Math.PI / 2; win.position.set(0, 3.6, 0.78); rk.add(win);
        for (var i = 0; i < 3; i++) { var f = new T.Mesh(G.box, rm); f.scale.set(0.12, 1.2, 0.9); var a = i / 3 * Math.PI * 2; f.position.set(Math.sin(a) * 0.85, 0.9, Math.cos(a) * 0.85); f.rotation.y = a; rk.add(f); }
        var flame = new T.Mesh(G.cone8, new T.MeshBasicMaterial({ color: '#FFB020' })); flame.scale.set(0.9, 1.2, 0.9); flame.rotation.x = Math.PI; flame.position.y = 0.1; rk.add(flame);
        W.add(rk); v.anim.push({ o: rk, k: 'rocket', fl: flame });
        // ciel : étoiles + planète bleue
        var N = 260, pos = new Float32Array(N * 3), rr = rng(7);
        for (var k = 0; k < N; k++) { var th = rr() * Math.PI * 2, ph = 0.08 + rr() * 1.2, R = 170; pos[k * 3] = Math.cos(th) * Math.cos(ph) * R; pos[k * 3 + 1] = Math.sin(ph) * R - 10; pos[k * 3 + 2] = Math.sin(th) * Math.cos(ph) * R; }
        var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
        W.add(new T.Points(pg, new T.PointsMaterial({ color: '#FFFFFF', size: 1.4, sizeAttenuation: true, fog: false })));
        var earth = new T.Mesh(G.ico1, new T.MeshLambertMaterial({ color: '#3A86FF', emissive: '#0A2A6A', fog: false })); earth.scale.set(22, 22, 22); earth.position.set(-60, 40, -120);
        var land = new T.Mesh(G.dode, new T.MeshLambertMaterial({ color: '#5BC46A', fog: false })); land.scale.set(0.55, 0.4, 0.5); land.position.set(0.12, 0.1, 0.22); earth.add(land);
        W.add(earth); v.anim.push({ o: earth, k: 'spiny', sp: 0.05 });
      },
      small: function (T, G, M, W, x, z, r) {
        var k = r();
        if (k < 0.55) { var s = 0.4 + r() * 0.7; M.add(G.dode, M4(x, s * 0.3, z, s * 1.4, s, s * 1.2, r(), r(), r()), r() < 0.5 ? '#9E9AB8' : '#8A86A6'); }
        else if (k < 0.8) { M.add(G.cyl16, M4(x, 0.03, z, 1.8, 0.06, 1.8), '#8E8AA8'); M.add(G.tor, M4(x, 0.05, z, 1.8, 1.8, 0.6, Math.PI / 2, 0, 0), '#A6A2C0'); }
        else { M.add(G.cyl6, M4(x, 0.7, z, 0.08, 1.4, 0.08), '#D8E4FF'); M.add(G.half, M4(x, 1.45, z, 0.9, 0.5, 0.9, Math.PI * 0.75, 0, 0), '#D8E4FF'); M.add(G.sph, M4(x, 1.6, z, 0.18), '#FF3D3D'); }
      },
      low: function (T, G, M, W, x, z, r) { var s = 0.3 + r() * 0.4; M.add(G.dode, M4(x, s * 0.3, z, s * 1.4, s, s * 1.2, r(), r(), r()), r() < 0.5 ? '#9E9AB8' : '#8A86A6'); },
      big: function (T, G, M, W, x, z, r) { // dôme de la base
        M.add(G.cyl16, M4(x, 0.2, z, 3.2, 0.4, 3.2), '#5D5980');
        var d = new T.Mesh(G.half, new T.MeshLambertMaterial({ color: '#9FE8FF', transparent: true, opacity: 0.55, emissive: '#1A3A5A' })); d.scale.set(2.9, 2.6, 2.9); d.position.set(x, 0.38, z); W.add(d);
        M.add(G.ico, M4(x, 0.9, z, 0.9), '#5BC46A'); M.add(G.box, M4(x + 1.7, 0.45, z, 0.9, 0.5, 0.6), '#B3AFC9');
      },
      far: function (T, G, M, W, x, z, r) { var s = 2 + r() * 3; M.add(G.cyl16, M4(x, -0.15, z, s * 2, 0.3, s * 2), '#5A5680'); M.add(G.tor, M4(x, -0.05, z, s, s, 0.8, Math.PI / 2, 0, 0), '#7E7A9C'); }
    }
  };

  /* ------------------------------ personnages ------------------------------ */
  function labelTex(T, name, color) {
    var w = 256, h = 72;
    return canvasTex(T, w, h, function (g) {
      g.font = '800 34px "Bricolage Grotesque", system-ui, sans-serif';
      var tw = Math.min(232, g.measureText(name).width + 34), x0 = (w - tw) / 2;
      g.fillStyle = color; g.strokeStyle = INK; g.lineWidth = 5;
      g.beginPath(); if (g.roundRect) g.roundRect(x0, 8, tw, 54, 27); else g.rect(x0, 8, tw, 54); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.lineJoin = 'round';
      g.strokeText(name, w / 2, 36, 210); g.fillText(name, w / 2, 36, 210);
    });
  }
  function makeChar(pid) {
    var T = v.T, G = geos(T), pl = v.api.player(pid) || { skin: 'robot', color: '#999999', name: '?' };
    var g = new T.Group(), inner = new T.Group();
    var skin = global.Skins.makeSkin3D(T, { skin: pl.skin, color: pl.color });
    inner.add(skin); g.add(inner);
    var shadow = new T.Mesh(G.circle, new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.scale.set(1.1, 1.1, 1); v.world.add(shadow);
    var ring = new T.Mesh(G.ring, new T.MeshBasicMaterial({ color: '#FFD23F', transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.visible = false; v.world.add(ring);
    var lab = new T.Sprite(new T.SpriteMaterial({ map: labelTex(T, pl.name || '?', pl.color || '#888'), depthTest: false, transparent: true }));
    lab.renderOrder = 10; v.world.add(lab);
    var arrow = null;
    if (pid === v.api.me) {
      arrow = new T.Mesh(G.cone6, new T.MeshLambertMaterial({ color: '#FFD23F', emissive: '#6A4A00' })); arrow.rotation.x = Math.PI; arrow.scale.set(0.38, 0.45, 0.38); v.world.add(arrow);
    }
    var die = makeDie(T), die2 = makeDie(T); v.world.add(die.g); v.world.add(die2.g);
    v.world.add(g);
    return { pid: pid, g: g, inner: inner, skin: skin, shadow: shadow, ring: ring, lab: lab, arrow: arrow, die: die, die2: die2,
      tile: 0, target: 0, queue: [], hop: null, ox: 0, oz: 0, sq: 0, jump: 0, jt: 0, c: null, s: null, stepsLeft: 0, x: 0, z: 0, y: 0, face: 0, cs: 1, key: pl.skin + pl.color + pl.name };
  }
  function removeChar(ch) {
    [ch.g, ch.shadow, ch.ring, ch.lab, ch.arrow, ch.die.g, ch.die2.g].forEach(function (o) { if (o) { v.world.remove(o); disposeObj(o, true); } });
  }

  /* ------------------------------ snapshots ------------------------------ */
  function render(snap) {
    if (!v || !snap) return;
    var prev = v.snap; v.snap = snap;
    if (snap.ph === 'roll') Object.keys(snap.pl).forEach(function (pid) { v.itemAt[pid] = snap.pl[pid].it; });
    if (snap.ph !== 'roll') v.rolledAt = 0;
    if (snap.ph === 'roll' && prev && prev.ph !== 'roll') { v.rolledAt = 0; v.useItem = false; }
    renderHud(snap, prev);
    if (v.T) sync(snap, prev);
  }
  function sync(snap, prev) {
    var N = global.Plateau.N, api = v.api;
    if (v.mapId !== snap.map) {
      v.mapId = snap.map; buildWorld(snap.map);
      Object.keys(v.chars).forEach(function (pid) { delete v.chars[pid]; });
      v.count = null; prev = null;
    }
    // personnages
    Object.keys(snap.pl).forEach(function (pid) {
      var p = snap.pl[pid], ch = v.chars[pid];
      if (!ch) { ch = v.chars[pid] = makeChar(pid); ch.tile = ch.target = p.p; ch.c = p.c; ch.s = p.s; var tp = tilePos(p.p); ch.x = tp.x; ch.z = tp.z; }
      if (p.p !== ch.target) {
        var d = (p.p - ch.target + N) % N;
        if (snap.ph === 'move' && d >= 1 && d <= 6) for (var k = 1; k <= d; k++) ch.queue.push({ to: (ch.target + k) % N });
        else ch.queue.push({ to: p.p, tp: true });
        ch.target = p.p;
      }
      if (ch.c !== null && p.c !== ch.c) coinFx(ch, p.c - ch.c, pid === api.me);
      ch.c = p.c;
      if (ch.s !== null && p.s > ch.s) starGrab(ch);
      ch.s = p.s;
      // dés au-dessus des têtes
      if (snap.ph === 'roll') ch.mv = 'wait';
      if (snap.ph === 'move' && snap.cur === pid && ch.mv === 'wait') { ch.mv = 'go'; ch.hopped = false; }
      if (snap.ph === 'move' && snap.cur !== pid && ch.mv === 'go') ch.mv = 'done';
      var showDie = snap.ph === 'move' && p.r && (ch.mv === 'wait' || (ch.mv === 'go' && !ch.hopped));
      if (snap.ph === 'roll' || showDie) {
        if (!p.r) { if (ch.die.mode !== 'spin') ch.die.mode = 'wait'; ch.die2.mode = 'off'; }
        else {
          setDie(ch.die, p.r, pid === api.me);
          if (p.r2) setDie(ch.die2, p.r2, pid === api.me); else ch.die2.mode = 'off';
        }
      } else { ch.die.mode = 'off'; ch.die2.mode = 'off'; }
    });
    Object.keys(v.chars).forEach(function (pid) { if (!snap.pl[pid]) { removeChar(v.chars[pid]); delete v.chars[pid]; } });
    // joueur courant : nombre de cases à parcourir
    if (snap.cur && (!prev || prev.cur !== snap.cur) && v.chars[snap.cur]) {
      var cp = snap.pl[snap.cur], ch2 = v.chars[snap.cur];
      ch2.stepsLeft = (cp.r || 0) + (cp.r2 || 0) + (cp.u && v.itemAt[snap.cur] === 'turbo' ? 3 : 0);
    }
    // étoile
    if (v.starIdx === null) { v.starIdx = snap.star; placeStar(snap.star); }
    else if (snap.star !== v.starIdx) {
      var from = v.starIdx; v.starIdx = snap.star;
      if (v.star.hidden || (v.star.anim && v.star.anim.k === 'grab')) v.star.pending = snap.star;
      else v.star.anim = { k: 'fly', from: from, to: snap.star, t: 0, dur: 1.3 };
    }
    if (snap.ph === 'roll' && (!prev || prev.ph !== 'roll')) v.holdOver = 1.8;
  }
  function setDie(d, n, mine) {
    if (d.val === n && (d.mode === 'show' || d.mode === 'settle')) return;
    d.val = n;
    if (d.mode === 'spin' || d.mode === 'wait' || d.mode === 'off') {
      var minSpin = d.mode === 'spin' ? 0.6 : 0.35;
      d.mode = 'spin'; d.after = n; d.minSpin = minSpin; d.mine = mine;
    }
  }

  /* effets */
  function coinFx(ch, d, mine) {
    var T = v.T, G = geos(T), n = Math.min(Math.abs(d), 8);
    if (mine) v.api.sfx(d > 0 ? 'play' : 'bad');
    var mat = new T.MeshLambertMaterial({ color: d > 0 ? '#FFD23F' : '#B8B1C8', emissive: d > 0 ? '#5A3A00' : '#222' });
    for (var i = 0; i < n; i++) {
      var m = new T.Mesh(G.cyl16, mat); m.scale.set(0.42, 0.08, 0.42); m.rotation.x = Math.PI / 2;
      var a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 1.6;
      m.position.set(ch.x, 1.0, ch.z); v.world.add(m);
      v.fx.push({ o: m, vx: Math.cos(a) * sp, vy: d > 0 ? 6 + Math.random() * 2.5 : 2 + Math.random(), vz: Math.sin(a) * sp, g: 16, life: 0, max: 0.9 + Math.random() * 0.3, spin: 8, coin: true });
    }
    textFx((d > 0 ? '+' : '−') + Math.abs(d), d > 0 ? '#FFD23F' : '#FF5D5D', ch, 0);
  }
  function textFx(t, color, ch, dy) {
    var T = v.T;
    var tex = canvasTex(T, 192, 96, function (g) { g.translate(96, 50); txt(g, t, 64, 0, color); });
    var s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); s.renderOrder = 12;
    s.position.set(ch.x, 2.3 * ch.cs + (dy || 0), ch.z); s.scale.set(1.8 * ch.cs, 0.9 * ch.cs, 1); v.world.add(s);
    v.fx.push({ o: s, vx: 0, vy: 1.6, vz: 0, g: 0, life: 0, max: 1.3, fade: true });
  }
  function burst(x, y, z, n, colors, power) {
    var T = v.T, G = geos(T);
    for (var i = 0; i < n; i++) {
      var m = new T.Mesh(G.plane, new T.MeshBasicMaterial({ color: colors[i % colors.length], side: T.DoubleSide, transparent: true }));
      m.scale.set(0.22, 0.32, 1); m.position.set(x, y, z);
      var a = Math.random() * Math.PI * 2, e = Math.random() * 0.9 + 0.3, sp = (power || 5) * (0.5 + Math.random() * 0.6);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      v.world.add(m);
      v.fx.push({ o: m, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp + 2, vz: Math.sin(a) * Math.cos(e) * sp, g: 9, drag: 1.2, life: 0, max: 1.4 + Math.random() * 0.6, spin: 6, fade: true });
    }
  }
  function starGrab(ch) {
    var st = v.star;
    st.anim = { k: 'grab', ch: ch, t: 0, dur: 0.9, from: st.g.position.clone() };
    ch.jump = 1;
    burst(ch.x, 1.6, ch.z, 36, ['#FFD23F', '#FF4F9A', '#3A86FF', '#2EE6A8', '#FFFFFF'], 6);
  }
  function placeStar(idx) {
    var p = tilePos(idx); v.star.g.position.set(p.x, 2.6, p.z); v.star.base.position.set(p.x, 0, p.z);
    if (!v.star.base.parent) v.world.add(v.star.base);
  }

  /* ------------------------------ boucle d'animation ------------------------------ */
  function frame(ts) {
    if (!v) return;
    v.raf = requestAnimationFrame(frame);
    var now = ts / 1000, dt = v.lastT ? Math.min(0.05, now - v.lastT) : 0.016; v.lastT = now; v.time += dt;
    if (!v.renderer || !v.world) return;
    resize();
    var snap = v.snap;
    updChars(dt, snap);
    updStar(dt);
    updFx(dt);
    updAnim(dt);
    updCamera(dt, snap);
    v.renderer.render(v.scene, v.camera);
  }
  function resize() {
    var w = v.el.clientWidth, h = v.el.clientHeight, key = w + 'x' + h;
    if (key !== v.size && w > 0 && h > 0) { v.size = key; v.renderer.setSize(w, h, false); v.measured = 0; }
    if (!v.measured || v.time - v.measured > 1) { measure(); v.measured = v.time; }
  }
  function measure() {
    var rr = v.el.getBoundingClientRect(), w = rr.width, h = rr.height; if (!w || !h) return;
    var top = v.q('.b3-top').getBoundingClientRect(), rk = v.q('.b3-rank').getBoundingClientRect(), me = v.q('.b3-me').getBoundingClientRect();
    var ins = { t: Math.max(0, top.bottom - rr.top), b: 0, l: 0, r: 0 };
    if (rk.height) { if (rk.width > w * 0.5) ins.t = Math.max(ins.t, rk.bottom - rr.top); else ins.l = rk.right - rr.left; }
    if (me.height && me.width > w * 0.55) ins.b = Math.max(0, rr.bottom - me.top);
    else if (me.height && me.height > h * 0.45) ins.r = Math.max(0, rr.right - me.left);
    var key = [w, h, ins.t, ins.b, ins.l, ins.r].map(Math.round).join(',');
    if (key === v.insKey) return;
    v.insKey = key; v.inset = ins; v.W = w; v.H = h;
    var cam = v.camera; cam.aspect = w / h;
    cam.fov = w / h < 0.8 ? 52 : 44;
    cam.setViewOffset(w, h, (ins.r - ins.l) / 2, (ins.b - ins.t) / 2, w, h);
    cam.updateProjectionMatrix();
    fitOverview();
  }
  function camDir(el, az) { return v.tmpV2.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); }
  function fitOverview() {
    if (!v.fitPts) return;
    var cam = v.camera, ins = v.inset, w = v.W, h = v.H, port = w / h < 0.9;
    var x0 = -1 + 2 * ins.l / w + 0.04, x1 = 1 - 2 * ins.r / w - 0.04, y0 = -1 + 2 * ins.b / h + 0.04, y1 = 1 - 2 * ins.t / h - 0.04;
    var look = new v.T.Vector3(v.center.x, 0, v.center.z), el = port ? 1.08 : 0.98, dir = camDir(el, 0).clone();
    var lo = 8, hi = 260, p = new v.T.Vector3(), sp = cam.position.clone(), sq = cam.quaternion.clone();
    for (var it = 0; it < 18; it++) {
      var mid = (lo + hi) / 2, ok = true;
      cam.position.copy(look).addScaledVector(dir, mid); cam.lookAt(look); cam.updateMatrixWorld(true);
      for (var i = 0; i < v.fitPts.length && ok; i++) { p.copy(v.fitPts[i]).project(cam); if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) ok = false; }
      if (ok) hi = mid; else lo = mid;
    }
    cam.position.copy(sp); cam.quaternion.copy(sq);
    v.over = { look: look, dist: hi, el: el };
  }
  function camMode(snap) {
    if (!snap) return { k: 'over' };
    if (v.viewOver) return { k: 'over' };
    var me = snap.pl[v.api.me], screen = v.api.isScreen && v.api.isScreen();
    if (v.star.anim && v.star.anim.k === 'grab') return { k: 'follow', ch: v.star.anim.ch, close: true };
    if (snap.ph === 'roll') {
      if (v.holdOver > 0 || screen || !me || !v.chars[v.api.me]) return { k: 'over' };
      var ch = v.chars[v.api.me];
      if (!me.r || ch.die.mode === 'spin' || ch.die.mode === 'settle' || (ch.die.mode === 'show' && ch.die.shownT < 1.1)) return { k: 'follow', ch: ch };
      return { k: 'over' };
    }
    if (snap.ph === 'move' && snap.cur && v.chars[snap.cur]) return { k: 'follow', ch: v.chars[snap.cur] };
    return { k: 'over' };
  }
  function updCamera(dt, snap) {
    if (!v.over) return;
    v.holdOver = Math.max(0, v.holdOver - dt);
    var m = camMode(snap), look, dist, el;
    if (m.k === 'follow') {
      look = v.tmpV.set(m.ch.x, 0.7 + m.ch.y * 0.3, m.ch.z);
      var th = Math.tan(v.camera.fov * Math.PI / 360), fw = (v.W - v.inset.l - v.inset.r) / v.W, fh = (v.H - v.inset.t - v.inset.b) / v.H;
      var ww = m.close ? 7 : 9.5, hh = m.close ? 5.5 : 7;
      dist = Math.max(hh / 2 / (th * Math.max(0.3, fh)), ww / 2 / (th * v.camera.aspect * Math.max(0.3, fw)));
      dist = Math.min(dist, v.over.dist * 0.8); el = 0.66;
    } else {
      look = v.tmpV.copy(v.over.look); dist = v.over.dist; el = v.over.el;
    }
    // en suivi, la caméra se place à l'extérieur du plateau et regarde vers le centre (le décor central reste derrière)
    var az = Math.sin(v.time * 0.12) * 0.06;
    if (m.k === 'follow') {
      var ox = m.ch.x - v.center.x, oz = m.ch.z - v.center.z;
      az = Math.atan2(ox, oz);
      if (Math.abs(az) < 0.7) az *= 0.5; // côté joueur : on reste presque de face
    }
    var k = v.camInit ? 1 - Math.exp(-dt * (m.k === 'follow' ? 2.6 : 2)) : 1;
    if (!v.camInit) { v.cAz = az; v.cEl = el; v.cDist = dist; }
    v.camInit = true;
    var da = az - v.cAz; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    v.cAz += da * k * 0.8; v.cEl += (el - v.cEl) * k; v.cDist += (dist - v.cDist) * k;
    v.camLook.lerp(look, m.k === 'follow' && v.camInit ? 1 - Math.exp(-dt * 5.5) : k);
    v.camPos.copy(camDir(v.cEl, v.cAz)).multiplyScalar(v.cDist).add(v.camLook);
    v.camera.position.copy(v.camPos); v.camera.lookAt(v.camLook);
    v.camAz = v.cAz;
    for (var i = 0; i < v.tiles.length; i++) v.tiles[i].dg.rotation.y = v.cAz;
    // taille des personnages : plus gros quand la caméra s'éloigne (vue d'ensemble lisible)
    var cd = v.cDist;
    v.zoom = clamp((cd - 10) / Math.max(1, v.over.dist - 10), 0, 1);
  }
  function groupOffsets() {
    var groups = {}, out = {};
    Object.keys(v.chars).forEach(function (pid) { var ch = v.chars[pid]; if (ch.hop) return; (groups[ch.tile] = groups[ch.tile] || []).push(pid); });
    Object.keys(groups).forEach(function (t) {
      var g = groups[t].sort(), n = g.length;
      g.forEach(function (pid, k) { out[pid] = n > 1 ? { x: Math.cos(k / n * Math.PI * 2 + 0.6) * 0.8, z: Math.sin(k / n * Math.PI * 2 + 0.6) * 0.55 } : { x: 0, z: 0 }; });
    });
    return out;
  }
  function updChars(dt, snap) {
    var offs = groupOffsets(), z = v.zoom || 0, api = v.api, cur = snap && snap.ph === 'move' ? snap.cur : null;
    Object.keys(v.chars).forEach(function (pid) {
      var ch = v.chars[pid];
      ch.cs = 1.15 * (1 + z * 0.75) * (pid === cur ? 1.12 : 1);
      if (!ch.hop && ch.queue.length) {
        var q = ch.queue.shift(), fast = ch.queue.length > 1;
        ch.hop = { from: ch.tile, to: q.to, tp: !!q.tp, t: 0, dur: q.tp ? 0.9 : fast ? 0.16 : 0.25 };
        if (!q.tp) { var a = tilePos(ch.tile), b = tilePos(q.to); ch.face = Math.atan2(b.x - a.x, b.z - a.z); }
        else burst(ch.x, 0.8, ch.z, 14, ['#C79BFF', '#FFFFFF', '#7FD8FF'], 3);
      }
      var o = offs[pid] || { x: 0, z: 0 }, ko = 1 - Math.exp(-dt * 10);
      ch.ox += (o.x - ch.ox) * ko; ch.oz += (o.z - ch.oz) * ko;
      var base = tilePos(ch.tile), x = base.x, zz = base.z, y = 0, sc = 1, spin = 0;
      if (ch.hop) {
        var h = ch.hop; h.t += dt; var k = Math.min(1, h.t / h.dur), A = tilePos(h.from), B = tilePos(h.to);
        if (h.tp) {
          if (k < 0.5) { sc = 1 - k * 2; x = A.x; zz = A.z; y = k * 3; } else { sc = (k - 0.5) * 2; x = B.x; zz = B.z; y = (1 - k) * 3; }
          spin = k * Math.PI * 6;
        } else {
          var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          x = lerp(A.x, B.x, e); zz = lerp(A.z, B.z, e); y = Math.sin(Math.PI * k) * 1.0;
        }
        if (k >= 1) {
          ch.tile = h.to; ch.hop = null; ch.sq = 1;
          if (ch.mv === 'go' && !ch.hopped) { ch.hopped = true; ch.die.mode = 'off'; ch.die2.mode = 'off'; }
          var tl = v.tiles[h.to]; if (tl) tl.bump = 1;
          if (h.tp) burst(B.x, 0.8, B.z, 14, ['#C79BFF', '#FFFFFF', '#7FD8FF'], 3);
          else { if (ch.stepsLeft > 0) ch.stepsLeft--; if (pid === cur) api.sfx('tick'); }
          if (!ch.queue.length && pid === cur && !h.tp) { var ty = v.sp[h.to]; if (ch.stepsLeft <= 0 && tl) landFx(ch, ty); }
        }
      }
      // saut sur place (lancer de dé, étoile)
      if (ch.jump > 0) { ch.jt += dt; var jk = ch.jt / 0.45; if (jk >= 1) { ch.jump = 0; ch.jt = 0; ch.sq = 0.8; } else y += Math.sin(Math.PI * jk) * 1.3; }
      ch.x = x + ch.ox; ch.z = zz + ch.oz; ch.y = y;
      var topY = 0.5;
      ch.g.position.set(ch.x, topY + y, ch.z);
      ch.sq = Math.max(0, ch.sq - dt * 5);
      var bob = ch.hop ? 0 : Math.sin(v.time * 3 + pid.length * 1.7) * 0.03;
      ch.inner.scale.set(ch.cs * sc * (1 + ch.sq * 0.22), ch.cs * sc * (1 - ch.sq * 0.28 + bob), ch.cs * sc * (1 + ch.sq * 0.22));
      var want = ch.hop && !ch.hop.tp ? ch.face : (v.camAz || 0), dr = want - ch.g.rotation.y;
      while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2;
      ch.g.rotation.y += dr * (1 - Math.exp(-dt * 12));
      ch.inner.rotation.y = spin;
      ch.shadow.position.set(ch.x, topY + 0.02, ch.z); var ss = (0.9 - Math.min(0.5, y * 0.25)) * ch.cs * sc; ch.shadow.scale.set(ss, ss, 1);
      var head = topY + y + 1.12 * ch.cs * sc;
      // anneau du joueur actif
      ch.ring.visible = pid === cur;
      if (ch.ring.visible) { var rs = 0.95 * ch.cs * (1 + Math.sin(v.time * 6) * 0.08); ch.ring.scale.set(rs, rs, 1); ch.ring.position.set(ch.x, topY + 0.03, ch.z); }
      // étiquette
      var ls = 0.55 * (1 + z * 1.4);
      ch.lab.scale.set(2.6 * ls, 0.73 * ls, 1);
      ch.lab.position.set(ch.x, head + 0.45 * ls + (ch.die.g.visible ? 0.95 * ch.cs : 0) + (ch.arrow ? 0.4 * ls : 0), ch.z);
      ch.lab.material.opacity = sc;
      if (ch.arrow) { ch.arrow.position.set(ch.x, head + 0.3 + Math.sin(v.time * 4) * 0.08 + (ch.die.g.visible ? 0.95 * ch.cs : 0), ch.z); ch.arrow.rotation.y += dt * 2; var as = (1 + z) * 0.38; ch.arrow.scale.set(as, as * 1.2, as); }
      updDie(ch.die, dt, ch, head, ch.die2.mode !== 'off' ? -0.42 : 0, pid === api.me);
      updDie(ch.die2, dt, ch, head, 0.42, pid === api.me);
    });
    // compteur de cases au-dessus du joueur actif
    var cc = cur && v.chars[cur];
    if (cc && cc.stepsLeft > 0 && cc.hopped) {
      if (!v.count) { v.count = new v.T.Sprite(new v.T.SpriteMaterial({ depthTest: false, transparent: true })); v.count.renderOrder = 11; v.world.add(v.count); v.countN = -1; }
      if (v.countN !== cc.stepsLeft) {
        v.countN = cc.stepsLeft; if (v.count.material.map) v.count.material.map.dispose();
        v.count.material.map = canvasTex(v.T, 128, 128, function (g) { g.fillStyle = '#FF4F9A'; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill(); g.stroke(); g.translate(64, 68); txt(g, String(cc.stepsLeft), 64, 0); });
        v.count.material.needsUpdate = true; v.countPop = 1;
      }
      v.countPop = Math.max(0, (v.countPop || 0) - dt * 4);
      var s = (0.9 + v.countPop * 0.4) * (1 + z * 1.2);
      v.count.visible = true; v.count.scale.set(s, s, 1);
      v.count.position.set(cc.x, 0.5 + cc.y + 1.12 * cc.cs + 0.55 * (1 + z * 1.4) + 0.75 * s + 0.2, cc.z);
    } else if (v.count) v.count.visible = false;
  }
  function landFx(ch, ty) {
    var col = { b: ['#3A86FF', '#FFFFFF', '#FFD23F'], r: ['#FF5D5D', '#1E1A3A'], e: ['#2EE6A8', '#FFFFFF'], c: ['#FFD23F', '#FF4F9A'], w: ['#9B5DE5', '#FFFFFF'], s: ['#FFF4E0', '#FF4F9A'] }[ty] || ['#fff'];
    burst(ch.x, 0.7, ch.z, 16, col, 3.5);
  }
  function updDie(d, dt, ch, head, dx, mine) {
    var T = v.T;
    if (d.mode === 'off') { d.g.visible = false; return; }
    d.g.visible = true;
    var s = (mine ? 1.25 : 1) * (1 + (v.zoom || 0) * 1.3);
    var y = head + 0.55 * s;
    if (d.mode === 'wait') {
      d.m.rotation.x += dt * 0.9; d.m.rotation.y += dt * 1.3;
      y += Math.sin(v.time * 3 + dx) * 0.08;
      d.g.scale.setScalar(s * 0.85);
    } else if (d.mode === 'spin') {
      d.spinT += dt;
      d.m.rotation.x += dt * 17; d.m.rotation.y += dt * 13; d.m.rotation.z += dt * 7;
      y += 0.35 + Math.abs(Math.sin(d.spinT * 9)) * 0.3;
      d.g.scale.setScalar(s * 1.05);
      if (d.after && d.spinT >= (d.minSpin || 0.4)) {
        d.mode = 'settle'; d.settle = 0; d.q0.copy(d.m.quaternion); faceQuat(T, d.after, d.q1);
      }
    } else if (d.mode === 'settle') {
      d.settle += dt; var k = Math.min(1, d.settle / 0.35);
      d.m.quaternion.copy(d.q0).slerp(d.q1, 1 - Math.pow(1 - k, 3));
      y += 0.35 * (1 - k);
      d.g.scale.setScalar(s * (1 + Math.sin(Math.PI * k) * 0.3));
      if (k >= 1) { d.mode = 'show'; d.shownT = 0; if (mine) { v.api.sfx('ding'); v.api.vibrate(20); } burst(ch.x + dx, y, ch.z, 8, ['#FFD23F', '#FFFFFF'], 2.4); }
    } else if (d.mode === 'show') {
      d.shownT += dt; d.m.quaternion.copy(d.q1); d.g.scale.setScalar(s);
      y += Math.sin(v.time * 2.5 + dx) * 0.05;
    }
    d.g.position.set(ch.x + dx * s, y, ch.z);
  }
  function updStar(dt) {
    var st = v.star; if (!st) return;
    st.inner.rotation.y += dt * 1.6;
    var a = st.anim;
    if (!a) {
      if (!st.hidden) { var p = tilePos(v.starIdx); st.g.position.set(p.x, 2.6 + Math.sin(v.time * 2) * 0.18, p.z); st.base.position.set(p.x, 0, p.z); }
      st.base.children[1].material.opacity = 0.16 + Math.sin(v.time * 3) * 0.06;
      return;
    }
    a.t += dt; var k = Math.min(1, a.t / a.dur);
    if (a.k === 'grab') {
      var c = a.ch, tx = c.x, ty = 0.5 + c.y + 1.2 * c.cs, tz = c.z;
      st.g.position.set(lerp(a.from.x, tx, k), lerp(a.from.y, ty, k) + Math.sin(Math.PI * k) * 1.5, lerp(a.from.z, tz, k));
      var s = k < 0.6 ? 1 + k : (1 - k) / 0.4 * 1.6; st.g.scale.setScalar(Math.max(0.01, s));
      st.inner.rotation.y += dt * 10;
      st.base.visible = k < 0.3;
      if (k >= 1) {
        st.anim = null; st.hidden = true; st.g.visible = false; st.base.visible = false;
        burst(tx, ty, tz, 24, ['#FFD23F', '#FFFFFF'], 4);
        if (st.pending !== null && st.pending !== undefined) { var pi = st.pending; st.pending = null; popStar(pi); }
      }
    } else if (a.k === 'fly') {
      var A = tilePos(a.from), B = tilePos(a.to), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      st.g.position.set(lerp(A.x, B.x, e), 2.6 + Math.sin(Math.PI * k) * 6, lerp(A.z, B.z, e));
      st.base.visible = false;
      if (k >= 1) { st.anim = null; st.base.visible = true; placeStar(a.to); burst(B.x, 2.6, B.z, 16, ['#FFD23F', '#FFFFFF'], 3); }
    } else if (a.k === 'pop') {
      var s2 = k < 0.7 ? k / 0.7 * 1.25 : 1.25 - (k - 0.7) / 0.3 * 0.25;
      st.g.scale.setScalar(Math.max(0.01, s2));
      if (k >= 1) { st.anim = null; st.g.scale.setScalar(1); }
    }
  }
  function popStar(idx) {
    var st = v.star; st.hidden = false; st.g.visible = true; st.base.visible = true; placeStar(idx); st.g.scale.setScalar(0.01);
    st.anim = { k: 'pop', t: 0, dur: 0.7 };
    var p = tilePos(idx); burst(p.x, 2.6, p.z, 20, ['#FFD23F', '#FFF3A0', '#FFFFFF'], 3.5);
  }
  function updFx(dt) {
    for (var i = v.fx.length - 1; i >= 0; i--) {
      var f = v.fx[i]; f.life += dt;
      if (f.life >= f.max) { v.world.remove(f.o); disposeObj(f.o, true); v.fx.splice(i, 1); continue; }
      if (f.drag) { var dr = Math.exp(-dt * f.drag); f.vx *= dr; f.vz *= dr; }
      f.vy -= f.g * dt;
      f.o.position.x += f.vx * dt; f.o.position.y += f.vy * dt; f.o.position.z += f.vz * dt;
      if (f.o.position.y < 0.5 && f.g) { f.o.position.y = 0.5; f.vy = Math.abs(f.vy) * 0.3; f.vx *= 0.6; f.vz *= 0.6; }
      if (f.spin) { f.o.rotation.y += f.spin * dt; f.o.rotation.x += f.spin * 0.5 * dt; }
      var left = 1 - f.life / f.max;
      if (f.fade && f.o.material) f.o.material.opacity = Math.min(1, left * 2.5);
      else if (f.coin) { var cs = left < 0.3 ? left / 0.3 : 1; f.o.scale.set(0.42 * cs, 0.08 * cs, 0.42 * cs); }
    }
    // cases qui s'enfoncent à l'atterrissage
    v.tiles.forEach(function (t) { if (t.bump > 0) { t.bump = Math.max(0, t.bump - dt * 4); t.g.position.y = -Math.sin(t.bump * Math.PI) * 0.12; } });
  }
  function updAnim(dt) {
    var t = v.time;
    v.anim.forEach(function (a) {
      if (a.k === 'spiny') a.o.rotation.y += dt * a.sp;
      else if (a.k === 'spinz') a.o.rotation.z += dt * a.sp;
      else if (a.k === 'bob') { a.o.position.y = (a.y0 !== undefined ? a.y0 : 0.25) + Math.sin(t * 2 + a.ph) * a.amp; a.o.rotation.y += dt * (a.spin || 0); }
      else if (a.k === 'wheel') { a.o.rotation.z += dt * a.sp; a.cabs.forEach(function (c) { c.rotation.z = -a.o.rotation.z; }); }
      else if (a.k === 'rocket') { a.o.position.y = 0.6 + Math.sin(t * 1.3) * 0.06; var f = 1 + Math.sin(t * 25) * 0.15; a.fl.scale.set(0.9 * f, 1.2 * f, 0.9 * f); }
      else if (a.k === 'tide') { var s = 1 + Math.sin(t * 0.8) * 0.012; a.o.scale.set(s, s, 1); }
    });
  }

  /* ------------------------------ interface (HUD) ------------------------------ */
  function setHtml(sel, h) { var e = v.q(sel); if (e && v.hudKey[sel] !== h) { v.hudKey[sel] = h; e.innerHTML = h; return true; } return false; }
  function fmt(m) {
    return esc(m.txt).replace('{p}', '<b>' + esc(m.pid ? nameOf(m.pid) : '') + '</b>').replace('{o}', '<b>' + esc(m.o ? nameOf(m.o) : '') + '</b>');
  }
  function big(html, cls, ms) {
    var b = v.q('#b3-big'); if (!b) return;
    b.className = 'b3-big ' + (cls || ''); b.innerHTML = '<div>' + html + '</div>';
    clearTimeout(v.bigT); v.bigT = setTimeout(function () { if (v) b.innerHTML = ''; }, ms || 1600);
  }
  function renderHud(snap, prev) {
    var api = v.api, last = snap.turn >= snap.turns;
    setHtml('#b3-turn', last ? '<b>Dernier tour !</b>' : 'Tour <b>' + snap.turn + '</b>/' + snap.turns);
    var nx = api.nextName ? api.nextName() : '';
    setHtml('#b3-next', nx ? '🎮 Ensuite : <b>' + esc(nx) + '</b>' : '');
    setHtml('#b3-cost', '⭐ = ' + snap.cost + ' 🪙');
    // classement
    var ord = Object.keys(snap.pl).sort(function (x, y) { var X = snap.pl[x], Y = snap.pl[y]; return (Y.s - X.s) || (Y.c - X.c); });
    var rows = ord.map(function (pid, i) {
      var p = snap.pl[pid], it = p.it ? global.Plateau.ITEMS[p.it] : null;
      var dz = snap.ph === 'roll' ? (p.r ? '<span class="dz">🎲' + (p.r + p.r2) + '</span>' : '<span class="dz wait">…</span>') : '';
      return '<li class="' + (pid === api.me ? 'me' : '') + (snap.cur === pid && snap.ph === 'move' ? ' cur' : '') + '"><span class="rk">' + (i + 1) + '</span>' + api.avatar(pid, 30) +
        '<span class="nm">' + esc(nameOf(pid)) + '</span>' + dz + (it ? '<span class="it" title="' + esc(it.n) + '">' + it.ico + '</span>' : '') +
        '<span class="st">⭐<b>' + p.s + '</b></span><span class="co">🪙<b>' + p.c + '</b></span></li>';
    }).join('');
    if (setHtml('#b3-rank', rows)) v.measured = 0;
    // messages
    var newest = snap.msgs.length ? snap.msgs[snap.msgs.length - 1] : null;
    if (newest && newest.id !== v.lastMsg) {
      var first = !v.lastMsg; v.lastMsg = newest.id;
      setHtml('#b3-feed', '<div class="b3-msg' + (newest.fx === 'star' ? ' star' : '') + '"><span class="ico">' + esc(newest.ico) + '</span><span>' + fmt(newest) + '</span></div>');
      if (newest.fx === 'star') { api.sfx('fanfare'); api.vibrate([40, 40, 80]); big('⭐ ' + esc(newest.pid ? nameOf(newest.pid) : '') + ' gagne une étoile !', 'star', 2200); }
      else if (!first) api.sfx('turn');
    }
    // annonces
    if (snap.ph === 'roll' && (!prev || prev.ph !== 'roll')) big(last ? 'Dernier tour !' : 'Tour ' + snap.turn + ' / ' + snap.turns, 'turn', 1700);
    if (snap.ph === 'move' && snap.cur && (!prev || prev.cur !== snap.cur)) {
      if (snap.cur === api.me) { big('À toi d’avancer !', 'me', 1300); api.vibrate(25); }
      else big(api.avatar(snap.cur, 44) + ' ' + esc(nameOf(snap.cur)), 'who', 1100);
    }
    renderMe(snap);
  }
  function renderMe(snap, force) {
    if (!snap) return;
    var api = v.api, me = snap.pl[api.me], h, cls = 'b3-me';
    if (!me) {
      var screen = api.isScreen && api.isScreen();
      h = '<p class="b3-spec">' + (screen ? '📺 Grand écran : chacun lance son dé sur son téléphone !' : '👀 Tu regardes le plateau. Tu joueras à la prochaine partie !') + '</p>';
      cls += ' spec';
    } else {
      var P = global.Plateau, it = me.it ? P.ITEMS[me.it] : null;
      h = '<div class="b3-stats">' + api.avatar(api.me, 40) + '<span class="st coin">🪙 <b>' + me.c + '</b></span><span class="st star">⭐ <b>' + me.s + '</b></span>' +
        '<span class="st item' + (it ? '' : ' none') + '">' + (it ? it.ico + ' ' + esc(it.n) : 'Pas d’objet') + '</span></div>';
      if (snap.ph === 'roll') {
        if (!me.r && !v.rolledAt) {
          h += (it ? '<button class="b3-use' + (v.useItem ? ' on' : '') + '" data-bd="item" aria-pressed="' + v.useItem + '">' + (v.useItem ? '✅ ' : '') + 'Utiliser ' + it.ico + ' ' + esc(it.n) + ' <small>(' + esc(it.desc) + ')</small></button>' : '') +
            '<button class="btn big pink b3-roll" data-bd="roll"><span class="b3-die">' + (global.BoardUI && global.BoardUI.pips ? global.BoardUI.pips(5) : '🎲') + '</span>Lancer le dé !<small>' + snap.left + ' s</small></button>';
          cls += ' act';
        } else if (!me.r) h += '<p class="b3-wait">🎲 Le dé roule…</p>';
        else {
          var wait = Object.keys(snap.pl).filter(function (p) { return !snap.pl[p].r; }).length;
          h += '<p class="b3-wait"><span class="b3-tot">' + (me.r + me.r2) + '</span>' + (me.u ? ' <small>+ objet</small>' : '') + ' · ' + (wait ? 'On attend ' + wait + ' joueur' + (wait > 1 ? 's' : '') + '…' : 'C’est parti !') + '</p>';
        }
      } else if (snap.ph === 'move') {
        h += '<p class="b3-wait">' + (snap.cur ? (snap.cur === api.me ? '<b>À toi d’avancer !</b>' : 'Au tour de <b>' + esc(nameOf(snap.cur)) + '</b>') : 'Déplacements…') + '</p>';
      } else h += '<p class="b3-wait">Place au mini-jeu !</p>';
    }
    var box = v.q('#b3-me');
    if (box.className !== cls) { box.className = cls; v.measured = 0; }
    if (setHtml('#b3-me', h) || force) v.measured = 0;
  }

  /* ------------------------------ nettoyage ------------------------------ */
  function disposeObj(o, keepShared) {
    o.traverse(function (x) {
      if (x.geometry && !(keepShared && GEO && isShared(x.geometry))) x.geometry.dispose();
      if (x.material) [].concat(x.material).forEach(function (m) { if (m.map && !(DIEMATS && DIEMATS.m.indexOf(m) >= 0) && !(QTEX && m.map === QTEX.t)) m.map.dispose(); if (!(DIEMATS && DIEMATS.m.indexOf(m) >= 0)) m.dispose(); });
    });
  }
  function isShared(g) { for (var k in GEO) if (GEO[k] === g) return true; return false; }
  function unmount() {
    if (!v) return;
    cancelAnimationFrame(v.raf); clearTimeout(v.bigT);
    v.el.removeEventListener('click', v.onClick);
    global.removeEventListener('keydown', v.onKey);
    if (v.scene) v.scene.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
    });
    GEO = null; DIEMATS = null; QTEX = null;
    if (v.renderer) { v.renderer.dispose(); if (v.renderer.forceContextLoss) v.renderer.forceContextLoss(); }
    v.root.classList.remove('b3-on');
    v.root.innerHTML = '';
    v.token = null; v = null;
  }

  global.Board3D = { supported: supported, mount: mount, render: render, unmount: unmount, _debug: function () { return v; } };
})(typeof window !== 'undefined' ? window : globalThis);
