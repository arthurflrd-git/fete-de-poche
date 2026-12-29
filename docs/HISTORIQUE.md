# Historique

## Grand Thune City : voitures, personnages, arbres, ponts et conduite (publié le 29 décembre 2026)

- 13 carrosseries de voitures redessinées ; personnages à partir de modèles libres MakeHuman (CC0) ; végétation en volume avec de vraies feuilles (CC0).
- Les ponts-routes se prennent en voiture et à pied ; piles, talus, glissières, arbres, poteaux et montagnes sont solides.
- Conduite et marche refaites ; au tactile la voiture accélère seule et une aide garde sur la route.
- Limites : camions, motos et bateaux inchangés ; animations peu changées ; freinage plus long qu’avant ; jamais essayé sur un vrai téléphone.

## Grand Thune City : rendu plus réaliste (publié le 28 décembre 2026)

- Ciel, soleil, ombres et mer refaits ; fin des teintes rose et violet.
- Grand monde : façades en relief, vitrines, bitume, autoroutes en béton, arbres à feuillage, montagnes, plages.
- Voitures aux couleurs de série, vitres et phares retravaillés, habitacle refait, caméra de poursuite resserrée.
- Limites : reste loin d’un gros jeu sur console ; formes des voitures et personnages peu changés ; fluidité jamais mesurée sur un vrai appareil ; les centres denses dépassent le budget d’affichage.

## Grand Thune City : le grand monde et ses 10 villes (publié le 28 décembre 2026)

- Écran titre : bouton « Les 10 villes », avec la carte du monde et une vue réelle de chaque ville.
- Grand Thune City, Vice Bay, Neo Kyoto, Redstone City, Steelport, Eastbridge, Pinecrest, Riverview, Port Santos et Oceanview, reliées par autoroute sans chargement ; ferry depuis Port-Lagune.
- Vue conducteur avec habitacle, nouveaux modèles de voitures dans le grand monde. Port-Lagune, ses missions et les sauvegardes sont gardés.
- Limites : pas d’histoire ni de missions propres aux nouvelles villes ; jamais essayé sur un vrai téléphone ; plus d’appels de dessin que prévu dans les centres.

## Grand Thune City : personnages, plantes et véhicules plus réalistes (étape 5b, publié le 27 décembre 2026)

- Tout le jeu : visages, mains, vêtements et démarche refaits ; arbres, palmiers, mobilier, chiens et chats plus naturels ; peinture, vitres, roues et usure des véhicules.
- La rue des années 80 garde ses façades, ses couleurs et la Ministre 8, affinée.
- Règles, missions, argent, coop et sauvegardes : rien ne change.
- Avant et après, mesures, limites : `docs/prototype-annees-80/RAPPORT.md`, partie « Étape 5b ».

## Grand Thune City : prototype graphique des années 1980 (étape 5, publié le 27 décembre 2026)

- Une rue de bord de mer en 1986, à voir avec `gtc/?proto=costa-80` : quatre façades, une berline, trois passants, à 17 h 45 et 22 h.
- Le jeu normal ne la charge pas. Port-Lagune et les sauvegardes ne changent pas.
- Corrigé au passage : une erreur au changement de région sur les navigateurs sans compilation parallèle.
- Captures, mesures et limites : `docs/prototype-annees-80/RAPPORT.md`. Essais : `tests/gtc-prototype.*`.

## Grand Thune City : bourse et livreur rééquilibrés (publié le 26 décembre 2026)

- Bourse : un cours bas peut encore baisser. Plus aucune stratégie connue ne gagne à coup sûr. 100 000 € au plus par entreprise.
- Livreur : ses ventes font baisser le cours, comme toutes les autres ventes.
- Argent, actions et sauvegardes gardés tels quels, même au-delà du plafond.
- Détail et mesures : `docs/ECONOMIE.md`. Essais : `tests/gtc-economie.test.js` (robots).

## Grand Thune City : fondations (étape 4, publié le 26 décembre 2026)

- Si la partie ne peut pas être sauvegardée, une alerte le dit clairement et reste affichée. Quitter demande alors une confirmation.
- Une partie abîmée n'est plus écrasée : elle est mise de côté, et une copie de secours est proposée.
- Téléphone : deux fois moins de mémoire graphique (251 → 131 Mo), même aspect.
- Moteur prêt pour une deuxième ville : genre, gang et époque de chaque région, grandes villes, GPS longue distance. Port-Lagune ne change pas.
- Essai de la version locale sur un vrai téléphone : `docs/ESSAI-TELEPHONE.md`.
- Mode d'emploi : `docs/TECHNIQUE.md`, `docs/REGIONS.md`. Essais : `tests/gtc-sauvegarde.*`, `tests/gtc-telephone.e2e.js`.

## Grand Thune City : sécurisation technique (publié le 26 décembre 2026)

