# Rapport : architecture du monde ouvert

Méthode : lecture du code et des documents, plus une mesure de taille sur `tests/gtc-sauvegardes-v1.json`. Je n'ai lancé ni jeu, ni essai, ni outil de mesure. Rien n'a été modifié.

Les chemins courts partent de `site/gtc/js/`. **[Lu]** = vu dans le code. **[Estimé]** = mon calcul ou mon jugement.

## Résumé
1. La base est saine : registre, voyage, sauvegarde et coop acceptent déjà une deuxième région.
2. Une nouvelle ville reste prisonnière de trois choses : le quadrillage, les noms de quartiers de Port-Lagune dans la 3D et le son, et des contenus « oui/non » aux coordonnées fixes.
3. Avant Costa Lumbre, il faut cinq petits chantiers, pas une refonte.
4. « Des dizaines de villes » complètes n'est pas réaliste. Viser 2 ou 3 villes complètes, 4 à 6 villes-étapes, et le reste en noms sur la carte.
5. En coop, garder le groupe ensemble. Des joueurs dans des régions différentes demanderaient de réécrire le moteur.

## 1. Constats [Lu]

**Ce qui marche**
- Identifiants uniques contrôlés (`regions.js:22-31`) et quatre types de liens (`regions.js:41-46`).
- Voyage atomique (`m11-voyage.js:73-82`).
- Région inconnue : retour à Port-Lagune sans perte (`core.js:244`).
- L'invité suit l'hôte (`m5-coop.js:500-507`).
- Les secteurs 3D savent se charger et se libérer (`3d/chantier.js:107-129`).

**Points de rupture**

| Sujet | Où | Effet |
|---|---|---|
| Ville carrée, rues tous les 14 | `regions.js:14,30`, `m2-ville.js:45` | pas de forme libre |
| Quadrillage supposé partout | `m2-ville.js:218` (trottoirs), `455-497` (voies), `733` (volant recalé à 90°) ; `m9-rue.js:29-43,239,290` ; `3d/monde.js:633,641` | ni courbe, ni diagonale, ni rue supprimée |
| Police tirée au hasard dans toute la ville | `m4-action.js:264-270` ; même méthode en `m4-action.js:672`, `m6-empire.js:266` et `657` | échecs en grande ville |
| GPS limité à 600 pas | `m2-ville.js:188` | trajets coupés au-delà d'environ 21 blocs de côté [Estimé] |
| Le `genre` d'un quartier est ignoré par la 3D et le son | `3d/monde.js:609,665-667`, `3d/mobilier.js:452-514`, `audio.js:860-887` | teinte absente, erreur probable |
| Décor lié à Port-Lagune | parc au bloc 3,3 (`monde.js:679`, `mobilier.js:504`), avenue 4 et bord 8 (`mobilier.js:452`), boutiques par identifiant (`monde.js:869-872`) | décor non réutilisable tel quel |
| Systèmes « oui/non » à contenu unique | territoires `m6-empire.js:193,209,1044` ; billets `m6-empire.js:777-790` ; marchés et concerts `m9-rue.js:306,329` | les activer ailleurs prend les points de Port-Lagune |
| Bandes choisies par le genre du quartier | `m2-ville.js:561-563` | les Requins apparaîtraient à Costa Lumbre |
| Île unique, à l'est, quartier nommé `ile` | `m2-ville.js:61,95,182`, `m8-large.js:16-19` | pas un modèle d'archipel |
| GPS entre régions : liens directs seulement | `m11-voyage.js:25` | insuffisant dès trois régions |
| Fiche d'un lieu lointain : reconstruit toute la ville | `m2-ville.js:328-331` | bloque le chargement à la demande |
| Tutoriel lié à `pl1` | `core.js:206-215` | une partie neuve doit commencer à Port-Lagune |
| `horizon` absent des types | `types/gtc.d.ts:10-15` | refus probable à la vérification |

**Police en grande ville [Estimé]** : environ 13 % de réussite par essai à 8 blocs, 4 % à 16, 2 % à 24. Sur 60 essais, sans compter la ligne de vue, 10 % d'échecs à 16 blocs et 36 % à 24.

**Bord de Port-Lagune** : tout ce qui est hors carte est de l'eau, donc solide pour une voiture (`m2-ville.js:75-81`). Une autoroute « qui sort » demande un accès dans la carte. Le **ferry** est le premier lien le plus simple : il garde la voiture, et le port existe.

## 2. Organisation proposée

Trois fichiers par région, pour séparer ce qui est toujours là de ce qui se charge :

1. **Catalogue** (toujours chargé, 1 à 3 Ko) : nom, État, lieux, liens.
2. **Plan et contenu** : quartiers, missions, activités, territoires.
3. **Décor 3D**.

