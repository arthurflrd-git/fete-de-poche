# Grand Thune City : vision

Où va le jeu, et dans quel ordre. Le contrat technique de la 3D reste `docs/2026-12-25-gtc-3d-design.md`.

## Cap
Une simulation de vie criminelle et d'empire en ville ouverte, crédible mais arcade : plusieurs régions et villes, vue à la première ou à la troisième personne, commerces visitables, un empire qui passe d'une génération à l'autre, des années 1970 à 2080 (futur cyberpunk, mégacorporations).

Le jeu reste original : ni nom, ni lieu, ni personnage, ni mission, ni interface, ni musique d'un jeu existant, ni marque réelle. « Costa Lumbre » (grande métropole : San Aurelio) est le nom de travail de la première région.

## Image
- Viser le réalisme : proportions, matériaux usés, lumière naturelle, couleurs moins saturées. Première référence : un quartier commerçant populaire de Costa Lumbre dans les années 1980, à l'architecture inspirée de Miami.
- Limite connue : le jeu tourne dans un navigateur, sur téléphone et sur GeForce GT 710. Le photoréalisme complet n'y est pas atteignable ; on s'en approche par paliers de qualité, sans perdre la fluidité (53 images/s ou plus en moyen sur GT 710).

## Ce qui existe déjà
- Prototype d'une rue de Costa Lumbre en 1986, à valider sur images : `docs/prototype-annees-80/RAPPORT.md`.

| Vision | Aujourd'hui | Manque |
|---|---|---|
| Plusieurs régions | Port-Lagune et l'île Bigorne (`m8-large.js`, `3d/ile.js` : tuiles à part) | une seule région annexe possible, pas de liste |
| 1re / 3e personne | 3e personne à pied, vue capot en voiture | 1re personne à pied |
| Commerces | vitrines peintes ; 4 façades achetables ; braquages ; friperie par menu | entrer dans les commerces |
| Exploitation | niveaux de façade, comptable, salaires, blanchiment | horaires, stocks, clients |
| Intérieurs | usines et défense en 3D (`3d/usine.js`) | intérieurs où l'on marche |
| Époques | heure et jour | année, variantes par époque |
| Générations | rien | tout |

## Principes
- La simulation reste sans affichage ; sauvegardes `beton.*` lisibles, coop et fonctions existantes conservées.
- Un commerce est une **fiche de données** (type, plan, meubles, employés, horaires, stock, époque), pas du code sur mesure. Trois niveaux : complet, modulaire, simplifié.
- Une époque est un **jeu de variantes** (véhicules, tenues, enseignes, mobilier, radios) appliqué à une région.
- Intérieur séparé de la rue : la ville n'est plus dessinée quand on est dedans, ce qui laisse de la marge pour le détail.

## Étapes
1. **Rue de référence** : un petit quartier de Costa Lumbre dans les années 1980, une épicerie complète, la vue à la première personne à pied.
2. **Commerces modulaires** : laverie, restaurant, bar, salon de coiffure, garage ; ceux de Port-Lagune s'ouvrent aussi.
3. **Exploitation** : achat, employés, horaires, stocks, clients, reliés au blanchiment existant.
4. **Costa Lumbre complète** : quartiers, trafic, missions, concession et discothèque.
5. **Époques et générations** : passage du temps, héritage de l'empire.
6. **Autres villes et États**, puis le futur cyberpunk.

Chaque étape est jouable, testée et mesurée avant la suivante.
