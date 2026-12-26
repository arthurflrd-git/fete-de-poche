/* Grand Thune City 3D — « époque » des années 1980 : la voiture de référence, les visages, les vêtements et les objets de ce temps.
 * Chargé seulement avec une région dont la fiche dit epoque.style = 'annees-80'. vehicules.js et persos.js viennent y chercher leurs pièces.
 *   vehicules(o) : ajoute modèles et jantes ; look(voiture) : modèle à montrer ; personnes(o) : ajoute pièces ; tenue(A, p, t, choix, alea) : habille un passant.
 * Rien d'inventé après 1989 : ni téléphone de poche, ni phares à diodes, ni coques arrondies. Modèle et marque imaginaires.
 */
GTC3D.epoques = GTC3D.epoques || {};
GTC3D.epoques['annees-80'] = (function () {
  'use strict';
  var PI = Math.PI;

  /* ====================================================================== « Ministre 8 » : berline à trois volumes, arêtes nettes, calandre droite, pare-chocs épais */
  function vehicules(o) {
    var M = o.M, boite = o.boite, tige = o.tige, plaque = o.plaque, CH = M.CHROME, NO = M.NOIR, BANDE = o.mat(0x1c1c1e, 0, 0, 0.7), TOLE = o.mat(0x8f9196, 0, 0.75, 0.3), CREME = o.mat(0xb9ae92, 0, 0, 0.6), CUIR = o.mat(0x4a2c20, 0, 0, 0.7);
    var fiche = {
      H: 15.6, hF: 10.4, ra: 3.6, lw: 2.2, ax: [13.2, -12.4], jeu: 0.55, galbe: 0.12, pli: 0.66, bow: 0.55, bowr: 0.4, arete: 0.7, cab: [-13.2, 8.2], fond: 2.7, jante: 'enjoliveur80', nue: true, imm: 'SA-418-LB',
      nez: [[2.6, -0.5], [4.4, 0], [6.6, 0], [9.6, -0.25]], cul: [[2.6, -0.5], [4.4, 0], [7, 0.05], [10.4, -0.3]],
      cles: [[-21, 3.5, 9.75, 10.0, 9.5, 9.9, 9.35], [-20.2, 3.2, 10.0, 10.3, 9.9, 10.3, 9.7], [-14, 2.9, 10.2, 10.55, 10.1, 10.5, 9.95], [-4, 2.8, 10.1, 10.5, 10.1, 10.5, 10.0], [8, 2.8, 9.75, 10.2, 10.1, 10.5, 9.95], [15, 2.9, 9.3, 9.75, 10.0, 10.4, 9.8], [20.2, 3.2, 8.75, 9.1, 9.8, 10.2, 9.55], [21, 3.5, 8.5, 8.8, 9.5, 9.9, 9.25]],
      phare: [21, 6.9, 7.6], feu: [-21, 7.6, 7.9],
      habiter: { A: [9.2, 9.95], B: [3.2, 15.35], C: [-8.6, 15.25], D: [-13.6, 10.3], wT: 8.2, toit: 0.16, crown: 0.45, gb: 0.1, bowA: 0.8, bowD: 0.6, rB: 0.05, rC: 0.05, jonc: 'CHROME', montants: [[0, 0, 'P'], [7.0, 2.8, 'V'], [-1.6, -1.9, 'P'], [-2.6, -2.7, 'V'], [-10.6, -8.6, 'P']] },
      plus: function (F, C, s, H) {
        var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), ds = C.surf('dessus'), i;
        function ligne(x0, y0, x1, y1, e) { plaque(F, ct, Math.abs(x1 - x0) > Math.abs(y1 - y0) ? [[x0, y0 - e], [x1, y1 - e], [x1, y1 + e], [x0, y0 + e]] : [[x0 - e, y0], [x0 + e, y0], [x1 + e, y1], [x1 - e, y1]], Math.abs(x1 - x0) > 6 ? 6 : 1, Math.abs(y1 - y0) > 3 ? 6 : 1, 0.13, NO); }
        /* côté : jours de portes, baguette de protection, jonc de bas de caisse, poignées à palette */
        ligne(7.4, 3.5, 7.6, 9.7, 0.09); ligne(-2, 3.4, -2, 10, 0.09); ligne(-9.4, 7.2, -11, 10.1, 0.09); ligne(-2, 3.5, 7.4, 3.5, 0.08); ligne(-8.2, 3.5, -2, 3.5, 0.08);
        [[-19.8, -16.6], [-8.2, 9], [17.4, 19.8]].forEach(function (b) { plaque(F, ct, [[b[0], 5.9], [b[1], 5.9], [b[1], 6.7], [b[0], 6.7]], 5, 1, 0.24, BANDE); plaque(F, ct, [[b[0], 6.68], [b[1], 6.68], [b[1], 6.88], [b[0], 6.88]], 5, 1, 0.27, CH); plaque(F, ct, [[b[0], 3.0], [b[1], 3.0], [b[1], 3.35], [b[0], 3.35]], 5, 1, 0.12, CH); });
        s.ax.forEach(function (a) { for (i = 0; i < 9; i++) { var t0 = 0.08 + i / 9 * (PI - 0.16), t1 = 0.08 + (i + 1) / 9 * (PI - 0.16), r = s.ra + 0.62, e = 0.24; plaque(F, ct, [[a - Math.cos(t0) * r, s.ra + Math.sin(t0) * r], [a - Math.cos(t1) * r, s.ra + Math.sin(t1) * r], [a - Math.cos(t1) * (r + e), s.ra + Math.sin(t1) * (r + e)], [a - Math.cos(t0) * (r + e), s.ra + Math.sin(t0) * (r + e)]], 1, 1, 0.2, CH); } }); // joncs de passage de roue
        plaque(F, ct, [[-1.2, 8.5], [1.4, 8.5], [1.4, 9.05], [-1.2, 9.05]], 1, 1, 0.2, CH); plaque(F, ct, [[-8.6, 8.6], [-6, 8.6], [-6, 9.15], [-8.6, 9.15]], 1, 1, 0.2, CH); plaque(F, ct, [[17.8, 7.3], [19.6, 7.3], [19.6, 8.1], [17.8, 8.1]], 2, 1, 0.24, M.ORANGE); plaque(F, ct, [[-20.4, 7.2], [-18.9, 7.2], [-18.9, 8.4], [-20.4, 8.4]], 2, 1, 0.24, M.FEU);
        /* face avant : optiques carrées jumelées, clignotants d'angle */
        plaque(F, av, [[5.0, 5.9], [9.5, 5.9], [9.5, 8.35], [5.0, 8.35]], 3, 1, 0.1, NO); plaque(F, av, [[5.2, 6.15], [7.05, 6.15], [7.05, 8.1], [5.2, 8.1]], 2, 2, 0.24, M.PHARE, 'phareCarre', 0.1); plaque(F, av, [[7.25, 6.15], [9.1, 6.15], [9.1, 8.1], [7.25, 8.1]], 2, 2, 0.24, M.PHARE, 'phareCarre', 0.1); plaque(F, av, [[4.95, 8.3], [9.55, 8.3], [9.55, 8.52], [4.95, 8.52]], 3, 1, 0.3, CH); plaque(F, av, [[6.2, 3.3], [8.6, 3.3], [8.6, 3.85], [6.2, 3.85]], 1, 1, 0.15, M.ORANGE);
        /* face arrière : larges feux à nervures */
        plaque(F, ar, [[4.6, 6.4], [9.4, 6.4], [9.4, 8.9], [4.6, 8.9]], 3, 1, 0.1, CH); plaque(F, ar, [[6.2, 6.6], [9.2, 6.6], [9.2, 8.7], [6.2, 8.7]], 2, 1, 0.22, M.FEU, 'feuCarre', 0.08); plaque(F, ar, [[4.8, 6.6], [6.1, 6.6], [6.1, 7.6], [4.8, 7.6]], 1, 1, 0.22, M.RECUL); plaque(F, ar, [[4.8, 7.7], [6.1, 7.7], [6.1, 8.7], [4.8, 8.7]], 1, 1, 0.22, M.ORANGE);
        /* rétroviseur chromé à pied, sièges et appuie-tête */
        tige(F, [7.0, 9.9, 9.9], [7.0, 10.7, 10.5], 0.16, 0.12, 5, CH); boite(F, 7.05, 11.1, 10.9, 0.55, 0.95, 1.5, CH, 0.22); boite(F, 6.74, 11.1, 10.9, 0.08, 0.72, 1.24, M.LAQUE, 0.03); boite(F, 0.6, 9.4, 3.9, 1.6, 4.4, 5.6, CUIR, 0.5); boite(F, 0.2, 12, 3.9, 1.1, 1.3, 2.8, CUIR, 0.4); F.double(q);
        /* calandre droite à lames verticales, emblème imaginaire (losange), capot nervuré */
        boite(F, 21.05, 7.15, 0, 0.5, 2.9, 9.6, CH, 0.12); boite(F, 21.28, 7.1, 0, 0.2, 2.4, 9, NO, 0.04); for (i = -8; i <= 8; i++) boite(F, 21.42, 7.1, i * 0.52, 0.16, 2.35, 0.13, CH, 0.03); boite(F, 21.46, 7.1, 0, 0.18, 0.13, 9, CH, 0.03); tige(F, [20.4, 9, 0], [20.4, 9.8, 0], 0.1, 0.06, 5, CH, true);
        plaque(F, ds, [[9.6, -0.3], [20, -0.25], [20, 0.25], [9.6, 0.3]], 5, 1, 0.16, M.PEINT); [-1, 1].forEach(function (k) { plaque(F, ds, [[10, 6.6 * k - 0.07], [20, 6 * k - 0.07], [20, 6 * k + 0.07], [10, 6.6 * k + 0.07]], 5, 1, 0.05, NO); plaque(F, ds, [[-20.2, 7.6 * k - 0.07], [-14.2, 7.8 * k - 0.07], [-14.2, 7.8 * k + 0.07], [-20.2, 7.6 * k + 0.07]], 3, 1, 0.05, NO); }); plaque(F, ds, [[9.5, -7], [9.9, -7], [9.9, 7], [9.5, 7]], 1, 5, 0.06, NO);
        /* pare-chocs : lame chromée, butée de caoutchouc, retours sur les ailes */
        [[21.75, 1], [-21.75, -1]].forEach(function (p) { boite(F, p[0], 4.75, 0, 1.3, 1.9, 21, CH, 0.3); boite(F, p[0] + p[1] * 0.62, 4.75, 0, 0.3, 0.72, 20.4, BANDE, 0.08); [-1, 1].forEach(function (k) { boite(F, p[0] - p[1] * 1.6, 4.75, k * 10.35, 2.8, 1.7, 0.6, CH, 0.18); boite(F, p[0] + p[1] * 0.75, 4.75, k * 4.6, 0.5, 2.3, 1, BANDE, 0.12); }); boite(F, p[0] - p[1] * 0.7, 3.4, 0, 0.8, 1, 18.6, NO, 0.1); });
        boite(F, 22.5, 3.4, 0, 0.12, 1.05, 4.4, CREME, 0.02); boite(F, -21.25, 7.55, 0, 0.12, 1.15, 4.6, CREME, 0.02); [22.6, -21.35].forEach(function (x) { for (i = 0; i < 6; i++) boite(F, x, x > 0 ? 3.4 : 7.55, -1.65 + i * 0.6 + (i > 2 ? 0.3 : 0), 0.05, 0.55, 0.36, BANDE, 0.01); });
        boite(F, 6.2, 10.3, 0, 2.6, 0.9, 16, CUIR, 0.3); boite(F, -7.6, 9.8, 0, 1.8, 4.6, 15, CUIR, 0.5); o.echap(F, -20.8, 2.7, 6.6, 0.42, true); o.essuie(F, H, -0.66); o.essuie(F, H, -0.04); tige(F, [16.4, 9.6, 8.6], [15.2, 19.4, 8.9], 0.09, 0.04, 4, CH); // antenne télescopique
      }
    };
    o.looks.ministre8 = { base: 'berline', fiche: fiche, cap: 26, plus: function () {} };
    o.jantes.enjoliveur80 = function () { // pneu à flanc haut, enjoliveur plein à ailettes, écrou chromé
      var F = new o.Forme(), k, pn = [[0.66, 0.42], [0.74, 0.5], [0.95, 0.46], [1, 0.32], [1, -0.32], [0.95, -0.46], [0.66, -0.48]];
      o.surface(F, function (a, t, p) { var i = Math.min(5, Math.floor(t)), f = t - i, r = pn[i][0] + (pn[i + 1][0] - pn[i][0]) * f; p.x = Math.cos(a) * r; p.y = Math.sin(a) * r; p.z = pn[i][1] + (pn[i + 1][1] - pn[i][1]) * f; }, o.suite(0, 2 * PI, 20), [0, 1, 2, 3, 4, 5, 6], function (a) { return [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0]; }, M.GOMME);
      function an(r0, z0, r1, z1, m, n) { o.surface(F, function (a, t, p) { var r = r0 + (r1 - r0) * t; p.x = Math.cos(a) * r; p.y = Math.sin(a) * r; p.z = z0 + (z1 - z0) * t; }, o.suite(0, 2 * PI, n || 20), [0, 1], [0, 0, -3], m); }
      an(0.7, 0.5, 0.735, 0.505, CREME); an(0.66, 0.42, 0.6, 0.47, CH); an(0.6, 0.47, 0.5, 0.36, TOLE); an(0.5, 0.36, 0.24, 0.42, TOLE); an(0.24, 0.42, 0.2, 0.5, CH); an(0.2, 0.5, 0.01, 0.53, CH, 12); an(0.95, -0.46, 0.02, -0.46, M.DESSOUS, 12);
      for (k = 0; k < 16; k++) { var a = k / 16 * 2 * PI; tige(F, [Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.42], [Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.375], 0.022, 0.034, 4, k % 2 ? CH : BANDE); } return F;
    };
  }
  function look(c) { return c.type === 'berline' && !c.look ? 'ministre8' : null; }

  /* ====================================================================== personnes */
  function personnes(o) {
    var B = o.OS, S = o.COL, tube = o.tube, boite = o.boite, bille = o.bille, crane = o.crane, meche = o.meche, TX = o.TX, TY = o.TY, TET = B.TET, POI = B.POI, BAS = B.BAS, VEN = B.VEN;
    function g2(v, c, l) { v = (v - c) / l; return Math.exp(-v * v); }
    /* Visage continu : nez, ailes, lèvres, paupières, menton et mâchoire modelés dans la même peau (plus de nez rapporté ni de grands yeux ronds). */
    function visage(az, el) {
      var c = crane(az, el, 0), a = Math.abs(az), dx = 0, dz = 0; if (a < 1.4) {
        var ar = el < 0.24 && el > -0.32 ? 1 : 0, h = o.borne((0.24 - el) / 0.46, 0, 1); dx += ar * 0.3 * h * h * (1.15 - 0.15 * h) * g2(az, 0, 0.085 + 0.055 * h) * o.doux(o.borne((el + 0.32) / 0.1, 0, 1)); // arête puis bout du nez
        dx += 0.085 * g2(a, 0.135, 0.055) * g2(el, -0.2, 0.05); dx -= 0.1 * g2(a, 0.36, 0.15) * g2(el, 0.05, 0.1); dx += 0.05 * g2(a, 0.34, 0.2) * g2(el, 0.2, 0.06); // ailes, orbites, arcades
        dx += 0.075 * g2(a, 0, 0.2) * g2(el, -0.425, 0.045) + 0.09 * g2(a, 0, 0.17) * g2(el, -0.56, 0.05) - 0.05 * g2(a, 0, 0.26) * g2(el, -0.488, 0.025) - 0.045 * g2(a, 0, 0.25) * g2(el, -0.68, 0.06); // lèvres, sillon
        dx += 0.05 * g2(a, 0, 0.22) * g2(el, -0.86, 0.12); dx -= 0.05 * g2(a, 0.62, 0.2) * g2(el, -0.45, 0.2); dz = (az < 0 ? -1 : 1) * (0.035 * g2(a, 1.1, 0.3) * g2(el, -0.2, 0.2) - 0.05 * g2(a, 1.05, 0.4) * g2(el, -0.62, 0.25)); // menton, joues, mâchoire
      }
      c[0] += dx; c[2] += dz; return c;
    }
    function tete(age) {
      return function (g) {
        var fin = o.detail() >= 1, NA = fin ? 40 : 26, NE = fin ? 26 : 18, i, j, prev = null, r, q, bas; function az(j) { var t = j / NA * 2 - 1; return PI * (0.42 * t + 0.58 * t * t * t); } // mailles serrées au visage
        for (i = 1; i < NE; i++) { var u = i / NE * 2 - 1, el = PI / 2 * (0.62 * u + 0.38 * u * u * u) - 0.06 * (1 - u * u); r = []; for (j = 0; j < NA; j++) { var a = az(j), b = Math.abs(a); q = visage(a, el); var om = el < -0.8 ? 0.82 : 1; om *= 1 - 0.3 * g2(b, 0.34, 0.16) * g2(el, 0.07, 0.08) - 0.22 * g2(b, 0, 0.14) * g2(el, -0.3, 0.05) - 0.3 * g2(b, 0, 0.2) * g2(el, -0.49, 0.02) + 0.05 * g2(b, 0.5, 0.2) * g2(el, -0.15, 0.12) - age * (0.2 * g2(b, 0.3 + (-0.2 - el) * 0.35, 0.05) * g2(el, -0.36, 0.14) + 0.14 * g2(b, 0.38, 0.14) * g2(el, -0.07, 0.03) + (b < 0.7 ? 0.12 * (g2(el, 0.46, 0.025) + g2(el, 0.58, 0.025)) : 0)); if (b < 0.24 && el < -0.39 && el > -0.62) om *= 1 - 0.26 * g2(b, 0, 0.2); r.push(g.pt(q[0], q[1], q[2], TET, TET, 0, S.PEAU, om)); }
          if (!prev) { q = crane(0, -PI / 2); bas = g.pt(q[0], q[1], q[2], TET, TET, 0, S.PEAU, 0.7); for (j = 0; j < NA; j++) g.tri(bas, r[j], r[(j + 1) % NA]); } else for (j = 0; j < NA; j++) { var k = (j + 1) % NA; g.tri(prev[j], r[j], prev[k]); g.tri(prev[k], r[j], r[k]); } prev = r; }
        q = crane(0, PI / 2); bas = g.pt(q[0], q[1], q[2], TET, TET, 0, S.PEAU, 1); for (j = 0; j < NA; j++) g.tri(bas, prev[(j + 1) % NA], prev[j]);
        tube(g, [{ y: 14.1, x: -0.2, f: 0.85, r: 0.75, l: 0.95, b: POI, o: 0.8 }, { y: 14.75, x: -0.16, f: 0.6, r: 0.64, l: 0.6, b: POI, c: B.COU, w: 0.5, o: 0.88 }, { y: 15.3, x: -0.12, f: 0.56, r: 0.62, l: 0.55, b: B.COU, c: TET, w: 0.4, o: 0.8 }, { y: 16, x: -0.1, f: 0.54, r: 0.66, l: 0.55, b: TET, o: 0.7 }], 12, S.PEAU);
        [-1, 1].forEach(function (s) { // yeux en amande, petits, sous la paupière ; sourcils fins ; oreilles avec conque
          o.pastille(g, s * 0.36, 0.038, 0.155, 0.074, 10, S.OEIL, 0.85, -0.035, 0.02, 0.2); o.pastille(g, s * 0.352, 0.04, 0.066, 0.07, 9, S.IRIS, 1, -0.012, 0.006); o.pastille(g, s * 0.35, 0.04, 0.03, 0.032, 6, S.NOIR, 0.6, 0, 0);
          o.pastille(g, s * 0.365, 0.105, 0.17, 0.03, 8, S.PEAU, 0.74, -0.008, 0.02, 0.1); o.pastille(g, s * 0.365, 0.082, 0.158, 0.011, 7, S.NOIR, 0.9, 0.006, 0.004); o.pastille(g, s * 0.375, 0.225, 0.2, 0.03, 8, S.CHEV, 0.72, 0.05, 0.012, -0.2);
          bille(g, TX - 0.14, TY - 0.03, s * 0.93, 0.2, 0.33, 0.09, 9, 7, TET, S.PEAU, 0.88); bille(g, TX - 0.1, TY - 0.02, s * 0.985, 0.1, 0.2, 0.06, 7, 5, TET, S.PEAU, 0.55); });
      };
    }
    o.piece('tete80', tete(0)); o.piece('tete80age', tete(1));

    /* ---------- hauts ---------- */
    o.piece('guayabera80', function (g) { // chemise droite portée hors du pantalon : col plat, quatre poches, plis cousus
      o.buste(g, S.HAUT, 0.2, { ourlet: 0.95, n: 18, bordBas: 1 }); o.col(g, S.HAUT, 0.06, true); o.deuxBras(g, 1, S.HAUT, 0.13); [-0.62, 0.62].forEach(function (z) { tube(g, [{ y: 8.3, x: 1.31, z: z, f: 0.06, l: 0.15, b: BAS }, { y: 9.7, x: 1.27, z: z, f: 0.06, l: 0.15, b: BAS, c: VEN, w: 0.25 }, { y: 10.7, x: 1.17, z: z, f: 0.06, l: 0.15, b: BAS, c: VEN, w: 0.65 }, { y: 11.7, x: 1.24, z: z, f: 0.06, l: 0.15, b: VEN, c: POI, w: 0.35 }, { y: 12.7, x: 1.4, z: z, f: 0.06, l: 0.15, b: VEN, c: POI, w: 0.85 }, { y: 13.5, x: 1.34, z: z * 0.95, f: 0.06, l: 0.14, b: POI }], 5, S.HAUT2); boite(g, 1.29, 12.7, z * 1.6, 0.12, 0.75, 0.6, POI, S.HAUT, 0.86); boite(g, 1.19, 9.4, z * 1.6, 0.12, 0.8, 0.62, BAS, S.HAUT, 0.86); });
      for (var i = 0; i < 6; i++) boite(g, [1.39, 1.34, 1.23, 1.29, 1.44, 1.37][i], 8.8 + i * 0.95, 0, 0.05, 0.12, 0.12, i < 2 ? BAS : VEN, S.HAUT2, 1); boite(g, 1.33, 12.95, 1.05, 0.06, 0.6, 0.1, POI, S.NOIR, 1.4);
    }, true);
    o.piece('chemisier80', function (g) { // blouse rentrée, épaulettes franches, nœud au col
      o.buste(g, S.HAUT, 0.12, { y0: 10.4, n: 18 }); o.col(g, S.HAUT, 0.2, true); o.deuxBras(g, 1, S.HAUT, 0.16, S.HAUT2); [-1, 1].forEach(function (s) { bille(g, -0.02, 14.18, s * 1.42, 0.78, 0.36, 0.72, 10, 6, s < 0 ? B.BRG : B.BRD, S.HAUT, 1); bille(g, 1.12, 14.12, s * 0.22, 0.16, 0.18, 0.25, 9, 7, POI, S.HAUT2, 1); meche(g, [[1.12, 14.1, s * 0.08, 0.1, POI], [1.4, 13.4, s * 0.16, 0.17, POI], [1.46, 12.6, s * 0.22, 0.15, POI]], 6, S.HAUT2, 0.6); }); o.ceinture(g, S.CHAUS, 10.5, 0.24); boite(g, 1.44, 10.5, 0, 0.12, 0.5, 0.6, VEN, S.OR, 1);
    }, true);
    o.piece('bleu80', function (g) { // chemisette de travail boutonnée, poches, manches retroussées, tablier de toile
      o.buste(g, S.HAUT, 0.1, { y0: 9.6, n: 18 }); o.col(g, S.HAUT, 0.16, true); o.deuxBras(g, 1, S.HAUT, 0.12, S.HAUT); o.ceinture(g, S.CHAUS, 10.1, 0.3); boite(g, 1.5, 10.1, 0, 0.12, 0.46, 0.55, BAS, S.METAL, 1); boite(g, 1.36, 12.9, -0.95, 0.1, 0.8, 0.7, VEN, S.HAUT, 0.84); boite(g, 1.36, 13.2, -0.95, 0.12, 0.2, 0.72, VEN, S.HAUT, 1.1); boite(g, 1.42, 13.3, -0.8, 0.08, 0.5, 0.1, VEN, S.OR, 1); boite(g, 1.38, 13.05, 0.92, 0.08, 0.34, 0.8, VEN, S.HAUT2, 1); for (var i = 0; i < 5; i++) boite(g, 1.33, 10.9 + i * 0.75, 0, 0.05, 0.11, 0.11, VEN, S.HAUT2, 1);
    }, true);
    /* ---------- bas ---------- */
    o.piece('pinces80', function (g) { // pantalon à pinces, taille haute, jambe ample qui se resserre
      o.jambes(g, false); tube(g, [{ y: 10.95, f: 1.06, r: 1, l: 1.42, e: 2.4, b: BAS, c: VEN, w: 0.55, o: 0.9 }, { y: 10.2, f: 1.14, r: 1.18, l: 1.6, e: 2.4, b: BAS, c: VEN, w: 0.2 }, { y: 9.2, f: 1.18, r: 1.36, l: 1.72, e: 2.4, b: BAS }, { y: 8.5, x: -0.02, f: 1.02, r: 1.24, l: 1.56, e: 2.4, b: BAS, o: 0.92 }], 16, S.JEAN);
      [-1, 1].forEach(function (s) { var z = s * 0.88, U = s < 0 ? B.CUG : B.CUD, T = s < 0 ? B.TIG : B.TID; tube(g, [{ y: 8.7, z: z, f: 1.06, r: 1.12, l: 0.8, b: BAS, c: U, w: 0.7 }, { y: 7, z: z, x: 0.03, f: 1, r: 1, l: 0.84, b: U }, { y: 5.4, z: z, x: 0.05, f: 0.86, r: 0.84, l: 0.76, b: U, c: T, w: 0.2 }, { y: 4.5, z: z, x: 0.04, f: 0.82, r: 0.82, l: 0.74, b: U, c: T, w: 0.85, o: 0.95 }, { y: 2.8, z: z, f: 0.76, r: 0.8, l: 0.7, b: T }, { y: 1.35, z: z, x: 0.06, f: 0.8, r: 0.74, l: 0.68, b: T, o: 0.92 }, { y: 1.2, z: z, x: 0.06, f: 0.78, r: 0.72, l: 0.66, b: T, o: 0.6 }], 12, S.JEAN); meche(g, [[1.04, 9.2, z * 0.8, 0.05, BAS], [1.02, 7, z, 0.05, U], [0.9, 5.4, z, 0.05, U]], 4, S.JEAN, 1, 1.18); });
    });
    o.piece('jupe80', function (g) { // jupe droite sous le genou, jambes en collant clair, escarpins à petit talon
      var P = function (c, d) { return Math.abs(d) < 0.3 ? [B.CUG, B.CUD, 0.5] : [BAS, d < 0 ? B.CUG : B.CUD, 0.94]; }; tube(g, [{ y: 10.9, f: 1.08, r: 1.02, l: 1.42, e: 2.4, b: BAS, c: VEN, w: 0.5 }, { y: 9.8, f: 1.16, r: 1.28, l: 1.64, e: 2.4, b: BAS }, { y: 8.8, f: 1.2, r: 1.4, l: 1.74, e: 2.4, b: BAS }, { y: 7.4, f: 1.2, r: 1.32, l: 1.76, e: 2.4, poids: function (c, d) { return [BAS, d < 0 ? B.CUG : B.CUD, 0.6]; } }, { y: 5.8, f: 1.2, r: 1.26, l: 1.74, e: 2.4, poids: P, o: 0.95 }, { y: 4.5, f: 1.22, r: 1.26, l: 1.74, e: 2.4, poids: P, o: 0.88 }, { y: 4.4, f: 1.1, r: 1.14, l: 1.6, e: 2.4, poids: P, o: 0.4 }], 18, S.JEAN);
      [-1, 1].forEach(function (s) { var z = s * 0.86, U = s < 0 ? B.CUG : B.CUD, T = s < 0 ? B.TIG : B.TID, D = s < 0 ? B.PIG : B.PID; tube(g, [{ y: 6.4, z: z, f: 0.62, l: 0.58, b: U, o: 0.6 }, { y: 4.95, z: z, x: 0.06, f: 0.5, r: 0.48, l: 0.46, b: U, c: T, w: 0.5, o: 0.9 }, { y: 4.3, z: z, x: 0.02, f: 0.45, r: 0.52, l: 0.43, b: T }, { y: 3.4, z: z, x: -0.08, f: 0.42, r: 0.6, l: 0.45, b: T }, { y: 2.2, z: z, x: -0.03, f: 0.31, r: 0.4, l: 0.32, b: T }, { y: 1.1, z: z, f: 0.29, r: 0.34, l: 0.28, b: T, c: D, w: 0.5 }], 10, S.PEAU); tube(g, [{ y: 0.12, x: 0.75, z: z, f: 1.2, r: 1.0, l: 0.42, b: D, o: 0.7 }, { y: 0.4, x: 0.72, z: z, f: 1.18, r: 1.1, l: 0.44, b: D }, { y: 0.82, x: 0.3, z: z, f: 0.95, r: 0.86, l: 0.4, b: D }], 10, S.CHAUS, { bas: 1 }); boite(g, -0.42, 0.4, z, 0.34, 0.8, 0.34, D, S.CHAUS, 0.8); });
    });
    /* ---------- coiffures ---------- */
    o.piece('permanente80', function (g) { // volume bouclé aux épaules, frange haute
      o.calotte(g, [[0, 0.62], [0.7, 0.42], [1.05, 0.02], [1.35, -0.6], [2.2, -0.95], [PI, -1.05]], function (a, e) { return 0.46 + 0.12 * Math.sin(e) + 0.1 * Math.sin(a * 9 + e * 4) * Math.cos(e * 7 + a * 2); }, S.CHEV, 34, 12); for (var i = 0; i < 20; i++) { var t = 1.15 + i / 19 * (2 * PI - 2.3), n = i % 3; bille(g, TX + Math.cos(t) * (1.34 + n * 0.06), 15.55 - n * 0.36 + 0.5 * Math.abs(Math.cos(t / 2)), Math.sin(t) * (1.16 + n * 0.09), 0.38, 0.42, 0.38, 7, 5, TET, S.CHEV, 0.82 + 0.1 * n); } for (i = 0; i < 6; i++) bille(g, 1.02, 17.72 + (i % 2) * 0.16, -0.6 + i * 0.24, 0.3, 0.24, 0.22, 7, 5, TET, S.CHEV, 1.05);
    });
    o.piece('nuque80', function (g) { // court devant, long sur la nuque
      o.calotte(g, [[0, 0.62], [0.55, 0.56], [0.95, 0.36], [1.3, 0.1], [1.7, -0.35], [2.3, -0.75], [PI, -0.92]], function (a, e) { var v = Math.max(0, Math.cos(a)); return 0.16 + 0.24 * v * Math.max(0, Math.sin(e)) + 0.1 * Math.max(0, -Math.cos(a)) + 0.035 * Math.sin(a * 11 + e * 6); }, S.CHEV, 28, 9); for (var i = 0; i < 7; i++) { var z = -0.72 + i * 0.24; meche(g, [[-0.98, 16.1, z, 0.26], [-1.06, 15.5, z * 1.02, 0.25], [-1.0, 15.0 + 0.2 * Math.abs(z), z, 0.16, TET, POI, 0.35]], 6, S.CHEV, 0.8); }
    });
    o.piece('panama80', function (g) { // chapeau de paille souple, ruban, cheveux gris sur les tempes
      o.nuque(g); tube(g, [{ y: 17.08, x: 0.04, f: 0.95, l: 0.88, b: TET, o: 0.5 }, { y: 17.12, x: 0.06, f: 1.86, r: 1.74, l: 1.66, b: TET, q: -0.14, o: 0.6 }, { y: 17.21, x: 0.06, f: 1.9, r: 1.78, l: 1.7, b: TET, q: -0.14 }, { y: 17.24, x: 0.02, f: 1.16, r: 1.24, l: 1.03, b: TET, s: S.NOIR, o: 1.3 }, { y: 17.56, x: 0.02, f: 1.13, r: 1.21, l: 1.0, b: TET, s: S.ACC }, { y: 18.2, x: 0.04, f: 1.0, r: 1.08, l: 0.84, b: TET }, { y: 18.42, x: 0.04, f: 0.78, r: 0.84, l: 0.5, b: TET, bosse: -0.24 }], 22, S.ACC, { haut: 1 });
    });
    o.piece('visiere80', function (g) { // casquette de livreur à devant haut et filet arrière
      o.nuque(g); o.calotte(g, [[0, 0.42], [1.2, 0.42], [1.8, 0.34], [PI, 0.12]], function (a, e) { return 0.2 + 0.12 * Math.sin(e) + 0.16 * Math.max(0, Math.cos(a)) * Math.max(0, Math.sin(e)); }, S.ACC, 24, 7); tube(g, [{ y: 17.16, x: 0.62, f: 1.36, r: 0.3, l: 0.86, e: 2.3, b: TET, q: -0.12, o: 0.6 }, { y: 17.25, x: 0.62, f: 1.42, r: 0.3, l: 0.92, e: 2.3, b: TET, q: -0.12 }], 14, S.ACC, { bas: 1, haut: 1 }); boite(g, 1.3, 17.75, 0, 0.1, 0.55, 0.9, TET, S.GAR, 1, 0.28);
    });
    /* ---------- objets ---------- */
    o.piece('moustache80', function (g) { [-1, 1].forEach(function (s) { var P = [0.02, 0.14, 0.27].map(function (a, i) { var c = crane(a * s, -0.36 - i * 0.045, 0.1); return [c[0] + 0.02, c[1], c[2], [0.12, 0.11, 0.05][i]]; }); meche(g, P, 6, S.CHEV, 0.7, 0.85); }); });
    o.piece('lunettes80', function (g) { // monture épaisse, verres teintés dégradés
      [-1, 1].forEach(function (s) { var c = crane(s * 0.4, 0.02, 0.2), n = 14, i, R = [[], []], k = g.pt(c[0] + 0.02, c[1], c[2], TET, TET, 0, S.LUN, 1.2), P = []; for (i = 0; i < n; i++) { var t = i / n * 2 * PI, a = Math.cos(t), b = Math.sin(t), p = crane(s * 0.4 + a * 0.29, 0.02 + b * 0.19 - 0.02 * a, 0.18), q = crane(s * 0.4 + a * 0.36, 0.02 + b * 0.245 - 0.02 * a, 0.2); P.push(g.pt(p[0], p[1], p[2], TET, TET, 0, S.LUN, 1)); R[0].push(g.pt(p[0] + 0.05, p[1], p[2], TET, TET, 0, S.SAC, 1)); R[1].push(g.pt(q[0] + 0.03, q[1], q[2], TET, TET, 0, S.SAC, 0.9)); } for (i = 0; i < n; i++) { var j = (i + 1) % n; g.triExt(k, P[i], P[j], TX - 3, TY, 0); g.triExt(R[0][i], R[1][i], R[1][j], TX - 3, TY, 0); g.triExt(R[0][i], R[1][j], R[0][j], TX - 3, TY, 0); } boite(g, 0.42, TY + 0.1, s * 1.0, 1.0, 0.13, 0.07, TET, S.SAC, 1); }); boite(g, 1.27, TY + 0.12, 0, 0.09, 0.09, 0.3, TET, S.SAC, 1); });
    o.piece('sac80', function (g) { // sac à main à anse courte tenu au creux du bras gauche
      tube(g, [{ y: 6.2, x: 0.1, z: -2.15, f: 1.0, l: 0.34, e: 3, b: B.AVG, o: 0.8 }, { y: 6.4, x: 0.1, z: -2.15, f: 1.14, l: 0.42, e: 3, b: B.AVG }, { y: 8, x: 0.1, z: -2.15, f: 1.02, l: 0.34, e: 3, b: B.AVG }, { y: 8.2, x: 0.1, z: -2.15, f: 0.9, l: 0.22, e: 3, b: B.AVG }], 14, S.SAC, { bas: 1, haut: 1 }); boite(g, 0.1, 7.7, -2.55, 0.4, 0.28, 0.1, B.AVG, S.OR, 1); var P = []; for (var i = 0; i <= 8; i++) { var t = i / 8 * PI; P.push([0.1 + Math.cos(t) * 0.72, 8.1 + Math.sin(t) * 1.5, -2.1, 0.09, B.AVG]); } meche(g, P, 5, S.SAC); });
    o.piece('montre80', function (g) { tube(g, [{ y: 8.72, x: 0, z: -1.78, f: 0.38, l: 0.35, b: B.AVG }, { y: 9.0, x: 0, z: -1.78, f: 0.4, l: 0.37, b: B.AVG }], 10, S.NOIR); bille(g, 0, 8.86, -2.16, 0.2, 0.2, 0.05, 8, 5, B.AVG, S.OR, 1); });
    o.piece('caisse80', function (g) { // cageot de bouteilles consignées, porté à deux mains (attaché au torse)
      boite(g, 2.95, 10.0, 0, 2.0, 0.16, 2.7, VEN, S.GAR, 0.7); [[-0.98, 0], [0.98, 0]].forEach(function (p) { boite(g, 2.95 + p[0], 10.75, 0, 0.14, 1.5, 2.7, VEN, S.GAR, 0.95); }); [-1.33, 1.33].forEach(function (z) { boite(g, 2.95, 10.75, z, 2.0, 1.5, 0.14, VEN, S.GAR, 0.85); }); for (var i = 0; i < 3; i++) for (var j = 0; j < 4; j++) tube(g, [{ y: 10.1, x: 2.3 + i * 0.64, z: -0.93 + j * 0.62, f: 0.22, l: 0.22, b: VEN }, { y: 11.3, x: 2.3 + i * 0.64, z: -0.93 + j * 0.62, f: 0.22, l: 0.22, b: VEN }, { y: 11.75, x: 2.3 + i * 0.64, z: -0.93 + j * 0.62, f: 0.1, l: 0.1, b: VEN }, { y: 12.1, x: 2.3 + i * 0.64, z: -0.93 + j * 0.62, f: 0.1, l: 0.1, b: VEN }], 7, (i + j) % 3 ? S.SAC : S.ACC, { haut: 1 }); });
    o.piece('journal80', function (g) { boite(g, 0.2, 7.9, -2.2, 1.5, 2.3, 0.26, B.AVG, S.GAR, 1, 0.12); boite(g, 0.2, 8.3, -2.35, 1.2, 0.2, 0.02, B.AVG, S.NOIR, 1.6, 0.12); });
  }

  /* ---------- décors de vitrine de l'époque (voir norme.js, matVitrine) : 1 = épicerie de quartier ---------- */
  var PROD = ['#a8392c', '#c98f2e', '#2f6a5c', '#d9cdb0', '#3c5a7c', '#b5653a', '#7d8a3c', '#e0b85a', '#8c3f52'];
  function epicerie(f, d, r, o) {
    var i, j, k, x, y; function rond(g, x, y, l, h, c, etiq) { o.boite(g, x, y, l, h, c, 1.2); g.fillStyle = 'rgba(210,214,208,.75)'; g.fillRect(x, y - 1, l, 1.6); if (etiq) { g.fillStyle = etiq; g.fillRect(x, y + h * 0.3, l, h * 0.42); } } // boîte de conserve
    function bouteille(g, x, b, h, c) { o.boite(g, x, b - h * 0.68, 7, h * 0.68, c, 1); g.fillStyle = c; g.fillRect(x + 2.3, b - h, 2.6, h * 0.36); g.fillStyle = '#d8cfb4'; g.fillRect(x, b - h * 0.46, 7, h * 0.22); g.fillStyle = '#b08a3a'; g.fillRect(x + 2, b - h, 3.2, 2.4); }
    function carton(g, x, b, l, h, c) { o.boite(g, x, b - h, l, h, c, 0.5); g.fillStyle = 'rgba(244,236,212,.85)'; g.beginPath(); g.ellipse(x + l / 2, b - h * 0.62, l * 0.36, h * 0.17, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(40,24,18,.4)'; g.fillRect(x + 2, b - h * 0.3, l - 4, 2); }
    o.boite(f, 0, 0, 512, 256, '#d8cba6', 0.2); f.fillStyle = '#2f6a5c'; f.fillRect(0, 30, 512, 5); f.fillStyle = '#a8392c'; f.fillRect(0, 37, 512, 3);
    /* mur du fond : cinq étagères, un seul produit par travée (piles régulières), étiquettes de prix */
    for (j = 0; j < 5; j++) { y = 88 + j * 38; f.fillStyle = 'rgba(60,44,28,.42)'; f.fillRect(122, y - 36, 384, 36);
      for (i = 0; i < 8; i++) { x = 126 + i * 48; var g = (i * 3 + j * 5 + (r() * 2 | 0)) % 4, c = PROD[(i * 4 + j * 7) % 9], e = PROD[(i * 4 + j * 7 + 3) % 9]; if (g === 0) for (k = 0; k < 8; k++) rond(f, x + (k % 4) * 11, y - 13 - (k >> 2) * 13.5, 10, 12.5, c, '#e6dcc2'); else if (g === 1) for (k = 0; k < 5; k++) bouteille(f, x + 1 + k * 8.8, y, 30 + (k % 2), ['#4a2c18', '#2f5a34', '#8c3a20', '#c9b06a'][(i + j) % 4]); else if (g === 2) for (k = 0; k < 3; k++) carton(f, x + k * 14.6, y, 13.6, 29, c); else for (k = 0; k < 4; k++) { rond(f, x + k * 11.2, y - 19, 10, 19, e, '#efe6cc'); f.fillStyle = '#7a4a2c'; f.fillRect(x + k * 11.2, y - 21, 10, 3.4); } }
      f.fillStyle = '#b9ab8a'; f.fillRect(120, y, 388, 4); f.fillStyle = 'rgba(0,0,0,.4)'; f.fillRect(120, y + 4, 388, 2.5); for (i = 0; i < 16; i++) { f.fillStyle = i % 5 ? '#f0e6c6' : '#d9a03a'; f.fillRect(128 + i * 24, y - 0.5, 9, 4.6); } }
    /* armoire froide à deux portes : boissons, lait, fromages */
    o.boite(f, 6, 46, 110, 210, '#c4c6bc', 0.6); o.boite(f, 6, 46, 110, 20, '#a8392c', 0.3); f.fillStyle = '#f0e6c6'; f.font = 'bold 14px Georgia'; f.textAlign = 'center'; f.fillText('BIEN FRAIS', 61, 61); for (k = 0; k < 2; k++) { x = 11 + k * 52; f.fillStyle = '#dfe8e2'; f.fillRect(x, 70, 48, 178); for (j = 0; j < 5; j++) { y = 103 + j * 35; for (i = 0; i < 5; i++) if ((j + k) % 3 === 0) { o.boite(f, x + 2 + i * 9, y - 22, 8, 22, '#ece6d6', 0.5); f.fillStyle = '#3c5a7c'; f.fillRect(x + 2 + i * 9, y - 14, 8, 6); } else bouteille(f, x + 2 + i * 9, y, 27, ['#a8392c', '#c98f2e', '#2f5a34'][(j + k) % 3]); f.fillStyle = '#8d9792'; f.fillRect(x, y, 48, 2.5); } f.fillStyle = 'rgba(255,255,255,.16)'; f.fillRect(x + 4, 70, 9, 178); o.boite(f, x + (k ? 1 : 44), 130, 3, 46, '#77807c'); }
    /* devant : comptoir, caisse enregistreuse à touches, balance, bocaux ; gondole basse, régime de bananes suspendu */
    o.boite(d, 14, 196, 176, 60, '#8a5a36', 0.5); o.boite(d, 8, 190, 188, 7, '#d6c8a4', 0.4); for (i = 0; i < 5; i++) { d.fillStyle = 'rgba(40,22,12,.3)'; d.fillRect(20 + i * 35, 202, 2, 54); }
    o.boite(d, 34, 160, 46, 30, '#5a5148'); o.boite(d, 40, 146, 34, 15, '#2e2a26'); d.fillStyle = '#8fd0a0'; d.fillRect(44, 150, 26, 7); for (i = 0; i < 12; i++) { d.fillStyle = i % 4 === 3 ? '#a8392c' : '#d8cfb8'; d.fillRect(39 + i % 6 * 6.2, 168 + (i > 5 ? 8 : 0), 4.4, 5); }
    d.fillStyle = '#c9c4b4'; d.beginPath(); d.arc(112, 164, 15, 0, 7); d.fill(); d.fillStyle = '#f2ead2'; d.beginPath(); d.arc(112, 164, 12, 0, 7); d.fill(); d.fillStyle = '#a8392c'; d.fillRect(111, 154, 2, 11); o.boite(d, 100, 178, 24, 12, '#8d8f88'); for (i = 0; i < 3; i++) { o.boite(d, 138 + i * 17, 170, 14, 20, ['#c98f2e', '#a8392c', '#7d8a3c'][i], 0.8); o.boite(d, 138 + i * 17, 165, 14, 5, '#8d8f88'); }
    o.client(d, r, 216, 250, 1.36, '#c9bda2', '#3a4458', false); o.boite(d, 318, 176, 176, 80, '#a48a5c', 0.4); for (j = 0; j < 2; j++) for (i = 0; i < 14; i++) rond(d, 324 + i * 12, 182 + j * 38, 11, 26, PROD[(i >> 1) + j * 3 & 7], '#efe6cc'); for (i = 0; i < 9; i++) rond(d, 340 + i * 14, 160, 12, 15, '#a8392c', '#efe6cc'); for (i = 0; i < 6; i++) rond(d, 361 + i * 14, 144, 12, 15, '#a8392c', '#efe6cc');
    d.fillStyle = '#5a5148'; d.fillRect(268, 0, 1.6, 44); for (i = 0; i < 26; i++) { d.save(); d.translate(269 + (i % 6 - 2.5) * 4.4, 44 + (i / 6 | 0) * 11); d.rotate((i % 6 - 2.5) * 0.24); d.fillStyle = i % 5 ? '#d9b23c' : '#a9a040'; d.beginPath(); d.ellipse(0, 6, 2.9, 9, 0, 0, 7); d.fill(); d.restore(); }
  }

  /* Garde-robe : tissus unis ou à petits motifs, teintes passées ; jamais de téléphone. */
  var HAUTS = ['#B9AE94', '#8FA6A0', '#B07A6A', '#C2A56E', '#7C93A6', '#A86A5A', '#8E9A78', '#C6B8A4', '#6E7E92', '#A98AA0'], PANT = ['#4A4438', '#33415A', '#6E6350', '#5A5E66', '#7A6A52', '#2E3540', '#6A4A3E'], JUPES = ['#5E3A3E', '#33415A', '#6E6350', '#3E5650', '#7A5A44'], SOUL = ['#4A3020', '#22201E', '#8A7A62', '#5E2A2A'];
  function tenue(A, p, t, choix, alea) {
    A.tel = 0; A.tet = 0.9; A.tete = 'tete80'; A.objs = []; A.motif = 0; t.sem = '#2A2420'; t.chaus = choix(SOUL); t.haut = choix(HAUTS); t.sec = choix(['#C9BFA6', '#5E3A3E', '#33415A', '#B08A4A']); t.acc = choix(['#B99E6A', '#7A2E3A', '#2F5A5E', '#8A6A3A']); t.lun = '#3A2A20'; t.sac = choix(['#5B3A22', '#3A2A26', '#7A5A3A']); A.epa = A.fem ? 0.94 : 1.0; A.gros = 0.92 + (A.gros - 0.93) * 0.8;
    var r = alea(), q = alea();
    if (A.fem) { A.haut = r < 0.6 ? 'chemisier80' : r < 0.82 ? 'robe' : 'guayabera80'; A.bas = A.haut === 'robe' ? 'short' : q < 0.6 ? 'jupe80' : 'pinces80'; t.jean = A.haut === 'robe' ? t.haut : A.bas === 'jupe80' ? choix(JUPES) : choix(PANT); A.coiffe = choix(['permanente80', 'permanente80', 'carre', 'chignon', 'long']); if (alea() < 0.55) A.objs.push('sac80'); A.motif = A.haut === 'chemisier80' ? choix([0, 0, 7]) : A.haut === 'robe' ? choix([0, 7, 2]) : 0; }
    else { A.haut = r < 0.5 ? 'guayabera80' : r < 0.78 ? 'bleu80' : 'tshirt'; A.bas = 'pinces80'; t.jean = choix(PANT); A.coiffe = choix(['court', 'nuque80', 'nuque80', 'degrade', 'panama80', 'visiere80']); if (alea() < 0.45) A.objs.push('moustache80'); if (alea() < 0.2) A.objs.push('journal80'); A.motif = A.haut === 'tshirt' ? choix([0, 1]) : A.haut === 'guayabera80' ? choix([0, 0, 2]) : 0; }
    if (alea() < 0.28) A.objs.push('lunettes80'); if (alea() < 0.4) A.objs.push('montre80'); if (t.chev === '#235A66') t.chev = '#2E1D14';
    /* les trois passants du prototype : retraité, employée, livreur */
    if (p.cl80 === 'retraite') { A.fem = false; A.tete = 'tete80age'; A.haut = 'guayabera80'; A.bas = 'pinces80'; A.coiffe = 'panama80'; A.objs = ['moustache80', 'journal80', 'montre80']; A.motif = 0; A.h = 0.955; A.gros = 1.1; A.ven = 1.16; A.epa = 0.96; A.han = 1.0; A.mem = 0.94; t.haut = '#C4BA9E'; t.sec = '#A89C7E'; t.jean = '#6A5E4A'; t.chaus = '#4A3020'; t.acc = '#BDA672'; t.chev = '#A39E96'; t.gar = '#BDB49E'; }
    else if (p.cl80 === 'employee') { A.fem = true; A.haut = 'chemisier80'; A.bas = 'jupe80'; A.coiffe = 'permanente80'; A.objs = ['sac80', 'lunettes80']; A.motif = 0; A.h = 0.94; A.gros = 0.96; A.ven = 0.95; A.epa = 0.95; A.han = 1.04; A.mem = 0.88; t.haut = '#B0605A'; t.sec = '#CDBE9C'; t.jean = '#2F3F52'; t.chaus = '#5E2A2A'; t.chev = '#2A1812'; t.sac = '#5A3422'; t.lun = '#5A4030'; }
    else if (p.cl80 === 'livreur') { A.fem = false; A.haut = 'bleu80'; A.bas = 'pinces80'; A.coiffe = 'visiere80'; A.objs = ['caisse80', 'montre80', 'moustache80']; A.motif = 0; A.h = 1.01; A.gros = 0.98; A.ven = 0.94; A.epa = 1.06; A.han = 0.96; A.mem = 1.02; t.haut = '#5E7C88'; t.sec = '#C9BFA6'; t.jean = '#39424E'; t.chaus = '#3A2A20'; t.acc = '#6E7A3E'; t.sac = '#5A3A1E'; t.gar = '#9A5A34'; t.chev = '#17110F'; }
  }
  return { vehicules: vehicules, look: look, personnes: personnes, tenue: tenue, vitrines: { 1: epicerie } };
})();
