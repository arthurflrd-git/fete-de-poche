/* Mille Portes — règles pures (aucun accès au DOM, chargeable dans Node via vm).
 * Grille 5 × 9, y = 0 en haut. Le Hall est en (2,8), le Seuil en (2,0).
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
  var LOOT_ITEMS = ['pelle', 'lampe', 'boussole', 'passe', 'marteau', 'loupe', 'bottes', 'sablier'];
  var RES_NAMES = { steps: 'pas', keys: 'clé', gems: 'gemme', gold: 'or', dice: 'dé' };

  function opp(d) { return (d + 2) % 4; }
  function inGrid(x, y) { return x >= 0 && x < W && y >= 0 && y < H; }
  function idx(x, y) { return y * W + x; }
  function depthOf(y) { return H - 1 - y; }
  function dkey(x, y, d) { return x + ',' + y + ',' + d; }
  function room(id) { return R.BY_ID[id]; }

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

  /* ---------- méta-progression ---------- */
  function createMeta(seed) {
    seed = (seed === undefined ? Math.floor(Math.random() * 4294967296) : seed) | 0;
    return {
      v: 1, seed: seed, days: 0, cycle: 1, code: genCode(seed, 1),
      clues: [false, false, false, false], clueLog: [], notes: 0,
      discovered: {}, unlocked: {}, upgrades: {}, shards: 0, totalShards: 0, bank: 0,
      riddlesSolved: {}, flags: {}, history: [],
      stats: { bestDepth: 0, puzzles: 0, placed: 0, wins: 0, daysDone: 0, keysUsed: 0 },
      settings: { sound: true, ambient: false, reduced: false }
    };
  }
  function upg(meta, id) { return (meta.upgrades && meta.upgrades[id]) || 0; }
  function discoveredCount(meta) {
    return Object.keys(meta.discovered).filter(function (k) { return room(k) && room(k).cat !== 'fixe'; }).length;
  }
  function cluesKnown(meta) { return meta.clues.filter(Boolean).length; }

  /* ---------- journée ---------- */
  function newDay(meta, seed) {
    meta.days++;
    if (seed === undefined) seed = (meta.seed + Math.imul(meta.days, 7919)) | 0;
    var st = {
      v: 1, day: meta.days, cycle: meta.cycle, rng: seed | 0,
      grid: new Array(W * H).fill(null), pos: { x: START.x, y: START.y },
      res: {
        steps: 50 + 5 * upg(meta, 'pas'), keys: upg(meta, 'cles'), gems: 2 + upg(meta, 'gemmes'),
        gold: 3 * upg(meta, 'or'), dice: 1 + upg(meta, 'des')
      },
      items: {}, pool: {}, locks: {}, drafts: {}, draft: null, log: [],
      stats: { placed: 0, moves: 0, puzzles: 0, maxDepth: 0, newRooms: [], clues: [], notes: [], unlocks: [], seuil: false, startSteps: 0 },
      over: false, won: false, recap: null, flags: {}
    };
    st.stats.startSteps = st.res.steps;
    if (upg(meta, 'pelle')) st.items.pelle = 1;
    R.ROOMS.forEach(function (r) {
      if (r.copies > 0 && (!r.unlock || meta.unlocked[r.unlock])) st.pool[r.id] = r.copies;
    });
    placeCell(st, START.x, START.y, 'hall', 0);
    get(st, START.x, START.y).visited = true;
    meta.discovered.hall = meta.discovered.hall || st.day;
    log(st, 'Jour ' + st.day + ' : vous vous réveillez dans le Hall des Pas Perdus.');
    return st;
  }

  function get(st, x, y) { return inGrid(x, y) ? st.grid[idx(x, y)] : null; }
  function here(st) { return get(st, st.pos.x, st.pos.y); }
  function log(st, text) { st.log.push(text); if (st.log.length > 40) st.log.shift(); }

  function lockProb(ty) {
    var d = depthOf(ty);
    if (d <= 1) return 0;
    if (d <= 3) return 0.08;
    if (d <= 5) return 0.2;
    return 0.35;
  }

  function placeCell(st, x, y, id, rot) {
    var r = room(id);
    var cell = { id: id, rot: rot, doors: rotDoors(r.shape, rot), visited: false, done: {}, puzzle: null, shop: null };
    st.grid[idx(x, y)] = cell;
    for (var d = 0; d < 4; d++) {
      if (!cell.doors[d]) continue;
      var nx = x + DX[d], ny = y + DY[d];
      if (!inGrid(nx, ny) || get(st, nx, ny)) continue;
      var k = dkey(x, y, d);
      if (st.locks[k] !== undefined) continue;
      var p = (nx === GOAL.x && ny === GOAL.y) ? 1 : lockProb(ny);
      if (p > 0 && rand(st) < p) st.locks[k] = true;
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

  /* Dijkstra sur les pièces explorées */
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

  /* ---------- tirage ---------- */
  function fits(r, tx, ty) {
    if (tx === GOAL.x && ty === GOAL.y) return false;
    if (tx === START.x && ty === START.y) return false;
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
        else { exit = true; if (ny < ty) score -= 0.5; }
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
        if (inGrid(nx, ny) && !get(st, nx, ny) && !(nx === START.x && ny === START.y)) return true;
      }
    }
    return false;
  }
  function draftSize(st, meta) {
    var n = 3 + (st.items.boussole ? 1 : 0) + upg(meta, 'plume');
    st.grid.forEach(function (c) { if (c && room(c.id).passive && room(c.id).passive.draft) n += room(c.id).passive.draft; });
    return Math.min(n, 5);
  }
  function rarityBoost(st) {
    var b = 0;
    st.grid.forEach(function (c) { if (c && room(c.id).passive && room(c.id).passive.rarity) b += room(c.id).passive.rarity; });
    return b;
  }
  function optionValid(st, tx, ty, entry, opt) {
    var r = room(opt.id);
    if (!r) return false;
    if (!r.infinite && !(st.pool[opt.id] > 0)) return false;
    if (!fits(r, tx, ty)) return false;
    return !!rotDoors(r.shape, opt.rot)[entry];
  }
  function rollDraft(st, meta, x, y, d) {
    var tx = x + DX[d], ty = y + DY[d], entry = opp(d);
    var n = draftSize(st, meta), boost = rarityBoost(st);
    var cands = Object.keys(st.pool).filter(function (id) {
      return st.pool[id] > 0 && fits(room(id), tx, ty);
    });
    // dernière porte ouverte du manoir : le manoir ne vous enferme pas (que des pièces qui continuent)
    var canOpen = st.res.keys + (st.items.passe || 0);
    var others = frontier(st).filter(function (f) {
      return !(f.tx === tx && f.ty === ty) && (f.kind === 'unexplored' || canOpen > 0);
    });
    var lastDoor = !others.length;
    if (lastDoor) {
      var cont0 = cands.filter(function (id) { return hasExit(st, room(id), tx, ty, entry); });
      if (cont0.length) cands = cont0;
    }
    var weights = cands.map(function (id) {
      var rr = room(id).rarity;
      return RARITY_W[rr] * (rr >= 2 ? 1 + 0.6 * boost * (rr - 1) : 1);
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
    if (tx === GOAL.x && ty === GOAL.y) {
      st.res.steps -= 1;
      var ev = placeAndEnter(st, meta, tx, ty, 'seuil', 0);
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
    else if (st.res.keys > 0) { st.res.keys--; meta.stats.keysUsed++; }
    else return { ok: false, reason: 'Il vous faut une clé.' };
    delete st.locks[dkey(x, y, d)];
    log(st, 'Vous déverrouillez la porte ' + DIR_NAMES[d] + '.');
    return { ok: true };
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
    var before = st.res[what];
    st.res[what] = Math.max(0, before + amount);
    var real = st.res[what] - before;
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

  function placeAndEnter(st, meta, tx, ty, id, rot) {
    var ev = [], r = room(id);
    var cell = placeCell(st, tx, ty, id, rot);
    cell.visited = true;
    st.pos = { x: tx, y: ty };
    st.stats.placed++; st.stats.moves++;
    meta.stats.placed++;
    var dp = depthOf(ty);
    if (dp > st.stats.maxDepth) st.stats.maxDepth = dp;
    if (dp > meta.stats.bestDepth) meta.stats.bestDepth = dp;
    ev.push('Vous entrez : ' + r.name + '.');
    if (!meta.discovered[id]) {
      meta.discovered[id] = st.day;
      if (r.cat !== 'fixe') st.stats.newRooms.push(id);
      ev.push('Nouvelle pièce découverte !');
    }
    if (id === 'seuil') st.stats.seuil = true;
    giveAll(st, r.place, ev);
    if (r.special === 'note') giveNote(st, meta, ev);
    if (r.special === 'bless') {
      var b = randInt(st, 3);
      if (b === 0) gain(st, 'keys', 1, ev, 'bénédiction');
      else if (b === 1) gain(st, 'steps', 4, ev, 'bénédiction');
      else gain(st, 'gems', 1, ev, 'bénédiction');
    }
    if (r.special === 'lockAll') {
      var nLocked = 0;
      for (var d = 0; d < 4; d++) if (doorKind(st, tx, ty, d) === 'unexplored') { st.locks[dkey(tx, ty, d)] = true; nLocked++; }
      if (nLocked) ev.push('Clac ! Les autres portes se verrouillent.');
    }
    if (r.shop === 'brocante') {
      var pool = R.BROCANTE_POOL.map(function (o, i) { return i; });
      cell.shop = shuffle(st, pool).slice(0, 3);
    }
    if (r.loot && rand(st) < r.loot) rollLoot(st, ev);
    if (r.puzzle) cell.puzzle = makePuzzle(st, meta, r.puzzle);
    checkUnlocks(st, meta);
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

  /* ---------- actions de pièce ---------- */
  function roomActions(st) {
    var c = here(st), r = room(c.id), a = [];
    if (r.dig) a.push({ id: 'dig', label: 'Creuser', ok: !!st.items.pelle && !c.done.dig, why: c.done.dig ? 'Déjà creusé' : (!st.items.pelle ? 'Il faut une pelle' : '') });
    if (r.chest) a.push({ id: 'chest', label: 'Briser la caisse', ok: !!st.items.marteau && !c.done.chest, why: c.done.chest ? 'Déjà brisée' : (!st.items.marteau ? 'Il faut un marteau' : '') });
    if (r.shop) a.push({ id: 'shop', label: 'Boutique', ok: true });
    if (r.puzzle) a.push({ id: 'puzzle', label: c.puzzle.solved ? 'Énigme résolue' : (c.puzzle.failed ? 'Énigme échouée' : 'Énigme'), ok: !c.puzzle.solved && !c.puzzle.failed });
    if (r.special === 'wish') a.push({ id: 'wish', label: 'Jeter une pièce (1 or)', ok: st.res.gold >= 1 });
    if (r.special === 'bank') a.push({ id: 'bank', label: 'Coffre d’épargne', ok: true });
    if (r.special === 'sleep') a.push({ id: 'sleep', label: 'Dormir ici', ok: true });
    if (r.special === 'seal') a.push({ id: 'seal', label: 'Les quatre cadrans', ok: true });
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
    var c = here(st), r = room(c.id);
    if (!r.shop) return [];
    var list = R.SHOPS[r.shop] === 'random'
      ? (c.shop || []).map(function (i) { return R.BROCANTE_POOL[i]; })
      : R.SHOPS[r.shop];
    return list.map(function (o, i) {
      var owned = o.item && !R.ITEMS[o.item].stack && st.items[o.item];
      var sold = r.shop === 'brocante' && c.done['b' + i];
      return { label: o.label, price: o.price, item: o.item, give: o.give, ok: !owned && !sold && st.res.gold >= o.price, owned: !!owned, sold: !!sold };
    });
  }
  function buy(st, i) {
    var offers = shopOffers(st), o = offers[i], ev = [];
    if (!o || !o.ok) return { ok: false, reason: o && o.owned ? 'Vous l’avez déjà.' : 'Pas assez d’or.' };
    st.res.gold -= o.price;
    if (o.item) giveItem(st, o.item, ev); else giveAll(st, o.give, ev);
    if (room(here(st).id).shop === 'brocante') here(st).done['b' + i] = true;
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }
  function wish(st) {
    var ev = [];
    if (room(here(st).id).special !== 'wish' || st.res.gold < 1) return { ok: false, reason: 'Il vous faut une pièce.' };
    st.res.gold--;
    var v = rand(st);
    if (v < 0.4) ev.push('Plouf. Les carpes vous regardent, indifférentes.');
    else if (v < 0.65) gain(st, 'gems', 1, ev, 'vœu');
    else if (v < 0.85) gain(st, 'steps', 3, ev, 'vœu');
    else if (v < 0.95) gain(st, 'keys', 1, ev, 'vœu');
    else gain(st, 'gold', 6, ev, 'vœu');
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, events: ev };
  }
  function bankDeposit(st, meta) {
    if (room(here(st).id).special !== 'bank') return { ok: false, reason: 'Pas de coffre ici.' };
    var g = st.res.gold; if (!g) return { ok: false, reason: 'Vous n’avez pas d’or.' };
    meta.bank += g; st.res.gold = 0;
    log(st, 'Vous déposez ' + g + ' or dans le coffre.');
    return { ok: true, events: ['Déposé : ' + g + ' or (coffre : ' + meta.bank + ')'] };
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
    return { ok: true, recap: endDay(st, meta, 'sommeil', 3) };
  }

  /* ---------- énigmes ---------- */
  function makePuzzle(st, meta, type) {
    var p = { type: type, solved: false, failed: false };
    if (type === 'lock') {
      p.code = [1 + randInt(st, 6), 1 + randInt(st, 6), 1 + randInt(st, 6)];
      p.guesses = []; p.max = 6;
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
      p.tries = 2;
    }
    return p;
  }
  function toggleLevers(l, i) { for (var j = i - 1; j <= i + 1; j++) if (j >= 0 && j < l.length) l[j] = !l[j]; }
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
    toggleLevers(p.levers, i); p.moves++;
    if (p.levers.every(Boolean)) return solve(st, meta, p);
    return { ok: true, solved: false };
  }
  function riddleRemove(st) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'riddle' || !st.items.loupe || p.removed.length) return { ok: false };
    var wrong = [0, 1, 2, 3].filter(function (k) { return p.opts[k] !== 0; });
    p.removed = shuffle(st, wrong).slice(0, 2);
    return { ok: true, removed: p.removed };
  }
  function answerRiddle(st, meta, k) {
    var p = puzzleHere(st);
    if (!p || p.type !== 'riddle') return { ok: false, reason: 'Pas d’énigme ici.' };
    if (p.opts[k] === 0) { meta.riddlesSolved[p.ri] = true; return solve(st, meta, p); }
    p.failed = true;
    var ev = ['Mauvaise réponse… L’automate se fige.']; gain(st, 'steps', -2, ev, 'déception');
    ev.forEach(function (e) { log(st, e); });
    return { ok: true, solved: false, failed: true, events: ev };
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
  function solve(st, meta, p) {
    var ev = ['Énigme résolue !'];
    p.solved = true;
    st.stats.puzzles++; meta.stats.puzzles++;
    if (p.type === 'lock') { giveAll(st, { gems: 2, gold: 3 }, ev, 'coffre'); meta.flags.lockSolved = true; }
    if (p.type === 'levers') { giveAll(st, { keys: 1, gems: 1 }, ev, 'mécanisme'); meta.flags.leversSolved = true; }
    if (p.type === 'riddle') giveAll(st, { gems: 1, steps: 3 }, ev, 'récompense');
    if (p.type === 'melody') giveAll(st, { steps: 4, gems: 1 }, ev, 'récompense');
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
    checkUnlocks(st, meta);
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

  /* ---------- le Seuil ---------- */
  function sealTry(st, meta, arr) {
    if (here(st).id !== 'seuil' || st.over) return { ok: false, reason: 'Le Seuil est ailleurs.' };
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

  function endDay(st, meta, reason, bonus) {
    if (st.over) return st.recap;
    st.draft = null;
    meta.stats.daysDone++;
    checkUnlocks(st, meta);
    var s = st.stats;
    var shards = Math.max(1, Math.floor(s.placed / 3) + s.maxDepth + 2 * s.puzzles + (s.seuil ? 3 : 0) + (st.won ? 15 : 0) + (bonus || 0));
    meta.shards += shards; meta.totalShards += shards;
    st.over = true;
    st.recap = {
      day: st.day, reason: reason, placed: s.placed, maxDepth: s.maxDepth, puzzles: s.puzzles, moves: s.moves,
      newRooms: s.newRooms.slice(), clues: s.clues.slice(), notes: s.notes.slice(), unlocks: s.unlocks.slice(),
      items: Object.keys(st.items), gold: st.res.gold, shards: shards, won: st.won, seuil: s.seuil, cycle: st.cycle
    };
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

  function summary(meta) {
    var n = discoveredCount(meta); var s = 'Jour ' + meta.days + ' · ' + n + (n > 1 ? ' pièces découvertes' : ' pièce découverte') + ' · ' + cluesKnown(meta) + '/4 indices';
    if (meta.stats.wins) s += ' · Chambre Zéro ×' + meta.stats.wins;
    return s;
  }

  /* Nettoyage d'une sauvegarde chargée (champs manquants) */
  function migrateMeta(m) {
    var base = createMeta(m && m.seed !== undefined ? m.seed : undefined);
    if (!m || m.v !== 1) return base;
    Object.keys(base).forEach(function (k) { if (m[k] === undefined) m[k] = base[k]; });
    Object.keys(base.stats).forEach(function (k) { if (m.stats[k] === undefined) m.stats[k] = base.stats[k]; });
    Object.keys(base.settings).forEach(function (k) { if (m.settings[k] === undefined) m.settings[k] = base.settings[k]; });
    return m;
  }
  function validState(st) {
    return !!(st && st.v === 1 && st.grid && st.grid.length === W * H && st.pos && st.res && get(st, st.pos.x, st.pos.y));
  }

  return {
    W: W, H: H, START: START, GOAL: GOAL, DX: DX, DY: DY, DIR_NAMES: DIR_NAMES, CLUE_DEPTH: CLUE_DEPTH,
    opp: opp, inGrid: inGrid, depthOf: depthOf, rotDoors: rotDoors, room: room, fits: fits,
    createMeta: createMeta, migrateMeta: migrateMeta, validState: validState, newDay: newDay,
    get: get, here: here, doorKind: doorKind, exits: exits, enterCost: enterCost,
    pathTo: pathTo, moveTo: moveTo, frontier: frontier,
    openDoor: openDoor, unlockDoor: unlockDoor, cancelDraft: cancelDraft, currentDraft: currentDraft,
    reroll: reroll, chooseDraft: chooseDraft, optionValid: optionValid, draftSize: draftSize,
    roomActions: roomActions, dig: dig, breakChest: breakChest, shopOffers: shopOffers, buy: buy, wish: wish,
    bankDeposit: bankDeposit, bankWithdraw: bankWithdraw, useItem: useItem, sleepHere: sleepHere,
    puzzleHere: puzzleHere, lockGuess: lockGuess, lockHint: lockHint, pullLever: pullLever,
    riddleRemove: riddleRemove, answerRiddle: answerRiddle, playMelody: playMelody,
    sealTry: sealTry, isExhausted: isExhausted, endDay: endDay, buyUpgrade: buyUpgrade, upg: upg,
    summary: summary, discoveredCount: discoveredCount, cluesKnown: cluesKnown, checkUnlocks: checkUnlocks
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PortesLogic;
