/* Turbo Baston — combat de bolides jouets (id: turbo).
 * Règles : turbo-core.js ; monde 3D : turbo-view.js ; ici : déclaration, HUD « autocollants de course », caméra, prédiction, effets. */
(function (global) {
  'use strict';
  var C = global.TurboCore, INK = '#1E1A3A', S = null;
  function svg(d) { return '<svg viewBox="0 0 48 48">' + d + '</svg>'; }
  var K = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"', N = 'fill="none" ' + K;
  var ICO = {
    ventouses: svg('<path d="M6 36 L28 18" stroke="#1E1A3A" stroke-width="9" stroke-linecap="round"/><path d="M6 36 L28 18" stroke="#3A86FF" stroke-width="4" stroke-linecap="round"/><path d="M26 10 Q40 14 38 30 Q30 28 27 24 Q24 18 26 10 Z" fill="#FF5A36" ' + K + '/><path d="M4 28 L10 26 M14 42 L16 36" ' + K + '/>'),
    canard: svg('<path d="M5 28 Q14 32 20 26 Q12 20 16 12 Q22 5 30 9 Q37 13 33 23 Q44 27 40 36 Q35 44 20 43 Q5 42 5 28 Z" fill="#FFD23F" ' + K + '/><path d="M33 13 L44 14 L35 20 Z" fill="#FF7A2E" ' + K + '/><circle cx="26" cy="15" r="2.4" fill="#1E1A3A"/><path d="M24 8 L22 3" ' + K + '/><circle cx="21" cy="3" r="2.5" fill="#FF3D3D"/>'),
    bulle: svg('<circle cx="24" cy="24" r="19" fill="#9FE8FF" ' + K + '/><path d="M12 22 Q14 12 23 10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><rect x="14" y="24" width="20" height="8" rx="3" fill="#FF5A36" ' + K + '/><circle cx="18" cy="33" r="3" fill="#fff" ' + K + '/><circle cx="30" cy="33" r="3" fill="#fff" ' + K + '/>'),
    klaxon: svg('<path d="M4 20 H13 L28 8 V40 L13 28 H4 Z" fill="#E8FF3A" ' + K + '/><path d="M33 17 Q38 24 33 31 M38 11 Q47 24 38 37" ' + N + '/>'),
    aimant: svg('<path d="M8 8 H18 V26 Q18 32 24 32 Q30 32 30 26 V8 H40 V26 Q40 42 24 42 Q8 42 8 26 Z" fill="#FF3D5A" ' + K + '/><path d="M8 8 H18 V16 H8 Z M30 8 H40 V16 H30 Z" fill="#fff" ' + K + '/>'),
    grappin: svg('<path d="M5 43 Q8 26 22 26" ' + N + '/><circle cx="29" cy="20" r="13" fill="#9B5DE5" ' + K + '/><circle cx="29" cy="20" r="5" fill="#FFD23F" ' + K + '/><path d="M38 8 L44 4 M41 14 L46 14" ' + K + '/>'),
    ressort: svg('<path d="M12 42 H36 M14 37 L34 32 M14 32 L34 27 M14 27 L34 22 M14 37 V32 M34 32 V27 M14 32 V27" ' + N + '/><path d="M10 20 H38 V14 H10 Z" fill="#33E6FF" ' + K + '/><path d="M24 11 V2 M19 6 L24 1 L29 6" ' + N + '/>'),
    slime: svg('<path d="M12 6 H36 V14 H12 Z" fill="#5E6880" ' + K + '/><path d="M10 14 H38 V28 Q38 34 34 32 Q31 31 31 36 Q31 45 26 44 Q21 43 22 36 Q22 32 18 33 Q10 36 10 28 Z" fill="#7BE04A" ' + K + '/><circle cx="19" cy="22" r="2.5" fill="#1E1A3A"/><circle cx="29" cy="22" r="2.5" fill="#1E1A3A"/>'),
    eau: svg('<path d="M24 14 Q41 17 38 32 Q34 45 24 45 Q14 45 10 32 Q7 17 24 14 Z" fill="#3AA8FF" ' + K + '/><path d="M20 14 L18 7 H30 L28 14 Z" fill="#2279C9" ' + K + '/><path d="M16 30 Q15 23 21 21" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'),
    survie: svg('<path d="M24 3 L42 9 V24 Q42 38 24 46 Q6 38 6 24 V9 Z" fill="#FF5A36" ' + K + '/><path d="M24 13 L27.500 20.500 L36 21.500 L30 27 L31.500 35 L24 31 L16.500 35 L18 27 L12 21.500 L20.500 20.500 Z" fill="#E8FF3A" ' + K + '/>'),
    elim: svg('<path d="M8 6 V44 M8 8 H40" ' + N + '/><circle cx="28" cy="26" r="15" fill="#FFB02E" ' + K + '/><circle cx="28" cy="26" r="7" fill="#FFE27A" ' + K + '/><path d="M20 8 V12 M36 8 V12" ' + K + '/>'),
    course: svg('<path d="M10 4 V45" ' + K + '/><path d="M10 6 H42 V28 H10 Z" fill="#fff" ' + K + '/><path d="M10 6 H18 V13.300 H10 Z M26 6 H34 V13.300 H26 Z M18 13.300 H26 V20.600 H18 Z M34 13.300 H42 V20.600 H34 Z M10 20.600 H18 V28 H10 Z M26 20.600 H34 V28 H26 Z" fill="#1E1A3A"/>'),
    collecte: svg('<path d="M24 4 L41 14 V34 L24 44 L7 34 V14 Z" fill="#D5DEEC" ' + K + '/><circle cx="24" cy="24" r="9" fill="#1E1A3A"/><path d="M13 16 L20 12" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'),
    vie: svg('<path d="M34 5 A11 11 0 0 0 22 19 L6 35 L13 42 L29 26 A11 11 0 0 0 43 14 L36 20 L29 19 L28 12 Z" fill="#2EE6A8" ' + K + '/>'),
    gong: svg('<circle cx="24" cy="27" r="16" fill="#fff" ' + K + '/><path d="M24 27 V17 M24 27 L31 30 M19 4 H29 M24 4 V10" ' + N + '/>')
  };
  var CAR_SVG = {
    puce: '<svg viewBox="0 0 64 36"><path d="M8 26 Q8 14 22 13 Q30 5 44 10 Q58 13 58 26 Z" fill="VAR" ' + K + '/><path d="M26 14 Q32 8 41 12 L42 18 H26 Z" fill="#CFF3FF" ' + K + '/><circle cx="19" cy="28" r="6" fill="#fff" ' + K + '/><circle cx="47" cy="28" r="6" fill="#fff" ' + K + '/><path d="M6 14 H1 M4 9 V19" ' + K + '/></svg>',
    buggy: '<svg viewBox="0 0 64 36"><path d="M5 9 H17 V14 H5 Z" fill="VAR" ' + K + '/><path d="M12 14 V22" ' + K + '/><path d="M8 27 V21 L26 18 L58 21 V27 Z" fill="VAR" ' + K + '/><path d="M24 18 L30 7 H40 L44 19" fill="none" ' + K + '/><circle cx="17" cy="28" r="7" fill="#fff" ' + K + '/><circle cx="49" cy="28" r="7" fill="#fff" ' + K + '/></svg>',
    pickup: '<svg viewBox="0 0 64 36"><path d="M4 25 V13 H28 L32 4 H44 L49 13 H58 V25 Z" fill="VAR" ' + K + '/><path d="M33 13 L35 8 H42 L45 13 Z" fill="#CFF3FF" ' + K + '/><path d="M58 18 H62 V26 H56" fill="none" ' + K + '/><circle cx="17" cy="27" r="7.500" fill="#fff" ' + K + '/><circle cx="48" cy="27" r="7.500" fill="#fff" ' + K + '/></svg>'
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ord(n) { return n + '<sup>' + (n === 1 ? 'er' : 'e') + '</sup>'; }
  function dec(n) { return (Math.round(n * 10) / 10).toFixed(1).replace('.', ','); }
  function name(pid) { var p = S.ctx.player(pid); return p ? p.name : '?'; }

  function mount(el, ctx) {
    var P3 = global.Party3D, ui = document.createElement('div'); ui.className = 'tb-ui';
    ui.innerHTML = '<div class="tb-vig"></div><div class="tb-left"><div class="tb-top"><div class="tb-rank"><b>–</b></div><div class="tb-mode"><i></i><span></span></div></div><div class="tb-hp"><i></i><b></b><em></em></div><div class="tb-bag"></div><ol class="tb-list"></ol></div>' +
      '<canvas class="tb-map" width="220" height="220"></canvas><div class="tb-time"></div><div class="tb-msg"></div><div class="tb-feed"></div><div class="tb-drone"></div>' +
      '<div class="tb-pres"><div class="tb-card"><small></small><div class="tb-ic"></div><b></b><p></p><em></em></div><div class="tb-ch"><span>Choisis ton bolide</span><div></div></div></div><div class="tb-res"></div>';
    el.appendChild(ui);
    S = { el: el, ctx: ctx, ui: ui, snap: null, view: null, W: null, key: '', ip: P3.interp({ delay: 0.1, jump: 6, angles: ['h'] }), cars: {}, ents: {}, lastEv: null, P: null, h: {}, cam: null, drawMap: null, fr: 0, msgT: 0, sk: 0, skid: [], orb: 0, foam: 0 };
    S.q = function (s) { return ui.querySelector(s); };
    S.hud = P3.hud(el, ctx);
    S.ctl = P3.controls(el, ctx, { buttons: [{ id: 'turbo', label: 'Turbo' }, { id: 'gadget', label: 'Gadget' }], onButton: function (id, d) {
      if (!S || !d) return; var m = mine(S.snap); if (id === 'gadget') { if (!m || (m[C.I.fl] & C.F.drone ? m[C.I.cd] > 0 : !m[C.I.item])) ctx.sfx('error'); } else if (m && m[C.I.tb] > 0.05) ctx.tone(180, 0.09, 'sawtooth');
    } });
    S.obj = S.ctl.el.querySelector('[data-id="gadget"] span'); S.tb = S.ctl.el.querySelector('[data-id="turbo"]');
    S.q('.tb-ch').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || !S || S.ctx.spectating) return; S.ctx.send({ t: 'ch', k: b.getAttribute('data-k') }); S.ctx.sfx('tap'); });
    S.hnd = P3.create(el, ctx, { frame: frame, fog: [60, 190], particles: false });
    S.hnd.then(function (v) {
      if (!v || !S) return; S.view = v; var T = v.THREE, TV = global.TurboView; S.hemi = []; v.scene.children.forEach(function (o) { if (o.isLight) S.hemi.push(o); });
      function inst(g, n, m) { var o = new T.InstancedMesh(g, m || v.vmat, n); o.count = 0; o.frustumCulled = false; v.scene.add(o); return o; }
      S.in = { capsule: inst(TV.geo(v, 'capsule'), 10), boulon: inst(TV.geo(v, 'boulon'), 46), or: inst(TV.geo(v, 'or'), 20), cle: inst(TV.geo(v, 'cle'), 6), canard: inst(TV.geo(v, 'canard'), 24), slime: inst(TV.geo(v, 'slime'), 30), ventouse: inst(TV.geo(v, 'ventouse'), 40), mousse: inst(TV.geo(v, 'mousse'), 16), eau: inst(TV.geo(v, 'eau'), 12), fanion: inst(TV.geo(v, 'fanion'), 12) };
      var pl = new T.PlaneGeometry(1, 1); S.bb = inst(pl, 8, new T.MeshBasicMaterial({ color: INK, fog: false })); S.bf = inst(pl.clone(), 8, new T.MeshBasicMaterial({ color: 0xffffff, fog: false })); S.bf.renderOrder = 3; var w = new T.Color(1, 1, 1), i; S.bf.count = 8; for (i = 0; i < 8; i++) S.bf.setColorAt(i, w); S.bf.count = 0; // (la taille du tampon de couleurs dépend de count)
      var sg = new T.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2); S.skm = inst(sg, 140, new T.MeshBasicMaterial({ color: 0x120E26, transparent: true, opacity: 0.26, depthWrite: false }));
      S.D = new T.Object3D(); S.col = new T.Color();
      S.port = TV.model(v, 'portail'); S.coff = TV.model(v, 'coffre'); S.arrow = TV.model(v, 'fleche'); S.arrow.material = new T.MeshBasicMaterial({ color: 0xE8FF3A, depthTest: false, transparent: true, fog: false }); S.arrow.renderOrder = 9; S.zone = new T.Mesh(new T.RingGeometry(2.7, 3.2, 32), new T.MeshBasicMaterial({ color: 0xE8FF3A, side: T.DoubleSide, transparent: true, opacity: 0.9 })); S.zone.rotation.x = -Math.PI / 2; S.ray = new T.Mesh(new T.CylinderGeometry(2.8, 2.8, 14, 20, 1, true), new T.MeshBasicMaterial({ color: 0xE8FF3A, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false }));
      [S.port, S.coff, S.arrow, S.zone, S.ray].forEach(function (o) { o.visible = false; v.scene.add(o); });
      // mousse qui se referme (dernier debout)
      var fp = [], n = 48; for (i = 0; i < n * 6; i++) fp.push(0, 0.3, 0); S.fg = new T.BufferGeometry(); S.fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); S.fm = new T.Mesh(S.fg, new T.MeshBasicMaterial({ color: 0xF4FBFF, side: T.DoubleSide, transparent: true, opacity: 0.88 })); S.fm.frustumCulled = false; S.fm.visible = false; v.scene.add(S.fm); S.fb = inst(v.geo.sph, 60, new T.MeshLambertMaterial({ color: 0xFFFFFF }));
      S.ropeM = new T.MeshBasicMaterial({ color: 0x9B5DE5 }); S.ropes = [0, 1, 2, 3].map(function () { var r = new T.Mesh(v.geo.box, S.ropeM); r.visible = false; v.scene.add(r); return r; });
      if (S.snap) { S.key = ''; world(S.snap); }
    });
  }
  function mine(s) { return s ? row(s, S.ctx.me) : null; }
  function row(s, pid) { for (var i = 0; i < s.C.length; i++) if (s.C[i][0] === pid) return s.C[i]; return null; }
  function txt(k, v, html) { if (S.h[k] === v) return false; S.h[k] = v; S.q('.' + k)[html ? 'innerHTML' : 'textContent'] = v; return true; }
  function msg(t, ms, cls) { var m = S.q('.tb-msg'); m.className = 'tb-msg'; void m.offsetWidth; m.innerHTML = t; m.className = 'tb-msg on ' + (cls || ''); clearTimeout(S.msgT); S.msgT = setTimeout(function () { if (S) m.className = 'tb-msg'; }, ms || 1000); }
  function feed(html) { var f = S.q('.tb-feed'), d = document.createElement('div'); d.innerHTML = html; f.appendChild(d); while (f.children.length > 3) f.removeChild(f.firstChild); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3200); }
  function later(f, ms) { setTimeout(function () { if (S) f(); }, ms); }

  function world(s) {
    var key = s.a.join() + '|' + s.m[0]; if (key === S.key || !S.view) return; S.key = key; var v = S.view, A = S.A = C.arena(s.a[0], s.a[1]);
    if (S.W) S.W.dispose(); S.W = global.TurboView.world(v, A); var M = S.W.A; v.root.style.background = 'linear-gradient(180deg,' + M.sky[0] + ',' + M.sky[1] + ' 50%,' + M.sky[2] + ')'; v.scene.fog.color.set(M.fog);
    S.hemi.forEach(function (l) { l.intensity = l.isHemisphereLight ? M.hemi : M.sun; l.color.set(M.light); if (l.groundColor) l.groundColor.set('#8A84A8'); });
    if (S.skm) { S.skm.material.color.set(s.a[0] === 'bain' ? '#FFFFFF' : '#120E26'); S.skm.material.opacity = s.a[0] === 'bain' ? 0.5 : 0.2; } S.drawMap = global.TurboView.map(S.q('.tb-map'), A); S.P = null; S.cam = null; S.skid = []; S.foam = 0; S.ui.setAttribute('data-a', s.a[0]); S.ui.setAttribute('data-m', s.mo);
  }
  function carView(c) {
    var pid = c[0], ch = C.CHS[c[C.I.ch]], k = S.cars[pid], v = S.view, T = v.THREE, p = S.ctx.player(pid) || { color: '#999999' };
    if (k && k.ch !== ch) { k.inner.remove(k.car.g); k.car.dispose(); k.car = global.TurboView.car(v, p.color, ch); k.inner.add(k.car.g); k.ch = ch; }
    if (k) return k;
    var av = v.avatar(pid), inner = new T.Group(); k = { av: av, inner: inner, ch: ch, car: global.TurboView.car(v, p.color, ch), roll: 0, pitch: 0, sq: 0, spin: 0, plat: 0, x: 0, z: 0, y: 0, h: 0, hp: 100, me: pid === S.ctx.me };
    av.root.add(inner); inner.add(av.g); inner.add(k.car.g); av.g.position.set(0, 0.72, -0.12); av.g.scale.setScalar(0.98); av.feet.forEach(function (f) { f.visible = false; });
    if (av.tag) { var lift = new T.Group(); lift.position.y = 1.7; av.root.add(lift); lift.add(av.tag); } if (av.marker) av.marker.visible = false;
    k.dr = global.TurboView.model(v, 'drone'); k.he = global.TurboView.model(v, 'helices'); k.dr.add(k.he); k.dr.visible = false; inner.add(k.dr);
    k.bul = new T.Mesh(v.geo.ico1, S.bulM || (S.bulM = new T.MeshLambertMaterial({ color: 0x9FE8FF, transparent: true, opacity: 0.42, depthWrite: false }))); k.bul.scale.setScalar(4.3); k.bul.position.y = 0.9; k.bul.visible = false; inner.add(k.bul);
    k.mag = new T.Mesh(S.rg2 || (S.rg2 = new T.RingGeometry(0.94, 1, 40)), S.magM || (S.magM = new T.MeshBasicMaterial({ color: 0xFF3D5A, transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false }))); k.mag.rotation.x = -Math.PI / 2; k.mag.visible = false; av.root.add(k.mag);
    if (k.me) { k.anneau = new T.Mesh(S.rg2, S.anM || (S.anM = new T.MeshBasicMaterial({ color: 0xE8FF3A, side: T.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false }))); k.anneau.rotation.x = -Math.PI / 2; k.anneau.scale.setScalar(2.35); av.root.add(k.anneau); }
    S.cars[pid] = k; return k;
  }

  /* ------------------------------ snapshots ------------------------------ */
  function render(s, ctx) {
    if (!S) return; S.ctx = ctx; var prev = S.snap; S.snap = s; S.recv = performance.now(); if (prev && prev.m[0] !== s.m[0]) { S.ip.reset(); S.P = null; }
    var m = {}; s.C.forEach(function (c) { m[c[0]] = { x: c[1], z: c[2], y: c[3], h: c[4], vx: c[5], vz: c[6] }; }); s.s.forEach(function (e) { m['s' + e[0]] = { x: e[2], z: e[3], y: e[4], h: e[5] }; }); S.ip.push(s.T, m);
    world(s); if (S.W) reconcile(s); events(s); hud(s, prev);
  }
  function reconcile(s) {
    var c = mine(s), I = C.I, F = C.F, p = S.ctx.player(S.ctx.me); if (!c || s.p !== 'run' || c[I.fin] || (p && p.bot) || S.ctx.spectating || c[I.fl] & (F.drone | F.mort)) { S.P = null; return; }
    var f = c[I.fl], g = { ch: C.CHS[c[I.ch]], x: c[1], z: c[2], y: c[3], h: c[4], vx: c[5], vz: c[6], w: c[I.w], vy: c[I.vy], tb: c[I.tb], tl: f & F.lock ? 1 : 0, stun: f & F.stun ? 0.3 : 0, sg: 1, glue: f & F.colle ? 0.4 : 0, bst: f & F.bst ? 0.4 : 0, air: f & F.air ? 1 : 0, inv: 0, wall: 0, hk: '', pop: 0, land: 0, vyp: 0 };
    var ping = global.Net && global.Net.mode === 'client' && global.Net.ping ? global.Net.ping : 0, lat = Math.min(0.25, ping / 2000 + 0.03), u = S.ctl.vec(), on = S.ctl.isDown('turbo') ? 1 : 0; for (var t = 0; t < lat; t += 1 / 60) C.step(S.A, g, u.x, u.z, on, s.t + t, 1 / 60);
    var P = S.P; if (!P || Math.hypot(g.x - P.x, g.z - P.z) > 5 || Math.abs(g.y - P.y) > 3 || P.ch !== g.ch) { g.acc = 0; S.P = g; return; }
    var a = 0.24; P.x += (g.x - P.x) * a; P.z += (g.z - P.z) * a; P.y += (g.y - P.y) * a; P.h += C.wrapA(g.h - P.h) * a; P.vx += (g.vx - P.vx) * 0.34; P.vz += (g.vz - P.vz) * 0.34; P.w += (g.w - P.w) * a; P.tb = g.tb; P.tl = g.tl; P.stun = g.stun; P.glue = g.glue; if (g.bst > P.bst + 0.2 || g.bst <= 0) P.bst = g.bst; if (g.air !== P.air) { P.air = g.air; P.vy = g.vy; }
  }

  function events(s) {
    var L = s.ev, v = S.view, ctx = S.ctx; if (S.lastEv === null) { S.lastEv = L.length ? L[L.length - 1][0] : 0; return; }
    L.forEach(function (e) {
      if (e[0] <= S.lastEv) return; S.lastEv = e[0]; var k = e[1], me = e[2] === ctx.me, x = e[3], c = S.cars[e[2]], near = v && c && S.cam && Math.hypot(c.x - S.cam.fx, c.z - S.cam.fz) < 24, W = S.W;
      function at(f) { if (near) f(c); }
      if (k === 'go') { S.hud.countdown(0); if (s.mo !== 'survie') return; }
      else if (k === 'choc') { var o = S.cars[x[0]], mm = me || x[0] === ctx.me; if (c) c.sq = 1; if (o) o.sq = 1; if (mm) { ctx.tone(170 - Math.min(80, x[1] * 3), 0.09, 'square'); ctx.tone(900 + x[1] * 20, 0.03, 'square'); if (v) v.shake(Math.min(0.55, 0.08 + x[1] * 0.017)); ctx.vibrate(Math.min(70, 12 + x[1] * 2)); } if (near && o) { var hx = (c.x + o.x) / 2, hz = (c.z + o.z) / 2; v.burst(hx, 0.9, hz, { color: ['#FFE94A', '#FFFFFF', '#FF8A3D'], count: Math.min(20, 5 + x[1]), speed: 4 + x[1] * 0.2, size: 0.17 }); if (mm && x[1] > 17 && v.time - (S.pafT || 0) > 1.2) { S.pafT = v.time; v.popText(hx, 3.2, hz, ['PAF !', 'CLONK !', 'BIM !', 'KLANG !'][e[0] % 4], '#E8FF3A', { size: 1.25, life: 0.7 }); } } }
      else if (k === 'aie') { if (c) { c.fl = 0.25; v && v.flash(e[2], '#FF3D3D', 0.22); } var by = x[2] === ctx.me; if (me) { ctx.vibrate(Math.min(90, 20 + x[1] * 3)); vig(); if (x[0] === 'presse') { if (c) c.plat = 1.2; msg('Aplati !', 900, 'bad'); ctx.sfx('bad'); } else if (x[0] === 'trou') { msg('Plouf !', 900, 'bad'); ctx.sfx('bad'); } else if (x[0] === 'grappin') msg('Attrapé !', 700, 'bad'); else if (x[1] >= 13) ctx.sfx('bad'); } else if (x[0] === 'presse' && c) c.plat = 1.2; if (by && near && x[1] > 4) { v.popText(c.x, 2.6, c.z, '−' + x[1], x[1] > 13 ? '#FFE94A' : '#FFFFFF', { size: x[1] > 13 ? 1.25 : 0.95, life: 0.8 }); if (x[0] === 'flanc' && x[1] > 9) { msg('Plein flanc !', 700, 'go small'); } } }
      else if (k === 'ko') { boom(x[1], x[2], c, e[2]); var par = x[0]; feed((par ? ctx.avatar(par, 22) + '<b>' + esc(name(par)) + '</b><i>→</i>' : '') + ctx.avatar(e[2], 22) + '<b>' + esc(name(e[2])) + '</b>' + (par ? '' : '<i>en miettes</i>')); if (me) { ctx.sfx('bad'); ctx.vibrate([80, 40, 160]); msg(par ? 'Démonté par ' + esc(name(par)) : 'En miettes !', 1500, 'bad small'); } else if (par === ctx.me) { ctx.sfx('win'); ctx.vibrate([30, 30, 60]); msg('K.-O. !', 1000, 'go'); } }
      else if (k === 'sort') { if (me) later(function () { msg('Te voilà en drone : largue de l’eau !', 2400, 'go small'); }, 1300); else if (s.mo === 'elim') feed(ctx.avatar(e[2], 22) + '<b>' + esc(name(e[2])) + '</b><i>est sorti</i>'); }
      else if (k === 'gong') { ctx.tone(196, 0.7, 'sine'); ctx.tone(294, 0.6, 'triangle'); if (c) boom(c.x, c.z, c, e[2]); if (me) msg('Le gong t’a eu !', 1300, 'bad'); else { msg('Gong !', 1000, 'go'); } }
      else if (k === 'recu') { if (me) { ctx.sfx('ding'); msg(C.ITEM_N[x], 900, 'small'); S.obj.parentNode.classList.add('neuf'); later(function () { S.obj.parentNode.classList.remove('neuf'); }, 450); } }
      else if (k === 'boite') { if (me) ctx.sfx('tap'); var B = S.A && S.A.caisses[x]; if (v && B) v.burst(B[0], 1, B[1], { color: ['#FF3D6E', '#FFFFFF', '#FFE94A'], count: 14, speed: 5, size: 0.2 }); }
      else if (k === 'util') { if (me) { ctx.sfx(x === 'ventouses' || x === 'ressort' || x === 'grappin' ? 'whoosh' : 'play'); ctx.vibrate(15); } if (x === 'aimant' && me) ctx.tone(120, 0.5, 'sawtooth'); }
      else if (k === 'onde') { if (v) { ring(x[0], x[1], x[2]); if (near || me) { v.shake(me ? 0.4 : 0.2); ctx.tone(233, 0.28, 'sawtooth'); ctx.tone(277, 0.28, 'sawtooth'); } if (c) v.popText(x[0], 3, x[1], s.ev.some(function (q) { return q[1] === 'util' && q[2] === e[2] && q[3] === 'ressort'; }) ? 'BOING !' : 'POUÊT !', '#E8FF3A', { size: 1.5 }); } }
      else if (k === 'pare') { if (me) { ctx.tone(880, 0.12, 'sine'); ctx.tone(1175, 0.16, 'sine'); } if (c) c.bk = 1; }
      else if (k === 'coin') { if (v) { boomFx(x[0], x[1], 0.7); v.popText(x[0], 2.4, x[1], 'COIN !', '#FFD23F', { size: 1.4 }); if (S.cam && Math.hypot(x[0] - S.cam.fx, x[1] - S.cam.fz) < 16) { ctx.sfx('bad'); v.shake(0.35); } } }
      else if (k === 'plouf') { if (v) { v.burst(x[0], 0.4, x[1], { color: ['#3AA8FF', '#BFE9FF', '#FFFFFF'], count: 24, speed: 6, size: 0.24 }); v.popText(x[0], 1.8, x[1], 'SPLASH !', '#BFE9FF', { size: 1.1 }); } }
      else if (k === 'bumper') { if (W && W.bum[x]) W.bum[x].k = 1; if (me) { ctx.tone(660, 0.07, 'square'); ctx.tone(990, 0.09, 'square'); ctx.vibrate(20); } }
      else if (k === 'canard') { if (W && W.can[x]) W.can[x].k = 1; if (me) { ctx.tone(520, 0.08, 'sawtooth'); ctx.tone(390, 0.12, 'sawtooth'); } }
      else if (k === 'bras') { if (me) ctx.tone(140, 0.1, 'square'); }
      else if (k === 'hop') { if (W && c) W.res.forEach(function (r) { if (Math.hypot(r.q[0] - c.x, r.q[1] - c.z) < 4) r.k = 1; }); if (me) { ctx.tone(300, 0.1, 'sine'); ctx.tone(700, 0.18, 'sine'); } }
      else if (k === 'plaque') { if (me) { ctx.sfx('whoosh'); ctx.vibrate(15); } }
      else if (k === 'tir') { if (W && W.tours[x]) { W.tours[x].k = 1; var bs = null, bd = 99; s.C.forEach(function (q) { var dd = Math.hypot(q[1] - W.tours[x].q[0], q[2] - W.tours[x].q[1]); if (dd < bd && !(q[C.I.fl] & (C.F.drone | C.F.mort))) { bd = dd; bs = q; } }); if (bs) W.tours[x].to = Math.atan2(bs[1] - W.tours[x].q[0], bs[2] - W.tours[x].q[1]); } }
      else if (k === 'repare') { if (me) { ctx.sfx('ding'); msg('Réparé !', 700, 'go small'); } at(function (q) { v.burst(q.x, 1, q.z, { color: ['#2EE6A8', '#FFFFFF'], count: 14, speed: 4 }); }); }
      else if (k === 'colle') { if (me) { ctx.sfx('error'); msg('Ça colle !', 700, 'bad small'); } }
      else if (k === 'boulon') { if (me) ctx.tone(560 + Math.min(14, x) * 45, 0.06, 'triangle'); at(function (q) { v.burst(q.x, 0.8, q.z, { color: ['#E8FF3A', '#FFFFFF'], count: 4, speed: 3, size: 0.12, life: 0.35 }); }); }
      else if (k === 'perd') { at(function (q) { v.burst(q.x, 1, q.z, { color: ['#D5DEEC', '#93A0B8'], count: 6 + x * 2, speed: 6, size: 0.24 }); }); if (me) msg('−' + x + ' boulon' + (x > 1 ? 's' : ''), 800, 'bad small'); }
      else if (k === 'depot') { if (me) { ctx.sfx('win'); msg('+' + x + ' au coffre !', 1000, 'go'); } at(function (q) { v.confetti(q.x, 2, q.z, { count: 10 + x * 3, color: ['#FFD23F', '#E8FF3A', '#FF9CC8'] }); v.popText(q.x, 3.4, q.z, '+' + x, '#FFE94A', { size: 2 }); }); }
      else if (k === 'coffre') { ctx.tone(700, 0.1, 'sine'); msg('Le coffre a bougé !', 1100, 'small'); }
      else if (k === 'mousse') { ctx.sfx('alert'); msg('La mousse se referme !', 1700, 'bad small'); }
      else if (k === 'porte') { if (me) { ctx.tone(740 + x * 30, 0.07, 'triangle'); at(function (q) { v.burst(q.x, 1.5, q.z, { color: ['#E8FF3A', '#FFFFFF'], count: 10, speed: 5 }); }); } }
      else if (k === 'tour') { if (me) { ctx.sfx('ding'); msg(x === S.A.tours ? 'Dernier tour !' : 'Tour ' + x + '/' + S.A.tours, 1100, x === S.A.tours ? 'go' : ''); } }
      else if (k === 'fini') { if (me) { ctx.sfx(x === 1 ? 'fanfare' : 'win'); msg('Arrivée : ' + ord(x), 2000, 'go'); } if (c && v) v.confetti(c.x, 2, c.z, { count: 30 }); }
      else if (k === 'retour') { if (me) { S.P = null; S.cam && (S.cam.snap = 1); } if (c) c.y0 = 7; }
    });
  }
  function boomFx(x, z, k) { var v = S.view; v.burst(x, 0.8, z, { color: ['#FF5A36', '#FFB02E', '#FFE94A', '#FFFFFF'], count: Math.round(34 * k), speed: 9 * k + 2, size: 0.34, life: 0.9 }); v.dust(x, 0.6, z, { color: '#FFE9A8', count: Math.round(8 * k), size: 1.5 * k, speed: 5 }); v.dust(x, 1.3, z, { color: '#5A5470', count: Math.round(8 * k), size: 1.2 * k, speed: 3 }); ring(x, z, 5 * k); }
  function boom(x, z, c, pid) { var v = S.view; if (!v) return; var p = S.ctx.player(pid); boomFx(x, z, 1.1); v.burst(x, 1.2, z, { color: [p ? p.color : '#999999', INK, '#D5DEEC'], count: 26, speed: 11, size: 0.42, life: 1.3 }); v.popText(x, 3.4, z, ['KABOUM !', 'PATATRAS !', 'BADABOUM !'][Math.floor(Math.abs(x * 7)) % 3], '#FF8A3D', { size: 1.35, life: 1.2 }); var d = S.cam ? Math.hypot(x - S.cam.fx, z - S.cam.fz) : 99; if (d < 26) { v.shake(0.75 - d * 0.02); S.ctx.tone(70, 0.4, 'sawtooth'); S.ctx.tone(110, 0.25, 'square'); } if (c) c.gone = 1; }
  function ring(x, z, r) { S.rings = S.rings || []; var v = S.view, T = v.THREE, o = S.rings.filter(function (q) { return q.t >= 1; })[0]; if (!o) { if (S.rings.length > 5) return; o = { m: new T.Mesh(S.rg || (S.rg = new T.RingGeometry(0.82, 1, 36)), new T.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, side: T.DoubleSide, depthWrite: false })) }; o.m.rotation.x = -Math.PI / 2; v.scene.add(o.m); S.rings.push(o); } o.t = 0; o.r = r; o.m.position.set(x, 0.3, z); o.m.visible = true; }
  function vig() { var q = S.q('.tb-vig'); q.classList.remove('on'); void q.offsetWidth; q.classList.add('on'); }

  /* ------------------------------ HUD ------------------------------ */
  function hud(s, prev) {
    var I = C.I, F = C.F, me = mine(s), ctx = S.ctx, q = S.q, live = s.p === 'run', dr = me && me[I.fl] & F.drone, mort = me && me[I.fl] & F.mort; S.ui.setAttribute('data-p', s.p); S.ui.setAttribute('data-m', s.mo);
    if (s.p === 'cd') S.hud.countdown(Math.max(0.01, s.cd - 0.2)); else if (!live) S.hud.countdown(null);
    S.ctl.enable((live || s.p === 'cd') && !ctx.spectating && !!me && !me[I.fin]);
    var L = s.C.slice().sort(function (a, b) { return a[I.rank] - b[I.rank]; }), alive = L.filter(function (c) { return !(c[I.fl] & F.drone); });
    if (me) {
      if (txt('tb-rank b', String(me[I.rank]))) { var rk = q('.tb-rank'); rk.classList.remove('pop'); void rk.offsetWidth; rk.classList.add('pop'); }
      var mx = C.CH[C.CHS[me[I.ch]]].hp, h = Math.max(0, me[I.hp] / mx); if (S.h.hp !== me[I.hp]) { S.h.hp = me[I.hp]; q('.tb-hp i').style.width = (h * 100).toFixed(0) + '%'; q('.tb-hp i').style.background = h > 0.6 ? '#2EE6A8' : h > 0.3 ? '#FFB02E' : '#FF3D3D'; q('.tb-hp b').textContent = me[I.hp] + ' %'.replace(' %', ''); } q('.tb-hp').classList.toggle('off', !!dr);
      var it = me[I.item], roll = me[I.fl] & F.rl, ik = dr ? 'd' + (me[I.cd] > 0) : roll ? 'r' + Math.floor(performance.now() / 90) : it; if (S.h.it !== ik) { S.h.it = ik; S.obj.innerHTML = dr ? ICO.eau : roll ? ICO[C.ITEMS[Math.floor(performance.now() / 90) % 8]] : it ? ICO[it] : 'Gadget'; var b = S.obj.parentNode; b.classList.toggle('vide', dr ? me[I.cd] > 0 : !it && !roll); b.classList.toggle('plein', dr ? me[I.cd] <= 0 : !!it && !roll); }
      S.ctl.cooldown('gadget', dr ? me[I.cd] / 3 : 0);
      var tb = S.P ? S.P.tb : me[I.tb], tk = Math.round(tb * 50) + (me[I.fl] & F.lock ? 'x' : ''); if (S.h.tb !== tk) { S.h.tb = tk; S.tb.style.setProperty('--tb', (tb * 100).toFixed(0) + '%'); S.tb.classList.toggle('sec', !!(me[I.fl] & F.lock) || tb < 0.04); } S.tb.classList.toggle('cache', !!dr);
      q('.tb-bag').classList.toggle('on', s.mo === 'collecte'); if (s.mo === 'collecte') txt('tb-bag', ICO.collecte + '<b>' + me[I.bag] + '</b><span>' + (me[I.bag] >= 10 ? 'bonus +4' : me[I.bag] >= 5 ? 'bonus +1' : me[I.bag] ? 'à déposer' : 'dans le sac') + '</span>', true);
      txt('tb-drone', live && dr ? 'Mode drone' : live && mort ? 'Réparation… ' + Math.ceil(me[I.cd]) : '');
    }
    // consigne du mode
    var sub = s.mo === 'survie' ? alive.length + ' en piste' : s.mo === 'elim' ? alive.length + ' en lice' : s.mo === 'course' ? 'Tour ' + (me ? Math.min(S.A ? S.A.tours : 9, me[I.lap] + 1) : 1) + '/' + (S.A ? S.A.tours : '') : 'Coffre : ' + Math.ceil(s.k ? s.k[1] : 0) + ' s';
    if (S.h.mi !== s.mo) { S.h.mi = s.mo; q('.tb-mode i').innerHTML = ICO[s.mo]; } if (S.h.ms !== sub) { S.h.ms = sub; q('.tb-mode span').textContent = sub; }
    // grand minuteur
    var tm = !live ? '' : s.mo === 'elim' && alive.length > 1 ? Math.ceil(s.g[0]) : s.mo === 'collecte' ? s.r : s.mo === 'course' && s.fe >= 0 ? s.fe : s.mo === 'survie' && s.t < C.K.FOAM_S ? '' : ''; if (S.h.tm !== tm) { S.h.tm = tm; var te = q('.tb-time'); te.innerHTML = tm === '' ? '' : ICO.gong + '<b>' + tm + '</b>'; te.className = 'tb-time' + (tm === '' ? '' : ' on') + (tm !== '' && tm <= 5 ? ' hot' : ''); if (tm !== '' && tm <= 5 && tm > 0) ctx.sfx('tick'); }
    var dern = live && s.mo === 'elim' && me && !dr && me[I.rank] === alive.length && alive.length > 1 && s.g[0] < 6; if (S.h.dern !== dern) { S.h.dern = dern; q('.tb-rank').classList.toggle('dern', !!dern); if (dern) msg('Tu es dernier, tape !', 1300, 'bad small'); }
    var html = ''; L.forEach(function (c, i) { var out = c[I.fl] & F.drone, val = out ? 'drone' : s.mo === 'survie' ? c[I.hp] : s.mo === 'elim' ? c[I.val] + ' pts' : s.mo === 'collecte' ? c[I.val] + (c[I.bag] ? ' <small>+' + c[I.bag] + '</small>' : '') : c[I.fin] ? 'arrivé' : (Math.min(9, c[I.lap] + 1)) + '<small>/' + (S.A ? S.A.tours : '') + '</small>'; html += '<li class="' + (c[0] === ctx.me ? 'me' : '') + (out ? ' out' : '') + '"><em>' + (i + 1) + '</em>' + ctx.avatar(c[0], 22) + '<span>' + val + '</span></li>'; }); txt('tb-list', html, true);
    // carte de présentation
    if (s.p === 'pres' && S.h.pres !== s.m[0]) { S.h.pres = s.m[0]; q('.tb-card small').textContent = 'Manche ' + (s.m[0] + 1) + ' sur ' + s.m[1]; q('.tb-ic').innerHTML = ICO[s.mo]; q('.tb-card b').textContent = C.MODE_N[s.mo]; q('.tb-card p').textContent = C.MODE_T[s.mo]; q('.tb-card em').textContent = C.ARENES[s.a[0]].n + ' · ' + C.ARENES[s.a[0]].sous; if (prev) ctx.sfx('turn'); }
    var pick = s.p === 'pres' && s.m[0] === 0 && me && !ctx.spectating; q('.tb-ch').classList.toggle('on', !!pick); if (pick && S.h.ch !== me[I.ch]) { S.h.ch = me[I.ch]; var pc = (ctx.player(ctx.me) || {}).color || '#FF5A36'; q('.tb-ch div').innerHTML = C.CHS.map(function (k, i) { return '<button type="button" data-k="' + k + '" class="' + (i === me[I.ch] ? 'on' : '') + '">' + CAR_SVG[k].replace(/VAR/g, pc) + '<b>' + C.CH[k].n + '</b><small>' + C.CH[k].d + '</small></button>'; }).join(''); }
    if (s.R && S.h.res !== s.p + s.m[0]) { S.h.res = s.p + s.m[0]; resultats(s, prev && prev.p === 'res' && s.p === 'fin'); if (s.p === 'res') ctx.sfx(s.R[0][0] === ctx.me ? 'fanfare' : 'play'); } if (!s.R) S.h.res = '';
  }
  function resultats(s, calme) {
    var fin = s.m[0] === s.m[1] - 1, ctx = S.ctx, R = s.R.slice(); if (fin) R.sort(function (a, b) { return b[4] - a[4] || a[1] - b[1]; });
    var top = Math.max(1, Math.max.apply(null, R.map(function (r) { return r[4]; }))), unit = { survie: 'K.-O.', elim: 'K.-O.', course: '', collecte: 'au coffre' }[s.mo];
    var pl = R.map(function (r) { return fin ? 1 + R.filter(function (o) { return o[4] > r[4] || (o[4] === r[4] && o[1] < r[1]); }).length : r[1]; }); // ex æquo : même place
    S.q('.tb-res').innerHTML = '<div class="tb-tab' + (calme ? ' calme' : '') + '"><h3>' + (fin ? 'Classement final' : C.MODE_N[s.mo]) + '</h3><p>' + (fin ? (pl[1] === 1 ? 'Victoire partagée !' : 'Champion : ' + esc(name(R[0][0]))) : 'Manche ' + (s.m[0] + 1) + ' sur ' + s.m[1]) + '</p>' + R.map(function (r, i) {
      var p = ctx.player(r[0]), d = s.mo === 'course' ? (r[2] ? Math.floor(r[2]) + ' s ' + Math.round(r[2] % 1 * 10) : 'pas arrivé') : r[2] + ' ' + unit;
      return '<div class="tb-row' + (r[0] === ctx.me ? ' me' : '') + '" style="--pc:' + (p ? p.color : '#999') + ';--w:' + Math.round(r[4] / top * 100) + '%;animation-delay:' + (0.1 + i * 0.07) + 's"><em>' + pl[i] + '</em>' + ctx.avatar(r[0], 30) + '<span class="n">' + esc(p ? p.name : '?') + '<small>' + d + '</small></span><span class="p">+' + r[3] + '</span><b>' + r[4] + '</b></div>';
    }).join('') + '</div>';
  }

  /* ------------------------------ image par image ------------------------------ */
  function frame(dt, v, t) {
    if (!S || !S.snap || !S.W) return; var s = S.snap, I = C.I, F = C.F, ctx = S.ctx, A = S.A, i, keep = {}, D = S.D; S.fr++; var run = s.p === 'run', ht = s.t + Math.min(0.25, (performance.now() - S.recv) / 1000) * (run ? 1 : 0), P = S.P;
    if (P && run) { var u = S.ctl.vec(), on = S.ctl.isDown('turbo') ? 1 : 0; P.acc = Math.min(0.1, (P.acc || 0) + dt); while (P.acc >= 1 / 60) { P.acc -= 1 / 60; C.step(A, P, u.x, u.z, on, ht, 1 / 60); if (P.land) { if (S.cars[ctx.me]) S.cars[ctx.me].sq = P.land; P.land = 0; } P.wall = 0; P.hk = ''; P.pop = 0; } }
    var focus = null, nb = 0; D.rotation.order = 'XYZ';
    s.C.forEach(function (c, ci) {
      var pid = c[0], k = carView(c), me = pid === ctx.me, pr = me && P, o = pr ? P : S.ip.get(pid) || { x: c[1], z: c[2], y: c[3], h: c[4], vx: c[5], vz: c[6] }, fl = c[I.fl], drone = !!(fl & F.drone), mort = !!(fl & F.mort), air = pr ? P.air : fl & F.air, tu = pr ? P.tu || P.bst > 0 : fl & (F.turbo | F.bst), drf = pr ? P.dr : fl & F.drift, sp = Math.hypot(o.vx, o.vz); keep[pid] = 1;
      if (k.air && !air && !drone) { k.sq = Math.max(k.sq, 0.8); v.dust(o.x, 0.1, o.z, { count: 5, color: '#FFFFFF' }); } k.air = !!air; k.x = o.x; k.z = o.z; k.y = o.y; k.h = o.h; k.sp = sp; k.tu = !!tu; k.y0 = Math.max(0, (k.y0 || 0) - dt * 16); if (!mort) k.gone = 0;
      var root = k.av.root, inr = k.inner, y = drone ? 4.5 + Math.sin(t * 3 + ci) * 0.25 : o.y + k.y0; root.position.set(o.x, y, o.z); root.rotation.y = o.h; root.visible = !mort; k.av.shadow.visible = !mort && o.y > -0.5; k.av.shadow.position.set(o.x, Math.max(0.05, C.hauteur(A, o.x, o.z, ht) + 0.05), o.z); var ss = Math.max(1.2, 3.7 - y * 0.22); k.av.shadow.scale.set(ss, 1, ss);
      if (k.av.tag) k.av.tag.visible = run || s.p === 'cd';
      if (mort) { if (me) focus = k; return; }
      k.car.g.visible = !drone; k.dr.visible = drone; k.he.rotation.y = 0; if (drone) k.he.position.y = Math.sin(t * 60) * 0.02;
      if (fl & F.stun) k.spin += dt * 4; else k.spin += C.wrapA(-k.spin) * Math.min(1, dt * 8);
      var lat = o.vx * Math.cos(o.h) - o.vz * Math.sin(o.h); k.roll += ((air ? 0 : Math.max(-0.22, Math.min(0.22, lat * 0.03))) - k.roll) * Math.min(1, dt * 9); k.pitch += ((drone ? Math.min(0.3, sp * 0.02) : air ? -0.18 : tu ? -0.1 : 0) - k.pitch) * Math.min(1, dt * 8);
      k.sq = Math.max(0, k.sq - dt * 4.5); k.plat = Math.max(0, k.plat - dt); var q2 = Math.sin(k.sq * Math.PI) * 0.2, pl = k.plat > 0 ? Math.min(1, k.plat * 3) * 0.6 : 0, jit = air || drone ? 0 : Math.min(1, sp / 15) * 0.012; inr.scale.set(1 + q2 * 0.6 + pl * 0.35, 1 - q2 - pl, 1 + q2 * 0.4 + pl * 0.35); inr.rotation.set(k.pitch + Math.sin(t * 50 + ci) * jit, Math.sin(k.spin) * 0.5, k.roll + Math.sin(t * 60 + ci) * jit); inr.position.y = 0;
      var ag = k.av.g; ag.position.y = drone ? 0.12 : 0.72; var up = air || tu || drone; k.av.arms[0].rotation.set(up ? 0 : -1, 0, up ? -2.5 - Math.sin(t * 15 + ci) * 0.3 : -0.5); k.av.arms[1].rotation.set(up ? 0 : -1, 0, up ? 2.5 + Math.sin(t * 15 + ci) * 0.3 : 0.5);
      if (k.av.flashT > 0) { k.av.flashT = Math.max(0, k.av.flashT - dt); k.av.mats.forEach(function (m) { m.emissive.copy(k.av.flashC).multiplyScalar(k.av.flashT * 3); }); }
      // dégâts visibles : le capot saute, l'arrière tombe, ça fume
      var hp = c[I.hp] / C.CH[C.CHS[c[I.ch]]].hp, a1 = hp > 0.62, a2 = hp > 0.34; if (!drone) { if (k.car.rear.visible && !a1) piece(k, -1.2); if (k.car.hood.visible && !a2) piece(k, 0.9); k.car.rear.visible = a1; k.car.hood.visible = a2; k.car.body.rotation.z = a2 ? 0 : 0.06; if (run && hp < 0.62 && S.fr % (hp < 0.34 ? 5 : 13) === ci % 5) { v.dust(o.x + Math.sin(o.h) * 0.9, y + 1, o.z + Math.cos(o.h) * 0.9, { color: hp < 0.34 ? '#4A4560' : '#C9C6D8', count: 1, size: hp < 0.34 ? 0.95 : 0.65, speed: 0.8 }); if (hp < 0.2 && S.fr % 2) v.burst(o.x, y + 0.9, o.z, { color: ['#FF8A3D', '#FFE94A'], count: 2, speed: 3, size: 0.13, life: 0.35 }); } }
      inr.visible = !(fl & F.inv && run && Math.sin(t * 36) > 0.5); k.bul.visible = !!(fl & F.bulle); k.bk = Math.max(0, (k.bk || 0) - dt * 4); if (k.bul.visible) k.bul.scale.setScalar(4.3 + Math.sin(t * 7) * 0.12 + k.bk); k.mag.visible = !!(fl & F.aimant); if (k.mag.visible) { var mg = 1 - (t * 1.4) % 1; k.mag.scale.setScalar(1.5 + mg * 9); k.mag.position.y = 0.25; }
      if (fl & F.colle && S.fr % 7 === 0) v.burst(o.x, 0.3, o.z, { color: ['#7BE04A', '#A8F57C'], count: 2, speed: 2, size: 0.22, life: 0.4 });
      // traces de pneus, flammes de turbo
      if (run && !drone && !air) { var sh = Math.sin(o.h), ch = Math.cos(o.h); if (drf && S.fr % 2 === 0) { [-0.75, 0.75].forEach(function (w) { S.skid[S.sk] = [o.x - sh * 0.9 + ch * w, o.z - ch * 0.9 - sh * w, Math.atan2(o.vx, o.vz)]; S.sk = (S.sk + 1) % 140; }); if (S.fr % 6 === 0) v.dust(o.x - sh, 0.1, o.z - ch, { count: 1, color: '#FFFFFF', size: 0.55 }); } if (tu && S.fr % 2 === 0) v.burst(o.x - sh * 1.7, 0.7, o.z - ch * 1.7, { color: ['#E8FF3A', '#FF8A3D', '#33E6FF'], count: 3, speed: 2.6, size: 0.26, life: 0.35, gravity: 1 }); }
      // barre de carrosserie au-dessus du toit
      if (run && !drone && !me || (run && !drone && me && hp < 0.5)) { var hy = y + 2.45, W0 = 2.5; D.rotation.set(-0.9, 0, 0); D.position.set(o.x, hy, o.z); D.scale.set(W0 + 0.24, 0.52, 1); D.updateMatrix(); S.bb.setMatrixAt(nb, D.matrix); D.position.set(o.x - W0 / 2 * (1 - hp), hy + 0.03, o.z + 0.03); D.scale.set(Math.max(0.01, W0 * hp), 0.3, 1); D.updateMatrix(); S.bf.setMatrixAt(nb, D.matrix); S.bf.setColorAt(nb++, S.col.set(hp > 0.6 ? '#2EE6A8' : hp > 0.3 ? '#FFB02E' : '#FF3D3D')); }
      if (k.anneau) { k.anneau.visible = !drone; k.anneau.position.y = C.hauteur(A, o.x, o.z, ht) > 0 ? 0.1 : 0.09 - o.y; }
      if (me) focus = k;
    });
    S.bb.count = S.bf.count = nb; S.bb.instanceMatrix.needsUpdate = S.bf.instanceMatrix.needsUpdate = true; if (S.bf.instanceColor) S.bf.instanceColor.needsUpdate = true;
    Object.keys(S.cars).forEach(function (pid) { if (!keep[pid]) { S.cars[pid].car.dispose(); v.removeAvatar(pid); delete S.cars[pid]; } });
    D.scale.set(1, 1, 1); for (i = 0; i < S.skid.length; i++) { var sk = S.skid[i]; D.position.set(sk[0], 0.075, sk[1]); D.rotation.set(0, sk[2], 0); D.scale.set(0.34, 1, 0.95); D.updateMatrix(); S.skm.setMatrixAt(i, D.matrix); } S.skm.count = S.skid.length; S.skm.instanceMatrix.needsUpdate = true;
    objets(s, v, t); S.W.tick(dt, ht); reperes(s, v, t, dt, focus); camera(s, v, dt, focus);
    (S.rings || []).forEach(function (o) { if (o.t >= 1) return; o.t = Math.min(1, o.t + dt * 2.6); var e = 1 - (1 - o.t) * (1 - o.t); o.m.scale.setScalar(Math.max(0.01, o.r * e)); o.m.material.opacity = 0.85 * (1 - o.t); o.m.visible = o.t < 1; });
    if (S.drawMap && S.fr % 3 === 0) { var pts = []; if (s.mo === 'course') { var mm = mine(s), g = A.portes[mm ? mm[I.gate] : 0]; A.portes.forEach(function (p) { pts.push([p[0], p[1], 'rgba(255,255,255,.7)', 4]); }); pts.push([g[0], g[1], '#E8FF3A', 11]); } else if (s.mo === 'collecte') { s.e.forEach(function (e) { if (e[1] === C.EK.boulon || e[1] === C.EK.or) pts.push([e[2], e[3], e[1] === C.EK.or ? '#FFD23F' : '#D5DEEC', e[1] === C.EK.or ? 6 : 3.5]); }); pts.push([A.coffre[s.k[0]][0], A.coffre[s.k[0]][1], '#FF9CC8', 12]); } else { A.caisses.forEach(function (p, j) { if (s.b.charAt(j) === '1') pts.push([p[0], p[1], '#FF3D6E', 5]); }); s.e.forEach(function (e) { if (e[1] === C.EK.cle) pts.push([e[2], e[3], '#2EE6A8', 6]); }); }
      S.drawMap(s.C.filter(function (c) { return !(c[I.fl] & (F.mort | F.drone)) || c[0] === ctx.me; }).map(function (c) { var kk = S.cars[c[0]], p = ctx.player(c[0]); return { x: kk.x, z: kk.z, me: c[0] === ctx.me, c: p ? p.color : '#999999' }; }).sort(function (a, b) { return a.me - b.me; }), { foam: s.f, pts: pts }); }
  }
  function piece(k, z) { var v = S.view, p = S.ctx.player(k.av.pid || ''); v.burst(k.x + Math.sin(k.h) * z, 1.1, k.z + Math.cos(k.h) * z, { color: [p ? p.color : '#D5DEEC', '#D5DEEC', INK], count: 9, speed: 6, size: 0.42, life: 1.1 }); if (k.me) { S.ctx.tone(1200, 0.05, 'square'); S.ctx.tone(700, 0.09, 'square'); } }
  var EN = ['canard', 'slime', 'cle', 'boulon', 'or'], SN = ['ventouse', 'mousse', 'eau'];
  function objets(s, v, t) {
    var D = S.D, n = {}, k, i; for (k in S.in) n[k] = 0;
    function put(nm, x, y, z, ry, sc, rx) { var im = S.in[nm]; if (n[nm] >= im.instanceMatrix.count) return; D.position.set(x, y, z); D.rotation.set(rx || 0, ry, 0); D.scale.set(sc, sc, sc); D.updateMatrix(); im.setMatrixAt(n[nm]++, D.matrix); }
    var seen = {}; s.e.forEach(function (e) { var o = S.ents[e[0]] || (S.ents[e[0]] = { b: t, x: e[2], z: e[3] }), kd = e[1]; seen[e[0]] = 1; o.x += (e[2] - o.x) * 0.3; o.z += (e[3] - o.z) * 0.3; var ag = t - o.b, pop = Math.min(1, ag / 0.2) * (1 + Math.max(0, 0.3 - Math.abs(ag - 0.2)) * 0.8), fl = kd > 1, y = fl ? 0.95 + Math.sin(t * 3.4 + e[0]) * 0.14 + Math.max(0, 0.5 - ag) * 3 : 0; put(EN[kd], o.x, y, o.z, kd === 1 ? e[0] : t * (kd === 0 ? 1 : 2.2) + e[0], pop * (kd === 0 ? 1.15 : 1.1), kd > 2 ? 1.15 : kd === 2 ? 0.3 : 0); }); for (k in S.ents) if (!seen[k]) delete S.ents[k];
    s.s.forEach(function (e) { var o = S.ip.get('s' + e[0]) || { x: e[2], z: e[3], y: e[4], h: e[5] }; put(SN[e[1]], o.x, o.y, o.z, o.h, e[1] === 0 ? 1.35 : 1.15); if (e[1] === 1 && S.fr % 4 === 0) v.dust(o.x, o.y, o.z, { color: '#FFB377', count: 1, size: 0.5 }); });
    if (S.A && s.p !== 'pres') S.A.caisses.forEach(function (p, j) { if (s.b.charAt(j) === '1') put('capsule', p[0], 1.05 + Math.sin(t * 2.4 + j) * 0.16, p[1], t * 1.2 + j, 1, 0.25); });
    if (s.mo === 'course') { var me = mine(s), g = me ? me[C.I.gate] : 0; S.A.portes.forEach(function (p, j) { if (j !== g) put('fanion', p[0], 0, p[1], 0, 1.1); }); }
    for (k in S.in) { var im = S.in[k]; im.count = n[k]; im.instanceMatrix.needsUpdate = true; }
    // grappins
    S.ropes.forEach(function (r, j) { var l = s.l && s.l[j], a = l && S.cars[l[0]], b = l && S.cars[l[1]]; r.visible = !!(a && b); if (r.visible) { var dx = b.x - a.x, dz = b.z - a.z; r.position.set((a.x + b.x) / 2, 1.1, (a.z + b.z) / 2); r.rotation.y = Math.atan2(dx, dz); r.scale.set(0.2, 0.2, Math.hypot(dx, dz)); } });
    // la mousse se referme
    var f = s.f > 0 && s.p === 'run' ? s.f : 0; S.foam = f ? S.foam ? S.foam + (f - S.foam) * 0.15 : f : 0; S.fm.visible = !!f; S.fb.count = 0; if (f) { var pa = S.fg.attributes.position, N = 48; for (i = 0; i < N; i++) { var a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, r0 = S.foam, r1 = 70, q = [[a0, r0], [a1, r0], [a1, r1], [a0, r0], [a1, r1], [a0, r1]]; for (var j = 0; j < 6; j++) pa.setXYZ(i * 6 + j, Math.sin(q[j][0]) * q[j][1], 0.5, Math.cos(q[j][0]) * q[j][1]); } pa.needsUpdate = true; for (i = 0; i < 60; i++) { var aa = i / 60 * Math.PI * 2, rr = S.foam + 0.5 + (i % 3) * 0.7, sz = 1.4 + (i * 7 % 5) * 0.3 + Math.sin(t * 2.5 + i) * 0.2; D.position.set(Math.sin(aa) * rr, 0.35, Math.cos(aa) * rr); D.rotation.set(0, 0, 0); D.scale.set(sz * 1.5, sz, sz * 1.5); D.updateMatrix(); S.fb.setMatrixAt(i, D.matrix); } S.fb.count = 60; S.fb.instanceMatrix.needsUpdate = true; }
  }
  // porte suivante, coffre et flèche de guidage
  function reperes(s, v, t, dt, f) {
    var A = S.A, me = mine(s), I = C.I, tgt = null, course = s.mo === 'course' && me && !me[I.fin], col = s.mo === 'collecte'; S.port.visible = !!course; S.coff.visible = S.zone.visible = S.ray.visible = col;
    if (course) { var g = A.portes[me[I.gate]], p = A.portes[(me[I.gate] + A.portes.length - 1) % A.portes.length]; S.port.position.set(g[0], 0, g[1]); S.port.rotation.y = Math.atan2(g[0] - p[0], g[1] - p[1]); S.port.scale.setScalar(1 + Math.sin(t * 6) * 0.03); tgt = g; }
    if (col) { var c = A.coffre[s.k[0]], bl = s.k[1] < 3 && Math.sin(t * 20) > 0; S.coff.position.set(c[0], Math.abs(Math.sin(t * 3)) * 0.35, c[1]); S.coff.rotation.y = Math.sin(t * 1.3) * 0.6; S.coff.scale.setScalar(0.78); S.zone.position.set(c[0], 0.09, c[1]); S.ray.position.set(c[0], 7, c[1]); S.zone.visible = !bl; if (me && me[I.bag]) tgt = c; }
    S.arrow.visible = !!(tgt && f && s.p === 'run' && !(me[I.fl] & (C.F.drone | C.F.mort)) && Math.hypot(tgt[0] - f.x, tgt[1] - f.z) > 5); if (S.arrow.visible) { var a = Math.atan2(tgt[0] - f.x, tgt[1] - f.z); S.arrow.position.set(f.x + Math.sin(a) * 3.1, 1.6 + Math.sin(t * 8) * 0.12, f.z + Math.cos(a) * 3.1); S.arrow.rotation.y = a; }
  }
  function camera(s, v, dt, f) {
    var cam = v.cam, A = S.A, por = v.portrait, H = por ? 23 : 15.5, B = por ? 13 : 11, x, z, me = mine(s), res = s.p === 'res' || s.p === 'fin'; v.scene.fog.near = 60; v.scene.fog.far = 190;
    if (s.p === 'pres' || !f) { S.orb += dt * 0.28; var r = Math.max(A.hx, A.hz) * (por ? 1.9 : 1.35); x = z = 0; cam.pos.set(Math.sin(S.orb) * r * 0.5, r * 1.05, Math.cos(S.orb * 0.7) * r * 0.25 + r); cam.look.set(0, 0, por ? 5 : 2); S.cam = null; }
    else {
      var c = S.cam; if (!c || c.snap) { c = S.cam = { x: f.x, z: f.z, fx: f.x, fz: f.z, k: c ? 1 : 1.5 }; } var vx = 0, vz = 0; if (S.P) { vx = S.P.vx; vz = S.P.vz; } else if (me) { vx = me[5]; vz = me[6]; } var ld = por ? 0.16 : 0.2, mx = Math.max(0, A.hx - (por ? 7 : 13)), mz = Math.max(0, A.hz - (por ? 10 : 6)), tx = Math.max(-mx, Math.min(mx, f.x + vx * ld)), tz = Math.max(-mz, Math.min(mz, f.z + vz * ld));
      c.x += (tx - c.x) * Math.min(1, dt * 5.5); c.z += (tz - c.z) * Math.min(1, dt * 5.5); c.fx = f.x; c.fz = f.z; var kt = res ? 0.72 : f.tu ? 1.07 : 1; c.k += (kt - c.k) * Math.min(1, dt * 2.6); cam.pos.set(c.x, H * c.k, c.z + B * c.k); cam.look.set(c.x, 0, c.z - (por ? 0.4 : 0.8));
    }
    cam.mode = 'free'; cam.init = true; var fov = por ? 54 : 50; if (Math.abs(v.camera.fov - fov) > 0.1) { v.camera.fov = fov; v.camera.updateProjectionMatrix(); }
  }

  function unmount() {
    if (!S) return; clearTimeout(S.msgT); var v = S.view; if (v) { if (S.W) S.W.dispose(); for (var k in v._tb || {}) v._tb[k].dispose(); if (S.rg) S.rg.dispose(); if (S.rg2) S.rg2.dispose(); }
    S.hnd.dispose(); S.ctl.dispose(); S.hud.dispose(); if (S.ui.parentNode) S.ui.parentNode.removeChild(S.ui); S = null;
  }

  Core.registerGame({
    id: 'turbo', n: 'Turbo Baston',
    desc: 'Des bolides, une arène, des gadgets : quatre façons de tout casser.',
    how: 'Pouce gauche : la voiture va où tu pointes · « Turbo » : foncer (dérape pour recharger) · « Gadget » : utiliser ta trouvaille',
    min: 2, max: 8, orient: 'any', botLevels: true,
    options: [
      { id: 'mode', n: 'Mode', choices: [['random', 'Au hasard'], ['survie', 'Dernier debout'], ['elim', 'Lanterne rouge'], ['course', 'Rallye piégé'], ['collecte', 'Chasse aux boulons']] },
      { id: 'arene', n: 'Arène', choices: [['random', 'Au hasard'], ['chambre', 'La chambre'], ['bain', 'La baignoire'], ['atelier', 'L’atelier'], ['flipper', 'Le flipper']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><path d="M32 3 L38 13 L49 7 L48 19 L61 21 L52 30 L61 40 L48 42 L49 54 L38 49 L32 60 L26 49 L15 54 L16 42 L3 40 L12 30 L3 21 L16 19 L15 7 L26 13 Z" fill="#E8FF3A" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M13 39 V31 L22 29 L27 21 H39 L44 29 L52 32 V39 Z" fill="#FF5A36" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M28 29 L30 24.500 H37 L40 29 Z" fill="#CFF3FF" stroke="#1E1A3A" stroke-width="2.500" stroke-linejoin="round"/><circle cx="23" cy="40" r="5.500" fill="#fff" stroke="#1E1A3A" stroke-width="3"/><circle cx="43" cy="40" r="5.500" fill="#fff" stroke="#1E1A3A" stroke-width="3"/></svg>',
    steps: [
      { ico: svg('<circle cx="17" cy="31" r="12" fill="#FFFDF7" ' + K + '/><circle cx="21" cy="27" r="6" fill="#E8FF3A" ' + K + '/><path d="M28 20 L41 7 M31 6 H42 V17" ' + N + '/>'), t: 'Pointe avec le pouce, elle fonce' },
      { ico: svg('<path d="M4 38 Q8 14 30 14" fill="none" stroke="#1E1A3A" stroke-width="4" stroke-dasharray="5 5"/><path d="M25 5 L44 9 L37 25 L20 20 Z" fill="#FF5A36" ' + K + '/><path d="M18 30 L10 44 M27 31 L24 45" stroke="#E8A21A" stroke-width="5" stroke-linecap="round"/>'), t: 'Dérape pour recharger le turbo' },
      { ico: svg('<path d="M3 20 H20 V32 H3 Z" fill="#33E6FF" ' + K + '/><path d="M28 6 H40 V42 H28 Z" fill="#FF5A36" ' + K + '/><path d="M22 14 L25 19 M21 26 L26 26 M22 38 L25 33" ' + K + '/>'), t: 'Tape sur le côté : plus de dégâts' },
      { ico: ICO.klaxon, t: 'Capsules : gadgets à déclencher' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot,
    mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
