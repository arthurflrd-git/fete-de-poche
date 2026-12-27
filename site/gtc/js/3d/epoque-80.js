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
    var M = o.M, boite = o.boite, tige = o.tige, plaque = o.plaque, rainure = o.rainure, CH = M.CHROME, NO = M.NOIR, BANDE = o.mat(0x1c1c1e, 0, 0, 0.7), TOLE = o.mat(0x8f9196, 0, 0.75, 0.3), CREME = o.mat(0xb9ae92, 0, 0, 0.6);
    /* optiques de l'époque, plus finement dessinées que les cellules communes : bloc scellé rectangulaire, feu à nervures, plaque */
    o.cellules.optique80 = [1930, 1780, 116, 92]; o.cellules.feu80 = [1930, 1874, 116, 64]; o.cellules.plaque80 = [1930, 1940, 116, 34];
    o.dessinCel('optique80', function (w, h) {
      var g = o.g, d = g.createLinearGradient(0, 0, 0, h), i; d.addColorStop(0, '#e4ebf0'); d.addColorStop(0.4, '#98a3ac'); d.addColorStop(0.62, '#59626b'); d.addColorStop(1, '#a49c8c'); g.fillStyle = d; g.fillRect(0, 0, w, h);
      d = g.createRadialGradient(w / 2, h * 0.52, 3, w / 2, h * 0.52, w * 0.46); d.addColorStop(0, '#fffaf0'); d.addColorStop(0.14, '#efe6d0'); d.addColorStop(0.22, 'rgba(84,92,100,.75)'); d.addColorStop(0.55, 'rgba(206,214,220,.5)'); d.addColorStop(1, 'rgba(60,66,74,.35)'); g.fillStyle = d; g.fillRect(0, 0, w, h);
      for (i = 0; i < 15; i++) { g.fillStyle = 'rgba(28,34,42,.3)'; g.fillRect(5 + i * 7.4, 5, 1.3, h - 10); g.fillStyle = 'rgba(255,255,255,.24)'; g.fillRect(6.6 + i * 7.4, 5, 1.1, h - 10); } for (i = 1; i < 4; i++) { g.fillStyle = 'rgba(28,34,42,.2)'; g.fillRect(4, i * h / 4, w - 8, 1.2); }
      g.fillStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.moveTo(8, 8); g.lineTo(w * 0.52, 8); g.lineTo(w * 0.3, h * 0.4); g.lineTo(8, h * 0.4); g.fill(); g.lineWidth = 5; g.strokeStyle = '#22262b'; g.strokeRect(1, 1, w - 2, h - 2);
    });
    o.dessinCel('feu80', function (w, h) {
      var g = o.g, d = g.createLinearGradient(0, 0, 0, h), i, j; d.addColorStop(0, '#d63a34'); d.addColorStop(0.35, '#a81f22'); d.addColorStop(1, '#5c0c10'); g.fillStyle = d; g.fillRect(0, 0, w, h); d = g.createRadialGradient(w * 0.5, h * 0.55, 2, w * 0.5, h * 0.55, h * 0.75); d.addColorStop(0, 'rgba(255,170,140,.85)'); d.addColorStop(1, 'rgba(255,80,60,0)'); g.fillStyle = d; g.fillRect(0, 0, w, h);
      for (j = 0; j < 7; j++) { g.fillStyle = 'rgba(36,0,2,.5)'; g.fillRect(0, j * h / 7, w, 2.6); g.fillStyle = 'rgba(255,184,168,.3)'; g.fillRect(0, j * h / 7 + 2.8, w, 1.4); } for (i = 0; i < 24; i++) { g.fillStyle = 'rgba(36,0,2,.16)'; g.fillRect(i * w / 24, 0, 1, h); } g.lineWidth = 3; g.strokeStyle = '#260305'; g.strokeRect(1, 1, w - 2, h - 2);
    });
    o.dessinCel('plaque80', function (w, h) { // plaque emboutie imaginaire
      var g = o.g; g.fillStyle = '#c4b893'; g.fillRect(0, 0, w, h); g.fillStyle = '#a8542a'; g.fillRect(0, 0, w, 7); g.font = '700 6px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e6dcc0'; g.fillText('SAN AURELIO', w / 2, 4); g.font = '700 23px Georgia, serif'; g.fillStyle = 'rgba(255,248,226,.7)'; g.fillText('418 LBR', w / 2 - 0.8, 20.2, w - 12); g.fillStyle = '#27344c'; g.fillText('418 LBR', w / 2, 21, w - 12); g.fillStyle = 'rgba(60,44,30,.18)'; g.fillRect(0, h - 7, w, 7); g.lineWidth = 2; g.strokeStyle = '#6d6650'; g.strokeRect(1, 1, w - 2, h - 2);
    });
    var fiche = {
      H: 14.9, hF: 10.4, ra: 3.3, lw: 2.15, ax: [13.2, -12.4], jeu: 0.5, galbe: 0.24, pli: 0.66, bow: 0.8, bowr: 0.55, arete: 1.15, lisse: true, cab: [-13.2, 8.2], fond: 2.6, jante: 'enjoliveur80', nue: true, imm: 'SA-418-LB',
      nez: [[2.6, -0.7], [4.4, 0], [6.6, 0.05], [8.6, -0.1], [9.8, -0.75]], cul: [[2.6, -0.7], [4.4, 0], [7, 0.1], [9.2, -0.15], [10.4, -0.75]],
      cles: [[-21, 3.4, 9.35, 9.85, 9.0, 9.75, 9.0], [-20.2, 3.1, 9.7, 10.25, 9.4, 10.2, 9.5], [-17, 2.85, 9.9, 10.5, 9.5, 10.4, 9.75], [-13, 2.7, 9.98, 10.6, 9.5, 10.45, 9.85], [-4, 2.65, 9.95, 10.5, 9.45, 10.45, 9.9], [4, 2.65, 9.8, 10.4, 9.45, 10.45, 9.9], [10, 2.7, 9.55, 10.25, 9.45, 10.42, 9.8], [15, 2.85, 9.2, 9.95, 9.4, 10.3, 9.6], [19, 3.05, 8.78, 9.4, 9.2, 10.05, 9.3], [20.4, 3.2, 8.55, 9.05, 9.0, 9.85, 9.1], [21, 3.4, 8.3, 8.7, 8.8, 9.6, 8.8]],
      phare: [21, 6.9, 7.6], feu: [-21, 7.6, 7.9],
      habiter: { A: [9.3, 9.85], B: [3.1, 14.45], C: [-8.2, 14.4], D: [-13.7, 10.25], wT: 7.55, toit: 0.24, crown: 0.62, gb: 0.2, bowA: 1.1, bowD: 0.8, rB: 0.06, rC: 0.06, arete: 0.26, galbe: 0.28, jonc: 'CHROME', montants: [[0, 0, 'P'], [7.0, 2.7, 'V'], [-1.55, -1.85, 'NOIRMAT'], [-2.45, -2.6, 'V'], [-10.4, -8.5, 'P']] },
      plus: function (F, C, s, H) {
        var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), ds = C.surf('dessus'), i;
        function jour(P) { for (var k = 0; k < P.length - 1; k++) rainure(F, ct, P[k][0], P[k][1], P[k + 1][0], P[k + 1][1], 0.12, 1); }
        /* côté : jours de portes en creux, ligne d'épaule embouti, baguette de protection, poignées à palette et serrures */
        jour([[7.5, 9.55], [7.7, 6.8], [7.1, 3.6]]); jour([[-2, 9.75], [-2, 3.6]]); jour([[-10.9, 9.7], [-9.3, 7.4], [-8.3, 6.6]]); jour([[7.1, 3.6], [-2, 3.6]]); jour([[-2, 3.6], [-7.5, 3.6]]); rainure(F, ct, -19.6, 8.72, 19, 8.02, 0.34, -0.6);
        [[-19.6, -16.7], [-8.1, -2.15], [-1.85, 7.5], [17.5, 19.7]].forEach(function (b) { var n = Math.max(1, Math.round((b[1] - b[0]) / 2.4)); plaque(F, ct, [[b[0], 5.55], [b[1], 5.55], [b[1], 6.2], [b[0], 6.2]], n, 1, 0.2, BANDE); plaque(F, ct, [[b[0], 6.2], [b[1], 6.2], [b[1], 6.42], [b[0], 6.42]], n, 1, 0.23, CH); plaque(F, ct, [[b[0], 2.95], [b[1], 2.95], [b[1], 3.25], [b[0], 3.25]], n, 1, 0.1, CH); });
        s.ax.forEach(function (a) { for (i = 0; i < 14; i++) { var t0 = 0.1 + i / 14 * (PI - 0.2), t1 = 0.1 + (i + 1) / 14 * (PI - 0.2), r = s.ra + 0.52, e = 0.2; plaque(F, ct, [[a - Math.cos(t0) * r, s.ra + Math.sin(t0) * r], [a - Math.cos(t1) * r, s.ra + Math.sin(t1) * r], [a - Math.cos(t1) * (r + e), s.ra + Math.sin(t1) * (r + e)], [a - Math.cos(t0) * (r + e), s.ra + Math.sin(t0) * (r + e)]], 1, 1, 0.16, CH); } }); // joncs de passage de roue
        [-1.3, -8.4].forEach(function (x) { plaque(F, ct, [[x, 7.5], [x + 2.5, 7.45], [x + 2.5, 8.05], [x, 8.1]], 2, 1, 0.09, NO); plaque(F, ct, [[x + 0.08, 7.62], [x + 2.42, 7.57], [x + 2.42, 7.98], [x + 0.08, 8.03]], 3, 3, 0.16, M.ALU, null, 0.2); o.disque(F, ct, x + 0.3, 7.2, 0.15, 8, 0.16, CH, null, 0.04); });
        plaque(F, ct, [[17.9, 6.95], [19.6, 6.9], [19.6, 7.65], [17.9, 7.7]], 2, 1, 0.12, CH); plaque(F, ct, [[18.05, 7.05], [19.45, 7.0], [19.45, 7.55], [18.05, 7.6]], 2, 1, 0.2, M.ORANGE); plaque(F, ct, [[-20.3, 6.95], [-18.9, 6.95], [-18.9, 8.0], [-20.3, 8.0]], 2, 1, 0.12, CH); plaque(F, ct, [[-20.15, 7.07], [-19.05, 7.07], [-19.05, 7.88], [-20.15, 7.88]], 2, 1, 0.2, M.FEU, 'feu80');
        /* trappe à essence, côté droit et gauche : petit jour carré */
        jour([[-17, 8.35], [-15.3, 8.35], [-15.3, 6.95], [-17, 6.95], [-17, 8.35]]);
        /* face avant : blocs scellés jumelés en retrait dans un cadre chromé, clignotants sous le pare-chocs */
        plaque(F, av, [[4.95, 5.85], [9.35, 5.85], [9.35, 8.2], [4.95, 8.2]], 3, 1, 0.2, CH); plaque(F, av, [[5.12, 6.0], [9.18, 6.0], [9.18, 8.05], [5.12, 8.05]], 3, 1, 0.215, NO); plaque(F, av, [[5.22, 6.1], [7.1, 6.1], [7.1, 7.95], [5.22, 7.95]], 3, 3, 0.225, M.PHARE, 'optique80', 0.16); plaque(F, av, [[7.24, 6.1], [9.08, 6.1], [9.08, 7.95], [7.24, 7.95]], 3, 3, 0.225, M.PHARE, 'optique80', 0.16); plaque(F, av, [[6.0, 3.1], [8.6, 3.1], [8.6, 3.75], [6.0, 3.75]], 1, 1, 0.3, M.ORANGE);
        /* face arrière : larges feux à nervures cerclés de chrome */
        plaque(F, ar, [[4.5, 6.2], [9.1, 6.2], [9.1, 8.6], [4.5, 8.6]], 3, 1, 0.12, CH); plaque(F, ar, [[6.15, 6.38], [8.95, 6.38], [8.95, 8.42], [6.15, 8.42]], 3, 2, 0.16, M.FEU, 'feu80', 0.12); plaque(F, ar, [[4.66, 6.38], [6.05, 6.38], [6.05, 7.3], [4.66, 7.3]], 1, 1, 0.2, M.RECUL, 'optique80'); plaque(F, ar, [[4.66, 7.4], [6.05, 7.4], [6.05, 8.42], [4.66, 8.42]], 1, 1, 0.2, M.ORANGE);
        /* rétroviseur chromé à pied */
        tige(F, [7.0, 9.6, 9.5], [7.0, 10.4, 10.3], 0.17, 0.12, 6, CH); o.oeuf(F, 7.1, 10.85, 10.75, 0.42, 0.62, 0.95, 5, 10, CH); boite(F, 6.78, 10.85, 10.75, 0.1, 0.94, 1.5, M.LAQUE, 0.1);
        F.double(q);
        /* calandre droite à lames verticales dans un cadre bombé, emblème imaginaire (losange) */
        boite(F, 21.0, 7.05, 0, 0.6, 2.9, 9.4, CH, 0.2); boite(F, 21.27, 7.0, 0, 0.16, 2.35, 8.8, NO, 0.03); for (i = -10; i <= 10; i++) boite(F, 21.36, 7.0, i * 0.41, 0.2, 2.3, 0.1, CH, 0.03); boite(F, 21.42, 7.0, 0, 0.16, 0.12, 8.8, CH, 0.03); tige(F, [20.35, 8.75, 0], [20.3, 9.5, 0], 0.1, 0.05, 6, CH, true);
        /* capot : arête centrale et deux plis ; jours de capot et de malle */
        rainure(F, ds, 9.9, 0, 19.9, 0, 0.42, -0.5); [-1, 1].forEach(function (k) { rainure(F, ds, 9.9, 4.1 * k, 20, 3.7 * k, 0.4, -0.45); rainure(F, ds, 9.9, 8.3 * k, 20.1, 7.75 * k, 0.12, 1); rainure(F, ds, -20.3, 7.75 * k, -14.2, 7.95 * k, 0.12, 1); }); rainure(F, ds, -20.3, -7.75, -20.3, 7.75, 0.11, 1);
        for (i = -4; i <= 4; i++) if (i) plaque(F, ds, [[9.35, i * 1.5 - 0.6], [9.75, i * 1.5 - 0.6], [9.75, i * 1.5 + 0.6], [9.35, i * 1.5 + 0.6]], 1, 1, 0.08, NO); // prises d'air au pied du pare-brise
        /* pare-chocs : lame chromée galbée, butée de caoutchouc, retours sur les ailes */
        [[21.65, 1], [-21.6, -1]].forEach(function (p) {
          [[4.05, 0.55, 0.9], [4.75, 0.95, 1.15], [5.4, 0.5, 0.95]].forEach(function (b) { boite(F, p[0] - p[1] * 0.1, b[0], 0, b[2] * 1.1, b[1], 20.4, CH, 0.24); }); boite(F, p[0] + p[1] * 0.56, 4.75, 0, 0.26, 0.55, 20, BANDE, 0.1);
          [-1, 1].forEach(function (k) { boite(F, p[0] - p[1] * 1.5, 4.72, k * 10.12, 2.9, 1.65, 0.55, CH, 0.24); boite(F, p[0] - p[1] * 1.5, 4.75, k * 10.42, 2.6, 0.5, 0.16, BANDE, 0.06); boite(F, p[0] + p[1] * 0.62, 4.7, k * 4.6, 0.5, 1.95, 0.8, BANDE, 0.16); }); boite(F, p[0] - p[1] * 0.8, 3.3, 0, 0.8, 0.9, 18, NO, 0.1);
        });
        /* plaques embouties, éclairage de plaque, serrure de malle */
        function plq(x, y, sg) { var b = F.p.length / 3, w = 2.5, uv = [0, 0]; [[-w, -0.72, 0, 0], [w, -0.72, 1, 0], [w, 0.72, 1, 1], [-w, 0.72, 0, 1]].forEach(function (c) { o.uvCel('plaque80', c[2], c[3], uv); F.s(x, y + c[1], -c[0] * sg, sg, 0, 0, uv[0], uv[1], CREME); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3); boite(F, x - sg * 0.1, y, 0, 0.12, 1.6, 5.2, CH, 0.03); }
        plq(22.42, 3.25, 1); plq(-21.32, 7.4, -1); boite(F, -21.3, 8.35, 0, 0.3, 0.2, 2.4, CH, 0.06); o.disque(F, ar, 0, 8.85, 0.18, 8, 0.1, CH, null, 0.05);
        o.echap(F, -20.8, 2.6, 6.6, 0.4, true); o.essuie(F, H, -0.66); o.essuie(F, H, -0.04); tige(F, [16.4, 9.3, 8.4], [15.2, 18.6, 8.7], 0.07, 0.03, 4, CH); // antenne télescopique
      }
    };
    o.looks.ministre8 = { base: 'berline', fiche: fiche, cap: 26, plus: function () {} };
    o.jantes.enjoliveur80 = function () { // pneu à flanc rond, fin liseré blanc sali, enjoliveur embouti à fentes, moyeu chromé
      var F = new o.Forme(), k, N = 24, pn = [[0.655, 0.42], [0.7, 0.49], [0.8, 0.515], [0.9, 0.49], [0.968, 0.42], [1, 0.32], [1, -0.32], [0.95, -0.46], [0.66, -0.48]];
      o.surface(F, function (a, t, p) { var i = Math.min(7, Math.floor(t)), f = t - i, r = pn[i][0] + (pn[i + 1][0] - pn[i][0]) * f; p.x = Math.cos(a) * r; p.y = Math.sin(a) * r; p.z = pn[i][1] + (pn[i + 1][1] - pn[i][1]) * f; }, o.suite(0, 2 * PI, N), [0, 1, 2, 3, 4, 5, 6, 7, 8], function (a) { return [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0]; }, M.GOMME);
      function an(r0, z0, r1, z1, m, n) { o.surface(F, function (a, t, p) { var r = r0 + (r1 - r0) * t; p.x = Math.cos(a) * r; p.y = Math.sin(a) * r; p.z = z0 + (z1 - z0) * t; }, o.suite(0, 2 * PI, n || N), [0, 1], [0, 0, -3], m); }
      an(0.745, 0.506, 0.722, 0.501, CREME); an(0.665, 0.43, 0.64, 0.475, CH); an(0.64, 0.475, 0.605, 0.44, CH); an(0.605, 0.44, 0.56, 0.36, TOLE); an(0.56, 0.36, 0.33, 0.43, TOLE); an(0.33, 0.43, 0.27, 0.4, TOLE); an(0.27, 0.4, 0.235, 0.46, CH); o.surface(F, function (a, t, p) { var r = 0.235 * Math.cos(t); p.x = Math.cos(a) * r; p.y = Math.sin(a) * r; p.z = 0.46 + 0.1 * Math.sin(t); }, o.suite(0, 2 * PI, 18), [0, 0.5, 1, 1.5], [0, 0, 0.3], CH); an(0.95, -0.46, 0.02, -0.46, M.DESSOUS, 12);
      for (k = 0; k < 20; k++) { // fentes embouties : fond sombre et lèvre claire
        var a = k / 20 * 2 * PI, c = Math.cos(a), s = Math.sin(a), b = F.p.length / 3; [[0.365, -0.022], [0.535, -0.036], [0.535, 0.036], [0.365, 0.022]].forEach(function (p) { F.s(c * p[0] - s * p[1], s * p[0] + c * p[1], 0.43 - (p[0] - 0.33) * 0.304 + 0.008, 0, 0, 1, 0.9995, 0.0005, BANDE); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3);
        b = F.p.length / 3; [[0.365, 0.022], [0.535, 0.036], [0.54, 0.054], [0.36, 0.036]].forEach(function (p) { F.s(c * p[0] - s * p[1], s * p[0] + c * p[1], 0.43 - (p[0] - 0.33) * 0.304 + 0.012, s * 0.7, -c * 0.7, 0.7, 0.9995, 0.0005, TOLE); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3);
      } return F;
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
