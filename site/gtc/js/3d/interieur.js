/* Grand Thune City 3D — partie « interieur » : la vue du conducteur.
 * L'habitacle est une petite scène à part, dessinée par-dessus la route (profondeur remise à zéro) : rien ne le traverse et la ville n'y coûte rien.
 * Il se construit d'après la fiche « habiter » du modèle (pare-brise, toit, largeur), donc chaque voiture a le sien.
 * Repère du modèle : +X vers l'avant, +Y vers le haut, +Z côté droit ; le conducteur est à gauche.
 */
GTC3D.parties.interieur = function (ctx) {
  'use strict';
  var THREE = ctx.THREE, V = ctx.V, PI = Math.PI, abs = Math.abs, min = Math.min, max = Math.max;
  var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, 0.3, 200), auto = new THREE.Group(); scene.add(auto);
  var hemi = new THREE.HemisphereLight(0xdfe8ff, 0x4a3c30, 0.75), soleil = new THREE.DirectionalLight(0xffe2b8, 0.7), lampe = new THREE.PointLight(0x7affc8, 0, 14, 2);
  scene.add(hemi, soleil);

  function mat(c, r, m, plus) { var o = { color: new THREE.Color(c).convertSRGBToLinear(), roughness: r, metalness: m || 0 }, k; for (k in plus) o[k] = plus[k]; return new THREE.MeshStandardMaterial(o); }
  /* grain du cuir et du plastique, peint une fois */
  var gc = document.createElement('canvas'); gc.width = gc.height = 128; var gg = gc.getContext('2d'), i, n = 7;
  gg.fillStyle = '#808080'; gg.fillRect(0, 0, 128, 128); for (i = 0; i < 2600; i++) { n = (n * 16807) % 2147483647; gg.fillStyle = n % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.18)'; gg.fillRect(n % 128, (n >> 7) % 128, 2, 2); }
  var grain = new THREE.CanvasTexture(gc); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(0.35, 0.35);
  var PLAST = mat('#3a3b42', 0.72, 0, { bumpMap: grain, bumpScale: 0.035 }), CUIR = mat('#4a2f22', 0.55, 0, { bumpMap: grain, bumpScale: 0.05 }), VOLANT = mat('#17181c', 0.45, 0, { bumpMap: grain, bumpScale: 0.03 }),
    CHROME = mat('#cfd4da', 0.22, 0.9), BOIS = mat('#6b3f1f', 0.3, 0.1), TISSU = mat('#8d8576', 0.95), NOIR = mat('#07080a', 0.9), PEAU = mat('#b9805c', 0.65), MANCHE = mat('#c9386f', 0.85);

  /* compteurs : une toile repeinte seulement quand la vitesse change */
  var cc = document.createElement('canvas'); cc.width = 512; cc.height = 200; var g = cc.getContext('2d'), tex = new THREE.CanvasTexture(cc); tex.encoding = THREE.sRGBEncoding; var vu = -1;
  function cadran(x, y, r, f, maxi, pas, titre) {
    var k, a, a0 = PI * 0.75, etendue = PI * 1.5;
    g.fillStyle = '#0b0d10'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#b9c0c8'; g.stroke();
    g.fillStyle = '#d8f5ea'; g.font = '600 15px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (k = 0; k <= maxi; k += pas) { a = a0 + etendue * k / maxi; g.fillText(k, x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68); g.fillRect(x + Math.cos(a) * r * 0.86 - 2, y + Math.sin(a) * r * 0.86 - 2, 4, 4); }
    g.font = '600 13px Arial, sans-serif'; g.fillText(titre, x, y + r * 0.42);
    a = a0 + etendue * min(1.04, f); g.strokeStyle = '#ff5a2e'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.stroke();
    g.fillStyle = '#c9ced4'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill();
  }
  function compteurs(kmh, regime) {
    var cle = kmh * 100 + Math.round(regime * 40); if (cle === vu) return; vu = cle;
    g.fillStyle = '#15171b'; g.fillRect(0, 0, 512, 200);
    cadran(136, 100, 94, kmh / 200, 200, 40, 'km/h'); cadran(376, 100, 94, regime, 7, 1, 'tr/min ×1000');
    g.fillStyle = '#8dffc8'; g.font = '700 26px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(kmh, 136, 176); tex.needsUpdate = true;
  }

  /* ---------- formes ---------- */
  function maille(geo, m, x, y, z, parent) { var o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); (parent || auto).add(o); return o; }
  function bloc(m, x, y, z, lx, ly, lz, parent) { return maille(new THREE.BoxGeometry(lx, ly, lz), m, x, y, z, parent); }
  /* profil de côté [x, y] étiré d'un bord à l'autre (de z0 à z1), arêtes arrondies */
  function profil(m, pts, z0, z1, b, parent) {
    var s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (var k = 1; k < pts.length; k++) s.lineTo(pts[k][0], pts[k][1]); b = b == null ? 0.18 : b;
    var geo = new THREE.ExtrudeGeometry(s, { depth: max(0.02, z1 - z0 - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 });
    return maille(geo, m, 0, 0, z0 + b, parent);
  }
  function barre(m, a, b, r, r2, parent) { // tige ronde de a à b
    var A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]), d = B.clone().sub(A), o = maille(new THREE.CylinderGeometry(r2 == null ? r : r2, r, d.length(), 10), m, 0, 0, 0, parent);
    o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o;
  }

  var roue, levier, essuies, oeil = [0, 0, 0], fiche = null, couleur = mat('#777777', 0.25, 0.5);
  function vider() { auto.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); while (auto.children.length) auto.remove(auto.children[0]); }
  function construire(s) {
    vider(); fiche = s;
    var h = s.habiter, A = h.A, B = h.B, D = h.D, W = h.wT + 1.5, ceint = A[1], toit = B[1], av = A[0], ar = D[0] + 2, zc = -h.wT * 0.48, k;
    oeil = [B[0] - 5.3, toit - 1.25, zc];
    /* planche de bord : casquette, bandeau de bois, aérateurs, boîte à gants */
    profil(PLAST, [[av + 0.2, ceint + 0.05], [av - 3.9, ceint - 1.35], [av - 4.6, ceint - 1.8], [av - 4.3, ceint - 2.6], [av - 3.0, ceint - 3.8], [av + 0.2, ceint - 3.8]], -W, W, 0.3);
    /* dessus : fentes de désembuage, couture, grille du haut-parleur */
    [zc, -zc].forEach(function (z) { bloc(NOIR, av - 0.7, ceint - 0.28, z, 0.34, 0.08, 4.2); }); barre(CHROME, [av - 3.85, ceint - 1.33, -W + 0.4], [av - 3.85, ceint - 1.33, W - 0.4], 0.045);
    for (k = -5; k <= 5; k++) bloc(NOIR, av - 2.0, ceint - 0.66, k * 0.34, 1.1, 0.1, 0.13);
    bloc(BOIS, av - 4.45, ceint - 2.3, 1.2, 0.14, 0.6, 2 * W - 3.4);
    [-W + 1.2, -0.9, 0.9, W - 1.2].forEach(function (z) { bloc(CHROME, av - 4.5, ceint - 2.28, z, 0.14, 0.82, 1.3); for (var j = -2; j <= 2; j++) bloc(NOIR, av - 4.6, ceint - 2.28 + j * 0.15, z, 0.08, 0.06, 1.1); });
    bloc(CHROME, av - 3.95, ceint - 2.7, -zc, 0.1, 0.12, 1.3); bloc(NOIR, av - 3.75, ceint - 2.35, -zc, 0.1, 0.06, 4.2);
    /* console : autoradio à boutons, chauffage, levier */
    profil(PLAST, [[av - 4.2, ceint - 1.9], [av - 5.0, ceint - 3.9], [av - 9.5, ceint - 4.6], [av - 9.5, s.fond || 3], [av - 3, s.fond || 3], [av - 3, ceint - 2]], -1.5, 1.5, 0.25);
    bloc(CHROME, av - 4.62, ceint - 2.55, 0, 0.12, 0.85, 2.5); bloc(NOIR, av - 4.7, ceint - 2.45, 0, 0.1, 0.34, 1.3);
    [-0.95, 0.95].forEach(function (z) { barre(VOLANT, [av - 4.65, ceint - 2.6, z], [av - 5.0, ceint - 2.6, z], 0.2); });
    for (k = -1; k <= 1; k++) barre(CHROME, [av - 4.7, ceint - 3.2, k * 0.75], [av - 5.0, ceint - 3.2, k * 0.75], 0.22);
    levier = new THREE.Group(); levier.position.set(av - 7.4, ceint - 4.4, 0); auto.add(levier); barre(CHROME, [0, 0, 0], [-0.3, 1.9, 0], 0.16, 0.13, levier); maille(new THREE.SphereGeometry(0.45, 14, 10), VOLANT, -0.32, 2.1, 0, levier);
    /* combiné d'instruments, derrière le volant */
    profil(PLAST, [[av - 2.6, ceint - 0.75], [av - 4.55, ceint - 0.35], [av - 4.75, ceint - 0.62], [av - 4.2, ceint - 0.82], [av - 3.9, ceint - 2.3], [av - 2.6, ceint - 2.3]], zc - 2.7, zc + 2.7, 0.14);
    var ecran = maille(new THREE.PlaneGeometry(4.5, 1.76), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), av - 4.62, ceint - 1.56, zc); ecran.rotation.set(0, -PI / 2, 0);
    lampe.position.set(av - 5.4, ceint - 0.8, zc); auto.add(lampe);
    /* volant : jante, trois branches, moyeu, et les deux mains du conducteur */
    var colonne = new THREE.Group(); colonne.position.set(av - 5.9, ceint - 1.6, zc); colonne.rotation.z = 0.32; auto.add(colonne); // le haut du volant penche vers l'avant
    barre(PLAST, [0, 0, 0], [2.2, -0.2, 0], 0.55, 0.7, colonne);
    roue = new THREE.Group(); colonne.add(roue); var R = 1.8;
    maille(new THREE.TorusGeometry(R, 0.23, 12, 48), VOLANT, 0, 0, 0, roue).rotation.y = PI / 2;
    maille(new THREE.TorusGeometry(0.55, 0.06, 8, 24), CHROME, -0.28, 0, 0, roue).rotation.y = PI / 2;
    [[0, -R], [R * 0.99, -0.12], [-R * 0.99, -0.12]].forEach(function (p) { barre(VOLANT, [0, -0.1, 0], [0, p[1], p[0]], 0.26, 0.16, roue); });
    barre(PLAST, [0.15, 0, 0], [-0.25, 0, 0], 0.72, 0.62, roue);
    /* mains posées à 10 h 10 ; elles suivent la jante, les avant-bras partent des coudes */
    [-1, 1].forEach(function (c) {
      var y = R * 0.5, z = c * R * 0.866, main = new THREE.Group(); main.position.set(-0.12, y, z); main.rotation.x = c * 1.05; roue.add(main);
      maille(new THREE.SphereGeometry(0.42, 14, 10), PEAU, -0.06, 0, 0, main).scale.set(0.8, 1.25, 0.95);
      for (var d = 0; d < 4; d++) barre(PEAU, [-0.1, -0.42 + d * 0.27, -c * 0.05], [0.33, -0.4 + d * 0.27, -c * 0.34], 0.135, 0.12, main);
      barre(PEAU, [-0.25, -0.1, c * 0.1], [0.05, 0.28, -c * 0.42], 0.17, 0.13, main);
      var coude = [av - 9.0, ceint - 3.3, zc + c * 2.9], poignet = [av - 6.25, ceint - 1.6 + y * 0.93, zc + z * 1.04];
      var milieu = [(coude[0] + poignet[0]) / 2, (coude[1] + poignet[1]) / 2, (coude[2] + poignet[2]) / 2];
      var bras = [barre(MANCHE, coude, milieu, 0.68, 0.5), barre(PEAU, milieu, poignet, 0.42, 0.28)]; bras.forEach(function (b) { b.userData.cote = c; });
    });
    /* pare-brise : montants à la couleur de la carrosserie, garniture, bandeau du toit */
    [-1, 1].forEach(function (c) {
      var z = c * (W - 0.15), z2 = c * (h.wT + 0.35);
      barre(PLAST, [av - 0.1, ceint - 0.1, z], [B[0] + 0.1, toit - 0.1, z2], 0.5, 0.38); barre(couleur, [av + 0.35, ceint, z + c * 0.35], [B[0] + 0.5, toit, z2 + c * 0.3], 0.28);
      barre(PLAST, [B[0], toit, z2], [h.C[0], toit, z2], 0.42); // encadrement des vitres
      barre(PLAST, [B[0] - 7.4, ceint - 0.2, c * (W + 0.1)], [B[0] - 8.6, toit, z2], 0.45, 0.35); // montant central
      /* portière : garniture, accoudoir, poignée, bouton de verrouillage */
      profil(PLAST, [[av - 2, ceint], [ar, ceint], [ar, s.fond || 3], [av - 2, s.fond || 3]], c < 0 ? -W - 0.7 : W, c < 0 ? -W : W + 0.7, 0.2);
      bloc(couleur, (av - 2 + ar) / 2, ceint + 0.06, c * (W + 0.2), av - 2 - ar, 0.24, 0.7); bloc(CHROME, (av - 2 + ar) / 2, ceint - 0.55, c * (W - 0.06), av - 2 - ar, 0.14, 0.12);
      profil(CUIR, [[av - 4, ceint - 2.6], [av - 11, ceint - 2.6], [av - 11, ceint - 3.5], [av - 4, ceint - 3.5]], c < 0 ? -W : W - 0.9, c < 0 ? -W + 0.9 : W, 0.3);
      barre(CHROME, [av - 6, ceint - 1.6, c * (W - 0.25)], [av - 7.6, ceint - 1.6, c * (W - 0.25)], 0.17); barre(CHROME, [av - 8.6, ceint, c * (W - 0.1)], [av - 8.6, ceint + 0.55, c * (W - 0.1)], 0.13);
      /* rétroviseur extérieur : coque et miroir */
      var rx = av - 2.2, rz = c * (W + 1.55), ry = ceint + 0.85; barre(CHROME, [rx + 0.4, ceint, c * (W + 0.6)], [rx + 0.3, ry - 0.3, rz - c * 0.4], 0.18);
      maille(new THREE.SphereGeometry(1, 18, 12), CHROME, rx + 0.2, ry, rz).scale.set(0.55, 0.72, 1.05); maille(new THREE.CircleGeometry(0.62, 24), MIROIR, rx - 0.36, ry, rz).rotation.y = -PI / 2;
    });
    /* toit : ciel de toit, traverse, pare-soleil, plafonnier, rétroviseur central */
    profil(TISSU, [[B[0] + 0.1, toit + 0.05], [h.C[0], toit + 0.05], [h.C[0], toit + 0.55], [B[0] + 0.5, toit + 0.45]], -h.wT - 0.5, h.wT + 0.5, 0.15);
    barre(PLAST, [B[0] + 0.15, toit, -h.wT - 0.4], [B[0] + 0.15, toit, h.wT + 0.4], 0.3);
    [zc, -zc].forEach(function (z) { profil(TISSU, [[B[0] - 0.2, toit - 0.05], [B[0] - 2.6, toit - 0.02], [B[0] - 2.6, toit - 0.28], [B[0] - 0.2, toit - 0.3]], z - 2.4, z + 2.4, 0.1); });
    barre(CHROME, [B[0] + 0.2, toit - 0.2, 0], [B[0] + 0.45, toit - 0.75, -0.2], 0.1); bloc(PLAST, B[0] + 0.55, toit - 0.95, -0.3, 0.42, 0.72, 2.5); var m = maille(new THREE.PlaneGeometry(2.3, 0.54), MIROIR, B[0] + 0.32, toit - 0.95, -0.3); m.rotation.y = -PI / 2;
    /* essuie-glaces posés au pied du pare-brise */
    essuies = [zc - 0.2, -zc * 0.35].map(function (z) { var e = new THREE.Group(); e.position.set(av + 0.2, ceint + 0.05, z - 2.6); auto.add(e); barre(NOIR, [0, 0, 0], [-0.55 * 0.3, 0.25, 5.6], 0.11, 0.07, e); return e; });
    /* sièges avant et banquette, aperçus en tournant la tête */
    [zc, -zc].forEach(function (z) {
      profil(CUIR, [[oeil[0] - 0.6, ceint - 4.9], [oeil[0] - 2.4, ceint - 4.6], [oeil[0] - 3.9, ceint + 0.2], [oeil[0] - 5.0, ceint + 0.1], [oeil[0] - 3.8, ceint - 5.6], [oeil[0] - 0.6, ceint - 5.9]], z - 2.5, z + 2.5, 0.55);
      profil(CUIR, [[oeil[0] - 3.9, ceint + 0.5], [oeil[0] - 4.5, ceint + 2.4], [oeil[0] - 5.3, ceint + 2.3], [oeil[0] - 4.8, ceint + 0.4]], z - 1.3, z + 1.3, 0.35);
    });
    profil(CUIR, [[ar + 4, ceint - 3.4], [ar + 2, ceint - 3.2], [ar + 0.6, ceint + 0.4], [ar - 0.6, ceint + 0.3], [ar, s.fond || 3], [ar + 4, s.fond || 3]], -W + 0.2, W - 0.2, 0.6);
    profil(PLAST, [[ar, ceint], [ar - 3, ceint + 0.1], [ar - 3, ceint - 0.3], [ar, ceint - 0.4]], -W, W, 0.1);
    bloc(NOIR, (av + ar) / 2, (s.fond || 3) - 0.3, 0, av - ar + 3, 0.3, 2 * W);
  }
  var mc = document.createElement('canvas'); mc.width = 128; mc.height = 64; var mg = mc.getContext('2d'), md = mg.createLinearGradient(0, 0, 0, 64);
  md.addColorStop(0, '#9fc3e6'); md.addColorStop(0.5, '#e8d6bd'); md.addColorStop(0.52, '#6f6459'); md.addColorStop(1, '#3a3c40'); mg.fillStyle = md; mg.fillRect(0, 0, 128, 64);
  mg.fillStyle = '#5b4d45'; [[0, 14, 22], [14, 10, 27], [96, 18, 24], [113, 15, 19]].forEach(function (b) { mg.fillRect(b[0], b[2], b[1], 34 - b[2]); });
  mg.fillStyle = '#d9d2c0'; for (var t = 36; t < 64; t += 11) mg.fillRect(63, t, 2, 6);
  var mt = new THREE.CanvasTexture(mc); mt.encoding = THREE.sRGBEncoding; var MIROIR = new THREE.MeshBasicMaterial({ map: mt });

  var braq = 0, avant = null, essai = 0, taille = 0;
  return {
    /* le moteur appelle dessiner() après la ville ; ctx.vue.interieur = { car, fiche, regard, hauteur, col } ou null */
    dessiner: function (renderer, vue) {
      var I = vue.interieur; if (!I) { avant = null; return; }
      if (I.fiche !== fiche) construire(I.fiche);
      var c = I.car, dt = max(0, vue.dt || 0), v = c.v || 0;
      if (I.col) couleur.color.setRGB(I.col[0], I.col[1], I.col[2]);
      /* volant : déduit de la vitesse de rotation de la voiture, comme les roues avant */
      var lac = avant && avant.id === c.id && dt > 0 ? V.angDiff(c.a, avant.a) / dt : 0; avant = { id: c.id, a: c.a }; if (abs(lac) > 8) lac = 0;
      var but = max(-1, min(1, lac * V.CARS[c.type].len * 0.62 / max(60, abs(v)) * (v < 0 ? -1 : 1) * 1.7)); braq += (but - braq) * min(1, dt * 9);
      roue.rotation.x = braq * 1.5;
      var kmh = Math.round(abs(v) * 0.5), vmax = V.CARS[c.type].v || 300, f = min(1, abs(v) / vmax), rapport = min(3, Math.floor(f * 4)), regime = 0.12 + 0.62 * (f * 4 - rapport) * (rapport ? 0.7 : 1) + (rapport ? 0.16 : 0);
      compteurs(kmh, f < 0.01 ? 0.12 : regime);
      levier.rotation.z = c.v < -5 ? -0.28 : 0.1 - rapport * 0.06;
      var pluie = vue.meteo && vue.meteo.rain || 0; essai = pluie > 0.1 ? essai + dt * 4.2 : 0;
      essuies.forEach(function (e) { e.rotation.x = -(0.5 - 0.5 * Math.cos(essai)) * 1.35; });
      /* lumière : le soleil de la ville, ramené dans le repère de la voiture */
      var lum = vue.lum || {}, nuit = min(1, (lum.dark || 0) / 0.45), jour = lum.day == null ? 1 : lum.day;
      hemi.intensity = 0.28 + 0.6 * jour; soleil.intensity = 0.75 * jour * (1 - 0.6 * (vue.meteo && vue.meteo.cloud || 0)); soleil.position.set(Math.cos(-c.a - 0.6) * 1, 1.4, Math.sin(-c.a - 0.6) * 1); lampe.intensity = 0.9 * nuit;
      MIROIR.color.setScalar(0.12 + 0.75 * jour);
      var W = vue.W / vue.H, fov = vue.H > vue.W ? 84 : 68; if (cam.fov !== fov || taille !== W) { cam.fov = fov; taille = W; cam.aspect = W; cam.updateProjectionMatrix(); }
      var r = I.regard, p = (vue.H > vue.W ? -0.3 : -0.17) - I.hauteur;
      cam.position.set(oeil[0], oeil[1] + Math.sin(vue.t * 31) * min(0.025, abs(v) * 0.00008), oeil[2]);
      cam.lookAt(oeil[0] + Math.cos(r) * Math.cos(p), oeil[1] + Math.sin(p), oeil[2] + Math.sin(r) * Math.cos(p));
      var auto0 = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = auto0;
    },
    /* la route est filmée exactement depuis les yeux du conducteur */
    oeil: function (s) { var h = s.habiter; return [h.B[0] - 5.3, h.B[1] - 1.25, -h.wT * 0.48]; }
  };
};
