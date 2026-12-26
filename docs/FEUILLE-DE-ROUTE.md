# Grand Thune City : feuille de route après l'étape 3

Proposition du 26 décembre 2026 ; décisions en bas de page. Elle réunit quatre études indépendantes, faites en lecture seule : [optimisation 3D](etudes/1-optimisation-3d.md), [monde ouvert](etudes/2-monde-ouvert.md), [économie](etudes/3-economie.md), [direction artistique](etudes/4-direction-artistique.md). Beaucoup de leurs chiffres sont des estimations : chaque étape commence par une mesure.

## Ordre proposé

| Étape | Contenu | Ce qu'on voit | Taille |
|---|---|---|---|
| **4. Fondations** (fait) | alerte et copie de secours si la sauvegarde échoue ; compteurs qui incluent les ombres, mesures en 1080p ; textures plus légères sur téléphone ; quartiers décrits par leur genre partout ; police et voitures tirées autour du joueur | presque rien | petite |
| **4 bis. Économie** (fait) | bourse et livreur rééquilibrés, simulations automatiques | gains plus justes | moyenne |
| **5. Échantillon années 1980** (fait, images à valider, non publié) | une rue, quatre façades, une berline, trois passants, à 17 h 45 et 22 h | des photos à valider | moyenne |
| **6. Premier commerce visitable** | une épicerie complète : entrer, acheter, servir, chaparder, posséder ; seul ou à quatre | un vrai nouveau jeu dans le jeu | grande |
| **7. Premier quartier de la nouvelle région** | 4 à 6 blocs, bord de mer, reliés par le ferry | une deuxième ville où aller | grande |
| **8. Région complète** | autres quartiers, missions, territoires, chargement à la demande | la région finie | très grande |
| **Plus tard** | autres commerces, demande et événements, Port-Lagune remise au même style, avion, métro, rues courbes | | |

Une étape à la fois : les quatre sujets touchent les mêmes fichiers (`monde.js`, `moteur.js`, `m2-ville.js`, `m5-coop.js`, `ui.js`).

## Ce que j'ai tranché

- **Mémoire.** L'étude 3D fixe la limite : 290 Mo de textures en moyen, 130 Mo sur téléphone, intérieur ouvert compris. L'échantillon doit tenir en 60 Mo. Un style s'ajoute seulement si un autre est retiré.
- **Dessin.** 140 appels pour l'image et 40 pour les ombres en qualité moyenne. L'ancienne règle de 180 ne comptait pas les ombres.
- **Où naît l'épicerie.** À Port-Lagune, dans la supérette existante : on peut l'essayer sans attendre la nouvelle ville. La même fiche et les mêmes meubles serviront ensuite là-bas.
- **Taille du monde.** Des dizaines de villes complètes ne sont pas réalistes. Viser 2 ou 3 villes complètes, 4 à 6 petites villes-étapes, et d'autres noms sur la carte.
- **Rues.** On garde le quadrillage, avec des rues coupées et la mer. Les rues courbes attendent une troisième ville.
- **Coop.** Le groupe voyage ensemble. Des joueurs dans des villes différentes demanderaient un nouveau moteur.
- **Fichiers extérieurs.** Aucun modèle ni image à télécharger pour l'instant : tout reste fabriqué par le code.

## Défauts trouvés dans le jeu actuel, pas encore corrigés

Vérifiés dans le code :

1. **Sauvegarde ratée sans avertissement** (stockage plein). Corrigé à l'étape 4.
2. **Bourse** : les cours reviennent toujours vers le même prix, sans limite d'achat. L'étude calcule une mise multipliée par 2,3 en une heure, sans risque.
3. **Livreur** : il vend au meilleur prix sans jamais faire baisser le cours.

Les points 2 et 3 changent l'équilibre des parties en cours : chantier à part, juste après l'étape 4.

## Décisions prises (26 décembre 2026)

1. **Noms de travail.** Jeu : Grand Thune City (GTC). Région : **Costa Lumbre**. Grande métropole : **San Aurelio**. Une recherche simple sur internet n'a trouvé ni jeu ni marque de ces noms ; ce n'est pas une vérification juridique, à faire avant de les montrer dans le jeu.
2. **Époque.** La première région est ancrée dans les années 1980, sans voyage dans le temps pour l'instant. Rien ne doit enfermer GTC dans cette décennie : l'époque et le style sont des données de la région, pour pouvoir accueillir d'autres décennies, plusieurs générations et un futur cyberpunk.
3. **Bourse et livreur.** Rééquilibrage accepté, dans un chantier à part : après l'étape 4, avant toute nouvelle source importante de revenus. Sauvegardes gardées, argent déjà gagné gardé, pas de gain sans limite ou sans risque, simulations automatiques, changements écrits précisément.
4. **Vrai téléphone.** Il ne bloque pas l'étape 4, qui prépare un moyen simple de l'essayer. À faire avant les prochaines grandes étapes.
5. **Mission `il3`.** Elle échoue de temps en temps pendant les essais, depuis avant l'étape 1 : anomalie connue, laissée telle quelle.
6. **Publication.** Autorisée au fur et à mesure, une fois chaque étape vérifiée.
