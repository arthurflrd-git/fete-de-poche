#!/usr/bin/env node
/* Tests de « Mille Portes » sans navigateur.
 *   node tests/portes.test.js            → 40 graines × 12 jours (+ modes, niveaux, fins)
 *   node tests/portes.test.js 200 20     → 200 graines × 20 jours
 * Charge rooms.js + logic.js dans un contexte vm, joue des journées complètes avec un robot
 * (hasard reproductible) et vérifie : aucune exception, connectivité des portes cohérente,
 * tirages toujours valides (ou débarras de secours), sauvegardes JSON fidèles, fin des journées,
 * niveaux (Fondations, Parc), modes, énigmes et indices, synergies, rénovations, secrets, fins.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = path.join(__dirname, '..', 'site', 'portes', 'js');

const ctx = { console, Math, JSON, Date };
ctx.globalThis = ctx;
vm.createContext(ctx);
['rooms.js', 'logic.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f }));
const R = vm.runInContext('PortesRooms', ctx);
const L = vm.runInContext('PortesLogic', ctx);

const SEEDS = +process.argv[2] || 40, DAYS = +process.argv[3] || 12;

/* ---- catalogue ---- */
const draftable = R.ROOMS.filter((r) => r.cat !== 'fixe');
assert(draftable.length >= 95, 'au moins 95 pièces jouables (' + draftable.length + ')');
const ids = new Set();
R.ROOMS.forEach((r) => {
  assert(!ids.has(r.id), 'id en double ' + r.id); ids.add(r.id);
  assert(R.SHAPES[r.shape], 'forme inconnue ' + r.id);
  assert(R.CATS[r.cat], 'catégorie inconnue ' + r.id);
  assert(r.name && r.desc && r.glyph, 'champs manquants ' + r.id);
  if (r.shop) assert(R.SHOPS[r.shop], 'boutique inconnue ' + r.id);
  if (r.unlock) assert(R.UNLOCKS[r.unlock], 'déverrouillage inconnu ' + r.id);
  if (r.act) assert(R.ACT_TEXT[r.act], 'texte d’acte ' + r.id);
  if (r.lvl) assert(R.LEVELS[r.lvl], 'niveau inconnu ' + r.id);
  if (r.syn) r.syn.with.forEach((w) => assert(/^cat:/.test(w) ? R.CATS[w.slice(4)] : R.BY_ID[w], 'synergie inconnue ' + r.id + ' → ' + w));
});
Object.keys(R.LEVELS).forEach((k) => {
  const lv = R.LEVELS[k];
  assert(R.BY_ID[lv.goal] && R.BY_ID[lv.goal].cat === 'fixe', 'objectif du niveau ' + k);
  if (lv.entry) assert(R.BY_ID[lv.entry] && R.BY_ID[lv.entry].shape === 'X', 'entrée du niveau ' + k);
  const n = draftable.filter((r) => (r.lvl || 'manoir') === k).length;
  assert(n >= 15, 'niveau ' + k + ' : au moins 15 pièces (' + n + ')');
});
const newRooms = draftable.length - 65;
assert(newRooms >= 30, 'au moins 30 nouvelles pièces (' + newRooms + ')');
R.RIDDLES.forEach((q) => assert(q.a.length === 4));
R.SEQUENCES.forEach((q) => { assert(q.a.length === 4 && q.why); assert.strictEqual(new Set(q.a).size, 4, 'suite sans doublon ' + q.q); });
R.CIPHER_WORDS.forEach((g) => { assert(g.length >= 4); g.forEach((w) => assert.strictEqual(w.length, g[0].length, 'longueur ' + w)); });
assert(R.NOTES.length + R.LORE.length >= R.TRUE_ENDING_DOCS + 4, 'assez de documents pour la vraie fin');
assert(R.SECRETS.length >= 30, 'almanach');
new Set(R.SECRETS.map((s) => s.id)).size === R.SECRETS.length || assert.fail('secret en double');
Object.keys(R.ENDINGS).forEach((k) => assert(R.ENDINGS[k].text.length > 60));
Object.keys(R.MODES).forEach((k) => assert(R.MODES[k].name && R.MODES[k].desc));

