/* Tests de Carré Magique : node tests/carre.test.js (depuis « Fete de poche »). */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var assert = require('assert');

var src = fs.readFileSync(path.join(__dirname, '..', 'site', 'carre', 'js', 'logic.js'), 'utf8');
var ctx = vm.createContext({ console: console, Math: Math, JSON: JSON });
vm.runInContext(src, ctx, { filename: 'logic.js' });
var L = ctx.CarreLogic;
assert.ok(L, 'CarreLogic doit être exposé');

var passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('ÉCHEC : ' + name); throw e; }
}

/* ---------- Unités : détection et score des mains ---------- */
var S = 0, H = 1, D = 2, C = 3;
var nid = 1000;
function c(s, r, enh) { return L.makeCard(s, r, enh, nid++); }
function score(cards, held, setup) {
  var run = L.newRun(1);
  if (setup) setup(run);
  return L.scorePlay(run, cards, held || []);
}
var cases = [
  ['haute', [c(S, 14), c(H, 4), c(D, 9)], 5 + 11, 1],
  ['paire', [c(S, 13), c(H, 13)], 10 + 20, 2],
  ['double', [c(S, 2), c(H, 2), c(D, 3), c(C, 3), c(S, 13)], 20 + 10, 2],
  ['brelan', [c(S, 7), c(H, 7), c(D, 7)], 30 + 21, 3],
  ['suite', [c(S, 5), c(H, 6), c(D, 7), c(C, 8), c(S, 9)], 30 + 35, 4],
  ['suite', [c(S, 14), c(H, 2), c(D, 3), c(C, 4), c(S, 5)], 30 + 25, 4],
  ['couleur', [c(H, 2), c(H, 4), c(H, 6), c(H, 8), c(H, 11)], 35 + 30, 4],
  ['full', [c(S, 13), c(H, 13), c(D, 13), c(C, 2), c(S, 2)], 40 + 34, 4],
  ['carre', [c(S, 9), c(H, 9), c(D, 9), c(C, 9), c(S, 2)], 60 + 36, 7],
  ['qflush', [c(S, 10), c(S, 11), c(S, 12), c(S, 13), c(S, 14)], 100 + 51, 8],
  ['qflush', [c(D, 14), c(D, 2), c(D, 3), c(D, 4), c(D, 5)], 100 + 25, 8]
];
cases.forEach(function (k, i) {
  test('main ' + i + ' ' + k[0], function () {
    var r = score(k[1]);
    assert.strictEqual(r.type, k[0], 'type attendu ' + k[0] + ' obtenu ' + r.type);
    assert.strictEqual(r.chips, k[2], k[0] + ' jetons');
    assert.strictEqual(r.mult, k[3], k[0] + ' mult');
    assert.strictEqual(r.total, k[2] * k[3], k[0] + ' total');
  });
});
test('quinte royale nommée', function () {
  assert.strictEqual(score(cases[9][1]).name, 'Quinte royale');
});
test('pas de suite sur K-A-2-3-4', function () {
  assert.notStrictEqual(score([c(S, 13), c(H, 14), c(D, 2), c(C, 3), c(S, 4)]).type, 'suite');
});
test('niveau de main', function () {
  var r = score([c(S, 13), c(H, 13)], [], function (run) { run.levels.paire = 3; });
  assert.strictEqual(r.chips, 10 + 30 + 20); assert.strictEqual(r.mult, 4);
});
test('sceaux', function () {
  var r = score([c(S, 13, 'bonus'), c(H, 13, 'mult')]);
  assert.strictEqual(r.chips, 60); assert.strictEqual(r.mult, 6); assert.strictEqual(r.total, 360);
  r = score([c(S, 13, 'verre'), c(H, 13)]);
  assert.strictEqual(r.mult, 4);
  r = score([c(S, 13), c(H, 13), c(D, 4, 'pierre')]);
  assert.strictEqual(r.type, 'paire'); assert.strictEqual(r.chips, 80);
  r = score([c(S, 13), c(H, 13)], [c(D, 4, 'acier')]);
  assert.strictEqual(r.mult, 3);
});
test('charmes', function () {
  var r = score([c(H, 13), c(H, 12)], [], function (run) { run.charms.push({ id: 'piece', v: 0 }, { id: 'rose', v: 0 }); });
  // carte haute R♥ : 5+10 jetons, mult 1 +3 (rose) +4 (pièce)
  assert.strictEqual(r.type, 'haute'); assert.strictEqual(r.chips, 15); assert.strictEqual(r.mult, 8);
  r = score([c(S, 13), c(H, 13)], [], function (run) { run.charms.push({ id: 'jumelles', v: 0 }, { id: 'couronne', v: 0 }); });
  // jetons 30 ; mult 2 → ×1,5 ×1,5 = 4,5 → +8 (jumelles avant ? non : cartes d'abord) = 12,5
  assert.strictEqual(r.mult, 2 * 1.5 * 1.5 + 8); assert.strictEqual(r.total, Math.floor(30 * 12.5));
  r = score([c(S, 13), c(H, 13)], [], function (run) { run.charms.push({ id: 'echo', v: 0 }); });
  assert.strictEqual(r.chips, 40);
  r = score([c(S, 5), c(H, 6), c(D, 7), c(C, 8)], [], function (run) { run.charms.push({ id: 'compas', v: 0 }); });
  assert.strictEqual(r.type, 'suite');
});
test('boss : éclipse affaiblit', function () {
  var run = L.newRun(3);
  run.boss = { id: 'eclipse', suit: S }; run.round = 2; run.phase = 'play';
  var r = L.scorePlay(run, [c(S, 13), c(H, 13)], []);
  assert.strictEqual(r.chips, 20);
});
test('tous les charmes ont nom, icône, description', function () {
  assert.ok(L.CHARMS.length >= 30);
  var ids = {};
  L.CHARMS.forEach(function (d) {
    assert.ok(d.name && d.icon && d.desc && L.RARITY[d.rar] && d.price > 0, d.id);
    assert.ok(!ids[d.id], 'doublon ' + d.id); ids[d.id] = 1;
  });
  assert.ok(L.BOSSES.length >= 8);
});

