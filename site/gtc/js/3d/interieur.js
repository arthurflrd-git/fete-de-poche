/* Grand Thune City 3D — partie « interieur » : la vue du conducteur.
 * L'habitacle est une petite scène à part, dessinée par-dessus la route (profondeur remise à zéro) : rien ne le traverse et la ville n'y coûte rien.
 * Il se construit d'après la fiche « habiter » du modèle (pare-brise, toit, largeur), donc chaque voiture a le sien.
 * Planche de bord gainée, compteurs et écran de navigation vivants, volant et mains, rétroviseurs qui montrent la route.
 * Repère du modèle : +X vers l'avant, +Y vers le haut, +Z côté droit ; le conducteur est à gauche.
 */
GTC3D.parties.interieur = function (ctx) {
  'use strict';
  var THREE = ctx.THREE, V = ctx.V, PI = Math.PI, abs = Math.abs, min = Math.min, max = Math.max, cos = Math.cos, sin = Math.sin;
  var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.3, 200), auto = new THREE.Group(); scene.add(auto);
  var hemi = new THREE.HemisphereLight(0xdfe8ff, 0x4a3c30, 0.75), soleil = new THREE.DirectionalLight(0xffe2b8, 0.7), lampe = new THREE.PointLight(0x9fe8ff, 0, 12, 2);
  scene.add(hemi, soleil);
  var NIVEAU = ctx.q && ctx.q.niveau != null ? ctx.q.niveau : 1, FIN = NIVEAU >= 1 && !ctx.leger;

  function mat(c, r, m, plus) { var o = { color: new THREE.Color(c).convertSRGBToLinear(), roughness: r, metalness: m || 0 }, k; for (k in plus) o[k] = plus[k]; return new THREE.MeshStandardMaterial(o); }
  function toile(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texture(c) { var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
  /* grain du cuir et du plastique, peint une fois */
  var gc = toile(128, 128), gg = gc.getContext('2d'), i, n = 7;
  gg.fillStyle = '#808080'; gg.fillRect(0, 0, 128, 128); for (i = 0; i < 2600; i++) { n = (n * 16807) % 2147483647; gg.fillStyle = n % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.18)'; gg.fillRect(n % 128, (n >> 7) % 128, 2, 2); }
  var grain = new THREE.CanvasTexture(gc); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(0.45, 0.45);
  var CUIR = mat('#45464c', 0.6, 0, { bumpMap: grain, bumpScale: 0.03 }), PLAST = mat('#404248', 0.55, 0.05, { bumpMap: grain, bumpScale: 0.015 }), BAS = mat('#5a4a3b', 0.68, 0, { bumpMap: grain, bumpScale: 0.035 }),
    SIEGE = mat('#3a2e27', 0.58, 0, { bumpMap: grain, bumpScale: 0.05 }), VOLANT = mat('#1b1c1f', 0.48, 0, { bumpMap: grain, bumpScale: 0.025 }), ALU = mat('#b9bfc6', 0.34, 0.85), CHROME = mat('#dfe4ea', 0.14, 1), LAQUE = mat('#0a0b0e', 0.12, 0.1),
    TISSU = mat('#8f897e', 0.95), NOIR = mat('#050608', 0.85), PEAU = mat('#a9704f', 0.6), ONGLE = mat('#c4927a', 0.35), CHEMISE = mat('#23262e', 0.82, 0, { bumpMap: grain, bumpScale: 0.02 }), BRACELET = mat('#17130f', 0.5), FIL = mat('#b89a6c', 0.7);
  var couleur = mat('#777777', 0.22, 0.55);

  /* reflets : un ciel et une rue peints, pour que métal, laque et cuir prennent la lumière */
  var envRT = null, ecoute = 0;
  function reflets(renderer) {
    if (envRT) return;
    if (!ecoute) { ecoute = 1; renderer.domElement.addEventListener('webglcontextrestored', function () { envRT = null; }); } // la carte a redémarré : à repeindre
    var c = toile(256, 128), g = c.getContext('2d'), d = g.createLinearGradient(0, 0, 0, 128), k;
    d.addColorStop(0, '#5f86b4'); d.addColorStop(0.4, '#c3d4e2'); d.addColorStop(0.5, '#e9dfcc'); d.addColorStop(0.52, '#4c4a48'); d.addColorStop(1, '#14130f'); g.fillStyle = d; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#fff'; [[20, 30, 30, 5], [150, 22, 46, 6], [96, 44, 18, 3]].forEach(function (p) { g.fillRect(p[0], p[1], p[2], p[3]); });
    for (k = 0; k < 14; k++) { g.fillStyle = k % 2 ? '#6b6f76' : '#8a8176'; g.fillRect(k * 19, 64 - 5 - k * 7 % 13, 12, 5 + k * 7 % 13); }
    var t = texture(c); t.mapping = THREE.EquirectangularReflectionMapping; var pm = new THREE.PMREMGenerator(renderer); envRT = pm.fromEquirectangular(t); pm.dispose(); t.dispose(); scene.environment = envRT.texture;
  }

  /* ---------- compteurs : une toile repeinte seulement quand une valeur change ---------- */
  var cc = toile(640, 240), g = cc.getContext('2d'), tex = texture(cc), vu = '';
  function cadran(x, y, r, f, maxi, pas, sous, titre, rouge) {
    var k, a, a0 = PI * 0.75, et = PI * 1.5, d = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    d.addColorStop(0, '#161a20'); d.addColorStop(1, '#05070a'); g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.lineWidth = 4; g.strokeStyle = '#9aa3ad'; g.stroke(); g.lineWidth = 1.5; g.strokeStyle = '#2c333c'; g.beginPath(); g.arc(x, y, r - 5, 0, 7); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (k = 0; k <= maxi + 0.001; k += sous) { a = a0 + et * k / maxi; var grand = abs(k / pas - Math.round(k / pas)) < 0.01; g.strokeStyle = rouge && k / maxi >= rouge ? '#ff4a34' : grand ? '#eef4f8' : '#7d8894'; g.lineWidth = grand ? 3 : 1.5; g.beginPath(); g.moveTo(x + cos(a) * (r - 8), y + sin(a) * (r - 8)); g.lineTo(x + cos(a) * (r - (grand ? 20 : 14)), y + sin(a) * (r - (grand ? 20 : 14))); g.stroke(); if (grand) { g.fillStyle = '#e6edf2'; g.font = '600 ' + (maxi > 20 ? 16 : 19) + 'px Arial, sans-serif'; g.fillText(k, x + cos(a) * (r - 34), y + sin(a) * (r - 34)); } }
    g.fillStyle = '#8d97a3'; g.font = '600 13px Arial, sans-serif'; g.fillText(titre, x, y + r * 0.46);
    if (rouge) { g.strokeStyle = 'rgba(255,60,40,.85)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r - 9, a0 + et * rouge, a0 + et); g.stroke(); }
    a = a0 + et * min(1.03, f); g.strokeStyle = '#ff5a2e'; g.lineCap = 'round'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - cos(a) * 16, y - sin(a) * 16); g.lineTo(x + cos(a) * (r - 14), y + sin(a) * (r - 14)); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = '#242a31'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.strokeStyle = '#aab2bb'; g.lineWidth = 2; g.stroke();
  }
  function compteurs(kmh, regime, rapport, ess) {
    var cle = kmh + '|' + Math.round(regime * 60) + '|' + rapport + '|' + Math.round(ess * 20); if (cle === vu) return; vu = cle;
    g.fillStyle = '#07090c'; g.fillRect(0, 0, 640, 240);
    cadran(132, 122, 112, kmh / 240, 240, 40, 10, 'km/h'); cadran(508, 122, 112, regime, 8, 1, 0.5, 'tr/min x1000', 0.81);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#eef6fa'; g.font = '700 62px Arial, sans-serif'; g.fillText(kmh, 320, 92); g.fillStyle = '#8d97a3'; g.font = '600 15px Arial, sans-serif'; g.fillText('km/h', 320, 130);
    g.fillStyle = '#7fe0ff'; g.font = '700 34px Arial, sans-serif'; g.fillText(rapport, 320, 170);
    g.fillStyle = '#20262d'; g.fillRect(272, 204, 96, 8); g.fillStyle = ess < 0.2 ? '#ff5a2e' : '#cdd6de'; g.fillRect(272, 204, 96 * ess, 8); g.fillStyle = '#8d97a3'; g.font = '600 12px Arial, sans-serif'; g.fillText('CARBURANT', 320, 224);
    tex.needsUpdate = true;
  }

  /* ---------- écran central : le plan du quartier, cap vers l'avant ---------- */
  var nc = toile(384, 240), ng = nc.getContext('2d'), navTex = texture(nc), navQuand = 0;
  var SOLS = { 1: '#aab6c4', 2: '#3d4552', 3: '#2f5a40', 4: '#20252e', 5: '#1b5a86', 6: '#4a515d' };
  function navigation(st, c) {
    var T = V.T || 64, pas = 34, ca = cos(c.a), sa = sin(c.a), k, l, x, y;
    ng.fillStyle = '#1a1f26'; ng.fillRect(0, 0, 384, 240);
    if (V.tileAt) for (k = 0; k < 24; k++) for (l = 0; l < 20; l++) {
      var lat = (k - 11.5) * pas, av = (14.5 - l) * pas; x = c.x + ca * av - sa * lat; y = c.y + sa * av + ca * lat;
      ng.fillStyle = SOLS[V.tileAt(x, y)] || '#262b33'; ng.fillRect(k * 16, l * 12, 17, 13);
    }
    ng.fillStyle = '#4fd0ff'; ng.strokeStyle = '#fff'; ng.lineWidth = 3; ng.beginPath(); ng.moveTo(192, 158); ng.lineTo(206, 194); ng.lineTo(192, 186); ng.lineTo(178, 194); ng.closePath(); ng.stroke(); ng.fill();
    ng.fillStyle = 'rgba(8,11,15,.86)'; ng.fillRect(0, 0, 384, 34); ng.fillRect(0, 210, 384, 30);
    var h = (st && st.clock || 720) % 1440, hh = Math.floor(h / 60), mm = Math.floor(h % 60);
    ng.textBaseline = 'middle'; ng.font = '700 20px Arial, sans-serif'; ng.fillStyle = '#eef6fa'; ng.textAlign = 'left'; ng.fillText((hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm, 12, 18);
    ng.textAlign = 'right'; ng.fillStyle = '#9fb2c2'; var caps = ['E', 'SE', 'S', 'SO', 'O', 'NO', 'N', 'NE']; ng.fillText(caps[((Math.round(c.a / (PI / 4)) % 8) + 8) % 8], 372, 18);
    ng.textAlign = 'center'; ng.font = '600 15px Arial, sans-serif'; ng.fillStyle = '#c4d0da'; ng.fillText('RADIO LAGUNE  94.2', 192, 225);
    navTex.needsUpdate = true;
  }

  /* ---------- rétroviseurs : la route derrière, en petit, quelques fois par seconde ---------- */
  var mc = toile(128, 64), mg = mc.getContext('2d'), md = mg.createLinearGradient(0, 0, 0, 64);
  md.addColorStop(0, '#8fb3d6'); md.addColorStop(0.5, '#ddcdb6'); md.addColorStop(0.52, '#6f6459'); md.addColorStop(1, '#33353a'); mg.fillStyle = md; mg.fillRect(0, 0, 128, 64);
  mg.fillStyle = '#5b4d45'; [[0, 14, 22], [14, 10, 27], [96, 18, 24], [113, 15, 19]].forEach(function (b) { mg.fillRect(b[0], b[2], b[1], 34 - b[2]); });
  mg.fillStyle = '#d9d2c0'; for (var t = 36; t < 64; t += 11) mg.fillRect(63, t, 2, 6);
  var rt = FIN && ctx.scene ? new THREE.WebGLRenderTarget(256, 80) : null, retroCam = new THREE.PerspectiveCamera(30, 3.2, 4, 2600), tour = 0;
  if (rt) rt.texture.encoding = THREE.sRGBEncoding; // mêmes programmes que l'image principale
  var MIROIR = new THREE.MeshBasicMaterial({ map: rt ? rt.texture : texture(mc), toneMapped: false });
  function retroviser(renderer, c, hauteur) {
    var ca = cos(c.a), sa = sin(c.a), W = ctx.camera.position, ombres = renderer.shadowMap.autoUpdate, avant = renderer.getRenderTarget();
    retroCam.position.set(W.x - ca * 4, W.y, W.z - sa * 4); retroCam.lookAt(W.x - ca * 200, W.y - hauteur, W.z - sa * 200);
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(ctx.scene, retroCam); renderer.setRenderTarget(avant); renderer.shadowMap.autoUpdate = ombres;
  }
  /* glace : image retournée gauche-droite, portion u0…u1 de la vue arrière */
  function glace(forme, u0, u1) { var uv = forme.attributes.uv, k; for (k = 0; k < uv.count; k++) uv.setX(k, u1 - uv.getX(k) * (u1 - u0)); return forme; }

  /* ---------- formes ---------- */
  function maille(geo, m, x, y, z, parent) { var o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); (parent || auto).add(o); return o; }
  function bloc(m, x, y, z, lx, ly, lz, parent) { return maille(new THREE.BoxGeometry(lx, ly, lz), m, x, y, z, parent); }
  /* profil de côté [x, y] étiré d'un bord à l'autre (de z0 à z1), arêtes arrondies */
  function profil(m, pts, z0, z1, b, parent) {
    var s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (var k = 1; k < pts.length; k++) s.lineTo(pts[k][0], pts[k][1]); b = b == null ? 0.18 : b;
    var geo = new THREE.ExtrudeGeometry(s, { depth: max(0.02, z1 - z0 - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3 });
    return maille(geo, m, 0, 0, z0 + b, parent);
  }
  function barre(m, a, b, r, r2, parent) { // tige ronde de a à b
    var A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]), d = B.clone().sub(A), o = maille(new THREE.CylinderGeometry(r2 == null ? r : r2, r, d.length(), 14, 1, true), m, 0, 0, 0, parent);
    o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o;
  }
  function boule(m, p, r, parent) { return maille(new THREE.SphereGeometry(r, 14, 10), m, p[0], p[1], p[2], parent); }
  /* membre aux bouts ronds : doigts, poignets, avant-bras */
  function membre(m, a, b, r, r2, parent) { barre(m, a, b, r, r2, parent); boule(m, a, r, parent); boule(m, b, r2 == null ? r : r2, parent); }
  /* jonc souple passant par les points */
  function cordon(m, pts, r, parent) { var c = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); })); return maille(new THREE.TubeGeometry(c, 36, r, 8, false), m, 0, 0, 0, parent); }

  var roue, levier, essuies, oeil = [0, 0, 0], fiche = null;
  function vider() { auto.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); while (auto.children.length) auto.remove(auto.children[0]); }
  function yeux(s) { var h = s.habiter; return [min(h.B[0] - 4.8, h.A[0] - 10.8), min(h.B[1] - 0.95, h.A[1] + 3.9), -h.wT * 0.48]; }

  /* Une main sur la jante, vue du dos ; c = -1 à gauche, 1 à droite. Repère du volant : -X vers le conducteur. */
  function poignee(R, c) {
    var main = new THREE.Group(), a = c * 1.08; main.position.set(0, cos(a) * R, sin(a) * R); main.rotation.x = a; roue.add(main);
    /* ici : +Y sort du volant, ±Z suit la jante ; « bas » (vers le bas de la jante) = c */
    var bas = c, k;
    boule(PEAU, [-0.34, 0.06, bas * 0.12], 0.36, main).scale.set(0.62, 0.95, 1.35); // paume
    for (k = 0; k < 4; k++) { // quatre doigts qui passent par-dessus la jante
      var z = bas * (-0.42 + k * 0.29), l = k === 3 ? 0.86 : 1;
      membre(PEAU, [-0.3, 0.3, z], [-0.1, 0.46 * l, z], 0.14, 0.13, main);
      membre(PEAU, [-0.1, 0.46 * l, z], [0.3, 0.3 * l, z], 0.13, 0.11, main);
      membre(PEAU, [0.3, 0.3 * l, z], [0.34, -0.02, z], 0.11, 0.095, main);
    }
    membre(PEAU, [-0.4, -0.05, -bas * 0.35], [-0.34, -0.33, -bas * 0.6], 0.19, 0.15, main); // pouce le long de la jante
    membre(PEAU, [-0.34, -0.33, -bas * 0.6], [-0.1, -0.36, -bas * 0.95], 0.15, 0.11, main);
    boule(ONGLE, [-0.19, -0.37, -bas * 0.95], 0.07, main).scale.set(0.6, 0.7, 1.4);
  }

  function construire(s) {
    vider(); fiche = s;
    var h = s.habiter, A = h.A, B = h.B, D = h.D, W = h.wT + 1.5, ceint = A[1], toit = B[1] + 0.5, av = A[0], ar = D[0] + 2, k;
    oeil = yeux(s);
    var ex = oeil[0], ey = oeil[1], zc = oeil[2], sol = s.fond || 3,
      wx = ex + 6.3, wy = ey - 4.95, R = 1.9, // volant
      nez = min(av - 2.6, ex + 7.9), lip = min(ceint - 0.35, ey - 3.95); // bord de la planche, côté conducteur
    /* planche de bord : dessus de cuir qui file sous le pare-brise, jonc d'aluminium, partie basse claire */
    profil(CUIR, [[av + 0.25, ceint - 0.2], [nez + 0.7, lip + 0.12], [nez, lip - 0.14], [nez + 0.1, lip - 0.75], [nez + 0.9, lip - 0.9], [av + 0.25, lip - 0.9]], -W, W, 0.3);
    profil(ALU, [[nez + 0.12, lip - 0.72], [nez + 0.04, lip - 0.98], [nez + 1, lip - 1.02], [nez + 1, lip - 0.75]], -W, W, 0.08);
    profil(BAS, [[nez + 0.3, lip - 0.96], [nez + 0.15, lip - 2.3], [nez + 1.4, lip - 3.4], [av + 0.2, lip - 3.4], [av + 0.2, lip - 0.96]], -W, W, 0.3);
    /* coutures sellier sur le dessus, haut-parleur, fentes de désembuage */
    cordon(FIL, [[nez + 0.45, lip + 0.09, -W + 0.5], [nez + 0.45, lip + 0.09, W - 0.5]], 0.025);
    [zc, -zc].forEach(function (z) { bloc(NOIR, av - 0.55, ceint - 0.14, z, 0.3, 0.06, 4.4); });
    /* aérateurs cerclés d'aluminium, lamelles orientables */
    [zc - 3.0, zc + 3.05, -zc - 1.6, W - 1.15].forEach(function (z) {
      if (abs(z) > W - 0.8) return; var y = lip - 0.42;
      bloc(ALU, nez + 0.05, y, z, 0.16, 0.66, 1.5); bloc(NOIR, nez - 0.02, y, z, 0.1, 0.5, 1.34); for (var j = -1; j <= 1; j++) bloc(PLAST, nez - 0.1, y + j * 0.15, z, 0.1, 0.035, 1.3); bloc(CHROME, nez - 0.17, y, z + 0.2, 0.08, 0.2, 0.2);
    });
    /* écran de navigation posé au centre */
    var ez = zc + 4.25, ecx = nez + 0.25, ecy = lip + 0.12;
    profil(LAQUE, [[ecx - 0.08, ecy + 0.78], [ecx + 0.22, ecy + 0.78], [ecx + 0.22, ecy - 0.78], [ecx - 0.08, ecy - 0.78]], ez - 1.38, ez + 1.38, 0.08);
    maille(new THREE.PlaneGeometry(2.56, 1.45), new THREE.MeshBasicMaterial({ map: navTex, toneMapped: false }), ecx - 0.1, ecy, ez).rotation.y = -PI / 2;
    /* casquette et fond du combiné, derrière le volant */
    profil(CUIR, [[nez - 0.35, lip + 0.72], [nez + 1.15, lip + 0.86], [nez + 2.1, lip + 0.1], [nez + 1.2, lip - 0.02], [nez + 0.5, lip + 0.58], [nez - 0.3, lip + 0.56]], zc - 2.55, zc + 2.55, 0.1);
    bloc(LAQUE, nez + 0.22, lip - 0.29, zc, 0.3, 1.72, 4.7);
    [-2.45, 2.45].forEach(function (dz) { barre(CUIR, [nez - 0.1, lip + 0.45, zc + dz], [nez + 0.05, lip - 1.2, zc + dz], 0.14); });
    var ecran = maille(new THREE.PlaneGeometry(4.3, 1.61), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), nez - 0.06, lip - 0.28, zc); ecran.rotation.set(0, -PI / 2, 0);
    lampe.position.set(nez - 1, lip + 0.2, zc); auto.add(lampe);
    /* console : commandes de chauffage, levier */
    profil(PLAST, [[nez + 0.2, lip - 1.1], [nez - 0.4, lip - 2.9], [nez - 3.8, lip - 3.7], [nez - 3.8, sol], [nez + 1, sol], [nez + 1, lip - 1.1]], -1.35, 1.35, 0.25);
    bloc(LAQUE, nez - 0.14, lip - 1.65, 0, 0.12, 0.8, 2.2);
    for (k = -1; k <= 1; k++) barre(ALU, [nez - 0.15, lip - 2.45, k * 0.7], [nez - 0.55, lip - 2.45, k * 0.7], 0.21);
    levier = new THREE.Group(); levier.position.set(nez - 2.4, lip - 3.4, 0); auto.add(levier); barre(ALU, [0, 0, 0], [-0.2, 1.2, 0], 0.14, 0.11, levier); boule(VOLANT, [-0.22, 1.4, 0], 0.4, levier);
    /* boîte à gants */
    cordon(ALU, [[nez + 0.12, lip - 1.6, -zc - 2.1], [nez + 0.1, lip - 1.58, -zc + 2.1]], 0.04); bloc(ALU, nez + 0.1, lip - 1.95, -zc, 0.12, 0.14, 0.9);
    /* volant : jante gainée, couture, trois branches, moyeu, commodos */
    var colonne = new THREE.Group(); colonne.position.set(wx, wy, zc); colonne.rotation.z = 0.26; auto.add(colonne);
    barre(PLAST, [0.2, 0, 0], [2.4, -0.3, 0], 0.55, 0.75, colonne);
    [-1, 1].forEach(function (c) { membre(PLAST, [0.8, 0.2, c * 0.5], [0.45, 0.55, c * 2.05], 0.12, 0.09, colonne); });
    roue = new THREE.Group(); colonne.add(roue);
    maille(new THREE.TorusGeometry(R, 0.21, 14, 64), VOLANT, 0, 0, 0, roue).rotation.y = PI / 2;
    maille(new THREE.TorusGeometry(R - 0.2, 0.022, 6, 64), FIL, -0.06, 0, 0, roue).rotation.y = PI / 2;
    [[0, -R], [R * 0.985, -0.3], [-R * 0.985, -0.3]].forEach(function (p) { barre(VOLANT, [0.05, -0.15, 0], [0, p[1], p[0]], 0.3, 0.14, roue); barre(ALU, [-0.14, -0.15, 0], [-0.13, p[1] * 0.6, p[0] * 0.6], 0.09, 0.06, roue); });
    boule(VOLANT, [0.02, -0.3, 0], 0.56, roue).scale.set(0.5, 0.75, 1.2);
    maille(new THREE.TorusGeometry(0.18, 0.03, 8, 24), CHROME, -0.3, -0.3, 0, roue).rotation.y = PI / 2;
    /* mains à 10 h 10 ; les avant-bras partent des coudes et se tendent vers la jante */
    colonne.updateMatrixWorld(true);
    [-1, 1].forEach(function (c) {
      poignee(R, c);
      var p = colonne.localToWorld(new THREE.Vector3(-0.35, cos(1.22) * R - 0.12, c * sin(1.22) * R)), poignet = [p.x, p.y, p.z], coude = [ex + 1.6, ey - 7.4, zc + c * 3.4];
      function entre(f) { return [poignet[0] + (coude[0] - poignet[0]) * f, poignet[1] + (coude[1] - poignet[1]) * f, poignet[2] + (coude[2] - poignet[2]) * f]; }
      membre(PEAU, poignet, entre(0.45), 0.26, 0.4);
      membre(CHEMISE, entre(0.45), coude, 0.52, 0.66);
      barre(CHEMISE, entre(0.42), entre(0.5), 0.55, 0.55);
      if (c < 0) { barre(BRACELET, entre(0.06), entre(0.13), 0.31, 0.33); var m = entre(0.095); boule(ALU, [m[0] - 0.14, m[1] + 0.24, m[2]], 0.2).scale.set(1, 0.6, 1); }
    });
    /* pare-brise : montants fins, joint, filet à la teinte de la carrosserie */
    [-1, 1].forEach(function (c) {
      var z = c * (W - 0.1), z2 = c * (h.wT + 0.4);
      barre(PLAST, [av + 0.1, ceint - 0.2, z], [B[0] + 0.2, toit - 0.05, z2], 0.28, 0.22); barre(NOIR, [av + 0.45, ceint - 0.1, z + c * 0.28], [B[0] + 0.55, toit, z2 + c * 0.24], 0.1); barre(couleur, [av + 0.6, ceint - 0.1, z + c * 0.55], [B[0] + 0.7, toit, z2 + c * 0.45], 0.2);
      barre(PLAST, [B[0], toit, z2], [h.C[0], toit, z2], 0.35); // encadrement des vitres
      barre(PLAST, [B[0] - 7.4, ceint - 0.2, c * (W + 0.1)], [B[0] - 8.6, toit, z2], 0.42, 0.32); // montant central
      /* portière : garniture, accoudoir, poignée */
      profil(PLAST, [[nez + 0.6, ceint - 0.3], [ar, ceint], [ar, sol], [nez + 0.6, sol]], c < 0 ? -W - 0.7 : W, c < 0 ? -W : W + 0.7, 0.2);
      profil(CUIR, [[nez + 0.4, ceint - 0.55], [ar, ceint - 0.25], [ar, ceint + 0.08], [nez + 0.4, ceint - 0.22]], c < 0 ? -W - 0.35 : W - 0.25, c < 0 ? -W + 0.25 : W + 0.35, 0.12);
      barre(NOIR, [av + 0.2, ceint - 0.05, c * (W + 0.3)], [ar, ceint + 0.14, c * (W + 0.3)], 0.09);
      profil(BAS, [[nez - 1, ceint - 2.4], [nez - 8, ceint - 2.4], [nez - 8, ceint - 3.3], [nez - 1, ceint - 3.3]], c < 0 ? -W : W - 0.9, c < 0 ? -W + 0.9 : W, 0.3);
      barre(CHROME, [nez - 1.8, ceint - 1.5, c * (W - 0.2)], [nez - 3.4, ceint - 1.5, c * (W - 0.2)], 0.14);
      /* rétroviseur extérieur : coque à la teinte de la voiture, glace vivante */
      var rx = av - 1.6, rz = c * (W + 1.75), ry = ceint + 0.75;
      membre(NOIR, [rx + 0.3, ceint - 0.1, c * (W + 0.5)], [rx + 0.3, ry - 0.45, rz - c * 0.6], 0.16);
      profil(couleur, [[rx - 0.15, ry - 0.6], [rx + 0.55, ry - 0.45], [rx + 0.75, ry + 0.2], [rx + 0.3, ry + 0.66], [rx - 0.15, ry + 0.66]], rz - 0.98, rz + 0.98, 0.26);
      var gm = maille(glace(new THREE.PlaneGeometry(1.62, 0.98), c < 0 ? 0 : 0.62, c < 0 ? 0.38 : 1), MIROIR, rx - 0.44, ry + 0.02, rz); gm.rotation.y = -PI / 2 + c * 0.22;
    });
    /* toit : ciel de toit, traverse, pare-soleil, plafonnier, rétroviseur central */
    profil(TISSU, [[B[0] + 0.1, toit + 0.05], [h.C[0], toit + 0.05], [h.C[0], toit + 0.55], [B[0] + 0.5, toit + 0.45]], -h.wT - 0.5, h.wT + 0.5, 0.15);
    barre(PLAST, [B[0] + 0.15, toit, -h.wT - 0.4], [B[0] + 0.15, toit, h.wT + 0.4], 0.24);
    [zc, -zc].forEach(function (z) { profil(TISSU, [[B[0] - 0.2, toit - 0.03], [B[0] - 2.6, toit], [B[0] - 2.6, toit - 0.24], [B[0] - 0.2, toit - 0.26]], z - 2.3, z + 2.3, 0.1); });
    var my = min(toit - 0.82, ey + 1.5), mx = B[0] + 0.5, mz = zc + 2.8;
    membre(PLAST, [B[0] + 0.3, toit - 0.05, mz * 0.6], [mx + 0.15, my + 0.3, mz], 0.09);
    profil(LAQUE, [[mx - 0.05, my + 0.43], [mx + 0.3, my + 0.34], [mx + 0.3, my - 0.34], [mx - 0.05, my - 0.43]], mz - 1.32, mz + 1.32, 0.16);
    var mr = maille(glace(new THREE.PlaneGeometry(2.4, 0.68), 0, 1), MIROIR, mx - 0.32, my, mz); mr.rotation.y = -PI / 2 - 0.18;
    /* essuie-glaces posés au pied du pare-brise */
    essuies = [zc - 0.2, -zc * 0.35].map(function (z) { var e = new THREE.Group(); e.position.set(av + 0.1, ceint - 0.18, z - 2.6); auto.add(e); barre(NOIR, [0, 0, 0], [-0.55 * 0.3, 0.25, 5.6], 0.09, 0.06, e); return e; });
    /* sièges avant et banquette, aperçus en tournant la tête */
    [zc, -zc].forEach(function (z) {
      profil(SIEGE, [[ex - 0.6, ceint - 4.9], [ex - 2.4, ceint - 4.6], [ex - 3.9, ceint + 0.2], [ex - 5.0, ceint + 0.1], [ex - 3.8, ceint - 5.6], [ex - 0.6, ceint - 5.9]], z - 2.5, z + 2.5, 0.55);
      profil(SIEGE, [[ex - 3.9, ceint + 0.5], [ex - 4.5, ceint + 2.4], [ex - 5.3, ceint + 2.3], [ex - 4.8, ceint + 0.4]], z - 1.3, z + 1.3, 0.35);
    });
    profil(SIEGE, [[ar + 4, ceint - 3.4], [ar + 2, ceint - 3.2], [ar + 0.6, ceint + 0.4], [ar - 0.6, ceint + 0.3], [ar, sol], [ar + 4, sol]], -W + 0.2, W - 0.2, 0.6);
    profil(PLAST, [[ar, ceint], [ar - 3, ceint + 0.1], [ar - 3, ceint - 0.3], [ar, ceint - 0.4]], -W, W, 0.1);
    bloc(NOIR, (av + ar) / 2, sol - 0.3, 0, av - ar + 3, 0.3, 2 * W);
  }

  var braq = 0, avant = null, essai = 0, taille = 0;
  function reglage(portrait) { return portrait ? { fov: 80, pente: -0.205 } : { fov: 62, pente: -0.205 }; }
  return {
    /* le moteur appelle dessiner() après la ville ; ctx.vue.interieur = { car, fiche, regard, hauteur, col } ou null */
    dessiner: function (renderer, vue) {
      var I = vue.interieur; if (!I) { avant = null; return; }
      var neuf = I.fiche !== fiche || !avant;
      reflets(renderer); if (I.fiche !== fiche) construire(I.fiche);
      var c = I.car, dt = max(0, vue.dt || 0), v = c.v || 0;
      if (I.col) couleur.color.setRGB(I.col[0], I.col[1], I.col[2]);
      /* volant : déduit de la vitesse de rotation de la voiture, comme les roues avant */
      var lac = avant && avant.id === c.id && dt > 0 ? V.angDiff(c.a, avant.a) / dt : 0; avant = { id: c.id, a: c.a }; if (abs(lac) > 8) lac = 0;
      var but = max(-1, min(1, lac * V.CARS[c.type].len * 0.62 / max(60, abs(v)) * (v < 0 ? -1 : 1) * 1.7)); braq += (but - braq) * min(1, dt * 9);
      roue.rotation.x = braq * 1.5;
      var kmh = Math.round(abs(v) * 0.5), vmax = V.CARS[c.type].v || 300, f = min(1, abs(v) / vmax), rapport = min(3, Math.floor(f * 4)), regime = 0.12 + 0.62 * (f * 4 - rapport) * (rapport ? 0.7 : 1) + (rapport ? 0.16 : 0);
      compteurs(kmh, f < 0.01 ? 0.11 : regime, v < -5 ? 'R' : f < 0.01 ? 'P' : 'D' + (rapport + 1), 0.35 + (c.id * 37 % 60) / 100);
      levier.rotation.z = c.v < -5 ? -0.28 : 0.1 - rapport * 0.06;
      var st = vue.st; navQuand -= dt; if (neuf || navQuand <= 0) { navQuand = 0.2; navigation(st, c); }
      var pluie = vue.meteo && vue.meteo.rain || 0; essai = pluie > 0.1 ? essai + dt * 4.2 : 0;
      essuies.forEach(function (e) { e.rotation.x = -(0.5 - 0.5 * Math.cos(essai)) * 1.35; });
      /* lumière : le soleil de la ville, ramené dans le repère de la voiture */
      var lum = vue.lum || {}, nuit = min(1, (lum.dark || 0) / 0.45), jour = lum.day == null ? 1 : lum.day;
      hemi.intensity = 0.34 + 0.72 * jour; soleil.intensity = 1.1 * jour * (1 - 0.6 * (vue.meteo && vue.meteo.cloud || 0)); soleil.position.set(Math.cos(-c.a - 0.6) * 1, 1.4, Math.sin(-c.a - 0.6) * 1); lampe.intensity = 0.8 * nuit;
      var env = 0.16 + 0.9 * jour; [CUIR, PLAST, BAS, VOLANT, ALU, CHROME, LAQUE, couleur, SIEGE, PEAU, CHEMISE, TISSU, NOIR].forEach(function (m) { m.envMapIntensity = env * (m.metalness > 0.4 ? 1 : 0.55); });
      MIROIR.color.setScalar(rt ? 0.92 : 0.12 + 0.75 * jour);
      if (rt && (neuf || (tour = (tour + 1) % 4) === 0)) retroviser(renderer, c, 6);
      var R = vue.W / vue.H, q = reglage(vue.H > vue.W); if (cam.fov !== q.fov || taille !== R) { cam.fov = q.fov; taille = R; cam.aspect = R; cam.updateProjectionMatrix(); }
      var r = I.regard, p = q.pente - I.hauteur;
      cam.position.set(oeil[0], oeil[1] + Math.sin(vue.t * 31) * min(0.025, abs(v) * 0.00008), oeil[2]);
      cam.lookAt(oeil[0] + Math.cos(r) * Math.cos(p), oeil[1] + Math.sin(p), oeil[2] + Math.sin(r) * Math.cos(p));
      var auto0 = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = auto0;
    },
    /* la route est filmée exactement depuis les yeux du conducteur, avec le même objectif */
    oeil: yeux,
    reglage: reglage
  };
};
