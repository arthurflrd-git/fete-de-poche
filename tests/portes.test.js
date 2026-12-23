#!/usr/bin/env node
/* Tests de « Mille Portes » sans navigateur.
 *   node tests/portes.test.js            → 40 graines × 12 jours
 *   node tests/portes.test.js 200 20     → 200 graines × 20 jours
 * Charge rooms.js + logic.js dans un contexte vm, joue des journées complètes avec un robot
 * (hasard reproductible) et vérifie : aucune exception, connectivité des portes cohérente,
 * tirages toujours valides (ou débarras de secours), sauvegardes JSON fidèles, fin des journées.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = path.join(__dirname, '..', 'site', 'portes', 'js');

const ctx = { console, Math, JSON };
ctx.globalThis = ctx;
vm.createContext(ctx);
['rooms.js', 'logic.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f }));
const R = vm.runInContext('PortesRooms', ctx);
const L = vm.runInContext('PortesLogic', ctx);

const SEEDS = +process.argv[2] || 40, DAYS = +process.argv[3] || 12;

/* ---- catalogue ---- */
const draftable = R.ROOMS.filter((r) => r.cat !== 'fixe');
assert(draftable.length >= 45, 'au moins 45 pièces jouables (' + draftable.length + ')');
const ids = new Set();
R.ROOMS.forEach((r) => {
  assert(!ids.has(r.id), 'id en double ' + r.id); ids.add(r.id);
  assert(R.SHAPES[r.shape], 'forme inconnue ' + r.id);
  assert(R.CATS[r.cat], 'catégorie inconnue ' + r.id);
  assert(r.name && r.desc && r.glyph, 'champs manquants ' + r.id);
  if (r.shop) assert(R.SHOPS[r.shop], 'boutique inconnue ' + r.id);
  if (r.unlock) assert(R.UNLOCKS[r.unlock], 'déverrouillage inconnu ' + r.id);
});
R.RIDDLES.forEach((q) => assert(q.a.length === 4));

/* ---- PRNG du robot (indépendant du jeu) ---- */
function botRng(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---- invariants ---- */
function checkState(st) {
  assert.strictEqual(st.grid.length, L.W * L.H);
  const me = L.get(st, st.pos.x, st.pos.y);
  assert(me, 'le joueur est dans une pièce posée');
  ['steps', 'keys', 'gems', 'gold', 'dice'].forEach((k) => assert(Number.isInteger(st.res[k]) && st.res[k] >= 0, 'ressource ' + k + ' = ' + st.res[k]));
  Object.keys(st.pool).forEach((k) => assert(st.pool[k] >= 0, 'réserve négative ' + k));
  for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
    const c = L.get(st, x, y);
    if (!c) continue;
    assert(L.room(c.id), 'pièce inconnue ' + c.id);
    assert.deepStrictEqual(Array.from(c.doors), Array.from(L.rotDoors(L.room(c.id).shape, c.rot)), 'portes = forme tournée');
    if (c.id !== 'hall' && c.id !== 'seuil') assert(L.fits(L.room(c.id), x, y), 'contrainte de placement ' + c.id);
    for (let d = 0; d < 4; d++) {
      const k = L.doorKind(st, x, y, d);
      const nx = x + L.DX[d], ny = y + L.DY[d];
      const n = L.inGrid(nx, ny) ? L.get(st, nx, ny) : null;
      if (!c.doors[d]) assert.strictEqual(k, 'wall');
      else if (c.id === 'seuil' && d === 0) assert.strictEqual(k, 'seal');
      else if (!L.inGrid(nx, ny)) assert.strictEqual(k, 'wall');
      else if (n) {
        assert.strictEqual(k, n.doors[L.opp(d)] ? 'open' : 'wall');
        // symétrie
        assert.strictEqual(k === 'open', L.doorKind(st, nx, ny, L.opp(d)) === 'open', 'passage symétrique');
      } else assert(k === 'unexplored' || k === 'locked');
    }
  }
  // le hall et la position sont reliés par des passages ouverts
  const p = L.pathTo(st, L.START.x, L.START.y);
  assert(p || (st.pos.x === L.START.x && st.pos.y === L.START.y), 'chemin vers le hall');
}
function checkDraft(st, opts) {
  assert(opts && opts.length >= 1 && opts.length <= 5, 'tirage de 1 à 5 cartes');
  const dr = st.draft, entry = L.opp(dr.d);
  opts.forEach((o) => {
    assert(L.optionValid(st, dr.tx, dr.ty, entry, o), 'option valide ' + o.id + ' rot ' + o.rot);
  });
  assert(opts.some((o) => L.room(o.id).cost <= st.res.gems), 'au moins un choix abordable');
  assert.strictEqual(new Set(opts.map((o) => o.id)).size, opts.length, 'pas de doublon dans un tirage');
}
function roundTrip(obj) {
  const s = JSON.stringify(obj), back = JSON.parse(s);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(back)), JSON.parse(s));
  return back;
}

