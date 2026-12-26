# Régions de Grand Thune City

Port-Lagune est la première région. **Une seule région est en mémoire à la fois** : on libère l'ancienne, puis on charge la nouvelle.

## Les pièces

| Fichier | Rôle |
|---|---|
| `site/gtc/js/regions.js` | registre des régions et des liens (`BetonRegions`) |
| `site/gtc/js/regions/port-lagune.js` | fiche de Port-Lagune : quartiers, lieux, plan |
| `site/gtc/js/m2-ville.js` | moteur : ne connaît aucune ville, lit la région en cours |
| `site/gtc/js/m11-voyage.js` | passage d'une région à l'autre (`BetonVoyage`) |
| `site/gtc/js/3d/moteur.js` | décor 3D de la région : création, libération |
| `tests/aides/region-essai.js` | petite région d'essai, jamais chargée par le site ; bon modèle à copier |

## Ajouter une région

1. Créer `site/gtc/js/regions/<id>.js` et appeler `BetonRegions.ajouter({…})`. Les champs sont décrits en tête de `regions.js`.
   - Identifiants de lieux et de quartiers uniques dans tout le jeu : ce sont des clés de sauvegarde, ne jamais les renommer.
   - `NB` : nombre de blocs de côté (ville carrée). Tuile de 32 et rues tous les 14 : communs à toutes les régions.
   - `genre` d'un quartier : `centre`, `banlieue`, `port`, `villas` ou `industrie`. Il choisit décor, passants, trafic et sons.
   - `bande: { id, col }` d'un quartier : le gang qui y traîne. Sans ce champ, aucun gang.
   - `epoque: { an, style }` : année et style visuel (`actuel`, `annees-80`, `cyberpunk`…). Style libre ; sans ce champ, `{ an: 2026, style: 'actuel' }`.
   - `horizon: false` : pas d'îles ni de pont au loin.
   - `flux` : distances de chargement et de libération d'une grande ville (voir `CHARGEMENT.md`).
   - `construire(fiche)` rend `{ T, P, NB, W, H, tiles, dist, blds, trees, lamps, places, props, decos, parking, spawn, docks }`. Modèle court et complet : `region-essai.js`.
   - Chaque bloc fait 14 tuiles : rues sur les rangs 0 et 1, trottoir au rang 2, bâtiments ou bassin du rang 3 au rang 12.
   - Types de lieux utiles au jeu : `hopital`, `police`, `shop`, `garage`, `drop` (sans lui, pas de convoyage), et les propriétés de `BetonEco.PTYPES`. S'il manque un hôpital ou un commissariat, le point de départ le remplace.
   - Ponton : `{ id, n, x, y }`, juste hors de la terre.
2. Décor 3D : une ou plusieurs parties `GTC3D.parties.<nom>`, citées dans `parties3d`. Ce qu'elles ajoutent à `ctx.scene` est libéré tout seul. Pour le reste (écouteur, minuteur), renvoyer une méthode `liberer`.
3. Relier : `BetonRegions.relier({ id, type, a: { region, x, y, a }, b: {…} })`. Types : `autoroute`, `tunnel` (en voiture), `train` (à pied), `ferry` (les deux). Le lien reste invisible tant que ses deux régions n'existent pas.
4. Missions et activités : ajouter `region: '<id>'` à leur fiche. Sans ce champ, elles sont à Port-Lagune.
   - Une activité s'ajoute à `BetonEmpire.ACTIVITIES` **et** à `BetonEmpire.AM[id]`, dans un second fichier chargé après `m8-large.js` (`BetonEmpire` n'existe pas encore quand la fiche se charge).
   - Régate : donner ses points exacts, `cps: [{ x, y }, …]`. Sans eux, le tour part d'un ponton à l'est.
   - `radars`, `anneaux`, `largage` et `tourile` utilisent des points de Port-Lagune : le jeu les refuse ailleurs.
5. Ajouter le `<script>` dans `index.html`, après `regions.js` et avant `m2-ville.js` ; les parties 3D après `3d/moteur.js`, comme `monde.js`.
6. Lancer `node tests/gtc-regions.test.js` et `node tests/gtc-regions.e2e.js`.

