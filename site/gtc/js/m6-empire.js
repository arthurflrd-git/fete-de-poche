/* Grand Thune City — MODULE 6 « Empire » (sans DOM).
 * Campagne en 5 actes, dont les actes I à III ici et la suite dans m7-ville-vivante.js (personnages originaux, missions variées : conduite, poursuite, escorte, infiltration,
 * casses avec préparations et choix d'approche), activités annexes (courses, taxi, coursier, billets dorés),
 * garage « Ribaud Customs », personnel des propriétés, façades améliorables, décoration de la villa,
 * bourse de Port-Lagune, guerre des territoires, défense des descentes façon « tower defense », météo.
 * Tout l'état est dans st (sauvegardé) ; les entités de mission vivent dans st.rt (non sauvegardé).
 * Coop : l'état « monde » (histoire, territoires, bourse…) est partagé, l'activité en cours (st.job) est personnelle.
 */
var BetonEmpire = (function () {
  'use strict';
  var Core = BetonCore, V = BetonVille, E = BetonEco, A = BetonAction, U = BetonUsine;
  var T = 32;
  /** @param {Partie} st */
  function R(st) { return Core.rnd(st.side); }             // hasard propre au module (n'altère pas celui du reste du jeu)
  function fmt(n) { return Core.fmt(n); }
  /** @param {Partie} st */
  function emit(st, k, d) { Core.emit(st, k, d); }

  /* ================= personnages ================= */
  var CAST = {
    mama: { n: 'Mama Lagune', col: '#FF3D8B', skin: '#8D5524', hat: 'turban' },
    ribaud: { n: 'Tonton Ribaud', col: '#FF8A3D', skin: '#F1C27D', hat: 'cap' },
    zezette: { n: 'Zézette', col: '#5EF0FF', skin: '#E0AC69', hat: 'hood' },
    mollet: { n: 'Inspecteur Mollet', col: '#6CA8FF', skin: '#FFDBAC', hat: 'kepi' },
    baron: { n: 'Baron Dorval', col: '#FFD23F', skin: '#FFDBAC', hat: 'tophat' },
    toi: { n: 'Toi', col: '#3DFFA2', skin: '#E0AC69', hat: 'none' }
  };

  /* ================= campagne ================= */
  var ACTS = ['Acte I · Petit poisson', 'Acte II · Les dents de la mer', 'Acte III · Le Baron'];
  /** @type {Mission[]} */
  var STORY = [
    { id: 'a1m1', act: 0, n: 'Bienvenue à Port-Lagune', who: 'mama', at: { place: 'garageport' }, lvl: 1, req: [], reward: 900, xp: 200,
      intro: [['mama', 'Alors c\u2019est toi, le nouveau ? Port-Lagune n\u2019aime pas les touristes… mais elle adore la thune.'], ['toi', 'Ça tombe bien, moi aussi.'], ['mama', 'Un fourgon m\u2019attend devant la Supérette. Ramène-le à l\u2019Entrepôt 14 sans une rayure. Bon… presque sans.']],
      outro: [['mama', 'Pas mal. Tu conduis comme un taxi en retard. C\u2019est un compliment.']],
      steps: [{ k: 'car', car: 'van', at: { pk: 'superette' }, col: '#FF3D8B', label: 'Prends le fourgon de Mama devant la Supérette' },
        { k: 'deliver', to: { place: 'en1' }, r: 120, minHp: 0.25, label: 'Livre le fourgon à l\u2019Entrepôt 14' }] },
    { id: 'a1m2', act: 0, n: 'Recette volée', who: 'mama', at: { place: 'garageport' }, lvl: 2, req: ['a1m1'], reward: 1600, xp: 320,
      intro: [['mama', 'Une Vipère a filé avec la recette de la semaine !'], ['mama', 'Cabosse sa voiture jusqu\u2019à ce qu\u2019elle s\u2019arrête, ramasse la sacoche et sème les flics.']],
      outro: [['mama', 'Ma recette ! Tu sais quoi ? Garde 10 %. Non, 8. Allez, file.']],
      steps: [{ k: 'chase', car: 'muscle', hp: 90, time: 150, col: '#8E2DE2', label: 'Percute la Vipère ou coince-la' },
        { k: 'goto', to: 'drop', r: 46, label: 'Ramasse la sacoche' },
        { k: 'lose', stars: 1, label: 'Sème la police' }] },
    { id: 'a1m3', act: 0, n: 'Tonton Ribaud', who: 'ribaud', at: { place: 'ga1' }, lvl: 3, req: ['a1m2'], reward: 2200, xp: 420, unlock: 'customs',
      intro: [['ribaud', 'Hé gamin ! Ma dépanneuse doit rejoindre le Garage de la Rocade, mais les Requins veulent me la piquer.'], ['ribaud', 'Escorte-moi et je bichonne tes caisses à vie : peinture, moteur, nitro…']],
      outro: [['ribaud', 'Merci ! Passe au Garage clandestin du port avec une voiture : le catalogue Ribaud Customs t\u2019est ouvert.']],
      steps: [{ k: 'escort', car: 'camion', at: { pk: 'ga1' }, to: { place: 'ga2' }, gang: 2, col: '#FF8A3D', look: 'depanneuse', label: 'Escorte la dépanneuse de Tonton jusqu\u2019au Garage de la Rocade' }] },
    { id: 'a2m1', act: 1, n: 'Zézette', who: 'zezette', at: { place: 'change' }, lvl: 5, req: ['a1m3'], reward: 2600, xp: 520, unlock: 'heist_diamant',
      intro: [['zezette', 'Moi c\u2019est Zézette. Je falsifie tout : billets, tableaux, permis de bateau…'], ['zezette', 'Les Requins gardent les plans de la Bijouterie Diamant Bleu au Hangar des Docks. Entre sans te faire voir.'], ['zezette', 'Un garde te tourne le dos ? Un petit coup sur la tête, c\u2019est permis. Il fera une sieste.']],
      outro: [['zezette', 'Les plans ! On va pouvoir préparer le casse du siècle. Enfin, de la semaine.']],
      steps: [{ k: 'goto', to: { place: 'en2', off: [0, -110] }, r: 130, label: 'Va aux abords du Hangar des Docks' },
        { k: 'stealth', at: { place: 'en2' }, guards: 4, hold: 3, label: 'Récupère les plans sans être repéré' },
        { k: 'goto', to: { place: 'change' }, r: 60, label: 'Rapporte les plans à Zézette' }] },
    { id: 'a2p1', act: 1, n: 'Prépa : le fourgon', who: 'zezette', at: { place: 'change' }, lvl: 5, req: ['a2m1'], prep: 'diamant', reward: 800, xp: 260,
      intro: [['zezette', 'Il nous faut un fourgon sans histoires. Celui garé à la Station Carbu+ fera l\u2019affaire.']],
      outro: [['zezette', 'Parfait, je le repeins en « Livraisons Bisous ». Personne ne se méfie des bisous.']],
      steps: [{ k: 'car', car: 'van', at: { pk: 'station' }, col: '#4A4E69', label: 'Vole le fourgon à la Station Carbu+' },
        { k: 'deliver', to: { place: 'garageport' }, r: 120, minHp: 0.4, time: 150, label: 'Planque-le au garage du port (vite et sans casse)' }] },
    { id: 'a2p2', act: 1, n: 'Prépa : les déguisements', who: 'zezette', at: { place: 'change' }, lvl: 5, req: ['a2m1'], prep: 'diamant', reward: 700, xp: 260,
      intro: [['zezette', 'Uniformes au Salon Tropical, moustaches à la Pizzeria. Ils ferment bientôt : cours !']],
      outro: [['zezette', 'Avec cette moustache, même ta mère ne te reconnaîtrait pas. Elle ne te reconnaissait déjà pas ?']],
      steps: [{ k: 'goto', to: { place: 'fa3' }, r: 60, time: 80, label: 'Récupère les uniformes au Salon Tropical' },
        { k: 'goto', to: { place: 'fa2' }, r: 60, time: 80, label: 'Puis les fausses moustaches à la Pizzeria' },
        { k: 'goto', to: { place: 'change' }, r: 60, time: 90, label: 'Ramène tout à Zézette' }] },
    { id: 'a2h', act: 1, n: 'Le Casse du Diamant Bleu', who: 'zezette', at: { place: 'change' }, lvl: 6, req: ['a2p1', 'a2p2'], heist: 'diamant', xp: 1200,
      intro: [['zezette', 'Le grand soir ! On fait ça en douceur… ou en fanfare ?']],
      outro: [['zezette', 'Des diamants bleus ! Enfin, du verre bleu très convaincant. Je m\u2019occupe de la revente.']],
      approaches: {
        discret: { n: 'Discrète', d: 'Déguisés en livreurs : des gardes à contourner, aucune alarme. Butin plus gros.', reward: 16000,
          steps: [{ k: 'stealth', at: { place: 'bijou' }, guards: 5, hold: 8, label: 'Vide le coffre sans te faire repérer' },
            { k: 'goto', to: { place: 'garageport' }, r: 90, time: 160, label: 'Rejoins le garage du port' }] },
        fracas: { n: 'Fracassante', d: 'Le fourgon dans la vitrine : alarme, vigiles et 3 étoiles. Plus simple, butin réduit.', reward: 11000,
          steps: [{ k: 'hold', at: { place: 'bijou' }, r: 75, t: 10, stars: 3, label: 'Remplis les sacs (reste près de la vitrine)' },
            { k: 'fight', at: { place: 'bijou' }, n: 4, gang: 'dorval', stars: 3, cp: true, label: 'Neutralise les vigiles' },
            { k: 'lose', label: 'Sème la police' }] }
      } },
    { id: 'a2m4', act: 1, n: 'La Guerre des Docks', who: 'mama', at: { place: 'garageport' }, lvl: 7, req: ['a2h'], reward: 5000, xp: 800, unlock: 'turf',
      intro: [['mama', 'Les Requins ont compris que c\u2019était toi. Ils débarquent sur nos quais.'], ['mama', 'Montre-leur qui commande. Ensuite, la ville sera à prendre, quartier par quartier.']],
      outro: [['mama', 'Le Port est à nous ! Téléphone → Empire : chaque quartier conquis te rapporte. Défends-les bien.']],
      steps: [{ k: 'goto', to: { place: 'en2' }, r: 160, label: 'Va sur les quais (Hangar des Docks)' },
        { k: 'fight', at: { place: 'en2' }, n: 4, waves: 2, gang: 'requins', label: 'Repousse les Requins' }] },
    { id: 'a3m1', act: 2, n: 'L\u2019Inspecteur Mollet', who: 'mollet', at: { place: 'police' }, lvl: 10, req: ['a2m4'], reward: 8000, xp: 1500,
      intro: [['mollet', 'Je sais tout de vos petites affaires. Mais je suis un homme… raisonnable.'], ['mollet', 'Le Baron Dorval m\u2019a doublé. Une voiture transporte son dossier compromettant. Récupérez-le et je vous oublie.']],
      outro: [['mollet', 'Excellent. Ce dossier n\u2019a jamais existé. Vous non plus, d\u2019ailleurs. Au revoir.']],
      steps: [{ k: 'chase', car: 'luxe', hp: 120, time: 160, col: '#C9A227', label: 'Percute la voiture du Baron ou coince-la' },
        { k: 'goto', to: 'drop', r: 46, label: 'Ramasse le dossier' },
        { k: 'lose', stars: 3, label: 'Sème la police (3 étoiles)' },
        { k: 'goto', to: { place: 'police' }, r: 70, label: 'Rapporte le dossier à Mollet' }] },
    { id: 'a3m2', act: 2, n: 'Business is business', who: 'baron', at: { place: 'vi1' }, lvl: 12, req: ['a3m1'], reward: 10000, xp: 1500, unlock: 'heist_baron',
      intro: [['baron', 'Ah, le petit génie du port. Vous me volez, vous me ruinez… j\u2019adore.'], ['baron', 'Prouvez-moi que vous êtes un vrai homme d\u2019affaires, et nous parlerons.']],
      outro: [['baron', 'Impressionnant. Dommage que mon coffre de la Villa des Pins soit… imprenable. Hahaha !'], ['zezette', 'Imprenable ? Tiens donc.']],
      steps: [{ k: 'have', props: 5, facade: 1, worth: 80000, label: 'Possède 5 propriétés dont une façade, et 80 000 € de fortune' },
        { k: 'goto', to: { place: 'vi1' }, r: 70, label: 'Rejoins le Baron à la Villa Azur' }] },
    { id: 'a3p1', act: 2, n: 'Prépa : le hors-bord', who: 'ribaud', at: { place: 'garageport' }, lvl: 12, req: ['a3m2'], prep: 'baron', reward: 1500, xp: 400,
      intro: [['ribaud', 'Pour filer de la colline, rien ne vaut la mer. Teste ce hors-bord jusqu\u2019au Ponton des Villas !']],
      outro: [['ribaud', 'Il flotte, il fonce, il sent le poisson. Parfait.']],
      steps: [{ k: 'car', car: 'bateau', at: { dock: 'dk_est' }, col: '#FF8A3D', label: 'Monte dans le hors-bord au Ponton du Port' },
        { k: 'deliver', to: { dock: 'dk_nord' }, r: 150, time: 170, minHp: 0.2, label: 'Contourne la ville par la mer jusqu\u2019au Ponton des Villas' }] },
    { id: 'a3p2', act: 2, n: 'Prépa : le brouilleur', who: 'zezette', at: { place: 'change' }, lvl: 12, req: ['a3m2'], prep: 'baron', reward: 1500, xp: 400,
      intro: [['zezette', 'Le Baron a des caméras partout. Un brouilleur dort à l\u2019Usine de la Pointe. Va le réveiller.']],
      outro: [['zezette', 'Avec ça, ses caméras ne filmeront plus que de la neige. Et des pigeons.']],
      steps: [{ k: 'stealth', at: { place: 'us2' }, guards: 5, hold: 4, gang: 'dorval', label: 'Vole le brouilleur à l\u2019Usine de la Pointe' },
        { k: 'goto', to: { place: 'change' }, r: 60, time: 200, label: 'Rapporte-le à Zézette' }] },
    { id: 'a3h', act: 2, n: 'Le Coffre du Baron', who: 'zezette', at: { place: 'change' }, lvl: 14, req: ['a3p1', 'a3p2'], heist: 'baron', xp: 4000,
      intro: [['zezette', 'C\u2019est le moment. Le coffre du Baron, la Villa des Pins, ce soir.'], ['baron', '(au téléphone) Imprenable, je vous dis ! IMPRENABLE !']],
      outro: [['baron', 'MON COFFRE ! Mes lingots ! Mes… photos de vacances !'], ['mama', 'Port-Lagune a un nouveau patron. Bienvenue au sommet, chéri.']],
      approaches: {
        discret: { n: 'Discrète', d: 'Brouilleur activé : gardes à éviter, fuite par la mer. Le jackpot.', reward: 70000,
          steps: [{ k: 'stealth', at: { place: 'vi2' }, guards: 6, hold: 10, gang: 'dorval', label: 'Ouvre le coffre de la Villa des Pins sans être vu' },
            { k: 'goto', to: { dock: 'dk_nord' }, r: 110, time: 130, label: 'File au Ponton des Villas' },
            { k: 'lose', label: 'Disparais' }] },
        fracas: { n: 'Fracassante', d: 'On défonce le portail : sécurité privée, 4 étoiles, chaos garanti.', reward: 50000,
          steps: [{ k: 'fight', at: { place: 'vi2' }, n: 5, waves: 2, gang: 'dorval', label: 'Neutralise la sécurité du Baron' },
            { k: 'hold', at: { place: 'vi2' }, r: 85, t: 15, stars: 4, cp: true, label: 'Perce le coffre' },
            { k: 'lose', label: 'Sème la police (4 étoiles)' }] }
      } }
  ];
  var SM = {}; STORY.forEach(function (m) { SM[m.id] = m; });
  /* Types d'étapes et métiers ajoutés par d'autres modules (m7) :
   *   ETAPES[k]  = { debut(st, a, s), pas(st, a, s, dt), texte(a, s, st) }
   *   METIERS[k] = { debut(st, act, j) → erreur ou null, pas(st, act, j, dt, ctx), texte(j, act), aPied, grace } */
  var ETAPES = {}, METIERS = {};

  /* ================= activités ================= */
  /** @type {Activite[]} */
  var ACTIVITIES = [
    { id: 'r0', k: 'course', n: 'Sprint du Centre', d: 'Course de rue autour du centre-ville.', start: { node: [2, 4] }, cps: [[2, 2], [5, 2], [5, 5], [2, 5], [2, 4]], lvl: 1 },
    { id: 'r1', k: 'course', n: 'Grand Tour', d: 'Le périphérique complet. Ça va vite, ça va loin.', start: { node: [0, 1] }, cps: [[0, 8], [8, 8], [8, 0], [0, 0], [0, 1]], lvl: 4 },
    { id: 'r2', k: 'course', n: 'Rallye des Docks', d: 'Virages serrés entre les conteneurs.', start: { node: [4, 5] }, cps: [[6, 5], [6, 7], [8, 7], [8, 4], [4, 4], [4, 5]], lvl: 3 },
    { id: 'r3', k: 'course', boat: true, n: 'Régate de la Pointe', d: 'Tour de la ville en bateau. Attention aux mouettes.', start: { dock: 'dk_est' }, lvl: 6 },
    { id: 'taxi', k: 'taxi', n: 'Taxi Lagune', d: 'Transporte des clients : argent propre, pourboires selon ta rapidité.', start: { pk: 'station' }, lvl: 1 },
    { id: 'coursier', k: 'coursier', n: 'Pizza Express', d: '5 livraisons chronométrées. Payées en argent propre.', start: { place: 'fa2' }, lvl: 1 }
  ];
  var AM = {}; ACTIVITIES.forEach(function (a) { AM[a.id] = a; });

  /* ================= garage, personnel, décoration, bourse ================= */
  var PAINTS = [
    { id: 'rose', n: 'Rose néon', col: '#FF3D8B', price: 400 }, { id: 'cyan', n: 'Cyan électrique', col: '#2EE6F5', price: 400 },
    { id: 'jaune', n: 'Jaune taxi', col: '#FFD23F', price: 400 }, { id: 'rouge', n: 'Rouge pompier', col: '#E63946', price: 400 },
    { id: 'noir', n: 'Noir mat', col: '#1E1B26', price: 600 }, { id: 'blanc', n: 'Blanc nacré', col: '#F4F1EA', price: 600 },
    { id: 'violet', n: 'Violet Vipère', col: '#8338EC', price: 500 }, { id: 'vert', n: 'Vert menthe', col: '#3DFFA2', price: 500 },
    { id: 'orange', n: 'Orange coucher de soleil', col: '#FF8A3D', price: 500 }, { id: 'bleu', n: 'Bleu lagune', col: '#3A86FF', price: 500 },
    { id: 'chrome', n: 'Chrome miroir', col: '#C9D6E3', price: 4000, lvl: 10 }, { id: 'or', n: 'Or massif (billets dorés)', col: '#E8B828', price: 2500, gold: true }
  ];
  var UPGRADES = {
    eng: { n: 'Moteur', d: '+7 % de vitesse par niveau', costs: [2500, 6000, 12000] },
    grip: { n: 'Pneus & suspensions', d: '+12 % d\u2019adhérence par niveau', costs: [2000, 5000, 9000] },
    arm: { n: 'Blindage', d: 'Encaisse beaucoup mieux les chocs', costs: [3000, 7000, 14000] },
    nitro: { n: 'Nitro', d: 'Maj (PC) ou bouton N2O : gros coup de boost', costs: [8000] },
    stripe: { n: 'Bandes de course', d: 'Plus rapide ? Non. Plus classe ? Oui.', costs: [600] }
  };
  var STAFF = {
    gerant: { n: 'Gérant', d: 'Machines +25 % plus rapides.', pay: 40, grid: true },
    guetteur: { n: 'Guetteur', d: 'La chaleur monte 40 % moins vite.', pay: 30, grid: true },
    livreur: { n: 'Livreur', d: 'Vend le contenu des coffres toutes les 20 s au meilleur prix de la ville (−8 %). Trop du même produit fait baisser son cours.', pay: 55, grid: true },
    vigile: { n: 'Vigile', d: 'Descentes 2× moins fréquentes, +1 garde gratuit en défense.', pay: 45, grid: true },
    comptable: { n: 'Comptable', d: 'Blanchiment de la façade +60 %.', pay: 60, facade: true }
  };
  var DECOR = [
    { id: 'neons', n: 'Néons roses partout', price: 4000, pr: 2 },
    { id: 'aquarium', n: 'Aquarium à requins (en plastique)', price: 12000, pr: 4 },
    { id: 'jacuzzi', n: 'Jacuzzi en forme de dollar', price: 20000, pr: 5 },
    { id: 'statue', n: 'Statue en or de toi-même', price: 45000, pr: 8 },
    { id: 'cinema', n: 'Salle de cinéma privée', price: 60000, pr: 8 },
    { id: 'helipad', n: 'Héliport sur le toit', price: 120000, pr: 12 },
    { id: 'yacht', n: 'Yacht amarré au Ponton des Villas', price: 250000, pr: 15 }
  ];
  var SYMS = [
    { s: 'DRV', n: 'Dorval Industries', p0: 120, vol: 0.03 },
    { s: 'PZB', n: 'Pizzeria Bella Néon', p0: 18, vol: 0.05 },
    { s: 'CRB', n: 'Carbu+', p0: 46, vol: 0.025 },
    { s: 'LGT', n: 'LaguneTech', p0: 85, vol: 0.06 },
    { s: 'MTP', n: 'Mouettes Transport', p0: 32, vol: 0.03 },
    { s: 'ASM', n: 'Assurances Mollet & Fils', p0: 60, vol: 0.02 }
  ];
  var NEWS = [
    { s: 'LGT', m: 1.25, t: 'LaguneTech lance une appli qui devine ce que tu vas acheter. Les investisseurs adorent.' },
    { s: 'LGT', m: 0.75, t: 'L\u2019appli LaguneTech commande 400 pizzas par erreur. Le cours dégringole.' },
    { s: 'PZB', m: 1.3, t: 'La pizza qui brille dans le noir est élue « meilleure idée de l\u2019année ».' },
    { s: 'PZB', m: 0.8, t: 'Contrôle d\u2019hygiène surprise à la Pizzeria Bella Néon. Le néon n\u2019était pas comestible.' },
    { s: 'CRB', m: 1.2, t: 'Pénurie de carburant : Carbu+ se frotte les mains.' },
    { s: 'MTP', m: 1.25, t: 'Mouettes Transport décroche le contrat des ferries. Les mouettes, moins ravies.' },
    { s: 'MTP', m: 0.8, t: 'Grève des mouettes au port. Si si.' },
    { s: 'DRV', m: 1.2, t: 'Dorval Industries rachète la moitié de la colline. L\u2019autre moitié tremble.' },
    { s: 'DRV', m: 0.85, t: 'Le Baron Dorval photographié en train de voler un parcmètre. Il dément.' },
    { s: 'ASM', m: 0.85, t: 'Vague de vols de voitures : Assurances Mollet & Fils trinque.' },
    { s: 'ASM', m: 1.15, t: 'Assurances Mollet augmente ses tarifs « par précaution ». Les actionnaires applaudissent.' }
  ];
  var GANGS = {
    parpaing: { n: 'Vigiles Parpaing', col: '#E07B2A' }, neutre: { n: 'Personne', col: '#9C8FB8' }, joueur: { n: 'Ton gang', col: '#FF3D8B' },
    requins: { n: 'Requins du Port', col: '#1F8A70' }, viperes: { n: 'Vipères', col: '#8E2DE2' }, dorval: { n: 'Sécurité Dorval', col: '#C9A227' }
  };
  var TURF_BLOCK = { centre: [4, 4], port: [6, 6], banlieue: [1, 6], villas: [1, 2], industrie: [6, 2] };
  var WEATHER = {
    clair: { n: 'Grand soleil', w: 4 }, nuageux: { n: 'Nuageux', w: 3 }, pluie: { n: 'Pluie', w: 2 }, orage: { n: 'Orage', w: 1 }, brouillard: { n: 'Brouillard', w: 1.2 }
  };

  /* ================= état ================= */
  /** @param {Partie} st */
  function init(st) {
    var r = Core.makeRng(st.seed ^ 0x2545F491), b = { p: {}, h: {}, own: {}, avg: {}, t: 0, newsT: 80, news: null };
    SYMS.forEach(function (y) { b.p[y.s] = Math.round(y.p0 * (0.85 + r() * 0.3) * 100) / 100; b.h[y.s] = [b.p[y.s]]; b.own[y.s] = 0; b.avg[y.s] = 0; });
    st.story = { done: [], active: null, flags: {}, preps: {} };
    st.side = { rng: (st.seed * 7 + 13) | 0, gold: [], best: {}, medals: {}, taxi: 0, pizzas: 0 };
    st.garage = { cars: [] };
    st.staff = {};
    st.decor = { items: [], prestige: 0 };
    st.bourse = b;
    st.turf = { d: { centre: { g: 'neutre' }, port: { g: 'requins' }, banlieue: { g: 'viperes' }, villas: { g: 'dorval' }, industrie: { g: 'requins' } }, war: null, atk: null, atkT: 420 };
    st.weather = { k: 'clair', t: 0, nx: 300 };
    st.job = null;
  }
  /** @param {Partie} st */
  function afterLoad(st) {
    if (!st.story || !st.side) init(st);
    if (st.story.active) st.story.active = null; // les entités de mission ne survivent pas au rechargement
    st.job = null;
    if (st.turf) { st.turf.war = null; if (st.turf.atk) st.turf.atk.spawned = false; }
    SYMS.forEach(function (y) { if (st.bourse.p[y.s] == null) { st.bourse.p[y.s] = y.p0; st.bourse.h[y.s] = [y.p0]; st.bourse.own[y.s] = 0; st.bourse.avg[y.s] = 0; } });
  }

  /* ================= utilitaires ================= */
  function pos(ref, a) {
    if (!ref) return null;
    if (ref === 'drop') return a && a.drop ? a.drop : null;
    if (typeof ref === 'string') ref = { place: ref };
    var c = V.city(), i, o = ref.off || [0, 0];
    if (ref.place) { if (!V.propIci(ref.place)) return null; var d = V.propDef(ref.place); // lieu d'une autre région : pas de position ici
      return { x: d.door.x + o[0], y: d.door.y + o[1] }; }
    if (ref.pk) { for (i = 0; i < c.parking.length; i++) if (c.parking[i].id === 'pk_' + ref.pk) return { x: c.parking[i].x + o[0], y: c.parking[i].y + o[1], a: c.parking[i].a }; }
    if (ref.dock) { for (i = 0; i < c.docks.length; i++) if (c.docks[i].id === ref.dock) return { x: c.docks[i].x + o[0], y: c.docks[i].y + o[1], a: c.docks[i].a }; }
    if (ref.node) return { x: V.nodeXY(ref.node[0]), y: V.nodeXY(ref.node[1]) };
    return { x: ref.x, y: ref.y };
  }
  /** @param {Partie} st */
  function anchors(st) { return V.anchors(st); }
  /* Distance au joueur le plus proche ; l'altitude compte au-delà de 40 (un saut passe) : survoler un objectif ne le valide pas. */
  function haut(q) { return Math.max(0, (q.h || 0) - V.relief(q.x, q.y) - 40); }
  /** @param {Partie} st */
  function minDist(st, x, y) { var a = anchors(st), b = 1e9; for (var i = 0; i < a.length; i++) b = Math.min(b, Math.hypot(a[i].x - x, a[i].y - y, haut(a[i]))); return b; }
  /** @param {Partie} st */
  function findCar(st, id) { var c = st.rt.cars; for (var i = 0; i < c.length; i++) if (c[i].id === id) return c[i]; return null; }
  /** @param {Partie} st */
  function findPed(st, id) { var p = st.rt.peds; for (var i = 0; i < p.length; i++) if (p[i].id === id) return p[i]; return null; }
  function alive(p) { return p && !p.dead && p.mode !== 'ko'; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function free(x, y) { var tx = Math.floor(x / T), ty = Math.floor(y / T); return !V.solidTile(tx, ty) && !V.pushOut(x, y, 8).hit; }
  /* Point libre (ni bâtiment ni eau) près de (x,y), à une distance [r0, r1] ; angle de départ a0 (ou au hasard). */
  /** @param {Partie} st @param {number} x @param {number} y @param {number} r0 @param {number} r1 @param {number=} a0 */
  function spotNear(st, x, y, r0, r1, a0) {
    for (var k = 0; k < 40; k++) {
      var ang = a0 != null ? a0 + k * 0.37 : R(st) * Math.PI * 2, rr = r0 + (a0 != null ? (k % 5) / 4 : R(st)) * (r1 - r0);
      var px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr;
      if (free(px, py)) return { x: px, y: py, a: ang };
    }
    var o = V.pushOut(x, y, 8); return { x: o.x, y: o.y, a: 0 };
  }
  var DV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function renav(c) {
    var P = V.P, NB = V.NB, ni = clamp(Math.round((c.x / T - 1) / P), 0, NB), nj = clamp(Math.round((c.y / T - 1) / P), 0, NB);
    var d = ((Math.round(c.a / (Math.PI / 2)) % 4) + 4) % 4, ti = ni + DV[d][0], tj = nj + DV[d][1];
    if (V.hors(ti, tj)) { d = (d + 2) % 4; ti = ni + DV[d][0]; tj = nj + DV[d][1]; }
    c.nav = { i: clamp(ti, 0, NB), j: clamp(tj, 0, NB), d: d, next: -1 };
  }
  /** @param {Partie} st */
  function laneNear(st, x, y, dmin, dmax) {
    var NB = V.NB;
    for (var k = 0; k < 40; k++) {
      var i = V.caseVers(st, NB + 1, x, dmax), j = V.caseVers(st, NB + 1, y, dmax), d = Math.floor(R(st) * 4), ti = i + DV[d][0], tj = j + DV[d][1];
      if (V.hors(ti, tj) || V.hors(i, j)) continue;
      var a = V.lanePt(i, j, d), b = V.lanePt(ti, tj, d), f = 0.3 + R(st) * 0.4, px = a.x + (b.x - a.x) * f, py = a.y + (b.y - a.y) * f, dd = Math.hypot(px - x, py - y);
      if (dd >= dmin && dd <= dmax) return { x: px, y: py, a: Math.atan2(DV[d][1], DV[d][0]), nav: { i: ti, j: tj, d: d, next: -1 } };
    }
    return null;
  }
  /* Conduite d'une voiture pilotée par le jeu vers un point (escorte, rivaux de course). */
  /** @param {Partie} st @param {number} dt */
  function steerTo(st, c, tx, ty, vmax, dt) {
    var want = Math.atan2(ty - c.y, tx - c.x), diff = V.angDiff(want, c.a), C = V.CARS[c.type];
    var tgt = Math.min(vmax, C.v * 0.9);
    if (Math.abs(diff) > 0.7) tgt = Math.min(tgt, 70);
    var thr = c.v < tgt ? 0.8 : (c.v > tgt + 15 ? -0.7 : 0);
    var ch = c.ai || (c.ai = { stuck: 0, rev: 0 });
    var steer = clamp(diff * 2.4, -1, 1);
    if (ch.rev > 0) { ch.rev -= dt; thr = -0.8; steer = -steer; }
    else { // un poteau ou un tronc droit devant : contourner (les trajets suivent les tuiles, pas les objets)
      var fx = Math.cos(c.a), fy = Math.sin(c.a), large = C.wid * 0.55 + 4;
      for (var av = C.len * 0.5 + 8; av <= C.len * 0.5 + 56; av += 16) {
        var px = c.x + fx * av, py = c.y + fy * av, o = V.pushOut(px, py, large), m = V.pushOut(px, py, large, false, true); // avec et sans les objets
        var lat = -(o.x - m.x) * fy + (o.y - m.y) * fx;
        if (Math.hypot(o.x - m.x, o.y - m.y) > 0.5) { steer = clamp(steer + (lat < -0.5 ? -1.2 : 1.2), -1, 1); if (tgt > 90 && c.v > 90) thr = -0.4; break; }
      }
    }
    if (ch.rev <= 0 && Math.abs(c.v) < 10 && tgt > 20) { ch.stuck += dt; if (ch.stuck > 1.3) { ch.rev = 0.8; ch.stuck = 0; } } else ch.stuck = 0;
    // coincé en travers d'une ruelle (ni avant ni arrière) : pivoter face à la cible, les murs le remettent dans l'axe
    ch.coince = tgt > 20 && Math.abs(c.v) < 10 ? (ch.coince || 0) + dt : Math.max(0, (ch.coince || 0) - (Math.abs(c.v) > 40 ? dt * 3 : 0));
    if (ch.coince > 2.5) { c.a += clamp(diff, -2.5 * dt, 2.5 * dt); if (Math.abs(diff) < 0.2) ch.coince = 0; else { ch.rev = 0; thr = 0.3; } }
    V.drive(c, thr, steer, tgt === 0 && c.v < 20, dt);
    V.carWalls(st, c);
  }

  /* ================= campagne : logique ================= */
  /** @param {Partie} st */
  function storyState(st, id) {
    var m = SM[id], S = st.story; if (!m) return 'locked';
    if (S.done.indexOf(id) >= 0) return 'done';
    if (S.active && S.active.id === id) return 'active';
    for (var i = 0; i < m.req.length; i++) if (S.done.indexOf(m.req[i]) < 0) return 'locked';
    if (m.camp && S.flags.camp !== m.camp && !S.flags.fin) return 'locked'; // l'autre camp ne se joue qu'après une première fin
    if (st.level < m.lvl) return 'level';
    return 'available';
  }
  /** @param {Partie} st */
  function nextStory(st) { for (var i = 0; i < STORY.length; i++) { var s = storyState(st, STORY[i].id); if (s === 'available' || s === 'level' || s === 'active') return STORY[i]; } return null; }
  /* Missions et activités : region: '…' dans leur fiche dit où elles se jouent (rien = Port-Lagune). */
  function activites() { return ACTIVITIES.filter(V.ici); }
  /** @param {Partie} st */
  function availableStories(st) { return STORY.filter(function (m) { return V.ici(m) && storyState(st, m.id) === 'available'; }); }
  function stepsOf(m, a) { return m.approaches ? m.approaches[a.app].steps : m.steps; }
  /** @param {Partie} st @param {string} id @param {string=} app @param {any=} reprise */
  function storyStart(st, id, app, reprise) {
    var m = SM[id]; if (!m) return { ok: false, why: 'Mission inconnue' };
    if (!V.ici(m)) return { ok: false, why: 'Cette mission t\u2019attend à ' + BetonRegions.fiche(m.region || BetonRegions.DEFAUT).n };
    var s = storyState(st, id);
    if (s === 'done') return { ok: false, why: 'Déjà réussie' };
    if (s === 'locked') return { ok: false, why: 'Termine d\u2019abord les missions précédentes' };
    if (s === 'level') return { ok: false, why: 'Réputation ' + m.lvl + ' requise' };
    if (st.story.active) return { ok: false, why: 'Une mission est déjà en cours' };
    if (m.approaches && !m.approaches[app || '']) return { ok: false, why: 'Choisis une approche' };
    var a = { id: id, i: 0, t: 0, ts: 0, d: {}, ents: [], app: m.approaches ? app : null, tgt: null, prog: 0, cp: 0 };
    if (reprise > 0 && stepsOf(m, a)[reprise]) a.i = a.cp = reprise;
    st.story.active = a; st.rt.echec = null;
    st.rt.storyBK = st.stats.busted + st.stats.ko;
    emit(st, 'storyStart', { id: id, n: m.n, intro: reprise != null ? null : m.intro, who: m.who });
    startStep(st, a);
    return { ok: true };
  }
  /** @param {Partie} st */
  function cleanup(st, a) {
    a.ents.forEach(function (id) {
      var c = findCar(st, id); if (c) { c.keep = false; c.mission = false; if (c.drv === 'ally' || c.drv === 'racer' || c.drv === 'cible' || c.drv === 'boss') { c.drv = null; c.parked = true; c.fatigue = false; } }
      var p = findPed(st, id); if (p) { p.keep = false; p.mission = false; p.vise = 0; if (p.ami) { p.ami = false; if (p.mode !== 'ko') p.mode = 'return'; } if (p.guard) { p.guard = false; p.mode = p.mode === 'ko' ? 'ko' : 'flee'; p.fear = 3; } }
    });
    st.rt.gangHunt = false;
  }
  /** @param {Partie} st */
  function storyFail(st, why) {
    var a = st.story.active; if (!a) return;
    cleanup(st, a); st.story.active = null;
    st.rt.echec = { id: a.id, app: a.app, cp: a.cp || 0 }; // « Réessayer » reprend au dernier point de passage
    emit(st, 'storyFail', { id: a.id, n: SM[a.id].n, why: why || 'Mission échouée.' });
  }
  /** @param {Partie} st */
  function storyAbort(st) { storyFail(st, 'Mission abandonnée.'); st.rt.echec = null; return { ok: true }; }
  /* Relance la dernière mission ratée à son point de passage et rapproche le joueur (ellipse). */
  /** @param {Partie} st */
  function storyRetry(st) {
    var e = st.rt.echec; if (!e) return { ok: false, why: 'Rien à réessayer' };
    var r = storyStart(st, e.id, e.app, e.cp); if (!r.ok) return r;
    var a = /** @type {MissionEnCours} */ (st.story.active), s = stepsOf(SM[e.id], a)[a.i], p = s && pos(s.at || s.to, a), pp = V.playerPos(st);
    if (p && !st.rt.inside && Math.hypot(p.x - pp.x, p.y - pp.y) > 700) {
      A.clearPolice(st); if (s.stars) A.setWanted(st, s.stars);
      var o = s.at && s.at.dock || s.to && s.to.dock ? V.landNear(p.x, p.y) : s.k === 'filature' ? spotNear(st, p.x, p.y, 480, 560) : spotNear(st, p.x, p.y, 260, 380); // filature : elle attend que tu approches
      if (o) { V.teleport(st, o.x, o.y); st.player.grace = 2; }
    }
    if (/^(filature|chase|escort)$/.test(s && s.k) && !st.player.car && !st.rt.inside) { // reprise à pied d'une étape qui se joue au volant : une voiture t'attend à côté
      var g = placePres(st); if (g) V.makeCar(st, 'berline', g.x, g.y, g.a || 0, null, { pret: true, parked: true, col: '#3A86FF' });
    }
    return { ok: true };
  }
  /** @param {Partie} st */
  function storyWin(st, a) {
    var m = SM[a.id], reward = m.approaches ? m.approaches[a.app].reward : m.reward;
    cleanup(st, a); st.story.active = null;
    st.story.done.push(m.id);
    if (m.unlock) st.story.flags[m.unlock] = true;
    if (m.prep) st.story.preps[m.prep] = (st.story.preps[m.prep] || 0) + 1;
    if (reward) st.money.sale += reward;
    var butin = reward || 0, recBut = butin > 0 && st.side.butin > 0 && butin > st.side.butin; st.side.butin = Math.max(st.side.butin || 0, butin); // plus gros butin de l'histoire
    E.addXP(st, m.xp || 0);
    st.stats.missions++;
    // conséquences sur le monde
    if (m.id === 'a2m4') st.turf.d.port = { g: 'joueur' };
    if (m.id === 'a2h') bourseShock(st, 'ASM', 0.75, 'Casse au Diamant Bleu : Assurances Mollet & Fils doivent rembourser. Aïe.');
    if (m.effet) m.effet(st);
    if (m.id === 'a3h') bourseShock(st, 'DRV', 0.6, 'Le coffre du Baron vidé ! Dorval Industries s\u2019effondre en bourse.');
    emit(st, 'storyOk', { id: m.id, n: m.n, reward: reward, outro: m.outros ? m.outros[st.story.flags.camp] || m.outro : m.outro, final: !!m.fin, fin: m.fin || null, xp: m.xp || 0, t: Math.round(a.t), rec: recBut, quoi: m.unlock || null });
  }
  /** @param {Partie} st */
  function startStep(st, a) {
    var m = SM[a.id], steps = stepsOf(m, a), s = steps[a.i], rt = st.rt, p;
    a.ts = 0; a.d = {}; a.prog = 0; a.j = null; a.sub = null; a.tl = null;
    if (!s) return storyWin(st, a);
    if (s.cp) a.cp = a.i;
    if (s.calme || s.k === 'boss') { A.clearPolice(st); A.setWanted(st, 0); } // grand combat : la police attend dehors
    var pp = V.playerPos(st);
    switch (s.k) {
      case 'car': {
        p = pos(s.at, a);
        var c = V.makeCar(st, s.car, p.x, p.y, p.a || 0, null, { keep: true, mission: true, parked: true, col: s.col || '#FFD23F', look: s.look, pret: !/vole/i.test(s.label) }); // confié par le commanditaire : le prendre n'alerte personne
        a.mcar = c.id; a.ents.push(c.id); break;
      }
      case 'chase': {
        var ln = laneNear(st, pp.x, pp.y, 420, 760) || { x: pp.x + 400, y: pp.y, a: 0, nav: /** @type {any} */ (null) };
        var tc = V.makeCar(st, s.car, ln.x, ln.y, ln.a, 'npc', { keep: true, mission: true, flee: true, col: s.col || '#8E2DE2', look: s.look });
        tc.hp = tc.maxhp = s.hp || 100; tc.nav = ln.nav; tc.cruise = 200; tc.v = 120;
        if (!tc.nav) renav(tc);
        a.tcar = tc.id; a.ents.push(tc.id); break;
      }
      case 'escort': {
        p = pos(s.at, a);
        var ac = V.makeCar(st, s.car, p.x, p.y, p.a || 0, 'ally', { keep: true, mission: true, col: s.col || '#FF8A3D', look: s.look });
        ac.hp = ac.maxhp = 320;
        var to = pos(s.to, a), rtp = V.route(p.x, p.y, to.x, to.y);
        a.ally = ac.id; a.ents.push(ac.id); a.d.pts = rtp.pts.map(function (q) { return [Math.round(q.x), Math.round(q.y)]; }); a.d.k = 1; a.d.far = 0; a.d.gang = false;
        break;
      }
      case 'stealth': {
        p = pos(s.at, a); a.d.g = []; a.d.hold = 0;
        var n = s.guards || 4, gcol = GANGS[s.gang || 'requins'].col;
        for (var i = 0; i < n; i++) {
          var o = spotNear(st, p.x, p.y, 80 + (i % 2) * 50, 120 + (i % 2) * 60, i / n * Math.PI * 2 + 0.4);
          var face = Math.atan2(o.y - p.y, o.x - p.x);
          var g = V.makePed(st, 'gang', o.x, o.y, { mode: 'guard', guard: true, keep: true, mission: true, gang: s.gang || 'requins', col: gcol, hp: 40, maxhp: 40, a: face, a0: face, ph: i * 1.7, susp: 0 });
          a.d.g.push(g.id); a.ents.push(g.id);
        }
        break;
      }
      case 'hold': if (s.stars) A.setWanted(st, Math.max(st.wanted.lvl, s.stars)); a.d.p = 0; break;
      case 'lose': if (s.stars) A.setWanted(st, Math.max(st.wanted.lvl, s.stars)); break;
      case 'fight': a.d.wave = 0; a.d.g = []; spawnWave(st, a, s); break;
      default: if (ETAPES[s.k]) ETAPES[s.k].debut(st, a, s);
    }
    if (st.story.active !== a) return;
    emit(st, 'storyStep', { label: s.label, i: a.i, n: steps.length });
  }
  /** @param {Partie} st */
  function spawnWave(st, a, s) {
    var p = pos(s.at, a), n = (s.n || 4) + a.d.wave, gang = s.gang || 'requins', col = GANGS[gang].col;
    a.d.wave++; a.d.g = [];
    for (var i = 0; i < n; i++) {
      var o = spotNear(st, p.x, p.y, 200, 340);
      var g = V.makePed(st, 'gang', o.x, o.y, { mode: 'chase', hostile: true, keep: true, mission: true, gang: gang, col: col, hp: 50 + st.level, maxhp: 50 + st.level, spd: 105 });
      a.d.g.push(g.id); a.ents.push(g.id);
    }
  }
  /* Véhicule de la mission à portée : on y passe directement, même depuis sa propre voiture. */
  /** @param {Partie} st */
  function carMission(st) {
    var /** @type {any} */ a = st.story.active, s = a && a.mcar && stepsOf(SM[a.id], a)[a.i], c, p, mc, /** @type {any} */ w = st.waypoint; if (s && (s.k === 'car' || /^Remonte/.test(a.sub || ''))) c = findCar(st, a.mcar);
    else if (w) c = st.rt.cars.filter(function (q) { return q.spot && (V.CARS[q.type] || {}).vol && Math.hypot(q.x - w.x, q.y - w.y) < 60; })[0]; // l'avion annoncé par le GPS passe avant la voiture d'un passant
    mc = st.player.car && st.rt.playerCar; if (!c || c.drv || c.hp <= 0 || c === mc) return null;
    if (mc && (mc.h > 0 || Math.abs(mc.v) > 110 || (V.CARS[mc.type] || {}).boat)) return null;
    p = V.playerPos(st); return Math.hypot(c.x - p.x, c.y - p.y) < (mc || V.CARS[c.type].vol ? 100 : 62) ? c : null;
  }
  /** @param {Partie} st */
  function prendreCarMission(st) {
    var c = carMission(st); if (!c) return { ok: false, why: 'Rapproche-toi du véhicule' };
    if (st.player.car && !V.exitCar(st)) return { ok: false, why: 'Impossible de descendre ici' };
    return { ok: V.enterCar(st, c) };
  }
  /** @param {Partie} st */
  function nextStep(st, a) { a.i++; startStep(st, a); }
  /** @param {Partie} st @param {number} dt */
  function stepStory(st, dt) {
    var a = st.story.active; if (!a) return;
    var m = SM[a.id], steps = stepsOf(m, a), s = steps[a.i], rt = st.rt;
    if (!s) return storyWin(st, a);
    a.t += dt; a.ts += dt;
    if (st.stats.busted + st.stats.ko > (rt.storyBK || 0)) { rt.storyBK = st.stats.busted + st.stats.ko; return storyFail(st, 'Mission échouée : arrêté ou K.O.'); }
    if (s.time && a.ts > s.time) return storyFail(st, 'Trop lent ! Temps écoulé.');
    a.tl = s.time ? Math.max(0, s.time - a.ts) : null;
    var p, c, d, i;
    switch (s.k) {
      case 'goto':
        p = pos(s.to, a); if (!p) return nextStep(st, a);
        a.tgt = { x: p.x, y: p.y };
        if (minDist(st, p.x, p.y) < (s.r || 60)) nextStep(st, a);
        break;
      case 'car':
        c = findCar(st, a.mcar);
        if (!c || c.hp <= 0) return storyFail(st, 'Le véhicule est détruit.');
        a.tgt = { x: c.x, y: c.y };
        if (c.drv === 'player') nextStep(st, a);
        break;
      case 'deliver':
        c = findCar(st, a.mcar); p = pos(s.to, a);
        if (!c || c.hp <= 0) return storyFail(st, 'Le véhicule est détruit.');
        a.prog = c.hp / c.maxhp;
        if (c.drv !== 'player') { a.tgt = { x: c.x, y: c.y }; a.sub = 'Remonte dans le véhicule'; break; }
        a.sub = null; a.tgt = { x: p.x, y: p.y };
        if (Math.hypot(c.x - p.x, c.y - p.y) < (s.r || 90)) {
          if (s.minHp && c.hp / c.maxhp < s.minHp) return storyFail(st, 'Le véhicule est bien trop abîmé.');
          c.mission = false; nextStep(st, a);
        }
        break;
      case 'chase':
        c = findCar(st, a.tcar);
        if (!c) return storyFail(st, 'La cible s\u2019est volatilisée.');
        a.tgt = { x: c.x, y: c.y }; a.prog = 1 - c.hp / c.maxhp;
        if (c.hp <= 0) {
          if (!c.burnT) { c.burnT = 4; emit(st, 'carDead', { x: c.x, y: c.y }); }
          c.drv = null; c.flee = false;
          var dp = spotNear(st, c.x, c.y, 26, 60, c.a + 1.57);
          a.drop = { x: Math.round(dp.x), y: Math.round(dp.y) };
          V.makePed(st, 'civ', dp.x, dp.y, { mode: 'flee', fear: 8, col: c.col });
          return nextStep(st, a);
        }
        if (c.drv === 'npc') {
          c.stuck = c.att = 0; c.dead = false; // la règle anti-bouchon de la circulation ne doit pas effacer la cible
          d = minDist(st, c.x, c.y);
          if (d < 150 || !a.d.imm || Math.hypot(c.x - a.d.imm[0], c.y - a.d.imm[1]) > 45) a.d.imm = [Math.round(c.x), Math.round(c.y), a.ts];
          else if (a.ts - a.d.imm[2] > 2 && c.nav) { a.d.imm = null; demiTour(c); }
          if (d > 130 || !a.d.pris || Math.hypot(c.x - a.d.pris[0], c.y - a.d.pris[1]) > 40) a.d.pris = [Math.round(c.x), Math.round(c.y), a.ts];
          else if (a.ts - a.d.pris[2] > 1.2) c.hp -= c.maxhp * dt / 3; // coincée contre toi : elle abandonne en trois secondes
          c.cruise = d < 320 ? 255 : d < 700 ? 200 : d < 1100 ? 130 : 60; if (a.ts > 50) c.cruise *= Math.max(0.5, 1 - (a.ts - 50) / 120); // elle fatigue ; et elle lève le pied quand on la perd : une erreur de conduite se rattrape
          if (!c.nav) renav(c);
          a.d.far = d > 1500 ? (a.d.far || 0) + dt : 0;
          if (a.d.far > 15) return storyFail(st, 'Elle s\u2019est échappée…');
        }
        break;
      case 'escort': {
        c = findCar(st, a.ally); p = pos(s.to, a);
        if (!c || c.hp <= 0) return storyFail(st, 'Le convoi s\u2019est fait démolir !');
        a.tgt = { x: c.x, y: c.y }; a.prog = c.hp / c.maxhp;
        d = minDist(st, c.x, c.y);
        a.d.far = d > 900 ? a.d.far + dt : 0;
        if (a.d.far > 8) return storyFail(st, 'Tu as abandonné le convoi.');
        if (!a.d.gang && a.ts > 7 && s.gang) { a.d.gang = true; for (i = 0; i < s.gang; i++) { var gc = A.spawnCopCar(st, 'gang'); if (gc) { gc.mission = true; a.ents.push(gc.id); } } rt.gangHunt = true; emit(st, 'ambush', {}); }
        var pts = a.d.pts, k = a.d.k;
        while (k < pts.length - 1 && Math.hypot(pts[k][0] - c.x, pts[k][1] - c.y) < 46) k++;
        a.d.k = k;
        var vmax = d < 320 ? 165 : d < 520 ? 80 : 0;
        steerTo(st, c, pts[k][0], pts[k][1], vmax, dt);
        debloquer(st, c, a.d, pts, k, vmax, dt);
        if (Math.hypot(c.x - p.x, c.y - p.y) < 100) { c.drv = null; c.parked = true; nextStep(st, a); }
        break;
      }
      case 'stealth': {
        p = pos(s.at, a); a.tgt = { x: p.x, y: p.y };
        var anc = anchors(st), spotted = false;
        for (i = 0; i < a.d.g.length; i++) {
          var g = findPed(st, a.d.g[i]); if (!alive(g) || !g.guard) continue;
          g.a = g.a0 + Math.sin(st.t * 0.7 + g.ph) * 1.0;
          var best = 0;
          for (var j = 0; j < anc.length; j++) {
            var dx = anc[j].x - g.x, dy = anc[j].y - g.y, dd = Math.hypot(dx, dy, haut(anc[j]));
            if (dd > 175) continue;
            var df = Math.abs(V.angDiff(Math.atan2(dy, dx), g.a));
            if ((df < 0.65 || dd < 34) && V.los(g.x, g.y, anc[j].x, anc[j].y)) best = Math.max(best, dd < 70 ? 4 : 1.7);
          }
          g.susp = best ? Math.min(1, g.susp + dt * best) : Math.max(0, g.susp - dt * 0.45);
          if (g.susp >= 1) spotted = true;
        }
        if (spotted) {
          A.provoke(st, p.x, p.y, s.gang || 'requins');
          a.d.g.forEach(function (id) { var q = findPed(st, id); if (q) { q.guard = false; q.hostile = true; q.mode = 'chase'; } });
          if (st.wanted.lvl < 1) A.setWanted(st, 1);
          return storyFail(st, 'Repéré ! L\u2019alarme a sonné.');
        }
        a.d.hold = minDist(st, p.x, p.y) < 52 ? a.d.hold + dt : Math.max(0, a.d.hold - dt * 0.5);
        a.prog = a.d.hold / s.hold;
        if (a.d.hold >= s.hold) {
          a.d.g.forEach(function (id) { var q = findPed(st, id); if (q) { q.keep = false; } });
          nextStep(st, a);
        }
        break;
      }
      case 'hold':
        p = pos(s.at, a); a.tgt = { x: p.x, y: p.y };
        if (minDist(st, p.x, p.y) < (s.r || 70)) { a.d.p += dt; if (s.stars && st.wanted.lvl < s.stars) A.setWanted(st, s.stars); }
        else a.d.p = Math.max(0, a.d.p - dt * 0.5);
        a.prog = a.d.p / s.t;
        if (a.d.p >= s.t) { V.scare(st, p.x, p.y, 300); nextStep(st, a); }
        break;
      case 'fight': {
        p = pos(s.at, a); a.tgt = { x: p.x, y: p.y };
        var left = 0;
        for (i = 0; i < a.d.g.length; i++) { var vg = findPed(st, a.d.g[i]); if (!alive(vg)) continue; left++; if (!vg.hostile && minDist(st, vg.x, vg.y) < 620) { vg.hostile = true; vg.mode = 'chase'; } } // calmé par la distance (mission lancée de loin) : il se réveille à ton arrivée
        if (s.calme && st.wanted.lvl > 0) A.setWanted(st, 0);
        a.left = left; a.prog = (a.d.wave - 1 + (1 - left / Math.max(1, a.d.g.length))) / (s.waves || 1);
        if (left === 0) { if (a.d.wave < (s.waves || 1)) { spawnWave(st, a, s); emit(st, 'wave', { n: a.d.wave }); } else nextStep(st, a); }
        break;
      }
      case 'lose':
        a.tgt = null;
        if (A.stars(st) === 0 && a.ts > 0.4) nextStep(st, a);
        break;
      case 'have': {
        var np = E.countProps(st), nf = 0, w = netWorth(st);
        for (var pid in st.props) if (E.PTYPES[st.props[pid].type].facade) nf++;
        a.prog = Math.min(1, (Math.min(1, np / (s.props || 1)) + Math.min(1, nf / (s.facade || 1)) + Math.min(1, w / (s.worth || 1))) / 3);
        a.sub = np + '/' + (s.props || 0) + ' propriétés · ' + nf + '/' + (s.facade || 0) + ' façade · fortune ' + fmt(w);
        if (np >= (s.props || 0) && nf >= (s.facade || 0) && w >= (s.worth || 0)) nextStep(st, a);
        break;
      }
      default: if (ETAPES[s.k]) ETAPES[s.k].pas(st, a, s, dt);
    }
  }
  /** @param {Partie} st */
  function storyText(st) {
    var a = st.story && st.story.active; if (!a) return null;
    var m = SM[a.id], s = stepsOf(m, a)[a.i]; if (!s) return null;
    var t = a.sub && s.k === 'deliver' ? a.sub : s.label;
    if (ETAPES[s.k] && ETAPES[s.k].texte) t = ETAPES[s.k].texte(a, s, st);
    if (s.k === 'have' && a.sub) t += ' — ' + a.sub;
    if (s.k === 'stealth' || s.k === 'hold') t += ' · ' + Math.round(a.prog * 100) + ' %';
    if (/^(goto|hold|stealth)$/.test(s.k) && haut(V.ancre(st.player, st.rt)) > 20) t += ' · pose-toi ou saute';
    if (s.k === 'fight') t += ' · ' + (a.left || 0) + ' restant(s)';
    if (s.k === 'chase') t += ' · dégâts ' + Math.round(a.prog * 100) + ' %';
    if (a.tl != null) t += ' · ' + Math.ceil(a.tl) + ' s';
    return { title: m.n, text: t };
  }

  /* ================= activités (personnelles) ================= */
  function raceCps(act) {
    if (act.cps && act.cps[0] && act.cps[0].x != null) return act.cps.map(function (q) { return { x: q.x, y: q.y }; }); // points exacts, en mer par exemple
    if (act.boat) { // tour de la ville, départ d'un ponton à l'est
      var W = V.W, H = V.H, d = pos(act.start);
      return [{ x: (W + 8) * T, y: (H + 8) * T }, { x: -8 * T, y: (H + 8) * T }, { x: -8 * T, y: -8 * T }, { x: (W + 8) * T, y: -8 * T }, { x: d.x + 60, y: d.y }];
    }
    return act.cps.map(function (n) { return { x: V.nodeXY(n[0]), y: V.nodeXY(n[1]) }; });
  }
  function raceLen(act) { var s = pos(act.start), cps = raceCps(act), L = 0, px = s.x, py = s.y; cps.forEach(function (c) { L += Math.abs(c.x - px) + Math.abs(c.y - py); px = c.x; py = c.y; }); return L; }
  function medals(act) { var L = raceLen(act), k = act.boat ? 1.08 : 1; return { or: L / (300 * k), argent: L / (225 * k), bronze: L / (160 * k) }; }
  /** @param {Partie} st */
  function jobStart(st, id) {
    var act = AM[id]; if (!act) return { ok: false, why: 'Activité inconnue' };
    if (st.job) return { ok: false, why: 'Termine d\u2019abord ton activité en cours' };
    if (!V.ici(act)) return { ok: false, why: 'Cette activité t\u2019attend à ' + BetonRegions.fiche(act.region || BetonRegions.DEFAUT).n };
    if (act.k === 'radars' && !V.a('radars') || /^(anneaux|largage|tourile)$/.test(act.k) && !V.a('large')) return { ok: false, why: 'Cette activité n\u2019existe qu\u2019à ' + BetonRegions.fiche(BetonRegions.DEFAUT).n };
    if (st.level < act.lvl) return { ok: false, why: 'Réputation ' + act.lvl + ' requise' };
    var pc = st.rt.playerCar, car = st.player.car && pc, isBoat = car && V.CARS[pc.type].boat;
    var j = { k: act.k, id: id, t: 0, n: 0, earned: 0 };
    if (act.k === 'course') {
      if (!car) return { ok: false, why: act.boat ? 'Monte dans un bateau' : 'Monte dans une voiture' };
      if (V.CARS[pc.type].vol) return { ok: false, why: 'Pas en avion : ce serait trop facile' };
      if (!!act.boat !== !!isBoat) return { ok: false, why: act.boat ? 'Il faut un bateau' : 'Pas en bateau !' };
      j.i = 0; j.t = -3; j.riv = [];
      var cps = raceCps(act), a0 = Math.atan2(cps[0].y - pc.y, cps[0].x - pc.x);
      for (var r = 0; r < 2; r++) {
        var side = r ? -1 : 1, rx = pc.x - Math.cos(a0) * 60 + Math.cos(a0 + 1.57) * 26 * side, ry = pc.y - Math.sin(a0) * 60 + Math.sin(a0 + 1.57) * 26 * side;
        var o = V.pushOut(rx, ry, 12, act.boat);
        var rc = V.makeCar(st, act.boat ? 'bateau' : (r ? 'muscle' : 'sport'), o.x, o.y, a0, 'racer', { keep: true, col: r ? '#FF6B3D' : '#5EF0FF', ri: 0, rt: 0, done: 0 });
        j.riv.push(rc.id);
      }
    } else if (act.k === 'taxi') {
      if (!car || isBoat || V.CARS[pc.type].vol) return { ok: false, why: 'Monte dans une voiture' };
      newFare(st, j);
    } else if (act.k === 'coursier') {
      j.of = 5; newDrop(st, j, V.playerPos(st));
    } else if (METIERS[act.k]) {
      var err = METIERS[act.k].debut(st, act, j); if (err) return { ok: false, why: err };
    }
    st.job = j;
    emit(st, 'jobStart', { id: id, n: act.n });
    return { ok: true };
  }
  /** @param {Partie} st */
  function newFare(st, j) {
    var pp = V.playerPos(st), p = ringPoint(st, pp.x, pp.y, 380, 1000);
    var ped = V.makePed(st, 'civ', p.x, p.y, { mode: 'wait', keep: true, fare: true, col: '#FFD23F' });
    j.stage = 0; j.cli = { x: Math.round(p.x), y: Math.round(p.y) }; j.pid = ped.id; j.t = 0; j.tgt = j.cli;
  }
  /** @param {Partie} st */
  function newDrop(st, j, from) {
    var p = ringPoint(st, from.x, from.y, 450, 1250), d = Math.hypot(p.x - from.x, p.y - from.y);
    j.tgt = { x: Math.round(p.x), y: Math.round(p.y) }; j.time = Math.round(d / 135 + 14); j.t = 0;
  }
  /** @param {Partie} st */
  function ringPoint(st, x, y, dmin, dmax) {
    var /** @type {any} */ b = null, be = 1e9, e;
    for (var k = 0; k < 60; k++) {
      var bx = V.caseVers(st, V.NB, x, dmax), by = V.caseVers(st, V.NB, y, dmax);
      if (V.bassin(bx, by)) continue;
      var p = V.ringPos(bx, by, R(st) * 44 * T), d = Math.hypot(p.x - x, p.y - y);
      if (d >= dmin && d <= dmax) return p; e = d < dmin ? dmin - d : d - dmax; if (e < be) { be = e; b = p; }
    }
    return V.ici() || !b ? V.ringPos(Math.min(3, V.NB - 1), Math.min(3, V.NB - 1), 10) : b; // ailleurs : l'essai le moins loin du compte
  }
  /** @param {Partie} st */
  function jobEnd(st, ok, why) {
    var j = st.job; if (!j) return;
    if (j.riv) j.riv.forEach(function (id) { var c = findCar(st, id); if (c) { c.keep = false; c.drv = null; c.parked = true; } });
    if (j.pid) { var p = findPed(st, j.pid); if (p) { p.keep = false; p.mode = 'return'; p.ami = false; p.fare = false; } }
    if (METIERS[j.k] && METIERS[j.k].fin) METIERS[j.k].fin(st, j);
    st.job = null;
    if (st.waypoint && st.waypoint.job) st.waypoint = null;
    emit(st, ok ? 'jobOk' : 'jobFail', { id: j.id, n: AM[j.id].n, why: why || '', earned: j.earned, medal: j.medal || null, place: j.place || 0, time: j.time2 || 0, score: j.txt || '', rec: !!j.rec, vieux: j.vieux || 0 });
  }
  /* Rivaux à la portée du joueur : ils lèvent le pied quand ils sont loin devant, forcent un peu s'ils sont derrière. */
  function allure(cps, rc, j, pp) {
    function reste(i, x, y) { var L = Math.hypot(cps[i].x - x, cps[i].y - y); for (var k = i + 1; k < cps.length; k++) L += Math.hypot(cps[k].x - cps[k - 1].x, cps[k].y - cps[k - 1].y); return L; }
    var av = reste(j.i, pp.x, pp.y) - reste(Math.min(rc.ri, cps.length - 1), rc.x, rc.y); // > 0 : le rival mène
    return av > 0 ? Math.max(0.42, 1 - av / 750) : Math.min(1.08, 1 - av / 6000);
  }
  /** @param {Partie} st */
  function jobAbort(st) { jobEnd(st, st.job && st.job.earned > 0, 'Activité terminée.'); return { ok: true }; }
  /** @param {Partie} st @param {number} dt */
  function stepJob(st, dt) {
    var j = st.job; if (!j) return;
    var act = AM[j.id], pp = V.playerPos(st), pc = st.rt.playerCar, inCar = st.player.car && pc;
    j.t += dt;
    if (st.rt.inside) return;
    var met = METIERS[act.k];
    if (act.k !== 'coursier' && !(met && met.aPied)) {
      j.out = inCar ? 0 : (j.out || 0) + dt;
      if (j.out > (act.k === 'course' ? 8 : met && met.grace || 15)) return jobEnd(st, j.earned > 0, 'Tu as quitté ton véhicule.');
    }
    if (met) return met.pas(st, act, j, dt, { pp: pp, car: inCar ? pc : null });
    if (act.k === 'course') {
      var cps = raceCps(act);
      j.tgt = cps[j.i];
      // rivaux
      for (var r = 0; r < j.riv.length; r++) {
        var rc = findCar(st, j.riv[r]); if (!rc || rc.drv !== 'racer') continue;
        if (j.t < 0) { V.drive(rc, 0, 0, true, dt); continue; }
        if (rc.done) { V.drive(rc, 0, 0, true, dt); continue; }
        var cp = cps[rc.ri], nx = cps[rc.ri + 1], dcp = Math.hypot(cp.x - rc.x, cp.y - rc.y), vm = Math.min(V.CARS[rc.type].v * (r ? 0.8 : 0.86), V.CARS[(inCar || rc).type].v * (r ? 0.58 : 0.8)) * allure(cps, rc, j, pp);
        if (nx && dcp < 170) { var turn = Math.abs(V.angDiff(Math.atan2(nx.y - cp.y, nx.x - cp.x), Math.atan2(cp.y - rc.y, cp.x - rc.x))); if (turn > 0.5) vm = Math.min(vm, 120); }
        steerTo(st, rc, cp.x, cp.y, vm, dt);
        if (dcp < 80) { rc.ri++; if (rc.ri >= cps.length) { rc.done = j.t; } }
      }
      if (j.t < 0) return;
      if (Math.hypot(pp.x - j.tgt.x, pp.y - j.tgt.y) < (act.boat ? 140 : 85)) {
        j.i++; emit(st, 'raceCp', { i: j.i, n: cps.length });
        if (j.i >= cps.length) {
          var place = 1; j.riv.forEach(function (id) { var c = findCar(st, id); if (c && c.done && c.done < j.t) place++; });
          var md = medals(act), medal = j.t <= md.or ? 'or' : j.t <= md.argent ? 'argent' : j.t <= md.bronze ? 'bronze' : null;
          var pay = Math.round(({ or: 3000, argent: 1800, bronze: 900 }[medal] || 300) * (1 + st.level * 0.04) * (place === 1 ? 1.5 : 1) / 10) * 10;
          var b = st.side.best[j.id]; j.vieux = b || 0; j.rec = !!b && j.t < b; if (!b || j.t < b) st.side.best[j.id] = Math.round(j.t * 100) / 100;
          noterMedaille(st, j.id, medal);
          st.money.propre += pay; j.earned = pay; j.medal = medal; j.place = place; j.time2 = Math.round(j.t * 10) / 10;
          E.addXP(st, 120 + (medal === 'or' ? 200 : 60));
          return jobEnd(st, true, 'Course terminée');
        }
      }
    } else if (act.k === 'taxi') {
      if (j.stage === 0) {
        var ped = findPed(st, j.pid);
        if (!ped) return newFare(st, j);
        j.tgt = j.cli;
        if (inCar && Math.hypot(pc.x - j.cli.x, pc.y - j.cli.y) < 70 && Math.abs(pc.v) < 60) {
          ped.dead = true; j.pid = 0; j.stage = 1;
          var dst = ringPoint(st, pc.x, pc.y, 900, 2200), dd = Math.hypot(dst.x - pc.x, dst.y - pc.y);
          j.dst = { x: Math.round(dst.x), y: Math.round(dst.y) }; j.time = Math.round(dd / 150 + 20); j.t = 0; j.dd = dd;
          emit(st, 'jobStep', { text: 'Client à bord ! Destination dans ' + j.time + ' s' });
        }
      } else {
        j.tgt = j.dst;
        if (inCar && Math.hypot(pc.x - j.dst.x, pc.y - j.dst.y) < 75 && Math.abs(pc.v) < 70) {
          var tip = Math.max(0, j.time - j.t), fare = Math.round(60 + j.dd * 0.12 + tip * 3);
          st.money.propre += fare; j.earned += fare; j.n++; st.side.taxi++;
          E.addXP(st, 40);
          emit(st, 'jobStep', { text: 'Course n°' + j.n + ' : +' + fmt(fare) + (tip > 0 ? ' (pourboire !)' : ''), money: fare });
          newFare(st, j);
        }
      }
    } else if (act.k === 'coursier') {
      if (j.t > j.time) return jobEnd(st, j.earned > 0, 'Pizza froide ! Le client a raccroché.');
      if (Math.hypot(pp.x - j.tgt.x, pp.y - j.tgt.y, haut(V.ancre(st.player, st.rt))) < 55) {
        var pay2 = Math.round(120 + (j.time - j.t) * 6);
        j.n++; st.money.propre += pay2; j.earned += pay2; st.side.pizzas++;
        E.addXP(st, 35);
        if (j.n >= j.of) { st.money.propre += 1000; j.earned += 1000; E.addXP(st, 150); return jobEnd(st, true, 'Tournée parfaite ! Bonus 1 000 €'); }
        emit(st, 'jobStep', { text: 'Livrée ! +' + fmt(pay2) + ' · ' + (j.of - j.n) + ' restante(s)', money: pay2 });
        newDrop(st, j, j.tgt);
      }
    }
  }
  var ORDRE_MED = { or: 3, argent: 2, bronze: 1 };
  /** @param {Partie} st */
  function noterMedaille(st, id, medal) { if (medal && ORDRE_MED[medal] > (ORDRE_MED[st.side.medals[id]] || 0)) { st.side.medals[id] = medal; return true; } return false; }
  /** @param {Partie} st */
  function jobText(st) {
    var j = st.job; if (!j) return null;
    var act = AM[j.id];
    if (METIERS[act.k]) return METIERS[act.k].texte(j, act, st);
    if (act.k === 'course') return { title: act.n, text: j.t < 0 ? 'Départ dans ' + Math.ceil(-j.t) + '…' : 'Point ' + (j.i + 1) + '/' + raceCps(act).length + ' · ' + j.t.toFixed(1).replace('.', ',') + ' s' };
    if (act.k === 'taxi') return { title: act.n + ' · ' + fmt(j.earned), text: j.stage === 0 ? 'Va chercher le client (GPS)' : 'Dépose le client · ' + Math.max(0, Math.ceil(j.time - j.t)) + ' s' };
    if (act.k === 'coursier') return { title: act.n + ' · ' + j.n + '/' + j.of, text: 'Livre la pizza · ' + Math.max(0, Math.ceil(j.time - j.t)) + ' s' };
    return null;
  }

  /* ================= billets dorés ================= */
  /** @type {any[] | null} */
  var GOLD = null;
  function goldSpots() {
    if (!V.a('billets')) return [];
    if (GOLD) return GOLD;
    var r = Core.makeRng(4242), out = [], used = {};
    while (out.length < 24) {
      var bx = Math.floor(r() * V.NB), by = Math.floor(r() * V.NB), k = bx + ',' + by;
      if (V.bassin(bx, by)) continue;
      if ((used[k] || 0) >= 1 && out.length < 40) { if (r() < 0.8) continue; }
      used[k] = (used[k] || 0) + 1;
      var p = V.ringPos(bx, by, r() * 44 * T);
      out.push({ i: out.length, x: Math.round(p.x), y: Math.round(p.y), d: V.districtAt(p.x, p.y) });
    }
    GOLD = out; return out;
  }
  /** @param {Partie} st */
  function stepGold(st) {
    var g = goldSpots(), got = st.side.gold, anc = anchors(st);
    for (var i = 0; i < g.length; i++) {
      if (got.indexOf(i) >= 0) continue;
      for (var j = 0; j < anc.length; j++) if (haut(anc[j]) < 30 && Math.abs(anc[j].x - g[i].x) < 30 && Math.abs(anc[j].y - g[i].y) < 30) {
        got.push(i); st.money.sale += 500; E.addXP(st, 50);
        var all = got.length >= g.length;
        if (all) { st.money.propre += 25000; st.story.flags.gold = true; }
        emit(st, 'gold', { n: got.length, total: g.length, all: all, x: g[i].x, y: g[i].y });
        break;
      }
    }
  }

  /* ================= garage ================= */
  /** @param {Partie} st */
  function customsOpen(st) { return !!st.story.flags.customs || st.level >= 4; }
  /** @param {Partie} st */
  function curCar(st) { return st.player.car && st.rt.playerCar ? st.rt.playerCar : null; }
  /** @param {Partie} st */
  function paint(st, id) {
    var c = curCar(st), p = PAINTS.filter(function (x) { return x.id === id; })[0];
    if (!c) return { ok: false, why: 'Monte dans une voiture' };
    if (!p) return { ok: false, why: '?' };
    if (p.gold && !st.story.flags.gold) return { ok: false, why: 'Trouve les 24 billets dorés' };
    if (p.lvl && st.level < p.lvl) return { ok: false, why: 'Réputation ' + p.lvl + ' requise' };
    if (!E.spend(st, p.price, 'any')) return { ok: false, why: 'Pas assez d\u2019argent' };
    c.col = p.col; st.player.car.col = p.col; c.cm = c.cm || cmBlank(); c.cm.paint = id; st.player.car.cm = c.cm;
    emit(st, 'customs', { what: p.n });
    return { ok: true };
  }
  function cmBlank() { return { eng: 0, grip: 0, arm: 0, nitro: 0, stripe: 0 }; }
  /** @param {Partie} st */
  function upgradeCost(st, k) { var c = curCar(st), u = UPGRADES[k]; if (!c || !u) return null; var lv = (c.cm && c.cm[k]) || 0; return lv < u.costs.length ? u.costs[lv] : null; }
  /** @param {Partie} st */
  function upgradeCar(st, k) {
    var c = curCar(st); if (!c) return { ok: false, why: 'Monte dans une voiture' };
    if (V.CARS[c.type].boat && k !== 'eng' && k !== 'arm') return { ok: false, why: 'Pas pour un bateau' };
    if (V.CARS[c.type].vol) return { ok: false, why: 'Les engins volants se règlent au bazar de l’île' };
    var cost = upgradeCost(st, k); if (cost == null) return { ok: false, why: 'Niveau maximum' };
    if (!E.spend(st, cost, 'any')) return { ok: false, why: 'Pas assez d\u2019argent' };
    c.cm = c.cm || cmBlank(); c.cm[k] = (c.cm[k] || 0) + 1; st.player.car.cm = c.cm;
    if (k === 'arm') { c.maxhp = V.CARS[c.type].hp * (1 + c.cm.arm * 0.25); c.hp = c.maxhp; }
    c.hp = Math.max(c.hp, c.maxhp * 0.6);
    emit(st, 'customs', { what: UPGRADES[k].n + ' niv. ' + c.cm[k] });
    return { ok: true };
  }
  /** @param {Partie} st */
  function repairCar(st) {
    var c = curCar(st); if (!c) return { ok: false, why: 'Monte dans une voiture' };
    if (c.hp >= c.maxhp) return { ok: false, why: 'Déjà comme neuve' };
    var cost = Math.round((c.maxhp - c.hp) * 4 + 50);
    if (!E.spend(st, cost, 'any')) return { ok: false, why: 'Pas assez d\u2019argent' };
    c.hp = c.maxhp; return { ok: true, cost: cost };
  }
  /** @param {Partie} st */
  function garageStore(st) {
    var c = curCar(st); if (!c) return { ok: false, why: 'Monte dans une voiture' };
    if (V.CARS[c.type].boat || V.CARS[c.type].vol || c.type === 'police' || c.type === 'swat') return { ok: false, why: 'Ce véhicule ne rentre pas au garage' };
    if (st.garage.cars.length >= 6) return { ok: false, why: 'Garage plein (6 places)' };
    st.garage.cars.push({ type: c.type, col: c.col, cm: c.cm || cmBlank(), hp: Math.round(c.maxhp) });
    V.exitCar(st); c.dead = true;
    emit(st, 'customs', { what: 'Véhicule rangé au garage' });
    return { ok: true };
  }
  /** @param {Partie} st */
  function garageCall(st, i) {
    var g = st.garage.cars[i]; if (!g) return { ok: false, why: 'Place vide' };
    if (st.rt.inside) return { ok: false, why: 'Sors d\u2019abord' };
    var best = placePres(st), rt = st.rt;
    if (rt.personal) { var old = findCar(st, rt.personal); if (old && old.drv !== 'player') old.dead = true; }
    var c = V.makeCar(st, g.type, best.x, best.y, best.a, null, { parked: true, col: g.col, cm: JSON.parse(JSON.stringify(g.cm || cmBlank())), personal: true });
    c.maxhp = V.CARS[g.type].hp * (1 + ((g.cm && g.cm.arm) || 0) * 0.25); c.hp = c.maxhp;
    rt.personal = c.id;
    emit(st, 'customs', { what: 'Livraison : ' + V.CARS[g.type].n + ' garée à côté de toi' });
    return { ok: true, id: c.id };
  }
  /* Véhicule guidé sans progrès depuis 5 s (coincé contre un angle) : retour discret sur son itinéraire. */
  /** @param {Partie} st @param {number} dt */
  function debloquer(st, c, o, pts, k, vmax, dt) {
    var p = pts[k], d = Math.hypot(p[0] - c.x, p[1] - c.y);
    if (vmax <= 20 || o.dk !== k || d < o.dm - 25) { o.dk = k; o.dm = d; o.db = 0; return; }
    o.db += dt; if (o.db < 5) return;
    var q = pts[Math.max(0, k - 1)], sx = p[0] - q[0], sy = p[1] - q[1], l2 = sx * sx + sy * sy || 1;
    var u = clamp(((c.x - q[0]) * sx + (c.y - q[1]) * sy) / l2 + 30 / Math.sqrt(l2), 0, 1);
    c.x = q[0] + sx * u; c.y = q[1] + sy * u; if (l2 > 400) c.a = Math.atan2(sy, sx); c.v = 0; c.vs = 0; o.dm = 1e9; o.db = 0;
  }
  /* Fuyard coincé dans un bouchon : il repart en sens inverse, sur l'autre voie. */
  function demiTour(c) {
    var n = c.nav, e = (n.d + 2) % 4, i = n.i + DV[e][0], j = n.j + DV[e][1]; if (V.hors(i, j)) return;
    var q = V.lanePt(n.i, n.j, e), h = DV[e][0] !== 0; if (h) c.y = q.y; else c.x = q.x;
    c.nav = { i: i, j: j, d: e, next: -1 }; c.a = Math.atan2(DV[e][1], DV[e][0]); c.v = 90; c.vs = 0; c.evite = 0;
  }
  /* Bout de chaussée libre à côté du joueur, orienté dans le sens de la rue. */
  /** @param {Partie} st */
  function placePres(st) {
    var pp = V.playerPos(st);
    for (var k = 0; k < 60; k++) {
      var ang = k * 0.9, rr = 60 + (k % 12) * 26, x = pp.x + Math.cos(ang) * rr, y = pp.y + Math.sin(ang) * rr;
      if (V.tileAt(x, y) !== V.ROAD || V.pushOut(x, y, 14).hit) continue;
      if (st.rt.cars.some(function (c) { return Math.hypot(c.x - x, c.y - y) < 46; })) continue;
      var dansRueV = V.tileAt(x, y - 96) === V.ROAD && V.tileAt(x, y + 96) === V.ROAD;
      return { x: x, y: y, a: dansRueV ? Math.PI / 2 : 0 };
    }
    var q = V.pushOut(pp.x + 40, pp.y + 40, 14); return { x: q.x, y: q.y, a: 0 };
  }
  /** @param {Partie} st */
  function garageSell(st, i) {
    var g = st.garage.cars[i]; if (!g) return { ok: false, why: 'Place vide' };
    var v = Math.round((V.CARS[g.type].v * 6 + ((g.cm.eng || 0) + (g.cm.grip || 0) + (g.cm.arm || 0)) * 1500 + (g.cm.nitro ? 3000 : 0)) / 10) * 10;
    st.garage.cars.splice(i, 1); st.money.sale += v;
    return { ok: true, got: v };
  }

  /* ================= personnel & façades & décor ================= */
  /** @param {Partie} st @param {string} pid */
  function staffOf(st, pid) { return st.staff[pid] || {}; }
  /** @param {Partie} st @param {string} pid */
  function hire(st, pid, k) {
    var p = st.props[pid], s = STAFF[k]; if (!p || !s) return { ok: false, why: '?' };
    var t = E.PTYPES[p.type];
    if (s.grid && !t.grid) return { ok: false, why: 'Seulement dans une propriété avec usine' };
    if (s.facade && !t.facade) return { ok: false, why: 'Seulement dans une façade' };
    var o = st.staff[pid] || (st.staff[pid] = {});
    if (o[k]) return { ok: false, why: 'Déjà embauché' };
    if (!E.spend(st, s.pay * 8, 'any')) return { ok: false, why: 'Prime d\u2019embauche : ' + fmt(s.pay * 8) };
    o[k] = 1; emit(st, 'staff', { text: s.n + ' embauché', pid: pid });
    return { ok: true };
  }
  /** @param {Partie} st @param {string} pid */
  function fire(st, pid, k) { var o = st.staff[pid]; if (o && o[k]) { delete o[k]; return { ok: true }; } return { ok: false, why: '?' }; }
  /** @param {Partie} st */
  function payroll(st) { var t = 0; for (var pid in st.staff) { if (!st.props[pid]) continue; for (var k in st.staff[pid]) t += STAFF[k].pay; } return t; }
  /** @param {Partie} st @param {string} pid */
  function propMods(st, pid) { var o = st.staff && st.staff[pid] || {}; return { speed: o.gerant ? 0.25 : 0, heat: o.guetteur ? 0.4 : 0 }; }
  /** @param {Partie} st @param {string} pid */
  function facadeMul(st, pid) { var p = st.props[pid], o = st.staff && st.staff[pid] || {}; return [1, 1, 1.7, 2.6][(p && p.lv) || 1] * (o.comptable ? 1.6 : 1); }
  /** @param {Partie} st @param {string} pid */
  function raidChance(st, pid) { var o = st.staff && st.staff[pid] || {}; return o.vigile ? 0.5 : 1; }
  /** @param {Partie} st @param {string} pid */
  function facadeUpCost(st, pid) { var p = st.props[pid]; if (!p) return null; var t = E.PTYPES[p.type], lv = p.lv || 1; return t.facade && lv < 3 ? Math.round(t.price * 0.6 * lv / 10) * 10 : null; }
  /** @param {Partie} st @param {string} pid */
  function facadeUp(st, pid) {
    var cost = facadeUpCost(st, pid); if (cost == null) return { ok: false, why: 'Niveau maximum' };
    if (!E.spend(st, cost, 'propre')) return { ok: false, why: 'Il faut ' + fmt(cost) + ' d\u2019argent propre' };
    st.props[pid].lv = (st.props[pid].lv || 1) + 1;
    emit(st, 'staff', { text: 'Façade rénovée : niveau ' + st.props[pid].lv, pid: pid });
    return { ok: true };
  }
  /** @param {Partie} st */
  function hasHome(st) { for (var pid in st.props) if (E.PTYPES[st.props[pid].type].safe) return true; return false; }
  /** @param {Partie} st */
  function buyDecor(st, id) {
    var d = DECOR.filter(function (x) { return x.id === id; })[0]; if (!d) return { ok: false, why: '?' };
    if (!hasHome(st)) return { ok: false, why: 'Achète d\u2019abord une maison ou une villa' };
    if (st.decor.items.indexOf(id) >= 0) return { ok: false, why: 'Déjà installé' };
    if (!E.spend(st, d.price, 'propre')) return { ok: false, why: 'Il faut ' + fmt(d.price) + ' d\u2019argent propre' };
    st.decor.items.push(id); st.decor.prestige += d.pr;
    E.addXP(st, d.price / 80);
    emit(st, 'decor', { n: d.n });
    return { ok: true };
  }
  /** @param {Partie} st */
  function sellBonus(st, d) {
    var b = st.decor ? Math.min(0.15, st.decor.prestige * 0.0028) : 0;
    if (d && st.turf && st.turf.d[d] && st.turf.d[d].g === 'joueur') b += 0.1;
    if (st.story && st.story.flags && st.story.flags.fin === 'lagune') b += 0.05; // la ville t'aime bien
    return b;
  }
  /** @param {Partie} st @param {number} dt */
  function stepStaff(st, dt) {
    var rt = st.rt, pay = payroll(st) / 60 * dt;
    if (pay > 0) {
      rt.payAcc = (rt.payAcc || 0) + pay;
      if (rt.payAcc >= 1) {
        var amt = Math.floor(rt.payAcc);
        if (E.spend(st, amt, 'any')) rt.payAcc -= amt;
        else { // plus de quoi payer : quelqu'un démissionne
          rt.payAcc = 0;
          for (var pid in st.staff) { var ks = Object.keys(st.staff[pid]); if (ks.length) { delete st.staff[pid][ks[0]]; emit(st, 'staffQuit', { text: STAFF[ks[0]].n + ' a démissionné (salaire impayé)' }); break; } }
        }
      }
    }
    rt.livT = (rt.livT || 0) + dt;
    if (rt.livT >= 20) {
      rt.livT = 0;
      for (var p2 in st.staff) {
        if (!st.staff[p2].livreur || !st.props[p2] || !st.props[p2].grid) continue;
        var g = st.props[p2].grid, n = 0, got = 0;
        for (var i = 0; i < g.cells.length && n < 15; i++) {
          var c = g.cells[i]; if (!c || c.t !== 'stock') continue;
          for (var k in c.inb) {
            if (!U.ITEMS[k] || !U.ITEMS[k].v) continue;
            while (c.inb[k] > 0 && n < 15) {
              var bd = E.bestDistrict(st, k), pr = Math.round(bd.p * 0.92); if (!bd.d) break;
              E.peser(st, k, bd.d); c.inb[k]--; n++; got += pr;
              st.stats.sold++; st.stats.earned += pr; st.props[p2].earned = (st.props[p2].earned || 0) + pr;
            }
            if (!c.inb[k]) delete c.inb[k];
          }
        }
        if (got > 0) { st.money.sale += got; rt.saleAcc += got; E.addXP(st, got / 20); emit(st, 'staffSale', { pid: p2, n: n, amount: got }); }
      }
    }
  }

  /* ================= bourse =================
   * Un cours garde la trace de ce qui lui arrive : hasard et nouvelles ne s'effacent plus en quelques minutes. Un rappel très lent vers le prix
   * de base l'empêche seulement de s'envoler ou de tomber à rien. Acheter bas aide un peu, mais on peut perdre. Équilibre mesuré par des robots :
   * tests/gtc-economie.test.js, docs/ECONOMIE.md. agite : ampleur du hasard ; rappel : force du retour, à chaque pas de 5 s ; plafond : somme placée par entreprise. */
  var BOURSE = { agite: 0.6, rappel: 0.0008, plafond: 100000 };
  /* Ce que les nouvelles rapportent en moyenne à une entreprise, par pas de 5 s (une nouvelle toutes les 105 s) : retiré de son cours, sinon il suffirait de garder celle qui n'a que de bonnes nouvelles. */
  var /** @type {Record<string, number>} */ BIAIS = {};
  NEWS.forEach(function (n) { BIAIS[n.s] = (BIAIS[n.s] || 0) + (n.m - 1) / NEWS.length / 21; });
  /** @param {string} s */
  function biais(s) { return BIAIS[s] || 0; }
  /** @param {Partie} st */
  function bourseShock(st, s, m, text) {
    var b = st.bourse; if (!b.p[s]) return;
    b.p[s] = Math.max(1, Math.round(b.p[s] * m * 100) / 100);
    b.news = { s: s, t: text, ttl: 60, m: m };
    emit(st, 'news', { text: text, s: s, up: m > 1 });
  }
  /** @param {Partie} st @param {number} dt */
  function stepBourse(st, dt) {
    var b = st.bourse; b.t += dt; b.newsT -= dt;
    if (b.news) { b.news.ttl -= dt; if (b.news.ttl <= 0) b.news = null; }
    if (b.t >= 5) {
      b.t -= 5;
      SYMS.forEach(function (y) {
        var p = b.p[y.s], n = (R(st) + R(st) + R(st) - 1.5) * 1.15, v = y.vol * BOURSE.agite;
        p = p * Math.exp(n * v - v * v * 0.165 - Math.log(p / y.p0) * BOURSE.rappel - biais(y.s)); // 0,165 : la moitié de la variance de n, pour que le hasard seul ne rapporte rien en moyenne
        b.p[y.s] = Math.max(1, Math.round(p * 100) / 100);
        var h = b.h[y.s]; h.push(b.p[y.s]); if (h.length > 48) h.shift();
      });
    }
    if (b.newsT <= 0) {
      b.newsT = 70 + R(st) * 70;
      var nw = NEWS[Math.floor(R(st) * NEWS.length)];
      bourseShock(st, nw.s, nw.m, nw.t);
    }
  }
  /* Nombre d'actions encore achetables dans cette entreprise. Des actions déjà possédées au-delà du plafond restent au joueur. */
  /** @param {Partie} st @param {string} s */
  function maxAchat(st, s) { var b = st.bourse, p = b.p[s]; return p ? Math.max(0, Math.floor((BOURSE.plafond - b.avg[s] * b.own[s]) / p)) : 0; }
  /** @param {Partie} st */
  function trade(st, s, n) {
    var b = st.bourse, p = b.p[s]; n = Math.round(n || 0);
    if (!p || !n) return { ok: false, why: '?' };
    if (n > 0) {
      n = Math.min(n, maxAchat(st, s)); if (!n) return { ok: false, why: 'Pas plus de ' + fmt(BOURSE.plafond) + ' par entreprise' };
      var cost = Math.round(p * n * 1.01 * 100) / 100;
      if (!E.spend(st, cost, 'propre')) return { ok: false, why: 'Il faut ' + fmt(cost) + ' d\u2019argent propre' };
      b.avg[s] = (b.avg[s] * b.own[s] + p * n) / (b.own[s] + n); b.own[s] += n;
      return { ok: true, cost: cost };
    }
    n = Math.min(-n, b.own[s]); if (n <= 0) return { ok: false, why: 'Tu n\u2019as pas ces actions' };
    var got = Math.round(p * n * 0.99 * 100) / 100;
    b.own[s] -= n; if (!b.own[s]) b.avg[s] = 0; st.money.propre += got;
    return { ok: true, got: got };
  }
  /** @param {Partie} st */
  function portfolio(st) { var b = st.bourse, v = 0; SYMS.forEach(function (y) { v += b.own[y.s] * b.p[y.s]; }); return v; }

  /* ================= territoires ================= */
  function turfPoint(d) { var b = TURF_BLOCK[d], p = V.ringPos(b[0], b[1], 5.5 * T); return { x: p.x, y: p.y }; }
  /** @param {Partie} st */
  function turfOpen(st) { return !!st.story.flags.turf || st.level >= 9; }
  /** @param {Partie} st */
  function turfStart(st, d) {
    var t = st.turf; if (!t.d[d]) return { ok: false, why: '?' };
    if (!V.a('territoires')) return { ok: false, why: 'Ce quartier est dans une autre région' };
    if (!turfOpen(st)) return { ok: false, why: 'Termine « La Guerre des Docks » (ou réputation 9)' };
    if (t.d[d].g === 'joueur') return { ok: false, why: 'Ce quartier est déjà à toi' };
    if (t.war) return { ok: false, why: 'Une guerre est déjà en cours' };
    var g = t.d[d].g === 'neutre' ? (d === 'centre' ? 'viperes' : 'requins') : t.d[d].g;
    t.war = { d: d, g: g, wave: 0, waves: 3, ents: [], away: 0, pause: 2 };
    emit(st, 'turfStart', { d: d, n: V.DISTRICTS[d].n, g: GANGS[g].n });
    return { ok: true };
  }
  /** @param {Partie} st */
  function turfSpawn(st, w, n, x, y) {
    w.ents = [];
    for (var i = 0; i < n; i++) {
      var o = spotNear(st, x, y, 260, 410);
      var g = V.makePed(st, 'gang', o.x, o.y, { mode: 'chase', hostile: true, keep: true, mission: true, gang: w.g, col: GANGS[w.g].col, hp: 50 + st.level, maxhp: 50 + st.level, spd: 110 });
      w.ents.push(g.id);
    }
  }
  /** @param {Partie} st */
  function turfEnd(st, w) { w.ents.forEach(function (id) { var p = findPed(st, id); if (p) { p.keep = false; p.mission = false; } }); }
  /** @param {Partie} st @param {number} dt */
  function stepTurf(st, dt) {
    var t = st.turf, w = t.war, rt = st.rt, d, p, left, i;
    // revenus du racket
    var owned = 0; for (d in t.d) if (t.d[d].g === 'joueur') owned++;
    if (owned) st.money.sale += owned * 4 * dt;
    if (!V.a('territoires')) return; // joueur ailleurs : le racket rapporte, la guerre attend
    if (w) {
      p = turfPoint(w.d);
      if (st.stats.busted + st.stats.ko > (rt.turfBK != null ? rt.turfBK : (rt.turfBK = st.stats.busted + st.stats.ko))) { rt.turfBK = null; turfEnd(st, w); t.war = null; emit(st, 'turfFail', { n: V.DISTRICTS[w.d].n }); return; }
      w.away = minDist(st, p.x, p.y) > 700 ? w.away + dt : 0;
      if (w.away > 15) { rt.turfBK = null; turfEnd(st, w); t.war = null; emit(st, 'turfFail', { n: V.DISTRICTS[w.d].n }); return; }
      left = 0; for (i = 0; i < w.ents.length; i++) if (alive(findPed(st, w.ents[i]))) left++;
      w.left = left;
      if (left === 0) {
        w.pause -= dt;
        if (w.pause <= 0) {
          if (w.wave >= w.waves) {
            rt.turfBK = null; turfEnd(st, w); t.war = null; t.d[w.d] = { g: 'joueur' };
            st.money.sale += 3000; E.addXP(st, 600);
            emit(st, 'turfWin', { d: w.d, n: V.DISTRICTS[w.d].n });
          } else { w.wave++; w.pause = 3; turfSpawn(st, w, 3 + w.wave * 2 + Math.floor(st.level / 10), p.x, p.y); emit(st, 'wave', { n: w.wave, of: w.waves }); }
        }
      }
    }
    // contre-attaques des gangs
    if (owned && !w) {
      if (!t.atk) {
        t.atkT -= dt;
        if (t.atkT <= 0) {
          t.atkT = 360 + R(st) * 240;
          var mine = []; for (d in t.d) if (t.d[d].g === 'joueur') mine.push(d);
          var dd = mine[Math.floor(R(st) * mine.length)], gg = dd === 'banlieue' ? 'viperes' : dd === 'villas' ? 'dorval' : 'requins';
          t.atk = { d: dd, g: gg, t: 120, spawned: false, ents: [] };
          emit(st, 'turfAttack', { d: dd, n: V.DISTRICTS[dd].n, g: GANGS[gg].n });
        }
      } else {
        var k = t.atk; p = turfPoint(k.d);
        if (!k.spawned) {
          k.t -= dt;
          if (minDist(st, p.x, p.y) < 380) { k.spawned = true; turfSpawn(st, k, 5 + Math.floor(st.level / 8), p.x, p.y); }
          else if (k.t <= 0) { t.d[k.d] = { g: k.g }; t.atk = null; emit(st, 'turfLost', { n: V.DISTRICTS[k.d].n, g: GANGS[k.g].n }); }
        } else {
          left = 0; for (i = 0; i < k.ents.length; i++) if (alive(findPed(st, k.ents[i]))) left++;
          k.left = left;
          if (left === 0) { turfEnd(st, k); t.atk = null; E.addXP(st, 300); st.money.sale += 1500; emit(st, 'turfHeld', { n: V.DISTRICTS[k.d].n }); }
        }
      }
    }
  }

  /* ================= défense des descentes (tower defense) ================= */
  var TDW = 12, TDH = 7;
  var TD_PATHS = [
    [[0, 1], [4, 1], [4, 5], [8, 5], [8, 2], [11, 2]],
    [[0, 5], [3, 5], [3, 1], [7, 1], [7, 4], [11, 4]]
  ];
  var TOWERS = {
    confettis: { n: 'Canon à confettis', d: 'Tir rapide, une cible.', cost: 60, range: 2.4, dmg: 7, cd: 0.45, col: '#FF3D8B' },
    mousse: { n: 'Canon à mousse', d: 'Ralentit tout le monde autour.', cost: 90, range: 1.9, dmg: 2.2, cd: 0.25, slow: 0.5, aoe: true, col: '#5EF0FF' },
    petards: { n: 'Pétards géants', d: 'Lent mais touche un groupe.', cost: 150, range: 2.7, dmg: 24, cd: 1.6, splash: 1, col: '#FFD23F' },
    vigile: { n: 'Vigile', d: 'Costaud, à poser près de la porte. Gratuit avec tes vigiles.', cost: 120, range: 1.5, dmg: 15, cd: 0.7, col: '#3DFFA2' }
  };
  var COPS = { agent: { hp: 30, spd: 1.15, rew: 8, dmg: 1 }, chien: { hp: 18, spd: 2.1, rew: 6, dmg: 1 }, bouclier: { hp: 80, spd: 0.75, rew: 14, dmg: 1, armor: 0.4 }, swat: { hp: 170, spd: 0.65, rew: 30, dmg: 3, armor: 0.25 } };
  /** Vagues : [type d'intrus, nombre]. @type {[string, number][][]} */
  var WAVES = [
    [['agent', 6]], [['agent', 7], ['chien', 3]], [['agent', 6], ['bouclier', 4]], [['chien', 7], ['bouclier', 4]], [['agent', 6], ['bouclier', 4], ['swat', 2]]
  ];
  function tdPathCells(pi) {
    var P = TD_PATHS[pi], out = [];
    for (var i = 0; i < P.length - 1; i++) {
      var a = P[i], b = P[i + 1], dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]), x = a[0], y = a[1];
      while (x !== b[0] || y !== b[1]) { out.push(x + ',' + y); x += dx; y += dy; }
    }
    out.push(P[P.length - 1][0] + ',' + P[P.length - 1][1]);
    return out;
  }
  function tdPathLen(pi) { var P = TD_PATHS[pi], L = 0; for (var i = 1; i < P.length; i++) L += Math.abs(P[i][0] - P[i - 1][0]) + Math.abs(P[i][1] - P[i - 1][1]); return L; }
  function tdAt(pi, s) {
    var P = TD_PATHS[pi];
    for (var i = 1; i < P.length; i++) {
      var a = P[i - 1], b = P[i], L = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (s <= L) { var k = s / L; return { x: a[0] + (b[0] - a[0]) * k + 0.5, y: a[1] + (b[1] - a[1]) * k + 0.5 }; }
      s -= L;
    }
    var e = P[P.length - 1]; return { x: e[0] + 0.5, y: e[1] + 0.5 };
  }
  /** @param {Partie} st */
  function tdStart(st) {
    var r = st.raid; if (!r) return { ok: false, why: 'Aucune descente' };
    if (r.spawned) return { ok: false, why: 'Les flics sont déjà là !' };
    if (r.td) return { ok: true };
    var vig = staffOf(st, r.pid).vigile ? 1 : 0, pi = (r.pid.charCodeAt(r.pid.length - 1) + r.pid.length) % TD_PATHS.length;
    r.td = { pi: pi, wave: 0, lives: 10, cash: 220 + Math.min(300, st.level * 12), tw: [], en: [], q: [], qt: 0, nid: 1, phase: 'build', bt: 25, free: vig };
    r.t = Math.max(r.t, 60);
    emit(st, 'tdStart', { name: r.name });
    return { ok: true };
  }
  /** @param {Partie} st */
  function tdPlace(st, x, y, k) {
    var r = st.raid, td = r && r.td, tw = TOWERS[k]; if (!td || !tw) return { ok: false, why: '?' };
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= TDW || y >= TDH) return { ok: false, why: 'Hors du plan' };
    if (tdPathCells(td.pi).indexOf(x + ',' + y) >= 0) return { ok: false, why: 'C\u2019est le passage des flics' };
    for (var i = 0; i < td.tw.length; i++) if (td.tw[i][0] === x && td.tw[i][1] === y) return tdUp(st, i);
    var cost = k === 'vigile' && td.free > 0 ? 0 : tw.cost;
    if (td.cash < cost) return { ok: false, why: 'Pas assez de matos (' + cost + ')' };
    td.cash -= cost; if (k === 'vigile' && td.free > 0) td.free--;
    td.tw.push([x, y, k, 1, 0]);
    return { ok: true };
  }
  /** @param {Partie} st */
  function tdUp(st, i) {
    var td = st.raid && st.raid.td, t = td && td.tw[i]; if (!t) return { ok: false, why: '?' };
    if (t[3] >= 2) return { ok: false, why: 'Déjà amélioré' };
    var cost = Math.round(TOWERS[t[2]].cost * 0.8);
    if (td.cash < cost) return { ok: false, why: 'Amélioration : ' + cost + ' de matos' };
    td.cash -= cost; t[3] = 2; return { ok: true, up: true };
  }
  /** @param {Partie} st */
  function tdWave(st) { var td = st.raid && st.raid.td; if (!td || td.phase !== 'build') return { ok: false, why: '?' }; td.bt = 0; return { ok: true }; }
  /** @param {Partie} st @param {number} dt */
  function stepTD(st, dt) {
    var r = st.raid, td = r && r.td; if (!td) return;
    var L = tdPathLen(td.pi), i, j, e, t;
    if (td.phase === 'build') {
      td.bt -= dt;
      if (td.bt <= 0) {
        td.phase = 'wave'; td.q = [];
        WAVES[td.wave].forEach(function (g) { for (var n = 0; n < g[1]; n++) td.q.push(g[0]); });
        td.qt = 0; emit(st, 'tdWave', { n: td.wave + 1, of: WAVES.length });
      }
      return;
    }
    if (td.phase !== 'wave') return;
    // apparitions
    td.qt -= dt;
    if (td.q.length && td.qt <= 0) { var k = td.q.shift(), C = COPS[k]; td.qt = k === 'chien' ? 0.5 : 0.9; td.en.push([td.nid++, k, 0, C.hp * (1 + st.level * 0.02), 0]); }
    // déplacements
    for (i = td.en.length - 1; i >= 0; i--) {
      e = td.en[i]; var C2 = COPS[e[1]];
      e[2] += C2.spd * (e[4] > 0 ? 0.5 : 1) * dt; e[4] = Math.max(0, e[4] - dt);
      if (e[2] >= L) { td.lives -= C2.dmg; td.en.splice(i, 1); emit(st, 'tdLeak', { lives: td.lives }); }
    }
    // tours
    for (i = 0; i < td.tw.length; i++) {
      t = td.tw[i]; var W = TOWERS[t[2]], lv = t[3], cx = t[0] + 0.5, cy = t[1] + 0.5, rg = W.range * (lv > 1 ? 1.15 : 1);
      t[4] -= dt; if (t[4] > 0) continue;
      var dmg = W.dmg * (lv > 1 ? 1.6 : 1), best = null, bs = -1;
      for (j = 0; j < td.en.length; j++) { var p = tdAt(td.pi, td.en[j][2]); if (Math.hypot(p.x - cx, p.y - cy) <= rg && td.en[j][2] > bs) { bs = td.en[j][2]; best = j; } }
      if (best === null) continue;
      t[4] = W.cd;
      if (W.aoe) {
        for (j = 0; j < td.en.length; j++) { var q = tdAt(td.pi, td.en[j][2]); if (Math.hypot(q.x - cx, q.y - cy) <= rg) { td.en[j][3] -= dmg; td.en[j][4] = 0.6; } }
      } else if (W.splash) {
        var c0 = tdAt(td.pi, td.en[best][2]);
        for (j = 0; j < td.en.length; j++) { var q2 = tdAt(td.pi, td.en[j][2]); if (Math.hypot(q2.x - c0.x, q2.y - c0.y) <= W.splash) td.en[j][3] -= dmg * (1 - (COPS[td.en[j][1]].armor || 0) * 0.5); }
      } else td.en[best][3] -= dmg * (1 - (COPS[td.en[best][1]].armor || 0));
      t[5] = best != null ? td.en[best][0] : 0; // pour l'animation du tir
    }
    // découragés
    for (i = td.en.length - 1; i >= 0; i--) if (td.en[i][3] <= 0) { td.cash += COPS[td.en[i][1]].rew; td.en.splice(i, 1); }
    if (td.lives <= 0) {
      var lost = st.props[r.pid] && st.props[r.pid].grid ? U.seize(st.props[r.pid].grid) : 0;
      if (st.props[r.pid]) st.props[r.pid].heat = 10;
      st.raid = null; st.raidCd = 240;
      emit(st, 'raidLost', { name: r.name, n: lost, td: true });
      return;
    }
    if (!td.q.length && !td.en.length) {
      td.wave++;
      if (td.wave >= WAVES.length) {
        if (st.props[r.pid]) st.props[r.pid].heat = 15;
        st.raid = null; st.raidCd = 180;
        E.addXP(st, 300 + td.lives * 30);
        emit(st, 'raidWon', { name: r.name, td: true });
        return;
      }
      td.phase = 'build'; td.bt = 12; td.cash += 60;
    }
  }

  /* ================= météo ================= */
  /** @param {Partie} st */
  function weatherFx(st) {
    var k = st.weather ? st.weather.k : 'clair';
    return { grip: k === 'pluie' ? 0.84 : k === 'orage' ? 0.76 : 1, vis: k === 'brouillard' ? 0.6 : k === 'pluie' ? 0.88 : k === 'orage' ? 0.8 : 1, rain: k === 'pluie' ? 0.6 : k === 'orage' ? 1 : 0, fog: k === 'brouillard' ? 1 : 0, cloud: k === 'nuageux' ? 0.6 : k === 'clair' ? 0.15 : 1 };
  }
  /** @param {Partie} st @param {number} dt */
  function stepWeather(st, dt) {
    var w = st.weather; w.t += dt;
    if (w.t >= w.nx) {
      w.t = 0; w.nx = 240 + R(st) * 300;
      var tot = 0, k; for (k in WEATHER) tot += WEATHER[k].w;
      var x = R(st) * tot, nk = 'clair';
      for (k in WEATHER) { x -= WEATHER[k].w; if (x <= 0) { nk = k; break; } }
      if (nk !== w.k) { w.k = nk; emit(st, 'weather', { k: nk, n: WEATHER[nk].n }); }
    }
    V.setGrip(weatherFx(st).grip);
  }

  /* ================= bilan ================= */
  /** @param {Partie} st */
  function netWorth(st) {
    var v = st.money.propre + st.money.sale + portfolio(st);
    for (var pid in st.props) v += E.propValue(st, pid) * 0.7;
    st.garage.cars.forEach(function (c) { v += V.CARS[c.type].v * 6; });
    return Math.round(v);
  }
  /* Détail de la progression : [nom, fait, total, poids]. Les missions de l'autre camp ne comptent pas. */
  /** @param {Partie} st */
  function progression(st) {
    var S = st.story, camp = S.flags.camp, n = 0, tot = 0, med = 0, tu = 0;
    STORY.forEach(function (m) { if (m.camp && m.camp !== (camp || 'lagune')) return; tot++; if (S.done.indexOf(m.id) >= 0) n++; });
    ACTIVITIES.forEach(function (a) { if (a.medaille === false) return; med += ORDRE_MED[st.side.medals[a.id]] || 0; });
    var nbMed = ACTIVITIES.filter(function (a) { return a.medaille !== false; }).length * 3;
    for (var d in st.turf.d) if (st.turf.d[d].g === 'joueur') tu++;
    var L = [['Histoire', n, tot, 36], ['Médailles', med, nbMed, 16], ['Billets dorés', st.side.gold.length, 24, 10], ['Territoires', tu, 5, 10], ['Propriétés', Math.min(17, E.countProps(st)), 17, 10], ['Décoration', st.decor.items.length, DECOR.length, 4]];
    if (typeof BetonVie !== 'undefined' && st.vie) L = L.concat(BetonVie.progression(st));
    return L;
  }
  /** @param {Partie} st */
  function completion(st) { var p = 0, w = 0; progression(st).forEach(function (l) { p += Math.min(1, l[1] / (l[2] || 1)) * l[3]; w += l[3]; }); return Math.floor(p / w * 100 + 1e-6); }

  /* ================= pas ================= */
  /** @param {Partie} st @param {number} dt */
  function step(st, dt) {
    if (!st.story) init(st);
    stepWeather(st, dt);
    stepStory(st, dt);
    stepGold(st);
    stepStaff(st, dt);
    stepBourse(st, dt);
    stepTurf(st, dt);
    stepTD(st, dt);
  }
  /* Part personnelle (joueur courant) : activité, GPS de l'objectif. */
  /** @param {Partie} st @param {number} dt @param {Commandes} input */
  function stepMe(st, dt, input) {
    if (!st.story) return;
    if (st.job) stepJob(st, dt);
    var /** @type {any} */ a = st.story.active, wp = st.waypoint;
    if (st.job && st.job.tgt) { if (!wp || wp.story || wp.job) st.waypoint = { x: st.job.tgt.x, y: st.job.tgt.y, label: AM[st.job.id].n, keep: true, job: true }; }
    else if (a && a.tgt) { if (!wp || wp.story || (wp.job && !st.job)) st.waypoint = { x: a.tgt.x, y: a.tgt.y, label: SM[a.id].n, keep: true, story: true }; }
    else if (wp && ((wp.story && !a) || (wp.story && !a.tgt) || (wp.job && !st.job))) st.waypoint = null;
  }
  /** @param {Partie} st */
  function stepSlow(st, seconds) {
    if (!st.story) return;
    var pay = payroll(st) / 60 * seconds; if (pay > 0) E.spend(st, Math.min(pay, E.totalMoney(st)), 'any');
    var owned = 0; for (var d in st.turf.d) if (st.turf.d[d].g === 'joueur') owned++;
    st.money.sale += owned * 4 * seconds;
  }

  /* Actions (solo direct, coop via l'hôte) */
  /** @param {Partie} st */
  function action(st, name, a) {
    switch (name) {
      case 'storyStart': return storyStart(st, a.id, a.app);
      case 'storyAbort': return storyAbort(st);
      case 'storyRetry': return storyRetry(st);
      case 'missionCar': return prendreCarMission(st);
      case 'jobStart': return jobStart(st, a.id);
      case 'jobAbort': return jobAbort(st);
      case 'paint': return paint(st, a.id);
      case 'carUp': return upgradeCar(st, a.k);
      case 'carFix': return repairCar(st);
      case 'garageStore': return garageStore(st);
      case 'garageCall': return garageCall(st, +a.i || 0);
      case 'garageSell': return garageSell(st, +a.i || 0);
      case 'hire': return hire(st, a.pid, a.k);
      case 'fire': return fire(st, a.pid, a.k);
      case 'facadeUp': return facadeUp(st, a.pid);
      case 'decor': return buyDecor(st, a.id);
      case 'trade': return trade(st, a.s, +a.n);
      case 'turfStart': return turfStart(st, a.d);
      case 'tdStart': return tdStart(st);
      case 'tdPlace': return tdPlace(st, +a.x, +a.y, a.k);
      case 'tdWave': return tdWave(st);
    }
    return null;
  }

  return {
    CAST: CAST, ACTS: ACTS, STORY: STORY, SM: SM, ACTIVITIES: ACTIVITIES, AM: AM, PAINTS: PAINTS, UPGRADES: UPGRADES, STAFF: STAFF, DECOR: DECOR,
    SYMS: SYMS, GANGS: GANGS, WEATHER: WEATHER, TOWERS: TOWERS, COPS: COPS, WAVES: WAVES, TDW: TDW, TDH: TDH, TD_PATHS: TD_PATHS,
    init: init, afterLoad: afterLoad, step: step, stepMe: stepMe, stepSlow: stepSlow, action: action, pos: pos,
    storyState: storyState, storyStart: storyStart, storyAbort: storyAbort, storyText: storyText, nextStory: nextStory, availableStories: availableStories, activites: activites, stepsOf: stepsOf,
    jobStart: jobStart, jobAbort: jobAbort, jobText: jobText, raceCps: raceCps, medals: medals, goldSpots: goldSpots,
    customsOpen: customsOpen, paint: paint, upgradeCar: upgradeCar, upgradeCost: upgradeCost, repairCar: repairCar, garageStore: garageStore, garageCall: garageCall, garageSell: garageSell,
    hire: hire, fire: fire, payroll: payroll, staffOf: staffOf, propMods: propMods, facadeMul: facadeMul, raidChance: raidChance, facadeUp: facadeUp, facadeUpCost: facadeUpCost,
    buyDecor: buyDecor, sellBonus: sellBonus, hasHome: hasHome, trade: trade, maxAchat: maxAchat, BOURSE: BOURSE, portfolio: portfolio, bourseShock: bourseShock,
    turfStart: turfStart, turfPoint: turfPoint, turfOpen: turfOpen,
    tdStart: tdStart, tdPlace: tdPlace, tdWave: tdWave, tdPathCells: tdPathCells, tdAt: tdAt, tdPathLen: tdPathLen,
    weatherFx: weatherFx, netWorth: netWorth, completion: completion, progression: progression,
    ETAPES: ETAPES, METIERS: METIERS, storyRetry: storyRetry, storyFail: storyFail, nextStep: nextStep, carMission: carMission, jobEnd: jobEnd, noterMedaille: noterMedaille,
    outils: { spotNear: spotNear, laneNear: laneNear, renav: renav, steerTo: steerTo, findCar: findCar, findPed: findPed, alive: alive, minDist: minDist, ringPoint: ringPoint, free: free, placePres: placePres, debloquer: debloquer, clamp: clamp }
  };
})();
