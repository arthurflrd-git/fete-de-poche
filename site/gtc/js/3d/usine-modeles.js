/* Grand Thune City 3D — modèles de l'usine et du plan de défense : machines, convoyeurs, objets, employés, tours, brigade, salles.
 * Que des calculs (ni DOM ni Three.js) : tests/gtc-usine.test.js les vérifie sans navigateur. Tous les dessins sont inventés ici.
 * Repère d'un modèle : une case = 1 unité, centre de la case à l'origine, y vers le haut, la sortie de la machine vers +X.
 * Chaque sommet porte : position, normale, couleur (linéaire), surf (rugosité, métal, effet LUM), anim (mouvement ANIM + 3 réglages).
 * Les mouvements se font dans le shader (usine.js) : une machine = un seul appel de dessin, même animée.
 */
var BetonUsineModeles = (function () {
  'use strict';
  var PI = Math.PI;
  /* Effets de surface. VOYANT : couleur selon l'état. ACCENT : couleur de l'instance. LAMPE : suit le courant de la salle. VILLE, MUR, SOL : textures de la salle. */
  var LUM = { NON: 0, FIXE: 1, VOYANT: 2, CHAUD: 3, TAPIS: 4, ECRAN: 5, ACCENT: 6, VERRE: 7, LED: 8, NEON: 9, LAMPE: 10, VILLE: 11, MUR: 12, SOL: 13, GYRO: 14 };
  /* Mouvements (a, b, c) : RX/RY/RZ rotation (pivot, pivot, vitesse) ; PRESSE (course, -, coups par cycle) ; VX/VZ va-et-vient (course, vitesse, phase) ;
   * BOB (course, vitesse, phase) ; POUSSE grandit avec l'avancement (x, y, 1 = dans tous les sens) ; NIV visible à partir du niveau a ;
   * PAS balancier de marche (x, y, amplitude) ; OSCY (x, z, amplitude) ; VISE tourelle (recul) ; ROLE visible si le rôle vaut a (ou b) ; VIBRE (course). */
  var ANIM = { FIXE: 0, RX: 1, RY: 2, RZ: 3, PRESSE: 4, VX: 5, VZ: 6, BOB: 7, POUSSE: 8, NIV: 9, PAS: 10, OSCY: 11, VISE: 12, ROLE: 13, VIBRE: 14 };
  var L = LUM, K = ANIM, TAPIS_H = 0.18;
  function lin(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  var cacheC = {};
  function rgb(h) { if (cacheC[h]) return cacheC[h]; var n = parseInt(h.slice(1), 16); return (cacheC[h] = [lin((n >> 16) / 255), lin((n >> 8 & 255) / 255), lin((n & 255) / 255)]); }

  /* ================= atelier de formes ================= */
  /* leger : version pour la vue d'ensemble (moins de côtés, pas d'arêtes adoucies, détails minuscules absents). */
  var leger = false;
  function Forme(ao) { this.p = []; this.n = []; this.k = []; this.s = []; this.an = []; this.i = []; this.ao = !!ao; this.M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; this.cc = [1, 1, 1]; this.ss = [0.6, 0, 0]; this.aa = [0, 0, 0, 0]; this.uv = null; }
  var P = Forme.prototype;
  P.c = function (h, r, m) { this.cc = rgb(h); this.ss = [r == null ? 0.6 : r, m || 0, 0]; return this; };
  P.l = function (k) { this.ss = [this.ss[0], this.ss[1], k]; return this; };
  P.a = function (k, a, b, c) { this.aa = [k || 0, a || 0, b || 0, c || 0]; return this; };
  P.triangles = function () { return this.i.length / 3; };
  /* Dessine dans un repère déplacé et tourné (ry puis rz puis rx). */
  P.en = function (x, y, z, ry, rz, rx, fn) {
    var o = this.M, a = Math.cos(ry || 0), b = Math.sin(ry || 0), c = Math.cos(rz || 0), d = Math.sin(rz || 0), e = Math.cos(rx || 0), f = Math.sin(rx || 0);
    var R = [a * c, -a * d * e + b * f, a * d * f + b * e, x, d, c * e, -c * f, y, -b * c, b * d * e + a * f, -b * d * f + a * e, z], N = [], i, j;
    for (i = 0; i < 3; i++) for (j = 0; j < 4; j++) N.push(o[i * 4] * R[j] + o[i * 4 + 1] * R[4 + j] + o[i * 4 + 2] * R[8 + j] + (j === 3 ? o[i * 4 + 3] : 0));
    this.M = N; fn(this); this.M = o; return this;
  };
  P.pt = function (x, y, z, nx, ny, nz, u, v) {
    var M = this.M, wy = M[4] * x + M[5] * y + M[6] * z + M[7], o = this.ao ? 0.55 + 0.45 * Math.min(1, Math.max(0, wy) / 0.26) : 1, l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(M[0] * x + M[1] * y + M[2] * z + M[3], wy, M[8] * x + M[9] * y + M[10] * z + M[11]);
    this.n.push(M[0] * nx + M[1] * ny + M[2] * nz, M[4] * nx + M[5] * ny + M[6] * nz, M[8] * nx + M[9] * ny + M[10] * nz);
    this.k.push(this.cc[0] * o, this.cc[1] * o, this.cc[2] * o); this.s.push(this.ss[0], this.ss[1], this.ss[2]);
    this.an.push(this.aa[0], u == null ? this.aa[1] : u, v == null ? this.aa[2] : v, this.aa[3]);
    return this.p.length / 3 - 1;
  };
  /* Triangle orienté tout seul : la face visible est celle des normales. */
  P.tri = function (a, b, c) {
    var p = this.p, n = this.n; a *= 3; b *= 3; c *= 3;
    var ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    var x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-14) return;
    var d = x * (n[a] + n[b] + n[c]) + y * (n[a + 1] + n[b + 1] + n[c + 1]) + z * (n[a + 2] + n[b + 2] + n[c + 2]);
    if (d >= 0) this.i.push(a / 3, b / 3, c / 3); else this.i.push(a / 3, c / 3, b / 3);
  };
  P.quad = function (A, B, C, D, N, uv) { var t = this, q = [A, B, C, D].map(function (v, i) { return t.pt(v[0], v[1], v[2], N[0], N[1], N[2], uv && uv[i][0], uv && uv[i][1]); }); this.tri(q[0], q[1], q[2]); this.tri(q[0], q[2], q[3]); return this; };
  /* Boîte posée en y (centre x, z), arêtes du dessus adoucies si ch > 0 ; dessous absent sauf « bas ». */
  P.boite = function (x, y, z, sx, sy, sz, ch, bas) {
    if (leger) { ch = 0; if (this.aa[0] !== K.NIV && Math.max(sx, sy, sz) < 0.1 || (sx < 0.03) + (sy < 0.03) + (sz < 0.03) > 1) return this; } var a = sx / 2, b = sz / 2, h = y + sy, c = ch || 0, g = h - c, t = this, X = [x - a, x + a], Z = [z - b, z + b];
    function f(A, B, C, D, N) { t.quad(A, B, C, D, N); }
    f([X[1], y, Z[0]], [X[1], g, Z[0]], [X[1], g, Z[1]], [X[1], y, Z[1]], [1, 0, 0]); f([X[0], y, Z[0]], [X[0], g, Z[0]], [X[0], g, Z[1]], [X[0], y, Z[1]], [-1, 0, 0]);
    f([X[0], y, Z[1]], [X[1], y, Z[1]], [X[1], g, Z[1]], [X[0], g, Z[1]], [0, 0, 1]); f([X[0], y, Z[0]], [X[1], y, Z[0]], [X[1], g, Z[0]], [X[0], g, Z[0]], [0, 0, -1]);
    f([X[0] + c, h, Z[0] + c], [X[1] - c, h, Z[0] + c], [X[1] - c, h, Z[1] - c], [X[0] + c, h, Z[1] - c], [0, 1, 0]);
    if (c) {
      f([X[1], g, Z[0]], [X[1] - c, h, Z[0] + c], [X[1] - c, h, Z[1] - c], [X[1], g, Z[1]], [1, 1, 0]); f([X[0], g, Z[0]], [X[0] + c, h, Z[0] + c], [X[0] + c, h, Z[1] - c], [X[0], g, Z[1]], [-1, 1, 0]);
      f([X[0], g, Z[1]], [X[1], g, Z[1]], [X[1] - c, h, Z[1] - c], [X[0] + c, h, Z[1] - c], [0, 1, 1]); f([X[0], g, Z[0]], [X[1], g, Z[0]], [X[1] - c, h, Z[0] + c], [X[0] + c, h, Z[0] + c], [0, 1, -1]);
    }
    if (bas) f([X[0], y, Z[0]], [X[1], y, Z[0]], [X[1], y, Z[1]], [X[0], y, Z[1]], [0, -1, 0]);
    return this;
  };
  /* Cylindre ou cône : axe 'x', 'y' ou 'z', départ (x, y, z), rayons r0 → r1, longueur h, n côtés, bouts (1 départ, 2 arrivée). */
  P.cyl = function (ax, x, y, z, r0, r1, h, n, bouts) {
    var t = this, j, i0 = [], i1 = [], pente = (r0 - r1) / (h || 1); if (bouts == null) bouts = ax === 'y' ? 2 : 3; if (leger) { if (Math.max(r0, r1) < 0.022 && this.ss[2] !== L.CHAUD) return this; n = Math.max(4, Math.round(n * 0.6)); }
    function m(c, s, w) { return ax === 'y' ? [c, w, s] : ax === 'x' ? [w, c, s] : [c, s, w]; }
    function pp(v, w) { return t.pt(x + v[0], y + v[1], z + v[2], w[0], w[1], w[2]); }
    for (j = 0; j <= n; j++) { var a = j / n * 2 * PI + (n === 4 ? PI / 4 : 0), c = Math.cos(a), s = Math.sin(a), nn = m(c, s, pente); i0.push(pp(m(c * r0, s * r0, 0), nn)); i1.push(pp(m(c * r1, s * r1, h), nn)); }
    for (j = 0; j < n; j++) { this.tri(i0[j], i0[j + 1], i1[j + 1]); this.tri(i0[j], i1[j + 1], i1[j]); }
    [[1, r0, 0, -1], [2, r1, h, 1]].forEach(function (q) {
      if (!(bouts & q[0]) || q[1] < 1e-3) return; var e = m(0, 0, q[3]), cs = [];
      for (j = 0; j < n; j++) { var b = j / n * 2 * PI + (n === 4 ? PI / 4 : 0); cs.push(pp(m(Math.cos(b) * q[1], Math.sin(b) * q[1], q[2]), e)); }
      for (j = 1; j < n - 1; j++) t.tri(cs[0], cs[j], cs[j + 1]);
    });
    return this;
  };
  P.bille = function (x, y, z, r, n, m, ky, demi) { // demi : seulement la moitié haute
    var g = [], i, j; ky = ky || 1; if (leger) { if (r < 0.05) return this; n = Math.max(5, Math.round(n * 0.65)); m = Math.max(2, Math.round(m * 0.6)); }
    for (i = 0; i <= m; i++) { var e = (demi ? i / m * 0.5 : i / m - 0.5) * PI, c = Math.cos(e), s = Math.sin(e); g.push([]); for (j = 0; j <= n; j++) { var a = j / n * 2 * PI; g[i].push(this.pt(x + Math.cos(a) * c * r, y + s * r * ky, z + Math.sin(a) * c * r, Math.cos(a) * c, s / ky, Math.sin(a) * c)); } }
    for (i = 0; i < m; i++) for (j = 0; j < n; j++) { this.tri(g[i][j], g[i][j + 1], g[i + 1][j + 1]); this.tri(g[i][j], g[i + 1][j + 1], g[i + 1][j]); }
    return this;
  };
  /* Barre entre deux points. */
  P.barre = function (a, b, r, n, r1) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz), ry = Math.atan2(-dz, dx), rz = Math.asin(dy / l);
    return this.en(a[0], a[1], a[2], ry, rz, 0, function (f) { f.cyl('x', 0, 0, 0, r, r1 == null ? r : r1, l, n || 5, 3); });
  };
  /* Profil convexe [x, y] extrudé de z0 à z1. */
  P.prisme = function (pts, z0, z1) {
    var t = this, n = pts.length, i, a = 0, A = [], B = []; for (i = 0; i < n; i++) { var u = pts[i], w = pts[(i + 1) % n]; a += u[0] * w[1] - w[0] * u[1]; }
    var sg = a > 0 ? 1 : -1;
    for (i = 0; i < n; i++) { u = pts[i]; w = pts[(i + 1) % n]; this.quad([u[0], u[1], z0], [w[0], w[1], z0], [w[0], w[1], z1], [u[0], u[1], z1], [(w[1] - u[1]) * sg, (u[0] - w[0]) * sg, 0]); }
    pts.forEach(function (q) { A.push(t.pt(q[0], q[1], z1, 0, 0, 1)); B.push(t.pt(q[0], q[1], z0, 0, 0, -1)); });
    for (i = 1; i < n - 1; i++) { this.tri(A[0], A[i], A[i + 1]); this.tri(B[0], B[i], B[i + 1]); }
    return this;
  };
  function forme(ao, fn, simple) { var f = new Forme(ao); leger = !!simple; try { fn(f); } finally { leger = false; } return f; }

  /* ================= machines ================= */
  var ACIER = '#8b95a5', SOMBRE = '#2b3040', NOIR = '#14161d', LAITON = '#c4933a', OR = '#d9a92f', CREME = '#d8cdb4', BOIS = '#8f5f35', CUIVRE = '#b5673a';
  function acier(f, r) { return f.c(ACIER, r || 0.38, 0.75); }
  function sombre(f) { return f.c(SOMBRE, 0.55, 0.35); }
  function accent(f, r, m) { return f.c('#ffffff', r || 0.42, m || 0.05).l(L.ACCENT); }
  /* Socle commun : entrées sombres sur trois côtés, lèvre lumineuse côté sortie, voyant d'état, liserés dorés des niveaux 2 et 3. */
  function socle(f, hv) {
    sombre(f).a(0).boite(0, 0, 0, 0.88, 0.1, 0.88);
    f.c('#262a36', 0.7, 0.3); f.boite(-0.45, 0.06, 0, 0.1, 0.16, 0.42); f.boite(0, 0.06, -0.45, 0.42, 0.16, 0.1); f.boite(0, 0.06, 0.45, 0.42, 0.16, 0.1);
    acier(f).boite(0.45, 0.04, 0, 0.1, 0.13, 0.46); accent(f).l(L.NEON).boite(0.462, 0.17, 0, 0.06, 0.014, 0.4);
    sombre(f).cyl('y', -0.38, 0.1, -0.38, 0.016, 0.016, hv - 0.1, 5, 0); f.c('#ffffff', 0.7).l(L.VOYANT).cyl('y', -0.38, hv, -0.38, 0.05, 0.05, 0.1, 7, 2);
    f.c(OR, 0.3, 0.9).a(K.NIV, 2).boite(0, 0.02, 0, 0.925, 0.028, 0.925); f.a(K.NIV, 3).boite(0, 0.066, 0, 0.925, 0.028, 0.925); f.l(L.FIXE).cyl('y', -0.38, hv + 0.1, -0.38, 0.03, 0.0, 0.08, 5, 0); f.a(0);
  }
  var MACH = {
    /* Portique de livraison : un poussoir sort la matière d'un rideau de lanières. */
    quai: function (f) {
      socle(f, 0.95);
      accent(f).boite(-0.24, 0.1, -0.31, 0.3, 0.62, 0.12, 0.02); f.boite(-0.24, 0.1, 0.31, 0.3, 0.62, 0.12, 0.02); f.boite(-0.24, 0.7, 0, 0.34, 0.16, 0.78, 0.04);
      f.c('#e9eef2', 0.5).boite(-0.065, 0.735, 0, 0.012, 0.09, 0.5);
      f.c('#27323c', 0.4).l(L.NON); for (var i = 0; i < 5; i++) { f.c(i % 2 ? '#2f4a58' : '#3b5d6c', 0.35).a(K.VX, 0.012, 2.4, i * 1.3).boite(-0.11, 0.2, -0.2 + i * 0.1, 0.012, 0.5, 0.092); } f.a(0);
      acier(f).boite(0.2, 0.1, 0, 0.5, 0.055, 0.5); for (i = 0; i < 4; i++) f.a(K.RZ, 0.02 + i * 0.125, 0.165, -7).cyl('z', 0.02 + i * 0.125, 0.165, -0.21, 0.026, 0.026, 0.42, 6, 0); f.a(0);
      f.c('#d6a13a', 0.4).a(K.VX, 0.07, 2.4, 0).boite(-0.02, 0.17, 0, 0.05, 0.12, 0.34, 0.015); f.a(0);
      f.c(BOIS, 0.8).boite(-0.24, 0.86, -0.1, 0.24, 0.17, 0.24, 0.01); f.c('#a87a45', 0.8).boite(-0.22, 0.86, 0.17, 0.2, 0.13, 0.2, 0.01);
    },
    /* Fourgonnette d'expédition : la caisse avale les objets, les roues et le plateau vibrent. */
    sortie: function (f) {
      sombre(f).boite(0, 0, 0, 0.94, 0.05, 0.94); f.c('#e3b63a', 0.6).boite(0, 0.05, -0.43, 0.9, 0.012, 0.05); f.boite(0, 0.05, 0.43, 0.9, 0.012, 0.05);
      f.a(K.VIBRE, 0.006); accent(f, 0.3).boite(-0.14, 0.16, 0, 0.62, 0.56, 0.62, 0.05);
      f.c('#fff4e4', 0.4).boite(-0.14, 0.36, 0.312, 0.5, 0.2, 0.012); f.boite(-0.14, 0.36, -0.312, 0.5, 0.2, 0.012);
      f.c('#e8e2d4', 0.35).boite(0.3, 0.16, 0, 0.24, 0.26, 0.58, 0.03); f.prisme([[0.18, 0.42], [0.41, 0.42], [0.32, 0.6], [0.18, 0.6]], -0.27, 0.27);
      f.c('#22394a', 0.1, 0.4).en(0.373, 0.42, 0, 0, 0.464, 0, function (g) { g.boite(0, 0.015, 0, 0.012, 0.15, 0.46); });
      f.c('#fff1c4', 0.3).l(L.FIXE).boite(0.42, 0.24, -0.2, 0.02, 0.06, 0.1); f.boite(0.42, 0.24, 0.2, 0.02, 0.06, 0.1);
      f.c('#ffffff', 0.3).l(L.VOYANT).cyl('y', -0.3, 0.72, 0, 0.05, 0.045, 0.07, 7, 2); f.a(0);
      f.c(NOIR, 0.8); [[-0.27, 0.32], [0.27, 0.32], [-0.27, -0.38], [0.27, -0.38]].forEach(function (q) { f.a(K.RZ, q[0], 0.14, -3); f.c(NOIR, 0.8).cyl('z', q[0], 0.14, q[1], 0.105, 0.105, 0.07, 9, 0); f.c('#9aa3ae', 0.3, 0.8).cyl('z', q[0], 0.14, q[1] - 0.004, 0.06, 0.06, 0.078, 5); }); f.a(0);
      f.c(NOIR, 0.7).boite(-0.452, 0.2, 0, 0.012, 0.42, 0.46); f.c('#e3b63a', 0.5).boite(-0.46, 0.05, 0, 0.09, 0.12, 0.5);
      f.c(OR, 0.3, 0.9).a(K.NIV, 2).boite(-0.14, 0.62, 0, 0.64, 0.03, 0.64); f.a(K.NIV, 3).boite(-0.14, 0.28, 0, 0.64, 0.03, 0.64); f.a(0);
    },
    /* Chambre forte : porte ronde à volant, jauge de remplissage sur le côté. */
    stock: function (f) {
      socle(f, 0.98);
      f.c('#5f6875', 0.4, 0.6).boite(-0.02, 0.1, 0, 0.74, 0.72, 0.78, 0.06); accent(f, 0.5).boite(-0.02, 0.28, 0, 0.755, 0.07, 0.8); f.boite(-0.02, 0.62, 0, 0.755, 0.07, 0.8);
      f.c('#aab4c0', 0.28, 0.9).cyl('x', 0.33, 0.48, 0, 0.29, 0.27, 0.06, 14, 2); f.c('#5a6472', 0.35, 0.8).cyl('x', 0.38, 0.48, 0, 0.2, 0.18, 0.03, 12, 2);
      f.c(OR, 0.25, 0.95).a(K.RX, 0.48, 0, 1.6); f.cyl('x', 0.4, 0.48, 0, 0.05, 0.05, 0.07, 6, 2); [0, 1, 2].forEach(function (i) { var a = i * 2 * PI / 3; f.barre([0.445, 0.48, 0], [0.445, 0.48 + Math.cos(a) * 0.17, Math.sin(a) * 0.17], 0.018, 4); f.bille(0.445, 0.48 + Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.034, 5, 3); }); f.a(0);
      [-1, 1].forEach(function (s) { f.c(NOIR, 0.6).boite(-0.18, 0.2, s * 0.4, 0.1, 0.52, 0.02); f.c('#48e58d', 0.4).l(L.FIXE).a(K.POUSSE, 0, 0.21, 0).boite(-0.18, 0.21, s * 0.405, 0.07, 0.5, 0.03); f.a(0); });
      accent(f, 0.5, 0.3).boite(-0.02, 0.82, 0, 0.46, 0.04, 0.5, 0.02); f.c('#cfd6de', 0.4, 0.5).boite(-0.02, 0.86, 0, 0.3, 0.012, 0.32);
    },
    /* Groupe électrogène : moteur jaune, ventilateur, réservoir et pot d'échappement. */
    generateur: function (f) {
      sombre(f).boite(0, 0, 0, 0.92, 0.08, 0.84); f.a(K.VIBRE, 0.008);
      accent(f, 0.4).boite(-0.08, 0.08, 0, 0.66, 0.46, 0.66, 0.05); f.c('#3a3f4c', 0.5, 0.4).boite(-0.08, 0.54, 0, 0.5, 0.05, 0.5, 0.02);
      f.c(NOIR, 0.7); for (var i = 0; i < 4; i++) { f.boite(-0.28 + i * 0.12, 0.18, 0.333, 0.07, 0.24, 0.012); f.boite(-0.28 + i * 0.12, 0.18, -0.333, 0.07, 0.24, 0.012); }
      f.c('#9aa4b2', 0.35, 0.8).cyl('x', 0.25, 0.31, 0, 0.23, 0.23, 0.08, 12, 2); f.c(NOIR, 0.7).cyl('x', 0.325, 0.31, 0, 0.2, 0.2, 0.012, 12, 2);
      f.a(K.RX, 0.31, 0, 15); for (i = 0; i < 4; i++) { f.c('#dfe5ea', 0.35, 0.7); f.en(0.355, 0.31, 0, 0, 0, i * PI / 2, function (g) { g.quad([0, 0.02, -0.035], [0.02, 0.18, -0.06], [0, 0.18, 0.05], [0, 0.02, 0.035], [1, 0, 0.3]); }); } f.c('#e2574a', 0.4).cyl('x', 0.33, 0.31, 0, 0.045, 0.03, 0.05, 6, 2);
      f.a(K.VIBRE, 0.008); f.c('#c9403a', 0.4).cyl('z', -0.12, 0.66, -0.2, 0.1, 0.1, 0.4, 9); f.c(CREME, 0.5).cyl('y', -0.12, 0.75, 0, 0.03, 0.03, 0.05, 6);
      f.c('#5d6470', 0.4, 0.8).cyl('y', -0.32, 0.55, 0.22, 0.045, 0.045, 0.33, 7, 2); f.c('#3c4149', 0.5, 0.7).cyl('y', -0.32, 0.62, 0.22, 0.065, 0.065, 0.14, 7);
      f.c('#ffffff', 0.3).l(L.VOYANT).cyl('y', 0.16, 0.54, -0.2, 0.045, 0.045, 0.09, 7, 2); f.c(OR, 0.3, 0.9).a(K.NIV, 2).boite(-0.08, 0.12, 0, 0.69, 0.035, 0.69); f.a(K.NIV, 3).boite(-0.08, 0.46, 0, 0.69, 0.035, 0.69); f.a(0);
    },
    /* Panneau orientable relié à une batterie. */
    solaire: function (f) {
      sombre(f).boite(0, 0, 0, 0.8, 0.07, 0.8); f.c('#d5dade', 0.4).boite(-0.16, 0.07, 0.14, 0.34, 0.26, 0.3, 0.03); f.c('#48e58d', 0.4).l(L.FIXE).a(K.POUSSE, 0, 0.13, 0).boite(-0.16, 0.13, 0.295, 0.2, 0.14, 0.012); f.a(0);
      acier(f).cyl('y', 0.02, 0.07, -0.05, 0.07, 0.045, 0.52, 8, 0); f.bille(0.02, 0.62, -0.05, 0.07, 7, 4);
      f.a(K.OSCY, 0.02, -0.05, 0.22); f.en(0.02, 0.7, -0.05, 0, 0, 0.5, function (g) {
        g.c('#c8d0d8', 0.35, 0.8).boite(0, 0, 0, 0.94, 0.035, 0.74, 0, true); g.c('#17306f', 0.12, 0.5).l(L.VERRE).boite(0, 0.035, 0, 0.88, 0.008, 0.68);
        g.c('#9db8dc', 0.4, 0.4).l(0); for (var i = 1; i < 4; i++) g.boite(-0.44 + i * 0.22, 0.043, 0, 0.012, 0.004, 0.68); g.boite(0, 0.043, 0, 0.88, 0.004, 0.012); g.boite(0, 0.043, 0.18, 0.88, 0.004, 0.008); g.boite(0, 0.043, -0.18, 0.88, 0.004, 0.008);
      }); f.a(0);
      f.c('#ffffff', 0.3).l(L.VOYANT).cyl('y', 0.3, 0.07, 0.28, 0.05, 0.05, 0.1, 7, 2); f.c(OR, 0.3, 0.9).a(K.NIV, 2).boite(0, 0.07, 0, 0.84, 0.03, 0.84); f.a(K.NIV, 3).cyl('y', 0.02, 0.3, -0.05, 0.085, 0.085, 0.05, 8); f.a(0);
    },
    /* Presse à imprimer : trois rouleaux encrés entre deux flasques. */
    imprimante: function (f) {
      socle(f, 0.98);
      accent(f).boite(-0.03, 0.1, -0.33, 0.68, 0.56, 0.09, 0.03); f.boite(-0.03, 0.1, 0.33, 0.68, 0.56, 0.09, 0.03); sombre(f).boite(-0.03, 0.1, 0, 0.6, 0.14, 0.6);
      f.c('#efe7d2', 0.5).a(K.RZ, -0.2, 0.42, 5).cyl('z', -0.2, 0.42, -0.29, 0.13, 0.13, 0.58, 10, 0); f.c('#b9ad90', 0.6).boite(-0.2, 0.545, 0, 0.03, 0.01, 0.56);
      f.c('#2f58d8', 0.25, 0.1).a(K.RZ, 0.03, 0.52, -6).cyl('z', 0.03, 0.52, -0.29, 0.105, 0.105, 0.58, 10, 0); f.c('#9fb6ff', 0.3).boite(0.03, 0.618, 0, 0.02, 0.01, 0.56);
      acier(f, 0.25).a(K.RZ, 0.2, 0.36, 5).cyl('z', 0.2, 0.36, -0.29, 0.1, 0.1, 0.58, 10, 0); f.c('#cfd8e2', 0.3, 0.8).boite(0.2, 0.452, 0, 0.02, 0.012, 0.56); f.a(0);
      f.c('#234bc4', 0.2, 0.1).cyl('y', -0.16, 0.66, -0.33, 0.07, 0.07, 0.16, 8); f.cyl('y', 0.02, 0.66, -0.33, 0.07, 0.07, 0.16, 8); f.c('#e9eef2', 0.4).cyl('y', -0.16, 0.82, -0.33, 0.045, 0.045, 0.03, 6); f.cyl('y', 0.02, 0.82, -0.33, 0.045, 0.045, 0.03, 6);
      f.c('#d9ecc4', 0.6).a(K.VX, 0.05, 2.5, 0).boite(0.31, 0.215, 0, 0.2, 0.012, 0.36); f.a(0); f.c('#ffffff', 0.4).l(L.ECRAN).boite(0.12, 0.5, 0.378, 0.24, 0.11, 0.012);
    },
    /* Presse hydraulique à deux colonnes. */
    presse: function (f) {
      socle(f, 1.05);
      acier(f, 0.3).cyl('y', -0.05, 0.1, -0.3, 0.05, 0.05, 0.62, 8, 0); f.cyl('y', -0.05, 0.1, 0.3, 0.05, 0.05, 0.62, 8, 0); f.c('#d5dbe2', 0.2, 0.95).cyl('y', -0.05, 0.72, 0, 0.07, 0.07, 0.12, 8, 0);
      accent(f, 0.4, 0.2).boite(-0.05, 0.68, 0, 0.46, 0.2, 0.8, 0.05); f.c('#e3b63a', 0.5).boite(0.185, 0.72, 0, 0.012, 0.05, 0.7);
      f.c('#3b4250', 0.4, 0.6).boite(-0.02, 0.1, 0, 0.56, 0.12, 0.62, 0.02); f.c('#b7c0cc', 0.25, 0.9).boite(0.02, 0.22, 0, 0.36, 0.022, 0.34);
      f.a(K.PRESSE, 0.2, 0, 2); f.c('#dbe2ea', 0.18, 0.95).cyl('y', -0.02, 0.52, 0, 0.055, 0.055, 0.28, 8, 0); f.c('#6b7482', 0.35, 0.8).boite(-0.02, 0.44, 0, 0.36, 0.1, 0.46, 0.02, true); f.c('#e3b63a', 0.5).boite(-0.02, 0.47, 0, 0.37, 0.03, 0.47); f.a(0);
      f.c(CUIVRE, 0.35, 0.8).barre([-0.2, 0.86, 0.2], [-0.3, 0.3, 0.34], 0.016, 4); f.c('#c9403a', 0.4).cyl('y', -0.2, 0.88, 0.2, 0.06, 0.06, 0.12, 7);
    },
    /* Mouleuse à injection : trémie de granulés, vis sans fin et moule qui s'ouvre. */
    mouleuse: function (f) {
      socle(f, 0.98);
      sombre(f).boite(-0.05, 0.1, 0, 0.7, 0.16, 0.5, 0.02); acier(f).cyl('x', -0.38, 0.38, 0, 0.1, 0.1, 0.4, 9); f.c('#e8733f', 0.4, 0.3).cyl('x', -0.2, 0.38, 0, 0.108, 0.108, 0.05, 9, 0); f.cyl('x', -0.08, 0.38, 0, 0.108, 0.108, 0.05, 9, 0);
      f.c('#dfe5ea', 0.3, 0.8).a(K.RX, 0.38, 0, 6); for (var i = 0; i < 3; i++) f.en(-0.41, 0.38, 0, 0, 0, i * 2 * PI / 3, function (g) { g.boite(0, 0, 0, 0.03, 0.12, 0.04); }); f.a(0);
      accent(f, 0.35).cyl('y', -0.22, 0.52, 0, 0.09, 0.23, 0.26, 8, 0); f.c('#ff9ac6', 0.6).cyl('y', -0.22, 0.7, 0, 0.19, 0.19, 0.02, 8, 2); f.cyl('y', -0.22, 0.46, 0, 0.06, 0.09, 0.06, 8, 0);
      accent(f, 0.4).a(K.VX, 0.05, 2.2, 0).boite(0.09, 0.24, 0, 0.1, 0.3, 0.42, 0.02); f.a(K.VX, -0.05, 2.2, 0).boite(0.27, 0.24, 0, 0.1, 0.3, 0.42, 0.02); f.a(0);
      f.c('#ff6b3a', 0.5).l(L.CHAUD).boite(0.18, 0.28, 0, 0.06, 0.2, 0.26); acier(f, 0.25); [[-0.16, 0.3], [0.16, 0.3], [-0.16, 0.5], [0.16, 0.5]].forEach(function (q) { f.cyl('x', 0.02, q[1], q[0], 0.018, 0.018, 0.34, 5, 0); });
    },
    /* Four de verrier : dôme de brique, gueule incandescente, canne et bulle qui gonfle. */
    souffleuse: function (f) {
      socle(f, 1.0);
      f.c('#a9573f', 0.85).boite(-0.14, 0.1, 0, 0.56, 0.24, 0.66, 0.02); f.c('#b9644a', 0.85).bille(-0.14, 0.33, 0, 0.31, 10, 4, 1.05, true); f.c('#7d4032', 0.9).cyl('y', -0.14, 0.33, 0, 0.32, 0.32, 0.035, 10, 0);
      f.c('#5b5560', 0.7).cyl('y', -0.24, 0.58, 0.0, 0.085, 0.07, 0.3, 7, 2); f.c('#ff8a34', 0.6).l(L.CHAUD).cyl('x', 0.06, 0.38, 0, 0.13, 0.13, 0.09, 10, 2); f.c('#4a3a3c', 0.8).l(0); for (var i = 0; i < 6; i++) { var a = i * PI / 5; f.en(0.13, 0.38 + Math.sin(a) * 0.155, Math.cos(a) * 0.155, 0, 0, 0, function (g) { g.boite(0, -0.03, 0, 0.06, 0.06, 0.06); }); }
      f.c('#c5ccd6', 0.25, 0.9).a(K.RX, 0.42, 0.24, 3).cyl('x', -0.02, 0.42, 0.24, 0.013, 0.013, 0.36, 5); f.a(0); acier(f).boite(0.1, 0.1, 0.24, 0.05, 0.3, 0.05);
      f.c('#ffb27a', 0.12).l(L.VERRE).a(K.POUSSE, 0.35, 0.42, 1).bille(0.36, 0.42, 0.24, 0.12, 8, 6); f.a(0);
      accent(f).boite(0.26, 0.1, -0.24, 0.26, 0.2, 0.26, 0.02); f.c('#9fe9f5', 0.12).l(L.VERRE).cyl('y', 0.22, 0.3, -0.28, 0.035, 0.035, 0.12, 6); f.cyl('y', 0.31, 0.3, -0.2, 0.03, 0.03, 0.09, 6);
    },
    /* Massicot : grande lame biaise entre deux montants. */
    massicot: function (f) {
      socle(f, 0.98);
      f.c('#4b5361', 0.45, 0.4).boite(0, 0.1, 0, 0.74, 0.2, 0.76, 0.03); f.c('#d9dee4', 0.3, 0.6).boite(0.02, 0.3, 0, 0.7, 0.014, 0.72);
      accent(f).boite(0.02, 0.3, -0.35, 0.18, 0.5, 0.07, 0.02); f.boite(0.02, 0.3, 0.35, 0.18, 0.5, 0.07, 0.02); f.boite(0.02, 0.76, 0, 0.2, 0.11, 0.78, 0.03);
      f.a(K.PRESSE, 0.24, 0, 2); f.c('#e8edf2', 0.12, 0.98).en(0.07, 0, 0, PI / 2, 0, 0, function (g) { g.prisme([[-0.3, 0.56], [0.3, 0.68], [0.3, 0.8], [-0.3, 0.8]], -0.012, 0.012); }); f.c('#c9403a', 0.5).boite(0.07, 0.72, 0, 0.05, 0.06, 0.58); f.a(0);
      f.c('#7fd694', 0.6).boite(-0.18, 0.314, 0, 0.22, 0.1, 0.34); f.c('#f3efe0', 0.6).boite(-0.18, 0.315, 0, 0.226, 0.102, 0.08); f.c('#48c06a', 0.6).a(K.VX, 0.03, 3, 0).boite(0.25, 0.314, -0.12, 0.16, 0.05, 0.12); f.boite(0.25, 0.314, 0.08, 0.16, 0.07, 0.12); f.a(0);
      f.c('#2a2f3c', 0.4).cyl('z', 0.02, 0.62, 0.38, 0.1, 0.1, 0.05, 9); acier(f, 0.25).a(K.RZ, 0.02, 0.62, 3).barre([0.02, 0.62, 0.45], [0.02, 0.74, 0.45], 0.014, 4).a(0);
    },
    /* Graveuse laser sous capot de verre. */
    graveuse: function (f) {
      socle(f, 0.98);
      f.c('#202b36', 0.35, 0.3).boite(-0.02, 0.1, 0, 0.76, 0.22, 0.76, 0.03); accent(f).boite(-0.02, 0.2, 0, 0.775, 0.05, 0.775);
      f.c('#6d7196', 0.15, 0.85).a(K.RY, 0.02, 0, 2.5).cyl('y', 0.02, 0.32, 0, 0.23, 0.23, 0.02, 14); f.c('#35e8ac', 0.3).l(L.LED); for (var i = 0; i < 4; i++) f.boite(-0.1 + (i % 2) * 0.13, 0.34, -0.1 + (i >> 1) * 0.13, 0.08, 0.006, 0.08); f.a(0);
      acier(f, 0.25).boite(0.02, 0.62, -0.3, 0.62, 0.035, 0.04); f.boite(0.02, 0.62, 0.3, 0.62, 0.035, 0.04); f.a(K.VX, 0.16, 1.7, 0).boite(0.02, 0.655, 0, 0.06, 0.03, 0.64); f.c('#e9eef2', 0.35).boite(0.02, 0.56, 0, 0.11, 0.12, 0.12, 0.02); f.c('#ff4fd0', 0.3).l(L.CHAUD).cyl('y', 0.02, 0.35, 0, 0.007, 0.012, 0.21, 5, 0); f.a(0);
      f.c('#79909e', 0.3, 0.6); [[-0.38, -0.36], [0.34, -0.36], [-0.38, 0.36], [0.34, 0.36]].forEach(function (q) { f.boite(q[0], 0.32, q[1], 0.03, 0.42, 0.03); }); f.boite(-0.02, 0.74, -0.36, 0.75, 0.03, 0.03); f.boite(-0.02, 0.74, 0.36, 0.75, 0.03, 0.03);
      f.c('#19222b', 0.4, 0.3).boite(-0.3, 0.74, 0, 0.2, 0.06, 0.74, 0.02); f.c('#ffffff', 0.4).l(L.ECRAN).boite(-0.02, 0.13, 0.384, 0.3, 0.07, 0.01);
    },
    /* Cuve à parfum : bulbe de verre, hélice et colonne de cuivre. */
    melangeur: function (f) {
      socle(f, 1.02);
      f.c(LAITON, 0.28, 0.9).cyl('y', -0.02, 0.1, 0, 0.3, 0.26, 0.1, 12, 2); f.c('#b05be8', 0.12).l(L.VERRE).bille(-0.02, 0.42, 0, 0.27, 12, 7, 0.92); f.c('#e3b6ff', 0.1).l(L.VERRE).cyl('y', -0.02, 0.64, 0, 0.12, 0.085, 0.14, 9, 0);
      f.c(LAITON, 0.25, 0.95).cyl('y', -0.02, 0.77, 0, 0.12, 0.12, 0.05, 9); accent(f).boite(-0.02, 0.82, 0, 0.2, 0.13, 0.2, 0.03); f.c(LAITON, 0.25, 0.95).cyl('y', -0.02, 0.4, 0, 0.275, 0.275, 0.03, 12, 0);
      f.c('#f4e9ff', 0.25, 0.3).a(K.RY, -0.02, 0, 6); f.boite(-0.02, 0.7, 0, 0.5, 0.02, 0.05); f.a(0);
      f.c(CUIVRE, 0.25, 0.9).barre([0.08, 0.84, 0.0], [0.3, 0.78, 0.22], 0.022, 5); f.barre([0.3, 0.78, 0.22], [0.32, 0.16, 0.26], 0.022, 5); f.c(CUIVRE, 0.3, 0.9).cyl('y', 0.32, 0.1, 0.27, 0.075, 0.075, 0.3, 8); f.c('#ffb347', 0.12).l(L.VERRE).cyl('y', -0.32, 0.1, 0.32, 0.06, 0.06, 0.26, 8); f.c('#ffb347', 0.12).l(L.VERRE).cyl('y', -0.18, 0.1, 0.36, 0.045, 0.045, 0.18, 7);
      f.c('#f2d9ff', 0.3).l(L.LED).a(K.BOB, 0.09, 3, 0).bille(0.1, 0.42, 0.2, 0.026, 5, 3); f.a(K.BOB, 0.1, 2.4, 2).bille(-0.14, 0.44, 0.2, 0.02, 5, 3); f.a(0);
    },
    /* Bras d'assemblage au-dessus d'un plateau tournant. */
    assembleuse: function (f) {
      socle(f, 0.95);
      f.c('#39404e', 0.4, 0.5).boite(0, 0.1, 0, 0.8, 0.1, 0.8, 0.02); f.c('#c3cbd6', 0.22, 0.9).a(K.RY, 0.14, 0.0, 1.2).cyl('y', 0.14, 0.2, 0, 0.23, 0.23, 0.035, 12); f.c(OR, 0.25, 0.95); for (var i = 0; i < 3; i++) { var a = i * 2 * PI / 3; f.cyl('y', 0.14 + Math.cos(a) * 0.14, 0.235, Math.sin(a) * 0.14, 0.05, 0.05, 0.03, 7); } f.a(0);
      accent(f).cyl('y', -0.24, 0.2, 0, 0.17, 0.14, 0.14, 10); f.a(K.OSCY, -0.24, 0, 0.7);
      accent(f).boite(-0.24, 0.34, 0, 0.17, 0.12, 0.24, 0.02); f.c('#e8ebee', 0.35).barre([-0.24, 0.4, 0], [-0.1, 0.8, 0], 0.06, 7, 0.05); accent(f).cyl('z', -0.1, 0.8, -0.09, 0.075, 0.075, 0.18, 9); f.c('#e8ebee', 0.35).barre([-0.1, 0.8, 0], [0.16, 0.66, 0], 0.05, 7, 0.035); sombre(f).cyl('y', 0.16, 0.5, 0, 0.03, 0.045, 0.17, 7, 3);
      acier(f, 0.25).boite(0.16, 0.42, -0.04, 0.03, 0.09, 0.02); f.boite(0.16, 0.42, 0.04, 0.03, 0.09, 0.02); f.c('#ffd7a0', 0.4).l(L.CHAUD).bille(0.16, 0.42, 0, 0.022, 5, 3); f.a(0);
      f.c('#ffffff', 0.4).l(L.ECRAN).en(-0.3, 0.2, 0.33, 0, 0, -0.5, function (g) { g.boite(0, 0, 0, 0.22, 0.02, 0.14); });
    },
    /* Ferme de calcul : armoires à diodes, ventilateurs, jeton doré en vitrine. */
    minage: function (f) {
      socle(f, 1.02);
      f.c('#20242e', 0.4, 0.4).boite(-0.06, 0.1, -0.21, 0.66, 0.72, 0.32, 0.02); f.boite(-0.06, 0.1, 0.21, 0.66, 0.72, 0.32, 0.02); accent(f).l(L.NEON).boite(-0.06, 0.1, 0, 0.6, 0.7, 0.03);
      for (var i = 0; i < 5; i++) for (var s = -1; s <= 1; s += 2) { f.c('#3a4150', 0.35, 0.6).l(0).boite(0.276, 0.16 + i * 0.13, s * 0.21, 0.012, 0.095, 0.27); f.c(['#40e39a', '#ffb02e', '#4fc3ff'][(i + (s > 0 ? 1 : 0)) % 3], 0.4).l(L.LED).boite(0.286, 0.19 + i * 0.13, s * 0.21 - 0.06, 0.008, 0.03, 0.09); }
      [-0.21, 0.21].forEach(function (z) { f.c('#59626f', 0.35, 0.7).l(0).cyl('y', -0.06, 0.82, z, 0.13, 0.13, 0.03, 10, 2); f.c('#dfe5ea', 0.35, 0.5).a(K.RY, -0.06, z, 12); for (i = 0; i < 2; i++) f.en(-0.06, 0.853, z, i * PI / 2, 0, 0, function (g) { g.boite(0, 0, 0, 0.23, 0.006, 0.045); }); f.a(0); });
      f.c(OR, 0.2, 0.95).a(K.RY, 0.33, 0, 2).cyl('z', 0.33, 0.34, -0.018, 0.09, 0.09, 0.036, 10); f.a(0);
    },
    /* Emballeuse : plateau, carton qui se remplit, mât de film et arceau. */
    emballeuse: function (f) {
      socle(f, 1.0);
      f.c('#434b59', 0.4, 0.5).boite(0, 0.1, 0, 0.8, 0.08, 0.8, 0.02); acier(f).a(K.RY, 0.02, 0, 1.6).cyl('y', 0.02, 0.18, 0, 0.29, 0.29, 0.03, 12); f.c('#b98750', 0.75).boite(0.02, 0.21, 0, 0.32, 0.26, 0.32); f.c('#e8dcc0', 0.6).boite(0.02, 0.212, 0, 0.325, 0.262, 0.06); f.a(0);
      f.c('#c99a60', 0.75).a(K.PRESSE, 0.24, 0, 1).boite(0.02, 0.72, 0, 0.33, 0.03, 0.33, 0, true); acier(f, 0.25).cyl('y', 0.02, 0.75, 0, 0.03, 0.03, 0.2, 6, 0); f.a(0);
      accent(f).boite(-0.3, 0.18, -0.28, 0.13, 0.76, 0.13, 0.02); f.boite(0.02, 0.86, -0.02, 0.76, 0.09, 0.14, 0.02); f.boite(0.34, 0.18, 0.28, 0.1, 0.7, 0.1, 0.02); f.boite(0.18, 0.86, 0.14, 0.42, 0.09, 0.4, 0.02);
      f.c('#cfe8f2', 0.15, 0.1).a(K.BOB, 0.14, 1.6, 0).cyl('y', -0.2, 0.36, 0.26, 0.06, 0.06, 0.22, 8); f.a(0); acier(f, 0.3).cyl('y', -0.2, 0.18, 0.26, 0.02, 0.02, 0.68, 5, 0);
    },
    /* Chevalet mécanique : toile en cours, bras-pinceau et pots de couleurs. */
    chevalet: function (f) {
      socle(f, 1.02);
      f.c('#b98a58', 0.8).boite(0, 0.1, 0, 0.8, 0.05, 0.8); f.c(BOIS, 0.7).barre([-0.1, 0.15, -0.28], [-0.16, 0.95, -0.03], 0.024, 4); f.barre([-0.1, 0.15, 0.28], [-0.16, 0.95, 0.03], 0.024, 4); f.barre([-0.34, 0.15, 0], [-0.16, 0.92, 0], 0.024, 4); f.boite(-0.08, 0.32, 0, 0.09, 0.035, 0.6);
      f.en(-0.075, 0.355, 0, 0, 0.11, 0, function (g) {
        g.c('#f4ecd6', 0.7).boite(0, 0, 0, 0.03, 0.46, 0.6); g.c('#4d8fc4', 0.6).boite(0.016, 0.24, 0, 0.004, 0.19, 0.54); g.c('#e8a23c', 0.6).cyl('x', 0.016, 0.34, 0.12, 0.06, 0.06, 0.008, 9, 2);
        g.c('#3f9a5c', 0.6).boite(0.016, 0.03, 0, 0.005, 0.2, 0.54); g.c('#d6497f', 0.6).en(0.022, 0.03, -0.12, PI / 2, 0, 0, function (q) { q.prisme([[-0.13, 0], [0.13, 0], [0, 0.3]], -0.002, 0.004); });
      });
      accent(f).cyl('y', 0.26, 0.15, 0.27, 0.075, 0.06, 0.12, 8); f.a(K.OSCY, 0.26, 0.27, 0.5); f.c('#e8ebee', 0.35).barre([0.26, 0.27, 0.27], [0.24, 0.58, 0.2], 0.026, 6); f.barre([0.24, 0.58, 0.2], [0.06, 0.6, 0.02], 0.02, 6); f.c('#ff5fb8', 0.6).barre([0.06, 0.6, 0.02], [0.0, 0.59, -0.03], 0.024, 5, 0.006); f.a(0);
      [['#ff4fb0', -0.3], ['#ffc02e', -0.16], ['#35b8e8', -0.02]].forEach(function (q) { f.c('#e9eef2', 0.4).cyl('y', 0.3, 0.15, q[1], 0.055, 0.055, 0.085, 7, 0); f.c(q[0], 0.3).cyl('y', 0.3, 0.15, q[1], 0.05, 0.05, 0.075, 7); });
    },
    /* Encadreuse : grand cadre doré, tampon rouge « certifié ». */
    encadreuse: function (f) {
      socle(f, 1.0);
      f.c('#6b4a2e', 0.6).boite(0, 0.1, 0, 0.78, 0.2, 0.78, 0.02); f.c('#2f6b4c', 0.8).boite(0, 0.3, 0, 0.72, 0.012, 0.72);
      f.en(-0.22, 0.31, 0, 0, 0.16, 0, function (g) { g.c(OR, 0.25, 0.95).boite(0, 0, 0, 0.05, 0.07, 0.66); g.boite(0, 0.47, 0, 0.05, 0.07, 0.66, 0.01); g.boite(0, 0.07, -0.295, 0.05, 0.4, 0.07); g.boite(0, 0.07, 0.295, 0.05, 0.4, 0.07); g.c('#35507e', 0.6).boite(0, 0.07, 0, 0.02, 0.4, 0.52); g.c('#e3b58c', 0.6).cyl('x', 0.008, 0.31, 0, 0.085, 0.085, 0.01, 9, 2); g.c('#7a2f45', 0.6).en(0.012, 0.07, 0, PI / 2, 0, 0, function (q) { q.prisme([[-0.17, 0], [0.17, 0], [0.08, 0.17], [-0.08, 0.17]], -0.002, 0.004); }); });
      accent(f, 0.3, 0.4).boite(0.2, 0.31, -0.31, 0.12, 0.52, 0.1, 0.02); f.boite(0.2, 0.75, -0.12, 0.13, 0.1, 0.44, 0.02);
      f.a(K.PRESSE, 0.22, 0, 2); acier(f, 0.2).cyl('y', 0.2, 0.6, 0.02, 0.028, 0.028, 0.18, 6, 0); f.c('#7a4a2a', 0.5).bille(0.2, 0.62, 0.02, 0.055, 7, 4); f.c('#d62f45', 0.4).cyl('y', 0.2, 0.545, 0.02, 0.075, 0.06, 0.05, 9, 3); f.a(0);
      f.c('#f3ead2', 0.7).boite(0.2, 0.312, 0.02, 0.22, 0.012, 0.28); f.c('#d62f45', 0.5).cyl('y', 0.22, 0.324, 0.06, 0.05, 0.05, 0.008, 8);
    },
    /* Atelier Écrin : diamant tournant sous cloche, colonnes dorées, velours. */
    ecrin: function (f) {
      socle(f, 0.92);
      f.c('#3a1230', 0.5).boite(0, 0.1, 0, 0.8, 0.16, 0.8, 0.04); f.c(OR, 0.22, 0.95).boite(0, 0.2, 0, 0.815, 0.03, 0.815); accent(f, 0.8).cyl('y', 0, 0.26, 0, 0.27, 0.24, 0.07, 12);
      f.c(OR, 0.2, 0.95); [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]].forEach(function (q) { f.cyl('y', q[0], 0.26, q[1], 0.032, 0.026, 0.52, 6, 0); f.bille(q[0], 0.81, q[1], 0.045, 6, 4); });
      f.cyl('y', 0, 0.76, 0, 0.36, 0.3, 0.05, 12, 3); f.cyl('y', 0, 0.81, 0, 0.24, 0.05, 0.12, 10); accent(f).bille(0, 0.97, 0, 0.05, 7, 4);
      f.a(K.RY, 0, 0, 1.4); f.c('#c9f4ff', 0.05, 0.2).l(L.VERRE).cyl('y', 0, 0.36, 0, 0.01, 0.15, 0.15, 8, 0); f.cyl('y', 0, 0.51, 0, 0.15, 0.085, 0.07, 8, 2); f.a(0);
      f.c('#ff8fc4', 0.4).l(L.NEON).cyl('y', 0, 0.328, 0, 0.2, 0.2, 0.012, 12);
    }
  };

  /* ================= convoyeurs : droit, virage venu de la gauche (g) ou de la droite (d) ================= */
  var LARG = 0.31;
  function tapisDroit() {
    return forme(false, function (f) {
      f.c('#1d1f28', 0.85).l(L.TAPIS).quad([-0.5, TAPIS_H, -LARG], [0.5, TAPIS_H, -LARG], [0.5, TAPIS_H, LARG], [-0.5, TAPIS_H, LARG], [0, 1, 0], [[-0.5, -1], [0.5, -1], [0.5, 1], [-0.5, 1]]);
      [-1, 1].forEach(function (s) { f.c('#6d7687', 0.38, 0.7).l(0).boite(0, 0.04, s * 0.36, 1, 0.17, 0.09); f.c('#fff', 0.4).l(L.NEON).quad([-0.5, 0.2115, s * 0.375], [0.5, 0.2115, s * 0.375], [0.5, 0.2115, s * 0.345], [-0.5, 0.2115, s * 0.345], [0, 1, 0]); });
      f.c('#33394a', 0.6, 0.3); [-0.3, 0.3].forEach(function (x) { f.boite(x, 0, 0, 0.08, 0.1, 0.7); });
    });
  }
  function virage(s) { // s = -1 : l'objet arrive par la gauche (z < 0) ; +1 : par la droite
    return forme(false, function (f) {
      var N = 6, i, cx = 0.5, cz = s * 0.5, R0 = 0.5 - LARG, R1 = 0.5 + LARG;
      function pt(r, k) { var a = k / N * PI / 2; return [cx - Math.cos(a) * r, cz - s * Math.sin(a) * r]; } // de l'entrée latérale à la sortie (+X)
      function bande(ra, rb, y, up, uv) { for (i = 0; i < N; i++) { var a = pt(ra, i), b = pt(ra, i + 1), c = pt(rb, i + 1), d = pt(rb, i), m; f.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0, up, 0], uv && [a, b, c, d].map(function (q) { return [cx - q[0], s * (cz - q[1])]; })); } }
      function paroi(r, y0, y1, sens) { for (i = 0; i < N; i++) { var a = pt(r, i), b = pt(r, i + 1), m = pt(1, i + 0.5); f.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [(m[0] - cx) * sens, 0, (m[1] - cz) * sens]); } }
      f.c('#1d1f28', 0.85).l(L.TAPIS).a(0, 0, 0, 1); bande(R0, R1, TAPIS_H, 1, true); f.a(0);
      f.c('#6d7687', 0.38, 0.7).l(0); bande(R1 - 0.005, R1 + 0.095, 0.21, 1); paroi(R1 + 0.095, 0.02, 0.21, 1); paroi(R1 - 0.005, TAPIS_H, 0.21, -1); bande(R0 - 0.095, R0 + 0.005, 0.21, 1); paroi(R0 - 0.095, 0.02, 0.21, -1); paroi(R0 + 0.005, TAPIS_H, 0.21, 1);
      f.c('#fff', 0.4).l(L.NEON); bande(R1 + 0.03, R1 + 0.06, 0.2115, 1); bande(R0 - 0.06, R0 - 0.03, 0.2115, 1);
    });
  }

  /* ================= objets transportés (posés en y = 0, environ 0,3 case) ================= */
  function caisse(col) { return function (f) { f.c('#a9743f', 0.8).boite(0, 0, 0, 0.3, 0.22, 0.3); f.c('#7d5229', 0.8).boite(0, 0.02, 0, 0.312, 0.035, 0.312); f.boite(0, 0.165, 0, 0.312, 0.035, 0.312); f.c(col, 0.5).boite(0, 0.004, 0, 0.12, 0.224, 0.32); f.boite(0, 0.221, 0, 0.32, 0.006, 0.1); }; }
  function pile(c1, c2, h) { return function (f) { f.c(c1, 0.7).boite(0, 0, 0, 0.3, h, 0.17); f.c(c2, 0.7).en(0, h, 0, 0.12, 0, 0, function (g) { g.boite(0, 0, 0, 0.29, 0.02, 0.165); }); f.c('#f5efdf', 0.6).boite(0, 0.001, 0, 0.07, h + 0.022, 0.176); }; }
  var OBJ = {
    papier: function (f) { f.c('#e9dfc4', 0.8).boite(0, 0, 0, 0.3, 0.05, 0.22); f.c('#f3ecd8', 0.8).en(0, 0.05, 0, 0.16, 0, 0, function (g) { g.boite(0, 0, 0, 0.29, 0.02, 0.21); }); f.c('#7f8aa0', 0.8).en(0, 0.0705, 0, 0.16, 0, 0, function (g) { g.quad([-0.1, 0, -0.05], [0.1, 0, -0.05], [0.1, 0, -0.03], [-0.1, 0, -0.03], [0, 1, 0]); g.quad([-0.1, 0, 0.03], [0.06, 0, 0.03], [0.06, 0, 0.05], [-0.1, 0, 0.05], [0, 1, 0]); }); },
    encre: function (f) { f.c('#2f5cf0', 0.25, 0.1).cyl('y', 0, 0, 0, 0.105, 0.105, 0.17, 9); f.c('#e9eef6', 0.4).cyl('y', 0, 0.17, 0, 0.05, 0.05, 0.045, 7); f.cyl('y', 0, 0.05, 0, 0.108, 0.108, 0.06, 9, 0); },
    metal: function (f) { f.c('#a7b2c1', 0.22, 0.95).prisme([[-0.17, 0], [0.17, 0], [0.13, 0.1], [-0.13, 0.1]], -0.085, 0.085); f.boite(0, 0.1, 0, 0.2, 0.006, 0.08); },
    plastique: function (f) { f.c('#ff6fae', 0.35).bille(-0.05, 0.09, 0.03, 0.09, 7, 4); f.c('#ff9cc8', 0.35).bille(0.08, 0.07, -0.04, 0.07, 6, 4); f.bille(0.05, 0.05, 0.09, 0.05, 5, 3); },
    verre: function (f) { f.c('#8feaf7', 0.06).l(L.VERRE).cyl('y', 0, 0, 0, 0.05, 0.11, 0.1, 6, 0).cyl('y', 0, 0.1, 0, 0.11, 0.03, 0.12, 6, 2); f.cyl('y', 0.11, 0, 0.08, 0.05, 0.0, 0.12, 5, 0); },
    silicium: function (f) { f.c('#6f74a8', 0.15, 0.9).cyl('y', 0, 0, 0, 0.15, 0.15, 0.03, 12); f.c('#a9b0e6', 0.12, 0.9).boite(0, 0.03, 0, 0.17, 0.008, 0.17); f.c('#4a4f7a', 0.3, 0.6).boite(0, 0.038, 0, 0.15, 0.003, 0.012); f.boite(0, 0.038, 0, 0.012, 0.003, 0.15); },
    essence: function (f) { f.c('#ffa531', 0.08).l(L.VERRE).bille(0, 0.09, 0, 0.1, 8, 5, 0.95).cyl('y', 0, 0.15, 0, 0.055, 0.03, 0.08, 7, 0); f.c('#8f5f35', 0.8).cyl('y', 0, 0.22, 0, 0.035, 0.035, 0.04, 6); },
    toile: function (f) { f.c('#c79b63', 0.8).boite(0, 0, 0, 0.32, 0.035, 0.26); f.c('#f6efdd', 0.8).boite(0, 0.035, 0, 0.29, 0.01, 0.23); },
    pigment: function (f) { f.c('#e6e0d2', 0.4).cyl('y', 0, 0, 0, 0.085, 0.105, 0.11, 9, 0); f.c('#ff4cc8', 0.7).cyl('y', 0, 0.1, 0, 0.1, 0.03, 0.06, 9, 2); },
    liasse: pile('#cfe8b6', '#e2f3cf', 0.08),
    boitier: function (f) { f.c('#c3ccd8', 0.2, 0.95).cyl('y', 0, 0, 0, 0.115, 0.115, 0.06, 11); f.c('#262038', 0.3, 0.3).cyl('y', 0, 0.06, 0, 0.08, 0.08, 0.004, 10); f.c('#c3ccd8', 0.2, 0.95).boite(0, 0.01, 0, 0.06, 0.03, 0.3); },
    coque: function (f) { f.c('#ff4f97', 0.3).boite(0, 0, 0, 0.27, 0.09, 0.17, 0.025); f.c('#8f1f55', 0.5).boite(0, 0.09, 0, 0.17, 0.003, 0.08); },
    flacon: function (f) { f.c('#a9f2fb', 0.06).l(L.VERRE).boite(0, 0, 0, 0.16, 0.16, 0.11, 0.03); f.cyl('y', 0, 0.16, 0, 0.032, 0.032, 0.06, 7); },
    billets: function (f) { pile('#36b85e', '#6fdd8e', 0.11)(f); f.c('#1e7a3c', 0.7).en(0, 0.1305, 0, 0.12, 0, 0, function (g) { g.cyl('y', 0.09, 0, 0, 0.035, 0.035, 0.002, 7); }); },
    puce: function (f) { f.c(OR, 0.25, 0.9).boite(0, 0.005, 0, 0.29, 0.016, 0.14); f.boite(0, 0.005, 0, 0.14, 0.016, 0.29); f.c('#1c5c4a', 0.4).boite(0, 0, 0, 0.21, 0.055, 0.21, 0.01); f.c('#35e8ac', 0.4).l(L.FIXE).boite(0, 0.055, 0, 0.09, 0.004, 0.09); },
    parfum: function (f) { f.c('#b45cff', 0.07).l(L.VERRE).cyl('y', 0, 0, 0, 0.1, 0.12, 0.1, 6, 0).cyl('y', 0, 0.1, 0, 0.12, 0.05, 0.05, 6, 2); f.c(OR, 0.2, 0.95).cyl('y', 0, 0.15, 0, 0.03, 0.03, 0.03, 6, 0); f.bille(0, 0.2, 0, 0.042, 6, 4); },
    montre: function (f) { f.c('#3a2a24', 0.7).boite(0, 0, 0, 0.09, 0.03, 0.36, 0.01); f.c('#e8b41f', 0.18, 0.95).cyl('y', 0, 0.02, 0, 0.1, 0.095, 0.05, 11); f.c('#fbf6ea', 0.4).cyl('y', 0, 0.07, 0, 0.075, 0.075, 0.003, 10); f.c('#231f30', 0.5).boite(0.022, 0.073, 0, 0.05, 0.002, 0.01); f.boite(0, 0.073, -0.028, 0.01, 0.002, 0.06); },
    crypto: function (f) { f.c('#f08a12', 0.2, 0.9).cyl('z', 0, 0.13, -0.025, 0.13, 0.13, 0.05, 12); f.c('#ffe0a0', 0.3).l(L.FIXE); [-1, 1].forEach(function (s) { f.boite(-0.025, 0.07, s * 0.027, 0.03, 0.12, 0.004); f.boite(0.01, 0.07, s * 0.027, 0.06, 0.025, 0.004); f.boite(0.01, 0.165, s * 0.027, 0.06, 0.025, 0.004); }); },
    caisse_b: caisse('#2fa04e'), caisse_m: caisse('#e0ac12'), caisse_p: caisse('#9450e6'),
    tableau: function (f) { f.en(0, 0.056, 0, 0, 0.35, 0, function (g) { g.c('#9a6636', 0.6).boite(0, 0, 0, 0.32, 0.03, 0.26); g.c('#5aa9d6', 0.6).boite(0, 0.03, -0.04, 0.26, 0.004, 0.12); g.c('#4a9a55', 0.6).boite(0, 0.03, 0.06, 0.26, 0.005, 0.08); g.c('#ffb03a', 0.6).boite(0.06, 0.034, -0.05, 0.05, 0.002, 0.05); }); },
    oeuvre: function (f) { f.en(0, 0.078, 0, 0, 0.45, 0, function (g) { g.c('#dba92e', 0.2, 0.95).boite(0, 0, 0, 0.35, 0.05, 0.3, 0.015); g.c('#4a2c5e', 0.6).boite(0, 0.05, 0, 0.24, 0.004, 0.19); g.c('#e8b98f', 0.6).cyl('y', 0.03, 0.054, 0, 0.05, 0.05, 0.002, 8); g.c('#e0304a', 0.4).cyl('y', -0.13, 0.05, 0.11, 0.035, 0.035, 0.012, 7); }); },
    nft: function (f) { f.c('#37dff5', 0.15, 0.3).l(L.FIXE).cyl('z', 0, 0.14, -0.022, 0.13, 0.13, 0.044, 6); f.c('#12324a', 0.3).l(0).cyl('z', 0, 0.14, -0.026, 0.09, 0.09, 0.052, 6); f.c('#ff6fd0', 0.3).l(L.FIXE).cyl('z', 0, 0.14, -0.03, 0.045, 0.045, 0.06, 4); },
    coffret: function (f) { f.c('#e8256f', 0.35).boite(0, 0, 0, 0.33, 0.12, 0.23); f.en(0, 0.12, 0, 0, 0, 0, function (g) { g.prisme([[-0.165, 0], [0.165, 0], [0.14, 0.055], [0.08, 0.085], [-0.08, 0.085], [-0.14, 0.055]], -0.115, 0.115); }); f.c(OR, 0.18, 0.95).boite(0, 0.105, 0, 0.342, 0.026, 0.242); f.boite(-0.09, 0, 0, 0.03, 0.2, 0.236); f.boite(0.09, 0, 0, 0.03, 0.2, 0.236); f.boite(0, 0.08, 0.12, 0.05, 0.065, 0.02); }
  };

  /* ================= personnages (0,85 case de haut, tournés vers +X) ================= */
  /* o : pantalon, chaussures, peau, cheveux ; le haut prend la couleur de l'instance. « plus » ajoute la tenue. */
  function perso(f, o, plus) {
    var k = o.k || 1; f.c(o.haut || '#ffffff', 0.7); var haut = o.haut ? 0 : L.ACCENT;
    [-1, 1].forEach(function (s) {
      f.c(o.pant || '#343c52', 0.8).a(K.PAS, 0, 0.36, 0.62 * s).boite(0, 0.05, s * 0.058 * k, 0.1 * k, 0.33, 0.095 * k); f.c(o.chau || '#1c1a22', 0.7).boite(0.022, 0, s * 0.058 * k, 0.155, 0.055, 0.095 * k, 0.015);
      f.c(o.haut || '#ffffff', 0.7).l(haut).a(K.PAS, 0, 0.6, -0.55 * s).boite(0, 0.42, s * 0.155 * k, 0.085 * k, 0.2, 0.07 * k, 0.015); f.c(o.gant || o.peau || '#c98f66', 0.7).l(0).boite(0.012, 0.35, s * 0.155 * k, 0.07, 0.075, 0.06); f.a(0);
    });
    f.c(o.haut || '#ffffff', 0.7).l(haut).boite(0, 0.36, 0, 0.15 * k, 0.28, 0.235 * k, 0.035); f.c(o.peau || '#c98f66', 0.7).l(0).cyl('y', 0, 0.62, 0, 0.042, 0.04, 0.05, 6, 0); f.bille(0, 0.735, 0, 0.092, 8, 6, 1.08);
    if (o.chev) f.c(o.chev, 0.8).en(-0.012, 0.75, 0, 0, 0.35, 0, function (g) { g.bille(0, 0, 0, 0.1, 8, 3, 1, true); });
    f.c('#1c1a22', 0.5).boite(0.083, 0.735, -0.032, 0.012, 0.024, 0.016); f.boite(0.083, 0.735, 0.032, 0.012, 0.024, 0.016);
    if (plus) plus(f);
  }
  var ROLES = { ouvrier: 1, gerant: 2, guetteur: 3, livreur: 4, vigile: 5 };
  var GENS = {
    /* Un seul modèle pour tous les employés : les accessoires apparaissent selon le rôle. */
    employe: function (f) {
      perso(f, { chev: '#3a2618' }, function () {
        f.c('#f0b321', 0.35).a(K.ROLE, 1).bille(0, 0.765, 0, 0.112, 9, 3, 0.95, true); f.cyl('y', 0.02, 0.76, 0, 0.13, 0.125, 0.014, 9); f.c('#ff7a2e', 0.6).boite(0.078, 0.4, 0, 0.01, 0.2, 0.15); f.c('#fff2b8', 0.5).l(L.FIXE).boite(0, 0.46, 0, 0.158, 0.028, 0.242);
        f.c('#f5f1e8', 0.6).a(K.ROLE, 2).boite(0.078, 0.44, 0, 0.012, 0.18, 0.09); f.c('#d62f45', 0.6).boite(0.086, 0.44, 0, 0.01, 0.15, 0.03); f.c('#20242e', 0.4).boite(0.15, 0.42, 0, 0.02, 0.15, 0.2); f.c('#ffffff', 0.4).l(L.ECRAN).boite(0.138, 0.43, 0, 0.008, 0.13, 0.17);
        f.c('#2f6b4c', 0.7).l(0).a(K.ROLE, 3).bille(0, 0.775, 0, 0.112, 8, 3, 0.8, true); f.boite(0.09, 0.775, 0, 0.1, 0.014, 0.13); f.c('#1c1a22', 0.4).cyl('x', 0.09, 0.735, -0.033, 0.026, 0.032, 0.1, 7); f.cyl('x', 0.09, 0.735, 0.033, 0.026, 0.032, 0.1, 7);
        f.c('#c9403a', 0.7).a(K.ROLE, 4).bille(0, 0.775, 0, 0.11, 8, 3, 0.7, true); f.boite(0.09, 0.775, 0, 0.1, 0.014, 0.13); f.c('#b98750', 0.8).boite(0.19, 0.37, 0, 0.2, 0.17, 0.25); f.c('#e8dcc0', 0.6).boite(0.19, 0.372, 0, 0.206, 0.172, 0.05);
        f.c('#14161d', 0.3).a(K.ROLE, 5).boite(0.085, 0.732, 0, 0.022, 0.032, 0.13); f.c('#f5f1e8', 0.6).boite(0.078, 0.48, 0, 0.012, 0.15, 0.07); f.c('#14161d', 0.5).boite(0.086, 0.5, 0, 0.01, 0.11, 0.022); f.a(0);
      });
    },
    agent: function (f) {
      perso(f, { haut: '#2a4a9c', pant: '#1d2b52', chev: '#5a3a22' }, function () { f.c('#1a2850', 0.5).cyl('y', 0, 0.785, 0, 0.1, 0.13, 0.06, 9); f.boite(0.1, 0.785, 0, 0.09, 0.015, 0.14); f.c('#e8c04a', 0.3, 0.8).boite(0.118, 0.8, 0, 0.012, 0.035, 0.035); f.c('#12182c', 0.7).boite(0, 0.36, 0, 0.165, 0.04, 0.25); f.c('#dfe6f2', 0.5).boite(0.078, 0.52, -0.06, 0.01, 0.045, 0.05); f.c('#f2f4c0', 0.5).l(L.FIXE).boite(0, 0.44, 0, 0.158, 0.02, 0.242); });
    },
    bouclier: function (f) {
      perso(f, { haut: '#31518f', pant: '#1d2b52', k: 1.1 }, function () { f.c('#223a70', 0.25, 0.2).bille(0, 0.755, 0, 0.12, 9, 4, 1, true); f.c('#9fd0e8', 0.08).l(L.VERRE).boite(0.095, 0.67, 0, 0.012, 0.11, 0.16); f.c('#a8c6d8', 0.1).l(L.VERRE).boite(0.24, 0.08, 0, 0.025, 0.66, 0.42, 0.01); f.c('#e8eef4', 0.4).l(0).boite(0.256, 0.42, 0, 0.012, 0.1, 0.36); f.c('#223a70', 0.4).boite(0.256, 0.445, 0, 0.018, 0.045, 0.26); f.c('#48525f', 0.4, 0.6).boite(0.215, 0.36, 0, 0.03, 0.06, 0.3); });
    },
    swat: function (f) {
      f.en(0, 0, 0, 0, 0, 0, function () {
        perso(f, { haut: '#23273a', pant: '#1a1d2b', gant: '#12141c', k: 1.3 }, function () { f.c('#2f3550', 0.45).boite(0, 0.38, 0, 0.23, 0.24, 0.34, 0.03); f.c('#ffcf3a', 0.5).l(L.FIXE).boite(0.118, 0.51, 0, 0.012, 0.045, 0.2); f.c('#1b1e2c', 0.3, 0.2).l(0).bille(0, 0.75, 0, 0.125, 9, 4, 1, true); f.boite(-0.02, 0.66, 0, 0.17, 0.1, 0.24, 0.02); f.c('#ff5a3c', 0.15).l(L.FIXE).boite(0.115, 0.73, 0, 0.018, 0.04, 0.17); f.c('#3b4260', 0.5).l(0).boite(-0.15, 0.36, 0, 0.12, 0.26, 0.24, 0.03); [-1, 1].forEach(function (s) { f.bille(0, 0.62, s * 0.21, 0.075, 7, 4); }); });
      });
    },
    chien: function (f) {
      f.c('#8a4b22', 0.85).boite(-0.02, 0.17, 0, 0.36, 0.15, 0.15, 0.04); f.c('#2b4a9a', 0.6).boite(0.0, 0.172, 0, 0.17, 0.155, 0.158, 0.03); f.c('#8a4b22', 0.85).boite(0.2, 0.26, 0, 0.13, 0.13, 0.13, 0.03); f.c('#5a2f16', 0.85).boite(0.29, 0.27, 0, 0.09, 0.07, 0.08, 0.015); f.c('#17141a', 0.4).boite(0.336, 0.31, 0, 0.02, 0.03, 0.04);
      [-1, 1].forEach(function (s) { f.c('#5a2f16', 0.85).a(0).boite(0.17, 0.38, s * 0.05, 0.04, 0.075, 0.04, 0.01); f.c('#17141a', 0.4).boite(0.262, 0.345, s * 0.04, 0.012, 0.02, 0.018); f.c('#6d3a1b', 0.85).a(K.PAS, 0.12, 0.2, 0.8 * s).boite(0.12, 0, s * 0.05, 0.05, 0.19, 0.045); f.a(K.PAS, -0.16, 0.2, -0.8 * s).boite(-0.16, 0, s * 0.05, 0.05, 0.19, 0.045); f.a(0); });
      f.c('#8a4b22', 0.85).a(K.OSCY, -0.2, 0, 0.5).barre([-0.19, 0.29, 0], [-0.33, 0.4, 0], 0.02, 5, 0.01); f.a(0);
    }
  };

  /* ================= tours de défense ================= */
  function plot(f) { f.c('#4a4f5e', 0.6, 0.2).cyl('y', 0, 0, 0, 0.42, 0.38, 0.1, 10); accent(f).cyl('y', 0, 0.1, 0, 0.34, 0.33, 0.035, 10); f.c(OR, 0.25, 0.9).a(K.NIV, 2).cyl('y', 0, 0.09, 0, 0.4, 0.4, 0.045, 10); f.a(0); }
  function etoile(f, y) { f.c('#ffd23f', 0.3).l(L.FIXE).a(K.NIV, 2).cyl('y', 0, y, 0, 0.0, 0.06, 0.06, 5, 0).cyl('y', 0, y + 0.06, 0, 0.06, 0, 0.06, 5, 0); f.a(0); }
  var TOURS = {
    confettis: function (f) {
      plot(f); f.a(K.VISE, 0); sombre(f).boite(0, 0.13, -0.17, 0.2, 0.3, 0.05); f.boite(0, 0.13, 0.17, 0.2, 0.3, 0.05); f.a(K.VISE, 0.14);
      f.en(0, 0.4, 0, 0, 0.18, 0, function (g) { accent(g).cyl('x', -0.24, 0, 0, 0.11, 0.13, 0.34, 10); g.c('#fff4e4', 0.4).cyl('x', -0.12, 0, 0, 0.128, 0.132, 0.05, 10, 0); accent(g).cyl('x', 0.1, 0, 0, 0.13, 0.2, 0.2, 10, 0); g.c('#ffd23f', 0.4).cyl('x', 0.29, 0, 0, 0.205, 0.205, 0.03, 10, 0); g.c('#3a0f2c', 0.8).cyl('x', 0.26, 0, 0, 0.17, 0.17, 0.01, 10, 2); g.c('#35c8e8', 0.4).bille(-0.26, 0, 0, 0.09, 7, 4); });
      f.c('#ffd23f', 0.4).cyl('y', -0.08, 0.5, 0, 0.05, 0.11, 0.14, 7, 0); f.c('#7be88f', 0.5).cyl('y', -0.08, 0.6, 0, 0.09, 0.05, 0.05, 7, 2); f.a(0); etoile(f, 0.76);
    },
    mousse: function (f) {
      plot(f); f.c('#dff3f7', 0.2, 0.1).cyl('y', 0, 0.13, 0, 0.22, 0.22, 0.28, 11, 0); accent(f).cyl('y', 0, 0.2, 0, 0.226, 0.226, 0.08, 11, 0); f.c('#eafcff', 0.2).bille(0, 0.41, 0, 0.22, 11, 3, 0.6, true);
      f.a(K.RY, 0, 0, 2.2); accent(f).cyl('y', 0, 0.52, 0, 0.09, 0.07, 0.1, 8); for (var i = 0; i < 3; i++) f.en(0, 0.57, 0, i * 2 * PI / 3, 0, 0, function (g) { g.c('#b9c6d0', 0.3, 0.7).cyl('x', 0.04, 0, 0, 0.03, 0.03, 0.18, 6, 0); accent(g).cyl('x', 0.2, 0, 0, 0.035, 0.07, 0.08, 7, 2); g.c('#ffffff', 0.6).bille(0.29, 0, 0, 0.055, 6, 4); }); f.a(0); etoile(f, 0.72);
    },
    petards: function (f) {
      plot(f); f.c('#7a4a2a', 0.7).boite(0, 0.13, 0, 0.5, 0.1, 0.44, 0.02); f.a(K.VISE, 0.05);
      [[-0.1, -0.1], [-0.1, 0.1], [0.1, 0]].forEach(function (q, i) { f.en(q[0], 0.2, q[1], 0, -0.3, 0, function (g) { g.c(['#d8402f', '#2f7fd8', '#e8a21c'][i], 0.4).cyl('y', 0, 0, 0, 0.085, 0.085, 0.3, 9, 0); g.c('#ffe9a8', 0.4).cyl('y', 0, 0.06, 0, 0.09, 0.09, 0.04, 9, 0); g.c('#ffe9a8', 0.4).cyl('y', 0, 0.22, 0, 0.09, 0.09, 0.04, 9, 0); g.c('#241a22', 0.8).cyl('y', 0, 0.29, 0, 0.075, 0.075, 0.005, 9, 2); g.c('#ffb13a', 0.4).l(L.CHAUD).cyl('y', 0, 0.29, 0, 0.03, 0, 0.09, 6, 0); }); });
      f.a(0); accent(f).boite(-0.2, 0.23, 0, 0.06, 0.18, 0.4, 0.01); etoile(f, 0.72);
    },
    vigile: function (f) {
      plot(f); f.a(K.VISE, -0.22); f.en(0, 0.135, 0, 0, 0, 0, function () {
        var o = f.a; f.a = function (k, a, b, c) { return o.call(f, K.VISE, -0.22); }; // tout le corps avance d'un coup vers sa cible
        perso(f, { haut: '#1c2130', pant: '#151823', k: 1.25, chev: '#1c1410' }, function () { f.c('#f5f1e8', 0.6).boite(0.094, 0.48, 0, 0.012, 0.15, 0.09); accent(f).boite(0.102, 0.5, 0, 0.01, 0.12, 0.026); f.c('#14161d', 0.25).boite(0.088, 0.732, 0, 0.022, 0.034, 0.14); });
        accent(f, 0.6).bille(0.14, 0.42, 0.2, 0.1, 8, 5); f.bille(0.14, 0.42, -0.2, 0.1, 8, 5); f.c('#ffffff', 0.6).cyl('x', 0.03, 0.42, 0.2, 0.06, 0.06, 0.05, 7); f.cyl('x', 0.03, 0.42, -0.2, 0.06, 0.06, 0.05, 7);
        f.a = o;
      }); f.a(0); etoile(f, 1.06);
    }
  };

  /* ================= salles ================= */
  /* m : couleur du mur, b : bas de mur, s : style de sol, t : motif du mur, h : hauteur, lampe, bord : bande autour de la grille. */
  var SALLES = {
    planque: { m: '#8e5468', b: '#4d2b45', s: 'vinyle', t: 'brique', h: 2.5, lampe: '#ffc27a', sol: ['#75614f', '#67533f'], ciel: 1 },
    garage: { m: '#7d8a90', b: '#35586a', s: 'beton', t: 'parpaing', h: 2.9, lampe: '#ffd9a0', sol: ['#6b6d70', '#626467'], ciel: 1 },
    entrepot: { m: '#7f8f86', b: '#4a5a55', s: 'beton', t: 'tole', h: 3.6, lampe: '#ffcf90', sol: ['#6e6a62', '#65615a'], ciel: 1.2 },
    maison: { m: '#b98f62', b: '#6d4a34', s: 'parquet', t: 'papier', h: 2.5, lampe: '#ffc98a', sol: ['#8a5f3a', '#7b5231'], ciel: 1 },
    villa: { m: '#cbbfa6', b: '#8e7a5c', s: 'marbre', t: 'lisse', h: 3.1, lampe: '#ffdca6', sol: ['#a39a8c', '#8f8678'], ciel: 1.2 },
    usine: { m: '#8b5c46', b: '#3d4452', s: 'resine', t: 'brique', h: 4.2, lampe: '#ffcb8a', sol: ['#5f6b70', '#566267'], ciel: 1.4 }
  };
  var MARGE = 1.35;
  /* Décor d'une salle de w × h cases, centrée sur la grille. Renvoie { base, murs: [N, E, S, O], lampes, baies, H, X, Z }.
   * Un mur n'est affiché que si la caméra est du bon côté : il ne cache jamais la grille. */
  function salle(type, w, h) {
    var D = SALLES[type] || SALLES.planque, X = w / 2 + MARGE, Z = h / 2 + MARGE, H = D.h, baies = [], lampes = [], g = 1; function alea() { g = (g * 16807 + 11) % 2147483647; return g / 2147483647; }
    var base = forme(false, function (f) {
      f.c('#ffffff', D.s === 'marbre' || D.s === 'resine' ? 0.32 : 0.8).l(L.SOL).quad([-w / 2, 0, -h / 2], [w / 2, 0, -h / 2], [w / 2, 0, h / 2], [-w / 2, 0, h / 2], [0, 1, 0], [[0, 0], [w, 0], [w, h], [0, h]]);
      f.c(D.sol[1], 0.85).l(0); [[-X, -Z, X, -h / 2], [-X, h / 2, X, Z], [-X, -h / 2, -w / 2, h / 2], [w / 2, -h / 2, X, h / 2]].forEach(function (q) { f.quad([q[0], -0.004, q[1]], [q[2], -0.004, q[1]], [q[2], -0.004, q[3]], [q[0], -0.004, q[3]], [0, 1, 0]); });
      // bande de sécurité autour de la grille : morceaux jaunes et noirs en alternance
      var e = 0.13, pas = 0.5; [[-w / 2 - e, -h / 2 - e, w + 2 * e, e, 0], [-w / 2 - e, h / 2, w + 2 * e, e, 0], [-w / 2 - e, -h / 2, e, h, 1], [w / 2, -h / 2, e, h, 1]].forEach(function (q) { var l = q[4] ? q[3] : q[2], n = Math.max(1, Math.round(l / pas)), i; for (i = 0; i < n; i++) { f.c(i % 2 ? '#1c1822' : '#e0a81e', 0.7); var a = i * l / n, b = (i + 1) * l / n; if (q[4]) f.quad([q[0], 0.004, q[1] + a], [q[0] + e, 0.004, q[1] + a], [q[0] + e, 0.004, q[1] + b], [q[0], 0.004, q[1] + b], [0, 1, 0]); else f.quad([q[0] + a, 0.004, q[1]], [q[0] + b, 0.004, q[1]], [q[0] + b, 0.004, q[1] + e], [q[0] + a, 0.004, q[1] + e], [0, 1, 0]); } });
      // muret bas tout autour : reste visible quand un mur est coupé
      f.c(D.b, 0.7); f.boite(0, 0, -Z - 0.07, 2 * X + 0.28, 0.16, 0.14, 0.02); f.boite(0, 0, Z + 0.07, 2 * X + 0.28, 0.16, 0.14, 0.02); f.boite(-X - 0.07, 0, 0, 0.14, 0.16, 2 * Z, 0.02); f.boite(X + 0.07, 0, 0, 0.14, 0.16, 2 * Z, 0.02);
      // la dalle, vue en maquette
      f.c('#2a2233', 0.9); f.quad([-X - 0.14, 0, Z + 0.14], [X + 0.14, 0, Z + 0.14], [X + 0.14, -0.5, Z + 0.14], [-X - 0.14, -0.5, Z + 0.14], [0, 0, 1]); f.quad([-X - 0.14, 0, -Z - 0.14], [X + 0.14, 0, -Z - 0.14], [X + 0.14, -0.5, -Z - 0.14], [-X - 0.14, -0.5, -Z - 0.14], [0, 0, -1]);
      f.quad([-X - 0.14, 0, -Z - 0.14], [-X - 0.14, 0, Z + 0.14], [-X - 0.14, -0.5, Z + 0.14], [-X - 0.14, -0.5, -Z - 0.14], [-1, 0, 0]); f.quad([X + 0.14, 0, -Z - 0.14], [X + 0.14, 0, Z + 0.14], [X + 0.14, -0.5, Z + 0.14], [X + 0.14, -0.5, -Z - 0.14], [1, 0, 0]);
    });
    var murs = [0, 1, 2, 3].map(function (c) {
      var Lg = c % 2 ? 2 * Z : 2 * X, pose = [[0, -Z, 0], [X, 0, -PI / 2], [0, Z, PI], [-X, 0, PI / 2]][c];
      return forme(false, function (f) { f.en(pose[0], 0, pose[1], pose[2], 0, 0, function () { mur(f, Lg, c); }); });
    });
    /* Mur dans son propre repère : x le long du mur, z vers l'intérieur. */
    function mur(f, l, c) {
      var fen = [], n, i, porte = c === 0 ? null : c === 3 ? 0 : null, large = { planque: 1.5, garage: 1.7, entrepot: 2.2, maison: 1.2, villa: 1.5, usine: 2.3 }[type] || 1.5, y0 = { planque: 1.05, garage: 1.25, entrepot: 1.9, maison: 0.85, villa: 0.55, usine: 1.45 }[type] || 1, y1 = H - 0.4, ecart = large + ({ usine: 0.55, villa: 1.2, entrepot: 1.3 }[type] || 1.5);
      n = Math.max(1, Math.floor((l - 0.8) / ecart)); if (c !== 0 && porte === 0) n = Math.max(0, Math.floor((l / 2 - 1.4) / ecart)) * 2;
      for (i = 0; i < n; i++) { var u = porte === 0 && c !== 0 ? (i < n / 2 ? -l / 2 + 0.3 + (i + 0.5) * ecart : l / 2 - 0.3 - (i - n / 2 + 0.5) * ecart) : (i - (n - 1) / 2) * ecart; fen.push([u - large / 2, u + large / 2]); }
      fen.sort(function (a, b) { return a[0] - b[0]; });
      function pan(u0, u1, a, b) { if (u1 - u0 < 0.01 || b - a < 0.01) return; f.quad([u0, a, 0], [u1, a, 0], [u1, b, 0], [u0, b, 0], [0, 0, 1], [[u0, a], [u1, a], [u1, b], [u0, b]]); }
      f.c(D.m, 0.85).l(L.MUR); pan(-l / 2, l / 2, 0.55, y0); pan(-l / 2, l / 2, y1, H); var x = -l / 2; fen.forEach(function (q) { pan(x, q[0], y0, y1); x = q[1]; }); pan(x, l / 2, y0, y1);
      f.c(D.b, 0.7).l(0).boite(0, 0, 0.03, l, 0.55, 0.06); f.c(D.b, 0.6).boite(0, H, -0.04, l + 0.2, 0.1, 0.22); f.boite(0, 0.55, 0.045, l, 0.05, 0.1, 0.01);
      var cadre = { villa: '#d8b46a', maison: '#e8dcc4', planque: '#3a2a3c' }[type] || '#39424d';
      fen.forEach(function (q) {
        var m = (q[0] + q[1]) / 2, r = (m / 14 + c * 0.27 + 10) % 1, du = large / 14; baies.push([c, m, large]);
        f.c('#ffffff', 0.2).l(L.VILLE).quad([q[0], y0, -0.06], [q[1], y0, -0.06], [q[1], y1, -0.06], [q[0], y1, -0.06], [0, 0, 1], [[r, 0.06], [r + du, 0.06], [r + du, 0.06 + (y1 - y0) / 3.4], [r, 0.06 + (y1 - y0) / 3.4]]);
        f.c(cadre, 0.45, 0.2).l(0).boite(m, y0 - 0.05, 0.04, large + 0.16, 0.07, 0.2, 0.01); f.boite(m, y1, 0.01, large + 0.12, 0.07, 0.08); f.boite(q[0], y0, 0.01, 0.07, y1 - y0, 0.09); f.boite(q[1], y0, 0.01, 0.07, y1 - y0, 0.09);
        var nb = type === 'usine' ? 4 : type === 'entrepot' ? 3 : 2; for (var k = 1; k < nb; k++) f.boite(q[0] + large * k / nb, y0, -0.03, 0.04, y1 - y0, 0.04); if (type !== 'garage') f.boite(m, y0 + (y1 - y0) * 0.6, -0.03, large, 0.04, 0.04);
      });
      // porte sur la rue, au milieu du mur gauche
      if (c === 3) { f.c('#2c2431', 0.7).boite(0, 0, 0.04, 1.15, 1.75, 0.1); f.c({ villa: '#f0e4c8', maison: '#3f6f63', garage: '#c9762e', entrepot: '#c9a02e', usine: '#b8862c' }[type] || '#d6337c', 0.45).boite(0, 0, 0.08, 0.95, 1.62, 0.08); f.c('#221c28', 0.4).boite(0, 1.0, 0.125, 0.5, 0.36, 0.01); f.c(OR, 0.25, 0.9).bille(0.36, 0.78, 0.15, 0.045, 6, 4); f.c('#50e890', 0.4).l(L.FIXE).boite(0, 1.83, 0.06, 0.5, 0.16, 0.05); f.l(0); }
      deco(f, l, c, fen);
    }
    function etagere(f, u, l, h, tons) { // rayonnage chargé
      f.c('#4b5566', 0.5, 0.5); [-1, 1].forEach(function (s) { f.boite(u + s * l / 2, 0, 0.12, 0.05, h, 0.05); f.boite(u + s * l / 2, 0, 0.5, 0.05, h, 0.05); }); var n = Math.round(h / 0.62), i, x;
      for (i = 0; i < n; i++) { var y = 0.12 + i * 0.6; f.c('#c4752c', 0.5).boite(u, y, 0.31, l, 0.05, 0.46); for (x = -l / 2 + 0.2; x < l / 2 - 0.15; x += 0.34) if (alea() < 0.78) { var s = 0.2 + alea() * 0.1; f.c(tons[Math.floor(alea() * tons.length)], 0.8).boite(u + x, y + 0.05, 0.31, s, s * (0.7 + alea() * 0.5), 0.3); } }
    }
    function plante(f, u, z, k) { f.c('#b06a44', 0.8).cyl('y', u, 0, z, 0.13 * k, 0.17 * k, 0.26 * k, 8); f.c('#3f8a4a', 0.8); for (var i = 0; i < 7; i++) { var a = i * 0.9; f.barre([u, 0.24 * k, z], [u + Math.cos(a) * 0.26 * k, (0.62 + (i % 3) * 0.13) * k, z + Math.sin(a) * 0.26 * k], 0.045 * k, 4, 0.004); } }
    function deco(f, l, c, fen) {
      var u, i, trous = [], x = -l / 2 + 0.2; fen.forEach(function (q) { trous.push([(x + q[0]) / 2, q[0] - x]); x = q[1]; }); trous.push([(x + l / 2 - 0.2) / 2, l / 2 - 0.2 - x]);
      function mi(k) { return trous[Math.max(0, Math.min(trous.length - 1, k))][0]; }
      if (type === 'planque') {
        if (c === 0) { f.c('#ff4f9e', 0.4).l(L.LAMPE); [[-0.5, 0.05], [-0.22, 0.4], [0.02, 0.05]].forEach(function (q, k) { }); f.boite(0, H - 0.26, 0.08, 1.5, 0.05, 0.04); f.c('#5ee8ff', 0.4).l(L.LAMPE).boite(0, H - 0.36, 0.08, 1.1, 0.04, 0.04); f.l(0); etagere(f, mi(0) - 0.1, 0.9, 1.9, ['#b98750', '#8f6a9c', '#c9a96a', '#5e7fa3']); etagere(f, mi(9) + 0.1, 0.9, 1.9, ['#b98750', '#c9594f', '#c9a96a', '#5f9a78']); }
        if (c === 1) { f.c('#4a6fa8', 0.7).boite(0, 0, 0.35, 1.3, 0.34, 0.55, 0.05); f.boite(0, 0.34, 0.14, 1.3, 0.34, 0.2, 0.05); f.c('#e2b34a', 0.8).boite(-0.35, 0.34, 0.36, 0.34, 0.12, 0.3, 0.04); plante(f, 1.05, 0.32, 1.1); }
        if (c === 2) etagere(f, 0, 1.4, 1.5, ['#b98750', '#8f6a9c', '#c9a96a']);
      } else if (type === 'garage') {
        if (c === 0) { f.c('#2f6a80', 0.5).boite(mi(0), 0, 0.3, 0.9, 0.8, 0.5, 0.02); f.c('#d9483a', 0.45).boite(mi(9), 0, 0.3, 0.8, 0.95, 0.5, 0.03); for (i = 0; i < 4; i++) f.c('#8f2a22', 0.5).boite(mi(9), 0.12 + i * 0.2, 0.56, 0.7, 0.03, 0.02); f.c('#c9d0d6', 0.3, 0.8); for (i = 0; i < 5; i++) f.boite(mi(0) - 0.35 + i * 0.17, 1.2, 0.05, 0.035, 0.4 - (i % 3) * 0.08, 0.03); }
        if (c === 1) { f.c('#aab2b8', 0.4, 0.6).boite(0, 0, 0.05, 2.3, 2.2, 0.06); f.c('#7d868d', 0.5, 0.5); for (i = 0; i < 9; i++) f.boite(0, 0.1 + i * 0.23, 0.085, 2.2, 0.03, 0.03); [-1, 1].forEach(function (s) { f.c('#17181d', 0.85); for (i = 0; i < 3; i++) f.cyl('y', s * 1.6, i * 0.19, 0.42, 0.27, 0.27, 0.17, 11); }); }
        if (c === 2) etagere(f, 0, 1.6, 1.5, ['#c9594f', '#5e7fa3', '#d6a13a']);
      } else if (type === 'entrepot') {
        if (c === 0 || c === 2) for (i = 0; i < trous.length; i += 1) { if (trous[i][1] < 0.5) continue; etagere(f, mi(i), Math.min(1.2, trous[i][1] + 0.5), 1.8, ['#b98750', '#a9743f', '#8d9aa5', '#c9a96a', '#5f8a78']); }
        if (c === 1) { f.c('#c9a02e', 0.5).boite(0, 0, 0.05, 2.6, 2.7, 0.08); f.c('#a8841f', 0.5); for (i = 0; i < 10; i++) f.boite(0, 0.1 + i * 0.26, 0.095, 2.5, 0.03, 0.03); f.c('#e8733f', 0.5).boite(1.9, 0.12, 0.55, 0.7, 0.45, 0.5, 0.04); f.boite(1.75, 0.57, 0.55, 0.3, 0.5, 0.45, 0.03); f.c('#9aa3ad', 0.4, 0.7).boite(2.3, 0.05, 0.55, 0.07, 1.2, 0.4); f.c('#17181d', 0.8).cyl('z', 1.7, 0.13, 0.3, 0.13, 0.13, 0.5, 9); f.cyl('z', 2.1, 0.13, 0.3, 0.13, 0.13, 0.5, 9); }
      } else if (type === 'maison') {
        if (c === 0) { plante(f, mi(0), 0.4, 1.2); f.c('#7a4a2a', 0.6).boite(mi(9), 0, 0.28, 0.9, 1.0, 0.45, 0.02); for (i = 0; i < 3; i++) f.c(['#d6497f', '#e2b34a', '#4d8fc4'][i], 0.6).boite(mi(9) - 0.25 + i * 0.25, 1.0, 0.28, 0.12, 0.2 + i * 0.05, 0.12, 0.02); }
        if (c === 1) { f.c('#8c3b4a', 0.8).boite(0, 0, 0.38, 1.6, 0.36, 0.6, 0.06); f.boite(0, 0.36, 0.14, 1.6, 0.38, 0.22, 0.06); f.c('#c4933a', 0.3, 0.8).boite(0, 1.45, 0.03, 0.9, 0.6, 0.05); f.c('#4d8fa4', 0.7).boite(0, 1.5, 0.06, 0.78, 0.5, 0.01); plante(f, 1.25, 0.36, 1); }
        if (c === 2) { f.c('#7a4a2a', 0.6).boite(0, 0, 0.26, 1.4, 1.4, 0.4, 0.02); }
      } else if (type === 'villa') {
        for (i = 0; i < trous.length; i++) { u = mi(i); f.c('#e2d8c4', 0.4).cyl('y', u, 0.12, 0.26, 0.13, 0.115, H - 0.4, 10, 0); f.c('#cfa14a', 0.25, 0.9).boite(u, 0, 0.26, 0.36, 0.14, 0.36, 0.02); f.boite(u, H - 0.28, 0.26, 0.36, 0.14, 0.36); }
        if (c === 0 || c === 2) for (i = 0; i < fen.length; i++) if (i % 2 === 0) plante(f, (fen[i][0] + fen[i][1]) / 2, 0.42, 1.25);
      } else {
        for (i = 0; i < trous.length; i++) f.c('#3f4a5c', 0.45, 0.5).boite(mi(i), 0, 0.1, 0.2, H, 0.2);
        f.c('#a8522e', 0.4, 0.6).cyl('x', -l / 2, H - 0.42, 0.22, 0.07, 0.07, l, 7, 0); f.c('#5f8a78', 0.4, 0.5).cyl('x', -l / 2, H - 0.62, 0.2, 0.05, 0.05, l, 7, 0);
        if (c === 0) for (i = -1; i <= 1; i += 2) { f.c('#b8bfc6', 0.3, 0.8).cyl('y', i * l * 0.3, 0, 0.55, 0.42, 0.42, 1.25, 14, 0); f.bille(i * l * 0.3, 1.25, 0.55, 0.42, 14, 3, 0.4, true); f.c('#c4933a', 0.35, 0.8).cyl('y', i * l * 0.3, 0.4, 0.55, 0.43, 0.43, 0.06, 14, 0); }
        if (c === 1 || c === 2) etagere(f, 0, 2.2, 1.6, ['#b98750', '#8d9aa5', '#c9594f', '#c9a96a']);
      }
    }
    // suspensions : une tous les 4 à 5 cases, au ras du mur du fond pour ne rien cacher
    var nx = Math.max(2, Math.round(w / 4.5)), nz = Math.max(1, Math.round(h / 5)), i, j; for (i = 0; i < nx; i++) for (j = 0; j < nz; j++) lampes.push([(i + 0.5) * w / nx - w / 2, (j + 0.5) * h / nz - h / 2]);
    return { base: base, murs: murs, lampes: lampes, baies: baies, H: H, X: X, Z: Z, def: D };
  }

  /* ================= cour du plan de défense ================= */
  /* cases : ensemble « x,y » du passage ; P : tracé. Repère : centre du plan à l'origine. */
  function cour(GW, GH, P, pris) {
    var planque = null, C = forme(false, function (f) {
      var X = GW / 2, Z = GH / 2, x, y, i, g = 7; function alea() { g = (g * 16807 + 11) % 2147483647; return g / 2147483647; }
      f.c('#3b3346', 0.9).quad([-X - 1.2, -0.06, -Z - 1.2], [X + 1.2, -0.06, -Z - 1.2], [X + 1.2, -0.06, Z + 1.2], [-X - 1.2, -0.06, Z + 1.2], [0, 1, 0]);
      for (y = 0; y < GH; y++) for (x = 0; x < GW; x++) {
        var cx = x + 0.5 - X, cz = y + 0.5 - Z;
        if (pris[x + ',' + y]) { f.c((x + y) % 2 ? '#43454f' : '#474954', 0.9).quad([cx - 0.5, 0, cz - 0.5], [cx + 0.5, 0, cz - 0.5], [cx + 0.5, 0, cz + 0.5], [cx - 0.5, 0, cz + 0.5], [0, 1, 0]); continue; }
        f.c((x + y) % 2 ? '#4f6f3a' : '#587a42', 0.9).boite(cx, 0, cz, 0.96, 0.07, 0.96, 0.02); f.c('#6f6a68', 0.8).boite(cx, 0.07, cz, 0.6, 0.008, 0.6); // dalle où poser une défense
      }
      // bordures et flèches du passage
      for (i = 0; i < P.length - 1; i++) { var a = P[i], b = P[i + 1], n = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]), sx = Math.sign(b[0] - a[0]), sy = Math.sign(b[1] - a[1]); for (var k = 1; k <= n; k++) { var px = a[0] + sx * (k - 0.5) + 0.5 - X, pz = a[1] + sy * (k - 0.5) + 0.5 - Z; f.c('#d8a83a', 0.8).en(px, 0.006, pz, Math.atan2(-sy, sx), 0, 0, function (q) { q.quad([-0.08, 0, -0.14], [0.02, 0, -0.14], [0.12, 0, 0], [0.02, 0, 0], [0, 1, 0]); q.quad([0.02, 0, 0], [0.12, 0, 0], [0.02, 0, 0.14], [-0.08, 0, 0.14], [0, 1, 0]); }); } }
      // palissade, avec l'entrée de la rue ouverte
      var S = P[0], E = P[P.length - 1];
      function poteaux(x0, z0, x1, z1) { var l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 0.5)); for (var j = 0; j < n; j++) { var u = (j + 0.5) / n, vx = x0 + (x1 - x0) * u, vz = z0 + (z1 - z0) * u, ry = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : PI / 2; f.c(j % 2 ? '#7d5a3c' : '#8a6544', 0.85).en(vx, 0, vz, ry, 0, 0, function (q) { q.boite(0, 0, 0, l / n - 0.03, 0.42 + (j % 3) * 0.03, 0.06, 0.01); }); } }
      poteaux(-X - 0.35, -Z - 0.35, X + 0.35, -Z - 0.35); poteaux(-X - 0.35, -Z - 0.35, -X - 0.35, S[1] - Z - 0.05); poteaux(-X - 0.35, S[1] + 1.05 - Z, -X - 0.35, Z + 0.35);
      // rue et fourgon de la brigade, côté entrée
      var ez = S[1] + 0.5 - Z; f.c('#393b45', 0.9).quad([-X - 1.2, -0.002, ez - 0.5], [-X, -0.002, ez - 0.5], [-X, -0.002, ez + 0.5], [-X - 1.2, -0.002, ez + 0.5], [0, 1, 0]);
      f.en(-X - 1.0, 0, ez, 0.0, 0, 0, function (q) { q.c('#24408c', 0.35, 0.1).boite(-0.1, 0.12, 0, 0.8, 0.5, 0.62, 0.05); q.c('#e8edf4', 0.4).boite(-0.1, 0.3, 0, 0.81, 0.12, 0.63); q.c('#1a2434', 0.12, 0.4).boite(0.3, 0.42, 0, 0.012, 0.15, 0.5); q.c('#3a7bff', 0.3).l(L.GYRO).boite(-0.05, 0.62, -0.13, 0.12, 0.09, 0.2, 0.02); q.c('#ff3a3a', 0.3).l(L.GYRO).a(0, 0, 0, 1).boite(-0.05, 0.62, 0.13, 0.12, 0.09, 0.2, 0.02); q.a(0); q.c('#17181d', 0.8).cyl('z', -0.35, 0.12, -0.33, 0.12, 0.12, 0.66, 9); q.cyl('z', 0.15, 0.12, -0.33, 0.12, 0.12, 0.66, 9); });
      // la planque à défendre : façade, porte éclairée et réserve
      var pz2 = E[1] + 0.5 - Z; f.c('#4d2b45', 0.7).boite(X + 0.6, 0, pz2, 0.9, 0.1, 3.0, 0.02); planque = forme(false, function (f) { f.en(X + 0.05, 0, pz2, 0, 0, 0, function (q) {
        q.c('#8e5468', 0.85).boite(0.55, 0, 0, 0.9, 1.75, 3.0, 0.04); q.c('#4d2b45', 0.7).boite(0.55, 1.75, 0, 1.0, 0.12, 3.1); q.c('#5f6875', 0.5, 0.5).boite(0.6, 1.87, 0.7, 0.4, 0.25, 0.5, 0.02); q.c('#7a4038', 0.8).boite(0.6, 1.87, -0.9, 0.25, 0.5, 0.25); q.c('#d6337c', 0.6).en(0.02, 1.0, 0, 0, -0.5, 0, function (z) { z.boite(-0.16, 0, 0, 0.36, 0.03, 1.1); }); q.c('#2c2431', 0.7).boite(0.085, 0, 0, 0.05, 0.95, 0.8); q.c('#ffcf80', 0.5).l(L.FIXE).boite(0.055, 0, 0, 0.02, 0.86, 0.66); q.c('#ff4f9e', 0.4).l(L.NEON === 9 ? L.FIXE : L.FIXE).boite(0.05, 1.12, 0, 0.05, 0.05, 1.3); q.c('#5ee8ff', 0.4).l(L.FIXE).boite(0.05, 1.03, 0, 0.05, 0.03, 0.95); q.l(0);
        [-0.95, 0.95].forEach(function (z) { q.c('#ffd99a', 0.4).l(L.FIXE).boite(0.085, 0.55, z, 0.03, 0.5, 0.4); q.c('#3a2a3c', 0.5).l(0).boite(0.075, 0.78, z, 0.04, 0.03, 0.42); q.boite(0.075, 0.55, z, 0.04, 0.5, 0.03); });
      }); });
      f.c(OR, 0.2, 0.95); for (i = 0; i < 7; i++) f.boite(X - 0.3 + (i % 3) * 0.14, Math.floor(i / 3) * 0.055, pz2 - 0.36 + (i % 2) * 0.05, 0.13, 0.05, 0.07);
      // végétation et objets du décor, hors des cases
      for (i = 0; i < 9; i++) { var bx = -X + 0.8 + i * (GW - 1.6) / 8, k2 = 0.8 + alea() * 0.5; f.c('#6b4a30', 0.9).cyl('y', bx, 0, -Z - 0.8, 0.05 * k2, 0.04 * k2, 0.4 * k2, 5, 0); f.c(i % 2 ? '#3f7a45' : '#4c8a4a', 0.85).bille(bx, 0.62 * k2, -Z - 0.8, 0.32 * k2, 7, 4, 1.05); }
      [[-X + 2.2, Z + 0.75], [X - 1.6, Z + 0.7], [0.4, Z + 0.8]].forEach(function (q, j) { f.c('#a9743f', 0.8).boite(q[0], 0, q[1], 0.42, 0.34, 0.42, 0.01); f.c('#7d5229', 0.8).boite(q[0], 0.14, q[1], 0.435, 0.05, 0.435); if (j === 1) f.c('#b98750', 0.8).boite(q[0] + 0.05, 0.34, q[1], 0.3, 0.24, 0.3, 0.01); });
    });
    C.planque = planque; return C; // la façade est à part : cachée quand la caméra passe derrière
  }

  return {
    LUM: LUM, ANIM: ANIM, Forme: Forme, forme: forme, TAPIS_H: TAPIS_H, MARGE: MARGE, ROLES: ROLES, SALLES: SALLES, rgb: rgb,
    MACHINES: MACH, OBJETS: OBJ, GENS: GENS, TOURS: TOURS,
    machine: function (t, simple) { return MACH[t] ? forme(true, MACH[t], simple) : null; }, tapis: { droit: tapisDroit, g: function () { return virage(-1); }, d: function () { return virage(1); } },
    objet: function (k, simple) { return OBJ[k] ? forme(false, OBJ[k], simple) : null; }, gens: function (k) { return forme(false, GENS[k]); }, tour: function (k) { return forme(true, TOURS[k]); }, salle: salle, cour: cour
  };
})();
