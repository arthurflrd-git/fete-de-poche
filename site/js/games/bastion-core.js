/* Bastion de Poche — règles pures (aucun DOM ici : chargé aussi par les tests dans Node).
 * Défense de tours coopérative : 9 vagues, 3 boss, 5 rôles, 4 cartes. L'hôte fait tout tourner (pas fixe de 1/20 s).
 *
 * Unités : le plateau est un disque d'environ 10 de rayon (x vers la droite, z vers le bas de l'écran).
 * Un monstre au sol est repéré par (chemin p, distance parcourue s) ; sa position se déduit de la carte, connue des deux côtés.
 * Un « lieu » est un entier : 0-39 emplacement de tour · 40-59 piège sur le chemin · 60-79 filon (bois / pierre) · 99 bastion · -1 nulle part.
 *
 *   BastionCore.init / input / tick / leave / conn / snapshot / bot      la partie
 *   BastionCore.map(id)       carte (chemins échantillonnés, emplacements, pièges, filons, relief)
 *   BastionCore.suggest(snap, role)   geste le plus utile pour un rôle (conseil à l'écran + robots)
 *   BastionCore.cost(snap | état, …)  prix d'une tour, d'une amélioration, d'un piège
 */
(function (global) {
  'use strict';
  var Math = global.Math;   // copie locale : nettement plus rapide dans les simulations
  var STEP = 0.05, WAVES = 9, G_PL = 1.2, NSLOT = 13;
  var TUNE = { hp: 5.9, g: 1.26, boss: 1.5, n: 1.4, inc: 0.27 };
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function int(x) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x; }
  function num(x) { return typeof x === 'number' && isFinite(x); }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }

  /* =============================== contenu =============================== */
  var ROLES = ['batir', 'inge', 'def', 'gest', 'spec'];
  var ROLE = {
    batir: { n: 'Constructeur', c: '#F5B82E', d: 'Pose les tours, les pièges et les barricades.', w: 1 },
    inge: { n: 'Ingénieur', c: '#35C4B5', d: 'Répare, améliore et surcharge les tours.', w: 1.2 },
    def: { n: 'Défenseur', c: '#F26B5E', d: 'Tire lui-même sur les monstres.', w: 1.2 },
    gest: { n: 'Gestionnaire', c: '#8CC152', d: 'Récolte, embauche et ravitaille.', w: 1.2 },
    spec: { n: 'Spécialiste', c: '#A77BF3', d: 'Lance les grands pouvoirs de zone.', w: 0.9 }
  };
  // tours : c = [bois, pierre, éclats] ; r portée ; cd cadence ; air = touche les volants ; gnd = touche le sol
  var TOWERS = [
    { id: 'carotte', n: 'Lance-carottes', s: 'Carottes', c: [40, 0, 0], d: 10, r: 3.7, cd: 0.6, air: 1, gnd: 1, v: 14, t: 'Rapide. Sol et air.',
      sp: [['Rafale', 'Trois cibles à la fois'], ['Carottes piquantes', 'Met le feu']] },
    { id: 'tarte', n: 'Catapulte à tartes', s: 'Tartes', c: [30, 40, 0], d: 26, r: 4.7, cd: 2.1, air: 0, gnd: 1, v: 7, t: 'Zone. Sol seulement.', aoe: 1.35,
      sp: [['Tarte géante', 'Zone bien plus large'], ['Tarte collante', 'Ralentit ce qu’elle touche']] },
    { id: 'givre', n: 'Ventilo polaire', s: 'Ventilo', c: [15, 50, 0], d: 3.2, r: 2.9, cd: 0.5, air: 1, gnd: 1, v: 0, t: 'Ralentit tout autour.',
      sp: [['Blizzard', 'Gèle tout, toutes les 5 s'], ['Gel profond', 'Les ralentis prennent +25 %']] },
    { id: 'bobine', n: 'Bobine grincheuse', s: 'Bobine', c: [10, 45, 8], d: 18, r: 3.4, cd: 1.15, air: 1, gnd: 1, v: 0, t: 'Éclair en chaîne. Perce l’armure.', pierce: 1, chain: 3,
      sp: [['Grand arc', 'Saute sur 7 monstres'], ['Court-circuit', 'Étourdit']] },
    { id: 'ruche', n: 'Ruche de garde', s: 'Ruche', c: [55, 10, 6], d: 13, r: 4, cd: 1.3, air: 1, gnd: 1, v: 8, t: 'Piqûres qui durent. Bloque les soins.', pierce: 1,
      sp: [['Essaim', 'Les abeilles se propagent'], ['Miel doux', 'Répare les tours voisines']] },
    { id: 'baliste', n: 'Baliste à parapluies', s: 'Baliste', c: [65, 30, 0], d: 72, r: 6.2, cd: 2.7, air: 1, gnd: 1, v: 18, t: 'Longue portée. Perce l’armure.', pierce: 1,
      sp: [['Transperce', 'Traverse 5 monstres'], ['Chasse au gros', 'Double sur les boss']] },
    { id: 'fanfare', n: 'Fanfare', s: 'Fanfare', c: [45, 25, 8], d: 0, r: 3.3, cd: 1, air: 0, gnd: 0, v: 0, t: 'Les tours voisines tirent plus vite.',
      sp: [['Marche rapide', 'Cadence encore plus forte'], ['Grosse caisse', 'Étourdit le sol, toutes les 6 s']] }
  ];
  var LVD = [0, 1, 1.75, 2.7], LVR = [0, 1, 1.07, 1.14];
  var TRAPS = [
    { id: 'barricade', n: 'Barricade', c: [0, 0, 0], stock: 1, t: 'Bloque le chemin. Gratuite : une en réserve.' },
    { id: 'goudron', n: 'Goudron', c: [20, 10, 0], t: 'Colle les pattes. Prend feu !' },
    { id: 'ressort', n: 'Ressort', c: [25, 15, 0], t: 'Renvoie les monstres en arrière.' },
    { id: 'billes', n: 'Billes', c: [10, 25, 0], t: 'Fait tomber tout le monde.' },
    { id: 'mine', n: 'Mine à confettis', c: [15, 15, 3], t: 'Une seule grosse explosion.' }
  ];
  // monstres : hp, v vitesse, a armure, b dégâts au bastion, e éclats, ch éclats de charge du Grand Boum
  var MOBS = [
    { id: 'grignou', n: 'Grignou', hp: 40, v: 1.3, a: 0, b: 2, e: 1, sz: 1, t: 'Petit, nombreux, affamé.' },
    { id: 'fusette', n: 'Limace-fusée', hp: 27, v: 2.5, a: 0, b: 2, e: 1, sz: 0.9, t: 'Très rapide.' },
    { id: 'marmite', n: 'Casserolin', hp: 92, v: 0.95, a: 7, b: 4, e: 2, sz: 1.15, t: 'Blindé : il faut frapper fort.' },
    { id: 'ballon', n: 'Hérisson-ballon', hp: 46, v: 1.25, a: 0, b: 3, e: 2, fly: 1, sz: 1, t: 'Vole au-dessus de tout.' },
    { id: 'gelimou', n: 'Gélimou', hp: 105, v: 1.05, a: 0, b: 4, e: 1, sz: 1.35, t: 'Se divise en trois.' },
    { id: 'mini', n: 'Mini-gélimou', hp: 26, v: 1.6, a: 0, b: 1, e: 0, sz: 0.7, t: 'Il en reste toujours un.' },
    { id: 'infirm', n: 'Infirmousse', hp: 62, v: 1.1, a: 0, b: 2, e: 3, sz: 1, t: 'Soigne ses copains.' },
    { id: 'devis', n: 'Dévisseur', hp: 58, v: 1.55, a: 0, b: 2, e: 3, sz: 0.95, t: 'Saute sur une tour et la coince.' },
    { id: 'para', n: 'Parapluiton', hp: 100, v: 1.05, a: 2, b: 3, e: 2, sz: 1.1, t: 'Protège les autres des tirs.' },
    { id: 'taupe', n: 'Taupinou', hp: 60, v: 1.45, a: 0, b: 3, e: 2, sz: 1, t: 'Creuse sous les barricades.' },
    { id: 'chapard', n: 'Chapardeur', hp: 78, v: 1.85, a: 0, b: 1, e: 6, sz: 1.05, t: 'Vole les réserves.' },
    { id: 'petard', n: 'Pétardin', hp: 44, v: 1.7, a: 0, b: 5, e: 2, sz: 0.95, t: 'Explose, même sur ses amis.' },
    { id: 'glouton', n: 'Le Grand Glouton', hp: 1000, v: 0.62, a: 9, b: 5, e: 22, boss: 1, sz: 2.4, t: 'Vise sa bouche quand il l’ouvre.' },
    { id: 'baronne', n: 'La Baronne Bourrasque', hp: 1050, v: 0.6, a: 0, b: 5, e: 26, boss: 1, air: 1, sz: 2.2, t: 'Elle vole : le filet la cloue au sol.' },
    { id: 'colosse', n: 'Le Colosse Bric-à-brac', hp: 1700, v: 0.56, a: 14, b: 6, e: 30, boss: 1, sz: 2.8, t: 'Son armure tombe morceau par morceau.' }
  ];
  var MK = {}; MOBS.forEach(function (m, i) { MK[m.id] = i; });
  var POWERS = [
    { id: 'braises', n: 'Pluie de braises', s: 'Braises', r: 2.3, cd: 15, t: 'Brûle une zone.' },
    { id: 'gel', n: 'Grand gel', s: 'Gel', r: 2.5, cd: 17, t: 'Fige une zone.' },
    { id: 'tornade', n: 'Tornade', s: 'Tornade', r: 2.3, cd: 21, t: 'Renvoie tout en arrière.' },
    { id: 'rosee', n: 'Rosée', s: 'Rosée', r: 3.3, cd: 19, t: 'Répare et décoince les tours.' }
  ];
  var UPS = [
    { id: 'pointes', n: 'Pointes neuves', t: 'Tours : +14 % de dégâts' },
    { id: 'ressorts', n: 'Ressorts huilés', t: 'Tours : +12 % de cadence' },
    { id: 'vue', n: 'Longue-vue', t: 'Tours : +10 % de portée' },
    { id: 'murs', n: 'Murs épais', t: 'Bastion : +20 PV tout de suite' },
    { id: 'scierie', n: 'Belle scierie', t: 'Bois : +35 %' },
    { id: 'carriere', n: 'Belle carrière', t: 'Pierre : +35 %' },
    { id: 'soldes', n: 'Prix d’amis', t: 'Tout coûte 12 % de moins' },
    { id: 'casques', n: 'Casques de chantier', t: 'Tours deux fois plus solides' },
    { id: 'petards', n: 'Monstres farcis', t: '1 monstre sur 6 explose' },
    { id: 'colle', n: 'Colle forte', t: 'Ralentir et geler dure +40 %' },
    { id: 'muscles', n: 'Gros bras', t: 'Défenseur : +45 % de dégâts' },
    { id: 'aimant', n: 'Aimant à éclats', t: 'Éclats ramassés tout seuls' },
    { id: 'rune', n: 'Runes vives', t: 'Pouvoirs : recharge −22 %' },
    { id: 'clous', n: 'Barricades cloutées', t: 'Barricades : solides et piquantes' },
    { id: 'surch', n: 'Bonne soupape', t: 'Surcharge plus longue, sans panne' },
    { id: 'poules', n: 'Poules de garde', t: 'Deux poules défendent la porte' }
  ];
  var UI_ = {}; UPS.forEach(function (u, i) { UI_[u.id] = i; });
  var EVENTS = [
    null,
    { id: 'pluie', n: 'Pluie d’éclats', t: 'Ramassez vite, ça ne dure pas !' },
    { id: 'marchand', n: 'Marchand ambulant', t: 'Tout est à −30 % jusqu’à la fin de la vague.' },
    { id: 'brouillard', n: 'Purée de pois', t: 'Les tours voient moins loin. Défenseurs, à vous !' },
    { id: 'lune', n: 'Lune gourmande', t: 'Monstres plus rapides, mais deux fois plus d’éclats.' },
    { id: 'greve', n: 'Pause des lutins', t: 'Production arrêtée. La récolte à la main rapporte double.' },
    { id: 'colis', n: 'Colis géant', t: 'Tapez tous dessus pour l’ouvrir !' },
    { id: 'orage', n: 'Orage de poche', t: 'La foudre tombe sur les monstres. Tous sont mouillés.' }
  ];
  var REQS = [
    { id: 'bois', t: 'Il me faut du bois !', s: 'Du bois !', role: 'gest', need: 4 },
    { id: 'pierre', t: 'Il me faut de la pierre !', s: 'De la pierre !', role: 'gest', need: 4 },
    { id: 'repare', t: 'Répare ici !', s: 'Répare !', role: 'inge', at: 1, need: 2 },
    { id: 'ameliore', t: 'Améliore ici !', s: 'Améliore !', role: 'inge', at: 1, need: 1 },
    { id: 'construis', t: 'Construis ici !', s: 'Construis !', role: 'batir', at: 1, need: 1 },
    { id: 'aide', t: 'Ça passe ici !', s: 'Ça passe !', role: 'def', at: 1, need: 4 },
    { id: 'pouvoir', t: 'Un pouvoir ici !', s: 'Pouvoir !', role: 'spec', at: 1, need: 1 },
    { id: 'bravo', t: 'Bien joué !', s: 'Bravo !', role: null, need: 0 }
  ];
  var ERR = {
    bois: 'Pas assez de bois', pierre: 'Pas assez de pierre', eclats: 'Pas assez d’éclats', pris: 'Il y a déjà quelque chose ici', vide: 'Il n’y a rien ici',
    recharge: 'Ça recharge encore', max: 'Déjà au maximum', chantier: 'Le chantier n’est pas fini', stock: 'Aucune barricade : tape sur « Marteau »',
    munitions: 'Plus de carreaux, une seconde…', cible: 'Aucun monstre à viser', neuf: 'Rien à réparer ici', filon: 'Ce filon est vide, change', lutins: 'Tu as déjà 10 lutins',
    role: 'Ce n’est pas ton rôle', pas: 'Pas maintenant', equipe: 'Gardons un rôle pour chacun', spe: 'Choisis une spécialité', loin: 'Choisis un endroit de la carte'
  };
  var DIFFS = { facile: { i: 0, hp: 0.8, b: 0.75, res: 1.15, n: 'Facile' }, normal: { i: 1, hp: 1, b: 1, res: 1, n: 'Normale' }, difficile: { i: 2, hp: 1.15, b: 1.25, res: 0.95, n: 'Difficile' } };
  var DIFF_IDS = ['facile', 'normal', 'difficile'];
  var MECHS = {
    clairiere: { n: 'Fermer les barrières', s: 'Barrières', cd: 42, t: 'Les deux chemins sont bloqués 6 s.' },
    pont: { n: 'Lever le pont', s: 'Pont-levis', cd: 45, t: 'Ce qui est sur le pont tombe à l’eau.' },
    ile: { n: 'Grande vague', s: 'Grande vague', cd: 45, t: 'La mer repousse tout ce qui marche.' },
    tortue: { n: 'Chatouiller la tortue', s: 'Chatouilles', cd: 42, t: 'Elle se secoue : tout le sol tombe.' }
  };

  /* =============================== cartes =============================== */
  var MAPDEF = {
    clairiere: { n: 'La clairière', i: 0, spd: 1, hk: 0.96,
      base: [0, 7.6], ent: [[-6.8, -9.4], [6.8, -9.4]],
      paths: [[[-6.8, -9.8], [-6.6, -6.4], [-2.6, -5.2], [-2.6, -1.6], [-7, 0], [-6.6, 4], [-2.6, 4.6], [0, 6.4]],
        [[6.8, -9.8], [6.8, -5.6], [2.8, -3.6], [3, 0.2], [7.2, 1.8], [6.2, 5], [2.6, 4.8], [0, 6.4]]],
      spots: [[0, 0.3], [0, 0.56], [0, 0.8], [1, 0.32], [1, 0.58], [1, 0.8]],
      nodes: [[0, -8.6, 2.6], [1, 8.7, -2.4], [0, 8.6, 7], [1, -8.8, 7.4]], gate: [0.44, 0.46],
      y: function (x, z) { var d = hyp(x, z); return d > 8.6 ? (d - 8.6) * 0.16 : 0; } },
    pont: { n: 'Le pont-levis', i: 1, spd: 1.12, hk: 1.18,
      base: [5.4, 7.2], ent: [[-8.4, -8]],
      paths: [[[-9.6, -8.2], [-5.4, -8], [-2.4, -5.6], [2, -8], [6.8, -7.2], [6.2, -4.2], [0.6, -3.8], [0, -1.4], [0, 1.6], [-1.4, 3.6], [-6.6, 2.8], [-7.4, 6.2], [-3.6, 7.8], [0, 6.2], [4, 7.2]]],
      spots: [[0, 0.18], [0, 0.36], [0, 0.49], [0, 0.65], [0, 0.78], [0, 0.92]],
      nodes: [[0, -8.6, -3.4], [1, 8.7, -4.4], [0, 8.6, 3], [1, 0.8, 9.3]], river: [-1.35, 1.35], bridge: [-1.2, 1.2],
      ok: function (x, z) { return z < -1.9 || z > 1.9; },
      y: function (x, z) { return Math.abs(z) < 1.35 && Math.abs(x) > 1.05 ? -0.75 : 0; } },
    ile: { n: 'L’île aux marées', i: 2, spd: 1.12, hk: 0.95,
      base: [0.3, 0.2], ent: [[8.2, -7.2], [-8.6, 6.4]],
      paths: [[[9.6, -7.6], [6.4, -7.4], [1, -8], [-5.4, -6.4], [-8, -1], [-5.6, 3.6], [-1.6, 4.8], [2.6, 4.4], [4.6, 1], [3, -2.5], [0.6, -1.8]],
        [[-9.6, 7.2], [-6.6, 7.6], [-1, 8], [4.8, 6.9], [7.9, 2.6], [6.6, -2.6], [2.8, -5], [-1.8, -4.4], [-4.4, -1.4], [-3, 1.2], [-1.6, 0.8]]],
      spots: [[0, 0.32], [0, 0.6], [0, 0.82], [1, 0.32], [1, 0.6], [1, 0.82]],
      nodes: [[0, 8.7, 0.8], [1, -8.8, -4.4], [0, -8.7, 2.6], [1, 0.8, 9.4]], tide: 6.6,
      y: function (x, z) { var d = hyp(x, z); return d > 6.6 ? -Math.min(0.5, (d - 6.6) * 0.14) : Math.min(0.5, (6.6 - d) * 0.09); } },
    tortue: { n: 'Le dos de la tortue', i: 3, spd: 1.1, hk: 1.14,
      base: [0, -7.2], ent: [[-6.8, 9], [6.8, 9]],
      paths: [[[-7.6, 9.8], [-6.4, 7], [-2.4, 6.6], [-1.4, 3.8], [-5.6, 2.8], [-6.8, -0.8], [-3, -2], [0, -1.4], [3.4, -1.6], [4.4, -4.7], [1.2, -5.5]],
        [[7.6, 9.8], [6.4, 7], [2.4, 6.6], [1.4, 3.8], [5.6, 2.8], [6.4, 0], [3, 0.4], [0, -1.4], [-3.4, -3], [-3.6, -5.6], [-1.4, -6]]],
      spots: [[0, 0.24], [0, 0.47], [0, 0.8], [1, 0.24], [1, 0.47], [1, 0.8]],
      nodes: [[0, -8.6, 4.6], [1, 8.6, 4.8], [0, 8.4, -4.6], [1, -8.2, -5]],
      y: function (x, z) { var d = x * x + z * z; return Math.max(-0.7, 1.7 * (1 - d / 96)); } }
  };
  var MAP_IDS = ['clairiere', 'pont', 'ile', 'tortue'];
  function spline(P) {
    var pts = [], i, t, DS = 0.2;
    for (i = 0; i < P.length - 1; i++) {
      var a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
      for (t = 0; t < 1; t += 0.05) {
        var t2 = t * t, t3 = t2 * t, r = [];
        for (var k = 0; k < 2; k++) r.push(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3));
        pts.push(r);
      }
    }
    pts.push(P[P.length - 1].slice());
    // pas régulier
    var X = [pts[0][0]], Z = [pts[0][1]], need = DS;
    for (i = 1; i < pts.length; i++) {
      var x0 = pts[i - 1][0], z0 = pts[i - 1][1], dx = pts[i][0] - x0, dz = pts[i][1] - z0, l = hyp(dx, dz);
      while (need <= l && l > 0) { X.push(x0 + dx * need / l); Z.push(z0 + dz * need / l); need += DS; }
      need -= l;
    }
    return { X: X, Z: Z, n: X.length, len: (X.length - 1) * DS, ds: DS };
  }
  function along(P, s, off, out) {
    var f = clamp(s / P.ds, 0, P.n - 1.001), i = Math.floor(f), k = f - i;
    var x = P.X[i] + (P.X[i + 1] - P.X[i]) * k, z = P.Z[i] + (P.Z[i + 1] - P.Z[i]) * k;
    var a = Math.max(0, i - 2), b = Math.min(P.n - 1, i + 3), tx = P.X[b] - P.X[a], tz = P.Z[b] - P.Z[a], l = hyp(tx, tz) || 1;
    tx /= l; tz /= l;
    out.x = x - tz * off; out.z = z + tx * off; out.tx = tx; out.tz = tz;
    return out;
  }
  function nearest(P, x, z) {
    var bd = 1e9, bi = 0;
    for (var i = 0; i < P.n; i++) { var d = (P.X[i] - x) * (P.X[i] - x) + (P.Z[i] - z) * (P.Z[i] - z); if (d < bd) { bd = d; bi = i; } }
    return { d: Math.sqrt(bd), s: bi * P.ds };
  }
  var built = {};
  function map(id) {
    if (built[id]) return built[id];
    var D = MAPDEF[id] || MAPDEF.clairiere, i, j, o = {};
    var M = { id: id, i: D.i, n: D.n, spd: D.spd, hk: D.hk, base: D.base, ent: D.ent, y: D.y, river: D.river, tide: D.tide, bridge: D.bridge, np: D.paths.length, paths: [], slots: [], spots: [], nodes: [], cov: [] };
    D.paths.forEach(function (p) { M.paths.push(spline(p)); });
    D.ent.forEach(function (e, k) {   // trajectoire des volants : presque droite, avec un léger arc
      var b = D.base, mx = (e[0] + b[0]) / 2 + (k ? -1 : 1) * (e[1] - b[1]) * 0.12, mz = (e[1] + b[1]) / 2 + (k ? 1 : -1) * (b[0] - e[0]) * 0.12;
      M.paths.push(spline([e, [mx, mz], b]));
    });
    D.nodes.forEach(function (q) { M.nodes.push({ k: q[0], x: q[1], z: q[2] }); });
    // pièges : un point du chemin ; sur chaque chemin on note à quelle distance il se trouve (-1 = n'y passe pas)
    D.spots.forEach(function (q) {
      var P = M.paths[q[0]]; along(P, P.len * q[1], 0, o);
      var sp = { x: o.x, z: o.z, a: Math.atan2(o.tx, o.tz), s: [] };
      for (j = 0; j < M.np; j++) { var r = nearest(M.paths[j], o.x, o.z); sp.s.push(r.d < 0.45 ? r.s : -1); }
      M.spots.push(sp);
    });
    M.gate = (D.gate || []).map(function (f, k) { return M.paths[k].len * f; });
    if (D.bridge) { var a = nearest(M.paths[0], 0, D.bridge[0]).s, b = nearest(M.paths[0], 0, D.bridge[1]).s; M.br = [a - 0.3, b + 0.3]; }
    // emplacements : les meilleurs points au bord des chemins, bien espacés (même calcul chez l'hôte et sur les téléphones)
    var cand = [];
    for (var x = -9; x <= 9; x += 0.5) for (var z = -9; z <= 9; z += 0.5) {
      if (hyp(x, z) > 9.1 || (D.ok && !D.ok(x, z)) || hyp(x - D.base[0], z - D.base[1]) < 2.3) continue;
      var dm = 9, cov = 0;
      for (j = 0; j < M.np; j++) {
        var Pj = M.paths[j]; dm = Math.min(dm, nearest(Pj, x, z).d);
        for (i = 0; i < Pj.n; i += 3) if (hyp(Pj.X[i] - x, Pj.Z[i] - z) < 3.5) cov += 0.6 / M.np * (Pj.X[i] * Pj.X[i] + Pj.Z[i] * Pj.Z[i] < 90 ? 1 : 0.4);
      }
      if (dm < 1.4) continue;
      if (M.nodes.some(function (q) { return hyp(q.x - x, q.z - z) < 2; })) continue;
      cand.push({ x: x, z: z, c: cov });
    }
    while (M.slots.length < NSLOT && cand.length) {
      var best = null, bs = -1e9;
      cand.forEach(function (c) {
        var v = c.c;
        M.slots.forEach(function (s) { var d = hyp(s.x - c.x, s.z - c.z); v -= Math.max(0, 5 - d) * 0.9; });
        if (v > bs) { bs = v; best = c; }
      });
      M.slots.push({ x: best.x, z: best.z, c: Math.round(best.c * 10) / 10 });
      cand = cand.filter(function (c) { return hyp(c.x - best.x, c.z - best.z) >= 2.35; });
    }
    built[id] = M;
    return M;
  }
  // position d'un lieu codé (emplacement, piège, filon, bastion) ou null
  function place(M, l) {
    if (l >= 0 && l < M.slots.length) return M.slots[l];
    if (l >= 40 && l < 40 + M.spots.length) return M.spots[l - 40];
    if (l >= 60 && l < 60 + M.nodes.length) return M.nodes[l - 60];
    if (l === 99) return { x: M.base[0], z: M.base[1] };
    return null;
  }
  function lane(id) { return ((id * 0.618034) % 1 - 0.5); }   // écart latéral d'un monstre, déduit de son numéro
  function mobPos(M, k, p, s, id, o) {
    var m = MOBS[k], air = m.fly;
    if (p >= 50) { var sl = M.slots[p - 50]; o.x = sl.x; o.z = sl.z; o.tx = 0; o.tz = 1; o.sab = 1; return o; }
    o.sab = 0;
    along(M.paths[p], s, lane(id) * (m.boss ? 0 : air ? 1.8 : 0.95), o);
    return o;
  }

  /* =============================== équilibre selon l'équipe =============================== */
  var NCNT = [0, 0.62, 0.72, 0.86, 1, 1.12, 1.24, 1.36, 1.48], NHP = [0, 0.62, 0.77, 0.88, 0.96, 1.02, 1.14, 1.26, 1.34], NRES = [0, 1.25, 1.15, 1.05, 1, 1, 1.02, 1.04, 1.06];

  /* =============================== partie =============================== */
  function init(players, opts) {
    opts = opts || {};
    var mid = MAPDEF[opts.carte] ? opts.carte : pick(MAP_IDS), dk = DIFFS[opts.diff] ? opts.diff : 'normal', D = DIFFS[dk];
    var st = { ids: players.map(function (p) { return p.pid; }), pl: {}, map: mid, M: map(mid), dk: dk, D: D, T: 0, acc: 0, ph: 'roles', t: 0, play: 0, wave: 0,
      hp: 100, mhp: 100, res: [110 * D.res, 85 * D.res, 14], work: [2, 2], hires: 0, slots: [], spots: [], nodes: [], en: [], eid: 0, pend: [], zones: [], loot: [], lid: 0,
      q: [], qT: 0, up: UPS.map(function () { return 0; }), evt: 0, usedEv: [], ult: 0, ultOn: null, vote: null, reqs: [], rqn: 0, ev: [], evn: 0, mech: 0, mechT: 0, pas: 0, pasT: 20, mot: 0,
      crate: null, hens: 0, bosses: 0, bossOrder: Math.random() < 0.5 ? [12, 13, 14] : [13, 12, 14], saved: false, kills: 0, leaks: 0, combos: 0, helped: 0, done: false, win: false, wk: null, next: null, stars: 0, fin: 0, para: [], src: {} };
    var i;
    for (i = 0; i < st.M.slots.length; i++) st.slots.push(null);
    for (i = 0; i < st.M.spots.length; i++) st.spots.push(null);
    for (i = 0; i < st.M.nodes.length; i++) st.nodes.push(6);
    players.forEach(function (p, k) {
      st.pl[p.pid] = { i: k, bot: !!p.bot, off: false, pick: null, r: [], cd: {}, am: 6, at: 99, tk: 0, rq: 0, stock: 1, pre: 0, rdy: false, er: null, ern: 0,
        st: { build: 0, up: 0, fix: 0, shot: 0, kill: 0, harv: 0, loot: 0, pow: 0, combo: 0, ham: 0, help: 0 } };
    });
    return st;
  }
  function alive(st) { return st.ids.filter(function (id) { return st.pl[id]; }); }
  function present(st) { return alive(st).filter(function (id) { return !st.pl[id].off; }); }
  function nP(st) { return clamp(alive(st).length, 1, 8); }
  function ev(st, a) { a.unshift(++st.evn); a._t = st.T; st.ev.push(a); if (st.ev.length > 14) st.ev.shift(); }
  function err(st, p, code) { p.er = [++p.ern, code]; }
  function has(p, r) { return p.r.indexOf(r) >= 0; }
  function U(st, id) { return st.up[UI_[id]]; }
  function sq(x) { return Math.round(x * 10); }
  function psc(st) { return Math.pow(G_PL, Math.max(0, st.wave - 1)); }   // la force des joueurs suit les vagues

  /* ---- rôles ---- */
  function pickable(st, pid, r) {
    var ids = alive(st), n = ids.length, cap = Math.ceil(n / 5), cnt = 0, free = 0, cov = {}, bump = null;
    ids.forEach(function (id) { var p = st.pl[id]; if (id === pid) return; if (!p.pick) free++; else { cov[p.pick] = 1; if (p.pick === r) { cnt++; if (p.bot) bump = id; } } });
    if (cnt >= cap) return st.pl[pid].bot || !bump ? { ok: false } : { ok: true, bump: bump };
    cov[r] = 1;
    var miss = ROLES.filter(function (x) { return !cov[x]; }).length;
    if (n >= 5 && miss > free) return { ok: false };
    return { ok: true };
  }
  function assign(st) {
    var ids = alive(st), n = ids.length, load = {}, cov = {};
    ids.forEach(function (id) { var p = st.pl[id]; if (p.pick) { p.r = [p.pick]; cov[p.pick] = (cov[p.pick] || 0) + 1; } else p.r = []; });
    var miss = ROLES.filter(function (r) { return !cov[r]; }), todo = ids.filter(function (id) { return !st.pl[id].pick; }), extra = ['def', 'inge', 'gest', 'spec', 'batir'];
    todo.forEach(function (id) {
      var r = miss.length ? miss.splice(Math.floor(Math.random() * miss.length), 1)[0] : null;
      if (!r) { extra.sort(function (a, b) { return (cov[a] || 0) - (cov[b] || 0); }); r = extra[0]; }
      st.pl[id].pick = r; st.pl[id].r = [r]; cov[r] = (cov[r] || 0) + 1;
    });
    spread(st, miss);
    void n; void load;
  }
  // rôles sans personne : donnés à qui en a le moins sur les épaules
  function spread(st, miss, pool) {
    miss.forEach(function (r) {
      var best = null, bl = 99;
      (pool || alive(st)).forEach(function (id) { var p = st.pl[id], l = 0; p.r.forEach(function (x) { l += ROLE[x].w; }); if (l < bl - 1e-9) { bl = l; best = id; } });
      if (best) { st.pl[best].r.push(r); if (pool) ev(st, ['he', st.pl[best].i, ROLES.indexOf(r)]); }
    });
    alive(st).forEach(function (id) { st.pl[id].r.sort(function (a, b) { return ROLES.indexOf(a) - ROLES.indexOf(b); }); });
  }
  // un téléphone posé sur la table ne bloque pas l'équipe : après 25 s sans un geste, un rôle que personne d'autre ne tient est aussi confié à un joueur actif
  function relief(st) {
    var up = present(st).filter(function (id) { return st.T - (st.pl[id].last || 0) < 25; }), cov = {};
    if (!up.length || up.length === alive(st).length) return;
    up.forEach(function (id) { st.pl[id].r.forEach(function (r) { cov[r] = 1; }); });
    spread(st, ROLES.filter(function (r) { return !cov[r]; }), up);
  }
  function leave(st, pid) {
    var p = st.pl[pid]; if (!p) return;
    delete st.pl[pid];
    if (st.ph === 'roles') return;
    var cov = {};
    alive(st).forEach(function (id) { st.pl[id].r.forEach(function (r) { cov[r] = 1; }); });
    spread(st, ROLES.filter(function (r) { return !cov[r]; }));
    if (st.vote) delete st.vote.v[pid];
  }
  function conn(st, pid, on) { if (st.pl[pid]) st.pl[pid].off = !on; }

  /* ---- prix ---- */
  // S : état de l'hôte ou snapshot (les deux portent « up » et « evt »)
  function sale(S) { return Math.pow(0.88, S.up[UI_.soldes] || 0) * (S.evt === 2 ? 0.7 : 1); }
  function cost(S, kind, k, lv) {
    var b = kind === 'trap' ? TRAPS[k].c : TOWERS[k].c, f = sale(S), c;
    if (kind === 'up') c = lv === 1 ? [b[0] * 0.8, b[1] * 0.8, b[2] * 0.6 + 7] : [b[0] * 1.35, b[1] * 1.35, b[2] + 16];
    else if (kind === 'spec') c = [0, 0, 10];
    else c = b;
    return [Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f)];
  }
  function hireCost(S, hires) { var f = sale(S) * Math.pow(1.38, hires); return [Math.round(30 * f), Math.round(30 * f), 0]; }
  function patchCost(n) { return [0, 14 + 5 * n, 0]; }
  function lack(res, c) { return res[0] < c[0] ? 'bois' : res[1] < c[1] ? 'pierre' : res[2] < c[2] ? 'eclats' : null; }
  function pay(st, c) { for (var i = 0; i < 3; i++) st.res[i] -= c[i]; }

  /* ---- vagues ---- */
  var PLAN = [null,
    [[['grignou', 9]]],
    [[['grignou', 7], ['fusette', 5]], [['grignou', 6], ['marmite', 2], ['fusette', 2]]],
    [[['grignou', 6], ['marmite', 2]]],
    [[['ballon', 5], ['grignou', 7], ['gelimou', 2]], [['fusette', 8], ['ballon', 4], ['marmite', 3]]],
    [[['marmite', 4], ['infirm', 2], ['fusette', 6], ['devis', 2], ['chapard', 1]], [['gelimou', 4], ['devis', 3], ['grignou', 7], ['chapard', 1]]],
    [[['para', 2], ['grignou', 8], ['petard', 3]]],
    [[['gelimou', 4], ['ballon', 5], ['taupe', 5], ['devis', 3], ['chapard', 1]], [['para', 4], ['taupe', 5], ['infirm', 3], ['fusette', 7], ['ballon', 4]]],
    [[['marmite', 6], ['infirm', 3], ['para', 3], ['petard', 5], ['fusette', 6], ['chapard', 2]], [['ballon', 10], ['gelimou', 5], ['taupe', 5], ['petard', 5], ['devis', 3]]],
    [[['taupe', 4], ['grignou', 9], ['marmite', 4], ['ballon', 4], ['devis', 2], ['infirm', 2]]]
  ];
  function plan(st) {   // prépare la prochaine vague (affichée d'avance)
    var w = st.wave + 1; if (w > WAVES) { st.next = null; return; }
    var f = NCNT[nP(st)], L = pick(PLAN[w]).map(function (g) { return [MK[g[0]], Math.max(1, Math.round(g[1] * f * TUNE.n))]; });
    var boss = w % 3 === 0 ? st.bossOrder[w / 3 - 1] : -1, np = st.M.np, side = np < 2 ? 0 : w === 1 ? 0 : w === 2 ? 1 : 2;
    st.next = { w: w, L: L, boss: boss, side: side };   // side : 0 / 1 = un seul chemin, 2 = les deux
  }
  function launch(st) {
    var N = st.next, q = [], np = st.M.np, g = 0;
    st.wave = N.w; st.ph = 'wave'; st.t = 0; st.qT = 0; st.wk = N;
    N.L.forEach(function (x, gi) {
      var k = x[0], n = x[1], m = MOBS[k], gap = clamp(1.05 / m.v, 0.45, 1.05), t0 = gi === 0 ? 0 : 3 + gi * 3.6, cut = n > 5 ? Math.ceil(n / 2) : n;
      for (var i = 0; i < n; i++) {
        if (i === cut) { t0 += 6.5; g++; }
        q.push({ at: t0 + (i % cut) * gap + Math.random() * 0.15, k: k, p: N.side === 2 ? g % np : Math.min(N.side, np - 1) });
      }
      g++;
    });
    if (N.boss >= 0) q.push({ at: 7, k: N.boss, p: Math.floor(Math.random() * np) });
    q.sort(function (a, b) { return a.at - b.at; });
    st.q = q; st.next = null;
    alive(st).forEach(function (id) { st.pl[id].rdy = false; });
    ev(st, ['wave', st.wave, N.boss]);
  }
  function hpScale(st) { return TUNE.hp * NHP[nP(st)] * st.D.hp * st.M.hk * Math.pow(TUNE.g, Math.max(0, st.wave - 1)); }
  function spawn(st, k, p, s, frac) {
    var m = MOBS[k], bossF = m.boss ? 0.55 + 0.45 * NCNT[nP(st)] : 1;
    var hp = m.hp * hpScale(st) * (frac || 1) * bossF * (m.boss ? TUNE.boss / TUNE.hp : 1);
    var e = { id: ++st.eid, k: k, p: m.fly ? st.M.np + Math.min(p, st.M.paths.length - st.M.np - 1) : p, s: s || 0, hp: hp, mhp: hp, x: 0, z: 0, slow: 0, sf: 0, frz: 0, stun: 0, bt: 0, bd: 0, pt: 0, pd: 0, mark: 0, wet: 0, tar: 0, ug: 0, net: 0,
      tm: rnd(2, 4), sab: -1, sabT: 0, job: k === MK.devis, fl: 0, eat: 0, st: 0, act: 0, arm: m.a, inv: 0, by: null, hit: {} };
    if (st.evt === 7) e.wet = 30;
    if (k === MK.taupe) { e.ug = 1; e.tm = 2.6; }
    st.en.push(e);
    mobPos(st.M, k, e.p, e.s, e.id, e);
    return e;
  }

  /* ---- coups ---- */
  function flying(e) { var m = MOBS[e.k]; return (m.fly || m.air) && e.net <= 0; }
  function under(e) { return e.k === 9 && e.ug === 1; }
  // un duel qui s'éternise se tranche : passé 80 s de vague, tout fait de plus en plus mal, dans les deux sens
  function tired(st) { return st.ph === 'wave' && st.t > 80 ? (st.t - 80) / 40 : 0; }
  function touch(st, e, dmg, o) {   // o : {src, pid, pierce, heavy, elec, fire, zone}
    if (e.hp <= 0) return 0;
    var m = MOBS[e.k];
    if (e.frz > 0 && o.heavy) { dmg *= 2; e.frz = 0; combo(st, e, 'brise', o.pid); }
    if (e.wet > 0 && o.elec) { dmg *= 1.6; if (Math.random() < 0.12) combo(st, e, 'jus', o.pid); }
    if (e.tar > 0 && o.fire) { if (e.bt <= 0) combo(st, e, 'brasier', o.pid); e.bt = Math.max(e.bt, 4); e.bd = Math.max(e.bd, 9 * psc(st)); e.tar = 0; }
    if (e.mark > 0) dmg *= 1.35;
    if (e.cold > 0) dmg *= 1.25;
    if (e.net > 0) dmg *= 1.25;
    dmg *= 1 + tired(st);
    if (e.k === 12 && e.act === 1) { dmg *= o.src === 'def' ? 2.6 : 1.8; if (o.src === 'def' && Math.random() < 0.25) combo(st, e, 'miam', o.pid); }
    else if (e.arm > 0 && !o.pierce) dmg = Math.max(dmg * 0.3, dmg - e.arm * (0.6 + 0.4 * hpScale(st)));
    if (!o.zone && st.para.length && !(e.k === 8)) for (var i = 0; i < st.para.length; i++) { var u = st.para[i]; if (u.hp > 0 && u.frz <= 0 && u.stun <= 0 && Math.abs(u.x - e.x) + Math.abs(u.z - e.z) < 2.2) { dmg *= 0.5; break; } }
    st.src[o.src || '?'] = (st.src[o.src || '?'] || 0) + Math.min(dmg, Math.max(0, e.hp));
    e.hp -= dmg;
    if (o.pid) e.by = o.pid;
    if (e.hp <= 0) die(st, e, o);
    return dmg;
  }
  function combo(st, e, kind, pid) {
    st.combos++; st.ult = Math.min(100, st.ult + 1.2);
    if (pid && st.pl[pid]) st.pl[pid].st.combo++;
    ev(st, ['cb', kind, sq(e.x), sq(e.z)]);
  }
  function drop(st, x, z, v, kind) { if (st.loot.length >= 14) { var o = st.loot.shift(); if (o.k === 0) st.res[2] += Math.ceil(o.v / 2); } st.loot.push({ id: ++st.lid % 1000, x: x, z: z, v: v, k: kind || 0, t: 11 }); }
  function die(st, e, o) {
    var m = MOBS[e.k], i;
    e.hp = 0; e.dead = true; st.kills++;
    if (o && o.pid && st.pl[o.pid]) st.pl[o.pid].st.kill++;
    st.ult = Math.min(100, st.ult + (m.boss ? 14 : 1.6 / NCNT[nP(st)]));
    var v = m.e * (st.evt === 4 ? 2 : 1);
    if (m.boss) {
      st.bosses++; ev(st, ['bk', e.k, sq(e.x), sq(e.z)]);
      for (i = 0; i < 6; i++) drop(st, e.x + rnd(-1.6, 1.6), e.z + rnd(-1.6, 1.6), Math.ceil(v / 6));
      st.res[0] += 40; st.res[1] += 40;
    } else if (v > 0) {
      if (U(st, 'aimant')) st.res[2] += v; else drop(st, e.x, e.z, v);
    }
    if (e.k === 10 && e.sack) { drop(st, e.x, e.z, e.sack, 1); }
    if (e.k === 4) for (i = 0; i < 3; i++) spawn(st, 5, e.p, Math.max(0, e.s - 0.5 + i * 0.4), 1);
    if (e.k === 11) boom(st, e.x, e.z, 1.7, 55 * psc(st), 1);
    else if (U(st, 'petards') && !m.boss && Math.random() < 0.16 * U(st, 'petards')) boom(st, e.x, e.z, 1.4, 30 * psc(st), 0);
  }
  function boom(st, x, z, r, d, hurt) {
    ev(st, ['bm', sq(x), sq(z), sq(r)]);
    st.pend.push({ t: 0.08, x: x, z: z, r: r, d: d, o: { src: 'boom', zone: 1, fire: 1 } });
    if (hurt) { st.slots.forEach(function (t, i) { if (t && hyp(st.M.slots[i].x - x, st.M.slots[i].z - z) < r + 0.4) harm(st, t, 22); });
      st.spots.forEach(function (b, i) { if (b && b.k === 0 && hyp(st.M.spots[i].x - x, st.M.spots[i].z - z) < r) b.hp -= 45 * psc(st); }); }
  }
  function harm(st, t, d) { if (t.b < 1) return; t.hp = Math.max(0, t.hp - d / (1 + U(st, 'casques'))); if (t.hp <= 0 && !t.ko) { t.ko = true; } }
  function area(st, x, z, r, d, o, fn) {
    var n = 0;
    for (var i = 0; i < st.en.length; i++) { var e = st.en[i]; if (e.hp <= 0 || (under(e) && !o.all) || (o.nofly && flying(e))) continue; if (hyp(e.x - x, e.z - z) < r + (MOBS[e.k].boss ? 0.7 : 0.2)) { n++; if (d) touch(st, e, d, o); if (fn && e.hp > 0) fn(e); } }
    return n;
  }
  function back(e, d) { if (e.p >= 50) return; var b = MOBS[e.k].boss; e.s = Math.max(0, e.s - (b ? d * 0.25 : d)); e.eat = 0; }
  function glue(st) { return 1 + 0.4 * U(st, 'colle'); }
  function bite(st, d) {
    if (st.ph === 'fin' || st.ph === 'end') return;
    st.hp -= d;
    if (st.hp <= 0) {
      if (!st.saved) {   // le Sursaut : une seule fois par partie, le bastion se relève et repousse tout le monde
        st.saved = true; st.hp = 20; st.en.forEach(function (e) { back(e, 9); e.stun = Math.max(e.stun, 2.5); });
        ev(st, ['sur']);
      } else if (st.play < 180 && st.dk !== 'difficile') st.hp = 1;   // jamais perdu avant trois minutes
      else { st.hp = 0; finish(st, false); }
    }
  }
  function finish(st, win) {
    if (st.ph === 'fin' || st.ph === 'end') return;
    st.ph = 'fin'; st.t = 0; st.win = win;
    var f = st.hp / st.mhp;
    st.stars = win ? (f >= 0.8 ? 3 : f >= 0.45 ? 2 : 1) : (st.bosses >= 2 ? 1 : 0);
    st.q = []; st.vote = null; st.ultOn = null; st.crate = null; st.reqs = [];
    if (win) st.en = [];
    ev(st, ['fin', win ? 1 : 0, st.stars]);
  }

  /* ---- tours ---- */
  function working(st, t) { return t && t.b >= 1 && !t.ko && t.jam <= 0 && t.sn <= 0 && t.hot <= 0; }
  function reach(st, t) { return TOWERS[t.k].r * LVR[t.lv] * (1 + 0.1 * U(st, 'vue')) * (st.evt === 3 ? 0.84 : 1) * (t.k === 2 && t.sp === 1 ? 1.25 : 1); }
  function flooded(st, i) { return st.M.tide && st.pas && hyp(st.M.slots[i].x, st.M.slots[i].z) > st.M.tide; }
  function target(st, x, z, r, T, not) {
    var best = null, bv = -1e9;
    for (var i = 0; i < st.en.length; i++) {
      var e = st.en[i]; if (e.hp <= 0 || under(e) || (not && not.indexOf(e) >= 0)) continue;
      var f = flying(e); if (f ? !T.air : !T.gnd) continue;
      if (hyp(e.x - x, e.z - z) > r + (MOBS[e.k].boss ? 0.5 : 0)) continue;
      var L = e.p >= 50 ? 1 : e.s / st.M.paths[e.p].len, v = L + (e.mark > 0 ? 3 : 0) + (e.sab >= 0 ? 1.5 : 0);
      if (T.id === 'baliste') v += e.arm > 0 || MOBS[e.k].boss ? 1.2 : Math.min(0.5, e.hp / e.mhp * 0.3);
      if (T.id === 'ruche') v += (e.pt <= 0 ? 0.8 : 0) + (e.k === 6 ? 1 : 0);
      if (v > bv) { bv = v; best = e; }
    }
    return best;
  }
  function towers(st, dt) {
    var M = st.M, i, j, t, T, band = false;
    for (i = 0; i < st.slots.length; i++) if (st.slots[i] && st.slots[i].k === 6) band = true;
    for (i = 0; i < st.slots.length; i++) {
      t = st.slots[i]; if (!t) continue;
      T = TOWERS[t.k]; var P = M.slots[i];
      if (t.b < 1) { t.b = Math.min(1, t.b + dt / 9); if (t.b >= 1) { t.tune = 60; ev(st, ['ok', i]); } continue; }
      t.jam = Math.max(0, t.jam - dt); t.sn = Math.max(0, t.sn - dt); t.sup = Math.max(0, t.sup - dt); t.cold = Math.max(0, t.cold - dt);
      t.tune = Math.max(0, t.tune - dt * 2.6);
      if (t.over > 0) { t.over -= dt; if (t.over <= 0) { t.over = 0; if (t.tune < 40 && !U(st, 'surch')) t.hot = 3; } }
      t.hot = Math.max(0, t.hot - dt);
      if (t.ko) { t.hp = Math.min(100, t.hp + dt * 1.6); if (t.hp >= 35) t.ko = false; }
      if (!working(st, t)) continue;
      // cadence
      var fan = 0;
      if (band) for (j = 0; j < st.slots.length; j++) { var f = st.slots[j]; if (j === i || !f || f.k !== 6 || !working(st, f)) continue; if (hyp(M.slots[j].x - P.x, M.slots[j].z - P.z) < reach(st, f)) fan = Math.max(fan, [0, 0.2, 0.28, f.sp === 1 ? 0.55 : 0.36][f.lv]); }
      var rate = (1 + 0.25 * t.tune / 100) * (t.over > 0 ? 2 : 1) * (t.sup > 0 ? 1.5 : 1) * (1 + fan) * (1 + 0.12 * U(st, 'ressorts')) * (t.cold > 0 ? 0.45 : 1) * (flooded(st, i) ? 0.55 : 1);
      t.cd -= dt * rate; t.cd2 -= dt * rate;
      var R = reach(st, t), D = T.d * LVD[t.lv] * (1 + 0.14 * U(st, 'pointes'));
      if (t.k === 2) {
        if (t.cd <= 0) {
          t.cd = T.cd; var any = 0, deep = t.sp === 2, bl = t.sp === 1 && t.cd2 <= 0;
          any = area(st, P.x, P.z, R, D, { src: 'tour', pierce: 1, zone: 1 }, function (e) { e.slow = Math.max(e.slow, 0.9 * glue(st)); e.sf = Math.max(e.sf, [0, 0.35, 0.42, 0.5][t.lv]); if (deep) e.cold = 1; if (bl && !MOBS[e.k].boss) e.frz = Math.max(e.frz, 1.1 * glue(st)); });
          if (any) { t.shots++; if (bl) { t.cd2 = 5; ev(st, ['bz', i]); } }
        }
        continue;
      }
      if (t.k === 6) {
        if (t.sp === 2 && t.cd2 <= 0) { if (area(st, P.x, P.z, R, 0, { nofly: 1 }, function (e) { if (!MOBS[e.k].boss) e.stun = Math.max(e.stun, 0.9); })) { t.cd2 = 6; t.shots++; ev(st, ['gc', i]); } }
        continue;
      }
      if (t.k === 4 && t.sp === 2 && t.cd2 <= 0) { t.cd2 = 1; for (j = 0; j < st.slots.length; j++) { var h = st.slots[j]; if (h && h.b >= 1 && hyp(M.slots[j].x - P.x, M.slots[j].z - P.z) < R) h.hp = Math.min(100, h.hp + 2.5); } }
      if (t.cd > 0) continue;
      var e = target(st, P.x, P.z, R, T); if (!e) { t.cd = 0; continue; }
      t.cd = T.cd; t.shots++; t.tg = e.id;
      var o = { src: 'tour', pierce: T.pierce, heavy: t.k === 5 || t.k === 1, elec: t.k === 3, pid: null };
      var fly = T.v ? hyp(e.x - P.x, e.z - P.z) / T.v : 0.05;
      if (t.k === 1) {
        st.pend.push({ t: fly, x: e.x + (e.tx || 0) * MOBS[e.k].v * 0.5, z: e.z + (e.tz || 0) * MOBS[e.k].v * 0.5, r: T.aoe * (t.sp === 1 ? 1.65 : 1) * (1 + 0.08 * (t.lv - 1)), d: D * (t.sp === 1 ? 1.2 : 1), o: { src: 'tour', heavy: 1, nofly: 1 }, slow: t.sp === 2 ? 2.2 : 0 });
      } else if (t.k === 3) {
        var L = [e], c = e; o.pierce = 1;
        var nn = (T.chain + t.lv - 1) + (t.sp === 1 ? 3 : 0);
        while (L.length < nn) { var nx = target(st, c.x, c.z, 2.3, T, L); if (!nx) break; L.push(nx); c = nx; }
        for (j = 0; j < L.length; j++) { touch(st, L[j], D * Math.pow(0.85, j), o); if (t.sp === 2 && L[j].hp > 0) L[j].stun = Math.max(L[j].stun, MOBS[L[j].k].boss ? 0.12 : 0.5); }
        ev(st, ['el', i].concat(L.map(function (q) { return q.id; })));
      } else if (t.k === 4) {
        var hits = [e]; if (t.sp === 1) { var a1 = target(st, e.x, e.z, 2.4, T, hits); if (a1) { hits.push(a1); var a2 = target(st, e.x, e.z, 2.4, T, hits); if (a2) hits.push(a2); } }
        hits.forEach(function (q) { st.pend.push({ t: fly, e: q, d: D * 0.4, o: o, bee: [3.2, D * 0.72] }); });
      } else if (t.k === 5) {
        if (t.sp === 1) { var line = [e]; while (line.length < 5) { var l2 = target(st, e.x, e.z, 2, T, line); if (!l2) break; line.push(l2); } line.forEach(function (q, z) { st.pend.push({ t: fly + z * 0.05, e: q, d: D * (z ? 0.65 : 1), o: o }); }); }
        else st.pend.push({ t: fly, e: e, d: D * (t.sp === 2 && MOBS[e.k].boss ? 2 : 1), o: o });
      } else {
        var tg = [e]; if (t.sp === 1) { var b1 = target(st, P.x, P.z, R, T, tg); if (b1) { tg.push(b1); var b2 = target(st, P.x, P.z, R, T, tg); if (b2) tg.push(b2); } }
        tg.forEach(function (q) { st.pend.push({ t: fly, e: q, d: D, o: t.sp === 2 ? { src: 'tour', fire: 1 } : o, burn: t.sp === 2 ? [2.5, 7 * psc(st) * 0.6 + 4] : null }); });
      }
    }
  }
  function pending(st, dt) {
    var L = st.pend; st.pend = [];
    for (var i = 0; i < L.length; i++) {
      var p = L[i]; p.t -= dt;
      if (p.t > 0) { st.pend.push(p); continue; }
      if (p.e) {
        if (p.e.hp <= 0) continue;
        touch(st, p.e, p.d, p.o);
        if (p.e.hp > 0) { if (p.bee) { p.e.pt = p.bee[0]; p.e.pd = Math.max(p.e.pd, p.bee[1] * 0.55); } if (p.burn) { p.e.bt = p.burn[0]; p.e.bd = Math.max(p.e.bd, p.burn[1]); } }
      } else (function (p) { area(st, p.x, p.z, p.r, p.d, p.o, p.slow ? function (e) { e.slow = Math.max(e.slow, p.slow * glue(st)); e.sf = Math.max(e.sf, 0.45); } : null); })(p);
    }
  }

  /* ---- monstres ---- */
  function mobs(st, dt) {
    var M = st.M, i, j, L = st.en, keep = [], end = [];
    st.para = L.filter(function (e) { return e.k === 8 && e.hp > 0; });
    for (i = 0; i < L.length; i++) {
      var e = L[i], m = MOBS[e.k]; if (e.hp <= 0) continue;
      if (e.slow > 0) e.slow = Math.max(0, e.slow - dt);
      if (e.frz > 0) e.frz = Math.max(0, e.frz - dt);
      if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);
      if (e.mark > 0) e.mark = Math.max(0, e.mark - dt);
      if (e.wet > 0) e.wet = Math.max(0, e.wet - dt);
      if (e.tar > 0) e.tar = Math.max(0, e.tar - dt);
      if (e.net > 0) e.net = Math.max(0, e.net - dt);
      if (e.cold > 0) e.cold = Math.max(0, e.cold - dt);
      if (e.slow <= 0) e.sf = 0;
      if (e.bt > 0) { e.bt -= dt; e.hp -= e.bd * dt; if (e.hp <= 0) { die(st, e, { pid: e.by }); continue; } if (e.bt <= 0) e.bd = 0; }
      if (e.pt > 0) { e.pt -= dt; e.hp -= e.pd * dt; if (e.hp <= 0) { die(st, e, {}); continue; } if (e.pt <= 0) e.pd = 0; }
      if (m.boss) { if (boss(st, e, m, dt)) { keep.push(e); continue; } }
      var still = e.frz > 0 || e.stun > 0;
      // sur une tour : le Dévisseur la coince
      if (e.p >= 50) {
        if (!still) e.sabT -= dt;
        var tw = st.slots[e.p - 50];
        if (e.sabT <= 0 || !tw) { if (tw && e.sabT <= 0) { tw.jam = 13; harm(st, tw, 12); ev(st, ['jam', e.p - 50]); } e.p = e.sab; e.sab = -1; e.job = false; mobPos(M, e.k, e.p, e.s, e.id, e); }
        keep.push(e); continue;
      }
      if (still) { keep.push(e); continue; }
      var P = M.paths[e.p], v = m.v * M.spd * (st.evt === 4 ? 1.22 : 1), ground = !flying(e);
      if (e.sf > 0) v *= 1 - e.sf * (m.boss ? 0.45 : 1);
      if (e.tar > 0 && ground) v *= m.boss ? 0.8 : 0.55;
      if (M.id === 'tortue' && st.pas) v *= 0.72;
      if (M.tide && st.pas && ground && hyp(e.x, e.z) > M.tide) { v *= 0.7; e.wet = Math.max(e.wet, 2); }
      if (e.rage) v *= 1.4;
      v *= 1 + Math.min(1, tired(st));
      if (e.k === 9) { e.tm -= dt; if (e.tm <= 0) { e.ug = e.ug ? 0 : 1; e.tm = e.ug ? 2.6 : 2.3; } }
      if (e.k === 6) { e.tm -= dt; if (e.tm <= 0) { e.tm = 2.4; var healed = 0; for (j = 0; j < L.length; j++) { var f = L[j]; if (f !== e && f.hp > 0 && f.hp < f.mhp && f.pt <= 0 && hyp(f.x - e.x, f.z - e.z) < 2.3) { f.hp = Math.min(f.mhp, f.hp + (MOBS[f.k].boss ? 0.02 : 0.2) * f.mhp); healed++; } } if (healed) ev(st, ['hl', sq(e.x), sq(e.z)]); } }
      if (e.k === 7 && e.job && e.s > 3) {
        for (j = 0; j < st.slots.length; j++) { var t = st.slots[j]; if (!t || t.b < 1 || t.jam > 0 || t.ko || hyp(M.slots[j].x - e.x, M.slots[j].z - e.z) > 2.3) continue; if (L.some(function (q) { return q.p === 50 + j && q.hp > 0; })) continue; e.sab = e.p; e.p = 50 + j; e.sabT = 3.2; e.x = M.slots[j].x; e.z = M.slots[j].z; ev(st, ['sab', j]); break; }
        if (e.p >= 50) { keep.push(e); continue; }
      }
      var ns = e.s + v * dt, stop = false;
      e.eat = 0;
      if (ground && !under(e)) {
        // barrières (clairière) et pont levé
        if (st.mechT > 0 && M.gate.length && e.s < M.gate[e.p] && ns >= M.gate[e.p] - 0.4) stop = true;
        if (st.mechT > 0 && M.br && e.s <= M.br[0] && ns >= M.br[0]) stop = true;
        for (j = 0; j < st.spots.length && !stop; j++) {
          var b = st.spots[j]; if (!b) continue; var sp = M.spots[j].s[e.p]; if (sp === undefined || sp < 0) continue;
          var ds = sp - e.s;
          if (b.k === 0) {
            if (ds > -0.1 && ds < (m.boss ? 1.1 : 0.6)) {
              stop = true; e.eat = 1;
              if (e.k === 11) { e.hp = 0; die(st, e, {}); break; }
              b.hp -= (m.boss ? 60 : 7 + m.b * 2.5) * dt * Math.pow(1.13, st.wave - 1);
              if (U(st, 'clous')) touch(st, e, 9 * psc(st) * dt * U(st, 'clous'), { src: 'trap', zone: 1, pierce: 1 });
            }
          } else if (b.k === 1) { if (Math.abs(ds) < 1.15) { if (!e.hit['g' + j]) { e.hit['g' + j] = 1; b.hp -= m.boss ? 15 : 4; } e.tar = Math.max(e.tar, 2.4 * glue(st)); } }
          else if (b.k === 3) { if (Math.abs(ds) < 0.45 && !e.hit['b' + j + b.id]) { e.hit['b' + j + b.id] = 1; b.hp -= 6; touch(st, e, 20 * psc(st), { src: 'trap', pid: b.by, zone: 1 }); if (e.hp > 0 && !m.boss) e.stun = 0.7 * glue(st); ev(st, ['tr', j]); } }
          else if (b.k === 2) { if (Math.abs(ds) < 0.45 && b.cd <= 0) { b.cd = 6.5; b.hp -= 14; var up = 0; for (var q = 0; q < L.length && up < 4; q++) { var g = L[q], gs = g.p < M.np ? M.spots[j].s[g.p] : -1; if (g.hp > 0 && !flying(g) && !under(g) && gs >= 0 && Math.abs(gs - g.s) < 0.9) { up++; touch(st, g, 16 * psc(st), { src: 'trap', pid: b.by, zone: 1 }); if (g.hp > 0) { back(g, 5.5); g.stun = MOBS[g.k].boss ? 0.2 : 0.6; } } } ev(st, ['tr', j]); ns = e.s; stop = true; } }
          else if (b.k === 4) { if (Math.abs(ds) < 0.5) { b.hp = 0; ev(st, ['bm', sq(M.spots[j].x), sq(M.spots[j].z), 20, 1]); st.pend.push({ t: 0.05, x: M.spots[j].x, z: M.spots[j].z, r: 2, d: 95 * psc(st), o: { src: 'trap', pid: b.by, zone: 1, heavy: 1, fire: 1 } }); } }
        }
      }
      if (e.hp <= 0) continue;
      if (!stop) e.s = ns;
      if (e.s >= P.len - 0.4) { end.push(e); if (m.boss) { e.s = P.len - 0.4; keep.push(e); } continue; }
      mobPos(M, e.k, e.p, e.s, e.id, e);
      keep.push(e);
    }
    // les nouveaux (division, invocations) sont ajoutés à st.en pendant la boucle
    for (i = L.length; i < st.en.length; i++) keep.push(st.en[i]);
    st.en = keep.filter(function (x) { return x.hp > 0; });
    end.forEach(function (e) {
      var m = MOBS[e.k];
      if (m.boss) { e.bash = (e.bash || 0) - dt; if (e.bash <= 0 && e.frz <= 0 && e.stun <= 0) { e.bash = 3; ev(st, ['bs', e.k]); bite(st, m.b * st.D.b * clamp(st.t / 100, 0.8, 1.2) * (1 + tired(st))); } return; }
      e.hp = 0; st.leaks++;
      if (e.k === 10) { var a = Math.round(st.res[0] * 0.2), c = Math.round(st.res[1] * 0.2); st.res[0] -= a; st.res[1] -= c; ev(st, ['vol', a + c]); }
      ev(st, ['bi', e.k]); bite(st, m.b * st.D.b);
    });
  }
  // comportement des boss ; renvoie true si le boss ne se déplace pas pendant ce pas
  function boss(st, e, m, dt) {
    var M = st.M, i;
    if (e.frz > 0) { e.frz = Math.max(0, e.frz - dt * 1.6); }
    e.st -= dt;
    if (e.k === 12) {   // Grand Glouton : ouvre la bouche, avale éclats et petits monstres
      e.tm -= dt;
      if (e.act === 1) {
        for (i = st.loot.length - 1; i >= 0; i--) if (hyp(st.loot[i].x - e.x, st.loot[i].z - e.z) < 2.6) { st.loot.splice(i, 1); e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.008); }
        for (i = 0; i < st.en.length; i++) { var f = st.en[i]; if (f !== e && f.hp > 0 && !MOBS[f.k].boss && !flying(f) && f.p === e.p && hyp(f.x - e.x, f.z - e.z) < 0.9) { f.hp = 0; e.hp = Math.min(e.mhp, e.hp + e.mhp * 0.015); ev(st, ['mi', sq(e.x), sq(e.z)]); break; } }
        if (e.tm <= 0) { e.act = 0; e.tm = 6.5; }
        return true;
      }
      if (e.tm <= 0 && e.stun <= 0) { e.act = 1; e.tm = 3.2; ev(st, ['ge', sq(e.x), sq(e.z)]); return true; }
    } else if (e.k === 13) {   // Baronne : souffle sur les tours, appelle des hérissons-ballons
      e.tm -= dt; e.act = e.net > 0 ? 2 : e.tm < 1.1 ? 1 : 0;
      if (e.tm <= 0 && e.net <= 0 && e.stun <= 0) {
        e.tm = 7.5; e.n = (e.n || 0) + 1;
        st.slots.forEach(function (t, k) { if (t && t.b >= 1 && hyp(M.slots[k].x - e.x, M.slots[k].z - e.z) < 3.4) { t.cold = 5; t.tune = 0; } });
        if (e.n % 2 === 0 && st.en.length < 50 && !tired(st)) for (i = 0; i < Math.round(3 * NCNT[nP(st)]); i++) spawn(st, 3, e.p, i * 0.8);
        ev(st, ['so', sq(e.x), sq(e.z)]);
      }
      if (e.net > 0) return true;
      if (e.act === 1) return true;
    } else if (e.k === 14) {   // Colosse : armure en morceaux, piétine, lance des casseroles
      var f2 = e.hp / e.mhp, ph = f2 < 0.36 ? 2 : f2 < 0.69 ? 1 : 0;
      if (ph > (e.pha || 0)) {
        e.pha = ph; e.arm = ph === 2 ? 0 : 7; e.stun = Math.max(e.stun, 1.6); e.rage = ph === 2;
        for (i = 0; i < Math.max(2, Math.round(3 * NCNT[nP(st)])); i++) spawn(st, 2, e.p, Math.max(0, e.s - 0.8 + i * 0.7), 0.7);
        ev(st, ['pl', sq(e.x), sq(e.z), ph]);
      }
      e.tm -= dt; e.act = e.tm < 0.9 ? 1 : 0;
      if (e.tm <= 0 && e.stun <= 0) {
        e.n = (e.n || 0) + 1; e.tm = 5.5;
        if (e.n % 2) { st.slots.forEach(function (t, k) { if (t && hyp(M.slots[k].x - e.x, M.slots[k].z - e.z) < 3.4) { t.sn = Math.max(t.sn, 2.4); harm(st, t, 14); } }); ev(st, ['pt', sq(e.x), sq(e.z)]); }
        else { var c = []; st.slots.forEach(function (t, k) { if (t && t.b >= 1 && !t.ko && hyp(M.slots[k].x - e.x, M.slots[k].z - e.z) < 7) c.push(k); }); if (c.length) { var k2 = pick(c); harm(st, st.slots[k2], 38); st.slots[k2].sn = 1.2; ev(st, ['ca', sq(e.x), sq(e.z), k2]); } }
      }
      if (e.act === 1) return true;
    }
    return false;
  }

  /* ---- zones, pièges, ressources ---- */
  function world(st, dt) {
    var i, M = st.M, k = psc(st);
    for (i = st.zones.length - 1; i >= 0; i--) {
      var z = st.zones[i]; z.t -= dt; z.c -= dt;
      if (z.c <= 0) {
        if (z.k === 0) { z.c = 0.4; area(st, z.x, z.z, z.r, 9.5 * k, { src: 'pow', pid: z.by, zone: 1, fire: 1 }, function (e) { e.bt = Math.max(e.bt, 1.4); e.bd = Math.max(e.bd, 5 * k); }); }
        else if (z.k === 2) { z.c = 0.1; area(st, z.x, z.z, z.r, 2.2 * k, { src: 'pow', pid: z.by, zone: 1 }, function (e) { back(e, 0.62); }); }
      }
      if (z.t <= 0) st.zones.splice(i, 1);
    }
    for (i = 0; i < st.spots.length; i++) { var b = st.spots[i]; if (!b) continue; b.cd = Math.max(0, b.cd - dt); if (b.hp <= 0) { st.spots[i] = null; ev(st, ['br', i]); } }
    for (i = 0; i < st.nodes.length; i++) st.nodes[i] = Math.min(6, st.nodes[i] + dt * 0.75);
    for (i = st.loot.length - 1; i >= 0; i--) { var l = st.loot[i]; l.t -= dt; if (l.t <= 0) { if (l.k === 0) st.res[2] += Math.max(l.v > 1 ? 1 : 0, Math.floor(l.v / 2)); st.loot.splice(i, 1); } }
    st.mot = Math.max(0, st.mot - dt);
    var inc = income(st); st.res[0] += inc[0] * dt; st.res[1] += inc[1] * dt;
    for (i = 0; i < 3; i++) st.res[i] = clamp(st.res[i], 0, 999);
    st.mech = Math.max(0, st.mech - dt); st.mechT = Math.max(0, st.mechT - dt);
    // rythme propre à la carte : marée haute, pas de la tortue
    if (st.M.tide || st.M.id === 'tortue') { st.pasT -= dt; if (st.pasT <= 0) { st.pas = st.pas ? 0 : 1; st.pasT = st.pas ? 13 : 20; ev(st, ['ps', st.pas]); } }
    // poules de garde
    if (U(st, 'poules')) { st.hens -= dt; if (st.hens <= 0) { st.hens = 0.55; var t = target(st, M.base[0], M.base[1], 3.6, { air: 1, gnd: 1 }); if (t) { touch(st, t, 15 * k * U(st, 'poules'), { src: 'hen', zone: 1, pierce: 1 }); ev(st, ['po', sq(t.x), sq(t.z)]); } } }
    if (st.evt === 7 && st.ph === 'wave' && Math.random() < dt * 0.55 && st.en.length) { var s = pick(st.en); if (!under(s)) { ev(st, ['fo', sq(s.x), sq(s.z)]); area(st, s.x, s.z, 1.3, 34 * k, { src: 'orage', zone: 1, elec: 1, pierce: 1 }); } }
    if (st.evt === 1 && (st.ph === 'prep') && Math.random() < dt * 1.7 && st.loot.length < 12) { var P = pick(M.paths.slice(0, M.np)), o = along(P, rnd(2, P.len - 2), rnd(-0.6, 0.6), {}); drop(st, o.x, o.z, 2); }
    for (i = st.reqs.length - 1; i >= 0; i--) { st.reqs[i].t -= dt; if (st.reqs[i].t <= 0) st.reqs.splice(i, 1); }
    alive(st).forEach(function (id) {
      var p = st.pl[id];
      for (var c in p.cd) if (p.cd[c] > 0) p.cd[c] = Math.max(0, p.cd[c] - dt);
      p.am = Math.min(6, p.am + dt * 1.7); p.tk = Math.max(0, p.tk - dt); p.rq = Math.max(0, p.rq - dt);
    });
    if (st.ultOn) { st.ultOn.t -= dt; var P2 = present(st); if (st.ultOn.t <= 0 || P2.every(function (id) { return st.ultOn.who[id]; })) ultFire(st); }
    if (st.crate) { st.crate.t -= dt; if (st.crate.t <= 0 || st.crate.hp <= 0) crateEnd(st); }
  }
  function income(st) {
    if (st.evt === 5) return [0, 0];
    var f = TUNE.inc * NRES[nP(st)] * st.D.res * (st.mot > 0 ? 2.2 : 1) * (st.ph === 'wave' || st.ph === 'prep' || st.ph === 'vote' ? 1 : 0);
    return [st.work[0] * f * (1 + 0.35 * U(st, 'scierie')), st.work[1] * f * (1 + 0.35 * U(st, 'carriere'))];
  }
  function ultFire(st) {
    var w = Object.keys(st.ultOn.who).filter(function (id) { return st.pl[id]; }).length, n = Math.max(1, present(st).length), f = Math.min(1, w / n);
    st.ultOn = null; st.ult = 0;
    ev(st, ['ub', Math.round(f * 100)]);
    if (!w) return;
    st.en.slice().forEach(function (e) { touch(st, e, 75 * psc(st) * NHP[nP(st)] * (0.35 + 0.9 * f), { src: 'ult', zone: 1, pierce: 1 }); if (e.hp > 0) { e.stun = Math.max(e.stun, MOBS[e.k].boss ? 0.8 : 1.8); if (e.k === 9) { e.ug = 0; e.tm = 2.5; } } });
  }
  function crateEnd(st) {
    var c = st.crate, w = Object.keys(c.who).filter(function (id) { return st.pl[id]; }).length; st.crate = null;
    if (c.hp <= 0) { var g = 18 + 9 * w; st.res[0] += g; st.res[1] += g; st.res[2] += 4 + 2 * w; ev(st, ['co', 1, g, 4 + 2 * w]); }
    else ev(st, ['co', 0, 0, 0]);
  }

  /* ---- phases ---- */
  function startVote(st) {
    var L = UPS.map(function (u, i) { return i; }).filter(function (i) {
      var u = UPS[i].id, max = u === 'aimant' || u === 'surch' ? 1 : u === 'murs' ? 3 : 2;
      return st.up[i] < max;
    }), o = [];
    while (o.length < 3) o.push(L.splice(Math.floor(Math.random() * L.length), 1)[0]);
    st.vote = { o: o, v: {}, res: -1, tie: 0 };
    st.ph = 'vote'; st.t = 0; st.evt = 0; st.wk = null;
    ev(st, ['vo']);
  }
  function endVote(st) {
    var V = st.vote, c = [0, 0, 0], m, w;
    for (var id in V.v) if (st.pl[id]) c[V.v[id]]++;
    m = Math.max(c[0], c[1], c[2]); w = [0, 1, 2].filter(function (i) { return c[i] === m; });
    V.tie = w.length > 1 ? (m === 0 ? 2 : 1) : 0;   // 1 : égalité, la girouette choisit entre les premiers · 2 : aucun vote
    V.res = pick(w); st.t = 0;
    var u = V.o[V.res]; st.up[u]++;
    if (UPS[u].id === 'murs') { st.mhp += 10; st.hp = Math.min(st.mhp, st.hp + 20); }
    ev(st, ['vr', u, V.tie]);
  }
  function startPrep(st, first) {
    st.ph = 'prep'; st.t = 0; st.vote = null; st.first = !!first;
    plan(st);
    alive(st).forEach(function (id) { st.pl[id].rdy = false; });
    st.evt = 0;
    // un événement avant les vagues 2, 4, 5, 7 et 8 (jamais deux fois le même)
    if (!first && [2, 4, 5, 7, 8].indexOf(st.next.w) >= 0) {
      var L = [1, 2, 3, 4, 5, 6, 7].filter(function (i) { return st.usedEv.indexOf(i) < 0; });
      st.evt = pick(L); st.usedEv.push(st.evt); ev(st, ['ev', st.evt]);
      if (st.evt === 6) { var n = present(st).length || 1; st.crate = { hp: 9 * n, m: 9 * n, t: 11, who: {} }; }
    }
  }
  function prepLen(st) { return st.first ? 20 : st.evt === 6 ? 13 : 11; }
  function step(st, dt) {
    st.t += dt;
    if (st.ph === 'roles') {
      var ids = present(st);
      if (st.t >= 14 || (st.t > 2 && ids.length && ids.every(function (id) { return st.pl[id].pick; }) && (st.wait = (st.wait || 0) + dt) > 1.2)) { assign(st); alive(st).forEach(function (id) { st.pl[id].last = st.T + 5; }); st.ph = 'show'; st.t = 0; ev(st, ['rl']); }
      return;
    }
    if (st.ph === 'show') { if (st.t >= 3.6) startPrep(st, true); return; }
    if (st.ph === 'fin' || st.ph === 'end') { if (st.ph === 'fin') pendingFin(st, dt); return; }
    st.play += dt;
    if (Math.floor(st.play) !== Math.floor(st.play - dt)) relief(st);
    if (st.ph === 'prep') {
      var P = present(st), len = prepLen(st);
      if (P.length && st.t < len - 1 && st.t > 1.5 && !st.crate && P.every(function (id) { return st.pl[id].rdy; })) st.t = len - 1;
      if (st.t >= len && !st.crate) launch(st);
    } else if (st.ph === 'wave') {
      while (st.q.length && st.q[0].at <= st.t && st.en.length < 56) { var s = st.q.shift(); spawn(st, s.k, s.p, 0); }
      var b = st.en.some(function (e) { return MOBS[e.k].boss; });
      if (!st.q.length && !b && (!st.en.length || st.t > 34)) {
        if (st.wave >= WAVES) { if (!st.en.length) { finish(st, true); return; } }
        else { st.res[0] += 14 + 2 * st.wave; st.res[1] += 14 + 2 * st.wave; startVote(st); }
      }
    } else if (st.ph === 'vote') {
      var V = st.vote;
      if (V.res < 0) { var all = present(st); if (st.t >= 10 || (st.t > 1.5 && all.length && all.every(function (id) { return V.v[id] !== undefined; }))) endVote(st); }
      else if (st.t >= 2.8) startPrep(st, false);
    }
    towers(st, dt); pending(st, dt); mobs(st, dt); if (st.ph === 'fin') return;
    st.en = st.en.filter(function (e) { return e.hp > 0; });
    world(st, dt);
  }
  function pendingFin(st, dt) { if (!st.win) { st.en.forEach(function (e) { e.s = Math.min(st.M.paths[Math.min(e.p, st.M.paths.length - 1)].len, e.s + dt * 1.5); }); } }
  function tick(st, dt) {
    if (st.done) return null;
    st.acc += dt;
    while (st.acc >= STEP - 1e-9) { st.acc -= STEP; st.T += STEP; step(st, STEP); }
    while (st.ev.length && st.T - st.ev[0]._t > 1.1) st.ev.shift();
    if (!alive(st).length || (st.ph === 'fin' && st.t >= 2.6)) { st.done = true; st.ph = 'end'; return result(st); }
    return null;
  }
  function result(st) {
    return { coop: { win: st.win, stars: st.stars, label: st.win ? 'Le bastion tient debout !' : 'Le bastion est tombé à la vague ' + st.wave,
      lines: [['Bastion', Math.round(100 * st.hp / st.mhp) + ' %'], ['Boss vaincus', st.bosses + ' / 3'], ['Monstres repoussés', String(st.kills)], ['Combos', String(st.combos)], ['Coups de main', String(st.helped)]] } };
  }

  /* =============================== gestes des joueurs =============================== */
  function fulfil(st, pid, kind, loc) {
    for (var i = 0; i < st.reqs.length; i++) {
      var r = st.reqs[i];
      if (r.k !== kind || r.pid === pid || (REQS[kind].at && loc !== undefined && r.at >= 0 && r.at !== loc)) continue;
      if (--r.n > 0) return;
      st.reqs.splice(i, 1); st.helped++; st.ult = Math.min(100, st.ult + 4); if (st.pl[pid]) st.pl[pid].st.help++;
      ev(st, ['mc', st.pl[pid] ? st.pl[pid].i : 0, kind]);
      return;
    }
  }
  function aim(st, m, def) {   // point visé envoyé par le téléphone, sinon null
    if (num(m.x) && num(m.z) && hyp(m.x, m.z) < 14) return { x: m.x, z: m.z };
    return def || null;
  }
  function crowd(st, r, noFly) {   // meilleur regroupement (visée automatique)
    var best = null, bv = 0;
    st.en.forEach(function (a) {
      if (under(a) || (noFly && flying(a))) return; var v = 0;
      st.en.forEach(function (b) { if (!under(b) && !(noFly && flying(b)) && hyp(a.x - b.x, a.z - b.z) < r) v += MOBS[b.k].boss ? 4 : 1; });
      v += a.p < 50 ? a.s / st.M.paths[a.p].len : 0;
      if (v > bv) { bv = v; best = a; }
    });
    return best;
  }
  function byId(st, id) { for (var i = 0; i < st.en.length; i++) if (st.en[i].id === id) return st.en[i]; return null; }
  function nearMob(st, x, z, r) { var b = null, bd = r; st.en.forEach(function (e) { if (under(e)) return; var d = hyp(e.x - x, e.z - z) - (MOBS[e.k].boss ? 0.8 : 0); if (d < bd) { bd = d; b = e; } }); return b; }
  function lead(st) { return target(st, 0, 0, 99, { air: 1, gnd: 1 }); }
  var TAP = { ham: 1, fix: 1, har: 1, chan: 1, shot: 1, box: 1 };
  var NEED = { build: 'batir', trap: 'batir', ham: 'batir', sell: 'batir', untrap: 'batir', up: 'inge', fix: 'inge', over: 'inge', shot: 'def', ball: 'def', net: 'def', mark: 'def', har: 'gest', work: 'gest', hire: 'gest', sup: 'gest', mot: 'gest', pow: 'spec', chan: 'spec', mech: 'spec' };
  function input(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || typeof m !== 'object' || typeof m.t !== 'string') return;
    var c, t, e, a, k, i, M = st.M;
    p.last = Math.max(p.last || 0, st.T);
    if (m.t === 'role') {
      if (st.ph !== 'roles' || ROLES.indexOf(m.r) < 0) return;
      if (p.pick === m.r) return;
      var ok = pickable(st, pid, m.r); if (!ok.ok) { err(st, p, 'equipe'); return; }
      if (ok.bump) st.pl[ok.bump].pick = null;
      p.pick = m.r; st.wait = 0; return;
    }
    if (m.t === 'req') {
      if (['prep', 'wave', 'vote'].indexOf(st.ph) < 0 || !int(m.k) || !REQS[m.k] || p.rq > 0) return;
      p.rq = 1.2; k = REQS[m.k]; a = int(m.s) && place(M, m.s) ? m.s : -1;
      st.reqs = st.reqs.filter(function (r) { return !(r.pid === pid && r.k === m.k); });
      if (st.reqs.length >= 5) st.reqs.shift();
      st.reqs.push({ id: ++st.rqn, pid: pid, k: m.k, at: k.at ? a : -1, t: k.role ? 9 : 3, n: k.need || 99 });
      return;
    }
    if (m.t === 'vote') { if (st.ph === 'vote' && st.vote && st.vote.res < 0 && m.w === st.wave && int(m.i) && m.i >= 0 && m.i < 3) st.vote.v[pid] = m.i; return; }
    if (m.t === 'rdy') { if (st.ph === 'prep') p.rdy = true; return; }
    if (m.t === 'ult') {
      if (st.ultOn) st.ultOn.who[pid] = 1;
      else if (st.ult >= 100 && st.ph === 'wave') { st.ultOn = { t: 5, who: {} }; st.ultOn.who[pid] = 1; ev(st, ['uo', p.i]); }
      return;
    }
    if (['prep', 'wave', 'vote'].indexOf(st.ph) < 0) return;
    if (TAP[m.t]) { if (p.tk > 0.001) return; p.tk = 0.11; }
    if (m.t === 'box') { if (st.crate) { st.crate.hp--; st.crate.who[pid] = 1; } return; }
    if (m.t === 'loot') {
      if (!int(m.i)) return; var l0 = null; st.loot.forEach(function (l) { if (l.id === m.i) l0 = l; }); if (!l0) return;
      var R = has(p, 'gest') ? 2.6 : 1.2, g = 0;
      for (i = st.loot.length - 1; i >= 0; i--) { var l = st.loot[i]; if (hyp(l.x - l0.x, l.z - l0.z) <= R) { if (l.k === 0) { st.res[2] += l.v; g += l.v; } else { st.res[0] += l.v; st.res[1] += l.v; } p.st.loot += l.v; st.loot.splice(i, 1); } }
      ev(st, ['lo', p.i, sq(l0.x), sq(l0.z), g]); return;
    }
    if (!NEED[m.t]) return;
    if (!has(p, NEED[m.t])) { err(st, p, 'role'); return; }
    var s = m.s; t = int(s) && s >= 0 && s < st.slots.length ? st.slots[s] : null;
    switch (m.t) {
      /* --- Constructeur --- */
      case 'build':
        if (!int(s) || s < 0 || s >= st.slots.length || !int(m.k) || !TOWERS[m.k]) return;
        if (t) return err(st, p, 'pris');
        c = cost(st, 'build', m.k); a = lack(st.res, c); if (a) return err(st, p, a);
        pay(st, c); st.slots[s] = { k: m.k, lv: 1, sp: 0, hp: 100, ko: false, b: 0.04, cd: 0.3, cd2: 0, jam: 0, tune: 0, over: 0, hot: 0, sup: 0, sn: 0, cold: 0, shots: 0, tg: 0, paid: c.slice(), at: st.T };
        p.st.build++; p.at = s; ev(st, ['bu', s, p.i]); fulfil(st, pid, 4, s); return;
      case 'sell':
        if (!t) return err(st, p, 'vide');
        a = st.T - t.at < 9 ? 1 : 0.7; for (i = 0; i < 3; i++) st.res[i] = Math.min(999, st.res[i] + Math.round(t.paid[i] * a));
        st.slots[s] = null; ev(st, ['se', s]); st.en.forEach(function (q) { if (q.p === 50 + s) { q.p = q.sab; q.sab = -1; } }); return;
      case 'trap':
        i = s - 40; if (!int(s) || i < 0 || i >= st.spots.length || !int(m.k) || !TRAPS[m.k]) return;
        if (st.spots[i]) return err(st, p, 'pris');
        if (m.k === 0) { if (p.stock < 1) return err(st, p, 'stock'); p.stock--; c = [0, 0, 0]; }
        else { c = cost(st, 'trap', m.k); a = lack(st.res, c); if (a) return err(st, p, a); pay(st, c); }
        a = m.k === 0 ? 130 * Math.pow(1.17, Math.max(0, st.wave - 1)) * (1 + 0.8 * U(st, 'clous')) : 100;
        st.spots[i] = { k: m.k, hp: a, m: a, cd: 0, by: pid, id: ++st.lid, paid: c, at: st.T }; p.st.build++; p.at = s; ev(st, ['bu', s, p.i]); fulfil(st, pid, 4, s); return;
      case 'untrap':
        i = s - 40; if (!int(s) || !st.spots[i]) return err(st, p, 'vide');
        k = st.spots[i]; if (k.k === 0) p.stock = Math.min(3, p.stock + (k.hp > k.m * 0.6 ? 1 : 0)); else for (a = 0; a < 3; a++) st.res[a] += Math.round(k.paid[a] * (k.hp / k.m) * (st.T - k.at < 9 ? 1 : 0.6));
        st.spots[i] = null; ev(st, ['se', s]); return;
      case 'ham':
        p.st.ham++;
        if (t && t.b < 1) { t.b = Math.min(1, t.b + 0.085); p.at = s; ev(st, ['hm', s, p.i]); if (t.b >= 1) { t.tune = 60; ev(st, ['ok', s]); } return; }
        i = int(s) ? s - 40 : -1;
        if (i >= 0 && st.spots[i] && st.spots[i].k === 0 && st.spots[i].hp < st.spots[i].m) { st.spots[i].hp = Math.min(st.spots[i].m, st.spots[i].hp + st.spots[i].m * 0.07); p.at = s; ev(st, ['hm', s, p.i]); return; }
        if (p.stock >= 3) return err(st, p, 'max');
        p.pre += 0.085; if (p.pre >= 1) { p.pre = 0; p.stock++; } return;
      /* --- Ingénieur --- */
      case 'up':
        if (!t) return err(st, p, 'vide'); if (t.b < 1) return err(st, p, 'chantier');
        k = m.k === 1 || m.k === 2 ? m.k : 0;
        if (t.lv === 3) { if (!k || k === t.sp) return err(st, p, 'max'); c = cost(st, 'spec', t.k); a = lack(st.res, c); if (a) return err(st, p, a); pay(st, c); t.sp = k; ev(st, ['up', s, 3, p.i]); return; }
        if (t.lv === 2 && !k) return err(st, p, 'spe');
        c = cost(st, 'up', t.k, t.lv); a = lack(st.res, c); if (a) return err(st, p, a);
        pay(st, c); for (i = 0; i < 3; i++) t.paid[i] += c[i];
        t.lv++; if (t.lv === 3) t.sp = k; t.hp = Math.min(100, t.hp + 40); if (t.hp > 35) t.ko = false; p.st.up++; p.at = s; ev(st, ['up', s, t.lv, p.i]); fulfil(st, pid, 3, s); return;
      case 'fix':
        if (s === 99) {
          if (st.hp >= st.mhp) return err(st, p, 'neuf'); if (p.cd.patch > 0) return err(st, p, 'recharge');
          c = patchCost(st.patch || 0); a = lack(st.res, c); if (a) return err(st, p, a);
          pay(st, c); st.patch = (st.patch || 0) + 1; p.cd.patch = 2; st.hp = Math.min(st.mhp, st.hp + 4); p.st.fix++; p.at = 99; ev(st, ['fx', 99, p.i, 4]); fulfil(st, pid, 2, 99); return;
        }
        if (!t) return err(st, p, 'vide'); if (t.b < 1) return err(st, p, 'chantier');
        p.at = s; p.st.fix++;
        if (t.jam > 0) { t.jam = Math.max(0, t.jam - 3.4); ev(st, ['fx', s, p.i, 1]); if (t.jam <= 0) ev(st, ['un', s]); fulfil(st, pid, 2, s); return; }
        if (t.hp < 100) { t.hp = Math.min(100, t.hp + 9 * (1 + 0.3 * U(st, 'casques'))); if (t.ko && t.hp >= 35) { t.ko = false; ev(st, ['un', s]); } ev(st, ['fx', s, p.i, 2]); fulfil(st, pid, 2, s); return; }
        if (t.tune >= 98) return;
        t.tune = Math.min(100, t.tune + 17); ev(st, ['fx', s, p.i, 3]); fulfil(st, pid, 2, s); return;
      case 'over':
        if (!t) return err(st, p, 'vide'); if (t.b < 1) return err(st, p, 'chantier'); if (p.cd.over > 0) return err(st, p, 'recharge');
        p.cd.over = 11; t.over = 6 + 3 * U(st, 'surch'); t.hot = 0; p.at = s; p.st.pow++; ev(st, ['ov', s, p.i]); return;
      /* --- Défenseur --- */
      case 'shot':
        if (p.am < 1) return err(st, p, 'munitions');
        a = aim(st, m); e = a ? nearMob(st, a.x, a.z, 1.5) : lead(st);
        if (!e) { if (!a) return err(st, p, 'cible'); p.am--; ev(st, ['d', p.i, sq(a.x), sq(a.z), 0]); return; }
        p.am--; p.st.shot++; p.at = 99;
        k = 15 * psc(st) * (a ? 1.35 : 1) * (1 + 0.45 * U(st, 'muscles')) * (st.evt === 3 ? 1.6 : 1);
        ev(st, ['d', p.i, sq(e.x), sq(e.z), e.id]); touch(st, e, k, { src: 'def', pid: pid, pierce: 0 }); fulfil(st, pid, 5); return;
      case 'ball':
        if (p.cd.ball > 0) return err(st, p, 'recharge');
        a = aim(st, m, crowd(st, 1.8, true)); if (!a) return err(st, p, 'cible');
        p.cd.ball = 8; p.st.shot++; ev(st, ['bo', p.i, sq(a.x), sq(a.z)]);
        st.pend.push({ t: 0.55, x: a.x, z: a.z, r: 1.9, d: 62 * psc(st) * (1 + 0.45 * U(st, 'muscles')), o: { src: 'def', pid: pid, heavy: 1, zone: 1, pierce: 1 } }); fulfil(st, pid, 5); return;
      case 'net':
        if (p.cd.net > 0) return err(st, p, 'recharge');
        a = aim(st, m); e = a ? nearMob(st, a.x, a.z, 1.8) : null;
        if (!a) { var bv = -1; st.en.forEach(function (q) { if (under(q) || q.p >= 50) return; var v = q.s / M.paths[q.p].len + (q.k === 13 ? 3 : MOBS[q.k].fly ? 1 : q.k === 10 ? 1.2 : 0); if (v > bv) { bv = v; e = q; } }); }
        if (!e) return err(st, p, 'cible');
        p.cd.net = 9; k = e.x; i = e.z; ev(st, ['nt', p.i, sq(k), sq(i)]);
        area(st, k, i, 1.5, 0, {}, function (q) { q.net = MOBS[q.k].boss ? 4 : 3.6; if (!MOBS[q.k].boss) q.stun = Math.max(q.stun, 3.2); }); return;
      case 'mark':
        if (p.cd.mark > 0) return err(st, p, 'recharge');
        a = aim(st, m); e = a ? nearMob(st, a.x, a.z, 1.8) : null;
        if (!a) st.en.forEach(function (q) { if (!under(q) && (!e || q.hp > e.hp)) e = q; });
        if (!e) return err(st, p, 'cible');
        p.cd.mark = 7; e.mark = 6; ev(st, ['mk', p.i, e.id]); return;
      /* --- Gestionnaire --- */
      case 'har':
        i = int(s) ? s - 60 : -1;
        if (i < 0 || i >= st.nodes.length) { i = -1; for (k = 0; k < st.nodes.length; k++) if (M.nodes[k].k === (m.k === 1 ? 1 : 0) && (i < 0 || st.nodes[k] > st.nodes[i])) i = k; }
        if (st.nodes[i] < 1) return err(st, p, 'filon');
        a = (st.nodes[i] >= 5.5 ? 5 : 3) * (st.evt === 5 ? 2 : 1) * (1 + 0.35 * U(st, M.nodes[i].k ? 'carriere' : 'scierie')) * NRES[nP(st)];
        st.nodes[i]--; a = Math.round(a); st.res[M.nodes[i].k] += a; p.st.harv += a; p.at = 60 + i; ev(st, ['ha', i, a, p.i]); fulfil(st, pid, M.nodes[i].k); return;
      case 'work':
        if (m.d !== 1 && m.d !== -1) return;
        if (m.d === 1 && st.work[1] > 0) { st.work[1]--; st.work[0]++; } else if (m.d === -1 && st.work[0] > 0) { st.work[0]--; st.work[1]++; } return;
      case 'hire':
        if (st.work[0] + st.work[1] >= 10) return err(st, p, 'lutins');
        c = hireCost(st, st.hires); a = lack(st.res, c); if (a) return err(st, p, a);
        pay(st, c); st.hires++; st.work[st.work[0] <= st.work[1] ? 0 : 1]++; ev(st, ['hi', p.i]); return;
      case 'sup':
        if (!t) return err(st, p, 'vide'); if (t.b < 1) return err(st, p, 'chantier'); if (p.cd.sup > 0) return err(st, p, 'recharge');
        c = [6, 6, 0]; a = lack(st.res, c); if (a) return err(st, p, a);
        pay(st, c); p.cd.sup = 4; t.sup = 10; p.at = s; p.st.pow++; ev(st, ['su', s, p.i]); return;
      case 'mot':
        if (p.cd.mot > 0) return err(st, p, 'recharge'); p.cd.mot = 20; st.mot = 8; ev(st, ['mo', p.i]); return;
      /* --- Spécialiste --- */
      case 'chan':
        POWERS.forEach(function (q, z) { if (p.cd['p' + z] > 0) p.cd['p' + z] = Math.max(0, p.cd['p' + z] - 0.42); }); st.mech = Math.max(0, st.mech - 0.35); p.st.pow += 0.1; return;
      case 'pow':
        if (!int(m.k) || !POWERS[m.k]) return; if (p.cd['p' + m.k] > 0) return err(st, p, 'recharge');
        a = aim(st, m);
        if (!a) {
          if (m.k === 3) { var bad = -1, bb = 0; st.slots.forEach(function (q, z) { if (!q || q.b < 1) return; var v = 0; st.slots.forEach(function (r, y) { if (r && r.b >= 1 && hyp(M.slots[z].x - M.slots[y].x, M.slots[z].z - M.slots[y].z) < 3.3) v += (100 - r.hp) / 40 + (r.jam > 0 ? 2 : 0) + (r.cold > 0 ? 1 : 0) + 0.1; }); if (v > bb) { bb = v; bad = z; } }); a = bad >= 0 ? M.slots[bad] : null; }
          else a = crowd(st, POWERS[m.k].r);
        }
        if (!a) return err(st, p, m.k === 3 ? 'vide' : 'cible');
        power(st, pid, p, m.k, a.x, a.z); return;
      case 'mech':
        if (st.mech > 0) return err(st, p, 'recharge');
        mechanism(st, pid); p.st.pow++; return;
    }
  }
  function power(st, pid, p, k, x, z) {
    var P = POWERS[k], q = psc(st);
    p.cd['p' + k] = P.cd * Math.pow(0.78, U(st, 'rune')); p.st.pow++;
    ev(st, ['pw', k, sq(x), sq(z), p.i]);
    if (k === 0) st.zones.push({ k: 0, x: x, z: z, r: P.r, t: 4.2, c: 0.35, by: pid });
    else if (k === 1) area(st, x, z, P.r, 12 * q, { src: 'pow', pid: pid, zone: 1 }, function (e) { e.frz = Math.max(e.frz, (MOBS[e.k].boss ? 1.2 : 3) * glue(st)); e.wet = Math.max(e.wet, 5); });
    else if (k === 2) st.zones.push({ k: 2, x: x, z: z, r: P.r, t: 1.3, c: 0.15, by: pid });
    else {
      st.slots.forEach(function (t, i) { if (t && t.b >= 1 && hyp(st.M.slots[i].x - x, st.M.slots[i].z - z) < P.r) { t.hp = Math.min(100, t.hp + 45); t.jam = 0; t.cold = 0; t.sn = 0; t.hot = 0; t.tune = Math.max(t.tune, 80); if (t.hp >= 35) t.ko = false; fulfil(st, pid, 2, i); } });
      st.spots.forEach(function (b, i) { if (b && hyp(st.M.spots[i].x - x, st.M.spots[i].z - z) < P.r) b.hp = Math.min(b.m, b.hp + b.m * 0.5); });
      st.zones.push({ k: 3, x: x, z: z, r: P.r, t: 1.2, c: 9, by: pid });
    }
    fulfil(st, pid, 6);
  }
  function mechanism(st, pid) {
    var M = st.M, q = psc(st), o = { src: 'pow', pid: pid, zone: 1, pierce: 1 };
    st.mech = MECHS[M.id].cd * Math.pow(0.88, U(st, 'rune'));
    ev(st, ['mh']);
    if (M.id === 'clairiere') st.mechT = 6;
    else if (M.id === 'pont') {
      st.mechT = 5.5;
      st.en.slice().forEach(function (e) { if (!flying(e) && e.p === 0 && e.s > M.br[0] && e.s < M.br[1]) { var b = MOBS[e.k].boss; e.ug = 0; touch(st, e, b ? 60 * q : e.mhp * 0.45, o); if (e.hp > 0) { e.s = M.br[0] - 0.6; e.wet = 8; e.stun = b ? 0.8 : 1.4; mobPos(M, e.k, e.p, e.s, e.id, e); } } });
    } else if (M.id === 'ile') { st.mechT = 1.6; st.en.forEach(function (e) { if (!flying(e) && e.p < 50) { back(e, 6.5); e.wet = 7; e.stun = Math.max(e.stun, 0.5); } }); }
    else { st.mechT = 1.6; st.en.slice().forEach(function (e) { if (!flying(e)) { var b = MOBS[e.k].boss; e.ug = 0; touch(st, e, 26 * q, o); if (e.hp > 0) e.stun = Math.max(e.stun, b ? 1 : 3); } }); }
  }

  /* =============================== snapshot =============================== */
  var CDS = ['patch', 'over', 'ball', 'net', 'mark', 'sup', 'mot', 'p0', 'p1', 'p2', 'p3'];
  function mobFlags(e) {
    var m = MOBS[e.k];
    return (e.sf > 0 || e.tar > 0 ? 1 : 0) | (e.frz > 0 ? 2 : 0) | (e.stun > 0 ? 4 : 0) | (e.bt > 0 ? 8 : 0) | (e.mark > 0 ? 16 : 0) | (e.wet > 0 ? 32 : 0) | (e.pt > 0 ? 64 : 0) | (under(e) ? 128 : 0) | (e.net > 0 ? 256 : 0) | (m.boss && e.act === 1 ? 512 : 0) | (e.eat ? 1024 : 0) | (e.pha === 1 ? 2048 : e.pha === 2 ? 4096 : 0);
  }
  function snapshot(st, pid) {
    var me = st.pl[pid], s = { T: Math.round(st.T * 100) / 100, ph: st.ph, m: st.map, d: st.D.i, w: st.wave, hp: Math.ceil(st.hp), mh: st.mhp, up: st.up, evt: st.evt, i: st.ids };
    var left = st.ph === 'roles' ? 14 - st.t : st.ph === 'prep' ? prepLen(st) - st.t : st.ph === 'vote' ? (st.vote.res < 0 ? 10 : 2.8) - st.t : 0;
    s.lf = Math.max(0, Math.ceil(left));
    s.P = st.ids.map(function (id) { var p = st.pl[id]; return p ? [(p.r.length ? p.r : p.pick ? [p.pick] : []).reduce(function (a, r) { return a | (1 << ROLES.indexOf(r)); }, 0), p.at, p.off ? 1 : 0, p.rdy ? 1 : 0] : 0; });
    if (st.ph === 'roles') return s;
    s.R = [Math.floor(st.res[0]), Math.floor(st.res[1]), Math.floor(st.res[2])];
    var inc = income(st); s.I = [Math.round(inc[0] * 10), Math.round(inc[1] * 10), st.work[0], st.work[1], st.hires, st.mot > 0 ? 1 : 0, st.patch || 0];
    s.S = []; st.slots.forEach(function (t, i) {
      if (!t) return;
      var f = (t.jam > 0 ? 1 : 0) | (t.ko ? 2 : 0) | (t.over > 0 ? 4 : 0) | (t.hot > 0 ? 8 : 0) | (t.sup > 0 ? 16 : 0) | (t.sn > 0 ? 32 : 0) | (t.cold > 0 ? 64 : 0) | (flooded(st, i) ? 128 : 0) | (st.T - t.at < 9 ? 256 : 0);
      s.S.push([i, t.k, t.lv, t.sp, Math.ceil(t.hp), f, Math.round(t.tune / 5) * 5, Math.floor(t.b * 20) * 5, t.shots % 100, t.tg]);
    });
    s.B = []; st.spots.forEach(function (b, i) { if (b) s.B.push([i, b.k, Math.ceil(20 * b.hp / b.m) * 5, b.cd > 0 ? 1 : 0]); });
    s.N = st.nodes.map(function (n) { return Math.floor(n); });
    s.E = st.en.map(function (e) { return [e.id, e.k, e.p, sq(e.s), Math.max(1, Math.ceil(100 * e.hp / e.mhp)), mobFlags(e)]; });
    s.L = st.loot.map(function (l) { return [l.id, sq(l.x), sq(l.z), l.v, l.k]; });
    if (st.zones.length) s.Z = st.zones.map(function (z) { return [z.k, sq(z.x), sq(z.z), sq(z.r)]; });
    s.U = [Math.floor(st.ult)]; if (st.ultOn) s.U.push(Math.ceil(st.ultOn.t), Object.keys(st.ultOn.who).filter(function (id) { return st.pl[id]; }).map(function (id) { return st.pl[id].i; }));
    s.X = [Math.ceil(st.mech), st.mechT > 0 ? 1 : 0, st.pas, Math.ceil(st.pasT)];
    if (st.next && st.ph === 'prep') s.nx = [st.next.L, st.next.boss, st.next.side];
    if (st.wk && st.ph === 'wave') s.q = st.q.length;
    if (st.vote) s.V = [st.vote.o, Object.keys(st.vote.v).filter(function (id) { return st.pl[id]; }).map(function (id) { return [st.pl[id].i, st.vote.v[id]]; }), st.vote.res, st.vote.tie];
    if (st.reqs.length) s.Q = st.reqs.map(function (r) { return [r.id, st.pl[r.pid] ? st.pl[r.pid].i : 0, r.k, r.at]; });
    if (st.crate) s.C = [Math.max(0, st.crate.hp), st.crate.m, Math.ceil(st.crate.t), Object.keys(st.crate.who).length];
    s.ev = st.ev;
    if (st.ph === 'fin' || st.ph === 'end') {
      s.F = [st.win ? 1 : 0, st.stars, st.bosses, st.kills, st.combos, st.helped, Math.round(st.play), st.leaks];
      s.A = st.ids.map(function (id) { return st.pl[id] ? medal(st, id) : 0; });
    }
    if (me) {
      s.r = me.r; s.c = CDS.map(function (k) { return Math.round((me.cd[k] || 0) * 10); }); s.am = Math.floor(me.am); s.bk = [me.stock, Math.round(me.pre * 100)];
      if (me.er) s.er = me.er;
    } else s.r = [];
    return s;
  }
  // un titre par personne, tiré de ce qu'elle a fait de plus remarquable (pas de classement entre coéquipiers)
  var MEDALS = [['ham', 90, 'Marteau infatigable', 'coups de marteau'], ['build', 9, 'Bâtisseur en chef', 'constructions'], ['up', 8, 'Génie des boulons', 'améliorations'], ['fix', 80, 'Clé magique', 'tours de clé'], ['shot', 130, 'Fine gâchette', 'tirs'],
    ['kill', 45, 'Terreur des Grignous', 'monstres'], ['harv', 420, 'Main verte', 'ressources récoltées'], ['loot', 90, 'Pie brillante', 'éclats ramassés'], ['pow', 28, 'Grand sorcier', 'pouvoirs'], ['combo', 14, 'Roi du combo', 'combos'], ['help', 5, 'Cœur d’équipe', 'demandes exaucées']];
  function medal(st, pid) {
    var s = st.pl[pid].st, b = 0, bv = -1;
    MEDALS.forEach(function (m, i) { var v = s[m[0]] / m[1]; if (v > bv) { bv = v; b = i; } });
    return [b, Math.round(s[MEDALS[b][0]])];
  }

  /* =============================== conseils et robots =============================== */
  var tmp = {};
  function cdOf(s, k) { return s.c ? s.c[CDS.indexOf(k)] : 99; }
  function mobXZ(M, e) { return mobPos(M, e[1], e[2], e[3] / 10, e[0], {}); }
  function towerAt(s, i) { for (var k = 0; k < s.S.length; k++) if (s.S[k][0] === i) return s.S[k]; return null; }
  function spotAt(s, i) { for (var k = 0; k < s.B.length; k++) if (s.B[k][0] === i) return s.B[k]; return null; }
  // Geste le plus utile pour un rôle : {t, s?, k?, why} ; why = clé du conseil affiché
  function suggest(s, role) {
    var M = map(s.m), i, b, t, c, best = null, bv = -1;
    if (role === 'inge') {
      for (i = 0; i < s.S.length; i++) { t = s.S[i]; if (t[7] < 100) continue; b = (t[5] & 1 ? 3 : 0) + (t[5] & 2 ? 3.5 : 0) + (100 - t[4]) / 50 + (t[4] < 60 ? 0.6 : 0); if (b > bv) { bv = b; best = t; } }
      if (best && bv > 0.8) return { t: 'fix', s: best[0], why: best[5] & 1 ? 'coince' : best[5] & 2 ? 'panne' : 'abime' };
      bv = -1; best = null;
      for (i = 0; i < s.S.length; i++) { t = s.S[i]; if (t[7] < 100 || t[2] > 2) continue; c = cost(s, 'up', t[1], t[2]); if (lack(s.R, c)) continue; b = M.slots[t[0]].c / t[2]; if (b > bv) { bv = b; best = t; } }
      if (best) return { t: 'up', s: best[0], k: best[2] === 2 ? 1 + (best[0] % 2) : 0, why: 'mieux' };
      bv = 200; for (i = 0; i < s.S.length; i++) { t = s.S[i]; if (t[7] >= 100 && t[1] !== 6 && t[6] < bv) { bv = t[6]; best = t; } }
      return best ? { t: 'fix', s: best[0], why: 'regle' } : { t: '', why: 'attends' };
    }
    if (role === 'batir') {
      for (i = 0; i < s.S.length; i++) if (s.S[i][7] < 100) return { t: 'ham', s: s.S[i][0], why: 'chantier' };
      for (i = 0; i < M.slots.length; i++) if (!towerAt(s, i)) return { t: 'build', s: i, why: 'construis' };
      for (i = 0; i < M.spots.length; i++) if (!spotAt(s, i)) return { t: 'trap', s: 40 + i, why: 'piege' };
      return { t: 'ham', why: 'marteau' };
    }
    if (role === 'gest') {
      if (s.L.length) return { t: 'loot', i: s.L[0][0], why: 'eclats' };
      if (s.I[2] + s.I[3] < 10 && !lack(s.R, hireCost(s, s.I[4]))) return { t: 'hire', why: 'lutin' };
      return { t: 'har', k: s.R[0] <= s.R[1] ? 0 : 1, why: s.R[0] <= s.R[1] ? 'coupe' : 'creuse' };
    }
    if (role === 'def') { return s.E.length ? { t: 'shot', why: 'tire' } : { t: '', why: 'calme' }; }
    return s.E.length > 3 ? { t: 'pow', why: 'zone' } : { t: 'chan', why: 'canalise' };
  }
  var LV = { facile: { a: 0.047, q: 0.5 }, normal: { a: 0.066, q: 0.75 }, fort: { a: 0.115, q: 1 } };
  function bot(s, pid, level) {
    var L = LV[level] || LV.normal, i, r = Math.random;
    if (s.ph === 'roles') { i = s.i.indexOf(pid); if (r() < 0.03 && s.P[i] && !s.P[i][0]) return { t: 'role', r: pick(ROLES) }; return null; }
    if (s.ph === 'vote' && s.V[2] < 0) { i = s.i.indexOf(pid); if (!s.V[1].some(function (v) { return v[0] === i; }) && r() < 0.035) return { t: 'vote', w: s.w, i: botVote(s, L.q) }; }
    if (s.ph === 'prep' && r() < 0.006 + (s.lf < 8 ? 0.02 : 0)) return { t: 'rdy' };
    if (!s.r || !s.r.length || ['prep', 'vote', 'wave'].indexOf(s.ph) < 0) return null;
    if (s.C && r() < L.a * 2.4) return { t: 'box' };
    i = s.i.indexOf(pid);
    if (s.U[0] >= 100 && s.U.length < 2 && s.E.length > 9 && r() < L.a) return { t: 'ult' };
    if (s.U.length > 1 && s.U[2].indexOf(i) < 0 && r() < L.a * 1.4) return { t: 'ult' };
    if (r() > L.a) return null;
    var order = s.r.slice(); if (order.length > 1) order.sort(function () { return r() - 0.5; });
    for (var k = 0; k < order.length; k++) { var m = BOT[order[k]](s, L, i); if (m) return m; }
    return null;
  }
  function botVote(s, q) {
    if (Math.random() > q) return Math.floor(Math.random() * 3);
    var W = { pointes: 9, ressorts: 9, vue: 8, soldes: s.w < 6 ? 8 : 4, murs: s.hp < s.mh * 0.75 ? 10 : 4, scierie: s.w < 5 ? 7 : 3, carriere: s.w < 5 ? 7 : 3, casques: 3, petards: 7, colle: 6, muscles: 7, aimant: 6, rune: 7, clous: 4, surch: 4, poules: 7 }, b = 0, bv = -1;
    s.V[0].forEach(function (u, i) { var v = W[UPS[u].id] + Math.random() * 2; if (v > bv) { bv = v; b = i; } });
    return b;
  }
  function wants(s, k) { return s.Q ? s.Q.filter(function (q) { return q[2] === k; })[0] : null; }
  // regroupement de monstres : [x, z, valeur, avancement]
  function cluster(s, M, r, q, ground) {
    var P = [], b = null, bv = 0;
    s.E.forEach(function (e) { if (e[5] & 128 || (ground && (MOBS[e[1]].fly || MOBS[e[1]].air))) return; var o = mobXZ(M, e); P.push([o.x, o.z, MOBS[e[1]].boss ? 3.5 : 1, e[2] >= 50 ? 0.5 : e[3] / 10 / M.paths[e[2]].len]); });
    if (!P.length) return null;
    if (Math.random() > q) { b = pick(P); return [b[0], b[1], 1, b[3]]; }
    P.forEach(function (a) { var v = 0; P.forEach(function (c) { if (hyp(a[0] - c[0], a[1] - c[1]) < r) v += c[2]; }); if (v + a[3] > bv) { bv = v + a[3]; b = [a[0], a[1], v, a[3]]; } });
    return b;
  }
  var WANT = [0, 1, 0, 2, 5, 3, 1, 4, 6, 5, 3, 0, 5];   // composition visée par les robots
  var BOT = {
    batir: function (s, L, me) {
      var M = map(s.m), i, t, r = Math.random(), smart = r < L.q;
      for (i = 0; i < s.S.length; i++) if (s.S[i][7] < 100 && Math.random() < 0.8) return { t: 'ham', s: s.S[i][0] };
      var rq = wants(s, 4), n = s.S.length, free = [];
      for (i = 0; i < M.slots.length; i++) if (!towerAt(s, i)) free.push(i);
      var reserve = n >= 7 && smart && Math.random() < 0.5;
      if (free.length && !reserve) {
        var k = smart ? WANT[n % WANT.length] : Math.floor(Math.random() * 7), slot = smart ? free[0] : pick(free);
        if (rq && free.indexOf(rq[3]) >= 0) slot = rq[3];
        if (lack(s.R, cost(s, 'build', k)) && (n < 3 || !smart)) k = 0;
        if (!lack(s.R, cost(s, 'build', k))) return { t: 'build', s: slot, k: k };
        if (n > 2 && Math.random() < 0.01) return { t: 'req', k: s.R[0] < s.R[1] ? 0 : 1 };
      }
      var sp = []; for (i = 0; i < M.spots.length; i++) if (!spotAt(s, i)) sp.push(i);
      if (sp.length && s.ph === 'wave' && s.bk[0] > 0 && Math.random() < 0.3) { t = smart ? sp[0] : pick(sp); return { t: 'trap', s: 40 + t, k: 0 }; }
      if (sp.length && n >= 4 && s.R[0] > 60 && s.R[1] > 60 && Math.random() < 0.25) return { t: 'trap', s: 40 + pick(sp), k: 1 + Math.floor(Math.random() * 4) };
      for (i = 0; i < s.B.length; i++) if (s.B[i][1] === 0 && s.B[i][2] < 80) return { t: 'ham', s: 40 + s.B[i][0] };
      if (s.bk[0] < 3) return { t: 'ham' };
      void me; return null;
    },
    inge: function (s, L) {
      var M = map(s.m), i, t, b = null, bv = 0, smart = Math.random() < L.q, rq = wants(s, 2);
      if (rq && towerAt(s, rq[3]) && Math.random() < 0.6) return { t: 'fix', s: rq[3] };
      if (cdOf(s, 'over') === 0 && s.E.length > 3) {
        var P = s.E.map(function (e) { return mobXZ(M, e); });
        s.S.forEach(function (t) { if (t[7] < 100 || t[5] & 3 || t[1] === 6) return; var v = 0, S = M.slots[t[0]], R = TOWERS[t[1]].r; P.forEach(function (o) { if (hyp(o.x - S.x, o.z - S.z) < R) v++; }); v *= t[2]; if (v > bv) { bv = v; b = t; } });
        if (b && (bv > 3 || !smart)) return { t: 'over', s: smart ? b[0] : pick(s.S)[0] };
      }
      if (smart) { t = suggest(s, 'inge'); rq = wants(s, 3); if (t.t === 'up' && rq) { var q = towerAt(s, rq[3]); if (q && q[2] < 3 && q[7] >= 100 && !lack(s.R, cost(s, 'up', q[1], q[2]))) t = { t: 'up', s: q[0], k: q[2] === 2 ? 1 : 0 }; }
        if (t.t === 'up' && s.S.length < 6 && Math.random() < 0.75) t = { t: 'fix', s: pick(s.S)[0] };
        if (t.t === 'up' && t.k === 0 && towerAt(s, t.s)[2] === 2) t.k = 1;
        if (s.hp < s.mh * 0.93 && s.R[1] > patchCost(s.I[6])[1] + 45 && cdOf(s, 'patch') === 0 && Math.random() < 0.25) return { t: 'fix', s: 99 };
        if (t.t) return { t: t.t, s: t.s, k: t.k }; return null; }
      if (!s.S.length) return null;
      t = pick(s.S); i = Math.random();
      return i < 0.75 ? { t: 'fix', s: t[0] } : { t: 'up', s: t[0], k: 1 + Math.floor(Math.random() * 2) };
    },
    def: function (s, L) {
      if (!s.E.length) return null;
      var M = map(s.m), c, e, b = null, bv = -1, q = L.q;
      if (cdOf(s, 'ball') === 0) { c = cluster(s, M, 1.8, q, true); if (c && (c[2] >= 3 || Math.random() < 0.1)) return { t: 'ball', x: c[0], z: c[1] }; }
      if (cdOf(s, 'mark') === 0) { s.E.forEach(function (x) { var v = MOBS[x[1]].hp * x[4]; if (!(x[5] & 128) && v > bv) { bv = v; b = x; } }); if (b && MOBS[b[1]].hp > 80) { c = mobXZ(M, b); return { t: 'mark', x: c.x, z: c.z }; } }
      if (cdOf(s, 'net') === 0) { b = null; s.E.forEach(function (x) { if (x[1] === 13 || (x[2] < 50 && MOBS[x[1]].v > 1.7 && x[3] / 10 / M.paths[x[2]].len > 0.55) || (MOBS[x[1]].fly && x[3] / 10 / M.paths[x[2]].len > 0.5)) b = x; }); if (b && Math.random() < 0.6) { c = mobXZ(M, b); return { t: 'net', x: c.x, z: c.z }; } }
      if (s.am < 1) return null;
      bv = -1; b = null;
      s.E.forEach(function (x) { if (x[5] & 128) return; var v = x[2] >= 50 ? 1.4 : x[3] / 10 / M.paths[x[2]].len; if (x[1] === 12 && x[5] & 512) v += 1; if (x[1] === 6) v += 0.3; if (v > bv) { bv = v; b = x; } });
      if (Math.random() > q) return { t: 'shot' };
      if (!b) return null; e = mobXZ(M, b);
      return { t: 'shot', x: Math.round((e.x + rnd(-1, 1) * (1.1 - q)) * 10) / 10, z: Math.round((e.z + rnd(-1, 1) * (1.1 - q)) * 10) / 10 };
    },
    gest: function (s, L) {
      var smart = Math.random() < L.q, k, w = s.I;
      if (s.L.length && Math.random() < 0.55) return { t: 'loot', i: pick(s.L)[0] };
      if (cdOf(s, 'mot') === 0 && Math.random() < 0.5) return { t: 'mot' };
      if (smart && w[2] + w[3] < 10 && s.w < 7 && s.S.length >= 2 + w[4] && !lack(s.R, hireCost(s, w[4]))) return { t: 'hire' };
      if (cdOf(s, 'sup') === 0 && s.E.length > 4 && s.S.length && s.R[0] > 50 && s.R[1] > 50 && Math.random() < 0.4) return { t: 'sup', s: pick(s.S)[0] };
      if (smart && s.R[0] > s.R[1] * 2 + 40 && w[2] > 1) return { t: 'work', d: -1 };
      if (smart && s.R[1] > s.R[0] * 2 + 40 && w[3] > 1) return { t: 'work', d: 1 };
      k = wants(s, 0) ? 0 : wants(s, 1) ? 1 : s.R[0] <= s.R[1] + 10 ? 0 : 1; if (!smart) k = Math.random() < 0.5 ? 0 : 1;
      var M = map(s.m), ok = [0, 0]; s.N.forEach(function (n, i) { ok[M.nodes[i].k] = Math.max(ok[M.nodes[i].k], n); });
      if (ok[k] < 1) k = 1 - k; if (ok[k] < 1) return null;
      return { t: 'har', k: k };
    },
    spec: function (s, L) {
      var M = map(s.m), c, i, need = L.q > 0.9 ? 3 : L.q > 0.6 ? 3 : 2, bad = 0;
      s.S.forEach(function (t) { if (t[5] & 3 || t[4] < 55) bad++; });
      if (cdOf(s, 'p3') === 0 && (bad >= 2 || (bad && Math.random() < 0.15))) return { t: 'pow', k: 3 };
      if (s.E.length) {
        var gr = s.E.filter(function (e) { return !MOBS[e[1]].fly; }).length;
        if (s.X[0] === 0 && gr >= 5 && (M.id !== 'pont' || s.E.some(function (e) { return e[2] === 0 && e[3] / 10 > M.br[0] && e[3] / 10 < M.br[1]; }) || L.q < 0.5)) return { t: 'mech' };
        for (i = 0; i < 3; i++) { if (cdOf(s, 'p' + i)) continue; c = cluster(s, M, POWERS[i].r, L.q, false); if (!c) continue; if (c[2] >= need || (c[3] > 0.8 && Math.random() < 0.5)) { if (i === 2 && c[3] < 0.45 && L.q > 0.6) continue; return { t: 'pow', k: i, x: Math.round(c[0] * 10) / 10, z: Math.round(c[1] * 10) / 10 }; } }
      }
      return { t: 'chan' };
    }
  };

  global.BastionCore = {
    init: init, input: input, tick: tick, leave: leave, conn: conn, snapshot: snapshot, bot: bot, suggest: suggest, map: map, place: place, mobPos: mobPos, along: along,
    cost: cost, hireCost: hireCost, patchCost: patchCost, lack: lack, pickable: pickable, income: income,
    ROLES: ROLES, ROLE: ROLE, TOWERS: TOWERS, TRAPS: TRAPS, MOBS: MOBS, MK: MK, POWERS: POWERS, UPS: UPS, EVENTS: EVENTS, REQS: REQS, ERR: ERR, MECHS: MECHS, MAP_IDS: MAP_IDS, MAPS: MAPDEF, DIFFS: DIFFS, DIFF_IDS: DIFF_IDS, MEDALS: MEDALS, CDS: CDS, WAVES: WAVES, LVR: LVR,
    _t: { TUNE: TUNE, spawn: spawn, touch: touch, bite: bite, launch: launch, startVote: startVote, startPrep: startPrep, endVote: endVote, finish: finish, assign: assign, step: step, NCNT: NCNT, NHP: NHP, psc: psc, hpScale: hpScale, income: income, area: area }
  };
})(typeof window !== 'undefined' ? window : globalThis);
