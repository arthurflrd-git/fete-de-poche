# Ajouter un jeu à Fête de poche

Chaque jeu est **un fichier** `site/js/games/<id>.js` (+ optionnellement `site/css/games/<id>.css`).
Pour le brancher, ajouter dans `site/index.html` :

```html
<link rel="stylesheet" href="css/games/<id>.css">   <!-- dans le bloc « CSS des jeux » -->
<script src="js/games/<id>.js"></script>             <!-- dans le bloc « Jeux », avant ui.js -->
```

Rien d'autre à toucher : le salon, la soirée, les points et le podium sont gérés par le cœur.
Scripts simples, pas de build, pas de modules ES. Toute l'interface est en **français**.
URL relatives uniquement (le site est servi sous un sous-dossier GitHub Pages).

## Modèle

- **L'hôte fait autorité.** Toute la logique tourne chez l'hôte (`hostInit`, `hostInput`, `hostTick`).
- Les téléphones envoient des **entrées** (`ctx.send(msg)`) et reçoivent un **snapshot** (`snapshot(state, pid)`) ~20 fois/s.
- L'hôte est lui aussi un joueur (pid `'h'`) : il passe par exactement le même chemin (boucle locale).
- Le haut du fichier (logique) ne doit **pas toucher au DOM** : il est chargé dans Node par `tests/run.js`.
  Le DOM n'est utilisé que dans `mount` / `render` / `unmount`.

## `Core.registerGame({...})`

```js
(function (global) {
  'use strict';
  Core.registerGame({
    id: 'monjeu',               // = nom du fichier
    n: 'Mon jeu',               // nom affiché
    desc: 'Règle en une ou deux phrases (affichée à l’intro).',
    min: 2, max: 8,             // nombre de joueurs
    orient: 'portrait',         // 'landscape' (le cœur affiche « Tourne ton téléphone » sur mobile) ou 'any' (les deux)
    options: [                  // facultatif : choix proposés dans le salon quand ce jeu est lancé seul
      { id: 'circuit', n: 'Circuit', choices: [['random', 'Aléatoire'], ['anneau', 'Anneau']] }
    ],                          // → opts.circuit dans hostInit (absent si 'random' ; valeurs inconnues filtrées)
    icon: '<svg viewBox="0 0 64 64">…</svg>',  // icône originale, contour #1E1A3A, 3 px
    how: 'Glisse pour bouger · « Saut » pour sauter',  // facultatif : commandes résumées, affichées à l'intro

    // ---- HÔTE (pur, sans DOM) ----
    hostInit: function (players, opts) { return state; },
    hostInput: function (state, pid, msg) { /* applique une entrée */ },
    hostTick: function (state, dt) { /* dt en secondes (~0,05) */ return null; /* ou { ranking: [pid, …] } */ },
    hostLeave: function (state, pid) { /* optionnel : joueur exclu en cours de partie */ },
    snapshot: function (state, pid) { return {/* données pour CE joueur */}; },
    bot: function (snap, pid, level) { return null; /* ou un msg comme ctx.send */ },  // optionnel mais fortement conseillé
    botLevels: true,            // facultatif : le jeu gère lui-même level = 'facile' | 'normal' | 'fort'

    // ---- CLIENT (DOM) ----
    mount: function (el, ctx) {},       // construit l'interface dans el (plein écran sous la barre du haut)
    render: function (snap, ctx) {},    // appelé à chaque snapshot reçu (seulement s'il a changé, ou 1×/s)
    unmount: function () {}             // nettoie : timers, rAF, écouteurs, WebGL…
  });
})(typeof window !== 'undefined' ? window : globalThis);
```

### Détails

