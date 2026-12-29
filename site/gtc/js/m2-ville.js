/* Grand Thune City — MODULE 2 « La ville et les déplacements ».
 * Moteur commun à toutes les régions (plans : regions.js et regions/<id>.js) : routes à double sens, trottoirs,
 * piétons et circulation, voitures (vitesse / tenue de route), entrée dans les propriétés, GPS, cycle jour/nuit.
 * Sans DOM. Les flics et gangs (module 4) réutilisent piétons, voitures, collisions, ligne de vue et champ de poursuite.
 */
var BetonVille = (function () {
  'use strict';
  var Rg = BetonRegions, T = Rg.T, P = Rg.P, NB = 0, W = 0, H = 0; // NB, W, H : taille de la région en cours
  var ROAD = 1, WALK = 2, GRASS = 3, BUILD = 4, WATER = 5, PLAZA = 6;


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
    yacht: { n: 'Yacht « Petit Baron »', v: 250, acc: 150, grip: 2, steer: 1.6, hp: 300, len: 80, wid: 30, boat: true },
    coupe: { n: 'Lynx Coupé', v: 345, acc: 300, grip: 6.4, steer: 2.7, hp: 105, len: 42, wid: 22 },
    supercar: { n: 'Aiguille R', v: 395, acc: 350, grip: 7, steer: 2.8, hp: 95, len: 44, wid: 24 },
    pickup: { n: 'Bison pick-up', v: 260, acc: 200, grip: 5.4, steer: 2.3, hp: 160, len: 52, wid: 24 },
    toutterrain: { n: 'Chamois 4x4', v: 265, acc: 215, grip: 5.8, steer: 2.4, hp: 170, len: 46, wid: 24 },
    cabriolet: { n: 'Riviera décapotable', v: 285, acc: 220, grip: 5.2, steer: 2.4, hp: 110, len: 46, wid: 23 },
    volante: { n: 'Nimbus', v: 360, acc: 320, grip: 5.6, steer: 2.7, hp: 110, len: 44, wid: 23 },
    velo: { n: 'Vélo de plage', v: 150, acc: 170, grip: 7.5, steer: 3.4, hp: 50, len: 20, wid: 9, moto: true },
    jetski: { n: 'Jet-ski Dauphin', v: 310, acc: 300, grip: 2.8, steer: 3, hp: 90, len: 24, wid: 11, boat: true }
  };
  /* météo (module empire) : adhérence globale */
  var WGRIP = 1;
  var TOLE = 0.45; // la voiture du joueur encaisse mieux les chocs : une poursuite dure, sans finir à pied au bout de dix secondes
  function setGrip(g) { WGRIP = g > 0 ? g : 1; }
  var CAR_COLS = Rg.CAR_COLS;
  var SHIRTS = ['#FF6B6B', '#4ECDC4', '#FFE66D', '#A06CD5', '#F7FFF7', '#FF9F1C', '#2EC4B6', '#E71D36', '#5BC0EB', '#9BC53D'];
  var SKINS = ['#F1C27D', '#E0AC69', '#C68642', '#8D5524', '#FFDBAC'];

  /* ---------- région en cours (une seule en mémoire) ----------
   * Le plan est reconstruit à la demande, jamais sauvegardé. Des régions quittées, il ne reste que la liste de leurs lieux (prix, usines). */
  var DISTRICTS = Rg.QUARTIERS, DLIST = [], PLACES = [], REG = null, CITY = null, ILES = {}, INDEX = {}, ILE = null;
  /** @returns {any} */
  function city() { if (!CITY) { if (!REG) activer(Rg.DEFAUT); CITY = REG.construire(REG); CITY.region = REG.id; CITY.ile = ILE; } return CITY; }
  function blockDistrict(bx, by) { return REG.quartier(bx, by); }
  function noter(id, plan) { var o = {}, k, p; for (k in plan.props) { p = plan.props[k]; o[k] = { id: p.id, type: p.type, name: p.name, d: p.d, door: p.door, ailleurs: id }; } return (INDEX[id] = o); }
  function activer(id) {
    var f = Rg.fiche(id) || Rg.fiche(Rg.DEFAUT); if (!f) throw new Error('aucune région déclarée'); if (REG === f) return f;
    if (CITY && !INDEX[REG.id]) noter(REG.id, CITY);
    REG = f; CITY = null; NB = f.NB; W = H = f.W; DLIST = f.ordre; PLACES = f.lieux; ILE = ILES[f.id] || null; Rg.prevenir(f.id); return f;
  }
  /* À appeler avant tout calcul sur une partie : place le moteur dans la région de cette partie (ne coûte rien si elle y est déjà). */
  function suivre(st) { var r = st.region || Rg.DEFAUT; if (!REG || REG.id !== r) { if (!Rg.fiche(r)) { r = Rg.DEFAUT; if (REG && REG.id === r) return REG; } activer(r); } return REG; }
  function region() { if (!REG) activer(Rg.DEFAUT); return REG; }
  /* Le contenu « nom » (histoire, territoires, large…) existe-t-il ici ? */
  function a(nom) { return !!region().systemes[nom]; }
  /* Un contenu déclaré avec region: '…' (mission, activité) se joue-t-il ici ? Sans mention : Port-Lagune. */
  function ici(o) { return (o && o.region || Rg.DEFAUT) === region().id; }
  function bassin(bx, by) { return REG.bassin(bx, by); }
  /* Pas de carrefour à cet endroit : hors de la grille, ou en mer (fiche.carrefour, voir docs/REGIONS.md). */
  /** @param {number} i @param {number} j */
  function hors(i, j) { return i < 0 || j < 0 || i > NB || j > NB || !!REG.carrefour && !REG.carrefour(i, j); }
  /* Ce qu'est un quartier (centre, port, banlieue, villas, industrie), quel que soit son nom, et le gang qui y traîne. */
  /** @param {string} d */
  function genre(d) { var q = DISTRICTS[d]; return q && q.genre || d; }
  /** @param {string} d */
  function bande(d) { var q = DISTRICTS[d]; return q && q.bande || null; }
  /* Une case au hasard (carrefour ou bloc) parmi n. Dans une ville plus grande que Port-Lagune : seulement à portée du point p sur cet axe,
   * sinon presque tous les essais tomberaient trop loin. Toujours un seul tirage. */
  /** @param {any} st @param {number} n @param {number} p @param {number} portee */
  function caseVers(st, n, p, portee) {
    var a = 0, b = n - 1, k; if (NB > 8) { k = Math.ceil(portee / (P * T)) + 1; p = Math.floor(p / (P * T)); a = Math.max(0, Math.min(b, p) - k); b = Math.max(a, Math.min(b, p + k)); }
    return a + Math.floor(BetonCore.rnd(st) * (b - a + 1));
  }
  /* Premier lieu de ce type dans la région (commissariat, hôpital) ; à défaut, le point de départ. */
  /* Lieu de ce type dans la région : le plus proche de (x, y), ou le premier sans position ; aucun : le point de départ. */
  function lieu(type, x, y) { var L = city().places.filter(function (p) { return p.type === type; }), c = CITY; if (x != null) L.sort(function (a, b) { return Math.hypot(a.door.x - x, a.door.y - y) - Math.hypot(b.door.x - x, b.door.y - y); }); return L[0] || { id: '', type: type, name: REG.n, d: DLIST[0], door: { x: c.spawn.x, y: c.spawn.y } }; }

  /* ---------- île du large (posée par m8-large.js ; sans lui, rien ne change) ----------
   * ILE = { x0, y0, W, H (tuiles), tiles, docks, places, parking, relief(x, y), mer } : mer = tuiles navigables ajoutées à l'est. */
  function poserIle(o, rid) { rid = rid || Rg.DEFAUT; ILES[rid] = o; if (REG && REG.id === rid) { ILE = o; if (CITY) CITY.ile = o; } }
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
  /* ---------- objets solides (poteaux, troncs, piles, talus, monuments) ----------
   * Une seule source pour la simulation et le décor : le plan (arbres, lampadaires, décors) et ce que la région ajoute (REG.solides : tout de suite ;
   * REG.solidesProches : au fil des besoins). Formes : cercle {x,y,r}, rectangle {x,y,w,h} (demi-côtés, tourné de ux,uy), ou {forme(x,y,r)}. */
  var CASE_S = 256;
  function solides() {
    var c = city(); if (c.sol) return c.sol;
    var S = c.sol = /** @type {any} */ ({ cases: {}, vus: {} });
    S.ajouter = function (o) {
      var ex = (o.r != null ? o.r : Math.hypot(o.w, o.h)) + 40, i, j; // marge : le rayon du plus gros mobile
      for (i = Math.floor((o.x - ex) / CASE_S); i <= Math.floor((o.x + ex) / CASE_S); i++) for (j = Math.floor((o.y - ex) / CASE_S); j <= Math.floor((o.y + ex) / CASE_S); j++) (S.cases[i + ',' + j] || (S.cases[i + ',' + j] = [])).push(o);
    };
    c.trees.forEach(function (t) { S.ajouter({ x: t.x, y: t.y, r: 4.5 }); });
    if (REG.monde) c.lamps.forEach(function (l) { S.ajouter({ x: l.x, y: l.y, r: 2.2 }); }); // ailleurs, le mobilier de rue se renverse au passage (3d/mobilier.js)
    c.decos.forEach(function (o) {
      var d = posee(o);
      var r = { fountain: 34, chimney: 11, crane: 6, statue: 12 }[d.k]; if (r) S.ajouter({ x: d.x, y: d.y, r: r });
      if (d.k === 'wheel') [-30, 30].forEach(function (e) { S.ajouter({ x: d.x + e, y: d.y, r: 7 }); });
    });
    if (REG.solides) REG.solides(c, S.ajouter);
    return S;
  }
  /* Où un objet du plan est réellement dressé (la fiche peut le décaler sans toucher au plan publié) : lu par le décor et par la collision. */
  function posee(o) { return region().place ? region().place(o) : o; }
  /* Le premier solide touché par le cercle : {nx, ny, p} (normale de sortie, profondeur) ou null. */
  function touche(o, x, y, r) {
    if (o.forme) return o.forme(x, y, r);
    var dx = x - o.x, dy = y - o.y, d;
    if (o.r != null) { d = Math.hypot(dx, dy); return d >= r + o.r ? null : d < 1e-4 ? { nx: 1, ny: 0, p: r + o.r } : { nx: dx / d, ny: dy / d, p: r + o.r - d }; }
    var ux = o.ux == null ? 1 : o.ux, uy = o.uy || 0, u = dx * ux + dy * uy, v = -dx * uy + dy * ux, cu = Math.max(-o.w, Math.min(o.w, u)), cv = Math.max(-o.h, Math.min(o.h, v)), eu = u - cu, ev = v - cv, p;
    d = Math.hypot(eu, ev);
    if (d >= r) return null;
    if (d > 1e-4) { eu /= d; ev /= d; p = r - d; }
    else if (o.w - Math.abs(u) < o.h - Math.abs(v)) { eu = u < 0 ? -1 : 1; ev = 0; p = o.w - Math.abs(u) + r; }
    else { eu = 0; ev = v < 0 ? -1 : 1; p = o.h - Math.abs(v) + r; }
    return { nx: eu * ux - ev * uy, ny: eu * uy + ev * ux, p: p };
  }
  /* Repousse un cercle hors des tuiles et des objets solides. Renvoie {x,y,hit,nx,ny}. boat : vrai pour un bateau, ou une fonction (tx, ty) → solide ?
   * libre : sans les objets (engin en l'air). Les bateaux ne les voient jamais. */
  function pushOut(x, y, r, boat, libre) {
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
    if (libre !== true && (!boat || libre === false)) {
      var S = solides();
      if (REG.solidesProches) REG.solidesProches(CITY, x, y, S);
      var L = S.cases[Math.floor(x / CASE_S) + ',' + Math.floor(y / CASE_S)];
      if (L) for (var i = 0; i < L.length; i++) { var t = touche(L[i], x, y, r); if (t) { x += t.nx * t.p; y += t.ny * t.p; nx += t.nx; ny += t.ny; hit = true; } }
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
  /* Très grand monde : champ limité à FENETRE tuiles autour de la cible, tableaux réemployés (un pour la police, un pour le GPS). */
  var FENETRE = 110, BUF = [];
  function flowField(x, y, gps) {
    var c = city(), n = W * H, grand = W > 400, k = gps ? 1 : 0, B = grand ? BUF[k] : null, i;
    if (!B || B.d.length !== n) { B = { d: new Int16Array(n), q: new Int32Array(grand ? 4 * FENETRE * FENETRE + 8 * FENETRE + 4 : n), t: 0 }; B.d.fill(-1); if (grand) BUF[k] = B; }
    else for (i = 0; i < B.t; i++) B.d[B.q[i]] = -1;
    var d = B.d, q = B.q;
    var tx = Math.max(0, Math.min(W - 1, Math.floor(x / T))), ty = Math.max(0, Math.min(H - 1, Math.floor(y / T)));
    var s = ty * W + tx, h = 0, t = 0, x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
    if (grand) { x0 = Math.max(0, tx - FENETRE); x1 = Math.min(W - 1, tx + FENETRE - 1); y0 = Math.max(0, ty - FENETRE); y1 = Math.min(H - 1, ty + FENETRE - 1); }
    d[s] = 0; q[t++] = s;
    var gene = gps ? encombrees() : null; // itinéraires : une case avec un poteau ou un tronc se touche mais ne se traverse pas
    while (h < t) {
      var cur = q[h++], cx = cur % W, cy = (cur / W) | 0, nd = d[cur] + 1;
      if (gene && gene[cur] && cur !== s) continue;
      if (cx > x0 && d[cur - 1] < 0 && passable(c.tiles[cur - 1])) { d[cur - 1] = nd; q[t++] = cur - 1; }
      if (cx < x1 && d[cur + 1] < 0 && passable(c.tiles[cur + 1])) { d[cur + 1] = nd; q[t++] = cur + 1; }
      if (cy > y0 && d[cur - W] < 0 && passable(c.tiles[cur - W])) { d[cur - W] = nd; q[t++] = cur - W; }
      if (cy < y1 && d[cur + W] < 0 && passable(c.tiles[cur + W])) { d[cur + W] = nd; q[t++] = cur + W; }
    }
    B.t = t;
    return d;
  }
  function encombrees() {
    var c = city(); if (c.gene) return c.gene;
    var g = c.gene = new Uint8Array(W * H);
    (REG.monde ? c.lamps.concat(c.trees) : c.trees).forEach(function (o) { var tx = Math.floor(o.x / T), ty = Math.floor(o.y / T); if (tx >= 0 && ty >= 0 && tx < W && ty < H) g[ty * W + tx] = 1; });
    return g;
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
    city(); if (REG.route) { var it = REG.route(fx, fy, tx, ty); if (it) return it; } // grand monde : d'une ville à l'autre par les autoroutes
    var ff = flowField(tx, ty, true), pts = [], x = fx, y = fy, guard = 0, last = -1;
    var cx = Math.floor(fx / T), cy = Math.floor(fy / T);
    var cur = cy * W + cx;
    if (cx < 0 || cy < 0 || cx >= W || cy >= H || ff[cur] < 0) return { pts: [{ x: tx, y: ty }], d: Math.hypot(tx - fx, ty - fy) };
    pts.push({ x: fx, y: fy });
    while (ff[cur] > 0 && guard++ < W * H) { // le champ descend à chaque pas : la traversée d'une grande ville va jusqu'au bout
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
  /* Couleurs et modèles de la circulation : ceux de la région si sa fiche en donne (couleurs, vehicules), sinon ceux de tout le jeu. */
  function palette() { return REG && REG.couleurs || CAR_COLS; }
  function modele(type, tirage) { var l = REG && REG.vehicules; return l ? l[Math.floor(tirage * 97) % l.length] : variante(type, tirage * 37.31 % 1); } // sans tirage de plus : le hasard des autres régions ne bouge pas
  /* Modèles plus rares de la circulation, selon l'année de la région. */
  function variante(type, k) {
    if (!(REG && REG.monde)) return type; // les villes d'avant gardent leur circulation : missions et robots d'essai en dépendent
    var an = REG && REG.epoque && REG.epoque.an || 2026;
    if (an >= 2040) return (type === 'berline' || type === 'sport' || type === 'luxe') && k < 0.6 ? 'volante' : type;
    if (an < 1990) return (type === 'berline' || type === 'muscle') && k < 0.25 ? 'cabriolet' : type;
    if (type === 'berline') return k < 0.14 ? 'toutterrain' : k < 0.26 ? 'pickup' : k < 0.38 ? 'coupe' : type;
    if (type === 'muscle') return k < 0.25 ? 'cabriolet' : k < 0.4 ? 'pickup' : type;
    if (type === 'sport' || type === 'luxe') return k < 0.3 ? 'supercar' : k < 0.45 ? 'coupe' : type;
    if (type === 'moto') return k < 0.3 ? 'velo' : type;
    return type;
  }
  function makeCar(st, type, x, y, a, drv, o) {
    var C = CARS[type] || CARS.berline, R = BetonCore.rnd;
    var c = {
      id: newId(st), type: type, col: palette()[Math.floor(R(st) * palette().length)], x: x, y: y, a: a || 0, v: 0, vs: 0,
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
  /* Physique arcade commune à toutes les voitures. Avec mm (la voiture du joueur), conduite « posée » : gaz progressifs, volant qui tourne à sa
   * vitesse, rayon de braquage qui grandit avec la vitesse (accélération latérale bornée par la tenue de route) et dérapage qui se raccroche en douceur.
   * La circulation et les adversaires (sans mm) gardent leur conduite simple. */
  var FREIN = 460; // décélération au frein, unités/s²
  function vers(a, b, pas) { return a < b ? Math.min(b, a + pas) : Math.max(b, a - pas); }
  function drive(c, thr, steer, hb, dt, mm) {
    var C = CARS[c.type] || CARS.berline, vmax = C.v * (mm ? mm.v : 1), acc = C.acc * (mm ? (0.5 + mm.v * 0.5) : 1), grip = C.grip * (mm ? mm.grip : 1) * (C.boat ? 1 : WGRIP);
    if (c.boost > 0) { vmax *= 1.4; acc *= 1.9; thr = Math.max(thr, 0.6); }
    c.brk = thr < -0.05 && c.v > 10 || (hb && Math.abs(c.v) > 10);
    if (c.hp <= 0) { thr = 0; steer *= 0.3; }
    var route = !!mm && !C.boat && !C.vol; // bateaux et engins volants : leur conduite d'origine
    if (route) { // la pédale et le volant ne sautent pas d'un bout à l'autre
      var g = c.gaz || 0; if (g * thr <= 0) g = 0; c.gaz = thr = vers(g, thr, dt * (Math.abs(thr) > Math.abs(g) ? 3.5 : 8));
      c.vol = vers(c.vol || 0, steer, dt * (Math.abs(steer) > Math.abs(c.vol || 0) && steer * (c.vol || 0) >= 0 ? 4.5 : 9)); steer = c.vol;
      c.derive = hb ? 1 : Math.max(0, (c.derive || 0) - dt * 2.2);
    } else if (mm) { c.vol = (c.vol || 0) + (steer - (c.vol || 0)) * Math.min(1, dt * (Math.abs(steer) < Math.abs(c.vol || 0) ? 14 : 10)); steer = c.vol * (hb ? 1 : 1 - 0.3 * Math.max(0, Math.min(1, (Math.abs(c.v) - 170) / 230))); }
    var frein = route ? FREIN : 620;
    if (thr > 0.01) c.v += (c.v < 0 ? frein : acc * Math.max(0, 1 - Math.max(0, c.v) / vmax)) * thr * dt;
    else if (thr < -0.01) {
      if (c.v > 0) c.v = Math.max(route ? 0 : -1e9, c.v - frein * -thr * dt);
      else { if (route && c.v > -4) c.aRec = (c.aRec || 0) + dt; if (!route || c.v <= -4 || c.aRec > 0.18) c.v -= acc * 0.6 * Math.max(0, 1 + c.v / (vmax * 0.35)) * -thr * dt; } // un temps à l'arrêt avant de reculer
    } else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), (route ? 70 : 100) * dt);
    if (thr >= -0.01 || c.v > 1) c.aRec = 0;
    if (hb) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), (route ? 190 : 240) * dt);
    var turn, lat;
    if (route) {
      var av = Math.abs(c.v), d = c.derive || 0, rayon = 58 * 2.6 / C.steer / (0.6 + mm.grip * 0.4), alat = 390 * grip / 6;
      turn = steer * Math.sign(c.v) * Math.min(av / rayon, alat / Math.max(1, av)) * (1 + 0.75 * d * Math.min(1, av / 120));
      lat = 0.12 + 0.42 * d;
      c.a += turn * dt;
      c.vs += -turn * av * lat * dt;
      c.vs -= c.vs * Math.min(1, grip * (1 - 0.72 * d) * dt);
      var vsm = av * 0.55; c.vs = Math.max(-vsm, Math.min(vsm, c.vs));
    } else {
      var sp = Math.max(-1, Math.min(1, c.v / 130));
      turn = steer * C.steer * (mm ? 0.6 + mm.grip * 0.4 : 1) * sp * (hb ? 1.45 : 1);
      c.a += turn * dt;
      c.vs += -turn * Math.abs(c.v) * (hb ? 0.5 : 0.16) * dt;
      c.vs -= c.vs * Math.min(1, grip * (hb ? 0.3 : 1) * dt);
    }
    var fx = Math.cos(c.a), fy = Math.sin(c.a);
    c.x += (fx * c.v - fy * c.vs) * dt;
    c.y += (fy * c.v + fx * c.vs) * dt;
    c.skid = Math.abs(c.vs) > 34 || (hb && Math.abs(c.v) > 90);
  }
  /* Aide au volant lâché : la voiture s'aligne sur la rue ou l'autoroute ; au tactile (voie : vrai), elle revient aussi au milieu de sa voie. */
  function aider(c, steer, voie, dt) {
    var sol = tileAt(c.x, c.y); if (sol !== ROAD || c.pont) return;
    var axe = null, ecart = 0, r = REG.axe && REG.axe(c.x, c.y);
    if (r) { var sens = Math.cos(c.a) * r.tx + Math.sin(c.a) * r.ty >= 0 ? 1 : -1; axe = Math.atan2(r.ty * sens, r.tx * sens); ecart = r.lat * sens - (Math.abs(r.lat) > 46 ? 66 : 26); if (r.lat * sens < 0) ecart = null; }
    else {
      axe = Math.round(c.a / (Math.PI / 2)) * (Math.PI / 2);
      var long = Math.abs(Math.cos(axe)) > 0.5, q = (long ? c.y : c.x) / T, m = ((q % P) + P) % P; // en travers : position dans la rue (0 à 2 tuiles)
      var droite = long ? Math.cos(axe) > 0 ? 1 : -1 : Math.sin(axe) > 0 ? -1 : 1; // côté de la voie de droite sur cet axe
      ecart = m < 2 ? ((m - 1) * T - droite * T / 2) * droite : null;
    }
    var diff = angDiff(axe, c.a); if (Math.abs(diff) > (voie ? 0.45 : 0.2)) return;
    if (voie && ecart != null) diff -= Math.max(-0.16, Math.min(0.16, ecart / 130));
    c.a += diff * Math.min(1, dt * (voie ? 3.2 : 2.2)) * (1 - Math.abs(steer) / 0.3);
  }
  /* Collisions voiture ↔ bâtiments. Renvoie l'impact (vitesse perdue). */
  function carWalls(st, c) {
    var C = CARS[c.type] || CARS.berline, fx = Math.cos(c.a), fy = Math.sin(c.a), off = C.len * 0.28, r = C.wid * 0.55, impact = 0;
    if (REG.pont && !C.boat && !(c.h > 0)) REG.pont(c, r, C.len / 2); // ponts-routes : sur le tablier, ou rien
    var libre = !!c.pont || c.h > 0 || !!C.boat;
    for (var s = -1; s <= 1; s += 2) {
      var px = c.x + fx * off * s, py = c.y + fy * off * s, o = pushOut(px, py, r, C.vol ? solidVol : C.boat, libre);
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
    if (REG.murs && !c.hw && !c.pont) { var choc = REG.murs(st, c); if (choc > 90 && c.drv === 'player') { c.hp = Math.max(0, c.hp - (choc - 90) * 0.06); BetonCore.emit(st, 'crash', { x: c.x, y: c.y, f: Math.min(1, choc / 300) }); } } // terre-pleins et glissières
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
  /* Fiche d'un lieu, même s'il est dans une autre région (« ailleurs » donne alors laquelle : ses coordonnées ne valent que là-bas). */
  function propDef(id) {
    var c = city(), r, f; if (c.props[id]) return c.props[id]; r = Rg.regionDuLieu(id); if (!r || r === REG.id) return null;
    f = Rg.fiche(r); return (INDEX[r] || noter(r, f.construire(f)))[id] || null;
  }
  function propIci(id) { return !!city().props[id]; }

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
      piedAuSol(st.player);
      c.drv = null; c.parked = true; c.v *= 0.3; rt.playerCar = null; st.player.car = null;
      BetonCore.emit(st, 'exitCar', {});
      return true;
    }
    var side = [1.57, -1.57, 0, Math.PI], placed = false;
    piedAuSol(st.player); if (c.pont) { st.player.pont = c.pont; st.player.z = c.z; st.player.hs = c.z; }
    for (var i = 0; i < side.length && !placed; i++) {
      var px = c.x + Math.cos(c.a + side[i]) * 28, py = c.y + Math.sin(c.a + side[i]) * 28;
      var o = pushOut(px, py, 8, false, !!c.pont);
      if (!o.hit) { st.player.x = px; st.player.y = py; placed = true; }
    }
    if (!placed) { var o2 = pushOut(c.x, c.y, 8); st.player.x = o2.x; st.player.y = o2.y; }
    c.drv = null; c.parked = true; c.v *= 0.3;
    rt.playerCar = null; st.player.car = null;
    BetonCore.emit(st, 'exitCar', {});
    return true;
  }
  function piedAuSol(pl) { pl.vx = pl.vy = 0; delete pl.pont; delete pl.z; delete pl.hs; }
  /* Entrer dans une propriété (le joueur disparaît de la rue). */
  function enterProperty(st, pid) {
    if (!st.props[pid] || !propIci(pid)) return false;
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
    var dk = city().docks, best = dk[0] || { x: city().spawn.x, y: city().spawn.y, n: REG.n }, bd = 1e9; if (ILE) dk = dk.concat(ILE.docks);
    dk.forEach(function (d) { if (ILE && d.id.indexOf('dk') !== 0) return; var k = Math.hypot(d.x - x, d.y - y); if (k < bd) { bd = k; best = d; } });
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
    st.rt.inside = null; st.player.para = null; piedAuSol(st.player);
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
      var ni = caseVers(st, NB + 1, px, 1250), nj = caseVers(st, NB + 1, py, 1250), d = Math.floor(R(st) * 4);
      var ti = ni + DV[d][0], tj = nj + DV[d][1];
      if (hors(ti, tj) || hors(ni, nj)) continue;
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
      var dist = districtAt(x, y), roll = R(st), type; dist = genre(dist);
      if (dist === 'villas') type = roll < 0.35 ? 'luxe' : roll < 0.6 ? 'sport' : 'berline';
      else if (dist === 'industrie' || dist === 'port') type = roll < 0.45 ? 'van' : roll < 0.7 ? 'muscle' : 'citadine';
      else type = roll < 0.34 ? 'citadine' : roll < 0.68 ? 'berline' : roll < 0.8 ? 'muscle' : roll < 0.88 ? 'moto' : roll < 0.95 ? 'van' : 'sport';
      if (dist === 'industrie' && roll > 0.92) type = 'camion';
      var c = makeCar(st, modele(type, roll), x, y, Math.atan2(DV[d][1], DV[d][0]), 'npc');
      c.nav = { i: ti, j: tj, d: d, next: -1 };
      c.v = 60 + R(st) * 40; c.cruise = 95 + R(st) * 40;
      return c;
  }
  function chooseNext(st, nav) {
    var opts = [];
    for (var d = 0; d < 4; d++) {
      if (d === (nav.d + 2) % 4) continue;
      var ti = nav.i + DV[d][0], tj = nav.j + DV[d][1];
      if (hors(ti, tj)) continue;
      opts.push(d); if (d === nav.d) { opts.push(d); opts.push(d); }
    }
    if (!opts.length) return (nav.d + 2) % 4;
    return opts[Math.floor(BetonCore.rnd(st) * opts.length)];
  }
  function stepNpcCar(st, c, dt) {
    if (c.hw && REG.conduire) return REG.conduire(st, c, dt); // autoroute : la région conduit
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
  function angDiff(a, b) { var d = a - b; if (!(Math.abs(d) < 100)) d = d % (2 * Math.PI) || 0; /* valeur aberrante reçue d'un invité : pas de boucle sans fin */ while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

  /* ---------- piétons civils ---------- */
  function spawnPed(st, px, py, near) {
    var R = BetonCore.rnd;
    for (var tries = 0; tries < 8; tries++) {
      var bx = caseVers(st, NB, px, 1150), by = caseVers(st, NB, py, 1150);
      if (bassin(bx, by)) continue;
      var s = R(st) * ringLen(), p = ringPos(bx, by, s), dd = Math.hypot(p.x - px, p.y - py);
      if (dd < (near ? 0 : 560) || dd > 1150) continue;
      return creerPassant(st, bx, by, s, p.x, p.y);
    }
    return null;
  }
  /* Un passant à cet endroit du trottoir : habitant, ou membre d'une bande selon le quartier. */
  function creerPassant(st, bx, by, s, x, y) {
      var R = BetonCore.rnd, kind = 'civ', ba = bande(blockDistrict(bx, by));
      if (ba && R(st) < 0.16 && !(rueM() && rueM().bandes(st, x, y))) kind = 'gang';
      var ped = makePed(st, kind, x, y, { bx: bx, by: by, s: s });
      if (ba && kind === 'gang') { ped.col = ba.col; ped.gang = ba.id; ped.hp = ped.maxhp = 50; ped.spd = 28; }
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
      if ((a.h > 0 || b.h > 0) && Math.abs(vol(a) - vol(b)) > 16 || Math.abs((a.z || 0) - (b.z || 0)) > 24) continue; // l'un passe au-dessus de l'autre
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
      var p = peds[i]; if (p.mode === 'ko' || p.ami || p.fare || (c.z || 0) > 24) continue;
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
      delete pl.hs; if (pl.pont) { pc.pont = pl.pont; pc.z = pl.z; }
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
        // aide à la trajectoire : volant presque lâché, la voiture suit la route
        if (Math.abs(steer) < (input.aide ? 0.3 : 0.12) && !input.hb && c.v > (input.aide ? 40 : 90) && !(CARS[c.type] || {}).boat && !(c.h > 0)) aider(c, steer, !!input.aide, dt);
        if (!large() || !large().piloter(st, c, thr, steer, input, dt)) { // vol et sauts : m8-large.js
          drive(c, thr, steer, !!input.hb, dt, carMods(st, c));
          carWalls(st, c);
        }
        if (rt.playerCar !== c) return;
        pl.x = c.x; pl.y = c.y; pl.a = c.a; if (c.pont) { pl.pont = c.pont; pl.z = c.z; } else { delete pl.pont; delete pl.z; }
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
        // inertie : on s'élance et on s'arrête en quelques pas, le corps pivote au lieu de sauter d'une direction à l'autre
        var vif = pl.roule > 0 ? 1 : 1 - Math.exp(-dt * (ml > 0.05 ? 11 : 16));
        pl.vx = (pl.vx || 0) + (mx * spd - (pl.vx || 0)) * vif; pl.vy = (pl.vy || 0) + (my * spd - (pl.vy || 0)) * vif;
        if (!isFinite(pl.vx + pl.vy) || Math.abs(pl.vx) + Math.abs(pl.vy) < 3 && ml <= 0.05) pl.vx = pl.vy = 0;
        var ax = pl.x, ay = pl.y; pl.x += pl.vx * dt; pl.y += pl.vy * dt;
        if (pl.roule > 0) pl.a = pl.ra;
        else if (input.aiming && input.face != null) pl.a = input.face;
        else if (ml > 0.1) pl.a += angDiff(Math.atan2(my, mx), pl.a) * Math.min(1, dt * 16);
        if (REG.pont) REG.pont(pl, 6, 8);
        var o = pushOut(pl.x, pl.y, 8, false, !!pl.pont); pl.x = o.x; pl.y = o.y;
        if (REG.murs && !pl.pont) { var m = rt.piedMur || (rt.piedMur = { type: 'velo', a: 0, v: 0, vs: 0 }); if (m.ox !== ax || m.oy !== ay) m.mur = null; m.x = pl.x; m.y = pl.y; REG.murs(st, m); pl.x = m.ox = m.x; pl.y = m.oy = m.y; } // glissières et terre-plein
        if (o.hit) { var vn = pl.vx * o.nx + pl.vy * o.ny; if (vn < 0) { pl.vx -= o.nx * vn; pl.vy -= o.ny * vn; } }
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
            var pcar = makeCar(st, modele(tp, (pk.x + pk.y) / 97 % 1), pk.x, pk.y, pk.a, null, { spot: pk.id, parked: true });
            rt.spotT = rt.spotT || {}; rt.spotT[pk.id] = st.t + 60;
            pcar.col = palette()[Math.floor(R(st) * palette().length)];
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
          var jx = dk.x - Math.sin(dk.a) * 46, jy = dk.y + Math.cos(dk.a) * 46; // un jet-ski à côté quand l'eau le permet
          if (REG.monde && tileAt(jx, jy) === WATER && !rt.cars.some(function (q) { return q.spot === dk.id + '_js'; })) makeCar(st, 'jetski', jx, jy, dk.a, null, { spot: dk.id + '_js', parked: true });
          rt.spotT = rt.spotT || {}; rt.spotT[dk.id] = st.t + 45;
        }
      }
      if (REG.peupler) REG.peupler(st, first); // circulation propre à la région (autoroutes)
      rt.populated = true;
    }
  }

  activer(Rg.DEFAUT);
  return {
    ROULE: ROULE, T: T, P: P, ROAD: ROAD, WALK: WALK, GRASS: GRASS, BUILD: BUILD, WATER: WATER, PLAZA: PLAZA,
    get NB() { return NB; }, get W() { return W; }, get H() { return H; }, get DLIST() { return DLIST; }, get PLACES() { return PLACES; }, // toujours ceux de la région en cours
    activer: activer, suivre: suivre, region: region, a: a, ici: ici, bassin: bassin, hors: hors, lieu: lieu, propIci: propIci,
    DISTRICTS: DISTRICTS, CARS: CARS,
    city: city, tileAt: tileAt, solidTile: solidTile, districtAt: districtAt, pushOut: pushOut, los: los,
    flowField: flowField, flowStep: flowStep, route: route, light: light, ringPos: ringPos,
    makePed: makePed, makeCar: makeCar, drive: drive, carWalls: carWalls, carRadius: carRadius, angDiff: angDiff, scare: scare,
    initState: initState, beforeSave: beforeSave, afterLoad: afterLoad, propDef: propDef, playerPos: playerPos,
    nearPlace: nearPlace, nearCar: nearCar, enterCar: enterCar, exitCar: exitCar, enterProperty: enterProperty, leaveProperty: leaveProperty,
    teleport: teleport, posee: posee, step: step, distAll: distAll, stepCiv: stepCiv, lanePt: lanePt, nodeXY: nodeXY,
    carMods: carMods, poserIle: poserIle, tuileIle: tuileIle, relief: relief, vol: vol, solidVol: solidVol, horsMer: horsMer,
    setGrip: setGrip, solidBoat: solidBoat, landNear: landNear, aTerre: aTerre, lacherVehicule: lacherVehicule, anchors: anchors, ancre: ancre, ringNearest: ringNearest, blockDistrict: blockDistrict, genre: genre, bande: bande, caseVers: caseVers, chooseNext: chooseNext, creerPassant: creerPassant, creerTrafic: creerTrafic
  };
})();
