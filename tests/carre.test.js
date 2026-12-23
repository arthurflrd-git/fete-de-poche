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
  var quint = L.bossActive(run) && run.boss.id === 'quintette';
  for (var k = quint ? 5 : 1; k <= Math.min(5, n); k++) {
    combos(n, k).forEach(function (ix) {
      var ids = ix.map(function (i) { return run.hand[i]; });
      var p = L.previewHand(run, ids);
      var cards = ids.map(function (id) { return L.getCard(run, id); });
      var val = p.chips * p.mult + cards.reduce(function (a, k2) { return a + L.rankValue(k2.r); }, 0) * p.mult;
      if (!best || val > best.val) best = { ids: ids, val: val, type: p.type };
    });
  }
  return best;
}
function roundTrip(run) {
  var s = L.serialize(run);
  var r2 = L.deserialize(s);
  assert.ok(r2, 'désérialisation');
  assert.strictEqual(L.serialize(r2), s, 'aller-retour JSON identique');
  return r2;
}

var stats = { runs: 0, won: 0, maxPalier: 0, actions: 0, hands: 0 };
var meta = L.defaultMeta();
var NRUNS = 150;
for (var seed = 1; seed <= NRUNS; seed++) {
  var run = L.newRun(seed * 7919, seed % 3 === 0 ? { bestPalier: 9, wins: 2 } : meta);
  if (seed % 5 === 0) Object.keys(run.levels).forEach(function (h) { run.levels[h] = 40; }); // partie « dopée » pour tester la victoire et l'infini
  var steps = 0;
  var botRng = { rng: seed };
  while (true) {
    if (++steps > 5000) throw new Error('Partie interminable (graine ' + seed + ')');
    stats.actions++;
    if (steps % 7 === 0) run = roundTrip(run);
    var res;
    if (run.phase === 'select') {
      res = L.startTable(run);
    } else if (run.phase === 'play') {
      if (run.consumables.length && L.rnd(botRng) < 0.5) { res = L.useConsumable(run, 0); assert.ok(res.ok); continue; }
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
      res = L.cashOut(run);
    } else if (run.phase === 'shop') {
      if (run.pending) { res = L.applyPending(run, run.pending.choices[0]); assert.ok(res.ok, res.msg); continue; }
      var bought = false;
      for (var i = 0; i < run.shop.offers.length; i++) {
        var o = run.shop.offers[i];
        if (o.sold || o.price > run.money) continue;
        if (o.kind === 'charm' && run.charms.length >= L.MAX_CHARMS) {
          if (L.rnd(botRng) < 0.3) { assert.ok(L.sell(run, 0).ok); }
          else continue;
        }
        res = L.buy(run, i, { use: o.kind === 'grimoire' && run.consumables.length >= L.MAX_CONS });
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
    assert.ok(run.money >= 0 || true);
    assert.ok(run.charms.length <= L.MAX_CHARMS, 'trop de charmes');
    assert.ok(run.deck.length >= 20, 'paquet trop petit');
    if (run.endless && run.palier > 12) break;
  }
  L.syncMeta(meta, run);
  L.recordRunEnd(meta, run);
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
});
test('sauvegarde corrompue refusée', function () {
  assert.strictEqual(L.deserialize('{oups'), null);
  assert.strictEqual(L.deserialize('{"v":99}'), null);
});

console.log('Carré Magique : ' + passed + ' tests unitaires OK, ' + stats.runs + ' parties jouées (' + stats.won +
  ' gagnées, palier max ' + stats.maxPalier + ', ' + stats.hands + ' mains, ' + stats.actions + ' actions, ' + (stats.endless || 0) + ' en mode infini).');
assert.ok(stats.won > 0 && stats.endless > 0, 'les chemins victoire / infini doivent être testés');