/* ---- PRNG du robot (indépendant du jeu) ---- */
function botRng(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---- invariants ---- */
function checkState(st) {
  assert.strictEqual(st.grid.length, L.W * L.H);
  const me = L.get(st, st.pos.x, st.pos.y);
  assert(me, 'le joueur est dans une pièce posée');
  ['steps', 'keys', 'gems', 'gold', 'dice'].forEach((k) => assert(Number.isInteger(st.res[k]) && st.res[k] >= 0, 'ressource ' + k + ' = ' + st.res[k]));
  Object.keys(st.pool).forEach((k) => assert(st.pool[k] >= 0, 'réserve négative ' + k));
  const lv = L.lvlOf(st);
  for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
    const c = L.get(st, x, y);
    if (!c) continue;
    const r = L.room(c.id);
    assert(r, 'pièce inconnue ' + c.id);
    if (!r.infinite) assert.strictEqual(r.lvl || 'manoir', lv, 'pièce ' + c.id + ' au bon niveau');
    const shapeDoors = Array.from(L.rotDoors(r.shape, c.rot));
    (c.secret || []).forEach((d) => { assert.strictEqual(shapeDoors[d], 0, 'passage secret dans un mur'); shapeDoors[d] = 1; });
    assert.deepStrictEqual(Array.from(c.doors), shapeDoors, 'portes = forme tournée (+ passages secrets)');
    if (r.cat !== 'fixe') assert(L.fits(r, x, y), 'contrainte de placement ' + c.id);
    for (let d = 0; d < 4; d++) {
      const k = L.doorKind(st, x, y, d);
      const nx = x + L.DX[d], ny = y + L.DY[d];
      const n = L.inGrid(nx, ny) ? L.get(st, nx, ny) : null;
      if (!c.doors[d]) assert.strictEqual(k, 'wall');
      else if (c.id === 'seuil' && d === 0) assert.strictEqual(k, 'seal');
      else if (!L.inGrid(nx, ny)) assert.strictEqual(k, 'wall');
      else if (n) {
        assert.strictEqual(k, n.doors[L.opp(d)] ? 'open' : 'wall');
        assert.strictEqual(k === 'open', L.doorKind(st, nx, ny, L.opp(d)) === 'open', 'passage symétrique');
      } else assert(k === 'unexplored' || k === 'locked');
    }
  }
  // l'entrée du niveau et la position sont reliées par des passages ouverts
  const e = L.entryPos(st);
  const p = L.pathTo(st, e.x, e.y);
  assert(p || (st.pos.x === e.x && st.pos.y === e.y), 'chemin vers l’entrée du niveau ' + lv);
  // les niveaux rangés sont complets
  Object.keys(st.levels || {}).forEach((k) => {
    assert.notStrictEqual(k, lv, 'niveau actif non rangé');
    const rec = st.levels[k];
    assert(rec.grid.length === L.W * L.H && rec.pos && rec.locks, 'niveau rangé ' + k);
  });
}
function checkDraft(st, opts) {
  assert(opts && opts.length >= 1 && opts.length <= 5, 'tirage de 1 à 5 cartes');
  const max = L.modeOf(st).draftMax;
  if (max) assert(opts.length <= max + 1, 'brume : peu de cartes');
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
const totals = { days: 0, placed: 0, wins: 0, puzzles: 0, clues: 0, seuil: 0, fallbacks: 0, actions: 0, maxDepth: 0, reasons: {},
  hints: 0, syn: 0, forced: 0, secretDoors: 0, travels: 0, cave: 0, parc: 0, fragments: 0, endings: {}, secrets: 0, types: {}, lanterns: 0, reno: 0 };

function solveTiles(st, meta) {
  let guard = 0;
  while (L.puzzleHere(st) && guard++ < 12) {
    const p = L.puzzleHere(st), i = p.sol.indexOf(true);
    assert(i >= 0, 'lampes : solution connue');
    assert(L.pressTile(st, meta, i).ok);
  }
  assert(!L.puzzleHere(st), 'lampes résolues en ≤ 9 coups');
}

function playPuzzle(st, meta, rnd) {
  const p = L.puzzleHere(st);
  if (!p) return;
  totals.types[p.type] = (totals.types[p.type] || 0) + 1;
  // indices (payés ou offerts par la loupe)
  if (rnd() < 0.3 && L.hintAvailable(st) && st.res.gold >= L.hintPrice(st)) {
    const gold = st.res.gold, h = L.puzzleHint(st, meta);
    assert(h.ok, 'indice : ' + h.reason);
    assert.strictEqual(st.res.gold, gold - h.price, 'prix de l’indice');
    assert(h.hint.text, 'texte de l’indice');
    totals.hints++;
  }
  if (p.type === 'lock') {
    const cands = [];
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) cands.push([a, b, c]);
    let pool = cands.filter((c) => (p.revealed || []).every((i) => c[i] === p.code[i])), guard = 0;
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
    while (L.puzzleHere(st) && guard++ < 40) {
      // suivre les indices quand on en a, sinon chasse aux lumières
      let i;
      if (L.puzzleHere(st).hintLever >= 0 && L.puzzleHere(st).hintLever !== undefined) i = L.puzzleHere(st).hintLever;
      else if (st.res.gold >= 1 && guard > 6) { const h = L.puzzleHint(st, meta); assert(h.ok); i = h.hint.i; }
      else { const l = L.puzzleHere(st).levers; i = Math.min(5, l.findIndex((v) => !v) + 1); if (guard > 12) i = Math.floor(rnd() * 6); }
      assert(L.pullLever(st, meta, i).ok);
    }
    // au besoin, une recherche exhaustive prouve que c'est soluble
    if (L.puzzleHere(st)) {
      const l0 = L.puzzleHere(st).levers.slice();
      let found = false;
      for (let mask = 0; mask < 64 && !found; mask++) {
        const l = l0.slice();
        for (let i = 0; i < 6; i++) if (mask & (1 << i)) for (let j = i - 1; j <= i + 1; j++) if (j >= 0 && j < 6) l[j] = !l[j];
        if (l.every(Boolean)) found = true;
      }
      assert(found, 'leviers solubles');
    }
  } else if (p.type === 'tiles') {
    if (rnd() < 0.3) { assert(L.pressTile(st, meta, Math.floor(rnd() * 9)).ok); }
    if (L.puzzleHere(st)) solveTiles(st, meta);
  } else if (p.type === 'riddle') {
    if (st.items.loupe) L.riddleRemove(st);
    const k = rnd() < 0.7 ? p.opts.indexOf(0) : Math.floor(rnd() * 4);
    assert(L.answerRiddle(st, meta, k).ok);
  } else if (p.type === 'sequence') {
    p.removed.forEach((k) => assert.notStrictEqual(p.opts[k], 0, 'indice : la bonne réponse reste'));
    const k = rnd() < 0.75 ? p.opts.indexOf(0) : Math.floor(rnd() * 4);
    assert(L.answerSequence(st, meta, k).ok);
  } else if (p.type === 'cipher') {
    assert.strictEqual(L.caesar(p.word, p.shift), p.enc);
    // déchiffrable : un seul mot proposé correspond au chiffre avec un décalage constant
    const matches = p.opts.filter((w) => { const k = (p.enc.charCodeAt(0) - w.charCodeAt(0) + 26) % 26; return k > 0 && L.caesar(w, k) === p.enc; });
    assert.strictEqual(matches.length, 1, 'chiffre non ambigu ' + p.enc + ' ' + p.opts);
    const k = rnd() < 0.8 ? p.opts.indexOf(p.word) : Math.floor(rnd() * 4);
    assert(L.answerCipher(st, meta, k).ok);
  } else if (p.type === 'truth') {
    assert.deepStrictEqual(Array.from(L.truthSolutions(p.stmts, p.rule)), [p.ans], 'portraits : solution unique');
    [0, 1, 2].forEach((k) => assert(/^« La clé/.test(L.truthText(p, k))));
    const k = rnd() < 0.8 ? p.ans : Math.floor(rnd() * 3);
    assert(L.answerTruth(st, meta, k).ok);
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
  L.roomActions(st, meta).forEach((a) => {
    if (!a.ok || st.over) return;
    if (a.id === 'dig') assert(L.dig(st).ok);
    if (a.id === 'chest') assert(L.breakChest(st).ok);
    if (a.id === 'wish') assert(L.wish(st, meta).ok);
    if (a.id === 'bank') { if (rnd() < 0.5) L.bankDeposit(st, meta); else L.bankWithdraw(st, meta); }
    if (a.id === 'puzzle') playPuzzle(st, meta, rnd);
    if (a.id === 'trade' && st.res.keys < 2) assert(L.trade(st, meta).ok);
    if (a.id === 'forge') assert(L.trade(st, meta).ok);
    if (a.id === 'lantern') { assert(L.lightLantern(st, meta).ok); totals.lanterns++; }
    if (a.id === 'reno') {
      const cand = Object.keys(meta.discovered).filter((id) => L.renovatable(L.room(id)) && L.renoLevel(meta, id) < L.RENO_MAX);
      if (cand.length) {
        const id = cand[Math.floor(rnd() * cand.length)], need = L.renoGoldCost(L.room(id), L.renoLevel(meta, id));
        const r = L.renovate(meta, id, st);
        assert.strictEqual(r.ok, st.res.gold + (r.ok ? need : 0) >= need, 'rénovation à l’or');
        if (r.ok) totals.reno++;
      }
    }
    if (a.id === 'shop') {
      const offers = L.shopOffers(st);
      offers.forEach((o, i) => { if (L.shopOffers(st)[i].ok && rnd() < 0.6) assert(L.buy(st, i).ok); });
    }
    if (a.id === 'seal') {
      const guess = meta.code.map((v, i) => (meta.clues[i] || rnd() < 0.5 ? v : Math.floor(rnd() * 6)));
      const r = L.sealTry(st, meta, guess);
      assert(r.ok);
      if (r.win) {
        const ch = L.endingChoices(st, meta);
        assert(ch.length >= 2);
        const pickE = ch.includes('vraie') ? 'vraie' : ch[Math.floor(rnd() * ch.length)];
        const e = L.chooseEnding(st, meta, pickE);
        assert(e.ok && e.text);
        assert.strictEqual(L.endingChoices(st, meta).length, 0, 'une seule fin par victoire');
      }
    }
    if (a.id === 'arrive') assert(L.arrive(st, meta).ok);
    if (a.id === 'crypt') assert(L.layFragments(st, meta).ok);
    if (a.id === 'beacon') assert(L.lightBeacon(st, meta).ok);
  });
}

function maybeTravel(st, meta, rnd) {
  const tg = L.travelTarget(st);
  if (!tg || st.over || st.res.steps < 6) return false;
  // descendre/sortir souvent, remonter quand le niveau s'épuise
  const fr = L.frontier(st).filter((f) => f.kind === 'unexplored');
  const want = tg === 'manoir' ? (fr.length === 0 || rnd() < 0.08) : rnd() < 0.6;
  if (!want) return false;
  const before = L.lvlOf(st), r = L.travel(st, meta);
  assert(r.ok, 'voyage : ' + r.reason);
  assert.strictEqual(L.lvlOf(st), tg);
  assert.notStrictEqual(before, tg);
  totals.travels++;
  if (tg === 'cave') totals.cave++;
  if (tg === 'parc') totals.parc++;
  return true;
}

function goTo(st, meta, x, y) { const m = L.moveTo(st, meta, x, y); return m.ok; }

function playDay(st, meta, rnd) {
  let guard = 0, saves = 0;
  while (!st.over) {
    assert(guard++ < 4000, 'la journée doit se terminer');
    totals.actions++;
    checkState(st);
    if (rnd() < 0.15) { st = roundTrip(st); meta = Object.assign(meta, roundTrip(meta)); saves++; }
    if (L.isExhausted(st)) {
      if (st.items.sablier) { assert(L.useItem(st, 'sablier').ok); continue; }
      L.endDay(st, meta, 'fatigue'); break;
    }
    playRoom(st, meta, rnd);
    if (st.over) break;
    if (maybeTravel(st, meta, rnd)) continue;
    if (L.here(st).id === 'lit_clos' && rnd() < 0.3) { assert(L.sleepHere(st, meta).ok); break; }
    const fr = L.frontier(st).filter((f) => f.kind === 'unexplored' || st.res.keys > 0 || st.items.passe);
    fr.sort((a, b) => (a.ty - b.ty) + (rnd() - 0.5) * 3);
    let target = fr.find((f) => f.cost + 1 <= st.res.steps);
    let force = false;
    if (!target) {
      // alternative : forcer une serrure si les pas le permettent
      const fc = L.forceCost(st, meta);
      const lk = L.frontier(st).filter((f) => f.kind === 'locked' && f.cost + fc + 1 <= st.res.steps);
      if (lk.length) { target = lk[0]; force = true; }
    }
    if (!target) {
      // rien à explorer : un objectif posé, une liaison vers un autre niveau, sinon dormir
      const g = L.get(st, L.GOAL.x, L.GOAL.y);
      if (g && !(st.pos.x === L.GOAL.x && st.pos.y === L.GOAL.y) && !L.get(st, L.GOAL.x, L.GOAL.y).visitedByBot && goTo(st, meta, L.GOAL.x, L.GOAL.y)) continue;
      if (L.lvlOf(st) !== 'manoir') {
        const e = L.entryPos(st);
        if ((st.pos.x !== e.x || st.pos.y !== e.y) && goTo(st, meta, e.x, e.y)) continue;
        if (st.res.steps >= 1 && L.travelTarget(st)) { assert(L.travel(st, meta).ok); totals.travels++; continue; }
      }
      if (L.canSearchWalls(st)) {
        const sw = L.searchWalls(st, meta);
        assert(sw.ok, 'sonder les murs');
        assert(L.frontier(st).length > 0, 'le passage secret ouvre une porte');
        totals.secretDoors++;
        continue;
      }
      const fr0 = L.frontier(st);
      L.endDay(st, meta, fr0.length ? 'fatigue' : 'bloqué'); break;
    }
    const m = L.moveTo(st, meta, target.x, target.y);
    assert(m.ok, 'déplacement : ' + m.reason);
    if (target.kind === 'locked') {
      if (force) {
        const before = st.res.steps, fz = L.forceDoor(st, meta, target.d);
        assert(fz.ok, 'forcer : ' + fz.reason);
        assert.strictEqual(st.res.steps, before - fz.cost);
        totals.forced++;
      } else {
        const u = L.unlockDoor(st, meta, target.d, !st.res.keys);
        assert(u.ok, 'déverrouillage : ' + u.reason);
      }
    }
    const r = L.openDoor(st, meta, target.d);
    if (r.type === 'tired') continue;
    if (r.type === 'placed') continue;
    assert.strictEqual(r.type, 'draft', 'porte inexplorée → tirage (' + r.type + ')');
    checkDraft(st, r.options);
    if (r.options.some((o) => o.id === 'debarras')) totals.fallbacks++;
    if (rnd() < 0.1) {
      const before = JSON.stringify(r.options);
      L.cancelDraft(st);
      const again = L.openDoor(st, meta, target.d);
      assert.strictEqual(again.type, 'draft');
      assert.strictEqual(JSON.stringify(again.options), before, 'tirage mémorisé');
    }
    if (st.res.dice && rnd() < 0.2) { const rr = L.reroll(st, meta); assert(rr.ok); checkDraft(st, rr.options); }
    if (rnd() < 0.1) st = roundTrip(st);
    const opts = L.currentDraft(st);
    const afford = opts.map((o, i) => i).filter((i) => L.room(opts[i].id).cost <= st.res.gems);
    const doors = (i) => R.SHAPES[L.room(opts[i].id).shape].reduce((a, b) => a + b, 0);
    // robot « humain » : préfère les pièces à plusieurs portes, les liaisons et les synergies
    const score = (i) => doors(i) + (['trappe', 'porte_fenetre'].includes(opts[i].id) ? 3 : 0) + 2 * L.synPreview(st, opts[i].id, st.draft.tx, st.draft.ty).length;
    afford.sort((a, b) => score(b) - score(a));
    const pickI = rnd() < 0.65 ? afford[0] : afford[Math.floor(rnd() * afford.length)];
    const syn0 = st.stats.syn, preview = L.synPreview(st, opts[pickI].id, st.draft.tx, st.draft.ty).length;
    const ch = L.chooseDraft(st, meta, pickI);
    assert(ch.ok, 'choix : ' + ch.reason);
    assert.strictEqual(preview > 0, st.stats.syn > syn0, 'l’aperçu de synergie se vérifie');
  }
  checkState(st);
  assert(st.recap, 'récapitulatif présent');
  return { st, meta, saves };
}

function runSeeds(label, nSeeds, nDays, opts) {
  for (let s = 1; s <= nSeeds; s++) {
    const rnd = botRng(s * 977 + (opts.salt || 0));
    let meta = L.createMeta(s * 131 + (opts.salt || 0));
    if (opts.act) meta.act = opts.act;
    if (opts.fragments) meta.fragments = opts.fragments;
    for (let d = 0; d < nDays; d++) {
      const mode = typeof opts.mode === 'function' ? opts.mode(d, rnd) : (opts.mode || 'normal');
      let st = L.newDay(meta, s * 10007 + d * 31 + (opts.salt || 0), mode);
      assert.strictEqual(st.mode, mode);
      checkState(st);
      const res = playDay(st, meta, rnd);
      st = res.st; meta = res.meta;
      const rc = st.recap;
      totals.days++; totals.placed += rc.placed; totals.puzzles += rc.puzzles; totals.clues += rc.clues.length; totals.syn += rc.syn;
      totals.reasons[rc.reason] = (totals.reasons[rc.reason] || 0) + 1;
      totals.fragments += rc.fragments;
      if (rc.ending) totals.endings[rc.ending] = (totals.endings[rc.ending] || 0) + 1;
      if (rc.won) totals.wins++;
      if (rc.seuil) totals.seuil++;
      totals.maxDepth = Math.max(totals.maxDepth, rc.maxDepth);
      assert(rc.shards >= 1);
      if (R.MODES[mode].score) assert(Number.isInteger(rc.score), 'score présent');
      meta = roundTrip(meta);
      assert.strictEqual(typeof L.summary(meta), 'string');
      assert(L.summary(meta).length <= 60, 'résumé Hub court : ' + L.summary(meta));
      ['plume', 'pas', 'cles', 'tresor', 'gemmes', 'des', 'or', 'pelle', 'force', 'lampe'].forEach((u) => L.buyUpgrade(meta, u));
      // rénover avec les éclats restants
      const rn = Object.keys(meta.discovered).find((id) => L.renovatable(L.room(id)) && L.renoLevel(meta, id) < L.RENO_MAX && meta.shards >= L.renoCost(L.room(id), L.renoLevel(meta, id)));
      if (rn) { const lv = L.renoLevel(meta, rn); assert(L.renovate(meta, rn).ok); assert.strictEqual(L.renoLevel(meta, rn), lv + 1); totals.reno++; }
      if (meta.ngpReady && opts.ngp) { assert(L.startNGPlus(meta).ok); assert.strictEqual(meta.act, 1); }
    }
    totals.secrets += Object.keys(meta.secrets).length;
    assert.strictEqual(meta.days, nDays);
    const m2 = L.migrateMeta(JSON.parse(JSON.stringify(meta)));
    assert.strictEqual(m2.days, nDays);
  }
}

let t0 = Date.now();
runSeeds('histoire', SEEDS, DAYS, {});
const storyReasons = Object.assign({}, totals.reasons), storyDays = totals.days;
// actes avancés : Fondations et Parc accessibles, fragments presque réunis
runSeeds('actes', Math.max(8, SEEDS >> 2), 10, { act: 3, fragments: 2, salt: 5, ngp: true });
// modes
const MODES = Object.keys(R.MODES);
runSeeds('modes', Math.max(8, SEEDS >> 2), MODES.length * 2, { mode: (d) => MODES[d % MODES.length], salt: 11 });
assert(totals.travels > 0 && totals.cave > 0 && totals.parc > 0, 'les niveaux sont visités');
assert(totals.fragments > 0 && totals.endings.fondations > 0, 'la Crypte s’ouvre');
assert(totals.endings.parc > 0, 'le fanal s’allume');
assert(totals.lanterns > 0 && totals.syn > 0 && totals.hints > 0 && totals.forced > 0 && totals.reno > 0, 'systèmes exercés');
['lock', 'levers', 'riddle', 'melody', 'tiles', 'sequence', 'cipher', 'truth'].forEach((t) => assert(totals.types[t] > 0, 'énigme jouée : ' + t));

/* ---- équité : moins de journées « bloqué » ---- */
const blockedRate = (storyReasons['bloqué'] || 0) / storyDays;
assert(blockedRate < 0.08, 'trop de journées bloquées : ' + (100 * blockedRate).toFixed(0) + '%');

/* ---- énigmes générées : propriétés sur beaucoup de tirages ---- */
{
  const types = ['tiles', 'truth', 'cipher', 'sequence', 'levers'];
  const ROOM_OF = { tiles: 'billard', truth: 'oratoire', cipher: 'scriptorium', sequence: 'curiosites', levers: 'leviers' };
  let made = 0;
  for (let i = 0; i < 400; i++) {
    const meta = L.createMeta(7 + i);
    const st = L.newDay(meta, 1000 + i);
    const t = types[i % types.length], id = ROOM_OF[t];
    const fr = L.frontier(st).filter((f) => f.kind === 'unexplored' && f.x === st.pos.x && f.y === st.pos.y);
    if (!fr.length) continue;
    const r = L.openDoor(st, meta, fr[0].d);
    if (r.type !== 'draft' || !L.fits(L.room(id), st.draft.tx, st.draft.ty)) { L.cancelDraft(st); continue; }
    const rot = [0, 1, 2, 3].find((q) => L.rotDoors(L.room(id).shape, q)[L.opp(st.draft.d)]);
    st.drafts[st.draft.key] = [{ id, rot }];
    assert(L.chooseDraft(st, meta, 0).ok);
    const p = L.puzzleHere(st);
    assert(p && p.type === t, 'énigme posée ' + t);
    made++;
    if (p.type === 'tiles') solveTiles(st, meta);
    if (p.type === 'truth') assert.strictEqual(L.truthSolutions(p.stmts, p.rule).length, 1);
    if (p.type === 'cipher') assert(p.opts.includes(p.word) && p.opts.length === 4 && new Set(p.opts).size === 4);
    if (p.type === 'sequence') { st.res.gold = 5; assert(L.puzzleHint(st, meta).ok); assert(!L.hintAvailable(st), 'un seul indice de suite'); }
    if (p.type === 'levers') {
      st.res.gold = 20;
      let g = 0;
      while (L.puzzleHere(st) && g++ < 10) { const h = L.puzzleHint(st, meta); assert(h.ok); assert(L.pullLever(st, meta, h.hint.i).ok); }
      assert(!L.puzzleHere(st), 'suivre les indices résout les leviers');
    }
  }
  assert(made > 150, 'énigmes générées testées (' + made + ')');
}

/* ---- synergie déterministe ---- */
{
  const meta = L.createMeta(3);
  const st = L.newDay(meta, 99);
  st.res.steps = 80;
  // poser une cuisine puis une salle à manger voisine
  st.grid[7 * 5 + 2] = { id: 'cuisine', rot: 0, doors: L.rotDoors('X', 0), visited: true, done: {}, puzzle: null, shop: null };
  const pv = L.synPreview(st, 'salle_manger', 2, 6);
  assert(pv.length === 1 && pv[0].give.steps === 4, 'aperçu de synergie');
  const g0 = L.placeGains(meta, L.room('chambre_amis')).steps;
  meta.discovered.chambre_amis = 1;
  assert(L.renovate(meta, 'chambre_amis').ok === false, 'rénovation : éclats requis');
  meta.shards = 100;
  assert(L.renovate(meta, 'chambre_amis').ok);
  assert.strictEqual(L.placeGains(meta, L.room('chambre_amis')).steps, g0 + 2, 'rénovation : +2 pas');
  assert(L.renovate(meta, 'couloir').ok === false, 'couloir non rénovable');
}

/* ---- garantie de clé : jamais toutes les portes verrouillées sans issue ---- */
{
  let guaranteed = 0;
  for (let i = 0; i < 300; i++) {
    const meta = L.createMeta(i);
    const st = L.newDay(meta, 5000 + i);
    st.res.keys = 0;
    // pousser au plus haut avec des couloirs droits
    let y = 8;
    while (y > 2) {
      y--;
      st.grid[y * 5 + 2] = { id: 'couloir', rot: 0, doors: L.rotDoors('I', 0), visited: true, done: {}, puzzle: null, shop: null };
    }
    st.pos = { x: 2, y };
    // fermer les côtés du Hall pour n'avoir qu'une issue
    st.grid[8 * 5 + 2].doors = [1, 0, 0, 0];
    for (const k of Object.keys(st.locks)) delete st.locks[k];
    st.locks['2,' + y + ',0'] = undefined;
    const before = L.frontier(st).filter((f) => f.kind === 'unexplored').length;
    if (before !== 1) continue;
    const r = L.openDoor(st, meta, 0);
    if (r.type !== 'draft') continue;
    const idx = r.options.findIndex((o) => R.SHAPES[L.room(o.id).shape].reduce((a, b) => a + b, 0) >= 2 && L.room(o.id).cost <= st.res.gems);
    if (idx < 0) continue;
    const chosen = r.options[idx].id;
    L.chooseDraft(st, meta, idx);
    const fr = L.frontier(st);
    if (L.room(chosen).special === 'lockAll' || st.res.keys > 0) continue;
    assert(fr.some((f) => f.kind === 'unexplored') || !fr.length, 'au moins une porte libre sans clé (' + chosen + ')');
    guaranteed++;
  }
  assert(guaranteed > 50, 'garantie testée');
}

/* ---- Manoir du jour : même graine, même manoir ---- */
{
  const key = L.dailyKey(new Date(2026, 11, 23));
  assert.strictEqual(key, '2026-12-23');
  const s1 = L.dailySeed(key), s2 = L.dailySeed(key);
  assert.strictEqual(s1, s2);
  const a = L.newDay(L.createMeta(1), s1, 'quotidien'), b = L.newDay(L.createMeta(999), s1, 'quotidien');
  assert.deepStrictEqual(a.res, b.res, 'mêmes ressources');
  const da = L.openDoor(a, L.createMeta(1), 0), db = L.openDoor(b, L.createMeta(2), 0);
  assert.strictEqual(JSON.stringify(da.options), JSON.stringify(db.options), 'même premier tirage pour tous');
  const meta = L.createMeta(4); meta.upgrades = { pas: 4, cles: 3, plume: 1 };
  const q = L.newDay(meta, s1, 'quotidien');
  assert.strictEqual(q.res.steps, 55, 'quotidien sans Héritage');
  assert.strictEqual(q.res.keys, 0);
  const p = L.newDay(meta, s1, 'promenade');
  assert.strictEqual(p.res.steps, 50 + 20 + 25, 'promenade : bonus de pas');
  const z = L.newDay(meta, s1, 'sanscle');
  assert.strictEqual(z.res.keys, 0);
  assert(!Object.keys(L.newDay(L.createMeta(1), 1, 'quotidien').pool).some((id) => L.room(id).act || L.room(id).unlock), 'quotidien : réserve de base');
  assert(!Object.keys(L.newDay(L.createMeta(1), 1, 'normal').pool).some((id) => L.room(id).act), 'acte I : pas de trappe');
  const m3 = L.createMeta(1); m3.act = 3;
  const pool3 = L.newDay(m3, 1, 'normal').pool;
  assert(pool3.trappe && pool3.porte_fenetre, 'acte III : liaisons');
}

/* ---- rétrocompatibilité des sauvegardes v1 ---- */
{
  const old = { v: 1, seed: 5, days: 9, cycle: 2, code: [1, 2, 3, 4], clues: [true, false, false, false], clueLog: [], notes: 3,
    discovered: { hall: 1, couloir: 2 }, unlocked: {}, upgrades: { pas: 1 }, shards: 4, totalShards: 20, bank: 0,
    riddlesSolved: {}, flags: { intro: true }, history: [{ cycle: 1, day: 8, clues: [] }],
    stats: { bestDepth: 8, puzzles: 3, placed: 120, wins: 1, daysDone: 8, keysUsed: 5 }, settings: { sound: false, ambient: false, reduced: true } };
  const m = L.migrateMeta(JSON.parse(JSON.stringify(old)));
  assert.strictEqual(m.act, 2, 'ancienne victoire → acte II');
  assert.strictEqual(m.settings.sound, false, 'réglages conservés');
  assert.strictEqual(m.settings.ambient, false);
  assert.strictEqual(m.settings.orient, 'auto');
  assert.strictEqual(Object.keys(m.endings).length, 0);
  assert.strictEqual(m.notes, 3);
  assert.strictEqual(L.migrateMeta(JSON.parse(JSON.stringify(Object.assign({}, old, { stats: Object.assign({}, old.stats, { wins: 0 }) })))).act, 1);
  // ancienne journée en cours (sans niveau, sans mode)
  const st = L.newDay(L.createMeta(2), 77);
  ['lvl', 'levels', 'mode', 'pity'].forEach((k) => delete st[k]);
  ['cats', 'x4', 'syn', 'hints', 'keysUsed', 'secrets', 'lore', 'fragments', 'levels', 'seuilSteps'].forEach((k) => delete st.stats[k]);
  delete st.flags.lanterns;
  const back = JSON.parse(JSON.stringify(st));
  assert(L.validState(back));
  assert.strictEqual(back.lvl, 'manoir'); assert.strictEqual(back.mode, 'normal');
  const r = L.openDoor(back, L.createMeta(2), 0);
  assert(r.type === 'draft' || r.type === 'locked');
}

/* ---- secrets et fins ---- */
{
  const meta = L.createMeta(8);
  meta.stats.daysDone = 1;
  const before = meta.shards;
  const found = L.checkSecrets(null, meta, []);
  assert(found.includes('premier') && meta.shards > before, 'secret trouvé, éclats gagnés');
  assert.strictEqual(L.checkSecrets(null, meta, []).length, 0, 'secret compté une fois');
  meta.act = 4; meta.notes = R.NOTES.length; R.LORE.slice(0, 6).forEach((d) => { meta.lore[d.id] = 1; });
  assert(L.trueEligible(meta), 'vraie fin accessible');
  meta.ngpReady = true;
  assert(L.startNGPlus(meta).ok);
  assert(meta.ngp === 1 && meta.act === 1 && meta.secrets.ngp);
  const st = L.newDay(meta, 5, 'normal');
  assert.strictEqual(st.ngp, 1);
  assert(L.newDay(meta, 5, 'quotidien').ngp === 0, 'NG+ sans effet hors histoire');
}

// illustrations : chaque pièce produit une tuile SVG valide, quelles que soient ses portes
{
  const actx = { console, Math, JSON }; actx.globalThis = actx; vm.createContext(actx);
  ['rooms.js', 'art.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), actx, { filename: f }));
  const A = vm.runInContext('PortesArt', actx);
  const KINDS = ['open', 'unexplored', 'locked', 'wall', 'seal', 'entry', 'plain'];
  R.ROOMS.forEach((r) => {
    assert(A.hasArt(r.id), 'illustration dédiée : ' + r.id);
    for (let rot = 0; rot < 4; rot++) {
      const doors = L.rotDoors(r.shape, rot);
      const s = A.tile(r.id, doors, doors.map((d, i) => KINDS[(i + rot) % KINDS.length]), { here: rot === 1 });
      assert(/^<svg[\s\S]*<\/svg>$/.test(s), 'tuile SVG ' + r.id);
      assert(!/NaN|undefined|null/.test(s), 'tuile sans valeur invalide ' + r.id);
    }
    assert(!/NaN|undefined/.test(A.tile(r.id, L.rotDoors(r.shape, 0), null)), 'vignette du carnet ' + r.id);
    assert(A.G[r.glyph], 'pictogramme ' + r.glyph);
  });
  Object.keys(R.ITEMS).forEach((k) => assert(A.G[R.ITEMS[k].glyph], 'pictogramme objet ' + k));
  ['steps', 'keys', 'gems', 'gold', 'dice', 'shards'].forEach((k) => assert(A.res(k).length > 80, 'icône ' + k));
  assert(/mp-light/.test(A.defs()) && /<svg/.test(A.token()) && /<svg/.test(A.facade()));
}
// la page référence tous les scripts et emplacements requis
{
  const html = fs.readFileSync(path.join(DIR, '..', 'index.html'), 'utf8');
  ['../hub/hub.js', 'js/rooms.js', 'js/logic.js', 'js/art.js', 'js/ui.js', 'data-hub'].forEach((s) => assert(html.includes(s), 'index.html : ' + s));
  const ui = fs.readFileSync(path.join(DIR, 'ui.js'), 'utf8');
  assert(/portes\.save\.v1/.test(ui) && /portes\.meta\.v1/.test(ui) && /Hub\.progress\('portes'/.test(ui), 'clés de sauvegarde et Hub');
}
// migration d'une méta vide / corrompue
assert.strictEqual(L.migrateMeta(null).v, 1);
assert.strictEqual(L.validState({}), false);

console.log('Mille Portes — OK');
console.log('  ' + totals.days + ' journées, ' + totals.actions + ' actions, ' + totals.placed + ' pièces posées (moy. ' + (totals.placed / totals.days).toFixed(1) + '/jour)');
console.log('  étage max ' + totals.maxDepth + ', Seuil atteint ' + totals.seuil + ' fois, victoires ' + totals.wins + ', énigmes ' + totals.puzzles + ', indices ' + totals.hints + ', débarras de secours ' + totals.fallbacks);
console.log('  niveaux : ' + totals.travels + ' passages (Fondations ' + totals.cave + ', Parc ' + totals.parc + '), fragments ' + totals.fragments + ', lanternes ' + totals.lanterns + ', synergies ' + totals.syn + ', serrures forcées ' + totals.forced + ', rénovations ' + totals.reno + ', passages secrets ' + totals.secretDoors + ', secrets ' + totals.secrets);
console.log('  énigmes par type : ' + JSON.stringify(totals.types));
console.log('  fins : ' + JSON.stringify(totals.endings));
console.log('  fins de journée (histoire) : ' + JSON.stringify(storyReasons) + ' — bloqué ' + (100 * blockedRate).toFixed(1) + '%');
console.log('  toutes : ' + JSON.stringify(totals.reasons) + ' — ' + (Date.now() - t0) + ' ms');