/* ---- robot ---- */
const totals = { days: 0, placed: 0, wins: 0, puzzles: 0, clues: 0, seuil: 0, fallbacks: 0, actions: 0, maxDepth: 0, reasons: {} };

function playPuzzle(st, meta, rnd) {
  const p = L.puzzleHere(st);
  if (!p) return;
  if (p.type === 'lock') {
    const cands = [];
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) cands.push([a, b, c]);
    let pool = cands, guard = 0;
    while (L.puzzleHere(st) && guard++ < 10) {
      const g = pool[Math.floor(rnd() * pool.length)];
      const r = L.lockGuess(st, meta, g);
      assert(r.ok);
      if (r.feedback) {
        pool = pool.filter((c) => {
          let ok = 0, near = 0; const cu = [0, 0, 0], gu = [0, 0, 0];
          for (let i = 0; i < 3; i++) if (g[i] === c[i]) { ok++; cu[i] = gu[i] = 1; }
          for (let i = 0; i < 3; i++) { if (gu[i]) continue; for (let j = 0; j < 3; j++) if (!cu[j] && g[i] === c[j]) { near++; cu[j] = 1; break; } }
          return ok === r.feedback.ok && near === r.feedback.near;
        });
        assert(pool.length > 0, 'le code reste déductible');
      }
    }
  } else if (p.type === 'levers') {
    let guard = 0;
    // stratégie « chasse aux lumières » + essais au hasard
    while (L.puzzleHere(st) && guard++ < 200) {
      const l = L.puzzleHere(st).levers;
      let i = l.findIndex((v) => !v);
      if (guard > 20) i = Math.floor(rnd() * 6); else i = Math.min(5, i + 1);
      assert(L.pullLever(st, meta, i).ok);
    }
  } else if (p.type === 'riddle') {
    if (st.items.loupe) L.riddleRemove(st);
    const k = rnd() < 0.7 ? p.opts.indexOf(0) : Math.floor(rnd() * 4);
    assert(L.answerRiddle(st, meta, k).ok);
  } else if (p.type === 'melody') {
    const seq = rnd() < 0.8 ? p.seq.slice() : [0, 0, 0, 0, 0];
    assert(L.playMelody(st, meta, seq).ok);
    if (L.puzzleHere(st)) assert(L.playMelody(st, meta, p.seq.slice()).ok);
  }
}

