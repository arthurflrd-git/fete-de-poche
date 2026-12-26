/* Costa Lumbre, San Aurelio, vers 1986 : PROTOTYPE GRAPHIQUE d'une seule rue côtière (étape 5). Tout est inventé.
 * Chargée seulement avec ?proto=costa-80 (voir prototype.js) : cette région n'existe pas dans le jeu normal, ni dans les sauvegardes.
 * 3 × 3 blocs : la mer et la plage à l'ouest (bloc 0), le boulevard du front de mer (rue 1), les façades en face (bloc 1, 1), des fonds simples autour.
 * Ici : le plan, les couleurs de l'époque et l'ambiance selon l'heure. Le décor est dans 3d/costa-80.js.
 */
(function () {
  'use strict';
  var R = BetonRegions, K = R.TUILES, T = R.T, P = R.P, NB = 3;
  function quartier(bx) { return bx === 0 ? 'cl80_plage' : 'cl80_comptoir'; }

  /* Les parcelles, en tuiles dans leur bloc : [bloc x, bloc y, x, y, largeur, profondeur, hauteur, nom]. Les quatre premières sont les façades détaillées. */
  /** @type {[number, number, number, number, number, number, number, string][]} */
  var PARCELLES = [
    [1, 1, 3, 10, 4, 3, 52, 'epicerie'], [1, 1, 3, 8, 4, 2, 78, 'laverie'], [1, 1, 3, 6, 4, 2, 80, 'radio'], [1, 1, 3, 3, 4, 3, 112, 'motel'],
    [1, 1, 9, 3, 4, 5, 96, 'fond'], [1, 1, 9, 8, 4, 5, 66, 'fond'],
    [1, 0, 3, 9, 5, 4, 84, 'fond'], [1, 0, 3, 6, 5, 3, 56, 'fond'], [1, 0, 3, 3, 5, 3, 128, 'fond'], [1, 0, 9, 3, 4, 10, 74, 'fond'],
    [1, 2, 3, 3, 5, 4, 62, 'fond'], [1, 2, 3, 7, 5, 3, 94, 'fond'], [1, 2, 3, 10, 5, 3, 58, 'fond'], [1, 2, 9, 3, 4, 10, 82, 'fond'],
    [2, 0, 3, 3, 10, 10, 104, 'fond'], [2, 1, 3, 3, 10, 5, 90, 'fond'], [2, 1, 3, 8, 10, 5, 64, 'fond'], [2, 2, 3, 3, 10, 10, 78, 'fond']
  ];
  function construire(f) {
    var W = f.W, t = new Uint8Array(W * W), dist = new Uint8Array(W * W), blds = [], parking = [], x, y, c;
    for (y = 0; y < W; y++) for (x = 0; x < W; x++) {
      if (x < P) { c = x < 8 ? K.WATER : x < 12 ? K.GRASS : x === 12 ? K.PLAZA : K.WALK; dist[y * W + x] = 1; } // mer, sable, promenade, trottoir
      else { c = x % P < 2 || y % P < 2 ? K.ROAD : K.WALK; }
      t[y * W + x] = c;
    }
    PARCELLES.forEach(function (p) {
      var X = p[0] * P + p[2], Y = p[1] * P + p[3], i, j; for (j = 0; j < p[5]; j++) for (i = 0; i < p[4]; i++) t[(Y + j) * W + X + i] = K.BUILD;
      blds.push({ x: X, y: Y, w: p[4], h: p[5], z: p[6], d: quartier(p[0]), kind: 'tower', roof: '#8d8578', wall: '#b8aa90', cl80: p[7] });
    });
    [[1, 1.24, 1, 3.4], [1, 1.24, 1, 7.6], [1, 1.24, 0, 8]].forEach(function (g, i) { parking.push({ id: 'cl80_pk' + i, x: (g[0] * P + g[1]) * T + 14, y: (g[2] * P + g[3]) * T, a: -Math.PI / 2 }); });
    return { T: T, P: P, NB: NB, W: W, H: W, tiles: t, dist: dist, blds: blds, trees: [], lamps: [], places: [], props: {}, decos: [], parking: parking, spawn: { x: 528, y: 884 }, docks: [] };
  }

  R.ajouter({
    id: 'costa-80', n: 'San Aurelio', NB: NB, ordre: ['cl80_comptoir', 'cl80_plage'], lieux: [], quartier: quartier, construire: construire,
    bassin: function (bx) { return bx === 0; }, carrefour: function (i) { return i > 0; }, // rien ne roule sur la plage
    quartiers: { cl80_comptoir: { n: 'Petit-Comptoir', i: 0, ground: '#6f6a62', mini: '#C08A6A', genre: 'banlieue' }, cl80_plage: { n: 'Front de mer', i: 1, ground: '#b59d74', mini: '#C9B48A', genre: 'banlieue' } },
    epoque: { an: 1986, style: 'annees-80' }, horizon: false, systemes: {}, parties3d: ['costa80'], etiquettes: [['Petit-Comptoir', 1.5, 1.5]],
    /* circulation : une seule silhouette d'époque pour l'instant, la berline de référence (3d/epoque-80.js), dans des teintes passées */
    vehicules: ['berline'], couleurs: ['#7E3A30', '#A68F62', '#5F7480', '#CFC4A8', '#4A5E4C', '#6A4E3A', '#8E9496', '#9A6A48', '#3E4C5E', '#B9A98A'],
    ambiance: {
      etalonnage: 0.42, // part de l'étalonnage réaliste de la norme : moins qu'à Port-Lagune, pour garder les pastels
      /* même format que la table CLES de 3d/ciel.js : air marin doré en fin de journée, nuit bleue réchauffée par les lampes */
      ciel: [
        [0, '0A1330', '16244A', '3A4262', '463F58', '4C5478', '1A2342', '071127', '123048', '9DB2E8', '7E90C4', '66543E', 0.2, 0.82, 1.1, 0],
        [4.7, '0C1436', '1B2857', '3A4870', '4A4A70', '4A5688', '1C254C', '081229', '133B5C', '9DB8FF', '8494C8', '5C4E50', 0.4, 1.0, 1.12, 0],
        [5.7, '2A3C70', '66709E', 'B0989E', 'F5AC84', 'E9B09C', '545A80', '14304A', '2A6474', 'FFB88C', 'A8B0D0', '6A5E5E', 0.16, 1.15, 1.02, 0.5],
        [6.6, '3A72A8', '88B0CC', 'E0CBB4', 'FFCC90', 'FFE4C0', '949CB0', '1C4C6C', '3E9094', 'FFCB94', 'BCCCDC', '84766A', 1.2, 1.12, 0.86, 0.9],
        [8.5, '2F7CBC', '74B4DC', 'C4DEE4', 'F0E8CE', 'FFF9EC', '9FB4C8', '125474', '38A4A4', 'FFE6C0', 'C6D8EA', '928672', 1.6, 1.08, 0.7, 0.7],
        [13, '2270B4', '62A6D8', 'BCDCE6', 'D4E6E6', 'FFFFFF', 'A6BACC', '0E5274', '32ACAC', 'FFF2DC', 'CADCEE', '9A8E7A', 1.75, 1.06, 0.63, 0.55],
        [16.3, '3474AE', '7CB0D0', 'D2D8CE', 'F6DEA8', 'FFF2D4', 'A2ACBC', '144E70', '3CA2A0', 'FFDDA6', 'C8D2E0', '988868', 1.7, 1.02, 0.69, 0.8],
        [17.8, '3F6EA0', '98AEC4', 'E8CBA4', 'FFC873', 'FFE0AC', '9A94A8', '1E5070', '4A9494', 'FFBE74', 'C4C6D4', '947C62', 1.85, 1.0, 0.77, 1.0],
        [18.8, '34508C', '9A84A4', 'EEA688', 'FF9C48', 'FFB880', '7C6890', '2A4468', '587C88', 'FF9A54', 'C0B0C8', '886C5C', 1.6, 1.14, 0.9, 1.15],
        [19.5, '263474', '7C5C8C', 'D08080', 'FF7446', 'FF9474', '544878', '232F5A', '4B587C', 'FF824C', 'AC9CC4', '745E5C', 0.7, 1.18, 0.98, 1.1],
        [20.2, '16224E', '40406E', '845E78', 'C86658', '94647C', '2C2F58', '12203E', '2A4060', 'C09098', '9498BC', '685650', 0.05, 1.12, 1.06, 0.4],
        [21.1, '0B1634', '1A2A4E', '424864', '5A4A58', '50587C', '1D2748', '081428', '143850', '9DB2E8', '8092C2', '66543E', 0.2, 0.84, 1.1, 0],
        [24, '0A1330', '16244A', '3A4262', '463F58', '4C5478', '1A2342', '071127', '123048', '9DB2E8', '7E90C4', '66543E', 0.2, 0.82, 1.1, 0]
      ]
    }
  });

  /* Mise en place de l'essai : le joueur sur la promenade, trois passants fixes d'âges et de métiers différents devant les commerces. */
  if (typeof GTCProto !== 'undefined' && GTCProto) GTCProto.entree = function (g) {
    [['retraite', 532, 803, 'parle', 1.95, '#C4BA9E', '#B98560'], ['employee', 533, 811.5, 'ecoute', -2.25, '#B0605A', '#8A5638'], ['livreur', 527, 824, 'caisse', 2.75, '#5E7C88', '#5E3B28']].forEach(function (p) {
      BetonVille.makePed(g, 'civ', p[1], p[2], { mode: 'pose', keep: true, ami: true, cl80: p[0], geste: p[3], a: p[4], vx: 0, vy: 0, col: p[5], skin: p[6] });
    });
    g.player.x = 500; g.player.y = 884; g.player.a = -Math.PI / 2;
  };
})();
