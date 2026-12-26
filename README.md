# Fête de poche

Des jeux de fête pour 2 à 8 personnes dans la même pièce, chacun avec son téléphone. Pas de compte, pas d'installation, pas de serveur.

- **Jouer** : https://arthurflrd-git.github.io/fete-de-poche/
- **Tous les jeux et leurs règles** : [docs/JEUX.md](docs/JEUX.md)
- **Guide du joueur** (créer une partie, rejoindre, soirée, plateau, conseils réseau) : [site/README.md](site/README.md)
- **Ajouter un jeu** : [site/js/GAMES.md](site/js/GAMES.md)
- **Historique** : [docs/HISTORIQUE.md](docs/HISTORIQUE.md)

Le site contient aussi trois jeux solo : `carre/` (Carré), `portes/` (Mille Portes) et `gtc/` (Grand Thune City).

## Lancer en local

```sh
npm install              # seulement pour les photos, les tests dans Chrome (à installer) et `npm run types`
python -m http.server 8760 --directory site
```

- `http://localhost:8760/` : le site, comme en ligne. Un onglet crée la partie, les autres ouvrent `?r=CODE`.
- `?dev=bombe&bots=3` : un jeu précis contre 3 robots, sans réseau. `&auto=1` fait jouer un robot à ta place.
- `?dev=party&bots=3` : une soirée complète. `&picks=golf,mime`, `&cats=chaos`, `&count=5` la composent ; `&opt_<option>=<valeur>` règle un jeu.
- `&lag=120` simule 120 ms de latence sur un onglet.

## Architecture

HTML, CSS et JavaScript simples, sans compilation. three.js r128, PeerJS 1.5.4 et qrcodejs viennent de cdnjs, sauf pour Grand Thune City qui a ses copies dans `site/lib/` ([docs/TECHNIQUE.md](docs/TECHNIQUE.md)).

| Fichier (`site/`) | Rôle |
|---|---|
| `js/catalogue.js` | **la** liste des jeux : nom, description, catégories, mode, joueurs, durée, fichiers |
| `js/loader.js` | charge le code d'un jeu seulement quand on en a besoin |
| `js/catalogue-ui.js` | cartes illustrées, filtres et fiche de présentation |
| `js/core.js` | parties, soirées, points, étoiles, reprise des absents, enchaînement. Aucun DOM |
| `js/net.js` | salons PeerJS, reconnexion, reprise par l'hôte, contrôle de version |
| `js/ui.js` | écrans : accueil, salon, règles, podiums, film de la soirée |
| `js/plateau.js`, `js/board-ui.js`, `js/board3d.js` | mode Plateau |
| `js/games/party3d.js` | outils 3D communs : scène, personnages, joystick, affichage |
| `js/games/<id>-core.js`, `-view.js`, `-data.js`, `<id>.js` | un jeu : règles, affichage, contenus, déclaration |
| `hub/hub.js` | menu « Mes jeux », partagé par tous les sites |

**Réseau.** Le téléphone qui crée la partie est l'hôte : lui seul calcule les règles, le hasard et les scores. Les autres lui envoient leurs gestes
et reçoivent environ 20 fois par seconde ce qu'ils ont le droit de voir (un rôle secret n'est envoyé qu'à la personne concernée).
Si quelqu'un disparaît, un pilote automatique prend sa place au bout de 4 secondes, et il la retrouve en revenant.

**Points.** Jeux individuels : 10, 7, 5, 3 puis 1 ; à égalité, mêmes points. Jeux coopératifs : tout le monde reçoit la même chose, selon les étoiles (2, 5, 7 ou 10).

## Tester

```sh
node tests/tout.js                 # tout, en parallèle : à lancer avant chaque publication
node tests/tout.js golf bombe      # seulement ces jeux
node tests/tout.js --part 1/3      # un tiers des suites, pour les lancer séparément
node tests/botlevels.js golf 24    # un robot fort bat-il un robot faible ?
node tests/reseau.e2e.js           # vraie partie WebRTC entre plusieurs téléphones simulés (Chrome)
node tests/reseau.e2e.js --jeux golf,mime --fin   # parties entières accélérées à 4 téléphones ; --spect ajoute un spectateur
node tools/telephone.js             # essayer la version locale sur un vrai téléphone (docs/ESSAI-TELEPHONE.md)
npm run types                      # Grand Thune City : relecture du code par TypeScript
node tests/endurance.e2e.js        # tous les jeux à la suite sur un téléphone : erreurs et mémoire
node tools/photo.js golf --moi --at 8,30   # photos d'un téléphone ; --paysage --petit --intro --bots 7
```

Le hasard des tests est reproductible ; `GRAINE=hasard node tests/tout.js` essaie de vrais tirages.

`tout.js` joue chaque jeu à 2, 3, 4 et 8 joueurs, avec des déconnexions, puis lance les tests propres à chaque jeu (`tests/jeux/`).

## Publier

```sh
node tools/version.js      # nouveau numéro de version : évite de mélanger ancien et nouveau code en cache
node tools/liste.js        # met à jour docs/JEUX.md
node tests/tout.js
git push                   # sur main
```

Chaque envoi sur `main` lance l'action « Publier sur GitHub Pages » : elle rejoue tous les tests, puis met `site/` en ligne s'ils sont verts.
`hub/hub.js` existe en copie de secours dans le dépôt de Forge : `node tools/hub.js` la met à jour, `--check` la vérifie.