- three.js, PeerJS, qrcodejs et les polices sont servis par le site, mêmes versions, licences jointes. Seule la mise en relation de la coopération passe encore par internet.
- Le code des règles est relu automatiquement par TypeScript, sans conversion : `npm run types`.
- La page utilise environ deux fois moins de mémoire vive. Mêmes images, même jeu, mêmes sauvegardes.
- Mode d'emploi et mesures : `docs/TECHNIQUE.md`. Essais : `tests/gtc-lib.test.js`, `tests/gtc-types.test.js`, `tests/gtc-local.e2e.js`, `tests/gtc-memoire.e2e.js`.

## Grand Thune City : chargement progressif (publié le 26 décembre 2026)

- La ville se construit par morceaux, le quartier du joueur d'abord ; la page ne se fige plus au démarrage.
- On joue plus tôt, le reste arrive en jouant. Même ville, mêmes images.
- Changer de qualité ne fige plus le jeu : un court écran de chargement s'affiche.
- Mode d'emploi et mesures : `docs/CHARGEMENT.md`. Essais : `tests/gtc-chargement.test.js`, `tests/gtc-chargement.e2e.js`.

## Grand Thune City : système de régions (publié le 26 décembre 2026)

- Port-Lagune devient la première région d'un jeu qui peut en avoir plusieurs ; rien ne change à l'écran.
- Une seule région en mémoire, chargée et libérée proprement. Voyages prévus par autoroute, tunnel, train ou ferry.
- Les anciennes sauvegardes s'ouvrent telles quelles ; la région est maintenant notée dans la partie.
- Mode d'emploi : `docs/REGIONS.md`. Essais : `tests/gtc-regions.test.js`, `tests/gtc-regions.e2e.js`.

## Grand Thune City : norme graphique réaliste (publié le 26 décembre 2026)

