/* Dessine-moi ça ! — les mots à dessiner et les croquis des robots. Aucun DOM.
 * Un mot sans étoile = niveau 1 (facile), « * » = niveau 2, « ** » = niveau 3 (corsé).
 * Les mots sont rangés par familles : les leurres d'un mot viennent d'abord de sa propre famille.
 * DessinData.WORDS  [{ i, t: texte, l: 1-3, c: catégorie, f: famille }]
 * DessinData.CATS   { id: { n, e } }
 * DessinData.SKETCH { texte du mot: [traits simples] }  (voir DessinCore.sketch pour le format)
 */
(function (global) {
  'use strict';
  var CATS = {
    animaux: { n: 'Animaux', e: '🐾' }, metiers: { n: 'Métiers', e: '🧰' }, objets: { n: 'Objets', e: '☂️' },
    expressions: { n: 'Expressions', e: '💬' }, personnages: { n: 'Personnages', e: '🧙' }, absurde: { n: 'Absurde', e: '🤪' }
  };
  var RAW = {
    animaux: {
      ferme: 'vache, cochon, mouton, poule, cheval, canard, lapin, coq, chèvre*, âne*, dinde**, oie**, taureau*',
      savane: 'lion, éléphant, girafe, zèbre, singe, crocodile*, hippopotame*, rhinocéros*, autruche*, chameau*, gorille*, guépard**, suricate**',
      mer: 'poisson, requin, baleine, crabe, tortue, étoile de mer, pieuvre*, méduse*, dauphin*, homard**, hippocampe**, phoque**, raie manta**',
      foret: 'ours, hérisson*, écureuil*, renard*, loup*, cerf*, hibou*, chauve-souris*, sanglier**, castor**, taupe**, blaireau**, pic-vert**',
      betes: 'escargot, papillon, araignée, abeille, coccinelle, ver de terre, fourmi*, chenille*, moustique*, libellule**, scorpion**, sauterelle**, mille-pattes*',
      monde: 'chat, chien, souris, serpent, pingouin*, grenouille*, panda*, kangourou*, perroquet*, koala**, flamant rose**, paon**, paresseux**, hamster**, caméléon**'
    },
    metiers: {
      bouche: 'cuisinier, boulangère*, pizzaiolo*, pâtissier**, serveuse**, boucher**, fromagère**, poissonnier**, vigneron**, marchand de glaces*',
      secours: 'pompier, policière*, médecin*, dentiste*, maître-nageur**, vétérinaire**, secouriste en montagne**, garde forestier**, opticienne**',
      chantier: 'peintre, jardinier*, bûcheron*, maçon**, plombier**, électricienne**, menuisier**, mécanicienne**, couvreur**, déménageur*',
      spectacle: 'clown, magicien, chanteuse*, danseuse*, jongleur*, photographe*, DJ*, acrobate**, chef d’orchestre**, ventriloque**, cascadeuse**',
      voyage: 'astronaute, pilote d’avion*, facteur*, plongeuse*, livreur de pizzas*, capitaine de bateau*, chauffeur de taxi**, camionneur**, conductrice de train**, guide touristique**',
      ville: 'coiffeuse*, professeur*, footballeur, boxeuse*, scientifique*, pêcheur*, fermier*, juge**, arbitre**, détective**, espion**, journaliste**, bibliothécaire**, laveur de vitres**'
    },
    objets: {
      cuisine: 'fourchette, couteau, tasse, bouteille, casserole, théière*, poêle*, frigo*, grille-pain**, louche**, cafetière**, tire-bouchon**, gant de cuisine**',
      maison: 'lit, lampe, chaise, table, télévision, escalier, canapé*, miroir*, horloge*, baignoire*, toilettes*, cheminée*, aspirateur**, ventilateur**, machine à laver**',
      habits: 'chapeau, chaussette, lunettes, parapluie, pantalon, gant, botte*, écharpe*, cravate*, culotte*, sac à dos*, ceinture**, nœud papillon**, pyjama**',
      roule: 'voiture, vélo, bateau, avion, fusée, train, camion*, tracteur*, moto*, hélicoptère*, montgolfière*, trottinette*, sous-marin**, caravane**, téléphérique**',
      nature: 'arbre, fleur, soleil, nuage, montagne, champignon, arc-en-ciel, lune, volcan*, cactus*, palmier*, cascade**, igloo*, iceberg**, île déserte*',
      loisirs: 'ballon, clé, bougie, échelle, ciseaux, guitare*, marteau*, tambour*, cerf-volant*, valise*, appareil photo*, trampoline**, trompette**, télescope**, boussole**, loupe*, tente*',
      gourmand: 'pizza, glace, banane, gâteau, pomme, carotte, sucette, cerise, hamburger*, croissant*, ananas*, fromage*, œuf au plat*, crêpe**, sushi**, pop-corn**, barbe à papa**'
    },
    expressions: {
      betes: 'avoir un chat dans la gorge*, poser un lapin*, avoir une faim de loup, un froid de canard, avoir une mémoire d’éléphant, avoir une fièvre de cheval*, avoir des fourmis dans les jambes*, donner sa langue au chat*, prendre le taureau par les cornes*, quand les poules auront des dents*, sauter du coq à l’âne**, peigner la girafe**, avoir le cafard**, marcher à pas de loup**, faire l’autruche*, avoir une araignée au plafond**, être muet comme une carpe**, avaler des couleuvres**',
      corps: 'avoir la tête dans les nuages, avoir les yeux plus gros que le ventre*, avoir le cœur sur la main, prendre ses jambes à son cou*, mettre les pieds dans le plat*, perdre la boule*, se creuser la tête*, avoir un poil dans la main**, casser les pieds**, avoir la langue bien pendue**, dormir sur ses deux oreilles**, avoir le bras long*, se mordre les doigts*, en avoir plein le dos**, ne pas avoir froid aux yeux**',
      miam: 'tomber dans les pommes, la cerise sur le gâteau, haut comme trois pommes, raconter des salades*, avoir la pêche*, couper la poire en deux*, marcher sur des œufs*, manger sur le pouce*, avoir un cœur d’artichaut*, les carottes sont cuites*, en faire tout un fromage**, mettre son grain de sel**, être dans le pétrin**, compter pour du beurre**, s’occuper de ses oignons**, pleurer comme une madeleine**',
      choses: 'être sur un petit nuage, pleuvoir des cordes, décrocher la lune, boire la tasse, être dans la lune, avoir le coup de foudre*, tourner autour du pot*, mener quelqu’un en bateau**, mettre la charrue avant les bœufs**, chercher une aiguille dans une botte de foin*, scier la branche sur laquelle on est assis**, enfoncer une porte ouverte**, brûler la chandelle par les deux bouts**, jeter l’éponge**, tirer le diable par la queue**'
    },
    personnages: {
      frissons: 'vampire, sorcière, fantôme, squelette, momie*, zombie*, épouvantail*, loup-garou*, savant fou**, monstre du placard*, homme invisible**, gargouille**',
      contes: 'princesse, roi, chevalier, dragon, licorne*, fée*, sirène*, lutin*, ogre**, géant*, troll**, génie de la lampe**, prince changé en crapaud**, marraine en baguette**',
      heros: 'pirate, robot, extraterrestre, super-héros, ninja*, cow-boy*, viking*, cyclope*, pharaon**, yéti**, centaure**, gladiateur**, samouraï**, homme des cavernes*, minotaure**, mousquetaire**',
      fetes: 'bonhomme de neige, père Noël, ange, renne volant*, diablotin*, petite souris des dents**, marchand de sable**, cupidon*, poupée vaudou**, nain de jardin*, cloche volante**, lapin de Pâques*'
    },
    absurde: {
      roule: 'un requin en trottinette, une vache en parachute, un éléphant à vélo, une poule en skateboard, un escargot de course, un mouton à moto*, un cochon en montgolfière*, un chat pilote d’avion*, un hippopotame en rollers*, une girafe en sous-marin**, un crocodile en kayak**, un paresseux en retard**',
      maison: 'une baleine dans une baignoire, un pingouin dans un frigo, un robot qui fait la sieste*, une pieuvre qui fait la vaisselle*, un ours au téléphone, un vampire chez le dentiste*, un loup qui tricote*, un poisson qui promène son chat**, un fantôme qui fait la lessive*, une momie à court de papier toilette**, un zombie à la salle de sport**, un dragon qui éteint ses bougies**',
      miam: 'une banane en pyjama, une pizza volante, une carotte amoureuse, une fraise en colère, un brocoli musclé*, une patate astronaute*, un hamburger en vacances*, un gâteau qui s’enfuit*, un œuf qui a peur de la poêle**, une glace en maillot de bain*, un cornichon détective**, un fromage qui court un marathon**',
      monde: 'un soleil avec des lunettes, une lune qui ronfle, une maison sur pattes, un cactus qui veut un câlin*, un nuage qui pleure de rire*, un volcan enrhumé*, un arbre qui se gratte*, un bonhomme de neige à la plage, une montagne chatouilleuse**, une chaise qui a mal au dos**, un parapluie qui a peur de l’eau**, un réveil qui dort encore**, une plage dans un ascenseur**',
      gens: 'une sorcière sur un aspirateur, un cow-boy sur une autruche, un chevalier en tutu*, un super-héros en pantoufles*, un pirate qui a le mal de mer*, un roi coincé dans un toboggan*, un extraterrestre qui fait ses courses*, un astronaute qui a oublié ses clés**, un magicien qui a perdu son lapin**, un ninja trop bruyant**, un chef d’orchestre de grenouilles**, un géant dans une petite voiture',
      idees: 'une bataille de polochons, un embouteillage d’escargots*, une chaussette orpheline*, un concert de casseroles*, une course de tondeuses*, la dernière part de pizza*, la queue aux toilettes*, un lundi matin**, un voyage dans le temps**, la gravité à l’envers**, une réunion trop longue**, un rêve de chat**, un cri silencieux**, le monstre sous le lit'
    }
  };
  var WORDS = [];
  Object.keys(RAW).forEach(function (c) {
    Object.keys(RAW[c]).forEach(function (f) {
      RAW[c][f].split(', ').forEach(function (w) {
        var m = /^(.*?)(\**)$/.exec(w.trim());
        WORDS.push({ i: WORDS.length, t: m[1], l: 1 + m[2].length, c: c, f: c + '/' + f });
      });
    });
  });
  // autres réponses acceptées au clavier
  var ALIAS = {
    'vélo': ['bicyclette'], 'télévision': ['télé', 'tv'], 'frigo': ['réfrigérateur'], 'voiture': ['auto'], 'canapé': ['sofa'], 'poule': ['poulet'],
    'extraterrestre': ['alien', 'martien'], 'cuisinier': ['chef', 'chef cuisinier'], 'médecin': ['docteur'], 'footballeur': ['joueur de foot'], 'facteur': ['postier'],
    'toilettes': ['wc', 'cabinet'], 'moto': ['motocyclette'], 'poêle': ['poêle à frire'], 'pingouin': ['manchot'], 'chameau': ['dromadaire'], 'pieuvre': ['poulpe'],
    'astronaute': ['cosmonaute', 'spationaute'], 'tasse': ['mug'], 'montgolfière': ['ballon'], 'horloge': ['pendule'], 'ballon': ['balle'], 'hibou': ['chouette'],
    'fée': ['fée clochette'], 'magicien': ['prestidigitateur'], 'professeur': ['prof', 'maître', 'maîtresse'], 'serveuse': ['serveur', 'garçon de café'], 'roi': ['le roi'],
    'policière': ['policier', 'police', 'gendarme'], 'glace': ['cornet de glace'], 'bateau': ['voilier'], 'igloo': ['iglou'], 'clé': ['clef'], 'gâteau': ['gâteau d’anniversaire']
  };
  /* Croquis des robots, grille 400 × 400. Chaque trait :
   *   [couleur, épaisseur, x, y, x, y, …]  ligne   ·   ['o', couleur, épaisseur, cx, cy, rx, ry]  ovale   ·   ['z', couleur, épaisseur, x0, y0, x1, y1, n]  coloriage en zigzag */
  var SKETCH = {
    'chat': [['o', 0, 1, 200, 150, 75, 65], [0, 1, 140, 110, 135, 55, 178, 90], [0, 1, 222, 90, 265, 55, 260, 110], ['o', 0, 1, 172, 140, 9, 12], ['o', 0, 1, 228, 140, 9, 12], [11, 1, 192, 165, 208, 165, 200, 176, 192, 165], [0, 0, 165, 172, 90, 160], [0, 0, 165, 180, 92, 190], [0, 0, 235, 172, 310, 160], [0, 0, 235, 180, 308, 190], ['o', 0, 1, 200, 285, 62, 75], [0, 1, 260, 320, 320, 300, 325, 230]],
    'poisson': [['o', 7, 1, 180, 200, 105, 62], [7, 1, 282, 200, 350, 140, 350, 260, 282, 200], ['o', 0, 1, 125, 185, 10, 10], [7, 1, 160, 145, 200, 100, 230, 150], [0, 1, 85, 215, 115, 220], ['o', 6, 0, 60, 130, 12, 12], ['o', 6, 0, 45, 90, 8, 8]],
    'escargot': [['o', 12, 1, 230, 190, 90, 85], ['o', 12, 1, 235, 195, 55, 50], ['o', 12, 1, 240, 200, 22, 20], [0, 1, 330, 280, 80, 280, 60, 240, 90, 200, 120, 210, 140, 260], [0, 1, 75, 205, 60, 150], [0, 1, 100, 200, 105, 145], ['o', 0, 1, 60, 143, 7, 7], ['o', 0, 1, 105, 138, 7, 7]],
    'papillon': [['o', 10, 1, 130, 140, 70, 60], ['o', 10, 1, 270, 140, 70, 60], ['o', 11, 1, 145, 250, 50, 48], ['o', 11, 1, 255, 250, 50, 48], [0, 2, 200, 110, 200, 300], [0, 1, 200, 110, 175, 60], [0, 1, 200, 110, 225, 60]],
    'serpent': [[5, 3, 60, 300, 120, 240, 180, 300, 240, 240, 300, 300, 340, 230, 300, 170, 240, 160], [0, 1, 215, 150, 190, 150, 175, 140], [0, 1, 190, 150, 175, 162], ['o', 0, 1, 240, 152, 4, 4]],
    'tortue': [[5, 1, 90, 250, 110, 170, 200, 130, 290, 170, 310, 250, 90, 250], ['o', 4, 1, 345, 215, 35, 28], ['o', 0, 1, 355, 208, 4, 4], [4, 2, 130, 252, 125, 295, 155, 295, 160, 252], [4, 2, 245, 252, 245, 295, 275, 295, 275, 252], [5, 1, 150, 160, 190, 250], [5, 1, 250, 160, 215, 250]],
    'lapin': [['o', 0, 1, 200, 210, 65, 55], ['o', 0, 1, 172, 105, 20, 60], ['o', 0, 1, 230, 105, 20, 60], ['o', 0, 1, 178, 200, 7, 9], ['o', 0, 1, 222, 200, 7, 9], [11, 1, 193, 220, 207, 220, 200, 230, 193, 220], [0, 1, 192, 238, 192, 255, 208, 255, 208, 238], ['o', 0, 1, 200, 320, 75, 58]],
    'cochon': [['o', 11, 1, 200, 200, 100, 90], ['o', 11, 1, 200, 220, 35, 25], ['o', 0, 1, 188, 220, 5, 8], ['o', 0, 1, 212, 220, 5, 8], ['o', 0, 1, 160, 170, 7, 7], ['o', 0, 1, 240, 170, 7, 7], [11, 1, 125, 140, 105, 80, 165, 115], [11, 1, 275, 140, 295, 80, 235, 115], [0, 1, 170, 265, 200, 275, 230, 265]],
    'maison': [], 'soleil': [['o', 3, 2, 200, 200, 70, 70], [3, 2, 200, 100, 200, 50], [3, 2, 200, 300, 200, 350], [3, 2, 100, 200, 50, 200], [3, 2, 300, 200, 350, 200], [3, 2, 130, 130, 95, 95], [3, 2, 270, 130, 305, 95], [3, 2, 130, 270, 95, 305], [3, 2, 270, 270, 305, 305], [0, 1, 175, 215, 200, 232, 225, 215]],
    'arbre': [[12, 3, 200, 360, 200, 230], ['o', 5, 1, 200, 150, 105, 90], ['z', 5, 3, 130, 100, 270, 200, 9], ['o', 1, 1, 160, 130, 10, 10], ['o', 1, 1, 240, 160, 10, 10], [12, 1, 200, 270, 240, 235]],
    'fleur': [['o', 11, 1, 200, 90, 28, 32], ['o', 11, 1, 255, 130, 32, 28], ['o', 11, 1, 235, 190, 28, 32], ['o', 11, 1, 165, 190, 28, 32], ['o', 11, 1, 145, 130, 32, 28], ['o', 3, 2, 200, 142, 22, 22], [5, 2, 200, 215, 200, 370], [5, 1, 200, 310, 250, 270, 260, 300, 200, 320]],
    'nuage': [[7, 1, 100, 250, 70, 220, 90, 180, 130, 180, 150, 130, 210, 120, 245, 160, 290, 150, 330, 190, 310, 240, 280, 250, 100, 250], [8, 0, 140, 275, 125, 310], [8, 0, 200, 275, 185, 310], [8, 0, 260, 275, 245, 310]],
    'montagne': [[0, 1, 30, 330, 150, 110, 230, 250, 280, 170, 375, 330, 30, 330], [7, 1, 118, 170, 140, 185, 155, 165, 182, 170], ['o', 3, 1, 320, 80, 28, 28]],
    'champignon': [[1, 1, 80, 200, 110, 110, 200, 75, 290, 110, 320, 200, 80, 200], [0, 1, 165, 202, 160, 330, 240, 330, 235, 202], ['o', 1, 1, 150, 150, 16, 14], ['o', 1, 1, 215, 125, 18, 15], ['o', 1, 1, 265, 170, 14, 12]],
    'arc-en-ciel': [[1, 3, 60, 300, 90, 180, 200, 110, 310, 180, 340, 300], [3, 3, 90, 300, 115, 200, 200, 142, 285, 200, 310, 300], [5, 3, 120, 300, 140, 220, 200, 175, 260, 220, 280, 300], [8, 3, 150, 300, 165, 240, 200, 208, 235, 240, 250, 300]],
    'voiture': [[1, 1, 50, 250, 50, 200, 115, 190, 145, 135, 255, 135, 290, 190, 350, 205, 350, 250, 50, 250], ['o', 0, 2, 120, 255, 30, 30], ['o', 0, 2, 285, 255, 30, 30], [0, 1, 200, 137, 200, 190, 125, 190], [0, 1, 200, 190, 285, 190], ['o', 3, 1, 340, 220, 7, 7]],
    'vélo': [['o', 0, 1, 110, 260, 58, 58], ['o', 0, 1, 290, 260, 58, 58], [1, 1, 110, 260, 160, 180, 255, 180, 195, 260, 110, 260], [1, 1, 160, 180, 195, 260], [1, 1, 290, 260, 245, 145, 280, 135], [0, 2, 140, 165, 180, 165], [1, 1, 160, 180, 158, 165]],
    'bateau': [[12, 2, 60, 250, 100, 320, 290, 320, 340, 250, 60, 250], [0, 1, 200, 250, 200, 60], [1, 1, 210, 70, 310, 225, 210, 225, 210, 70], [7, 1, 190, 100, 110, 225, 190, 225, 190, 100], [7, 1, 20, 345, 70, 330, 120, 350, 180, 335, 240, 350, 300, 335, 380, 350]],
    'fusée': [[0, 1, 200, 40, 250, 120, 250, 270, 150, 270, 150, 120, 200, 40], ['o', 7, 1, 200, 150, 24, 24], [1, 1, 150, 210, 100, 290, 150, 270], [1, 1, 250, 210, 300, 290, 250, 270], [2, 2, 165, 280, 180, 350, 200, 295, 220, 360, 235, 280], ['o', 3, 0, 70, 90, 6, 6], ['o', 3, 0, 330, 70, 6, 6]],
    'avion': [[0, 1, 50, 200, 90, 175, 310, 175, 350, 120, 365, 190, 330, 225, 90, 225, 50, 200], [7, 1, 170, 225, 120, 320, 165, 320, 245, 225], [7, 1, 190, 175, 170, 110, 205, 110, 250, 175], ['o', 0, 0, 120, 195, 8, 8], ['o', 0, 0, 160, 195, 8, 8], ['o', 0, 0, 200, 195, 8, 8], ['o', 0, 0, 240, 195, 8, 8]],
    'parapluie': [[10, 1, 60, 200, 90, 110, 200, 65, 310, 110, 340, 200, 60, 200], [0, 2, 200, 65, 200, 330, 180, 355, 155, 335], [10, 1, 200, 65, 150, 200], [10, 1, 200, 65, 250, 200], [7, 0, 40, 60, 30, 90], [7, 0, 110, 40, 100, 70], [7, 0, 340, 60, 330, 90]],
    'lunettes': [['o', 0, 2, 120, 200, 65, 55], ['o', 0, 2, 280, 200, 65, 55], [0, 2, 185, 190, 200, 180, 215, 190], [0, 2, 55, 190, 25, 160], [0, 2, 345, 190, 375, 160], [7, 1, 95, 185, 120, 165], [7, 1, 255, 185, 280, 165]],
    'chapeau': [[0, 2, 60, 280, 340, 280], [0, 1, 120, 280, 120, 110, 280, 110, 280, 280], [1, 3, 125, 245, 275, 245]],
    'clé': [['o', 3, 2, 120, 200, 55, 55], ['o', 3, 1, 120, 200, 20, 20], [3, 2, 175, 200, 340, 200, 340, 245], [3, 2, 300, 200, 300, 235]],
    'bougie': [[7, 1, 165, 150, 165, 330, 235, 330, 235, 150, 165, 150], [0, 1, 200, 150, 200, 120], [2, 2, 200, 120, 180, 95, 200, 50, 220, 95, 200, 120], [0, 1, 120, 332, 280, 332, 265, 355, 135, 355, 120, 332]],
    'gâteau': [[12, 1, 90, 200, 90, 310, 310, 310, 310, 200, 90, 200], [11, 2, 90, 205, 120, 235, 150, 205, 180, 235, 210, 205, 240, 235, 270, 205, 310, 230], [8, 1, 150, 200, 150, 140], [8, 1, 200, 200, 200, 140], [8, 1, 250, 200, 250, 140], ['o', 2, 1, 150, 125, 6, 11], ['o', 2, 1, 200, 125, 6, 11], ['o', 2, 1, 250, 125, 6, 11]],
    'glace': [[12, 1, 140, 200, 200, 360, 260, 200, 140, 200], ['o', 11, 1, 165, 160, 42, 40], ['o', 7, 1, 235, 160, 42, 40], ['o', 3, 1, 200, 105, 42, 40], ['o', 1, 1, 200, 55, 12, 12], [12, 0, 165, 210, 215, 315], [12, 0, 235, 210, 185, 315]],
    'pizza': [[3, 1, 200, 60, 330, 330, 70, 330, 200, 60], [12, 3, 65, 335, 335, 335], ['o', 1, 1, 200, 180, 18, 18], ['o', 1, 1, 155, 270, 18, 18], ['o', 1, 1, 245, 265, 18, 18], [5, 1, 200, 230, 215, 240], [5, 1, 190, 300, 205, 292]],
    'banane': [[3, 2, 90, 110, 100, 210, 170, 290, 290, 300, 320, 270, 230, 240, 160, 180, 130, 100, 90, 110], [12, 2, 90, 108, 100, 85, 125, 98]],
    'bonhomme de neige': [['o', 0, 1, 200, 280, 80, 75], ['o', 0, 1, 200, 160, 52, 50], [0, 2, 150, 115, 250, 115], [0, 1, 170, 115, 170, 65, 230, 65, 230, 115], ['o', 0, 1, 182, 150, 5, 5], ['o', 0, 1, 218, 150, 5, 5], [2, 1, 200, 165, 250, 172, 200, 178], ['o', 0, 1, 200, 255, 5, 5], ['o', 0, 1, 200, 290, 5, 5], [12, 1, 125, 250, 65, 200], [12, 1, 275, 250, 335, 200]],
    'fantôme': [[0, 1, 120, 330, 120, 150, 160, 85, 240, 85, 280, 150, 280, 330, 250, 300, 225, 330, 200, 300, 175, 330, 150, 300, 120, 330], ['o', 0, 2, 170, 165, 10, 16], ['o', 0, 2, 230, 165, 10, 16], ['o', 0, 1, 200, 225, 14, 20]],
    'robot': [[7, 1, 130, 80, 270, 80, 270, 180, 130, 180, 130, 80], ['o', 1, 1, 170, 125, 14, 14], ['o', 1, 1, 230, 125, 14, 14], [0, 1, 165, 158, 235, 158], [0, 1, 200, 80, 200, 45], ['o', 3, 1, 200, 38, 8, 8], [7, 1, 110, 195, 290, 195, 290, 320, 110, 320, 110, 195], [0, 2, 110, 220, 65, 280], [0, 2, 290, 220, 335, 280], [0, 2, 160, 320, 160, 370], [0, 2, 240, 320, 240, 370]],
    'araignée': [['o', 0, 2, 200, 220, 55, 48], ['o', 0, 1, 200, 160, 26, 22], [0, 1, 150, 200, 90, 160, 60, 210], [0, 1, 146, 225, 80, 225, 55, 280], [0, 1, 155, 250, 100, 300, 90, 350], [0, 1, 250, 200, 310, 160, 340, 210], [0, 1, 254, 225, 320, 225, 345, 280], [0, 1, 245, 250, 300, 300, 310, 350], [0, 0, 200, 138, 200, 10]],
    'échelle': [[12, 2, 140, 360, 160, 40], [12, 2, 260, 360, 240, 40], [12, 2, 156, 100, 244, 100], [12, 2, 152, 160, 248, 160], [12, 2, 148, 220, 252, 220], [12, 2, 144, 285, 256, 285]],
    'cerise': [['o', 1, 2, 140, 270, 48, 48], ['o', 1, 2, 260, 285, 48, 48], [5, 1, 145, 222, 220, 80, 258, 237], [5, 1, 220, 80, 290, 60, 310, 100, 220, 80]],
    'lune': [[3, 2, 240, 60, 150, 90, 110, 200, 150, 310, 250, 340, 190, 270, 180, 190, 195, 110, 240, 60], ['o', 3, 0, 310, 110, 6, 6], ['o', 3, 0, 330, 230, 6, 6]],
    'cactus': [[5, 3, 200, 350, 200, 90], [5, 3, 200, 240, 125, 240, 125, 170], [5, 3, 200, 200, 275, 200, 275, 130], [12, 1, 130, 350, 270, 350], ['o', 11, 1, 200, 75, 12, 12]],
    'crabe': [['o', 1, 2, 200, 230, 80, 50], [1, 1, 130, 200, 85, 150], [1, 1, 270, 200, 315, 150], ['o', 1, 1, 70, 130, 26, 22], ['o', 1, 1, 330, 130, 26, 22], [0, 1, 180, 182, 178, 150], [0, 1, 220, 182, 222, 150], [1, 1, 130, 260, 80, 300], [1, 1, 270, 260, 320, 300], [1, 1, 150, 272, 115, 325], [1, 1, 250, 272, 285, 325]],
    'une baleine dans une baignoire': [['o', 8, 1, 200, 175, 105, 65], ['o', 0, 1, 130, 165, 6, 6], [8, 1, 300, 160, 345, 95, 370, 130, 300, 170], [0, 2, 50, 215, 75, 330, 325, 330, 350, 215, 50, 215], [7, 1, 170, 108, 150, 55], [7, 1, 175, 108, 195, 50], [0, 2, 110, 332, 100, 365], [0, 2, 290, 332, 300, 365]],
    'un requin en trottinette': [['o', 8, 1, 180, 150, 95, 45], [8, 1, 170, 107, 195, 55, 215, 110], [8, 1, 270, 150, 325, 105, 325, 195, 270, 150], ['o', 0, 1, 120, 140, 5, 5], [0, 1, 95, 165, 110, 175, 125, 165, 140, 177, 155, 167], [1, 2, 90, 310, 300, 310], ['o', 0, 2, 100, 335, 20, 20], ['o', 0, 2, 295, 335, 20, 20], [1, 2, 95, 310, 70, 200, 45, 205], [8, 1, 170, 195, 175, 305], [8, 1, 215, 195, 220, 305]],
    'un soleil avec des lunettes': [['o', 3, 2, 200, 200, 90, 90], ['z', 3, 2, 145, 240, 255, 270, 4], [0, 3, 140, 185, 185, 185], [0, 3, 215, 185, 260, 185], [0, 1, 110, 175, 290, 175], [0, 1, 170, 240, 200, 255, 230, 240], [3, 2, 200, 85, 200, 40], [3, 2, 95, 200, 45, 200], [3, 2, 305, 200, 355, 200], [3, 2, 120, 120, 85, 85], [3, 2, 280, 120, 315, 85]],
    'une pizza volante': [[3, 1, 200, 90, 290, 270, 110, 270, 200, 90], [12, 3, 105, 275, 295, 275], ['o', 1, 1, 200, 180, 14, 14], ['o', 1, 1, 170, 240, 14, 14], ['o', 1, 1, 232, 235, 14, 14], [7, 1, 130, 210, 60, 150, 35, 200, 75, 215, 60, 240, 118, 250], [7, 1, 270, 210, 340, 150, 365, 200, 325, 215, 340, 240, 282, 250], [0, 0, 150, 320, 150, 350], [0, 0, 250, 320, 250, 350]],
    'une maison sur pattes': [[12, 1, 110, 160, 110, 270, 290, 270, 290, 160, 110, 160], [1, 1, 90, 165, 200, 65, 310, 165], [0, 1, 180, 270, 180, 210, 220, 210, 220, 270], [0, 2, 150, 272, 150, 350, 120, 355], [0, 2, 250, 272, 250, 350, 280, 355], [7, 1, 130, 185, 160, 185, 160, 215, 130, 215, 130, 185]],
    'tomber dans les pommes': [['o', 1, 1, 90, 310, 32, 30], ['o', 1, 1, 160, 325, 32, 30], ['o', 1, 1, 235, 320, 32, 30], ['o', 1, 1, 305, 310, 32, 30], [5, 1, 90, 280, 100, 260], [5, 1, 235, 290, 245, 270], ['o', 0, 1, 110, 180, 28, 28], [0, 2, 138, 190, 240, 220], [0, 1, 240, 220, 300, 190], [0, 1, 240, 220, 300, 240], [0, 1, 170, 198, 150, 250], [0, 1, 180, 200, 215, 150]],
    'avoir la tête dans les nuages': [[7, 1, 110, 130, 90, 90, 130, 60, 180, 70, 220, 45, 270, 75, 310, 90, 290, 135, 110, 130], ['o', 0, 1, 200, 120, 34, 32], [0, 2, 200, 155, 200, 270], [0, 1, 200, 190, 140, 230], [0, 1, 200, 190, 260, 230], [0, 1, 200, 270, 160, 350], [0, 1, 200, 270, 240, 350]],
    'pirate': [['o', 0, 1, 200, 190, 75, 75], [0, 2, 110, 135, 200, 60, 290, 135, 110, 135], [0, 3, 160, 175, 185, 185], [0, 1, 130, 155, 275, 190], ['o', 0, 1, 235, 180, 7, 7], [1, 1, 165, 230, 200, 245, 235, 230], ['o', 3, 1, 118, 215, 10, 12], [0, 1, 185, 90, 215, 110], [0, 1, 215, 90, 185, 110]],
    'pompier': [['o', 0, 1, 170, 130, 38, 38], [1, 3, 125, 100, 215, 100], [1, 2, 140, 95, 150, 60, 190, 60, 200, 95], [0, 2, 170, 168, 170, 270], [0, 1, 170, 200, 240, 215], [0, 1, 170, 200, 230, 230], [0, 1, 170, 270, 140, 350], [0, 1, 170, 270, 200, 350], [2, 2, 225, 225, 275, 210], [7, 1, 278, 210, 320, 190, 355, 210], [7, 1, 278, 212, 325, 215, 350, 240]],
    'clown': [['o', 0, 1, 200, 200, 80, 85], ['o', 1, 3, 200, 210, 16, 15], ['o', 2, 2, 110, 160, 34, 34], ['o', 2, 2, 290, 160, 34, 34], [0, 1, 165, 170, 175, 185], [0, 1, 235, 170, 225, 185], [1, 2, 155, 245, 200, 268, 245, 245], [8, 1, 170, 115, 200, 40, 230, 115, 170, 115]],
    'peintre': [['o', 0, 1, 130, 120, 32, 32], [0, 2, 130, 152, 130, 260], [0, 1, 130, 260, 105, 350], [0, 1, 130, 260, 155, 350], [0, 1, 130, 185, 215, 150], [12, 1, 215, 150, 250, 130], [0, 1, 255, 70, 365, 70, 365, 230, 255, 230, 255, 70], [1, 2, 275, 110, 310, 150, 345, 100], [0, 1, 285, 232, 265, 350], [0, 1, 335, 232, 355, 350], [8, 2, 105, 88, 150, 82]]
  };
  delete SKETCH.maison;
  // questions du vote final (jamais méchant : on vote pour un dessin, pas pour quelqu'un)
  var VOTES = [
    'Lequel mérite d’être accroché au musée ?', 'Lequel ressemble le plus à une patate ?', 'Lequel afficherais-tu sur ton frigo ?',
    'Lequel vaudra une fortune dans cent ans ?', 'Lequel raconte la plus belle histoire ?', 'Lequel ferait un super tee-shirt ?',
    'Lequel ferait peur à un fantôme ?', 'Lequel t’a fait le plus rire ?', 'Lequel ferait un bon panneau de signalisation ?', 'Lequel faut-il expliquer à ta grand-mère ?'
  ];
  var RUBANS = ['Prix du public', 'Grand prix de la patate', 'Coup de cœur du jury', 'Trésor national', 'Médaille du mystère', 'Chef-d’œuvre certifié'];
  // commentaires de la révélation : t = tous, q = quelques-uns, p = personne, v = page blanche
  var MOTS = {
    t: ['Limpide comme de l’eau !', 'Tout le monde a vu juste !', 'Un talent certifié !', 'Même de loin, on comprend !', 'Coup de crayon magistral !'],
    q: ['Certains ont l’œil !', 'Il fallait pencher la tête.', 'Un style très personnel.', 'De l’art, du vrai.', 'Ça se discute…', 'Presque évident !'],
    p: ['Incompris, comme les plus grands.', 'L’art moderne, c’est dur.', 'Personne ? Vraiment ?', 'Il manquait juste… tout.', 'Un mystère de plus.', 'Le musée va rappeler. Un jour.'],
    v: ['Une page blanche. Très conceptuel.', 'Dessin invisible, bravo.', 'Le vide, mais avec du style.']
  };
  global.DessinData = { CATS: CATS, WORDS: WORDS, ALIAS: ALIAS, SKETCH: SKETCH, VOTES: VOTES, RUBANS: RUBANS, MOTS: MOTS };
})(typeof window !== 'undefined' ? window : globalThis);
