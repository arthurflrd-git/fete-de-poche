/* Grand Thune City 3D — modèles de véhicules ajoutés au jeu (formes et noms inventés, aucune marque ni modèle réel).
 * Les voitures de série (carrosserie à six bandes, habitacle de vehicules.js), la voiture à sustentation, le vélo, le jet-ski et la remorque.
 * vehicules.js appelle GTC3D.modeles.ajouter(o) avec ses outils, avant de bâtir les géométries.
 * Même méthode et même repère que vehicules.js : +X vers l'avant, +Y vers le haut, +Z à droite.
 * Les « packs » d'époque (GTC3D.epoques) du bas sont réutilisables par toute région dont la fiche porte le style.
 */
GTC3D.modeles = (function () {
  'use strict';
  var PI = Math.PI, sin = Math.sin, cos = Math.cos;

  /* Coque de jet-ski, origine au milieu de la ligne de flottaison : sert au jet-ski piloté et à celui de la remorque. */
  function jetski(o, F, x0, y0, coque) {
    var M = o.M, R = o.mat(0xd8dade, 0, 0.1, 0.22), K = [[-10, 2.4, 1.3, 2.6], [-6, 2.3, 2, 3.6], [0, 2.2, 2.1, 3.9], [5, 2.4, 2, 3.4], [9, 3, 1.3, 1.9], [11.4, 3.6, 0.2, 0.2]].map(function (k) { return [k[0] + x0, k[1] + y0, k[2], k[3]]; });
    var xs = K.map(function (k) { return k[0]; });
    o.fuseau(F, K, xs, -PI, -1.75, 5, R, 2.6); o.fuseau(F, K, xs, 1.75, PI, 5, R, 2.6); o.fuseau(F, K, xs, -1.75, 1.75, 12, coque, 2.6);
    o.fuseau(F, [[x0 + 1, y0 + 4, 0.4, 1], [x0 + 3, y0 + 5, 1.8, 2], [x0 + 6, y0 + 4.6, 1.2, 1.6], [x0 + 8.4, y0 + 3.8, 0.1, 0.3]], [x0 + 1, x0 + 3, x0 + 6, x0 + 8.4], -PI, PI, 10, coque, 2.4); // capot
    o.boite(F, x0 - 3.6, y0 + 4.7, 0, 8.6, 1.7, 2.4, M.NOIR, 0.8); // selle
    o.tige(F, [x0 + 3, y0 + 5.6, 0], [x0 + 2, y0 + 7.4, 0], 0.55, 0.45, 7, M.LAQUE); o.tige(F, [x0 + 2, y0 + 7.4, -2.6], [x0 + 2, y0 + 7.4, 2.6], 0.24, 0.24, 6, M.NOIR, true);
    o.boite(F, x0 + 5, y0 + 6, 0, 0.3, 1.5, 2.4, M.VITRE, 0.1); o.boite(F, x0 - 9.8, y0 + 3.2, 0, 0.5, 0.9, 2.2, M.FEU, 0.15);
  }

  /* ================= carrosseries (voitures de série) =================
   * Fiche « dessin » : x0 < x1 (arrière, avant), w demi-largeur, ax/ra/lw roues, et des courbes [x, valeur] de l'arrière vers l'avant :
   * haut (ceinture de caisse : coffre, bas des vitres, capot), bas (bas de caisse), epaule (pli marqué), plan (part de la largeur), bombe (milieu du capot au-dessus
   * des ailes, négatif = ailes saillantes). nez / cul : [y, avancée] profil des faces. La section est faite de six bandes aux arêtes franches. */
  function lin2(K, x) { // interpolation douce sans dépassement
    var n = K.length - 1; if (x <= K[0][0]) return K[0][1]; if (x >= K[n][0]) return K[n][1];
    var i = 0; while (x > K[i + 1][0]) i++;
    function p(a) { return (K[a + 1][1] - K[a][1]) / (K[a + 1][0] - K[a][0]); }
    function t(a) { if (a === 0) return p(0); if (a === n) return p(n - 1); var u = p(a - 1), v = p(a); return u * v <= 0 ? 0 : 2 * u * v / (u + v); }
    var h = K[i + 1][0] - K[i][0], s = (x - K[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * K[i][1] + (s3 - 2 * s2 + s) * h * t(i) + (3 * s2 - 2 * s3) * K[i + 1][1] + (s3 - s2) * h * t(i + 1);
  }
  function doux(a, b, v) { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }
  var GROUPES = [[0, 2], [2, 4], [4, 5], [5, 7], [7, 8], [8, 10]];
  function Carrosserie(o, s) {
    this.o = o; this.s = s; this.x0 = s.x0; this.x1 = s.x1; this.W2 = s.w; this.R = s.ra + (s.jeu || 0.55); this.cx = null;
    var nu = function (u, v, w) { w[0] = 0.9995; w[1] = 0.0005; return w; }; this.zc = { uv: nu }; this.zd = { uv: nu }; this.zav = { uv: nu }; this.zar = { uv: nu };
  }
  /* onze points (z, y) du bas de caisse au milieu du capot */
  Carrosserie.prototype.points = function (x) {
    if (this.cx === x) return this.P;
    var s = this.s, w = s.w * lin2(s.plan, x), yb = lin2(s.bas, x), a = this.arc(x), ys = Math.max(lin2(s.epaule, x), a + 0.2), yt = Math.max(lin2(s.haut, x), ys + 0.5), c = lin2(s.bombe, x), h = ys - yb, v = s.ventre == null ? 0.035 : s.ventre;
    this.cx = x; this.P = [[w * 0.9, yb], [w * 0.945, yb + Math.min(0.35, h * 0.15)], [w * (0.975 - v), yb + Math.min(1.25, h * 0.38)], [w, yb + h * 0.56], [w * (0.99 - v * 0.5), ys - Math.min(0.45, h * 0.18)], [w * 0.995, ys], [w * 0.95, ys + (yt - ys) * 0.55], [w * 0.875, yt], [w * 0.73, yt + c * 0.18 + 0.12], [w * 0.4, yt + c * 0.85 + 0.1], [0, yt + c + 0.1]];
    return this.P;
  };
  Carrosserie.prototype.sec = function (x, t, r) { // point t (0 à 10) de la section, courbe dans chaque bande
    var P = this.points(x), g = 0; while (g < 5 && t > GROUPES[g][1]) g++;
    var a = GROUPES[g][0], b = GROUPES[g][1], i = Math.max(a, Math.min(b - 1, Math.floor(t))), k = t - i, q = P[Math.max(a, i - 1)], p = P[i], n = P[i + 1], m = P[Math.min(b, i + 2)], k2 = k * k, k3 = k2 * k;
    function c(j) { var t0 = i === a ? n[j] - p[j] : (n[j] - q[j]) / 2, t1 = i + 1 === b ? n[j] - p[j] : (m[j] - p[j]) / 2; return (2 * k3 - 3 * k2 + 1) * p[j] + (k3 - 2 * k2 + k) * t0 + (3 * k2 - 2 * k3) * n[j] + (k3 - k2) * t1; }
    r.z = c(0); r.y = c(1); return r;
  };
  Carrosserie.prototype.aile = function (x, y) { // passage de roue élargi
    var s = this.s, i, f = (s.aile == null ? 0.35 : s.aile) * 0.7, e = 0; for (i = 0; i < s.ax.length; i++) { var d = Math.hypot(x - s.ax[i], y - s.ra) - this.R; if (d < 3.6) e = Math.max(e, 1 - doux(0, 3.6, Math.max(0, d))); } return e * f * (1 - doux(s.ra * 2 + 0.3, s.ra * 2 + 1.8, y));
  };
  Carrosserie.prototype.bout = function (x, y, z) { // avancée ou recul des faces avant et arrière
    var s = this.s, k = doux(this.x1 - 7, this.x1, x), r = doux(this.x0 + 6, this.x0, x), d = 0;
    if (k > 0) d += k * (lin2(s.nez, y) - (s.bow == null ? 1.8 : s.bow) * Math.pow(Math.abs(z) / s.w, 2.4));
    if (r > 0) d -= r * (lin2(s.cul, y) - (s.bowr == null ? 1.1 : s.bowr) * Math.pow(Math.abs(z) / s.w, 2.4));
    return d;
  };
  Carrosserie.prototype.arc = function (x) { for (var i = 0; i < this.s.ax.length; i++) { var d = x - this.s.ax[i]; if (Math.abs(d) <= this.R) return this.s.ra + Math.sqrt(Math.max(0, this.R * this.R - d * d)); } return -1; };
  Carrosserie.prototype.tDe = function (x, y) { var a = 0, b = 7, r = {}; for (var i = 0; i < 20; i++) { var m = (a + b) / 2; if (this.sec(x, m, r).y < y) a = m; else b = m; } return (a + b) / 2; };
  Carrosserie.prototype.point = function (x, t, r) { var p = this.sec(x, t, r); p.z += this.aile(x, p.y) * doux(0.6, 0.9, p.z / this.W2); p.x = x + this.bout(x, p.y, p.z); return p; };
  /* côté : largeur de la caisse à la hauteur y ; au-dessus d'un passage de roue, les pièces suivent l'arc */
  Carrosserie.prototype.flanc = function (x, y, r) { var a = this.arc(x), ye = Math.max(y, a + 0.02), t = 0, b = 7, i; for (i = 0; i < 20; i++) { var m = (t + b) / 2; if (this.sec(x, m, r).y < ye) t = m; else b = m; } this.sec(x, (t + b) / 2, r); r.y = ye; r.z += this.aile(x, ye); return r; };
  Carrosserie.prototype.dessus = function (x, z, r) { var a = 7, b = 10, i; for (i = 0; i < 18; i++) { var m = (a + b) / 2; if (this.sec(x, m, r).z > Math.abs(z)) a = m; else b = m; } return this.sec(x, a, r).y; };
  Carrosserie.prototype.ceinture = function (x, r) { var p = this.points(Math.max(this.x0, Math.min(this.x1, x)))[7]; r.y = p[1] - 0.05; r.z = p[0]; };
  Carrosserie.prototype.surf = function (vue) {
    var me = this, e = 0.07, A = {}, B = {};
    if (vue === 'avant' || vue === 'arriere') { var sg = vue === 'avant' ? 1 : -1, X = sg > 0 ? this.x1 : this.x0; return function (z, y, r) { r.x = X + me.bout(X, y, z); r.y = y; r.z = z; r.nx = sg; r.ny = -sg * (me.bout(X, y + e, z) - me.bout(X, y - e, z)) / (2 * e); r.nz = -sg * (me.bout(X, y, z + e) - me.bout(X, y, z - e)) / (2 * e); }; }
    if (vue === 'cote') return function (x, y, r) {
      me.flanc(x + e, y, A); var za = A.z; me.flanc(x - e, y, B); r.nx = -(za - B.z) / (2 * e); me.flanc(x, y + e, A); za = A.z; me.flanc(x, y - e, B); r.ny = -(za - B.z) / (2 * e); r.nz = 1;
      me.flanc(x, y, A); r.y = A.y; r.z = A.z; r.x = x + me.bout(x, A.y, A.z);
    };
    return function (x, z, r) { var y = me.dessus(x, z, A); r.nx = -(me.dessus(x + e, z, B) - me.dessus(x - e, z, B)) / (2 * e); r.nz = -(me.dessus(x, z + e, B) - me.dessus(x, z - e, B)) / (2 * e); r.ny = 1; r.x = x + me.bout(x, y, z); r.y = y; r.z = z; };
  };
  Carrosserie.prototype.construire = function (F) {
    var o = this.o, s = this.s, me = this, M = o.M, R = this.R, ra = s.ra, x0 = this.x0, x1 = this.x1, P = M.PEINT, i, k, h = s.habiter;
    var BAS = s.bas2 || M.PLASTIC, axs = s.ax.slice().sort(function (a, b) { return a - b; });
    function ref(x) { var v = Math.max(x0 + 3, Math.min(x1 - 3, x)); return [v, lin2(s.bas, x) + 1, 0]; } // bas dans la caisse : les nez plats gardent leurs normales dehors
    function stations(a, b) { var r = [a], n = Math.max(1, Math.round((b - a) / 3.1)), j; if (a === x0) r.push(a + 0.4, a + 1.2); for (j = 1; j < n; j++) { var v = a + (b - a) * j / n; if ((a !== x0 || v > a + 2) && (b !== x1 || v < b - 2)) r.push(v); } if (b === x1) r.push(b - 1.2, b - 0.4); r.push(b); return r; }
    var seg = [], tout = [], deb = x0;
    for (i = 0; i <= axs.length; i++) { var fin = i < axs.length ? axs[i] - R : x1; if (fin - deb > 0.3) { var st = stations(deb, fin); seg.push([st, 0]); tout = tout.concat(st); } if (i < axs.length) { var A = []; for (k = 0; k <= 12; k++) A.push(axs[i] - R * Math.cos(k / 12 * PI)); seg.push([A, 1]); tout = tout.concat(A); deb = axs[i] + R; } }
    var q = F.marque();
    var BANDES = [[[0, 1, 2], BAS], [[2, 2.7, 3.4, 4], P], [[4, 5], P], [[5, 5.6, 6.3, 7], P]];
    /* mêmes bandes partout ; au-dessus d'une roue les points sous l'arc remontent sur lui, avec les normales de la tôle entière (aucun pli parasite) */
    function normales(base, xs, ts, t0) {
      var a = {}, b = {}, c = {}, d = {}, p = {}, i, j, e = 0.05;
      for (i = 0; i < xs.length; i++) for (j = 0; j < ts.length; j++) {
        var x = Math.max(x0 + e, Math.min(x1 - e, xs[i])), v = Math.max(ts[0] + 0.02, Math.min(ts[ts.length - 1] - 0.02, Math.max(ts[j], t0 ? t0[i] : 0))), k = (base + i * ts.length + j) * 3;
        me.point(x - e, v, a); me.point(x + e, v, b); me.point(x, v - 0.02, c); me.point(x, v + 0.02, d); me.point(x, v, p);
        var ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - c.x, vy = d.y - c.y, vz = d.z - c.z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
        var o0 = ref(x); if (nx * (p.x - o0[0]) + ny * (p.y - o0[1]) + nz * p.z < 0) l = -l;
        F.n[k] = nx / l; F.n[k + 1] = ny / l; F.n[k + 2] = nz / l;
      }
    }
    function uvc(p, w) { me.zc.uv(p.x, p.y, w); }
    function uvd(p, w) { me.zd.uv(p.x, p.z, w); }
    seg.forEach(function (S) {
      var t0 = S[1] ? S[0].map(function (x) { return me.tDe(x, me.arc(x)); }) : null;
      BANDES.forEach(function (b) {
        if (t0 && Math.min.apply(null, t0) >= b[0][b[0].length - 1]) return;
        var base = o.surface(F, function (x, t, r) { return me.point(x, t0 ? Math.max(t, me.tDe(x, Math.max(me.arc(x), 0))) : t, r); }, S[0], b[0], ref, t0 ? P : b[1], uvc);
        normales(base, S[0], b[0], t0);
      });
    });
    /* capot et coffre : de la ceinture au milieu ; l'habitacle reste creux */
    var dessus = []; if (s.benne == null) dessus.push([x0, h.D[0] + 1.5]); dessus.push([h.A[0] - 2.2, x1]);
    dessus.forEach(function (b) { if (b[1] - b[0] < 0.5) return; var xs = [b[0]].concat(tout.filter(function (v, j, T) { return v > b[0] + 0.2 && v < b[1] - 0.2 && T.indexOf(v) === j; }), [b[1]]); [[7, 7.5, 8], [8, 8.7, 9.4, 10]].forEach(function (ts) { o.surface(F, function (x, t, r) { return me.point(x, t, r); }, xs, ts, ref, P, uvd); }); });
    /* passages de roues : voûte, fond sombre et jonc */
    axs.forEach(function (ax) {
      var an = o.suite(0, PI, 12), pf = s.lw + 1.6;
      function bord(a, rr, p) { var x = ax - R * Math.cos(a), y = ra + R * Math.sin(a); me.flanc(x, y, p); p.x = ax - rr * Math.cos(a) + me.bout(x, y, p.z); p.y = ra + rr * Math.sin(a); return p; }
      o.surface(F, function (a, v, r) { bord(a, R, r); r.z -= v * pf; }, an, [0, 1], function (a, v) { return [ax - 2 * R * Math.cos(a), ra + 2 * R * Math.sin(a), me.W2 - v * pf]; }, M.DESSOUS);
      o.surface(F, function (a, v, r) { r.x = ax - R * Math.cos(a) * v; r.y = Math.max(1.3, ra + R * Math.sin(a) * v); r.z = me.W2 - pf; }, an, [0, 1], [ax, ra, -30], M.DESSOUS);
      o.surface(F, function (a, v, r) { bord(a, R + (s.jonc ? v * s.jonc : -v * 0.02), r); r.z += s.jonc ? 0.22 - v * 0.14 : 0.03 - v * 0.55; }, an, [0, 1], function (a) { return [ax - (s.jonc ? 0 : 2 * R * Math.cos(a)), ra + (s.jonc ? 0 : 2 * R * Math.sin(a)), me.W2 - (s.jonc ? 9 : 2)]; }, s.ourlet || M.PLASTIC);
    });
    F.double(q);
    /* faces avant et arrière : mêmes hauteurs que les flancs, le haut épouse le capot ou le coffre */
    [1, -1].forEach(function (sg) {
      var X = sg > 0 ? x1 : x0, T = [0, 0.5, 1, 1.5, 2, 3, 4, 4.5, 5, 5.6, 6.3, 7], N = 12, tampon = [0, 0], base = F.p.length / 3, a, b, r = {}, r2 = {}, y7 = me.sec(X, 7, r).y, e = 0.06;
      T.forEach(function (t) {
        me.sec(X, t, r); var zb = r.z, yb = r.y;
        for (b = 0; b <= N; b++) {
          var c = -Math.cos(b / N * PI), z = c * zb, y = yb; if (t > 4.5) y += doux(4.5, 7, t) * (me.dessus(X, Math.min(Math.abs(z), zb * 0.999), r2) - y7);
          var nx = sg, ny = -sg * (me.bout(X, y + e, z) - me.bout(X, y - e, z)) / (2 * e), nz = -sg * (me.bout(X, y, z + e) - me.bout(X, y, z - e)) / (2 * e), w = Math.pow(Math.abs(c), 12) * 0.65;
          nz = nz * (1 - w) + (c < 0 ? -1 : 1) * w; if (t > 6) ny += 0.45;
          (sg > 0 ? me.zav : me.zar).uv(sg > 0 ? -z : z, y, tampon);
          F.s(X + me.bout(X, y, z), y, z, nx, ny, nz, tampon[0], tampon[1], t <= 1 ? BAS : P);
        }
      });
      for (a = 0; a < T.length - 1; a++) for (b = 0; b < N; b++) { var i0 = base + a * (N + 1) + b; F.t(i0, i0 + 1, i0 + N + 1); F.t(i0 + 1, i0 + N + 2, i0 + N + 1); }
    });
    /* plancher */
    var yf = lin2(s.bas, 0) + 0.3, zf = this.W2 - s.lw - 1.7, fl;
    function dalle(a, b, za, zb) { fl = [[a, za], [b, za], [b, zb], [a, zb]].map(function (p) { return F.s(p[0], yf, p[1], 0, -1, 0, 0.9995, 0.0005, M.DESSOUS); }); F.t(fl[0], fl[1], fl[2]); F.t(fl[0], fl[2], fl[3]); }
    dalle(x0 + 1.5, x1 - 1.5, -zf, zf);
    var bords = [x0 + 1].concat([].concat.apply([], axs.map(function (a) { return [a - R, a + R]; })), [x1 - 1]);
    for (i = 0; i < bords.length; i += 2) if (bords[i + 1] - bords[i] > 0.4) { dalle(bords[i], bords[i + 1], zf - 0.2, me.W2 - 1.2); dalle(bords[i], bords[i + 1], -me.W2 + 1.2, -zf + 0.2); }
  };

  /* Complète une fiche « dessin » pour le reste du jeu (capot ouvert, becquet, câbles, roues). */
  function dessinee(o, s) {
    var C = new Carrosserie(o, s), K = [], x, n = 8, i;
    for (i = 0; i <= n; i++) { x = s.x0 + (s.x1 - s.x0) * i / n; var P = C.points(x); K.push([x, P[0][1], P[5][1], P[10][1], P[0][0], P[3][0], P[7][0]]); }
    s.cles = K; s.cab = [s.habiter.D[0] - 0.5, s.habiter.A[0] - 0.4]; s.voie = C.W2 - s.lw / 2 - 0.12; s.nue = !s.livree; s.peindre = s.livree || function () {}; s.carrosserie = Carrosserie;
    return s;
  }

  /* ---------- équipements posés sur la tôle ---------- */
  function equiper(o, F, C, s, H, e) {
    var M = o.M, P = M.PEINT, plaque = o.plaque, disque = o.disque, av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), ds = C.surf('dessus'), q, i, r = {}, h = s.habiter;
    function bout(x) { var p = C.points(x); return { yb: p[0][1], yt: p[7][1], w: p[7][0] * 1.06 }; }
    var A = bout(C.x1), B = bout(C.x0);
    function quad(S, E, u0, u1, v0, v1, v0b, v1b) { // rectangle en parts de la face : u en largeur, v en hauteur ; v0b, v1b : hauteurs au bord extérieur
      var y = function (v) { return E.yb + (E.yt - E.yb) * v; }; return [[u0 * E.w, y(v0)], [u1 * E.w, y(v0b == null ? v0 : v0b)], [u1 * E.w, y(v1b == null ? v1 : v1b)], [u0 * E.w, y(v1)]];
    }
    function pose(S, E, p, dec, mat, cel, b, nu, nv) { plaque(F, S, quad(S, E, p[0], p[1], p[2], p[3], p[4], p[5]), nu || 6, nv || 2, dec, mat, cel, b); }
    function gonfle(p, du, dv) { return [p[0] - du, p[1] + du, p[2] - dv, p[3] + dv, p[4] == null ? undefined : p[4] - dv, p[5] == null ? undefined : p[5] + dv]; }
    function bloc(S, E, p, mat, cel, cadre) { pose(S, E, gonfle(p, 0.035, 0.035), 0.08, cadre || M.LAQUE); pose(S, E, p, 0.2, mat, cel, 0.14); }
    /* face avant */
    var f = e.avant;
    q = F.marque();
    if (f.phare === 'rond') [f.u || 0.68].concat(f.double ? [0.4] : []).forEach(function (u) { var y = A.yb + (A.yt - A.yb) * (f.v || 0.7), rr = f.r || 1.15; disque(F, av, u * A.w, y, rr * 1.22, 18, 0.12, M.CHROME); disque(F, av, u * A.w, y, rr, 18, 0.24, M.PHARE, 'phareRond', 0.34); });
    else bloc(av, A, f.phare, M.PHARE, f.cel || 'phareLed', f.cadre);
    if (f.clignotant !== false) pose(av, A, [0.76, 0.93, 0.34, 0.43], 0.14, M.ORANGE, null, 0.05, 4, 1);
    if (f.prise) { pose(av, A, f.prise, 0.12, M.NOIR, 'nid', 0, 4, 2); }
    F.double(q);
    if (f.grille) { var g = f.grille, pg = [g[0], -g[0], g[1], g[2], g[3] == null ? undefined : g[3], g[4] == null ? undefined : g[4]]; pg = [g[0], -g[0], g[1], g[2]];
      pose(av, A, gonfle(pg, -0.03, 0.04), 0.1, f.cadre2 || M.CHROME, null, 0, 12, 3); pose(av, A, pg, 0.18, M.NOIR, f.motif || 'nid', 0, 12, 3); }
    if (f.bouche) pose(av, A, [f.bouche, -f.bouche, 0.03, 0.22], 0.14, M.NOIR, 'lames', 0, 12, 2);
    if (f.lame) pose(av, A, [0.96, -0.96, -0.02, 0.07], 0.5, M.PLASTIC, null, 0, 14, 1);
    disque(F, av, 0, A.yb + (A.yt - A.yb) * (f.embleme || 0.86), 0.28, 10, 0.3, M.CHROME, null, 0.1);
    if (!f.sansPlaque) pose(av, A, [0.34, -0.34, 0.2, 0.42], 0.3, o.BLANC, e.plaque, 0, 4, 1); // côté droit du lecteur = -z devant
    /* face arrière */
    var a = e.arriere;
    q = F.marque();
    if (a.ronds) a.ronds.forEach(function (u) { var y = B.yb + (B.yt - B.yb) * 0.66; disque(F, ar, u * B.w, y, 1.15, 16, 0.12, M.CHROME); disque(F, ar, u * B.w, y, 0.9, 16, 0.24, M.FEU, 'feuRond', 0.3); });
    else bloc(ar, B, a.feu, M.FEU, a.cel || 'feuLed');
    pose(ar, B, [0.5, 0.68, 0.34, 0.43], 0.14, M.RECUL, null, 0, 3, 1);
    F.double(q);
    if (a.jonc) pose(ar, B, [0.42, -0.42, a.jonc, a.jonc + 0.07], 0.22, M.CHROME, null, 0, 8, 1);
    if (a.bandeau) pose(ar, B, [0.45, -0.45, a.bandeau, a.bandeau + 0.09], 0.2, M.FEU, 'feuLed', 0, 8, 1);
    pose(ar, B, [0.98, -0.98, -0.02, a.bas || 0.26], 0.12, a.pare || M.PLASTIC, null, 0, 16, 2);
    pose(ar, B, a.nom ? [-0.34, 0.34, 0.3, 0.5] : [-0.34, 0.34, 0.42, 0.64], 0.3, o.BLANC, e.plaque, 0, 4, 1);
    if (a.nom) pose(ar, B, [-0.36, 0.36, 0.6, 0.82], 0.3, M.LAQUE, a.nom, 0, 4, 1);
    /* côtés : bas de caisse, portes, poignées, baguette */
    q = F.marque();
    var yb = C.points(0)[0][1];
    if (e.portes) { var X = e.portes; X.forEach(function (x, k) { var P0 = {}, haut; C.ceinture(x, P0); haut = P0.y - 0.3; o.rainure(F, ct, x + (k === 0 ? 0.5 : 0), yb + 1.5, x, haut, 0.11, 1); }); o.rainure(F, ct, X[0] + 0.5, yb + 1.5, X[X.length - 1], yb + 1.5, 0.11, 1);
      for (i = 1; i < X.length; i++) { var cx = X[i] + 1, cy = lin2(s.epaule, X[i]) + 0.35; plaque(F, ct, [[cx, cy - 0.28], [cx + 2, cy - 0.24], [cx + 2, cy + 0.22], [cx, cy + 0.26]], 3, 1, 0.16, e.poignee || P); } }
    if (e.baguette) plaque(F, ct, [[C.x0 + 3, e.baguette], [C.x1 - 3, e.baguette - 0.1], [C.x1 - 3, e.baguette + 0.32], [C.x0 + 3, e.baguette + 0.42]], 40, 1, 0.13, e.matBaguette || M.CHROME);
    F.double(q);
    /* rétroviseurs : pied noir, coque peinte, miroir */
    var P1 = {}, xr = e.retroX == null ? h.A[0] - 2.4 : e.retroX; C.ceinture(xr, P1); var zr = P1.z, yr = P1.y + 0.55, coque = e.retro || P;
    q = F.marque(); o.tige(F, [xr + 0.6, yr - 0.5, zr - 0.3], [xr + 0.3, yr, zr + 0.9], 0.32, 0.26, 6, M.NOIR); o.boite(F, xr + 0.35, yr + 0.35, zr + 1.55, 0.95, 1.05, 2, coque, 0.42); o.boite(F, xr - 0.18, yr + 0.35, zr + 1.55, 0.14, 0.75, 1.65, M.CHROME, 0.05); F.double(q);
    /* échappements, essuie-glaces */
    if (e.echap) e.echap.forEach(function (z) { o.tige(F, [C.x0 + 1.6, B.yb + 0.15, z], [C.x0 - 0.35, B.yb + 0.15, z], 0.55, 0.6, 10, M.CHROME); o.tige(F, [C.x0 - 0.33, B.yb + 0.15, z], [C.x0 - 0.37, B.yb + 0.15, z], 0.45, 0.45, 10, M.DESSOUS, true); });
    if (!h.ouvert) o.essuie(F, H, -0.66); o.essuie(F, H, 0);
    /* capot : deux jours et deux plis */
    if (e.capot !== false) { q = F.marque(); o.rainure(F, ds, h.A[0] - 1.6, C.points(h.A[0] - 1.6)[7][0] - 0.9, C.x1 - 2.2, C.points(C.x1 - 2.2)[7][0] - 1.5, 0.11, 1); o.rainure(F, ds, h.A[0] - 0.6, 3.4, C.x1 - 2.4, 2.6, 0.16, -0.5); F.double(q); o.rainure(F, ds, C.x1 - 2.2, -C.points(C.x1 - 2.2)[7][0] + 1.5, C.x1 - 2.2, C.points(C.x1 - 2.2)[7][0] - 1.5, 0.11, 1); }
  }

  /* ================= fiches des voitures ================= */
  function voitures(o) {
    var M = o.M, F_ = o.fiches, P = M.PEINT, NO = M.NOIR, CH = M.CHROME, LQ = M.LAQUE, PL = M.PLASTIC;
    /* plaques d'immatriculation et noms : cellules dans le bloc d'atlas que la citadine n'emploie plus */
    var IMM = { citadine: 'PU-218-CE', berline: 'CO-734-ME', police: 'PL-027-PL', coupe: 'LX-308-CP', sport: 'FA-001-GT', supercar: 'AR-999-VT', muscle: 'V8-444-TR', luxe: 'PR-888-SG', gang: 'RQ-666-SH', cabriolet: 'RV-059-DC', pickup: 'BS-412-PK', toutterrain: 'CH-404-TT', van: 'BA-105-LN' };
    Object.keys(IMM).forEach(function (type, i) {
      var n = 'imm_' + type; o.cellules[n] = [(i % 2) * 236, Math.floor(i / 2) * 56, 232, 52];
      o.dessinCel(n, function (w, h) { var g = o.g; o.pave(0, 0, w, h, '#0b0c0f', 8); o.pave(8, 6, w - 16, h - 12, '#d6d2bd', 5); o.pave(8, 6, 24, h - 12, '#1c5a86'); g.fillStyle = '#15181f'; g.font = '900 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(IMM[type], w / 2 + 12, h / 2 + 2, w - 52); });
    });
    ['TAUREAU', 'REQUIN'].forEach(function (t, i) { var n = 'nom_' + t; o.cellules[n] = [i * 236, 400, 232, 56]; o.dessinCel(n, function (w, h) { var g = o.g; o.pave(0, 0, w, h, '#08090b', 6); g.fillStyle = '#c5cad0'; g.font = '900 42px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 2, w - 8); }); });
    function fiche(type, s) {
      dessinee(o, s); var e = s.equip, sup = s.plus; e.plaque = 'imm_' + type;
      function bout(x) { var C = new Carrosserie(o, s), p = C.points(x); return { y: p[0][1], h: p[7][1] - p[0][1], w: p[7][0] }; }
      var a = bout(s.x1), b = bout(s.x0);
      s.phare = [s.x1 - 0.5, a.y + a.h * 0.72, a.w * 0.72]; s.feu = [s.x0 + 0.3, b.y + b.h * 0.68, b.w * 0.76];
      s.plus = function (F, C, S, H, look) { equiper(o, F, C, s, H, e); if (sup) sup(F, C, s, H, look); };
      F_[type] = s;
    }
    var LED = [0.42, 0.93, 0.62, 0.86, 0.68, 0.9], CALANDRE = [0.36, 0.42, 0.82];

    fiche('berline', { H: 15, hF: 10, ra: 3.45, lw: 2.5, jante: 1, w: 9.25, x0: -21, x1: 21, ax: [13.3, -12.6],
      haut: [[-21, 9.7], [-19.5, 10.5], [-16, 10.65], [-10, 10.45], [0, 10.05], [9.6, 9.85], [14, 9.25], [18, 8.5], [20, 7.9], [21, 7.4]],
      bas: [[-21, 4], [-19, 3.1], [-16, 2.4], [0, 2.05], [17, 2.2], [20, 2.45], [21, 2.9]], epaule: [[-21, 8.3], [-14, 8.7], [0, 8.3], [13, 8.15], [19, 7], [21, 6.2]],
      plan: [[-21, 0.84], [-19, 0.95], [-13, 1], [13, 1], [18, 0.95], [20, 0.88], [21, 0.8]], bombe: [[-21, 0.3], [-14, 0.45], [9, 0.55], [15, 0.2], [21, 0.15]],
      nez: [[2.6, -0.5], [4, 0.1], [5.6, -0.1], [7, -0.6], [8, -1.6]], cul: [[3, -0.6], [4.8, 0.1], [7, 0], [9.6, -0.2], [10.4, -0.9]],
      habiter: { A: [9.6, 9.9], B: [2.2, 13.9], C: [-6.4, 14], D: [-14.4, 10.6], wT: 6.9, toit: 0.22, gb: 0.14, rB: 0.08, rC: 0.08, crown: 0.55, galbe: 0.2, bowA: 1.8, bowD: 1.2, matMontant: 'P', montants: [[0, 0, 'P'], [7.4, 2.1, 'V'], [-1, -1.4, 'N'], [-2, -2.3, 'V'], [-9.6, -7, 'P']] },
      equip: { avant: { phare: LED, grille: CALANDRE, bouche: 0.66, prise: [0.62, 0.9, 0.08, 0.3] }, arriere: { feu: [0.44, 0.92, 0.56, 0.82], jonc: 0.82 }, portes: [7.9, -1.4, -9.4], echap: [5.6, -5.6], baguette: 4.3, matBaguette: M.PLASTIC } });

    fiche('police', { H: 15.6, hF: 10.6, ra: 3.6, lw: 2.7, jante: 0, w: 9.6, x0: -22, x1: 22, ax: [13.8, -13.2], gyro: [-1.6, 15.9, 5],
      haut: [[-22, 10], [-20.5, 10.8], [-16, 10.95], [-10, 10.8], [0, 10.45], [10, 10.3], [14, 9.7], [19, 8.9], [21, 8.3], [22, 7.8]],
      bas: [[-22, 4.2], [-20, 3.3], [-17, 2.6], [0, 2.25], [18, 2.4], [21, 2.6], [22, 3.1]], epaule: [[-22, 8.6], [-14, 9], [0, 8.6], [14, 8.5], [20, 7.4], [22, 6.5]],
      plan: [[-22, 0.85], [-20, 0.95], [-14, 1], [14, 1], [19, 0.95], [21, 0.89], [22, 0.82]], bombe: [[-22, 0.3], [-14, 0.45], [10, 0.55], [16, 0.2], [22, 0.15]],
      nez: [[2.8, -0.4], [4.2, 0.1], [6, 0], [7.4, -0.5], [8.6, -1.6]], cul: [[3, -0.6], [5, 0.1], [8, 0], [10.8, -0.9]],
      habiter: { A: [10.2, 10.35], B: [3, 14.8], C: [-7, 14.8], D: [-15.2, 10.95], wT: 7.3, toit: 0.2, gb: 0.12, rB: 0.07, rC: 0.07, crown: 0.55, galbe: 0.18, bowA: 1.8, bowD: 1.2, matMontant: 'LAQUE', montants: [[0, 0, 'LAQUE'], [8, 2.9, 'V'], [-1.1, -1.5, 'N'], [-2.1, -2.4, 'V'], [-10.2, -7.6, 'LAQUE']] },
      livree: function (s, z) { // portières blanches, vague marine, liseré doré, capot et coffre marine, numéro 27 sur le toit
        var g = o.g, pave = o.pave;
        o.dessinZone(z.cote, function () {
          pave(-50, 0, 100, 30, '#101a3c'); g.fillStyle = '#e9ecf1'; g.beginPath(); g.moveTo(9.4, 30); g.lineTo(9.4, 8); g.quadraticCurveTo(8.6, 4.6, 4, 4.6); g.lineTo(-7, 4.6); g.quadraticCurveTo(-11, 4.8, -12.6, 8.6); g.lineTo(-13.4, 30); g.closePath(); g.fill();
          g.strokeStyle = '#d2a53a'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(21, 7.4); g.quadraticCurveTo(12, 7.6, 9.8, 7.2); g.moveTo(-13.1, 8.4); g.quadraticCurveTo(-16, 8.8, -22, 8.4); g.stroke();
        });
        o.dessinZone(z.dessus, function () { pave(9.4, -14, 20, 28, '#101a3c'); pave(-30, -14, 14.4, 28, '#101a3c'); g.save(); g.translate(-3.4, 0); g.rotate(Math.PI / 2); g.scale(1, -1); o.mot('27', 0, 0, 6.4, '#142354'); g.restore(); });
        o.dessinZone(z.avant, function () { pave(-13, 0, 26, 30, '#101a3c'); pave(-13, 0, 26, 3.1, '#0b0c0f'); });
        o.dessinZone(z.arriere, function () { pave(-13, 0, 26, 30, '#101a3c'); pave(-13, 0, 26, 3.7, '#0b0c0f'); o.mot('POLICE', 0, 8.8, 1.5, '#e9ecf1'); });
      },
      equip: { capot: false, retro: NO, avant: { phare: LED, grille: [0.38, 0.4, 0.84], cadre2: M.PLASTIC, motif: 'lames', bouche: 0.66 }, arriere: { feu: [0.46, 0.92, 0.54, 0.84] }, portes: [8.6, -1.4, -10.2], echap: [6, -6], poignee: M.LAQUE },
      plus: function (F, C, s, H) {
        var q = F.marque(), ct = C.surf('cote'), ds = C.surf('dessus'), MAR = M.MARINE;
        o.tige(F, [7.6, 11.6, 9.3], [8.8, 11.7, 9.4], 0.6, 0.6, 9, CH, M.PHARE); F.double(q);
        var FOND = o.mat(0xe9ecf1, 0, 0, 0.42);
        [1, -1].forEach(function (sg) { function cs(x, y, r) { ct(x, y, r); r.z *= sg; r.nz *= sg; } o.plaque(F, cs, [[-7.6 * sg, 5.4], [6.8 * sg, 5.4], [6.8 * sg, 8.2], [-7.6 * sg, 8.2]], 14, 5, 0.16, FOND, 'policeB'); o.plaque(F, cs, [[-6 * sg - 0.3, 4.5], [5.6 * sg - 0.3, 4.5], [5.6 * sg - 0.3, 5.3], [-6 * sg - 0.3, 5.3]], 10, 1, 0.15, FOND, 'lagune'); });
        o.plaque(F, ds, [[13.6, -2], [13.6, 2], [17.8, 1.9], [17.8, -1.9]], 4, 4, 0.16, MAR, 'ecusson');
        o.pareBuffle(F, 23.1, 19, 3.4, 7.6, NO);
        o.boite(F, -1.6, 15.45, 0, 2.6, 0.55, 12.6, NO, 0.15); o.boite(F, -1.6, 16.2, 0, 2.3, 1, 2, CH, 0.25);
        o.boite(F, -1.6, 16.2, 3.8, 2.6, 1.15, 5.4, M.GYB, 0.35, function (k, r) { o.uvCel('gyro', k[2] / 6 + 0.5, k[1] / 1.4 + 0.5, r); }); o.boite(F, -1.6, 16.2, -3.8, 2.6, 1.15, 5.4, M.GYR, 0.35, function (k, r) { o.uvCel('gyro', k[2] / 6 + 0.5, k[1] / 1.4 + 0.5, r); });
        o.tige(F, [-12.8, 12, 5.4], [-13.6, 18.5, 5.4], 0.12, 0.05, 4, NO); o.tige(F, [-12.8, 12, -5.4], [-13.6, 17, -5.4], 0.12, 0.05, 4, NO);
      } });

    fiche('citadine', { H: 16, hF: 9.4, ra: 3.2, lw: 2.3, jante: 1, w: 8.6, x0: -18, x1: 18, ax: [11.8, -11.6],
      haut: [[-18, 9.2], [-17, 10.1], [-12, 10.4], [0, 10.1], [9.5, 9.8], [13, 9.1], [16, 8.2], [18, 7]],
      bas: [[-18, 3.6], [-16, 2.6], [-12, 2.15], [12, 2.15], [16, 2.35], [18, 3]], epaule: [[-18, 8], [-11, 8], [0, 7.8], [12, 7.7], [16, 6.7], [18, 5.8]],
      plan: [[-18, 0.86], [-16, 0.97], [-10, 1], [11, 1], [15, 0.95], [17, 0.87], [18, 0.8]], bombe: [[-18, 0.3], [0, 0.4], [10, 0.6], [18, 0.2]],
      nez: [[2.6, -0.5], [4, 0.1], [5.6, -0.1], [7.6, -1.5]], cul: [[3, -0.5], [5, 0.2], [9, -0.3], [10.4, -0.8]],
      habiter: { A: [10.4, 9.9], B: [4.4, 14.5], C: [-12.8, 14.6], D: [-17, 10.4], wT: 6.6, toit: 0.3, gb: 0.12, rB: 0.08, rC: 0.06, crown: 0.7, galbe: 0.22, bowA: 1.6, bowD: 0.5, montants: [[0, 0, 'P'], [8.2, 4, 'V'], [-2, -2.3, 'N'], [-3, -3.2, 'V'], [-10.6, -10.2, 'N'], [-11.6, -11.2, 'V'], [-14.6, -12.4, 'P']] },
      equip: { avant: { phare: [0.4, 0.93, 0.6, 0.9, 0.66, 0.96], cel: 'phareDuo', grille: [0.3, 0.46, 0.7], bouche: 0.6 }, arriere: { feu: [0.66, 0.95, 0.5, 0.98], cel: 'feuCarre' }, portes: [8.8, -2.4, -11], echap: [5], baguette: 4.2, matBaguette: M.PLASTIC },
      plus: function (F) { o.tige(F, [-10.5, 15, 0], [-12.6, 18.2, 0], 0.13, 0.05, 4, NO); o.boite(F, -13.6, 14.75, 0, 2.2, 0.35, 11, NO, 0.12); } });

    fiche('coupe', { H: 13.2, hF: 10, ra: 3.45, lw: 2.9, jante: 0, w: 9.5, x0: -21, x1: 21, ax: [13.4, -12.4], lisse: true,
      haut: [[-21, 9.3], [-19.6, 10.2], [-15, 10.3], [-6, 9.4], [3, 9], [8, 9], [14, 8.7], [18, 7.7], [21, 6.2]],
      bas: [[-21, 4], [-19, 3], [-15, 2], [0, 1.7], [17, 1.85], [21, 2.3]], epaule: [[-21, 8], [-13, 8.5], [-2, 7.6], [6, 7.5], [13.4, 7.7], [18, 6.4], [21, 5]],
      plan: [[-21, 0.82], [-19, 0.94], [-13, 1], [-2, 0.95], [6, 0.95], [13, 1], [18, 0.93], [21, 0.76]], bombe: [[-21, 0.2], [-10, 0.5], [8, 0.5], [14, -0.1], [21, 0.1]],
      nez: [[2, -0.3], [3.4, 0.2], [5, -0.3], [7, -1.8]], cul: [[3, -0.5], [5, 0.2], [8, 0.1], [10.3, -0.6]],
      habiter: { A: [7.8, 9], B: [0.2, 12.7], C: [-6, 12.7], D: [-16.8, 10.4], wT: 6.5, toit: 0.2, gb: 0.2, rB: 0.08, rC: 0.1, crown: 0.7, galbe: 0.2, bowA: 2.2, bowD: 1.2, matMontant: 'LAQUE', montants: [[0, 0, 'LAQUE'], [5.4, 0, 'V'], [-6.4, -5.4, 'LAQUE'], [-7.2, -6.2, 'V'], [-11, -7.4, 'P']] },
      equip: { avant: { phare: [0.44, 0.95, 0.6, 0.82, 0.68, 0.92], grille: [0.4, 0.12, 0.5], cadre2: M.LAQUE, prise: [0.56, 0.92, 0.08, 0.42] }, arriere: { feu: [0.3, 0.94, 0.7, 0.86], bas: 0.3 }, portes: [5.6, -6.6], echap: [6, -6] },
      plus: function (F, C) { o.surface(F, function (u, v, p) { p.x = -18.4 - u * 2.4 + v * v * 0.6; p.z = v * 8; p.y = 10.45 + u * u * 0.75; }, o.suite(0, 1, 3), o.suite(-1, 1, 8), [-19, 0, 0], P); } });

    fiche('sport', { H: 12.2, hF: 9.8, ra: 3.4, lw: 3, jante: 0, w: 9.6, x0: -21, x1: 21, ax: [13, -12.4], lisse: true, aile: 0.55,
      haut: [[-21, 8.8], [-19.5, 9.9], [-14, 10.1], [-6, 9], [3, 8.3], [8.6, 8.3], [13, 8.4], [17, 7.2], [21, 5]],
      bas: [[-21, 3.8], [-19, 2.8], [-15, 1.8], [0, 1.5], [17, 1.6], [21, 2]], epaule: [[-21, 7.7], [-13, 8.1], [-2, 6.8], [6, 6.8], [13, 7.6], [17, 6], [21, 3.9]],
      plan: [[-21, 0.84], [-19, 0.95], [-13, 1], [-3, 0.93], [5, 0.93], [13, 1], [18, 0.93], [21, 0.74]], bombe: [[-21, 0.2], [-12, 0.2], [4, 0.3], [12, -0.8], [17, -0.6], [21, 0]],
      nez: [[1.8, -0.2], [2.8, 0.2], [4, -0.3], [5.4, -1.8]], cul: [[3, -0.4], [5, 0.3], [8, 0.1], [10, -0.6]],
      habiter: { A: [9, 8.35], B: [1.4, 11.8], C: [-4.4, 11.8], D: [-15.4, 10.1], wT: 6.2, toit: 0.15, gb: 0.22, rB: 0.1, rC: 0.1, crown: 0.65, galbe: 0.22, bowA: 2.6, bowD: 1, matMontant: 'LAQUE', montants: [[0, 0, 'LAQUE'], [6.6, 1.2, 'V'], [-4, -3.6, 'LAQUE'], [-5, -4.6, 'V'], [-8, -5.2, 'P']] },
      equip: { avant: { phare: [0.5, 0.94, 0.66, 0.9, 0.76, 0.98], grille: [0.38, 0.14, 0.56], cadre2: M.LAQUE, prise: [0.56, 0.94, 0.08, 0.48], lame: true, clignotant: false }, arriere: { feu: [0.2, 0.93, 0.7, 0.85], bas: 0.34 }, portes: [6, -5.4], echap: [2.4, 1, -1, -2.4], retroX: 6 },
      plus: function (F, C) {
        var q = F.marque(), ct = C.surf('cote'); o.plaque(F, ct, [[-5.6, 4], [-8.6, 4.6], [-8.6, 7.4], [-4.8, 6.4]], 5, 4, 0.14, NO, 'nid'); o.boite(F, -18, 10.5, 6, 1.4, 1.8, 0.4, LQ, 0.1); F.double(q);
        o.surface(F, function (u, v, p) { var a = u * 2 * Math.PI; p.x = -18.8 + Math.cos(a) * 1.7 + v * v * 0.5; p.y = 11.6 + Math.sin(a) * 0.22 - Math.cos(a) * 0.2; p.z = v * 8.8; }, o.suite(0, 1, 6), o.suite(-1, 1, 6), function (u, v) { return [-18.8, 11.6, v * 8.8]; }, P);
        o.boite(F, 20.6, 1.7, 0, 2, 0.3, 14, LQ, 0.1);
      } });

    fiche('supercar', { H: 11.4, hF: 9, ra: 3.35, lw: 3.3, jante: 0, w: 10.1, x0: -22, x1: 22, ax: [13.6, -12.8], lisse: true, aile: 0.6,
      haut: [[-22, 8.6], [-20, 9.6], [-13, 10.2], [-6, 8.8], [3, 7.6], [11, 7.5], [14, 7.9], [18, 6.6], [22, 3.6]],
      bas: [[-22, 4], [-20, 2.8], [-15, 1.7], [0, 1.35], [17, 1.35], [22, 1.6]], epaule: [[-22, 7.4], [-13, 8], [-4, 5.6], [5, 5.6], [13.6, 7.4], [18, 5.4], [22, 2.8]],
      plan: [[-22, 0.88], [-19, 0.98], [-12, 1], [-3, 0.9], [5, 0.9], [13, 0.99], [18, 0.93], [22, 0.72]], bombe: [[-22, 0.1], [-12, -0.4], [0, 0.2], [10, -0.6], [15, -1], [22, 0]],
      nez: [[1.4, 0.5], [2.4, 0], [3.8, -1.6]], cul: [[3, -0.3], [5, 0.4], [7.4, -0.1], [9.8, 0.2]],
      habiter: { A: [12, 7.55], B: [3.2, 11], C: [-2.6, 11], D: [-11, 9.9], wT: 5.8, toit: 0.15, gb: 0.2, rB: 0.1, rC: 0.1, crown: 0.6, galbe: 0.2, bowA: 3.2, bowD: 0.8, matToit: 'LAQUE', matMontant: 'LAQUE', vD: 'LAQUE', montants: [[0, 0, 'LAQUE'], [8.4, 2.8, 'V'], [-3.4, -2.4, 'P']] },
      equip: { avant: { phare: [0.52, 0.96, 0.6, 0.94, 0.7, 1], grille: [0.4, 0.12, 0.56], cadre2: M.LAQUE, prise: [0.56, 0.95, 0.08, 0.46], lame: true, clignotant: false, embleme: 0.82 }, arriere: { feu: [0.3, 0.94, 0.68, 0.84], bas: 0.42 }, portes: [8.4, -3.6], echap: [2, -2], retroX: 8.6, capot: false },
      plus: function (F, C) {
        var q = F.marque(), ct = C.surf('cote'); o.plaque(F, ct, [[-4.4, 3.4], [-8.4, 4.4], [-8.4, 7.6], [-3.4, 6]], 6, 4, 0.14, NO, 'nid'); o.boite(F, -19.4, 10.6, 8, 1.4, 1.8, 0.4, LQ, 0.1); F.double(q);
        for (var i = 0; i < 4; i++) o.boite(F, -13 - i * 1.7, 10.45 - i * 0.1, 0, 0.9, 0.2, 8, LQ, 0.05);
        o.surface(F, function (u, v, p) { var a = u * 2 * Math.PI; p.x = -20.2 + Math.cos(a) * 1.9 + v * v * 0.7; p.y = 11.8 + Math.sin(a) * 0.22 - Math.cos(a) * 0.2; p.z = v * 10; }, o.suite(0, 1, 6), o.suite(-1, 1, 8), function (u, v) { return [-20.2, 11.8, v * 10]; }, P);
      } });

    fiche('muscle', { H: 14, hF: 11, ra: 3.55, lw: 3, jante: 0, w: 9.6, x0: -22, x1: 22, ax: [14.2, -12.6], aile: 0.55,
      haut: [[-22, 10.4], [-20.5, 11], [-17, 10.9], [-10, 10.6], [0, 10.1], [7, 10.1], [14, 10], [19, 9.6], [22, 8.8]],
      bas: [[-22, 4.2], [-20, 3.2], [-16, 2.4], [0, 2.1], [18, 2.3], [22, 3]], epaule: [[-22, 8.8], [-12, 9.2], [-2, 8.2], [8, 8.2], [14.2, 8.5], [22, 7.2]],
      plan: [[-22, 0.88], [-20, 0.97], [-13, 1], [-2, 0.96], [6, 0.96], [14, 1], [19, 0.97], [22, 0.9]], bombe: [[-22, 0.2], [-14, 0.5], [6, 0.6], [14, 0.5], [22, 0.3]],
      nez: [[2.8, -0.9], [4.4, 0], [5.6, -0.5], [7, -0.3], [9, 0.1], [9.8, -0.5]], cul: [[3, -0.7], [5, 0.2], [8, 0], [10.6, 0.3], [11.4, -0.4]],
      habiter: { A: [6.4, 10.1], B: [-0.2, 13.5], C: [-7.6, 13.5], D: [-16.6, 10.95], wT: 6.9, toit: 0.2, gb: 0.12, rB: 0.07, rC: 0.08, crown: 0.6, galbe: 0.18, bowA: 1.6, bowD: 1, montants: [[0, 0, 'P'], [4.2, -0.2, 'V'], [-6.4, -5.8, 'P'], [-7.6, -6.8, 'V'], [-10.4, -7.8, 'P']] },
      equip: { avant: { phare: 'rond', u: 0.76, v: 0.64, double: true, r: 1.05, grille: [0.96, 0.4, 0.86], motif: 'lames', bouche: 0.6, clignotant: false }, arriere: { feu: [0.36, 0.94, 0.58, 0.82], cel: 'feuBarres', jonc: 0.86, pare: M.CHROME, bas: 0.2, nom: 'nom_TAUREAU' }, portes: [5.4, -6.4], echap: [6.4, 4.8, -4.8, -6.4], poignee: CH },
      plus: function (F) {
        o.surface(F, function (u, v, p) { var w = 3.2 - u * 0.5; p.x = 16 - u * 8; p.z = v * w; p.y = 10.3 + (1 - v * v * v * v) * (1.15 - u * 0.75) * doux(-0.02, 0.1, u + 0.08); }, o.suite(0, 1, 4), o.suite(-1, 1, 8), [12, 0, 0], P);
        o.surface(F, function (u, v, p) { p.x = 16.02; p.z = v * 3.05; p.y = 10.35 + u * (1 - v * v * v * v) * 0.95; }, [0, 1], o.suite(-1, 1, 8), [0, 10, 0], M.DESSOUS);
      } });

    fiche('luxe', { H: 15.8, hF: 11.4, ra: 3.7, lw: 2.8, jante: 2, w: 9.8, x0: -23, x1: 23, ax: [15.2, -13.8],
      haut: [[-23, 10.3], [-21.4, 11.2], [-17, 11.4], [-8, 11.2], [0, 10.9], [9, 10.8], [15, 10.6], [20, 10], [23, 9]],
      bas: [[-23, 4], [-21, 3], [-18, 2.4], [0, 2.1], [19, 2.3], [23, 3]], epaule: [[-23, 8.8], [-14, 9.4], [0, 9], [15, 8.9], [20, 8], [23, 7]],
      plan: [[-23, 0.84], [-21, 0.95], [-14, 1], [15, 1], [20, 0.96], [23, 0.86]], bombe: [[-23, 0.3], [-15, 0.5], [10, 0.6], [23, 0.4]],
      nez: [[2.8, -0.6], [4.4, 0.1], [6, 0], [9, -0.4], [9.8, -1]], cul: [[3, -0.6], [5, 0.2], [8, 0], [11.4, -1]],
      habiter: { A: [8.4, 10.85], B: [2.2, 15.4], C: [-10.6, 15.4], D: [-17.4, 11.4], wT: 7.3, toit: 0.22, gb: 0.1, rB: 0.07, rC: 0.07, crown: 0.6, galbe: 0.16, bowA: 1.6, bowD: 0.9, jonc: 'CHROME', montants: [[0, 0, 'P'], [6.6, 1.9, 'V'], [-2.2, -2.4, 'N'], [-3.2, -3.4, 'V'], [-11.4, -9.6, 'P']] },
      equip: { avant: { phare: [0.46, 0.93, 0.68, 0.9], grille: [0.36, 0.3, 0.92], motif: 'persienne', prise: [0.56, 0.9, 0.08, 0.3], embleme: 0.97 }, arriere: { feu: [0.52, 0.93, 0.56, 0.86], cel: 'feuBarres', jonc: 0.88, pare: M.CHROME, bas: 0.18 }, portes: [7.4, -2.6, -10.8], echap: [6, -6], poignee: CH, baguette: 4.2 } });

    fiche('gang', { H: 13.6, hF: 10.8, ra: 3.35, lw: 2.8, jante: 2, w: 9.6, x0: -22, x1: 22, ax: [14.2, -12.8], bas2: M.CHROME,
      haut: [[-22, 10.6], [-20, 11], [-14, 10.3], [-6, 9.8], [6, 9.6], [14, 9.3], [20, 8.9], [22, 8.4]],
      bas: [[-22, 3.6], [-20, 2.6], [-16, 1.8], [0, 1.6], [18, 1.8], [22, 2.6]], epaule: [[-22, 8.8], [-13, 8.4], [0, 7.6], [14, 7.7], [22, 7]],
      plan: [[-22, 0.9], [-20, 0.98], [-13, 1], [14, 1], [20, 0.97], [22, 0.92]], bombe: [[-22, 0.2], [0, 0.35], [22, 0.3]], ventre: 0.02,
      nez: [[2.6, -1.2], [4, -0.4], [6, -0.1], [8.4, 0.5], [9, -0.2]], cul: [[3, -0.5], [5, 0.2], [8, -0.1], [11, 0.8], [11.6, 0.2]],
      habiter: { A: [6.4, 9.6], B: [0.4, 12.9], C: [-8.4, 12.9], D: [-14.8, 10.3], wT: 7.2, toit: 0.2, gb: 0.1, rB: 0.06, rC: 0.06, crown: 0.55, galbe: 0.14, bowA: 1.2, bowD: 0.8, matToit: 'NOIRMAT', jonc: 'CHROME', montants: [[0, 0, 'P'], [4.4, 0.2, 'V'], [-7.8, -6.2, 'NOIRMAT']] },
      equip: { avant: { phare: 'rond', u: 0.8, v: 0.66, double: true, r: 0.95, grille: [0.62, 0.36, 0.84], motif: 'lames', bouche: 0.8, clignotant: false, sansPlaque: true }, arriere: { feu: [0.7, 0.94, 0.4, 0.96], cel: 'feuCarre', pare: M.CHROME, nom: 'nom_REQUIN' }, portes: [3.6, -8], echap: [6, -6], poignee: CH, baguette: 4, retro: CH },
      plus: function (F, C) { // le « Requin » : mâchoire, ouïes et aileron dorsal
        var q = F.marque(), av = C.surf('avant'), ct = C.surf('cote'), IV = M.IVOIRE, i, P0 = C.points(21.9), y0 = P0[0][1], h = P0[7][1] - y0;
        for (i = 0; i < 5; i++) { var z = 0.7 + i * 1.3; o.plaque(F, av, [[z - 0.5, y0 + h * 0.33], [z + 0.5, y0 + h * 0.33], [z, y0 + h * 0.47], [z, y0 + h * 0.47]], 1, 1, 0.3, IV); o.plaque(F, av, [[z - 0.05, y0 + h * 0.2], [z + 0.05, y0 + h * 0.2], [z + 0.55, y0 + h * 0.34], [z - 0.55, y0 + h * 0.34]], 1, 1, 0.31, IV); }
        for (i = 0; i < 4; i++) o.plaque(F, ct, [[8.6 - i * 1.3, 5], [9 - i * 1.3, 5], [8.2 - i * 1.3, 7.4], [7.8 - i * 1.3, 7.4]], 1, 3, 0.14, M.LAQUE);
        var VENTRE = o.mat(0xd6dade, 0, 0.1, 0.3), haut = [[-21.4, 3.4], [-14, 5], [-2, 4.6], [8, 4.5], [21.4, 5.2]]; // ventre clair : sa limite ondule comme avant
        for (i = 0; i < 4; i++) { var a = haut[i], b = haut[i + 1]; o.plaque(F, ct, [[a[0], 1], [b[0], 1], [b[0], b[1]], [a[0], a[1]]], 14, 4, 0.1, VENTRE); }
        F.double(q);
        function aileron(k) { o.surface(F, function (u, v, p) { var h2 = Math.pow(1 - u, 0.6); p.x = -1.6 - u * 5 - v * 2.4; p.y = 12.85 + v * h2 * 2.4; p.z = k; }, o.suite(0, 1, 3), [0, 1], [-4, 12, -5 * k / 0.16], M.NOIR); } aileron(0.16); aileron(-0.16);
      } });

    fiche('cabriolet', { H: 11.4, hF: 10, ra: 3.35, lw: 2.4, jante: 2, w: 9.3, x0: -23, x1: 23, ax: [14.6, -12.6], lisse: true, aile: 0.9, ventre: 0.07,
      haut: [[-23, 8.6], [-21, 10], [-15, 10.2], [-6, 9.4], [2, 9.4], [6, 9.7], [14, 9.7], [20, 9], [23, 7]],
      bas: [[-23, 4.2], [-21, 3.2], [-16, 2.3], [0, 2.1], [19, 2.4], [23, 3.6]], epaule: [[-23, 7], [-13, 8.6], [-3, 7.4], [6, 7.6], [14.6, 8.2], [23, 5.6]],
      plan: [[-23, 0.74], [-20, 0.92], [-13, 1], [-3, 0.93], [6, 0.93], [14, 0.99], [20, 0.88], [23, 0.66]], bombe: [[-23, 0.2], [-12, 0.2], [4, 0.6], [15, -0.3], [23, 0.2]],
      nez: [[2.4, -0.8], [4, 0.2], [5.5, 0.1], [8, -1.6]], cul: [[2.6, -0.8], [5, 0.4], [7, 0], [9.6, -1.4]], bow: 2.4, bowr: 2,
      habiter: { ouvert: true, A: [6, 9.8], B: [3, 13.4], C: [-8, 13.2], D: [-12, 10], wT: 7.8, crown: 0.5, bowA: 1.6, montants: [[0, 0, 'P'], [-4, -4, 'V']] },
      equip: { avant: { phare: 'rond', u: 0.76, v: 0.7, r: 1.35, grille: [0.42, 0.2, 0.62], motif: 'lames', embleme: 0.8 }, arriere: { ronds: [0.74], pare: M.CHROME, bas: 0.2 }, portes: [4.4, -7.4], echap: [5.4], poignee: CH, baguette: 6.6, retro: CH },
      plus: function (F) {
        o.surface(F, function (u, v, p) { p.x = -12.6 - u * 3.4; p.z = v * 7.8; p.y = 10 + Math.sin(u * Math.PI) * 0.9 - v * v * v * v * 0.5; }, o.suite(0, 1, 4), o.suite(-1, 1, 8), [-14, 0, 0], M.CUIR);
      } });

    fiche('pickup', { H: 19, hF: 12, ra: 4, lw: 3.1, jante: 3, w: 10.2, x0: -25, x1: 25, ax: [15.8, -14.6], lisse: true, benne: -7.2, jeu: 0.65, aile: 0.5, jonc: 0.9, ourlet: M.PLASTIC,
      haut: [[-25, 11.6], [-8, 11.7], [-4, 11.5], [8, 11.4], [14, 11.7], [20, 11.3], [23.5, 10.6], [25, 9.8]],
      bas: [[-25, 5], [-22, 4], [-10, 3.3], [8, 3.2], [20, 3.6], [25, 4.4]], epaule: [[-25, 9.8], [-10, 9.8], [0, 9.5], [15.8, 9.6], [25, 8.2]],
      plan: [[-25, 0.95], [-23, 1], [18, 1], [22, 0.96], [25, 0.88]], bombe: [[-25, 0], [8, 0.3], [14, 0.6], [25, 0.3]], ventre: 0.02, bow: 1.4, bowr: 0.3,
      nez: [[3.4, -0.8], [5.4, 0.1], [9, 0], [10.6, -0.8]], cul: [[3.4, -0.3], [6, 0.1], [11.6, 0]],
      habiter: { A: [10.6, 11.4], B: [6.4, 17.6], C: [-5.6, 17.8], D: [-7, 11.7], wT: 8.1, toit: 0.15, gb: 0.08, rB: 0.05, rC: 0.04, crown: 0.6, galbe: 0.15, bowA: 1.4, bowD: 0.2, montants: [[0, 0, 'P'], [8.8, 5.8, 'V'], [0.8, 0.6, 'N'], [-0.2, -0.4, 'V'], [-5.2, -4.8, 'P']] },
      equip: { avant: { phare: [0.62, 0.95, 0.6, 0.86], cel: 'phareDuo', grille: [0.58, 0.3, 0.9], motif: 'lames', bouche: 0.6, embleme: 0.6 }, arriere: { feu: [0.8, 0.96, 0.42, 0.9], cel: 'feuCarre', pare: M.CHROME, bas: 0.16 }, portes: [9, 0.4, -6.2], echap: [-6.4], poignee: NO, retro: NO, retroX: 9 },
      plus: function (F, C, s) {
        var q = F.marque();
        o.boite(F, 1, 2.9, 10.4, 19, 0.6, 2, M.ACIER, 0.2);
        o.boite(F, -16.2, 6.8, 0, 17.6, 0.5, 18.4, PL, 0.1);
        o.surface(F, function (x, v, p) { var b = C.points(x)[7]; p.x = x; p.z = b[0] - v * 1.2; p.y = b[1] - 0.05 + Math.sin(v * Math.PI) * 0.25; }, o.suite(-24.9, -7.2, 8), [0, 0.5, 1], [-16, 0, 9], PL);
        o.surface(F, function (x, v, p) { var b = C.points(x)[7]; p.x = x; p.z = b[0] - 1.2; p.y = b[1] - v * (b[1] - 6.9); }, o.suite(-24.9, -7.2, 8), [0, 1], function (x) { return [x, 8, 30]; }, P);
        F.double(q);
        var w = C.points(-24)[7][0];
        o.boite(F, -7.5, 9.2, 0, 0.6, 5, 2 * (C.points(-7.5)[7][0] - 0.2), P, 0.2); o.boite(F, -24.4, 9.3, 0, 0.7, 4.8, 2 * w - 1.6, P, 0.25); o.boite(F, -24.6, 11.7, 0, 1.2, 0.5, 2 * w - 1.4, PL, 0.15);
        for (var i = -3; i <= 3; i++) o.boite(F, -16.2, 7.1, i * 2.5, 17, 0.18, 0.8, NO, 0.05);
        o.boite(F, 25.4, 4.9, 0, 1.6, 2, 16.6, PL, 0.6); o.boite(F, -25.6, 5, 0, 1.3, 1.4, 18, CH, 0.3); o.boite(F, -26.4, 4.2, 0, 1.6, 0.5, 1.2, M.ACIER, 0.1);
      } });

    fiche('toutterrain', { H: 21, hF: 12, ra: 4.05, lw: 3.2, jante: 3, w: 10.1, x0: -22, x1: 22, ax: [13.8, -13], lisse: true, jeu: 0.65, aile: 0.55, jonc: 1, ourlet: M.PLASTIC, bas2: M.PLASTIC,
      haut: [[-22, 11.6], [-20, 12], [0, 11.6], [10, 11.5], [14, 11.8], [19, 11.3], [22, 10.2]],
      bas: [[-22, 5.6], [-19, 4.4], [-8, 3.6], [8, 3.6], [18, 4], [22, 5]], epaule: [[-22, 9.8], [-13, 9.9], [0, 9.5], [13.8, 9.6], [22, 8.4]],
      plan: [[-22, 0.92], [-20, 1], [15, 1], [20, 0.94], [22, 0.85]], bombe: [[-22, 0.2], [10, 0.4], [16, 0.55], [22, 0.3]], ventre: 0.03, bow: 1.3, bowr: 0.5,
      nez: [[3.8, -0.9], [6, 0.1], [8.6, 0], [11, -1.2]], cul: [[3.6, -0.3], [8, 0.2], [12, -0.3]],
      habiter: { A: [9.6, 11.55], B: [5.4, 18.4], C: [-18.6, 18.7], D: [-21.2, 12], wT: 8.1, toit: 0.2, gb: 0.08, rB: 0.05, rC: 0.05, crown: 0.6, galbe: 0.18, bowA: 1.4, bowD: 0.3, matMontant: 'LAQUE', montants: [[0, 0, 'LAQUE'], [8, 5, 'V'], [0, -0.2, 'N'], [-1, -1.2, 'V'], [-9.6, -9.6, 'N'], [-10.6, -10.6, 'V'], [-17.8, -16.4, 'P']] },
      equip: { avant: { phare: [0.56, 0.94, 0.64, 0.9], grille: [0.52, 0.38, 0.88], motif: 'lames', bouche: 0.6 }, arriere: { feu: [0.78, 0.95, 0.5, 0.96], cel: 'feuCarre' }, portes: [8.6, -0.6, -10], echap: [6.4], poignee: NO, retroX: 8 },
      plus: function (F, C) {
        var q = F.marque();
        o.boite(F, 0.3, 3.2, 10.6, 17, 0.7, 2, PL, 0.3); o.tuyau(F, [[3, 19.9, 6.8], [-17, 20.1, 6.8]], 0.28, 6, NO); o.tuyau(F, [[3, 18.8, 6.8], [3, 19.9, 6.8]], 0.24, 5, NO); o.tuyau(F, [[-17, 19, 6.8], [-17, 20.1, 6.8]], 0.24, 5, NO);
        F.double(q);
        for (var k = 0; k < 4; k++) o.boite(F, 1 - k * 5.4, 20.05, 0, 0.6, 0.28, 13.6, NO, 0.1);
        o.tige(F, [-22.2, 9.8, 0], [-24.4, 9.8, 0], 3.9, 3.9, 18, M.GOMME, M.GOMME); o.tige(F, [-24.3, 9.8, 0], [-24.7, 9.8, 0], 2.3, 2.1, 14, M.ALU, true);
      } });

    fiche('van', { H: 22.4, hF: 11.4, ra: 3.75, lw: 2.9, jante: 1, w: 11.6, x0: -23.6, x1: 23.6, ax: [16.2, -14.6], aile: 0.3, bas2: M.PLASTIC, jonc: 0.7, ourlet: M.PLASTIC,
      haut: [[-23.6, 12.2], [15, 12.2], [18, 11.6], [21, 10.6], [23.6, 8.8]],
      bas: [[-23.6, 4], [-21, 3.1], [-10, 2.7], [10, 2.7], [21, 2.9], [23.6, 3.6]], epaule: [[-23.6, 9.6], [15, 9.6], [21, 8.6], [23.6, 7]],
      plan: [[-23.6, 0.96], [-22, 1], [17, 1], [21, 0.95], [23.6, 0.82]], bombe: [[-23.6, 0], [15, 0.2], [23.6, 0.2]], ventre: 0.02, bow: 2, bowr: 0.4,
      nez: [[3, -0.8], [4.6, 0.1], [6.4, 0], [9, -1.4]], cul: [[3, -0.2], [6, 0.2], [12, 0]],
      habiter: { vD: 'P', A: [20.6, 10.85], B: [13.4, 20.4], C: [-22.4, 21], D: [-23.4, 12.3], wT: 9.9, toit: 0.25, rB: 0.07, rC: 0.03, gb: 0.1, crown: 0.9, galbe: 0.35, bowA: 2.2, bowD: 0.4, montants: [[0, 0, 'P'], [17.4, 12.9, 'V'], [6, 6.2, 'P'], [3, 3, 'P']] },
      equip: { avant: { phare: [0.56, 0.95, 0.56, 0.82, 0.66, 0.96], cel: 'phareDuo', grille: [0.5, 0.36, 0.72], motif: 'lames', bouche: 0.7 }, arriere: { feu: [0.84, 0.97, 0.44, 1], cel: 'feuCarre' }, portes: [17.6, 5, -10], echap: [-7], poignee: NO, retro: NO, retroX: 17.6, capot: false },
      plus: function (F, C, s, H, look) {
        var q = F.marque(), ct = C.surf('cote'), i;
        o.plaque(F, ct, [[-10, 11], [4, 11], [4, 11.5], [-10, 11.5]], 10, 1, 0.14, NO); F.double(q);
        if (!look) { [1, -1].forEach(function (k) { var b = F.p.length / 3, xs = k > 0 ? [-20, 0.5] : [0.5, -20], uv = [0, 0]; [[xs[0], 13.4, 11.62, 0, 0], [xs[1], 13.4, 11.62, 1, 0], [xs[1], 19, 11.1, 1, 1], [xs[0], 19, 11.1, 0, 1]].forEach(function (p) { o.uvCel('baleine', p[3], p[4], uv); F.s(p[0], p[1], p[2] * k, 0, 0.1, k, uv[0], uv[1], P); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3); });
          q = F.marque(); o.tuyau(F, [[7, 21.5, 7.4], [-20, 21.8, 7.4]], 0.25, 5, M.ALU); F.double(q); for (i = 0; i < 5; i++) o.boite(F, 5 - i * 5.8, 21.75, 0, 0.7, 0.3, 15.2, M.ALU, 0.1); }
        o.boite(F, -24, 4.3, 0, 1.4, 1.1, 21, NO, 0.3);
      } });
  }

  function ajouter(o) {
    var M = o.M, mat = o.mat, boite = o.boite, tige = o.tige, tuyau = o.tuyau, plaque = o.plaque, disque = o.disque, surface = o.surface, suite = o.suite, fiches = o.fiches, CH = M.CHROME, NO = M.NOIR, LQ = M.LAQUE, PE = M.PEINT;
    var OMBRE = mat(0x0b0c0e, 0, 0, 0.8), NEON = mat(0x35e6d2, 0, 0, 0.4, 7), ROSE = mat(0xff3d8b, 0, 0, 0.4, 7);
    function rien() {}
    /* Pièce commune : optiques en plaques posées sur la tôle. */
    function optique(F, S, q, cel, M2, b) { plaque(F, S, q, 9, 5, 0.2, LQ); var c = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; plaque(F, S, q.map(function (p) { return [c[0] + (p[0] - c[0]) * 0.9, c[1] + (p[1] - c[1]) * 0.82]; }), 9, 5, 0.42, M2, cel, b == null ? 0.18 : b); }

    voitures(o);

    /* ---------- voiture à sustentation : sans roues, lisse, bandeaux lumineux ---------- */
    fiches.volante = { H: 13, hF: 9.6, ra: 3, lw: 2, ax: [], sustente: true, galbe: 0.3, pli: 0.5, bow: 3, bowr: 1.4, arete: 1.9, cab: [-12, 12], fond: 2.2, jante: 0, nue: true, lisse: true,
      nez: [[2, -1.4], [4, 0.2], [7, -1.8]], cul: [[2, -1.2], [5, 0.3], [9, -0.6]],
      cles: [[-22, 4.4, 8.4, 8.8, 7.4, 9.4, 8], [-19, 3, 9.6, 10, 9, 11, 9.4], [-10, 2.2, 9.4, 9.8, 9.4, 11.4, 9.6], [2, 2.2, 8.4, 9, 9.2, 11, 9.4], [12, 2.3, 7.6, 8.2, 9, 10.8, 8.8], [18, 2.6, 6.2, 6.6, 8, 9.6, 7.4], [22, 3.6, 4.8, 5.2, 5.6, 7, 5]],
      phare: [21.4, 4.6, 5], feu: [-21.8, 7.4, 6.4], peindre: rien,
      habiter: { A: [13, 8.2], B: [4, 12.8], C: [-6, 12.9], D: [-13, 9.8], wT: 6.8, gb: 0.7, crown: 1.2, bowA: 3.6, bowD: 2, galbe: 0.7, matMontant: 'LAQUE', montants: [[0, 0, 'LAQUE'], [7.6, 3, 'V'], [-7, -6, 'LAQUE']] },
      plus: function (F, C, s, H) {
        var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), i;
        for (i = 0; i < 6; i++) plaque(F, ct, [[-18 + i * 6, 5.6], [-12 + i * 6, 5.5], [-12 + i * 6, 6], [-18 + i * 6, 6.1]], 3, 1, 0.2, i % 2 ? NEON : ROSE);
        plaque(F, ct, [[-18, 2.6], [16, 2.6], [16, 4], [-18, 4]], 12, 1, 0.14, OMBRE);
        boite(F, 12.4, 2.3, 9, 9, 1.8, 4, LQ, 0.8); boite(F, -13, 2.3, 9, 10, 1.8, 4, LQ, 0.8); boite(F, 12.4, 1.3, 9, 7, 0.35, 2.6, NEON, 0.1); boite(F, -13, 1.3, 9, 8, 0.35, 2.6, NEON, 0.1); // patins porteurs
        optique(F, av, [[6, 4.2], [2, 4], [2, 4.9], [5.8, 5.3]], 'phareLed', M.PHARE, 0.05);
        F.double(q);
        plaque(F, ar, [[-7.6, 7], [7.6, 7], [7.6, 7.9], [-7.6, 7.9]], 10, 1, 0.16, M.FEU, 'feuLed'); plaque(F, av, [[5, 3], [-5, 3], [-5, 3.5], [5, 3.5]], 8, 1, 0.2, NEON);
      } };

    /* ---------- vélo : cadre en tubes ; roues à rayons fins posées par le jeu ---------- */
    var V_ = new o.Forme(), PIGN = [-1.2, 3.6, 0], AXE_AR = [-6.6, 3.4, 0], AXE_AV = [7.2, 3.4, 0], SELLE = [-3.2, 10, 0], DIR = [4.6, 9.6, 0];
    [[AXE_AR, PIGN], [PIGN, SELLE], [PIGN, DIR], [SELLE, DIR], [AXE_AR, SELLE], [DIR, AXE_AV]].forEach(function (t) { tige(V_, t[0], t[1], 0.34, 0.34, 7, PE, true); });
    tige(V_, DIR, [4.1, 11.6, 0], 0.28, 0.28, 6, CH); tige(V_, [4.1, 11.6, -3], [4.1, 11.6, 3], 0.22, 0.22, 6, NO, true); boite(V_, -3.4, 10.4, 0, 3.2, 0.7, 1.4, NO, 0.3);
    tige(V_, [PIGN[0], PIGN[1], 0.5], [PIGN[0], PIGN[1], 0.7], 1.5, 1.5, 14, CH, true); tige(V_, [PIGN[0], PIGN[1], 0.8], [0.4, 2.2, 0.9], 0.18, 0.18, 5, NO); tige(V_, [PIGN[0], PIGN[1], -0.8], [-2.8, 5, -0.9], 0.18, 0.18, 5, NO); boite(V_, 0.4, 2.2, 1.5, 1.4, 0.3, 1.2, NO, 0.1); boite(V_, -2.8, 5, -1.5, 1.4, 0.3, 1.2, NO, 0.1);
    o.entiers.velo = V_;

    var J_ = new o.Forme(); jetski(o, J_, 0, -1.4, PE); o.entiers.jetski = J_;

    /* remorque porte jet-ski : timon vers +X, origine sous la boule d'attelage ; la coque prend la teinte donnée */
    o.pieces.remorque = { cap: 8, monter: function () {
      var F = new o.Forme(), q = F.marque();
      tuyau(F, [[-30, 4.4, 5], [-8, 4.4, 5], [-1, 4.3, 0.4]], 0.5, 6, M.ACIER); tige(F, [-20, 3.4, 5.4], [-20, 3.4, 8], 3.4, 3.4, 16, M.GOMME, M.GOMME); tige(F, [-20, 3.4, 7.9], [-20, 3.4, 8.25], 1.9, 1.7, 12, M.ALU, true);
      surface(F, function (a, v, p) { p.x = -20 - cos(a) * 4.2; p.y = 3.4 + sin(a) * 4.2; p.z = 5.4 + v * 3; }, suite(0.25, PI - 0.25, 8), [0, 1], [-20, 2, 7], NO);
      boite(F, -29.8, 4.8, 6.4, 0.6, 1.4, 2.4, M.FEU, 0.1); boite(F, -16, 4.9, 2.2, 22, 0.8, 0.9, NO, 0.2);
      F.double(q); tuyau(F, [[-29, 4.4, 5], [-29, 4.4, -5]], 0.45, 6, M.ACIER); tuyau(F, [[-1.4, 4.3, 0], [0.4, 4.3, 0]], 0.4, 6, CH);
      jetski(o, F, -19, 6.4, PE); return F;
    } };
  }
  return { ajouter: ajouter, jetski: jetski };
})();

/* ====================================================================== packs d'époque réutilisables (voir docs/REGIONS.md : epoque.style) */
(function () {
  'use strict';
  GTC3D.epoques = GTC3D.epoques || {};
  /* 1990-2009 : les berlines et citadines les plus simples gardent des pare-chocs et des baguettes de plastique noir. */
  function annees90() {
    return { vehicules: function (o) {
      var NO = o.mat(0x17181b, 0, 0, 0.7);
      ['berline', 'citadine'].forEach(function (base) { o.looks['pare90_' + base] = { base: base, cap: 16, plus: function (F, C) { var q = F.marque(), ct = C.surf('cote'); o.plaque(F, ct, [[C.x0 + 6, 4.6], [C.x1 - 6, 4.5], [C.x1 - 6, 5.6], [C.x0 + 6, 5.7]], 12, 1, 0.2, NO); F.double(q); o.boite(F, C.x1 - 0.2, 3.9, 0, 1.6, 2.2, C.W2 * 1.72, NO, 0.6); o.boite(F, C.x0 + 0.2, 4.1, 0, 1.6, 2.2, C.W2 * 1.72, NO, 0.6); } }; });
    }, look: function (c) { return !c.look && (c.type === 'berline' || c.type === 'citadine') && c.id % 3 ? 'pare90_' + c.type : null; } };
  }
  /* 2040-2080 : bandeaux lumineux sur les carrosseries de la circulation. */
  function cyber() {
    return { vehicules: function (o) {
      var N1 = o.mat(0x35e6d2, 0, 0, 0.4, 7), N2 = o.mat(0xff3d8b, 0, 0, 0.4, 7);
      ['berline', 'citadine', 'muscle', 'sport', 'luxe', 'coupe', 'toutterrain'].forEach(function (base, i) { o.looks['neon_' + base] = { base: base, cap: 12, guirlande: true, plus: function (F, C) { var q = F.marque(), ct = C.surf('cote'), M2 = i % 2 ? N2 : N1; o.plaque(F, ct, [[C.x0 + 7, 4], [C.x1 - 7, 3.9], [C.x1 - 7, 4.45], [C.x0 + 7, 4.55]], 14, 1, 0.24, M2); F.double(q); o.boite(F, -2, 1.9, 0, C.x1 - C.x0 - 16, 0.3, C.W2 * 1.3, M2, 0.1); } }; });
    }, look: function (c) { return !c.look && /^(berline|citadine|muscle|sport|luxe|coupe|toutterrain)$/.test(c.type) ? 'neon_' + c.type : null; } };
  }
  ['annees-90', 'annees-2000'].forEach(function (s) { if (!GTC3D.epoques[s]) GTC3D.epoques[s] = annees90(); });
  ['cyberpunk', 'futur', 'annees-2040'].forEach(function (s) { if (!GTC3D.epoques[s]) GTC3D.epoques[s] = cyber(); });
})();
