/* Grand Thune City — MODULE 7 « Ville vivante » (sans DOM).
 * Suite de la campagne (actes IV et V, choix d'un camp, deux fins), nouveaux types d'étapes de mission,
 * rencontres de rue spontanées, nouveaux métiers avec médailles, radars, succès et progression.
 * Complète BetonEmpire (m6) : missions ajoutées à STORY, étapes à ETAPES, métiers à METIERS.
 * État sauvegardé : st.vie = { rng, rencT, n: compteurs, succes: {id: jour}, radars: {i: km/h}, vus: {rencontre: n} }.
 * État volatil : st.rt.renc = rencontre en cours. Coop : tout est simulé par l'hôte et partagé.
 */
var BetonVie = (function () {
  'use strict';
  var Core = BetonCore, V = BetonVille, E = BetonEco, A = BetonAction, X = BetonEmpire, O = X.outils, T = 32;
  /** @param {Partie} st */
  function R(st) { return Core.rnd(st.vie); } // hasard propre au module
  /** @param {Partie} st */
  function emit(st, k, d) { Core.emit(st, k, d); }
  /** @param {Partie} st */
  function au(st, L) { return L[Math.floor(R(st) * L.length)]; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function arr(v) { return Math.round(v); }

  /* ================= personnages ================= */
  var NOUVEAUX = {
    ondine: { n: 'Capitaine Ondine', col: '#2EC4B6', skin: '#C68642', hat: 'marin' },
    pelagie: { n: 'Pélagie Plume', col: '#B388FF', skin: '#FFDBAC', hat: 'beret' },
    parpaing: { n: 'Octavie Parpaing', col: '#E07B2A', skin: '#F1C27D', hat: 'casque' }
  };
  for (var nk in NOUVEAUX) X.CAST[nk] = NOUVEAUX[nk];

  /* ================= actes IV et V ================= */
  X.ACTS.push('Acte IV · Marée de béton', 'Acte V · La lagune ou le parking');
  /** @type {Mission[]} */
  var SUITE = [
    { id: 'a4m1', act: 3, n: 'La Dame au casque doré', who: 'mama', at: { place: 'garageport' }, lvl: 14, req: ['a3h'], reward: 9000, xp: 2200,
      intro: [['mama', 'Pendant que le Baron pleure dans ses coussins, une certaine Octavie Parpaing rachète les quais. Tous les quais.'], ['toi', 'Elle aime les bateaux ?'], ['mama', 'Elle aime les parkings. Suis sa berline, de loin. Trop près, elle te voit. Trop loin, c’est moi qui te vois.']],
      outro: [['mama', 'Une usine à biscuits transformée en usine à béton… On ne plaisante pas avec les biscuits.'], ['mama', 'Il nous faut des preuves. Je connais une journaliste. Elle écrit plus vite qu’elle ne respire.']],
      steps: [{ k: 'filature', car: 'luxe', at: { pk: 'en2' }, col: '#E07B2A', par: [[5, 7], [4, 7], [4, 4], [6, 4], [6, 2]], to: { pk: 'us1' }, label: 'Suis la berline d’Octavie Parpaing sans te faire voir' },
        { k: 'goto', to: { place: 'en1' }, r: 70, label: 'Raconte tout à l’équipe à l’Entrepôt 14' }] },
    { id: 'a4m2', act: 3, n: 'À la une', who: 'pelagie', at: { place: 'superette' }, lvl: 14, req: ['a4m1'], reward: 9500, xp: 2300,
      intro: [['pelagie', 'Pélagie Plume, La Gazette des Marées. Tirage : 212 exemplaires, dont 40 lus.'], ['pelagie', 'Parpaing et le Baron se voient en cachette. Il me faut deux photos nettes. Pas de doigt devant l’objectif.'], ['toi', 'Et si je me fais remarquer ?'], ['pelagie', 'Souris et dis que tu vends des calendriers.']],
      outro: [['pelagie', 'Magnifique ! On voit même la moutarde sur la cravate du Baron. Je tiens ma une !']],
      steps: [{ k: 'photo', at: { place: 'vi1', off: [70, 0] }, qui: ['parpaing', 'baron'], label: 'Photographie le rendez-vous secret (à pied, ni trop près ni trop loin)' },
        { k: 'photo', at: { place: 'us2' }, qui: ['parpaing'], objet: 'maquette', label: 'Photographie la maquette du parking géant, Usine de la Pointe' },
        { k: 'lose', stars: 2, label: 'Le Baron a appelé la police : sème-la' },
        { k: 'goto', to: { place: 'superette' }, r: 65, label: 'Apporte les photos à Pélagie' }] },
    { id: 'a4m3', act: 3, n: 'Qui vole une ancre…', who: 'ondine', at: { dock: 'dk_ouest' }, lvl: 15, req: ['a4m2'], reward: 11000, xp: 2500,
      intro: [['ondine', 'Capitaine Ondine. Je conduis le ferry depuis trente ans et je n’ai coulé que deux fois. Trois, si on compte mardi.'], ['ondine', 'Les gars de Parpaing m’ont volé mon ancre ! Un ferry sans ancre, c’est juste un très gros flotteur.'], ['ondine', 'Prends mon hors-bord et reste dans leur sillage : le grappin fera le reste.']],
      outro: [['ondine', 'Mon ancre ! Tu m’as manqué, ma belle. … Je parlais à l’ancre.']],
      steps: [{ k: 'car', car: 'bateau', at: { dock: 'dk_ouest' }, col: '#2EC4B6', cp: true, label: 'Monte dans le hors-bord d’Ondine' },
        { k: 'grappin', car: 'bateau', hold: 6, col: '#E07B2A', label: 'Reste tout près du bateau voleur pour lancer le grappin' },
        { k: 'deliver', to: { dock: 'dk_ouest' }, r: 170, minHp: 0, label: 'Ramène l’ancre au Ponton des Mouettes' }] },
    { id: 'a4m4', act: 3, n: 'Homards en cavale', who: 'ondine', at: { dock: 'dk_ouest' }, lvl: 15, req: ['a4m3'], reward: 11500, xp: 2600,
      intro: [['ondine', 'Catastrophe ! Mes homards de concours se sont évadés. Ils avaient un plan. Un vrai plan, avec des flèches.'], ['ondine', 'Rattrape-les, puis porte l’aquarium à la pizzeria. Doucement ! Un homard secoué, c’est un homard vexé.']],
      outro: [['ondine', 'Tous vivants, tous vexés. Gustave réclame ton nom et ton adresse.']],
      steps: [{ k: 'ramasse', objet: 'homard', n: 6, at: { place: 'ma2' }, r: 300, time: 110, label: 'Rattrape les homards en fuite' },
        { k: 'car', car: 'van', at: { pk: 'ma2' }, col: '#5EF0FF', look: 'aquarium', cp: true, label: 'Prends le fourgon-aquarium' },
        { k: 'fragile', to: { place: 'fa2' }, r: 110, vmax: 200, time: 150, label: 'Livre l’aquarium à la Pizzeria sans secouer' }] },
    { id: 'a4m5', act: 3, n: 'La conférence de presse', who: 'pelagie', at: { place: 'superette' }, lvl: 16, req: ['a4m4'], reward: 13000, xp: 2800,
      intro: [['pelagie', 'Je vais tout révéler, en direct, devant le Bureau de change ! J’ai 14 pages de notes et un mégaphone.'], ['pelagie', 'Les vigiles de Parpaing vont vouloir me couper la parole. Coupe-leur la leur.']],
      outro: [['pelagie', 'Quatorze pages sans une seule rature ! Le public a pleuré. Surtout à la page neuf, elle était longue.']],
      steps: [{ k: 'goto', to: { place: 'change' }, r: 120, label: 'Rejoins Pélagie devant le Bureau de change' },
        { k: 'protege', qui: 'pelagie', at: { place: 'change' }, t: 50, n: 3, cad: 11, gang: 'parpaing', cp: true, label: 'Protège Pélagie pendant son discours' }] },
    { id: 'a4m6', act: 3, n: 'Le Plan Bouchon', who: 'zezette', at: { place: 'change' }, lvl: 16, req: ['a4m5'], reward: 14000, xp: 3000,
      intro: [['zezette', 'Parpaing prépare un « Plan Bouchon ». Les plans sont à l’Ancienne Biscuiterie, entre deux sacs de ciment.'], ['zezette', 'Ses vigiles sont payés à l’heure : ils marchent lentement et regardent souvent leur montre. Profites-en.']],
      outro: [['zezette', 'Boucher la lagune… avec un BOUCHON. En béton. Pour garer quarante mille voitures dessus.'], ['toi', 'Quarante mille ? On est huit mille habitants.'], ['zezette', 'Elle voit grand. Et moche.']],
      steps: [{ k: 'stealth', at: { place: 'us1' }, guards: 5, hold: 5, gang: 'parpaing', label: 'Vole les plans à l’Ancienne Biscuiterie sans être repéré' },
        { k: 'goto', to: { place: 'change' }, r: 60, time: 220, label: 'Rapporte les plans à Zézette' }] },
    { id: 'a4m7', act: 3, n: 'La fanfare ne recule jamais', who: 'mama', at: { place: 'garageport' }, lvl: 17, req: ['a4m6'], reward: 16000, xp: 3400,
      intro: [['mama', 'Toute la ville manifeste ce soir. On a des banderoles, des merguez et la fanfare des Mouettes.'], ['mama', 'Ils connaissent un seul morceau, mais ils le jouent très fort. Escorte leur camion jusqu’au commissariat.']],
      outro: [['mama', 'Tu as entendu cette foule ? Et ce tuba ? Parpaing l’a entendu aussi. Elle veut te voir.']],
      steps: [{ k: 'escort', car: 'camion', at: { pk: 'fa2' }, to: { place: 'police' }, gang: 2, col: '#FFD23F', look: 'fanfare', label: 'Escorte le camion de la fanfare jusqu’au commissariat' },
        { k: 'hold', at: { place: 'police' }, r: 120, t: 12, calme: true, cp: true, label: 'Fais du bruit devant le commissariat' },
        { k: 'lose', stars: 2, label: 'Tapage nocturne : sème la police' }] },
    { id: 'a5m1', act: 4, n: 'Un dîner en ville', who: 'parpaing', at: { place: 'vi1' }, lvl: 17, req: ['a4m7'], reward: 5000, xp: 2500,
      intro: [['parpaing', 'Vous m’avez suivie, photographiée et sabotée. Je vous veux dans mon équipe.'], ['parpaing', 'Dîner ce soir, Villa des Pins. Le dessert est en béton cellulaire, c’est très léger.']],
      outros: {
        lagune: [['toi', 'Gardez votre parking. Moi, je garde la mer.'], ['parpaing', 'Quel dommage. Je vous avais réservé une place… près de la sortie.'], ['mama', '(au téléphone) J’ai tout entendu. J’en ai renversé ma tisane. Bravo, chéri.']],
        parpaing: [['toi', 'Où est-ce qu’on signe ?'], ['parpaing', 'Ici, ici et ici. Et là, pour la photo.'], ['pelagie', '(au téléphone) Dis-moi que c’est une infiltration. … Allô ? ALLÔ ?']]
      },
      steps: [{ k: 'goto', to: { place: 'vi2' }, r: 75, label: 'Va dîner à la Villa des Pins' },
        { k: 'choix', flag: 'camp', at: { place: 'vi2' }, q: 'Octavie te tend un contrat et un stylo en or. Que fais-tu ?', options: [
          { id: 'lagune', n: 'Déchirer le contrat', d: 'Avec Mama, Ondine et Pélagie : sauver la lagune. Moins d’argent, plus d’amis.' },
          { id: 'parpaing', n: 'Signer', d: 'Avec Octavie et le Baron : couler le Bouchon. Beaucoup d’argent, beaucoup de béton.' }], label: 'Choisis ton camp' }] },
    /* --- camp de la lagune --- */
    { id: 'a5l1', act: 4, camp: 'lagune', n: 'Croisière du troisième âge', who: 'ondine', at: { dock: 'dk_ouest' }, lvl: 18, req: ['a5m1'], reward: 15000, xp: 3600,
      intro: [['ondine', 'Quarante mamies veulent s’enchaîner aux grues du port. Des héroïnes. Avec du mal de mer.'], ['ondine', 'Fais le tour de la ville, mais pas de vagues ! Elles tricotent la banderole à bord.']],
      outro: [['ondine', 'Elles sont enchaînées et elles ont apporté le goûter. Parpaing va regretter d’être née.']],
      steps: [{ k: 'car', car: 'bateau', at: { dock: 'dk_ouest' }, col: '#F5F1E8', look: 'mamies', cp: true, label: 'Prends la barre du bateau des mamies' },
        { k: 'fragile', to: { dock: 'dk_est' }, r: 170, vmax: 290, time: 200, label: 'Dépose les mamies au Ponton du Port sans faire de vagues' }] },
    { id: 'a5l2', act: 4, camp: 'lagune', n: 'Du sucre dans le ciment', who: 'zezette', at: { place: 'change' }, lvl: 18, req: ['a5l1'], reward: 17000, xp: 3800,
      intro: [['zezette', 'Savais-tu que le sucre empêche le béton de prendre ? Moi non plus. J’ai lu ça sur un paquet de sucre.'], ['zezette', 'Verse-moi tout ça dans leur stock, puis repars avec une toupie. On ne sait jamais, ça peut servir.']],
      outro: [['zezette', 'Leur béton est aussi solide qu’un flan. J’en ai goûté. Ne goûte pas.']],
      steps: [{ k: 'stealth', at: { place: 'us1' }, guards: 5, hold: 6, gang: 'parpaing', cp: true, label: 'Verse le sucre dans le ciment sans être vu' },
        { k: 'car', car: 'camion', at: { pk: 'us1' }, col: '#E07B2A', look: 'toupie', label: 'Emprunte une toupie à béton' },
        { k: 'deliver', to: { place: 'garageport' }, r: 120, minHp: 0.15, label: 'Cache la toupie au garage du port' },
        { k: 'lose', stars: 1, label: 'Fais-toi oublier' }] },
    { id: 'a5lf', act: 4, camp: 'lagune', fin: 'lagune', n: 'Que la lagune soit !', who: 'mama', at: { place: 'garageport' }, lvl: 20, req: ['a5l2'], reward: 60000, xp: 9000,
      intro: [['mama', 'C’est ce soir. Parpaing coule le Bouchon à l’aube. Toute la ville est sur les quais.'], ['ondine', 'Je peux rouvrir la vieille écluse et tout nettoyer d’un coup. Il me faut 45 secondes et quelqu’un devant moi.'], ['pelagie', 'Et moi j’ai déjà écrit l’article. Alors on gagne, hein. Je déteste les ratures.']],
      outro: [['parpaing', 'Mon Bouchon ! Mon beau Bouchon ! Vous savez combien coûte un bouchon de quatre hectares ?'], ['ondine', 'Il flotte. Mal. Mais il flotte. On va en faire une piste de danse.'], ['mama', 'Port-Lagune reste au bord de l’eau. Merci, chéri. Le dimanche, tu manges chez moi. Ce n’est pas une question.']],
      steps: [{ k: 'fight', at: { place: 'en2' }, n: 4, waves: 2, gang: 'parpaing', calme: true, cp: true, label: 'Libère les quais des vigiles' },
        { k: 'protege', qui: 'ondine', at: { place: 'en2' }, t: 45, n: 3, cad: 10, gang: 'parpaing', cp: true, label: 'Protège Ondine pendant qu’elle ouvre l’écluse' },
        { k: 'boss', look: 'toupie', car: 'camion', nom: 'La Grande Toupie', at: { pk: 'en2' }, col: '#E07B2A', hp: 420, gang: 'parpaing', cp: true, label: 'Arrête la Grande Toupie : esquive, puis frappe quand elle cale' },
        { k: 'car', car: 'bateau', at: { dock: 'dk_est' }, col: '#2EC4B6', cp: true, label: 'Parpaing s’enfuit en yacht : saute dans un bateau !' },
        { k: 'grappin', car: 'yacht', hold: 7, col: '#F5F1E8', label: 'Rattrape le yacht d’Octavie Parpaing' }] },
    /* --- camp du béton --- */
    { id: 'a5p1', act: 4, camp: 'parpaing', n: 'Stage d’observation', who: 'parpaing', at: { place: 'vi1' }, lvl: 18, req: ['a5m1'], reward: 26000, xp: 3600,
      intro: [['parpaing', 'Votre première mission : accompagner douze mètres cubes de béton frais. C’est comme un bébé, il faut le remuer.'], ['parpaing', 'S’il sèche, c’est vous que je mets dans le coffrage. Je plaisante. Il n’y a plus de place.']],
      outro: [['parpaing', 'Onctueux ! Vous avez un don. Voici votre casque. Il est neuf, le précédent stagiaire est parti sans.']],
      steps: [{ k: 'escort', car: 'camion', at: { pk: 'us2' }, to: { place: 'en2' }, gang: 2, col: '#E07B2A', look: 'toupie', label: 'Escorte la toupie à béton jusqu’au Hangar des Docks' }] },
    { id: 'a5p2', act: 4, camp: 'parpaing', n: 'La une à l’envers', who: 'baron', at: { place: 'vi1' }, lvl: 18, req: ['a5p1'], reward: 28000, xp: 3800,
      intro: [['baron', 'La petite Plume nous agace. Suivez-la et trouvez-moi un scandale. Un vrai. Ou un faux, bien cadré.']],
      outro: [['baron', 'Elle met de l’ananas ET des anchois sur sa pizza ! La ville ne s’en remettra jamais.'], ['toi', '… C’est ça, le scandale ?'], ['baron', 'Vous êtes jeune.']],
      steps: [{ k: 'filature', car: 'moto', at: { pk: 'superette' }, col: '#B388FF', par: [[2, 4], [1, 4], [1, 6]], to: { pk: 'ma2' }, label: 'Suis la moto de Pélagie sans te faire voir' },
        { k: 'photo', at: { place: 'ma2' }, qui: ['pelagie'], objet: 'pizza', cp: true, label: 'Photographie Pélagie et sa pizza honteuse' },
        { k: 'goto', to: { place: 'vi1' }, r: 70, label: 'Apporte la photo au Baron' }] },
    { id: 'a5pf', act: 4, camp: 'parpaing', fin: 'parpaing', n: 'La ville est un parking', who: 'parpaing', at: { place: 'vi1' }, lvl: 20, req: ['a5p2'], reward: 150000, xp: 9000,
      intro: [['parpaing', 'Ce soir, nous coulons le Bouchon. Quarante mille places. Une par rêve d’enfant.'], ['baron', 'J’ai réservé la place numéro un. Et la deux, pour mon chapeau.'], ['parpaing', 'Vos anciens amis seront là. Restez professionnel : casque, gilet, aucun remords.']],
      outro: [['parpaing', 'Regardez ! Quarante mille places vides jusqu’à l’horizon. C’est… gris.'], ['baron', 'Et personne ne vient. Forcément : il n’y a plus rien à voir.'], ['toi', 'Je suis riche. Je suis très riche. … Quelqu’un veut une place ?']],
      steps: [{ k: 'hold', at: { place: 'en2' }, r: 110, t: 15, stars: 2, cp: true, label: 'Coule la première dalle (reste près de la bétonnière)' },
        { k: 'fight', at: { place: 'en2' }, n: 5, waves: 2, gang: 'requins', calme: true, cp: true, label: 'Repousse les Requins, qui tiennent à leur port' },
        { k: 'boss', look: 'crabe', car: 'camion', nom: 'Le Char-Crabe de la fanfare', at: { pk: 'en2' }, col: '#E63946', hp: 440, gang: 'requins', cp: true, label: 'Arrête le Char-Crabe : esquive, puis frappe quand il cale' },
        { k: 'lose', stars: 4, cp: true, label: 'Toute la ville te déteste : disparais' }] }
  ];
  SUITE.forEach(function (m) { X.STORY.push(m); X.SM[m.id] = m; });
  function finir(camp) {
    return function (st) {
      var f = st.story.flags; f.fin = camp; f.fins = f.fins || {}; f.fins[camp] = st.day;
      if (camp === 'lagune') { X.bourseShock(st, 'MTP', 1.4, 'La lagune est sauvée ! Les mouettes et leurs actionnaires dansent sur le port.'); A.setWanted(st, 0); }
      else X.bourseShock(st, 'DRV', 1.6, 'Le plus grand parking du monde ouvre à Port-Lagune. Il est vide, mais il est grand.');
    };
  }
  X.SM.a5lf.effet = finir('lagune'); X.SM.a5pf.effet = finir('parpaing');

  /* ================= nouveaux types d'étapes ================= */
  /* Itinéraire par les rues (voie de droite), carrefours « par » imposés, jusqu'à un point au bord d'une rue. */
  function noeud(x, y) { return [O.clamp(Math.round((x / T - 1) / V.P), 0, V.NB), O.clamp(Math.round((y / T - 1) / V.P), 0, V.NB)]; }
  function routeRues(x, y, par, tx, ty) {
    var pts = [], n = noeud(x, y), suite = (par || []).concat([noeud(tx, ty)]);
    // premier carrefour : celui de la rue où l'on se trouve
    pts.push({ x: V.nodeXY(n[0]), y: V.nodeXY(n[1]) });
    suite.forEach(function (c) {
      var g = 0;
      while ((n[0] !== c[0] || n[1] !== c[1]) && g++ < 40) {
        var d = n[0] !== c[0] ? (c[0] > n[0] ? 0 : 2) : (c[1] > n[1] ? 1 : 3);
        n = [n[0] + (d === 0 ? 1 : d === 2 ? -1 : 0), n[1] + (d === 1 ? 1 : d === 3 ? -1 : 0)];
        pts.push(V.lanePt(n[0], n[1], d));
      }
    });
    pts.push({ x: tx, y: ty });
    return pts.map(function (p) { return [arr(p.x), arr(p.y)]; });
  }
  /* Conduite le long d'une suite de points, en contournant les voitures arrêtées. Vrai à l'arrivée. */
  /** @param {Partie} st @param {number} dt */
  function suivre(st, c, o, vmax, dt) {
    var pts = o.pts; if (o.k == null) o.k = 0;
    while (o.k < pts.length - 1 && Math.hypot(pts[o.k][0] - c.x, pts[o.k][1] - c.y) < 48) o.k++;
    var p = pts[o.k], tx = p[0], ty = p[1], fx = Math.cos(c.a), fy = Math.sin(c.a);
    for (var i = 0; i < st.rt.cars.length; i++) {
      var q = st.rt.cars[i]; if (q === c || q.drv === 'player') continue;
      var dx = q.x - c.x, dy = q.y - c.y, av = dx * fx + dy * fy, lat = -dx * fy + dy * fx;
      if (av < 4 || av > 115 || Math.abs(lat) > 30) continue;
      if (Math.abs(q.v) < 12 && !(q.drv === 'npc' && q.stuck < 1)) { tx = c.x + fx * 90 + fy * 34 * (lat > -4 ? 1 : -1); ty = c.y + fy * 90 - fx * 34 * (lat > -4 ? 1 : -1); vmax = Math.min(vmax, 90); }
      else if (av < 62 && Math.abs(lat) < 18) vmax = Math.min(vmax, Math.max(25, q.v * 0.9));
      break;
    }
    O.steerTo(st, c, tx, ty, vmax, dt);
    O.debloquer(st, c, o, pts, o.k, vmax, dt);
    var f = pts[pts.length - 1];
    return o.k >= pts.length - 1 && Math.hypot(f[0] - c.x, f[1] - c.y) < 80;
  }
  /** @param {Partie} st */
  function figurant(st, a, x, y, qui, o) {
    var ch = X.CAST[qui] || {}, q = V.pushOut(x, y, 9);
    var p = V.makePed(st, 'civ', q.x, q.y, { mode: 'pose', ami: true, keep: true, mission: true, qui: qui, col: ch.col || '#FFD23F', skin: ch.skin || '#E0AC69' });
    p.vx = p.vy = 0; if (o) for (var k in o) p[k] = o[k];
    if (a) a.ents.push(p.id);
    return p;
  }
  var PT = X.ETAPES;

  PT.filature = {
    debut: function (st, a, s) {
      var p = X.pos(s.at, a), t = X.pos(s.to, a);
      var c = V.makeCar(st, s.car || 'luxe', p.x, p.y, p.a || 0, 'cible', { keep: true, mission: true, col: s.col || '#E07B2A', look: s.look });
      c.hp = c.maxhp = 600; a.tcar = c.id; a.ents.push(c.id);
      a.d.pts = routeRues(p.x, p.y, s.par, t.x, t.y); a.d.s = 0; a.d.l = 0; a.d.go = false;
    },
    pas: function (st, a, s, dt) {
      var c = O.findCar(st, a.tcar);
      if (!c || c.hp <= 0) return X.storyFail(st, 'Tu devais la suivre, pas la démolir !');
      a.tgt = { x: c.x, y: c.y };
      var d = O.minDist(st, c.x, c.y);
      if (!a.d.go) { V.drive(c, 0, 0, true, dt); a.sub = 'attend'; if (d < 470) { a.d.go = true; emit(st, 'jobStep', { text: 'Elle démarre ! Garde tes distances.' }); } return; }
      var vm = d < 420 ? 138 : d < 580 ? 80 : 25; // elle s'arrête au feu si tu traînes
      var fini = suivre(st, c, a.d, vm, dt);
      a.prog = a.d.k / (a.d.pts.length - 1);
      var vu = d < 165 && O.minDist(st, c.x, c.y) < 165 && V.anchors(st).some(function (q) { return dist(q, c) < 165 && V.los(c.x, c.y, q.x, q.y); });
      a.d.s = O.clamp(a.d.s + dt * (vu ? (d < 100 ? 0.55 : 0.28) : -0.15), 0, 1);
      a.d.l = d > 760 ? a.d.l + dt : Math.max(0, a.d.l - dt);
      a.sub = vu ? 'pres' : d > 600 ? 'loin' : null;
      a.j = { n: 'Méfiance', v: Math.round(a.d.s * 100) / 100, mal: 1 };
      if (a.d.s >= 1) return X.storyFail(st, 'Repéré ! Tu étais collé à son pare-chocs.');
      if (a.d.l > 12) return X.storyFail(st, 'Tu l’as perdue de vue.');
      if (fini) { c.drv = null; c.parked = true; a.tcar = 0; X.nextStep(st, a); }
    },
    texte: function (a, s) { return s.label + (a.sub === 'attend' ? ' · rejoins-la' : a.sub === 'pres' ? ' · TROP PRÈS !' : a.sub === 'loin' ? ' · rapproche-toi' : ' · ' + Math.round((a.prog || 0) * 100) + ' % du trajet'); }
  };

  /* Poursuite en bateau : rester dans le sillage remplit la jauge du grappin. */
  function boucleMer() { var W = V.W, H = V.H; return [[(W + 8) * T, (H + 8) * T], [-8 * T, (H + 8) * T], [-8 * T, -8 * T], [(W + 8) * T, -8 * T]]; }
  PT.grappin = {
    debut: function (st, a, s) {
      var pp = V.playerPos(st), W = V.W * T, L = boucleMer(), k;
      // côté de la ville où l'on se trouve → prochain coin dans le sens de la boucle
      var ds = [Math.abs(pp.x - W), Math.abs(pp.y - W), Math.abs(pp.x), Math.abs(pp.y)]; k = ds.indexOf(Math.min.apply(null, ds)); // est, sud, ouest, nord
      var bord = [[W + 8 * T, null], [null, W + 8 * T], [-8 * T, null], [null, -8 * T]][k], c0 = L[k];
      var x = bord[0] != null ? bord[0] : pp.x, y = bord[1] != null ? bord[1] : pp.y, a0 = Math.atan2(c0[1] - y, c0[0] - x);
      if (Math.hypot(c0[0] - x, c0[1] - y) > 460) { x += Math.cos(a0) * 330; y += Math.sin(a0) * 330; }
      var c = V.makeCar(st, s.car || 'bateau', x, y, a0, 'cible', { keep: true, mission: true, col: s.col || '#E07B2A', look: s.look });
      c.hp = c.maxhp = 420; a.tcar = c.id; a.ents.push(c.id); a.d.c = k; a.d.p = 0; a.d.l = 0;
    },
    pas: function (st, a, s, dt) {
      var c = O.findCar(st, a.tcar); if (!c) return X.storyFail(st, 'Le bateau a disparu au large.');
      var L = boucleMer(), q = L[a.d.c], d = O.minDist(st, c.x, c.y);
      if (Math.hypot(q[0] - c.x, q[1] - c.y) < 190) { a.d.c = (a.d.c + 1) % 4; q = L[a.d.c]; }
      a.tgt = { x: c.x, y: c.y };
      var ang = Math.atan2(q[1] - c.y, q[0] - c.x), z = Math.sin(st.t * 0.9) * 90;
      var vm = (d < 320 ? 215 : d < 700 ? 165 : d < 1100 ? 90 : 30) * (a.ts < 4 ? 0.5 : 1);
      if (c.hp > 0) O.steerTo(st, c, c.x + Math.cos(ang) * 260 - Math.sin(ang) * z, c.y + Math.sin(ang) * 260 + Math.cos(ang) * z, vm, dt);
      a.d.p = O.clamp(a.d.p + (d < 185 ? dt / (s.hold || 6) : -dt * 0.05), 0, 1);
      a.d.l = d > 1700 ? a.d.l + dt : 0;
      a.prog = a.d.p; a.j = { n: 'Grappin', v: Math.round(a.d.p * 100) / 100 };
      if (a.d.l > 14) return X.storyFail(st, 'Il a filé vers le large.');
      if (a.d.p >= 1 || c.hp <= 0) { c.drv = null; c.v *= 0.3; a.tcar = 0; emit(st, 'grappin', { x: c.x, y: c.y }); X.nextStep(st, a); }
    },
    texte: function (a, s) { return s.label + ' · grappin ' + Math.round((a.prog || 0) * 100) + ' %'; }
  };

  /* Protection d'une personne pendant t secondes, vagues d'assaillants qui la visent. */
  PT.protege = {
    debut: function (st, a, s) {
      var p = X.pos(s.at, a), v = figurant(st, a, p.x, p.y, s.qui, { geste: 'parle' });
      v.hp = v.maxhp = s.hp || 170; a.vip = v.id; a.d.g = []; a.d.w = 3; a.d.l = 0; a.d.t = s.t || 45;
    },
    pas: function (st, a, s, dt) {
      var v = O.findPed(st, a.vip), i, n = 0;
      if (!v || v.mode === 'ko' || v.hp <= 0) return X.storyFail(st, (X.CAST[s.qui] || {}).n + ' est K.O. ! Rien de cassé, mais c’est fichu.');
      a.tgt = { x: v.x, y: v.y }; v.mode = 'pose'; v.vx = v.vy = 0;
      if (st.wanted.lvl > 0) A.setWanted(st, 0); // comme pour les grands combats : la police attend dehors
      var d = O.minDist(st, v.x, v.y);
      if (d < 420) a.d.t -= dt; // le temps ne file que si tu es là
      a.d.l = d > 800 ? a.d.l + dt : 0; if (a.d.l > 15) return X.storyFail(st, 'Tu as abandonné ton poste.');
      for (i = 0; i < a.d.g.length; i++) if (O.alive(O.findPed(st, a.d.g[i]))) n++;
      a.d.w -= dt; if (n === 0 && a.d.w > 2.5) a.d.w = 2.5;
      if (a.d.w <= 0 && a.d.t > 4 && n < 6 && d < 420) {
        a.d.w = s.cad || 10;
        var g0 = R(st) * 6.28, gang = s.gang || 'parpaing';
        for (i = 0; i < (s.n || 3); i++) {
          var o = null; for (var k = 0; k < 8 && !(o && V.los(o.x, o.y, v.x, v.y)); k++) o = O.spotNear(st, v.x, v.y, 240, 360, g0 + i * 0.5 + k * 0.8);
          var g = V.makePed(st, 'gang', o.x, o.y, { mode: 'chase', hostile: true, keep: true, mission: true, gang: gang, col: X.GANGS[gang].col, hp: 40, maxhp: 40, spd: 92, vise: v.id });
          a.d.g.push(g.id); a.ents.push(g.id);
        }
        emit(st, 'wave', { n: (a.d.nb = (a.d.nb || 0) + 1) });
      }
      a.left = n; a.tl = Math.max(0, a.d.t); a.prog = O.clamp(1 - a.d.t / (s.t || 45), 0, 1);
      a.j = { n: (X.CAST[s.qui] || {}).n || 'À protéger', v: Math.round(v.hp / v.maxhp * 100) / 100 };
      if (a.d.t <= 0) {
        a.d.g.forEach(function (id) { var q = O.findPed(st, id); if (O.alive(q)) { q.hostile = false; q.vise = 0; q.mode = 'flee'; q.fear = 6; q.keep = false; } });
        a.vip = 0; X.nextStep(st, a);
      }
    },
    texte: function (a, s) { return s.label + (a.left ? ' · ' + a.left + ' assaillant(s)' : ''); }
  };

  /* Livraison fragile : vitesse stable, pas de choc ni de dérapage. */
  PT.fragile = {
    debut: function (st, a) { a.d.soin = 1; a.d.v = null; },
    pas: function (st, a, s, dt) {
      var c = O.findCar(st, a.mcar), p = X.pos(s.to, a);
      if (!c || c.hp <= 0) return X.storyFail(st, 'Le véhicule est détruit. Et trempé.');
      if (c.drv !== 'player') { a.tgt = { x: c.x, y: c.y }; a.sub = 'remonte'; a.d.v = null; return; }
      a.tgt = { x: p.x, y: p.y };
      var v = Math.abs(c.v), dv = a.d.v == null ? 0 : Math.abs(v - a.d.v), k = 0; a.d.v = v;
      if (v > s.vmax) k += 0.05 + (v - s.vmax) / 400; // trop vite
      if (Math.abs(c.vs) > 55) k += 0.1;             // dérapage
      a.d.soin -= k * dt; if (dv > 42) { a.d.soin -= dv * 0.0011; emit(st, 'splash', { x: c.x, y: c.y }); }
      a.sub = v > s.vmax ? 'vite' : null;
      a.prog = O.clamp(a.d.soin, 0, 1); a.j = { n: 'Fragile', v: Math.round(a.prog * 100) / 100 };
      if (a.d.soin <= 0) return X.storyFail(st, 'Tout est renversé. Tout. Même le plafond.');
      if (Math.hypot(c.x - p.x, c.y - p.y) < (s.r || 100)) {
        var bonus = Math.round(a.prog * 3000 / 50) * 50; st.money.propre += bonus; c.mission = false;
        emit(st, 'jobStep', { text: 'Livré intact à ' + Math.round(a.prog * 100) + ' % · prime de soin +' + Core.fmt(bonus), money: bonus });
        X.nextStep(st, a);
      }
    },
    texte: function (a, s) { return s.label + (a.sub === 'remonte' ? ' · remonte à bord' : a.sub === 'vite' ? ' · RALENTIS !' : ' · intact à ' + Math.round((a.prog || 1) * 100) + ' %'); }
  };

  /* Photo : à pied, à bonne distance, tourné vers le sujet, sans bouger trop. */
  PT.photo = {
    debut: function (st, a, s) {
      var p = X.pos(s.at, a), q = V.pushOut(p.x, p.y, 10), n = (s.qui || []).length; a.d.f = 0; a.d.x = q.x; a.d.y = q.y;
      (s.qui || []).forEach(function (w, i) { figurant(st, a, q.x + (i - (n - 1) / 2) * 30, q.y, w, { a: i ? Math.PI : 0, geste: s.objet === 'pizza' ? 'mange' : 'parle' }); });
      a.objs = s.objet ? [{ k: s.objet, x: arr(q.x + 24), y: arr(q.y + 6) }] : null;
    },
    pas: function (st, a, s, dt) {
      var min = s.min || 60, max = s.max || 260, bon = false, pres = false, pied = false, vueP = null;
      a.tgt = { x: a.d.x, y: a.d.y };
      V.anchors(st).forEach(function (q) {
        var d = Math.hypot(q.x - a.d.x, q.y - a.d.y); if (d > max + 60 || q.dedans) return;
        if (q.car) { pied = true; return; }
        if ((q.h || 0) - V.relief(q.x, q.y) > 60) return; // sous sa voile, bien trop haut
        if (d < min) { pres = true; return; }
        if (d <= max && V.los(q.x, q.y, a.d.x, a.d.y) && Math.abs(V.angDiff(Math.atan2(a.d.y - q.y, a.d.x - q.x), q.a || 0)) < 0.55) { bon = true; vueP = q; }
      });
      a.sub = bon ? 'cadre' : pres ? 'pres' : pied ? 'pied' : null;
      a.d.f = O.clamp(a.d.f + (bon ? dt / 1.3 : -dt * 0.8), 0, 1); a.prog = a.d.f; a.j = { n: 'Mise au point', v: Math.round(a.d.f * 100) / 100 };
      if (a.d.f >= 1) { emit(st, 'photo', { x: vueP.x, y: vueP.y, a: vueP.a, tx: a.d.x, ty: a.d.y }); a.objs = null; X.nextStep(st, a); }
    },
    texte: function (a, s) { return s.label + (a.sub === 'cadre' ? ' · ne bouge plus…' : a.sub === 'pres' ? ' · trop près, recule' : a.sub === 'pied' ? ' · descends de voiture' : ' · tourne-toi vers le sujet'); }
  };

  /* Objets à ramasser (les homards, eux, ne sont pas d'accord). */
  PT.ramasse = {
    debut: function (st, a, s) {
      var p = X.pos(s.at, a); a.objs = [];
      for (var i = 0; i < s.n; i++) { var o = O.spotNear(st, p.x, p.y, 60, s.r || 280, i * 6.28 / s.n + R(st)); a.objs.push({ k: s.objet, x: arr(o.x), y: arr(o.y), a: R(st) * 6.28 }); }
    },
    pas: function (st, a, s, dt) {
      var best = null, bd = 1e9, pp = V.playerPos(st), reste = 0;
      a.objs.forEach(function (o) {
        if (o.pris) return;
        if (s.objet === 'homard') { // petite marche de travers
          if (R(st) < dt * 0.6) o.a += (R(st) - 0.5) * 2.5;
          var nx = o.x + Math.cos(o.a) * 22 * dt, ny = o.y + Math.sin(o.a) * 22 * dt;
          if (O.free(nx, ny)) { o.x = nx; o.y = ny; } else o.a += 2;
        }
        if (O.minDist(st, o.x, o.y) < 34) { o.pris = 1; emit(st, 'ramasse', { k: o.k, x: o.x, y: o.y }); return; }
        reste++; var d = Math.hypot(pp.x - o.x, pp.y - o.y); if (d < bd) { bd = d; best = o; }
      });
      a.left = reste; a.prog = 1 - reste / a.objs.length;
      a.tgt = best ? { x: best.x, y: best.y } : null;
      if (!reste) { a.objs = null; X.nextStep(st, a); }
    },
    texte: function (a, s) { return s.label + ' · reste ' + (a.left == null ? s.n : a.left); }
  };

  /* Choix entre deux camps : l'interface affiche les options, l'action storyChoice répond. */
  PT.choix = {
    debut: function (st, a, s) { emit(st, 'storyChoice', { q: s.q, options: s.options }); },
    pas: function (st, a, s) { var p = s.at && X.pos(s.at, a); a.tgt = p ? { x: p.x, y: p.y } : null; },
    texte: function (a, s) { return s.label; }
  };
  /** @param {Partie} st */
  function choisir(st, id) {
    var a = st.story.active, s = a && X.stepsOf(X.SM[a.id], a)[a.i];
    if (!s || s.k !== 'choix' || !s.options.some(function (o) { return o.id === id; })) return { ok: false, why: 'Aucun choix en attente' };
    st.story.flags[s.flag] = id; X.nextStep(st, a);
    return { ok: true };
  }

  /* Gros engin : il charge, cale (vulnérable), recommence ; renforts aux deux tiers puis au tiers. */
  PT.boss = {
    debut: function (st, a, s) {
      var p = X.pos(s.at, a), c = V.makeCar(st, s.car || 'camion', p.x, p.y, p.a || 0, 'boss', { keep: true, mission: true, col: s.col || '#E07B2A', look: s.look });
      c.hp = c.maxhp = s.hp || 420; a.tcar = c.id; a.ents.push(c.id); a.d.ph = 0; a.d.t = 3; a.d.e = 'cale'; a.d.cd = 0; a.d.g = []; c.fatigue = true;
      emit(st, 'boss', { n: s.nom, x: c.x, y: c.y });
    },
    pas: function (st, a, s, dt) {
      var c = O.findCar(st, a.tcar); if (!c) return X.storyFail(st, 'L’engin a disparu dans la nature.');
      var pp = null, bd = 1e9; V.anchors(st).forEach(function (q) { var d = dist(q, c); if (d < bd && !q.dedans) { bd = d; pp = q; } });
      if (st.wanted.lvl > 0) A.setWanted(st, 0);
      a.tgt = { x: c.x, y: c.y }; a.prog = 1 - c.hp / c.maxhp; a.j = { n: s.nom, v: Math.round(c.hp / c.maxhp * 100) / 100, mal: 1 };
      var gone = 0; a.d.g.forEach(function (id) { if (O.alive(O.findPed(st, id))) gone++; }); a.left = gone;
      if (c.hp <= 0) {
        if (!c.burnT) { c.burnT = 4; emit(st, 'carDead', { x: c.x, y: c.y }); }
        c.drv = null; c.fatigue = false; a.tcar = 0; st.rt.gangHunt = false;
        a.d.g.forEach(function (id) { var q = O.findPed(st, id); if (O.alive(q)) { q.hostile = false; q.mode = 'flee'; q.fear = 6; q.keep = false; } });
        emit(st, 'bossOk', { n: s.nom, x: c.x, y: c.y });
        return X.nextStep(st, a);
      }
      if (!pp) { V.drive(c, 0, 0, true, dt); return; }
      st.rt.gangHunt = bd < 1500; // entretient le champ de poursuite
      var ph = c.hp < c.maxhp / 3 ? 2 : c.hp < c.maxhp * 2 / 3 ? 1 : 0;
      if (ph > a.d.ph) {
        a.d.ph = ph; emit(st, 'bossPhase', { n: ph + 1, x: c.x, y: c.y });
        var gang = s.gang || 'parpaing';
        for (var i = 0; i < 2 + ph; i++) { var o = O.spotNear(st, c.x, c.y, 90, 220); var g = V.makePed(st, 'gang', o.x, o.y, { mode: 'chase', hostile: true, keep: true, mission: true, gang: gang, col: X.GANGS[gang].col, hp: 45, maxhp: 45, spd: 100 }); a.d.g.push(g.id); a.ents.push(g.id); }
      }
      a.d.t -= dt; a.d.cd -= dt;
      if (a.d.e === 'cale') {
        V.drive(c, 0, 0, true, dt); V.carWalls(st, c); c.fatigue = true;
        if (a.d.t <= 0) { a.d.e = 'charge'; a.d.t = 4.2 + ph * 0.6; c.fatigue = false; emit(st, 'bossCharge', { x: c.x, y: c.y }); }
      } else {
        var tx = pp.x, ty = pp.y;
        if (!V.los(c.x, c.y, pp.x, pp.y) && st.rt.ff) { var f = V.flowStep(st.rt.ff, c.x, c.y, 3); if (f) { tx = f.x; ty = f.y; } }
        O.steerTo(st, c, tx, ty, 185 + ph * 12, dt);
        var choc = Math.abs(c.v);
        if (a.d.t <= 0) { a.d.e = 'cale'; a.d.t = 3.4 - ph * 0.4; emit(st, 'bossCale', { x: c.x, y: c.y }); }
        if (!pp.car && !((pp.h || 0) - V.relief(pp.x, pp.y) > 40) && bd < 36 && choc > 60 && a.d.cd <= 0) {
          a.d.cd = 1.4;
          if (Math.hypot(st.player.x - c.x, st.player.y - c.y) < 40 && !st.player.car) {
            var aa = Math.atan2(st.player.y - c.y, st.player.x - c.x);
            if (!(st.player.roule > 0)) { var np = V.pushOut(st.player.x + Math.cos(aa) * 40, st.player.y + Math.sin(aa) * 40, 8); st.player.x = np.x; st.player.y = np.y; }
            A.hurtPlayer(st, 16, c.x, c.y);
          }
        }
      }
      // l'engin ne peut pas rester perdu loin de tout le monde
      a.d.far = bd > 1100 ? (a.d.far || 0) + dt : 0;
      if (a.d.far > 6) { var l = O.laneNear(st, pp.x, pp.y, 350, 700); if (l) { c.x = l.x; c.y = l.y; c.a = l.a; c.v = 0; } a.d.far = 0; }
    },
    texte: function (a, s) { return s.label; }
  };

  /* ================= activités ================= */
  X.ACTIVITIES.push(
    { id: 'ambulance', k: 'ambulance', n: 'SOS Bobos', d: 'Une ambulance t’est prêtée : ramène un maximum de patients à l’hôpital avant la fin du chrono.', start: { place: 'hopital' }, lvl: 1, plus: true, unite: 'patients', paliers: [2, 4, 6] },
    { id: 'four', k: 'four', n: 'Four à roulettes', d: '8 clients, un seul chrono. Passe devant chez eux sans même t’arrêter : la pizza vole.', start: { place: 'fa2' }, lvl: 2, unite: 's' },
    { id: 'derapage', k: 'derapage', n: 'Gomme brûlée', d: '60 secondes de dérapages (frein à main). Enchaîne sans rien toucher pour multiplier tes points.', start: { node: [5, 7] }, lvl: 2, plus: true, unite: 'points', paliers: [2500, 6000, 11000] },
    { id: 'radars', k: 'radars', n: 'Tournée des radars', d: 'Fais flasher les 6 radars de la ville le plus vite possible. C’est la moyenne qui compte.', start: { node: [4, 4] }, lvl: 3, plus: true, unite: 'km/h', paliers: [85, 110, 135] },
    { id: 'remorquage', k: 'remorquage', n: 'Dépannage Ribaud', d: 'Une dépanneuse t’est prêtée : accroche les voitures en panne et ramène-les au garage.', start: { place: 'ga1' }, lvl: 2, plus: true, unite: 'voitures', paliers: [2, 3, 5] }
  );
  X.ACTIVITIES.forEach(function (a) { X.AM[a.id] = a; if (a.k === 'taxi' || a.k === 'coursier') a.medaille = false; });
  var MED = ['bronze', 'argent', 'or'];
  function medaillePlus(act, v) { var m = null; act.paliers.forEach(function (p, i) { if (v >= p) m = MED[i]; }); return m; }
  function kmh(v) { return Math.round(Math.abs(v) * 0.5); }
  /* Enregistre médaille et record ; plus = true si le plus grand score gagne. */
  /** @param {Partie} st */
  function classer(st, act, j, v, medal) {
    var b = st.side.best[act.id], mieux = b == null || (act.plus ? v > b : v < b);
    if (mieux) st.side.best[act.id] = Math.round(v * 100) / 100;
    j.vieux = b || 0; j.rec = mieux && b != null; X.noterMedaille(st, act.id, medal);
    var prime = { or: 3000, argent: 1600, bronze: 700 }[medal] || 0;
    st.money.propre += prime; j.earned += prime; j.medal = medal;
    j.txt = String(Math.round(v * 10) / 10).replace('.', ',') + ' ' + act.unite + (mieux && b != null ? ' · record battu !' : '');
    E.addXP(st, 90 + (medal === 'or' ? 220 : medal === 'argent' ? 130 : medal ? 70 : 0));
  }
  /* Véhicule prêté par l'activité : le joueur est installé au volant. */
  /** @param {Partie} st */
  function preter(st, type, look, col) {
    if (st.player.car && !V.exitCar(st)) return null;
    var p = O.placePres(st), c = V.makeCar(st, type, p.x, p.y, p.a, null, { keep: true, pret: true, look: look, col: col, parked: true });
    V.enterCar(st, c); return c;
  }
  /** @param {Partie} st */
  function rendre(st, j) { var c = j.veh && O.findCar(st, j.veh); if (c) { c.keep = false; c.siren = false; } }
  var ME = X.METIERS;

  ME.ambulance = {
    grace: 20,
    debut: function (st, act, j) {
      if (st.rt.inside) return 'Sors d’abord';
      var c = preter(st, 'van', 'ambulance', '#F4F4F8'); if (!c) return 'Descends d’abord du bateau';
      c.siren = true; j.veh = c.id; j.time = 80; j.stage = 0; j.earned = 0; patient(st, j, c);
      return null;
    },
    pas: function (st, act, j, dt, o) {
      j.time -= dt;
      if (j.time <= 0) { classer(st, act, j, j.n, medaillePlus(act, j.n)); return X.jobEnd(st, j.n > 0, 'Fin de garde.'); }
      if (j.stage === 0) {
        var p = O.findPed(st, j.pid); if (!p) return patient(st, j, o.pp);
        j.tgt = { x: p.x, y: p.y };
        if (o.car && dist(o.car, p) < 75 && Math.abs(o.car.v) < 60) {
          p.dead = true; j.pid = 0; j.stage = 1; var h = V.lieu('hopital', p.x, p.y).door; j.tgt = { x: h.x, y: h.y };
          emit(st, 'jobStep', { text: 'À bord : ' + j.mal + '. Direction l’hôpital !' });
        }
      } else if (o.car && dist(o.car, j.tgt) < 115 && Math.abs(o.car.v) < 90) {
        j.n++; j.stage = 0; var pay = 160 + j.n * 40, plus = Math.max(16, 36 - j.n * 2);
        j.time += plus; j.earned += pay; st.money.propre += pay; E.addXP(st, 45);
        emit(st, 'jobStep', { text: 'Patient n°' + j.n + ' sauvé ! +' + Core.fmt(pay) + ' · +' + plus + ' s', money: pay });
        patient(st, j, o.pp);
      }
    },
    fin: rendre,
    texte: function (j, act) { return { title: act.n + ' · ' + j.n + ' patient' + (j.n > 1 ? 's' : ''), text: (j.stage === 0 ? 'Va chercher le patient (' + j.mal + ')' : 'Fonce à l’hôpital') + ' · ' + Math.max(0, Math.ceil(j.time)) + ' s' }; }
  };
  var MAUX = ['orteil coincé dans une fourchette', 'hoquet depuis mardi', 'fou rire incontrôlable', 'coup de soleil sur la langue', 'chute de trottoir', 'moustache avalée', 'allergie aux lundis', 'crampe de selfie', 'doigt dans un pot de confiture'];
  /** @param {Partie} st */
  function patient(st, j, pp) {
    var p = O.ringPoint(st, pp.x, pp.y, 330, 850), q = V.makePed(st, 'civ', p.x, p.y, { mode: 'pose', keep: true, ami: true, patient: true, geste: 'appelle', col: '#FF8FA3' });
    q.vx = q.vy = 0; j.pid = q.id; j.mal = au(st, MAUX); j.tgt = { x: arr(p.x), y: arr(p.y) };
  }

  ME.four = {
    grace: 12,
    debut: function (st, act, j) {
      if (st.rt.inside) return 'Sors d’abord';
      var c = st.player.car && st.rt.playerCar;
      if (c && V.CARS[c.type].vol) return 'Pas en avion : les fours sont en ville';
      if (c && V.CARS[c.type].boat) return 'La pizza n’aime pas l’eau';
      if (!c) { c = preter(st, 'moto', 'pizza', '#FF6B3D'); if (!c) return 'Impossible ici'; j.veh = c.id; }
      var x = c.x, y = c.y, L = 0; j.pts = []; j.i = 0; j.t = 0;
      for (var i = 0; i < 8; i++) { var p = O.ringPoint(st, x, y, 380, 760); L += Math.abs(p.x - x) + Math.abs(p.y - y); x = p.x; y = p.y; j.pts.push([arr(x), arr(y)]); }
      j.or = Math.round(L / 158 + 6); j.ar = Math.round(L / 122 + 8); j.br = Math.round(L / 92 + 10); j.max = Math.round(L / 62 + 20);
      j.tgt = { x: j.pts[0][0], y: j.pts[0][1] };
      return null;
    },
    pas: function (st, act, j, dt, o) {
      if (j.t > j.max) return X.jobEnd(st, j.earned > 0, 'Les pizzas sont devenues des frisbees.');
      if (Math.hypot(o.pp.x - j.tgt.x, o.pp.y - j.tgt.y) < 82) {
        j.i++; j.n++; j.earned += 60; st.money.propre += 60; st.side.pizzas++;
        emit(st, 'pizza', { x: o.pp.x, y: o.pp.y, tx: j.tgt.x, ty: j.tgt.y });
        if (j.i >= j.pts.length) {
          classer(st, act, j, j.t, j.t <= j.or ? 'or' : j.t <= j.ar ? 'argent' : j.t <= j.br ? 'bronze' : null);
          return X.jobEnd(st, true, 'Tournée terminée');
        }
        j.tgt = { x: j.pts[j.i][0], y: j.pts[j.i][1] };
        emit(st, 'raceCp', { i: j.i, n: j.pts.length });
      }
    },
    fin: rendre,
    texte: function (j, act) { return { title: act.n + ' · ' + j.i + '/8', text: 'Client suivant (GPS) · ' + j.t.toFixed(1).replace('.', ',') + ' s · ' + (j.t <= j.or ? 'or : ' + j.or : j.t <= j.ar ? 'argent : ' + j.ar : 'bronze : ' + j.br) + ' s' }; }
  };

  ME.derapage = {
    grace: 8,
    debut: function (st, act, j) {
      if (st.rt.inside) return 'Sors d’abord';
      var c = st.player.car && st.rt.playerCar;
      if (c && V.CARS[c.type].vol) return 'Un avion ne dérape pas';
      if (c && V.CARS[c.type].boat) return 'Ça ne marque pas sur l’eau';
      if (!c) { c = preter(st, 'muscle', null, '#FFD23F'); if (!c) return 'Impossible ici'; j.veh = c.id; }
      j.time = 60; j.sc = 0; j.cb = 0; j.mu = 1; j.dt = 0; j.hp = c.hp; return null;
    },
    pas: function (st, act, j, dt, o) {
      j.time -= dt; j.tgt = null;
      var c = o.car;
      if (c) {
        if (c.hp < j.hp - 0.5) { if (j.cb > 60) emit(st, 'jobStep', { text: 'Choc ! Enchaînement perdu (' + Math.round(j.cb * j.mu) + ')' }); j.cb = 0; j.mu = 1; }
        j.hp = c.hp;
        var g = Math.abs(c.vs) > 24 && Math.abs(c.v) > 70 ? Math.abs(c.vs) * Math.abs(c.v) / 100 : 0;
        if (g) { j.cb += g * dt * 6; j.dt = 0; j.lg = (j.lg || 0) + dt; j.mu = Math.min(5, 1 + Math.floor(j.lg / 1.2)); }
        else if (j.cb > 0) {
          j.dt += dt; // petite marge pour enchaîner deux virages
          if (j.dt > 1.1) { var p = Math.round(j.cb * j.mu); if (p > 80) { j.sc += p; emit(st, 'jobStep', { text: (p > 2500 ? 'MONSTRUEUX ! +' : p > 1000 ? 'Magnifique ! +' : 'Dérapage +') + p + (j.mu > 1 ? ' (×' + j.mu + ')' : '') }); } j.cb = 0; j.mu = 1; j.lg = 0; }
        }
      }
      if (j.time <= 0) { j.sc += Math.round(j.cb * j.mu); classer(st, act, j, j.sc, medaillePlus(act, j.sc)); return X.jobEnd(st, j.sc > 0, 'Les pneus demandent une pause.'); }
    },
    fin: rendre,
    texte: function (j, act) { return { title: act.n + ' · ' + j.sc + ' pts', text: Math.max(0, Math.ceil(j.time)) + ' s' + (j.cb > 60 ? ' · en cours : ' + Math.round(j.cb) + ' ×' + j.mu : ' · frein à main + virage !') }; }
  };

  ME.remorquage = {
    grace: 25,
    debut: function (st, act, j) {
      if (st.rt.inside) return 'Sors d’abord';
      var c = preter(st, 'camion', 'depanneuse', '#FF8A3D'); if (!c) return 'Descends d’abord du bateau';
      j.veh = c.id; j.time = 150; j.stage = 0; panne(st, j, c); return null;
    },
    pas: function (st, act, j, dt, o) {
      j.time -= dt; var q = O.findCar(st, j.tow);
      if (j.time <= 0) { classer(st, act, j, j.n, medaillePlus(act, j.n)); return X.jobEnd(st, j.n > 0, 'Fin de service.'); }
      if (!q || q.hp <= 0) { if (q) q.keep = false; panne(st, j, o.pp); j.stage = 0; return; }
      if (j.stage === 0) {
        j.tgt = { x: q.x, y: q.y };
        if (o.car && o.car.id === j.veh && dist(o.car, q) < 95 && Math.abs(o.car.v) < 70) {
          j.stage = 1; q.drv = 'remorque'; q.v = 0; var g = garagePres(q); j.g = g; j.tgt = { x: g.x, y: g.y };
          emit(st, 'accroche', { x: q.x, y: q.y }); emit(st, 'jobStep', { text: 'Accrochée ! Direction le garage.' });
        }
      } else {
        tracter(st, o.car && o.car.id === j.veh ? o.car : O.findCar(st, j.veh), q, dt);
        if (dist(q, j.g) < 150) {
          j.n++; j.stage = 0; var pay = 260 + j.n * 60; j.earned += pay; st.money.propre += pay; j.time += 34; q.dead = true; q.keep = false; E.addXP(st, 60);
          emit(st, 'jobStep', { text: 'Voiture n°' + j.n + ' livrée : +' + Core.fmt(pay) + ' · +34 s', money: pay });
          panne(st, j, o.pp);
        }
      }
    },
    fin: function (st, j) { rendre(st, j); var q = O.findCar(st, j.tow); if (q) { q.keep = false; if (q.drv === 'remorque') q.drv = null; } },
    texte: function (j, act) { return { title: act.n + ' · ' + j.n + ' voiture' + (j.n > 1 ? 's' : ''), text: (j.stage === 0 ? 'Approche-toi de la voiture en panne' : 'Remorque-la jusqu’au garage') + ' · ' + Math.max(0, Math.ceil(j.time)) + ' s' }; }
  };
  function garagePres(q) { var L = ['ga1', 'ga2', 'garageport'].filter(V.propIci).map(function (g) { return V.propDef(g).door; }).concat(V.ici() ? [] : V.lieu('garage', q.x, q.y).door).sort(function (a, b) { return dist(a, q) - dist(b, q); }); return { x: L[0].x, y: L[0].y }; }
  /** @param {Partie} st */
  function panne(st, j, pp) {
    var l = O.laneNear(st, pp.x, pp.y, 330, 900) || { x: pp.x + 400, y: pp.y, a: 0 };
    var c = V.makeCar(st, au(st, ['citadine', 'berline', 'luxe', 'muscle']), l.x, l.y, l.a, null, { keep: true, panne: true, parked: true });
    c.hp = c.maxhp * 0.3; j.tow = c.id; j.tgt = { x: arr(c.x), y: arr(c.y) };
  }
  /* Remorquage : l'arrière de la dépanneuse tire l'avant de l'autre voiture. */
  /** @param {Partie} st @param {number} dt */
  function tracter(st, t, q, dt) {
    if (!t) { q.v = 0; return; }
    var lt = V.CARS[t.type].len * 0.5 + 4, lq = V.CARS[q.type].len * 0.5, hx = t.x - Math.cos(t.a) * lt, hy = t.y - Math.sin(t.a) * lt;
    var a = Math.atan2(hy - q.y, hx - q.x), x = hx - Math.cos(a) * lq, y = hy - Math.sin(a) * lq, o = V.pushOut(x, y, 11);
    q.x = o.x; q.y = o.y; q.a = a; q.v = t.v; q.vs = 0;
  }

  /* ---------- radars (toujours actifs) et tournée ---------- */
  var RADARS = [
    { n: 'Boulevard du Parc', a: [3, 3], b: [4, 3] }, { n: 'Quai des Conteneurs', a: [5, 6], b: [6, 6] }, { n: 'Corniche des Villas', a: [1, 1], b: [2, 1] },
    { n: 'Avenue des Mouettes', a: [1, 6], b: [1, 7] }, { n: 'Route de la Biscuiterie', a: [6, 1], b: [6, 2] }, { n: 'Rocade Est', a: [8, 3], b: [8, 4] }
  ].map(function (r, i) { return { i: i, n: r.n, x: (V.nodeXY(r.a[0]) + V.nodeXY(r.b[0])) / 2, y: (V.nodeXY(r.a[1]) + V.nodeXY(r.b[1])) / 2, v: r.a[0] === r.b[0] }; });
  var SEUILS = [100, 130, 155]; // km/h : bronze, argent, or
  function medailleRadar(v) { return v >= SEUILS[2] ? 'or' : v >= SEUILS[1] ? 'argent' : v >= SEUILS[0] ? 'bronze' : null; }
  /** @param {Partie} st @param {number} dt */
  function stepRadars(st, dt) {
    if (!V.a('radars')) return;
    var pl = st.player, c = pl.car && st.rt.playerCar; pl.radT = Math.max(0, (pl.radT || 0) - dt);
    if (!c || pl.radT > 0 || c.h > 0 || V.CARS[c.type].boat || Math.abs(c.v) < 60) return;
    for (var i = 0; i < RADARS.length; i++) {
      var r = RADARS[i]; if (Math.abs(c.x - r.x) > 45 || Math.abs(c.y - r.y) > 45) continue;
      pl.radT = 3; var v = kmh(c.v), av = st.vie.radars[i] || 0, m0 = MED.indexOf(medailleRadar(av)), m1 = MED.indexOf(medailleRadar(v)), gain = 0;
      for (var m = m0 + 1; m <= m1; m++) gain += [150, 350, 800][m];
      if (v > av) st.vie.radars[i] = v; if (gain) { st.money.propre += gain; E.addXP(st, 40); }
      emit(st, 'radar', { i: i, n: r.n, v: v, medal: MED[m1] || null, rec: v > av, gain: gain, x: r.x, y: r.y });
      if (st.job && st.job.k === 'radars') st.job.fl[i] = Math.max(st.job.fl[i] || 0, v);
      return;
    }
  }
  ME.radars = {
    grace: 12,
    debut: function (st, act, j) {
      var c = st.player.car && st.rt.playerCar; if (!c || V.CARS[c.type].boat || V.CARS[c.type].vol) return 'Monte dans une voiture';
      j.time = 170; j.fl = {}; return null;
    },
    pas: function (st, act, j, dt, o) {
      j.time -= dt; var best = null, bd = 1e9, n = 0, tot = 0;
      RADARS.forEach(function (r) { if (j.fl[r.i]) { n++; tot += j.fl[r.i]; return; } var d = dist(r, o.pp); if (d < bd) { bd = d; best = r; } });
      j.n = n; j.moy = tot / RADARS.length; if (!best || j.time <= 0) { classer(st, act, j, j.moy, medaillePlus(act, j.moy)); return X.jobEnd(st, n > 0, 'Les radars sont en surchauffe.'); }
      j.tgt = { x: best.x, y: best.y };
    },
    texte: function (j, act) { return { title: act.n + ' · ' + (j.n || 0) + '/6', text: 'Passe à fond devant le radar · moyenne ' + Math.round(j.moy || 0) + ' km/h · ' + Math.max(0, Math.ceil(j.time)) + ' s' }; }
  };

  /* ================= rencontres de rue ================= */
  /* r = { k, t, e: étape, x, y: repère, n: titre, txt, ped, car, objs: [{k, x, y, h}], tl: secondes restantes } */
  /** @param {Partie} st */
  function gagner(st, r, propre, xp, txt) {
    if (propre) st.money.propre += propre; E.addXP(st, xp || 40);
    st.vie.vus[r.k] = (st.vie.vus[r.k] || 0) + 1;
    emit(st, 'rencOk', { k: r.k, n: RENC[r.k].n, text: txt, gain: propre || 0, x: r.x, y: r.y }); finRenc(st, r);
  }
  /** @param {Partie} st @param {any} r @param {string=} txt */
  function rater(st, r, txt) { emit(st, 'rencFail', { k: r.k, n: RENC[r.k].n, text: txt || '' }); finRenc(st, r); }
  /** @param {Partie} st */
  function finRenc(st, r) {
    var p = r.ped && O.findPed(st, r.ped), c = r.car && O.findCar(st, r.car);
    if (p) { p.keep = false; p.renc = null; p.ami = false; if (p.mode !== 'ko') p.mode = 'return'; }
    if (c) { c.keep = false; if (c.drv === 'racer') { c.drv = 'npc'; O.renav(c); c.cruise = 110; } }
    st.rt.renc = null; st.vie.rencT = 60 + R(st) * 60;
  }
  /** @param {Partie} st */
  function passant(st, r, x, y, o) { var p = V.makePed(st, 'civ', x, y, { mode: 'pose', keep: true, ami: true, renc: r.k }); p.vx = p.vy = 0; for (var k in o || {}) p[k] = o[k]; r.ped = p.id; r.x = p.x; r.y = p.y; return p; }
  /** @param {Partie} st */
  function lieuPour(st, x, y, a, b) {
    var L = V.city().places.filter(function (p) { var d = Math.hypot(p.door.x - x, p.door.y - y); return d > a && d < b; });
    return L.length ? au(st, L) : null;
  }
  var RENC = {
    voleur: {
      n: 'Au voleur !',
      debut: function (st, r, q) {
        var o = au(st, ['le sac d’une mamie', 'une baguette encore chaude', 'le trombone de la fanfare', 'un parasol', 'la perruque du maire', 'trois kilos de moules']);
        var p = O.ringPoint(st, q.x, q.y, 260, 520), n = V.ringNearest(p.x, p.y);
        passant(st, r, p.x, p.y, { ami: false, col: '#22222C', hp: 40, maxhp: 40, geste: 'sac' }); r.b = [n.bx, n.by, n.s]; r.o = o; r.txt = 'Un voleur a pris ' + o + ' ! Rattrape-le.'; r.max = 60; return true;
      },
      pas: function (st, r, dt) {
        var p = O.findPed(st, r.ped); if (!p) return rater(st, r, 'Le voleur a disparu.');
        r.x = p.x; r.y = p.y; var d = O.minDist(st, p.x, p.y);
        if (p.mode === 'ko' || p.hp < p.maxhp || (r.e && d < 27)) return gagner(st, r, 180 + arr(R(st) * 120), 60, au(st, ['Tu rends ' + r.o + '. On t’offre une médaille en chocolat, déjà croquée.', 'Récupéré ! Le voleur jure qu’il « gardait » ' + r.o + '.', 'Bravo ! La foule applaudit. Enfin, un monsieur.']));
        if (!r.e && d < 330) { r.e = 1; r.t = 0; }
        if (!r.e || p.mode === 'etourdi') return;
        p.mode = 'pose'; r.dir = r.dir || (R(st) < 0.5 ? 1 : -1); r.b[2] += r.dir * 152 * (p.colle > 0 ? 0.5 : 1) * dt;
        var g = V.ringPos(r.b[0], r.b[1], r.b[2]); p.a = Math.atan2(g.y - p.y, g.x - p.x); p.vx = Math.cos(p.a) * 152; p.vy = Math.sin(p.a) * 152; p.x = g.x; p.y = g.y; p.t += dt; if (p.colle > 0) p.colle -= dt;
        r.tl = 40 - r.t; if (r.tl <= 0) return rater(st, r, 'Le voleur s’est évaporé. Avec ' + r.o + '.');
      }
    },
    touriste: {
      n: 'Touriste perdu',
      debut: function (st, r, q) {
        var p = O.ringPoint(st, q.x, q.y, 200, 480), l = lieuPour(st, p.x, p.y, 420, 1100); if (!l) return false;
        passant(st, r, p.x, p.y, { col: '#FF9F1C', geste: 'plan' }); r.l = l.name; r.d = { x: l.door.x, y: l.door.y }; r.txt = 'Un touriste tient sa carte à l’envers. Va lui parler.'; r.max = 70; return true;
      },
      pas: function (st, r, dt) {
        var p = O.findPed(st, r.ped), q = pres(st, r.bord ? r.d : p || r.d);
        if (!r.e) { if (!p) return rater(st, r); r.x = p.x; r.y = p.y; if (dist(q, p) < (q.car ? 80 : 46)) { r.e = 1; r.t = 0; r.txt = 'Accompagne-le : ' + r.l + '.'; emit(st, 'rencDit', { text: '« ' + au(st, ['Où est la tour Eiffel ?', 'Je cherche la plage. Ou la montagne. Je sais plus.', 'Mon guide date de 1974, vous croyez que ça a changé ?', 'On m’a dit de tourner à gauche. En mars.']) + ' »' }); } return; }
        r.tl = 150 - r.t; r.x = r.d.x; r.y = r.d.y; if (r.tl <= 0) return rater(st, r, 'Le touriste a trouvé tout seul. Dans une autre ville.');
        if (p && !r.bord) {
          var dq = dist(q, p); p.mode = 'pose';
          if (q.car && dq < 95) { p.dead = true; r.ped = 0; r.bord = true; r.txt = 'Touriste à bord : ' + r.l + '.'; }
          else if (dq > 46) { var v = dq > 200 ? 215 : 150; p.a = Math.atan2(q.y - p.y, q.x - p.x); p.vx = Math.cos(p.a) * v; p.vy = Math.sin(p.a) * v; var o = V.pushOut(p.x + p.vx * dt, p.y + p.vy * dt, 7); if (dq > 520) o = V.pushOut(q.x + 30, q.y + 30, 8); p.x = o.x; p.y = o.y; p.t += dt; }
          else { p.vx = p.vy = 0; }
        }
        if (O.minDist(st, r.d.x, r.d.y) < 95) gagner(st, r, 140, 60, au(st, ['« Merci ! Vous êtes plus fiable que ma boussole. »', 'Il te paie en pièces de trois pays différents.', '« C’est plus petit que sur la photo. » Pourboire quand même.']));
      }
    },
    defi: {
      n: 'Course improvisée', auto: true,
      debut: function (st, r, q) {
        if (!q.car || q.mer) return false;
        var l = O.laneNear(st, q.x, q.y, 130, 420); if (!l) return false;
        var c = V.makeCar(st, au(st, ['sport', 'muscle', 'moto']), l.x, l.y, l.a, 'racer', { keep: true, col: '#5EF0FF' }); r.car = c.id; r.x = c.x; r.y = c.y;
        r.txt = 'Un pilote fait vrombir son moteur. Arrête-toi à côté pour le défier.'; r.max = 45; return true;
      },
      pas: function (st, r, dt) {
        var c = O.findCar(st, r.car); if (!c || c.hp <= 0) return rater(st, r, 'Ton rival n’a plus de voiture.');
        var q = pres(st, c);
        if (!r.e) { V.drive(c, 0, 0, true, dt); r.x = c.x; r.y = c.y; if (q.car && dist(q, c) < 95) { r.e = 1; r.t = 0; var n = null; for (var k = 0; k < 30 && !n; k++) { var i = Math.floor(R(st) * 9), j = Math.floor(R(st) * 9), d0 = Math.abs(V.nodeXY(i) - c.x) + Math.abs(V.nodeXY(j) - c.y); if (d0 > 1100 && d0 < 2100) n = [i, j]; } n = n || [4, 4]; r.d = { x: V.nodeXY(n[0]), y: V.nodeXY(n[1]) }; r.o = { pts: routeRues(c.x, c.y, [], r.d.x, r.d.y) }; } return; }
        r.x = r.d.x; r.y = r.d.y;
        if (r.t < 3) { V.drive(c, 0, 0, true, dt); r.txt = 'Départ dans ' + Math.ceil(3 - r.t) + '…'; return; }
        r.txt = 'Premier au carrefour marqué !'; r.tl = 90 - r.t;
        if (suivre(st, c, r.o, V.CARS[c.type].v * 0.66, dt)) return rater(st, r, 'Battu ! Il te fait un signe. Pas très poli.');
        if (O.minDist(st, r.d.x, r.d.y) < 100) return gagner(st, r, 400, 90, au(st, ['Gagné ! « C’est la faute de mes pneus. »', 'Victoire ! Il prétend qu’il ne savait pas que c’était une course.']));
        if (r.tl <= 0) return rater(st, r, 'Trop long : le rival est parti dîner.');
      }
    },
    colis: {
      n: 'Colis tombé du camion',
      debut: function (st, r, q) {
        var l = O.laneNear(st, q.x, q.y, 220, 560); if (!l) return false;
        r.objs = []; for (var i = 0; i < 4; i++) { var o = V.pushOut(l.x + Math.cos(l.a) * (i * 58 - 87) + (R(st) - 0.5) * 24, l.y + Math.sin(l.a) * (i * 58 - 87) + (R(st) - 0.5) * 24, 9); r.objs.push({ k: 'colis', x: arr(o.x), y: arr(o.y), h: 0 }); }
        r.x = l.x; r.y = l.y; r.txt = 'Des colis sont tombés d’un camion. Ramasse-les !'; r.max = 60; return true;
      },
      pas: function (st, r) {
        var n = 0, best = null, bd = 1e9;
        r.objs.forEach(function (o) { if (o.pris) return; if (O.minDist(st, o.x, o.y) < 36) { o.pris = 1; r.e = 1; st.money.propre += 45; emit(st, 'ramasse', { k: 'colis', x: o.x, y: o.y, gain: 45 }); return; } n++; var d = O.minDist(st, o.x, o.y); if (d < bd) { bd = d; best = o; } });
        if (!n) return gagner(st, r, 160, 60, 'Contenu : ' + au(st, ['400 paires de chaussettes gauches.', 'des calendriers de l’année dernière.', 'une statue de toi. Bizarre.', 'des canards en plastique, très bien rangés.', 'un mode d’emploi. Juste le mode d’emploi.']));
        r.x = best.x; r.y = best.y; if (r.e) { r.tl = (r.tl0 = r.tl0 || r.t + 45) - r.t; if (r.tl <= 0) rater(st, r, 'Les mouettes ont pris le reste.'); }
      }
    },
    livreur: {
      n: 'Livreur en panne',
      debut: function (st, r, q) {
        var p = O.ringPoint(st, q.x, q.y, 220, 500); passant(st, r, p.x, p.y, { col: '#E63946', geste: 'appelle' });
        var d = O.ringPoint(st, p.x, p.y, 560, 1050); r.d = { x: arr(d.x), y: arr(d.y) };
        r.txt = 'Un livreur est en panne de scooter. Va l’aider.'; r.max = 70; return true;
      },
      pas: function (st, r) {
        var p = O.findPed(st, r.ped), q = p && pres(st, p);
        if (!r.e) { if (!p) return rater(st, r); if (dist(q, p) < (q.car ? 80 : 46)) { r.e = 1; r.t = 0; r.lim = arr(dist(p, r.d) / 105 + 18); r.txt = 'Livre sa commande à sa place !'; emit(st, 'rencDit', { text: '« Mon scooter fait un bruit de mouette. Tu peux livrer ça ? C’est une soupe. »' }); } return; }
        r.x = r.d.x; r.y = r.d.y; r.tl = r.lim - r.t; if (r.tl <= 0) return rater(st, r, 'Trop tard. La soupe est devenue un gaspacho.');
        if (O.minDist(st, r.d.x, r.d.y) < 60) gagner(st, r, 190 + arr(Math.max(0, r.tl) * 3), 70, au(st, ['Livré ! Le client voulait une pizza, mais il est poli.', 'Livré ! Il ne reste presque pas de soupe. Presque.', 'Cinq étoiles, et un cœur maladroit.']));
      }
    },
    artiste: {
      n: 'Artiste de rue',
      debut: function (st, r, q) {
        var p = O.ringPoint(st, q.x, q.y, 180, 440); r.v = au(st, ['guitare', 'mime', 'jongle']);
        passant(st, r, p.x, p.y, { col: r.v === 'mime' ? '#F4F4F8' : '#8338EC', geste: r.v });
        r.txt = r.v === 'mime' ? 'Un mime te fixe. Approche-toi… et ne bouge plus.' : 'Un artiste joue dans la rue. Arrête-toi pour l’écouter.'; r.f = 0; r.max = 70; return true;
      },
      pas: function (st, r, dt) {
        var p = O.findPed(st, r.ped); if (!p) return rater(st, r); var q = pres(st, p), bouge = r.px != null && Math.hypot(q.x - r.px, q.y - r.py) > 30 * dt; r.px = q.x; r.py = q.y; p.t += dt;
        if (dist(q, p) < 95 && !q.car && !(r.v === 'mime' && bouge)) { r.f += dt; r.e = 1; r.txt = (r.v === 'mime' ? 'Tu es enfermé dans une boîte invisible. Ne bouge plus' : 'Profite du spectacle') + ' · ' + Math.round(r.f / 4 * 100) + ' %'; }
        else if (r.v === 'mime') r.f = 0;
        if (r.f >= 4) { st.player.hp = E.maxHp(st); gagner(st, r, 40, 110, { guitare: 'Belle chanson ! Trois accords, quatre fausses notes, santé au maximum.', mime: 'Le mime te libère avec une clé invisible. Garde-la précieusement.', jongle: 'Il jonglait avec tes clés. Il te les rend, avec un bonus.' }[r.v]); }
      }
    },
    ballon: {
      n: 'Ballon envolé',
      debut: function (st, r, q) {
        var p = O.ringPoint(st, q.x, q.y, 220, 460); passant(st, r, p.x, p.y, { col: '#5BC0EB', geste: 'appelle', petit: true });
        r.objs = [{ k: 'ballon', x: p.x, y: p.y, h: 26 }]; r.a = R(st) * 6.28; r.txt = 'Le ballon d’un enfant s’envole. Attrape-le !'; r.max = 60; return true;
      },
      pas: function (st, r, dt) {
        var o = r.objs[0], d = O.minDist(st, o.x, o.y); if (!r.e && d < 380) { r.e = 1; r.t = 0; }
        r.x = o.x; r.y = o.y;
        if (r.e) {
          r.tl = 32 - r.t; if (r.tl <= 0) return rater(st, r, 'Le ballon est parti voir la lune.');
          var x = o.x + Math.cos(r.a) * 62 * dt, y = o.y + Math.sin(r.a) * 62 * dt; r.a += Math.sin(r.t * 1.3) * dt * 0.9;
          if (O.free(x, y)) { o.x = x; o.y = y; } else r.a += 1.7;
          o.h = 24 + Math.sin(r.t * 2) * 6;
          if (d < 34) gagner(st, r, 60, 80, au(st, ['L’enfant te remercie et t’offre un bonbon tiède.', '« T’es mon deuxième héros. » Le premier est un camion.']));
        }
      }
    },
    mouette: {
      n: 'Mouette voleuse',
      debut: function (st, r, q) {
        var p = O.ringPoint(st, q.x, q.y, 200, 420); r.objs = [{ k: 'mouette', x: p.x, y: p.y, h: 0 }]; r.x = p.x; r.y = p.y; r.o = au(st, ['un cornet de frites', 'une montre', 'le dentier d’un notaire', 'des clés de voiture']); r.c = 0;
        r.txt = 'Une mouette a volé ' + r.o + ' ! Fais-la lâcher prise.'; r.max = 60; return true;
      },
      pas: function (st, r, dt) {
        var o = r.objs[0];
        if (r.vers) { // en vol vers son prochain perchoir
          r.u += dt / 1.6; var u = Math.min(1, r.u); o.x = r.de[0] + (r.vers[0] - r.de[0]) * u; o.y = r.de[1] + (r.vers[1] - r.de[1]) * u; o.h = Math.sin(u * Math.PI) * 110; if (u >= 1) r.vers = null;
        } else if (O.minDist(st, o.x, o.y) < 62) {
          r.c++; r.e = 1; if (r.c >= 3) { r.x = o.x; r.y = o.y; return gagner(st, r, 170, 70, 'La mouette lâche ' + r.o + ' et te traite de tous les noms. En mouette.'); }
          var p = O.ringPoint(st, o.x, o.y, 190, 330); r.de = [o.x, o.y]; r.vers = [p.x, p.y]; r.u = 0; r.txt = 'Elle s’épuise ! ' + r.c + '/3'; emit(st, 'mouette', { x: o.x, y: o.y });
        }
        r.x = o.x; r.y = o.y; if (r.e) { r.tl = (r.tl0 = r.tl0 || r.t + 50) - r.t; if (r.tl <= 0) rater(st, r, 'La mouette a tout mangé.'); }
      }
    }
  };
  /** @param {Partie} st */
  function pres(st, p) { var b = null, bd = 1e9; V.anchors(st).forEach(function (q) { var d = dist(q, p); if (d < bd) { bd = d; b = q; } }); return b || V.playerPos(st); }
  /* Aucune rencontre pendant une mission, un contrat, une activité, une descente, une guerre ou une poursuite. */
  /** @param {Partie} st */
  function libre(st) {
    if (!st.tuto.done || (st.story && st.story.active) || (st.turf && (st.turf.war || st.turf.atk && st.turf.atk.spawned)) || (st.raid && (st.raid.spawned || st.raid.td))) return false;
    if (st.job || (st.missions && st.missions.active)) return false;
    if (st.coop) for (var id in st.coop.players) { var p = st.coop.players[id]; if (p.online && id !== st.coop.cur && p.s && (p.s.job || p.s.missions && p.s.missions.active)) return false; }
    return true;
  }
  /** @param {Partie} st */
  function lancerRenc(st, k, q) {
    if (st.rt.renc) return false;
    q = q || au(st, V.anchors(st).filter(function (o) { return !o.dedans; })); if (!q) return false;
    var r = { k: k, t: 0, e: 0, x: q.x, y: q.y, n: RENC[k].n, txt: '', tl: null };
    if (!RENC[k].debut(st, r, q)) return false;
    st.rt.renc = r; emit(st, 'renc', { k: k, n: r.n, text: r.txt, x: r.x, y: r.y });
    return true;
  }
  /** @param {Partie} st @param {number} dt */
  function stepRenc(st, dt) {
    if (!V.a('rencontres')) return;
    var r = st.rt.renc, ok = libre(st);
    if (r) {
      if (!ok) { finRenc(st, r); return; } // une mission commence : la rue se fait oublier
      r.t += dt; if (!r.e && (r.t > r.max || O.minDist(st, r.x, r.y) > 1300)) { finRenc(st, r); return; }
      RENC[r.k].pas(st, r, dt); return;
    }
    if (!ok || st.wanted.lvl > 0) return;
    st.vie.rencT -= dt; if (st.vie.rencT > 0) return;
    st.vie.rencT = 60 + R(st) * 60;
    var L = V.anchors(st).filter(function (o) { return !o.dedans && !o.mer; }); if (!L.length) { st.vie.rencT = 12; return; }
    var q = au(st, L), ks = Object.keys(RENC).filter(function (k) { return k !== st.vie.der; });
    if (q.car && !q.mer && st.vie.der !== 'defi') ks.push('defi', 'defi');
    var k = au(st, ks); if (lancerRenc(st, k, q)) st.vie.der = k; else st.vie.rencT = 6;
  }

  /* ================= succès ================= */
  function cpt(k, but) { return function (st) { return [st.vie.n[k] || 0, but]; }; }
  function fait(id) { return function (st) { return [st.story.done.indexOf(id) >= 0 ? 1 : 0, 1]; }; }
  function medal(id, min) { return function (st) { return [({ or: 3, argent: 2, bronze: 1 }[st.side.medals[id]] || 0) >= min ? 1 : 0, 1]; }; }
  function flagFin(c) { return function (st) { return [st.story.flags.fins && st.story.flags.fins[c] ? 1 : 0, 1]; }; }
  var SUCCES = [
    { id: 'bienvenue', n: 'Fraîchement débarqué', d: 'Réussis ta première mission.', v: fait('a1m1') },
    { id: 'diamant', n: 'Verre bleu, idées claires', d: 'Réussis le Casse du Diamant Bleu.', v: fait('a2h') },
    { id: 'coffre', n: 'Imprenable, disait-il', d: 'Vide le coffre du Baron.', v: fait('a3h') },
    { id: 'fanfare', n: 'Solo de tuba', d: 'Termine l’acte IV.', v: fait('a4m7') },
    { id: 'lagune', n: 'Les pieds dans l’eau', d: 'Sauve la lagune (première fin).', v: flagFin('lagune'), s: true },
    { id: 'beton', n: 'Cœur de béton', d: 'Coule le Bouchon (deuxième fin).', v: flagFin('parpaing'), s: true },
    { id: 'or10', n: 'Chasseur de billets', d: 'Trouve 10 billets dorés.', v: function (st) { return [st.side.gold.length, 10]; } },
    { id: 'or24', n: 'Portefeuille plaqué or', d: 'Trouve les 24 billets dorés.', v: function (st) { return [st.side.gold.length, 24]; } },
    { id: 'taxi', n: 'Bavard professionnel', d: 'Transporte 15 clients en taxi.', v: function (st) { return [st.side.taxi, 15]; } },
    { id: 'pizzas', n: 'Sans ananas', d: 'Livre 40 pizzas.', v: function (st) { return [st.side.pizzas, 40]; } },
    { id: 'courses', n: 'Pied au plancher', d: 'Décroche l’or dans les 4 courses.', v: function (st) { return [['r0', 'r1', 'r2', 'r3'].filter(function (r) { return st.side.medals[r] === 'or'; }).length, 4]; } },
    { id: 'garde', n: 'Docteur Klaxon', d: 'Médaille d’or à SOS Bobos.', v: medal('ambulance', 3) },
    { id: 'four', n: 'Pizza volante', d: 'Médaille d’or au Four à roulettes.', v: medal('four', 3) },
    { id: 'gomme', n: 'Odeur de caoutchouc', d: 'Médaille d’or à Gomme brûlée.', v: medal('derapage', 3) },
    { id: 'treuil', n: 'La main au treuil', d: 'Médaille d’argent ou mieux au Dépannage Ribaud.', v: medal('remorquage', 2) },
    { id: 'flash', n: 'Photogénique', d: 'Fais flasher les 6 radars à plus de 100 km/h.', v: function (st) { return [RADARS.filter(function (r) { return (st.vie.radars[r.i] || 0) >= SEUILS[0]; }).length, 6]; } },
    { id: 'radaror', n: 'Trop vite pour la photo', d: 'Dépasse 155 km/h devant 3 radars.', v: function (st) { return [RADARS.filter(function (r) { return (st.vie.radars[r.i] || 0) >= SEUILS[2]; }).length, 3]; } },
    { id: 'voisin', n: 'Bon voisin', d: 'Réussis 5 rencontres de rue.', v: cpt('renc', 5) },
    { id: 'figure', n: 'Figure du quartier', d: 'Réussis 25 rencontres de rue.', v: cpt('renc', 25) },
    { id: 'curieux', n: 'La rue est un théâtre', d: 'Réussis chaque type de rencontre.', v: function (st) { return [Object.keys(RENC).filter(function (k) { return st.vie.vus[k]; }).length, Object.keys(RENC).length]; } },
    { id: 'savon', n: 'Savonnette', d: 'Évite 15 coups ou tirs grâce à la roulade.', v: cpt('esq', 15) },
    { id: 'fete', n: 'C’est la fête', d: 'Mets 10 adversaires K.O. au lance-confettis.', v: cpt('cf', 10) },
    { id: 'plop', n: 'Plop', d: 'Colle 20 ventouses.', v: cpt('vent', 20) },
    { id: 'tole', n: 'Carrossier inversé', d: 'Casse une voiture à la main.', v: cpt('tole', 1) },
    { id: 'anguille', n: 'Anguille', d: 'Sème la police après avoir atteint 5 étoiles.', v: cpt('ang', 1) },
    { id: 'fort', n: 'Fort Laguna', d: 'Repousse 3 descentes de police.', v: cpt('desc', 3) },
    { id: 'plouf', n: 'Plouf', d: 'Fais-toi repêcher en mer.', v: cpt('plouf', 1), s: true },
    { id: 'proprio', n: 'Agent immobilier', d: 'Possède 5 propriétés.', v: function (st) { return [E.countProps(st), 5]; } },
    { id: 'monopole', n: 'Toute la rue', d: 'Possède les 17 propriétés.', v: function (st) { return [E.countProps(st), 17]; } },
    { id: 'million', n: 'Premier million', d: 'Atteins 1 000 000 € de fortune.', v: function (st) { return [Math.min(1e6, X.netWorth(st)), 1e6]; } },
    { id: 'quartiers', n: 'Roi des cinq quartiers', d: 'Contrôle toute la ville.', v: function (st) { var n = 0; for (var d in st.turf.d) if (st.turf.d[d].g === 'joueur') n++; return [n, 5]; } },
    { id: 'gout', n: 'Goût discutable', d: 'Installe toute la décoration de la villa.', v: function (st) { return [st.decor.items.length, X.DECOR.length]; } },
    { id: 'garage6', n: 'Collection complète', d: 'Remplis les 6 places de ton garage.', v: function (st) { return [st.garage.cars.length, 6]; } },
    { id: 'niv25', n: 'Une légende locale', d: 'Atteins la réputation 25.', v: function (st) { return [st.level, 25]; } }
  ];
  var SU = {}; SUCCES.forEach(function (s) { SU[s.id] = s; });
  /** @param {Partie} st */
  function nbSucces(st) { var n = 0; SUCCES.forEach(function (s) { if (st.vie.succes[s.id]) n++; }); return n; }
  /** @param {Partie} st */
  function verifier(st) {
    for (var i = 0; i < SUCCES.length; i++) {
      var s = SUCCES[i]; if (st.vie.succes[s.id]) continue;
      var v = s.v(st); if (v[0] < v[1]) continue;
      st.vie.succes[s.id] = st.day || 1; st.money.propre += 500; E.addXP(st, 80);
      emit(st, 'succes', { id: s.id, n: s.n, d: s.d, total: SUCCES.length, fait: nbSucces(st) });
      return; // un à la fois, pour laisser le temps de lire
    }
  }
  /** @param {Partie} st */
  function plus(st, k) { st.vie.n[k] = (st.vie.n[k] || 0) + 1; }
  /* Appelé par BetonCore.emit pour chaque événement de la simulation. */
  /** @param {Partie} st */
  function note(st, type, d) {
    switch (type) {
      case 'esquiveOk': plus(st, 'esq'); break;
      case 'koConfettis': plus(st, 'cf'); break;
      case 'ventouse': plus(st, 'vent'); break;
      case 'carHit': if (d.hp <= 0) plus(st, 'tole'); break;
      case 'stars': if (d.up && d.n >= 5) st.vie.cinq = 1; break;
      case 'clear': if (st.vie.cinq) plus(st, 'ang'); st.vie.cinq = 0; break;
      case 'busted': case 'wasted': st.vie.cinq = 0; break;
      case 'raidWon': plus(st, 'desc'); break;
      case 'repeche': plus(st, 'plouf'); break;
      case 'rencOk': plus(st, 'renc'); break;
      case 'photo': plus(st, 'photo'); break;
    }
  }
  /** @param {Partie} st */
  function progression(st) { return [['Succès', nbSucces(st), SUCCES.length, 14]]; }

  /* ================= état et pas ================= */
  /** @param {Partie} st */
  function init(st) { st.vie = { rng: (st.seed * 13 + 71) | 0, rencT: 75, n: {}, succes: {}, radars: {}, vus: {}, cinq: 0, der: null }; }
  /** @param {Partie} st */
  function afterLoad(st) {
    if (!st.vie) init(st);
    var f = /** @type {any} */ ({}); f.seed = st.seed || 1; init(f); for (var k in f.vie) if (st.vie[k] === undefined) st.vie[k] = f.vie[k];
    if (st.story && st.story.done.indexOf('a5m1') >= 0 && !st.story.flags.camp) st.story.flags.camp = 'lagune';
    if (st.player.roule) st.player.roule = 0;
    if (st.vie.pro) { delete st.vie.pro; st.waypoint = null; } // la voiture d'échauffement n'a pas survécu au rechargement
  }
  /** @param {Partie} st @param {number} dt */
  function step(st, dt) {
    if (!st.vie) init(st);
    stepRenc(st, dt);
    if (st.story && st.story.flags.fin === 'parpaing') st.money.propre += 3 * dt; // tickets de parking (surtout les tiens)
    st.rt.sucT = (st.rt.sucT == null ? 2 : st.rt.sucT) - dt; if (st.rt.sucT <= 0) { st.rt.sucT = 1.5; verifier(st); }
  }
  /** @param {Partie} st @param {number} dt */
  function stepMe(st, dt) {
    if (!st.vie) init(st); if (!st.rt.inside) stepRadars(st, dt); if (st.vie.pro) stepPro(st, dt);
    if (!st.tuto.done) finTuto(st);
    avionPromis(st);
    if (st.vie.debut) { if (st.story.done.indexOf('a1m2') >= 0 || st.level >= 6) delete st.vie.debut; else { var pl = st.story.active && st.story.active.tcar && !st.story.active.i ? 1 : 2; if (st.wanted.lvl > pl) st.wanted.lvl = pl; if (st.rt.arrest > 0) st.rt.arrest = Math.max(0, st.rt.arrest - dt / 2); if (st.wanted.lvl > 0 && !st.wanted.seen) st.wanted.unseen += dt * 1.5; } } // premières missions : deux étoiles au plus, le temps d'apprendre à conduire
  }
  /* Fin du tutoriel sans temps mort : une étoile au plus, fuite de 45 s au plus, puis la suite appelle tout de suite. */
  /** @param {Partie} st */
  function finTuto(st) {
    var k = (Core.TUTO[st.tuto.step] || {}).id; if (st.wanted.lvl > 1) st.wanted.lvl = 1;
    if (k === 'end' && st.tuto.t > 4) st.tuto.t = 99;
    if (k === 'lose' && st.tuto.t > 45) { A.clearPolice(st); A.setWanted(st, 0); }
    if (st.story && st.story.active && /^(steal|lose|end)$/.test(k)) Core.skipTutorial(st); // il a trouvé une mission tout seul
  }

  /* ================= échauffement : une voiture, un tremplin (nouvelle partie en solo) ================= */
  function L8() { return typeof BetonLarge !== 'undefined' ? BetonLarge : null; }
  function tremplin(id) { var L = L8() ? L8().RAMPES : []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  /** @param {Partie} st */
  function accueil(st) {
    var s = V.city().spawn, r = tremplin('neon'); if (!r || st.tuto.done || st.tuto.step || st.coop || dist(V.playerPos(st), s) > 60) return { ok: false };
    var c = V.makeCar(st, 'berline', s.x, s.y - 64, -Math.PI / 2, null, { keep: true, parked: true, pret: true, col: '#FFD23F' });
    st.vie.debut = 1; st.vie.pro = { i: 0, t: 0, car: c.id }; st.waypoint = { x: arr(c.x), y: arr(c.y), label: 'Ta voiture', keep: true }; emit(st, 'tuto', { step: 0 });
    return { ok: true };
  }
  /** @param {Partie} st */
  function finPro(st) { var c = st.vie.pro && O.findCar(st, st.vie.pro.car); if (c && c.drv !== 'player') c.keep = false; delete st.vie.pro; st.waypoint = null; emit(st, 'tuto', { step: st.tuto.step }); }
  /** @param {Partie} st @param {number} dt */
  function stepPro(st, dt) {
    var p = st.vie.pro, c = O.findCar(st, p.car), r = tremplin('neon'), pc = st.player.car && st.rt.playerCar, i0 = p.i; p.t += dt;
    if (st.tuto.done || st.tuto.step || !c || c.hp <= 0 || !r || p.t > (p.i ? 45 : 90)) return finPro(st);
    if (st.wanted.lvl > 0) A.setWanted(st, 0);
    if (p.i === 2) { if (p.t > 1.6) finPro(st); return; }
    if (pc && (pc.h > 5 || r.y - pc.y > 60 && Math.abs(pc.x - r.x) < 200)) { p.i = 2; p.t = 0; return; }
    p.i = pc ? 1 : 0; if (p.i !== i0) { p.t = 0; emit(st, 'tuto', { step: 0 }); }
    var b = pc ? r : c; st.waypoint = { x: arr(b.x), y: arr(b.y), label: pc ? 'Tremplin' : 'Ta voiture', keep: true };
    if (pc && Math.abs(pc.v) > 40) st.rt.peds.forEach(function (q) { // les passants s'écartent de la piste d'élan
      var av = (q.x - pc.x) * Math.cos(pc.a) + (q.y - pc.y) * Math.sin(pc.a), la = -(q.x - pc.x) * Math.sin(pc.a) + (q.y - pc.y) * Math.cos(pc.a);
      if (q.kind !== 'civ' || q.keep || q.mode === 'ko' || av < 0 || av > 190 || Math.abs(la) > 26) return; var k = la > 0 ? 1 : -1; q.mode = 'dodge'; q.fear = 0.5; q.vx = -Math.sin(pc.a) * k * 230; q.vy = Math.cos(pc.a) * k * 230;
    });
  }

  /* ================= fil conducteur : toujours une chose à faire, jamais imposée ================= */
  function surIle(q) { return q.x > (V.W + 14) * T; }
  /* Découvertes proposées par un appel (une seule fois) puis, quand l'histoire attend un niveau, par le GPS. */
  var ESSAIS = [
    { id: 'friperie', qui: 'mama', n: 'La friperie des docks', dit: 'Ce blouson, sérieusement ? La friperie des docks habille même les cas désespérés.', s: 'Change de tête et de tenue', quand: function (st) { return st.story.done.indexOf('a1m1') >= 0; }, fait: function (st) { return !!st.vie.vus.friperie || !!(st.garde && st.garde.a.length); }, lieu: function () { return typeof BetonScene !== 'undefined' ? BetonScene.boutique() : null; } },
    { id: 'tremplin', qui: 'ribaud', n: 'Douze tremplins', dit: 'La ville cache douze tremplins, gamin. Prends de l’élan, je fournis les pansements.', s: 'Saute le plus loin possible', quand: function (st) { return st.level >= 2; }, fait: function (st) { return !st.large || Object.keys(st.large.sauts || {}).length > 0; }, lieu: function (st) { return proche(st, L8() ? L8().RAMPES.filter(function (r) { return !surIle(r); }) : []); } },
    { id: 'r0', qui: 'ribaud', n: 'Sprint du Centre', dit: 'Le Sprint du Centre cherche un pilote. Enfin, une victime. Viens leur montrer.', s: 'Course de rue, au volant', quand: function (st) { return st.story.done.indexOf('a1m2') >= 0; }, fait: function (st) { return !!st.side.best.r0; }, lieu: function () { return X.pos(X.AM.r0.start); } },
    { id: 'vol', qui: 'zinc', n: 'Le petit avion du ponton', dit: 'Ici Zinc, sur l’île Bigorne ! Un petit avion t’attend au bout du ponton. Il vole. En général.', s: 'Décolle : gaz à fond, tout droit', quand: function (st) { return st.level >= 3 && !!L8(); }, fait: function (st) { return !st.large || st.large.vols > 0 || st.story.done.indexOf('il1') >= 0; }, lieu: function (st) { return engin(st); } }
  ];
  /** @param {Partie} st */
  function proche(st, L) { var p = V.playerPos(st), b = null, bd = 1e9; L.forEach(function (q) { var d = dist(p, q); if (d < bd) { bd = d; b = q; } }); return b; }
  /* L'avion annoncé par le GPS est toujours là, même quand on arrive tout près d'un coup (réveil, chargement). */
  /** @param {Partie} st */
  function avionPromis(st) {
    if (!V.a('large')) return;
    var w = st.waypoint, q = w && (w.y < 0 || w.x > V.W * T) ? engin(st) : null; if (!q || Math.abs(q.x - w.x) > 40 || Math.abs(q.y - w.y) > 40 || dist(V.playerPos(st), q) > 420) return;
    for (var i = 0; i < st.rt.cars.length; i++) if (st.rt.cars[i].spot === q.id) return;
    st.rt.ileNeuve = true;
  }
  /** @param {Partie} st */
  function engin(st) { return proche(st, L8() ? L8().SPOTS.filter(function (q) { return q.t === 'libellule' && !surIle(q); }) : []); }
  /** @param {Partie} st */
  function dejaFait(st, a) { return a.k === 'taxi' ? st.side.taxi > 0 : a.k === 'coursier' ? st.side.pizzas > 0 : !!st.side.best[a.id]; }
  /* Prochaine chose à faire { id, t, s, x, y } : mission prête, sinon découverte, sinon petit boulot jamais essayé. Ne modifie rien. */
  /** @param {Partie} st */
  function guide(st, avant) {
    if (!st.tuto.done || !st.story) return null; var p = V.playerPos(st), m = X.availableStories(st)[0], q, i, e;
    if (m) {
      q = X.pos(m.at); if (!q) return null; e = st.player.car && V.CARS[st.player.car.type] || {};
      if (surIle(q) && !surIle(p) && !e.vol && !e.boat && (i = engin(st))) return { id: m.id + '-vol', t: m.n, s: 'Prends l’avion du ponton pour l’île Bigorne', x: i.x, y: i.y };
      return { id: m.id, t: m.n, s: 'Rejoins ' + X.CAST[m.who].n, x: q.x, y: q.y };
    }
    for (i = 0; i < ESSAIS.length && V.ici(); i++) { e = ESSAIS[i]; if (!e.fait(st) && e.quand(st) && (q = e.lieu(st))) return { id: e.id, t: e.n, s: e.s, x: q.x, y: q.y }; }
    var L = X.activites().filter(function (a) { return st.level >= a.lvl && !a.boat && !dejaFait(st, a) && surIle(X.pos(a.start)) === surIle(p); }), n = X.nextStory(st), b = null, bd = 1e9;
    L.forEach(function (a) { var z = X.pos(a.start), d = a.id === avant ? 0 : dist(z, p); if (d < bd) { bd = d; b = { id: a.id, t: a.n, s: n && st.level < n.lvl ? 'Gagne de la réputation : niveau ' + n.lvl + ' pour la suite' : 'Nouvelle activité', x: z.x, y: z.y }; } });
    return b;
  }
  /* Appel à passer maintenant, ou null. */
  /** @param {Partie} st */
  function appel(st) {
    if (!libre(st) || st.wanted.lvl > 0 || st.rt.renc) return null; var a = st.vie.appels || {}, m = X.availableStories(st)[0];
    if (!a.mama && !st.story.done.length) return m ? { id: 'mama', qui: 'mama', dit: 'C’est Mama. J’ai du travail pour toi, et ça paie. Suis le GPS.', suivi: true } : null;
    for (var i = 0; i < ESSAIS.length && V.ici(); i++) { var e = ESSAIS[i], q; if (!a[e.id] && !e.fait(st) && e.quand(st) && (q = e.lieu(st))) return { id: e.id, qui: e.qui, n: e.n, dit: e.dit, x: q.x, y: q.y }; }
    return null;
  }
  /** @param {Partie} st */
  function action(st, name, a) {
    if (name === 'storyChoice') return choisir(st, a.id);
    if (name === 'accueil') return accueil(st);
    if (name === 'appelVu') { st.vie.appels = st.vie.appels || {}; st.vie.appels[String(a.id).slice(0, 12)] = 1; return { ok: true }; }
    if (name === 'essaiVu') { st.vie.vus.friperie = 1; return { ok: true }; }
    if (name === 'rencAbort') { if (st.rt.renc) finRenc(st, st.rt.renc); return { ok: true }; }
    return null;
  }
  /* Version légère de la rencontre pour les invités de la coop. */
  /** @param {Partie} st */
  function rencLite(st) {
    var r = st.rt.renc; if (!r) return null;
    return { k: r.k, e: r.e, x: arr(r.x), y: arr(r.y), n: r.n, txt: r.txt, tl: r.tl == null ? null : Math.round(r.tl * 10) / 10, ped: r.ped || 0, car: r.car || 0, v: r.v || null, objs: r.objs ? r.objs.filter(function (o) { return !o.pris; }).map(function (o) { return { k: o.k, x: arr(o.x), y: arr(o.y), h: arr(o.h || 0) }; }) : null };
  }

  return {
    init: init, afterLoad: afterLoad, step: step, stepMe: stepMe, action: action, note: note, progression: progression,
    RENC: RENC, lancerRenc: lancerRenc, libre: libre, rencLite: rencLite, SUCCES: SUCCES, SU: SU, nbSucces: nbSucces, verifier: verifier,
    RADARS: RADARS, SEUILS: SEUILS, medailleRadar: medailleRadar, routeRues: routeRues, choisir: choisir, SUITE: SUITE, guide: guide, appel: appel, ESSAIS: ESSAIS
  };
})();