/* ---------- Nouveautés : mains secrètes, éditions, cachets, paquets, enjeux ---------- */
test('mains secrètes', function () {
  var r = score([c(S, 9), c(H, 9), c(D, 9), c(C, 9), c(S, 9)]);
  assert.strictEqual(r.type, 'penta'); assert.strictEqual(r.chips, 115 + 45); assert.strictEqual(r.mult, 11);
  r = score([c(H, 9), c(H, 9), c(H, 9), c(H, 4), c(H, 4)]);
  assert.strictEqual(r.type, 'fullc');
  r = score([c(H, 9), c(S, 9), c(H, 9), c(H, 4), c(H, 4)]);
  assert.strictEqual(r.type, 'full');
});
test('éditions et cachets des cartes', function () {
  var k = c(S, 13); k.ed = 'nacre';
  var r = score([k, c(H, 13)]);
  assert.strictEqual(r.chips, 30 + 50);
  k = c(S, 13); k.ed = 'prisme';
  r = score([k, c(H, 13)]);
  assert.strictEqual(r.mult, 3);
  k = c(S, 13); k.st = 'echo';
  r = score([k, c(H, 13)]);
  assert.strictEqual(r.chips, 40);
  var g = c(D, 4); g.st = 'garde';
  r = score([c(S, 13), c(H, 13)], [g]);
  assert.strictEqual(r.mult, 8);
});
test('éditions des charmes', function () {
  var r = score([c(S, 13), c(H, 13)], [], function (run) { run.charms.push({ id: 'piece', v: 0, ed: 'irise' }); });
  assert.strictEqual(r.mult, 2 + 10 + 4);
  r = score([c(S, 13), c(H, 13)], [], function (run) { run.charms.push({ id: 'piece', v: 0, ed: 'prisme' }); });
  assert.strictEqual(r.mult, (2 + 4) * 1.5);
  var run = L.newRun(5);
  for (var i = 0; i < 5; i++) run.charms.push({ id: L.CHARMS[i].id, v: 0 });
  assert.ok(!L.hasCharmRoom(run)); assert.ok(L.hasCharmRoom(run, 'fantome'));
  run.charms[0].ed = 'fantome';
  assert.ok(L.hasCharmRoom(run));
});
test('Rose des vents et Bal masqué', function () {
  var r = score([c(S, 2), c(C, 5), c(S, 7), c(C, 9), c(S, 12)], [], function (run) { run.charms.push({ id: 'boussole', v: 0 }); });
  assert.strictEqual(r.type, 'couleur');
  r = score([c(S, 2), c(H, 2)], [], function (run) { run.charms.push({ id: 'portraits', v: 0 }, { id: 'masques', v: 0 }); });
  assert.strictEqual(r.chips, 10 + 4 + 60);
});
test('relances de charmes', function () {
  var r = score([c(S, 3), c(H, 3)], [], function (run) { run.charms.push({ id: 'chorale', v: 0 }); });
  assert.strictEqual(r.chips, 10 + 12);
  r = score([c(S, 3), c(H, 3)], [], function (run) { run.charms.push({ id: 'carillon', v: 0 }, { id: 'ricochet', v: 0 }); });
  assert.strictEqual(r.chips, 10 + 3 * 2 + 3 * 3);
});
test('paquets de départ', function () {
  L.DECKS.forEach(function (d, i) {
    var run = L.newRun(100 + i, null, { deck: d.id });
    assert.strictEqual(run.deckId, d.id);
    assert.ok(run.deck.length >= L.MIN_DECK, d.id);
  });
  var j = L.newRun(1, null, { deck: 'jumeaux' });
  assert.ok(j.deck.every(function (k) { return k.s === 0 || k.s === 1; }));
  var cour = L.newRun(1, null, { deck: 'cour' });
  assert.strictEqual(cour.deck.length, 36);
  assert.strictEqual(L.newRun(1, null, { deck: 'ebene' }).deck.length, 52);
  assert.strictEqual(L.maxCharms(L.newRun(1, null, { deck: 'ebene' })), 6);
  assert.strictEqual(L.newRun(1, null, { deck: 'dore' }).money, 14);
  var at = L.newRun(1, null, { deck: 'atelier' });
  assert.strictEqual(at.deck.filter(function (k) { return k.enh; }).length, 10);
  var as = L.newRun(1, null, { deck: 'astrologue' });
  assert.strictEqual(as.consumables.length, 2); assert.strictEqual(L.maxCons(as), 3);
  var me = L.newRun(1, null, { deck: 'mecene' });
  assert.strictEqual(me.charms.length, 1); assert.strictEqual(JSON.stringify(me.privs), '["etal"]');
});
test('enjeux cumulatifs', function () {
  var a = L.newRun(9, null, { enjeu: 1 }), b = L.newRun(9, null, { enjeu: 8 });
  assert.ok(b.target > a.target);
  var mb = L.mods(b);
  assert.strictEqual(mb.hands, -1); assert.strictEqual(mb.discards, -1); assert.strictEqual(mb.priceAdd, 1);
  assert.ok(Math.abs(mb.targetMult - 1.5625) < 1e-9);
  L.startTable(b);
  assert.strictEqual(b.handsLeft, 3); assert.strictEqual(b.discardsLeft, 2);
});
test('défis', function () {
  var v = L.newRun(3, null, { challenge: 'verre' });
  assert.ok(v.deck.every(function (k) { return k.enh === 'verre'; }));
  assert.strictEqual(v.mode, 'challenge'); assert.strictEqual(v.enjeu, 1);
  var mi = L.newRun(3, null, { challenge: 'miracles' });
  assert.strictEqual(mi.deck.length, 32);
  assert.strictEqual(L.maxCharms(L.newRun(3, null, { challenge: 'ascete' })), 2);
  var q = L.newRun(3, null, { challenge: 'quintette' });
  L.startTable(q);
  assert.ok(!L.play(q, q.hand.slice(0, 2)).ok);
  assert.ok(L.play(q, q.hand.slice(0, 5)).ok);
});
test('graines et défi du jour', function () {
  for (var i = 0; i < 50; i++) { var n = (i * 2654435761) >>> 0; assert.strictEqual(L.parseSeed(L.seedCode(n)), n); }
  assert.strictEqual(L.parseSeed('bonjour'), L.parseSeed('BONJOUR'));
  assert.strictEqual(L.parseSeed(''), null);
  var d1 = L.dailySetup('2026-12-23'), d2 = L.dailySetup('2026-12-23'), d3 = L.dailySetup('2026-12-24');
  assert.strictEqual(JSON.stringify(d1), JSON.stringify(d2)); assert.notStrictEqual(d1.seed, d3.seed);
  var r1 = L.newRun(d1.seed, null, { deck: d1.deck, enjeu: d1.enjeu, mode: 'daily', daily: d1.date });
  var r2 = L.newRun(d1.seed, null, { deck: d1.deck, enjeu: d1.enjeu, mode: 'daily', daily: d1.date });
  assert.strictEqual(L.serialize(r1), L.serialize(r2));
});
test('esquive et faveurs', function () {
  var run = L.newRun(21);
  run.favorOffers = ['pecule', 'renfort'];
  var m0 = run.money;
  var res = L.skipTable(run);
  assert.ok(res.ok); assert.strictEqual(run.money, m0 + 8); assert.strictEqual(run.round, 1);
  res = L.skipTable(run);
  assert.ok(res.ok); assert.strictEqual(run.round, 2);
  assert.ok(!L.skipTable(run).ok, 'on n’esquive pas le Boss');
  run.boss = { id: 'etau', suit: null };
  L.startTable(run);
  assert.strictEqual(run.handsLeft, 5);
});
test('boutique : privilèges, pochettes, rites', function () {
  var g = L.newRun(77); g.money = 200; g.phase = 'result'; g.reward = { total: 0, lines: [] };
  L.cashOut(g);
  assert.strictEqual(g.phase, 'shop');
  assert.ok(g.privOffer, 'un privilège est proposé');
  var pid = g.privOffer;
  assert.ok(L.buyPriv(g).ok); assert.ok(g.privs.indexOf(pid) >= 0); assert.strictEqual(g.privOffer, null);
  assert.ok(g.shop.offers.some(function (o) { return o.kind === 'pack'; }));
  var pi = g.shop.offers.findIndex(function (o) { return o.kind === 'pack'; });
  assert.ok(L.buy(g, pi).ok);
  assert.strictEqual(g.pending.kind, 'pack');
  assert.ok(!L.leaveShop(g).ok);
  var opt = -1;
  for (var i = 0; i < g.pending.options.length; i++) if (g.pending.options[i].kind !== 'rite') { opt = i; break; }
  if (opt >= 0) { var cr = L.choosePack(g, opt); assert.ok(cr.ok, cr.msg); } else L.skipPack(g);
  if (g.pending) L.cancelPending(g);
  assert.strictEqual(g.pending, null);
  // rites
  var rr = L.newRun(5); rr.money = 10;
  rr.consumables.push({ kind: 'rite', rite: 'heritage' });
  assert.ok(L.useConsumable(rr, 0).ok); assert.strictEqual(rr.money, 20);
  rr.phase = 'shop';
  rr.consumables.push({ kind: 'rite', rite: 'corbeaux' });
  var u = L.useConsumable(rr, 0);
  assert.ok(u.ok && u.pending);
  var ids = rr.pending.choices.slice(0, 3);
  var ap = L.applyPending(rr, ids);
  assert.ok(ap.ok, ap.msg);
  ids.forEach(function (id) { assert.strictEqual(L.getCard(rr, id).s, 0); });
  rr.phase = 'select'; L.startTable(rr);
  rr.consumables.push({ kind: 'rite', rite: 'ascension' });
  assert.ok(!L.useConsumable(rr, 0).ok, 'cible requise en jeu');
  var h0 = L.getCard(rr, rr.hand[0]), r0 = h0.r;
  assert.ok(L.useConsumable(rr, 0, [rr.hand[0]]).ok);
  assert.strictEqual(h0.r, Math.min(14, r0 + 1));
  var n0 = rr.deck.length;
  rr.consumables.push({ kind: 'rite', rite: 'abime' });
  assert.ok(L.useConsumable(rr, 0, rr.hand.slice(0, 2)).ok);
  assert.strictEqual(rr.deck.length, n0 - 2);
});
test('Grand Maître au palier 8', function () {
  var b = L.newRun(8); b.palier = 7; b.round = 2; b.phase = 'result'; b.reward = { total: 0, lines: [] };
  L.cashOut(b);
  assert.strictEqual(b.palier, 8); assert.ok(L.BOSS_BY_ID[b.boss.id].final, 'boss final au palier 8');
  assert.ok(L.targetForRun(b, 2) >= L.targetFor(8, 2) * 1.5);
});
test('trophées et classement', function () {
  var meta = L.defaultMeta();
  var run = L.newRun(4); run.stats.rounds = 1; run.stats.bestHand = 20000; run.palier = 3; run.money = 60;
  var got = L.checkTrophies(meta, run, { type: 'round', reward: { hands: 1, lastHand: true, boss: true, discards: 0, final: false } });
  ['premiere', 'palier3', 'main10k', 'riche', 'oneshot', 'souffle', 'stoique'].forEach(function (id) { assert.ok(got.indexOf(id) >= 0, id); });
  assert.strictEqual(L.checkTrophies(meta, run, {}).length, 0, 'pas de doublon');
  for (var i = 0; i < 12; i++) { var r = L.newRun(i + 1); r.palier = (i % 6) + 1; r.stats.bestHand = i * 10; L.recordRunEnd(meta, r, '2026-01-01'); }
  assert.strictEqual(meta.board.length, 10); assert.strictEqual(meta.board[0].palier, 6);
  assert.strictEqual(meta.history.length, 12);
  var w = L.newRun(2, null, { deck: 'grenat', enjeu: 3 }); w.won = true; w.palier = 9;
  L.recordRunEnd(meta, w);
  assert.strictEqual(meta.deckWins.grenat, 3); assert.strictEqual(meta.enjeuMax, 4);
});
test('compatibilité des anciennes sauvegardes', function () {
  var run = L.newRun(42);
  var old = JSON.parse(L.serialize(run));
  ['deckId', 'enjeu', 'challenge', 'mode', 'daily', 'privs', 'privOffer', 'privPalier', 'favors', 'favorOffers', 'inflation', 'lastHand'].forEach(function (k) { delete old[k]; });
  ['sold', 'rerolls', 'packs', 'rites', 'broken', 'skips', 'bosses', 'royal', 'tableHands', 'tableDiscards', 'privs'].forEach(function (k) { delete old.stats[k]; });
  delete old.levels.penta; delete old.levels.fullc; delete old.handPlays.penta; delete old.handPlays.fullc;
  var r2 = L.deserialize(JSON.stringify(old));
  assert.ok(r2); assert.strictEqual(r2.deckId, 'classique'); assert.strictEqual(r2.enjeu, 1);
  assert.ok(Array.isArray(r2.favorOffers)); assert.strictEqual(r2.levels.penta, 1);
  assert.ok(L.startTable(r2).ok);
  var oldMeta = { v: 1, bestPalier: 4, runs: 3, wins: 0, discovered: { piece: true }, bestHand: 999, bestHandName: 'Paire', handsPlayed: 20, ecus: 40, settings: { sound: false, fast: true } };
  var nm = L.normalizeMeta(oldMeta);
  assert.strictEqual(nm.settings.speed, 2); assert.strictEqual(nm.settings.sound, false); assert.ok(nm.trophies && Array.isArray(nm.board));
});

