/* Grand Thune City 3D — décor du monde continu (région « monde », données : regions/atlas.js).
 * Toujours en mémoire : le sol du pays, les chaussées et leurs murets, les ponts, les massifs, la silhouette des villes.
 * Construit puis rendu selon la distance : les rues et bâtiments de chaque ville (par carrés de 3 blocs), l'habillage des
 * autoroutes (glissières, lampadaires, panneaux, ponts-routes, bas-côtés) et la végétation de la campagne. */
GTC3D.parties.atlas = function* (ctx) {
  'use strict';
  var THREE = ctx.THREE, V = ctx.V, A = BetonAtlas, T = V.T, P = V.P, TR = ctx.TROTTOIR, PI = Math.PI;
  var O = GTC3D.outils(ctx), C = O.C, Lot = O.Lot, plan = ctx.ville, alea = O.alea;
  var racine = new THREE.Group(); racine.name = 'atlas'; ctx.scene.add(racine); // pendant la construction, ctx.scene est le groupe de la région

  /* ====================================================================== textures peintes */
  function peindre(w, h, f) { var c = O.toile(w, h), g = c.getContext('2d'); f(g, w, h, c); return O.texture(c, true); }
  function grain(g, w, h, base, n, r, amp) { g.fillStyle = base; g.fillRect(0, 0, w, h); for (var i = 0; i < n; i++) { var k = r() < 0.5 ? '0,0,0' : '255,255,255'; g.fillStyle = 'rgba(' + k + ',' + (r() * amp).toFixed(3) + ')'; var s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s); } }
  /* Chaussée d'autoroute, vue de dessus : 2 × (bande d'arrêt, deux voies, bande dérasée) sur 208 unités ; la toile se répète tous les 256. */
  var texAuto = peindre(1024, 1024, function (g, w, h) {
    var r = alea(7), k = w / 208; grain(g, w, h, '#54545a', 9000, r, 0.10);
    function x(u) { return (u + 104) * k; }
    [-66, -26, 26, 66].forEach(function (u) { var d = g.createLinearGradient(x(u - 17), 0, x(u + 17), 0); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(0.28, 'rgba(0,0,0,0.13)'); d.addColorStop(0.5, 'rgba(0,0,0,0.03)'); d.addColorStop(0.72, 'rgba(0,0,0,0.13)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(x(u - 17), 0, 34 * k, h); });
    [-1, 1].forEach(function (s) {
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x(s * 96) - 8 * k, 0, 16 * k, h);
      g.fillStyle = '#e3b23c'; g.fillRect(x(s * 8) - 1.1 * k, 0, 2.2 * k, h);
      g.fillStyle = '#e9e7df'; g.fillRect(x(s * 87) - 1.2 * k, 0, 2.4 * k, h);
      for (var y = 0; y < h; y += h / 2) g.fillRect(x(s * 46) - 1.1 * k, y, 2.2 * k, h * 0.2);
    });
  });
  var texRue = peindre(256, 256, function (g, w, h) { grain(g, w, h, '#505058', 2500, alea(11), 0.10); });
  var texTrottoir = peindre(256, 256, function (g, w, h) { grain(g, w, h, '#a39d93', 1500, alea(12), 0.08); g.strokeStyle = 'rgba(60,55,50,0.35)'; g.lineWidth = 2; for (var i = 0; i <= 256; i += 64) { g.strokeRect(i, 0, 0.1, h); g.strokeRect(0, i, w, 0.1); } });
  var texSol = peindre(256, 256, function (g, w, h) { grain(g, w, h, '#c8c8c8', 2600, alea(13), 0.14); });
  /* Façades : une toile de 4 fenêtres sur 4 étages ; la même toile en lumière pour la nuit. */
  function facade(mur, vitre, cadre, lw, lh, graine) {
    var allume = O.toile(256, 256), ga = allume.getContext('2d'); ga.fillStyle = '#000'; ga.fillRect(0, 0, 256, 256);
    var jour = peindre(256, 256, function (g) {
      var r = alea(graine); grain(g, 256, 256, mur, 1200, r, 0.07);
      for (var j = 0; j < 4; j++) for (var i = 0; i < 4; i++) {
        var x = i * 64 + (64 - lw) / 2, y = j * 64 + (64 - lh) / 2; g.fillStyle = cadre; g.fillRect(x - 3, y - 3, lw + 6, lh + 6);
        var d = g.createLinearGradient(x, y, x, y + lh); d.addColorStop(0, vitre); d.addColorStop(1, '#232c38'); g.fillStyle = d; g.fillRect(x, y, lw, lh);
        g.fillStyle = cadre; g.fillRect(x + lw / 2 - 1, y, 2, lh);
        if (r() < 0.38) { ga.fillStyle = r() < 0.8 ? '#ffd9a0' : '#bfe4ff'; ga.fillRect(x, y, lw, lh); }
      }
    });
    return { map: jour, nuit: O.texture(allume, true) };
  }
  var F = { verre: facade('#e8eef2', '#8fbcd4', '#d8dde0', 58, 52, 21), mur: facade('#f2eee6', '#7795ac', '#c9c2b4', 30, 36, 22), brique: facade('#e6d4c8', '#6c7f8e', '#efe8dd', 26, 34, 23), tole: facade('#dcdcd8', '#56606a', '#a8a8a4', 40, 14, 24) };

  /* ====================================================================== matières */
  var deux = THREE.DoubleSide;
  function lam(o) { o.vertexColors = true; return new THREE.MeshLambertMaterial(o); }
  var M = {
    sol: lam({ map: texSol, side: deux }), auto: lam({ map: texAuto, side: deux, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }),
    rue: lam({ map: texRue, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), trottoir: lam({ map: texTrottoir }),
    marque: lam({ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8, emissive: 0x151515 }), uni: lam({ side: deux }),
    lueur: new THREE.MeshBasicMaterial({ vertexColors: true })
  };
  Object.keys(F).forEach(function (k) { M[k] = lam({ map: F[k].map, emissiveMap: F[k].nuit, emissive: 0x000000 }); });

  function maille(lot, mat, ombre) {
    if (!lot.i.length) return null;
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lot.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(lot.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(lot.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(lot.c, 3));
    g.setIndex(new THREE.BufferAttribute(lot.p.length / 3 > 65535 ? new Uint32Array(lot.i) : new Uint16Array(lot.i), 1)); g.computeBoundingSphere();
    var m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.receiveShadow = mat !== M.lueur; m.castShadow = !!ombre; lot.vider(); return m;
  }
  function ajouter(groupe, lot, mat, ombre) { var m = maille(lot, mat, ombre); if (m) groupe.add(m); return m; }
  /* Une matière et un lot par nom, pour un morceau du monde. */
  function Sac() { this.l = {}; }
  Sac.prototype.de = function (n) { return this.l[n] || (this.l[n] = new Lot(n === 'auto' ? 256 : n === 'sol' || n === 'rue' || n === 'trottoir' ? 128 : 64)); };
  Sac.prototype.verser = function (groupe) { var k; for (k in this.l) ajouter(groupe, this.l[k], M[k], k in F || k === 'uni'); return groupe; };
  /* Ruban le long d'une ligne [{x,y,nx,ny,s}] : décalage latéral a → b, hauteurs ha → hb. u de 0 à 1 en travers, v = distance / pas. */
  function ruban(lot, L, a, b, ha, hb, col, pas, u0, u1) {
    for (var i = 0; i + 1 < L.length; i++) {
      var p = L[i], q = L[i + 1];
      lot.quad([p.x + p.nx * a, ha, p.y + p.ny * a], [p.x + p.nx * b, hb, p.y + p.ny * b], [q.x + q.nx * b, hb, q.y + q.ny * b], [q.x + q.nx * a, ha, q.y + q.ny * a], u0 || 0, p.s / pas, u1 == null ? 1 : u1, q.s / pas, col);
      var n = lot.u.length; lot.u[n - 8] = u0 || 0; lot.u[n - 7] = p.s / pas; lot.u[n - 6] = u1 == null ? 1 : u1; lot.u[n - 5] = p.s / pas; lot.u[n - 4] = u1 == null ? 1 : u1; lot.u[n - 3] = q.s / pas; lot.u[n - 2] = u0 || 0; lot.u[n - 1] = q.s / pas;
    }
  }
  /* Échantillons d'une autoroute entre deux distances, avec la normale « à droite » du sens du tracé. */
  function ligne(h, s0, s1, pas) { var out = [], n = Math.max(1, Math.ceil((s1 - s0) / pas)), i, p, s; for (i = 0; i <= n; i++) { s = s0 + (s1 - s0) * i / n; p = A.au(h, s); out.push({ x: p.x, y: p.y, nx: -p.ty, ny: p.tx, tx: p.tx, ty: p.ty, s: s }); } return out; }

  var clim = function (x, y) { var c = A.climat(x, y); return c === 1 ? 'desert' : c === 2 ? 'neige' : y / A.S > 430 ? 'sud' : 'vert'; };
  var TERRE = { desert: '#b57a4c', neige: '#cdd6de', sud: '#55803c', vert: '#4a7236' }, PLAGE = '#cdb786', ROCHE = { desert: '#a4603a', neige: '#8a929c', sud: '#6f6c62', vert: '#66655c' };

  /* ====================================================================== le pays : sol, côtes, massifs */
  var fixe = new THREE.Group(); racine.add(fixe);
  var W = V.W, sec = 336, terre = plan.terre || plan.tiles, G4 = 4;
  function terreA(tx, ty) { return tx >= 0 && ty >= 0 && tx < W && ty < W && terre[ty * W + tx] !== V.WATER; }
  for (var cy = 0; cy < W; cy += sec) for (var cx = 0; cx < W; cx += sec) {
    var lot = new Lot(128);
    for (var y = cy; y < Math.min(W, cy + sec); y += G4) {
      var x = cx, fin = Math.min(W, cx + sec);
      while (x < fin) {
        if (!terreA(x + 2, y + 2)) { x += G4; continue; }
        var k = clim((x + 2) * T, (y + 2) * T), x1 = x + G4; while (x1 < fin && x1 - x < 48 && terreA(x1 + 2, y + 2) && clim((x1 + 2) * T, (y + 2) * T) === k) x1 += G4;
        var bord = !terreA(x + 2, y - 2) || !terreA(x + 2, y + 6) || !terreA(x - 2, y + 2) || !terreA(x1 + 2, y + 2), col = C(bord && k !== 'neige' ? PLAGE : TERRE[k], 0.94 + 0.12 * ((x * 7 + y * 13) % 5) / 5);
        O.plan(lot, x * T, y * T, x1 * T, (y + G4) * T, -0.15, col);
        var X0 = x * T, X1 = x1 * T, Z0 = y * T, Z1 = (y + G4) * T, falaise = C(PLAGE, 0.62);
        if (!terreA(x - 2, y + 2)) lot.quad([X0, -10, Z0], [X0, -10, Z1], [X0, -0.15, Z1], [X0, -0.15, Z0], 0, 0, 1, 0.1, falaise);
        if (!terreA(x1 + 2, y + 2)) lot.quad([X1, -10, Z1], [X1, -10, Z0], [X1, -0.15, Z0], [X1, -0.15, Z1], 0, 0, 1, 0.1, falaise);
        for (var u = x; u < x1; u += G4) {
          if (!terreA(u + 2, y - 2)) lot.quad([(u + G4) * T, -10, Z0], [u * T, -10, Z0], [u * T, -0.15, Z0], [(u + G4) * T, -0.15, Z0], 0, 0, 1, 0.1, falaise);
          if (!terreA(u + 2, y + 6)) lot.quad([u * T, -10, Z1], [(u + G4) * T, -10, Z1], [(u + G4) * T, -0.15, Z1], [u * T, -0.15, Z1], 0, 0, 1, 0.1, falaise);
        }
        x = x1;
      }
    }
    ajouter(fixe, lot, M.sol);
    yield;
  }
  (function massifs() {
    var lot = new Lot(128), r = alea(404);
    A.MASSIFS.forEach(function (m) {
      var cx = m[0] * A.S, cz = m[1] * A.S, R = m[2] * A.S * 0.8, k = clim(cx, cz), neige = k === 'neige' || cz / A.S < 140, mesa = k === 'desert';
      [[0, 0, 1, 1], [0.42, 0.3, 0.62, 0.6], [-0.4, -0.22, 0.6, 0.72]].forEach(function (b) {
        var x = cx + b[0] * R, z = cz + b[1] * R, ray = R * b[2], haut = R * b[3] * (mesa ? 0.62 : 1.15), col = C(ROCHE[k], 0.85 + r() * 0.3), d = r() * 6;
        if (mesa) { lot.cyl(x, z, ray, ray * 0.72, -1, haut * 0.55, 9, col, 0, 0, d); lot.cyl(x, z, ray * 0.66, ray * 0.6, haut * 0.55, haut, 9, C(ROCHE[k], 1.2), 1, 0, d); }
        else { lot.cyl(x, z, ray * 1.05, ray * 0.42, -1, haut * 0.6, 10, col, 0, 0, d); lot.cyl(x, z, ray * 0.42, ray * 0.02, haut * 0.6, haut, 10, neige ? C('#dfe6ee') : C(ROCHE[k], 1.15), 1, 0, d); lot.cyl(x, z, ray * 1.25, ray * 0.86, -1, haut * 0.13, 10, C(TERRE[k], 0.8), 0, 0, d + 0.3); }
      });
    });
    ajouter(fixe, lot, M.uni);
  })();
  yield;

  /* ====================================================================== autoroutes : chaussées, murets, ponts (toujours là) */
  var BLANC = [1, 1, 1], BETON = C('#b9b4a8'), BETON_O = C('#8f8a80'), METAL = C('#a9b0b8');
  for (var hi = 0; hi < A.HW.length; hi++) {
    var h = A.HW[hi];
    for (var s0 = 0; s0 < h.len; s0 += 2400) {
      var s1 = Math.min(h.len, s0 + 2400), sac = new Sac(), L = ligne(h, s0, s1, 80), i;
      /* chaussée : elle s'évase depuis la rue de la ville */
      for (i = 0; i + 1 < L.length; i++) {
        var p = L[i], q = L[i + 1], lp = Math.min(104, 36 + Math.min(p.s, h.len - p.s) * 0.55), lq = Math.min(104, 36 + Math.min(q.s, h.len - q.s) * 0.55), a = sac.de('auto');
        a.quad([p.x - p.nx * lp, 0.3, p.y - p.ny * lp], [p.x + p.nx * lp, 0.3, p.y + p.ny * lp], [q.x + q.nx * lq, 0.3, q.y + q.ny * lq], [q.x - q.nx * lq, 0.3, q.y - q.ny * lq], 0, 0, 1, 1, BLANC);
        var n = a.u.length; a.u[n - 8] = 0; a.u[n - 7] = p.s / 256; a.u[n - 6] = 1; a.u[n - 5] = p.s / 256; a.u[n - 4] = 1; a.u[n - 3] = q.s / 256; a.u[n - 2] = 0; a.u[n - 1] = q.s / 256;
      }
      /* terre-plein : muret de béton profilé */
      var mur = ligne(h, Math.max(s0, 170), Math.min(s1, h.len - 170), 80), un = sac.de('uni');
      if (s1 > 170 && s0 < h.len - 170) { ruban(un, mur, -5.5, -2, 0.3, 3, BETON_O, 64); ruban(un, mur, -2, -1.4, 3, 9.5, BETON, 64); ruban(un, mur, -1.4, 1.4, 9.5, 9.5, C('#d0ccc0'), 64); ruban(un, mur, 1.4, 2, 9.5, 3, BETON, 64); ruban(un, mur, 2, 5.5, 3, 0.3, BETON_O, 64); }
      /* ponts : tablier épais, parapets pleins et piles au-dessus de l'eau */
      for (i = 0; i + 1 < L.length; i++) {
        var a0 = L[i], b0 = L[i + 1]; if (terreA(Math.floor(a0.x / T), Math.floor(a0.y / T)) && terreA(Math.floor(b0.x / T), Math.floor(b0.y / T))) continue;
        var seg = [a0, b0];
        [-1, 1].forEach(function (c) { ruban(un, seg, c * 106, c * 106, -5, 8, BETON, 64); ruban(un, seg, c * 110, c * 110, -5, 8, BETON_O, 64); ruban(un, seg, c * 106, c * 110, 8, 8, C('#d0ccc0'), 64); });
        ruban(un, seg, -110, 110, -5, -5, C('#77736b'), 64);
        if (i % 4 === 0) [-70, 70].forEach(function (d) { un.cyl(a0.x + a0.nx * d, a0.y + a0.ny * d, 11, 11, -16, -5, 8, BETON_O, 0); });
      }
      var gr = new THREE.Group(); sac.verser(gr); fixe.add(gr);
    }
    yield;
  }

  /* ====================================================================== végétation : modèles instanciés */
  function modele(f) { var l = new Lot(64); f(l); var m = maille(l, M.uni, true); return m.geometry; }
  function palme(l, x, h, z, dx, dz, col) { var lx = -dz * 4.2, lz = dx * 4.2; l.trig([x, h, z], [x + dx * 11 + lx, h + 3, z + dz * 11 + lz], [x + dx * 25, h - 7, z + dz * 25], col); l.trig([x, h, z], [x + dx * 25, h - 7, z + dz * 25], [x + dx * 11 - lx, h + 3, z + dz * 11 - lz], col); }
  var ESPECES = {
    palmier: modele(function (l) { var t = C('#8a6a48'), i; l.cyl(0, 0, 3.4, 2.6, 0, 26, 6, t, 0); l.cyl(1.6, 0, 2.6, 2.1, 26, 48, 6, t, 0); l.cyl(3, 0, 2.1, 1.7, 48, 62, 6, t, 0); for (i = 0; i < 8; i++) palme(l, 3, 64, 0, Math.cos(i * PI / 4), Math.sin(i * PI / 4), C(i % 2 ? '#2f7a34' : '#43923a')); l.boule(3, 62, 0, 4, 4, 4, 6, 3, C('#5a4a20')); }),
    sapin: modele(function (l) { l.cyl(0, 0, 2.6, 2.2, 0, 10, 6, C('#5f4630'), 0); l.cyl(0, 0, 17, 3, 8, 30, 7, C('#1f4c38'), 0); l.cyl(0, 0, 13, 2, 23, 45, 7, C('#24573e'), 0); l.cyl(0, 0, 9, 0.2, 38, 60, 7, C('#2c6446'), 0); }),
    enneige: modele(function (l) { l.cyl(0, 0, 2.6, 2.2, 0, 10, 6, C('#5f4630'), 0); l.cyl(0, 0, 17, 3, 8, 30, 7, C('#2c5446'), 0); l.cyl(0, 0, 13, 2, 23, 45, 7, C('#7f9a92'), 0); l.cyl(0, 0, 9, 0.2, 38, 60, 7, C('#d5dee6'), 0); }),
    feuillu: modele(function (l) { l.cyl(0, 0, 3, 2.2, 0, 20, 6, C('#66492f'), 0); l.boule(0, 31, 0, 15, 15, 15, 7, 5, C('#3c7a30')); l.boule(9, 25, 4, 9, 9, 9, 6, 4, C('#4a8a34')); l.boule(-8, 27, -5, 10, 10, 10, 6, 4, C('#336a2c')); }),
    cerisier: modele(function (l) { l.cyl(0, 0, 3, 2, 0, 18, 6, C('#5a4038'), 0); l.boule(0, 29, 0, 14, 14, 14, 7, 5, C('#c9698e')); l.boule(9, 24, 3, 8, 8, 8, 6, 4, C('#d88aa8')); l.boule(-8, 25, -5, 9, 9, 9, 6, 4, C('#b8567e')); }),
    cactus: modele(function (l) { var v = C('#4f7a3c'); l.cyl(0, 0, 4, 3.6, 0, 34, 7, v, 1); l.boite(3, 14, -2.5, 12, 19, 2.5, v); l.cyl(10, 0, 2.6, 2.4, 17, 30, 6, v, 1); l.boite(-11, 9, -2.5, -3, 14, 2.5, v); l.cyl(-9, 0, 2.6, 2.4, 12, 23, 6, v, 1); }),
    buisson: modele(function (l) { l.boule(0, 3, 0, 8, 8, 8, 6, 3, C('#3f6e30')); l.boule(7, 2, 3, 5.5, 5.5, 5.5, 5, 3, C('#4d7f36')); l.boule(-6, 2, -3, 6, 6, 6, 5, 3, C('#35602a')); }),
    rocher: modele(function (l) { l.cyl(0, 0, 10, 6, 0, 8, 6, C('#8d7a68'), 1); l.cyl(7, 3, 5, 3, 0, 5, 5, C('#7a6a5c'), 1); })
  };
  var mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), vUp = new THREE.Vector3(0, 1, 0), vP = new THREE.Vector3(), vS = new THREE.Vector3();
  function Bois() { this.l = {}; }
  Bois.prototype.planter = function (e, x, z, ech, tour, h) { (this.l[e] || (this.l[e] = [])).push(x, h || 0, z, ech, tour); };
  Bois.prototype.verser = function (groupe, ombre) {
    for (var e in this.l) {
      var a = this.l[e], n = a.length / 5, base = ESPECES[e], g = new THREE.BufferGeometry(), k, bx = new THREE.Box3(), pt = new THREE.Vector3();
      ['position', 'normal', 'uv', 'color'].forEach(function (nom) { g.setAttribute(nom, base.getAttribute(nom)); }); g.setIndex(base.getIndex());
      var m = new THREE.InstancedMesh(g, M.uni, n);
      for (k = 0; k < n; k++) { quat.setFromAxisAngle(vUp, a[k * 5 + 4]); vP.set(a[k * 5], a[k * 5 + 1], a[k * 5 + 2]); vS.setScalar(a[k * 5 + 3]); mat4.compose(vP, quat, vS); m.setMatrixAt(k, mat4); bx.expandByPoint(pt.copy(vP)); }
      g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 90; m.castShadow = !!ombre; groupe.add(m);
    }
  };
  var VERGE = { desert: ['cactus', 'rocher', 'rocher', 'buisson'], neige: ['enneige', 'enneige', 'sapin', 'rocher'], sud: ['palmier', 'palmier', 'buisson', 'feuillu'], vert: ['feuillu', 'sapin', 'buisson', 'feuillu'] };

  /* ====================================================================== panneaux : un atlas de toiles */
  var PANNEAUX = [];
  var VERS = A.HW.map(function (h) { return [h.b.v.n, h.a.v.n]; });
  var texPan = (function () {
    var COLS = 4, LIG = 16, c = O.toile(2048, 2048), g = c.getContext('2d');
    function un(n, fond, titre, sous) {
      var x = n % COLS * 512, y = Math.floor(n / COLS) * 128; g.fillStyle = fond; g.fillRect(x, y, 512, 128); g.strokeStyle = '#f2f5f0'; g.lineWidth = 5; g.strokeRect(x + 7, y + 7, 498, 114);
      g.fillStyle = '#f7faf5'; g.textAlign = 'left'; g.textBaseline = 'middle'; var t = 46; do { g.font = 'bold ' + t + 'px "Arial Narrow", Arial, sans-serif'; t -= 2; } while (g.measureText(titre).width > 470 && t > 20); g.fillText(titre, x + 24, y + 46);
      g.font = '30px Arial, sans-serif'; g.fillStyle = '#e8eee4'; g.fillText(sous, x + 24, y + 94);
      PANNEAUX[n] = { u0: x / 2048, u1: (x + 512) / 2048, v0: 1 - (y + 128) / 2048, v1: 1 - y / 2048 };
    }
    A.HW.forEach(function (h, i) { var km = (h.len / 2600).toFixed(1).replace('.', ','); un(i * 3, '#17603a', h.nom + '  ' + VERS[i][0], km + ' km   tout droit  ↑'); un(i * 3 + 1, '#17603a', h.nom + '  ' + VERS[i][1], km + ' km   tout droit  ↑'); un(i * 3 + 2, '#1c4f86', 'Aire du ' + ['Héron', 'Grand Pin', 'Sablier', 'Vieux Phare', 'Cerf-volant'][i % 5], 'pause · café · plein  ↘'); });
    ['SODA MIRABELLE|La bulle qui ose', 'PNEUS GOMMEX|Collés à la route', 'RADIO MARÉE 98.4|Le son du littoral', 'MOTEL LA LUCIOLE|Chambres libres', 'SOLEIL & CO|Lunettes dès 9 $', 'CRÉDIT PÉPITE|On prête, vous ramez'].forEach(function (t, i) { var a = t.split('|'); un(45 + i, ['#8a2f4a', '#2b2f38', '#1f6f78', '#4a3a7a', '#a35a16', '#3a5a2a'][i], a[0], a[1]); });
    return O.texture(c, true, false);
  })();
  M.pan = lam({ map: texPan, emissiveMap: texPan, emissive: 0x333333 });
  function panneau(l, x, z, h, larg, haut, dx, dz, n) { // face tournée vers ceux qui arrivent dans le sens (dx, dz)
    var rx = -dz, rz = dx, a = larg / 2, o = PANNEAUX[n];
    l.quad([x - rx * a, h, z - rz * a], [x + rx * a, h, z + rz * a], [x + rx * a, h + haut, z + rz * a], [x - rx * a, h + haut, z - rz * a], o.u0, o.v0, o.u1, o.v1, BLANC);
  }

  /* ====================================================================== morceaux à la demande */
  var items = [];
  function item(x0, z0, x1, z1, rayon, faire) { items.push({ x0: x0, z0: z0, x1: x1, z1: z1, rayon: rayon, faire: faire, g: null }); }

  /* ---------- habillage d'une autoroute : glissières, lampadaires, portiques, ponts-routes, chantiers, bas-côtés ---------- */
  function habiller(h, s0, s1) {
    var gr = new THREE.Group(), sac = new Sac(), un = sac.de('uni'), lu = sac.de('lueur'), pa = new Lot(64), bois = new Bois(), r = alea(h.n * 977 + Math.round(s0)), L = ligne(h, s0, s1, 64), i, s;
    function pos(p, d) { return [p.x + p.nx * d, p.y + p.ny * d]; }
    for (i = 0; i + 1 < L.length; i++) {
      var p = L[i], q = L[i + 1], mer = !terreA(Math.floor(p.x / T), Math.floor(p.y / T));
      if (p.s < 150 || q.s > h.len - 150) continue;
      [-1, 1].forEach(function (c) {
        if (!mer) { ruban(sac.de('sol'), [p, q], c * 104, c * 178, 0.05, -0.05, C(TERRE[clim(p.x, p.y)], clim(p.x, p.y) === 'neige' ? 1.02 : 1.14), 128); ruban(sac.de('sol'), [p, q], c * 104, c * 116, 0.12, 0.12, C('#8d8578'), 128); }
        if (A.ouvert(h, (p.s + q.s) / 2)) return;
        ruban(un, [p, q], c * 107, c * 107, 5.5, 9.5, METAL, 64); ruban(un, [p, q], c * 107.8, c * 107.8, 5.5, 9.5, C('#70767e'), 64);
        var m = pos(p, c * 109); un.boite(m[0] - 1.1, 0, m[1] - 1.1, m[0] + 1.1, 8.5, m[1] + 1.1, C('#646a72'), 62);
      });
    }
    /* lampadaires à deux crosses sur le muret */
    for (s = Math.ceil(s0 / 420) * 420; s < s1; s += 420) {
      if (s < 300 || s > h.len - 300) continue; var p2 = ligne(h, s, s + 1, 2)[0];
      un.cyl(p2.x, p2.y, 2.4, 1.6, 9, 118, 6, C('#7d848c'), 0);
      [-1, 1].forEach(function (c) { var t = pos(p2, c * 34), m = pos(p2, c * 14); un.barre([p2.x, 112, p2.y], [m[0], 122, m[1]], 1.2, C('#7d848c')); un.barre([m[0], 122, m[1]], [t[0], 121, t[1]], 1.1, C('#7d848c')); un.boite(t[0] - 5, 118.5, t[1] - 5, t[0] + 5, 121.5, t[1] + 5, C('#5a6068'), 63); lu.boite(t[0] - 3.5, 117.6, t[1] - 3.5, t[0] + 3.5, 118.4, t[1] + 3.5, C('#fff2cc'), 1); });
    }
    /* portiques : panneaux verts au-dessus des voies */
    [700, h.len / 2, h.len - 700].forEach(function (sg, k) {
      if (sg < s0 || sg >= s1) return; var p3 = ligne(h, sg, sg + 1, 2)[0];
      [-118, 118].forEach(function (d) { var m = pos(p3, d); un.cyl(m[0], m[1], 4, 3.4, 0, 138, 8, C('#8b929a'), 1); });
      [128, 137].forEach(function (y) { var a = pos(p3, -118), b = pos(p3, 118); un.barre([a[0], y, a[1]], [b[0], y, b[1]], 1.6, C('#8b929a')); });
      for (var d = -108; d < 110; d += 24) { var a1 = pos(p3, d), b1 = pos(p3, d + 24); un.barre([a1[0], 128, a1[1]], [b1[0], 137, b1[1]], 0.7, C('#8b929a')); }
      [-1, 1].forEach(function (c) { var m = pos(p3, c * 46), n = h.n * 3 + (c > 0 ? 0 : 1), dx = p3.tx * c, dz = p3.ty * c; panneau(pa, m[0] - dx * 3, m[1] - dz * 3, 114, 104, 27, dx, dz, n); });
    });
    /* panneau d'aire et grandes affiches sur le bas-côté */
    var sa = h.len * 0.3;
    if (sa >= s0 && sa < s1) { var p4 = ligne(h, sa, sa + 1, 2)[0], m4 = pos(p4, 134); [-22, 22].forEach(function (d) { un.boite(m4[0] + p4.nx * d - 1.5, 0, m4[1] + p4.ny * d - 1.5, m4[0] + p4.nx * d + 1.5, 26, m4[1] + p4.ny * d + 1.5, METAL, 62); }); panneau(pa, m4[0], m4[1], 26, 64, 17, p4.tx, p4.ty, h.n * 3 + 2); }
    for (s = 1500; s < h.len - 900; s += 2300) {
      if (s < s0 || s >= s1) continue; var p5 = ligne(h, s, s + 1, 2)[0], c5 = (s / 2300 | 0) % 2 ? 1 : -1, m5 = pos(p5, c5 * 205); if (!terreA(Math.floor(m5[0] / T), Math.floor(m5[1] / T))) continue;
      un.cyl(m5[0], m5[1], 5, 4, 0, 100, 8, C('#6a7078'), 1); var dx = p5.tx * c5, dz = p5.ty * c5; panneau(pa, m5[0] - dx * 4, m5[1] - dz * 4, 92, 150, 40, dx, dz, 45 + (h.n + (s | 0)) % 6); un.barre([m5[0] - p5.nx * 76, 90, m5[1] - p5.ny * 76], [m5[0] + p5.nx * 76, 90, m5[1] + p5.ny * 76], 2.5, C('#4a5058'));
    }
    /* ponts-routes : une petite route passe au-dessus, en béton, avec ses talus */
    for (s = 2600; s < h.len - 1500; s += 3400) {
      if (s < s0 || s >= s1) continue; var b = ligne(h, s, s + 1, 2)[0]; if (!terreA(Math.floor(b.x / T), Math.floor(b.y / T))) continue;
      var tr = function (d, long) { return [b.x + b.nx * d + b.tx * long, b.y + b.ny * d + b.ty * long]; };
      var dalle = function (d0, d1, h0, h1, l0, l1, col) { var a = tr(d0, l0), c = tr(d1, l0), e = tr(d1, l1), f = tr(d0, l1); un.quad([a[0], h0, a[1]], [c[0], h1, c[1]], [e[0], h1, e[1]], [f[0], h0, f[1]], 0, 0, 1, 1, col); };
      var vert = function (d0, d1, h0, h1, l, e0, e1, col) { var a = tr(d0, l), c = tr(d1, l); un.quad([a[0], h0, a[1]], [c[0], h1, c[1]], [c[0], h1 + e1, c[1]], [a[0], h0 + e0, a[1]], 0, 0, 1, 1, col); };
      [[-150, 150, 152, 152], [-420, -150, 0.2, 152], [150, 420, 152, 0.2]].forEach(function (t, k) {
        dalle(t[0], t[1], t[2], t[3], -30, 30, C('#56565c')); dalle(t[0], t[1], t[2] + 0.6, t[3] + 0.6, -1, 1, C('#d8b048'));
        [-30, 30].forEach(function (l) { vert(t[0], t[1], t[2] - (k ? 0 : 16), t[3] - (k ? 0 : 16), l, k ? 9 : 25, k ? 9 : 25, BETON); if (k) vert(t[0], t[1], -0.5, -0.5, l * 1.02, t[2], t[3], C(TERRE[clim(b.x, b.y)], 0.85)); });
        if (!k) { dalle(t[0], t[1], 136, 136, -30, 30, BETON_O); }
      });
      [-134, 134].forEach(function (d) { [-18, 18].forEach(function (l) { var m = tr(d, l); un.cyl(m[0], m[1], 9, 9, 0, 137, 10, BETON, 0); }); });
    }
    /* chantier sur la bande d'arrêt : cônes, barrière rayée, engin */
    for (s = 3300; s < h.len - 800; s += 5200) {
      if (s < s0 || s >= s1) continue; var cl = ligne(h, s, s + 240, 40);
      cl.forEach(function (c) { var m = pos(c, 93); un.cyl(m[0], m[1], 3.2, 0.6, 0.3, 9, 7, C('#e8641e'), 1); un.cyl(m[0], m[1], 2.1, 1.7, 3.6, 5.6, 7, C('#f0f0e8'), 0); });
      var e = cl[cl.length - 1], g1 = pos(e, 150); un.boite(g1[0] - 16, 3, g1[1] - 12, g1[0] + 16, 20, g1[1] + 12, C('#d9a21c')); un.boite(g1[0] - 6, 20, g1[1] - 8, g1[0] + 10, 34, g1[1] + 8, C('#b98812')); un.barre([g1[0], 22, g1[1]], [g1[0] - 30, 46, g1[1] + 8], 3, C('#d9a21c'));
    }
    /* végétation des bas-côtés */
    for (s = s0; s < s1; s += 46) {
      if (s < 250 || s > h.len - 250) continue; var v = ligne(h, s, s + 1, 2)[0];
      [-1, 1].forEach(function (c) {
        if (r() < 0.25) return; var d = 130 + r() * 190, m = [v.x + v.nx * d * c + v.tx * (r() - 0.5) * 40, v.y + v.ny * d * c + v.ty * (r() - 0.5) * 40], tx = Math.floor(m[0] / T), ty = Math.floor(m[1] / T);
        if (!terreA(tx, ty) || A.zoneDe(m[0], m[1], 40) || V.tileAt(m[0], m[1]) !== V.GRASS) return; var e = VERGE[clim(m[0], m[1])]; bois.planter(e[(r() * e.length) | 0], m[0], m[1], 0.75 + r() * 0.6, r() * 6);
      });
    }
    sac.verser(gr); ajouter(gr, pa, M.pan); bois.verser(gr, false); return gr;
  }
  A.HW.forEach(function (h) {
    for (var s0 = 0; s0 < h.len; s0 += 1500) (function (s0) {
      var s1 = Math.min(h.len, s0 + 1500), L = ligne(h, s0, s1, 250), x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; L.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.y); z1 = Math.max(z1, p.y); });
      item(x0 - 200, z0 - 200, x1 + 200, z1 + 200, 2600, function () { return habiller(h, s0, s1); });
    })(s0);
  });

  /* ---------- la campagne : bosquets selon le climat ---------- */
  var CASE = 1792;
  function campagne(x0, z0) {
    var gr = new THREE.Group(), bois = new Bois(), r = alea((x0 * 31 + z0) | 0 || 5), i, k;
    for (i = 0; i < 34; i++) {
      var x = x0 + r() * CASE, z = z0 + r() * CASE, kl = clim(x, z), e = VERGE[kl], nb = kl === 'desert' ? 1 + (r() * 3 | 0) : 2 + (r() * 6 | 0), es = e[(r() * e.length) | 0];
      for (k = 0; k < nb; k++) {
        var px = x + (r() - 0.5) * 150, pz = z + (r() - 0.5) * 150; if (V.tileAt(px, pz) !== V.GRASS || A.zoneDe(px, pz, 60) || A.surRoute(px, pz, 330)) continue;
        bois.planter(k % 3 === 2 ? e[(r() * e.length) | 0] : es, px, pz, 0.8 + r() * 0.9, r() * 6);
      }
    }
    bois.verser(gr, false); return gr;
  }
  for (var gz = 0; gz < W * T; gz += CASE) for (var gx = 0; gx < W * T; gx += CASE) {
    var utile = false, a1, b1; for (a1 = 0; a1 < 4 && !utile; a1++) for (b1 = 0; b1 < 4; b1++) if (terreA(Math.floor((gx + a1 * CASE / 3.01) / T), Math.floor((gz + b1 * CASE / 3.01) / T))) { utile = true; break; }
    if (utile) (function (x, z) { item(x, z, x + CASE, z + CASE, 2600, function () { return campagne(x, z); }); })(gx, gz);
  }

  /* ====================================================================== les villes */
  var SOLS = { W: null, S: '#d9c288', K: '#4e8a3a', F: '#3d6b32', D: '#bd8450' };
  var VERT = { metropole: '#55803c', riviera: '#5a9440', neon: '#48704a', desert: '#b98a56', industrie: '#6a7250', ponts: '#56804a', neige: '#d5dde4', lacs: '#4f8440', port: '#66803f', balneaire: '#66903f' };
  var ARBRES = { metropole: 'feuillu', riviera: 'palmier', neon: 'cerisier', desert: 'cactus', industrie: 'buisson', ponts: 'feuillu', neige: 'enneige', lacs: 'sapin', port: 'palmier', balneaire: 'palmier' };
  var NEONS = ['#ff3d9a', '#2fe6ff', '#b16cff', '#ffd23a', '#48ff9a'];
  function teinte(b) { return C(b.wall || '#c9c0b0', 1); }
  function hautDe(b) { return ctx.hauteur(b); }
  /* murs d'un bâtiment : quatre faces, une fenêtre tous les 16 de large et un étage tous les 18 */
  function murs(l, x0, z0, x1, z1, h0, h1, col) {
    var i, cotes = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]];
    for (i = 0; i < 4; i++) { var c = cotes[i], w = Math.hypot(c[2] - c[0], c[3] - c[1]), u = Math.max(1, Math.round(w / 20)) / 4, v = Math.max(1, Math.round((h1 - h0) / 20)) / 4; l.quad([c[0], h0, c[1]], [c[2], h0, c[3]], [c[2], h1, c[3]], [c[0], h1, c[1]], 0, 0, u, v, col); }
  }
  function acrotere(un, x0, z0, x1, z1, h, col) { un.boite(x0 - 1.5, h, z0 - 1.5, x1 + 1.5, h + 4, z0 + 2, col); un.boite(x0 - 1.5, h, z1 - 2, x1 + 1.5, h + 4, z1 + 1.5, col); un.boite(x0 - 1.5, h, z0 + 2, x0 + 2, h + 4, z1 - 2, col); un.boite(x1 - 2, h, z0 + 2, x1 + 1.5, h + 4, z1 - 2, col); }
  function batiment(sac, b, amb, r) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, h = hautDe(b), un = sac.de('uni'), lu = sac.de('lueur'), col = teinte(b), toit = C(b.roof || '#8a8078'), i;
    if (b.kind === 'repere') return;
    var mat = b.kind === 'tower' ? (amb === 'neige' || amb === 'lacs' || r() < 0.55 ? 'verre' : 'mur') : b.kind === 'hangar' ? 'tole' : amb === 'industrie' || amb === 'ponts' || amb === 'port' ? 'brique' : 'mur';
    if (b.kind === 'house' || b.kind === 'villa') {
      var m = 10 + r() * 8, a = x0 + m, bb = z0 + m, c = x1 - m, d = z1 - m, he = Math.max(30, h);
      murs(sac.de(amb === 'ponts' || amb === 'neige' ? 'brique' : 'mur'), a, bb, c, d, TR, he, col);
      if (amb === 'desert' || amb === 'riviera' && b.kind === 'villa') { O.plan(un, a, bb, c, d, he, C(b.roof || '#c9a27a', 1.1)); acrotere(un, a, bb, c, d, he, col); un.boite(a - 2, he * 0.55, d, c + 2, he * 0.55 + 2.5, d + 12, col); }
      else {
        var hz = he + (amb === 'neige' ? 30 : 20), mz = (bb + d) / 2, o = 5, neige = amb === 'neige';
        un.quad([a - o, he - 2, d + o], [c + o, he - 2, d + o], [c + o, hz, mz], [a - o, hz, mz], 0, 0, 1, 1, neige ? C('#e4eaf0') : toit);
        un.quad([c + o, he - 2, bb - o], [a - o, he - 2, bb - o], [a - o, hz, mz], [c + o, hz, mz], 0, 0, 1, 1, neige ? C('#cfd8e2') : C(b.roof || '#8a8078', 0.82));
        un.trig([a, he, d], [a, hz - 3, mz], [a, he, bb], col); un.trig([c, he, bb], [c, hz - 3, mz], [c, he, d], col);
        un.boite(a + 8, he, mz - 12, a + 16, hz + 8, mz - 4, C('#8a5a48'));
      }
      un.boite((a + c) / 2 - 6, TR, d, (a + c) / 2 + 6, TR + 19, d + 1.5, C('#5a3f30'), 62);
      return;
    }
    if (b.kind === 'tower' && h > 190 && r() < 0.6) { // tour en retraits
      var h1 = h * (0.55 + r() * 0.15), e = Math.min(b.w, b.h) * T * 0.16;
      murs(sac.de(mat), x0 + 6, z0 + 6, x1 - 6, z1 - 6, TR, h1, col); O.plan(un, x0 + 6, z0 + 6, x1 - 6, z1 - 6, h1, C('#6a6e76')); acrotere(un, x0 + 6, z0 + 6, x1 - 6, z1 - 6, h1, toit);
      murs(sac.de(mat), x0 + 6 + e, z0 + 6 + e, x1 - 6 - e, z1 - 6 - e, h1, h, col); O.plan(un, x0 + 6 + e, z0 + 6 + e, x1 - 6 - e, z1 - 6 - e, h, C('#585c64')); acrotere(un, x0 + 6 + e, z0 + 6 + e, x1 - 6 - e, z1 - 6 - e, h, toit);
      if (r() < 0.5) { un.cyl((x0 + x1) / 2, (z0 + z1) / 2, 2, 0.6, h, h + 46, 5, C('#c8ccd2'), 1); lu.boite((x0 + x1) / 2 - 1.5, h + 46, (z0 + z1) / 2 - 1.5, (x0 + x1) / 2 + 1.5, h + 49, (z0 + z1) / 2 + 1.5, C('#ff4040')); }
    } else {
      var m2 = b.kind === 'hangar' ? 4 : 3;
      murs(sac.de(mat), x0 + m2, z0 + m2, x1 - m2, z1 - m2, TR, h, col);
      if (b.kind === 'hangar' && r() < 0.5) { // toit en dents de scie
        var n = Math.max(2, Math.round((x1 - x0) / 60)), pas = (x1 - x0 - 8) / n;
        for (i = 0; i < n; i++) { var u = x0 + 4 + i * pas; un.quad([u, h, z1 - 4], [u + pas, h + 16, z1 - 4], [u + pas, h + 16, z0 + 4], [u, h, z0 + 4], 0, 0, 1, 1, toit); un.quad([u + pas, h, z1 - 4], [u + pas, h, z0 + 4], [u + pas, h + 16, z0 + 4], [u + pas, h + 16, z1 - 4], 0, 0, 1, 1, C('#9ab8c8')); un.trig([u, h, z1 - 4], [u + pas, h, z1 - 4], [u + pas, h + 16, z1 - 4], col); un.trig([u + pas, h, z0 + 4], [u, h, z0 + 4], [u + pas, h + 16, z0 + 4], col); }
      } else {
        O.plan(un, x0 + m2, z0 + m2, x1 - m2, z1 - m2, h, C('#77757a', 0.9 + r() * 0.3)); acrotere(un, x0 + m2, z0 + m2, x1 - m2, z1 - m2, h, toit);
        for (i = 0; i < 3; i++) { var px = x0 + 12 + r() * (x1 - x0 - 34), pz = z0 + 12 + r() * (z1 - z0 - 34); un.boite(px, h, pz, px + 10 + r() * 12, h + 5 + r() * 7, pz + 10 + r() * 10, C('#9a9ea4')); }
      }
    }
    if (b.kind === 'shop' || b.kind === 'tower') { // rez-de-chaussée : vitrines et auvents colorés
      var av = C(NEONS[(r() * 5) | 0], amb === 'neon' ? 1 : 0.45);
      un.boite(x0 + 10, TR, z1 - 2.6, x1 - 10, TR + 15, z1 - 1.8, C('#26343f'), 62); un.boite(x0 + 6, TR + 17, z1 - 3, x1 - 6, TR + 21, z1 + 9, av);
      un.boite(x0 + 10, TR, z0 + 1.8, x1 - 10, TR + 15, z0 + 2.6, C('#26343f'), 62);
    }
    if (amb === 'neon' && h > 60) {
      var nc = C(NEONS[(r() * 5) | 0]), nc2 = C(NEONS[(r() * 5) | 0]), yb = 30 + r() * (h - 50);
      lu.boite(x0 + 1.5, TR + 24, z1 - 3, x0 + 4.5, h - 4, z1 + 0.5, nc); lu.boite(x0 + 2, yb, z1 - 3, x1 - 2, yb + 3.5, z1, nc2); lu.boite(x1 - 4.5, TR + 24, z0 - 0.5, x1 - 1.5, h - 4, z0 + 3, nc);
    }
    if (amb === 'riviera' && b.kind === 'tower') for (i = 40; i < h - 20; i += 40) un.boite(x0 - 2, i, z0 - 2, x1 + 2, i + 3, z1 + 2, C('#f0e6d4', 0.8));
  }
  /* enseignes des commerces et lieux : lettres peintes, une toile par ville */
  function enseignes(gr, v, lieux) {
    if (!lieux.length) return; var c = O.toile(1024, 64 * Math.ceil(lieux.length / 2)), g = c.getContext('2d'), l = new Lot(64), H = c.height;
    var COL = { hopital: '#b3243a', police: '#1f3f8a', shop: '#a3541a', drop: '#3a3f48', planque: '#2f6a4a', garage: '#5a3a7a', maison: '#2a6a78', villa: '#8a6a1a', entrepot: '#57503a', usine: '#444c38' };
    lieux.forEach(function (p, i) {
      var x = i % 2 * 512, y = Math.floor(i / 2) * 64; g.fillStyle = COL[p.type] || '#8a2f5a'; g.fillRect(x, y, 512, 64); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, 504, 56);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; var t = 34; do { g.font = 'bold ' + t-- + 'px Arial, sans-serif'; } while (g.measureText(p.name).width > 480 && t > 14); g.fillText(p.name, x + 256, y + 34);
      var b = plan.blds[p.bld]; if (!b) return; var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, dx = p.door.x - (x0 + x1) / 2, dz = p.door.y - (z0 + z1) / 2, horiz = Math.abs(dx) > Math.abs(dz), larg = Math.min(88, (horiz ? z1 - z0 : x1 - x0) - 8), ht = larg / 6.5;
      var o = { u0: x / 1024, u1: (x + 512) / 1024, v0: 1 - (y + 64) / H, v1: 1 - y / H }, hy = TR + 24, F0 = O.cadre(horiz ? (dx > 0 ? 1 : 3) : (dz > 0 ? 0 : 2), x0, z0, x1, z1), u = O.uDe(F0, p.door.x, p.door.y);
      u = Math.max(larg / 2 + 2, Math.min(F0.L - larg / 2 - 2, u)); O.image(l, F0, o, u - larg / 2, hy, u + larg / 2, hy + ht, 2);
    });
    var tx = O.texture(c, true, false), m = lam({ map: tx, emissiveMap: tx, emissive: 0x555555 }); ajouter(gr, l, m); gr.userData.propre = [m, tx];
  }
  /* repères propres à chaque ville (grande silhouette) */
  function repere(sac, c, b) {
    var un = sac.de('uni'), lu = sac.de('lueur'), v = sac.de('verre'), x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, x = (x0 + x1) / 2, z = (z0 + z1) / 2, amb = c.v.amb, i, a;
    if (amb === 'metropole') { [[80, 0, 460], [56, 460, 780], [32, 780, 1000]].forEach(function (t) { murs(v, x - t[0], z - t[0], x + t[0], z + t[0], t[1] + TR, t[2], C('#a9c4d8')); O.plan(un, x - t[0], z - t[0], x + t[0], z + t[0], t[2], C('#596270')); acrotere(un, x - t[0], z - t[0], x + t[0], z + t[0], t[2], C('#d9b86a')); }); for (i = 0; i < 4; i++) { a = i * PI / 2 + PI / 4; un.barre([x + Math.cos(a) * 45, 1000, z + Math.sin(a) * 45], [x, 1090, z], 4, C('#d9b86a')); } un.cyl(x, z, 3, 0.5, 1085, 1190, 6, C('#e8e8ee'), 1); lu.boule(x, 1192, z, 6, 6, 6, 6, 4, C('#ff5040')); }
    else if (amb === 'riviera') { for (i = 0; i < 12; i++) { var k = i / 12, w = 110 * (1 - k * k * 0.9); murs(v, x - w, z - 30, x + 20, z + 30, TR + i * 46, TR + (i + 1) * 46, C('#cfe4ee')); un.boite(x - w - 3, TR + (i + 1) * 46 - 3, z - 33, x + 23, TR + (i + 1) * 46, z + 33, C('#f4efe6')); } un.barre([x + 26, TR, z], [x + 30, 620, z], 7, C('#f0ece4')); un.cyl(x - 20, z, 44, 44, 556, 562, 14, C('#e0785a'), 1); }
    else if (amb === 'neon') { un.cyl(x, z, 26, 12, TR, 520, 10, C('#d8dbe6'), 0); [[300, 70], [420, 50]].forEach(function (d) { un.cyl(x, z, d[1], d[1] * 0.75, d[0], d[0] + 26, 14, C('#5a5f7a'), 3); lu.anneau(x, z, d[1] + 0.5, d[1] + 3, d[0] + 12, 18, C('#2fe6ff')); }); un.cyl(x, z, 6, 1, 520, 660, 6, C('#c8ccda'), 1); lu.boule(x, 662, z, 8, 8, 8, 8, 5, C('#ff3d9a')); for (i = 0; i < 4; i++) { var py = TR + i * 30, pw = 62 - i * 11; un.boite(x + 90 - pw * 0.6, py, z + 40 - pw * 0.6, x + 90 + pw * 0.6, py + 22, z + 40 + pw * 0.6, C('#a8342c')); un.cyl(x + 90, z + 40, pw * 1.2, pw * 0.5, py + 22, py + 32, 4, C('#2c3440'), 1, 0, PI / 4); } }
    else if (amb === 'desert') { un.cyl(x, z, 110, 110, TR, 14, 20, C('#b59a78'), 1); un.cyl(x, z, 16, 12, 14, 120, 8, C('#d8d0c0'), 1); un.cyl(x, z, 20, 120, 120, 190, 20, C('#e8e2d4'), 0); un.cyl(x, z, 120, 122, 190, 194, 20, C('#b8502c'), 0); for (i = 0; i < 3; i++) { a = i * 2.094; un.barre([x + Math.cos(a) * 100, 188, z + Math.sin(a) * 100], [x, 250, z], 3, C('#9a9088')); } lu.boule(x, 252, z, 7, 7, 7, 6, 4, C('#ff6040')); }
    else if (amb === 'industrie') { [[-70, -30, 420], [-20, 50, 520], [60, -40, 360]].forEach(function (d) { un.cyl(x + d[0], z + d[1], 20, 14, TR, d[2], 12, C('#9a6a58'), 0); [0.84, 0.94].forEach(function (k) { un.cyl(x + d[0], z + d[1], 15.8, 15.6, d[2] * k, d[2] * k + 14, 12, C('#e8e4dc'), 0); }); }); [[70, 60], [20, -90]].forEach(function (d) { un.boule(x + d[0], 70, z + d[1], 52, 52, 52, 14, 10, C('#c8ccd0')); for (i = 0; i < 4; i++) { a = i * PI / 2; un.barre([x + d[0] + Math.cos(a) * 40, TR, z + d[1] + Math.sin(a) * 40], [x + d[0] + Math.cos(a) * 40, 60, z + d[1] + Math.sin(a) * 40], 3, C('#6a7078')); } }); un.cyl(x - 80, z + 70, 44, 30, TR, 170, 12, C('#7a5a4a'), 1); }
    else if (amb === 'ponts') { murs(sac.de('brique'), x - 34, z - 34, x + 34, z + 34, TR, 360, C('#c99a78')); [360, 372].forEach(function (y) { un.boite(x - 40, y, z - 40, x + 40, y + 6, z + 40, C('#e8ddc8')); }); murs(sac.de('brique'), x - 26, z - 26, x + 26, z + 26, 378, 450, C('#d8c4a4')); [[0, 27.2, 1, 0], [27.2, 0, 0, -1], [0, -27.2, -1, 0], [-27.2, 0, 0, 1]].forEach(function (d) { var cx = x + d[0], cz = z + d[1], rx = d[2], rz = d[3]; lu.quad([cx - rx * 17, 396, cz - rz * 17], [cx + rx * 17, 396, cz + rz * 17], [cx + rx * 17, 430, cz + rz * 17], [cx - rx * 17, 430, cz - rz * 17], 0, 0, 1, 1, C('#f4ecd0')); }); un.cyl(x, z, 40, 0.5, 450, 560, 4, C('#3a6a5a'), 0, 0, PI / 4); }
    else if (amb === 'neige') { murs(sac.de('brique'), x - 90, z - 40, x + 90, z + 40, TR, 90, C('#b08060')); un.quad([x - 100, 84, z + 54], [x + 100, 84, z + 54], [x + 100, 165, z], [x - 100, 165, z], 0, 0, 1, 1, C('#e8eef4')); un.quad([x + 100, 84, z - 54], [x - 100, 84, z - 54], [x - 100, 165, z], [x + 100, 165, z], 0, 0, 1, 1, C('#d4dce6')); un.trig([x - 90, 90, z + 40], [x - 90, 160, z], [x - 90, 90, z - 40], C('#8a5a40')); un.trig([x + 90, 90, z - 40], [x + 90, 160, z], [x + 90, 90, z + 40], C('#8a5a40')); for (i = 0; i < 8; i++) { var p0 = i / 8, p1 = (i + 1) / 8, f = function (k) { return 30 + 330 * (1 - k) * (1 - k); }; un.quad([x - 130 - 18, f(p1), z - 130 + p1 * 240], [x - 130 + 18, f(p1), z - 130 + p1 * 240], [x - 130 + 18, f(p0), z - 130 + p0 * 240], [x - 130 - 18, f(p0), z - 130 + p0 * 240], 0, 0, 1, 1, C('#f0f4f8')); if (i % 2 === 0) un.boite(x - 134, TR, z - 130 + p0 * 240, x - 126, f(p0) - 3, z - 122 + p0 * 240, C('#7a5038')); } }
    else if (amb === 'lacs') { murs(sac.de('mur'), x - 28, z - 28, x + 28, z + 28, TR, 250, C('#e8dcc0')); un.boite(x - 33, 250, z - 33, x + 33, 258, z + 33, C('#8a6a4a')); un.cyl(x, z, 34, 0.5, 258, 370, 8, C('#4a7a8a'), 0); lu.quad([x - 14, 200, z + 28.6], [x + 14, 200, z + 28.6], [x + 14, 228, z + 28.6], [x - 14, 228, z + 28.6], 0, 0, 1, 1, C('#f4ecd0')); murs(sac.de('brique'), x + 40, z - 30, x + 110, z + 30, TR, 70, C('#a8805a')); un.cyl(x + 75, z, 52, 0.5, 70, 112, 4, C('#7a3a2a'), 0, 0, PI / 4); for (i = 0; i < 12; i++) { a = i * PI / 6; un.barre([x + 75, 42, z + 36], [x + 75 + Math.cos(a) * 40, 42 + Math.sin(a) * 40, z + 36], 2.2, C('#5a4030')); } }
    else if (amb === 'port') { un.cyl(x, z, 16, 14, TR, 300, 10, C('#d0ccc4'), 0); un.cyl(x, z, 34, 44, 300, 336, 8, C('#38586a'), 3); un.cyl(x, z, 48, 30, 336, 348, 8, C('#e8e4dc'), 1); un.cyl(x, z, 2, 1, 348, 410, 5, C('#c04030'), 1); [-95, 95].forEach(function (d) { [[-22, -30], [22, -30], [-22, 30], [22, 30]].forEach(function (q) { un.barre([x + d + q[0], TR, z + q[1]], [x + d + q[0] * 0.7, 190, z + q[1] * 0.7], 4, C('#d88a1c')); }); un.boite(x + d - 20, 188, z - 24, x + d + 20, 204, z + 24, C('#d88a1c')); un.barre([x + d, 200, z - 120], [x + d, 200, z + 150], 6, C('#b8741a')); }); }
    else { for (i = 0; i < 6; i++) un.cyl(x, z, 34 - i * 2.6, 31.4 - i * 2.6, TR + i * 52, TR + (i + 1) * 52, 14, C(i % 2 ? '#c83a30' : '#f0ece4'), 0); un.cyl(x, z, 26, 26, 314, 318, 14, C('#38404a'), 1); un.cyl(x, z, 14, 14, 318, 350, 10, C('#4a5a68'), 0); lu.cyl(x, z, 12, 12, 322, 346, 10, C('#fff2b0'), 0); un.cyl(x, z, 20, 1, 350, 378, 10, C('#c83a30'), 0); for (i = 0; i < 16; i++) { a = i * PI / 8; var a2 = a + PI / 8, cxr = x + 140, R = 110, cy0 = 135; un.barre([cxr + Math.cos(a) * R, cy0 + Math.sin(a) * R, z], [cxr + Math.cos(a2) * R, cy0 + Math.sin(a2) * R, z], 2.4, C('#e8e8ee')); un.barre([cxr, cy0, z], [cxr + Math.cos(a) * R, cy0 + Math.sin(a) * R, z], 1.2, C('#b8bcc8')); lu.boule(cxr + Math.cos(a) * R, cy0 + Math.sin(a) * R - 10, z, 6, 6, 6, 6, 4, C(NEONS[i % 5])); } un.barre([x + 100, TR, z], [x + 140, 135, z], 4, C('#c8ccd4')); un.barre([x + 180, TR, z], [x + 140, 135, z], 4, C('#c8ccd4')); }
  }
  /* rues, trottoirs, bâtiments et objets d'un carré de 3 × 3 blocs */
  function quartier(c, ci, cj) {
    var gr = new THREE.Group(), sac = new Sac(), r = alea(c.k * 1000 + cj * 31 + ci + 1), amb = c.v.amb, n = c.n, q = 3 * P;
    var tx0 = c.tx + ci * q, ty0 = c.ty + cj * q, tx1 = Math.min(c.tx + n * P + 2, tx0 + q + ((ci + 1) * 3 >= n ? 2 : 0)), ty1 = Math.min(c.ty + n * P + 2, ty0 + q + ((cj + 1) * 3 >= n ? 2 : 0));
    var x, y, i, j;
    function tuile(tx, ty) { return plan.tiles[ty * W + tx]; }
    function genre(tx, ty) { var v = tuile(tx, ty); if (v === V.ROAD) return 'r'; if (v === V.WATER) return 'w'; if (v === V.WALK || v === V.BUILD) return 't'; var bi = Math.floor((tx - c.tx) / P), bj = Math.floor((ty - c.ty) / P), b = (c.v.blocs[bj] || '')[bi]; return SOLS[b] ? b : v === V.PLAZA ? 't' : 'K'; }
    for (y = ty0; y < ty1; y++) {
      x = tx0;
      while (x < tx1) {
        var g = genre(x, y), x2 = x + 1; while (x2 < tx1 && genre(x2, y) === g) x2++;
        if (g === 'r') O.plan(sac.de('rue'), x * T, y * T, x2 * T, (y + 1) * T, 0.25, [1, 1, 1]);
        else if (g === 't') O.plan(sac.de('trottoir'), x * T, y * T, x2 * T, (y + 1) * T, TR, C(amb === 'neige' ? '#e8ecf2' : amb === 'riviera' || amb === 'balneaire' ? '#f4ddc4' : amb === 'neon' ? '#b8bcd0' : amb === 'desert' ? '#e4cba4' : '#ffffff'));
        else if (g !== 'w') O.plan(sac.de('sol'), x * T, y * T, x2 * T, (y + 1) * T, TR, C(g === 'K' || g === 'F' ? VERT[amb] : SOLS[g], 1.1));
        x = x2;
      }
    }
    /* bordures : un ressaut entre chaussée et trottoir, un quai au bord de l'eau */
    var un = sac.de('uni'), bord = C('#c9c4b8');
    for (y = ty0; y < ty1; y++) for (x = tx0; x < tx1; x++) {
      if (tuile(x, y) === V.ROAD || tuile(x, y) === V.WATER) continue;
      var vois = [[0, -1, x, y, x + 1, y], [0, 1, x + 1, y + 1, x, y + 1], [-1, 0, x, y + 1, x, y], [1, 0, x + 1, y, x + 1, y + 1]];
      for (i = 0; i < 4; i++) { var s = vois[i], v = tuile(x + s[0], y + s[1]); if (v !== V.ROAD && v !== V.WATER) continue; var bas = v === V.WATER ? -10 : 0.2; un.quad([s[4] * T, bas, s[5] * T], [s[2] * T, bas, s[3] * T], [s[2] * T, TR, s[3] * T], [s[4] * T, TR, s[5] * T], 0, 0, 1, 1, v === V.WATER ? C('#8f887a') : bord); }
    }
    /* marquages : double ligne centrale, rives, passages piétons et lignes d'arrêt */
    var mq = sac.de('marque'), JAUNE = C('#e8b43c'), BL = C('#e8e6de');
    function trait(x0, z0, x1, z1, col) { O.plan(mq, x0, z0, x1, z1, 0.45, col); }
    for (i = ci * 3; i <= n && i <= ci * 3 + ((ci + 1) * 3 >= n ? 3 : 2); i++) for (j = cj * 3; j <= n && j <= cj * 3 + ((cj + 1) * 3 >= n ? 3 : 2); j++) {
      var nx = (c.tx + i * P + 1) * T, nz = (c.ty + j * P + 1) * T, k;
      if (i < n && V.tileAt(nx + P * T / 2, nz) === V.ROAD) { // vers l'est
        var a = nx + T + 26, b = nx + P * T - T - 26; trait(a, nz - 2.4, b, nz - 1, JAUNE); trait(a, nz + 1, b, nz + 2.4, JAUNE); trait(a, nz - 29, b, nz - 27.6, BL); trait(a, nz + 27.6, b, nz + 29, BL);
        for (k = -26; k < 26; k += 9) { trait(nx + T + 3, nz + k, nx + T + 19, nz + k + 4.6, BL); trait(nx + P * T - T - 19, nz + k, nx + P * T - T - 3, nz + k + 4.6, BL); } trait(a - 4, nz + 2.4, a - 1, nz + 28, BL); trait(b + 1, nz - 28, b + 4, nz - 2.4, BL);
      }
      if (j < n && V.tileAt(nx, nz + P * T / 2) === V.ROAD) { // vers le sud
        var a2 = nz + T + 26, b2 = nz + P * T - T - 26; trait(nx - 2.4, a2, nx - 1, b2, JAUNE); trait(nx + 1, a2, nx + 2.4, b2, JAUNE); trait(nx - 29, a2, nx - 27.6, b2, BL); trait(nx + 27.6, a2, nx + 29, b2, BL);
        for (k = -26; k < 26; k += 9) { trait(nx + k, nz + T + 3, nx + k + 4.6, nz + T + 19, BL); trait(nx + k, nz + P * T - T - 19, nx + k + 4.6, nz + P * T - T - 3, BL); } trait(nx - 28, a2 - 4, nx - 2.4, a2 - 1, BL); trait(nx + 2.4, b2 + 1, nx + 28, b2 + 4, BL);
      }
    }
    /* bâtiments */
    var bx0 = tx0, bx1 = tx0 + q, by0 = ty0, by1 = ty0 + q, lieux = [];
    plan.blds.forEach(function (b) { if (b.v !== c.k || b.x < bx0 || b.x >= bx1 || b.y < by0 || b.y >= by1) return; if (b.kind === 'repere') repere(sac, c, b); else batiment(sac, b, amb, alea(b.x * 131 + b.y + 3)); });
    plan.places.forEach(function (p) { var b = plan.blds[p.bld]; if (b && b.v === c.k && b.x >= bx0 && b.x < bx1 && b.y >= by0 && b.y < by1) lieux.push(p); });
    function dans(o) { return o.v === c.k && o.x >= bx0 * T && o.x < bx1 * T && o.y >= by0 * T && o.y < by1 * T; }
    /* objets */
    var bois = new Bois();
    plan.trees.forEach(function (t) { if (!dans(t)) return; var e = ARBRES[amb]; if (amb === 'riviera' && r() < 0.25) e = 'feuillu'; if (amb === 'metropole' && r() < 0.3) e = 'palmier'; if (amb === 'neige' && r() < 0.4) e = 'sapin'; bois.planter(e, t.x, t.y, 0.75 + r() * 0.5, r() * 6, TR); if (r() < 0.35) bois.planter('buisson', t.x + 14, t.y + 9, 0.7, r() * 6, TR); });
    plan.decos.forEach(function (d) {
      if (!dans(d)) return; var x = d.x, z = d.y, i;
      if (d.k === 'chimney') { un.cyl(x, z, 11, 8, TR, 210, 10, C('#9a6a58'), 1); un.cyl(x, z, 9.4, 9.2, 180, 194, 10, C('#e8e4dc'), 0); }
      else if (d.k === 'crane') { un.boite(x - 4, TR, z - 4, x + 4, 170, z + 4, C('#d88a1c')); un.barre([x, 168, z], [x + 110, 170, z], 3, C('#d88a1c')); un.barre([x, 168, z], [x - 40, 166, z], 3, C('#d88a1c')); un.boite(x - 46, 150, z - 8, x - 30, 164, z + 8, C('#4a4a50')); un.barre([x + 80, 168, z], [x + 80, 100, z], 0.7, C('#222')); }
      else if (d.k === 'boat') { un.boite(x - 26, -7, z - 9, x + 22, 2, z + 9, C('#e8e4dc')); un.boite(x - 10, 2, z - 6, x + 8, 9, z + 6, C('#3a6a8a')); }
      else if (d.k === 'fountain') { un.cyl(x, z, 34, 34, TR, 9, 14, C('#c8c2b4'), 1); un.cyl(x, z, 29, 29, 9, 9.4, 14, C('#4a9ab8'), 1); un.cyl(x, z, 6, 4, 9, 30, 8, C('#d8d2c4'), 1); un.cyl(x, z, 14, 14, 26, 29, 10, C('#d8d2c4'), 1); }
      else if (d.k === 'pool') { O.plan(un, x - 26, z - 17, x + 26, z + 17, TR + 0.5, C('#e8e4da')); O.plan(un, x - 21, z - 12, x + 21, z + 12, TR + 0.9, C('#3ab4d4')); }
      else if (d.k === 'parasol') { var col = C(NEONS[(r() * 5) | 0], 0.7); un.cyl(x, z, 0.9, 0.9, TR, 22, 5, C('#e8e4da'), 0); un.cyl(x, z, 17, 0.5, 20, 29, 8, col, 0); for (i = 0; i < 2; i++) un.boite(x - 14 + i * 20, TR, z + 6, x - 6 + i * 20, TR + 3, z + 22, C('#f4f0e6')); }
    });
    /* lampadaires, feux et bancs */
    var lu = sac.de('lueur');
    plan.lamps.forEach(function (l) {
      if (!dans(l)) return; if (V.tileAt(l.x, l.y) === V.ROAD) return;
      var dx = V.tileAt(l.x + 30, l.y) === V.ROAD ? 1 : V.tileAt(l.x - 30, l.y) === V.ROAD ? -1 : 0, dz = dx ? 0 : V.tileAt(l.x, l.y + 30) === V.ROAD ? 1 : -1, acier = C(amb === 'neon' ? '#4a4f68' : '#4c545c');
      un.cyl(l.x, l.y, 1.7, 1.2, TR, 62, 6, acier, 0); un.barre([l.x, 60, l.y], [l.x + dx * 18, 65, l.y + dz * 18], 1, acier); un.boite(l.x + dx * 18 - 3.5, 62.5, l.y + dz * 18 - 3.5, l.x + dx * 18 + 3.5, 65.5, l.y + dz * 18 + 3.5, acier, 63); lu.boite(l.x + dx * 18 - 2.5, 61.6, l.y + dz * 18 - 2.5, l.x + dx * 18 + 2.5, 62.4, l.y + dz * 18 + 2.5, C('#fff0c4'), 1);
      if (r() < 0.3) { var bx = l.x + (dz ? 22 : 0), bz = l.y + (dx ? 22 : 0); un.boite(bx - 8, TR + 3, bz - 2.5, bx + 8, TR + 5, bz + 2.5, C('#8a5a36')); un.boite(bx - 7, TR, bz - 2, bx - 5, TR + 3, bz + 2, C('#333')); un.boite(bx + 5, TR, bz - 2, bx + 7, TR + 3, bz + 2, C('#333')); }
    });
    sac.verser(gr); bois.verser(gr, true); enseignes(gr, c.v, lieux); return gr;
  }
  A.VD.forEach(function (c) {
    var k = Math.ceil(c.n / 3), i, j;
    for (j = 0; j < k; j++) for (i = 0; i < k; i++) (function (i, j) { var x0 = c.x0 + i * 3 * P * T, z0 = c.y0 + j * 3 * P * T; item(x0, z0, Math.min(c.x0 + c.w, x0 + 3 * P * T), Math.min(c.y0 + c.w, z0 + 3 * P * T), 3000, function () { return quartier(c, i, j); }); })(i, j);
  });
  /* silhouette des villes, visible de loin : des volumes simples cachés à l'intérieur des vrais bâtiments */
  for (var vi = 0; vi < A.VD.length; vi++) {
    var cv = A.VD[vi], sil = new Lot(64);
    plan.blds.forEach(function (b) {
      if (b.v !== cv.k) return; var h = hautDe(b), m = b.kind === 'house' || b.kind === 'villa' ? 20 : 9;
      if (b.kind === 'repere') { var x = (b.x + b.w / 2) * T, z = (b.y + b.h / 2) * T; sil.boite(x - 10, TR, z - 10, x + 10, 280, z + 10, C('#9aa4b4')); return; }
      if (h < 24) return; sil.boite(b.x * T + m, TR, b.y * T + m, (b.x + b.w) * T - m, h - 3, (b.y + b.h) * T - m, C(b.wall || '#c9c0b0', 0.8), 62);
    });
    O.plan(sil, cv.x0, cv.y0, cv.x0 + cv.w, cv.y0 + cv.w, -0.1, C(cv.v.amb === 'neige' ? '#c4ccd4' : cv.v.amb === 'desert' ? '#a87c54' : '#6a6a6c'));
    ajouter(fixe, sil, M.uni);
    yield;
  }

  /* ====================================================================== charger et libérer autour du joueur */
  function foyer() { var st = BetonUI && BetonUI.state && BetonUI.state(); if (st && st.player) { var p = V.playerPos(st); return p; } return { x: plan.spawn.x, y: plan.spawn.y }; }
  function distance(it, p) { return Math.hypot(Math.max(it.x0 - p.x, 0, p.x - it.x1), Math.max(it.z0 - p.y, 0, p.y - it.z1)); }
  function poser(it) { it.g = it.faire(); it.g.traverse(function (m) { m.matrixAutoUpdate = false; if (!m.isInstancedMesh) m.updateMatrix(); }); racine.add(it.g); it.g.updateMatrixWorld(true); }
  function retirer(it) {
    racine.remove(it.g); it.g.traverse(function (m) { if (m.isInstancedMesh) { m.dispose(); m.geometry.dispose(); } else if (m.geometry) m.geometry.dispose(); });
    if (it.g.userData.propre) it.g.userData.propre.forEach(function (o) { o.dispose(); }); it.g = null;
  }
  function prochain(p, marge) { var m = null, d0 = Infinity, i; for (i = 0; i < items.length; i++) { var it = items[i]; if (it.g) continue; var d = distance(it, p); if (d < Math.min(it.rayon, marge) && d < d0) { d0 = d; m = it; } } return m; }
  var occupe = false, t = 0, pos0 = foyer();
  /* ce qui est tout près avant de jouer */
  var it0; while ((it0 = prochain(pos0, 1500))) { poser(it0); yield; }
  function* remplir() { var it; try { while ((it = prochain(foyer(), 1e9))) { poser(it); yield; } } finally { occupe = false; } }
  function lancer() { if (occupe || !prochain(foyer(), 1e9)) return; occupe = true; ctx.chantier.tache('monde', remplir(), { rang: 5, groupe: 'region' }); }
  var nuitAv = -1;
  return {
    maj: function (v) {
      var nuit = ctx.nuit == null ? 0 : ctx.nuit;
      if (Math.abs(nuit - nuitAv) > 0.02) { nuitAv = nuit; Object.keys(F).forEach(function (k) { M[k].emissive.setScalar(nuit * 0.9); }); M.pan.emissive.setScalar(0.16 + nuit * 0.35); M.lueur.color.setScalar(0.55 + nuit * 0.7); }
      t -= v.dt || 0.016; if (t > 0) return; t = 0.25;
      var p = v.demo || v.film ? { x: v.x, y: v.y } : foyer();
      items.forEach(function (it) { if (it.g && distance(it, p) > it.rayon + 700) retirer(it); });
      lancer();
      /* au loin, les petits détails ne se voient plus : on ne les dessine pas */
    },
    manque: function (rayon) { var p = foyer(); return items.some(function (it) { return !it.g && distance(it, p) < rayon; }); },
    secteurs: { lancer: lancer },
    bilan: function () { return { morceaux: items.length, poses: items.filter(function (i) { return i.g; }).length }; },
    liberer: function () { items.forEach(function (it) { if (it.g) retirer(it); }); [texAuto, texRue, texTrottoir, texSol, texPan].forEach(function (x) { x.dispose(); }); Object.keys(ESPECES).forEach(function (k) { ESPECES[k].dispose(); }); }
  };
};
