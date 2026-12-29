/* Grand Thune City — RÉGION « Port-Lagune » (la première) : quartiers, lieux nommés et plan de la ville.
 * Plan généré à graine fixe : ne rien changer à l'ordre des tirages, les sauvegardes et les missions comptent sur ces positions.
 */
(function () {
  'use strict';
  var K = BetonRegions.TUILES, ROAD = K.ROAD, WALK = K.WALK, GRASS = K.GRASS, BUILD = K.BUILD, WATER = K.WATER, PLAZA = K.PLAZA;
  var T = BetonRegions.T, P = BetonRegions.P, NB = 8, W = NB * P + 2, H = W, CAR_COLS = BetonRegions.CAR_COLS;

  var DISTRICTS = {
    centre: { n: 'Centre-ville', i: 0, ground: '#3A3350', mini: '#6B5B95' },
    port: { n: 'Le Port', i: 1, ground: '#3D4148', mini: '#3D7EA6', bande: { id: 'requins', col: '#1F8A70' } },
    banlieue: { n: 'Les Mouettes (banlieue)', i: 2, ground: '#4E8A4A', mini: '#7FB069', bande: { id: 'viperes', col: '#8E2DE2' } },
    villas: { n: 'Colline des Villas', i: 3, ground: '#5FA052', mini: '#B8E0A0' },
    industrie: { n: 'Zone industrielle', i: 4, ground: '#4A4540', mini: '#C49A5B' }
  };
  var DLIST = ['centre', 'port', 'banlieue', 'villas', 'industrie'];

  /* ---------- lieux nommés (bloc, emplacement) ---------- */
  var PLACES = [
    { id: 'pl1', type: 'planque', name: 'Arrière-boutique Néon', b: [3, 4], s: 3 },
    { id: 'pl2', type: 'planque', name: 'Pavillon des Mouettes', b: [1, 5], s: 0 },
    { id: 'pl3', type: 'planque', name: 'Cabanon de l\u2019Écluse', b: [6, 2], s: 1 },
    { id: 'ga1', type: 'garage', name: 'Garage Ribaud', b: [2, 6], s: 2 },
    { id: 'ga2', type: 'garage', name: 'Garage de la Rocade', b: [6, 3], s: 0 },
    { id: 'en1', type: 'entrepot', name: 'Entrepôt 14', b: [6, 1], s: 0 },
    { id: 'en2', type: 'entrepot', name: 'Hangar des Docks', b: [5, 6], s: 0 },
    { id: 'ma1', type: 'maison', name: 'Maison des Lilas', b: [1, 6], s: 1 },
    { id: 'ma2', type: 'maison', name: 'Maison du Canal', b: [0, 5], s: 3 },
    { id: 'vi1', type: 'villa', name: 'Villa Azur', b: [1, 1], s: 0 },
    { id: 'vi2', type: 'villa', name: 'Villa des Pins', b: [0, 2], s: 0 },
    { id: 'us1', type: 'usine', name: 'Ancienne Biscuiterie', b: [7, 0], s: 0 },
    { id: 'us2', type: 'usine', name: 'Usine de la Pointe', b: [5, 0], s: 0 },
    { id: 'fa1', type: 'laverie', name: 'Laverie Bulle d\u2019Or', b: [4, 2], s: 0 },
    { id: 'fa2', type: 'pizzeria', name: 'Pizzeria Bella Néon', b: [2, 3], s: 1 },
    { id: 'fa3', type: 'bronzage', name: 'Salon Tropical', b: [5, 4], s: 2 },
    { id: 'fa4', type: 'concession', name: 'Auto Prestige 77', b: [4, 5], s: 3 },
    { id: 'hopital', type: 'hopital', name: 'Hôpital Sainte-Lumière', b: [3, 2], s: 0 },
    { id: 'police', type: 'police', name: 'Commissariat central', b: [5, 3], s: 1 },
    { id: 'bijou', type: 'shop', name: 'Bijouterie Diamant Bleu', b: [3, 5], s: 0 },
    { id: 'superette', type: 'shop', name: 'Supérette 24/24', b: [2, 2], s: 2 },
    { id: 'change', type: 'shop', name: 'Bureau de change', b: [4, 3], s: 1 },
    { id: 'station', type: 'shop', name: 'Station Carbu+', b: [2, 5], s: 1 },
    { id: 'garageport', type: 'drop', name: 'Garage clandestin du port', b: [6, 6], s: 0 }
  ];

  function blockDistrict(bx, by) {
    if (bx >= 2 && bx <= 5 && by >= 2 && by <= 5) return 'centre';
    if (bx < 4 && by < 4) return 'villas';
    if (bx >= 4 && by < 4) return 'industrie';
    if (bx >= 4) return 'port';
    return 'banlieue';
  }

  function build() {
    var rnd = (typeof BetonCore !== 'undefined') ? BetonCore.makeRng(20261223) : Math.random;
    var tiles = new Uint8Array(W * H), dist = new Uint8Array(W * H);
    var blds = [], trees = [], lamps = [], places = [], props = {}, decos = [], parking = [];
    var x, y, i;
    function set(tx, ty, v) { if (tx >= 0 && ty >= 0 && tx < W && ty < H) tiles[ty * W + tx] = v; }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var road = (x % P) < 2 || (y % P) < 2;
      tiles[y * W + x] = road ? ROAD : WALK;
      var bx = Math.min(NB - 1, Math.floor(x / P)), by = Math.min(NB - 1, Math.floor(y / P));
      dist[y * W + x] = DISTRICTS[blockDistrict(bx, by)].i;
    }
    var named = {};
    PLACES.forEach(function (p) { named[p.b[0] + ',' + p.b[1] + ',' + p.s] = p; });
    var palettes = {
      centre: { roofs: ['#5B4B8A', '#3E6A8A', '#7A4E7A', '#2F7F86', '#5E5A7A', '#8A5A6A'], walls: ['#2B2440', '#22304A', '#3A2540'] },
      banlieue: { roofs: ['#D2693C', '#C0503A', '#E08A4A', '#B85C38'], walls: ['#F4E3C3', '#EBD5B0', '#F1DCC8'] },
      villas: { roofs: ['#F5F1E8', '#EDE6D8', '#FFF6EA'], walls: ['#D9CFC0', '#CFC4B2'] },
      industrie: { roofs: ['#8A8378', '#7A746A', '#9C8E70', '#6E6A66'], walls: ['#5A544C', '#4E4A44'] },
      port: { roofs: ['#4C6A7A', '#5A6670'], walls: ['#36444C'] }
    };
    var CONT = ['#E63946', '#F4A261', '#2A9D8F', '#457B9D', '#E9C46A', '#8D5BC1', '#F15BB5'];

    function addBuilding(rx, ry, rw, rh, z, d, kind, slotKey, lx, ly) {
      var pal = palettes[d], p = named[slotKey];
      var b = {
        x: rx, y: ry, w: rw, h: rh, z: z, d: d, kind: kind,
        roof: pal.roofs[Math.floor(rnd() * pal.roofs.length)], wall: pal.walls[Math.floor(rnd() * pal.walls.length)],
        seed: Math.floor(rnd() * 1e6)
      };
      for (var yy = ry; yy < ry + rh; yy++) for (var xx = rx; xx < rx + rw; xx++) set(xx, yy, BUILD);
      if (p) {
        b.place = p.id; b.name = p.name;
        var cx = rx + rw / 2, cy = ry + rh / 2, door;
        if (ry + rh === ly + 10) door = [Math.floor(cx), ly + 10];
        else if (ry === ly) door = [Math.floor(cx), ly - 1];
        else if (rx === lx) door = [lx - 1, Math.floor(cy)];
        else door = [lx + 10, Math.floor(cy)];
        var def = {
          id: p.id, type: p.type, name: p.name, d: d, bld: blds.length,
          door: { x: (door[0] + 0.5) * T, y: (door[1] + 0.5) * T }, center: { x: cx * T, y: cy * T }
        };
        places.push(def); props[p.id] = def;
        // place de stationnement sur la voie la plus proche de la porte
        var px = def.door.x, py = def.door.y, a = 0;
        if (door[1] === ly + 10) { py = (ly + 11.75) * T; a = 0; }
        else if (door[1] === ly - 1) { py = (ly - 2.75) * T; a = Math.PI; }
        else if (door[0] === lx - 1) { px = (lx - 2.75) * T; a = -Math.PI / 2; }
        else { px = (lx + 11.75) * T; a = Math.PI / 2; }
        parking.push({ id: 'pk_' + p.id, x: px + Math.cos(a) * 40, y: py + Math.sin(a) * 40, a: a });
      }
      blds.push(b);
      return b;
    }

    for (var by2 = 0; by2 < NB; by2++) for (var bx2 = 0; bx2 < NB; bx2++) {
      var d = blockDistrict(bx2, by2), lx = bx2 * P + 3, ly = by2 * P + 3, key = bx2 + ',' + by2 + ',';
      var ground = d === 'banlieue' || d === 'villas' ? GRASS : PLAZA;
      for (y = 0; y < 10; y++) for (x = 0; x < 10; x++) set(lx + x, ly + y, ground);
      // lampadaires aux coins des trottoirs
      [[lx - 1, ly - 1], [lx + 10, ly - 1], [lx - 1, ly + 10], [lx + 10, ly + 10], [lx + 4, ly - 1], [lx + 4, ly + 10]].forEach(function (c) {
        lamps.push({ x: (c[0] + 0.5) * T, y: (c[1] + 0.5) * T });
      });
      if (bx2 === 3 && by2 === 3) { // Parc central
        for (y = 0; y < 10; y++) for (x = 0; x < 10; x++) set(lx + x, ly + y, (x === 4 || x === 5 || y === 4 || y === 5) ? PLAZA : GRASS);
        decos.push({ k: 'fountain', x: (lx + 5) * T, y: (ly + 5) * T });
        for (i = 0; i < 16; i++) {
          var tx = lx + 0.6 + rnd() * 8.8, ty = ly + 0.6 + rnd() * 8.8;
          if (Math.abs(tx - lx - 5) < 1.6 || Math.abs(ty - ly - 5) < 1.6) continue;
          trees.push({ x: tx * T, y: ty * T, r: 14 + rnd() * 10 });
        }
        continue;
      }
      if (d === 'port' && (bx2 === 7 && by2 >= 6 || bx2 === 6 && by2 === 7)) { // bassins
        for (y = 0; y < 10; y++) for (x = 0; x < 10; x++) set(lx + x, ly + y, WATER);
        decos.push({ k: 'boat', x: (lx + 3 + rnd() * 4) * T, y: (ly + 2 + rnd() * 6) * T, a: rnd() * Math.PI, c: CAR_COLS[Math.floor(rnd() * CAR_COLS.length)] });
        decos.push({ k: 'boat', x: (lx + 2 + rnd() * 6) * T, y: (ly + 2 + rnd() * 6) * T, a: rnd() * Math.PI, c: CAR_COLS[Math.floor(rnd() * CAR_COLS.length)] });
        continue;
      }
      if (d === 'centre') {
        var slots = [[0, 0, 5, 5], [5, 0, 5, 5], [0, 5, 5, 5], [5, 5, 5, 5]];
        slots.forEach(function (s, si) {
          var k = key + si, isNamed = !!named[k];
          var inset = !isNamed && rnd() < 0.35 ? 1 : 0;
          var sx = s[0] + (inset && s[0] === 0 ? 0 : inset ? 1 : 0), sw = s[2] - inset;
          var sy = s[1] + (inset && s[1] === 0 ? 0 : inset ? 1 : 0), sh = s[3] - inset;
          var z = isNamed ? 60 + rnd() * 40 : 70 + rnd() * 190;
          addBuilding(lx + sx, ly + sy, sw, sh, z, d, isNamed ? 'shop' : 'tower', k, lx, ly);
        });
      } else if (d === 'banlieue') {
        [[0, 0], [6, 0], [0, 6], [6, 6]].forEach(function (s, si) {
          addBuilding(lx + s[0], ly + s[1], 4, 4, 30 + rnd() * 18, d, 'house', key + si, lx, ly);
        });
        for (i = 0; i < 5; i++) trees.push({ x: (lx + 4.2 + rnd() * 1.6) * T, y: (ly + 0.8 + rnd() * 8.4) * T, r: 11 + rnd() * 8 });
      } else if (d === 'villas') {
        addBuilding(lx + 2, ly, 6, 5, 48 + rnd() * 14, d, 'villa', key + 0, lx, ly);
        for (y = 6; y < 8; y++) for (x = 3; x < 7; x++) set(lx + x, ly + y, WATER);
        decos.push({ k: 'pool', x: (lx + 3) * T, y: (ly + 6) * T, w: 4 * T, h: 2 * T });
        for (i = 0; i < 9; i++) {
          var vx = lx + 0.5 + rnd() * 9, vy = ly + 0.5 + rnd() * 9;
          if (vx > lx + 1.6 && vx < lx + 8.4 && vy < ly + 8.6) continue;
          trees.push({ x: vx * T, y: vy * T, r: 13 + rnd() * 10 });
        }
      } else if (d === 'industrie') {
        if (named[key + 0] && named[key + 0].type === 'usine') {
          addBuilding(lx, ly + 3, 10, 7, 95, d, 'factory', key + 0, lx, ly);
          decos.push({ k: 'chimney', x: (lx + 2) * T, y: (ly + 1.5) * T });
          decos.push({ k: 'chimney', x: (lx + 7) * T, y: (ly + 1.5) * T });
        } else {
          addBuilding(lx, ly, 10, 4, 60 + rnd() * 30, d, 'warehouse', key + 0, lx, ly);
          addBuilding(lx, ly + 6, 10, 4, 60 + rnd() * 30, d, 'warehouse', key + 1, lx, ly);
          decos.push({ k: 'chimney', x: (lx + 1.5 + rnd() * 7) * T, y: (ly + 5) * T });
        }
      } else if (d === 'port') {
        addBuilding(lx, ly, 10, 3, 52, d, 'hangar', key + 0, lx, ly);
        for (var row = 5; row < 10; row += 2) {
          var cx2 = 0;
          while (cx2 < 10) {
            var len = rnd() < 0.5 ? 2 : 3;
            if (cx2 + len > 10) break;
            if (rnd() < 0.8) {
              var cb = addBuilding(lx + cx2, ly + row, len, 1, 22 + Math.floor(rnd() * 2) * 16, d, 'container', 'x', lx, ly);
              cb.roof = CONT[Math.floor(rnd() * CONT.length)]; cb.wall = '#20252B';
            }
            cx2 += len + (rnd() < 0.4 ? 1 : 0);
          }
        }
        decos.push({ k: 'crane', x: (lx + 8.5) * T, y: (ly + 4) * T, a: rnd() * Math.PI * 2 });
      }
    }
    var spawn = { x: (4 * P + 2 + 0.5) * T, y: (4 * P + 8) * T };
    // monuments (décor, sans collision)
    var pk3 = 3 * P + 3;
    decos.push({ k: 'wheel', x: (pk3 + 1.6) * T, y: (pk3 + 1.6) * T, n: 'Grande Roue' });
    decos.push({ k: 'statue', x: (pk3 + 8.2) * T, y: (pk3 + 8.2) * T, n: 'Statue de la Thune' });
    decos.push({ k: 'phare', x: (W + 5) * T, y: (H - 3) * T, n: 'Phare de la Pointe' });
    /** @type {any} */
    var tallest = null;
    blds.forEach(function (b) { if (b.d === 'centre' && b.kind === 'tower' && (!tallest || b.z > tallest.z)) tallest = b; });
    if (tallest) { tallest.landmark = 'Tour Thune'; tallest.z = Math.max(tallest.z, 300); }
    // pontons : bateaux amarrés en pleine mer, au bord de la ville
    var docks = [
      { id: 'dk_est', x: (W + 0.75) * T, y: (6 * P + 8) * T, a: Math.PI / 2, n: 'Ponton du Port' },
      { id: 'dk_nord', x: (2 * P + 8) * T, y: -0.75 * T, a: 0, n: 'Ponton des Villas' },
      { id: 'dk_ouest', x: -0.75 * T, y: (5 * P + 8) * T, a: -Math.PI / 2, n: 'Ponton des Mouettes' }
    ];
    return {
      T: T, P: P, NB: NB, W: W, H: H, tiles: tiles, dist: dist, blds: blds, trees: trees, lamps: lamps,
      places: places, props: props, decos: decos, parking: parking, spawn: spawn, docks: docks
    };
  }

  BetonRegions.ajouter({
    id: 'port-lagune', n: 'Port-Lagune', epoque: { an: 2026, style: 'actuel' }, NB: NB, quartiers: DISTRICTS, ordre: DLIST, lieux: PLACES, quartier: blockDistrict,
    bassin: function (bx, by) { return bx === 7 && by >= 6 || bx === 6 && by === 7; }, // port de plaisance
    construire: build,
    /* Les cheminées des hangars sont dressées sur le toit du premier : l'allée entre les deux reste libre (le plan, lui, ne change pas). */
    place: function (o) { return o.k === 'chimney' && Math.round(o.y / T - 8) % P === 0 ? { k: o.k, x: o.x, y: o.y - 3 * T } : o; },
    /* Contenu propre à la ville, en sommeil quand le joueur est ailleurs. */
    systemes: { histoire: true, activites: true, territoires: true, billets: true, radars: true, rencontres: true, large: true, friperie: true, marches: true, concerts: true },
    etiquettes: [['Colline des Villas', 1.3, 1.1], ['Zone industrielle', 6.4, 1.1], ['Centre-ville', 4, 4], ['Les Mouettes', 1.2, 6.4], ['Le Port', 6.4, 6.0]], // carte : nom, bloc x, bloc y
    parties3d: ['monde', 'mobilier', 'ile']
  });
})();
