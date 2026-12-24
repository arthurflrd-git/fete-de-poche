/* Déménageurs du Chaos — règles pures (hôte) : physique des meubles, porteurs, portes, événements, robots.
 * Repère : x vers la droite, z vers le bas de l'écran, en mètres, coin haut gauche de la carte en (0, 0). Angle a : 0 = regarde +z. */
(function (global) {
  'use strict';
  var Math = global.Math, isFinite = global.isFinite, Float32Array = global.Float32Array; // références locales : nettement plus rapide
  var R = 0.3, GRIP = 0.37, CD_S = 3.2, SUB = 3, CELL = 0.5;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }

  /* ================================ meubles ================================
   * p : boîtes [cx, cz, demi-largeur, demi-profondeur] ou ['o', rayon] ; m : masse ; q : porteurs ; v : valeur ; f : fragilité (0 = incassable)
   * slip : échappe des mains après n s ; ice : glisse au sol ; leak : fuit quand on le cogne ; boing : rebondit ; roam : se promène ; home : retourne à sa place */
  var ITEMS = {
    canape: { n: 'Canapé en L', p: [[0, -0.35, 1.1, 0.4], [-0.7, 0.4, 0.4, 0.38]], m: 2.6, q: 2, v: 90, f: 0.15 },
    piano: { n: 'Piano à queue', p: [[-0.35, 0, 0.6, 0.72], [0.55, -0.17, 0.35, 0.5]], m: 3.4, q: 2, big: 1, v: 160, f: 0.6 },
    aquarium: { n: 'Aquarium', p: [[0, 0, 0.72, 0.38]], m: 2.2, q: 2, v: 120, f: 1.1, leak: 1 },
    armoire: { n: 'Armoire normande', p: [[0, 0, 0.8, 0.4]], m: 2.6, q: 2, v: 80, f: 0.3 },
    frigo: { n: 'Frigo givré', p: [[0, 0, 0.5, 0.45]], m: 2.4, q: 2, v: 95, f: 0.35, ice: 1 },
    baignoire: { n: 'Baignoire pleine', p: [[0, 0, 0.92, 0.45]], m: 2.8, q: 2, v: 85, f: 0.2, ice: 1, leak: 1 },
    billard: { n: 'Billard', p: [[0, 0, 1.1, 0.62]], m: 3.2, q: 2, big: 1, v: 140, f: 0.25 },
    coffre: { n: 'Coffre-fort', p: [[0, 0, 0.45, 0.45]], m: 3.6, q: 2, big: 1, v: 150, f: 0 },
    cercueil: { n: 'Lit de vampire', p: [[0, 0, 1.0, 0.42]], m: 2.4, q: 2, v: 100, f: 0.25 },
    matelas: { n: 'Matelas', p: [[0, 0, 1.0, 0.62]], m: 0.9, q: 1, v: 40, f: 0, boing: 1 },
    mamie: { n: 'Mamie et son fauteuil', p: [[0, 0, 0.48, 0.48]], m: 1.2, q: 1, v: 100, f: 0.5, home: 1 },
    tapis: { n: 'Tapis roulé', p: [[0, 0, 1.15, 0.2]], m: 0.7, q: 1, v: 35, f: 0 },
    tele: { n: 'Télé', p: [[0, 0, 0.6, 0.2]], m: 0.6, q: 1, v: 75, f: 1.2 },
    lustre: { n: 'Lustre', p: [['o', 0.48]], m: 0.5, q: 1, v: 80, f: 1.7 },
    horloge: { n: 'Horloge', p: [[0, 0, 0.34, 0.3]], m: 0.9, q: 1, v: 60, f: 0.8 },
    plante: { n: 'Plante carnivore', p: [['o', 0.3]], m: 0.5, q: 1, v: 30, f: 0.5 },
    cactus: { n: 'Cactus', p: [['o', 0.3]], m: 0.5, q: 1, v: 40, f: 0.3, slip: 3.2 },
    glace: { n: 'Statue de glace', p: [['o', 0.36]], m: 0.8, q: 1, v: 70, f: 1, slip: 4, ice: 1 },
    lampe: { n: 'Lampadaire', p: [['o', 0.25]], m: 0.3, q: 1, v: 25, f: 0.9 },
    table: { n: 'Table ronde', p: [['o', 0.6]], m: 0.8, q: 1, v: 35, f: 0.1 },
    carton: { n: 'Carton', p: [[0, 0, 0.34, 0.3]], m: 0.4, q: 1, v: 20, f: 0.4 },
    aspi: { n: 'Aspirateur robot', p: [['o', 0.28]], m: 0.4, q: 1, v: 45, f: 0.3, roam: 1 },
    nain: { n: 'Nain de jardin', p: [['o', 0.24]], m: 0.4, q: 1, v: 30, f: 0.8 }
  };
  var KEYS = Object.keys(ITEMS);
  KEYS.forEach(function (k, i) {
    var I = ITEMS[k], far = 0, x0 = 9, x1 = -9, z0 = 9, z1 = -9; I.i = i; I.k = k;
    I.poly = I.p.map(function (b) {
      var o = []; if (b[0] === 'o') { for (var j = 0; j < 8; j++) { var a = (j + 0.5) * Math.PI / 4; o.push([Math.cos(a) * b[1] * 1.04, Math.sin(a) * b[1] * 1.04]); } } else o = [[b[0] - b[2], b[1] - b[3]], [b[0] + b[2], b[1] - b[3]], [b[0] + b[2], b[1] + b[3]], [b[0] - b[2], b[1] + b[3]]];
      o.forEach(function (q) { far = Math.max(far, hyp(q[0], q[1])); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }); return o;
    });
    I.R = far; I.hx = (x1 - x0) / 2; I.hz = (z1 - z0) / 2; I.half = Math.min(I.hx, I.hz); I.long = I.hx > I.hz * 1.25; I.inert = (4 * I.hx * I.hx + 4 * I.hz * I.hz) / 12;
  });

  /* ================================ maisons ================================
   * w : murs [x0, z0, x1, z1] (axes) ; low : muret qu'on peut survoler ; d : portes [x, z, sens, largeur] ; f : fenêtres idem
   * s : emplacements des meubles [x, z, angle] ; L : sols [x0, z0, x1, z1, style] ; tr : camion (x min, x max, z du bord) */
  var MAPS = {
    appart: { n: 'Le petit appart', tip: 'Un seul palier, zéro patience', W: 11, D: 13.6, tr: [3, 8, 11.7],
      w: [[0.5, 0.4, 10.5, 0.4], [0.5, 0.4, 0.5, 9.4], [10.5, 0.4, 10.5, 9.4], [0.5, 9.4, 10.5, 9.4], [0.5, 4.7, 10.5, 4.7], [6, 0.4, 6, 4.7], [7, 4.7, 7, 9.4]],
      d: [[3.25, 4.7, 'h', 1.7], [8.75, 4.7, 'h', 1.7], [7, 6.75, 'v', 1.8], [8.75, 9.4, 'h', 2]], f: [[3.25, 9.4, 'h', 2.2]],
      L: [[0.5, 0.4, 6, 4.7, 'moquette'], [6, 0.4, 10.5, 4.7, 'carreaux'], [0.5, 4.7, 7, 9.4, 'parquet'], [7, 4.7, 10.5, 9.4, 'tapis']],
      s: [[1.7, 1.5, 0], [4.6, 1.3, 0], [1.6, 3.6, 1.57], [4.9, 3.5, 0], [7.2, 1.3, 0], [9.5, 1.5, 1.57], [9.6, 3.6, 0], [1.6, 6, 0], [1.6, 8.2, 1.57], [4, 6.2, 0], [5.6, 8.3, 0], [3.7, 8.2, 0], [9.6, 6, 1.57]],
      it: ['canape', 'armoire', 'matelas', 'tele', 'frigo', 'baignoire', 'mamie', 'plante', 'carton', 'lampe', 'tapis', 'aquarium', 'aspi', 'table', 'cactus', 'piano'], ev: ['voisin', 'flaque', 'chat', 'camion', 'courant', 'voisin'] },
    jardin: { n: 'La maison au jardin', tip: 'Attention à la mare', W: 11, D: 14, tr: [2.9, 8.1, 12.1], pond: [[5.4, 8.1, 0.75]],
      w: [[0.5, 0.4, 10.5, 0.4], [0.5, 0.4, 0.5, 6.4], [10.5, 0.4, 10.5, 6.4], [0.5, 6.4, 10.5, 6.4], [4.4, 0.4, 4.4, 6.4], [4.4, 3.2, 10.5, 3.2]],
      low: [[0.5, 6.4, 0.5, 9.9], [10.5, 6.4, 10.5, 9.9], [0.5, 9.9, 10.5, 9.9]], gate: [[3.25, 9.9, 'h', 2.2], [7.75, 9.9, 'h', 2.2]],
      d: [[2.25, 6.4, 'h', 1.8], [7.75, 6.4, 'h', 2.2], [4.4, 4.75, 'v', 1.8], [7.25, 3.2, 'h', 1.8]], f: [[9.75, 6.4, 'h', 1.2], [4.4, 1.75, 'v', 1.4]],
      L: [[0.5, 0.4, 4.4, 6.4, 'parquet'], [4.4, 0.4, 10.5, 3.2, 'carreaux'], [4.4, 3.2, 10.5, 6.4, 'tapis'], [0.5, 6.4, 10.5, 9.9, 'pelouse']],
      s: [[1.7, 1.4, 0], [3.4, 2.7, 1.57], [1.5, 4.9, 1.57], [1.4, 3.1, 0], [5.6, 1.5, 0], [9.4, 1.4, 0], [9.5, 4.9, 1.57], [5.8, 4.3, 0], [1.7, 8.5, 0], [9.3, 8.6, 0], [7.6, 1.3, 0]],
      it: ['nain', 'matelas', 'billard', 'table', 'nain', 'canape', 'tele', 'cactus', 'armoire', 'mamie', 'baignoire', 'aspi', 'plante', 'frigo', 'tapis', 'horloge', 'carton', 'aquarium'], ev: ['arrosage', 'chat', 'voisin', 'camion', 'arrosage', 'courant'] },
    manoir: { n: 'Le manoir hanté', tip: 'Les portes claquent toutes seules', W: 11.5, D: 13.8, tr: [3.2, 8.3, 11.9],
      w: [[0.4, 0.4, 11.1, 0.4], [0.4, 0.4, 0.4, 9.5], [11.1, 0.4, 11.1, 9.5], [0.4, 9.5, 11.1, 9.5], [4.1, 0.4, 4.1, 9.5], [7.4, 0.4, 7.4, 9.5], [0.4, 4.7, 4.1, 4.7], [7.4, 5.2, 11.1, 5.2]],
      d: [[4.1, 2.75, 'v', 1.8], [4.1, 6.75, 'v', 1.8], [7.4, 3.25, 'v', 1.8], [7.4, 7.25, 'v', 1.8], [5.75, 9.5, 'h', 2.3]], f: [[2.25, 9.5, 'h', 2], [9.25, 9.5, 'h', 2]],
      L: [[0.4, 0.4, 4.1, 4.7, 'parquet'], [0.4, 4.7, 4.1, 9.5, 'moquette'], [4.1, 0.4, 7.4, 9.5, 'damier'], [7.4, 0.4, 11.1, 5.2, 'moquette'], [7.4, 5.2, 11.1, 9.5, 'parquet']],
      s: [[1.7, 1.4, 0], [1.4, 3.4, 1.57], [1.6, 6, 0], [1.5, 8.1, 0], [3.1, 8.4, 0], [5.75, 1.5, 0], [9.8, 1.4, 0], [9.9, 4, 0], [8.4, 1.5, 1.57], [9.9, 6.3, 0], [9.8, 8.2, 0]],
      it: ['cercueil', 'lustre', 'piano', 'horloge', 'plante', 'armoire', 'mamie', 'coffre', 'tapis', 'cercueil', 'glace', 'lampe', 'canape', 'carton', 'lustre', 'billard'], ev: ['fantome', 'courant', 'chat', 'fantome', 'camion', 'flaque'] },
    peniche: { n: 'La péniche', tip: 'Ne tombe pas à l’eau', W: 11.5, D: 14, tr: [3.2, 8.3, 12.1], water: [[0, 8.2, 2.1, 10], [4.4, 8.2, 7.1, 10], [9.4, 8.2, 11.5, 10]],
      w: [[0.4, 0.5, 11.1, 0.5], [0.4, 0.5, 0.4, 5.3], [11.1, 0.5, 11.1, 5.3], [0.4, 5.3, 11.1, 5.3], [5.75, 0.5, 5.75, 5.3]],
      low: [[0.4, 5.3, 0.4, 8.2], [11.1, 5.3, 11.1, 8.2], [0.4, 8.2, 2.2, 8.2], [4.3, 8.2, 7.2, 8.2], [9.3, 8.2, 11.1, 8.2]], gate: [],
      d: [[3.25, 5.3, 'h', 1.9], [8.25, 5.3, 'h', 1.9], [5.75, 2.75, 'v', 1.8]], f: [[1.25, 5.3, 'h', 1.2], [10.25, 5.3, 'h', 1.2]],
      L: [[0.4, 0.5, 5.75, 5.3, 'pont'], [5.75, 0.5, 11.1, 5.3, 'carreaux'], [0.4, 5.3, 11.1, 8.2, 'pont'], [2.1, 8, 4.4, 10.2, 'planche'], [7.1, 8, 9.4, 10.2, 'planche']],
      s: [[1.6, 1.5, 0], [4.3, 1.4, 0], [1.4, 3.9, 1.57], [7.1, 1.4, 0], [9.9, 1.5, 0], [10, 3.8, 1.57], [4.7, 4, 0], [6.7, 4, 0], [1.4, 7, 0], [5.75, 6.8, 0], [10.1, 7, 0]],
      it: ['baignoire', 'carton', 'canape', 'aquarium', 'tapis', 'plante', 'frigo', 'tele', 'coffre', 'horloge', 'mamie', 'matelas', 'table', 'lustre', 'armoire', 'cactus'], ev: ['roulis', 'chat', 'roulis', 'flaque', 'voisin', 'camion'] },
    lune: { n: 'La base lunaire', tip: 'Ici, tout flotte', W: 11.5, D: 13.8, tr: [3.2, 8.3, 11.9], moon: 1,
      w: [[0.4, 0.4, 4.9, 0.4], [6.6, 0.4, 11.1, 0.4], [0.4, 0.4, 0.4, 5.2], [11.1, 0.4, 11.1, 5.2], [4.9, 0.4, 4.9, 5.2], [6.6, 0.4, 6.6, 5.2], [4.9, 1.8, 6.6, 1.8], [0.4, 5.2, 11.1, 5.2], [1.6, 5.2, 1.6, 9.4], [9.9, 5.2, 9.9, 9.4], [1.6, 9.4, 9.9, 9.4]],
      d: [[4.9, 3.25, 'v', 1.8], [6.6, 3.25, 'v', 1.8], [2.75, 5.2, 'h', 1.8], [8.75, 5.2, 'h', 1.8], [5.75, 9.4, 'h', 2.4]], f: [[2.75, 9.4, 'h', 1.5], [8.75, 9.4, 'h', 1.5]],
      L: [[0.4, 0.4, 4.9, 5.2, 'labo'], [6.6, 0.4, 11.1, 5.2, 'labo'], [4.9, 1.8, 6.6, 5.2, 'grille'], [1.6, 5.2, 9.9, 9.4, 'damier']],
      s: [[1.5, 1.4, 0], [3.8, 1.3, 0], [1.4, 3.4, 1.57], [7.7, 1.4, 0], [10, 1.4, 0], [10.1, 3.5, 1.57], [4, 4.2, 0], [2.7, 7.5, 0], [8.8, 7.5, 0], [5.75, 6.2, 0], [8, 4.2, 0]],
      it: ['aspi', 'frigo', 'coffre', 'glace', 'matelas', 'aquarium', 'tele', 'canape', 'nain', 'baignoire', 'mamie', 'lampe', 'piano', 'carton', 'plante', 'aspi', 'armoire'], ev: ['apesanteur', 'courant', 'chat', 'apesanteur', 'camion', 'flaque'] }
  };
  var MAP_IDS = Object.keys(MAPS);
  var DIFF = { facile: { s: 315, f: 0.55, ev: 40, th: 0.75 }, normale: { s: 285, f: 1, ev: 27, th: 1 }, difficile: { s: 255, f: 1.4, ev: 18, th: 1.05 } };
  var EVENTS = { voisin: 'Ding dong ! Le voisin vient râler.', chat: 'Le chat a envie de jouer.', flaque: 'Un tuyau fuit : sol glissant !', camion: 'Le camion avance un peu !', courant: 'Courant d’air : les portes claquent !', fantome: 'Un fantôme emprunte un meuble !', roulis: 'Grosse vague : ça tangue !', apesanteur: 'Gravité en panne : tout flotte !', arrosage: 'L’arrosage automatique démarre !' };
  var COUNT = [0, 15, 24, 34, 43, 50, 57, 63, 69], STARS = [0.42, 0.78, 0.95], LOAD = { appart: [1.25, 0.85], jardin: [1.75, 1.3], manoir: [1.5, 1.05], peniche: [1.6, 1.25], lune: [1.85, 1.2] }, DOOR_COST = 8, WIN_COST = 12;
  var TITLES = [['load', 'Dos en béton'], ['door', 'Défonceur'], ['thr', 'Catapulte'], ['brk', 'Mains molles'], ['fall', 'Patineur'], ['help', 'Bon copain'], ['open', 'Portier'], ['dash', 'Cascadeur'], ['win', 'Vitrier']];

  /* ================================ construction ================================ */
  function build(id) {
    var M = MAPS[id], L = { id: id, W: M.W, D: M.D, M: M, walls: [], doors: [], wins: [], th: 0.13 }, t = L.th;
    function cut(w, low) { // retire les ouvertures d'un mur
      var h = w[1] === w[3], a = h ? w[0] : w[1], b = h ? w[2] : w[3], c = h ? w[1] : w[0], segs = [[a, b]];
      M.d.concat(M.f, M.gate || []).forEach(function (d) {
        if ((d[2] === 'h') !== h || Math.abs((h ? d[1] : d[0]) - c) > 0.05) return; var m = h ? d[0] : d[1], q = [];
        segs.forEach(function (s) { var p = m - d[3] / 2, r = m + d[3] / 2; if (r <= s[0] || p >= s[1]) { q.push(s); return; } if (p > s[0]) q.push([s[0], p]); if (r < s[1]) q.push([r, s[1]]); }); segs = q;
      });
      segs.forEach(function (s) { L.walls.push(h ? { x0: s[0] - t, z0: c - t, x1: s[1] + t, z1: c + t, low: low } : { x0: c - t, z0: s[0] - t, x1: c + t, z1: s[1] + t, low: low }); });
    }
    M.w.forEach(function (w) { cut(w, 0); }); (M.low || []).forEach(function (w) { cut(w, 1); });
    function gap(d) { var g = d[3] / 2 - t, h = d[2] === 'h'; return { x: d[0], z: d[1], h: h, w: d[3], x0: d[0] - (h ? g : 0.09), x1: d[0] + (h ? g : 0.09), z0: d[1] - (h ? 0.09 : g), z1: d[1] + (h ? 0.09 : g) }; }
    L.doors = M.d.map(gap); L.wins = M.f.map(gap);
    L.nx = Math.ceil(M.W / CELL); L.nz = Math.ceil(M.D / CELL);
    return L;
  }
  function rebuild(st) { // obstacles fixes du moment
    var S = [], T = st.tr; function put(k, w, i) { S.push({ k: k, i: i, x0: w.x0, z0: w.z0, x1: w.x1, z1: w.z1, low: w.low ? 1 : 0, poly: null, px: -99 }); } st.L.walls.forEach(function (w) { put('w', w, -1); });
    st.L.doors.forEach(function (d, i) { if (st.door[i].s === 0) put('d', d, i); });
    st.L.wins.forEach(function (d, i) { put('f', d, i); });
    put('t', { x0: T.x - 2.05, x1: T.x + 2.05, z0: st.L.M.tr[2], z1: st.L.D + 2 }, -1);
    [[-3, 0, -3, 20], [st.L.W, st.L.W + 3, -3, 20], [-3, 20, st.L.D - 0.5, 20], [-3, 20, -3, 0.1]].forEach(function (q) { put('b', { x0: q[0], x1: q[1], z0: q[2], z1: q[3] }, -1); });
    st.stat = S; st.navV = (st.navV || 0) + 1; clearance(st);
  }
  function distRect(x, z, w) { var dx = Math.max(w.x0 - x, 0, x - w.x1), dz = Math.max(w.z0 - z, 0, z - w.z1); return hyp(dx, dz); }
  function clearOf(st, x, z, noDoor) { var m = 81, S = st.stat; for (var i = 0; i < S.length; i++) { var w = S[i]; if (noDoor && w.k === 'd') continue; var dx = x < w.x0 ? w.x0 - x : x > w.x1 ? x - w.x1 : 0, dz = z < w.z0 ? w.z0 - z : z > w.z1 ? z - w.z1 : 0, q = dx * dx + dz * dz; if (q < m) m = q; } m = Math.sqrt(m); (st.L.M.water || []).forEach(function (w) { m = Math.min(m, distRect(x, z, { x0: w[0], z0: w[1], x1: w[2], z1: w[3] })); }); return m; }
  function clearance(st) { // dégagement de chaque case de la grille (portes comptées ouvertes)
    var L = st.L, c = new Float32Array(L.nx * L.nz); for (var j = 0; j < L.nz; j++) for (var i = 0; i < L.nx; i++) c[j * L.nx + i] = clearOf(st, (i + 0.5) * CELL, (j + 0.5) * CELL, true); st.clr = c;
  }
  function cellOf(st, x, z) { return clamp(Math.floor(z / CELL), 0, st.L.nz - 1) * st.L.nx + clamp(Math.floor(x / CELL), 0, st.L.nx - 1); }
  // champ de distances vers une cible ; need = dégagement voulu ; avoid = coût des meubles posés
  var N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
  function field(st, seeds, need, soft) {
    var L = st.L, nx = L.nx, nz = L.nz, N = nx * nz, d = new Float32Array(N).fill(1e9), B = [], b = 0, clr = st.clr;
    function push(i, v) { if (v >= d[i]) return; d[i] = v; var k = Math.floor(v * 2); (B[k] = B[k] || []).push(i); }
    seeds.forEach(function (i) { push(i, 0); });
    for (; b < B.length; b++) { var Q = B[b]; if (!Q) continue; for (var q = 0; q < Q.length; q++) {
      var i = Q[q], v = d[i]; if (Math.floor(v * 2) !== b) continue; var x = i % nx, z = (i - x) / nx;
      for (var k = 0; k < 8; k++) { var n = N8[k], X = x + n[0], Z = z + n[1]; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue; var j = Z * nx + X, c = clr[j]; if (c < need) continue;
        if (k > 3 && (clr[z * nx + X] < need || clr[Z * nx + x] < need)) continue;
        push(j, v + n[2] * (1 + (c < need + 0.35 ? (need + 0.35 - c) * 3 : 0)) + (soft ? soft[j] : 0)); }
    } }
    return d;
  }
  function softMap(st, skip) { var L = st.L, s = new Float32Array(L.nx * L.nz); st.items.forEach(function (it) { if (it === skip || it.fl || it.dr > 0 || it.out > 0 || it.on) return; var I = it.I, r = I.half + 0.35, ax = Math.cos(it.a), az = -Math.sin(it.a), e = Math.max(0, I.hx - I.half);
    for (var k = -1; k <= 1; k++) { var X = it.x + ax * e * k, Z = it.z + az * e * k; for (var j = Math.max(0, Math.floor((Z - r) / CELL)); j <= Math.min(L.nz - 1, Math.floor((Z + r) / CELL)); j++) for (var i = Math.max(0, Math.floor((X - r) / CELL)); i <= Math.min(L.nx - 1, Math.floor((X + r) / CELL)); i++) s[j * L.nx + i] = Math.max(s[j * L.nx + i], I.q > 1 ? 6 : 3); } }); return s; }
  function lineOK(st, x0, z0, x1, z1, need) { var d = hyp(x1 - x0, z1 - z0), n = Math.ceil(d / 0.25); for (var i = 1; i <= n; i++) if (clearOf(st, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, true) < need) return false; return true; }
  function follow(st, F, x, z, need, far) { // direction à suivre pour descendre le champ, en coupant les virages
    var L = st.L, nx = L.nx, i = cellOf(st, x, z), best = -1, bv = 1e9, cx = i % nx, cz = (i - cx) / nx, k, n, X, Z, j;
    if (F[i] >= 1e9) { for (var r = 1; r < 6 && best < 0; r++) for (var dz = -r; dz <= r; dz++) for (var dx = -r; dx <= r; dx++) { X = cx + dx; Z = cz + dz; if (X < 0 || Z < 0 || X >= nx || Z >= L.nz) continue; j = Z * nx + X; var w = F[j] + hyp((X + 0.5) * CELL - x, (Z + 0.5) * CELL - z) * 3; if (F[j] < 1e9 && w < bv) { bv = w; best = j; } } if (best < 0) return null; i = best; return [(i % nx + 0.5) * CELL, (Math.floor(i / nx) + 0.5) * CELL, F[i]]; }
    var d0 = F[i], P = null; for (var s = 0; s < (far || 6); s++) { best = -1; bv = F[i]; cx = i % nx; cz = (i - cx) / nx; for (k = 0; k < 8; k++) { n = N8[k]; X = cx + n[0]; Z = cz + n[1]; if (X < 0 || Z < 0 || X >= nx || Z >= L.nz) continue; j = Z * nx + X; if (k > 3 && (F[cz * nx + X] >= 1e9 || F[Z * nx + cx] >= 1e9)) continue; if (F[j] < bv) { bv = F[j]; best = j; } }
      if (best < 0) break; i = best; var px = (i % nx + 0.5) * CELL, pz = (Math.floor(i / nx) + 0.5) * CELL; if (!P || lineOK(st, x, z, px, pz, need + (st.clr[i] > need + 0.12 ? 0.08 : -0.06))) P = [px, pz, d0]; else break; }
    return P || [(i % nx + 0.5) * CELL, (Math.floor(i / nx) + 0.5) * CELL, d0];
  }

  /* ================================ état ================================ */
  function hostInit(players, opts) {
    opts = opts || {}; var id = MAPS[opts.maison] ? opts.maison : pick(MAP_IDS), D = DIFF[opts.difficulte] || DIFF.normale, n = clamp(players.length, 1, 8), M = MAPS[id];
    var st = { ph: 'cd', cd: CD_S, T: 0, t: 0, id: id, D: D, dn: DIFF[opts.difficulte] ? opts.difficulte : 'normale', n: n, L: build(id), ids: [], pl: {}, items: [], stock: [], uid: 0, eid: 0, ev: [], co: 0, lost: 0, tot: 0, done: 0, broke: 0, doorN: 0, winN: 0, pud: [], ent: [], ann: null, tilt: 0, low: 0, nextE: D.ev * 0.55, evs: [], bonus: 0, cnt: countOf(id, n) };
    st.tr = { x: (M.tr[0] + M.tr[1]) / 2, to: (M.tr[0] + M.tr[1]) / 2 };
    st.door = st.L.doors.map(function () { return { s: 0, hp: 2, t: 0 }; }); st.win = st.L.wins.map(function () { return 0; });
    var ex = M.d[M.d.length - 1]; if (id === 'peniche') { st.door[0].s = 1; } else st.door[id === 'jardin' ? 1 : M.d.length - 1].s = 1; void ex;
    rebuild(st);
    (M.pond || []).forEach(function (p) { st.pud.push({ id: ++st.eid, x: p[0], z: p[1], r: p[2], t: 1e9, pond: 1 }); });
    var pool = []; while (pool.length < st.cnt) pool = pool.concat(shuffle(M.it.slice()));
    pool = balance(pool.slice(0, st.cnt), n, M); pool.forEach(function (k) { st.tot += ITEMS[k].v; }); st.stock = pool;
    st.goal = STARS.map(function (s) { return Math.round(st.tot * Math.min(0.95, s * D.th) / 5) * 5; });
    var sl = shuffle(M.s.slice()), max = Math.min(st.cnt, room(st)); for (var i = 0; i < max; i++) place(st, st.stock.shift(), sl[i], 0);
    players.forEach(function (p, j) { st.ids.push(p.pid); var a = j - (n - 1) / 2; st.pl[p.pid] = { x: M.W / 2 + a * Math.min(1, (M.W - 1.5) / n), z: M.tr[2] - 0.95, vx: 0, vz: 0, a: Math.PI, ix: 0, iz: 0, it: null, gx: 0, gz: 0, stun: 0, dash: 0, dcd: 0, ram: 0, hup: -9, hold: 0, bt: {}, bts: {}, job: null, auto: -9, on: true, ghost: 0, stk: 0, sx: 0, sz: 0, wait: 0, wet: 0, s: { load: 0, door: 0, thr: 0, brk: 0, fall: 0, help: 0, open: 0, dash: 0, win: 0 } }; });
    return st;
  }
  function countOf(id, n) { var q = LOAD[id], k = clamp((n - 2) / 6, 0, 1); return Math.round(COUNT[n] * (q[0] + (q[1] - q[0]) * k)); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function balance(a, n, M) { // moitié de meubles lourds, moitié de légers au plus, et les gros morceaux répartis
    var heavy = a.filter(function (k) { return ITEMS[k].q > 1; }), light = a.filter(function (k) { return ITEMS[k].q < 2; }), want = Math.round(a.length * 0.42), H = shuffle(M.it.filter(function (k) { return ITEMS[k].q > 1; })), Li = shuffle(M.it.filter(function (k) { return ITEMS[k].q < 2; })), i = 0;
    while (heavy.length > want) { heavy.pop(); light.push(Li[i++ % Li.length]); } while (heavy.length < want) { light.pop(); heavy.push(H[i++ % H.length]); }
    var o = [], r = heavy.length / a.length, acc = 0.5; shuffle(heavy); shuffle(light); while (heavy.length || light.length) { acc += r; if ((acc >= 1 && heavy.length) || !light.length) { acc -= 1; o.push(heavy.pop()); } else o.push(light.pop()); } return o;
  }
  function room(st) { return Math.min(st.L.M.s.length, 7 + Math.floor(st.n / 2)); }
  function place(st, k, s, drop) { var I = ITEMS[k], it = { id: ++st.uid, k: k, I: I, x: s[0], z: s[1], a: s[2] || 0, vx: 0, vz: 0, w: 0, hp: 100, by: null, home: [s[0], s[1]], hc: 0, fl: null, dr: drop || 0, out: 0, sq: 0, on: 0, idle: 0, ps: 0, qn: 0, sx: s[0], sz: s[1], stk: 0, wa: Math.random() * 6 }; st.items.push(it); return it; }
  function ev(st, a) { st.ev.push([++st.eid].concat(a)); if (st.ev.length > 10) st.ev.shift(); }
  function active(st) { return st.ids.filter(function (p) { return st.pl[p]; }).length; }
  function needOf(st, it) { return Math.min(active(st), it.I.q + (it.I.big && st.n >= 6 ? 1 : 0)); }
  function carriers(st, it) { return st.ids.filter(function (p) { return st.pl[p] && st.pl[p].it === it.id; }); }
  function byId(st, id) { for (var i = 0; i < st.items.length; i++) if (st.items[i].id === id) return st.items[i]; return null; }

  /* ================================ géométrie ================================ */
  function toW(it, lx, lz) { var c = Math.cos(it.a), s = Math.sin(it.a); return [it.x + lx * c + lz * s, it.z - lx * s + lz * c]; } // rotation y de three.js
  function toL(it, x, z) { var c = Math.cos(it.a), s = Math.sin(it.a), dx = x - it.x, dz = z - it.z; return [dx * c - dz * s, dx * s + dz * c]; }
  function worldPolys(it) { var k = it.sq > 0 ? 0.55 : 1, c = Math.cos(it.a) * k, s = Math.sin(it.a) * k; return it.I.poly.map(function (p) { return p.map(function (q) { return [it.x + q[0] * c + q[1] * s, it.z - q[0] * s + q[1] * c]; }); }); }
  function edgeOf(it, lx, lz) { // point du bord le plus proche (repère du meuble) : [x, z, nx, nz, distance signée]
    var best = null, ins = false; it.I.poly.forEach(function (P) {
      var inside = true, m = null; for (var i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length], ex = b[0] - a[0], ez = b[1] - a[1], l = ex * ex + ez * ez, t = clamp(((lx - a[0]) * ex + (lz - a[1]) * ez) / l, 0, 1), px = a[0] + ex * t, pz = a[1] + ez * t, d = hyp(lx - px, lz - pz), nl = Math.sqrt(l); if ((lx - a[0]) * ez - (lz - a[1]) * ex > 0) inside = false; if (!m || d < m[4]) m = [px, pz, ez / nl, -ex / nl, d]; }
      if (inside) { ins = true; m[4] = -m[4]; } else { m[2] = (lx - m[0]) / (m[4] || 1); m[3] = (lz - m[1]) / (m[4] || 1); } if (!best || m[4] < best[4]) best = m; });
    void ins; return best;
  }
  function gripAt(it, x, z) { var l = toL(it, x, z), e = edgeOf(it, l[0], l[1]); if (!isFinite(e[2])) { e[2] = 1; e[3] = 0; } return [e[0] + e[2] * GRIP, e[1] + e[3] * GRIP]; }
  function sat(A, B) { // deux polygones convexes : [nx, nz, profondeur, point] de B vers A
    var best = 1e9, nx = 0, nz = 0, P, i, k, q; for (k = 0; k < 2; k++) { P = k ? B : A; for (i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length], ex = b[1] - a[1], ez = a[0] - b[0], l = hyp(ex, ez); ex /= l; ez /= l; var a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, v;
      for (q = 0; q < A.length; q++) { v = A[q][0] * ex + A[q][1] * ez; if (v < a0) a0 = v; if (v > a1) a1 = v; } for (q = 0; q < B.length; q++) { v = B[q][0] * ex + B[q][1] * ez; if (v < b0) b0 = v; if (v > b1) b1 = v; }
      var o = Math.min(a1 - b0, b1 - a0); if (o <= 0) return null; if (o < best) { best = o; if (a0 + a1 < b0 + b1) { nx = -ex; nz = -ez; } else { nx = ex; nz = ez; } } } }
    var sx = 0, sz = 0, n = 0; A.forEach(function (p) { if (inP(B, p)) { sx += p[0]; sz += p[1]; n++; } }); B.forEach(function (p) { if (inP(A, p)) { sx += p[0]; sz += p[1]; n++; } });
    if (!n) { var m = 1e9; A.forEach(function (p) { var v = p[0] * nx + p[1] * nz; if (v < m - 1e-6) { m = v; sx = p[0]; sz = p[1]; } }); n = 1; }
    return [nx, nz, best, sx / n, sz / n];
  }
  function inP(P, p) { var s = 0; for (var i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (Math.abs(c) < 1e-9) continue; if (s && (c > 0) !== (s > 0)) return false; s = c; } return true; }
  function rectPoly(w) { return w.poly && w.px === w.x0 ? w.poly : (w.px = w.x0, w.poly = [[w.x0, w.z0], [w.x1, w.z0], [w.x1, w.z1], [w.x0, w.z1]]); }

  /* ================================ gestes ================================ */
  function moveIn(m) { var x = +m.x, z = +m.z; if (typeof m.x !== 'number' || typeof m.z !== 'number' || !isFinite(x) || !isFinite(z)) return null; var l = hyp(x, z); if (l > 1) { x /= l; z /= l; } return [x, z]; }
  function hostInput(st, pid, m) {
    var p = st && st.pl[pid]; if (!p || !m || typeof m !== 'object' || st.ph !== 'run') return;
    if (m.t === 'mv') { var v = moveIn(m); if (!v) return; p.ix = v[0]; p.iz = v[1]; p.auto = m.b === 1 ? st.T : -9; return; }
    if (m.t !== 'bt' || (m.id !== 'a' && m.id !== 'b') || (m.d !== 0 && m.d !== 1)) return;
    if (m.d === 0) { p.bt[m.id] = 0; return; } if (p.bt[m.id]) return; p.bt[m.id] = 1; if (st.T - (p.bts[m.id] || -9) < 0.12) return; p.bts[m.id] = st.T;
    if (p.stun > 0 || p.wet > 0) return; resolve(st, p); if (m.id === 'a') actA(st, pid, p); else actB(st, pid, p); resolve(st, p);
  }
  function resolve(st, p) { // ce que feraient les boutons, là, maintenant
    p.la = null; p.lb = 'Élan'; p.tg = null; p.td = null; if (p.wet > 0 || p.stun > 0) return;
    var it = p.it && byId(st, p.it), i, d;
    if (it) { p.la = 'Lâcher'; p.lb = 'Forcer'; d = nearDoor(st, it.x, it.z, it.I.R + 0.45); if (d >= 0) p.td = d; else if (winNear(st, it) >= 0 || (needOf(st, it) === 1 && it.I.q === 1)) p.lb = 'Lancer'; return; }
    var best = 1.0, fx = Math.sin(p.a), fz = Math.cos(p.a); st.items.forEach(function (q) { if (q.fl || q.dr > 0 || q.out > 0 || hyp(q.x - p.x, q.z - p.z) > q.I.R + 1.1) return; var l = toL(q, p.x, p.z), e = edgeOf(q, l[0], l[1]), w = toW(q, e[0], e[1]), dx = w[0] - p.x, dz = w[1] - p.z, g = hyp(dx, dz) || 1, sc = Math.max(0, e[4]) - R - 0.25 * (dx * fx + dz * fz) / g + (carriers(st, q).length > 3 ? 9 : 0); if (e[4] < 1.0 && sc < best && !blocked(st, p.x, p.z, w[0], w[1])) { best = sc; p.tg = q.id; } });
    if (p.tg) p.la = 'Porter';
    i = nearDoor(st, p.x, p.z, 0.75); if (i >= 0) { p.td = i; p.lb = 'Forcer'; var D = st.L.doors[i], ddx = clamp(p.x, D.x0, D.x1) - p.x, ddz = clamp(p.z, D.z0, D.z1) - p.z; if (!p.tg || (best > -0.05 && (ddx * fx + ddz * fz) / (hyp(ddx, ddz) || 1) > 0.6)) { p.la = 'Ouvrir'; p.tg = null; } }
  }
  function blocked(st, x0, z0, x1, z1) { for (var i = 0; i < st.stat.length; i++) { var w = st.stat[i]; for (var k = 1; k < 8; k++) { var mx = x0 + (x1 - x0) * k / 8, mz = z0 + (z1 - z0) * k / 8; if (mx > w.x0 && mx < w.x1 && mz > w.z0 && mz < w.z1) return true; } } return false; }
  function nearDoor(st, x, z, r) { var b = -1, m = r; st.L.doors.forEach(function (d, i) { if (st.door[i].s) return; var g = distRect(x, z, d); if (g < m) { m = g; b = i; } }); return b; }
  function winNear(st, it) { var b = -1, m = 1.9; st.L.wins.forEach(function (d, i) { var g = distRect(it.x, it.z, d); if (g < m) { m = g; b = i; } }); return b; }
  function actA(st, pid, p) {
    if (p.la === 'Lâcher') { drop(st, p); ev(st, ['drop', pid]); }
    else if (p.la === 'Porter') { var it = byId(st, p.tg); grab(st, pid, p, it); }
    else if (p.la === 'Ouvrir') { st.door[p.td].s = 1; p.s.open++; rebuild(st); ev(st, ['open', p.td, pid]); }
  }
  function grab(st, pid, p, it) { var g = gripAt(it, p.x, p.z), n = carriers(st, it).length; p.it = it.id; p.gx = g[0]; p.gz = g[1]; p.hold = 0; p.wait = 0; p.hup = -9; it.idle = 0; it.ps = 0; if (n > 0) p.s.help++; ev(st, ['grab', pid, it.id]); }
  function drop(st, p) { p.it = null; p.hold = 0; p.hup = -9; p.ram = 0; }
  function actB(st, pid, p) {
    var it = p.it && byId(st, p.it);
    if (p.lb === 'Lancer' && it) {
      if (carriers(st, it).length < needOf(st, it)) { ev(st, ['need', pid]); return; }
      p.hup = st.T; var w = winNear(st, it), h = carriers(st, it), ok = h.filter(function (q) { return st.T - st.pl[q].hup < 1.6; }).length; if (ok < Math.min(h.length, needOf(st, it))) { ev(st, ['hup', pid]); return; }
      var dx, dz; if (w >= 0 && it.I.q > 1) { var W = st.L.wins[w]; if (W.h) { dx = 0; dz = it.z < W.z ? 1 : -1; it.x = clamp(it.x, W.x0 + 0.1, W.x1 - 0.1); } else { dx = it.x < W.x ? 1 : -1; dz = 0; it.z = clamp(it.z, W.z0 + 0.1, W.z1 - 0.1); } } else if (hyp(p.ix, p.iz) > 0.3) { dx = p.ix; dz = p.iz; } else { dx = it.x - p.x; dz = it.z - p.z; }
      h.forEach(function (q) { drop(st, st.pl[q]); }); launch(st, it, dx, dz, (it.I.q > 1 ? 3.6 : 4.4 - it.I.m) * (st.L.M.moon || st.low > 0 ? 1.4 : 1), pid); p.s.thr++; return;
    }
    if (p.dcd > 0) return;
    if (it) { if (carriers(st, it).length >= needOf(st, it)) { p.ram = 0.4; p.dcd = 1.3; ev(st, ['ram', pid]); if (p.td !== null) hitDoor(st, p.td, pid); } else ev(st, ['need', pid]); return; }
    if (p.lb === 'Forcer') { p.dcd = 0.45; var d = st.L.doors[p.td]; p.a = Math.atan2(clamp(p.x, d.x0, d.x1) - p.x, clamp(p.z, d.z0, d.z1) - p.z); hitDoor(st, p.td, pid); return; }
    p.dash = 0.34; p.dcd = 1.6; p.s.dash++; if (hyp(p.ix, p.iz) > 0.2) p.a = Math.atan2(p.ix, p.iz); ev(st, ['dash', pid]);
  }
  function hitDoor(st, i, pid) {
    var d = st.door[i]; if (d.s || st.T - d.t < 0.25) return; d.t = st.T; d.hp--; if (d.hp > 0) { ev(st, ['knock', i, pid]); return; }
    d.s = 2; st.doorN++; pay(st, DOOR_COST); if (pid && st.pl[pid]) st.pl[pid].s.door++; rebuild(st); ev(st, ['bash', i, pid || 0]);
  }
  function pay(st, c) { st.lost += c; st.co = Math.max(0, st.co - c); }
  function launch(st, it, dx, dz, dist, pid) {
    var l = hyp(dx, dz) || 1, x = it.x, z = it.z, crash = false, far = it.I.half * 0.6 + 0.1, ok = [x, z], n = Math.ceil(dist / 0.1); dx /= l; dz /= l;
    for (var i = 1; i <= n; i++) { var X = it.x + dx * dist * i / n, Z = it.z + dz * dist * i / n, stop = false, over = false;
      for (var k = 0; k < st.stat.length; k++) { var w = st.stat[k]; if (X < w.x0 - 0.02 || X > w.x1 + 0.02 || Z < w.z0 - 0.02 || Z > w.z1 + 0.02) { if (distRect(X, Z, w) < far) over = true; continue; }
        if (w.low) { over = true; continue; } if (w.k === 'f') { over = true; if (!st.win[w.i]) { st.win[w.i] = 1; st.winN++; pay(st, WIN_COST); if (st.pl[pid]) st.pl[pid].s.win++; ev(st, ['glass', w.i, pid || 0]); } continue; } if (w.k === 't') { ok = [X, Z - 0.3]; stop = true; break; } if (w.k === 'd') hitDoor(st, w.i, pid); crash = w.k !== 'b'; stop = true; break; }
      if (stop) break; if (!over) ok = [X, Z]; }
    var D = hyp(ok[0] - x, ok[1] - z); it.fl = { x0: x, z0: z, x1: ok[0], z1: ok[1], t: 0, T: 0.35 + D * 0.11, c: crash ? 1 : 0, by: pid, sp: rnd(-2, 2) }; it.vx = it.vz = it.w = 0; ev(st, ['toss', it.id, pid || 0]);
  }
  function land(st, it) {
    var f = it.fl, soft = false; it.fl = null; it.x = f.x1; it.z = f.z1; st.items.forEach(function (q) { if (q !== it && q.I.boing && !q.fl && hyp(q.x - it.x, q.z - it.z) < 1.25) soft = true; });
    if (inWater(st, it.x, it.z)) return splashItem(st, it); if (loadIf(st, it, f.by)) return;
    if (f.s) ev(st, ['thud', it.id]); else if (soft || it.I.boing) ev(st, ['boing', it.id]); else hurt(st, it, (f.c ? 3.6 : 2.6) * (st.L.M.moon ? 0.75 : 1), f.by, true);
    squash(st, it); var d = hyp(f.x1 - f.x0, f.z1 - f.z0) || 1, s = it.I.ice ? 3 : 1.2; it.vx = (f.x1 - f.x0) / d * s; it.vz = (f.z1 - f.z0) / d * s;
  }
  function squash(st, it) { st.ids.forEach(function (q) { var p = st.pl[q]; if (!p || p.wet > 0) return; var l = toL(it, p.x, p.z); if (edgeOf(it, l[0], l[1])[4] < 0.05) { stun(st, q, 1.1); p.ghost = 1.6; ev(st, ['flat', q]); } }); }
  function stun(st, pid, t) { var p = st.pl[pid]; if (!p || p.stun > 0) return; p.stun = t; p.s.fall++; if (p.it) drop(st, p); p.dash = 0; }
  function hurt(st, it, v, pid, fall) { // v = vitesse du choc
    if (st.T - it.hc < 0.45 || it.dead) return; it.hc = st.T; var I = it.I, d = I.f * Math.max(0, v - 1.15) * 15 * st.D.f; if (v > 1.4) ev(st, ['bump', it.id, Math.round(v * 10) / 10]);
    if (I.leak && v > 2.1 && st.pud.length < 7) puddle(st, it.x, it.z, 0.55, 12); if (d < 1) return; it.hp = Math.max(0, it.hp - d); var w = pid && st.pl[pid]; if (w) w.s.brk += d; else carriers(st, it).forEach(function (q) { st.pl[q].s.brk += d / 2; }); void fall;
    if (it.hp < 1) { it.dead = 1; st.broke++; carriers(st, it).forEach(function (q) { drop(st, st.pl[q]); }); ev(st, ['broke', it.id, r2(it.x), r2(it.z), I.i]); st.items.splice(st.items.indexOf(it), 1); }
  }
  function worth(it) { return Math.round(it.I.v * (0.3 + 0.7 * it.hp / 100)); }
  function inZone(st, x, z) { var t = st.L.M.tr[2]; return Math.abs(x - st.tr.x) < 1.9 && z > t - 1.45; }
  function loadIf(st, it, by) {
    if (it.dead || !inZone(st, it.x, it.z)) return false; var v = worth(it), c = carriers(st, it); if (!c.length && by) c = [by]; st.co += v; st.done++; c.forEach(function (q) { var p = st.pl[q]; if (!p) return; p.s.load++; if (p.it === it.id) { drop(st, p); p.job = null; } }); ev(st, ['load', it.id, v, I2(it), r2(it.x), r2(it.z)]); st.items.splice(st.items.indexOf(it), 1); return true;
  }
  function I2(it) { return it.I.i; }
  function inWater(st, x, z) { return (st.L.M.water || []).some(function (w) { return x > w[0] && x < w[2] && z > w[1] + 0.1 && z < w[3] - 0.1; }); }
  function splashItem(st, it) { carriers(st, it).forEach(function (q) { drop(st, st.pl[q]); }); it.out = 3; it.vx = it.vz = it.w = 0; it.fl = null; it.hp = Math.max(5, it.hp - 20 * st.D.f); ev(st, ['splash', r2(it.x), r2(it.z), 1]); }
  function puddle(st, x, z, r, t) { st.pud.push({ id: ++st.eid, x: x, z: z, r: r, t: t }); }
  function freeSpot(st, x, z, r) { // case libre la plus proche
    var b = null, m = 1e9, L = st.L; for (var i = 0; i < st.clr.length; i++) { if (st.clr[i] < r) continue; var X = (i % L.nx + 0.5) * CELL, Z = (Math.floor(i / L.nx) + 0.5) * CELL, d = hyp(X - x, Z - z); if (d < m) { m = d; b = [X, Z]; } } return b || [x, z];
  }

  /* ================================ événements ================================ */
  function announce(st, k) { if (!EVENTS[k] || st.ann) return false; if (k === 'roulis' && !st.L.M.water) return false; st.ann = { k: k, t: 1.7 }; ev(st, ['ann', k]); return true; }
  function fire(st, k) {
    var L = st.L, M = L.M, i;
    if (k === 'voisin' || k === 'chat') { var sx = M.W / 2 < st.tr.x ? 0.7 : M.W - 0.7, o = freeSpot(st, sx, M.tr[2] - 1, 0.3), s = pick(M.s); st.ent.push({ id: ++st.eid, k: k, x: o[0], z: o[1], vx: 0, vz: 0, a: 0, t: k === 'chat' ? 16 : 14, ph: 0, to: k === 'chat' ? s : [M.d[M.d.length - 1][0], M.d[M.d.length - 1][1] - 0.2], F: null, w: 0 }); }
    else if (k === 'flaque') { for (i = 0; i < 2; i++) { var q = pick(M.s), f = freeSpot(st, q[0] + rnd(-1, 1), q[1] + rnd(-1, 1), 0.7); puddle(st, f[0], f[1], 0.8, 13); } }
    else if (k === 'arrosage') { for (i = 0; i < 4; i++) puddle(st, rnd(1.4, 9.6), rnd(7.2, 9.2), 0.55, 11); }
    else if (k === 'camion') { var a = M.tr[0], b = M.tr[1]; st.tr.to = st.tr.x < (a + b) / 2 ? rnd((a + b) / 2 + 0.6, b) : rnd(a, (a + b) / 2 - 0.6); }
    else if (k === 'courant') { var n = 0; L.doors.forEach(function (d, j) { if (st.door[j].s !== 1) return; var busy = st.items.some(function (t) { return !t.fl && distRect(t.x, t.z, d) < t.I.R + 0.1; }) || st.ids.some(function (q) { var p = st.pl[q]; return p && distRect(p.x, p.z, d) < 0.5; }); if (!busy) { st.door[j].s = 0; st.door[j].hp = 2; n++; ev(st, ['slam', j]); } }); if (n) rebuild(st); }
    else if (k === 'fantome') { var c = st.items.filter(function (t) { return !t.fl && !t.dr && !t.out && !carriers(st, t).length; }); if (c.length) { var g = pick(c); g.gh = 6; g.wa = Math.random() * 6; } }
    else if (k === 'roulis') { st.sway = { t: 0, s: Math.random() < 0.5 ? 1 : -1 }; }
    else if (k === 'apesanteur') { st.low = 8; }
  }
  function entities(st, dt) {
    for (var i = st.ent.length - 1; i >= 0; i--) { var e = st.ent[i]; e.t -= dt; e.w -= dt; var spd = e.k === 'chat' ? 3 : 1.7;
      if (e.t <= 0 && e.ph < 2) { e.ph = 2; e.to = [e.x < st.L.W / 2 ? 0.6 : st.L.W - 0.6, st.L.M.tr[2] - 0.9]; e.F = null; }
      if (!e.F || e.nv !== st.navV) { e.nv = st.navV; e.F = field(st, [cellOf(st, e.to[0], e.to[1])], 0.25, null); if (e.F.every(function (v) { return v >= 1e9 || v === 0; })) { var f = freeSpot(st, e.to[0], e.to[1], 0.3); e.F = field(st, [cellOf(st, f[0], f[1])], 0.25, null); } }
      var P = follow(st, e.F, e.x, e.z, 0.25, 3), dx = 0, dz = 0, near = hyp(e.to[0] - e.x, e.to[1] - e.z); if (P && P[2] > 0.5) { dx = P[0] - e.x; dz = P[1] - e.z; var l = hyp(dx, dz) || 1; dx = dx / l * spd; dz = dz / l * spd; e.a = Math.atan2(dx, dz); }
      else if (e.ph === 2) { st.ent.splice(i, 1); continue; } else if (e.k === 'chat' && e.w <= 0) { e.to = pick(st.L.M.s); e.F = null; e.w = 0.8; }
      void near; if (e.w > 0 && e.k === 'chat') { dx = dz = 0; } e.x += dx * dt; e.z += dz * dt; if (e.ph === 2 && e.t < -12) { st.ent.splice(i, 1); continue; }
      // une porte fermée : le chat passe dessous, le voisin sonne puis entre
      st.ids.forEach(function (q) { var p = st.pl[q]; if (!p || p.wet > 0) return; var g = hyp(p.x - e.x, p.z - e.z);
        if (e.k === 'chat') { if (g < 0.42 && p.stun <= 0 && hyp(p.vx, p.vz) > 1.2 && e.ph < 2 && st.T - (e.hit || -9) > 1.5) { e.hit = st.T; stun(st, q, 0.8); ev(st, ['trip', q]); } }
        else if (g < 0.62) { var k = (0.62 - g) / (g || 1); p.x += (p.x - e.x) * k; p.z += (p.z - e.z) * k; if (p.dash > 0 || p.ram > 0) { if (e.ph < 2) { e.t = 0; ev(st, ['oust', q]); } } } });
    }
  }

  /* ================================ physique ================================ */
  function corr(b, im, ii, rx, rz, nx, nz, l) { b.x += nx * l * im; b.z += nz * l * im; var t = (rz * nx - rx * nz) * l * ii; b.a += clamp(t, -0.06, 0.06); }
  function wAt(im, ii, rx, rz, nx, nz) { var c = rz * nx - rx * nz; return im + c * c * ii; }
  function step(st, h) {
    var I = st.items, i, j, k, it, p, q, moon = st.L.M.moon || st.low > 0;
    st.ids.forEach(function (id) {
      p = st.pl[id]; if (!p) return; p.px = p.x; p.pz = p.z; if (p.wet > 0) return; it = p.it && byId(st, p.it); var sp = 3.7, ac = 14, tx = p.ix, tz = p.iz;
      if (it) { var c = it.nc, nd = it.nd; sp = it.I.q > 1 ? 2.15 + 0.35 * Math.max(0, c - nd) : 3.15 - it.I.m * 0.5; if (p.ram > 0) { sp *= 1.75; } }
      p.pw = false; if (p.gd !== false) for (k = 0; k < st.pud.length; k++) if (hyp(p.x - st.pud[k].x, p.z - st.pud[k].z) < st.pud[k].r) { ac = 2.2; p.pw = true; }
      if (moon) ac *= 0.6; if (p.stun > 0) { tx = tz = 0; ac = p.pw ? 1.5 : 5; }
      if (p.dash > 0 && !it) { p.vx = Math.sin(p.a) * 7.2; p.vz = Math.cos(p.a) * 7.2; } else { var e = 1 - Math.exp(-ac * h); p.vx += (tx * sp - p.vx) * e; p.vz += (tz * sp - p.vz) * e; }
      if (st.push) p.vx += st.push * 0.35 * h; p.x += p.vx * h; p.z += p.vz * h;
    });
    for (i = 0; i < I.length; i++) { it = I[i]; it.px = it.x; it.pz = it.z; it.pa = it.a; if (it.fl || it.dr > 0 || it.out > 0) { it.im = 0; continue; }
      var on = it.nc >= it.nd && it.nc > 0; it.on = on ? 1 : 0; it.im = on ? 1 / it.I.m : it.nc > 0 ? 0 : it.I.q > 1 ? 0.1 : 0.8 / it.I.m; it.ii = it.im / it.I.inert * 0.8;
      var fr = on ? 1.2 : it.gh > 0 ? 1 : it.I.ice ? 1.1 : 7; if (moon && !on) fr = Math.min(fr, 1.6); var dk = Math.exp(-fr * h), dw = Math.exp(-(on ? 3 : fr + 1) * h); it.vx *= dk; it.vz *= dk; it.w *= dw;
      if (it.nc > 0 && !on) { it.vx = it.vz = it.w = 0; } if (st.push && !on && !it.nc) { it.vx += st.push * (it.I.ice ? 1.6 : 1) * h; }
      it.x += it.vx * h; it.z += it.vz * h; it.a += it.w * h; it.hitv = 0; it.bn = null; it.aw = on || it.sq > 0 || it.gh > 0 || !!st.push || Math.abs(it.vx) + Math.abs(it.vz) + Math.abs(it.w) > 0.06; }
    for (i = 0; i < I.length; i++) { it = I[i]; if (it.aw && (it.on || Math.abs(it.vx) + Math.abs(it.vz) > 0.06)) for (k = 0; k < I.length; k++) { q = I[k]; if (!q.aw && hyp(q.x - it.x, q.z - it.z) < it.I.R + q.I.R + 0.1) q.aw = true; } } // les meubles au repos dorment
    for (var pass = 0; pass < 4; pass++) {
      st.ids.forEach(function (id) { p = st.pl[id]; if (!p || !p.it) return; it = byId(st, p.it); if (!it) { p.it = null; return; } var A = toW(it, p.gx, p.gz), ex = p.x - A[0], ez = p.z - A[1], l = hyp(ex, ez); if (l < 1e-5) return; var nx = ex / l, nz = ez / l, rx = A[0] - it.x, rz = A[1] - it.z, w = it.im ? wAt(it.im, it.ii, rx, rz, nx, nz) : 0, L = l / (1 + w); p.x -= nx * L; p.z -= nz * L; if (it.im) { corr(it, it.im, it.ii, rx, rz, nx, nz, L); } });
      for (i = 0; i < I.length; i++) { it = I[i]; if (!it.im || !it.aw) continue; var P = worldPolys(it), rr = it.I.R + 0.05;
        for (k = 0; k < st.stat.length; k++) { var W = st.stat[k]; if (it.x + rr < W.x0 || it.x - rr > W.x1 || it.z + rr < W.z0 || it.z - rr > W.z1) continue; if (it.gh > 0 && it.gh < 0.2) continue;
          for (j = 0; j < P.length; j++) { var c = sat(P[j], rectPoly(W)); if (!c) continue; var rx = c[3] - it.x, rz = c[4] - it.z, w = wAt(it.im, it.ii, rx, rz, c[0], c[1]), dep = Math.min(c[2], 0.12); if (pass === 0) { var vn = -((it.vx + it.w * rz) * c[0] + (it.vz - it.w * rx) * c[1]); if (vn > it.hitv) { it.hitv = vn; it.bn = [c[0], c[1]]; it.hw = W; } } corr(it, it.im, it.ii, rx, rz, c[0], c[1], dep / w); P = worldPolys(it); } }
        for (k = 0; k < I.length; k++) { var o = I[k]; if (o === it || !o.im || (k < i && it.on === o.on && o.aw) || (o.on && !it.on) || hyp(o.x - it.x, o.z - it.z) > it.I.R + o.I.R) continue; var Q = worldPolys(o); P = worldPolys(it);
          for (j = 0; j < P.length; j++) for (q = 0; q < Q.length; q++) { var s = sat(P[j], Q[q]); if (!s) continue; var ax = s[3] - it.x, az = s[4] - it.z, bx = s[3] - o.x, bz = s[4] - o.z, w1 = wAt(it.im, it.ii, ax, az, s[0], s[1]), w2 = wAt(o.im, o.ii, bx, bz, s[0], s[1]), dp = Math.min(s[2], 0.1) / (w1 + w2); if (pass === 0) { var rv = -(((it.vx + it.w * az) - (o.vx + o.w * bz)) * s[0] + ((it.vz - it.w * ax) - (o.vz - o.w * bx)) * s[1]); if (rv > it.hitv) { it.hitv = rv; it.bn = [s[0], s[1]]; it.hw = null; } if (rv > o.hitv) { o.hitv = rv; o.bn = [-s[0], -s[1]]; o.hw = null; } } corr(it, it.im, it.ii, ax, az, s[0], s[1], dp); corr(o, o.im, o.ii, bx, bz, -s[0], -s[1], dp); P = worldPolys(it); Q = worldPolys(o); } } }
      st.ids.forEach(function (id, n) { p = st.pl[id]; if (!p || p.wet > 0) return;
        if (p.dash <= 0 && p.ghost <= 0) for (i = 0; i < I.length; i++) { it = I[i]; if (it.id === p.it || it.fl || it.dr > 0 || it.out > 0 || hyp(it.x - p.x, it.z - p.z) > it.I.R + R + 0.02) continue; var l = toL(it, p.x, p.z), e = edgeOf(it, l[0], l[1]); if (e[4] >= R) continue; var d = Math.min(R - e[4], 0.12), c = Math.cos(it.a), s = Math.sin(it.a), nx = e[2] * c + e[3] * s, nz = -e[2] * s + e[3] * c, im = it.I.q > 1 && !it.on ? 0 : it.im * 0.5; var tot = 1 + im; p.x += nx * d / tot; p.z += nz * d / tot; if (im) { it.x -= nx * d * im / tot; it.z -= nz * d * im / tot; it.aw = true; } if (it.I.boing && pass === 0 && !p.it) { p.vx += nx * 2; p.vz += nz * 2; p.bo = [nx, nz]; } }
        for (var m = n + 1; m < st.ids.length; m++) { q = st.pl[st.ids[m]]; if (!q || q.wet > 0) continue; var dx = q.x - p.x, dz = q.z - p.z, g = hyp(dx, dz); if (g >= 2 * R || p.dash > 0 || q.dash > 0) continue; if (g < 1e-4) { dx = 0.01; dz = 0; g = 0.01; } var u = (2 * R - g) / g / 2; p.x -= dx * u; p.z -= dz * u; q.x += dx * u; q.z += dz * u; }
        var RW = !p.it ? R : (it = byId(st, p.it)) && it.sq > 0 ? 0.03 : 0.14; for (k = 0; k < st.stat.length; k++) { var W = st.stat[k], cx = clamp(p.x, W.x0, W.x1), cz = clamp(p.z, W.z0, W.z1), ex = p.x - cx, ez = p.z - cz, f = hyp(ex, ez); if (f >= RW) continue; if (f > 1e-6) { p.x = cx + ex / f * RW; p.z = cz + ez / f * RW; if (p.it) { p.wn = [ex / f, ez / f]; } } else { var a = p.x - W.x0, b = W.x1 - p.x, cc = p.z - W.z0, dd = W.z1 - p.z, mn = Math.min(a, b, cc, dd); if (mn === a) p.x = W.x0 - RW; else if (mn === b) p.x = W.x1 + RW; else if (mn === cc) p.z = W.z0 - RW; else p.z = W.z1 + RW; } if (W.k === 'd' && p.dash > 0) hitDoor(st, W.i, id); } });
    }
    for (i = 0; i < I.length; i++) { it = I[i]; if (it.fl || it.dr > 0 || it.out > 0) continue; var vx = (it.x - it.px) / h, vz = (it.z - it.pz) / h, wv = (it.a - it.pa) / h, sp = hyp(vx, vz); if (sp > 6) { vx *= 6 / sp; vz *= 6 / sp; } it.vx = vx; it.vz = vz; it.w = clamp(wv, -5, 5); if (it.I.boing && it.hitv > 1 && it.bn) { it.vx += it.bn[0] * it.hitv * 0.9; it.vz += it.bn[1] * it.hitv * 0.9; if (st.T - it.hc > 0.4) { it.hc = st.T; ev(st, ['boing', it.id]); } } if (!isFinite(it.x + it.z + it.a)) { it.x = it.home[0]; it.z = it.home[1]; it.a = 0; it.vx = it.vz = it.w = 0; }
      if (it.hitv > 1.2) it.peak = Math.max(it.peak || 0, it.hitv); if (it.hitv > 1.6 && it.hw && it.hw.k === 'd' && it.on) { var by = carriers(st, it)[0], rm = carriers(st, it).some(function (c) { return st.pl[c].ram > 0; }); if (rm) hitDoor(st, it.hw.i, by); } }
    st.ids.forEach(function (id) { p = st.pl[id]; if (!p || p.wet > 0) return; var vx = (p.x - p.px) / h, vz = (p.z - p.pz) / h, s = hyp(vx, vz); if (s > 8) { vx *= 8 / s; vz *= 8 / s; } if (p.dash <= 0) { p.vx = vx; p.vz = vz; if (p.bo) { p.vx = p.bo[0] * 4; p.vz = p.bo[1] * 4; p.bo = null; } } });
  }

  /* ================================ tour ================================ */
  function result(st, why) {
    var left = Math.max(0, st.D.s - st.t); if (!st.items.length && !st.stock.length && st.done > 0) { st.bonus = Math.round(left / 2); st.co += st.bonus; }
    st.ph = 'end'; var s = starsOf(st); st.res = { stars: s, ti: titles(st) }; void why;
    return { coop: { win: s > 0, stars: s, label: st.co + ' € sauvés sur ' + st.tot + ' €', lines: [['Meubles chargés', String(st.done)], ['Meubles en miettes', String(st.broke)], ['Portes défoncées', String(st.doorN)], ['Carreaux cassés', String(st.winN)], st.bonus ? ['Prime de rapidité', st.bonus + ' €'] : ['Gamelles', String(st.ids.reduce(function (a, q) { return a + (st.pl[q] ? st.pl[q].s.fall : 0); }, 0))]] } };
  }
  function starsOf(st) { var n = 0; st.goal.forEach(function (g) { if (st.co >= g) n++; }); return n; }
  function titles(st) { var o = {}, used = {}, L = []; st.ids.forEach(function (q) { var p = st.pl[q]; if (p) TITLES.forEach(function (t) { var v = p.s[t[0]] / (t[0] === 'brk' ? 25 : t[0] === 'dash' ? 6 : 1); if (v >= 1) L.push([v / (t[0] === 'load' ? 5 : 1), q, t]); }); }); L.sort(function (a, b) { return b[0] - a[0]; }); L.forEach(function (x) { if (o[x[1]] || used[x[2][0]]) return; o[x[1]] = x[2][1]; used[x[2][0]] = 1; }); st.ids.forEach(function (q) { if (st.pl[q] && !o[q]) o[q] = 'As du carton'; }); return o; }
  function hostTick(st, dt) {
    if (st.ph === 'end') return null; dt = clamp(dt || 0.05, 0, 0.2); st.T += dt;
    if (st.ph === 'cd') { st.cd -= dt; if (st.cd <= 0) { st.ph = 'run'; st.cd = 0; } return null; }
    st.t += dt; var i, it, p; if (!active(st)) return result(st); if (st.t >= st.D.s) return result(st);
    // événements
    if (st.ann) { st.ann.t -= dt; if (st.ann.t <= 0) { var k = st.ann.k; st.ann = null; fire(st, k); } } else if (st.t >= st.nextE && st.t < st.D.s - 14) { if (!st.evs.length) st.evs = shuffle(st.L.M.ev.slice()); announce(st, st.evs.pop()); st.nextE = st.t + st.D.ev * rnd(0.8, 1.2); }
    if (st.low > 0) st.low = Math.max(0, st.low - dt); st.push = 0; st.tilt = 0; if (st.sway) { st.sway.t += dt; var w = st.sway.t; if (w > 5) st.sway = null; else { st.tilt = Math.sin(w / 5 * Math.PI * 2) * st.sway.s; st.push = st.tilt * 7; } }
    if (Math.abs(st.tr.to - st.tr.x) > 0.01) { st.tr.x += clamp(st.tr.to - st.tr.x, -1.4 * dt, 1.4 * dt); if (Math.abs(st.tr.to - st.tr.x) <= 0.01) { st.tr.x = st.tr.to; } st.stat.forEach(function (w) { if (w.k === 't') { w.x0 = st.tr.x - 2.05; w.x1 = st.tr.x + 2.05; } }); st.fieldT = -9; }
    for (i = st.pud.length - 1; i >= 0; i--) { st.pud[i].t -= dt; if (st.pud[i].t <= 0) st.pud.splice(i, 1); }
    entities(st, dt);
    // joueurs : minuteurs, flaques, eau
    st.ids.forEach(function (q) { p = st.pl[q]; if (!p) return; ['stun', 'dash', 'dcd', 'ram', 'ghost'].forEach(function (k) { if (p[k] > 0) p[k] = Math.max(0, p[k] - dt); });
      if (p.wet > 0) { p.wet -= dt; if (p.wet <= 0) { var f = freeSpot(st, p.x, st.L.M.tr[2] - 1.2, 0.35); p.x = f[0]; p.z = f[1]; p.vx = p.vz = 0; p.wet = 0; } return; }
      if (p.pw && p.stun <= 0 && hyp(p.vx, p.vz) > 1.6 && Math.random() < (p.it ? 0.9 : 0.45) * dt) { stun(st, q, 0.9); ev(st, ['slide', q]); }
      if (p.it) p.hold += dt; if (p.dash > 0) return; if (inWater(st, p.x, p.z)) { if (p.it) drop(st, p); p.wet = 1.5; p.s.fall++; ev(st, ['splash', r2(p.x), r2(p.z), 0, q]); } });
    st.items.forEach(function (t) { t.nc = 0; t.peak = 0; }); st.ids.forEach(function (q) { p = st.pl[q]; if (p && p.it) { it = byId(st, p.it); if (it) it.nc++; else p.it = null; } }); st.items.forEach(function (t) { t.nd = needOf(st, t); });
    for (i = 0; i < SUB; i++) step(st, dt / SUB);
    // meubles
    for (i = st.items.length - 1; i >= 0; i--) { it = st.items[i]; if (!it) continue; if (it.fl) { it.fl.t += dt; var u = Math.min(1, it.fl.t / it.fl.T); it.x = it.fl.x0 + (it.fl.x1 - it.fl.x0) * u; it.z = it.fl.z0 + (it.fl.z1 - it.fl.z0) * u; it.a += it.fl.sp * dt; if (u >= 1) land(st, it); continue; }
      if (it.dr > 0) { it.dr -= dt; if (it.dr <= 0) { it.dr = 0; squash(st, it); ev(st, ['thud', it.id]); } continue; }
      if (it.out > 0) { it.out -= dt; if (it.out <= 0) { it.out = 0; var s = freeSpot(st, clamp(it.x, 1.5, st.L.W - 1.5), st.L.M.water ? 7 : it.z, 0.6); it.x = s[0]; it.z = s[1]; ev(st, ['fish', it.id]); } continue; }
      if (it.sq > 0) it.sq = Math.max(0, it.sq - dt); if (it.gh > 0) ghost(st, it, dt); if (it.peak > 1.25) { hurt(st, it, it.peak); if (it.dead) continue; }
      if (inWater(st, it.x, it.z)) { splashItem(st, it); continue; } if (it.nc && loadIf(st, it)) continue; if (!it.nc && hyp(it.vx, it.vz) > 0.3 && loadIf(st, it, it.by)) continue;
      if (clearOf(st, it.x, it.z) < 0.02) { var g = freeSpot(st, it.x, it.z, Math.min(0.55, it.I.half + 0.05)); it.x = g[0]; it.z = g[1]; it.vx = it.vz = it.w = 0; }
      life(st, it, dt); }
    carry(st, dt);
    // arrivages : les meubles du grenier tombent dès qu'il y a de la place
    if (st.stock.length && st.items.length < room(st) && st.T - (st.lastD || 0) > 1.6) { var fr = st.L.M.s.filter(function (s) { return st.items.every(function (t) { return hyp(t.x - s[0], t.z - s[1]) > t.I.R + 0.85; }) && st.ids.every(function (q) { var p = st.pl[q]; return !p || hyp(p.x - s[0], p.z - s[1]) > 1.3; }); }); if (fr.length) { st.lastD = st.T; var n = place(st, st.stock.shift(), pick(fr), 1.3); ev(st, ['fall', n.id]); } }
    if (!st.items.length && !st.stock.length) return result(st);
    st.ids.forEach(function (q) { p = st.pl[q]; if (!p) return; if (p.it) { it = byId(st, p.it); if (it) p.a = Math.atan2(it.x - p.x, it.z - p.z); } else if (p.stun <= 0 && p.dash <= 0 && hyp(p.ix, p.iz) > 0.15) p.a = Math.atan2(p.ix, p.iz); resolve(st, p); });
    plan(st); return null;
  }
  function ghost(st, it, dt) { it.gh = Math.max(0, it.gh - dt); if (it.nc) { it.gh = 0; return; } it.wa += rnd(-3, 3) * dt; it.vx += Math.sin(it.wa) * 5 * dt; it.vz += Math.cos(it.wa) * 5 * dt; it.w += 2 * dt; }
  function life(st, it, dt) { // meubles qui n'en font qu'à leur tête
    if (it.nc) { it.idle = 0; return; } it.idle += dt; var d, s;
    if (it.I.roam && it.idle > 1.5) { it.wa += rnd(-4, 4) * dt; if (it.hitv > 0.15) it.wa += 2; it.vx += (Math.sin(it.wa) * 0.9 - it.vx) * 0.5; it.vz += (Math.cos(it.wa) * 0.9 - it.vz) * 0.5; it.a = it.wa; }
    if (it.I.home && it.idle > 5) { d = hyp(it.home[0] - it.x, it.home[1] - it.z); if (d > 0.5 && lineOK(st, it.x, it.z, it.home[0], it.home[1], 0.45)) { s = 0.7 / d; it.vx += ((it.home[0] - it.x) * s - it.vx) * 0.5; it.vz += ((it.home[1] - it.z) * s - it.vz) * 0.5; if (!it.said) { it.said = 1; ev(st, ['mamie', it.id]); } } }
  }
  function hop(st, it) { // vraiment coincé : le meuble saute à la prochaine case libre vers le camion
    it.qn = 0; var F = truckField(st, it.I.half), P = follow(st, F, it.x, it.z, F.need, 4); if (!P) return; carriers(st, it).forEach(function (q) { drop(st, st.pl[q]); });
    it.fl = { x0: it.x, z0: it.z, x1: P[0], z1: P[1], t: 0, T: 0.6, c: 0, by: null, sp: 0, s: 1 }; ev(st, ['hop', it.id]); }
  function carry(st, dt) { // prises qui glissent, meubles coincés, objets qui échappent
    st.items.forEach(function (it) { if (!it.nc) return; var push = 0; st.ids.forEach(function (q) { var p = st.pl[q]; if (!p || p.it !== it.id) return; push += hyp(p.ix, p.iz); var A = toW(it, p.gx, p.gz), l = hyp(p.x - A[0], p.z - A[1]);
        if (l > 0.06 || p.wn) { var wn = p.wn || [0, 0], g = gripAt(it, p.x + wn[0] * 0.35, p.z + wn[1] * 0.35), k = clamp(l, 0.22, 0.6); p.wn = null; p.gx += (g[0] - p.gx) * k; p.gz += (g[1] - p.gz) * k; } if (l > 0.9) { drop(st, p); ev(st, ['drop', q]); }
        if (it.nc >= it.nd) p.wait = 0; else { p.wait += dt; if (p.wait > 0.7 && st.T - (it.sh || -9) > 3) { it.sh = st.T; ev(st, ['need', q]); } } });
      if (it.on && carriers(st, it).every(function (q) { return isAuto(st, st.pl[q]); })) { // des robots qui tournent en rond : petit coup de pouce
        var FF = truckField(st, it.I.half), dn = FF[cellOf(st, it.x, it.z)]; if (dn < (it.bf == null ? 1e8 : it.bf) - 0.6) { it.bf = dn; it.pt = 0; } else it.pt = (it.pt || 0) + dt; if (it.pt > 8) { it.pt = 0; it.bf = null; hop(st, it); return; } } else { it.pt = 0; it.bf = null; }
      if (it.on && push > 0.12) { it.stk += dt; if (it.stk > 1) { it.ps = hyp(it.x - it.sx, it.z - it.sz) < 0.25 && Math.abs(it.a - (it.sa || 0)) < 0.8 ? it.ps + 1 : 0; it.stk = 0; it.sx = it.x; it.sz = it.z; it.sa = it.a; if (it.ps >= 2) { it.ps = 0; if (hyp(it.x - (it.qx || 0), it.z - (it.qz || 0)) > 1) { it.qn = 0; it.qx = it.x; it.qz = it.z; } if (++it.qn >= 3) { hop(st, it); return; } it.sq = 1.8; ev(st, ['sq', it.id]); } } } else { it.stk = 0; it.ps = 0; it.sx = it.x; it.sz = it.z; }
      if (it.I.slip && it.on) { it.ht = (it.ht || 0) + dt; if (it.ht > it.I.slip) { it.ht = 0; var c = carriers(st, it), v = [0, 0]; c.forEach(function (q) { v[0] += st.pl[q].ix; v[1] += st.pl[q].iz; drop(st, st.pl[q]); st.pl[q].dcd = 0; }); it.vx = v[0] * 3.2; it.vz = v[1] * 3.2; it.by = c[0]; ev(st, ['slip', it.id, c[0]]); } } });
    st.ids.forEach(function (q) { var p = st.pl[q]; if (!p) return; if (!p.it && hyp(p.ix, p.iz) > 0.4 && p.stun <= 0) { p.stk += dt; if (p.stk > 1) { if (hyp(p.x - p.sx, p.z - p.sz) < 0.15) p.ns = (p.ns || 0) + 1; else p.ns = 0; p.stk = 0; p.sx = p.x; p.sz = p.z; if (p.ns >= 3) { p.ns = 0; p.ghost = 1; } } } else { p.stk = 0; p.sx = p.x; p.sz = p.z; } if (clearOf(st, p.x, p.z) < -0.01 || p.x < -0.2 || p.x > st.L.W + 0.2) { var f = freeSpot(st, p.x, p.z, 0.35); p.x = f[0]; p.z = f[1]; } });
  }

  /* ================================ chef d'équipe (robots et coup de main) ================================ */
  function truckField(st, half) { var k = half < 0.33 ? 0.33 : half < 0.5 ? 0.5 : 0.66; if (!st.F || st.T - (st.fieldT || -9) > 0.7 || st.fv !== st.navV) { st.F = {}; st.fieldT = st.T; st.fv = st.navV; st.soft = softMap(st); } if (!st.F[k]) { var s = []; for (var i = 0; i < st.clr.length; i++) { var x = (i % st.L.nx + 0.5) * CELL, z = (Math.floor(i / st.L.nx) + 0.5) * CELL; if (Math.abs(x - st.tr.x) < 1.2 && z > st.L.M.tr[2] - 1.3 && st.clr[i] >= Math.min(k, 0.4)) s.push(i); } st.F[k] = field(st, s, k, st.soft); st.F[k].need = k; } return st.F[k]; }
  function isAuto(st, p) { return st.T - p.auto < 1 || !p.on; }
  function gripsOf(it) { var I = it.I, o = []; if (I.long) o.push([I.hx + 1, 0], [-I.hx - 1, 0], [0, I.hz + 1], [0, -I.hz - 1]); else o.push([I.hx + 1, 0], [-I.hx - 1, 0], [0, I.hz + 1], [0, -I.hz - 1]); return o.map(function (l) { var e = edgeOf(it, l[0], l[1]); return [e[0] + e[2] * GRIP, e[1] + e[3] * GRIP]; }); }
  function bestGrip(st, p, it) { // prise libre et atteignable : les bouts d'abord pour les meubles longs
    if (p.gj !== it.id) { p.gj = it.id; p.gk = -1; p.gb = {}; p.gt = st.T; } else if (st.T - p.gt > 5 && p.gk >= 0) { p.gb[p.gk] = (p.gb[p.gk] || 0) + 1; p.gk = -1; p.gt = st.T; p.WF = null; if (p.ghost <= 0) p.ghost = 1.2; } // prise jamais atteinte : on en essaie une autre
    var bk = -1, best = null, m = 1e9, F = truckField(st, it.I.half), P = follow(st, F, it.x, it.z, F.need, 4), ux = P ? P[0] - it.x : 0, uz = P ? P[1] - it.z : 1, ul = hyp(ux, uz) || 1, solo = needOf(st, it) < 2; gripsOf(it).forEach(function (g, i) { var w = toW(it, g[0], g[1]), c = clearOf(st, w[0], w[1], true), s = hyp(w[0] - p.x, w[1] - p.z) + (c < 0.2 || blocked(st, it.x, it.z, w[0], w[1]) ? 30 : 0) + (i === p.gk ? -4 : 0) + 9 * (p.gb[i] || 0) + (it.I.long && i > 1 ? 2 : 0) - (solo ? 1.3 : 0.4) * ((w[0] - it.x) * ux + (w[1] - it.z) * uz) / ul / (hyp(w[0] - it.x, w[1] - it.z) || 1); st.ids.forEach(function (q) { var o = st.pl[q]; if (o && o !== p && o.it === it.id) { var g2 = hyp(o.x - w[0], o.z - w[1]); s += g2 < 0.75 ? 14 : 5 * Math.max(0, 1.7 - g2); } }); st.items.forEach(function (o) { if (o === it || o.fl || o.out > 0) return; var l = toL(o, w[0], w[1]); if (hyp(o.x - w[0], o.z - w[1]) < o.I.R + 0.3 && edgeOf(o, l[0], l[1])[4] < 0.15) s += 9; }); if (s < m) { m = s; best = w; bk = i; } }); if (bk !== p.gk) { p.gk = bk; p.WF = null; } return best;
  }
  function assign(st) {
    var free = st.ids.filter(function (q) { var p = st.pl[q]; return p && !p.it && isAuto(st, p) && p.wet <= 0; }), cnt = {}; st.ids.forEach(function (q) { var p = st.pl[q]; if (p && p.it) cnt[p.it] = (cnt[p.it] || 0) + 1; });
    var F = truckField(st, 0.33), tasks = st.items.filter(function (t) { return !t.fl && t.dr <= 0 && t.out <= 0; }).map(function (t) { var n = needOf(st, t), c = cnt[t.id] || 0, d = F[cellOf(st, t.x, t.z)]; return { t: t, m: n - c, s: (c && c < n ? -60 : 0) + (d < 1e9 ? d : 40) * 0.5 - t.I.v * 0.05 + (t.I.roam ? 6 : 0) }; }).filter(function (k) { return k.m > 0; });
    var cap = st.ids.filter(function (q) { var p = st.pl[q]; return p && isAuto(st, p); }).length, single = cap < 2; tasks.forEach(function (k) { if (k.m > free.length && !(cnt[k.t.id] > 0)) k.s += single && k.t.I.q > 1 ? 30 : 80; });
    st.ids.forEach(function (q) { var p = st.pl[q]; if (p && !p.it) { p.old = p.job; p.job = null; } }); tasks.sort(function (a, b) { return a.s - b.s; });
    while (free.length && tasks.length) { // le couple tâche / robot le moins cher
      var bi = 0, bs = 1e9; tasks.slice(0, 7).forEach(function (k, i) { var d = 1e9; free.forEach(function (q) { var p = st.pl[q]; d = Math.min(d, hyp(p.x - k.t.x, p.z - k.t.z) - (p.old === k.t.id ? 4 : 0)); }); if (k.s + d < bs) { bs = k.s + d; bi = i; } }); var K = tasks.splice(bi, 1)[0];
      free.sort(function (a, b) { var A = st.pl[a], B = st.pl[b]; return hyp(A.x - K.t.x, A.z - K.t.z) - (A.old === K.t.id ? 4 : 0) - hyp(B.x - K.t.x, B.z - K.t.z) + (B.old === K.t.id ? 4 : 0); }); for (var i = 0; i < K.m && free.length; i++) st.pl[free.shift()].job = K.t.id; }
  }
  function plan(st) {
    if (st.T - (st.planT || -9) > 0.45) { st.planT = st.T; assign(st); st.ids.forEach(function (q) { if (st.pl[q]) st.pl[q].WF = null; }); }
    st.tk = (st.tk || 0) + 1; st.ids.forEach(function (q, i) { var p = st.pl[q]; if (!p) return; if (!isAuto(st, p) && !(p.on === false)) { p.h = null; return; } if (p.h && p.hi === p.it && (st.tk + i) % 2) return; p.hi = p.it; p.h = p.wet > 0 || p.stun > 0 ? [0, 0, ''] : p.it ? hCarry(st, q, p) : hWalk(st, q, p); });
  }
  function hWalk(st, pid, p) {
    var it = p.job && byId(st, p.job); if (!it) { // rien à porter : dégager la zone et attendre le prochain arrivage
      if (st.stock.length || st.items.length) { var c = st.L.M.s[(st.ids.indexOf(pid) * 3 + 1) % st.L.M.s.length]; return walkTo(st, p, c[0], c[1], 1.1); } return [0, 0, '']; }
    var g = bestGrip(st, p, it), d = hyp(g[0] - p.x, g[1] - p.z);
    p.tgn = p.tg === it.id && hyp(p.vx, p.vz) < 0.6 ? (p.tgn || 0) + 1 : 0; if (p.tj !== it.id) { p.tj = it.id; p.tgc = 0; } if (p.tg === it.id) p.tgc++; if (d < 0.9 && p.la === 'Ouvrir') return [0, 0, 'a']; if (p.tg === it.id && (d < 0.7 || p.tgn > 25 || p.tgc > 70)) return [clamp((it.x - p.x), -0.3, 0.3), clamp((it.z - p.z), -0.3, 0.3), 'a'];
    if (d < 0.35 && p.tg && p.tg !== it.id) return [clamp((it.x - p.x), -1, 1), clamp((it.z - p.z), -1, 1), ''];
    return walkTo(st, p, g[0], g[1], 0.12);
  }
  function walkTo(st, p, x, z, stop) {
    var d = hyp(x - p.x, z - p.z); if (d < stop) return [0, 0, '']; if (d < 1.1 && !blocked(st, p.x, p.z, x, z)) { return nudge(st, p, (x - p.x) / d, (z - p.z) / d); }
    if (!p.WF) p.WF = field(st, [cellOf(st, x, z)], 0.28, st.soft || softMap(st)); var P = follow(st, p.WF, p.x, p.z, 0.3, 5); if (!P) { var f = freeSpot(st, x, z, 0.3); P = f; }
    if (P[2] >= 1e9) P = [x, z]; var dx = P[0] - p.x, dz = P[1] - p.z, l = hyp(dx, dz) || 1; if (p.td !== null && p.la === 'Ouvrir') return [dx / l * 0.4, dz / l * 0.4, 'a']; return nudge(st, p, dx / l, dz / l);
  }
  function nudge(st, p, dx, dz) { // saute par-dessus ce qui bloque
    var s = hyp(p.vx, p.vz); p.slow = s < 0.5 ? (p.slow || 0) + 1 : 0; if (p.slow > 16 && p.lb === 'Élan') { p.slow = 0; return [dx, dz, 'b']; } return [dx, dz, '']; }
  function hCarry(st, pid, p) {
    var it = byId(st, p.it); if (!it) return [0, 0, '']; if (it.nc < it.nd) { if (p.wait > 9 && !st.ids.some(function (q) { return st.pl[q] && st.pl[q].job === it.id && !st.pl[q].it; })) return [0, 0, 'a']; return [0, 0, '']; }
    var hum = null; st.ids.forEach(function (q) { var o = st.pl[q]; if (!o || o === p || o.it !== it.id) return; if (st.T - o.hup < 1.4 && p.lb === 'Lancer') hum = 'hup'; else if (!isAuto(st, o) && hum !== 'hup') hum = o; }); if (hum === 'hup') return [0, 0, 'b'];
    var F = truckField(st, it.I.half), P = follow(st, F, it.x, it.z, F.need, 5); if (!P || P[2] >= 1e9) { P = [st.tr.x, st.L.M.tr[2] - 0.7]; } if (P[2] < 1) P = [clamp(it.x, st.tr.x - 1.2, st.tr.x + 1.2), st.L.M.tr[2] - 0.3];
    var dx = P[0] - it.x, dz = P[1] - it.z, l = hyp(dx, dz) || 1; dx /= l; dz /= l; if (hum) { var hx = hum.ix, hz = hum.iz, hl = hyp(hx, hz); dx = dx * 0.45 + hx; dz = dz * 0.45 + hz; if (hl < 0.2) { dx *= 0.5; dz *= 0.5; } }
    var w = 0, ax = it.a, hl2 = it.I.hx, mate = null; if (!it.I.long) { st.ids.forEach(function (q) { var o = st.pl[q]; if (o && o !== p && o.it === it.id) mate = o; }); var ux = p.x - (mate ? mate.x : it.x), uz = p.z - (mate ? mate.z : it.z); ax = Math.atan2(-uz, ux); hl2 = it.I.hx + 0.5; }
    { var want = Math.atan2(-dz, dx), e = wrap(want - ax); if (e > Math.PI / 2) e -= Math.PI; if (e < -Math.PI / 2) e += Math.PI; w = clamp(e * 2.2, -1.6, 1.6); if (Math.abs(e) > 0.5 && clearOf(st, it.x + dx * 0.8, it.z + dz * 0.8, true) < hl2) { dx *= 0.4; dz *= 0.4; } }
    if (it.ps + it.qn * 2 >= 1 && !hum && st.T - (p.rg || -9) > 6) { var o2 = null, me = st.ids.indexOf(pid); st.ids.forEach(function (q, i) { var o = st.pl[q]; if (o && o !== p && o.it === it.id && i < me) o2 = o; }); // mal placé : on lâche et on se remet du bon côté
      if ((it.nd > 1 && o2 && hyp(o2.x - p.x, o2.z - p.z) < Math.max(1, it.I.hz * 2 + 0.3)) || (it.nd < 2 && (p.x - it.x) * dx + (p.z - it.z) * dz < -0.2)) { p.rg = st.T; return [0, 0, 'a']; } }
    var rx = p.x - it.x, rz = p.z - it.z, vx = dx + w * rz * 0.55, vz = dz - w * rx * 0.55, m = hyp(vx, vz); if (m > 1) { vx /= m; vz /= m; }
    var act = ''; if (p.td !== null && p.lb === 'Forcer' && p.dcd <= 0) act = 'b'; return [vx, vz, act];
  }
  var LV = { facile: { v: 0.62, act: 0.07, dream: 0.42 }, normal: { v: 0.84, act: 0.2, dream: 0.13 }, fort: { v: 1, act: 0.6, dream: 0 } };
  function bot(sn, pid, level) {
    if (!sn || sn.ph !== 'run' || !sn.me) return null; var M = sn.me, L = LV[level] || LV.normal, h = M.h, s = 0, i; for (i = 0; i < String(pid).length; i++) s = (s * 31 + String(pid).charCodeAt(i)) % 997;
    if (M.dn & 1) return { t: 'bt', id: 'a', d: 0 }; if (M.dn & 2) return { t: 'bt', id: 'b', d: 0 }; if (!h) return { t: 'mv', x: 0, z: 0, b: 1 };
    var dream = L.dream && Math.sin(sn.T * 0.83 + s * 1.7) + Math.sin(sn.T * 0.37 + s) > 2 - L.dream * 4;
    if (dream) return { t: 'mv', x: 0, z: 0, b: 1 }; if (h[2] && Math.random() < L.act) return { t: 'bt', id: h[2], d: 1 }; return { t: 'mv', x: r2(h[0] * L.v), z: r2(h[1] * L.v), b: 1 };
  }

  /* ================================ départs, retours, instantané ================================ */
  function hostLeave(st, pid) { var p = st.pl[pid]; if (!p) return; if (p.it) drop(st, p); delete st.pl[pid]; st.ids = st.ids.filter(function (q) { return q !== pid; }); }
  function hostConn(st, pid, on) { var p = st.pl[pid]; if (!p) return; p.on = !!on; p.ix = p.iz = 0; p.bt = {}; }
  function snapshot(st, pid) {
    var me = st.pl[pid], o = { T: r2(st.T), ph: st.ph, k: st.id, df: st.dn, left: Math.ceil(st.D.s - st.t), tr: r2(st.tr.x), mv: Math.abs(st.tr.to - st.tr.x) > 0.02 ? 1 : 0, co: st.co, goal: st.goal, tot: st.tot, rest: st.items.length + st.stock.length, stk: st.stock.length, nb: st.cnt,
      I: st.items.map(function (t) { return [t.id, t.I.i, r2(t.x), r2(t.z), r2(t.a), Math.round(t.hp), t.fl ? r2(Math.sin(Math.PI * Math.min(1, t.fl.t / t.fl.T)) * 1.5 + 0.3) : t.dr > 0 ? r2(t.dr) : 0, (t.fl ? 1 : 0) | (t.dr > 0 ? 2 : 0) | (t.out > 0 ? 4 : 0) | (t.sq > 0 ? 8 : 0) | (t.gh > 0 ? 16 : 0) | (t.on && t.nc ? 32 : 0) | (t.I.slip && t.ht > t.I.slip - 1 && t.nc ? 64 : 0), t.nc || 0, needOf(st, t)]; }),
      P: st.ids.map(function (q) { var p = st.pl[q]; return [q, r2(p.x), r2(p.z), r2(p.a), (p.stun > 0 ? 1 : 0) | (p.dash > 0 ? 2 : 0) | (p.wet > 0 ? 4 : 0) | (p.ram > 0 ? 8 : 0), p.it || 0]; }),
      D: st.door.map(function (d) { return d.s; }), W: st.win, ev: st.ev };
    if (st.ph === 'cd') o.cd = r2(st.cd); if (st.pud.length) o.pu = st.pud.map(function (q) { return [q.id, r2(q.x), r2(q.z), q.r, q.pond ? 1 : 0]; }); if (st.ent.length) o.E = st.ent.map(function (e) { return [e.id, e.k, r2(e.x), r2(e.z), r2(e.a), e.w > 0 ? 1 : 0]; }); if (st.tilt) o.ti = r2(st.tilt); if (st.low > 0) o.lo = 1;
    if (me && st.ph === 'run') { o.me = { a: me.la, b: me.lb, tg: me.tg || 0, td: me.td === null || me.td === undefined ? -1 : me.td, dc: r2(clamp(me.dcd / 1.6, 0, 1)), dn: (me.bt.a ? 1 : 0) | (me.bt.b ? 2 : 0) }; if (me.h) o.me.h = [r2(me.h[0]), r2(me.h[1]), me.h[2]]; }
    if (st.ph === 'end') o.end = { s: st.res.stars, ti: st.res.ti, dn: st.done, br: st.broke, dr: st.doorN, wi: st.winN, bo: st.bonus }; return o;
  }
  global.DemenageursCore = { ITEMS: ITEMS, KEYS: KEYS, MAPS: MAPS, MAP_IDS: MAP_IDS, DIFF: DIFF, EVENTS: EVENTS, TITLES: TITLES, COUNT: COUNT, countOf: countOf, STARS: STARS, CD_S: CD_S, DOOR_COST: DOOR_COST, WIN_COST: WIN_COST, build: build, rebuild: rebuild, place: place, field: field, cellOf: cellOf, clearOf: clearOf, follow: follow, truckField: truckField, needOf: needOf, carriers: carriers, byId: byId, worldPolys: worldPolys, sat: sat, toW: toW, toL: toL, edgeOf: edgeOf, gripAt: gripAt, resolve: resolve, announce: announce, launch: launch, hurt: hurt, worth: worth, inZone: inZone, stun: stun, puddle: puddle, starsOf: starsOf, freeSpot: freeSpot, step: step,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
