/* Grand Thune City 3D — partie « persos » : joueur, passants, police, gangs, coéquipiers, conducteurs visibles.
 * Chaque personne est un squelette de 18 os calculé ici sans allocation, puis écrit dans une texture (une ligne par personne).
 * Les pièces (tête, hauts, bas, coiffures, accessoires, armes) sont dessinées en une fois pour tout le monde :
 * la carte graphique plie les vêtements aux coudes et aux genoux et colorie chaque personne avec sa palette.
 * Repère d'un corps : regarde vers +X, haut +Y, main droite vers +Z, pieds à 0, sommet du crâne à 18.
 */
GTC3D.parties.persos = function (ctx) {
  'use strict';
  var THREE = ctx.THREE, scene = ctx.scene, V = ctx.V;
  var MAX = 110, NOS = 18, NTX = 68, NTY = 128, TRES_LOIN = 1700, PI = Math.PI;
  /* os */
  var BAS = 0, VEN = 1, POI = 2, COU = 3, TET = 4, BRG = 5, AVG = 6, MNG = 7, BRD = 8, AVD = 9, MND = 10, CUG = 11, TIG = 12, PIG = 13, CUD = 14, TID = 15, PID = 16, ARM = 17, RAC = 18;
  var REPOS = [0, 9.3, 0, 0, 10.5, 0, 0, 12.2, 0, -0.1, 14.7, 0, 0, 15.4, 0,
    0, 13.75, -1.78, 0, 10.95, -1.78, 0, 8.45, -1.78, 0, 13.75, 1.78, 0, 10.95, 1.78, 0, 8.45, 1.78,
    0, 9.1, -0.88, 0, 4.95, -0.88, 0, 0.95, -0.88, 0, 9.1, 0.88, 0, 4.95, 0.88, 0, 0.95, 0.88, 0, 0, 0];
  /* teintes : 0 à 9 = palette de la personne, 10 et plus = couleurs fixes (voir le programme de la carte graphique) */
  var LUN = 18, SAC = 19, GAR = 20; // teintes propres à la garde-robe : lunettes, sac, garniture
  var PEAU = 0, HAUT = 1, HAUT2 = 2, JEAN = 3, CHAUS = 4, SEMEL = 5, CHEV = 6, ACC = 7, IRIS = 8, OEIL = 9, BLANC = 10, NOIR = 11, METAL = 12, BOIS = 13, OR = 14, VERRE = 15, ECRAN = 16, ROUGE = 17;

  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function doux(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
  function mel(a, b, k) { return a + (b - a) * k; }

  /* ================= fabrique de géométries ================= */
  var DET = 1; // finesse du maillage : 1 en qualité haute, moins en moyenne et basse
  function Geo() { this.p = []; this.o = []; this.t = []; this.i = []; this.u = []; this.n = []; } // u : place dans l'image (-1 : couleur unie) ; n : normales fournies
  Geo.prototype.pt = function (x, y, z, b, c, w, s, o) { this.p.push(x, y, z); this.o.push(b, c == null ? b : c, w || 0); this.t.push(s, o == null ? 1 : o); this.u.push(-1, -1); return this.p.length / 3 - 1; };
  Geo.prototype.tri = function (a, b, c, inv) { if (inv) this.i.push(a, c, b); else this.i.push(a, b, c); };
  /* triangle tourné vers l'extérieur par rapport à un point intérieur */
  Geo.prototype.triExt = function (a, b, c, ox, oy, oz) {
    var p = this.p, ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2], ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az, vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
    this.tri(a, b, c, (uy * vz - uz * vy) * (ax - ox) + (uz * vx - ux * vz) * (ay - oy) + (ux * vy - uy * vx) * (az - oz) < 0);
  };
  Geo.prototype.fin = function () {
    var g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aOs', new THREE.Float32BufferAttribute(this.o, 3)); g.setAttribute('aTon', new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeVertexNormals();
    var N = g.attributes.normal.array, i; for (i in this.n) { var q = this.n[i]; N[i * 3] = q[0]; N[i * 3 + 1] = q[1]; N[i * 3 + 2] = q[2]; } return g;
  };
  function sup(v, e) { return e === 2 ? v : (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), 2 / e); }
  /* Tube lissé vertical. Anneau : y ; x, z (centre) ; f, r (demi-profondeur avant, arrière) ; l (demi-largeur) ; e (2 = ellipse, plus = carré) ;
   * b, c, w (os, second os, poids) ou poids(c, d) ; o (ombre) ; s (nouvelle teinte à partir d'ici) ; q (pente avant).
   * opt : bas, haut (bouchons), arc [t0, t1] (tube ouvert, bords repliés), rel(c, d, y) : modelé (multiplie le rayon). */
  function tube(g, ann, n, slot, opt) {
    opt = opt || {}; if (DET < 1) n = Math.max(opt.arc ? 3 : 5, Math.round(n * DET));
    var i, j, prev = null, cur, a, monte = ann[ann.length - 1].y >= ann[0].y, arc = opt.arc, m = arc ? n + 3 : n;
    function anneau(a, s) {
      var r = [];
      for (j = 0; j < m; j++) {
        var bord = arc && (j === 0 || j === m - 1), t = arc ? mel(arc[0], arc[1], borne((j - 1) / n, 0, 1)) : j / n * 2 * PI, k = bord ? 0.86 : 1;
        var c = sup(Math.cos(t), a.e || 2) * k, d = sup(Math.sin(t), a.e || 2) * k, b = a.b || 0, bb = a.c, w = a.w || 0;
        if (a.poids) { var q = a.poids(c, d); b = q[0]; bb = q[1]; w = q[2]; } if (opt.rel) { k = opt.rel(c, d, a.y); c *= k; d *= k; }
        r.push(g.pt((a.x || 0) + c * (c < 0 && a.r != null ? a.r : a.f), a.y + (a.q || 0) * c, (a.z || 0) + d * a.l, b, bb, w, s, a.o));
      }
      return r;
    }
    function bouchon(a, r, versHaut) {
      var k = g.pt(a.x || 0, a.y + (a.bosse || 0), a.z || 0, a.b || 0, a.c, a.w, slot, a.o);
      for (j = 0; j < m; j++) g.tri(k, r[(j + 1) % m], r[j], !versHaut);
    }
    for (i = 0; i < ann.length; i++) {
      a = ann[i]; cur = anneau(a, slot);
      if (i === 0 && opt.bas) bouchon(a, cur, !monte);
      if (prev) for (j = 0; j < (arc ? m - 1 : m); j++) { var k = (j + 1) % m; g.tri(prev[j], cur[j], prev[k], !monte); g.tri(prev[k], cur[j], cur[k], !monte); }
      if (a.s != null && a.s !== slot) { slot = a.s; cur = anneau(a, slot); }
      if (i === ann.length - 1 && opt.haut) bouchon(a, cur, monte);
      prev = cur;
    }
  }
  /* Tube couché le long de X. Anneau : x ; h (hauteur du centre) ; u, d (vers le haut, vers le bas) ; l ; z ; e ; b, c, w ; o ; s. */
  function tubeX(g, ann, n, slot, opt) {
    var t = new Geo(), k, p;
    tube(t, ann.map(function (a) { return { y: a.x, x: -a.h, z: a.z || 0, f: a.d, r: a.u, l: a.l, e: a.e, b: a.b, c: a.c, w: a.w, o: a.o, s: a.s, bosse: a.bosse }; }), n, slot, opt);
    var base = g.p.length / 3;
    for (k = 0; k < t.p.length; k += 3) { p = t.p; g.p.push(p[k + 1], -p[k], p[k + 2]); }
    g.o = g.o.concat(t.o); g.t = g.t.concat(t.t); g.u = g.u.concat(t.u); for (k = 0; k < t.i.length; k++) g.i.push(t.i[k] + base);
  }
  function bille(g, x, y, z, rx, ry, rz, n, m, b, slot, o) {
    var a = [], i; for (i = 1; i < m; i++) { var t = -PI / 2 + i / m * PI, c = Math.cos(t); a.push({ x: x, y: y + Math.sin(t) * ry, z: z, f: rx * c, l: rz * c, b: b, o: o, bosse: i === 1 ? -ry * (1 - Math.sin(PI / 2 - PI / m)) : i === m - 1 ? ry * (1 - Math.sin(PI / 2 - PI / m)) : 0 }); }
    tube(g, a, n, slot, { bas: 1, haut: 1 });
  }
  function boite(g, x, y, z, sx, sy, sz, b, slot, o, rz) {
    var F = [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, 1], [0, 0, 1, 1, 0, 0], [0, 0, -1, 1, 0, 0]], c = Math.cos(rz || 0), s = Math.sin(rz || 0);
    F.forEach(function (f) {
      var n = f.slice(0, 3), u = f.slice(3), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], id = [];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
        var px = (n[0] + u[0] * q[0] + v[0] * q[1]) * sx / 2, py = (n[1] + u[1] * q[0] + v[1] * q[1]) * sy / 2, pz = (n[2] + u[2] * q[0] + v[2] * q[1]) * sz / 2;
        id.push(g.pt(x + px * c - py * s, y + px * s + py * c, z + pz, b, b, 0, slot, o));
      });
      g.tri(id[0], id[1], id[2]); g.tri(id[0], id[2], id[3]);
    });
  }

  /* ---------- humains réalistes : blocs de maillage de modeles/humains.js (fabriqués par tools/gtc-humains.py) ----------
   * Par sommet : position, normale, place dans l'image, deux os et leur poids, teinte, ombre, barbe. Déjà à la pose de repos du jeu. */
  var HU = GTC3D.humains, OCTETS = HU.octets || (HU.octets = (function () { var b = atob(HU.donnees), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new DataView(u.buffer); })());
  function bloc(g, nom, f) { // f(sommet) : retouche facultative (position p, normale n, teinte s)
    var q = HU.pieces[nom], o = q[0], base = g.p.length / 3, D = OCTETS, i, v = { p: [0, 0, 0], n: [0, 0, 0], s: 0 };
    for (i = 0; i < q[1]; i++, o += 20) {
      v.p[0] = D.getInt16(o, true) / HU.ech; v.p[1] = D.getInt16(o + 2, true) / HU.ech; v.p[2] = D.getInt16(o + 4, true) / HU.ech;
      v.n[0] = D.getInt8(o + 6) / 127; v.n[1] = D.getInt8(o + 7) / 127; v.n[2] = D.getInt8(o + 8) / 127;
      var b0 = D.getUint8(o + 14), b1 = D.getUint8(o + 15), w = D.getUint8(o + 16) / 255, sl = D.getUint8(o + 17); v.s = sl;
      if (f) f(v); sl = v.s;
      g.pt(v.p[0], v.p[1], v.p[2], b0, w > 0 ? b1 : b0, w, sl === PEAU ? D.getInt8(o + 19) / 127 * 0.4 : sl, D.getUint8(o + 18) / 200);
      g.u[g.u.length - 2] = D.getUint16(o + 10, true) / 65535; g.u[g.u.length - 1] = D.getUint16(o + 12, true) / 65535; g.n[base + i] = [v.n[0], v.n[1], v.n[2]];
    }
    for (i = 0; i < q[3] * 3; i++) g.i.push(base + D.getUint16(q[2] + i * 2, true));
    return g;
  }
  /* Images : une seule fois par page. La chemise à fleurs est recopiée à part pour pouvoir se répéter. */
  var IMG = HU.img || (HU.img = (function () {
    var o = { atlas: new THREE.Texture(), fleurs: new THREE.Texture() }, im = new Image();
    im.onload = function () {
      var n = ctx.leger || ctx.q.niveau < 1 ? 1024 : 2048, c = document.createElement('canvas'), i = HU.cases.fleurs, t = im.width / 4, f = document.createElement('canvas');
      c.width = c.height = n; c.getContext('2d').drawImage(im, 0, 0, n, n); o.atlas.image = c; o.atlas.anisotropy = 4; o.atlas.needsUpdate = true;
      f.width = f.height = n / 4; f.getContext('2d').drawImage(im, i % 4 * t, Math.floor(i / 4) * t, t, t, 0, 0, n / 4, n / 4); o.fleurs.image = f; o.fleurs.wrapS = o.fleurs.wrapT = THREE.RepeatWrapping; o.fleurs.needsUpdate = true;
    };
    im.src = HU.atlas; return o;
  })());

  /* ---------- tête ---------- */
  var TX = 0.1, TY = 16.62;
  function crane(az, el, ep) { // point de la surface du crâne : az 0 = visage, el = hauteur
    var dx = Math.cos(el) * Math.cos(az), dy = Math.sin(el), dz = Math.cos(el) * Math.sin(az), t = Math.max(0, -dy), x, z;
    x = dx > 0 ? 1.06 * Math.pow(dx, 0.82) * (1 - 0.05 * t) : 1.17 * dx * (1 - 0.5 * t);
    z = 0.93 * dz * (1 - 0.3 * Math.pow(t, 1.4));
    if (dx > 0) { // orbites, arcade, pommettes, menton
      var ey = Math.exp(-(Math.pow((Math.abs(az) - 0.37) / 0.2, 2) + Math.pow((el - 0.06) / 0.14, 2))), ar = Math.exp(-Math.pow((el - 0.27) / 0.1, 2)) * Math.exp(-az * az * 1.6);
      var pm = Math.exp(-(Math.pow((Math.abs(az) - 0.62) / 0.28, 2) + Math.pow((el + 0.2) / 0.2, 2))), mt = Math.exp(-(az * az / 0.12 + Math.pow((el + 0.95) / 0.22, 2)));
      x += -0.09 * ey + 0.05 * ar + 0.04 * pm + 0.13 * mt;
    }
    ep = ep || 0; return [TX + x + dx * ep, TY + dy * 1.36 + dy * ep, z + dz * ep];
  }
  function pastille(g, az, el, hw, hh, n, slot, o, sort, bosse, bout) { // petite forme ovale posée sur le visage
    var P = crane(az, el, sort), A = crane(az + 0.05, el, sort), B = crane(az, el + 0.05, sort), T = [], U = [], i, l1 = 0, l2 = 0;
    for (i = 0; i < 3; i++) { T[i] = A[i] - P[i]; U[i] = B[i] - P[i]; l1 += T[i] * T[i]; l2 += U[i] * U[i]; }
    l1 = Math.sqrt(l1); l2 = Math.sqrt(l2); for (i = 0; i < 3; i++) { T[i] /= l1; U[i] /= l2; }
    var k = g.pt(P[0] + (bosse || 0), P[1], P[2], TET, TET, 0, slot, o), r = [];
    for (i = 0; i < n; i++) { var t = i / n * 2 * PI, c = Math.cos(t) * hw, s = Math.sin(t) * hh * (bout ? 1 - bout * Math.cos(t) * (az < 0 ? -1 : 1) : 1); r.push(g.pt(P[0] + T[0] * c + U[0] * s, P[1] + T[1] * c + U[1] * s, P[2] + T[2] * c + U[2] * s, TET, TET, 0, slot, o)); }
    for (i = 0; i < n; i++) g.triExt(k, r[i], r[(i + 1) % n], TX, TY, 0);
  }
  /* Têtes, mains et chaussures : voir corps.js. */
  var OUTILS = { tube: tube, tubeX: tubeX, bille: bille, boite: boite, crane: crane, TX: TX, TY: TY, detail: function () { return DET; }, OS: { BAS: BAS, VEN: VEN, POI: POI, COU: COU, TET: TET, BRG: BRG, AVG: AVG, MNG: MNG, BRD: BRD, AVD: AVD, MND: MND, CUG: CUG, TIG: TIG, PIG: PIG, CUD: CUD, TID: TID, PID: PID }, COL: { PEAU: PEAU, HAUT: HAUT, HAUT2: HAUT2, JEAN: JEAN, CHAUS: CHAUS, SEMEL: SEMEL, CHEV: CHEV, ACC: ACC, IRIS: IRIS, OEIL: OEIL, BLANC: BLANC, NOIR: NOIR, METAL: METAL, BOIS: BOIS, OR: OR, VERRE: VERRE, LUN: LUN, SAC: SAC, GAR: GAR } };
  var CORPS = GTC3D.corps, CO = CORPS.pieces(OUTILS), main = CO.main, chaussure = CO.chaussure;
  function g2(v, c, l) { v = (v - c) / l; return Math.exp(-v * v); }

  /* ---------- hauts ---------- */
  function modele(c, d, y) { // pectoraux, sillon du dos, omoplates, creux des reins ; ourlet qui ondule
    var b = Math.abs(d), r = c > 0 ? 0.035 * g2(b, 0.5, 0.3) * g2(y, 13.1, 0.6) - 0.028 * g2(d, 0, 0.14) * g2(y, 12.7, 1.1) : 0.045 * g2(b, 0.52, 0.26) * g2(y, 13.35, 0.65) - 0.07 * g2(d, 0, 0.17) * g2(y, 12.3, 1.6);
    return 1 + r + 0.022 * Math.sin(c * 5.1 + d * 3.7) * Math.sin(d * 6.3 + 1) * g2(y, 8.7, 0.9);
  }
  function buste(g, slot, k, opt) { // k : épaisseur du vêtement
    opt = opt || {};
    var A = [
      { y: 9.05, f: 1.2, r: 1.32, l: 1.63, b: BAS, o: 0.8 }, { y: 9.7, f: 1.14, r: 1.24, l: 1.58, b: BAS, c: VEN, w: 0.25, o: 0.92 }, { y: 10.7, f: 1.03, r: 0.98, l: 1.4, b: BAS, c: VEN, w: 0.65 },
      { y: 11.7, f: 1.1, r: 1.02, l: 1.52, b: VEN, c: POI, w: 0.35 }, { y: 12.7, x: 0.02, f: 1.24, r: 1.14, l: 1.72, b: VEN, c: POI, w: 0.85 }, { y: 13.35, x: 0.02, f: 1.22, r: 1.22, l: 1.86, b: POI },
      { y: 13.95, x: -0.04, f: 1.04, r: 1.16, l: 1.82, b: POI }, { y: 14.35, x: -0.09, f: 0.86, r: 1, l: 1.5, b: POI }, { y: 14.62, x: -0.12, f: 0.78, r: 0.88, l: 1.1, b: POI }, { y: 14.88, x: -0.14, f: 0.72, r: 0.76, l: 0.84, b: POI, o: 0.95 }, { y: 14.78, x: -0.14, f: 0.6, r: 0.64, l: 0.68, b: POI, o: 0.6 }];
    if (opt.y0) { A = A.filter(function (a) { return a.y >= opt.y0; }); }
    if (opt.y1) { A = A.filter(function (a) { return a.y <= opt.y1; }); }
    A.forEach(function (a, i) { a.e = a.y < 14.4 ? 2.45 : 2.1; a.f += k; a.r += k; a.l += k * (a.y > 13.8 ? 0.4 : 1); if (opt.ourlet && i === 0) a.y -= opt.ourlet; if (opt.o) a.o = (a.o || 1) * opt.o; if (opt.deco && opt.deco[i] != null) a.s = opt.deco[i]; });
    if (opt.bordBas) A.unshift({ y: A[0].y + 0.02, f: A[0].f - 0.16, r: A[0].r - 0.16, l: A[0].l - 0.16, e: 2.45, b: BAS, o: 0.45 });
    tube(g, A, opt.arc ? opt.n || 20 : Math.max(24, opt.n || 0), slot, { arc: opt.arc, rel: modele });
  }
  /* manche : 0 sans, 1 courte, 2 longue ; k épaisseur ; poignet : teinte du bord */
  function bras(g, s, manche, slot, k, poignet) {
    var B = s < 0 ? BRG : BRD, A = s < 0 ? AVG : AVD, z = s * 1.78, n = 9;
    var epaule = [{ y: 14.34, z: s * 1.3, f: 0.4, l: 0.34, bosse: 0.05 }, { y: 14.2, z: s * 1.5, f: 0.58, l: 0.48 }, { y: 13.85, z: s * 1.66, f: 0.67, l: 0.57 }, { y: 13.35, z: s * 1.75, f: 0.66, l: 0.57 }, { y: 12.7, z: z, x: 0.01, f: 0.61, l: 0.53 }];
    epaule.forEach(function (a) { a.b = B; a.f += k * 0.7; a.l += k * 0.7; if (!manche) { a.f -= 0.1; a.l -= 0.1; } });
    if (manche === 2) {
      tube(g, epaule.concat([{ y: 12.1, z: z, x: 0.01, f: 0.57 + k, l: 0.51 + k, b: B }, { y: 11.5, z: z, x: -0.02, f: 0.53 + k, l: 0.49 + k, b: B, c: A, w: 0.15 }, { y: 11.15, z: z, x: -0.05, f: 0.49 + k, r: 0.55 + k, l: 0.475 + k, b: B, c: A, w: 0.36 }, { y: 10.8, z: z, x: -0.05, f: 0.5 + k, r: 0.55 + k, l: 0.48 + k, b: B, c: A, w: 0.62, o: 0.96 }, { y: 10.35, z: z, x: -0.02, f: 0.52 + k, l: 0.49 + k, b: B, c: A, w: 0.88 },
        { y: 9.75, z: z, f: 0.46 + k, l: 0.42 + k, b: A }, { y: 9.2, z: z, f: 0.4 + k, l: 0.36 + k, b: A }, { y: 8.95, z: z, f: 0.4 + k * 1.2, l: 0.36 + k * 1.2, b: A, s: poignet }, { y: 8.62, z: z, f: 0.35 + k, l: 0.31 + k, b: A, c: s < 0 ? MNG : MND, w: 0.3, o: 0.95 }, { y: 8.7, z: z, f: 0.26, l: 0.23, b: A, o: 0.4 }]), 14, slot, { bas: 1 });
    } else {
      if (manche) tube(g, epaule.concat([{ y: 12.2, z: z, x: 0.01, f: 0.585 + k * 0.7, l: 0.525 + k * 0.7, b: B }, { y: 11.8, z: z, x: 0.01, f: 0.575 + k * 0.7, l: 0.52 + k * 0.7, b: B, s: poignet }, { y: 11.62, z: z, x: 0.01, f: 0.575 + k * 0.7, l: 0.525 + k * 0.7, b: B, o: 0.92 }, { y: 11.75, z: z, f: 0.5, l: 0.46, b: B, o: 0.4 }]), 14, slot, { bas: 1, rel: function (c, d, y) { return 1 + 0.03 * Math.sin(c * 4 + d * 5) * g2(y, 11.6, 0.5); } });
      else tube(g, epaule, 13, PEAU, { bas: 1 });
      /* bras nu : biceps, coude, muscle de l'avant-bras vers l'extérieur, poignet plat */
      tube(g, [{ y: 12.75, z: z, f: 0.5, l: 0.45, b: B, o: manche ? 0.7 : 1 }, { y: 12.1, z: z, x: 0.03, f: 0.49, r: 0.47, l: 0.43, b: B }, { y: 11.45, z: z, f: 0.43, r: 0.43, l: 0.38, b: B, c: A, w: 0.15 }, { y: 11, z: z, x: -0.03, f: 0.38, r: 0.43, l: 0.37, b: B, c: A, w: 0.48, o: 0.95 }, { y: 10.5, z: z + s * 0.015, x: 0.01, f: 0.42, r: 0.42, l: 0.4, b: B, c: A, w: 0.82 }, { y: 9.95, z: z + s * 0.02, x: 0.02, f: 0.4, r: 0.36, l: 0.36, b: A }, { y: 9.4, z: z, x: 0.01, f: 0.33, r: 0.31, l: 0.29, b: A }, { y: 8.9, z: z, f: 0.285, l: 0.245, b: A }], 12, PEAU);
    }
    main(g, s);
  }
  function col(g, slot, h, ouvert, k) { k = k || 0; // ouvert : col de chemise, deux pans rabattus en pointe ; sinon col droit
    if (!ouvert) { tube(g, [{ y: 14.5, x: -0.14, f: 0.86, r: 0.84, l: 1, b: POI }, { y: 14.95 + h * 0.4, x: -0.15, f: 0.78, r: 0.8, l: 0.84, b: POI, c: COU, w: 0.2 }, { y: 15 + h, x: -0.14, f: 0.78, r: 0.78, l: 0.8, b: POI, c: COU, w: 0.35, q: -0.12 }, { y: 14.9 + h * 0.5, x: -0.14, f: 0.68, r: 0.66, l: 0.7, b: POI, c: COU, w: 0.3, o: 0.55 }], 16, slot); return; }
    var y = 15.02 + h * 0.6; tube(g, [{ y: 14.62, x: -0.13, f: 0.7, r: 0.7, l: 0.74, b: POI, o: 0.45 }, { y: y - 0.04, x: -0.15, f: 0.69, r: 0.7, l: 0.71, b: POI, c: COU, w: 0.25, q: -0.16, o: 0.7 }, { y: y, x: -0.15, f: 0.76, r: 0.76, l: 0.77, b: POI, c: COU, w: 0.25, q: -0.17, o: 1.04 }, { y: y - 0.2, x: -0.14, f: 0.9 + k * 0.6, r: 0.84 + k * 0.6, l: 0.9 + k * 0.6, b: POI, c: COU, w: 0.08, q: -0.24 }, { y: 14.62 - h * 0.2, x: -0.12, f: 1.08 + k, r: 0.98 + k, l: 1.1 + k, b: POI, q: -0.32 }, { y: 14.6 - h * 0.2, x: -0.12, f: 1 + k, r: 0.92 + k, l: 1.02 + k, b: POI, q: -0.3, o: 0.5 }], 20, slot, { arc: [0.4, 2 * PI - 0.4] });
  }
  function deuxBras(g, m, s, k, p) { bras(g, -1, m, s, k, p); bras(g, 1, m, s, k, p); }
  function ceinture(g, slot, y, k) { k *= 0.72; tube(g, [{ y: y - 0.21, f: 1.06 + k, r: 1.1 + k, l: 1.46 + k, e: 2.45, b: BAS, c: VEN, w: 0.35, o: 0.8 }, { y: y - 0.19, f: 1.13 + k, r: 1.17 + k, l: 1.53 + k, e: 2.45, b: BAS, c: VEN, w: 0.35 }, { y: y + 0.19, f: 1.1 + k, r: 1.1 + k, l: 1.48 + k, e: 2.45, b: BAS, c: VEN, w: 0.45 }, { y: y + 0.22, f: 1, r: 1, l: 1.38, e: 2.45, b: BAS, c: VEN, w: 0.45, o: 0.7 }], 22, slot); }

  /* Les hauts partent des vêtements ajustés ; les accessoires cousus (ceinture, insignes, gilet) sont ajoutés par-dessus. */
  var TEINTE2 = function (de, vers) { return function (v) { if (v.s === de) v.s = vers; }; };
  function faireRobe(x) {
    var g = new Geo(); bloc(g, 'debardeur' + x);
    tube(g, [{ y: 10.72, f: 1.07, r: 1.02, l: 1.3, e: 2.3, b: BAS, c: VEN, w: 0.6, o: 0.9 }, { y: 9.9, f: 1.2, r: 1.28, l: 1.55, e: 2.3, b: BAS, c: VEN, w: 0.2 }, { y: 8.9, f: 1.32, r: 1.46, l: 1.74, b: BAS }, { y: 7.6, f: 1.48, r: 1.62, l: 1.88, poids: function (c, d) { var q = jupe(c, d); return q[0] === BAS ? [BAS, q[1], 0.78] : [BAS, d < 0 ? CUG : CUD, 0.55]; } },
      { y: 6.6, f: 1.6, r: 1.7, l: 1.94, poids: jupe, o: 0.95 }, { y: 5.75, f: 1.66, r: 1.76, l: 2.0, poids: jupe, o: 0.9 }, { y: 5.6, f: 1.68, r: 1.78, l: 2.02, poids: jupe, o: 0.9 }, { y: 5.75, f: 1.5, r: 1.58, l: 1.82, poids: jupe, o: 0.35 }], 36, HAUT, { rel: function (c, d, y) { var k = borne((10.4 - y) / 4, 0, 1), a = Math.atan2(d, c); return 1 + k * (0.045 * Math.sin(a * 9 + Math.sin(a * 3) * 2) + 0.012 * Math.sin(a * 17 + y)); } });
    ceinture(g, HAUT2, 10.75, -0.08); return g;
  }
  function uniforme(x) {
    var g = new Geo(); bloc(g, 'chemise' + x); ceinture(g, NOIR, 10.05, 0.02);
    boite(g, 1.14, 13.3, -0.8, 0.1, 0.38, 0.32, POI, OR); boite(g, 0.82, 13.55, 1.05, 0.36, 0.62, 0.36, POI, NOIR); boite(g, 0.78, 14.05, 1.16, 0.07, 0.65, 0.07, POI, NOIR);
    [-1, 1].forEach(function (s) { boite(g, -0.05, 14.3, s * 1.3, 0.5, 0.12, 0.66, POI, HAUT2, 0.9); boite(g, 0.1, 10, s * 1.55, 0.8, 0.75, 0.3, BAS, NOIR, 1.4); });
    boite(g, 1.02, 9.95, 0.62, 0.28, 0.55, 0.48, BAS, NOIR, 1.4); boite(g, -1.12, 9.95, 0, 0.28, 0.5, 0.9, BAS, NOIR, 1.4);
    return g;
  }
  function gilet(x) { // brigade : manches longues, gilet épais, poches, bande arrière
    var g = new Geo(); bloc(g, 'manches' + x); ceinture(g, NOIR, 10.05, 0.12);
    tube(g, [{ y: 10.55, f: 0.95, r: 0.95, l: 1.3, e: 2.7, b: VEN, o: 0.5 }, { y: 10.5, f: 1.25, r: 1.2, l: 1.56, e: 2.7, b: VEN, o: 0.8 }, { y: 11.7, f: 1.3, r: 1.24, l: 1.62, e: 2.7, b: VEN, c: POI, w: 0.4 }, { y: 13, f: 1.4, r: 1.34, l: 1.72, e: 2.7, b: VEN, c: POI, w: 0.9 }, { y: 13.9, x: -0.03, f: 1.2, r: 1.26, l: 1.55, e: 2.7, b: POI }, { y: 14.6, x: -0.1, f: 0.84, r: 0.94, l: 1.1, e: 2.4, b: POI }, { y: 14.55, x: -0.1, f: 0.62, r: 0.66, l: 0.76, b: POI, o: 0.5 }], 18, ACC);
    [-0.85, 0, 0.85].forEach(function (z) { boite(g, 1.38, 11.25, z, 0.36, 0.95, 0.66, VEN, ACC, 1.35); });
    boite(g, -1.34, 13.2, 0, 0.12, 0.46, 2, POI, HAUT2); boite(g, 1.38, 13.3, 0, 0.12, 0.38, 1.7, POI, HAUT2); boite(g, 1.12, 13.9, 0.95, 0.36, 0.7, 0.36, POI, NOIR, 1.5);
    [-1, 1].forEach(function (s) { bille(g, 0, 13.75, s * 1.82, 0.74, 0.7, 0.62, 10, 7, s < 0 ? BRG : BRD, ACC, 1.15); boite(g, 0.1, 9.85, s * 1.62, 0.9, 1, 0.36, BAS, NOIR, 1.5); });
    return g;
  }
  var HAUTS = { // nom -> construction ; x : '' (homme) ou 'F' (femme) ; b : '' ou '~' (au loin)
    tshirt: function (x, b) { return bloc(new Geo(), 'tshirt' + x + b); },
    chemise: function (x, b) { return bloc(new Geo(), 'chemise' + x + b); },
    veste: function (x, b) { return bloc(new Geo(), 'veste' + x + b); },
    debardeur: function (x, b) { return bloc(new Geo(), 'debardeur' + x + b); },
    robe: function (x) { return faireRobe(x); }, uniforme: function (x) { return uniforme(x); }, gilet: function (x) { return gilet(x); }
  };
  function faireHaut(nom, x, b) { return function () { return HAUTS[nom](x, b).fin(); }; }
  function hum(nom) { return function () { return bloc(new Geo(), nom).fin(); }; }
  function jupe(c, d) { return Math.abs(d) < 0.3 ? [CUG, CUD, 0.5] : [BAS, d < 0 ? CUG : CUD, 0.96]; }

  /* ---------- bas ---------- */
  function hanche(p) { return function (s) { return function (c, d) { return [BAS, s < 0 ? CUG : CUD, borne(p + c * 0.12 + d * s * 0.05, 0, 1)]; }; }; }
  function jambes(g, court, style) { // style : 0 basket, 1 chaussure de cuir
    tube(g, [{ y: 10.6, f: 0.98, r: 0.95, l: 1.36, e: 2.4, b: BAS, c: VEN, w: 0.5 }, { y: 10.1, f: 1.04, r: 1.07, l: 1.49, e: 2.4, b: BAS, c: VEN, w: 0.2 }, { y: 9.5, f: 1.05, r: 1.24, l: 1.58, e: 2.4, b: BAS }, { y: 8.95, f: 0.93, r: 1.26, l: 1.5, e: 2.4, b: BAS }, { y: 8.45, x: -0.06, f: 0.64, r: 1.08, l: 1.05, e: 2.2, b: BAS }, { y: 8.0, x: -0.1, f: 0.4, r: 0.82, l: 0.46, e: 2, b: BAS }, { y: 8.0, x: -0.1, f: 0.4, r: 0.86, l: 0.5, e: 2, b: BAS, o: 0.95, bosse: -0.12 }], 20, JEAN, { haut: 1, rel: function (c, d, y) { return 1 - 0.05 * (c < 0 ? g2(d, 0, 0.2) * g2(y, 8.8, 0.8) : g2(d, 0, 0.16) * g2(y, 8.4, 0.6)) + 0.02 * g2(d, 0, 0.1) * (c > 0 ? g2(y, 9.4, 0.5) : 0); } }); // dernier anneau doublé : le dessous n'assombrit plus l'entrejambe
    [-1, 1].forEach(function (s) {
      var C = s < 0 ? CUG : CUD, T = s < 0 ? TIG : TID, z = s * 0.88, P = s < 0 ? PIG : PID, h = hanche(0.3)(s), h2 = hanche(0.72)(s);
      var haut = [{ y: 9.3, z: s * 0.8, f: 0.95, r: 1.14, l: 0.76, poids: h, o: 0.95 }, { y: 8.4, z: s * 0.84, f: 0.96, r: 1.08, l: 0.77, poids: h2, o: 0.95 }, { y: 7.5, z: z, x: 0.02, f: 0.91, r: 0.91, l: 0.75, b: C }];
      if (court) {
        tube(g, haut.concat([{ y: 6.6, z: z, x: 0.02, f: 0.88, r: 0.88, l: 0.77, b: C }, { y: 5.9, z: z, x: 0.01, f: 0.88, r: 0.88, l: 0.79, b: C, c: T, w: 0.05 }, { y: 5.68, z: z, f: 0.885, r: 0.885, l: 0.8, b: C, c: T, w: 0.08 }, { y: 5.85, z: z, f: 0.7, l: 0.64, b: C, o: 0.35 }]), 14, JEAN, { rel: function (c, d, y) { return 1 + 0.03 * Math.sin(c * 4.5 + d * 4) * g2(y, 5.7, 0.7); } });
        tube(g, [{ y: 6.4, z: z, x: 0.03, f: 0.67, l: 0.6, b: C, o: 0.75 }, { y: 5.6, z: z, x: 0.04, f: 0.56, r: 0.56, l: 0.52, b: C, c: T, w: 0.13 }, { y: 5.15, z: z, x: 0.07, f: 0.53, r: 0.47, l: 0.49, b: C, c: T, w: 0.38 }, { y: 4.75, z: z, x: 0.07, f: 0.5, r: 0.48, l: 0.48, b: C, c: T, w: 0.62, o: 0.96 }, { y: 4.3, z: z, x: 0.01, f: 0.47, r: 0.56, l: 0.47, b: C, c: T, w: 0.9 }, { y: 3.5, z: z + s * 0.02, x: -0.06, f: 0.44, r: 0.63, l: 0.49, b: T }, { y: 2.8, z: z, x: -0.05, f: 0.38, r: 0.52, l: 0.42, b: T }, { y: 2.05, z: z, x: -0.03, f: 0.31, r: 0.38, l: 0.33, b: T, s: SEMEL }, { y: 1.98, z: z, x: -0.03, f: 0.35, r: 0.41, l: 0.36, b: T }, { y: 1.45, z: z, x: -0.05, f: 0.33, r: 0.4, l: 0.32, b: T, c: P, w: 0.3 }, { y: 1.05, z: z, x: -0.08, f: 0.36, r: 0.42, l: 0.32, b: T, c: P, w: 0.55, o: 0.9 }], 13, PEAU);
      } else tube(g, haut.concat([{ y: 6.7, z: z, x: 0.03, f: 0.81, r: 0.79, l: 0.7, b: C }, { y: 5.9, z: z, x: 0.05, f: 0.72, r: 0.69, l: 0.64, b: C, c: T, w: 0.08 }, { y: 5.3, z: z, x: 0.07, f: 0.67, r: 0.6, l: 0.6, b: C, c: T, w: 0.3 }, { y: 4.7, z: z, x: 0.06, f: 0.63, r: 0.61, l: 0.58, b: C, c: T, w: 0.65, o: 0.97 }, { y: 4.1, z: z, x: 0, f: 0.59, r: 0.66, l: 0.57, b: C, c: T, w: 0.95 },
        { y: 3.3, z: z, x: -0.04, f: 0.56, r: 0.68, l: 0.565, b: T }, { y: 2.5, z: z, x: -0.03, f: 0.53, r: 0.6, l: 0.53, b: T }, { y: 1.95, z: z, x: 0, f: 0.54, r: 0.58, l: 0.525, b: T }, { y: 1.62, z: z, x: 0.03, f: 0.6, r: 0.57, l: 0.55, b: T, c: P, w: 0.05, o: 0.97 }, { y: 1.38, z: z, x: 0.02, f: 0.56, r: 0.6, l: 0.53, b: T, c: P, w: 0.12, o: 0.9 }, { y: 1.08, z: z, x: 0.06, f: 0.66, r: 0.6, l: 0.56, b: T, c: P, w: 0.3 }, { y: 0.82, z: z, x: 0.07, f: 0.66, r: 0.63, l: 0.57, b: T, c: P, w: 0.5, o: 0.88 }, { y: 1.0, z: z, f: 0.42, l: 0.4, b: T, o: 0.4 }]), 15, JEAN, { rel: function (c, d, y) { return 1 + (0.045 * Math.sin(d * 5 * s + y * 6) + 0.03 * Math.sin(c * 6 + y * 4)) * g2(y, 1.35, 0.5) + 0.03 * Math.sin(c * 3 + d * 6 + y * 5) * g2(y, 4.8, 0.7); } });
      chaussure(g, s, style);
    });
  }
  /* ---------- coiffures et couvre-chefs ---------- */
  var RACINE = [[0, 0.66], [0.55, 0.6], [0.95, 0.42], [1.3, 0.3], [1.55, 0.2], [1.85, -0.2], [2.3, -0.5], [PI, -0.62]];
  function limite(T, az) { az = Math.abs(az > PI ? az - 2 * PI : az); for (var i = 1; i < T.length; i++) if (az <= T[i][0] + 1e-6) return mel(T[i - 1][1], T[i][1], doux((az - T[i - 1][0]) / (T[i][0] - T[i - 1][0]))); return T[T.length - 1][1]; }
  /* Coque posée sur le crâne : épaisseur ep(az, el), bord selon la table T. */
  function calotte(g, T, ep0, slot, n, m, o) {
    var marge = DET < 1 ? 0.05 : 0.02, ep = function (az, el) { return ep0(az, el) + marge; }; // le crâne ne doit pas percer entre deux facettes
    n = Math.round((n || 18) * (DET < 1 ? 1.1 : 1.5)); m = Math.max(5, Math.round((m || 6) * (DET < 1 ? 1 : 1.3))); var i, j, prev = null, moy = 0; for (j = 0; j < 8; j++) moy += ep(j / 8 * 2 * PI, 1.35) / 8; var q = crane(0, PI / 2, moy), som = g.pt(q[0], q[1], q[2], TET, TET, 0, slot, o), r;
    for (i = 1; i <= m + 1; i++) {
      r = [];
      for (j = 0; j < n; j++) {
        var az = j / n * 2 * PI, li = limite(T, az), u = Math.min(1, i / m), el = mel(PI / 2, li, Math.pow(u, 0.9)), e = i > m ? -0.04 : mel(mel(moy, ep(az, el), doux((PI / 2 - el) / 0.75)), Math.min(0.06 + marge, ep(az, el)), Math.pow(u, 5));
        q = crane(az, i > m ? el + 0.03 : el, e); r.push(g.pt(q[0], q[1], q[2], TET, TET, 0, slot, (o || 1) * (i >= m ? 0.8 : 1)));
      }
      if (!prev) for (j = 0; j < n; j++) g.tri(som, r[(j + 1) % n], r[j]);
      else for (j = 0; j < n; j++) { var k = (j + 1) % n; g.tri(prev[j], prev[k], r[j]); g.tri(prev[k], r[k], r[j]); }
      prev = r;
    }
  }
  function cst(v) { return function () { return v; }; }
  function boucle(az, el, k) { return Math.abs(Math.sin(az * k + 1.7 * Math.sin(el * 5.3)) * Math.cos(el * k * 0.9 + 1.3 * Math.sin(az * 4))); } // relief de boucles serrées
  function nuque(g) { calotte(g, [[0, 0.75], [1.2, 0.5], [1.5, 0.12], [1.85, -0.2], [2.3, -0.48], [PI, -0.58]], cst(0.1), CHEV, 14, 4); } // cheveux visibles sous un chapeau
  /* mèche épaisse suivant une liste de points [x, y, z, rayon, os, os2, poids] */
  function meche(g, P, n, slot, plat, o) { tube(g, P.map(function (p, i) { return { x: p[0], y: p[1], z: p[2], f: p[3] * (plat || 1), l: p[3], b: p[4] == null ? TET : p[4], c: p[5], w: p[6], o: (o || 1) * (i % 2 ? 0.92 : 1), bosse: i ? -p[3] * 0.5 : p[3] * 0.4 }; }), n, slot, { bas: 1, haut: 1 }); }
  var COIFFES = {
    chignonB: function (g) { bille(g, -1.12, 17.5, 0, 0.5, 0.48, 0.52, 10, 8, TET, CHEV, 0.8); tube(g, [{ x: -0.82, y: 17.2, f: 0.42, l: 0.42, b: TET }, { x: -0.86, y: 17.4, f: 0.44, l: 0.44, b: TET }], 8, ACC); },
    casquette: function (g) {
      nuque(g); calotte(g, [[0, 0.42], [1.2, 0.42], [1.8, 0.34], [PI, 0.12]], function (az, el) { return 0.17 + 0.1 * Math.sin(el); }, ACC, 18, 5);
      tube(g, [{ y: 17.2, x: 0.62, f: 1.28, r: 0.3, l: 0.92, e: 2.5, b: TET, q: -0.1, o: 0.6 }, { y: 17.3, x: 0.62, f: 1.36, r: 0.3, l: 0.98, e: 2.5, b: TET, q: -0.1 }], 12, ACC, { bas: 1, haut: 1 }); bille(g, 0.05, 18.28, 0, 0.12, 0.08, 0.12, 6, 4, TET, HAUT2, 1);
    },
    chapeau: function (g) { // paille à large bord
      nuque(g); tube(g, [{ y: 17, x: 0, f: 0.9, l: 0.85, b: TET, o: 0.5 }, { y: 17.12, x: 0, f: 2.05, r: 2, l: 1.9, b: TET, q: -0.12, o: 0.6 }, { y: 17.2, x: 0, f: 2.07, r: 2.02, l: 1.92, b: TET, q: -0.12 }, { y: 17.24, x: 0, f: 1.24, r: 1.3, l: 1.1, b: TET, s: HAUT2 }, { y: 17.62, x: 0, f: 1.18, r: 1.25, l: 1.05, b: TET, s: ACC }, { y: 18.3, x: 0, f: 1.02, r: 1.08, l: 0.88, b: TET }, { y: 18.52, x: 0, f: 0.7, r: 0.76, l: 0.58, b: TET, bosse: -0.1 }], 16, ACC, { haut: 1 });
    },
    bandana: function (g) {
      nuque(g); calotte(g, [[0, 0.44], [1, 0.4], [1.6, 0.26], [2.3, 0.05], [PI, -0.08]], function (az, el) { return 0.13 + 0.05 * Math.sin(el) + 0.02 * Math.sin(az * 11); }, ACC, 18, 5);
      bille(g, -1.24, 16.45, 0, 0.2, 0.22, 0.26, 6, 5, TET, ACC, 0.9); [-1, 1].forEach(function (s) { meche(g, [[-1.28, 16.4, s * 0.1, 0.12], [-1.5, 15.8, s * 0.3, 0.24], [-1.52, 15.1, s * 0.42, 0.18]], 5, ACC, 0.35); });
    },
    kepi: function (g) { // casquette plate de la garde lagunaire
      nuque(g); tube(g, [{ y: 17.02, x: 0.05, f: 1.18, r: 1.24, l: 1.06, b: TET, o: 0.8 }, { y: 17.1, x: 0.05, f: 1.24, r: 1.28, l: 1.1, b: TET, s: HAUT2 }, { y: 17.5, x: 0.05, f: 1.26, r: 1.3, l: 1.12, b: TET, s: ACC }, { y: 18.02, x: 0.12, f: 1.62, r: 1.46, l: 1.48, b: TET, q: 0.16 }, { y: 18.2, x: 0.12, f: 1.5, r: 1.36, l: 1.36, b: TET, q: 0.16, bosse: 0.1 }], 16, ACC, { haut: 1 });
      tube(g, [{ y: 17.02, x: 0.72, f: 1.02, r: 0.3, l: 0.9, e: 2.4, b: TET, q: -0.2, o: 1 }, { y: 17.12, x: 0.72, f: 1.06, r: 0.3, l: 0.94, e: 2.4, b: TET, q: -0.2, o: 1.6 }], 12, NOIR, { bas: 1, haut: 1 }); boite(g, 1.42, 17.62, 0, 0.1, 0.4, 0.36, TET, OR);
    },
    casque: function (g) {
      calotte(g, [[0, 0.34], [0.8, 0.3], [1.15, 0.05], [1.4, -0.45], [1.9, -0.5], [PI, -0.62]], function (az, el) { return 0.36 + 0.05 * Math.sin(el); }, ACC, 20, 7);
      tube(g, [{ y: 16.05, x: 0.28, f: 1.2, r: 0.6, l: 1.1, b: TET, o: 0.7 }, { y: 16.6, x: 0.25, f: 1.38, r: 0.6, l: 1.24, b: TET }, { y: 17.25, x: 0.2, f: 1.32, r: 0.6, l: 1.22, b: TET }], 10, VERRE, { arc: [-1.3, 1.3] });
      boite(g, 0.2, 18.2, 0, 1.5, 0.22, 0.4, TET, HAUT2, 0.8); [-1, 1].forEach(function (s) { boite(g, 0, 16.7, s * 1.36, 0.7, 0.9, 0.24, TET, NOIR, 1.6); });
    },
    bonnet: function (g) { nuque(g); calotte(g, [[0, 0.42], [1.2, 0.34], [1.6, 0.22], [2.3, 0], [PI, -0.12]], function (az, el) { return 0.22 + 0.16 * Math.sin(el) + 0.02 * Math.sin(az * 12) + (el < 0.62 - Math.abs(az > PI ? az - 2 * PI : az) * 0.13 ? 0.07 : 0); }, ACC, 24, 6); },
    capuche: function (g) { calotte(g, [[0, 0.7], [0.5, 0.52], [0.85, 0.1], [1.05, -0.4], [1.3, -0.85], [PI, -0.95]], function (az, el) { return 0.42 + 0.16 * Math.max(0, -Math.cos(az)) + 0.05 * Math.sin(el); }, HAUT, 20, 8); tube(g, [{ y: 15.3, x: -0.35, f: 0.9, r: 0.95, l: 1.05, b: TET, c: POI, w: 0.5 }, { y: 14.7, x: -0.35, f: 1.05, r: 1.05, l: 1.35, b: POI, o: 0.9 }, { y: 14.3, x: -0.3, f: 0.9, r: 1, l: 1.4, b: POI, o: 0.8 }], 12, HAUT); },
    turban: function (g) { calotte(g, [[0, 0.4], [1, 0.3], [1.6, 0.12], [2.3, -0.1], [PI, -0.2]], function (az, el) { return 0.38 + 0.3 * Math.sin(Math.max(0, el)) + 0.07 * Math.sin(el * 16 + az * 1.5); }, ACC, 20, 9); bille(g, 0.75, 18.1, 0, 0.5, 0.42, 0.55, 8, 6, TET, HAUT2, 1); [-1, 1].forEach(function (s) { bille(g, 0.02, 15.95, s * 1.06, 0.12, 0.2, 0.12, 6, 5, TET, OR, 1); }); },
    chantier: function (g) { // casque de chantier doré, visière courte et nervure
      nuque(g); calotte(g, [[0, 0.36], [1.2, 0.34], [1.8, 0.28], [PI, 0.14]], function (az, el) { return 0.34 + 0.12 * Math.sin(el); }, ACC, 18, 6);
      tube(g, [{ y: 17, x: 0.05, f: 1.75, r: 1.5, l: 1.42, e: 2.2, b: TET, q: -0.06, o: 0.6 }, { y: 17.14, x: 0.05, f: 1.78, r: 1.52, l: 1.44, e: 2.2, b: TET, q: -0.06 }, { y: 17.3, x: 0.05, f: 1.3, r: 1.42, l: 1.2, b: TET }], 16, ACC, { bas: 1 }); boite(g, 0.05, 18.35, 0, 1.7, 0.36, 0.34, TET, ACC, 1.2); boite(g, 1.32, 17.6, 0, 0.16, 0.5, 0.55, TET, HAUT2);
    },
    hautdeforme: function (g) { nuque(g); tube(g, [{ y: 17.1, x: 0, f: 0.9, l: 0.85, b: TET, o: 0.6 }, { y: 17.12, x: 0, f: 1.85, r: 1.85, l: 1.6, b: TET, o: 0.8 }, { y: 17.24, x: 0, f: 1.88, r: 1.88, l: 1.62, b: TET }, { y: 17.26, x: 0, f: 1.22, r: 1.27, l: 1.08, b: TET, s: OR }, { y: 17.7, x: 0, f: 1.2, r: 1.25, l: 1.06, b: TET, s: ACC }, { y: 19.5, x: 0, f: 1.3, r: 1.34, l: 1.16, b: TET, bosse: 0.04 }], 16, ACC, { haut: 1 }); }
  };

  /* ---------- accessoires ---------- */
  var OBJETS = {
    lunettes: function (g) {
      [-1, 1].forEach(function (s) {
        var P = [], c = crane(s * 0.4, 0.04, 0.2), k = g.pt(c[0] + 0.04, c[1], c[2], TET, TET, 0, VERRE, 1), i;
        for (i = 0; i < 8; i++) { var t = i / 8 * 2 * PI + PI / 8, q = crane(s * 0.4 + sup(Math.cos(t), 3) * 0.3, 0.03 + sup(Math.sin(t), 3) * 0.15, 0.17); P.push(g.pt(q[0], q[1], q[2], TET, TET, 0, VERRE, 1)); }
        for (i = 0; i < 8; i++) g.triExt(k, P[i], P[(i + 1) % 8], TX - 3, TY, 0);
        boite(g, 0.42, TY + 0.1, s * 0.98, 1.05, 0.1, 0.06, TET, NOIR, 1.5);
      });
      boite(g, 1.24, TY + 0.12, 0, 0.08, 0.08, 0.42, TET, NOIR, 1.5);
    },
    sacdos: function (g) {
      tube(g, [{ y: 10.6, x: -1.75, f: 0.62, r: 0.62, l: 1.02, e: 3, b: POI, o: 0.8 }, { y: 10.75, x: -1.8, f: 0.75, r: 0.78, l: 1.18, e: 3, b: POI }, { y: 12.6, x: -1.85, f: 0.76, r: 0.8, l: 1.22, e: 3, b: POI }, { y: 13.8, x: -1.7, f: 0.6, r: 0.66, l: 1.08, e: 2.6, b: POI }, { y: 14.25, x: -1.55, f: 0.36, r: 0.4, l: 0.8, e: 2.4, b: POI, bosse: 0.08 }], 12, ACC, { bas: 1, haut: 1 });
      boite(g, -2.66, 11.5, 0, 0.32, 1.15, 1.6, POI, ACC, 1.25); boite(g, -2.84, 11.98, 0, 0.06, 0.1, 1.4, POI, METAL);
      [-1, 1].forEach(function (s) { meche(g, [[-1.2, 14.4, s * 1.02, 0.2, POI], [-0.1, 14.82, s * 1.06, 0.2, POI], [0.98, 14.05, s * 1.08, 0.2, POI], [1.36, 13, s * 1.1, 0.2, POI], [0.9, 11.6, s * 1.5, 0.18, POI], [-0.6, 11.1, s * 1.62, 0.16, POI]], 5, ACC, 0.5, 0.75); });
    },
    sacoche: function (g) { // bandoulière en travers du torse
      var P = [], i, n = 18, r = 0.2; for (i = 0; i <= n; i++) { var t = i / n * 2 * PI, c = Math.cos(t), d = Math.sin(t), y = 12.15 - d * 2.35, l = y > 13.6 ? 1.35 : 1.72, k = y > 14 ? 1.08 : 1.4; P.push([c * k - 0.05, y, d * l * -1, 0]); }
      var prev = null; P.forEach(function (p) { var o = p[1] > 11 ? POI : BAS, w = [g.pt(p[0], p[1] - r, p[2], o, BAS, 0, ACC, 0.8), g.pt(p[0] * 1.06, p[1] + r, p[2] * 1.03, o, BAS, 0, ACC, 0.9)]; if (prev) { g.triExt(prev[0], prev[1], w[0], 0, p[1], 0); g.triExt(prev[1], w[1], w[0], 0, p[1], 0); } prev = w; });
      tube(g, [{ y: 8.5, x: -0.1, z: 2.02, f: 0.95, l: 0.3, e: 3, b: BAS, o: 0.8 }, { y: 8.65, x: -0.1, z: 2.05, f: 1.08, l: 0.4, e: 3, b: BAS }, { y: 10.05, x: -0.1, z: 2, f: 1.04, l: 0.36, e: 3, b: BAS }, { y: 10.15, x: -0.1, z: 1.98, f: 0.94, l: 0.26, e: 3, b: BAS }], 12, ACC, { bas: 1, haut: 1 }); boite(g, -0.1, 9.6, 2.42, 1.9, 0.75, 0.08, BAS, ACC, 1.25); boite(g, -0.1, 9.25, 2.48, 0.3, 0.2, 0.06, BAS, OR);
    },
    tel: function (g) { boite(g, 0.14, 7.5, 1.5, 0.78, 1.5, 0.12, MND, NOIR, 1.5); boite(g, 0.14, 7.5, 1.43, 0.66, 1.34, 0.03, MND, ECRAN); },
    foulard: function (g) { // bas du visage couvert
      tube(g, [{ y: 16.42, x: 0.02, f: 1.24, r: 1.18, l: 0.98, q: 0.1, b: TET }, { y: 15.9, x: 0.02, f: 1.3, r: 1.12, l: 0.98, b: TET }, { y: 15.3, x: 0.02, f: 1.16, r: 0.96, l: 0.88, b: TET, c: COU, w: 0.2 }, { y: 14.75, x: 0.1, f: 1.02, r: 0.9, l: 0.92, b: POI, c: COU, w: 0.5, o: 0.9 }, { y: 14.5, x: 0.2, f: 0.9, r: 0.95, l: 1, b: POI, o: 0.8 }], 14, ACC);
    },
    batte: function (g) { tubeX(g, [[-1.15, 0.24], [-1, 0.24], [-0.92, 0.15], [0.6, 0.16], [2.4, 0.24], [4.2, 0.36], [6.2, 0.43], [7, 0.4], [7.25, 0.24]].map(function (q, i) { return { x: q[0], h: 0, u: q[1], d: q[1], l: q[1], b: ARM, s: i === 2 ? NOIR : i === 3 ? BOIS : i === 5 ? HAUT2 : i === 6 ? BOIS : undefined, bosse: i ? 0.05 : -0.05 }; }), 9, BOIS, { bas: 1, haut: 1 }); },
    pistolet: function (g) { // modèle inventé, trapu, dessus biseauté
      tubeX(g, [{ x: -0.55, h: 0.62, u: 0.2, d: 0.26, l: 0.19 }, { x: -0.45, h: 0.62, u: 0.27, d: 0.3, l: 0.23 }, { x: 1.55, h: 0.62, u: 0.25, d: 0.28, l: 0.22 }, { x: 1.95, h: 0.6, u: 0.16, d: 0.22, l: 0.17 }].map(function (a) { a.b = ARM; a.e = 3.2; return a; }), 10, METAL, { bas: 1, haut: 1 });
      boite(g, 0.75, 0.3, 0, 1.6, 0.26, 0.3, ARM, NOIR, 1.4); boite(g, -0.2, -0.2, 0, 0.56, 1.25, 0.32, ARM, NOIR, 1.4, -0.18); boite(g, 0.42, 0, 0, 0.5, 0.08, 0.14, ARM, NOIR, 1.4); boite(g, 1.6, 0.92, 0, 0.12, 0.12, 0.08, ARM, OR); boite(g, -0.35, 0.92, 0, 0.14, 0.12, 0.2, ARM, NOIR);
    },
    smg: function (g) { // arme automatique inventée : corps arrondi, chargeur incliné, crosse courte
      tubeX(g, [{ x: -1.5, h: 0.55, u: 0.3, d: 0.34, l: 0.24 }, { x: -1.35, h: 0.55, u: 0.38, d: 0.42, l: 0.29 }, { x: 1.7, h: 0.55, u: 0.36, d: 0.36, l: 0.28 }, { x: 2.5, h: 0.55, u: 0.28, d: 0.26, l: 0.22 }, { x: 2.6, h: 0.56, u: 0.13, d: 0.13, l: 0.13 }, { x: 3.5, h: 0.56, u: 0.13, d: 0.13, l: 0.13 }].map(function (a) { a.b = ARM; a.e = 3; return a; }), 10, METAL, { bas: 1, haut: 1 });
      boite(g, -0.1, -0.25, 0, 0.52, 1.2, 0.32, ARM, NOIR, 1.4, -0.2); boite(g, 1, -0.55, 0, 0.55, 1.7, 0.26, ARM, NOIR, 1.7, 0.22); boite(g, 2.05, 0, 0, 0.34, 0.75, 0.3, ARM, NOIR, 1.4);
      boite(g, -2.35, 0.62, 0, 1.8, 0.16, 0.16, ARM, METAL); boite(g, -3.2, 0.25, 0, 0.2, 1.1, 0.34, ARM, NOIR, 1.4); boite(g, 0.4, 1.02, 0, 1.3, 0.16, 0.24, ARM, NOIR, 1.6); boite(g, 1.2, 0.6, 0.3, 0.9, 0.16, 0.04, ARM, ACC);
    },
    canon: function (g) { // lance-confettis : gros tube rayé, pavillon évasé, réservoir rond rempli de papiers
      tubeX(g, [[-2.1, 0.5], [-1.95, 0.66], [-0.6, 0.68, OR], [-0.35, 0.72, HAUT], [0.7, 0.72, BLANC], [1.2, 0.72, HAUT], [1.7, 0.72, BLANC], [2.2, 0.74, HAUT], [2.9, 0.86, OR], [3.5, 1.3], [3.75, 1.42]].map(function (q) { return { x: q[0], h: 0.7, u: q[1], d: q[1], l: q[1], b: ARM, s: q[2] }; }), 12, METAL, { bas: 1 });
      tubeX(g, [{ x: 3.75, h: 0.7, u: 1.42, d: 1.42, l: 1.42, b: ARM, o: 0.9 }, { x: 3.4, h: 0.7, u: 1.05, d: 1.05, l: 1.05, b: ARM, o: 0.5 }, { x: 2.2, h: 0.7, u: 0.5, d: 0.5, l: 0.5, b: ARM, o: 0.25 }], 12, OR, { haut: 1 });
      bille(g, -0.7, 1.95, 0, 0.92, 0.86, 0.86, 10, 7, ARM, ECRAN, 0.9); boite(g, -0.7, 1.3, 0, 0.6, 0.5, 0.6, ARM, NOIR);
      [[0.5, 0.5, 0.5, OR], [-0.5, 0.35, 0.75, HAUT], [0.15, 0.75, -0.5, BLANC], [-0.2, 0.1, -0.92, HAUT], [0.75, 0, 0.55, BLANC], [-0.75, 0.55, -0.35, OR]].forEach(function (q, i) { boite(g, -0.7 + q[0] * 0.88, 1.95 + q[1] * 0.86, q[2] * 0.83, 0.34, 0.28, 0.28, ARM, q[3], 1.1, i); });
      boite(g, -0.1, -0.35, 0, 0.55, 1.4, 0.36, ARM, NOIR, 1.4, -0.2); boite(g, 1.95, -0.3, 0, 0.5, 0.9, 0.4, ARM, NOIR, 1.4); boite(g, -2.5, 0.5, 0, 0.9, 0.5, 0.36, ARM, BOIS); boite(g, -3, 0.35, 0, 0.3, 1.5, 0.46, ARM, BOIS);
    },
    arc: function (g) { branches(g); tube(g, [{ y: -4.3, x: -1.05, f: 0.05, l: 0.05, b: ARM }, { y: 4.3, x: -1.05, f: 0.05, l: 0.05, b: ARM }], 4, BLANC); },
    arctendu: function (g) { // la corde et la flèche suivent la main droite
      branches(g); var C = [0.3, 7.25, 1.72], i, a, b, c, d, k;
      [-1, 1].forEach(function (s) { a = []; b = []; for (i = 0; i < 4; i++) { c = Math.cos(i * PI / 2) * 0.05; d = Math.sin(i * PI / 2) * 0.05; a.push(g.pt(-1.05 + c, s * 4.3, d, ARM, ARM, 0, BLANC)); b.push(g.pt(C[0] + c, C[1], C[2] + d, MND, MND, 0, BLANC)); } for (i = 0; i < 4; i++) { k = (i + 1) % 4; g.tri(a[i], b[i], a[k]); g.tri(a[k], b[i], b[k]); g.tri(a[i], a[k], b[i]); g.tri(a[k], b[k], b[i]); } });
      a = []; b = []; for (i = 0; i < 6; i++) { c = Math.cos(i * PI / 3) * 0.13; d = Math.sin(i * PI / 3) * 0.13; a.push(g.pt(2.6, c, d, ARM, ARM, 0, BOIS)); b.push(g.pt(C[0] + c, C[1], C[2] + d, MND, MND, 0, BOIS)); } for (i = 0; i < 6; i++) { k = (i + 1) % 6; g.tri(a[i], a[k], b[i]); g.tri(a[k], b[k], b[i]); g.tri(a[i], b[i], a[k]); g.tri(a[k], b[i], b[k]); }
      tubeX(g, [{ x: 2.4, h: 0, u: 0.16, d: 0.16, l: 0.16, b: ARM }, { x: 2.8, h: 0, u: 0.3, d: 0.3, l: 0.3, b: ARM }, { x: 3.4, h: 0, u: 0.85, d: 0.85, l: 0.85, b: ARM }, { x: 3.5, h: 0, u: 0.88, d: 0.88, l: 0.88, b: ARM, bosse: -0.4 }], 10, ROUGE, { bas: 1, haut: 1 });
    },
    /* gestes : l'objet suit le pseudo-os « arme », placé par la pose */
    plan: function (g) { // grande carte dépliée, dessinée des deux côtés ; face lue vers -X
      var L = 6.4, H = 4.4, N = 4, i, j, s, P = [], nx = 12, ny = 8;
      function quoi(u, v) { // rues, parc, lagune
        if (v < 0.22 + 0.1 * Math.sin(u * 7)) return ECRAN; if (Math.abs(u - 0.3) < 0.04 || Math.abs(v - 0.55) < 0.05 || Math.abs(u - 0.72) < 0.04) return OR; if (u > 0.4 && u < 0.62 && v > 0.62 && v < 0.9) return IRIS; if (Math.abs(u - 0.86) < 0.05 && Math.abs(v - 0.8) < 0.07) return ACC; return BLANC;
      }
      for (s = 0; s < 2; s++) for (i = 0; i < nx; i++) for (j = 0; j < ny; j++) { P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(function (q) { var u = q[0] / nx, v = q[1] / ny, pl = u * N, f = pl - Math.floor(pl), z = Math.floor(pl) % 2 ? 1 - f : f; return g.pt((z - 0.5) * 0.7 + (s ? 0.03 : -0.03), (v - 0.5) * H, (u - 0.5) * L, ARM, ARM, 0, s ? BLANC : quoi((i + 0.5) / nx, (j + 0.5) / ny), Math.floor((i + 0.5) / nx * N) % 2 ? 0.82 : 1); }); g.tri(P[0], P[1], P[2], !s); g.tri(P[0], P[2], P[3], !s); }
    },
    butin: function (g) { // gros sac noué du voleur
      tube(g, [{ y: -3, f: 1.1, l: 1.2, b: ARM, o: 0.7, bosse: -0.2 }, { y: -2.5, f: 1.9, l: 2, b: ARM, o: 0.8 }, { y: -1.2, f: 2.3, l: 2.5, b: ARM }, { y: 0.2, f: 1.9, l: 2.1, b: ARM }, { y: 1.3, f: 1, l: 1.1, b: ARM }, { y: 1.8, f: 0.46, l: 0.46, b: ARM, s: OR }, { y: 2.15, f: 0.46, l: 0.46, b: ARM, s: BOIS }, { y: 3, f: 1.05, l: 1, b: ARM, o: 0.9, bosse: -0.6 }], 12, BOIS, { bas: 1, haut: 1 });
      boite(g, -2.05, -1, 0.5, 0.5, 1.5, 1.6, ARM, ACC, 1.2, 0.1); boite(g, -1.5, -2, -1.2, 0.9, 1.1, 1.1, ARM, JEAN, 1.6, -0.2);
    },
    guitare: function (g) { // manche vers +X, table vers +Z
      function disque(x, z, rx, ry, slot, o) { var k = g.pt(x, 0, z, ARM, ARM, 0, slot, o), r = [], i; for (i = 0; i < 14; i++) r.push(g.pt(x + Math.cos(i / 14 * 2 * PI) * rx, Math.sin(i / 14 * 2 * PI) * ry, z, ARM, ARM, 0, slot, o)); for (i = 0; i < 14; i++) g.tri(k, r[i], r[(i + 1) % 14], z < 0); }
      function caisse(x, rx, ry) { var i, a = [], b = []; for (i = 0; i < 14; i++) { var c = x + Math.cos(i / 14 * 2 * PI) * rx, d = Math.sin(i / 14 * 2 * PI) * ry; a.push(g.pt(c, d, -0.5, ARM, ARM, 0, BOIS, 0.6)); b.push(g.pt(c, d, 0.5, ARM, ARM, 0, BOIS, 0.6)); } for (i = 0; i < 14; i++) { var k = (i + 1) % 14; g.tri(a[i], a[k], b[i]); g.tri(a[k], b[k], b[i]); } disque(x, 0.5, rx, ry, BOIS, 1.9); disque(x, -0.5, rx, ry, BOIS, 0.8); }
      caisse(-1.1, 1.75, 1.95); caisse(1.1, 1.35, 1.45); disque(0.45, 0.53, 0.58, 0.58, NOIR); boite(g, -1.5, 0, 0.58, 0.3, 1.3, 0.16, ARM, NOIR);
      boite(g, 4.6, 0, 0.42, 5, 0.52, 0.3, ARM, NOIR, 1.6); boite(g, 7.5, 0, 0.36, 1.2, 0.95, 0.26, ARM, BOIS, 0.8); [-0.15, 0, 0.15].forEach(function (y) { boite(g, 2.8, y, 0.62, 8.6, 0.035, 0.03, ARM, BLANC); });
      [-1, 1].forEach(function (s) { boite(g, 7.3, s * 0.6, 0.36, 0.22, 0.3, 0.2, ARM, METAL, 2); boite(g, 7.8, s * 0.6, 0.36, 0.22, 0.3, 0.2, ARM, METAL, 2); });
    },
    part: function (g) { // part de pizza, pointe vers +X
      var h = 0.16, T = [[1.5, 0], [-1, 1], [-1, -1]], a = T.map(function (q) { return g.pt(q[0], h, q[1], ARM, ARM, 0, OR, 1.15); }), b = T.map(function (q) { return g.pt(q[0], -h, q[1], ARM, ARM, 0, BOIS, 1.2); }); g.tri(a[0], a[2], a[1]); g.tri(b[0], b[1], b[2]);
      [[0, 1], [1, 2], [2, 0]].forEach(function (e) { g.triExt(a[e[0]], a[e[1]], b[e[0]], 0, 0, 0); g.triExt(a[e[1]], b[e[1]], b[e[0]], 0, 0, 0); });
      boite(g, -1.1, 0.06, 0, 0.46, 0.5, 2.3, ARM, BOIS, 1.5); [[0.5, 0.1], [-0.3, 0.45], [-0.45, -0.4]].forEach(function (q) { boite(g, q[0], h + 0.05, q[1], 0.46, 0.1, 0.46, ARM, ROUGE, 1.1, 0); });
    },
    baguettes: function (g) { [[MNG, -1], [MND, 1]].forEach(function (q) { tubeX(g, [{ x: -0.4, h: 7.3, u: 0.12, d: 0.12, l: 0.12, z: q[1] * 1.7, b: q[0] }, { x: 3.6, h: 7.3, u: 0.1, d: 0.1, l: 0.1, z: q[1] * 1.7, b: q[0], s: BLANC }, { x: 3.65, h: 7.3, u: 0.42, d: 0.42, l: 0.42, z: q[1] * 1.7, b: q[0] }, { x: 4.3, h: 7.3, u: 0.42, d: 0.42, l: 0.42, z: q[1] * 1.7, b: q[0], bosse: 0.12 }], 7, BOIS, { bas: 1, haut: 1 }); }); }
  };

  /* ---------- garde-robe (éléments de BetonScene) : construits seulement quand quelqu'un les porte ---------- */
  function teinter(f, de, vers) { return function (g) { var i, n = g.t.length; f(g); for (i = n; i < g.t.length; i += 2) if (g.t[i] === de) g.t[i] = vers; }; }
  function tore(g, y, R, r, b, slot, x, n) { // anneau couché autour du corps
    var i, j, m = 8, P = []; n = n || 18; for (i = 0; i < n; i++) { P[i] = []; for (j = 0; j < m; j++) { var t = i / n * 2 * PI, u = j / m * 2 * PI, d = R + Math.cos(u) * r; P[i][j] = g.pt((x || 0) + Math.cos(t) * d, y + Math.sin(u) * r, Math.sin(t) * d, b, b, 0, slot, Math.sin(u) < -0.5 ? 0.7 : 1); } }
    for (i = 0; i < n; i++) for (j = 0; j < m; j++) { var a = P[i][j], c = P[(i + 1) % n][j], d2 = P[(i + 1) % n][(j + 1) % m], e = P[i][(j + 1) % m]; g.tri(a, d2, c); g.tri(a, e, d2); }
  }
  function plis(g, sous) { // jupe plissée ; sous : dessous d'une veste, elle part plus bas
    var n = 20, i, j, L = sous ? [[9, 1.24, 1.64], [7.6, 1.6, 1.98], [6.4, 1.86, 2.22], [5, 2.08, 2.42]] : [[10.7, 1.24, 1.6], [9.9, 1.36, 1.76], [8.9, 1.46, 1.9], [7.6, 1.72, 2.12], [6.4, 1.92, 2.3], [5, 2.12, 2.48]], P = [];
    L.forEach(function (a, k) { P[k] = []; for (i = 0; i < n * 2; i++) { var t = (i + (i % 2 ? -0.35 : 0)) / (n * 2) * 2 * PI, c = Math.cos(t), d = Math.sin(t), y = a[0], q = y > 8.5 ? [BAS, VEN, y > 10 ? 0.5 : 0] : y > 7 ? [BAS, d < 0 ? CUG : CUD, Math.abs(d) < 0.3 ? 0.3 : 0.5] : jupe(c, d), r = i % 2 ? 1 : 0.93 + (y > 9.5 ? 0.05 : 0); P[k].push(g.pt(c * a[1] * r * (c < 0 ? 1.08 : 1), y, d * a[2] * r, q[0], q[1], q[2], JEAN, (i % 2 ? 1.12 : 0.68) + (y > 9.5 ? 0.1 : 0))); } });
    for (j = 1; j < L.length; j++) for (i = 0; i < n * 2; i++) { var k2 = (i + 1) % (n * 2); g.tri(P[j][i], P[j - 1][i], P[j][k2]); g.tri(P[j][k2], P[j - 1][i], P[j - 1][k2]); }
  }
  function bas2(s) { return s < 0 ? [TIG, PIG] : [TID, PID]; }
  function panJupe(g, slot, y0, arc, ampl) { // bas d'un manteau ou jupe : suit les cuisses
    var A = [{ y: 10.72, f: 1.31, r: 1.26, l: 1.68, e: 2.3, b: BAS, c: VEN, w: 0.6 }, { y: 9.9, f: 1.34, r: 1.4, l: 1.75, e: 2.3, b: BAS, c: VEN, w: 0.2 }, { y: 8.9, f: 1.42, r: 1.54, l: 1.88, b: BAS }, { y: 7.6, f: 1.4 + ampl, r: 1.56 + ampl, l: 1.92 + ampl, poids: function (c, d) { var q = jupe(c, d); return q[0] === BAS ? [BAS, q[1], 0.78] : [BAS, d < 0 ? CUG : CUD, 0.55]; } }, { y: 6.3, f: 1.42 + ampl * 1.7, r: 1.56 + ampl * 1.7, l: 1.94 + ampl * 1.7, poids: jupe, o: 0.95 }, { y: 5.3, f: 1.44 + ampl * 2.2, r: 1.58 + ampl * 2.2, l: 1.96 + ampl * 2.2, poids: jupe, o: 0.9 }].filter(function (a) { return a.y > y0; });
    var d = A[A.length - 1]; A.push({ y: d.y + 0.1, f: d.f - 0.2, r: d.r - 0.2, l: d.l - 0.2, poids: d.poids, o: 0.35 }); tube(g, A, 18, slot, arc ? { arc: [arc, 2 * PI - arc] } : null);
  }
  var GARDE = {
    rase: function (g) { calotte(g, RACINE, cst(0.022), CHEV, 18, 5, 0.9); },
    boucles: function (g) { calotte(g, [[0, 0.6], [0.8, 0.42], [1.3, 0.05], [1.7, -0.45], [2.3, -0.75], [PI, -0.85]], function (az, el) { return 0.42 + 0.06 * Math.sin(el) + 0.2 * boucle(az, el, 7); }, CHEV, 34, 14); },
    crete: function (g) { calotte(g, RACINE, cst(0.022), NOIR, 18, 5, 1.6); for (var i = 0; i < 8; i++) { var u = i / 7, e = 0.62 + u * 1.95, q = e < PI / 2 ? crane(0, e, 0.1) : crane(PI, PI - e, 0.1), h = 0.62 * (0.7 + 0.5 * Math.sin(u * PI)); tube(g, [{ y: q[1] - 0.1, x: q[0], f: 0.34, l: 0.2, b: TET, o: 0.75 }, { y: q[1] + h * 0.5, x: q[0] - 0.1 - u * 0.12, f: 0.3, l: 0.17, b: TET }, { y: q[1] + h, x: q[0] - 0.24 - u * 0.3, f: 0.1, l: 0.06, b: TET, o: 1.2, bosse: 0.08 }], 7, CHEV, { haut: 1 }); } },
    dosLong: function (g) { tube(g, [{ y: 16.4, x: -0.5, f: 0.3, r: 0.86, l: 1.06, b: TET }, { y: 15.2, x: -0.55, f: 0.1, r: 0.72, l: 1.12, b: TET, c: POI, w: 0.2 }, { y: 14.2, x: -0.78, f: 0.1, r: 0.62, l: 1.12, b: TET, c: POI, w: 0.6 }, { y: 13.1, x: -1.2, f: 0.12, r: 0.48, l: 0.98, b: TET, c: POI, w: 0.88, o: 0.92 }, { y: 12.4, x: -1.36, f: 0.1, r: 0.3, l: 0.6, b: POI, o: 0.85, bosse: -0.25 }], 12, CHEV, { haut: 1 }); },
    debardeur: function (g, x) { bloc(g, 'debardeur' + x); },
    sweat: function (g, x) { // capuche rabattue, poche ventrale, cordons
      bloc(g, 'veste' + x); ceinture(g, HAUT, 9.45, 0.06);
      tube(g, [{ y: 14.05, x: -0.3, f: 0.9, r: 0.98, l: 1.25, b: POI }, { y: 14.75, x: -0.45, f: 0.82, r: 1.05, l: 1.15, b: POI, c: COU, w: 0.1, q: -0.12 }, { y: 15.1, x: -0.55, f: 0.72, r: 0.98, l: 0.98, b: POI, c: COU, w: 0.2, q: -0.4 }, { y: 15, x: -0.48, f: 0.6, r: 0.76, l: 0.8, b: POI, c: COU, w: 0.2, q: -0.4, o: 0.7 }, { y: 14.4, x: -0.3, f: 0.45, r: 0.5, l: 0.6, b: POI, o: 0.35 }], 16, HAUT);
      tube(g, [{ y: 9.75, x: 0.98, f: 0.24, r: 0.1, l: 0.95, e: 3, b: BAS, c: VEN, w: 0.4 }, { y: 10.4, x: 0.94, f: 0.3, r: 0.1, l: 0.88, e: 3, b: VEN }, { y: 11.1, x: 0.98, f: 0.22, r: 0.1, l: 0.62, e: 3, b: VEN, o: 0.85 }], 10, HAUT, { haut: 1 });
      [-1, 1].forEach(function (s) { meche(g, [[0.9, 14.2, s * 0.36, 0.05, POI], [1.16, 13.6, s * 0.4, 0.05, POI], [1.24, 12.9, s * 0.36, 0.06, POI]], 4, BLANC, 1); });
    },
    doudoune: function (g, x) {
      bloc(g, 'veste' + x, function (v) { if (v.p[1] > 9) { var q = Math.abs(Math.sin((v.p[1] + 0.3 * Math.abs(v.p[2])) * 3)), k = 0.1 + 0.2 * q; v.p[0] += v.n[0] * k; v.p[2] += v.n[2] * k; v.p[1] += v.n[1] * k * 0.4; v.n[1] += Math.cos((v.p[1] + 0.3 * Math.abs(v.p[2])) * 6) * 0.35; } });
      col(g, HAUT, 0.3); boite(g, 1.36, 11.8, 0, 0.08, 5, 0.1, VEN, METAL, 1.6);
    },
    manteau: function (g, x) {
      bloc(g, 'veste' + x); panJupe(g, HAUT, 5, 0.3, 0.02);
      [12.9, 11.7, 10.5, 9.3].forEach(function (y) { bille(g, 1.18, y, -0.5, 0.07, 0.11, 0.11, 6, 4, y > 10.4 ? VEN : BAS, GAR, 1.2); }); [-1, 1].forEach(function (s) { boite(g, 1.2, 9.3, s * 0.95, 0.14, 0.18, 0.7, BAS, GAR, 0.9); });
    },
    fanfare: function (g, x) { // boutonnage double, galons et épaulettes dorés
      bloc(g, 'veste' + x); ceinture(g, GAR, 9.45, 0.12);
      [13.4, 12.6, 11.8, 11, 10.2].forEach(function (y, i) { var l = 0.95 - i * 0.1, x2 = y > 12.2 ? 1.22 : 1.08; boite(g, x2, y, 0, 0.08, 0.12, l * 2, y > 11.4 ? POI : VEN, GAR); [-1, 1].forEach(function (s) { bille(g, x2 + 0.04, y, s * l, 0.1, 0.14, 0.14, 7, 5, y > 11.4 ? POI : VEN, OR, 1.2); }); });
      [-1, 1].forEach(function (s) { bille(g, -0.04, 14.3, s * 1.6, 0.62, 0.14, 0.55, 10, 5, POI, OR, 1); for (var i = 0; i < 9; i++) { var t = -1.5 + i / 8 * 3; boite(g, -0.04 + Math.sin(t) * 0.56, 13.98, s * (1.64 + Math.cos(t) * 0.45), 0.1, 0.45, 0.1, s < 0 ? BRG : BRD, OR, 0.9); } });
    },
    sauvetage: function (g) { // par-dessus le haut
      tube(g, [{ y: 10.3, f: 1.05, r: 1.05, l: 1.4, e: 2.6, b: VEN, o: 0.5 }, { y: 10.25, f: 1.42, r: 1.36, l: 1.7, e: 2.6, b: VEN, o: 0.85 }, { y: 11.7, f: 1.56, r: 1.42, l: 1.84, e: 2.6, b: VEN, c: POI, w: 0.4 }, { y: 13, f: 1.66, r: 1.5, l: 1.92, e: 2.6, b: VEN, c: POI, w: 0.9 }, { y: 13.9, x: -0.03, f: 1.44, r: 1.42, l: 1.6, e: 2.6, b: POI }, { y: 14.75, x: -0.12, f: 1, r: 1.06, l: 1.16, e: 2.4, b: POI }, { y: 14.7, x: -0.12, f: 0.72, r: 0.76, l: 0.86, b: POI, o: 0.5 }], 14, GAR);
      [10.95, 12.35].forEach(function (y) { ceinture(g, NOIR, y, y > 12 ? 0.5 : 0.44); boite(g, y > 12 ? 1.74 : 1.62, y, 0, 0.14, 0.5, 0.55, VEN, METAL, 1.6); }); [-1, 1].forEach(function (s) { boite(g, 1.6, 13.45, s * 0.85, 0.16, 0.32, 0.8, POI, BLANC); });
    },
    jupePlis: function (g) { plis(g); ceinture(g, JEAN, 10.4, 0.2); },
    jupeSous: function (g) { plis(g, 1); },
    bavette: function (g) { buste(g, JEAN, 0.13, { arc: [-0.62, 0.62], n: 5, y0: 9.6, y1: 13.4 }); tube(g, [{ y: 8.85, f: 1.26, r: 1.4, l: 1.72, e: 2.45, b: BAS, o: 0.8 }, { y: 9.7, f: 1.26, r: 1.36, l: 1.7, e: 2.45, b: BAS, c: VEN, w: 0.25 }, { y: 10.7, f: 1.17, r: 1.12, l: 1.54, e: 2.45, b: BAS, c: VEN, w: 0.65 }, { y: 10.75, f: 1.02, r: 0.98, l: 1.38, e: 2.45, b: BAS, c: VEN, w: 0.65, o: 0.7 }], 14, JEAN); boite(g, 1.36, 12.3, 0, 0.1, 0.85, 1, VEN, JEAN, 1.3); [-1, 1].forEach(function (s) { bille(g, 1.36, 13.2, s * 0.72, 0.1, 0.16, 0.16, 6, 4, POI, OR, 1); meche(g, [[1.32, 13.25, s * 0.74, 0.17, POI], [0.95, 14.1, s * 0.82, 0.17, POI], [-0.1, 14.7, s * 0.86, 0.17, POI], [-1.05, 14, s * 0.7, 0.17, POI], [-1.26, 12.4, s * 0.3, 0.17, VEN], [-1.2, 10.4, s * 0.1, 0.17, BAS]], 5, JEAN, 0.45, 0.95); }); },
    poches: function (g) { [-1, 1].forEach(function (s) { var C = s < 0 ? CUG : CUD; boite(g, 0.02, 6.5, s * 1.52, 1.15, 1.6, 0.42, C, JEAN, 1.12); boite(g, 0.02, 7.15, s * 1.58, 1.24, 0.45, 0.42, C, JEAN, 0.82); boite(g, 0.02, 7.05, s * 1.8, 0.2, 0.2, 0.06, C, METAL, 1.5); }); },
    montantes: function (g) { [-1, 1].forEach(function (s) { var b = bas2(s), z = s * 0.88; tube(g, [{ y: 0.75, z: z, x: 0.12, f: 0.84, r: 0.76, l: 0.64, b: b[1] }, { y: 1.5, z: z, x: 0.02, f: 0.72, r: 0.72, l: 0.66, b: b[1], c: b[0], w: 0.5 }, { y: 2.45, z: z, f: 0.72, r: 0.74, l: 0.7, b: b[0], s: SEMEL }, { y: 2.62, z: z, f: 0.74, r: 0.76, l: 0.72, b: b[0] }, { y: 2.55, z: z, f: 0.5, l: 0.5, b: b[0], o: 0.4 }], 10, CHAUS); [1.1, 1.55, 2].forEach(function (y) { boite(g, 0.78 - (y - 1.1) * 0.06, y, z, 0.14, 0.1, 0.5, y > 1.4 ? b[0] : b[1], SEMEL); }); }); },
    bottes: function (g) { [-1, 1].forEach(function (s) { var b = bas2(s), z = s * 0.88; tube(g, [{ y: 0.7, z: z, x: 0.14, f: 0.9, r: 0.8, l: 0.68, b: b[1] }, { y: 1.5, z: z, x: 0.04, f: 0.78, r: 0.78, l: 0.72, b: b[1], c: b[0], w: 0.5 }, { y: 2.6, z: z, f: 0.8, r: 0.84, l: 0.78, b: b[0] }, { y: 4.05, z: z, f: 0.9, r: 0.94, l: 0.86, b: b[0], s: SEMEL }, { y: 4.3, z: z, f: 0.93, r: 0.97, l: 0.89, b: b[0] }, { y: 4.2, z: z, f: 0.66, l: 0.62, b: b[0], o: 0.35 }], 11, CHAUS); }); },
    palmes: function (g) { [-1, 1].forEach(function (s) { var b = bas2(s)[1], z = s * 1.02; tube(g, [{ y: 0.06, x: 2.1, z: z, f: 2.3, r: 1.5, l: 1, e: 3, b: b, o: 0.6 }, { y: 0.12, x: 2.1, z: z, f: 2.5, r: 1.6, l: 1.08, e: 3, b: b }, { y: 0.34, x: 2, z: z, f: 2.46, r: 1.55, l: 1.04, e: 3, b: b }], 12, CHAUS, { bas: 1, haut: 1 }); [-0.6, 0, 0.6].forEach(function (d) { boite(g, 3, 0.4, z + d, 2.6, 0.14, 0.12, b, CHAUS, 1.5); }); boite(g, 0.55, 1.12, z - s * 0.12, 0.5, 0.2, 0.86, b, NOIR, 1.6); }); },
    bob: function (g) { nuque(g); tube(g, [{ y: 16.75, x: 0.05, f: 0.95, l: 0.9, b: TET, o: 0.45 }, { y: 16.72, x: 0.05, f: 1.85, r: 1.8, l: 1.66, b: TET, o: 0.65 }, { y: 16.8, x: 0.05, f: 1.88, r: 1.83, l: 1.69, b: TET, o: 1.1 }, { y: 17.3, x: 0.05, f: 1.3, r: 1.34, l: 1.14, b: TET }, { y: 17.42, x: 0.05, f: 1.27, r: 1.31, l: 1.11, b: TET, o: 0.7 }, { y: 18.15, x: 0.02, f: 1.08, r: 1.14, l: 0.94, b: TET }, { y: 18.32, x: 0, f: 0.8, r: 0.86, l: 0.68, b: TET, bosse: 0.06 }], 16, ACC, { haut: 1 }); },
    mouette: function (g) { // posée sur la tête, jamais inquiète
      tubeX(g, [{ x: -1.75, h: 19.15, u: 0.06, d: 0.06, l: 0.34 }, { x: -1.1, h: 19.12, u: 0.26, d: 0.24, l: 0.44, s: BLANC }, { x: -0.3, h: 19.1, u: 0.5, d: 0.48, l: 0.56 }, { x: 0.45, h: 19.2, u: 0.5, d: 0.5, l: 0.5 }, { x: 0.8, h: 19.55, u: 0.46, d: 0.42, l: 0.38, bosse: 0.1 }].map(function (a) { a.b = TET; return a; }), 10, NOIR, { bas: 1, haut: 1 });
      bille(g, 0.72, 20.02, 0, 0.42, 0.4, 0.36, 9, 7, TET, BLANC, 1); tubeX(g, [{ x: 1.05, h: 20, u: 0.14, d: 0.12, l: 0.13, b: TET }, { x: 1.6, h: 19.95, u: 0.08, d: 0.1, l: 0.07, b: TET, bosse: 0.12 }], 6, OR, { haut: 1 });
      [-1, 1].forEach(function (s) { bille(g, 0.92, 20.12, s * 0.27, 0.07, 0.08, 0.06, 5, 4, TET, NOIR, 0.6); tubeX(g, [{ x: -2, h: 19.3, u: 0.05, d: 0.05, l: 0.04, z: s * 0.3, s: METAL }, { x: -1.2, h: 19.28, u: 0.2, d: 0.2, l: 0.12, z: s * 0.46 }, { x: 0.2, h: 19.32, u: 0.32, d: 0.34, l: 0.14, z: s * 0.55 }, { x: 0.6, h: 19.3, u: 0.12, d: 0.14, l: 0.06, z: s * 0.5 }].map(function (a) { a.b = TET; a.o = 3; return a; }), 7, NOIR, { bas: 1, haut: 1 }); boite(g, 0, 18.45, s * 0.22, 0.09, 0.6, 0.09, TET, OR); boite(g, 0.14, 18.2, s * 0.22, 0.46, 0.08, 0.32, TET, OR); });
    },
    couronne: function (g) { tube(g, [{ y: 17.45, x: 0, f: 1.26, r: 1.32, l: 1.14, b: TET, o: 0.8 }, { y: 17.5, x: 0, f: 1.36, r: 1.42, l: 1.24, b: TET }, { y: 18.05, x: 0, f: 1.42, r: 1.48, l: 1.3, b: TET }, { y: 18.06, x: 0, f: 1.32, r: 1.38, l: 1.2, b: TET, o: 0.8 }, { y: 17.5, x: 0, f: 1.24, r: 1.3, l: 1.12, b: TET, o: 0.5 }], 18, ACC); for (var i = 0; i < 9; i++) { var t = i / 9 * 2 * PI, c = Math.cos(t), d = Math.sin(t), q = [c * 1.4, d * 1.27]; tube(g, [{ y: 18, x: q[0], z: q[1], f: 0.26, l: 0.26, b: TET }, { y: 18.75, x: q[0] * 1.06, z: q[1] * 1.06, f: 0.05, l: 0.05, b: TET, bosse: 0.05 }], 4, ACC, { haut: 1 }); bille(g, q[0] * 1.02, 17.78, q[1] * 1.02, 0.13, 0.13, 0.13, 5, 4, TET, i % 3 ? ECRAN : ROUGE, 1); } },
    jlunettes: null, jsacdos: null, jsacoche: null,
    rondes: function (g) { [-1, 1].forEach(function (s) { pastille(g, s * 0.41, 0.03, 0.37, 0.35, 14, LUN, 1, 0.16, 0.02); pastille(g, s * 0.41, 0.03, 0.28, 0.265, 14, VERRE, 1, 0.2, 0.03); boite(g, 0.42, TY + 0.1, s * 0.98, 1.05, 0.07, 0.05, TET, LUN); }); boite(g, 1.26, TY + 0.14, 0, 0.07, 0.07, 0.3, TET, LUN); },
    etoiles: function (g) { [-1, 1].forEach(function (s) { [[0.46, 0.22, LUN, 0.17], [0.31, 0.15, VERRE, 0.22]].forEach(function (q) { var c = crane(s * 0.44, 0.05, q[3]), k = g.pt(c[0] + 0.05, c[1], c[2], TET, TET, 0, q[2], 1), P = [], i; for (i = 0; i < 10; i++) { var t = PI / 2 + i / 10 * 2 * PI, r = i % 2 ? q[1] : q[0]; P.push(g.pt(c[0] - Math.abs(Math.cos(t)) * r * 0.2, c[1] + Math.sin(t) * r, c[2] + Math.cos(t) * r, TET, TET, 0, q[2], 1)); } for (i = 0; i < 10; i++) g.triExt(k, P[i], P[(i + 1) % 10], TX - 3, TY, 0); }); boite(g, 0.42, TY + 0.1, s * 1, 1.05, 0.08, 0.06, TET, LUN); }); boite(g, 1.28, TY + 0.1, 0, 0.08, 0.08, 0.26, TET, LUN); },
    masque: function (g) { tube(g, [{ y: 16.12, x: 0.16, f: 1.16, r: 0.6, l: 0.94, e: 2.5, b: TET, s: LUN }, { y: 16.2, x: 0.16, f: 1.3, r: 0.6, l: 1.05, e: 2.5, b: TET }, { y: 16.32, x: 0.16, f: 1.32, r: 0.6, l: 1.06, e: 2.5, b: TET, s: ECRAN, o: 0.55 }, { y: 16.95, x: 0.16, f: 1.31, r: 0.6, l: 1.05, e: 2.5, b: TET, s: LUN, o: 0.8 }, { y: 17.08, x: 0.16, f: 1.28, r: 0.6, l: 1.03, e: 2.5, b: TET }, { y: 17.12, x: 0.16, f: 1.1, r: 0.6, l: 0.92, e: 2.5, b: TET }], 12, LUN, { arc: [-1.05, 1.05] }); tube(g, [{ y: 16.4, x: 0, f: 1.16, r: 1.42, l: 1.1, b: TET }, { y: 16.75, x: 0, f: 1.16, r: 1.42, l: 1.1, b: TET }], 14, NOIR, { arc: [1, 2 * PI - 1] }); boite(g, 1.38, 16.2, 0, 0.3, 0.3, 0.34, TET, LUN); },
    banane: function (g) { ceinture(g, NOIR, 10, 0.16); tube(g, [{ y: 9.4, x: 1.5, z: 0.1, f: 0.3, r: 0.4, l: 0.85, e: 2.6, b: BAS, o: 0.8 }, { y: 9.6, x: 1.55, z: 0.1, f: 0.5, r: 0.4, l: 1.1, e: 2.6, b: BAS }, { y: 10.3, x: 1.5, z: 0.1, f: 0.48, r: 0.4, l: 1.12, e: 2.6, b: BAS, c: VEN, w: 0.3 }, { y: 10.5, x: 1.45, z: 0.1, f: 0.3, r: 0.4, l: 0.9, e: 2.6, b: BAS, c: VEN, w: 0.3 }], 12, SAC, { bas: 1, haut: 1 }); boite(g, 2, 10.2, 0.1, 0.1, 0.08, 1.5, BAS, METAL, 1.6); },
    bouee: function (g) { tore(g, 10.1, 2.35, 0.72, BAS, SAC, 0.05, 22); bille(g, 2.95, 11.3, 0, 0.7, 0.85, 0.62, 10, 8, BAS, SAC, 1); bille(g, 3.2, 12.3, 0, 0.72, 0.68, 0.64, 10, 8, BAS, SAC, 1); tubeX(g, [{ x: 3.75, h: 12.2, u: 0.2, d: 0.2, l: 0.34, b: BAS }, { x: 4.4, h: 12.12, u: 0.08, d: 0.14, l: 0.26, b: BAS, bosse: 0.1 }], 8, ROUGE, { haut: 1 }); [-1, 1].forEach(function (s) { bille(g, 3.66, 12.5, s * 0.42, 0.13, 0.15, 0.1, 6, 5, BAS, NOIR, 0.6); }); meche(g, [[-2.8, 10.4, 0, 0.42, BAS], [-3.3, 10.9, 0, 0.3, BAS], [-3.5, 11.4, 0, 0.08, BAS]], 7, SAC); },
    bouche1: function (g) { pastille(g, 0, -0.545, 0.17, 0.045, 8, ROUGE, 0.1, 0.09, 0); },
    bouche2: function (g) { pastille(g, 0, -0.56, 0.14, 0.09, 8, ROUGE, 0.1, 0.1, 0); }
  };
  GARDE.jlunettes = teinter(OBJETS.lunettes, NOIR, LUN); GARDE.jsacdos = teinter(OBJETS.sacdos, ACC, SAC); GARDE.jsacoche = teinter(OBJETS.sacoche, ACC, SAC);
  /* Tenue de la garde-robe -> apparence. A.x : trois teintes de plus (lunettes, sac, garniture). */
  var PIED = { montantes: 1, bottes: 1, palmes: 1 }, SUR = { mouette: 1, couronne: 1 };
  function habit(A, t, p) {
    var S = BetonScene, IT = S.IT, R = S.RAYONS, L = {}, C = {}, m = S.MORPHOS[t.mo], c = { peau: S.TEINTS[t.pe] };
    R.forEach(function (r) { L[r.k] = IT[t[r.k]]; C[r.k] = L[r.k].x.joueur && t[r.c] < 0 ? p.col : S.couleur(t, r); });
    var v = L.ve.forme, haut = L.ha, robe = haut.x.robe; A.h = S.TAILLES[t.ta][1]; A.gros = m.gros; A.epa = m.epa; A.han = m.han; A.ven = m.ven; A.mem = m.mem; A.tet = 0.88; A.all = 1; A.roul = 1; A.fem = false; A.objs = []; A.motif = 0;
    if (v && v !== 'sauvetage') { A.haut = v; A.motif = L.ve.x.m || 0; c.haut = C.ve; c.sec = v === 'manteau' ? C.ha : L.ve.x.c2 || C.ha; c.gar = L.ve.x.c2 || C.ha; } else { A.haut = haut.forme; A.motif = haut.x.m || 0; c.haut = C.ha; c.sec = haut.x.c2 || '#DAD3C2'; c.gar = C.ve || '#888888'; if (v) A.objs.push(v); }
    var b = L.ba.forme; A.bas = b === 'short' || b === 'jupe' ? 'short' : 'pantalon'; c.jean = C.ba;
    if (robe) { A.bas = 'short'; c.jean = C.ha; if (A.haut !== 'robe') A.objs.push('jupeSous'); } else if (b === 'jupe') A.objs.push(v && v !== 'sauvetage' ? 'jupeSous' : 'jupePlis'); else if (b === 'cargo') A.objs.push('poches'); else if (b === 'salopette' && (!v || v === 'veste')) A.objs.push('bavette');
    c.chaus = C.ch; c.sem = L.ch.x.sem || '#D8D4CA'; if (PIED[L.ch.forme]) A.objs.push(L.ch.forme);
    var h = L.cp.forme; c.acc = C.cp || '#26303F'; c.chev = C.co; if (h && !SUR[h]) { A.coiffe = h; if (h !== 'casque' && /long|tresses|boucles|queue/.test(L.co.forme)) A.objs.push('dosLong'); } else { A.coiffe = L.co.forme; if (h) A.objs.push(h); }
    if (L.lu.forme && h !== 'casque') A.objs.push(L.lu.forme === 'lunettes' ? 'jlunettes' : L.lu.forme); if (L.sa.forme) A.objs.push(L.sa.forme);
    A.x = [C.lu || '#15161C', C.sa || '#26303F', c.gar]; return c;
  }
  function branches(g) { // arc à double courbure, poignée au centre, flèches vers +X
    tube(g, [[-4.6, -0.45, 0.12], [-4.3, -1.05, 0.13], [-3.6, -0.85, 0.17], [-2.2, 0.05, 0.22, HAUT], [-1, 0.32, 0.26, NOIR], [-0.6, 0.2, 0.3], [0.6, 0.2, 0.3, HAUT], [1, 0.32, 0.26, BOIS], [2.2, 0.05, 0.22], [3.6, -0.85, 0.17], [4.3, -1.05, 0.13], [4.6, -0.45, 0.12]].map(function (q) { return { y: q[0], x: q[1], f: q[2], l: q[2] * 1.3, b: ARM, s: q[3] }; }), 7, BOIS, { bas: 1, haut: 1 });
  }
  /* ---------- silhouette légère : au loin et pour toutes les ombres ---------- */
  function faireSimple() {
    var g = new Geo();
    tube(g, [{ y: 8.1, f: 0.85, l: 1.35, b: BAS }, { y: 9.4, f: 1.05, l: 1.45, b: BAS, s: HAUT }, { y: 11, f: 0.92, l: 1.3, b: VEN }, { y: 13.4, f: 1.12, l: 1.75, b: POI }, { y: 14.35, f: 0.8, l: 1.3, b: POI }, { y: 14.9, f: 0.5, l: 0.55, b: POI, s: PEAU }, { y: 15.5, f: 0.55, l: 0.52, b: TET }], 7, JEAN, { bas: 1 });
    tube(g, [{ y: 15.4, x: 0.1, f: 0.6, l: 0.5, b: TET }, { y: 16.4, x: 0.1, f: 1.02, l: 0.86, b: TET }, { y: 17, x: 0.05, f: 1.02, l: 0.9, b: TET, s: CHEV }, { y: 17.8, x: 0, f: 0.7, l: 0.62, b: TET, bosse: 0.2 }], 7, PEAU, { bas: 1, haut: 1 });
    [-1, 1].forEach(function (s) {
      var i = s < 0 ? 0 : 3, z = s * 1.78;
      tube(g, [{ y: 14.1, z: s * 1.65, f: 0.5, l: 0.45, b: BRG + i }, { y: 13.4, z: z, f: 0.6, l: 0.52, b: BRG + i }, { y: 11.9, z: z, f: 0.48, l: 0.45, b: BRG + i, s: PEAU }, { y: 10.95, z: z, f: 0.4, l: 0.38, b: BRG + i, c: AVG + i, w: 0.5 }, { y: 8.6, z: z, f: 0.28, l: 0.26, b: AVG + i }, { y: 7, z: z, f: 0.26, l: 0.18, b: MNG + i }], 5, HAUT, { bas: 1, haut: 1 });
      tube(g, [{ y: 8.9, z: s * 0.82, f: 0.85, l: 0.7, b: BAS, c: CUG + i, w: 0.5 }, { y: 7, z: s * 0.88, f: 0.8, l: 0.66, b: CUG + i }, { y: 4.95, z: s * 0.88, f: 0.56, l: 0.54, b: CUG + i, c: TIG + i, w: 0.5 }, { y: 2.8, z: s * 0.88, f: 0.52, l: 0.5, b: TIG + i }, { y: 0.9, z: s * 0.88, f: 0.44, l: 0.42, b: TIG + i }], 5, JEAN, { haut: 1 });
      boite(g, 0.55, 0.45, s * 0.9, 2.5, 0.75, 0.95, PIG + i, CHAUS);
    });
    return g.fin();
  }

  /* ================= matériau : os et palette lus dans la texture ================= */
  var data = new Float32Array(NTX * NTY * 4), tex = new THREE.DataTexture(data, NTX, NTY, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  var TETE_V = 'attribute vec3 aOs; attribute vec2 aTon; attribute float aRang; uniform highp sampler2D tOs; vec4 mA, mB, mC;\n' +
    'vec4 lire(float c) { return texture2D(tOs, vec2((c + 0.5) / ' + NTX + '.0, (aRang + 0.5) / ' + NTY + '.0)); }\n' +
    'void os() { float a = aOs.x * 3.0, b = aOs.y * 3.0; mA = lire(a); mB = lire(a + 1.0); mC = lire(a + 2.0); if (aOs.z > 0.001) { mA = mix(mA, lire(b), aOs.z); mB = mix(mB, lire(b + 1.0), aOs.z); mC = mix(mC, lire(b + 2.0), aOs.z); } }\n';
  var PLACE = 'vec4 pOs = vec4(position, 1.0); vec3 transformed = vec3(dot(mA, pOs), dot(mB, pOs), dot(mC, pOs));\n';
  /* Petites pièces (coiffures, accessoires, armes, garde-robe) : toutes dans une texture, 3 cases par sommet, par paquets de 64 triangles.
   * Un exemplaire dessine un paquet (aPc = rang de la personne, premier sommet) : un seul appel de dessin pour toutes, quelles qu'elles soient. */
  var PQ = 192, LPC = 384, MAXP = 900, pc = { h: 256, fin: 0, d: null, t: null, uH: { value: 256 } }; pc.d = new Float32Array(LPC * pc.h * 4);
  pc.t = new THREE.DataTexture(pc.d, LPC, pc.h, THREE.RGBAFormat, THREE.FloatType); pc.t.magFilter = pc.t.minFilter = THREE.NearestFilter; pc.t.generateMipmaps = false;
  function ranger(g) { // copie une géométrie dans la texture ; rend [premier sommet, nombre de paquets]
    var I = g.index.array, P = g.attributes.position.array, N = g.attributes.normal.array, O = g.attributes.aOs.array, C = g.attributes.aTon.array, nb = Math.ceil(I.length / PQ), d0 = pc.fin, k, o, i; pc.fin += nb * PQ;
    if (pc.fin * 3 > LPC * pc.h) { while (pc.fin * 3 > LPC * pc.h) pc.h *= 2; var q = new Float32Array(LPC * pc.h * 4); q.set(pc.d); pc.d = q; pc.t.image = { data: q, width: LPC, height: pc.h }; pc.uH.value = pc.h; }
    for (k = 0; k < I.length; k++) { i = I[k]; o = (d0 + k) * 12; pc.d[o] = P[i * 3]; pc.d[o + 1] = P[i * 3 + 1]; pc.d[o + 2] = P[i * 3 + 2]; pc.d[o + 3] = C[i * 2]; pc.d[o + 4] = N[i * 3]; pc.d[o + 5] = N[i * 3 + 1]; pc.d[o + 6] = N[i * 3 + 2]; pc.d[o + 7] = C[i * 2 + 1]; pc.d[o + 8] = O[i * 3]; pc.d[o + 9] = O[i * 3 + 1]; pc.d[o + 10] = O[i * 3 + 2]; }
    pc.t.needsUpdate = true; return [d0, nb];
  }
  function LOC(s) { return s.replace(/\bposition\b/g, 'posL').replace(/\bnormal\b/g, 'norL'); } // sommet lu dans la texture ; pas de #define : les lampes de three ont aussi un champ « position »
  var TETE_P = 'attribute vec2 aPc; uniform highp sampler2D tPc; uniform float uPcH; float aRang; vec3 aOs, posL, norL; vec2 aTon;\n' +
    'void deballer() { aRang = aPc.x; float k = (aPc.y + position.x) * 3.0, y = floor(k / ' + LPC + '.0), x = k - y * ' + LPC + '.0; y = (y + 0.5) / uPcH; vec4 a = texture2D(tPc, vec2((x + 0.5) / ' + LPC + '.0, y)), b = texture2D(tPc, vec2((x + 1.5) / ' + LPC + '.0, y)); posL = a.xyz; norL = b.xyz; aTon = vec2(a.w, b.w); aOs = texture2D(tPc, vec2((x + 2.5) / ' + LPC + '.0, y)).xyz; }\n' +
    LOC(TETE_V).replace(/^attribute[^;]*;\s*attribute[^;]*;\s*attribute[^;]*;/, 'vec2 aUv = vec2(-1.0);').replace('void os() {', 'void os() { deballer();');
  var TX2 = CORPS.textures(THREE, ctx.q.niveau, ctx.leger); // matières et visages : une fois par page, partagées par toutes les régions
  function habiller(m, cle, loin, lambert, petit) {
    var L0 = petit ? LOC : function (s) { return s; };
    m.onBeforeCompile = function (sh) {
      var fin = !loin && !lambert; if (!loin) { sh.uniforms.tHum = { value: IMG.atlas }; sh.uniforms.tFleur = { value: IMG.fleurs }; sh.uniforms.tGens = { value: TX2.m }; sh.uniforms.tPente = { value: TX2.p }; sh.uniforms.tVis = { value: TX2.v }; }
      sh.uniforms.tOs = { value: tex }; if (petit) { sh.uniforms.tPc = { value: pc.t }; sh.uniforms.uPcH = pc.uH; }
      sh.vertexShader = (petit ? TETE_P : 'attribute vec2 aUv;\n' + TETE_V) + (loin ? '' : CORPS.DECL_V + 'varying vec2 vUvH;\n') + 'varying vec3 vTon; varying vec3 vTon2; varying vec3 vLoc; varying vec2 vInfo;\n' +
        'vec4 fixe(float s) { return s < 10.5 ? vec4(0.62, 0.6, 0.56, 0.6) : s < 11.5 ? vec4(0.016, 0.016, 0.02, 0.5) : s < 12.5 ? vec4(0.06, 0.065, 0.08, 0.3) : s < 13.5 ? vec4(0.3, 0.14, 0.05, 0.55) : s < 14.5 ? vec4(0.62, 0.36, 0.06, 0.3) : s < 15.5 ? vec4(0.012, 0.02, 0.035, 0.12) : s < 16.5 ? vec4(0.35, 0.62, 0.8, 0.4) : vec4(0.48, 0.02, 0.025, 0.35); }\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', L0('os();\n' + (loin ? 'vec3 pMo = position, nMo = normal;' : CORPS.FORME.replace('float haut = step', 'float haut = step(aUv.x, -0.5) * step')) + 'vec3 objectNormal = normalize(vec3(dot(mA.xyz, nMo), dot(mB.xyz, nMo), dot(mC.xyz, nMo)));'))
        .replace('#include <begin_vertex>', L0(PLACE.replace('position', 'pMo') +
          'vec4 pl0 = lire(54.0), pl1 = lire(55.0), pl2 = lire(56.0); float sl = aTon.x; vec4 cl = sl > 17.5 ? vec4(lire(46.0 + sl).rgb, 0.6) : sl > 9.5 ? fixe(sl) : vec4(lire(54.0 + sl).rgb, sl < 0.5 ? 0.62 : sl < 3.5 ? 0.88 : sl < 5.5 ? 0.6 : sl < 7.5 ? 0.7 : 0.25);\n' +
          (loin ? 'if (sl > 2.5 && sl < 3.5 && pl0.a > 0.5 && position.y < 5.5) cl.rgb = pl0.rgb; if (sl < 0.5 && lire(57.0).a > 0.5 && abs(position.z) > 1.2 && position.y > 7.4 && position.y < 13.0) cl.rgb = pl1.rgb;\n' : '') + // de loin : mollets nus en short, manches longues
          'vTon = cl.rgb * aTon.y; vTon2 = pl2.rgb * aTon.y; vLoc = position; vInfo = vec2(abs(sl - 1.0) < 0.5 ? pl2.a : 0.0, cl.a);\n' + (loin ? '' : CORPS.SORTIE + 'vUvH = aUv;\n') +
          (loin ? 'if (pl1.a > 0.5) transformed = vec3(0.0, -9000.0, 0.0);\n' : '')));
      sh.fragmentShader = (loin ? '' : CORPS.DECL_P + 'uniform sampler2D tHum; uniform sampler2D tFleur; varying vec2 vUvH;\n') + 'varying vec3 vTon; varying vec3 vTon2; varying vec3 vLoc; varying vec2 vInfo;\n' + sh.fragmentShader
        .replace('#include <color_fragment>',
          'float mo = floor(vInfo.x + 0.5), mq = 0.0; vec3 tt = vTon;\n' + (
          'if (mo > 0.5) {\n' +
          ' if (mo < 1.5) mq = smoothstep(0.42, 0.5, abs(fract(vLoc.y * 0.95) - 0.5) + 0.21);\n' +
          (loin ? ' else if (mo < 2.5) mq = 0.3;\n' : ' else if (mo < 2.5) { vec2 fl = texture2D(tFleur, vec2(mix(vLoc.z, vLoc.x, smoothstep(0.55, 0.8, abs(normalize(vNl).z))) * 0.27, vLoc.y * 0.27)).rg; mq = clamp(fl.r + fl.g * (1.0 - fl.r) * 0.42, 0.0, 1.0); }\n') +
          ' else if (mo < 3.5) { vec2 u = fract(vec2(vLoc.z + vLoc.x * 0.6, vLoc.y) * 0.95); mq = 0.42 * (step(0.55, u.x) + step(0.55, u.y)); }\n' +
          ' else if (mo < 4.5) mq = step(12.35, vLoc.y) * step(vLoc.y, 13.15);\n' +
          ' else if (mo < 5.5) {\n' + // veste du joueur : bandes de manches et emblème de vague dans le dos
          '  mq = step(2.02, abs(vLoc.z)) * (1.0 - smoothstep(0.13, 0.17, abs(vLoc.x))) * step(vLoc.y, 14.3);\n' +
          '  if (vLoc.x < -0.3 && abs(vLoc.z) < 1.6) { vec2 e = vec2(vLoc.z, vLoc.y - 12.75); float r = length(e), an = 1.0 - smoothstep(0.06, 0.1, abs(r - 1.02)); float w = 1.0 - smoothstep(0.08, 0.12, abs(mod(e.y + 0.16 * sin(e.x * 6.0) + 0.2, 0.44) - 0.22)); mq = max(mq, max(an, w * step(r, 0.86) * step(e.y, 0.22))); mq = max(mq, (1.0 - smoothstep(0.24, 0.28, length(e - vec2(0.0, 0.46))))); }\n' +
          ' } else mq = 1.0 - smoothstep(0.16, 0.2, length(fract(vec2(atan(vLoc.z, vLoc.x) * 2.2, vLoc.y * 1.2)) - 0.5));\n' +
          ' tt = mix(tt, vTon2, mq);\n}\n') +
          (loin ? '' :
          'if (vUvH.x > -0.5) {\n' + // humains : détail lu dans l'atlas, couleur venue de la palette
          ' float gs = floor(vSl + 0.5); vec4 tx = texture2D(tHum, vUvH, -0.4); gr = 0.9; gl = 0.04;\n' +
          ' if (gs < 0.5) { tt *= pow(max(tx.rgb * 2.0, 0.0), vec3(2.2)); float ba = clamp(vSl * 2.5 * vExt.x, 0.0, 0.85); tt = mix(tt, vTon2 * 0.7, clamp(-vSl * 2.5, 0.0, 0.92)); tt = mix(tt, vTon2 * 0.6 + tt * 0.18, ba * 0.8); gr = 0.56; gl = 0.06; }\n' +
          ' else if (gs > 8.5 && gs < 9.5) { if (vExt.x < 0.5) { tt = mix(vec3(pow(tx.r, 2.2) * 0.75), vTon2 * pow(tx.r, 1.4) * 4.0, tx.g); gr = 0.16; } }\n' +
          ' else { float l = pow(max(tx.r * 2.0, 0.0), 2.2); if (gs > 5.5 && gs < 6.5) { if (tx.g < 0.3) discard; tt = tt * (0.35 + 1.05 * l) + 0.01 * l; gr = 0.74; gl = 0.04; } else if ((gs > 3.5 && gs < 5.5)) { tt *= 0.25 + 0.75 * l; gr = 0.55; } else tt *= mix(1.0, l, 0.9); }\n' +
          '} else ' + CORPS.pixel(fin)) + 'diffuseColor.rgb *= tt;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gr;').replace('#include <normal_fragment_maps>', fin ? CORPS.RELIEF : '#include <normal_fragment_maps>')
        .replace('#include <emissivemap_fragment>', lambert ? '' : 'float lis = 1.0 - max(0.0, dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += (tt * gl + 0.003) * lis * lis * lis;');
    };
    m.customProgramCacheKey = function () { return 'gtc-persos-' + cle; }; return m;
  }
  var matN = habiller(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, side: THREE.DoubleSide }), 'n', false), matB = habiller(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'b', false, true); // deux faces : mèches de cheveux
  var matNp = habiller(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }), 'np', false, false, true), matBp = habiller(new THREE.MeshLambertMaterial({}), 'bp', false, true, true);
  var matL = habiller(new THREE.MeshLambertMaterial({}), 'l', true, true), matO = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  matO.onBeforeCompile = function (sh) { sh.uniforms.tOs = { value: tex }; sh.vertexShader = TETE_V + sh.vertexShader.replace('#include <begin_vertex>', 'os();\n' + PLACE); };
  matO.customProgramCacheKey = function () { return 'gtc-persos-ombre'; };

  /* ================= pièces ================= */
  var pieces = [], IDX = {}, reste = 0;
  function forme(p, fin) { // construite au premier besoin, une fois par finesse
    if (!p.f[fin]) { DET = fin ? 1 : 0.64; p.f[fin] = p.faire(); if (p.petit) { var T3 = p.f[fin].index.count / 3; p.f[fin] = ranger(p.f[fin]); p.f[fin].tri = T3; } else { p.f[fin].setAttribute('aRang', p.r); p.f[fin].instanceCount = 0; } DET = 1; }
    p.g = p.f[fin]; if (!p.petit) p.m.geometry = p.g;
  }
  var petits = (function () { // l'appel unique des petites pièces
    var g = new THREE.InstancedBufferGeometry(), v = new Float32Array(PQ * 3), k, a = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 2), 2); for (k = 0; k < PQ; k++) v[k * 3] = k; a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('aPc', a); g.instanceCount = 0;
    var m = new THREE.Mesh(g, matNp); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.receiveShadow = true; m.name = 'persos-petits'; scene.add(m); return { m: m, g: g, a: a, t: a.array, n: 0 };
  })();
  function piece(nom, faire, mat, tard, petit) { // tard : construite quand quelqu'un la porte
    if (petit) { IDX[nom] = pieces.length; var pp = { petit: true, nom: nom, g: null, n: 0, f: [null, null], faire: faire }; pieces.push(pp); if (!tard) forme(pp, ctx.q.niveau > 1 ? 1 : 0); return; }
    var rang = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); rang.setUsage(THREE.DynamicDrawUsage);
    var m = new THREE.Mesh(undefined, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.receiveShadow = true; m.castShadow = false; m.name = 'persos-' + nom; scene.add(m);
    IDX[nom] = pieces.length; var p = { m: m, g: null, r: rang, a: rang.array, n: 0, f: [null, null], faire: faire }; pieces.push(p); if (!tard) forme(p, ctx.q.niveau > 1 && nom !== 'simple' ? 1 : 0);
  }
  function viaGeo(f, x) { return function () { var g = new Geo(); f(g, x || ''); return g.fin(); }; }
  piece('simple', faireSimple, matL); pieces[0].m.castShadow = true; pieces[0].m.customDepthMaterial = matO;
  /* Chaque pièce du corps existe en deux finesses : « nom » de près, « nom~ » au loin (autre nom dans la liste, même personne). */
  function double_(nom, pres, loin) { piece(nom, pres, matN, true); piece(nom + '~', loin, matN, true); pieces[IDX[nom]].loin = IDX[nom + '~']; }
  CO.noms.forEach(function (k) { double_(k, hum(k), hum(k + '~')); });
  ['', 'F'].forEach(function (x) {
    Object.keys(HAUTS).forEach(function (k) { double_(k + x, faireHaut(k, x, ''), faireHaut(k, x, k === 'robe' || k === 'uniforme' || k === 'gilet' ? '' : '~')); });
    ['pantalon', 'short', 'jambes'].forEach(function (k) { double_(k + x, hum(k + x), hum(k + x + '~')); });
  });
  var POILS = { court: 'court', degrade: 'degrade', volume: 'mi', long: 'long', chignon: 'mi', carre: 'carre', tresses: 'tresse', queue: 'queue' };
  Object.keys(POILS).forEach(function (k) { double_(k, hum('poil_' + POILS[k]), hum('poil_' + POILS[k] + '~')); });
  Object.keys(COIFFES).forEach(function (k) { piece(k, viaGeo(COIFFES[k]), null, false, true); }); Object.keys(OBJETS).forEach(function (k) { piece(k, viaGeo(OBJETS[k]), null, false, true); });
  var GRANDS = { debardeur: 1, sweat: 1, doudoune: 1, manteau: 1, fanfare: 1 }; // hauts entiers de la garde-robe : une pièce par sexe
  Object.keys(GARDE).forEach(function (k) {
    if (!GRANDS[k]) piece(k, viaGeo(GARDE[k]), null, true, true);
    else if (k !== 'debardeur') ['', 'F'].forEach(function (x) { piece(k + x, viaGeo(GARDE[k], x), matN, true); });
  });
  /* Époques (GTC3D.epoques, voir epoque-80.js) : visages, vêtements et objets de plus, portés seulement dans les régions de cette époque. */
  var EPOQUES = GTC3D.epoques || {}, LONGUES = []; function epoque() { return EPOQUES[V.region().epoque.style] || null; }
  Object.keys(EPOQUES).forEach(function (k) { if (EPOQUES[k].personnes) EPOQUES[k].personnes({ piece: function (nom, f, manches, grand) { piece(nom, viaGeo(f), grand ? matN : null, true, !grand); if (manches) LONGUES.push(nom); }, crane: crane, pastille: pastille, tube: tube, tubeX: tubeX, bille: bille, boite: boite, buste: buste, bras: bras, deuxBras: deuxBras, col: col, ceinture: ceinture, jambes: jambes, calotte: calotte, boucle: boucle, nuque: nuque, meche: meche, teinter: teinter, mel: mel, doux: doux, borne: borne, TX: TX, TY: TY, RACINE: RACINE, chaussure: chaussure, g2: g2, detail: OUTILS.detail, OS: OUTILS.OS, COL: OUTILS.COL }); });
  /* tache de contact sous les pieds */
  var tacheM = (function () {
    var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), d = x.createRadialGradient(32, 32, 2, 32, 32, 31); d.addColorStop(0, 'rgba(0,0,0,.5)'); d.addColorStop(0.45, 'rgba(0,0,0,.3)'); d.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 64);
    var g = new THREE.PlaneGeometry(1, 1); g.rotateX(-PI / 2);
    var m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MAX);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.name = 'persos-contact'; scene.add(m); return m;
  })();

  /* balles des jongleurs : positions calculées avec la pose */
  var MAXB = 12, nB = 0, ballesM = (function () {
    var m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), MAXB), c = new THREE.Color(), i; for (i = 0; i < MAXB; i++) m.setColorAt(i, c.set(['#D0263A', '#E0A81E', '#1F8FB8'][i % 3]).convertSRGBToLinear());
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.visible = false; m.name = 'persos-balles'; scene.add(m); return m;
  })(), ba = ballesM.instanceMatrix.array;
  function balle(x, y, z, r) { // (x, y, z) dans le repère de la poitrine
    if (nB >= MAXB) return; var k = nB++ * 16, T = POI * 12; ba[k] = ba[k + 5] = ba[k + 10] = r; ba[k + 15] = 1; ba[k + 12] = M[T] * x + M[T + 1] * y + M[T + 2] * z + M[T + 3]; ba[k + 13] = M[T + 4] * x + M[T + 5] * y + M[T + 6] * z + M[T + 7]; ba[k + 14] = M[T + 8] * x + M[T + 9] * y + M[T + 10] * z + M[T + 11];
  }

  /* ================= apparence stable ================= */
  var teintes = {}, tmpC = new THREE.Color();
  function lin(hex) { // couleur linéaire, claire adoucie pour éviter la surexposition ; gardée en mémoire
    var c = teintes[hex]; if (c) return c;
    try { tmpC.set(hex); } catch (e) { tmpC.set('#888888'); } tmpC.convertSRGBToLinear();
    var l = tmpC.r * 0.3 + tmpC.g * 0.55 + tmpC.b * 0.15, k = l > 0.42 ? 0.42 / l + (l - 0.42) * 0.25 : 1; l *= 0.1; return (teintes[hex] = [(tmpC.r * 0.9 + l) * k * 0.86, (tmpC.g * 0.9 + l) * k * 0.86, (tmpC.b * 0.9 + l) * k * 0.86]);
  }
  var graine = 1; function alea() { graine = (graine * 16807) % 2147483647; return graine / 2147483647; }
  function choix(t) { return t[Math.floor(alea() * t.length) % t.length]; }
  function semer(id) { var s = String(id), h = 7; for (var i = 0; i < s.length; i++) { h = (h ^ s.charCodeAt(i)) >>> 0; h = (h * 16777) % 4294967296; h = (h ^ h >>> 13) >>> 0; h = (h ^ h << 7) >>> 0; h = (h ^ h >>> 17) >>> 0; } graine = h % 2147483646 + 1; alea(); alea(); }
  var CHEVEUX = ['#17110F', '#1E1512', '#2E1D14', '#4A2D1A', '#6A4526', '#9A7040', '#7D7A78', '#74321C', '#B79A62', '#235A66'];
  var JEANS = ['#22304A', '#2A2B34', '#4B4036', '#6E6350', '#3B4A60', '#24382F', '#5A5A60', '#6B3D34'], SHORTS = ['#5F6B4C', '#2D4764', '#7C6A4E', '#3A3A44', '#7A3B3B', '#2F6B68'];
  var CHAUSSURES = ['#C9C4BA', '#22222A', '#5A3620', '#8A2F2F', '#2C4A6B', '#7A776F'], SACS = ['#5B3A22', '#26303F', '#7A2E3A', '#4C5A35', '#B0802F', '#3A3044'], SECONDES = ['#D8D2C4', '#20242E', '#C9A24A', '#7F2B36', '#2B5F70', '#C8794A'];
  function apparence(id, genre, p) {
    semer(id); var A = { haut: 'tshirt', bas: 'pantalon', coiffe: 'court', objs: [], motif: 0, h: 1, gros: 1, epa: 1, han: 1, ven: 1, mem: 1, tet: 1, tel: 0, fuite: 0, all: 1, roul: 1, col: p.col, skin: p.skin, tenue: p.tenue || null, x: null };
    var fem = alea() < 0.5, cheveux = choix(CHEVEUX), jean = choix(JEANS), chaus = choix(CHAUSSURES), sem = '#C2BDB2', sec = choix(SECONDES), acc = choix(SACS), iris = choix(['#2B1A10', '#3A2413', '#3A4E62', '#46553F', '#1B1410']);
    var peau = p.skin || choix(['#F1C27D', '#E0AC69', '#C68642', '#8D5524', '#FFDBAC']), haut = p.col || '#5BC0EB';
    A.h = (fem ? 0.945 : 0.99) + (alea() - 0.5) * 0.09; A.gros = 0.94 + alea() * alea() * 0.26; A.epa = fem ? 0.89 : 1 + alea() * 0.06; A.han = (fem ? 1.05 : 0.98) * (0.6 + A.gros * 0.4); A.ven = 1 + Math.max(0, A.gros - 1.05) * 0.9; A.mem = (fem ? 0.9 : 1) * (0.55 + A.gros * 0.45); A.tet = 0.875 + alea() * 0.02;
    A.all = 0.85 + alea() * 0.35; A.roul = 0.7 + alea() * 0.7; A.fuite = Math.floor(alea() * 3); A.fem = fem;
    if (genre === 'joueur' || genre === 'moi') {
      A.haut = 'veste'; A.coiffe = 'degrade'; A.motif = 5; A.h = 1.01; A.gros = 1.04; A.epa = 1.07; A.han = 0.98; A.ven = 0.97; A.mem = 1.02; A.tet = 0.88; A.all = 1; A.roul = 1; A.fem = false;
      cheveux = '#1A1210'; jean = '#18213A'; chaus = '#D6D2C8'; sem = '#D8D4CA'; sec = '#DAD3C2'; peau = p.skin || '#E0AC69'; iris = '#2B1A10';
    } else if (genre === 'mate') {
      A.haut = 'veste'; A.coiffe = choix(['casquette', 'volume', 'bonnet', 'chignon', 'court']); A.motif = 4; jean = '#20283C'; sec = '#22242E'; acc = p.col; chaus = '#C9C4BA'; A.h = 0.99; A.gros = 1; A.ven = 1;
    } else if (genre === 'swat') { A.haut = 'gilet'; A.coiffe = 'casque'; haut = '#1B2130'; acc = '#10141E'; sec = '#C98A2B'; jean = '#1A202E'; chaus = '#14151A'; sem = '#0E0F13'; A.h = 1.03; A.gros = 1.1; A.epa = 1.08; A.ven = 1; A.mem = 1.08; }
    else if (genre === 'cop') { A.haut = 'uniforme'; A.coiffe = 'kepi'; acc = '#152238'; haut = '#1F4A78'; sec = '#D9A23C'; jean = '#141C2C'; chaus = '#111216'; sem = '#0E0F13'; if (alea() < 0.35) A.objs.push('lunettes'); A.gros = Math.min(A.gros, 1.15); }
    else if (genre === 'gang' || genre === 'guard') {
      var g = p.gang; acc = p.col; A.haut = choix(['veste', 'tshirt', 'veste']); jean = choix(['#1B1C24', '#26282F', '#2C2A35']); chaus = choix(['#1A1A20', '#C9C4BA']); sec = '#15161C'; A.gros += 0.05;
      if (g === 'dorval') { A.haut = 'veste'; haut = '#1C1D26'; sec = '#B8862B'; jean = '#1C1D26'; A.coiffe = choix(['court', 'degrade']); A.objs.push('lunettes'); chaus = '#111216'; }
      else if (g === 'viperes') { A.coiffe = choix(['bonnet', 'capuche', 'casquette']); A.objs.push('foulard'); A.motif = choix([0, 7]); }
      else { A.coiffe = 'bandana'; A.motif = choix([1, 0, 4]); if (alea() < 0.4) A.objs.push('lunettes'); }
      if (genre === 'guard' && A.objs.indexOf('lunettes') < 0 && g !== 'viperes') A.objs.push('lunettes');
    } else if (genre === 'mama') { A.haut = 'robe'; A.bas = 'short'; jean = haut; A.coiffe = 'turban'; A.motif = 2; acc = '#E8A33A'; sec = '#E3B04B'; A.h = 0.96; A.gros = 1.22; A.ven = 1.12; A.han = 1.14; A.epa = 0.95; A.fem = true; chaus = '#B0802F'; }
    else if (genre === 'ribaud') { A.haut = 'chemise'; A.coiffe = 'casquette'; cheveux = '#7D7A78'; acc = '#2B4A66'; sec = '#C9C4BA'; jean = '#2B3C55'; A.gros = 1.25; A.ven = 1.22; A.h = 0.97; A.fem = false; }
    else if (genre === 'zezette') { A.haut = 'veste'; A.coiffe = 'capuche'; cheveux = '#235A66'; sec = '#1D2230'; jean = '#1D2230'; A.objs.push('lunettes', 'sacoche'); A.h = 0.93; A.gros = 0.94; A.fem = true; }
    else if (genre === 'mollet') { A.haut = 'chemise'; A.coiffe = 'kepi'; haut = '#5B5344'; sec = '#A9BBD0'; acc = '#152238'; jean = '#3A3A44'; A.gros = 1.12; A.ven = 1.15; A.fem = false; }
    else if (genre === 'baron') { A.haut = 'veste'; A.coiffe = 'hautdeforme'; haut = '#2A1C36'; sec = '#D0A03A'; acc = '#1B1424'; cheveux = '#9A9690'; jean = '#1E1A28'; chaus = '#111216'; A.h = 1.02; A.gros = 1.05; A.fem = false; }
    else if (genre === 'ondine') { A.haut = 'veste'; A.coiffe = 'kepi'; cheveux = '#2E1D14'; haut = '#1C6E68'; sec = '#D8D2C4'; acc = '#C9C4BA'; jean = '#1C2A44'; chaus = '#22222A'; A.h = 0.99; A.gros = 1; A.fem = true; }
    else if (genre === 'pelagie') { A.haut = 'veste'; A.coiffe = 'bonnet'; cheveux = '#74321C'; acc = '#6B2F8A'; sec = '#D8D2C4'; jean = '#2A2B34'; A.objs.push('lunettes', 'sacoche'); A.h = 0.94; A.gros = 0.95; A.fem = true; }
    else if (genre === 'parpaing') { A.haut = 'veste'; A.coiffe = 'chantier'; acc = '#C98A1E'; cheveux = '#4A2D1A'; sec = '#20242E'; jean = '#3A3A44'; chaus = '#5A3620'; A.h = 1.02; A.gros = 1.14; A.epa = 1.02; A.fem = true; }
    else if (genre === 'mime') { peau = '#D8D6D2'; A.haut = 'veste'; A.motif = 1; haut = '#C9C7C2'; sec = '#15161C'; jean = '#15161C'; chaus = '#111216'; sem = '#111216'; A.haut = 'tshirt'; A.coiffe = 'bonnet'; acc = '#A11D2C'; cheveux = '#17110F'; A.gros = 0.94; A.ven = 0.95; }
    else if (genre === 'voleur') { A.haut = 'tshirt'; A.motif = 1; haut = '#1C1D26'; sec = '#B9B4AA'; jean = '#1B1C24'; acc = '#15161C'; A.coiffe = 'bonnet'; A.objs.push('foulard'); chaus = '#22222A'; A.gros = 0.98; A.ven = 1; }
    else if (genre === 'touriste') { A.haut = 'chemise'; A.motif = 2; sec = '#E3C04B'; A.bas = 'short'; jean = '#7C6A4E'; A.coiffe = 'chapeau'; acc = '#B08D55'; A.objs.push('lunettes', 'sacoche'); chaus = '#5A3620'; A.gros = 1.16; A.ven = 1.14; A.fem = false; }
    else if (genre === 'mamie') { A.haut = 'robe'; A.bas = 'short'; jean = haut; A.motif = choix([2, 7]); sec = '#D8D2C4'; A.coiffe = choix(['chignon', 'volume']); cheveux = choix(['#9A9690', '#B5AFB8', '#8E86A0']); acc = '#A8507A'; A.objs.push('lunettes'); A.h = 0.88; A.gros = 1.16; A.ven = 1.1; A.han = 1.1; A.epa = 0.9; A.fem = true; }
    else if (genre === 'musicien') { A.haut = 'uniforme'; A.coiffe = 'kepi'; haut = '#B8283A'; sec = '#C9962E'; acc = '#B8283A'; jean = '#C4C0B4'; chaus = '#111216'; sem = '#0E0F13'; A.gros = Math.min(A.gros, 1.12); }
    else if (genre === 'enfant') { // tête plus grande, membres courts
      A.haut = 'tshirt'; A.bas = 'short'; A.motif = 1; sec = '#D8D2C4'; jean = choix(SHORTS); A.coiffe = choix(['casquette', 'volume', 'court']); acc = '#A8322F'; A.objs.push('sacdos'); A.h = 0.66; A.gros = 1.02; A.epa = 0.9; A.han = 0.98; A.ven = 1; A.mem = 0.96; A.tet = 1.16; A.enfant = true;
    }
    else { // passants
      var r = alea(); A.coiffe = fem ? choix(['long', 'chignon', 'carre', 'tresses', 'volume', 'chapeau', 'long', 'court']) : choix(['court', 'degrade', 'casquette', 'volume', 'bonnet', 'chapeau', 'court', 'tresses']);
      if (fem) A.haut = r < 0.34 ? 'robe' : r < 0.6 ? 'tshirt' : r < 0.8 ? 'veste' : 'chemise'; else A.haut = r < 0.42 ? 'tshirt' : r < 0.74 ? 'chemise' : 'veste';
      A.bas = A.haut === 'robe' ? 'short' : alea() < (A.haut === 'veste' ? 0.08 : 0.42) ? 'short' : 'pantalon'; if (A.bas === 'short') jean = choix(SHORTS); if (A.haut === 'robe') jean = haut;
      A.motif = A.haut === 'tshirt' ? choix([0, 0, 1, 4]) : A.haut === 'chemise' ? choix([2, 3, 0, 2, 2]) : A.haut === 'robe' ? choix([0, 2, 7, 1]) : 0;
      r = alea(); if (r < 0.2) A.objs.push('sacdos'); else if (r < 0.42) A.objs.push('sacoche'); if (alea() < 0.3) A.objs.push('lunettes');
      r = alea(); A.tel = r < 0.12 ? 1 : r < 0.26 ? 2 : r < 0.38 ? 3 : 0; // 1 appel, 2 message, 3 selfie à l'arrêt
      if (A.coiffe === 'casquette' || A.coiffe === 'bonnet') { if (A.objs.indexOf('sacdos') < 0) acc = choix(['#7A2E3A', '#26303F', '#2F6B68', '#B0802F']); } else if (A.coiffe === 'chapeau') { acc = '#B08D55'; if (A.objs[0] === 'sacdos') A.objs[0] = 'sacoche'; }
      /* métiers de la rue (champ absent chez l'invité en coop : il voit une tenue ordinaire) */
      if (p.role === 'eboueur') { A.haut = 'veste'; A.bas = 'pantalon'; A.coiffe = 'casquette'; A.motif = 0; A.objs = []; haut = '#D8641E'; sec = '#C9C48A'; acc = '#D8641E'; jean = '#2B3C55'; chaus = '#22222A'; A.tel = 0; }
      else if (p.role === 'livreur') { A.haut = 'chemise'; A.bas = 'pantalon'; A.coiffe = 'casquette'; A.motif = 0; A.objs = []; acc = haut; jean = '#4B3A2A'; chaus = '#22222A'; A.tel = 0; }
      else if (p.role === 'marchand') { A.haut = 'chemise'; A.bas = 'pantalon'; A.coiffe = alea() < 0.6 ? 'chapeau' : 'bonnet'; A.motif = 3; A.objs = []; sec = '#D8D2C4'; acc = '#B08D55'; }
      else if (p.role === 'musicien') { A.haut = 'veste'; A.bas = 'pantalon'; A.coiffe = 'chapeau'; A.motif = 0; A.objs = alea() < 0.6 ? ['lunettes'] : []; sec = '#1C1D26'; acc = '#2A2B34'; jean = '#1C1D26'; }
      else if (p.role === 'jogging') { A.haut = 'tshirt'; A.bas = 'short'; A.motif = 4; A.objs = []; if (A.coiffe === 'chapeau' || A.coiffe === 'bonnet') A.coiffe = 'court'; jean = '#26303F'; chaus = '#C9C4BA'; A.gros = Math.min(A.gros, 1.08); A.tel = 0; }
    }
    if (genre === 'motard') { A.coiffe = 'casque'; A.haut = 'veste'; A.bas = 'pantalon'; A.motif = 0; A.objs = []; acc = choix(['#8A2F2F', '#26303F', '#B0802F', '#C9C4BA']); jean = '#23252E'; }
    if (p.tenue && typeof BetonScene !== 'undefined') { var hb = habit(A, p.tenue, p); peau = hb.peau; haut = hb.haut; sec = hb.sec; jean = hb.jean; chaus = hb.chaus; sem = hb.sem; cheveux = hb.chev; acc = hb.acc; }
    var EP = (genre === 'civ' || genre === 'passant' || genre === 'touriste' || genre === 'mamie') && epoque(); if (EP && EP.tenue) { var te = { peau: peau, haut: haut, sec: sec, jean: jean, chaus: chaus, sem: sem, chev: cheveux, acc: acc, iris: iris, sac: '#5B3A22', gar: '#D8D2C4', lun: '#15161C' }; EP.tenue(A, p, te, choix, alea); peau = te.peau; haut = te.haut; sec = te.sec; jean = te.jean; chaus = te.chaus; sem = te.sem; cheveux = te.chev; acc = te.acc; iris = te.iris; A.x = [te.lun, te.sac, te.gar]; }
    /* Visage, âge, corpulence, matière des vêtements : tirage à part, le même pour tous les joueurs d'une partie. */
    semer(id + 'corps'); var passant = genre === 'civ' || genre === 'passant' || genre === 'touriste', r1 = alea(), r2 = alea(), r3 = alea(), age = genre === 'mamie' || genre === 'ribaud' || genre === 'baron' || p.cl80 === 'retraite' ? 1 : passant && !p.cl80 && r1 < 0.2 ? 0.75 + r2 * 0.25 : passant ? r2 * 0.3 : 0.1;
    if (A.age != null) age = A.age; A.age = age; if (passant && !p.tenue && !p.cl80) { if (age > 0.6) { A.h *= 0.965; A.epa *= 0.96; A.ven += 0.05; A.all *= 0.82; if (cheveux !== '#7D7A78') cheveux = choix(['#8E8A86', '#A39E98', '#6E6A68', '#B0AAA2']); } if (r3 < 0.12) { A.gros *= 1.14; A.ven += 0.12; A.han *= 1.06; } else if (r3 > 0.78) { A.gros *= 0.93; A.mem *= 0.92; A.h *= 1.015; } else if (r3 > 0.62 && !A.fem) { A.epa *= 1.07; A.mem *= 1.07; } }
    A.voute = age > 0.6 ? 0.1 + 0.08 * r3 : (r2 - 0.4) * 0.05; if (!A.tete || !CO.visages[A.tete]) A.tete = (A.fem || A.enfant ? 'teteF' : 'teteH') + (age > 0.6 ? 3 : r1 * 97 % 1 < 0.55 ? 1 : 2); A.large = 0.945 + r2 * 0.05; A.long = 0.985 + r3 * 0.05;
    A.barbe = A.fem || A.enfant ? 0 : genre === 'joueur' || genre === 'moi' ? 0.34 : p.cl80 ? 0.3 : r3 < 0.3 ? 0.95 : 0.12 + r2 * 0.45; A.fard = A.fem && !A.enfant ? 0.25 + r3 * 0.6 : 0;
    var x = A.fem && !A.enfant ? 'F' : '', nue = A.haut === 'robe' || A.objs.indexOf('jupePlis') >= 0;
    if (A.coiffe === 'chignon') A.objs.push('chignonB');
    A.it = IDX[A.tete]; A.objs = A.objs.map(function (o) { return IDX[o]; }); A.ih = IDX[A.haut + x] != null ? IDX[A.haut + x] : IDX[A.haut]; var bn = nue ? 'jambes' : A.bas; A.ib = IDX[bn + x] != null ? IDX[bn + x] : IDX[bn]; A.ic = IDX[A.coiffe];
    var pal = [peau, haut, sec, jean, chaus, sem, cheveux, acc, iris, '#D9D5CC'], i, c, l; A.pal = new Float32Array(56);
    for (i = 0; i < 10; i++) { c = lin(pal[i] || '#888888'); if (!i) { l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; c = [(c[0] * 0.86 + l * 0.14) * 0.92, (c[1] * 0.86 + l * 0.14) * 0.79, (c[2] * 0.86 + l * 0.14) * 0.74]; } // carnation moins orangée
      A.pal[i * 4] = c[0]; A.pal[i * 4 + 1] = c[1]; A.pal[i * 4 + 2] = c[2]; }
    if (A.x) for (i = 0; i < 3; i++) { c = lin(A.x[i]); A.pal[40 + i * 4] = c[0]; A.pal[41 + i * 4] = c[1]; A.pal[42 + i * 4] = c[2]; }
    /* teintes passées par le soleil et les lavages ; bien moins pour les tenues qui servent à reconnaître quelqu'un */
    c = passant ? 0.46 : genre === 'joueur' || genre === 'moi' || genre === 'mate' ? 0.14 : 0.2; [1, 2, 3, 7].forEach(function (k) { var o = k * 4, l = A.pal[o] * 0.3 + A.pal[o + 1] * 0.59 + A.pal[o + 2] * 0.11; for (var j = 0; j < 3; j++) A.pal[o + j] = (l + (A.pal[o + j] - l) * (1 - c)) * (1 - c * 0.3); });
    var TIS = { robe: 4, veste: 1, chemise: 1, uniforme: 1, gilet: 2, doudoune: 2, manteau: 3, fanfare: 1 }; A.pal[19] = A.fem && !A.enfant ? 0.75 + r2 * 0.35 : 0; A.pal[23] = Math.max(0, Math.min(0.75, (A.ven - 1) * 2.2 + (age > 0.6 && !A.fem ? 0.2 : 0))); A.pal[27] = A.tissuH != null ? A.tissuH : TIS[A.haut] || 0; A.pal[31] = A.tissuB != null ? A.tissuB : A.haut === 'robe' ? 4 : genre === 'cop' || genre === 'swat' || genre === 'baron' ? 1 : 0; A.pal[35] = 0; A.pal[39] = CO.visages[A.tete].c; A.pal[52] = A.barbe; A.pal[53] = age; A.pal[54] = A.fard; A.pal[55] = r1 * 7 % 1;
    A.pal[3] = 1; A.pal[11] = A.motif; return A;
  }

  /* ================= calcul du squelette ================= */
  var M = new Float64Array(19 * 12), S3 = new Float64Array(NOS * 3); // matrices 3 × 4 en lignes ; échelles par os
  function osE(d, s, x, y, z, lac, rou, tan) { // tourne : lacet (Y), roulis (X), tangage (Z)
    var cy = Math.cos(lac), sy = Math.sin(lac), cr = Math.cos(rou), sr = Math.sin(rou), cp = Math.cos(tan), sp = Math.sin(tan);
    poserM(d, s, x, y, z, cp * cy + sp * sy * sr, sp * cr, -cp * sy + sp * cy * sr, -sp * cy + cp * sy * sr, cp * cr, sp * sy + cp * cy * sr, sy * cr, -sr, cy * cr);
  }
  /* x*, y*, z* : colonnes de la rotation locale */
  function poserM(d, s, x, y, z, xx, xy, xz, yx, yy, yz, zx, zy, zz) {
    d *= 12; s *= 12;
    for (var r = 0; r < 12; r += 4) {
      var a = M[s + r], b = M[s + r + 1], c = M[s + r + 2];
      M[d + r] = a * xx + b * xy + c * xz; M[d + r + 1] = a * yx + b * yy + c * yz; M[d + r + 2] = a * zx + b * zy + c * zz; M[d + r + 3] = a * x + b * y + c * z + M[s + r + 3];
    }
  }
  function osD(d, s, x, y, z, dx, dy, dz, fx, fy, fz) { // os pendu le long de (dx, dy, dz), face avant vers f
    var yx = -dx, yy = -dy, yz = -dz, k = fx * yx + fy * yy + fz * yz; fx -= k * yx; fy -= k * yy; fz -= k * yz; k = Math.sqrt(fx * fx + fy * fy + fz * fz);
    if (k < 1e-4) { fx = 1; fy = 0; fz = 0; } else { fx /= k; fy /= k; fz /= k; }
    poserM(d, s, x, y, z, fx, fy, fz, yx, yy, yz, fy * yz - fz * yy, fz * yx - fx * yz, fx * yy - fy * yx);
  }
  var bout = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, hx: 0, hy: 0, hz: 0 };
  /* Bras ou jambe : articulation j vers cible t, le coude ou genou pointe vers p. sens : 1 genou, -1 coude. */
  function membre(par, o1, o2, jx, jy, jz, tx, ty, tz, L1, L2, px, py, pz, sens) {
    var dx = tx - jx, dy = ty - jy, dz = tz - jz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, dm = L1 + L2 - 0.02; dx /= d; dy /= d; dz /= d; d = borne(d, 1, dm);
    var k = px * dx + py * dy + pz * dz; px -= k * dx; py -= k * dy; pz -= k * dz; k = Math.sqrt(px * px + py * py + pz * pz); if (k < 1e-4) { px = 0; py = 0; pz = 1; k = 1; } px /= k; py /= k; pz /= k;
    var ca = borne((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca), ux = dx * ca + px * sa, uy = dy * ca + py * sa, uz = dz * ca + pz * sa, ex = jx + ux * L1, ey = jy + uy * L1, ez = jz + uz * L1;
    var bx = jx + dx * d, by = jy + dy * d, bz = jz + dz * d, vx = (bx - ex) / L2, vy = (by - ey) / L2, vz = (bz - ez) / L2;
    osD(o1, par, jx, jy, jz, ux, uy, uz, px * sens, py * sens, pz * sens); osD(o2, par, ex, ey, ez, vx, vy, vz, px * sens, py * sens, pz * sens);
    bout.x = bx; bout.y = by; bout.z = bz; bout.dx = vx; bout.dy = vy; bout.dz = vz; bout.hx = px * sens; bout.hy = py * sens; bout.hz = pz * sens;
  }

  /* ---------- pose courante (un seul objet réutilisé) ---------- */
  var P = {
    px: 0, py: 0, pz: 0, pr: 0, pl: 0, pt: 0, tr: 0, tl: 0, tt: 0, hr: 0, hl: 0, ht: 0,
    dx: 0, dy: 0, dz: 0, da: 0, db: 0, dc: 0, gx: 0, gy: 0, gz: 0, ga: 0, gb: 0, gc: 0,
    ex: 0, ey: 0, ez: 0, ep: 0, el: 0, fx: 0, fy: 0, fz: 0, fp: 0, fl: 0, kd: 0, kg: 0, lib: 0,
    wx: 1, wy: 0, wz: 0, deux: 0, dl: 0, inc: 0, haut: 0, av: 0
  }; // e* = pied droit, f* = pied gauche ; d*, g* = mains ; *a *b *c = direction du coude
  function mD(k, x, y, z, a, b, c) { if (k <= 0) return; P.dx += (x - P.dx) * k; P.dy += (y - P.dy) * k; P.dz += (z - P.dz) * k; P.da += (a - P.da) * k; P.db += (b - P.db) * k; P.dc += (c - P.dc) * k; }
  function mG(k, x, y, z, a, b, c) { if (k <= 0) return; P.gx += (x - P.gx) * k; P.gy += (y - P.gy) * k; P.gz += (z - P.gz) * k; P.ga += (a - P.ga) * k; P.gb += (b - P.gb) * k; P.gc += (c - P.gc) * k; }
  /* même chose, mais x et z sont donnés face au corps alors que le torse a tourné de t */
  function mDt(k, t, x, y, z, a, b, c) { mD(k, x * Math.cos(t) - z * Math.sin(t), y, x * Math.sin(t) + z * Math.cos(t), a, b, c); }
  function mGt(k, t, x, y, z, a, b, c) { mG(k, x * Math.cos(t) - z * Math.sin(t), y, x * Math.sin(t) + z * Math.cos(t), a, b, c); }
  function arme(k, x, y, z) { P.wx += (x - P.wx) * k; P.wy += (y - P.wy) * k; P.wz += (z - P.wz) * k; }
  function torse(k, r, l, t) { P.tr += (r - P.tr) * k; P.tl += (l - P.tl) * k; P.tt += (t - P.tt) * k; }
  function tete(k, r, l, t) { P.hr += (r - P.hr) * k; P.hl += (l - P.hl) * k; P.ht += (t - P.ht) * k; }
  function pieds(k, ex, ey, ez, ep, fx, fy, fz, fp) { P.ex += (ex - P.ex) * k; P.ey += (ey - P.ey) * k; P.ez += (ez - P.ez) * k; P.ep += (ep - P.ep) * k; P.fx += (fx - P.fx) * k; P.fy += (fy - P.fy) * k; P.fz += (fz - P.fz) * k; P.fp += (fp - P.fp) * k; P.el *= 1 - k; P.fl *= 1 - k; }

  /* Longueur du cycle (deux pas) et du trajet du pied au sol selon la vitesse : le pied posé recule exactement à la vitesse réelle. */
  var TV = [0, 15, 30, 50, 80, 115, 185, 260], TC = [6, 13, 20, 26, 36, 46, 64, 80], TS = [3.6, 6.4, 7.8, 8.6, 9.2, 9.8, 11.2, 12];
  function table(T, v) { if (v >= 260) return T[7]; for (var i = 1; i < 8; i++) if (v <= TV[i]) return mel(T[i - 1], T[i], (v - TV[i - 1]) / (TV[i] - TV[i - 1])); return T[7]; }
  var pas = { x: 0, y: 0, p: 0 };
  function foulee(u, duty, S, lev, r) {
    u -= Math.floor(u); var th, om = mel(0.62, 0.95, r), at;
    if (u < duty) {
      var s = u / duty; pas.x = S * (0.5 - s); pas.y = 0; th = s > 0.5 ? -om * (s - 0.5) * (s - 0.5) * 4 : s < 0.2 ? (0.2 - s) * mel(1.3, 0.3, r) : 0; at = 1;
    } else {
      var q = (u - duty) / (1 - duty), e = q * q * (3 - 2 * q); pas.x = -S * 0.5 + S * e; pas.y = lev * Math.sin(PI * Math.pow(q, 0.75)); th = mel(-om - Math.sin(PI * Math.min(1, q * 1.6)) * 0.35 * r, mel(0.26, 0.06, r), doux(q * 1.15)); at = (1 - q) * (1 - q);
    }
    pas.p = th; if (th < 0) { var a = -th; pas.x += (1.9 * (1 - Math.cos(a)) + 0.95 * Math.sin(a)) * at; pas.y += Math.max(0, 1.9 * Math.sin(a) + 0.95 * (Math.cos(a) - 1)) * at; }
  }
  var B4 = [0, 0, 0, 0], B6 = [0, 0, 0, 0, 0, 0];
  function cles(t, T, i) { for (var k = 1; k < T.length; k++) if (t <= T[k][0]) return mel(T[k - 1][i], T[k][i], doux((t - T[k - 1][0]) / (T[k][0] - T[k - 1][0]))); return T[T.length - 1][i]; }
  /* coup de batte : temps, main x y z, direction de la batte, rotation du torse */
  var BATTE = [[0, 1.6, 12.4, 2.4, -0.5, 0.85, 0.15, 0], [0.09, -0.6, 13.6, 2.7, -0.7, 0.55, 0.5, -0.75], [0.2, 4, 12.7, 1.2, 0.85, -0.05, 0.2, 0.05], [0.27, 3.6, 12.4, -1.3, 0.5, -0.1, -0.85, 0.6], [0.36, 1.2, 12.6, -2.6, -0.5, 0.2, -0.85, 0.85], [0.6, 1.6, 12.4, 2.4, -0.5, 0.85, 0.15, 0]];

  function calculer(E, A, o, dt, t) {
    var v = E.v, m = doux(v / 11), r = doux((v - 58) / 55), sp = doux((v - 125) / 60), C = table(TC, v), S = Math.min(table(TS, v), C * 0.62), duty = S / C, ph = E.ph, w2 = 2 * PI * ph, s = Math.sin(t * 1.7 + E.r * 9), s2 = Math.sin(t * 0.53 + E.r * 20), g = E.g;
    var larg = 1.78 * A.epa, rx = E.dm, cx = Math.cos(rx), sx = Math.sin(rx), k, a, q;
    ACCES.on = ACCES.main = 0;
    /* repos */
    P.px = 0; P.py = -0.1 + s * 0.025; P.pz = s2 * 0.34; P.pr = 0; P.pl = s2 * 0.055; P.pt = 0; P.tr = 0.02 - s * 0.012; P.tl = -s2 * 0.035; P.tt = s2 * 0.05; P.hr = -0.03 + s * 0.01; P.hl = 0; P.ht = 0; P.kd = 0.12; P.kg = 0.12;
    P.ex = -0.2; P.ey = 0; P.ez = 1.06; P.ep = 0; P.el = 0.16; P.fx = 0.28; P.fy = 0; P.fz = -1.06; P.fp = 0; P.fl = 0.16; P.inc = 0; P.haut = 0; P.av = 0; P.deux = 0; P.dl = 0; P.wx = 0.5; P.wy = -0.8; P.wz = 0;
    P.dx = 0.5; P.dy = 8.6 + s * 0.03; P.dz = larg + 0.5; P.da = -1; P.db = 0; P.dc = 0.35; P.gx = 0.4; P.gy = 8.6 + s * 0.03; P.gz = -larg - 0.5; P.ga = -1; P.gb = 0; P.gc = -0.35;
    if (E.pose === 1) { mD(1 - m, 0.55, 9.15, larg + 0.3, -1, 0, 0.4); mG(1 - m, 0.55, 9.15, -larg - 0.3, -1, 0, -0.4); } // mains dans les poches
    else if (E.pose === 2) { mG(1 - m, 0.35, 10.7, -larg - 0.45, -0.45, 0, -1); P.pl += 0.05 * (1 - m); } // une main sur la hanche
    /* marche et course */
    if (m > 0.001) {
      var lev = mel(mel(0.75, 3, r), 4.1, sp), am = mel(0.42 * A.all, mel(0.85, 1.05, sp), r), be = mel(0.28, 1.75, r), sw = Math.cos(w2 + 0.25), ret = Math.cos(w2 - 0.35), as = 0.88 + 0.24 * E.r, bob = Math.cos(4 * PI * (ph - duty * 0.5));
      foulee(ph + 0.5, duty, S, lev, r); var ex = pas.x, ey = pas.y, ep = pas.p; foulee(ph, duty, S, lev, r); q = mel(A.fem ? 0.5 : 0.66, 0.42, r); /* pas presque dans l'axe, comme une vraie marche */
      P.ex += (ex - P.ex) * m; P.ey += (ey - P.ey) * m; P.ez += (q - P.ez) * m; P.ep += (ep - P.ep) * m; P.fx += (pas.x - P.fx) * m; P.fy += (pas.y - P.fy) * m; P.fz += (-q - P.fz) * m; P.fp += (pas.p - P.fp) * m; P.el *= 1 - m; P.fl *= 1 - m;
      P.py = mel(P.py, mel(-0.4 + 0.25 * bob, -0.85 - 0.5 * bob, r), m); P.pz = mel(P.pz, Math.sin(w2 + 0.4) * -0.16 * (1 - r), m); P.pt = -(A.fem ? 0.2 : 0.15) * sw * m * mel(1, 1.5, r) * (E.arr ? -1 : 1); P.pl = Math.sin(w2 + 0.3) * 0.05 * m * A.roul * (A.fem ? 1.5 : 1);
      P.pr = -mel(0.02, 0.13, r) * m; P.tr = mel(P.tr, -mel(0.03, mel(0.15, 0.3, sp), r), m); P.tl = -P.pl * 1.1; P.tt = (mel(0.2, 0.42, r) * sw) * m - P.pt * 0; P.hr = mel(P.hr, mel(0, 0.2, r), m); P.ht = -P.tt * 0.62 - P.pt * 0.5; P.hr -= 0.022 * bob * m * (1 - r); P.hl = -P.tl * 0.5 * m;
      if (E.arr) { sw = -sw; ret = -ret; } // l'avant-bras suit le bras avec un léger retard ; les deux côtés ne sont jamais identiques
      a = sw * am * as - 0.1 * r; k = a + be + mel(0.16 + 0.2 * ret, Math.max(0, sw) * 0.25, r); mD(m, 2.8 * Math.sin(a) + 2.5 * Math.sin(k), 13.75 - 2.8 * Math.cos(a) - 2.5 * Math.cos(k), larg + mel(0.4, 0.2 - Math.max(0, sw) * 0.85, r), -1, -0.55 * r, 0.3);
      a = -sw * am * (2 - as) - 0.1 * r; k = a + be + mel(0.16 - 0.2 * ret, Math.max(0, -sw) * 0.25, r); mG(m, 2.8 * Math.sin(a) + 2.5 * Math.sin(k), 13.75 - 2.8 * Math.cos(a) - 2.5 * Math.cos(k), -larg - mel(0.4, 0.2 - Math.max(0, -sw) * 0.85, r), -1, -0.55 * r, -0.3);
      P.pl += borne(E.va * 0.035, -0.16, 0.16) * r; // penché dans les virages
    }
    if (A.voute) { P.tr -= A.voute; P.hr += A.voute * 0.8; P.py -= Math.max(0, A.voute) * 0.9; P.kd += Math.max(0, A.voute); P.kg += Math.max(0, A.voute); } // dos voûté des plus âgés
    P.ht += E.reg * (1 - 0.3 * r); P.hr += E.regH;
    /* téléphone */
    if (g.tel > 0.001) {
      if (A.tel === 1 || E.film) { mD(g.tel, 0.5, 14.95, 2.05, 0.7, -0.8, 0.65); tete(g.tel, -0.06, 0.12, P.ht * 0.6); }
      else if (A.tel === 2) { mD(g.tel, 2.75, 12.1 + s * 0.05, 0.7, -0.4, -1, 0.6); tete(g.tel, -0.42, 0, -0.06); }
      else { mD(g.tel, 4.3, 16, 2.3, -0.1, -1, 0.5); tete(g.tel, 0.08, -0.12 + s2 * 0.1, -0.32); P.tl -= 0.06 * g.tel; }
    }
    if (g.appel > 0.001) { mD(g.appel, 0.5 + Math.sin(t * 7) * 0.3, 19, 2.5 + Math.sin(t * 7) * 0.8, 0, 0.1, 1); P.py += Math.abs(Math.sin(t * 5)) * 0.18 * g.appel; }
    /* gardien : jambes écartées, mains à la ceinture */
    if (g.garde > 0.001) { k = g.garde * (1 - m); pieds(k, -0.1, 0, 1.45, 0, 0.1, 0, -1.45, 0); P.el = P.fl = 0.3 * k; mD(k, 1.35, 10.35, 0.95, -0.3, -0.1, 1); mG(k, 1.4, 10.45, -0.85, -0.3, -0.1, -1); P.tr += 0.04 * k; }
    /* fuite */
    if (g.fuite > 0.001) {
      k = g.fuite; q = Math.sin(t * 13 + E.r * 9) * 0.45;
      if (A.fuite === 0) { mD(k, 0.9 + q, 18.3, 2.5, -0.2, 0.2, 1); mG(k, 0.9 - q, 18.3, -2.5, -0.2, 0.2, -1); }
      else if (A.fuite === 1) { mD(k, 0.75, 17.3 + q * 0.3, 1.5, 1, -0.2, 0.9); mG(k, 0.75, 17.3 - q * 0.3, -1.5, 1, -0.2, -0.9); P.tr -= 0.12 * k; P.hr -= 0.2 * k; }
      else { mD(k * 0.75, 0.6 + q, 18.2, 2.7, -0.2, 0.2, 1); }
    }
    /* esquive : plongeon de côté, bras écartés */
    if (g.esq > 0.001) { k = g.esq; P.tr -= 0.4 * k; P.py += (-1.5 + Math.sin(borne(E.esqT / 0.5, 0, 1) * PI) * 2) * k; mD(k, 2.4, 14.6, 4.2, -0.6, -0.3, 0.7); mG(k, 2.1, 15.4, -4.2, -0.6, -0.3, -0.7); pieds(k * 0.7, -4.2, 1, 0.9, -0.8, 3.4, 0.2, -0.9, 0.2); }
    /* étourdi : genoux mous, bras qui cherchent l'équilibre, tête qui tourne */
    if (g.etour > 0.001) {
      k = g.etour; q = t * 5.2 + E.r * 9; a = Math.sin(q); P.py -= (0.75 + 0.25 * Math.sin(q * 2)) * k; P.pz += a * 0.55 * k; P.pl += a * 0.12 * k; torse(k, -0.1 + Math.cos(q) * 0.14, a * 0.2, Math.sin(q * 0.5) * 0.3); tete(k, 0.16 * Math.cos(q + 1), 0.34 * Math.sin(q + 1), 0.3 * Math.sin(q * 0.5 + 2));
      mD(k, 1.4 + Math.cos(q) * 0.9, 12.6 + a * 1.5, 4.7, -0.5, -0.7, 0.4); mG(k, 1.4 - Math.cos(q) * 0.9, 12.6 - a * 1.5, -4.7, -0.5, -0.7, -0.4); pieds(k, -0.7, 0, 1.35, 0, 0.8, 0, -1.35, 0); P.kd = P.kg = 0.1;
    }
    if (g.geste > 0.001) gestes(E, g.geste, m, t, s, larg);
    if (E.accK > 0.01) { k = E.accK; if (E.acc === 'colis') { mD(k, 4.1, 9.2, 3.1, -0.4, -1, 0.7); mG(k, 4.1, 9.2, -3.1, -0.4, -1, -0.7); P.tr += 0.07 * k; } else mD(k, 1.5, 11.4, 2.35, -0.3, -1, 0.7); } // carton porté devant, ou manche du parapluie
    /* arme portée au repos */
    var arm = E.arme, deuxM = arm === 3 || arm === 4;
    if (arm === 1) { k = g.arme; mD(k, 1.7 + P.dx * 0.12, 12.35, larg + 0.45, -0.7, -1, 0.5); arme(1, -0.55, 0.82, -0.02); }
    else if (arm === 2) { arme(1, 0.28 + 0.4 * r, -0.95 + 0.35 * r, -0.12); mD(g.arme * (1 - m) * 0.8, 0.9, 9.1, larg + 0.35, -1, 0, 0.5); }
    else if (deuxM) { mD(g.arme, 1.5 + P.dx * 0.1, arm === 4 ? 10.9 : 11.35, 1.75, -0.8, -0.4, 0.9); arme(1, 0.72, arm === 4 ? 0.12 : -0.38, -0.58); P.deux = g.arme; P.dl = 1.95; }
    else if (arm === 5) { mG(g.arme * (1 - m * 0.4), 1.5, 9.6, -larg - 0.75, -0.9, -0.1, -0.7); arme(1, 0.9, -0.42, 0.1); }
    /* visée */
    if (g.vise > 0.001 && arm > 1) {
      k = g.vise; q = E.recul; P.hr = mel(P.hr, -0.02, k); P.ht = mel(P.ht, 0, k); P.pr *= 1 - k; P.pt *= 1 - k; P.pl *= 1 - k * 0.7; P.py -= 0.35 * k; P.dl = arm === 2 ? 0.05 : 1.95;
      if (m < 0.99) { a = k * (1 - m); pieds(a, -1.5, 0, 1.15, 0, 1.35, 0, -1.05, 0); P.el = 0.45 * a; P.fl = 0.05 * a; }
      if (arm === 5) { // archer : épaule gauche en avant, corde tirée jusqu'à la joue ; la main s'ouvre au départ de la flèche
        torse(k, -0.02, 0, -0.95); mGt(k, -0.95, 6.1 - q * 0.3, 14.1, -0.55, -0.1, -0.6, -1); mDt(k, -0.95, 0.55 - q * 1.3, 14.75 + q * 0.2, 0.75 + q * 0.6, -1, 0.15, 0.5); arme(k, 0.58, 0.02, -0.81); P.ht += 0.95 * k; P.hl = 0.06 * k; P.deux = 0;
      } else
      if (arm === 2) { torse(k, -0.05 + q * 0.07, 0, 0.1); mD(k, 4.35 - q * 0.9, 14.35 + q * 0.75, 0.32, -0.15, -0.8, 0.9); arme(k, 1, q * 0.35, -0.02); P.ht -= 0.1 * k; P.deux = mel(P.deux, 1, k); P.ga = mel(P.ga, 0, k); }
      else { torse(k, -0.09 + q * (arm === 4 ? 0.16 : 0.03), 0, -0.42); mD(k, 1.95 - q * (arm === 4 ? 1.1 : 0.35), (arm === 4 ? 11.5 : 13.55) + q * 0.12, 1.15, -0.4, -0.7, 0.9); arme(k, 0.905, q * 0.03, -0.425); P.ht += 0.42 * k; P.hl = 0.1 * k; P.deux = mel(P.deux, 1, k); }
    } else if (arm > 1 && E.recul > 0.01) P.dy += E.recul * 0.4;
    /* poings : garde puis coups enchaînés */
    if (g.combat > 0.001) { k = g.combat; mD(k, 2.4, 13.9 + s * 0.05, 0.95, -0.4, -1, 0.5); mG(k, 3, 14 + s * 0.05, -0.85, -0.4, -1, -0.5); torse(k * (1 - r), -0.12, 0, -0.18); P.py -= 0.4 * k; a = k * (1 - m); pieds(a, -1.5, 0, 1.05, 0, 1.4, 0, -0.95, 0); P.el = 0.5 * a; }
    if (E.coup >= 0) {
      q = E.coup;
      if (E.coupK === 4) { // batte
        for (a = 1; a < 8; a++) if (a < 4) B4[a] = cles(q, BATTE, a); k = doux(q / 0.05) * doux((0.6 - q) / 0.12);
        mD(k, B4[1], B4[2], B4[3], -0.5, -0.7, 0.5); arme(k, cles(q, BATTE, 4), cles(q, BATTE, 5), cles(q, BATTE, 6)); a = cles(q, BATTE, 7); torse(k, -0.1, 0, a); P.ht = mel(P.ht, -a * 0.8, k); P.deux = k; P.dl = 0.75; P.av = Math.sin(borne(q / 0.4, 0, 1) * PI) * 0.8;
        a = k * (1 - m); pieds(a, -1.8, 0, 1.2, -0.25, 1.8, 0, -1.1, 0);
      } else {
        k = q < 0.09 ? doux(q / 0.09) : doux((0.3 - q) / 0.2);
        if (E.coupK === 0) { mGt(k, -0.42, 5.9, 14.2, -0.15, -0.2, -0.6, -1); torse(k, -0.16, 0, -0.42); P.ht = mel(P.ht, 0.35, k); }
        else if (E.coupK === 1) { mDt(k, 0.62, 6.1, 14.1, 0.1, -0.2, -0.6, 1); torse(k, -0.18, 0, 0.62); P.ht = mel(P.ht, -0.5, k); }
        else if (E.coupK === 2) { a = borne(q / 0.12, 0, 1); mGt(k, mel(0.35, -0.6, a), 4.2, 14.3, mel(-3.6, 0.5, a), -0.2, 0.15, -1); torse(k, -0.1, 0, mel(0.35, -0.6, a)); P.ht = mel(P.ht, 0.45, k); }
        else { a = borne(q / 0.12, 0, 1); mDt(k, 0.5, 4, mel(11.2, 16, a), 0.2, -0.6, -0.9, 0.5); torse(k, mel(-0.25, 0.1, a), 0, 0.5); P.py += mel(-0.9, 0.2, a) * k; }
        P.av = k * 0.75;
      }
    }
    /* touché */
    if (E.touche > 0.01) { k = E.touche; P.tr += 0.32 * k * E.sensT; P.tt += 0.3 * k; P.hr += 0.25 * k * E.sensT; P.py -= 0.5 * k; mD(k * 0.5, 1.8, 13, 0.9, -0.5, -1, 0.5); mG(k * 0.5, 1.8, 13.2, -0.9, -0.5, -1, -0.5); P.av -= 0.5 * k * E.sensT; }
    /* assis ou conduite */
    if (o.assis === 1) { // moto : mains aux poignées, pieds sur les repose-pieds (mesures prises depuis la selle)
      P.px = 1; P.pz = 0; P.pt = P.pl = 0; P.pr = -0.42; torse(1, -0.5, 0, 0); tete(1, 0.72, 0, P.ht * 0.6); mD(1, 8.5, 2.15, 5, -0.2, 0.25, 1); mG(1, 8.5, 2.15, -5, -0.2, 0.25, -1); pieds(1, -1.5, 2.35, 2.75, -0.12, -1.5, 2.35, -2.75, -0.12); P.kd = P.kg = 0.32; P.py = 1.3;
    } else if (o.assis === 2) { // assis au volant du bateau
      P.px = P.pz = P.pt = P.pl = 0; P.pr = 0.12; torse(1, -0.02, 0, 0); tete(1, 0, 0, P.ht * 0.7); mD(1, 4.1, 3.9, 1.35, -0.3, -1, 0.7); mG(1, 4.1, 3.9, -1.35, -0.3, -1, -0.7); pieds(1, 4.9, 7.6, 1.1, 0.12, 4.6, 7.6, -1.1, 0.12); P.kd = P.kg = 0.2; P.py = 1.3;
    } else if (o.assis === 3) { torse(1, -0.06, 0, 0); P.pt = 0; mD(1, 3.6, 11.9, 1.15, -0.4, -1, 0.7); mG(1, 3.6, 11.9, -1.15, -0.4, -1, -0.7); pieds(1, -0.3, 0, 1.35, 0, 0.5, 0, -1.35, 0); P.py = -0.35; }
    else if (o.assis === 4) { P.pt = 0; pieds(1, -0.4, 0, 1.25, 0, 0.5, 0, -1.25, 0); P.py = -0.3 + Math.abs(Math.sin(t * 4.2 + E.r)) * 0.3; } // debout sur un plateau, en rythme
    else if (o.assis >= 5) { k = 1 - g.geste; q = o.assis === 6 ? 5.95 : 7.4; P.dy -= 9.3; P.gy -= 9.3; P.px = P.pz = P.pt = 0; P.pl = s2 * 0.04; P.pr = 0.08; torse(1, -0.04 + s * 0.02, s2 * 0.05, 0); tete(1, 0, s2 * 0.08, Math.sin(t * 0.7 + E.r * 9) * 0.6); mD(k, 3.3, 2.3, 1.2, -0.3, -0.6, 1); mG(k, 3.3, 2.3, -1.2, -0.3, -0.6, -1); pieds(1, 3.9, q, 0.8, 0, 3.8, q, -0.8, 0); P.kd = P.kg = 0.05; P.py = 1.3; } // 5 : banquette basse, 6 : chaise de terrasse ; mains sur les genoux, ou geste de table
    /* chute, au sol, relevé */
    if (E.sol > 0.001) {
      q = E.sol; var dos = E.koSens, lev2 = E.releve ? Math.sin(PI * q) : 0; a = E.releve ? doux((q - 0.3) / 0.65) : q * q; k = E.releve ? doux(q * 1.4) : doux(q * 1.6);
      P.inc = a * PI / 2 * dos; P.haut = Math.sin(Math.abs(P.inc)) * 1.32; P.px *= 1 - k; P.pz *= 1 - k; P.pt *= 1 - k; P.pl *= 1 - k; P.pr *= 1 - k; P.av *= 1 - k; P.hr *= 1 - k;
      if (dos > 0) { mD(k, -0.75, 13.6 - E.r, larg + 3.5, -0.4, -1, 0.2); mG(k, -0.7, 11.6 + E.r * 2, -larg - 2.7, -0.4, -1, -0.2); torse(k, -0.04, 0, 0.06); tete(k, -0.08, 0, 0.5 - E.r); pieds(k, 0.4, 0.3, 1.5, -0.55, 1.4, 1.7, -1.2, -0.35); P.kd = 0.6; P.kg = 0.35; }
      else { mD(k, 1.05, 16.2, larg + 1.1, -0.1, 0.2, 1); mG(k, 1.05, 12.2, -larg - 2.4, 0, 0.2, -1); torse(k, 0.04, 0, -0.05); tete(k, 0.14, 0, 0.7); pieds(k, 0.5, 0, 1.3, -1.25, 0.6, 1.4, -1.7, -1.25); P.kd = 0.5; P.kg = 1.6; }
      if (E.releve && lev2 > 0) { a = lev2 * (1 - a); P.py -= 4.6 * a; torse(a, -0.75, 0, 0.1); pieds(a, -1.9, 0.9, 1.1, -0.9, 1.9, 0, -1.1, 0); mD(a, 3.6, 10.2, 1.7, -0.5, 0.2, 1); mG(a, 3.4, 10.4, -1.5, -0.5, 0.2, -1); tete(a, 0.25, 0, 0); P.px -= 0.9 * a; } else P.py -= 1.6 * Math.sin(PI * q);
    }

    /* roulade : le corps se met en boule et fait un tour complet vers l'avant, puis se redresse */
    var rou1 = 0, pvx = 0, pvy = 0, b;
    if (E.roT > 0) {
      q = Math.min(1, E.roT / 0.35); rou1 = doux(q / 0.16) * (1 - doux((E.roT - 0.35) / 0.17)); k = rou1; P.inc = q < 1 ? -2 * PI * (q + 0.07 * Math.sin(2 * PI * q)) : 0;
      P.px = mel(P.px, -0.5, k); P.pz *= 1 - k; P.pt *= 1 - k; P.pl *= 1 - k; P.py = mel(P.py, -4.5, k); P.pr = mel(P.pr, -0.55, k); torse(k, -1.35, 0, 0); tete(k, -0.75, 0, 0); P.hl *= 1 - k; P.av *= 1 - k; P.deux *= 1 - k;
      a = doux((q - 0.1) / 0.2) * doux((1.05 - q) / 0.3); // bras lancés vers le sol, puis serrés sur les tibias
      mD(k, mel(3.6, 3.3, a), mel(13.6, 9.9, a), 1.6, -0.2, -0.2, 1); mG(k, mel(3.6, 3.3, a), mel(13.6, 9.9, a), -1.6, -0.2, -0.2, -1); b = 1.9 * doux((q - 0.06) / 0.2) * doux((1 - q) / 0.22); pieds(k, 0.7, 0.15 + b, 0.85, -0.3 * b, 0.5, 0.15 + b, -0.85, -0.3 * b); P.kd = mel(P.kd, 0.18, k); P.kg = mel(P.kg, 0.18, k);
      pvx = 0.9; pvy = 5.4;
    }

    /* ----- os ----- */
    var sg2 = o.assis === 1 || o.assis === 2 || o.assis >= 5, hh = A.h, ca = Math.cos(E.a), sa = Math.sin(E.a), Z = RAC * 12, ci = Math.cos(P.inc + o.tan), si = Math.sin(P.inc + o.tan), cr = Math.cos(o.rou), sr = Math.sin(o.rou), dec = E.roT > 0 ? P.av - (pvx * ci - pvy * si - pvx) * rou1 : P.av + (P.inc > 0 ? 1 : -1) * Math.abs(Math.sin(P.inc)) * 4.5;
    var X0 = E.x + ca * dec * hh, Z0 = E.y + sa * dec * hh, Y0 = E.h + P.haut * hh; // racine : cap a, puis bascule de la chute
    M[Z] = ca * ci * hh; M[Z + 1] = (-ca * si * cr - sa * sr) * hh; M[Z + 2] = (ca * si * sr - sa * cr) * hh; M[Z + 3] = X0; M[Z + 4] = si * hh; M[Z + 5] = ci * cr * hh; M[Z + 6] = -ci * sr * hh; M[Z + 7] = Y0;
    M[Z + 8] = sa * ci * hh; M[Z + 9] = (-sa * si * cr + ca * sr) * hh; M[Z + 10] = (sa * si * sr + ca * cr) * hh; M[Z + 11] = Z0;
    var by = 9.3 + P.py; if (sg2) by = P.py; // assis : le bassin est posé au point donné
    osE(BAS, RAC, P.px, by, P.pz, P.pt - rx * 0.6, P.pl, P.pr);
    osE(VEN, BAS, 0, 1.2, 0, (P.tt - P.pt) * 0.45 + rx * 0.3, P.tl * 0.5, P.tr * 0.5); osE(POI, VEN, 0, 1.7, 0, (P.tt - P.pt) * 0.55 + rx * 0.3, P.tl * 0.5, P.tr * 0.5);
    osE(COU, POI, -0.1, 2.5, 0, P.ht * 0.35, P.hl * 0.4, P.hr * 0.4 - P.tr * 0.35); osE(TET, COU, 0.1, 0.7, 0, P.ht * 0.65, P.hl * 0.6, P.hr * 0.6 - P.tr * 0.35);
    /* jambes : depuis le bassin tourné, cibles dans le repère de la racine */
    var B = BAS * 12, i3, hx, hy, hz, lx, lz, dy0 = sg2 ? -9.3 + 0.95 : 0.95;
    for (i3 = -1; i3 <= 1; i3 += 2) {
      var hl = i3 * 0.88 * A.han, wx = M[B] * 0 + M[B + 1] * -0.2 + M[B + 2] * hl + M[B + 3] - X0, wy = M[B + 5] * -0.2 + M[B + 6] * hl + M[B + 7] - Y0, wz = M[B + 9] * -0.2 + M[B + 10] * hl + M[B + 11] - Z0;
      hx = (wx * M[Z] + wy * M[Z + 4] + wz * M[Z + 8]) / (hh * hh); hy = (wx * M[Z + 1] + wy * M[Z + 5] + wz * M[Z + 9]) / (hh * hh); hz = (wx * M[Z + 2] + wy * M[Z + 6] + wz * M[Z + 10]) / (hh * hh);
      var fx = i3 > 0 ? P.ex : P.fx, fy = i3 > 0 ? P.ey : P.fy, fz = i3 > 0 ? P.ez : P.fz, fp = i3 > 0 ? P.ep : P.fp, fl = (i3 > 0 ? P.el : P.fl) * i3, kn = (i3 > 0 ? P.kd : P.kg) * i3; fz *= 0.5 + 0.5 * A.han;
      lx = fx * cx - fz * sx; lz = fx * sx + fz * cx;
      var i4 = i3 > 0 ? 3 : 0; membre(RAC, CUG + i4, TIG + i4, hx, hy, hz, lx, fy + dy0, lz, 4.15, 4, cx - kn * sx, 0.12, sx + kn * cx, 1);
      osE(PIG + i4, RAC, bout.x, bout.y, bout.z, -rx - fl, 0, fp);
    }
    if (sg2) { // cibles des mains : du véhicule vers la poitrine
      var pd = B6, T = POI * 12;
      pd[0] = P.dx; pd[1] = P.dy; pd[2] = P.dz; pd[3] = P.gx; pd[4] = P.gy; pd[5] = P.gz;
      for (i3 = 0; i3 < 6; i3 += 3) { hx = pd[i3] / hh; hy = pd[i3 + 1] / hh; hz = pd[i3 + 2] / hh; wx = M[Z] * hx + M[Z + 1] * hy + M[Z + 2] * hz + M[Z + 3] - M[T + 3]; wy = M[Z + 4] * hx + M[Z + 5] * hy + M[Z + 6] * hz + M[Z + 7] - M[T + 7]; wz = M[Z + 8] * hx + M[Z + 9] * hy + M[Z + 10] * hz + M[Z + 11] - M[T + 11];
        lx = (wx * M[T] + wy * M[T + 4] + wz * M[T + 8]) / (hh * hh); fy = (wx * M[T + 1] + wy * M[T + 5] + wz * M[T + 9]) / (hh * hh) + 12.2; lz = (wx * M[T + 2] + wy * M[T + 6] + wz * M[T + 10]) / (hh * hh); if (i3) { P.gx = lx; P.gy = fy; P.gz = lz; } else { P.dx = lx; P.dy = fy; P.dz = lz; } }
    }
    /* bras et arme : repère de la poitrine */
    membre(POI, BRD, AVD, 0, 1.55, larg, P.dx, P.dy - 12.2, P.dz, 2.8, 2.5, P.da, P.db, P.dc, -1); osD(MND, POI, bout.x, bout.y, bout.z, bout.dx, bout.dy, bout.dz, bout.hx, bout.hy, bout.hz); handD[0] = bout.x + bout.dx * 1.2; handD[1] = bout.y + bout.dy * 1.2; handD[2] = bout.z + bout.dz * 1.2;
    if (arm && arm < 5) {
      var gx = bout.x + bout.dx * 0.85, gy = bout.y + bout.dy * 0.85, gz = bout.z + bout.dz * 0.85, l = Math.sqrt(P.wx * P.wx + P.wy * P.wy + P.wz * P.wz) || 1, ax = P.wx / l, ay = P.wy / l, az = P.wz / l, ux = -ay * 0.6, uy = 1, zx = -az * uy, zy = az * ux, zz = ax * uy - ay * ux; l = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1; zx /= l; zy /= l; zz /= l;
      var vx = zy * az - zz * ay, vy = zz * ax - zx * az, vz = zx * ay - zy * ax; poserM(ARM, POI, gx, gy, gz, ax, ay, az, vx, vy, vz, zx, zy, zz);
      if (P.deux > 0.001) mG(P.deux, gx + ax * P.dl - vx * (deuxM ? 0.55 : 0.1) - 0.45, gy + ay * P.dl - vy * (deuxM ? 0.55 : 0.1) - (deuxM ? -0.3 : 0.1) + 12.2, gz + az * P.dl - (arm === 2 ? 0.45 : 0.25), -0.2, -1, -0.8);
    }
    membre(POI, BRG, AVG, 0, 1.55, -larg, P.gx, P.gy - 12.2, P.gz, 2.8, 2.5, P.ga, P.gb, P.gc, -1); osD(MNG, POI, bout.x, bout.y, bout.z, bout.dx, bout.dy, bout.dz, bout.hx, bout.hy, bout.hz);
    if (arm === 5) { // l'arc est dans la main gauche
      l = Math.sqrt(P.wx * P.wx + P.wy * P.wy + P.wz * P.wz) || 1; ax = P.wx / l; ay = P.wy / l; az = P.wz / l; zx = -az; zz = ax; l = Math.sqrt(zx * zx + zz * zz) || 1; zx /= l; zz /= l;
      poserM(ARM, POI, bout.x + bout.dx * 0.9, bout.y + bout.dy * 0.9, bout.z + bout.dz * 0.9, ax, ay, az, -zz * ay, zz * ax - zx * az, zx * ay, zx, 0, zz);
    } else if (!arm && ACCES.on) { k = ACCES.t; if (ACCES.main) { gx = 1.1; poserM(ARM, POI, handD[0] + k[0], handD[1] + k[1], handD[2] + k[2], k[3], k[4], k[5], k[6], k[7], k[8], k[9], k[10], k[11]); } else poserM(ARM, POI, k[0], k[1], k[2], k[3], k[4], k[5], k[6], k[7], k[8], k[9], k[10], k[11]); }
    if (rou1 > 0) { // contact exact avec le sol : le point le plus bas du corps touche, sans jamais passer dessous
      a = 1e9; for (k = 0; k < BOULE.length; k += 5) { q = BOULE[k] * 12; l = M[q + 4] * BOULE[k + 1] + M[q + 5] * BOULE[k + 2] + M[q + 6] * BOULE[k + 3] + M[q + 7] - BOULE[k + 4] * hh; if (l < a) a = l; }
      a = E.h + 0.08 - a; if (a < 0) a *= rou1; for (k = 7; k < 19 * 12; k += 12) M[k] += a;
    }
  }
  /* corps en boule : os, point local, rayon */
  var BOULE = [TET, 0.1, 1.25, 0, 1.62, TET, -0.3, 0.3, 0, 1.1, POI, -0.25, 1.4, 0, 1.25, POI, -0.1, 0.2, 0, 1.3, VEN, -0.05, 0.4, 0, 1.15, BAS, -0.1, -0.2, 0, 1.4, TIG, 0.1, 0, 0, 0.7, TID, 0.1, 0, 0, 0.7, AVG, 0, 0, 0, 0.55, AVD, 0, 0, 0, 0.55, MNG, 0.1, -1.1, 0, 0.35, MND, 0.1, -1.1, 0, 0.35, PIG, -0.8, -0.6, 0, 0.35, PIG, 2, -0.65, 0, 0.3, PID, -0.8, -0.6, 0, 0.35, PID, 2, -0.65, 0, 0.3];

  /* ---------- gestes de rue : pose, et place de l'accessoire dans le repère de la poitrine ---------- */
  var ACCES = { on: 0, main: 0, t: new Float64Array(12) }, handD = [0, 0, 0];
  function acces(x, y, z, xx, xy, xz, zx, zy, zz) { // axes X et Z donnés ; Y déduit
    var l = Math.sqrt(xx * xx + xy * xy + xz * xz), T = ACCES.t; xx /= l; xy /= l; xz /= l; l = zx * xx + zy * xy + zz * xz; zx -= l * xx; zy -= l * xy; zz -= l * xz; l = Math.sqrt(zx * zx + zy * zy + zz * zz); zx /= l; zy /= l; zz /= l;
    T[0] = x; T[1] = y; T[2] = z; T[3] = xx; T[4] = xy; T[5] = xz; T[6] = zy * xz - zz * xy; T[7] = zz * xx - zx * xz; T[8] = zx * xy - zy * xx; T[9] = zx; T[10] = zy; T[11] = zz; ACCES.on = 1;
  }
  function gestes(E, k, m, t, s, larg) {
    var G2 = E.gesteK, u, a, b, c, i;
    if (G2 === 'parle') { // les mains accompagnent la parole, avec de courtes pauses
      u = t * 1.25 + E.r * 20; a = doux(Math.sin(u) * 2 + 0.6); b = doux(Math.sin(u * 0.63 + 2) * 2 + 0.4); c = Math.sin(t * 6.3 + E.r * 9); k *= 1 - m;
      mD(k, mel(1.7, 3.5, a), mel(10.8, 13.3 + c * 0.35, a), mel(1.4, 2.5, a), -0.5, -1, 0.6); mG(k, mel(1.7, 3.3, b), mel(10.8, 12.9 - c * 0.4, b), mel(-1.4, -2.7, b), -0.5, -1, -0.6); tete(k, Math.sin(t * 4.1 + E.r * 7) * 0.09, Math.sin(u * 0.8) * 0.1, Math.sin(u * 0.5) * 0.22); torse(k, -0.03, 0, (a - b) * 0.14);
    } else if (G2 === 'appelle') { // grands signes au-dessus de la tête, petits sauts
      u = t * 7.5 + E.r * 9; a = Math.sin(u); k *= 1 - m * 0.6; mD(k, 0.7 + a * 0.3, 18.7, 2.3 + a * 1.9, 0, 0.1, 1); b = doux(Math.sin(t * 0.9 + E.r * 9) * 3); mG(k, mel(1.9, 0.7, b), mel(15.9, 18.6, b), mel(-0.9, -2.3 + a * 1.9, b), -0.2, -0.4, -1); P.py += Math.abs(Math.sin(u * 0.5)) * 0.35 * k; i = Math.abs(Math.sin(u * 0.5)); P.ey += i * 0.32 * k; P.fy += i * 0.32 * k; tete(k, 0.12, a * 0.06, 0);
    } else if (G2 === 'mange') {
      u = (t * 0.42 + E.r) % 1; a = doux(u / 0.16) * (1 - doux((u - 0.36) / 0.16)); b = a > 0.9 ? 0 : 1; mD(k, mel(2.9, 1.95, a), mel(11.9, 15.25, a), mel(1.7, 0.75, a), -0.2, -1, 0.9); mG(k, 1.9, 11.1, -1.1, -0.3, -0.8, -1); tete(k, -0.16 * a + 0.045 * b * Math.sin(t * 13), 0, -0.1 * a); c = mel(0.55, 0.12, a); ACCES.main = 1; acces(0.1 - a * 0.25, 0.25, -0.75, -0.75, c, -0.5, 0.45, 0.1, -0.7);
    } else if (G2 === 'plan') { // il tourne sa carte, encore à l'envers
      u = (t * 0.13 + E.r) % 1; a = doux((u - 0.4) / 0.1) - doux((u - 0.9) / 0.1); b = Math.sin(t * 0.9 + E.r * 9) * 0.12; mD(k, 3.15, 13.1 + s * 0.05, 2.75, -0.2, -1, 0.7); mG(k, 3.15, 13.1 + s * 0.05, -2.75, -0.2, -1, -0.7); tete(k, -0.2 + 0.05 * Math.sin(t * 1.9), Math.sin(PI * a) * 0.4, Math.sin(t * 1.1 + E.r * 5) * 0.3); P.tr -= 0.03 * k;
      c = a * PI; acces(3.75, 14.1 - 12.2, 0, 0.92, -0.38, 0, 0.38 * Math.sin(c), 0.92 * Math.sin(c), Math.cos(c) + b * 0);
    } else if (G2 === 'caisse') { // cageot porté devant soi, à deux mains
      mD(k, 2.55, 10.35, 1.72, -0.3, -0.6, 1); mG(k, 2.55, 10.35, -1.72, -0.3, -0.6, -1); torse(k, 0.07, 0, 0);
    } else if (G2 === 'sac') { // butin sur l'épaule
      a = Math.sin(E.ph * 4 * PI) * 0.3 * m; mD(k, 1.5, 14.6, 2.1, -0.1, -1, 0.9); P.tr -= 0.12 * k; P.pr -= 0.03 * k; P.ht += Math.sin(t * 1.4 + E.r * 9) * 0.5 * k; acces(-2.7, 0.4 + a, 1.5, 0.9, 0.35, 0, 0, 0.12, 1);
    } else if (G2 === 'guitare') {
      u = t * 8.4 + E.r * 9; a = Math.sin(u); mD(k, 2.5, 10.75 + a * 0.75, 0.95 + a * 0.2, -0.6, 0.1, 1); b = Math.floor(t * 1.05) % 3; mG(k, 2.05, 11.35 + b * 0.16, -3.1 - b * 0.4, -0.7, -1, -0.3); torse(k, -0.03, Math.sin(t * 2.1) * 0.05, 0.1); tete(k, -0.14 + 0.1 * Math.sin(u * 0.5), 0.1, 0.24); P.py += 0.12 * Math.sin(t * 4.2) * k; acces(1.75, -1.6, 0.75, 0.16, 0.36, -0.92, 1, 0.12, 0.2);
    } else if (G2 === 'tambour') { u = t * 8.4 + E.r * 9; a = Math.max(0, Math.sin(u)); b = Math.max(0, -Math.sin(u)); mD(k, 3.1, 11.2 + a * 2.6, 1.5, -0.7, -0.6, 1); mG(k, 3.1, 11.2 + b * 2.6, -1.5, -0.7, -0.6, -1); tete(k, 0.08 * Math.sin(u), 0, Math.sin(t * 1.1) * 0.4);
    } else if (G2 === 'mime') { // murs invisibles, puis corde à tirer
      u = (t * 0.11 + E.r) % 1; if (u < 0.66) { c = Math.floor(t * 1.15 + E.r * 9); a = doux((t * 1.15 + E.r * 9 - c) * 2.6); i = c % 4; b = i === 0 ? 0 : i === 1 ? 1 : i === 2 ? 0 : -1; var b0 = i === 0 ? -1 : i === 1 ? 0 : i === 2 ? 1 : 0; b = mel(b0, b, a); c = Math.sin(PI * a) * 0.9;
        mD(k, 4.2 - c * 0.8, 14.3 + b * 1.6, 1.8 + b * 0.8, -0.2, -1, 0.8); mG(k, 4.2 - c * 0.8, 14.3 - b * 1.6, -1.8 + b * 0.8, -0.2, -1, -0.8); tete(k, 0.05, b * 0.2, b * 0.3); torse(k, -0.1, b * 0.06, b * 0.12); }
      else { a = Math.sin(t * 3.2); torse(k, 0.16 + a * 0.12, 0, -0.35); P.px -= 0.5 * k; mG(k, 4.5 + a * 0.6, 12.6, -0.5, -0.3, -0.6, -1); mD(k, 2.3 + a * 1.1, 12.3, 0.5, -0.6, -0.3, 1); pieds(k, -1.9, 0, 1.1, 0, 1.6, 0, -1, 0); tete(k, 0.1, 0, 0.3); }
    } else if (G2 === 'ecoute') { // bras croisés ou main sur la hanche, hochements de tête
      u = t * 0.9 + E.r * 20; k *= 1 - m; a = Math.max(0, Math.sin(u * 0.7)); if (E.r > 0.45) { mD(k, 2.15, 12.5 + s * 0.04, -1.15, -0.5, -1, 1.1); mG(k, 2.45, 12.05 + s * 0.04, 1.05, -0.5, -1, -1.1); } else { mG(k, 0.35, 10.7, -larg - 0.45, -0.45, 0, -1); P.pl += 0.06 * k; P.pz += 0.2 * k; } tete(k, 0.03 + Math.sin(t * 5.5) * 0.09 * a * a, Math.sin(u * 0.5) * 0.07, 0);
    } else if (G2 === 'montre') { a = Math.sin(t * 2.6) * 0.25; mD(k, 5.2, 14.3 + a, 1.7, -0.2, -1, 0.7); mG(k, 0.35, 10.7, -larg - 0.45, -0.45, 0, -1); torse(k, -0.04, 0, 0.22); tete(k, 0, 0.05, -0.05);
    } else if (G2 === 'refuse') { a = Math.sin(t * 6); u = Math.sin(t * 3.1); mD(k, 2.7, 13, 2.3 + u * 0.5, -0.4, -1, 0.7); mG(k, 2.7, 13, -2.3 - u * 0.5, -0.4, -1, -0.7); tete(k, 0.02, 0, a * 0.3);
    } else if (G2 === 'rit') { a = Math.abs(Math.sin(t * 9)); b = 0.6 + 0.4 * Math.sin(t * 1.3); mD(k, 1.75, 11.1, 0.7, -0.5, -0.5, 1); mG(k, 0.6, 9.4, -larg - 0.3, -1, 0, -0.4); P.py += a * 0.14 * b * k; torse(k, 0.12 - a * 0.08 * b, 0, 0); tete(k, 0.24 + a * 0.07, 0.06, 0);
    } else if (G2 === 'victoire') { u = t * 5.5; a = Math.abs(Math.sin(u)); mD(k, 0.7, 18.5 + a * 0.5, 2.1, 0.1, -0.1, 1); mG(k, 0.7, 18.5 + a * 0.5, -2.1, 0.1, -0.1, -1); P.py += a * 0.5 * k; P.ey += a * 0.42 * k; P.fy += a * 0.42 * k; torse(k, 0.08, 0, 0); tete(k, 0.2, 0, 0);
    } else if (G2 === 'penaud') { mD(k, -1.15, 9.9, 0.5, -1, 0, 1); mG(k, -1.15, 9.9, -0.5, -1, 0, -1); torse(k, -0.07, 0, 0); tete(k, -0.42 + Math.sin(t * 0.8) * 0.04, 0.05, Math.sin(t * 0.6) * 0.15);
    } else if (G2 === 'mainshaut') { mD(k, 0.5, 18, 2.6, 0, -0.1, 1); mG(k, 0.5, 18, -2.6, 0, -0.1, -1); tete(k, -0.12, 0, Math.sin(t * 0.9) * 0.3);
    } else if (G2 === 'coucou') { a = Math.sin(t * 6.5); mD(k, 1.6, 16.5, 2.9 + a * 0.7, -0.1, -0.6, 1); mG(k, 0.55, 9.15, -larg - 0.3, -1, 0, -0.4); tete(k, 0.05, 0.12, 0); P.pl += 0.03 * k;
    } else if (G2 === 'penseur') { mD(k, 1.62, 14.75, 0.35, -0.2, -1, 0.7); mG(k, 2.1, 11.9, 0.7, -0.5, -1, -0.9); tete(k, 0.03, -0.1, 0.18 + Math.sin(t * 0.7) * 0.1);
    } else if (G2 === 'muscles') { a = Math.sin(t * 2.2) * 0.15; mD(k, 0.6, 16 + a, 3.4, 0, -0.5, 1); mG(k, 0.6, 16 + a, -3.4, 0, -0.5, -1); pieds(k, -0.2, 0, 1.6, 0, 0.3, 0, -1.6, 0); P.el = P.fl = 0.35 * k; tete(k, 0.04, 0, 0.45); torse(k, 0.05, 0, 0.08);
    } else if (G2 === 'croise') { mD(k, 2.15, 12.5 + s * 0.04, -1.15, -0.5, -1, 1.1); mG(k, 2.45, 12.05 + s * 0.04, 1.05, -0.5, -1, -1.1); pieds(k, -0.2, 0, 1.4, 0, 0.3, 0, -1.4, 0); P.el = P.fl = 0.3 * k; tete(k, 0.05, 0, 0);
    } else if (G2 === 'accroupi') { P.py -= 4.6 * k; P.px -= 0.5 * k; torse(k, -0.32, 0, 0); pieds(k, -1.5, 0.75, 1.3, -0.7, 1.3, 0, -1.3, 0); mD(k, 3.3, 11.4, 1.3, -0.4, -0.7, 1); mG(k, 3.3, 11.4, -1.3, -0.4, -0.7, -1); tete(k, 0.3, 0, 0); P.kd = P.kg = 0.35;
    } else if (G2 === 'vol') { a = Math.sin(t * 2.4); mD(k, 0.5, 14 + a * 0.5, 5.2, -0.6, 0.3, 0.3); mG(k, 0.5, 14 + a * 0.5, -5.2, -0.6, 0.3, -0.3); pieds(k, -4.2, 3.4, 0.3, -1.1, 0.1, 0, -0.4, 0); torse(k, -0.4, a * 0.05, 0); P.px += 0.3 * k; tete(k, 0.35, 0, 0);
    } else if (G2 === 'defi') { mD(k, 5, 13.6, 0.5, -0.2, -1, 0.8); mG(k, 0.35, 10.7, -larg - 0.45, -0.45, 0, -1); pieds(k, -1.2, 0, 1.3, 0, 1.5, 0, -1.1, 0); torse(k, -0.1, 0, 0.35); tete(k, 0.06, 0.12, -0.3);
    } else if (G2 === 'jongle') { // cascade à trois balles
      u = t * 1.55 + E.r; for (i = 0; i < 2; i++) { a = (u * 1.5 + i * 0.5) % 1; b = Math.sin(a * 2 * PI); c = Math.cos(a * 2 * PI); if (i) mG(k, 3.1, 11.5 + b * 0.7, -1.7 - c * 0.5, -0.8, -0.6, -1); else mD(k, 3.1, 11.5 + b * 0.7, 1.7 + c * 0.5, -0.8, -0.6, 1); } tete(k, 0.26, Math.sin(t * 2.4) * 0.05, 0); P.py += 0.1 * Math.sin(u * 3 * 2 * PI) * k;
    }
  }
  function jongler(E) { // après le calcul des os
    var u = E.jT * 1.55 + E.r; for (var i = 0; i < 3; i++) { var a = (u + i / 3) * 1.0, n = Math.floor(a), f = a - n, sens = n % 2 ? 1 : -1, v, z; if (f < 0.72) { v = f / 0.72; z = sens * mel(1.35, -1.9, v); balle(3.5, 0.1 + 26 * v * (1 - v), z, 0.62); } else { v = (f - 0.72) / 0.28; z = -sens * mel(1.9, 1.35, v); balle(3.5, 0.1 - Math.sin(v * PI) * 0.5, z, 0.62); } }
  }

  function echelles(A, poing) {
    var i; for (i = 0; i < NOS * 3; i++) S3[i] = 1;
    function e(b, x, z) { S3[b * 3] = x; S3[b * 3 + 2] = z; }
    e(BAS, A.gros * (A.ven * 0.5 + 0.5), A.han); e(VEN, A.gros * A.ven, (A.epa * 0.5 + 0.5) * (A.gros * 0.8 + 0.2)); e(POI, A.gros, A.epa); e(COU, A.mem, A.mem); for (i = BRG; i <= AVD; i++) if (i !== MNG) e(i, A.mem, A.mem); for (i = CUG; i <= TID; i++) if (i !== PIG) e(i, A.mem * 0.6 + A.gros * 0.4, A.mem * 0.6 + A.gros * 0.4); e(MNG, 1 - 0.06 * poing, 1 + 0.45 * poing); e(MND, 1 - 0.06 * poing, 1 + 0.45 * poing); S3[MNG * 3 + 1] = S3[MND * 3 + 1] = 1 - 0.36 * poing; S3[TET * 3] = A.tet; S3[TET * 3 + 1] = A.tet * A.long; S3[TET * 3 + 2] = A.tet * A.large;
  }
  function ecrire(rg, A, proche, yeux, poing) {
    var o = rg * NTX * 4, b, r, m, q, a, c, d; echelles(A, poing);
    for (b = 0; b < NOS; b++) for (r = 0; r < 12; r += 4) {
      m = b * 12 + r; q = o + b * 12 + r; a = M[m] * S3[b * 3]; c = M[m + 1] * S3[b * 3 + 1]; d = M[m + 2] * S3[b * 3 + 2];
      data[q] = a; data[q + 1] = c; data[q + 2] = d; data[q + 3] = M[m + 3] - a * REPOS[b * 3] - c * REPOS[b * 3 + 1] - d * REPOS[b * 3 + 2];
    }
    o += NOS * 12; for (b = 0; b < 56; b++) data[o + b] = A.pal[b];
    data[o + 7] = proche ? 1 : 0; data[o + 3] = A.bas === 'short' && A.haut !== 'robe' ? 1 : 0; data[o + 15] = MANCHES[A.haut] ? 1 : 0; if (yeux) for (b = 0; b < 3; b++) data[o + 32 + b] = data[o + 36 + b] = A.pal[b] * 0.72; data[o + 35] = yeux ? 1 : 0; // paupières fermées
  }

  /* ================= suivi des personnes ================= */
  var etats = {}, actifs = [], nA = 0, image = 0, n = 0, menage = 0, camM = ctx.camera.matrixWorldInverse.elements, ct = tacheM.instanceMatrix.array;
  var LOD = 120, OPT = { assis: 0, arme: 0, vise: 0, h: 0, tan: 0, rou: 0 }, SEUIL = 700, SEUIL2 = 360, MANCHES = { veste: 1, uniforme: 1, gilet: 1, sweat: 1, doudoune: 1, manteau: 1, fanfare: 1 }, Eme = null, K = { tel: 0, garde: 0, fuite: 0, esq: 0, vise: 0, combat: 0, arme: 0, appel: 0, geste: 0, etour: 0 };
  LONGUES.forEach(function (n) { MANCHES[n] = 1; });
  function etat(id, genre, p, x, y, a) {
    var E = etats[id];
    if (!E || E.genre !== genre || E.app.col !== p.col || (p.skin && E.app.skin !== p.skin)) {
      var A = apparence(id, genre, p); semer(id + 'r');
      E = etats[id] = { id: id, genre: genre, app: A, x: x, y: y, h: ctx.solY(x, y), a: a, va: 0, v: 0, ph: alea(), r: alea(), dm: 0, arr: false, reg: 0, regH: 0, regT: 0, regC: 0, vu: 0, arme: 0, recul: 0, tirT: 0, coup: -1, coupK: 0, nCoup: 0, combT: 0, touche: 0, sensT: 1, sol: 0, koSens: 1, releve: false, esqT: 0, pose: 0, clin: alea() * 4, neuf: true, roT: 0, roV: 0, cache: false, acc: '', accK: 0, gesteK: '', jT: 0, g: { tel: 0, garde: 0, fuite: 0, esq: 0, vise: 0, combat: 0, arme: 0, appel: 0, geste: 0, etour: 0 } };
      if (p.kind === 'civ') E.pose = alea() < 0.45 ? 1 : alea() < 0.4 ? 2 : 0;
    } else if (E.app.tenue !== (p.tenue || null)) E.app = apparence(id, genre, p); // changement de tenue : la pose continue
    return E;
  }
  function ajouter(i, rg, loin) {
    var p = pieces[i]; if (loin && p.loin != null) p = pieces[p.loin]; if (!p.g) forme(p, ctx.q.niveau > 1 ? 1 : 0); if (!p.petit) { p.a[p.n++] = rg; return; }
    p.n++; for (var k = 0; k < p.g[1] && petits.n < MAXP; k++) { var o = petits.n++ * 2; petits.t[o] = rg; petits.t[o + 1] = p.g[0] + k * PQ; }
  }
  function placer(vue, id, genre, p, x, y, a, o) {
    if (n >= MAX) return null;
    var ddx = x - vue.x, ddy = y - vue.y, d2 = ddx * ddx + ddy * ddy; if (d2 > TRES_LOIN * TRES_LOIN) return null;
    var ys = p.hs != null ? p.hs : ctx.solY(x, y), E = etat(id, genre, p, x, y, a), A = E.app, film = p.film, dt = film ? film.dt : vue.dt, k, q; E.vu = image; actifs[nA++] = E;
    var mx = x - E.x, my = y - E.y, dist = Math.sqrt(mx * mx + my * my), saut = dist > 60 || E.neuf || !!p.neuf; E.neuf = false; E.x = x; E.y = y;
    if (saut) { E.v = 0; E.a = a; E.h = o.assis ? o.h : ys; E.dm = 0; dist = 0; }
    if (dt > 0) {
      if (genre === 'joueur' || genre === 'mate') { // roulade : démarre avec la simulation, se termine à son rythme
        q = p.roule || p.r || 0; if (q > E.roV + 0.04) { E.roT = Math.max(0.001, 0.35 - q); E.a = a = p.ra || a; } else if (E.roT > 0) { E.roT += dt; if (E.roT > 0.52) E.roT = 0; } E.roV = q; if (o.assis || p.mode === 'ko') E.roT = 0;
      }
      var ko = p.mode === 'ko', da = V.angDiff(a, E.a), va; k = Math.min(1, dt * (o.assis ? 1e3 : genre === 'joueur' ? 16 : 10)); va = da * k; if (!ko) { E.a += va; if (E.a > PI) E.a -= 2 * PI; else if (E.a < -PI) E.a += 2 * PI; } E.va += (borne(va / dt, -6, 6) - E.va) * Math.min(1, dt * 6);
      E.h += ((o.assis ? o.h : ys) - E.h) * (o.assis ? 1 : Math.min(1, dt * 14));
      /* vitesse réelle mesurée, sens du déplacement par rapport au corps */
      var vi = ko || o.assis ? 0 : Math.min(260, dist / dt), dir = 0; E.v += (vi - E.v) * Math.min(1, dt * (vi > E.v ? 11 : 14)); if (E.v < 0.4) E.v = 0;
      if (vi > 4) { dir = V.angDiff(Math.atan2(my, mx), E.a); E.arr = E.arr ? Math.abs(dir) > 1.45 : Math.abs(dir) > 1.95; if (E.arr) dir = V.angDiff(dir, PI); dir = borne(dir, -1.1, 1.1); }
      E.dm += (dir - E.dm) * Math.min(1, dt * 9); if (!ko && !o.assis) { E.ph += (E.arr ? -1 : 1) * dist / (table(TC, E.v) * A.h); E.ph -= Math.floor(E.ph); }
      /* chute et relevé */
      if (ko && (p.ko == null || p.ko > 1.05)) { if (E.sol === 0) { q = Math.abs(V.angDiff(Math.atan2(p.vy || my, p.vx || mx), E.a)); E.koSens = q > PI / 2 ? 1 : -1; } E.releve = false; E.sol = Math.min(1, E.sol + dt / 0.55); }
      else if (E.sol > 0) { E.releve = true; E.sol = Math.max(0, E.sol - dt / 1.1); }
      /* compteurs */
      if (film && p.neuf) p.neuf = false;
      E.recul *= Math.exp(-dt * 13); if (E.recul < 0.005) E.recul = 0; E.touche *= Math.exp(-dt * 7); if (E.touche < 0.01) E.touche = 0; E.tirT = Math.max(0, E.tirT - dt); E.combT = Math.max(0, E.combT - dt); if (E.coup >= 0) { E.coup += dt; if (E.coup > (E.coupK === 4 ? 0.6 : 0.3)) E.coup = -1; }
      E.esqT = p.mode === 'dodge' ? E.esqT + dt : 0; E.clin += dt; if (E.clin > 4.2 + E.r * 2) E.clin = 0;
      /* regard */
      E.regT -= dt; if (E.regT <= 0) { semer(((film ? film.t : vue.reel) * 7 | 0) + ':' + id); E.regT = 1.2 + alea() * 2.8; E.regC = alea() < 0.45 ? 0 : (alea() - 0.5) * 1.5; }
      q = E.regC; k = 0; if (film) { q = p.vers ? borne(V.angDiff(E.a, Math.atan2(p.vers.y - y, p.vers.x - x)), -1.1, 1.1) * (E.regC && !p.fixe ? 0.75 : 1) : 0; }
      else if (genre === 'joueur') { q = borne(V.angDiff(E.a, ctx.cam.yaw), -0.9, 0.9) * (ctx.cam.libre > 0 ? 1 : 0.35); k = borne(-(ctx.cam.pitch - 0.22) * 0.5, -0.3, 0.3); if (E.v < 2 && ctx.cam.libre <= 0) q = E.regC * 0.7; }
      else if (Eme && d2 < 11000 && E.v < 60 && !ko) { var ra = V.angDiff(E.a, Math.atan2(Eme.y - y, Eme.x - x)); if (Math.abs(ra) < 1.5 && (E.r > 0.4 || E.v < 4)) q = borne(ra, -1.05, 1.05); }
      if (o.vise || ko) { q = 0; k = 0; } E.reg += (q - E.reg) * Math.min(1, dt * 5); E.regH += (k - E.regH) * Math.min(1, dt * 5);
      /* poids des gestes, tous fondus */
      E.arme = o.arme; var civ = p.kind === 'civ', calme = civ && !ko && (p.mode === 'ring' || p.mode === 'return' || p.mode === 'wait');
      E.film = !!film; K.tel = film ? (p.tel ? 1 : 0) : calme && A.tel && !p.fare && (A.tel !== 3 || E.v < 3) ? 1 : 0; K.appel = p.fare && E.v < 4 && !ko ? 1 : 0; K.garde = p.guard && !ko ? 1 : 0; K.fuite = civ && p.mode === 'flee' ? 1 : 0; K.esq = p.mode === 'dodge' ? 1 : 0; K.vise = !ko && o.arme > 1 && (o.vise || E.tirT > 0) ? 1 : 0; K.combat = !ko && o.arme === 0 && E.combT > 0 ? 1 : 0; K.arme = o.arme && !ko ? 1 : 0; K.etour = !ko && (p.mode === 'etourdi' || p.etourdi > 0) ? 1 : 0;
      k = !ko && !o.assis && (p.acc === 'parapluie' || p.acc === 'colis'); if (k) E.acc = p.acc; E.accK += ((k ? 1 : 0) - E.accK) * Math.min(1, dt * 10);
      if (p.geste && !E.gesteK) E.gesteK = p.geste; K.geste = p.geste && p.geste === E.gesteK && !ko && !K.etour && !o.arme && (p.mode === 'pose' || !p.mode || p.mode === 'wait') ? 1 : 0; if (E.g.geste === 0 && !K.geste) E.gesteK = ''; E.jT += dt;
      for (q in K) { E.g[q] += (K[q] - E.g[q]) * Math.min(1, dt * (q === 'vise' || q === 'etour' ? 16 : q === 'esq' ? 14 : 8)); if (E.g[q] < 0.002) E.g[q] = 0; }
    }
    /* visible à l'écran ? */
    var hy = E.h + 9, ez = camM[2] * x + camM[6] * hy + camM[10] * y + camM[14], ex = camM[0] * x + camM[4] * hy + camM[8] * y + camM[12], ey = camM[1] * x + camM[5] * hy + camM[9] * y + camM[13], prof = -ez;
    var vis = prof > -14 && Math.abs(ex) < Math.max(0, prof) * tanX + 26 && Math.abs(ey) < Math.max(0, prof) * tanY + 26, ombre = d2 < 810000 && ctx.q.ombres; if (!vis && !ombre) return E;
    calculer(E, A, o, dt, film ? film.t : vue.reel);
    var dcam = Math.sqrt(ex * ex + ey * ey + ez * ez), proche = dcam < SEUIL, loin2 = proche && dcam > SEUIL2 && !film && !E.arme && genre !== 'joueur', rg = n++; ecrire(rg, A, proche && !loin2 || !vis, E.sol > 0.85 && !E.releve || E.clin < 0.11, Math.min(1, Math.max(E.g.combat, E.g.arme, E.g.garde * 0.6, doux((E.v - 70) / 50) * 0.8)));
    ajouter(0, rg);
    /* Trop près de l'objectif : la personne entière s'efface net (son ombre reste), sans trame ni clignotement grâce à l'écart entre les deux seuils. */
    k = film ? 2 : genre === 'joueur' ? 15 : dcam < 34 && Math.abs(ex) < 7 && Math.abs(ey) < 9 ? 30 : 11; E.cache = dcam < (E.cache ? k + 4 : k);
    if (vis && loin2) { ajouter(A.ic, rg, 1); if (A.haut === 'robe') ajouter(A.ih, rg, 1); } // moins de 35 pixels : corps simple, coiffure et robe gardées
    else if (vis && proche && !E.cache) {
      var bas_ = genre !== 'joueur' && !film && dcam > LOD; ajouter(A.it, rg, bas_); ajouter(A.ih, rg, bas_); ajouter(A.ib, rg, bas_); ajouter(A.ic, rg, bas_); if (dcam < 420) for (k = 0; k < A.objs.length; k++) ajouter(A.objs[k], rg);
      if (E.g.tel > 0.3 && dcam < 420) ajouter(iTel, rg); if (E.arme && E.g.arme > 0.4) ajouter(E.arme === 5 && E.g.vise > 0.55 && E.recul < 0.25 ? iTendu : iArme[E.arme], rg);
      if (film && p.parle && dcam < 260) { q = Math.sin(film.t * 17 + E.r * 9) + Math.sin(film.t * 10.3); if (q > -0.35) ajouter(q > 0.6 ? iB2 : iB1, rg); }
      if (E.g.geste > 0.5 && !E.arme && dcam < 560) { k = GACC[E.gesteK]; if (k != null) ajouter(k, rg); if (E.gesteK === 'jongle') jongler(E); }
    }
    if (vis && !o.assis && dcam < 900) { // tache de contact
      k = nT++ * 16; q = 8.6 + E.sol * 8; ct[k] = q; ct[k + 10] = q * (1 - E.sol * 0.3); ct[k + 5] = ct[k + 15] = 1; ct[k + 12] = x; ct[k + 13] = E.h + 0.14; ct[k + 14] = y; }
    return E;
  }
  var iB1 = IDX.bouche1, iB2 = IDX.bouche2, iTel = IDX.tel, iArme = [0, IDX.batte, IDX.pistolet, IDX.smg, IDX.canon, IDX.arc], iTendu = IDX.arctendu, NARME = { poings: 0, batte: 1, pistolet: 2, smg: 3, confettis: 4, ventouses: 5 }, GACC = { plan: IDX.plan, sac: IDX.butin, guitare: IDX.guitare, mange: IDX.part, tambour: IDX.baguettes }, QUI = { mama: 1, ribaud: 1, zezette: 1, mollet: 1, baron: 1, ondine: 1, pelagie: 1, parpaing: 1 }, tanX = 1, tanY = 1, nT = 0, MOI = { kind: 'joueur', col: '#FF3D8B', skin: '#E0AC69', mode: '', tenue: null }, tenues = {}, contacts = [], contactT = 0, ROLES = { mime: 1, voleur: 1, touriste: 1 }, POSES = { moto: 1, volant: 2, debout: 3, libre: 4, banc: 5 };
  function ecarte(v, p) { var dx = p.x - v.x, dy = p.y - v.y; return dx * dx + dy * dy < v.r * v.r; } // le plateau de tournage est dégagé
  function rang(o, assis, arme, vise, h) { o.assis = assis; o.arme = arme; o.vise = vise; o.h = h; o.tan = o.rou = 0; return o; }

  /* Tenue d'un coéquipier : celle d'origine garde l'apparence tirée au sort, pour bien distinguer les joueurs. */
  function tenueDe(st, id) { var j = st.coop && st.coop.players && st.coop.players[id], t = j && j.s && j.s.garde && j.s.garde.t, m = tenues[id]; if (!t) return null; if (!m || m.t !== t) m = tenues[id] = { t: t, v: BetonScene.code(t) === BetonScene.CODE0 ? null : t }; return m.v; }
  function maj(vue) {
    var st = vue.st, i, p, o; if (!st) return; var rt = st.rt, cam = ctx.camera, moi = st.player;
    /* changement de qualité : une pièce refaite par image, pour ne pas figer la page */
    while (reste > 0) { var pf = pieces[reste--], fi = ctx.q.niveau > 1 ? 1 : 0; if (pf.g && pf.g !== pf.f[fi]) { forme(pf, fi); break; } }
    image++; n = nT = nA = nB = petits.n = 0; for (i = 0; i < pieces.length; i++) pieces[i].n = 0;
    tanY = Math.tan(cam.fov * PI / 360); tanX = tanY * cam.aspect; MOI.col = rt.myCol || '#FF3D8B'; MOI.roule = moi.car ? 0 : moi.roule || 0; MOI.ra = moi.ra; MOI.tenue = st.garde ? st.garde.t : null; Eme = null;
    /* Tournage (partie « cinema ») : acteurs placés par la mise en scène, animés en temps réel même quand le jeu est en pause. */
    var film = ctx.tournage; if (film && !film.actif) film = null;
    if (film) for (i = 0; i < film.acteurs.length; i++) { p = film.acteurs[i]; p.film = film; if (p.moi) { p.col = MOI.col; p.skin = MOI.skin; if (!p.essai) p.tenue = MOI.tenue; } placer(vue, p.id, p.genre, p, p.x, p.y, p.a, rang(OPT, 0, p.arme || 0, 0, 0)); }
    if (!vue.demo && !rt.inside && !moi.car && !moi.para && !(film && film.sansMoi)) { i = NARME[moi.weapon] || 0; Eme = placer(vue, 'moi', 'joueur', MOI, moi.x, moi.y, moi.a, rang(OPT, 0, i, i > 1 && ctx.cam.viseOn ? 1 : 0, 0)); }
    var mates = rt.mates || []; for (i = 0; i < mates.length; i++) { p = mates[i]; if (!p.inside && !p.carId && !(p.ph > 0) && !(film && film.vide && ecarte(film.vide, p))) { p.tenue = tenueDe(st, p.id); placer(vue, 'm' + (p.id == null ? i : p.id), 'mate', p, p.x, p.y, p.a || 0, rang(OPT, 0, NARME[p.w] || 0, 0, 0)); } }
    /* pilotes visibles, donnés par la partie « vehicules » */
    var ve = ctx.partie('vehicules'), li = ve && ve.assises ? ve.assises(vue) : null;
    if (li) for (i = 0; i < li.length; i++) { o = li[i]; if (!o) continue; var j = o.joueur || (moi.car && rt.playerCar && Math.abs(o.x - rt.playerCar.x) + Math.abs(o.y - rt.playerCar.y) < 14 && !o.passager); if (j && vue.capot) continue; rang(OPT, POSES[o.pose] || 2, 0, 0, o.h); OPT.tan = o.tangage || 0; OPT.rou = o.roulis || 0; placer(vue, j ? 'moi-pilote' : 'v' + (o.id == null ? i : o.id), j ? 'moi' : o.drv === 'cop' ? 'cop' : o.genre ? o.genre : o.pose === 'moto' ? 'motard' : 'passant', j ? MOI : o, o.x, o.y, o.a, OPT); }
    /* personnages de l'histoire, debout à leur point de rendez-vous */
    contactT -= vue.dt; if (contactT <= 0 && typeof BetonEmpire !== 'undefined' && st.story) {
      contactT = 1; contacts = st.story.active || vue.demo ? [] : BetonEmpire.availableStories(st).map(function (m) { var q = BetonEmpire.pos(m.at), c = BetonEmpire.CAST[m.who]; return { id: 'h' + m.who, genre: m.who, kind: 'histoire', mode: 'wait', col: c.col, skin: c.skin, x: q.x + 13, y: q.y - 6, a: 0 }; });
    }
    for (i = 0; i < contacts.length; i++) { p = contacts[i]; if (film && film.vide && ecarte(film.vide, p)) continue; if (Math.abs(moi.x - p.x) + Math.abs(moi.y - p.y) < 220) p.a = Math.atan2(moi.y - p.y, moi.x - p.x); placer(vue, p.id, p.genre, p, p.x, p.y, p.a, rang(OPT, 0, 0, 0, 0)); }
    var ps = rt.peds, rech = st.wanted ? st.wanted.lvl : 0;
    for (i = 0; i < ps.length; i++) {
      p = ps[i]; if (film && film.vide && ecarte(film.vide, p)) continue; var ge = p.swat ? 'swat' : p.kind === 'cop' ? 'cop' : p.guard ? 'guard' : p.kind === 'gang' ? 'gang' : p.petit ? 'enfant' : QUI[p.qui] ? p.qui : p.geste === 'mime' ? 'mime' : p.geste === 'sac' ? 'voleur' : p.geste === 'plan' ? 'touriste' : 'passant', ar = p.swat ? 3 : p.kind === 'cop' ? (rech >= 3 || p.raid ? 2 : 0) : p.kind === 'gang' && p.hostile ? 2 : p.arme ? NARME[p.arme] || 0 : 0;
      if (ge === 'passant' && etats[p.id] && ROLES[etats[p.id].genre]) ge = etats[p.id].genre; // la tenue reste quand le geste s'arrête
      if (ge === 'gang' && etats[p.id] && etats[p.id].genre === 'guard') ge = 'guard'; // un gardien alerté garde sa tenue
      placer(vue, p.id, ge, p, p.x, p.y, p.a || 0, rang(OPT, p.assis ? 6 : 0, ar, p.vise ? 1 : 0, p.assis ? ctx.solY(p.x, p.y) + 3.4 : 0)); // client d'une terrasse : posé sur sa chaise
    }
    petits.g.instanceCount = petits.n; petits.m.visible = petits.n > 0; if (petits.n) { petits.a.updateRange.count = petits.n * 2; petits.a.needsUpdate = true; }
    for (i = 0; i < pieces.length; i++) { p = pieces[i]; if (p.petit) continue; p.m.visible = p.n > 0; if (p.g) p.g.instanceCount = p.n; if (p.n) { p.r.updateRange.count = p.n; p.r.needsUpdate = true; } }
    ballesM.count = nB; ballesM.visible = nB > 0; if (nB) ballesM.instanceMatrix.needsUpdate = true;
    if (n) tex.needsUpdate = true; tacheM.count = nT; tacheM.visible = nT > 0; tacheM.material.opacity = ctx.q.ombres ? 0.6 : 1; tacheM.instanceMatrix.needsUpdate = true;
    if (++menage > 90) { menage = 0; for (var id in etats) if (image - etats[id].vu > 60) delete etats[id]; }
  }

  /* ---------- événements : qui a frappé, tiré, encaissé ---------- */
  function trouver(x, y, ray, sauf, a) { // le plus proche ; a : cap du tir, le tireur est derrière le point de départ
    var b = null, bd = ray * ray, i; if (a != null) { x -= Math.cos(a) * 12; y -= Math.sin(a) * 12; }
    for (i = 0; i < nA; i++) { var E = actifs[i]; if (E === sauf || E.sol > 0.5) continue; var dx = E.x - x, dy = E.y - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; b = E; } } return b;
  }
  function evenement(st, e) {
    var k = e.type, E; e = e.data || e;
    if (k === 'swing') { E = trouver(e.x, e.y, 20); if (E) { E.coup = 0; E.coupK = e.w === 'batte' ? 4 : E.nCoup++ % 4; E.combT = 1.6; E.a = e.a; } }
    else if (k === 'shot' || k === 'tirVentouse' || k === 'confettis') { E = trouver(e.x, e.y, 16, null, e.a); if (E) { E.recul = Math.min(1.3, E.recul + (E.arme === 3 ? 0.5 : 1)); E.tirT = E.arme === 5 ? 1.5 : E.genre === 'joueur' ? 0.9 : 1.6; } }
    else if (k === 'hit') { E = trouver(e.x, e.y, 14, Eme); if (E) { E.touche = 1; E.sensT = 1; if (Eme && Math.abs(V.angDiff(Math.atan2(Eme.y - E.y, Eme.x - E.x), E.a)) > PI / 2) E.sensT = -1; } }
    else if (k === 'hurt') { E = etats.moi; if (E) { E.touche = Math.min(1, 0.4 + (e.dmg || 5) * 0.05); E.sensT = e.fx != null && Math.abs(V.angDiff(Math.atan2(e.fy - E.y, e.fx - E.x), E.a)) > PI / 2 ? -1 : 1; } }
    else if (k === 'wasted') { E = etats.moi; if (E) { E.sol = 1; E.releve = true; E.koSens = 1; } } // se relève devant l'hôpital
  }
  function qualite(q) {
    SEUIL = [260, 700, 950][q.niveau]; LOD = ctx.leger || !q.niveau ? 55 : [0, 120, 190][q.niveau]; SEUIL2 = [330, 320, 540][q.niveau]; var m = q.niveau ? matN : matB, i; petits.m.material = q.niveau ? matNp : matBp; for (i = 1; i < pieces.length; i++) { if (!pieces[i].petit) pieces[i].m.material = m; } reste = pieces.length - 1; pieces[0].m.castShadow = q.ombres;
  }
  qualite(ctx.q);
  function region() { contacts = []; contactT = 0; actifs.length = 0; nA = 0; } // personnages d'histoire de l'ancienne région
  return { maj: maj, region: region, evenement: evenement, qualite: qualite, etat: function (id) { var e = etats[id]; return e ? { tel: e.app.tel, haut: e.app.haut, coiffe: e.app.coiffe, tenue: e.app.tenue, v: e.v, sol: e.sol } : null; }, bilan: function () { var r = {}; pieces.forEach(function (p) { r[p.petit ? 'persos-' + p.nom : p.m.name] = [p.g ? p.petit ? p.g.tri : p.g.index.count / 3 : 0, p.n]; }); return { personnes: n, pieces: r }; } };
};
