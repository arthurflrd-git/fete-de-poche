# Ajouter un jeu à Fête de poche

Un jeu = une fiche dans `site/js/catalogue.js` + ses fichiers :

| Fichier | Rôle |
|---|---|
| `site/js/games/<id>-core.js` | **règles pures**, sans DOM : état, physique, robots, constantes, cartes. Expose `global.<Id>Core = {…}` |
| `site/js/games/<id>-view.js` | **affichage** : `mount`, `render`, `unmount`. Expose `global.<Id>View = {…}` (rien n'est exécuté au chargement) |
| `site/js/games/<id>.js` | `Core.registerGame({…})` : assemble les deux |
| `site/js/games/<id>-data.js` | facultatif : contenus (mots, questions, missions) |
| `site/css/games/<id>.css` | styles, tous préfixés par `.g-<id>` (classe posée par le cœur sur `#game-root`). Seuls les styles du jeu en cours sont actifs (`Loader.style`) |
| `site/art/<id>.svg` | illustration de la carte, `viewBox="0 0 320 200"`, moins de 12 Ko |
| `tests/jeux/<id>.test.js` | tests des règles |

La fiche du catalogue (nom, description, catégories `chaos` / `defi` / `ensemble`, durée, dépendances) est connue avant que le code soit
chargé ; `js/loader.js` charge ensuite les fichiers dans l'ordre. **Rien à ajouter dans `index.html`.**
Le salon, la soirée, les points, le podium et le réseau sont gérés par le cœur.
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
    steps: [                    // règles illustrées (3 ou 4) : affichées dans la fiche et à l'intro (15 s, écourtée quand tout le monde est prêt)
      { ico: '<svg viewBox="0 0 48 48">…</svg>', t: 'Phrase de 3 à 8 mots' }
    ],
    coop: true,                 // jeu coopératif (résultat commun)
    how: 'Glisse pour bouger · « Saut » pour sauter',  // facultatif : commandes résumées, affichées à l'intro

    // ---- HÔTE (pur, sans DOM) ----
    hostInit: function (players, opts) { return state; },
    hostInput: function (state, pid, msg) { /* applique une entrée */ },
    hostTick: function (state, dt) { /* dt en secondes (~0,05) */ return null; /* ou un résultat, voir « Fin de partie » */ },
    hostLeave: function (state, pid) { /* optionnel : joueur exclu en cours de partie */ },
    hostConn: function (state, pid, on) { /* optionnel : téléphone déconnecté (false) puis revenu (true) */ },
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
| `voile(snap)` | Facultatif, **obligatoire si `snapshot` contient un secret** : retire du snapshot ce qu'un spectateur (retardataire, grand écran) ne doit pas recevoir. Couvert par `tests/jeux/spectateur.test.js` : y ajouter le jeu. |
| `bot(snap, pid, level)` | Appelé à chaque tick pour chaque robot (mode solo, mode dev, tests Node). Rester sans état ; pour « réfléchir lentement », renvoyer une action avec une probabilité (`Math.random() < 0.1`). `level` vient du salon solo (« Niveau des robots »). Sans `botLevels: true`, le cœur règle le niveau lui-même : *facile* saute ~1 tick sur 2, *fort* rappelle `bot` si le 1er appel n'a rien rendu. Avec `botLevels: true`, c'est au jeu de doser (hésitation, bruit, stratégie). Vérifier avec `node tests/botlevels.js monjeu 60` : le rang moyen doit aller fort < normal < facile. |
| `render(snap, ctx)` | Mettre à jour le DOM sans tout recréer (comparer des chaînes, cf. `cards.js`). Pour une animation fluide (course, arène) : boucle `requestAnimationFrame` lancée dans `mount`, qui **interpole** entre les deux derniers snapshots ; `render` ne fait que stocker. |

### Fin de partie

`hostTick` renvoie **une fois** l'un de ces résultats ; le cœur continue d'afficher les snapshots 3 s, puis passe au podium.

```js
{ ranking: ['p2', 'h', 'p1'] }                       // chacun pour soi : du 1er au dernier
{ ranks: { h: 0, p1: 0, p2: 2 } }                    // ex æquo ou équipes : même nombre = mêmes points
{ coop: { win: true, stars: 2, label: '14 plats servis', lines: [['Plats', '14'], ['Incendies éteints', '3']] } }
```

Jeu coopératif : `stars` de 0 à 3 donne les **mêmes points à tous** (2, 5, 7, 10) ; jamais de classement entre coéquipiers.
Pour les statistiques amusantes (« le plus maladroit »), les mettre dans `lines` ou sur l'écran de fin du jeu.

### Joueurs absents

- **Déconnexion** : le cœur prévient avec `hostConn(state, pid, false)`. Après 4 s, il fait jouer `bot()` à la place de l'absent, jusqu'à son
  retour. Donc `bot` est **obligatoire**. (`autopilot: false` coupe ce comportement si le jeu gère autrement l'absence.)
- **Exclusion** : `hostLeave(state, pid)` ; le joueur ne reviendra pas. Le jeu doit se terminer proprement, même s'il ne reste qu'une personne.
- **Téléphone posé sur la table** : aucune étape ne doit attendre un joueur sans limite. Toute décision a un minuteur et un choix par défaut.
- **Double appui** : un même message peut arriver deux fois, ou trop tard. `hostInput` vérifie toujours la phase en cours (mettre un numéro de
  manche dans le message et le comparer).
- **Secrets** : `snapshot(state, pid)` ne contient que ce que `pid` a le droit de savoir. Un rôle ou un mot caché ne doit jamais partir vers un autre téléphone,
  même sans être affiché.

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
3. **Photos sur faux téléphone** : `node tools/photo.js monjeu --at 4,12,25 --intro` (options : `--paysage --petit --moi --bots 7 --theme noel --q "opt_x=y" --js "…" --out dossier`).
   Affiche aussi les erreurs JavaScript. Tests des règles : `node tests/jeux/monjeu.test.js`. Tout d'un coup : `node tests/tout.js monjeu`.
4. **Navigateur, une seule page** : `index.html?dev=monjeu&bots=3` (toi + 3 robots, sans réseau).
   `&auto=1` : ton joueur est aussi un robot. `&theme=halloween` force un décor. `?dev=party&bots=3` : soirée complète. `?dev=lobby&bots=3` : salon.
   `?dev=plateau&bots=3&map=lune&turns=5` : plateau. `&opt_circuit=huit` : option du jeu. `&screen=1` : l'hôte sert de grand écran (spectateur). `?dev=party&teams=1` : équipes.
5. **Réseau réel** : servir `site/` (`python -m http.server 8742`), créer une partie dans un onglet, ouvrir `?r=CODE` dans un autre.
   `&lag=120` sur un onglet retarde ses envois de 120 ms ± 40 (ordre conservé) pour tester prédiction et interpolation.

## Règles d'originalité

Aucun nom, personnage, visuel ou son d'un jeu existant. Formes et palettes propres, typo `Bagel Fat One` (titres) / `Bricolage Grotesque` (texte), contours encre `#1E1A3A`, ombres décalées « autocollant ».

## Pièges connus

- Les onglets en arrière-plan ralentissent `requestAnimationFrame` : ne jamais faire dépendre la **logique** du rendu.
- iOS : pas de vibration ; `DeviceOrientationEvent.requestPermission()` doit être appelé dans un clic.
- Gros contenus (carte, circuit, parcours) : ne pas les mettre dans chaque snapshot ; y mettre une **graine** (`seed`) ou un id de niveau et régénérer le décor à l'identique côté client (générateur pseudo-aléatoire déterministe).

## Kit 3D (`Party3D`)

`js/games/party3d.js` (+ `css/games/party3d.css`) : scène three.js au niveau visuel de Grand Parcours, HUD, commandes et
interpolation pour les jeux d'arène. Exemple complet et court : **`js/games/demo3d.js`** (caché, `?dev=demo3d&bots=3`).

**Axes** : sol = plan `y = 0`, droite de l'écran = `+x`, bas de l'écran = `+z` (les deux caméras du kit regardent depuis `+z`).
Un personnage regarde `+z` quand `a = 0` ; `a = Party3D.yaw(vx, vz)`. Le joystick donne directement `(x, z)` dans ces axes.

**Chargement** : ajouter `deps: ['party3d']` à la fiche du catalogue. N'utiliser `global.Party3D` que dans les fonctions, jamais au chargement du fichier.

### Pur (utilisable chez l'hôte / dans Node)
| | |
|---|---|
| `Party3D.rng(seed)`, `clamp`, `lerp`, `wrapA(a)`, `yaw(vx, vz)`, `r2(x)`, `mix(hexA, hexB, t)`, `shade(hex, f)` | utilitaires |
| `Party3D.readMove(msg)` | valide `{t:'mv', x, z}` reçu d'un client → `{x, z}` de norme ≤ 1 (à utiliser dans `hostInput`) |
| `Party3D.interp({delay:0.1, jump:4, angles:['a','yaw']})` | `ip.push(snap.T, {id: {x, z, a, …}})` à chaque `render` ; `ip.get(id)` → objet interpolé (champs numériques, angles par le plus court, sauts > `jump` non interpolés) ; `ip.ids()`, `ip.latest(id)`, `ip.now()`, `ip.reset()` |

### Client
- **`Party3D.create(el, ctx, {frame(dt, view, t), fog:[near,far], particles:true})`** → promesse de `view` (charge three.js,
  rendu, brouillard/ciel/lumières du thème, boucle rAF, qualité adaptative). **La promesse a `.dispose()`** : l'appeler dans `unmount`
  (annule si la 3D n'est pas encore prête, sinon libère tout : rAF, écouteurs, WebGL, DOM). `frame` est appelé à chaque image, avant la caméra et le rendu.
- **`view`** :
  - `THREE`, `scene`, `camera`, `renderer`, `theme`, `palette`, `geo` (géométries partagées : `box cyl6 cyl10 cyl24 cone6 cone8 ico ico1 dode tor octa sph`), `time`, `portrait`, `w`, `h`, `groundY`.
  - `mat(color)` (Lambert en cache), `m4(x,y,z, sx,sy,sz, rx,ry,rz)` (matrice), `merger()` → `M.add(geo, m4(...), couleurDessus, couleurCôtés)` puis `M.mesh()` : **fusionner le décor statique en un seul maillage** (couleurs par sommet, look facetté de Grand Parcours). `add(obj)`, `canvasTex(w,h,draw)`, `label(texte, {size, color})` (sprite texte), `blob(taille)` (ombre pastille à placer vous-même).
  - Caméras : `arenaCam(cx, cz, rayon, {tilt:58, top:0.1, bottom:0.04, follow, followAmt:0.25})` cadre tout le cercle (portrait et paysage, recalcule au redimensionnement) ; `followCam(cible, {dist:9, height:10, lerp:6, ahead:0})` (cible = `{x,y,z}`, `Object3D` ou fonction) ; `shake(0..1)`.
  - Sol et décor : `ground({radius | w,d, shape:'circle'|'hex'|'rect', rings, tile, pattern:'none', color, color2, y, sea:true, under:true, edge:true})` (île flottante aux couleurs du thème + mer/espace en dessous) ; `decorRing(rayon, nombre, {spread, seed, skip(x,z), far:true})` (îlots avec le décor 3D du thème : sapins, palmiers, citrouilles…, collines et nuages lointains) ; `deco(nom, x, y, z, échelle)` (un élément, noms = `Themes.DECO_NAMES`).
  - Joueurs : `avatar(pid)` (crée/cache : skin 3D + bras + chapeau + ombre + pseudo flottant ; flèche jaune au-dessus de **mon** perso) ; `animAvatar(pid|av, {x, y, z, a, air, stun, dash, dead, win, hide, scale, arms, groundY}, dt)` à chaque image (marche/balancement déduits du déplacement, atterrissage écrasé) ; `flash(pid, couleur, durée)` (coup reçu), `squash(pid)`, `removeAvatar(pid)`, `prune({pid:1…})` (retire les absents).
  - Effets : `burst(x,y,z, {color:[…], count, speed, size, gravity, life})`, `confetti(x,y,z, {count})`, `dust(x,y,z, {count, color})` (particules en pool), `popText(x,y,z, '+1', couleur)`.
- **`Party3D.controls(el, ctx, {buttons:[{id, label, color?}], onMove(x,z), onButton(id, down), send:true, hint:true})`** : joystick flottant
  à gauche, 1–2 gros boutons à droite, clavier (flèches/ZQSD/WASD, **Espace/Entrée = bouton 1**, **Maj/E = bouton 2**). Envoie tout seul
  `{t:'mv', x, z}` (≤ 16/s, seulement si ça change) et `{t:'bt', id, d:1|0}`. Méthodes : `vec()`, `isDown(id)`, `cooldown(id, 0..1)` (cadran de recharge),
  `setLabel(id, txt)`, `enable(bool)` (ex. `enable(snap.ph === 'run' && !ctx.spectating)`), `dispose()`.
- **`Party3D.hud(el, ctx)`** : `timer(secondes | null)` (rouge sous 10 s), `scores([{pid, v, label?, color?, out?}], {unit})` (pastilles avec avatar, moi surligné),
  `countdown(secondesAvantDépart)` (« 3, 2, 1, Partez ! » + sons ; appeler à chaque snapshot, 0 une fois parti), `big(txt, ms, 'go'|'bad'|'small')`, `note(txt, ms)`,
  `end(titre, [{pid, v, sub?}])` (tableau de fin), `dispose()`.

**Piège three r128** : deux `InstancedMesh` qui partagent un matériau doivent être tous les deux teintés (`setColorAt`) ou aucun, sinon le rendu plante. Les tests Node ne le voient pas : regarder chaque arène avec `tools/photo.js`.

### Squelette
```js
var S = null;
function mount(el, ctx) {
  S = { ip: Party3D.interp(), hud: Party3D.hud(el, ctx),
        ctl: Party3D.controls(el, ctx, { buttons: [{ id: 'tir', label: 'Tir' }] }) };
  S.h = Party3D.create(el, ctx, { frame: function (dt, v) {
    var keep = {};
    S.ip.ids().forEach(function (pid) { var o = S.ip.get(pid); keep[pid] = 1; v.animAvatar(pid, { x: o.x, z: o.z, a: o.a }, dt); });
    v.prune(keep);
  } });
  S.h.then(function (v) { if (!v || !S) return; v.ground({ radius: 10 }); v.decorRing(11, 18); v.arenaCam(0, 0, 10.5); });
}
function render(snap, ctx) {
  var m = {}; snap.P.forEach(function (e) { m[e[0]] = { x: e[1], z: e[2], a: e[3] }; });
  S.ip.push(snap.T, m);
  S.hud.countdown(snap.cd); S.hud.timer(snap.left);
}
function unmount() { S.h.dispose(); S.ctl.dispose(); S.hud.dispose(); S = null; }
// hôte : if (m.t === 'mv') { var v = Party3D.readMove(m); p.ix = v.x; p.iz = v.z; } else if (m.t === 'bt' && m.id === 'tir' && m.d === 1) p.tir = true;
```
Effets ponctuels (but, coup, ramassage) : l'hôte garde dans le snapshot une petite liste d'événements numérotés
(`ev: [[n, 'type', x, z, pid…]]`, 8 derniers) et le client joue ceux dont `n` est nouveau (voir `demo3d.js`).
