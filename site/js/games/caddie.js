/* Caddie Derby — course de caddies dans cinq magasins (id: caddie).
 * Règles : caddie-core.js ; monde 3D : caddie-view.js ; ici : déclaration, HUD (étiquettes et ticket de caisse),
 * caméra, prédiction de mon caddie, sons et effets. */
(function (global) {
  'use strict';
  var C = global.CaddieCore, INK = '#1E1A3A', S = null;
  function svg(d, vb) { return '<svg viewBox="0 0 ' + (vb || '48 48') + '">' + d + '</svg>'; }
  var K = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  var ICO = {
    soda: svg('<path d="M15 14 H33 L31 43 H17 Z" fill="#E63946" ' + K + '/><path d="M16 24 H32 L31.4 32 H16.6 Z" fill="#FFFDF7" ' + K + '/><path d="M17 13 Q14 6 20 7 Q22 1 27 5 Q34 3 31 13 Z" fill="#FFF4E0" ' + K + '/><path d="M8 20 L3 17 M8 28 H2 M40 20 L45 17 M40 28 H46" ' + K + '/>'),
    savon: svg('<path d="M4 38 Q8 30 20 32 Q34 28 44 36 Q46 45 30 44 Q8 47 4 38 Z" fill="#FF9CC8" ' + K + '/><path d="M20 5 H30 V11 H20 Z M17 11 H33 Q36 24 31 32 H19 Q14 24 17 11 Z" fill="#3DC7D6" ' + K + '/><circle cx="38" cy="22" r="4" fill="#FFF" ' + K + '/><circle cx="10" cy="24" r="3" fill="#FFF" ' + K + '/>'),
    pasteque: svg('<circle cx="24" cy="25" r="18" fill="#2EAA5C" ' + K + '/><path d="M18 9 Q12 25 18 41 M30 9 Q36 25 30 41 M24 7 V43" fill="none" stroke="#14693A" stroke-width="4" stroke-linecap="round"/><path d="M24 7 Q26 2 31 3" fill="none" ' + K + '/>'),
    promo: svg('<path d="M5 22 L24 4 L44 5 L44 25 L25 44 Z" fill="#FFD23F" ' + K + '/><circle cx="36" cy="13" r="3.5" fill="#FFF" ' + K + '/><path d="M15 23 L28 33 M17 31 L26 23" stroke="#E63946" stroke-width="4.5" stroke-linecap="round"/><path d="M12 24 L17 19" stroke="#E63946" stroke-width="4"/>'),
    carton: svg('<path d="M6 17 L24 24 L42 17 V37 L24 45 L6 37 Z" fill="#C99B62" ' + K + '/><path d="M24 24 V45" ' + K + '/><path d="M6 17 L14 6 L28 11 L24 24 Z M42 17 L36 7 L28 11 L24 24 Z" fill="#E8C48E" ' + K + '/>'),
    baguette: svg('<path d="M7 41 Q2 34 10 27 L29 8 Q38 1 43 6 Q47 12 39 20 L20 39 Q13 46 7 41 Z" fill="#E0A050" ' + K + '/><path d="M14 27 L20 33 M21 20 L27 26 M28 13 L34 19" stroke="#FFF0CC" stroke-width="4" stroke-linecap="round"/>'),
    farine: svg('<path d="M12 12 H36 L40 43 H8 Z" fill="#FFFDF7" ' + K + '/><path d="M12 12 L10 4 H38 L36 12 Z" fill="#E8D3A8" ' + K + '/><path d="M24 20 V37 M24 26 L17 21 M24 26 L31 21 M24 33 L17 28 M24 33 L31 28" stroke="#C99B62" stroke-width="3" stroke-linecap="round"/>'),
    echange: svg('<path d="M6 17 H30 V9 L43 21 L30 33 V25 H6 Z" transform="translate(0 -5)" fill="#2EE6A8" ' + K + '/><path d="M42 36 H18 V29 L5 38 L18 47 V41 H42 Z" fill="#FF7EB6" ' + K + '/>'),
    art: svg('<path d="M4 8 H11 L16 30 H38 L43 14 H13" fill="none" ' + K + '/><path d="M13 14 H43 L38 30 H16 Z" fill="#FFD23F" ' + K + '/><circle cx="19" cy="39" r="4" fill="#FFF" ' + K + '/><circle cx="35" cy="39" r="4" fill="#FFF" ' + K + '/>')
  };
  var ART = [['cyl', 0.42, 0.55, 0.42, '#E63946'], ['box', 0.42, 0.62, 0.2, '#FFD23F'], ['sph', 0.5, 0.48, 0.5, '#7CCB5A'], ['box', 0.32, 0.58, 0.32, '#F2F8FF'], ['sph', 0.34, 0.3, 0.95, '#E0A050'], ['sph', 0.5, 0.5, 0.5, '#FF8A3D']];
  var SLOT = [[-0.38, 0.72], [0.38, 0.72], [0, 0.78], [-0.4, 0.3], [0.4, 0.3], [-0.38, -0.55], [0.38, -0.55], [0, -0.68], [-0.42, -0.12], [0.42, -0.12], [-0.2, 0.5], [0.2, 0.5], [-0.3, -0.72], [0.3, -0.72], [0, 0.55]];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dec(n) { return (Math.round(n * 10) / 10).toFixed(1).replace('.', ','); }
  function ord(n) { return n + '<sup>' + (n === 1 ? 'er' : 'e') + '</sup>'; }
  function tm(t) { var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 9.95 ? '0' : '') + dec(s); }

  function mount(el, ctx) {
    var P3 = global.Party3D;
    var ui = document.createElement('div'); ui.className = 'cd-ui';
    ui.innerHTML = '<div class="cd-speed"></div><div class="cd-farine">' + farine() + '</div>' +
      '<div class="cd-left"><div class="cd-rank"><b>–</b><i></i></div><div class="cd-info"><span class="cd-lap"></span><span class="cd-art">' + ICO.art + '<b>0</b></span></div><div class="cd-gap"></div><ol class="cd-list"></ol></div>' +
      '<canvas class="cd-map" width="236" height="236"></canvas>' +
      '<div class="cd-mic"><span class="cd-hp">' + svg('<path d="M5 18 H14 L28 7 V41 L14 30 H5 Z" fill="#FFD23F" ' + K + '/><path d="M34 16 Q40 24 34 32 M39 10 Q49 24 39 38" fill="none" ' + K + '/>') + '</span><span class="cd-mict"></span></div>' +
      '<div class="cd-close"></div><div class="cd-msg"></div><div class="cd-charge"><i></i><i></i><i></i></div>' +
      '<div class="cd-pres"><small></small><b></b><em></em></div><div class="cd-ticket"></div>';
    el.appendChild(ui);
    S = { el: el, ctx: ctx, ui: ui, snap: null, view: null, W: null, key: '', ip: P3.interp({ delay: 0.1, jump: 6, angles: ['h'] }), carts: {}, ents: {}, arts: {}, lastEv: null, P: null, h: {}, dark: 0, cam: null, drawMap: null, fr: 0, lastLv: 0, wasDd: 0, off: 0, msgT: 0, bt: [], T0: 0, orb: 0 };
    S.q = function (s) { return ui.querySelector(s); };
    S.hud = P3.hud(el, ctx);
    S.ctl = P3.controls(el, ctx, { buttons: [{ id: 'saut', label: 'Dérape' }, { id: 'obj', label: 'Bonus' }], onButton: function (id, d) {
      if (!S || !d) return; if (id === 'saut') { ctx.tone(330, 0.05, 'triangle'); } else { var m = mine(S.snap); if (!m || !m[C.I.item]) ctx.sfx('error'); }
    } });
    S.obj = S.ctl.el.querySelector('[data-id="obj"] span'); S.dbtn = S.ctl.el.querySelector('[data-id="saut"]');
    S.hnd = P3.create(el, ctx, { frame: frame, fog: [30, 110], particles: false });
    S.hnd.then(function (v) {
      if (!v || !S) return; S.view = v; S.hemi = []; v.scene.children.forEach(function (o) { if (o.isLight) S.hemi.push(o); });
      var T = v.THREE, mk = function (g, n) { var m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ color: 0xffffff }), n), w = new T.Color(1, 1, 1); for (var i = 0; i < n; i++) m.setColorAt(i, w); m.count = 0; m.frustumCulled = false; v.scene.add(m); return m; };
      S.inst = { cyl: mk(v.geo.cyl10, 110), box: mk(v.geo.box, 170), sph: mk(v.geo.sph, 240) }; S.artC = ART.map(function (a) { return new T.Color(a[4]); });
      var tx = v.canvasTex(128, 128, function (g) { g.fillStyle = '#D9A866'; g.fillRect(0, 0, 128, 128); g.lineWidth = 12; g.strokeStyle = INK; g.strokeRect(0, 0, 128, 128); g.fillStyle = '#FFF4DC'; g.fillRect(6, 6, 116, 22); g.font = '400 86px "Bagel Fat One","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeText('?', 64, 78); g.fillStyle = '#FF4F9A'; g.fillText('?', 64, 78); });
      S.boxes = new T.InstancedMesh(v.geo.box, new T.MeshLambertMaterial({ map: tx }), 12); S.boxes.frustumCulled = false; v.scene.add(S.boxes); S.bk = []; for (var i = 0; i < 12; i++) S.bk.push(1);
      S.D = new T.Object3D(); S.D2 = new T.Object3D(); S.v3 = new T.Vector3();
      var cg = new T.PlaneGeometry(9, 17); cg.rotateX(-Math.PI / 2); cg.translate(0, 0, 9); // phare : tache de lumière au sol
      var bt = v.canvasTex(64, 128, function (g) { var gr = g.createRadialGradient(32, 70, 4, 32, 64, 60); gr.addColorStop(0, 'rgba(255,241,176,1)'); gr.addColorStop(1, 'rgba(255,241,176,0)'); g.scale(1, 1); g.beginPath(); g.moveTo(26, 0); g.lineTo(38, 0); g.lineTo(64, 96); g.quadraticCurveTo(32, 140, 0, 96); g.closePath(); g.fillStyle = gr; g.fill(); });
      S.beam = new T.Mesh(cg, new T.MeshBasicMaterial({ map: bt, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false })); S.beam.visible = false; v.scene.add(S.beam);
      if (S.snap) { S.key = ''; world(S.snap); }
    });
  }
  function farine() { var o = '', R = [[12, 20, 22], [80, 12, 20], [44, 34, 17], [6, 62, 18], [90, 50, 20], [70, 34, 9], [28, 50, 8], [38, 92, 15], [74, 66, 7]]; R.forEach(function (r) { o += '<circle cx="' + r[0] + '" cy="' + r[1] + '" r="' + r[2] + '"/>'; }); return '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + o + '</svg>'; }
  function mine(s) { return s ? row(s, S.ctx.me) : null; }
  function row(s, pid) { for (var i = 0; i < s.C.length; i++) if (s.C[i][0] === pid) return s.C[i]; return null; }
  function txt(k, v2, html) { if (S.h[k] === v2) return false; S.h[k] = v2; S.q('.' + k)[html ? 'innerHTML' : 'textContent'] = v2; return true; }
  function msg(t, ms, cls) { var m = S.q('.cd-msg'); m.className = 'cd-msg'; void m.offsetWidth; m.innerHTML = t; m.className = 'cd-msg on ' + (cls || ''); clearTimeout(S.msgT); S.msgT = setTimeout(function () { if (S) m.className = 'cd-msg'; }, ms || 1000); }

  /* ------------------------------ nouveau magasin ------------------------------ */
  function world(s) {
    var key = s.c[0] + s.c[1] + '|' + s.m[0]; if (key === S.key || !S.view) return; S.key = key;
    var v = S.view, T = S.T = C.track(s.c[0], s.c[1]);
    if (S.W) S.W.dispose(); S.W = global.CaddieView.world(v, T, S.ctx.theme);
    Object.keys(S.ents).forEach(function (id) { v.scene.remove(S.ents[id].g); }); S.ents = {}; S.arts = {};
    var A = S.W.A; v.root.style.background = 'linear-gradient(180deg,' + A.sky[0] + ',' + A.sky[1] + ' 45%,' + A.sky[2] + ')';
    v.scene.fog.near = A.near; v.scene.fog.far = A.far; v.scene.fog.color.set(A.fog); S.fogC = v.scene.fog.color.clone();
    S.hemi.forEach(function (l) { l.intensity = l.isHemisphereLight ? A.hemi : A.sun; l.userData.b = l.intensity; l.color.set('#FFFFFF'); if (l.groundColor) l.groundColor.set(A.tile[2]); });
    S.drawMap = global.CaddieView.map(S.q('.cd-map'), T); S.P = null; S.cam = null;
    S.ui.setAttribute('data-c', s.c[0]);
  }
  function cartView(pid) {
    if (S.carts[pid]) return S.carts[pid];
    var v = S.view, T = v.THREE, p = S.ctx.player(pid) || { color: '#999999' }, av = v.avatar(pid), inner = new T.Group(), me = pid === S.ctx.me;
    var k = { av: av, inner: inner, cart: global.CaddieView.cart(v, p.color), spin: 0, roll: 0, pitch: 0, wob: 0, sq: 0, x: 0, z: 0, y: 0, h: 0, init: false, air: false, fl: 0 };
    av.root.add(inner); inner.add(av.g); inner.add(k.cart); av.g.position.set(0, 0.52, -0.1); av.g.scale.setScalar(1.22);
    av.feet.forEach(function (f) { f.visible = false; });
    if (av.tag) { var lift = new T.Group(); lift.position.y = 0.95; av.root.add(lift); lift.add(av.tag); }
    if (av.marker) av.marker.position.y += 0.95;
    k.arm = global.CaddieView.model(v, 'baguette'); k.arm.position.set(0.55, 1.3, 0.1); k.arm.visible = false; inner.add(k.arm);
    k.box = global.CaddieView.model(v, 'boite'); k.box.scale.setScalar(1); k.box.visible = false; inner.add(k.box);
    k.tag = v.label('−50 %', { size: 0.62, color: '#FFD23F' }); k.tag.position.y = 3; k.tag.visible = false; av.root.add(k.tag); k.me = me;
    S.carts[pid] = k; return k;
  }

  /* ------------------------------ snapshots ------------------------------ */
  function render(s, ctx) {
    if (!S) return; S.ctx = ctx; var prev = S.snap; S.snap = s; S.recv = performance.now();
    if (prev && (prev.m[0] !== s.m[0])) { S.ip.reset(); S.P = null; }
    var m = {}; s.C.forEach(function (c) { m[c[0]] = { x: c[1], z: c[2], y: c[3], h: c[4], vx: c[5], vz: c[6], r: c }; }); S.ip.push(s.T, m);
    world(s); events(s); if (S.W) reconcile(s);
    hud(s, prev);
  }
  function iAmBot() { var p = S.ctx.player(S.ctx.me); return !!(p && p.bot); }
  function reconcile(s) {
    var c = mine(s), I = C.I; if (!c || s.p !== 'run' || c[I.fin] || iAmBot() || S.ctx.spectating) { S.P = null; return; }
    var g = C.newKart(S.T, 0), fl = c[I.fl];
    g.x = c[1]; g.z = c[2]; g.y = c[3]; g.h = c[4]; g.vx = c[5]; g.vz = c[6]; g.path = c[I.path]; g.i = c[I.i]; g.dd = c[I.dd]; g.dc = c[I.dc]; g.bo = c[I.bo]; g.sp = c[I.sp]; g.sl = fl & 2 ? 0.5 : 0; g.lent = fl & 4 ? 0.5 : 0; g.dep = fl & 128 ? 0.3 : 0; g.inv = fl & 256 ? 0.5 : 0; g.air = !!(fl & 1); g.trick = fl & 512 ? 1 : 0; g.at = g.air ? 0.2 : 0; g.dn = fl & 1024 ? 1 : 0; g.cat = c[I.cat]; g.vy = c[I.vy]; g.w = c[I.w];
    if (g.path) g.rs = C.near(S.T.racc[g.path - 1], 0, 999, g.x, g.z, { i: 0 }).s;
    var y = g.y; C.locate(S.T, g, C.K.R); g.y = y; g.sref = g.s;
    if (g.dep > 0) { S.P = null; return; }
    var ping = global.Net && global.Net.mode === 'client' && global.Net.ping ? global.Net.ping : 0, lat = Math.min(0.25, ping / 2000 + 0.03), st = S.ctl.vec().x, dn = S.ctl.isDown('saut') ? 1 : 0;
    for (var t = 0; t < lat; t += 1 / 60) C.step(S.T, g, st, dn, 1 / 60);
    var P = S.P; if (!P || Math.hypot(g.x - P.x, g.z - P.z) > 5 || Math.abs(g.y - P.y) > 2.5) { g.acc = 0; S.P = g; return; }
    var a = 0.24; P.x += (g.x - P.x) * a; P.z += (g.z - P.z) * a; P.y += (g.y - P.y) * a; P.h += C.wrapA(g.h - P.h) * a; P.vx += (g.vx - P.vx) * 0.32; P.vz += (g.vz - P.vz) * 0.32; P.w += (g.w - P.w) * a;
    P.cat = g.cat; P.sp = g.sp; P.sl = g.sl; P.lent = g.lent; P.inv = g.inv; if (g.bo > P.bo + 0.25 || (P.bo > 0.3 && g.bo <= 0)) P.bo = g.bo; if (g.sp > 0) { P.dd = 0; P.dc = 0; }
  }

  var SOUND = {
    boum: function (n) { S.ctx.tone(150 - Math.min(60, n * 4), 0.1, 'square'); S.ctx.tone(1300, 0.04, 'square'); },
    ding: function () { S.ctx.tone(784, 0.22, 'sine'); setTimeout(function () { if (S) S.ctx.tone(587, 0.4, 'sine'); }, 200); }
  };
  function events(s) {
    var L = s.ev, v = S.view, ctx = S.ctx; if (S.lastEv === null) { S.lastEv = L.length ? L[L.length - 1][0] : 0; return; }
    L.forEach(function (e) {
      if (e[0] <= S.lastEv) return; S.lastEv = e[0];
      var k = e[1], me = e[2] === ctx.me, x = e[3], c = S.carts[e[2]], near = c && S.cam && Math.hypot(c.x - S.cam.x, c.z - S.cam.z) < 34;
      if (k === 'go') { S.hud.countdown(0); }
      else if (k === 'micro') SOUND.ding();
      else if (k === 'boost') { if (c) c.pop = 0.5; if (me) { ctx.sfx('whoosh'); ctx.vibrate(20); if (x === 7) setTimeout(function () { if (S) msg('Départ canon !', 900, 'go'); }, 950); else if (x !== 9) msg({ 1: 'Petit boost', 2: 'Gros boost !', 3: 'Méga boost !!', 8: 'Figure !'}[x] || 'Boost !', 750, 'go'); } if (v && near) v.burst(c.x, c.y + 0.3, c.z, { color: ['#FFD23F', '#FF8A3D', '#FFFFFF'], count: 12, speed: 5 }); }
      else if (k === 'boum') { if (me) { SOUND.boum(x); v && v.shake(0.2 + x * 0.035); ctx.vibrate(20 + x * 3); } if (c) { c.sq = 1; if (v && near) { v.dust(c.x, c.y, c.z, { count: 5, color: '#FFF4E0' }); v.burst(c.x, c.y + 0.8, c.z, { color: ['#FFD23F', '#FFFFFF'], count: 7, speed: 4, size: 0.12 }); } } }
      else if (k === 'pousse') { if (me || x === ctx.me) { SOUND.boum(6); v && v.shake(0.3); ctx.vibrate(35); } if (c) c.sq = 1; if (S.carts[x]) S.carts[x].sq = 1; }
      else if (k === 'tombe') { if (v && near) v.burst(c.x, c.y + 1.2, c.z, { color: ['#E63946', '#FFD23F', '#7CCB5A', '#FF8A3D', '#F2F8FF'], count: 6 + x * 4, speed: 5, size: 0.26, life: 0.9 }); if (me) ctx.tone(420, 0.08, 'triangle'); }
      else if (k === 'miam') { if (me) { ctx.tone(660 + (mine(s) || [])[C.I.arts] * 22, 0.06, 'triangle'); S.q('.cd-art').classList.remove('pop'); void S.q('.cd-art').offsetWidth; S.q('.cd-art').classList.add('pop'); } }
      else if (k === 'boite') { if (v && S.T && S.T.boites[x]) { var b = S.T.boites[x]; if (!S.cam || Math.hypot(b.x - S.cam.x, b.z - S.cam.z) < 40) v.burst(b.x, b.y + 1, b.z, { color: ['#D9A866', '#FF4F9A', '#FFF4DC'], count: 12, speed: 5, size: 0.2 }); } if (me) ctx.sfx('tap'); }
      else if (k === 'recu') { if (me) { ctx.sfx('ding'); S.ctl.el.querySelector('[data-id="obj"]').classList.add('neuf'); setTimeout(function () { if (S) S.ctl.el.querySelector('[data-id="obj"]').classList.remove('neuf'); }, 500); msg(C.ITEM_N[x], 1000, 'small'); } }
      else if (k === 'util') { if (me) { ctx.sfx(x === 'soda' || x === 'pasteque' ? 'whoosh' : 'play'); ctx.vibrate(15); } if (c && v && near) { if (x === 'soda') v.burst(c.x, c.y + 0.8, c.z, { color: ['#FFFFFF', '#E63946', '#FFF4E0'], count: 26, speed: 7 }); else if (x === 'farine') v.dust(c.x, c.y, c.z, { color: '#FFFFFF', count: 14, size: 0.9 }); } }
      else if (k === 'choc') { if (me) { ctx.sfx('bad'); ctx.vibrate([70, 40, 110]); v && v.shake(0.8); msg({ pasteque: 'Pastèque en pleine poire !', baguette: 'Coup de baguette !', palette: 'Palette !', voiture: 'Marche arrière !', fenwick: 'Chariot élévateur !', laveuse: 'Coup de balai !', train: 'Tchou-tchou !' }[x] || 'Aïe !', 1100, 'bad'); } if (c && v && near) { v.burst(c.x, c.y + 1, c.z, { color: ['#FFD23F', '#FF6B81', '#FFFFFF'], count: 18, speed: 6 }); v.popText(c.x, c.y + 2, c.z, 'BING !', '#FFD23F', { size: 1.5 }); } }
      else if (k === 'glisse') { if (me) { ctx.sfx('whoosh'); ctx.vibrate(40); msg('Ça glisse !', 800, 'bad'); } if (c) c.wob = 1; }
      else if (k === 'farine') { if (me) { ctx.sfx('bad'); msg('De la farine !', 900, 'bad'); } if (c && v && near) v.dust(c.x, c.y + 0.6, c.z, { color: '#FFFFFF', count: 14, size: 1 }); }
      else if (k === 'solde') { if (me) { ctx.sfx('alert'); ctx.vibrate(50); msg('Soldé à −50 % !', 1100, 'bad'); } }
      else if (k === 'bloque') { if (me) { ctx.sfx('alert'); msg('Carton sauveur !', 900, 'go'); } if (c && v && near) v.burst(c.x, c.y + 1, c.z, { color: ['#C99B62', '#D9B27A', '#FFF4DC'], count: 22, speed: 6, size: 0.3 }); }
      else if (k === 'echange') { if (me || x === ctx.me) { ctx.sfx('alert'); ctx.vibrate(60); S.P = null; S.cam = null; msg(me ? 'Et hop, on échange !' : 'Erreur de caisse !', 1100, me ? 'go' : 'bad'); } [e[2], x].forEach(function (p) { var q = S.carts[p]; if (q && v) v.burst(q.x, q.y + 1, q.z, { color: ['#2EE6A8', '#FF7EB6'], count: 20, speed: 6 }); }); }
      else if (k === 'splash') { if (v) { v.burst(x[0], x[2] + 0.8, x[1], { color: ['#FF4F5E', '#FF4F5E', '#2EAA5C', INK], count: 34, speed: 8, size: 0.24 }); } }
      else if (k === 'casse') { if (S.T) { var o = S.T.obs[x]; if (v && o) v.burst(o.x, o.y + 1, o.z, { color: o.v === 'vitre' ? ['#A9E7F7', '#FFFFFF'] : o.v === 'cartons' ? ['#C99B62', '#FFF4DC'] : ['#E63946', '#FFD23F', '#3A86FF'], count: 36, speed: 8, size: 0.34, life: 1.1 }); } if (me) { SOUND.boum(9); v && v.shake(0.4); ctx.vibrate(40); } }
      else if (k === 'boing') { if (S.W && S.W.obs[x]) S.W.obs[x].pop = 1; if (me) { ctx.tone(220, 0.1, 'sine'); ctx.tone(660, 0.18, 'sine'); ctx.vibrate(25); } }
      else if (k === 'pardon') { if (me) { ctx.tone(500, 0.09, 'sine'); } if (c && v && near && S.T && S.T.obs[x]) { var pv = S.T.obs[x].v; v.popText(c.x, c.y + 2, c.z, pv === 'mamie' ? 'Pardon !' : pv === 'pigeon' ? 'Rrrou !' : 'Boing !', '#FFFFFF', { size: 1.4 }); } }
      else if (k === 'poulet') { if (me) { ctx.sfx('win'); msg('Poulet attrapé : +5 !', 1200, 'go'); } if (c && v && near) v.popText(c.x, c.y + 2, c.z, '+5', '#FFD23F', { size: 1.8 }); }
      else if (k === 'plouf') { if (me) { ctx.sfx('bad'); msg('Raté ! La grue te ramène', 1200, 'bad'); S.cam = null; } }
      else if (k === 'tour') { if (me) { ctx.sfx('ding'); msg(x === C.K.LAPS ? 'Dernier tour !' : 'Tour ' + x + '/' + C.K.LAPS, 1300, x === C.K.LAPS ? 'go' : ''); } }
      else if (k === 'fini') { if (me) { ctx.sfx(x === 1 ? 'fanfare' : 'win'); ctx.vibrate(150); msg('Passage en caisse : ' + ord(x), 2400, 'go'); S.fin = performance.now(); } if (c && v) v.confetti(c.x, c.y + 2, c.z, { count: 34 }); }
    });
  }

  /* ------------------------------ HUD ------------------------------ */
  function hud(s, prev) {
    var I = C.I, me = mine(s), n = s.C.length, ctx = S.ctx, q = S.q, live = s.p === 'run';
    S.ui.setAttribute('data-p', s.p);
    if (s.p === 'cd') S.hud.countdown(Math.max(0.01, s.cd - 0.2)); else if (s.p !== 'run') S.hud.countdown(null);
    S.ctl.enable((live || s.p === 'cd') && !ctx.spectating && !!me && !me[I.fin]);
    if (me) {
      if (txt('cd-rank b', String(me[I.rank]))) { var rk = q('.cd-rank'); rk.classList.remove('pop'); void rk.offsetWidth; rk.classList.add('pop'); }
      txt('cd-rank i', (me[I.rank] === 1 ? 'er' : 'e'));
      txt('cd-lap', 'Tour ' + Math.min(C.K.LAPS, me[I.lap]) + '/' + C.K.LAPS);
      txt('cd-art b', String(me[I.arts]));
      var it = me[I.item], roll = me[I.fl] & 64, ik = roll ? 'r' + Math.floor(performance.now() / 90) : it;
      if (S.h.it !== ik) { S.h.it = ik; S.obj.innerHTML = roll ? ICO[C.ITEMS[Math.floor(performance.now() / 90) % 8]] : it ? ICO[it] : 'Bonus'; S.obj.parentNode.classList.toggle('vide', !it && !roll); S.obj.parentNode.classList.toggle('plein', !!it && !roll); }
      q('.cd-farine').classList.toggle('on', !!(me[I.fl] & 32) && live);
    }
    var L = s.C.slice().sort(function (a, b) { return a[I.rank] - b[I.rank]; }), lead = L[0] ? L[0][I.prog] : 0, html = '', V = 15;
    L.forEach(function (c, i) { var d = (lead - c[I.prog]) / V; html += '<li class="' + (c[0] === ctx.me ? 'me' : '') + (c[I.fin] ? ' fin' : '') + '"><em>' + (i + 1) + '</em>' + ctx.avatar(c[0], 24) + '<span>' + (c[I.fin] ? tm(c[I.fin]) : i ? '+' + (d > 99 ? '99' : dec(Math.round(d * 5) / 5)) : 'tête') + '</span></li>'; });
    txt('cd-list', html, true);
    if (me && live && !me[I.fin]) {
      var r = me[I.rank] - 1, o = r > 0 ? L[r - 1] : L[1], g2 = o ? Math.abs(o[I.prog] - me[I.prog]) / V : 0; txt('cd-gap', o ? (r > 0 ? 'à ' + dec(Math.round(g2 * 5) / 5) + ' s du ' + ord(r) : dec(Math.round(g2 * 5) / 5) + ' s d’avance') : '', true);
    } else txt('cd-gap', '', true);
    // micro du magasin
    var mk = s.mic ? s.mic[0] : 0; if (S.h.mic !== mk) { S.h.mic = mk; if (s.mic) q('.cd-mict').textContent = C.micText(s.mic[1], s.mic[2], s.c[0]); q('.cd-mic').classList.toggle('on', !!s.mic); }
    txt('cd-close', s.fe >= 0 && me ? (me[I.fin] ? 'Fin dans ' + s.fe + ' s' : 'Fermeture dans ' + s.fe + ' s') : '');
    // présentation du circuit
    if (s.p === 'pres' && S.h.pres !== s.m[0]) { S.h.pres = s.m[0]; var D = C.CIRCUITS[s.c[0]], last = s.m[1] > 1 && s.m[0] === s.m[1] - 1; q('.cd-pres small').textContent = s.m[1] > 1 ? 'Manche ' + (s.m[0] + 1) + ' sur ' + s.m[1] + (last ? ' : points doublés !' : '') : 'Course unique'; q('.cd-pres b').textContent = D.n; q('.cd-pres em').textContent = (s.c[1] ? 'En miroir · ' : '') + D.sous; if (prev) ctx.sfx('turn'); }
    // ticket de caisse
    if (s.R && S.h.tk !== s.p + s.m[0]) { S.h.tk = s.p + s.m[0]; ticket(s); ctx.sfx(s.R[0][0] === ctx.me ? 'fanfare' : 'play'); }
    if (!s.R) S.h.tk = '';
    // jauge de dérapage
    var src = S.P || (me ? { dd: me[I.dd], dc: me[I.dc] } : { dd: 0, dc: 0 }), lv = src.dd ? C.level(src.dc) : 0, ck = src.dd ? lv : -1;
    if (S.h.ck !== ck) { S.h.ck = ck; q('.cd-charge').className = 'cd-charge' + (ck >= 0 ? ' on l' + lv : ''); S.dbtn.classList.remove('l1', 'l2', 'l3'); if (lv) { S.dbtn.classList.add('l' + lv); if (lv > S.lastLv) { ctx.tone(440 + lv * 180, 0.09, 'square'); ctx.vibrate(12); } } S.lastLv = lv; }
  }
  function ticket(s) {
    var fin = s.p === 'fin' || s.m[0] === s.m[1] - 1, ctx = S.ctx, rows = s.R.slice(); if (fin && s.m[1] > 1) rows.sort(function (a, b) { return b[6] - a[6] || a[1] - b[1]; });
    var D = C.CIRCUITS[s.c[0]], bar = ''; for (var i = 0; i < 34; i++) bar += '<i style="width:' + (1 + (i * 7 + s.m[0] * 3) % 4) + 'px"></i>';
    S.q('.cd-ticket').innerHTML = '<div class="cd-paper"><h3>' + (fin ? (s.m[1] > 1 ? 'Ticket final' : 'Ticket de caisse') : 'Manche ' + (s.m[0] + 1) + ' sur ' + s.m[1]) + '</h3><p class="cd-shop">' + esc(D.n) + ' · ' + esc(D.sous) + '</p>' + rows.map(function (r, k) {
      var p = ctx.player(r[0]), nm = p ? p.name : r[0];
      return '<div class="cd-li' + (r[0] === ctx.me ? ' me' : '') + '" style="animation-delay:' + (0.15 + k * 0.09) + 's"><em>' + (k + 1) + '</em>' + ctx.avatar(r[0], 28) + '<span class="n">' + '<i>' + esc(nm) + '</i>' + (r[5] ? '<u>panier +' + r[5] + '</u>' : '') + '<small>' + (r[2] ? tm(r[2]) : 'pas arrivé') + ' · ' + r[3] + ' article' + (r[3] > 1 ? 's' : '') + '</small></span><span class="p">+' + (r[4] + r[5]) + '</span><b>' + r[6] + '</b></div>';
    }).join('') + '<div class="cd-bar">' + bar + '</div><p class="cd-merci">' + (fin ? 'Merci de votre visite' : s.m[0] + 2 === s.m[1] ? 'Prochaine manche : points doublés !' : 'La course continue') + '</p></div>';
  }

  /* ------------------------------ image par image ------------------------------ */
  function frame(dt, v, t) {
    if (!S || !S.snap || !S.W) return; var s = S.snap, I = C.I, ctx = S.ctx, T = S.T, i, keep = {}, D = S.D; S.fr++;
    var ht = s.t + Math.min(0.25, (performance.now() - S.recv) / 1000) * (s.p === 'run' ? 1 : 0), P = S.P;
    if (P && s.p === 'run') { var st = S.ctl.vec().x, dn = S.ctl.isDown('saut') ? 1 : 0; P.acc = Math.min(0.1, (P.acc || 0) + dt); while (P.acc >= 1 / 60) { P.acc -= 1 / 60; C.step(T, P, st, dn, 1 / 60); if (P.land) { if (S.carts[ctx.me]) S.carts[ctx.me].sq = P.land; P.land = 0; } P.bang = 0; P.pop = 0; } }
    var focus = null, nart = { cyl: 0, box: 0, sph: 0 };
    s.C.forEach(function (c, ci) {
      var pid = c[0], k = cartView(pid), o = pid === ctx.me && P ? { x: P.x, z: P.z, y: P.y, h: P.h, vx: P.vx, vz: P.vz } : S.ip.get(pid) || { x: c[1], z: c[2], y: c[3], h: c[4], vx: c[5], vz: c[6] }; keep[pid] = 1;
      var fl = c[I.fl], me = pid === ctx.me, sp = Math.hypot(o.vx, o.vz), dd = me && P ? P.dd : c[I.dd], dc = me && P ? P.dc : c[I.dc], bo = me && P ? P.bo : c[I.bo], air = me && P ? P.air : fl & 1, steer = me && P ? S.ctl.vec().x : c[I.is];
      if (k.air && !air) { k.sq = Math.max(k.sq, 0.8); v.dust(o.x, o.y, o.z, { count: 4, color: '#FFF4E0' }); } k.air = !!air; k.x = o.x; k.y = o.y; k.z = o.z; k.h = o.h; k.sp = sp; k.bo = bo; k.pop = Math.max(0, (k.pop || 0) - dt);
      var root = k.av.root; root.position.set(o.x, o.y, o.z); root.rotation.y = o.h; root.visible = true;
      if (c[I.sp] > 0) k.spin += dt * 13; else if (k.spin) { k.spin = C.wrapA(k.spin); k.spin += (0 - k.spin) * Math.min(1, dt * 9); if (Math.abs(k.spin) < 0.02) k.spin = 0; }
      k.wob = fl & 2 ? 1 : Math.max(0, k.wob - dt * 2); k.sq = Math.max(0, k.sq - dt * 4.5);
      var rT = dd ? dd * 0.2 : steer * 0.09; k.roll += (rT - k.roll) * Math.min(1, dt * 7); k.pitch += ((air ? -0.14 : 0) + (bo > 0 ? -0.09 : 0) - k.pitch) * Math.min(1, dt * 7);
      var jit = air ? 0 : Math.min(1, sp / 17) * 0.016, inr = k.inner; // les roulettes tremblent avec la vitesse
      inr.rotation.set(k.pitch + Math.sin(t * 47 + ci) * jit, k.spin - (dd ? dd * 0.5 : steer * 0.1) + Math.sin(t * 17) * 0.45 * k.wob + (fl & 512 ? t * 14 : 0), k.roll + Math.sin(t * 61 + ci * 2) * jit); inr.position.y = Math.abs(Math.sin(t * 33 + ci)) * jit * 1.6;
      var q = Math.sin(k.sq * Math.PI) * 0.16; inr.scale.set(1.12 * (1 + q * 0.6), 1.12 * (1 - q), 1.12 * (1 + q * 0.4));
      // passager
      var up = air || bo > 0.1 || c[I.sp] > 0 || (s.p !== 'run' && c[I.rank] === 1 && s.p !== 'cd' && s.p !== 'pres'), ag = k.av.g, wv = up ? 2.5 + Math.sin(t * 16 + ci) * 0.35 : 0.5; k.av.arms[0].rotation.set(up ? 0 : -1.1, 0, -wv); k.av.arms[1].rotation.set(up ? 0 : -1.1, 0, fl & 16 ? 1.9 : wv);
      ag.position.y = 0.52 + Math.abs(Math.sin(t * 9 + ci)) * 0.04 * Math.min(1, sp / 10) + (air ? 0.12 : 0); ag.rotation.set(dd ? 0.05 : 0.1 * Math.min(1, sp / 17), 0, -k.roll * 1.6);
      k.arm.visible = !!(fl & 16); if (k.arm.visible) k.arm.rotation.y = Math.sin(t * 11) * 1.5; k.box.visible = !!(fl & 8); ag.visible = !k.box.visible; k.tag.visible = !!(fl & 4); if (fl & 32) { if (S.fr % 6 === 0) v.dust(o.x, o.y + 1.2, o.z, { color: '#FFFFFF', count: 1, size: 0.5 }); }
      k.inner.visible = !(fl & 256 && s.p === 'run' && !(fl & 128) && Math.sin(t * 38) > 0.55);
      var sd = k.av.shadow, gy = o.y; if (air) { var gk = { x: o.x, z: o.z, y: o.y, path: c[I.path], i: c[I.i], rs: 0, s: 0, lat: 0 }; if (me && P) { gk.path = P.path; gk.i = P.i; gk.rs = P.rs; gk.s = P.s; gk.lat = P.lat; } else { if (gk.path) gk.rs = C.near(T.racc[gk.path - 1], 0, 999, o.x, o.z, S.nr || (S.nr = {})).s; C.locate(T, gk, C.K.R); } gy = C.ground(T, gk); } sd.visible = gy > -50; var ss = Math.max(0.8, 2.9 - (o.y - gy) * 0.35); sd.position.set(o.x, gy + 0.045, o.z); sd.scale.set(ss, 1, ss);
      if (fl & 128) { // la grue du magasin : un crochet et son câble
        if (!S.hook) { var M = v.merger(); M.add(v.geo.box, v.m4(0, 8, 0, 0.08, 12, 0.08), INK); M.add(v.geo.box, v.m4(0, 2.3, 0, 1.3, 0.28, 1.3), '#FFD23F'); M.add(v.geo.tor, v.m4(0, 1.9, 0, 0.6, 0.6, 0.6), '#FF8A3D'); S.hook = M.mesh(); v.scene.add(S.hook); } S.hook.position.set(o.x, o.y, o.z); S.hookT = 0.2;
      }
      // particules
      var far = S.cam ? Math.hypot(o.x - S.cam.x, o.z - S.cam.z) : 99, sh = Math.sin(o.h), ch = Math.cos(o.h);
      if (far < 42 && s.p === 'run') {
        if (dd && !air && S.fr % (me ? 2 : 4) === 0) { var lv = C.level(dc), sdg = Math.random() < 0.5 ? -1 : 1; v.burst(o.x - sh * 0.9 + ch * 0.5 * sdg, o.y + 0.15, o.z - ch * 0.9 - sh * 0.5 * sdg, { color: [['#FFFFFF'], ['#3DF5FF', '#FFFFFF'], ['#FFB020', '#FFD23F'], ['#FF4F9A', '#C46BFF']][lv], count: 2 + lv, speed: 2.4 + lv, size: 0.11 + lv * 0.03, life: 0.35 }); if (S.fr % 6 === 0) v.dust(o.x - sh, o.y, o.z - ch, { count: 1, color: '#FFFFFF', size: 0.35 }); }
        if (bo > 0 && S.fr % 2 === 0) v.burst(o.x - sh * 1.2, o.y + 0.5, o.z - ch * 1.2, { color: ['#FFF4E0', '#FFD23F', '#FF8A3D'], count: 3, speed: 2.5, size: 0.22, life: 0.4, gravity: 2 });
      }
      // articles dans le panier
      var na = k.box.visible || !k.inner.visible ? 0 : Math.min(SLOT.length, c[I.arts]); if (far < 60 && na) { root.updateMatrixWorld(); for (i = 0; i < na; i++) { var a = (i * 5 + ci * 2) % 6, A = ART[a], im = S.inst[A[0]], D2 = S.D2; D2.position.set(SLOT[i][0], 0.72 + (i > 9 ? 0.3 : 0) + (i % 3) * 0.05 + Math.abs(Math.sin(t * 20 + i)) * jit * 3, SLOT[i][1]); D2.rotation.set(i * 0.4, i * 1.3, i * 0.25); D2.scale.set(A[1], A[2], A[3]); D2.updateMatrix(); D2.matrix.premultiply(inr.matrixWorld); im.setMatrixAt(nart[A[0]], D2.matrix); im.setColorAt(nart[A[0]]++, S.artC[a]); } }
      if (!me && s.p === 'run' && S.cam && S.cam.fx !== undefined) { var bx = o.x - S.cam.x, bz = o.z - S.cam.z, dv = bx * S.cam.fx + bz * S.cam.fz, dl = Math.abs(bx * S.cam.fz - bz * S.cam.fx); if (dv < 4.4 && dl < 2.6) k.inner.visible = false; } // collé à l'objectif : il me cacherait
      if (me) focus = k; else if (k.av.tag) k.av.tag.visible = far > 5 && far < 45;
    });
    if (S.hook) { S.hookT -= dt; S.hook.visible = S.hookT > 0; }
    Object.keys(S.carts).forEach(function (pid) { if (!keep[pid]) { var kv = S.carts[pid]; kv.cart.geometry.dispose(); kv.tag.material.map.dispose(); v.removeAvatar(pid); delete S.carts[pid]; } });
    // articles au sol
    var seen = {}; s.a.forEach(function (a) { var o = S.arts[a[0]]; seen[a[0]] = 1; if (!o) o = S.arts[a[0]] = { b: t }; var age = t - o.b, y = age < 0.7 ? Math.abs(Math.cos(age / 0.7 * 4.7)) * (1 - age / 0.7) * 3.2 : 0, A = ART[a[1]], im = S.inst[A[0]]; D.position.set(a[2], a[4] + 0.5 + y + Math.sin(t * 3 + a[0]) * 0.08, a[3]); D.rotation.set(0.25, t * 2 + a[0], 0); D.scale.set(A[1] * 1.55, A[2] * 1.55, A[3] * 1.55); D.updateMatrix(); if (nart[A[0]] < im.instanceMatrix.count) { im.setMatrixAt(nart[A[0]], D.matrix); im.setColorAt(nart[A[0]]++, S.artC[a[1]]); } });
    for (var id in S.arts) if (!seen[id]) delete S.arts[id];
    for (var nm in S.inst) { var im2 = S.inst[nm]; im2.count = nart[nm]; im2.instanceMatrix.needsUpdate = true; if (im2.instanceColor) im2.instanceColor.needsUpdate = true; }
    // cartons surprise
    for (i = 0; i < 12; i++) { var B = T.boites[i], on = s.b.charAt(i) === '1'; S.bk[i] += ((on ? 1 : 0) - S.bk[i]) * Math.min(1, dt * (on ? 6 : 30)); var ks = Math.max(0.001, S.bk[i]) * 1.15; D.position.set(B.x, B.y + 0.95 + Math.sin(t * 2.6 + i) * 0.13, B.z); D.rotation.set(0.12, t * 1.4 + i, 0); D.scale.set(ks, ks, ks); D.updateMatrix(); S.boxes.setMatrixAt(i, D.matrix); } S.boxes.instanceMatrix.needsUpdate = true;
    ents(s, v, dt, t); S.W.tick(dt, ht, s.k);
    // panne de courant
    S.dark += ((s.off ? 1 : 0) - S.dark) * Math.min(1, dt * 7); var dk = S.dark; if (dk > 0.004 || S.wasDark) {
      S.wasDark = dk > 0.004; var fk = 1 - dk * 0.74 + (dk > 0.1 && dk < 0.8 ? Math.random() * 0.3 : 0); S.hemi.forEach(function (l) { l.intensity = l.userData.b * fk; }); S.W.basics.forEach(function (b) { b[0].color.copy(b[1]).multiplyScalar(Math.max(0.1, 1 - dk * 0.9)); }); v.scene.fog.color.copy(S.fogC).multiplyScalar(1 - dk * 0.9); v.scene.fog.near = S.W.A.near * (1 - dk) + 6 * dk; v.scene.fog.far = S.W.A.far * (1 - dk) + 62 * dk; v.root.style.filter = ''; v.canvas.style.background = 'rgba(8,8,24,' + (dk * 0.92).toFixed(2) + ')';
    }
    S.beam.visible = dk > 0.05 && !!focus; if (S.beam.visible) { S.beam.position.set(focus.x, focus.y + 0.07, focus.z); S.beam.rotation.y = focus.h; S.beam.material.opacity = dk * 0.55; }
    camera(s, v, dt, t, focus);
    if (S.drawMap && S.fr % 3 === 0) S.drawMap(s.C.map(function (c) { var kk = S.carts[c[0]], p = ctx.player(c[0]); return { x: kk.x, z: kk.z, me: c[0] === ctx.me, c: p ? p.color : '#999999' }; }).sort(function (a, b) { return a.me - b.me; }));
    if (focus) { var so = s.p === 'run' ? Math.max(0, Math.min(1, (focus.sp - 17.5) / 7)) : 0; if (Math.abs(so - (S.so || 0)) > 0.04 || (!so && S.so)) { S.so = so; S.q('.cd-speed').style.opacity = so.toFixed(2); } }
  }
  var EN = ['flaque', 'savon', 'pasteque', 'farine', 'or', 'palette', 'bballon', 'poulet'];
  function ents(s, v, dt, t) {
    var seen = {}, EK = C.EK; s.e.forEach(function (e) {
      seen[e[0]] = 1; var o = S.ents[e[0]], k = e[1];
      if (!o) { o = S.ents[e[0]] = { g: new v.THREE.Group(), k: k, b: t, x: e[2], z: e[3], y: e[4], h: e[5] }; o.m = global.CaddieView.model(v, EN[k]); o.g.add(o.m); if (k === EK.poulet) { o.l = [-0.25, 0.25].map(function (x) { var l = global.CaddieView.model(v, 'jambe'); l.position.set(x, 0.55, 0); o.g.add(l); return l; }); } v.scene.add(o.g); }
      var kk = Math.min(1, dt * 13); if (Math.hypot(e[2] - o.x, e[3] - o.z) > 8) kk = 1; o.x += (e[2] - o.x) * kk; o.z += (e[3] - o.z) * kk; o.y += (e[4] - o.y) * kk; o.h += C.wrapA(e[5] - o.h) * kk;
      o.g.position.set(o.x, o.y + 0.03, o.z); o.g.rotation.y = o.h; var pop = Math.min(1, (t - o.b) / 0.25); o.g.scale.setScalar(Math.max(0.01, pop));
      if (k === EK.pasteque) { o.g.position.y = o.y + Math.abs(Math.sin(t * 14)) * 0.25; o.m.rotation.y = t * 12; }
      else if (k === EK.farine) { o.g.scale.setScalar(pop * (1 + Math.sin(t * 2.4 + e[0]) * 0.08)); o.m.rotation.y = t * 0.5 + e[0]; }
      else if (k === EK.ballon) o.m.rotation.y = t * 3; else if (k === EK.or) { o.m.position.y = 0.02 + Math.sin(t * 6) * 0.02; }
      else if (k === EK.poulet) { var w = Math.sin(t * 20); o.l[0].rotation.x = w; o.l[1].rotation.x = -w; o.g.position.y += 0.1 + Math.abs(w) * 0.2; o.m.rotation.z = w * 0.12; }
    });
    for (var id in S.ents) if (!seen[id]) { v.scene.remove(S.ents[id].g); delete S.ents[id]; }
  }
  function camera(s, v, dt, t, f) {
    var cam = v.cam, T = S.T, por = v.portrait, asp = v.w / v.h, I = C.I, me = mine(s);
    v.scene.fog.near = S.dark > 0.004 ? v.scene.fog.near : S.W.A.near;
    var fov = por ? Math.min(82, 2 * Math.atan(Math.tan(33 * Math.PI / 180) / Math.max(0.5, asp)) * 57.3) : 58, px, py, pz, lx, ly, lz;
    if (s.p === 'pres' || !f) { // survol du circuit avant le départ
      if (S.presK !== S.key) { S.presK = S.key; S.pt = 0; } S.pt += dt; var u = Math.min(1, S.pt / C.K.PRES_S), ss = T.L * 0.42 * (1 - u) * (1 - u), a = C.pos(T, -9 + ss, 0), b = C.pos(T, 6 + ss, 0); px = a.x; pz = a.z; py = a.y + 3.1; lx = b.x; lz = b.z; ly = b.y + 1; S.cam = { x: px, y: py, z: pz, h: b.h }; cam.pos.set(px, py, pz); cam.look.set(lx, ly, lz);
    } else {
      var orbit = s.p === 'res' || s.p === 'fin' || (me && me[I.fin] && performance.now() - (S.fin || 0) > 900), c = S.cam || (S.cam = { x: f.x, y: f.y, z: f.z, h: f.h, i: 1 });
      if (orbit) { S.orb += dt * 0.45; c.h += dt * 0.45; } else { var dh = C.wrapA(f.h - c.h); c.h += dh * Math.min(1, dt * (Math.abs(dh) > 1.6 ? 2.2 : 5.2)); }
      var dist = (por ? 6.9 : 6.1) + (orbit ? 1.5 : 0) + Math.min(1.2, Math.max(0, f.sp - 17) * 0.12), hg = (por ? 4.1 : 3.9) + (orbit ? 0.8 : 0), sh = Math.sin(c.h), ch = Math.cos(c.h);
      px = f.x - sh * dist; pz = f.z - ch * dist; py = f.y + hg; if (c.i || !c.y0) { c.y0 = f.y; c.i = 0; } c.y0 += (f.y - c.y0) * Math.min(1, dt * (f.y > c.y0 ? 7 : 5)); py = c.y0 + hg; c.x = px; c.z = pz; c.fx = orbit ? undefined : sh; c.fz = ch;
      var la = orbit ? 0 : por ? 4.6 : 4; cam.pos.set(px, py, pz); cam.look.set(f.x + sh * la, c.y0 + (por ? 0.9 : 1.1), f.z + ch * la); if (f.bo > 0) fov += 9; if (s.p !== 'run' && s.p !== 'cd') fov -= 4;
    }
    cam.mode = 'free'; cam.init = true; var cm = v.camera; if (Math.abs(cm.fov - fov) > 0.08) { cm.fov += (fov - cm.fov) * Math.min(1, dt * 5); cm.updateProjectionMatrix(); }
  }

  function unmount() {
    if (!S) return; clearTimeout(S.msgT); var v = S.view; if (v) { if (S.W) S.W.dispose(); for (var k in v._cd || {}) v._cd[k].dispose(); }
    S.hnd.dispose(); S.ctl.dispose(); S.hud.dispose(); if (S.ui.parentNode) S.ui.parentNode.removeChild(S.ui); S = null;
  }

  Core.registerGame({
    id: 'caddie', n: 'Caddie Derby',
    desc: 'Course de caddies dans les rayons : dérape, saute, fonce dans les autres.',
    how: 'Pouce gauche : diriger · « Dérape » : sauter, puis déraper en tournant · « Bonus » : utiliser ton bonus',
    min: 2, max: 8, orient: 'any', botLevels: true,
    options: [
      { id: 'circuit', n: 'Magasin', choices: [['random', 'Au hasard'], ['supermarche', 'Supermarché'], ['parking', 'Parking'], ['entrepot', 'Entrepôt'], ['galerie', 'Galerie marchande'], ['jouets', 'Magasin de jouets']] },
      { id: 'manches', n: 'Manches', choices: [['3', 'Trois manches'], ['2', 'Deux manches'], ['1', 'Une seule (rapide)']] },
      { id: 'micro', n: 'Annonces au micro', choices: [['normal', 'De temps en temps'], ['fou', 'Sans arrêt']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><path d="M6 12 H15 L23 42 H50" fill="none" stroke="#1E1A3A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M17 19 H57 L51 38 H22 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="37" cy="17" r="9" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="3"/><circle cx="34" cy="16" r="1.8" fill="#1E1A3A"/><circle cx="41" cy="16" r="1.8" fill="#1E1A3A"/><circle cx="27" cy="52" r="5" fill="#FFFDF7" stroke="#1E1A3A" stroke-width="3"/><circle cx="47" cy="52" r="5" fill="#FFFDF7" stroke="#1E1A3A" stroke-width="3"/></svg>',
    steps: [
      { ico: svg('<rect x="4" y="12" width="40" height="26" rx="13" fill="#FFFDF7" ' + K + '/><circle cx="30" cy="25" r="9" fill="#FFD23F" ' + K + '/><path d="M14 19 L8 25 L14 31" fill="none" ' + K + '/>'), t: 'Ça roule tout seul : dirige au pouce' },
      { ico: svg('<path d="M6 40 Q10 14 38 12" fill="none" stroke="#FF8A3D" stroke-width="7" stroke-linecap="round"/><path d="M6 40 Q10 14 38 12" fill="none" ' + K + ' stroke-dasharray="1 7"/><path d="M32 4 L45 12 L33 21 Z" fill="#FFD23F" ' + K + '/><path d="M24 40 L30 30 L34 36 L42 28" fill="none" stroke="#E63946" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'), t: '« Dérape » en tournant : gros boost' },
      { ico: ICO.pasteque, t: 'Cartons « ? » : un bonus à lancer' },
      { ico: ICO.art, t: 'Panier le plus plein : +2 points' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot,
    mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