## Époques

Le moteur ne connaît aucune décennie : l'époque est une donnée de la région, lue par `BetonVille.region().epoque`. Le prototype `costa-80` est le premier à s'en servir (`docs/prototype-annees-80/RAPPORT.md`).

`epoque.style` désigne une entrée de `GTC3D.epoques` (voir `3d/epoque-80.js`) : `vehicules` et `look` pour les voitures, `personnes` et `tenue` pour les passants, `vitrines` pour les commerces. Une époque sans entrée garde les modèles actuels.

Champs facultatifs de la fiche, sans effet s'ils manquent :

| Champ | Rôle |
|---|---|
| `carrefour(i, j)` | faux là où il n'y a pas de carrefour (mer) ; lu par `BetonVille.hors` |
| `vehicules`, `couleurs` | modèles et teintes de la circulation |
| `ambiance.ciel` | remplace la table des heures de `3d/ciel.js` |
| `ambiance.etalonnage` | force de l'étalonnage des couleurs, de 0 à 1 |

- Une même ville à deux époques = deux fiches, deux identifiants (`costa-lumbre`, `costa-lumbre-2090`), reliées ou non.
- Préfixer lieux et quartiers par région et par époque (`cl80_…`) : ils ne pourront plus être renommés une fois dans les sauvegardes.
- Un code commun ne doit pas écrire « si années 80 » : il lit un réglage du style.

## Grande ville

Au-delà de 8 blocs de côté, trafic, passants, police et contrats sont tirés autour du joueur (`BetonVille.caseVers`). À 8 blocs ou moins, le tirage reste celui d'avant : Port-Lagune ne change pas. Mesuré sur 24 blocs : une patrouille trouve sa place 100 fois sur 100, contre 21 avant.

Ce qui reste propre à Port-Lagune, à traiter avec la première vraie ville : parc central au bloc (3, 3) et guirlandes dans le décor 3D, points de contrôle des territoires (`TURF_BLOCK`), rues toutes ouvertes, produits du marché (cryptos et NFT n'ont pas leur place en 1980).

## Règles pour le code

- Un module qui garde un calcul tiré de la ville le vide avec `BetonRegions.sur(function () { … })`.
- Une partie 3D commune (ciel, véhicules, personnages, effets, repères, cinéma) se recale dans sa méthode `region()`.
- Tester un quartier par son genre, `BetonVille.genre(id)`, jamais par son identifiant.
- Un système propre à une région (radars, île, territoires…) se teste avec `BetonVille.a('nom')`, déclaré dans `systemes`.
- `BetonEmpire.pos(…)` et `BetonScene.boutique()` renvoient `null` hors de leur région.

## Voyage et sauvegarde

- Un voyage équivaut à enregistrer ici et recharger là-bas : rue, voitures et passants repartent de zéro. Argent, propriétés, recherches et missions finies restent.
- Refusé pendant une mission, une activité, une poursuite, une descente, une guerre de quartier ou un vol.
- `region` : région de la partie. Absent (anciennes parties) : Port-Lagune. `regions[id]` : ce que la partie retient de chaque région.
- Région inconnue de la version installée : retour à Port-Lagune, message au joueur, rien d'autre n'est perdu.
- Les usines d'une autre région continuent de produire.
- Coop : tout le groupe voyage ensemble. Le champ `rg` des messages n'existe que hors de Port-Lagune.

## Limites actuelles

- L'horizon n'est écarté que de 1,2 fois au plus : une ville de plus de 10 blocs de côté doit apporter le sien (`horizon: false`).
- Le décor de Port-Lagune (`monde`, `mobilier`, `ile`) est écrit pour Port-Lagune : une nouvelle région apporte le sien, ou reprend des morceaux à rendre communs.
- Toutes les fiches et tout le code sont téléchargés au départ. Le chargement à la demande est l'étape suivante.
- Pendant la création de « monde », l'image se fige un instant derrière l'écran de trajet.
