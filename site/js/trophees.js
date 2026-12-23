/* Fête de poche — trophées et chapeaux (sauvegarde locale, propre à chaque téléphone).
 * Aucun compte : tout est dans localStorage['fdp-stats'] (version 1). Les anciens profils n'ont pas cette
 * clé : on part de zéro sans rien casser. Sans DOM (testable dans Node avec un faux stockage).
 *
 *   Trophees.init(storage?)          storage = objet {getItem,setItem} (défaut : localStorage)
 *   Trophees.stats                   statistiques courantes
 *   Trophees.recordRound({gid, rank, n, mode, team})   fin d'un jeu  → [badges nouvellement gagnés]
 *   Trophees.recordFinal({mode, rank, n, teamWon, stars}) fin d'une soirée / d'un plateau → [badges]
 *   Trophees.recordBest(key, value)  meilleur score (ex. 'eclair') → [badges]
 *   Trophees.list()                  [{id, n, desc, ico, hat, done, cur, max}]
 *   Trophees.hats()                  ids des chapeaux débloqués
 */
(function (global) {
  'use strict';
  var KEY = 'fdp-stats';
  var BADGES = [
    { id: 'premier', n: 'Première fête', desc: 'Jouer à un jeu', ico: '🎈', hat: 'cotillon', stat: 'games', max: 1 },
    { id: 'gagnant', n: 'Premier sacre', desc: 'Gagner un jeu', ico: '👑', hat: 'couronne', stat: 'wins', max: 1 },
    { id: 'podium', n: 'Abonné au podium', desc: 'Finir 5 fois dans le top 3', ico: '🥉', hat: 'fleur', stat: 'podiums', max: 5 },
    { id: 'habitue', n: 'Habitué·e', desc: 'Jouer 15 jeux', ico: '🧢', hat: 'casquette', stat: 'games', max: 15 },
    { id: 'curieux', n: 'Touche-à-tout', desc: 'Essayer 10 jeux différents', ico: '🧭', hat: 'helice', stat: 'distinct', max: 10 },
    { id: 'polyvalent', n: 'Polyvalent·e', desc: 'Gagner à 5 jeux différents', ico: '🎩', hat: 'haut-de-forme', stat: 'distinctWins', max: 5 },
    { id: 'champion', n: 'Champion·ne', desc: 'Gagner 15 jeux', ico: '😇', hat: 'aureole', stat: 'wins', max: 15 },
    { id: 'soiree', n: 'Noctambule', desc: 'Finir une soirée', ico: '🎀', hat: 'noeud', stat: 'soirees', max: 1 },
    { id: 'roi-soiree', n: 'Reine / roi de la soirée', desc: 'Gagner une soirée', ico: '💎', hat: 'diademe', stat: 'soireeWins', max: 1 },
    { id: 'plateau', n: 'Voyageur·se', desc: 'Finir une partie de plateau', ico: '👒', hat: 'paille', stat: 'plateaux', max: 1 },
    { id: 'etoile', n: 'Chasseur d’étoiles', desc: 'Gagner une partie de plateau', ico: '🌠', hat: 'etoile', stat: 'plateauWins', max: 1 },
    { id: 'equipe', n: 'Esprit d’équipe', desc: 'Gagner une soirée en équipe', ico: '🤝', hat: 'bandeau', stat: 'teamWins', max: 1 },
    { id: 'eclair', n: 'Cerveau éclair', desc: 'Marquer 30 points à Éclair', ico: '⚡', hat: 'antennes', stat: 'best_eclair', max: 30 },
    { id: 'fidele', n: 'Pilier de fête', desc: 'Jouer 60 jeux', ico: '👨‍🍳', hat: 'toque', stat: 'games', max: 60 }
  ];
  var T = { BADGES: BADGES, stats: null, store: null };
  function blank() { return { v: 1, games: 0, wins: 0, podiums: 0, soirees: 0, soireeWins: 0, plateaux: 0, plateauWins: 0, teamWins: 0, stars: 0, per: {}, best: {}, got: [] }; }
  T.init = function (storage) {
    T.store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    var st = null;
    try { st = JSON.parse((T.store && T.store.getItem(KEY)) || 'null'); } catch (e) { st = null; }
    var b = blank();
    if (st && typeof st === 'object') for (var k in b) if (st[k] !== undefined && typeof st[k] === typeof b[k]) b[k] = st[k];
    if (!Array.isArray(b.got)) b.got = [];
    T.stats = b;
    return T;
  };
  function save() { try { T.store && T.store.setItem(KEY, JSON.stringify(T.stats)); } catch (e) {} }
  function value(st, stat) {
    if (stat === 'distinct') return Object.keys(st.per).length;
    if (stat === 'distinctWins') return Object.keys(st.per).filter(function (g) { return st.per[g].w > 0; }).length;
    if (stat.indexOf('best_') === 0) return st.best[stat.slice(5)] || 0;
    return st[stat] || 0;
  }
  function check() {
    var st = T.stats, fresh = [];
    BADGES.forEach(function (b) { if (st.got.indexOf(b.id) < 0 && value(st, b.stat) >= b.max) { st.got.push(b.id); fresh.push(b); } });
    save();
    return fresh;
  }
  T.recordRound = function (r) {
    if (!T.stats) T.init();
    var st = T.stats; if (!r || !r.gid) return [];
    var pg = st.per[r.gid] = st.per[r.gid] || { p: 0, w: 0 };
    st.games++; pg.p++;
    if (r.rank === 0 && r.n > 1) { st.wins++; pg.w++; }
    if (r.rank >= 0 && r.rank < 3 && r.n > 2) st.podiums++;
    return check();
  };
  T.recordFinal = function (r) {
    if (!T.stats) T.init();
    var st = T.stats; if (!r) return [];
    if (r.mode === 'plateau') { st.plateaux++; if (r.rank === 0) st.plateauWins++; st.stars += r.stars || 0; }
    else if (r.mode === 'party') { st.soirees++; if (r.rank === 0 && !r.team) st.soireeWins++; if (r.teamWon) { st.teamWins++; st.soireeWins++; } }
    return check();
  };
  T.recordBest = function (key, v) {
    if (!T.stats) T.init();
    v = +v || 0; if (v > (T.stats.best[key] || 0)) T.stats.best[key] = v;
    return check();
  };
  T.list = function () {
    if (!T.stats) T.init();
    return BADGES.map(function (b) { var cur = value(T.stats, b.stat); return { id: b.id, n: b.n, desc: b.desc, ico: b.ico, hat: b.hat, done: T.stats.got.indexOf(b.id) >= 0, cur: Math.min(cur, b.max), max: b.max }; });
  };
  T.hats = function () { if (!T.stats) T.init(); return BADGES.filter(function (b) { return T.stats.got.indexOf(b.id) >= 0; }).map(function (b) { return b.hat; }); };
  T.badgeForHat = function (hat) { for (var i = 0; i < BADGES.length; i++) if (BADGES[i].hat === hat) return BADGES[i]; return null; };
  global.Trophees = T;
})(typeof window !== 'undefined' ? window : globalThis);
