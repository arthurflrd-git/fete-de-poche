/* Grand Thune City 3D — modèles de véhicules ajoutés au jeu (formes et noms inventés, aucune marque ni modèle réel).
 * Coupé, supercar, pick-up (remorque et jet-ski), 4x4, cabriolet ancien, voiture à sustentation, vélo et jet-ski.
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

  function ajouter(o) {
    var M = o.M, mat = o.mat, boite = o.boite, tige = o.tige, tuyau = o.tuyau, plaque = o.plaque, disque = o.disque, surface = o.surface, suite = o.suite, fiches = o.fiches, CH = M.CHROME, NO = M.NOIR, LQ = M.LAQUE, PE = M.PEINT;
    var OMBRE = mat(0x0b0c0e, 0, 0, 0.8), BLANC = mat(0xc9ccd0, 0, 0.1, 0.24), CUIR = mat(0x7a4a2a, 0, 0, 0.6), CREME = mat(0xc8bd9e, 0, 0.1, 0.3), NEON = mat(0x35e6d2, 0, 0, 0.4, 7), ROSE = mat(0xff3d8b, 0, 0, 0.4, 7);
    function rien() {}
    /* Pièces communes à ces modèles : bas de caisse noir, optiques en plaques posées sur la tôle. */
    function seuils(F, C, x0, x1) { var ct = C.surf('cote'), q = F.marque(); plaque(F, ct, [[x0, 2.5], [x1, 2.5], [x1, 3.9], [x0, 3.9]], 10, 1, 0.18, OMBRE); F.double(q); }
    function optique(F, S, q, cel, M2, b) { plaque(F, S, q, 9, 5, 0.2, LQ); var c = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; plaque(F, S, q.map(function (p) { return [c[0] + (p[0] - c[0]) * 0.9, c[1] + (p[1] - c[1]) * 0.82]; }), 9, 5, 0.42, M2, cel, b == null ? 0.18 : b); }
    function portes(F, C, xs, y0, y1) { var ct = C.surf('cote'); xs.forEach(function (x) { o.rainure(F, ct, x, y0, x, y1, 0.14, 1); }); o.rainure(F, ct, xs[0], y0, xs[xs.length - 1], y0, 0.14, 1); }

    /* ---------- coupé sportif : long capot, pavillon fuyant, arrière haut ---------- */
    fiches.coupe = { H: 13.2, hF: 10, ra: 3.55, lw: 2.8, jeu: 0.55, ax: [13.4, -12.6], galbe: 0.62, pli: 0.56, bow: 2.2, bowr: 1.3, arete: 1.5, cab: [-16, 7], fond: 2.2, jante: 0, nue: true, lisse: true,
      nez: [[1.8, -0.2], [3.2, 0.1], [5, -0.4], [7.4, -1.6]], cul: [[2, -0.4], [4.4, 0.3], [7, 0.2], [10.4, -0.6]],
      cles: [[-21, 3.6, 9.6, 10, 8.8, 9.6, 8.6], [-19.4, 3, 10.1, 10.6, 9.6, 10.4, 9.3], [-13, 2.3, 10.2, 10.7, 10, 10.9, 9.5], [-4, 2.1, 9.2, 9.8, 9.8, 10.5, 9.5], [6, 2.1, 8.6, 9.6, 9.8, 10.5, 9.3], [13.4, 2.2, 8.5, 9.3, 10, 10.8, 9.1], [18, 2.3, 7, 7.6, 9.6, 10.3, 8], [20.2, 2.4, 5.6, 6.1, 8.8, 9.5, 6.8], [21, 2.8, 4.9, 5.3, 8, 8.7, 6.2]],
      phare: [20.2, 5.4, 7], feu: [-21, 8.6, 6.6], peindre: rien,
      habiter: { A: [8.2, 9.2], B: [1.2, 12.9], C: [-6.4, 12.8], D: [-17.4, 10.3], wT: 7, gb: 0.45, crown: 0.9, bowA: 2.4, galbe: 0.5, matMontant: 'LAQUE', montants: [[0, 0, 'LAQUE'], [5.2, 0.2, 'V'], [-5.6, -5.2, 'LAQUE'], [-6.6, -6, 'V'], [-10.6, -7.4, 'P']] },
      plus: function (F, C, s, H) {
        var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), ds = C.surf('dessus');
        optique(F, av, [[8.8, 5], [4.8, 4.6], [4.8, 5.6], [8.4, 6.2]], 'phareLed', M.PHARE);
        optique(F, ar, [[3.4, 7.8], [9, 7.6], [8.8, 9], [3.4, 8.8]], 'feuLed', M.FEU, 0.1); plaque(F, ar, [[4.6, 4.6], [6.6, 4.6], [6.6, 5.2], [4.6, 5.2]], 1, 1, 0.14, M.RECUL);
        portes(F, C, [5.4, -5.6], 3.4, 8.6); o.poignee(F, ct, -4.4, 7.6, PE);
        o.rainure(F, ds, 9, 6.6, 19.4, 5.2, 0.14, 1); o.rainure(F, ct, -18, 7.9, 16, 6.4, 0.34, -0.7); F.double(q);
        plaque(F, av, [[5, 2.6], [-5, 2.6], [-4.6, 4.3], [4.6, 4.3]], 8, 2, 0.14, NO, 'nid');
        plaque(F, ar, [[-3.4, 8], [3.4, 8], [3.4, 8.7], [-3.4, 8.7]], 3, 1, 0.14, M.FEU, 'feuLed');
        plaque(F, ar, [[5.4, 2.8], [-5.4, 2.8], [-5.4, 4.6], [5.4, 4.6]], 6, 1, 0.12, OMBRE);
        seuils(F, C, -8.6, 9.4);
        surface(F, function (u, v, p) { p.x = -18.2 - u * 2.8 + v * v * 0.6; p.z = v * 8.9; p.y = 10.5 + u * u * 0.9; }, suite(0, 1, 3), suite(-1, 1, 8), [-19, 0, 0], PE); surface(F, function (u, v, p) { p.x = -21 - u * 0.1 + v * v * 0.6; p.z = v * 8.9; p.y = 11.4 - u * 1.6; }, [0, 1], suite(-1, 1, 8), [0, 10, 0], PE); // becquet
        o.retro(F, 4.8, 10, 9.6, PE, 0.9); o.echap(F, -20.6, 3.4, 6, 0.7); o.essuie(F, H, -0.55); o.essuie(F, H, 0.05);
      } };

    /* ---------- supercar : coin très bas, habitacle avancé, prises d'air ---------- */
    fiches.supercar = { H: 11.4, hF: 9, ra: 3.6, lw: 3.4, jeu: 0.55, ax: [13.6, -13], galbe: 0.8, pli: 0.5, bow: 2.6, bowr: 0.8, arete: 1.1, cab: [-10, 11.6], fond: 1.6, jante: 0, nue: true, lisse: true,
      nez: [[1.2, 0.8], [2.2, 0.1], [4, -1.2]], cul: [[2, -0.3], [4, 0.5], [6.4, -0.2], [9.6, 0.2]],
      cles: [[-22, 3.4, 9, 9.3, 10, 10.6, 9.8], [-20, 2.6, 9.5, 9.8, 10.8, 11.5, 10.4], [-13, 1.7, 10, 9.6, 11, 11.8, 10.6], [-6, 1.5, 8.2, 8.6, 10, 10.6, 9.6], [4, 1.4, 7, 7.4, 10, 10.6, 9.4], [13.6, 1.4, 9.5, 7.2, 10.8, 11.5, 9.6], [18.6, 1.3, 6.6, 5.4, 10.2, 11, 8.4], [21, 1.3, 3.5, 3.5, 9.4, 10, 7.4], [22, 1.6, 2.7, 2.9, 8.6, 9.2, 6.6]],
      phare: [18.4, 5, 7.6], feu: [-22, 8, 7.4], peindre: rien,
      habiter: { A: [13, 6.8], B: [3.4, 10.9], C: [-3, 11], D: [-9.6, 9.6], wT: 6.4, gb: 0.55, crown: 0.95, bowA: 3.4, galbe: 0.6, matToit: 'LAQUE', matMontant: 'LAQUE', vD: 'LAQUE', montants: [[0, 0, 'LAQUE'], [8, 2.6, 'V'], [-3.4, -3, 'P']] },
      plus: function (F, C, s, H) {
        var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), ds = C.surf('dessus'), i;
        optique(F, ds, [[19.6, 8.2], [14.6, 9.6], [14, 8], [19.2, 6.6]], 'phareLed', M.PHARE, 0.08);
        optique(F, ar, [[3, 7.6], [9.4, 7], [9.4, 8.4], [3, 8.2]], 'feuLed', M.FEU, 0.06);
        plaque(F, ct, [[-4.4, 4.4], [-10, 5.2], [-10, 8.6], [-3, 6.8]], 6, 3, 0.16, OMBRE); plaque(F, ct, [[-5, 4.6], [-9.4, 5.6], [-9.4, 5.9], [-5, 4.95]], 4, 1, 0.24, CH); // ouïe latérale
        portes(F, C, [8.6, -3.4], 2.8, 6.8); o.rainure(F, ds, 6, 5.2, 19.6, 2.6, 0.3, -0.6);
        plaque(F, av, [[9, 1.9], [4.6, 2], [5.6, 3.6], [8.4, 3.2]], 3, 2, 0.16, NO, 'nid');
        for (i = 0; i < 4; i++) boite(F, -20.6, 3.2, 1 + i * 2.3, 3.6, 2, 0.24, OMBRE, 0.05); // diffuseur
        for (i = 0; i < 5; i++) boite(F, -11.6 - i * 1.7, 10.35 - i * 0.12, 2.4, 0.9, 0.22, 4.4, OMBRE, 0.05); // lames du capot moteur
        F.double(q);
        plaque(F, av, [[4, 1.8], [-4, 1.8], [-4, 2.6], [4, 2.6]], 6, 1, 0.14, NO, 'lames'); plaque(F, ar, [[6, 4], [-6, 4], [-6.6, 6.4], [6.6, 6.4]], 8, 2, 0.14, NO, 'nid');
        boite(F, 21.6, 1.35, 0, 2.6, 0.35, 19, LQ, 0.1); seuils(F, C, -8, 8.6);
        q = F.marque(); tige(F, [-21.6, 5, 2], [-22.5, 5, 2], 0.95, 1, 12, CH); tige(F, [-22.3, 5, 2], [-22.52, 5, 2], 0.78, 0.78, 12, M.DESSOUS, true); boite(F, -18.8, 10.8, 6.2, 2, 2.4, 0.4, LQ, 0.1); F.double(q);
        surface(F, function (u, v, p) { var a = u * 2 * PI; p.x = -19.8 + cos(a) * 2 + v * v * 0.8; p.y = 12.2 + sin(a) * 0.24 - cos(a) * 0.2; p.z = v * 11; }, suite(0, 1, 6), suite(-1, 1, 8), function (u, v) { return [-19.8, 12.2, v * 11]; }, PE); // aileron
        q = F.marque(); boite(F, -19.6, 12.1, 11.1, 4, 2, 0.3, LQ, 0.08); F.double(q);
        o.retro(F, 8, 8.4, 9.6, PE, 0.85); o.essuie(F, H, -0.4);
      } };

    /* ---------- pick-up : cabine haute, benne ouverte ---------- */
    fiches.pickup = { H: 19, hF: 12, ra: 4.15, lw: 3.1, jeu: 0.6, ax: [15.6, -14.6], galbe: 0.5, pli: 0.6, bow: 1.2, bowr: 0.3, arete: 0.8, cab: [-6, 9.4], fond: 3.4, jante: 3, nue: true, lisse: true, benne: -7.6,
      nez: [[3, -0.8], [5, 0.1], [8, 0], [10.8, -0.7]], cul: [[3, -0.3], [6, 0.1], [11, 0]],
      cles: [[-25, 4.6, 11.2, 11.4, 10.2, 10.9, 10.6], [-23.6, 4, 11.3, 11.5, 10.8, 11.4, 10.9], [-8, 3.2, 11.3, 11.5, 10.9, 11.5, 11], [4, 3.1, 11, 11.6, 10.9, 11.5, 10.9], [15.6, 3.2, 10.8, 11.8, 10.9, 11.4, 10.4], [21.6, 3.4, 10, 11, 10.4, 11, 9.8], [24, 3.6, 9, 9.8, 9.8, 10.4, 8.9], [25, 4, 8.6, 9.2, 9.3, 9.9, 8.6]],
      phare: [24.4, 8, 7.8], feu: [-25, 9, 10], peindre: rien,
      habiter: { A: [11, 11.2], B: [6.6, 17.4], C: [-5, 17.5], D: [-6.6, 11.4], wT: 8.7, gb: 0.15, crown: 0.7, rB: 0.05, rC: 0.04, bowA: 1.4, bowD: 0.2, galbe: 0.25, montants: [[0, 0, 'P'], [9.6, 6.2, 'V'], [1.2, 1, 'N'], [0.2, 0, 'V'], [-4.6, -4.4, 'P']] },
      plus: function (F, C, s, H) {
        var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), i;
        optique(F, av, [[9.4, 7.2], [5.6, 7.2], [5.6, 9], [9, 9]], 'phareDuo', M.PHARE);
        optique(F, ar, [[8.6, 7], [10.2, 7], [10.2, 10.6], [8.6, 10.6]], 'feuCarre', M.FEU, 0.1);
        portes(F, C, [9.6, 0.6, -6], 4.2, 11); o.poignee(F, ct, 2.2, 9.8, NO); o.poignee(F, ct, -4.8, 9.8, NO);
        surface(F, function (a, v, p) { var r = s.ra + 0.75 + v * 1.05; p.x = s.ax[0] - cos(a) * r; p.y = s.ra + sin(a) * r; p.z = C.W2 - 0.45 + sin(v * PI) * 0.55; }, suite(0.15, PI - 0.15, 12), [0, 0.5, 1], [15, 2, 0], OMBRE);
        surface(F, function (a, v, p) { var r = s.ra + 0.75 + v * 1.05; p.x = s.ax[1] - cos(a) * r; p.y = s.ra + sin(a) * r; p.z = C.W2 - 0.45 + sin(v * PI) * 0.55; }, suite(0.15, PI - 0.15, 12), [0, 0.5, 1], [-15, 2, 0], OMBRE); // élargisseurs d'ailes
        boite(F, 0.4, 3.4, 11.3, 20, 0.7, 2.2, M.ACIER, 0.2); // marchepied
        /* benne : parois intérieures, ridelles arrière et avant */
        boite(F, -16.4, 6.6, 0, 17.4, 0.6, 19.6, OMBRE, 0.1); boite(F, -16.4, 9, 9.7, 17.4, 4.6, 0.8, PE, 0.2); boite(F, -16.4, 11.55, 9.9, 17.6, 0.55, 1.5, NO, 0.15);
        F.double(q);
        boite(F, -7.4, 9, 0, 0.7, 4.8, 19.6, PE, 0.2); boite(F, -24.6, 8.8, 0, 0.8, 5.2, 19.4, PE, 0.3); boite(F, -24.6, 11.55, 0, 1.2, 0.55, 19.6, NO, 0.15);
        for (i = -3; i <= 3; i++) boite(F, -16.4, 6.95, i * 2.6, 17, 0.18, 0.9, M.NOIR, 0.05);
        plaque(F, av, [[5, 6.4], [-5, 6.4], [-5.2, 9.6], [5.2, 9.6]], 8, 2, 0.14, NO, 'lames'); plaque(F, av, [[5.4, 9.5], [-5.4, 9.5], [-5.4, 9.95], [5.4, 9.95]], 8, 1, 0.3, CH); disque(F, av, 0, 8, 0.9, 12, 0.3, CH, null, 0.1);
        boite(F, 25.2, 4.8, 0, 1.8, 2, 21.6, NO, 0.5); boite(F, -25.6, 5, 0, 1.4, 1.4, 20.6, CH, 0.3); boite(F, -26.6, 4.2, 0, 1.6, 0.5, 1.2, M.ACIER, 0.1); // pare-chocs et attelage
        o.retro(F, 10, 13.2, 10.6, NO, 1.3); o.echap(F, -24, 3.4, 7.2, 0.7, true); o.essuie(F, H, -0.66); o.essuie(F, H, -0.02);
      } };

    /* ---------- 4x4 : haut, carré adouci, galerie et roue de secours ---------- */
    fiches.toutterrain = { H: 21, hF: 12, ra: 4.3, lw: 3.4, jeu: 0.65, ax: [13.8, -13.2], galbe: 0.7, pli: 0.56, bow: 1.1, bowr: 0.4, arete: 1, cab: [-20.6, 9], fond: 3.8, jante: 3, nue: true, lisse: true,
      nez: [[3.4, -0.9], [6, 0.1], [8.6, 0], [11, -0.8]], cul: [[3.4, -0.2], [8, 0.2], [11.4, -0.1]],
      cles: [[-22, 5, 11.4, 11.6, 10.2, 11, 10.5], [-20.6, 4.4, 11.5, 11.7, 10.9, 11.7, 10.9], [-8, 3.6, 11.3, 11.6, 11, 11.8, 11], [6, 3.6, 11, 11.7, 11, 11.8, 10.9], [14, 3.7, 10.8, 12, 11, 11.7, 10.4], [19.4, 3.9, 10, 11, 10.4, 11.1, 9.6], [21.4, 4.2, 9.2, 10, 9.8, 10.4, 8.9], [22, 4.6, 8.8, 9.4, 9.3, 9.9, 8.6]],
      phare: [21.6, 8.2, 7.4], feu: [-22, 9.4, 10], peindre: rien,
      habiter: { A: [10.4, 11.3], B: [6.2, 18.8], C: [-20, 19], D: [-21.8, 11.6], wT: 9, toit: 0.2, gb: 0.1, rB: 0.05, rC: 0.04, crown: 0.6, galbe: 0.25, bowA: 1.4, bowD: 0.2, montants: [[0, 0, 'P'], [8.8, 5.8, 'V'], [0, 0, 'N'], [-1, -1, 'V'], [-9.4, -9.2, 'N'], [-10.4, -10.2, 'V'], [-18.4, -17.6, 'P']] },
      plus: function (F, C, s, H) {
        var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), k;
        optique(F, av, [[9, 7.4], [5.8, 7.4], [5.8, 9.4], [8.8, 9.4]], 'phareRond', M.PHARE, 0.25);
        optique(F, ar, [[8.8, 7.6], [10.4, 7.6], [10.4, 11], [8.8, 11]], 'feuCarre', M.FEU, 0.1);
        portes(F, C, [8.6, -0.4, -9.8], 4.8, 11); o.poignee(F, ct, 1.4, 9.8, NO); o.poignee(F, ct, -7.8, 9.8, NO);
        for (k = 0; k < 2; k++) (function (ax) { surface(F, function (a, v, p) { var r = s.ra + 0.75 + v * 1.2; p.x = ax - cos(a) * r; p.y = s.ra + sin(a) * r; p.z = C.W2 - 0.4 + sin(v * PI) * 0.6; }, suite(0.1, PI - 0.1, 12), [0, 0.5, 1], [ax, 2, 0], OMBRE); })(s.ax[k]);
        boite(F, 0.3, 3.8, 11.7, 17, 0.8, 2.2, NO, 0.3); tuyau(F, [[6, 21.4, 7.6], [-18, 21.5, 7.6]], 0.3, 6, NO); tuyau(F, [[6, 19.6, 7.6], [6, 21.4, 7.6]], 0.26, 5, NO); tuyau(F, [[-18, 19.8, 7.6], [-18, 21.5, 7.6]], 0.26, 5, NO);
        F.double(q);
        for (k = 0; k < 5; k++) boite(F, 4 - k * 5.4, 21.5, 0, 0.6, 0.3, 15.4, NO, 0.1);
        plaque(F, av, [[4.8, 6.8], [-4.8, 6.8], [-4.8, 9.8], [4.8, 9.8]], 8, 2, 0.14, NO, 'nid'); boite(F, 22.6, 5, 0, 2, 2.4, 21.6, NO, 0.6); o.pareBuffle(F, 23.6, 22, 5, 10, M.ACIER);
        tige(F, [-22.3, 9.8, 0], [-24.6, 9.8, 0], 4.3, 4.3, 18, M.GOMME, M.GOMME); tige(F, [-24.5, 9.8, 0], [-24.9, 9.8, 0], 2.4, 2.2, 14, M.ALU, true); boite(F, -22.6, 4.8, 0, 1.6, 1.6, 21, NO, 0.4);
        o.retro(F, 9, 13.4, 10.8, NO, 1.35); o.echap(F, -21.6, 3.8, 7, 0.6, true); o.essuie(F, H, -0.66); o.essuie(F, H, -0.02);
      } };

    /* ---------- cabriolet ancien : longues ailes rondes, deux tons, chromes ---------- */
    fiches.cabriolet = { H: 11.4, hF: 10, ra: 3.55, lw: 2.3, jeu: 0.55, ax: [14.6, -12.6], galbe: 0.85, pli: 0.5, bow: 2.6, bowr: 2.2, arete: 1.8, cab: [-12.4, 5], fond: 2.4, jante: 2, nue: true, lisse: true,
      nez: [[2, -0.8], [4, 0.2], [6.4, 0.3], [9, -0.9]], cul: [[2, -0.8], [4.6, 0.4], [7, 0], [9.8, -1]],
      cles: [[-23, 3.8, 8, 8.4, 7.8, 8.8, 7.6], [-21.2, 3.1, 9.6, 9.9, 9.4, 10.5, 9.2], [-15, 2.5, 10, 10.2, 10, 11.2, 9.7], [-6, 2.4, 9.2, 9.8, 10, 11, 9.7], [4, 2.4, 9.1, 10, 10, 11, 9.6], [14.6, 2.5, 9.4, 9.9, 10.1, 11.2, 9.4], [19.6, 2.7, 8.8, 8.9, 9.6, 10.6, 8.6], [22, 3.1, 7.4, 7.6, 8.4, 9.4, 7.2], [23, 3.8, 6.4, 6.6, 7.2, 8, 6.2]],
      phare: [22.4, 7, 7.6], feu: [-22.6, 7.6, 7.6], peindre: rien,
      habiter: { ouvert: true, A: [6, 10], B: [3, 13.8], C: [-8, 13.6], D: [-12, 10.2], wT: 8.2, crown: 0.6, bowA: 1.6, montants: [[0, 0, 'P'], [-4, -4, 'V']] },
      plus: function (F, C, s, H) {
        var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), ds = C.surf('dessus'), i;
        disque(F, av, 7.6, 7, 1.75, 18, 0.14, CH); disque(F, av, 7.6, 7, 1.4, 18, 0.26, M.PHARE, 'phareRond', 0.4); disque(F, av, 7.6, 4.6, 0.6, 8, 0.3, M.ORANGE, null, 0.1);
        disque(F, ar, 7.6, 7.6, 1.35, 16, 0.14, CH); disque(F, ar, 7.6, 7.6, 1.05, 16, 0.24, M.FEU, 'feuRond', 0.35);
        for (i = 0; i < 8; i++) plaque(F, ct, [[-20 + i * 5, 6.2], [-15 + i * 5, 6.2], [-15 + i * 5, 6.55], [-20 + i * 5, 6.55]], 2, 1, 0.2, CH); // jonc chromé
        plaque(F, ct, [[-19, 6.55], [19, 6.55], [18, 8], [-18, 8.2]], 30, 4, 0.22, CREME); // deux tons
        portes(F, C, [4.2, -7.4], 3.2, 9); o.poignee(F, ct, -6, 8.4);
        o.rainure(F, ds, 7, 4.6, 21, 3.4, 0.4, -0.6); F.double(q);
        plaque(F, av, [[5.4, 4], [-5.4, 4], [-5.2, 6.2], [5.2, 6.2]], 8, 2, 0.14, CH); plaque(F, av, [[5, 4.3], [-5, 4.3], [-4.8, 5.9], [4.8, 5.9]], 8, 1, 0.24, NO, 'lames'); oeufs();
        function oeufs() { o.oeuf(F, 22.4, 8.4, 0, 1.1, 0.35, 0.5, 5, 8, CH); }
        boite(F, 23.4, 3.6, 0, 1.6, 1.5, 19, CH, 0.6); boite(F, -23.4, 3.8, 0, 1.6, 1.5, 19, CH, 0.6);
        /* couvre-capote replié et appuis-tête bombés */
        surface(F, function (u, v, p) { p.x = -12.6 - u * 3.4; p.z = v * 8.8; p.y = 10 + sin(u * PI) * 0.9 - v * v * v * v * 0.5; }, suite(0, 1, 4), suite(-1, 1, 8), [-14, 0, 0], CUIR);
        o.retro(F, 4.6, 10.8, 10.4, CH, 0.8); o.echap(F, -23, 2.8, 6.6, 0.5); o.essuie(F, H, -0.66); o.essuie(F, H, 0);
      } };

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
