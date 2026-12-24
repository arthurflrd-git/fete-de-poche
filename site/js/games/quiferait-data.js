/* Qui ferait ça ? — les situations (à lire après « Qui pourrait… »), le titre remis à la personne la plus désignée, les portraits de fin. Aucun DOM.
 * Une ligne = situation|titre. Ton complice : rien sur le physique, l'argent, la santé, l'intelligence, l'origine, la famille, l'alcool.
 * QuiData.SITS [{ i, c, t, h }] · CATS { id: { n, e, p: [portraits] } }
 */
(function (global) {
  'use strict';
  var CATS = {
    maison: { n: 'À la maison', e: '🏠', p: ['Vivre avec {n}, c’est vivre dans un dessin animé, extincteur compris.', 'Les meubles de {n} ont tous une histoire. Souvent la même : un choc.', '{n} transforme chaque corvée en épisode spécial.'] },
    lune: { n: 'Dans la lune', e: '🌙', p: ['{n} est parmi nous, mais seulement par intermittence.', 'Le corps de {n} arrive à l’heure. L’esprit suit par le bus suivant.', 'Si {n} vous cherche, c’est sûrement pour demander où sont ses clés.'] },
    miam: { n: 'À table', e: '🍟', p: ['Ne laissez jamais {n} sans surveillance près d’un buffet.', '{n} a deux amours : la vie, et la dernière part.', 'Dans le frigo de {n}, chaque yaourt a un numéro d’urgence.'] },
    betes: { n: 'Avec les animaux', e: '🐾', p: ['Les pigeons du quartier connaissent {n} par son prénom.', '{n} parle aux animaux. Le plus inquiétant, c’est qu’ils répondent.', 'Un jour, {n} rentrera avec un lama. Personne ne sera surpris.'] },
    techno: { n: 'Téléphone et machines', e: '📱', p: ['Entre {n} et les machines, la guerre est déclarée. Les machines mènent.', '{n} a 14 000 photos, dont 9 000 de son pouce.', 'Quand {n} dit « j’ai juste touché un bouton », courez.'] },
    scene: { n: 'Star du quotidien', e: '🎤', p: ['Pour {n}, le monde est une scène et la brosse à cheveux un micro.', '{n} n’entre pas dans une pièce : {n} fait son apparition.', 'Là où il y a un public de deux personnes, {n} donne un concert.'] },
    voyage: { n: 'En voyage', e: '🧳', p: ['Avec {n}, on ne se perd pas : on découvre. Longtemps.', 'La valise de {n} pèse le poids d’un poney, et contient un poney.', '{n} connaît tous les raccourcis. Aucun n’est court.'] },
    fetes: { n: 'Fêtes et jeux', e: '🎲', p: ['{n} joue pour s’amuser. S’amuser, pour {n}, c’est gagner.', 'La fête commence quand {n} arrive, et finit quand les voisins se plaignent.', '{n} relit la règle du jeu à voix haute, avec la voix du juge.'] },
    dehors: { n: 'Grand air', e: '⛺', p: ['{n} survivrait dans la nature, à condition d’avoir une prise.', '{n} aime la forêt. La forêt demande un délai de réflexion.', 'Dans une île déserte, {n} aurait un chapeau en feuilles au bout d’une heure.'] },
    absurde: { n: 'Idées absurdes', e: '🤪', p: ['Dans la tête de {n}, il y a un canard qui conduit. Et il roule vite.', 'Les idées de {n} arrivent sans frapper et repartent avec les rideaux.', 'La logique et {n} sont en bons termes, mais se voient peu.'] }
  };
  var RAW = {
    maison: [
      'cacher la vaisselle sale dans le four avant une visite|Ministère de la Propreté Illusoire', 'monter un meuble et avoir sept vis en trop|Grand Prix du Meuble Penché', 'déclencher l’alarme à fumée avec une tartine|Médaille du Grille-pain Fou',
      'repeindre un mur… et le chat au passage|Pinceau d’Or, catégorie rapide', 'aspirer une chaussette et accuser l’aspirateur|Prix de la Mauvaise Foi Ménagère', 'dormir sur le canapé plutôt que de changer les draps|Palme du Canapé-lit',
      'se battre contre une housse de couette et perdre|Trophée de la Couette Invaincue', 'arroser une plante en plastique pendant six mois|Main Verte d’Honneur', 'parler gentiment à la machine à laver pour qu’elle finisse|Ambassade des Machines Sensibles',
      'inonder la salle de bains en chantant sous la douche|Oscar du Plouf Domestique', 'garder un carton « au cas où » pendant dix ans|Conservation Nationale des Cartons', 'ranger sa chambre en poussant tout sous le lit|École Supérieure du Sous-lit',
      'réparer une fuite avec du ruban adhésif et de l’espoir|Brevet de Plomberie Optimiste', 'accrocher un cadre de travers et dire que c’est voulu|Grand Prix de l’Art Penché', 'mettre un pull rouge avec le linge blanc|Créateur Officiel du Rose',
      'faire le ménage uniquement quand il y a autre chose à faire|Champion du Monde du Détour', 'avoir une chaise réservée aux habits « pas sales, pas propres »|Gardien de la Chaise Sacrée', 'faire tomber le savon sept fois de suite|Record du Savon Volant',
      'sonner chez les voisins pour demander un œuf, puis la farine, puis le four|Voisinage de l’Année', 'coller une assiette en morceaux et la remettre au placard sans rien dire|Restauration Très Discrète', 'chasser un moustique à trois heures du matin avec une pantoufle|Légende de la Chasse Nocturne',
      'mettre trois réveils et n’en entendre aucun|Académie du Grand Dodo', 'crier « c’est prêt ! » quand rien n’est prêt|Cloche d’Or du Faux Départ', 'plier un drap-housse en boule et déclarer victoire|Origami de l’Extrême',
      'garder la même éponge jusqu’à ce qu’elle ait un prénom|Prix de la Fidélité Ménagère', 'décorer toute la maison pour l’anniversaire d’une plante|Direction Générale des Guirlandes', 'éteindre la lumière en sautant dans le lit pour échapper aux monstres|Médaille du Saut Sécurisé'
    ],
    lune: [
      'chercher ses lunettes alors qu’elles sont sur son nez|Grand Prix du Nez Équipé', 'entrer dans une pièce et oublier pourquoi|Exploration des Pièces Vides', 'mettre les clés au frigo et le beurre dans la poche|Rangement Créatif, 1er prix',
      'arriver un jour en avance à un rendez-vous|Montre d’Or Déréglée', 'répondre « toi aussi ! » au serveur qui dit bon appétit|Politesse Automatique d’Honneur', 'saluer quelqu’un de loin puis réaliser que c’est un inconnu|Ambassade des Inconnus',
      'pousser une porte où il est écrit « tirez », trois fois|Légende des Portes Vitrées', 'sortir en pantoufles et s’en rendre compte à l’arrivée|Haute Couture en Pantoufles', 'chercher son téléphone en s’éclairant avec son téléphone|Lampe de Poche en Or',
      'raconter une histoire et oublier la fin|Prix du Suspense Éternel', 'rater son arrêt de bus en regardant un nuage|Observatoire National des Nuages', 'mettre un pull à l’envers toute la journée|Tendance Étiquette Apparente',
      'écrire une liste de courses et l’oublier sur la table|Académie de la Mémoire Légère', 'appeler tout le monde « machin » par sécurité|Répertoire Universel des Machins', 'garder son parapluie ouvert à l’intérieur sans le remarquer|Météo Intérieure, bulletin d’or',
      'se présenter deux fois à la même personne|Double Première Impression', 'dire bonjour à un mannequin de magasin|Relations Publiques en Vitrine', 'mettre du sel dans son chocolat chaud|Saveur Inattendue de l’Année',
      'applaudir au mauvais moment, seul et très fort|Applaudissement Solo d’Honneur', 'fermer la porte et se demander dix minutes plus tard si elle est fermée|Contrôle Technique des Portes', 'perdre un jeu de cache-cache parce qu’on l’a oublié dans sa cachette|Cachette Longue Durée',
      'souffler une bougie électrique|Souffle Très Convaincu', 'fêter un anniversaire le mauvais mois|Calendrier Libre, prix spécial', 'chercher une rue en étant déjà dedans|Boussole en Chocolat',
      'verser les céréales à côté du bol, avec élégance|Précision Artistique du Matin', 'parler dix minutes à quelqu’un qui a ses écouteurs|Monologue d’Or', 'emporter le stylo de tout le monde sans le vouloir|Musée du Stylo Emprunté'
    ],
    miam: [
      'manger la dernière part et laisser la boîte vide au frigo|Fantôme Officiel du Frigo', 'goûter le plat « juste une fois » jusqu’à ce qu’il n’en reste plus|Contrôle Qualité Renforcé', 'se lever la nuit pour finir le dessert dans le noir|Patrouille de Nuit du Frigo',
      'manger une pizza avec un couteau, une fourchette et beaucoup de sérieux|Bonnes Manières Internationales', 'mettre du fromage sur absolument tout|Ministère du Fromage Fondu', 'rater des pâtes à l’eau|Étoile Filante de la Cuisine',
      'inventer une recette et refuser d’en donner les ingrédients|Secret Défense Culinaire', 'piquer une frite dans l’assiette d’à côté en regardant ailleurs|Pickpocket des Frites', 'photographier son plat jusqu’à ce qu’il soit froid|Repas Froid, belle lumière',
      'commander comme les autres puis regretter à voix haute|Grand Prix du Regret au Menu', 'garder les bonbons pour plus tard et les retrouver dans deux ans|Archéologie du Bonbon', 'manger le chocolat du calendrier de décembre en une seule soirée|Décembre Express',
      'dire « je n’ai plus faim » puis demander la carte des desserts|Estomac à Deux Étages', 'manger un citron entier pour gagner un pari|Grimace d’Or', 'faire une crêpe et la coller au plafond|Architecture en Crêpes',
      'cuisiner pour deux avec des quantités pour trente|Cantine Personnelle Agréée', 'défendre l’ananas sur la pizza devant un tribunal|Barreau de l’Ananas', 'renifler tous les melons du marché avec un air d’expert|Institut du Melon',
      'se brûler la langue à chaque fois et recommencer|Médaille du Trop Chaud', 'cacher ses gâteaux préférés derrière les légumes|Stratégie du Brocoli', 'tremper sa tartine jusqu’à la perdre au fond du bol|Sauvetage en Eau Trouble',
      'manger un sandwich géant sans prévoir de serviette|Fontaine de Mayonnaise', 'finir l’apéritif avant l’arrivée des invités|Accueil à Table Vide', 'faire un discours pour remercier le cuisinier d’un micro-ondes|Gala du Micro-ondes',
      'choisir un restaurant pendant une heure et finir par manger des tartines|Sommet International de la Tartine', 'avoir un avis très ferme sur la cuisson des coquillettes|Haute Cour des Coquillettes', 'goûter la nourriture du chien par curiosité scientifique|Recherche Appliquée en Croquettes'
    ],
    betes: [
      'ramener un pigeon à la maison parce qu’il avait l’air triste|Refuge National du Pigeon', 'faire un discours à un chat qui n’écoute pas|Conférence Internationale des Moustaches', 'courir plus vite que tout le monde devant une oie|Sprint Officiel de la Basse-cour',
      'donner un prénom à chaque escargot du jardin|État Civil des Escargots', 'tricoter une écharpe pour une girafe|Haute Laine, très haute', 's’excuser auprès d’une fourmi|Politesse Miniature d’Honneur',
      'monter sur une chaise pour une araignée minuscule|Altitude de Sécurité', 'perdre un bras de fer contre un singe|Fair-play de la Jungle', 'se faire voler son sandwich par une mouette|Donateur Officiel des Mouettes',
      'aboyer pour répondre à un chien|Traduction Assermentée Chien', 'organiser un mariage de canards|Cérémonies de la Mare', 'essayer de caresser un hérisson à pleine main|Piquant de l’Année',
      'inscrire son poisson rouge à un concours de danse|Agent Artistique Aquatique', 'faire la course avec une tortue et tricher|Carton Jaune de la Lenteur', 'imiter la poule si bien qu’un œuf apparaît|Oscar de la Basse-cour',
      'laisser tout le lit au chien et dormir par terre|Hôtel Quatre Pattes, quatre étoiles', 'demander son chemin à une vache|Office du Tourisme Rural', 'raconter sa journée à une plante, puis à un lézard|Écoute Attentive, sang froid',
      'devenir chef d’une bande de chats du quartier|Parrainage des Gouttières', 'mettre des bottes de pluie à un canard|Prévention Très Inutile', 'garder un caillou en croyant que c’est une tortue|Vétérinaire pour Cailloux',
      'se cacher d’une abeille dans une piscine|Apnée Diplomatique', 'faire la sieste au milieu d’un troupeau de moutons|Mouton d’Honneur', 'apprendre à un perroquet une phrase très gênante|Professeur Principal des Perroquets',
      'ouvrir un salon de coiffure pour lamas|Brushing des Montagnes', 'croire qu’un écureuil lui fait signe|Correspondance avec les Écureuils', 'mener une négociation avec un chat assis sur l’ordinateur|Casque Bleu des Claviers'
    ],
    techno: [
      'envoyer un message très gênant au mauvais groupe|Diffusion Nationale par Accident', 'lire un message, y répondre dans sa tête et oublier de l’envoyer|Télépathie Sans Réseau', 'se filmer le menton pendant tout un appel vidéo|Menton d’Or du Cinéma',
      'avoir 12 000 courriels non lus et bien dormir|Sérénité Numérique Totale', 'tomber dans une fontaine en regardant son écran|Navigation Aquatique Assistée', 'taper sur une télécommande pour la réparer|Institut de la Tape Technique',
      'crier au téléphone parce que la personne est loin|Portée Vocale Internationale', 'suivre le GPS jusque dans un champ|Tracteur Honoraire', 'prendre quarante photos identiques et n’en supprimer aucune|Archives du Même Moment',
      'dire « merci » et « pardon » à un distributeur de billets de train|Courtoisie avec les Automates', 'remettre à demain une mise à jour depuis trois ans|Report d’Or', 'oublier que son micro est allumé et chanter|Concert Involontaire de l’Année',
      'utiliser « motdepasse » comme mot de passe|Coffre-fort en Carton', 'avoir toujours 2 % de batterie et aucun chargeur|Survie en Milieu Déchargé', 'chercher sur internet comment utiliser internet|Moteur de Recherche au Carré',
      'imprimer une seule page et en recevoir deux cents|Forêt en Papier d’Honneur', 'se prendre en photo avec un doigt devant l’objectif|Exposition Permanente du Doigt', 'mettre un message vocal de neuf minutes pour dire oui|Podcast de l’Année',
      'croire que l’ascenseur vient plus vite si on appuie vingt fois|Doigt le Plus Rapide', 'se disputer avec une caisse automatique|Dialogue Social avec les Machines', 'saluer la caméra à la fin d’une réunion comme pour un départ en croisière|Adieux Émouvants en Vidéo',
      'coller un papier « ne pas éteindre » et l’éteindre|Sabotage de Bonne Volonté', 'dormir avec son téléphone et répondre en rêvant|Permanence Téléphonique Nocturne', 'poser une question à l’assistant vocal et se vexer de la réponse|Susceptibilité Connectée',
      'débrancher tout internet pour brancher une guirlande|Coupure Générale Festive', 'mettre une sonnerie de coq et l’oublier au théâtre|Réveil du Public', 'garder tous ses vieux câbles « parce qu’on ne sait jamais »|Musée National du Câble'
    ],
    scene: [
      'chanter très fort une chanson dont on ne connaît que trois mots|La La La d’Or', 'faire une entrée au ralenti dans une boulangerie|Tapis Rouge aux Croissants', 's’inventer un accent pour commander un café|Festival de l’Accent Mystère',
      'pleurer pendant une publicité pour des yaourts|Émotion Laitière de l’Année', 'danser dans un magasin quand la musique est bonne|Chorégraphie du Rayon Surgelés', 'remercier un public imaginaire après avoir garé un vélo|Triomphe au Parking',
      'transformer une histoire de deux minutes en saga de six épisodes|Saga de l’Année, saison 6', 'faire un salut de théâtre après une chute|Chute avec Mention', 'signer un autographe que personne n’a demandé|Stylo de la Gloire',
      'commenter sa propre vie comme un match|Micro d’Or du Quotidien', 'répéter un discours de remerciement devant son miroir|Oscar de la Salle de Bains', 'porter des lunettes de soleil à l’intérieur pour le mystère|Célébrité Inconnue de l’Année',
      'claquer une porte avec style puis revenir chercher son manteau|Sortie Dramatique en Deux Actes', 'rire à sa propre blague avant de l’avoir finie|Premier Rire du Premier Rang', 'jouer de la guitare imaginaire en pleine rue|Solo de Vent',
      'imiter quelqu’un juste au moment où cette personne arrive|Timing Catastrophique d’Or', 'prendre une photo de groupe et ne regarder que soi|Portrait de Groupe en Solo', 'se présenter comme « une légende » à des inconnus|Légende Autoproclamée',
      'faire dix minutes de suspense avant d’annoncer « j’ai mangé une pomme »|Annonce Mondiale du Goûter', 'gagner une dispute grâce à un regard dramatique|Sourcil Dramatique d’Honneur', 'inventer un cri de victoire et l’utiliser au supermarché|Triomphe en Caisse 4',
      'marcher dans la rue comme dans un clip|Trottoir de la Renommée', 'se tromper de paroles avec une confiance totale|Parolier Libre de l’Année', 'faire semblant de connaître un film qu’on n’a jamais vu|Critique de Cinéma Imaginaire',
      'applaudir quand l’avion atterrit, debout|Ovation Aérienne', 'raconter un rêve en jouant tous les personnages|Troupe Complète à Soi Seul', 'mettre une cape pour sortir les poubelles|Super-héros du Mardi Soir'
    ],
    voyage: [
      'prendre le mauvais train et s’y faire des amis|Ambassade des Mauvais Trains', 'emporter trois valises pour deux jours|Déménagement Saisonnier', 'oublier son maillot et se baigner en jean|Haute Couture Balnéaire',
      'dire « on est presque arrivés » pendant quatre heures|Optimisme Kilométrique', 'tenir la carte à l’envers avec assurance|Grand Prix de la Boussole Molle', 'attraper un coup de soleil en forme de lunettes|Bronzage à Motifs',
      'arriver à l’aéroport six heures en avance|Gardien de la Salle d’Attente', 'arriver sur le quai pile quand les portes se ferment|Record du Quai Vide', 'parler avec les mains dans un pays où tout le monde parle français|Mime sans Frontières',
      'acheter un souvenir énorme impossible à ranger|Transport Exceptionnel', 'dormir la bouche ouverte sur l’épaule d’un inconnu|Oreiller Public d’Or', 'photographier son billet de train plus que le paysage|Reportage au Départ',
      'demander « c’est encore loin ? » en étant au volant|Copilote de Soi-même', 'planifier chaque minute puis perdre le programme|Chef de Gare Imaginaire', 'visiter un musée en onze minutes|Course du Patrimoine',
      'se perdre dans un parking et y passer la journée|Exploration du Niveau -2', 'ramener du sable dans toutes ses poches|Importation de Plage', 'chanter dans la voiture jusqu’à ce que la radio abandonne|Radio Vacances, 24 h sur 24',
      'réclamer une pause cinq minutes après le départ|Aire de Repos d’Honneur', 'monter une tente à l’envers et dormir quand même|Architecture de Camping', 'mettre un réveil à cinq heures en vacances « pour en profiter »|Terreur des Grasses Matinées',
      'utiliser une seule phrase en langue étrangère, à tout propos|Diplomatie à Une Phrase', 'négocier le prix d’une carte postale pendant une heure|Sommet de la Carte Postale', 'oublier un ami sur une aire d’autoroute|Covoiturage Incomplet',
      'se prendre pour un guide et inventer l’histoire des monuments|Histoire de France, version libre', 'poster une carte de vacances une fois rentré|Courrier du Passé', 'défaire sa valise trois mois après le retour|Valise Fossile'
    ],
    fetes: [
      'retourner le plateau de jeu « par accident » en perdant|Tremblement de Table', 'inventer une règle pile au bon moment|Règlement Personnel, 3e édition', 'refuser d’aller se coucher tant qu’il n’y a pas de revanche|Revanche Éternelle',
      'arriver à une fête costumée… qui n’était pas costumée|Costume Solitaire d’Honneur', 'mettre la musique et surveiller que personne n’y touche|Douane de la Playlist', 'faire la danse des canards avec un sérieux absolu|Conservatoire du Canard',
      'cacher des cartes dans sa manche et les faire tomber|Magie Très Visible', 'partir sans dire au revoir et envoyer un message du lit|Disparition Artistique', 'dire au revoir pendant une heure dans l’entrée|Adieux Longue Durée',
      'éclater tous les ballons avant l’arrivée des invités|Feu d’Artifice Prématuré', 'offrir un cadeau qu’on voulait pour soi|Générosité Stratégique', 'déballer son cadeau en trois secondes, papier compris|Tornade de Papier',
      'compter les points des autres à leur place|Cour des Comptes du Dimanche', 'commencer la chenille tout seul et attendre|Locomotive de l’Espoir', 'dire « je ne danse pas » et finir au milieu de la piste|Retournement de Piste',
      'souffler les bougies de quelqu’un d’autre|Braquage de Bougies', 'fêter une victoire aux petits chevaux par un tour d’honneur dehors|Stade Olympique du Salon', 'révéler une surprise en croyant être discret|Secret de Polichinelle d’Or',
      'garder le chapeau pointu jusqu’au lundi matin|Élégance Pointue', 'perdre à pierre-papier-ciseaux et demander l’arbitrage vidéo|Arbitrage Vidéo du Caillou', 'accuser le dé d’être contre soi|Procès du Dé',
      'lire l’avenir dans un bol de chips|Voyance Croustillante', 'organiser un jeu tellement compliqué que personne ne joue|Règles du Jeu, tome 12', 'proposer un karaoké à huit heures du matin|Micro du Petit Déjeuner',
      'finir une soirée à ranger pendant que les autres dansent|Balai de Cristal', 'faire une pyramide humaine avec trois personnes|Monument à Trois', 'se cacher pour une surprise et s’endormir dans le placard|Surprise en Sommeil'
    ],
    dehors: [
      'partir en randonnée avec des chaussures neuves et des regrets|Ampoule d’Or', 'construire une cabane qui s’effondre au premier éternuement|Architecture de Courant d’Air', 'se perdre dans un labyrinthe de maïs et s’y installer|Mairie du Labyrinthe',
      'prendre un arbre pour une personne et lui parler|Conversation avec l’Écorce', 'tomber de la barque en montrant l’équilibre|Démonstration Très Mouillée', 'allumer un barbecue avec un livre sur les barbecues|Lecture Enflammée',
      'camper dans son jardin et rentrer à vingt-deux heures|Aventure à Dix Mètres', 'faire un bonhomme de neige plus beau que les photos de famille|Sculpture sur Froid', 'courir sous la pluie en criant « elle est bonne ! »|Joie Mouillée d’Honneur',
      'grimper à un arbre et devoir appeler de l’aide|Locataire de la Branche', 'emporter un canapé à la plage|Confort Sauvage', 'suivre un papillon pendant deux heures|Filature Printanière',
      'se faire peur avec sa propre ombre|Duel avec Soi-même', 'ramasser des cailloux « très spéciaux » plein les poches|Banque Centrale du Caillou', 'faire du ski en chasse-neige toute la journée, avec panache|Chasse-neige de Prestige',
      'jouer à cache-cache et gagner parce que tout le monde est parti|Victoire par Oubli', 'tomber dans la seule flaque du parc|Plouf de Précision', 'négocier avec un orage pour finir son pique-nique|Diplomatie Météo',
      'crier dans une grotte et répondre à l’écho|Débat avec l’Écho', 'monter la tente avec le mode d’emploi du voisin|Camping en Version Libre', 'faire la planche et dériver jusqu’à la plage d’à côté|Croisière Involontaire',
      'dormir à la belle étoile et déménager à la première goutte|Belle Étoile, courte durée', 'ramer d’un seul côté et tourner en rond en souriant|Valse en Pédalo', 'participer à un marathon pour les ravitaillements|Médaille de la Banane',
      'planter une carotte et la déterrer chaque jour pour vérifier|Contrôle Continu du Potager', 'se fâcher avec un transat|Pliage à Haut Risque', 'survivre un mois en forêt et refuser de rentrer|Roi ou Reine des Fougères'
    ],
    absurde: [
      'épouser un croissant lors d’une cérémonie très émouvante|Alliance au Beurre', 'devenir président d’une île de trois mètres carrés|Présidence du Rocher', 'ouvrir une école de sieste avec examen final|Rectorat de la Sieste',
      'se lancer dans l’élevage de nuages|Bergerie Céleste', 'garder un secret d’État et le dire à un poireau|Confidence au Potager', 'provoquer un pingouin en duel de glissade|Banquise d’Honneur',
      'inventer un parapluie pour poissons|Invention Totalement Sèche', 'porter plainte contre un lundi|Tribunal des Lundis', 'remplacer sa voiture par un très grand chien|Permis Chien, toutes catégories',
      'traverser l’océan dans une baignoire|Amirauté de la Mousse', 'convaincre une statue de changer de position|Négociation dans le Marbre', 'devenir agent secret et le dire à tout le monde|Agent Très Peu Secret',
      'gagner un concours de grimaces contre un miroir|Duel de Glace', 'vendre du vent en bocal, trois tailles au choix|Commerce du Courant d’Air', 'faire une grève de la chaussette gauche|Syndicat de la Chaussette Gauche',
      'écrire une lettre d’amour à son grille-pain|Correspondance Croustillante', 'adopter une citrouille et l’emmener au cinéma|Tuteur de Courge', 'partir sur la Lune pour avoir du calme|Villa sur Cratère',
      'fonder un club dont on est le seul membre et s’en faire exclure|Présidence par Contumace', 'apprendre à une chaise à s’asseoir|Dressage de Mobilier', 'dompter un aspirateur robot comme un lion|Cirque Électroménager',
      'faire une sieste dans un musée et devenir une œuvre d’art|Chef-d’œuvre Allongé', 'remonter le temps pour finir un dessert|Paradoxe de la Mousse au Chocolat', 'déguiser sa maison en fromage géant|Architecture à Trous',
      'jouer aux échecs contre un pigeon et accuser l’arbitre|Mat en Trois Plumes', 'déclarer son lit pays indépendant|Royaume de la Couette', 'répondre « miaou » à un entretien très sérieux|Carrière Féline Prometteuse'
    ]
  };
  var SITS = [];
  Object.keys(RAW).forEach(function (c) { RAW[c].forEach(function (l) { var a = l.split('|'); SITS.push({ i: SITS.length, c: c, t: a[0], h: a[1] }); }); });
  var TXT = {
    // révélation, selon la netteté du vote
    una: ['Vote unanime. Aucun recours possible.', 'Tout le monde a dit la même chose. Même toi, avoue.', 'Le public est formel !'],
    net: ['Le public a tranché !', 'On ne va pas se mentir.', 'Personne n’est vraiment surpris.', 'Les sondages l’annonçaient.', 'Applaudissements, s’il vous plaît !'],
    egal: ['Match nul : vous le feriez ensemble.', 'Deux talents pour le prix d’un !', 'Le jury partage la récompense.'],
    zero: ['Aucun vote : le public dormait.', 'Silence gêné dans le studio…'],
    non: ['Personne n’avoue. On note, on note.', 'Zéro aveu. Le détecteur a grillé.'],
    fantome: ['Personne n’a rien à reprocher à {n}. C’est louche.', '{n} passe entre les gouttes. Talent ou complot ?', 'Aucun dossier sur {n}. Le dossier a disparu.'],
    perdu: ['Chacun son idée : le public est perdu.', 'Autant d’avis que de monde. Bravo.', 'Aucune majorité. L’enquête continue.'],
    duel: ['Le duel est plié !', 'K.-O. par le public !', 'Victoire au tapis !'],
    sage: ['Le public est formel : {n} ne ferait jamais ça. Quoi que « ça » soit.', '{n} a une auréole. Elle sert surtout de porte-clés.'],
    // quand une phrase de catégorie a déjà servi
    tous: ['{n} a un talent rare : personne ne sait encore lequel.', 'Avec {n}, le pire est toujours possible. Le meilleur aussi, mais plus tard.', 'Les voisins ont un dossier sur {n}. Avec des dessins.', '{n} n’a rien fait. Du moins, rien de prouvé.', 'Un documentaire sur {n} est en préparation. Trois saisons.', 'La science étudie {n}. La science est fatiguée.', 'On a demandé un mot sur {n}. On a reçu un soupir et un sourire.', '{n} a une bonne excuse. Toujours la même.']
  };
  // titres de l'épreuve « Jamais de la vie » : on récompense la sagesse
  var SAGE = ['Auréole d’Or', 'Grand Prix de la Raison', 'Médaille du « Jamais de la Vie »', 'Conscience Tranquille Nationale', 'Innocence Certifiée', 'Haute Autorité du Bon Sens'];
  // {n} = le prénom, avec l'élision : « de {n} » devient « d’Alice »
  function fill(t, name) { var v = /^[aeiouyhœæàâäéèêëîïôöùûü]/i.test(name || ''); return t.replace(/\b(de|que) \{n\}/g, function (m, w) { return v ? w.charAt(0) + (w === 'que' ? 'u' : '') + '’{n}' : m; }).split('{n}').join(name); }
  global.QuiData = { CATS: CATS, SITS: SITS, TXT: TXT, SAGE: SAGE, fill: fill };
})(typeof window !== 'undefined' ? window : globalThis);
