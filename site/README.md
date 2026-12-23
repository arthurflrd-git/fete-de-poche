# Fête de poche

Des mini-jeux à plusieurs (2 à 8 joueurs). Chacun joue sur son téléphone, sans compte et sans appli.

## Comment jouer

1. **Une personne crée la partie** : elle ouvre le site, choisit un pseudo et un personnage, puis touche **Créer une partie**.
   Un **code de 4 lettres** et un **QR code** s'affichent.
2. **Les autres rejoignent** en scannant le QR code avec l'appareil photo, ou en touchant **Rejoindre** puis en tapant le code.
3. **L'hôte choisit** :
   - **Soirée** : 3 jeux, 5 jeux ou tous les jeux à la suite, avec un classement général (option **Deux équipes**) ;
   - **Plateau** : 5, 8 ou 12 tours. Avant chaque mini-jeu, tout le monde lance son dé en même temps, les pions avancent
     sur le plateau (Île Bonbon, Fête foraine ou Base lunaire), on gagne des pièces et on achète des étoiles. Le plus d'étoiles gagne ;
   - ou **un seul jeu**. Certains jeux ont des options, par exemple le circuit de *Turbo Galets*.
   - le **décor** : Noël, Printemps, Forêt, Plage, Halloween, Espace ou Aléatoire.
4. À chaque jeu : 1er **10 pts**, 2e **7**, 3e **5**, 4e **3**, les suivants **1**. Un podium s'affiche entre les jeux.
5. Avant chaque jeu, les règles s'affichent : touchez **Prêt !** pour commencer tout de suite.

Bonus :
- **Grand écran** : dans le salon, l'hôte peut cocher « Cet appareil sert de grand écran » (télé, PC). Il affiche la partie
  sans jouer ; pendant les jeux, ◀ ▶ change le joueur regardé. Un joueur arrivé en retard regarde aussi la partie.
- **Trophées** : 14 badges à gagner, chacun débloque un chapeau pour votre personnage (sauvegardés sur votre téléphone).

Conseils :
- **Même Wi‑Fi pour tout le monde** si possible. Les téléphones se connectent directement entre eux. Certains réseaux 4G/5G ou Wi‑Fi publics bloquent cette connexion directe.
- Si quelqu'un recharge la page, il reprend sa place. Si l'**hôte** recharge sa page, la partie est recréée avec le **même code** et les joueurs se reconnectent tout seuls. Le jeu en cours est perdu : tout le monde revient au salon.
- Le bouton 🔊 / 🔇 coupe le son. *Turbo Galets* se joue en paysage, avec les boutons à l'écran ou en inclinant le téléphone.
- **Sur l'écran d'accueil** : dans Safari, Partager → « Sur l'écran d'accueil » ; dans Chrome, ⋮ → « Ajouter à l'écran d'accueil ».

Jeux : Couleurs folles (cartes), Réflexes, Turbo Galets (karts 3D), Grand Parcours (obstacles 3D), Arène, Chasse au trésor,
Patate chaude, Pêche aux pièces, Plateformes fragiles, Mémoire des couleurs, Tir aux ballons, Course de pouces,
Petits chevaux, Le Monstre, Traînées lumineuses, Pluie de météores, Bataille de boules, Éclair (micro-défis).

## Publier sur GitHub Pages (gratuit)

Le dossier `site/` est prêt tel quel : pas de compilation, et toutes les adresses sont relatives.

### Option A : le contenu de `site/` à la racine du dépôt (le plus simple)

1. Sur github.com : **New repository**, par exemple `fete-de-poche`, en **Public**.
2. Envoyez le **contenu** du dossier `site/` (`index.html`, `js/`, `css/`, `icons/`, `manifest.webmanifest`…) à la racine du dépôt.
   Vous pouvez utiliser **Add file → Upload files** et glisser les fichiers, ou bien `git push`.
3. **Settings → Pages** : *Source* = **Deploy from a branch**, *Branch* = **main**, dossier **/ (root)**, puis **Save**.
4. Après une à deux minutes, le site est en ligne à l'adresse `https://<votre-pseudo>.github.io/fete-de-poche/`.

### Option B : garder le projet entier (avec `docs/` et `tests/`)

GitHub Pages ne sait publier que la racine `/` ou un dossier nommé `/docs`. Deux solutions :
- renommer `site/` en `docs/` (et déplacer l'actuel `docs/design.md` ailleurs, par exemple dans `notes/`), puis choisir
  **Settings → Pages → Branch main → /docs** ;
- ou publier `site/` avec une GitHub Action : **Settings → Pages → Source : GitHub Actions**, puis le modèle « Static HTML »,
  en remplaçant `path: '.'` par `path: 'site'`.

Le lien du QR code se construit à partir de l'adresse de la page. Il marche donc tel quel sous `…github.io/<dépôt>/`.
GitHub Pages sert le site en **HTTPS**, ce qui est nécessaire pour l'inclinaison sur iPhone et pour garder l'écran allumé.

## Pour les développeurs

- Tester sans réseau : `index.html?dev=party&bots=3` (soirée complète contre 3 robots) ou `?dev=kart&bots=3`.
  Ajoutez `&auto=1` pour que votre joueur soit aussi un robot, ou `&theme=noel` pour forcer un décor.
- Réseau réel en local : `python -m http.server 8760` dans `site/`, puis ouvrez un onglet hôte et des onglets `?r=CODE`.
  Ajoutez `&lag=120` à un onglet pour simuler 120 ms de latence (± 40 ms de gigue) sur ses envois.
- Tests sans navigateur : `node tests/run.js`.
- Ajouter un jeu : voir `js/GAMES.md`.
- Bibliothèques chargées depuis cdnjs : PeerJS 1.5.4 (WebRTC, serveur de mise en relation public 0.peerjs.com), qrcodejs, three.js r128.
  Aucun serveur de relais (TURN) n'est configuré. Il n'en existe pas de gratuit, fiable et sans compte. Sur un réseau très
  restrictif, la connexion directe peut donc échouer : le message affiché conseille alors le même Wi‑Fi.
