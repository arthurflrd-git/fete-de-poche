# Fête de poche — design

## Intention
Mini-jeux de soirée à plusieurs (2–8), chacun sur son téléphone (iPhone Safari / Android Chrome, PC aussi),
pour s'amuser vite avec des points. Hébergé gratuitement sur GitHub Pages (compte de l'utilisateur), sans compte joueur.

## Choix
- Réseau : WebRTC pair-à-pair via PeerJS (cdnjs/unpkg, serveur de signalisation public gratuit 0.peerjs.com), hôte = autorité
  (état de jeu chez l'hôte, clients envoient leurs entrées, hôte diffuse l'état ~20 Hz, interpolation client).
  Reconnexion d'un joueur qui recharge la page (même pseudo → reprend sa place). Si l'hôte part : partie terminée proprement.
- Lobby : « Créer » → code 4 lettres + QR code (lib qrcode JS) du lien `?r=CODE` ; « Rejoindre » → saisir code ou scanner.
  Pseudo + couleur/avatar, liste des joueurs, hôte choisit le mode : Soirée (enchaînement de N jeux, classement général) ou un jeu.
- Points : chaque jeu rend un classement → points (1er 10, 2e 7, 3e 5, 4e 3, autres 1), podium animé entre les jeux.
- Jeux (originaux, aucun nom/visuel de jeux existants) :
  1. Cartes « Couleurs folles » : défausse par couleur/chiffre, cartes +2, inverser, passer, joker, +4 ; main privée sur chaque téléphone ;
     bouton « Dernière ! » quand il reste une carte (sinon +2 si un autre le signale).
  2. Course « Turbo Galets » : karts 3D (Three.js r128) circuits (3), 3 tours, boîtes d'objets (turbo, banane-flaque, carapace-missile
     originaux), dérapage, direction tactile (gauche/droite + accélérer auto) ou inclinaison (DeviceOrientation, permission iOS sur clic).
  3. Action « Réflexes » : duel de rapidité (taper au signal, faux départ pénalisé), 5 manches.
  4. Action « Arène » : sumo top-down, se pousser hors d'une plateforme qui rétrécit.
  5. Aventure « Chasse au trésor » : course top-down dans un donjon, pièces, pièges, 90 s.
  6. Parcours d'obstacles « Grand Parcours » (3D) : course jusqu'à l'arrivée avec sauts, plateformes mobiles, pièges
     (marteaux, trappes, rouleaux), on peut pousser les autres ; manches éliminatoires.
  7. Pack de mini-jeux de fête courts (30–60 s, style party, originaux) : ~8 jeux (ex. Patate chaude, Pêche aux pièces,
     Bombe à retardement, Mémoire de couleurs, Tir aux ballons, Plateforme qui s'effondre, Course de pouces, Vrai-faux rythme).
- Skins : pseudo + personnage (12 skins originaux), 2D (SVG) et 3D (skins.js makeSkin3D).
- Thèmes de carte choisis dans le lobby : Noël, Printemps, Forêt, Plage, Halloween, Espace, Aléatoire (themes.js).
- Tech : HTML/CSS/JS en scripts simples, sans build, un dossier `site/` publiable tel quel sur GitHub Pages. Interface en français,
  grands boutons, plein écran, safe-area, mode portrait (paysage pour la course).
- Tests : bot/clients simulés dans plusieurs onglets ; logique de jeu pure testable dans Node.

## Modes et progression (mise à jour)
Inspirations de genre (aucun nom, personnage, visuel ni mini-jeu copié) : jeux de plateau de fête entre mini-jeux,
packs de jeux pour téléphones « l'écran partagé + manettes », collections de micro-jeux de 5 secondes.
- **Plateau** (`js/plateau.js` logique pure, `js/board-ui.js` affichage) : avant chaque mini-jeu, tout le monde lance son dé
  en même temps (pas d'attente tour par tour), puis les pions avancent un par un, le dernier du classement d'abord.
  Cases bleues (+3), rouges (−3), événements (trésor, collecte, taxe, échange, coup de vent + un événement propre au plateau),
  coffres à objets (Dé double, Turbo +3, Aimant −5 au plus riche). Étoile à acheter (15 pièces en 5 tours, 20 au-delà) en
  passant dessus, elle se déplace ensuite. Mini-jeux → pièces (10/6/4/2/1). Fin : 3 étoiles bonus (mini-jeux gagnés, pièces
  gagnées, cases parcourues), classement étoiles puis pièces. 3 plateaux : Île Bonbon, Fête foraine, Base lunaire (trous de ver).
- **Équipes** (soirée) : Soleil contre Menthe, choisies dans le salon ; points d'équipe ramenés à la taille de la plus grande équipe.
- **Grand écran** : l'appareil de l'hôte (télé, PC) peut ne pas jouer ; il affiche le plateau, les intros, les podiums et,
  pendant les jeux, la vue d'un joueur (◀ ▶ pour changer). Les retardataires regardent la partie de la même façon.
- **Prêt !** : l'intro (7 s) se termine dès que tous les joueurs ont appuyé sur « Prêt ! ».
- **Éclair** : 10 micro-défis de 3 à 6 s (10 types), les 3 derniers comptent double.
- **Trophées** (`js/trophees.js`, `localStorage['fdp-stats']`) : 14 badges, chacun débloque un chapeau (Skins.HATS) affiché
  sur l'avatar chez tous les joueurs. Rien ne quitte le téléphone ; le mode test (`?dev=`) ne compte pas.

## Non-buts
Comptes, classement en ligne, chat vocal, plus de 8 joueurs.