function playRoom(st, meta, rnd) {
  const c = L.here(st);
  if (c.visitedByBot) return;
  c.visitedByBot = true;
  L.roomActions(st).forEach((a) => {
    if (!a.ok) return;
    if (a.id === 'dig') assert(L.dig(st).ok);
    if (a.id === 'chest') assert(L.breakChest(st).ok);
    if (a.id === 'wish') assert(L.wish(st).ok);
    if (a.id === 'bank') { if (rnd() < 0.5) L.bankDeposit(st, meta); else L.bankWithdraw(st, meta); }
    if (a.id === 'puzzle') playPuzzle(st, meta, rnd);
    if (a.id === 'shop') {
      const offers = L.shopOffers(st);
      offers.forEach((o, i) => { if (L.shopOffers(st)[i].ok && rnd() < 0.6) assert(L.buy(st, i).ok); });
    }
    if (a.id === 'seal') {
      // le robot connaît les indices révélés, devine le reste
      const guess = meta.code.map((v, i) => (meta.clues[i] || rnd() < 0.5 ? v : Math.floor(rnd() * 6)));
      const r = L.sealTry(st, meta, guess);
      assert(r.ok);
    }
  });
}

function playDay(st, meta, rnd) {
  let guard = 0, saves = 0;
  while (!st.over) {
    assert(guard++ < 3000, 'la journée doit se terminer');
    totals.actions++;
    checkState(st);
    // sauvegarde/rechargement fréquents
    if (rnd() < 0.15) { st = roundTrip(st); meta = Object.assign(meta, roundTrip(meta)); saves++; }
    if (L.isExhausted(st)) {
      if (st.items.sablier) { assert(L.useItem(st, 'sablier').ok); continue; }
      L.endDay(st, meta, 'fatigue'); break;
    }
    playRoom(st, meta, rnd);
    if (st.over) break;
    if (L.here(st).id === 'lit_clos' && rnd() < 0.3) { assert(L.sleepHere(st, meta).ok); break; }
    const fr = L.frontier(st).filter((f) => f.kind === 'unexplored' || st.res.keys > 0 || st.items.passe);
    // préférer monter
    fr.sort((a, b) => (a.ty - b.ty) + (rnd() - 0.5) * 3);
    const target = fr.find((f) => f.cost + 1 <= st.res.steps);
    if (!target) {
      // rien à explorer : aller au Seuil s'il est posé, sinon dormir
      const g = L.get(st, L.GOAL.x, L.GOAL.y);
      if (g && !(st.pos.x === L.GOAL.x && st.pos.y === L.GOAL.y)) { const m = L.moveTo(st, meta, L.GOAL.x, L.GOAL.y); if (m.ok) continue; }
      L.endDay(st, meta, 'bloqué'); break;
    }
    const m = L.moveTo(st, meta, target.x, target.y);
    assert(m.ok, 'déplacement : ' + m.reason);
    if (target.kind === 'locked') {
      const u = L.unlockDoor(st, meta, target.d, !st.res.keys);
      assert(u.ok, 'déverrouillage : ' + u.reason);
    }
    const r = L.openDoor(st, meta, target.d);
    if (r.type === 'tired') continue;
    if (r.type === 'placed') continue;
    assert.strictEqual(r.type, 'draft', 'porte inexplorée → tirage (' + r.type + ')');
    checkDraft(st, r.options);
    if (r.options.some((o) => o.id === 'debarras')) totals.fallbacks++;
    // annuler parfois puis rouvrir : même tirage
    if (rnd() < 0.1) {
      const before = JSON.stringify(r.options);
      L.cancelDraft(st);
      const again = L.openDoor(st, meta, target.d);
      assert.strictEqual(again.type, 'draft');
      assert.strictEqual(JSON.stringify(again.options), before, 'tirage mémorisé');
    }
    if (st.res.dice && rnd() < 0.2) { const rr = L.reroll(st, meta); assert(rr.ok); checkDraft(st, rr.options); }
    if (rnd() < 0.1) st = roundTrip(st); // sauvegarde en plein tirage
    const opts = L.currentDraft(st);
    const afford = opts.map((o, i) => i).filter((i) => L.room(opts[i].id).cost <= st.res.gems);
    // robot « humain » : préfère souvent les pièces à plusieurs portes
    const doors = (i) => R.SHAPES[L.room(opts[i].id).shape].reduce((a, b) => a + b, 0);
    afford.sort((a, b) => doors(b) - doors(a));
    const pickI = rnd() < 0.6 ? afford[0] : afford[Math.floor(rnd() * afford.length)];
    const ch = L.chooseDraft(st, meta, pickI);
    assert(ch.ok, 'choix : ' + ch.reason);
  }
  checkState(st);
  assert(st.recap, 'récapitulatif présent');
  return { st, meta, saves };
}

