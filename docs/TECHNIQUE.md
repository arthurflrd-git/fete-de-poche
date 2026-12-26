# Grand Thune City : bibliothèques, types, mémoire, sauvegarde

## Bibliothèques locales

Le jeu ne demande plus rien à un serveur extérieur pour s'afficher. Tout est dans `site/lib/` (836 Ko) :

| Dossier | Version | Licence |
|---|---|---|
| `three-r128/` | three.js r128 | MIT |
| `peerjs-1.5.4/` | PeerJS 1.5.4, avec ses cinq composants | MIT et autres, voir `LICENSE.txt` |
| `qrcodejs-1.0.0/` | qrcodejs 1.0.0 | MIT |
| `polices/` | Bungee et Rubik | SIL Open Font License |

- Ces fichiers sont les originaux, à l'octet près. `versions.json` garde leur origine et leur empreinte.
- `.gitattributes` empêche git de changer leurs fins de ligne.
- Changer de version : remplacer le fichier et sa licence, mettre à jour `versions.json`, lancer les essais.
- Rester en three.js r128 : les matières, les ombres et les essais d'image en dépendent.

**Ce qui passe encore par internet : la coopération.** Deux appareils ont besoin d'un serveur pour se trouver (serveur public de PeerJS, adresses STUN de Google). Ensuite, ils se parlent directement. S'en passer demanderait un serveur à nous.

Essais : `tests/gtc-lib.test.js` (empreintes, licences, adresses) et `tests/gtc-local.e2e.js` (jeu lancé avec tout l'extérieur bloqué ; ajouter `salon` pour un vrai salon à deux).

## Vérification des types

TypeScript relit le JavaScript et signale les fautes : nom mal écrit, mauvais nombre d'arguments, valeur vide oubliée. Rien n'est converti, rien n'est ajouté au jeu publié.

```sh
npm install        # une fois
npm run types      # environ 5 s
```

- `jsconfig.json` : fichiers relus. `types/gtc.d.ts` : forme d'une partie, d'une région, d'une mission, des échanges de la coop.
- **Niveau 1**, tous les modules de règles : `core`, `regions`, `m1` à `m11`, `coop-net`.
- **Niveau 2**, valeurs vides comprises : liste `STRICTS` de `tests/gtc-types.test.js`. Régions, sauvegardes, économie, missions et coopération y sont.
- Nouveau champ dans une partie : l'ajouter à `types/gtc.d.ts`, sinon il est pris pour une faute.
- Une fonction se décrit juste au-dessus : `/** @param {Partie} st @param {number} dt */`.
- Pas encore relus : l'interface (`ui.js`, `coop-ui.js`), le son et la 3D. Pour monter un module d'un niveau : corriger ses remarques, puis l'inscrire dans la liste.
- L'essai fait partie de `tests/tout.js`. Sans TypeScript installé, il se saute (c'est le cas sur GitHub).

## Mémoire graphique

Chaque image peinte par le jeu existait en double : dans la carte graphique, et dans la mémoire de la page. La seconde copie ne sert plus une fois l'image envoyée.

- `t.jetable = true` sur une texture : sa copie peut être rendue. À ne pas mettre sur une image repeinte pendant la partie.
- Quand les travaux sont finis, `repos()` (`moteur.js`) rend les copies ; la texture reste sur la carte graphique.
- Une partie 3D peut avoir sa propre fonction `repos` pour vider ses calculs intermédiaires.
- `t.taille` garde la taille d'origine. Renvoyer une texture rendue écrit une erreur dans la console : les essais la voient.
- Si la carte graphique redémarre, les images n'existent plus nulle part : le décor est repeint derrière l'écran de chargement (environ 3 s).
- Changer de région libère tout ce qui n'est pas partagé. Personnages, véhicules et ciel sont partagés et gardés.

Mesures du 26 décembre 2026 (GeForce GT 710, qualité moyenne, avant et après cette étape) :

| | Avant | Après |
|---|---|---|
| Mémoire de la page, ville complète | 387 Mo | 199 Mo |
| dont copies des images | 211 Mo | 23 Mo |
| dont JavaScript | 110 Mo | 71 Mo |
| Textures sur la carte graphique | 291 Mo | 291 Mo |
| Images par seconde en traversant | 54,6 | 54,7 |
| Jouable | 5,9 s | 5,9 s |
| Processeur ÷4 : jouable | 19,4 s | 18,6 s |
| Écran de téléphone, processeur ÷4 : jouable | 15,4 s | 16,1 s |

