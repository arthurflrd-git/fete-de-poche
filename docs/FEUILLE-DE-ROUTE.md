# Grand Thune City : feuille de route après l'étape 3

Proposition du 26 décembre 2026, à valider. Elle réunit quatre études indépendantes, faites en lecture seule : [optimisation 3D](etudes/1-optimisation-3d.md), [monde ouvert](etudes/2-monde-ouvert.md), [économie](etudes/3-economie.md), [direction artistique](etudes/4-direction-artistique.md). Beaucoup de leurs chiffres sont des estimations : chaque étape commence par une mesure.

## Ordre proposé

| Étape | Contenu | Ce qu'on voit | Taille |
|---|---|---|---|
| **4. Fondations** | alerte et copie de secours si la sauvegarde échoue ; compteurs qui incluent les ombres, mesures en 1080p ; textures plus légères sur téléphone ; quartiers décrits par leur genre partout ; police et voitures tirées autour du joueur | presque rien | petite |
| **5. Échantillon années 1980** | une rue, quatre façades, une berline, trois passants, à 17 h 45 et 22 h | des photos à valider | moyenne |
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

1. **Sauvegarde ratée sans avertissement** (stockage plein). Prévu à l'étape 4.
2. **Bourse** : les cours reviennent toujours vers le même prix, sans limite d'achat. L'étude calcule une mise multipliée par 2,3 en une heure, sans risque.
3. **Livreur** : il vend au meilleur prix sans jamais faire baisser le cours.

Les points 2 et 3 changent l'équilibre des parties en cours : rien ne sera touché sans accord. Si c'est oui, dans une livraison à part, avant l'étape 6.

## Décisions à prendre

1. **Nom de la région.** « Vice Bay » est trop proche d'un jeu connu. Conseillé : **Palétuve**. Autres pistes : Santalba, Corallune, Isolune, Costa Lumbre. Vérification sérieuse avant publication.
2. **Époque.** Une ville « restée en 1980 » (conseillé, simple), ou un vrai saut dans le temps.
3. **Bourse et livreur** : les rééquilibrer ou les laisser.
4. **Un vrai téléphone** : aucun essai n'a encore été fait. C'est la plus grande inconnue, et le seul essai que les outils ne remplacent pas.
