/* Opération Minuit — missions, textes et mots. Aucun accès au DOM. */
(function (global) {
  'use strict';
  global.MinuitData = {
    MISSIONS: {
      musee: {
        n: 'Le musée Grignon', tier: 0, c: '#F2B544', d: 'Les gardiens dorment. Presque tous.',
        brief: 'Vous êtes venus rendre un tableau volé… par erreur. Les portes se sont fermées derrière vous. À minuit, l’alarme se réveille.',
        rooms: [['code', 'Le vestiaire', 'Un digicode bloque l’entrée du musée.'], ['portraits', 'La galerie des ancêtres', 'La famille Grignon veut être rangée dans l’ordre.'], ['statues', 'La cour des statues', 'Les statues doivent regarder où il faut.'], ['gardes', 'Le grand hall', 'Attrapez la clé sans croiser les gardiens.']],
        win: 'Le tableau est rendu, à l’envers, mais rendu.', lose: 'Minuit sonne. Le gardien vous fait visiter le musée… les trois étages, jusqu’à l’aube.'
      },
      sousmarin: {
        n: 'Le sous-marin Bigorneau', tier: 1, c: '#3FD0C0', d: 'Il coule un peu, mais avec style.',
        brief: 'Le Bigorneau prend l’eau et son capitaine est parti « chercher du pain ». Cinq sas vous séparent de la surface. À minuit, plus d’air.',
        rooms: [['leviers', 'La salle des machines', 'Les pompes ne partent que si tout le monde tire ensemble.'], ['cables', 'Le tableau électrique', 'Quelqu’un a débranché. Quelqu’un d’autre a le manuel.'], ['balance', 'Le sas de lestage', 'Il faut exactement le bon poids pour remonter.'], ['musique', 'La cabine du sonar', 'Une baleine garde la porte. Elle aime la musique.'], ['coffre', 'La cabine du capitaine', 'Le bouton « surface » est dans son coffre, évidemment.']],
        win: 'Vous crevez la surface. Le capitaine vous attend, avec du pain.', lose: 'Le Bigorneau se pose au fond. Un poulpe vous propose un abonnement au journal local.'
      },
      manoir: {
        n: 'Le manoir Courgette', tier: 1, c: '#C98BFF', d: 'La comtesse n’aime pas les invités.',
        brief: 'La comtesse Courgette vous a invités à dîner. Vous étiez le dîner. Trouvez la sortie avant que la pendule sonne minuit.',
        rooms: [['chiffre', 'La bibliothèque', 'Un livre murmure un mot de passe en charabia.'], ['symboles', 'Le salon des miroirs', 'Des runes brillent dans la glace, chacun les siennes.'], ['labyrinthe', 'Les caves', 'Il fait noir. Certains ont le plan, d’autres les jambes.'], ['portraits', 'L’escalier d’honneur', 'Les fantômes veulent retrouver leur place au mur.'], ['musique', 'La chapelle', 'L’orgue ouvre la grille si on joue le bon air.']],
        win: 'La grille s’ouvre. La comtesse vous fait signe : « Revenez, il restera du dessert ! »', lose: 'La pendule sonne. La comtesse noue sa serviette. « Qui veut commencer ? »'
      },
      labo: {
        n: 'Le labo du professeur Zinzin', tier: 2, c: '#8BE04E', d: 'Ne touchez à rien. Sauf à tout.',
        brief: 'L’expérience du professeur Zinzin s’est échappée, et vous êtes enfermés avec elle. Elle est gluante et très affectueuse. Dehors avant minuit !',
        rooms: [['fioles', 'La paillasse', 'Une bonne mixture ronge la serrure. Une mauvaise ronge le sol.'], ['mosaique', 'Le mur de voyants', 'Allumez exactement le bon dessin.'], ['miroirs', 'La salle du laser', 'Faites rebondir le rayon jusqu’au verrou.'], ['cables', 'Le générateur', 'Trop de câbles, un seul manuel, zéro prise de terre.'], ['leviers', 'Le sas de décontamination', 'Tous ensemble, sinon ça mousse.']],
        win: 'Libres ! L’expérience vous suit jusqu’au bus. Elle s’appelle Gérard.', lose: 'Gérard vous a rattrapés. Il fait des câlins. De très longs câlins.'
      },
      station: {
        n: 'La station Lune-Fromage', tier: 3, c: '#FF7E5F', d: 'Dans l’espace, personne ne vous entend râler.',
        brief: 'L’ordinateur de bord a décidé que l’équipage était « facultatif ». La navette de secours part à minuit, avec ou sans vous.',
        rooms: [['symboles', 'Le sas numéro 7', 'Le clavier est en martien. Du sud.'], ['mosaique', 'Le centre de contrôle', 'Rallumez les bons panneaux solaires.'], ['gardes', 'Le pont des drones', 'Des robots nettoyeurs. Très, très consciencieux.'], ['miroirs', 'La salle des antennes', 'Un laser, des miroirs et un verrou lunaire.'], ['chiffre', 'Le cœur de l’ordinateur', 'Il n’obéit qu’au mot de passe.'], ['leviers', 'La navette', 'Décollage manuel. Très manuel.']],
        win: 'Décollage ! L’ordinateur envoie un mot gentil : « Bon débarras. »', lose: 'La navette part à l’heure. Sans vous. L’ordinateur propose une partie de dames.'
      }
    },
    // ce qu'on fait ensemble, en une ligne ; op = pour qui a les commandes, info = pour qui a des indices
    KINDS: {
      code: { n: 'Digicode', op: 'Règle tes molettes avec les indices des autres.', info: 'Lis tes indices à ceux qui ont les molettes.', go: 'Tirer la poignée' },
      symboles: { n: 'Runes', op: 'Touche les runes dans l’ordre qu’on te décrit.', info: 'Décris tes runes et leur numéro, sans les montrer.' },
      cables: { n: 'Câblage', op: 'Branche tes câbles comme dit le manuel.', info: 'Tu as une page du manuel : lis-la.', go: 'Remettre le courant' },
      labyrinthe: { n: 'Labyrinthe', op: 'Avance avec tes flèches, tu ne vois pas les murs.', info: 'Tu vois une partie des murs : guide le groupe.' },
      coffre: { n: 'Coffre à cadran', op: 'Tourne le cadran : un nombre par sens, en alternant.', info: 'Donne les nombres et le sens de départ.', go: 'Ouvrir le coffre' },
      leviers: { n: 'Leviers', op: 'Règle tes leviers, puis tenez tous en même temps.', info: 'Dis aux autres où placer leur levier.' },
      portraits: { n: 'Portraits', op: 'Glisse tes portraits à leur place.', info: 'Lis tes témoignages : un seul ordre colle à tous.', go: 'Vérifier l’ordre' },
      chiffre: { n: 'Message codé', op: 'Décris les signes, tape les lettres qu’on te donne.', info: 'Tu as un bout du code : quel signe vaut quelle lettre ?' },
      gardes: { n: 'Rondes', op: 'Un pas à la fois : la clé, puis la sortie.', info: 'Tu vois des rondes : préviens avant chaque pas.' },
      fioles: { n: 'Mixture', op: 'Verse tes fioles dans le bon ordre.', info: 'Lis ta part de la recette.', go: 'Mélanger' },
      musique: { n: 'Mélodie', op: 'Joue tes tuyaux quand c’est leur tour.', info: 'Écoute ta note, dis sa hauteur et son numéro.' },
      miroirs: { n: 'Laser', op: 'Tourne tes miroirs pour guider le rayon.', info: 'Dis d’où part le rayon et par où il doit passer.', go: 'Allumer le laser' },
      statues: { n: 'Statues', op: 'Oriente tes statues : la vue est du dessus.', info: 'Ta caméra montre la bonne pose. De quel mur filme-t-elle ?', go: 'Vérifier les poses' },
      balance: { n: 'Balance', op: 'Pose les bons objets pour le poids exact.', info: 'Annonce les poids que tu connais.', go: 'Peser' },
      mosaique: { n: 'Voyants', op: 'Allume les bonnes cases de tes colonnes.', info: 'Tes nombres comptent les cases allumées à la suite.', go: 'Valider le dessin' }
    },
    LEVELS: {
      facile: { n: 'Tranquille', d: 0, s: 125, cost: 6, hintAt: 40, hintCost: 10 },
      normal: { n: 'Normal', d: 1, s: 100, cost: 9, hintAt: 60, hintCost: 15 },
      expert: { n: 'Expert', d: 2, s: 82, cost: 12, hintAt: 60, hintCost: 20 }
    },
    WORDS: { // lettres toutes différentes : chaque signe du code sert une fois
      5: ['POULE', 'NUAGE', 'TIGRE', 'CRANE', 'SUCRE', 'PLUME', 'VOILE', 'MAGIE', 'JOUET', 'BIDON', 'LAPIN', 'CIDRE', 'RUBAN', 'GOUDA', 'MOULE'],
      6: ['PIRATE', 'FLACON', 'BOUGIE', 'DRAGON', 'JARDIN', 'VOLCAN', 'POTAGE', 'CITRON', 'SIPHON', 'COUPLE', 'CHEMIN', 'BALCON'],
      7: ['FROMAGE', 'POULAIN', 'PLANCHE', 'VAMPIRE', 'MONTAGE', 'JOURNAL', 'SURPLIE', 'TRICHEA'].slice(0, 6)
    },
    PERSOS: ['Oncle Gaston', 'Tante Odile', 'Le Baron', 'La Diva', 'Capitaine Ragoût', 'Mamie Turbo'],
    COULEURS: [['rouge', '#E8483F'], ['bleu', '#3F7FE0'], ['jaune', '#F5C52B'], ['vert', '#3FB868'], ['violet', '#9A5BD8'], ['orange', '#F28A2E']],
    OBJETS: ['l’enclume', 'le canard', 'la boule', 'le trophée', 'la théière', 'le cactus', 'le saucisson'],
    FORMES: ['rond', 'carré', 'triangle', 'étoile', 'lune', 'goutte', 'croix', 'losange'],
    MURS: ['nord', 'est', 'sud', 'ouest']
  };
})(typeof window !== 'undefined' ? window : globalThis);
