/* Grand Thune City 3D — partie « monde » : sol, routes, quais, bâtiments, enseignes, fenêtres allumées, monuments.
 * Toute la ville est fusionnée par matériau (un « lot »). Les lots lourds sont découpés en carrés, éliminés hors champ, et leurs
 * petits détails ne sont dessinés que de près (voir « maille » et « DECOUPE »). Rien n'est lu dans un fichier :
 * les textures sont peintes ici, les commerces et les publicités sont inventés.
 * Repère : X = x ville, Z = y ville, Y = hauteur. Voir docs/2026-12-25-gtc-3d-design.md.
 */
GTC3D.parties.monde = function* (ctx) {
  'use strict';
  var THREE = ctx.THREE, V = ctx.V, ville = ctx.ville, T = ctx.T, N = ville.W, P = ville.P, NB = ville.NB, SOL = ctx.TROTTOIR;
  var MONDE = N * T, FOND = -10, PI = Math.PI, CH = ctx.chantier; // travaille par étapes : « yield » rend la main à la page (3d/chantier.js)
  var aniso = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy ? ctx.renderer.capabilities.getMaxAnisotropy() : 4);
  var groupe = new THREE.Group(); groupe.name = 'monde'; ctx.scene.add(groupe);

  /* ====================================================================== outils */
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
    var feuille = VERTS && VERTS.indexOf(col) >= 0; if (feuille) { n += 3; m += 2; } // buisson : bosses irrégulières, dessous sombre, dessus éclairci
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
  /* Géométrie d'un lot, en morceaux : grandes pièces d'un côté, détails de l'autre (coupés au loin, puis rendus à la carte graphique).
   * Chaque morceau a ses propres sommets, et seulement les données que sa matière lit. s : secteur, ou le socle (toute la ville). */
  Lot.prototype.maille = function (mat, nom, recoit, s) {
    var I = this.i, k, cle, sacs = {}, me = this, d = DECOUPE[nom] || [1, 0, 0], kx = SEC.k, socle = s === SOCLE, q0 = socle ? d[0] : Math.max(1, Math.round(d[0] / kx)), q1 = socle ? d[1] : Math.max(d[1] ? 1 : 0, Math.round(d[1] / kx)), lx = s.x1 - s.x0, ly = s.y1 - s.y0, a, b, c, n, fin; if (!I.length) return;
    function q(o, v0, l) { return Math.max(0, Math.min(n - 1, Math.floor(((me.p[a * 3 + o] + me.p[b * 3 + o] + me.p[c * 3 + o]) / 3 - v0) / l * n))); }
    for (k = 0; k < I.length; k += 3) {
      a = I[k]; b = I[k + 1]; c = I[k + 2]; fin = q1 && this.f[a] ? 1 : 0; n = fin ? q1 : q0;
      cle = n < 2 ? fin + '-0-0' : fin + '-' + q(0, s.x0, lx) + '-' + q(2, s.y0, ly); (sacs[cle] || (sacs[cle] = [])).push(a, b, c);
    }
    var greffee = mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile, uv = greffee || !!mat.map, muet = nom === 'mur';
    for (cle in sacs) {
      var l = sacs[cle], v = new Map(), L2 = [], ix = new Array(l.length), g = new THREE.BufferGeometry(), bo = new THREE.Box3(), pt3 = new THREE.Vector3(); for (k = 0; k < l.length; k++) { var o = v.get(l[k]); if (o === undefined) { o = L2.length; v.set(l[k], o); L2.push(l[k]); } ix[k] = o; }
      var att = function (nm, src, t) { var A = new Float32Array(L2.length * t), z, y; for (z = 0; z < L2.length; z++) for (y = 0; y < t; y++) A[z * t + y] = src[L2[z] * t + y]; g.setAttribute(nm, new THREE.BufferAttribute(A, t)); };
      att('position', this.p, 3); if (!muet) { if (!mat.isMeshBasicMaterial) att('normal', this.n, 3); att('color', this.c, 3); } if (uv && !muet) att('uv', this.u, 2); if (greffee && !muet) att('aG', this.g, 1);
      g.setIndex(new THREE.BufferAttribute(L2.length > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1)); for (k = 0; k < L2.length; k++) bo.expandByPoint(pt3.set(this.p[L2[k] * 3], this.p[L2[k] * 3 + 1], this.p[L2[k] * 3 + 2])); g.boundingBox = bo; g.boundingSphere = bo.getBoundingSphere(new THREE.Sphere());
      var m = new THREE.Mesh(g, mat); m.name = 'monde-' + nom; m.receiveShadow = recoit !== false; m.matrixAutoUpdate = false; m.frustumCulled = !socle || d[0] > 1 || d[1] > 1; m.renderOrder = ORDRE[nom] || 0; m.userData.fin = cle.charAt(0) === '1'; s.groupe.add(m); s.mailles.push(m);
      if (muet) { m.castShadow = true; m.receiveShadow = false; m.onBeforeRender = cacher; m.onAfterRender = remettre; } if (nom === 'halo') { m.visible = nuitVue; halos.push(m); }
      if (d[2] && (cle.charAt(0) === '1' || !d[1])) proches.push({ m: m, b: bo, r: d[2], s: s, loin: 0 });
    }
    this.vider();
  };
  Lot.prototype.vider = function () { this.p = []; this.n = []; this.u = []; this.c = []; this.g = []; this.i = []; this.f = []; };
  /* Volumes d'ombre : envoyés seulement au calcul des ombres, pas à l'image (onBeforeRender n'est pas appelé pendant les ombres). */
  function cacher(r, s, c, g) { g.drawRange.count = 0; } function remettre(r, s, c, g) { g.drawRange.count = Infinity; }
  /* Les matières de moins de 2 000 triangles restent d'un bloc : les découper coûtait plus d'appels que cela n'épargnait de sommets.
   * [côtés du damier des grandes pièces, damier des détails (0 : ne pas les séparer), portée], pour toute la ville. */
  var DECOUPE = { uni: [4, 8, 1], metal: [1, 3, 1], neon: [1, 2, 1.6], marque: [2, 0, 1.8], decal: [2, 0, 1.2], ouv: [2, 0, 0], mur: [2, 0, 0] }, proches = [], halos = [], nuitVue = false;
  /* Ordre : ce qui cache d'abord (façades), le sol ensuite ; ses pixels cachés ne sont alors pas calculés. */
  var ORDRE = { route: 3, dalle: 3, place: 3, cour: 3, herbe: 3, toit: 2, grille: 2, marque: 1, decal: 2, halo: 6, route_n: 3, dalle_n: 3, toit_n: 2 };

  /* ---------- secteurs : la ville par carrés, le plus proche d'abord ---------- */
  var SEC = CH.secteurs({ nom: 'monde', n: NB, cote: SECTEUR(), pas: P * T, charge: ctx.flux.charge, libere: ctx.flux.libere, foyer: ctx.foyer, construire: batir, liberer: raser });
  var SOCLE = { x0: 0, y0: 0, x1: MONDE, y1: MONDE, mailles: [], groupe: new THREE.Group() }; groupe.add(SOCLE.groupe); // rues, quais, pontons : toujours là
  SEC.liste.forEach(function (s) { s.blds = []; s.decos = []; }); // rangés plus bas
  function SECTEUR() { var q = /[?&]secteur=(\d)/.exec(location.search); return q ? +q[1] : 2; }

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

  /* ====================================================================== textures du sol */
  function texRoute() {
    var r = alea(11), c = toile(1024, 1024), g = matiere(c, '#5a5854', 0.34, 0.36, 4, r), i, j, x, y;
    for (i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(170,170,176,.35)' : 'rgba(10,10,14,.4)'; g.fillRect(r() * 1024, r() * 1024, 1 + r() * 2, 1 + r() * 2); }
    for (i = 0; i < 9; i++) { x = r() * 860; y = r() * 860; g.fillStyle = r() < 0.6 ? 'rgba(20,20,26,.22)' : 'rgba(150,150,155,.10)'; g.fillRect(x, y, 60 + r() * 130, 50 + r() * 100); g.strokeStyle = 'rgba(12,12,16,.4)'; g.lineWidth = 3; g.strokeRect(x, y, 60 + r() * 90, 50 + r() * 80); }
    g.lineCap = 'round';
    for (i = 0; i < 15; i++) { x = r() * 1024; y = r() * 1024; var a = r() * 6.28; g.strokeStyle = 'rgba(14,14,18,.42)'; g.lineWidth = 1 + r() * 1.4; g.beginPath(); g.moveTo(x, y); for (j = 0; j < 9; j++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 24; y += Math.sin(a) * 24; g.lineTo(x, y); } g.stroke(); }
    for (i = 0; i < 9; i++) { x = r() * 1024; y = r() * 1024; j = 10 + r() * 20; var rg = g.createRadialGradient(x, y, 0, x, y, j); rg.addColorStop(0, 'rgba(8,8,12,.24)'); rg.addColorStop(1, 'rgba(8,8,12,0)'); g.fillStyle = rg; g.fillRect(x - j, y - j, j * 2, j * 2); }
    return c;
  }
  function texDalles() { // trottoir : dalles 16 × 16 unités, 64 unités par répétition
    var r = alea(21), c = toile(512, 512), g = matiere(c, '#a9a49c', 0.16, 0.14, 4, r), x, y, d = 128;
    for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) {
      var k = r(); g.fillStyle = k < 0.5 ? 'rgba(40,34,44,' + (0.03 + k * 0.22) + ')' : 'rgba(255,248,232,' + (k - 0.5) * 0.24 + ')'; g.fillRect(x * d, y * d, d, d);
      g.strokeStyle = 'rgba(58,50,50,.40)'; g.lineWidth = 2.6; g.strokeRect(x * d, y * d, d, d); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x * d + 4, y * d + d - 5); g.lineTo(x * d + 4, y * d + 4); g.lineTo(x * d + d - 5, y * d + 4); g.stroke();
      if (r() < 0.22) { g.strokeStyle = 'rgba(40,34,40,.5)'; g.lineWidth = 1.6; g.beginPath(); var cx = x * d + 20 + r() * 80, cy = y * d; g.moveTo(cx, cy); g.lineTo(cx + (r() - 0.5) * 50, cy + 60); g.lineTo(cx + (r() - 0.5) * 80, cy + d); g.stroke(); }
    }
    for (x = 0; x < 26; x++) { g.fillStyle = 'rgba(30,28,34,.28)'; g.beginPath(); g.arc(r() * 512, r() * 512, 2 + r() * 3, 0, 7); g.fill(); }
    return c;
  }
  function texPlace() { // pavés en éventail pour le parc et les places
    var r = alea(31), c = toile(512, 512), g = matiere(c, '#5b5550', 0.2, 0.2, 4, r), x, y;
    for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) { var k = 120 + r() * 62, o = (y % 2) * 16; g.fillStyle = 'rgb(' + (k + 14 | 0) + ',' + (k | 0) + ',' + (k - 12 | 0) + ')'; bosse(g, (x * 32 + o) % 512 + 2, y * 32 + 2, 28, 28, 6); if ((x * 32 + o) % 512 > 484) bosse(g, (x * 32 + o) % 512 - 510, y * 32 + 2, 28, 28, 6); }
    salir(c, 0.3, 0.22, r); return c;
  }
  function bosse(g, x, y, w, h, q) { g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.closePath(); g.fill(); }
  function texBetonSol() { // cours industrielles et quais : grandes plaques tachées
    var r = alea(41), c = toile(512, 512), g = matiere(c, '#8d8a84', 0.42, 0.2, 3, r), i, x, y;
    g.strokeStyle = 'rgba(24,22,26,.6)'; g.lineWidth = 4; g.strokeRect(0, 0, 512, 512); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.moveTo(0, 256); g.lineTo(512, 256); g.stroke();
    for (i = 0; i < 9; i++) { x = r() * 512; y = r() * 512; var j = 20 + r() * 50, rg = g.createRadialGradient(x, y, 0, x, y, j); rg.addColorStop(0, 'rgba(30,22,18,.34)'); rg.addColorStop(1, 'rgba(30,22,18,0)'); g.fillStyle = rg; g.fillRect(x - j, y - j, j * 2, j * 2); }
    for (i = 0; i < 6; i++) { g.strokeStyle = 'rgba(22,20,24,.5)'; g.lineWidth = 1.6; x = r() * 512; y = r() * 512; g.beginPath(); g.moveTo(x, y); for (j = 0; j < 6; j++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); }
    return c;
  }
  function texHerbe() {
    var r = alea(51), c = toile(512, 512), g = matiere(c, '#4f7f35', 0.5, 0.3, 4, r), i, x, y;
    for (i = 0; i < 9000; i++) { x = r() * 512; y = r() * 512; var k = r(); g.strokeStyle = k < 0.35 ? 'rgba(28,62,22,.5)' : k < 0.8 ? 'rgba(112,158,62,.45)' : 'rgba(176,190,88,.35)'; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 5, y - 4 - r() * 7); g.stroke(); }
    for (i = 0; i < 46; i++) { g.fillStyle = pris(r, ['#f3efe0', '#f0d34f', '#e98fb4', '#f3efe0']); x = r() * 512; y = r() * 512; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); }
    return c;
  }
  function texEau() {
    var r = alea(61), c = toile(256, 256), g = c.getContext('2d'), b = bruit(256, 8, 3, r), im = g.createImageData(256, 256), k;
    for (k = 0; k < 65536; k++) { var v = 1 - Math.abs(b[k] * 2 - 1); v = Math.pow(v, 9); im.data[k * 4] = 60 + v * 190; im.data[k * 4 + 1] = 188 + v * 67; im.data[k * 4 + 2] = 205 + v * 50; im.data[k * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  }

  /* ====================================================================== textures des façades : 4 × 4 fenêtres de 128 px
   * Le masque range R = vitre pouvant s'allumer, G = rugosité, B = métal. */
  function facade(fond, rugo, peindre, graine) {
    var r = alea(graine), c = toile(512, 512), m = toile(512, 512), g = matiere(c, fond, 0.22, 0.1, 4, r), k = m.getContext('2d'), x, y;
    k.fillStyle = 'rgb(0,' + rugo + ',0)'; k.fillRect(0, 0, 512, 512);
    var o = { g: g, m: k, r: r, vitre: function (px, py, w, h, haut, bas, metal) {
      var gr = g.createLinearGradient(px, py, px + w * 0.35, py + h); gr.addColorStop(0, haut); gr.addColorStop(1, bas); g.fillStyle = gr; g.fillRect(px, py, w, h);
      k.fillStyle = 'rgb(255,' + 26 + ',' + (metal == null ? 150 : metal) + ')'; k.fillRect(px, py, w, h);
    }, plein: function (px, py, w, h, col, rg, mt) { g.fillStyle = col; g.fillRect(px, py, w, h); k.fillStyle = 'rgb(0,' + (rg == null ? rugo : rg) + ',' + (mt || 0) + ')'; k.fillRect(px, py, w, h); },
      ombre: function (px, py, w, h, a) { g.fillStyle = 'rgba(8,6,20,' + a + ')'; g.fillRect(px, py, w, h); }, jour: function (px, py, w, h, a) { g.fillStyle = 'rgba(255,250,235,' + a + ')'; g.fillRect(px, py, w, h); },
      stores: function (px, py, w, h) { // store, rideau ou plante derrière la vitre
        var t = r(), hh = h * (0.2 + r() * 0.55), i;
        if (t < 0.3) { g.fillStyle = 'rgba(222,214,196,.62)'; g.fillRect(px, py, w, hh); g.fillStyle = 'rgba(80,70,70,.35)'; for (i = 0; i < hh; i += 5) g.fillRect(px, py + i, w, 1.5); }
        else if (t < 0.55) { g.fillStyle = pris(r, ['rgba(208,190,168,.6)', 'rgba(168,86,84,.55)', 'rgba(96,120,150,.55)', 'rgba(214,176,92,.5)']); g.fillRect(px, py, w * 0.24, h); g.fillRect(px + w * 0.76, py, w * 0.24, h); }
        else if (t < 0.64) { g.fillStyle = 'rgba(46,96,52,.8)'; for (i = 0; i < 6; i++) { g.beginPath(); g.arc(px + w * (0.3 + r() * 0.4), py + h * (0.62 + r() * 0.24), w * 0.1, 0, 7); g.fill(); } }
      } };
    for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) peindre(o, x * 128, y * 128, x, y, r);
    return { map: texture(c, true), masque: texture(m, false) };
  }
  var FAC = {
    verre: function (o, x, y, i, j, r) { // mur-rideau bleu
      var k = r() * 0.16; o.vitre(x, y, 128, 128, 'rgb(' + (58 + k * 150 | 0) + ',' + (106 + k * 150 | 0) + ',146)', 'rgb(24,52,88)', 205); o.stores(x + 5, y + 30, 55, 92); o.stores(x + 68, y + 30, 55, 92);
      o.plein(x, y, 128, 26, '#1f3a58', 70, 170); o.jour(x, y + 24, 128, 2, 0.35); o.plein(x, y, 5, 128, '#b9c6d0', 80, 190); o.plein(x + 63, y + 26, 3, 102, '#93a5b4', 80, 190); o.jour(x + 14, y + 30, 14, 92, 0.05);
    },
    fume: function (o, x, y, i, j, r) { // verre bronze et cuivre, grands panneaux
      o.vitre(x, y, 128, 128, 'rgb(' + (110 + r() * 22 | 0) + ',78,54)', 'rgb(42,28,30)', 205); o.stores(x + 6, y + 14, 116, 84); o.plein(x, y + 104, 128, 24, '#8a5a34', 82, 200); o.jour(x, y + 104, 128, 2, 0.35); o.ombre(x, y + 124, 128, 4, 0.5);
      o.plein(x, y, 6, 104, '#c08a4e', 80, 200); o.plein(x + 84, y, 3, 104, '#6e4a30', 80, 200);
    },
    beton: function (o, x, y, i, j, r) { // trame de béton profonde
      o.ombre(x, y, 128, 2, 0.35); o.plein(x + 18, y + 20, 92, 84, '#3a3636'); o.vitre(x + 24, y + 34, 80, 66, '#55707e', '#1d2c36', 110); o.stores(x + 24, y + 34, 80, 66); o.ombre(x + 18, y + 20, 92, 16, 0.6); o.ombre(x + 18, y + 20, 8, 84, 0.45);
      o.plein(x + 62, y + 34, 4, 66, '#5f5a55'); o.jour(x + 14, y + 104, 100, 7, 0.34); o.ombre(x + 14, y + 111, 100, 4, 0.35); o.g.fillStyle = 'rgba(40,32,28,.13)'; o.g.fillRect(x + 22 + r() * 60, y + 112, 8 + r() * 14, 16); o.ombre(x, y, 2, 128, 0.22);
    },
    deco: function (o, x, y, i, j, r) { // Art déco : piliers et allèges à chevrons
      o.jour(x, y, 16, 128, 0.2); o.ombre(x + 16, y, 6, 128, 0.42); o.ombre(x + 122, y, 6, 128, 0.25); o.plein(x + 22, y + 84, 100, 44, '#2f6f66', 110, 120);
      o.g.strokeStyle = '#d9b45a'; o.g.lineWidth = 4; for (var k = 0; k < 3; k++) { o.g.beginPath(); o.g.moveTo(x + 26, y + 122 - k * 12); o.g.lineTo(x + 72, y + 100 - k * 6); o.g.lineTo(x + 118, y + 122 - k * 12); o.g.stroke(); }
      o.vitre(x + 24, y + 6, 44, 76, '#5b7f92', '#1b2b3c', 130); o.stores(x + 24, y + 6, 44, 76); o.vitre(x + 76, y + 6, 44, 76, '#5b7f92', '#1b2b3c', 130); o.stores(x + 76, y + 6, 44, 76); o.ombre(x + 22, y, 100, 9, 0.5); o.plein(x + 24, y + 42, 96, 3, '#c9a452'); o.jour(x + 68, y, 8, 84, 0.12);
    },
    brique: function (o, x, y, i, j, r) {
      var g = o.g, a, b; for (b = 0; b < 16; b++) for (a = -1; a < 6; a++) { var bx = x + a * 24 + (b % 2) * 12, k = r(), x0 = Math.max(bx, x), x1 = Math.min(bx + 22, x + 128); if (x1 <= x0) continue; g.fillStyle = k < 0.5 ? 'rgba(60,14,10,' + k * 0.5 + ')' : 'rgba(255,170,120,' + (k - 0.5) * 0.4 + ')'; g.fillRect(x0, y + b * 8, x1 - x0, 6.6); g.fillStyle = 'rgba(214,190,168,.34)'; g.fillRect(x0, y + b * 8 + 6.6, x1 - x0, 1.4); }
      o.plein(x + 30, y + 18, 68, 11, '#d6c4a4'); o.plein(x + 36, y + 29, 56, 74, '#e6dcc6', 180); o.vitre(x + 40, y + 33, 48, 66, '#5e7684', '#1e2a36', 90); o.stores(x + 40, y + 33, 48, 66); o.plein(x + 40, y + 64, 48, 5, '#e6dcc6', 180); o.plein(x + 62, y + 33, 4, 66, '#e6dcc6', 180); o.ombre(x + 40, y + 33, 48, 8, 0.45); o.plein(x + 28, y + 103, 72, 9, '#d6c4a4'); o.ombre(x + 28, y + 112, 72, 5, 0.4);
      if (r() < 0.2) { o.plein(x + 44, y + 78, 40, 26, '#b9bcbb', 140, 60); o.ombre(x + 48, y + 82, 32, 3, 0.4); o.ombre(x + 48, y + 88, 32, 3, 0.4); o.ombre(x + 48, y + 94, 32, 3, 0.4); }
    },
    pierre: function (o, x, y, i, j, r) { // pierre de taille, volets et balcons
      o.ombre(x, y + 31, 128, 1.5, 0.16); o.ombre(x, y + 63, 128, 1.5, 0.16); o.ombre(x, y + 95, 128, 1.5, 0.16); o.ombre(x + (j % 2 ? 6 : 14), y, 1.5, 128, 0.14);
      o.plein(x + 36, y + 14, 56, 100, '#efe4cc', 200); o.vitre(x + 42, y + 20, 44, 92, '#5b7484', '#202c38', 90); o.stores(x + 42, y + 20, 44, 92); o.plein(x + 62, y + 20, 4, 92, '#f0e8d6', 180); o.plein(x + 42, y + 44, 44, 3, '#f0e8d6', 180); o.ombre(x + 42, y + 20, 44, 7, 0.45);
      if (r() < 0.8) { var v = '#4e6f7c'; o.plein(x + 14, y + 18, 21, 94, v, 180); o.plein(x + 93, y + 18, 21, 94, v, 180); for (var k = 0; k < 14; k++) { o.ombre(x + 16, y + 22 + k * 6.4, 17, 2, 0.35); o.ombre(x + 95, y + 22 + k * 6.4, 17, 2, 0.35); } }
      o.jour(x, y + 4, 128, 5, 0.3); o.ombre(x, y + 9, 128, 3, 0.35); o.g.strokeStyle = '#20222c'; o.g.lineWidth = 3; o.g.strokeRect(x + 32, y + 82, 64, 32); for (k = 0; k < 8; k++) { o.g.beginPath(); o.g.moveTo(x + 36 + k * 8, y + 82); o.g.lineTo(x + 36 + k * 8, y + 114); o.g.stroke(); } o.ombre(x + 30, y + 114, 68, 6, 0.4);
    },
    panneaux: function (o, x, y, i, j, r) { // logement récent : panneaux clairs et couleurs
      var col = pris(r, o.pal || ['#e8e4da', '#e8e4da', '#dcd8ce', '#e2a23c', '#38938e', '#d8604a']); o.plein(x, y, 128, 128, col, 200); o.ombre(x, y, 128, 2.5, 0.35); o.ombre(x, y, 2.5, 128, 0.35);
      var w = r() < 0.5 ? 92 : 56, d = r() < 0.5 ? 14 : 114 - w; o.plein(x + d - 5, y + 22, w + 10, 84, '#3b3f46', 120, 60); o.vitre(x + d, y + 27, w, 74, '#64889a', '#1f3040', 130); o.stores(x + d, y + 27, w, 74); o.plein(x + d + w * 0.62, y + 27, 4, 74, '#3b3f46', 120); o.ombre(x + d, y + 27, w, 8, 0.4);
      if (r() < 0.45) { o.g.fillStyle = 'rgba(200,226,232,.5)'; o.g.fillRect(x + 4, y + 78, 120, 34); o.jour(x + 4, y + 76, 120, 4, 0.7); o.ombre(x + 2, y + 112, 124, 9, 0.45); }
    },
    ruban: function (o, x, y, i, j, r) { // bandeaux continus
      o.plein(x, y, 128, 128, '#dfe0dc', 170); o.ombre(x, y + 118, 128, 3, 0.2); o.vitre(x, y + 32, 128, 68, '#3f7f86', '#12303c', 190); o.stores(x + 4, y + 32, 58, 68); o.stores(x + 66, y + 32, 58, 68); o.ombre(x, y + 32, 128, 11, 0.55); o.plein(x + 62, y + 32, 3, 68, '#20333c', 90, 150); o.jour(x, y + 100, 128, 5, 0.6); o.ombre(x, y + 105, 128, 4, 0.25);
    },
    or: function (o, x, y, i, j, r) { // Tour Thune : écailles de verre doré
      o.vitre(x, y, 128, 128, 'rgb(' + (206 + r() * 30 | 0) + ',' + (146 + r() * 24 | 0) + ',52)', 'rgb(96,54,22)', 232); var g = o.g; g.fillStyle = 'rgba(255,232,160,' + (0.06 + r() * 0.2) + ')'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 128, y); g.lineTo(x, y + 128); g.fill();
      g.fillStyle = 'rgba(36,14,22,' + (0.05 + r() * 0.22) + ')'; g.beginPath(); g.moveTo(x + 128, y); g.lineTo(x + 128, y + 128); g.lineTo(x, y + 128); g.fill();
      g.strokeStyle = '#ffe6a0'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 128, y); g.lineTo(x, y + 128); g.stroke(); o.plein(x, y + 116, 128, 12, '#5a3a22', 70, 210); o.jour(x, y + 114, 128, 2, 0.5); o.plein(x, y, 5, 128, '#f0c869', 60, 220);
    }
  };

  /* ====================================================================== autres matières */
  function texCrepi() { var r = alea(71), c = toile(256, 256), g = matiere(c, '#d8d4cc', 0.16, 0.2, 4, r); for (var i = 0; i < 7; i++) { var x = r() * 256, l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, 'rgba(60,50,50,.12)'); l.addColorStop(1, 'rgba(60,50,50,0)'); g.fillStyle = l; g.fillRect(x, 0, 6 + r() * 14, 256); } return c; }
  function texTole() { // tôle ondulée : une onde = 8 unités, 64 unités par répétition
    var r = alea(81), c = toile(512, 512), g = c.getContext('2d'), i; for (i = 0; i < 8; i++) { var l = g.createLinearGradient(i * 64, 0, i * 64 + 64, 0); l.addColorStop(0, '#8b8f92'); l.addColorStop(0.2, '#e2e5e6'); l.addColorStop(0.46, '#c4c8ca'); l.addColorStop(0.6, '#6e7276'); l.addColorStop(0.82, '#5f6368'); l.addColorStop(1, '#8b8f92'); g.fillStyle = l; g.fillRect(i * 64, 0, 64, 512); }
    g.fillStyle = 'rgba(20,20,26,.4)'; g.fillRect(0, 252, 512, 3); g.fillRect(0, 508, 512, 4); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 256, 512, 2);
    for (i = 0; i < 34; i++) { var x = r() * 512, y = pris(r, [0, 256]), h = 30 + r() * 150; l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, 'rgba(122,62,26,.42)'); l.addColorStop(1, 'rgba(122,62,26,0)'); g.fillStyle = l; g.fillRect(x, y, 3 + r() * 12, h); }
    salir(c, 0.24, 0.08, r); return c;
  }
  function texTuiles() { // tuiles canal, 32 unités par répétition
    var r = alea(91), c = toile(256, 256), g = c.getContext('2d'), x, y; g.fillStyle = '#5a5654'; g.fillRect(0, 0, 256, 256);
    for (y = 7; y >= -1; y--) for (x = -1; x < 9; x++) { var k = 168 + r() * 60 | 0, px = x * 32 + (y & 1) * 16, l = g.createLinearGradient(px, 0, px + 32, 0); l.addColorStop(0, 'rgb(' + (k * 0.55 | 0) + ',' + (k * 0.53 | 0) + ',' + (k * 0.52 | 0) + ')'); l.addColorStop(0.4, 'rgb(' + k + ',' + (k - 6) + ',' + (k - 10) + ')'); l.addColorStop(1, 'rgb(' + (k * 0.6 | 0) + ',' + (k * 0.57 | 0) + ',' + (k * 0.56 | 0) + ')'); g.fillStyle = l; bosse(g, px + 1, y * 32, 30, 40, 13); g.fillStyle = 'rgba(16,10,14,.4)'; g.fillRect(px, y * 32 + 38, 32, 3); }
    salir(c, 0.2, 0.12, r); return c;
  }
  function texToit() { // toiture plate : graviers, lés et flaques sèches
    var r = alea(101), c = toile(512, 512), g = matiere(c, '#98938c', 0.4, 0.42, 4, r), i; for (i = 0; i < 4; i++) { g.fillStyle = 'rgba(30,28,34,.3)'; g.fillRect(i * 128, 0, 3, 512); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(i * 128 + 3, 0, 3, 512); }
    for (i = 0; i < 5; i++) { var x = r() * 512, y = r() * 512, j = 30 + r() * 60, l = g.createRadialGradient(x, y, j * 0.4, x, y, j); l.addColorStop(0, 'rgba(40,36,44,.24)'); l.addColorStop(0.9, 'rgba(60,54,52,.2)'); l.addColorStop(1, 'rgba(60,54,52,0)'); g.fillStyle = l; g.fillRect(x - j, y - j, j * 2, j * 2); } return c;
  }
  function texUni() { var r = alea(111), c = toile(256, 256); matiere(c, '#e6e4e0', 0.12, 0.07, 4, r); return c; }
  function texBois() { var r = alea(121), c = toile(256, 256), g = c.getContext('2d'), i, j; for (i = 0; i < 8; i++) { var k = 150 + r() * 60 | 0; g.fillStyle = 'rgb(' + k + ',' + (k * 0.8 | 0) + ',' + (k * 0.62 | 0) + ')'; g.fillRect(0, i * 32, 256, 32); for (j = 0; j < 10; j++) { g.fillStyle = 'rgba(60,30,14,.16)'; g.fillRect(0, i * 32 + r() * 30, 256, 1 + r() * 2); } g.fillStyle = 'rgba(24,12,8,.7)'; g.fillRect(0, i * 32, 256, 2.5); g.fillRect(r() * 250, i * 32, 2.5, 32); } salir(c, 0.14, 0.1, r); return c; }

  /* ====================================================================== atlas : ouvertures, enseignes, décalques */
  var EC = ctx.leger ? 0.5 : 1; // téléphone : grandes images peintes à demi-taille, dans les mêmes coordonnées
  function grande(w, h) { var c = toile(w * EC, h * EC); c.getContext('2d').scale(EC, EC); return c; }
  function Atlas(w, h, net) { this.c = net ? toile(w, h) : grande(w, h); this.g = this.c.getContext('2d'); this.w = w; this.h = h; this.x = this.y = this.r = 0; }
  Atlas.prototype.rouvrir = function () { if (!this.c.width) { this.c.width = this.w * EC; this.c.height = this.h * EC; this.g.scale(EC, EC); } }; // copie rendue, à repeindre
  Atlas.prototype.place = function (w, h, m) {
    m = m == null ? 4 : m; if (this.x + w + m > this.w) { this.x = 0; this.y += this.r + m; this.r = 0; }
    if (this.y + h > this.h) console.warn('monde : atlas plein');
    var o = { x: this.x, y: this.y, w: w, h: h, u0: (this.x + 1) / this.w, u1: (this.x + w - 1) / this.w, v1: 1 - (this.y + 1) / this.h, v0: 1 - (this.y + h - 1) / this.h }; this.x += w + m; this.r = Math.max(this.r, h); return o;
  };
  var police = { ok: false, peint: false }; if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('900 40px Bungee', 'ÉTÉ'), document.fonts.load('900 40px Rubik', 'ÉTÉ')]).then(function () { police.ok = true; if (police.peint) CH.tache('lettres', lettres(), { rang: 6, groupe: 'region' }); }).catch(function () { /* police de secours */ });
  /* Les lettres sont redessinées quand les polices du jeu arrivent après la première peinture. */
  function lettrees() { return !police.peint; } // peintes avec les bonnes polices : plus rien à refaire
  function* lettres() { yield* peindreEnseignes(); if (texEN) yield* peindreNorme(); }
  var DISP = 'Bungee, Rubik, Impact, sans-serif', TXT = 'Rubik, "Segoe UI", Arial, sans-serif';
  function ecrire(g, t, cx, cy, lw, taille, col, police, trait, ep) { // texte centré, réduit pour tenir dans lw
    var s = taille; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    do { g.font = '900 ' + s + 'px ' + (police || DISP); s -= 1; } while (s > 8 && g.measureText(t).width > lw);
    if (trait) { g.strokeStyle = trait; g.lineWidth = ep || s * 0.16; g.strokeText(t, cx, cy + s * 0.04); } g.fillStyle = col; g.fillText(t, cx, cy + s * 0.04); return s;
  }
  function rond(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  function poly(g, pts, col) { g.fillStyle = col; g.beginPath(); for (var i = 0; i < pts.length; i += 2) g[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]); g.closePath(); g.fill(); }

  /* ---------- ouvertures : vitrines, portes, fenêtres, portails (couleur + émission) ---------- */
  var aO = new Atlas(2048, 2048), emO = grande(2048, 2048), gE = emO.getContext('2d'), OUV = {};
  gE.fillStyle = '#000'; gE.fillRect(0, 0, 2048, 2048);
  function vitrine(nom, mur, sol, lampe, cadre, garnir) {
    var o = aO.place(508, 252), g = aO.g, r = alea(nom.length * 31 + nom.charCodeAt(0) * 7 + nom.charCodeAt(1)), w = o.w, h = o.h, i;
    g.save(); g.translate(o.x, o.y); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    var bx = 74, by = 40, bw = w - 148, bh = 142; // fond de la boutique en perspective
    var l = g.createLinearGradient(0, by, 0, by + bh); l.addColorStop(0, mur); l.addColorStop(1, mur); g.fillStyle = l; g.fillRect(bx, by, bw, bh);
    poly(g, [0, 0, bx, by, bx, by + bh, 0, h], mur); poly(g, [w, 0, bx + bw, by, bx + bw, by + bh, w, h], mur); g.fillStyle = 'rgba(12,6,24,.28)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(bx, by); g.lineTo(bx, by + bh); g.lineTo(0, h); g.moveTo(w, 0); g.lineTo(bx + bw, by); g.lineTo(bx + bw, by + bh); g.lineTo(w, h); g.fill();
    poly(g, [0, h, bx, by + bh, bx + bw, by + bh, w, h], sol); poly(g, [0, 0, bx, by, bx + bw, by, w, 0], '#6b6470');
    for (i = 0; i < 5; i++) { var lx = 60 + i * 97; poly(g, [lx, 12, lx + 44, 12, lx + 40, 24, lx + 6, 24], lampe); var hg = g.createRadialGradient(lx + 22, 26, 2, lx + 22, 70, 100); hg.addColorStop(0, 'rgba(255,246,214,.42)'); hg.addColorStop(1, 'rgba(255,246,214,0)'); g.fillStyle = hg; g.fillRect(lx - 80, 20, 204, 170); }
    garnir(g, r, bx, by, bw, bh, w, h);
    g.restore(); gE.drawImage(aO.c, o.x * EC, o.y * EC, w * EC, h * EC, o.x, o.y, w, h);
    [g, gE].forEach(function (k, z) { k.save(); k.translate(o.x, o.y); k.fillStyle = z ? '#000' : cadre; k.fillRect(0, 0, w, 9); k.fillRect(0, h - 22, w, 22); k.fillRect(0, 0, 8, h); k.fillRect(w - 8, 0, 8, h); k.fillRect(166, 0, 6, h); k.fillRect(336, 0, 6, h); k.fillRect(166, 40, 176, 5); k.restore(); });
    g.save(); g.translate(o.x, o.y); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(8, 9, 1.5, h - 31); g.fillRect(0, h - 22, w, 2); g.fillStyle = 'rgba(210,236,255,.10)'; poly(g, [30, 9, 90, 9, 20, h - 22, 8, h - 22, 8, 60], 'rgba(210,236,255,.12)'); poly(g, [400, 9, 440, 9, 360, h - 22, 342, h - 22, 342, 150], 'rgba(210,236,255,.10)'); g.fillStyle = '#e8d8a8'; g.fillRect(322, 130, 5, 34); g.restore();
    OUV[nom] = o; return o;
  }
  function etageres(g, r, x, y, w, h, n, cols, haut) { for (var i = 0; i < n; i++) { var yy = y + (i + 1) * h / n; for (var a = x; a < x + w - 6;) { var lw = 6 + r() * 12, hh = h / n * (0.45 + r() * 0.35) * (haut || 1); g.fillStyle = pris(r, cols); g.fillRect(a, yy - hh, lw, hh); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(a, yy - hh, 2, hh); a += lw + 1 + r() * 3; } g.fillStyle = '#4a3526'; g.fillRect(x - 2, yy, w + 4, 4); } }
  function silhouette(g, x, y, s, haut, bas, peau) { // personne derrière la vitre : cheveux, bras, col, visage à peine marqué
    var c = peau || '#c99672', ch = ['#2a1c16', '#5a3a22', '#8a7a6a', '#1a1518'][Math.floor(x + s * 10) % 4]; g.fillStyle = haut; g.save(); g.translate(x, y - 44 * s); [-1, 1].forEach(function (k) { g.save(); g.rotate(k * -0.2); bosse(g, k * 11.5 * s - 3.4 * s, -3 * s, 6.8 * s, 25 * s, 3.2 * s); g.restore(); }); g.restore();
    [-1, 1].forEach(function (k) { rond(g, x + k * 16 * s, y - 21 * s, 3.1 * s, c); }); g.fillStyle = c; g.fillRect(x - 3.2 * s, y - 53 * s, 6.4 * s, 7 * s); rond(g, x, y - 60.5 * s, 8.4 * s, ch); g.fillStyle = c; g.beginPath(); g.ellipse(x, y - 58 * s, 6.9 * s, 7.8 * s, 0, 0, 7); g.fill(); g.fillStyle = ch; g.beginPath(); g.ellipse(x, y - 64 * s, 7.8 * s, 4.2 * s, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(30,18,18,.75)'; g.fillRect(x - 3.6 * s, y - 59 * s, 1.6 * s, 1.8 * s); g.fillRect(x + 2 * s, y - 59 * s, 1.6 * s, 1.8 * s); g.fillRect(x - 2 * s, y - 54.4 * s, 4 * s, 0.9 * s);
    g.fillStyle = haut; bosse(g, x - 11 * s, y - 48 * s, 22 * s, 27 * s, 6 * s); g.fillStyle = 'rgba(255,255,255,.16)'; bosse(g, x - 10 * s, y - 47 * s, 8 * s, 22 * s, 4 * s); poly(g, [x - 4 * s, y - 48 * s, x + 4 * s, y - 48 * s, x, y - 41 * s], c); g.fillStyle = bas; g.fillRect(x - 9 * s, y - 24 * s, 8 * s, 24 * s); g.fillRect(x + 1 * s, y - 24 * s, 8 * s, 24 * s); }
  function comptoir(g, x, y, w, h, col, dessus) { g.fillStyle = col; g.fillRect(x, y, w, h); g.fillStyle = dessus; g.fillRect(x - 4, y - 6, w + 8, 8); g.fillStyle = 'rgba(0,0,0,.2)'; for (var i = 1; i < 5; i++) g.fillRect(x + i * w / 5, y + 4, 2, h - 6); }
  var VIF = ['#d8483e', '#e8a838', '#3c8f8a', '#f0e6cc', '#7a4a9a', '#3a6ab0', '#e06a90', '#5a9a48'];
  vitrine('hall', '#8d7c6a', '#5e4a3c', '#fff1cf', '#2a2630', function (g, r, x, y, w, h) { comptoir(g, x + 110, y + 92, 150, 48, '#3f2c26', '#d8b45c'); silhouette(g, x + 180, y + 96, 0.9, '#2c3a5a', '#222'); g.fillStyle = '#d8b45c'; g.fillRect(x + 126, y + 22, 112, 22); g.fillStyle = '#4a3a30'; g.fillRect(x + 134, y + 28, 96, 10); [30, 320].forEach(function (d) { g.fillStyle = '#7a4a2c'; g.fillRect(x + d - 10, y + 116, 22, 26); for (var i = 0; i < 9; i++) rond(g, x + d + (r() - 0.5) * 34, y + 92 + (r() - 0.5) * 38, 9, i % 2 ? '#3f7a42' : '#2c5c34'); }); g.fillStyle = '#a84038'; bosse(g, 40, 186, 96, 34, 9); bosse(g, 372, 186, 96, 34, 9); }); yield;
  vitrine('mode', '#d6b7ae', '#8a6a58', '#fff6e4', '#20202a', function (g, r, x, y, w) { g.fillStyle = '#4a4048'; g.fillRect(x + 20, y + 40, w - 40, 3); for (var i = 0; i < 20; i++) { g.fillStyle = pris(r, VIF); bosse(g, x + 24 + i * 16, y + 44, 13, 44 + r() * 22, 3); } [70, 250, 420].forEach(function (a, k) { g.fillStyle = '#efe8dc'; g.fillRect(a - 26, 214, 52, 18); silhouette(g, a, 216, 1.9, VIF[k * 2], k ? '#2a3048' : '#e8dcc4', '#e9dcc8'); }); }); yield;
  vitrine('boulangerie', '#e2bd84', '#9a6a3e', '#ffeabc', '#5a2f1c', function (g, r, x, y, w) { etageres(g, r, x + 20, y + 14, w - 40, 78, 2, ['#c98a42', '#b8742e', '#dba458', '#a4622a']); comptoir(g, 20, 160, 470, 70, '#8a4e2a', '#f4e4c0'); for (var i = 0; i < 26; i++) { g.fillStyle = pris(r, ['#d8964a', '#c67f34', '#e8b468', '#e06a90', '#f4ead2']); g.beginPath(); g.ellipse(36 + i * 17.5, 178 + (i % 3) * 11, 9, 6, r(), 0, 7); g.fill(); } silhouette(g, x + 170, 158, 1.3, '#f4efe4', '#ddd'); }); yield;
  vitrine('cafe', '#6a3a34', '#3c2622', '#ffd48a', '#1d3a36', function (g, r, x, y, w) { etageres(g, r, x + 40, y + 10, w - 80, 70, 2, ['#3c7a4a', '#c8963c', '#a03a30', '#d8d0bc', '#5a3a78'], 1.1); comptoir(g, x + 20, y + 94, w - 40, 48, '#2c4a44', '#d8a850'); silhouette(g, x + 120, y + 96, 1, '#f0ead8', '#222'); silhouette(g, x + 260, y + 140, 1.2, '#c8483e', '#26304a'); [60, 210, 410].forEach(function (a) { g.fillStyle = '#d8c8a8'; g.beginPath(); g.ellipse(a, 184, 40, 10, 0, 0, 7); g.fill(); g.fillStyle = '#2a1c18'; g.fillRect(a - 3, 186, 6, 44); rond(g, a - 12, 178, 6, '#f4f0e6'); rond(g, a + 14, 176, 5, '#c8483e'); }); }); yield;
  vitrine('livres', '#7a5638', '#4c3422', '#ffe4ae', '#26403c', function (g, r, x, y, w) { etageres(g, r, x + 6, y + 6, w - 12, 130, 4, VIF, 1.25); etageres(g, r, 14, 60, 54, 150, 4, VIF, 1.2); etageres(g, r, 440, 60, 54, 150, 4, VIF, 1.2); g.fillStyle = '#5a3c26'; g.fillRect(90, 190, 330, 44); for (var i = 0; i < 12; i++) { g.fillStyle = pris(r, VIF); g.save(); g.translate(106 + i * 26, 188); g.rotate((r() - 0.5) * 0.3); g.fillRect(-10, -30, 20, 30); g.restore(); } }); yield;
  vitrine('electro', '#3a4458', '#2a2e3c', '#dff0ff', '#15161e', function (g, r, x, y, w) { for (var j = 0; j < 2; j++) for (var i = 0; i < 5; i++) { var a = x + 8 + i * 70, b = y + 8 + j * 58, k = g.createLinearGradient(a, b, a + 62, b + 48); k.addColorStop(0, pris(r, ['#38c8e0', '#e85a9a', '#f0b83c', '#5ad08a'])); k.addColorStop(1, pris(r, ['#1c3a8a', '#7a2a9a', '#c8442c'])); g.fillStyle = '#0c0c12'; g.fillRect(a - 2, b - 2, 66, 48); g.fillStyle = k; g.fillRect(a, b, 62, 43); rond(g, a + 20 + r() * 20, b + 22, 9, 'rgba(255,255,255,.7)'); } for (i = 0; i < 4; i++) { g.fillStyle = '#e6e8ec'; g.fillRect(26 + i * 122, 186, 96, 46); rond(g, 74 + i * 122, 210, 17, '#5a6474'); } }); yield;
  vitrine('epicerie', '#c8c69a', '#8a8064', '#f4ffe0', '#1f5a3a', function (g, r, x, y, w) { etageres(g, r, x + 4, y + 8, w - 8, 128, 4, VIF.concat(['#fff', '#f0d040'])); for (var i = 0; i < 6; i++) { g.fillStyle = '#7a5230'; g.fillRect(16 + i * 82, 192, 74, 40); var c = ['#d83a2e', '#f0a02c', '#5aa038', '#f0d040', '#8a3a7a', '#e8782c'][i]; for (var j = 0; j < 15; j++) rond(g, 24 + i * 82 + (j % 5) * 14, 190 - (j / 5 | 0) * 9, 8, j % 3 ? c : '#ffffff55'); } }); yield;
  vitrine('fleurs', '#a8c0a0', '#6a5a48', '#fff4e4', '#3a5a4c', function (g, r) { for (var i = 0; i < 130; i++) { var a = 14 + r() * 480, b = 96 + r() * 110; rond(g, a, b, 5 + r() * 10, r() < 0.5 ? pris(r, ['#3c7a3c', '#5a9a48', '#2c5c34']) : pris(r, ['#e84a7a', '#f0c83c', '#f4f0e6', '#a05ac8', '#f07a3c'])); } for (i = 0; i < 9; i++) { g.fillStyle = pris(r, ['#8a96a0', '#b8602c', '#d8d0c0']); poly(g, [18 + i * 54, 188, 60 + i * 54, 188, 54 + i * 54, 232, 24 + i * 54, 232], g.fillStyle); } }); yield;
  vitrine('coiffeur', '#d8c8c0', '#3a3438', '#ffffff', '#8a2438', function (g, r, x, y) { for (var i = 0; i < 4; i++) { g.fillStyle = '#d8b45c'; bosse(g, x + 12 + i * 90, y + 10, 66, 82, 14); g.fillStyle = '#9cb8c4'; bosse(g, x + 16 + i * 90, y + 14, 58, 74, 11); g.fillStyle = '#a8283c'; bosse(g, 46 + i * 118, 148, 54, 50, 10); g.fillStyle = '#c8c8cc'; g.fillRect(68 + i * 118, 198, 10, 34); if (i % 2) silhouette(g, 73 + i * 118, 190, 1.2, '#f4f0ea', '#222'); } }); yield;
  vitrine('jouets', '#e8c85c', '#c8583c', '#fffbe4', '#3a58a8', function (g, r, x, y, w) { etageres(g, r, x + 6, y + 8, w - 12, 124, 3, VIF); rond(g, 90, 178, 34, '#a8683c'); rond(g, 90, 132, 24, '#a8683c'); rond(g, 72, 112, 10, '#a8683c'); rond(g, 108, 112, 10, '#a8683c'); rond(g, 90, 138, 10, '#e8c890'); rond(g, 84, 128, 3, '#1c1418'); rond(g, 97, 128, 3, '#1c1418'); rond(g, 260, 196, 32, '#d83a3a'); poly(g, [230, 190, 290, 184, 290, 200, 230, 206], '#f4f0e6'); g.fillStyle = '#3a8ac8'; bosse(g, 368, 180, 100, 36, 10); g.fillStyle = '#5ab0e0'; bosse(g, 390, 158, 50, 28, 8); rond(g, 392, 218, 13, '#222'); rond(g, 446, 218, 13, '#222'); }); yield;
  vitrine('banque', '#9aa8a0', '#6a6458', '#f4f8ff', '#2a3a34', function (g, r, x, y, w) { // guichets de bois et de laiton, coffre rond, plantes, file d'attente au cordon
    var i, k, B = '#7a4e2c'; g.fillStyle = '#7f8f88'; for (i = 0; i < 12; i++) g.fillRect(x + i * 30, y, 2, 142); g.fillStyle = '#c9a24a'; g.fillRect(x, y + 3, w, 4);
    rond(g, x + w / 2, y + 46, 37, '#5d666c'); rond(g, x + w / 2, y + 46, 31, '#a9b2b6'); rond(g, x + w / 2, y + 46, 22, '#7d878c'); for (i = 0; i < 8; i++) rond(g, x + w / 2 + Math.cos(i * 0.785) * 26.5, y + 46 + Math.sin(i * 0.785) * 26.5, 2.4, '#5d666c'); g.strokeStyle = '#d8b45c'; g.lineWidth = 4; for (i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x + w / 2 - Math.cos(i * 1.047) * 15, y + 46 - Math.sin(i * 1.047) * 15); g.lineTo(x + w / 2 + Math.cos(i * 1.047) * 15, y + 46 + Math.sin(i * 1.047) * 15); g.stroke(); } rond(g, x + w / 2, y + 46, 5, '#f0d080');
    [[0, '#2c4a6a', null], [1, '#8a3a48', '#8d5a34'], [2, '#e8e0cc', null], [3, '#3a5a4a', '#8d5a34']].forEach(function (q) { var a = x + 46 + q[0] * 62 + (q[0] > 1 ? 82 : 0); silhouette(g, a, y + 116, 0.98, q[1], '#222', q[2] || '#d8a884'); g.fillStyle = B; g.fillRect(a - 29, y + 26, 5, 66); g.fillRect(a + 24, y + 26, 5, 66); g.fillRect(a - 29, y + 22, 58, 7); g.fillStyle = '#d8b45c'; g.fillRect(a - 29, y + 29, 58, 2); g.fillStyle = 'rgba(214,240,250,.13)'; g.fillRect(a - 24, y + 31, 48, 58); g.fillStyle = 'rgba(255,255,255,.22)'; poly(g, [a - 18, y + 31, a - 8, y + 31, a - 22, y + 80, a - 24, y + 80, a - 24, y + 56], 'rgba(255,255,255,.18)'); });
    g.fillStyle = B; g.fillRect(x + 2, y + 92, w - 4, 50); g.fillStyle = '#efe2c4'; g.fillRect(x - 2, y + 88, w + 4, 7); g.fillStyle = 'rgba(30,14,6,.32)'; for (i = 0; i < 8; i++) g.fillRect(x + 12 + i * 43, y + 102, 32, 32); g.fillStyle = '#a06a3c'; for (i = 0; i < 8; i++) g.fillRect(x + 14 + i * 43, y + 104, 28, 28);
    [34, 474].forEach(function (a) { g.fillStyle = '#b8653c'; poly(g, [a - 15, 196, a + 15, 196, a + 11, 230, a - 11, 230], '#b8653c'); for (k = 0; k < 11; k++) { g.save(); g.translate(a, 198); g.rotate(-1.25 + k * 0.25); g.fillStyle = k % 2 ? '#3f7f46' : '#2f6438'; g.beginPath(); g.ellipse(0, -34, 6.5, 34 - (k % 3) * 6, 0, 0, 7); g.fill(); g.restore(); } });
    g.strokeStyle = '#a8283c'; g.lineWidth = 5; for (i = 0; i < 3; i++) { g.beginPath(); g.moveTo(112 + i * 96, 196); g.quadraticCurveTo(160 + i * 96, 222, 208 + i * 96, 196); g.stroke(); } for (i = 0; i < 4; i++) { g.fillStyle = '#d8b45c'; g.fillRect(109 + i * 96, 194, 6, 36); rond(g, 112 + i * 96, 192, 6, '#f0d080'); }
  }); yield;
  vitrine('resto', '#a8382c', '#4a2420', '#ffcf86', '#2a1418', function (g, r, x, y, w) { for (var i = 0; i < 6; i++) { rond(g, x + 34 + i * 60, y + 24, 15, '#e8402c'); g.fillStyle = '#f0c040'; g.fillRect(x + 30 + i * 60, y + 38, 8, 7); } [84, 254, 424].forEach(function (a, k) { silhouette(g, a - 38, 196, 1.25, VIF[k + 3], '#222'); silhouette(g, a + 38, 196, 1.25, VIF[k], '#333', '#8d5a34'); g.fillStyle = '#f4ead8'; bosse(g, a - 50, 172, 100, 14, 6); g.fillStyle = '#5a2a20'; g.fillRect(a - 5, 186, 10, 48); rond(g, a - 16, 170, 8, '#e8a030'); rond(g, a + 18, 170, 8, '#fff'); }); }); yield;
  vitrine('laverie', '#a8dce4', '#e0e4e4', '#ffffff', '#1c5a78', function (g, r) { for (var j = 0; j < 2; j++) for (var i = 0; i < 6; i++) { var a = 16 + i * 81, b = 58 + j * 86; g.fillStyle = '#eef2f4'; bosse(g, a, b, 74, 82, 6); g.fillStyle = '#b8c4cc'; g.fillRect(a + 4, b + 4, 66, 11); rond(g, a + 12, b + 10, 3, '#e8483c'); rond(g, a + 37, b + 47, 27, '#8a98a4'); rond(g, a + 37, b + 47, 21, '#2a4a68'); g.fillStyle = pris(r, VIF); g.beginPath(); g.arc(a + 37, b + 47, 18, r() * 3, r() * 3 + 3.4); g.fill(); rond(g, a + 30, b + 40, 4, 'rgba(255,255,255,.8)'); } }); yield;
  vitrine('pizzeria', '#d8a468', '#8a3c2c', '#ffd88c', '#7a1c1c', function (g, r, x, y, w) { rond(g, x + 180, y + 104, 60, '#8a4a34'); rond(g, x + 180, y + 110, 44, '#2a1010'); rond(g, x + 180, y + 126, 28, '#f07a20'); rond(g, x + 180, y + 132, 17, '#ffd040'); comptoir(g, 18, 178, 474, 54, '#f0e8d8', '#c8342c'); for (var i = 0; i < 7; i++) { var a = 54 + i * 68; g.fillStyle = '#d8a050'; g.beginPath(); g.ellipse(a, 170, 27, 9, 0, 0, 7); g.fill(); g.fillStyle = '#e8c860'; g.beginPath(); g.ellipse(a, 168, 22, 6, 0, 0, 7); g.fill(); rond(g, a - 8, 168, 3, '#c8342c'); rond(g, a + 7, 167, 3, '#c8342c'); } silhouette(g, 120, 172, 1.35, '#fff', '#ddd'); }); yield;
  vitrine('bijoux', '#24346a', '#1c2444', '#e8f4ff', '#c8a24a', function (g, r, x, y) { for (var i = 0; i < 5; i++) { var a = 58 + i * 98; g.fillStyle = '#e8e2f0'; g.fillRect(a - 34, 176, 68, 58); g.fillStyle = '#3a4a8a'; bosse(g, a - 24, 120, 48, 58, 16); g.strokeStyle = '#ffd86a'; g.lineWidth = 4; g.beginPath(); g.arc(a, 128, 19, 0.3, 2.84); g.stroke(); poly(g, [a - 8, 150, a, 142, a + 8, 150, a, 162], '#bff4ff'); rond(g, a, 151, 2.5, '#fff'); } }); yield;
  vitrine('soleil', '#f08a4a', '#e8c890', '#ffe0f4', '#d8387a', function (g, r, x, y) { for (var i = 0; i < 4; i++) { var a = 24 + i * 120, l = g.createLinearGradient(0, 130, 0, 200); l.addColorStop(0, '#8a5ae8'); l.addColorStop(0.5, '#e8b0ff'); l.addColorStop(1, '#5a3ac8'); g.fillStyle = '#f4f0f6'; bosse(g, a, 118, 104, 92, 28); g.fillStyle = l; bosse(g, a + 8, 142, 88, 40, 16); g.fillStyle = '#c89068'; bosse(g, a + 20, 162, 62, 13, 6); } rond(g, x + 180, y + 34, 30, '#ffe04a'); }); yield;
  vitrine('police', '#9ab0c8', '#5a6478', '#f0f8ff', '#1c2c5a', function (g, r, x, y, w) { comptoir(g, x + 20, y + 88, w - 40, 54, '#24386a', '#c8d4e4'); silhouette(g, x + 120, y + 92, 1, '#24386a', '#1a2030'); silhouette(g, x + 250, y + 92, 1, '#24386a', '#1a2030', '#8d5a34'); for (var i = 0; i < 6; i++) { g.fillStyle = '#f0ead8'; g.fillRect(x + 60 + i * 42, y + 12, 32, 40); rond(g, x + 76 + i * 42, y + 27, 8, '#a8886a'); g.fillStyle = '#a02c2c'; g.fillRect(x + 64 + i * 42, y + 44, 24, 4); } }); yield;
  vitrine('hopital', '#cfe6e2', '#a8c0c0', '#ffffff', '#e4ecec', function (g, r, x, y, w) { comptoir(g, x + 90, y + 88, 180, 54, '#4aa8a0', '#fff'); silhouette(g, x + 150, y + 92, 1, '#fff', '#ccc'); silhouette(g, x + 226, y + 92, 1, '#4aa8a0', '#ccc', '#8d5a34'); [30, 130, 370, 440].forEach(function (a) { g.fillStyle = '#e8788a'; bosse(g, a, 176, 44, 46, 8); }); ecrire(g, 'ACCUEIL', x + 180, y + 30, 160, 26, '#e0485e', TXT); }); yield;
  vitrine('autos', '#e4e2e8', '#8a8c98', '#ffffff', '#3a2a5a', function (g, r) { [[24, '#c82838'], [262, '#3458c8']].forEach(function (c) { var a = c[0]; poly(g, [a, 206, a + 6, 178, a + 52, 168, a + 88, 138, a + 158, 138, a + 188, 170, a + 222, 180, a + 226, 206], c[1]); poly(g, [a + 64, 168, a + 94, 144, a + 122, 144, a + 122, 168], '#26344a'); poly(g, [a + 128, 144, a + 154, 144, a + 176, 168, a + 128, 168], '#26344a'); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(a + 8, 180, 210, 3); [50, 178].forEach(function (d) { rond(g, a + d, 206, 22, '#16161c'); rond(g, a + d, 206, 13, '#c8ccd4'); }); rond(g, a + 220, 186, 5, '#fff4c0'); }); }); yield;
  vitrine('disques', '#4a2a5a', '#2a1c30', '#ffc8f0', '#e8a030', function (g, r, x, y, w) { for (var i = 0; i < 6; i++) { g.fillStyle = pris(r, VIF); g.fillRect(x + 6 + i * 59, y + 12, 52, 52); rond(g, x + 32 + i * 59, y + 38, 20, '#121016'); rond(g, x + 32 + i * 59, y + 38, 7, pris(r, VIF)); } for (i = 0; i < 3; i++) { g.fillStyle = '#8a5a34'; g.fillRect(18 + i * 162, 178, 148, 54); for (var j = 0; j < 20; j++) { g.fillStyle = pris(r, VIF); g.fillRect(24 + i * 162 + j * 6.8, 158, 5.6, 26); } } }); yield;
  function rideau(nom, col, tag, tc) { var o = aO.place(508, 252), g = aO.g, i; g.save(); g.translate(o.x, o.y); g.fillStyle = col; g.fillRect(0, 0, o.w, o.h); for (i = 0; i < 25; i++) { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, i * 10, o.w, 3); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, i * 10 + 7, o.w, 3); } g.save(); g.translate(o.w / 2, 134); g.rotate(-0.05); ecrire(g, tag, 5, 6, 430, 92, 'rgba(12,8,20,.75)'); ecrire(g, tag, 0, 0, 430, 92, tc, null, '#1a1024', 11); g.restore(); g.fillStyle = '#26242c'; g.fillRect(0, 0, o.w, 10); g.fillRect(0, o.h - 12, o.w, 12); g.restore(); OUV[nom] = o; }
  rideau('rideau1', '#77808a', 'OUPS', '#ff5aa0'); rideau('rideau2', '#8a7a68', 'ZUT !', '#4ae0d0'); yield;

  /* petites ouvertures ; lumiere : couleur émise par les vitres */
  function ouverture(nom, w, h, peindre) { var o = aO.place(w, h), g = aO.g; [g, gE].forEach(function (k) { k.save(); k.translate(o.x, o.y); k.beginPath(); k.rect(0, 0, w, h); k.clip(); }); peindre(g, w, h, function (x, y, lw, lh, jour, nuit) { var l = g.createLinearGradient(x, y, x + lw * 0.4, y + lh); l.addColorStop(0, jour || '#7a9cb0'); l.addColorStop(1, '#1e2c3c'); g.fillStyle = l; g.fillRect(x, y, lw, lh); gE.fillStyle = nuit || '#ffa648'; gE.fillRect(x, y, lw, lh); }); g.restore(); gE.restore(); OUV[nom] = o; }
  function noir(x, y, w, h) { gE.fillStyle = '#000'; gE.fillRect(x, y, w, h); }
  function barreaux(g, col, xs, ys, x, y, w, h, ep) { xs.forEach(function (a) { g.fillStyle = col; g.fillRect(x + a * w - ep / 2, y, ep, h); noir(x + a * w - ep / 2, y, ep, h); }); ys.forEach(function (b) { g.fillStyle = col; g.fillRect(x, y + b * h - ep / 2, w, ep); noir(x, y + b * h - ep / 2, w, ep); }); }
  ouverture('hangar', 320, 252, function (g, w, h) { g.fillStyle = '#e0862c'; g.fillRect(0, 0, w, h); for (var i = 0; i < 20; i++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(i * 16, 0, 5, h); } g.fillStyle = '#3a2c28'; g.fillRect(w / 2 - 3, 0, 6, h); g.fillRect(0, 0, w, 7); for (i = 0; i < 16; i++) poly(g, [i * 24 - 20, h, i * 24 - 8, h, i * 24 + 12, h - 24, i * 24, h - 24], i % 2 ? '#20202a' : '#f0c030'); }); yield;
  ouverture('quai', 320, 252, function (g, w, h) { g.fillStyle = '#c8ccd0'; g.fillRect(0, 0, w, h); for (var i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, i * 42, w, 4); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, i * 42 + 4, w, 3); } g.fillStyle = '#e8b830'; g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h); for (i = 0; i < 8; i++) { g.fillStyle = '#20202a'; g.fillRect(0, i * 34, 12, 16); g.fillRect(w - 12, i * 34, 12, 16); } g.fillStyle = '#16161c'; g.fillRect(24, h - 24, 40, 24); g.fillRect(w - 64, h - 24, 40, 24); }); yield;
  ouverture('baie', 508, 252, function (g, w, h, v) { g.fillStyle = '#26262e'; g.fillRect(0, 0, w, h); v(6, 6, w - 12, h - 12, '#8ab4c4', '#ffb055'); var i; g.fillStyle = 'rgba(240,232,214,.5)'; g.fillRect(6, 6, 46, h - 12); g.fillRect(w - 52, 6, 46, h - 12); for (i = 0; i < 4; i++) { g.fillStyle = 'rgba(120,100,90,.35)'; g.fillRect(12 + i * 11, 6, 3, h - 12); g.fillRect(w - 48 + i * 11, 6, 3, h - 12); } g.fillStyle = 'rgba(196,170,140,.16)'; g.fillRect(58, 196, w - 116, 50); g.fillStyle = 'rgba(214,150,120,.42)'; bosse(g, 132, 158, 176, 46, 12); g.fillStyle = 'rgba(226,166,134,.5)'; bosse(g, 122, 184, 196, 34, 11); g.fillStyle = 'rgba(240,214,150,.55)'; bosse(g, 148, 168, 32, 26, 6); g.fillStyle = 'rgba(120,190,190,.5)'; bosse(g, 256, 168, 32, 26, 6); g.fillStyle = 'rgba(230,220,196,.5)'; g.fillRect(186, 62, 84, 56); g.fillStyle = 'rgba(70,130,150,.7)'; g.fillRect(191, 67, 74, 46); poly(g, [191, 113, 216, 84, 232, 98, 246, 88, 265, 113], 'rgba(230,150,90,.7)'); g.fillStyle = 'rgba(200,190,170,.6)'; g.fillRect(361, 128, 4, 88); g.fillRect(349, 214, 28, 4); poly(g, [350, 98, 376, 98, 388, 130, 338, 130], 'rgba(255,226,168,.78)'); for (i = 0; i < 7; i++) { g.save(); g.translate(82, 214); g.rotate(-0.9 + i * 0.3); g.fillStyle = i % 2 ? 'rgba(90,150,90,.7)' : 'rgba(60,116,70,.75)'; g.beginPath(); g.ellipse(0, -36, 7, 36, 0, 0, 7); g.fill(); g.restore(); } gE.fillStyle = 'rgba(40,20,10,.7)'; gE.fillRect(150, 172, 170, 60); barreaux(g, '#26262e', [0.33, 0.66], [], 6, 6, w - 12, h - 12, 7); }); yield;
  ouverture('garage', 320, 252, function (g, w, h) { g.fillStyle = '#efe8da'; g.fillRect(0, 0, w, h); for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) { g.fillStyle = 'rgba(40,30,40,.3)'; g.fillRect(12 + x * 76, 12 + y * 60, 66, 48); g.fillStyle = '#f7f1e4'; g.fillRect(15 + x * 76, 15 + y * 60, 63, 45); g.fillStyle = 'rgba(40,30,40,.12)'; g.fillRect(22 + x * 76, 22 + y * 60, 49, 31); } }); yield;
  ouverture('usine', 252, 252, function (g, w, h, v) { g.fillStyle = '#c8a888'; g.fillRect(0, 0, w, h); v(18, 34, w - 36, h - 48, '#7a9a9c', '#ffb45a'); g.fillStyle = '#c8a888'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, 110); g.quadraticCurveTo(w - 18, 34, w / 2, 18); g.quadraticCurveTo(18, 34, 0, 110); g.fill(); gE.fillStyle = '#000'; gE.beginPath(); gE.moveTo(0, 0); gE.lineTo(w, 0); gE.lineTo(w, 110); gE.quadraticCurveTo(w - 18, 34, w / 2, 18); gE.quadraticCurveTo(18, 34, 0, 110); gE.fill(); barreaux(g, '#2c3034', [0.02, 0.2, 0.4, 0.6, 0.8, 0.98], [0.2, 0.4, 0.6, 0.8, 0.99], 18, 34, w - 36, h - 48, 5); }); yield;
  ouverture('double', 252, 252, function (g, w, h, v) { g.fillStyle = '#c8a24a'; g.fillRect(0, 0, w, h); v(12, 12, w - 24, h - 20, '#5a7888', '#ffbc60'); barreaux(g, '#c8a24a', [0.5], [0.22], 12, 12, w - 24, h - 20, 12); g.fillStyle = '#ffe9a8'; g.fillRect(w / 2 - 22, 118, 5, 56); g.fillRect(w / 2 + 17, 118, 5, 56); }); yield;
  ['#8a2c34', '#24506a', '#3a6a44'].forEach(function (c, i) { ouverture('porte' + i, 124, 252, function (g, w, h, v) { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(12, 12, w - 24, h - 12); v(24, 24, w - 48, 62, '#9cb8c4', '#ffb050'); barreaux(g, c, [0.5], [], 24, 24, w - 48, 62, 6); g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(24, 104, w - 48, 56); g.fillRect(24, 172, w - 48, 62); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(28, 108, w - 56, 52); g.fillRect(28, 176, w - 56, 58); rond(g, w - 24, 144, 5, '#e8c050'); }); });
  ouverture('service', 124, 252, function (g, w, h) { g.fillStyle = '#4a5058'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a727c'; g.fillRect(9, 9, w - 18, h - 9); g.fillStyle = '#d8dce0'; g.fillRect(w - 40, 128, 20, 6); g.fillStyle = '#e8b830'; poly(g, [w / 2, 48, w / 2 + 20, 84, w / 2 - 20, 84], '#e8b830'); }); yield;
  ['#ffa648', '#ffbe6c', '#8cbcff'].forEach(function (n, i) { ouverture('fen' + i, 188, 156, function (g, w, h, v) { var vol = ['#3a6a7a', '#7a3a34', '#4a6a44'][i]; g.fillStyle = vol; g.fillRect(0, 6, 40, h - 14); g.fillRect(w - 40, 6, 40, h - 14); for (var k = 0; k < 17; k++) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(5, 12 + k * 8, 30, 3); g.fillRect(w - 35, 12 + k * 8, 30, 3); } g.fillStyle = '#f2ead8'; g.fillRect(40, 0, w - 80, h); v(48, 9, w - 96, h - 26, '#88a8b8', n); g.fillStyle = 'rgba(244,236,220,.55)'; poly(g, [48, 9, 82, 9, 48, 96], g.fillStyle); poly(g, [w - 48, 9, w - 82, 9, w - 48, 96], g.fillStyle); barreaux(g, '#f2ead8', [0.5], [0.45], 48, 9, w - 96, h - 26, 6); g.fillStyle = '#d8c8a8'; g.fillRect(36, h - 14, w - 72, 14); noir(0, h - 14, w, 14); }); });
  ouverture('haute', 380, 124, function (g, w, h, v) { g.fillStyle = '#3c4044'; g.fillRect(0, 0, w, h); v(7, 7, w - 14, h - 14, '#9ab4ac', '#ffb858'); barreaux(g, '#3c4044', [0.17, 0.33, 0.5, 0.67, 0.83], [0.5], 7, 7, w - 14, h - 14, 6); }); yield;
  ouverture('lucarne', 124, 124, function (g, w, h, v) { g.fillStyle = '#f0e8d6'; g.fillRect(0, 0, w, h); v(14, 12, w - 28, h - 26, '#88a8b8', '#ffa648'); barreaux(g, '#f0e8d6', [0.5], [0.5], 14, 12, w - 28, h - 26, 6); }); yield;

  /* ---------- enseignes et publicités : tout est inventé ---------- */
  var aE = new Atlas(2048, 2048), ENS = {}, aPeindre = [];
  function enseigne(cle, w, h, peindre) { var o = aE.place(w, h); ENS[cle] = o; aPeindre.push(function () { var g = aE.g; g.save(); g.translate(o.x, o.y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); peindre(g, w, h); g.restore(); }); }
  function bandeau(cle, txt, fond, encre, bord, police) { enseigne(cle, 405, 62, function (g, w, h) { var l = g.createLinearGradient(0, 0, 0, h); g.fillStyle = fond; g.fillRect(0, 0, w, h); l.addColorStop(0, 'rgba(255,255,255,.18)'); l.addColorStop(0.5, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.24)'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.strokeStyle = bord || encre; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10); ecrire(g, txt, w / 2, h / 2, w - 36, 42, encre, police); }); }
  var COMMERCES = [ // [nom, vitrine, fond, encre]
    ['Le Pain Perdu', 'boulangerie', '#7a3a1c', '#ffe2a8'], ['Mie Amour', 'boulangerie', '#c8407a', '#fff2dc'], ['Café Panique', 'cafe', '#1c4a44', '#ffcf5a'], ['Le Zinc Penché', 'cafe', '#3a1c24', '#ffb060'],
    ['La Page Cornée', 'livres', '#1f3f3a', '#f4e4bc'], ['Volt & Vilain', 'electro', '#14162a', '#5af0ff'], ['Télé Bancale', 'electro', '#3a1a5a', '#ffe04a'], ['Épicerie Minuit', 'epicerie', '#1c5a34', '#fff4c0'],
    ['Primeur Tardif', 'epicerie', '#d8742c', '#fff8e4'], ['Fleur de Bitume', 'fleurs', '#3a5a3c', '#ffc4d8'], ['Coupé Court', 'coiffeur', '#8a1c34', '#fff'], ['Le Hochet Royal', 'jouets', '#2c4aa8', '#ffe04a'],
    ['Banque Trou', 'banque', '#1c3a34', '#f0cf6a'], ['Crédit Mouette', 'banque', '#24508a', '#fff'], ['Nouilles Turbo', 'resto', '#b8201c', '#ffe05a'], ['La Fourchette Molle', 'resto', '#4a1c1c', '#ffcf8a'],
    ['Disques Rayés', 'disques', '#5a2478', '#ffc83c'], ['Chaussette Seule', 'mode', '#e0a02c', '#2a1430'], ['Fripes & Frissons', 'mode', '#2a2430', '#ff8ab8'], ['Hôtel Insomnie', 'hall', '#1c1c3a', '#ffd86a'],
    ['Assur. Peut-être', 'hall', '#2c5a78', '#fff'], ['Nébulon Conseil', 'hall', '#24242c', '#8af0e0'], ['Flou & Associés', 'hall', '#4a4450', '#f0ead8'], ['Gaufres du Phare', 'cafe', '#d83a4a', '#fff4c8']
  ];
  COMMERCES.forEach(function (c) { bandeau(c[0], c[0].toUpperCase(), c[2], c[3]); });
  ['Transports Escargot', 'Boulons & Fils', 'Cartons du Large', 'Ciments Mousse', 'Froid Polisson', 'Vis Sans Faim', 'Palettes Réunies', 'Câbles Emmêlés', 'Pneus Carrés', 'Sardines Bavardes'].forEach(function (n, i) { bandeau('ind' + i, n.toUpperCase(), ['#c8862c', '#24405a', '#8a2c24', '#4a5a54', '#2c78a0'][i % 5], '#fff6e0', '#20202a'); });
  bandeau('D1', 'PONTON DU PORT', '#24405a', '#fff', '#5af0e0'); bandeau('D2', 'PONTON DES VILLAS', '#24405a', '#fff', '#5af0e0'); bandeau('D3', 'PONTON DES MOUETTES', '#24405a', '#fff', '#5af0e0');
  var COLT = { planque: '#FFD23F', garage: '#FF8A3D', entrepot: '#FFB347', maison: '#7CFFB2', villa: '#5EF0FF', usine: '#FF9F1C', laverie: '#5EF0FF', pizzeria: '#FF6B6B', bronzage: '#FF79C6', concession: '#B388FF', hopital: '#FF5470', police: '#6CA8FF', shop: '#FFF4A8', drop: '#3DFFA2' };
  ville.places.forEach(function (p) { // lieux nommés : grands panneaux
    enseigne('L_' + p.id, 508, 92, function (g, w, h) {
      var col = COLT[p.type] || '#fff', fond = { hopital: '#f2f4f4', police: '#16285c', pizzeria: '#8a1418', laverie: '#0f4a6c', bronzage: '#5a1450', concession: '#2a1650' }[p.type] || '#1c1430', enc = p.type === 'hopital' ? '#d8304c' : col;
      g.fillStyle = fond; g.fillRect(0, 0, w, h); var l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,.16)'); l.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = l; g.fillRect(0, 0, w, h);
      g.strokeStyle = enc; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); ecrire(g, p.name.toUpperCase(), w / 2, h / 2, w - 48, 56, p.type === 'hopital' ? enc : col, null, p.type === 'hopital' ? null : '#0a0614', 7);
    });
  });
  [['HÔTEL', '#7a1430', '#ffd86a'], ['BILLARD', '#0f4a3a', '#c8ffb0'], ['KARAOKÉ', '#4a147a', '#ff9ae0'], ['NOUILLES', '#a81c14', '#ffe45a'], ['CINÉMA', '#141a4a', '#ff6a5a'], ['OUVERT', '#0c3a5a', '#6af4ff'], ['DISCO', '#1a0c3a', '#ff5ad0'], ['BAR', '#4a240c', '#ffb43c']].forEach(function (v, i) {
    enseigne('V' + i, 76, 332, function (g, w, h) { g.fillStyle = v[1]; g.fillRect(0, 0, w, h); g.strokeStyle = v[2]; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); var n = v[0].length, p = (h - 34) / n; for (var k = 0; k < n; k++) ecrire(g, v[0].charAt(k), w / 2, 17 + p * (k + 0.5), w - 22, Math.min(50, p * 0.98), v[2]); });
  });
  enseigne('THUNE', 320, 332, function (g, w, h) { g.fillStyle = '#2a1020'; g.fillRect(0, 0, w, h); rond(g, w / 2, 128, 112, '#8a5a14'); rond(g, w / 2, 124, 108, '#ffc832'); rond(g, w / 2, 124, 88, '#d8941c'); g.strokeStyle = '#fff0b0'; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, 124, 98, 0, 7); g.stroke(); ecrire(g, 'T', w / 2, 126, 150, 130, '#fff4c4', null, '#6a3a0c', 12); ecrire(g, 'THUNE', w / 2, 284, w - 26, 72, '#ffd23f', null, '#6a2408', 8); });
  var PUBS = 0;
  function pub(peindre) { enseigne('P' + (PUBS++), 405, 202, peindre); }
  function degrade(g, w, h, a, b) { var l = g.createLinearGradient(0, 0, w * 0.4, h); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, w, h); }
  pub(function (g, w, h) { degrade(g, w, h, '#f0402c', '#a01038'); g.fillStyle = '#fff'; g.beginPath(); g.arc(316, 112, 62, 0, PI); g.fill(); g.strokeStyle = '#ffd84a'; g.lineWidth = 7; for (var i = 0; i < 7; i++) { g.beginPath(); g.moveTo(266 + i * 16, 112); g.bezierCurveTo(250 + i * 18, 80, 300 + i * 10, 74, 270 + i * 16, 40); g.stroke(); } ecrire(g, 'NOUILLES', 126, 62, 230, 48, '#ffe45a'); ecrire(g, 'TURBO', 126, 108, 230, 58, '#fff'); ecrire(g, 'Prêtes avant la faim', 126, 164, 230, 22, '#ffe9c8', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#1c6a5a', '#0c2c34'); rond(g, 320, 96, 56, '#06181c'); rond(g, 320, 92, 50, '#0a2428'); for (var i = 0; i < 6; i++) { g.save(); g.translate(240 + i * 22, 24 + i * 12); g.rotate(0.4 * i); g.fillStyle = '#8ae08a'; g.fillRect(-15, -8, 30, 16); rond(g, 0, 0, 5, '#2c7a3c'); g.restore(); } ecrire(g, 'BANQUE TROU', 124, 74, 220, 46, '#f0d06a'); ecrire(g, 'Votre argent', 124, 124, 220, 22, '#fff', TXT); ecrire(g, 'part en vacances', 124, 150, 220, 22, '#fff', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#4a78d8', '#2a2c7a'); g.fillStyle = '#f4f0fa'; bosse(g, 210, 116, 178, 44, 16); g.fillStyle = '#e87aa0'; bosse(g, 262, 100, 126, 42, 14); rond(g, 236, 104, 18, '#e8b890'); ecrire(g, 'Z z z', 276, 58, 110, 36, '#fff'); ecrire(g, 'MATELAS', 108, 62, 190, 42, '#fff'); ecrire(g, 'LUNDI', 108, 106, 190, 52, '#ffd84a'); ecrire(g, 'Restez couché.', 108, 158, 190, 22, '#dfe8ff', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#ff8ac0', '#8a2cc8'); for (var i = 0; i < 26; i++) rond(g, (i * 71) % w, (i * 43) % h, 4 + i % 5 * 3, 'rgba(255,255,255,.25)'); g.fillStyle = '#28d0c0'; bosse(g, 296, 44, 62, 124, 12); g.fillStyle = '#d8f4f0'; g.fillRect(300, 38, 54, 9); ecrire(g, 'GLOUPS', 327, 104, 56, 20, '#fff'); ecrire(g, 'SODA GLOUPS', 146, 74, 268, 46, '#fff', null, '#5a1478', 7); ecrire(g, '0 % de raison', 146, 132, 250, 27, '#fff4a0', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#ffc02c', '#f0602c'); poly(g, [40, 76, 82, 76, 128, 40, 128, 156, 82, 122, 40, 122], '#2a1430'); g.strokeStyle = '#fff'; g.lineWidth = 8; for (var i = 0; i < 3; i++) { g.beginPath(); g.arc(134, 98, 24 + i * 20, -0.7, 0.7); g.stroke(); } ecrire(g, 'RADIO', 290, 54, 190, 44, '#2a1430'); ecrire(g, 'KLAXON', 290, 98, 200, 48, '#fff', null, '#2a1430', 7); ecrire(g, '88.8 — jamais le silence', 290, 152, 200, 20, '#2a1430', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#e8ecf0', '#9ab4c8'); g.strokeStyle = '#24487a'; g.lineWidth = 9; g.beginPath(); g.arc(320, 96, 52, PI, 0); g.stroke(); g.fillStyle = '#d83a4a'; g.beginPath(); g.arc(320, 96, 50, PI, 0); g.fill(); g.strokeStyle = '#24487a'; g.lineWidth = 6; g.beginPath(); g.moveTo(320, 96); g.lineTo(320, 158); g.arc(308, 158, 12, 0, PI); g.stroke(); rond(g, 340, 72, 9, '#9ab4c8'); rond(g, 300, 80, 7, '#9ab4c8'); ecrire(g, 'ASSURANCES', 134, 58, 230, 36, '#24487a'); ecrire(g, 'PEUT-ÊTRE', 134, 102, 230, 42, '#d83a4a'); ecrire(g, 'On verra bien.', 134, 156, 220, 23, '#24405a', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#20c0d8', '#14508a'); g.fillStyle = '#fff'; bosse(g, 236, 58, 140, 84, 40); g.fillStyle = '#c82c4a'; bosse(g, 244, 66, 124, 68, 32); g.fillStyle = '#fff'; for (var i = 0; i < 6; i++) { bosse(g, 252 + i * 19, 68, 16, 26, 5); bosse(g, 252 + i * 19, 106, 16, 24, 5); } ecrire(g, 'DENTIFRICE', 120, 58, 210, 34, '#fff'); ecrire(g, 'PLEIN PHARE', 120, 100, 210, 38, '#fff04a'); ecrire(g, 'Éteignez en ville', 120, 154, 200, 21, '#e4fbff', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#f4efe4', '#c8d8e0'); g.fillStyle = '#24408a'; g.fillRect(0, 0, 14, h); g.fillStyle = '#d8304a'; g.fillRect(w - 14, 0, 14, h); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(316, 116, 48, 32, -0.2, 0, 7); g.fill(); rond(g, 346, 76, 24, '#fff'); poly(g, [366, 74, 392, 82, 364, 88], '#f0a02c'); rond(g, 352, 72, 4, '#181420'); poly(g, [270, 100, 316, 98, 268, 142], '#8a98a8'); ecrire(g, 'VOTEZ', 140, 48, 210, 36, '#d8304a'); ecrire(g, 'MOUETTE', 140, 94, 226, 48, '#24408a'); ecrire(g, 'Elle vole, mais elle le dit', 140, 152, 226, 20, '#3a3448', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#2a1c34', '#0c0812'); g.fillStyle = '#e8a04a'; bosse(g, 296, 70, 72, 96, 10); g.fillStyle = '#fff2'; g.fillRect(304, 76, 10, 84); g.fillStyle = '#c8c8d0'; g.fillRect(318, 44, 28, 26); ecrire(g, 'BITUME', 146, 82, 250, 58, '#f0c89a', TXT); ecrire(g, 'le parfum qui colle', 146, 134, 240, 22, '#d8c8dc', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#b8142c', '#3a0420'); for (var i = 0; i < 22; i++) rond(g, i < 11 ? 14 + i * 38 : 14 + (i - 11) * 38, i < 11 ? 12 : h - 12, 5, i % 2 ? '#ffe45a' : '#fff'); [['♦', 276], ['♣', 326], ['♦', 376]].forEach(function (k, i) { g.fillStyle = '#fff'; bosse(g, k[1] - 22, 66, 44, 62, 7); ecrire(g, i === 1 ? '7' : 'T', k[1], 98, 40, 42, i === 1 ? '#d8142c' : '#d8941c'); }); ecrire(g, 'LE PETIT PERDANT', 126, 78, 222, 36, '#ffd84a'); ecrire(g, 'Casino : perdez avec style', 126, 126, 222, 20, '#fff', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#a8d84a', '#3c8a4a'); rond(g, 318, 106, 52, '#f0a04a'); poly(g, [274, 80, 280, 30, 312, 62], '#f0a04a'); poly(g, [362, 80, 356, 30, 324, 62], '#f0a04a'); rond(g, 300, 98, 7, '#1c1420'); rond(g, 336, 98, 7, '#1c1420'); poly(g, [312, 112, 324, 112, 318, 120], '#d8506a'); ecrire(g, 'CROQUETTES', 128, 56, 226, 34, '#fff'); ecrire(g, 'SIR MOUSTACHE', 128, 98, 226, 36, '#1c4a24'); ecrire(g, 'Il vous tolère mieux', 128, 152, 220, 21, '#fff', TXT); });
  pub(function (g, w, h) { degrade(g, w, h, '#ff9a4a', '#d8306a'); rond(g, 306, 118, 58, '#ffe45a'); g.fillStyle = '#1c4a7a'; g.fillRect(0, 142, w, 60); g.fillStyle = '#fff'; for (var i = 0; i < 9; i++) g.fillRect(180 + i * 25 % 200, 152 + i * 5, 26, 3); ecrire(g, 'PORT-LAGUNE', 150, 62, 280, 46, '#fff', null, '#7a1c4a', 7); ecrire(g, 'Souriez, c’est taxé', 146, 112, 260, 25, '#fff8d8', TXT); });
  function* peindreEnseignes() { police.peint = !police.ok; aE.rouvrir(); aE.g.fillStyle = '#1a1424'; aE.g.fillRect(0, 0, 2048, 2048); for (var i = 0; i < aPeindre.length; i++) { aPeindre[i](); if (i % 12 === 11) yield; } if (texE) texE.needsUpdate = true; }

  /* ---------- décalques transparents : plaques d'égout, taches, ombres de contact, tags, numéros ---------- */
  var aD = new Atlas(1024, 1024, true), DEC = {}, gD = aD.g;
  function decalque(nom, w, h, f) { var o = aD.place(w, h, 8); DEC[nom] = o; gD.save(); gD.translate(o.x, o.y); gD.beginPath(); gD.rect(0, 0, w, h); gD.clip(); f(gD, w, h); gD.restore(); }
  decalque('ombre', 120, 120, function (g, w, h) { var l = g.createLinearGradient(0, 0, 0, h), i; for (i = 0; i <= 8; i++) l.addColorStop(i / 8, 'rgba(10,6,18,' + (Math.pow(i / 8, 1.8) * 0.62).toFixed(3) + ')'); g.fillStyle = l; g.fillRect(0, 0, w, h); }); yield;
  decalque('coin', 120, 120, function (g, w, h) { var l = g.createRadialGradient(0, h, 0, 0, h, w), i; for (i = 0; i <= 8; i++) l.addColorStop(i / 8, 'rgba(10,6,18,' + (Math.pow(1 - i / 8, 1.8) * 0.62).toFixed(3) + ')'); g.fillStyle = l; g.fillRect(0, 0, w, h); }); yield;
  decalque('egout', 120, 120, function (g, w) { var c = w / 2; rond(g, c, c, 58, 'rgba(20,18,24,.75)'); rond(g, c, c, 52, '#4a484c'); g.strokeStyle = '#26242a'; g.lineWidth = 4; for (var i = 0; i < 4; i++) { g.beginPath(); g.arc(c, c, 10 + i * 12, 0, 7); g.stroke(); } for (i = 0; i < 12; i++) { g.save(); g.translate(c, c); g.rotate(i * PI / 6); g.fillStyle = '#6a686c'; g.fillRect(16, -2.5, 32, 5); g.restore(); } }); yield;
  decalque('grille', 120, 60, function (g, w, h) { g.fillStyle = '#2a282e'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a585e'; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = '#121016'; for (var i = 0; i < 9; i++) g.fillRect(12 + i * 11, 10, 6, h - 20); }); yield;
  decalque('tache', 120, 120, function (g) { var r = alea(7); for (var i = 0; i < 12; i++) { var x = 60 + (r() - 0.5) * 50, y = 60 + (r() - 0.5) * 50, j = 12 + r() * 24, l = g.createRadialGradient(x, y, 0, x, y, j); l.addColorStop(0, 'rgba(8,6,12,.15)'); l.addColorStop(1, 'rgba(8,6,12,0)'); g.fillStyle = l; g.fillRect(0, 0, 120, 120); } }); yield;
  decalque('podo', 120, 60, function (g, w, h) { g.fillStyle = '#e0a828'; g.fillRect(0, 0, w, h); for (var y = 0; y < 5; y++) for (var x = 0; x < 10; x++) { rond(g, 7 + x * 12, 7 + y * 12, 4, '#a8741c'); rond(g, 6 + x * 12, 6 + y * 12, 3, '#f8d060'); } }); yield;
  decalque('P', 90, 120, function (g, w, h) { ecrire(g, 'P', w / 2, h / 2, w, 112, 'rgba(240,238,230,.88)'); }); yield;
  decalque('LIVR', 380, 90, function (g, w, h) { ecrire(g, 'LIVRAISON', w / 2, h / 2, w - 10, 66, 'rgba(244,196,60,.85)'); }); yield;
  for (var nu = 1; nu < 10; nu++) (function (n) { decalque('n' + n, 104, 120, function (g, w, h) { ecrire(g, String(n), w / 2, h / 2, w, 112, 'rgba(255,248,232,.92)'); }); })(nu);
  ['CARGO LENT', 'MÔLE & CO', 'OCÉAN BIS', 'TRANS-BRUME', 'ESCALE 12'].forEach(function (t, i) { decalque('c' + i, 400, 90, function (g, w, h) { ecrire(g, t, w / 2, h / 2, w - 16, 74, 'rgba(255,250,238,.9)'); }); });
  [['THUNE', '#ffd23f'], ['mouette', '#5af0e0'], ['PLOUF', '#ff6ab0'], ['Rien ici', '#f4f0e6'], ['LÀ-HAUT', '#8aff7a']].forEach(function (t, i) { decalque('t' + i, 300, 120, function (g, w, h) { g.translate(w / 2, h / 2); g.rotate(-0.06); ecrire(g, t[0], 5, 6, w - 30, 74, 'rgba(10,6,18,.7)'); ecrire(g, t[0], 0, 0, w - 30, 74, t[1], null, '#1a1024', 9); }); });
  decalque('H', 180, 180, function (g, w, h) { rond(g, 90, 90, 88, 'rgba(60,66,78,.95)'); g.strokeStyle = '#f0c030'; g.lineWidth = 9; g.beginPath(); g.arc(90, 90, 78, 0, 7); g.stroke(); ecrire(g, 'H', 90, 92, 120, 110, '#f4f0e6'); }); yield;

  /* ---------- grilles découpées : 4 bandes répétables en largeur ---------- */
  function texGrille() {
    var c = toile(256, 256), g = c.getContext('2d'), i, y;
    g.fillStyle = '#fff'; for (i = 0; i < 8; i++) { poly(g, [i * 32 + 5, 64, i * 32 + 5, 14, i * 32 + 15, 3, i * 32 + 25, 14, i * 32 + 25, 64], '#f4efe2'); } g.fillStyle = '#cfc6b2'; g.fillRect(0, 22, 256, 7); g.fillRect(0, 48, 256, 7); // palissade
    g.fillStyle = '#fff'; g.fillRect(0, 66, 256, 6); g.fillRect(0, 122, 256, 5); for (i = 0; i < 16; i++) g.fillRect(i * 16 + 6, 68, 4, 58); // garde-corps
    g.strokeStyle = '#dfe4e8'; g.lineWidth = 3.4; for (i = -2; i < 18; i++) { g.beginPath(); g.moveTo(i * 16, 130); g.lineTo(i * 16 + 62, 192); g.moveTo(i * 16 + 62, 130); g.lineTo(i * 16, 192); g.stroke(); } g.fillStyle = '#fff'; g.fillRect(0, 128, 256, 6); // grillage
    g.fillStyle = '#fff'; g.fillRect(0, 193, 256, 6); g.fillRect(0, 249, 256, 7); g.lineWidth = 7; g.strokeStyle = '#fff'; for (i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 64, 252); g.lineTo(i * 64 + 32, 197); g.lineTo(i * 64 + 64, 252); g.stroke(); } // treillis
    return texture(c, true);
  }
  var BANDE = { palissade: [0.753, 0.998], gc: [0.506, 0.744], grillage: [0.256, 0.498], treillis: [0.002, 0.246] };
  function texHalo() { var c = toile(128, 128), g = c.getContext('2d'), l = g.createRadialGradient(64, 64, 0, 64, 64, 64), i; for (i = 0; i <= 10; i++) l.addColorStop(i / 10, 'rgba(255,255,255,' + Math.pow(1 - i / 10, 2.2).toFixed(3) + ')'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = l; g.fillRect(0, 0, 128, 128); return texture(c, true, false); }

  /* ====================================================================== matériaux et lots */
  var U = { nuit: { value: 0 }, hum: { value: 0 }, t: { value: 0 }, part: { value: 0 }, moyen: null }, mats = {}, lots = {}, texE = null;
  /* Chaque matière est une recette : elle n'est peinte que lorsqu'un secteur en a besoin (celles du quartier de départ d'abord). */
  var recettes = {};
  function lot(nom, recette, ech) { recettes[nom] = recette; mats[nom] = null; return (lots[nom] = new Lot(ech)); }
  function* peindre(nom) {
    if (mats[nom]) return mats[nom]; var m = recettes[nom](); if (m && typeof m.next === 'function') m = yield* m; mats[nom] = m; finesse(m);
    CH.demander([{ material: m, geometry: SANS, isMesh: false }]); yield; return m; // la carte graphique compile pendant que la suite se construit
  }
  var SANS = new THREE.BufferGeometry(); SANS.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3), 3));
  function greffe(mat, cle, uni, f) { mat.onBeforeCompile = function (s) { for (var k in uni) s.uniforms[k] = uni[k]; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aG; varying float vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG;'); f(s); }; mat.customProgramCacheKey = function () { return 'monde-' + cle; }; mat.extensions = { derivatives: true }; return mat; }
  function std(o) { o.vertexColors = true; return new THREE.MeshStandardMaterial(o); }
  function lam(o) { o.vertexColors = true; return new THREE.MeshLambertMaterial(o); }

  /* Sols : variation à grande échelle (casse la répétition) et eau de pluie (flaques lisses et sombres). */
  function matSol(nom, c, rugo, mouille) {
    var t = texture(c, true), moy = { value: moyenne(c) };
    return greffe(std({ map: t, roughness: rugo, metalness: 0 }), 'sol', { uHum: U.hum, uMoy: moy, uMou: { value: mouille } }, function (s) {
      s.fragmentShader = 'uniform float uHum, uMoy, uMou;\n' + s.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat gr = texture2D(map, vUv * 0.113 + 0.37, 2.0).g / uMoy, gr2 = texture2D(map, vUv * 0.031 + 0.11, 3.0).g / uMoy; diffuseColor.rgb *= clamp(0.45 + 0.32 * gr + 0.23 * gr2, 0.6, 1.4);\nfloat flaque = smoothstep(1.05, 0.86, gr) * uHum * uMou; diffuseColor.rgb *= 1.0 - uHum * uMou * 0.38 - flaque * 0.2;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(0.36, 0.06, flaque), uHum * uMou);');
    });
  }
  lot('route', function () { return matSol('route', texRoute(), 0.94, 1); }, 128);
  lot('dalle', function () { return matSol('dalle', texDalles(), 0.9, 0.85); }, 64);
  lot('place', function () { return matSol('place', texPlace(), 0.9, 0.85); }, 64);
  lot('cour', function () { return matSol('cour', texBetonSol(), 0.92, 0.95); }, 128);
  lot('herbe', function () { return matSol('herbe', texHerbe(), 1, 0.35); }, 96);
  lot('marque', function () { return greffe(std({ roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: texture(texUni(), true) }), 'marque', { uHum: U.hum }, function (s) { s.fragmentShader = 'uniform float uHum;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec4 us = texture2D(map, vUv * 5.0); diffuseColor.rgb *= 0.62 + 0.42 * us.g;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, uHum);'); }); }, 40);
  lot('decal', function () { return lam({ map: texture(aD.c, true, false), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); });
  lot('eau', function () { return greffe(std({ map: texture(texEau(), true), roughness: 0.08, metalness: 0.1 }), 'eau', { uT: U.t, uNuit: U.nuit }, function (s) { s.fragmentShader = 'uniform float uT, uNuit;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec2 o1 = vec2(uT * 0.03, uT * 0.021), o2 = vec2(-uT * 0.024, uT * 0.017); if (vG > 0.5) { o1 = vec2(0.0, uT * 1.5); o2 = vec2(0.1, uT * 1.1); } vec3 e1 = mapTexelToLinear(texture2D(map, vUv + o1)).rgb, e2 = mapTexelToLinear(texture2D(map, vUv * 1.37 + o2)).rgb; diffuseColor.rgb *= (e1 + e2) * 0.5;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (0.05 + uNuit * 0.75);'); }); }, 60);

  /* Façades : chaque fenêtre s'allume seule selon l'heure ; quelques-unes changent avec le temps. */
  function matFacade(nom, graine, fond, rugo, reflet) {
    var f = facade(fond, rugo, FAC[nom], graine);
    return greffe(std({ map: f.map, roughnessMap: f.masque, metalnessMap: f.masque, roughness: 1, metalness: 1, envMapIntensity: reflet || 1 }), 'facade', { uT: U.t, uPart: U.part, uNuit: U.nuit }, function (s) {
      s.fragmentShader = 'uniform float uT, uPart, uNuit;\nfloat hz(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
        'vec2 ce = vUv * 4.0, id = floor(ce) + 91.0; float gb = floor(vG * 997.0 + 0.5); id += vec2(mod(gb * 7.0, 211.0), mod(gb * 13.0, 173.0)); float h2 = hz(id.yx + 5.0), change = step(0.88, h2) * floor(uT / (14.0 + 400.0 * (h2 - 0.88)) + h2 * 60.0), h1 = hz(id + mod(change, 97.0) * 3.0);'
        + ' float al = step(h1, uPart), fl = clamp(max(fwidth(ce.x), fwidth(ce.y)) * 1.6 - 0.45, 0.0, 1.0); al = mix(al, uPart * 0.85, fl); float lu = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));'
        + ' vec3 te = mix(vec3(1.0, 0.4, 0.1), vec3(1.0, 0.62, 0.27), fract(h1 * 41.0)); te = mix(te, vec3(0.34, 0.62, 1.0), step(0.88, fract(h2 * 23.0))); te = mix(te, vec3(0.95, 0.3, 0.55), step(0.97, fract(h2 * 57.0))); vec2 lo = fract(ce); float lampe = mix(0.45 + 0.75 * smoothstep(0.15, 0.85, lo.y) + 0.35 * smoothstep(0.35, 0.0, abs(lo.x - 0.25 - 0.5 * fract(h1 * 7.0))), 0.9, fl); totalEmissiveRadiance += texelRoughness.r * al * te * lampe * (0.2 + 0.62 * fract(h1 * 17.0)) * (0.35 + 2.6 * min(lu, 0.3));');
    });
  }
  lot('verre', function () { return matFacade('verre', 201, '#2f5878', 90, 1.25); });
  lot('fume', function () { return matFacade('fume', 202, '#6a4630', 90, 1.2); });
  lot('beton', function () { return matFacade('beton', 203, '#aba295', 225); });
  lot('deco', function () { return matFacade('deco', 204, '#cfae7c', 200); });
  lot('brique', function () { return matFacade('brique', 205, '#a24e36', 230); });
  lot('pierre', function () { return matFacade('pierre', 206, '#d3bf98', 220); });
  lot('panneaux', function () { return matFacade('panneaux', 207, '#e0dcd2', 200); });
  lot('ruban', function () { return matFacade('ruban', 208, '#d8d8d2', 170, 1.15); });
  lot('or', function () { return matFacade('or', 209, '#c08a34', 60, 1.3); });

  lot('crepi', function () { return lam({ map: texture(texCrepi(), true) }); }, 64);
  lot('tole', function () { return std({ map: texture(texTole(), true), roughness: 0.55, metalness: 0.25 }); }, 64);
  lot('tuile', function () { return lam({ map: texture(texTuiles(), true) }); }, 32);
  lot('toit', function () { return lam({ map: texture(texToit(), true) }); }, 96);
  lot('uni', function () { return lam({ map: texture(texUni(), true) }); }, 48);
  lot('bois', function () { return lam({ map: texture(texBois(), true) }); }, 48);
  lot('metal', function () { return std({ roughness: 0.34, metalness: 0.62, envMapIntensity: 1.2 }); }, 48);
  lot('grille', function () { return lam({ map: texGrille(), alphaTest: 0.2, alphaToCoverage: true, side: THREE.DoubleSide }); }, 32); // bords lissés par l'anticrénelage : plus de scintillement au loin
  lot('ouv', function () { return greffe(std({ map: texture(aO.c, true, false), emissiveMap: texture(emO, true, false), emissive: new THREE.Color(1, 1, 1), roughness: 0.32, metalness: 0.05 }), 'ouv', { uPart: U.part, uNuit: U.nuit }, function (s) { s.fragmentShader = 'uniform float uPart, uNuit;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vG < 0.02 ? 0.14 + uNuit * 0.62 : step(vG, uPart + 0.12) * uNuit * 0.5;'); }); });
  lot('ens', function* () { yield* peindreEnseignes(); texE = texture(aE.c, true, false); texE.jetable = lettrees; return greffe(lam({ map: texE }), 'ens', { uNuit: U.nuit, uT: U.t }, function (s) { s.fragmentShader = 'uniform float uNuit, uT;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'float cli = vG > 0.5 ? 0.82 + 0.18 * step(0.12, fract(sin(floor(uT * 9.0) + vG * 40.0) * 437.0)) : 1.0; totalEmissiveRadiance += diffuseColor.rgb * (0.24 + uNuit * 0.75) * cli;'); }); });
  lot('neon', function () { return greffe(new THREE.MeshBasicMaterial({ vertexColors: true }), 'neon', { uNuit: U.nuit, uT: U.t }, function (s) { s.fragmentShader = 'uniform float uNuit, uT;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat cl = vG > 0.5 ? step(0.35, fract(uT * 0.7 + vG)) : 1.0; diffuseColor.rgb *= mix(0.8, 0.12 + 1.05 * cl, uNuit);'); }); });
  lot('halo', function () { return new THREE.MeshBasicMaterial({ map: texHalo(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); });
  /* ---------- zone d'essai de la norme graphique (3d/norme.js) : deux îlots commerçants, rues comprises ----------
   * « poser(true) » échange les lots concernés le temps de construire dans la zone : le code des bâtiments ne change pas. */
  var ZN = { blocs: { '4,2': 1, '4,3': 1 }, x0: 4 * P * T, z0: 2 * P * T, x1: (5 * P + 2) * T, z1: (4 * P + 2) * T }, ici = false, ENSM = ENSM_(), texEN = null, dur = {};
  var NO = GTC3D.norme && !/[?&]norme=0/.test(location.search) ? GTC3D.norme({ THREE: THREE, U: U, toile: toile, grande: grande, texture: texture, bruit: bruit, alea: alea, pris: pris, matiere: matiere, aniso: Math.min(4, aniso), sobre: ctx.q.niveau < 1, pas: P * T, rue: 2 * T, fin: window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 1 : 2 }) : null;
  if (NO) {
    [['uni', 1, 48], ['crepi', 0.8, 64], ['toit', 1, 96]].forEach(function (q) { lot(q[0] + '_n', function* () { var m = yield* peindre(q[0]); return NO.matSimple(m.map, q[0], q[1]); }, q[2]); });
    lot('route_n', function* () { return NO.matSol(yield* NO.bitume(), 'route', 1, 0.9, true); }, 128); lot('dalle_n', function* () { return NO.matSol(yield* NO.trottoir(), 'dalle', 0.85, 0.8, false); }, 64); lot('vitrine_n', function () { return NO.matVitrine(); });
    lot('ens_n', function* () {
      yield* peindre('ens'); if (!aE.c.width) yield* peindreEnseignes(); cEN = toile(2048 * EC, 2048 * EC); texEN = texture(cEN, true, false); texEN.jetable = lettrees; yield* peindreNorme();
      return greffe(lam({ map: texEN }), 'ens-n', { uNuit: U.nuit }, function (s) { s.fragmentShader = 'uniform float uNuit;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (0.03 + uNuit * 0.6);'); });
    });
  }
  var cEN;
  function* peindreNorme() { // mêmes emplacements que l'atlas des enseignes : seule l'image change
    if (!texEN) return; var g = cEN.getContext('2d'), k = cEN.width / 2048, i = 0, c; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(aE.c, 0, 0, cEN.width, cEN.width); g.scale(k, k);
    for (c in ENSM) { var e = ENSM[c], q = ENS[c]; NO.enseigne(g, { x: q.x, y: q.y, w: q.w, h: q.h, texte: e[0], fond: e[1], encre: e[2], haut: e[3] === 1, sous: typeof e[3] === 'string' ? e[3] : null }, i++); if (i % 6 === 0) yield; } texEN.needsUpdate = true;
  }
  function ENSM_() {
    var m = {}; COMMERCES.forEach(function (c) { m[c[0]] = [c[0], c[2], c[3]]; }); [['HÔTEL', '#7a1430', '#ffd86a'], ['BILLARD', '#0f4a3a', '#c8ffb0'], ['KARAOKÉ', '#4a147a', '#ff9ae0'], ['NOUILLES', '#a81c14', '#ffe45a'], ['CINÉMA', '#141a4a', '#ff6a5a'], ['OUVERT', '#0c3a5a', '#6af4ff'], ['DISCO', '#1a0c3a', '#ff5ad0'], ['BAR', '#4a240c', '#ffb43c']].forEach(function (v, i) { m['V' + i] = [v[0], v[1], v[2], 1]; });
    m.L_fa1 = ['Laverie Bulle d’Or', '#1c4f7a', '#ffffff', 'LAVAGE · SÉCHAGE · REPASSAGE — OUVERT 7 J / 7']; m.L_change = ['Bureau de change', '#6a2a22', '#ffffff', 'ACHAT · VENTE · TRANSFERTS D’ARGENT']; return m;
  }
  function poser(oui) { if (!NO || oui === ici) return; ici = oui; ['uni', 'crepi', 'toit', 'route', 'dalle', 'ens'].forEach(function (n) { var t = lots[n]; lots[n] = lots[n + '_n']; lots[n + '_n'] = t; }); }
  function bloc(i, j) { return !!(NO && ZN.blocs[i + ',' + j]); }
  /* Lot de façade : la version « norme » n'est créée qu'au premier usage. */
  function fac(nom) { if (!ici || nom === 'or') return lots[nom]; var k = nom + '_n', F0 = { verre: [201, '#6a7274', 120], fume: [202, '#5f4c3e', 120], beton: [203, '#a49a8c', 225], deco: [204, '#c4ad88', 205], brique: [205, '#8f5140', 228], pierre: [206, '#c4b496', 220], panneaux: [207, '#cfc6b4', 210], ruban: [208, '#cdc8ba', 195] }[nom]; if (!lots[k]) lot(k, function* () { return NO.matFacade(yield* NO.facade(F0[1], F0[2], FAC[nom], F0[0])); }); return lots[k]; }
  /* Vitrine à vraie profondeur : vitre en retrait, montants, soubassement et porte. */
  function devanture(F, u0, u1, h1, nom) {
    var w = u1 - u0, h0 = SOL + 1.6, al = C('#8b8a84'), n = Math.max(2, Math.round(w / 17)), i, u; lots.vitrine_n.quad(pt(F, u0, h0, -2.4), pt(F, u1, h0, -2.4), pt(F, u1, h1, -2.4), pt(F, u0, h1, -2.4), 0, 0, w, 25.4, BLANC, null, NO.theme(nom) + Math.min(w, 250) / 256);
    mb(L.uni, F, u0, 0, u1, h0 + 1.9, -4, -1.2, C('#6d655a'), true); mb(L.uni, F, u0, h1 - 1.3, u1, h1, -2.4, -1.2, al); for (i = 0; i <= n; i++) { u = u0 + (w - 0.8) * i / n; mb(L.uni, F, u, h0 + 1.9, u + 0.8, h1, -2.4, -1.4, al); } mb(L.uni, F, u0, h1 - 6.2, u1, h1 - 5.5, -2.4, -1.5, al);
    u = u0 + w * (n >> 1) / n; mb(L.metal, F, u + 1.6, SOL + 10.5, u + w / n - 1.6, SOL + 11.3, -2.2, -1.2, C('#b8b4aa'), true); mb(L.uni, F, u + 0.8, h0 + 1.9, u + 1.5, h1 - 6.2, -2.4, -1.5, al); mb(L.uni, F, u + w / n - 0.7, h0 + 1.9, u + w / n, h1 - 6.2, -2.4, -1.5, al);
  }

  lot('mur', function () { return new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); }); // volumes simples : seule géométrie envoyée au calcul des ombres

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
  /* Flaque de lumière au sol : coupée au bord du trottoir pour rester au ras de la chaussée comme des dalles. */
  function coupes(a, b) { var l = [a], k = Math.floor(a / (P * T)) - 1, e; for (; k * P * T < b; k++) for (e = 0; e < 2; e++) { var v = (k * P + e * 2) * T; if (v > a && v < b) l.push(v); } l.push(b); return l; }
  function surRoute(v) { return ((v % (P * T)) + P * T) % (P * T) < 2 * T; }
  function halo(x, y, h, w, d, col) {
    var X = h < 4 ? coupes(x - w, x + w) : [x - w, x + w], Z = h < 4 ? coupes(y - d, y + d) : [y - d, y + d], i, j;
    for (i = 0; i < X.length - 1; i++) for (j = 0; j < Z.length - 1; j++) {
      var a = X[i], b = X[i + 1], c = Z[j], e = Z[j + 1], hh = h < 4 && (surRoute((a + b) / 2) || surRoute((c + e) / 2)) ? h - SOL : h; if (b - a < 0.5 || e - c < 0.5) continue;
      lots.halo.quad([a, hh, e], [b, hh, e], [b, hh, c], [a, hh, c], (a - x + w) / 2 / w, (y + d - e) / 2 / d, (b - x + w) / 2 / w, (y + d - c) / 2 / d, col);
    }
  }
  function haloMur(F, u, h, n, w, k, col) { lots.halo.quad(pt(F, u - w, h - k, n), pt(F, u + w, h - k, n), pt(F, u + w, h + k, n), pt(F, u - w, h + k, n), 0, 0, 1, 1, col); }
  function tuile(tx, ty) { return tx < 0 || ty < 0 || tx >= N || ty >= N ? V.WATER : ville.tiles[ty * N + tx]; }
  function ombreBoite(x0, h0, z0, x1, h1, z1) { lots.mur.boite(x0, h0, z0, x1, h1, z1, BLANC, h0 > SOL ? 63 : 62); }
  function ombreMur(F, u0, h0, u1, h1, n0, n1) { mb(lots.mur, F, u0, h0, u1, h1, n0, n1, BLANC, true); }

  /* ====================================================================== sol */
  var L = lots, GRIS = C('#b4aea6'), PIERRE = C('#c9c0b0'), ACIER = C('#5c6670'), SOMBRE = C('#24242c'), BLANCS = C('#ece6da');
  var TEINTE = { centre: C('#d8ccd4'), port: C('#b8c0c4'), banlieue: C('#e2d4bc'), villas: C('#f0e2c6'), industrie: C('#c0b2a2') };
  function arrondi(x0, z0, x1, z1, r, n) { // rectangle à coins ronds, sens direct vu du dessus
    var o = [], cs = [[x1 - r, z1 - r, 0], [x1 - r, z0 + r, 1], [x0 + r, z0 + r, 2], [x0 + r, z1 - r, 3]], i, j;
    for (i = 0; i < 4; i++) for (j = 0; j <= n; j++) { var a = -PI / 2 + (i + j / n) * PI / 2; o.push([cs[i][0] + Math.cos(a) * r, cs[i][1] - Math.sin(a) * r]); } return o;
  }
  function couronne(l, a, b, h, col, h2) { // bande plate entre deux contours (a extérieur)
    var e = l.ech; for (var i = 0; i < a.length; i++) { var j = (i + 1) % a.length, p = [a[i], a[j], b[j], b[i]]; if (Math.abs(p[0][0] - p[1][0]) + Math.abs(p[0][1] - p[1][1]) + Math.abs(p[2][0] - p[3][0]) + Math.abs(p[2][1] - p[3][1]) < 1e-4) continue;
      var q = p.map(function (k, z) { return [k[0], h2 != null && z > 1 ? h2 : h, k[1]]; }), t = p.map(function (k) { return [k[0] / e, -k[1] / e]; });
      if (Math.abs(p[0][0] - p[1][0]) + Math.abs(p[0][1] - p[1][1]) < 1e-4) l.quadUV(q[1], q[2], q[3], q[3], t[1], t[2], t[3], t[3], col, 0, true); else if (Math.abs(p[2][0] - p[3][0]) + Math.abs(p[2][1] - p[3][1]) < 1e-4) l.quadUV(q[0], q[1], q[2], q[2], t[0], t[1], t[2], t[2], col, 0, true); else l.quadUV(q[0], q[1], q[2], q[3], t[0], t[1], t[2], t[3], col, 0); }
  }
  function jupe(l, a, h0, h1, bas, haut) { for (var i = 0; i < a.length; i++) { var p = a[i], q = a[(i + 1) % a.length], d = Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); if (d < 1e-4) continue; l.quad([p[0], h0, p[1]], [q[0], h0, q[1]], [q[0], h1, q[1]], [p[0], h1, p[1]], 0, h0 / l.ech, d / l.ech, h1 / l.ech, bas, haut); } }
  function gardeCorps(F, u0, u1, h, n) { // muret, montants et trois lisses
    var k = Math.max(1, Math.round((u1 - u0) / 64)), i, u; mb(L.uni, F, u0, h, u1, h + 2.6, n - 3, n, PIERRE, true);
    for (i = 0; i <= k; i++) { u = u0 + (u1 - u0) * i / k; mb(L.uni, F, u - 0.7, h + 2.6, u + 0.7, h + 12, n - 2.2, n - 0.8, ACIER, true); }
    mb(L.uni, F, u0, h + 11.4, u1, h + 12.8, n - 2.4, n - 0.6, C('#3c8a92'), true); L.grille.quad(pt(F, u0, h + 2.4, n - 1.5), pt(F, u1, h + 2.4, n - 1.5), pt(F, u1, h + 11.6, n - 1.5), pt(F, u0, h + 11.6, n - 1.5), 0, BANDE.gc[0], (u1 - u0) / 34, BANDE.gc[1], ACIER);
  }
  function quai(F, u0, u1, h) { // mur de quai, ligne d'algues, pneus et échelles
    var m = L.uni, vase = C('#3c4a34'), i, k = Math.round((u1 - u0) / 110), c; mq(m, F, u0, FOND, u1, -5.4, 0, C('#202a28'), vase); mq(m, F, u0, -5.4, u1, h, 0, C('#77766c'), C('#a8a194')); mb(m, F, u0, h - 1.6, u1, h + 0.05, 0, 1.5, PIERRE, true);
    for (i = 0; i < k; i++) { c = u0 + (i + 0.5) * (u1 - u0) / k; mb(m, F, c - 2.4, FOND, c + 2.4, h - 1.6, 0, 1, C('#8c877c')); if (i % 3 === 1) { mb(m, F, c + 18, FOND, c + 19, h, 1.2, 2, ACIER); mb(m, F, c + 24, FOND, c + 25, h, 1.2, 2, ACIER); for (var e = -6; e < h; e += 3) mb(m, F, c + 19, e, c + 24, e + 0.6, 1.2, 1.9, ACIER); } else mb(m, F, c + 30, -5.5, c + 37, h - 2, 0, 2.4, C('#1c1c22')); }
  }

  function* socle() {
    var n, i, j, k, x, z, R = L.route, M = L.marque, D = L.decal, larg = 2 * T, blanc = C('#d8d6d0'), jaune = C('#e0a020'), r = alea(5);
    var gris = [C('#ffffff', 0.9), C('#fff4ec', 0.8), C('#eef2ff', 0.98)];
    var RN = NO ? lots.route_n : R; for (n = 0; n <= NB; n++) { z = n * P * T; if (NO && z >= ZN.z0 && z < ZN.z1) { plan(R, 0, z, ZN.x0, z + larg, 0, gris[n % 3]); plan(RN, ZN.x0, z, ZN.x1, z + larg, 0, gris[n % 3]); plan(R, ZN.x1, z, MONDE, z + larg, 0, gris[n % 3]); } else plan(R, 0, z, MONDE, z + larg, 0, gris[n % 3]); for (i = 0; i < NB; i++) { var za = (i * P + 2) * T, zb = (i + 1) * P * T, e = R.ech; x = n * P * T; (NO && x >= ZN.x0 && x < ZN.x1 && za >= ZN.z0 && zb < ZN.z1 ? RN : R).quadUV([x, 0, zb], [x + larg, 0, zb], [x + larg, 0, za], [x, 0, za], [zb / e, x / e], [zb / e, (x + larg) / e], [za / e, (x + larg) / e], [za / e, x / e], gris[(n + i) % 3]); } }
    /* Marquages : axe, passages piétons, lignes d'arrêt, flèches. horiz : la rue va vers +x. */
    function bande(horiz, a, b, c, d, col) { if (horiz) plan(M, a, c, b, d, 0.22, col); else plan(M, c, a, d, b, 0.22, col); }
    function fleche(horiz, s, axe, sens, type) { // type 0 tout droit, 1 tout droit et tourne
      function f(px, py) { return horiz ? [s + sens * px, 0.22, axe + sens * py] : [axe - sens * py, 0.22, s + sens * px]; }
      function q(a, b, c, d) { M.quadUV(f(a[0], a[1]), f(b[0], b[1]), f(c[0], c[1]), f(d[0], d[1]), [0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2], blanc); }
      q([-13, 1.1], [5, 1.1], [5, -1.1], [-13, -1.1]); M.quadUV(f(5, 4), f(14, 0), f(5, -4), f(5, -4), [0, 0], [0.2, 0], [0, 0.2], [0, 0.2], blanc, 0, true); if (type) { q([-7, 1.1], [-3, 7.5], [-0.4, 6.4], [-4.4, 0]); M.quadUV(f(-5.5, 9.5), f(3.5, 11), f(1.6, 3.6), f(1.6, 3.6), [0, 0], [0.2, 0], [0, 0.2], [0, 0.2], blanc, 0, true); }
    }
    [true, false].forEach(function (hz) { for (n = 0; n <= NB; n++) for (i = 0; i < NB; i++) {
      var axe = (n * P + 1) * T, a = (i * P + 2) * T, b = (i + 1) * P * T, s; // axe
      for (s = a + 48; s < b - 48; s += 32) bande(hz, s, s + 14, axe - 0.9, axe + 0.9, jaune); bande(hz, a + 30, a + 42, axe - 0.9, axe + 0.9, jaune); bande(hz, b - 42, b - 30, axe - 0.9, axe + 0.9, jaune);
      for (k = 0; k < 6; k++) { s = axe - T + 4.2 + k * 10.1; bande(hz, a + 5, a + 23, s, s + 5.4, blanc); bande(hz, b - 23, b - 5, s, s + 5.4, blanc); } // zébras
      bande(hz, b - 30, b - 27, hz ? axe + 1.5 : axe - T + 2, hz ? axe + T - 2 : axe - 1.5, blanc); bande(hz, a + 27, a + 30, hz ? axe - T + 2 : axe + 1.5, hz ? axe - 1.5 : axe + T - 2, blanc);
      bande(hz, a + 30, b - 30, axe - T + 1.6, axe - T + 2.4, mul(blanc, 0.75)); bande(hz, a + 30, b - 30, axe + T - 2.4, axe + T - 1.6, mul(blanc, 0.75));
      fleche(hz, b - 56, hz ? axe + T / 2 : axe - T / 2, 1, (n + i) % 2); fleche(hz, a + 56, hz ? axe - T / 2 : axe + T / 2, -1, (n + i + 1) % 2);
      var q = a + 110 + r() * 160, c = axe + (r() < 0.5 ? -1 : 1) * (8 + r() * 12); if (hz) planImage(D, DEC.egout, q - 5, c - 5, q + 5, c + 5, 0.3); else planImage(D, DEC.egout, c - 5, q - 5, c + 5, q + 5, 0.3);
      for (k = 0; k < 2; k++) { q = a + 60 + r() * 260; c = axe + (r() < 0.5 ? -1 : 1) * 16; var j2 = 8 + r() * 9; if (hz) planImage(D, DEC.tache, q - j2, c - j2, q + j2, c + j2, 0.26); else planImage(D, DEC.tache, c - j2, q - j2, c + j2, q + j2, 0.26); }
    } });
    yield;
    /* Pourtour de la ville et pontons */
    for (k = 0; k < 4; k++) {
      var FV = cadre(k, 0, 0, MONDE, MONDE), trous = []; quai(FV, 0, MONDE, 0);
      ville.docks.forEach(function (dk) { var n2 = (dk.x - FV.x) * FV.nx + (dk.y - FV.z) * FV.nz; if (n2 > 0) trous.push(uDe(FV, dk.x, dk.y)); });
      var deb = 0; trous.concat([MONDE + 70]).forEach(function (u) { gardeCorps(FV, deb, Math.min(MONDE, u - 70), 0, -0.5); deb = u + 70; });
      trous.forEach(function (u) { var q, p; mb(L.bois, FV, u - 82, -1.6, u + 82, 0.1, 0, 9, C('#e8d0b0'), true);
        for (q = -80; q <= 80; q += 32) { p = pt(FV, u + q, 0, 8.4); L.bois.cyl(p[0], p[2], 1.9, 1.9, FOND, 5, 7, C('#a88a6c'), 1); L.uni.cyl(p[0], p[2], 2.2, 2.2, 3.4, 4.6, 7, C('#f0ece0'), 1); }
        [-66, 66].forEach(function (q2) { mb(L.uni, FV, u + q2 - 3, 0, u + q2 + 3, 34, -6, -3.4, C('#24405a'), true); mb(L.uni, FV, u + q2 - 1.4, 0, u + q2 + 1.4, 34.6, -6.6, -2.8, C('#e8e2d4'), true); }); mb(L.uni, FV, u - 66, 27, u + 66, 38, -5.4, -4, C('#24405a'), true); recto(L.ens, FV, ENS['D' + k], u - 34, 27.6, u + 34, 37.4, -5.5, -3.9); });
    }
  }
  /* Îlot : bordure, trottoir, intérieur. */
  function ilot(i, j) {
    var k, D = L.decal, gris0 = C('#ffffff', 0.9);
    poser(bloc(i, j)); var x0 = (i * P + 2) * T, z0 = (j * P + 2) * T, x1 = x0 + 12 * T, z1 = z0 + 12 * T, d = V.genre(V.DLIST[ville.dist[(j * P + 6) * N + i * P + 6]]), tc = TEINTE[d] || TEINTE.centre, c10 = arrondi(x0, z0, x1, z1, 12, 2), c7 = arrondi(x0 + 3.2, z0 + 3.2, x1 - 3.2, z1 - 3.2, 8.8, 2), c0 = arrondi(x0 + T, z0 + T, x1 - T, z1 - T, 0, 2);
    [[x0, z0], [x1 - 12, z0], [x0, z1 - 12], [x1 - 12, z1 - 12]].forEach(function (p) { plan(L.route, p[0], p[1], p[0] + 12, p[1] + 12, 0, gris0); });
    couronne(L.uni, c10, c7, SOL, C('#c2bbb0')); jupe(L.uni, c10, 0, SOL, C('#6c6862'), C('#a8a198')); couronne(d === 'industrie' || d === 'port' ? L.cour : L.dalle, c7, c0, SOL, tc);
    for (k = 0; k < 4; k++) { // caniveau sale, grilles et bandes podotactiles
      var F = cadre(k, x0, z0, x1, z1), O = DEC.ombre, h = 0.16; D.quad(pt(F, 12, h, 0), pt(F, F.L - 12, h, 0), pt(F, F.L - 12, h, 9), pt(F, 12, h, 9), O.u0, O.v0, O.u1, O.v1, C('#fff'));
      [170].forEach(function (u) { var G = DEC.grille; D.quad(pt(F, u, 0.3, 0.4), pt(F, u + 11, 0.3, 0.4), pt(F, u + 11, 0.3, 5.6), pt(F, u, 0.3, 5.6), G.u0, G.v0, G.u1, G.v1, BLANC); });
      [[14, 34], [F.L - 34, F.L - 14]].forEach(function (u) { var G = DEC.podo; D.quad(pt(F, u[0], SOL + 0.12, -12), pt(F, u[1], SOL + 0.12, -12), pt(F, u[1], SOL + 0.12, -4), pt(F, u[0], SOL + 0.12, -4), G.u0, G.v0, G.u1, G.v1, BLANC); });
    }
    /* intérieur de l'îlot : rectangles de même matière fusionnés */
    var bx = i * P + 3, bz = j * P + 3, vu = {}, tx, ty, w, hh, ok, bassin = tuile(bx, bz) === V.WATER;
    for (ty = 0; ty < 10; ty++) for (tx = 0; tx < 10; tx++) {
      var v = tuile(bx + tx, bz + ty); if (vu[ty * 10 + tx] || (v !== V.GRASS && v !== V.PLAZA)) continue;
      for (w = 1; tx + w < 10 && !vu[ty * 10 + tx + w] && tuile(bx + tx + w, bz + ty) === v; w++) { /* élargir */ } for (hh = 1, ok = true; ty + hh < 10 && ok;) { for (k = 0; k < w; k++) if (tuile(bx + tx + k, bz + ty + hh) !== v || vu[(ty + hh) * 10 + tx + k]) ok = false; if (ok) hh++; }
      for (k = 0; k < w * hh; k++) vu[(ty + (k / w | 0)) * 10 + tx + k % w] = 1;
      plan(v === V.GRASS ? L.herbe : i === 3 && j === 3 ? L.place : d === 'centre' ? L.dalle : L.cour, (bx + tx) * T, (bz + ty) * T, (bx + tx + w) * T, (bz + ty + hh) * T, SOL, v === V.GRASS ? (d === 'villas' ? C('#f2ffd8') : i === 3 && j === 3 ? C('#e8ffd0') : C('#ffffff', 0.95)) : i === 3 && j === 3 ? C('#fff') : tc);
    }
    if (bassin) for (k = 0; k < 4; k++) { // le mur regarde vers l'eau
      var bX = bx * T, bZ = bz * T, S = 10 * T, FB = k === 0 ? cadre(0, bX, bZ, bX + S, bZ) : k === 1 ? cadre(1, bX, bZ, bX, bZ + S) : k === 2 ? cadre(2, bX, bZ + S, bX + S, bZ + S) : cadre(3, bX + S, bZ, bX + S, bZ + S);
      quai(FB, 0, S, SOL); gardeCorps(FB, 6, S / 2 - 24, SOL, -1); gardeCorps(FB, S / 2 + 24, S - 6, SOL, -1); [S / 2 - 14, S / 2 + 14].forEach(function (u) { var p = pt(FB, u, 0, -6); L.uni.cyl(p[0], p[2], 3, 2.2, SOL, SOL + 6, 8, C('#24303a'), 1); L.uni.cyl(p[0], p[2], 3.6, 3.6, SOL + 6, SOL + 7.6, 8, C('#d8a02c'), 3); });
    }
    poser(false);
  }

  /* ====================================================================== bâtiments : pièces communes */
  var RDC = 41, UN = C('#ffffff'), VERTS = [C('#3c7a34'), C('#2c5c30'), C('#5c9440')], NEONS = ['#ff2478', '#14c4f0', '#ffae1c', '#1ce87c', '#9444ff', '#ff4a1c'].map(function (c) { return C(c); });
  /* Pan de façade : nombre entier de fenêtres, décalage propre au bâtiment pour varier les motifs. */
  function pan(nom, F, u0, h0, u1, h1, n, teinte, g, cw, ch) {
    var k = Math.max(1, Math.round((u1 - u0) / (cw || 26))), e = Math.max(1, Math.round((h1 - h0) / (ch || 31))), o = Math.floor(g * 4 % 1 * 4 + F.c), p = Math.floor(g * 16 % 1 * 4), t = teinte || UN;
    fac(nom).quad(pt(F, u0, h0, n), pt(F, u1, h0, n), pt(F, u1, h1, n), pt(F, u0, h1, n), o / 4, p / 4, (o + k) / 4, (p + e) / 4, h0 < 90 ? mul(t, 0.8) : t, t, g);
  }
  function toitPlat(x0, z0, x1, z1, h, col, mur, par) { // terrasse et acrotère
    var p = par == null ? 5 : par, e = 2.6, m = mur || PIERRE; plan(L.toit, x0, z0, x1, z1, h, col || C('#a8a29c')); if (!p) return;
    L.uni.boite(x0, h, z0, x1, h + p, z0 + e, m); L.uni.boite(x0, h, z1 - e, x1, h + p, z1, m); L.uni.boite(x0, h, z0 + e, x0 + e, h + p, z1 - e, m, 62 & ~48); L.uni.boite(x1 - e, h, z0 + e, x1, h + p, z1 - e, m, 62 & ~48);
  }
  function volume(nom, x0, z0, x1, z1, h0, h1, teinte, g, o) {
    o = o || {}; for (var k = 0; k < 4; k++) { var F = cadre(k, x0, z0, x1, z1); pan(nom, F, 0, h0, F.L, h1, 0, teinte, g, o.cw, o.ch); }
    if (o.toit !== false) toitPlat(x0, z0, x1, z1, h1, o.toit, o.mur, o.par); ombreBoite(x0, 0, z0, x1, h1 + (o.par == null ? 5 : o.par), z1);
  }
  /* Ceinture : une boîte à peine plus large que le volume (corniches, bandeaux). */
  function ceinture(x0, z0, x1, z1, h0, h1, d, col, l) { (l || L.uni).boite(x0 - d, h0, z0 - d, x1 + d, h1, z1 + d, col, 63); }
  function enTete(b) { // côtés du bâtiment donnant sur le trottoir
    var c = [tuile(b.x + (b.w >> 1), b.y + b.h), tuile(b.x + b.w, b.y + (b.h >> 1)), tuile(b.x + (b.w >> 1), b.y - 1), tuile(b.x - 1, b.y + (b.h >> 1))]; return c.map(function (v) { return v === V.WALK ? 2 : v === V.BUILD ? 0 : 1; });
  }
  function contact(b) { // ombre douce au pied des murs
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, h = SOL + 0.14, w = b.kind === 'container' ? 9 : 17, D = L.decal, O = DEC.ombre, Q = DEC.coin, k, c = [];
    for (k = 0; k < 4; k++) { var F = cadre(k, x0, z0, x1, z1), m = pt(F, F.L / 2, 0, 8), v = tuile(Math.floor(m[0] / T), Math.floor(m[2] / T)); c[k] = v !== V.BUILD && v !== V.WATER; if (c[k]) D.quad(pt(F, F.L, h, 0), pt(F, 0, h, 0), pt(F, 0, h, w), pt(F, F.L, h, w), O.u0, O.v0, O.u1, O.v1, BLANC); }
    for (k = 0; k < 4; k++) if (c[k] && c[(k + 1) % 4]) { F = cadre(k, x0, z0, x1, z1); D.quad(pt(F, F.L, h, 0), pt(F, F.L, h, w), pt(F, F.L + w, h, w), pt(F, F.L + w, h, 0), Q.u0, Q.v0, Q.u1, Q.v1, BLANC); }
  }
  function neon(F, u0, h0, u1, h1, n, ep, col, g) { // tube lumineux droit
    if (Math.abs(u1 - u0) >= Math.abs(h1 - h0)) mb(L.neon, F, Math.min(u0, u1), h0 - ep / 2, Math.max(u0, u1), h0 + ep / 2, n < 1.01 ? n : Math.max(1, n - 0.4), n + ep, col, false, g); else mb(L.neon, F, u0 - ep / 2, h0, u0 + ep / 2, h1, n < 1.01 ? n : Math.max(1, n - 0.4), n + ep, col, false, g);
  }
  function cadreNeon(F, u0, h0, u1, h1, n, ep, col, g) { neon(F, u0, h0, u1, h0, n, ep, col, g); neon(F, u0, h1, u1, h1, n, ep, col, g); neon(F, u0, h0, u0, h1, n, ep, col, g); neon(F, u1, h0, u1, h1, n, ep, col, g); }
  function store(F, u0, u1, h, a, b) { // store de commerce rayé
    var k = Math.max(4, Math.round((u1 - u0) / 9)), w = (u1 - u0) / k, i, c, B = 3, H = h - 6.5, S = 14; for (i = 0; i < k; i++) { c = i % 2 ? a : b; var u = u0 + i * w; L.uni.quad(pt(F, u, H, S), pt(F, u + w, H, S), pt(F, u + w, h, B), pt(F, u, h, B), 0, 0, 0.1, 0.3, c, mul(c, 1.1)); L.uni.quad(pt(F, u, H - 2.6, S), pt(F, u + w, H - 2.6, S), pt(F, u + w, H, S), pt(F, u, H, S), 0, 0, 0.1, 0.1, mul(c, 0.85)); }
    L.uni.quad(pt(F, u1, H - 0.2, S), pt(F, u0, H - 0.2, S), pt(F, u0, h - 0.4, B), pt(F, u1, h - 0.4, B), 0, 0, 0.5, 0.3, mul(a, 0.45)); [[u0, -1], [u1, 1]].forEach(function (e) { var p = [pt(F, e[0], H, S), pt(F, e[0], h, B), pt(F, e[0], H, B)]; if (e[1] > 0) L.uni.trig(p[0], p[2], p[1], a); else L.uni.trig(p[2], p[0], p[1], a); }); lots.mur.quad(pt(F, u0, H + 1, B), pt(F, u1, H + 1, B), pt(F, u1, H, S), pt(F, u0, H, S), 0, 0, 1, 1, UN);
  }
  function lame(F, u, h, o, col, g) { // enseigne verticale perpendiculaire au mur
    var H = 54, P0 = 3, P1 = 15.4; mb(L.uni, F, u - 1.5, h, u + 1.5, h + H, P0, P1, SOMBRE, true); mb(L.uni, F, u - 0.6, h + 8, u + 0.6, h + 9.5, 0, P0, ACIER, true);
    L.ens.quad(pt(F, u + 1.7, h + 1, P1 - 0.5), pt(F, u + 1.7, h + 1, P0 + 0.5), pt(F, u + 1.7, h + H - 1, P0 + 0.5), pt(F, u + 1.7, h + H - 1, P1 - 0.5), o.u0, o.v0, o.u1, o.v1, BLANC, null, g); L.ens.quad(pt(F, u - 1.7, h + 1, P0 + 0.5), pt(F, u - 1.7, h + 1, P1 - 0.5), pt(F, u - 1.7, h + H - 1, P1 - 0.5), pt(F, u - 1.7, h + H - 1, P0 + 0.5), o.u0, o.v0, o.u1, o.v1, BLANC, null, g);
    mb(L.neon, F, u - 0.8, h - 1, u + 0.8, h + H + 1, P1, P1 + 1.2, col, false, g); var p = pt(F, u, 0, 16); halo(p[0], p[2], SOL + 0.3, 26, 26, mul(col, 0.35));
  }
  function panneauPub(F, u, h, w, i, r) { // grand panneau 2:1 sur pieds, éclairé par des rampes
    var H = w / 2, o = ENS['P' + i % PUBS], k; for (k = -1; k <= 1; k++) { L.uni.barre(pt(F, u + k * w * 0.38, h, -4), pt(F, u + k * w * 0.38, h + 12 + H, -4), 1.1, ACIER); L.uni.barre(pt(F, u + k * w * 0.38, h, -20), pt(F, u + k * w * 0.38, h + 10 + H * 0.7, -5), 0.8, ACIER); }
    mb(L.uni, F, u - w / 2 - 2, h + 10, u + w / 2 + 2, h + 14 + H, -3.4, 0, SOMBRE, true); image(L.ens, F, o, u - w / 2, h + 12, u + w / 2, h + 12 + H, 0.3); ombreMur(F, u - w / 2, h + 10, u + w / 2, h + 14 + H, -3, 0);
    for (k = -1; k <= 1; k++) { mb(L.uni, F, u + k * w * 0.33 - 1.8, h + 8, u + k * w * 0.33 + 1.8, h + 9.6, 0, 7, ACIER, true); mb(L.neon, F, u + k * w * 0.33 - 1.8, h + 9.6, u + k * w * 0.33 + 1.8, h + 10.4, 4.6, 7, C('#fff0c8'), true); } haloMur(F, u, h + 12 + H / 2, 1.4, w * 0.75, H * 0.95, C('#8a7a6a', 0.5)); void r;
  }

  /* ---------- toitures équipées ---------- */
  function machine(t, x, z, h, r) {
    var u = L.uni, k, c = pris(r, [C('#b8bcbc'), C('#9aa0a4'), C('#c8c2b4')]), j;
    if (t === 0) { u.boite(x - 9, h + 1.5, z - 6, x + 9, h + 12, z + 6, c); u.boite(x - 8, h, z - 5, x + 8, h + 1.5, z + 5, SOMBRE, 60); u.cyl(x - 4, z, 4, 4, h + 12, h + 13.4, 7, SOMBRE, 1); u.cyl(x + 4.6, z, 4, 4, h + 12, h + 13.4, 7, SOMBRE, 1); }
    else if (t === 1) { u.boite(x - 11, h, z - 9, x + 11, h + 21, z + 9, C('#c8bca8')); u.boite(x - 12.4, h + 21, z - 10.4, x + 12.4, h + 23, z + 10.4, C('#5a5860'), 63); image(L.ouv, cadre(0, x - 11, z - 9, x + 11, z + 9), OUV.service, 6, h, 16, h + 18, 0.3, BLANC, 0.93); }
    else if (t === 2) { for (k = 0; k < 4; k++) L.uni.barre([x + (k & 1 ? 6 : -6), h, z + (k & 2 ? 6 : -6)], [x + (k & 1 ? 5 : -5), h + 14, z + (k & 2 ? 5 : -5)], 0.8, ACIER); L.bois.cyl(x, z, 9.5, 9, h + 13, h + 31, 9, C('#c08a5c'), 2); u.cyl(x, z, 10.4, 0.4, h + 31, h + 38, 9, C('#6a4a3a'), 0); u.cyl(x, z, 9.9, 9.9, h + 22, h + 23.4, 9, SOMBRE, 0); }
    else if (t === 3) { u.boite(x - 13, h, z - 8, x + 13, h + 3, z + 8, BLANCS); var v = C('#4a8aa8'); L.metal.quad([x - 12, h + 3, z + 7], [x + 12, h + 3, z + 7], [x + 12, h + 10, z], [x - 12, h + 10, z], 0, 0, 1, 1, v); L.metal.quad([x + 12, h + 3, z - 7], [x - 12, h + 3, z - 7], [x - 12, h + 10, z], [x + 12, h + 10, z], 0, 0, 1, 1, v); L.metal.trig([x + 12, h + 3, z + 7], [x + 12, h + 3, z - 7], [x + 12, h + 10, z], v); L.metal.trig([x - 12, h + 3, z - 7], [x - 12, h + 3, z + 7], [x - 12, h + 10, z], v); }
    else if (t === 4) { L.uni.barre([x, h, z], [x, h + 9, z], 0.9, ACIER); u.boule(x + 2, h + 11, z, 1.6, 7, 7, 8, 5, BLANCS, r() * 6, 0, 0.5); L.uni.barre([x, h + 10, z], [x + 7, h + 14, z], 0.4, ACIER); }
    else if (t === 5) { j = 34 + r() * 26; L.uni.barre([x, h, z], [x, h + j, z], 0.9, BLANCS); for (k = 0; k < 4; k++) L.uni.barre([x - 7 + k, h + j * 0.6 + k * 4, z], [x + 7 - k, h + j * 0.6 + k * 4, z], 0.4, BLANCS); L.neon.boite(x - 1.3, h + j, z - 1.3, x + 1.3, h + j + 2.6, z + 1.3, C('#ff2a3c'), 62, 0.5 + r() * 0.4); }
    else if (t === 6) { for (k = 0; k < 2; k++) { var zz = z - 8 + k * 13; L.metal.quad([x - 12, h + 2, zz + 5], [x + 12, h + 2, zz + 5], [x + 12, h + 8, zz - 3], [x - 12, h + 8, zz - 3], 0, 0, 1, 1, C('#1c3a78')); u.quad([x + 12, h, zz - 3.2], [x - 12, h, zz - 3.2], [x - 12, h + 8, zz - 3.2], [x + 12, h + 8, zz - 3.2], 0, 0, 0.5, 0.2, ACIER); u.trig([x + 12, h + 2, zz + 5], [x + 12, h, zz - 3], [x + 12, h + 8, zz - 3], ACIER); u.trig([x - 12, h, zz - 3], [x - 12, h + 2, zz + 5], [x - 12, h + 8, zz - 3], ACIER); } }
    else if (t === 7) { L.bois.boite(x - 13, h, z - 13, x + 13, h + 0.8, z + 13, C('#d8b890')); u.boite(x - 13, h, z - 13, x - 8, h + 5, z + 13, C('#7a4a34')); for (k = 0; k < 4; k++) u.boule(x - 10.5, h + 7, z - 10 + k * 6.6, 4, 4 + r() * 3, 4, 5, 3, VERTS[k % 3], r() * 3); u.boite(x, h + 0.8, z - 3, x + 9, h + 4, z + 3, pris(r, [C('#e8602c'), C('#2c98a0'), C('#e8b02c')])); }
    else { u.boite(x - 15, h + 3, z - 2.4, x + 15, h + 7, z + 2.4, C('#a8aeb0'), 63); u.boite(x + 11, h, z - 2.4, x + 15, h + 3, z + 2.4, C('#a8aeb0')); u.boite(x - 12, h, z - 1, x - 10, h + 3, z + 1, SOMBRE); u.cyl(x - 8, z + 9, 2.4, 2.4, h, h + 7, 6, C('#8a8e90'), 1); u.cyl(x + 2, z + 9, 3, 3, h, h + 5, 6, C('#8a8e90'), 1); }
  }
  function machines(x0, z0, x1, z1, h, r, choix, densite) {
    var nx = Math.max(1, Math.floor((x1 - x0 - 8) / 34)), nz = Math.max(1, Math.floor((z1 - z0 - 8) / 34)), cases = [], i, j; if (x1 - x0 < 34 || z1 - z0 < 30) return;
    for (i = 0; i < nx; i++) for (j = 0; j < nz; j++) cases.push([x0 + 4 + (i + 0.5) * (x1 - x0 - 8) / nx, z0 + 4 + (j + 0.5) * (z1 - z0 - 8) / nz]); cases.sort(function () { return r() - 0.5; });
    cases.slice(0, Math.min(cases.length, choix.length, densite || 4)).forEach(function (c, k) { machine(choix[k], c[0], c[1], h, r); });
  }
  function heliport(x, z, h, r) { L.uni.cyl(x, z, r, r, h, h + 3, 20, C('#6a7078'), 1); planImage(L.decal, DEC.H, x - r, z - r, x + r, z + r, h + 3.25); for (var i = 0; i < 6; i++) { var a = i * PI / 3; L.neon.boite(x + Math.cos(a) * r - 1, h + 3, z + Math.sin(a) * r - 1, x + Math.cos(a) * r + 1, h + 4.6, z + Math.sin(a) * r + 1, C(i % 2 ? '#5aff9a' : '#ff4a3c'), 62, 0); } }

  /* ---------- rez-de-chaussée commerçant ---------- */
  var tirage = 0;
  function rez(b, F, o) { // o : mur, theme (vitrine unique), entree, noms
    var r = o.r, m = o.mur, lon = F.L, nv = Math.max(1, Math.round((lon - 8) / 54)), w = (lon - 8 - (nv - 1) * 5) / nv, i, u, H = SOL + 27, g = o.g;
    mb(L.uni, F, 0, H, lon, RDC, -4, 2.2, m); mb(L.uni, F, 0, RDC - 1.6, lon, RDC + 1.6, 0, 3.6, mul(m, 1.35), true); mb(L.uni, F, 0, 0, 4, H, -4, 2.2, m); mb(L.uni, F, lon - 4, 0, lon, H, -4, 2.2, m);
    for (i = 0; i < nv; i++) {
      u = 4 + i * (w + 5); if (i) { mb(L.uni, F, u - 5, 0, u, H, -3, 2.2, m);  }
      var com = o.theme ? null : COMMERCES[(tirage++) * 7 % COMMERCES.length], v = o.theme || com[1], entree = o.entree && i === (nv >> 1);
      if (entree) { var mil = u + w / 2; image(L.ouv, F, OUV.double, mil - 14, SOL, mil + 14, H, 0, BLANC, 0); image(L.ouv, F, OUV.hall, u, SOL, mil - 14, H, 0); image(L.ouv, F, OUV.hall, mil + 14, SOL, u + w, H, 0); mb(L.uni, F, mil - 22, H + 1, mil + 22, H + 4, 0, 13, SOMBRE, true); neon(F, mil - 22, H + 2.5, mil + 22, H + 2.5, 13, 1.1, NEONS[2]); ombreMur(F, mil - 22, H + 1, mil + 22, H + 4, 0, 13); mb(L.uni, F, mil - 9, SOL, mil + 9, SOL + 0.35, 0, 13, C('#8a2030'), true); }
      else { var nv2 = r() < 0.09 && !o.theme ? 'rideau' + (1 + (r() * 2 | 0)) : v; if (ici) devanture(F, u, u + w, H, v); else image(L.ouv, F, OUV[nv2] || OUV.hall, u, SOL, u + w, H, 0); }
      if (com && !entree) { mb(L.uni, F, u + 1, H + 1.6, u + w - 1, RDC - 2.2, 2.2, 3.2, SOMBRE, true); image(L.ens, F, ENS[com[0]], u + 1.6, H + 2.2, u + w - 1.6, RDC - 2.8, 3.4); if (r() < 0.5) store(F, u, u + w, H + 1.5, C(com[2]), C(r() < 0.5 ? '#f2e8d4' : com[3])); else if (r() < 0.35) neon(F, u + 2, H + 1, u + w - 2, H + 1, 3.2, 0.9, pris(r, NEONS)); }
      var p = pt(F, u + w / 2, 0, 15); halo(p[0], p[2], SOL + 0.28, F.nx ? 25 : 34, F.nx ? 34 : 25, v === 'electro' || v === 'laverie' ? C('#5a8ab0', 0.7) : C('#c8823c', 0.7));
    }
    void g;
  }
  function flanc(b, F, m, r, g) { // côté cour : mur nu, portes de service, tags, climatiseurs
    mq(L.crepi, F, 0, 0, F.L, RDC, 0, mul(m, 0.55), mul(m, 0.95)); image(L.ouv, F, OUV.service, F.L * 0.2, SOL, F.L * 0.2 + 13, SOL + 25, 0.4, BLANC, 0.95); if (r() < 0.75) image(L.decal, F, DEC['t' + (r() * 5 | 0)], F.L * 0.4, SOL + 5, F.L * 0.4 + 44, SOL + 22, 0.25);
    for (var i = 0; i < 1; i++) { var u = F.L * 0.76; mb(L.uni, F, u, 26, u + 11, 34, 0, 5, C('#b0b4b4'), true); mb(L.uni, F, u + 1.5, 27.4, u + 9.5, 32.6, 5, 5.4, SOMBRE); } mb(L.uni, F, F.L - 5, 0, F.L - 3.2, RDC, 0, 1.8, ACIER); void b; void g;
  }

  /* ====================================================================== gratte-ciel : huit familles */
  var noTour = 0;
  function tour(b) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, W = x1 - x0, H = ctx.hauteur(b), r = alea(b.seed + 3), g = 0.03 + (b.seed % 900) / 1000, cote = enTete(b), k, F, i, h, haute = H > 300;
    var type = haute ? ['verre', 'deco', 'croix', 'ruban', 'fume', 'beton', 'deco', 'verre', 'ruban', 'fume'][noTour++ % 10] : ['brique', 'pierre', 'panneaux', 'beton', 'pierre', 'brique', 'deco', 'panneaux'][noTour++ % 8];
    var MURS = { verre: '#3a4654', croix: '#d8dce0', fume: '#4a3028', beton: '#9a9084', deco: '#c8a878', brique: '#8a7a68', pierre: '#c4b290', panneaux: '#4a4e54', ruban: '#c8ccc8' }, m = C(MURS[type]), rue = 0;
    for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); if (cote[k] === 2) { rez(b, F, { r: r, mur: m, g: g, entree: !rue++ }); } else if (cote[k] === 1) flanc(b, F, m, r, g); }
    var t = { verre: ['#ffffff', '#c8e8e0', '#d8d0f0'], croix: ['#a8b8c8'], fume: ['#ffffff', '#e8c8c0'], beton: ['#fff4e4', '#e8d8d0', '#d8e0e4'], deco: ['#ffffff', '#ffe0c8', '#f0e8d8'], brique: ['#ffffff', '#e0b0a0', '#ffd8b0'], pierre: ['#ffffff', '#ffdcc0', '#e8e8e0'], panneaux: ['#ffffff'], ruban: ['#ffffff', '#ffe8d0', '#d8ecf0'] }[type]; t = C(pris(r, t));
    var toit = C(b.roof, 0.9), im, a, c, d;
    if (type === 'verre' || type === 'croix') {
      a = Math.round(H * 0.7 / 31) * 31; volume('verre', x0, z0, x1, z1, RDC, RDC + a, t, g, { toit: toit, mur: C('#8a98a4') }); im = 20; var hb = RDC + a, x2 = x0 + im * (b.seed % 2), z2 = z0 + im, x3 = x1 - im, z3 = z1 - im * (b.seed % 3 ? 1 : 0);
      volume('verre', x2, z2, x3, z3, hb, H, t, g + 0.2, { toit: toit, mur: C('#c8d4dc'), par: 9 }); L.neon.boite(x2 - 0.6, H + 8, z2 - 0.6, x3 + 0.6, H + 9.6, z3 + 0.6, NEONS[b.seed % 6], 60);
      for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); if (type === 'croix') { var mod = a / Math.max(1, Math.round(a / F.L)); for (h = RDC; h < hb - 5; h += mod) { L.uni.barre(pt(F, 2, h, 1), pt(F, F.L - 2, h + mod, 1), 2, BLANCS); L.uni.barre(pt(F, F.L - 2, h, 1), pt(F, 2, h + mod, 1), 2, BLANCS); mb(L.uni, F, 0, h - 1.8, F.L, h + 1.8, 0, 2.6, BLANCS, true); } mb(L.uni, F, 0, RDC, 4, hb, 0, 2.6, BLANCS); mb(L.uni, F, F.L - 4, RDC, F.L, hb, 0, 2.6, BLANCS); }
        else for (i = 0; i <= 4; i += cote[k] ? 1 : 2) mb(L.uni, F, borne(F.L * i / 4 - 1.2, 0, F.L - 2.4), RDC, borne(F.L * i / 4 + 1.2, 2.4, F.L), hb + 5, 0, 2.4, C('#a8b8c4')); }
      if (H > 420) heliport((x2 + x3) / 2, (z2 + z3) / 2, H, 34); else machines(x2, z2, x3, z3, H, r, [1, 0, 0, 8, 5, 4]); machine(5, x2 + 10, z2 + 12, H, r); if (im > 14) for (i = 0; i < 4; i++) L.uni.boule(x3 + 10, hb + 5, z0 + 24 + i * 30, 6, 6 + r() * 4, 6, 6, 4, VERTS[i % 3], r() * 3);
    } else if (type === 'fume') { // deux lames décalées reliées par un joint creux
      a = RDC + Math.round(H * 0.68 / 31) * 31; c = x0 + W * 0.56; d = z0 + (z1 - z0) * 0.5; volume('fume', x0, z0, c, z1, RDC, H, t, g, { toit: toit, mur: C('#7a4c2c'), par: 7 }); volume('fume', c, z0, x1, z1, RDC, a, t, g + 0.3, { toit: toit, mur: C('#7a4c2c') });
      for (h = RDC + 124; h < H - 20; h += 124) ceinture(x0, z0, c, z1, h - 2, h + 2, 1.6, C('#c8823c')); for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, c, z1); mb(L.metal, F, 0, RDC, 3, H + 7, 0, 2, C('#c07a3a')); mb(L.metal, F, F.L - 3, RDC, F.L, H + 7, 0, 2, C('#c07a3a')); }
      machines(x0, z0, c, z1, H, r, [1, 0, 5, 8]); machines(c, z0, x1, z1, a, r, [7, 7, 6, 0]); L.neon.boite(x0 - 0.8, H + 5, z0 - 0.8, c + 0.8, H + 6.6, z1 + 0.8, NEONS[2], 60); void d;
    } else if (type === 'ruban') { // socle et cylindre
      a = RDC + 93; volume('ruban', x0, z0, x1, z1, RDC, a, t, g, { toit: toit, mur: BLANCS }); var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R0 = W / 2 - 8, n = 24, e = Math.round((H - a) / 31), nb = Math.round(2 * PI * R0 / 26 / 4) * 4;
      for (i = 0; i < n; i++) { var a0 = -i / n * 2 * PI, a1 = -(i + 1) / n * 2 * PI, l = fac('ruban'), bs = l.p.length / 3, q = nb / 4 / n; [[a0, i], [a1, i + 1]].forEach(function (s) { l.s(cx + Math.cos(s[0]) * R0, a, cz + Math.sin(s[0]) * R0, Math.cos(s[0]), 0, Math.sin(s[0]), s[1] * q, 0, t, g); l.s(cx + Math.cos(s[0]) * R0, H, cz + Math.sin(s[0]) * R0, Math.cos(s[0]), 0, Math.sin(s[0]), s[1] * q, e / 4, t, g); }); l.i.push(bs, bs + 2, bs + 3, bs, bs + 3, bs + 1); }
      for (h = a + 93; h < H - 10; h += 124) L.uni.cyl(cx, cz, R0 + 2.4, R0 + 2.4, h - 2, h + 2, 16, BLANCS, 3); L.uni.cyl(cx, cz, R0 + 3, R0 + 3, H - 3, H + 6, n, BLANCS, 2); L.toit.disque(cx, cz, R0 + 3, H + 6, n, toit); L.uni.cyl(cx, cz, R0 * 0.6, R0 * 0.55, H + 6, H + 26, 16, C('#a8b0b0'), 1); L.neon.cyl(cx, cz, R0 * 0.6 + 0.6, R0 * 0.6 + 0.6, H + 21, H + 23, 16, NEONS[1], 0); machine(5, cx, cz, H + 26, r); lots.mur.cyl(cx, cz, R0, R0, 0, H + 8, 16, UN, 3);
      [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(function (p, j) { var px = p[0] + (p[0] === x0 ? 15 : -15), pz = p[1] + (p[1] === z0 ? 15 : -15); L.uni.boule(px, a + 7, pz, 9, 9, 9, 7, 4, VERTS[j % 3], j); });
    } else if (type === 'deco') { // gradins couronnés d'or
      var gr = haute ? [[0, 0.5], [13, 0.7], [27, 0.86], [42, 1]] : [[0, 0.72], [16, 1]], bas = RDC, or = C('#d8a030'); gr.forEach(function (s, j) {
        var ht = RDC + Math.round((H - RDC) * s[1] / 31) * 31, q = s[0]; volume('deco', x0 + q, z0 + q, x1 - q, z1 - q, bas, ht, t, g + j * 0.13, { toit: toit, mur: C('#d0b080'), par: 4 }); ceinture(x0 + q, z0 + q, x1 - q, z1 - q, ht - 5, ht - 1.5, 1.8, C('#3a7a6c'));
        for (k = 0; k < 4; k++) { if (!j && !cote[k]) continue; F = cadre(k, x0 + q, z0 + q, x1 - q, z1 - q); var np = Math.max(2, Math.round(F.L / 52)); for (i = 0; i <= np; i++) { var pu = borne(F.L * i / np - 2.4, 0, F.L - 4.8); mb(L.uni, F, pu, bas, pu + 4.8, ht + (i % 2 ? 7 : 12), 0, 2.6, C('#d8bc8c')); } } bas = ht; });
      im = gr[gr.length - 1][0]; if (haute) { var mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, rr = (W - 2 * im) / 2 * 0.8; L.metal.cyl(mx, mz, rr * 1.2, rr * 0.7, bas, bas + 24, 4, or, 1, 0, PI / 4); L.metal.cyl(mx, mz, rr * 0.7, rr * 0.3, bas + 24, bas + 50, 4, or, 1, 0, PI / 4); L.metal.cyl(mx, mz, 3, 0.4, bas + 50, bas + 118, 8, or, 0); L.neon.boite(mx - 1.4, bas + 116, mz - 1.4, mx + 1.4, bas + 119, mz + 1.4, C('#ff2a3c'), 62, 0.6); L.neon.cyl(mx, mz, rr * 0.7 + 1, rr * 0.7 + 1, bas + 23, bas + 25, 4, NEONS[2], 0, 0, PI / 4); lots.mur.cyl(mx, mz, rr, 1, bas, bas + 60, 4, UN, 0, 0, PI / 4); } else machines(x0 + im, z0 + im, x1 - im, z1 - im, bas, r, [2, 1, 0, 3]);
    } else if (type === 'beton') { // brutalisme : contreforts et jardinières
      a = Math.round((H - RDC) / 32); h = RDC + a * 32; volume('beton', x0, z0, x1, z1, RDC, h, t, g, { toit: toit, mur: C('#a89c8c'), par: 8, ch: 32 }); for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); if (!cote[k]) continue; for (i = 0; i <= 3; i++) { var bu = borne(F.L * i / 3 - 4, 0, F.L - 8); mb(L.uni, F, bu, 0, bu + 8, h + 8, 0, 3.4, C('#b4a898')); }
        for (i = 1; i < a; i += 2) { var bv = F.L / 3 * ((i >> 1) % 3) + 5, bw = F.L / 3 - 10, by = RDC + i * 32 + 1; mb(L.uni, F, bv, by, bv + bw, by + 7, 0, 6, C('#c0b4a4'), true); if (i % 4 === 1) { for (c = 0; c < 3; c++) { var pj = pt(F, bv + bw * (0.2 + c * 0.3), 0, 4); L.uni.boule(pj[0], by + 7.5, pj[2], 6, 3.4 + (i + c) % 3, 6, 5, 3, VERTS[(i + c) % 3], c); } } } }
      machines(x0, z0, x1, z1, h, r, [1, 0, 8, 0, 6, 5, 4]);
    } else if (type === 'brique') {
      a = Math.round((H - RDC) / 30); h = RDC + a * 30; volume('brique', x0, z0, x1, z1, RDC, h, t, g, { toit: toit, mur: C('#8a4a34'), par: 7, ch: 30 }); ceinture(x0, z0, x1, z1, h - 8, h - 3, 3, C('#d8c4a0')); ceinture(x0, z0, x1, z1, h - 11, h - 8, 1.5, C('#b89c78')); ceinture(x0, z0, x1, z1, RDC + 59, RDC + 61, 1.3, C('#d8c4a0'));
      for (k = 0; k < 4; k++) if (cote[k]) { F = cadre(k, x0, z0, x1, z1); if (cote[k] === 2 && !im) { im = 1; var fu = F.L * 0.3, fw = 46; for (i = 1; i < a; i++) { var fh = RDC + i * 30 - 2; mb(L.uni, F, fu, fh, fu + fw, fh + 1, 0, 9, SOMBRE, true); L.grille.quad(pt(F, fu, fh, 9), pt(F, fu + fw, fh, 9), pt(F, fu + fw, fh + 9, 9), pt(F, fu, fh + 9, 9), 0, BANDE.gc[0], 1.4, BANDE.gc[1], SOMBRE); if (i < a - 1) { L.uni.barre(pt(F, fu + (i % 2 ? 6 : fw - 6), fh, 8), pt(F, fu + (i % 2 ? fw - 8 : 8), fh + 30, 8), 0.9, SOMBRE); } } } else if (cote[k] === 1 && r() < 0.8) { var pi = r() * PUBS | 0; image(L.ens, F, ENS['P' + pi], F.L / 2 - 50, h - 78, F.L / 2 + 50, h - 28, 0.5, C('#b8a898')); } }
      machines(x0, z0, x1, z1, h, r, [2, 1, 3, 0, 7, 4]);
    } else if (type === 'pierre') { // immeuble de pierre, balcons filants, combles de zinc
      a = Math.max(2, Math.round((H - RDC - 34) / 31)); h = RDC + a * 31; volume('pierre', x0, z0, x1, z1, RDC, h, t, g, { toit: false, par: 0 }); ceinture(x0, z0, x1, z1, h - 4, h + 1, 4, C('#e0d0ac')); ceinture(x0, z0, x1, z1, h - 7, h - 4, 2, C('#c8b48c'));
      var zc = C(pris(r, ['#5a6a78', '#4a5a6c', '#6a5a5c'])), q1 = 13, ht2 = h + 32, A = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], B = [[x0 + q1, z1 - q1], [x1 - q1, z1 - q1], [x1 - q1, z0 + q1], [x0 + q1, z0 + q1]]; for (k = 0; k < 4; k++) { var j = (k + 1) % 4; L.uni.quad([A[k][0], h + 1, A[k][1]], [A[j][0], h + 1, A[j][1]], [B[j][0], ht2, B[j][1]], [B[k][0], ht2, B[k][1]], 0, 0, 3, 1, mul(zc, 0.85), zc); }
      toitPlat(x0 + q1, z0 + q1, x1 - q1, z1 - q1, ht2, toit, zc, 2.4); ombreBoite(x0 + 6, h, z0 + 6, x1 - 6, ht2, z1 - 6); for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); if (!cote[k]) continue; for (i = 0; i < 4; i++) { var lu = F.L * (i + 0.5) / 4; mb(L.uni, F, lu - 9, h + 1, lu + 9, h + 21, -10, -2, C('#e0d0ac')); mb(L.uni, F, lu - 10.4, h + 21, lu + 10.4, h + 23.6, -12, -0.6, zc, true); image(L.ouv, F, OUV.lucarne, lu - 7, h + 3, lu + 7, h + 20, -1.7, BLANC, 0.1 + r() * 0.85); }
        [1, a - 1].forEach(function (f) { if (f < 1 || f > a) return; var by2 = RDC + f * 31; mb(L.uni, F, 3, by2 - 1.8, F.L - 3, by2 + 0.6, 0, 7, C('#d8c8a4'), true); L.grille.quad(pt(F, 3, by2 + 0.6, 6.6), pt(F, F.L - 3, by2 + 0.6, 6.6), pt(F, F.L - 3, by2 + 10, 6.6), pt(F, 3, by2 + 10, 6.6), 0, BANDE.gc[0], F.L / 28, BANDE.gc[1], C('#20222c')); }); }
      for (i = 0; i < 3; i++) { var chx = x0 + 34 + i * (W - 68) / 2; L.uni.boite(chx - 9, ht2, z0 + 40, chx + 9, ht2 + 16, z0 + 47, C('#b88a68')); for (k = 0; k < 3; k++) L.uni.cyl(chx - 5 + k * 5, z0 + 43.5, 1.6, 1.3, ht2 + 16, ht2 + 21, 6, C('#a8502c'), 1); } machines(x0 + q1, z0 + 60, x1 - q1, z1 - q1, ht2, r, [3, 4, 0]);
    } else { // panneaux : trois blocs décalés, balcons et terrasses plantées
      a = Math.round((H - RDC) / 31); var hs = [RDC, RDC + Math.max(1, Math.round(a * 0.4)) * 31, RDC + Math.max(2, Math.round(a * 0.75)) * 31, RDC + a * 31], dec = [[0, 0, 0, 0], [0, 22, 0, 12], [24, 22, 16, 12]]; for (i = 0; i < 3; i++) { d = dec[i]; var X0 = x0 + d[0], X1 = x1 - d[1], Z0 = z0 + d[2], Z1 = z1 - d[3]; volume('panneaux', X0, Z0, X1, Z1, hs[i], hs[i + 1], t, g + i * 0.21, { toit: C('#8a9a70'), mur: BLANCS, par: 6 }); ceinture(X0, Z0, X1, Z1, hs[i + 1] - 1, hs[i + 1] + 1.4, 1.6, C('#4a4e54'));
        for (k = 0; k < 4; k++) if (cote[k]) { F = cadre(k, X0, Z0, X1, Z1); for (h = hs[i] + 31; h < hs[i + 1] - 4; h += 31) { var cu = 8 + ((h * 7 + k * 31) % 3) * (F.L - 60) / 2; mb(L.uni, F, cu, h - 1.6, cu + 44, h + 0.8, 0, 9, BLANCS, true); L.grille.quad(pt(F, cu, h + 0.8, 8.6), pt(F, cu + 44, h + 0.8, 8.6), pt(F, cu + 44, h + 10, 8.6), pt(F, cu, h + 10, 8.6), 0, BANDE.gc[0], 1.5, BANDE.gc[1], C('#4a5058')); mb(L.uni, F, cu + 3, h + 0.8, cu + 12, h + 6, 2, 7, VERTS[(h / 31 | 0) % 3]); } } }
      for (i = 0; i < 5; i++) { L.uni.boule(x1 - 11, hs[1] + 6, z0 + 18 + i * 28, 7, 6 + r() * 5, 7, 6, 4, VERTS[i % 3], i); L.uni.boule(x0 + 12, hs[2] + 6, z0 + 30 + i * 22, 6, 6 + r() * 4, 6, 6, 4, VERTS[(i + 1) % 3], i); } machines(x0 + 24, z0 + 16, x1 - 22, z1 - 12, hs[3], r, [6, 6, 1, 7, 0]);
    }
    /* enseignes verticales et panneaux publicitaires */
    var fait = 0; for (k = 0; k < 4; k++) if (cote[k] === 2) { F = cadre(k, x0, z0, x1, z1); if (r() < 0.62) { i = r() * 8 | 0; lame(F, r() < 0.5 ? 12 : F.L - 12, 50, ENS['V' + i], [NEONS[2], NEONS[3], NEONS[0], NEONS[2], NEONS[5], NEONS[1], NEONS[0], NEONS[2]][i], r() < 0.3 ? 0.7 : 0); } if (!haute && !fait && type !== 'pierre' && type !== 'panneaux' && H > 150) { fait = 1; panneauPub(cadre(k, x0 + 6, z0 + 6, x1 - 6, z1 - 6), (F.L - 12) / 2, type === 'beton' ? RDC + Math.round((H - RDC) / 32) * 32 : type === 'brique' ? RDC + Math.round((H - RDC) / 30) * 30 : RDC + Math.round((H - RDC) * 1 / 31) * 31, 92, noTour + k * 5, r); } }
  }

  /* ---------- la Tour Thune : torsade de verre doré sur socle, pièce géante et antenne ---------- */
  function tourThune(b) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = ctx.hauteur(b), g = 0.41, r = alea(77), or = C('#e0a028'), cote = enTete(b), i, j, k, F, m = C('#3a2438');
    for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); if (cote[k] === 2) rez(b, F, { r: r, mur: m, g: g, entree: true, theme: 'hall' }); else if (cote[k]) flanc(b, F, m, r, g); }
    volume('or', x0, z0, x1, z1, RDC, 103, UN, g, { toit: C('#7a6a70'), mur: or }); ceinture(x0, z0, x1, z1, 100, 104, 2.2, or, L.metal); for (k = 0; k < 4; k++) if (cote[k]) { F = cadre(k, x0, z0, x1, z1); for (i = 0; i <= 5; i++) mb(L.metal, F, borne(F.L * i / 5 - 2, 0, F.L - 4), 0, borne(F.L * i / 5 + 2, 4, F.L), 106, 0, 3, or); neon(F, 0, 105.4, F.L, 105.4, 2.4, 1.2, NEONS[2]); mb(L.uni, F, F.L / 2 - 26, 46, F.L / 2 + 26, 98, 3, 6, C('#2a1020'), true); image(L.ens, F, ENS.THUNE, F.L / 2 - 24, 47.5, F.L / 2 + 24, 96.5, 6.2); cadreNeon(F, F.L / 2 - 26, 46, F.L / 2 + 26, 98, 6, 1.3, NEONS[2]); haloMur(F, F.L / 2, 72, 7, 60, 56, C('#a86a1c', 0.6)); }
    var bas = 103, haut = H - 78, n = 26, tours = PI * 0.75, coins = []; function rayon(t) { return 76 - 26 * Math.pow(t, 2.2) + 3 * Math.sin(t * PI); }
    for (i = 0; i <= n; i++) { var t = i / n, a = PI / 4 + tours * t, R = rayon(t), l = []; for (j = 0; j < 4; j++) { var q = a - j * PI / 2; l.push([cx + Math.cos(q) * R, bas + (haut - bas) * t, cz + Math.sin(q) * R]); } coins.push(l); }
    for (i = 0; i < n; i++) for (j = 0; j < 4; j++) { k = (j + 1) % 4; var A = coins[i][j], B = coins[i][k], D = coins[i + 1][k], E = coins[i + 1][j]; L.or.quadUV(A, B, D, E, [j * 1.25, i * 0.25], [j * 1.25 + 1.25, i * 0.25], [j * 1.25 + 1.25, i * 0.25 + 0.25], [j * 1.25, i * 0.25 + 0.25], i % 2 ? UN : C('#fff0dc', 0.94), g); L.metal.barre(A, E, 1.7, or); L.neon.barre([A[0] + (A[0] - cx) * 0.028, A[1], A[2] + (A[2] - cz) * 0.028], [E[0] + (E[0] - cx) * 0.028, E[1], E[2] + (E[2] - cz) * 0.028], 0.7, NEONS[2]); if (i && i % 5 === 0) L.metal.barre(A, B, 1.5, or); }
    lots.mur.cyl(cx, cz, 66, 46, 0, haut, 12, UN, 3);
    var so = coins[n]; L.metal.quad(so[0], so[1], so[2], so[3], 0, 0, 1, 1, C('#8a5a20')); L.metal.cyl(cx, cz, 44, 40, haut, haut + 6, 24, or, 1); L.neon.cyl(cx, cz, 44.6, 44.6, haut + 1.4, haut + 3.4, 24, NEONS[0], 0); L.metal.cyl(cx, cz, 13, 10, haut + 6, haut + 18, 12, or, 1);
    /* pièce géante : tranche dorée, deux faces lumineuses */
    var yc = haut + 52, Rp = 36, FA = { c: 0, x: cx, z: cz, ux: Math.SQRT1_2, uz: -Math.SQRT1_2, nx: Math.SQRT1_2, nz: Math.SQRT1_2 }, np = 32, o = ENS.THUNE, uc = (o.u0 + o.u1) / 2, vc = o.v1 - 124 / 332 * (o.v1 - o.v0), ru = (o.u1 - o.u0) * 108 / 320, rv = (o.v1 - o.v0) * 108 / 332;
    for (i = 0; i < np; i++) { var a0 = i / np * 2 * PI, a1 = (i + 1) / np * 2 * PI, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1); L.metal.quad(pt(FA, c0 * Rp, yc + s0 * Rp, 5), pt(FA, c0 * Rp, yc + s0 * Rp, -5), pt(FA, c1 * Rp, yc + s1 * Rp, -5), pt(FA, c1 * Rp, yc + s1 * Rp, 5), 0, 0, 1, 1, or); [5, -5].forEach(function (nn) { var s = nn > 0 ? 1 : -1; if (s > 0) L.ens.quadUV(pt(FA, 0, yc, nn), pt(FA, c0 * Rp, yc + s0 * Rp, nn), pt(FA, c1 * Rp, yc + s1 * Rp, nn), pt(FA, 0, yc, nn), [uc, vc], [uc + c0 * ru, vc + s0 * rv], [uc + c1 * ru, vc + s1 * rv], [uc, vc], BLANC, 0, true); else L.ens.quadUV(pt(FA, 0, yc, nn), pt(FA, c1 * Rp, yc + s1 * Rp, nn), pt(FA, c0 * Rp, yc + s0 * Rp, nn), pt(FA, 0, yc, nn), [uc, vc], [uc - c1 * ru, vc + s1 * rv], [uc - c0 * ru, vc + s0 * rv], [uc, vc], BLANC, 0, true); }); L.neon.barre(pt(FA, c0 * (Rp + 1.4), yc + s0 * (Rp + 1.4), 0), pt(FA, c1 * (Rp + 1.4), yc + s1 * (Rp + 1.4), 0), 1.1, NEONS[2]); }
    haloMur(FA, 0, yc, 7, 100, 100, C('#d8882c', 0.8)); lots.halo.quad(pt(FA, 100, yc - 100, -7), pt(FA, -100, yc - 100, -7), pt(FA, -100, yc + 100, -7), pt(FA, 100, yc + 100, -7), 0, 0, 1, 1, C('#d8882c', 0.8)); ombreBoite(cx - 26, haut + 6, cz - 26, cx + 26, yc + 30, cz + 26);
    var y0 = yc + Rp, ht = 150; L.metal.cyl(cx, cz, 4.4, 2.6, y0 - 2, y0 + ht * 0.45, 8, BLANCS, 1); L.metal.cyl(cx, cz, 2.2, 0.5, y0 + ht * 0.45, y0 + ht, 8, C('#e04a3c'), 0); [0.12, 0.26, 0.4].forEach(function (f, i2) { L.metal.cyl(cx, cz, 10 - i2 * 2, 10 - i2 * 2, y0 + ht * f, y0 + ht * f + 1.6, 12, or, 3); L.neon.cyl(cx, cz, 10.5 - i2 * 2, 10.5 - i2 * 2, y0 + ht * f + 0.3, y0 + ht * f + 1.3, 12, C('#ff2a3c'), 0, 0.55 + i2 * 0.15); }); L.neon.boule(cx, y0 + ht, cz, 2.6, 2.6, 2.6, 8, 6, C('#ff2a3c'), 0, 0.5); void r;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s, i3) { for (var e = 0; e < 3; e++) L.uni.boule(cx + s[0] * (68 - e * 14), 109, cz + s[1] * (68 - (2 - e) * 9), 7, 8, 7, 6, 4, VERTS[(i3 + e) % 3], e); });
  }

  /* ====================================================================== commerces nommés : façade, grande enseigne et objet géant sur le toit */
  function lieu(b) { return b.place ? ville.props[b.place] : null; }
  function coteePorte(b, p) { var x = p.door.x, z = p.door.y; return z > (b.y + b.h) * T ? 0 : x > (b.x + b.w) * T ? 1 : z < b.y * T ? 2 : 3; }
  var BOUTIQUES = { // façade, teinte, mur du rez-de-chaussée, vitrine, néon
    laverie: ['ruban', '#a8ecf0', '#1c6a88', 'laverie', '#14c4f0'], pizzeria: ['brique', '#ffd8c0', '#8a1c1c', 'pizzeria', '#ff5a3c'], bronzage: ['panneaux', '#ffb0c0', '#b8306a', 'soleil', '#ff34b8'], concession: ['verre', '#d8c8ff', '#3a2a6a', 'autos', '#9444ff'],
    hopital: ['ruban', '#ffffff', '#c8d8d8', 'hopital', '#ff4a6a'], police: ['beton', '#b8c8f0', '#24386a', 'police', '#4a8aff'], bijou: ['pierre', '#fff0d8', '#1c2450', 'bijoux', '#3cb8ff'], superette: ['panneaux', '#e0ffd0', '#2c7a44', 'epicerie', '#1ce87c'],
    change: ['deco', '#fff4d0', '#2c4a40', 'banque', '#ffae1c'], station: ['ruban', '#ffe0b8', '#c8502c', 'epicerie', '#ff8a2c'], planque: ['brique', '#c8a0c0', '#2c1c3a', 'cafe', '#ff3d8b']
  };
  function boutique(b) {
    var p = lieu(b), s = BOUTIQUES[p.type] || BOUTIQUES[p.id] || BOUTIQUES.superette, x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, r = alea(b.seed + 9), g = 0.05 + b.seed % 800 / 1000, cote = enTete(b), porte = coteePorte(b, p), m = C(s[2]), nc = C(s[4]), H = RDC + Math.max(2, Math.round((ctx.hauteur(b) - RDC) / 30)) * 30, k, F, i;
    for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); if (cote[k] === 2) rez(b, F, { r: r, mur: m, g: g, theme: s[3], entree: false }); else if (cote[k]) flanc(b, F, m, r, g); }
    volume(s[0], x0, z0, x1, z1, RDC, H, C(s[1]), g, { toit: C(b.roof), mur: mul(m, 1.3), par: 7, ch: 30 }); ceinture(x0, z0, x1, z1, H - 3, H + 1, 2, mul(m, 1.4));
    var o = ENS['L_' + b.place];
    for (k = 0; k < 4; k++) if (cote[k] === 2) { // grande enseigne, plus grande du côté de la porte
      F = cadre(k, x0, z0, x1, z1); var gr = k === porte, w = ici ? (gr ? 112 : 88) : gr ? 140 : 104, h = w * 92 / 508, u = F.L / 2, y = RDC + (gr ? 5 : 8); mb(L.uni, F, u - w / 2 - 2, y - 2, u + w / 2 + 2, y + h + 2, 1, gr ? 7 : 4.5, SOMBRE, true); image(L.ens, F, o, u - w / 2, y, u + w / 2, y + h, gr ? 7.3 : 4.8); ombreMur(F, u - w / 2, y, u + w / 2, y + h, 1, 7);
      if (!ici) cadreNeon(F, u - w / 2 - 2.5, y - 2.5, u + w / 2 + 2.5, y + h + 2.5, gr ? 6.6 : 4, 1.3, nc); haloMur(F, u, y + h / 2, gr ? 9 : 6, w * 0.72, h * 1.9, mul(nc, 0.3));
      if (gr) { store(F, F.L / 2 - 27, F.L / 2 + 27, SOL + 28.4, m, C('#f4ead6')); L.decal.quad(pt(F, u - 24, SOL + 0.2, 2), pt(F, u + 24, SOL + 0.2, 2), pt(F, u + 24, SOL + 0.2, 15), pt(F, u - 24, SOL + 0.2, 15), DEC.podo.u0, DEC.podo.v0, DEC.podo.u1, DEC.podo.v1, mul(m, 2.2)); }
    }
    F = cadre(porte, x0, z0, x1, z1); var c = pt(F, F.L / 2, 0, -34), X = c[0], Z = c[2], U0 = L.uni, h0 = H, a; function P3(u2, h2, n2) { return pt(F, F.L / 2 + u2, H + h2, -34 + n2); }
    function pied(w2) { for (var q = -1; q < 2; q += 2) U0.barre(P3(q * w2, 0, -4), P3(q * w2, 14, 0), 1.2, ACIER); }
    if (ici) machines(x0, z0, x1, z1, H, r, [1, 0, 2, 8, 0]); // norme : un toit crédible au lieu de l'objet géant
    else if (p.type === 'laverie') { U0.boite(X - 20, h0, Z - 20, X + 20, h0 + 46, Z + 20, C('#e4eaee')); var o2 = [0, 1, 2, 3]; o2.forEach(function (q) { var G = cadre(q, X - 20, Z - 20, X + 20, Z + 20), e2; for (e2 = 0; e2 < 20; e2++) { var b0 = e2 / 20 * 2 * PI, b1 = (e2 + 1) / 20 * 2 * PI; L.metal.quad(pt(G, 20 + Math.cos(b0) * 12, h0 + 21 + Math.sin(b0) * 12, 0.4), pt(G, 20 + Math.cos(b0) * 16, h0 + 21 + Math.sin(b0) * 16, 0.4), pt(G, 20 + Math.cos(b1) * 16, h0 + 21 + Math.sin(b1) * 16, 0.4), pt(G, 20 + Math.cos(b1) * 12, h0 + 21 + Math.sin(b1) * 12, 0.4), 0, 0, 1, 1, C('#a8b4bc')); L.neon.trig(pt(G, 20, h0 + 21, 0.3), pt(G, 20 + Math.cos(b0) * 12, h0 + 21 + Math.sin(b0) * 12, 0.3), pt(G, 20 + Math.cos(b1) * 12, h0 + 21 + Math.sin(b1) * 12, 0.3), C(e2 % 5 < 2 ? '#2ab0d8' : '#1c6a9c')); } mb(U0, G, 4, h0 + 39, 36, h0 + 43, 0, 1, C('#3a8aa8')); }); for (i = 0; i < 11; i++) { a = 4 + r() * 8; U0.boule(X + (r() - 0.5) * 44, h0 + 50 + i * 3 + r() * 6, Z + (r() - 0.5) * 40, a, a, a, 10, 7, C(pris(r, ['#c8f4ff', '#f0fbff', '#d8d0ff']))); } }
    else if (p.type === 'pizzeria') { pied(12); var S0 = P3(-34, 58, 2), S1 = P3(34, 58, 2), S2 = P3(0, 2, 2), B0 = P3(-34, 58, -5), B1 = P3(34, 58, -5), B2 = P3(0, 2, -5), fr = C('#e8a83c'), cr = C('#b8702c'); L.uni.trig(S2, S1, S0, fr); L.uni.trig(B0, B1, B2, cr); L.uni.quad(B2, S2, S0, B0, 0, 0, 1, 0.1, cr); L.uni.quad(S2, B2, B1, S1, 0, 0, 1, 0.1, cr); for (i = 0; i < 7; i++) { a = -1 + i / 3; U0.boule(P3(a * 34, 60 - Math.abs(a) * 2, -1)[0], h0 + 60, P3(a * 34, 60, -1)[2], 8, 6.5, 8, 8, 6, C('#c8823c')); } [[-14, 46], [12, 44], [0, 30], [-3, 14], [22, 52], [-24, 53]].forEach(function (q) { var d = P3(q[0], q[1], 2.6); U0.boule(d[0], d[1], d[2], F.nx ? 1.6 : 6, 6, F.nx ? 6 : 1.6, 10, 6, C('#c02c20')); }); [[-8, 37], [6, 20], [16, 38], [2, 51]].forEach(function (q) { var d = P3(q[0], q[1], 2.6); U0.boule(d[0], d[1], d[2], F.nx ? 1.4 : 3, 2, F.nx ? 3 : 1.4, 7, 5, C('#3c8a34')); }); [[-37, 60, 0, -1], [37, 60, 0, -1]].forEach(function (q) { L.neon.barre(P3(q[0], q[1], 3), P3(q[2], q[3], 3), 1.2, nc); }); }
    else if (p.type === 'bronzage') { for (i = 0; i < 2; i++) { var px = X + (i ? 26 : -26) * Math.abs(F.ux), pz = Z + (i ? 26 : -26) * Math.abs(F.uz), hp = i ? 46 : 60; for (k = 0; k < 5; k++) U0.cyl(px + k * k * 0.5, pz, 4 - k * 0.5, 3.6 - k * 0.5, h0 + k * hp / 5, h0 + (k + 1) * hp / 5, 7, C(k % 2 ? '#8a5a34' : '#a87044'), 0); for (k = 0; k < 9; k++) { a = k / 9 * 2 * PI; var tx = px + 10, ty = h0 + hp; L.uni.barre([tx, ty, pz], [tx + Math.cos(a) * 13, ty + 6, pz + Math.sin(a) * 13], 1.6, C('#2c9a5a')); L.uni.barre([tx + Math.cos(a) * 13, ty + 6, pz + Math.sin(a) * 13], [tx + Math.cos(a) * 25, ty - 8, pz + Math.sin(a) * 25], 1.4, C('#3cb86a')); } } var d1 = P3(0, 40, -2); L.neon.boule(d1[0], d1[1], d1[2], F.nx ? 3 : 18, 18, F.nx ? 18 : 3, 20, 10, C('#ffb02c')); for (i = 0; i < 12; i++) { a = i * PI / 6; L.neon.barre(P3(Math.cos(a) * 22, 40 + Math.sin(a) * 22, -2), P3(Math.cos(a) * 31, 40 + Math.sin(a) * 31, -2), 1.3, NEONS[i % 2 ? 0 : 5], i % 2 ? 0.6 : 0.95); } }
    else if (p.type === 'concession') { U0.cyl(X, Z, 34, 34, h0, h0 + 8, 24, C('#4a3a7a'), 1); L.neon.cyl(X, Z, 34.6, 34.6, h0 + 5, h0 + 7, 24, nc, 0); var ry = C('#d82848'), bt = function (u2, h2, n2, u3, h3, n3, c3, l3) { var p0 = P3(u2, h2, n2), p1 = P3(u3, h3, n3); (l3 || U0).boite(Math.min(p0[0], p1[0]), p0[1], Math.min(p0[2], p1[2]), Math.max(p0[0], p1[0]), p1[1], Math.max(p0[2], p1[2]), c3, 63); }; bt(-28, 13, -12, 28, 21, 12, ry, L.metal); bt(-30, 14, -11, 30, 18, 11, SOMBRE); bt(-14, 21, -10, 12, 29, 10, C('#1c2438'), L.metal); bt(-12, 29, -9.6, 9, 30.4, 9.6, ry, L.metal); [[-17, -12], [17, -12], [-17, 12], [17, 12]].forEach(function (q) { var w0 = P3(q[0], 13.5, q[1] - 1.5), w1 = P3(q[0], 13.5, q[1] + 1.5); U0.boule((w0[0] + w1[0]) / 2, w0[1], (w0[2] + w1[2]) / 2, F.nx ? 2.6 : 6, 6, F.nx ? 6 : 2.6, 12, 8, C('#1a1a20')); }); [-8, 8].forEach(function (q) { var f0 = P3(28.4, 17, q); L.neon.boule(f0[0], f0[1], f0[2], 1.6, 1.6, 1.6, 6, 5, C('#fff4c8')); }); }
    else if (p.type === 'hopital') { heliport((x0 + x1) / 2, (z0 + z1) / 2, H, 46); var hc = C('#ff3a5c'), dd = P3(0, 24, 26); U0.boule(P3(-8, 26, 26)[0], dd[1] + 4, P3(-8, 26, 26)[2], F.nx ? 4 : 10, 10, F.nx ? 10 : 4, 12, 8, hc); U0.boule(P3(8, 26, 26)[0], dd[1] + 4, P3(8, 26, 26)[2], F.nx ? 4 : 10, 10, F.nx ? 10 : 4, 12, 8, hc); L.uni.trig(P3(-17, 25, 30), P3(0, 7, 30), P3(17, 25, 30), hc); L.uni.trig(P3(17, 25, 22), P3(0, 7, 22), P3(-17, 25, 22), hc); [[-26, 22, -8, 22], [-8, 22, -3, 34], [-3, 34, 4, 14], [4, 14, 8, 22], [8, 22, 26, 22]].forEach(function (q) { L.neon.barre(P3(q[0], q[1], 31), P3(q[2], q[3], 31), 1.1, UN); }); }
    else if (p.type === 'police') { machines(x0, z0, x1, z1, H, r, [5, 4, 1, 0]); pied(10); var cs = P3(0, 30, 0); for (i = 0; i < 6; i++) { a = PI / 2 + i * PI / 3; var a2 = a + PI / 6, a3 = a - PI / 6; L.metal.trig(P3(0, 30, 4), P3(Math.cos(a3) * 12, 30 + Math.sin(a3) * 12, 2), P3(Math.cos(a) * 24, 30 + Math.sin(a) * 24, 2), C('#e8b83c')); L.metal.trig(P3(0, 30, 4), P3(Math.cos(a) * 24, 30 + Math.sin(a) * 24, 2), P3(Math.cos(a2) * 12, 30 + Math.sin(a2) * 12, 2), C('#c8902c')); L.metal.trig(P3(0, 30, -1), P3(Math.cos(a) * 24, 30 + Math.sin(a) * 24, 1), P3(Math.cos(a3) * 12, 30 + Math.sin(a3) * 12, 1), C('#c8902c')); L.metal.trig(P3(0, 30, -1), P3(Math.cos(a2) * 12, 30 + Math.sin(a2) * 12, 1), P3(Math.cos(a) * 24, 30 + Math.sin(a) * 24, 1), C('#c8902c')); } void cs; [[-60, '#ff2a3c', 0.6], [60, '#2a6aff', 0.95]].forEach(function (q) { var f1 = P3(q[0], 7, 30); L.neon.cyl(f1[0], f1[2], 4, 3, f1[1], f1[1] + 9, 10, C(q[1]), 1, q[2]); }); }
    else if (p.id === 'bijou') { pied(9); var dy = h0 + 10, n8 = 10, c1 = C('#6ad8ff'), c2 = C('#2c8ae0'); L.metal.cyl(X, Z, 0.5, 27, dy, dy + 34, n8, c2, 0); L.metal.cyl(X, Z, 27, 16, dy + 34, dy + 47, n8, c1, 1); L.neon.cyl(X, Z, 27.4, 27.4, dy + 33.4, dy + 34.6, n8, UN, 0); }
    else if (p.id === 'superette') { pied(14); var ro = C('#e8483c'); L.grille.quad(P3(-24, 16, 12), P3(24, 16, 12), P3(30, 38, 14), P3(-30, 38, 14), 0, BANDE.grillage[0], 2, BANDE.grillage[1], ro); L.grille.quad(P3(24, 16, -10), P3(-24, 16, -10), P3(-30, 38, -14), P3(30, 38, -14), 0, BANDE.grillage[0], 2, BANDE.grillage[1], ro); L.grille.quad(P3(24, 16, 12), P3(24, 16, -10), P3(30, 38, -14), P3(30, 38, 14), 0, BANDE.grillage[0], 1, BANDE.grillage[1], ro); L.grille.quad(P3(-24, 16, -10), P3(-24, 16, 12), P3(-30, 38, 14), P3(-30, 38, -14), 0, BANDE.grillage[0], 1, BANDE.grillage[1], ro); L.uni.barre(P3(-30, 38, 14), P3(30, 38, 14), 1.4, ro); L.uni.barre(P3(-30, 38, -14), P3(30, 38, -14), 1.4, ro); L.uni.barre(P3(0, 38, 14), P3(0, 60, 0), 1.4, ro); L.uni.barre(P3(0, 38, -14), P3(0, 60, 0), 1.4, ro); [[-14, '#f0c030', 9], [2, '#3c9a48', 11], [17, '#e06a2c', 9], [-4, '#b83c8a', 8]].forEach(function (q, z) { var f2 = P3(q[0], 38 + z % 2 * 4, z * 3 - 5); U0.boule(f2[0], f2[1], f2[2], q[2], q[2], q[2], 9, 7, C(q[1])); }); }
    else if (p.id === 'change') { pied(9); var FC = { c: F.c, x: X, z: Z, ux: F.ux, uz: F.uz, nx: F.nx, nz: F.nz }; for (i = 0; i < 3; i++) { var cu = (i - 1) * 27, cy = h0 + 20 + (i === 1 ? 16 : 0), R1 = i === 1 ? 22 : 15; for (k = 0; k < 24; k++) { var e0 = k / 24 * 2 * PI, e1 = (k + 1) / 24 * 2 * PI; L.metal.quad(pt(FC, cu + Math.cos(e0) * R1, cy + Math.sin(e0) * R1, 3), pt(FC, cu + Math.cos(e0) * R1, cy + Math.sin(e0) * R1, -3), pt(FC, cu + Math.cos(e1) * R1, cy + Math.sin(e1) * R1, -3), pt(FC, cu + Math.cos(e1) * R1, cy + Math.sin(e1) * R1, 3), 0, 0, 1, 1, C('#d89a28')); L.metal.trig(pt(FC, cu, cy, 3), pt(FC, cu + Math.cos(e0) * R1, cy + Math.sin(e0) * R1, 3), pt(FC, cu + Math.cos(e1) * R1, cy + Math.sin(e1) * R1, 3), C('#f0c040')); L.metal.trig(pt(FC, cu, cy, -3), pt(FC, cu + Math.cos(e1) * R1, cy + Math.sin(e1) * R1, -3), pt(FC, cu + Math.cos(e0) * R1, cy + Math.sin(e0) * R1, -3), C('#f0c040')); } L.neon.barre(pt(FC, cu, cy - R1 * 0.5, 3.6), pt(FC, cu, cy + R1 * 0.45, 3.6), 1.4, UN); L.neon.barre(pt(FC, cu - R1 * 0.45, cy + R1 * 0.45, 3.6), pt(FC, cu + R1 * 0.45, cy + R1 * 0.45, 3.6), 1.4, UN); } }
    else if (p.id === 'station') { for (i = -1; i < 2; i += 2) { var f3 = P3(i * 40, 0, 6); U0.boite(f3[0] - 7, h0, f3[2] - 7, f3[0] + 7, h0 + 34, f3[2] + 7, C('#e8602c')); U0.boite(f3[0] - 7.6, h0 + 20, f3[2] - 7.6, f3[0] + 7.6, h0 + 30, f3[2] + 7.6, C('#1c2434'), 60); L.neon.boite(f3[0] - 7.8, h0 + 22, f3[2] - 7.8, f3[0] + 7.8, h0 + 24, f3[2] + 7.8, NEONS[2], 60); } var gt = P3(0, 0, 4); U0.boule(gt[0], h0 + 26, gt[2], 17, 17, 17, 16, 12, C('#ff9a2c')); L.uni.cyl(gt[0], gt[2], 13.6, 0.4, h0 + 36, h0 + 66, 14, C('#ff9a2c'), 0); L.neon.cyl(gt[0], gt[2], 17.6, 17.6, h0 + 24.6, h0 + 26.8, 18, UN, 0); mb(L.uni, F, 6, SOL + 27, F.L - 6, SOL + 32, 0, 15, C('#f0ece2'), true); neon(F, 6, SOL + 29.5, F.L - 6, SOL + 29.5, 15, 1.4, nc); ombreMur(F, 6, SOL + 27, F.L - 6, SOL + 32, 0, 15); }
    else { machines(x0, z0, x1, z1, H, r, [1, 0, 2, 8]); [[-30, 50, 0, 26], [30, 50, 0, 26], [0, 26, -9, 38], [0, 26, 9, 38]].forEach(function (q, z) { if (z > 1) return; L.neon.barre(P3(q[0], q[1], 28), P3(q[2], q[3], 28), 1.5, z ? NEONS[1] : nc, 0.6 + z * 0.3); }); pied(16); }
  }

  /* ====================================================================== pavillons */
  function versant(a, b, c, d, col, rive) { // pan de toit : tuiles dessus, sous-face, rive (a,b en bas ; c,d au faîte)
    var e = L.tuile.ech, lw = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[2] - a[2], 2)), lh = Math.sqrt(Math.pow(d[0] - a[0], 2) + Math.pow(d[1] - a[1], 2) + Math.pow(d[2] - a[2], 2)); L.tuile.quad(a, b, c, d, 0, 0, lw / e, lh / e, col);
    var f = function (p) { return [p[0], p[1] - 1.8, p[2]]; }, q = [f(a), f(b), f(c), f(d)]; L.uni.quad(q[1], q[0], q[3], q[2], 0, 0, 1, 1, mul(rive, 0.6)); L.uni.quad(q[0], q[1], b, a, 0, 0, 1, 0.1, rive); L.uni.quad(q[1], q[2], c, b, 0, 0, 1, 0.1, rive); L.uni.quad(q[3], q[0], a, d, 0, 0, 1, 0.1, rive);
  }
  function maison(b, no) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, r = alea(b.seed + 21), p = lieu(b), F = cadre(tuile(b.x + 1, b.y - 1) === V.WALK ? 2 : 0, x0, z0, x1, z1), W = F.L, mir = b.seed % 2, hm = Math.max(25, b.z * 0.64), ht = hm + 21, garage = (p && p.type === 'garage') || no % 5 === 2, g = r();
    var mur = C(pris(r, ['#d8a45c', '#c87a5c', '#7aa8b0', '#e0d0a8', '#94ac7c', '#d8b8a0', '#b88a9c', '#8c9cc0', '#e4dcc8'])), toit = C(b.roof, 1.5), bois = C('#ece4d2'), ub = mur; if (p && p.type === 'garage') { mur = C('#8a929a'); ub = C('#d8702c'); }
    function U1(u) { return mir ? W - u : u; } function q4(l, u0, h0, u1, h1, n, bas, haut) { var a = Math.min(U1(u0), U1(u1)), c = Math.max(U1(u0), U1(u1)); mq(l, F, a, h0, c, h1, n, bas, haut); } function img(o, u, h, w, k, n, g2) { var c = U1(u); image(L.ouv, F, o, c - w / 2, h, c + w / 2, h + k, n, BLANC, g2 == null ? 0.05 + r() * 0.9 : g2); } function bt(l, u0, h0, u1, h1, n0, n1, col) { mb(l, F, Math.min(U1(u0), U1(u1)), h0, Math.max(U1(u0), U1(u1)), h1, n0, n1, col, true); }
    /* corps principal (profondeur 46 à 128), aile avancée (0 à 62), porche */
    var k, G, i, S0 = SOL + 26 * 0, prof = 128, dev = 46, bas = mul(ub, 0.72); for (k = 0; k < 4; k++) { G = cadre(k, x0, z0, x1, z1); if (k === F.c) q4(L.crepi, 0, 0, W, hm, -dev, bas, mur); else if (k === (F.c + 2) % 4) mq(L.crepi, G, 0, 0, W, hm, 0, bas, mur); else { var inv = (k === (F.c + 1) % 4), a = inv ? dev : 0, c = inv ? W : W - dev; void a; void c; // côtés : mur du corps
        var cote0 = Math.min(uDe(G, pt(F, 0, 0, -dev)[0], pt(F, 0, 0, -dev)[2]), uDe(G, pt(F, 0, 0, -prof)[0], pt(F, 0, 0, -prof)[2])), cote1 = Math.max(uDe(G, pt(F, 0, 0, -dev)[0], pt(F, 0, 0, -dev)[2]), uDe(G, pt(F, 0, 0, -prof)[0], pt(F, 0, 0, -prof)[2])); mq(L.crepi, G, cote0, 0, cote1, hm, 0, bas, mur); L.crepi.trig(pt(G, cote0, hm, 0), pt(G, cote1, hm, 0), pt(G, (cote0 + cote1) / 2, ht, 0), mur); [0.28, 0.72].forEach(function (f, z) { var uu = cote0 + (cote1 - cote0) * f; image(L.ouv, G, OUV['fen' + (b.seed + z) % 3], uu - 12, SOL + 6, uu + 12, SOL + 24, 0.35, BLANC, 0.05 + r() * 0.9); }); image(L.ouv, G, OUV.lucarne, (cote0 + cote1) / 2 - 5, hm + 3, (cote0 + cote1) / 2 + 5, hm + 12, 0.35, BLANC, 0.05 + r() * 0.9); } }
    q4(L.crepi, 0, 0, 62, hm, 0, bas, mur); L.crepi.trig(pt(F, Math.min(U1(0), U1(62)), hm, 0), pt(F, Math.max(U1(0), U1(62)), hm, 0), pt(F, U1(31), hm + 17, 0), mur); [[0, -1], [62, 1]].forEach(function (s) { var dr = (s[1] > 0) !== !!mir, u = U1(s[0]), e = dr ? [pt(F, u, 0, 0), pt(F, u, 0, -dev), pt(F, u, hm, -dev), pt(F, u, hm, 0)] : [pt(F, u, 0, -dev), pt(F, u, 0, 0), pt(F, u, hm, 0), pt(F, u, hm, -dev)]; L.crepi.quad(e[0], e[1], e[2], e[3], 0, 0, 0.7, hm / 64, bas, mur); });
    /* toits */
    var dz = 41 + 5, y0 = hm - 21 / 41 * 5, F2 = cadre((F.c + 2) % 4, x0, z0, x1, z1); versant(pt(F, -4, y0, -dev + 5), pt(F, W + 4, y0, -dev + 5), pt(F, W + 4, ht, -87), pt(F, -4, ht, -87), toit, bois); versant(pt(F2, -4, y0, 5), pt(F2, W + 4, y0, 5), pt(F2, W + 4, ht, -41), pt(F2, -4, ht, -41), toit, bois); void dz;
    var ya = hm - 17 / 31 * 4, fa = hm + 17, arr = -87 + 41 * (1 - 17 / 21); // l'aile rejoint le grand toit
    (function () { var g0 = Math.min(U1(-4), U1(66)), g1 = Math.max(U1(-4), U1(66)), gm = U1(31); versant(pt(F, g0, ya, -80), pt(F, g0, ya, 4), pt(F, gm, fa, 4), pt(F, gm, fa, -80), toit, bois); versant(pt(F, g1, ya, 4), pt(F, g1, ya, -80), pt(F, gm, fa, -80), pt(F, gm, fa, 4), toit, bois); })(); void arr; mb(L.uni, F, -4, ht - 0.6, W + 4, ht + 1, -88.5, -85.5, mul(toit, 0.8), true);
    lots.mur.quad(pt(F, 0, y0, -dev), pt(F, W, y0, -dev), pt(F, W, ht, -87), pt(F, 0, ht, -87), 0, 0, 1, 1, UN); lots.mur.quad(pt(F2, 0, y0, 0), pt(F2, W, y0, 0), pt(F2, W, ht, -41), pt(F2, 0, ht, -41), 0, 0, 1, 1, UN); ombreMur(F, 0, 0, W, hm, -prof, -dev); ombreMur(F, Math.min(U1(0), U1(62)), 0, Math.max(U1(0), U1(62)), hm + 3, -80, 0); ombreMur(F, Math.min(U1(18), U1(44)), 0, Math.max(U1(18), U1(44)), hm + 13, -80, 0);
    /* porche : plancher, poteaux, auvent, marches, garde-corps */
    bt(L.bois, 62, 0, W, SOL + 2.4, -dev, 0, C('#c8a880')); var ho = Math.min(hm - 2, SOL + 24), g0 = Math.min(U1(60), U1(W + 3)), g1 = Math.max(U1(60), U1(W + 3)); versant(pt(F, g0, ho, 4), pt(F, g1, ho, 4), pt(F, g1, hm + 1, -dev), pt(F, g0, hm + 1, -dev), mul(toit, 0.85), bois); ombreMur(F, g0, ho, g1, ho + 1, -dev, 3);
    [65, 86, 107, W - 3].forEach(function (u) { bt(L.uni, u - 1.3, SOL + 2, u + 1.3, ho - 1, -3.4, -0.8, bois); }); [[65, 86], [107, W - 3]].forEach(function (s) { var a = Math.min(U1(s[0]), U1(s[1])), c = Math.max(U1(s[0]), U1(s[1])); L.grille.quad(pt(F, a, SOL + 2.4, -2), pt(F, c, SOL + 2.4, -2), pt(F, c, SOL + 11, -2), pt(F, a, SOL + 11, -2), 0, BANDE.gc[0], 1, BANDE.gc[1], bois); }); bt(L.uni, 88, 0, 105, SOL + 1.2, 0, 3, PIERRE);
    img(OUV['porte' + b.seed % 3], 96.5, SOL + 2.4, 11.5, Math.min(23, hm - 5), -dev + 0.4, 0.3); img(OUV['fen' + (no + 1) % 3], 115, SOL + 8, 20, 15, -dev + 0.4); img(OUV['fen' + (no + 1) % 3], 76, SOL + 8, 20, 15, -dev + 0.4); var lp = pt(F, U1(96.5), 0, -20); L.neon.boite(lp[0] - 1.6, ho - 3, lp[2] - 1.6, lp[0] + 1.6, ho - 0.6, lp[2] + 1.6, C('#ffd890'), 63); halo(lp[0], lp[2], SOL + 2.7, 26, 26, C('#a8702c', 0.8));
    if (garage) { img(OUV.garage, 31, SOL, 42, 23.5, 0.4, 0.97); } else { img(OUV['fen' + no % 3], 17, SOL + 6, 23, 18, 0.4); img(OUV['fen' + no % 3], 45, SOL + 6, 23, 18, 0.4); [17, 45].forEach(function (u) { bt(L.uni, u - 9, SOL + 2.6, u + 9, SOL + 5.6, 0, 3, C('#8a5a3c')); bt(L.uni, u - 8, SOL + 5.6, u - 3, SOL + 8.2, 0.4, 3.2, VERTS[2]); bt(L.uni, u - 3, SOL + 5.6, u + 3, SOL + 8.6, 0.4, 3.4, C(pris(r, ['#e84a6a', '#f0c83c', '#f4f0e8', '#b05ac8']))); bt(L.uni, u + 3, SOL + 5.6, u + 8, SOL + 8, 0.4, 3.2, VERTS[0]); }); }
    img(OUV.lucarne, 31, hm + 2, 10, 9, 0.4); G = F2; [0.2, 0.5, 0.8].forEach(function (f, z) { image(L.ouv, G, z === 1 ? OUV['porte' + no % 3] : OUV['fen' + no % 3], W * f - (z === 1 ? 5.7 : 12), SOL + (z === 1 ? 0 : 6), W * f + (z === 1 ? 5.7 : 12), SOL + 23, 0.4, BLANC, 0.05 + r() * 0.9); });
    var ch = pt(F, U1(100), 0, -100); L.uni.boite(ch[0] - 5, hm + 4, ch[2] - 5, ch[0] + 5, ht + 9, ch[2] + 5, C('#a85a40')); L.uni.boite(ch[0] - 6, ht + 9, ch[2] - 6, ch[0] + 6, ht + 11, ch[2] + 6, C('#d8c8b0'), 63); ombreBoite(ch[0] - 5, hm, ch[2] - 5, ch[0] + 5, ht + 11, ch[2] + 5);
    if (p) { var Fp = cadre(coteePorte(b, p), x0, z0, x1, z1), o = ENS['L_' + b.place], w = 66, hh = w * 92 / 508, yy = Fp.c === F.c ? ho + 4 : hm - hh - 1, uu = Fp.c === F.c ? U1(96) : Fp.L / 2, nn = Fp.c === F.c ? 6 : 1; uu = borne(uu, w / 2 + 2, Fp.L - w / 2 - 2); mb(L.uni, Fp, uu - w / 2 - 1.5, yy - 1.5, uu + w / 2 + 1.5, yy + hh + 1.5, nn - 1, nn + 1.4, SOMBRE, true); recto(L.ens, Fp, o, uu - w / 2, yy, uu + w / 2, yy + hh, nn - 1.2, nn + 1.7); cadreNeon(Fp, uu - w / 2 - 1.5, yy - 1.5, uu + w / 2 + 1.5, yy + hh + 1.5, nn + 1, 0.9, C(COLT[p.type])); haloMur(Fp, uu, yy + hh / 2, nn + 3, w * 0.7, hh * 2, mul(C(COLT[p.type]), 0.3)); }
    void S0; void g;
  }
  function jardins(i, j) { // allée, clôtures basses entre les pavillons, potager
    var lx = (i * P + 3) * T, lz = (j * P + 3) * T, S = 10 * T, h = SOL + 0.2, bl = C('#f4eede'), k; plan(L.dalle, lx + 148, lz, lx + 172, lz + S, h, C('#e8d0ac')); plan(L.dalle, lx, lz + 150, lx + S, lz + 170, h - 0.05, C('#e8d0ac'));
    for (k = 0; k < 4; k++) { var F = cadre(k, lx, lz, lx + S, lz + S); [[129, 145], [175, 191]].forEach(function (s) { L.grille.quad(pt(F, s[0], SOL, -1.2), pt(F, s[1], SOL, -1.2), pt(F, s[1], SOL + 10, -1.2), pt(F, s[0], SOL + 10, -1.2), 0, BANDE.palissade[0], 0.5, BANDE.palissade[1], bl); [s[0], s[1]].forEach(function (u) { mb(L.uni, F, u - 1.2, SOL, u + 1.2, SOL + 11.4, -2.4, 0, bl, true); }); }); }
    for (k = 0; k < 3; k++) { var px = lx + 132, pz = lz + 176 + k * 0 + 0, w = 12; void w; L.uni.boite(px, SOL, lz + 20 + k * 34, px + 12, SOL + 2.2, lz + 46 + k * 34, C('#6a4a30')); for (var e = 0; e < 4; e++) L.uni.boule(px + 6, SOL + 3.4, lz + 24 + k * 34 + e * 6, 3.4, 2.8, 2.8, 5, 3, VERTS[(e + k) % 3]); void pz; }
  }

  /* ====================================================================== villas */
  function villa(b, no) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, r = alea(b.seed + 33), p = lieu(b), h1 = SOL + 27, H = Math.max(h1 + 25, ctx.hauteur(b)), bl = C(pris(r, ['#e6dfd2', '#dccfb8', '#e2dcd6'])), pierre = C('#8a7a68'), bs = C(pris(r, ['#c88a54', '#a86a40', '#d8a068'])), mir = no % 2, N0 = cadre(2, x0, z0, x1, z1), S0 = cadre(0, x0, z0, x1, z1), k, F, i, g = r();
    for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); mq(L.crepi, F, 0, 0, F.L, h1, 0, mul(bl, 0.78), bl); } plan(L.toit, x0, z0, x1, z1, h1, C('#c8baa4')); L.uni.boite(x0 - 5, h1 - 3, z0 - 5, x1 + 5, h1 + 0.6, z1 + 8, C('#f0ebe0'), 63); L.bois.boite(x0, h1 + 0.5, z0, x1, h1 + 0.9, z1, C('#e0c098'), 2); ombreBoite(x0, 0, z0, x1, h1, z1); ombreBoite(x0 - 5, h1 - 3, z0 - 5, x1 + 5, h1, z1 + 8);
    /* étage en porte-à-faux, bardé de bois */
    var a0 = x0 + (mir ? 58 : 8), a1 = x1 - (mir ? 8 : 58), b0 = z0 + 10, b1 = z1 - 46; for (k = 0; k < 4; k++) { F = cadre(k, a0, b0, a1, b1); mq(k % 2 ? L.bois : L.crepi, F, 0, h1, F.L, H, 0, k % 2 ? mul(bs, 0.9) : bl, k % 2 ? bs : bl); } L.uni.boite(a0 - 7, H - 1, b0 - 6, a1 + 7, H + 3, b1 + 12, C('#f0ebe0'), 63); plan(L.toit, a0 - 6, b0 - 5, a1 + 6, b1 + 11, H + 3.1, C('#a8a49c')); ombreBoite(a0, h1, b0, a1, H, b1); ombreBoite(a0 - 7, H - 1, b0 - 6, a1 + 7, H + 3, b1 + 12);
    var F1 = cadre(0, a0, b0, a1, b1), hb = H - h1 - 6, w; w = (F1.L - 14) / 2; for (i = 0; i < 2; i++) image(L.ouv, F1, OUV.baie, 6 + i * (w + 2), h1 + 1.5, 6 + i * (w + 2) + w, h1 + 1.5 + hb, 0.4, BLANC, 0.1 + r() * 0.5); F1 = cadre(2, a0, b0, a1, b1); [0.2, 0.5, 0.8].forEach(function (f) { image(L.ouv, F1, OUV.haute, F1.L * f - 16, h1 + 9, F1.L * f + 16, h1 + 19, 0.4, BLANC, 0.1 + r() * 0.85); });
    for (k = 1; k < 4; k += 2) { F1 = cadre(k, a0, b0, a1, b1); image(L.ouv, F1, OUV.baie, F1.L * 0.3, h1 + 3, F1.L * 0.7, h1 + 3 + hb * 0.8, 0.4, BLANC, 0.1 + r() * 0.8); }
    /* façade jardin : baies toute hauteur, terrasse couverte ; façade rue : entrée, garage, claustra */
    w = (S0.L - 20) / 3; for (i = 0; i < 3; i++) image(L.ouv, S0, OUV.baie, 5 + i * (w + 5), SOL + 0.6, 5 + i * (w + 5) + w, SOL + 24, 0.4, BLANC, 0.08); for (i = 0; i < 4; i++) mb(L.uni, S0, 1 + i * (S0.L - 5) / 3, 0, 4 + i * (S0.L - 5) / 3, h1 - 2, 3, 6, C('#3a3a40'), true); L.neon.boite(x0 - 4, h1 - 3.6, z1 + 7, x1 + 4, h1 - 3, z1 + 8, C('#ffd08a'), 63);
    image(L.ouv, N0, OUV.garage, 14, SOL, 60, SOL + 24, 0.4, C('#6a5a4e'), 0.97); image(L.ouv, N0, OUV.double, 90, SOL, 114, SOL + 24, 0.4, BLANC, 0.2); mb(L.bois, N0, 118, 0, 184, h1 - 3, 0, 1.6, bs); for (i = 0; i < 11; i++) mb(L.uni, N0, 66 + i * 2, 0, 67 + i * 2, h1 - 3, 0.2, 1.8, mul(bs, 0.7)); image(L.ouv, N0, OUV.haute, 128, SOL + 12, 176, SOL + 21, 2, BLANC, 0.5); mb(L.uni, N0, 84, SOL + 25, 120, SOL + 27.4, 0, 12, C('#3a3a40'), true); neon(N0, 84, SOL + 24.6, 120, SOL + 24.6, 11, 0.8, C('#ffd08a')); var hn = pt(N0, 102, 0, 14); halo(hn[0], hn[2], SOL + 0.3, 40, 26, C('#a8702c'));
    for (k = 1; k < 4; k += 2) { F = cadre(k, x0, z0, x1, z1); image(L.ouv, F, OUV.baie, F.L * 0.52, SOL + 2, F.L * 0.86, SOL + 24, 0.4, BLANC, 0.3 + r() * 0.5); image(L.ouv, F, OUV.haute, F.L * 0.12, SOL + 12, F.L * 0.36, SOL + 21, 0.4, BLANC, 0.6); }
    /* tour de pierre, garde-corps de verre, salon de terrasse */
    var tx = mir ? a0 - 13 : a1 + 1; L.uni.boite(tx, h1, b0 + 22, tx + 12, H + 14, b0 + 46, pierre); L.uni.boite(tx - 1, H + 14, b0 + 21, tx + 13, H + 16, b0 + 47, C('#4a4448'), 63); ombreBoite(tx, h1, b0 + 22, tx + 12, H + 14, b0 + 46); for (i = 0; i < 8; i++) L.uni.boite(tx - 0.5, h1 + 4 + i * (H + 8 - h1) / 8, b0 + 21.5, tx + 12.5, h1 + 5.2 + i * (H + 8 - h1) / 8, b0 + 46.5, mul(pierre, 0.7), 63);
    var Gt = cadre(0, x0, z0, x1, z1 + 6); [Gt, cadre(mir ? 3 : 1, x0 - 3, z0, x1 + 3, z1)].forEach(function (q) { L.grille.quad(pt(q, 1, h1 + 0.6, -0.6), pt(q, q.L - 1, h1 + 0.6, -0.6), pt(q, q.L - 1, h1 + 10, -0.6), pt(q, 1, h1 + 10, -0.6), 0, BANDE.gc[0], q.L / 32, BANDE.gc[1], C('#e8ecec')); });
    var sx = mir ? x0 + 28 : x1 - 28; L.uni.boite(sx - 14, h1 + 0.8, z0 + 60, sx + 14, h1 + 4, z0 + 72, C('#e4ddd0')); L.uni.boite(sx - 14, h1 + 4, z0 + 60, sx + 14, h1 + 8, z0 + 63, C('#3a8a94')); L.uni.boite(sx - 7, h1 + 0.8, z0 + 78, sx + 7, h1 + 3.4, z0 + 88, C('#a87044')); L.uni.barre([sx, h1, z0 + 96], [sx, h1 + 19, z0 + 96], 0.7, BLANCS); L.uni.cyl(sx, z0 + 96, 16, 0.5, h1 + 16, h1 + 22, 8, C(pris(r, ['#e8b03c', '#d8503c', '#3c9aa8'])), 2); for (i = 0; i < 4; i++) L.uni.boule(sx - 15 + i * 10, h1 + 5, z1 - 6, 5, 5 + r() * 3, 5, 6, 4, VERTS[i % 3]);
    machine(6, (a0 + a1) / 2 - 18, (b0 + b1) / 2, H + 3, r); machine(0, (a0 + a1) / 2 + 22, (b0 + b1) / 2, H + 3, r);
    if (p) { var Fp = cadre(coteePorte(b, p), x0, z0, x1, z1), o = ENS['L_' + b.place], wd = 84, hh = wd * 92 / 508, u = Fp.L / 2, y = h1 + 4; mb(L.uni, Fp, u - wd / 2 - 1.5, y - 1.5, u + wd / 2 + 1.5, y + hh + 1.5, 8, 10.4, SOMBRE, true); recto(L.ens, Fp, o, u - wd / 2, y, u + wd / 2, y + hh, 7.7, 10.7); cadreNeon(Fp, u - wd / 2 - 1.5, y - 1.5, u + wd / 2 + 1.5, y + hh + 1.5, 10, 0.9, C(COLT[p.type])); haloMur(Fp, u, y + hh / 2, 12, wd * 0.7, hh * 2, mul(C(COLT[p.type]), 0.3)); } void g;
  }
  function piscine(d) {
    var x0 = d.x, z0 = d.y, x1 = x0 + d.w, z1 = z0 + d.h, h = SOL - 1.3, k, F, mar = C('#ece2cc'), r = alea(x0 + z0), i; plan(L.eau, x0, z0, x1, z1, h, C('#8af4ff')); for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); var Fi = cadre((k + 2) % 4, k === 1 ? x1 : x0, k === 0 ? z1 : z0, k === 3 ? x0 : x1, k === 2 ? z0 : z1); mq(L.uni, Fi, 0, h - 1, Fi.L, SOL + 0.8, 0, C('#2ab0c4')); mb(L.uni, F, -5, SOL - 0.2, F.L + 5, SOL + 0.8, 0, 5, mar); }
    plan(L.bois, x0 - 30, z0 - 31, x1 + 30, z0 - 5, SOL + 0.35, C('#e8c8a0')); plan(L.bois, x0 - 30, z1 + 5, x1 + 30, z1 + 30, SOL + 0.35, C('#e8c8a0')); plan(L.bois, x0 - 30, z0 - 5, x0 - 5, z1 + 5, SOL + 0.35, C('#e8c8a0')); plan(L.bois, x1 + 5, z0 - 5, x1 + 30, z1 + 5, SOL + 0.35, C('#e8c8a0'));
    var tis = [C('#e8f0f0'), C('#e8a03c'), C('#38a8b0'), C('#e06a80')]; for (i = 0; i < 4; i++) { var tx = x0 + 6 + i * 32, tz = z1 + 9, c = tis[(i + (r() * 4 | 0)) % 4]; L.uni.boite(tx, SOL + 2.6, tz, tx + 8, SOL + 4, tz + 13, c, 63); L.uni.quad([tx, SOL + 4, tz + 13], [tx + 8, SOL + 4, tz + 13], [tx + 8, SOL + 10, tz + 19], [tx, SOL + 10, tz + 19], 0, 0, 0.2, 0.2, c); L.uni.quad([tx + 8, SOL + 3, tz + 13.6], [tx, SOL + 3, tz + 13.6], [tx, SOL + 9.6, tz + 19.6], [tx + 8, SOL + 9.6, tz + 19.6], 0, 0, 0.2, 0.2, mul(c, 0.7)); [1, 6].forEach(function (q) { L.uni.boite(tx + q, SOL, tz + 1, tx + q + 1, SOL + 2.6, tz + 2, BLANCS, 60); L.uni.boite(tx + q, SOL, tz + 11, tx + q + 1, SOL + 2.6, tz + 12, BLANCS, 60); });
      if (i % 2) { L.uni.barre([tx - 11, SOL, tz + 8], [tx - 11, SOL + 22, tz + 8], 0.7, BLANCS); for (k = 0; k < 8; k++) { var a = k / 8 * 2 * PI, b2 = (k + 1) / 8 * 2 * PI, A = [tx - 11 + Math.cos(a) * 15, SOL + 18, tz + 8 + Math.sin(a) * 15], B = [tx - 11 + Math.cos(b2) * 15, SOL + 18, tz + 8 + Math.sin(b2) * 15], S = [tx - 11, SOL + 24, tz + 8]; L.uni.trig(B, A, S, k % 2 ? BLANCS : c); L.uni.trig(A, B, S, mul(c, 0.5)); } ombreBoite(tx - 21, SOL + 18, tz - 2, tx - 1, SOL + 20, tz + 18); } }
    [[4, 0], [10, 0]].forEach(function (q) { L.metal.barre([x1 - 8 - q[0], SOL, z0 - 4], [x1 - 8 - q[0], SOL + 9, z0 - 2], 0.5, C('#d8dce0')); L.metal.barre([x1 - 8 - q[0], SOL + 9, z0 - 2], [x1 - 8 - q[0], h, z0 + 3], 0.5, C('#d8dce0')); }); L.uni.boule(x0 + 40, h + 0.6, z0 + 34, 7, 2, 7, 12, 5, C('#ff6a9c')); L.uni.boite(x0 - 1, SOL + 3, z0 + 24, x0 + 22, SOL + 4, z0 + 33, C('#f4f4f0'), 63); L.uni.boite(x0 - 12, SOL, z0 + 24, x0 - 2, SOL + 3, z0 + 33, C('#3a8a94')); halo((x0 + x1) / 2, (z0 + z1) / 2, SOL + 1, d.w * 0.8, d.h * 0.95, C('#28a0b0', 0.8));
  }

  /* ====================================================================== zone industrielle et port */
  function nomMur(F, b, u, h, w, i, porte) { var o = b.place && porte ? ENS['L_' + b.place] : ENS['ind' + i % 10], k = b.place && porte ? 92 / 508 : 62 / 405, hh = w * k; mb(L.uni, F, u - w / 2 - 1.6, h - 1.6, u + w / 2 + 1.6, h + hh + 1.6, 0, 2.6, SOMBRE, true); image(L.ens, F, o, u - w / 2, h, u + w / 2, h + hh, 2.9); if (b.place && porte) { var c = C(COLT[lieu(b).type]); cadreNeon(F, u - w / 2 - 1.6, h - 1.6, u + w / 2 + 1.6, h + hh + 1.6, 2.2, 1.2, c); haloMur(F, u, h + hh / 2, 5, w * 0.7, hh * 2, mul(c, 0.3)); } [-0.28, 0.28].forEach(function (f) { mb(L.uni, F, u + w * f - 0.6, h + hh + 3, u + w * f + 0.6, h + hh + 4.2, 0, 7, ACIER, true); mb(L.neon, F, u + w * f - 2, h + hh + 2, u + w * f + 2, h + hh + 3, 5, 8, C('#ffe8b0'), true); }); }
  var noEnt = 0;
  function entrepot(b) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, r = alea(b.seed + 41), no = noEnt++, p = lieu(b), H = ctx.hauteur(b), he = H - 14, cote = enTete(b), porte = p ? coteePorte(b, p) : -1, mur = C(['#8a3a2c', '#3c6078', '#a88a4c', '#5a6a5c', '#94785c', '#4a7a80', '#9a5a3c'][no % 7]), k, F, i, zm = (z0 + z1) / 2, tc = C(['#b8bcbc', '#a89a88', '#8aa0a4'][no % 3]);
    for (k = 0; k < 4; k++) {
      F = cadre(k, x0, z0, x1, z1); mq(L.crepi, F, 0, 0, F.L, 14, 0, C('#6a645e'), C('#a09a90')); mq(L.tole, F, 0, 14, F.L, he, 0, mul(mur, 1.1), mul(mur, 1.5)); mb(L.uni, F, 0, he - 9, F.L, he - 5, 0, 0.9, C('#ece4d0'), true); mb(L.uni, F, 0, 13, F.L, 14.4, 0, 1.4, C('#d8d0c0'), true); [0, F.L - 3].forEach(function (u) { mb(L.uni, F, u, 0, u + 3, he, 0, 1.6, C('#4a4a50')); });
      if (k % 2) { L.tole.trig(pt(F, 0, he, 0), pt(F, F.L, he, 0), pt(F, F.L / 2, H + 4, 0), mul(mur, 1.4)); image(L.decal, F, DEC['n' + (1 + no % 9)], F.L / 2 - 14, 22, F.L / 2 + 14, 54, 0.3, BLANC); if (cote[k] === 2) { image(L.ouv, F, OUV.service, 14, SOL, 27, SOL + 25, 0.4, BLANC, 0.95); image(L.ouv, F, OUV.haute, F.L - 50, 24, F.L - 8, 38, 0.4, BLANC, r()); } continue; }
      var rue = cote[k] === 2, np = 4, pas = F.L / np; for (i = 0; i < np; i++) { var u = pas * (i + 0.5), po = rue ? OUV[(i + no) % 2 ? 'quai' : 'hangar'] : null; if (po) { image(L.ouv, F, po, u - 22, SOL, u + 22, SOL + 33, 0.4, BLANC, 0.97); mb(L.uni, F, u - 25, SOL + 33, u + 25, SOL + 35.4, 0, 11, C('#d8a02c'), true); lots.mur.quad(pt(F, u - 25, SOL + 34, 0), pt(F, u + 25, SOL + 34, 0), pt(F, u + 25, SOL + 34, 11), pt(F, u - 25, SOL + 34, 11), 0, 0, 1, 1, UN); [u - 26, u + 23].forEach(function (q) { mb(L.uni, F, q, SOL, q + 3, SOL + 9, 0.5, 4, C('#e8b830')); mq(L.uni, F, q, SOL + 3, q + 3, SOL + 5.4, 4.3, SOMBRE); }); var lh = pt(F, u, 0, 16); mb(L.neon, F, u - 3, SOL + 31.6, u + 3, SOL + 33, 7, 10, C('#ffd890'), true); halo(lh[0], lh[2], SOL + 0.3, 36, 26, C('#c8883c', 0.8)); if (i === 1) L.decal.quad(pt(F, u - 21, SOL + 0.2, 6), pt(F, u + 21, SOL + 0.2, 6), pt(F, u + 21, SOL + 0.2, 16), pt(F, u - 21, SOL + 0.2, 16), DEC.LIVR.u0, DEC.LIVR.v0, DEC.LIVR.u1, DEC.LIVR.v1, BLANC); } else { image(L.ouv, F, i % 2 ? OUV.service : OUV.haute, u - (i % 2 ? 6.5 : 22), i % 2 ? SOL : 20, u + (i % 2 ? 6.5 : 22), i % 2 ? SOL + 25 : 34, 0.4, BLANC, i % 2 ? 0.95 : r()); if (i % 2) image(L.decal, F, DEC['t' + (r() * 5 | 0)], u + 14, SOL + 5, u + 56, SOL + 22, 0.3); } if (he - 9 > 60) image(L.ouv, F, OUV.haute, u - 21, he - 24, u + 21, he - 11, 0.4, BLANC, r()); mb(L.uni, F, pas * i - 1.5 + (i ? 0 : 1.5), 14, pas * i + 1.5 + (i ? 0 : 1.5), he, 0, 1.8, mul(mur, 0.8)); }
      if (rue) nomMur(F, b, F.L / 2, SOL + 39, b.place && k === porte ? 104 : 84, no, k === porte);
    }
    if (p && porte % 2) { F = cadre(porte, x0, z0, x1, z1); nomMur(F, b, F.L / 2, 40, 100, no, true); }
    var e = L.tole.ech, S = cadre(0, x0, z0, x1, z1), Nn = cadre(2, x0, z0, x1, z1); [S, Nn].forEach(function (f) { L.tole.quad(pt(f, -3, he - 0.6, 3), pt(f, f.L + 3, he - 0.6, 3), pt(f, f.L + 3, H + 4, -64), pt(f, -3, H + 4, -64), 0, 0, f.L / e, 1, tc); mb(L.uni, f, -3, he - 2.4, f.L + 3, he - 0.2, 0, 4, C('#5a5a60'), true); }); ombreBoite(x0, 0, z0, x1, he + 4, z1); ombreBoite(x0, he, z0 + 30, x1, H, z1 - 30);
    for (i = 0; i < 5; i++) { var vx = x0 + 32 + i * 64; L.uni.boite(vx - 14, H, zm - 5, vx + 14, H + 9, zm + 5, C('#9aa0a0')); L.uni.boite(vx - 16, H + 9, zm - 8, vx + 16, H + 11, zm + 8, C('#7a8082'), 63); [-1, 1].forEach(function (s) { var za = zm + s * 22, zb = zm + s * 46, ya = H + 4 - 22 * 18.6 / 67 + 0.5, yb = H + 4 - 46 * 18.6 / 67 + 0.5, A = [vx - 9, s > 0 ? yb : ya, s > 0 ? zb : za], B = [vx + 9, A[1], A[2]], D = [vx + 9, s > 0 ? ya : yb, s > 0 ? za : zb], E = [vx - 9, D[1], D[2]]; if (i % 2) L.metal.quad(A, B, D, E, 0, 0, 1, 1, C('#5c8488')); else if (s > 0) { L.uni.cyl(vx, za + 8, 4, 4, H - 2, H + 8, 6, C('#a8acac'), 0); L.uni.cyl(vx, za + 8, 5.4, 2, H + 8, H + 11, 6, C('#6a7072'), 1); } }); }
  }
  function usine(b) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, r = alea(b.seed + 51), p = lieu(b), porte = p ? coteePorte(b, p) : 0, cote = enTete(b), he = 66, H = ctx.hauteur(b), k, F, i, br = C('#a04c34'), pc = C('#d0b48c'), n = 7, pas = (x1 - x0) / n;
    for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); mq(L.crepi, F, 0, 0, F.L, he, 0, mul(br, 0.7), br); mb(L.uni, F, 0, 0, F.L, 9, 0, 1.4, C('#8a7c6c')); mb(L.uni, F, 0, he - 5, F.L, he + 1, 0, 2.6, pc, true); mb(L.uni, F, 0, 42, F.L, 44, 0, 1.2, pc, true); var m = Math.round(F.L / 46), w = F.L / m; for (i = 0; i <= m; i++) mb(L.uni, F, borne(i * w - 3, 0, F.L - 6), 0, borne(i * w + 3, 6, F.L), he + 5, 0, 2, mul(br, 1.15));
      for (i = 0; i < m; i++) { var u = (i + 0.5) * w, gd = cote[k] === 2 && (i === (m >> 1) || i === 1 || i === m - 2); if (gd) { image(L.ouv, F, OUV[i === (m >> 1) ? 'hangar' : 'quai'], u - 18, SOL, u + 18, SOL + 32, 0.4, BLANC, 0.97); mb(L.uni, F, u - 20, SOL + 32, u + 20, SOL + 34, 0, 9, C('#3a4048'), true); var lh = pt(F, u, 0, 14); halo(lh[0], lh[2], SOL + 0.3, 34, 26, C('#c8883c', 0.8)); } else image(L.ouv, F, OUV.usine, u - 15, 10, u + 15, 40, 0.4, BLANC, 0.05 + r() * 0.6); image(L.ouv, F, OUV.haute, u - 16, 47, u + 16, 58, 0.4, BLANC, 0.05 + r() * 0.8); }
      if (k === porte) { var o = ENS['L_' + b.place], wd = 150, hh = wd * 92 / 508; for (i = -1; i <= 1; i++) L.uni.barre(pt(F, F.L / 2 + i * 60, he, -3), pt(F, F.L / 2 + i * 60, he + hh + 12, -3), 1.4, ACIER); mb(L.uni, F, F.L / 2 - wd / 2 - 2, he + 8, F.L / 2 + wd / 2 + 2, he + 12 + hh, -2.6, 0.4, SOMBRE, true); image(L.ens, F, o, F.L / 2 - wd / 2, he + 10, F.L / 2 + wd / 2, he + 10 + hh, 0.8); cadreNeon(F, F.L / 2 - wd / 2 - 2, he + 8, F.L / 2 + wd / 2 + 2, he + 12 + hh, 0.6, 1.4, C('#ff9f1c')); haloMur(F, F.L / 2, he + 10 + hh / 2, 3, 110, 46, C('#8a5010', 0.7)); } }
    plan(L.toit, x0, z0, x1, z1, he - 0.5, C('#8a857e')); var za = z0 + 6, zb = z1 - 16, e = L.tole.ech; for (i = 0; i < n; i++) { // toit en dents de scie
      var a = x0 + i * pas, c = a + pas, hs = H + 4, Fg = cadre(3, a + 1, za, c, zb), t; for (t = 0; t < 4; t++) image(L.ouv, Fg, OUV.haute, t * Fg.L / 4, he + 1, (t + 1) * Fg.L / 4, hs - 1, 0, BLANC, 0.05 + r() * 0.5); L.tole.quad([c, he, zb], [c, he, za], [a + 1, hs, za], [a + 1, hs, zb], 0, 0, Fg.L / e, 0.9, C('#a8aeb0')); L.crepi.trig([a + 1, he, zb], [c, he, zb], [a + 1, hs, zb], br); L.crepi.trig([c, he, za], [a + 1, he, za], [a + 1, hs, za], br); L.uni.boite(a - 0.6, hs - 1.4, za - 1, a + 2.4, hs + 1, zb + 1, pc, 63); lots.mur.quad([c, he, zb], [c, he, za], [a + 1, hs, za], [a + 1, hs, zb], 0, 0, 1, 1, UN); lots.mur.quad([a + 1, he, za], [a + 1, he, zb], [a + 1, hs, zb], [a + 1, hs, za], 0, 0, 1, 1, UN); }
    ombreBoite(x0, 0, z0, x1, he + 2, z1); L.uni.barre([x0 + 8, he + 6, z0 + 3], [x1 - 8, he + 6, z0 + 3], 2.4, C('#c8762c')); L.uni.barre([x0 + 8, he + 12, z0 + 3], [x1 - 60, he + 12, z0 + 3], 1.8, C('#4a8a94'));
  }
  function hangar(b, no) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, H = ctx.hauteur(b), he = 34, p = lieu(b), porte = p ? coteePorte(b, p) : -1, cote = enTete(b), mur = C(['#3c6a80', '#a85a34', '#4a7a5c'][no % 3]), k, F, i, n = 8, zm = (z0 + z1) / 2, R = (z1 - z0) / 2 + 3, e = L.tole.ech, r = alea(b.seed);
    for (k = 0; k < 4; k++) { F = cadre(k, x0, z0, x1, z1); mq(L.tole, F, 0, 0, F.L, he, 0, mul(mur, 0.9), mul(mur, 1.5)); mb(L.uni, F, 0, 0, F.L, 5, 0, 1.4, C('#8a8780')); if (k % 2 === 0) { for (i = 0; i <= 5; i++) mb(L.uni, F, borne(F.L * i / 5 - 2, 0, F.L - 4), 0, borne(F.L * i / 5 + 2, 4, F.L), he, 0, 2.2, C('#e8e0cc')); for (i = 0; i < 5; i++) { var u = F.L * (i + 0.5) / 5; if (i % 2 === 0) { image(L.ouv, F, OUV.hangar, u - 23, SOL, u + 23, SOL + 29, 0.4, BLANC, 0.97); var lh = pt(F, u, 0, 16); mb(L.neon, F, u - 3, SOL + 30, u + 3, SOL + 31.2, 0, 4, C('#ffd890'), true); halo(lh[0], lh[2], SOL + 0.3, 36, 26, C('#c8883c', 0.7)); } else { image(L.ouv, F, OUV.haute, u - 20, 16, u + 20, 29, 0.4, BLANC, r()); } } } else { image(L.decal, F, DEC['n' + (1 + no % 9)], F.L / 2 - 13, 9, F.L / 2 + 13, 39, 0.3); image(L.ouv, F, OUV.service, 10, SOL, 22, SOL + 24, 0.4, BLANC, 0.95); } }
    for (i = 0; i < n; i++) { var a0 = PI * i / n, a1 = PI * (i + 1) / n, A = [x0 - 2, he + Math.sin(a0) * (H - he + 6), zm + Math.cos(a0) * R], B = [x1 + 2, he + Math.sin(a1) * (H - he + 6), zm + Math.cos(a1) * R], tc = C(i % 4 === 1 ? '#8ab8c0' : '#b0b6b8'); L.tole.quad([x0 - 2, A[1], A[2]], [x1 + 2, A[1], A[2]], [x1 + 2, B[1], B[2]], [x0 - 2, B[1], B[2]], 0, i * 0.3, (x1 - x0) / e, i * 0.3 + 0.3, tc); lots.mur.quad([x0, A[1], A[2]], [x1, A[1], A[2]], [x1, B[1], B[2]], [x0, B[1], B[2]], 0, 0, 1, 1, UN); L.tole.trig([x1, he, zm], [x1, A[1], A[2]], [x1, B[1], B[2]], mul(mur, 1.3)); L.tole.trig([x0, he, zm], [x0, B[1], B[2]], [x0, A[1], A[2]], mul(mur, 1.3)); }
    [x0, x1].forEach(function (x) { for (i = 0; i < n; i++) { var a0 = PI * i / n, a1 = PI * (i + 1) / n; L.uni.barre([x, he + Math.sin(a0) * (H - he + 6), zm + Math.cos(a0) * R], [x, he + Math.sin(a1) * (H - he + 6), zm + Math.cos(a1) * R], 1.6, C('#e8e0cc')); } }); ombreBoite(x0, 0, z0, x1, he, z1); for (i = 0; i < 4; i++) { L.uni.cyl(x0 + 50 + i * 74, zm, 6, 6, H + 4, H + 11, 10, C('#9aa0a0'), 0); L.uni.cyl(x0 + 50 + i * 74, zm, 8, 2, H + 11, H + 15, 10, C('#6a7072'), 1); }
    for (k = 0; k < 4; k += 2) if (cote[k] === 2) nomMur(cadre(k, x0, z0, x1, z1), b, 160, he + 3, k === porte ? 110 : 80, no + 4, k === porte);
  }
  function conteneur(b, no) {
    var x0 = b.x * T, z0 = b.y * T, x1 = x0 + b.w * T, z1 = z0 + b.h * T, H = ctx.hauteur(b), n = H > 30 ? 2 : 1, h = (H - SOL) / n + 0.8, r = alea(b.seed + 61), COL = ['#c8323c', '#d8843c', '#2a8a80', '#3a6a94', '#c8a040', '#7a4aa8', '#c84a90'], i, k, F; for (i = 0; i < n; i++) {
      var c = i ? C(pris(r, COL), 1.25) : C(b.roof, 1.2), y0 = SOL + i * h, y1 = y0 + h - 0.8, a = x0 + 1 + (i ? r() * 3 : 0), d = x1 - 1 - (i ? r() * 3 : 0), s = z0 + 1.5, t = z1 - 1.5, no2 = mul(c, 0.55); for (k = 0; k < 4; k++) { F = cadre(k, a, s, d, t); var e = 40; L.tole.quad(pt(F, 0, y0, 0), pt(F, F.L, y0, 0), pt(F, F.L, y1, 0), pt(F, 0, y1, 0), 0, 0.05, F.L / e, 0.45, mul(c, 0.85), mul(c, 1.25)); [[0, y0, F.L, y0 + 1.6], [0, y1 - 1.6, F.L, y1], [0, y0, 1.8, y1], [F.L - 1.8, y0, F.L, y1]].forEach(function (q) { mq(L.uni, F, q[0], q[1], q[2], q[3], 0.5, no2); });
        if (k % 2 === 0) image(L.decal, F, DEC['c' + (no + i) % 5], F.L * 0.16, y0 + 5, F.L * 0.16 + 46, y0 + 5 + 46 * 90 / 400, 0.3, UN); else if ((k === 1) === (no % 2 === 0)) { mq(L.uni, F, 1.8, y0 + 1.6, F.L - 1.8, y1 - 1.6, 0.35, mul(c, 0.95)); [0.22, 0.42, 0.58, 0.78].forEach(function (f) { mq(L.uni, F, F.L * f - 0.5, y0 + 1, F.L * f + 0.5, y1 - 1, 0.9, C('#c8ccd0')); }); mq(L.uni, F, F.L / 2 - 0.3, y0 + 1.6, F.L / 2 + 0.3, y1 - 1.6, 0.8, SOMBRE); } }
      plan(L.tole, a, s, d, t, y1, mul(c, 1.1)); }
    ombreBoite(x0 + 1, 0, z0 + 1, x1 - 1, SOL + n * h, z1 - 1);
  }

  /* ====================================================================== monuments du parc */
  function fontaine(d) {
    var x = d.x, z = d.y, p = C('#c8bfae'), q = C('#a89c88'), or = C('#e0a028'), i, S = SOL, n = 32; L.place.anneau(x, z, 46, 92, S + 0.15, n, C('#ffe8c8')); L.uni.cyl(x, z, 48, 48, S, S + 2, n, q, 1); L.uni.cyl(x, z, 43, 42, S + 2, S + 10, n, p, 0); L.uni.anneau(x, z, 36, 44, S + 10, n, C('#e0d6c2')); L.uni.cyl(x, z, 44, 44, S + 8.4, S + 10, n, C('#e0d6c2'), 0);
    for (i = 0; i < n; i++) { var a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; L.uni.quad([x + Math.cos(a) * 36, S + 5, z + Math.sin(a) * 36], [x + Math.cos(b) * 36, S + 5, z + Math.sin(b) * 36], [x + Math.cos(b) * 36, S + 10, z + Math.sin(b) * 36], [x + Math.cos(a) * 36, S + 10, z + Math.sin(a) * 36], 0, 0, 0.2, 0.1, C('#4aa8b0')); } L.eau.disque(x, z, 36.4, S + 7.6, n, C('#7ae0f0'), 0);
    L.uni.cyl(x, z, 9, 5, S + 4, S + 22, 14, p, 0); L.uni.cyl(x, z, 5, 22, S + 20, S + 27, 24, p, 0); L.uni.cyl(x, z, 22, 22.6, S + 27, S + 29, 24, C('#e0d6c2'), 0); L.eau.disque(x, z, 21.8, S + 28.4, 24, C('#7ae0f0'), 0); L.uni.cyl(x, z, 5, 3, S + 28, S + 42, 12, p, 0); L.uni.cyl(x, z, 3, 11, S + 40, S + 45, 18, p, 0); L.eau.disque(x, z, 10.8, S + 45.2, 18, C('#8ae8f4'), 0); L.metal.boule(x, S + 52, z, 6, 6, 6, 14, 10, or);
    var e = C('#d8fbff'); function nappe(r0, r1, h0, h1, k) { for (var j = 0; j < k; j += 2) { var a = -j / k * 2 * PI, b = -(j + 1) / k * 2 * PI, rm = r1 * 0.35 + r0 * 0.65 + 2, hm = h1 - (h1 - h0) * 0.3; [[r1, h1, rm, hm], [rm, hm, r0, h0]].forEach(function (s, w) { L.eau.quad([x + Math.cos(a) * s[2], s[3], z + Math.sin(a) * s[2]], [x + Math.cos(b) * s[2], s[3], z + Math.sin(b) * s[2]], [x + Math.cos(b) * s[0], s[1], z + Math.sin(b) * s[0]], [x + Math.cos(a) * s[0], s[1], z + Math.sin(a) * s[0]], j / k * 3, w ? 0 : 0.4, (j + 1) / k * 3, w ? 0.4 : 0.6, e, null, 1); }); } }
    nappe(27, 22.6, S + 7.6, S + 29, 40); nappe(14, 11, S + 28.4, S + 45.4, 24); for (i = 0; i < 8; i++) { a = i * PI / 4; var cx = x + Math.cos(a) * 40, cz = z + Math.sin(a) * 40, p0 = [cx, S + 12, cz], ant = p0; L.metal.boule(cx, S + 12, cz, 2.6, 2.6, 2.6, 7, 5, or); for (var k = 1; k < 7; k++) { var t = k / 6, rr = 40 - 22 * t, pt3 = [x + Math.cos(a) * rr, S + 12 + 36 * t * (1 - t) - 4.4 * t, z + Math.sin(a) * rr]; L.eau.barre(ant, pt3, 0.7 + t * 0.5, e, 1); ant = pt3; } } halo(x, z, S + 10.6, 62, 62, C('#2c98b0', 0.9)); ombreBoite(x - 30, S, z - 30, x + 30, S + 10, z + 30); lots.mur.cyl(x, z, 5, 22, S, S + 29, 12, UN, 3); lots.mur.cyl(x, z, 4, 8, S + 28, S + 56, 8, UN, 3);
  }
  function statue(d) { // la Mouette d'or, perchée sur un tas de pièces, un billet au bec
    var x = d.x, z = d.y, S = SOL, or = C('#e8a828'), cl = C('#ffc848'), m = L.metal, u = L.uni, r = alea(99), i, p = C('#c4b8a4'); u.boite(x - 36, S, z - 36, x + 36, S + 3, z + 36, C('#a89c88')); u.boite(x - 30, S + 3, z - 30, x + 30, S + 6, z + 30, p); u.boite(x - 21, S + 6, z - 21, x + 21, S + 34, z + 21, C('#7a3a44')); u.boite(x - 24, S + 6, z - 24, x + 24, S + 10, z + 24, p); u.boite(x - 25, S + 33, z - 25, x + 25, S + 38, z + 25, p, 63);
    for (i = 0; i < 4; i++) { var F = cadre(i, x - 21, z - 21, x + 21, z + 21), o = ENS.THUNE; mb(m, F, 9, S + 12, 33, S + 32, 0, 1, or); L.ens.quad(pt(F, 11, S + 13, 1.3), pt(F, 31, S + 13, 1.3), pt(F, 31, S + 31, 1.3), pt(F, 11, S + 31, 1.3), o.u0, o.v0 + (o.v1 - o.v0) * 0.28, o.u1, o.v1, BLANC); }
    for (i = 0; i < 34; i++) { var a = i * 2.4, rr = 19 * Math.sqrt(1 - i / 40), h = S + 38 + i * 0.42; m.cyl(x + Math.cos(a) * rr * 0.8, z + Math.sin(a) * rr * 0.8, 6, 6, h, h + 1.6, 10, i % 3 ? or : cl, 1); } var y = S + 56, c = PI / 4; function P4(f, s, h2) { return [x + Math.cos(c) * f - Math.sin(c) * s, y + h2, z + Math.sin(c) * f + Math.cos(c) * s]; }
    [[-4], [4]].forEach(function (q) { m.barre(P4(-1, q[0], -5), P4(-1, q[0], 7), 1.2, cl); m.boule(P4(2, q[0], -5)[0], y - 4.4, P4(2, q[0], -5)[2], 5, 1.2, 3.2, 8, 5, cl, c); }); m.boule(P4(-2, 0, 16)[0], y + 16, P4(-2, 0, 16)[2], 19, 11.5, 11, 16, 12, or, c, 0, 0.22); m.boule(P4(15, 0, 29)[0], y + 28, P4(15, 0, 29)[2], 6, 11, 6, 12, 9, or, c, 0, -0.35); m.boule(P4(20, 0, 38)[0], y + 38, P4(20, 0, 38)[2], 8.4, 7.4, 7.4, 14, 10, cl, c); [-1, 1].forEach(function (s) { u.boule(P4(24, s * 5.4, 40)[0], y + 40, P4(24, s * 5.4, 40)[2], 1.6, 1.6, 1.6, 7, 5, C('#181018'), c); });
    m.trig(P4(26, -3, 38), P4(26, 3, 38), P4(39, 0, 35), cl); m.trig(P4(26, 3, 35), P4(26, -3, 35), P4(39, 0, 35), or); m.trig(P4(26, 3, 38), P4(26, 3, 35), P4(39, 0, 35), or); m.trig(P4(26, -3, 35), P4(26, -3, 38), P4(39, 0, 35), or); [1, -1].forEach(function (s) { // ailes déployées
      var A = P4(8, s * 8, 22), B = P4(-10, s * 8, 18), W1 = P4(10, s * 34, 46), W2 = P4(-14, s * 32, 38), W3 = P4(-8, s * 60, 60), W4 = P4(-22, s * 50, 46); [[A, B, W2, W1], [W1, W2, W4, W3]].forEach(function (q) { m.quadUV(q[0], q[1], q[2], q[3], [0, 0], [1, 0], [1, 1], [0, 1], or); m.quadUV(q[3], q[2], q[1], q[0], [0, 0], [1, 0], [1, 1], [0, 1], cl); }); m.barre(A, W1, 1.8, cl); m.barre(W1, W3, 1.4, cl); }); m.quadUV(P4(-18, -6, 14), P4(-18, 6, 14), P4(-34, 9, 10), P4(-34, -9, 10), [0, 0], [1, 0], [1, 1], [0, 1], or); m.quadUV(P4(-34, -9, 10), P4(-34, 9, 10), P4(-18, 6, 14), P4(-18, -6, 14), [0, 0], [1, 0], [1, 1], [0, 1], or);
    var b0 = P4(38, 0, 34), v = C('#4aa860'); [1, -1].forEach(function (s) { u.quadUV([b0[0] - s * 7, y + 21, b0[2] + s * 7], [b0[0] + s * 7, y + 21, b0[2] - s * 7], [b0[0] + s * 7, y + 32, b0[2] - s * 7], [b0[0] - s * 7, y + 32, b0[2] + s * 7], [0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5], v); }); u.boule(b0[0], y + 26.5, b0[2], 2.4, 2.6, 2.4, 8, 6, C('#d8f0c8')); [[-30, -30], [30, -30], [-30, 30], [30, 30]].forEach(function (q) { L.neon.cyl(x + q[0] * 0.92, z + q[1] * 0.92, 2, 1.4, S + 6, S + 8, 8, C('#ffd890'), 1); }); halo(x, z, S + 6.5, 58, 58, C('#c88a2c', 0.9)); ombreBoite(x - 24, S, z - 24, x + 24, S + 52, z + 24); lots.mur.boule(x, y + 18, z, 20, 16, 16, 10, 8, UN, c); void r;
  }

  /* ====================================================================== assemblage : le socle, puis les secteurs du plus proche au plus lointain */
  /* Numéros d'ordre de chaque bâtiment, calculés d'avance : le résultat ne dépend pas de l'ordre de construction. */
  (function ranger() {
    var n = { house: 0, villa: 0, hangar: 0, container: 0, ent: 0, tour: 0, tirage: 0 };
    ville.blds.forEach(function (b) {
      var q = {}, k; for (k in n) q[k] = n[k]; SEC.de((b.x + b.w / 2) * T, (b.y + b.h / 2) * T).blds.push([b, q]); if (b.landmark) return;
      if (b.kind === 'tower') { n.tour++; enTete(b).forEach(function (v, c) { if (v === 2) n.tirage += Math.max(1, Math.round(((c % 2 ? b.h : b.w) * T - 8) / 54)); }); }
      else if (b.kind === 'warehouse') n.ent++; else if (b.kind !== 'shop' && b.kind !== 'factory') n[n[b.kind] == null ? 'container' : b.kind]++;
    });
    ville.decos.forEach(function (d) { SEC.de(d.x, d.y).decos.push(d); });
  })();
  function batiment(b, q) {
    noTour = q.tour; tirage = q.tirage; noEnt = q.ent; contact(b); poser(bloc(Math.floor(b.x / P), Math.floor(b.y / P))); try {
      if (b.landmark) tourThune(b); else if (b.kind === 'tower') tour(b); else if (b.kind === 'shop') boutique(b); else if (b.kind === 'house') maison(b, q.house); else if (b.kind === 'villa') villa(b, q.villa); else if (b.kind === 'warehouse') entrepot(b); else if (b.kind === 'factory') usine(b); else if (b.kind === 'hangar') hangar(b, q.hangar); else conteneur(b, q.container);
    } catch (e) { console.error('monde : bâtiment ' + b.kind + ' ' + (b.name || '') + ' : ' + (e.stack || e)); }
    poser(false);
  }
  /* Peint les matières utilisées par les lots remplis, puis en fait des maillages. */
  function* mailler(s) {
    for (var nom in lots) if (lots[nom].i.length) { yield* peindre(nom); bilan[nom] = (bilan[nom] || 0) + lots[nom].triangles(); lots[nom].maille(mats[nom], nom, nom !== 'mur' && nom !== 'halo' && nom !== 'neon', s); yield; }
    ctx.classer(s.groupe);
  }
  function* batir(s) {
    var i, j, k, bx0 = Math.round(s.x0 / P / T), by0 = Math.round(s.y0 / P / T), bx1 = Math.round(s.x1 / P / T), by1 = Math.round(s.y1 / P / T), nom; s.groupe = new THREE.Group(); s.groupe.name = 'monde-secteur-' + s.id; s.groupe.visible = false; s.mailles = [];
    try {
      for (j = by0; j < by1; j++) for (i = bx0; i < bx1; i++) ilot(i, j);
      dur = {}; for (nom in lots) dur[nom] = lots[nom].i.length; yield;
      for (k = 0; k < s.blds.length; k++) { batiment(s.blds[k][0], s.blds[k][1]); yield; }
      s.decos.forEach(function (d) { if (d.k === 'fountain') fontaine(d); else if (d.k === 'statue') statue(d); });
      for (nom in lots) { if (relief(nom)) yield; } murs(s);
      for (j = by0; j < by1; j++) for (i = bx0; i < bx1; i++) if (V.genre(V.DLIST[ville.dist[(j * P + 6) * N + i * P + 6]]) === 'banlieue') jardins(i, j);
      s.decos.forEach(function (d) { if (d.k === 'pool') piscine(d); });
      yield* mailler(s); groupe.add(s.groupe); CH.demanderScene(s.groupe); s.suite = s.fini = true; CH.tache('secteur', montrer(s), { rang: 3, groupe: 'region' });
    } finally { if (!s.fini) { for (nom in lots) lots[nom].vider(); raser(s); } s.fini = false; }
  }
  /* Ville complète et gardée entière : les petites pièces d'une même matière sont réunies par grands carrés (ceux de DECOUPE). Mêmes
   * triangles, moins d'appels de dessin. Une ville qui libère ses secteurs ne le fait pas : elle doit pouvoir les retirer un par un. */
  function* tasser() {
    while (!SEC.prets(Infinity)) yield CH.ATTENTE;
    var parts = {}, cle; [SOCLE].concat(SEC.liste).forEach(function (s) {
      s.mailles.forEach(function (m) { var c = m.geometry.boundingBox.getCenter(new THREE.Vector3()), nom = m.name.slice(6), fin = m.userData.fin, n = (DECOUPE[nom] || [1])[fin ? 1 : 0], q = function (a) { return borne(Math.floor(a / MONDE * n), 0, n - 1); }, k = nom + '|' + fin + '|' + q(c.x) + '|' + q(c.z); (parts[k] || (parts[k] = [])).push([m, s]); });
    });
    for (cle in parts) if (parts[cle].length > 1) { reunir(parts[cle]); yield; }
    esquisses.forEach(function (e) { groupe.remove(e); e.geometry.dispose(); }); // plus rien à remplacer
  }
  function reunir(l) {
    var m0 = l[0][0], g = new THREE.BufferGeometry(), nv = 0, ni = 0, bo = new THREE.Box3(), nom, k, v, m; l.forEach(function (q) { nv += q[0].geometry.attributes.position.count; ni += q[0].geometry.index.count; bo.union(q[0].geometry.boundingBox); });
    for (nom in m0.geometry.attributes) { var t = m0.geometry.attributes[nom].itemSize, A = new Float32Array(nv * t); v = 0; l.forEach(function (q) { var a = q[0].geometry.attributes[nom].array; A.set(a, v); v += a.length; }); g.setAttribute(nom, new THREE.BufferAttribute(A, t)); }
    var ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), d = 0; v = 0; l.forEach(function (q) { var a = q[0].geometry.index.array; for (k = 0; k < a.length; k++) ix[d++] = a[k] + v; v += q[0].geometry.attributes.position.count; });
    g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingBox = bo; g.boundingSphere = bo.getBoundingSphere(new THREE.Sphere());
    m = new THREE.Mesh(g, m0.material); ['name', 'castShadow', 'receiveShadow', 'matrixAutoUpdate', 'renderOrder', 'visible', 'onBeforeRender', 'onAfterRender'].forEach(function (p) { m[p] = m0[p]; }); m.userData.rang = m0.userData.rang; m.userData.fin = m0.userData.fin; SOCLE.groupe.add(m); SOCLE.mailles.push(m);
    var h = halos.indexOf(m0) >= 0, pr = proches.filter(function (o) { return o.m === m0; })[0], morts = new Set(l.map(function (q) { return q[0]; }));
    proches = proches.filter(function (o) { return !morts.has(o.m); }); halos = halos.filter(function (o) { return !morts.has(o); }); if (h) halos.push(m); if (pr) proches.push({ m: m, b: bo, r: pr.r, s: SOCLE, loin: 0 });
    l.forEach(function (q) { q[1].groupe.remove(q[0]); q[1].mailles.splice(q[1].mailles.indexOf(q[0]), 1); q[0].geometry.dispose(); });
  }
  function* montrer(s) { // pendant que la carte graphique compile, le secteur suivant se construit déjà
    yield* CH.programmes(); yield* CH.textures(s.groupe, ctx.ressources); s.groupe.visible = true; esquisses[s.id].visible = false; s.suite = false; s.etat = 2;
  }
  function raser(s) { // rend tout ce que le secteur occupait ; les matières, communes à la ville, restent
    if (s.groupe && s.groupe.parent) s.groupe.parent.remove(s.groupe); s.mailles.forEach(function (m) { m.geometry.dispose(); }); s.mailles = []; s.groupe = null; s.fini = false; esquisses[s.id].visible = true;
    proches = proches.filter(function (o) { return o.s !== s; }); halos = halos.filter(function (m) { return !!m.parent && m.parent.parent; }); effacerRelief(s);
  }
  /* Esquisse d'un secteur pas encore construit, ou libéré : un volume simple par bâtiment, pour que l'horizon de la ville soit toujours là. */
  var esquisses = [], MURS0 = { tower: '#8f8d8c', shop: '#a4937f', house: '#c4b59c', villa: '#cfc8bb', warehouse: '#7f7468', factory: '#95604c', hangar: '#7d8a90', container: '#8a6a58' };
  function* esquisser() {
    var m = yield* peindre('uni');
    for (var k = 0; k < SEC.liste.length; k++) {
      var s = SEC.liste[k], l = new Lot(48), g = new THREE.BufferGeometry(); s.blds.forEach(function (q) { var b = q[0]; l.boite(b.x * T + 1, 0, b.y * T + 1, (b.x + b.w) * T - 1, ctx.hauteur(b), (b.y + b.h) * T - 1, C(MURS0[b.kind] || '#8f8d8c')); });
      for (var j = Math.round(s.y0 / P / T); j < Math.round(s.y1 / P / T); j++) for (var i = Math.round(s.x0 / P / T); i < Math.round(s.x1 / P / T); i++) { // le sol des îlots
        var x0 = (i * P + 2) * T, z0 = (j * P + 2) * T, q = tuile(i * P + 3, j * P + 3); if (q === V.WATER) continue; l.boite(x0, 0, z0, x0 + 12 * T, SOL, z0 + 12 * T, C(q === V.GRASS ? '#5f7d45' : '#9b958b'));
      }
      [['position', l.p, 3], ['normal', l.n, 3], ['uv', l.u, 2], ['color', l.c, 3]].forEach(function (q) { g.setAttribute(q[0], new THREE.BufferAttribute(new Float32Array(q[1]), q[2])); }); g.setIndex(l.i); var e = esquisses[s.id] = new THREE.Mesh(g, m); e.name = 'monde-esquisse'; e.matrixAutoUpdate = false; groupe.add(e);
    }
  }

  /* Fanions et ampoules tendus au-dessus de l'avenue du départ : la première image du jeu. Posés après « relief » : la caméra passe au travers. */
  function guirlandes() {
    var TEINTES = ['#e8385c', '#f0b428', '#22a6a0', '#f4ead2', '#e8702c', '#7a58b8'].map(function (c) { return C(c); }), CORDE = C('#3a3236'), AMP = C('#ffd890'), x0 = 4 * P * T - 31, x1 = x0 + 126;
    [2010, 1932, 1868, 1770, 1690, 1600, 1500].forEach(function (z, n) {
      var g = tuile(Math.floor((x0 - 3) / T), Math.floor(z / T)) === V.BUILD, k, a = null, N = 15, H = 78 + (n % 2) * 5, dz = n % 2 ? 7 : -7;
      if (!g) L.uni.cyl(x0, z, 1.1, 0.7, SOL, H + 2, 6, ACIER, 1); if (tuile(Math.floor((x1 + 3) / T), Math.floor((z + dz) / T)) !== V.BUILD) L.uni.cyl(x1, z + dz, 1.1, 0.7, SOL, H + 2, 6, ACIER, 1);
      for (k = 0; k <= N; k++) {
        var t = k / N, b = [x0 + (x1 - x0) * t, H - 15 * 4 * t * (1 - t), z + dz * t];
        if (a) { var c = TEINTES[(k + n * 2) % 6], p = [a[0] + 1, a[1] - 0.3, a[2]], q = [b[0] - 1, b[1] - 0.3, b[2]], s = [(a[0] + b[0]) / 2 + 0.4, (a[1] + b[1]) / 2 - 9.5, (a[2] + b[2]) / 2 + 1.2]; L.uni.barre(a, b, 0.22, CORDE); L.uni.trig(p, s, q, c); L.uni.trig(q, s, p, mul(c, 0.9)); }
        if (k && k < N) L.neon.boite(b[0] - 0.7, b[1] - 2, b[2] - 0.7, b[0] + 0.7, b[1] - 0.2, b[2] + 0.7, AMP, 63);
        a = b;
      }
    });
  }

  /* Relief exact pour la caméra, par cases de 8 unités : ctx.relief.haut = sommet, bas = dessous (0 dans un bâtiment, plus haut sous un store ou une enseigne).
   * Rempli secteur par secteur ; « absent » : secteur pas encore construit, le moteur se contente alors de la hauteur des bâtiments. */
  var PAS = 8, NR = MONDE / PAS, RH = new Float32Array(NR * NR), RB = new Float32Array(NR * NR).fill(1e4);
  ctx.relief = { pas: PAS, n: NR, haut: RH, bas: RB, absent: function (x, y) { return SEC.de(x, y).etat !== 2; } };
  function relief(nom) {
    if (/^(halo|decal|mur|marque|eau|route|dalle|route_n|dalle_n|place|cour|herbe)$/.test(nom)) return false; var p = lots[nom].p, I = lots[nom].i, n = NR, H = RH, B = RB, k, o, i, j; if ((dur[nom] || 0) >= I.length) return false;
    for (k = dur[nom] || 0; k < I.length; k += 3) {
      var a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, y0 = Math.min(p[a + 1], p[b + 1], p[c + 1]), y1 = Math.max(p[a + 1], p[b + 1], p[c + 1]); if (y1 < 12) continue;
      var ux = p[b] - p[a], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vz = p[c + 2] - p[a + 2], det = ux * vz - uz * vx, plat = Math.abs(det) > 60, uy = p[b + 1] - p[a + 1], vy = p[c + 1] - p[a + 1];
      var i0 = Math.max(0, Math.floor(Math.min(p[a], p[b], p[c]) / PAS)), i1 = Math.min(n - 1, Math.floor(Math.max(p[a], p[b], p[c]) / PAS)), j0 = Math.max(0, Math.floor(Math.min(p[a + 2], p[b + 2], p[c + 2]) / PAS)), j1 = Math.min(n - 1, Math.floor(Math.max(p[a + 2], p[b + 2], p[c + 2]) / PAS)), i, j;
      for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) {
        var h1 = y1, h0 = y0;
        if (plat) { // pan incliné ou dalle : hauteur du plan au centre de la case
          var dx = (i + 0.5) * PAS - p[a], dz = (j + 0.5) * PAS - p[a + 2], s = (dx * vz - dz * vx) / det, t = (dz * ux - dx * uz) / det, ds = (Math.abs(vz) + Math.abs(vx)) * PAS / 2 / Math.abs(det), dt = (Math.abs(ux) + Math.abs(uz)) * PAS / 2 / Math.abs(det); if (s < -ds || t < -dt || s + t > 1 + ds + dt) continue;
          var y = p[a + 1] + s * uy + t * vy, m = Math.abs(uy) * ds + Math.abs(vy) * dt; h1 = Math.min(y1, y + m); h0 = Math.max(y0, y - m);
        }
        o = j * n + i; if (h1 > H[o]) H[o] = h1; if (h0 < B[o]) B[o] = h0;
      }
    }
    return true;
  }
  function cases(s, f) { var i, j, i1 = Math.ceil(s.x1 / PAS), j1 = Math.ceil(s.y1 / PAS); for (j = Math.floor(s.y0 / PAS); j < Math.min(NR, j1); j++) for (i = Math.floor(s.x0 / PAS); i < Math.min(NR, i1); i++) f(j * NR + i, i, j); }
  function murs(s) { cases(s, function (o, i, j) { if (tuile(Math.floor(i * PAS / T), Math.floor(j * PAS / T)) === V.BUILD) RB[o] = 0; }); }
  function effacerRelief(s) { cases(s, function (o) { RH[o] = 0; RB[o] = 1e4; }); }
  var bilan = {};

  /* ---------- qualité : portée des détails et finesse des textures vues de biais ---------- */
  var PORTEE = [300, 850, 1500];
  function finesse(m) {
    var R = ctx.renderer, a = Math.min(aniso, [2, 4, 8][ctx.q.niveau]), ext = R.extensions.get('EXT_texture_filter_anisotropic'), gl = R.getContext();
    ['map', 'roughnessMap', 'emissiveMap'].forEach(function (n) { var t = m[n], g; if (!t || t.anisotropy === a) return; t.anisotropy = a; g = R.properties.get(t).__webglTexture; if (g && ext) { R.state.bindTexture(gl.TEXTURE_2D, g); gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, a); } });
  }
  function affiner() { if (NO) NO.qualite(ctx.q.niveau); for (var k in mats) if (mats[k]) finesse(mats[k]); }

  var partie = {
    bilan: bilan, qualite: affiner, secteurs: SEC,
    repos: function () { if (NO) NO.repos(); },
    manque: function (rayon) { return !SEC.prets(rayon); }, // le voisinage du joueur est-il encore en travaux ?
    rendus: function () { return proches.filter(function (o) { return o.loin < 0; }).length; }, // détails lointains dont la mémoire graphique est rendue
    liberer: function () { for (var k in mats) if (mats[k]) groupe.add(new THREE.Mesh(SANS, mats[k])); }, // matières sans maillage en ce moment : libérées avec le reste

    maj: function (v) {
      var n = ctx.nuit == null ? (v.lum ? v.lum.dark / 0.55 : 0) : ctx.nuit, h = v.st ? (v.st.clock / 60) % 24 : 21; U.nuit.value = n; U.hum.value = ctx.humide || 0; U.t.value = v.st ? v.t % 3600 : 0;
      U.part.value = n * (h > 17 ? 0.5 : h < 1.5 ? 0.36 : h < 5 ? 0.18 : 0.26); // les gens se couchent
      if (n > 0.04 !== nuitVue) { nuitVue = n > 0.04; halos.forEach(function (m) { m.visible = nuitVue; }); } SEC.maj(v.dt || 0);
      if (NO) { var ez = v.demo || v.film ? 1e9 : Math.max(ZN.x0 - v.x, v.x - ZN.x1, ZN.z0 - v.y, v.y - ZN.z1, 0); ctx.grade.x = 1 - Math.min(1, ez / 260); }
      var c = ctx.camera.position, r = PORTEE[ctx.q.niveau] * (v.demo ? 3 : 1), i, dx, dz, o, l;
      for (i = 0; i < proches.length; i++) {
        o = proches[i]; dx = Math.max(o.b.min.x - c.x, 0, c.x - o.b.max.x); dz = Math.max(o.b.min.z - c.z, 0, c.z - o.b.max.z); l = Math.sqrt(dx * dx + dz * dz) / (r * o.r); o.m.visible = l < 1;
        /* Détail coupé par la distance depuis plus de 4 s : sa mémoire est rendue à la carte graphique (three la renvoie s'il redevient visible). */
        if (l < 1.15) o.loin = 0; else if (o.loin >= 0 && (o.loin += v.dt || 0) > 4) { o.m.geometry.dispose(); o.loin = -1; }
      }
      if (mats.halo) mats.halo.opacity = n * 0.85;
      if (ctx.env && !ctx.scene.environment) for (var k in mats) if (mats[k] && mats[k].isMeshStandardMaterial && mats[k].envMap !== ctx.env) { mats[k].envMap = ctx.env; mats[k].needsUpdate = true; }
    }
  };

  /* ---------- déroulement ---------- */
  yield; yield* socle(); guirlandes(); yield* mailler(SOCLE); yield* esquisser();
  yield* SEC.construire(ctx.flux.proche); // le quartier du joueur d'abord : le jeu peut commencer
  yield { partie: partie };
  yield* SEC.construire(SEC.charge); // le reste de la ville, en jouant
  if (SEC.charge === Infinity && SEC.libere === Infinity) yield* tasser(); // tout est là pour de bon
  return partie;
};
