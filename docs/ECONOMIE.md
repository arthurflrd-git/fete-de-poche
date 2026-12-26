# Équilibre économique de Grand Thune City

Règle : aucune stratégie ne doit rapporter sans limite ou sans risque. Des robots la vérifient à chaque publication.

```sh
node tests/gtc-economie.test.js --table                    # mesures de la version actuelle
node tests/gtc-economie.test.js --table --js <dossier js>  # celles d'une autre version
```

## Changements du 26 décembre 2026

### Bourse (`m6-empire.js`, `BOURSE`)

Avant, chaque cours revenait vite vers un prix fixe : acheter bas et attendre suffisait.

| Réglage | Avant | Après | Effet |
|---|---|---|---|
| Rappel vers le prix de base, par pas de 5 s | 1 % de l'écart | 0,08 % | un cours bas peut le rester ou baisser encore |
| Ampleur du hasard | 1 | 0,6 | moins de secousses, puisqu'elles ne s'effacent plus |
| Moyenne des nouvelles | s'ajoutait au cours | compensée | garder Carbu+, qui n'a que de bonnes nouvelles, ne suffit pas |
| Achat par entreprise | sans limite | 100 000 € | gain limité même avec des millions |
| Frais | 1 % | 1 % | inchangés |

Une heure de jeu, robots qui regardent les cours toutes les 5 s (120 parties) :

| Stratégie | Avant : mise, risque de perdre | Après : mise, risque de perdre |
|---|---|---|
| Acheter sous 80 % du prix de base | ×3,7 ; 0 % | ×1,15 ; 40 % |
| Acheter sous 60 % | ×2,4 ; 1 % | ×1,23 ; 39 % |
| Acheter après une mauvaise nouvelle | ×2,2 ; 4 % | ×1,13 ; 45 % |
| Acheter sous la moyenne récente | ×2,1 ; 18 % | ×0,94 ; 61 % |
| Acheter ce qui monte | ×0,3 ; 98 % | ×0,7 ; 83 % |
| Acheter et garder | ×1,0 ; 52 % | ×1,0 ; 60 % |

« Mise » : gain moyen. Avec 2 M€ en caisse, le premier robot passe de 233 000 à 720 €/min.

### Livreur (`m6-empire.js`, `stepStaff`)

Avant, il vendait au meilleur prix de la ville sans jamais faire baisser le cours. Maintenant, chaque vente pèse sur le quartier où elle a lieu (`BetonEco.peser`), exactement comme une vente par tapis. Le cours remonte ensuite tout seul. Prix (−8 %), rythme (15 objets toutes les 20 s) et salaire (55 €/min) ne changent pas.

| Coffres toujours pleins, gain par usine et par minute | Avant | Après |
|---|---|---|
| Montres, 1 usine | 5 500 € | 4 500 € |
| Montres, 6 usines | 5 500 € | 2 800 € |
| Coffrets, 1 usine | 62 000 € environ | 48 700 € |
| Coffrets, 6 usines | 62 000 € environ | 28 800 € |

C'est un maximum : une vraie usine produit rarement assez pour l'atteindre. Varier les produits devient utile.

## Anciennes parties

- `VERSION`, clés `beton.*` et format de sauvegarde inchangés.
- Aucun argent retiré. Les actions au-delà du plafond restent au joueur et se revendent d'un coup ; il ne peut simplement plus en acheter.
- Les cours d'une ancienne partie repartent de leur valeur du moment.

## Pour la suite

- Toute vente au cours du marché passe par `BetonEco.peser`.
- Une nouvelle source de revenus importante s'accompagne d'un robot dans `tests/aides/economie.js`.
- Pas encore traité : blanchiment express immédiat et illimité (35 % de frais, sans autre risque), façades longues à rembourser, peu de dépenses régulières pour un joueur avancé. Voir `etudes/3-economie.md`.