/* ---------- Parties complètes avec un robot ---------- */
function combos(n, k) {
  var out = [];
  (function rec(start, cur) {
    if (cur.length === k) { out.push(cur.slice()); return; }
    for (var i = start; i < n; i++) { cur.push(i); rec(i + 1, cur); cur.pop(); }
  })(0, []);
  return out;
}
function bestSelection(run) {
  var best = null;
  var n = run.hand.length;
  var quint = L.mustPlayFive(run);
  for (var k = quint ? 5 : 1; k <= Math.min(5, n); k++) {
    combos(n, k).forEach(function (ix) {
      var ids = ix.map(function (i) { return run.hand[i]; });
      var p = L.previewHand(run, ids);
      var cards = ids.map(function (id) { return L.getCard(run, id); });
      var val = p.chips * p.mult + cards.reduce(function (a, k2) { return a + L.rankValue(k2.r); }, 0) * p.mult;
      if (!best || val > best.val) best = { ids: ids, val: val, type: p.type };
    });
  }
  if (!best && quint) best = { ids: run.hand.slice(0, Math.min(5, n)), val: 0, type: 'haute' };
  return best;
}
function roundTrip(run) {
  var s = L.serialize(run);
  var r2 = L.deserialize(s);
  assert.ok(r2, 'désérialisation');
  assert.strictEqual(L.serialize(r2), s, 'aller-retour JSON identique');
  return r2;
}

