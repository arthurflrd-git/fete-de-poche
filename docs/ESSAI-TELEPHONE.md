# Essayer Grand Thune City sur un vrai téléphone

La version de ce PC, sans la publier. Le téléphone et le PC doivent être sur la même box (Wi-Fi ou câble).

## Lancer

```sh
node tools/telephone.js
```

1. Une page s'ouvre sur le PC avec un code QR. Le scanner avec l'appareil photo du téléphone.
2. Jouer. Un petit cadre vert affiche les mesures sur le téléphone ; le toucher le réduit.
3. Les mesures arrivent toutes seules sur la page du PC, toutes les 5 secondes.
4. `Ctrl + C` dans la fenêtre de commande pour arrêter.

Après une modification du jeu, recharger la page du téléphone suffit.

## Ce qui est mesuré

| Mesure | Bon | À corriger |
|---|---|---|
| Images par seconde | 40 et plus | moins de 30 |
| Creux (les 5 % d'images les plus lentes) | 28 et plus | moins de 20 |
| Ville affichée | moins de 10 s | plus de 20 s |
| Textures | 131 Mo environ | plus de 150 Mo |
| Problèmes | aucun | toute erreur ou coupure graphique |

Ces seuils sont des objectifs de départ, à ajuster après les premiers vrais essais.

À regarder aussi, sans outil : marcher et tourner la caméra en même temps, lisibilité en portrait et en paysage, retour dans le jeu après une minute dans une autre application, chaleur au bout de 10 minutes. La liste est sur la page du PC.

## En cas de problème

- **La page ne s'ouvre pas sur le téléphone.** Vérifier le Wi-Fi (pas la 4G, pas un réseau « invité »). Windows peut demander d'autoriser Node.js : accepter pour les réseaux privés.
- **Mauvaise adresse** (plusieurs cartes réseau) : `node tools/telephone.js --ip 192.168.1.20`.
- **Port occupé** : l'outil prend le suivant tout seul ; `--port 8090` pour choisir.
- **Images nettes à comparer** : ajouter `?textures=completes` ou `?textures=legeres` à l'adresse.

## Bon à savoir

- Seul le dossier `site/` est servi, sur la box et sur ce PC uniquement. Rien n'est envoyé sur internet.
- Le cadre de mesures est ajouté par l'outil au moment de servir la page : il n'existe pas dans le jeu publié.
- Les relevés restent dans `tools/telephone/releves/`, ignoré par git.
- La sauvegarde du téléphone à cette adresse est séparée de celle du site publié.
- La coop marche aussi, avec internet : la mise en relation passe par le serveur public habituel. Le lien d'invitation ne vaut que sur la même box.
- Essai automatique de l'outil : `node tests/gtc-telephone.e2e.js`.
