# Chargement progressif de Grand Thune City

La ville se construit par petites étapes, **le quartier du joueur d'abord**. On joue dès qu'il est prêt ; le reste se construit en jouant.

## Les pièces

| Pièce | Rôle |
|---|---|
| `site/gtc/js/3d/chantier.js` | donne un temps limité aux travaux à chaque image, compile les programmes graphiques en parallèle, découpe la ville en secteurs |
| `site/gtc/js/3d/moteur.js` | démarrage, changement de région, écran de chargement (`G.charge`), travaux restants (`G.chantier`) |
| `site/gtc/js/3d/monde.js` | décor de la ville, secteur par secteur |

## Comment ça se passe

1. Ciel, puis rues et silhouettes de toute la ville, puis secteurs à moins de 500 unités du joueur, mobilier, véhicules, personnages.
2. La carte graphique compile tous ses programmes en même temps, pendant que le décor se construit.
3. Le jeu commence. Les autres secteurs arrivent du plus proche au plus lointain, puis l'île (sauf si le joueur en est près : elle est alors prête avant).
4. Ville complète : les petites pièces d'une même matière sont réunies, pour ne pas dessiner plus d'objets qu'avant.

Une silhouette simple remplace un secteur absent. Si le joueur arrive à moins de 260 unités d'un secteur absent, l'écran de chargement s'affiche le temps de le finir. En solo, la partie attend.

## Écrire une partie 3D

- Une partie (`GTC3D.parties.x`) est une fonction, ou un générateur (`function*`).
- `yield;` rend la main à la page. En mettre un toutes les 10 à 20 ms de travail.
- `yield ctx.chantier.ATTENTE;` : rien à faire pour l'instant.
- `yield { partie: {…} };` : la partie est déjà utilisable, la suite se fait en jouant. `manque(rayon)` y dit si le joueur doit attendre.
- Une toile relue avec `getImageData` se crée avec `willReadFrequently` ; sinon la page attend la carte graphique.
- Le résultat ne doit pas dépendre de l'ordre de construction : calculer les compteurs d'avance (voir `ranger` dans `monde.js`).
- Une texture peinte une seule fois se marque `t.jetable = true` : sa copie en mémoire vive est rendue une fois la ville finie.
- Une lampe ajoutée après le démarrage change tous les programmes : l'annoncer dans `compiler` (`chantier.js`).

## Grandes régions

Dans la fiche de la région : `flux: { proche: 500, charge: 1800, libere: 2600 }`.

- `proche` : prêt avant de jouer. `charge` : construit en jouant. `libere` : rendu au-delà.
- Sans `flux`, la ville entière est gardée : c'est le cas de Port-Lagune, assez petite pour cela.
- `?secteur=1` à `4` change la taille des secteurs (2 blocs par défaut), pour essayer.

Les détails hors de portée depuis plus de 4 s rendent leur mémoire graphique, dans toutes les régions.

## Mesures

26 décembre 2026, PC, Chrome, qualité moyenne, un passage par mesure. « Jouable » : première image de jeu affichée.

| | Avant | Après |
|---|---|---|
| Jouable | 9,5 s | 6,0 s |
| Plus long blocage de la page | 4,7 s | 0,6 s |
| Temps bloqué au total | 9,4 s | 1,5 s |
| Processeur ÷4 : jouable | environ 20 s | 17,5 s |
| Processeur ÷4 : plus long blocage | 13,8 s | 0,7 s |
| Écran de téléphone, processeur ÷4 : plus long blocage | 10,6 s | 0,5 s |
| Passage en qualité basse : blocage | 3,4 s | 0,06 s |
| Appels de dessin en traversant la ville | 111 | 99 |
| Géométrie | 30,2 Mo | 27,3 Mo |
| Images par seconde en traversant | 57 | 57,6 |

La géométrie est la même au triangle près. Sur 9 vues comparées, l'écart moyen est de 0,4 sur 255 au plus (0,2 entre deux photos de l'ancienne version).
Avec libération forcée (carrés d'un bloc) : 9 à 11 secteurs sur 64 en mémoire, stable sur 3 tours de ville.

Refaire : `node tools/mesure-gtc.js` (`--cpu 4`, `--trajet`, `--mobile`, `--site <dossier>`).

## Essais

- `tests/gtc-chargement.test.js` : ordre, temps limité, annulation, libération (sans navigateur).
- `tests/gtc-chargement.e2e.js` : démarrage, traversée avec libération, téléportation et voyage pendant les travaux, qualité, réseau lent.
- `tests/gtc-regions.e2e.js cycles` : aucune fuite en changeant de région.

## Limites

- Textures et programmes restent communs à la ville : les secteurs lointains libèrent leur géométrie seulement. La copie des textures en mémoire vive est rendue une fois la ville finie (`docs/TECHNIQUE.md`).
- La création de la zone 3D par le navigateur (0,3 à 0,9 s ici) et la bibliothèque de coopération (0,3 s) bloquent encore la page au tout début.
- Le mobilier, les véhicules et les personnages sont préparés pour toute la ville ; seuls ceux qui sont proches sont affichés.
- Mesuré sur un PC, avec un processeur ralenti pour imiter un appareil modeste. Aucun vrai téléphone essayé.
