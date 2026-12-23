/* Carré Magique — règles pures (aucun accès au DOM).
   Chargeable dans le navigateur (window.CarreLogic) ou dans Node via vm. */
(function (root) {
  'use strict';

  var VERSION = 1;
  var SUITS = ['♠', '♥', '♦', '♣'];
  var SUIT_NAMES = ['Pique', 'Cœur', 'Carreau', 'Trèfle'];
  var RANK_LABEL = { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
  var RANK_NAME = { 11: 'Valet', 12: 'Dame', 13: 'Roi', 14: 'As' };

  var BASE_HANDS = 4, BASE_DISCARDS = 3, BASE_HAND_SIZE = 8, MAX_CHARMS = 5, MAX_CONS = 2;
  var START_MONEY = 4, FINAL_PALIER = 8, MIN_DECK = 20;
  var TABLE_NAMES = ['Petite table', 'Grande table', 'Table du Boss'];
  var TABLE_MULT = [1, 1.5, 2];
  var TABLE_REWARD = [3, 4, 5];
  var PALIER_BASE = [300, 900, 2200, 4800, 9500, 17000, 30000, 52000];

  /* ---------- Mains ---------- */
  var HANDS = [
    { id: 'haute', name: 'Carte haute', chips: 5, mult: 1, lc: 10, lm: 1 },
    { id: 'paire', name: 'Paire', chips: 10, mult: 2, lc: 15, lm: 1 },
    { id: 'double', name: 'Double paire', chips: 20, mult: 2, lc: 20, lm: 1 },
    { id: 'brelan', name: 'Brelan', chips: 30, mult: 3, lc: 20, lm: 2 },
    { id: 'suite', name: 'Suite', chips: 30, mult: 4, lc: 30, lm: 3 },
    { id: 'couleur', name: 'Couleur', chips: 35, mult: 4, lc: 15, lm: 2 },
    { id: 'full', name: 'Full', chips: 40, mult: 4, lc: 25, lm: 2 },
    { id: 'carre', name: 'Carré', chips: 60, mult: 7, lc: 30, lm: 3 },
    { id: 'qflush', name: 'Quinte flush', chips: 100, mult: 8, lc: 40, lm: 4 }
  ];
  var HAND_BY_ID = {};
  HANDS.forEach(function (h, i) { h.rank = i; HAND_BY_ID[h.id] = h; });

  /* ---------- Sceaux (améliorations de cartes) & outils ---------- */
  var SEALS = {
    or: { name: "Sceau d'or", icon: '🟡', short: 'Or', desc: 'Carte en Or : +3 écus si elle est encore en main à la fin de la manche.' },
    verre: { name: 'Sceau de verre', icon: '🔷', short: 'Verre', desc: 'Carte de verre : ×2 Mult quand elle compte, 1 chance sur 4 de se briser.' },
    pierre: { name: 'Sceau de pierre', icon: '🪨', short: 'Pierre', desc: 'Carte de pierre : +50 Jetons, compte toujours, mais sans rang ni enseigne.' },
    bonus: { name: "Sceau d'ivoire", icon: '⚪', short: 'Ivoire', desc: 'Carte d’ivoire : +30 Jetons quand elle compte.' },
    mult: { name: 'Sceau de grenat', icon: '🔴', short: 'Grenat', desc: 'Carte de grenat : +4 Mult quand elle compte.' },
    acier: { name: "Sceau d'acier", icon: '⚙️', short: 'Acier', desc: 'Carte d’acier : ×1,5 Mult tant qu’elle reste en main.' },
    chance: { name: 'Sceau de fortune', icon: '🍀', short: 'Fortune', desc: 'Carte de fortune : 1 chance sur 5 de +20 Mult, 1 sur 15 de +20 écus.' }
  };
  var TOOLS = {
    gomme: { name: 'Gomme', icon: '🧽', desc: 'Retire définitivement une carte de votre paquet.', price: 3 },
    copiste: { name: 'Copiste', icon: '🖋️', desc: 'Ajoute à votre paquet une copie exacte d’une carte.', price: 5 }
  };
  var SEAL_PRICE = 4, GRIMOIRE_PRICE = 3;

  /* ---------- Boss ---------- */
  var BOSSES = [
    { id: 'eclipse', name: "L'Éclipse", icon: '🌑', min: 1, desc: 'Une enseigne est affaiblie : ses cartes ne comptent pas.' },
    { id: 'etau', name: "L'Étau", icon: '🗜️', min: 1, desc: '−1 carte en main.' },
    { id: 'metronome', name: 'Le Métronome', icon: '🎼', min: 1, desc: '−1 main pour cette manche.' },
    { id: 'masque', name: 'Le Masque', icon: '🎭', min: 2, desc: 'Les figures (V, D, R) sont affaiblies.' },
    { id: 'puritain', name: 'Le Puritain', icon: '⛪', min: 2, desc: 'Aucune défausse.' },
    { id: 'percepteur', name: 'Le Percepteur', icon: '🧾', min: 1, desc: 'Chaque défausse coûte 1 écu.' },
    { id: 'brouillard', name: 'Le Brouillard', icon: '🌫️', min: 2, desc: 'Une carte sur quatre est piochée face cachée.' },
    { id: 'colosse', name: 'Le Colosse', icon: '🗿', min: 3, desc: 'Score requis ×1,5.' },
    { id: 'lasse', name: 'Le Blasé', icon: '🥱', min: 3, desc: 'Rejouer un type de main déjà joué cette manche ne rapporte rien.' },
    { id: 'brume', name: 'La Brume', icon: '🌁', min: 4, desc: 'Les niveaux de mains sont ignorés (niveau 1).' },
    { id: 'quintette', name: 'Le Quintette', icon: '🖐️', min: 4, desc: 'Il faut jouer exactement 5 cartes.' }
  ];
  var BOSS_BY_ID = {};
  BOSSES.forEach(function (b) { BOSS_BY_ID[b.id] = b; });

  /* ---------- Charmes ---------- */
  var RARITY = {
    commun: { name: 'Commun', price: 4, w: 60 },
    rare: { name: 'Rare', price: 6, w: 30 },
    epique: { name: 'Épique', price: 9, w: 9 },
    legendaire: { name: 'Légendaire', price: 13, w: 2 }
  };
  function isFace(c) { return c.enh !== 'pierre' && c.r >= 11 && c.r <= 13; }
  function suitIs(c, s) { return c.enh !== 'pierre' && c.s === s; }

  var CHARMS = [
    { id: 'piece', name: 'Pièce fétiche', icon: '🪙', rar: 'commun', desc: '+4 Mult.',
      hand: function (c) { c.add('mult', 4); } },
    { id: 'rose', name: 'Rose écarlate', icon: '🌹', rar: 'commun', price: 5, desc: 'Chaque carte ♥ qui compte donne +3 Mult.',
      card: function (c, k) { if (suitIs(k, 1)) c.add('mult', 3); } },
    { id: 'lanterne', name: 'Lanterne ambrée', icon: '🏮', rar: 'commun', price: 5, desc: 'Chaque carte ♦ qui compte donne +3 Mult.',
      card: function (c, k) { if (suitIs(k, 2)) c.add('mult', 3); } },
    { id: 'corbeau', name: 'Plume de corbeau', icon: '🪶', rar: 'commun', price: 5, desc: 'Chaque carte ♠ qui compte donne +3 Mult.',
      card: function (c, k) { if (suitIs(k, 0)) c.add('mult', 3); } },
    { id: 'trefle', name: 'Trèfle à quatre feuilles', icon: '☘️', rar: 'commun', price: 5, desc: 'Chaque carte ♣ qui compte donne +3 Mult.',
      card: function (c, k) { if (suitIs(k, 3)) c.add('mult', 3); } },
    { id: 'jumelles', name: 'Jumelles', icon: '👯', rar: 'commun', desc: '+8 Mult si la main contient une Paire.',
      hand: function (c) { if (c.has('paire')) c.add('mult', 8); } },
    { id: 'graces', name: 'Trois Grâces', icon: '🔱', rar: 'commun', price: 5, desc: '+12 Mult si la main contient un Brelan.',
      hand: function (c) { if (c.has('brelan')) c.add('mult', 12); } },
    { id: 'escalier', name: 'Escalier', icon: '🪜', rar: 'commun', price: 5, desc: '+12 Mult si la main contient une Suite.',
      hand: function (c) { if (c.has('suite')) c.add('mult', 12); } },
    { id: 'palette', name: 'Palette', icon: '🎨', rar: 'commun', price: 5, desc: '+10 Mult si la main contient une Couleur.',
      hand: function (c) { if (c.has('couleur')) c.add('mult', 10); } },
    { id: 'chainon', name: 'Chaînon', icon: '⛓️', rar: 'commun', desc: '+80 Jetons si la main contient une Double paire.',
      hand: function (c) { if (c.has('double')) c.add('chips', 80); } },
    { id: 'portraits', name: 'Galerie de portraits', icon: '🖼️', rar: 'commun', price: 5, desc: 'Chaque figure (V, D, R) qui compte donne +30 Jetons.',
      card: function (c, k) { if (isFace(k)) c.add('chips', 30); } },
    { id: 'pairs', name: 'Nombres pairs', icon: '➗', rar: 'commun', desc: 'Chaque 2, 4, 6, 8 ou 10 qui compte donne +4 Mult.',
      card: function (c, k) { if (k.enh !== 'pierre' && k.r <= 10 && k.r % 2 === 0) c.add('mult', 4); } },
    { id: 'impairs', name: 'Nombres impairs', icon: '🔢', rar: 'commun', desc: 'Chaque As, 3, 5, 7 ou 9 qui compte donne +30 Jetons.',
      card: function (c, k) { if (k.enh !== 'pierre' && (k.r === 14 || (k.r <= 9 && k.r % 2 === 1))) c.add('chips', 30); } },
    { id: 'tirelire', name: 'Tirelire', icon: '🐷', rar: 'commun', price: 5, desc: '+3 écus à la fin de chaque manche.',
      roundEnd: function () { return 3; } },
    { id: 'brasier', name: 'Brasier', icon: '🔥', rar: 'commun', price: 5, v0: 0, desc: 'Gagne +3 Jetons par carte défaussée. (Actuel : +{v} Jetons)',
      discard: function (run, ch, cards) { ch.v += 3 * cards.length; },
      hand: function (c, ch) { if (ch.v > 0) c.add('chips', ch.v); } },
    { id: 'sablier', name: 'Sablier', icon: '⏳', rar: 'rare', v0: 0, desc: 'Gagne +1 Mult à chaque main jouée. (Actuel : +{v} Mult)',
      beforePlay: function (run, ch) { ch.v += 1; },
      hand: function (c, ch) { if (ch.v > 0) c.add('mult', ch.v); } },
    { id: 'feuille', name: 'Feuille morte', icon: '🍂', rar: 'commun', price: 5, desc: '+15 Mult si la main jouée contient 3 cartes ou moins.',
      hand: function (c) { if (c.played.length <= 3) c.add('mult', 15); } },
    { id: 'zen', name: 'Méditation', icon: '🧘', rar: 'commun', price: 5, desc: '+4 Mult par défausse restante.',
      hand: function (c) { if (c.run.discardsLeft > 0) c.add('mult', 4 * c.run.discardsLeft); } },
    { id: 'coffre', name: 'Coffre-fort', icon: '💰', rar: 'rare', desc: '+1 Mult par tranche de 5 écus possédés.',
      hand: function (c) { var n = Math.floor(Math.max(0, c.run.money) / 5); if (n > 0) c.add('mult', n); } },
    { id: 'cartouche', name: 'Dernière cartouche', icon: '🎯', rar: 'rare', price: 7, desc: '×3 Mult sur la dernière main de la manche.',
      hand: function (c) { if (c.isLast) c.add('xmult', 3); } },
    { id: 'manoir', name: 'Manoir', icon: '🏰', rar: 'rare', price: 7, desc: '×2 Mult si la main contient un Full.',
      hand: function (c) { if (c.has('full')) c.add('xmult', 2); } },
    { id: 'quatuor', name: 'Quatuor', icon: '🎻', rar: 'rare', price: 8, desc: '×3 Mult si la main contient un Carré.',
      hand: function (c) { if (c.has('carre')) c.add('xmult', 3); } },
    { id: 'couronne', name: 'Couronne', icon: '👑', rar: 'rare', price: 8, desc: 'Chaque Roi qui compte donne ×1,5 Mult.',
      card: function (c, k) { if (k.enh !== 'pierre' && k.r === 13) c.add('xmult', 1.5); } },
    { id: 'regente', name: 'Régente', icon: '👸', rar: 'rare', price: 7, desc: 'Chaque Dame gardée en main donne +13 Mult.',
      held: function (c, k) { if (k.enh !== 'pierre' && k.r === 12) c.add('mult', 13); } },
    { id: 'echo', name: 'Écho', icon: '🔁', rar: 'rare', price: 7, desc: 'Rejoue la première carte qui compte.' },
    { id: 'miroir', name: 'Miroir', icon: '🪞', rar: 'epique', desc: 'Rejoue chaque figure qui compte.', unlock: { palier: 2 } },
    { id: 'compas', name: 'Compas', icon: '🧭', rar: 'rare', price: 7, desc: 'Les Suites et les Couleurs peuvent se faire avec 4 cartes.', mods: { four: true } },
    { id: 'poche', name: 'Poche profonde', icon: '🎒', rar: 'rare', desc: '+1 carte en main.', mods: { handSize: 1 } },
    { id: 'gants', name: 'Gants de fer', icon: '🧤', rar: 'rare', price: 7, desc: '+1 main par manche.', mods: { hands: 1 } },
    { id: 'corbeille', name: 'Corbeille', icon: '🗑️', rar: 'commun', price: 5, desc: '+1 défausse par manche.', mods: { discards: 1 } },
    { id: 'banquier', name: 'Banquier', icon: '🏦', rar: 'rare', price: 7, desc: 'Plafond des intérêts porté à 10 écus.', mods: { interestCap: 10 } },
    { id: 'biblio', name: 'Bibliophile', icon: '📚', rar: 'rare', desc: '+2 Mult par Grimoire lu cette partie. (Actuel : +{g} Mult)',
      hand: function (c) { var n = 2 * (c.run.stats.grimoires || 0); if (n > 0) c.add('mult', n); } },
    { id: 'arcenciel', name: 'Arc-en-ciel', icon: '🌈', rar: 'epique', desc: '×3 Mult si les cartes jouées couvrent les 4 enseignes.',
      hand: function (c) {
        var s = {}; c.played.forEach(function (k) { if (k.enh !== 'pierre') s[k.s] = 1; });
        if (Object.keys(s).length === 4) c.add('xmult', 3);
      } },
    { id: 'lapidaire', name: 'Lapidaire', icon: '💎', rar: 'rare', desc: '×1,5 Mult si une carte scellée compte.',
      hand: function (c) { if (c.scoring.some(function (k) { return !!k.enh; })) c.add('xmult', 1.5); } },
    { id: 'horloge', name: 'Horloge', icon: '🕰️', rar: 'commun', price: 5, desc: '+20 Jetons par palier atteint. (Actuel : +{p} Jetons)',
      hand: function (c) { c.add('chips', 20 * c.run.palier); } },
    { id: 'diamantaire', name: 'Diamantaire', icon: '💠', rar: 'commun', price: 5, desc: 'Chaque carte ♦ qui compte rapporte 1 écu.',
      card: function (c, k) { if (suitIs(k, 2)) c.add('money', 1); } },
    { id: 'cartomancien', name: 'Cartomancien', icon: '🔮', rar: 'rare', desc: 'Crée un Grimoire aléatoire à la fin de chaque manche (s’il reste de la place).',
      roundEnd: function (run) {
        if (run.consumables.length < MAX_CONS) run.consumables.push({ kind: 'grimoire', hand: randomHandForGrimoire(run) });
        return 0;
      } },
    { id: 'gateau', name: 'Gâteau', icon: '🍰', rar: 'commun', v0: 20, desc: '+{v} Mult. Perd 1 Mult à chaque main jouée.',
      hand: function (c, ch) { if (ch.v > 0) c.add('mult', ch.v); },
      afterPlay: function (run, ch) { ch.v -= 1; return ch.v <= 0; } },
    { id: 'phenix', name: 'Phénix', icon: '🦅', rar: 'legendaire', v0: 1, unlock: { palier: 3 }, desc: 'Gagne ×0,5 Mult à chaque Boss vaincu. (Actuel : ×{v} Mult)',
      bossBeaten: function (run, ch) { ch.v += 0.5; },
      hand: function (c, ch) { if (ch.v > 1) c.add('xmult', ch.v); } },
    { id: 'alchimiste', name: 'Alchimiste', icon: '⚗️', rar: 'epique', unlock: { palier: 2 }, desc: 'Chaque carte scellée qui compte donne ×1,25 Mult.',
      card: function (c, k) { if (k.enh) c.add('xmult', 1.25); } },
    { id: 'marchand', name: 'Marchand ambulant', icon: '🛒', rar: 'rare', desc: '+1 article en boutique et relances moins chères (−1 écu).', mods: { shopSlots: 1, rerollDisc: 1 } },
    { id: 'oracle', name: 'Grand Oracle', icon: '👁️', rar: 'legendaire', unlock: { palier: 5 }, desc: '×2 Mult. Toutes les cartes jouées comptent.', mods: { allScore: true },
      hand: function (c) { c.add('xmult', 2); } },
    { id: 'midas', name: 'Main de Midas', icon: '✋', rar: 'epique', unlock: { palier: 4 }, desc: 'Les figures qui comptent deviennent des cartes en Or.' },
    { id: 'architecte', name: 'Architecte', icon: '📐', rar: 'epique', v0: 1, unlock: { palier: 2 }, desc: 'Gagne ×0,25 Mult à chaque Suite jouée. (Actuel : ×{v} Mult)',
      hand: function (c, ch) { if (c.has('suite')) ch.v += 0.25; if (ch.v > 1) c.add('xmult', ch.v); } },
    { id: 'pickpocket', name: 'Pickpocket', icon: '👛', rar: 'commun', desc: '+2 écus à chaque défausse de 5 cartes.',
      discard: function (run, ch, cards) { if (cards.length === 5) { run.money += 2; run.stats.ecus += 2; } } },
    { id: 'meteore', name: 'Météore', icon: '☄️', rar: 'rare', unlock: { wins: 1 }, desc: '+1 niveau à la main jouée si c’est la première main de la manche.',
      beforePlay: function (run, ch, info) { if (info.first) run.levels[info.type] = (run.levels[info.type] || 1) + 1; } },
    { id: 'duo', name: 'Duo d’As', icon: '🂡', rar: 'commun', desc: 'Chaque As qui compte donne +20 Jetons et +4 Mult.',
      card: function (c, k) { if (k.enh !== 'pierre' && k.r === 14) { c.add('chips', 20); c.add('mult', 4); } } }
  ];
  var CHARM_BY_ID = {};
  CHARMS.forEach(function (c) { if (!c.price) c.price = RARITY[c.rar].price; CHARM_BY_ID[c.id] = c; });

  /* ---------- RNG (mulberry32, état sérialisable) ---------- */
  function rnd(run) {
    var t = (run.rng = (run.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rint(run, n) { return Math.floor(rnd(run) * n); }
  function shuffle(run, a) {
    for (var i = a.length - 1; i > 0; i--) { var j = rint(run, i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------- Cartes ---------- */
  function rankValue(r) { return r === 14 ? 11 : r > 10 ? 10 : r; }
  function makeCard(s, r, enh, id) { return { id: id == null ? 0 : id, s: s, r: r, enh: enh || null }; }
  function cardName(c) {
    if (c.enh === 'pierre') return 'Carte de pierre';
    return (RANK_NAME[c.r] || String(c.r)) + ' de ' + SUIT_NAMES[c.s];
  }
  function getCard(run, id) {
    for (var i = 0; i < run.deck.length; i++) if (run.deck[i].id === id) return run.deck[i];
    return null;
  }

  /* ---------- Évaluation d'une main ---------- */
  function findStraight(cards, need) {
    var byR = {};
    cards.forEach(function (c) { if (!byR[c.r]) byR[c.r] = c; if (c.r === 14 && !byR[1]) byR[1] = c; });
    for (var top = 14; top >= need; top--) {
      var ok = true, out = [];
      for (var r = top; r > top - need; r--) { if (!byR[r]) { ok = false; break; } out.push(byR[r]); }
      if (ok) return out;
    }
    return null;
  }
  function evaluate(cards, opts) {
    opts = opts || {};
    var need = opts.four ? 4 : 5;
    var normal = cards.filter(function (c) { return c.enh !== 'pierre'; });
    var byRank = {}, bySuit = {};
    normal.forEach(function (c) {
      (byRank[c.r] = byRank[c.r] || []).push(c);
      (bySuit[c.s] = bySuit[c.s] || []).push(c);
    });
    var groups = Object.keys(byRank).map(function (k) { return byRank[k]; })
      .sort(function (a, b) { return b.length - a.length || b[0].r - a[0].r; });
    var g0 = groups[0] ? groups[0].length : 0, g1 = groups[1] ? groups[1].length : 0;
    var flush = null;
    Object.keys(bySuit).forEach(function (s) { if (bySuit[s].length >= need && (!flush || bySuit[s].length > flush.length)) flush = bySuit[s]; });
    var straight = normal.length >= need ? findStraight(normal, need) : null;
    var sflush = flush ? findStraight(flush, need) : null;
    var has = {
      haute: true, paire: g0 >= 2, double: (g0 >= 2 && g1 >= 2) || g0 >= 4, brelan: g0 >= 3,
      suite: !!straight, couleur: !!flush, full: g0 >= 3 && g1 >= 2, carre: g0 >= 4, qflush: !!sflush
    };
    var type, sc;
    if (sflush) { type = 'qflush'; sc = sflush.concat(flush); }
    else if (has.carre) { type = 'carre'; sc = groups[0]; }
    else if (has.full) { type = 'full'; sc = groups[0].concat(groups[1]); }
    else if (flush) { type = 'couleur'; sc = flush; }
    else if (straight) { type = 'suite'; sc = straight; }
    else if (has.brelan) { type = 'brelan'; sc = groups[0]; }
    else if (has.double && g1 >= 2) { type = 'double'; sc = groups[0].concat(groups[1]); }
    else if (has.paire) { type = 'paire'; sc = groups[0]; }
    else {
      type = 'haute'; sc = [];
      if (normal.length) {
        var best = normal[0];
        normal.forEach(function (c) { if (c.r > best.r) best = c; });
        sc = [best];
      }
    }
    var set = {};
    sc.forEach(function (c) { set[cards.indexOf(c)] = 1; });
    var scoring = cards.filter(function (c, i) { return set[i] || c.enh === 'pierre'; });
    var royal = type === 'qflush' && sflush[0].r === 14;
    return { type: type, scoring: scoring, has: has, royal: royal };
  }
  function handLabel(type, royal) { return royal ? 'Quinte royale' : HAND_BY_ID[type].name; }

  /* ---------- Modificateurs ---------- */
  function mods(run) {
    var m = { handSize: 0, hands: 0, discards: 0, interestCap: 5, shopSlots: 0, rerollDisc: 0, four: false, allScore: false };
    (run.charms || []).forEach(function (ch) {
      var d = CHARM_BY_ID[ch.id]; if (!d || !d.mods) return;
      var x = d.mods;
      if (x.handSize) m.handSize += x.handSize;
      if (x.hands) m.hands += x.hands;
      if (x.discards) m.discards += x.discards;
      if (x.interestCap) m.interestCap = Math.max(m.interestCap, x.interestCap);
      if (x.shopSlots) m.shopSlots += x.shopSlots;
      if (x.rerollDisc) m.rerollDisc += x.rerollDisc;
      if (x.four) m.four = true;
      if (x.allScore) m.allScore = true;
    });
    return m;
  }
  function hasCharm(run, id) { return run.charms.some(function (c) { return c.id === id; }); }
  function bossActive(run) { return run.round === 2 && !!run.boss && (run.phase === 'play'); }
  function bossIs(run, id) { return bossActive(run) && run.boss.id === id; }
  function handSize(run) { return Math.max(1, BASE_HAND_SIZE + mods(run).handSize - (bossIs(run, 'etau') ? 1 : 0)); }
  function isDebuffed(run, c) {
    if (!bossActive(run) || c.enh === 'pierre') return false;
    if (run.boss.id === 'eclipse' && c.s === run.boss.suit) return true;
    if (run.boss.id === 'masque' && isFace(c)) return true;
    return false;
  }
  function handBase(run, type) {
    var h = HAND_BY_ID[type];
    var lvl = bossIs(run, 'brume') ? 1 : (run.levels[type] || 1);
    return { chips: h.chips + h.lc * (lvl - 1), mult: h.mult + h.lm * (lvl - 1), level: lvl };
  }

  /* ---------- Calcul du score ---------- */
  function scorePlay(run, cards, held, opts) {
    opts = opts || {};
    var m = mods(run);
    var ev = evaluate(cards, { four: m.four });
    var base = handBase(run, ev.type);
    var chips = base.chips, mult = base.mult;
    var events = [];
    var scoring = m.allScore ? cards.slice() : ev.scoring;
    var src = null;
    function add(kind, amt) {
      if (kind === 'chips') chips += amt;
      else if (kind === 'mult') mult += amt;
      else if (kind === 'xmult') mult *= amt;
      else if (kind === 'money') { run.money += amt; run.stats.ecus += amt; }
      events.push({ kind: kind, amt: amt, src: src, chips: chips, mult: mult });
    }
    var ctx = {
      run: run, type: ev.type, has: function (t) { return !!ev.has[t]; },
      played: cards, scoring: scoring, held: held, isLast: !!opts.isLast, add: add
    };
    var out = { type: ev.type, royal: ev.royal, name: handLabel(ev.type, ev.royal), level: base.level,
      baseChips: base.chips, baseMult: base.mult, scoringIds: scoring.map(function (c) { return c.id; }), events: events, lasse: false };
    if (opts.lasse) {
      out.lasse = true; out.chips = 0; out.mult = 0; out.total = 0;
      events.push({ kind: 'lasse', src: null, chips: 0, mult: 0 });
      return out;
    }
    var echo = hasCharm(run, 'echo'), miroir = hasCharm(run, 'miroir');
    var firstDone = false;
    scoring.forEach(function (c) {
      if (isDebuffed(run, c)) { src = { card: c.id }; events.push({ kind: 'debuff', src: src, chips: chips, mult: mult }); return; }
      var reps = 1;
      if (echo && !firstDone) reps++;
      if (miroir && isFace(c)) reps++;
      firstDone = true;
      for (var r = 0; r < reps; r++) {
        src = { card: c.id };
        if (r > 0) events.push({ kind: 'retrigger', src: src, chips: chips, mult: mult });
        add('chips', c.enh === 'pierre' ? 50 : rankValue(c.r));
        if (c.enh === 'bonus') add('chips', 30);
        if (c.enh === 'mult') add('mult', 4);
        if (c.enh === 'verre') add('xmult', 2);
        if (c.enh === 'chance') {
          if (rnd(run) < 1 / 5) add('mult', 20);
          if (rnd(run) < 1 / 15) add('money', 20);
        }
        run.charms.forEach(function (ch, i) {
          var d = CHARM_BY_ID[ch.id];
          if (d && d.card) { src = { charm: i, card: c.id }; d.card(ctx, c, ch); }
        });
      }
    });
    held.forEach(function (c) {
      if (isDebuffed(run, c)) return;
      src = { held: c.id };
      if (c.enh === 'acier') add('xmult', 1.5);
      run.charms.forEach(function (ch, i) {
        var d = CHARM_BY_ID[ch.id];
        if (d && d.held) { src = { charm: i, held: c.id }; d.held(ctx, c, ch); }
      });
    });
    run.charms.forEach(function (ch, i) {
      var d = CHARM_BY_ID[ch.id];
      if (d && d.hand) { src = { charm: i }; d.hand(ctx, ch); }
    });
    out.chips = chips; out.mult = mult;
    out.total = Math.floor(chips * mult + 1e-9);
    return out;
  }

  /* ---------- Partie ---------- */
  function targetFor(palier, round, bossId) {
    var base;
    if (palier <= PALIER_BASE.length) base = PALIER_BASE[palier - 1];
    else base = PALIER_BASE[PALIER_BASE.length - 1] * Math.pow(1.7, palier - PALIER_BASE.length);
    var t = base * TABLE_MULT[round];
    if (round === 2 && bossId === 'colosse') t *= 1.5;
    if (t > 10000) { var p = Math.pow(10, Math.floor(Math.log10(t)) - 2); t = Math.round(t / p) * p; }
    return Math.round(t);
  }
  function isUnlocked(def, meta) {
    if (!def.unlock) return true;
    meta = meta || {};
    if (def.unlock.palier && (meta.bestPalier || 0) >= def.unlock.palier) return true;
    if (def.unlock.wins && (meta.wins || 0) >= def.unlock.wins) return true;
    return false;
  }
  function unlockText(def) {
    if (!def.unlock) return '';
    if (def.unlock.palier) return 'Atteindre le palier ' + def.unlock.palier;
    if (def.unlock.wins) return 'Gagner une partie';
    return '';
  }

  function newRun(seed, meta) {
    seed = (seed == null ? Math.floor(Math.random() * 4294967295) : seed) >>> 0;
    var run = {
      v: VERSION, seed: seed, rng: seed, palier: 1, round: 0, phase: 'select', endless: false, won: false,
      money: START_MONEY, deck: [], drawPile: [], hand: [], hidden: {}, nextId: 1,
      handsLeft: BASE_HANDS, discardsLeft: BASE_DISCARDS, score: 0, target: 0, boss: null, bossesSeen: [],
      charms: [], consumables: [], levels: {}, handPlays: {}, typesPlayed: [],
      shop: null, pending: null, reward: null, seen: [],
      pool: CHARMS.filter(function (c) { return isUnlocked(c, meta); }).map(function (c) { return c.id; }),
      stats: { handsPlayed: 0, discards: 0, bestHand: 0, bestHandName: '', ecus: 0, charmsBought: 0, grimoires: 0, cardsPlayed: 0, rounds: 0 },
      log: []
    };
    HANDS.forEach(function (h) { run.levels[h.id] = 1; run.handPlays[h.id] = 0; });
    for (var s = 0; s < 4; s++) for (var r = 2; r <= 14; r++) run.deck.push(makeCard(s, r, null, run.nextId++));
    pickBoss(run);
    run.target = targetFor(1, 0);
    return run;
  }
  function pickBoss(run) {
    var avail = BOSSES.filter(function (b) { return b.min <= run.palier && run.bossesSeen.indexOf(b.id) < 0; });
    if (!avail.length) { run.bossesSeen = []; avail = BOSSES.filter(function (b) { return b.min <= run.palier; }); }
    var b = avail[rint(run, avail.length)];
    run.bossesSeen.push(b.id);
    run.boss = { id: b.id, suit: b.id === 'eclipse' ? rint(run, 4) : null };
  }
  function bossInfo(run) {
    if (!run.boss) return null;
    var b = BOSS_BY_ID[run.boss.id];
    var desc = b.desc;
    if (b.id === 'eclipse' && run.boss.suit != null) desc = 'Les cartes ' + SUITS[run.boss.suit] + ' (' + SUIT_NAMES[run.boss.suit] + ') sont affaiblies : elles ne comptent pas.';
    return { id: b.id, name: b.name, icon: b.icon, desc: desc };
  }

  function draw(run) {
    var hs = handSize(run);
    while (run.hand.length < hs && run.drawPile.length) {
      var id = run.drawPile.pop();
      run.hand.push(id);
      if (bossIs(run, 'brouillard') && rnd(run) < 0.25) run.hidden[id] = 1;
    }
  }
  function fail(msg) { return { ok: false, msg: msg }; }

  function startTable(run) {
    if (run.phase !== 'select') return fail('Pas maintenant.');
    var m = mods(run);
    run.phase = 'play';
    run.score = 0;
    run.typesPlayed = [];
    run.hidden = {};
    run.target = targetFor(run.palier, run.round, run.boss && run.boss.id);
    run.handsLeft = Math.max(1, BASE_HANDS + m.hands - (bossIs(run, 'metronome') ? 1 : 0));
    run.discardsLeft = bossIs(run, 'puritain') ? 0 : BASE_DISCARDS + m.discards;
    run.drawPile = shuffle(run, run.deck.map(function (c) { return c.id; }));
    run.hand = [];
    draw(run);
    return { ok: true };
  }

  function validateSelection(run, ids) {
    if (run.phase !== 'play') return 'Pas maintenant.';
    if (!ids || !ids.length) return 'Sélectionnez au moins une carte.';
    if (ids.length > 5) return '5 cartes maximum.';
    var seen = {};
    for (var i = 0; i < ids.length; i++) {
      if (run.hand.indexOf(ids[i]) < 0 || seen[ids[i]]) return 'Sélection invalide.';
      seen[ids[i]] = 1;
    }
    return null;
  }

  function previewHand(run, ids) {
    var cards = ids.map(function (id) { return getCard(run, id); }).filter(Boolean);
    if (!cards.length) return null;
    var ev = evaluate(cards, { four: mods(run).four });
    var b = handBase(run, ev.type);
    return { type: ev.type, name: handLabel(ev.type, ev.royal), level: b.level, chips: b.chips, mult: b.mult };
  }

  function play(run, ids) {
    var err = validateSelection(run, ids);
    if (err) return fail(err);
    if (bossIs(run, 'quintette') && ids.length !== 5) return fail('Le Quintette exige exactement 5 cartes.');
    var cards = ids.map(function (id) { return getCard(run, id); });
    var held = run.hand.filter(function (id) { return ids.indexOf(id) < 0; }).map(function (id) { return getCard(run, id); });
    var m = mods(run);
    var pre = evaluate(cards, { four: m.four });
    var first = run.typesPlayed.length === 0;
    var isLast = run.handsLeft === 1;
    run.charms.forEach(function (ch) {
      var d = CHARM_BY_ID[ch.id];
      if (d && d.beforePlay) d.beforePlay(run, ch, { type: pre.type, first: first });
    });
    ids.forEach(function (id) { delete run.hidden[id]; });
    var lasse = bossIs(run, 'lasse') && run.typesPlayed.indexOf(pre.type) >= 0;
    var played = cards.map(function (c) { return { id: c.id, s: c.s, r: c.r, enh: c.enh }; });
    var res = scorePlay(run, cards, held, { isLast: isLast, lasse: lasse });
    run.score += res.total;
    run.handsLeft -= 1;
    run.typesPlayed.push(res.type);
    run.handPlays[res.type] = (run.handPlays[res.type] || 0) + 1;
    run.stats.handsPlayed++;
    run.stats.cardsPlayed += cards.length;
    if (res.total > run.stats.bestHand) { run.stats.bestHand = res.total; run.stats.bestHandName = res.name; }
    // effets après coup
    var removedCharms = [];
    for (var i = run.charms.length - 1; i >= 0; i--) {
      var ch = run.charms[i], d = CHARM_BY_ID[ch.id];
      if (d && d.afterPlay && d.afterPlay(run, ch)) { removedCharms.push(ch.id); run.charms.splice(i, 1); }
    }
    var scoredSet = {};
    if (!res.lasse) res.scoringIds.forEach(function (id) { scoredSet[id] = 1; });
    if (hasCharm(run, 'midas')) cards.forEach(function (c) { if (scoredSet[c.id] && isFace(c) && !isDebuffed(run, c)) c.enh = 'or'; });
    var broken = [];
    cards.forEach(function (c) {
      if (c.enh === 'verre' && scoredSet[c.id] && !isDebuffed(run, c) && run.deck.length > MIN_DECK && rnd(run) < 0.25) broken.push(c.id);
    });
    run.deck = run.deck.filter(function (c) { return broken.indexOf(c.id) < 0; });
    run.hand = run.hand.filter(function (id) { return ids.indexOf(id) < 0; });
    var roundWon = run.score >= run.target;
    var over = false;
    if (roundWon) finishRound(run);
    else {
      draw(run);
      if (run.handsLeft <= 0 || run.hand.length === 0) { over = true; run.phase = 'over'; }
    }
    res.ok = true;
    res.played = played;
    res.broken = broken;
    res.removedCharms = removedCharms;
    res.roundWon = roundWon;
    res.over = over;
    return res;
  }

  function discard(run, ids) {
    var err = validateSelection(run, ids);
    if (err) return fail(err);
    if (run.discardsLeft <= 0) return fail('Plus de défausses.');
    if (bossIs(run, 'percepteur')) {
      if (run.money < 1) return fail('Le Percepteur exige 1 écu par défausse.');
      run.money -= 1;
    }
    var cards = ids.map(function (id) { return getCard(run, id); });
    run.discardsLeft--;
    run.stats.discards++;
    run.charms.forEach(function (ch) {
      var d = CHARM_BY_ID[ch.id];
      if (d && d.discard) d.discard(run, ch, cards);
    });
    ids.forEach(function (id) { delete run.hidden[id]; });
    run.hand = run.hand.filter(function (id) { return ids.indexOf(id) < 0; });
    draw(run);
    if (run.hand.length === 0) run.phase = 'over';
    return { ok: true, ids: ids.slice() };
  }

  function sortHand(run, mode) {
    var cs = run.hand.map(function (id) { return getCard(run, id); });
    cs.sort(function (a, b) {
      var ar = a.enh === 'pierre' ? 0 : a.r, br = b.enh === 'pierre' ? 0 : b.r;
      if (mode === 'suit') return (a.s - b.s) || (br - ar) || (a.id - b.id);
      return (br - ar) || (a.s - b.s) || (a.id - b.id);
    });
    run.hand = cs.map(function (c) { return c.id; });
    return { ok: true };
  }

  function finishRound(run) {
    var m = mods(run);
    var lines = [];
    lines.push({ label: TABLE_NAMES[run.round] + ' remportée', amt: TABLE_REWARD[run.round] });
    if (run.handsLeft > 0) lines.push({ label: 'Mains restantes (' + run.handsLeft + ')', amt: run.handsLeft });
    var interest = Math.min(Math.floor(Math.max(0, run.money) / 5), m.interestCap);
    if (interest > 0) lines.push({ label: 'Intérêts (1 par 5 écus, max ' + m.interestCap + ')', amt: interest });
    var gold = 0;
    run.hand.forEach(function (id) { var c = getCard(run, id); if (c && c.enh === 'or') gold += 3; });
    if (gold) lines.push({ label: 'Cartes en Or gardées', amt: gold });
    run.charms.forEach(function (ch) {
      var d = CHARM_BY_ID[ch.id];
      if (d && d.roundEnd) { var g = d.roundEnd(run, ch); if (g) lines.push({ label: d.name, amt: g }); }
    });
    if (run.round === 2) run.charms.forEach(function (ch) { var d = CHARM_BY_ID[ch.id]; if (d && d.bossBeaten) d.bossBeaten(run, ch); });
    var total = lines.reduce(function (a, l) { return a + l.amt; }, 0);
    run.reward = { lines: lines, total: total, score: run.score, target: run.target, palier: run.palier, round: run.round };
    run.stats.rounds++;
    run.phase = 'result';
  }

  function cashOut(run) {
    if (run.phase !== 'result' || !run.reward) return fail('Pas maintenant.');
    run.money += run.reward.total;
    run.stats.ecus += run.reward.total;
    var wasBoss = run.round === 2;
    var finishedPalier = run.palier;
    run.reward = null;
    run.score = 0;
    run.hand = []; run.drawPile = []; run.hidden = {};
    if (wasBoss) {
      run.palier++;
      run.round = 0;
      pickBoss(run);
    } else run.round++;
    run.target = targetFor(run.palier, run.round, run.boss && run.boss.id);
    if (wasBoss && finishedPalier === FINAL_PALIER && !run.endless) {
      run.won = true;
      run.phase = 'won';
      return { ok: true, won: true };
    }
    run.phase = 'shop';
    genShop(run);
    return { ok: true };
  }

  function continueEndless(run) {
    if (run.phase !== 'won') return fail('Pas maintenant.');
    run.endless = true;
    run.phase = 'shop';
    genShop(run);
    return { ok: true };
  }

  /* ---------- Boutique ---------- */
  var GRIM_WEIGHTS = { haute: 6, paire: 12, double: 12, brelan: 11, suite: 9, couleur: 9, full: 8, carre: 5, qflush: 3 };
  function randomHandForGrimoire(run) {
    var tot = 0; HANDS.forEach(function (h) { tot += GRIM_WEIGHTS[h.id]; });
    var x = rnd(run) * tot;
    for (var i = 0; i < HANDS.length; i++) { x -= GRIM_WEIGHTS[HANDS[i].id]; if (x < 0) return HANDS[i].id; }
    return 'paire';
  }
  function pickCharmOffer(run, exclude) {
    var owned = {};
    run.charms.forEach(function (c) { owned[c.id] = 1; });
    exclude.forEach(function (id) { owned[id] = 1; });
    var pool = run.pool.filter(function (id) { return !owned[id] && CHARM_BY_ID[id]; });
    if (!pool.length) return null;
    var tot = 0;
    pool.forEach(function (id) { tot += RARITY[CHARM_BY_ID[id].rar].w; });
    var x = rnd(run) * tot;
    for (var i = 0; i < pool.length; i++) { x -= RARITY[CHARM_BY_ID[pool[i]].rar].w; if (x < 0) return pool[i]; }
    return pool[pool.length - 1];
  }
  function makeConsumableOffer(run) {
    var x = rnd(run);
    if (x < 0.55) return { kind: 'grimoire', hand: randomHandForGrimoire(run), price: GRIMOIRE_PRICE };
    if (x < 0.9) {
      var keys = Object.keys(SEALS);
      return { kind: 'seal', seal: keys[rint(run, keys.length)], price: SEAL_PRICE };
    }
    var t = rnd(run) < 0.5 ? 'gomme' : 'copiste';
    return { kind: 'tool', tool: t, price: TOOLS[t].price };
  }
  function fillOffers(run) {
    var m = mods(run);
    var offers = [], ids = [];
    var n = 2 + m.shopSlots;
    for (var i = 0; i < n; i++) {
      var id = pickCharmOffer(run, ids);
      if (id) { ids.push(id); offers.push({ kind: 'charm', id: id, price: CHARM_BY_ID[id].price }); if (run.seen.indexOf(id) < 0) run.seen.push(id); }
      else offers.push(makeConsumableOffer(run));
    }
    offers.push(makeConsumableOffer(run));
    offers.push(makeConsumableOffer(run));
    return offers;
  }
  function genShop(run) {
    var m = mods(run);
    run.shop = { offers: fillOffers(run), rerollCost: Math.max(1, 4 - m.rerollDisc), rerolls: 0 };
  }
  function reroll(run) {
    if (run.phase !== 'shop' || !run.shop) return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
    if (run.money < run.shop.rerollCost) return fail('Pas assez d’écus.');
    run.money -= run.shop.rerollCost;
    run.shop.rerolls++;
    run.shop.rerollCost++;
    run.shop.offers = fillOffers(run);
    return { ok: true };
  }
  function sellValue(ch) { var d = CHARM_BY_ID[ch.id]; return Math.max(1, Math.floor((d ? d.price : 2) / 2)); }

  function buy(run, idx, opts) {
    opts = opts || {};
    if (run.phase !== 'shop' || !run.shop) return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
    var o = run.shop.offers[idx];
    if (!o || o.sold) return fail('Article indisponible.');
    if (run.money < o.price) return fail('Pas assez d’écus.');
    if (o.kind === 'charm') {
      if (run.charms.length >= MAX_CHARMS) return fail('Emplacements de charmes pleins : vendez-en un.');
      var d = CHARM_BY_ID[o.id];
      run.charms.push({ id: o.id, v: d.v0 || 0 });
      run.stats.charmsBought++;
    } else if (o.kind === 'grimoire') {
      if (opts.use) levelUp(run, o.hand);
      else {
        if (run.consumables.length >= MAX_CONS) return fail('Emplacements pleins : utilisez le grimoire directement.');
        run.consumables.push({ kind: 'grimoire', hand: o.hand });
      }
    } else {
      if (o.kind === 'tool' && o.tool === 'gomme' && run.deck.length <= MIN_DECK) return fail('Votre paquet est déjà trop mince.');
      var ids = shuffle(run, run.deck.map(function (c) { return c.id; })).slice(0, 6);
      run.pending = { kind: o.kind, seal: o.seal || null, tool: o.tool || null, choices: ids, price: o.price, offer: idx };
    }
    run.money -= o.price;
    o.sold = true;
    return { ok: true, offer: o };
  }
  function applyPending(run, cardId) {
    var p = run.pending;
    if (!p) return fail('Rien à appliquer.');
    if (p.choices.indexOf(cardId) < 0) return fail('Carte invalide.');
    var c = getCard(run, cardId);
    if (!c) return fail('Carte introuvable.');
    if (p.kind === 'seal') c.enh = p.seal;
    else if (p.tool === 'gomme') {
      if (run.deck.length <= MIN_DECK) return fail('Paquet trop mince.');
      run.deck = run.deck.filter(function (k) { return k.id !== cardId; });
    } else if (p.tool === 'copiste') {
      run.deck.push(makeCard(c.s, c.r, c.enh, run.nextId++));
    }
    run.pending = null;
    return { ok: true, card: { id: c.id, s: c.s, r: c.r, enh: c.enh } };
  }
  function cancelPending(run) {
    var p = run.pending;
    if (!p) return fail('Rien à annuler.');
    run.money += p.price;
    if (run.shop && run.shop.offers[p.offer]) run.shop.offers[p.offer].sold = false;
    run.pending = null;
    return { ok: true };
  }
  function sell(run, idx) {
    if (run.phase !== 'shop' && run.phase !== 'play' && run.phase !== 'select') return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
    var ch = run.charms[idx];
    if (!ch) return fail('Aucun charme ici.');
    var v = sellValue(ch);
    run.money += v;
    run.charms.splice(idx, 1);
    return { ok: true, value: v };
  }
  function levelUp(run, hand) {
    run.levels[hand] = (run.levels[hand] || 1) + 1;
    run.stats.grimoires++;
  }
  function useConsumable(run, idx) {
    if (['play', 'shop', 'select'].indexOf(run.phase) < 0) return fail('Pas maintenant.');
    var c = run.consumables[idx];
    if (!c) return fail('Rien ici.');
    if (c.kind === 'grimoire') levelUp(run, c.hand);
    run.consumables.splice(idx, 1);
    return { ok: true, hand: c.hand, level: run.levels[c.hand] };
  }
  function sellConsumable(run, idx) {
    if (['play', 'shop', 'select'].indexOf(run.phase) < 0) return fail('Pas maintenant.');
    if (!run.consumables[idx]) return fail('Rien ici.');
    run.consumables.splice(idx, 1);
    run.money += 1;
    return { ok: true, value: 1 };
  }
  function leaveShop(run) {
    if (run.phase !== 'shop') return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
    run.shop = null;
    run.phase = 'select';
    return { ok: true };
  }

  /* ---------- Descriptions ---------- */
  function fmtX(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }
  function charmDesc(def, ch, run) {
    var v = ch ? ch.v : def.v0 || 0;
    return def.desc
      .replace('{v}', fmtX(v))
      .replace('{g}', String(2 * (run ? run.stats.grimoires || 0 : 0)))
      .replace('{p}', String(20 * (run ? run.palier : 1)));
  }
  function offerInfo(o) {
    if (o.kind === 'charm') { var d = CHARM_BY_ID[o.id]; return { name: d.name, icon: d.icon, desc: charmDesc(d, null, null), rar: d.rar }; }
    if (o.kind === 'grimoire') { var h = HAND_BY_ID[o.hand]; return { name: 'Grimoire : ' + h.name, icon: '📖', desc: '+1 niveau à « ' + h.name + ' » (+' + h.lc + ' Jetons, +' + h.lm + ' Mult).' }; }
    if (o.kind === 'seal') { var s = SEALS[o.seal]; return { name: s.name, icon: s.icon, desc: s.desc + ' À appliquer sur une carte au choix.' }; }
    var t = TOOLS[o.tool]; return { name: t.name, icon: t.icon, desc: t.desc };
  }

  /* ---------- Sauvegarde & méta ---------- */
  function serialize(run) { return JSON.stringify(run); }
  function deserialize(str) {
    try {
      var r = typeof str === 'string' ? JSON.parse(str) : str;
      if (!r || r.v !== VERSION || !Array.isArray(r.deck) || !Array.isArray(r.hand) || typeof r.phase !== 'string') return null;
      if (!r.stats) return null;
      r.charms = (r.charms || []).filter(function (c) { return CHARM_BY_ID[c.id]; });
      return r;
    } catch (e) { return null; }
  }
  function defaultMeta() {
    return { v: VERSION, bestPalier: 0, runs: 0, wins: 0, discovered: {}, bestHand: 0, bestHandName: '', handsPlayed: 0, ecus: 0,
      settings: { sound: true, fast: false } };
  }
  function normalizeMeta(m) {
    var d = defaultMeta();
    if (!m || typeof m !== 'object') return d;
    Object.keys(d).forEach(function (k) { if (m[k] == null) m[k] = d[k]; });
    if (typeof m.settings !== 'object') m.settings = d.settings;
    if (typeof m.discovered !== 'object') m.discovered = {};
    return m;
  }
  /* Synchronise la méta avec l'état de la partie. Renvoie true si un record tombe. */
  function syncMeta(meta, run) {
    var record = false;
    if (run.palier > meta.bestPalier && run.phase !== 'over') { meta.bestPalier = run.palier; record = true; }
    if (run.phase === 'over' && run.palier > meta.bestPalier) { meta.bestPalier = run.palier; record = true; }
    run.seen.forEach(function (id) { meta.discovered[id] = true; });
    run.charms.forEach(function (c) { meta.discovered[c.id] = true; });
    if (run.stats.bestHand > meta.bestHand) { meta.bestHand = run.stats.bestHand; meta.bestHandName = run.stats.bestHandName; }
    return record;
  }
  function recordRunEnd(meta, run) {
    meta.runs++;
    if (run.won) meta.wins++;
    meta.handsPlayed += run.stats.handsPlayed;
    meta.ecus += run.stats.ecus;
    syncMeta(meta, run);
  }

  var L = {
    VERSION: VERSION, SUITS: SUITS, SUIT_NAMES: SUIT_NAMES, RANK_LABEL: RANK_LABEL, HANDS: HANDS, HAND_BY_ID: HAND_BY_ID,
    CHARMS: CHARMS, CHARM_BY_ID: CHARM_BY_ID, RARITY: RARITY, SEALS: SEALS, TOOLS: TOOLS, BOSSES: BOSSES,
    TABLE_NAMES: TABLE_NAMES, FINAL_PALIER: FINAL_PALIER, MAX_CHARMS: MAX_CHARMS, MAX_CONS: MAX_CONS,
    rankValue: rankValue, makeCard: makeCard, cardName: cardName, getCard: getCard, isFace: isFace,
    evaluate: evaluate, scorePlay: scorePlay, previewHand: previewHand, handBase: handBase, handLabel: handLabel,
    mods: mods, handSize: handSize, isDebuffed: isDebuffed, bossActive: bossActive, bossInfo: bossInfo, targetFor: targetFor,
    newRun: newRun, startTable: startTable, play: play, discard: discard, sortHand: sortHand, cashOut: cashOut,
    continueEndless: continueEndless, reroll: reroll, buy: buy, applyPending: applyPending, cancelPending: cancelPending,
    sell: sell, sellValue: sellValue, useConsumable: useConsumable, sellConsumable: sellConsumable, leaveShop: leaveShop,
    charmDesc: charmDesc, offerInfo: offerInfo, isUnlocked: isUnlocked, unlockText: unlockText,
    serialize: serialize, deserialize: deserialize, defaultMeta: defaultMeta, normalizeMeta: normalizeMeta,
    syncMeta: syncMeta, recordRunEnd: recordRunEnd, rnd: rnd
  };
  root.CarreLogic = L;
  if (typeof module !== 'undefined' && module.exports) module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);
