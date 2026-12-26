# Rapport « simulation économique »

Sources :
- **[Lu]** : vu dans le code.
- **[Calculé]** : déduit du code. Le kit de départ, le livreur et la bourse viennent d'un petit calcul Node en mémoire (aucun fichier écrit, aucun essai du projet lancé).
- **[Estimé]** : mon jugement, à mesurer.

## Résumé
1. L'économie actuelle fabrique et blanchit de l'argent. Il lui manque des clients, des stocks de magasin et des dépenses régulières.
2. Aucun commerce n'est vraiment visitable : la friperie est un étal dehors avec un menu. Les 4 lieux `shop` n'ont pas d'action propre à la porte.
3. Trois déséquilibres sont à corriger avant d'ajouter des revenus : bourse, livreur, façades peu rentables.
4. Je propose un module `m12-commerce.js` : un commerce est une fiche, la sauvegarde ne garde que l'écart, et le détail n'est calculé que si un joueur est dedans.
5. Première tranche : la supérette, complète. La boucle est un « coup de feu » de 45 s au joystick et 2 boutons, à 1 ou à 4.

## 1. Constats

**Ce qui existe [Lu]**
- **Usines** : simulées objet par objet. Celles de toutes les régions tournent en détail toutes les 0,25 s (`core.js:98-105`).
- **Marché** : 16 produits par quartier, recalculés toutes les 4 s (`m3-eco.js:167-180, 370`). Un seul événement à la fois, valable partout (`:181-192`).
- **Façades** : un simple débit de blanchiment, sans client ni stock (`m3-eco.js:16-19, 394-404`).
- **Employés** : un drapeau par poste, sans nom ni horaire (`m6-empire.js:152-158, 910-920`).
- **Passants** : ils entrent déjà dans les boutiques, s'arrêtent aux étals et suivent l'heure (`m9-rue.js:201, 218-235, 470-475`). C'est du décor, sans effet sur l'argent.

**Ce qui se recoupe ou est figé [Lu]**
- Quatre « boutiques » séparées : téléphone (`m4-action.js:33-42`), friperie (`m10-scene.js:94-112`), île (`m8-large.js:513-524`), garage (`m6-empire.js:137-151`).
- La friperie est un étal de deux objets 3D (`3d/cinema.js:218-242`).
- `ui.js:297` ignore le type `shop` : rien à faire devant la supérette hors mission.
- Entrer exige d'être propriétaire (`m2-ville.js:406`). Dedans, on ne marche pas (`m2-ville.js:710`).
- La liste des types de commerces est recopiée 4 fois : `m9-rue.js:223, 315, 326` et `3d/mobilier.js:485`.
- Le total de 17 propriétés est écrit en dur (`m6-empire.js:1287`).
- L'argent est ajouté directement par 37 lignes dans 6 modules : on ne peut pas mesurer les gains par source.

**Équilibre fragile**

| Source | Gain | Origine |
|---|---|---|
| Kit de départ | environ 200 €/min | Calculé |
| Racket | 240 €/min par quartier | `m6-empire.js:1075` |
| Taxi | environ 500 €/min | Estimé (`m6-empire.js:741`) |
| Coffret Prestige, 1 écrin niveau 1 bien alimenté | environ 11 000 €/min brut | Calculé (`m1-usine.js:40, 59`) |

- **Livreur** : il vend au meilleur prix sans faire baisser le cours (`m6-empire.js:976-994`). Plafond d'environ 56 000 €/min par usine, pour 55 €/min de salaire [Calculé].
- **Bourse** : les cours reviennent vers un prix fixe, sans limite de volume (`m6-empire.js:1013, 1026-1039`). Acheter sous 80 % du prix de base et revendre à 100 % multiplie la mise par **2,3 en 1 h** et **5,9 en 2 h** (médiane de 200 tirages, sans les nouvelles) [Calculé].
- **Façades** : le blanchiment express est immédiat, illimité, et ne coûte que 10 points de plus (`m3-eco.js:126-137`). La laverie se rembourse en 167 min, la concession en 383 min, au niveau 1 [Calculé].
- **Puits d'argent** : toutes les propriétés coûtent 1,66 M€, tout le décor 0,51 M€. Ce sont des achats uniques. Les dépenses régulières (salaires, carburant) sont minimes. Un joueur avancé n'a donc plus rien à acheter.

## 2. Modèle proposé