```js
// monde.js : catalogue
etat({ id: 'cote-sud', n: 'Côte-Sud', regions: ['vb'] });
region({ id: 'vb', etat: 'cote-sud', n: '…', rang: 'complete', NB: 14, style: 'cote-80',
  fichiers: ['regions/vb.js', '3d/regions/vb.js'],
  lieux: [{ id: 'vb_epi1', type: 'epicerie', q: 'vb_front', b: [2, 5], s: 1 }] });

// quartier
vb_front: { n: 'Front de mer', i: 0, genre: 'centre', style: 'deco-pastel', bandes: ['vb_x'] }

// bloc : seulement les exceptions, la graine fait le reste
blocs: { '2,5': { modele: 'commerces-bas', lieux: ['vb_epi1'] } }

// rues fermées et systèmes : des données, plus des « oui/non »
coupes: [[3, 4, 'e'], [3, 5, 'e']],
systemes: { territoires: { vb_front: { bloc: [2, 5], g: 'vb_x' } }, radars: [/* … */] }

// style d'époque
style({ id: 'cote-80', vehicules: {/* poids */}, tenues: [], enseignes: 'neon-80', radios: [], exclus: ['nft', 'crypto'] });
```

- **Identifiants** : préfixe de région (`vb_`), jamais renommés, jamais réutilisés. Prendre un code neutre dès maintenant : l'identifiant reste, seul le nom affiché change.
- **Époques** : `style` appartient à la région, avec une version possible plus tard dans `regions[id].ep`. Les identifiants de lieux ne changent pas d'une époque à l'autre.
- **À trancher par la personne** : Port-Lagune vend cryptos et NFT (`m3-eco.js:81`), Costa Lumbre est en 1980. Deux choix : une ville « restée en 1980 », ou un vrai saut dans le temps. Je conseille le premier pour commencer.

**Chargement à la demande**
- `deserialize` et `V.city()` sont immédiats (`core.js:246`, `m2-ville.js:39`). Il faut donc lire la région de la sauvegarde, charger ses fichiers, puis ouvrir la partie.
- Le chargeur reprend le `?v=` de la page : `tools/version.js` ne change que les pages HTML.
- En cas d'échec réseau, le joueur reste où il est.
- L'invité doit pouvoir attendre un fichier.

## 3. Génération et charge de contenu

- **À la main** : silhouette de la côte, 1 ou 2 axes célèbres, 5 à 10 lieux uniques, missions, noms, palette.
- **Par graine et règles** : remplissage des blocs, façades, arbres, mobilier, stationnement, toits.
- **Réseau, étape 1** : garder le quadrillage, ajouter des **rues coupées** et des blocs d'eau. Un carré de 14 creusé par la mer donne une longue bande côtière, sans toucher au « tout carré ».
- **Réseau, étape 2** (pas avant une troisième ville) : un vrai graphe de nœuds et de tronçons courbes, dont le quadrillage devient un cas particulier. L'île prouve que courbes et relief sont possibles (`m8-large.js:22-26`), mais avec un code à part.

**Charge réelle [Lu]** : le décor et l'île de Port-Lagune pèsent environ 450 Ko de source, et les missions citent plus de 70 lieux précis. Une ville complète est donc un très gros chantier.

| Rang | Contenu | Nombre réaliste [Estimé] |
|---|---|---|
| Complète | décor propre, histoire, territoires | 2 ou 3 |
| Étape | 5 à 6 blocs de côté, générée, 5 à 8 lieux, 2 ou 3 activités | 4 à 6 |
| Nom sur la carte | commerce, nouvelles, contrats à distance | autant qu'on veut |

## 4. Transports

| Moyen | Proposition |
|---|---|
| Ferry, train | existent ; à utiliser en premier |
| Autoroute, tunnel | existent ; décor d'entrée et écran court |
| Avion | nouveau type de lien, à pied, depuis un aéroport |
| Métro | dans une ville : fondu et déplacement entre stations, sans changer de région |

- **Sans couture entre villes : non.** Une seule région tient en mémoire. Mieux vaut masquer par une courte scène (tunnel, pont du ferry) pendant le chargement.
- La circulation ne traverse pas : elle repart de zéro, comme aujourd'hui.
- GPS : chercher le chemin dans le graphe des liens, puis viser le premier accès.

## 5. Persistance

**Tailles [Lu]** : 6 à 10 Ko par partie de référence. Le marché prend 4 à 4,6 Ko, dont 450 octets par quartier. Une machine d'usine prend environ 100 caractères, une case vide 5.

**Projection [Estimé]** : 25 à 30 Ko pour une grande usine pleine ; environ 1 Mo pour dix régions très équipées.

**Limite** : 5 Mio de localStorage par origine ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). Elle est partagée avec les autres jeux du site. Safari peut aussi tout effacer après sept jours d'usage sans visite.

La place n'est donc pas le premier mur. Les vrais risques :
- **Échec silencieux** : la sauvegarde automatique toutes les 4 s ignore son résultat (`ui.js:102`).
- **Réseau** : l'envoi lent contient toutes les propriétés, grilles comprises, toutes les 2 s (`m5-coop.js`, `slowSnap`).
- **Calcul** : toutes les usines, même lointaines, tournent quatre fois par seconde (`core.js:98-106`).

