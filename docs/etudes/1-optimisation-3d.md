# Audit « optimisation 3D » de GTC

Rien n'a été modifié ni lancé dans le projet. **[LU]** = code ou doc, **[CALC]** = calcul à partir du code, **[EST]** = estimation à mesurer. Sauf mention contraire, les fichiers sont dans `site/gtc/js/3d/`.

## Résumé
1. Le moteur est déjà bien optimisé (fusion, instanciation, secteurs, shaders allégés). Il ne faut pas le refaire.
2. Sur GT 710, le coût vient surtout des **pixels**. Les 57 images/s sont mesurées en 1280 × 720 ; en 1920 × 1080, je prévois nettement moins.
3. **Les « 99 appels » ne comptent pas les ombres** : three remet son compteur à zéro après elles. Le budget de 180 ne les voit pas non plus.
4. Le premier risque sur téléphone est la **mémoire** : environ 240 Mo de textures malgré la réduction actuelle [CALC]. Baisser la qualité n'en libère presque rien.
5. Étendre la norme à toute la ville coûte peu de mémoire **si l'ancien rendu est retiré**. Le vrai danger est de multiplier les styles et les atlas de 2048.

## Constats

**Temps GPU**
- [LU] Rue : 9,5 ms en bas, 16,9 en moyen, 19,8 en haut (`docs/NORME-GRAPHIQUE.md`). À 60 images/s, on dispose de 16,7 ms : il n'y a plus de marge.
- [CALC] « Bas » dessine 0,56 fois les pixels du moyen (`moteur.js:23`, `369`). Le rapport des temps est aussi de 0,56.
- [EST] En 1080p (2,25 fois plus de pixels), compter jusqu'à 35-38 ms avant réglage automatique.
- [CALC] Sur un écran de densité 1, « haut » et « moyen » ont la même résolution (`moteur.js:369`). La première marche automatique allège donc moins que prévu.
- [LU] Aucune passe de post-traitement : l'étalonnage est fait dans chaque matière (`moteur.js:218-225`). À garder.
- [LU] Anticrénelage ×4 toujours actif, même en bas (`moteur.js:249`). Coût jamais mesuré.
- [LU] Sol de la norme en plein écran : +20 % (hors budget).

**Ombres**
- [LU] Recalculées à chaque image, en 1024 ou 2048 (`ciel.js:357`). L'usine ne les refait qu'au besoin (`usine.js`, `rendre`) : bon modèle.
- [CALC] Couleur + profondeur : 8 Mo en moyen, 32 Mo en haut. En WebGL 2, la couleur ne sert plus à la lecture.

**Reflets**
- [LU] Le jeu avance d'une minute par seconde (`core.js:138`) et les reflets sont refaits toutes les 14 minutes de jeu (`ciel.js:489`). Toutes les 14 s environ, une lecture synchrone de la carte graphique a donc lieu (`ciel.js:477`) : à-coup probable.

**Lampes**
- [LU] Soleil, ciel, sonde, une lampe d'explosion ; la nuit passe par des halos et de l'émission. Bon choix : ajouter une lampe refait tous les programmes.

**Textures** [CALC]

| Poste (moyen) | Mo |
|---|---|
| 9 façades anciennes, 512, deux images (`monde.js:222`) | 24 |
| Ouvertures + émission, 2 × 2048 (`monde.js:323`) | 43 |
| Enseignes, 2048 (`monde.js:393`) | 21 |
| Enseignes de la norme, 2048 (`monde.js:536`) | 21 |
| Une façade de la norme, 1024, deux images (`norme.js:48`) | 10,7 |
| Véhicules, 2048 (`vehicules.js:34`) | 21 |
| Île (`ile.js:100`) | 21 |

- Sur téléphone, seules les textures de la norme sont réduites, et en partie (`monde.js:531`) : environ 48 Mo de moins, soit 243 Mo.
- **Norme sur toute la ville** : cinq façades de plus = +53 Mo ; retirer l'ancien rendu = -49 Mo. Bilan presque nul.
- **Plusieurs régions** : une seule est en mémoire, donc pas d'addition. Mais chaque style de façade ajouté dans une région coûte 10,7 Mo.

