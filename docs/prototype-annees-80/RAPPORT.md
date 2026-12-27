# Étape 5 : prototype graphique des années 1980

26 décembre 2026, publié le 27 décembre à la demande de l'utilisateur. Visible seulement avec `?proto=costa-80`.

Le « boulevard des Alizés », rue de bord de mer de San Aurelio (Costa Lumbre, 1986). Il sert à décider de la direction artistique avant de construire une vraie région.

**Le voir** : ouvrir la page du jeu avec `gtc/?proto=costa-80` (17 h 45) ou `gtc/?proto=costa-80&heure=22`. On s'y promène vraiment. Sans ce paramètre, rien n'est chargé et rien ne change. Le prototype n'écrit jamais dans la sauvegarde du joueur.

## Captures

Prises dans le jeu, moteur et éclairages réels, sans retouche ; converties en JPEG. L'interface est cachée, sauf sur la dernière.

| Fichier | Vue |
|---|---|
| `01-generale-17h45.jpg` | la rue, 17 h 45 |
| `02-generale-22h.jpg` | même cadrage, 22 h |
| `03-facade-motel.jpg` | motel et atelier radio |
| `04-epicerie.jpg` | épicerie |
| `05-vehicule.jpg` | berline |
| `06-trois-passants.jpg` | les trois passants |
| `07-visages.jpg` | visages de près |
| `08-materiaux.jpg` | carrelage, enduit, vitrine, trottoir |
| `09-facades-22h.jpg` | façades la nuit |
| `10-epicerie-22h.jpg` | épicerie la nuit |
| `11-en-jeu.jpg` | avec l'interface du jeu |

## Ce qui est montré

- **Motel Le Pélican** : stuc rose, coursives, ailerons, enseigne verticale et néon.
- **Ondes & Images**, atelier radio-télé : béton, brise-soleil, claustras, mur de téléviseurs.
- **Laverie du Quai** : carrelage vert, caisson lumineux, volets, climatiseur.
- **Épicerie Marisol** : enduit jaune, store rayé, étals, armoire froide, caisse. C'est elle qui pourra devenir visitable.
- **Berline Ministre 8** : trois volumes, quatre phares carrés, pare-chocs chromés, joncs, enjoliveurs. Marque inventée. Toute la circulation l'utilise, en teintes passées.
- **Trois passants** : retraité en guayabera, employée en chemisier et jupe droite, livreur à casquette avec son cageot. Têtes plus petites, nez et orbites modelés. Aucun téléphone de poche. Les autres passants suivent la même garde-robe.
- **Deux ambiances** : même décor, seule l'heure change. Les néons et les lampes sont des surfaces lumineuses et des halos peints, sans vraie lampe ajoutée.

## Comment c'est fait

Réutilisé : moteur et chargement par étapes, régions, ciel et ombres, sols et vitrines de la norme graphique, squelettes et gestes des passants, conduite et circulation.

Fichiers créés :

| Fichier | Rôle |
|---|---|
| `js/prototype.js` | lit `?proto=` |
| `js/regions/costa-80.js` | plan, heure, teintes, ambiance |
| `js/3d/kit-rue.js` | matières, façades, enseignes, mobilier, végétation : réutilisable, une palette par époque |
| `js/3d/epoque-80.js` | véhicule, vêtements, visages, objets et vitrines de l'époque |
| `js/3d/costa-80.js` | assemble la rue |
| `js/3d/outils.js` | outils de modelage sortis de `monde.js` |
| `tests/gtc-prototype.test.js`, `tests/gtc-prototype.e2e.js` | essais |

Fichiers modifiés : `core.js` (partie sans sauvegarde), `m2-ville.js`, `m4-action.js`, `m6-empire.js`, `m9-rue.js` (carrefours en mer), `ui.js`, `index.html`, `3d/ciel.js`, `3d/monde.js`, `3d/norme.js`, `3d/persos.js`, `3d/vehicules.js`, `3d/chantier.js`, `types/gtc.d.ts`, `tools/navigateur.js`.

## Mesures

Relevées dans Chrome, en rendu logiciel. **Aucune vitesse n'a été mesurée**, sur aucune machine.

