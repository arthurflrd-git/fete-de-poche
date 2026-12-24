/* La Lave Monte — affichage (three.js via Party3D). Rien n'est exécuté au chargement.
 * Montagne de blocs (deux maillages instanciés : colonnes et dessus), lave animée, blocs qui tremblent et tombent, fantômes, âmes, cristaux. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', OR = '#FFC928', PI = Math.PI, S = null, BAS = -4;
  var TON = { noel: ['#5E7FB4', '#B8CCE6', '#4E6390'], printemps: ['#2F7A4A', '#9CCB5A', '#7A5F4C'], foret: ['#2A5E3C', '#8FAE4A', '#5C4636'], plage: ['#4F8A6A', '#D8B870', '#8D6840'], halloween: ['#3D2F5C', '#8C6CB0', '#2C2140'], espace: ['#3F467A', '#9AA2D4', '#30355C'] };
  function C() { return global.LaveCore; }
  function P3() { return global.Party3D; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var K = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function sv(x) { return '<svg viewBox="0 0 48 48" aria-hidden="true">' + x + '</svg>'; }
  var IC = {
    lave: sv('<path d="M4 30 Q10 24 16 30 T28 30 T44 30 V44 H4 Z" fill="#FF6A1F" ' + K + '/><path d="M24 22 V6 M16 13 L24 5 L32 13" fill="none" ' + K + '/>'),
    haut: sv('<path d="M5 43 V32 H15 V22 H25 V12 H43 V43 Z" fill="#8CC063" ' + K + '/>'),
    feu: sv('<path d="M24 4 Q38 18 37 30 Q36 44 24 44 Q12 44 11 30 Q11 22 17 17 Q19 24 23 22 Q27 15 24 4 Z" fill="#FF6A1F" ' + K + '/><path d="M24 28 Q31 34 24 41 Q17 34 24 28 Z" fill="#FFC928"/>'),
    ame: sv('<path d="M10 42 V22 Q10 6 24 6 Q38 6 38 22 V42 L31 36 L24 42 L17 36 Z" fill="#E6F4FF" ' + K + '/><circle cx="19" cy="22" r="3" fill="#1E1A3A"/><circle cx="29" cy="22" r="3" fill="#1E1A3A"/>')
  };

  /* ------------------------------ montage ------------------------------ */
  function mount(el, ctx) {
    S = { el: el, ctx: ctx, ip: P3().interp({ delay: 0.1, jump: 3.2 }), snap: null, by: {}, lastEv: null, cle: '', world: null, t: null, H: [] };
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'saut', label: 'Saut' }, { id: 'pousse', label: 'Pousser' }], onButton: function (id, d) {
      var me = S && S.snap && S.by[ctx.me]; if (!d || !me || S.snap.ph !== 'run' || ctx.spectating) return;
      if (me[7] > 0 && (id === 'pousse' || !me[5])) ctx.sfx('error'); else ctx.vibrate(10);
    } });
    var x = document.createElement('div'); x.className = 'lav';
    x.innerHTML = '<div class="lav-voile"></div><div class="lav-ban hide"><i></i><span></span></div><div class="lav-card hide"><small></small><h3></h3><p></p></div><div class="lav-inter hide"><h4></h4><div></div></div>';
    el.appendChild(x); S.x = x;
  }
  function $(c) { return S.x.querySelector(c); }
  function monde(s) {
    if (S.h) S.h.dispose();
    S.cle = s.map + s.seed + '|' + s.n; S.world = null; S.cam = null; S.lv = s.L[0]; S.ip.reset(); S.t = C().terrain(s.map, s.n, s.seed); S.H = S.t.h.slice();
    var h = S.h = P3().create(S.el, S.ctx, { frame: frame, fog: [30, 100] });
    h.then(function (v) { if (v && S && S.h === h) decor(v, S.t); });
  }
  function haut(x, z) { return C().hauteur({ M: S.t, H: S.H }, x, z); }

  /* ------------------------------ décor ------------------------------ */
  function plein(T, col, o) { return new T.MeshBasicMaterial(Object.assign({ color: new T.Color(col) }, o || {})); }
  function decor(v, t) {
    var T = v.THREE, id = v.theme ? v.theme.id : 'foret', w = S.world = { v: v, ch: {}, cri: {}, ame: {}, fan: {}, res: [], col: [], q: {} }, ton = TON[id] || TON.foret, n = t.h.length, i;
    // blocs : une colonne de roche et un dessus coloré par étage
    w.corps = new T.InstancedMesh(v.geo.box, new T.MeshLambertMaterial({ color: 0xffffff }), n); w.des = new T.InstancedMesh(v.geo.box, new T.MeshLambertMaterial({ color: 0xffffff }), n); w.corps.frustumCulled = w.des.frustumCulled = false;
    for (i = 0; i < n; i++) {
      var h = t.h[i], u = h > -9 ? (h - t.min) / Math.max(1, t.max - t.min) : 0, dam = (i % C().NI + Math.floor(i / C().NI)) % 2, c = new T.Color(P3().mix(ton[0], ton[1], u)).multiplyScalar(0.82), r = new T.Color(P3().mix(P3().shade(ton[2], -0.18), P3().shade(ton[2], 0.12), u)); if (dam) { c.multiplyScalar(0.9); r.multiplyScalar(0.93); } if (h >= t.max - 0.01) { c.set(P3().mix(ton[1], '#D09A30', 0.55)).multiplyScalar(0.8); if (dam) c.multiplyScalar(0.92); }
      w.col.push(c); w.des.setColorAt(i, c); w.corps.setColorAt(i, r); placer(v, w, t, i, 0, 0, 0);
    }
    v.add(w.corps); v.add(w.des);
    // lave : texture de croûte et de braise qui défile, nappe légèrement ondulée
    var tx = v.canvasTex(256, 256, function (g) {
      g.fillStyle = '#D9430E'; g.fillRect(0, 0, 256, 256); var R = P3().rng(5), k, a; for (k = 0; k < 26; k++) { var x = R() * 256, y = R() * 256, q = 14 + R() * 26; [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]].forEach(function (d) { g.fillStyle = k % 3 ? '#E85A14' : '#F58A1E'; g.beginPath(); for (a = 0; a < 7; a++) { var l = q * (0.7 + ((k * 7 + a * 13) % 10) / 16); g[a ? 'lineTo' : 'moveTo'](x + d[0] + Math.cos(a * 0.9) * l, y + d[1] + Math.sin(a * 0.9) * l * 0.7); } g.fill(); }); }
      for (k = 0; k < 15; k++) { x = R() * 256; y = R() * 256; q = 7 + R() * 13; [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]].forEach(function (d) { g.fillStyle = k % 2 ? '#A82E0C' : '#C2380D'; g.beginPath(); for (a = 0; a < 6; a++) { var l = q * (0.7 + ((k * 5 + a * 11) % 10) / 16); g[a ? 'lineTo' : 'moveTo'](x + d[0] + Math.cos(a * 1.05) * l, y + d[1] + Math.sin(a * 1.05) * l * 0.7); } g.fill(); }); }
    }); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(17, 17); w.tx = tx;
    w.lave = new T.Mesh(new T.PlaneGeometry(200, 200, 1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: tx })); v.add(w.lave);
    // liseré incandescent autour des blocs, juste au-dessus de la lave
    w.lueur = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-PI / 2), plein(T, '#FFD24A', { transparent: true, opacity: 0.35, depthWrite: false })); v.add(w.lueur);
    t.r.forEach(function (c) { var g = new T.Group(), b = new T.Mesh(new T.CylinderGeometry(0.5, 0.58, 0.14, 20), v.mat('#3A6FE0')), a = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.12, 20), v.mat('#E9E0CC')), f = new T.Mesh(new T.ConeGeometry(0.2, 0.26, 4), v.mat('#3A6FE0')); b.position.y = 0.07; a.position.y = 0.2; f.position.y = 0.42; g.add(b); g.add(a); g.add(f); g.position.set(C().cx(t, c), t.h[c] * C().PAS, C().cz(t, c)); v.add(g); w.res.push({ g: g, a: a, f: f, c: c, k: 0 }); });
    v.decorRing(Math.max(t.X, t.Z) + 5, 18, { far: true, spread: 9, y: 3.4 });
    w.cible = new T.Vector3(); v.followCam(cible, { dist: 7.4, height: 9.8, lerp: 5 }); // la pente reste visible, même derrière le sommet
    var fl = new T.Shape(); fl.moveTo(0, 0.55); fl.lineTo(0.42, -0.2); fl.lineTo(0, 0); fl.lineTo(-0.42, -0.2); fl.closePath();
    w.fleche = new T.Group(); [[INK, 1.4, 0], ['#8FE3FF', 1, 0.01]].forEach(function (q) { var m = new T.Mesh(new T.ShapeGeometry(fl).rotateX(PI / 2), plein(T, q[0], { side: T.DoubleSide, depthTest: false, transparent: true })); m.scale.setScalar(q[1]); m.position.y = q[2]; m.position.z = q[1] > 1 ? -0.06 : 0; m.renderOrder = 8 + q[2] * 100; w.fleche.add(m); }); v.add(w.fleche);
    w.bulle = {};
  }
  function placer(v, w, t, i, dy, rx, dx) {
    var h = t.h[i], c = t.C; if (h <= -9 || dy < -14) { var z0 = v.m4(0, -60, 0, 0.001); w.corps.setMatrixAt(i, z0); w.des.setMatrixAt(i, z0); return; }
    var y = h * C().PAS + dy, x = C().cx(t, i) + dx, z = C().cz(t, i), H = y - dy - BAS;
    w.corps.setMatrixAt(i, v.m4(x, y - 0.2 - H / 2, z, c * 0.995, H, c * 0.995, 0, 0, rx)); w.des.setMatrixAt(i, v.m4(x, y - 0.1, z, c * 0.965, 0.2, c * 0.965, 0, 0, rx));
  }
  function cible() {
    var me = S.ip.get(S.ctx.me), t = S.t; S.cam = S.cam || { x: 0, y: 2, z: 0 }; if (!t) return S.cam;
    if (!me || !S.by[S.ctx.me]) { S.cam.y = Math.max(1, S.lv); return S.cam; }
    S.cam.x = P3().clamp(me.x, -t.X + 2.5, t.X - 2.5); S.cam.z = P3().clamp(me.z, -t.Z + 1, t.Z - 2); var y = Math.max(S.lv, Math.min(me.y, Math.max(haut(me.x, me.z), S.lv) + 1.2)); S.cam.y += (y - S.cam.y) * 0.12; return S.cam;
  }

  /* ------------------------------ chaque image ------------------------------ */
  function fantome(v, pid) {
    var T = v.THREE, g = new T.Group(), M = v.merger(), col = couleur(pid), i; M.add(v.geo.sph, v.m4(0, 0.62, 0, 0.82, 0.86, 0.82), '#DCEBFF'); M.add(v.geo.cyl10, v.m4(0, 0.38, 0, 0.82, 0.5, 0.82), '#DCEBFF'); for (i = 0; i < 6; i++) M.add(v.geo.cone8, v.m4(Math.sin(i * 1.047) * 0.28, 0.06, Math.cos(i * 1.047) * 0.28, 0.27, 0.3, 0.27, PI, 0, 0), '#DCEBFF');
    M.add(v.geo.tor, v.m4(0, 0.34, 0, 0.92, 0.92, 0.7, PI / 2, 0, 0), col); [-0.14, 0.14].forEach(function (x) { M.add(v.geo.sph, v.m4(x, 0.7, 0.37, 0.13, 0.19, 0.08), INK); }); M.add(v.geo.sph, v.m4(0, 0.5, 0.41, 0.14, 0.12, 0.06), INK);
    g.m = new T.Mesh(M.geometry(), new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82, emissive: new T.Color('#33506E') })); g.add(g.m); if (pid !== S.ctx.me) { var l = v.label(nom(pid), { size: 0.4, color: '#DCEBFF', depthTest: false }); l.position.y = 1.45; g.add(l); } else { var mk = new T.Mesh(v.geo.cone8, plein(T, '#FFD23F', { depthTest: false, fog: false })); mk.rotation.x = PI; mk.position.y = 1.5; mk.renderOrder = 11; g.add(mk); }
    g.r = new T.Mesh(new T.RingGeometry(C().BOUH_R - 0.08, C().BOUH_R, 44).rotateX(-PI / 2), plein(T, '#8FE3FF', { transparent: true, opacity: 0.6, depthWrite: false })); g.r.position.y = 0.05; g.add(g.r); v.add(g); return g;
  }
  function frame(dt, v) {
    var w = S && S.world, s = S && S.snap; if (!w || !s || w.v !== v) return;
    var T = v.THREE, t = v.time, tr = S.t, moi = S.ctx.me, me = S.by[moi], keep = {}, i, NI = C().NI, PAS = C().PAS;
    S.lv += (s.L[0] - S.lv) * Math.min(1, dt * 8); w.lave.position.y = S.lv + Math.sin(t * 1.4) * 0.03; w.lueur.position.y = w.lave.position.y + 0.09; w.lueur.material.opacity = 0.2 + Math.sin(t * 3) * 0.07; w.tx.offset.x = Math.sin(t * 0.12) * 0.4; w.tx.offset.y = t * 0.02;
    if (Math.random() < dt * 9) { var a = Math.random() * 6.3, d = 0.4 + Math.random() * 0.9; v.burst(Math.cos(a) * d * tr.X, S.lv + 0.1, Math.sin(a) * d * tr.Z, { color: ['#FFB32E', '#FF6A1F'], count: 3, speed: 3, size: 0.13, life: 0.6 }); }
    // blocs : tremblement, chute, étage menacé qui rougit
    var tre = {}, menace = s.ph === 'run' && s.L[1] > 0 && s.L[1] <= 3, bouge = false, cc = w.cc || (w.cc = new T.Color()), rouge = w.ro || (w.ro = new T.Color('#FF1F3A')), noir = w.no || (w.no = new T.Color('#5A1E14')); s.Q.forEach(function (c) { tre[c] = 1; });
    for (i = 0; i < tr.h.length; i++) {
      if (tr.h[i] <= -9) continue; var ch = w.ch[i];
      if (S.H[i] <= -9 && ch === undefined) ch = w.ch[i] = S.neufF && S.neufF[i] ? 0 : 9;
      if (ch !== undefined && ch < 1.6) { w.ch[i] = ch + dt; placer(v, w, tr, i, -11 * ch * ch, ch * 0.5 * (i % 2 ? 1 : -1), 0); bouge = true; } else if (ch >= 1.6 && ch < 99) { w.ch[i] = 99; placer(v, w, tr, i, -20, 0, 0); bouge = true; }
      else if (tre[i]) { placer(v, w, tr, i, Math.sin(t * 55 + i) * 0.04 - 0.05, Math.sin(t * 48 + i) * 0.035, Math.sin(t * 61 + i) * 0.05); w.q[i] = 1; bouge = true; } else if (w.q[i]) { delete w.q[i]; placer(v, w, tr, i, 0, 0, 0); bouge = true; }
      cc.copy(w.col[i]); if (tre[i]) cc.lerp(noir, 0.45 + Math.sin(t * 20) * 0.25); if (menace && tr.h[i] * PAS <= s.L[2] + 0.01) cc.lerp(rouge, 0.5 + Math.sin(t * 10) * 0.35); w.des.setColorAt(i, cc);
    }
    if (bouge || !w.pret) { w.corps.instanceMatrix.needsUpdate = w.des.instanceMatrix.needsUpdate = true; w.pret = 1; } w.des.instanceColor.needsUpdate = true;
    w.res.forEach(function (r) { r.k = Math.max(0, r.k - dt * 3); r.a.position.y = 0.2 + r.k * 0.5; r.f.position.y = 0.42 + r.k * 0.6 + Math.sin(t * 5) * 0.05; r.g.visible = S.H[r.c] > -9; });
    s.P.forEach(function (e) {
      var pid = e[0], o = S.ip.get(pid), f = w.fan[pid]; keep[pid] = 1; if (!o) return; var y0 = haut(o.x, o.z), sol = Math.max(y0, S.lv);
      v.animAvatar(pid, { x: o.x, z: o.z, y: o.y, a: o.a, air: e[5] === 2, dash: e[5] === 3, stun: e[5] === 4, hide: !e[5], groundY: sol, win: s.ph === 'fin' && S.top === pid, arms: e[5] === 3 ? 1.5 : null }, dt);
      if (e[6] && e[5]) { if (Math.random() < dt * 26) v.burst(o.x, o.y + 0.3, o.z, { color: ['#FF6A1F', '#FFC928'], count: 2, speed: 1.6, size: 0.15, gravity: -5, life: 0.45 }); if (Math.random() < dt * 8) v.dust(o.x, o.y + 0.6, o.z, { count: 1, color: '#4B4660', size: 0.4, speed: 0.4 }); }
      var bu = w.bulle[pid]; if (e[10] && !bu) { bu = w.bulle[pid] = new T.Mesh(w.bg || (w.bg = new T.SphereGeometry(0.75, 18, 12)), plein(T, '#FFF3B8', { transparent: true, opacity: 0.35, depthWrite: false })); v.add(bu); } if (bu) { bu.visible = !!e[10]; bu.position.set(o.x, o.y + 0.55, o.z); }
      if (!e[5] && !f) f = w.fan[pid] = fantome(v, pid);
      if (f) { f.visible = !e[5]; f.position.set(o.x, o.y - 0.1 + Math.sin(t * 3 + o.x) * 0.1, o.z); f.m.rotation.y = o.a; f.r.visible = pid === moi && e[7] <= 0; f.bo = Math.max(0, (f.bo || 0) - dt * 3); f.m.scale.setScalar(1 + f.bo * 0.6); }
    });
    v.prune(keep); [w.fan, w.bulle].forEach(function (D) { Object.keys(D).forEach(function (p) { if (!keep[p]) { v.scene.remove(D[p]); delete D[p]; } }); });
    petits(v, w.cri, s.K, function () { var g = new T.Group(), m = new T.Mesh(v.geo.octa, w.mc || (w.mc = new T.MeshLambertMaterial({ color: new T.Color('#1FB8C9'), emissive: new T.Color('#0B5C74') }))), r = new T.Mesh(w.rg || (w.rg = new T.RingGeometry(0.42, 0.54, 24).rotateX(-PI / 2)), w.rm || (w.rm = plein(T, '#A8F4FF', { transparent: true, opacity: 0.85, depthWrite: false }))); m.scale.set(0.5, 0.78, 0.5); r.position.y = 0.05; g.add(m); g.add(r); g.m = m; return g; }, function (g, o) { g.position.set(o[1], o[3], o[2]); g.m.position.y = 0.62 + Math.sin(t * 3 + o[0]) * 0.09; g.m.rotation.y = t * 2; });
    petits(v, w.ame, s.A, function () { var g = new T.Group(), m = new T.Mesh(v.geo.ico1, w.ma || (w.ma = plein(T, '#8FE3FF'))), c = new T.Mesh(v.geo.cone8, w.ma), h = new T.Mesh(v.geo.ico1, w.mh || (w.mh = plein(T, '#8FE3FF', { transparent: true, opacity: 0.3, depthWrite: false }))); m.scale.setScalar(0.4); c.scale.set(0.36, 0.5, 0.36); c.position.y = 0.26; h.scale.setScalar(0.85); g.add(m); g.add(c); g.add(h); return g; }, function (g, o) { g.position.set(o[1], o[3] + Math.sin(t * 3 + o[0]) * 0.12, o[2]); g.visible = !me || !me[5] || S.ctx.spectating; }); // les âmes ne concernent que les fantômes
    var mo = me && S.ip.get(moi); w.fleche.visible = false;
    if (mo && !me[5] && s.ph === 'run' && s.A.length) { var best = null, bd = 99; s.A.forEach(function (o) { var q = Math.sqrt((o[1] - mo.x) * (o[1] - mo.x) + (o[2] - mo.z) * (o[2] - mo.z)); if (q < bd) { bd = q; best = o; } }); if (bd > 1.8) { var an = Math.atan2(best[1] - mo.x, best[2] - mo.z); w.fleche.visible = true; w.fleche.position.set(mo.x + Math.sin(an) * 1.3, mo.y + 0.2, mo.z + Math.cos(an) * 1.3); w.fleche.rotation.y = an; } }
  }
  function petits(v, D, L, creer, bouger) {
    var k = {}; L.forEach(function (o) { var g = D[o[0]]; k[o[0]] = 1; if (!g) { g = D[o[0]] = creer(); g.n = 0; v.add(g); } g.n = Math.min(1, g.n + 0.08); g.scale.setScalar(g.n); bouger(g, o); });
    Object.keys(D).forEach(function (i) { if (!k[i]) { v.scene.remove(D[i]); delete D[i]; } });
  }

  /* ------------------------------ à chaque message ------------------------------ */
  function nom(p) { return p === S.ctx.me && !S.ctx.spectating ? 'Toi' : (S.ctx.player(p) || { name: '?' }).name; }
  function couleur(p) { return (S.ctx.player(p) || {}).color || '#FFFFFF'; }
  function evenement(e) {
    var w = S.world, v = w && w.v, k = e[1], x = e[2], z = e[3], p = e[4], y = e[6], X = S.ctx, me = p === X.me && !X.spectating, par = e[5] === X.me && !!e[5] && !X.spectating, ici = !S.cam || Math.abs(S.cam.x - x) + Math.abs(S.cam.z - z) < 7;
    if (k === 'saut') { if (me) X.sfx('tick'); if (v) v.dust(x, y, z, { count: 2 }); }
    else if (k === 'pousse') { if (me) X.sfx('whoosh'); if (v) v.dust(x, y, z, { count: 4 }); }
    else if (k === 'choc') { if (v) { v.burst(x, y + 0.6, z, { color: ['#FFFFFF', couleur(p)], count: 12, speed: 5, size: 0.14 }); v.flash(p, '#FFFFFF', 0.3); if (me) v.shake(0.4); } if (me) { X.sfx('alert'); X.vibrate(60); } else if (par) { X.sfx('ding'); X.vibrate(25); } }
    else if (k === 'brule') { if (v) { v.burst(x, y + 0.2, z, { color: ['#FFB32E', '#FF6A1F', '#FFF0A8'], count: 26, speed: 7, size: 0.18 }); if (me) v.shake(0.5); } if (me) { X.sfx('bad'); X.vibrate([60, 30, 60]); S.hud.big('Aïe ! Remonte vite', 1100, 'bad small'); } }
    else if (k === 'mort') { if (v) { v.burst(x, y + 0.3, z, { color: ['#FFB32E', '#FF6A1F', couleur(p)], count: 34, speed: 8, size: 0.2 }); v.popText(x, y + 1.8, z, par ? 'Dans la lave !' : 'Plouf !', '#FF8A3D'); if (me || par) v.shake(0.5); } if (me) { X.sfx('bad'); X.vibrate([90, 40, 120]); S.hud.big(e[5] ? 'Poussé par ' + nom(e[5]) + ' !' : 'Te voilà fantôme !', 1500, 'bad small'); S.hud.note('Attrape 3 âmes bleues pour revenir', 3000); } else if (ici) X.sfx('whoosh'); }
    else if (k === 'plus') { if (v) v.popText(x, y + 1.9, z, '+' + e[5], couleur(p)); if (me) { X.sfx('win'); X.vibrate([20, 30, 50]); } }
    else if (k === 'vie') { if (v) v.burst(x, y + 0.6, z, { color: ['#8FE3FF', '#FFFFFF', couleur(p)], count: 24, speed: 5, size: 0.15 }); if (me) { X.sfx('win'); X.vibrate([20, 30, 60]); S.hud.big('De retour !', 1000, 'go'); } }
    else if (k === 'bouh') { if (w && w.fan[p]) w.fan[p].bo = 1; if (v) { v.burst(x, y + 0.4, z, { color: ['#8FE3FF', '#FFFFFF'], count: 16, speed: 6, size: 0.13, gravity: 2 }); v.popText(x, y + 1.7, z, 'Bouh !', '#DCEBFF', { size: 0.8 }); } if (ici) X.sfx('alert'); }
    else if (k === 'ame') { if (v) v.burst(x, y, z, { color: ['#8FE3FF', '#FFFFFF'], count: 10, speed: 3, size: 0.12 }); if (me) { X.sfx('ding'); X.vibrate(20); } }
    else if (k === 'cristal') { if (v) { v.burst(x, y + 0.6, z, { color: ['#1FB8C9', '#FFFFFF'], count: 12, speed: 4, size: 0.13 }); v.popText(x, y + 1.7, z, '+' + e[5], '#8FE3FF', { size: 0.8 }); } if (me) { X.sfx('ding'); X.vibrate(20); } }
    else if (k === 'tremble') { if (v && ici) v.dust(x, y, z, { count: 5, color: '#8A8090' }); }
    else if (k === 'tombe') { S.neufF = S.neufF || {}; S.neufF[e[5]] = 1; if (v) v.dust(x, y, z, { count: 7, color: '#6D6478' }); if (ici) X.sfx('tick'); }
    else if (k === 'monte') { if (v) v.shake(0.35); X.sfx('alert'); X.vibrate(40); }
    else if (k === 'hop') { if (me) X.sfx('whoosh'); if (w) w.res.forEach(function (r) { if (Math.abs(r.g.position.x - x) + Math.abs(r.g.position.z - z) < 1.4) r.k = 1; }); }
    else if (k === 'sauf') { if (v) { v.popText(x, y + 1.9, z, '+' + e[5], OR); v.confetti(x, y + 1, z, { count: 16 }); } if (me) X.sfx('win'); }
  }
  function tableau(s) { return s.R.slice().sort(function (a, b) { return a[1] - b[1]; }); }
  function stat(e) { return e[3] + (e[3] > 1 ? ' poussés' : ' poussé') + ' dans la lave · ' + e[4] + (e[4] > 1 ? ' chutes' : ' chute'); }
  function render(s, ctx) {
    if (!S) return; S.ctx = ctx; var pv = S.snap, neuf = !pv || pv.ph !== s.ph || pv.rd !== s.rd, X = ctx; S.snap = s;
    if (S.cle !== s.map + s.seed + '|' + s.n) { S.neufF = null; monde(s); }
    var m = {}; S.by = {}; s.P.forEach(function (e) { S.by[e[0]] = e; m[e[0]] = { x: e[1], z: e[2], y: e[3], a: e[4] }; }); S.ip.push(s.T, m);
    var der = s.ev.length ? s.ev[s.ev.length - 1][0] : 0; if (S.lastEv !== null) s.ev.forEach(function (e) { if (e[0] > S.lastEv) evenement(e); }); S.lastEv = der;
    s.F.forEach(function (c) { S.H[c] = -9; });
    var me = S.by[X.me], fant = !!me && !me[5];
    S.hud.timer(s.left); if (s.ph === 'pres') S.hud.countdown(Math.min(3, s.cd)); else if (neuf && s.ph === 'run') S.hud.countdown(0);
    S.hud.scores(s.P.map(function (e) { return { pid: e[0], v: e[8], out: !e[5] }; }));
    S.ctl.enable(s.ph === 'run' && !!me && !X.spectating); S.ctl.setLabel('pousse', fant ? 'Bouh !' : 'Pousser'); S.ctl.setLabel('saut', fant ? 'Bouh !' : 'Saut'); S.ctl.el.classList.toggle('lav-fant', fant); if (me) S.ctl.cooldown('pousse', me[7]);
    S.x.querySelector('.lav-voile').classList.toggle('on', fant && s.ph === 'run' && !X.spectating); $('.lav-voile').classList.toggle('feu', !!me && !!me[6] && s.ph === 'run');
    var ban = $('.lav-ban'), al = s.L[1] > 0 && s.L[1] <= 4, tx = fant ? 'Fantôme : ' + me[9] + ' âme' + (me[9] > 1 ? 's' : '') + ' sur ' + C().AMES : al ? 'La lave monte : ' + s.L[1] + ' !' : me && me[6] ? 'Tu brûles : évite la lave !' : s.L[1] ? 'Grimpe !' : 'Tiens bon au sommet !', ic = fant ? 'ame' : al ? 'lave' : me && me[6] ? 'feu' : 'haut';
    ban.classList.toggle('hide', s.ph !== 'run' || !me); ban.classList.toggle('al', al && !fant); ban.classList.toggle('fa', fant); if (ban._t !== tx) { if (al && !fant) X.sfx('tick'); ban._t = tx; ban.querySelector('span').textContent = tx; ban.querySelector('i').innerHTML = IC[ic]; }
    if (neuf) {
      var ca = $('.lav-card'), it = $('.lav-inter'), M = C().CARTES[s.map]; ca.classList.toggle('hide', s.ph !== 'pres'); it.classList.toggle('hide', s.ph !== 'inter');
      if (s.ph === 'pres') { ca.children[0].textContent = 'Manche ' + s.rd + ' sur ' + s.N; ca.children[1].textContent = M.n; ca.children[2].textContent = M.d; }
      if (s.ph === 'inter') {
        it.firstChild.textContent = 'Après la manche ' + s.rd; X.sfx('ding');
        it.lastChild.innerHTML = tableau(s).map(function (e) { return '<div class="p3-row' + (e[0] === X.me ? ' me' : '') + '"><span class="k">' + (e[1] + 1) + '</span>' + X.avatar(e[0], 28) + '<span class="n">' + esc(nom(e[0])) + ' <em>' + stat(e) + '</em></span><b>' + e[2] + '</b></div>'; }).join('');
      }
      if (s.ph === 'fin') {
        var L = tableau(s); S.top = L.length ? L[0][0] : null; S.hud.end(L.length > 1 && L[1][1] === L[0][1] ? 'Égalité en tête !' : S.top ? (S.top === X.me && !X.spectating ? 'Tu gagnes !' : nom(S.top) + ' gagne !') : 'Terminé', L.map(function (e) { return { pid: e[0], v: e[2], sub: stat(e) }; }));
        X.sfx('fanfare'); if (S.world) S.world.v.confetti(S.cam ? S.cam.x : 0, (S.cam ? S.cam.y : 2) + 3, S.cam ? S.cam.z : 0, { count: 60 });
      }
    }
  }
  function unmount() { if (!S) return; if (S.h) S.h.dispose(); S.ctl.dispose(); S.hud.dispose(); S.el.innerHTML = ''; S = null; }

  global.LaveView = { mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