Les écarts de vitesse sont dans le bruit de mesure (médiane de 3 passages, 2 pour le processeur ralenti). Trois allers-retours entre deux régions : aucune accumulation.

### Grandes images à demi-taille sur téléphone

Sur téléphone, les plus grandes images (vitrines et fenêtres, enseignes, véhicules, île) sont peintes directement deux fois moins larges et deux fois moins hautes.

- `ctx.leger` (`moteur.js`) est décidé une fois, avant la première peinture. Vrai sur un écran tactile, sauf en qualité « Beau ».
- Changer la qualité en cours de partie ne repeint pas la ville : le choix compte au lancement suivant.
- Dans `monde.js`, une grande image se crée avec `grande(w, h)` ou `new Atlas(w, h)` et se peint dans ses coordonnées habituelles. Un code qui lit ou copie des pixels doit multiplier par `EC`.
- `?textures=legeres` ou `?textures=completes` force le choix, pour comparer.
- Limite vérifiée par `gtc-memoire.e2e.js telephone` : 150 Mo.

| Textures, qualité moyenne | Avant | Après |
|---|---|---|
| Téléphone simulé | 251 Mo | 131 Mo |
| Ordinateur | 291 Mo | 291 Mo |

Vitesse, un passage par version (26 décembre 2026, GeForce GT 710) :

| | Avant | Après |
|---|---|---|
| Ordinateur : ville prête / images par seconde | 6,0 s / 54,4 | 5,8 s / 54,3 |
| Écran de téléphone : ville prête / images par seconde | 5,8 s / 55,2 | 4,9 s / 55,2 |
| Écran de téléphone, processeur ÷4 : ville prête | 12,8 s | 12,4 s |

Outils :

```sh
node tools/memoire-gtc.js --detail     # chaque texture vivante : taille, copie, propriétaire
node tools/memoire-gtc.js --usage      # visite de la ville : textures jamais dessinées
node tests/gtc-memoire.e2e.js          # aucune accumulation, redémarrage de la carte graphique
```

## Sauvegarde sûre

Toutes les écritures passent par `BetonCore.ecrire(clé, faire)` : partie solo, monde coop, fiche de joueur. Chacune est relue aussitôt.

- **Échec** : le cadre rouge « Partie non sauvegardée » s'affiche en 4 s au plus, avec la raison (plus de place, navigateur qui refuse, erreur interne) et depuis quand. On peut le réduire, pas le faire disparaître. Il part tout seul dès que l'écriture remarche.
- L'ancienne version reste en place : un échec n'abîme jamais la dernière bonne sauvegarde.
- **Quitter** la partie ou la page demande une confirmation tant que rien n'est enregistré.
- **Copie de secours** (`<clé>.secours`) : la dernière partie qui s'est bien ouverte. Si la place manque, elle est sacrifiée pour la partie en cours.
- **Partie illisible** : avant, « Continuer » lançait une partie neuve qui l'écrasait. Maintenant elle est mise de côté (`<clé>.illisible`) et le jeu propose la copie de secours.
- `VERSION` reste à 1 et les clés `beton.*` ne changent pas : les anciennes sauvegardes s'ouvrent telles quelles.
- Essais : `gtc-sauvegarde.test.js` et `gtc-sauvegarde.e2e.js` (stockage réellement rempli).

Limite : deux onglets ouverts sur la même partie s'écrasent toujours l'un l'autre.

## Essais sans la carte graphique

`RENDU=logiciel node tests/gtc-regions.e2e.js` : le processeur dessine tout. Un seul navigateur à la fois, attentes cinq fois plus longues, mêmes vérifications. Ne rien en conclure sur la vitesse. `gtc-prototype.e2e.js` tourne toujours ainsi.

## Essais instables connus

Ils échouent parfois, avant comme après l'étape 4. Rejouer avant de conclure.

- `gtc-histoire` : mission `il3`, étape « Pose-toi à l'abri, sur la piste » ; plus rarement `a2m4`.
- `gtc-scene photo` : « la caméra avance » (environ 1 fois sur 4).
- `gtc-son rue` : plus de 24 sources à la fois (29 et 30 vues, 14 à 16 d'habitude).

## Limites

- Les textures occupent toujours 291 Mo sur la carte graphique (qualité moyenne) : elles servent toutes. La norme graphique (deux îlots) en prend environ 80, l'île 21.
- Véhicules et personnages gardent leur copie (environ 18 Mo).
- Les autres jeux du site utilisent encore cdnjs et Google Fonts.
- Aucun vrai téléphone essayé : tout est prêt pour le faire (`docs/ESSAI-TELEPHONE.md`).