| Fonction | Notes |
|---|---|
| `hostInit(players, opts)` | `players = [{pid, name, color, skin, bot}]`. `opts = {mode, theme, round, rounds, …}` où `opts.theme` est **l'objet thème** (voir plus bas). Renvoie un état JSON-able ou non (il ne quitte jamais l'hôte). |
| `hostInput(state, pid, msg)` | `msg` = ce que le client a passé à `ctx.send`. **Valider tout** (tour, bornes, type) : un client peut envoyer n'importe quoi. N'est appelé que pendant la phase de jeu. |
| `hostTick(state, dt)` | 20 Hz. Pour de la physique (course, arène), faire des sous-pas internes (`while (acc >= 1/60) …`). Quand la partie est finie, renvoyer **une fois** `{ ranking: [pid1er, pid2e, …] }` : le cœur affiche encore les snapshots 3 s (écran de fin du jeu), puis le podium. Les pid manquants sont ajoutés en fin de classement. |
| `snapshot(state, pid)` | Peut contenir des infos privées (main de cartes…). Garder petit (< ~4 Ko) : il part 20×/s. Arrondir les nombres (`Math.round(x*100)/100`), éviter les valeurs qui changent pour rien. |
| `bot(snap, pid, level)` | Appelé à chaque tick pour chaque robot (mode solo, mode dev, tests Node). Rester sans état ; pour « réfléchir lentement », renvoyer une action avec une probabilité (`Math.random() < 0.1`). `level` vient du salon solo (« Niveau des robots »). Sans `botLevels: true`, le cœur règle le niveau lui-même : *facile* saute ~1 tick sur 2, *fort* rappelle `bot` si le 1er appel n'a rien rendu. Avec `botLevels: true`, c'est au jeu de doser (hésitation, bruit, stratégie). Vérifier avec `node tests/botlevels.js monjeu 60` : le rang moyen doit aller fort < normal < facile. |
| `render(snap, ctx)` | Mettre à jour le DOM sans tout recréer (comparer des chaînes, cf. `cards.js`). Pour une animation fluide (course, arène) : boucle `requestAnimationFrame` lancée dans `mount`, qui **interpole** entre les deux derniers snapshots ; `render` ne fait que stocker. |

### Points

Le cœur convertit le classement : 1er **10**, 2e **7**, 3e **5**, 4e **3**, suivants **1**.
Les scores internes du jeu (pièces, manches…) ne servent qu'à produire ce classement.

### `ctx` (côté client)

| Champ | |
|---|---|
| `ctx.me` | mon pid |
| `ctx.players` | liste `[{pid, name, color, skin, connected, ping, bot, host}]` (à jour) |
| `ctx.player(pid)` | un joueur |
| `ctx.avatar(pid, size)` | HTML : pastille ronde avec le skin 2D du joueur |
| `ctx.skinSVG(skin, color, size)` | SVG brut d'un skin |
| `ctx.send(msg)` | entrée vers l'hôte (objet JSON simple, petit) |
| `ctx.sfx(name)` | sons synthétisés : `tap play draw error alert ding win bad whoosh turn go join tick fanfare` |
| `ctx.vibrate(ms \| [motif])` | vibration (ignorée sur iPhone) |
| `ctx.tone(freq, dur, type?)` | note libre (Hz, s, `'triangle'` par défaut) — respecte la sourdine ; `PartyKit.tone` passe par là |
| `ctx.hostNow()` | heure estimée de l'hôte en ms (base `Date.now()`, décalage mesuré par le ping) — pour caler un compte à rebours ou un rythme |
| `ctx.theme` | objet thème du jeu en cours (ou `null`) |
| `ctx.spectating` | `true` si l'écran regarde la partie d'un autre joueur (grand écran, retardataire) : `ctx.me` vaut alors le pid suivi et `ctx.send` ne fait rien. Le jeu est remonté (`unmount` puis `mount`) quand on change de joueur suivi. |
| `ctx.trophy(clé, valeur)` | meilleur score personnel pour les trophées locaux (ex. `ctx.trophy('eclair', 31)`) |
| `ctx.isHost`, `ctx.el` | |

L'écran de jeu (`#scr-game`) porte déjà les variables CSS du thème (`--th-sky`, `--th-ground`, …) et une couche de particules (neige, pétales…) derrière `#game-root`. Un jeu 2D peut donc simplement utiliser `background: var(--th-ground)` etc.

## Skins (`js/skins.js`)

Un joueur = pseudo + **couleur** (8, `Net.COLORS`) + **skin** (12 : robot, chat, dino, fantome, chevalier, astronaute, pingouin, renard, grenouille, pirate, lapin, magicien). La couleur teinte le corps, le skin ajoute visage + accessoire.

- 2D : `Skins.svg(skin, color, size)` (ou `ctx.avatar(pid, size)`).
- 3D : charger three.js **seulement dans votre `mount`** :
  ```js
  Skins.loadThree().then(function (THREE) {       // three.js r128 (cdnjs), chargé une seule fois
    var p = ctx.player(pid);
    var hero = Skins.makeSkin3D(THREE, { skin: p.skin, color: p.color }); // aussi : window.makeSkin3D
    scene.add(hero);   // ~1 unité de haut, pieds en y = 0, regarde vers +z
    // hero.userData.body : maillage principal (écraser/étirer pour sauts) ; hero.userData.head : groupe tête
  });
  ```
  Matériaux `MeshLambertMaterial` à facettes (léger sur mobile). Penser à `renderer.dispose()` dans `unmount`.

