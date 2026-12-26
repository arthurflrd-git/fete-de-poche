/* Région de banc d'essai, réservée aux tests (jamais chargée par le site) : elle prouve qu'une région s'ajoute sans toucher au moteur.
 * « Port-Témoin » : 5 × 5 blocs (Port-Lagune en a 8 × 8), un bassin, ses propres lieux, quartiers, goûts, missions et accès. */
(function () {
  'use strict';
  var R = BetonRegions, K = R.TUILES, T = R.T, P = R.P, NB = 5;
  var LIEUX = [
    { id: 'te_pl', type: 'planque', name: 'Planque témoin', b: [1, 1], s: 0 }, { id: 'te_us', type: 'usine', name: 'Usine témoin', b: [3, 1], s: 0 },
    { id: 'te_ho', type: 'hopital', name: 'Clinique témoin', b: [2, 3], s: 0 }, { id: 'te_po', type: 'police', name: 'Poste témoin', b: [1, 3], s: 0 }, { id: 'te_sh', type: 'shop', name: 'Kiosque témoin', b: [3, 3], s: 0 }
  ];
  function quartier(bx, by) { return bx === 4 && by === 4 ? 'te_quai' : by < 2 ? 'te_haut' : 'te_bas'; }
  function construire(f) {
    var W = f.W, t = new Uint8Array(W * W), dist = new Uint8Array(W * W), blds = [], places = [], props = {}, parking = [], x, y, bx, by;
    for (y = 0; y < W; y++) for (x = 0; x < W; x++) { t[y * W + x] = x % P < 2 || y % P < 2 ? K.ROAD : K.WALK; dist[y * W + x] = f.quartiers[quartier(Math.min(NB - 1, x / P | 0), Math.min(NB - 1, y / P | 0))].i; }
    for (by = 0; by < NB; by++) for (bx = 0; bx < NB; bx++) {
      var X = bx * P + 5, Y = by * P + 5, i, j, eau = f.bassin(bx, by), l = LIEUX.filter(function (q) { return q.b[0] === bx && q.b[1] === by; })[0];
      for (j = 0; j < 6; j++) for (i = 0; i < 6; i++) t[(Y + j) * W + X + i] = eau ? K.WATER : K.BUILD; if (eau) continue;
      blds.push({ x: X, y: Y, w: 6, h: 6, z: 60 + (bx * 7 + by * 3) % 5 * 30, d: quartier(bx, by), kind: 'tower', roof: '#5E5A7A', wall: '#2B2440', place: l && l.id });
      if (l) { var p = { id: l.id, type: l.type, name: l.name, d: quartier(bx, by), door: { x: (X + 3) * T, y: (Y - 0.6) * T }, center: { x: (X + 3) * T, y: (Y + 3) * T } }; places.push(p); props[l.id] = p; }
      parking.push({ id: 'te_pk' + bx + by, x: (X + 3) * T, y: (by * P + 1.5) * T, a: 0 });
    }
    return { T: T, P: P, NB: NB, W: W, H: W, tiles: t, dist: dist, blds: blds, trees: [], lamps: [], places: places, props: props, decos: [], parking: parking, spawn: { x: (2 * P + 3) * T, y: (2 * P + 8) * T }, docks: [] };
  }
  R.ajouter({
    id: 'port-temoin', n: 'Port-Témoin', NB: NB, ordre: ['te_haut', 'te_bas', 'te_quai'], lieux: LIEUX, quartier: quartier, construire: construire, bassin: function (bx, by) { return bx === 4 && by === 4; },
    quartiers: { te_haut: { n: 'Hauts témoins', i: 0, ground: '#444', mini: '#6B5B95', genre: 'centre', gout: { puce: 1.6 } }, te_bas: { n: 'Bas témoins', i: 1, ground: '#444', mini: '#7FB069', genre: 'banlieue' }, te_quai: { n: 'Quai témoin', i: 2, ground: '#444', mini: '#3D7EA6', genre: 'port' } },
    systemes: { activites: true }, parties3d: ['temoin'], etiquettes: [['Hauts', 2.5, 1]]
  });
  /* Un accès de chaque type, posé dans des rues de Port-Lagune ; plus un accès vers une région qui n'existe pas encore. */
  function rue(i, j, dx) { return { x: (i * P + 1) * T + (dx || 0), y: (j * P + 1) * T }; }
  [['te_auto', 'autoroute', [3, 4], [1, 2]], ['te_tun', 'tunnel', [5, 5], [2, 2]], ['te_train', 'train', [2, 4], [3, 2]], ['te_ferry', 'ferry', [4, 6], [2, 4]]].forEach(function (l) {
    var a = rue(l[2][0], l[2][1], 120), b = rue(l[3][0], l[3][1], 120); a.region = 'port-lagune'; a.a = 0; b.region = 'port-temoin'; b.a = 0; R.relier({ id: l[0], type: l[1], a: a, b: b });
  });
  R.relier({ id: 'te_futur', type: 'ferry', a: { region: 'port-lagune', x: 1000, y: 1000 }, b: { region: 'pas-encore', x: 0, y: 0 } });
  if (typeof BetonEmpire !== 'undefined') { // contenu ajouté par la région, sans modifier le module Empire
    BetonEmpire.ACTIVITIES.push({ id: 'te_course', region: 'port-temoin', k: 'course', n: 'Sprint témoin', d: 'Essai.', start: { node: [2, 2] }, cps: [[3, 2], [3, 3], [2, 3]], laps: 1, lvl: 1 }); BetonEmpire.AM.te_course = BetonEmpire.ACTIVITIES[BetonEmpire.ACTIVITIES.length - 1];
  }
  /* 3D : la région apporte son propre décor, volontairement simple (boîtes et sol texturé), créé et libéré comme les autres. */
  if (typeof GTC3D !== 'undefined') GTC3D.parties.temoin = function (ctx) {
    var TH = ctx.THREE, V = ctx.V, v = ctx.ville, c = document.createElement('canvas'), g, m, sol; c.width = c.height = 256; g = c.getContext('2d'); g.fillStyle = '#4a4a52'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#6d6a66'; g.fillRect(36, 36, 220, 220);
    m = new TH.CanvasTexture(c); m.wrapS = m.wrapT = TH.RepeatWrapping; m.repeat.set(NB, NB); m.encoding = TH.sRGBEncoding;
    sol = new TH.Mesh(new TH.PlaneGeometry(V.W * T, V.H * T).rotateX(-Math.PI / 2), new TH.MeshLambertMaterial({ map: m })); sol.position.set(V.W * T / 2, 0, V.H * T / 2); sol.receiveShadow = true; sol.name = 'temoin-sol'; ctx.scene.add(sol);
    v.blds.forEach(function (b, i) { var h = ctx.hauteur(b), o = new TH.Mesh(new TH.BoxGeometry(b.w * T, h, b.h * T), new TH.MeshLambertMaterial({ color: [0x8a5a4a, 0x4a6a8a, 0x6a8a5a][i % 3] })); o.position.set((b.x + b.w / 2) * T, h / 2, (b.y + b.h / 2) * T); o.castShadow = o.receiveShadow = true; o.name = 'temoin-bat'; ctx.scene.add(o); });
    return { maj: function () {} };
  };
})();
