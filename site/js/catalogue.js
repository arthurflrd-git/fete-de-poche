/* Fête de poche — catalogue : la fiche de chaque jeu, connue AVANT de charger son code.
 * Aucun accès au DOM (chargé aussi par les tests dans Node).
 *
 *   Catalogue.VERSION          version du site : à changer à chaque publication avec `node tools/version.js`
 *   Catalogue.CATS             { chaos, defi, ensemble } → { n, ico, c, desc }
 *   Catalogue.GAMES            liste ordonnée des fiches
 *   Catalogue.get(id)          une fiche
 *   Catalogue.visible()        fiches montrées aux joueurs (ni cachées)
 *   Catalogue.files(id)        fichiers à charger, dépendances comprises → [{ js:'…' } | { css:'…' }]
 *   Catalogue.modeLabel(g)     « Chacun pour soi », « Coopération »…
 *
 * Une fiche : { id, n, desc, cats:[1re = principale], mode, min, max, dur:[minMin, minMax], js:[noms sans .js], css:[noms],
 *               deps:['party3d'|'party-kit'], nouveau, calm, retired, hidden }
 *   mode2 : mode affiché quand on joue à deux, s'il change
 *   mode : 'solo' (chacun pour soi) | 'coop' | 'equipes' | 'bluff' | 'mixte'
 *   steps   = règles illustrées des anciens jeux [[emoji, texte]] (les nouveaux les déclarent dans leur code)
 *   humains = se joue entre vraies personnes : pas proposé contre des robots
 *   calm    = jeu long ou posé : jamais tiré au hasard en soirée, mais on peut le choisir à la main
 *   retired = ancien mini-jeu : idem, rangé dans « Classiques »
 * L'illustration de la carte est le fichier site/art/<id>.svg (320 × 200).
 */