```js
regions: { vb: { vu: 12, parti: 15, t: 21840, ep: 0,
  rep: 4, q: { vb_front: { g: 'joueur' } }, com: { vb_epi1: { caisse: 320, stock: [12, 0, 5] } } } }
```

- N'enregistrer que les **écarts** par rapport à la fiche. Viser moins de 30 Ko par région hors usines.
- **Au retour** : une fonction `rattraper(st, id, secondes)` par système. Elle est plafonnée, calculée d'un coup et basée sur `st.t`. Garder les usines actuelles exactes tant qu'elles sont peu nombreuses.
- **Police** : les étoiles restent locales, le voyage étant déjà refusé si on est recherché. Plus tard, une « réputation policière » par État.
- **Ne jamais augmenter `VERSION`** : toute autre valeur est rejetée (`core.js:241`), et `load` renvoie alors « aucune partie ». Ajouter seulement des champs facultatifs.

## 6. Coop

Groupe ensemble, avec un accord ou un compte à rebours avant le départ.

Des régions séparées coûteraient cher :
- le moteur n'a qu'un plan et une taille en variables uniques (`m2-ville.js:8,37`) ;
- chaque changement jette le plan (`m2-ville.js:45`) et vide les calculs ;
- voitures, passants et étoiles sont communs.

L'hôte devrait simuler 2 à 4 rues complètes [Estimé]. C'est non, sauf réécriture. Un joueur seul dans un **intérieur** pendant que les autres sont dehors est en revanche raisonnable.

## 7. Étapes

**Avant la première nouvelle région**

| # | Étape | Effort | Risque | Fichiers | Essais |
|---|---|---|---|---|---|
| 1 | Alerte si la sauvegarde échoue ; copie de secours sous une **nouvelle** clé ; `horizon` dans les types | petit | faible | `ui.js`, `core.js`, `gtc.d.ts` | stockage plein simulé, anciennes sauvegardes |
| 2 | `genre` lu partout ; bandes par quartier ; territoires filtrés par région | petit | faible | `m2`, `m6`, `audio.js`, `monde.js`, `mobilier.js` | plan inchangé, photos identiques |
| 3 | Tirages **autour du joueur** pour police, livraisons, voitures ; GPS sans limite fixe | petit | moyen (hasard modifié) | `m2`, `m4`, `m6` | région d'essai de 16 blocs ; ancien tirage gardé à Port-Lagune |
| 4 | Rues coupées : une seule fonction `ouverte(i, j, d)` | moyen | moyen | `m2`, `m4`, `m6`, `m7`, `m9`, `render.js` | région d'essai trouée : aucune voiture bloquée |
| 5 | Catalogue séparé du plan et du décor (sans chargement différé) | moyen | moyen | `regions.js`, `port-lagune.js`, `m2`, `index.html` | empreinte `1cacc2d57b66` inchangée |

**Puis** : petit quartier de Costa Lumbre (4 à 6 blocs) relié par ferry, avec ses systèmes optionnels éteints.

**Avant de publier Costa Lumbre complète** : 6. chargement à la demande (moyen, risque moyen) ; 7. systèmes décrits en données par région (moyen).

**Peut attendre** : graphe de rues courbes, carte des États, GPS à plusieurs liens, avion, métro, `rattraper`, époques changeantes, IndexedDB, export de sauvegarde. Ce dernier est peu coûteux et utile sur iPhone.

## À ne pas faire
- Refaire le moteur de rues avant d'avoir une deuxième ville jouable.
- Copier `monde.js` (202 Ko) pour chaque ville.
- Changer l'ordre des tirages, les identifiants ou le plan de Port-Lagune.
- Activer « territoires » ou « radars » à Costa Lumbre avant l'étape 7.
- Annoncer des dizaines de villes aux joueurs.

## Liens avec les autres chantiers
- **Optimisation 3D** : conflit direct sur `monde.js`, `mobilier.js`, `moteur.js`. Un seul chantier à la fois sur ces fichiers. Costa Lumbre a besoin de pièces de bâtiments communes, extraites de `monde.js`.
- **Économie** : fixer ensemble `regions[id].com`, les types de lieux et `rattraper`. `st.props` reste la source des propriétés. Envoyer les stocks par changements, pas toutes les 2 s.
- **Direction artistique** : elle remplit `style` ; ce rapport n'en fixe que la forme.
- **Étape 3 en cours** : attendre sa fin avant les étapes 2 à 5.

## Incertitudes
- Coûts en images par seconde d'une ville de 14 à 16 blocs sur GT 710 et mobile : non mesurés.
- L'erreur 3D avec un quartier inconnu est déduite de la lecture, pas reproduite.
- La taille d'une sauvegarde de fin de jeu est calculée : les références n'ont que deux propriétés presque vides.
