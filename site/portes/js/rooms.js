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
    fixe:     { label: 'Pièce fixe',       color: '#c9a45c' },
    souterrain: { label: 'Souterrain',     color: '#5fa3a0' },
    exterieur:  { label: 'Parc',           color: '#9bc25a' }
  };

  /* Niveaux du domaine : le manoir, ses fondations (sous-sol) et le parc qui l'entoure.
   * Chaque niveau est une grille 5 × 9 ; on passe de l'un à l'autre par une pièce de liaison. */
  var LEVELS = {
    manoir: { name: 'Le Manoir', short: 'Manoir', goal: 'seuil', goalName: 'Le Seuil', banner: 'Chambre Zéro' },
    cave:   { name: 'Les Fondations', short: 'Fondations', entry: 'pied_cave', goal: 'crypte', goalName: 'La Crypte', banner: 'La Pierre angulaire', lock: 0.16 },
    parc:   { name: 'Le Parc', short: 'Parc', entry: 'perron', goal: 'belvedere', goalName: 'Le Belvédère', banner: 'Le Belvédère', lock: 0.05 }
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
      place: { steps: -1 }, loot: 0.3, desc: 'Vous éternuez à vous en décrocher les épaules. −1 pas.' },

    /* =================== MANOIR : nouvelles pièces =================== */
    /* syn : synergie avec les pièces voisines (adjacentes, même sans porte commune) */
    { id: 'cuisine', name: 'Cuisine des communs', cat: 'reserve', shape: 'L', rarity: 1, cost: 0, copies: 2, glyph: 'cup',
      place: { steps: 2 }, syn: { with: ['salle_manger', 'cellier', 'potager', 'monte_charge'], give: { steps: 3 } },
      desc: 'Des cuivres pendus au mur, un fourneau tiède. +2 pas. À côté d’une salle à manger, d’un cellier ou d’un potager : +3 pas.' },
    { id: 'salle_manger', name: 'Salle à manger', cat: 'chambre', shape: 'T', rarity: 1, cost: 0, copies: 2, glyph: 'cup',
      place: { steps: 2 }, syn: { with: ['cuisine', 'salon_the'], give: { steps: 4 } },
      desc: 'Une longue table dressée pour douze convives absents. +2 pas. Voisine d’une cuisine ou d’un salon de thé : +4 pas.' },
    { id: 'chambre_maitre', name: 'Chambre du maître', cat: 'chambre', shape: 'L', rarity: 3, cost: 1, copies: 1, glyph: 'crown',
      place: { steps: 7 }, syn: { with: ['bains', 'alcove', 'boudoir'], give: { steps: 3 } },
      desc: 'Le lit d’Aurèle, jamais défait. +7 pas. Près d’une salle d’eau, d’une alcôve ou d’un boudoir : +3 pas.' },
    { id: 'salon_feu', name: 'Salon de la cheminée', cat: 'chambre', shape: 'L', rarity: 2, cost: 0, copies: 2, glyph: 'candle',
      place: { steps: 4 }, syn: { with: ['froide', 'cat:jardin'], give: { gems: 1 } },
      desc: 'Un feu qui crépite tout seul. +4 pas. À côté d’une chambre froide ou d’un jardin : la glace fond, +1 gemme.' },
    { id: 'boudoir', name: 'Boudoir', cat: 'chambre', shape: 'D', rarity: 2, cost: 0, copies: 2, glyph: 'mirror',
      place: { steps: 3, gold: 2 }, desc: 'Une coiffeuse, des flacons vides, deux pièces sous un mouchoir. +3 pas, +2 or.' },
    { id: 'billard', name: 'Salle de billard', cat: 'mystere', shape: 'L', rarity: 2, cost: 0, copies: 1, glyph: 'grid',
      puzzle: 'tiles', desc: 'Neuf lampes au-dessus du tapis vert. Chacune, en s’allumant, bouscule ses voisines.' },
    { id: 'oratoire', name: 'Oratoire des portraits', cat: 'mystere', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'frame',
      puzzle: 'truth', desc: 'Trois portraits parlent quand on les regarde en face. Tous ne disent pas vrai.' },
    { id: 'curiosites', name: 'Cabinet de curiosités', cat: 'mystere', shape: 'T', rarity: 2, cost: 0, copies: 1, glyph: 'eye',
      puzzle: 'sequence', loot: 0.3, desc: 'Fossiles, bocaux, automates. Une suite de signes est gravée sur la vitrine centrale.' },
    { id: 'scriptorium', name: 'Scriptorium', cat: 'mystere', shape: 'I', rarity: 3, cost: 0, copies: 1, glyph: 'scroll',
      puzzle: 'cipher', special: 'note', desc: 'Des pupitres et une lettre chiffrée. Le code est simple ; encore faut-il le voir.' },
    { id: 'fumoir', name: 'Fumoir', cat: 'mystere', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'cloud',
      special: 'trade', desc: 'Fauteuils de cuir et serrurier assoupi. Il échange une clé contre 4 or, sans ouvrir les yeux.' },
    { id: 'salle_bal', name: 'Salle de bal', cat: 'couloir', shape: 'X', rarity: 3, cost: 1, copies: 1, glyph: 'star',
      place: { steps: 1 }, syn: { with: ['musique', 'galerie', 'kiosque'], give: { gems: 2 } },
      desc: 'Un parquet qui craque en mesure. Quatre portes. Voisine du salon de musique ou de la galerie : +2 gemmes.' },
    { id: 'monte_charge', name: 'Monte-charge', cat: 'couloir', shape: 'I', rarity: 2, cost: 0, copies: 1, glyph: 'stairs',
      enter: { free: true }, syn: { with: ['cuisine', 'cellier', 'grenier'], give: { steps: 2 } },
      desc: 'Une cabine à poulies. Y entrer ne coûte aucun pas. Près d’une cuisine, d’un cellier ou d’un grenier : +2 pas.' },
    { id: 'salle_garde', name: 'Salle des gardes', cat: 'reserve', shape: 'T', rarity: 2, cost: 0, copies: 1, glyph: 'shield',
      place: { keys: 1 }, syn: { with: ['armurerie', 'trousseau', 'verrous'], give: { keys: 1 } },
      desc: 'Un râtelier, un tableau de service. +1 clé. Voisine de la salle d’armes ou du trousseau : +1 clé.' },
    { id: 'restaurateur', name: 'Atelier du restaurateur', cat: 'boutique', shape: 'D', rarity: 3, cost: 0, copies: 1, glyph: 'hammer',
      special: 'reno', desc: 'Rabots, vernis, feuille d’or. Ici, l’or paie des rénovations qui survivent à la nuit.' },
    { id: 'pigeonnier', name: 'Pigeonnier', cat: 'jardin', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'leaf',
      where: { edge: true }, place: { gems: 1 }, syn: { with: ['grenier', 'rucher', 'cat:chambre'], give: { keys: 1 } },
      desc: 'Un pigeon porte une clé à la patte. +1 gemme. Près d’un grenier, d’un rucher ou d’une chambre : +1 clé.' },
    { id: 'trappe', name: 'Trappe du cellier', cat: 'couloir', shape: 'L', rarity: 2, cost: 0, copies: 2, glyph: 'stairs', act: 2,
      special: 'down', desc: 'Une trappe de chêne cerclée de fer. En dessous, un escalier descend vers les Fondations.' },
    { id: 'porte_fenetre', name: 'Porte-fenêtre', cat: 'jardin', shape: 'L', rarity: 2, cost: 0, copies: 2, glyph: 'door', act: 3,
      where: { edge: true }, special: 'out', desc: 'De hautes vitres sur la nuit. Elle donne sur le Parc, que personne n’a jamais cartographié.' },
    { id: 'courants', name: 'Couloir des courants d’air', cat: 'piege', shape: 'I', rarity: 1, cost: 0, copies: 2, glyph: 'wave',
      enter: { extra: 1 }, place: { dice: 1 }, desc: 'Le vent vous repousse : chaque passage coûte 1 pas de plus. Un dé roule à vos pieds. +1 dé.' },
    { id: 'combles', name: 'Combles hantés', cat: 'piege', shape: 'T', rarity: 2, cost: 0, copies: 1, glyph: 'moon',
      where: { minD: 5 }, place: { steps: -2 }, loot: 0.7, desc: 'Des draps qui bougent seuls (−2 pas), mais les fantômes gardent de beaux objets.' },
    { id: 'chambre_noire', name: 'Chambre noire', cat: 'piege', shape: 'L', rarity: 2, cost: 0, copies: 1, glyph: 'eye',
      place: { steps: -2, gems: 1 }, special: 'note', desc: 'Lumière rouge, photographies qui sèchent. Vous vous cognez (−2 pas). Un cliché, une gemme.' },

    /* =================== FONDATIONS (sous-sol) =================== */
    { id: 'pied_cave', name: 'Pied de l’escalier', cat: 'fixe', shape: 'X', rarity: 0, cost: 0, copies: 0, glyph: 'stairs', lvl: 'cave',
      special: 'up', desc: 'Les marches remontent vers le manoir. Ici, les murs sont plus vieux que la maison.' },
    { id: 'crypte', name: 'Crypte de la Pierre angulaire', cat: 'fixe', shape: 'X', rarity: 0, cost: 0, copies: 0, glyph: 'seal', lvl: 'cave',
      special: 'crypt', desc: 'Une pierre gravée de trois encoches. Il y manque trois fragments du plan originel.' },
    { id: 'galerie_voutee', name: 'Galerie voûtée', cat: 'souterrain', shape: 'I', rarity: 1, cost: 0, copies: 4, glyph: 'arch', lvl: 'cave',
      desc: 'Des voûtes de brique qui gouttent en mesure.' },
    { id: 'coude_sous', name: 'Boyau coudé', cat: 'souterrain', shape: 'L', rarity: 1, cost: 0, copies: 3, glyph: 'corner', lvl: 'cave',
      desc: 'On y avance courbé·e. Le boyau tourne sans prévenir.' },
    { id: 'piliers', name: 'Salle des piliers', cat: 'souterrain', shape: 'T', rarity: 1, cost: 0, copies: 3, glyph: 'grid', lvl: 'cave',
      place: { gold: 1 }, desc: 'Neuf piliers portent le manoir. Une pièce est coincée dans un joint. +1 or.' },
    { id: 'croisee', name: 'Croisée des fondations', cat: 'souterrain', shape: 'X', rarity: 2, cost: 0, copies: 2, glyph: 'compass', lvl: 'cave',
      desc: 'Quatre galeries se rejoignent sous une clé de voûte sculptée.' },
    { id: 'cave_vin', name: 'Cave à vin', cat: 'souterrain', shape: 'D', rarity: 1, cost: 0, copies: 2, glyph: 'barrel', lvl: 'cave',
      place: { gold: 3, steps: 1 }, desc: 'Des bouteilles sans étiquette, et l’or caché derrière. +3 or, +1 pas.' },
    { id: 'puits', name: 'Puits ancien', cat: 'souterrain', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'circle', lvl: 'cave',
      place: { keys: 1 }, dig: true, desc: 'Un seau remonte une clé rouillée. +1 clé. Le fond est meuble.' },
    { id: 'citerne', name: 'Citerne', cat: 'souterrain', shape: 'L', rarity: 2, cost: 0, copies: 1, glyph: 'wave', lvl: 'cave',
      enter: { extra: 1 }, place: { gems: 2 }, desc: 'De l’eau noire jusqu’à la taille (+1 pas par passage). Des gemmes au fond. +2 gemmes.' },
    { id: 'chaufferie', name: 'Chaufferie', cat: 'souterrain', shape: 'L', rarity: 2, cost: 0, copies: 1, glyph: 'gear', lvl: 'cave',
      place: { steps: 4 }, syn: { with: ['citerne', 'salle_machines', 'forge'], give: { gems: 1 } },
      desc: 'Une chaudière ronronne. +4 pas. Près d’une citerne, d’une forge ou des machines : +1 gemme.' },
    { id: 'forge', name: 'Forge des serrures', cat: 'souterrain', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'hammer', lvl: 'cave',
      special: 'forge', desc: 'Une enclume, des moules à clés. On y coule une clé pour 2 or.' },
    { id: 'salle_machines', name: 'Salle des machines', cat: 'souterrain', shape: 'T', rarity: 2, cost: 0, copies: 1, glyph: 'gear', lvl: 'cave',
      puzzle: 'tiles', desc: 'Des engrenages grands comme des roues de moulin. Neuf voyants à aligner.' },
    { id: 'crypte_laterale', name: 'Crypte latérale', cat: 'souterrain', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'candle', lvl: 'cave',
      puzzle: 'cipher', desc: 'Une inscription chiffrée sur un linteau, éclairée par une bougie.' },
    { id: 'maquettes', name: 'Atelier des maquettes', cat: 'souterrain', shape: 'T', rarity: 3, cost: 0, copies: 1, glyph: 'compassdraw', lvl: 'cave',
      puzzle: 'sequence', special: 'lore', desc: 'Le manoir en réduction, cent fois, chaque fois différent. Une suite de nombres sur l’établi.' },
    { id: 'outils', name: 'Cimetière des outils', cat: 'souterrain', shape: 'I', rarity: 2, cost: 0, copies: 1, glyph: 'hand', lvl: 'cave',
      puzzle: 'truth', place: { steps: -1 }, desc: 'Truelles, équerres et fils à plomb pendus aux murs. Trois plaques gravées se contredisent.' },
    { id: 'archives_noyees', name: 'Archives noyées', cat: 'souterrain', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'scroll', lvl: 'cave',
      enter: { extra: 1 }, special: 'lore', desc: 'Des liasses flottent sur l’eau. Certaines sont encore lisibles.' },
    { id: 'tunnel', name: 'Tunnel des contrebandiers', cat: 'souterrain', shape: 'I', rarity: 2, cost: 0, copies: 1, glyph: 'arrows', lvl: 'cave',
      enter: { free: true }, place: { gold: 2 }, desc: 'Un rail, un wagonnet : y entrer ne coûte aucun pas. +2 or oubliés.' },
    { id: 'reservoir', name: 'Réservoir effondré', cat: 'piege', shape: 'X', rarity: 2, cost: 0, copies: 1, glyph: 'crack', lvl: 'cave',
      place: { steps: -3, gems: 1 }, desc: 'La voûte a cédé (−3 pas). Quatre issues, une gemme dans les gravats.' },
    { id: 'cellule', name: 'Cellule de l’ingénieure', cat: 'souterrain', shape: 'D', rarity: 3, cost: 0, copies: 1, glyph: 'bed', lvl: 'cave',
      place: { steps: 5 }, special: 'lore', desc: 'Un lit de camp, des calculs au mur. Quelqu’un a vécu ici, sous la maison. +5 pas.' },

    /* =================== LE PARC (extérieur) =================== */
    { id: 'perron', name: 'Le Perron', cat: 'fixe', shape: 'X', rarity: 0, cost: 0, copies: 0, glyph: 'door', lvl: 'parc',
      special: 'in', desc: 'Les marches du manoir, vues de dehors. La façade semble plus large qu’à l’intérieur.' },
    { id: 'belvedere', name: 'Le Belvédère', cat: 'fixe', shape: 'X', rarity: 0, cost: 0, copies: 0, glyph: 'telescope', lvl: 'parc',
      special: 'beacon', desc: 'Une tour de guet et son fanal éteint. D’ici, on voit tout le domaine.' },
    { id: 'allee', name: 'Allée des tilleuls', cat: 'exterieur', shape: 'I', rarity: 1, cost: 0, copies: 4, glyph: 'tree', lvl: 'parc',
      special: 'lantern', desc: 'Une allée bordée de tilleuls. Une lanterne pend à une branche, éteinte.' },
    { id: 'pelouse', name: 'Pelouse en friche', cat: 'exterieur', shape: 'X', rarity: 1, cost: 0, copies: 3, glyph: 'sprout', lvl: 'parc',
      place: { steps: 1 }, desc: 'Herbe haute et rosée froide. Quatre directions. +1 pas.' },
    { id: 'sentier', name: 'Sentier coudé', cat: 'exterieur', shape: 'L', rarity: 1, cost: 0, copies: 3, glyph: 'corner', lvl: 'parc',
      desc: 'Un sentier de gravier qui hésite entre deux bosquets.' },
    { id: 'kiosque', name: 'Kiosque à musique', cat: 'exterieur', shape: 'X', rarity: 2, cost: 0, copies: 1, glyph: 'bell', lvl: 'parc',
      special: 'lantern', place: { steps: 2 }, desc: 'Un kiosque octogonal. Une lanterne au faîte. +2 pas.' },
    { id: 'fontaine', name: 'Fontaine aux vœux', cat: 'exterieur', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'fish', lvl: 'parc',
      special: 'wish', desc: 'Une vasque moussue et un fond tapissé de pièces. On y fait des vœux.' },
    { id: 'roseraie', name: 'Roseraie', cat: 'exterieur', shape: 'L', rarity: 1, cost: 0, copies: 2, glyph: 'leaf', lvl: 'parc',
      place: { gems: 1 }, dig: true, desc: 'Des rosiers anciens aux noms effacés. +1 gemme. Terre meuble.' },
    { id: 'orangerie', name: 'Orangerie', cat: 'exterieur', shape: 'T', rarity: 2, cost: 0, copies: 1, glyph: 'tree', lvl: 'parc',
      place: { steps: 4, gems: 1 }, desc: 'Des orangers en caisse, des fruits encore tièdes. +4 pas, +1 gemme.' },
    { id: 'grotte', name: 'Grotte artificielle', cat: 'exterieur', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'spiral', lvl: 'parc',
      puzzle: 'riddle', special: 'lore', desc: 'Rocaille, coquillages, et un écho qui pose des questions.' },
    { id: 'charmille', name: 'Charmille taillée', cat: 'exterieur', shape: 'T', rarity: 2, cost: 0, copies: 1, glyph: 'maze', lvl: 'parc',
      puzzle: 'sequence', desc: 'Des haies taillées en chiffres. Il en manque un.' },
    { id: 'etang', name: 'Étang aux nénuphars', cat: 'exterieur', shape: 'I', rarity: 2, cost: 0, copies: 1, glyph: 'wave', lvl: 'parc',
      enter: { extra: 1 }, place: { gems: 1 }, special: 'lantern', desc: 'Une passerelle glissante (+1 pas par passage). Une lanterne flotte. +1 gemme.' },
    { id: 'cabane', name: 'Cabane du jardinier', cat: 'exterieur', shape: 'D', rarity: 1, cost: 0, copies: 2, glyph: 'chest', lvl: 'parc',
      loot: 1, chest: true, desc: 'Outils, graines, une caisse clouée. Objet garanti.' },
    { id: 'pont', name: 'Pont chinois', cat: 'exterieur', shape: 'I', rarity: 2, cost: 0, copies: 1, glyph: 'arrows', lvl: 'parc',
      enter: { free: true }, special: 'lantern', desc: 'Un pont laqué au-dessus d’un ruisseau. Le traverser ne coûte rien. Une lanterne à chaque bout.' },
    { id: 'serre_tropicale', name: 'Serre tropicale', cat: 'exterieur', shape: 'X', rarity: 3, cost: 1, copies: 1, glyph: 'leaf', lvl: 'parc',
      place: { gems: 2, steps: 2 }, desc: 'Une chaleur de jungle sous la verrière. +2 gemmes, +2 pas.' },
    { id: 'pavillon', name: 'Pavillon d’Iris', cat: 'exterieur', shape: 'D', rarity: 3, cost: 0, copies: 1, glyph: 'candle', lvl: 'parc',
      place: { steps: 3 }, special: 'lore', desc: 'Un pavillon de musique, un pupitre, une lettre jamais envoyée. +3 pas.' },
    { id: 'cadran_solaire', name: 'Cadran solaire', cat: 'exterieur', shape: 'D', rarity: 2, cost: 0, copies: 1, glyph: 'sun', lvl: 'parc',
      puzzle: 'tiles', desc: 'Neuf pierres plates autour d’un gnomon. Elles basculent par groupes.' },
    { id: 'ronces', name: 'Ronces', cat: 'piege', shape: 'T', rarity: 1, cost: 0, copies: 2, glyph: 'hand', lvl: 'parc',
      place: { steps: -2 }, desc: 'Des ronces jusqu’aux hanches. −2 pas, mais trois issues.' },
    { id: 'vergers_parc', name: 'Vieux verger', cat: 'exterieur', shape: 'T', rarity: 1, cost: 0, copies: 2, glyph: 'tree', lvl: 'parc',
      place: { steps: 3 }, dig: true, desc: 'Des pommiers tordus et des fruits tombés. +3 pas. Terre meuble.' }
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
    sablier: { name: 'Sablier', glyph: 'clock', desc: 'À utiliser : +5 pas (consommé).', stack: true, usable: true },
    biche:   { name: 'Pied-de-biche', glyph: 'hammer', desc: 'Forcer une serrure ne coûte que 1 pas.' }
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
      { label: 'Clé neuve', give: { keys: 1 }, price: 4 },
      { label: 'Pied-de-biche', item: 'biche', price: 6 }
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
    { label: 'Clé tordue', give: { keys: 1 }, price: 3 },
    { label: 'Pied-de-biche rouillé', item: 'biche', price: 5 }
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
    { q: "Je perds ma tête le matin et je la retrouve le soir.", a: ["L'oreiller", 'Le chapeau', 'Le soleil', 'La bougie'] },
    { q: "J'ai un cou mais pas de tête, deux bras mais pas de mains.", a: ['Une chemise', 'Un fauteuil', 'Une bouteille', 'Un épouvantail'] },
    { q: "Plus j'ai de gardiens, moins je suis gardé.", a: ['Un secret', 'Un trésor', 'Un château', 'Un troupeau'] },
    { q: "On me prend avant de me donner, et je ne pèse rien.", a: ['Une parole', 'Un rhume', 'Une photo', 'Un coup'] },
    { q: "Je suis plein de trous et je retiens pourtant l'eau.", a: ['Une éponge', 'Un filet', 'Une passoire', 'Un nuage'] },
    { q: "Je vole sans ailes et je pleure sans yeux.", a: ['Un nuage', 'Un fantôme', 'Une feuille', 'Le temps'] },
    { q: "Je m'allonge quand le soleil se couche et je disparais à midi.", a: ['Une ombre', 'Une bougie', 'Un rêve', 'Un chemin'] },
    { q: "J'ai des dents mais je ne mords jamais.", a: ['Un peigne', 'Une scie', 'Un requin', 'Une clé'] },
    { q: "Je tourne sans fin et je ne vais nulle part.", a: ['Une roue de moulin', 'Une toupie', 'Un manège', 'Une girouette'] },
    { q: "Je garde la maison sans jamais y entrer.", a: ['Le seuil', 'Le chien', 'Le toit', 'La clôture'] },
    { q: "Quand je suis debout je suis bas, couché je suis haut.", a: ['Un chien', 'Un escabeau', 'Une échelle', 'Un livre'] },
    { q: "Je suis le début de la fin et la fin du temps.", a: ['La lettre E', 'Minuit', "L'automne", 'La lettre T'] },
    { q: "Je m'ouvre pour vous laisser passer et me ferme pour vous retenir.", a: ['Une porte', 'Une bouche', 'Un parapluie', 'Un livre'] }
  ];

  /* Suites logiques : la première réponse est la bonne ; why explique la règle (indice) */
  var SEQUENCES = [
    { q: '2 · 4 · 8 · 16 · ?', a: ['32', '24', '20', '18'], why: 'Chaque nombre double.' },
    { q: '1 · 1 · 2 · 3 · 5 · 8 · ?', a: ['13', '11', '12', '16'], why: 'Chaque nombre est la somme des deux précédents.' },
    { q: '3 · 6 · 9 · 12 · ?', a: ['15', '14', '18', '16'], why: 'On ajoute 3 à chaque fois.' },
    { q: '1 · 4 · 9 · 16 · ?', a: ['25', '20', '24', '32'], why: 'Ce sont les carrés : 1², 2², 3², 4²…' },
    { q: '100 · 90 · 81 · 73 · ?', a: ['66', '65', '64', '70'], why: 'On retire 10, puis 9, puis 8, puis 7.' },
    { q: 'L · M · M · J · V · ?', a: ['S', 'D', 'L', 'M'], why: 'Les initiales des jours : lundi, mardi, mercredi…' },
    { q: 'J · F · M · A · M · ?', a: ['J', 'A', 'S', 'M'], why: 'Les initiales des mois : janvier, février, mars…' },
    { q: 'U · D · T · Q · C · ?', a: ['S', 'H', 'N', 'D'], why: 'Un, deux, trois, quatre, cinq, six.' },
    { q: '2 · 3 · 5 · 7 · 11 · ?', a: ['13', '12', '15', '14'], why: 'Les nombres premiers.' },
    { q: '1 · 3 · 6 · 10 · 15 · ?', a: ['21', '20', '18', '25'], why: 'On ajoute 2, puis 3, puis 4, puis 5, puis 6.' },
    { q: '64 · 32 · 16 · 8 · ?', a: ['4', '2', '6', '0'], why: 'Chaque nombre est divisé par deux.' },
    { q: 'A · C · E · G · ?', a: ['I', 'H', 'J', 'K'], why: 'Une lettre sur deux.' },
    { q: '1 · 2 · 6 · 24 · ?', a: ['120', '48', '96', '72'], why: 'On multiplie par 2, puis 3, puis 4, puis 5.' },
    { q: '5 · 10 · 9 · 18 · 17 · ?', a: ['34', '16', '35', '19'], why: 'On double, puis on retire 1, en alternance.' },
    { q: 'Soleil · Lune · Étoile · Soleil · Lune · ?', a: ['Étoile', 'Soleil', 'Lune', 'Clé'], why: 'Le motif de trois signes se répète.' },
    { q: '9 · 7 · 10 · 8 · 11 · ?', a: ['9', '12', '10', '13'], why: 'On retire 2, puis on ajoute 3, en alternance.' }
  ];

  /* Mots du chiffre (décalage de César) — regroupés par longueur pour des leurres crédibles */
  var CIPHER_WORDS = [
    ['SEUIL', 'PORTE', 'FANAL', 'PLUME', 'ECLAT', 'GIVRE', 'VOUTE', 'CRAIE'],
    ['LAITON', 'CADRAN', 'CLOCHE', 'JARDIN', 'CRYPTE', 'COMPAS', 'TRAPPE', 'MIROIR'],
    ['LANTERNE', 'ESCALIER', 'ROSERAIE', 'CHEMINEE', 'PENDULES', 'GRAVURES']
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
    { t: 'Note sans signature', b: "« Il n'est jamais ressorti. Ou alors, c'est lui qui redessine les pièces chaque nuit. »" },
    { t: 'Reçu de la fonderie', b: "Quatre cadrans de laiton, six signes chacun. Commande passée au nom d'I. Vasseur, « pour le compte de son père »." },
    { t: 'Page de garde', b: "Sur la première page d'un registre vide : « Ce manoir compte une porte de plus pour chaque visiteur. Comptez les vôtres. »" },
    { t: 'Liste de courses', b: "Pain, bougies, huile pour les gonds. Et, souligné deux fois : « ne plus jamais descendre seule »." },
    { t: 'Brouillon déchiré', b: "« Iris dit que la maison ne se redessine pas par magie. Elle dit qu'il y a des machines. Je refuse de la croire. »" }
  ];

  /* Documents des autres niveaux (sous-sol et parc) : l'histoire d'Iris, dans l'ordre de chaque niveau */
  var LORE = [
    { id: 'c1', lvl: 'cave', t: 'Carnet d’Iris, page 1', b: "« Papa dessine les pièces. Moi, je construis ce qui les fait tourner. Sous la maison, il y a une seconde maison : la nôtre, faite d'engrenages. »" },
    { id: 'c2', lvl: 'cave', t: 'Schéma des engrenages', b: "Un plan coté : chaque pièce du manoir repose sur un plateau tournant. Une note en marge : « Énergie ? Ni charbon, ni eau. Autre chose. »" },
    { id: 'c3', lvl: 'cave', t: 'Carnet d’Iris, page 7', b: "« J'ai compris ce qui fait tourner les plateaux. Les souvenirs des visiteurs. Chaque pas oublié est un tour de roue. Les éclats, ce sont eux. »" },
    { id: 'c4', lvl: 'cave', t: 'Lettre jamais remontée', b: "« Papa, la Chambre Zéro n'est pas une porte. C'est le cœur de la machine. Si tu y entres, tu deviendras le moteur. Ne signe rien. »" },
    { id: 'c5', lvl: 'cave', t: 'Inventaire des fragments', b: "« J'ai découpé le plan originel en trois. Un fragment par énigme d'en bas. Qui les réunit pourra arrêter la machine, ou la comprendre. »" },
    { id: 'c6', lvl: 'cave', t: 'Graffiti sous l’escalier', b: "Gratté dans la brique, d'une main pressée : « Je sors par le parc. Je laisserai les lanternes allumées pour toi. — I. »" },
    { id: 'p1', lvl: 'parc', t: 'Étiquette de rosier', b: "« Rosier Iris, obtenu au domaine. Fleurit la nuit seulement, quand quelqu'un se perd dans la maison. »" },
    { id: 'p2', lvl: 'parc', t: 'Lettre d’Iris (I)', b: "« Du dehors, le manoir paraît minuscule. Mille portes dedans, une seule dehors. Je ne la retrouve plus. »" },
    { id: 'p3', lvl: 'parc', t: 'Partition annotée', b: "Une valse pour kiosque. En marge : « Trois lanternes et le fanal : de là-haut, il verra la sortie. »" },
    { id: 'p4', lvl: 'parc', t: 'Lettre d’Iris (II)', b: "« J'ai allumé le fanal chaque soir pendant onze ans. La maison a changé de forme onze ans de suite. Papa n'est jamais venu à la fenêtre. »" },
    { id: 'p5', lvl: 'parc', t: 'Carte du jardinier', b: "Le domaine dessiné à main levée. Au centre, le manoir, et dessus, au crayon : « une maison n'est qu'un plan que quelqu'un continue de lire »." },
    { id: 'p6', lvl: 'parc', t: 'Dernière lettre d’Iris', b: "« Si un jour quelqu'un entre dans la Chambre Zéro et ne dessine rien, la maison pourra enfin dormir. Papa avec elle. Moi aussi. »" }
  ];

  /* Fins (la vraie fin exige les deux autres vérités et 20 documents) */
  var ENDINGS = {
    architecte: { name: 'L’Architecte', kicker: 'Fin I', text: "Vous signez le plan vierge. Vos mains savent déjà où mettre les murs. Demain, un autre visiteur se réveillera dans le Hall, et c'est vous qui choisirez les pièces qu'il verra." },
    evade: { name: 'La Porte ouverte', kicker: 'Fin II', text: "Vous déchirez le plan en deux. Un courant d'air froid traverse la Chambre Zéro ; derrière vous, le Hall, la porte d'entrée, l'aube. Vous sortez. Le manoir, lui, recommencera cette nuit." },
    fondations: { name: 'Les Fondations', kicker: 'Fin III', text: "Les trois fragments s'emboîtent dans la pierre. Sous vos pieds, les engrenages ralentissent : vous comprenez enfin ce qui fait tourner la maison. Ce ne sont pas des murs qui bougent, ce sont des souvenirs." },
    parc: { name: 'Le Fanal', kicker: 'Fin IV', text: "Le fanal s'allume au sommet du Belvédère. Dans le manoir, à une fenêtre du dernier étage, une silhouette lève la tête. Pour la première fois depuis des années, quelqu'un regarde dehors." },
    vraie: { name: 'Mille Portes', kicker: 'Vraie fin', true: true, text: "Vous posez le crayon sans tracer un trait. Les plateaux s'immobilisent. Dans le silence, deux voix — un vieil homme, une jeune femme — se disent bonsoir pour la première fois en onze ans. Au matin, le manoir n'a plus que les pièces d'une vraie maison. Vous laissez la porte ouverte en partant." }
  };
  var TRUE_ENDING_DOCS = 20;

  /* Modes de jeu */
  var MODES = {
    normal:    { id: 'normal', name: 'Journée', story: true, desc: 'Le mystère du manoir, jour après jour. Les découvertes et l’Héritage vous suivent.' },
    promenade: { id: 'promenade', name: 'Promenade', story: true, relax: true, bonusSteps: 25, lockMul: 0.45, noPenalty: true, shardMul: 0.5,
      desc: 'Mode détente : +25 pas, deux fois moins de portes verrouillées, aucune perte de pas. Moitié moins d’éclats.' },
    quotidien: { id: 'quotidien', name: 'Manoir du jour', story: false, daily: true, noUpgrades: true, steps: 55, score: true,
      desc: 'Le même manoir pour tout le monde aujourd’hui. Sans Héritage. Faites le meilleur score.' },
    marche:    { id: 'marche', name: 'Défi · Marche forcée', story: false, challenge: true, steps: 32, shardMul: 1.5, score: true,
      desc: 'Seulement 32 pas. Atteignez le Seuil.' },
    sanscle:   { id: 'sanscle', name: 'Défi · Sans clé', story: false, challenge: true, noKeys: true, forceCost: 3, shardMul: 1.5, score: true,
      desc: 'Aucune clé n’existe : les clés trouvées deviennent de l’or, et les serrures se forcent (3 pas). Atteignez le Seuil.' },
    brume:     { id: 'brume', name: 'Défi · Brume', story: false, challenge: true, draftMax: 2, noDice: true, shardMul: 1.5, score: true,
      desc: 'Deux plans par tirage, aucune relance. Atteignez le Seuil.' }
  };

  /* Almanach des secrets (test dans logic.js) */
  var SECRETS = [
    { id: 'premier', name: 'Premier matin', hint: 'Il faut bien commencer.', desc: 'Terminer une première journée.', shards: 1 },
    { id: 'sommet', name: 'Le dernier étage', hint: 'Plus haut, toujours plus haut.', desc: 'Atteindre le 8e étage.', shards: 2 },
    { id: 'seuil', name: 'Devant le laiton', hint: 'Une porte ronde attend.', desc: 'Poser le Seuil de Laiton.', shards: 2 },
    { id: 'zero', name: 'La pièce vide', hint: 'Derrière les quatre cadrans.', desc: 'Ouvrir la Chambre Zéro.', shards: 4 },
    { id: 'jardinier', name: 'Main verte', hint: 'Le vert aime le vert.', desc: 'Poser 4 jardins le même jour.', shards: 2 },
    { id: 'chineur', name: 'Le chineur', hint: 'Trois comptoirs, une seule bourse.', desc: 'Poser 3 boutiques le même jour.', shards: 2 },
    { id: 'maudit', name: 'Sous une mauvaise étoile', hint: 'Le rouge porte malheur… ou pas.', desc: 'Poser 4 salles maudites le même jour.', shards: 2 },
    { id: 'carrefours', name: 'Rose des vents', hint: 'Quatre portes, cinq fois.', desc: 'Poser 5 pièces à quatre portes le même jour.', shards: 2 },
    { id: 'erudit', name: 'L’érudit', hint: 'Une journée de casse-tête.', desc: 'Résoudre 4 énigmes le même jour.', shards: 3 },
    { id: 'synergie', name: 'Bon voisinage', hint: 'Certaines pièces s’aiment.', desc: 'Déclencher 3 synergies le même jour.', shards: 2 },
    { id: 'batisseur', name: 'Bâtisseur', hint: 'Une maison bien pleine.', desc: 'Poser 30 pièces en une journée.', shards: 3 },
    { id: 'econome', name: 'Pas de côté', hint: 'Arriver frais au laiton.', desc: 'Poser le Seuil avec 15 pas ou plus en réserve.', shards: 3 },
    { id: 'sanscle', name: 'Sans clé ni serrure', hint: 'Le Seuil sans jamais tourner une clé.', desc: 'Poser le Seuil sans avoir utilisé de clé de la journée.', shards: 3 },
    { id: 'noctambule', name: 'Noctambule', hint: 'Certains lits se ferment.', desc: 'Dormir dans le lit clos.', shards: 1 },
    { id: 'mecene', name: 'Bas de laine', hint: 'L’or qui traverse les nuits.', desc: 'Avoir 30 or au coffre d’épargne.', shards: 2 },
    { id: 'chanceux', name: 'Le vœu exaucé', hint: 'Les carpes savent être généreuses.', desc: 'Obtenir le gros lot d’un vœu.', shards: 2 },
    { id: 'curieux', name: 'Curieux', hint: 'Voir beaucoup de pièces.', desc: 'Découvrir 50 pièces différentes.', shards: 3 },
    { id: 'encyclo', name: 'Encyclopédiste', hint: 'Voir presque tout.', desc: 'Découvrir 100 pièces différentes.', shards: 5 },
    { id: 'renovateur', name: 'Rénovateur', hint: 'Du vernis et de la patience.', desc: 'Rénover 3 pièces.', shards: 2 },
    { id: 'descente', name: 'Sous la maison', hint: 'Une trappe, un escalier.', desc: 'Descendre aux Fondations.', shards: 2 },
    { id: 'dehors', name: 'Prendre l’air', hint: 'Les grandes vitres s’ouvrent.', desc: 'Sortir dans le Parc.', shards: 2 },
    { id: 'fragments', name: 'Le plan originel', hint: 'Trois morceaux sous la terre.', desc: 'Réunir les trois fragments du plan.', shards: 3 },
    { id: 'lanternes', name: 'Allumeur de réverbères', hint: 'Trois lumières dans la nuit.', desc: 'Allumer 3 lanternes en une journée.', shards: 2 },
    { id: 'archiviste', name: 'Archiviste', hint: 'Lire, encore lire.', desc: 'Réunir 20 documents.', shards: 3 },
    { id: 'quotidien', name: 'Le journal du matin', hint: 'Le même manoir pour tous.', desc: 'Terminer un Manoir du jour.', shards: 1 },
    { id: 'defi', name: 'Mise à l’épreuve', hint: 'Une règle de plus, et le Seuil.', desc: 'Atteindre le Seuil pendant un défi.', shards: 3 },
    { id: 'flaneur', name: 'Flâneur', hint: 'Prendre son temps.', desc: 'Terminer une Promenade.', shards: 1 },
    { id: 'serrurier', name: 'Serrurier du dimanche', hint: 'Quand on n’a pas la clé…', desc: 'Forcer une serrure.', shards: 1 },
    { id: 'fin_architecte', name: 'Plume en main', hint: 'Un plan vierge et un crayon.', desc: 'Obtenir la fin « L’Architecte ».', shards: 3 },
    { id: 'fin_evade', name: 'Courant d’air', hint: 'Le papier se déchire.', desc: 'Obtenir la fin « La Porte ouverte ».', shards: 3 },
    { id: 'fin_fondations', name: 'Pierre angulaire', hint: 'Sous la maison, une crypte.', desc: 'Obtenir la fin « Les Fondations ».', shards: 4 },
    { id: 'fin_parc', name: 'Le Fanal', hint: 'Une lumière vue de la fenêtre.', desc: 'Obtenir la fin « Le Fanal ».', shards: 4 },
    { id: 'fin_vraie', name: 'Mille Portes', hint: 'Ne rien dessiner.', desc: 'Obtenir la vraie fin.', shards: 8 },
    { id: 'ngp', name: 'Encore une nuit', hint: 'Une maison vide appelle un visiteur.', desc: 'Commencer une Nouvelle Partie +.', shards: 2 }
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
    { id: 'pelle', name: 'Pelle de famille', desc: 'Vous commencez chaque jour avec une pelle.', costs: [6] },
    { id: 'force', name: 'Doigts de serrurier', desc: 'Forcer une serrure coûte 1 pas de moins.', costs: [6, 12] },
    { id: 'lampe', name: 'Lampe de poche', desc: 'Vous commencez chaque jour avec une lampe à huile.', costs: [14] }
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
  /* Pièces liées à l'avancée du mystère (champ act) */
  var ACT_TEXT = {
    2: 'Apparaît après l’ouverture de la Chambre Zéro.',
    3: 'Apparaît après la fin « Les Fondations ».'
  };

  return {
    CATS: CATS, RARITY: RARITY, SHAPES: SHAPES, ROOMS: ROOMS, BY_ID: BY_ID, ITEMS: ITEMS,
    SHOPS: SHOPS, BROCANTE_POOL: BROCANTE_POOL, SYMBOLS: SYMBOLS, RIDDLES: RIDDLES,
    NOTES: NOTES, UPGRADES: UPGRADES, UNLOCKS: UNLOCKS, ACT_TEXT: ACT_TEXT, LEVELS: LEVELS, LORE: LORE,
    ENDINGS: ENDINGS, TRUE_ENDING_DOCS: TRUE_ENDING_DOCS, MODES: MODES, SECRETS: SECRETS, SEQUENCES: SEQUENCES,
    CIPHER_WORDS: CIPHER_WORDS
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PortesRooms;
