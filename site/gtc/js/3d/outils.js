/* Grand Thune City 3D — « outils » : ce que tous les décors partagent, quelle que soit la région ou l'époque.
 * Tirages au sort répétables, couleurs, lots de géométrie fusionnée, toiles et bruits pour peindre les textures, repères de façade.
 * GTC3D.outils(ctx) rend un jeu d'outils neuf : chaque décor peut compléter ses lots (voir « maille » dans monde.js et kit-rue.js) sans gêner les autres.
 */
GTC3D.outils = function (ctx) {
  'use strict';
  var THREE = ctx.THREE, SOL = ctx.TROTTOIR, PI = Math.PI, O = {};
  var aniso = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy ? ctx.renderer.capabilities.getMaxAnisotropy() : 4);

  function alea(graine) { var s = (graine * 2654435761 >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function pris(r, tab) { return tab[Math.floor(r() * tab.length) % tab.length]; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  var cacheCol = {};
  /* Couleur de sommet linéaire à partir d'un code hexadécimal ; k assombrit (<1) ou éclaircit (>1). */
  function C(hex, k) {
    var cle = hex + (k || 1); if (cacheCol[cle]) return cacheCol[cle];
    var c = new THREE.Color(hex).convertSRGBToLinear(), m = k || 1;
    return (cacheCol[cle] = [Math.min(1, c.r * m), Math.min(1, c.g * m), Math.min(1, c.b * m)]);
  }
  function mul(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
  function melange(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  var BLANC = [1, 1, 1];

  /* ---------- lots : géométrie fusionnée ---------- */
  function Lot(ech) { this.p = []; this.n = []; this.u = []; this.c = []; this.g = []; this.i = []; this.f = []; this.fin = 0; this.ech = ech || 64; }
  /* fin : 1 pour un petit détail (moins de 3 unités de large, petite boule), invisible au loin */
  Lot.prototype.s = function (x, y, z, nx, ny, nz, u, v, c, g) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); this.g.push(g || 0); this.f.push(this.fin); return this.p.length / 3 - 1; };
  Lot.prototype.tri = function (a, b, c) { this.i.push(a, b, c); };
  /* Quadrilatère a,b,c,d (sens direct vu de face), uv donnés par coins (u0,v0) → (u1,v1). */
  Lot.prototype.quad = function (a, b, c, d, u0, v0, u1, v1, bas, haut, g) {
    var ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = d[0] - a[0], fy = d[1] - a[1], fz = d[2] - a[2];
    if (Math.abs(fx) + Math.abs(fy) + Math.abs(fz) < 1e-6) { fx = c[0] - a[0]; fy = c[1] - a[1]; fz = c[2] - a[2]; }
    var nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    haut = haut || bas; var av = this.fin, l1 = Math.abs(ex) + Math.abs(ey) + Math.abs(ez), l2 = Math.abs(fx) + Math.abs(fy) + Math.abs(fz); if (l1 < 3 || l2 < 3 || l1 + l2 < 20) this.fin = 1;
    var i = this.s(a[0], a[1], a[2], nx, ny, nz, u0, v0, bas, g); this.s(b[0], b[1], b[2], nx, ny, nz, u1, v0, bas, g);
    this.s(c[0], c[1], c[2], nx, ny, nz, u1, v1, haut, g); this.s(d[0], d[1], d[2], nx, ny, nz, u0, v1, haut, g);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); this.fin = av;
  };
  /* Triangle libre avec uv planaires. */
  Lot.prototype.trig = function (a, b, c, col, g) {
    var e = this.ech; this.quadUV(a, b, c, c, [a[0] / e + a[2] / e, a[1] / e], [b[0] / e + b[2] / e, b[1] / e], [c[0] / e + c[2] / e, c[1] / e], [c[0] / e, c[1] / e], col, g, true);
  };
  Lot.prototype.quadUV = function (a, b, c, d, ta, tb, tc, td, col, g, tri) {
    var ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2];
    var nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    var i = this.s(a[0], a[1], a[2], nx, ny, nz, ta[0], ta[1], col, g); this.s(b[0], b[1], b[2], nx, ny, nz, tb[0], tb[1], col, g); this.s(c[0], c[1], c[2], nx, ny, nz, tc[0], tc[1], col, g);
    this.i.push(i, i + 1, i + 2); if (tri) return;
    this.s(d[0], d[1], d[2], nx, ny, nz, td[0], td[1], col, g); this.i.push(i, i + 2, i + 3);
  };
  /* Boîte alignée. faces : 1 dessous, 2 dessus, 4 -x, 8 +x, 16 -z, 32 +z (62 = sans dessous). */
  Lot.prototype.boite = function (x0, h0, z0, x1, h1, z1, col, faces, g) {
    var e = this.ech, f = faces == null ? 62 : faces;
    if (f & 2) this.quad([x0, h1, z1], [x1, h1, z1], [x1, h1, z0], [x0, h1, z0], x0 / e, -z1 / e, x1 / e, -z0 / e, col, null, g);
    if (f & 1) this.quad([x0, h0, z0], [x1, h0, z0], [x1, h0, z1], [x0, h0, z1], x0 / e, z0 / e, x1 / e, z1 / e, col, null, g);
    if (f & 32) this.quad([x0, h0, z1], [x1, h0, z1], [x1, h1, z1], [x0, h1, z1], x0 / e, h0 / e, x1 / e, h1 / e, col, null, g);
    if (f & 16) this.quad([x1, h0, z0], [x0, h0, z0], [x0, h1, z0], [x1, h1, z0], -x1 / e, h0 / e, -x0 / e, h1 / e, col, null, g);
    if (f & 8) this.quad([x1, h0, z1], [x1, h0, z0], [x1, h1, z0], [x1, h1, z1], -z1 / e, h0 / e, -z0 / e, h1 / e, col, null, g);
    if (f & 4) this.quad([x0, h0, z0], [x0, h0, z1], [x0, h1, z1], [x0, h1, z0], z0 / e, h0 / e, z1 / e, h1 / e, col, null, g);
  };
  /* Tronc de cône vertical à n côtés ; chapeau : 1 dessus, 2 dessous. */
  Lot.prototype.cyl = function (cx, cz, r0, r1, h0, h1, n, col, chapeau, g, dephase, rep) {
    var i, a, b, d = dephase || 0, e = this.ech, k = rep || Math.max(1, Math.round(2 * PI * r0 / e)), pente = (r0 - r1) / Math.max(1e-6, h1 - h0), base, l = Math.sqrt(1 + pente * pente);
    base = this.p.length / 3; var av = this.fin; if (Math.max(r0, r1) < 7 || (Math.abs(h1 - h0) < 3 && r0 < 16)) this.fin = 1;
    for (i = 0; i <= n; i++) { a = d - i / n * 2 * PI; var ca = Math.cos(a), sa = Math.sin(a); this.s(cx + ca * r0, h0, cz + sa * r0, ca / l, pente / l, sa / l, i / n * k, h0 / e, col, g); this.s(cx + ca * r1, h1, cz + sa * r1, ca / l, pente / l, sa / l, i / n * k, h1 / e, col, g); }
    for (i = 0; i < n; i++) { b = base + i * 2; this.i.push(b, b + 2, b + 3, b, b + 3, b + 1); }
    if (chapeau & 1) this.disque(cx, cz, r1, h1, n, col, g, d);
    if (chapeau & 2) this.disque(cx, cz, r0, h0, n, col, g, d, true); this.fin = av;
  };
  Lot.prototype.disque = function (cx, cz, r, h, n, col, g, d, dessous) {
    var e = this.ech, c = this.s(cx, h, cz, 0, dessous ? -1 : 1, 0, cx / e, -cz / e, col, g), i;
    for (i = 0; i <= n; i++) { var a = (d || 0) - i / n * 2 * PI, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; this.s(x, h, z, 0, dessous ? -1 : 1, 0, x / e, -z / e, col, g); }
    for (i = 1; i <= n; i++) if (dessous) this.i.push(c, c + i + 1, c + i); else this.i.push(c, c + i, c + i + 1);
  };
  /* Anneau plat (r0 intérieur, r1 extérieur). */
  Lot.prototype.anneau = function (cx, cz, r0, r1, h, n, col, g) {
    for (var i = 0; i < n; i++) { var a = -i / n * 2 * PI, b = -(i + 1) / n * 2 * PI; this.quad([cx + Math.cos(a) * r1, h, cz + Math.sin(a) * r1], [cx + Math.cos(b) * r1, h, cz + Math.sin(b) * r1], [cx + Math.cos(b) * r0, h, cz + Math.sin(b) * r0], [cx + Math.cos(a) * r0, h, cz + Math.sin(a) * r0], 0, 0, 1, 1, col, null, g); }
  };
  /* Ellipsoïde orientable (rot autour de Y). */
  Lot.prototype.boule = function (cx, cy, cz, rx, ry, rz, n, m, col, rot, g, penche) {
    var av = this.fin; if (Math.max(rx, ry, rz) < 11) this.fin = 1;
    var feuille = O.verts && O.verts.indexOf(col) >= 0; if (feuille) { n += 3; m += 2; } // buisson : bosses irrégulières, dessous sombre, dessus éclairci
    var base = this.p.length / 3, i, j, cr = Math.cos(rot || 0), sr = Math.sin(rot || 0), cp = Math.cos(penche || 0), sp = Math.sin(penche || 0);
    for (j = 0; j <= m; j++) for (i = 0; i <= n; i++) {
      var t = j / m * PI, a = -i / n * 2 * PI, x = Math.sin(t) * Math.cos(a), y = Math.cos(t), z = Math.sin(t) * Math.sin(a), nx = x / rx, ny = y / ry, nz = z / rz, l = Math.sqrt(nx * nx + ny * ny + nz * nz); nx /= l; ny /= l; nz /= l;
      var ton = col; if (feuille) { var hz = Math.sin((i % n) * 12.9 + j * 78.2 + cx * 0.37 + cz * 0.53) * 43758.5; hz -= Math.floor(hz); var bo = j && j < m ? 0.76 + 0.42 * hz : 1; x *= bo; y *= bo; z *= bo; ton = mul(col, (0.36 + 0.3 * (y + 1)) * (0.8 + 0.36 * hz)); }
      x *= rx; y *= ry; z *= rz; var x1 = x * cp - y * sp, y1 = x * sp + y * cp, n1 = nx * cp - ny * sp, n2 = nx * sp + ny * cp;
      this.s(cx + x1 * cr - z * sr, cy + y1, cz + x1 * sr + z * cr, n1 * cr - nz * sr, n2, n1 * sr + nz * cr, i / n * 2, 1 - j / m, ton, g);
    }
    for (j = 0; j < m; j++) for (i = 0; i < n; i++) { var a0 = base + j * (n + 1) + i, b0 = a0 + n + 1; if (j) this.i.push(a0, b0, a0 + 1); if (j < m - 1) this.i.push(a0 + 1, b0, b0 + 1); } this.fin = av;
  };
  /* Barre entre deux points, section carrée. */
  Lot.prototype.barre = function (a, b, r, col, g) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l;
    var ux, uy, uz; if (Math.abs(dy) > 0.9) { ux = 1; uy = 0; uz = 0; } else { ux = 0; uy = 1; uz = 0; }
    var wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux, m = Math.sqrt(wx * wx + wy * wy + wz * wz); wx /= m; wy /= m; wz /= m;
    ux = wy * dz - wz * dy; uy = wz * dx - wx * dz; uz = wx * dy - wy * dx;
    function pt(o, s, t) { return [o[0] + (wx * s + ux * t) * r, o[1] + (wy * s + uy * t) * r, o[2] + (wz * s + uz * t) * r]; }
    var S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (var i = 0; i < 4; i++) { var s0 = S[i], s1 = S[(i + 1) % 4]; this.quad(pt(a, s1[0], s1[1]), pt(a, s0[0], s0[1]), pt(b, s0[0], s0[1]), pt(b, s1[0], s1[1]), 0, 0, r * 2 / this.ech, l / this.ech, col, null, g); }
  };
  Lot.prototype.triangles = function () { return this.i.length / 3; };
  Lot.prototype.vider = function () { this.p = []; this.n = []; this.u = []; this.c = []; this.g = []; this.i = []; this.f = []; };

  /* ---------- toiles ---------- */
  function toile(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; } // toile en mémoire centrale : sinon chaque lecture attend que la carte graphique ait fini ses compilations
  function texture(c, srgb, repete) {
    var t = new THREE.CanvasTexture(c); t.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding; t.anisotropy = aniso;
    if (repete !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; t.jetable = true; return t; // jetable : voir « rendreCopies » (chantier.js)
  }
  /* Bruit de valeur répétable, plusieurs octaves : tableau 0-1 de n × n. */
  function bruit(n, base, oct, r) {
    var out = new Float32Array(n * n), amp = 1, som = 0, o, x, y;
    for (o = 0; o < oct; o++) {
      var g = base << o, gr = new Float32Array(g * g); for (x = 0; x < g * g; x++) gr[x] = r();
      for (y = 0; y < n; y++) { var fy = y / n * g, y0 = fy | 0, ky = fy - y0; ky = ky * ky * (3 - 2 * ky); var l0 = y0 % g * g, l1 = (y0 + 1) % g * g; for (x = 0; x < n; x++) { var fx = x / n * g, x0 = fx | 0, kx = fx - x0, x1 = (x0 + 1) % g; kx = kx * kx * (3 - 2 * kx); out[y * n + x] += amp * ((gr[l0 + x0] * (1 - kx) + gr[l0 + x1] * kx) * (1 - ky) + (gr[l1 + x0] * (1 - kx) + gr[l1 + x1] * kx) * ky); } }
      som += amp; amp *= 0.55;
    }
    for (x = 0; x < n * n; x++) out[x] /= som; return out;
  }
  /* Remplit une toile : couleur de base ± bruit doux ± grain fin. */
  function matiere(c, col, doux, grain, base, r) {
    var g = c.getContext('2d'), n = c.width, im = g.createImageData(n, n), b = bruit(n, base || 4, 5, r), k, d = im.data, v, c0 = parseInt(col.slice(1), 16), R = c0 >> 16, G = c0 >> 8 & 255, B = c0 & 255;
    for (k = 0; k < n * n; k++) { v = 1 + (b[k] - 0.5) * doux + (r() - 0.5) * grain; d[k * 4] = R * v; d[k * 4 + 1] = G * v; d[k * 4 + 2] = B * v; d[k * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return g;
  }
  /* Ajoute du bruit par-dessus un dessin. */
  function salir(c, doux, grain, r, x0, y0, w, h) {
    x0 = x0 || 0; y0 = y0 || 0; w = w || c.width; h = h || c.height;
    var g = c.getContext('2d'), im = g.getImageData(x0, y0, w, h), d = im.data, b = bruit(256, 4, 4, r), x, y, k = 0, v;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++, k += 4) { v = 1 + (b[(y & 255) * 256 + (x & 255)] - 0.5) * doux + (r() - 0.5) * grain; d[k] *= v; d[k + 1] *= v; d[k + 2] *= v; }
    g.putImageData(im, x0, y0);
  }
  function moyenne(c) { var t = toile(8, 8), g = t.getContext('2d'); g.drawImage(c, 0, 0, 8, 8); var d = g.getImageData(0, 0, 8, 8).data, s = 0; for (var i = 0; i < 256; i += 4) s += Math.pow(d[i + 1] / 255, 2.2); return s / 64; }

  /* ====================================================================== repères de façade
   * Un cadre décrit un mur : u de gauche à droite vu de la rue, h la hauteur, n vers l'extérieur.
   * Côtés : 0 sud (+z), 1 est (+x), 2 nord (-z), 3 ouest (-x). */
  var DOS = [16, 4, 32, 8];
  function cadre(cote, x0, z0, x1, z1) {
    if (cote === 0) return { c: 0, x: x0, z: z1, ux: 1, uz: 0, nx: 0, nz: 1, L: x1 - x0, D: z1 - z0 };
    if (cote === 1) return { c: 1, x: x1, z: z1, ux: 0, uz: -1, nx: 1, nz: 0, L: z1 - z0, D: x1 - x0 };
    if (cote === 2) return { c: 2, x: x1, z: z0, ux: -1, uz: 0, nx: 0, nz: -1, L: x1 - x0, D: z1 - z0 };
    return { c: 3, x: x0, z: z0, ux: 0, uz: 1, nx: -1, nz: 0, L: z1 - z0, D: x1 - x0 };
  }
  function pt(F, u, h, n) { return [F.x + F.ux * u + F.nx * n, h, F.z + F.uz * u + F.nz * n]; }
  function uDe(F, x, z) { return (x - F.x) * F.ux + (z - F.z) * F.uz; }
  /* Rectangle posé sur le mur, matière répétée à l'échelle du lot. */
  function mq(l, F, u0, h0, u1, h1, n, bas, haut, g) { var e = l.ech; l.quad(pt(F, u0, h0, n), pt(F, u1, h0, n), pt(F, u1, h1, n), pt(F, u0, h1, n), u0 / e, h0 / e, u1 / e, h1 / e, bas, haut, g); }
  /* Rectangle portant une image d'atlas. */
  function image(l, F, o, u0, h0, u1, h1, n, col, g) { l.quad(pt(F, u0, h0, n), pt(F, u1, h0, n), pt(F, u1, h1, n), pt(F, u0, h1, n), o.u0, o.v0, o.u1, o.v1, col || BLANC, null, g); }
  /* Boîte dans le repère du mur (sans la face arrière). */
  var LARG = { 0: [4, 8], 1: [16, 32], 2: [4, 8], 3: [16, 32] };
  function mb(l, F, u0, h0, u1, h1, n0, n1, col, tout, g) {
    var m = 63; if (n0 <= 3.5) m &= ~DOS[F.c]; if (h0 <= SOL + 6 || (!tout && h0 > 200)) m &= ~1; if (h1 - h0 > 40 && u1 - u0 < 9) m &= ~3; if (u1 - u0 > 60 && !tout && n1 < 1.7) m &= ~(LARG[F.c][0] | LARG[F.c][1]);
    var a = pt(F, u0, h0, n0), b = pt(F, u1, h1, n1);
    l.boite(Math.min(a[0], b[0]), h0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), h1, Math.max(a[2], b[2]), col, m, g);
  }
  /* Image visible des deux côtés d'un panneau mince. */
  function recto(l, F, o, u0, h0, u1, h1, n0, n1, g) { image(l, F, o, u0, h0, u1, h1, n1, BLANC, g); l.quad(pt(F, u1, h0, n0), pt(F, u0, h0, n0), pt(F, u0, h1, n0), pt(F, u1, h1, n0), o.u0, o.v0, o.u1, o.v1, BLANC, null, g); }
  function plan(l, x0, z0, x1, z1, h, col, g) { var e = l.ech; l.quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], x0 / e, -z1 / e, x1 / e, -z0 / e, col, null, g); }
  function planImage(l, o, x0, z0, x1, z1, h, col, rot) { // image au sol, tournée par quarts de tour
    var p = [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], t = [[o.u0, o.v0], [o.u1, o.v0], [o.u1, o.v1], [o.u0, o.v1]], r = rot || 0;
    l.quadUV(p[0], p[1], p[2], p[3], t[r % 4], t[(r + 1) % 4], t[(r + 2) % 4], t[(r + 3) % 4], col || BLANC);
  }
  ['alea', 'pris', 'borne', 'C', 'mul', 'melange', 'BLANC', 'Lot', 'toile', 'texture', 'bruit', 'matiere', 'salir', 'moyenne', 'cadre', 'pt', 'uDe', 'mq', 'image', 'mb', 'recto', 'plan', 'planImage', 'aniso'].forEach(function (n, i) { O[n] = [alea, pris, borne, C, mul, melange, BLANC, Lot, toile, texture, bruit, matiere, salir, moyenne, cadre, pt, uDe, mq, image, mb, recto, plan, planImage, aniso][i]; });
  O.verts = null; // couleurs de feuillage : les boules de ces teintes deviennent des buissons
  return O;
};
