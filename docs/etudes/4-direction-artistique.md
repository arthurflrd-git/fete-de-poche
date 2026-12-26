# Rapport : direction artistique de Grand Thune City

**Méthode.** Je n'ai modifié et lancé rien. **[L]** = lu dans le code ou les docs, **[V]** = vu dans `docs/norme/`, **[E]** = estimation. Chemins relatifs à `site/gtc/js/`.

## Résumé
1. La lumière, les ombres et le ciel sont bons. L'effet « jouet » vient des personnages, du mobilier, des couleurs et de la répétition.
2. La norme actuelle enlève le côté dessin animé, mais rend la ville grise. Une côte chaude doit rester colorée, avec des teintes passées.
3. Il ne faut pas étendre la norme façade par façade. Un atlas de modules partagé viserait 60 Mo pour toute la région, contre environ 80 pour deux îlots.
4. Priorité : couleur, usure, ombres de contact, néons et reflets mouillés. Aucun effet plein écran en qualité moyenne.
5. Nom conseillé : **Palétuve**. Échantillon : une rue, une épicerie, une berline, trois passants, à 17 h 45 et 22 h.

## Constats

**Ce qui marche**
- Ciel réglé heure par heure (`3d/ciel.js:18`), ombres douces allégées (`3d/moteur.js:207`), étalonnage sans passe supplémentaire (`moteur.js:218`) [L].
- Vitrines avec une vraie pièce derrière la vitre, sans triangle en plus (`3d/norme.js:159`) [L]. C'est le meilleur gain visible (`facade.jpg`) [V].
- Palmiers et silhouettes d'immeubles crédibles (`large.jpg`) [V].

**Ce qui fait jouet**
- **Personnages** : visage en pastilles (`3d/persos.js:114`), vêtements unis sans plis, chemises vives (`m2-ville.js:32`), blouson rose du héros (`m10-scene.js:29`) [L].
- **Voitures** : formes arrondies et modernes, peinture neuve, couleurs vives (`regions.js:16`) [L] ; coupé violet dans `large.jpg` [V].
- **Mobilier** : borne, boîte jaune et parasol lisses (`carrefour.jpg`) [V].
- **Repères de jeu** : le ruban rose et la colonne violette dominent l'image (`rue.jpg`) [V] ; code dans `3d/reperes.js:60` et `:85` [L].
- **Rupture de style** : enseigne « Vis sans faim » en lettres de BD face à la rue refaite (`rue.jpg`) [V].
- **Excès inverse** : façades beiges et noires, coulures partout, guichetiers identiques en rang (`carrefour.jpg`) [V].
- **Anachronisme** : des passants utilisent un smartphone ou font un selfie (`persos.js:643`) [L].

## « Réalisme cinématographique » : effet contre coût [E]

| Rang | Moyen | Effet | Coût |
|---|---|---|---|
| 1 | Palette par région et par heure, une seule couleur forte par plan | très fort | nul |
| 2 | Repères de jeu plus discrets | fort | nul |
| 3 | Ombres de contact, dessous de corniches foncés | fort | faible |
| 4 | Usure ciblée : sel, rouille, soleil | fort | faible |
| 5 | Néons : tube, halo au mur, traînée au sol mouillé | très fort la nuit | faible |
| 6 | Densité par grappes (câbles, climatiseurs, journaux), avec des vides | fort | moyen |
| 7 | Plis de tissu et visage calculés dans le shader | fort de près | moyen |
| 8 | Caméra à pied : angle de 60° (`moteur.js:155`) ramené à 52-55° | moyen | à tester |
| 9 | Brume de chaleur, air salin | moyen | presque nul |

**Hors de portée** sur GT 710 et mobile : photoréalisme, reflets exacts, lumière indirecte en temps réel, visages réalistes, flou de profondeur permanent. Ce flou reste possible en mode photo.

## Nom de la région
« Vice » + côte + années 1980 reprend les trois marqueurs d'un jeu très connu.

