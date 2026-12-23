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
  var TABLE_REWARD = [3, 4, 5], FINAL_REWARD = 8;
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
    { id: 'qflush', name: 'Quinte flush', chips: 100, mult: 8, lc: 40, lm: 4 },
    { id: 'penta', name: 'Cinq égaux', chips: 115, mult: 11, lc: 35, lm: 3, secret: true },
    { id: 'fullc', name: 'Full couleur', chips: 135, mult: 13, lc: 40, lm: 4, secret: true }
  ];
  var HAND_BY_ID = {};
  HANDS.forEach(function (h, i) { h.rank = i; HAND_BY_ID[h.id] = h; });

  /* ---------- Sceaux, éditions, cachets & outils ---------- */
  var SEALS = {
    or: { name: "Sceau d'or", icon: '🟡', short: 'Or', desc: 'Carte en Or : +3 écus si elle est encore en main à la fin de la manche.' },
    verre: { name: 'Sceau de verre', icon: '🔷', short: 'Verre', desc: 'Carte de verre : ×2 Mult quand elle compte, 1 chance sur 4 de se briser.' },
    pierre: { name: 'Sceau de pierre', icon: '🪨', short: 'Pierre', desc: 'Carte de pierre : +50 Jetons, compte toujours, mais sans rang ni enseigne.' },
    bonus: { name: "Sceau d'ivoire", icon: '⚪', short: 'Ivoire', desc: 'Carte d’ivoire : +30 Jetons quand elle compte.' },
    mult: { name: 'Sceau de grenat', icon: '🔴', short: 'Grenat', desc: 'Carte de grenat : +4 Mult quand elle compte.' },
    acier: { name: "Sceau d'acier", icon: '⚙️', short: 'Acier', desc: 'Carte d’acier : ×1,5 Mult tant qu’elle reste en main.' },
    chance: { name: 'Sceau de fortune', icon: '🍀', short: 'Fortune', desc: 'Carte de fortune : 1 chance sur 5 de +20 Mult, 1 sur 15 de +20 écus.' }
  };
  var EDITIONS = {
    nacre: { name: 'Nacré', icon: '🫧', price: 2, desc: '+50 Jetons.' },
    irise: { name: 'Irisé', icon: '🌈', price: 3, desc: '+10 Mult.' },
    prisme: { name: 'Prismatique', icon: '🔆', price: 5, desc: '×1,5 Mult.' },
    fantome: { name: 'Fantôme', icon: '👻', price: 5, desc: 'N’occupe aucun emplacement de charme.', charmOnly: true }
  };
  var STAMPS = {
    echo: { name: "Cachet d'écho", icon: '🔔', desc: 'La carte compte une seconde fois.' },
    tresor: { name: 'Cachet de trésor', icon: '💰', desc: '+2 écus chaque fois qu’elle compte.' },
    savoir: { name: 'Cachet de savoir', icon: '📜', desc: 'Défaussée : crée un Grimoire aléatoire (s’il reste de la place).' },
    garde: { name: 'Cachet de garde', icon: '🛡️', desc: '+6 Mult tant qu’elle reste en main.' }
  };
  var TOOLS = {
    gomme: { name: 'Gomme', icon: '🧽', desc: 'Retire définitivement une carte de votre paquet.', price: 3 },
    copiste: { name: 'Copiste', icon: '🖋️', desc: 'Ajoute à votre paquet une copie exacte d’une carte.', price: 5 }
  };
  var SEAL_PRICE = 4, GRIMOIRE_PRICE = 3, RITE_PRICE = 3, STAMP_PRICE = 5, PRIV_PRICE = 10;

  /* ---------- Rites (consommables qui transforment le paquet) ---------- */
  var RITES = {
    corbeaux: { name: 'Rite des corbeaux', icon: '♠️', n: 3, suit: 0, desc: 'Jusqu’à 3 cartes deviennent des ♠.' },
    roses: { name: 'Rite des roses', icon: '♥️', n: 3, suit: 1, desc: 'Jusqu’à 3 cartes deviennent des ♥.' },
    lanternes: { name: 'Rite des lanternes', icon: '♦️', n: 3, suit: 2, desc: 'Jusqu’à 3 cartes deviennent des ♦.' },
    pres: { name: 'Rite des prés', icon: '♣️', n: 3, suit: 3, desc: 'Jusqu’à 3 cartes deviennent des ♣.' },
    ascension: { name: 'Rite d’ascension', icon: '⏫', n: 2, desc: 'Jusqu’à 2 cartes montent d’un rang (l’As reste As).' },
    abime: { name: 'Rite de l’abîme', icon: '🕳️', n: 2, desc: 'Détruit jusqu’à 2 cartes de votre paquet.' },
    reflet: { name: 'Rite du reflet', icon: '👥', n: 1, desc: 'Ajoute au paquet une copie d’une carte.' },
    alchimie: { name: 'Rite d’alchimie', icon: '🧪', n: 1, desc: 'Une carte reçoit un sceau aléatoire.' },
    estampe: { name: 'Rite de l’estampe', icon: '🔏', n: 1, desc: 'Une carte reçoit un cachet aléatoire.' },
    prisme: { name: 'Rite du prisme', icon: '✨', n: 1, desc: 'Une carte devient Nacrée, Irisée ou Prismatique.' },
    heritage: { name: 'Rite de l’héritage', icon: '💸', desc: 'Double vos écus (20 écus au plus).' },
    mecene: { name: 'Rite du mécène', icon: '🤝', desc: 'Crée un charme commun aléatoire (s’il reste de la place).' },
    fortune: { name: 'Rite de la roue', icon: '🎡', desc: '1 chance sur 3 : un charme sans édition devient Nacré, Irisé ou Prismatique.' },
    savant: { name: 'Rite du savant', icon: '🦉', desc: 'Crée 2 Grimoires aléatoires (s’il reste de la place).' },
    juge: { name: 'Rite du juge', icon: '🔨', desc: '+1 niveau à la dernière main jouée.' },
    marche: { name: 'Rite du marché', icon: '🏪', desc: 'Gagnez la valeur de revente de vos charmes (25 écus au plus).' }
  };
  var RITE_IDS = Object.keys(RITES);

  /* ---------- Pochettes ---------- */
  var PACKS = {
    charmes: { name: 'Pochette de charmes', icon: '🎴', desc: 'Choisissez 1 charme parmi {n}.' },
    grimoires: { name: 'Pochette de grimoires', icon: '📚', desc: 'Lisez 1 Grimoire parmi {n}.' },
    rites: { name: 'Pochette de rites', icon: '🕯️', desc: 'Accomplissez 1 Rite parmi {n}.' },
    cartes: { name: 'Pochette de cartes', icon: '🃏', desc: 'Ajoutez 1 carte parmi {n} à votre paquet.' }
  };
  var PACK_SIZE = { n: 3, g: 5 }, PACK_PRICE = { n: 4, g: 6 };

  /* ---------- Boss ---------- */
  var BOSSES = [
    { id: 'eclipse', name: "L'Éclipse", icon: '🌑', min: 1, desc: 'Une enseigne est affaiblie : ses cartes ne comptent pas.', live: 'Les cartes {s} sont affaiblies : elles ne comptent pas.' },
    { id: 'etau', name: "L'Étau", icon: '🗜️', min: 1, desc: '−1 carte en main.' },
    { id: 'metronome', name: 'Le Métronome', icon: '🎼', min: 1, desc: '−1 main pour cette manche.' },
    { id: 'percepteur', name: 'Le Percepteur', icon: '🧾', min: 1, desc: 'Chaque défausse coûte 1 écu.' },
    { id: 'mendiant', name: 'Le Mendiant', icon: '🥣', min: 1, desc: 'Vous perdez la moitié de vos écus en début de table.' },
    { id: 'lame', name: 'La Lame', icon: '🗡️', min: 1, desc: 'Les As sont affaiblis.' },
    { id: 'masque', name: 'Le Masque', icon: '🎭', min: 2, desc: 'Les figures (V, D, R) sont affaiblies.' },
    { id: 'puritain', name: 'Le Puritain', icon: '⛪', min: 2, desc: 'Aucune défausse.' },
    { id: 'brouillard', name: 'Le Brouillard', icon: '🌫️', min: 2, desc: 'Une carte sur quatre est piochée face cachée.' },
    { id: 'reflet', name: 'Le Reflet', icon: '🪟', min: 2, desc: 'Les cartes paires (2, 4, 6, 8, 10) sont affaiblies.' },
    { id: 'impair', name: "L'Impair", icon: '🎲', min: 2, desc: 'Les cartes impaires (As, 3, 5, 7, 9) sont affaiblies.' },
    { id: 'serpent', name: 'Le Serpent', icon: '🐍', min: 2, desc: 'Après chaque main ou défausse, vous ne piochez que 3 cartes.' },
    { id: 'colosse', name: 'Le Colosse', icon: '🗿', min: 3, tmult: 1.5, desc: 'Score requis ×1,5.' },
    { id: 'lasse', name: 'Le Blasé', icon: '🥱', min: 3, desc: 'Rejouer un type de main déjà joué cette manche ne rapporte rien.' },
    { id: 'renegat', name: 'Le Renégat', icon: '🦹', min: 3, desc: 'Un de vos charmes, choisi au hasard, s’endort pendant la table.' },
    { id: 'avalanche', name: "L'Avalanche", icon: '🏔️', min: 3, desc: 'Après chaque main, 2 cartes de votre main sont défaussées au hasard.' },
    { id: 'gel', name: 'Le Gel', icon: '🧊', min: 3, desc: 'Les sceaux, éditions et cachets des cartes sont sans effet.' },
    { id: 'brume', name: 'La Brume', icon: '🌁', min: 4, desc: 'Les niveaux de mains sont ignorés (niveau 1).' },
    { id: 'quintette', name: 'Le Quintette', icon: '🖐️', min: 4, desc: 'Il faut jouer exactement 5 cartes.' },
    { id: 'tyran', name: 'Le Tyran', icon: '🤴', min: 4, desc: 'Seul le premier type de main joué rapporte des points.' },
    { id: 'muraille', name: 'La Muraille', icon: '🧱', min: 5, tmult: 2, desc: 'Score requis ×2.' },
    /* Grands Maîtres : palier 8 (puis tous les 8 paliers) */
    { id: 'reine', name: 'La Reine Noire', icon: '♛', min: 8, final: true, tmult: 2, desc: 'Score ×2. Une enseigne est affaiblie, et elle change après chaque main.', live: 'Score ×2. Les cartes {s} sont affaiblies ; l’enseigne change après chaque main.' },
    { id: 'sphinx', name: 'Le Sphinx', icon: '🦁', min: 8, final: true, tmult: 1.5, desc: 'Score ×1,5. Les niveaux de mains sont ignorés.' },
    { id: 'titan', name: 'Le Titan', icon: '⛰️', min: 8, final: true, tmult: 3, desc: 'Score requis ×3.' },
    { id: 'tisserand', name: 'Le Tisserand', icon: '🕸️', min: 8, final: true, tmult: 2, desc: 'Score ×2. −1 main et −1 carte en main.' },
    { id: 'illusion', name: "L'Illusionniste", icon: '🎩', min: 8, final: true, tmult: 2, desc: 'Score ×2. Vos charmes dorment pendant la première main.' }
  ];
  var BOSS_BY_ID = {};
  BOSSES.forEach(function (b) { BOSS_BY_ID[b.id] = b; });

  /* ---------- Paquets de départ ---------- */
  var DECKS = [
    { id: 'classique', name: 'Paquet du Salon', icon: '♠', color: '#1c6a50', desc: 'Le jeu de 52 cartes, sans surprise. Idéal pour débuter.' },
    { id: 'grenat', name: 'Paquet Grenat', icon: '♥', color: '#8a1c2e', desc: '+1 défausse par manche.', mods: { discards: 1 } },
    { id: 'saphir', name: 'Paquet Saphir', icon: '♦', color: '#1f4f86', desc: '+1 main par manche.', mods: { hands: 1 } },
    { id: 'dore', name: 'Paquet Doré', icon: '◈', color: '#a07a20', desc: 'Commence avec 10 écus de plus ; plafond des intérêts +2.', money: 10, mods: { interestCap: 2 }, unlock: { palier: 3 } },
    { id: 'ebene', name: "Paquet d'Ébène", icon: '♣', color: '#202026', desc: '+1 emplacement de charme, mais −1 défausse.', mods: { charmSlots: 1, discards: -1 }, unlock: { palier: 4 } },
    { id: 'jumeaux', name: 'Paquet des Jumeaux', icon: '♊', color: '#5b2a6e', desc: 'Deux enseignes seulement : les ♣ deviennent ♠ et les ♦ deviennent ♥.', unlock: { wins: 1 } },
    { id: 'cour', name: 'Paquet de la Cour', icon: '♚', color: '#6e4a1a', desc: 'Sans 2, 3, 4 ni 5 : 36 cartes aux valeurs élevées.', unlock: { palier: 5 } },
    { id: 'atelier', name: "Paquet de l'Atelier", icon: '⚒', color: '#3c5a5e', desc: '10 cartes au hasard reçoivent un sceau dès le départ.', unlock: { palier: 6 } },
    { id: 'astrologue', name: "Paquet de l'Astrologue", icon: '☾', color: '#2b2f6e', desc: '+1 emplacement de consommable ; commence avec 2 Grimoires.', mods: { consSlots: 1 }, unlock: { palier: 7 } },
    { id: 'funambule', name: 'Paquet du Funambule', icon: '⚖', color: '#7a3b1c', desc: '+2 cartes en main, mais −1 main par manche.', mods: { handSize: 2, hands: -1 }, unlock: { wins: 2 } },
    { id: 'mecene', name: 'Paquet du Mécène', icon: '❦', color: '#2e6e3a', desc: 'Commence avec un charme commun et le privilège « Étal élargi ».', unlock: { palier: 8 } },
    { id: 'chaos', name: 'Paquet du Chaos', icon: '✺', color: '#4a1a4a', desc: '52 cartes aux rangs et enseignes tirés au hasard.', unlock: { wins: 3 } }
  ];
  var DECK_BY_ID = {};
  DECKS.forEach(function (d) { DECK_BY_ID[d.id] = d; });

  /* ---------- Enjeux (difficulté, cumulatifs) ---------- */
  var ENJEUX = [
    { n: 1, name: 'Enjeu de cuivre', color: '#c27a4a', desc: 'Les règles de base du salon.' },
    { n: 2, name: "Enjeu d'étain", color: '#9aa4a8', desc: 'La petite table ne rapporte plus d’écus.', mods: { smallNoReward: true } },
    { n: 3, name: 'Enjeu de bronze', color: '#b0793a', desc: 'Scores requis +25 %.', mods: { targetMult: 1.25 } },
    { n: 4, name: "Enjeu d'argent", color: '#d8dde2', desc: '−1 défausse par manche.', mods: { discards: -1 } },
    { n: 5, name: "Enjeu d'or", color: '#f0c54a', desc: 'Tous les articles coûtent 1 écu de plus.', mods: { priceAdd: 1 } },
    { n: 6, name: 'Enjeu de platine', color: '#b8d4e0', desc: 'Plafond des intérêts réduit de 2 écus.', mods: { interestCap: -2 } },
    { n: 7, name: 'Enjeu de rubis', color: '#e0405a', desc: 'Scores requis encore +25 %.', mods: { targetMult: 1.25 } },
    { n: 8, name: 'Enjeu de diamant', color: '#9fe8ff', desc: '−1 main par manche.', mods: { hands: -1 } }
  ];

  /* ---------- Défis ---------- */
  var CHALLENGES = [
    { id: 'verre', name: 'Cathédrale de verre', icon: '🔷', desc: 'Toutes vos cartes sont en verre. Aucun sceau en boutique.', mods: { noSeals: true } },
    { id: 'ascete', name: "L'Ascète", icon: '🧘', desc: 'Seulement 2 emplacements de charmes, mais +1 main et +1 défausse.', mods: { charmSlots: -3, hands: 1, discards: 1 } },
    { id: 'disette', name: 'La Disette', icon: '🥖', desc: 'Ni intérêts ni bonus de mains restantes. Commence avec 20 écus.', mods: { noInterest: true, noHandsReward: true }, money: 16 },
    { id: 'quintette', name: 'Le Quintette éternel', icon: '🖐️', desc: 'Chaque main jouée doit compter exactement 5 cartes.', mods: { quint: true } },
    { id: 'aveugle', name: "À l'aveugle", icon: '🙈', desc: 'Une carte sur trois est piochée face cachée, toute la partie.', mods: { fog: 1 / 3 } },
    { id: 'miracles', name: 'La Cour des miracles', icon: '🃏', desc: 'Votre paquet ne contient que des figures et des As, en double (32 cartes).' },
    { id: 'inflation', name: "L'Inflation", icon: '📈', desc: 'Chaque achat augmente tous les prix de 1 écu.' },
    { id: 'eclair', name: 'Partie éclair', icon: '⚡', desc: '2 mains et 2 défausses par manche, mais +2 cartes en main.', mods: { hands: -2, discards: -1, handSize: 2 } }
  ];
  var CHALLENGE_BY_ID = {};
  CHALLENGES.forEach(function (c) { CHALLENGE_BY_ID[c.id] = c; });

  /* ---------- Privilèges (améliorations permanentes achetées en boutique) ---------- */
  var PRIVS = [
    { id: 'etal', name: 'Étal élargi', icon: '🏪', desc: '+1 charme proposé en boutique.', mods: { shopSlots: 1 } },
    { id: 'galerie', name: 'Grande galerie', icon: '🏛️', req: 'etal', desc: '+1 charme proposé en boutique, encore.', mods: { shopSlots: 1 } },
    { id: 'remise', name: 'Carte de fidélité', icon: '💳', desc: 'Tous les articles coûtent 25 % de moins.', mods: { priceMult: 0.75 } },
    { id: 'soldes', name: 'Soldes permanentes', icon: '🏷️', req: 'remise', desc: 'Encore un tiers de moins (−50 % en tout).', mods: { priceMult: 2 / 3 } },
    { id: 'bourse', name: 'Bourse de commerce', icon: '📊', desc: 'Plafond des intérêts +5 écus.', mods: { interestCap: 5 } },
    { id: 'banque', name: 'Banque centrale', icon: '💹', req: 'bourse', desc: 'Plafond des intérêts +10 écus.', mods: { interestCap: 10 } },
    { id: 'sacoche', name: 'Sacoche', icon: '👜', desc: '+1 emplacement de consommable.', mods: { consSlots: 1 } },
    { id: 'malle', name: 'Malle de voyage', icon: '🧳', req: 'sacoche', desc: '+1 emplacement de consommable.', mods: { consSlots: 1 } },
    { id: 'gantelet', name: 'Gantelet', icon: '🥊', desc: '+1 main par manche.', mods: { hands: 1 } },
    { id: 'armure', name: "Cotte d'armes", icon: '⚔️', req: 'gantelet', desc: '+1 main par manche, encore.', mods: { hands: 1 } },
    { id: 'balai', name: 'Balai de sorcière', icon: '🧹', desc: '+1 défausse par manche.', mods: { discards: 1 } },
    { id: 'tourbillon', name: 'Tourbillon', icon: '🌪️', req: 'balai', desc: '+1 défausse par manche, encore.', mods: { discards: 1 } },
    { id: 'vitrine', name: 'Vitrine', icon: '🗄️', desc: '+1 emplacement de charme.', mods: { charmSlots: 1 } },
    { id: 'musee', name: 'Musée', icon: '🏺', req: 'vitrine', desc: '+1 emplacement de charme, encore.', mods: { charmSlots: 1 } },
    { id: 'longuevue', name: 'Longue-vue', icon: '🔭', desc: '+1 carte en main.', mods: { handSize: 1 } },
    { id: 'lorgnette', name: 'Lorgnette dorée', icon: '🧐', req: 'longuevue', desc: '+1 carte en main, encore.', mods: { handSize: 1 } },
    { id: 'de', name: 'Dé truqué', icon: '🎲', desc: 'Les relances coûtent 2 écus de moins.', mods: { rerollDisc: 2 } },
    { id: 'deor', name: "Dé d'or", icon: '🌟', req: 'de', desc: '1 relance gratuite à chaque boutique.', mods: { freeReroll: 1 } },
    { id: 'atlas', name: 'Atlas céleste', icon: '🗺️', desc: 'Les Grimoires coûtent 1 écu.', mods: { grimPrice: 1 } },
    { id: 'observatoire', name: 'Observatoire', icon: '🌌', req: 'atlas', desc: 'Chaque Grimoire lu donne 1 niveau de plus.', mods: { grimExtra: 1 } }
  ];
  var PRIV_BY_ID = {};
  PRIVS.forEach(function (p) { PRIV_BY_ID[p.id] = p; });

  /* ---------- Faveurs (récompenses pour avoir esquivé une table) ---------- */
  var FAVORS = [
    { id: 'pecule', name: 'Pécule', icon: '💶', desc: '+8 écus immédiatement.' },
    { id: 'bon', name: "Bon d'achat", icon: '🎟️', desc: 'Le premier charme de la prochaine boutique est gratuit.' },
    { id: 'pochette', name: 'Pochette offerte', icon: '🎁', desc: 'Une grande Pochette de charmes gratuite à la prochaine boutique.' },
    { id: 'relances', name: 'Dés en ivoire', icon: '🎲', desc: '2 relances gratuites à la prochaine boutique.' },
    { id: 'etude', name: 'Étude', icon: '📖', desc: '+1 niveau à votre main la plus jouée.' },
    { id: 'bougies', name: 'Bougies noires', icon: '🕯️', desc: 'Crée 2 Rites aléatoires (s’il reste de la place).' },
    { id: 'renfort', name: 'Renfort', icon: '💪', desc: '+1 main lors de la prochaine table.' },
    { id: 'lustre', name: 'Lustre', icon: '✨', desc: 'Un charme sans édition devient Nacré (sinon +5 écus).' },
    { id: 'placement', name: 'Placement', icon: '📈', desc: '+15 écus après la prochaine table de Boss remportée.' }
  ];
  var FAVOR_BY_ID = {};
  FAVORS.forEach(function (f) { FAVOR_BY_ID[f.id] = f; });

  /* ---------- Charmes ---------- */
  var RARITY = {
    commun: { name: 'Commun', price: 4, w: 60 },
    rare: { name: 'Rare', price: 6, w: 30 },
    epique: { name: 'Épique', price: 9, w: 9 },
    legendaire: { name: 'Légendaire', price: 13, w: 2 }
  };
  var FACE_ALL = false; // « Bal masqué » : positionné au début de chaque calcul
  function isFace(c) { return c.enh !== 'pierre' && (FACE_ALL || (c.r >= 11 && c.r <= 13)); }
  function suitIs(c, s) { return c.enh !== 'pierre' && c.s === s; }
  function rankIs(c, r) { return c.enh !== 'pierre' && c.r === r; }
  function colorOf(s) { return (s === 1 || s === 2) ? 1 : 0; }
  function isEven(c) { return c.enh !== 'pierre' && c.r <= 10 && c.r % 2 === 0; }
  function isOdd(c) { return c.enh !== 'pierre' && (c.r === 14 || (c.r <= 9 && c.r % 2 === 1)); }
  function countDeck(run, f) { var n = 0; run.deck.forEach(function (k) { if (f(k)) n++; }); return n; }
  function chanceR(run, p) { return rnd(run) < p * mods(run).luck; }
  function addMoney(run, n) { run.money += n; run.stats.ecus += n; }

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
      card: function (c, k) { if (isEven(k)) c.add('mult', 4); } },
    { id: 'impairs', name: 'Nombres impairs', icon: '🔢', rar: 'commun', desc: 'Chaque As, 3, 5, 7 ou 9 qui compte donne +30 Jetons.',
      card: function (c, k) { if (isOdd(k)) c.add('chips', 30); } },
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
      card: function (c, k) { if (rankIs(k, 13)) c.add('xmult', 1.5); } },
    { id: 'regente', name: 'Régente', icon: '👸', rar: 'rare', price: 7, desc: 'Chaque Dame gardée en main donne +13 Mult.',
      held: function (c, k) { if (rankIs(k, 12)) c.add('mult', 13); } },
    { id: 'echo', name: 'Écho', icon: '🔁', rar: 'rare', price: 7, desc: 'Rejoue la première carte qui compte.',
      retrig: function (c, k, info) { return info.first ? 1 : 0; } },
    { id: 'miroir', name: 'Miroir', icon: '🪞', rar: 'epique', desc: 'Rejoue chaque figure qui compte.', unlock: { palier: 2 },
      retrig: function (c, k) { return isFace(k) ? 1 : 0; } },
    { id: 'compas', name: 'Compas', icon: '🧭', rar: 'rare', price: 7, desc: 'Les Suites et les Couleurs peuvent se faire avec 4 cartes.', mods: { four: true } },
    { id: 'poche', name: 'Poche profonde', icon: '🎒', rar: 'rare', desc: '+1 carte en main.', mods: { handSize: 1 } },
    { id: 'gants', name: 'Gants de fer', icon: '🧤', rar: 'rare', price: 7, desc: '+1 main par manche.', mods: { hands: 1 } },
    { id: 'corbeille', name: 'Corbeille', icon: '🗑️', rar: 'commun', price: 5, desc: '+1 défausse par manche.', mods: { discards: 1 } },
    { id: 'banquier', name: 'Banquier', icon: '🏦', rar: 'rare', price: 7, desc: 'Plafond des intérêts +5 écus.', mods: { interestCap: 5 } },
    { id: 'biblio', name: 'Bibliophile', icon: '📚', rar: 'rare', desc: '+2 Mult par Grimoire lu cette partie. (Actuel : +{g} Mult)',
      vals: { g: function (run) { return run ? 2 * (run.stats.grimoires || 0) : 0; } },
      hand: function (c) { var n = 2 * (c.run.stats.grimoires || 0); if (n > 0) c.add('mult', n); } },
    { id: 'arcenciel', name: 'Arc-en-ciel', icon: '🌈', rar: 'epique', desc: '×3 Mult si les cartes jouées couvrent les 4 enseignes.',
      hand: function (c) {
        var s = {}; c.played.forEach(function (k) { if (k.enh !== 'pierre') s[k.s] = 1; });
        if (Object.keys(s).length === 4) c.add('xmult', 3);
      } },
    { id: 'lapidaire', name: 'Lapidaire', icon: '💎', rar: 'rare', desc: '×1,5 Mult si une carte scellée compte.',
      hand: function (c) { if (c.scoring.some(function (k) { return !!k.enh; })) c.add('xmult', 1.5); } },
    { id: 'horloge', name: 'Horloge', icon: '🕰️', rar: 'commun', price: 5, desc: '+20 Jetons par palier atteint. (Actuel : +{p} Jetons)',
      vals: { p: function (run) { return 20 * (run ? run.palier : 1); } },
      hand: function (c) { c.add('chips', 20 * c.run.palier); } },
    { id: 'diamantaire', name: 'Diamantaire', icon: '💠', rar: 'commun', price: 5, desc: 'Chaque carte ♦ qui compte rapporte 1 écu.',
      card: function (c, k) { if (suitIs(k, 2)) c.add('money', 1); } },
    { id: 'cartomancien', name: 'Cartomancien', icon: '🔮', rar: 'rare', desc: 'Crée un Grimoire aléatoire à la fin de chaque manche (s’il reste de la place).',
      roundEnd: function (run) {
        if (run.consumables.length < maxCons(run)) run.consumables.push({ kind: 'grimoire', hand: randomHandForGrimoire(run) });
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
    { id: 'midas', name: 'Main de Midas', icon: '✋', rar: 'epique', unlock: { palier: 4 }, desc: 'Les figures qui comptent deviennent des cartes en Or.',
      afterPlay: function (run, ch, res) {
        if (!res || res.zero) return false;
        res.scoringIds.forEach(function (id) { var k = getCard(run, id); if (k && isFace(k) && !isDebuffed(run, k)) k.enh = 'or'; });
        return false;
      } },
    { id: 'architecte', name: 'Architecte', icon: '📐', rar: 'epique', v0: 1, unlock: { palier: 2 }, desc: 'Gagne ×0,25 Mult à chaque Suite jouée. (Actuel : ×{v} Mult)',
      hand: function (c, ch) { if (c.has('suite')) ch.v += 0.25; if (ch.v > 1) c.add('xmult', ch.v); } },
    { id: 'pickpocket', name: 'Pickpocket', icon: '👛', rar: 'commun', desc: '+2 écus à chaque défausse de 5 cartes.',
      discard: function (run, ch, cards) { if (cards.length === 5) addMoney(run, 2); } },
    { id: 'meteore', name: 'Météore', icon: '☄️', rar: 'rare', unlock: { wins: 1 }, desc: '+1 niveau à la main jouée si c’est la première main de la manche.',
      beforePlay: function (run, ch, info) { if (info.first) run.levels[info.type] = (run.levels[info.type] || 1) + 1; } },
    { id: 'duo', name: 'Duo d’As', icon: '🂡', rar: 'commun', desc: 'Chaque As qui compte donne +20 Jetons et +4 Mult.',
      card: function (c, k) { if (rankIs(k, 14)) { c.add('chips', 20); c.add('mult', 4); } } },

    /* ----- Enseignes ----- */
    { id: 'epee', name: 'Épée d’ébène', icon: '🗡️', rar: 'commun', price: 5, desc: 'Chaque carte ♠ qui compte donne +35 Jetons.',
      card: function (c, k) { if (suitIs(k, 0)) c.add('chips', 35); } },
    { id: 'calice', name: 'Calice', icon: '🏆', rar: 'commun', price: 5, desc: 'Chaque carte ♥ qui compte donne +35 Jetons.',
      card: function (c, k) { if (suitIs(k, 1)) c.add('chips', 35); } },
    { id: 'ecrin', name: 'Écrin', icon: '💍', rar: 'commun', price: 5, desc: 'Chaque carte ♦ qui compte donne +35 Jetons.',
      card: function (c, k) { if (suitIs(k, 2)) c.add('chips', 35); } },
    { id: 'baton', name: 'Bâton de berger', icon: '🦯', rar: 'commun', price: 5, desc: 'Chaque carte ♣ qui compte donne +35 Jetons.',
      card: function (c, k) { if (suitIs(k, 3)) c.add('chips', 35); } },
    { id: 'monochrome', name: 'Monochrome', icon: '🖤', rar: 'rare', desc: '×2 Mult si au moins 3 cartes sont jouées, toutes rouges ou toutes noires.',
      hand: function (c) {
        var n = c.played.filter(function (k) { return k.enh !== 'pierre'; });
        if (n.length >= 3 && n.every(function (k) { return colorOf(k.s) === colorOf(n[0].s); })) c.add('xmult', 2);
      } },
    { id: 'nuit', name: 'Nuit noire', icon: '🌃', rar: 'commun', desc: 'Chaque carte noire (♠ ♣) gardée en main donne +3 Mult.',
      held: function (c, k) { if (k.enh !== 'pierre' && colorOf(k.s) === 0) c.add('mult', 3); } },
    { id: 'aube', name: 'Aube rose', icon: '🌅', rar: 'commun', desc: 'Chaque carte rouge (♥ ♦) gardée en main donne +3 Mult.',
      held: function (c, k) { if (k.enh !== 'pierre' && colorOf(k.s) === 1) c.add('mult', 3); } },
    { id: 'boussole', name: 'Rose des vents', icon: '🧿', rar: 'epique', unlock: { palier: 3 }, desc: '♠ et ♣ comptent comme une même enseigne, ♥ et ♦ aussi (pour les Couleurs).', mods: { twoColors: true } },

    /* ----- Figures, As & rangs ----- */
    { id: 'courtisan', name: 'Courtisan', icon: '🎩', rar: 'commun', desc: 'Chaque figure qui compte donne +4 Mult.',
      card: function (c, k) { if (isFace(k)) c.add('mult', 4); } },
    { id: 'heraut', name: 'Héraut', icon: '📯', rar: 'rare', desc: '×2 Mult si au moins 3 figures comptent.',
      hand: function (c) { if (c.scoring.filter(isFace).length >= 3) c.add('xmult', 2); } },
    { id: 'valet', name: 'Valet de chambre', icon: '🤵', rar: 'commun', desc: 'Chaque Valet qui compte donne +8 Mult.',
      card: function (c, k) { if (rankIs(k, 11)) c.add('mult', 8); } },
    { id: 'garde', name: 'Garde royale', icon: '💂', rar: 'rare', price: 7, desc: 'Chaque Roi gardé en main donne ×1,25 Mult.',
      held: function (c, k) { if (rankIs(k, 13)) c.add('xmult', 1.25); } },
    { id: 'masques', name: 'Bal masqué', icon: '🎭', rar: 'epique', unlock: { palier: 4 }, desc: 'Toutes les cartes comptent comme des figures.', mods: { allFaces: true } },
    { id: 'fretin', name: 'Menu fretin', icon: '🐟', rar: 'commun', desc: 'Chaque 2, 3, 4 ou 5 qui compte donne +5 Mult.',
      card: function (c, k) { if (k.enh !== 'pierre' && k.r <= 5) c.add('mult', 5); } },
    { id: 'david', name: 'David', icon: '🪨', rar: 'rare', desc: '×2 Mult si toutes les cartes qui comptent sont de rang 6 ou moins.',
      hand: function (c) {
        var n = c.scoring.filter(function (k) { return k.enh !== 'pierre'; });
        if (n.length && n.every(function (k) { return k.r <= 6; })) c.add('xmult', 2);
      } },
    { id: 'atout', name: 'Atout maître', icon: '🃏', rar: 'rare', price: 7, desc: 'Chaque As qui compte donne ×1,3 Mult.',
      card: function (c, k) { if (rankIs(k, 14)) c.add('xmult', 1.3); } },
    { id: 'sept', name: 'Sept porte-bonheur', icon: '🎰', rar: 'commun', desc: 'Chaque 7 qui compte : 1 chance sur 2 de rapporter 2 écus.',
      card: function (c, k) { if (rankIs(k, 7) && c.chance(0.5)) c.add('money', 2); } },
    { id: 'huit', name: 'Huit infini', icon: '♾️', rar: 'commun', desc: 'Chaque 8 qui compte donne +8 Mult.',
      card: function (c, k) { if (rankIs(k, 8)) c.add('mult', 8); } },
    { id: 'premiers', name: 'Nombres premiers', icon: '🧮', rar: 'rare', desc: 'Chaque 2, 3, 5 ou 7 qui compte donne +6 Mult.',
      card: function (c, k) { if (k.enh !== 'pierre' && [2, 3, 5, 7].indexOf(k.r) >= 0) c.add('mult', 6); } },
    { id: 'dizaine', name: 'Dizaine', icon: '🔟', rar: 'commun', desc: 'Chaque 10 qui compte donne +10 Jetons et +3 Mult.',
      card: function (c, k) { if (rankIs(k, 10)) { c.add('chips', 10); c.add('mult', 3); } } },
    { id: 'sentinelle', name: 'Sentinelle', icon: '🗼', rar: 'commun', desc: 'Chaque As gardé en main donne +25 Jetons.',
      held: function (c, k) { if (rankIs(k, 14)) c.add('chips', 25); } },
    { id: 'sceptre', name: 'Sceptre', icon: '🪄', rar: 'epique', unlock: { palier: 5 }, desc: 'Chaque figure qui compte donne ×1,25 Mult.',
      card: function (c, k) { if (isFace(k)) c.add('xmult', 1.25); } },
    { id: 'saltimbanque', name: 'Saltimbanque', icon: '🤹', rar: 'commun', desc: '+15 Mult si la main jouée contient un As et une figure.',
      hand: function (c) {
        if (c.played.some(function (k) { return rankIs(k, 14); }) && c.played.some(isFace)) c.add('mult', 15);
      } },

    /* ----- Types de main ----- */
    { id: 'binome', name: 'Binôme', icon: '🤝', rar: 'commun', desc: '+50 Jetons si la main contient une Paire.',
      hand: function (c) { if (c.has('paire')) c.add('chips', 50); } },
    { id: 'trio', name: 'Trio', icon: '🎺', rar: 'commun', desc: '+100 Jetons si la main contient un Brelan.',
      hand: function (c) { if (c.has('brelan')) c.add('chips', 100); } },
    { id: 'rampe', name: 'Rampe', icon: '🛤️', rar: 'commun', desc: '+100 Jetons si la main contient une Suite.',
      hand: function (c) { if (c.has('suite')) c.add('chips', 100); } },
    { id: 'pinceau', name: 'Pinceau', icon: '🖌️', rar: 'commun', desc: '+80 Jetons si la main contient une Couleur.',
      hand: function (c) { if (c.has('couleur')) c.add('chips', 80); } },
    { id: 'duel', name: 'Duel', icon: '🤺', rar: 'rare', price: 7, desc: '×2 Mult si la main contient une Paire.',
      hand: function (c) { if (c.has('paire')) c.add('xmult', 2); } },
    { id: 'triade', name: 'Triade', icon: '🔺', rar: 'rare', price: 7, desc: '×3 Mult si la main contient un Brelan.',
      hand: function (c) { if (c.has('brelan')) c.add('xmult', 3); } },
    { id: 'cascade', name: 'Cascade', icon: '🌊', rar: 'rare', price: 7, desc: '×3 Mult si la main contient une Suite.',
      hand: function (c) { if (c.has('suite')) c.add('xmult', 3); } },
    { id: 'vitrail', name: 'Vitrail', icon: '⛪', rar: 'rare', price: 7, desc: '×2 Mult si la main contient une Couleur.',
      hand: function (c) { if (c.has('couleur')) c.add('xmult', 2); } },
    { id: 'enigme', name: 'Énigme', icon: '❓', rar: 'epique', unlock: { palier: 3 }, desc: '×5 Mult si la main jouée est une Carte haute.',
      hand: function (c) { if (c.type === 'haute') c.add('xmult', 5); } },
    { id: 'teteatete', name: 'Tête-à-tête', icon: '💞', rar: 'rare', desc: '×2 Mult si vous jouez exactement 2 cartes.',
      hand: function (c) { if (c.played.length === 2) c.add('xmult', 2); } },
    { id: 'soliste', name: 'Soliste', icon: '🎤', rar: 'rare', price: 7, desc: '×3 Mult si vous jouez une seule carte.',
      hand: function (c) { if (c.played.length === 1) c.add('xmult', 3); } },
    { id: 'mosaique', name: 'Mosaïque', icon: '🧩', rar: 'commun', desc: '+3 Mult par enseigne différente parmi les cartes jouées.',
      hand: function (c) {
        var s = {}; c.played.forEach(function (k) { if (k.enh !== 'pierre') s[k.s] = 1; });
        var n = Object.keys(s).length; if (n) c.add('mult', 3 * n);
      } },
    { id: 'licorne', name: 'Licorne', icon: '🦄', rar: 'epique', desc: 'Chaque carte qui compte donne +2 Mult ; ×2 Mult si 5 cartes jouées comptent toutes.',
      card: function (c) { c.add('mult', 2); },
      hand: function (c) { if (c.played.length === 5 && c.scoring.length === 5) c.add('xmult', 2); } },

    /* ----- Croissance ----- */
    { id: 'bouledeneige', name: 'Boule de neige', icon: '⛄', rar: 'rare', v0: 0, desc: 'Gagne +10 Jetons à chaque Suite jouée. (Actuel : +{v} Jetons)',
      hand: function (c, ch) { if (c.has('suite')) ch.v += 10; if (ch.v > 0) c.add('chips', ch.v); } },
    { id: 'tortue', name: 'Tortue', icon: '🐢', rar: 'commun', v0: 0, desc: 'Gagne +1 Mult à chaque table remportée. (Actuel : +{v} Mult)',
      roundEnd: function (run, ch) { ch.v += 1; return 0; },
      hand: function (c, ch) { if (ch.v > 0) c.add('mult', ch.v); } },
    { id: 'marathon', name: 'Marathonien', icon: '🏃', rar: 'commun', desc: '+1 Jeton par carte jouée depuis le début de la partie. (Actuel : +{a} Jetons)',
      vals: { a: function (run) { return run ? run.stats.cardsPlayed : 0; } },
      hand: function (c) { if (c.run.stats.cardsPlayed) c.add('chips', c.run.stats.cardsPlayed); } },
    { id: 'habitue', name: 'Habitué', icon: '🍸', rar: 'rare', desc: '+4 Mult par type de main différent joué cette partie. (Actuel : +{a} Mult)',
      vals: { a: function (run) { return run ? 4 * typesPlayedCount(run) : 0; } },
      hand: function (c) { var n = typesPlayedCount(c.run); if (n) c.add('mult', 4 * n); } },
    { id: 'bougie', name: 'Bougie', icon: '🕯️', rar: 'commun', v0: 30, desc: '+{v} Mult. Perd 5 Mult à chaque table remportée.',
      hand: function (c, ch) { if (ch.v > 0) c.add('mult', ch.v); },
      roundEnd: function (run, ch) { ch.v -= 5; if (ch.v <= 0) ch.dead = true; return 0; } },
    { id: 'glacon', name: 'Glaçon', icon: '🧊', rar: 'commun', v0: 100, desc: '+{v} Jetons. Perd 5 Jetons à chaque main jouée.',
      hand: function (c, ch) { if (ch.v > 0) c.add('chips', ch.v); },
      afterPlay: function (run, ch) { ch.v -= 5; return ch.v <= 0; } },
    { id: 'verrier', name: 'Maître verrier', icon: '🏺', rar: 'rare', v0: 1, desc: 'Gagne ×0,25 Mult à chaque carte de verre brisée. (Actuel : ×{v} Mult)',
      broken: function (run, ch, n) { ch.v += 0.25 * n; },
      hand: function (c, ch) { if (ch.v > 1) c.add('xmult', ch.v); } },
    { id: 'feu', name: 'Feu de joie', icon: '🎇', rar: 'epique', desc: '×0,1 Mult de plus par Grimoire lu cette partie. (Actuel : ×{a} Mult)',
      vals: { a: function (run) { return fmtX(1 + 0.1 * (run ? run.stats.grimoires || 0 : 0)); } },
      hand: function (c) { var g = c.run.stats.grimoires || 0; if (g) c.add('xmult', 1 + 0.1 * g); } },
    { id: 'codex', name: 'Codex', icon: '📕', rar: 'epique', unlock: { palier: 4 }, desc: '×0,1 Mult de plus par niveau de la main jouée au-delà du premier.',
      hand: function (c) { if (c.level > 1) c.add('xmult', 1 + 0.1 * (c.level - 1)); } },
    { id: 'trophee', name: 'Trophée de chasse', icon: '🦌', rar: 'commun', desc: '+4 Mult par Boss vaincu cette partie. (Actuel : +{a} Mult)',
      vals: { a: function (run) { return run ? 4 * (run.stats.bosses || 0) : 0; } },
      hand: function (c) { var b = c.run.stats.bosses || 0; if (b) c.add('mult', 4 * b); } },
    { id: 'pelerin', name: 'Pèlerin', icon: '🚶', rar: 'rare', desc: '+3 Mult par Rite accompli cette partie. (Actuel : +{a} Mult)',
      vals: { a: function (run) { return run ? 3 * (run.stats.rites || 0) : 0; } },
      hand: function (c) { var r = c.run.stats.rites || 0; if (r) c.add('mult', 3 * r); } },
    { id: 'catalyseur', name: 'Catalyseur', icon: '⚛️', rar: 'epique', unlock: { wins: 2 }, desc: '×0,5 Mult de plus par autre charme épique ou légendaire possédé.',
      hand: function (c, ch) {
        var n = c.run.charms.filter(function (o) { var d = CHARM_BY_ID[o.id]; return o !== ch && d && (d.rar === 'epique' || d.rar === 'legendaire'); }).length;
        if (n) c.add('xmult', 1 + 0.5 * n);
      } },

    /* ----- Défausses ----- */
    { id: 'recycleur', name: 'Recycleur', icon: '♻️', rar: 'commun', desc: 'Chaque défausse contenant une figure rapporte 1 écu.',
      discard: function (run, ch, cards) { if (cards.some(isFace)) addMoney(run, 1); } },
    { id: 'cendres', name: 'Cendres', icon: '🌋', rar: 'rare', v0: 0, desc: '+1 Mult par carte défaussée pendant la table en cours. (Actuel : +{v} Mult)',
      tableStart: function (run, ch) { ch.v = 0; },
      discard: function (run, ch, cards) { ch.v += cards.length; },
      hand: function (c, ch) { if (ch.v > 0) c.add('mult', ch.v); } },
    { id: 'patience', name: 'Patience', icon: '🐌', rar: 'rare', desc: '×2 Mult si aucune défausse n’a été utilisée pendant cette table.',
      hand: function (c) { if (!c.run.stats.tableDiscards) c.add('xmult', 2); } },
    { id: 'rebut', name: 'Rebut', icon: '🪓', rar: 'epique', desc: 'Si la première défausse de la table ne contient qu’une carte, celle-ci est détruite.',
      discard: function (run, ch, cards, info) { if (info.first && cards.length === 1) return [cards[0].id]; } },

    /* ----- Cartes gardées en main ----- */
    { id: 'eventail', name: 'Éventail', icon: '🪭', rar: 'commun', desc: '+10 Jetons par carte gardée en main.',
      hand: function (c) { if (c.held.length) c.add('chips', 10 * c.held.length); } },
    { id: 'acierie', name: 'Aciérie', icon: '🏭', rar: 'rare', desc: 'Les cartes d’acier donnent ×2 Mult au lieu de ×1,5.', mods: { steel2: true } },
    { id: 'ombre', name: 'Ombre portée', icon: '👤', rar: 'epique', unlock: { palier: 4 }, desc: 'Les effets des cartes gardées en main se déclenchent deux fois.', mods: { heldTwice: true } },

    /* ----- Relances ----- */
    { id: 'carillon', name: 'Carillon', icon: '🔔', rar: 'rare', desc: 'Rejoue chaque 2, 3, 4 ou 5 qui compte.',
      retrig: function (c, k) { return k.enh !== 'pierre' && k.r <= 5 ? 1 : 0; } },
    { id: 'ricochet', name: 'Ricochet', icon: '🏓', rar: 'rare', desc: 'Rejoue la dernière carte qui compte.',
      retrig: function (c, k, info) { return info.last ? 1 : 0; } },
    { id: 'tambour', name: 'Tambour', icon: '🥁', rar: 'rare', price: 7, desc: 'Sur la dernière main de la table, rejoue chaque carte qui compte.',
      retrig: function (c) { return c.isLast ? 1 : 0; } },
    { id: 'chorale', name: 'Chorale', icon: '🎶', rar: 'legendaire', unlock: { wins: 1 }, desc: 'Rejoue chaque carte qui compte.',
      retrig: function () { return 1; } },

    /* ----- Sceaux & paquet ----- */
    { id: 'orfevre', name: 'Orfèvre', icon: '⚱️', rar: 'rare', desc: 'Les cartes en Or rapportent 3 écus de plus en fin de manche.', mods: { goldBonus: 3 } },
    { id: 'geologue', name: 'Géologue', icon: '⛏️', rar: 'commun', desc: 'Chaque carte de pierre qui compte donne +6 Mult.',
      card: function (c, k) { if (k.enh === 'pierre') c.add('mult', 6); } },
    { id: 'ferachevel', name: 'Fer à cheval', icon: '🧲', rar: 'rare', desc: 'Toutes les probabilités sont doublées.', mods: { luck: 2 } },
    { id: 'sculpteur', name: 'Sculpteur', icon: '🗽', rar: 'epique', desc: 'À la fin de chaque manche, une carte sans sceau de votre paquet en reçoit un.',
      roundEnd: function (run) {
        var pool = run.deck.filter(function (k) { return !k.enh; });
        if (pool.length) { var keys = Object.keys(SEALS); pool[rint(run, pool.length)].enh = keys[rint(run, keys.length)]; }
        return 0;
      } },
    { id: 'graveur', name: 'Graveur', icon: '✒️', rar: 'rare', desc: 'Chaque carte sans sceau qui compte a 1 chance sur 4 de devenir une carte d’ivoire.',
      afterPlay: function (run, ch, res) {
        if (!res || res.zero) return false;
        res.scoringIds.forEach(function (id) { var k = getCard(run, id); if (k && !k.enh && chanceR(run, 0.25)) k.enh = 'bonus'; });
        return false;
      } },
    { id: 'herbier', name: 'Herbier', icon: '🌿', rar: 'rare', desc: '+2 Mult par carte scellée dans votre paquet. (Actuel : +{a} Mult)',
      vals: { a: function (run) { return run ? 2 * countDeck(run, function (k) { return !!k.enh; }) : 0; } },
      hand: function (c) { var n = countDeck(c.run, function (k) { return !!k.enh; }); if (n) c.add('mult', 2 * n); } },
    { id: 'statue', name: 'Statue', icon: '🗿', rar: 'rare', desc: '+25 Jetons par carte de pierre dans votre paquet. (Actuel : +{a} Jetons)',
      vals: { a: function (run) { return run ? 25 * countDeck(run, function (k) { return k.enh === 'pierre'; }) : 0; } },
      hand: function (c) { var n = countDeck(c.run, function (k) { return k.enh === 'pierre'; }); if (n) c.add('chips', 25 * n); } },
    { id: 'forgeron', name: 'Forgeron', icon: '🔨', rar: 'epique', desc: '×0,2 Mult de plus par carte d’acier dans votre paquet. (Actuel : ×{a} Mult)',
      vals: { a: function (run) { return fmtX(1 + 0.2 * (run ? countDeck(run, function (k) { return k.enh === 'acier'; }) : 0)); } },
      hand: function (c) { var n = countDeck(c.run, function (k) { return k.enh === 'acier'; }); if (n) c.add('xmult', 1 + 0.2 * n); } },
    { id: 'minimaliste', name: 'Minimaliste', icon: '◽', rar: 'epique', desc: '+2 Mult par carte de moins que 52 dans votre paquet. (Actuel : +{a} Mult)',
      vals: { a: function (run) { return run ? 2 * Math.max(0, 52 - run.deck.length) : 0; } },
      hand: function (c) { var n = Math.max(0, 52 - c.run.deck.length); if (n) c.add('mult', 2 * n); } },
    { id: 'foule', name: 'Foule', icon: '👥', rar: 'rare', desc: '+4 Jetons par carte au-delà de 40 dans votre paquet. (Actuel : +{a} Jetons)',
      vals: { a: function (run) { return run ? 4 * Math.max(0, run.deck.length - 40) : 0; } },
      hand: function (c) { var n = Math.max(0, c.run.deck.length - 40); if (n) c.add('chips', 4 * n); } },

    /* ----- Économie ----- */
    { id: 'bourse', name: 'Bourse de cuir', icon: '👝', rar: 'commun', desc: 'En fin de manche, +1 écu de plus par main restante.',
      roundEnd: function (run) { return run.handsLeft; } },
    { id: 'usurier', name: 'Usurier', icon: '🧛', rar: 'rare', desc: 'Intérêts : 1 écu par tranche de 4 écus (au lieu de 5).', mods: { interestStep: 4 } },
    { id: 'sebile', name: 'Sébile', icon: '🥣', rar: 'commun', desc: 'Chaque main jouée contenant une Paire rapporte 1 écu.',
      hand: function (c) { if (c.has('paire')) c.add('money', 1); } },
    { id: 'bonimenteur', name: 'Bonimenteur', icon: '🗣️', rar: 'rare', desc: 'Vos charmes se revendent 2 écus de plus.', mods: { sellBonus: 2 } },
    { id: 'contrebandier', name: 'Contrebandier', icon: '🏴‍☠️', rar: 'rare', desc: '1 relance gratuite à chaque boutique.', mods: { freeReroll: 1 } },
    { id: 'coupon', name: 'Coupon', icon: '✂️', rar: 'commun', desc: 'Les Pochettes coûtent 2 écus de moins.', mods: { packDisc: 2 } },
    { id: 'dragon', name: 'Trésor du dragon', icon: '🐉', rar: 'legendaire', unlock: { palier: 6 }, desc: '×1 Mult de plus par tranche de 25 écus possédés. (Actuel : ×{a} Mult)',
      vals: { a: function (run) { return fmtX(1 + Math.max(0, run ? run.money : 0) / 25); } },
      hand: function (c) { if (c.run.money > 0) c.add('xmult', 1 + c.run.money / 25); } },
    { id: 'loterie', name: 'Billet de loterie', icon: '🎫', rar: 'commun', desc: 'En fin de manche, 1 chance sur 4 de gagner 8 écus.',
      roundEnd: function (run) { return chanceR(run, 0.25) ? 8 : 0; } },
    { id: 'epargne', name: 'Livret d’épargne', icon: '🏧', rar: 'commun', v0: 1, desc: '+{v} écu(s) en fin de manche ; +1 à chaque Boss vaincu.',
      bossBeaten: function (run, ch) { ch.v += 1; },
      roundEnd: function (run, ch) { return ch.v; } },
    { id: 'chasseur', name: 'Chasseur de primes', icon: '🤠', rar: 'rare', desc: '+8 écus à chaque table de Boss remportée.',
      roundEnd: function (run) { return run.round === 2 ? 8 : 0; } },

    /* ----- Consommables ----- */
    { id: 'astrolabe', name: 'Astrolabe', icon: '🪐', rar: 'rare', desc: 'Chaque Grimoire lu : 1 chance sur 2 de donner 1 niveau de plus.',
      onLevel: function (run) { return chanceR(run, 0.5) ? 1 : 0; } },
    { id: 'archiviste', name: 'Archiviste', icon: '🗃️', rar: 'commun', desc: 'Chaque Grimoire lu rapporte 2 écus.',
      onLevel: function (run) { addMoney(run, 2); return 0; } },
    { id: 'devin', name: 'Devin', icon: '🧙', rar: 'rare', desc: 'Crée un Rite aléatoire à chaque table de Boss remportée (s’il reste de la place).',
      roundEnd: function (run) {
        if (run.round === 2 && run.consumables.length < maxCons(run)) run.consumables.push({ kind: 'rite', rite: RITE_IDS[rint(run, RITE_IDS.length)] });
        return 0;
      } },
    { id: 'comete', name: 'Comète', icon: '🌠', rar: 'legendaire', unlock: { ach: 'niveau10' }, desc: 'À chaque table remportée, +1 niveau à votre main la plus jouée.',
      roundEnd: function (run) { levelUp(run, mostPlayed(run)); return 0; } },
    { id: 'pluie', name: 'Pluie d’étoiles', icon: '🌧️', rar: 'rare', desc: '+1 niveau à la main jouée si c’est la dernière main de la table.',
      beforePlay: function (run, ch, info) { if (info.last) run.levels[info.type] = (run.levels[info.type] || 1) + 1; } },

    /* ----- Boss & divers ----- */
    { id: 'exorciste', name: 'Exorciste', icon: '📿', rar: 'legendaire', unlock: { ach: 'stoique' }, desc: 'Les Boss ordinaires n’ont plus aucun effet (pas les Grands Maîtres).' },
    { id: 'vigie', name: 'Vigie', icon: '🔦', rar: 'commun', desc: '+10 Mult à la table du Boss.',
      hand: function (c) { if (c.run.round === 2) c.add('mult', 10); } },
    { id: 'pendule', name: 'Pendule', icon: '🕛', rar: 'rare', desc: '×1,5 Mult sur la première main de chaque table.',
      hand: function (c) { if (c.isFirst) c.add('xmult', 1.5); } },
    { id: 'de', name: 'Dé pipé', icon: '🎲', rar: 'commun', desc: '+0 à +23 Mult, au hasard.',
      hand: function (c) { var n = rint(c.run, 24); if (n) c.add('mult', n); } },
    { id: 'lunettes', name: 'Lunettes', icon: '👓', rar: 'commun', desc: 'Les cartes ne sont plus jamais piochées face cachée.', mods: { reveal: true } },
    { id: 'ancre', name: 'Ancre', icon: '⚓', rar: 'commun', desc: '+1 main par manche, mais −1 carte en main.', mods: { hands: 1, handSize: -1 } }
  ];
  var CHARM_BY_ID = {};
  CHARMS.forEach(function (c) { if (!c.price) c.price = RARITY[c.rar].price; CHARM_BY_ID[c.id] = c; });

  /* ---------- Trophées ---------- */
  function maxLevel(run) { var m = 1; Object.keys(run.levels).forEach(function (k) { if (run.levels[k] > m) m = run.levels[k]; }); return m; }
  function rew(ev) { return ev && ev.type === 'round' && ev.reward ? ev.reward : null; }
  var TROPHIES = [
    { id: 'premiere', name: 'Première mise', icon: '🎲', desc: 'Remporter une première table.', test: function (m, r) { return r && r.stats.rounds >= 1; } },
    { id: 'palier3', name: 'Habitué du salon', icon: '🥉', desc: 'Atteindre le palier 3.', test: function (m, r) { return r && r.palier >= 3; } },
    { id: 'palier6', name: 'Pilier du salon', icon: '🥈', desc: 'Atteindre le palier 6.', test: function (m, r) { return r && r.palier >= 6; } },
    { id: 'victoire', name: 'Maître du salon', icon: '🏆', desc: 'Gagner une partie (8 paliers).', test: function (m, r) { return r && r.won; } },
    { id: 'grandmaitre', name: 'Échec au Maître', icon: '♛', desc: 'Vaincre un Grand Maître.', test: function (m, r, e) { var w = rew(e); return w && w.final; } },
    { id: 'infini12', name: 'Au-delà', icon: '🌀', desc: 'Atteindre le palier 12 en mode infini.', test: function (m, r) { return r && r.palier >= 12; } },
    { id: 'infini16', name: 'Vertige', icon: '🌌', desc: 'Atteindre le palier 16.', test: function (m, r) { return r && r.palier >= 16; } },
    { id: 'main10k', name: 'Belle main', icon: '✋', desc: 'Marquer 10 000 points en une main.', test: function (m, r) { return r && r.stats.bestHand >= 1e4; } },
    { id: 'main100k', name: 'Main de maître', icon: '🖐️', desc: 'Marquer 100 000 points en une main.', test: function (m, r) { return r && r.stats.bestHand >= 1e5; } },
    { id: 'main1m', name: 'Millionnaire', icon: '💎', desc: 'Marquer 1 million de points en une main.', test: function (m, r) { return r && r.stats.bestHand >= 1e6; } },
    { id: 'main100m', name: 'Astronomique', icon: '🔭', desc: 'Marquer 100 millions de points en une main.', test: function (m, r) { return r && r.stats.bestHand >= 1e8; } },
    { id: 'royale', name: 'Sang royal', icon: '👑', desc: 'Jouer une Quinte royale.', test: function (m, r) { return r && r.stats.royal > 0; } },
    { id: 'penta', name: 'Cinq égaux', icon: '🖐', desc: 'Jouer Cinq égaux (5 cartes de même rang).', test: function (m, r) { return r && r.handPlays.penta > 0; } },
    { id: 'fullc', name: 'Haute couture', icon: '🎀', desc: 'Jouer un Full couleur.', test: function (m, r) { return r && r.handPlays.fullc > 0; } },
    { id: 'riche', name: 'Bas de laine', icon: '👛', desc: 'Posséder 50 écus.', test: function (m, r) { return r && r.money >= 50; } },
    { id: 'nabab', name: 'Nabab', icon: '🤑', desc: 'Posséder 150 écus.', test: function (m, r) { return r && r.money >= 150; } },
    { id: 'collection50', name: 'Curieux', icon: '🔍', desc: 'Découvrir 50 charmes.', test: function (m) { return Object.keys(m.discovered).length >= 50; } },
    { id: 'collection100', name: 'Collectionneur', icon: '🗂️', desc: 'Découvrir 100 charmes.', test: function (m) { return Object.keys(m.discovered).length >= 100; } },
    { id: 'legende', name: 'Légendaire', icon: '🌟', desc: 'Posséder un charme légendaire.', test: function (m, r) { return r && r.charms.some(function (c) { var d = CHARM_BY_ID[c.id]; return d && d.rar === 'legendaire'; }); } },
    { id: 'esthete', name: 'Esthète', icon: '🫧', desc: 'Posséder 3 charmes avec une édition.', test: function (m, r) { return r && r.charms.filter(function (c) { return !!c.ed; }).length >= 3; } },
    { id: 'niveau10', name: 'Érudit', icon: '📚', desc: 'Monter une main au niveau 10.', test: function (m, r) { return r && maxLevel(r) >= 10; } },
    { id: 'mince', name: 'Épure', icon: '🪶', desc: 'Avoir un paquet de 30 cartes ou moins.', test: function (m, r) { return r && r.deck.length <= 30; } },
    { id: 'foule', name: 'Tour de Babel', icon: '🗼', desc: 'Avoir un paquet de 70 cartes ou plus.', test: function (m, r) { return r && r.deck.length >= 70; } },
    { id: 'oneshot', name: 'Coup unique', icon: '🎯', desc: 'Remporter une table en une seule main.', test: function (m, r, e) { var w = rew(e); return w && w.hands === 1; } },
    { id: 'souffle', name: 'Dernier souffle', icon: '😮‍💨', desc: 'Remporter une table sur votre dernière main.', test: function (m, r, e) { var w = rew(e); return w && w.lastHand; } },
    { id: 'stoique', name: 'Stoïque', icon: '🗿', desc: 'Vaincre un Boss sans défausser.', test: function (m, r, e) { var w = rew(e); return w && w.boss && w.discards === 0; } },
    { id: 'marchand', name: 'Brocanteur', icon: '🏷️', desc: 'Vendre 10 charmes en une partie.', test: function (m, r) { return r && r.stats.sold >= 10; } },
    { id: 'casse', name: 'Casse-tout', icon: '💥', desc: 'Briser 5 cartes de verre en une partie.', test: function (m, r) { return r && r.stats.broken >= 5; } },
    { id: 'esquive', name: 'Esquiveur', icon: '💨', desc: 'Esquiver 5 tables en une partie.', test: function (m, r) { return r && r.stats.skips >= 5; } },
    { id: 'privileges', name: 'Privilégié', icon: '🎖️', desc: 'Posséder 5 privilèges dans une partie.', test: function (m, r) { return r && r.privs.length >= 5; } },
    { id: 'enjeu4', name: 'Gros joueur', icon: '🥇', desc: 'Gagner à l’Enjeu d’argent (4) ou plus.', test: function (m, r) { return r && r.won && r.mode !== 'challenge' && r.enjeu >= 4; } },
    { id: 'enjeu8', name: 'Diamant brut', icon: '💠', desc: 'Gagner à l’Enjeu de diamant (8).', test: function (m, r) { return r && r.won && r.mode !== 'challenge' && r.enjeu >= 8; } },
    { id: 'paquets5', name: 'Polyvalent', icon: '🎴', desc: 'Gagner avec 5 paquets différents.', test: function (m) { return Object.keys(m.deckWins).length >= 5; } },
    { id: 'defi', name: 'Défi relevé', icon: '⚔️', desc: 'Réussir un défi.', test: function (m) { return Object.keys(m.challenges).length >= 1; } },
    { id: 'defis', name: 'Invaincu', icon: '🛡️', desc: 'Réussir tous les défis.', test: function (m) { return Object.keys(m.challenges).length >= CHALLENGES.length; } },
    { id: 'quotidien', name: 'Rituel du jour', icon: '📅', desc: 'Terminer un défi du jour.', test: function (m) { return m.dailyCount >= 1; } },
    { id: 'parties10', name: 'Assidu', icon: '🪑', desc: 'Jouer 10 parties.', test: function (m) { return m.runs >= 10; } },
    { id: 'parties50', name: 'Meuble du salon', icon: '🛋️', desc: 'Jouer 50 parties.', test: function (m) { return m.runs >= 50; } }
  ];
  var TROPHY_BY_ID = {};
  TROPHIES.forEach(function (t) { TROPHY_BY_ID[t.id] = t; });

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
  function fnv(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  var SEED_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  function seedCode(n) {
    n = n >>> 0; var s = '';
    for (var i = 0; i < 7; i++) { s = SEED_ABC[n % 32] + s; n = Math.floor(n / 32); }
    return s.slice(0, 4) + '-' + s.slice(4);
  }
  function parseSeed(str) {
    var t = String(str || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!t) return null;
    if (t.length === 7 && t.split('').every(function (ch) { return SEED_ABC.indexOf(ch) >= 0; })) {
      var n = 0;
      for (var i = 0; i < 7; i++) n = n * 32 + SEED_ABC.indexOf(t[i]);
      if (n <= 4294967295) return n >>> 0;
    }
    return fnv('graine:' + t);
  }

  /* ---------- Cartes ---------- */
  function rankValue(r) { return r === 14 ? 11 : r > 10 ? 10 : r; }
  function makeCard(s, r, enh, id) { return { id: id == null ? 0 : id, s: s, r: r, enh: enh || null }; }
  function cloneCard(c) {
    var o = { id: c.id, s: c.s, r: c.r, enh: c.enh };
    if (c.ed) o.ed = c.ed;
    if (c.st) o.st = c.st;
    return o;
  }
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
    var sk = opts.twoColors ? function (c) { return colorOf(c.s); } : function (c) { return c.s; };
    var normal = cards.filter(function (c) { return c.enh !== 'pierre'; });
    var byRank = {}, bySuit = {};
    normal.forEach(function (c) {
      (byRank[c.r] = byRank[c.r] || []).push(c);
      (bySuit[sk(c)] = bySuit[sk(c)] || []).push(c);
    });
    var groups = Object.keys(byRank).map(function (k) { return byRank[k]; })
      .sort(function (a, b) { return b.length - a.length || b[0].r - a[0].r; });
    var g0 = groups[0] ? groups[0].length : 0, g1 = groups[1] ? groups[1].length : 0;
    var flush = null;
    Object.keys(bySuit).forEach(function (s) { if (bySuit[s].length >= need && (!flush || bySuit[s].length > flush.length)) flush = bySuit[s]; });
    var straight = normal.length >= need ? findStraight(normal, need) : null;
    var sflush = flush ? findStraight(flush, need) : null;
    var fullCards = g0 >= 3 && g1 >= 2 ? groups[0].concat(groups[1]) : null;
    var fullc = !!(fullCards && fullCards.length >= 5 && fullCards.every(function (c) { return sk(c) === sk(fullCards[0]); }));
    var has = {
      haute: true, paire: g0 >= 2, double: (g0 >= 2 && g1 >= 2) || g0 >= 4, brelan: g0 >= 3,
      suite: !!straight, couleur: !!flush, full: !!fullCards, carre: g0 >= 4, qflush: !!sflush,
      penta: g0 >= 5, fullc: fullc
    };
    var type, sc;
    if (fullc) { type = 'fullc'; sc = fullCards; }
    else if (has.penta) { type = 'penta'; sc = groups[0]; }
    else if (sflush) { type = 'qflush'; sc = sflush.concat(flush); }
    else if (has.carre) { type = 'carre'; sc = groups[0]; }
    else if (has.full) { type = 'full'; sc = fullCards; }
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
  function baseMods() {
    return { handSize: 0, hands: 0, discards: 0, interestCap: 5, interestStep: 5, shopSlots: 0, rerollDisc: 0, four: false, allScore: false,
      charmSlots: 0, consSlots: 0, priceMult: 1, priceAdd: 0, packDisc: 0, sellBonus: 0, freeReroll: 0, luck: 1, twoColors: false,
      allFaces: false, reveal: false, heldTwice: false, steel2: false, goldBonus: 0, noInterest: false, noHandsReward: false,
      smallNoReward: false, targetMult: 1, quint: false, fog: 0, noSeals: false, grimPrice: 0, grimExtra: 0 };
  }
  function addMods(m, x) {
    if (!x) return;
    Object.keys(x).forEach(function (k) {
      var v = x[k];
      if (typeof v === 'boolean') { if (v) m[k] = true; }
      else if (k === 'priceMult' || k === 'targetMult' || k === 'luck') m[k] *= v;
      else if (k === 'interestStep') m[k] = Math.min(m[k], v);
      else if (k === 'fog') m[k] = Math.max(m[k], v);
      else if (k === 'grimPrice') m[k] = v;
      else m[k] = (m[k] || 0) + v;
    });
  }
  function mods(run) {
    var m = baseMods();
    var dk = DECK_BY_ID[run.deckId]; if (dk) addMods(m, dk.mods);
    var chl = run.challenge && CHALLENGE_BY_ID[run.challenge]; if (chl) addMods(m, chl.mods);
    var e = run.enjeu || 1;
    for (var i = 0; i < ENJEUX.length && i < e; i++) addMods(m, ENJEUX[i].mods);
    (run.privs || []).forEach(function (id) { var p = PRIV_BY_ID[id]; if (p) addMods(m, p.mods); });
    (run.charms || []).forEach(function (ch) { var d = CHARM_BY_ID[ch.id]; if (d) addMods(m, d.mods); });
    return m;
  }
  function evalOpts(m) { return { four: m.four, twoColors: m.twoColors }; }
  function hasCharm(run, id) { return run.charms.some(function (c) { return c.id === id; }); }
  function bossDef(run) { return run.boss ? BOSS_BY_ID[run.boss.id] : null; }
  function bossExorcised(run) { var b = bossDef(run); return !!(b && !b.final && hasCharm(run, 'exorciste')); }
  function bossActive(run) { return run.round === 2 && !!run.boss && run.phase === 'play' && !bossExorcised(run); }
  function bossIs(run, id) { return bossActive(run) && run.boss.id === id; }
  function maxCharms(run) { return Math.max(0, MAX_CHARMS + mods(run).charmSlots); }
  function maxCons(run) { return Math.max(0, MAX_CONS + mods(run).consSlots); }
  function charmSlotsUsed(run) { return run.charms.filter(function (c) { return c.ed !== 'fantome'; }).length; }
  function hasCharmRoom(run, ed) { return ed === 'fantome' || charmSlotsUsed(run) < maxCharms(run); }
  function handSize(run) {
    var m = mods(run);
    return Math.max(1, BASE_HAND_SIZE + m.handSize - (bossIs(run, 'etau') || bossIs(run, 'tisserand') ? 1 : 0));
  }
  function mustPlayFive(run) { return mods(run).quint || bossIs(run, 'quintette'); }
  function faceR(run, c) { return c.enh !== 'pierre' && (mods(run).allFaces || (c.r >= 11 && c.r <= 13)); }
  function isDebuffed(run, c) {
    if (!bossActive(run) || c.enh === 'pierre') return false;
    var b = run.boss.id;
    if ((b === 'eclipse' || b === 'reine') && c.s === run.boss.suit) return true;
    if (b === 'masque' && faceR(run, c)) return true;
    if (b === 'reflet' && isEven(c)) return true;
    if (b === 'impair' && isOdd(c)) return true;
    if (b === 'lame' && c.r === 14) return true;
    return false;
  }
  function handBase(run, type) {
    var h = HAND_BY_ID[type];
    var lvl = (bossIs(run, 'brume') || bossIs(run, 'sphinx')) ? 1 : (run.levels[type] || 1);
    return { chips: h.chips + h.lc * (lvl - 1), mult: h.mult + h.lm * (lvl - 1), level: lvl };
  }
  function typesPlayedCount(run) { var n = 0; Object.keys(run.handPlays).forEach(function (k) { if (run.handPlays[k] > 0) n++; }); return n; }
  function mostPlayed(run) {
    var best = 'paire', bn = 0;
    HANDS.forEach(function (h) { var n = run.handPlays[h.id] || 0; if (n > bn || (n === bn && n > 0 && h.rank > HAND_BY_ID[best].rank)) { best = h.id; bn = n; } });
    return best;
  }

  /* ---------- Calcul du score ---------- */
  function scorePlay(run, cards, held, opts) {
    opts = opts || {};
    var m = mods(run);
    FACE_ALL = m.allFaces;
    var ev = evaluate(cards, evalOpts(m));
    var base = handBase(run, ev.type);
    var chips = base.chips, mult = base.mult;
    var events = [];
    var scoring = m.allScore ? cards.slice() : ev.scoring;
    var src = null;
    var gel = bossIs(run, 'gel');
    function add(kind, amt) {
      if (kind === 'chips') chips += amt;
      else if (kind === 'mult') mult += amt;
      else if (kind === 'xmult') mult *= amt;
      else if (kind === 'money') addMoney(run, amt);
      events.push({ kind: kind, amt: amt, src: src, chips: chips, mult: mult });
    }
    var ctx = {
      run: run, m: m, type: ev.type, level: base.level, has: function (t) { return !!ev.has[t]; },
      played: cards, scoring: scoring, held: held, isLast: !!opts.isLast, isFirst: !!opts.first, add: add,
      chance: function (p) { return rnd(run) < p * m.luck; }
    };
    var out = { type: ev.type, royal: ev.royal, name: handLabel(ev.type, ev.royal), level: base.level,
      baseChips: base.chips, baseMult: base.mult, scoringIds: scoring.map(function (c) { return c.id; }), events: events, lasse: false, zero: null };
    var zero = opts.zero || (opts.lasse ? 'lasse' : null);
    if (zero) {
      out.lasse = true; out.zero = zero; out.chips = 0; out.mult = 0; out.total = 0;
      events.push({ kind: 'lasse', reason: zero, src: null, chips: 0, mult: 0 });
      return out;
    }
    var allAsleep = bossIs(run, 'illusion') && opts.first;
    var sleepId = bossIs(run, 'renegat') ? run.boss.sleep : null;
    var active = run.charms.map(function (ch) { return (allAsleep || (sleepId && ch.id === sleepId)) ? null : CHARM_BY_ID[ch.id]; });
    out.asleep = run.charms.map(function (ch, i) { return !active[i]; });
    var firstDone = false;
    scoring.forEach(function (c, si) {
      if (isDebuffed(run, c)) { src = { card: c.id }; events.push({ kind: 'debuff', src: src, chips: chips, mult: mult }); return; }
      var info = { first: !firstDone, last: si === scoring.length - 1, idx: si };
      var reps = 1 + (!gel && c.st === 'echo' ? 1 : 0);
      run.charms.forEach(function (ch, i) { var d = active[i]; if (d && d.retrig) reps += d.retrig(ctx, c, info, ch) || 0; });
      firstDone = true;
      for (var r = 0; r < reps; r++) {
        src = { card: c.id };
        if (r > 0) events.push({ kind: 'retrigger', src: src, chips: chips, mult: mult });
        add('chips', c.enh === 'pierre' ? (gel ? 0 : 50) : rankValue(c.r));
        if (!gel) {
          if (c.enh === 'bonus') add('chips', 30);
          if (c.enh === 'mult') add('mult', 4);
          if (c.enh === 'verre') add('xmult', 2);
          if (c.enh === 'chance') {
            if (ctx.chance(1 / 5)) add('mult', 20);
            if (ctx.chance(1 / 15)) add('money', 20);
          }
          if (c.ed === 'nacre') add('chips', 50);
          if (c.ed === 'irise') add('mult', 10);
          if (c.ed === 'prisme') add('xmult', 1.5);
          if (c.st === 'tresor') add('money', 2);
        }
        run.charms.forEach(function (ch, i) {
          var d = active[i];
          if (d && d.card) { src = { charm: i, card: c.id }; d.card(ctx, c, ch); }
        });
      }
    });
    var heldReps = m.heldTwice ? 2 : 1;
    held.forEach(function (c) {
      if (isDebuffed(run, c)) return;
      for (var r = 0; r < heldReps; r++) {
        src = { held: c.id };
        if (!gel && c.enh === 'acier') add('xmult', m.steel2 ? 2 : 1.5);
        if (!gel && c.st === 'garde') add('mult', 6);
        run.charms.forEach(function (ch, i) {
          var d = active[i];
          if (d && d.held) { src = { charm: i, held: c.id }; d.held(ctx, c, ch); }
        });
      }
    });
    run.charms.forEach(function (ch, i) {
      var d = active[i]; if (!d) return;
      src = { charm: i };
      if (ch.ed === 'nacre') add('chips', 50);
      if (ch.ed === 'irise') add('mult', 10);
      if (d.hand) d.hand(ctx, ch);
      if (ch.ed === 'prisme') add('xmult', 1.5);
    });
    out.chips = chips; out.mult = mult;
    out.total = Math.floor(chips * mult + 1e-9);
    if (!isFinite(out.total)) out.total = Number.MAX_SAFE_INTEGER;
    return out;
  }

  /* ---------- Objectifs ---------- */
  function palierBase(p) {
    if (p <= PALIER_BASE.length) return PALIER_BASE[p - 1];
    return PALIER_BASE[PALIER_BASE.length - 1] * Math.pow(1.7, p - PALIER_BASE.length);
  }
  function roundTarget(t) {
    if (t > 10000) { var p = Math.pow(10, Math.floor(Math.log10(t)) - 2); t = Math.round(t / p) * p; }
    return Math.round(t);
  }
  function targetFor(palier, round, bossId) {
    var t = palierBase(palier) * TABLE_MULT[round];
    var b = bossId && BOSS_BY_ID[bossId];
    if (round === 2 && b && b.tmult) t *= b.tmult;
    return roundTarget(t);
  }
  function targetForRun(run, round) {
    var t = palierBase(run.palier) * TABLE_MULT[round];
    var b = bossDef(run);
    if (round === 2 && b && b.tmult && !bossExorcised(run)) t *= b.tmult;
    t *= mods(run).targetMult;
    return roundTarget(t);
  }

  /* ---------- Déblocages ---------- */
  function isUnlocked(def, meta) {
    if (!def.unlock) return true;
    meta = meta || {};
    if (def.unlock.palier && (meta.bestPalier || 0) >= def.unlock.palier) return true;
    if (def.unlock.wins && (meta.wins || 0) >= def.unlock.wins) return true;
    if (def.unlock.ach && meta.trophies && meta.trophies[def.unlock.ach]) return true;
    return false;
  }
  function unlockText(def) {
    if (!def.unlock) return '';
    if (def.unlock.palier) return 'Atteindre le palier ' + def.unlock.palier;
    if (def.unlock.wins) return def.unlock.wins > 1 ? 'Gagner ' + def.unlock.wins + ' parties' : 'Gagner une partie';
    if (def.unlock.ach) return 'Trophée « ' + (TROPHY_BY_ID[def.unlock.ach] ? TROPHY_BY_ID[def.unlock.ach].name : def.unlock.ach) + ' »';
    return '';
  }
  function challengesUnlocked(meta) { return ((meta && meta.bestPalier) || 0) >= 3; }

  /* ---------- Nouvelle partie ---------- */
  function buildDeck(run) {
    var add = function (s, r, enh) { run.deck.push(makeCard(s, r, enh, run.nextId++)); };
    var s, r, k;
    if (run.challenge === 'miracles') {
      for (k = 0; k < 2; k++) for (s = 0; s < 4; s++) for (r = 11; r <= 14; r++) add(s, r);
      return;
    }
    var d = run.deckId;
    for (s = 0; s < 4; s++) for (r = 2; r <= 14; r++) {
      if (d === 'cour' && r <= 5) continue;
      if (d === 'jumeaux') add(s === 3 ? 0 : s === 2 ? 1 : s, r);
      else if (d === 'chaos') add(rint(run, 4), 2 + rint(run, 13));
      else add(s, r);
    }
    if (d === 'atelier') {
      var keys = Object.keys(SEALS);
      shuffle(run, run.deck.slice()).slice(0, 10).forEach(function (c) { c.enh = keys[rint(run, keys.length)]; });
    }
    if (run.challenge === 'verre') run.deck.forEach(function (c) { c.enh = 'verre'; });
  }
  function newStats() {
    return { handsPlayed: 0, discards: 0, bestHand: 0, bestHandName: '', ecus: 0, charmsBought: 0, grimoires: 0, cardsPlayed: 0, rounds: 0,
      sold: 0, rerolls: 0, packs: 0, rites: 0, broken: 0, skips: 0, bosses: 0, royal: 0, tableHands: 0, tableDiscards: 0, privs: 0 };
  }
  function newRun(seed, meta, opts) {
    opts = opts || {};
    seed = (seed == null ? Math.floor(Math.random() * 4294967295) : seed) >>> 0;
    var chId = opts.challenge && CHALLENGE_BY_ID[opts.challenge] ? opts.challenge : null;
    var deckId = !chId && opts.deck && DECK_BY_ID[opts.deck] ? opts.deck : 'classique';
    var enjeu = chId ? 1 : Math.max(1, Math.min(ENJEUX.length, Math.floor(opts.enjeu || 1)));
    var run = {
      v: VERSION, seed: seed, rng: seed, palier: 1, round: 0, phase: 'select', endless: false, won: false,
      money: START_MONEY, deck: [], drawPile: [], hand: [], hidden: {}, nextId: 1,
      handsLeft: BASE_HANDS, discardsLeft: BASE_DISCARDS, score: 0, target: 0, boss: null, bossesSeen: [],
      charms: [], consumables: [], levels: {}, handPlays: {}, typesPlayed: [],
      shop: null, pending: null, reward: null, seen: [],
      pool: CHARMS.filter(function (c) { return isUnlocked(c, meta); }).map(function (c) { return c.id; }),
      stats: newStats(),
      log: [],
      deckId: deckId, enjeu: enjeu, challenge: chId, mode: opts.mode || (chId ? 'challenge' : 'normal'), daily: opts.daily || null,
      privs: [], privOffer: null, privPalier: 0, favors: [], favorOffers: null, inflation: 0, lastHand: null
    };
    HANDS.forEach(function (h) { run.levels[h.id] = 1; run.handPlays[h.id] = 0; });
    buildDeck(run);
    var dk = DECK_BY_ID[deckId], chl = chId ? CHALLENGE_BY_ID[chId] : null;
    run.money = START_MONEY + (dk.money || 0) + (chl && chl.money || 0);
    if (deckId === 'astrologue') { run.consumables.push({ kind: 'grimoire', hand: randomHandForGrimoire(run) }, { kind: 'grimoire', hand: randomHandForGrimoire(run) }); }
    if (deckId === 'mecene') {
      run.privs.push('etal');
      var commons = run.pool.filter(function (id) { return CHARM_BY_ID[id].rar === 'commun'; });
      if (commons.length) { var cid = commons[rint(run, commons.length)]; run.charms.push({ id: cid, v: CHARM_BY_ID[cid].v0 || 0 }); run.seen.push(cid); }
    }
    rollFavors(run);
    pickBoss(run);
    run.target = targetForRun(run, 0);
    return run;
  }
  function dailySetup(dateStr) {
    var h = fnv('carre-jour-' + dateStr);
    return { seed: fnv('graine-jour-' + dateStr), deck: DECKS[h % DECKS.length].id, enjeu: 1 + ((h >>> 8) % 3), date: dateStr };
  }
  function pickBoss(run) {
    var final = run.palier % FINAL_PALIER === 0;
    var fit = function (b) { return final ? !!b.final : (!b.final && b.min <= run.palier); };
    var avail = BOSSES.filter(function (b) { return fit(b) && run.bossesSeen.indexOf(b.id) < 0; });
    if (!avail.length) {
      run.bossesSeen = run.bossesSeen.filter(function (id) { var b = BOSS_BY_ID[id]; return b && !fit(b); });
      avail = BOSSES.filter(fit);
    }
    var b = avail[rint(run, avail.length)];
    run.bossesSeen.push(b.id);
    run.boss = { id: b.id, suit: (b.id === 'eclipse' || b.id === 'reine') ? rint(run, 4) : null };
  }
  function bossInfo(run) {
    if (!run.boss) return null;
    var b = BOSS_BY_ID[run.boss.id];
    if (!b) return null;
    var desc = b.desc;
    if (b.live && run.boss.suit != null) desc = b.live.replace('{s}', SUITS[run.boss.suit] + ' (' + SUIT_NAMES[run.boss.suit] + ')');
    if (b.id === 'renegat' && run.boss.sleep && CHARM_BY_ID[run.boss.sleep]) desc += ' Endormi : ' + CHARM_BY_ID[run.boss.sleep].name + '.';
    if (b.id === 'mendiant' && run.boss.taken) desc += ' (−' + run.boss.taken + ' écus)';
    return { id: b.id, name: b.name, icon: b.icon, desc: desc, final: !!b.final, disabled: bossExorcised(run) };
  }
  function rollFavors(run) { run.favorOffers = [FAVORS[rint(run, FAVORS.length)].id, FAVORS[rint(run, FAVORS.length)].id]; }

  function draw(run, limit) {
    var m = mods(run);
    var hs = handSize(run), n = 0;
    var fog = m.reveal ? 0 : Math.max(m.fog, bossIs(run, 'brouillard') ? 0.25 : 0);
    while (run.hand.length < hs && run.drawPile.length && (limit == null || n < limit)) {
      var id = run.drawPile.pop();
      run.hand.push(id); n++;
      if (fog && rnd(run) < fog) run.hidden[id] = 1;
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
    run.stats.tableHands = 0; run.stats.tableDiscards = 0;
    if (run.boss) { delete run.boss.sleep; delete run.boss.taken; }
    run.target = targetForRun(run, run.round);
    run.handsLeft = Math.max(1, BASE_HANDS + m.hands - (bossIs(run, 'metronome') || bossIs(run, 'tisserand') ? 1 : 0));
    var fi = run.favors.indexOf('renfort');
    if (fi >= 0) { run.handsLeft++; run.favors.splice(fi, 1); }
    run.discardsLeft = bossIs(run, 'puritain') ? 0 : Math.max(0, BASE_DISCARDS + m.discards);
    if (bossIs(run, 'mendiant')) { var lost = Math.floor(Math.max(0, run.money) / 2); run.money -= lost; run.boss.taken = lost; }
    if (bossIs(run, 'renegat') && run.charms.length) run.boss.sleep = run.charms[rint(run, run.charms.length)].id;
    run.charms.forEach(function (ch) { var d = CHARM_BY_ID[ch.id]; if (d && d.tableStart) d.tableStart(run, ch); });
    run.drawPile = shuffle(run, run.deck.map(function (c) { return c.id; }));
    run.hand = [];
    draw(run);
    return { ok: true };
  }

  /* Esquiver une petite ou grande table : pas de gains ni de boutique, mais une faveur. */
  function skipTable(run) {
    if (run.phase !== 'select' || run.round >= 2) return fail('Impossible d’esquiver cette table.');
    if (!run.favorOffers) rollFavors(run);
    var f = run.favorOffers[run.round];
    var info = applyFavor(run, f);
    run.round++;
    run.stats.skips++;
    run.target = targetForRun(run, run.round);
    return { ok: true, favor: f, info: info };
  }
  function applyFavor(run, f) {
    var info = {};
    if (f === 'pecule') { addMoney(run, 8); info.money = 8; }
    else if (f === 'etude') { var h = mostPlayed(run); levelUp(run, h); info.hand = h; }
    else if (f === 'bougies') { for (var i = 0; i < 2; i++) if (run.consumables.length < maxCons(run)) run.consumables.push({ kind: 'rite', rite: RITE_IDS[rint(run, RITE_IDS.length)] }); }
    else if (f === 'lustre') {
      var pool = run.charms.filter(function (c) { return !c.ed; });
      if (pool.length) { var c = pool[rint(run, pool.length)]; c.ed = 'nacre'; info.charm = c.id; }
      else { addMoney(run, 5); info.money = 5; }
    } else run.favors.push(f);
    return info;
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
    var ev = evaluate(cards, evalOpts(mods(run)));
    var b = handBase(run, ev.type);
    return { type: ev.type, name: handLabel(ev.type, ev.royal), level: b.level, chips: b.chips, mult: b.mult,
      scoringIds: ev.scoring.map(function (c) { return c.id; }) };
  }

  function play(run, ids) {
    var err = validateSelection(run, ids);
    if (err) return fail(err);
    var m = mods(run);
    if ((m.quint || bossIs(run, 'quintette')) && ids.length !== 5) return fail('Il faut jouer exactement 5 cartes.');
    FACE_ALL = m.allFaces;
    var cards = ids.map(function (id) { return getCard(run, id); });
    var held = run.hand.filter(function (id) { return ids.indexOf(id) < 0; }).map(function (id) { return getCard(run, id); });
    var pre = evaluate(cards, evalOpts(m));
    var first = run.typesPlayed.length === 0;
    var isLast = run.handsLeft === 1;
    run.charms.forEach(function (ch) {
      var d = CHARM_BY_ID[ch.id];
      if (d && d.beforePlay) d.beforePlay(run, ch, { type: pre.type, first: first, last: isLast });
    });
    ids.forEach(function (id) { delete run.hidden[id]; });
    var zero = null;
    if (bossIs(run, 'lasse') && run.typesPlayed.indexOf(pre.type) >= 0) zero = 'lasse';
    if (bossIs(run, 'tyran') && run.typesPlayed.length && pre.type !== run.typesPlayed[0]) zero = 'tyran';
    var played = cards.map(cloneCard);
    var res = scorePlay(run, cards, held, { isLast: isLast, first: first, zero: zero });
    run.score += res.total;
    run.handsLeft -= 1;
    run.typesPlayed.push(res.type);
    run.handPlays[res.type] = (run.handPlays[res.type] || 0) + 1;
    run.lastHand = res.type;
    run.stats.handsPlayed++;
    run.stats.tableHands++;
    run.stats.cardsPlayed += cards.length;
    if (res.royal) run.stats.royal++;
    if (res.total > run.stats.bestHand) { run.stats.bestHand = res.total; run.stats.bestHandName = res.name; }
    var removedCharms = [];
    for (var i = run.charms.length - 1; i >= 0; i--) {
      var ch = run.charms[i], d = CHARM_BY_ID[ch.id];
      if (d && d.afterPlay && d.afterPlay(run, ch, res)) { removedCharms.push(ch.id); run.charms.splice(i, 1); }
    }
    var scoredSet = {};
    if (!res.zero) res.scoringIds.forEach(function (id) { scoredSet[id] = 1; });
    var broken = [];
    var gel = bossIs(run, 'gel');
    cards.forEach(function (c) {
      if (!gel && c.enh === 'verre' && scoredSet[c.id] && !isDebuffed(run, c) && run.deck.length - broken.length > MIN_DECK && rnd(run) < 0.25 * m.luck) broken.push(c.id);
    });
    if (broken.length) {
      run.stats.broken += broken.length;
      run.charms.forEach(function (ch2) { var d2 = CHARM_BY_ID[ch2.id]; if (d2 && d2.broken) d2.broken(run, ch2, broken.length); });
    }
    run.deck = run.deck.filter(function (c) { return broken.indexOf(c.id) < 0; });
    run.hand = run.hand.filter(function (id) { return ids.indexOf(id) < 0; });
    if (bossIs(run, 'reine')) run.boss.suit = rint(run, 4);
    var roundWon = run.score >= run.target;
    var over = false, avalanche = [];
    if (roundWon) finishRound(run);
    else {
      if (bossIs(run, 'avalanche')) {
        for (var a = 0; a < 2 && run.hand.length; a++) avalanche.push(run.hand.splice(rint(run, run.hand.length), 1)[0]);
        avalanche.forEach(function (id) { delete run.hidden[id]; });
      }
      draw(run, bossIs(run, 'serpent') ? 3 : null);
      if (run.handsLeft <= 0 || run.hand.length === 0) { over = true; run.phase = 'over'; }
    }
    res.ok = true;
    res.played = played;
    res.broken = broken;
    res.avalanche = avalanche;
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
    var m = mods(run);
    FACE_ALL = m.allFaces;
    var cards = ids.map(function (id) { return getCard(run, id); });
    var first = !run.stats.tableDiscards;
    run.discardsLeft--;
    run.stats.discards++;
    run.stats.tableDiscards++;
    var destroy = [];
    run.charms.forEach(function (ch) {
      var d = CHARM_BY_ID[ch.id];
      if (d && d.discard) { var r = d.discard(run, ch, cards, { first: first }); if (r && r.length) destroy = destroy.concat(r); }
    });
    var created = 0;
    if (!bossIs(run, 'gel')) cards.forEach(function (c) {
      if (c.st === 'savoir' && run.consumables.length < maxCons(run)) { run.consumables.push({ kind: 'grimoire', hand: randomHandForGrimoire(run) }); created++; }
    });
    ids.forEach(function (id) { delete run.hidden[id]; });
    run.hand = run.hand.filter(function (id) { return ids.indexOf(id) < 0; });
    destroy = destroy.filter(function (id) { return run.deck.length > MIN_DECK && (run.deck = run.deck.filter(function (k) { return k.id !== id; })); });
    draw(run, bossIs(run, 'serpent') ? 3 : null);
    if (run.hand.length === 0) run.phase = 'over';
    return { ok: true, ids: ids.slice(), destroyed: destroy, created: created };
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
  /* Réordonne la main (glisser-déposer) : order = permutation des ids en main. */
  function reorderHand(run, order) {
    if (!Array.isArray(order) || order.length !== run.hand.length) return fail('Ordre invalide.');
    var a = order.slice().sort(), b = run.hand.slice().sort();
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return fail('Ordre invalide.');
    run.hand = order.slice();
    return { ok: true };
  }

  function finishRound(run) {
    var m = mods(run);
    var lines = [];
    var isBoss = run.round === 2;
    var bd = bossDef(run);
    var final = isBoss && bd && bd.final;
    var baseAmt = final ? FINAL_REWARD : TABLE_REWARD[run.round];
    if (run.round === 0 && m.smallNoReward) baseAmt = 0;
    lines.push({ label: TABLE_NAMES[run.round] + ' remportée', amt: baseAmt });
    if (run.handsLeft > 0 && !m.noHandsReward) lines.push({ label: 'Mains restantes (' + run.handsLeft + ')', amt: run.handsLeft });
    var cap = Math.max(0, m.interestCap);
    if (!m.noInterest && cap > 0) {
      var interest = Math.min(Math.floor(Math.max(0, run.money) / m.interestStep), cap);
      if (interest > 0) lines.push({ label: 'Intérêts (1 par ' + m.interestStep + ' écus, max ' + cap + ')', amt: interest });
    }
    var gold = 0;
    if (!bossIs(run, 'gel')) run.hand.forEach(function (id) { var c = getCard(run, id); if (c && c.enh === 'or') gold += 3 + m.goldBonus; });
    if (gold) lines.push({ label: 'Cartes en Or gardées', amt: gold });
    if (isBoss) {
      run.stats.bosses++;
      run.charms.forEach(function (ch) { var d = CHARM_BY_ID[ch.id]; if (d && d.bossBeaten) d.bossBeaten(run, ch); });
      var pi = run.favors.indexOf('placement');
      if (pi >= 0) { run.favors.splice(pi, 1); lines.push({ label: 'Placement', amt: 15 }); }
    }
    run.charms.forEach(function (ch) {
      var d = CHARM_BY_ID[ch.id];
      if (d && d.roundEnd) { var g = d.roundEnd(run, ch); if (g) lines.push({ label: d.name, amt: g }); }
    });
    var dead = run.charms.filter(function (ch) { return ch.dead; }).map(function (ch) { return ch.id; });
    run.charms = run.charms.filter(function (ch) { return !ch.dead; });
    var total = lines.reduce(function (a, l) { return a + l.amt; }, 0);
    run.reward = { lines: lines, total: total, score: run.score, target: run.target, palier: run.palier, round: run.round,
      hands: run.stats.tableHands, discards: run.stats.tableDiscards, lastHand: run.handsLeft === 0, boss: isBoss, final: !!final, dead: dead };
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
      rollFavors(run);
    } else run.round++;
    run.target = targetForRun(run, run.round);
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
  var GRIM_WEIGHTS = { haute: 6, paire: 12, double: 12, brelan: 11, suite: 9, couleur: 9, full: 8, carre: 5, qflush: 3, penta: 1, fullc: 1 };
  function randomHandForGrimoire(run) {
    var tot = 0; HANDS.forEach(function (h) { tot += GRIM_WEIGHTS[h.id]; });
    var x = rnd(run) * tot;
    for (var i = 0; i < HANDS.length; i++) { x -= GRIM_WEIGHTS[HANDS[i].id]; if (x < 0) return HANDS[i].id; }
    return 'paire';
  }
  function priceOf(run, base, kind, m) {
    m = m || mods(run);
    var p = base;
    if (kind === 'grimoire' && m.grimPrice) p = m.grimPrice;
    if (kind === 'pack') p = Math.max(1, p - m.packDisc);
    p = Math.max(1, Math.round(p * m.priceMult));
    return p + m.priceAdd + (run.inflation || 0);
  }
  function pickCharmOffer(run, exclude, rar) {
    var owned = {};
    run.charms.forEach(function (c) { owned[c.id] = 1; });
    exclude.forEach(function (id) { owned[id] = 1; });
    var pool = run.pool.filter(function (id) { return !owned[id] && CHARM_BY_ID[id] && (!rar || CHARM_BY_ID[id].rar === rar); });
    if (!pool.length) return null;
    var tot = 0;
    pool.forEach(function (id) { tot += RARITY[CHARM_BY_ID[id].rar].w; });
    var x = rnd(run) * tot;
    for (var i = 0; i < pool.length; i++) { x -= RARITY[CHARM_BY_ID[pool[i]].rar].w; if (x < 0) return pool[i]; }
    return pool[pool.length - 1];
  }
  function rollEdition(run, charm) {
    var x = rnd(run);
    if (charm && x < 0.015) return 'fantome';
    if (x < 0.035) return 'prisme';
    if (x < 0.075) return 'irise';
    if (x < 0.135) return 'nacre';
    return null;
  }
  function charmOffer(run, id, m) {
    var ed = rollEdition(run, true);
    var o = { kind: 'charm', id: id, price: priceOf(run, CHARM_BY_ID[id].price + (ed ? EDITIONS[ed].price : 0), 'charm', m) };
    if (ed) o.ed = ed;
    if (run.seen.indexOf(id) < 0) run.seen.push(id);
    return o;
  }
  function makeConsumableOffer(run, m) {
    var x = rnd(run);
    if (x < 0.38) return { kind: 'grimoire', hand: randomHandForGrimoire(run), price: priceOf(run, GRIMOIRE_PRICE, 'grimoire', m) };
    if (x < 0.68) return { kind: 'rite', rite: RITE_IDS[rint(run, RITE_IDS.length)], price: priceOf(run, RITE_PRICE, 'rite', m) };
    if (x < 0.84 && !m.noSeals) {
      var keys = Object.keys(SEALS);
      return { kind: 'seal', seal: keys[rint(run, keys.length)], price: priceOf(run, SEAL_PRICE, 'seal', m) };
    }
    if (x < 0.93) {
      var sk = Object.keys(STAMPS);
      return { kind: 'stamp', stamp: sk[rint(run, sk.length)], price: priceOf(run, STAMP_PRICE, 'stamp', m) };
    }
    var t = rnd(run) < 0.5 ? 'gomme' : 'copiste';
    return { kind: 'tool', tool: t, price: priceOf(run, TOOLS[t].price, 'tool', m) };
  }
  function packOffer(run, m) {
    var keys = Object.keys(PACKS);
    var x = rnd(run);
    var pk = x < 0.4 ? 'charmes' : keys[rint(run, keys.length)];
    var size = rnd(run) < 0.25 ? 'g' : 'n';
    return { kind: 'pack', pack: pk, size: size, price: priceOf(run, PACK_PRICE[size], 'pack', m) };
  }
  function fillOffers(run) {
    var m = mods(run);
    var offers = [], ids = [];
    var n = 2 + m.shopSlots;
    for (var i = 0; i < n; i++) {
      var id = pickCharmOffer(run, ids);
      if (id) { ids.push(id); offers.push(charmOffer(run, id, m)); }
      else offers.push(makeConsumableOffer(run, m));
    }
    offers.push(makeConsumableOffer(run, m));
    offers.push(makeConsumableOffer(run, m));
    return offers;
  }
  function pickPriv(run) {
    var c = PRIVS.filter(function (p) { return run.privs.indexOf(p.id) < 0 && (!p.req || run.privs.indexOf(p.req) >= 0); });
    return c.length ? c[rint(run, c.length)].id : null;
  }
  function privPrice(run) { return priceOf(run, PRIV_PRICE, 'priv'); }
  function genShop(run) {
    var m = mods(run);
    if (run.privPalier !== run.palier) { run.privPalier = run.palier; run.privOffer = pickPriv(run); }
    var shop = { offers: fillOffers(run), rerollCost: Math.max(1, 4 - m.rerollDisc), rerolls: 0, free: m.freeReroll };
    shop.offers.push(packOffer(run, m), packOffer(run, m));
    var favs = run.favors;
    if (favs.indexOf('relances') >= 0) shop.free += 2;
    if (favs.indexOf('bon') >= 0) { for (var i = 0; i < shop.offers.length; i++) if (shop.offers[i].kind === 'charm') { shop.offers[i].price = 0; break; } }
    if (favs.indexOf('pochette') >= 0) shop.offers.push({ kind: 'pack', pack: 'charmes', size: 'g', price: 0 });
    run.favors = favs.filter(function (f) { return f === 'renfort' || f === 'placement'; });
    run.shop = shop;
  }
  function reroll(run) {
    if (run.phase !== 'shop' || !run.shop) return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
    var free = (run.shop.free || 0) > 0;
    if (!free && run.money < run.shop.rerollCost) return fail('Pas assez d’écus.');
    if (free) run.shop.free--;
    else { run.money -= run.shop.rerollCost; run.shop.rerollCost++; }
    run.shop.rerolls++;
    run.stats.rerolls++;
    var packs = run.shop.offers.filter(function (o) { return o.kind === 'pack'; });
    run.shop.offers = fillOffers(run).concat(packs);
    return { ok: true, free: free };
  }
  function sellValue(ch, run) {
    var d = CHARM_BY_ID[ch.id];
    var base = (d ? d.price : 2) + (ch.ed && EDITIONS[ch.ed] ? EDITIONS[ch.ed].price : 0);
    return Math.max(1, Math.floor(base / 2)) + (run ? mods(run).sellBonus : 0);
  }
  function inflate(run) {
    if (run.challenge !== 'inflation') return;
    run.inflation = (run.inflation || 0) + 1;
    if (run.shop) run.shop.offers.forEach(function (o) { if (!o.sold && o.price > 0) o.price++; });
  }
  function randomDeckIds(run, n) { return shuffle(run, run.deck.map(function (c) { return c.id; })).slice(0, n); }

  function buy(run, idx, opts) {
    opts = opts || {};
    if (run.phase !== 'shop' || !run.shop) return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
    var o = run.shop.offers[idx];
    if (!o || o.sold) return fail('Article indisponible.');
    if (run.money < o.price) return fail('Pas assez d’écus.');
    if (o.kind === 'charm') {
      if (!hasCharmRoom(run, o.ed)) return fail('Emplacements de charmes pleins : vendez-en un.');
      var d = CHARM_BY_ID[o.id];
      var ch = { id: o.id, v: d.v0 || 0 };
      if (o.ed) ch.ed = o.ed;
      run.charms.push(ch);
      run.stats.charmsBought++;
    } else if (o.kind === 'grimoire') {
      if (opts.use) levelUp(run, o.hand, { grimoire: true });
      else {
        if (run.consumables.length >= maxCons(run)) return fail('Emplacements pleins : lisez le grimoire directement.');
        run.consumables.push({ kind: 'grimoire', hand: o.hand });
      }
    } else if (o.kind === 'rite') {
      var rd = RITES[o.rite];
      if (opts.use) {
        if (rd.n) run.pending = { kind: 'rite', rite: o.rite, n: rd.n, choices: randomDeckIds(run, 8), from: 'shop', price: o.price, offer: idx };
        else { var rr = applyRite(run, o.rite, []); if (!rr.ok) return rr; }
      } else {
        if (run.consumables.length >= maxCons(run)) return fail('Emplacements pleins : utilisez le rite directement.');
        run.consumables.push({ kind: 'rite', rite: o.rite });
      }
    } else if (o.kind === 'pack') {
      run.pending = { kind: 'pack', pack: o.pack, size: o.size, options: genPackOptions(run, o.pack, PACK_SIZE[o.size] || 3), price: o.price, offer: idx };
      run.stats.packs++;
    } else {
      if (o.kind === 'tool' && o.tool === 'gomme' && run.deck.length <= MIN_DECK) return fail('Votre paquet est déjà trop mince.');
      run.pending = { kind: o.kind, seal: o.seal || null, tool: o.tool || null, stamp: o.stamp || null, choices: randomDeckIds(run, 6), price: o.price, offer: idx };
    }
    run.money -= o.price;
    o.sold = true;
    inflate(run);
    return { ok: true, offer: o };
  }
  function buyPriv(run) {
    if (run.phase !== 'shop' || !run.shop) return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
    if (!run.privOffer) return fail('Aucun privilège disponible.');
    var price = privPrice(run);
    if (run.money < price) return fail('Pas assez d’écus.');
    run.money -= price;
    var id = run.privOffer;
    run.privs.push(id);
    run.privOffer = null;
    run.stats.privs++;
    inflate(run);
    return { ok: true, id: id };
  }
  function genPackOptions(run, pack, n) {
    var out = [], used = [];
    for (var i = 0; i < n; i++) {
      if (pack === 'charmes') {
        var id = pickCharmOffer(run, used);
        if (!id) { out.push({ kind: 'grimoire', hand: randomHandForGrimoire(run) }); continue; }
        used.push(id);
        if (run.seen.indexOf(id) < 0) run.seen.push(id);
        var o = { kind: 'charm', id: id }; var ed = rollEdition(run, true); if (ed) o.ed = ed;
        out.push(o);
      } else if (pack === 'grimoires') {
        var h = randomHandForGrimoire(run), tries = 0;
        while (used.indexOf(h) >= 0 && tries++ < 10) h = randomHandForGrimoire(run);
        used.push(h); out.push({ kind: 'grimoire', hand: h });
      } else if (pack === 'rites') {
        var r = RITE_IDS[rint(run, RITE_IDS.length)], t2 = 0;
        while (used.indexOf(r) >= 0 && t2++ < 10) r = RITE_IDS[rint(run, RITE_IDS.length)];
        used.push(r); out.push({ kind: 'rite', rite: r });
      } else {
        var c = { s: rint(run, 4), r: 2 + rint(run, 13), enh: null };
        if (rnd(run) < 0.35) { var keys = Object.keys(SEALS); c.enh = keys[rint(run, keys.length)]; }
        var e2 = rollEdition(run, false); if (e2 || rnd(run) < 0.08) c.ed = e2 || 'nacre';
        if (rnd(run) < 0.12) { var sk = Object.keys(STAMPS); c.st = sk[rint(run, sk.length)]; }
        out.push({ kind: 'card', card: c });
      }
    }
    return out;
  }
  function choosePack(run, i) {
    var p = run.pending;
    if (!p || p.kind !== 'pack') return fail('Aucune pochette ouverte.');
    var o = p.options[i];
    if (!o) return fail('Choix invalide.');
    var info = { ok: true, option: o };
    if (o.kind === 'charm') {
      if (!hasCharmRoom(run, o.ed)) return fail('Emplacements de charmes pleins : vendez-en un ou passez.');
      var ch = { id: o.id, v: CHARM_BY_ID[o.id].v0 || 0 }; if (o.ed) ch.ed = o.ed;
      run.charms.push(ch); run.stats.charmsBought++;
    } else if (o.kind === 'grimoire') {
      info.level = levelUp(run, o.hand, { grimoire: true });
    } else if (o.kind === 'card') {
      var nc = makeCard(o.card.s, o.card.r, o.card.enh, run.nextId++);
      if (o.card.ed) nc.ed = o.card.ed;
      if (o.card.st) nc.st = o.card.st;
      run.deck.push(nc); info.card = cloneCard(nc);
    } else if (o.kind === 'rite') {
      var rd = RITES[o.rite];
      if (rd.n) {
        run.pending = { kind: 'rite', rite: o.rite, n: rd.n, choices: randomDeckIds(run, 8), from: 'pack' };
        info.chain = true;
        return info;
      }
      var rr = applyRite(run, o.rite, []);
      if (!rr.ok) return rr;
      info.rite = rr;
    }
    run.pending = null;
    return info;
  }
  function applyPending(run, arg) {
    var p = run.pending;
    if (!p) return fail('Rien à appliquer.');
    if (p.kind === 'pack') return choosePack(run, arg);
    var ids = Array.isArray(arg) ? arg : [arg];
    var max = p.kind === 'rite' ? p.n : 1;
    if (!ids.length) return fail('Choisissez une carte.');
    if (ids.length > max) return fail(max + ' carte(s) au plus.');
    var seen = {};
    for (var i = 0; i < ids.length; i++) {
      if (p.choices.indexOf(ids[i]) < 0 || seen[ids[i]]) return fail('Carte invalide.');
      seen[ids[i]] = 1;
    }
    var cards = ids.map(function (id) { return getCard(run, id); });
    if (cards.some(function (c) { return !c; })) return fail('Carte introuvable.');
    var c = cards[0];
    if (p.kind === 'rite') {
      var rr = applyRite(run, p.rite, cards);
      if (!rr.ok) return rr;
      run.pending = null;
      rr.cards = cards.map(cloneCard);
      return rr;
    }
    if (p.kind === 'seal') c.enh = p.seal;
    else if (p.kind === 'stamp') c.st = p.stamp;
    else if (p.tool === 'gomme') {
      if (run.deck.length <= MIN_DECK) return fail('Paquet trop mince.');
      run.deck = run.deck.filter(function (k) { return k.id !== c.id; });
    } else if (p.tool === 'copiste') {
      var cp = makeCard(c.s, c.r, c.enh, run.nextId++); if (c.ed) cp.ed = c.ed; if (c.st) cp.st = c.st;
      run.deck.push(cp);
    }
    run.pending = null;
    return { ok: true, card: cloneCard(c) };
  }
  function cancelPending(run) {
    var p = run.pending;
    if (!p) return fail('Rien à annuler.');
    if (p.kind === 'pack' || (p.kind === 'rite' && p.from === 'pack')) { run.pending = null; return { ok: true, skipped: true }; }
    if (p.kind === 'rite' && p.from === 'cons') { run.consumables.push({ kind: 'rite', rite: p.rite }); run.pending = null; return { ok: true }; }
    run.money += p.price;
    if (run.shop && run.shop.offers[p.offer]) run.shop.offers[p.offer].sold = false;
    run.pending = null;
    return { ok: true };
  }
  function skipPack(run) { return cancelPending(run); }

  function applyRite(run, id, cards) {
    var d = RITES[id];
    if (!d) return fail('Rite inconnu.');
    var info = { ok: true, rite: id };
    var m = mods(run);
    if (d.suit != null) cards.forEach(function (c) { c.s = d.suit; });
    else if (id === 'ascension') cards.forEach(function (c) { if (c.r < 14) c.r++; });
    else if (id === 'abime') {
      if (run.deck.length - cards.length < MIN_DECK) return fail('Votre paquet est déjà trop mince.');
      var gone = cards.map(function (c) { return c.id; });
      run.deck = run.deck.filter(function (k) { return gone.indexOf(k.id) < 0; });
      run.hand = run.hand.filter(function (h) { return gone.indexOf(h) < 0; });
      run.drawPile = run.drawPile.filter(function (h) { return gone.indexOf(h) < 0; });
      gone.forEach(function (g) { delete run.hidden[g]; });
      if (run.phase === 'play') draw(run);
      info.destroyed = gone;
    } else if (id === 'reflet') {
      var c = cards[0], cp = makeCard(c.s, c.r, c.enh, run.nextId++); if (c.ed) cp.ed = c.ed; if (c.st) cp.st = c.st;
      run.deck.push(cp);
    } else if (id === 'alchimie') { var keys = Object.keys(SEALS); cards[0].enh = keys[rint(run, keys.length)]; }
    else if (id === 'estampe') { var sk = Object.keys(STAMPS); cards[0].st = sk[rint(run, sk.length)]; }
    else if (id === 'prisme') { cards[0].ed = ['nacre', 'irise', 'prisme'][rint(run, 3)]; }
    else if (id === 'heritage') { var g = Math.min(Math.max(0, run.money), 20); addMoney(run, g); info.money = g; }
    else if (id === 'mecene') {
      if (!hasCharmRoom(run)) return fail('Aucun emplacement de charme libre.');
      var cid = pickCharmOffer(run, [], 'commun');
      if (!cid) return fail('Aucun charme disponible.');
      run.charms.push({ id: cid, v: CHARM_BY_ID[cid].v0 || 0 });
      if (run.seen.indexOf(cid) < 0) run.seen.push(cid);
      info.charm = cid;
    } else if (id === 'fortune') {
      var pool = run.charms.filter(function (ch) { return !ch.ed; });
      if (!pool.length) return fail('Aucun charme sans édition.');
      if (rnd(run) < m.luck / 3) {
        var ch = pool[rint(run, pool.length)];
        var x = rnd(run); ch.ed = x < 0.5 ? 'nacre' : x < 0.85 ? 'irise' : 'prisme';
        info.charm = ch.id; info.ed = ch.ed;
      } else info.miss = true;
    } else if (id === 'savant') {
      if (run.consumables.length >= maxCons(run)) return fail('Aucun emplacement de consommable libre.');
      var n = 0;
      while (n < 2 && run.consumables.length < maxCons(run)) { run.consumables.push({ kind: 'grimoire', hand: randomHandForGrimoire(run) }); n++; }
      info.count = n;
    } else if (id === 'juge') { var h = run.lastHand || 'paire'; levelUp(run, h); info.hand = h; info.level = run.levels[h]; }
    else if (id === 'marche') {
      var tot = 0; run.charms.forEach(function (ch2) { tot += sellValue(ch2, run); });
      var gm = Math.min(25, tot); addMoney(run, gm); info.money = gm;
    }
    run.stats.rites++;
    return info;
  }

  function sell(run, idx) {
    if (run.phase !== 'shop' && run.phase !== 'play' && run.phase !== 'select') return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
    var ch = run.charms[idx];
    if (!ch) return fail('Aucun charme ici.');
    var v = sellValue(ch, run);
    run.money += v;
    run.charms.splice(idx, 1);
    run.stats.sold++;
    return { ok: true, value: v };
  }
  function moveCharm(run, from, to) {
    if (from === to || !run.charms[from] || to < 0 || to >= run.charms.length) return fail('Déplacement impossible.');
    var c = run.charms.splice(from, 1)[0];
    run.charms.splice(to, 0, c);
    return { ok: true };
  }
  function levelUp(run, hand, opts) {
    opts = opts || {};
    var n = 1;
    if (opts.grimoire) {
      n += mods(run).grimExtra;
      run.stats.grimoires++;
      run.charms.forEach(function (ch) { var d = CHARM_BY_ID[ch.id]; if (d && d.onLevel) n += d.onLevel(run, ch, hand) || 0; });
    }
    run.levels[hand] = (run.levels[hand] || 1) + n;
    return run.levels[hand];
  }
  function useConsumable(run, idx, targets) {
    if (['play', 'shop', 'select'].indexOf(run.phase) < 0) return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
    var c = run.consumables[idx];
    if (!c) return fail('Rien ici.');
    if (c.kind === 'grimoire') {
      run.consumables.splice(idx, 1);
      var lv = levelUp(run, c.hand, { grimoire: true });
      return { ok: true, kind: 'grimoire', hand: c.hand, level: lv };
    }
    if (c.kind === 'rite') {
      var d = RITES[c.rite];
      if (!d) { run.consumables.splice(idx, 1); return fail('Rite inconnu.'); }
      if (d.n) {
        if (targets && targets.length) {
          if (targets.length > d.n) return fail(d.n + ' carte(s) au plus pour ce rite.');
          var seen = {};
          for (var i = 0; i < targets.length; i++) {
            var okIn = run.phase === 'play' ? run.hand.indexOf(targets[i]) >= 0 : !!getCard(run, targets[i]);
            if (!okIn || seen[targets[i]]) return fail('Sélection invalide.');
            seen[targets[i]] = 1;
          }
          var cards = targets.map(function (id) { return getCard(run, id); });
          var r = applyRite(run, c.rite, cards);
          if (!r.ok) return r;
          run.consumables.splice(idx, 1);
          r.kind = 'rite'; r.cards = cards.map(cloneCard);
          return r;
        }
        if (run.phase === 'play') return fail('Sélectionnez jusqu’à ' + d.n + ' carte' + (d.n > 1 ? 's' : '') + ' de votre main, puis utilisez le rite.');
        run.consumables.splice(idx, 1);
        run.pending = { kind: 'rite', rite: c.rite, n: d.n, choices: randomDeckIds(run, 8), from: 'cons' };
        return { ok: true, kind: 'rite', pending: true };
      }
      run.consumables.splice(idx, 1);
      var r2 = applyRite(run, c.rite, []);
      if (!r2.ok) { run.consumables.splice(idx, 0, c); return r2; }
      r2.kind = 'rite';
      return r2;
    }
    run.consumables.splice(idx, 1);
    return { ok: true };
  }
  function sellConsumable(run, idx) {
    if (['play', 'shop', 'select'].indexOf(run.phase) < 0) return fail('Pas maintenant.');
    if (run.pending) return fail('Terminez d’abord votre choix.');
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
    return def.desc.replace(/\{(\w)\}/g, function (all, k) {
      if (k === 'v') return fmtX(v);
      if (def.vals && def.vals[k]) return String(def.vals[k](run || null));
      return '';
    });
  }
  function offerInfo(o) {
    if (o.kind === 'charm') {
      var d = CHARM_BY_ID[o.id];
      return { name: d.name, icon: d.icon, desc: charmDesc(d, null, null), rar: d.rar, ed: o.ed || null };
    }
    if (o.kind === 'grimoire') { var h = HAND_BY_ID[o.hand]; return { name: 'Grimoire : ' + h.name, icon: '📖', desc: '+1 niveau à « ' + h.name + ' » (+' + h.lc + ' Jetons, +' + h.lm + ' Mult).' }; }
    if (o.kind === 'rite') { var r = RITES[o.rite]; return { name: r.name, icon: r.icon, desc: r.desc }; }
    if (o.kind === 'seal') { var s = SEALS[o.seal]; return { name: s.name, icon: s.icon, desc: s.desc + ' À appliquer sur une carte au choix.' }; }
    if (o.kind === 'stamp') { var st = STAMPS[o.stamp]; return { name: st.name, icon: st.icon, desc: st.desc + ' À apposer sur une carte au choix.' }; }
    if (o.kind === 'pack') { var p = PACKS[o.pack]; return { name: (o.size === 'g' ? 'Grande ' : '') + p.name.charAt(0).toLowerCase() + p.name.slice(1), icon: p.icon, desc: p.desc.replace('{n}', PACK_SIZE[o.size] || 3) }; }
    if (o.kind === 'card') { return { name: cardName(o.card), icon: '🃏', desc: 'Ajoutée à votre paquet.' }; }
    var t = TOOLS[o.tool]; return { name: t.name, icon: t.icon, desc: t.desc };
  }

  /* ---------- Sauvegarde & méta ---------- */
  function serialize(run) { return JSON.stringify(run); }
  function normalizeRun(r) {
    if (!r.deckId || !DECK_BY_ID[r.deckId]) r.deckId = 'classique';
    if (typeof r.enjeu !== 'number' || r.enjeu < 1) r.enjeu = 1;
    if (r.challenge === undefined || (r.challenge && !CHALLENGE_BY_ID[r.challenge])) r.challenge = null;
    if (!r.mode) r.mode = r.challenge ? 'challenge' : 'normal';
    if (r.daily === undefined) r.daily = null;
    if (!Array.isArray(r.privs)) r.privs = [];
    if (r.privOffer === undefined) r.privOffer = null;
    if (typeof r.privPalier !== 'number') r.privPalier = 0;
    if (!Array.isArray(r.favors)) r.favors = [];
    if (!Array.isArray(r.favorOffers)) rollFavors(r);
    if (typeof r.inflation !== 'number') r.inflation = 0;
    if (r.lastHand === undefined) r.lastHand = null;
    if (!Array.isArray(r.pool)) r.pool = CHARMS.map(function (c) { return c.id; });
    if (!Array.isArray(r.seen)) r.seen = [];
    if (!Array.isArray(r.consumables)) r.consumables = [];
    if (!Array.isArray(r.drawPile)) r.drawPile = [];
    if (!r.hidden || typeof r.hidden !== 'object') r.hidden = {};
    if (!r.levels) r.levels = {};
    if (!r.handPlays) r.handPlays = {};
    HANDS.forEach(function (h) { if (r.levels[h.id] == null) r.levels[h.id] = 1; if (r.handPlays[h.id] == null) r.handPlays[h.id] = 0; });
    var ds = newStats();
    Object.keys(ds).forEach(function (k) { if (r.stats[k] == null) r.stats[k] = ds[k]; });
    r.consumables = r.consumables.filter(function (c) { return c && ((c.kind === 'grimoire' && HAND_BY_ID[c.hand]) || (c.kind === 'rite' && RITES[c.rite])); });
    if (r.shop && r.shop.free == null) r.shop.free = 0;
    if (r.boss && !BOSS_BY_ID[r.boss.id]) pickBoss(r);
    return r;
  }
  function deserialize(str) {
    try {
      var r = typeof str === 'string' ? JSON.parse(str) : str;
      if (!r || r.v !== VERSION || !Array.isArray(r.deck) || !Array.isArray(r.hand) || typeof r.phase !== 'string') return null;
      if (!r.stats) return null;
      r.charms = (r.charms || []).filter(function (c) { return CHARM_BY_ID[c.id]; });
      return normalizeRun(r);
    } catch (e) { return null; }
  }
  function defaultSettings() { return { sound: true, fast: false, speed: 1, music: false, reduce: false, fourColor: false }; }
  function defaultMeta() {
    return { v: VERSION, bestPalier: 0, runs: 0, wins: 0, discovered: {}, bestHand: 0, bestHandName: '', handsPlayed: 0, ecus: 0,
      settings: defaultSettings(),
      trophies: {}, history: [], board: [], deckWins: {}, enjeuMax: 1, challenges: {}, daily: { date: '', best: 0, score: 0 },
      dailyCount: 0, handCounts: {}, bosses: 0, rounds: 0, lastDeck: 'classique', lastEnjeu: 1 };
  }
  function normalizeMeta(m) {
    var d = defaultMeta();
    if (!m || typeof m !== 'object') return d;
    Object.keys(d).forEach(function (k) { if (m[k] == null) m[k] = d[k]; });
    if (typeof m.settings !== 'object') m.settings = d.settings;
    Object.keys(d.settings).forEach(function (k) { if (m.settings[k] == null) m.settings[k] = (k === 'speed' && m.settings.fast) ? 2 : d.settings[k]; });
    ['discovered', 'trophies', 'deckWins', 'challenges', 'handCounts', 'daily'].forEach(function (k) { if (typeof m[k] !== 'object' || Array.isArray(m[k])) m[k] = d[k]; });
    if (!Array.isArray(m.history)) m.history = [];
    if (!Array.isArray(m.board)) m.board = [];
    return m;
  }
  /* Synchronise la méta avec l'état de la partie. Renvoie true si un record tombe. */
  function syncMeta(meta, run) {
    var record = false;
    if (run.palier > meta.bestPalier) { meta.bestPalier = run.palier; record = true; }
    run.seen.forEach(function (id) { meta.discovered[id] = true; });
    run.charms.forEach(function (c) { meta.discovered[c.id] = true; });
    if (run.stats.bestHand > meta.bestHand) { meta.bestHand = run.stats.bestHand; meta.bestHandName = run.stats.bestHandName; }
    return record;
  }
  function boardCmp(a, b) { return (b.palier - a.palier) || ((b.round || 0) - (a.round || 0)) || (b.best - a.best); }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function recordRunEnd(meta, run, date) {
    date = date || todayStr();
    meta.runs++;
    if (run.won) meta.wins++;
    meta.handsPlayed += run.stats.handsPlayed;
    meta.ecus += run.stats.ecus;
    meta.bosses += run.stats.bosses || 0;
    meta.rounds += run.stats.rounds || 0;
    Object.keys(run.handPlays).forEach(function (k) { meta.handCounts[k] = (meta.handCounts[k] || 0) + run.handPlays[k]; });
    syncMeta(meta, run);
    var entry = { date: date, palier: run.palier, round: run.round, deck: run.deckId, enjeu: run.enjeu, mode: run.mode,
      ch: run.challenge, won: !!run.won, endless: !!run.endless, best: run.stats.bestHand, bestName: run.stats.bestHandName,
      seed: seedCode(run.seed), rounds: run.stats.rounds };
    meta.history.unshift(entry);
    if (meta.history.length > 30) meta.history.length = 30;
    meta.board.push(entry);
    meta.board.sort(boardCmp);
    if (meta.board.length > 10) meta.board.length = 10;
    if (run.won && run.mode !== 'challenge') {
      meta.deckWins[run.deckId] = Math.max(meta.deckWins[run.deckId] || 0, run.enjeu);
      meta.enjeuMax = Math.max(meta.enjeuMax, Math.min(ENJEUX.length, run.enjeu + 1));
    }
    if (run.won && run.challenge) meta.challenges[run.challenge] = true;
    if (run.mode === 'daily' && run.daily) {
      meta.dailyCount++;
      if (meta.daily.date !== run.daily) meta.daily = { date: run.daily, best: 0, score: 0 };
      if (run.palier > meta.daily.best || (run.palier === meta.daily.best && run.stats.bestHand > meta.daily.score)) {
        meta.daily.best = run.palier; meta.daily.score = run.stats.bestHand;
      }
    }
    return entry;
  }
  /* Vérifie les trophées ; renvoie la liste des nouveaux. ev = { type: 'hand'|'round'|'end', reward } */
  function checkTrophies(meta, run, ev) {
    var got = [];
    TROPHIES.forEach(function (t) {
      if (meta.trophies[t.id]) return;
      var ok = false;
      try { ok = !!t.test(meta, run, ev || {}); } catch (e) { ok = false; }
      if (ok) { meta.trophies[t.id] = 1; got.push(t.id); }
    });
    return got;
  }

  var L = {
    VERSION: VERSION, SUITS: SUITS, SUIT_NAMES: SUIT_NAMES, RANK_LABEL: RANK_LABEL, HANDS: HANDS, HAND_BY_ID: HAND_BY_ID,
    CHARMS: CHARMS, CHARM_BY_ID: CHARM_BY_ID, RARITY: RARITY, SEALS: SEALS, EDITIONS: EDITIONS, STAMPS: STAMPS, TOOLS: TOOLS,
    RITES: RITES, PACKS: PACKS, PACK_SIZE: PACK_SIZE, BOSSES: BOSSES, BOSS_BY_ID: BOSS_BY_ID, DECKS: DECKS, DECK_BY_ID: DECK_BY_ID,
    ENJEUX: ENJEUX, CHALLENGES: CHALLENGES, CHALLENGE_BY_ID: CHALLENGE_BY_ID, PRIVS: PRIVS, PRIV_BY_ID: PRIV_BY_ID,
    FAVORS: FAVORS, FAVOR_BY_ID: FAVOR_BY_ID, TROPHIES: TROPHIES, TROPHY_BY_ID: TROPHY_BY_ID,
    TABLE_NAMES: TABLE_NAMES, TABLE_REWARD: TABLE_REWARD, FINAL_REWARD: FINAL_REWARD, FINAL_PALIER: FINAL_PALIER,
    MAX_CHARMS: MAX_CHARMS, MAX_CONS: MAX_CONS, MIN_DECK: MIN_DECK,
    rankValue: rankValue, makeCard: makeCard, cardName: cardName, getCard: getCard, isFace: isFace, cloneCard: cloneCard,
    evaluate: evaluate, scorePlay: scorePlay, previewHand: previewHand, handBase: handBase, handLabel: handLabel,
    mods: mods, handSize: handSize, maxCharms: maxCharms, maxCons: maxCons, charmSlotsUsed: charmSlotsUsed, hasCharmRoom: hasCharmRoom,
    mustPlayFive: mustPlayFive, isDebuffed: isDebuffed, bossActive: bossActive, bossInfo: bossInfo, targetFor: targetFor,
    targetForRun: targetForRun, newRun: newRun, dailySetup: dailySetup, startTable: startTable, skipTable: skipTable,
    play: play, discard: discard, sortHand: sortHand, reorderHand: reorderHand, cashOut: cashOut,
    continueEndless: continueEndless, reroll: reroll, buy: buy, buyPriv: buyPriv, privPrice: privPrice, priceOf: priceOf,
    applyPending: applyPending, cancelPending: cancelPending, choosePack: choosePack, skipPack: skipPack,
    sell: sell, sellValue: sellValue, moveCharm: moveCharm, useConsumable: useConsumable, sellConsumable: sellConsumable,
    leaveShop: leaveShop, mostPlayed: mostPlayed,
    charmDesc: charmDesc, offerInfo: offerInfo, isUnlocked: isUnlocked, unlockText: unlockText, challengesUnlocked: challengesUnlocked,
    serialize: serialize, deserialize: deserialize, defaultMeta: defaultMeta, normalizeMeta: normalizeMeta,
    syncMeta: syncMeta, recordRunEnd: recordRunEnd, checkTrophies: checkTrophies, rnd: rnd,
    seedCode: seedCode, parseSeed: parseSeed, fnv: fnv, todayStr: todayStr, fmtX: fmtX
  };
  root.CarreLogic = L;
  if (typeof module !== 'undefined' && module.exports) module.exports = L;
})(typeof globalThis !== 'undefined' ? globalThis : this);
