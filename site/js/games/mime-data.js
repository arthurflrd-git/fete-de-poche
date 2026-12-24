/* Mime en Folie — les mots à mimer. Aucun DOM.
 * Une ligne = une famille (les fausses réponses viennent de la même famille) ; un mot = mot|niveau|pictos.
 * Les pictos ne servent que lorsqu'un robot (ou une personne absente) est sur scène : ils apparaissent un par un sur les téléphones.
 * MimeData.MOTS [{ i, c, f, m, l, e:[…] }] · CATS { id: { n, e } } · CONS { id: { n, e, r, g } }
 */
(function (global) {
  'use strict';
  var CATS = {
    animaux: { n: 'Animaux', e: '🐾' }, metiers: { n: 'Métiers', e: '👷' }, sports: { n: 'Sports', e: '🏅' }, gestes: { n: 'Tous les jours', e: '🪥' },
    maison: { n: 'Objets de la maison', e: '🏠' }, table: { n: 'À table', e: '🍝' }, route: { n: 'En route', e: '🚲' }, humeurs: { n: 'Humeurs', e: '😱' },
    heros: { n: 'Personnages', e: '🧙' }, scene: { n: 'Musique et scène', e: '🎻' }, dehors: { n: 'Grand air', e: '🌦️' }, galeres: { n: 'Galères', e: '🤦' }
  };
  var RAW = {
    animaux: [
      'chat|1|🥛🐁🛋️;chien|1|🦴🎾🏠;lapin|1|🥕👂🌱;poule|1|🥚🌾🐣;canard|1|💦🍞🪶;cochon|1|🟤💦👃;cheval|1|🤠🏇🌾;vache|1|🥛🌱🔔;mouton|2|🧶😴🌱;âne|2|👂🥕🙅;coq|2|🌅🔊🪶;oie|3|🪶😠🏃',
      'singe|1|🍌🌳🙈;éléphant|1|👂💧🥜;lion|1|👑🌍😴;serpent|1|🐍➰🤫;girafe|1|📏🌳🧣;kangourou|1|🥊🦘👶;crocodile|1|🦷🌊👜;ours|1|🍯🌲💤;panda|2|🎋⚫⚪;gorille|2|💪🌴👊;rhinocéros|2|📯💨🌍;paresseux|2|🐌🌳😴;tigre|2|🟠⚫🌴;chameau|3|🏜️⛰️💧',
      'poisson rouge|1|🔵🥣💧;pingouin|1|🧊🤵🐟;grenouille|1|🟢💦👅;crabe|1|🏖️✂️↔️;requin|1|🦈🌊😱;tortue|1|🏠🐌🥬;pieuvre|2|8️⃣💪🌊;phoque|2|⚽👏🧊;baleine|2|⛲🌊📏;étoile de mer|3|⭐🌊🧘;méduse|3|☂️🌊⚡;hippocampe|3|🐴🌊➰',
      'papillon|1|🌸🐛🌈;escargot|1|🏠🐌🌧️;abeille|1|🍯🌼💛;araignée|1|🕸️8️⃣🙀;moustique|1|🌙👂🩹;chauve-souris|2|🦇🙃🌙;hibou|2|🌙👀🌳;écureuil|2|🌰🌳🐿️;paon|2|🐦👀💙;fourmi|2|🐜📦🚶;coccinelle|2|🔴⚫🍀;ver de terre|3|🌱🎣〰️;mouette|3|🥪🌊🔊'
    ],
    metiers: [
      'pompier|1|🔥🚒🪜;policier|1|🚓🛑🔦;médecin|1|🩺💊😷;dentiste|1|🦷😮💡;facteur|1|✉️🚲🐕;boulanger|1|🥖🌅🔥;cuisinier|1|🍳🔪🧂;coiffeur|1|✂️💇🪞;maçon|2|🧱🪣📐;plombier|2|🚿🔧💧;électricien|2|⚡💡🔌;peintre en bâtiment|2|🎨🪜🏠;déménageur|2|📦🛋️🚚;garagiste|2|🚗🔧🛢️',
      'professeur|1|📚✏️🔔;photographe|1|📷😁💡;fermier|1|🚜🌾🐄;pilote d’avion|1|✈️☁️🎧;serveur|1|☕🍽️💶;jardinier|1|🌷✂️🪴;chef d’orchestre|2|🎼🪄🎻;arbitre|2|🟨⚽😤;bûcheron|2|🪓🌲🧔;maître-nageur|2|🏊👀⛑️;caissier|2|🛒💳🧾;pêcheur|2|🎣🌊⏳;juge|3|🔨⚖️📜;détective|2|🔎👣🕵️',
      'astronaute|1|🚀🌙🪐;magicien|1|🎩🐇🪄;clown|1|🔴🎪😂;dompteur|2|🦁🎪🔥;couturière|2|🧵🪡👗;archéologue|3|🏺🖌️🦴;horloger|3|⏰🔎⚙️;sculpteur|2|🗿🔨✨;apiculteur|3|🐝🍯🥽;ramoneur|3|🏠⚫🧹;présentateur météo|2|☁️👉📺;hôtesse de l’air|2|✈️👉🚪;gardien de musée|3|🖼️🪑🤫;souffleur de verre|3|🔥🌬️🏺'
    ],
    sports: [
      'football|1|⚽🥅🟩;basket|1|🏀🧺⬆️;tennis|1|🎾🥎↔️;volley|1|🏐🏖️🙌;rugby|2|🏉🟫🤼;handball|2|🤾🥅🖐️;ping-pong|1|🏓⚪↔️;badminton|2|🏸🪶↔️;golf|2|⛳⚪🌱;bowling|1|🎳👟💥;baseball|2|⚾🧤🏃;billard|2|🎱🟩📐;pétanque|2|🔘🌞📏;hockey sur glace|3|🏒🧊🥅',
      'natation|1|🏊🌊🥽;plongeon|2|⬆️💦🤿;surf|1|🏄🌊🌴;ski|1|⛷️❄️⛰️;patinage|1|⛸️🧊💫;luge|2|🛷❄️⬇️;planche à voile|2|⛵🌬️🏄;aviron|2|🚣🔁🌊;canoë|2|🛶🪵🌊;ski nautique|3|🚤🎿🌊;plongée sous-marine|2|🤿🐠💦;water-polo|3|🤽🥅💦',
      'boxe|1|🥊🔔😵;karaté|1|🥋🧱👋;escrime|1|🤺⚔️🎭;judo|2|🥋🤼⬇️;sumo|2|🍚🤼⭕;tir à l’arc|1|🏹🎯🍎;haltères|1|🏋️😤💪;yoga|1|🧘🌅😌;gymnastique|2|🤸🎀🏅;corde à sauter|1|🪢🦘🔁;saut à la perche|3|📏⬆️🛏️;lancer du poids|3|⚫💪📏;course de haies|2|🏃🚧🏁;marathon|2|🏃🥵4️⃣2️⃣;escalade|1|🧗⛰️🪢;équitation|1|🏇🌾🥇'
    ],
    gestes: [
      'se brosser les dents|1|🪥🦷🪞;prendre une douche|1|🚿🧼🎤;se raser|1|🪒🧔🪞;se maquiller|1|💄👁️🪞;se peigner|2|💇🪞👀;se couper les ongles|2|💅✂️🎯;mettre des lentilles|3|👁️💧☝️;se laver les mains|1|🧼🙌💧;se parfumer|2|🌸💨👃;s’épiler les sourcils|3|👁️🤏😖;prendre un bain|2|🛁🦆🧼;se moucher|1|🤧👃🧻',
      'se réveiller|1|⏰😴☀️;s’habiller|1|👕👖🪞;faire ses lacets|1|👟🎀⬇️;enfiler un collant|2|🦵🧦😤;nouer une cravate|2|👔🪢🪞;mettre un pull trop petit|2|🧶😖📏;essayer des chaussures|2|👠👟🪞;mettre une ceinture|2|👖🪢😮‍💨;enfiler des gants|2|🧤❄️🖐️;fermer une fermeture coincée|3|🧥😤⬆️;changer de chaussettes|2|🧦👃🔁;mettre un chapeau|1|🎩👋🪞',
      'téléphoner|1|📞👂💬;écrire une lettre|1|✉️🖊️📄;lire un journal|1|📰☕👓;prendre un selfie|1|🤳😁✌️;regarder un film triste|2|🎬😢🍿;payer par carte|2|💳🔢🧾;faire la queue|2|🧍🧍🕐;chercher ses clés|1|🔑🤔👖;boire un café brûlant|2|☕🔥👅;jeter un papier à la poubelle|2|📄🏀🗑️;prendre l’ascenseur|2|🔘⬆️🚪;dire bonjour de loin|1|👋🚶👀;coller un timbre|3|✉️👅👊;ouvrir un cadeau|1|🎁🎀😮'
    ],
    maison: [
      'aspirateur|1|🔌🌪️🧹;lave-linge|2|👕🌀💧;fer à repasser|1|👔🔥➡️;balai|1|🧹🍂➡️;grille-pain|1|🍞⬆️🔥;micro-ondes|2|⏲️🌀🍲;réfrigérateur|2|❄️🥛🚪;sèche-cheveux|1|💨🔥💇;mixeur|2|🍓🌀🥤;ventilateur|2|🌀🌬️🥵;machine à coudre|3|🧵🦶👗;robinet qui goutte|3|💧💧🌙;lampe|1|💡🌙👆;radiateur|3|🔥❄️🙌',
      'réveil|1|⏰🔔😡;téléviseur|1|📺🛋️🍿;ordinateur|1|💻🖱️⌨️;téléphone|1|📱💬🔋;miroir|2|👀🔁✨;parapluie|1|🌧️☂️🌬️;ciseaux|1|✂️📄✌️;marteau|1|🔨📍👍;tournevis|2|🪛🔄🔩;scie|2|🪚🪵↔️;perceuse|2|🔩🧱🔊;échelle|1|🪜⬆️😨;cadenas|2|🔒🔑🚲;loupe|2|🔎👁️🐜',
      'fauteuil à bascule|2|🪑↔️👵;hamac|1|🌴😴↔️;lit superposé|2|🛏️🛏️🪜;toilettes|1|🚽🧻📰;baignoire|1|🛁🚿🦆;rideau|2|🪟↔️🌞;coussin|2|🛋️🪶👊;tapis|2|🟫🧹🧘;porte tournante|3|🚪🌀🏨;horloge à coucou|3|🐦🕛🏔️;poubelle|1|🗑️🤢👣;bougie|1|🕯️🌬️🎂;cintre|3|👕🪝🚪;boîte à musique|3|🎶🔄💃'
    ],
    table: [
      'manger des spaghettis|1|🍝🌀👄;manger une glace|1|🍦👅☀️;croquer une pomme|1|🍎😬💥;éplucher une banane|1|🍌👇🐒;manger un hamburger|1|🍔👐😋;manger une soupe trop chaude|1|🥣🔥🌬️;manger des sushis|2|🍣🥢🐟;boire à la paille|1|🥤😗💭;manger du maïs en épi|2|🌽➡️😬;goûter un citron|1|🍋😖💛;manger un piment|1|🌶️🔥💧;manger une huître|3|🦪🌊😬;mâcher un caramel|2|🍬🦷😣;manger une barbe à papa|2|☁️🎡🍭',
      'casser un œuf|1|🥚💥🍳;faire sauter une crêpe|1|🥞⬆️🍳;couper un oignon|1|🧅🔪😢;pétrir du pain|2|🍞👊⚪;étaler une pâte à tarte|2|🥧➡️⚪;râper du fromage|2|🧀⬇️🍝;presser une orange|2|🍊✊🥤;ouvrir une boîte de conserve|2|🥫🔄😤;mettre le couvert|1|🍽️🍴🥛;faire la vaisselle|1|🧽🍽️💦;goûter la sauce|1|🥄😋🍅;battre des blancs en neige|2|🥚🌀☁️;farcir une dinde|3|🦃👊🎄;écosser des petits pois|3|🟢👐🥣',
      'souffler des bougies d’anniversaire|1|🎂🌬️🎉;déboucher une bouteille|2|🍾💥😨;casser une noix|2|🌰🔨💥;ouvrir un pot de cornichons|1|🥒💪😤;partager une pizza|1|🍕🔪👥;faire griller une saucisse|2|🌭🔥🍴;trinquer|1|🥤🥤🎉;manger avec des baguettes|1|🥢🍚😵;lécher le plat|2|😛🍫🥣;tremper son croissant|2|🥐☕💧;porter un plateau chargé|1|🍽️😰🚶;faire une bulle de chewing-gum|1|🍬👄💥;servir le thé de très haut|3|🫖⬆️🍵;tourner la salade|2|🥗🔄🥄'
    ],
    route: [
      'faire du vélo|1|🚲🦵🔔;conduire une voiture|1|🚗👐🚦;faire de la moto|1|🏍️🧥💨;conduire un bus|2|🚌🎫👐;faire de la trottinette|1|🛴🦶💨;faire du skateboard|1|🛹🤟🩹;faire de l’auto-stop|1|👍🛣️🎒;garer une voiture|2|🅿️🔙👀;pousser une voiture en panne|1|🚗😤💨;changer une roue|2|🚗🔧⬆️;gonfler un pneu|2|🚲💨⬆️;faire le plein d’essence|2|⛽🚗💶;klaxonner|1|📢🚗😡;passer le permis|2|🚗📋😰',
      'prendre l’avion|1|✈️🧳☁️;prendre le train|1|🚆🎫🕐;rater son bus|1|🚌🏃😭;ramer dans une barque|1|🚣💪🌊;conduire un tracteur|2|🚜🌾🎶;piloter un hélicoptère|2|🚁🌀🎧;sauter en parachute|1|🪂⬇️😱;monter dans une montgolfière|2|🎈🔥☁️;faire du pédalo|2|🦢🦵🌊;prendre un escalier roulant|2|⬆️🛍️🧍;monter à dos de chameau|2|🐫🏜️↔️;naviguer sur un voilier|2|⛵🌬️🧭;conduire un sous-marin|3|🌊🔭🐟;décoller en fusée|1|🚀3️⃣🔥',
      'traverser la rue|1|🚸👀🚶;porter une valise trop lourde|1|🧳😫⬇️;lire une carte à l’envers|2|🗺️🙃🤔;passer un portique de sécurité|3|🚪🔔🧦;composter un billet|3|🎫🕳️🚆;dormir dans le train|2|🚆😴👄;s’accrocher dans le métro|1|🚇✊↔️;avoir le mal de mer|1|🚢🤢🌊;faire signe à un taxi|1|🚕🙋📣;marcher sur des œufs|2|🥚🥚🦶;attendre une valise à l’aéroport|2|🧳🌀🕐;partir en randonnée|1|🥾🎒⛰️;faire du patin à roulettes|1|🛼😵🍑;tirer un caddie qui dévie|3|🛒↗️😤'
    ],
    humeurs: [
      'avoir peur|1|😱👻🙈;être amoureux|1|😍💘💐;être très en colère|1|😡💢👊;s’ennuyer|1|😐🕐🥱;être surpris|1|😮❗🎁;être triste|1|😢💔🌧️;avoir honte|2|🔴🙈😳;être jaloux|2|😒👀💚;être timide|2|☺️👉👈;être fier|2|😌🏅🦚;être impatient|2|🦶🕐😤;avoir le fou rire|1|🤣😭🫁;être déçu|2|😞🎁🧦;être stressé|2|😬💦💅',
      'avoir froid|1|🥶❄️🧣;avoir chaud|1|🥵☀️💦;avoir faim|1|🤤🍽️🕛;avoir soif|1|🏜️💧👅;avoir sommeil|1|🥱🛏️🌙;avoir mal aux dents|1|🦷😣🧊;avoir le hoquet|1|😮❗🔁;éternuer|1|🤧🌼💨;avoir une crampe|2|🦵⚡😖;avoir des fourmis dans les jambes|2|🐜🦵😬;se gratter partout|1|🦟🖐️😩;avoir le vertige|2|🏔️😵⬇️;retenir son souffle|2|😶🫁⏱️;avoir envie de faire pipi|1|🚽🦵😖',
      'faire semblant de travailler|2|💻👀📱;bouder|1|😤↩️🙅;mentir très mal|3|🤥👀💦;faire le malin|2|😎💪🤸;attendre un message|2|📱👀🕐;ne pas trouver son mot|2|🤔👅❓;avoir une idée géniale|1|💡☝️😃;avoir oublié quelque chose|1|🤦❓🚪;dire un secret|1|🤫👂💬;bouillir en silence|3|🫖😑💢;faire un clin d’œil raté|3|😉😣🔁;rêver les yeux ouverts|2|☁️👀💭;gagner au loto|1|🎫💶🤩;recevoir un cadeau affreux|2|🎁😬👍'
    ],
    heros: [
      'pirate|1|🏴‍☠️🦜💰;roi|1|👑🏰📜;princesse|1|👗🏰👑;chevalier|1|🛡️🐎🏰;sorcière|1|🧹🌙🐸;fée|1|🪄✨🧚;fantôme|1|👻⚪🚪;vampire|1|🦇🩸🌙;momie|1|🧻🏺🚶;zombie|1|🧟🧠🐌;robot|1|🤖🔋⚙️;extraterrestre|1|👽🛸🌌;sirène|2|🐟🎶🌊;génie de la lampe|2|🪔3️⃣💨;loup-garou|2|🌕🐺👕;dragon|1|🔥🐉🏰',
      'père Noël|1|🎅🎁🦌;bonhomme de neige|1|⛄🥕❄️;cow-boy|1|🤠🐎🌵;super-héros|1|🦸💥🌃;ninja|1|🥷🌙🤫;homme des cavernes|1|🪨🔥🦣;samouraï|2|⚔️🌸🎌;gladiateur|2|🏛️🛡️🦁;pharaon|2|🐫🔺👑;viking|2|⛵🪓🧔;explorateur|2|🧭🌴🦟;espion|2|🕶️🤫📷;prisonnier|2|⛓️🥄🕳️;épouvantail|2|🌾🐦‍⬛👒;chasseur de trésors|2|🗺️❌💎;voleur de tableaux|3|🖼️🧤🌙',
      'bébé|1|🍼😭🧷;mariée|1|💍👰💐;personne très âgée|1|👵🦯🪑;top model|2|👠📸🚶;touriste|1|📷🗺️🩴;supporter de foot|1|📣⚽🧣;mannequin de vitrine|2|🏬🧍👗;statue|1|🗿🧍🐦;marionnette|1|🎭🪢🪵;ange|2|😇☁️🕊️;influenceur|2|🤳💄👍;bibliothécaire|3|📚🤫👓;voisin qui espionne|3|🪟👀🤫;invité qui ne part jamais|3|🛋️🌙🥱'
    ],
    scene: [
      'piano|1|🎹👐🎼;guitare|1|🎸🔥🎤;violon|1|🎻😌🎼;batterie|1|🥁💥🎶;flûte|1|🎵🌬️🐍;trompette|1|🎺🌬️🔊;accordéon|1|🪗↔️🥐;harpe|2|👼🎶👐;saxophone|2|🎷🌃🕶️;contrebasse|2|🎻📏🧍;triangle|3|🔺🔔🕐;cymbales|2|💥👏🔔;tambourin|2|🪘👋🎶;harmonica|2|👄↔️🤠;cornemuse|3|🐑🌬️🎽;maracas|2|💃🥥🌴',
      'valse|1|💃🕺🔄;tango|2|🌹💃🎻;danse classique|1|🩰🦢⬆️;hip-hop|1|🧢🕺🔊;danse country|2|🤠👢👏;french cancan|2|🦵👗🎉;flamenco|2|💃👏🌹;claquettes|2|👞🔊🎩;danse du ventre|2|🧞💃🪙;slow|1|🫂🎶🌙;breakdance|2|🌀🤸🧢;danse des canards|1|🦆💃👐;salsa|3|💃🌶️🥁;limbo|1|⬇️📏🌴',
      'jongler|1|🤹⚪🔄;marcher sur un fil|1|🎪🪢☂️;faire un tour de cartes|2|🃏🪄😮;chanter à l’opéra|1|🎭🎤🥛;faire du trapèze|2|🎪↔️😱;cracher du feu|2|🔥👄🎪;saluer le public|1|🙇👏🌹;recevoir un prix|1|🏆😭📃;poser pour une photo|1|📸😁✌️;raconter une blague|2|🗣️😂🥁;être ventriloque|3|🧸👄🤐;scier quelqu’un en deux|2|🪚📦😱;monter sur scène en tremblant|2|🎤😰🦵;chanter sous la pluie|2|🌧️☂️🎶;tourner une scène de combat|2|🎬🥊💥'
    ],
    dehors: [
      'orage|2|⛈️⚡😨;vent|1|🌬️🍂🎩;neige|1|❄️⛄🧤;pluie|1|🌧️☂️💦;arc-en-ciel|2|🌈🌧️☀️;tornade|2|🌪️🏠🐄;tremblement de terre|1|🌍💢🏚️;volcan|2|🌋🔥🏃;coucher de soleil|2|🌅😌🏖️;brouillard|3|🌫️🔦❓;vague géante|2|🌊⬆️🏄;verglas|2|🧊🚶💥;canicule|2|🌡️🥵🍦;étoile filante|2|🌠🤞🌙',
      'bronzer|1|☀️🩱🕶️;faire un château de sable|1|🏖️🏰🪣;planter une tente|1|⛺🔨😤;pêcher un gros poisson|1|🎣🐟💪;allumer un feu|1|🔥🪵🌬️;cueillir des champignons|2|🍄🧺🌲;arroser les plantes|1|🌷💧🚿;tondre la pelouse|1|🌱🚜☀️;ramasser les feuilles|2|🍂🧹🍁;planter un arbre|2|🌳🕳️💧;faire une bataille de neige|1|❄️🤾😂;faire voler un cerf-volant|1|🪁🌬️🏃;regarder les étoiles|2|🌌🔭👆;faire des ricochets|2|🪨💦🌊;faire du feu avec deux bâtons|2|🪵🌀💨',
      'cueillir une fleur|1|🌼🤏👃;grimper à un arbre|1|🌳🧗🍎;sauter dans une flaque|1|💦👢😂;pique-niquer|1|🧺🥪🐜;faire de la balançoire|1|🌳↔️😄;faire du toboggan|1|🎢⬇️🙌;jouer à la marelle|2|🔢🦶🪨;jouer à cache-cache|1|🙈🔟🌳;creuser un tunnel|2|⛏️🕳️🔦;escalader une clôture|2|🚧🧗👖;marcher sur du sable brûlant|1|🏖️🔥🦶;sortir de l’eau gelée|2|🧊🥶🏃;observer les oiseaux|3|🔭🐦🤫;tirer un traîneau|2|🛷❄️😮‍💨;fendre du bois|2|🪓🪵💥'
    ],
    galeres: [
      'marcher dans une crotte de chien|1|💩👟😖;glisser sur une peau de banane|1|🍌🦶💥;se cogner le petit orteil|1|🦶🪑😫;se coincer le doigt|1|🚪👆😭;se prendre une porte vitrée|1|🪟💥🤕;renverser son café|1|☕⬇️👕;perdre une lentille|3|👁️🔍🧎;casser ses lunettes|2|👓💥🙈;être coincé dans un ascenseur|1|🛗🔔😰;déchirer son pantalon|1|👖💥🙈;avoir du chewing-gum sous la semelle|2|👟🍬😤;tomber dans un trou|1|🕳️⬇️😱;recevoir une crotte d’oiseau|1|🐦💩😑;marcher sur une petite brique|2|🧱🦶😵',
      'chasser une guêpe|1|🐝👋🏃;tuer un moustique|1|🦟👏🌙;se battre avec un parapluie|1|☂️🌬️😤;traverser une toile d’araignée|2|🕸️😖🙌;avoir un caillou dans la chaussure|2|🪨👟🦶;plier une carte routière|3|🗺️😤🔁;démêler des écouteurs|2|🎧🪢🤬;chercher du réseau|1|📱⬆️📶;tirer une porte à pousser|1|🚪💪🤦;remettre une housse de couette|2|🛏️👻😤;monter un meuble en kit|1|🔩🪛❓;décoller du ruban adhésif|2|🤏📦😣;faire démarrer une tondeuse|2|🌱💪🔁;attraper une savonnette|1|🧼🖐️💦;porter trop de sacs de courses|1|🛍️🛍️😰',
      'perdre son chien|2|🐕❓📢;oublier son mot de passe|2|🔐❓😡;arriver en retard|1|🕐🏃😅;s’endormir en réunion|1|💼😴🤤;rater une photo de groupe|2|📸😑👥;chanter faux devant tout le monde|2|🎤🙉😬;saluer la mauvaise personne|2|👋❓🙈;se faire arroser par une voiture|1|🚗💦😱;être poursuivi par un taureau|1|🐂🔴🏃;porter une armoire dans l’escalier|2|🚪🪜😵;faire tomber une pile d’assiettes|1|🍽️💥🙈;se brûler avec un plat|1|🔥🖐️😖;perdre son maillot de bain|2|🩳🌊🙈;s’asseoir sur de la peinture fraîche|2|🎨🪑😨'
    ]
  };
  // consignes : r = pour la personne qui mime, g = pour ceux qui devinent
  var CONS = {
    ralenti: { n: 'Au ralenti', e: '🐌', r: 'Tous tes gestes au ralenti.', g: 'Tout se passe au ralenti…' },
    mains: { n: 'Sans les mains', e: '🙅', r: 'Garde les mains dans le dos.', g: 'Les mains restent dans le dos !' },
    colere: { n: 'En colère', e: '😤', r: 'Mime tout avec une énorme colère.', g: 'Attention, ça va s’énerver.' },
    sons: { n: 'Bruitages permis', e: '🔊', r: 'Tu peux faire des bruits, mais aucun mot.', g: 'Tends l’oreille : les bruits sont permis.' },
    duo: { n: 'À deux', e: '👯', r: 'Mimez ensemble, sans parler.', g: 'Deux artistes pour le prix d’un !' },
    assis: { n: 'Sans te lever', e: '🪑', r: 'Reste assis du début à la fin.', g: 'Tout se joue sur une chaise.' },
    danse: { n: 'En dansant', e: '💃', r: 'Ne t’arrête jamais de danser.', g: 'C’est un mime, mais dansé.' },
    dos: { n: 'De dos', e: '🔄', r: 'Tourne le dos au public.', g: 'Tu ne verras que le dos. Courage !' },
    doigts: { n: 'Du bout des doigts', e: '✌️', r: 'Mime seulement avec tes doigts.', g: 'Approche-toi : tout est dans les doigts.' },
    opera: { n: 'Grand opéra', e: '🎭', r: 'Des gestes immenses et dramatiques !', g: 'Préparez les mouchoirs.' },
    robot: { n: 'En robot', e: '🤖', r: 'Bouge comme un robot un peu rouillé.', g: 'Ça va grincer.' }
  };
  var TXT = {
    zero: ['Le public n’a rien compris. L’art contemporain, sans doute.', 'Un grand moment de solitude.', 'Le rideau a eu pitié.'],
    peu: ['Un début prometteur !', 'Le critique du premier rang a souri.', 'C’était bref, mais intense.'],
    bien: ['Le public en redemande !', 'Quelle présence sur scène !', 'Les fauteuils tremblent encore.'],
    top: ['Ovation debout !', 'Une légende est née.', 'Le théâtre porte déjà ton nom.']
  };
  var MOTS = [], f = 0;
  function seg(t) { if (typeof Intl !== 'undefined' && Intl.Segmenter) return Array.from(new Intl.Segmenter('fr', { granularity: 'grapheme' }).segment(t), function (x) { return x.segment; }); return t.match(/(?:\d\ufe0f?\u20e3|(?:[\ud800-\udbff][\udc00-\udfff]|[^\ud800-\udfff])(?:\ufe0f|\ud83c[\udffb-\udfff])?(?:\u200d(?:[\ud800-\udbff][\udc00-\udfff]|[^\ud800-\udfff])\ufe0f?)*)/g) || []; }
  Object.keys(RAW).forEach(function (c) { RAW[c].forEach(function (fam) { fam.split(';').forEach(function (x) { var a = x.split('|'); MOTS.push({ i: MOTS.length, c: c, f: f, m: a[0], l: +a[1], e: seg(a[2]) }); }); f++; }); });
  global.MimeData = { CATS: CATS, MOTS: MOTS, CONS: CONS, TXT: TXT };
})(typeof window !== 'undefined' ? window : globalThis);