- Essai sur deux îlots de Port-Lagune (laverie, bureau de change) : façades en relief et usées, vitrines à vraie profondeur, bitume et trottoirs patinés, enseignes sobres, couleurs moins saturées.
- Dans cette zone, les objets géants des toits (machine à laver, pièces d'or) laissent place à des toits ordinaires.
- Le reste de la ville garde son rendu ; `?norme=0` le rétablit partout. Règles et mesures : `docs/NORME-GRAPHIQUE.md`.

## 26 décembre 2026 : Grand Thune City en 3D

- **Vraie 3D** : ville, véhicules et habitants originaux, caméra derrière le personnage. L'ancienne vue de dessus reste dans les options et sert de secours sans WebGL.
- **Commandes** : souris pour regarder, clic droit pour viser, V pour la caméra, Ctrl, X ou double Sprint pour rouler ; au doigt, glisser pour regarder.
- **Contenu** : actes IV et V (30 missions en tout avec l'île, 2 fins), 8 rencontres de rue, 5 activités, 2 armes, 34 succès. Le pourcentage de progression des anciennes parties baisse, car il y a plus à faire.
- **Son** : 6 radios, moteurs par véhicule, volumes réglables. Radio Mouette passe du reggae à l'électro-latine ; Béton 8-Bit devient Béton Brut (hip-hop).
- **Île Bigorne** : village, plage, piste et observatoire ; deux engins volants, parachute, 12 tremplins, 3 activités et 3 missions.
- **Rue** : feux et priorités respectés par le trafic, passants à toute heure, marché, concert, livreurs, chiens et chats.
- **Mise en scène** : dialogues filmés, garde-robe (59 articles), mode photo (6 filtres, 10 défis ; l'image reste sur l'appareil).
- **Usine et plan de défense en 3D** : mêmes règles. Au doigt, un doigt déplace la machine tenue et la pose se fait au lever ; deux doigts déplacent la vue.
- **Début de partie** : voiture et tremplin dès les premières secondes, bandeau « À suivre », suggestions désactivables, police plus douce jusqu'à la fin de la mission 2. Le tutoriel est plus long qu'avant.
- **Coop** : seules les valeurs changées sont envoyées, environ 35 Ko/s par invité au lieu de 125.
- **Corrigé** : hôte de coop figé en changeant d'onglet, voiture bloquée par une autre, courses trop dures.
- Conception : `docs/2026-12-25-gtc-3d-design.md`. Photos : `tools/photo-gtc.js`. Essais : `tests/gtc3d.e2e.js` (`--ips` pour la fluidité).

## 25 décembre 2026 : robots et lisibilité

- **La Couronne** : robots rééquilibrés. « Facile » finissait toujours dernier et « Fort » gagnait près de neuf parties sur dix.
- **Grand Parcours** : « Fort » n'était pas meilleur que « Normal » ; les trois niveaux sont maintenant dans l'ordre. Texte « Pousser » lisible.
- **Turbo Galets** : en portrait, la jauge du mini-turbo passe sous la carte et ne couvre plus les options.
- **Petit écran à 8 joueurs** : dans Cache-Cache et Plateformes qui fondent, les bandeaux de gauche se placent sous les scores ; dans Grand Parcours, les messages passent au-dessus des boutons.
- **Textes plus lisibles** : « Ramasser » tient dans son bouton (boules de neige), « Gadget » est net (Turbo Baston), et les aides des jeux 2D sont en blanc.

## 25 décembre 2026 : La Lave Monte

- **Nouveau jeu** : une montagne de blocs que la lave noie étage par étage, et des blocs qui tremblent avant de s'effondrer. On grimpe et on pousse les autres.
- Toucher la lave fait rebondir une fois ; la deuxième fois, on devient fantôme. Le fantôme fait « Bouh ! » et revient avec 3 âmes, ou aussitôt s'il fait tomber quelqu'un.
- Quatre montagnes (pyramide, aiguilles, colimaçon à ressorts, deux pics), des cristaux à +2, +5 par adversaire tombé dans la lave et +5 aux survivants.
- Le sommet garde toujours assez de blocs pour finir la manche.
- Kit 3D : le texte du deuxième bouton est plus lisible dans tous les jeux.

## 25 décembre 2026 : Pirates !

- **Nouveau jeu** : chacun son bateau et son port. On repêche des trésors, on les rapporte pour marquer.
- Les canons tirent tout seuls quand un adversaire est sur le côté. Trois impacts font couler le bateau : son butin flotte, ses points marqués restent, retour au port 2 secondes plus tard.
- Un seul bouton, « Éperon » : une pointe de vitesse qui fait un trou et tomber un trésor.
- Quatre mers (archipel, grand tourbillon, baie du kraken, mer des courants), un galion chargé de trésors, trois bonus (vent arrière, double canon, coque blindée).
- Réglages issus de mesures : les canons ratent exprès une partie de leurs tirs, et le premier au score voit sa tête mise à prix.

## 24 décembre 2026 : La Couronne

- **Nouveau jeu** : une seule couronne. La porter rapporte 1 point par seconde ; un bond sur le roi la vole.
- Un seul bouton : « Bond », qui devient « Onde » pour le roi. La couronne grossit et ralentit le roi, le projecteur double les points.
- Quatre arènes en relief (cour du château, jardin royal, remparts du ciel, grand manège), trois bonus (bottes, super bond, colle).
- On ne tombe jamais dans le vide en marchant ni en bondissant : seule l'onde du roi y envoie, avec retour en jeu 2 secondes plus tard.

## 24 décembre 2026 : Cache-Cache Objets

- **Nouveau jeu** : les cachés se déguisent en objets du décor, les chercheurs les cherchent au marteau. Frapper un vrai objet le casse et coûte 1 point.
- Trois décors (salon, supérette, jardin), 24 objets, étoiles, « Pouet », éternuements et radar. Un caché trouvé devient chercheur : personne n'attend.
- Le téléphone d'un chercheur ou d'un spectateur ne reçoit jamais qui est caché où.

## 24 décembre 2026 : Motos Fluo remplace Traînées lumineuses

- L'ancien jeu en 2D était difficile à prendre en main (gauche et droite inversées une fois sur deux) et faisait attendre les éliminés.
- **Motos Fluo** le remplace, en 3D : la moto va où on pousse le joystick, un seul bouton « Saut », retour en piste 2 secondes après une chute.
- Quatre pistes (vélodrome, portails, flipper, cratère), trois bonus (traînée géante, fantôme, gomme), points doublés et piste qui rétrécit dans les 20 dernières secondes.
- Réglages issus de mesures : sa propre traînée est sans danger, et une traînée ne fait tomber que 0,35 seconde après le passage de la moto.
- Le jeu est de retour dans les soirées.

## 24 décembre 2026 : le grand catalogue

- **17 nouveaux jeux** : Cuisine Panique, Caddie Derby, Chute Libre, Déménageurs du Chaos, Pingouins en Furie, Braquage de Bonbons, Turbo Baston,
  Bombe Minute, Golf de l'Impossible, Dessine-moi ça !, L'Intrus, Qui ferait ça ?, Saboteur Express, Mime en Folie, Bastion de Poche,
  Nuit des Relais, Opération Minuit.
- **Accueil** : bibliothèque illustrée avec filtres et fiche de présentation pour chaque jeu.
- **Soirée** : 3, 5, 8, 12 jeux ou tous, au hasard ou à la carte, catégories Chaos, Défi et Ensemble, podium final et film de la soirée.
- **Vrais jeux coopératifs** : étoiles d'équipe, mêmes points pour tous, pas de classement individuel.
- **Salon** : bouton « Prêt », aperçu de ce que prépare l'hôte, couleurs toujours différentes, menu de l'hôte en jeu (passer, revenir au salon).
- **Règles illustrées** avant chaque jeu.
- **Absents** : pilote automatique après 4 secondes, place retrouvée au retour.
- **Chargement** : le code d'un jeu n'est téléchargé qu'au moment de jouer.
- **Menu « Mes jeux »** centralisé dans un seul fichier, partagé avec Forge.
- **Outils** : tests en parallèle, test réseau réel, photos automatiques de téléphone.

## 24 décembre 2026 : refonte 3D

Voir [2026-12-24-refonte-3d-design.md](2026-12-24-refonte-3d-design.md).
