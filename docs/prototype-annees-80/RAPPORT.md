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

# Étape 5b : harmonisation visuelle

27 décembre 2026, branche `gtc-etape-5b-harmonisation`, publiée le même jour à la demande de l'utilisateur.

But : que personnages, végétation, mobilier et véhicules aient le même niveau de réalisme que les façades. À la demande de l'utilisateur, tout sert aussi à Port-Lagune, pas seulement au prototype.

## Avant et après

Dossier `harmonisation/`, mêmes cadrages, moteur du jeu, sans retouche. « Avant » = version publiée.

| Vue | Avant | Après |
|---|---|---|
| 1. La rue | `1-rue-avant.jpg` | `1-rue-apres.jpg` |
| 2. Personnages | `2-personnages-avant.jpg`, `2-visages-avant.jpg` | `2-personnages-apres.jpg`, `2-visages-apres.jpg` |
| 3. Palmiers et végétation | `3-vegetation-avant.jpg`, `3-palmes-avant.jpg` | `3-vegetation-apres.jpg`, `3-palmes-apres.jpg` |
| 4. Ministre 8 | `4-ministre-8-avant.jpg` | `4-ministre-8-apres.jpg` |
| 5. Générale, 17 h 45 | `5-generale-17h45-avant.jpg` | `5-generale-17h45-apres.jpg` |
| 6. Générale, 22 h | `6-generale-22h-avant.jpg` | `6-generale-22h-apres.jpg` |
| Port-Lagune, en jeu | | `7-port-lagune-parc.jpg`, `7-port-lagune-rue.jpg` |

## Ce qui a changé

**Personnages** (`3d/corps.js` nouveau, `3d/persos.js`, `3d/epoque-80.js`)
- Six visages modelés, dont deux âgés : paupières, nez, lèvres, oreilles creusées. Têtes plus petites, mains à cinq doigts.
- Tissus : plis aux coudes, genoux et taille, coutures, boutons, poches, toile de jean, cuir. Chaussures à semelle et lacets.
- Âge, corpulence, voûte du dos, barbe et teintes tirés par personne. Couleurs plus passées.
- Marche : avant-bras en retard sur le bras, pas asymétriques, tête stable, clignement des yeux.

**Végétation et mobilier** (`3d/kit-rue.js`, `3d/costa-80.js`, `3d/mobilier.js`)
- Rue 80 : cocotier, palmier à jupe sèche, palmier royal ; troncs courbés et annelés, palmes irrégulières, plantes variées.
- Bancs à lattes, corbeilles, lampadaires, parcmètres, abribus, distributeurs, parasols refaits.
- Port-Lagune : arbres, haies, massifs et mobilier repris ; pelouse moins verte ; chiens et chats en volumes anatomiques ; clients des vitrines redessinés.

**Véhicules** (`3d/vehicules.js`, `3d/epoque-80.js`)
- Matières communes à toute la flotte : vernis, chrome, pneus sculptés, vitres qui laissent deviner l'habitacle, optiques, usure légère propre à chaque voiture.
- Ministre 8 gardée et affinée : épaule, capot, pare-chocs, optiques, serrures, trappe, plaque.
- Méthode réutilisable en tête de `vehicules.js`. Aucun nouveau modèle.
- Une version de loin se fabrique toute seule : une Ministre 8 passe d'environ 6 060 à 1 730 triangles au-delà de 32 m.

Façades, palette, ambiances de 17 h 45 et de 22 h, régions et époques : inchangées.

## Mesures

Rendu logiciel. **Aucune fluidité mesurée** ; la GT 710 n'a pas été testée, comme demandé.

| Prototype | Avant | Après | Budget |
|---|---|---|---|
| Textures du décor, PC | 49,9 Mo | 55,6 Mo | 60 Mo |
| Textures du décor, téléphone simulé | 21,9 Mo | 22,3 Mo | |
| Toutes les textures, PC | 90 Mo | 101 Mo | |
| Appels de dessin | 42 à 52 | 54 à 63 | 140 |
| Triangles | 218 000 à 248 000 | 240 000 à 320 000 | 350 000 |

Augmentation des textures : visages, plis de tissu, feuillages et écorces. Elle reste sous le budget.

**Port-Lagune, en jeu** : 114 à 143 appels et 264 000 à 355 000 triangles selon l'endroit (budget 180 et 350 000 ; une vue dépasse de 1,5 %). Au même point, une image coûte plus cher en rendu logiciel : 263 ms contre 233 ms, surtout les arbres et le mobilier (72 ms contre 58 ms). Ces valeurs varient de 30 % d'un passage à l'autre avec la circulation : c'est un ordre de grandeur, pas une fluidité.

Pour compenser : version de loin des véhicules, lampadaires simplifiés plus tôt, arbres allégés, et maillages refaits un par image au changement de qualité.

## Essais

- **Suite automatique : 85 suites, 1 372 vérifications, tout est vert.**
- **Comportement du jeu** : 17 empreintes (solo, coop, anciennes sauvegardes), 0 différence. Aucun fichier de règles n'a changé.
- **Navigateur, réussis** : prototype (PC, téléphone simulé, départ et retour, jeu normal), mise en scène et garde-robe, usine, bibliothèques locales, commandes à la souris et au doigt, vue 2D (`gtc3d`, sauf sa partie coop, coupée par le délai).
- **Fuites** : au retour dans une région, textures, géométries, programmes et mémoire ne grossissent pas (`gtc-regions` cycles, 2 allers-retours).
- **Aucune régression trouvée.** Ce qui échoue, dans ce mode très lent, échoue aussi sur la version publiée :

| Essai | Version publiée | Cette branche |
|---|---|---|
| `gtc-regions` cycles, image au retour | échec (écart 8,3) | échec (8,2 et 8,6) : même ville, ciel différent |
| `gtc-chargement` qualite | échec | échec |
| `gtc-sauvegarde` | 2 essais réussis sur 6 | 4 sur 6 ; en cumulant deux passages, 5 sur 6 : manque « bloque » |
| `gtc-regions` coop, `gtc-croise` adeux | échec (relevé de l'étape 5) | échec |
| `gtc-memoire` regions | échec (relevé de l'étape 5) | mémoire correcte, puis échec sur un avertissement du rendu logiciel |
| `gtc-norme` zone | instable (relevé de l'étape 5) | échec, 1 passage |

Le blocage au passage en qualité haute, soupçonné d'abord, a été corrigé puis comparé : 1,14 s contre 1,23 s sur la version publiée.

À rejouer en mode normal, sur une vraie carte graphique : pas encore fait.

## Limites

- Aucun essai sur un vrai téléphone ni sur une vraie carte graphique.
- Partie à deux dans deux navigateurs : règles, sauvegarde, garde-robe et sous-titres vérifiés, mais pas un trajet complet entre régions à deux.
- Port-Lagune coûte plus cher qu'avant à dessiner (voir les mesures).
- Les enseignes et plusieurs façades de Port-Lagune restent colorées et plus simples que celles de la rue 80 : seuls les gens, le mobilier, les plantes et les véhicules ont été harmonisés.
- Clôtures non refaites ; l'abribus de Port-Lagune n'a reçu que des lattes.
- De très près, les cols et les cheveux restent un peu raides, et les visages peu expressifs.
- La nuit, une flaque de lumière passe parfois devant le bas d'une roue.
- Un seul modèle de voiture dans la rue 80.
