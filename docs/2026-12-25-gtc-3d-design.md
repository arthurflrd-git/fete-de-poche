# Grand Thune City : passage en vraie 3D

**But.** Une ville ouverte en 3D, caméra derrière le personnage, riche et agréable sur PC et téléphone.
**Original.** Port-Lagune, ses habitants, ses véhicules, ses missions et ses musiques sont inventés ici. Ne reprendre ni nom, ni logo, ni personnage, ni lieu, ni mission, ni interface, ni musique d'un jeu existant (GTA compris), ni marque réelle.

**Approches envisagées.** (1) Embellir la vue de dessus 2D : peu de gain. (2) Refaire un jeu 3D à zéro : on perd 40 tests, la coop et les sauvegardes. (3) **Retenu** : garder la simulation telle quelle et remplacer seulement l'affichage et les commandes. La vue 2D reste en option et sert de secours sans WebGL.

## Règles
- La simulation (`m1`…`m7`, `core`) reste sans DOM ni Three.js. Les parties 3D la **lisent**, ne la modifient jamais.
- Clés de sauvegarde `beton.*` inchangées ; anciennes sauvegardes lisibles.
- three.js **r128** global (`ctx.THREE`), aucune autre bibliothèque ni fichier image/son externe : textures en canvas, sons synthétisés.
- JavaScript ES5 (`var`, fonctions), commentaires en français, un seul fichier par partie.
- Joystick + 2 boutons maximum pour jouer.

## Repère
Ville en unités (10 unités ≈ 1 m, tuile T = 32, ville de 114 × 114 tuiles, x à droite, y vers le bas).
En 3D : `X = x`, `Z = y`, `Y = hauteur`. Un modèle qui regarde vers +X avec le cap `a` prend `rotation.y = -a`.
Route : hauteur 0. Trottoir, herbe, dalle : 1,6 (`ctx.solY(x, y)`). Mer et bassins : −7. Un personnage mesure 18 unités, une voiture environ 42 × 22 × 14.

## Une partie
`GTC3D.parties.<nom> = function (ctx) { …; return { maj: function (vue) {}, evenement: function (st, e) {}, qualite: function (q) {} }; };`
- `ctx` : `THREE, scene, camera, renderer, V` (BetonVille)`, ville` (`V.city()`)`, T, q` (`niveau` 0-2, `ombres`)`, solY, hauteur(b), hauteurTuile(x, y), env` (texture d'environnement posée par `ciel`)`, partie(nom), overlay` (canvas 2D plein écran)`, cam`.
- `vue` : `st, dt` (0 en pause)`, t, reel, lum {dark 0-0.55, warm, night, day 0-1}, meteo {rain, fog, cloud}, orage, x, y` (point suivi)`, demo` (écran titre)`, capot` (caméra intérieure)`, W, H, od` (densité de l'overlay).
- Ordre : ciel, monde, mobilier, vehicules, persos, effets, reperes.

| Partie | Contenu | Fournit aux autres |
|---|---|---|
| ciel | ciel, soleil et ombres, lune, étoiles, nuages, mer, brouillard, pluie, éclairs, horizon | `ctx.env`, `ctx.nuit` (0-1), `ctx.humide` (0-1) |
| monde | sol, routes, marquages, quais, bâtiments, enseignes, fenêtres allumées, monuments fixes | |
| mobilier | arbres, lampadaires, feux, bancs, objets renversables, grande roue, grues, phare, oiseaux | |
| vehicules | toutes les entrées de `V.CARS`, roues, phares, gyrophares, dégâts, hélicoptère | `assises(vue)` : pilotes visibles [{x,y,h,a,pose,col}] |
| persos | joueur, passants, police, gangs, coéquipiers, animations | |
| effets | particules, balles, explosions, traces de pneus, textes flottants | `texte(x,y,txt,col)`, `particule(o)`, `eclat(x,y,h,col,force)` |
| reperes | halos, itinéraire GPS, épingles, noms, cônes de vigilance, zones, portes de course, billets dorés | |

## Performances
Cible : 60 images/s sur PC modeste (GeForce GT 710), 30 ou plus sur téléphone récent. Au plus 180 appels de dessin et 350 000 triangles en qualité moyenne.
Fusionner le décor fixe par matériau, `InstancedMesh` pour tout ce qui se répète (`frustumCulled = false`), aucune allocation par image dans les boucles, aucune lumière ajoutée hors `ciel` et `effets` (halos additifs à la place).
Piège r128 : deux `InstancedMesh` qui partagent un matériau doivent être tous les deux teintés (`setColorAt`) ou aucun. Les couleurs claires sont vite surexposées : choisir des teintes plus sombres. Couleurs hexadécimales : `convertSRGBToLinear()` pour les couleurs de matériau et de sommets.

## Vérifier
`node tools/photo-gtc.js jeu --at 2,5` (options en tête du fichier), regarder les images, puis `node tests/beton.test.js`.

## Troisième vague : une ville plus grande et plus vivante
Tout reste original (noms, lieux, engins, personnages, dialogues, musiques). Anciennes sauvegardes lisibles, coop conservée, aucune fonctionnalité retirée.

| Chantier | Contenu | Fichiers |
|---|---|---|
| Large | île accessible par la mer et les airs, engin volant, tremplins et cascades | `m8-large.js` (nouveau), `m2-ville.js` (tuiles, collisions, `drive`), `m4-action.js`, `3d/ile.js` (nouveau), `3d/monde.js`, `3d/ciel.js`, `3d/vehicules.js`, `3d/moteur.js` (caméra de vol) |
| Rue | circulation qui respecte feux et priorités, passants qui traversent et vivent leur journée | `m9-rue.js` (nouveau), `m2-ville.js` (seulement `spawnTraffic`, `chooseNext`, `stepNpcCar`, `spawnPed`, `stepCiv`), `3d/mobilier.js`, `3d/effets.js` |
| Scène | plans de caméra des missions, garde-robe, mode photo | `m10-scene.js` (nouveau), `3d/cinema.js` (nouveau), `m6-empire.js`, `m7-ville-vivante.js`, `3d/persos.js`, `ui.js`, `style.css` |
| Usine | grille d'usine et plan de défense en 3D | `3d/usine.js` et `3d/usine-modeles.js` (nouveaux), `render-usine.js`, fonctions usine et défense de `ui.js` |

Fichier partagé (`m2-ville.js`, `ui.js`, `index.html`, `m5-coop.js`, `moteur.js`, tests) : modifications courtes et ciblées, relire juste avant d'écrire, ne jamais réécrire le fichier entier. Chaque chantier a son propre fichier de tests `tests/gtc-<chantier>.test.js`.
Fluidité à conserver sur GT 710 : 53 images/s ou plus en moyen, scène course.
