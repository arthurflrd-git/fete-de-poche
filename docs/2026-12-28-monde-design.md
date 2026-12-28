# Grand Thune City : le monde complet

Demande de l'utilisateur (28 décembre 2026) : finir le jeu en s'appuyant sur sa vidéo et sa carte « Empire Across Eras » (`docs/Prototype jeu complet/`, fichiers locaux, **jamais dans git**). Grosse avancée sur les voitures, vue intérieure, agents à volonté.

La carte fait foi pour les noms. Elle remplace les noms de travail Costa Lumbre / San Aurelio pour les nouvelles villes.

## Ce que « fini » veut dire ici
Jeu de navigateur, téléphone et PC modeste (choix « A ») : pas le rendu de la vidéo. Une mise à niveau « ultra » viendra plus tard.

- Les 10 villes de la carte existent, se visitent et se reconnaissent : **Grand Thune City** (ville majeure), **Vice Bay** (plages, tours, luxe), **Neo Kyoto** (technologie, néons), **Redstone City** (désert), **Steelport** (industrie, région Ironwood), **Eastbridge** (ponts), **Pinecrest** et **Riverview** (Northwood : forêts, lacs, montagnes), **Port Santos** (port), **Oceanview** (bord de mer résidentiel).
- 5 ambiances de région : Vice Bay, Ironwood, Redstone, Northwood, Neo Kyoto.
- Une carte du monde en jeu (l'image de l'utilisateur, recadrée) pour voyager ; les liaisons suivent ses routes.
- 4 époques : 1970-1989 (fondations), 1990-2009 (expansion), 2010-2040 (domination), 2040-2080 (cyberpunk). Voitures, tenues, ciel et enseignes changent ; l'empire reste.
- Port-Lagune, l'île Bigorne, les sauvegardes `beton.*`, la coop et toutes les fonctions actuelles sont conservées.

## Approches étudiées
| Approche | Compromis | Choix |
|---|---|---|
| Monde continu d'un seul tenant | on roule d'une ville à l'autre comme dans la vidéo ; demande un nouveau moteur, sauvegardes et coop à refaire | non |
| Une région par ville, villes décrites par des fiches, décor généré par ambiance | réutilise le système de régions, tient sur téléphone ; on passe d'une ville à l'autre par la carte et ses liaisons | **oui** |
| 10 villes écrites à la main | plus singulières ; des mois de travail et un code énorme | non |

## Lots
1. **Atlas** : générateur de ville par fiche, 10 fiches, liaisons, carte du monde, voyage. Tout le reste s'appuie dessus.
2. **Ambiances 3D** : côte, industrie, désert, forêt et neige, néons.
3. **Voitures** : modèles neufs et reconnaissables par époque, conduite plus « sensations » (caméra, vitesse, sons), sans casser les missions.
4. **Époques** : choix et variantes (1990, 2040 ; 1980 et actuel existent).
5. **Vie des villes** : commerces visitables, activités et missions par région.

Chaque lot est testé, photographié, commité et poussé. Publication sur `main` une fois vérifié (autorisée par l'utilisateur).

## Règles
- Originaux : aucune marque, modèle de voiture, personnage ou mission d'un jeu existant.
- Ajouter des fichiers plutôt que grossir les anciens (`docs/REGIONS.md`, `docs/TECHNIQUE.md`, `docs/NORME-GRAPHIQUE.md`).
- Budgets : 140 appels de dessin, 350 000 triangles en qualité moyenne ; 130 Mo de textures sur téléphone ; une seule région en mémoire.
- Identifiants de lieux et de quartiers préfixés par ville : ils restent dans les sauvegardes.