let t0 = Date.now();
for (let s = 1; s <= SEEDS; s++) {
  const rnd = botRng(s * 977);
  let meta = L.createMeta(s * 131);
  for (let d = 0; d < DAYS; d++) {
    let st = L.newDay(meta, s * 10007 + d * 31);
    checkState(st);
    const res = playDay(st, meta, rnd);
    st = res.st; meta = res.meta;
    const rc = st.recap;
    totals.days++; totals.placed += rc.placed; totals.puzzles += rc.puzzles; totals.clues += rc.clues.length;
    totals.reasons[rc.reason] = (totals.reasons[rc.reason] || 0) + 1;
    if (rc.won) totals.wins++;
    if (rc.seuil) totals.seuil++;
    totals.maxDepth = Math.max(totals.maxDepth, rc.maxDepth);
    assert(rc.shards >= 1);
    // la méta survit au JSON, le résumé Hub est une chaîne
    meta = roundTrip(meta);
    assert.strictEqual(typeof L.summary(meta), 'string');
    // dépenser les éclats
    ['plume', 'pas', 'cles', 'tresor', 'gemmes', 'des', 'or', 'pelle'].forEach((u) => L.buyUpgrade(meta, u));
  }
  assert.strictEqual(meta.days, DAYS);
  const m2 = L.migrateMeta(JSON.parse(JSON.stringify(meta)));
  assert.strictEqual(m2.days, DAYS);
}
// illustrations : chaque pièce produit une tuile SVG valide, quelles que soient ses portes
{
  const actx = { console, Math, JSON }; actx.globalThis = actx; vm.createContext(actx);
  ['rooms.js', 'art.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), actx, { filename: f }));
  const A = vm.runInContext('PortesArt', actx);
  const KINDS = ['open', 'unexplored', 'locked', 'wall', 'seal', 'entry', 'plain'];
  R.ROOMS.forEach((r) => {
    for (let rot = 0; rot < 4; rot++) {
      const doors = L.rotDoors(r.shape, rot);
      const s = A.tile(r.id, doors, doors.map((d, i) => KINDS[(i + rot) % KINDS.length]), { here: rot === 1 });
      assert(/^<svg[\s\S]*<\/svg>$/.test(s), 'tuile SVG ' + r.id);
      assert(!/NaN|undefined|null/.test(s), 'tuile sans valeur invalide ' + r.id);
    }
    assert(!/NaN|undefined/.test(A.tile(r.id, L.rotDoors(r.shape, 0), null)), 'vignette du carnet ' + r.id);
  });
  ['steps', 'keys', 'gems', 'gold', 'dice', 'shards'].forEach((k) => assert(A.res(k).length > 80, 'icône ' + k));
  assert(/mp-light/.test(A.defs()) && /<svg/.test(A.token()) && /<svg/.test(A.facade()));
}
// migration d'une méta vide / corrompue
assert.strictEqual(L.migrateMeta(null).v, 1);
assert.strictEqual(L.validState({}), false);

console.log('Mille Portes — OK');
console.log('  ' + totals.days + ' journées, ' + totals.actions + ' actions, ' + totals.placed + ' pièces posées (moy. ' + (totals.placed / totals.days).toFixed(1) + '/jour)');
console.log('  étage max ' + totals.maxDepth + ', Seuil atteint ' + totals.seuil + ' fois, victoires ' + totals.wins + ', énigmes ' + totals.puzzles + ', indices ' + totals.clues + ', débarras de secours ' + totals.fallbacks);
console.log('  fins : ' + JSON.stringify(totals.reasons) + ' — ' + (Date.now() - t0) + ' ms');