| | Qualité moyenne, PC | Téléphone simulé, qualité basse |
|---|---|---|
| Textures du décor (budget 60 Mo) | 49,9 Mo | 21,9 Mo |
| Toutes les textures | 90 Mo | 38 Mo |
| Appels de dessin (budget 140) | 45 à 54 | 49 |
| Triangles (budget 350 000) | 175 000 à 296 000 | 196 000 à 229 000 |

- Les textures du décor sont toutes rendues en quittant la région, et la mémoire ne grossit pas au retour.
- Port-Lagune et le prototype ne sont jamais en mémoire ensemble.
- Les chiffres de mémoire sont calculés à partir de ce que la page envoie à la carte graphique, pas lus dans la carte.
- Sur les captures : pixels brûlés, 0,1 % au plus ; pixels très saturés, 0,1 % au plus.

## Essais

- **Suite automatique : 85 suites, 1 372 vérifications, tout est vert** (dont 7 vérifications nouvelles pour le prototype et la relecture TypeScript).
- **Port-Lagune inchangée** : décor identique (139 géométries et toutes les images), comportement identique sur 17 empreintes (solo, coop, anciennes sauvegardes).
- **Prototype dans Chrome** : 17 h 45, 22 h, téléphone simulé, départ vers Port-Lagune et retour, sauvegarde intacte, jeu normal sans aucun fichier du prototype : réussis.
- **Essais navigateur existants, sans la carte graphique.** 5 suites passent en entier : sauvegarde, bibliothèques locales, mise en scène, usine, première mission. Les autres ont des échecs dans ce mode très lent, où leurs délais ne conviennent pas. Les mêmes ont donc été rejoués sur la version publiée :

| Essai | Version publiée | Cette branche |
|---|---|---|
| `gtc-chargement` : demarrage, flux, teleport, voyage | échec | échec |
| `gtc-memoire` : regions, lieux, perte, flux, telephone | échec | échec |
| `gtc-regions` : telephone, coop, coupure | échec | échec |
| `gtc3d` souris, `gtc-croise` adeux, `gtc-son` rue, `gtc-telephone` | échec | échec |
| `gtc-norme` zone | réussi 2 fois sur 4 | réussi 1 fois sur 3 |
| `gtc-croise` camera | réussi 1 fois sur 4 | réussi 1 fois sur 3 |
| `gtc3d` coop | réussi (1 seul passage) | réussi 1 fois sur 2 |

`gtc-norme` et `gtc-croise` échouent avec les mêmes messages sur les deux versions. Aucune régression trouvée ; mais ces suites ne valident pas vraiment dans ce mode. **À rejouer en mode normal : pas encore fait.** Les autres échecs communs n'ont pas toujours le même message d'une version à l'autre.

- Mémoire, vérifiée à part : quatre allers-retours entre régions, mêmes textures à chaque retour (78, 291,3 Mo) sur les deux versions.
- Une image ordinaire de Port-Lagune coûte le même temps qu'avant, à la précision de la mesure (rendu logiciel, comparaison seulement).
- Défaut ancien trouvé et corrigé : une erreur `WebGLProgram` au changement de région quand le navigateur n'a pas la compilation parallèle (`chantier.js`).

## Limites

- Aucune mesure de fluidité, aucun essai de cette étape sur carte graphique ni sur vrai téléphone.
- Le joueur garde ses vêtements actuels et l'interface moderne, téléphone compris.
- Une seule rue finie ; les immeubles autour sont des fonds simplifiés, avec des vitrines communes.
- Un seul modèle de voiture : répété, il se remarque.
- De très près, les mains restent simples et les visages peu expressifs.
- Les petits fichiers de plus dans le jeu normal : `outils.js` (déplacé, pas ajouté) et `prototype.js`.

## À améliorer avant d'étendre

1. Deux ou trois autres véhicules : break, camionnette, taxi.
2. Tenue du joueur et interface d'époque.
3. Mains et expressions, si l'on joue à la première personne.
4. Mesurer la fluidité sur les machines visées.
5. Vérifier juridiquement les noms Costa Lumbre et San Aurelio.