(function (global) {
  'use strict';
  var KITS = {
    party3d: { js: ['party3d'], css: ['party3d'] },
    'party-kit': { js: ['party-kit'], css: [] }
  };
  // nouveaux jeux : règles dans <id>-core.js, affichage dans <id>-view.js, déclaration dans <id>.js, contenus dans <id>-data.js
  function neuf(g) {
    g.nouveau = true;
    g.js = (g.data ? [g.id + '-data'] : []).concat([g.id + '-core', g.id + '-view', g.id]);
    g.css = [g.id];
    return g;
  }
  function vieux(g) {
    g.js = g.js || [g.id];
    if (!g.css) g.css = [g.id];
    return g;
  }
  var GAMES = [
    /* ---- nouveaux jeux ---- */
    neuf({ id: 'cuisine', n: 'Cuisine Panique', cats: ['ensemble', 'chaos'], mode: 'coop', min: 2, max: 8, dur: [3, 6], deps: ['party3d'],
      desc: 'Coupez, cuisez et servez ensemble… avant que la cuisine prenne feu !' }),
    neuf({ id: 'caddie', n: 'Caddie Derby', cats: ['chaos', 'defi'], mode: 'solo', min: 2, max: 8, dur: [3, 5], deps: ['party3d'],
      desc: 'Course de caddies dans les rayons : dérape, saute, fonce dans les autres.' }),
    neuf({ id: 'chute', n: 'Chute Libre', cats: ['chaos', 'defi'], mode: 'solo', min: 2, max: 8, dur: [3, 5], deps: ['party3d'],
      desc: 'Un parcours absurde en descente : marteaux géants, sols glissants et gamelles.' }),
    neuf({ id: 'demenageurs', n: 'Déménageurs du Chaos', cats: ['ensemble', 'chaos'], mode: 'coop', min: 2, max: 8, dur: [4, 7], deps: ['party3d'],
      desc: 'Videz la maison à plusieurs. Le piano ne passe pas la porte, évidemment.' }),
    neuf({ id: 'pingouins', n: 'Pingouins en Furie', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [3, 5], deps: ['party3d'],
      desc: 'Glisse, pousse et reste sur la banquise : le dernier pingouin au sec gagne.' }),
    neuf({ id: 'bonbons', n: 'Braquage de Bonbons', cats: ['defi', 'chaos'], mode: 'solo', min: 2, max: 8, dur: [3, 3], deps: ['party3d'],
      desc: 'Remplis ton sac, rentre à la base… ou vole celui du voisin.' }),
    neuf({ id: 'turbo', n: 'Turbo Baston', cats: ['defi', 'chaos'], mode: 'solo', min: 2, max: 8, dur: [3, 5], deps: ['party3d'],
      desc: 'Des bolides, une arène, des gadgets : quatre façons de tout casser.' }),
    neuf({ id: 'motos', n: 'Motos Fluo', cats: ['chaos', 'defi'], mode: 'solo', min: 2, max: 8, dur: [2, 4], deps: ['party3d'],
      desc: 'Ta moto laisse un ruban de lumière : piège les autres, saute par-dessus les leurs.' }),
    neuf({ id: 'cachette', n: 'Cache-Cache Objets', cats: ['chaos', 'defi'], mode: 'solo', min: 2, max: 8, dur: [4, 6], deps: ['party3d'],
      desc: 'Déguise-toi en chaise ou en pastèque et ne bouge plus : un marteau te cherche.' }),
    neuf({ id: 'couronne', n: 'La Couronne', cats: ['chaos', 'defi'], mode: 'solo', min: 2, max: 8, dur: [2, 4], deps: ['party3d'],
      desc: 'Une seule couronne : porte-la pour marquer, bondis sur le roi pour la voler.' }),
    neuf({ id: 'pirates', n: 'Pirates !', cats: ['chaos', 'defi'], mode: 'solo', min: 2, max: 8, dur: [3, 5], deps: ['party3d'],
      desc: 'Repêche des trésors, coule tes voisins et rapporte tout à ton port.' }),
    neuf({ id: 'lave', n: 'La Lave Monte', cats: ['chaos', 'defi'], mode: 'solo', min: 2, max: 8, dur: [2, 4], deps: ['party3d'],
      desc: 'Grimpe avant la lave, pousse les autres dedans, et reviens les hanter en fantôme.' }),
    neuf({ id: 'bombe', n: 'Bombe Minute', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [3, 3], deps: ['party3d'],
      desc: 'Pose tes bombes dans le labyrinthe et cours. Dernier entier, gagné !' }),
    neuf({ id: 'golf', n: 'Golf de l’Impossible', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [3, 7], deps: ['party3d'],
      desc: 'Mini-golf avec canons, portails et trous baladeurs. Tout le monde joue en même temps.' }),
    neuf({ id: 'dessin', n: 'Dessine-moi ça !', cats: ['ensemble', 'chaos'], mode: 'solo', min: 2, max: 8, dur: [5, 8], data: true, humains: true,
      desc: 'Dessine ton mot au doigt, fais deviner les autres, ris du résultat.' }),
    neuf({ id: 'intrus', n: 'L’Intrus', cats: ['ensemble'], mode: 'bluff', min: 2, max: 8, dur: [5, 7], data: true, humains: true,
      desc: 'Tout le monde a le mot secret, sauf un. Trouvez qui fait semblant.' }),
    neuf({ id: 'quiferait', n: 'Qui ferait ça ?', cats: ['ensemble', 'chaos'], mode: 'solo', min: 2, max: 8, dur: [3, 5], data: true, humains: true,
      desc: 'Situation absurde, vote secret : qui, parmi vous, en serait capable ?' }),
    neuf({ id: 'saboteur', n: 'Saboteur Express', cats: ['ensemble'], mode: 'bluff', min: 2, max: 8, dur: [5, 8], data: true,
      desc: 'Réparez le train ensemble. L’un de vous fait tout pour qu’il n’arrive jamais.' }),
    neuf({ id: 'mime', n: 'Mime en Folie', cats: ['ensemble', 'chaos'], mode: 'solo', mode2: 'coop', min: 2, max: 8, dur: [3, 7], data: true, humains: true,
      desc: 'Lève-toi et mime ! Les autres choisissent la bonne réponse sur leur téléphone.' }),
    neuf({ id: 'bastion', n: 'Bastion de Poche', cats: ['ensemble', 'defi'], mode: 'coop', min: 2, max: 8, dur: [6, 10], deps: ['party3d'],
      desc: 'Un bastion, des vagues de monstres, un rôle pour chacun. Tenez bon.' }),
    neuf({ id: 'relais', n: 'Nuit des Relais', cats: ['ensemble', 'defi'], mode: 'coop', min: 2, max: 8, dur: [5, 10], deps: ['party3d'],
      desc: 'Survivez à la nuit dos à dos : montez de niveau, combinez vos pouvoirs, relevez-vous.' }),
    neuf({ id: 'minuit', n: 'Opération Minuit', cats: ['ensemble'], mode: 'coop', min: 2, max: 8, dur: [4, 10], data: true, humains: true,
      desc: 'Une évasion à plusieurs : chacun n’a qu’un morceau de la solution. Parlez-vous !' }),

    /* ---- jeux déjà connus ---- */
    vieux({ id: 'kart', n: 'Turbo Galets', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [2, 4], js: ['kart-core', 'kart-view', 'kart'],
      desc: 'Course de karts en 3 tours avec dérapages, objets et raccourcis.',
      steps: [['🏎️', 'Ton kart roule tout seul'], ['👆', 'Glisse pour te placer'], ['💨', 'Tiens les virages : turbo'], ['🎁', 'Boîtes = objets']] }),
    vieux({ id: 'parcours', n: 'Grand Parcours', cats: ['defi', 'chaos'], mode: 'solo', min: 2, max: 8, dur: [2, 3], js: ['parcours-world', 'parcours-view', 'parcours'],
      desc: 'Course d’obstacles en 3D : arrive le premier au sommet.',
      steps: [['🕹️', 'Joystick : courir'], ['⬆️', 'Saute par-dessus les pièges'], ['🤜', 'Pousse les autres'], ['🏁', 'Premier au sommet']] }),
    vieux({ id: 'eclair', n: 'Éclair', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [2, 3],
      desc: 'Dix micro-défis de quelques secondes. Le plus rapide marque le plus.',
      steps: [['👀', 'Lis la consigne en haut'], ['👆', 'Une seule réponse'], ['⚡', 'Le plus rapide marque plus'], ['✖️', 'Les 3 derniers valent double']] }),
    vieux({ id: 'foot', n: 'Foot-boom', cats: ['defi'], mode: 'equipes', min: 2, max: 8, dur: [2, 3], deps: ['party3d'],
      desc: 'Deux équipes, un ballon géant qui rebondit partout.',
      steps: [['🏃', 'Cours dans le ballon'], ['🥅', '« Tir » vise tout seul'], ['💥', '« Élan » bouscule'], ['🎁', 'Ramasse les bonus']] }),
    vieux({ id: 'monstre', n: 'Le Monstre', cats: ['chaos'], mode: 'mixte', min: 2, max: 8, dur: [2, 4], deps: ['party-kit'],
      desc: 'Un joueur est le Monstre, les autres doivent survivre 60 secondes.',
      steps: [['👹', 'Un joueur est le Monstre'], ['🌿', 'Cachez-vous 60 secondes'], ['🏮', 'Allumez les lanternes'], ['🔓', 'Libérez les prisonniers']] }),
    vieux({ id: 'fonte', n: 'Plateformes qui fondent', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [1, 3], deps: ['party3d'],
      desc: 'Chaque dalle touchée fond. Ne rate pas le dernier étage.',
      steps: [['🫠', 'Chaque dalle touchée fond'], ['⬆️', 'Saute les trous'], ['🏆', 'Le dernier debout marque plus']] }),
    vieux({ id: 'peinture', n: 'Peinture express', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [1, 2], deps: ['party3d'],
      desc: 'Marche partout : la plus grande surface à ta couleur gagne.',
      steps: [['🎨', 'Marche pour peindre'], ['💣', 'Lance les bombes de peinture'], ['🏆', 'Plus grande surface = victoire']] }),
    vieux({ id: 'arene', n: 'Arène', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [1, 3], deps: ['party-kit'],
      desc: 'Pousse les autres hors de la plateforme qui rétrécit.',
      steps: [['👆', 'Glisse pour bouger'], ['💥', '« Élan » pour pousser'], ['🕳️', 'L’arène rétrécit'], ['🏆', 'Dernier debout']] }),
    vieux({ id: 'ballons', n: 'Tir aux ballons', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [1, 1], deps: ['party-kit'],
      desc: 'Éclate les ballons, surtout les dorés. Pas les noirs.',
      steps: [['👆', 'Tape les ballons'], ['⭐', 'Doré : +5'], ['🖤', 'Noir : −3']] }),
    vieux({ id: 'neige', n: 'Bataille de boules de neige', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [2, 3], deps: ['party3d'],
      desc: 'Lance, esquive, recharge et cache-toi derrière les murs.',
      steps: [['❄️', '« Lancer » vise tout seul'], ['🧱', 'Cache-toi derrière les murs'], ['⛄', 'Recharge sur les tas'], ['✖️', '15 dernières secondes : double']] }),
    vieux({ id: 'cards', n: 'Couleurs folles', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [5, 15], calm: true,
      desc: 'Même couleur ou même valeur : vide ta main avant les autres.',
      steps: [['🎴', 'Même couleur ou même valeur'], ['➕', 'Les +2 et +4 s’enchaînent'], ['📣', 'Annonce « Dernière ! »']] }),
    vieux({ id: 'chevaux', n: 'Petits chevaux', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [10, 25], calm: true,
      desc: 'Le grand classique des dés, avec un escalier au bout.',
      steps: [['🎲', 'Un 6 pour sortir'], ['🐴', 'Touche le cheval à avancer'], ['🪜', 'Nombre exact dans l’escalier']] }),

    /* ---- classiques (hors tirage au hasard) ---- */
    vieux({ id: 'reflex', n: 'Réflexes', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [1, 1], retired: true, desc: 'Tape au signal, jamais avant.' }),
    vieux({ id: 'tresor', n: 'Chasse au trésor', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [1, 2], retired: true, deps: ['party-kit'], desc: 'Pièces et gemmes dans un donjon plein de piques.' }),
    vieux({ id: 'patate', n: 'Patate chaude', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [1, 2], retired: true, deps: ['party-kit'], desc: 'Passe la patate avant le BOUM.' }),
    vieux({ id: 'peche', n: 'Pêche aux pièces', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [1, 1], retired: true, deps: ['party-kit'], desc: 'Attrape les pièces, évite les bombes.' }),
    vieux({ id: 'memoire', n: 'Mémoire des couleurs', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [1, 3], retired: true, deps: ['party-kit'], desc: 'Refais la séquence, elle s’allonge à chaque manche.' }),
    vieux({ id: 'pouces', n: 'Course de pouces', cats: ['defi'], mode: 'solo', min: 2, max: 8, dur: [1, 1], retired: true, deps: ['party-kit'], desc: 'Tape vite pour courir, glisse pour sauter les haies.' }),
    vieux({ id: 'meteores', n: 'Pluie de météores', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [1, 3], retired: true, deps: ['party-kit'], desc: 'Esquive ce qui tombe là où l’ombre grandit.' }),
    vieux({ id: 'fragile', n: 'Plateformes fragiles', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [1, 2], hidden: true, deps: ['party-kit'], desc: '' }),
    vieux({ id: 'boules', n: 'Bataille de boules', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [2, 3], hidden: true, deps: ['party-kit'], desc: '' }),
    vieux({ id: 'demo3d', n: 'Démo 3D', cats: ['chaos'], mode: 'solo', min: 2, max: 8, dur: [1, 1], hidden: true, css: [], deps: ['party3d'], desc: '' })
  ];
  var byId = {}; GAMES.forEach(function (g) { byId[g.id] = g; });
  var MODES = { solo: 'Chacun pour soi', coop: 'Coopération', equipes: 'Deux équipes', bluff: 'Rôles secrets', mixte: 'Un contre tous' };
  var Catalogue = {
    VERSION: '202612250009',
    CATS: {
      chaos: { id: 'chaos', n: 'Chaos', ico: '🌪️', c: '#FF8A3D', desc: 'Courses, arènes et gamelles' },
      defi: { id: 'defi', n: 'Défi', ico: '🎯', c: '#3A86FF', desc: 'Adresse, vitesse et rivalité' },
      ensemble: { id: 'ensemble', n: 'Ensemble', ico: '🤝', c: '#2EE6A8', desc: 'Coopération, bluff et fous rires' }
    },
    GAMES: GAMES,
    get: function (id) { return byId[id] || null; },
    visible: function () { return GAMES.filter(function (g) { return !g.hidden; }); },
    modeLabel: function (g, n) { return MODES[n === 2 && g.mode2 || g.mode] || MODES.solo; },
    durLabel: function (g) { return g.dur[0] === g.dur[1] ? g.dur[0] + ' min' : g.dur[0] + '–' + g.dur[1] + ' min'; },
    playersLabel: function (g) { return g.min === g.max ? g.min + ' joueurs' : g.min + '–' + g.max + ' joueurs'; },
    files: function (id) {
      var g = byId[id], out = [], seen = {};
      if (!g) return out;
      function add(kind, name) { var p = kind + '/games/' + name + '.' + kind; if (!seen[p]) { seen[p] = 1; var o = {}; o[kind] = p; out.push(o); } }
      (g.deps || []).forEach(function (d) { KITS[d].css.forEach(function (n) { add('css', n); }); KITS[d].js.forEach(function (n) { add('js', n); }); });
      g.css.forEach(function (n) { add('css', n); });
      g.js.forEach(function (n) { add('js', n); });
      return out;
    }
  };
  global.Catalogue = Catalogue;
})(typeof window !== 'undefined' ? window : globalThis);
