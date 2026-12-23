/* Mille Portes — catalogue des pièces (données pures, aucun accès au DOM).
 * Formes canoniques (portes N,E,S,O) : D impasse, I droite, L coude, T trois portes, X carrefour.
 * Champs :
 *   cat     : chambre | couloir | jardin | boutique | mystere | reserve | piege | fixe
 *   rarity  : 0 (secours) 1 commune, 2 peu commune, 3 rare, 4 légendaire
 *   cost    : gemmes à payer pour la poser
 *   copies  : exemplaires par jour dans la réserve de plans
 *   where   : { edge: colonnes extérieures seulement, inner: jamais au bord, minD/maxD: étage (0 = rez-de-chaussée, 8 = sommet) }
 *   place   : gains/pertes à la pose { steps, keys, gems, gold, dice }
 *   enter   : { extra: n pas en plus à chaque entrée } ou { free: true }
 *   passive : { draft: choix supplémentaires, rarity: bonus de rareté }
 *   dig / chest : actions avec la pelle / le marteau
 *   shop, puzzle, special : comportements particuliers
 *   loot    : probabilité de trouver un objet en entrant la première fois
 *   unlock  : clé de déverrouillage permanent requise
 */
var PortesRooms = (function () {
  'use strict';

  var CATS = {
    chambre:  { label: 'Chambre',          color: '#4f7fd1' },
    couloir:  { label: 'Couloir',          color: '#d98a3a' },
    jardin:   { label: 'Jardin',           color: '#4fa36a' },
    boutique: { label: 'Boutique',         color: '#d9b43a' },
    mystere:  { label: 'Salle mystérieuse', color: '#9a6ad1' },
    reserve:  { label: 'Réserve',          color: '#a3845f' },
    piege:    { label: 'Salle maudite',    color: '#c9473f' },
    fixe:     { label: 'Pièce fixe',       color: '#c9a45c' }
  };

  var RARITY = ['secours', 'commune', 'peu commune', 'rare', 'légendaire'];

  var SHAPES = {
    D: [1, 0, 0, 0],
    I: [1, 0, 1, 0],
    L: [1, 1, 0, 0],
    T: [1, 1, 0, 1],
    X: [1, 1, 1, 1]
  };

  var ROOMS = [
    /* ---------- fixes ---------- */
    { id: 'hall', name: 'Hall des Pas Perdus', cat: 'fixe', shape: 'T', rarity: 0, cost: 0, copies: 0, glyph: 'door',
      desc: "Chaque matin, vous vous réveillez ici. Le carrelage garde l'écho de tous vos jours passés." },
    { id: 'seuil', name: 'Le Seuil de Laiton', cat: 'fixe', shape: 'X', rarity: 0, cost: 0, copies: 0, glyph: 'seal',
      desc: "Une porte ronde, cerclée de laiton, porte quatre cadrans. Derrière : la Chambre Zéro.", special: 'seal' },

    /* ---------- chambres (bleu) ---------- */
    { id: 'chambre_amis', name: "Chambre d'amis", cat: 'chambre', shape: 'D', rarity: 1, cost: 0, copies: 3, glyph: 'bed',
      place: { steps: 4 }, loot: 0.15, desc: 'Un lit fait au carré. Vous vous reposez un instant : +4 pas.' },
    { id: 'alcove', name: 'Alcôve tranquille', cat: 'chambre', shape: 'D', rarity: 1, cost: 0, copies: 3, glyph: 'candle',
      place: { steps: 3 }, desc: 'Une niche tapissée de velours où une bougie ne s’éteint jamais. +3 pas.' },
    { id: 'dortoir', name: 'Dortoir des apprentis', cat: 'chambre', shape: 'L', rarity: 2, cost: 0, copies: 2, glyph: 'bed',
      place: { steps: 5 }, loot: 0.2, desc: 'Six lits étroits et des plans griffonnés au mur. +5 pas.' },
    { id: 'suite', name: 'Suite aux rideaux pourpres', cat: 'chambre', shape: 'T', rarity: 3, cost: 2, copies: 1, glyph: 'crown',
      place: { steps: 10 }, desc: 'Un baldaquin immense. Une vraie nuit en quelques minutes : +10 pas.' },
    { id: 'nursery', name: 'Chambre des jouets', cat: 'chambre', shape: 'L', rarity: 2, cost: 0, copies: 2, glyph: 'star',
      place: { steps: 3, dice: 1 }, desc: 'Un cheval à bascule vous fixe. Vous empochez un dé oublié. +3 pas, +1 dé.' },
    { id: 'bains', name: 'Salle d’eau tiède', cat: 'chambre', shape: 'D', rarity: 1, cost: 0, copies: 2, glyph: 'bath',
      place: { steps: 3 }, desc: 'La baignoire fume encore. +3 pas.' },
    { id: 'chambre_hiver', name: 'Chambre sous les toits', cat: 'chambre', shape: 'I', rarity: 2, cost: 0, copies: 2, glyph: 'moon',
      where: { minD: 4 }, place: { steps: 6 }, desc: 'Le vent siffle sous les tuiles. N’apparaît qu’en hauteur. +6 pas.' },
    { id: 'lit_clos', name: 'Lit clos', cat: 'chambre', shape: 'D', rarity: 3, cost: 0, copies: 1, glyph: 'bed', unlock: 'lit_clos',
      place: { steps: 6 }, special: 'sleep', desc: 'Une armoire-lit sculptée. +6 pas. Vous pouvez y dormir : la journée finit avec +3 éclats.' },

    /* ---------- couloirs (orange) ---------- */
    { id: 'couloir', name: 'Couloir ciré', cat: 'couloir', shape: 'I', rarity: 1, cost: 0, copies: 5, glyph: 'arrows',
      desc: 'Un long couloir qui sent la cire d’abeille.' },
    { id: 'coude', name: 'Coude du lambris', cat: 'couloir', shape: 'L', rarity: 1, cost: 0, copies: 4, glyph: 'corner',
      desc: 'Le couloir tourne brusquement, comme s’il avait changé d’avis.' },
    { id: 'carrefour', name: 'Carrefour des vents', cat: 'couloir', shape: 'X', rarity: 2, cost: 0, copies: 2, glyph: 'compass',
      desc: 'Quatre portes, quatre courants d’air.' },
    { id: 'vestibule', name: 'Vestibule', cat: 'couloir', shape: 'T', rarity: 1, cost: 0, copies: 4, glyph: 'door',
      desc: 'Un petit sas aux patères vides.' },
    { id: 'galerie', name: 'Galerie des visages', cat: 'couloir', shape: 'T', rarity: 2, cost: 0, copies: 2, glyph: 'frame',
      place: { gold: 2 }, desc: 'Des portraits sans nom. Derrière l’un d’eux : 2 pièces d’or.' },
    { id: 'escalier', name: 'Escalier de service', cat: 'couloir', shape: 'I', rarity: 2, cost: 0, copies: 2, glyph: 'stairs',
      enter: { free: true }, desc: 'Des marches étroites et rapides. Y entrer ne coûte aucun pas.' },
    { id: 'passage', name: 'Passage dérobé', cat: 'couloir', shape: 'X', rarity: 3, cost: 1, copies: 1, glyph: 'eye',
      place: { keys: 1 }, desc: 'Une bibliothèque pivote. Une clé pend à un clou. +1 clé.' },
    { id: 'rotonde', name: 'Rotonde', cat: 'couloir', shape: 'X', rarity: 3, cost: 1, copies: 1, glyph: 'circle',
      place: { gems: 1 }, desc: 'Une salle ronde sous une coupole. Une gemme brille au centre. +1 gemme.' },

    /* ---------- jardins (vert, sur les bords) ---------- */
    { id: 'serre', name: 'Serre aux fougères', cat: 'jardin', shape: 'L', rarity: 1, cost: 0, copies: 2, glyph: 'leaf',
      where: { edge: true }, place: { gems: 1 }, dig: true, desc: 'L’air est moite. Une gemme dans un pot. +1 gemme. Terre meuble.' },
    { id: 'potager', name: 'Potager clos', cat: 'jardin', shape: 'D', rarity: 1, cost: 0, copies: 2, glyph: 'sprout',
      where: { edge: true }, place: { steps: 2 }, dig: true, desc: 'Quelques radis croquants : +2 pas. Terre meuble.' },
    { id: 'verger', name: 'Verger miniature', cat: 'jardin', shape: 'I', rarity: 2, cost: 0, copies: 2, glyph: 'tree',
      where: { edge: true }, place: { steps: 3, gems: 1 }, desc: 'Des poiriers nains en espalier. +3 pas, +1 gemme.' },
    { id: 'cour', name: 'Cour pavée', cat: 'jardin', shape: 'T', rarity: 2, cost: 0, copies: 2, glyph: 'grid',
      where: { edge: true }, place: { gems: 1 }, dig: true, desc: 'Des pavés disjoints, de la mousse, une gemme. +1 gemme. Terre meuble.' },
    { id: 'bassin', name: 'Bassin aux carpes', cat: 'jardin', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'fish',
      where: { edge: true }, special: 'wish', desc: 'Des carpes dorées. On dit qu’une pièce jetée exauce un petit vœu.' },
    { id: 'jardin_hiver', name: 'Jardin d’hiver', cat: 'jardin', shape: 'X', rarity: 3, cost: 1, copies: 1, glyph: 'tree', unlock: 'jardin_hiver',
      where: { edge: true }, place: { gems: 3 }, dig: true, desc: 'Une verrière gelée où poussent des fleurs de cristal. +3 gemmes.' },
    { id: 'buis', name: 'Labyrinthe de buis', cat: 'jardin', shape: 'L', rarity: 3, cost: 0, copies: 1, glyph: 'maze',
      where: { edge: true }, place: { dice: 2, steps: -1 }, desc: 'Vous vous perdez un peu (−1 pas) mais trouvez deux dés. +2 dés.' },
    { id: 'rucher', name: 'Rucher', cat: 'jardin', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'hex',
      where: { edge: true }, place: { steps: 3, gold: 1 }, desc: 'Du miel frais : +3 pas. Une pièce dans la cire : +1 or.' },

    /* ---------- boutiques (jaune) ---------- */
    { id: 'epicerie', name: 'Épicerie fine', cat: 'boutique', shape: 'D', rarity: 1, cost: 0, copies: 2, glyph: 'basket',
      shop: 'epicerie', desc: 'Des bocaux étiquetés à la main. On y achète de quoi marcher plus longtemps.' },
    { id: 'quincaillerie', name: 'Quincaillerie', cat: 'boutique', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'gear',
      shop: 'quincaillerie', desc: 'Outils, clés, ficelle. Tout ce qu’il faut pour forcer un manoir.' },
    { id: 'bijouterie', name: 'Comptoir du lapidaire', cat: 'boutique', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'gem',
      shop: 'bijouterie', desc: 'Un vieil homme absent a laissé ses gemmes et une balance.' },
    { id: 'brocante', name: 'Brocante du grenier', cat: 'boutique', shape: 'L', rarity: 2, cost: 0, copies: 1, glyph: 'chest',
      shop: 'brocante', desc: 'Un fatras d’objets étranges, chacun avec son étiquette de prix.' },
    { id: 'banque', name: 'Caisse d’épargne', cat: 'boutique', shape: 'D', rarity: 3, cost: 1, copies: 1, glyph: 'coin',
      special: 'bank', desc: 'Un coffre mural qui traverse les nuits : l’or déposé ici vous attend chaque jour.' },
    { id: 'cartographe', name: 'Cabinet du cartographe', cat: 'boutique', shape: 'D', rarity: 3, cost: 0, copies: 1, glyph: 'compass',
      shop: 'cartographe', passive: { rarity: 1 }, desc: 'Des cartes du manoir, toutes différentes. Ici, les plans rares sortent plus souvent.' },
    { id: 'salon_the', name: 'Salon de thé', cat: 'boutique', shape: 'L', rarity: 1, cost: 0, copies: 1, glyph: 'cup',
      shop: 'the', place: { steps: 2 }, desc: 'Une théière encore chaude (+2 pas) et des gâteaux à vendre.' },

    /* ---------- salles mystérieuses (violet) ---------- */
    { id: 'bibliotheque', name: 'Bibliothèque murmurante', cat: 'mystere', shape: 'T', rarity: 2, cost: 0, copies: 1, glyph: 'book',
      passive: { draft: 1 }, special: 'note', desc: 'Tant qu’elle est posée : un plan de plus à chaque tirage. Un carnet ouvert vous attend.' },
    { id: 'lunette', name: 'Lunette astronomique', cat: 'mystere', shape: 'D', rarity: 3, cost: 0, copies: 1, glyph: 'telescope',
      where: { minD: 4 }, puzzle: 'riddle', desc: 'Un télescope pointé vers une étoile qui n’existe pas. Une énigme est gravée sur le tube.' },
    { id: 'coffre', name: 'Salle du coffre-fort', cat: 'mystere', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'lock',
      puzzle: 'lock', desc: 'Un coffre à trois molettes. Il répond à chaque essai par de petits clics.' },
    { id: 'leviers', name: 'Salle des leviers', cat: 'mystere', shape: 'L', rarity: 2, cost: 0, copies: 1, glyph: 'lever',
      puzzle: 'levers', desc: 'Six leviers de cuivre, reliés entre eux par des chaînes.' },
    { id: 'enigmes', name: 'Salon des devinettes', cat: 'mystere', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'question',
      puzzle: 'riddle', desc: 'Un automate en habit vous pose une question. Il n’accepte qu’une réponse.' },
    { id: 'salle_cartes', name: 'Salle des plans', cat: 'mystere', shape: 'I', rarity: 3, cost: 1, copies: 1, glyph: 'map',
      passive: { rarity: 2 }, desc: 'Tant qu’elle est posée, les tirages favorisent fortement les pièces rares.' },
    { id: 'atelier', name: 'Atelier de l’architecte', cat: 'mystere', shape: 'T', rarity: 3, cost: 2, copies: 1, glyph: 'compassdraw',
      place: { dice: 2 }, special: 'note', desc: 'Une table à dessin, un compas, une lettre inachevée. +2 dés.' },
    { id: 'miroirs', name: 'Galerie des miroirs', cat: 'mystere', shape: 'X', rarity: 3, cost: 1, copies: 1, glyph: 'mirror', unlock: 'miroirs',
      passive: { draft: 1 }, place: { gems: 1 }, desc: 'Vos reflets ouvrent d’autres portes : un plan de plus à chaque tirage. +1 gemme.' },
    { id: 'chapelle', name: 'Chapelle des bâtisseurs', cat: 'mystere', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'candle',
      special: 'bless', desc: 'Un autel couvert d’équerres et de fils à plomb. Une bénédiction au hasard.' },
    { id: 'horloges', name: 'Salle des horloges', cat: 'mystere', shape: 'L', rarity: 3, cost: 1, copies: 1, glyph: 'clock', unlock: 'horloges',
      place: { steps: 9 }, desc: 'Cent pendules, toutes en retard. Le temps se replie : +9 pas.' },
    { id: 'archives', name: 'Archives poussiéreuses', cat: 'mystere', shape: 'I', rarity: 2, cost: 0, copies: 1, glyph: 'scroll',
      place: { gold: 1 }, special: 'note', desc: 'Des registres de travaux. Une pièce d’or dans un tiroir (+1 or) et une page à lire.' },
    { id: 'musique', name: 'Salon de musique', cat: 'mystere', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'bell', unlock: 'musique',
      puzzle: 'melody', desc: 'Quatre cloches suspendues. Elles jouent un air, puis attendent que vous le rejouiez.' },

    /* ---------- réserves (brun) ---------- */
    { id: 'remise', name: 'Remise', cat: 'reserve', shape: 'D', rarity: 1, cost: 0, copies: 3, glyph: 'key',
      place: { keys: 1 }, chest: true, desc: 'Des balais, des seaux, une clé. +1 clé. Une caisse clouée.' },
    { id: 'cellier', name: 'Cellier', cat: 'reserve', shape: 'D', rarity: 1, cost: 0, copies: 2, glyph: 'barrel',
      place: { steps: 2, gold: 1 }, desc: 'Pommes ridées et pièces oubliées. +2 pas, +1 or.' },
    { id: 'armurerie', name: 'Salle d’armes', cat: 'reserve', shape: 'L', rarity: 2, cost: 0, copies: 1, glyph: 'shield',
      place: { keys: 1 }, chest: true, loot: 0.5, desc: 'Des armures vides montent la garde. +1 clé. Un coffre ferré.' },
    { id: 'grenier', name: 'Grenier', cat: 'reserve', shape: 'D', rarity: 2, cost: 0, copies: 2, glyph: 'chest',
      where: { minD: 3 }, loot: 1, chest: true, desc: 'Sous la poussière, il y a toujours quelque chose. Objet garanti.' },
    { id: 'vestiaire', name: 'Vestiaire', cat: 'reserve', shape: 'I', rarity: 1, cost: 0, copies: 2, glyph: 'coat',
      place: { gold: 3 }, desc: 'Vous fouillez les poches des manteaux : +3 or.' },
    { id: 'tresor', name: 'Salle du trésor', cat: 'reserve', shape: 'D', rarity: 4, cost: 3, copies: 1, glyph: 'crown', unlock: 'tresor',
      place: { gold: 10, gems: 2 }, desc: 'Des piles d’or sous une bâche. +10 or, +2 gemmes.' },
    { id: 'trousseau', name: 'Salle du trousseau', cat: 'reserve', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'key',
      place: { keys: 2 }, desc: 'Un tableau de crochets. Deux clés y pendent encore. +2 clés.' },
    { id: 'lingerie', name: 'Lingerie', cat: 'reserve', shape: 'L', rarity: 1, cost: 0, copies: 2, glyph: 'coat',
      loot: 0.4, desc: 'Des draps pliés à l’infini. Parfois, un objet glissé entre deux.' },
    { id: 'debarras', name: 'Débarras', cat: 'reserve', shape: 'D', rarity: 0, cost: 0, copies: 0, glyph: 'box', infinite: true,
      desc: 'Un placard étroit. Quand plus rien ne convient, le manoir propose toujours un débarras.' },

    /* ---------- salles maudites (rouge) ---------- */
    { id: 'effondre', name: 'Plancher effondré', cat: 'piege', shape: 'X', rarity: 1, cost: 0, copies: 2, glyph: 'crack',
      place: { steps: -3 }, desc: 'Le sol cède sous vous. Quatre portes, mais −3 pas pour remonter.' },
    { id: 'cave', name: 'Cave inondée', cat: 'piege', shape: 'I', rarity: 1, cost: 0, copies: 2, glyph: 'wave',
      enter: { extra: 1 }, desc: 'De l’eau jusqu’aux genoux. Chaque passage coûte 1 pas de plus.' },
    { id: 'froide', name: 'Chambre froide', cat: 'piege', shape: 'L', rarity: 2, cost: 0, copies: 1, glyph: 'snow',
      place: { steps: -2, gems: 2 }, desc: 'Le froid mord (−2 pas), mais des gemmes sont prises dans la glace (+2).' },
    { id: 'verrous', name: 'Salle aux verrous', cat: 'piege', shape: 'T', rarity: 2, cost: 0, copies: 1, glyph: 'lock',
      place: { keys: 1 }, special: 'lockAll', desc: 'Toutes ses autres portes se verrouillent derrière vous. Une clé traîne là : +1 clé.' },
    { id: 'ombres', name: 'Corridor des ombres', cat: 'piege', shape: 'I', rarity: 2, cost: 0, copies: 1, glyph: 'hand',
      place: { gold: -2, steps: 1 }, desc: 'Quelque chose vous frôle et vous allège de 2 or. (+1 pas d’effroi.)' },
    { id: 'echos', name: 'Salle des échos', cat: 'piege', shape: 'X', rarity: 3, cost: 0, copies: 1, glyph: 'spiral',
      place: { steps: -4, gems: 1 }, desc: 'Vos pas reviennent vous fatiguer (−4 pas). Quatre portes et une gemme.' },
    { id: 'poussiere', name: 'Salon poussiéreux', cat: 'piege', shape: 'T', rarity: 1, cost: 0, copies: 2, glyph: 'cloud',
      place: { steps: -1 }, loot: 0.3, desc: 'Vous éternuez à vous en décrocher les épaules. −1 pas.' }
  ];

  var BY_ID = {};
  ROOMS.forEach(function (r) { BY_ID[r.id] = r; });

  /* Objets (perdus à la fin de la journée) */
  var ITEMS = {
    pelle:   { name: 'Pelle', glyph: 'shovel', desc: 'Permet de creuser dans les pièces à terre meuble.' },
    lampe:   { name: 'Lampe à huile', glyph: 'lamp', desc: 'Annule les pertes de pas des salles maudites.' },
    boussole:{ name: 'Boussole folle', glyph: 'compass', desc: 'Un plan supplémentaire à chaque tirage.' },
    passe:   { name: 'Passe-partout', glyph: 'key', desc: 'Ouvre une porte verrouillée sans clé (consommé).', stack: true },
    marteau: { name: 'Marteau', glyph: 'hammer', desc: 'Brise les caisses et coffres des réserves.' },
    loupe:   { name: 'Loupe', glyph: 'eye', desc: 'Aide aux énigmes : révèle une molette, écarte de mauvaises réponses.' },
    bottes:  { name: 'Bottes de feutre', glyph: 'boot', desc: 'Les trajets dans les pièces connues coûtent moitié moins de pas.' },
    sablier: { name: 'Sablier', glyph: 'clock', desc: 'À utiliser : +5 pas (consommé).', stack: true, usable: true }
  };

  /* Boutiques */
  var SHOPS = {
    epicerie: [
      { label: 'Pain aux noix', give: { steps: 4 }, price: 3 },
      { label: 'Panier pique-nique', give: { steps: 9 }, price: 6 },
      { label: 'Sablier', item: 'sablier', price: 5 }
    ],
    the: [
      { label: 'Madeleine', give: { steps: 3 }, price: 2 },
      { label: 'Thé noir', give: { steps: 6 }, price: 4 }
    ],
    quincaillerie: [
      { label: 'Pelle', item: 'pelle', price: 4 },
      { label: 'Lampe à huile', item: 'lampe', price: 5 },
      { label: 'Marteau', item: 'marteau', price: 4 },
      { label: 'Clé neuve', give: { keys: 1 }, price: 4 }
    ],
    bijouterie: [
      { label: 'Gemme taillée', give: { gems: 1 }, price: 3 },
      { label: 'Trois gemmes', give: { gems: 3 }, price: 8 }
    ],
    brocante: 'random',
    cartographe: [
      { label: 'Boussole folle', item: 'boussole', price: 6 },
      { label: 'Dé d’os', give: { dice: 1 }, price: 2 },
      { label: 'Loupe', item: 'loupe', price: 4 }
    ]
  };
  var BROCANTE_POOL = [
    { label: 'Bottes de feutre', item: 'bottes', price: 6 },
    { label: 'Passe-partout', item: 'passe', price: 5 },
    { label: 'Loupe', item: 'loupe', price: 3 },
    { label: 'Lampe cabossée', item: 'lampe', price: 4 },
    { label: 'Pelle rouillée', item: 'pelle', price: 3 },
    { label: 'Sablier fêlé', item: 'sablier', price: 4 },
    { label: 'Deux dés', give: { dice: 2 }, price: 3 },
    { label: 'Clé tordue', give: { keys: 1 }, price: 3 }
  ];

  /* Symboles des cadrans du Seuil */
  var SYMBOLS = [
    { id: 'soleil', name: 'le Soleil', glyph: 'sun' },
    { id: 'lune', name: 'la Lune', glyph: 'moon' },
    { id: 'etoile', name: "l'Étoile", glyph: 'star' },
    { id: 'cle', name: 'la Clé', glyph: 'key' },
    { id: 'oeil', name: "l'Œil", glyph: 'eye' },
    { id: 'couronne', name: 'la Couronne', glyph: 'crown' }
  ];

  /* Énigmes (une seule réponse juste, la première de la liste) */
  var RIDDLES = [
    { q: "J'ai des touches et des clés, mais je n'ouvre aucune porte.", a: ['Un piano', 'Un serrurier', 'Une horloge', 'Un coffre'] },
    { q: 'Plus on me creuse, plus je deviens grand.', a: ['Un trou', 'Un puits de mine', 'Un mystère', 'Une ride'] },
    { q: "J'ai des aiguilles, mais je ne couds jamais.", a: ['Une horloge', 'Un hérisson', 'Un sapin', 'Une boussole'] },
    { q: "Je monte et je descends sans jamais bouger.", a: ['Un escalier', 'Un ascenseur', 'La marée', 'Un ballon'] },
    { q: "Plus je sèche, plus je suis mouillée.", a: ['Une serviette', 'Une éponge', 'Une rivière', 'La pluie'] },
    { q: "Je réponds dans toutes les langues sans en avoir appris une seule.", a: ["L'écho", 'Un perroquet', 'Un dictionnaire', 'Le vent'] },
    { q: "J'ai un lit, mais je ne dors jamais.", a: ['Une rivière', 'Un insomniaque', 'Un hôtel', 'Un jardin'] },
    { q: "J'ai des villes sans maisons, des forêts sans arbres et de l'eau sans poissons.", a: ['Une carte', 'Un rêve', 'Un désert', 'Un tableau'] },
    { q: "Il suffit de prononcer mon nom pour me briser.", a: ['Le silence', 'Un secret', 'Le verre', 'Une promesse'] },
    { q: "Je t'appartiens, mais les autres m'emploient bien plus que toi.", a: ['Ton prénom', 'Ta maison', 'Ton ombre', 'Ton argent'] },
    { q: "Je commence la nuit et je termine le matin.", a: ['La lettre N', 'Un rêve', 'La lune', 'Un veilleur'] },
    { q: "Je brille sans être une étoile et je change de visage chaque semaine.", a: ['La Lune', 'Un miroir', 'Une comète', 'Une lanterne'] },
    { q: "On me jette quand on a besoin de moi, on me remonte quand on n'en a plus besoin.", a: ["L'ancre", 'Un seau', 'Un filet', 'Une ligne'] },
    { q: "Je suis toujours devant toi, et pourtant tu ne me verras jamais.", a: ["L'avenir", "L'horizon", 'Ton nez', 'Le vent'] },
    { q: "Je cours sans jambes, je gronde sans bouche, j'ai un lit sans dormir.", a: ['Un torrent', 'Le tonnerre', 'Un cheval', 'Un ronfleur'] },
    { q: "Je perds ma tête le matin et je la retrouve le soir.", a: ["L'oreiller", 'Le chapeau', 'Le soleil', 'La bougie'] }
  ];

  /* Notes du carnet : l'histoire d'Aurèle Vasseur, dans l'ordre */
  var NOTES = [
    { t: 'Lettre jaunie', b: "« Je m'appelle Aurèle Vasseur. J'ai dessiné une maison qui se redessine elle-même, chaque nuit. Si vous lisez ceci, elle vous a choisi. »" },
    { t: 'Plan au crayon', b: "Le manoir compte cinq travées et neuf étages de profondeur. Tout au bout, au centre, la porte de laiton. Aurèle l'appelait « le Seuil »." },
    { t: 'Registre de chantier', b: "Les ouvriers repartaient chaque soir. Le matin, les pièces avaient changé de place. Personne n'a jamais terminé le même couloir deux fois." },
    { t: 'Page arrachée', b: "« Le Seuil a quatre cadrans. Chacun porte six signes : Soleil, Lune, Étoile, Clé, Œil, Couronne. Je les ai cachés dans les salles qui réfléchissent. »" },
    { t: 'Mot griffonné', b: "« Plus haut on monte, plus le manoir est honnête. Les salles d'en bas mentent, ou se taisent. »" },
    { t: 'Inventaire', b: "Six lits, quatre cloches, cent pendules, un coffre à trois molettes, et une Chambre Zéro dont personne n'a vu l'intérieur." },
    { t: 'Brouillon de lettre', b: "« Ma fille, je laisse les clés aux portes du haut. Celles d'en bas n'en ont pas besoin. Ne gaspille pas tes pas : la maison ne pardonne pas la fatigue. »" },
    { t: 'Croquis de coupole', b: "Une coupole percée d'un oculus. Au-dessus, une note : « Ce que le jour efface, le carnet le garde. »" },
    { t: 'Facture du lapidaire', b: "Quarante gemmes taillées, livrées au manoir. Usage : « payer les pièces trop belles pour être gratuites »." },
    { t: 'Journal, dernier feuillet', b: "« J'ai trouvé la combinaison en écoutant les cloches et en lisant sous la lunette. Quatre indices, quatre cadrans. Je vais entrer. »" },
    { t: 'Carton d’invitation', b: "« Vous êtes attendu·e à la Chambre Zéro. Tenue de marche exigée. Clé fournie par vos soins. »" },
    { t: 'Note sans signature', b: "« Il n'est jamais ressorti. Ou alors, c'est lui qui redessine les pièces chaque nuit. »" }
  ];

  /* Améliorations permanentes (Héritage) */
  var UPGRADES = [
    { id: 'pas', name: 'Endurance', desc: '+5 pas chaque matin.', costs: [4, 7, 11, 16] },
    { id: 'cles', name: 'Trousseau familial', desc: '+1 clé chaque matin.', costs: [5, 9, 14] },
    { id: 'gemmes', name: 'Écrin', desc: '+1 gemme chaque matin.', costs: [4, 8, 12] },
    { id: 'des', name: 'Dé porte-bonheur', desc: '+1 dé de relance chaque matin.', costs: [3, 6, 10] },
    { id: 'or', name: 'Bourse', desc: '+3 or chaque matin.', costs: [3, 7] },
    { id: 'plume', name: "Plume de l'architecte", desc: 'Un plan de plus à chaque tirage.', costs: [20] },
    { id: 'tresor', name: 'Plan du trésor', desc: 'Ajoute la Salle du trésor à la réserve de plans.', costs: [8] },
    { id: 'pelle', name: 'Pelle de famille', desc: 'Vous commencez chaque jour avec une pelle.', costs: [6] }
  ];

  /* Déverrouillages de pièces (conditions affichées dans le carnet) */
  var UNLOCKS = {
    miroirs: 'Résoudre une première fois la Salle des leviers.',
    jardin_hiver: 'Ouvrir une première fois le coffre-fort.',
    horloges: "Atteindre le 6e étage du manoir.",
    lit_clos: 'Terminer trois journées.',
    musique: 'Découvrir 15 pièces différentes.',
    tresor: 'Acheter le « Plan du trésor » dans l’Héritage.'
  };

  return {
    CATS: CATS, RARITY: RARITY, SHAPES: SHAPES, ROOMS: ROOMS, BY_ID: BY_ID, ITEMS: ITEMS,
    SHOPS: SHOPS, BROCANTE_POOL: BROCANTE_POOL, SYMBOLS: SYMBOLS, RIDDLES: RIDDLES,
    NOTES: NOTES, UPGRADES: UPGRADES, UNLOCKS: UNLOCKS
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PortesRooms;