var stats = { runs: 0, won: 0, maxPalier: 0, actions: 0, hands: 0, trophies: 0, packs: 0, rites: 0, privs: 0, skips: 0 };
var meta = L.defaultMeta();
var NRUNS = 180;
for (var seed = 1; seed <= NRUNS; seed++) {
  var opts = { deck: L.DECKS[seed % L.DECKS.length].id, enjeu: 1 + (seed % 4) };
  if (seed % 9 === 4) opts = { challenge: L.CHALLENGES[seed % L.CHALLENGES.length].id };
  var doped = seed % 5 === 0;
  if (doped) opts.enjeu = 1;
  var run = L.newRun(seed * 7919, seed % 3 === 0 ? { bestPalier: 9, wins: 3, trophies: { niveau10: 1, stoique: 1 } } : meta, opts);
  if (doped) Object.keys(run.levels).forEach(function (h) { run.levels[h] = 60; }); // partie « dopée » pour tester la victoire et l'infini
  var steps = 0;
  var botRng = { rng: seed };
  while (true) {
    if (++steps > 6000) throw new Error('Partie interminable (graine ' + seed + ')');
    stats.actions++;
    if (steps % 7 === 0) run = roundTrip(run);
    var res;
    if (run.phase === 'select') {
      if (run.round < 2 && L.rnd(botRng) < 0.12) { res = L.skipTable(run); stats.skips++; }
      else res = L.startTable(run);
    } else if (run.phase === 'play') {
      if (run.consumables.length && L.rnd(botRng) < 0.5) {
        var cons = run.consumables[0];
        var tg = cons.kind === 'rite' && L.RITES[cons.rite].n ? run.hand.slice(0, L.RITES[cons.rite].n) : null;
        res = L.useConsumable(run, 0, tg);
        if (!res.ok) { assert.ok(L.sellConsumable(run, 0).ok); }
        continue;
      }
      var b = bestSelection(run);
      assert.ok(b, 'sélection');
      if (L.HAND_BY_ID[b.type].rank < 2 && run.discardsLeft > 0 && run.money > 1) {
        var hand = run.hand.map(function (id) { return L.getCard(run, id); });
        hand.sort(function (a, z) { return a.r - z.r; });
        var dis = hand.slice(0, 4).map(function (k) { return k.id; });
        res = L.discard(run, dis);
        if (!res.ok) res = L.play(run, b.ids);
      } else {
        res = L.play(run, b.ids);
        stats.hands++;
        assert.ok(res.ok, res.msg);
        assert.ok(isFinite(res.total) && res.total >= 0, 'total fini');
      }
    } else if (run.phase === 'result') {
      stats.trophies += L.checkTrophies(meta, run, { type: 'round', reward: run.reward }).length;
      res = L.cashOut(run);
    } else if (run.phase === 'shop') {
      if (run.pending) {
        if (run.pending.kind === 'pack') {
          res = { ok: false };
          for (var pi2 = 0; run.pending && run.pending.kind === 'pack' && pi2 < run.pending.options.length && !res.ok; pi2++) res = L.choosePack(run, pi2);
          if (!res.ok && run.pending) res = L.skipPack(run);
          stats.packs++;
        } else if (run.pending.kind === 'rite') {
          res = L.applyPending(run, run.pending.choices.slice(0, run.pending.n));
          if (!res.ok) res = L.cancelPending(run);
          stats.rites++;
        } else res = L.applyPending(run, run.pending.choices[0]);
        assert.ok(res.ok, res.msg);
        continue;
      }
      if (run.privOffer && run.money >= L.privPrice(run) + 4 && L.rnd(botRng) < 0.6) { assert.ok(L.buyPriv(run).ok); stats.privs++; continue; }
      var bought = false;
      for (var i = 0; i < run.shop.offers.length; i++) {
        var o = run.shop.offers[i];
        if (o.sold || o.price > run.money) continue;
        if (o.kind === 'charm' && !L.hasCharmRoom(run, o.ed)) {
          if (L.rnd(botRng) < 0.3) { assert.ok(L.sell(run, 0).ok); }
          else continue;
        }
        if (o.kind === 'tool' && o.tool === 'gomme' && run.deck.length <= L.MIN_DECK) continue;
        var full = run.consumables.length >= L.maxCons(run);
        res = L.buy(run, i, { use: (o.kind === 'grimoire' || o.kind === 'rite') && (full || L.rnd(botRng) < 0.5) });
        if (res.ok) { bought = true; break; }
      }
      if (bought) continue;
      if (run.money > 12 && run.shop.rerolls < 2) { res = L.reroll(run); if (res.ok) continue; }
      res = L.leaveShop(run);
    } else if (run.phase === 'won') {
      if (seed % 2 === 0) { res = L.continueEndless(run); }
      else break;
    } else if (run.phase === 'over') {
      break;
    } else throw new Error('Phase inconnue ' + run.phase);
    assert.ok(res && res.ok, 'action refusée en phase ' + run.phase + ' : ' + (res && res.msg));
    assert.ok(L.charmSlotsUsed(run) <= L.maxCharms(run), 'trop de charmes');
    assert.ok(run.consumables.length <= L.maxCons(run), 'trop de consommables');
    assert.ok(run.deck.length >= L.MIN_DECK, 'paquet trop petit');
    if (run.endless && run.palier > 12) break;
  }
  L.syncMeta(meta, run);
  L.recordRunEnd(meta, run, '2026-12-23');
  stats.trophies += L.checkTrophies(meta, run, { type: 'end' }).length;
  stats.runs++;
  if (run.won) stats.won++;
  if (run.endless) stats.endless = (stats.endless || 0) + 1;
  stats.maxPalier = Math.max(stats.maxPalier, run.palier);
}
test('méta cohérente', function () {
  assert.strictEqual(meta.runs, NRUNS);
  assert.ok(meta.bestPalier >= 1);
  var m2 = L.normalizeMeta(JSON.parse(JSON.stringify(meta)));
  assert.strictEqual(JSON.stringify(m2), JSON.stringify(meta));
  assert.ok(meta.board.length === 10 && meta.history.length === 30);
});
test('sauvegarde corrompue refusée', function () {
  assert.strictEqual(L.deserialize('{oups'), null);
  assert.strictEqual(L.deserialize('{"v":99}'), null);
});
test('contenu suffisant', function () {
  assert.ok(L.CHARMS.length >= 100, 'au moins 100 charmes');
  assert.ok(L.DECKS.length >= 8 && L.ENJEUX.length >= 8 && L.CHALLENGES.length >= 6);
  assert.ok(L.BOSSES.filter(function (b) { return b.final; }).length >= 3);
  L.CHARMS.forEach(function (d) { assert.ok(L.charmDesc(d, null, null).indexOf('{') < 0, d.id); });
});

console.log('Carré Magique : ' + passed + ' tests unitaires OK, ' + stats.runs + ' parties jouées (' + stats.won +
  ' gagnées, palier max ' + stats.maxPalier + ', ' + stats.hands + ' mains, ' + stats.actions + ' actions, ' + (stats.endless || 0) + ' en mode infini, ' +
  stats.packs + ' pochettes, ' + stats.rites + ' rites, ' + stats.privs + ' privilèges, ' + stats.skips + ' esquives, ' + Object.keys(meta.trophies).length + ' trophées).');
assert.ok(stats.won > 0 && stats.endless > 0, 'les chemins victoire / infini doivent être testés');
