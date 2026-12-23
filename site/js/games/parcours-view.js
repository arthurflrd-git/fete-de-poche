/* Grand Parcours — rendu 3D (three.js r128), commandes tactiles / clavier, interface.
 * Aucun accès au DOM au chargement (le fichier est aussi chargé par tests/run.js).
 *   ParcoursView.mount(el, ctx) / render(snap, ctx) / unmount()
 * Décor statique fusionné en quelques maillages (couleurs par sommet), pièces répétées en InstancedMesh,
 * ombres « pastille », prédiction du joueur local avec la même physique que l'hôte.
 */
(function (global) {
  'use strict';
  var v = null;
  var INK = '#1E1A3A';
  function W() { return global.ParcoursWorld; }
  function ord(n) { return n === 1 ? '1er' : n + 'e'; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function shade(h, f) { return global.Skins ? global.Skins.shade(h, f) : h; }
  function mix(a, b, t) {
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    var r = Math.round(((x >> 16) & 255) * (1 - t) + ((y >> 16) & 255) * t), g = Math.round(((x >> 8) & 255) * (1 - t) + ((y >> 8) & 255) * t), bl = Math.round((x & 255) * (1 - t) + (y & 255) * t);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function wrapA(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

  /* ------------------------------ fusion de géométries ------------------------------ */
  function Merger(T) { this.T = T; this.pos = []; this.col = []; this.c1 = new T.Color(); this.c2 = new T.Color(); this.a = new T.Vector3(); this.b = new T.Vector3(); this.c = new T.Vector3(); this.e = new T.Vector3(); this.f = new T.Vector3(); }
  Merger.prototype.add = function (geo, m, color, side) {
    var g = geo.index ? (geo.userData.ni || (geo.userData.ni = geo.toNonIndexed())) : geo;
    var pa = g.attributes.position.array, P = this.pos, C = this.col, A = this.a, B = this.b, Cc = this.c;
    var c1 = this.c1.set(color), c2 = this.c2.set(side || color);
    for (var i = 0; i < pa.length; i += 9) {
      A.set(pa[i], pa[i + 1], pa[i + 2]).applyMatrix4(m); B.set(pa[i + 3], pa[i + 4], pa[i + 5]).applyMatrix4(m); Cc.set(pa[i + 6], pa[i + 7], pa[i + 8]).applyMatrix4(m);
      P.push(A.x, A.y, A.z, B.x, B.y, B.z, Cc.x, Cc.y, Cc.z);
      this.e.subVectors(B, A); this.f.subVectors(Cc, A); this.e.cross(this.f).normalize();
      var ny = this.e.y, sh = ny > 0.5 ? 1 : ny < -0.5 ? 0.6 : 0.82, cc = ny > 0.5 ? c1 : c2;
      for (var k = 0; k < 3; k++) C.push(cc.r * sh, cc.g * sh, cc.b * sh);
    }
  };
  Merger.prototype.geometry = function () {
    var T = this.T, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  };
  var D = null; // Object3D de travail
  function mat(x, y, z, sx, sy, sz, rx, ry, rz) {
    D.position.set(x, y, z); D.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    D.rotation.set(rx || 0, ry || 0, rz || 0); D.updateMatrix();
    return D.matrix;
  }
  function edgesOf(E, x, y, z, hx, hy, hz) {
    var X = [x - hx, x + hx], Y = [y - hy, y + hy], Z = [z - hz, z + hz];
    for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) {
      E.push(X[0], Y[a], Z[b], X[1], Y[a], Z[b]);
      E.push(X[a], Y[0], Z[b], X[a], Y[1], Z[b]);
      E.push(X[a], Y[b], Z[0], X[a], Y[b], Z[1]);
    }
  }
  function canvasTex(T, w, h, draw) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    var t = new T.CanvasTexture(cv); return t;
  }

  /* ------------------------------ montage ------------------------------ */
  function mount(el, ctx) {
    var th = ctx.theme || (global.Themes && global.Themes.get('printemps'));
    var P = th.palette;
    el.innerHTML = '<div class="pc" style="background:linear-gradient(180deg,' + P.sky + ' 0%,' + P.sky2 + ' 46%,' + P.fog + ' 70%)">' +
      '<canvas class="pc-cv"></canvas>' +
      '<div class="pc-hud">' +
      '<div class="pc-top"><div class="pc-place"><b>–</b><small></small></div><div class="pc-prog"><div class="pc-track"><i class="pc-goal"></i></div></div><div class="pc-time"></div></div>' +
      '<div class="pc-seg"></div><div class="pc-big"></div><div class="pc-note"></div>' +
      '</div>' +
      '<div class="pc-joy"><div class="pc-knob"></div></div>' +
      '<div class="pc-btns"><button class="pc-b pc-push" aria-label="Pousser"><i></i><span>Pousser</span></button><button class="pc-b pc-jump" aria-label="Sauter"><span>Sauter</span></button></div>' +
      '<div class="pc-keys">ZQSD / flèches : bouger · Espace : sauter · Maj : pousser</div>' +
      '<div class="pc-load">Chargement de la 3D…</div>' +
      '</div>';
    var root = el.querySelector('.pc');
    v = {
      el: el, ctx: ctx, root: root, th: th, cv: root.querySelector('.pc-cv'), token: {},
      q: function (s) { return root.querySelector(s); },
      snaps: [], snap: null, off: null, c: null, ready: false, built: false,
      keys: {}, joy: { id: null, x: 0, y: 0, ox: 0, oy: 0 }, jseq: 0, pseq: 0, seqInit: false, sendSeq: 0, lastSend: 0, hist: [],
      p: null, simT: 0, rsSeen: -1, hkSeen: -1, tiles: [], chars: {}, vis: null, hud: {}, lastHud: 0, notes: [],
      segIdx: -1, lastCp: 0, lastHk: 0, lastFalls: 0, lastBn: 0, finAt: 0, spect: null, prevPh: null, frames: [], dprStep: 0,
      tileAnim: {}, lastNow: 0
    };
    bindInput();
    var tok = v.token;
    global.Skins.loadThree().then(function (THREE) { if (v && v.token === tok) init3D(THREE); })
      .catch(function () { if (v && v.token === tok) v.q('.pc-load').textContent = 'Impossible de charger la 3D. Vérifie la connexion.'; });
    v.raf = requestAnimationFrame(frame);
  }

  /* ------------------------------ commandes ------------------------------ */
  function bindInput() {
    var root = v.root, joyEl = v.q('.pc-joy'), knob = v.q('.pc-knob');
    function jump(e) { if (e) e.preventDefault(); pressJump(); }
    function push(e) { if (e) e.preventDefault(); pressPush(); }
    v.q('.pc-jump').addEventListener('pointerdown', jump);
    v.q('.pc-push').addEventListener('pointerdown', push);
    v.onDown = function (e) {
      if (e.target.closest('.pc-b')) return;
      if (v.joy.id !== null) return;
      var r = root.getBoundingClientRect();
      if (e.pointerType !== 'mouse' && e.clientX - r.left > r.width * 0.6) return;
      e.preventDefault();
      v.joy.id = e.pointerId; v.joy.ox = e.clientX; v.joy.oy = e.clientY; v.joy.x = 0; v.joy.y = 0;
      joyEl.classList.add('on');
      joyEl.style.left = (e.clientX - r.left) + 'px'; joyEl.style.top = (e.clientY - r.top) + 'px';
      knob.style.transform = 'translate(-50%,-50%)';
      try { root.setPointerCapture(e.pointerId); } catch (x) {}
    };
    v.onMove = function (e) {
      if (e.pointerId !== v.joy.id) return;
      var dx = e.clientX - v.joy.ox, dy = e.clientY - v.joy.oy, R = 52, d = Math.sqrt(dx * dx + dy * dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      v.joy.x = dx / R; v.joy.y = -dy / R;
      knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    };
    v.onUp = function (e) {
      if (e.pointerId !== v.joy.id) return;
      v.joy.id = null; v.joy.x = 0; v.joy.y = 0;
      joyEl.classList.remove('on'); joyEl.style.left = ''; joyEl.style.top = '';
      knob.style.transform = 'translate(-50%,-50%)';
    };
    root.addEventListener('pointerdown', v.onDown);
    root.addEventListener('pointermove', v.onMove);
    root.addEventListener('pointerup', v.onUp);
    root.addEventListener('pointercancel', v.onUp);
    root.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    var MAP = { z: 'u', w: 'u', arrowup: 'u', s: 'd', arrowdown: 'd', q: 'l', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' };
    v.onKey = function (e) {
      var k = (e.key || '').toLowerCase(), down = e.type === 'keydown';
      if (MAP[k]) { v.keys[MAP[k]] = down; e.preventDefault(); return; }
      if (k === ' ' || k === 'spacebar') { e.preventDefault(); if (down && !e.repeat) pressJump(); return; }
      if (k === 'shift' || k === 'e' || k === 'f') { if (down && !e.repeat) pressPush(); e.preventDefault(); }
    };
    v.onBlur = function () { v.keys = {}; };
    window.addEventListener('keydown', v.onKey);
    window.addEventListener('keyup', v.onKey);
    window.addEventListener('blur', v.onBlur);
  }
  function inputVec() {
    var k = v.keys, sx = (k.r ? 1 : 0) - (k.l ? 1 : 0) + v.joy.x, sy = (k.u ? 1 : 0) - (k.d ? 1 : 0) + v.joy.y;
    var l = Math.sqrt(sx * sx + sy * sy); if (l > 1) { sx /= l; sy /= l; }
    if (l < 0.12) { sx = 0; sy = 0; }
    return { x: -sx, z: sy }; // la caméra regarde vers +z : droite écran = −x
  }
  function canPlay() { return v.snap && v.snap.me && v.snap.ph === 'run' && !v.spect && !v.snap.me.fin; }
  function pressJump() {
    if (!v || !v.snap) return;
    v.jseq = (v.jseq + 1) | 0;
    if (v.p && canPlay()) v.p.jb = 0.15;
    sendInput(true);
  }
  function pressPush() {
    if (!v || !v.snap) return;
    if (v.p && canPlay()) { if (!W().dash(v.p)) return; v.ctx.sfx('whoosh'); v.ctx.vibrate(15); }
    v.pseq = (v.pseq + 1) | 0;
    sendInput(true);
  }
  function sendInput(force) {
    var now = performance.now();
    if (!v.snap || !v.snap.me || !v.seqInit) return;
    if (!force && now - v.lastSend < 50) return;
    v.lastSend = now;
    var iv = canPlay() ? inputVec() : { x: 0, z: 0 };
    v.sendSeq++;
    v.ctx.send({ t: 'i', s: v.sendSeq, x: Math.round(iv.x * 100) / 100, z: Math.round(iv.z * 100) / 100, j: v.jseq, p: v.pseq });
    if (v.p) { v.hist.push({ s: v.sendSeq, x: v.p.x, y: v.p.y, z: v.p.z }); if (v.hist.length > 40) v.hist.shift(); }
  }

  /* ------------------------------ snapshots ------------------------------ */
  function render(s, ctx) {
    if (!v) return;
    v.ctx = ctx;
    var now = performance.now() / 1000;
    var prev = v.snap;
    v.snap = s;
    var tgt = s.T - now;
    if (v.off === null || Math.abs(tgt - v.off) > 0.35) v.off = tgt; else v.off += (tgt - v.off) * 0.08;
    var last = v.snaps[v.snaps.length - 1];
    if (!last || s.T > last.T) {
      var m = {}; s.P.forEach(function (e) { m[e[0]] = e; });
      v.snaps.push({ T: s.T, m: m }); if (v.snaps.length > 10) v.snaps.shift();
    }
    v.tiles = []; for (var i = 0; i < s.ti.length; i += 2) v.tiles[s.ti[i]] = s.ti[i + 1];
    if (!v.c) v.c = W().build(s.seed);
    if (v.THREE && !v.built) buildWorld();
    if (s.me) {
      if (!v.seqInit) { v.jseq = s.me.js; v.pseq = s.me.ps; v.seqInit = true; }
      reconcile(s);
    }
    // événements de phase
    if (prev && prev.ph === 'cd' && s.ph === 'cd' && Math.ceil(prev.cd) !== Math.ceil(s.cd) && s.cd > 0) ctx.sfx('tick');
    if (prev && prev.ph === 'cd' && s.ph === 'run') { ctx.sfx('go'); flashBig('Partez !', 900); }
    if (s.me && s.me.fin && !(prev && prev.me && prev.me.fin)) {
      v.finAt = performance.now();
      ctx.sfx(s.me.fin === 1 ? 'fanfare' : 'win'); ctx.vibrate([30, 40, 30]);
      flashBig('Arrivé·e ! ' + ord(s.me.fin), 2600);
    }
    if (prev && prev.left === null && s.left !== null && s.ph === 'run' && !(s.me && s.me.fin)) note('Plus que ' + s.left + ' s !', 2200);
    updateHud(s);
  }
  function syncFrom(me) {
    var p = v.p || (v.p = W().newPlayer(v.c, 0));
    p.x = me.x; p.y = me.y; p.z = me.z; p.vx = me.vx; p.vy = me.vy; p.vz = me.vz; p.yaw = me.yaw;
    p.gr = !!me.g; p.gb = me.gb; p.stun = me.st; p.inv = me.iv; p.dash = me.ds; p.dcd = me.dc; p.dead = me.dd; p.cp = me.cp;
    v.hist = [];
  }
  function reconcile(s) {
    var me = s.me, p = v.p;
    var hard = !p || s.ph !== 'run' || me.rs !== v.rsSeen || me.hk !== v.hkSeen;
    v.rsSeen = me.rs; v.hkSeen = me.hk;
    if (!hard) {
      var h = null;
      while (v.hist.length && v.hist[0].s < me.a) v.hist.shift();
      if (v.hist.length && v.hist[0].s === me.a) h = v.hist[0];
      var bx = h ? h.x : p.x, by = h ? h.y : p.y, bz = h ? h.z : p.z;
      var ex = me.x - bx, ey = me.y - by, ez = me.z - bz, e = Math.sqrt(ex * ex + ez * ez);
      if (p.dead > 0 || me.dd > 0) { if (p.dead <= 0 && me.dd > 0.5) hard = true; }
      else if (e > 2.5 || Math.abs(ey) > 2.5) hard = true;
      else {
        var cx = e > 0.3 ? ex * 0.2 : 0, cz = e > 0.3 ? ez * 0.2 : 0, cy = (p.gr && me.g && Math.abs(ey) > 0.2) ? ey * 0.3 : 0;
        p.x += cx; p.y += cy; p.z += cz;
        v.hist.forEach(function (q) { q.x += cx; q.y += cy; q.z += cz; });
        if (me.cp > p.cp) p.cp = me.cp;
      }
    }
    if (hard) { var hk = p ? p.hk : 0; syncFrom(me); v.p.hk = me.hk; if (me.hk !== hk && s.ph === 'run' && p) { v.ctx.sfx('bad'); v.ctx.vibrate(40); } v.lastHk = me.hk; }
  }

  /* ------------------------------ interface ------------------------------ */
  function flashBig(t, ms) {
    var b = v.q('.pc-big'); b.textContent = t; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    clearTimeout(v.bigT); v.bigT = setTimeout(function () { if (v) { b.textContent = ''; b.classList.remove('pop'); } }, ms);
  }
  function note(t, ms) {
    var n = v.q('.pc-note'); n.textContent = t; n.classList.add('on');
    clearTimeout(v.noteT); v.noteT = setTimeout(function () { if (v) n.classList.remove('on'); }, ms || 1500);
  }
  function showSeg(t) {
    var e = v.q('.pc-seg'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
  }
  function updateHud(s) {
    var ctx = v.ctx, n = s.P.length;
    var me = null; s.P.forEach(function (e) { if (e[0] === ctx.me) me = e; });
    var place = me ? me[8] : 0;
    var key = place + '/' + n;
    if (v.hud.place !== key) { v.hud.place = key; v.q('.pc-place b').textContent = place ? ord(place) : '–'; v.q('.pc-place small').textContent = '/ ' + n; }
    var tt = s.ph === 'cd' ? '' : s.left !== null ? '⏱ ' + s.left + ' s' : fmt(s.run);
    if (v.hud.time !== tt) { v.hud.time = tt; var te = v.q('.pc-time'); te.textContent = tt; te.classList.toggle('hot', s.left !== null && s.left <= 10); te.classList.toggle('hide', !tt); }
    if (s.ph === 'cd') { var cd = Math.ceil(s.cd); var b = v.q('.pc-big'); if (b.textContent !== String(cd) && cd > 0) { b.textContent = cd; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } }
    // barre de progression
    if (!v.c) return;
    var track = v.q('.pc-track'), fz = v.c.fin.z;
    s.P.forEach(function (e) {
      var d = v.hud['d' + e[0]];
      if (!d) {
        d = document.createElement('i'); d.className = 'pc-dot' + (e[0] === ctx.me ? ' me' : '');
        var pl = ctx.player(e[0]); d.style.background = pl ? pl.color : '#999';
        track.appendChild(d); v.hud['d' + e[0]] = d;
      }
      var z = e[0] === ctx.me && v.p ? v.p.z : e[3];
      d.style.left = (clamp(z / fz, 0, 1) * 100).toFixed(1) + '%';
      d.classList.toggle('fin', !!e[7]);
    });
  }
  function fmt(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }

  /* ------------------------------ 3D ------------------------------ */
  function init3D(THREE) {
    v.THREE = THREE;
    D = new THREE.Object3D();
    var mobile = global.matchMedia && matchMedia('(pointer: coarse)').matches;
    var dpr = global.devicePixelRatio || 1;
    var r;
    try { r = new THREE.WebGLRenderer({ canvas: v.cv, antialias: !mobile || dpr < 2, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { v.q('.pc-load').textContent = 'La 3D n’est pas disponible sur cet appareil.'; return; }
    v.mobile = mobile;
    v.prMax = Math.min(dpr, mobile ? 1.5 : 2); v.pr = v.prMax;
    r.setPixelRatio(v.pr); r.setClearColor(0x000000, 0);
    v.renderer = r;
    v.scene = new THREE.Scene();
    var P = v.th.palette;
    v.scene.fog = new THREE.Fog(new THREE.Color(P.fog), 30, 115);
    v.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
    v.camera.position.set(0, 4, -8);
    v.look = new THREE.Vector3(0, 1, 4);
    var dark = v.th.id === 'halloween' || v.th.id === 'espace';
    v.scene.add(new THREE.HemisphereLight(new THREE.Color(P.light), new THREE.Color(shade(P.ground2, -0.3)), dark ? 0.95 : 0.78));
    var sun = new THREE.DirectionalLight(new THREE.Color(P.light), dark ? 0.55 : 0.7);
    sun.position.set(-4, 10, -6); v.scene.add(sun);
    if (v.snap && !v.built) buildWorld();
  }

  var GEO = null;
  function geos(T) {
    if (GEO && GEO.T === T) return GEO;
    GEO = {
      T: T, box: new T.BoxGeometry(1, 1, 1), cyl6: new T.CylinderGeometry(1, 1, 1, 6), cyl10: new T.CylinderGeometry(0.5, 0.5, 1, 10),
      cone6: new T.ConeGeometry(1, 1, 6), cone8: new T.ConeGeometry(0.5, 1, 8), ico: new T.IcosahedronGeometry(0.5, 0), ico1: new T.IcosahedronGeometry(0.5, 1),
      dode: new T.DodecahedronGeometry(0.5, 0), tor: new T.TorusGeometry(0.5, 0.18, 6, 14), octa: new T.OctahedronGeometry(0.5, 0), sph: new T.SphereGeometry(0.5, 8, 6)
    };
    return GEO;
  }

  function buildWorld() {
    if (!v.c || !v.THREE || v.built) return;
    v.built = true;
    var T = v.THREE, c = v.c, P = v.th.palette, S = v.scene, G = geos(T);
    var M = new Merger(T), E = [];
    var vmat = new T.MeshLambertMaterial({ vertexColors: true });
    v.vmat = vmat;
    var rock = shade(P.ground2, -0.38), sideG = shade(P.ground2, -0.1);
    var wood = v.th.id === 'espace' ? '#AEB6DA' : v.th.id === 'noel' ? '#C98B5A' : '#B07A45';
    // plateformes fixes
    c.boxes.forEach(function (b) {
      if (b.mv || b.ti !== undefined || b.cv) return;
      var top = P.ground, side = sideG;
      if (b.k === 'g') top = b.id % 2 ? P.ground : mix(P.ground, P.ground2, 0.4);
      else if (b.k === 'p') top = mix(P.ground, P.accent2, 0.45);
      else if (b.k === 'w') { top = shade(P.ground2, -0.05); side = shade(P.ground2, -0.2); }
      else if (b.k === 'k') { top = wood; side = shade(wood, -0.25); }
      else if (b.k === 'post') { top = P.accent; side = shade(P.accent, -0.2); }
      else if (b.k === 'b') { top = shade(P.ground2, -0.2); side = shade(P.ground2, -0.3); }
      M.add(G.box, mat(b.x, b.y, b.z, b.hx * 2, b.hy * 2, b.hz * 2), top, side);
      edgesOf(E, b.x, b.y, b.z, b.hx, b.hy, b.hz);
      if (b.k === 'b') {
        M.add(G.cyl10, mat(b.x, b.y + b.hy + 0.12, b.z, 2.3, 0.24, 2.3), P.accent2);
        M.add(G.cyl10, mat(b.x, b.y + b.hy + 0.26, b.z, 1.5, 0.06, 1.5), '#FFFFFF');
        M.add(G.cyl10, mat(b.x, b.y + b.hy + 0.29, b.z, 0.8, 0.06, 0.8), P.accent2);
      }
      if ((b.k === 'g' || b.k === 'p') && b.hx > 1.2) {
        var r = Math.min(b.hx, 2.4) * 0.95, n = Math.max(1, Math.round(b.hz / 2.4));
        for (var i = 0; i < n; i++) {
          var zz = b.z - b.hz + (i + 0.5) * (b.hz * 2 / n), hh = 1.6 + r * 1.3 + ((b.id * 7 + i * 3) % 5) * 0.3;
          M.add(G.cone6, mat(b.x, b.y - b.hy - hh / 2, zz, r, hh, Math.min(r, b.hz / n * 1.1), Math.PI, (i % 2) * 0.5, 0), rock);
        }
      }
    });
    // rampes
    c.ramps.forEach(function (rp) {
      var len = rp.z1 - rp.z0, rise = rp.y1 - rp.y0, L = Math.sqrt(len * len + rise * rise), a = Math.atan2(rise, len), th = 0.6;
      M.add(G.box, mat((rp.x0 + rp.x1) / 2, (rp.y0 + rp.y1) / 2 - th / 2 * Math.cos(a), (rp.z0 + rp.z1) / 2, rp.x1 - rp.x0, th, L, -a, 0, 0), mix(P.ground, P.accent, 0.12), sideG);
      for (var i = 0; i < 3; i++) { var zz = rp.z0 + len * (0.2 + i * 0.3), yy = rp.y0 + rise * (0.2 + i * 0.3); M.add(G.cyl6, mat(0, yy - 4, zz, 0.5, 8, 0.5), rock); }
    });
    // éléments visuels
    c.vis.forEach(function (o) {
      if (o.t === 'flag') {
        [-4.5, 4.5].forEach(function (x) { M.add(G.cyl10, mat(x, o.y + 1.4, o.z, 0.16, 2.8, 0.16), '#F4F4F4'); });
        M.add(G.box, mat(0, o.y + 2.8, o.z, 9.2, 0.35, 0.18), P.accent2);
        for (var k = 0; k < 7; k++) M.add(G.box, mat(-3.6 + k * 1.2, o.y + 2.5, o.z, 0.7, 0.45, 0.06, 0, 0, 0), k % 2 ? P.accent : '#FFFFFF');
      } else if (o.t === 'frame') {
        [-3.4, 3.4].forEach(function (x) { M.add(G.box, mat(x, (o.y - 7 + o.py) / 2, o.z, 0.4, o.py - o.y + 7, 0.4), shade(wood, -0.2)); });
        M.add(G.box, mat(0, o.py, o.z, 7.4, 0.45, 0.45), shade(wood, -0.1));
      } else if (o.t === 'tube') {
        [-4.4, 4.4].forEach(function (x) { M.add(G.box, mat(x, o.y + 1.5, o.z + 0.3, 0.5, 3, 0.5), shade(P.accent, -0.25)); });
        M.add(G.cyl10, mat(0, o.y + 3.4, o.z + 0.3, 1.3, 9.6, 1.3, 0, 0, Math.PI / 2), P.accent);
        [-3, 0, 3].forEach(function (x) { M.add(G.cyl10, mat(x, o.y + 3.4, o.z + 0.3, 1.42, 0.25, 1.42, 0, 0, Math.PI / 2), INK); });
      } else if (o.t === 'arch') {
        [-5.4, 5.4].forEach(function (x) { M.add(G.box, mat(x, o.y + 2.3, o.z, 0.8, 4.6, 0.8), P.accent); });
        M.add(G.box, mat(0, o.y + 4.9, o.z, 11.6, 1.1, 0.8), P.accent2);
        for (var q = 0; q < 6; q++) M.add(G.octa, mat(-5 + q * 2, o.y + 5.8, o.z, 0.5, 0.7, 0.5), q % 2 ? '#FFD23F' : P.accent);
      }
    });
    var stat = new T.Mesh(M.geometry(), vmat);
    S.add(stat);
    var eg = new T.BufferGeometry(); eg.setAttribute('position', new T.Float32BufferAttribute(E, 3));
    S.add(new T.LineSegments(eg, new T.LineBasicMaterial({ color: new T.Color(INK), transparent: true, opacity: 0.35 })));
    // panneaux (arrivée, damier)
    c.vis.forEach(function (o) {
      if (o.t === 'arch') {
        var tx = canvasTex(T, 512, 64, function (g, w, h) {
          g.fillStyle = P.accent2; g.fillRect(0, 0, w, h);
          g.font = '900 46px "Bagel Fat One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 8; g.strokeStyle = INK; g.strokeText('ARRIVÉE', w / 2, h / 2 + 2); g.fillStyle = '#FFFFFF'; g.fillText('ARRIVÉE', w / 2, h / 2 + 2);
        });
        var pl = new T.Mesh(new T.PlaneGeometry(10.8, 1.0), new T.MeshBasicMaterial({ map: tx }));
        pl.position.set(0, o.y + 4.9, o.z - 0.42); pl.rotation.y = Math.PI; S.add(pl);
        var ck = canvasTex(T, 64, 16, function (g) { for (var i = 0; i < 16; i++) for (var j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#1E1A3A' : '#FFFFFF'; g.fillRect(i * 4, j * 4, 4, 4); } });
        ck.magFilter = T.NearestFilter;
        var fl = new T.Mesh(new T.PlaneGeometry(11.4, 1.4), new T.MeshBasicMaterial({ map: ck }));
        fl.rotation.x = -Math.PI / 2; fl.position.set(0, o.y + 0.02, o.z); S.add(fl);
      }
    });
    buildDynamic();
    buildDecor();
    v.shadowTex = canvasTex(T, 64, 64, function (g) { var gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(20,16,40,0.55)'); gr.addColorStop(1, 'rgba(20,16,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    var sg = new T.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    v.shadows = new T.InstancedMesh(sg, new T.MeshBasicMaterial({ map: v.shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 24);
    v.shadows.count = 0; v.shadows.frustumCulled = false; S.add(v.shadows);
    v.ready = true;
    v.q('.pc-load').classList.add('hide');
  }

  function buildDynamic() {
    var T = v.THREE, c = v.c, P = v.th.palette, S = v.scene, G = geos(T), vm = v.vmat;
    var d = v.vis = { movers: [], conv: [], sweep: [], ham: [], push: [], balls: null, tiles: null, gate: null };
    function boxGeo(top, side) { var m = new Merger(T); m.add(G.box, mat(0, 0, 0, 1, 1, 1), top, side); return m.geometry(); }
    var edgeBox = new T.EdgesGeometry(G.box), lineMat = new T.LineBasicMaterial({ color: new T.Color(INK), transparent: true, opacity: 0.45 });
    var moverGeo = boxGeo(P.accent2, shade(P.accent2, -0.3));
    c.boxes.forEach(function (b) {
      if (b.mv) {
        var m = new T.Mesh(moverGeo, vm); m.scale.set(b.hx * 2, b.hy * 2, b.hz * 2);
        m.add(new T.LineSegments(edgeBox, lineMat));
        S.add(m); d.movers.push({ b: b, m: m });
      } else if (b.cv) {
        var tex = convTex(T, b.cv, P);
        tex.repeat.set(b.hx * 2 / 1.6, b.hz * 2 / 1.6);
        var side = new T.MeshLambertMaterial({ color: new T.Color(shade(P.ground2, -0.35)) });
        var mm = new T.Mesh(new T.BoxGeometry(b.hx * 2, b.hy * 2, b.hz * 2), [side, side, new T.MeshLambertMaterial({ map: tex }), side, side, side]);
        mm.position.set(b.x, b.y, b.z); S.add(mm);
        d.conv.push({ b: b, tex: tex });
      }
    });
    // trappes (InstancedMesh)
    if (c.nTiles) {
      var tg = boxGeo(mix(P.accent2, '#FFFFFF', 0.3), shade(P.accent2, -0.3));
      var tm = new T.InstancedMesh(tg, new T.MeshLambertMaterial({ vertexColors: true }), c.nTiles);
      d.tileBoxes = c.boxes.filter(function (b) { return b.ti !== undefined; });
      var white = new T.Color(1, 1, 1);
      for (var i = 0; i < c.nTiles; i++) tm.setColorAt(i, white);
      tm.frustumCulled = false; S.add(tm); d.tiles = tm;
    }
    var stripe = function (len, cA, cB, seg) { var m = new Merger(T); for (var i = 0; i < seg; i++) m.add(G.box, mat(0, 0, -len / 2 + (i + 0.5) * len / seg, 0.42, 0.42, len / seg), i % 2 ? cA : cB); return m.geometry(); };
    c.hz.forEach(function (h) {
      if (h.t === 'sw') {
        var g = new T.Group(); g.position.set(h.x, h.y, h.z);
        var bar = new T.Mesh(stripe(h.L * 2, P.accent, '#FFFFFF', 9), vm); g.add(bar);
        [-h.L, h.L].forEach(function (zz) { var cap = new T.Mesh(G.sph, new T.MeshLambertMaterial({ color: new T.Color(INK) })); cap.scale.set(0.6, 0.6, 0.6); cap.position.z = zz; g.add(cap); });
        S.add(g); d.sweep.push({ h: h, g: g });
      } else if (h.t === 'hm') {
        var hg = new T.Group(); hg.position.set(h.px, h.py, h.pz);
        var rod = new T.Mesh(G.cyl10, new T.MeshLambertMaterial({ color: new T.Color('#8A8FA8') })); rod.scale.set(0.18, h.L, 0.18); rod.position.y = -h.L / 2; hg.add(rod);
        var hm = new Merger(T);
        hm.add(G.cyl10, mat(0, 0, 0, h.r * 2, 1.4, h.r * 2, Math.PI / 2, 0, 0), P.accent);
        [-0.45, 0.45].forEach(function (zz) { hm.add(G.cyl10, mat(0, 0, zz, h.r * 2 + 0.08, 0.16, h.r * 2 + 0.08, Math.PI / 2, 0, 0), INK); });
        hm.add(G.cyl10, mat(0, 0, 0.72, h.r * 1.2, 0.06, h.r * 1.2, Math.PI / 2, 0, 0), '#FFFFFF');
        var head = new T.Mesh(hm.geometry(), vm); head.position.y = -h.L; hg.add(head);
        S.add(hg); d.ham.push({ h: h, g: hg });
      } else if (h.t === 'pu') {
        var pm = new Merger(T);
        pm.add(G.box, mat(0, 0, 0, h.hx * 2, h.hy * 2, h.hz * 2), P.accent, shade(P.accent, -0.25));
        pm.add(G.box, mat(0, 0.1, -h.hz - 0.01, h.hx * 1.4, 0.18, 0.04), INK);
        var pmesh = new T.Mesh(pm.geometry(), vm);
        pmesh.add(new T.LineSegments(edgeBox, lineMat)); pmesh.children[0].scale.set(h.hx * 2, h.hy * 2, h.hz * 2);
        S.add(pmesh); d.push.push({ h: h, m: pmesh });
      } else if (h.t === 'bl') {
        var bc = { noel: '#FFFFFF', halloween: P.accent, espace: '#9AA0C8', plage: P.accent, foret: '#8B5A2B', printemps: P.accent }[v.th.id] || P.accent;
        var bg = G.ico1.clone().toNonIndexed(); bg.computeVertexNormals();
        var im = new T.InstancedMesh(bg, new T.MeshLambertMaterial({ color: new T.Color(bc) }), 14);
        im.count = 0; im.frustumCulled = false; S.add(im);
        d.balls = d.balls || []; d.balls.push({ h: h, m: im });
      }
    });
    // barrière de départ
    var gv = c.vis.filter(function (o) { return o.t === 'gate'; })[0];
    if (gv) {
      var gm = new T.Mesh(stripe(11.4, P.accent, '#FFFFFF', 12), vm);
      gm.rotation.y = Math.PI / 2; gm.position.set(0, gv.y + 0.75, gv.z); gm.scale.set(1, 1, 1);
      S.add(gm); d.gate = gm; d.gateY = gv.y + 0.75;
    }
  }
  function convTex(T, cv, P) {
    var dx = cv.x > 0 ? 1 : cv.x < 0 ? -1 : 0, du = cv.z < 0 ? 1 : cv.z > 0 ? -1 : 0; // écran du canvas : droite = +x, haut = −z
    var tex = canvasTex(T, 64, 64, function (g) {
      g.fillStyle = '#3B3F58'; g.fillRect(0, 0, 64, 64);
      g.translate(32, 32); g.rotate(Math.atan2(dx, du));
      g.strokeStyle = P.accent2; g.lineWidth = 9; g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-17, 10); g.lineTo(0, -8); g.lineTo(17, 10); g.stroke();
    });
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return tex;
  }

  /* ------------------------------ décor par thème ------------------------------ */
  function props(id) {
    var P = v.th.palette, G = GEO;
    var trunk = '#8B5A2B';
    function tree(M, x, y, z, s, cols, n) {
      M.add(G.cyl6, mat(x, y + 0.25 * s, z, 0.14 * s, 0.5 * s, 0.14 * s), trunk);
      for (var i = 0; i < n; i++) M.add(G.cone6, mat(x, y + (0.75 + i * 0.5) * s, z, (0.85 - i * 0.2) * s, 0.9 * s, (0.85 - i * 0.2) * s, 0, i * 0.4, 0), cols[i % cols.length]);
    }
    function mush(M, x, y, z, s) {
      M.add(G.cyl10, mat(x, y + 0.25 * s, z, 0.3 * s, 0.5 * s, 0.3 * s), '#FFF4E0');
      M.add(G.sph, mat(x, y + 0.55 * s, z, 0.9 * s, 0.5 * s, 0.9 * s), '#E63946');
      M.add(G.sph, mat(x + 0.2 * s, y + 0.75 * s, z - 0.15 * s, 0.15 * s), '#FFFFFF');
    }
    function rockP(M, x, y, z, s, col) { M.add(G.dode, mat(x, y + 0.3 * s, z, 1.1 * s, 0.8 * s, 0.9 * s, 0, s * 3, 0), col || '#9AA0A6'); }
    var T = {
      noel: [
        function (M, x, y, z, s) { tree(M, x, y, z, s, ['#2A9D5C', '#23864E'], 3); M.add(G.octa, mat(x, y + 2.1 * s, z, 0.3 * s), '#FFD23F'); M.add(G.cone6, mat(x, y + 1.85 * s, z, 0.22 * s, 0.3 * s, 0.22 * s), '#FFFFFF'); },
        function (M, x, y, z, s) { var cs = ['#E63946', '#3A86FF', '#FFD23F']; var cc = cs[Math.floor(Math.abs(x * 7 + z) % 3)]; M.add(G.box, mat(x, y + 0.35 * s, z, 0.7 * s), cc); M.add(G.box, mat(x, y + 0.36 * s, z, 0.72 * s, 0.72 * s, 0.14 * s), '#FFFFFF'); M.add(G.box, mat(x, y + 0.36 * s, z, 0.14 * s, 0.72 * s, 0.72 * s), '#FFFFFF'); },
        function (M, x, y, z, s) { M.add(G.sph, mat(x, y + 0.4 * s, z, 0.8 * s), '#FFFFFF'); M.add(G.sph, mat(x, y + 0.95 * s, z, 0.56 * s), '#FFFFFF'); M.add(G.cone8, mat(x, y + 0.98 * s, z - 0.3 * s, 0.1 * s, 0.3 * s, 0.1 * s, -Math.PI / 2, 0, 0), '#FF8A3D'); M.add(G.cyl10, mat(x, y + 1.28 * s, z, 0.4 * s, 0.3 * s, 0.4 * s), INK); },
        function (M, x, y, z, s) { for (var i = 0; i < 6; i++) M.add(G.cyl10, mat(x, y + (0.12 + i * 0.22) * s, z, 0.18 * s, 0.22 * s, 0.18 * s), i % 2 ? '#E63946' : '#FFFFFF'); M.add(G.tor, mat(x + 0.2 * s, y + 1.38 * s, z, 0.4 * s, 0.4 * s, 0.4 * s, 0, 0, 0), '#E63946'); }
      ],
      printemps: [
        function (M, x, y, z, s) { M.add(G.cyl6, mat(x, y + 0.5 * s, z, 0.16 * s, 1 * s, 0.16 * s), trunk); M.add(G.ico, mat(x, y + 1.4 * s, z, 1.5 * s), '#FFC2DD'); M.add(G.ico, mat(x + 0.4 * s, y + 1.2 * s, z - 0.3 * s, 0.9 * s), '#FF9CC8'); },
        function (M, x, y, z, s) { M.add(G.cyl6, mat(x, y + 0.35 * s, z, 0.05 * s, 0.7 * s, 0.05 * s), '#3E8E3A'); for (var i = 0; i < 5; i++) { var a = i * 1.2566; M.add(G.sph, mat(x + Math.cos(a) * 0.2 * s, y + 0.75 * s, z + Math.sin(a) * 0.2 * s, 0.24 * s, 0.1 * s, 0.24 * s), P.accent); } M.add(G.sph, mat(x, y + 0.78 * s, z, 0.18 * s), '#FFD23F'); },
        function (M, x, y, z, s) { M.add(G.cyl6, mat(x, y + 0.3 * s, z, 0.05 * s, 0.6 * s, 0.05 * s), '#3E8E3A'); M.add(G.cone8, mat(x, y + 0.75 * s, z, 0.5 * s, 0.5 * s, 0.5 * s, Math.PI, 0, 0), '#FF4F6D'); },
        mush
      ],
      foret: [
        function (M, x, y, z, s) { tree(M, x, y, z, s * 1.2, ['#2F6B3A', '#285C32'], 3); },
        function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.25 * s, z, 0.9 * s, 0.5 * s, 0.9 * s), '#8B5A2B'); M.add(G.cyl10, mat(x, y + 0.51 * s, z, 0.78 * s, 0.02 * s, 0.78 * s), '#D9A066'); },
        mush,
        function (M, x, y, z, s) { rockP(M, x, y, z, s); },
        function (M, x, y, z, s) { M.add(G.ico, mat(x, y + 0.4 * s, z, 1 * s), '#4E9A3A'); M.add(G.ico, mat(x + 0.5 * s, y + 0.3 * s, z, 0.7 * s), '#5BAA45'); }
      ],
      plage: [
        function (M, x, y, z, s) { for (var i = 0; i < 4; i++) M.add(G.cyl6, mat(x + i * i * 0.04 * s, y + (0.3 + i * 0.55) * s, z, 0.13 * s, 0.6 * s, 0.13 * s, 0, 0, -i * 0.08), '#A0703C'); for (var k = 0; k < 5; k++) { var a = k * 1.2566; M.add(G.box, mat(x + 0.5 * s + Math.cos(a) * 0.5 * s, y + 2.25 * s, z + Math.sin(a) * 0.5 * s, 1.2 * s, 0.06 * s, 0.34 * s, 0, -a, -0.35), '#2EAA5C'); } M.add(G.sph, mat(x + 0.5 * s, y + 2.1 * s, z, 0.26 * s), '#6B4423'); },
        function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.7 * s, z, 0.06 * s, 1.4 * s, 0.06 * s), '#FFFFFF'); M.add(G.cone8, mat(x, y + 1.45 * s, z, 2 * s, 0.5 * s, 2 * s), P.accent); M.add(G.cone8, mat(x, y + 1.47 * s, z, 0.9 * s, 0.53 * s, 0.9 * s), '#FFF4E0'); },
        function (M, x, y, z, s) { M.add(G.tor, mat(x, y + 0.1 * s, z, 1 * s, 1 * s, 1 * s, Math.PI / 2, 0, 0), '#FF4F4F'); },
        function (M, x, y, z, s) { rockP(M, x, y, z, s, '#C9B48A'); }
      ],
      halloween: [
        function (M, x, y, z, s) { M.add(G.sph, mat(x, y + 0.35 * s, z, 0.95 * s, 0.7 * s, 0.95 * s), '#FF7A1A'); M.add(G.cyl6, mat(x, y + 0.75 * s, z, 0.06 * s, 0.2 * s, 0.06 * s), '#3E8E3A'); M.add(G.box, mat(x - 0.16 * s, y + 0.42 * s, z - 0.44 * s, 0.14 * s, 0.14 * s, 0.05 * s, 0, 0, 0.78), '#2A0F00'); M.add(G.box, mat(x + 0.16 * s, y + 0.42 * s, z - 0.44 * s, 0.14 * s, 0.14 * s, 0.05 * s, 0, 0, 0.78), '#2A0F00'); },
        function (M, x, y, z, s) { M.add(G.box, mat(x, y + 0.45 * s, z, 0.7 * s, 0.9 * s, 0.22 * s), '#8A8FA8'); M.add(G.cyl10, mat(x, y + 0.9 * s, z, 0.7 * s, 0.22 * s, 0.7 * s, Math.PI / 2, 0, 0), '#8A8FA8'); },
        function (M, x, y, z, s) { M.add(G.cyl6, mat(x, y + 0.8 * s, z, 0.12 * s, 1.6 * s, 0.12 * s), '#3B2F4A'); M.add(G.cyl6, mat(x + 0.3 * s, y + 1.3 * s, z, 0.06 * s, 0.8 * s, 0.06 * s, 0, 0, -0.8), '#3B2F4A'); M.add(G.cyl6, mat(x - 0.25 * s, y + 1.1 * s, z, 0.05 * s, 0.6 * s, 0.05 * s, 0, 0, 0.9), '#3B2F4A'); },
        function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.35 * s, z, 0.9 * s, 0.7 * s, 0.9 * s), '#2B2238'); M.add(G.cyl10, mat(x, y + 0.71 * s, z, 0.8 * s, 0.04 * s, 0.8 * s), '#9BE564'); }
      ],
      espace: [
        function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.7 * s, z, 0.5 * s, 1.2 * s, 0.5 * s), '#E8ECFF'); M.add(G.cone8, mat(x, y + 1.6 * s, z, 0.5 * s, 0.6 * s, 0.5 * s), P.accent); M.add(G.sph, mat(x, y + 0.95 * s, z - 0.24 * s, 0.2 * s), P.accent2); [0, 2.09, 4.19].forEach(function (a) { M.add(G.box, mat(x + Math.sin(a) * 0.28 * s, y + 0.25 * s, z + Math.cos(a) * 0.28 * s, 0.05 * s, 0.45 * s, 0.3 * s, 0, a, 0), P.accent); }); },
        function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.5 * s, z, 0.08 * s, 1 * s, 0.08 * s), '#D8E4FF'); M.add(G.sph, mat(x, y + 1.05 * s, z, 0.9 * s, 0.25 * s, 0.9 * s, 0.6, 0, 0), '#D8E4FF'); M.add(G.sph, mat(x, y + 1.35 * s, z, 0.12 * s), '#FF3D3D'); },
        function (M, x, y, z, s) { M.add(G.octa, mat(x, y + 0.6 * s, z, 0.5 * s, 1.3 * s, 0.5 * s), P.accent2); M.add(G.octa, mat(x + 0.3 * s, y + 0.35 * s, z, 0.3 * s, 0.7 * s, 0.3 * s, 0, 0, -0.4), P.accent); },
        function (M, x, y, z, s) { rockP(M, x, y, z, s, '#8A8FB8'); }
      ]
    };
    return T[id] || T.printemps;
  }
  function buildDecor() {
    var T = v.THREE, c = v.c, P = v.th.palette, S = v.scene, G = GEO, id = v.th.id;
    var R = W().rng((c.seed ^ 0x5bd1e995) >>> 0), M = new Merger(T), list = props(id);
    function yAt(z) { var y = 0; for (var i = 0; i < c.wps.length; i++) { if (c.wps[i].z > z) break; y = c.wps[i].y; } return y; }
    var rock = shade(P.ground2, -0.38);
    // îlots de décor de chaque côté
    for (var z = -12; z < c.zEnd + 30; z += 4 + R() * 4) {
      [-1, 1].forEach(function (side) {
        if (R() < 0.25) return;
        var x = side * (8.5 + R() * 10), y = yAt(z) - 1.5 - R() * 5, rad = 1.5 + R() * 1.8;
        M.add(G.cyl6, mat(x, y - 0.4, z, rad, 0.8, rad, 0, R() * 3, 0), P.ground, shade(P.ground2, -0.12));
        M.add(G.cone6, mat(x, y - 0.8 - rad * 0.8, z, rad * 0.95, rad * 1.6, rad * 0.95, Math.PI, R() * 3, 0), rock);
        var n = 1 + Math.floor(R() * 3);
        for (var k = 0; k < n; k++) list[Math.floor(R() * list.length)](M, x + (R() - 0.5) * rad * 1.1, y, z + (R() - 0.5) * rad * 1.1, 0.8 + R() * 0.9);
      });
    }
    // grands éléments lointains
    for (var zz = -20; zz < c.zEnd + 60; zz += 9 + R() * 8) {
      [-1, 1].forEach(function (side) {
        var x = side * (26 + R() * 30), y = yAt(zz) - 12 - R() * 6;
        if (id === 'espace') { if (R() < 0.5) M.add(G.dode, mat(x, y + 14 + R() * 12, zz, 3 + R() * 4, 2.5 + R() * 3, 3 + R() * 3, R(), R(), R()), '#6A6F98'); return; }
        var hill = id === 'noel' ? '#E8F0FF' : id === 'halloween' ? '#2B2240' : id === 'plage' ? '#E8C77A' : shade(P.ground2, -0.1);
        M.add(G.cone6, mat(x, y + 6, zz, 6 + R() * 6, 14 + R() * 10, 6 + R() * 6, 0, R() * 3, 0), hill);
        list[Math.floor(R() * list.length)](M, x * 0.8, y + 4, zz + 3, 3 + R() * 3);
      });
    }
    // nuages
    if (id !== 'espace' && id !== 'halloween') {
      for (var q = 0; q < 26; q++) {
        var cx = (R() < 0.5 ? -1 : 1) * (14 + R() * 50), cy = 14 + R() * 18, cz = -20 + R() * (c.zEnd + 80);
        for (var b = 0; b < 3; b++) M.add(G.ico, mat(cx + b * 2.2 - 2.2, cy + (b === 1 ? 0.8 : 0), cz, 3.5 - Math.abs(b - 1) * 1.2, 1.8, 2.6), '#FFFFFF');
      }
    }
    var dm = new T.Mesh(M.geometry(), v.vmat); S.add(dm);
    // mer / vide
    if (id !== 'espace') {
      var sea = new T.Mesh(new T.PlaneGeometry(800, 800), new T.MeshLambertMaterial({ color: new T.Color(P.hazard) }));
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, -16, c.zEnd / 2); S.add(sea);
    } else {
      var sp = [], RR = W().rng(77);
      for (var i = 0; i < 600; i++) { var u = RR() * 2 - 1, a = RR() * Math.PI * 2, r = Math.sqrt(1 - u * u); sp.push(Math.cos(a) * r * 220, u * 220, Math.sin(a) * r * 220 + c.zEnd / 2); }
      var sgeo = new T.BufferGeometry(); sgeo.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
      S.add(new T.Points(sgeo, new T.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: true, fog: false })));
      var pl = new T.Mesh(G.ico1, new T.MeshLambertMaterial({ color: new T.Color(P.accent), fog: false })); pl.scale.set(40, 40, 40); pl.position.set(150, 70, c.zEnd + 260); S.add(pl);
      var ring = new T.Mesh(G.tor, new T.MeshLambertMaterial({ color: new T.Color(P.accent2), fog: false })); ring.scale.set(100, 100, 14); ring.position.copy(pl.position); ring.rotation.set(1.45, 0.25, 0.35); S.add(ring);
    }
    if (id === 'halloween') { var moon = new T.Mesh(G.ico1, new T.MeshBasicMaterial({ color: 0xFFF1C9, fog: false })); moon.scale.set(30, 30, 30); moon.position.set(-80, 70, c.zEnd + 160); S.add(moon); }
    // particules du thème autour de la caméra
    var pcol = { noel: '#FFFFFF', printemps: '#FF9CC8', foret: '#E07A2E', plage: '#FFFFFF', halloween: '#C9A6FF', espace: '#FFFFFF' }[id] || '#FFFFFF';
    var pts = []; for (var j = 0; j < 220; j++) pts.push((R() - 0.5) * 36, R() * 18 - 4, (R() - 0.5) * 36);
    var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    var dot = canvasTex(T, 32, 32, function (g) { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 13, 0, 7); g.fill(); });
    v.parts = new T.Points(pg, new T.PointsMaterial({ color: new T.Color(pcol), size: id === 'noel' ? 0.22 : 0.16, map: dot, transparent: true, opacity: 0.85, depthWrite: false, alphaTest: 0.1 }));
    v.parts.frustumCulled = false; v.partDir = id === 'plage' || id === 'halloween' ? 1 : id === 'espace' ? 0 : -1;
    S.add(v.parts);
  }

  /* ------------------------------ personnages ------------------------------ */
  function makeChar(pid) {
    var T = v.THREE, pl = v.ctx.player(pid) || { skin: 'robot', color: '#999999', name: '?' };
    var g = global.Skins.makeSkin3D(T, { skin: pl.skin, color: pl.color });
    var feet = g.children.slice(-2), body = g.userData.body;
    var bc = body.material.color.clone().multiplyScalar(0.88);
    var am = new T.MeshLambertMaterial({ color: bc });
    var arms = [-1, 1].map(function (sd) {
      var pv = new T.Group(); pv.position.set(sd * 0.33, 0.55, 0.02);
      var a = new T.Mesh(GEO.sph, am); a.scale.set(0.13, 0.3, 0.13); a.position.y = -0.14; pv.add(a); g.add(pv); return pv;
    });
    var root = new T.Group(); root.add(g); v.scene.add(root);
    var ch = { pid: pid, root: root, g: g, body: body, bs: body.scale.clone(), feet: feet, fb: feet.map(function (f) { return f.position.clone(); }), arms: arms,
      ph: 0, sq: 0, wasGr: true, yaw: 0, spin: 0, px: 0, py: 0, pz: 0, sp: 0, vy: 0, init: false };
    if (pid !== v.ctx.me) {
      var tx = canvasTex(T, 256, 64, function (c2) {
        c2.font = '800 34px "Bricolage Grotesque", system-ui, sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
        c2.lineWidth = 7; c2.strokeStyle = 'rgba(30,26,58,.9)'; c2.strokeText(pl.name || '?', 128, 34); c2.fillStyle = '#FFFFFF'; c2.fillText(pl.name || '?', 128, 34);
      });
      var spr = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false }));
      spr.scale.set(1.7, 0.42, 1); spr.position.y = 1.55; spr.renderOrder = 10; root.add(spr); ch.tag = spr;
    }
    return ch;
  }
  function animChar(ch, o, dt, t) {
    if (!ch.init) { ch.px = o.x; ch.py = o.y; ch.pz = o.z; ch.yaw = o.yaw; ch.init = true; }
    var vx = (o.x - ch.px) / Math.max(dt, 1e-3), vz = (o.z - ch.pz) / Math.max(dt, 1e-3), vy = (o.y - ch.py) / Math.max(dt, 1e-3);
    ch.sp += (Math.min(9, Math.sqrt(vx * vx + vz * vz)) - ch.sp) * Math.min(1, dt * 10);
    ch.vy += (vy - ch.vy) * Math.min(1, dt * 12);
    ch.px = o.x; ch.py = o.y; ch.pz = o.z;
    ch.root.position.set(o.x, o.y, o.z);
    ch.yaw += wrapA(o.yaw - ch.yaw) * Math.min(1, dt * 16);
    ch.root.rotation.y = ch.yaw;
    if (o.stun) ch.spin += dt * 13; else ch.spin += wrapA(0 - ch.spin) * Math.min(1, dt * 10);
    ch.g.rotation.y = ch.spin;
    if (!ch.wasGr && o.gr) ch.sq = 1;
    ch.wasGr = o.gr; ch.sq = Math.max(0, ch.sq - dt * 6);
    var run = o.gr ? Math.min(1, ch.sp / 5.5) : 0, air = !o.gr && !o.dead;
    ch.ph += dt * (5 + ch.sp * 2) * (o.gr ? 1 : 0.35);
    var s = Math.sin(ch.ph), cs = Math.cos(ch.ph);
    for (var i = 0; i < 2; i++) {
      var sg = i ? -1 : 1, f = ch.feet[i], b = ch.fb[i];
      f.position.z = b.z + sg * s * 0.17 * run + (air ? (i ? -0.1 : 0.12) : 0);
      f.position.y = b.y + Math.max(0, sg * cs) * 0.1 * run + (air ? 0.06 : 0);
    }
    var up = air ? (ch.vy > 0 ? 2.5 : 2.0 + Math.sin(t * 22) * 0.4) : o.dead ? 2.6 + Math.sin(t * 30) * 0.5 : 0.18;
    if (o.fin && o.gr) up = 2.7 + Math.sin(t * 8) * 0.3;
    ch.arms[0].rotation.set(-s * 1.1 * run, 0, -up);
    ch.arms[1].rotation.set(s * 1.1 * run, 0, up);
    var st = air ? (ch.vy > 1 ? 0.14 : ch.vy < -3 ? -0.04 : 0.05) : 0;
    var sqz = ch.sq * 0.28;
    ch.body.scale.set(ch.bs.x * (1 - st * 0.6 + sqz * 0.7), ch.bs.y * (1 + st - sqz), ch.bs.z * (1 - st * 0.6 + sqz * 0.7));
    var hop = o.fin && o.gr ? Math.abs(Math.sin(t * 6)) * 0.35 : 0;
    ch.g.position.y = Math.abs(s) * 0.05 * run + hop;
    ch.g.rotation.x = run * 0.16 + (o.dash ? 0.55 : 0) + (o.stun ? -0.3 : 0);
  }

  /* ------------------------------ boucle ------------------------------ */
  function interp(pid, rt) {
    var b = v.snaps, a = null, c = null;
    for (var i = b.length - 1; i >= 0; i--) { if (!b[i].m[pid]) continue; if (b[i].T <= rt) { a = b[i]; break; } c = b[i]; }
    if (!a && !c) return null;
    if (!a) a = c; if (!c) c = a;
    var ea = a.m[pid], ec = c.m[pid], k = c.T > a.T ? clamp((rt - a.T) / (c.T - a.T), 0, 1) : 0;
    if (Math.abs(ec[3] - ea[3]) > 4 || Math.abs(ec[2] - ea[2]) > 4) k = 1; // réapparition : pas d'interpolation
    var f = ec[5];
    return { x: ea[1] + (ec[1] - ea[1]) * k, y: ea[2] + (ec[2] - ea[2]) * k, z: ea[3] + (ec[3] - ea[3]) * k, yaw: ea[4] + wrapA(ec[4] - ea[4]) * k,
      gr: !!(f & 1), stun: !!(f & 2), dash: !!(f & 4), dead: !!(f & 8), fin: !!(f & 16), cp: ec[6], fr: ec[7] };
  }
  function frame(nowMs) {
    if (!v) return;
    v.raf = requestAnimationFrame(frame);
    var dt = Math.min(0.1, Math.max(0.001, (nowMs - (v.lastNow || nowMs)) / 1000)); v.lastNow = nowMs;
    var s = v.snap;
    if (s && s.me) sendInput(false);
    if (!v.ready || !s) return;
    var w = W(), c = v.c, Tn = nowMs / 1000 + v.off, t = nowMs / 1000;
    // --- prédiction du joueur local
    var p = v.p;
    if (p && s.ph === 'run') {
      if (Math.abs(v.simT - Tn) > 0.25) v.simT = Tn;
      var iv = canPlay() ? inputVec() : { x: 0, z: 0 }, n = 0;
      while (v.simT + w.DT <= Tn && n++ < 8) { v.simT += w.DT; w.step(c, p, iv.x, iv.z, v.simT, v.tiles); }
      if (p.hk !== v.lastHk) { v.lastHk = p.hk; v.ctx.sfx('bad'); v.ctx.vibrate(40); }
      if (p.falls !== v.lastFalls) { v.lastFalls = p.falls; note('Plouf ! Retour au point de contrôle', 1600); v.ctx.sfx('bad'); }
      if (p.bn !== v.lastBn) { v.lastBn = p.bn; v.ctx.sfx('join'); }
      if (p.cp > v.lastCp) { v.lastCp = p.cp; if (p.cp > 0) { note('Point de contrôle !', 1400); v.ctx.sfx('ding'); } }
      for (var si = 0; si < c.segs.length; si++) { var sg = c.segs[si]; if (p.z >= sg.z0 && p.z < sg.z1 && si !== v.segIdx) { v.segIdx = si; showSeg(sg.n); } }
    } else if (p && s.ph === 'cd') v.simT = Tn;
    // --- objets mobiles
    var d = v.vis, A = { x: 0, y: 0, z: 0 };
    d.movers.forEach(function (o) { w.boxAt(o.b, Tn, A); o.m.position.set(A.x, A.y, A.z); });
    d.conv.forEach(function (o) { o.tex.offset.x -= o.b.cv.x * dt / 1.6; o.tex.offset.y += o.b.cv.z * dt / 1.6; });
    d.sweep.forEach(function (o) { o.g.rotation.y = o.h.w * Tn + o.h.ph; });
    d.ham.forEach(function (o) { o.g.rotation.z = o.h.A * Math.sin(o.h.w * Tn + o.h.ph); });
    d.push.forEach(function (o) { o.m.position.set(o.h.x + o.h.a * Math.sin(o.h.w * Tn + o.h.ph), o.h.y, o.h.z); });
    var ballSh = [];
    if (d.balls) d.balls.forEach(function (o) {
      var k = 0;
      w.balls(o.h, Tn, function (x, y, z, sv) {
        if (k >= 14) return;
        var age = sv / o.h.sp, drop = age < 0.35 ? (0.35 - age) / 0.35 : 0;
        D.position.set(x, y + drop * 2.2, z); D.rotation.set(-sv / o.h.r, 0, 0); var sc = o.h.r * 2 * (age < 0.15 ? age / 0.15 : 1); D.scale.set(sc, sc, sc); D.updateMatrix();
        o.m.setMatrixAt(k++, D.matrix);
        if (z >= o.h.rz0) ballSh.push(x, z, sc, -Math.atan2(o.h.ry1 - o.h.ry0, o.h.rz1 - o.h.rz0), y - o.h.r);
      });
      o.m.count = k; o.m.instanceMatrix.needsUpdate = true;
    });
    if (d.tiles) {
      var tb = d.tileBoxes, tc = new v.THREE.Color();
      for (var ti = 0; ti < tb.length; ti++) {
        var b = tb[ti], stt = v.tiles[b.ti] || 0, an = v.tileAnim[b.ti] || (v.tileAnim[b.ti] = { s: 0, t: 0 });
        if (an.s !== stt) { an.s = stt; an.t = t; }
        var oy = 0, ox = 0, sc2 = 1;
        if (stt === 1) { ox = Math.sin(t * 70 + ti) * 0.06; tc.setRGB(1, 0.62, 0.55); }
        else if (stt === 2) { var ft = t - an.t; oy = -0.5 * 26 * ft * ft; if (oy < -30) sc2 = 0; tc.setRGB(1, 0.62, 0.55); }
        else { var bt = t - an.t; sc2 = an.t ? Math.min(1, bt / 0.25) : 1; tc.setRGB(1, 1, 1); }
        D.position.set(b.x + ox, b.y + oy, b.z); D.rotation.set(stt === 2 ? (t - an.t) * 1.5 : 0, 0, 0); D.scale.set(b.hx * 2 * sc2, b.hy * 2 * sc2, b.hz * 2 * sc2); D.updateMatrix();
        d.tiles.setMatrixAt(ti, D.matrix); d.tiles.setColorAt(ti, tc);
      }
      d.tiles.instanceMatrix.needsUpdate = true; if (d.tiles.instanceColor) d.tiles.instanceColor.needsUpdate = true;
    }
    if (d.gate) {
      if (s.ph === 'cd') { d.gate.position.y = d.gateY; d.gate.visible = true; }
      else if (d.gate.visible) { d.gate.position.y += dt * 9; if (d.gate.position.y > d.gateY + 7) d.gate.visible = false; }
    }
    // --- personnages
    var rt = Tn - 0.1, seen = {}, shadowN = 0;
    var me = v.ctx.me, meVis = null;
    s.P.forEach(function (e) {
      var pid = e[0]; seen[pid] = 1;
      var ch = v.chars[pid] || (v.chars[pid] = makeChar(pid)), o;
      if (pid === me && p) {
        if (!v.mv) v.mv = { x: p.x, y: p.y, z: p.z };
        var jx = p.x - v.mv.x, jy = p.y - v.mv.y, jz = p.z - v.mv.z;
        if (jx * jx + jy * jy + jz * jz > 9) { v.mv.x = p.x; v.mv.y = p.y; v.mv.z = p.z; ch.init = false; }
        else { var kk = Math.min(1, dt * 22); v.mv.x += jx * kk; v.mv.y += jy * kk; v.mv.z += jz * kk; }
        o = { x: v.mv.x, y: v.mv.y, z: v.mv.z, yaw: p.yaw, gr: p.gr, stun: p.stun > 0, dash: p.dash > 0, dead: p.dead > 0, fin: !!e[7] };
        meVis = o;
      } else {
        o = interp(pid, rt);
        if (!o) return;
        if (o.dead && ch.init && Math.abs(o.z - ch.pz) > 4) ch.init = false;
      }
      animChar(ch, o, dt, t);
      ch.root.visible = !(o.dead && o.y < (c.cps[o.cp || 0] || c.cps[0]).y - 6);
      var gy = w.groundAt(c, o.x, o.z, o.y + 0.15, Tn, v.tiles);
      if (gy > -1e8 && shadowN < 16 && ch.root.visible) {
        var hgt = o.y - gy, sc3 = clamp(1 - hgt * 0.12, 0.35, 1) * 0.95;
        var tilt = 0; c.ramps.forEach(function (rp) { if (o.x >= rp.x0 && o.x <= rp.x1 && o.z >= rp.z0 && o.z <= rp.z1 && Math.abs(w.rampH(rp, o.z) - gy) < 0.01) tilt = -Math.atan2(rp.y1 - rp.y0, rp.z1 - rp.z0); });
        D.position.set(o.x, gy + 0.04, o.z); D.rotation.set(tilt, 0, 0); D.scale.set(sc3, 1, sc3); D.updateMatrix();
        v.shadows.setMatrixAt(shadowN++, D.matrix);
      }
      if (pid !== me) ch.lastO = o;
    });
    for (var bi = 0; bi < ballSh.length && shadowN < 24; bi += 5) {
      D.position.set(ballSh[bi], ballSh[bi + 4] + 0.04, ballSh[bi + 1]); D.rotation.set(ballSh[bi + 3], 0, 0); D.scale.set(ballSh[bi + 2] * 1.1, 1, ballSh[bi + 2] * 1.1); D.updateMatrix();
      v.shadows.setMatrixAt(shadowN++, D.matrix);
    }
    v.shadows.count = shadowN; v.shadows.instanceMatrix.needsUpdate = true;
    Object.keys(v.chars).forEach(function (pid) { if (!seen[pid]) { v.scene.remove(v.chars[pid].root); delete v.chars[pid]; } });
    // --- caméra (spectateur après l'arrivée)
    var tgt = meVis;
    if (s.me && s.me.fin && v.finAt && nowMs - v.finAt > 3000) {
      var best = null, bp = -1e9;
      s.P.forEach(function (e) { if (e[0] === me || e[7]) return; var pr = e[6] * 1000 + e[3]; if (pr > bp) { bp = pr; best = e[0]; } });
      if (best && v.chars[best] && v.chars[best].lastO) {
        tgt = v.chars[best].lastO;
        if (v.spect !== best) { v.spect = best; var pl = v.ctx.player(best); note('Tu regardes ' + (pl ? pl.name : '…'), 2000); }
      } else v.spect = null;
    }
    if (tgt) {
      var W2 = v.cv.clientWidth || 1, H2 = v.cv.clientHeight || 1, portrait = W2 < H2;
      var cpY = c.cps[(tgt.cp !== undefined ? tgt.cp : (p ? p.cp : 0))] ? c.cps[tgt.cp !== undefined ? tgt.cp : (p ? p.cp : 0)].y : 0;
      if (tgt.gr && !tgt.dead) v.camGy = tgt.y;
      if (v.camGy === undefined) v.camGy = tgt.y;
      var ty = tgt.dead ? Math.max(tgt.y, cpY - 1, v.camGy - 2) : Math.max(tgt.y, v.camGy - 2);
      var oy2 = portrait ? 5.4 : 3.7, oz = portrait ? -8.6 : -6.6, la = portrait ? 4.5 : 3.6;
      var cx = tgt.x * 0.65, kz = 1 - Math.exp(-dt * 7);
      var cam = v.camera.position;
      cam.x += (cx - cam.x) * kz; cam.y += (ty + oy2 - cam.y) * (1 - Math.exp(-dt * 5)); cam.z += (tgt.z + oz - cam.z) * kz;
      v.look.x += (tgt.x * 0.85 - v.look.x) * kz; v.look.y += (ty + 0.9 - v.look.y) * (1 - Math.exp(-dt * 5)); v.look.z += (tgt.z + la - v.look.z) * kz;
      v.camera.lookAt(v.look);
      var fov = portrait ? 74 : 58; if (v.camera.fov !== fov) { v.camera.fov = fov; v.camera.updateProjectionMatrix(); }
    }
    // --- particules
    if (v.parts) {
      var pa = v.parts.geometry.attributes.position, arr = pa.array, cp2 = v.camera.position;
      for (var j = 0; j < arr.length; j += 3) {
        if (v.partDir) { arr[j + 1] += v.partDir * dt * (1.2 + (j % 7) * 0.15); arr[j] += Math.sin(t + j) * dt * 0.3; }
        if (arr[j + 1] < -6) arr[j + 1] += 22; else if (arr[j + 1] > 16) arr[j + 1] -= 22;
      }
      pa.needsUpdate = true;
      v.parts.position.set(Math.round(cp2.x / 36) * 36, cp2.y - 4, Math.round(cp2.z / 36) * 36);
    }
    // --- bouton pousser (recharge)
    if (p) { var cdv = clamp(p.dcd / 1.4, 0, 1); if (v.hud.cd !== cdv) { v.hud.cd = cdv; v.q('.pc-push').style.setProperty('--cd', cdv.toFixed(2)); v.q('.pc-push').classList.toggle('wait', cdv > 0); } }
    // --- taille + rendu + qualité adaptative
    var cw = v.cv.clientWidth, chh = v.cv.clientHeight;
    if (cw && chh && (cw !== v.cw || chh !== v.ch)) { v.cw = cw; v.ch = chh; v.renderer.setSize(cw, chh, false); v.camera.aspect = cw / chh; v.camera.updateProjectionMatrix(); }
    v.renderer.render(v.scene, v.camera);
    // qualité adaptative (descend jusqu'à 1, remonte si fluide)
    if (dt < 0.09 && !document.hidden) v.frames.push({ dt: dt });
    if (v.frames.length >= 120) {
      var avg = 0; v.frames.forEach(function (f) { avg += f.dt; }); avg /= v.frames.length;
      var floor = Math.min(1, v.prMax);
      if (avg > 1 / 30 && v.pr > floor) { v.pr = Math.max(floor, v.pr - 0.25); v.renderer.setPixelRatio(v.pr); v.cw = 0; }
      else if (avg < 1 / 52 && v.pr < v.prMax) { v.pr = Math.min(v.prMax, v.pr + 0.25); v.renderer.setPixelRatio(v.pr); v.cw = 0; }
      v.frames = [];
    }
  }

  function unmount() {
    if (!v) return;
    cancelAnimationFrame(v.raf);
    clearTimeout(v.bigT); clearTimeout(v.noteT);
    window.removeEventListener('keydown', v.onKey);
    window.removeEventListener('keyup', v.onKey);
    window.removeEventListener('blur', v.onBlur);
    if (v.scene) v.scene.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
    });
    if (v.renderer) { v.renderer.dispose(); if (v.renderer.forceContextLoss) v.renderer.forceContextLoss(); }
    v.el.innerHTML = '';
    v.token = null;
    v = null;
  }

  global.ParcoursView = { mount: mount, render: render, unmount: unmount, _debug: function () { return v; } };
})(typeof window !== 'undefined' ? window : globalThis);