**Mémoire au chargement**
- [LU] Les copies sont rendues seulement quand *tous* les travaux sont finis (`moteur.js:313`). Le pic de démarrage reste donc entier.
- iOS plafonne les toiles 2D ; des développeurs rapportent 224, 256 ou 384 Mo selon les versions, sans chiffre officiel ([Apple](https://developer.apple.com/forums/thread/112218), [PQINA](https://www.pqina.nl/blog/total-canvas-memory-use-exceeds-the-maximum-limit/)).

**Programmes**
- [LU] Environ 50, compilés en parallèle (`chantier.js:31-41`). Correct. Le `highp` est nécessaire : positions en unités de ville, hachages, os.

**Géométrie**
- [LU] 27 Mo, tout en flottants : 48 octets par sommet greffé (`monde.js`, `maille`). Peu prioritaire.
- [LU] La réunion finale (`tasser`) n'a lieu **que** pour une ville gardée entière. Une grande région avec `flux` garde ses maillages par secteur et par matière : ses appels risquent d'exploser [EST]. Je n'ai trouvé aucun chiffre écrit.

**Qualité automatique** (`moteur.js:43-55`) : utile, mais insuffisante.
- Elle agit sous 42 images/s alors que la cible est 53.
- Elle ne remonte jamais.
- Elle ne libère pas de textures.
- Elle est suspendue pendant les travaux de fond.
- En mode économie d'énergie, iOS bride à 30 images/s ([WebKit](https://bugs.webkit.org/show_bug.cgi?id=215745)) : le jeu descendrait jusqu'au minimum sans rien gagner.

**Perte de contexte** : reconstruction prévue (`moteur.js:254`), mais à la même qualité, donc risque de boucle. Un signalement décrit iOS fermant puis rechargeant la page sans prévenir ([WebKit](https://bugs.webkit.org/show_bug.cgi?id=300782)).

## Optimisations proposées, par priorité

| # | Action | Gain | Risque | Effort | Fichiers | Mesure |
|---|---|---|---|---|---|---|
| 1 | Compter les ombres dans les statistiques ; mesurer aussi en 1080p | Chiffres justes | Nul | Faible | `moteur.js` (`stats`), `tools/mesure-gtc.js` | Appels avec et sans ombres |
| 2 | Profil « léger » décidé **avant** de peindre : textures réduites de moitié au dernier moment, dans `texture()` | Téléphone : 243 → 130-150 Mo [EST] | Enseignes plus floues de près | Moyen | `monde.js:145`, `norme.js`, `ile.js`, `mobilier.js`, `vehicules.js` | `memoire-gtc.js`, photos |
| 3 | Rendre chaque copie dès son envoi (**complément** de l'étape 3, après elle) | Pic de chargement réduit | Atlas repeints à exclure | Faible à moyen | `chantier.js:82-98` | Pic de `MEM.vivantes()` |
| 4 | Émission à demi-taille (ouvertures, île) | -24 Mo [CALC] | Très faible | Faible | `monde.js:323`, `ile.js:100` | Photos de nuit |
| 5 | Qualité automatique : reconnaître 30 images/s stables, seuil vers 50, remontée prudente, baisse mémorisée après perte de contexte ou arrêt brutal | Stabilité mobile | Oscillations | Moyen | `moteur.js:43-55`, `253` | Test à cadence simulée |
| 6 | Alléger le sol de la norme | Viser 13,2 + 10 % ms | Moins de détail | Moyen | `norme.js:141-150` | `gtc-norme.e2e.js --cout` |
| 7 | Essayer sans anticrénelage, par paramètre d'adresse | Inconnu, peut-être 1 à 3 ms [EST] | Bords crénelés | Faible | `moteur.js:249` | `--cout`, 720p et 1080p |
| 8 | Lecture asynchrone des reflets | Un à-coup de moins toutes les 14 s | Lumière en retard de quelques images | Moyen | `ciel.js:476-496` | 99ᵉ centile |
| 9 | Façades en **tableau de textures** : une matière au lieu de huit | 10 à 20 appels de moins [EST] | Repli WebGL 1 à garder | Élevé | `monde.js`, `norme.js` | Appels, programmes |
| 10 | Fusion par secteur pour les régions à `flux` | Condition des grandes villes | Mémoire et temps de fusion | Élevé | `monde.js` (`tasser`) | Région d'essai avec `flux` |
| 11 | Ombres une image sur deux, en bas de gamme seulement | 1 à 2 ms [EST] | Ombre des voitures décalée | Faible | `ciel.js` | `--cout`, vidéo |
| 12 | Compression à l'exécution (BC1 sur PC, ETC2 ou ASTC sur mobile), dans un worker | Couleurs opaques ÷8 : jusqu'à -130 Mo [EST] | Blocs visibles, chargement plus long | Élevé | nouveau module, `chantier.js` | Mo, temps, écart d'image |

Le n° 12 vient après le n° 2 et seulement si la mémoire bloque encore. Garder les reliefs non compressés ; les mipmaps seraient à calculer par le code. Le RGB sans alpha ne garantit aucun gain, et le 16 bits crée des paliers visibles.

## Budget par région (propositions, à valider)

| | Léger (téléphone, bas) | Moyen (GT 710) | Haut |
|---|---|---|---|
| Textures au total | 130 Mo | 290 Mo | 400 Mo |
| dont commun (ciel, véhicules, personnages) | 25 | 60 | 80 |
| dont région | 85 | 200 | 280 |
| dont intérieur ouvert | 20 | 30 | 40 |
| Géométrie | 15 Mo | 30 Mo | 45 Mo |
| Appels, image seule | 90 | 140 | 180 |
| Appels, ombres | 0 (30 sur bon téléphone) | 40 | 60 |
| Triangles, ombres comprises | 150 000 | 350 000 | 600 000 |
| Programmes | 40 | 60 | 65 |
| Lampes calculées | 4 au plus, dont une d'ombre | idem | idem |
| Plus grande texture | 1024 | 2048 | 2048 |
| Styles de façade par région | 6 | 8 | 10 |
| Temps d'image | 30 ms | 16,5 ms en 720p | 16,5 ms sur meilleure carte |

- Pic de toiles 2D au chargement : **150 Mo au plus** sur téléphone.
- Chaque région devrait déclarer son budget dans sa fiche, avec un test qui échoue en cas de dépassement.

## À ne pas faire
- Changer de version de three.js, ou ajouter occlusion ambiante, halo lumineux ou reflets d'écran sur GT 710.
- Ajouter de vraies lampes de rue ou d'enseigne : garder halos et émission.
- Donner à chaque quartier ses propres atlas de 2048, ou garder ancien rendu et norme ensemble dans une ville finie.
- Afficher un intérieur et la ville en même temps.
- Passer les shaders en `mediump`, ou réduire les ombres avant de les mesurer.

## Dépendances et conflits
- **Étape 3** : les n° 2, 3 et 5 touchent `moteur.js`, `chantier.js`, `monde.js`. Attendre sa fin.
- **Multi-régions** : le n° 10 est un préalable à toute ville avec `flux`. L'horizon et l'île sont écrits pour Port-Lagune. Séparer d'abord atlas communs et atlas de région.
- **Commerces** : scène séparée, comme l'usine ; intérieur libéré à la sortie ; un atlas de meubles partagé, pas un par commerce. Mêmes lampes que la rue, sinon une seconde série de programmes.
- **Direction artistique** : le plus gros risque de dépassement. Le réalisme doit venir des teintes, de l'usure commune et des formes. Pour Costa Lumbre, remplacer des styles, pas les ajouter. Néons en émission et halos.

**Ordre conseillé** : fin de l'étape 3 → 1 → 2, 3, 4 → 5 → essai sur vrais téléphones → 6, 7, 8 → 9, 10 avant Costa Lumbre complète → 12 si nécessaire.

## Incertitudes
- Aucun vrai téléphone essayé : les limites iOS citées sont des témoignages, et la chauffe est inconnue.
- Le coût séparé des ombres, de l'anticrénelage et du surdessin n'est pas mesuré ; je n'ai pas trouvé non plus de profil du temps processeur en jeu.
- Mon tableau de textures n'explique pas tout : une trentaine de Mo sur 291 ne sont pas attribués précisément.
- La valeur 1080p est une extrapolation par nombre de pixels, sans doute un peu haute.

*Note : une requête réseau sans objet est partie par erreur vers example.com, sans aucune donnée du projet.*
