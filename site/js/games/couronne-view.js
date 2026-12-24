/* La Couronne — affichage (three.js via Party3D). Rien n'est exécuté au chargement.
 * Quatre arènes en relief aux couleurs du thème, couronne géante qui grossit, projecteur, flèche vers la couronne. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', OR = '#FFC928', S = null;
  function C() { return global.CouronneCore; }
  function P3() { return global.Party3D; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var K = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function sv(x) { return '<svg viewBox="0 0 48 48" aria-hidden="true">' + x + '</svg>'; }
  var IC = {
    roi: sv('<path d="M7 37 L4 13 L15 23 L24 8 L33 23 L44 13 L41 37 Z" fill="#FFC928" ' + K + '/><path d="M8 37 H40" ' + K + '/><circle cx="24" cy="29" r="3.5" fill="#FF4F6D"/>'),
    bottes: sv('<path d="M15 6 H29 V26 L42 32 V41 H15 Z" fill="#3A86FF" ' + K + '/><path d="M15 13 H29" ' + K + '/><path d="M3 18 H10 M2 27 H10 M4 36 H10" ' + K + '/>'),
    ressort: sv('<path d="M12 42 L36 36 L12 29 L36 22 L12 15" fill="none" stroke="#1E1A3A" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 42 L36 36 L12 29 L36 22 L12 15" fill="none" stroke="#2EE6A8" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 9 H40" ' + K + '/>'),
    colle: sv('<path d="M6 34 C2 24 14 24 15 15 C16 5 32 5 33 15 C34 24 46 24 42 34 C39 43 9 43 6 34 Z" fill="#C06BFF" ' + K + '/><circle cx="19" cy="28" r="3" fill="#fff"/><circle cx="29" cy="33" r="2" fill="#fff"/>')
  };
  var B_COL = { bottes: '#2F6FE0', ressort: '#14A878', colle: '#9B45E0' };

  /* ------------------------------ montage ------------------------------ */
  function mount(el, ctx) {
    S = { el: el, ctx: ctx, ip: P3().interp({ delay: 0.1, jump: 3 }), snap: null, by: {}, lastEv: null, bons: {}, map: '', world: null, t: null };
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'act', label: 'Bond' }], onButton: function (id, d) {
      var me = S && S.snap && S.by[ctx.me]; if (!d || !me || S.snap.ph !== 'run' || ctx.spectating) return;
      if (me[6] > 0) ctx.sfx('error'); else ctx.vibrate(12);
    } });
    var x = document.createElement('div'); x.className = 'kc';
    x.innerHTML = '<div class="kc-ban hide"><i>' + IC.roi + '</i><span></span><u><s></s></u></div><div class="kc-pw hide"><i></i><b></b></div><div class="kc-x2 hide">Points doublés</div>' +
      '<div class="kc-card hide"><small></small><h3></h3><p></p></div><div class="kc-inter hide"><h4></h4><div></div></div>';
    el.appendChild(x); S.x = x;
  }
  function $(c) { return S.x.querySelector(c); }
  function monde(id, k) { // (re)construit la scène quand l'arène change
    if (S.h) S.h.dispose();
    S.map = id; S.world = null; S.bons = {}; S.cam = null; S.ip.reset(); S.t = C().terrain(id, k);
    var h = S.h = P3().create(S.el, S.ctx, { frame: frame, fog: [34, 110] });
    h.then(function (v) { if (v && S && S.h === h) decor(v, S.t); });
  }

  /* ------------------------------ décor ------------------------------ */
  function plein(T, col, o) { return new T.MeshBasicMaterial(Object.assign({ color: new T.Color(col) }, o || {})); }
  function creneaux(M, v, x, z, w, d, y, col, cote) { // dents tout autour d'un rectangle
    var n = Math.max(1, Math.round(w / 0.9)), m = Math.max(1, Math.round(d / 0.9)), i;
    for (i = 0; i <= n; i++) [-1, 1].forEach(function (s) { M.add(v.geo.box, v.m4(x - w / 2 + i * w / n, y + 0.12, z + s * d / 2, 0.42, 0.26, 0.34), col, cote); });
    for (i = 1; i < m; i++) [-1, 1].forEach(function (s) { M.add(v.geo.box, v.m4(x + s * w / 2, y + 0.12, z - d / 2 + i * d / m, 0.34, 0.26, 0.42), col, cote); });
  }
  var PIERRE = '#857CA6', PIERRE2 = '#5F577F', TAPIS = '#C22B4E', FEUIL = '#2F8A46', FEUIL2 = '#1F6234';
  var BOITE = {
    estrade: function (M, v, x, z, w, d, h) { M.add(v.geo.box, v.m4(x, h / 2, z, w, h, d), PIERRE, PIERRE2); M.add(v.geo.box, v.m4(x, h - 0.06, z, w + 0.1, 0.1, d + 0.1), '#D9A521', '#B07F12'); M.add(v.geo.box, v.m4(x, h + 0.005, z, w - 0.3, 0.02, d - 0.3), PIERRE); M.add(v.geo.box, v.m4(x, h + 0.015, z, w, 0.02, 1.5), TAPIS); M.add(v.geo.cyl24, v.m4(x, h + 0.02, z, 1.15, 0.02, 1.15), '#D9A521'); M.add(v.geo.cyl24, v.m4(x, h + 0.03, z, 0.95, 0.02, 0.95), '#8E1F45'); },
    marche: function (M, v, x, z, w, d, h) { M.add(v.geo.box, v.m4(x, h / 2, z, w, h, d), PIERRE, PIERRE2); M.add(v.geo.box, v.m4(x, h + 0.01, z, w, 0.02, 1.5), TAPIS); },
    tour: function (M, v, x, z, w, d, h) { M.add(v.geo.box, v.m4(x, h / 2, z, w, h, d), PIERRE, PIERRE2); M.add(v.geo.box, v.m4(x, h, z, w + 0.2, 0.16, d + 0.2), P3().shade(PIERRE, 0.12), PIERRE2); creneaux(M, v, x, z, w, d, h + 0.05, P3().shade(PIERRE, 0.12), PIERRE2);
      [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(function (q) { M.add(v.geo.box, v.m4(x + q[0] * w / 2, h * 0.55, z + q[1] * d / 2, q[0] ? 0.04 : 0.24, 0.55, q[1] ? 0.04 : 0.24), INK); });
      M.add(v.geo.cyl6, v.m4(x, h + 0.9, z, 0.05, 1.7, 0.05), '#5A4632'); M.add(v.geo.box, v.m4(x + 0.42, h + 1.45, z, 0.78, 0.46, 0.05), x * z > 0 ? '#D63A5E' : '#3A6FE0'); },
    muret: function (M, v, x, z, w, d, h) { M.add(v.geo.box, v.m4(x, h / 2, z, w, h, d), PIERRE, PIERRE2); M.add(v.geo.box, v.m4(x, h - 0.05, z, w + 0.12, 0.12, d + 0.12), P3().shade(PIERRE, 0.15), P3().shade(PIERRE2, 0.12)); },
    haie: function (M, v, x, z, w, d, h) { M.add(v.geo.box, v.m4(x, h / 2, z, w, h, d), FEUIL, FEUIL2); var R = P3().rng(Math.round(Math.abs(x * 31 + z * 17)) + 3), n = Math.round(w * d * 4), c = ['#FF6FA3', '#F4F0E0', '#FFC928']; for (var i = 0; i < n; i++) { var a = R() * 4 | 0, u = R() - 0.5, px = a < 2 ? x + u * w : x + (a === 2 ? -1 : 1) * w / 2, pz = a < 2 ? z + (a ? -1 : 1) * d / 2 : z + u * d, py = 0.15 + R() * (h - 0.25); M.add(v.geo.ico, v.m4(px, py, pz, 0.24, 0.22, 0.24, R() * 3), R() < 0.3 ? c[i % 3] : FEUIL, FEUIL2); } },
    arbre: function (M, v, x, z, w, d, h) { M.add(v.geo.box, v.m4(x, 0.35, z, w, 0.7, d), '#B0623A', '#8A4526'); M.add(v.geo.box, v.m4(x, 0.7, z, w + 0.12, 0.12, d + 0.12), '#C97A4C', '#8A4526'); M.add(v.geo.cyl6, v.m4(x, 1.1, z, 0.14, 0.9, 0.14), '#6B4423'); M.add(v.geo.ico1, v.m4(x, 1.8, z, 1.5, 1.4, 1.5), FEUIL, FEUIL2); M.add(v.geo.ico1, v.m4(x, 2.8, z, 0.95, 0.9, 0.95), P3().shade(FEUIL, 0.1), FEUIL2); },
    fontaine: function (M, v, x, z, w, d, h) { M.add(v.geo.box, v.m4(x, 0.35, z, w, 0.7, d), PIERRE, PIERRE2); M.add(v.geo.box, v.m4(x, 0.71, z, w - 0.35, 0.03, d - 0.35), '#2E9BD6'); M.add(v.geo.cyl10, v.m4(x, 1.1, z, 0.22, 1.2, 0.22), PIERRE, PIERRE2); M.add(v.geo.cyl24, v.m4(x, 1.62, z, 0.72, 0.16, 0.72), PIERRE, PIERRE2); M.add(v.geo.cyl24, v.m4(x, 1.71, z, 0.62, 0.03, 0.62), '#2E9BD6'); M.add(v.geo.cyl10, v.m4(x, 1.95, z, 0.1, 0.5, 0.1), PIERRE, PIERRE2); M.add(v.geo.sph, v.m4(x, 2.3, z, 0.4), '#D9A521'); },
    mat: function (M, v, x, z, w, d, h) { for (var i = 0; i < 8; i++) M.add(v.geo.cyl10, v.m4(x, 0.2 + i * 0.4, z, w * 0.42, 0.4, d * 0.42), i % 2 ? '#F1E4D0' : '#D63A5E'); M.add(v.geo.cyl24, v.m4(x, 0.12, z, w * 0.62, 0.24, d * 0.62), '#D9A521', '#B07F12'); M.add(v.geo.cone8, v.m4(x, 3.7, z, 2.6, 0.9, 2.6), '#D63A5E', '#A32246'); M.add(v.geo.sph, v.m4(x, 4.25, z, 0.35), '#D9A521'); }
  };
  function decor(v, t) {
    var T = v.THREE, w = S.world = { v: v, ram: [], ondes: [], col: {} }, P = v.palette, M = v.merger(), i, neige = v.theme && v.theme.id === 'noel', SA = neige ? '#AFC4E2' : P.ground, SB = neige ? '#9DB5D8' : P3().mix(P.ground, P.ground2, 0.32); // la neige du thème serait surexposée
    if (t.sol) { // îles et ponts
      v.ground({ w: t.sol[0][2] * 2, d: t.sol[0][3] * 2, tile: 1.4, seaY: -16, color: SA, color2: SB });
      t.sol.forEach(function (q, n) {
        if (!n) return; var pont = Math.min(q[2], q[3]) < 1.2, nx = Math.max(1, Math.round(q[2] * 2 / (pont && q[2] < q[3] ? 9 : pont ? 0.55 : 1.4))), nz = Math.max(1, Math.round(q[3] * 2 / (pont && q[3] < q[2] ? 9 : pont ? 0.55 : 1.4))), y = pont ? -0.02 : 0, c1 = pont ? '#A8703F' : SA, c2 = pont ? '#8D5A30' : SB, c3 = pont ? '#5E3A1E' : P3().shade(P.ground2, -0.12);
        for (var a = 0; a < nx; a++) for (var b = 0; b < nz; b++) M.add(v.geo.box, v.m4(q[0] - q[2] + (a + 0.5) * q[2] * 2 / nx, y - (pont ? 0.1 : 0.4), q[1] - q[3] + (b + 0.5) * q[3] * 2 / nz, q[2] * 2 / nx - (pont ? 0.05 : 0), pont ? 0.2 : 0.8, q[3] * 2 / nz - (pont ? 0.05 : 0)), (a + b) % 2 ? c1 : c2, c3);
        if (!pont) { M.add(v.geo.cone6, v.m4(q[0], -2.6, q[1], q[2] * 1.05, 3.8, q[3] * 1.15, Math.PI, 0.5, 0), P3().shade(P.ground2, -0.38)); }
      });
    } else {
      v.ground({ w: t.X * 2, d: t.Z * 2, tile: 1.8, color: SA, color2: SB });
      var bx = t.X + 0.28, bz = t.Z + 0.28; // enceinte basse
      [-1, 1].forEach(function (s) { M.add(v.geo.box, v.m4(0, 0.2, s * bz, bx * 2 + 0.5, 0.5, 0.5), PIERRE, PIERRE2); M.add(v.geo.box, v.m4(s * bx, 0.2, 0, 0.5, 0.5, bz * 2), PIERRE, PIERRE2); });
      creneaux(M, v, 0, 0, bx * 2, bz * 2, 0.45, P3().shade(PIERRE, 0.12), PIERRE2);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { M.add(v.geo.cyl10, v.m4(q[0] * bx, 0.6, q[1] * bz, 0.75, 1.9, 0.75), PIERRE, PIERRE2); M.add(v.geo.cone8, v.m4(q[0] * bx, 2.15, q[1] * bz, 1.9, 1.3, 1.9), '#4A5FD0', '#35459E'); });
    }
    t.b.forEach(function (q) { BOITE[q[5]](M, v, q[0], q[1], q[2] * 2, q[3] * 2, q[4]); });
    v.add(M.mesh());
    if (t.disque) { // plateau tournant peint
      var tx = v.canvasTex(512, 512, function (g) {
        var c = 256, col = ['#C9506B', '#E5C98F', '#4E7FC4', '#E5C98F']; for (var k = 0; k < 16; k++) { g.fillStyle = col[k % 4]; g.beginPath(); g.moveTo(c, c); g.arc(c, c, 254, k * Math.PI / 8, (k + 1) * Math.PI / 8); g.fill(); }
        g.strokeStyle = '#D9A521'; g.lineWidth = 16; g.beginPath(); g.arc(c, c, 246, 0, 7); g.stroke(); g.lineWidth = 8; g.beginPath(); g.arc(c, c, 140, 0, 7); g.stroke();
      });
      w.disque = new T.Mesh(new T.CircleGeometry(t.disque[0], 56).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: tx })); w.disque.position.y = 0.03; v.add(w.disque);
      var bd = v.merger(); for (i = 0; i < 20; i++) { var an = i / 20 * Math.PI * 2; bd.add(v.geo.sph, v.m4(Math.sin(an) * t.disque[0], 0.06, Math.cos(an) * t.disque[0], 0.22), i % 2 ? '#FFE9A0' : '#D63A5E'); } w.disque.add(bd.mesh());
    }
    t.r.forEach(function (q) {
      var g = new T.Group(), b = new T.Mesh(new T.CylinderGeometry(0.68, 0.85, 0.16, 24), v.mat('#C22B4E')), a = new T.Mesh(new T.CylinderGeometry(0.56, 0.56, 0.12, 24), v.mat('#E0A81E')), f = new T.Mesh(new T.ConeGeometry(0.26, 0.3, 4), v.mat('#F4F0E0'));
      b.position.y = 0.08; a.position.y = 0.22; f.position.y = 0.44; g.add(b); g.add(a); g.add(f); g.position.set(q[0], 0, q[1]); v.add(g); w.ram.push({ g: g, a: a, f: f, k: 0 });
    });
    v.decorRing(t.Z + 1.5, 30, { far: true, spread: 9, skip: function (x, z) { return Math.abs(x) < t.X + 2.8 && Math.abs(z) < t.Z + 2.8; } });
    // projecteur
    var R = C().LUM_R; w.lum = new T.Group(); w.ld = new T.Mesh(new T.CircleGeometry(R, 40).rotateX(-Math.PI / 2), plein(T, '#FFE27A', { transparent: true, opacity: 0.4, depthWrite: false })); w.ld.position.y = 0.05;
    w.lr = new T.Mesh(new T.TorusGeometry(R, 0.07, 6, 48).rotateX(Math.PI / 2), plein(T, OR)); w.lr.position.y = 0.07;
    var co = new T.Mesh(new T.CylinderGeometry(R * 0.35, R, 11, 32, 1, true), plein(T, '#FFF0A8', { transparent: true, opacity: 0.13, depthWrite: false, side: T.DoubleSide, fog: false })); co.position.y = 5.5;
    w.lum.add(w.ld); w.lum.add(w.lr); w.lum.add(co); w.lum.visible = false; v.add(w.lum);
    couronne(v, w);
    // sous les pieds : roi, portée de l'onde, flèche vers la couronne
    w.halo = new T.Mesh(new T.RingGeometry(0.5, 0.72, 32).rotateX(-Math.PI / 2), plein(T, OR, { transparent: true, opacity: 0.85, depthWrite: false })); v.add(w.halo);
    w.port = new T.Mesh(new T.RingGeometry(C().ONDE_R - 0.07, C().ONDE_R, 56).rotateX(-Math.PI / 2), plein(T, '#FFFFFF', { transparent: true, opacity: 0.5, depthWrite: false })); v.add(w.port);
    w.bulle = new T.Mesh(new T.SphereGeometry(0.85, 20, 14), plein(T, '#FFF3B8', { transparent: true, opacity: 0.35, depthWrite: false })); v.add(w.bulle);
    var fl = new T.Shape(); fl.moveTo(0, 0.55); fl.lineTo(0.42, -0.2); fl.lineTo(0, 0); fl.lineTo(-0.42, -0.2); fl.closePath();
    w.fleche = new T.Group(); [[INK, 1.4, 0], [OR, 1, 0.01]].forEach(function (q) { var m = new T.Mesh(new T.ShapeGeometry(fl).rotateX(Math.PI / 2), plein(T, q[0], { side: T.DoubleSide, depthTest: false, transparent: true })); m.scale.setScalar(q[1]); m.position.y = q[2]; m.position.z = q[1] > 1 ? -0.06 : 0; m.renderOrder = 8 + q[2] * 100; w.fleche.add(m); }); v.add(w.fleche);
    w.sens = null;
  }
  function couronne(v, w) {
    var T = v.THREE, g = new T.Group(), or = new T.MeshLambertMaterial({ color: new T.Color('#F0AE12'), emissive: new T.Color('#7A4A00'), side: T.DoubleSide }), M = v.merger(), i;
    g.add(new T.Mesh(new T.CylinderGeometry(0.34, 0.3, 0.2, 20, 1, true), or));
    var pic = new T.ConeGeometry(0.105, 0.3, 4), boule = new T.SphereGeometry(0.055, 10, 8), tore = new T.TorusGeometry(0.305, 0.035, 6, 24).rotateX(Math.PI / 2), t0 = new T.Mesh(tore, or); t0.position.y = -0.09; g.add(t0);
    for (i = 0; i < 6; i++) { var a = i / 6 * Math.PI * 2, p = new T.Mesh(pic, or), b = new T.Mesh(boule, or); p.position.set(Math.sin(a) * 0.33, 0.23, Math.cos(a) * 0.33); p.rotation.y = a; b.position.set(Math.sin(a) * 0.33, 0.4, Math.cos(a) * 0.33); g.add(p); g.add(b); M.add(v.geo.octa, v.m4(Math.sin(a) * 0.335, 0.01, Math.cos(a) * 0.335, 0.13, 0.15, 0.1, 0, a, 0), ['#E0284F', '#2F6FE0', '#14A878'][i % 3]); }
    g.add(M.mesh()); g.add(new T.Mesh(new T.SphereGeometry(0.29, 16, 8, 0, 7, 0, 1.5), v.mat('#A3224C')));
    v.add(g); w.cr = g;
    w.rai = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 16, 14, 1, true), plein(T, '#FFD84D', { transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: T.DoubleSide })); v.add(w.rai);
  }
  // la caméra me suit en se décalant un peu vers la couronne, sans trop sortir de l'arène
  function cible() {
    var me = S.ip.get(S.ctx.me), s = S.snap, t = S.t; if (!me || !t || !s) return S.cam;
    if ((S.by[S.ctx.me] || [])[5] === 0) return S.cam;
    var c = S.world && S.world.cr ? S.world.cr.position : { x: s.C[1], z: s.C[2] }, dx = c.x - me.x, dz = c.z - me.z, d = Math.sqrt(dx * dx + dz * dz), k = d > 0.1 ? Math.min(2.2, d * 0.3) / d : 0;
    S.cam = S.cam || { x: 0, z: 0 }; var bx = S.world && S.world.sens === false ? t.X - 5.5 : t.X - 2.8, bz = t.Z - 2; S.cam.x = P3().clamp(me.x + dx * k, -bx, bx); S.cam.z = P3().clamp(me.z + dz * k, -bz, bz); return S.cam;
  }

  /* ------------------------------ chaque image ------------------------------ */
  function frame(dt, v) {
    var w = S && S.world, s = S && S.snap; if (!w || !s || w.v !== v) return;
    var T = v.THREE, t = v.time, keep = {}, tr = S.t, moi = S.ctx.me, c = s.C;
    if (w.sens !== v.portrait) { w.sens = v.portrait; v.arenaCam(0, 0, S.by[moi] ? (v.portrait ? 5.5 : 6) : tr.X, { tilt: 56, top: 0.12, bottom: 0.12, follow: cible, followAmt: 1, lerp: 6 }); }
    if (w.disque) w.disque.rotation.y = S.ip.now() * tr.disque[1];
    w.ram.forEach(function (r) { r.k = Math.max(0, r.k - dt * 3); r.a.position.y = 0.22 + r.k * 0.5; r.f.position.y = 0.46 + Math.sin(t * 5) * 0.06 + r.k * 0.6; });
    s.P.forEach(function (e) {
      var pid = e[0], o = S.ip.get(pid), st = e[5], roi = c[0] === pid; keep[pid] = 1; if (!o) return;
      var av = v.animAvatar(pid, { x: o.x, z: o.z, y: o.y, a: o.a, air: st === 2 || st === 3, dash: st === 3, stun: st === 4, hide: !st, scale: roi ? 1.12 : 1, groundY: C().sol(tr, o.x, o.z), win: s.ph === 'fin' && S.top === pid }, dt);
      if (av.tag) av.tag.visible = !roi; if (av.marker) av.marker.visible = !roi;
      var g = w.col[pid]; if (e[9] && !g) { g = w.col[pid] = new T.Mesh(w.cg || (w.cg = new T.CircleGeometry(0.62, 12).rotateX(-Math.PI / 2)), v.mat('#9B45E0')); v.add(g); } if (g) { g.visible = !!e[9] && st > 0; g.position.set(o.x, Math.max(0, o.y) + 0.05, o.z); }
      if (e[8] === 'bottes' && av.sp > 2 && Math.random() < 0.3) v.dust(o.x, o.y, o.z, { count: 1, color: '#7FB0FF', size: 0.3 });
    });
    v.prune(keep); Object.keys(w.col).forEach(function (p) { if (!keep[p]) { v.scene.remove(w.col[p]); delete w.col[p]; } });
    // couronne : sur la tête du roi, ou flottante ; elle vole d'une tête à l'autre
    var r = c[0] && S.ip.get(c[0]), cx = r ? r.x : c[1], cz = r ? r.z : c[2], cy = r ? r.y + 1.2 + c[4] * 0.12 : c[3] + 0.75 + Math.sin(t * 3) * 0.12, k = Math.min(1, dt * (S.vole > 0 ? 9 : 30)), cr = w.cr, ech = r ? 1 + c[4] * 0.95 : 1.5; S.vole = Math.max(0, (S.vole || 0) - dt);
    if (!w.pose) { w.pose = 1; k = 1; }
    cr.position.x += (cx - cr.position.x) * k; cr.position.y += (cy + (S.vole > 0 ? S.vole * 2.4 : 0) - cr.position.y) * k; cr.position.z += (cz - cr.position.z) * k;
    w.ech = (w.ech || 1.5) + (ech - (w.ech || 1.5)) * Math.min(1, dt * 6); cr.scale.setScalar(w.ech); cr.rotation.y = r ? r.a : t * 1.6; cr.rotation.z = r ? Math.sin(t * 7) * 0.05 * (1 + c[4]) : 0;
    w.rai.position.set(cr.position.x, cr.position.y + 8.4, cr.position.z); w.rai.visible = c[0] !== moi || S.ctx.spectating; w.rai.material.opacity = 0.24 + Math.sin(t * 5) * 0.06;
    var y0 = r ? Math.max(0, C().sol(tr, cx, cz)) : c[3]; w.halo.position.set(cx, y0 + 0.06, cz); w.halo.scale.setScalar(1.1 + Math.sin(t * 6) * 0.08); w.halo.visible = !r || r.y > -0.2;
    w.bulle.visible = !!r && !!c[5]; if (r) w.bulle.position.set(r.x, r.y + 0.65, r.z); w.bulle.material.opacity = 0.28 + Math.sin(t * 20) * 0.1;
    var me = S.by[moi], mo = me && S.ip.get(moi), jeu = s.ph === 'run' && mo && me[5] > 0;
    w.port.visible = !!jeu && c[0] === moi && me[6] <= 0; if (mo) w.port.position.set(mo.x, y0 + 0.07, mo.z);
    var dx = cr.position.x - (mo ? mo.x : 0), dz = cr.position.z - (mo ? mo.z : 0), d = Math.sqrt(dx * dx + dz * dz);
    w.fleche.visible = !!jeu && c[0] !== moi && d > 2.4; if (w.fleche.visible) { var a = Math.atan2(dx, dz); w.fleche.position.set(mo.x + Math.sin(a) * (1.25 + Math.sin(t * 7) * 0.1), Math.max(0, mo.y) + 0.1, mo.z + Math.cos(a) * (1.25 + Math.sin(t * 7) * 0.1)); w.fleche.rotation.y = a; }
    // projecteur : glisse jusqu'à sa nouvelle place, clignote avant de partir
    var L = s.L, ly = Math.max(0, C().sol(tr, L[0], L[1])), kl = w.lum.visible ? Math.min(1, dt * 3.5) : 1; w.lum.visible = s.ph === 'run' || s.ph === 'pres'; w.lum.position.x += (L[0] - w.lum.position.x) * kl; w.lum.position.z += (L[1] - w.lum.position.z) * kl; w.lum.position.y += (ly - w.lum.position.y) * kl;
    w.ld.material.opacity = L[2] <= 3 ? 0.25 + 0.2 * Math.sin(t * 14) : c[6] ? 0.55 + 0.12 * Math.sin(t * 9) : 0.38;
    for (var i = w.ondes.length - 1; i >= 0; i--) { var q = w.ondes[i]; q.t += dt * 2.6; if (q.t >= 1) { v.scene.remove(q.m); q.m.material.dispose(); w.ondes.splice(i, 1); } else { q.m.scale.set(0.3 + q.t * C().ONDE_R, 0.3 + q.t * C().ONDE_R, 1.4); q.m.material.opacity = 1 - q.t; } }
    objets(v, s.B, t);
  }
  function objets(v, L, t) {
    var T = v.THREE, k = {}, D = S.bons;
    L.forEach(function (o) {
      k[o[0]] = 1; var g = D[o[0]];
      if (!g) {
        g = D[o[0]] = new T.Group(); var m = g.m = new T.Mesh(v.geo.box, v.mat(B_COL[o[3]])), e = new T.Mesh(new T.TorusGeometry(0.62, 0.06, 6, 28).rotateX(Math.PI / 2), plein(T, '#FFFFFF')); m.scale.setScalar(0.62); e.position.y = 0.06;
        var l = v.label(C().BONUS[o[3]].n, { size: 0.48, color: '#FFFFFF' }); l.position.y = 1.5; g.add(m); g.add(e); g.add(l); g.position.set(o[1], 0, o[2]); g.n = 0; v.add(g);
      }
      g.n = Math.min(1, g.n + 0.08); g.scale.setScalar(g.n); g.m.position.y = 0.65 + Math.sin(t * 3 + o[0]) * 0.1; g.m.rotation.y = t * 2 + o[0];
    });
    Object.keys(D).forEach(function (i) { if (!k[i]) { v.scene.remove(D[i]); delete D[i]; } });
  }

  /* ------------------------------ à chaque message ------------------------------ */
  function nom(p) { return p === S.ctx.me && !S.ctx.spectating ? 'Toi' : (S.ctx.player(p) || { name: '?' }).name; }
  function couleur(p) { return (S.ctx.player(p) || {}).color || '#FFFFFF'; }
  function evenement(e) {
    var w = S.world, v = w && w.v, k = e[1], x = e[2], z = e[3], p = e[4], X = S.ctx, me = p === X.me && !X.spectating, y = S.by[p] ? S.by[p][3] : 0;
    if (k === 'vol') {
      var q = e[5].split(':'), vic = q[0] === X.me && !X.spectating; S.vole = 0.35;
      if (v) { v.burst(x, y + 0.9, z, { color: [OR, '#FFFFFF', couleur(p)], count: 24, speed: 6, size: 0.16 }); v.popText(x, y + 2, z, '+' + q[1], couleur(p)); v.flash(q[0], '#FF4F6D', 0.4); if (me || vic) v.shake(0.4); }
      if (me) { X.sfx('win'); X.vibrate([20, 30, 60]); S.hud.big('À toi la couronne !', 1100, 'go'); } else if (vic) { X.sfx('bad'); X.vibrate([90, 40, 90]); S.hud.big('Volée par ' + nom(p) + ' !', 1100, 'bad'); } else X.sfx('ding');
    } else if (k === 'prend') { S.vole = 0.25; if (v) v.burst(x, y + 0.9, z, { color: [OR, '#FFFFFF'], count: 16, speed: 4, size: 0.14 }); if (me) { X.sfx('win'); X.vibrate(40); S.hud.big('À toi la couronne !', 1100, 'go'); } }
    else if (k === 'bond') { if (v) v.dust(x, y, z, { count: 4 }); if (me) X.sfx('whoosh'); }
    else if (k === 'onde') { if (v) { var m = new v.THREE.Mesh(w.og || (w.og = new v.THREE.TorusGeometry(1, 0.09, 8, 44)), plein(v.THREE, OR, { transparent: true, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.set(x, y + 0.4, z); v.add(m); w.ondes.push({ m: m, t: 0 }); if (me) v.shake(0.3); } X.sfx(me ? 'go' : 'whoosh'); if (me) X.vibrate(35); }
    else if (k === 'pousse') { if (v) v.flash(p, '#FFFFFF', 0.3); if (me) { X.sfx('alert'); X.vibrate(70); if (v) v.shake(0.45); } }
    else if (k === 'choc') { if (v) v.burst(x, y + 0.6, z, { color: ['#FFFFFF', couleur(p)], count: 8, speed: 3, size: 0.12 }); if (me) { X.sfx('tap'); X.vibrate(30); } }
    else if (k === 'chute') { if (me) { X.sfx('bad'); X.vibrate([60, 40, 120]); S.hud.big('Dans le vide !', 1200, 'bad'); } else X.sfx('whoosh'); }
    else if (k === 'centre') { S.vole = 0.35; S.hud.note('La couronne revient à sa place', 1800); }
    else if (k === 'lum') { S.hud.note('Le projecteur se déplace !', 1500); if (v) v.burst(x, 0.4, z, { color: ['#FFE27A', '#FFFFFF'], count: 14, speed: 4, size: 0.12 }); }
    else if (k === 'la') { if (v) v.burst(x, 0.5, z, { color: [couleur(p), '#FFFFFF'], count: 10, speed: 3, size: 0.12 }); }
    else if (k === 'bonus') { if (v) v.burst(x, 0.7, z, { color: [B_COL[e[5]], '#FFFFFF'], count: 16, speed: 5, size: 0.14 }); if (me) { X.sfx('fanfare'); S.hud.big(e[5] === 'colle' ? 'Les autres sont collés !' : C().BONUS[e[5]].n + ' !', 1000, 'small'); } else if (e[5] === 'colle' && S.by[X.me] && !X.spectating) { X.sfx('error'); S.hud.note(nom(p) + ' a mis de la colle partout', 1600); } }
    else if (k === 'hop') { if (me) X.sfx('whoosh'); if (w) w.ram.forEach(function (r) { if (Math.abs(r.g.position.x - x) + Math.abs(r.g.position.z - z) < 1.6) r.k = 1; }); }
    else if (k === 'pose') { if (v) v.dust(x, y, z, { count: 3 }); }
  }
  function tableau(s) { return s.S.slice().sort(function (a, b) { return a[1] - b[1]; }); }
  function stat(e) { return e[3] + (e[3] > 1 ? ' vols' : ' vol') + ' · ' + e[4] + ' s de règne'; }
  function render(s, ctx) {
    if (!S) return; S.ctx = ctx; var pv = S.snap, neuf = !pv || pv.ph !== s.ph || pv.rd !== s.rd, X = ctx; S.snap = s;
    if (S.map !== s.map || !S.t || S.t.k !== s.k) monde(s.map, s.k); else if (pv && pv.rd !== s.rd) { S.ip.reset(); S.cam = null; }
    var m = {}, av = S.by; S.by = {}; s.P.forEach(function (e) { S.by[e[0]] = e; m[e[0]] = { x: e[1], z: e[2], y: e[3], a: e[4] }; });
    S.ip.push(s.T, m);
    var der = s.ev.length ? s.ev[s.ev.length - 1][0] : 0; if (S.lastEv !== null) s.ev.forEach(function (e) { if (e[0] > S.lastEv) evenement(e); }); S.lastEv = der;
    var me = S.by[X.me], roi = s.C[0], moiRoi = roi === X.me && !!roi, a = av[X.me];
    if (moiRoi && a && me[7] > a[7] && me[7] - a[7] <= 2 && s.ph === 'run') X.tone(s.C[6] ? 1180 : 880, 0.06);
    S.hud.timer(s.left); if (s.ph === 'pres') S.hud.countdown(Math.min(3, s.cd)); else if (neuf && s.ph === 'run') S.hud.countdown(0);
    S.hud.scores(s.P.map(function (e) { return { pid: e[0], v: e[7], color: e[0] === roi ? OR : '', out: !e[5] }; }));
    S.ctl.enable(s.ph === 'run' && !!me && !X.spectating); S.ctl.setLabel('act', moiRoi ? 'Onde' : 'Bond'); S.ctl.el.classList.toggle('kc-roi', moiRoi); if (me) S.ctl.cooldown('act', me[6]);
    var ban = $('.kc-ban'), tx = !roi ? 'La couronne est libre !' : moiRoi && !X.spectating ? (s.C[6] ? 'Dans la lumière : points ×2' : 'Tu règnes ! Sauve-toi') : nom(roi) + (s.C[6] ? ' règne : points ×2' : ' porte la couronne');
    ban.classList.toggle('hide', s.ph !== 'run'); ban.classList.toggle('moi', moiRoi); ban.classList.toggle('lum', !!s.C[6]); if (ban._t !== tx) { ban._t = tx; ban.querySelector('span').textContent = tx; } ban.querySelector('s').style.width = Math.round(s.C[4] * 100) + '%';
    var pw = $('.kc-pw'), k2 = me ? me[9] ? 'colle' : me[8] || '' : ''; if (pw._k !== k2) { pw._k = k2; pw.classList.toggle('hide', !k2); if (k2) { pw.querySelector('i').innerHTML = IC[k2]; pw.querySelector('b').textContent = k2 === 'colle' ? 'Collé !' : C().BONUS[k2].n; } }
    $('.kc-x2').classList.toggle('hide', !s.x2); if (s.x2 && pv && !pv.x2) { S.hud.big('Points doublés !', 1500, 'small'); X.sfx('alert'); }
    if (neuf) {
      var ca = $('.kc-card'), it = $('.kc-inter'), M = C().CARTES[s.map]; ca.classList.toggle('hide', s.ph !== 'pres'); it.classList.toggle('hide', s.ph !== 'inter');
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

  global.CouronneView = { mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
