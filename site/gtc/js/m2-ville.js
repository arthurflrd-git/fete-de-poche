/* Grand Thune City — MODULE 2 « La ville et les déplacements ».
 * Ville de Port-Lagune (générée de façon déterministe) : 5 quartiers, routes à double sens, trottoirs,
 * piétons et circulation, voitures (vitesse / tenue de route), entrée dans les propriétés, GPS, cycle jour/nuit.
 * Sans DOM. Les flics et gangs (module 4) réutilisent piétons, voitures, collisions, ligne de vue et champ de poursuite.
 */
var BetonVille = (function () {
  'use strict';
  var T = 32, P = 14, NB = 8, W = NB * P + 2, H = W;
  var ROAD = 1, WALK = 2, GRASS = 3, BUILD = 4, WATER = 5, PLAZA = 6;

  var DISTRICTS = {
    centre: { n: 'Centre-ville', i: 0, ground: '#3A3350', mini: '#6B5B95' },
    port: { n: 'Le Port', i: 1, ground: '#3D4148', mini: '#3D7EA6' },
    banlieue: { n: 'Les Mouettes (banlieue)', i: 2, ground: '#4E8A4A', mini: '#7FB069' },
    villas: { n: 'Colline des Villas', i: 3, ground: '#5FA052', mini: '#B8E0A0' },
    industrie: { n: 'Zone industrielle', i: 4, ground: '#4A4540', mini: '#C49A5B' }
  };
  var DLIST = ['centre', 'port', 'banlieue', 'villas', 'industrie'];

  var CARS = {
    citadine: { n: 'Puce', v: 235, acc: 210, grip: 6, steer: 2.8, hp: 90, len: 36, wid: 20 },
    berline: { n: 'Comète', v: 270, acc: 220, grip: 6, steer: 2.5, hp: 110, len: 42, wid: 22 },
    van: { n: 'Fourgon Baleine', v: 215, acc: 160, grip: 5, steer: 2.1, hp: 170, len: 48, wid: 25 },
    muscle: { n: 'Taureau V8', v: 320, acc: 290, grip: 4.6, steer: 2.4, hp: 120, len: 44, wid: 23 },
    sport: { n: 'Faucon GT', v: 370, acc: 330, grip: 6.6, steer: 2.8, hp: 100, len: 42, wid: 22 },
    luxe: { n: 'Prestige S', v: 330, acc: 260, grip: 6, steer: 2.6, hp: 130, len: 46, wid: 23 },
    police: { n: 'Patrouille', v: 335, acc: 300, grip: 6.6, steer: 2.8, hp: 160, len: 44, wid: 23 },
    gang: { n: 'Requin', v: 300, acc: 270, grip: 5.5, steer: 2.6, hp: 120, len: 44, wid: 23 },
    moto: { n: 'Moto Éclair', v: 355, acc: 360, grip: 7.2, steer: 3.4, hp: 70, len: 28, wid: 12, moto: true },
    camion: { n: 'Camion Mammouth', v: 205, acc: 130, grip: 4.6, steer: 1.8, hp: 260, len: 66, wid: 28 },
    swat: { n: 'Fourgon d\u2019intervention', v: 310, acc: 250, grip: 5.8, steer: 2.3, hp: 280, len: 54, wid: 26 },
    bateau: { n: 'Hors-bord Mouette', v: 340, acc: 250, grip: 2.4, steer: 2.3, hp: 150, len: 48, wid: 20, boat: true },
    yacht: { n: 'Yacht « Petit Baron »', v: 250, acc: 150, grip: 2, steer: 1.6, hp: 300, len: 80, wid: 30, boat: true }
  };
  /* météo (module empire) : adhérence globale */
  var WGRIP = 1;
  var TOLE = 0.45; // la voiture du joueur encaisse mieux les chocs : une poursuite dure, sans finir à pied au bout de dix secondes
  function setGrip(g) { WGRIP = g > 0 ? g : 1; }
  var CAR_COLS = ['#FF4F9A', '#2EC4B6', '#FFD23F', '#F25F5C', '#3A86FF', '#F7F7F2', '#8338EC', '#FB8B24', '#06D6A0', '#222831'];
  var SHIRTS = ['#FF6B6B', '#4ECDC4', '#FFE66D', '#A06CD5', '#F7FFF7', '#FF9F1C', '#2EC4B6', '#E71D36', '#5BC0EB', '#9BC53D'];
  var SKINS = ['#F1C27D', '#E0AC69', '#C68642', '#8D5524', '#FFDBAC'];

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

  /* ---------- génération de la ville (mise en cache, pas sauvegardée) ---------- */
  var CITY = null;
  function city() { if (!CITY) { CITY = build(); CITY.ile = ILE; } return CITY; }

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

  /* ---------- île du large (posée par m8-large.js ; sans lui, rien ne change) ----------
   * ILE = { x0, y0, W, H (tuiles), tiles, docks, places, parking, relief(x, y), mer } : mer = tuiles navigables ajoutées à l'est. */
  var ILE = null;
  function poserIle(o) { ILE = o; if (CITY) CITY.ile = o; }
  function tuileIle(tx, ty) {
    if (!ILE) return 0;
    tx -= ILE.x0; ty -= ILE.y0;
    return tx < 0 || ty < 0 || tx >= ILE.W || ty >= ILE.H ? 0 : ILE.tiles[ty * ILE.W + tx];
  }
  /* Hauteur du terrain (0 en ville, relief sur l'île) et altitude d'un véhicule au-dessus du sol. */
  function relief(x, y) { return ILE ? ILE.relief(x, y) : 0; }
  function vol(c) { return c.h > 0 ? c.h - relief(c.x, c.y) : 0; }
  function large() { return typeof BetonLarge !== 'undefined' ? BetonLarge : null; }

  /* ---------- requêtes de tuiles ---------- */
  function tileAt(x, y) {
    var c = city(), tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return tuileIle(tx, ty) || WATER;
    return c.tiles[ty * W + tx];
  }
  function solidTile(tx, ty) {
    var v = tx < 0 || ty < 0 || tx >= W || ty >= H ? tuileIle(tx, ty) || WATER : CITY.tiles[ty * W + tx];
    return v === BUILD || v === WATER;
  }
  /* Pour les bateaux : tout est solide sauf l'eau (bassins et pleine mer autour de la ville). */
  var SEA = 36;
  function solidBoat(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return horsMer(tx, ty) || (tuileIle(tx, ty) || WATER) !== WATER;
    return CITY.tiles[ty * W + tx] !== WATER;
  }
  function horsMer(tx, ty) { return tx < -SEA || ty < -SEA || tx >= W + (ILE ? ILE.mer : SEA) || ty >= H + SEA; }
  /* Pour les engins volants posés : terre et eau conviennent, seuls les bâtiments arrêtent. */
  function solidVol(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return horsMer(tx, ty) || tuileIle(tx, ty) === BUILD;
    return CITY.tiles[ty * W + tx] === BUILD;
  }
  function districtAt(x, y) {
    if (ILE && x > (ILE.x0 - 8) * T) return 'ile';
    var tx = Math.max(0, Math.min(W - 1, Math.floor(x / T))), ty = Math.max(0, Math.min(H - 1, Math.floor(y / T)));
    return DLIST[city().dist[ty * W + tx]];
  }
  /* Repousse un cercle hors des tuiles solides. Renvoie {x,y,hit,nx,ny}. boat : vrai pour un bateau, ou une fonction (tx, ty) → solide ? */
  function pushOut(x, y, r, boat) {
    city();
    var solid = typeof boat === 'function' ? boat : boat ? solidBoat : solidTile;
    var hit = false, nx = 0, ny = 0;
    for (var pass = 0; pass < 2; pass++) {
      var x0 = Math.floor((x - r) / T), x1 = Math.floor((x + r) / T), y0 = Math.floor((y - r) / T), y1 = Math.floor((y + r) / T);
      for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) {
        if (!solid(tx, ty)) continue;
        var cx = Math.max(tx * T, Math.min(x, tx * T + T)), cy = Math.max(ty * T, Math.min(y, ty * T + T));
        var dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        var d = Math.sqrt(d2);
        if (d < 0.0001) { // centre dans la tuile : sortir par l'axe le plus court
          var l = x - tx * T, rr = tx * T + T - x, u = y - ty * T, bb = ty * T + T - y, m = Math.min(l, rr, u, bb);
          if (m === l) { dx = -1; dy = 0; d = -l; } else if (m === rr) { dx = 1; dy = 0; d = -rr; } else if (m === u) { dx = 0; dy = -1; d = -u; } else { dx = 0; dy = 1; d = -bb; }
          x += dx * (r - d); y += dy * (r - d); nx += dx; ny += dy;
        } else {
          var push = r - d; x += dx / d * push; y += dy / d * push; nx += dx / d; ny += dy / d;
        }
        hit = true;
      }
    }
    var nl = Math.hypot(nx, ny) || 1;
    return { x: x, y: y, hit: hit, nx: nx / nl, ny: ny / nl };
  }
  /* Ligne de vue (les bâtiments bloquent, pas l'eau). */
  function los(ax, ay, bx, by) {
    city();
    var dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), n = Math.ceil(L / 14);
    for (var i = 1; i < n; i++) {
      var x = ax + dx * i / n, y = ay + dy * i / n;
      var tx = Math.floor(x / T), ty = Math.floor(y / T);
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) { if (tuileIle(tx, ty) === BUILD) return false; continue; }
      if (CITY.tiles[ty * W + tx] === BUILD) return false;
    }
    return true;
  }
  function passable(v) { return v !== BUILD && v !== WATER; }

  /* Champ de distances (BFS) vers une cible — poursuites de police et GPS. */
  function flowField(x, y) {
    var c = city(), n = W * H, d = new Int16Array(n), q = new Int32Array(n);
    for (var i = 0; i < n; i++) d[i] = -1;
    var tx = Math.max(0, Math.min(W - 1, Math.floor(x / T))), ty = Math.max(0, Math.min(H - 1, Math.floor(y / T)));
    var s = ty * W + tx, h = 0, t = 0;
    d[s] = 0; q[t++] = s;
    while (h < t) {
      var cur = q[h++], cx = cur % W, cy = (cur / W) | 0, nd = d[cur] + 1;
      if (cx > 0 && d[cur - 1] < 0 && passable(c.tiles[cur - 1])) { d[cur - 1] = nd; q[t++] = cur - 1; }
      if (cx < W - 1 && d[cur + 1] < 0 && passable(c.tiles[cur + 1])) { d[cur + 1] = nd; q[t++] = cur + 1; }
      if (cy > 0 && d[cur - W] < 0 && passable(c.tiles[cur - W])) { d[cur - W] = nd; q[t++] = cur - W; }
      if (cy < H - 1 && d[cur + W] < 0 && passable(c.tiles[cur + W])) { d[cur + W] = nd; q[t++] = cur + W; }
    }
    return d;
  }
  /* Point vers lequel avancer pour descendre le champ (look-ahead de k cases). */
  function flowStep(ff, x, y, k) {
    var tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return null;
    var cur = ty * W + tx;
    if (ff[cur] < 0) { // hors champ : chercher une case voisine valide
      for (var r = 1; r < 3 && ff[cur] < 0; r++) for (var oy = -r; oy <= r; oy++) for (var ox = -r; ox <= r; ox++) {
        var j = (ty + oy) * W + tx + ox; if (j >= 0 && j < W * H && ff[j] >= 0) { cur = j; oy = ox = 99; }
      }
      if (ff[cur] < 0) return null;
    }
    for (var s = 0; s < (k || 2); s++) {
      var best = cur, bd = ff[cur], cx = cur % W;
      var nb = [cur - 1, cur + 1, cur - W, cur + W];
      for (var i = 0; i < 4; i++) {
        var nI = nb[i];
        if (nI < 0 || nI >= W * H) continue;
        if ((i === 0 && cx === 0) || (i === 1 && cx === W - 1)) continue;
        if (ff[nI] >= 0 && ff[nI] < bd) { bd = ff[nI]; best = nI; }
      }
      if (best === cur) break;
      cur = best;
    }
    return { x: (cur % W + 0.5) * T, y: (((cur / W) | 0) + 0.5) * T, d: ff[cur] };
  }
  /* Itinéraire GPS : suit le champ depuis le joueur vers la cible. */
  function route(fx, fy, tx, ty) {
    if (ILE && (ILE.direct || Math.max(fx, tx) > (W + 4) * T)) return ILE.route(fx, fy, tx, ty, route);
    var ff = flowField(tx, ty), pts = [], x = fx, y = fy, guard = 0, last = -1;
    var cx = Math.floor(fx / T), cy = Math.floor(fy / T);
    var cur = cy * W + cx;
    if (cx < 0 || cy < 0 || cx >= W || cy >= H || ff[cur] < 0) return { pts: [{ x: tx, y: ty }], d: Math.hypot(tx - fx, ty - fy) };
    pts.push({ x: fx, y: fy });
    while (ff[cur] > 0 && guard++ < 600) {
      var best = cur, bd = ff[cur], ccx = cur % W, nb = [cur - 1, cur + 1, cur - W, cur + W];
      for (var i = 0; i < 4; i++) {
        var n = nb[i]; if (n < 0 || n >= W * H) continue;
        if ((i === 0 && ccx === 0) || (i === 1 && ccx === W - 1)) continue;
        // préférer les routes : coût fictif
        if (ff[n] >= 0 && ff[n] < bd) { bd = ff[n]; best = n; }
      }
      if (best === cur) break;
      var dir = best - cur;
      if (dir !== last && pts.length) pts.push({ x: (cur % W + 0.5) * T, y: (((cur / W) | 0) + 0.5) * T });
      last = dir; cur = best;
    }
    pts.push({ x: tx, y: ty });
    var L = 0; for (var j = 1; j < pts.length; j++) L += Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
    return { pts: pts, d: L };
  }

  /* ---------- lumière ---------- */
  function light(clock) {
    var h = clock / 60, dark, warm = 0;
    if (h >= 7 && h < 17.5) dark = 0;
    else if (h >= 17.5 && h < 20.5) { var k = (h - 17.5) / 3; dark = k * 0.55; warm = Math.sin(k * Math.PI) ; }
    else if (h >= 20.5 || h < 5) dark = 0.55;
    else { var k2 = (h - 5) / 2; dark = 0.55 * (1 - k2); warm = Math.sin(k2 * Math.PI) * 0.7; }
    return { dark: dark, warm: warm, night: dark > 0.3, day: 1 - dark / 0.55 };
  }

  /* ---------- ronds de trottoir des piétons ---------- */
  function ringLen() { return 44 * T; }
  function ringPos(bx, by, s) {
    var x0 = (bx * P + 2.5) * T, y0 = (by * P + 2.5) * T, L = 11 * T;
    s = ((s % (4 * L)) + 4 * L) % (4 * L);
    if (s < L) return { x: x0 + s, y: y0, a: 0 };
    if (s < 2 * L) return { x: x0 + L, y: y0 + s - L, a: Math.PI / 2 };
    if (s < 3 * L) return { x: x0 + L - (s - 2 * L), y: y0 + L, a: Math.PI };
    return { x: x0, y: y0 + L - (s - 3 * L), a: -Math.PI / 2 };
  }
  function ringNearest(x, y) {
    var bx = Math.max(0, Math.min(NB - 1, Math.floor((x - T) / (P * T)))), by = Math.max(0, Math.min(NB - 1, Math.floor((y - T) / (P * T))));
    var x0 = (bx * P + 2.5) * T, y0 = (by * P + 2.5) * T, L = 11 * T;
    var cx = Math.max(x0, Math.min(x0 + L, x)), cy = Math.max(y0, Math.min(y0 + L, y));
    var dl = cx - x0, dr = x0 + L - cx, dt = cy - y0, db = y0 + L - cy, m = Math.min(dl, dr, dt, db), s;
    if (m === dt) s = cx - x0; else if (m === dr) s = L + cy - y0; else if (m === db) s = 2 * L + (x0 + L - cx); else s = 3 * L + (y0 + L - cy);
    return { bx: bx, by: by, s: s };
  }

  /* ---------- entités ---------- */
  function newId(st) { return st.rt.nextId++; }
  function makePed(st, kind, x, y, o) {
    var R = BetonCore.rnd;
    var p = {
      id: newId(st), kind: kind || 'civ', x: x, y: y, a: 0, spd: 30 + R(st) * 22, mode: 'ring', bx: 0, by: 0, s: 0, dir: R(st) < 0.5 ? 1 : -1,
      vx: 0, vy: 0, hp: 30, maxhp: 30, ko: 0, t: R(st) * 10, col: SHIRTS[Math.floor(R(st) * SHIRTS.length)], skin: SKINS[Math.floor(R(st) * SKINS.length)],
      fear: 0, cd: 0, hostile: false
    };
    if (o) for (var k in o) p[k] = o[k];
    st.rt.peds.push(p);
    return p;
  }
  function makeCar(st, type, x, y, a, drv, o) {
    var C = CARS[type] || CARS.berline, R = BetonCore.rnd;
    var c = {
      id: newId(st), type: type, col: CAR_COLS[Math.floor(R(st) * CAR_COLS.length)], x: x, y: y, a: a || 0, v: 0, vs: 0,
      hp: C.hp, maxhp: C.hp, drv: drv || null, nav: null, skid: false, siren: false, t: 0, dmgT: 0, horn: 0
    };
    if (o) for (var k in o) c[k] = o[k];
    st.rt.cars.push(c);
    return c;
  }
  function carMods(st, c) {
    if (c.drv !== 'player' || typeof BetonEco === 'undefined') return { v: 1, grip: 1 };
    var m = BetonEco.mods(st), cm = c.cm || {};
    return { v: 1 + m.carSpeed + (cm.eng || 0) * 0.07, grip: 1 + m.carGrip + (cm.grip || 0) * 0.12 };
  }
  /* Physique arcade commune à toutes les voitures. */
  function drive(c, thr, steer, hb, dt, mm) {
    if (mm) { // confort du joueur : volant progressif, direction plus douce à haute vitesse
      c.vol = (c.vol || 0) + (steer - (c.vol || 0)) * Math.min(1, dt * (Math.abs(steer) < Math.abs(c.vol || 0) ? 14 : 10));
      steer = c.vol * (hb ? 1 : 1 - 0.3 * Math.max(0, Math.min(1, (Math.abs(c.v) - 170) / 230)));
    }
    var C = CARS[c.type] || CARS.berline, vmax = C.v * (mm ? mm.v : 1), acc = C.acc * (mm ? (0.5 + mm.v * 0.5) : 1), grip = C.grip * (mm ? mm.grip : 1) * (C.boat ? 1 : WGRIP);
    if (c.boost > 0) { vmax *= 1.4; acc *= 1.9; thr = Math.max(thr, 0.6); }
    c.brk = thr < -0.05 && c.v > 10 || (hb && Math.abs(c.v) > 10);
    if (c.hp <= 0) { thr = 0; steer *= 0.3; }
    if (thr > 0.05) c.v += (c.v < 0 ? 620 : acc * Math.max(0, 1 - Math.max(0, c.v) / vmax)) * thr * dt;
    else if (thr < -0.05) c.v -= (c.v > 0 ? 620 : acc * 0.6 * Math.max(0, 1 + c.v / (vmax * 0.35))) * -thr * dt;
    else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 100 * dt);
    if (hb) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 240 * dt);
    var sp = Math.max(-1, Math.min(1, c.v / 130));
    var turn = steer * C.steer * (mm ? (0.6 + mm.grip * 0.4) : 1) * sp * (hb ? 1.45 : 1);
    c.a += turn * dt;
    c.vs += -turn * Math.abs(c.v) * (hb ? 0.5 : 0.16) * dt;
    c.vs -= c.vs * Math.min(1, grip * (hb ? 0.3 : 1) * dt);
    var fx = Math.cos(c.a), fy = Math.sin(c.a);
    c.x += (fx * c.v - fy * c.vs) * dt;
    c.y += (fy * c.v + fx * c.vs) * dt;
    c.skid = Math.abs(c.vs) > 38 || (hb && Math.abs(c.v) > 90);
  }
  /* Collisions voiture ↔ bâtiments. Renvoie l'impact (vitesse perdue). */
  function carWalls(st, c) {
    var C = CARS[c.type] || CARS.berline, fx = Math.cos(c.a), fy = Math.sin(c.a), off = C.len * 0.28, r = C.wid * 0.55, impact = 0;
    for (var s = -1; s <= 1; s += 2) {
      var px = c.x + fx * off * s, py = c.y + fy * off * s, o = pushOut(px, py, r, C.vol ? solidVol : C.boat);
      if (o.hit) {
        c.x += o.x - px; c.y += o.y - py;
        var vx = fx * c.v - fy * c.vs, vy = fy * c.v + fx * c.vs, into = -(vx * o.nx + vy * o.ny);
        if (into > 0) {
          impact = Math.max(impact, into);
          // conserver la composante tangentielle
          vx += o.nx * into * 1.1; vy += o.ny * into * 1.1;
          // le joueur glisse le long des murs au lieu de s'y arrêter net
          c.v = (vx * fx + vy * fy) * (c.drv === 'player' ? 0.97 - 0.12 * Math.min(1, into / 140) : 0.85); c.vs = (-vx * fy + vy * fx) * 0.6;
        }
      }
    }
    if (impact > 70) {
      var dmg = (impact - 70) * 0.12;
      if (c.drv === 'player' && typeof BetonEco !== 'undefined') dmg *= TOLE / (1 + BetonEco.mods(st).carHp + (c.cm ? c.cm.arm * 0.35 : 0));
      c.hp = Math.max(0, c.hp - dmg);
      if (c.drv === 'player') BetonCore.emit(st, 'crash', { x: c.x, y: c.y, f: Math.min(1, impact / 300) });
    }
    return impact;
  }
  function carRadius(c) { return (CARS[c.type] || CARS.berline).len * 0.42; }

  /* ---------- état initial ---------- */
  function initState(st) {
    var c = city();
    st.player.x = c.spawn.x; st.player.y = c.spawn.y; st.player.a = -Math.PI / 2;
  }
  function beforeSave(st) {
    var rt = st.rt, pc = rt && rt.playerCar;
    if (pc && st.player.car) { st.player.car = { type: pc.type, col: pc.col, hp: pc.hp }; if (pc.cm) st.player.car.cm = pc.cm; if (pc.look) st.player.car.look = pc.look; if (pc.h > 0) st.player.car.h = Math.round(pc.h); st.player.x = pc.x; st.player.y = pc.y; st.player.a = pc.a; }
  }
  function afterLoad(st) {
    var o = pushOut(st.player.x, st.player.y, 8);
    st.player.x = o.x; st.player.y = o.y;
  }
  function propDef(id) { return city().props[id] || null; }

  /* ---------- interactions ---------- */
  function playerPos(st) { var pc = st.rt.playerCar; return pc && st.player.car ? { x: pc.x, y: pc.y } : { x: st.player.x, y: st.player.y }; }
  function nearPlace(st, r) {
    var c = city(), p = playerPos(st), best = null, bd = r || 56;
    for (var i = 0; i < c.places.length; i++) {
      var d = Math.hypot(c.places[i].door.x - p.x, c.places[i].door.y - p.y);
      if (d < bd) { bd = d; best = c.places[i]; }
    }
    if (ILE) ILE.places.forEach(function (q) { var e = Math.hypot(q.door.x - p.x, q.door.y - p.y); if (e < bd) { bd = e; best = q; } });
    return best;
  }
  function nearCar(st, r) {
    var cars = st.rt.cars, best = null, bd = r || 48;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i]; if (c.drv === 'player' || c.hp <= 0 || c.drv === 'boss' || c.drv === 'cible' || c.drv === 'remorque') continue;
      var d = Math.hypot(c.x - st.player.x, c.y - st.player.y);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  function enterCar(st, c) {
    var rt = st.rt;
    if (!c || st.player.car) return false;
    if (c.drv === 'npc') {
      makePed(st, 'civ', c.x + Math.cos(c.a + 1.57) * 26, c.y + Math.sin(c.a + 1.57) * 26, { mode: 'flee', fear: 5, fx: st.player.x, fy: st.player.y });
      if (typeof BetonAction !== 'undefined') BetonAction.crime(st, 'carjack');
    } else if (c.drv === 'cop') {
      if (typeof BetonAction !== 'undefined') BetonAction.crime(st, 'copcar');
    } else if (typeof BetonAction !== 'undefined' && !c.pris && !c.personal && !c.pret) BetonAction.crime(st, c.type === 'police' ? 'copcar' : 'steal');
    c.drv = 'player'; c.pris = true; c.nav = null; c.parked = false; c.siren = false;
    rt.playerCar = c;
    st.player.car = { type: c.type, col: c.col, hp: c.hp };
    if (c.cm) st.player.car.cm = c.cm;
    if (c.look) st.player.car.look = c.look;
    st.player.roule = 0; st.player.nauf = 0; st.player.para = null;
    BetonCore.emit(st, 'enterCar', { type: c.type });
    return true;
  }
  function landNear(x, y) {
    for (var d = 24; d <= 96; d += 12) for (var k = 0; k < 12; k++) {
      var a = k / 12 * Math.PI * 2, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, tx = Math.floor(px / T), ty = Math.floor(py / T);
      if (solidTile(tx, ty)) continue;
      var o = pushOut(px, py, 8); if (!o.hit) return { x: px, y: py };
    }
    return null;
  }
  function exitCar(st) {
    var rt = st.rt, c = rt.playerCar;
    if (!c) { st.player.car = null; return false; }
    if (c.h > 0 && large()) return large().sauter(st, c); // en l'air : parachute
    if ((CARS[c.type] || {}).boat || (CARS[c.type] || {}).vol && tileAt(c.x, c.y) === WATER) {
      var land = landNear(c.x, c.y);
      if (!land) { BetonCore.emit(st, 'noExit', {}); return false; }
      st.player.x = land.x; st.player.y = land.y;
      c.drv = null; c.parked = true; c.v *= 0.3; rt.playerCar = null; st.player.car = null;
      BetonCore.emit(st, 'exitCar', {});
      return true;
    }
    var side = [1.57, -1.57, 0, Math.PI], placed = false;
    for (var i = 0; i < side.length && !placed; i++) {
      var px = c.x + Math.cos(c.a + side[i]) * 28, py = c.y + Math.sin(c.a + side[i]) * 28;
      var o = pushOut(px, py, 8);
      if (!o.hit) { st.player.x = px; st.player.y = py; placed = true; }
    }
    if (!placed) { var o2 = pushOut(c.x, c.y, 8); st.player.x = o2.x; st.player.y = o2.y; }
    c.drv = null; c.parked = true; c.v *= 0.3;
    rt.playerCar = null; st.player.car = null;
    BetonCore.emit(st, 'exitCar', {});
    return true;
  }
  /* Entrer dans une propriété (le joueur disparaît de la rue). */
  function enterProperty(st, pid) {
    if (!st.props[pid]) return false;
    if (st.player.car && !exitCar(st)) return false;
    var d = propDef(pid);
    st.rt.inside = pid; st.player.para = null;
    st.player.x = d.door.x; st.player.y = d.door.y;
    if (typeof BetonAction !== 'undefined') BetonAction.onEnterProperty(st, pid);
    BetonCore.emit(st, 'enterProp', { pid: pid });
    return true;
  }
  function leaveProperty(st) {
    if (!st.rt.inside) return;
    st.rt.inside = null;
    BetonCore.emit(st, 'leaveProp', {});
  }
  /* Durée de la roulade : le joueur est invulnérable tant que st.player.roule > 0. */
  var ROULE = 0.35;
  function pontonProche(x, y) {
    var dk = city().docks, best = dk[0], bd = 1e9; if (ILE) dk = dk.concat(ILE.docks);
    dk.forEach(function (d) { if (d.id.indexOf('dk') !== 0) return; var k = Math.hypot(d.x - x, d.y - y); if (k < bd) { bd = k; best = d; } });
    return best;
  }
  /* Une place à pied, sur la terre ferme : en pleine mer, le ponton le plus proche. */
  function aTerre(x, y) {
    var o = pushOut(x, y, 8), tx = Math.floor(o.x / T), ty = Math.floor(o.y / T);
    if (!solidTile(tx, ty)) return o;
    var b = pontonProche(x, y); return landNear(x, y) || landNear(b.x, b.y) || city().spawn;
  }
  /* Quitter son véhicule quoi qu'il arrive (départ d'un joueur coop) : au large, exitCar refuse. */
  function lacherVehicule(st) {
    if (!st.player.car || exitCar(st)) return;
    var c = st.rt.playerCar, l; if (!c) return;
    l = aTerre(c.x, c.y); c.drv = null; c.parked = true; c.v = 0; st.rt.playerCar = null; st.player.car = null; st.player.x = l.x; st.player.y = l.y;
  }
  function repecher(st, c) {
    var best = pontonProche(c.x, c.y);
    st.player.nauf = 0; c.dead = true; c.keep = false;
    c.drv = null; st.rt.playerCar = null; st.player.car = null;
    var l = landNear(best.x, best.y) || city().spawn; st.player.x = l.x; st.player.y = l.y;
    BetonCore.emit(st, 'repeche', { n: best.n });
  }
  function teleport(st, x, y) {
    if (st.player.car && !exitCar(st)) { st.rt.playerCar.drv = null; st.rt.playerCar = null; st.player.car = null; }
    st.rt.inside = null; st.player.para = null;
    var o = pushOut(x, y, 8);
    st.player.x = o.x; st.player.y = o.y;
  }

  /* ---------- circulation (feux, conduite et passants : module 9 « La rue » s'il est chargé) ---------- */
  function rueM() { return typeof BetonRue !== 'undefined' ? BetonRue : null; }
  function nodeXY(i) { return (i * P + 1) * T; }
  var DV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function lanePt(ni, nj, d) {
    var x = nodeXY(ni), y = nodeXY(nj), o = T / 2;
    if (d === 0) y += o; else if (d === 2) y -= o; else if (d === 1) x -= o; else x += o;
    return { x: x, y: y };
  }
  function spawnTraffic(st, px, py, near) {
    var R = BetonCore.rnd;
    for (var tries = 0; tries < 8; tries++) {
      var ni = Math.floor(R(st) * (NB + 1)), nj = Math.floor(R(st) * (NB + 1)), d = Math.floor(R(st) * 4);
      var ti = ni + DV[d][0], tj = nj + DV[d][1];
      if (ti < 0 || tj < 0 || ti > NB || tj > NB) continue;
      var f = R(st) * 0.8 + 0.1, a0 = lanePt(ni, nj, d), b0 = lanePt(ti, tj, d);
      var x = a0.x + (b0.x - a0.x) * f, y = a0.y + (b0.y - a0.y) * f, dd = Math.hypot(x - px, y - py);
      if (dd < (near ? 0 : 650) || dd > 1250) continue;
      return creerTrafic(st, ni, nj, d, x, y);
    }
    return null;
  }
  /* Une voiture d'habitant sur le tronçon qui part du carrefour (ni, nj) dans la direction d. */
  function creerTrafic(st, ni, nj, d, x, y) {
      var R = BetonCore.rnd, ti = ni + DV[d][0], tj = nj + DV[d][1];
      var dist = districtAt(x, y), roll = R(st), type;
      if (dist === 'villas') type = roll < 0.35 ? 'luxe' : roll < 0.6 ? 'sport' : 'berline';
      else if (dist === 'industrie' || dist === 'port') type = roll < 0.45 ? 'van' : roll < 0.7 ? 'muscle' : 'citadine';
      else type = roll < 0.34 ? 'citadine' : roll < 0.68 ? 'berline' : roll < 0.8 ? 'muscle' : roll < 0.88 ? 'moto' : roll < 0.95 ? 'van' : 'sport';
      if (dist === 'industrie' && roll > 0.92) type = 'camion';
      var c = makeCar(st, type, x, y, Math.atan2(DV[d][1], DV[d][0]), 'npc');
      c.nav = { i: ti, j: tj, d: d, next: -1 };
      c.v = 60 + R(st) * 40; c.cruise = 95 + R(st) * 40;
      return c;
  }
  function chooseNext(st, nav) {
    var opts = [];
    for (var d = 0; d < 4; d++) {
      if (d === (nav.d + 2) % 4) continue;
      var ti = nav.i + DV[d][0], tj = nav.j + DV[d][1];
      if (ti < 0 || tj < 0 || ti > NB || tj > NB) continue;
      opts.push(d); if (d === nav.d) { opts.push(d); opts.push(d); }
    }
    if (!opts.length) return (nav.d + 2) % 4;
    return opts[Math.floor(BetonCore.rnd(st) * opts.length)];
  }
  function stepNpcCar(st, c, dt) {
    if (rueM()) return rueM().conduire(st, c, dt);
    var nav = c.nav; if (!nav) { drive(c, 0, 0, true, dt); return; }
    var tp = lanePt(nav.i, nav.j, nav.d), dx = tp.x - c.x, dy = tp.y - c.y, dist = Math.hypot(dx, dy);
    if (nav.next < 0 && dist < 120) nav.next = chooseNext(st, nav);
    if (dist < 22) {
      nav.d = nav.next >= 0 ? nav.next : chooseNext(st, nav);
      nav.i += DV[nav.d][0]; nav.j += DV[nav.d][1]; nav.next = -1;
      tp = lanePt(nav.i, nav.j, nav.d); dx = tp.x - c.x; dy = tp.y - c.y;
      // viser d'abord la sortie du carrefour sur la nouvelle voie
    }
    var want = Math.atan2(dy, dx), diff = angDiff(want, c.a);
    var target = c.cruise || 110;
    if (nav.next >= 0 && nav.next !== nav.d && dist < 110) target = 55;
    if (Math.abs(diff) > 0.6) target = Math.min(target, 50);
    // obstacle devant
    var fx = Math.cos(c.a), fy = Math.sin(c.a), rt = st.rt, block = false, gene = 0;
    var evite = c.evite > 0; if (evite) c.evite -= dt; // contournement en cours : il ne freine qu'au dernier moment
    for (var i = 0; i < rt.cars.length && !block; i++) {
      var o = rt.cars[i]; if (o === c) continue;
      var ox = o.x - c.x, oy = o.y - c.y, fw = ox * fx + oy * fy, lat = Math.abs(-ox * fy + oy * fx);
      if (fw > 0 && fw < (evite ? 34 : 58) && lat < (evite ? 11 : 18)) { block = true; gene = -ox * fy + oy * fx; }
    }
    if (!block && !st.rt.inside && !st.player.car) {
      var px = st.player.x - c.x, py = st.player.y - c.y, pf = px * fx + py * fy, pl = Math.abs(-px * fy + py * fx);
      if (pf > 0 && pf < 52 && pl < 16) { block = true; c.horn = 1; }
    }
    if (block) target = 0;
    var thr = c.v < target ? 0.7 : (c.v > target + 15 ? -0.8 : 0);
    if (target === 0 && c.v < 8) thr = 0;
    var vir = diff * 2.4;
    if (evite) {
      if (c.evR > 0) { c.evR -= dt; thr = -0.7; target = 1; vir = -angDiff(c.evA, c.a) * 2; } // recule droit pour se donner de la place
      else { // se décale d'une voie, puis longe l'obstacle parallèlement à la rue
        var dec = (-(c.x - c.evX) * Math.sin(c.evA) + (c.y - c.evY) * Math.cos(c.evA)) * c.evC;
        vir = angDiff(c.evA + c.evC * Math.max(-0.4, Math.min(0.8, (34 - dec) / 24)), c.a) * 3;
        if (!block) { target = 75; thr = c.v < 75 ? 0.7 : 0; }
      }
    }
    drive(c, thr, Math.max(-1, Math.min(1, vir)), target === 0 && c.v < 20 && !(c.pousse > 0), dt);
    if (c.pousse > 0) c.pousse -= dt;
    if (block) c.stuck = (c.stuck || 0) + dt; else if (!evite) c.stuck = 0;
    // bloqué trop longtemps : il recule un peu puis double par le côté libre
    if (block && !evite && c.stuck > 1.8 + (c.id % 4) * 0.5) { c.evite = 4.6; c.evR = 1.1; c.evX = c.x; c.evY = c.y; c.evA = Math.round(c.a / (Math.PI / 2)) * (Math.PI / 2); c.evC = gene > 3 ? -1 : gene < -3 ? 1 : -1; }
  }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

  /* ---------- piétons civils ---------- */
  function spawnPed(st, px, py, near) {
    var R = BetonCore.rnd;
    for (var tries = 0; tries < 8; tries++) {
      var bx = Math.floor(R(st) * NB), by = Math.floor(R(st) * NB);
      if (blockDistrict(bx, by) === 'port' && (bx === 7 && by >= 6 || bx === 6 && by === 7)) continue;
      var s = R(st) * ringLen(), p = ringPos(bx, by, s), dd = Math.hypot(p.x - px, p.y - py);
      if (dd < (near ? 0 : 560) || dd > 1150) continue;
      return creerPassant(st, bx, by, s, p.x, p.y);
    }
    return null;
  }
  /* Un passant à cet endroit du trottoir : habitant, ou membre d'une bande selon le quartier. */
  function creerPassant(st, bx, by, s, x, y) {
      var R = BetonCore.rnd, kind = 'civ', dist = blockDistrict(bx, by);
      if ((dist === 'port' || dist === 'banlieue') && R(st) < 0.16 && !(rueM() && rueM().bandes(st, x, y))) kind = 'gang';
      var ped = makePed(st, kind, x, y, { bx: bx, by: by, s: s });
      if (kind === 'gang') { ped.col = dist === 'port' ? '#1F8A70' : '#8E2DE2'; ped.gang = dist === 'port' ? 'requins' : 'viperes'; ped.hp = ped.maxhp = 50; ped.spd = 28; }
      if (rueM()) rueM().naitre(st, ped);
      return ped;
  }
  function stepCiv(st, p, dt) {
    var R = BetonCore.rnd;
    if (rueM() && rueM().pieton(st, p, dt)) return;
    p.t += dt;
    if (p.mode === 'ko') {
      p.ko -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
      var o0 = pushOut(p.x, p.y, 7); p.x = o0.x; p.y = o0.y;
      if (p.ko <= 0) { p.mode = 'flee'; p.fear = 4; p.hp = p.maxhp * 0.6; }
      return;
    }
    if (p.mode === 'ring') {
      p.s += p.dir * p.spd * dt;
      var rp = ringPos(p.bx, p.by, p.s);
      p.a = rp.a + (p.dir < 0 ? Math.PI : 0); p.x = rp.x; p.y = rp.y;
      if (R(st) < dt * 0.02) p.dir = -p.dir;
      return;
    }
    if (p.mode === 'flee') {
      p.fear -= dt;
      var ax = p.x - (p.fx != null ? p.fx : st.player.x), ay = p.y - (p.fy != null ? p.fy : st.player.y), al = Math.hypot(ax, ay) || 1;
      p.vx = ax / al * 115; p.vy = ay / al * 115;
      if (p.fear <= 0) { p.mode = 'return'; p.fx = p.fy = null; }
    } else if (p.mode === 'return') {
      var rn = ringNearest(p.x, p.y), tp = ringPos(rn.bx, rn.by, rn.s), dx = tp.x - p.x, dy = tp.y - p.y, dl = Math.hypot(dx, dy);
      if (dl < 6) { p.mode = 'ring'; p.bx = rn.bx; p.by = rn.by; p.s = rn.s; return; }
      p.vx = dx / dl * p.spd * 1.4; p.vy = dy / dl * p.spd * 1.4;
      p.stuckT = (p.stuckT || 0) + dt;
      if (p.stuckT > 12) { p.x = tp.x; p.y = tp.y; p.stuckT = 0; }
    } else if (p.mode === 'dodge') {
      p.fear -= dt; p.vx *= 0.92; p.vy *= 0.92;
      if (p.fear <= 0) { p.mode = 'flee'; p.fear = 2; }
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.vx || p.vy) p.a = Math.atan2(p.vy, p.vx);
    var o = pushOut(p.x, p.y, 7); p.x = o.x; p.y = o.y;
  }
  function scare(st, x, y, r) {
    var peds = st.rt.peds;
    for (var i = 0; i < peds.length; i++) {
      var p = peds[i];
      if (p.kind !== 'civ' || p.mode === 'ko' || p.ami || p.fare) continue;
      if (Math.hypot(p.x - x, p.y - y) < r) { p.mode = 'flee'; p.fear = 3 + BetonCore.rnd(st) * 3; p.fx = x; p.fy = y; }
    }
  }

  /* ---------- collisions voitures ↔ voitures / piétons ---------- */
  function masse(c) { var C = CARS[c.type] || CARS.berline; return C.len * C.wid * (C.boat ? 1.2 : 1); }
  function collideCars(st) {
    var cars = st.rt.cars;
    for (var i = 0; i < cars.length; i++) for (var j = i + 1; j < cars.length; j++) {
      var a = cars[i], b = cars[j], ra = carRadius(a), rb = carRadius(b);
      if ((a.h > 0 || b.h > 0) && Math.abs(vol(a) - vol(b)) > 16) continue; // l'un passe au-dessus de l'autre
      if (a.drv === 'remorque' || b.drv === 'remorque') continue;
      var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, rr = ra * 0.8 + rb * 0.8;
      if (d2 >= rr * rr || d2 < 0.01) continue;
      var d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ma = masse(a), mb = masse(b), push = rr - d;
      var pa = mb / (ma + mb), pb = ma / (ma + mb);
      a.x -= nx * push * pa; a.y -= ny * push * pa; b.x += nx * push * pb; b.y += ny * push * pb;
      var jo0 = a.drv === 'player' ? a : b.drv === 'player' ? b : null;
      // choc le long de la ligne des centres : chacun encaisse selon sa masse, sans perdre son élan de côté
      var fa = [Math.cos(a.a), Math.sin(a.a)], fb = [Math.cos(b.a), Math.sin(b.a)];
      var rel = (a.v * fa[0] - (a.vs || 0) * fa[1]) * nx + (a.v * fa[1] + (a.vs || 0) * fa[0]) * ny - (b.v * fb[0] - (b.vs || 0) * fb[1]) * nx - (b.v * fb[1] + (b.vs || 0) * fb[0]) * ny;
      var elan = jo0 === a ? a.v * (fa[0] * nx + fa[1] * ny) : jo0 === b ? -b.v * (fb[0] * nx + fb[1] * ny) : 0; // part du joueur dans le choc, avant le rebond
      if (rel > 0) {
        var ia = -rel * 1.1 * pa, ib = rel * 1.1 * pb;
        a.v += ia * (nx * fa[0] + ny * fa[1]); a.vs = (a.vs || 0) + ia * (-nx * fa[1] + ny * fa[0]) * 0.6;
        b.v += ib * (nx * fb[0] + ny * fb[1]); b.vs = (b.vs || 0) + ib * (-nx * fb[1] + ny * fb[0]) * 0.6;
      }
      // une voiture presque arrêtée glisse hors du chemin du joueur
      var jo = a.drv === 'player' ? a : b.drv === 'player' ? b : null, au = jo === a ? b : a;
      if (jo && Math.abs(jo.v) > 0.5 && Math.abs(au.v) < 90 && au.drv !== 'boss') {
        var sens = jo.v > 0 ? 1 : -1, jx = Math.cos(jo.a) * sens, jy = Math.sin(jo.a) * sens, ax = au.x - jo.x, ay = au.y - jo.y;
        if (ax * jx + ay * jy > 0) { au.pousse = 0.5; var cote = -ax * jy + ay * jx >= 0 ? 1 : -1, gl = 1.1 * Math.max(0.75, Math.min(1.4, masse(jo) / masse(au))); au.x += -jy * cote * gl; au.y += jx * cote * gl; }
      }
      if (rel > 90) {
        var dmg = (rel - 90) * 0.08;
        a.hp = Math.max(0, a.hp - dmg * (a.drv === 'player' ? TOLE : 1)); b.hp = Math.max(0, b.hp - dmg * (b.drv === 'player' ? TOLE : 1));
        if (a.drv === 'player' || b.drv === 'player') {
          BetonCore.emit(st, 'crash', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, f: Math.min(1, rel / 300) });
          var other = a.drv === 'player' ? b : a;
          if (other.drv === 'cop' && elan > rel * 0.5 && typeof BetonAction !== 'undefined') BetonAction.crime(st, 'ram');
          if (other.drv === 'npc') { other.nav = null; other.drv = 'npc'; other.angry = 3; }
        }
      }
    }
  }
  function carHitsPeds(st, c) {
    var sp = Math.abs(c.v); if (sp < 45 || vol(c) > 12) return;
    var peds = st.rt.peds, R = BetonCore.rnd, r = carRadius(c) + 6, fx = Math.cos(c.a), fy = Math.sin(c.a);
    for (var i = 0; i < peds.length; i++) {
      var p = peds[i]; if (p.mode === 'ko' || p.ami || p.fare) continue;
      var dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
      if (c.drv === 'npc' && d < r + 40 && Math.abs(-dx * fy + dy * fx) > (CARS[c.type] || CARS.berline).wid / 2 + 7) continue; // la circulation ordinaire ne fait pas sursauter le trottoir
      // esquive anticipée
      if (d < r + 40 && d > r && p.mode !== 'dodge' && p.kind === 'civ' && dx * fx + dy * fy > 0 && !p.triedDodge) {
        p.triedDodge = true;
        if (R(st) < 0.7) {
          var side = (-dx * fy + dy * fx) > 0 ? 1 : -1;
          p.mode = 'dodge'; p.fear = 0.6; p.vx = -fy * side * 260; p.vy = fx * side * 260;
        }
      }
      if (d < r && c.drv === 'npc' && p.kind === 'civ' && !c.flee && !(c.cruise > 170) && rueM()) { // la circulation ordinaire ne renverse personne : un habitant qui fuit sur la chaussée saute de côté
        var cb = (-dx * fy + dy * fx) > 0 ? 1 : -1; p.mode = 'dodge'; p.fear = 0.5; p.vx = -fy * cb * 260; p.vy = fx * cb * 260; c.v *= 0.8; continue;
      }
      if (d < r) {
        p.mode = 'ko'; p.ko = 6; p.hp = 0; p.vx = fx * sp * 0.8; p.vy = fy * sp * 0.8;
        BetonCore.emit(st, 'hit', { x: p.x, y: p.y, kind: p.kind });
        if (c.drv === 'player' && typeof BetonAction !== 'undefined') BetonAction.crime(st, p.kind === 'cop' ? 'copassault' : 'hitped');
        c.v *= 0.9;
      }
      if (d > r + 80) p.triedDodge = false;
    }
  }

  /* ---------- pas de simulation de la ville ---------- */
  /* phase : 'me' = joueur courant seulement, 'world' = reste de la ville, absent = les deux (solo). */
  function step(st, dt, input, phase) {
    var rt = st.rt, pl = st.player, i;
    city();
    if (phase !== 'world') stepMe(st, dt, input);
    if (phase !== 'me') stepWorld(st, dt);
  }
  /* positions de tous les joueurs (coop) ou du seul joueur (solo) */
  function anchors(st) { return st.rt.anchors && st.rt.anchors.length ? st.rt.anchors : [ancre(st.player, st.rt)]; }
  /* Repère complet d'un joueur : position, direction, en voiture ?, à l'intérieur ?, en mer ? */
  function ancre(pl, live) {
    var pc = pl.car && live && live.playerCar;
    return { x: pc ? pc.x : pl.x, y: pc ? pc.y : pl.y, a: pc ? pc.a : pl.a, car: !!pc, dedans: !!(live && live.inside), mer: !!(pc && ((CARS[pc.type] || {}).boat || (CARS[pc.type] || {}).vol)) || !!ILE && (pc ? pc.x : pl.x) > (ILE.x0 - 8) * T, h: pc ? pc.h || 0 : pl.para ? pl.para.h : 0 };
  }
  function distAll(st, x, y) { var a = anchors(st), b = 1e9; for (var i = 0; i < a.length; i++) b = Math.min(b, Math.hypot(a[i].x - x, a[i].y - y)); return b; }
  function stepMe(st, dt, input) {
    var rt = st.rt, pl = st.player;
    input = input || {};
    // voiture du joueur (après chargement)
    if (pl.car && !rt.playerCar) {
      var pc = makeCar(st, pl.car.type, pl.x, pl.y, pl.a, 'player');
      pc.col = pl.car.col || pc.col; pc.hp = pl.car.hp != null ? pl.car.hp : pc.hp; pc.pris = true; if (pl.car.look) pc.look = pl.car.look;
      if (pl.car.cm) pc.cm = pl.car.cm;
      if (pl.car.h > 0 && CARS[pc.type] && CARS[pc.type].vol) { pc.h = pl.car.h; pc.v = CARS[pc.type].v * 0.8; } // partie enregistrée en plein vol
      rt.playerCar = pc;
    }
    var mx = input.mx || 0, my = input.my || 0, ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; ml = 1; }
    if (!rt.inside) {
      if (input.enter) {
        if (pl.car) exitCar(st);
        else if (!pl.para) { var nc = nearCar(st); if (nc) enterCar(st, nc); }
      }
      if (pl.car && rt.playerCar) {
        var c = rt.playerCar, thr, steer;
        if (input.abs && ml > 0.15) { // joystick : direction absolue
          var want = Math.atan2(my, mx), diff = angDiff(want, c.a);
          if (Math.abs(diff) > 2.3 && c.v < 40) { // recule ; au-delà d'une seconde, la marche arrière devient un demi-tour
            c.recul = (c.recul || 0) + dt; thr = -ml; steer = c.recul > 1.1 ? Math.sign(diff) : -Math.sign(diff);
          }
          else { if (c.v > 5) c.recul = 0; thr = ml * (Math.abs(diff) > 1.7 ? 0.3 : 1); steer = Math.max(-1, Math.min(1, diff * 2)); }
          if (c.v < -5) steer = -steer;
        } else { thr = -(input.my || 0); steer = input.mx || 0; if (input.brake) thr = -1; }
        // nitro (améliorations du garage)
        if (c.cm && c.cm.nitro) {
          if (c.n2o == null) c.n2o = 1;
          if (input.nitro && c.n2o > 0.05 && c.v > 40) { c.boost = 1; c.n2o = Math.max(0, c.n2o - dt * 0.35); }
          else { c.boost = 0; c.n2o = Math.min(1, c.n2o + dt * 0.08); }
        } else c.boost = 0;
        // aide à la trajectoire : volant lâché dans une rue, la voiture se remet doucement droite
        if (Math.abs(steer) < 0.12 && !input.hb && c.v > 90 && !(CARS[c.type] || {}).boat && tileAt(c.x, c.y) === ROAD) {
          var axe = Math.round(c.a / (Math.PI / 2)) * (Math.PI / 2), ec = axe - c.a;
          if (Math.abs(ec) < 0.2) c.a += ec * Math.min(1, dt * 2.2);
        }
        if (!large() || !large().piloter(st, c, thr, steer, input, dt)) { // vol et sauts : m8-large.js
          drive(c, thr, steer, !!input.hb, dt, carMods(st, c));
          carWalls(st, c);
        }
        if (rt.playerCar !== c) return;
        pl.x = c.x; pl.y = c.y; pl.a = c.a;
        pl.car.hp = c.hp;
        if (c.hp <= 0 && !c.burnT) { c.burnT = 4; BetonCore.emit(st, 'carDead', { x: c.x, y: c.y }); exitCar(st); }
        // bateau en panne au large : la vedette de secours ramène au ponton (jamais bloqué)
        else if (c.hp <= 0 && pl.car && ((CARS[c.type] || {}).boat || (CARS[c.type] || {}).vol)) { pl.nauf = (pl.nauf || 0) + dt; if (pl.nauf > 3) repecher(st, c); }
      } else if (pl.para && large()) large().parachuter(st, input, dt);
      else {
        var spd = input.sprint ? 185 : 115;
        // esquive : touche dédiée, ou deux appuis rapprochés sur Sprint
        var esq = !!input.esquive;
        if (input.sprint && !pl.spOn) { if (pl.tapT > 0) esq = true; pl.tapT = 0.32; }
        pl.spOn = !!input.sprint; pl.tapT = Math.max(0, (pl.tapT || 0) - dt); pl.esqCd = Math.max(0, (pl.esqCd || 0) - dt);
        if (esq && pl.esqCd <= 0) {
          var ea = ml > 0.1 ? Math.atan2(my, mx) : pl.a;
          pl.roule = ROULE; pl.ra = ea; pl.esqCd = 0.85; if (rt.arrest) rt.arrest *= 0.25;
          BetonCore.emit(st, 'esquive', { x: pl.x, y: pl.y, a: ea });
        }
        if (pl.roule > 0) {
          pl.roule = Math.max(0, pl.roule - dt);
          mx = Math.cos(pl.ra); my = Math.sin(pl.ra); ml = 1; spd = 160 + 170 * (pl.roule / ROULE);
        }
        pl.x += mx * spd * dt; pl.y += my * spd * dt;
        if (pl.roule > 0) pl.a = pl.ra;
        else if (input.aiming && input.face != null) pl.a = input.face;
        else if (ml > 0.1) pl.a = Math.atan2(my, mx);
        var o = pushOut(pl.x, pl.y, 8); pl.x = o.x; pl.y = o.y;
        pl.moving = ml > 0.1 ? ml * (input.sprint ? 1.6 : 1) : 0;
      }
    }
    // GPS
    rt.gpsT -= dt;
    if (st.waypoint && rt.gpsT <= 0) {
      rt.gpsT = 1;
      var p0 = playerPos(st);
      rt.gps = route(p0.x, p0.y, st.waypoint.x, st.waypoint.y);
      if (rt.gps.d < 50 && !st.waypoint.keep) { st.waypoint = null; rt.gps = null; BetonCore.emit(st, 'arrived', {}); }
    } else if (!st.waypoint) rt.gps = null;
  }
  function stepWorld(st, dt) {
    var rt = st.rt, i;
    // voitures non joueur
    for (i = 0; i < rt.cars.length; i++) {
      var car = rt.cars[i];
      car.t += dt;
      if (car.burnT) car.burnT -= dt;
      if (car.h > 0 && car.drv !== 'player' && large()) { large().planer(st, car, dt); continue; } // engin lâché en l'air
      if (car.drv === 'npc') { stepNpcCar(st, car, dt); carWalls(st, car); if (!car.keep && !car.mission) if (car.stuck > 8 && distAll(st, car.x, car.y) > 620 || car.stuck > 18 && (car.stuck > 60 || !rueM() || !rueM().vu(st, car.x, car.y, 900))) car.dead = true; }
      else if (car.drv === null) { if (car.pousse > 0) car.pousse -= dt; drive(car, 0, 0, !(car.pousse > 0), dt); carWalls(st, car); }
      if ((car.drv === 'npc' || car.drv === 'player' || car.drv === 'cop' || car.drv === 'ally' || car.drv === 'racer' || car.drv === 'boss') && !(CARS[car.type] || {}).boat) carHitsPeds(st, car);
    }
    collideCars(st);
    // piétons civils (les flics et gangs sont gérés par le module 4)
    for (i = 0; i < rt.peds.length; i++) {
      var p = rt.peds[i];
      if (p.kind === 'civ' || (p.kind === 'gang' && !p.hostile) || p.mode === 'ko') {
        if (p.mode === 'etourdi') { p.t += dt; p.etourdi -= dt; if (p.etourdi <= 0) p.mode = p.guard ? 'guard' : 'flee'; continue; }
        stepCiv(st, p, dt);
      }
    }
    // population autour du joueur
    rt.spawnT -= dt;
    if (rt.spawnT <= 0) {
      rt.spawnT = 0.4;
      var anc = anchors(st), pp = anc[Math.floor(st.t * 2.5) % anc.length], lt = light(st.clock), first = !rt.populated;
      var civs = 0, traffic = 0;
      rt.peds = rt.peds.filter(function (q) {
        var far = distAll(st, q.x, q.y) > 1450 && !q.keep;
        if (!far && q.kind !== 'cop') civs++;
        return !far && !q.dead;
      });
      rt.cars = rt.cars.filter(function (q) {
        if (q.drv === 'player') return true;
        var far = distAll(st, q.x, q.y) > 1550 && !q.keep;
        if (q.burnT != null && q.burnT < -20 && distAll(st, q.x, q.y) > 600) return false;
        if (!far && q.drv === 'npc') traffic++;
        return !far && !q.dead;
      });
      if (rueM()) { rueM().peupler(st, first, civs, traffic); civs = traffic = 1e9; } // naissances hors de vue, près des joueurs
      var wantPeds = lt.night ? 18 : 28, wantCars = lt.night ? 12 : 16;
      var nP = first ? 22 : 2, nC = first ? 12 : 1;
      for (i = 0; i < nP && civs < wantPeds; i++) if (spawnPed(st, pp.x, pp.y, first)) civs++;
      for (i = 0; i < nC && traffic < wantCars; i++) if (spawnTraffic(st, pp.x, pp.y, first)) traffic++;
      // voitures garées devant les lieux
      var cc = city();
      for (i = 0; i < cc.parking.length; i++) {
        var pk = cc.parking[i], dpk = distAll(st, pk.x, pk.y);
        if (dpk < 1000 && dpk > (first ? 0 : 420) && (first || !rueM() || !rueM().vu(st, pk.x, pk.y, 1000))) {
          var used = false;
          for (var k = 0; k < rt.cars.length; k++) if (rt.cars[k].spot === pk.id) { used = true; break; }
          if (!used && (!rt.spotT || !rt.spotT[pk.id] || st.t > rt.spotT[pk.id])) {
            var R = BetonCore.rnd, tp = ['citadine', 'berline', 'muscle', 'van', 'moto'][Math.floor(R(st) * 5)];
            var pcar = makeCar(st, tp, pk.x, pk.y, pk.a, null, { spot: pk.id, parked: true });
            rt.spotT = rt.spotT || {}; rt.spotT[pk.id] = st.t + 60;
            pcar.col = CAR_COLS[Math.floor(R(st) * CAR_COLS.length)];
          }
        }
      }
      // bateaux amarrés aux pontons
      if (ILE) ILE.peupler(st, first, distAll);
      for (i = 0; i < cc.docks.length; i++) {
        var dk = cc.docks[i], ddk = distAll(st, dk.x, dk.y);
        if (ddk > 1100 || ddk < (first ? 0 : 380)) continue;
        var usedB = false;
        for (var kb = 0; kb < rt.cars.length; kb++) if (rt.cars[kb].spot === dk.id) { usedB = true; break; }
        if (!usedB && (!rt.spotT || !rt.spotT[dk.id] || st.t > rt.spotT[dk.id])) {
          makeCar(st, 'bateau', dk.x, dk.y, dk.a, null, { spot: dk.id, parked: true, col: '#F5F1E8' });
          rt.spotT = rt.spotT || {}; rt.spotT[dk.id] = st.t + 45;
        }
      }
      rt.populated = true;
    }
  }

  return {
    ROULE: ROULE, T: T, P: P, NB: NB, W: W, H: H, ROAD: ROAD, WALK: WALK, GRASS: GRASS, BUILD: BUILD, WATER: WATER, PLAZA: PLAZA,
    DISTRICTS: DISTRICTS, DLIST: DLIST, CARS: CARS, PLACES: PLACES,
    city: city, tileAt: tileAt, solidTile: solidTile, districtAt: districtAt, pushOut: pushOut, los: los,
    flowField: flowField, flowStep: flowStep, route: route, light: light, ringPos: ringPos,
    makePed: makePed, makeCar: makeCar, drive: drive, carWalls: carWalls, carRadius: carRadius, angDiff: angDiff, scare: scare,
    initState: initState, beforeSave: beforeSave, afterLoad: afterLoad, propDef: propDef, playerPos: playerPos,
    nearPlace: nearPlace, nearCar: nearCar, enterCar: enterCar, exitCar: exitCar, enterProperty: enterProperty, leaveProperty: leaveProperty,
    teleport: teleport, step: step, distAll: distAll, stepCiv: stepCiv, lanePt: lanePt, nodeXY: nodeXY,
    carMods: carMods, poserIle: poserIle, tuileIle: tuileIle, relief: relief, vol: vol, solidVol: solidVol, horsMer: horsMer,
    setGrip: setGrip, solidBoat: solidBoat, landNear: landNear, aTerre: aTerre, lacherVehicule: lacherVehicule, anchors: anchors, ancre: ancre, ringNearest: ringNearest, blockDistrict: blockDistrict, chooseNext: chooseNext, creerPassant: creerPassant, creerTrafic: creerTrafic
  };
})();
