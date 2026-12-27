/* Grand Thune City 3D — « corps » : anatomie et matières des personnages, communes à toutes les régions et à toutes les époques.
 *   GTC3D.corps.pieces(o)      têtes, mains, chaussures ; o = outils de modelage de persos.js (tube, bille, boite, crane…)
 *   GTC3D.corps.textures(T, n) deux petites images calculées (aucun fichier) : matières (plis, trame, mèches, drapé) et visages peints
 *   GTC3D.corps.SOMMET / .pixel(fin)  morceaux de programme : morphologie, peau, tissu, cuir, cheveux, yeux
 * Méthode : la forme donne la silhouette (peu de triangles), la peinture donne les traits, le relief calculé donne la matière.
 * Repère d'un visage : az = angle autour de la tête (0 = devant), el = hauteur (0 = ligne des yeux), en radians.
 */
GTC3D.corps = (function () {
  'use strict';
  var PI = Math.PI, U0 = 1.35, V0 = -1.15, V1 = 0.8; // partie peinte du visage : az de -U0 à U0, el de V0 à V1
  function g2(v, c, l) { v = (v - c) / l; return Math.exp(-v * v); }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function doux(u) { u = borne(u, 0, 1); return u * u * (3 - 2 * u); }

  /* Six visages. fem, age ; nez (saillie), ail (largeur), lev (lèvres), mac (mâchoire), pom (pommettes), men (menton), case = peinture */
  var VISAGES = {
    teteH1: { nez: 1, ail: 1, lev: 0.9, mac: 1, pom: 0.6, men: 1, arc: 1, c: 0 }, teteH2: { nez: 0.86, ail: 1.32, lev: 1.35, mac: 0.7, pom: 1, men: 0.7, arc: 0.8, c: 0 }, teteH3: { nez: 1.12, ail: 1.12, lev: 0.7, mac: 0.75, pom: 0.8, men: 0.9, arc: 1, age: 1, c: 2 },
    teteF1: { nez: 0.78, ail: 0.86, lev: 1.15, mac: -0.35, pom: 1, men: 0.5, arc: 0.15, fem: 1, c: 1 }, teteF2: { nez: 0.72, ail: 1.12, lev: 1.45, mac: -0.1, pom: 1.2, men: 0.55, arc: 0.1, fem: 1, c: 1 }, teteF3: { nez: 0.95, ail: 1, lev: 0.8, mac: 0.05, pom: 0.8, men: 0.6, arc: 0.2, fem: 1, age: 1, c: 3 }
  };

  /* ================= pièces ================= */
  function pieces(o) {
    var B = o.OS, S = o.COL, tube = o.tube, tubeX = o.tubeX, boite = o.boite, TX = o.TX, TY = o.TY, TET = B.TET, POI = B.POI, COU = B.COU;
    /* Deux nombres de 0 à 1 rangés dans la place du second os (inutilisé quand le poids est nul) : position dans la peinture. */
    function code(u, v) { return 100 + Math.round(borne(u, 0, 1) * 1000) * 1001 + Math.round(borne(v, 0, 1) * 1000); }
    function peau(q, az, el, h) {
      var a = Math.abs(az), dx = 0, dz = 0, dy = 0, s = az < 0 ? -1 : 1; if (a > 1.75) return q;
      var n = borne((0.15 - el) / 0.42, 0, 1), sous = doux((el + 0.36) / 0.07), haut = doux((0.3 - el) / 0.16);
      dx += haut * sous * h.nez * (0.05 + 0.235 * n * n * (1.25 - 0.25 * n)) * g2(a, 0, 0.075 + 0.05 * n * h.ail); // arête, puis bout du nez
      dx += 0.1 * g2(a, 0.14 * h.ail, 0.05) * g2(el, -0.285, 0.055); // ailes
      dx -= 0.15 * g2(a, 0.37, 0.17) * g2(el, 0.03, 0.105); dx += (0.03 + 0.045 * h.arc) * g2(a, 0.32, 0.24) * g2(el, 0.215, 0.065); // orbites, arcades
      dx += 0.04 * h.pom * g2(a, 0.62, 0.22) * g2(el, -0.13, 0.12); dz += s * 0.04 * h.pom * g2(a, 0.95, 0.28) * g2(el, -0.12, 0.13); // pommettes
      dx -= 0.045 * g2(a, 0.62, 0.2) * g2(el, -0.48, 0.17); dz -= s * 0.045 * g2(a, 1.0, 0.3) * g2(el, -0.42, 0.15); // joues creusées
      var L = h.lev, bl = 1 - doux((a - 0.15) / 0.18); dx += 0.05 * g2(a, 0, 0.3) * g2(el, -0.55, 0.12) + bl * (0.05 * L * g2(el, -0.5, 0.034) + 0.065 * L * g2(el, -0.592, 0.04)) - 0.05 * g2(a, 0, 0.24) * g2(el, -0.545, 0.018); // lèvres
      dx -= 0.02 * g2(a, 0, 0.035) * g2(el, -0.42, 0.05); dx -= 0.05 * g2(a, 0, 0.26) * g2(el, -0.7, 0.05); dx += (0.05 + 0.05 * h.men) * g2(a, 0, 0.2) * g2(el, -0.9, 0.13); // sillon, menton
      dz += s * 0.085 * h.mac * g2(a, 1.2, 0.34) * g2(el, -0.66, 0.2); dx += 0.05 * h.mac * g2(a, 0.55, 0.2) * g2(el, -0.88, 0.12); dz -= s * 0.03 * g2(a, 1.15, 0.3) * g2(el, 0.34, 0.16); // mâchoire, tempes
      if (h.age) { dx -= 0.03 * g2(a, 0.19 + (-0.3 - el) * 0.55, 0.045) * g2(el, -0.43, 0.13); dx += 0.025 * g2(a, 0.37, 0.12) * g2(el, -0.13, 0.05); dx += 0.03 * g2(a, 0.42, 0.12) * g2(el, -0.74, 0.12); dy -= 0.03 * g2(a, 0.6, 0.3) * g2(el, -0.7, 0.2); }
      q[0] += dx; q[1] += dy; q[2] += dz; return q;
    }
    function tete(h) {
      return function (g) {
        var fin = o.detail() >= 1, NA = fin ? 44 : 30, NE = fin ? 34 : 25, i, j, prev = null, r, q, k;
        function az(j) { var t = j / NA * 2 - 1; return PI * (0.36 * t + 0.64 * t * t * t); } // mailles serrées sur le visage
        for (i = 0; i <= NE; i++) {
          var u = i / NE * 2 - 1, el = PI / 2 * (0.66 * u + 0.34 * u * u * u) - 0.2 * (1 - u * u) * (1 - 0.4 * u); r = [];
          for (j = 0; j <= NA; j++) { var a = az(j); q = peau(o.crane(a, el, 0), a, el, h); r.push(g.pt(q[0], q[1], q[2], TET, code(a / U0 * 0.5 + 0.5, (el - V0) / (V1 - V0)), 0, S.PEAU, el < -1 ? 0.8 : 1)); }
          if (prev) for (j = 0; j < NA; j++) { k = j + 1; g.tri(prev[j], r[j], prev[k]); g.tri(prev[k], r[j], r[k]); } prev = r;
        }
        /* cou : trapèze, muscles du cou, pomme d'Adam */
        var f = h.fem ? 0.84 : 0.98; tube(g, [{ y: 13.95, x: -0.2, f: 0.95, r: 0.82, l: 1.08, b: POI, o: 0.8 }, { y: 14.5, x: -0.2, f: 0.68 * f, r: 0.72 * f, l: 0.74 * f, b: POI, c: COU, w: 0.25, o: 0.92 }, { y: 14.95, x: -0.18, f: 0.6 * f, r: 0.66 * f, l: 0.62 * f, b: POI, c: COU, w: 0.65, o: 0.92 }, { y: 15.35, x: -0.14, f: (h.fem ? 0.55 : 0.63) * f, r: 0.66 * f, l: 0.6 * f, b: COU, c: TET, w: 0.4, o: 0.84 }, { y: 15.8, x: -0.12, f: 0.56 * f, r: 0.7 * f, l: 0.63 * f, b: TET, o: 0.7 }, { y: 16.3, x: -0.12, f: 0.5, r: 0.7, l: 0.6, b: TET, o: 0.7 }], 14, S.PEAU);
        [-1, 1].forEach(function (s) { oeil(g, s, h); oreille(g, s, h); });
      };
    }
    /* Œil : globe (iris et pupille peints par le programme), paupières qui l'enveloppent, bord des cils. */
    function oeil(g, s, h) {
      var C = [TX + 0.728, TY + 0.035, s * 0.35], fin = o.detail() >= 1, n = fin ? 12 : 9, i, j, m, p = null, r, tilt = h.fem ? 0.1 : 0.06;
      function pt(a, e, R, sl, om, cd) { var c = Math.cos(e); return g.pt(C[0] + R * c * Math.cos(a), C[1] + R * Math.sin(e), C[2] + R * c * Math.sin(a), TET, cd ? code(Math.sin(e) * 0.5 + 0.5, c * Math.sin(a) * 0.5 + 0.5) : TET, 0, sl, om); }
      for (i = 0; i <= 6; i++) { r = []; for (j = 0; j <= 7; j++) r.push(pt((j / 7 * 2 - 1) * 1.15, (i / 6 * 2 - 1) * 0.75, 0.165, S.OEIL, 1, true)); if (p) for (j = 0; j < 7; j++) { g.tri(p[j], r[j], p[j + 1]); g.tri(p[j + 1], r[j], r[j + 1]); } p = r; }
      function bord(a, k) { var t = a / 1.12, c = Math.pow(Math.max(0, 1 - t * t), 0.62); return k * c + tilt * a * s; }
      function nappe(L, sl) { // L : rangées [el(a), rayon, ombre]
        p = null; for (i = 0; i < L.length; i++) { r = []; for (j = 0; j <= n; j++) { var a = (j / n * 2 - 1) * 1.2; r.push(pt(a, L[i][0](a), L[i][1], sl, L[i][2])); } if (p) for (j = 0; j < n; j++) { m = L.inv; if (m) { g.tri(p[j], p[j + 1], r[j]); g.tri(p[j + 1], r[j + 1], r[j]); } else { g.tri(p[j], r[j], p[j + 1]); g.tri(p[j + 1], r[j], r[j + 1]); } } p = r; }
      }
      var ou = h.age ? 0.2 : h.fem ? 0.35 : 0.31, ob = h.age ? -0.24 : -0.27;
      nappe([[function (a) { return bord(a, ou) + 0.01; }, 0.166, 0.6], [function (a) { return bord(a, ou); }, 0.186, 0.8], [function (a) { return bord(a, ou) + 0.22; }, 0.192, 0.98], [function (a) { return bord(a, ou) * 0.6 + 0.6; }, 0.188, 0.9], [function (a) { return 1.25; }, 0.17, 0.8]], S.PEAU);
      nappe([[function (a) { return -1.2; }, 0.165, 0.92], [function (a) { return bord(a, ob) * 0.7 - 0.45; }, 0.184, 0.97], [function (a) { return bord(a, ob) - 0.05; }, 0.182, 1.02], [function (a) { return bord(a, ob); }, 0.166, 0.85]], S.PEAU);
      nappe([[function (a) { return bord(a, ou) - 0.02; }, 0.186, 1], [function (a) { return bord(a, ou) + (h.fem ? 0.075 : 0.045); }, h.fem ? 0.2 : 0.193, 1]], S.NOIR);
    }
    function oreille(g, s, h) { // pavillon : ourlet, conque creuse, lobe
      var n = o.detail() >= 1 ? 16 : 11, R = [[0.92, -0.02, 0.8], [1.02, 0.075, 0.96], [0.9, 0.125, 1.05], [0.74, 0.09, 0.86], [0.56, 0.1, 0.94], [0.36, 0.04, 0.6]], p = null, r, i, j, c = Math.cos(0.42), d = Math.sin(0.42), E = h.age ? 1.12 : h.fem ? 0.9 : 1;
      function pt(x, y, z, om) { x *= E; y *= E; return g.pt(TX - 0.1 + x * c - z * d, TY - 0.13 + y + x * 0.18, s * (0.86 + z * c + -x * d * 0.9), TET, TET, 0, S.PEAU, om); }
      for (i = 0; i < R.length; i++) { r = []; for (j = 0; j < n; j++) { var t = j / n * 2 * PI, y = Math.sin(t), x = Math.cos(t), l = 0.17 * (1 + 0.22 * y) * R[i][0]; r.push(pt(x * l - 0.03 * R[i][0] * (y > 0 ? y : 0), y * (y < 0 ? 0.31 : 0.33) * R[i][0], R[i][1], R[i][2])); } if (p) for (j = 0; j < n; j++) { var k = (j + 1) % n; g.tri(p[j], p[k], r[j], s < 0); g.tri(p[k], r[k], r[j], s < 0); } p = r; }
      i = pt(0, 0, 0.03, 0.45); for (j = 0; j < n; j++) g.tri(p[j], p[(j + 1) % n], i, s < 0);
    }

    /* Main ouverte au repos : paume, talon du pouce, quatre doigts de longueurs différentes à demi pliés, pouce. */
    function main(g, s) {
      var P = s < 0 ? B.MNG : B.MND, A = s < 0 ? B.AVG : B.AVD, z = s * 1.78, d = -s; // d : côté de la paume
      tube(g, [{ y: 9.05, z: z, f: 0.285, l: 0.25, b: A }, { y: 8.62, x: 0.01, z: z, f: 0.27, l: 0.215, b: A, c: P, w: 0.5 }, { y: 8.35, x: 0.02, z: z, f: 0.3, l: 0.215, b: P }, { y: 8.05, x: 0.05, z: z + d * 0.02, f: 0.4, r: 0.36, l: 0.205, e: 2.3, b: P }, { y: 7.72, x: 0.05, z: z + d * 0.03, f: 0.41, r: 0.4, l: 0.175, e: 2.5, b: P }, { y: 7.46, x: 0.04, z: z + d * 0.04, f: 0.37, r: 0.39, l: 0.14, e: 2.6, b: P, o: 0.9, bosse: -0.03 }], 9, S.PEAU, { haut: 1 });
      [[0.31, 0.62, 0.098, 0.05], [0.1, 0.72, 0.103, 0], [-0.105, 0.66, 0.098, -0.03], [-0.29, 0.5, 0.086, -0.08]].forEach(function (q, i) {
        var x = 0.03 + q[0], L = q[1], r = q[2], y = 7.5 + (i === 0 || i === 3 ? 0.05 : 0), z0 = z + d * 0.035, c = 0.9 + i * 0.1;
        tube(g, [{ y: y + 0.08, x: x, z: z0, f: r, l: r * 1.05, b: P, o: 0.82 }, { y: y - L * 0.4, x: x + q[3] * 0.4, z: z0 + d * 0.06 * c, f: r * 1.02, l: r * 1.02, b: P }, { y: y - L * 0.72, x: x + q[3] * 0.7, z: z0 + d * 0.16 * c, f: r * 0.92, l: r * 0.9, b: P, o: 0.97 }, { y: y - L * 0.97, x: x + q[3] * 0.9, z: z0 + d * 0.3 * c, f: r * 0.7, l: r * 0.66, b: P, o: 1.03, bosse: -0.05 }], 5, S.PEAU, { haut: 1 });
      });
      tube(g, [{ y: 8.3, x: 0.2, z: z + d * 0.08, f: 0.17, l: 0.15, b: P, o: 0.9 }, { y: 7.98, x: 0.4, z: z + d * 0.15, f: 0.155, l: 0.14, b: P }, { y: 7.68, x: 0.52, z: z + d * 0.21, f: 0.115, l: 0.11, b: P }, { y: 7.42, x: 0.55, z: z + d * 0.26, f: 0.085, l: 0.08, b: P, o: 1.03, bosse: -0.05 }], 5, S.PEAU, { haut: 1 });
    }

    /* Chaussures : semelle à la vraie forme du pied (cambrure, gros orteil vers l'intérieur). style 0 : basket ; 1 : cuir à lacets. */
    var PIED = [[-0.86, 0, 0], [-0.8, 0.24, -0.24], [-0.6, 0.37, -0.36], [-0.2, 0.39, -0.35], [0.25, 0.37, -0.29], [0.7, 0.4, -0.35], [1.12, 0.42, -0.45], [1.5, 0.32, -0.46], [1.78, 0.12, -0.38], [1.93, -0.12, -0.26]]; // x, bord extérieur, bord intérieur
    function chaussure(g, s, style) {
      var D = s < 0 ? B.PIG : B.PID, z = s * 0.9, T = [], i, n, prev = null, v = style === 1;
      for (i = 0; i < PIED.length; i++) T.push([PIED[i][0], PIED[i][1]]); for (i = PIED.length - 1; i > 0; i--) T.push([PIED[i][0], PIED[i][2]]); n = T.length;
      function rang(y, k, sl, om) { return T.map(function (p) { var pointe = p[0] > 1.2 ? (p[0] - 1.2) * (v ? 0.1 : 0.16) : 0; return g.pt(0.54 + (p[0] - 0.54) * (1 + k * 0.7), y + pointe, z + s * p[1] * (1 + k * 1.6), D, D, 0, sl, om); }); }
      var e = v ? 0.16 : 0.3, b = v ? -0.045 : 0.0, L = [rang(0.0, b - 0.03, S.SEMEL, 0.6), rang(e * 0.35, b + 0.01, S.SEMEL, 0.95), rang(e, b + 0.02, S.SEMEL, 1.02), rang(e + 0.03, b - 0.05, S.SEMEL, 0.7)];
      L.forEach(function (r) { if (prev) for (i = 0; i < n; i++) { var k = (i + 1) % n; g.tri(prev[i], prev[k], r[i], s < 0); g.tri(prev[k], r[k], r[i], s < 0); } prev = r; });
      if (v) boite(g, -0.42, 0.1, z, 0.78, 0.2, 0.7, D, S.SEMEL, 0.75);
      var Q = v ? [[-0.84, 0.44, 0.2, 0.2, 0.16], [-0.76, 0.52, 0.42, 0.34, 0.31], [-0.45, 0.56, 0.6, 0.38, 0.37], [-0.05, 0.56, 0.62, 0.38, 0.37], [0.35, 0.5, 0.52, 0.34, 0.37], [0.8, 0.42, 0.34, 0.26, 0.42], [1.2, 0.36, 0.25, 0.2, 0.46], [1.6, 0.34, 0.2, 0.16, 0.36], [1.88, 0.32, 0.1, 0.1, 0.18]]
        : [[-0.86, 0.56, 0.26, 0.26, 0.18], [-0.78, 0.6, 0.5, 0.32, 0.35], [-0.45, 0.62, 0.68, 0.36, 0.41], [-0.05, 0.62, 0.72, 0.36, 0.41], [0.35, 0.58, 0.6, 0.32, 0.41], [0.8, 0.52, 0.42, 0.26, 0.46], [1.2, 0.48, 0.32, 0.2, 0.5], [1.6, 0.46, 0.27, 0.16, 0.42], [1.9, 0.44, 0.15, 0.1, 0.22]];
      tubeX(g, Q.map(function (q, i) { return { x: q[0], h: q[1], u: q[2], d: q[3], l: q[4], z: z + s * (q[0] > 0.6 ? -0.02 - (q[0] - 0.6) * 0.09 : 0.02), b: D, e: 2.35, o: i === 0 ? 0.85 : 1, bosse: i ? 0.05 : -0.05 }; }), 11, S.CHAUS, { bas: 1, haut: 1 });
      tube(g, [{ y: v ? 1.02 : 1.12, x: -0.22, z: z, f: 0.52, r: 0.5, l: 0.4, b: D, q: v ? -0.05 : 0.08 }, { y: v ? 1.16 : 1.34, x: -0.24, z: z, f: 0.48, r: 0.48, l: 0.38, b: D, q: v ? -0.05 : 0.12, o: 1.1 }, { y: v ? 1.0 : 1.15, x: -0.24, z: z, f: 0.4, r: 0.4, l: 0.31, b: D, o: 0.4 }], 10, S.CHAUS); // col
      for (i = 0; i < (v ? 3 : 4); i++) boite(g, 0.28 + i * 0.16, (v ? 1.0 : 1.2) - i * (v ? 0.085 : 0.1), z, 0.055, 0.05, 0.34 + i * 0.015, D, v ? S.CHAUS : S.SEMEL, v ? 0.55 : 0.95, -0.55); // lacets
    }
    return { main: main, chaussure: chaussure, tete: tete, peau: peau, noms: Object.keys(VISAGES), visages: VISAGES };
  }

  /* ================= images calculées ================= */
  function bruit(px, py, g) { // bruit lisse qui se répète : px × py cases sur l'image
    var T = [], i, h = g; for (i = 0; i < px * py; i++) { h = (h * 16807) % 2147483647; T.push(h / 2147483647); }
    return function (u, v) { var x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); i = ((i % px) + px) % px; j = ((j % py) + py) % py; var i2 = (i + 1) % px, j2 = (j + 1) % py; return (T[j * px + i] * (1 - a) + T[j * px + i2] * a) * (1 - b) + (T[j2 * px + i] * (1 - a) + T[j2 * px + i2] * a) * b; };
  }
  function image(T, d, n, serre) { var t = new T.DataTexture(d, n, n, T.RGBAFormat, T.UnsignedByteType); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.wrapS = t.wrapT = serre ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.needsUpdate = true; return t; }
  /* Première image : R hauteur des plis, V trame et grain, B mèches, A pente des mèches.
   * Seconde image : pentes des plis en travers (R, V) et du drapé vertical (B, A) ; 128 = plat. Des pentes toutes prêtes évitent l'effet d'escalier. */
  function matieres(T, N) {
    var d = new Uint8Array(N * N * 4), p = new Uint8Array(N * N * 4), H = new Float32Array(N * N), W = new Float32Array(N * N), a = bruit(3, 7, 11), b = bruit(5, 13, 29), c = bruit(4, 4, 47), e = bruit(64, 64, 71), f = bruit(40, 3, 97), h = bruit(96, 5, 131), q = bruit(6, 2, 151), r = bruit(13, 3, 173), w = bruit(3, 4, 191), x, y, k = 0, i, M = N - 1;
    function ride(v) { return g2(v, 0.5, 0.13); } // crête arrondie
    function s8(v) { return 255 * borne(v * 0.5 + 0.5, 0, 1); }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var u = x / N, v = y / N, z = c(u, v) - 0.5, o = w(u, v) - 0.5; i = y * N + x;
      H[i] = a(u + z * 0.2, v + z * 0.12 + u) * 0.5 + ride(a(u + o * 0.2 + 0.4, v + z * 0.2 + u)) * 0.34 + ride(b(u + z * 0.16, v + o * 0.16 - u)) * 0.2;
      W[i] = q(u + z * 0.14 + v * 0.0, v) * 0.55 + ride(q(u + o * 0.12 + 0.5, v)) * 0.32 + r(u + o * 0.1, v) * 0.22;
    }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++, k += 4) {
      u = x / N; v = y / N; i = y * N + x; var g = y * N + (x + 1 & M), l = y * N + (x - 1 & M), n = (y + 1 & M) * N + x, m = (y - 1 & M) * N + x, tr = 0.5 + 0.16 * Math.sin((x + y) * PI / 2) + 0.12 * Math.sin((x - y) * PI / 2), P = N / 2 / 22;
      function me(u) { return f(u, v) * 0.42 + h(u, v) * 0.4 + e(u, v * 0.125) * 0.18; }
      d[k] = 255 * borne(H[i], 0, 1); d[k + 1] = 255 * borne(tr * 0.55 + e(u, v) * 0.45, 0, 1); d[k + 2] = 255 * borne(me(u), 0, 1); d[k + 3] = s8((me(u + 1 / N) - me(u - 1 / N)) * N / 2 / 60);
      p[k] = s8((H[g] - H[l]) * P); p[k + 1] = s8((H[n] - H[m]) * P); p[k + 2] = s8((W[g] - W[l]) * P); p[k + 3] = s8((W[n] - W[m]) * P);
    }
    return [image(T, d, N), image(T, p, N)];
  }
  /* Visages : R ombre peinte (128 = neutre), V rougeurs et lèvres, B sourcils, A zone de barbe. Quatre cases : homme, femme, homme âgé, femme âgée. */
  function visages(T, N) {
    var M = N / 2, D = new Uint8Array(N * N * 4), ca = document.createElement('canvas'), x = ca.getContext('2d', { willReadFrequently: true }), gr = 7, c; ca.width = ca.height = M;
    function al() { gr = (gr * 16807) % 2147483647; return gr / 2147483647; }
    function X(a) { return (a / U0 * 0.5 + 0.5) * M; } function Y(e) { return (1 - (e - V0) / (V1 - V0)) * M; } var kx = M / (2 * U0), ky = M / (V1 - V0);
    function tache(a, e, ra, re, v, k) { x.save(); x.translate(X(a), Y(e)); x.scale(ra * kx, re * ky); var g = x.createRadialGradient(0, 0, 0, 0, 0, 1), q = v ? '255,255,255' : '0,0,0'; g.addColorStop(0, 'rgba(' + q + ',' + k + ')'); g.addColorStop(0.5, 'rgba(' + q + ',' + k * 0.55 + ')'); g.addColorStop(1, 'rgba(' + q + ',0)'); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
    function deux(a, e, ra, re, v, k) { tache(-a, e, ra, re, v, k); tache(a, e, ra, re, v, k); }
    function trait(P, l, k, v) { [-1, 1].forEach(function (s) { x.strokeStyle = 'rgba(' + (v ? '255,255,255,' : '0,0,0,') + k + ')'; x.lineWidth = l * ky; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); P.forEach(function (p, i) { if (i) x.lineTo(X(p[0] * s), Y(p[1])); else x.moveTo(X(p[0] * s), Y(p[1])); }); x.stroke(); }); }
    function fond(v) { x.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; x.fillRect(0, 0, M, M); }
    function lire(can, flou) { // recopie une couche dans l'atlas, adoucie sur « flou » pixels
      var s = x.getImageData(0, 0, M, M).data, A = new Float32Array(M * M), Z = new Float32Array(M * M), i, j, k, p, f = Math.max(0, Math.round(flou * M / 512)), ox = (c % 2) * M, oy = (c >> 1) * M; for (i = 0; i < M * M; i++) A[i] = s[i * 4];
      for (p = 0; p < 2 && f; p++) { for (j = 0; j < M; j++) for (i = 0; i < M; i++) { var t = 0, n = 0; for (k = -f; k <= f; k++) { var q = i + k; if (q >= 0 && q < M) { t += A[p ? q * M + j : j * M + q]; n++; } } Z[p ? i * M + j : j * M + i] = t / n; } A.set(Z); }
      for (j = 0; j < M; j++) for (i = 0; i < M; i++) D[((oy + M - 1 - j) * N + ox + i) * 4 + can] = A[j * M + i];
    }
    function levres(a) { x.beginPath(); x.moveTo(X(-0.33), Y(-0.54)); x.quadraticCurveTo(X(-0.14), Y(-0.49), X(-0.045), Y(-0.468)); x.lineTo(X(0), Y(-0.482)); x.lineTo(X(0.045), Y(-0.468)); x.quadraticCurveTo(X(0.14), Y(-0.49), X(0.33), Y(-0.54)); x.quadraticCurveTo(X(0.13), Y(-0.655 + a), X(0), Y(-0.65 + a)); x.quadraticCurveTo(X(-0.13), Y(-0.655 + a), X(-0.33), Y(-0.54)); x.closePath(); x.fill(); }
    for (c = 0; c < 4; c++) {
      var fem = c % 2 === 1, age = c > 1, i, s;
      /* ombres et lumières */
      fond(128); deux(0.37, 0.06, 0.27, 0.17, 0, 0.3); deux(0.2, 0.08, 0.1, 0.14, 0, 0.26); deux(0.36, -0.1, 0.2, 0.07, 0, age ? 0.34 : 0.14); tache(0, 0.02, 0.05, 0.3, 1, 0.16); tache(0, -0.24, 0.07, 0.07, 1, 0.2); deux(0.125, -0.12, 0.05, 0.2, 0, 0.2); deux(0.56, -0.1, 0.2, 0.12, 1, 0.13); tache(0, 0.45, 0.6, 0.22, 1, 0.09); tache(0, -0.92, 0.15, 0.12, 1, 0.1); tache(0, -0.71, 0.24, 0.06, 0, 0.26); deux(0.72, -0.5, 0.22, 0.24, 0, fem ? 0.12 : 0.2); deux(1.3, -0.3, 0.35, 0.9, 0, 0.26); tache(0, -1.15, 1.2, 0.2, 0, 0.4); deux(1.1, 0.4, 0.3, 0.3, 0, 0.12);
      tache(0, -0.35, 0.17, 0.045, 0, 0.5); deux(0.075, -0.335, 0.045, 0.026, 0, 0.95); deux(0.075, -0.335, 0.035, 0.02, 0, 0.8); trait([[0.15, -0.235], [0.185, -0.275], [0.17, -0.33]], 0.014, 0.38); trait([[0.035, -0.37], [0.045, -0.46]], 0.016, 0.1); tache(0, -0.42, 0.035, 0.06, 0, 0.16);
      trait([[0.2, 0.085], [0.28, 0.15], [0.38, 0.165], [0.5, 0.13], [0.57, 0.07]], 0.013, age ? 0.5 : 0.36); trait([[0.21, 0.01], [0.27, 0.07], [0.37, 0.095], [0.47, 0.07], [0.54, 0.02]], 0.022, fem ? 0.6 : 0.42); trait([[0.22, 0.0], [0.3, -0.055], [0.4, -0.06], [0.52, 0.01]], 0.012, 0.34);
      x.strokeStyle = 'rgba(0,0,0,.82)'; x.lineWidth = 0.013 * ky; x.beginPath(); x.moveTo(X(-0.31), Y(-0.538)); x.quadraticCurveTo(X(-0.1), Y(-0.535), X(0), Y(-0.55)); x.quadraticCurveTo(X(0.1), Y(-0.535), X(0.31), Y(-0.538)); x.stroke(); deux(0.33, -0.538, 0.04, 0.035, 0, 0.42); tache(0, -0.6, 0.12, 0.025, 1, 0.16);
      if (age) { for (i = 0; i < 3; i++) { x.strokeStyle = 'rgba(0,0,0,.24)'; x.lineWidth = 0.012 * ky; x.beginPath(); x.moveTo(X(-0.5 + i * 0.04), Y(0.36 + i * 0.09)); x.bezierCurveTo(X(-0.2), Y(0.4 + i * 0.09), X(0.2), Y(0.38 + i * 0.09), X(0.5 - i * 0.05), Y(0.36 + i * 0.09)); x.stroke(); } trait([[0.2, -0.3], [0.27, -0.4], [0.33, -0.52], [0.345, -0.6]], 0.018, 0.42); trait([[0.32, -0.62], [0.3, -0.78]], 0.014, 0.24); trait([[0.25, -0.07], [0.37, -0.125], [0.5, -0.09]], 0.013, 0.32); for (i = -1; i < 2; i++) trait([[0.6, 0.03 + i * 0.02], [0.72, 0.04 + i * 0.07]], 0.009, 0.26); trait([[0.05, 0.2], [0.06, 0.3]], 0.012, 0.24); for (i = 0; i < 26; i++) tache((al() - 0.5) * 2.2, al() * 1.3 - 0.75, 0.02 + al() * 0.03, 0.02 + al() * 0.02, 0, 0.12); }
      else trait([[0.19, -0.3], [0.255, -0.39], [0.3, -0.47]], 0.03, 0.09);
      for (i = 0; i < (fem ? 14 : 40); i++) tache((al() - 0.5) * 2.4, al() * 1.7 - 1, 0.012 + al() * 0.014, 0.01 + al() * 0.012, al() < 0.4 ? 1 : 0, 0.1);
      lire(0, 1.4);
      /* rougeurs, lèvres */
      fond(0); deux(0.6, -0.22, 0.34, 0.24, 1, 0.26); tache(0, -0.26, 0.12, 0.1, 1, 0.26); deux(1.3, -0.1, 0.2, 0.3, 1, 0.2); tache(0, -0.92, 0.2, 0.14, 1, 0.12); deux(0.36, 0.03, 0.26, 0.12, 1, 0.16); x.fillStyle = 'rgba(255,255,255,' + (fem ? 0.86 : 0.6) + ')'; levres(fem ? 0 : 0.012); lire(1, 2.2);
      /* sourcils : poils dessinés un à un ; racine des cheveux adoucie */
      fond(0); for (s = -1; s < 2; s += 2) for (i = 0; i < (fem ? 80 : 130); i++) { var t = i / (fem ? 80 : 130), a = 0.15 + t * 0.45, e = 0.205 + 0.055 * Math.sin(t * 2.3) - 0.05 * t * t + (al() - 0.5) * (fem ? 0.022 : 0.05) * (1 - t * 0.6), l = 0.05 * (1 - t * 0.35); x.strokeStyle = 'rgba(255,255,255,' + (0.35 + al() * 0.45) * (age ? 0.65 : 1) + ')'; x.lineWidth = 0.0075 * ky; x.beginPath(); x.moveTo(X(a * s), Y(e - 0.012)); x.lineTo(X((a + l * (0.35 + t)) * s), Y(e + l * (0.75 - t * 0.9))); x.stroke(); }
      var h = x.createLinearGradient(0, Y(0.74), 0, Y(0.54)); h.addColorStop(0, 'rgba(255,255,255,.7)'); h.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = h; x.fillRect(0, 0, M, Y(0.54)); lire(2, 0.6);
      /* barbe : moustache, menton, joues basses, pattes */
      fond(0); if (!fem) { x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.moveTo(X(-1.35), Y(0.1)); x.lineTo(X(-1.02), Y(0.05)); x.lineTo(X(-0.86), Y(-0.38)); x.quadraticCurveTo(X(-0.5), Y(-0.52), X(-0.3), Y(-0.44)); x.quadraticCurveTo(X(-0.12), Y(-0.38), X(0), Y(-0.4)); x.quadraticCurveTo(X(0.12), Y(-0.38), X(0.3), Y(-0.44)); x.quadraticCurveTo(X(0.5), Y(-0.52), X(0.86), Y(-0.38)); x.lineTo(X(1.02), Y(0.05)); x.lineTo(X(1.35), Y(0.1)); x.lineTo(X(1.35), Y(-1.2)); x.lineTo(X(-1.35), Y(-1.2)); x.closePath(); x.fill(); x.fillStyle = '#000'; levres(0); } lire(3, 7);
    }
    return image(T, D, N, true);
  }
  var gardees = null; // une seule fois par page : elles servent à toutes les régions
  function textures(T, niveau, leger) { var k = leger || niveau < 1 ? 0 : 1; if (!gardees || gardees.k !== k) { var m = matieres(T, k ? 256 : 128); gardees = { k: k, m: m[0], p: m[1], v: visages(T, k ? 1024 : 512) }; } return gardees; }

  /* ================= programmes ================= */
  /* Sommet : morphologie (poitrine, ventre) puis renseignements pour la matière. xMo = [poitrine, ventre], vExt = [barbe, âge, fard, tirage] */
  var DECL_V = 'varying vec3 vNl; varying vec4 vExt; varying vec3 vFace; varying float vSl; varying float vTi;\n';
  var FORME = 'vec3 pMo = position, nMo = normal; { vec4 xm = lire(58.0); float haut = step(aOs.x, 2.5) * step(position.y, 14.4) * step(9.0, position.y); if (haut > 0.5 && position.x > 0.0) { float az = abs(position.z), ey = (position.y - 12.7) / 0.72, ez = (az - 0.66) / 0.56, d1 = xm.a * 0.4 * exp(-ey * ey - ez * ez) * smoothstep(0.0, 0.5, position.x), vy = (position.y - 10.6) / 1.25, vz = position.z / 1.25, d2 = lire(59.0).a * exp(-vy * vy - vz * vz); pMo.x += d1 + d2; nMo -= nMo.x * vec3(0.0, d1 * -2.0 * ey / 0.72 + d2 * -2.0 * vy / 1.25, sign(position.z) * d1 * -2.0 * ez / 0.56 + d2 * -2.0 * vz / 1.25); nMo = normalize(nMo); } }\n';
  var SORTIE = 'vNl = normal; vSl = aTon.x; vExt = lire(67.0); vTi = sl > 0.5 && sl < 1.5 ? lire(60.0).a : sl > 2.5 && sl < 3.5 ? lire(61.0).a : 0.0; vFace = vec3(0.5, 0.99, 0.0); if (sl > 8.5 && sl < 9.5) vTon2 = lire(62.0).rgb;  if (sl < 0.5) vTon2 = lire(60.0).rgb;\n' +
    'if (aOs.y > 50.0) { float c = aOs.y - 100.0, u = floor(c / 1001.0); vFace = vec3(u / 1000.0, (c - u * 1001.0) / 1000.0, 1.0); if (sl < 0.5) { float q = lire(63.0).a; vFace.xy = (clamp(vFace.xy, 0.004, 0.996) + vec2(mod(q, 2.0), floor(q / 2.0 + 0.01))) * 0.5; } else vExt.x = lire(62.0).a; }\n';
  /* Pixel : modifie tt (couleur) et prépare gh (relief), gr (rugosité), gl (lisière lumineuse). fin = false : couleurs seules (qualité basse). */
  function pixel(fin) {
    return '{ float gs = floor(vSl + 0.5); vec3 gn = normalize(vNl), gw = abs(gn); gw *= gw; gw *= gw; gw /= gw.x + gw.y + gw.z; gr = vInfo.y; float px = length(fwidth(vLoc)), net = 1.0 - smoothstep(0.035, 0.11, px), net2 = 1.0 - smoothstep(0.012, 0.04, px); vec4 vi = texture2D(tVis, vFace.xy);\n' +
      (fin ? 'vec3 gp = vLoc + vExt.w * 3.1; float k2 = gs < 0.5 ? 0.62 : (gs > 5.5 && gs < 6.5) || (gs > 12.5 && gs < 13.5) ? 0.3 : 0.52; vec4 q1 = texture2D(tGens, gp.zy * 0.15) * gw.x + texture2D(tGens, gp.zx * 0.15) * gw.y + texture2D(tGens, gp.xy * 0.15) * gw.z, q2 = texture2D(tGens, gp.zy * k2) * gw.x + texture2D(tGens, gp.zx * k2) * gw.y + texture2D(tGens, gp.xy * k2) * gw.z; vec4 ga = texture2D(tPente, gp.zy * 0.15) * 2.0 - 1.004, gb = texture2D(tPente, gp.zx * 0.15) * 2.0 - 1.004, gc = texture2D(tPente, gp.xy * 0.15) * 2.0 - 1.004; vec3 sp = vec3(0.0, ga.y, ga.x) * gw.x + vec3(gb.y, 0.0, gb.x) * gw.y + vec3(gc.x, gc.y, 0.0) * gw.z, sd = vec3(0.0, ga.w, ga.z) * gw.x + vec3(gb.w, 0.0, gb.z) * gw.y + vec3(gc.z, gc.w, 0.0) * gw.z; float me2 = q2.a * 2.0 - 1.0; vec3 sm = vec3(me2 * gw.z, 0.0, me2 * (gw.x + gw.y));\n' : 'vec4 q1 = vec4(0.5), q2 = vec4(0.5); vec3 sp = vec3(0.0), sd = vec3(0.0), sm = vec3(0.0);\n') +
      'if (gs < 0.5) {\n' + // peau
      ' if (vFace.z < 0.5) vi = vec4(0.5, 0.0, 0.0, 0.0); float om = clamp(vi.r * 2.0, 0.0, 1.5); tt *= vec3(om, pow(om, 1.22), pow(om, 1.34)); tt *= 0.94 + 0.12 * q1.r; tt *= vec3(1.0, 0.985 + 0.03 * q2.r, 0.97 + 0.06 * q1.a);\n' +
      ' float ro = vi.g * (0.8 + 0.5 * vExt.z); tt *= mix(vec3(1.0), vec3(0.84, 0.5, 0.54), clamp(ro, 0.0, 1.0)); tt = mix(tt, vec3(0.2, 0.035, 0.04), 0.4 * vExt.z * smoothstep(0.6, 0.9, vi.g));\n' +
      ' float ba = clamp(vi.a * vExt.x * (0.62 + 0.8 * (q2.g - 0.3)), 0.0, 0.9); tt = mix(tt, vTon2 * 0.75 + tt * 0.1, ba); tt = mix(tt, vTon2 * 0.7, clamp(vi.b * 0.95, 0.0, 0.92));\n' +
      ' gr = 0.56 - 0.14 * smoothstep(0.55, 0.85, vi.g) + 0.1 * vExt.y; gh = (vi.r - 0.5) * 0.02 * net + (q2.r - 0.4) * 0.006 * net2; gl = 0.07;\n' +
      '} else if (gs > 8.5 && gs < 9.5) {\n' + // œil : blanc, iris strié, pupille, ombre de la paupière
      ' vec2 e = vFace.xy * 2.0 - 1.0; float r = length(e - vec2(0.02, 0.0)), an = atan(e.y, e.x), ir = 1.0 - smoothstep(0.4, 0.46, r); vec3 iris = vTon2 * 0.55 * (0.75 + 0.5 * smoothstep(0.12, 0.42, r) + 0.2 * sin(an * 17.0) * sin(an * 7.0 + 1.0)) * (1.0 - 0.75 * smoothstep(0.36, 0.47, r));\n' +
      ' vec3 bl = tt * (0.92 - 0.35 * smoothstep(0.45, 0.95, r)) * vec3(1.0, 0.95, 0.92); vec3 co = mix(bl, iris, ir); co *= 1.0 - 0.97 * (1.0 - smoothstep(0.13, 0.18, r)); co *= 1.0 - 0.6 * smoothstep(0.02, 0.36, e.x); co += 0.5 * (1.0 - smoothstep(0.03, 0.075, length(e - vec2(0.13, 0.14)))); tt = vExt.x > 0.5 ? tt : co; gr = vExt.x > 0.5 ? 0.6 : 0.12; gl = 0.0;\n' +
      '} else if (gs > 5.5 && gs < 6.5) {\n' + // cheveux : mèches, reflets, racines
      ' float me = q2.b * 0.7 + q1.b * 0.3; tt *= 0.62 + 0.76 * me; tt = mix(tt, vec3(dot(tt, vec3(0.34))) * 1.6 + 0.02, 0.55 * vExt.y * smoothstep(0.5, 0.75, q2.b)); gr = 0.44 + 0.2 * (1.0 - me); gp3 = sm * 0.55 * net; gl = 0.12;\n' +
      '} else if ((gs > 3.5 && gs < 4.5) || (gs > 18.5 && gs < 19.5)) {\n' + // cuir : grain, plis d'usage, bords patinés
      ' float pl = (q2.r - 0.5) * smoothstep(0.5, 1.0, vLoc.x) * step(gs, 5.0); tt *= 0.86 + 0.26 * q1.r; tt += 0.012 * smoothstep(0.62, 0.9, q2.r); gr = 0.5 - 0.16 * q1.r; gh = (q2.r - 0.4) * 0.012 * net2 + pl * 0.02 * net; gl = 0.05;\n' +
      '} else if (gs < 3.5 || (gs > 6.5 && gs < 7.5) || gs > 19.5) {\n' + // tissu
      ' float y = vLoc.y, az = abs(vLoc.z), br = smoothstep(1.55, 1.95, az) * step(8.3, y) * step(y, 14.6), am, dr; bool bas = gs > 2.5 && gs < 3.5;\n' +
      ' #define CL(c, l) exp(-(y - c) * (y - c) / (l * l))\n' +
      ' if (bas) { am = 0.3 + 0.8 * CL(4.7, 1.0) + 1.0 * CL(1.5, 0.8) + 0.75 * CL(8.7, 0.9); dr = 0.35; } else { am = mix(0.26 + 0.7 * CL(10.1, 1.1) + 0.25 * CL(13.6, 0.7), 0.4 + 1.0 * CL(10.9, 1.0) + 0.5 * CL(12.6, 0.8), br); dr = mix(0.5, 0.25, br); }\n' +
      ' float libre = (1.0 - smoothstep(14.2, 15.0, y)) * (1.0 - smoothstep(1.7, 2.0, vLoc.x)); am *= libre; dr *= libre;\n' + // ni chapeau ni objet porté
      ' if (vTi > 3.5) { am *= 0.3; dr = 1.15 * smoothstep(11.0, 8.0, y) + 0.3; }\n' + // robe, jupe : drapé vertical
      ' float raide = vTi > 0.5 && vTi < 1.5 ? 1.25 : 1.0, p1 = (q1.r - 0.4) * am * raide; gp3 = (sp * am * raide * 0.85 + sd * dr * 0.62) * mix(0.35, 1.0, net); gh = (q2.g - 0.5) * 0.008 * net2; tt *= clamp(1.0 + p1 * 0.55, 0.5, 1.35); tt *= 0.9 + 0.2 * q2.g;\n' +
      (fin ? ' float co = (1.0 - smoothstep(0.015, 0.06, abs(gn.x))) * (1.0 - smoothstep(0.6, 0.9, abs(gn.y))) * libre * net; tt *= 1.0 - 0.34 * co; gh -= 0.02 * co;\n' + // coutures de côté
        ' if (gs < 1.5 && raide > 1.1 && gn.x > 0.35 && y < 14.35) { float pz = abs(vLoc.z), li = 1.0 - smoothstep(0.008, 0.03, abs(pz - 0.15)); tt *= 1.0 - 0.3 * li * net; gh += (0.018 * (1.0 - smoothstep(0.15, 0.17, pz)) - 0.012 * li) * net; float bt = length(vec2(vLoc.z, (fract(y * 0.98 + 0.3) - 0.5) / 0.98)); tt = mix(tt, vTon2 * 0.55 + tt * 0.45, (1.0 - smoothstep(0.05, 0.065, bt)) * net); tt *= 1.0 - 0.45 * (1.0 - smoothstep(0.012, 0.03, abs(bt - 0.07))) * net;\n' +
        '  if (vTi > 1.1) { float pn = (pz - 0.42) / 0.075, pf = 1.0 - smoothstep(0.1, 0.22, abs(fract(pn) - 0.5) - 0.1); if (pn > 0.0 && pn < 4.0) { tt *= 1.0 - 0.07 * (1.0 - pf) * net; gh += 0.012 * pf * net; } }\n' + // guayabera : bandes de petits plis cousus
        '  vec2 pc = abs(vec2(vLoc.z + 0.86, y - 12.75)) - vec2(0.33, 0.36); float pb = max(pc.x, pc.y); tt *= 1.0 - 0.3 * (1.0 - smoothstep(0.01, 0.032, abs(pb))) * net; tt *= 1.0 - 0.16 * (1.0 - smoothstep(0.01, 0.03, abs(y - 12.98))) * step(pb, 0.0) * net; gh += 0.014 * (1.0 - smoothstep(-0.02, 0.01, pb)) * net; }\n' +
        ' if (bas && vTi < 0.5) { tt *= 1.0 + 0.28 * smoothstep(0.35, 1.0, gn.x) * (CL(7.0, 1.4) + 0.7 * CL(4.7, 0.8)) * (0.6 + 0.8 * q1.r); if (gn.x < -0.25 && y > 8.6 && y < 10.3) { vec2 po = abs(vec2(az - 0.76, y - 9.45)) - vec2(0.42, 0.44); float bo = abs(max(po.x, po.y)); tt *= 1.0 + 0.5 * (1.0 - smoothstep(0.012, 0.03, bo)) * step(0.3, fract((vLoc.y + vLoc.z) * 9.0)); gh += 0.02 * step(max(po.x, po.y), 0.0); } }\n' : '') + // toile : cuisses et genoux passés, poches arrière piquées
      ' if (vTi > 1.5 && vTi < 2.5) { gr = 0.46; gp3 *= 1.2; } else gr = 0.93; gl = 0.05;\n' +
      '} else { if (gs > 12.5 && gs < 13.5) { tt *= (0.4 + 1.2 * q2.b) * vec3(0.86, 1.0, 1.12); gr = 0.78; } tt *= 0.93 + 0.14 * q1.r; gl = 0.06; }\n}\n';
  }
  var RELIEF = '#include <normal_fragment_maps>\n{ vec3 dX = dFdx(-vViewPosition), dY = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(gh) + dot(gp3, dFdx(vLoc)), dFdy(gh) + dot(gp3, dFdy(vLoc))); vec3 ra = cross(dY, normal), rb = cross(normal, dX); float de = dot(dX, ra) * faceDirection; vec3 gg = sign(de) * (dh.x * ra + dh.y * rb); normal = normalize(abs(de) * normal - gg); }\n';
  return { pieces: pieces, textures: textures, DECL_V: DECL_V, FORME: FORME, SORTIE: SORTIE, DECL_P: DECL_V + 'uniform sampler2D tGens; uniform sampler2D tPente; uniform sampler2D tVis; vec3 gp3 = vec3(0.0); float gh = 0.0, gr = 0.8, gl = 0.16;\n', pixel: pixel, RELIEF: RELIEF };
})();
