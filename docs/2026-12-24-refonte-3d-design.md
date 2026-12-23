# Fête de poche — refonte « jeux dignes de ce nom » (2026-12-24)

## Pourquoi
Retour de l'utilisateur après avoir tout testé en solo :
- **Bien** : Grand Parcours, Éclair, Tir aux ballons, (à la limite) Le Monstre, Arène.
- **Injouable** : Turbo Galets (kart) — prise en main et déplacements trop difficiles.
- **Pas marrant** : cartes (« Couleurs folles »), Petits chevaux — on attend son tour, rien à faire.
- **Plateau** : bonne idée gâchée par des mini-jeux à l'affichage minimaliste.

Ce qui fait les bons jeux : **tout le monde joue en même temps**, **commandes simples** (joystick + 1–2 boutons),
**interaction physique entre joueurs** (bousculer), et pour Grand Parcours **une vraie 3D riche**.

## Règles pour tout nouveau jeu (anti-objectifs inclus)
1. Action **simultanée**, jamais d'attente de tour. Un joueur éliminé regarde moins de 20 s (manches courtes ou retour en jeu).
2. Commandes : **joystick à gauche + au plus 2 gros boutons à droite** sur téléphone (clavier sur PC : flèches/ZQSD + Espace/Maj). Aides automatiques (visée auto, accélération auto…) plutôt que précision.
3. **3D low-poly riche** (three.js r128 via `Skins.loadThree()`), personnages = `Skins.makeSkin3D` des joueurs, décor du thème (`ctx.theme`), ombres simples, particules, secousses de caméra, sons (`ctx.sfx`/`ctx.tone`), vibrations.
   Lisible sur un téléphone en portrait **et** en paysage (`orient: 'any'`), 60 fps sur un iPhone récent.
4. Partie 60–120 s, compte à rebours de départ, écran de fin clair (qui gagne et pourquoi).
5. Robots (`bot(snap, pid, level)`, `botLevels: true`) qui jouent de façon crédible, 3 niveaux ordonnés (`node tests/botlevels.js <id> 80`).
6. Tout le texte en français. Aucun nom, personnage, visuel ou son d'un jeu existant.
7. Contrat technique : `site/js/GAMES.md` (hôte autoritaire, logique sans DOM testable dans Node, snapshots < 4 Ko, interpolation côté client).

## Approches considérées
- **Remplacer et refaire (choisie par l'utilisateur)** : cartes et petits chevaux sortent de la Soirée et du Plateau
  (restent jouables seuls, marqués « calme ») ; kart refait avec conduite assistée ; petits jeux 2D remplacés au fur et à mesure par des jeux 3D.
- Tout refaire en 3D : trop long et garde des concepts qui n'amusent pas.
- Tout supprimer : soirée trop courte au début.

## Lots de travail
- **K — Kit 3D commun** `site/js/games/party3d.js` (`Party3D`) extrait/inspiré de Grand Parcours : création scène/renderer/lumières adaptés au thème,
  caméra qui suit (lissée), sol + décor du thème, ombres « pastille », particules (poussière, étoiles, confettis), secousse caméra,
  joystick + boutons tactiles + clavier, interpolation des snapshots, étiquettes de pseudo au-dessus des têtes, pause/nettoyage (`dispose`).
- **G1 — Peinture express** : chacun peint le sol de sa couleur en marchant ; bombes de peinture, bonus vitesse ; plus grande surface gagne.
- **G2 — Foot-boom** : foot en 3D, 2 équipes (automatiques si besoin), ballon géant physique, tir/passe auto-visés, bonus, bousculades.
- **G3 — Plateformes qui fondent** : hexagones qui s'effondrent après passage, plusieurs étages ; dernier debout gagne. Remplace « fragile » dans la rotation.
- **G4 — Bataille de boules de neige** : abris, ramassage, visée automatique, éliminations avec réapparition / points. Remplace « boules » dans la rotation.
- **KR — Kart refait** : accélération automatique, aide au virage forte, pistes larges avec murs doux, une seule commande de direction (joystick ou gauche/droite), dérapage automatique en virage, objets simples.
- **P — Plateau 3D** : plateau en 3D (personnages 3D qui se déplacent case à case, dé 3D, caméra), en gardant la logique `plateau.js`.
- **R — Rotation** : champ `calm: true` (ou `party: false`) sur cards/chevaux → exclus de Soirée/Plateau ; les anciens jeux remplacés (fragile, boules) marqués `hidden` une fois leur remplaçant validé.

## Laissé aux constructeurs
Règles fines, équilibrage, design visuel de chaque jeu, dans le respect des règles ci-dessus.
