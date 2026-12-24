/* Motos Fluo — affichage (three.js via Party3D). Rien n'est exécuté au chargement.
 * Piste néon de nuit, motos basses à deux grosses roues, traînées en rubans lumineux, caméra au-dessus de moi, mini-carte. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', S = null, MAXP = 170;
  function C() { return global.MotosCore; }
  function P3() { return global.Party3D; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // couleurs de chaque piste : sol, grille, bord, ciel haut, ciel bas
  var LOOK = {
    velodrome: ['#241C52', '#5B4BD6', '#3DF5FF', '#120B33', '#6A2C91'],
    portails: ['#0F3240', '#1C8C96', '#FF4FD8', '#061722', '#1F6E8C'],
    flipper: ['#3A1440', '#A23BA8', '#FFE14D', '#1B0726', '#5A1F66'],
    cratere: ['#1B2433', '#3F6A8C', '#FF7A3D', '#0A0E1A', '#3B2347']
  };
  var K = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function sv(x) { return '<svg viewBox="0 0 48 48" aria-hidden="true">' + x + '</svg>'; }
  var IC = {
    geante: sv('<path d="M5 41 V15 L31 6 V32 Z" fill="#FF4FD8" ' + K + '/><path d="M31 6 L43 12 V36 L31 32 Z" fill="#B026A0" ' + K + '/><path d="M12 31 V22 M20 28 V19" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'),
    fantome: sv('<path d="M9 42 V22 C9 4 39 4 39 22 V42 L32 36 L24 42 L16 36 Z" fill="#E9F3FF" ' + K + '/><circle cx="18" cy="21" r="3.4" fill="#1E1A3A"/><circle cx="30" cy="21" r="3.4" fill="#1E1A3A"/><path d="M20 29 Q24 33 28 29" fill="none" ' + K + '/>'),
    gomme: sv('<path d="M8 30 L26 9 L41 21 L24 42 H15 Z" fill="#FF8FB3" ' + K + '/><path d="M8 30 L15 42 H24 L30 34 L17 20 Z" fill="#fff" ' + K + '/>')
  };
  var B_COL = { geante: '#FF4FD8', fantome: '#E9F3FF', gomme: '#FF8FB3' };

  /* ------------------------------ montage ------------------------------ */
  function nuit(ctx, look) { // même contexte, avec un ciel de nuit néon pour le kit
    var c = Object.create(ctx), th = ctx.theme || {};
    Object.defineProperty(c, 'theme', { value: { id: 'espace', n: 'Néon', deco: th.deco || ['etoile'], palette: { sky: look[3], sky2: look[4], ground: look[0], ground2: look[1], accent: look[2], accent2: '#FFE14D', ink: INK, text: '#FFFFFF', fog: look[4], light: '#E8E4FF', hazard: '#FF4F6D' } } });
    return c;
  }
  function mount(el, ctx) {
    S = { el: el, ctx: ctx, ip: P3().interp({ delay: 0.1, jump: 3 }), snap: null, by: {}, lastEv: null, tr: {}, bikes: {}, orbs: {}, bons: {}, fly: {}, map: '', world: null, lean: {}, mt: 0 };
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'saut', label: 'Saut' }], onButton: function (id, d) {
      var me = S && S.snap && S.by[ctx.me]; if (!d || !me || S.snap.ph !== 'run' || ctx.spectating) return;
      if (me[7] > 0) ctx.sfx('error'); else ctx.vibrate(12);
    } });
    var x = document.createElement('div'); x.className = 'mf';
    x.innerHTML = '<canvas class="mf-map" width="176" height="176" aria-hidden="true"></canvas><div class="mf-pw hide"><i></i><b></b></div><div class="mf-x2 hide">Points doublés</div><div class="mf-feed" aria-live="polite"></div>' +
      '<div class="mf-card hide"><small></small><h3></h3><p></p></div><div class="mf-inter hide"><h4></h4><div></div></div>';
    el.appendChild(x); S.x = x; S.g = x.querySelector('.mf-map').getContext('2d');
  }
  function monde(id) { // (re)construit la scène quand la piste change
    if (S.h) S.h.dispose();
    S.map = id; S.world = null; S.bikes = {}; S.orbs = {}; S.bons = {}; S.ip.reset();
    var h = S.h = P3().create(S.el, nuit(S.ctx, LOOK[id]), { frame: frame, fog: [40, 130] });
    h.then(function (v) { if (v && S && S.h === h) decor(v, id); });
  }
  function $(c) { return S.x.querySelector(c); }

  /* ------------------------------ décor ------------------------------ */
  function neon(T, col, o) { return new T.MeshBasicMaterial(Object.assign({ color: new T.Color(col) }, o || {})); }
  function decor(v, id) {
    var T = v.THREE, L = LOOK[id], R = S.snap.R0, M = C().PISTES[id], w = S.world = { v: v, por: [], ram: [], plo: [] };
    // sol : grille lumineuse peinte une fois
    var tx = v.canvasTex(1024, 1024, function (g) {
      var c = 512, i, gr = g.createRadialGradient(c, c, 60, c, c, 512); gr.addColorStop(0, P3().mix(L[0], '#FFFFFF', 0.1)); gr.addColorStop(1, L[0]); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = L[1]; g.lineWidth = 3; g.globalAlpha = 0.5; var p = 1024 / (2 * R) * 2;
      for (i = c % p; i < 1024; i += p) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
      g.globalAlpha = 0.55; g.lineWidth = 7; g.strokeStyle = L[2]; [0.36, 0.72].forEach(function (k) { g.setLineDash([26, 30]); g.beginPath(); g.arc(c, c, c * k, 0, 7); g.stroke(); });
    });
    var sol = new T.Mesh(M.trou ? new T.RingGeometry(R * M.trou, R + 0.15, 72, 1) : new T.CircleGeometry(R + 0.15, 72), new T.MeshBasicMaterial({ map: tx })); sol.rotation.x = -Math.PI / 2; v.add(sol);
    if (M.trou) { // l'anneau garde les coordonnées du disque : même image, percée
      var hr = R * M.trou, puits = new T.Mesh(new T.CylinderGeometry(hr, hr * 0.7, 5, 48, 1, true), neon(T, P3().mix(L[2], '#000000', 0.62), { side: T.BackSide })); puits.position.y = -2.5; v.add(puits);
      var lave = new T.Mesh(new T.CircleGeometry(hr * 0.8, 40), neon(T, L[2])); lave.rotation.x = -Math.PI / 2; lave.position.y = -3.6; v.add(lave);
      var lv = new T.Mesh(new T.TorusGeometry(hr, 0.1, 8, 56), neon(T, L[2])); lv.rotation.x = Math.PI / 2; lv.position.y = 0.05; v.add(lv);
    }
    var jupe = new T.Mesh(new T.CylinderGeometry(R + 0.15, R * 0.82, 2.4, 60, 1, true), new T.MeshLambertMaterial({ color: new T.Color(P3().shade(L[1], -0.35)), flatShading: true })); jupe.position.y = -1.21; v.add(jupe);
    // bord mobile : tube lumineux + muret translucide
    w.bord = new T.Group(); var tb = new T.Mesh(new T.TorusGeometry(1, 0.014, 8, 80), w.bm = neon(T, L[2])); tb.rotation.x = Math.PI / 2; tb.position.y = 0.55; w.bord.add(tb);
    var mur = new T.Mesh(new T.CylinderGeometry(1, 1, 0.55, 72, 1, true), w.mm = neon(T, L[2], { transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false })); mur.position.y = 0.28; w.bord.add(mur); v.add(w.bord);
    w.hors = new T.Mesh(new T.RingGeometry(1, 1.001, 72, 1), neon(T, '#FF3355', { transparent: true, opacity: 0.4, depthWrite: false })); w.hors.rotation.x = -Math.PI / 2; w.hors.position.y = 0.03; w.hors.visible = false; v.add(w.hors);
    M.t.forEach(function (q) {
      var g = new T.Group(), b = new T.Mesh(new T.CylinderGeometry(0.72, 0.95, 0.2, 28), new T.MeshLambertMaterial({ color: 0xffd23f })), a = new T.Mesh(new T.ConeGeometry(0.42, 0.3, 4), neon(T, '#FFFFFF'));
      b.position.y = 0.1; a.position.y = 0.4; g.add(b); g.add(a); g.position.set(q[0] * R, 0, q[1] * R); v.add(g); w.ram.push({ g: g, a: a, k: 0 });
    });
    M.p.forEach(function (pr, i) { pr.forEach(function (q) {
      var c = i ? '#FFE14D' : '#3DF5FF', g = new T.Group(), a = new T.Mesh(new T.TorusGeometry(0.75, 0.11, 8, 36), neon(T, c)), d = new T.Mesh(new T.CircleGeometry(0.7, 30), neon(T, c, { transparent: true, opacity: 0.45, depthWrite: false })), s = new T.Mesh(new T.TorusGeometry(0.4, 0.06, 6, 24, 4.4), neon(T, '#FFFFFF'));
      a.rotation.x = d.rotation.x = s.rotation.x = -Math.PI / 2; a.position.y = 0.1; d.position.y = 0.05; s.position.y = 0.12; g.add(a); g.add(d); g.add(s); g.position.set(q[0] * R, 0, q[1] * R); v.add(g); w.por.push(s);
    }); });
    M.b.forEach(function (q) {
      var g = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(q[2], q[2] * 1.12, 0.75, 28), new T.MeshLambertMaterial({ color: 0xff4f8b })), b = new T.Mesh(new T.TorusGeometry(q[2] * 0.96, 0.1, 8, 32), neon(T, '#FFE14D')), c = new T.Mesh(new T.SphereGeometry(q[2] * 0.62, 20, 10, 0, 7, 0, 1.6), neon(T, '#FFF6D6'));
      a.position.y = 0.37; b.rotation.x = Math.PI / 2; b.position.y = 0.76; c.scale.y = 0.55; c.position.y = 0.74; g.add(a); g.add(b); g.add(c); g.position.set(q[0] * R, 0, q[1] * R); v.add(g); w.plo.push({ g: g, k: 0 });
    });
    v.decorRing(R + 4, 14, { far: true });
    w.og = new T.OctahedronGeometry(0.3); w.om = neon(T, '#FFF27A'); w.hg = new T.CircleGeometry(0.55, 20); w.hm = neon(T, '#FFF27A', { transparent: true, opacity: 0.25, depthWrite: false });
    w.sens = null;
  }
  function cible() { // la caméra devance un peu la moto, et ne sort pas trop de la piste
    var me = S.ip.get(S.ctx.me), f = S.fly[S.ctx.me], R = S.snap ? S.snap.R0 : 10; if (f) me = f; if (!me) return null;
    var a = me.a || 0, x = me.x + Math.sin(a) * 1.3, z = me.z + Math.cos(a) * 1.3, mx = Math.max(0.5, R - 5), mz = Math.max(0.5, R - (S.world && S.world.sens ? 6.5 : 5)), d = Math.sqrt(x * x / mx / mx + z * z / mz / mz); if (d > 1) { x /= d; z /= d; }
    S.cam = S.cam || { x: x, z: z }; S.cam.x = x; S.cam.z = z; return S.cam;
  }
  function couleur(pid) { return (S.ctx.player(pid) || {}).color || '#FFFFFF'; }

  /* ------------------------------ motos et rubans ------------------------------ */
  function moto(v, pid) {
    var T = v.THREE, m4 = v.m4, col = couleur(pid), sombre = P3().shade(col, -0.35), M = v.merger(), g = new T.Group();
    M.add(v.geo.box, m4(0, 0.36, -0.02, 0.3, 0.2, 0.78), col, sombre); M.add(v.geo.box, m4(0, 0.44, 0.36, 0.24, 0.2, 0.3, -0.5), col, sombre); M.add(v.geo.box, m4(0, 0.52, -0.42, 0.26, 0.1, 0.3, 0.45), col, sombre);
    M.add(v.geo.box, m4(0, 0.6, 0.3, 0.62, 0.06, 0.07), '#FFFFFF', '#B9B4DD'); M.add(v.geo.box, m4(0, 0.64, 0.42, 0.24, 0.22, 0.04, -0.6), '#BFF6FF', '#7ED6E8');
    var corps = M.mesh(); g.add(corps);
    var wg = v.cacheRoue || (v.cacheRoue = new T.CylinderGeometry(0.27, 0.27, 0.2, 18).rotateZ(Math.PI / 2)), jg = v.cacheJante || (v.cacheJante = new T.TorusGeometry(0.2, 0.035, 6, 20).rotateY(Math.PI / 2)), wm = v.mat('#17132E'), nm = neon(T, P3().mix(col, '#FFFFFF', 0.45));
    [0.44, -0.44].forEach(function (z) { var r = new T.Mesh(wg, wm); r.position.set(0, 0.27, z); g.add(r); [-0.11, 0.11].forEach(function (x) { var j = new T.Mesh(jg, nm); j.position.set(x, 0.27, z); g.add(j); }); });
    g.rotation.order = 'YXZ'; v.add(g);
    // ruban en relief : pied sombre, dessus lumineux, pied sombre ; positions réécrites à chaque image
    var geo = new T.BufferGeometry(), n = MAXP * 4, ix = [], c = new T.Color(col), c2 = new T.Color(P3().mix(col, '#FFFFFF', 0.3)), ca = new Float32Array(n * 3);
    for (var i = 0; i < MAXP; i++) for (var r = 0; r < 4; r++) { var o = (i * 4 + r) * 3, q = r === 0 || r === 3 ? [c.r * 0.4, c.g * 0.4, c.b * 0.4] : [c2.r, c2.g, c2.b]; ca[o] = q[0]; ca[o + 1] = q[1]; ca[o + 2] = q[2]; }
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute('color', new T.BufferAttribute(ca, 3));
    geo.setIndex(new T.BufferAttribute(new Uint16Array(MAXP * 18), 1).setUsage(T.DynamicDrawUsage)); geo.setDrawRange(0, 0);
    var rub = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: pid === S.ctx.me, opacity: pid === S.ctx.me ? 0.4 : 1 })); /* la mienne, sans danger pour moi, est transparente */ rub.frustumCulled = false; v.add(rub);
    var fm = new T.Mesh(v.cacheHalo || (v.cacheHalo = new T.CircleGeometry(0.85, 24).rotateX(-Math.PI / 2)), neon(T, col, { transparent: true, opacity: 0.3, depthWrite: false })); v.add(fm);
    return { g: g, rub: rub, halo: fm, mats: [], c: col, roll: 0, pa: 0 };
  }
  function ruban(b, tr, o, vu) { // tr.p[seq] = [x, z, coupure, géante] ; o = moto interpolée
    var geo = b.rub.geometry, P = geo.attributes.position.array, I = geo.index.array, L = C().ARME * C().SPD / C().PAS, n = 0, k = 0, i, q = o ? o.q : tr.n, prev = false, H = C().H_TR, HG = C().H_G;
    function pt(x, z, h, lie, dx, dz) {
      if (n >= MAXP) return; var j = n * 12, l = Math.sqrt(dx * dx + dz * dz) || 1, y = [0.03, h, h, 0.03], w = [-0.13, -0.09, 0.09, 0.13];
      for (var r = 0; r < 4; r++) { P[j + r * 3] = x + dz / l * w[r]; P[j + r * 3 + 1] = y[r]; P[j + r * 3 + 2] = z - dx / l * w[r]; }
      if (lie) { var a = n * 4, e = a - 4; [[0, 1], [1, 2], [2, 3]].forEach(function (u) { I[k++] = e + u[0]; I[k++] = a + u[0]; I[k++] = a + u[1]; I[k++] = e + u[0]; I[k++] = a + u[1]; I[k++] = e + u[1]; }); }
      n++;
    }
    var fin = Math.min(tr.n - 1, Math.ceil(q) - 1);
    for (i = Math.max(tr.s, tr.n - MAXP + 4); i <= fin; i++) {
      var p = tr.p[i]; if (!p) { prev = false; continue; }
      var age = i - tr.s, h = (p[3] ? HG * 0.62 : H) * Math.min(1, 0.12 + age / 5) * (o ? Math.max(0.12, Math.min(1, (q - i) / L)) : 1); var lie = prev && !p[2], u = lie ? tr.p[i - 1] : p, z = tr.p[i + 1]; if (!z || z[2]) z = p; pt(p[0], p[1], h, lie, z[0] - u[0], z[1] - u[1]); prev = true; b.hz = p[3] ? HG * 0.62 : H;
    }
    if (prev && o && vu && o.y < 0.03 && q % 1 > 0.001) pt(o.x - Math.sin(o.a) * 0.35, o.z - Math.cos(o.a) * 0.35, b.hz * 0.12, true, Math.sin(o.a), Math.cos(o.a));
    geo.setDrawRange(0, k); geo.attributes.position.needsUpdate = true; geo.index.needsUpdate = true;
  }

  /* ------------------------------ chaque image ------------------------------ */
  function frame(dt, v) {
    var w = S && S.world, s = S && S.snap; if (!w || !s || w.v !== v) return;
    var T = v.THREE, keep = {}, t = v.time;
    if (w.sens !== v.portrait) { w.sens = v.portrait; v.arenaCam(0, 0, S.by[S.ctx.me] ? Math.min(6.4, s.R0) : s.R0, /* spectateur : toute la piste */ { tilt: 62, top: 0.1, bottom: 0.16, follow: cible, followAmt: 1, lerp: 7 }); }
    S.R = S.R === undefined ? s.R : S.R + (s.R - S.R) * Math.min(1, dt * 6);
    w.bord.scale.set(S.R, 1, S.R); var chaud = s.x2 && s.ph === 'run'; w.mm.opacity = 0.28 + (chaud ? 0.18 * (1 + Math.sin(t * 9)) : 0);
    if (S.R < s.R0 - 0.05) { w.hors.geometry.dispose(); w.hors.geometry = new T.RingGeometry(S.R, s.R0 + 0.12, 64, 1); w.hors.visible = true; } else w.hors.visible = false;
    w.por.forEach(function (m, i) { m.rotation.z = t * 4 * (i % 2 ? -1 : 1); });
    w.ram.forEach(function (r) { r.k = Math.max(0, r.k - dt * 3); r.a.position.y = 0.42 + Math.sin(t * 5) * 0.08 + r.k * 0.6; });
    w.plo.forEach(function (r) { r.k = Math.max(0, r.k - dt * 5); var e = 1 + Math.sin(r.k * 9) * 0.14 * r.k; r.g.scale.set(e, 2 - e, e); });

    s.P.forEach(function (e) {
      var pid = e[0], o = S.ip.get(pid), b = S.bikes[pid] || (S.bikes[pid] = moto(v, pid)), fl = S.fly[pid]; keep[pid] = 1; if (!o) return;
      var vu = e[5] > 0 && !fl, gh = e[5] === 2 && s.ph === 'run', cli = gh && Math.sin(t * 22) > 0.2;
      if (S.tr[pid]) ruban(b, S.tr[pid], o, vu);
      var da = C().wrap(o.a - b.pa); b.pa = o.a; if (Math.abs(da) > 0.5) da = 0;
      b.roll += (Math.max(-0.55, Math.min(0.55, -da / Math.max(dt, 0.005) * 0.13)) - b.roll) * Math.min(1, dt * 9);
      var cabre = o.y > 0.05 ? -0.28 : 0; b.g.visible = vu && !cli; b.g.position.set(o.x, o.y, o.z); b.g.rotation.set(cabre, o.a, b.roll);
      b.halo.visible = vu; b.halo.position.set(o.x, 0.04, o.z); b.halo.scale.setScalar(pid === S.ctx.me ? 1.25 + Math.sin(t * 6) * 0.1 : 1);
      var av;
      if (fl) { // vol plané du pilote éjecté
        fl.t += dt; fl.x += fl.vx * dt; fl.z += fl.vz * dt; var y = Math.max(0, 6.5 * fl.t - 9 * fl.t * fl.t); if (y <= 0 && fl.t > 0.2) { fl.vx *= 0.9; fl.vz *= 0.9; }
        av = v.animAvatar(pid, { x: fl.x, z: fl.z, y: y, a: fl.a, dead: true, stun: y > 0, scale: 0.8, hide: fl.t > 1.7 }, dt); if (e[5] > 0) delete S.fly[pid];
      } else { av = v.animAvatar(pid, { x: o.x - Math.sin(o.a) * 0.12, z: o.z - Math.cos(o.a) * 0.12, y: o.y + 0.42, a: o.a, air: true, arms: 1.15, scale: 0.72, shadow: false, hide: !vu || cli, win: s.ph === 'fin' && S.top === pid }, dt); }
      av.root.rotation.order = 'YXZ'; av.root.rotation.z = fl ? 0 : b.roll;
      if (vu && s.ph === 'run' && e[8] !== undefined && b.vite > 0) { b.vite -= dt; if (Math.random() < 0.7) v.dust(o.x - Math.sin(o.a) * 0.6, 0.25, o.z - Math.cos(o.a) * 0.6, { count: 1, color: b.c }); }
    });
    Object.keys(S.bikes).forEach(function (p) { if (!keep[p]) { var b = S.bikes[p]; [b.g, b.rub, b.halo].forEach(function (m) { v.scene.remove(m); }); b.rub.geometry.dispose(); delete S.bikes[p]; } });
    v.prune(keep);

    objets(v, w, s.O, S.orbs, function () { var g = new T.Group(), m = new T.Mesh(w.og, w.om), h = new T.Mesh(w.hg, w.hm); h.rotation.x = -Math.PI / 2; h.position.y = 0.045; g.add(m); g.add(h); g.m = m; return g; }, 0.55, t);
    objets(v, w, s.B, S.bons, function (o) {
      var g = new T.Group(), m = new T.Mesh(new T.BoxGeometry(0.72, 0.72, 0.72), new T.MeshLambertMaterial({ color: new T.Color(B_COL[o[3]]) })), e = new T.Mesh(new T.TorusGeometry(0.72, 0.07, 6, 30), neon(T, '#FFFFFF')); e.rotation.x = Math.PI / 2; e.position.y = 0.06;
      var l = v.label(C().BONUS[o[3]].n, { size: 0.5, color: '#FFFFFF' }); l.position.y = 1.65; g.add(m); g.add(e); g.add(l); g.m = m; return g;
    }, 0.75, t);
    S.mt -= dt; if (S.mt <= 0) { S.mt = 0.1; carte(s); }
  }
  function objets(v, w, L, D, faire, h, t) {
    var k = {}; L.forEach(function (o) { k[o[0]] = 1; var g = D[o[0]]; if (!g) { g = D[o[0]] = faire(o); g.position.set(o[1], 0, o[2]); g.n = 0; v.add(g); } g.n = Math.min(1, g.n + 0.08); g.scale.setScalar(g.n); g.m.position.y = h + Math.sin(t * 3 + o[0]) * 0.12; g.m.rotation.y = t * 2 + o[0]; });
    Object.keys(D).forEach(function (i) { if (!k[i]) { v.scene.remove(D[i]); delete D[i]; } });
  }
  function carte(s) { // mini-carte : traînées et motos
    var g = S.g, R = s.R0, k = 84 / R, f = function (a) { return 88 + a * k; }, L = LOOK[s.map]; g.clearRect(0, 0, 176, 176);
    g.fillStyle = 'rgba(18,11,51,.82)'; g.beginPath(); g.arc(88, 88, 86, 0, 7); g.fill(); g.strokeStyle = L[2]; g.lineWidth = 4; g.beginPath(); g.arc(88, 88, s.R * k, 0, 7); g.stroke();
    var M = C().PISTES[s.map]; if (M.trou) { g.fillStyle = L[2]; g.beginPath(); g.arc(88, 88, M.trou * R * k, 0, 7); g.fill(); }
    s.P.forEach(function (e) { var tr = S.tr[e[0]]; if (!tr) return; g.strokeStyle = couleur(e[0]); g.lineWidth = 3.5; g.beginPath(); var on = false; for (var i = tr.s; i < tr.n; i++) { var p = tr.p[i]; if (!p) { on = false; continue; } if (on && !p[2]) g.lineTo(f(p[0]), f(p[1])); else g.moveTo(f(p[0]), f(p[1])); on = true; } g.stroke(); });
    s.O.forEach(function (o) { g.fillStyle = '#FFF27A'; g.fillRect(f(o[1]) - 3, f(o[2]) - 3, 6, 6); }); s.B.forEach(function (o) { g.fillStyle = '#FFFFFF'; g.fillRect(f(o[1]) - 5, f(o[2]) - 5, 10, 10); });
    s.P.forEach(function (e) { if (!e[5]) return; var me = e[0] === S.ctx.me; g.fillStyle = couleur(e[0]); g.strokeStyle = me ? '#FFFFFF' : INK; g.lineWidth = me ? 5 : 3; g.beginPath(); g.arc(f(e[1]), f(e[2]), me ? 9 : 7, 0, 7); g.fill(); g.stroke(); });
  }

  /* ------------------------------ à chaque message ------------------------------ */
  function nom(p) { return p === S.ctx.me && !S.ctx.spectating ? 'Toi' : (S.ctx.player(p) || { name: '?' }).name; }
  function ligne(html) { var f = $('.mf-feed'), d = document.createElement('div'); d.innerHTML = html; f.appendChild(d); while (f.children.length > 3) f.firstChild.remove(); setTimeout(function () { d.remove(); }, 2600); }
  function evenement(e) {
    var v = S.world && S.world.v, k = e[1], x = e[2], z = e[3], p = e[4], X = S.ctx, me = p === X.me && !X.spectating, col = couleur(p), par, n;
    if (k === 'ko' || k === 'aie') {
      var o = S.by[p], a = o ? o[4] : 0; S.fly[p] = { x: x, z: z, a: a, vx: Math.sin(a) * 4, vz: Math.cos(a) * 4, t: 0 };
      if (v) { v.burst(x, 0.5, z, { color: [col, '#FFFFFF'], count: 26, speed: 6, size: 0.17 }); if (me) v.shake(0.6); }
      if (k === 'ko') {
        n = e[5].split(':'); par = n[0]; ligne(X.avatar(par, 22) + '<b>a piégé</b>' + X.avatar(p, 22)); if (v) v.popText(x, 1.6, z, '+' + n[1], couleur(par));
        if (par === X.me && !X.spectating) { X.sfx('win'); X.vibrate([20, 30, 50]); S.hud.big('Piégé ! +' + n[1], 900, 'go'); }
      }
      if (me) { X.sfx('bad'); X.vibrate([90, 40, 120]); S.hud.big(k === 'ko' ? 'Piégé par ' + nom(par) : 'Dans le trou !', 1200, 'small'); } else if (k === 'aie') X.sfx('whoosh');
    } else if (k === 'orbe') { if (v) v.burst(x, 0.5, z, { color: ['#FFF27A', '#FFFFFF'], count: 8, speed: 3, size: 0.1 }); if (me) { X.sfx('ding'); if (v) v.popText(x, 1.4, z, '+' + e[5], '#FFF27A', { size: 0.8 }); } }
    else if (k === 'frole') { if (S.bikes[p]) S.bikes[p].vite = 0.6; if (me) { X.sfx('turn'); X.vibrate(18); if (v) v.popText(x, 1.5, z, 'Frôlé !', '#3DF5FF', { size: 0.85 }); } }
    else if (k === 'bonus') { if (v) v.burst(x, 0.7, z, { color: [B_COL[e[5]], '#FFFFFF'], count: 18, speed: 5, size: 0.14 }); if (me) { X.sfx('fanfare'); S.hud.big(C().BONUS[e[5]].n + ' !', 1000, 'small'); } else if (e[5] === 'gomme') S.hud.note(nom(p) + ' a tout effacé', 1500); }
    else if (k === 'saut' || k === 'hop') { if (me) X.sfx('whoosh'); if (k === 'hop' && S.world) S.world.ram.forEach(function (r) { if (Math.abs(r.g.position.x - x) + Math.abs(r.g.position.z - z) < 2) r.k = 1; }); }
    else if (k === 'pose') { if (v) { v.dust(x, 0.1, z, { count: 5, color: '#FFFFFF' }); v.squash(p); } }
    else if (k === 'plot') { if (S.world && S.world.plo[e[5]]) S.world.plo[e[5]].k = 1; if (me) { X.sfx('tap'); X.vibrate(15); } }
    else if (k === 'port') { if (v) v.burst(x, 0.4, z, { color: ['#3DF5FF', '#FFFFFF'], count: 12, speed: 4, size: 0.11 }); if (me) X.sfx('go'); }
  }
  function tableau(s) { return s.S.slice().sort(function (a, b) { return a[1] - b[1]; }); }
  function stat(e) { return e[3] + (e[3] > 1 ? ' piégés' : ' piégé') + ' · ' + e[4] + (e[4] > 1 ? ' chutes' : ' chute'); }
  function render(s, ctx) {
    if (!S) return; S.ctx = ctx; var pv = S.snap, neuf = !pv || pv.ph !== s.ph || pv.rd !== s.rd; S.snap = s;
    if (!pv || pv.rd !== s.rd) { S.tr = {}; S.fly = {}; S.R = s.R; S.cam = null; }
    if (S.map !== s.map) monde(s.map); else if (pv && pv.rd !== s.rd) S.ip.reset();
    var m = {}; S.by = {};
    s.P.forEach(function (e, i) {
      S.by[e[0]] = e; m[e[0]] = { x: e[1], z: e[2], y: e[3], a: e[4], q: e[9] };
      var t = S.tr[e[0]] || (S.tr[e[0]] = { p: {}, s: 0, n: 0 }), d = s.tr[i], L = C().decode(d[2]), k; t.s = d[0]; t.n = d[1];
      L.forEach(function (p, j) { t.p[d[1] - L.length + j] = p; });
      if (s.fu && s.fu[0] === i) { var F = C().decode(s.fu[1]); F.forEach(function (p, j) { t.p[d[1] - F.length + j] = p; }); for (k in t.p) if (+k < t.s) delete t.p[k]; }
    });
    S.ip.push(s.T, m);
    var der = s.ev.length ? s.ev[s.ev.length - 1][0] : 0; if (S.lastEv !== null) s.ev.forEach(function (e) { if (e[0] > S.lastEv) evenement(e); }); S.lastEv = der;
    var X = ctx, me = S.by[X.me];
    S.hud.timer(s.left); if (s.ph === 'pres') S.hud.countdown(Math.min(3, s.cd)); else if (neuf && s.ph === 'run') S.hud.countdown(0);
    S.hud.scores(s.P.map(function (e) { return { pid: e[0], v: e[8], out: !e[5] }; }));
    S.ctl.enable(s.ph === 'run' && !!me && me[5] > 0 && !X.spectating); if (me) S.ctl.cooldown('saut', me[7]);
    var pw = $('.mf-pw'), k2 = me && me[6] || ''; if (pw._k !== k2) { pw._k = k2; pw.classList.toggle('hide', !k2); if (k2) { pw.querySelector('i').innerHTML = IC[k2]; pw.querySelector('b').textContent = C().BONUS[k2].n; } }
    $('.mf-x2').classList.toggle('hide', !s.x2);
    if (s.x2 && pv && !pv.x2) { S.hud.big('Points doublés !', 1500, 'small'); X.sfx('alert'); }
    if (neuf) {
      var ca = $('.mf-card'), it = $('.mf-inter'), M = C().PISTES[s.map]; ca.classList.toggle('hide', s.ph !== 'pres'); it.classList.toggle('hide', s.ph !== 'inter'); $('.mf-map').classList.toggle('hide', s.ph !== 'run');
      if (s.ph === 'pres') { ca.children[0].textContent = 'Manche ' + s.rd + ' sur ' + s.N; ca.children[1].textContent = M.n; ca.children[2].textContent = M.d; }
      if (s.ph === 'run') X.sfx('go');
      if (s.ph === 'inter') {
        it.firstChild.textContent = 'Après la manche ' + s.rd; X.sfx('ding');
        it.lastChild.innerHTML = tableau(s).map(function (e) { return '<div class="p3-row' + (e[0] === X.me ? ' me' : '') + '"><span class="k">' + (e[1] + 1) + '</span>' + X.avatar(e[0], 28) + '<span class="n">' + esc(nom(e[0])) + ' <em>' + stat(e) + '</em></span><b>' + e[2] + '</b></div>'; }).join('');
      }
      if (s.ph === 'fin') {
        var L2 = tableau(s); S.top = L2.length ? L2[0][0] : null; S.hud.end(L2.length > 1 && L2[1][1] === L2[0][1] ? 'Égalité en tête !' : S.top ? (S.top === X.me && !X.spectating ? 'Tu gagnes !' : nom(S.top) + ' gagne !') : 'Terminé', L2.map(function (e) { return { pid: e[0], v: e[2], sub: stat(e) }; }));
        X.sfx('fanfare'); if (S.world) S.world.v.confetti(0, 3, 0, { count: 60 });
      }
    }
  }
  function unmount() { if (!S) return; if (S.h) S.h.dispose(); S.ctl.dispose(); S.hud.dispose(); S.el.innerHTML = ''; S = null; }

  global.MotosView = { mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