| Nom | Pourquoi |
|---|---|
| **Palétuve** | du palétuvier ; court, lié aux marais |
| Santalba | « aube » ; sonne comme une vraie ville |
| Corallune | corail et lune ; ville de nuit |
| Flamboise | du flamboyant, arbre rouge |
| Mangrelle | mangrove ; plus populaire |
| Isolune | île et lune ; plus rêveur |
| Costa Lumbre | « côte de braise » |
| Cap-Lumen | phare et néons |
| Baie-Vermeille | couchant ; proche d'un lieu réel, la Côte Vermeille |
| Port-Mirande | portuaire ; trop proche de « Port-Lagune » |

Une recherche rapide n'a trouvé aucun jeu utilisant ces noms. Flamboise et Mangrelle n'ont pas été cherchés. Vérification sérieuse à faire avant publication.

## Bible visuelle courte
**Idée :** une station balnéaire des années 1930 à 1950, fatiguée, que l'argent facile repeint façade par façade. Le neuf côtoie l'écaillé.

**Base réelle :**
- Art déco tropical : visières de béton, enduit, hublots, frises, pavé de verre ([PBS](https://www.pbs.org/wgbh/americanexperience/features/miami-beach-deco/), [Miami & Beaches](https://www.miamiandbeaches.com/things-to-do/history-and-heritage/art-deco-architecture)).
- Modernisme : blocs ajourés, toits plats débordants, angles arrondis, néons ([Ville de Miami Beach](https://www.miamibeachfl.gov/architecture/mimo-miami-modern/)).
- Les pastels datent surtout des repeints de la fin des années 1970 et des années 1980 ([MDPL](https://mdpl.org/?p=5246)). Il faut donc mélanger façades repeintes et façades crème d'origine.

**Quartiers**
1. **La Corniche** : hôtels Art déco de 3 ou 4 étages, terrasses, plage.
2. **Les Enseignes** : motels modernistes, piscines, grands mâts lumineux.
3. **Verre-Fumé** : banques en verre bronze, grues, parkings.
4. **Petit-Comptoir** : commerces populaires, enseignes peintes à la main. **C'est le quartier de l'échantillon.**
5. **Bassin-Rouille** : port, entrepôts frigorifiques, cargos.
6. **Les Échasses** : marais, cabanes sur pilotis, mangrove.

**Repères lointains :** tour bronze à couronne lumineuse, château d'eau rayé, pont basculant, plongeoir de béton, mât radio rouge.

**Nature**
- Plage large, sable beige-gris, cabanons de surveillance géométriques.
- Eau turquoise près du bord, sombre au large, brune dans les marais.
- Cocotiers penchés, palmiers droits, bougainvilliers, palétuviers.

**Néons :** un tube par contour, trois couleurs au plus par façade, 10 à 15 % de tubes éteints ou tremblants.

## Palettes (points de départ à régler sur photo)

| | Jour | Crépuscule | Nuit | Orage |
|---|---|---|---|---|
| Zénith | `#2F6FA8` | `#2B3C74` | `#0B1228` | `#3A454C` |
| Horizon | `#B9CCD0` | `#E08A6A` | `#2C3354` | `#7C8784` |
| Lumière directe | `#FFE6C0` | `#FF9A5C` | `#8FA6D8` | `#AEB9B8` |
| Ombre | `#5E6E80` | `#5A4A6C` | `#161A2C` | `#39434A` |
| Mer | `#2A8C94` | `#3E5670` | `#0E2338` | `#35514F` |

- **Murs :** crème `#CDBFA3`, rose passé `#BF8F84`, menthe `#8FB0A0`, bleu lavé `#86A3B0`, jaune sel `#C4A869`, béton `#9A9388`. Rien de plus clair que `#D0C4AE`.
- **Accents (5 % de l'image) :** corail `#B5503C`, sarcelle `#1F6A6A`, bordeaux `#6A2430`.
- **Néons :** rose `#FF4F7E`, turquoise `#35D0C8`, ambre `#FFA63A`.

## Grammaire de bâtiments
- **Trame :** module de 32 unités (une tuile), étage de 30-31. Le rez-de-chaussée fait déjà 41 (`3d/monde.js:689`) [L].
- **Empilement :** socle, commerce, étages, couronnement, toit.
- **20 modules partagés :** 6 fenêtres (dont hublot et jalousie), 3 balcons, 2 visières, bloc ajouré, pavé de verre, coursive, escalier, frise, 3 couronnements, 2 entrées, angle arrondi.
- **Familles :** hôtel déco, motel en L, immeuble de rapport, boutique basse, tour bronze, entrepôt, cabane.
- **Rez-de-chaussée :** les vitrines existantes, plus rideau métallique, store, seuil en granito et porte visitable.
- **Toits :** climatiseurs, citerne, édicule, antenne, dos d'enseigne. Aucun objet géant.
- **Graine :** famille, largeur, symétrie, teinte, âge (neuf, passé, écaillé), 2 accidents au plus. Jamais deux voisins de même famille et même teinte.

## Véhicules
Chaque silhouette est un habillage visuel d'un type existant, à la même longueur à 5 % près : la conduite et les sauvegardes ne changent pas.

| Nom | Silhouette | Base |
|---|---|---|
| Palourde | citadine cubique | citadine |
| Ministre 8 | berline longue, trois volumes nets | berline |
| Cormoran | break à flancs façon bois | berline |
| Espadon | coupé en coin, phares escamotables | sport |
| Rascasse | gros coupé des années 1970, fatigué | muscle |
| Flâneuse | cabriolet, capote claire | luxe |
| Dorade | fourgon à face plate | van |
| Tatou | tout-terrain anguleux | van |

- Chromes, pare-chocs épais, peinture mate au soleil, rouille basse. 70 % de teintes ternes dans le trafic.
- « Comète » (`m2-ville.js:14`) a existé comme vraie voiture française dans les années 1950, de mémoire : à vérifier.

## Personnages
- Garder le squelette, les 6 morphologies (`m10-scene.js:55`) et les tenues.
- Réduire yeux et pupilles, ajouter plis, ombre sous le menton et variation de peau.
- **Tenues :** chemisette ouverte, lin froissé, polo rayé, robe portefeuille, short court, tailleur à épaules larges, bleu de travail.
- **Coiffures :** permanente, nuque longue, brushing, cheveux gris courts.
- **Démarches :** pressée, flâneuse, âgée, chargée, fatiguée.
- **Gestes :** journal, cigarette, glace, cabine téléphonique, à la place du smartphone.
- Âge, métier et tenue sont tirés sans lien avec la couleur de peau. Aucun accent ni accessoire « ethnique ».

## Intérieurs
Six commerces : épicerie, laverie, snack à comptoir, coiffeur, bar dansant, vidéoclub.
- **Pièces modulaires de 20 unités :** sol, mur, plafond, comptoir, rayon, frigo, table, caisse, porte de réserve.
- **Lumière :** une ambiance, une lumière directe venant de la vitrine, tubes émissifs, ombres peintes dans les sommets.
- **Continuité :** même fond et mêmes couleurs que la vitrine vue de la rue.
- `SALLES` (`3d/usine-modeles.js:414`) est fait pour une vue en maquette : reprendre l'idée, pas les pièces.

## Budget visuel par scène [E, sauf plafonds du projet]

| | Rue | Intérieur |
|---|---|---|
| Appels de dessin | ≤ 180 (règle actuelle) | ≤ 90 |
| Triangles | ≤ 350 000 (règle actuelle) | ≤ 120 000 |
| Textures propres | ≤ 60 Mo | ≤ 25 Mo |
| Personnes proches | 12 | 6 |

**Détail des 60 Mo :** modules 2048 × 1024 couleur + relief (21), trois matières 512 (8), trois sols 512 (8), vitrines (11), enseignes et néons (11). Aujourd'hui, une seule façade en 1024 avec relief coûte environ 11 Mo (calculé d'après `norme.js:48`).

## Port-Lagune
- Même lumière, mêmes proportions, même usure. Identité différente : port plus frais, brique, bleu ardoise, humour des enseignes conservé.
- Convertir par quartier avec le même atlas, après validation de Palétuve. D'abord police des enseignes et couleurs vives, ensuite objets géants des toits.
- Garder la mouette, la Tour Thune et les noms.

## Ressources CC0
[Poly Haven](https://polyhaven.com/license) et [ambientCG](https://ambientcg.com) sont en CC0 : usage commercial et redistribution permis, crédit non obligatoire.
- **Pour :** matières plus vraies (enduit, bitume, sable).
- **Contre :** téléchargement, style mélangé, règle actuelle « aucun fichier image », aucune économie de mémoire graphique.
- **Avis :** non pour l'échantillon. Les utiliser comme références à l'œil. Si le sol peint déçoit, tester deux matières 512, avec l'accord de la personne. Éviter les modèles 3D tout faits.

## Échantillon de validation
**Contenu :** 60 m de rue à Petit-Comptoir, quatre façades, l'épicerie, une Ministre 8, trois passants (retraité, employée, livreur). Vues à 17 h 45 et 22 h sur sol mouillé.

**Critères**
- ≥ 53 images/s en moyen sur GT 710, et au plus 10 % de temps d'image en plus à vue comparable.
- ≤ 180 appels, ≤ 350 000 triangles, ≤ 60 Mo de textures propres.
- Moins de 2 % de pixels brûlés, hors soleil, lampes et néons.
- Moins de 8 % de pixels très saturés à 17 h 45.
- Aucun module identique côte à côte sur plus de trois travées.
- Aucun objet postérieur à 1989.
- Entrée dans l'épicerie en moins de 1 s.
- Quatre photos fixes, puis validation par la personne.

## Étapes

| # | Étape | Effort | Risque | Fichiers |
|---|---|---|---|---|
| 1 | Nom, palettes, planche de référence | petit | faible | `docs/` |
| 2 | Palette par région, repères discrets | petit | moyen | `ciel.js`, `moteur.js`, `reperes.js` |
| 3 | Atlas de modules et quatre façades | grand | élevé | nouveau fichier 3D, `norme.js` |
| 4 | Ministre 8 et trois passants | moyen | moyen | `vehicules.js`, `persos.js` |
| 5 | Épicerie | grand | élevé | nouveau fichier, contrat commerces |
| 6 | Néons mouillés, mesures, validation | moyen | moyen | `effets.js`, tests |
| 7 | Extension par quartier | grand | moyen | région |

## À ne pas faire
- Étendre `ZN` à toute une ville.
- Ajouter une lampe par néon ou des effets plein écran en moyen.
- Tout salir ou tout griser.
- Mettre du rose et du turquoise partout.
- Créer des véhicules qui changent la physique.
- Refaire Port-Lagune avant validation.

## Dépendances et conflits
- **Optimisation 3D :** accord nécessaire sur le format de l'atlas, le relief et le budget. Même zone de travail : `norme.js`, `monde.js`, `moteur.js`.
- **Multi-régions :** il faut des champs `palette` et `epoque` dans la fiche, et une construction de façades sortie de `monde.js`, écrit pour Port-Lagune.
- **Économie :** une seule fiche par commerce (type, plan, meubles, stock, horaires). Le stock change le remplissage des rayons, pas le plan.
- **Étape 3 en cours :** ne toucher à aucun fichier 3D avant sa fin.

## Incertitudes
- Je n'ai pas vu le jeu en mouvement. Les photos datent du 26 décembre au matin.
- Aucun vrai téléphone n'a été essayé, selon la doc.
- Le coût d'un atlas de modules en triangles et en bavures de texture au loin reste à mesurer : c'est le premier risque.
- Codes couleur non testés dans le moteur.