Les fiches fixes restent dans le code et ne sont pas sauvegardées :
```js
TYPES.epicerie = { n:'Épicerie', prix:12000, lvl:3, plan:'petit', heures:[7,23],
  rayons:['boisson','casse','journal','bricole'], postes:['vendeur','reserve','vigile'], clients:6 }
PROD.soda = { n:'Soda Mouette', achat:1, vente:3, rayon:'boisson', effet:'sprint' }
FOURN.grossiste = { n:'Gros & Demi-gros', delai:60, remise:0, lot:20 }
```
La sauvegarde ne garde que les commerces touchés :
```js
st.com = { v:1, rng:123,
  c: { superette:{ o:1, s:[12,8,20,3], p:1, r:62, k:140, e:[['vendeur',7,2]], j:4 } },
  q: { centre:[1.05,0.9,1,1.1] } }
// o à nous, s stocks, p niveau de prix 0-2, r réputation, k caisse,
// e employés [poste, graine du nom, niveau], j dernier jour calculé, q demande du quartier
```
- **Prix** : trois boutons (« Prix d'ami », « Normal », « Piège à touristes »). Pas de tableau.
- **Employé** : un nom, un défaut drôle, un effet. Exemple : « Dédé : rapide, mais mange les chips ».
- **Entreprise** : un simple regroupement de commerces. Trois du même type donnent une enseigne et une remise. À garder pour plus tard.
- Les produits de magasin ne vont **pas** dans `BetonUsine.ITEMS`. `sellables()` les ajouterait à chaque quartier, et les tirages au hasard des parties changeraient (`m3-eco.js:153-165`).

## 3. Commerce visitable

**À réutiliser**
- De l'usine : l'intérieur 3D séparé pendant que la ville est en pause, `rt.inside`, les employés animés (`3d/usine.js:334-361`), le retour à la porte.
- De la friperie : le catalogue, l'achat, et surtout le nettoyage de sauvegarde (`nettoyer`, `m10-scene.js:73-79`).
- De la rue : portes, bulles et gestes des passants.

**À créer** : marcher dedans, avec une position locale `rt.loc` distincte de `player.x/y`. La position sauvegardée reste ainsi celle de la porte.

**Boucle « coup de feu », 45 s**
- Les clients entrent avec une bulle montrant un produit.
- Bouton 1, selon l'endroit : prendre, servir, encaisser ou remplir.
- Bouton 2 : baratiner (rend de la patience) ou plaquer un voleur.
- Servir vite fait monter un multiplicateur et une pluie de pièces. On peut partir à tout moment : l'employé prend le relais.
- À plusieurs, l'un sert, l'autre remplit, le troisième court après le voleur.

**Chez les autres**
- Acheter un petit bonus.
- Chaparder quand le vendeur regarde ailleurs (jauge comme dans les missions d'infiltration).
- Braquer : courir entre trois caisses avant la sirène, au lieu d'attendre 6 s immobile (`m4-action.js:761-770`).
- Échec : sorti à coups de balai, retour en 2 s.

## 4. Économie dynamique
- **Demande** : 4 familles par quartier, entre 0,6 et 1,5. Chaque vente la baisse, puis elle revient vers sa cible.
- **Absence** : formule directe, sans boucle : `d(T) = cible + (d0 − cible) × exp(−k·T)`. Ventes = le plus petit de trois nombres : stock, clients possibles, place en caisse. Garder le plafond de 15 min hors du jeu (`core.js:284`). Pour une région absente, calculer à l'arrivée ou une fois par heure de jeu.
- **Événements** : fonction du jour et de la graine, comme `scenes()` (`m9-rue.js:323`). Rien à sauvegarder. Exemple : canicule, les sodas partent deux fois plus vite.
- **Saisons** : 7 jours de jeu, soit 2 h 48. En dernier.
- **Concurrence** : un rival par quartier. Le contrer est une action (tracts, sabotage bouffon), pas un réglage.
- **Garde-fous** :
  - revente toujours sous le prix d'achat ;
  - le vol prend la vraie caisse, avec un délai d'un jour par commerce ;
  - voler sa propre boutique ne crée pas d'argent ;
  - caisse et stock plafonnés ;
  - loyer, salaires et rénovations comme puits réguliers, sans jamais retirer le commerce au joueur.
- **Blanchiment** : un commerce actif donne un bonus de ×1 à ×1,5 au débit actuel, jamais moins que l'existant.

## 5. Coût [Estimé, sauf mention]

| Élément | Budget |
|---|---|
| Commerce fermé au regard | 1 calcul toutes les 5 s, ou 60 s s'il est loin |
| Commerce avec joueur | 10 décisions/s, 8 clients au plus, 1 vendeur |
| Sauvegarde | 150 à 250 octets par commerce touché, 40 Ko au plus pour 200 |
| Réseau dans la salle | environ 3 Ko/s par invité |

- Une partie neuve pèse 6,2 Ko [Calculé]. Elle est réécrite toutes les 4 s (`ui.js:102`).
- **Piège réseau [Lu]** : chaque `act` d'un invité renvoie tout le monde partagé, toutes les grilles d'usine comprises (`m5-coop.js:320-323, 426`). Le service doit donc passer par les commandes déjà transmises (`mx`, `my`, `enter`, `attackPressed`). `act` reste réservé aux achats et réglages.
- **Même stock, deux joueurs** : l'hôte traite les demandes l'une après l'autre. Le second reçoit « Trop tard ». Mais l'invité voit « accepté » tout de suite (`coop-ui.js:182`) : attendre la vraie réponse avant de montrer l'objet.
- **Marche en coop** : ajouter `loc` à `RT_KEYS` (`m5-coop.js:24`), à `mates` (`:223`) et à `applyClaim`, qui refuse tout déplacement à l'intérieur (`:169`).

## 6. Compatibilité
- Ajouter `st.com` par `newGame`, avec un nettoyage au chargement. Les anciennes parties se complètent seules (`core.js:248`). Une ancienne version du jeu garderait le champ sans le lire.
- Ne changer ni `VERSION`, ni les clés `beton.*`, ni les identifiants de lieux.
- `fa1` à `fa4` restent dans `st.props`. `st.com` n'ajoute que stock et clientèle.
- Prendre une suite de hasard séparée, comme `st.side.rng` (`m6-empire.js:14`).
- Compléter `types/gtc.d.ts` et `slowSnap`.

## 7. Étapes

| # | Contenu jouable | Effort / risque | Fichiers | Essais |
|---|---|---|---|---|
| 0 | Mesure des gains par source ; corriger livreur puis bourse | petit / moyen | m3, m6, nouvel essai | robots avant et après |
| 1 | Supérette : horaires, stock, achat à la porte | petit / faible | `m12-commerce.js`, core, `ui.js:297`, types | règles, vieille sauvegarde |
| 2 | Entrer et marcher, seul et en coop | gros / élevé | m2, m5, nouveau `3d/interieur.js` | 2 joueurs, mémoire, images/s |
| 3 | Coup de feu, vol, braquage | moyen / moyen | m12, HUD, sons | robots, dernier article disputé |
| 4 | Achat, employés, livraisons, lien au blanchiment | moyen / moyen | m12, m3, m6 | rentabilité, absence |
| 5 | Laverie puis pizzeria, **par fiche seulement** | moyen / faible | fiches, les 4 listes de types | ajout sans toucher aux règles |
| 6 | Demande, événements, rival | moyen / moyen | m12 | 10 h simulées sans dérive |
| 7 | Régions, enseignes, saisons | moyen / moyen | m12, m11 | calcul résumé contre détaillé, écart < 10 % |

**Première tranche : étapes 1 à 4 sur la seule supérette.**

**Robots d'équilibrage** (modèle : `beton.test.js:345-391`) : quatre profils (absent, actif, pressé, tricheur), 50 graines, 3 h simulées. Cibles de départ [Estimé] :
- commerce laissé seul : 60 à 120 €/min ;
- coup de feu : 250 à 400 € par partie de 45 s, soit au niveau du taxi ;
- achat remboursé en 45 min si l'on joue, 2 h sinon ;
- le tricheur ne dépasse pas 1,3 fois l'actif ;
- aucun moment de plus de 5 s sans action possible.

## À ne pas faire
- Simuler chaque client de chaque ville, ou donner une grille d'usine à chaque commerce.
- Mettre curseurs de prix, factures ou péremption à gérer à la main.
- Couper le blanchiment express d'un coup : un essai fixe ses 35 % (`beton.test.js:189`), et les joueurs comptent dessus.
- Corriger la bourse et ajouter les commerces dans la même livraison : on ne saurait plus ce qui a changé l'équilibre.
- Fermer ou confisquer un commerce pendant l'absence.

## Dépendances et conflits
- **Multi-régions** : identifiants uniques et fiches par région. Le marché grossit avec chaque quartier visité et part toutes les 2 s en coop. `bestDistrict` ne regarde que la région en cours (`m3-eco.js:210-214`) : l'usine d'une autre ville vend donc ici. Décider aussi qui résume les usines lointaines.
- **Optimisation 3D** : l'intérieur doit suspendre la ville et libérer ses textures. L'étape 2 dépend de ce budget et de la première personne à pied.
- **Direction artistique** : le plan et les meubles viennent d'elle. L'étape 1 peut avancer sans. À trancher : la supérette de Port-Lagune, ou l'épicerie de Costa Lumbre prévue par la vision. La même fiche sert aux deux.
- **Travail en cours** : `ui.js`, `m2-ville.js`, `m5-coop.js` et `core.js` sont les points de collision. Attendre la fin de l'étape 3 actuelle.

## Incertitudes
- Gains du taxi, poids réseau, taille d'une grosse partie et images/s : non mesurés.
- Le chiffre du coffret suppose une chaîne parfaite. Celui du livreur est un plafond, avec un coffre toujours plein.
- Le plaisir des 45 s ne se prouve pas avec des robots : il faut un prototype joué.
- Décision pour la personne qui possède le projet : accepte-t-elle de réduire la bourse et le livreur dans les parties en cours ?
