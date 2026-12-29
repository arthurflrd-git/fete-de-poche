/* Grand Thune City 3D — partie « mobilier » : végétation, mobilier urbain, monuments animés et petite vie.
 * Tout est rangé par cases de 7 tuiles : seules les cases utiles (distance, champ de la caméra) sont recopiées
 * dans les InstancedMesh, quelques fois par seconde. Le vent, les feux, les guirlandes et la fumée vivent dans les shaders.
 * Purement visuel : la simulation est lue, jamais modifiée.
 */
GTC3D.parties.mobilier = function* (ctx) { // par étapes : « yield » rend la main à la page (chantier.js)
  'use strict';
  var THREE = ctx.THREE, V = ctx.V, ville = ctx.ville, T = ctx.T, W = V.W, H = V.H, P = ville.P, NB = ville.NB, scene = ctx.scene;
  var PI = Math.PI, SOL = ctx.TROTTOIR, MER = ctx.MER, TAILLE = W * T;

  /* ================= outils ================= */
  var graine = 90210;
  function alea() { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; }
  function entre(a, b) { return a + (b - a) * alea(); }
  function choix(l) { return l[Math.floor(alea() * l.length)]; }
  function lin(hex) { var c = new THREE.Color(hex).convertSRGBToLinear(); return [c.r, c.g, c.b]; }
  function mel(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function fois(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  var m4 = new THREE.Matrix4(), m4b = new THREE.Matrix4(), v3 = new THREE.Vector3(), v3b = new THREE.Vector3(), ech = new THREE.Vector3(), qt = new THREE.Quaternion(), qt2 = new THREE.Quaternion(), eul = new THREE.Euler();
  var HAUTY = new THREE.Vector3(0, 1, 0), BLANC = [1, 1, 1];

  /* Assembleur de géométrie. aX = (émission, code, teinte par exemplaire, vent). */
  function Modele() { this.p = []; this.n = []; this.u = []; this.c = []; this.x = []; this.i = []; }
  var UVB = [0.03, 0.97]; // texel blanc de l'atlas
  Modele.prototype.geo = function (g, mat, col, o) {
    o = o || {}; if (mat) g.applyMatrix4(mat);
    var pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, d = this.p.length / 3, k, y0 = 1e9, y1 = -1e9, uvp = o.uvp || UVB;
    if (o.bas != null) for (k = 0; k < pa.count; k++) { y0 = Math.min(y0, pa.getY(k)); y1 = Math.max(y1, pa.getY(k)); }
    for (k = 0; k < pa.count; k++) {
      var f = o.bas != null ? o.bas + (1 - o.bas) * (pa.getY(k) - y0) / Math.max(0.01, y1 - y0) : 1;
      this.p.push(pa.getX(k), pa.getY(k), pa.getZ(k)); this.n.push(na.getX(k), na.getY(k), na.getZ(k));
      if (o.uv) this.u.push(o.uv[0] + (o.uv[2] - o.uv[0]) * ua.getX(k), o.uv[1] + (o.uv[3] - o.uv[1]) * ua.getY(k)); else this.u.push(uvp[0], uvp[1]);
      this.c.push(col[0] * f, col[1] * f, col[2] * f); this.x.push(o.emi || 0, o.code || 0, o.t || 0, o.v || 0);
    }
    if (g.index) for (k = 0; k < g.index.count; k++) this.i.push(d + g.index.getX(k)); else for (k = 0; k < pa.count; k++) this.i.push(d + k);
    return this;
  };
  function mat(x, y, z, rx, ry, rz) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), new THREE.Vector3(1, 1, 1)); }
  Modele.prototype.boite = function (x, y, z, lx, ly, lz, col, o) { o = o || {}; return this.geo(new THREE.BoxGeometry(lx, ly, lz), mat(x, y + (o.centre ? 0 : ly / 2), z, o.rx, o.ry, o.rz), col, o); };
  Modele.prototype.cyl = function (x, y, z, r0, r1, h, n, col, o) { o = o || {}; return this.geo(new THREE.CylinderGeometry(r1, r0, h, n, o.seg || 1, !!o.ouvert), mat(x, y + (o.centre ? 0 : h / 2), z, o.rx, o.ry, o.rz), col, o); };
  Modele.prototype.boule = function (x, y, z, rx, ry, rz, n, m, col, o) { var g = new THREE.SphereGeometry(1, n, m); g.scale(rx, ry, rz); return this.geo(g, mat(x, y, z, 0, (o && o.ry) || 0, 0), col, o); };
  Modele.prototype.tube = function (a, b, r0, r1, n, col, o) {
    var d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, n, 1, !(o && o.ferme)); g.translate(0, L / 2, 0);
    return this.geo(g, new THREE.Matrix4().compose(new THREE.Vector3(a[0], a[1], a[2]), new THREE.Quaternion().setFromUnitVectors(HAUTY, d.normalize()), new THREE.Vector3(1, 1, 1)), col, o);
  };
  /* Latte ou poutre de bois : le fil suit la longueur, chaque pièce prend une autre bande de l'image. */
  Modele.prototype.latte = function (x, y, z, lx, ly, lz, col, o) {
    var g = new THREE.BoxGeometry(lx, ly, lz), p = g.attributes.position, u = g.attributes.uv, q = lz > lx && lz > ly ? 2 : ly > lx ? 1 : 0, L = [lx, ly, lz][q], b = alea() * 0.78, k; for (k = 0; k < p.count; k++) { var P = [p.getX(k), p.getY(k), p.getZ(k)], s = (q ? P[0] : P[2]) / Math.max(q ? lx : lz, 0.1) * 0.5 + (q === 1 ? P[2] / lz : P[1] / ly) * 0.5 + 0.5; u.setXY(k, P[q] / L + 0.5, b + s * 0.2); }
    o = Object.assign({ uv: A_FIL }, o || {}); return this.geo(g, mat(x, y + ly / 2, z, o.rx, o.ry, o.rz), col, o);
  };
  /* Pièce tournée : profil [hauteur, rayon] de bas en haut. */
  Modele.prototype.tour = function (x, z, P, n, col, o) { return this.geo(new THREE.LatheGeometry(P.map(function (p) { return new THREE.Vector2(p[1], p[0]); }), n), mat(x, 0, z), col, o); };
  Modele.prototype.marque = function (code) { for (var k = 1; k < this.x.length; k += 4) this.x[k] = code; return this; }; // -1 : stipe qui se courbe, -2 : couronne irrégulière (voir PLI)
  /* panneau plat tourné vers l'angle « lacet » (0 = +X), texte lisible de face */
  Modele.prototype.plan = function (x, y, z, w, h, lacet, uv, col, o) { o = o || {}; o.uv = uv; var g = new THREE.PlaneGeometry(w, h); g.rotateY(PI / 2); return this.geo(g, mat(x, y, z, 0, -lacet, o.rz || 0), col, o); };
  Modele.prototype.brut = function (pts, nrm, uvs, cols, xs, idx) { var d = this.p.length / 3, k; for (k = 0; k < pts.length; k++) { this.p.push(pts[k][0], pts[k][1], pts[k][2]); this.n.push(nrm[k][0], nrm[k][1], nrm[k][2]); this.u.push(uvs[k][0], uvs[k][1]); this.c.push(cols[k][0], cols[k][1], cols[k][2]); this.x.push(xs[k][0], xs[k][1], xs[k][2], xs[k][3]); } for (k = 0; k < idx.length; k++) this.i.push(d + idx[k]); };
  Modele.prototype.fin = function () {
    var g = new THREE.BufferGeometry(); function A(a, n) { return new THREE.BufferAttribute(new Float32Array(a), n); }
    g.setAttribute('position', A(this.p, 3)); g.setAttribute('normal', A(this.n, 3)); g.setAttribute('uv', A(this.u, 2)); g.setAttribute('color', A(this.c, 3)); g.setAttribute('aX', A(this.x, 4));
    var n = this.p.length / 3, h = 0, r = 0, k, d = new Float32Array(n * 2); for (k = 0; k < n; k++) { h = Math.max(h, this.p[k * 3 + 1]); r = Math.max(r, Math.hypot(this.p[k * 3], this.p[k * 3 + 2])); } for (k = 0; k < n; k++) { d[k * 2] = h; d[k * 2 + 1] = r; } g.setAttribute('aH', new THREE.BufferAttribute(d, 2)); // hauteur et rayon du modèle entier
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); return g;
  };

  /* ================= textures ================= */
  function toile(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  /* Feuillages : 4 x 4 cases de 256 px. Bords transparents remplis de la couleur moyenne et niveaux réduits à la main
   * (couverture conservée) : pas de liseré sombre ni d'arbre qui se déplume au loin. */
  var FE = 256, FN = 1024;
  function caseF(i, m) { m = m == null ? 3 : m; var x = (i % 4) * FE, y = Math.floor(i / 4) * FE; return [(x + m) / FN, 1 - (y + FE - m) / FN, (x + FE - m) / FN, 1 - (y + m) / FN]; }
  var F_FEUILLE = caseF(0), F_FLEUR = caseF(1), F_PIN = caseF(2), F_PALME = caseF(3, 1), F_DENSE = caseF(4), F_ECORCE = caseF(5), F_MASSIF = caseF(6), F_EVENTAIL = caseF(7), F_STIPE = caseF(8), F_HERBE = caseF(9);
  function gris(l, r) { l = Math.max(0, Math.min(255, l * 255)); r = r || 0; return 'rgb(' + Math.round(Math.min(255, l + r)) + ',' + Math.round(l) + ',' + Math.round(Math.max(0, l - Math.abs(r) * 1.3)) + ')'; }
  function feuille(g, x, y, L, l, a, lum, r) {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = gris(lum, r); g.beginPath(); g.moveTo(-L * 0.45, 0); g.quadraticCurveTo(-L * 0.05, -l, L * 0.55, 0); g.quadraticCurveTo(-L * 0.05, l, -L * 0.45, 0); g.fill();
    g.fillStyle = gris(lum * 0.84, r); g.beginPath(); g.moveTo(-L * 0.45, 0); g.quadraticCurveTo(-L * 0.05, l, L * 0.55, 0); g.closePath(); g.fill(); g.restore();
  }
  function atlasFeuilles() {
    var c = toile(FN, FN), g = c.getContext('2d'), i, k, a, r, x, y;
    function dans(n, f) { g.save(); g.translate((n % 4) * FE, Math.floor(n / 4) * FE); g.beginPath(); g.rect(1, 1, FE - 2, FE - 2); g.clip(); f(); g.restore(); }
    /* rameau : tige arquée et feuilles alternées ; plusieurs dizaines par case, du fond sombre vers le devant clair */
    function rameau(x, y, a, L, nb, lf, wf, lum) { var ar = entre(-0.5, 0.5), q, s, px, py; g.strokeStyle = gris(lum * 0.5, 14); g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.5, x + Math.cos(a + ar) * L, y + Math.sin(a + ar) * L); g.stroke(); for (var m = 1; m <= nb; m++) { q = m / nb; s = m % 2 ? 1 : -1; px = x + Math.cos(a + ar * q) * L * q; py = y + Math.sin(a + ar * q) * L * q; var b = a + ar * q + s * entre(0.5, 1.1) * (1.1 - q * 0.6), l = lf * entre(0.75, 1.2); feuille(g, px + Math.cos(b) * l * 0.5, py + Math.sin(b) * l * 0.5, l, wf * entre(0.8, 1.15), b, lum + entre(-0.09, 0.11), entre(-10, 24)); } }
    dans(0, function () { for (i = 0; i < 74; i++) { a = alea() * 6.28; k = i / 74; r = Math.sqrt(alea()) * (78 - k * 14); rameau(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + entre(-1.2, 1.2), entre(28, 46), 8, 17, 5.2, 0.52 + k * 0.4); } });
    dans(1, function () { for (i = 0; i < 330; i++) { a = alea() * 6.28; k = i / 330; r = Math.sqrt(alea()) * (112 - k * 14); x = 128 + Math.cos(a) * r; y = 128 + Math.sin(a) * r; var s = entre(4, 7), l = 0.48 + k * 0.42 + entre(-0.1, 0.08); if (i % 6 === 0) { feuille(g, x, y, 18, 5, a + entre(-1, 1), l * 0.62, 8); continue; } for (var p = 0; p < 4; p++) { var b = p * 1.571 + i; g.fillStyle = gris(l - (p % 2) * 0.09); g.beginPath(); g.ellipse(x + Math.cos(b) * s * 0.75, y + Math.sin(b) * s * 0.75, s * 0.72, s * 0.42, b, 0, 7); g.fill(); } } });
    dans(2, function () { g.lineCap = 'round'; for (i = 0; i < 62; i++) { a = alea() * 6.28; k = i / 62; r = Math.sqrt(alea()) * 88; x = 128 + Math.cos(a) * r; y = 128 + Math.sin(a) * r; for (var q = 0; q < 34; q++) { var b2 = q / 34 * 6.28 + alea() * 0.3, L = entre(15, 31); g.strokeStyle = gris(0.34 + k * 0.42 + entre(-0.1, 0.12), 6); g.lineWidth = entre(1.3, 2.1); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(b2) * L * 0.6, y + Math.sin(b2) * L * 0.6, x + Math.cos(b2 + 0.16) * L, y + Math.sin(b2 + 0.16) * L + 2); g.stroke(); } } });
    dans(3, function () { // palme : rachis vertical, folioles effilées, inégales, quelques manques et bouts secs
      for (var e = 0; e < 2; e++) for (var s2 = -1; s2 <= 1; s2 += 2) for (i = 0; i < 50; i++) { k = (i + alea() * 0.7) / 50; if (alea() < 0.06) continue; var yy = 236 - k * 224, larg = 122 * Math.pow(Math.sin(Math.min(1, k * 0.87 + 0.12) * PI), 0.55) * entre(0.72, 1), chu = 20 + k * 46 + entre(-7, 7), sec = alea() < 0.07; g.fillStyle = sec ? gris(0.74, 40) : gris((e ? 0.74 : 0.46) + entre(-0.1, 0.12), entre(-2, 16)); g.beginPath(); g.moveTo(128, yy + 2.4); g.quadraticCurveTo(128 + s2 * larg * 0.5, yy - chu * 0.68 + 2.4, 128 + s2 * larg, yy - chu + entre(-2, 5)); g.quadraticCurveTo(128 + s2 * larg * 0.5, yy - chu * 0.68 - 2.2, 128, yy - 2.2); g.fill(); }
      g.fillStyle = gris(0.8, 22); g.beginPath(); g.moveTo(123, 256); g.lineTo(127, 6); g.lineTo(129, 6); g.lineTo(133, 256); g.fill();
    });
    dans(4, function () { g.fillStyle = gris(0.34); g.fillRect(0, 0, FE, FE); for (i = 0; i < 1250; i++) { k = i / 1250; feuille(g, alea() * FE, alea() * FE, entre(12, 19), entre(3.6, 5.6), alea() * 6.28, 0.42 + k * 0.42 + entre(-0.1, 0.12), entre(-10, 22)); } });
    dans(5, function () { // écorce crevassée : plaques longues, sillons sombres, lichen
      g.fillStyle = gris(0.6, 4); g.fillRect(0, 0, FE, FE); for (i = 0; i < 420; i++) { x = alea() * FE; y = alea() * FE; g.strokeStyle = gris(entre(0.46, 0.82), 6); g.lineWidth = entre(2, 7); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + entre(-5, 5), y + 16, x + entre(-4, 4), y + entre(20, 46)); g.stroke(); }
      for (i = 0; i < 120; i++) { x = alea() * FE; y = alea() * FE; g.strokeStyle = gris(entre(0.16, 0.32), 5); g.lineWidth = entre(1, 2.8); g.beginPath(); g.moveTo(x, y); for (k = 0; k < 4; k++) { x += entre(-6, 6); y += entre(9, 18); g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 0.3; for (i = 0; i < 16; i++) { g.fillStyle = gris(0.86, -4); g.beginPath(); g.ellipse(alea() * FE, alea() * FE, entre(4, 14), entre(4, 18), 0, 0, 7); g.fill(); } g.globalAlpha = 1;
    });
    dans(6, function () { for (i = 0; i < 120; i++) { a = alea() * 6.28; k = i / 120; r = Math.sqrt(alea()) * (108 - k * 12); x = 128 + Math.cos(a) * r; y = 128 + Math.sin(a) * r; var s3 = entre(8, 12), l3 = 0.6 + k * 0.34; for (var p3 = 0; p3 < 5; p3++) { var b3 = p3 * 1.257 + i; g.fillStyle = gris(l3 - (p3 % 2) * 0.08 + entre(-0.04, 0.04)); g.beginPath(); g.ellipse(x + Math.cos(b3) * s3 * 0.6, y + Math.sin(b3) * s3 * 0.6 * 0.8, s3 * 0.58, s3 * 0.36, b3, 0, 7); g.fill(); } g.fillStyle = 'rgb(206,172,96)'; g.beginPath(); g.arc(x, y, s3 * 0.2, 0, 7); g.fill(); } });
    dans(7, function () { // éventail de palmier : segments rayonnants, bouts fendus
      for (var e = 0; e < 2; e++) for (i = 0; i < 40; i++) { k = (i + alea() * 0.6) / 40; a = -PI / 2 + (k - 0.5) * 4.8; var L4 = 116 * (0.8 + 0.2 * Math.cos((k - 0.5) * 4)) * entre(0.86, 1.02); feuille(g, 128 + Math.cos(a) * L4 * 0.46, 150 + Math.sin(a) * L4 * 0.46, L4, 6, a, (e ? 0.74 : 0.46) + entre(-0.1, 0.1), entre(-2, 14)); } g.fillStyle = gris(0.7, 20); g.fillRect(125, 148, 6, 108); });
    dans(8, function () { // stipe : cicatrices de feuilles en anneaux inégaux, gerçures verticales ; raccord en haut et en bas
      g.fillStyle = gris(0.62, 5); g.fillRect(0, 0, FE, FE); var hs = [0, 34, 62, 101, 131, 168, 196, 230, 256], w1 = alea() * 6; for (i = 0; i < 8; i++) { var h0 = hs[i], h1 = hs[i + 1]; for (x = 0; x < FE; x += 2) { var on = Math.sin(x / FE * 6.2832 + w1 + i) * 2.2 + Math.sin(x / FE * 18.85 + i * 2) * 0.7; g.fillStyle = gris(0.68 + 0.04 * Math.sin(x * 0.4 + i), 6); g.fillRect(x, h0 + on + 2, 2, (h1 - h0) * 0.36); g.fillStyle = gris(0.42 + 0.06 * Math.sin(x * 0.21 + i * 2), 5); g.fillRect(x, h0 + on, 2, 2); g.fillStyle = gris(0.55, 5); g.fillRect(x, h0 + on - 3, 2, 3); if (!i) { g.fillStyle = gris(0.42, 5); g.fillRect(x, 256 + on, 2, 2); g.fillStyle = gris(0.55, 5); g.fillRect(x, 253 + on, 2, 3); } } }
      for (i = 0; i < 90; i++) { x = alea() * FE; y = alea() * FE; g.strokeStyle = gris(entre(0.26, 0.42), 4); g.globalAlpha = 0.55; g.lineWidth = entre(0.8, 1.8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + entre(-2, 2), y + entre(8, 24)); g.stroke(); } for (i = 0; i < 200; i++) { g.fillStyle = gris(entre(0.4, 0.88), 6); g.globalAlpha = 0.3; g.fillRect(alea() * FE, alea() * FE, 2, entre(4, 12)); } g.globalAlpha = 1; });
    dans(9, function () { for (i = 0; i < 150; i++) { k = i / 150; x = 128 + (alea() - 0.5) * 150; var dx = (x - 128) * entre(0.3, 0.9) + entre(-14, 14), ht = entre(90, 240); g.fillStyle = gris(0.4 + k * 0.45 + entre(-0.1, 0.1), entre(0, 20)); g.beginPath(); g.moveTo(x - 3, 256); g.quadraticCurveTo(x + dx * 0.3, 256 - ht * 0.6, x + dx, 256 - ht); g.quadraticCurveTo(x + dx * 0.3 + 3.4, 256 - ht * 0.5, x + 3, 256); g.fill(); } });
    function couverture(t, n2, x1, y1, l, e) { var s = 0; for (var yy = y1; yy < y1 + l; yy++) for (var xx = x1; xx < x1 + l; xx++) if (t[(yy * n2 + xx) * 4 + 3] * e > 127) s++; return s / (l * l); }
    function niveaux() {
    var src = g.getImageData(0, 0, FN, FN).data, n = FN, niv = new Uint8Array(FN * FN * 4), cel, cx, cy;
    for (cel = 0; cel < 16; cel++) { // remplissage du vide et retournement vertical
      var x0 = (cel % 4) * FE, y0 = Math.floor(cel / 4) * FE, sr = 0, sg = 0, sb = 0, ns = 0, j;
      for (cy = 0; cy < FE; cy++) for (cx = 0; cx < FE; cx++) { j = ((y0 + cy) * FN + x0 + cx) * 4; if (src[j + 3] > 127) { sr += src[j]; sg += src[j + 1]; sb += src[j + 2]; ns++; } }
      ns = ns || 1; sr /= ns; sg /= ns; sb /= ns;
      for (cy = 0; cy < FE; cy++) for (cx = 0; cx < FE; cx++) { j = ((y0 + cy) * FN + x0 + cx) * 4; var d = ((FN - 1 - y0 - cy) * FN + x0 + cx) * 4, al = src[j + 3], f = al > 40 ? 1 : 0; niv[d] = f ? src[j] : sr; niv[d + 1] = f ? src[j + 1] : sg; niv[d + 2] = f ? src[j + 2] : sb; niv[d + 3] = al; }
    }
    var cible = [], mips = [{ data: niv, width: FN, height: FN }];
    for (cel = 0; cel < 16; cel++) cible.push(couverture(niv, FN, (cel % 4) * FE, Math.floor(cel / 4) * FE, FE, 1));
    while (n > 1) {
      var av = mips[mips.length - 1].data, m = n >> 1, nv = new Uint8Array(m * m * 4), q2, q3;
      for (cy = 0; cy < m; cy++) for (cx = 0; cx < m; cx++) for (q2 = 0; q2 < 4; q2++) { q3 = (cy * 2 * n + cx * 2) * 4 + q2; nv[(cy * m + cx) * 4 + q2] = (av[q3] + av[q3 + 4] + av[q3 + n * 4] + av[q3 + n * 4 + 4] + 2) >> 2; }
      var lc = m / 4;
      if (lc >= 4) for (cel = 0; cel < 16; cel++) {
        var bx = (cel % 4) * lc, by = Math.floor(cel / 4) * lc, lo = 0.6, hi = 5, it; if (cible[cel] <= 0 || cible[cel] > 0.97) continue;
        for (it = 0; it < 8; it++) { var mi = (lo + hi) / 2; if (couverture(nv, m, bx, by, lc, mi) < cible[cel]) lo = mi; else hi = mi; }
        for (var yy2 = by; yy2 < by + lc; yy2++) for (var xx2 = bx; xx2 < bx + lc; xx2++) { q3 = (yy2 * m + xx2) * 4 + 3; nv[q3] = Math.min(255, nv[q3] * hi); }
      }
      mips.push({ data: nv, width: m, height: m }); n = m;
    }
    return mips;
    }
    var mips = niveaux(), t = new THREE.DataTexture(mips[0].data, FN, FN, THREE.RGBAFormat); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; t.jetable = true;
    /* feuilles photographiées (CC0, voir modeles/LICENCES.md) ; si l'image manque, le dessin reste */
    var img = new Image();
    img.onload = function () {
      try {
        [0, 1, 2, 3, 4, 6, 9].forEach(function (i) { var x = i % 4 * 256, y = Math.floor(i / 4) * 256, x2 = i % 4 * FE, y2 = Math.floor(i / 4) * FE; g.clearRect(x2, y2, FE, FE); g.drawImage(img, x, y, 256, 256, x2, y2, FE, FE); });
        var m = niveaux(); t.image.data = m[0].data; t.mipmaps = m; t.needsUpdate = true;
      } catch (e) { /* page ouverte depuis un fichier : on garde le dessin */ }
    };
    img.src = 'img/vegetation/lagune-feuillage.webp';
    return t;
  }

  /* Atlas du mobilier : blanc uni, panneaux, affiches inventées, enseignes. */
  function R(x, y, w, h) { return [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024]; }
  var A_FIL = R(130, 2, 248, 90), A_TOLE = R(386, 2, 248, 90), A_BETON = R(642, 2, 184, 90), A_FONTE = R(834, 2, 186, 90), ZT = { uv: A_TOLE }, ZB = { uv: A_BETON }, ZF = { uv: A_FONTE };
  var A_PANNEAU = R(1, 129, 126, 126), A_AFFICHE = R(2, 258, 124, 252), A_KIOSQUE = R(0, 512, 512, 64), A_REVUES = R(0, 576, 256, 128), A_BOIS = R(256, 576, 128, 128), A_COURRIER = R(384, 576, 128, 64), A_BUS = R(512, 512, 256, 48), A_ROUE = R(512, 560, 512, 64), A_RUE = R(1, 97, 126, 30), A_PORT = R(384, 640, 128, 32), A_ETOILE = R(512, 640, 256, 256), A_BRIQUE = R(0, 704, 256, 256), A_GUICHET = R(256, 704, 256, 64), A_TROU = R(768, 640, 128, 128), A_ROCHE = R(256, 768, 256, 256), A_BANNIERE = R(896, 640, 64, 154);
  function atlasObjets() {
    var c = toile(1024, 1024), g = c.getContext('2d'), i, k; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 128);
    /* matières claires, teintées par la couleur de la pièce : fil du bois, tôle peinte usée, béton, fonte. Le coin gauche reste blanc uni. */
    (function () { var j, x, y; function zone(q, f) { g.save(); g.beginPath(); g.rect(q[0], q[1], q[2], q[3]); g.clip(); g.translate(q[0], q[1]); f(q[2], q[3]); g.restore(); } function v(l, d) { l = Math.max(0, Math.min(255, l)); return 'rgb(' + (l | 0) + ',' + (l - (d || 0) | 0) + ',' + (l - 2 * (d || 0) | 0) + ')'; }
      zone([128, 0, 252, 94], function (w, h) { g.fillStyle = v(214, 4); g.fillRect(0, 0, w, h); for (j = 0; j < 260; j++) { y = alea() * h; g.strokeStyle = v(entre(130, 252), 7); g.globalAlpha = 0.45; g.lineWidth = entre(0.6, 2); g.beginPath(); g.moveTo(-5, y); g.bezierCurveTo(w * 0.3, y + entre(-3, 3), w * 0.7, y + entre(-3, 3), w + 5, y + entre(-2, 2)); g.stroke(); } for (j = 0; j < 5; j++) { g.fillStyle = v(96, 12); g.beginPath(); g.ellipse(alea() * w, alea() * h, 4, 2, 0, 0, 7); g.fill(); } });
      zone([384, 0, 252, 94], function (w, h) { g.fillStyle = v(236, 1); g.fillRect(0, 0, w, h); for (j = 0; j < 240; j++) { g.globalAlpha = entre(0.04, 0.16); g.fillStyle = alea() < 0.6 ? '#4a3a2c' : '#fff'; g.beginPath(); g.ellipse(alea() * w, alea() * h, entre(2, 18), entre(2, 10), 0, 0, 7); g.fill(); } for (j = 0; j < 46; j++) { x = alea() * w; g.globalAlpha = entre(0.1, 0.3); g.fillStyle = '#5a4230'; g.fillRect(x, alea() * 30, entre(0.8, 2.4), entre(16, 60)); } g.globalAlpha = 1; for (j = 0; j < 26; j++) { g.fillStyle = 'rgba(128,72,38,.7)'; g.beginPath(); g.ellipse(alea() * w, h - alea() * alea() * 40, entre(1, 5), entre(1, 4), 0, 0, 7); g.fill(); } var d = g.createLinearGradient(0, h - 26, 0, h); d.addColorStop(0, 'rgba(84,56,36,0)'); d.addColorStop(1, 'rgba(84,56,36,.6)'); g.fillStyle = d; g.fillRect(0, h - 26, w, 26); });
      zone([640, 0, 188, 94], function (w, h) { g.fillStyle = v(222, 3); g.fillRect(0, 0, w, h); for (j = 0; j < 900; j++) { g.globalAlpha = entre(0.05, 0.3); g.fillStyle = alea() < 0.55 ? '#5a5044' : '#fff'; g.fillRect(alea() * w, alea() * h, entre(1, 4), entre(1, 3)); } for (j = 0; j < 30; j++) { g.globalAlpha = 0.12; g.fillStyle = '#3e362c'; g.fillRect(alea() * w, 0, entre(1, 5), entre(20, 90)); } });
      zone([832, 0, 190, 94], function (w, h) { g.fillStyle = v(206, 2); g.fillRect(0, 0, w, h); for (j = 0; j < 1100; j++) { g.globalAlpha = entre(0.08, 0.3); g.fillStyle = alea() < 0.5 ? '#2c2824' : '#fff'; g.fillRect(alea() * w, alea() * h, entre(1, 3), entre(1, 3)); } for (j = 0; j < 22; j++) { g.globalAlpha = 0.35; g.fillStyle = '#7d4c2e'; g.beginPath(); g.ellipse(alea() * w, h * 0.55 + alea() * h * 0.45, entre(2, 9), entre(1, 5), 0, 0, 7); g.fill(); } });
    })();
    function txt(s, x, y, t, col, max, fam) { g.font = '900 ' + t + 'px ' + (fam || 'Bungee, "Arial Black", Arial, sans-serif'); g.fillStyle = col; g.fillText(s, x, y, max || 400); }
    function poly(x, y, r, n, a, col) { g.fillStyle = col; g.beginPath(); for (var q = 0; q < n; q++) g.lineTo(x + Math.cos(a + q / n * 6.283) * r, y + Math.sin(a + q / n * 6.283) * r); g.closePath(); g.fill(); }
    function rond(x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    function rr(x, y, w, h, r, col) { g.fillStyle = col; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); }
    // panneaux (8 variantes de 128 px)
    poly(64, 192, 62, 8, PI / 8, '#f4f4f4'); poly(64, 192, 57, 8, PI / 8, '#b3202c'); txt('STOP', 64, 194, 34, '#fff', 100, 'Arial, sans-serif');
    rond(192, 192, 61, '#c02330'); rond(192, 192, 47, '#f4f4f4'); txt('50', 192, 195, 52, '#16161c', 80, 'Arial, sans-serif');
    rr(260, 132, 120, 120, 14, '#f4f4f4'); rr(265, 137, 110, 110, 11, '#1b4fa8'); txt('P', 320, 196, 88, '#fff', 90, 'Arial, sans-serif');
    rr(388, 132, 120, 120, 14, '#f4f4f4'); rr(393, 137, 110, 110, 11, '#1b4fa8'); poly(448, 200, 50, 3, -PI / 2, '#f4f4f4'); g.fillStyle = '#16161c'; g.beginPath(); g.arc(449, 178, 6, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#16161c'; g.lineCap = 'round'; g.beginPath(); g.moveTo(449, 186); g.lineTo(447, 202); g.lineTo(438, 218); g.moveTo(447, 202); g.lineTo(457, 218); g.moveTo(438, 196); g.lineTo(459, 194); g.stroke();
    rond(576, 192, 61, '#f4f4f4'); rond(576, 192, 57, '#c02330'); g.fillStyle = '#fff'; g.fillRect(536, 181, 80, 22);
    poly(704, 178, 74, 3, PI / 2, '#c02330'); poly(704, 178, 46, 3, PI / 2, '#f4f4f4');
    rr(772, 132, 120, 120, 14, '#0f5c4c'); g.fillStyle = '#f4f4f4'; rr(792, 152, 80, 58, 10, '#f4f4f4'); g.fillStyle = '#0f5c4c'; g.fillRect(799, 160, 66, 24); rond(810, 212, 8, '#f4f4f4'); rond(854, 212, 8, '#f4f4f4'); txt('LIGNE 7', 832, 234, 20, '#ffd23f', 100, 'Arial, sans-serif');
    poly(960, 204, 70, 3, -PI / 2, '#c02330'); poly(960, 204, 46, 3, -PI / 2, '#f6c63a'); txt('!', 960, 206, 50, '#16161c', 60, 'Arial, sans-serif');
    // affiches (8 variantes de 128 x 256)
    var AF = [['#ff5a4a', '#ffc23d', ['SODA', 'ZOUK'], '« Ça pique', 'le portefeuille »'], ['#1c2b6b', '#e63d8f', ['RADIO', 'LAGUNE'], '98,7 — que', 'des vieux tubes'], ['#0f7a6b', '#e9e2c4', ['VOTEZ', 'BARON'], 'Il a déjà', 'tout prévu.'], ['#5b2a86', '#38c7d8', ['CINÉ', 'GRAIN'], 'LE CASSEUR', 'DE TIRELIRES 4'], ['#f3efe2', '#e2452f', ['PIZZA', 'NÉON'], 'Presque de la', 'vraie mozza'], ['#f0a51e', '#23303f', ['TAXI', 'LENT'], 'On arrive.', 'Un jour.'], ['#2d8ed0', '#f7f1d8', ['MER', 'BLEUE'], 'Baignade permise', 'le mardi'], ['#222630', '#9be33c', ['MUSCLE', '+++'], 'Abonnement', 'à vie. Vraiment.']];
    AF.forEach(function (a, n) {
      g.save(); g.beginPath(); g.rect(n * 128, 256, 128, 256); g.clip(); g.translate(n * 128, 256);
      var d = g.createLinearGradient(0, 0, 60, 256); d.addColorStop(0, a[0]); d.addColorStop(1, '#' + new THREE.Color(a[0]).lerp(new THREE.Color(a[1]), 0.35).getHexString()); g.fillStyle = d; g.fillRect(0, 0, 128, 256);
      g.fillStyle = a[1]; if (n % 4 === 0) { for (k = 0; k < 14; k++) { g.save(); g.translate(64, 150); g.rotate(k * 0.449); g.globalAlpha = 0.55; g.fillRect(-7, 0, 14, 170); g.restore(); } rond(64, 150, 38, a[1]); rr(50, 116, 28, 66, 8, a[0]); g.fillStyle = '#fff'; g.fillRect(52, 138, 24, 16); }
      else if (n % 4 === 1) { for (k = 5; k > 0; k--) { g.globalAlpha = 0.25 + (5 - k) * 0.17; rond(64, 156, k * 13, k % 2 ? a[1] : a[0]); } g.globalAlpha = 1; rond(64, 156, 9, '#fff'); }
      else if (n % 4 === 2) { rond(64, 132, 25, a[1]); g.fillStyle = a[1]; g.beginPath(); g.ellipse(64, 206, 44, 44, 0, PI, 0); g.fill(); g.fillStyle = a[0]; g.fillRect(46, 126, 36, 9); poly(64, 176, 10, 3, PI / 2, a[0]); }
      else { for (k = 0; k < 7; k++) { g.globalAlpha = 0.9; g.save(); g.translate(8 + k * 19, 190 - (k * 37 % 60)); g.fillRect(0, 0, 15, 90); g.restore(); } g.globalAlpha = 1; rond(92, 112, 17, '#ffe9a8'); }
      g.globalAlpha = 1; var clair = n === 4 ? '#c8321f' : '#fff'; txt(a[2][0], 64, 34, 34, clair, 116); txt(a[2][1], 64, 70, 34, n === 4 ? '#23303f' : a[1], 116);
      g.fillStyle = 'rgba(12,12,20,.72)'; g.fillRect(0, 214, 128, 42); txt(a[3], 64, 226, 13, '#fff', 120, 'Arial, sans-serif'); txt(a[4], 64, 243, 13, '#fff', 120, 'Arial, sans-serif'); g.restore();
    });
    rr(0, 512, 512, 64, 1, '#123c33'); g.strokeStyle = '#e8c15a'; g.lineWidth = 4; g.strokeRect(5, 517, 502, 54); txt('PRESSE & RUMEURS', 256, 546, 40, '#f3d98a', 480);
    g.fillStyle = '#2a211c'; g.fillRect(0, 576, 256, 128); var cr = ['#d9483b', '#3b8ed9', '#e8b93b', '#46a36a', '#c65fb0', '#efe9da', '#3f4a78', '#e07b39']; for (i = 0; i < 24; i++) { var rx = (i % 8) * 32 + 2, ry = 578 + Math.floor(i / 8) * 42; g.fillStyle = cr[(i * 5 + Math.floor(i / 8)) % 8]; g.fillRect(rx, ry, 28, 38); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(rx + 3, ry + 3, 22, 7); g.fillStyle = cr[(i * 3 + 2) % 8]; g.beginPath(); g.arc(rx + 14, ry + 24, 8, 0, 7); g.fill(); }
    g.fillStyle = '#c99c62'; g.fillRect(256, 576, 128, 128); for (i = 0; i < 5; i++) { g.fillStyle = ['#b98a50', '#c4955a', '#ae7f48', '#cda269', '#b58750'][i]; g.fillRect(256, 576 + i * 25.6, 128, 24); for (k = 0; k < 9; k++) { g.fillStyle = 'rgba(80,48,20,.22)'; g.fillRect(256 + alea() * 110, 578 + i * 25.6 + alea() * 20, entre(10, 50), 1.6); } } g.fillStyle = '#9a6c3a'; g.fillRect(256, 576, 14, 128); g.fillRect(370, 576, 14, 128); g.save(); g.translate(320, 640); g.rotate(-0.86); g.fillRect(-80, -7, 160, 14); g.restore(); g.fillStyle = 'rgba(40,24,10,.6)'; for (i = 0; i < 4; i++) { g.fillRect(261 + (i % 2) * 114, 583 + (i > 1 ? 110 : 0), 4, 4); }
    g.fillStyle = '#f0b81e'; g.fillRect(384, 576, 128, 64); txt('COURRIER', 448, 600, 22, '#15305c', 118); g.fillStyle = '#15305c'; g.fillRect(404, 618, 88, 7);
    g.fillStyle = '#0f5c4c'; g.fillRect(512, 512, 256, 48); txt('BUS · LA LAGUNE', 640, 537, 25, '#fff', 240);
    var dr = g.createLinearGradient(512, 0, 1024, 0); dr.addColorStop(0, '#d92c7a'); dr.addColorStop(0.5, '#7a35c9'); dr.addColorStop(1, '#1f8fd0'); g.fillStyle = dr; g.fillRect(512, 560, 512, 64); txt('LA GRANDE ROUE', 768, 594, 44, '#fff', 490);
    g.fillStyle = '#2a2d35'; g.fillRect(384, 640, 128, 32); txt('PORT-LAGUNE', 448, 658, 17, '#ffd23f', 116);
    ['Rue des Combines', 'Bd des Mouettes', 'Rue du Pélican', 'Quai du Baron', 'Av. de la Thune', 'Bd du Soleil', 'Rue Sans-Retour', 'Rue des Filous'].forEach(function (n, q) { g.fillStyle = '#17457c'; g.fillRect(q * 128, 96, 128, 32); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(q * 128 + 4, 100, 120, 24); txt(n, q * 128 + 64, 113, 14, '#fff', 112, 'Arial, sans-serif'); });
    // disque étoilé au centre de la roue
    rond(640, 768, 127, '#fff'); for (i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#e33a80' : '#ffcf3d'; g.beginPath(); g.moveTo(640, 768); g.arc(640, 768, 120, i * PI / 8, (i + 1) * PI / 8); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); for (i = 0; i < 10; i++) { var rs = i % 2 ? 36 : 88; g.lineTo(640 + Math.cos(i * PI / 5 - PI / 2) * rs, 768 + Math.sin(i * PI / 5 - PI / 2) * rs); } g.fill(); txt('T', 640, 772, 54, '#7a35c9');
    for (i = 0; i < 16; i++) for (k = 0; k < 9; k++) { var l = 0.82 + alea() * 0.2; g.fillStyle = 'rgb(' + Math.round(178 * l) + ',' + Math.round(96 * l) + ',' + Math.round(74 * l) + ')'; g.fillRect(k * 32 - (i % 2) * 16, 704 + i * 16, 30, 14); } g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#a89a8c'; g.fillRect(0, 704, 256, 256); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ffd23f'; g.fillRect(256, 704, 256, 64); txt('BILLETS', 384, 724, 28, '#7a1f4a', 240); txt('vertige compris', 384, 751, 18, '#7a1f4a', 240, 'Arial, sans-serif');
    // bannière teintée des lampadaires : vagues et soleil
    g.fillStyle = '#fff'; g.fillRect(896, 640, 64, 154); g.fillStyle = '#6f6f6f'; g.fillRect(896, 640, 64, 8); g.fillRect(896, 786, 64, 8); rond(928, 684, 18, '#ffe9a0'); g.lineWidth = 6; g.strokeStyle = '#777'; for (i = 0; i < 4; i++) { g.beginPath(); for (k = 0; k <= 16; k++) g.lineTo(898 + k * 3.75, 716 + i * 13 + Math.sin(k * 0.8 + i) * 4); g.stroke(); } txt('GTC', 928, 772, 20, '#555', 56);
    // roche
    g.fillStyle = '#8d8578'; g.fillRect(256, 768, 256, 256); for (i = 0; i < 260; i++) { g.fillStyle = 'rgba(' + (alea() < 0.5 ? '40,36,34' : '210,200,184') + ',' + entre(0.05, 0.22).toFixed(2) + ')'; g.save(); g.beginPath(); g.rect(256, 768, 256, 256); g.clip(); g.translate(256 + alea() * 256, 768 + alea() * 256); g.rotate(alea() * 3); g.fillRect(0, 0, entre(6, 46), entre(3, 16)); g.restore(); }
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; t.jetable = true; return t;
  }
  var tFeuille = atlasFeuilles(); yield; var tObjet = atlasObjets(); yield;

  /* ================= matériaux ================= */
  var U = { uT: { value: 0 }, uFeux: { value: 0 }, uNuit: { value: 0 }, uVent: { value: 1 }, uCible: { value: new THREE.Vector4() }, uOeil: { value: new THREE.Vector3() }, uJour: { value: 1 }, uMouille: { value: 0 } };
  function unis(sh) { for (var k in U) sh.uniforms[k] = U[k]; }
  /* Un objet entier s'efface net, sans trame, à moins de 54 unités de la caméra ou quand il coupe la ligne caméra-joueur.
   * (uCible : position du joueur, w = 1 si elle compte ; uOeil : la caméra, que three ne transmet pas aux matériaux Lambert). Son ombre portée reste. */
  var EFFACE_V = [
    '#ifdef USE_INSTANCING', '{ vec3 o = instanceMatrix[3].xyz, c = uOeil; float e = length(instanceMatrix[1].xyz), top = o.y + aH.x * e; vec2 q = o.xz - c.xz;',
    ' float g = step(54., length(vec3(q.x, c.y - clamp(c.y, o.y, top), q.y)));',
    ' if (uCible.w > .5) { vec2 v = uCible.xz - c.xz; float l = max(length(v), 1.); v /= l; float s = dot(q, v), ligne = mix(c.y, uCible.y, clamp(s / l, 0., 1.));',
    '  if (s > 0. && s < l && top > ligne - 3. && o.y < ligne) g = min(g, max(step(3., abs(q.x * v.y - q.y * v.x) - .3 * aH.y * e), step(l - 7., s))); }',
    ' transformed *= g; }', '#endif'].join('\n');
  /* Cycle des feux de la simulation (m9-rue.js) : même décalage par carrefour, retrouvé d'après la position de l'objet. */
  var PHASE = 'float feuU(float ax, vec2 o) { vec2 n = floor((o / 32. - 1.) / 14. + .5); return mod(uFeux + ax + mod((n.x + n.y) * 20., 24.), 24.); }\n';
  /* Chaque arbre a sa silhouette, tirée de sa position : le palmier s'arque, la couronne se bosselle. Même calcul pour l'image et pour l'ombre. */
  var PLI = ['#ifdef USE_INSTANCING', 'if (aX.y < -.5) { vec2 hz = fract(instanceMatrix[3].xz * vec2(.0137, .0191) + .37), hw = fract(hz * 7.31); float hy = clamp(position.y / aH.x, 0., 1.);',
    ' if (aX.y > -1.5) { transformed.xz += (hz - .5) * 26. * pow(hy, 1.7) + (hw - .5) * 7. * sin(hy * 3.14); }',
    ' else { float an = atan(position.z, position.x); transformed.xz *= 1. + smoothstep(.3, .6, hy) * (.17 * sin(an * 2. + hz.x * 6.28) + .12 * sin(an * 3. + position.y * .09 + hz.y * 6.28)); transformed.y *= 1. + .1 * sin(an * 2. + hw.x * 6.28) * hy; transformed.xz += (hz - .5) * 9. * hy * hy; } }', '#endif'].join('\n');
  function matiere(genre, instance) {
    var veg = genre === 'veg', m = new THREE.MeshLambertMaterial({ map: veg ? tFeuille : tObjet, vertexColors: true, alphaTest: veg ? 0.5 : 0.4, alphaToCoverage: veg, side: veg ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = function (sh) {
      unis(sh);
      sh.vertexShader = (veg ? '#undef DOUBLE_SIDED\n' : '') + 'attribute vec4 aX; attribute vec2 aH; varying float vEm; uniform vec4 uCible; uniform vec3 uOeil; uniform float uT, uFeux, uNuit, uVent;\n' + PHASE + sh.vertexShader
        .replace('#include <color_vertex>', [
          'vColor = color; vEm = aX.x; float code = aX.y; float ax = 0.; vec2 orig = vec2(0.);',
          '#ifdef USE_INSTANCING', 'ax = abs(instanceMatrix[0].x) > abs(instanceMatrix[0].z) ? 0. : 12.; orig = instanceMatrix[3].xz;', '#endif',
          '#ifdef USE_INSTANCING_COLOR', 'if (code > 29.5 && code < 31.5) vUv.x += floor(instanceColor.r * 8. + .5) * .125; else vColor *= mix(vec3(1.), instanceColor, aX.z);', '#endif',
          'if (code < .5) vEm *= uNuit;',
          'else if (code < 1.5) {}',
          'else if (code < 2.5) vEm *= smoothstep(.55, .6, fract(uT * .55 + orig.x * .013));',
          'else if (code > 9.5 && code < 14.5) { float u = feuU(ax, orig), on;',
          ' if (code < 10.5) on = step(11.4, u); else if (code < 11.5) on = step(9.4, u) * step(u, 11.4); else if (code < 12.5) on = step(u, 9.4); else { float pv = step(13., u) * step(u, 21.5); on = code < 13.5 ? 1. - pv : pv; }',
          ' vEm *= on; vColor *= mix(.22, 1., on); }',
          'else if (code > 19.5 && code < 21.5) vEm *= uNuit * (.35 + .65 * smoothstep(.35, .5, abs(fract((code - 20.) * 6. - uT * .22) - .5) * 2.));',
          'else if (code > 30.5) vEm = -1.;', // dos d'un panneau : tôle nue, sans le dessin
          'else if (code > 29.5) vEm *= uNuit;'
        ].join('\n'))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (veg ? PLI + '\n' : '') + [
          'if (aX.w > 0.) { float ph = uT * 1.35 + orig.x * .021 + orig.y * .017;',
          ' transformed.x += (sin(ph + position.y * .03) + .4 * sin(ph * 2.3)) * aX.w * uVent * 1.3; transformed.z += cos(ph * .8 + position.y * .03) * aX.w * uVent;',
          ' transformed += normal * sin(uT * 3.4 + dot(position, vec3(.33, .21, .29)) + orig.x) * aX.w * uVent * .55; }', EFFACE_V
        ].join('\n'));
      if (veg) sh.vertexShader = sh.vertexShader.replace('#include <lights_lambert_vertex>', '#include <lights_lambert_vertex>\nvIndirectFront = vIndirectFront * 1.35 + vLightFront * .1; vLightFront *= .86;\n#if NUM_DIR_LIGHTS > 0\nvLightFront += directionalLights[ 0 ].color * max( -dot( normalize( transformedNormal ), directionalLights[ 0 ].direction ), 0. ) * vec3( .34, .42, .14 );\n#endif');
      sh.fragmentShader = (veg ? '#undef DOUBLE_SIDED\n' : '') + 'varying float vEm;\n' + sh.fragmentShader
        .replace('#include <emissivemap_fragment>', 'if (vEm < -.5) diffuseColor.rgb = vColor; totalEmissiveRadiance += diffuseColor.rgb * max(vEm, 0.);');
    };
    m.customProgramCacheKey = function () { return 'mobilier-' + genre + (instance ? 'i' : 's'); };
    return m;
  }
  var MDUR = matiere('dur', true), MFIXE = matiere('dur', false), MVEG = matiere('veg', true), MTOUFFE = matiere('veg', true); MTOUFFE.side = THREE.FrontSide; // haies et couronnes lointaines : les feuilles du dos sont cachées par celles de devant (palmes : deux faces)
  var PROF = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tFeuille, alphaTest: 0.5 }); PROF.onBeforeCompile = function (sh) { sh.vertexShader = 'attribute vec4 aX; attribute vec2 aH;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + PLI); }; PROF.customProgramCacheKey = function () { return 'mobilier-ombre'; };

  var BR_V = '#include <fog_pars_vertex>\n', BR_F = '#include <fog_pars_fragment>\nfloat voile() {\n#ifdef USE_FOG\n#ifdef FOG_EXP2\nreturn exp(-fogDensity * fogDensity * fogDepth * fogDepth);\n#else\nreturn 1. - smoothstep(fogNear, fogFar, fogDepth);\n#endif\n#else\nreturn 1.;\n#endif\n}\n';
  function lueur(vs, fs, o) {
    var u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), k; for (k in U) u[k] = U[k]; for (k in (o.u || {})) u[k] = o.u[k];
    return new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vQ; varying vec4 vC; uniform float uT, uFeux, uNuit, uJour;\n' + PHASE + BR_V + vs, fragmentShader: 'varying vec2 vQ; varying vec4 vC; uniform float uT, uNuit, uJour, uMouille;\n' + BR_F + fs, transparent: true, depthWrite: false, fog: true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, side: o.side || THREE.FrontSide, toneMapped: false, polygonOffset: !!o.sol, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  /* halos : matrice = [taille, code, 0] + position ; code 10 = feu tricolore (couleur et hauteur selon la phase) */
  var MHALO = lueur('void main() { vec3 c = instanceMatrix[3].xyz; float s = instanceMatrix[0].x, code = instanceMatrix[0].y; vC = vec4(instanceColor, 1.); if (code > 9.5) { float u = feuU(code > 10.5 ? 12. : 0., c.xz); if (u < 9.4) { c.y -= 4.6; vC.rgb = vec3(.1, 1., .42); } else if (u < 11.4) vC.rgb = vec3(1., .62, .1); else { c.y += 4.6; vC.rgb = vec3(1., .12, .08); } } else if (code > 1.5) vC.a = smoothstep(.55, .6, fract(uT * .55 + c.x * .013)); vec4 mvPosition = viewMatrix * vec4(c, 1.); float d = -mvPosition.z; mvPosition.xyz *= 1. - 5. / max(d, 20.); s *= 1. + d * .0011; mvPosition.xy += position.xy * s; vQ = position.xy * 2.; vC.a *= smoothstep(15., 70., d) * uNuit; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    'void main() { float d = length(vQ); if (d > 1.) discard; float a = pow(1. - d, 2.6) * .55 + exp(-d * d * 60.) * .9; gl_FragColor = vec4(vC.rgb * a * vC.a * (.35 + .65 * voile()), 1.); }', { add: true });
  /* flaque de lampadaire : une nappe à hauteur de trottoir, une à hauteur de chaussée ; chacune ne garde que son sol, donc rien ne flotte devant les roues */
  var MFLAQUE = lueur('varying vec3 vS; void main() { vec4 w = instanceMatrix * vec4(position, 1.), mvPosition = viewMatrix * w; vQ = uv * 2. - 1.; vC = vec4(instanceColor, uNuit); vS = vec3(w.xz, normal.y); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    'varying vec3 vS; void main() { float d = length(vQ); if (d > 1.) discard; vec2 r = step(mod(vS.xy, ' + (P * T).toFixed(1) + '), vec2(' + (2 * T).toFixed(1) + ')); if (abs(max(r.x, r.y) - vS.z) > .5) discard; float a = pow(1. - d, 1.7) * .5 + exp(-d * d * 9.) * .14; gl_FragColor = vec4(vC.rgb * a * vC.a * (1. + uMouille * .5) * voile(), 1.); }', { add: true, sol: true });
  var MOMBRE = lueur('void main() { vec4 mvPosition = viewMatrix * instanceMatrix * vec4(position, 1.); vQ = uv * 2. - 1.; vC = vec4(instanceColor.r * smoothstep(38., 58., distance(instanceMatrix[3].xz, cameraPosition.xz))); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    'void main() { float d = max(length(vQ), .0); if (d > 1.) discard; gl_FragColor = vec4(.02, .02, .05, smoothstep(1., .15, d) * vC.x * voile()); }', { sol: true });

  /* ================= modèles : végétation ================= */
  /* carte de feuillage : quadrilatère orienté, normales arrondies autour du centre de la couronne */
  function carte(M, cx, cy, cz, s, ox, oy, oz, uv, col, vent, nc, teinte, ratio) {
    v3.set(ox, oy, oz).normalize(); qt.setFromUnitVectors(v3b.set(0, 0, 1), v3); qt2.setFromAxisAngle(v3b.set(0, 0, 1), alea() * 6.283); qt.multiply(qt2);
    var pts = [], nn = [], cc = [], xx = [], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], i;
    for (i = 0; i < 4; i++) {
      v3.set(C[i][0] * s * 0.5, C[i][1] * s * 0.5 * (ratio || 1), 0).applyQuaternion(qt); var x = cx + v3.x, y = cy + v3.y, z = cz + v3.z;
      pts.push([x, y, z]); v3.set(x - nc[0], (y - nc[1]) * 1.1, z - nc[2]).normalize(); v3.y += 0.25; v3.normalize(); nn.push([v3.x, v3.y, v3.z]); cc.push(col); xx.push([0, 0, teinte ? 1 : 0, vent]);
    }
    M.brut(pts, nn, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], cc, xx, [0, 1, 2, 0, 2, 3]);
  }
  /* boule feuillue : noyau sombre + cartes sur la surface */
  function touffe(M, L, n, taille, uv, bas, haut, y0, y1, teinte, nc, noyau) {
    var g = new THREE.IcosahedronGeometry(1, noyau == null ? 0 : noyau), loin = taille > 20, coeur = loin ? 0.66 : 0.5, k, c = nc || [L[0], L[1], L[2]]; g.scale(L[3] * coeur, L[4] * coeur, L[3] * coeur); if (!loin) { n = Math.round(n * 1.8); taille *= 0.64; }
    var u = g.attributes.uv, p = g.attributes.position, j; for (k = 0; k < p.count; k += 3) { // texture projetée face par face : le feuillage du cœur n'est jamais étiré
      var A = [0, 0, 0]; for (j = 0; j < 3; j++) { A[0] += p.getX(k + j); A[1] += p.getY(k + j); A[2] += p.getZ(k + j); } var ax = Math.abs(A[0]) > Math.abs(A[2]) ? 0 : 2; if (Math.abs(A[1]) > Math.abs(A[ax]) * 1.1) ax = 1;
      for (j = 0; j < 3; j++) { var P = [p.getX(k + j), p.getY(k + j), p.getZ(k + j)]; u.setXY(k + j, 0.5 + P[ax === 0 ? 2 : 0] / L[3] * 0.7, 0.5 + P[ax === 1 ? 2 : 1] / L[3] * 0.7); } }
    M.geo(g, mat(L[0], L[1], L[2]), fois(mel(bas, haut, 0.5), teinte ? 1.15 : 0.7), { uv: F_DENSE, v: 0.6, t: teinte ? 1 : 0, bas: 0.72 });
    for (k = 0; k < n; k++) {
      var th = k * 2.39996 + entre(-0.3, 0.3), ph = 1 - 2 * (k + 0.5) / n, r = Math.sqrt(1 - ph * ph), e = loin ? entre(0.8, 1.02) : entre(0.55, 1.08), ox = Math.cos(th) * r, oz = Math.sin(th) * r;
      var x = L[0] + ox * L[3] * e, y = L[1] + ph * L[4] * e, z = L[2] + oz * L[3] * e, f = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
      carte(M, x, y, z, taille * entre(0.8, 1.25), ox + entre(-0.75, 0.75), ph + entre(-0.6, 0.6), oz + entre(-0.75, 0.75), uv, fois(mel(bas, haut, f), entre(0.84, 1.14) * (loin ? 1 : 0.35 + 0.65 * e)), 0.5 + f * 0.6, c, teinte);
    }
  }
  function tronc(M, pts, r0, r1, n, col, uv) { for (var i = 0; i < pts.length - 1; i++) { var a = i / (pts.length - 1), b = (i + 1) / (pts.length - 1); M.tube(pts[i], pts[i + 1], r0 + (r1 - r0) * a, r0 + (r1 - r0) * b, n, col, { uv: uv || F_ECORCE, bas: i ? null : 0.6 }); } }
  var VB = lin('#47682f'), VH = lin('#96b052'), EC = lin('#8f7d68');
  function mArbreA() { // tilleul de rue : charpente visible, houppier en paquets inégaux, trouées
    var M = new Modele(), c = [0, 50, 0], P = [[0, 0, 0], [0.5, 9, 0.3], [-0.3, 19, -0.2], [0.5, 30, 0.4], [-0.2, 44, 0.2], [0.6, 60, -0.4]]; tronc(M, P, 1.75, 0.6, 7, EC); M.tour(0, 0, [[-0.4, 3.1], [0.8, 2.3], [2.6, 1.8], [5, 1.66]], 7, fois(EC, 0.72), { uv: F_ECORCE });
    [[12, 47, 5, 11, 9], [-12, 45, 5, 11.5, 9.5], [3, 44, -13, 11, 9], [-4, 51, 13, 10, 9], [9, 61, -7, 10.5, 9.5], [-9, 63, -4, 10, 9], [2, 66, 6, 11, 9.5], [-1, 76, 0, 9, 8.5]].forEach(function (L, i) {
      var h = i < 4 ? 22 + i * 3 : 34 + i * 2, m = [L[0] * 0.5, (h + L[1]) / 2 + 1.5, L[2] * 0.5]; M.tube([0, h, 0], m, 0.95 - i * 0.07, 0.62 - i * 0.04, 5, EC, { uv: F_ECORCE }); M.tube(m, [L[0], L[1], L[2]], 0.6 - i * 0.04, 0.25, 4, EC, { uv: F_ECORCE });
      touffe(M, L, 13, 14.8, F_FEUILLE, VB, VH, 34, 84, false, c, 0); }); return M.marque(-2).fin();
  }
  function mArbreB() { // flamboyant / jacaranda : couronne étalée en ombrelle, fleurs teintées par exemplaire, feuillage dessous
    var M = new Modele(), E2 = lin('#857565'), c = [0, 38, 0], fb = [0.42, 0.36, 0.42], fh = [0.94, 0.94, 0.94]; tronc(M, [[0, 0, 0], [0.9, 8, -0.4], [1.3, 16, -0.6], [0, 27, 0]], 1.8, 1.3, 7, E2); M.tour(0, 0, [[-0.4, 3], [0.8, 2.3], [3, 1.85]], 7, fois(E2, 0.7), { uv: F_ECORCE });
    [[0, 58, 0, 12, 7.5], [17, 50, 4, 11, 6.5], [-15, 49, 10, 11, 6.5], [-6, 52, -16, 11, 6.5], [8, 53, 15, 10, 6.5], [13, 54, -11, 9.5, 6], [-16, 54, -5, 9, 6]].forEach(function (L, i) {
      var m = [L[0] * 0.5, 40 + (i % 3) * 2, L[2] * 0.5]; M.tube([0, 26, 0], m, 1.15, 0.7, 5, E2, { uv: F_ECORCE }); M.tube(m, [L[0], L[1], L[2]], 0.68, 0.28, 4, E2, { uv: F_ECORCE });
      touffe(M, L, 14, 13, F_FLEUR, fb, fh, 42, 66, true, c, 0); for (var k = 0; k < 6; k++) { var a = k * 1.05 + alea(); carte(M, L[0] + Math.cos(a) * L[3] * 0.75, L[1] - L[4] * 0.6, L[2] + Math.sin(a) * L[3] * 0.75, 8.5, Math.cos(a), -0.4, Math.sin(a), F_FEUILLE, fois(VH, entre(0.55, 0.85)), 0.8, c, false); } }); return M.marque(-2).fin();
  }
  function mPin() { // pin parasol
    var M = new Modele(), E3 = lin('#86604a'), pb = lin('#35543a'), ph = lin('#7b9652'); tronc(M, [[0, 0, 0], [0.8, 10, 0.4], [1.5, 22, 0.6], [3.4, 40, 0.2], [5, 66, -1]], 2.2, 1.2, 7, E3); M.tour(0, 0, [[-0.4, 3.6], [0.8, 2.8], [3.2, 2.25]], 7, fois(E3, 0.7), { uv: F_ECORCE });
    [[20, 76, 6], [-12, 75, 12], [-6, 77, -16], [14, 78, -12]].forEach(function (b) { M.tube([4.6, 58, -0.4], b, 1.5, 0.6, 5, E3, { uv: F_ECORCE }); });
    var c = [4, 52, 0]; [[5, 84, 1, 17, 8], [25, 78, 7, 13, 6], [-14, 77, 14, 14, 6.5], [-10, 80, -17, 13, 6.5], [18, 81, -16, 13, 6], [12, 79, 20, 12, 6], [-19, 79, -2, 10, 5.5]].forEach(function (L, i) { touffe(M, L, i ? 15 : 22, 16, F_PIN, pb, ph, 70, 92, false, c, 0); }); return M.marque(-2).fin();
  }
  /* roul : le limbe tourne autour du rachis vers la pointe ; tomb : folioles plus ou moins pendantes */
  function palme(M, x, y, z, az, L, larg, elev, chute, seg, col0, col1, vent, roul, tomb) {
    var ca = Math.cos(az), sa = Math.sin(az), pts = [], nn = [], uu = [], cc = [], xx = [], ix = [], i; roul = roul || 0; tomb = tomb || 1;
    for (i = 0; i <= seg; i++) {
      var t = i / seg, r = L * (t * 0.98) * (1 - 0.16 * chute * t), h = y + L * (elev * t - chute * t * t), pl = larg, dr = pl * (0.3 + 0.38 * t) * tomb, col = fois(mel(col0, col1, Math.min(1, t * 1.6)), 0.55 + 0.45 * Math.min(1, t * 3));
      for (var s = -1; s <= 1; s++) { var ho = s * roul * t * pl, pr = pl * (1 - 0.12 * tomb); pts.push([x + ca * r - sa * s * pr, h - Math.abs(s) * dr + ho, z + sa * r + ca * s * pr]); var nx = ca * 0.35 * t - sa * s * 0.45, nz = sa * 0.35 * t + ca * s * 0.45, nl = Math.sqrt(nx * nx + 0.8 + nz * nz); nn.push([nx / nl, 0.894 / nl, nz / nl]); uu.push([F_PALME[0] + (F_PALME[2] - F_PALME[0]) * (s + 1) / 2, F_PALME[1] + (F_PALME[3] - F_PALME[1]) * t]); cc.push(s ? fois(col, 0.9) : col); xx.push([0, 0, 0, vent * (0.2 + t * t * 2.2)]); }
      if (i) { var b = (i - 1) * 3; ix.push(b, b + 1, b + 4, b, b + 4, b + 3, b + 1, b + 2, b + 5, b + 1, b + 5, b + 4); }
    }
    M.brut(pts, nn, uu, cc, xx, ix);
  }
  var PB = lin('#42662f'), PH = lin('#8fa850'), ST = lin('#a39480');
  function mPalmier(loin) { // stipe évasé au pied, renflé, anneaux de cicatrices ; palmes toutes différentes, jupe sèche, cœur dressé
    var M = new Modele(), pts = loin ? [[0, 0, 0], [0.6, 38, 0.2], [1.2, 75, 0]] : [[0, 0, 0], [0.3, 11, 0.1], [0.9, 23, 0.3], [0.8, 36, 0.6], [0.4, 49, 0.5], [0.7, 62, 0.2], [1.2, 75, 0]], i, x = 1.2, y = 75, z = 0, n = loin ? 8 : 19;
    if (loin) tronc(M, pts, 1.8, 1.1, 4, ST, F_STIPE); else { var R = [1.75, 1.5, 1.56, 1.42, 1.34, 1.22, 1.12]; for (i = 0; i < 6; i++) M.tube(pts[i], pts[i + 1], R[i], R[i + 1], 7, fois(mel(ST, lin('#8d7658'), i / 6), 0.92 + (i % 2) * 0.08), { uv: F_STIPE, bas: i ? null : 0.7 }); M.tour(0, 0, [[-0.6, 3.3], [0.6, 2.7], [2.2, 2.1], [4.6, 1.75]], 8, fois(ST, 0.72), { uv: F_ECORCE });
      M.tour(x, z, [[y - 4, 1.15], [y - 1.6, 1.9], [y + 1, 1.7], [y + 3, 0.2]], 7, lin('#8a7450'), { uv: F_ECORCE }); for (i = 0; i < 5; i++) M.boule(x + Math.cos(i * 1.3) * 2.1, y - 2 - (i % 3) * 1.1, z + Math.sin(i * 1.3) * 2.1, 1.05, 1.25, 1.05, 6, 4, lin(['#8c8a4c', '#9a7844', '#7f7a40'][i % 3]), { uvp: [(F_DENSE[0] + F_DENSE[2]) / 2, (F_DENSE[1] + F_DENSE[3]) / 2] }); }
    for (i = 0; i < n; i++) { var e = i / (n - 1), je = !loin && i < 3, j = entre(-0.12, 0.12); palme(M, x, y + 1.4 - e, z, i * 2.39996 + entre(-0.25, 0.25), je ? entre(20, 26) : entre(31, 40), je ? 4.4 : loin ? 8 : entre(6.4, 7.8), je ? 1.5 : 1.12 - e * 0.95 + j, je ? 0.45 : 0.86 + e * 0.25 + entre(-0.1, 0.12), loin ? 2 : je ? 3 : 5, PB, fois(mel(PH, lin('#9c9a50'), e * 0.35), entre(0.76, 1.08) * (je ? 1.1 : 1)), 0.55, entre(-0.5, 0.5), entre(0.6, 1.25)); }
    if (!loin) for (i = 0; i < 6; i++) palme(M, x, y - 1, z, i * 1.047 + entre(0, 0.6), entre(17, 25), 4.6, entre(-0.75, -0.3), 0.6, 3, lin('#6f5e3c'), lin('#a08c5c'), 0.4, entre(-0.6, 0.6), 1.7);
    return M.marque(-1).fin();
  }
  function mLoinArbre() { var M = new Modele(); M.tube([0, 0, 0], [0, 44, 0], 2.6, 1.6, 4, EC, { uv: F_ECORCE }); touffe(M, [0, 54, 0, 20, 21], 14, 27, F_FEUILLE, [0.42, 0.42, 0.42], [1, 1, 1], 34, 80, true, null, 0); return M.marque(-2).fin(); }
  function mLoinPin() { var M = new Modele(); M.tube([0, 0, 0], [5, 72, 0], 3, 1.8, 4, lin('#8a5a3c'), { uv: F_ECORCE }); touffe(M, [4, 80, 0, 33, 10], 14, 32, F_PIN, lin('#35543a'), lin('#7b9652'), 68, 92, false, [4, 50, 0], 0); return M.marque(-2).fin(); }
  function mHaie() { // segment de 32 le long de l'axe Z : taillé à la main, dessus ondulé, brins qui dépassent
    var M = new Modele(), hb = lin('#4d6d3a'), hh = lin('#8fa956'), i, k; for (k = -1; k < 2; k++) { var g = new THREE.BoxGeometry(7.6 + (k & 1) * 0.5, 10.6 + (k + 1) * 0.35, 10.9); M.geo(g, mat((k & 1) * 0.25, 5.3, k * 10.66), mel(hb, hh, 0.34 + k * 0.05), { uv: F_DENSE, bas: 0.4 }); }
    for (i = 0; i < 30; i++) { var f = i % 3, z = -15 + (i + 0.5) * 30 / 30 + entre(-0.6, 0.6); if (f === 0) carte(M, entre(-2.6, 2.6), entre(10.4, 11.6), z, entre(6, 8.5), entre(-0.5, 0.5), 1, entre(-0.5, 0.5), F_FEUILLE, fois(hh, entre(0.8, 1.12)), 0.25, [0, 3, z], false); else carte(M, f === 1 ? 3.9 : -3.9, entre(2.5, 9.5), z, entre(6, 8.5), f === 1 ? 1 : -1, entre(0, 0.6), entre(-0.5, 0.5), F_FEUILLE, fois(mel(hb, hh, 0.5), entre(0.8, 1.14)), 0.2, [0, 4, z], false); }
    return M.fin();
  }
  function mMassif() { // massif fleuri bas, fleurs teintées
    var M = new Modele(), c = [0, -2, 0], i, a, r; touffe(M, [0, 1.5, 0, 9, 5], 14, 9, F_FEUILLE, VB, VH, 0, 7, false, c, 0);
    for (i = 0; i < 12; i++) { a = i * 2.4; r = Math.sqrt((i + 0.5) / 12) * 9; carte(M, Math.cos(a) * r, 6.2 - r * 0.3, Math.sin(a) * r, 6.6, Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6, F_MASSIF, BLANC, 0.3, c, true); }
    for (i = 0; i < 5; i++) { a = i * 1.257; v3.set(Math.cos(a), 0, Math.sin(a)); M.geo(new THREE.PlaneGeometry(9, 11), mat(Math.cos(a) * 3, 5.5, Math.sin(a) * 3, 0, a, 0), VH, { uv: F_HERBE, v: 0.35 }); }
    return M.fin();
  }

  /* ================= modèles : mobilier ================= */
  var NOIR = lin('#2b2f38'), MAT = lin('#59636d'), FONTE = lin('#2e3a3c'), ALU = lin('#8f979e'), BOIS = lin('#a3835e'), ROUGE = lin('#b8252b'), RBORNE = lin('#96382e'), JAUNE = lin('#d99a14'), CHAUD = lin('#ffc878'), BETON = lin('#98938a'), VERRE = lin('#5b7d8c'), VERT = lin('#34544a');
  function boulons(M, r, y) { for (var k = 0; k < 4; k++) M.boite(Math.cos(k * 1.571 + 0.785) * r, y, Math.sin(k * 1.571 + 0.785) * r, 0.34, 0.4, 0.34, lin('#6a665e')); }
  function mLampA() { // mât galvanisé à crosse, vers +X
    var M = new Modele(), i, p = null; M.boite(0, 0, 0, 2.9, 0.3, 2.9, fois(MAT, 0.7), ZT); boulons(M, 1.62, 0.3); M.tour(0, 0, [[0.2, 1.15], [5.6, 1.05], [6, 0.8], [20, 0.76], [56, 0.52]], 8, MAT, ZT); M.boite(0.92, 2, 0, 0.3, 2.6, 0.9, fois(MAT, 0.75), ZT);
    for (i = 0; i <= 5; i++) { var a = i / 5 * PI / 2, q = [13.5 * (1 - Math.cos(a)), 55.4 + 8.4 * Math.sin(a), 0]; if (p) M.tube(p, q, 0.46, 0.42, 6, MAT, ZT); p = q; } M.cyl(0, 54.6, 0, 0.75, 0.75, 1.2, 8, fois(MAT, 0.8), ZT);
    M.boite(17.4, 63.2, 0, 7.4, 1.1, 2.9, MAT, ZT); M.boite(13.8, 63.3, 0, 1.6, 0.8, 1.7, MAT, ZT); M.boite(21.6, 63.1, 0, 1.4, 0.8, 2.2, MAT, ZT); M.boite(18, 62.6, 0, 5.8, 0.6, 2.2, lin('#fff0d0'), { emi: 3.2 }); M.tube([0, 45.4, 0], [0, 45.4, 7.4], 0.18, 0.18, 5, MAT); M.tube([0, 30.6, 0], [0, 30.6, 7.4], 0.18, 0.18, 5, MAT); M.plan(0.12, 38, 4, 6, 14.4, 0, A_BANNIERE, [0.86, 0.84, 0.8], { t: 1, emi: 0.12 }); M.plan(-0.12, 38, 4, 6, 14.4, PI, A_BANNIERE, [0.86, 0.84, 0.8], { t: 1, emi: 0.12 }); return M.fin();
  }
  function mLampB() { // réverbère de fonte moulurée à lanterne vitrée
    var M = new Modele(), k; M.tour(0, 0, [[0, 2.1], [0.8, 2.1], [1, 1.75], [2.4, 1.6], [3, 1.2], [6, 0.95], [6.4, 1.15], [7, 1.1], [7.4, 0.72], [22, 0.6], [22.4, 0.8], [23, 0.78], [23.4, 0.56], [37, 0.46], [38, 0.95], [38.8, 0.9], [39.4, 0.5], [41, 0.8], [42, 1.6]], 9, FONTE, ZF); M.boite(0, 36.6, 0, 6.6, 0.45, 0.45, FONTE, ZF); [-1, 1].forEach(function (s) { M.boule(s * 3.4, 36.8, 0, 0.42, 0.42, 0.42, 5, 4, FONTE); });
    M.cyl(0, 42, 0, 1.5, 2.6, 6, 6, lin('#f0dcae'), { emi: 2.3 }); for (k = 0; k < 6; k++) { var a = k * PI / 3 + PI / 6; M.tube([Math.sin(a) * 1.55, 42, Math.cos(a) * 1.55], [Math.sin(a) * 2.7, 48, Math.cos(a) * 2.7], 0.16, 0.16, 4, FONTE); } M.tour(0, 0, [[48, 3.1], [48.5, 3], [50.4, 1.5], [51, 0.9], [51.6, 0.9], [52, 0.3], [53.4, 0.12]], 6, FONTE, ZF); return M.fin();
  }
  function mLampLoin() { var M = new Modele(); M.tube([0, 0, 0], [0, 60, 0], 1.1, 0.75, 4, MAT); M.tube([0, 0, 0], [0, 6, 0], 1.9, 1.3, 5, MAT); M.boite(12, 61.5, 0, 22, 2, 2.4, MAT); return M.fin(); }
  function tete(M, x, y, z, k) { // caisson de feu tourné vers +X
    M.boite(x, y - 7.4 * k, z, 3 * k, 14.8 * k, 5.4 * k, lin('#262b31')); [[10, ROUGE], [11, JAUNE], [12, lin('#12a35c')]].forEach(function (l, i) { var yy = y + (4.6 - i * 4.6) * k; M.geo(new THREE.CircleGeometry(1.75 * k, 10), mat(x + 1.56 * k, yy, z, 0, PI / 2, 0), l[1], { code: l[0], emi: 3.4 }); M.boite(x + 2.5 * k, yy + 1.7 * k, z, 2.2 * k, 0.4, 3.8 * k, lin('#262b31')); });
  }
  function mFeu() { // face aux voitures = +X, potence vers +Z
    var M = new Modele(), G = MAT; M.boite(0, 0, 0, 3.2, 0.3, 3.2, fois(G, 0.7), ZT); boulons(M, 1.8, 0.3); M.tour(0, 0, [[0.2, 1.2], [4.6, 1.1], [5, 0.86], [60, 0.62]], 8, G, ZT); M.tube([0, 57, 0], [0, 60, 24], 0.55, 0.38, 6, G, { ferme: 1, uv: A_TOLE }); M.tube([0, 48, 0], [0, 58, 11], 0.35, 0.35, 4, G);
    tete(M, 0.6, 54, 21, 1.1); tete(M, 1.6, 31, 0, 0.8);
    M.boite(-1.6, 21, 0, 2, 7.6, 4, lin('#262b31')); M.boite(-2.7, 25.2, 0, 0.3, 2.6, 2.4, ROUGE, { code: 13, emi: 2.8 }); M.boite(-2.7, 21.8, 0, 0.3, 2.6, 2.4, lin('#12a35c'), { code: 14, emi: 2.8 });
    M.plan(0.8, 62.4, 11, 16, 4, 0, A_RUE, BLANC, { code: 30, emi: 0.5 }); M.plan(0.5, 62.4, 11, 16, 4, PI, A_RUE, BLANC, { code: 30, emi: 0.5 }); return M.fin();
  }
  function mPanneau() { // tube galvanisé scellé, colliers, tôle à bord tombé
    var M = new Modele(); M.tour(0, 0, [[0, 0.9], [0.25, 0.85], [0.3, 0.36], [31.2, 0.32], [31.6, 0.05]], 7, ALU, ZT); M.plan(0.62, 26, 0, 9.6, 9.6, 0, A_PANNEAU, [0.9, 0.88, 0.85], { code: 30, emi: 0.12 }); M.plan(0.5, 26, 0, 9.6, 9.6, PI, A_PANNEAU, [0.3, 0.32, 0.34], { code: 31 }); [23.6, 28.4].forEach(function (y) { M.boite(0.06, y - 0.2, 0, 0.94, 0.4, 1, fois(ALU, 0.8), ZT); }); return M.fin();
  }
  function mBanc() { // dossier vers -X, on s'assoit face à +X : piètement de fonte galbé, lattes vissées
    var M = new Modele(), k, i; for (k = -1; k <= 1; k += 2) { var z = k * 7.6, S = [[2.6, 0.2], [1.9, 1.6], [1.5, 3.4], [2.3, 4.05]], D = [[-2.9, 0.2], [-2.1, 1.7], [-2, 3.6], [-2.5, 6], [-3.4, 10.2]]; [S, D].forEach(function (L) { for (i = 0; i < L.length - 1; i++) M.tube([L[i][0], L[i][1], z], [L[i + 1][0], L[i + 1][1], z], 0.34, 0.3, 5, FONTE, ZF); }); M.tube([-2.1, 3.7, z], [2.4, 4, z], 0.3, 0.3, 5, FONTE, ZF); M.tube([-2.5, 6.4, z], [1.9, 6.6, z], 0.26, 0.26, 5, FONTE, ZF); M.tube([1.9, 6.6, z], [2.3, 4, z], 0.24, 0.24, 5, FONTE, ZF); M.boite(2.7, 0, z, 1.1, 0.25, 1, FONTE, ZF); M.boite(-2.9, 0, z, 1.1, 0.25, 1, FONTE, ZF); }
    for (k = 0; k < 5; k++) M.latte(-1.7 + k * 1.0, 4.15, entre(-0.12, 0.12), 0.84, 0.4, 18.6, fois(BOIS, entre(0.78, 1.1))); for (k = 0; k < 4; k++) M.latte(-2.42 - k * 0.24, 5.3 + k * 1.2, entre(-0.12, 0.12), 0.36, 0.98, 18.6, fois(BOIS, entre(0.8, 1.08)), { rz: 0.2 }); for (k = -1; k <= 1; k += 2) for (i = 0; i < 5; i++) M.boite(-1.7 + i, 4.5, k * 7.6, 0.24, 0.1, 0.24, lin('#8a8578')); return M.fin();
  }
  function mPoubelle() { // corbeille à lattes de tôle cerclées, bac intérieur, couvercle à goulotte
    var M = new Modele(), i, n = 14; M.tour(0, 0, [[0.4, 2.1], [8.2, 2.35]], 10, lin('#23241f')); for (i = 0; i < n; i++) { var a = i / n * 2 * PI; M.boite(Math.cos(a) * 2.6, 0.3, Math.sin(a) * 2.6, 0.18, 8.2, 0.82, fois(VERT, entre(0.85, 1.12)), { ry: -a, uv: A_TOLE }); } [0.5, 4.6, 8.1].forEach(function (y, k) { M.cyl(0, y, 0, 2.76, 2.78, 0.55, 14, fois(VERT, k ? 0.85 : 0.6), { uv: A_TOLE, ouvert: k === 1 }); });
    M.tour(0, 0, [[8.6, 2.9], [9.1, 2.95], [9.5, 2.7], [10.5, 1.9], [11, 0.5], [11.05, 0.02]], 14, fois(VERT, 0.95), ZT); M.boite(2.1, 9.1, 0, 1.4, 1.2, 2.2, lin('#1c1d1a')); M.boite(2.82, 4.8, 0, 0.12, 1.6, 1.8, lin('#bdb6a2'), { t: 1 }); return M.fin();
  }
  function mBorne() { // borne d'incendie : bride, fût, bonnet nervuré, prises à créneaux
    var M = new Modele(), J = lin('#a88a3c'), k; M.tour(0, 0, [[0, 1.7], [0.6, 1.7], [0.65, 1.15], [1.4, 1.05], [5.2, 1.02], [5.3, 1.45], [5.8, 1.45], [5.85, 1.22], [6.7, 1.08], [7.5, 0.7], [7.8, 0.36], [8.5, 0.32], [8.52, 0.02]], 10, RBORNE, ZT); for (k = 0; k < 6; k++) M.boite(Math.cos(k * 1.047) * 1.42, 0.6, Math.sin(k * 1.047) * 1.42, 0.3, 0.35, 0.3, lin('#6a4c38')); M.cyl(0, 4.1, 0, 0.55, 0.55, 3.4, 8, RBORNE, { rx: PI / 2, centre: 1 }); [-1, 1].forEach(function (s) { M.cyl(0, 4.1, s * 1.75, 0.72, 0.72, 0.6, 6, J, { rx: PI / 2, centre: 1, uv: A_TOLE }); }); M.cyl(1.15, 3.7, 0, 0.75, 0.75, 1, 8, RBORNE, { rz: PI / 2, centre: 1 }); M.cyl(1.75, 3.7, 0, 0.92, 0.92, 0.55, 6, J, { rz: PI / 2, centre: 1, uv: A_TOLE }); return M.fin();
  }
  function mBoite() { // boîte aux lettres sur pied : caisson à dessus arrondi, visière, serrure
    var M = new Modele(), J = lin('#c08f2a'); M.boite(0, 0, 0, 2.6, 0.3, 2.6, lin('#6a4c38')); M.boite(0, 0.3, 0, 1, 6, 1, NOIR, ZF); M.boite(0, 6, 0, 4.4, 8, 5.6, J, { bas: 0.75, uv: A_TOLE }); M.boite(0, 5.8, 0, 4.6, 0.5, 5.8, fois(J, 0.7), ZT); M.cyl(0, 14, 0, 2.2, 2.2, 5.6, 12, J, { rx: PI / 2, centre: 1, uv: A_TOLE }); M.plan(2.24, 11, 0, 5, 2.5, 0, A_COURRIER, [0.86, 0.84, 0.78]); M.boite(2.4, 13.5, 0, 0.7, 0.22, 4.4, fois(J, 0.8), ZT); M.boite(2.22, 12.9, 0, 0.12, 0.5, 4, NOIR); M.boite(2.22, 7, 0, 0.1, 2.8, 4.2, fois(J, 0.85), ZT); M.boite(2.3, 8.2, 1.7, 0.16, 0.5, 0.4, lin('#8b8578')); return M.fin();
  }
  function mAbri() { // ouvert vers +X, longueur sur Z
    var M = new Modele(), G = lin('#3a444c'), k; M.boite(0, 25, 0, 13, 1.2, 46, G); M.boite(5.6, 23.2, 0, 1.2, 3.2, 44, G); M.plan(6.3, 24.8, 0, 22, 3.6, 0, A_BUS, BLANC, { emi: 1.4 }); M.boite(0, 24.7, 0, 10, 0.4, 40, lin('#e9eef0'), { emi: 1.5 });
    for (k = -1; k <= 1; k += 2) { M.boite(-4.4, 0, k * 21, 1, 25, 1, G); M.boite(4.6, 0, k * 21, 1, 25, 1, G); } M.boite(-4.6, 4, -7, 0.35, 19, 27, VERRE, { bas: 0.8 }); M.boite(-4.6, 2.6, -7, 0.7, 1, 28, G); M.boite(-4.6, 12.5, -7, 0.6, 0.5, 28, G); M.boite(-4.6, 2, -7, 0.6, 22, 0.6, G);
    for (k = 0; k < 3; k++) M.latte(-2.6 + k * 1.5, 5, -7, 1.25, 0.5, 24, fois(BOIS, 0.85 + k * 0.1)); M.boite(-1, 0, -16, 3, 5, 0.8, G); M.boite(-1, 0, 2, 3, 5, 0.8, G);
    M.boite(-0.4, 2, 15.6, 9.4, 21, 1.6, G); M.plan(-0.4, 12.6, 16.5, 8.4, 17, PI / 2, A_AFFICHE, BLANC, { code: 30, emi: 0.9 }); M.plan(-0.4, 12.6, 14.7, 8.4, 17, -PI / 2, A_AFFICHE, BLANC, { code: 30, emi: 0.9 }); return M.fin();
  }
  function mKiosque() { // guichet vers +X
    var M = new Modele(), O = lin('#c79a3a'), k; M.cyl(0, 0, 0, 14.5, 14.5, 1.4, 8, BETON, { ry: PI / 8 }); M.cyl(0, 1.4, 0, 12, 12, 23, 8, VERT, { ry: PI / 8, bas: 0.75 }); M.cyl(0, 6.6, 0, 12.4, 12.4, 0.8, 8, O, { ry: PI / 8 });
    M.cyl(0, 24.4, 0, 16.5, 16, 1.4, 8, FONTE, { ry: PI / 8 }); M.cyl(0, 25.8, 0, 14.5, 6, 6.5, 8, VERT, { ry: PI / 8, t: 0 }); M.cyl(0, 32.3, 0, 6, 1, 4.5, 8, fois(VERT, 1.3), { ry: PI / 8 }); M.boule(0, 38, 0, 1.4, 1.8, 1.4, 7, 5, O);
    M.boite(10.6, 9, 0, 1.6, 10.5, 9, lin('#ffd79a'), { emi: 1.6 }); M.boite(12, 8, 0, 4, 0.8, 9.6, O); M.plan(11.5, 11, 0, 8.6, 3.6, 0, A_REVUES, BLANC, { emi: 0.4 }); M.boite(11.2, 12.4, 1, 0.6, 3.4, 3.4, lin('#3a5a8c')); M.boule(11.4, 17, 1, 0.5, 1.5, 1.2, 7, 5, lin('#b98258')); M.boite(11.3, 17.8, 1, 0.8, 1.1, 2.7, lin('#5c1f24')); M.plan(11.6, 21.8, 0, 9.6, 3, 0, A_KIOSQUE, BLANC, { emi: 0.9 });
    [PI / 4, -PI / 4, PI / 2, -PI / 2].forEach(function (a, i) { var c = Math.cos(a), s = Math.sin(a); if (i < 2) { M.plan(c * 11.6, 13.6, s * 11.6, 8.6, 11, a, A_REVUES, BLANC, { emi: 0.5 }); M.plan(c * 11.6, 21.6, s * 11.6, 9, 2.6, a, A_KIOSQUE, BLANC, { emi: 0.8 }); } else M.plan(c * 11.6, 14.4, s * 11.6, 7.6, 15, a, [A_AFFICHE[0] + (i - 1) * 0.125, A_AFFICHE[1], A_AFFICHE[2] + (i - 1) * 0.125, A_AFFICHE[3]], BLANC, { code: 30, emi: 0.7 }); });
    [PI, 3 * PI / 4, -3 * PI / 4].forEach(function (a, i) { var c = Math.cos(a), s = Math.sin(a); M.boite(c * 11.3, 8.2, s * 11.3, 0.8, 13, 7.6, fois(VERT, 0.6), { ry: -a }); M.plan(c * 11.8, 14.7, s * 11.8, 6.6, 12, a, i ? A_REVUES : A_AFFICHE, BLANC, { code: i ? 0 : 30, emi: 0.6 }); });
    for (k = 0; k < 6; k++) M.boite(16.2, 21.4 - Math.abs(0), -5 + k * 2, 8, 0.4, 2, k % 2 ? lin('#e8e0cc') : ROUGE, { rz: -0.35, t: 0 }); return M.fin();
  }
  function parasol(M, x, z, r, y) { M.cyl(x, 0, z, 0.45, 0.45, y + 5, 5, lin('#d9d2c2'), { ouvert: true }); var g = new THREE.CylinderGeometry(0.4, r, 6, 8, 1, true), k, c = []; M.geo(g, mat(x, y + 3, z), BLANC, { t: 1, bas: 0.72 }); M.geo(new THREE.CylinderGeometry(0.4, r * 0.98, 5.6, 8, 1, true).scale(-1, 1, 1), mat(x, y + 2.9, z), [0.45, 0.45, 0.45], { t: 1 }); M.cyl(x, y - 1, z, r, r, 1, 8, lin('#efe8d8'), { ouvert: true }); M.boule(x, y + 6, z, 0.7, 0.9, 0.7, 5, 4, lin('#d9d2c2')); }
  function chaise(M, x, z, a) { var c = Math.cos(a), s = Math.sin(a); M.boite(x, 3.6, z, 3, 0.5, 3, lin('#c9b48a'), { ry: -a }); M.boite(x - c * 1.5, 4, z - s * 1.5, 0.4, 4, 3, lin('#b79d6e'), { ry: -a }); M.boite(x - c * 1.2, 0, z - s * 1.2, 0.5, 3.6, 2.6, NOIR, { ry: -a }); M.boite(x + c * 1.2, 0, z + s * 1.2, 0.5, 3.6, 2.6, NOIR, { ry: -a }); }
  function mTerrasse() { var M = new Modele(); parasol(M, 0, 0, 12, 22); M.cyl(0, 0, 0, 2.2, 1.8, 0.8, 7, NOIR); M.cyl(0, 6.4, 0, 3.9, 3.9, 0.6, 10, lin('#e6ddca')); M.cyl(1.4, 7, 1, 0.5, 0.65, 1.7, 5, lin('#d9822b')); M.cyl(-1.4, 7, -1, 0.5, 0.65, 1.7, 5, lin('#9ad0c2')); chaise(M, 0, 6.6, -PI / 2); chaise(M, 0, -6.6, PI / 2); return M.fin(); }
  function mCone() { var M = new Modele(), O = lin('#d9530f'); M.boite(0, 0, 0, 5, 0.6, 5, fois(O, 0.7)); M.cyl(0, 0.6, 0, 1.9, 1.3, 2.6, 7, O, { ouvert: true }); M.cyl(0, 3.2, 0, 1.3, 0.95, 1.7, 7, lin('#e8e6e0'), { ouvert: true }); M.cyl(0, 4.9, 0, 0.95, 0.35, 2.6, 7, O); return M.fin(); }
  function mBarriere() { var M = new Modele(), k; for (k = -1; k <= 1; k += 2) { M.boite(0, 0, k * 9, 5, 0.8, 1, NOIR); M.boite(0, 0, k * 9, 1, 11, 1, lin('#c8c4ba')); M.cyl(0, 11, k * 9, 1, 0.8, 1.8, 6, lin('#f08a12'), { code: 2, emi: 3 }); } for (k = 0; k < 6; k++) { M.boite(0, 7, -8.3 + k * 3.33, 0.9, 3, 3.33, k % 2 ? ROUGE : lin('#e8e6e0')); M.boite(0, 3, -8.3 + k * 3.33, 0.8, 1.6, 3.33, k % 2 ? lin('#e8e6e0') : ROUGE); } return M.fin(); }
  function caisse(M, x, y, z, s, ry) { M.geo(new THREE.BoxGeometry(s, s, s), mat(x, y + s / 2, z, 0, ry, 0), [0.8, 0.78, 0.74], { uv: A_BOIS, bas: 0.7 }); }
  function mCaisses() { var M = new Modele(); caisse(M, 0, 0, -7, 13, 0.1); caisse(M, 1, 0, 8, 12, -0.15); caisse(M, 0.6, 13, -5, 10, 0.4); caisse(M, -8, 0, 0, 7, 0.7); return M.fin(); }
  function mPalettes() {
    var M = new Modele(), k, j; for (j = 0; j < 4; j++) { for (k = 0; k < 4; k++) M.latte(-4.5 + k * 3, 1.6 + j * 2.2, 5, 2.4, 0.5, 13, fois(BOIS, 0.75 + (k + j) % 3 * 0.14)); for (k = -1; k <= 1; k++) M.boite(0, j * 2.2, 5 + k * 5.4, 12, 1.6, 1.4, fois(BOIS, 0.6)); }
    [[-3, -7], [3.2, -6], [0.4, -11.5]].forEach(function (p, i) { var c = i === 1 ? JAUNE : BLANC, o = { t: i === 1 ? 0 : 1 }; M.cyl(p[0], 0, p[1], 2.8, 2.8, 8.6, 9, c, o); M.cyl(p[0], 2.6, p[1], 3, 3, 0.5, 9, c, o); M.cyl(p[0], 5.6, p[1], 3, 3, 0.5, 9, c, o); }); return M.fin();
  }
  function mBac() { var M = new Modele(); M.boite(0, 0, 0, 9, 7, 26, lin('#9c9284'), { bas: 0.62, uv: A_BETON }); M.boite(0, 6.6, 0, 9.8, 0.9, 26.8, lin('#aca292'), ZB); M.boite(0, 7, 0, 8, 0.7, 25, lin('#3b2a1e')); return M.fin(); }

  /* ================= rangement par cases ================= */
  var CT = 7 * T, NC = Math.ceil(TAILLE / CT), NCA = NC * NC, cD = new Float32Array(NCA), cV = new Uint8Array(NCA), types = {}, liste = [];
  /* o : rayon, rmin, ombre, veg, mat, fixe (ignore la qualité), garde (visible en démo de loin) */
  function type(nom, geo, o) { var t = types[nom] = { nom: nom, geo: geo, o: o || {}, items: [], cases: [], mesh: null, sale: false }; liste.push(t); return t; }
  function mettre(nom, x, y, h, a, s, col, sy) {
    qt.setFromAxisAngle(HAUTY, -a); m4.compose(v3.set(x, h, y), qt, ech.set(s, sy || s, s));
    var it = { t: types[nom], k: 0, x: x, y: y, m: m4.elements.slice(), c: col || BLANC }; types[nom].items.push(it); return it;
  }
  function mettreHalo(x, y, h, taille, col, code) { m4.identity(); var e = m4.elements; e[0] = taille; e[1] = code || 0; e[12] = x; e[13] = h; e[14] = y; var it = { t: types.halo, k: 0, x: x, y: y, m: e.slice(), c: col }; types.halo.items.push(it); return it; }
  function idCase(x, y) { return Math.max(0, Math.min(NC - 1, Math.floor(y / CT))) * NC + Math.max(0, Math.min(NC - 1, Math.floor(x / CT))); }
  function finir(t) {
    var n = t.items.length, par = {}, i, c, k = 0; if (!n) return;
    for (i = 0; i < n; i++) { c = idCase(t.items[i].x, t.items[i].y); (par[c] || (par[c] = [])).push(t.items[i]); }
    t.M = new Float32Array(n * 16); t.C = new Float32Array(n * 3);
    for (c in par) { var l = par[c], d = k; for (i = 0; i < l.length; i++, k++) { l[i].k = k; t.M.set(l[i].m, k * 16); t.C.set(l[i].c, k * 3); } t.cases.push({ c: +c, n: l.length, m: t.M.subarray(d * 16, k * 16), t: t.C.subarray(d * 3, k * 3) }); }
    var me = t.mesh = new THREE.InstancedMesh(t.geo, t.o.mat || (t.o.veg ? (t.o.veg > 1 ? MTOUFFE : MVEG) : MDUR), n); me.frustumCulled = false; me.instanceMatrix.setUsage(THREE.DynamicDrawUsage); me.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); me.instanceColor.setUsage(THREE.DynamicDrawUsage);
    me.count = 0; me.visible = false; me.name = 'mobilier-' + t.nom; if (t.o.veg) me.customDepthMaterial = PROF; if (t.o.ordre) me.renderOrder = t.o.ordre; scene.add(me); t.tris = (t.geo.index ? t.geo.index.count : t.geo.attributes.position.count) / 3; ombrer(t); t.items = null;
  }
  function ombrer(t) { if (t.mesh) { t.mesh.castShadow = !!t.o.ombre && ctx.q.niveau >= t.o.ombre; t.mesh.receiveShadow = !t.o.mat && ctx.q.ombres; } }
  var demo = false;
  function remplir(t) {
    var me = t.mesh; if (!me) return; var o = t.o, f = o.fixe ? 1 : [0.55, 1, 1.25][ctx.q.niveau], r = (o.rayon || 700) * f, r0 = (o.rmin || 0) * f, n = 0, A = me.instanceMatrix.array, B = me.instanceColor.array, l = t.cases, i, c, d;
    if (demo && o.garde) r = 1e5;
    if (!(o.nuit && U.uNuit.value < 0.02)) for (i = 0; i < l.length; i++) { c = l[i]; d = cD[c.c]; if (d > r || d < r0 || (!cV[c.c] && !(o.ombre && d < 300))) continue; A.set(c.m, n * 16); B.set(c.t, n * 3); n += c.n; }
    me.count = n; me.visible = n > 0; t.sale = false; if (!n) return;
    me.instanceMatrix.updateRange.count = n * 16; me.instanceMatrix.needsUpdate = true; me.instanceColor.updateRange.count = n * 3; me.instanceColor.needsUpdate = true;
  }
  var dern = { x: 1e9, y: 0, fx: 0, fy: 0, t: 9 };
  function trier(dt, force) {
    var e = ctx.camera.matrixWorld.elements, cx = e[12], cy = e[14], fx = -e[8], fy = -e[10], l = Math.sqrt(fx * fx + fy * fy); if (l < 0.05) { fx = -e[4]; fy = -e[6]; l = Math.sqrt(fx * fx + fy * fy) || 1; } fx /= l; fy /= l;
    dern.t += dt; var bouge = Math.abs(cx - dern.x) + Math.abs(cy - dern.y);
    if (!force && dern.t < 1.2 && bouge < 36 && fx * dern.fx + fy * dern.fy > 0.9955) return;
    dern.x = cx; dern.y = cy; dern.fx = fx; dern.fy = fy; dern.t = 0;
    var tg = Math.tan(ctx.camera.fov * PI / 360) * ctx.camera.aspect * 1.12 + 0.1, i; dern.tg = tg;
    for (i = 0; i < NCA; i++) { var dx = (i % NC + 0.5) * CT - cx, dy = (Math.floor(i / NC) + 0.5) * CT - cy, av = dx * fx + dy * fy; cD[i] = Math.max(0, Math.sqrt(dx * dx + dy * dy) - 60); cV[i] = av > -170 && Math.abs(dx * fy - dy * fx) < Math.max(0, av) * tg + 190 ? 1 : 0; }
    for (i = 0; i < liste.length; i++) remplir(liste[i]);
    if (roue) roue.n.visible = enVue(roue.x, roue.y, 230); if (iGrue) iGrue.visible = grues.some(function (g) { return enVue(g.x, g.y, 250); });
  }
  function enVue(x, y, r) { var dx = x - dern.x, dy = y - dern.y, av = dx * dern.fx + dy * dern.fy; return demo || (av > -r && Math.hypot(dx, dy) < [1500, 3000, 1e5][ctx.q.niveau] && Math.abs(dx * dern.fy - dy * dern.fx) < Math.max(0, av) * dern.tg + r); }

  var carre = new THREE.PlaneGeometry(1, 1), carreSol = new THREE.PlaneGeometry(1, 1); carreSol.rotateX(-PI / 2);
  var solDouble = new THREE.BufferGeometry(); // normal.y = 1 pour la nappe de la chaussée
  (function () { var p = [], n = [], u = [], k, c = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]; for (k = 0; k < 8; k++) { p.push(c[k % 4][0], k < 4 ? 0 : -SOL, c[k % 4][1]); n.push(0, k < 4 ? 0 : 1, 0); u.push(c[k % 4][0] + 0.5, 0.5 - c[k % 4][1]); } solDouble.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); solDouble.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); solDouble.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); solDouble.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); })();
  var PRES = 265;
  type('arbreA', mArbreA(), { veg: 1, rayon: PRES, ombre: 1 }); type('arbreB', mArbreB(), { veg: 1, rayon: PRES, ombre: 1 }); type('pin', mPin(), { veg: 1, rayon: PRES, ombre: 1 }); type('palmier', mPalmier(), { veg: 1, rayon: PRES, ombre: 1 });
  type('loinArbre', mLoinArbre(), { veg: 2, rmin: PRES, rayon: 2300, garde: 1 }); type('loinPin', mLoinPin(), { veg: 2, rmin: PRES, rayon: 2300, garde: 1 }); type('loinPalmier', mPalmier(true), { veg: 1, rmin: PRES, rayon: 2300, garde: 1 });
  type('haie', mHaie(), { veg: 2, rayon: 950 }); type('massif', mMassif(), { veg: 2, rayon: 620 });
  type('lampA', mLampA(), { rayon: 330, ombre: 1 }); type('lampB', mLampB(), { rayon: 330, ombre: 1 }); type('lampLoin', mLampLoin(), { rmin: 330, rayon: 1500, garde: 1 });
  type('feu', mFeu(), { rayon: 720, ombre: 2 }); type('panneau', mPanneau(), { rayon: 560 }); type('banc', mBanc(), { rayon: 480 }); type('poubelle', mPoubelle(), { rayon: 460 }); type('borne', mBorne(), { rayon: 440 }); type('boite', mBoite(), { rayon: 500 });
  type('abri', mAbri(), { rayon: 850, ombre: 2 }); type('kiosque', mKiosque(), { rayon: 950, ombre: 2 }); type('terrasse', mTerrasse(), { rayon: 620, ombre: 2 }); type('cone', mCone(), { rayon: 420 }); type('barriere', mBarriere(), { rayon: 560 });
  type('caisses', mCaisses(), { rayon: 620 }); type('palettes', mPalettes(), { rayon: 560 }); type('bac', mBac(), { rayon: 620 });
  type('ombre', carreSol, { mat: MOMBRE, rayon: 700, ordre: 1 }); type('flaque', solDouble, { mat: MFLAQUE, rayon: 1500, nuit: 1, ordre: 2, garde: 1 }); type('halo', carre, { mat: MHALO, rayon: 2600, nuit: 1, ordre: 6, garde: 1 });

  graine = 1079207539; // les modèles tirent leurs variations ; le placement, lui, reste celui d'origine, à l'arbre et au banc près

  /* ================= placement ================= */
  var LG = 12 * T, blocs = {}, renv = [];
  function tuile(x, y) { return V.tileAt(x, y); }
  function ombrePose(x, y, a, lx, ly, f, h) { qt.setFromAxisAngle(HAUTY, -a); m4.compose(v3.set(x, (h == null ? SOL : h) + 0.3, y), qt, ech.set(lx, 1, ly)); var o = it2(x, y, f); types.ombre.items.push(o); return o; }
  function it2(x, y, f) { return { t: types.ombre, k: 0, x: x, y: y, m: m4.elements.slice(), c: [f, f, f] }; }
  function pt(bx, by, c, s, e) { var x = (bx * P + 2) * T, y = (by * P + 2) * T; return c === 0 ? { x: x + s, y: y + e, a: -PI / 2 } : c === 1 ? { x: x + LG - e, y: y + s, a: 0 } : c === 2 ? { x: x + s, y: y + LG - e, a: PI / 2 } : { x: x + e, y: y + s, a: PI }; }
  function bloc(bx, by) { var k = bx + ',' + by; return blocs[k] || (blocs[k] = { p: [[], [], [], []] }); }
  function presDe(l, x, y, r) { for (var i = 0; i < l.length; i++) { var q = l[i].door || l[i]; if (Math.abs(q.x - x) < r && Math.abs(q.y - y) < r) return true; } return false; }
  /* place libre sur un trottoir ? d = demi-longueur, bande 0 = bord de route, 1 = côté façade */
  function reserver(bx, by, c, s, d, bande) {
    var q = pt(bx, by, c, s, bande ? 27 : 5), l = bloc(bx, by).p[c], i;
    if (s - d < 6 || s + d > LG - 6 || presDe(ville.places, q.x, q.y, 30 + d) || presDe(ville.parking, q.x, q.y, bande ? 0 : 34 + d) || Math.hypot(q.x - ville.spawn.x, q.y - ville.spawn.y) < 40) return false;
    for (i = 0; i < l.length; i++) if (l[i][2] === bande && Math.abs(l[i][0] - s) < l[i][1] + d) return false;
    l.push([s, d, bande]); return true;
  }
  function renversable(it, r, h, genre, liens) { if (it.omb) liens = (liens || []).concat([it.omb]); renv.push({ it: it, x: it.x, y: it.y, r: r, h: h, genre: genre, liens: liens || null, etat: 0, suiv: -1 }); }
  var TV = [[1, 1, 0.92], [0.86, 0.98, 0.8], [1.08, 1, 0.75], [0.8, 0.9, 0.82], [1.15, 1.08, 0.7]], FL = [lin('#9d84a8'), lin('#bd7288'), lin('#b05c42'), lin('#cf9fb2'), lin('#9486a4')];
  function arbre(esp, x, y, s) {
    var a = alea() * 6.283, c = choix(TV), sol = ctx.solY(x, y), cl; sol = sol < 0 ? SOL : sol;
    if (esp === 'arbreB') c = choix(FL); cl = esp === 'arbreB' ? fois(c, 0.95) : [VH[0] * c[0] * 0.9, VH[1] * c[1] * 0.9, VH[2] * c[2] * 0.9];
    var sy = s * entre(0.94, 1.12), l = esp === 'pin' ? 'loinPin' : esp === 'palmier' ? 'loinPalmier' : 'loinArbre'; var dr = (x - ROUE.x + y - ROUE.y) / Math.SQRT2; if (dr > 18 && dr < 125 && Math.abs(x - ROUE.x - y + ROUE.y) / Math.SQRT2 < 58) return; if (presDe(ETALS, x, y, 26)) return; // l'enseigne de la grande roue reste lisible
    mettre(esp, x, y, sol, a, s, c, sy); mettre(l, x, y, sol, a, s, cl, esp === 'arbreB' ? sy * 0.88 : sy);
    ombrePose(x, y, 0, 30 * s, 30 * s, 0.3); ombrePose(x, y, 0, 8 * s, 8 * s, 0.6);
  }
  function lampadaire(style, x, y, a) {
    var it = mettre(style, x, y, SOL, a, 1, style === 'lampA' ? choix([lin('#c0392b'), lin('#1f6f8b'), lin('#d08a1e'), lin('#2e7d4f')]) : BLANC), lo = mettre('lampLoin', x, y, SOL, a, style === 'lampA' ? 1 : 0.8), d = style === 'lampA' ? 18 : 0, hx = x + Math.cos(a) * d, hy = y + Math.sin(a) * d, h = style === 'lampA' ? 63 : 46;
    var coul = style === 'lampA' ? [1, 0.72, 0.38] : [1, 0.66, 0.28], ha = mettreHalo(hx, hy, h, style === 'lampA' ? 34 : 38, coul, 0), r = style === 'lampA' ? 150 : 116;
    qt.setFromAxisAngle(HAUTY, 0); m4.compose(v3.set(hx + Math.cos(a) * d * 0.4, SOL + 0.3, hy + Math.sin(a) * d * 0.4), qt, ech.set(r, 1, r)); var fl = { t: types.flaque, k: 0, x: x, y: y, m: m4.elements.slice(), c: fois(coul, 0.74) }; types.flaque.items.push(fl);
    ombrePose(x, y, 0, 9, 9, 0.7); renversable(it, 2, 60, 'mat', [lo, ha, fl]);
  }
  function petit(nom, bx, by, c, s, d, bande, e, o) {
    if (!reserver(bx, by, c, s, d, bande)) return null; o = o || {}; var q = pt(bx, by, c, s, e), it = mettre(nom, q.x, q.y, SOL, q.a + (o.a || 0), o.s || 1, o.c); it.omb = ombrePose(q.x, q.y, q.a, o.ox || 9, o.oy || 9, o.of || 0.6); return it;
  }
  /* Abribus, terrasses et marché : positions fixées par la simulation (des gens s'y installent), réservées avant tout le reste. */
  var LX = typeof BetonRue !== 'undefined' ? BetonRue.lieux() : { abris: [], terrasses: [], marches: [] }, ETALS = LX.marches.reduce(function (l, m) { return l.concat(m); }, []);
  function placerLieux() {
    LX.abris.forEach(function (l) {
      var q = pt(l.bx, l.by, l.c, l.s, 25.4), n = bloc(l.bx, l.by).p[l.c]; n.push([l.s, 25, 1]); mettre('abri', q.x, q.y, SOL, q.a, 1, [Math.floor(alea() * 8) / 8, 0, 0]); ombrePose(q.x, q.y, q.a, 24, 60, 0.6);
      q = pt(l.bx, l.by, l.c, l.s + 34, 4.5); if (reserver(l.bx, l.by, l.c, l.s + 34, 4, 0)) renversable(mettre('panneau', q.x, q.y, SOL, q.a - PI / 2, 1, [6 / 8, 0, 0]), 1.5, 30, 'mat');
    });
    LX.terrasses.forEach(function (l) { var t = mettre('terrasse', l.x, l.y, SOL, l.a, 0.82, choix(PAR)); bloc(l.bx, l.by).p[l.c].push([l.s, 11, 1]); t.omb = ombrePose(l.x, l.y, l.a, 22, 24, 0.5); renversable(t, 5, 24, 'leger'); });
  }
  function placer() {
    var bx, by, c, i, s, it, q; placerLieux();
    // lampadaires de la ville, repoussés au bord du trottoir
    ville.lamps.forEach(function (l) {
      var tx = Math.floor(l.x / T), ty = Math.floor(l.y / T), b = Math.floor(tx / P), d = Math.floor(ty / P), ix = tx - b * P - 2, iy = ty - d * P - 2, gx = ix < 6, gy = iy < 6, coin = (ix === 0 || ix === 11) && (iy === 0 || iy === 11), dist = V.genre(V.districtAt(l.x, l.y)), style = dist === 'villas' || dist === 'banlieue' || (b === 3 && d === 3) ? 'lampB' : 'lampA', q2;
      if (coin) lampadaire(style, (b * P + 2) * T + (gx ? 8 : LG - 8), (d * P + 2) * T + (gy ? 8 : LG - 8), Math.atan2(gy ? -1 : 1, gx ? -1 : 1));
      else { c = iy === 0 ? 0 : iy === 11 ? 2 : ix === 0 ? 3 : 1; s = c % 2 ? iy * T + 16 : ix * T + 16; q2 = pt(b, d, c, s, 5); bloc(b, d).p[c].push([s, 9, 0]); lampadaire(style, q2.x, q2.y, q2.a); }
    });
    // les rues verticales n'ont de lampes qu'aux angles : une de plus au milieu de chaque côté
    for (by = 0; by < NB; by++) for (bx = 0; bx < NB; bx++) for (c = 1; c < 4; c += 2) { q = pt(bx, by, c, 192, 5); if (presDe(ville.places, q.x, q.y, 40) || presDe(ville.parking, q.x, q.y, 40)) continue; bloc(bx, by).p[c].push([192, 9, 0]); lampadaire(/villas|banlieue/.test(V.genre(V.districtAt(q.x - Math.cos(q.a) * 90, q.y))) || (bx === 3 && by === 3) ? 'lampB' : 'lampA', q.x, q.y, q.a); }
    for (by = 0; by < NB; by++) for (bx = 0; bx < NB; bx++) for (c = 0; c < 4; c++) {
      var D = V.genre(V.districtAt((bx * P + 7) * T, (by * P + 7) * T)), route = c === 3 ? bx : c === 1 ? bx + 1 : c === 0 ? by : by + 1, avenue = route === NB / 2, mer = route === 0 || route === NB, parc = bx === 3 && by === 3, bassin = tuile((bx * P + 7) * T, (by * P + 7) * T) === V.WATER;
      // feu (carrefour à quatre branches) ou panneau (carrefour en T), à droite de la voie d'approche
      var ni = c === 0 || c === 1 ? bx + 1 : bx, nj = c === 1 || c === 2 ? by + 1 : by, sf = c < 2 ? LG - 27 : 27, af = [PI, -PI / 2, 0, PI / 2][c];
      q = pt(bx, by, c, sf, 4.5); bloc(bx, by).p[c].push([sf, 10, 0]);
      if (ni > 0 && nj > 0 && ni < NB && nj < NB) { it = mettre('feu', q.x, q.y, SOL, af, 1, [(c % 2 ? nj % 8 : (ni + 3) % 8) / 8, 0, 0]); var gz = [-Math.sin(af), Math.cos(af)]; renversable(it, 2, 58, 'mat', [mettreHalo(q.x + gz[0] * 21 + Math.cos(af) * 3, q.y + gz[1] * 21 + Math.sin(af) * 3, SOL + 54, 17, BLANC, c % 2 ? 11 : 10)]); ombrePose(q.x, q.y, 0, 8, 8, 0.7); }
      else if (!mer || (ni % NB === 0 && nj % NB === 0)) { it = mettre('panneau', q.x, q.y, SOL, af, 1, [(ni % NB === 0 && nj % NB === 0 ? 7 : 0) / 8, 0, 0]); renversable(it, 1.5, 30, 'mat'); }
      // grands alignements
      var palm = avenue || (mer && (D !== 'industrie' || c % 2)), pas = palm ? (c % 2 ? [66, 134, 250, 318] : [72, 134, 232, 308]) : c % 2 ? [60, 108, 160, 224, 276, 326] : [70, 123, 229, 282, 326];
      pas.forEach(function (s0, k) {
        var esp = null, e = 5.5, sc = 1;
        if (palm) { esp = 'palmier'; sc = entre(0.86, 1.12); }
        else if (D === 'centre' && !parc && (c % 2 ? k % 3 !== 1 : k % 2 === 0)) { esp = (bx + by) % 3 === 0 ? 'arbreB' : 'arbreA'; sc = entre(0.76, 0.96); }
        else if (D === 'banlieue' && k % 2 === (c % 2)) { esp = (bx * 3 + by) % 2 ? 'arbreB' : 'arbreA'; sc = entre(0.66, 0.88); }
        else if (D === 'villas' && k % 2 === 1) { esp = (bx + by) % 2 ? 'arbreB' : 'palmier'; sc = entre(0.72, 0.95); }
        else if (D === 'port' && !bassin && k === 2) { esp = 'palmier'; sc = 0.85; }
        if (!esp || !reserver(bx, by, c, s0, 6, 0)) return; var r = pt(bx, by, c, s0, e); if (!presDe(ville.places, r.x, r.y, 78)) arbre(esp, r.x, r.y, sc); // l'enseigne d'un lieu nommé reste dégagée
      });
      // petit mobilier au bord de la route
      var gris2 = [lin('#d8d2c0'), lin('#e0a030'), lin('#4c93c0')];
      it = alea() < 0.62 && petit('borne', bx, by, c, 94 + Math.floor(alea() * 3) * 55, 5, 0, 5); if (it) renversable(it, 2, 9, 'borne');
      for (i = 0; i < 2; i++) { it = petit('poubelle', bx, by, c, i ? entre(200, 340) : entre(46, 160), 5, 0, 5, { c: choix(gris2) }); if (it) renversable(it, 3, 11, 'leger'); }
      it = alea() < 0.3 && D !== 'industrie' && petit('boite', bx, by, c, entre(60, 330), 6, 0, 5.4, { a: PI }); if (it) renversable(it, 3, 16, 'leger');
      if (alea() < 0.75) { it = petit('panneau', bx, by, c, entre(48, 330), 5, 0, 4.5, { a: c === 0 || c === 3 ? -PI / 2 : -PI / 2, c: [choix([1, 1, 2, 2, 3, 3, 4]) / 8, 0, 0] }); if (it) renversable(it, 1.5, 30, 'mat'); }
      if (D === 'industrie' || D === 'port') { if (alea() < 0.6) { s = entre(70, 300); it = petit('barriere', bx, by, c, s, 11, 0, 5); if (it) { renversable(it, 4, 12, 'leger'); } for (i = 0; i < 3; i++) { it = petit('cone', bx, by, c, s + 18 + i * 13, 4, 0, 5); if (it) renversable(it, 2, 8, 'cone'); } } }
      else if (alea() < 0.12) for (s = entre(80, 260), i = 0; i < 4; i++) { it = petit('cone', bx, by, c, s + i * 12, 4, 0, 5); if (it) renversable(it, 2, 8, 'cone'); }
      // côté façade
      if (bassin) { for (i = 0; i < 2; i++) petit('banc', bx, by, c, 78 + i * 152, 11, 1, 27, { ox: 12, oy: 26, a: PI }); continue; }
      if (D === 'centre' && !parc) { for (i = 0; i < 2; i++) { if (alea() < 0.6) petit('banc', bx, by, c, i ? entre(210, 340) : entre(50, 160), 12, 1, 27, { ox: 12, oy: 26 }); if (alea() < 0.75) bacFleuri(bx, by, c, i ? entre(200, 344) : entre(40, 170)); } }
      if (D === 'banlieue') { for (i = 0; i < 4; i++) { s = [38, 151, 233, 346][i]; if (alea() < 0.75 && reserver(bx, by, c, s, 10, 1)) { q = pt(bx, by, c, s, 27.5); mettre('massif', q.x, q.y, SOL - 0.8, alea() * 6, 0.62, choix(MF)); ombrePose(q.x, q.y, 0, 15, 15, 0.55); } } if (alea() < 0.4) petit('banc', bx, by, c, 192, 12, 1, 27, { ox: 12, oy: 26 }); }
    }
    interieurs();
    // propriétés commerçantes : bacs fleuris de part et d'autre de la porte (les terrasses sont posées par placerLieux)
    ville.places.forEach(function (p) {
      if (!/pizzeria|bronzage|laverie|shop|concession/.test(p.type)) return; var ic = Math.floor(p.door.x / T) , jc = Math.floor(p.door.y / T), b = Math.floor(ic / P), d = Math.floor(jc / P), ix = ic - b * P - 2, iy = jc - d * P - 2, c2 = iy === 0 ? 0 : iy === 11 ? 2 : ix === 0 ? 3 : 1, s0 = (c2 % 2 ? iy : ix) * T + 16, k;
      if (p.type !== 'pizzeria') for (k = 0; k < 2; k++) bacFleuri(b, d, c2, s0 + (k ? 78 : -78));
    });
    ville.trees.forEach(function (t, i) {
      var x = t.x, y = t.y, D2 = V.genre(V.districtAt(x, y)), dx = x - ROUE.x, dy = y - ROUE.y, n = (dx + dy) / Math.SQRT2; if (Math.abs(n) < 40 && Math.abs(dx - dy) / Math.SQRT2 < 130) { var po = (n < 0 ? -40 - n : 40 - n) / Math.SQRT2; x += po; y += po; }
      if (D2 === 'banlieue') { var X0 = (Math.floor(x / T / P) * P + 3) * T, Y0 = (Math.floor(y / T / P) * P + 3) * T, u = x - X0, w = y - Y0; if (u > 126 && u < 194) { u = i % 2 || w < 128 ? 183 : 137; if (w > 143 && w < 177) w = w < 160 ? 137 : 183; } x = X0 + u; y = Y0 + w; }
      if (!libre(x, y) || Math.hypot(x - (3 * P + 11.2) * T, y - (3 * P + 11.2) * T) < 62 || presDe(ville.places, x, y, 78)) return; arbre(D2 === 'villas' ? (i % 3 === 0 ? 'arbreB' : 'pin') : i % 4 === 1 ? 'arbreB' : 'arbreA', x, y, t.r / 19 * (D2 === 'villas' ? 0.95 : 1));
    });
  }
  var MF = [lin('#b84a62'), lin('#c99c44'), lin('#cbc4c8'), lin('#84609c'), lin('#bd6c42')], PAR = [lin('#c8323a'), lin('#e8dcc0'), lin('#1d7f86'), lin('#d9921e')], ROUE = null;
  ville.decos.forEach(function (d) { if (d.k === 'wheel') ROUE = d; }); ROUE = ROUE || { x: -9999, y: -9999 };
  function bacFleuri(bx, by, c, s) { if (!reserver(bx, by, c, s, 15, 1)) return; var q = pt(bx, by, c, s, 27), k, cl = choix(MF); mettre('bac', q.x, q.y, SOL, q.a, 1); ombrePose(q.x, q.y, q.a, 15, 34, 0.6); for (k = -1; k <= 1; k++) mettre('massif', q.x - Math.sin(q.a) * k * 8.5, q.y + Math.cos(q.a) * k * 8.5, SOL + 6.6, alea() * 6, 0.5, cl); }
  function libre(x, y) { return tuile(x, y) !== V.BUILD && tuile(x, y) !== V.WATER && tuile(x, y) !== V.ROAD; }
  function rangHaie(x0, y0, x1, y1) { // haie droite découpée en segments de 32
    var L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 31)), a = Math.atan2(y1 - y0, x1 - x0) - PI / 2, i; for (i = 0; i < n; i++) { var k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k; if (!libre(x, y) || presDe(ville.places, x, y, 46) || presDe(ETALS, x, y, 30)) continue; mettre('haie', x, y, SOL, a, L / n / 31, choix(TV), 1); ombrePose(x, y, a, 18, 40, 0.5); }
  }
  function interieurs() {
    for (var by = 0; by < NB; by++) for (var bx = 0; bx < NB; bx++) {
      var X = (bx * P + 3) * T, Y = (by * P + 3) * T, D = V.genre(V.districtAt(X + 9, Y + 9)), i, k, x, y, L = 10 * T;
      if (bx === 3 && by === 3) { parc(X, Y); continue; }
      if (tuile(X + 160, Y + 160) === V.WATER && D === 'port') continue;
      if (D === 'banlieue') { // pavillons d'angle : haies au pied des murs, massifs dans la croix de pelouse
        [[6 * T - 5, 8, 6 * T - 5, 118], [4 * T + 5, L - 118, 4 * T + 5, L - 8], [6 * T - 5, L - 118, 6 * T - 5, L - 8], [10, 4 * T + 5, 118, 4 * T + 5], [L - 118, 6 * T - 5, L - 10, 6 * T - 5]].forEach(function (h) { if (alea() < 0.8) rangHaie(X + h[0], Y + h[1], X + h[2], Y + h[3]); });
        for (i = 0; i < 7; i++) { x = X + (i < 4 ? choix([139, 181]) : entre(20, 300)); y = Y + (i < 4 ? entre(20, 300) : choix([141, 179])); if (libre(x, y) && !allee(x - X, y - Y)) { mettre('massif', x, y, SOL, alea() * 6, entre(0.7, 1.05), choix(MF)); ombrePose(x, y, 0, 24, 24, 0.4); } }
      } else if (D === 'villas') { // haies de pourtour avec larges ouvertures, palmiers près de la piscine
        rangHaie(X + 6, Y + 8, X + 6, Y + 128); rangHaie(X + 6, Y + 196, X + 6, Y + L - 6); rangHaie(X + L - 6, Y + 8, X + L - 6, Y + 128); rangHaie(X + L - 6, Y + 196, X + L - 6, Y + L - 6); rangHaie(X + 16, Y + L - 6, X + 124, Y + L - 6); rangHaie(X + 196, Y + L - 6, X + L - 16, Y + L - 6);
        arbre('palmier', X + 1.35 * T, Y + 6.4 * T, 0.8); arbre('palmier', X + 8.65 * T, Y + 7.4 * T, 0.88); arbre('pin', X + 1 * T, Y + 1.2 * T, 0.78);
        for (i = 0; i < 9; i++) { x = X + (2.3 + i * 0.68) * T; y = Y + 5.25 * T; if (i % 4 !== 2) mettre('massif', x, y, SOL, alea() * 6, entre(0.6, 0.85), choix(MF)); } for (i = 0; i < 4; i++) { x = X + (i % 2 ? 1.6 : 8.4) * T; y = Y + (1 + Math.floor(i / 2) * 2.4) * T; mettre('massif', x, y, SOL, alea() * 6, 0.9, choix(MF)); }
      } else if (D === 'industrie' || D === 'port') {
        var ind = D === 'industrie', usine = ind && tuile(X + 30, Y + 40) !== V.BUILD, murs = usine ? [[2.62, -1]] : ind ? [[4.36, 1], [5.64, -1]] : [[3.36, 1], [6.36, 1], [8.36, 1]];
        murs.forEach(function (m) { for (k = 0; k < (ind ? 5 : 4); k++) { x = X + (0.8 + k * (ind ? 2.05 : 2.6) + alea() * 0.8) * T; y = Y + m[0] * T; if (alea() < 0.3 || !libre(x, y) || presDe(ETALS, x, y, 34) || presDe(ville.decos, x, y, 40) || presDe(ville.places, x, y, 50)) continue; if (!ind && !libre(x, y + m[1] * 26)) continue; var pal = alea() < 0.5; mettre(pal ? 'palettes' : 'caisses', x, y, SOL, PI / 2 * (alea() < 0.5 ? 1 : -1) + entre(-0.12, 0.12), pal ? 0.95 : 0.86, choix([lin('#2f6f9f'), lin('#a33b2c'), lin('#3f7f55')])); ombrePose(x, y, PI / 2, 26, 40, 0.6); } });
      }
    }
  }
  /* allées dallées et potagers des pavillons (dessinés par la partie monde) */
  function allee(u, v) { return (u > 142 && u < 178) || (v > 145 && v < 175) || (u > 126 && u < 150 && v < 128); }
  function parc(X, Y) {
    var c = X + 160, d = Y + 160, i, a, x, y, L = 320, S = [[0, 0], [1, 0], [0, 1], [1, 1]];
    S.forEach(function (s, n) { // haies basses autour des quatre pelouses, côté allées et rue, ouvertes aux angles
      var sx = s[0] ? 1 : -1, sy = s[1] ? 1 : -1; if (n) { rangHaie(c + sx * 60, d + sy * 38, c + sx * 122, d + sy * 38); rangHaie(c + sx * 38, d + sy * 60, c + sx * 38, d + sy * 122); }
      if (n) { rangHaie(c + sx * 60, d + sy * 153, c + sx * 140, d + sy * 153); rangHaie(c + sx * 153, d + sy * 60, c + sx * 153, d + sy * 140); }
      for (i = 0; i < 5; i++) { a = (i + 0.7) / 6.4 * PI / 2; x = c + sx * (52 + Math.cos(a) * 14); y = d + sy * (52 + Math.sin(a) * 14); mettre('massif', c + sx * Math.cos(a) * 62, d + sy * Math.sin(a) * 62 , SOL, i, i % 2 ? 0.85 : 1, MF[(n + i) % 5]); }
    });
    [[70, 27, PI / 2 * 3], [-104, 27, PI / 2 * 3], [104, -27, PI / 2], [-70, -27, PI / 2], [27, 78, PI], [27, -110, PI], [-27, 110, 0], [-27, -78, 0]].forEach(function (b) { mettre('banc', c + b[0], d + b[1], SOL, b[2], 1); ombrePose(c + b[0], d + b[1], b[2], 12, 28, 0.6); });
    [[88, 28], [-88, -28], [-28, 92], [28, -94]].forEach(function (b) { var it = mettre('poubelle', c + b[0], d + b[1], SOL, 0, 1); ombrePose(c + b[0], d + b[1], 0, 10, 10, 0.6); renversable(it, 3, 11, 'leger'); });
    [[132, 44, -PI / 2, 0], [44, -132, PI, 3]].forEach(function (k) { mettre('kiosque', c + k[0], d + k[1], SOL, k[2], 1, [k[3] / 8, 0, 0]); ombrePose(c + k[0], d + k[1], 0, 44, 44, 0.6); });
    [[44, -58], [58, -76], [80, -58]].forEach(function (k, i2) { mettre('terrasse', c + k[0] + 14, d + k[1] - 8, SOL, i2, 1, PAR[i2]); ombrePose(c + k[0] + 14, d + k[1] - 8, 0, 28, 28, 0.5); });
    [[-132, 118], [122, -128], [-92, 96], [66, 130], [134, -58]].forEach(function (k, i3) { arbre(i3 % 2 ? 'arbreB' : 'arbreA', c + k[0], d + k[1], entre(0.95, 1.2)); });
  }

  /* ================= monuments ================= */
  var fixe = null, fixes = [], fixe2 = new Modele(), groupes = [], bateaux = [], grues = [], cheminees = [], phare = null, roue = null;
  function instances(geo, n, m, ombre) { var me = new THREE.InstancedMesh(geo, m || MDUR, n); me.frustumCulled = false; me.instanceMatrix.setUsage(THREE.DynamicDrawUsage); me.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); me.castShadow = !!ombre && ctx.q.ombres && ctx.q.niveau >= ombre; me.receiveShadow = !m; me.userData.ombre = ombre; scene.add(me); groupes.push(me); return me; }
  function poutre(M, a, b, l, n, col, r) { // poutre treillis carrée de côté l entre deux points
    var d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(HAUTY, d.normalize()), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], i, k;
    function p(k2, t) { var e = l / 2; v3.set(C[k2 % 4][0] * e, L * t, C[k2 % 4][1] * e).applyQuaternion(q); return [a[0] + v3.x, a[1] + v3.y, a[2] + v3.z]; }
    for (k = 0; k < 4; k++) { M.tube(p(k, 0), p(k, 1), r, r, 4, col); for (i = 0; i < n; i++) M.tube(p(k + (i % 2), i / n), p(k + 1 - (i % 2), (i + 1) / n), r * 0.55, r * 0.55, 3, col); }
  }
  function cheminee(d) {
    var grand = tuile(d.x, d.y + 3 * T) === V.BUILD && ctx.hauteurTuile(d.x, d.y + 3 * T) > 92, h = grand ? 215 : 172, r = 9.5, g = new THREE.CylinderGeometry(r * 0.66, r, h, 12, 6, true), u = g.attributes.uv, i; for (i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * 2) % 1.0001, (u.getY(i) * 6) % 1.0001);
    // briques : segments empilés pour rester dans la case de l'atlas
    for (i = 0; i < 6; i++) { var t0 = i / 6, t1 = (i + 1) / 6; fixe.cyl(d.x, SOL + h * t0, d.y, r * (1 - 0.34 * t0), r * (1 - 0.34 * t1), h / 6, 10, i > 3 ? (i % 2 ? [0.95, 0.9, 0.85] : [0.4, 0.06, 0.05]) : [0.8, 0.74, 0.7], { ouvert: true, uv: i > 3 ? null : A_BRIQUE }); }
    fixe.boite(d.x, SOL, d.y, 25, 12, 25, [0.7, 0.66, 0.62], { uv: A_BRIQUE }); fixe.cyl(d.x, SOL + h - 3, d.y, r * 0.84, r * 0.84, 4, 12, NOIR); fixe.cyl(d.x, SOL + h * 0.66, d.y, r * 1.15, r * 1.15, 1.2, 12, NOIR); fixe.cyl(d.x, SOL + h + 1.1, d.y, r * 0.6, r * 0.6, 0.2, 10, [0.01, 0.01, 0.01]);
    fixe.boule(d.x + r * 0.8, SOL + h + 2.4, d.y, 1.3, 1.3, 1.3, 6, 4, lin('#ff2418'), { code: 2, emi: 5 }); mettreHalo(d.x + r * 0.8, d.y, SOL + h + 2.4, 26, [1, 0.12, 0.08], 2); ombrePose(d.x, d.y, 0, 46, 46, 0.7); cheminees.push({ x: d.x, y: d.y, h: SOL + h });
  }
  function socleGrue(d) {
    var J = lin('#c97a12'), k; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { fixe.boite(d.x + c[0] * 22, SOL, d.y + c[1] * 22, 9, 4, 6, NOIR); fixe.tube([d.x + c[0] * 22, SOL + 4, d.y + c[1] * 22], [d.x + c[0] * 11, SOL + 66, d.y + c[1] * 11], 2, 1.7, 4, J); });
    for (k = 0; k < 4; k++) { var a = [[-1, -1], [1, -1], [1, 1], [-1, 1]][k], b = [[1, -1], [1, 1], [-1, 1], [-1, -1]][k]; if (k % 2 === 1) fixe.tube([d.x + a[0] * 18, SOL + 26, d.y + a[1] * 18], [d.x + b[0] * 18, SOL + 26, d.y + b[1] * 18], 1.2, 1.2, 4, J); fixe.tube([d.x + a[0] * 14.6, SOL + 46, d.y + a[1] * 14.6], [d.x + b[0] * 14.6, SOL + 46, d.y + b[1] * 14.6], 1.2, 1.2, 4, J); }
    fixe.boite(d.x, SOL + 65, d.y, 28, 4, 28, NOIR); poutre(fixe, [d.x, SOL + 69, d.y], [d.x, SOL + 122, d.y], 13, 5, J, 1.1); fixe.cyl(d.x, SOL + 121, d.y, 10, 10, 4, 10, NOIR); ombrePose(d.x, d.y, 0, 70, 70, 0.5);
  }
  function mGrue() { // partie tournante, flèche vers +X, origine au pivot
    var M = new Modele(), J = lin('#d08214'), i; M.boite(-8, 4, 0, 30, 15, 18, J, { bas: 0.8 }); M.boite(-8, 19, 0, 31, 1.5, 19, NOIR); M.boite(-26, 2, 0, 11, 14, 16, lin('#5c6066'), { bas: 0.7 }); M.boite(10, 5, 11, 11, 11, 8, lin('#d8dcdc')); M.boite(12.4, 8.5, 11, 7, 6.4, 8.4, VERRE, { emi: 1.2 }); M.plan(-10, 12, 9.2, 22, 5.6, PI / 2, A_PORT, BLANC, { emi: 0.6 }); M.plan(-8, 12, -9.2, 26, 6.6, -PI / 2, A_PORT, BLANC, { emi: 0.6 });
    poutre(M, [-6, 20, 0], [-2, 54, 0], 8, 4, J, 0.9); poutre(M, [8, 10, 0], [150, 74, 0], 9, 15, J, 0.95); M.tube([-2, 54, 3], [110, 58, 3], 0.35, 0.35, 3, NOIR); M.tube([-2, 54, -3], [150, 76, -3], 0.35, 0.35, 3, NOIR); M.tube([-2, 54, 0], [-24, 16, 0], 0.5, 0.5, 3, NOIR);
    M.tube([149, 73, 1.5], [149, 6, 1.5], 0.28, 0.28, 3, NOIR); M.tube([149, 73, -1.5], [149, 6, -1.5], 0.28, 0.28, 3, NOIR); M.boite(149, 3, 0, 4, 4, 4, JAUNE); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { M.tube([149, 3, 0], [149 + c[0] * 8, -7, c[1] * 20], 0.25, 0.25, 3, NOIR); }); M.boite(149, -24, 0, 18, 17, 44, BLANC, { t: 1, bas: 0.8 }); for (i = 0; i < 9; i++) for (var s = -1; s <= 1; s += 2) M.boite(149 + s * 9.1, -23, -20 + i * 5, 0.6, 15, 2, [0.75, 0.75, 0.75], { t: 1 });
    M.boule(150, 79, 0, 1.6, 1.6, 1.6, 6, 4, lin('#ff2418'), { code: 2, emi: 5 }); return M.fin();
  }
  function mBateau() { // chalutier : proue vers +X
    var M = new Modele(), n = 9, i, s, pts = [], nn = [], uu = [], cc = [], xx = [], ix = []; function anneau(t) { var x = -44 + 96 * t, l = 14 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.45) / 0.55, 2.2)), 0.8) * (0.86 + Math.min(0.14, t * 0.5)); return [x, l, 8 + 7 * t * t * t]; }
    for (s = -1; s <= 1; s += 2) for (i = 0; i <= n; i++) { var a = anneau(i / n); [[-3, 0.55], [2.5, 0.88], [a[2] - 2.4, 1], [a[2], 1.02]].forEach(function (k, j) { pts.push([a[0] + (i === n ? k[0] * 0.35 : 0), k[0], s * a[1] * k[1]]); v3.set(i / n > 0.5 ? (i / n - 0.5) * 1.6 : 0, -0.25, s).normalize(); nn.push([v3.x, v3.y, v3.z]); uu.push(UVB); cc.push(j < 1 ? lin('#5c1a16') : j > 2 ? lin('#f0ead8') : BLANC); xx.push([0, 0, j > 0 && j < 3 ? 1 : 0, 0]); }); }
    for (s = 0; s < 2; s++) for (i = 0; i < n; i++) for (var j = 0; j < 3; j++) { var b = s * (n + 1) * 4 + i * 4 + j; if (!s) ix.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); else ix.push(b, b + 4, b + 1, b + 1, b + 4, b + 5); } M.brut(pts, nn, uu, cc, xx, ix);
    for (i = 0; i < n; i++) { var p = anneau(i / n), q = anneau((i + 1) / n); M.brut([[p[0], p[2] - 2, -p[1]], [p[0], p[2] - 2, p[1]], [q[0], q[2] - 2, q[1]], [q[0], q[2] - 2, -q[1]]], [HAUT3, HAUT3, HAUT3, HAUT3], [UVB, UVB, UVB, UVB], [BOIS, BOIS, BOIS, BOIS], [Z4, Z4, Z4, Z4], [0, 1, 2, 0, 2, 3]); } M.boite(-43.6, -2, 0, 1, 10, 24, BLANC, { t: 1 });
    M.boite(-14, 6, 0, 26, 12, 16, lin('#e9e4d6'), { bas: 0.8 }); M.boite(-10, 18, 0, 17, 9, 14, lin('#f1ede2')); M.boite(-9.6, 21, 0, 17.4, 4, 14.4, VERRE, { emi: 1.3 }); M.boite(-10, 27, 0, 20, 1.2, 16.6, BLANC, { t: 1 }); M.cyl(-20, 18, 0, 2.6, 2.6, 9, 8, NOIR);
    M.cyl(8, 7, 0, 0.9, 0.6, 40, 5, lin('#d8c9a6')); M.tube([8, 20, 0], [36, 34, 0], 0.6, 0.4, 4, lin('#d8c9a6')); M.tube([8, 46, 0], [50, 14, 0], 0.18, 0.18, 3, NOIR); M.tube([8, 46, 0], [-42, 8, 0], 0.18, 0.18, 3, NOIR); caisse(M, 22, 7, 5, 7, 0.2); M.geo(new THREE.TorusGeometry(3, 0.8, 5, 10), mat(-14, 13, 8.4), lin('#d9531e')); M.geo(new THREE.TorusGeometry(3, 0.8, 5, 10), mat(-14, 13, -8.4), lin('#d9531e'));
    for (i = 0; i < 3; i++) for (s = -1; s <= 1; s += 2) M.boule(-26 + i * 22, 3, s * 14, 2, 3, 2, 6, 5, lin('#e8e4da')); return M.fin();
  }
  var HAUT3 = [0, 1, 0], Z4 = [0, 0, 0, 0];
  function monterPhare(d) {
    var x = d.x, y = d.y, i, g, p, k, B = lin('#e6e0d2'), h0 = 14;
    [[0, 0, 62, 20], [38, 26, 34, 15], [-40, 18, 36, 13], [10, -40, 40, 14], [-26, -30, 30, 17], [58, -12, 22, 9], [-62, -8, 18, 8], [20, 56, 24, 10]].forEach(function (r) { g = new THREE.IcosahedronGeometry(1, r[2] > 38 ? 2 : 1); p = g.attributes.position; for (k = 0; k < p.count; k++) { var a = p.getX(k), b = p.getY(k), c = p.getZ(k), f = 1 + 0.16 * Math.sin(a * 5.1 + r[0]) * Math.cos(c * 4.7 + r[1]) + 0.1 * Math.sin(b * 9 + a * 7); p.setXYZ(k, a * f * r[2], Math.min(b * f * r[3], r[3] * 0.72), c * f * r[2]); } g.computeVertexNormals(); fixe2.geo(g, mat(x + r[0], MER + 3, y + r[1]), [0.62, 0.58, 0.54], { uv: A_ROCHE, bas: 0.45 }); });
    fixe2.cyl(x, h0 - 8, y, 27, 25, 10, 14, BETON, { bas: 0.7 }); var hT = 190; for (i = 0; i < 7; i++) { var t0 = i / 7, t1 = (i + 1) / 7; fixe2.cyl(x, h0 + 2 + hT * t0, y, 17 - 7 * t0, 17 - 7 * t1, hT / 7, 16, i % 2 ? ROUGE : B, { ouvert: true, bas: i ? null : 0.75 }); } for (i = 0; i < 5; i++) { var an = 2.2 + i * 1.1, hh = h0 + 24 + i * 34, rr = 17 - 7 * (24 + i * 34) / hT; fixe2.boite(x + Math.cos(an) * rr, hh, y + Math.sin(an) * rr, 1.6, 7, 4, CHAUD, { ry: -an, emi: 1 }); }
    var ht = h0 + 2 + hT; fixe2.cyl(x, ht, y, 10, 15, 4, 16, NOIR); fixe2.cyl(x, ht + 4, y, 15, 15, 1.2, 16, NOIR); for (i = 0; i < 12; i++) { var c2 = Math.cos(i * PI / 6) * 14, s2 = Math.sin(i * PI / 6) * 14; fixe2.boite(x + c2, ht + 5, y + s2, 0.6, 6, 0.6, B); } fixe2.geo(new THREE.TorusGeometry(14, 0.5, 4, 24), mat(x, ht + 11, y, PI / 2), B);
    fixe2.cyl(x, ht + 5, y, 7.5, 7.5, 3, 12, B); fixe2.cyl(x, ht + 8, y, 4.4, 4.4, 11, 10, lin('#ffe9b0'), { emi: 4 }); for (i = 0; i < 8; i++) fixe2.boite(x + Math.cos(i * PI / 4) * 7.4, ht + 8, y + Math.sin(i * PI / 4) * 7.4, 0.7, 12, 0.7, NOIR); fixe2.cyl(x, ht + 20, y, 9.4, 8.6, 1.4, 12, ROUGE); fixe2.cyl(x, ht + 21.4, y, 8.6, 1.4, 8, 12, ROUGE); fixe2.boule(x, ht + 31, y, 1.6, 2, 1.6, 6, 5, B); fixe2.cyl(x, ht + 32, y, 0.3, 0.2, 9, 4, NOIR);
    fixe2.boite(x - 26, h0 - 2, y + 14, 26, 17, 20, B, { bas: 0.8 }); fixe2.geo(new THREE.CylinderGeometry(0.1, 17, 9, 4, 1).rotateY(PI / 4), mat(x - 26, h0 + 19.5, y + 14), lin('#a8432c')); fixe2.boite(x - 26, h0 + 4, y + 24.2, 5, 6, 0.6, CHAUD, { emi: 1.8 }); fixe2.boite(x - 39.2, h0 + 4, y + 14, 0.6, 6, 5, CHAUD, { emi: 1.8 });
    mettreHalo(x, y, ht + 13, 120, [1, 0.86, 0.5], 0); phare = { x: x, y: y, h: ht + 13 };
    // faisceau : deux bandes tournées vers l'œil autour de leur axe
    var gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0, 0, -1, 1, 1, -1, 1, 1, 1, 1, 0, 1, 1]), 3)); gg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    phare.mat = lueur('uniform vec3 uC; uniform float uA; void main() { float a = uA + position.z * 3.14159265; vec3 d = normalize(vec3(cos(a), -.035, sin(a))); float l = position.x * 1500.; vec3 p = uC + d * (l + 8.); vec3 v = normalize(cameraPosition - p); vec3 c = normalize(cross(d, v)); p += c * position.y * (7. + l * .085); vQ = vec2(position.x, position.y); vC = vec4(uNuit); vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}', 'void main() { float a = pow(1. - vQ.x, 1.6) * exp(-vQ.y * vQ.y * 5.) * (1. - vQ.y * vQ.y); gl_FragColor = vec4(vec3(1., .88, .58) * a * .42 * vC.x * (.4 + .6 * voile()), 1.); }', { add: true, side: THREE.DoubleSide, u: { uC: { value: new THREE.Vector3(x, phare.h, y) }, uA: { value: 0 } } });
    phare.f = new THREE.Mesh(gg, phare.mat); phare.f.frustumCulled = false; phare.f.renderOrder = 7; scene.add(phare.f);
  }
  var RR = 158, HR = 182, NG = 16;
  function monterRoue(d) {
    var M = new Modele(), i, k, a, s, B = lin('#e8e6ee'), Rz = lin('#d02c74'), Vl = lin('#5a2fae'), NE = [lin('#ff1f74'), lin('#ffab0f'), lin('#12b4ff'), lin('#7a35ff')];
    for (s = -1; s <= 1; s += 2) { M.geo(new THREE.TorusGeometry(RR, 1.9, 5, 72), mat(0, 0, s * 9), Rz, { emi: 0.7 }); M.geo(new THREE.TorusGeometry(RR * 0.8, 1.1, 4, 64), mat(0, 0, s * 9), B); M.geo(new THREE.TorusGeometry(RR * 0.36, 1, 4, 40), mat(0, 0, s * 11), Vl, { emi: 0.9 });
      for (i = 0; i < NG; i++) { a = i / NG * 2 * PI; var ca = Math.cos(a), sa = Math.sin(a), a2 = a + PI / NG, ca2 = Math.cos(a2), sa2 = Math.sin(a2); M.tube([ca * 8, sa * 8, s * 14], [ca * RR, sa * RR, s * 9], 0.9, 0.7, 4, B); M.tube([ca * RR * 0.8, sa * RR * 0.8, s * 9], [ca2 * RR, sa2 * RR, s * 9], 0.5, 0.5, 3, B); M.tube([ca2 * RR, sa2 * RR, s * 9], [Math.cos(a + 2 * PI / NG) * RR * 0.8, Math.sin(a + 2 * PI / NG) * RR * 0.8, s * 9], 0.5, 0.5, 3, B);
        for (k = 1; k < 7; k++) { var rk = 16 + k * (RR - 20) / 7; M.boite(ca * rk, sa * rk, s * 14.6 - s * 5 * rk / RR + s * 0.6, 2, 2, 1.4, NE[i % 4], { centre: 1, code: 20 + k / 7 * 0.98, emi: 2.4 }); } }
      for (i = 0; i < 96; i++) { a = i / 96 * 2 * PI; M.boite(Math.cos(a) * (RR + 2), Math.sin(a) * (RR + 2), s * 10, 2.6, 2.6, 2.2, NE[Math.floor(i / 6) % 4], { rz: a, centre: 1, code: 20 + (i % 24) / 24 * 0.98, emi: 2.4 }); }
      var g = new THREE.CircleGeometry(21, 28); if (s < 0) g.rotateY(PI); M.geo(g, mat(0, 0, s * 17), BLANC, { uv: A_ETOILE, emi: 1.5 }); }
    for (i = 0; i < NG * 2; i++) { a = i / NG * PI; M.boite(Math.cos(a) * RR, Math.sin(a) * RR, 0, 1.6, 1.6, 18, B, { centre: 1 }); } M.cyl(0, 0, 0, 10, 10, 33, 16, Vl, { rx: PI / 2, centre: 1 });
    roue = { x: d.x, y: d.y, g: new THREE.Group(), rot: new THREE.Mesh(M.fin(), MFIXE) }; roue.g.position.set(d.x, HR, d.y); roue.g.rotation.y = PI / 4; roue.rot.userData.ombre = 0; groupes.push(roue.rot); roue.g.add(roue.rot); scene.add(roue.g);
    // pieds, quai d'embarquement et guichet (repère tourné de 45°)
    var F = new Modele(), G = lin('#c9c6d4'); for (s = -1; s <= 1; s += 2) { for (k = -1; k <= 1; k += 2) { F.tube([k * 46, SOL, s * 30], [k * 3, HR, s * 19], 3.6, 2.4, 8, G); F.boite(k * 46, SOL, s * 30, 13, 5, 11, BETON); } F.tube([-29, 62, s * 26], [29, 62, s * 26], 1.4, 1.4, 6, G); F.tube([-15, 128, s * 22], [15, 128, s * 22], 1.2, 1.2, 6, G); for (i = 1; i < 14; i++) for (k = -1; k <= 1; k += 2) F.boite(k * (46 - 43 * i / 14), SOL + HR * i / 14, s * (30 - 11 * i / 14) + s * 3.4, 2.2, 2.2, 1.4, NE[i % 4], { code: 20 + i / 14, emi: 1.6 }); }
    F.boite(0, SOL - 0.5, 0, 74, 3.6, 40, lin('#8d6a4c'), { bas: 0.7 }); F.boite(0, SOL + 3, 21, 74, 5.4, 0.8, lin('#d9d6e2')); F.boite(0, SOL + 3, -21, 74, 5.4, 0.8, lin('#d9d6e2')); F.boite(-52, SOL, 44, 18, 20, 14, Vl, { bas: 0.8 }); F.boite(-52, SOL + 20, 44, 21, 2, 17, lin('#e8b93b')); F.boite(-52, SOL + 9, 51.2, 10, 7, 0.6, CHAUD, { emi: 1.8 }); F.plan(-52, SOL + 18.4, 51.4, 15, 4, PI / 2, A_GUICHET, BLANC, { emi: 1 });
    F.tube([-34, SOL, 42], [-34, SOL + 36, 42], 1, 1, 6, G); F.tube([34, SOL, 42], [34, SOL + 36, 42], 1, 1, 6, G); F.boite(0, SOL + 28, 42, 74, 10, 2, Vl); F.plan(0, SOL + 33, 43.2, 71, 8.9, PI / 2, A_ROUE, BLANC, { emi: 2 }); F.plan(0, SOL + 33, 40.8, 71, 8.9, -PI / 2, A_ROUE, BLANC, { emi: 2 }); fixe.geo(F.fin().toNonIndexed(), new THREE.Matrix4().makeRotationY(PI / 4).setPosition(d.x, 0, d.y), BLANC, { copie: F });
    var C = new Modele(); C.tube([0, 0, -9], [0, 0, 9], 1, 1, 5, B, { ferme: 1 }); C.tube([0, 0, -6], [0, -5, -5], 0.6, 0.6, 4, B); C.tube([0, 0, 6], [0, -5, 5], 0.6, 0.6, 4, B); C.cyl(0, -10, 0, 9, 3, 5, 10, BLANC, { t: 1 }); C.cyl(0, -17, 0, 8.4, 8.4, 7, 10, lin('#37505e'), { ouvert: true, emi: 2.2 }); for (i = 0; i < 5; i++) C.boite(Math.cos(i * 1.257) * 8.5, -17, Math.sin(i * 1.257) * 8.5, 0.9, 7, 0.9, B); C.cyl(0, -23, 0, 7, 9, 6, 10, BLANC, { t: 1, bas: 0.7 }); C.cyl(0, -17.6, 0, 9.2, 9.2, 0.8, 10, B);
    roue.n = instances(C.fin(), NG, null, 0); for (i = 0; i < NG; i++) roue.n.instanceColor.setXYZ.apply(roue.n.instanceColor, [i].concat([lin('#d22f6c'), lin('#e0a21c'), lin('#1f9ab0'), lin('#7440c4')][i % 4]));
    for (i = 0; i < 8; i++) { a = i / 8 * 6.283; } mettreHalo(d.x, d.y, HR, 190, [0.75, 0.22, 0.6], 0);
  }
  // Modele.geo avec o.copie : reprend couleurs, uv et codes d'un modèle déjà construit
  var geoSimple = Modele.prototype.geo; Modele.prototype.geo = function (g, m, col, o) {
    if (!o || !o.copie) return geoSimple.call(this, g, m, col, o); g.applyMatrix4(m); var d = this.p.length / 3, A2 = g.attributes, k; for (k = 0; k < A2.position.count; k++) { this.p.push(A2.position.getX(k), A2.position.getY(k), A2.position.getZ(k)); this.n.push(A2.normal.getX(k), A2.normal.getY(k), A2.normal.getZ(k)); this.u.push(A2.uv.getX(k), A2.uv.getY(k)); this.c.push(A2.color.getX(k), A2.color.getY(k), A2.color.getZ(k)); this.x.push(A2.aX.getX(k), A2.aX.getY(k), A2.aX.getZ(k), A2.aX.getW(k)); this.i.push(d + k); } return this;
  };

  yield; placer(); yield;
  ville.decos.forEach(function (o) { var d = V.posee(o); fixes.push(fixe = new Modele()); if (d.k === 'chimney') cheminee(d); else if (d.k === 'crane') { socleGrue(d); grues.push(d); } else if (d.k === 'phare') monterPhare(d); else if (d.k === 'wheel') monterRoue(d); else if (d.k === 'boat') bateaux.push(d); });
  /* Regroupés par grands carrés de la ville : un seul appel pour les cheminées voisines, éliminé hors champ. */
  var carres = {}; fixes.forEach(function (F) { if (!F.p.length) return; var k = Math.floor(F.p[0] / 1200) + ',' + Math.floor(F.p[2] / 1200), C = carres[k] || (carres[k] = new Modele()), d = C.p.length / 3, i; for (i = 0; i < F.p.length; i++) { C.p.push(F.p[i]); C.n.push(F.n[i]); C.c.push(F.c[i]); } for (i = 0; i < F.u.length; i++) C.u.push(F.u[i]); for (i = 0; i < F.x.length; i++) C.x.push(F.x[i]); for (i = 0; i < F.i.length; i++) C.i.push(d + F.i[i]); });
  Object.keys(carres).forEach(function (k) { var m = new THREE.Mesh(carres[k].fin(), MFIXE); m.name = 'mobilier-monument'; m.castShadow = m.receiveShadow = ctx.q.ombres; m.userData.ombre = 1; groupes.push(m); scene.add(m); });
  var mPhare = new THREE.Mesh(fixe2.fin(), MFIXE); mPhare.userData.ombre = 0; groupes.push(mPhare); scene.add(mPhare);
  var iGrue = grues.length ? instances(mGrue(), grues.length, null, 0) : null, iBateau = bateaux.length ? instances(mBateau(), bateaux.length, null, 0) : null;
  grues.forEach(function (d, i) { var c = choix([lin('#a8322c'), lin('#1f6b8f'), lin('#2f7a56'), lin('#b8621a')]); iGrue.instanceColor.setXYZ(i, c[0], c[1], c[2]); }); bateaux.forEach(function (d, i) { var c = lin(d.c); iBateau.instanceColor.setXYZ(i, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8); });
  liste.forEach(finir); yield;

  /* ================= fumées et jets d'eau (tout dans le shader) ================= */
  var NF = 15, NJ = 90, MJ = 3, iFumee, jets = [], jetPos = 0;
  (function () {
    var c = toile(128, 128), g = c.getContext('2d'), i; for (i = 0; i < 26; i++) { var a = alea() * 6.28, r = Math.sqrt(alea()) * 34, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = entre(14, 28), d = g.createRadialGradient(x, y, 0, x, y, s); d.addColorStop(0, 'rgba(255,255,255,.3)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); }
    var tx = new THREE.CanvasTexture(c), n = cheminees.length * NF + MJ * NJ, m = lueur([
      'void main() { vec3 b = instanceMatrix[3].xyz; float s = instanceMatrix[0].x, ty = instanceMatrix[0].y, ph = instanceMatrix[0].z, rot, k; vec3 p = b; float al;',
      'if (ty < .5) { k = fract(uT * .055 + ph); p.y += k * 150. * (1.15 - .4 * k); p.x += k * k * 120. + sin(ph * 40. + uT * .3) * 9. * k; p.z += k * k * 46. + cos(ph * 60. + uT * .25) * 9. * k; s *= .5 + 2.9 * k; al = smoothstep(0., .08, k) * (1. - k) * .62; rot = ph * 40. + uT * .12; float g = mix(.55, .92, k) * mix(.16, 1., uJour); vC = vec4(vec3(g, g * .98, g * .96), al); }',
      'else { k = fract(uT * .9 + ph); float a = ph * 397., v = fract(ph * 31.7), hm = mix(46., 82., v * v); p.y += 1. + 4. * hm * k * (1. - k); float e = k * mix(26., 7., v); p.x += cos(a) * e + sin(uT * 9. + ph * 50.) * k; p.z += sin(a) * e; s *= .55 + k * 1.1; al = (k < .5 ? .95 : 1.7 * (1. - k) + .1); rot = 0.; vC = vec4(vec3(.8, .92, 1.) * mix(.4, 1.05, uJour), al * step(.1, instanceMatrix[0].x)); }',
      'vec4 mvPosition = viewMatrix * vec4(p, 1.); vC.a *= smoothstep(30., 110., -mvPosition.z); float c = cos(rot), si = sin(rot); mvPosition.xy += mat2(c, si, -si, c) * (position.xy * (ty > .5 ? vec2(.8, 1.9) : vec2(1.))) * s; vQ = uv; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}'].join('\n'),
      'uniform sampler2D tx; void main() { float a = texture2D(tx, vQ).a; gl_FragColor = vec4(vC.rgb, min(1., a * 1.5) * vC.a * voile()); }', { u: { tx: { value: tx } } });
    iFumee = new THREE.InstancedMesh(carre, m, n); iFumee.frustumCulled = false; iFumee.renderOrder = 5; var A = iFumee.instanceMatrix.array, k = 0;
    for (i = 0; i < MJ * NJ; i++, k++) { A[k * 16] = 0; A[k * 16 + 1] = 1; A[k * 16 + 2] = (i + alea()) / NJ; A[k * 16 + 15] = 1; } jetPos = 0;
    cheminees.forEach(function (ch, j) { for (i = 0; i < NF; i++, k++) { A[k * 16] = 26; A[k * 16 + 2] = i / NF + j * 0.37; A[k * 16 + 12] = ch.x; A[k * 16 + 13] = ch.h; A[k * 16 + 14] = ch.y; A[k * 16 + 15] = 1; } });
    scene.add(iFumee); for (i = 0; i < MJ; i++) jets.push({ t: 0 });
  })();
  function reglerJet(j, x, y, on) { var A = iFumee.instanceMatrix.array; for (var i = j * NJ; i < (j + 1) * NJ; i++) { A[i * 16] = on ? 6.5 : 0; A[i * 16 + 12] = x; A[i * 16 + 13] = SOL; A[i * 16 + 14] = y; } iFumee.instanceMatrix.needsUpdate = true; }
  function ouvrirJet(x, y) { var b = 0, i; for (i = 1; i < MJ; i++) if (jets[i].t < jets[b].t) b = i; jets[b].t = 26; reglerJet(b, x, y, true); }

  /* ================= oiseaux ================= */
  var NMO = 26, NPI = 48, iOiseau, vol, mouettes = [], pigeons = [], bandes = [];
  (function () {
    var M = new Modele(), s, W0 = [1, 1, 1], N = lin('#2c2f36'), up = [HAUT3, HAUT3, HAUT3, HAUT3], uv = [UVB, UVB, UVB, UVB]; M.boule(0, 0, 0, 3, 1, 1, 6, 4, W0, { t: 1 }); M.boule(2.9, 0.7, 0, 0.95, 0.85, 0.8, 5, 4, W0, { t: 1 }); M.boite(4, 0.6, 0, 1, 0.3, 0.3, lin('#e09a1c'), { centre: 1 });
    for (s = -1; s <= 1; s += 2) { M.brut([[1.3, 0.3, s * 0.7], [-1.2, 0.3, s * 0.7], [-0.9, 0.3, s * 4], [1.5, 0.3, s * 4]], up, uv, [W0, W0, W0, W0], [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 1], [0, 0, 1, 1]], s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); M.brut([[1.5, 0.3, s * 4], [-0.9, 0.3, s * 4], [-1.9, 0.3, s * 8.2], [-1.1, 0.3, s * 8.4]], up, uv, [W0, W0, N, N], [[0, 0, 1, 1], [0, 0, 1, 1], [0, 0, 1, 2], [0, 0, 1, 2]], s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); }
    M.brut([[-2.4, 0.2, -0.6], [-2.4, 0.2, 0.6], [-5, 0.2, 1.3], [-5, 0.2, -1.3]], up, uv, [W0, W0, W0, W0], [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]], [0, 2, 1, 0, 3, 2]);
    var g = M.fin(), n = NMO + NPI, m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); vol = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); vol.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aVol', vol);
    m.onBeforeCompile = function (sh) { sh.vertexShader = '#undef DOUBLE_SIDED\nattribute vec4 aX; attribute vec2 aVol;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat al = aX.w; if (al > .5) { float f1 = sin(aVol.x), f2 = sin(aVol.x - .8); float dy = (f1 * 2.4 + (al > 1.5 ? f2 * 3. : 0.)) * aVol.y; transformed.y += dy; transformed.z *= mix(.16, 1., clamp(aVol.y * 4. + .0, 0., 1.)) * (1. - abs(f1) * .12); if (aVol.y < .05) { transformed.y -= al * .35; transformed.x -= al * 1.1; } }'); sh.fragmentShader = '#undef DOUBLE_SIDED\n' + sh.fragmentShader; };
    iOiseau = new THREE.InstancedMesh(g, m, n); iOiseau.frustumCulled = false; iOiseau.instanceMatrix.setUsage(THREE.DynamicDrawUsage); iOiseau.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); scene.add(iOiseau);
    var i, c; for (i = 0; i < NMO; i++) { mouettes.push({ cx: 0, cy: 0, r: entre(40, 210), h: entre(40, 150), a: alea() * 6.28, v: entre(0.16, 0.34) * (alea() < 0.5 ? -1 : 1), p: alea() * 6.28, ex: entre(0.6, 1.2) }); c = entre(0.62, 0.8); iOiseau.instanceColor.setXYZ(i, c, c, c * 1.02); }
    for (i = 0; i < NPI; i++) { pigeons.push({ b: -1, x: 0, y: 0, h: 0, a: 0, vx: 0, vy: 0, vh: 0, e: 0, p: alea() * 6.28, t: 0 }); c = choix([lin('#767c8a'), lin('#5d626e'), lin('#8d8a90'), lin('#a0785e')]); iOiseau.instanceColor.setXYZ(NMO + i, c[0], c[1], c[2]); }
    // lieux à pigeons : parc, places et trottoirs larges
    var pc = (3 * P + 8) * T; [[36, 74], [-38, -20], [92, -4], [-86, 6], [6, 120], [-10, -118]].forEach(function (q) { bandes.push({ x: pc + q[0], y: pc + q[1], n: 8 }); });
    for (i = 0; i < 90; i++) { var bx = Math.floor(alea() * NB), by = Math.floor(alea() * NB), D = V.genre(V.districtAt((bx * P + 7) * T, (by * P + 7) * T)); if (D === 'industrie') continue; var q = pt(bx, by, Math.floor(alea() * 4), entre(60, 320), 20); if (!presDe(bandes, q.x, q.y, 260)) bandes.push({ x: q.x, y: q.y, n: 6 }); }
    bandes.forEach(function (b) { b.qui = -1; b.repos = 0; });
  })();
  var RIVES = []; (function () { for (var i = 0; i < 9; i++) { var s = (i * P + 7) * T; if (i < 8) RIVES.push([-70, s], [TAILLE + 70, s], [s, -70], [s, TAILLE + 70]); } ville.decos.forEach(function (d) { if (d.k === 'boat') RIVES.push([d.x, d.y]); if (d.k === 'phare') RIVES.push([d.x, d.y], [d.x - 90, d.y - 40]); }); })();
  var rive = { t: 0, i: -1 };
  function poserOiseau(i, x, h, y, a, roulis, tang, s, ph, amp) { eul.set(roulis, -a, tang, 'YXZ'); qt.setFromEuler(eul); m4.compose(v3.set(x, h, y), qt, ech.set(s, s, s)); m4.toArray(iOiseau.instanceMatrix.array, i * 16); vol.array[i * 2] = ph; vol.array[i * 2 + 1] = amp; }
  function majOiseaux(vue, dt) {
    var i, m, x = vue.demo ? ctx.camera.position.x : vue.x, y = vue.demo ? ctx.camera.position.z : vue.y, nuit = U.uNuit.value > 0.75, t = U.uT.value;
    rive.t -= dt; if (rive.t <= 0) { rive.t = 1.5; var b = -1, bd = 1e9, b2 = 0; for (i = 0; i < RIVES.length; i++) { var d = Math.hypot(RIVES[i][0] - x, RIVES[i][1] - y); if (d < bd) { b2 = b; bd = d; b = i; } } if (b !== rive.i) { rive.i = b; for (i = 0; i < NMO; i++) { m = mouettes[i]; var r = RIVES[i % 3 === 2 && b2 >= 0 ? b2 : b]; m.nx = r[0] + (i % 7 - 3) * 34; m.ny = r[1] + (i % 5 - 2) * 40; if (!m.pret) { m.cx = m.nx; m.cy = m.ny; m.pret = 1; } } } }
    for (i = 0; i < NMO; i++) {
      m = mouettes[i]; var ex = m.nx - m.cx, ey = m.ny - m.cy, l = Math.hypot(ex, ey), v = Math.min(l, (l > 650 ? 1e5 : 95) * dt); if (l > 1) { m.cx += ex / l * v; m.cy += ey / l * v; }
      m.a += m.v * dt; var ca = Math.cos(m.a), sa = Math.sin(m.a), h = m.h + Math.sin(m.a * 2 + m.p) * 14, plane = Math.sin(t * 0.5 + m.p * 3) > 0.1 ? 0.12 : 0.75;
      m.am = (m.am || 0.5) + (plane - (m.am || 0.5)) * Math.min(1, dt * 2); m.p += dt * (3 + m.am * 5); poserOiseau(i, m.cx + ca * m.r, nuit ? -500 : h, m.cy + sa * m.r * m.ex, m.a + (m.v > 0 ? PI / 2 : -PI / 2), (m.v > 0 ? 1 : -1) * 0.42, 0.05, 0.95, m.p, Math.max(0.1, m.am * 0.8));
    }
    // pigeons : on ne fait vivre que les bandes proches
    var k, p, c, pv = vue.st && vue.st.player.car && vue.st.rt.playerCar, peur = pv ? 95 : 52, lib = 0; if (!vue.demo && vue.st && vue.st.player.moving < 0.05 && !pv) peur = 26;
    for (k = 0; k < bandes.length; k++) { b = bandes[k]; var db = Math.hypot(b.x - x, b.y - y); b.repos -= dt; if (b.qui < 0 && db < 460 && db > (b.repos > -900 && b.repos > 0 ? 1e9 : 120) && !nuit) { var libres = 0; for (i = 0; i < NPI; i++) if (pigeons[i].b < 0) libres++; if (libres >= b.n) { b.qui = 0; for (i = 0; i < NPI && b.qui < b.n; i++) { p = pigeons[i]; if (p.b >= 0) continue; p.b = k; p.e = 0; p.x = b.x + (alea() - 0.5) * 46; p.y = b.y + (alea() - 0.5) * 46; if (!libre(p.x, p.y)) { p.x = b.x; p.y = b.y; } p.h = SOL; p.a = alea() * 6.28; p.t = alea() * 3; b.qui++; } } } else if (b.qui >= 0 && (db > 560 || b.fini || nuit)) { for (i = 0; i < NPI; i++) if (pigeons[i].b === k) pigeons[i].b = -1; b.qui = -1; b.fini = false; } }
    for (i = 0; i < NPI; i++) {
      p = pigeons[i]; if (p.b < 0) { poserOiseau(NMO + i, 0, -500, 0, 0, 0, 0, 0.01, 0, 0); continue; } b = bandes[p.b]; var dx = p.x - x, dy = p.y - y, dd = Math.sqrt(dx * dx + dy * dy) || 1; p.t -= dt;
      if (p.e === 0) { if (dd < peur + (i % 4) * 7) { p.e = 1; p.t = entre(9, 13); var an = Math.atan2(dy, dx) + entre(-0.6, 0.6), vv = entre(70, 105); p.vx = Math.cos(an) * vv; p.vy = Math.sin(an) * vv; p.vh = entre(55, 80); b.repos = 45; } else { if (p.t < 0) { p.t = entre(0.6, 3); p.pas = alea() < 0.6 ? entre(4, 9) : 0; p.a += entre(-1.4, 1.4); } if (p.pas > 0) { var nx = p.x + Math.cos(p.a) * p.pas * dt, ny = p.y + Math.sin(p.a) * p.pas * dt; if (Math.abs(nx - b.x) < 34 && Math.abs(ny - b.y) < 34 && libre(nx, ny)) { p.x = nx; p.y = ny; } else p.a += PI * 0.7; } poserOiseau(NMO + i, p.x, p.h + 2.1, p.y, p.a, 0, p.pas > 0 ? 0.42 + 0.12 * Math.sin(t * 14 + i) : 0.45 - 0.95 * Math.max(0, Math.sin(t * 2.2 + i * 1.7) - 0.45), 0.62, 0, 0); /* posé : buste redressé, ou qui picore */ continue; } }
      p.vh += ((p.h > 130 ? 0 : 28) - p.vh) * Math.min(1, dt * 0.9); var tr = (i % 2 ? 0.35 : -0.35) * dt, vx = p.vx * Math.cos(tr) - p.vy * Math.sin(tr); p.vy = p.vx * Math.sin(tr) + p.vy * Math.cos(tr); p.vx = vx; p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; if (ctx.hauteurTuile(p.x, p.y) > p.h) p.h += 160 * dt; p.p += dt * 26; if (p.t < 0) b.fini = true;
      poserOiseau(NMO + i, p.x, p.h, p.y, Math.atan2(p.vy, p.vx), 0, 0.25, 0.62, p.p, 0.8);
    }
    iOiseau.instanceMatrix.needsUpdate = true; vol.needsUpdate = true;
  }

  /* ================= dirigeable publicitaire ================= */
  var SLOGANS = ['GARAGE RIBAUD : ON NE POSE PAS DE QUESTIONS', 'BANQUE DE LA LAGUNE : VOTRE ARGENT EST PRESQUE LÀ', 'SOURIEZ, LE COMMISSAIRE VOUS FILME', 'TOMBOLA : GAGNEZ UNE PLACE DE PARKING', 'CE DIRIGEABLE EST À VENDRE — PETIT PRIX', 'PIZZERIA BELLA NÉON : LIVRÉE AVANT 2031'], bal = null;
  (function () {
    var M = new Modele(), A = 128, Bz = 33, B = lin('#d5d2da'), Rg = lin('#c22f62'), VI = lin('#3f2a80'), g = new THREE.SphereGeometry(1, 22, 14), p, k, s; g.rotateZ(PI / 2); g.scale(A, Bz, Bz); p = g.attributes.position; for (k = 0; k < p.count; k++) if (p.getX(k) < 0) { var f = 1 - 0.22 * Math.pow(-p.getX(k) / A, 2); p.setY(k, p.getY(k) * f); p.setZ(k, p.getZ(k) * f); } g.computeVertexNormals(); M.geo(g, null, B, { bas: 0.62 }); var d = M.c; for (k = 0; k < p.count; k++) { var y = p.getY(k) / Bz, x = p.getX(k); if (y < -0.42 || x > 104) { d[k * 3] = Rg[0]; d[k * 3 + 1] = Rg[1]; d[k * 3 + 2] = Rg[2]; } }
    [0, PI / 2, PI, -PI / 2].forEach(function (a) { var c = Math.cos(a), si = Math.sin(a), P2 = [[-72, 22], [-118, 12], [-134, 48], [-104, 50]], q = [], w; for (w = -1; w <= 1; w += 2) { q = P2.map(function (e) { return [e[0], e[1] * c + w * si * 0.9, e[1] * si - w * c * 0.9]; }); var n = [0, w * si, -w * c]; M.brut(q, [n, n, n, n], [UVB, UVB, UVB, UVB], [VI, VI, Rg, Rg], [Z4, Z4, Z4, Z4], w > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]); M.brut(q, [n, n, n, n], [UVB, UVB, UVB, UVB], [VI, VI, Rg, Rg], [Z4, Z4, Z4, Z4], w > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); } });
    M.boite(8, -44, 0, 44, 9, 13, VI, { centre: 1 }); M.boite(9, -42.4, 0, 40, 3.6, 13.4, CHAUD, { centre: 1, emi: 1.8 }); M.boite(4, -37, 0, 24, 8, 6, B, { centre: 1 }); for (s = -1; s <= 1; s += 2) { M.cyl(-22, -34, s * 22, 4, 3, 14, 8, VI, { rz: PI / 2, centre: 1 }); M.tube([-22, -34, s * 20], [-20, -26, s * 12], 1, 1, 4, B); } M.boule(0, -50, 0, 1.6, 1.6, 1.6, 6, 4, lin('#ff2418'), { code: 2, emi: 5 });
    var c2 = toile(2048, 128), tx = new THREE.CanvasTexture(c2); tx.encoding = THREE.sRGBEncoding; tx.wrapS = THREE.RepeatWrapping; tx.repeat.x = 0.42;
    var pn = new THREE.BufferGeometry(), po = [], uv = [], ix = [], i, j; for (s = -1; s <= 1; s += 2) for (i = 0; i <= 14; i++) for (j = 0; j <= 3; j++) { var xx = -72 + i * 10.6, h = -0.16 + j / 3 * 0.66, r = Bz * Math.sqrt(1 - xx * xx / A / A) * (xx < 0 ? 1 - 0.22 * xx * xx / A / A : 1) + 0.9; po.push(xx, Math.sin(h) * r, s * Math.cos(h) * r); uv.push(s > 0 ? i / 14 : 1 - i / 14, j / 3); if (i && j) { var b0 = (s > 0 ? 60 : 0) + (i - 1) * 4 + j - 1; if (s > 0) ix.push(b0, b0 + 4, b0 + 5, b0, b0 + 5, b0 + 1); else ix.push(b0, b0 + 5, b0 + 4, b0, b0 + 1, b0 + 5); } } pn.setAttribute('position', new THREE.Float32BufferAttribute(po, 3)); pn.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pn.setIndex(ix);
    bal = { g: new THREE.Group(), c: c2, tx: tx, n: 0, a: 2.1, corps: new THREE.Mesh(M.fin(), MFIXE), ecran: new THREE.Mesh(pn, new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })), dep: 0 }; bal.g.name = 'dirigeable'; bal.g.add(bal.corps, bal.ecran); scene.add(bal.g);
  })();
  function ecrire() { var g = bal.c.getContext('2d'), s = SLOGANS[bal.n++ % SLOGANS.length], i; g.fillStyle = '#0c0a1c'; g.fillRect(0, 0, 2048, 128); g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '900 76px Bungee, "Arial Black", Arial, sans-serif'; g.fillStyle = ['#ffd23f', '#5ef0ff', '#ff7ab8', '#a8ff6a'][bal.n % 4]; g.fillText(s, 30, 68, 1960); g.fillStyle = 'rgba(12,10,28,.38)'; for (i = 0; i < 128; i += 6) g.fillRect(0, i, 2048, 1.6); for (i = 0; i < 2048; i += 6) g.fillRect(i, 0, 1.6, 128); bal.tx.needsUpdate = true; }
  yield; ecrire();
  function majBallon(dt) {
    bal.a += dt * 0.018; var r = 1020, c = TAILLE / 2, x = c + Math.cos(bal.a) * r, y = c + Math.sin(bal.a) * r * 0.9; bal.g.position.set(x, 610 + Math.sin(bal.a * 5) * 24, y); bal.g.rotation.set(0, -(bal.a + PI / 2), Math.sin(U.uT.value * 0.3) * 0.025);
    bal.dep += dt * 0.055; if (bal.dep >= 1) { bal.dep -= 1; ecrire(); } bal.tx.offset.x = bal.dep; var l = 0.55 + 0.45 * U.uNuit.value; bal.ecran.material.color.setRGB(l + 0.35, l + 0.35, l + 0.35);
  }

  /* ================= objets renversables ================= */
  var CR = 64, NR = Math.ceil(TAILLE / CR), tete0 = new Int32Array(NR * NR).fill(-1), actifs = [], ORI = new Float32Array(renv.length * 16), axe = new THREE.Vector3();
  renv.forEach(function (r, i) { var c = Math.floor(r.y / CR) * NR + Math.floor(r.x / CR); r.suiv = tete0[c]; tete0[c] = i; ORI.set(r.it.m, i * 16); r.i = i; r.it.m = null; r.dx = 0; r.dy = 0; });
  function effets() { var e = ctx.partie('effets'); return e && e.particule ? e : null; }
  var PA = { x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, vie: 0, taille: 0, col: '#fff', type: '' };
  function eclats(r, n, col, typ, v) { var e = effets(); if (!e) return; try { for (var i = 0; i < n; i++) e.particule({ x: r.x, y: r.y, h: SOL + entre(1, Math.min(14, r.h)), vx: r.dx * v * entre(0.2, 0.8) + entre(-35, 35), vy: r.dy * v * entre(0.2, 0.8) + entre(-35, 35), vh: entre(25, 90), vie: entre(0.35, 0.9), taille: entre(1, 2.4), col: col, type: typ }); } catch (er) { /* effet facultatif */ } }
  function cacherLien(l, on) { var M = l.t.M, k = l.k * 16; if (!l.sauve) l.sauve = M.slice(k, k + 16); if (on) { M[k] = M[k + 5] = M[k + 10] = 0; M[k + 13] = -900; } else M.set(l.sauve, k); l.t.sale = true; }
  function frapper(r, dx, dy, v) {
    if (r.etat) return; r.etat = 1; r.dx = dx; r.dy = dy; r.t = 0; r.ang = 0.02; r.px = r.x; r.py = r.y; r.ph = 0; r.repos = false; v = Math.min(v, 420); r.sol = ORI[r.i * 16 + 13];
    if (r.genre === 'mat') { r.va = 0.9 + v * 0.0085; r.vit = v * 0.1; } else { var k = r.genre === 'cone' ? 0.95 : r.genre === 'borne' ? 0.5 : 0.75; r.vit = v * k * entre(0.8, 1.1); r.vh = 26 + v * 0.2 * entre(0.7, 1.3); r.va = 3 + v * 0.028; }
    if (r.liens) for (var i = 0; i < r.liens.length; i++) cacherLien(r.liens[i], true); actifs.push(r);
    if (r.genre === 'borne') { ouvrirJet(r.x, r.y); eclats(r, 10, '#9fd4ff', 'goutte', v); } else if (r.genre === 'mat') { eclats(r, 12, '#ffd27a', 'etincelle', v); var e = ctx.partie('effets'); if (e && e.eclat && r.liens && r.liens.length > 1) try { e.eclat(r.x, r.y, 40, '#ffe2a0', 0.6); } catch (er) { /* facultatif */ } } else eclats(r, 6, '#a89f90', 'poussiere', v);
  }
  function testerVoitures(st) {
    var l = st.rt && st.rt.cars, i, j, gx, gy; if (!l) return;
    for (i = 0; i < l.length; i++) {
      var c = l[i], v = Math.sqrt(c.v * c.v + (c.vs || 0) * (c.vs || 0)); if (!(v > 60) || c.drv === 'npc') continue; var C = V.CARS[c.type] || V.CARS.berline; if (C.boat) continue;
      var fx = Math.cos(c.a), fy = Math.sin(c.a), wx = (fx * c.v - fy * (c.vs || 0)) / v, wy = (fy * c.v + fx * (c.vs || 0)) / v, x0 = Math.max(0, Math.floor((c.x - 42) / CR)), x1 = Math.min(NR - 1, Math.floor((c.x + 42) / CR)), y0 = Math.max(0, Math.floor((c.y - 42) / CR)), y1 = Math.min(NR - 1, Math.floor((c.y + 42) / CR));
      for (gy = y0; gy <= y1; gy++) for (gx = x0; gx <= x1; gx++) for (j = tete0[gy * NR + gx]; j >= 0; j = renv[j].suiv) { var r = renv[j]; if (r.etat) continue; var dx = r.x - c.x, dy = r.y - c.y, av = dx * fx + dy * fy, la = -dx * fy + dy * fx; if (Math.abs(av) > C.len / 2 + r.r + 2 || Math.abs(la) > C.wid / 2 + r.r) continue; var ex = wx * 1.2 - fy * la * 0.03, ey = wy * 1.2 + fx * la * 0.03, n = Math.hypot(ex, ey) || 1; frapper(r, ex / n, ey / n, v); }
    }
  }
  function souffle(x, y, ray) { for (var i = 0; i < renv.length; i++) { var r = renv[i], dx = r.x - x, dy = r.y - y, d = Math.sqrt(dx * dx + dy * dy); if (!r.etat && d < ray) frapper(r, dx / (d || 1), dy / (d || 1), 260 * (1.2 - d / ray)); } }
  function majRenverses(dt) {
    var i, r, k; for (i = actifs.length - 1; i >= 0; i--) {
      r = actifs[i]; r.t += dt; k = r.i * 16;
      if (r.t > 40) { var e = ctx.camera.matrixWorld.elements, dx = r.x - e[12], dy = r.y - e[14], d = Math.sqrt(dx * dx + dy * dy); if (d > 1100 || (d > 130 && dx * -e[8] + dy * -e[10] < 0)) { r.it.t.M.set(ORI.subarray(k, k + 16), r.it.k * 16); r.it.t.sale = true; if (r.liens) for (var j = 0; j < r.liens.length; j++) cacherLien(r.liens[j], false); r.etat = 0; actifs.splice(i, 1); continue; } }
      if (r.repos) continue; var hc = 0;
      if (r.genre === 'mat') { r.va += Math.sin(r.ang) * 5.5 * dt; r.ang += r.va * dt; if (r.ang > PI / 2 - 0.03) { r.ang = PI / 2 - 0.03; if (r.va > 0.6) { r.va *= -0.22; if (r.t < 3) eclats(r, 4, '#ffd27a', 'etincelle', 60); } else r.repos = true; } r.px += r.dx * r.vit * dt; r.py += r.dy * r.vit * dt; r.vit *= Math.max(0, 1 - dt * 3); }
      else {
        r.vh -= 190 * dt; r.ph += r.vh * dt; r.px += r.dx * r.vit * dt; r.py += r.dy * r.vit * dt; r.ang += r.va * dt; hc = r.h / 2; var auSol = -hc + Math.min(hc, r.r * 1.1) * Math.abs(Math.sin(r.ang)) + hc * Math.abs(Math.cos(r.ang));
        if (ctx.hauteurTuile(r.px, r.py) > r.ph + 4) { r.px -= r.dx * r.vit * dt * 2; r.py -= r.dy * r.vit * dt * 2; r.vit *= -0.35; }
        if (r.ph < auSol) { r.ph = auSol; if (r.vh < -30) { r.vh *= -0.38; r.vit *= 0.62; r.va *= 0.6; } else { r.vh = 0; r.vit *= Math.max(0, 1 - dt * 4); var but = PI / 2 * Math.max(1, Math.round(r.ang / (PI / 2))); if (Math.round(but / (PI / 2)) % 2 === 0) but += PI / 2; r.va = 0; r.ang += (but - r.ang) * Math.min(1, dt * 7); if (r.vit * r.vit < 4 && Math.abs(but - r.ang) < 0.02) r.repos = true; } }
      }
      m4b.fromArray(ORI, k); m4b.elements[12] = 0; m4b.elements[13] = -hc; m4b.elements[14] = 0; m4.makeRotationAxis(axe.set(r.dy, 0, -r.dx), r.ang).multiply(m4b); m4.elements[12] += r.px; m4.elements[13] += r.sol + hc + r.ph; m4.elements[14] += r.py; m4.toArray(r.it.t.M, r.it.k * 16); r.it.t.sale = true;
    }
    for (i = 0; i < MJ; i++) if (jets[i].t > 0) { jets[i].t -= dt; if (jets[i].t <= 0) reglerJet(i, 0, -9999, false); }
  }

  /* ================= vie du quartier : chiens, chats, parapluies, colis, étals du marché =================
   * Trois lots seulement. Chaque lot contient plusieurs modèles ; l'exemplaire dit lequel il montre (aVie.y), les autres se replient.
   * Tout est déduit de la simulation : passant.acc et passant.geste, BetonRue.scenes(jour, horloge). */
  var iBete, iObjet, iEtal = null, nBe = 0, nOb = 0, MAXB = 40, MAXO = 72;
  function lot(M, n, nom) {
    var g = M.fin(), vie = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), m = new THREE.MeshLambertMaterial({ map: tObjet, vertexColors: true }), p = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), me;
    vie.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aVie', vie);
    function choisir(sh, couleur) { // aVie : x phase, y modèle, z amplitude de la marche, w battement de queue
      unis(sh); sh.vertexShader = 'attribute vec4 aX, aVie; uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>', 'if (abs(aX.y - aVie.y) > .5) transformed *= 0.;',
        'if (aX.w > 2.5) { float d = length(position.xz) * .3; transformed.z += sin(uT * aVie.w + aVie.x) * d; }',
        'else if (aX.w > .5) { float h = max(0., uv2h() - position.y); transformed.x += sin(aVie.x + (aX.w - 1.) * 3.14159) * aVie.z * h; transformed.y += max(0., cos(aVie.x + (aX.w - 1.) * 3.14159)) * aVie.z * h * .3; }'
      ].join('\n')).replace('void main() {', 'float uv2h() { return aX.y < 1.5 ? 5. : 3.; }\nvoid main() {');
      if (couleur) sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', 'vColor = color;\n#ifdef USE_INSTANCING_COLOR\nvColor *= mix(vec3(1.), instanceColor, aX.z);\n#endif');
    }
    m.onBeforeCompile = function (sh) { choisir(sh, true); }; p.onBeforeCompile = function (sh) { choisir(sh, false); };
    m.customProgramCacheKey = function () { return 'mobilier-lot'; }; p.customProgramCacheKey = function () { return 'mobilier-lot-ombre'; };
    me = instances(g, n, m, 2); me.customDepthMaterial = p; me.receiveShadow = false; me.name = 'mobilier-' + nom; me.count = 0; me.visible = false; me.userData.vie = vie; return me;
  }
  (function () {
    var M = new Modele(), T1 = { t: 1, code: 1 }, T2 = { t: 1, code: 2 }, T3 = { t: 1, code: 3 }, T4 = { t: 1, code: 4 }, G = [0.9, 0.9, 0.9], C = [1, 1, 1], S = [0.72, 0.72, 0.72], NZ = lin('#17141a'), s, k;
    function o(b, v) { return { t: b.t, code: b.code, v: v }; } function n(b) { return { code: b.code }; }
    /* Bêtes en volumes anatomiques : cage thoracique profonde, ventre relevé, pattes à articulations, museau effilé. Pattes : T.v = 1 ou 2 (pas opposés) ; queue : 3. */
    var CL = lin('#8e2f34'), OEC = lin('#8a9440'), MU = [1, 0.95, 0.9];
    function patte(b, v, z, pts, col, rp) { for (var q = 0; q + 1 < pts.length; q++) { M.tube([pts[q][0], pts[q][1], z], [pts[q + 1][0], pts[q + 1][1], z], pts[q][2], pts[q + 1][2], 6, col, v ? o(b, v) : b); if (q) M.boule(pts[q][0], pts[q][1], z, pts[q][2] * 1.02, pts[q][2] * 1.02, pts[q][2] * 1.02, 6, 3, col, v ? o(b, v) : b); } var e = pts[pts.length - 1]; M.boule(e[0] + rp * 0.4, rp * 0.62, z, rp, rp * 0.62, rp * 0.7, 6, 3, col, v ? o(b, v) : b); }
    function tete(b, x, y, k, chat) { // crâne, museau, truffe, yeux, oreilles
      if (chat) { M.boule(x, y, 0, 1.02, 0.92, 0.95, 8, 5, C, b); M.boule(x + 0.85, y - 0.3, 0, 0.42, 0.36, 0.5, 7, 4, MU, b); M.boule(x + 1.22, y - 0.16, 0, 0.1, 0.09, 0.13, 5, 3, lin('#7a4a48'), n(b)); }
      else { M.boule(x, y, 0, 1.4, 1.15, 1.06, 8, 5, C, b); M.tube([x + 0.6, y - 0.28, 0], [x + 2.5, y - 0.66, 0], 0.82, 0.5, 9, S, b); M.boule(x + 2.5, y - 0.66, 0, 0.44, 0.5, 0.48, 7, 4, S, b); M.boule(x + 2.84, y - 0.42, 0, 0.27, 0.24, 0.3, 6, 3, NZ, n(b)); }
      for (var q = -1; q <= 1; q += 2) {
        if (chat) { M.cyl(x - 0.1, y + 0.6, q * 0.58, 0.42, 0.04, 0.86, 5, S, b); M.boule(x + 0.84, y + 0.14, q * 0.4, 0.13, 0.15, 0.14, 5, 3, OEC, n(b)); M.boule(x + 0.94, y + 0.14, q * 0.42, 0.06, 0.12, 0.05, 4, 3, NZ, n(b)); }
        else { M.boule(x - 0.45, y - 0.3, q * 1.02, 0.56, 1.02, 0.22, 8, 5, S, b); M.boule(x + 1.05, y + 0.26, q * 0.6, 0.18, 0.19, 0.16, 5, 3, NZ, n(b)); }
      }
    }
    // 1 : chien debout
    M.boule(1.8, 6.1, 0, 2.2, 2.05, 1.5, 8, 5, C, T1); M.boule(-0.7, 6.35, 0, 3, 1.55, 1.28, 8, 5, C, T1); M.boule(-2.8, 6.45, 0, 1.6, 1.55, 1.3, 8, 5, C, T1); M.tube([2.4, 6.7, 0], [4.7, 9.4, 0], 1.45, 0.92, 8, C, T1); M.tube([3.45, 7.93, 0], [3.8, 8.34, 0], 1.29, 1.2, 8, CL, n(T1)); tete(T1, 5.1, 9.7, 1, false);
    for (s = -1; s <= 1; s += 2) { patte(T1, s > 0 ? 1 : 2, s * 0.92, [[2.2, 5.8, 0.8], [2.35, 3, 0.44], [2.3, 0.5, 0.33]], C, 0.62); M.boule(-2.65, 5.5, s * 0.86, 1.3, 1.85, 0.72, 7, 5, C, o(T1, s > 0 ? 2 : 1)); patte(T1, s > 0 ? 2 : 1, s * 0.95, [[-2.4, 4.9, 0.8], [-2.1, 3.6, 0.54], [-3.2, 2.1, 0.36], [-3, 0.5, 0.33]], C, 0.62); }
    M.tube([-4, 6.9, 0], [-5.5, 7.9, 0], 0.42, 0.32, 5, C, o(T1, 3)); M.tube([-5.5, 7.9, 0], [-6.5, 9.6, 0], 0.32, 0.12, 5, S, o(T1, 3));
    // 2 : chat debout
    M.boule(1.1, 3.7, 0, 1.6, 1.12, 0.95, 8, 5, C, T2); M.boule(-1.1, 3.75, 0, 1.9, 1.15, 0.95, 8, 5, G, T2); M.tube([1.7, 4.1, 0], [2.8, 5, 0], 0.86, 0.66, 9, C, T2); tete(T2, 3.05, 5.25, 1, true);
    for (s = -1; s <= 1; s += 2) { patte(T2, s > 0 ? 1 : 2, s * 0.5, [[1.7, 3.5, 0.46], [1.8, 1.8, 0.28], [1.75, 0.3, 0.22]], C, 0.36); M.boule(-1.8, 3.2, s * 0.56, 0.86, 1.15, 0.46, 8, 5, C, o(T2, s > 0 ? 2 : 1)); patte(T2, s > 0 ? 2 : 1, s * 0.55, [[-1.6, 2.9, 0.5], [-1.4, 2.2, 0.36], [-2.15, 1.3, 0.24], [-2, 0.3, 0.22]], C, 0.36); }
    M.tube([-2.7, 4.2, 0], [-4, 5.2, 0], 0.3, 0.27, 5, S, o(T2, 3)); M.tube([-4, 5.2, 0], [-4.5, 7.4, 0], 0.27, 0.16, 5, S, o(T2, 3));
    // 3 : chat assis
    M.boule(-0.7, 1.45, 0, 1.7, 1.45, 1.3, 8, 5, G, T3); M.tube([-0.7, 1.5, 0], [0.75, 4.1, 0], 1.24, 0.78, 8, C, T3); M.boule(0.75, 4, 0, 0.82, 0.8, 0.76, 7, 5, C, T3); tete(T3, 1.05, 5.05, 1, true);
    for (s = -1; s <= 1; s += 2) { patte(T3, 0, s * 0.4, [[0.7, 3.3, 0.44], [1.05, 1.6, 0.28], [1.05, 0.3, 0.22]], C, 0.36); M.boule(-0.4, 1.1, s * 0.98, 1.15, 1.05, 0.5, 7, 5, S, T3); M.boule(0.7, 0.24, s * 1, 0.62, 0.24, 0.28, 7, 4, S, T3); }
    M.tube([-2, 0.45, 0], [-3.6, 0.35, 0.8], 0.3, 0.27, 5, S, o(T3, 3)); M.tube([-3.6, 0.35, 0.8], [-3.7, 0.35, 2.4], 0.27, 0.16, 5, S, o(T3, 3));
    // 4 : chien assis
    M.boule(-1.7, 2, 0, 2.1, 1.95, 1.7, 8, 5, G, T4); M.tube([-1.5, 2.2, 0], [1, 6, 0], 1.75, 1.42, 8, C, T4); M.boule(1, 5.8, 0, 1.5, 1.6, 1.42, 8, 5, C, T4); M.tube([1, 6.3, 0], [2, 8.8, 0], 1.35, 0.92, 8, C, T4); M.tube([1.42, 7.35, 0], [1.6, 7.8, 0], 1.24, 1.15, 8, CL, n(T4)); tete(T4, 2.35, 9.1, 1, false);
    for (s = -1; s <= 1; s += 2) { patte(T4, 0, s * 0.85, [[1.1, 5.2, 0.76], [1.75, 2.8, 0.45], [1.7, 0.5, 0.34]], C, 0.62); M.boule(-1.1, 1.75, s * 1.35, 1.75, 1.6, 0.75, 7, 5, S, T4); M.boule(0.5, 0.4, s * 1.5, 1.05, 0.4, 0.46, 8, 4, S, T4); }
    M.tube([-3.5, 0.8, 0], [-5.2, 0.5, 0], 0.42, 0.3, 5, C, o(T4, 3)); M.tube([-5.2, 0.5, 0], [-6.8, 0.8, 0], 0.3, 0.12, 5, S, o(T4, 3));
    iBete = lot(M, MAXB, 'betes');

    M = new Modele(); // accessoires, dans le repère du passant (+X devant lui, sol à 0)
    var P1 = { t: 1, code: 11 }, g = new THREE.CylinderGeometry(0.3, 8.6, 3.6, 8, 1, true); M.geo(g, mat(0.6, 22.6, 1.4), C, { t: 1, code: 11, bas: 0.8 }); M.geo(new THREE.CylinderGeometry(0.3, 8.5, 3.4, 8, 1, true).scale(-1, 1, 1), mat(0.6, 22.5, 1.4), [0.4, 0.4, 0.4], P1); M.tube([1.6, 10.5, 2.4], [0.6, 25.4, 1.4], 0.22, 0.22, 5, NOIR, { code: 11 });
    var D2 = { code: 12 }; M.boite(4.7, 8.6, 0, 4.4, 4.8, 5.8, lin('#b98a55'), { code: 12, bas: 0.8 }); M.boite(4.7, 8.7, 0, 4.5, 4.8, 1, lin('#e2cfa4'), D2); M.boite(6.95, 11.2, 1.6, 0.1, 1.2, 1.4, lin('#c8323a'), D2);
    M.boule(-0.6, 5.2, 4.4, 2.3, 3, 2.3, 7, 5, lin('#23262e'), { code: 13, bas: 0.7 }); M.cyl(-0.6, 7.6, 4.4, 1, 0.4, 1.6, 5, lin('#3a3f4c'), { code: 13 });
    M.boite(0.4, 3.6, 3.7, 3.6, 3.8, 1.9, C, { t: 1, code: 14, bas: 0.75 }); M.tube([-0.8, 7.2, 3.7], [0.4, 9, 3.5], 0.15, 0.15, 3, NOIR, { code: 14 }); M.tube([1.6, 7.2, 3.7], [0.4, 9, 3.5], 0.15, 0.15, 3, NOIR, { code: 14 }); M.tube([-0.6, 6, 3.7], [-1.8, 11, 3.9], 0.35, 0.25, 5, lin('#e8efd8'), { code: 14 }); M.boule(-2, 11.6, 3.9, 0.8, 1.2, 0.6, 5, 4, lin('#4f8f3a'), { code: 14 }); M.tube([1.2, 6, 3.7], [1.8, 9.6, 3.9], 0.45, 0.35, 5, lin('#d9a257'), { code: 14 });
    M.cyl(0, 0.2, 0, 3.6, 3.6, 0.4, 10, lin('#2a2420'), { code: 15 }); M.cyl(0, 0.4, 0, 2.1, 2.4, 2.6, 10, lin('#2a2420'), { code: 15, ouvert: true }); M.cyl(0, 2.2, 0, 2.2, 2.2, 0.3, 10, lin('#d9a520'), { code: 15 });
    M.boite(0, 0, 0, 5, 9.5, 8, lin('#24262e'), { code: 16, bas: 0.8 }); M.geo(new THREE.CylinderGeometry(3, 3, 0.4, 12), mat(2.5, 4.4, 0, 0, 0, PI / 2), lin('#5a5f6c'), { code: 16 }); M.boite(2.5, 8.1, 0, 0.3, 0.9, 6.6, lin('#d9a520'), { code: 16 }); M.boite(2.7, 8.3, 2.2, 0.3, 0.5, 0.5, lin('#ff3020'), { code: 16, emi: 0 });
    M.cyl(4.2, 6.6, 0, 2.9, 2.9, 3.4, 12, C, { t: 1, code: 17 }); M.cyl(4.2, 10, 0, 3, 3, 0.35, 12, lin('#e8e2d2'), { code: 17 }); for (k = 0; k < 3; k++) M.tube([4.2, 6.8, 0], [4.2 + Math.cos(k * 2.09) * 3, 0, Math.sin(k * 2.09) * 3], 0.25, 0.25, 4, lin('#8a8f9a'), { code: 17 });
    M.boite(0.5, -0.07, 0, 1, 0.14, 0.14, lin('#8a2430'), { code: 18 });
    M.boite(5.4, 14.1, 1.7, 0.25, 1.5, 2.7, lin('#1a1c24'), { code: 19 }); M.boite(5.22, 14.25, 1.7, 0.1, 1.2, 2.3, lin('#8fd8ff'), { code: 19 });
    iObjet = lot(M, MAXO, 'accessoires');

    if (LX.marches.length) { // étal : devant vers +X
      M = new Modele(); var B2 = lin('#a9804f'), FR = ['#c8341f', '#d98a14', '#6a9a2c', '#d8b81c', '#7a2f5c', '#c9562a'].map(lin); M.boite(0, 0, 0, 8, 7.6, 30, B2, { bas: 0.6 }); M.boite(4.3, 1.4, 0, 0.5, 5.4, 29, C, { t: 1 }); M.boite(0, 7.6, 0, 9.4, 0.7, 31, fois(B2, 1.15));
      for (k = 0; k < 6; k++) { var z = -12.4 + k * 5; M.boite(0.6, 8.3, z, 7, 1.7, 4.6, fois(B2, 0.8), { rz: -0.12 }); for (s = 0; s < 4; s++) M.boule(-1 + (s % 2) * 3.2, 10.2 - (s % 2) * 0.35, z - 1.1 + Math.floor(s / 2) * 2.2, 1.45, 1.15, 1.2, 5, 4, fois(FR[k], 0.85 + (s % 3) * 0.12)); }
      for (s = -1; s <= 1; s += 2) { M.boite(4.6, 0, s * 15, 0.7, 19, 0.7, lin('#d8d2c4')); M.boite(-4.6, 0, s * 15, 0.7, 23, 0.7, lin('#d8d2c4')); }
      for (k = 0; k < 8; k++) { var bl = k % 2 ? lin('#e4dfd2') : C, ob = k % 2 ? {} : { t: 1 }; M.boite(0.4, 21, -14 + k * 4, 12.4, 0.5, 4, bl, { t: ob.t, rz: -0.38, centre: 1 }); M.boite(6.3, 16.9, -14 + k * 4, 0.35, 1.9, 4, bl, ob); }
      M.boite(-3.4, 12, -9, 0.6, 4, 7, lin('#22403a')); iEtal = instances(M.fin(), 6, null, 1); iEtal.name = 'mobilier-etal'; iEtal.visible = false;
      ['#b8323a', '#2f7a56', '#c98a1e', '#2f6ea5', '#8a4fa3', '#c2551e'].forEach(function (c, i) { c = lin(c); iEtal.instanceColor.setXYZ(i, c[0], c[1], c[2]); });
    }
  })();
  function exemplaire(me, i, code, x, h, y, a, s, col, ph, amp, queue, sx) {
    qt.setFromAxisAngle(HAUTY, -a); m4.compose(v3.set(x, h, y), qt, ech.set(sx || s, s, s)); m4.toArray(me.instanceMatrix.array, i * 16); me.instanceColor.setXYZ(i, col[0], col[1], col[2]); me.userData.vie.setXYZW(i, ph || 0, code, amp || 0, queue || 0);
  }
  function bete(code, x, h, y, a, s, col, ph, amp, queue) { if (nBe < MAXB) exemplaire(iBete, nBe++, code, x, h, y, a, s, col, ph, amp, queue); }
  function objet(code, x, h, y, a, col, sx) { if (nOb < MAXO) exemplaire(iObjet, nOb++, code, x, h, y, a, 1, col || BLANC, 0, 0, 0, sx); }
  function envoyerLot(me, n) { me.count = n; me.visible = n > 0; if (!n) return; me.instanceMatrix.updateRange.count = n * 16; me.instanceMatrix.needsUpdate = me.instanceColor.needsUpdate = me.userData.vie.needsUpdate = true; }

  var POILS = [lin('#8a5a30'), lin('#2c2622'), lin('#c9a878'), lin('#a89c90'), lin('#7a3f22'), lin('#d0c4b0')], PELAGES = [lin('#b8682a'), lin('#26242a'), lin('#8c8a90'), lin('#cfc4b4'), lin('#6e5a48')], PARA = [lin('#a8242e'), lin('#1f3f7a'), lin('#20222a'), lin('#c98a1e'), lin('#2f7a56'), lin('#7a3a8a')], CABAS = [lin('#2f7a56'), lin('#b8743a'), lin('#a8324a')];
  var chiens = {}, chats = [], errants = [], sceneT = 0, scenes = [], chatToit = null, tick = 0, etalK = 0, etalM = null, etalT = [0, 0, 0, 0, 0, 0], etalV = -1;
  (function () { // chats de gouttière au pied des façades, deux chiens libres dans le parc
    for (var i = 0; i < 240 && chats.length < 34; i++) { var bx = Math.floor(alea() * NB), by = Math.floor(alea() * NB), c = Math.floor(alea() * 4), s = entre(40, 340), D = V.genre(V.districtAt((bx * P + 7) * T, (by * P + 7) * T)); if (D === 'villas' && alea() < 0.6 || bx === 3 && by === 3 || tuile((bx * P + 7) * T, (by * P + 7) * T) === V.WATER || !reserver(bx, by, c, s, 4, 1)) continue; var q = pt(bx, by, c, s, 28); chats.push({ x: q.x, y: q.y, bx: bx, by: by, c: c, s: s, s0: s, a: q.a, a0: q.a, col: PELAGES[chats.length % 5], t: entre(2, 9), v: 0, ph: 0, dir: 1 }); }
    var pc = (3 * P + 8) * T; for (i = 0; i < 2; i++) errants.push({ x: pc + 60, y: pc + (i ? 90 : -80), tx: pc + 60, ty: pc, a: 0, t: 2 + i * 3, v: 0, ph: 0, col: POILS[i * 3], cx: pc, cy: pc });
  })();
  function approche(o, cap, k) { o.a += V.angDiff(cap, o.a) * Math.min(1, k); }
  function hauteurToit(x, y) { // une seule fois par scène : hauteur exacte du toit, mesurée sur l'image
    var r = new THREE.Raycaster(new THREE.Vector3(x, 400, y), new THREE.Vector3(0, -1, 0)), l = [], b = 0; scene.traverse(function (m) { if (m.isMesh && !m.isInstancedMesh && m.visible && m.material && !m.material.transparent && m.geometry.attributes.position && !/dirigeable|ciel/.test(m.name + (m.parent && m.parent.name))) l.push(m); });
    try { r.intersectObjects(l, false).some(function (t) { if (t.point.y < 160 && t.point.y > b) b = t.point.y; return b > 0; }); } catch (e) { b = 0; } return b > SOL + 4 ? b : ctx.hauteurTuile(x, y);
  }
  function majQuartier(vue, dt) {
    var st = vue.st, i, p, q; nBe = nOb = 0; if (!st || !st.rt || vue.demo || (st.rt.inside && vue.usine)) { envoyerLot(iBete, 0); envoyerLot(iObjet, 0); if (iEtal) iEtal.visible = false; return; }
    var e = ctx.camera.matrixWorld.elements, cx = e[12], cy = e[14], pluie = vue.meteo && vue.meteo.rain > 0.15, L = st.rt.peds, moi = vue, enVoiture = st.player.car; tick++;
    /* passants : ce qu'ils portent, et leur chien */
    for (i = 0; i < L.length; i++) {
      p = L[i]; var dx = p.x - cx, dy = p.y - cy, dd = dx * dx + dy * dy; if (dd > 360000 || !(p.acc || p.geste === 'tambour') || p.mode === 'ko' && p.acc !== 'chien') continue; var a = p.a || 0, h = ctx.solY(p.x, p.y), ca = Math.cos(a), sa = Math.sin(a);
      if (p.geste === 'tambour') objet(17, p.x, h, p.y, a, PARA[p.id % 6]);
      if (p.acc === 'parapluie') objet(11, p.x, h, p.y, a, PARA[(p.id * 7) % 6]); else if (p.acc === 'colis') objet(12, p.x, h + Math.abs(Math.sin(U.uT.value * 7)) * 0.3, p.y, a); else if (p.acc === 'sac') objet(13, p.x, h, p.y, a); else if (p.acc === 'cabas') objet(14, p.x, h, p.y, a, CABAS[p.id % 3]); else if (p.acc === 'telephone') { if (p.geste) objet(19, p.x, h, p.y, a); }
      else if (p.acc === 'chien') {
        q = chiens[p.id]; if (!q) q = chiens[p.id] = { x: p.x + sa * 8, y: p.y - ca * 8, a: a, v: 0, ph: 0, att: 0, col: POILS[p.id % 6], s: 0.6 + (p.id * 13 % 5) * 0.07, w: p.id % 7 };
        q.vu = tick; var gx = p.x + ca * (9 + Math.sin(U.uT.value * 0.7 + q.w) * 4) - sa * 6.5 - q.x, gy = p.y + sa * (9 + Math.sin(U.uT.value * 0.7 + q.w) * 4) + ca * 6.5 - q.y, gl = Math.sqrt(gx * gx + gy * gy), pas = 0;
        if (gl > 90) { q.x += gx; q.y += gy; } else if (gl > (q.att > 0.6 ? 7 : 2)) { pas = Math.min(gl, Math.max(24, gl * 3.2) * dt); q.x += gx / gl * pas; q.y += gy / gl * pas; approche(q, Math.atan2(gy, gx), dt * 8); q.att = 0; } else { q.att += dt; }
        q.v += ((dt > 0 ? pas / dt : 0) - q.v) * Math.min(1, dt * 10); q.ph += q.v * dt * 0.62; var assis = q.att > 1.4; bete(assis ? 4 : 1, q.x, ctx.solY(q.x, q.y), q.y, q.a, q.s, q.col, q.ph, Math.min(0.55, q.v * 0.014), assis ? 5 : 11);
        if (p.mode !== 'ko' && p.mode !== 'flee') { var mx = p.x - sa * 2.6, my = p.y + ca * 2.6, co = 3 * q.s, kx = q.x + Math.cos(q.a) * co, ky = q.y + Math.sin(q.a) * co, lx = kx - mx, ly = ky - my, lh = 7.2 * q.s - 9.2, ll = Math.sqrt(lx * lx + ly * ly + lh * lh); if (ll < 34 && nOb < MAXO) { m4.compose(v3.set(mx, h + 9.2, my), qt.setFromUnitVectors(axe.set(1, 0, 0), v3b.set(lx / ll, lh / ll, ly / ll)), ech.set(ll, 1, 1)); m4.toArray(iObjet.instanceMatrix.array, nOb * 16); iObjet.instanceColor.setXYZ(nOb, 1, 1, 1); iObjet.userData.vie.setXYZW(nOb++, 0, 18, 0, 0); } }
      }
    }
    if (tick % 240 === 0) for (i in chiens) if (tick - chiens[i].vu > 200) delete chiens[i];
    /* chats de rue : assis, en balade, ou qui filent dès qu'on approche */
    if (!pluie) for (i = 0; i < chats.length; i++) {
      q = chats[i]; dx = q.x - cx; dy = q.y - cy; if (dx * dx + dy * dy > 176400) continue; q.t -= dt; var jx = q.x - moi.x, jy = q.y - moi.y, jd = Math.sqrt(jx * jx + jy * jy);
      if (jd < (enVoiture ? 70 : 34) && st.player.moving !== 0 && q.v < 80) { q.v = 105; q.t = entre(1, 1.8); q.dir = (q.c % 2 ? jy : jx) > 0 ? 1 : -1; } else if (q.t < 0) { if (q.v) { q.v = 0; q.t = entre(5, 16); } else { q.v = 17; q.t = entre(2, 5); q.dir = q.s > q.s0 ? -1 : 1; } }
      if (q.v) { var ns = q.s + q.dir * q.v * dt; if (ns < 34 || ns > LG - 34) q.dir = -q.dir; else q.s = ns; var z = pt(q.bx, q.by, q.c, q.s, 28); q.x = z.x; q.y = z.y; q.ph += q.v * dt * 0.8; approche(q, q.c % 2 ? q.dir * PI / 2 : q.dir > 0 ? 0 : PI, dt * 14); } else approche(q, q.a0, dt * 5);
      bete(q.v ? 2 : 3, q.x, SOL + (q.v > 60 ? Math.abs(Math.sin(q.ph * 0.5)) * 1.6 : 0), q.y, q.a, 0.92, q.col, q.ph, q.v ? Math.min(0.6, 0.25 + q.v * 0.006) : 0, q.v ? 3 : 2);
    }
    /* chiens libres du parc : courses et pauses */
    for (i = 0; i < errants.length; i++) {
      q = errants[i]; dx = q.x - cx; dy = q.y - cy; if (dx * dx + dy * dy > 360000 || pluie) continue; q.t -= dt; var ex = q.tx - q.x, ey = q.ty - q.y, el = Math.sqrt(ex * ex + ey * ey), va = 0;
      if (q.t < 0) { q.t = entre(2.5, 6); if (el < 12) { var an = alea() * 6.28, r = entre(66, 138); q.tx = q.cx + Math.cos(an) * r; q.ty = q.cy + Math.sin(an) * r; } }
      if (el > 5) { va = 82; q.x += ex / el * va * dt; q.y += ey / el * va * dt; var rx = q.x - q.cx, ry = q.y - q.cy, rl = Math.sqrt(rx * rx + ry * ry) || 1; if (rl < 52) { q.x = q.cx + rx / rl * 52; q.y = q.cy + ry / rl * 52; } approche(q, Math.atan2(ey, ex), dt * 7); q.ph += va * dt * 0.42; }
      bete(va || q.t > 3 ? 1 : 4, q.x, SOL + (va ? Math.abs(Math.sin(q.ph * 0.5)) * 2.4 : 0), q.y, q.a, 1, q.col, q.ph, va ? 0.7 : 0, 13);
    }
    /* scènes du moment : chat perché, matériel du concert, étals */
    sceneT -= dt; if (sceneT <= 0 && typeof BetonRue !== 'undefined') { sceneT = 1; scenes = BetonRue.scenes(st.day, st.clock); }
    var marche = null;
    for (i = 0; i < scenes.length; i++) {
      var s = scenes[i], sd = Math.hypot(s.x - cx, s.y - cy); if (s.k === 'marche') marche = s; if (sd > 620 || pluie) continue;
      if (s.k === 'chat') { if (!chatToit || chatToit.id !== s.id) chatToit = { id: s.id, h: hauteurToit(s.cx, s.cy) }; var tq = U.uT.value * 0.06 % 1, bal2 = tq < 0.5; bete(bal2 ? 3 : 2, s.cx + (bal2 ? 0 : Math.sin((tq - 0.5) * 4 * PI) * 5), chatToit.h, s.cy, bal2 ? s.a + PI : Math.cos((tq - 0.5) * 4 * PI) > 0 ? 0 : PI, 1.15, PELAGES[0], U.uT.value * 9, bal2 ? 0 : 0.3, 2.4); }
      if (s.k === 'concert') { var c2 = Math.cos(s.a), s2 = Math.sin(s.a); objet(16, s.x - c2 * 4 - s2 * 25, SOL, s.y - s2 * 4 + c2 * 25, s.a); objet(16, s.x - c2 * 4 + s2 * 25, SOL, s.y - s2 * 4 - c2 * 25, s.a); objet(15, s.x + c2 * 15, SOL, s.y + s2 * 15, s.a); }
    }
    envoyerLot(iBete, nBe); envoyerLot(iObjet, nOb); if (!iEtal) return;
    if (marche) { if (etalM !== marche.etals) { etalM = marche.etals; etalT = [0, 0, 0, 0, 0, 0]; } } etalK = marche ? Math.min(1, etalK + dt * 0.8) : Math.max(0, etalK - dt * 0.8);
    var pres2 = etalM && etalK > 0 && Math.hypot(etalM[2].x - cx, etalM[2].y - cy) < 900, chocs = false; iEtal.visible = !!pres2; if (!pres2) { etalV = -1; return; }
    var C3 = st.rt.cars; for (i = 0; i < C3.length; i++) { p = C3[i]; if (p.drv === 'npc' || Math.abs(p.v) < 50) continue; for (var k = 0; k < 6; k++) { q = etalM[k]; if (!etalT[k] && Math.abs(p.x - q.x) < 26 && Math.abs(p.y - q.y) < 26) { etalT[k] = 0.01; chocs = true; var fr = { x: q.x, y: q.y, h: 14, dx: Math.cos(p.a), dy: Math.sin(p.a) }; eclats(fr, 14, '#d98a14', 'confetti', Math.abs(p.v) * 0.6); eclats(fr, 12, '#c8341f', 'confetti', Math.abs(p.v) * 0.5); eclats(fr, 8, '#a89f90', 'poussiere', 60); } } } // étal renversé : une pluie de fruits
    for (k = 0; k < 6; k++) if (etalT[k] > 0 && etalT[k] < 1) { etalT[k] = Math.min(1, etalT[k] + dt * 3); chocs = true; }
    if (etalV === etalK && !chocs) return; etalV = etalK;
    for (k = 0; k < 6; k++) { q = etalM[k]; var u = etalK * etalK * (3 - 2 * etalK), tb = etalT[k]; eul.set(0, -q.a, -tb * 1.45, 'YXZ'); qt.setFromEuler(eul); m4.compose(v3.set(q.x + Math.cos(q.a) * tb * -6, SOL + tb * 3, q.y + Math.sin(q.a) * tb * -6), qt, ech.set(1, Math.max(0.01, u), 1)); m4.toArray(iEtal.instanceMatrix.array, k * 16); }
    iEtal.instanceMatrix.needsUpdate = true;
  }

  /* ================= à chaque image ================= */
  var nuitAv = -1;
  function maj(vue) {
    var dt = Math.min(0.1, vue.dt || 0), i, n = ctx.nuit != null ? ctx.nuit : vue.lum ? Math.min(1, vue.lum.dark / 0.5) : 0, cam = ctx.camera, t = U.uT.value += dt;
    demo = vue.demo; U.uNuit.value = n; U.uJour.value = 1 - n; U.uFeux.value = (vue.t || 0) % 2400; U.uMouille.value = ctx.humide || 0; if (t > 7200) U.uT.value = 0;
    U.uVent.value += (((vue.orage ? 2.6 : vue.meteo && vue.meteo.rain > 0 ? 1.7 : 1)) - U.uVent.value) * Math.min(1, dt); U.uOeil.value.setFromMatrixPosition(cam.matrixWorld); U.uCible.value.set(vue.x, ctx.cam.h + 14, vue.y, vue.demo || vue.capot ? 0 : 1);
    var bascule = (n > 0.02) !== (nuitAv > 0.02); nuitAv = n; trier(dt, bascule);
    if (dt > 0) { if (vue.st && !vue.demo) testerVoitures(vue.st); majRenverses(dt); } for (i = 0; i < liste.length; i++) if (liste[i].sale) remplir(liste[i]);
    if (roue) { var a = t * 0.075; roue.rot.rotation.z = a; for (i = 0; i < NG; i++) { var b = a + i / NG * 2 * PI, u = Math.cos(b) * RR, h = Math.sin(b) * RR; qt.setFromAxisAngle(HAUTY, PI / 4); qt2.setFromAxisAngle(v3b.set(0, 0, 1), Math.sin(t * 0.9 + i) * 0.05); qt.multiply(qt2); m4.compose(v3.set(roue.x + u * Math.SQRT1_2, HR + h, roue.y - u * Math.SQRT1_2), qt, ech.set(1, 1, 1)); m4.toArray(roue.n.instanceMatrix.array, i * 16); } roue.n.instanceMatrix.needsUpdate = true; }
    for (i = 0; i < grues.length; i++) { var g = grues[i]; qt.setFromAxisAngle(HAUTY, -(g.a + Math.sin(t * 0.09 + i * 1.7) * 0.7)); m4.compose(v3.set(g.x, SOL + 125, g.y), qt, ech.set(1, 1, 1)); m4.toArray(iGrue.instanceMatrix.array, i * 16); } if (iGrue) iGrue.instanceMatrix.needsUpdate = true;
    for (i = 0; i < bateaux.length; i++) { var bt = bateaux[i]; eul.set(Math.sin(t * 0.9 + i * 2) * 0.055, -bt.a, Math.sin(t * 0.7 + i) * 0.03, 'YXZ'); qt.setFromEuler(eul); m4.compose(v3.set(bt.x, MER + Math.sin(t * 1.1 + i * 1.3) * 0.9, bt.y), qt, ech.set(1, 1, 1)); m4.toArray(iBateau.instanceMatrix.array, i * 16); } if (iBateau) iBateau.instanceMatrix.needsUpdate = true;
    if (iBateau) iBateau.visible = demo || Math.hypot(bateaux[0].x - cam.position.x, bateaux[0].y - cam.position.z) < 1900;
    if (phare) { phare.mat.uniforms.uA.value = t * 0.55; phare.f.visible = n > 0.05; } majOiseaux(vue, dt); majQuartier(vue, dt); majBallon(dt);
  }
  return {
    maj: maj, vegetation: { types: types, vert: MVEG, touffe: MTOUFFE, profondeur: PROF, halo: MHALO, haut: VH }, // modèles repris par l'île
    evenement: function (st, e) { var d = e && e.data, k = e && e.type; if (d && k === 'carDead' && d.x != null) souffle(d.x, d.y, 80); },
    qualite: function () { liste.forEach(ombrer); groupes.forEach(function (m) { m.castShadow = !!m.userData.ombre && ctx.q.ombres && ctx.q.niveau >= m.userData.ombre; m.receiveShadow = ctx.q.ombres; }); dern.t = 99; },
    /* pour les autres parties et les vérifications */
    frapper: function (x, y, dx, dy, v) { var b = null, bd = 1e9; renv.forEach(function (r) { var d = Math.hypot(r.x - x, r.y - y); if (d < bd && !r.etat) { bd = d; b = r; } }); if (b) frapper(b, dx, dy, v); return b && { x: b.x, y: b.y, genre: b.genre }; },
    souffle: souffle,
    bilan: function () { var o = {}, tr = 0, ap = 0; liste.forEach(function (t) { if (t.mesh && t.mesh.visible) { o[t.nom] = t.mesh.count + 'x' + t.tris; tr += t.mesh.count * t.tris * (t.mesh.castShadow ? 2 : 1); ap += t.mesh.castShadow ? 2 : 1; } }); groupes.forEach(function (m) { var n = (m.geometry.index ? m.geometry.index.count : 0) / 3 * (m.count || 1) * (m.castShadow ? 2 : 1); tr += n; ap += m.castShadow ? 2 : 1; o['grand' + groupes.indexOf(m)] = n; }); o.triangles = tr; o.appels = ap + 5; o.renversables = renv.length; return o; }
  };
};
