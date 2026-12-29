# Norme graphique de Grand Thune City

Standard visuel des futurs quartiers, Costa Lumbre en premier. Code : `site/gtc/js/3d/norme.js`. Zone d'essai : les deux îlots de la laverie et du bureau de change, à Port-Lagune (`ZN` dans `3d/monde.js`). Comparer : `?norme=0` donne l'ancien rendu partout. Images : `docs/norme/`.

## Audit de départ
| Défaut | Effet | Réponse | Coût |
|---|---|---|---|
| Surfaces lisses et propres | très fort | relief, creux sombres, coulures, pied des murs sali | faible |
| Vitrines peintes à plat | très fort | pièce calculée derrière la vitre | faible |
| Couleurs saturées | fort | étalonnage commun à toute l'image | presque nul |
| Enseignes en lettres de BD | fort | caissons, tôle peinte, polices sobres, teintes passées | nul |
| Bitume uniforme | moyen | traces de roues, huile, fissures, poussière des caniveaux | moyen |
| Objets géants sur les toits | moyen | citernes, climatiseurs, édicules | nul |
| Mobilier, véhicules, personnages lisses | fort | étape 5b : voir « Personnages, végétation, véhicules » | voir le rapport de l'étape 5 |

Lumière, ombres et reflets du ciel étaient déjà bons : gardés tels quels.

## Règles
- **Couleurs** : teintes naturelles et passées. Pas de couleur vive sur plus d'un objet à la fois. Verre sombre et neutre, éclairé par le ciel.
- **Usure** : chaque surface a une variation à grande échelle, une trace d'eau sous les rebords et un pied sali.
- **Relief** : tout joint, cadre ou rebord accroche la lumière. Le relief se déduit du dessin, rien à peindre en plus.
- **Vitrines** : toujours une pièce avec fond, sol, plafond et un premier plan. Ajouter un commerce = un dessin dans `DECORS`.
- **Enseignes** : une police sobre, deux couleurs, pas de contour épais.
- **Pas de fichier image** : tout est peint au chargement ; textures deux fois plus petites sur téléphone.

## Budget
- Au plus 180 appels de dessin et 350 000 triangles en qualité moyenne.
- Viser 10 % de temps d'image en plus au maximum par rapport à l'ancien rendu.
- Qualité « bas » : version sobre, sans relief.
- Vérifier : `node tests/gtc-norme.e2e.js`, et `--cout` pour le temps d'une image.

## Mesures (GT 710, 1280 × 720, scène figée, 26 décembre 2026)
Temps d'une image en ms, ancien → norme.

| Vue | bas | moyen | haut |
|---|---|---|---|
| Rue | 9,1 → 9,5 | 16,5 → 16,9 | 19,2 → 19,8 |
| Façade | 10,5 → 10,1 | 18,1 → 19,5 | 21,9 → 21,7 |
| Carrefour | 9,3 → 9,8 | 18,1 → 19,8 | 21,0 → 22,4 |
| Sol plein écran | 7,6 → 8,3 | 13,2 → 15,8 | 16,6 → 17,7 |

Hors budget : le sol plein écran en moyen (+20 %), à alléger avant de l'étendre. Un écart de quelques dixièmes est du bruit de mesure.

Chargement : environ 1 s de plus sur ce PC (textures peintes au démarrage). À surveiller en ajoutant des façades.

## Appliquer à un quartier
1. Ajouter ses îlots à `ZN.blocs` et adapter le rectangle `x0…z1` (sol et couleurs).
2. Choisir les façades, leurs teintes de fond (`F0` dans `fac`) et leur palette (`PASTEL`).
3. Ajouter les noms d'enseignes dans `ENSM_`.
4. Regarder les photos de jour, au couchant, de nuit et sous la pluie, puis mesurer.

## Années 1980 (prototype validé)
- **Matériel commun** : `3d/kit-rue.js` (façades, enseignes, mobilier, palmiers). Une époque ou une région = une palette dans `GTC3D.palettes`.
- **Façades** : pas plus de trois travées identiques de suite ; fenêtres et portes toujours en retrait ; usure sous les appuis, aux angles et au pied, pas partout.
- **Néons** : trois couleurs au plus par façade. Surface lumineuse et halo peint, jamais de lampe ajoutée.
- **Époque** : rien d'après 1989. Ni téléphone de poche, ni marque réelle.
- **Lumière** : moins de 2 % de pixels brûlés ; moins de 8 % très saturés à 17 h 45.
- **Budget d'une rue** : 60 Mo de textures, 140 appels de dessin, 350 000 triangles en qualité moyenne.
- Contrôler les photos avec `RENDU=logiciel` : la carte graphique du PC n'est pas utilisée. Ne rien en conclure sur la vitesse.

## Personnages, végétation, véhicules (étape 5b, dans tout le jeu)
Style visé : semi-réaliste. On reconnaît la matière avant la couleur.

- **Personnages** : `3d/corps.js` (visages, mains, chaussures, matières) et `3d/persos.js` (tenues, gestes). Tête d'environ un septième et demi de la taille.
  - Têtes, corps, cheveux, chemises, vestes, pantalons et chaussures viennent de MakeHuman (CC0, `site/gtc/modeles/LICENCES.md`) : `site/gtc/modeles/humains.js`, fabriqué par `tools/gtc-humains.py` (ne pas le modifier à la main). Chaque pièce a sa version lointaine (`nom~`).
  - Accessoires, chapeaux et tenues des années 1980 restent construits en code (`tissuH`, `tissuB`).
  - Teintes passées automatiquement (`apparence`) ; ne pas compenser en choisissant des couleurs vives.
- **Bêtes** : `3d/mobilier.js`, pattes à articulations, jamais de boîtes.
- **Végétation** : jamais deux palmiers identiques côte à côte ; tronc courbé, anneaux, palmes de plusieurs âges dont quelques-unes sèches.
- **Mobilier** : épaisseurs réelles, pieds et fixations visibles, usure là où l'on touche et où l'eau stagne.
- **Véhicules** : méthode en tête de `3d/vehicules.js`. Référence : la Ministre 8.
- **Circulation** : peintures de série seulement (table `SOBRE` de `3d/vehicules.js`) ; la peinture choisie au garage reste telle quelle. Vitres teintées, optiques fumées.
- **Vue conducteur** (`3d/interieur.js`) : planche gainée, compteurs et plan vivants, mains, rétroviseurs qui filment la route (coupés en qualité basse et sur téléphone léger : image peinte).
- **Gens derrière les vitres** : fonction `silhouette` de `3d/monde.js`, mêmes proportions que les passants.
- Qualité basse et téléphone : mêmes formes, relief et détails fins coupés.
