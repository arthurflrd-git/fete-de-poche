/* Mille Portes — règles pures (aucun accès au DOM, chargeable dans Node via vm).
 * Grille 5 × 9 par niveau, y = 0 en haut. Manoir : Hall en (2,8), Seuil en (2,0).
 * Niveaux : manoir, cave (Fondations, sous le manoir) et parc (autour du manoir).
 * Le niveau actif vit dans st.grid / st.locks / st.drafts / st.pos ; les autres sont rangés dans st.levels.
 * Directions : 0 nord, 1 est, 2 sud, 3 ouest.
 */
var PortesLogic = (function () {
  'use strict';
  var R = (typeof PortesRooms !== 'undefined') ? PortesRooms : require('./rooms.js');

  var W = 5, H = 9;
  var START = { x: 2, y: 8 }, GOAL = { x: 2, y: 0 };
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var DIR_NAMES = ['nord', 'est', 'sud', 'ouest'];
  var RARITY_W = [0, 10, 5, 2, 0.8];
  var CLUE_DEPTH = [2, 4, 5, 6];
  var LOOT_ITEMS = ['pelle', 'lampe', 'boussole', 'passe', 'marteau', 'loupe', 'bottes', 'sablier', 'biche'];
  var RES_NAMES = { steps: 'pas', keys: 'clé', gems: 'gemme', gold: 'or', dice: 'dé' };
  var FORCE_COST = 5, RENO_MAX = 2;
  var PORTRAITS = ['le Chevalier', 'la Dame en gris', 'le Vieil Horloger'];

  function opp(d) { return (d + 2) % 4; }
  function inGrid(x, y) { return x >= 0 && x < W && y >= 0 && y < H; }
  function idx(x, y) { return y * W + x; }
  function depthOf(y) { return H - 1 - y; }
  function dkey(x, y, d) { return x + ',' + y + ',' + d; }
  function room(id) { return R.BY_ID[id]; }
  function roomLvl(r) { return (r && r.lvl) || 'manoir'; }
  function lvlOf(st) { return (st && st.lvl) || 'manoir'; }
  function modeOf(st) { return R.MODES[(st && st.mode) || 'normal'] || R.MODES.normal; }
  function story(st) { return !!modeOf(st).story; }
  function goalId(st) { return R.LEVELS[lvlOf(st)].goal; }
  function isGoal(x, y) { return x === GOAL.x && y === GOAL.y; }

  /* ---------- hasard reproductible (mulberry32, état sauvegardé) ---------- */
  function nextRand(obj, field) {
    var t = (obj[field] = (obj[field] + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rand(st) { return nextRand(st, 'rng'); }
  function randInt(st, n) { return Math.floor(rand(st) * n); }
  function pick(st, arr) { return arr[randInt(st, arr.length)]; }
  function shuffle(st, arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = randInt(st, i + 1); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }

  function rotDoors(shape, r) {
    var b = R.SHAPES[shape], o = [0, 0, 0, 0];
    for (var i = 0; i < 4; i++) o[(i + r) % 4] = b[i];
    return o;
  }
  function doorCount(shape) { return R.SHAPES[shape].reduce(function (a, b) { return a + b; }, 0); }

  function genCode(seed, cycle) {
    var o = { s: (seed ^ Math.imul(cycle + 1, 0x9E3779B1)) | 0 };
    var c = [];
    for (var i = 0; i < 4; i++) c.push(Math.floor(nextRand(o, 's') * R.SYMBOLS.length));
    return c;
  }

  /* graine du Manoir du jour (même manoir pour tout le monde à une date donnée) */
  function dailyKey(date) {
    var d = date || new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function dailySeed(key) {
    var h = 2166136261;
    for (var i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h | 0;
  }

  /* ---------- méta-progression ---------- */
  function createMeta(seed) {
    seed = (seed === undefined ? Math.floor(Math.random() * 4294967296) : seed) | 0;
    return {
      v: 1, seed: seed, days: 0, cycle: 1, code: genCode(seed, 1),
      clues: [false, false, false, false], clueLog: [], notes: 0,
      discovered: {}, unlocked: {}, upgrades: {}, shards: 0, totalShards: 0, bank: 0,
      riddlesSolved: {}, flags: {}, history: [],
      stats: { bestDepth: 0, puzzles: 0, placed: 0, wins: 0, daysDone: 0, keysUsed: 0, synergies: 0, hints: 0, forced: 0 },
      settings: { sound: true, ambient: true, reduced: false, big: false, contrast: false, orient: 'auto' },
      act: 1, fragments: 0, lore: {}, endings: {}, secrets: {}, reno: {}, tips: {},
      ngp: 0, ngpReady: false, daily: {}, challenges: {}, seqSolved: {}
    };
  }
  function upg(meta, id) { return (meta.upgrades && meta.upgrades[id]) || 0; }
  function discoveredCount(meta) {
    return Object.keys(meta.discovered).filter(function (k) { return room(k) && room(k).cat !== 'fixe'; }).length;
  }
  function cluesKnown(meta) { return meta.clues.filter(Boolean).length; }
  function docsCount(meta) { return (meta.notes || 0) + Object.keys(meta.lore || {}).length; }
  function docsTotal() { return R.NOTES.length + R.LORE.length; }
  function actOf(meta) { return meta.act || 1; }
  function trueEligible(meta) { return actOf(meta) >= 4 && docsCount(meta) >= R.TRUE_ENDING_DOCS; }

  /* ---------- rénovations permanentes ---------- */
  function renoLevel(meta, id) { return (meta && meta.reno && meta.reno[id]) || 0; }
  function renovatable(r) {
    if (!r || r.cat === 'fixe' || !r.place) return false;
    return Object.keys(r.place).some(function (k) { return r.place[k] > 0; });
  }
  function renoCost(r, lvl) { return 3 + 2 * r.rarity + 3 * lvl; }
  function renoGoldCost(r, lvl) { return 5 + 2 * r.rarity + 3 * lvl; }
  function placeGains(meta, r) {
    var o = {}, lv = renoLevel(meta, r.id);
    if (!r.place) return o;
    Object.keys(r.place).forEach(function (k) {
      var v = r.place[k];
      if (v > 0 && lv) v += (k === 'steps' ? 2 : 1) * lv;
      o[k] = v;
    });
    return o;
  }
  function renoCount(meta) { return Object.keys(meta.reno || {}).filter(function (k) { return meta.reno[k] > 0; }).length; }
  /* paie en éclats (carnet) ou, si st est donné, en or à l'Atelier du restaurateur */
  function renovate(meta, id, st) {
    var r = room(id);
    if (!renovatable(r)) return { ok: false, reason: 'Cette pièce ne se rénove pas.' };
    if (!meta.discovered[id]) return { ok: false, reason: 'Pièce inconnue.' };
    var lvl = renoLevel(meta, id);
    if (lvl >= RENO_MAX) return { ok: false, reason: 'Déjà entièrement rénovée.' };
    var ev = [];
    if (st) {
      if (!here(st) || room(here(st).id).special !== 'reno') return { ok: false, reason: 'Il faut être à l’atelier.' };
      var g = renoGoldCost(r, lvl);
      if (st.res.gold < g) return { ok: false, reason: 'Il faut ' + g + ' or.' };
      st.res.gold -= g;
    } else {
      var c = renoCost(r, lvl);
      if (meta.shards < c) return { ok: false, reason: 'Pas assez d’éclats.' };
      meta.shards -= c;
    }
    meta.reno[id] = lvl + 1;
    ev.push('Rénovation : ' + r.name + ' (niveau ' + (lvl + 1) + ')');
    checkSecrets(st, meta, ev);
    if (st) ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }

  /* ---------- journée ---------- */
  function poolFor(meta, mode) {
    var pool = {};
    R.ROOMS.forEach(function (r) {
      if (!(r.copies > 0)) return;
      if (r.act && (!mode.story || actOf(meta) < r.act)) return;
      if (r.unlock) {
        if (mode.daily) return;
        if (!meta.unlocked[r.unlock]) return;
      }
      pool[r.id] = r.copies;
    });
    return pool;
  }
  function newDay(meta, seed, modeId) {
    meta.days++;
    if (seed === undefined) seed = (meta.seed + Math.imul(meta.days, 7919)) | 0;
    var mode = R.MODES[modeId] || R.MODES.normal, noUp = !!mode.noUpgrades;
    var ngp = mode.story ? (meta.ngp || 0) : 0;
    var steps = mode.steps !== undefined ? mode.steps : 50 + 5 * upg(meta, 'pas');
    steps += (mode.bonusSteps || 0) - 3 * ngp;
    var st = {
      v: 1, day: meta.days, cycle: meta.cycle, rng: seed | 0, mode: mode.id, ngp: ngp, lvl: 'manoir', levels: {}, pity: 0,
      grid: new Array(W * H).fill(null), pos: { x: START.x, y: START.y },
      res: {
        steps: Math.max(20, steps), keys: (noUp || mode.noKeys) ? 0 : upg(meta, 'cles'), gems: 2 + (noUp ? 0 : upg(meta, 'gemmes')),
        gold: noUp ? 0 : 3 * upg(meta, 'or'), dice: mode.noDice ? 0 : 1 + (noUp ? 0 : upg(meta, 'des'))
      },
      items: {}, pool: {}, locks: {}, drafts: {}, draftStamp: {}, draft: null, log: [],
      stats: { placed: 0, moves: 0, puzzles: 0, maxDepth: 0, newRooms: [], clues: [], notes: [], unlocks: [], seuil: false, startSteps: 0,
        cats: {}, x4: 0, syn: 0, hints: 0, keysUsed: 0, secrets: [], lore: [], fragments: 0, levels: {}, seuilSteps: -1 },
      over: false, won: false, recap: null, flags: { lanterns: 0 }
    };
    if (mode.daily) st.dailyKey = meta.flags.pendingDaily || dailyKey();
    delete meta.flags.pendingDaily;
    st.stats.startSteps = st.res.steps;
    if (!noUp && upg(meta, 'pelle')) st.items.pelle = 1;
    if (!noUp && upg(meta, 'lampe')) st.items.lampe = 1;
    st.pool = poolFor(meta, mode);
    placeCell(st, START.x, START.y, 'hall', 0);
    get(st, START.x, START.y).visited = true;
    meta.discovered.hall = meta.discovered.hall || st.day;
    log(st, 'Jour ' + st.day + ' : vous vous réveillez dans le Hall des Pas Perdus.' + (mode.id !== 'normal' ? ' (' + mode.name + ')' : ''));
    return st;
  }

  function get(st, x, y) { return inGrid(x, y) ? st.grid[idx(x, y)] : null; }
  function here(st) { return get(st, st.pos.x, st.pos.y); }
  function log(st, text) { st.log.push(text); if (st.log.length > 40) st.log.shift(); }
  function noKeys(st) { return st.res.keys + (st.items.passe || 0) === 0; }

  function lockProb(st, ty) {
    var lv = R.LEVELS[lvlOf(st)], p;
    if (lv.lock !== undefined) p = lv.lock;
    else {
      var d = depthOf(ty);
      if (d <= 1) p = 0;
      else if (d <= 3) p = 0.08;
      else if (d <= 5) p = 0.2;
      else p = 0.32;
    }
    if (!p) return 0;
    p *= (modeOf(st).lockMul || 1);
    p += 0.05 * (st.ngp || 0);
    return Math.min(0.6, p);
  }

  function placeCell(st, x, y, id, rot) {
    var r = room(id);
    var cell = { id: id, rot: rot, doors: rotDoors(r.shape, rot), visited: false, done: {}, puzzle: null, shop: null };
    st.grid[idx(x, y)] = cell;
    var newDoors = [], locked = [];
    for (var d = 0; d < 4; d++) {
      if (!cell.doors[d]) continue;
      var nx = x + DX[d], ny = y + DY[d];
      if (!inGrid(nx, ny) || get(st, nx, ny)) continue;
      var k = dkey(x, y, d);
      if (st.locks[k] !== undefined) continue;
      newDoors.push(d);
      var p = isGoal(nx, ny) ? 1 : lockProb(st, ny);
      if (p > 0 && rand(st) < p) { st.locks[k] = true; locked.push(d); }
    }
    // garantie : jamais enfermé·e sans clé — si toutes les nouvelles portes sont verrouillées et qu'aucune autre
    // porte libre n'existe ailleurs, une porte (hors Seuil si possible) reste ouverte.
    if (locked.length && locked.length === newDoors.length && noKeys(st) && !st.items.biche && st.grid[idx(st.pos.x, st.pos.y)]) {
      var freeElsewhere = frontier(st).some(function (f) { return f.kind === 'unexplored' && !(f.x === x && f.y === y); });
      if (!freeElsewhere) {
        var nonGoal = locked.filter(function (dd) { return !isGoal(x + DX[dd], y + DY[dd]); });
        var dd = (nonGoal.length ? nonGoal : locked)[0];
        delete st.locks[dkey(x, y, dd)];
      }
    }
    return cell;
  }

  /* Nature d'une porte : wall | open | unexplored | locked | seal */
  function doorKind(st, x, y, d) {
    var c = get(st, x, y);
    if (!c || !c.doors[d]) return 'wall';
    if (c.id === 'seuil' && d === 0) return 'seal';
    var nx = x + DX[d], ny = y + DY[d];
    if (!inGrid(nx, ny)) return 'wall';
    var n = get(st, nx, ny);
    if (n) return n.doors[opp(d)] ? 'open' : 'wall';
    return st.locks[dkey(x, y, d)] ? 'locked' : 'unexplored';
  }
  function exits(st, x, y) { return [0, 1, 2, 3].map(function (d) { return doorKind(st, x, y, d); }); }

  function enterCost(cell) {
    var e = room(cell.id).enter;
    if (e && e.free) return 0;
    return 1 + (e && e.extra ? e.extra : 0);
  }

  /* Dijkstra sur les pièces explorées du niveau courant */
  function dist(st) {
    var D = new Array(W * H).fill(Infinity), P = new Array(W * H).fill(-1), done = new Array(W * H).fill(false);
    D[idx(st.pos.x, st.pos.y)] = 0;
    for (;;) {
      var best = -1;
      for (var i = 0; i < W * H; i++) if (!done[i] && D[i] < Infinity && (best < 0 || D[i] < D[best])) best = i;
      if (best < 0) break;
      done[best] = true;
      var x = best % W, y = Math.floor(best / W);
      for (var d = 0; d < 4; d++) {
        if (doorKind(st, x, y, d) !== 'open') continue;
        var j = idx(x + DX[d], y + DY[d]);
        var c = D[best] + enterCost(st.grid[j]);
        if (c < D[j]) { D[j] = c; P[j] = best; }
      }
    }
    return { D: D, P: P };
  }
  function pathTo(st, tx, ty) {
    if (!get(st, tx, ty)) return null;
    var r = dist(st), t = idx(tx, ty);
    if (r.D[t] === Infinity) return null;
    var path = [];
    while (t !== idx(st.pos.x, st.pos.y)) { path.unshift({ x: t % W, y: Math.floor(t / W) }); t = r.P[t]; }
    return { path: path, cost: travelCost(st, r.D[idx(tx, ty)]) };
  }
  function travelCost(st, raw) { return st.items.bottes ? Math.ceil(raw / 2) : raw; }

  function busy(st) { return st.over || !!st.draft; }

  function moveTo(st, meta, tx, ty) {
    if (busy(st)) return { ok: false, reason: 'Action impossible maintenant.' };
    if (tx === st.pos.x && ty === st.pos.y) return { ok: true, path: [], cost: 0 };
    var p = pathTo(st, tx, ty);
    if (!p) return { ok: false, reason: 'Aucun chemin connu jusque-là.' };
    if (p.cost > st.res.steps) return { ok: false, reason: 'Pas assez de pas (' + p.cost + ' nécessaires).' };
    st.res.steps -= p.cost;
    st.pos = { x: tx, y: ty };
    st.stats.moves += p.path.length;
    return { ok: true, path: p.path, cost: p.cost };
  }

  /* Portes inexplorées atteignables */
  function frontier(st) {
    var r = dist(st), out = [];
    for (var i = 0; i < W * H; i++) {
      if (r.D[i] === Infinity) continue;
      var x = i % W, y = Math.floor(i / W);
      for (var d = 0; d < 4; d++) {
        var k = doorKind(st, x, y, d);
        if (k === 'unexplored' || k === 'locked')
          out.push({ x: x, y: y, d: d, tx: x + DX[d], ty: y + DY[d], kind: k, cost: travelCost(st, r.D[i]) });
      }
    }
    return out;
  }

  /* Entrée du niveau courant (Hall, pied de l'escalier ou perron) */
  function entryPos(st) {
    var lv = lvlOf(st);
    if (lv === 'manoir') return { x: START.x, y: START.y };
    var e = R.LEVELS[lv].entry;
    for (var i = 0; i < W * H; i++) if (st.grid[i] && st.grid[i].id === e) return { x: i % W, y: Math.floor(i / W) };
    return { x: st.pos.x, y: st.pos.y };
  }

  /* ---------- tirage ---------- */
  function fits(r, tx, ty) {
    if (isGoal(tx, ty)) return false;   // (la case du Hall est toujours occupée dans le manoir)
    var w = r.where || {}, dp = depthOf(ty);
    if (w.edge && tx !== 0 && tx !== W - 1) return false;
    if (w.inner && (tx === 0 || tx === W - 1)) return false;
    if (w.minD !== undefined && dp < w.minD) return false;
    if (w.maxD !== undefined && dp > w.maxD) return false;
    return true;
  }
  function chooseRot(st, r, tx, ty, entry, needExit) {
    var best = [], bestScore = Infinity;
    for (var rot = 0; rot < 4; rot++) {
      var doors = rotDoors(r.shape, rot);
      if (!doors[entry]) continue;
      var score = 0, exit = false;
      for (var d = 0; d < 4; d++) {
        if (!doors[d] || d === entry) continue;
        var nx = tx + DX[d], ny = ty + DY[d];
        if (!inGrid(nx, ny)) { score += 3; continue; }
        var n = get(st, nx, ny);
        if (n) score += n.doors[opp(d)] ? -1 : 2;
        else { exit = true; if (ny < ty) score -= 0.5; if (isGoal(nx, ny)) score -= 1; }
      }
      if (needExit && !exit) score += 20;
      if (score < bestScore) { bestScore = score; best = [rot]; } else if (score === bestScore) best.push(rot);
    }
    if (!best.length) return -1;
    return best.length === 1 ? best[0] : pick(st, best);
  }
  /* une rotation offre-t-elle une autre porte vers une case libre ? */
  function hasExit(st, r, tx, ty, entry) {
    for (var rot = 0; rot < 4; rot++) {
      var doors = rotDoors(r.shape, rot);
      if (!doors[entry]) continue;
      for (var d = 0; d < 4; d++) {
        if (d === entry || !doors[d]) continue;
        var nx = tx + DX[d], ny = ty + DY[d];
        if (inGrid(nx, ny) && !get(st, nx, ny)) return true;
      }
    }
    return false;
  }
  function draftSize(st, meta) {
    var n = 3 + (st.items.boussole ? 1 : 0) + (modeOf(st).noUpgrades ? 0 : upg(meta, 'plume'));
    st.grid.forEach(function (c) { if (c && room(c.id).passive && room(c.id).passive.draft) n += room(c.id).passive.draft; });
    return Math.min(n, modeOf(st).draftMax || 5);
  }
  function rarityBoost(st) {
    var b = 0;
    st.grid.forEach(function (c) { if (c && room(c.id).passive && room(c.id).passive.rarity) b += room(c.id).passive.rarity; });
    return b;
  }
  function isKeyRoom(id) {
    var r = room(id);
    return !!((r.place && r.place.keys > 0) || r.special === 'forge' || (r.syn && r.syn.give.keys));
  }
  function optionValid(st, tx, ty, entry, opt) {
    var r = room(opt.id);
    if (!r) return false;
    if (!r.infinite && !(st.pool[opt.id] > 0)) return false;
    if (!r.infinite && roomLvl(r) !== lvlOf(st)) return false;
    if (!fits(r, tx, ty)) return false;
    return !!rotDoors(r.shape, opt.rot)[entry];
  }
  function rollDraft(st, meta, x, y, d) {
    var tx = x + DX[d], ty = y + DY[d], entry = opp(d), lv = lvlOf(st);
    var n = draftSize(st, meta), boost = rarityBoost(st);
    var cands = Object.keys(st.pool).filter(function (id) {
      return st.pool[id] > 0 && roomLvl(room(id)) === lv && fits(room(id), tx, ty);
    });
    var fr = frontier(st);
    // dernière porte ouverte du niveau : le manoir ne vous enferme pas (que des pièces qui continuent)
    var canOpen = st.res.keys + (st.items.passe || 0);
    var others = fr.filter(function (f) {
      return !(f.tx === tx && f.ty === ty) && (f.kind === 'unexplored' || canOpen > 0);
    });
    var lastDoor = !others.length;
    if (lastDoor) {
      var cont0 = cands.filter(function (id) { return hasExit(st, room(id), tx, ty, entry); });
      if (cont0.length) cands = cont0;
    }
    // pitié : sans clé face à des portes verrouillées, le manoir finit par proposer une clé
    var keyless = noKeys(st) && !st.items.biche && !modeOf(st).noKeys && fr.some(function (f) { return f.kind === 'locked'; });
    if (keyless) st.pity = (st.pity || 0) + 1;
    var ngpCurse = 1 + 0.5 * (st.ngp || 0);
    var nearlyLast = !lastDoor && others.filter(function (f) { return f.kind === 'unexplored'; }).length <= 1;
    var weights = cands.map(function (id) {
      var r = room(id), rr = r.rarity;
      var w = RARITY_W[rr] * (rr >= 2 ? 1 + 0.6 * boost * (rr - 1) : 1);
      if (nearlyLast && !hasExit(st, r, tx, ty, entry)) w *= 0.3;
      if (keyless && isKeyRoom(id)) w *= 2.5;
      if (r.cat === 'piege') w *= ngpCurse;
      return w;
    });
    var picks = [];
    while (picks.length < n && cands.length) {
      var tot = weights.reduce(function (a, b) { return a + b; }, 0), v = rand(st) * tot, i = 0;
      for (; i < cands.length - 1; i++) { v -= weights[i]; if (v < 0) break; }
      picks.push(cands[i]); cands.splice(i, 1); weights.splice(i, 1);
    }
    // garantir au moins une pièce qui continue (≥ 2 portes)
    if (picks.length && !picks.some(function (id) { return doorCount(room(id).shape) >= 2; })) {
      var cont = cands.filter(function (id) { return doorCount(room(id).shape) >= 2; });
      if (cont.length) { var c1 = pick(st, cont); cands.splice(cands.indexOf(c1), 1); picks[picks.length - 1] = c1; }
    }
    // pitié déclenchée : une pièce à clé remplace une carte (sans casser la garantie de continuation)
    if (keyless && st.pity >= 2 && picks.length && !picks.some(isKeyRoom)) {
      var kc = cands.filter(function (id) { return isKeyRoom(id) && room(id).cost <= st.res.gems; });
      if (kc.length) {
        var slot = -1;
        for (var s = picks.length - 1; s >= 0; s--) {
          var rest = picks.filter(function (p, j) { return j !== s; });
          if (picks.length === 1 || rest.some(function (id) { return doorCount(room(id).shape) >= 2; })) { slot = s; break; }
        }
        if (slot >= 0) { var kk = pick(st, kc); cands.splice(cands.indexOf(kk), 1); picks[slot] = kk; }
      }
    }
    // garantir au moins une pièce abordable
    if (!picks.some(function (id) { return room(id).cost <= st.res.gems; })) {
      var free = cands.filter(function (id) { return room(id).cost <= st.res.gems; });
      if (free.length) picks[picks.length - 1] = pick(st, free);
      else picks.push('debarras');
    }
    if (!picks.length) picks.push('debarras');
    return picks.map(function (id) { return { id: id, rot: chooseRot(st, room(id), tx, ty, entry, lastDoor) }; });
  }
  function draftStillValid(st, x, y, d, opts) {
    var tx = x + DX[d], ty = y + DY[d], entry = opp(d);
    if (!opts || !opts.length) return false;
    if (!opts.every(function (o) { return optionValid(st, tx, ty, entry, o); })) return false;
    return opts.some(function (o) { return room(o.id).cost <= st.res.gems; });
  }

  /* synergies qu'une pièce déclencherait en (tx,ty) — pour l'aperçu des cartes */
  function synMatch(syn, other) {
    if (!syn || !other) return false;
    return syn.with.some(function (w) { return w === other.id || w === 'cat:' + other.cat; });
  }
  function synPreview(st, id, tx, ty) {
    var r = room(id), out = [];
    for (var d = 0; d < 4; d++) {
      var n = get(st, tx + DX[d], ty + DY[d]);
      if (!n) continue;
      var m = room(n.id);
      if (synMatch(r.syn, m)) out.push({ with: m.id, give: r.syn.give });
      else if (synMatch(m.syn, r)) out.push({ with: m.id, give: m.syn.give });
    }
    return out;
  }

  /* ---------- portes ---------- */
  function openDoor(st, meta, d) {
    if (busy(st)) return { type: 'busy' };
    var x = st.pos.x, y = st.pos.y, kind = doorKind(st, x, y, d);
    if (kind === 'wall') return { type: 'wall' };
    if (kind === 'seal') return { type: 'seal' };
    if (kind === 'locked') return { type: 'locked', x: x, y: y, d: d };
    var tx = x + DX[d], ty = y + DY[d];
    if (kind === 'open') {
      var m = moveTo(st, meta, tx, ty);
      return m.ok ? { type: 'moved', path: m.path, cost: m.cost } : { type: 'tired', reason: m.reason };
    }
    if (st.res.steps < 1) return { type: 'tired', reason: 'Vous êtes trop fatigué·e pour ouvrir une porte.' };
    if (isGoal(tx, ty)) {
      st.res.steps -= 1;
      var ev = placeAndEnter(st, meta, tx, ty, goalId(st), 0);
      return { type: 'placed', events: ev, x: tx, y: ty };
    }
    var k = dkey(x, y, d);
    st.draftStamp = st.draftStamp || {};
    var stamp = String(st.stats.placed);
    if (st.draftStamp[k] !== stamp || !draftStillValid(st, x, y, d, st.drafts[k])) {
      st.drafts[k] = rollDraft(st, meta, x, y, d);
      st.draftStamp[k] = stamp;
    }
    st.draft = { x: x, y: y, d: d, key: k, tx: tx, ty: ty };
    return { type: 'draft', options: st.drafts[k] };
  }
  function unlockDoor(st, meta, d, usePasse) {
    var x = st.pos.x, y = st.pos.y;
    if (doorKind(st, x, y, d) !== 'locked') return { ok: false, reason: "Cette porte n'est pas verrouillée." };
    if (usePasse && st.items.passe > 0) { st.items.passe--; if (!st.items.passe) delete st.items.passe; }
    else if (st.res.keys > 0) { st.res.keys--; meta.stats.keysUsed++; st.stats.keysUsed = (st.stats.keysUsed || 0) + 1; }
    else return { ok: false, reason: 'Il vous faut une clé.' };
    delete st.locks[dkey(x, y, d)];
    log(st, 'Vous déverrouillez la porte ' + DIR_NAMES[d] + '.');
    return { ok: true };
  }
  function forceCost(st, meta) {
    if (st.items.biche) return 1;
    return Math.max(1, (modeOf(st).forceCost || FORCE_COST) - (modeOf(st).noUpgrades ? 0 : upg(meta, 'force')));
  }
  /* forcer une serrure : toujours possible, mais cher en pas (la tension reste, le blocage disparaît) */
  function forceDoor(st, meta, d) {
    var x = st.pos.x, y = st.pos.y;
    if (st.over || st.draft) return { ok: false, reason: 'Action impossible maintenant.' };
    if (doorKind(st, x, y, d) !== 'locked') return { ok: false, reason: "Cette porte n'est pas verrouillée." };
    var c = forceCost(st, meta);
    if (st.res.steps < c + 1) return { ok: false, reason: 'Il faut ' + (c + 1) + ' pas pour forcer puis entrer.' };
    st.res.steps -= c;
    delete st.locks[dkey(x, y, d)];
    meta.flags.forced = true; meta.stats.forced = (meta.stats.forced || 0) + 1;
    var ev = ['Vous forcez la serrure (−' + c + ' pas).'];
    checkSecrets(st, meta, ev);
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev, cost: c };
  }
  /* passage secret : quand plus aucune porte ne reste, on sonde les murs d'une pièce connue */
  var SECRET_COST = 2;
  function secretCandidates(st) {
    var r = dist(st), out = [];
    for (var i = 0; i < W * H; i++) {
      if (r.D[i] === Infinity || !st.grid[i]) continue;
      var x = i % W, y = Math.floor(i / W), c = st.grid[i];
      if (c.id === 'seuil') continue;
      for (var d = 0; d < 4; d++) {
        if (c.doors[d]) continue;
        var nx = x + DX[d], ny = y + DY[d];
        if (!inGrid(nx, ny) || get(st, nx, ny) || isGoal(nx, ny)) continue;
        out.push({ x: x, y: y, d: d, cost: r.D[i], up: ny });
      }
    }
    return out;
  }
  function canSearchWalls(st) {
    return !st.over && !st.draft && st.res.steps >= SECRET_COST + 1 && !frontier(st).length && secretCandidates(st).length > 0;
  }
  function searchWalls(st, meta) {
    if (!canSearchWalls(st)) return { ok: false, reason: 'Rien à sonder ici.' };
    var cands = secretCandidates(st);
    cands.sort(function (a, b) { return (a.up - b.up) || (a.cost - b.cost); });
    var best = cands.filter(function (c) { return c.up === cands[0].up; });
    var s = pick(st, best), c = get(st, s.x, s.y);
    st.res.steps -= SECRET_COST;
    c.doors[s.d] = 1;
    c.secret = (c.secret || []).concat([s.d]);
    st.stats.secretDoors = (st.stats.secretDoors || 0) + 1;
    var ev = ['Un panneau pivote dans ' + room(c.id).name + ' : passage secret vers le ' + DIR_NAMES[s.d] + ' (−' + SECRET_COST + ' pas).'];
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev, x: s.x, y: s.y, d: s.d };
  }
  function cancelDraft(st) { st.draft = null; }
  function currentDraft(st) { return st.draft ? st.drafts[st.draft.key] : null; }
  function reroll(st, meta) {
    if (!st.draft || st.res.dice < 1) return { ok: false, reason: 'Aucun dé disponible.' };
    st.res.dice--;
    var dr = st.draft;
    st.drafts[dr.key] = rollDraft(st, meta, dr.x, dr.y, dr.d);
    return { ok: true, options: st.drafts[dr.key] };
  }
  function chooseDraft(st, meta, i) {
    var dr = st.draft;
    if (!dr) return { ok: false, reason: 'Aucun tirage en cours.' };
    var opt = st.drafts[dr.key][i];
    if (!opt) return { ok: false, reason: 'Choix invalide.' };
    var r = room(opt.id);
    if (r.cost > st.res.gems) return { ok: false, reason: 'Il faut ' + r.cost + ' gemme(s).' };
    st.res.gems -= r.cost;
    if (!r.infinite) st.pool[opt.id]--;
    delete st.drafts[dr.key];
    st.draft = null;
    var tmp = { id: opt.id };
    st.res.steps = Math.max(0, st.res.steps - enterCost(tmp));
    var ev = placeAndEnter(st, meta, dr.tx, dr.ty, opt.id, opt.rot);
    return { ok: true, events: ev, x: dr.tx, y: dr.ty };
  }

  function gain(st, what, amount, ev, src) {
    if (!amount) return;
    if (what === 'steps' && amount < 0 && st.items.lampe) { ev.push('Votre lampe vous évite de perdre ' + (-amount) + ' pas.'); return; }
    if (what === 'steps' && amount < 0 && modeOf(st).noPenalty) { ev.push('Promenade : aucune perte de pas.'); return; }
    if (what === 'keys' && amount > 0 && modeOf(st).noKeys) { gain(st, 'gold', 2 * amount, ev, 'clé fondue'); return; }
    var before = st.res[what];
    st.res[what] = Math.max(0, before + amount);
    var real = st.res[what] - before;
    if (what === 'keys' && real > 0) st.pity = 0;
    if (real) ev.push((real > 0 ? '+' : '') + real + ' ' + RES_NAMES[what] + (Math.abs(real) > 1 && what !== 'gold' && what !== 'steps' ? 's' : '') + (src ? ' (' + src + ')' : ''));
  }
  function giveAll(st, obj, ev, src) {
    if (!obj) return;
    ['steps', 'keys', 'gems', 'gold', 'dice'].forEach(function (k) { if (obj[k]) gain(st, k, obj[k], ev, src); });
  }
  function giveItem(st, id, ev) {
    var it = R.ITEMS[id];
    if (!it.stack && st.items[id]) { gain(st, 'gold', 3, ev, it.name + ' en double, revendu'); return; }
    st.items[id] = (st.items[id] || 0) + 1;
    ev.push('Objet trouvé : ' + it.name);
  }
  function giveNote(st, meta, ev) {
    if (meta.notes < R.NOTES.length) {
      var n = R.NOTES[meta.notes];
      meta.notes++;
      st.stats.notes.push(meta.notes - 1);
      ev.push('Note ajoutée au carnet : « ' + n.t + ' »');
    } else gain(st, 'gold', 2, ev, 'pages sans intérêt, revendues');
  }
  function giveLore(st, meta, ev) {
    var lv = lvlOf(st);
    meta.lore = meta.lore || {};
    for (var i = 0; i < R.LORE.length; i++) {
      var d = R.LORE[i];
      if (d.lvl === lv && !meta.lore[d.id]) {
        meta.lore[d.id] = st.day;
        st.stats.lore.push(d.id);
        ev.push('Document retrouvé : « ' + d.t + ' »');
        return;
      }
    }
    giveNote(st, meta, ev);
  }

  function placeAndEnter(st, meta, tx, ty, id, rot) {
    var ev = [], r = room(id), lv = lvlOf(st);
    var cell = placeCell(st, tx, ty, id, rot);
    cell.visited = true;
    st.pos = { x: tx, y: ty };
    st.stats.placed++; st.stats.moves++;
    meta.stats.placed++;
    st.stats.cats[r.cat] = (st.stats.cats[r.cat] || 0) + 1;
    if (doorCount(r.shape) === 4 && r.cat !== 'fixe') st.stats.x4++;
    if (lv === 'manoir') {
      var dp = depthOf(ty);
      if (dp > st.stats.maxDepth) st.stats.maxDepth = dp;
      if (dp > meta.stats.bestDepth) meta.stats.bestDepth = dp;
    }
    ev.push('Vous entrez : ' + r.name + '.');
    if (!meta.discovered[id]) {
      meta.discovered[id] = st.day;
      if (r.cat !== 'fixe') st.stats.newRooms.push(id);
      ev.push('Nouvelle pièce découverte !');
    }
    if (id === 'seuil') { st.stats.seuil = true; st.stats.seuilSteps = st.res.steps; }
    giveAll(st, placeGains(meta, r), ev, renoLevel(meta, id) ? 'rénovée' : '');
    // synergies avec les voisines (portes communes ou non)
    st.fx = [];
    for (var d = 0; d < 4; d++) {
      var nx = tx + DX[d], ny = ty + DY[d], n = get(st, nx, ny);
      if (!n) continue;
      var m = room(n.id), give = null;
      if (synMatch(r.syn, m)) give = r.syn.give;
      else if (synMatch(m.syn, r)) give = m.syn.give;
      if (give) {
        st.stats.syn++; meta.stats.synergies = (meta.stats.synergies || 0) + 1;
        st.fx.push({ x: nx, y: ny });
        var before = ev.length;
        giveAll(st, give, ev, 'synergie');
        ev.splice(before, 0, 'Synergie : ' + r.name + ' ✦ ' + m.name);
      }
    }
    if (r.special === 'note') giveNote(st, meta, ev);
    if (r.special === 'lore') giveLore(st, meta, ev);
    if (r.special === 'bless') {
      var b = randInt(st, 3);
      if (b === 0) gain(st, 'keys', 1, ev, 'bénédiction');
      else if (b === 1) gain(st, 'steps', 4, ev, 'bénédiction');
      else gain(st, 'gems', 1, ev, 'bénédiction');
    }
    if (r.special === 'lockAll') {
      var nLocked = 0;
      for (var d2 = 0; d2 < 4; d2++) if (doorKind(st, tx, ty, d2) === 'unexplored') { st.locks[dkey(tx, ty, d2)] = true; nLocked++; }
      if (nLocked) ev.push('Clac ! Les autres portes se verrouillent.');
    }
    if (r.shop === 'brocante') {
      var pool = R.BROCANTE_POOL.map(function (o, i) { return i; });
      cell.shop = shuffle(st, pool).slice(0, 3);
    }
    if (r.loot && rand(st) < r.loot) rollLoot(st, ev);
    if (r.puzzle) cell.puzzle = makePuzzle(st, meta, r.puzzle);
    checkUnlocks(st, meta);
    checkSecrets(st, meta, ev);
    ev.forEach(function (e) { log(st, e); });
    return ev;
  }

  function rollLoot(st, ev) {
    var v = rand(st);
    if (v < 0.3) gain(st, 'gold', 2 + randInt(st, 3), ev, 'trouvaille');
    else if (v < 0.45) gain(st, 'gems', 1, ev, 'trouvaille');
    else if (v < 0.6) gain(st, 'keys', 1, ev, 'trouvaille');
    else if (v < 0.7) gain(st, 'dice', 1, ev, 'trouvaille');
    else giveItem(st, pick(st, LOOT_ITEMS), ev);
  }

  /* ---------- changer de niveau ---------- */
  function travelTarget(st) {
    var c = here(st);
    if (!c) return null;
    var s = room(c.id).special;
    if (s === 'down' && lvlOf(st) === 'manoir') return 'cave';
    if (s === 'out' && lvlOf(st) === 'manoir') return 'parc';
    if ((s === 'up' || s === 'in') && lvlOf(st) !== 'manoir') return 'manoir';
    return null;
  }
  function travel(st, meta) {
    var target = travelTarget(st);
    if (!target) return { ok: false, reason: 'Aucun passage ici.' };
    if (busy(st)) return { ok: false, reason: 'Action impossible maintenant.' };
    if (st.res.steps < 1) return { ok: false, reason: 'Trop fatigué·e.' };
    st.res.steps -= 1;
    var from = lvlOf(st), x = st.pos.x, y = st.pos.y, ev = [];
    st.levels = st.levels || {};
    st.levels[from] = { grid: st.grid, locks: st.locks, drafts: st.drafts, draftStamp: st.draftStamp || {}, pos: { x: x, y: y } };
    var rec = st.levels[target];
    st.lvl = target;
    if (rec) {
      st.grid = rec.grid; st.locks = rec.locks; st.drafts = rec.drafts; st.draftStamp = rec.draftStamp || {};
      st.pos = target === 'manoir' ? rec.pos : entryPos(st);
      delete st.levels[target];
    } else {
      st.grid = new Array(W * H).fill(null); st.locks = {}; st.drafts = {}; st.draftStamp = {};
      st.pos = { x: x, y: y };
      var eid = R.LEVELS[target].entry;
      placeCell(st, x, y, eid, 0).visited = true;
      if (!meta.discovered[eid]) meta.discovered[eid] = st.day;
    }
    st.stats.levels[target] = true;
    if (target === 'cave') meta.flags.cave = true;
    if (target === 'parc') meta.flags.parc = true;
    ev.push(target === 'manoir' ? 'Vous regagnez le manoir.' : target === 'cave' ? 'Vous descendez aux Fondations.' : 'Vous sortez dans le Parc.');
    checkSecrets(st, meta, ev);
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev, level: target };
  }

  /* ---------- actions de pièce ---------- */
  function roomActions(st, meta) {
    var c = here(st), r = room(c.id), a = [], m = modeOf(st);
    if (r.dig) a.push({ id: 'dig', label: 'Creuser', ok: !!st.items.pelle && !c.done.dig, why: c.done.dig ? 'Déjà creusé' : (!st.items.pelle ? 'Il faut une pelle' : '') });
    if (r.chest) a.push({ id: 'chest', label: 'Briser la caisse', ok: !!st.items.marteau && !c.done.chest, why: c.done.chest ? 'Déjà brisée' : (!st.items.marteau ? 'Il faut un marteau' : '') });
    if (r.shop) a.push({ id: 'shop', label: 'Boutique', ok: true });
    if (r.puzzle) a.push({ id: 'puzzle', label: c.puzzle.solved ? 'Énigme résolue' : (c.puzzle.failed ? 'Énigme échouée' : 'Énigme'), ok: !c.puzzle.solved && !c.puzzle.failed });
    if (r.special === 'wish') a.push({ id: 'wish', label: 'Jeter une pièce (1 or)', ok: st.res.gold >= 1, why: st.res.gold < 1 ? 'Il faut 1 or' : '' });
    if (r.special === 'bank') a.push({ id: 'bank', label: 'Coffre d’épargne', ok: true });
    if (r.special === 'sleep') a.push({ id: 'sleep', label: 'Dormir ici', ok: true });
    if (r.special === 'seal') {
      if (m.story) a.push({ id: 'seal', label: 'Les quatre cadrans', ok: true });
      else a.push({ id: 'arrive', label: 'Franchir le Seuil', ok: true });
    }
    if (r.special === 'trade') a.push({ id: 'trade', label: 'Clé contre 4 or', ok: st.res.gold >= 4 && !m.noKeys, why: m.noKeys ? 'Défi sans clé' : st.res.gold < 4 ? 'Il faut 4 or' : '' });
    if (r.special === 'forge') a.push({ id: 'forge', label: 'Couler une clé (2 or)', ok: st.res.gold >= 2 && !c.done.forge && !m.noKeys, why: c.done.forge ? 'Le moule a refroidi' : m.noKeys ? 'Défi sans clé' : st.res.gold < 2 ? 'Il faut 2 or' : '' });
    if (r.special === 'lantern') a.push({ id: 'lantern', label: c.done.lantern ? 'Lanterne allumée' : 'Allumer la lanterne', ok: !c.done.lantern });
    if (r.special === 'reno') a.push({ id: 'reno', label: 'Rénover une pièce', ok: true });
    if (r.special === 'down' || r.special === 'out' || r.special === 'up' || r.special === 'in') {
      var tg = travelTarget(st);
      var lab = { down: 'Descendre aux Fondations', out: 'Sortir dans le Parc', up: 'Remonter au manoir', 'in': 'Rentrer au manoir' }[r.special];
      a.push({ id: 'travel', label: lab, ok: !!tg && st.res.steps >= 1, why: st.res.steps < 1 ? 'Trop fatigué·e' : '' });
    }
    if (r.special === 'crypt') {
      var fr = (meta && meta.fragments) || 0;
      a.push({ id: 'crypt', label: 'Poser les fragments (' + Math.min(3, fr) + '/3)', ok: !!meta && fr >= 3 && m.story, why: fr < 3 ? 'Il manque ' + (3 - fr) + ' fragment(s)' : '' });
    }
    if (r.special === 'beacon') {
      var ln = st.flags.lanterns || 0;
      a.push({ id: 'beacon', label: 'Allumer le fanal (' + Math.min(3, ln) + '/3)', ok: ln >= 3 && m.story, why: ln < 3 ? 'Allumez encore ' + (3 - ln) + ' lanterne(s) aujourd’hui' : '' });
    }
    return a;
  }
  function dig(st) {
    var c = here(st), ev = [];
    if (!room(c.id).dig || !st.items.pelle || c.done.dig) return { ok: false, reason: 'Impossible de creuser ici.' };
    c.done.dig = true;
    var v = rand(st);
    if (v < 0.5) gain(st, 'gold', 2 + randInt(st, 4), ev, 'déterré');
    else if (v < 0.8) gain(st, 'gems', 1, ev, 'déterré');
    else gain(st, 'keys', 1, ev, 'déterré');
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }
  function breakChest(st) {
    var c = here(st), ev = [];
    if (!room(c.id).chest || !st.items.marteau || c.done.chest) return { ok: false, reason: 'Rien à briser.' };
    c.done.chest = true;
    gain(st, 'gold', 3 + randInt(st, 4), ev, 'caisse');
    if (rand(st) < 0.5) gain(st, 'gems', 1, ev, 'caisse');
    if (rand(st) < 0.25) gain(st, 'keys', 1, ev, 'caisse');
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }
  function shopOffers(st) {
    var c = here(st), r = room(c.id), nk = modeOf(st).noKeys;
    if (!r.shop) return [];
    var list = R.SHOPS[r.shop] === 'random'
      ? (c.shop || []).map(function (i) { return R.BROCANTE_POOL[i]; })
      : R.SHOPS[r.shop];
    return list.map(function (o, i) {
      var owned = o.item && !R.ITEMS[o.item].stack && st.items[o.item];
      var sold = r.shop === 'brocante' && c.done['b' + i];
      var banned = nk && o.give && o.give.keys;
      return { label: o.label, price: o.price, item: o.item, give: o.give, ok: !owned && !sold && !banned && st.res.gold >= o.price, owned: !!owned, sold: !!sold, banned: !!banned };
    });
  }
  function buy(st, i) {
    var offers = shopOffers(st), o = offers[i], ev = [];
    if (!o || !o.ok) return { ok: false, reason: o && o.owned ? 'Vous l’avez déjà.' : o && o.banned ? 'Interdit pendant ce défi.' : 'Pas assez d’or.' };
    st.res.gold -= o.price;
    if (o.item) giveItem(st, o.item, ev); else giveAll(st, o.give, ev);
    if (room(here(st).id).shop === 'brocante') here(st).done['b' + i] = true;
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }
  function wish(st, meta) {
    var ev = [];
    if (room(here(st).id).special !== 'wish' || st.res.gold < 1) return { ok: false, reason: 'Il vous faut une pièce.' };
    st.res.gold--;
    var v = rand(st);
    if (v < 0.4) ev.push('Plouf. Les carpes vous regardent, indifférentes.');
    else if (v < 0.65) gain(st, 'gems', 1, ev, 'vœu');
    else if (v < 0.85) gain(st, 'steps', 3, ev, 'vœu');
    else if (v < 0.95) gain(st, 'keys', 1, ev, 'vœu');
    else { gain(st, 'gold', 6, ev, 'vœu'); if (meta) meta.flags.jackpot = true; }
    if (meta) checkSecrets(st, meta, ev);
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }
  function trade(st, meta) {
    var r = room(here(st).id), ev = [];
    if (modeOf(st).noKeys) return { ok: false, reason: 'Pas de clé pendant ce défi.' };
    if (r.special === 'trade') {
      if (st.res.gold < 4) return { ok: false, reason: 'Il faut 4 or.' };
      st.res.gold -= 4; gain(st, 'keys', 1, ev, 'serrurier');
    } else if (r.special === 'forge') {
      var c = here(st);
      if (c.done.forge) return { ok: false, reason: 'Le moule a refroidi.' };
      if (st.res.gold < 2) return { ok: false, reason: 'Il faut 2 or.' };
      st.res.gold -= 2; c.done.forge = true; gain(st, 'keys', 1, ev, 'forge');
    } else return { ok: false, reason: 'Personne pour échanger ici.' };
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }
  function lightLantern(st, meta) {
    var c = here(st), ev = [];
    if (room(c.id).special !== 'lantern' || c.done.lantern) return { ok: false, reason: 'Aucune lanterne à allumer.' };
    c.done.lantern = true;
    st.flags.lanterns = (st.flags.lanterns || 0) + 1;
    ev.push('Lanterne allumée (' + st.flags.lanterns + ' aujourd’hui).' + (st.flags.lanterns === 3 ? ' Le fanal du Belvédère peut s’allumer.' : ''));
    checkSecrets(st, meta, ev);
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }
  function bankDeposit(st, meta) {
    if (room(here(st).id).special !== 'bank') return { ok: false, reason: 'Pas de coffre ici.' };
    var g = st.res.gold; if (!g) return { ok: false, reason: 'Vous n’avez pas d’or.' };
    meta.bank += g; st.res.gold = 0;
    log(st, 'Vous déposez ' + g + ' or dans le coffre.');
    var ev = ['Déposé : ' + g + ' or (coffre : ' + meta.bank + ')'];
    checkSecrets(st, meta, ev);
    return { ok: true, events: ev };
  }
  function bankWithdraw(st, meta) {
    if (room(here(st).id).special !== 'bank') return { ok: false, reason: 'Pas de coffre ici.' };
    var g = meta.bank; if (!g) return { ok: false, reason: 'Le coffre est vide.' };
    meta.bank = 0; st.res.gold += g;
    log(st, 'Vous retirez ' + g + ' or du coffre.');
    return { ok: true, events: ['Retiré : ' + g + ' or'] };
  }
  function useItem(st, id) {
    if (id !== 'sablier' || !st.items.sablier || st.over) return { ok: false, reason: 'Objet inutilisable.' };
    st.items.sablier--; if (!st.items.sablier) delete st.items.sablier;
    var ev = []; gain(st, 'steps', 5, ev, 'sablier');
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }
  function sleepHere(st, meta) {
    if (room(here(st).id).special !== 'sleep') return { ok: false, reason: 'Pas de lit ici.' };
    meta.flags.slept = true;
    return { ok: true, recap: endDay(st, meta, 'sommeil', 3) };
  }

  /* ---------- énigmes ---------- */
  function makePuzzle(st, meta, type) {
    var p = { type: type, solved: false, failed: false, hints: 0 };
    if (type === 'lock') {
      p.code = [1 + randInt(st, 6), 1 + randInt(st, 6), 1 + randInt(st, 6)];
      p.guesses = []; p.max = 6; p.revealed = [];
    } else if (type === 'levers') {
      p.levers = [true, true, true, true, true, true];
      var n = 3 + randInt(st, 3);
      for (var i = 0; i < n; i++) toggleLevers(p.levers, randInt(st, 6));
      if (p.levers.every(Boolean)) toggleLevers(p.levers, 2);
      p.moves = 0;
    } else if (type === 'riddle') {
      var unsolved = [];
      for (var k = 0; k < R.RIDDLES.length; k++) if (!meta.riddlesSolved[k]) unsolved.push(k);
      p.ri = unsolved.length ? pick(st, unsolved) : randInt(st, R.RIDDLES.length);
      p.opts = shuffle(st, [0, 1, 2, 3]);
      p.removed = [];
    } else if (type === 'melody') {
      p.seq = []; for (var m = 0; m < 5; m++) p.seq.push(randInt(st, 4));
      p.tries = 2; p.hintNotes = 0;
    } else if (type === 'tiles') {
      p.lights = [true, true, true, true, true, true, true, true, true];
      p.sol = [false, false, false, false, false, false, false, false, false];
      var cells = shuffle(st, [0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 3 + randInt(st, 3));
      cells.forEach(function (c) { toggleTiles(p.lights, c); p.sol[c] = true; });
      p.moves = 0; p.hint = -1;
    } else if (type === 'sequence') {
      var us = [];
      for (var q = 0; q < R.SEQUENCES.length; q++) if (!(meta.seqSolved || {})[q]) us.push(q);
      p.si = us.length ? pick(st, us) : randInt(st, R.SEQUENCES.length);
      p.opts = shuffle(st, [0, 1, 2, 3]);
      p.removed = [];
    } else if (type === 'cipher') {
      var grp = pick(st, R.CIPHER_WORDS);
      var words = shuffle(st, grp.slice()).slice(0, 4);
      p.word = words[0]; p.shift = 1 + randInt(st, 6);
      p.enc = caesar(p.word, p.shift);
      p.opts = shuffle(st, words.slice());
      p.removed = []; p.showShift = false;
    } else if (type === 'truth') {
      makeTruth(st, p);
    }
    return p;
  }
  function caesar(w, k) {
    return w.split('').map(function (ch) { var c = ch.charCodeAt(0) - 65; return c >= 0 && c < 26 ? String.fromCharCode(65 + (c + k) % 26) : ch; }).join('');
  }
  /* portraits menteurs : 3 énoncés, une règle (un seul dit vrai / un seul ment), une seule solution */
  function truthCount(stmts, at) {
    return stmts.filter(function (s) { return s.t === 'at' ? at === s.i : at !== s.i; }).length;
  }
  function truthSolutions(stmts, rule) {
    var want = rule === 'one_true' ? 1 : 2, sol = [];
    for (var at = 0; at < 3; at++) if (truthCount(stmts, at) === want) sol.push(at);
    return sol;
  }
  function makeTruth(st, p) {
    for (var tries = 0; tries < 300; tries++) {
      var stmts = [0, 1, 2].map(function () { return { t: rand(st) < 0.5 ? 'at' : 'not', i: randInt(st, 3) }; });
      var rule = rand(st) < 0.5 ? 'one_true' : 'one_false';
      var sol = truthSolutions(stmts, rule);
      if (sol.length === 1) { p.stmts = stmts; p.rule = rule; p.ans = sol[0]; p.removed = []; return; }
    }
    p.stmts = [{ t: 'at', i: 0 }, { t: 'not', i: 1 }, { t: 'at', i: 0 }]; p.rule = 'one_true'; p.ans = 2; p.removed = [];
  }
  function truthText(p, k) {
    var s = p.stmts[k], who = s.i === k ? 'moi' : PORTRAITS[s.i];
    return s.t === 'at' ? '« La clé est derrière ' + who + '. »' : '« La clé n’est pas derrière ' + who + '. »';
  }
  function toggleLevers(l, i) { for (var j = i - 1; j <= i + 1; j++) if (j >= 0 && j < l.length) l[j] = !l[j]; }
  function toggleTiles(l, i) {
    var x = i % 3, y = Math.floor(i / 3);
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (o) {
      var nx = x + o[0], ny = y + o[1];
      if (nx >= 0 && nx < 3 && ny >= 0 && ny < 3) l[ny * 3 + nx] = !l[ny * 3 + nx];
    });
  }
  function leverSolution(levers) {
    var best = null;
    for (var mask = 0; mask < 64; mask++) {
      var l = levers.slice(), cnt = 0;
      for (var i = 0; i < 6; i++) if (mask & (1 << i)) { toggleLevers(l, i); cnt++; }
      if (l.every(Boolean) && (!best || cnt < best.cnt)) best = { mask: mask, cnt: cnt };
    }
    return best;
  }
  function puzzleHere(st) { var c = here(st); return c && c.puzzle && !c.puzzle.solved && !c.puzzle.failed ? c.puzzle : null; }

  function lockGuess(st, meta, g) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'lock') return { ok: false, reason: 'Pas de coffre ici.' };
    var ok = 0, near = 0, cu = [false, false, false], gu = [false, false, false];
    for (var i = 0; i < 3; i++) if (g[i] === p.code[i]) { ok++; cu[i] = gu[i] = true; }
    for (i = 0; i < 3; i++) {
      if (gu[i]) continue;
      for (var j = 0; j < 3; j++) if (!cu[j] && g[i] === p.code[j]) { near++; cu[j] = true; break; }
    }
    p.guesses.push({ g: g.slice(), ok: ok, near: near });
    if (ok === 3) return solve(st, meta, p);
    if (p.guesses.length >= p.max) { p.failed = true; log(st, 'Le coffre se bloque pour aujourd’hui.'); return { ok: true, solved: false, failed: true, events: ['Le mécanisme se bloque. Ce sera pour un autre jour.'] }; }
    return { ok: true, solved: false, feedback: { ok: ok, near: near } };
  }
  function lockHint(st) { var p = puzzleHere(st); return p && p.type === 'lock' && st.items.loupe ? { i: 0, v: p.code[0] } : null; }
  function pullLever(st, meta, i) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'levers') return { ok: false, reason: 'Pas de leviers ici.' };
    toggleLevers(p.levers, i); p.moves++; p.hintLever = -1;
    if (p.levers.every(Boolean)) return solve(st, meta, p);
    return { ok: true, solved: false };
  }
  function pressTile(st, meta, i) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'tiles') return { ok: false, reason: 'Pas de lampes ici.' };
    toggleTiles(p.lights, i); p.sol[i] = !p.sol[i]; p.moves++; p.hint = -1;
    if (p.lights.every(Boolean)) return solve(st, meta, p);
    return { ok: true, solved: false };
  }
  function riddleRemove(st) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'riddle' || !st.items.loupe || p.removed.length) return { ok: false };
    var wrong = [0, 1, 2, 3].filter(function (k) { return p.opts[k] !== 0; });
    p.removed = shuffle(st, wrong).slice(0, 2);
    p.loupeUsed = true;
    return { ok: true, removed: p.removed };
  }
  function failPuzzle(st, p, text, penalty) {
    p.failed = true;
    var ev = [text];
    if (penalty) gain(st, 'steps', -penalty, ev, 'déception');
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, solved: false, failed: true, events: ev };
  }
  function answerRiddle(st, meta, k) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'riddle') return { ok: false, reason: 'Pas d’énigme ici.' };
    if (p.opts[k] === 0) { meta.riddlesSolved[p.ri] = true; return solve(st, meta, p); }
    return failPuzzle(st, p, 'Mauvaise réponse… L’automate se fige.', 2);
  }
  function answerSequence(st, meta, k) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'sequence') return { ok: false, reason: 'Pas de suite ici.' };
    if (p.opts[k] === 0) { meta.seqSolved = meta.seqSolved || {}; meta.seqSolved[p.si] = true; return solve(st, meta, p); }
    return failPuzzle(st, p, 'La vitrine se voile : mauvaise suite.', 2);
  }
  function answerCipher(st, meta, k) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'cipher') return { ok: false, reason: 'Pas de chiffre ici.' };
    if (p.opts[k] === p.word) return solve(st, meta, p);
    return failPuzzle(st, p, 'L’encre s’efface : ce n’était pas le bon mot.', 2);
  }
  function answerTruth(st, meta, k) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'truth') return { ok: false, reason: 'Pas de portraits ici.' };
    if (k === p.ans) return solve(st, meta, p);
    return failPuzzle(st, p, 'Derrière ce portrait : un mur nu. Les visages ricanent.', 2);
  }
  function playMelody(st, meta, seq) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'melody') return { ok: false, reason: 'Pas de cloches ici.' };
    var good = seq.length === p.seq.length && seq.every(function (v, i) { return v === p.seq[i]; });
    if (good) return solve(st, meta, p);
    p.tries--;
    if (p.tries <= 0) { p.failed = true; return { ok: true, solved: false, failed: true, events: ['Les cloches se taisent pour la journée.'] }; }
    return { ok: true, solved: false, events: ['Fausse note. Encore un essai.'] };
  }
  /* indices : le premier est offert avec une loupe, les suivants coûtent 1 or */
  function hintAvailable(st, p) {
    p = p || puzzleHere(st);
    if (!p) return false;
    switch (p.type) {
      case 'lock': return (p.revealed || []).length < 2;
      case 'levers': case 'tiles': return true;
      case 'riddle': case 'sequence': return !p.removed.length;
      case 'truth': return p.removed.length < 1;
      case 'cipher': return !p.showShift;
      case 'melody': return (p.hintNotes || 0) < 5;
    }
    return false;
  }
  function hintPrice(st, p) {
    p = p || puzzleHere(st);
    if (!p) return 0;
    return st.items.loupe && !p.loupeUsed ? 0 : 1;
  }
  function puzzleHint(st, meta) {
    var p = puzzleHere(st);
    if (!p) return { ok: false, reason: 'Pas d’énigme ici.' };
    if (!hintAvailable(st, p)) return { ok: false, reason: 'Plus d’indice disponible.' };
    var price = hintPrice(st, p);
    if (st.res.gold < price) return { ok: false, reason: 'Un indice coûte 1 or (gratuit avec une loupe).' };
    if (price) st.res.gold -= price; else p.loupeUsed = true;
    p.hints = (p.hints || 0) + 1;
    st.stats.hints++; meta.stats.hints = (meta.stats.hints || 0) + 1;
    var h = { type: p.type };
    if (p.type === 'lock') {
      p.revealed = p.revealed || [];
      var i = [0, 1, 2].filter(function (j) { return p.revealed.indexOf(j) < 0; })[0];
      p.revealed.push(i); h.i = i; h.v = p.code[i];
      h.text = 'La molette ' + (i + 1) + ' est usée sur le ' + p.code[i] + '.';
    } else if (p.type === 'levers') {
      var sol = leverSolution(p.levers), li = 0;
      for (var b = 0; b < 6; b++) if (sol && sol.mask & (1 << b)) { li = b; break; }
      p.hintLever = li; h.i = li; h.text = 'Essayez le levier ' + (li + 1) + '.';
    } else if (p.type === 'tiles') {
      var ti = p.sol.indexOf(true); p.hint = ti; h.i = ti; h.text = 'Appuyez sur la lampe marquée.';
    } else if (p.type === 'riddle' || p.type === 'sequence') {
      var wrong = [0, 1, 2, 3].filter(function (k) { return p.opts[k] !== 0; });
      p.removed = shuffle(st, wrong).slice(0, 2);
      h.text = p.type === 'sequence' ? 'Règle : ' + R.SEQUENCES[p.si].why : 'Deux réponses sont écartées.';
    } else if (p.type === 'truth') {
      var wr = [0, 1, 2].filter(function (k) { return k !== p.ans && p.removed.indexOf(k) < 0; });
      p.removed.push(pick(st, wr)); h.text = 'Un portrait est écarté.';
    } else if (p.type === 'cipher') {
      p.showShift = true; h.text = 'Chaque lettre a avancé de ' + p.shift + ' rang' + (p.shift > 1 ? 's' : '') + ' dans l’alphabet.';
    } else if (p.type === 'melody') {
      p.hintNotes = Math.min(5, (p.hintNotes || 0) + 2); h.text = 'Les premières cloches s’illuminent.';
    }
    log(st, 'Indice : ' + h.text);
    return { ok: true, hint: h, price: price };
  }
  function solve(st, meta, p) {
    var ev = ['Énigme résolue !'];
    p.solved = true;
    st.stats.puzzles++; meta.stats.puzzles++;
    var t = p.type;
    if (t === 'lock') { giveAll(st, { gems: 2, gold: 3 }, ev, 'coffre'); meta.flags.lockSolved = true; }
    if (t === 'levers') { giveAll(st, { keys: 1, gems: 1 }, ev, 'mécanisme'); meta.flags.leversSolved = true; }
    if (t === 'riddle') giveAll(st, { gems: 1, steps: 3 }, ev, 'récompense');
    if (t === 'melody') giveAll(st, { steps: 4, gems: 1 }, ev, 'récompense');
    if (t === 'tiles') giveAll(st, { keys: 1, steps: 2 }, ev, 'mécanisme');
    if (t === 'sequence') giveAll(st, { gems: 1, gold: 3 }, ev, 'récompense');
    if (t === 'cipher') giveAll(st, { gems: 2 }, ev, 'récompense');
    if (t === 'truth') giveAll(st, { keys: 1, gold: 2 }, ev, 'récompense');
    var lv = lvlOf(st);
    if (story(st) && lv === 'manoir') {
      var known = cluesKnown(meta);
      if (known < 4) {
        var need = CLUE_DEPTH[known], dp = depthOf(st.pos.y);
        if (dp >= need) {
          var unknown = [0, 1, 2, 3].filter(function (i) { return !meta.clues[i]; });
          var dial = pick(st, unknown);
          meta.clues[dial] = true;
          var sym = R.SYMBOLS[meta.code[dial]];
          var text = clueText(dial, sym, room(here(st).id).name);
          meta.clueLog.push({ dial: dial, sym: meta.code[dial], text: text, day: st.day, cycle: meta.cycle });
          st.stats.clues.push(dial);
          ev.push('INDICE : ' + text);
        } else ev.push('Un murmure : « L’indice suivant se cache plus haut… à partir du ' + ordinal(need) + ' étage. »');
      }
    }
    if (story(st) && lv === 'cave' && (meta.fragments || 0) < 3 && !st.flags.fragToday) {
      meta.fragments = (meta.fragments || 0) + 1;
      st.flags.fragToday = true; st.stats.fragments++;
      ev.push('FRAGMENT : un morceau du plan originel (' + meta.fragments + '/3).' + (meta.fragments === 3 ? ' La Crypte peut s’ouvrir.' : ' Un seul par jour.'));
    }
    checkUnlocks(st, meta);
    checkSecrets(st, meta, ev);
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, solved: true, events: ev };
  }
  function ordinal(n) { return n === 1 ? '1er' : n + 'e'; }
  function clueText(dial, sym, src) {
    var ord = ['premier', 'deuxième', 'troisième', 'quatrième'][dial];
    var forms = [
      'Le ' + ord + ' cadran regarde ' + sym.name + '.',
      'Gravé à l’envers : « ' + ord + ' — ' + sym.name + ' ».',
      'Au ' + ord + ' cadran, il faut ' + sym.name + '.'
    ];
    return forms[(dial + src.length) % 3] + ' (' + src + ')';
  }

  /* ---------- objectifs des niveaux ---------- */
  function sealTry(st, meta, arr) {
    if (here(st).id !== 'seuil' || st.over) return { ok: false, reason: 'Le Seuil est ailleurs.' };
    if (!story(st)) return { ok: false, reason: 'Pendant ce mode, franchissez simplement le Seuil.' };
    var right = 0;
    for (var i = 0; i < 4; i++) if (arr[i] === meta.code[i]) right++;
    st.flags.sealTries = (st.flags.sealTries || 0) + 1;
    if (right === 4) {
      st.won = true;
      meta.stats.wins++;
      log(st, 'La porte de laiton tourne sur ses gonds. La Chambre Zéro s’ouvre.');
      var recap = endDay(st, meta, 'victoire', 0);
      return { ok: true, win: true, recap: recap };
    }
    var ev = ['Les cadrans se remettent à zéro. ' + right + ' sur 4 ont résonné juste.'];
    gain(st, 'steps', -3, ev, 'mécanisme');
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, win: false, right: right, events: ev };
  }
  function arrive(st, meta) {
    if (here(st).id !== 'seuil' || st.over || story(st)) return { ok: false, reason: 'Rien à franchir ici.' };
    st.flags.arrived = true;
    if (modeOf(st).challenge) meta.flags.defiOk = true;
    return { ok: true, recap: endDay(st, meta, 'arrivee', 5) };
  }
  function layFragments(st, meta) {
    if (here(st).id !== 'crypte' || st.over || !story(st)) return { ok: false, reason: 'La Crypte est ailleurs.' };
    if ((meta.fragments || 0) < 3) return { ok: false, reason: 'Il manque des fragments.' };
    st.flags.ending = 'fondations';
    meta.endings.fondations = (meta.endings.fondations || 0) + 1;
    meta.act = Math.max(actOf(meta), 3);
    meta.fragments = 0;
    return { ok: true, recap: endDay(st, meta, 'fondations', 10) };
  }
  function lightBeacon(st, meta) {
    if (here(st).id !== 'belvedere' || st.over || !story(st)) return { ok: false, reason: 'Le Belvédère est ailleurs.' };
    if ((st.flags.lanterns || 0) < 3) return { ok: false, reason: 'Il faut trois lanternes allumées.' };
    st.flags.ending = 'parc';
    meta.endings.parc = (meta.endings.parc || 0) + 1;
    meta.act = Math.max(actOf(meta), 4);
    return { ok: true, recap: endDay(st, meta, 'parc', 10) };
  }
  /* après la Chambre Zéro : que faire du plan vierge ? */
  function endingChoices(st, meta) {
    if (!st || !st.recap || !st.recap.won || st.recap.ending) return [];
    var c = ['architecte', 'evade'];
    if (trueEligible(meta)) c.push('vraie');
    return c;
  }
  function chooseEnding(st, meta, id) {
    if (endingChoices(st, meta).indexOf(id) < 0) return { ok: false, reason: 'Choix impossible.' };
    meta.endings[id] = (meta.endings[id] || 0) + 1;
    st.recap.ending = id;
    if (id === 'vraie') meta.ngpReady = true;
    var ev = [];
    checkSecrets(st, meta, ev, true);
    st.recap.secrets = (st.recap.secrets || []).concat(st.stats.secrets.filter(function (s) { return st.recap.secrets.indexOf(s) < 0; }));
    return { ok: true, text: R.ENDINGS[id].text, events: ev };
  }
  function startNGPlus(meta) {
    if (!meta.ngpReady) return { ok: false, reason: 'Il faut d’abord la vraie fin.' };
    meta.ngp = (meta.ngp || 0) + 1;
    meta.ngpReady = false;
    meta.act = 1; meta.fragments = 0;
    meta.cycle++;
    meta.code = genCode(meta.seed, meta.cycle);
    meta.clues = [false, false, false, false];
    meta.clueLog = [];
    var ev = [];
    checkSecrets(null, meta, ev);
    return { ok: true, events: ev };
  }

  /* ---------- almanach des secrets ---------- */
  var SECRET_TESTS = {
    premier: function (st, m) { return m.stats.daysDone >= 1; },
    sommet: function (st, m) { return m.stats.bestDepth >= 8; },
    seuil: function (st) { return st && st.stats.seuil; },
    zero: function (st, m) { return m.stats.wins >= 1; },
    jardinier: function (st) { return st && (st.stats.cats.jardin || 0) >= 4; },
    chineur: function (st) { return st && (st.stats.cats.boutique || 0) >= 3; },
    maudit: function (st) { return st && (st.stats.cats.piege || 0) >= 4; },
    carrefours: function (st) { return st && st.stats.x4 >= 5; },
    erudit: function (st) { return st && st.stats.puzzles >= 4; },
    synergie: function (st) { return st && st.stats.syn >= 3; },
    batisseur: function (st) { return st && st.stats.placed >= 30; },
    econome: function (st) { return st && st.stats.seuilSteps >= 15; },
    sanscle: function (st) { return st && st.stats.seuil && !st.stats.keysUsed; },
    noctambule: function (st, m) { return !!m.flags.slept; },
    mecene: function (st, m) { return m.bank >= 30; },
    chanceux: function (st, m) { return !!m.flags.jackpot; },
    curieux: function (st, m) { return discoveredCount(m) >= 50; },
    encyclo: function (st, m) { return discoveredCount(m) >= 100; },
    renovateur: function (st, m) { return renoCount(m) >= 3; },
    descente: function (st, m) { return !!m.flags.cave; },
    dehors: function (st, m) { return !!m.flags.parc; },
    fragments: function (st, m) { return (m.fragments || 0) >= 3 || !!m.endings.fondations; },
    lanternes: function (st) { return st && (st.flags.lanterns || 0) >= 3; },
    archiviste: function (st, m) { return docsCount(m) >= 20; },
    quotidien: function (st, m) { return !!m.flags.dailyDone; },
    defi: function (st, m) { return !!m.flags.defiOk; },
    flaneur: function (st, m) { return !!m.flags.promenadeDone; },
    serrurier: function (st, m) { return !!m.flags.forced; },
    fin_architecte: function (st, m) { return !!m.endings.architecte; },
    fin_evade: function (st, m) { return !!m.endings.evade; },
    fin_fondations: function (st, m) { return !!m.endings.fondations; },
    fin_parc: function (st, m) { return !!m.endings.parc; },
    fin_vraie: function (st, m) { return !!m.endings.vraie; },
    ngp: function (st, m) { return (m.ngp || 0) >= 1; }
  };
  function checkSecrets(st, meta, ev, afterEnd) {
    meta.secrets = meta.secrets || {};
    var found = [];
    R.SECRETS.forEach(function (s) {
      if (meta.secrets[s.id]) return;
      var t = SECRET_TESTS[s.id];
      if (t && t(st, meta)) {
        meta.secrets[s.id] = (st ? st.day : meta.days) || 1;
        meta.shards += s.shards; meta.totalShards += s.shards;
        found.push(s.id);
        if (st) st.stats.secrets.push(s.id);
        if (ev) ev.push('SECRET : « ' + s.name + ' » (+' + s.shards + ' éclat' + (s.shards > 1 ? 's' : '') + ')');
      }
    });
    if (afterEnd && st && st.recap) st.recap.shards += 0;
    return found;
  }

  /* ---------- déverrouillages & fin de journée ---------- */
  function checkUnlocks(st, meta) {
    var conds = {
      miroirs: !!meta.flags.leversSolved,
      jardin_hiver: !!meta.flags.lockSolved,
      horloges: meta.stats.bestDepth >= 6,
      lit_clos: meta.stats.daysDone >= 3,
      musique: discoveredCount(meta) >= 15,
      tresor: upg(meta, 'tresor') > 0
    };
    Object.keys(conds).forEach(function (k) {
      if (conds[k] && !meta.unlocked[k]) {
        meta.unlocked[k] = true;
        if (st) { st.stats.unlocks.push(k); log(st, 'Nouveau plan débloqué : ' + room(k).name + '.'); }
      }
    });
  }
  function isExhausted(st) { return !st.over && !st.draft && st.res.steps <= 0; }
  function score(st) {
    var s = st.stats;
    return s.placed * 2 + s.maxDepth * 5 + s.puzzles * 6 + s.syn * 2 + (st.flags.arrived ? 30 + st.res.steps : 0);
  }

  function endDay(st, meta, reason, bonus) {
    if (st.over) return st.recap;
    st.draft = null;
    meta.stats.daysDone++;
    var mode = modeOf(st);
    if (mode.daily) meta.flags.dailyDone = true;
    if (mode.relax) meta.flags.promenadeDone = true;
    checkUnlocks(st, meta);
    if (st.won) meta.act = Math.max(actOf(meta), 2);
    checkSecrets(st, meta, null);
    var s = st.stats;
    var raw = Math.floor(s.placed / 3) + s.maxDepth + 2 * s.puzzles + (s.seuil ? 3 : 0) + (st.won ? 15 : 0) + (bonus || 0) + 2 * (s.fragments || 0) + s.lore.length;
    var mul = (mode.shardMul || 1) * (1 + 0.25 * (st.ngp || 0));
    var shards = Math.max(1, Math.round(raw * mul));
    meta.shards += shards; meta.totalShards += shards;
    st.over = true;
    st.recap = {
      day: st.day, reason: reason, placed: s.placed, maxDepth: s.maxDepth, puzzles: s.puzzles, moves: s.moves,
      newRooms: s.newRooms.slice(), clues: s.clues.slice(), notes: s.notes.slice(), unlocks: s.unlocks.slice(),
      items: Object.keys(st.items), gold: st.res.gold, shards: shards, won: st.won, seuil: s.seuil, cycle: st.cycle,
      mode: mode.id, lore: s.lore.slice(), secrets: s.secrets.slice(), syn: s.syn, fragments: s.fragments || 0,
      ending: st.flags.ending || null, act: actOf(meta), levels: Object.keys(s.levels)
    };
    if (mode.score) {
      var sc = score(st);
      st.recap.score = sc;
      if (mode.daily && st.dailyKey) {
        var prev = meta.daily[st.dailyKey];
        st.recap.best = !prev || sc > prev.score;
        if (st.recap.best) meta.daily[st.dailyKey] = { score: sc, depth: s.maxDepth, arrived: !!st.flags.arrived };
      } else {
        var pc = meta.challenges[mode.id] || { best: 0, wins: 0 };
        st.recap.best = sc > pc.best;
        pc.best = Math.max(pc.best, sc); if (st.flags.arrived) pc.wins++;
        meta.challenges[mode.id] = pc;
      }
      st.recap.arrived = !!st.flags.arrived;
    }
    if (st.won) {
      meta.history.push({ cycle: meta.cycle, day: st.day, clues: meta.clueLog.slice() });
      meta.cycle++;
      meta.code = genCode(meta.seed, meta.cycle);
      meta.clues = [false, false, false, false];
      meta.clueLog = [];
    }
    return st.recap;
  }

  function buyUpgrade(meta, id) {
    var u = R.UPGRADES.filter(function (x) { return x.id === id; })[0];
    if (!u) return { ok: false, reason: 'Inconnu.' };
    var lvl = upg(meta, id), cost = u.costs[lvl];
    if (cost === undefined) return { ok: false, reason: 'Niveau maximum.' };
    if (meta.shards < cost) return { ok: false, reason: 'Pas assez d’éclats.' };
    meta.shards -= cost;
    meta.upgrades[id] = lvl + 1;
    checkUnlocks(null, meta);
    return { ok: true };
  }

  var ACT_ROMAN = ['', 'I', 'II', 'III', 'Épilogue'];
  function summary(meta) {
    var n = discoveredCount(meta);
    var s = 'Jour ' + meta.days + ' · ' + n + ' pièce' + (n > 1 ? 's' : '');
    var a = actOf(meta);
    s += a >= 4 ? ' · Épilogue' : ' · Acte ' + ACT_ROMAN[a];
    if (a === 1) s += ' · ' + cluesKnown(meta) + '/4 indices';
    if (meta.endings && meta.endings.vraie) s += ' · ✦';
    if (meta.ngp) s += ' · NG+' + meta.ngp;
    return s;
  }

  /* Nettoyage d'une sauvegarde chargée (champs manquants) */
  function migrateMeta(m) {
    var base = createMeta(m && m.seed !== undefined ? m.seed : undefined);
    if (!m || m.v !== 1) return base;
    if (m.act === undefined) m.act = (m.stats && m.stats.wins > 0) ? 2 : 1;
    Object.keys(base).forEach(function (k) { if (m[k] === undefined) m[k] = base[k]; });
    Object.keys(base.stats).forEach(function (k) { if (m.stats[k] === undefined) m.stats[k] = base.stats[k]; });
    Object.keys(base.settings).forEach(function (k) { if (m.settings[k] === undefined) m.settings[k] = base.settings[k]; });
    return m;
  }
  function validState(st) {
    var ok = !!(st && st.v === 1 && st.grid && st.grid.length === W * H && st.pos && st.res && get(st, st.pos.x, st.pos.y));
    if (ok) {
      // anciennes journées : champs ajoutés depuis
      if (!st.lvl) st.lvl = 'manoir';
      if (!st.levels) st.levels = {};
      if (!st.mode) st.mode = 'normal';
      if (st.pity === undefined) st.pity = 0;
      if (!st.flags) st.flags = {};
      if (st.flags.lanterns === undefined) st.flags.lanterns = 0;
      var s = st.stats, d = { cats: {}, x4: 0, syn: 0, hints: 0, keysUsed: 0, secrets: [], lore: [], fragments: 0, levels: {}, seuilSteps: -1 };
      Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = d[k]; });
    }
    return ok;
  }

  return {
    W: W, H: H, START: START, GOAL: GOAL, DX: DX, DY: DY, DIR_NAMES: DIR_NAMES, CLUE_DEPTH: CLUE_DEPTH, RENO_MAX: RENO_MAX, PORTRAITS: PORTRAITS,
    opp: opp, inGrid: inGrid, depthOf: depthOf, rotDoors: rotDoors, room: room, fits: fits, lvlOf: lvlOf, modeOf: modeOf, entryPos: entryPos,
    createMeta: createMeta, migrateMeta: migrateMeta, validState: validState, newDay: newDay, dailyKey: dailyKey, dailySeed: dailySeed,
    get: get, here: here, doorKind: doorKind, exits: exits, enterCost: enterCost,
    pathTo: pathTo, moveTo: moveTo, frontier: frontier,
    openDoor: openDoor, unlockDoor: unlockDoor, canSearchWalls: canSearchWalls, searchWalls: searchWalls, SECRET_COST: SECRET_COST, forceDoor: forceDoor, forceCost: forceCost, cancelDraft: cancelDraft, currentDraft: currentDraft,
    reroll: reroll, chooseDraft: chooseDraft, optionValid: optionValid, draftSize: draftSize, synPreview: synPreview,
    roomActions: roomActions, dig: dig, breakChest: breakChest, shopOffers: shopOffers, buy: buy, wish: wish, trade: trade,
    lightLantern: lightLantern, travel: travel, travelTarget: travelTarget,
    bankDeposit: bankDeposit, bankWithdraw: bankWithdraw, useItem: useItem, sleepHere: sleepHere,
    puzzleHere: puzzleHere, lockGuess: lockGuess, lockHint: lockHint, pullLever: pullLever, pressTile: pressTile,
    riddleRemove: riddleRemove, answerRiddle: answerRiddle, answerSequence: answerSequence, answerCipher: answerCipher,
    answerTruth: answerTruth, truthText: truthText, truthSolutions: truthSolutions, caesar: caesar, playMelody: playMelody,
    puzzleHint: puzzleHint, hintAvailable: hintAvailable, hintPrice: hintPrice,
    sealTry: sealTry, arrive: arrive, layFragments: layFragments, lightBeacon: lightBeacon,
    endingChoices: endingChoices, chooseEnding: chooseEnding, startNGPlus: startNGPlus, trueEligible: trueEligible,
    isExhausted: isExhausted, endDay: endDay, buyUpgrade: buyUpgrade, upg: upg, score: score,
    renoLevel: renoLevel, renovatable: renovatable, renoCost: renoCost, renoGoldCost: renoGoldCost, renovate: renovate, placeGains: placeGains,
    summary: summary, discoveredCount: discoveredCount, cluesKnown: cluesKnown, checkUnlocks: checkUnlocks, checkSecrets: checkSecrets,
    docsCount: docsCount, docsTotal: docsTotal, actOf: actOf
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PortesLogic;