## Thèmes de carte (`js/themes.js`)

L'hôte choisit le décor dans le salon : Noël, Printemps, Forêt, Plage, Halloween, Espace ou Aléatoire (tiré **à chaque jeu**).
Le jeu le reçoit dans `opts.theme` (hôte) et `ctx.theme` (client) :

```js
{ id: 'noel', n: 'Noël', emoji: '🎄', particle: 'neige',
  palette: { sky, sky2, ground, ground2, accent, accent2, ink, text, fog, light, hazard },
  deco: ['sapin', 'cadeau', 'bonhomme', 'sucre-orge', 'etoile'] }
```

- `Themes.hex(theme.palette.ground)` → nombre pour `new THREE.Color(...)` ; `fog`/`light` sont pensés pour la 3D, `hazard` pour les pièges / le vide / la lave.
- `Themes.deco(name, size)` → SVG 2D d'un élément de décor (sapin, citrouille, palmier, fusée…), `Themes.DECO_NAMES` pour la liste. En 3D, s'en inspirer avec des primitives low-poly (cônes = sapins, etc.).
- `Themes.apply(el, theme)` / `Themes.particles(el, theme, n)` si vous voulez les variables ou les particules ailleurs.
- La logique (hôte) peut aussi utiliser `opts.theme.id` (ex. glace glissante sur Noël), en restant déterministe côté hôte.

## Modes du cœur

Rien à faire dans un jeu pour être compatible : Soirée, **Plateau** (dés et étoiles entre les mini-jeux, `js/plateau.js`),
**Équipes** (calculées à partir du classement du jeu), **Grand écran / spectateurs** (le cœur envoie à l'écran le snapshot du
joueur suivi) et **Prêt !** sont gérés par `core.js` / `ui.js`. Seule précaution : un jeu doit fonctionner si `render` est
appelé avec le snapshot d'un autre joueur que l'appareil (utiliser `ctx.me`, pas `Net.me`).

## Tester

1. **Node** : `node tests/run.js monjeu 4` (simule des parties complètes avec `bot`, vérifie le classement, les exceptions). `node tests/run.js` lance tout.
2. **Mode solo** : bouton « Jouer seul » de l'accueil (toi + 1 à 7 robots, niveau Facile / Normal / Fort, trophées comptés).
   **Niveaux des robots** : `node tests/botlevels.js` (tous les jeux) ou `node tests/botlevels.js monjeu 60`, `--check` pour échouer si l'ordre est faux.
3. **Navigateur, une seule page** : `index.html?dev=monjeu&bots=3` (toi + 3 robots, sans réseau).
   `&auto=1` : ton joueur est aussi un robot. `&theme=halloween` force un décor. `?dev=party&bots=3` : soirée complète. `?dev=lobby&bots=3` : salon.
   `?dev=plateau&bots=3&map=lune&turns=5` : plateau. `&screen=1` : l'hôte sert de grand écran (spectateur). `?dev=party&teams=1` : équipes.
4. **Réseau réel** : servir `site/` (`python -m http.server 8742`), créer une partie dans un onglet, ouvrir `?r=CODE` dans un autre.
   `&lag=120` sur un onglet retarde ses envois de 120 ms ± 40 (ordre conservé) pour tester prédiction et interpolation.

## Règles d'originalité

Aucun nom, personnage, visuel ou son d'un jeu existant. Formes et palettes propres, typo `Bagel Fat One` (titres) / `Bricolage Grotesque` (texte), contours encre `#1E1A3A`, ombres décalées « autocollant ».

## Pièges connus

- Les onglets en arrière-plan ralentissent `requestAnimationFrame` : ne jamais faire dépendre la **logique** du rendu.
- iOS : pas de vibration ; `DeviceOrientationEvent.requestPermission()` doit être appelé dans un clic.
- Gros contenus (carte, circuit, parcours) : ne pas les mettre dans chaque snapshot ; y mettre une **graine** (`seed`) ou un id de niveau et régénérer le décor à l'identique côté client (générateur pseudo-aléatoire déterministe).
