/* Nuit des Relais (id: relais) — règles pures : nuit, relais, créatures, rôles, améliorations, combos, robots. Aucun DOM.
 * Le groupe tient jusqu'à l'aube autour de relais lumineux. L'attaque vise toute seule ; joystick + « Esquive » + « Compétence ».
 * Phases : 'choix' (rôles, 14 s max) → 'cd' (3 s) → 'run' (la nuit) → 'end'.
 * Niveau du groupe : tout le monde choisit 1 amélioration sur 3, pendant un ralenti de 8 s maximum (choix automatique ensuite).
 * Unités : 1 = la largeur d'un personnage. Angles : a = atan2(vx, vz) (0 = bas de l'écran, comme Party3D).
 */
(function (global) {
  'use strict';
  var STEP = 0.05, PICK_S = 14, CD_S = 3, UP_S = 8, SLOW = 0.1, PR = 0.42, SPEED = 4.3, HALO = 4, REV_S = 2.8, SELF_REV = 18;
  function r1(x) { return Math.round(x * 10) / 10; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }

  /* ================================ rôles ================================ */
  var ROLES = [
    { id: 'braise', n: 'Souffle-braise', c: '#FF7A3D', sk: 'Grand feu', d: 'Allume un brasier sous les monstres', cd: 9, hp: 100, atk: { t: 'proj', el: 'feu', dmg: 11, cd: 0.6, range: 7, sp: 13 }, up: 'Le brasier est plus large et dure 2 s de plus' },
    { id: 'huile', n: 'Verse-huile', c: '#C9A227', sk: 'Nappe d’huile', d: 'Grande flaque qui ralentit… et qui brûle', cd: 8, hp: 105, atk: { t: 'lob', el: 'huile', dmg: 10, cd: 0.7, range: 6.5, sp: 10, aoe: 1.2 }, up: 'Tu poses deux nappes à la fois' },
    { id: 'orage', n: 'Porte-orage', c: '#FFE14D', sk: 'Coup de foudre', d: 'Foudroie et étourdit 6 monstres', cd: 8.5, hp: 95, atk: { t: 'chain', el: 'foudre', dmg: 9, cd: 0.72, range: 6.2, jumps: 2 }, up: 'La foudre touche 5 monstres de plus' },
    { id: 'pluie', n: 'Arrose-lune', c: '#4DB8FF', sk: 'Averse', d: 'Mouille les monstres, soigne les amis', cd: 10, hp: 100, atk: { t: 'proj', el: 'eau', dmg: 8, cd: 0.46, range: 7, sp: 14 }, up: 'L’averse suit tes pas' },
    { id: 'tambour', n: 'Tambour de nuit', c: '#FF5FA8', sk: 'Marche forcée', d: 'Soigne et accélère tout le groupe proche', cd: 12, hp: 110, atk: { t: 'nova', el: '', dmg: 10, cd: 0.85, range: 3.4 }, up: 'L’aura dure 3 s de plus et soigne plus' },
    { id: 'rempart', n: 'Garde-rempart', c: '#7BE0A8', sk: 'Dôme', d: 'Bulle qui bloque les tirs et protège', cd: 12, hp: 150, atk: { t: 'arc', el: '', dmg: 17, cd: 0.62, range: 2.7 }, up: 'Le dôme brûle les monstres qui le touchent' },
    { id: 'guet', n: 'Œil-de-guet', c: '#B79CFF', sk: 'Dans le viseur', d: 'Marque 5 monstres : dégâts ×1,6 pour tous', cd: 9, hp: 90, atk: { t: 'proj', el: '', dmg: 20, cd: 0.8, range: 9.5, sp: 20, pierce: 1 }, up: 'Tu marques 4 monstres de plus' },
    { id: 'aimant', n: 'Attrape-lune', c: '#5FE3E3', sk: 'Puits de lune', d: 'Aspire les monstres au même endroit', cd: 10, hp: 105, atk: { t: 'boom', el: '', dmg: 9, cd: 1.0, range: 6.5, sp: 11, pierce: 99 }, up: 'Le puits explose à la fin' }
  ];
  /* ================================ améliorations (3 exemplaires au plus, sauf max) ================================ */
  var UPS = [
    { id: 'force', n: 'Bras costauds', d: 'Dégâts +20 %' }, { id: 'cadence', n: 'Doigts agiles', d: 'Tu attaques 15 % plus vite' }, { id: 'portee', n: 'Longue-vue', d: 'Portée +15 %', max: 2 },
    { id: 'multi', n: 'Double dose', d: 'Un tir en plus (ou un coup plus large)', max: 2 }, { id: 'perce', n: 'Tir traversant', d: 'Tes tirs traversent 1 monstre de plus', max: 2 }, { id: 'crit', n: 'Coup de chance', d: '12 % de coups triples' },
    { id: 'vite', n: 'Bottes légères', d: 'Tu cours 10 % plus vite' }, { id: 'vie', n: 'Gros goûter', d: 'Vie max +30, et tu te soignes' }, { id: 'regen', n: 'Tisane', d: 'Tu regagnes 1,2 vie par seconde' },
    { id: 'esquive', n: 'Pirouette', d: 'Esquive prête 25 % plus tôt', max: 2 }, { id: 'esqboum', n: 'Pirouette explosive', d: 'Ton esquive repousse et blesse', max: 2 }, { id: 'recup', n: 'Tête froide', d: 'Compétence prête 18 % plus tôt' },
    { id: 'zone', n: 'Voir grand', d: 'Compétence 20 % plus large', max: 2 }, { id: 'armure', n: 'Doudoune', d: 'Tu perds 14 % de vie en moins' }, { id: 'epines', n: 'Hérisson', d: 'Qui te touche se pique', max: 2 },
    { id: 'poches', n: 'Grandes poches', d: 'Tu attires les bonus, ils durent plus', max: 1 }, { id: 'secours', n: 'Secouriste', d: 'Tu relèves les amis deux fois plus vite', max: 1 }, { id: 'allume', n: 'Boîte d’allumettes', d: 'Tu rallumes les relais deux fois plus vite', max: 2 },
    { id: 'souffle', n: 'Second souffle', d: 'Une fois : au lieu de tomber, tu repars', max: 1 }, { id: 'vampire', n: 'Soupe aux monstres', d: 'Chaque monstre battu te soigne un peu', max: 2 }, { id: 'dos', n: 'Dos à dos', d: 'Près d’un ami : dégâts +20 %', max: 2 },
    { id: 'brule', n: 'Pointes tisons', d: '1 coup sur 5 enflamme', max: 2, el: 1 }, { id: 'givre', n: 'Doigts gelés', d: '1 coup sur 4 ralentit fort', max: 2 }, { id: 'eclat', n: 'Effet popcorn', d: 'Certains monstres explosent en partant', max: 2 },
    { id: 'luciole', n: 'Luciole de garde', d: 'Une luciole tourne et pique autour de toi', max: 3 }, { id: 'maitre', n: 'Grand maître', d: '', max: 1 }
  ];
  var UI = {}; UPS.forEach(function (u, i) { UI[u.id] = i; });
  /* ================================ créatures ================================ */
  var KINDS = [
    { n: 'Noirot', hp: 17, sp: 2.5, r: 0.42, d: 7, xp: 1, c: 1 }, { n: 'Filoche', hp: 26, sp: 3.1, r: 0.45, d: 10, xp: 2, c: 2 }, { n: 'Gobe-lueur', hp: 19, sp: 2.8, r: 0.42, d: 5, xp: 2, c: 2 },
    { n: 'Crachotte', hp: 34, sp: 2.0, r: 0.5, d: 11, xp: 3, c: 3 }, { n: 'Bedon', hp: 150, sp: 1.35, r: 0.85, d: 20, xp: 7, c: 7 }, { n: 'Pétouille', hp: 26, sp: 2.9, r: 0.45, d: 24, xp: 3, c: 3 },
    { n: 'Berceuse', hp: 50, sp: 1.8, r: 0.5, d: 5, xp: 4, c: 4 }, { n: 'Noirot doré', hp: 90, sp: 4, r: 0.5, d: 0, xp: 8, c: 0 },
    { n: 'Le Dodu', hp: 620, sp: 1.5, r: 1.35, d: 22, xp: 24, c: 0, mini: 1 }, { n: 'La Duchesse Filoche', hp: 520, sp: 2.6, r: 1.15, d: 17, xp: 24, c: 0, mini: 1 },
    { n: 'Le Vieux Goudron', hp: 1500, sp: 1.25, r: 1.9, d: 24, xp: 40, c: 0, boss: 1 }, { n: 'La Veuve-Lampe', hp: 1250, sp: 3.0, r: 1.5, d: 18, xp: 40, c: 0, boss: 1 }, { n: 'Sire Minuit', hp: 1350, sp: 1.6, r: 1.5, d: 20, xp: 40, c: 0, boss: 1 }
  ];
  var ITEMS = [{ id: 'soupe', n: 'Soupe chaude', d: 'Vie +40' }, { id: 'lanterne', n: 'Huile de phare', d: 'Tous les relais +35' }, { id: 'pause', n: 'Montre arrêtée', d: 'Monstres figés 4 s' }, { id: 'etoile', n: 'Étoile tombée', d: 'Dégâts doublés 8 s' }, { id: 'sifflet', n: 'Sifflet', d: 'Compétences prêtes pour tous' }, { id: 'bulle', n: 'Bulle', d: 'Bouclier +40' }];
  var COMBOS = { brasier: 'Brasier !', circuit: 'Court-circuit !', vapeur: 'Coup de vapeur !', croise: 'Tir croisé !', siphon: 'Siphon !', fanfare: 'Rempart en fanfare !', traine: 'Traînée de feu !' };
  var ARENES = [
    { id: 'lande', n: 'La lande aux lys', d: 'Frôle un lys-lanterne : son éclair étourdit les monstres.' },
    { id: 'marais', n: 'Le marais qui respire', d: 'La marée monte et descend : l’eau ralentit et conduit la foudre.' },
    { id: 'gare', n: 'La gare fantôme', d: 'Quand la cloche sonne, quitte les rails. Les monstres, eux, y restent.' }
  ];
  var DIFF = { facile: { hp: 0.8, d: 0.62, b: 0.8 }, normal: { hp: 1, d: 0.9, b: 1 }, dur: { hp: 1.25, d: 1.3, b: 1.25 } };
  function arene(id) { for (var i = 0; i < ARENES.length; i++) if (ARENES[i].id === id) return ARENES[i]; return null; }
  // plus on est nombreux, plus les combos pleuvent : les créatures suivent
  var ECH = { hp: 0.46, d: 0.27, r: 0.45, late: 1.5, boss: 1.05 };
  function ech(st, k) { return 1 + ECH[k] * Math.pow(Math.max(0, st.n - 2), 0.7); }
  function rng(s) { return global.Party3D.rng(s); }

  /* ------------------------------ carte (déterministe : id + nombre de joueurs) ------------------------------ */
  var cartes = {};
  function carte(id, n) {
    var key = id + n; if (cartes[key]) return cartes[key];
    var R = 10.6 + 0.4 * n, nr = n <= 3 ? 3 : n <= 6 ? 4 : 5, rel = [], obs = [], lys = [], eau = [], i, a, rnd = rng(id.length * 977 + n * 31);
    for (i = 0; i < nr; i++) { a = (id === 'gare' && nr === 3 ? 0.5 : id === 'gare' && nr === 4 ? 0.785 : id === 'gare' ? 0.45 : 0) + i / nr * Math.PI * 2; var rx = Math.sin(a) * R * 0.56, rz = -Math.cos(a) * R * 0.56; if (id === 'gare' && Math.abs(rz) < 2.6) rz = rz < 0 ? -2.6 : 2.6; rel.push({ x: r2(rx), z: r2(rz) }); }
    if (id === 'lande') for (i = 0; i < nr; i++) { a = (i + 0.5) / nr * Math.PI * 2; lys.push({ x: r2(Math.sin(a) * R * 0.66), z: r2(-Math.cos(a) * R * 0.66) }); }
    if (id === 'marais') for (i = 0; i < nr; i++) { a = (i + 0.5) / nr * Math.PI * 2; eau.push({ x: r2(Math.sin(a) * R * 0.6), z: r2(-Math.cos(a) * R * 0.6), r: 3 }); }
    function free(x, z, r) {
      if (hyp(x, z) < 2.6 + r) return false; if (id === 'gare' && Math.abs(z) < 1.6 + r) return false;
      return !rel.some(function (q) { return hyp(q.x - x, q.z - z) < 2.4 + r; }) && !lys.some(function (q) { return hyp(q.x - x, q.z - z) < 1.8 + r; }) && !obs.some(function (q) { return hyp(q.x - x, q.z - z) < 2.6 + r + q.r; });
    }
    for (i = 0; i < 90 && obs.length < 5 + Math.floor(n / 2); i++) { a = rnd() * 6.283; var d = (0.3 + rnd() * 0.52) * R, x = Math.sin(a) * d, z = Math.cos(a) * d, r = 0.55 + rnd() * 0.5; if (free(x, z, r)) obs.push({ x: r2(x), z: r2(z), r: r2(r) }); }
    return (cartes[key] = { id: id, n: n, R: R, rel: rel, obs: obs, lys: lys, eau: eau });
  }
  // marée du marais : 0 (basse) → 1 (haute) ; cycle de 30 s, l'eau reste haute 11 s
  function maree(t) { var u = t % 30; return u < 13 ? 0 : u < 15 ? (u - 13) / 2 : u < 27 ? 1 : u < 29 ? (29 - u) / 2 : 0; }
  // train de la gare : passe toutes les 26 s, cloche 3,2 s avant ; renvoie {warn, x} (x = avant du train, null s'il est loin)
  var TRAIN = { every: 26, warn: 3.2, sp: 17, len: 9, w: 1.35 };
  function train(t, R) { var u = t % TRAIN.every, d = u - 18, dir = Math.floor(t / TRAIN.every) % 2 ? -1 : 1; return { warn: u > 18 - TRAIN.warn && u < 18, dir: dir, x: d >= 0 && d < (2 * R + TRAIN.len + 12) / TRAIN.sp ? dir * (-R - 6 + d * TRAIN.sp) : null }; }

  /* ------------------------------ déplacement d'un joueur (hôte + prédiction du téléphone) ------------------------------ */
  function hits(M, x, z, r) { for (var i = 0; i < M.obs.length; i++) { var o = M.obs[i], dx = x - o.x, dz = z - o.z, q = r + o.r; if (dx * dx + dz * dz < q * q) return o; } return null; }
  function solid(M, p, r) { // sort des rochers et du bord
    for (var i = 0; i < M.obs.length; i++) { var o = M.obs[i], dx = p.x - o.x, dz = p.z - o.z, d = hyp(dx, dz), m = r + o.r; if (d < m) { if (d < 1e-4) { dx = 1; d = 1; } p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
    for (i = 0; i < M.rel.length; i++) { var q = M.rel[i], ex = p.x - q.x, ez = p.z - q.z, e = hyp(ex, ez), n = r + 0.5; if (e < n) { if (e < 1e-4) { ex = 1; e = 1; } p.x = q.x + ex / e * n; p.z = q.z + ez / e * n; } }
    var D = hyp(p.x, p.z), L = M.R - r; if (D > L) { p.x *= L / D; p.z *= L / D; }
  }
  function movePlayer(M, p, dt) { for (var n = Math.max(1, Math.round(dt * 60)), i = 0; i < n; i++) moveSub(M, p, dt / n); } // pas de 1/60 s : même trajet que sur le téléphone
  function moveSub(M, p, dt) { // p : x z ix iz vx vz a spd(coef) dashT ddx ddz down
    var tx, tz;
    if (p.dashT > 0) { p.dashT = Math.max(0, p.dashT - dt); p.vx = p.ddx * 14; p.vz = p.ddz * 14; }
    else { var s = SPEED * (p.down ? 0.28 : p.spd || 1), k = 1 - Math.exp(-dt * 14); tx = p.ix * s; tz = p.iz * s; p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k; }
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.vx * p.vx + p.vz * p.vz > 0.3) p.a = Math.atan2(p.vx, p.vz);
    solid(M, p, PR);
  }

  /* ================================ partie ================================ */
  function hostInit(players, opts) {
    opts = opts || {};
    var ids = players.map(function (p) { return p.pid; }), n = clamp(ids.length, 1, 8);
    var st = { ids: ids, n: n, T: 0, ph: 'choix', t: 0, acc: 0, seed: opts.seed || Math.floor(Math.random() * 1e9) + 1, dif: DIFF[opts.difficulte] ? opts.difficulte : 'normal', night: opts.duree === 'courte' ? 300 : 390,
      pl: {}, gone: {}, off: {}, E: [], S: [], Z: [], X: [], I: [], ev: [], evn: 0, uid: 0, lvl: 1, xp: 0, offer: null, offN: 0, done: false, clock: 0, sc: 0, waveT: 5, waveN: 0, kills: 0, combos: 0, comboC: {}, falls: 0, revives: 0, litSum: 0, litT: 0, bossDone: 0, freeze: 0, dark: 0, comboAt: {} };
    st.rnd = rng(st.seed);
    st.ar = arene(opts.arene) ? opts.arene : ARENES[Math.floor(st.rnd() * ARENES.length)].id;
    var bosses = [10, 11, 12]; for (var i = 2; i > 0; i--) { var j = Math.floor(st.rnd() * (i + 1)), q = bosses[i]; bosses[i] = bosses[j]; bosses[j] = q; } st.bosses = bosses;
    st.M = carte(st.ar, n);
    st.rel = st.M.rel.map(function (r) { return { x: r.x, z: r.z, l: 100, on: true, hurt: 0 }; });
    st.lys = st.M.lys.map(function (l) { return { x: l.x, z: l.z, cd: 0 }; });
    ids.forEach(function (pid, k) {
      var a = k / n * 6.283;
      st.pl[pid] = { pid: pid, i: k, x: r2(Math.sin(a) * 1.8), z: r2(Math.cos(a) * 1.8), a: a, vx: 0, vz: 0, ix: 0, iz: 0, role: -1, hp: 100, mhp: 100, up: {}, atkT: 0, skT: 0, daT: 0, dashT: 0, inv: 0, down: false, rev: 0, downT: 0, star: 0, aura: 0, sh: 0, shT: 0, nAtk: 0, kills: 0, dmg: 0, revs: 0, falls: 0, lu: 0, wantD: 0, wantS: 0, spd: 1, slow: 0, relit: 0 };
    });
    // à quels instants de la nuit (0 → 1) arrivent mini-boss, boss et événements
    st.plan = [{ at: 0.15, k: 'mini', e: 8 }, { at: 0.29, k: 'boss', e: bosses[0] }, { at: 0.45, k: 'mini', e: 9 }, { at: 0.58, k: 'boss', e: bosses[1] }, { at: 0.75, k: 'mini', e: st.rnd() < 0.5 ? 8 : 9 }, { at: 0.86, k: 'boss', e: bosses[2] }];
    var evs = ['ruee', 'nuee', 'cercle', 'brouillard', 'panne', 'etoiles', 'dore'], slots = [0.09, 0.21, 0.38, 0.5, 0.67, 0.8];
    for (i = evs.length - 1; i > 0; i--) { j = Math.floor(st.rnd() * (i + 1)); q = evs[i]; evs[i] = evs[j]; evs[j] = q; }
    slots.forEach(function (s, k) { st.plan.push({ at: s, k: evs[k] }); }); st.plan.sort(function (a, b) { return a.at - b.at; }); st.pi = 0;
    return st;
  }
  function active(st) { return st.ids.filter(function (pid) { return !st.gone[pid]; }); }
  function up(st, p) { return active(st).map(function (id) { return st.pl[id]; }).filter(function (q) { return !q.down; }); }
  function event(st, e) { e.unshift(++st.evn); e.at = st.T; st.ev.push(e); while (st.ev.length > 18) st.ev.shift(); }
  function U(p, id) { return p.up[UI[id]] || 0; }
  function boss(st) { for (var i = 0; i < st.E.length; i++) if (KINDS[st.E[i].k].boss) return st.E[i]; return null; }

  function takeRole(st, p, k) { if (active(st).some(function (id) { return st.pl[id] !== p && st.pl[id].role === k; })) return false; p.role = k; return true; }
  function startNight(st) {
    active(st).forEach(function (id) { var p = st.pl[id], L; if (p.role < 0) { L = []; for (var k = 0; k < 8; k++) if (!active(st).some(function (q) { return st.pl[q].role === k; })) L.push(k); p.role = L[Math.floor(st.rnd() * L.length)] || 0; } p.mhp = p.hp = ROLES[p.role].hp; p.skT = 2; });
    st.ph = 'cd'; st.t = 0;
  }

  /* ------------------------------ grille de voisinage (cases de 2) : évite de comparer toutes les créatures entre elles ------------------------------ */
  function grid(st) { var g = {}; for (var i = 0; i < st.E.length; i++) { var e = st.E[i], k = (Math.floor(e.x / 2) + 32) * 64 + Math.floor(e.z / 2) + 32; (g[k] || (g[k] = [])).push(e); } st.G = g; }
  function around(st, x, z, r, fn) {
    var q = r + 1.9, x0 = Math.floor((x - q) / 2) + 32, x1 = Math.floor((x + q) / 2) + 32, z0 = Math.floor((z - q) / 2) + 32, z1 = Math.floor((z + q) / 2) + 32;
    for (var a = x0; a <= x1; a++) for (var b = z0; b <= z1; b++) { var L = st.G[a * 64 + b]; if (L) for (var i = 0; i < L.length; i++) { var e = L[i], dx = e.x - x, dz = e.z - z, m = r + KINDS[e.k].r; if (e.hp > 0 && dx * dx + dz * dz <= m * m) fn(e, hyp(dx, dz)); } }
  }
  function nearest(st, x, z, range, skip) { var b = null, bd = 1e9; around(st, x, z, range, function (e, d) { if (e.born > 0 || (skip && skip.indexOf(e) >= 0)) return; d -= KINDS[e.k].r; if (e.mark > 0) d -= 1; if (d < bd) { bd = d; b = e; } }); return b; }
  // centre du plus gros paquet de créatures à portée (cible des compétences)
  function cluster(st, p, range, r) { var b = null, bs = 0; around(st, p.x, p.z, range, function (e) { var s = 0; around(st, e.x, e.z, r, function (q) { s += KINDS[q.k].boss ? 6 : KINDS[q.k].mini ? 4 : 1; }); if (s > bs) { bs = s; b = e; } }); return b ? { x: b.x, z: b.z, n: bs } : { x: p.x + Math.sin(p.a) * 2.5, z: p.z + Math.cos(p.a) * 2.5, n: 0 }; }

  /* ------------------------------ dégâts et combos ------------------------------ */
  function combo(st, id, x, z) { var t = st.comboAt[id] || -9; st.comboC[id] = (st.comboC[id] || 0) + 1; if (st.T - t < 2.2) return; st.comboAt[id] = st.T; st.combos++; event(st, ['combo', id, r1(x), r1(z)]); }
  function hurtE(st, e, dmg, p, el, o) {
    if (e.hp <= 0 || e.born > 0) return; o = o || {};
    if (p) {
      dmg *= p.star > 0 ? 2 : 1; if (st.near && st.near[p.pid]) dmg *= 1 + 0.2 * U(p, 'dos'); if (p.lit) dmg *= 1.1;
      if (!o.dot) {
        if (st.rnd() < 0.12 * U(p, 'crit')) { dmg *= 3; }
        if (U(p, 'brule') && st.rnd() < 0.2 * U(p, 'brule')) e.burn = Math.max(e.burn, 2.5);
        if (U(p, 'givre') && st.rnd() < 0.25 * U(p, 'givre')) e.slow = Math.max(e.slow, 1.6);
      }
    }
    if (e.mark > 0) { dmg *= 1.6; if (p && e.markBy !== p.pid && !o.dot) combo(st, 'croise', e.x, e.z); }
    if (e.k === 12 && e.hide > 0) dmg *= 0.3;
    var bst = KINDS[e.k].boss || KINDS[e.k].mini;
    if (el === 'eau') { e.wet = 3.2; if (e.burn > 0) { e.burn = 0; steam(st, e, p); } }
    else if (el === 'huile') { e.oil = 4; }
    else if (el === 'feu') {
      if (e.oil > 0) { e.oil = 0; zone(st, 'brasier', e.x, e.z, 1.9, 2.6, p); combo(st, 'brasier', e.x, e.z); }
      if (e.wet > 0) { e.wet = 0; steam(st, e, p); } else e.burn = Math.max(e.burn, 2.2);
    } else if (el === 'foudre' && (e.wet > 0 || inWater(st, e))) {
      dmg *= 1.8; e.stun = Math.max(e.stun, bst ? 0.15 : 0.9); combo(st, 'circuit', e.x, e.z);
      if (!o.chain) { var pts = [r1(e.x), r1(e.z)]; around(st, e.x, e.z, 3.2, function (q) { if (q !== e && (q.wet > 0 || inWater(st, q)) && pts.length < 10) { pts.push(r1(q.x), r1(q.z)); hurtE(st, q, dmg * 0.55, p, 'foudre', { chain: 1 }); } }); if (pts.length > 2) event(st, ['arc'].concat(pts)); }
    }
    if (o.kx) { var kb = bst ? 0.08 : e.k === 4 ? 0.35 : 1; e.vx += o.kx * kb; e.vz += o.kz * kb; }
    e.hp -= dmg; if (p) p.dmg += Math.min(dmg, e.hp + dmg);
    if (e.hp <= 0) killE(st, e, p);
  }
  function inWater(st, e) { if (st.ar !== 'marais' || maree(st.sc) < 0.6) return false; return st.M.eau.some(function (w) { return hyp(w.x - e.x, w.z - e.z) < w.r; }); }
  function steam(st, e, p) { combo(st, 'vapeur', e.x, e.z); around(st, e.x, e.z, 2.1, function (q, d) { if (q.steamAt > st.sc - 0.5) return; q.steamAt = st.sc; q.stun = Math.max(q.stun, KINDS[q.k].boss ? 0 : 0.5); hurtE(st, q, 13, p, '', { dot: 1, kx: (q.x - e.x) / (d + 0.3) * 5, kz: (q.z - e.z) / (d + 0.3) * 5 }); }); }
  function killE(st, e, p) {
    var K = KINDS[e.k]; e.hp = 0; st.kills++; if (p) { p.kills++; if (U(p, 'vampire')) heal(p, 1.5 * U(p, 'vampire')); }
    if (e.gone) return; e.gone = true;
    addXp(st, K.xp);
    if (p && U(p, 'eclat') && !K.boss && st.rnd() < 0.18 * U(p, 'eclat')) { event(st, ['pop', r1(e.x), r1(e.z)]); around(st, e.x, e.z, 1.9, function (q) { if (q !== e) hurtE(st, q, 16 + st.lvl, p, '', { dot: 1 }); }); }
    if (K.boss) {
      st.bossDone++; event(st, ['bossmort', e.k, r1(e.x), r1(e.z)]); st.calm = 7; st.waveT = 8; st.X = st.X.filter(function (x) { if (x.src === e.id) x.out = true; return !x.out; });
      st.E.forEach(function (q) { if (q !== e && !KINDS[q.k].mini) { q.hp = 0; q.gone = true; } }); st.S = st.S.filter(function (s) { if (s.o < 0) s.out = true; return s.o >= 0; });
      active(st).forEach(function (id) { var q = st.pl[id]; if (q.down) revive(st, q, 0.6, null); heal(q, 35); }); st.rel.forEach(function (r) { r.l = Math.min(100, r.l + 45); r.on = r.on || r.l >= 35; });
      for (var i = 0; i < 2 + Math.floor(st.n / 3); i++) drop(st, e.x + (st.rnd() - 0.5) * 4, e.z + (st.rnd() - 0.5) * 4);
      if (st.bossDone === 3 && st.pi >= st.plan.length) st.rush = true;
    } else if (K.mini) { event(st, ['minimort', e.k, r1(e.x), r1(e.z)]); drop(st, e.x, e.z); drop(st, e.x + 1, e.z + 0.6); st.calm = 3; }
    else if (e.k === 7) { drop(st, e.x, e.z); drop(st, e.x + 0.9, e.z); } else if (st.rnd() < 0.028 + 0.012 * K.c / Math.sqrt(st.n)) drop(st, e.x, e.z);
  }
  function drop(st, x, z, t) {
    if (st.I.length >= 9) return; var o = { id: ++st.uid, x: x, z: z, t: t == null ? [0, 0, 0, 1, 1, 2, 3, 3, 4, 5, 5][Math.floor(st.rnd() * 11)] : t, life: 22 }; solid(st.M, o, 0.6); st.I.push(o);
  }
  function heal(p, v) { if (!p.down) p.hp = Math.min(p.mhp, p.hp + v); }
  function hurtP(st, p, dmg, src) {
    if (p.down || p.inv > 0 || p.dashT > 0 || st.gone[p.pid]) return false;
    dmg *= DIFF[st.dif].d * ech(st, 'd') * (0.85 + 0.75 * st.clock) * Math.pow(0.86, U(p, 'armure'));
    if (p.dome) dmg *= p.aura > 0 ? 0 : 0.4;
    p.inv = 0.45;
    if (dmg <= 0) return false;
    if (p.sh > 0) { var a = Math.min(p.sh, dmg); p.sh -= a; dmg -= a; }
    p.hp -= dmg; event(st, ['aie', p.i, Math.round(dmg)]);
    if (src && U(p, 'epines')) hurtE(st, src, 14 * U(p, 'epines'), p, '', { dot: 1 });
    if (p.hp <= 0) {
      if (U(p, 'souffle') && !p.used) { p.used = true; p.hp = p.mhp * 0.4; p.inv = 1.6; event(st, ['souffle', p.i]); return true; }
      p.hp = 0; p.down = true; p.rev = 0; p.downT = 0; p.falls++; st.falls++; p.sh = 0; p.aura = 0; event(st, ['chute', p.i, r1(p.x), r1(p.z)]);
    }
    return true;
  }
  function revive(st, p, f, by) { p.down = false; p.hp = p.mhp * f; p.inv = 1.8; p.rev = 0; st.revives++; if (by) by.revs++; event(st, ['releve', p.i, by ? by.i : -1]); }

  /* ------------------------------ expérience et améliorations ------------------------------ */
  function xpNeed(st) { return (9 + 5.2 * st.lvl) * (0.42 + 0.4 * st.n); }
  function addXp(st, v) { st.xp += v; if (!st.offer && st.xp >= xpNeed(st) && st.ph === 'run') levelUp(st); }
  function levelUp(st) {
    st.xp -= xpNeed(st); st.lvl++; st.offer = {}; st.offT = UP_S; st.offN++; event(st, ['niveau', st.lvl]);
    active(st).forEach(function (id) { var o = roll(st, st.pl[id]); if (o.length) st.offer[id] = o; else heal(st.pl[id], 30); }); // tout est déjà au maximum : un peu de vie
  }
  function roll(st, p) {
    var L = [], out = [], at = ROLES[p.role].atk.t;
    UPS.forEach(function (u, i) {
      if ((p.up[i] || 0) >= (u.max || 3)) return; if (u.id === 'perce' && at !== 'proj') return; if (u.id === 'maitre' && st.lvl < 4) return; if (u.id === 'souffle' && p.used) return;
      if ((u.id === 'secours') && st.n < 2) return; L.push(i); if (u.id === 'maitre' || i < 2) L.push(i);
    });
    while (out.length < 3 && L.length) { var k = L[Math.floor(st.rnd() * L.length)]; out.push(k); L = L.filter(function (x) { return x !== k; }); }
    return out;
  }
  function pick(st, p, k) {
    var o = st.offer && st.offer[p.pid]; if (!o || !(k >= 0 && k < o.length)) return; var u = o[k]; p.up[u] = (p.up[u] || 0) + 1; delete st.offer[p.pid]; p.lu++;
    if (UPS[u].id === 'vie') { p.mhp += 30; if (!p.down) p.hp = Math.min(p.mhp, p.hp + 45); }
    event(st, ['choisi', p.i, u]);
  }
  function autoPick(st, p) { var o = st.offer[p.pid], b = 0, bs = -1; o.forEach(function (u, k) { var s = st.rnd() + (u < 2 ? 0.6 : 0) + (UPS[u].id === 'vie' || UPS[u].id === 'maitre' ? 0.5 : 0); if (s > bs) { bs = s; b = k; } }); pick(st, p, b); }

  /* ------------------------------ zones au sol : feu, brasier, huile, averse, dôme, puits, goudron ------------------------------ */
  function zone(st, t, x, z, r, life, p, o) { var q = { id: ++st.uid, t: t, x: x, z: z, r: r, life: life, o: p ? p.pid : null, tick: 0 }; if (o) for (var k in o) q[k] = o[k]; st.Z.push(q); if (st.Z.length > 16) st.Z.shift(); return q; }
  function stepZones(st, dt) {
    var i, z, p;
    active(st).forEach(function (id) { p = st.pl[id]; p.dome = false; p.slow = Math.max(0, p.slow - dt); });
    var L = st.Z.slice();
    for (i = L.length - 1; i >= 0; i--) {
      z = L[i]; if (z.out) continue; z.life -= dt; p = z.o ? st.pl[z.o] : null;
      if (z.follow && p && !p.down && !st.gone[z.o]) { z.x = p.x; z.z = p.z; }
      if (z.life <= 0) { if (z.t === 'puits' && z.boom) { event(st, ['pop', r1(z.x), r1(z.z), 1]); around(st, z.x, z.z, 2.6, function (e) { hurtE(st, e, 34, p, '', { dot: 1 }); }); } z.out = true; continue; }
      z.tick -= dt; var tk = z.tick <= 0; if (tk) z.tick = 0.4;
      if (z.t === 'feu' || z.t === 'brasier') {
        if (tk) { around(st, z.x, z.z, z.r, function (e) { if (z.t === 'brasier') { e.burn = Math.max(e.burn, 1); hurtE(st, e, 10 + st.lvl * 0.7, p, '', { dot: 1 }); } else hurtE(st, e, 6 + st.lvl * 0.5, p, 'feu', { dot: 1 }); });
          st.Z.forEach(function (q) { if (q.t === 'huile' && q.life > 0 && hyp(q.x - z.x, q.z - z.z) < q.r + z.r) { q.t = 'brasier'; q.life = 4.5; q.tick = 0; combo(st, 'brasier', q.x, q.z); } }); }
      } else if (z.t === 'huile') around(st, z.x, z.z, z.r, function (e) { e.oil = Math.max(e.oil, 0.6); if (e.burn > 0 && z.life > 0 && z.t === 'huile') { z.t = 'brasier'; z.life = 4.5; combo(st, 'brasier', z.x, z.z); } });
      else if (z.t === 'averse') { if (tk) { around(st, z.x, z.z, z.r, function (e) { hurtE(st, e, 2, p, 'eau', { dot: 1 }); }); up(st).forEach(function (q) { if (hyp(q.x - z.x, q.z - z.z) < z.r) heal(q, 2.6); }); } }
      else if (z.t === 'dome') {
        up(st).forEach(function (q) { if (hyp(q.x - z.x, q.z - z.z) < z.r) { q.dome = true; if (q.aura > 0) combo(st, 'fanfare', z.x, z.z); } });
        around(st, z.x, z.z, z.r, function (e, d) { if (KINDS[e.k].boss || KINDS[e.k].mini) return; var m = z.r + KINDS[e.k].r; e.x = z.x + (e.x - z.x) / (d || 1) * m; e.z = z.z + (e.z - z.z) / (d || 1) * m; if (z.hot && tk) hurtE(st, e, 12, p, 'feu', { dot: 1 }); });
        for (var s = st.S.length - 1; s >= 0; s--) if (st.S[s].o < 0 && hyp(st.S[s].x - z.x, st.S[s].z - z.z) < z.r) { event(st, ['ping', r1(st.S[s].x), r1(st.S[s].z)]); st.S.splice(s, 1); }
      } else if (z.t === 'puits') { var nb = 0; around(st, z.x, z.z, z.r, function (e, d) { nb++; if (KINDS[e.k].boss) return; var f = (KINDS[e.k].mini ? 2 : 7) * dt / (d + 0.4); e.x += (z.x - e.x) * Math.min(0.5, f); e.z += (z.z - e.z) * Math.min(0.5, f); if (tk) hurtE(st, e, 3, p, '', { dot: 1 }); });
        if (nb >= 4 && st.Z.some(function (q) { return (q.t === 'brasier' || q.t === 'feu' || q.t === 'averse') && q.o !== z.o && hyp(q.x - z.x, q.z - z.z) < q.r + 1; })) combo(st, 'siphon', z.x, z.z); }
      else if (z.t === 'goudron') up(st).forEach(function (q) { if (hyp(q.x - z.x, q.z - z.z) < z.r) { q.slow = 0.25; if (tk) hurtP(st, q, 4, null); } });
    }
    st.Z = st.Z.filter(function (q) { return !q.out; });
  }

  /* ------------------------------ joueurs ------------------------------ */
  function stepPlayers(st, dt) {
    var L = active(st).map(function (id) { return st.pl[id]; }), wt = st.ar === 'marais' ? maree(st.sc) : 0, dead = st.rel.every(function (r) { return !r.on; });
    st.near = {};
    L.forEach(function (p) { if (!p.down) L.forEach(function (q) { if (q !== p && !q.down && hyp(q.x - p.x, q.z - p.z) < 2.6) st.near[p.pid] = 1; }); });
    if (dead && !st.dark) { event(st, ['noir']); } st.dark = dead ? 1 : 0;
    L.forEach(function (p) {
      var R = ROLES[p.role], i;
      ['atkT', 'skT', 'daT', 'inv', 'star', 'aura'].forEach(function (k) { p[k] = Math.max(0, p[k] - dt * (k === 'atkT' && p.aura > 0 ? 1.25 : 1)); }); if (p.shT > 0) { p.shT -= dt; if (p.shT <= 0) p.sh = 0; }
      var wet = wt > 0.5 && st.M.eau.some(function (w) { return hyp(w.x - p.x, w.z - p.z) < w.r; });
      p.spd = (1 + 0.1 * U(p, 'vite')) * (p.aura > 0 ? 1.25 : 1) * (p.slow > 0 ? 0.6 : 1) * (wet ? 0.68 : 1);
      if (p.wantD > 0) { p.wantD -= dt; if (p.down) p.wantD = 0; else if (p.daT <= 0) { p.wantD = 0; dash(st, p); } }
      movePlayer(st.M, p, dt);
      if (p.down) {
        p.downT += dt; var help = 0, by = null;
        L.forEach(function (q) { if (!q.down && hyp(q.x - p.x, q.z - p.z) < 1.9) { help += U(q, 'secours') ? 2 : 1; by = by || q; } });
        p.rev = help ? p.rev + dt * Math.min(help, 3) / REV_S : Math.max(0, p.rev - dt * 0.25);
        if (p.rev >= 1) revive(st, p, by && U(by, 'secours') ? 0.75 : 0.5, by); else if (p.downT >= SELF_REV && L.some(function (q) { return !q.down; })) revive(st, p, 0.35, null);
        return;
      }
      heal(p, dt * 1.2 * U(p, 'regen')); if (st.dark) { p.hp -= 2.2 * dt; if (p.hp <= 0) { p.inv = 0; p.dashT = 0; hurtP(st, p, 1, null); } }
      // relais : rallumer en restant à côté, petit coup de pouce dans la lumière
      p.lit = false;
      for (i = 0; i < st.rel.length; i++) { var r = st.rel[i], d = hyp(r.x - p.x, r.z - p.z); if (d < 2.3 && r.l < 100) { r.l = Math.min(100, r.l + dt * (r.on ? 5 : 11) * (1 + U(p, 'allume'))); r.fix = 0.3; if (!r.on && r.l >= 45) { r.on = true; p.relit++; event(st, ['rallume', i, p.i]); } } if (r.on && d < HALO) p.lit = true; }
      if (p.lit) heal(p, 1.1 * dt);
      // lucioles de garde
      var nl = U(p, 'luciole'); if (nl) { p.luT = (p.luT || 0) - dt; if (p.luT <= 0) { p.luT = 0.5; around(st, p.x, p.z, 1.9, function (e) { hurtE(st, e, 5 * nl + st.lvl * 0.4, p, '', { dot: 1 }); }); } }
      if (p.wantS > 0) { p.wantS -= dt; if (p.skT <= 0) { p.wantS = 0; skill(st, p, R); } }
      if (p.atkT <= 0 && p.dashT <= 0) attack(st, p, R);
      // bonus au sol
      for (i = st.I.length - 1; i >= 0; i--) { var it = st.I[i], di = hyp(it.x - p.x, it.z - p.z); if (U(p, 'poches') && di < 4 && di > 0.5) { it.x += (p.x - it.x) / di * 5 * dt; it.z += (p.z - it.z) / di * 5 * dt; } if (di < 0.95) { st.I.splice(i, 1); gain(st, p, it.t); } }
      if (st.ar === 'lande') st.lys.forEach(function (l, k) { if (l.cd <= 0 && hyp(l.x - p.x, l.z - p.z) < 1) { l.cd = 16; event(st, ['lys', k]); around(st, l.x, l.z, 4.6, function (e, d) { e.stun = Math.max(e.stun, KINDS[e.k].boss ? 0.5 : 2.4); hurtE(st, e, 14 + st.lvl * 2, p, '', { dot: 1, kx: (e.x - l.x) / (d + 0.3) * 5, kz: (e.z - l.z) / (d + 0.3) * 5 }); }); } });
    });
    st.lys.forEach(function (l) { l.cd = Math.max(0, l.cd - dt); });
  }
  function dash(st, p) {
    var l = hyp(p.ix, p.iz), x = l > 0.2 ? p.ix / l : Math.sin(p.a), z = l > 0.2 ? p.iz / l : Math.cos(p.a);
    p.ddx = x; p.ddz = z; p.dashT = 0.24; p.daT = 2.1 * Math.pow(0.75, U(p, 'esquive')); p.dashN = (p.dashN || 0) + 1; p.inv = Math.max(p.inv, 0.36); event(st, ['esq', p.i]);
    var b = U(p, 'esqboum'); if (b) around(st, p.x, p.z, 2.2, function (e, d) { hurtE(st, e, 14 * b + st.lvl, p, '', { dot: 1, kx: (e.x - p.x) / (d + 0.3) * 7, kz: (e.z - p.z) / (d + 0.3) * 7 }); });
    if (p.aura > 0) { zone(st, 'brasier', p.x + x * 1.7, p.z + z * 1.7, 1.5, 2, p); combo(st, 'traine', p.x, p.z); }
  }
  function attack(st, p, R) {
    var A = R.atk, rg = A.range * (1 + 0.15 * U(p, 'portee')) * (A.t === 'nova' || A.t === 'arc' ? 1 + 0.12 * U(p, 'multi') : 1), e = nearest(st, p.x, p.z, rg); if (!e) return;
    var dmg = A.dmg * (1 + 0.2 * U(p, 'force')) * (1 + 0.045 * (st.lvl - 1)), m = U(p, 'multi'), k, a = Math.atan2(e.x - p.x, e.z - p.z);
    p.atkT = A.cd * Math.pow(0.86, U(p, 'cadence')); p.nAtk = (p.nAtk + 1) % 100; p.aa = a;
    if (A.t === 'proj' || A.t === 'boom') {
      // tir anticipé sur la course de la cible
      var d = hyp(e.x - p.x, e.z - p.z), tt = d / A.sp; a = Math.atan2(e.x + (e.mx || 0) * tt - p.x, e.z + (e.mz || 0) * tt - p.z);
      for (k = 0; k <= m; k++) shot(st, p, A.t === 'boom' ? 4 : A.el === 'feu' ? 1 : A.el === 'eau' ? 2 : 3, a + (k ? (k % 2 ? 1 : -1) * 0.2 * Math.ceil(k / 2) : 0), A.sp, rg / A.sp * (A.t === 'boom' ? 2 : 1.12), dmg, A.el, (A.pierce || 0) + U(p, 'perce'));
    } else if (A.t === 'lob') { var L = [e]; for (k = 0; k <= m; k++) { var q = k ? nearest(st, p.x, p.z, rg, L) : e; if (!q) break; L.push(q); var dl = hyp(q.x - p.x, q.z - p.z), t2 = Math.max(0.15, dl / A.sp), s = shot(st, p, 5, Math.atan2(q.x + (q.mx || 0) * t2 - p.x, q.z + (q.mz || 0) * t2 - p.z), A.sp, t2, dmg, A.el, 0); s.aoe = A.aoe; } }
    else if (A.t === 'chain') { var c = [e], cur = e, pts = [r1(p.x), r1(p.z), r1(e.x), r1(e.z)]; for (k = 0; k < A.jumps + m; k++) { cur = nearest(st, cur.x, cur.z, 3.4, c); if (!cur) break; c.push(cur); pts.push(r1(cur.x), r1(cur.z)); } event(st, ['arc'].concat(pts)); c.forEach(function (q, j) { hurtE(st, q, dmg * Math.pow(0.85, j), p, 'foudre'); }); }
    else around(st, p.x, p.z, rg, function (q, d) { if (A.t === 'arc') { var da = Math.atan2(q.x - p.x, q.z - p.z) - a; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da > 1.15 + 0.3 * m && d > KINDS[q.k].r + 0.5) return; } hurtE(st, q, dmg, p, '', { kx: (q.x - p.x) / (d + 0.3) * (A.t === 'arc' ? 5 : 2.4), kz: (q.z - p.z) / (d + 0.3) * (A.t === 'arc' ? 5 : 2.4) }); });
  }
  function shot(st, p, k, a, sp, life, dmg, el, pierce) { var s = { id: ++st.uid, k: k, x: p.x + Math.sin(a) * 0.5, z: p.z + Math.cos(a) * 0.5, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, a: a, life: life, max: life, dmg: dmg, el: el, pc: pierce, o: p.i, hit: [] }; st.S.push(s); if (st.S.length > 90) st.S.shift(); return s; }
  function skill(st, p, R) {
    var g = 1 + 0.2 * U(p, 'zone'), M = U(p, 'maitre'), pw = 1 + 0.12 * U(p, 'force') + 0.05 * (st.lvl - 1), c, L, k;
    p.skT = R.cd * Math.pow(0.82, U(p, 'recup')); p.skM = p.skT;
    switch (R.id) {
      case 'braise': c = cluster(st, p, 7.5, 2.4); zone(st, 'feu', c.x, c.z, (M ? 3.2 : 2.5) * g, M ? 6 : 4, p); around(st, c.x, c.z, 2.5 * g, function (e) { hurtE(st, e, 20 * pw, p, 'feu'); }); break;
      case 'huile': c = cluster(st, p, 7.5, 3); zone(st, 'huile', c.x, c.z, 3 * g, 7, p); if (M) zone(st, 'huile', p.x, p.z, 2.6 * g, 7, p); break;
      case 'orage': L = []; for (k = 0; k < (M ? 11 : 6); k++) { var e = nearest(st, p.x, p.z, 8 * g, L); if (!e) break; L.push(e); } L.forEach(function (q) { event(st, ['foudre', r1(q.x), r1(q.z)]); q.stun = Math.max(q.stun, KINDS[q.k].boss ? 0.1 : 0.7); hurtE(st, q, 32 * pw, p, 'foudre'); }); if (!L.length) p.skT = 1; break;
      case 'pluie': zone(st, 'averse', p.x, p.z, 3.4 * g, 5.5, p, M ? { follow: 1 } : null); break;
      case 'tambour': up(st).forEach(function (q) { if (hyp(q.x - p.x, q.z - p.z) < 4.6 * g) { q.aura = M ? 8 : 5; heal(q, M ? 38 : 24); } }); zone(st, 'aura', p.x, p.z, 4.6 * g, 0.8, p); break;
      case 'rempart': zone(st, 'dome', p.x, p.z, 3 * g, 5.5, p, M ? { hot: 1 } : null); up(st).forEach(function (q) { if (hyp(q.x - p.x, q.z - p.z) < 3 * g + 0.8) { q.sh = Math.max(q.sh, 25 + st.lvl); q.shT = 8; } }); break;
      case 'guet': L = []; around(st, p.x, p.z, 10 * g, function (q) { L.push(q); }); L.sort(function (a, b) { return b.hp - a.hp; }); L.slice(0, M ? 9 : 5).forEach(function (q) { q.mark = 6.5; q.markBy = p.pid; }); if (!L.length) p.skT = 1; break;
      case 'aimant': c = cluster(st, p, 7.5, 4); zone(st, 'puits', c.x, c.z, 4.6 * g, 2.4, p, M ? { boom: 1 } : null); break;
    }
    event(st, ['comp', p.i, p.role, r1(c ? c.x : p.x), r1(c ? c.z : p.z)]);
  }
  function gain(st, p, t) {
    var k = U(p, 'poches') ? 1.4 : 1; event(st, ['bonus', p.i, t]);
    if (t === 0) heal(p, 40 * k); else if (t === 1) st.rel.forEach(function (r) { r.l = Math.min(100, r.l + 35 * k); if (r.l >= 45) r.on = true; }); else if (t === 2) st.freeze = 4 * k; else if (t === 3) p.star = 8 * k;
    else if (t === 4) active(st).forEach(function (id) { st.pl[id].skT = 0; }); else { p.sh = Math.max(p.sh, 40 * k); p.shT = 14 * k; }
  }

  /* ------------------------------ tirs ------------------------------ */
  function stepShots(st, dt) {
    // copie : un boss battu vide les tirs ennemis pendant la boucle
    var L = st.S.slice();
    for (var i = 0; i < L.length; i++) {
      var s = L[i], p = s.o >= 0 ? st.pl[st.ids[s.o]] : null; if (s.out) continue; s.life -= dt;
      if (s.k === 4 && s.life < s.max / 2 && !s.back) { s.back = 1; s.hit = []; }
      if (s.back && p) { var bx = p.x - s.x, bz = p.z - s.z, bl = hyp(bx, bz) || 1, sp = hyp(s.vx, s.vz); s.vx = bx / bl * sp; s.vz = bz / bl * sp; if (bl < 0.7) s.life = 0; }
      s.x += s.vx * dt; s.z += s.vz * dt; var dead = s.life <= 0;
      if (s.o < 0) { // tir de monstre
        if (hyp(s.x, s.z) > st.M.R || hits(st.M, s.x, s.z, 0.1)) dead = true;
        up(st).forEach(function (q) { if (!dead && hyp(q.x - s.x, q.z - s.z) < PR + 0.32) { if (q.dashT > 0) return; hurtP(st, q, s.dmg, null); dead = true; } });
      } else if (s.aoe) { if (dead) { around(st, s.x, s.z, s.aoe, function (e) { hurtE(st, e, s.dmg, p, s.el); }); event(st, ['flaque', r1(s.x), r1(s.z)]); } }
      else if (!dead) { // plusieurs points de passage : un tir rapide ne saute pas par-dessus une petite créature
        around(st, s.x - s.vx * dt / 2, s.z - s.vz * dt / 2, 0.24 + hyp(s.vx, s.vz) * dt / 2, function (e) { if (dead || s.hit.indexOf(e.id) >= 0 || e.born > 0) return; s.hit.push(e.id); hurtE(st, e, s.dmg, p, s.el, { kx: s.vx * 0.09, kz: s.vz * 0.09 }); if (s.pc-- <= 0) dead = true; });
        if (!dead && s.k !== 4 && hits(st.M, s.x, s.z, 0)) dead = true;
      }
      if (dead) s.out = true;
    }
    st.S = st.S.filter(function (q) { return !q.out; });
  }

  /* ------------------------------ attaques annoncées : 0 rond, 1 bande, 2 cône, 3 couronne (centre sûr) ------------------------------ */
  function tele(st, e, s, x, z, a, r, w, T, dmg, o) { var q = { id: ++st.uid, src: e ? e.id : 0, s: s, x: x, z: z, a: a, r: r, w: w, t: T, T: T, dmg: dmg }; if (o) for (var k in o) q[k] = o[k]; st.X.push(q); if (st.X.length > 22) st.X.shift(); return q; }
  function inside(q, x, z, m) {
    var dx = x - q.x, dz = z - q.z, d = hyp(dx, dz); m = m || 0;
    if (q.s === 0) return d < q.r + m; if (q.s === 3) return d < q.r + m && d > q.w - m;
    var sx = Math.sin(q.a), cx = Math.cos(q.a), f = dx * sx + dz * cx, l = Math.abs(dx * cx - dz * sx);
    if (q.s === 1) return f > -0.3 - m && f < q.r + m && l < q.w / 2 + m;
    return d < q.r + m && (d < 0.6 || Math.abs(Math.atan2(dx * cx - dz * sx, f)) < q.w + m * 0.15);
  }
  function stepTele(st, dt) {
    var L = st.X.slice(); // copie : même raison que pour les tirs
    for (var i = 0; i < L.length; i++) {
      var q = L[i]; if (q.out) continue; q.t -= dt; if (q.t > 0) continue; q.out = true;
      event(st, ['boum', q.s, r1(q.x), r1(q.z), r2(q.a), r1(q.r), r1(q.w)]);
      up(st).forEach(function (p) { if (inside(q, p.x, p.z, 0.15)) hurtP(st, p, q.dmg, null); });
      if (q.pop) around(st, q.x, q.z, q.r, function (e) { if (e.id !== q.src) hurtE(st, e, 40, null, 'feu', { dot: 1 }); });
      if (q.tar) zone(st, 'goudron', q.x, q.z, q.r * 0.9, 6, null);
      if (q.relais != null && st.rel[q.relais]) drain(st, st.rel[q.relais], q.relais, 38);
    }
    st.X = st.X.filter(function (x) { return !x.out; });
  }
  function drain(st, r, i, v) { if (!r.on) { r.l = Math.max(0, r.l - v * 0.5); return; } r.l -= v; r.hurt = 0.4; if (r.l <= 0) { r.l = 0; r.on = false; event(st, ['eteint', i]); } }

  /* ------------------------------ créatures ------------------------------ */
  function spawn(st, k, x, z, o) {
    var K = KINDS[k], g = 1 + 1.15 * st.clock + ECH.late * st.clock * st.clock, n = st.n, big = K.boss ? ECH.boss * (0.12 + 0.42 * Math.pow(n, 1.4)) * (1 + 2 * st.clock) : K.mini ? (0.45 + 0.38 * Math.pow(n, 1.25)) * (1 + 1.5 * st.clock) : g * ech(st, 'hp');
    var e = { id: ++st.uid, k: k, x: x, z: z, vx: 0, vz: 0, born: K.boss ? 1.6 : 0.7, t: 1 + st.rnd() * 2, slow: 0, wet: 0, oil: 0, burn: 0, mark: 0, stun: 0, hot: 0, hide: 0, seq: 0, rel: k === 2 || (k === 0 && st.rnd() < 0.3) || (k === 4 && st.rnd() < 0.5) };
    e.hp = e.mhp = K.hp * DIFF[st.dif].hp * big; if (o) for (var q in o) e[q] = o[q]; st.E.push(e); return e;
  }
  function edge(st, a, d) { a = a == null ? st.rnd() * 6.283 : a; d = d || st.M.R - 0.8; return [Math.sin(a) * d, Math.cos(a) * d]; }
  function cap(st) { return Math.min(56, 14 + 6 * st.n); }
  function stepEnemies(st, dt) {
    grid(st);
    var players = up(st), M = st.M, i, tide = st.ar === 'marais' ? maree(st.sc) : 0;
    for (i = 0; i < st.E.length; i++) {
      var e = st.E[i], K = KINDS[e.k]; if (e.hp <= 0) continue;
      if (e.born > 0) { e.born -= dt; continue; }
      ['slow', 'wet', 'oil', 'mark', 'stun', 'hot', 'hide'].forEach(function (k) { if (e[k] > 0) e[k] -= dt; });
      if (e.burn > 0) { e.burn -= dt; hurtE(st, e, 6 * dt * (1 + st.lvl * 0.06), null, '', { dot: 1 }); if (e.hp <= 0) continue; }
      if (st.freeze > 0 || e.stun > 0) { e.vx *= 0.8; e.vz *= 0.8; e.mx = e.mz = 0; continue; }
      // cible : joueur le plus proche, ou relais pour les créatures gourmandes de lumière
      var tp = null, bd = 1e9, j, q, d; for (j = 0; j < players.length; j++) { q = players[j]; d = hyp(q.x - e.x, q.z - e.z); if (d < bd) { bd = d; tp = q; } }
      var tr = -1; if (e.rel && !(bd < 2 && e.k !== 2)) { var br = 1e9; for (j = 0; j < st.rel.length; j++) if (st.rel[j].on) { d = hyp(st.rel[j].x - e.x, st.rel[j].z - e.z); if (d < br) { br = d; tr = j; } } }
      var gx = 0, gz = 0, tx = tr >= 0 ? st.rel[tr].x : tp ? tp.x : 0, tz = tr >= 0 ? st.rel[tr].z : tp ? tp.z : 0, dx = tx - e.x, dz = tz - e.z, dd = hyp(dx, dz) || 1;
      e.t -= dt; var sp = K.sp * (e.slow > 0 ? 0.5 : 1) * (e.oil > 0 ? 0.6 : 1) * (e.hot > 0 ? 1.3 : 1), stop = K.r + (tr >= 0 ? 0.75 : PR * 0.8);
      if (tide > 0.5 && e.k !== 2 && inWater(st, e)) sp *= 0.7;
      if (K.boss || K.mini) { bossAI(st, e, K, players, tp, dt); sp = e.go ? sp * (e.fast || 1) : 0; dx = (e.gx || 0) - e.x; dz = (e.gz || 0) - e.z; dd = hyp(dx, dz) || 1; stop = 0.3; }
      if (e.k === 7) { dx = -dx; dz = -dz; if (hyp(e.x, e.z) > M.R - 2) { dx = -e.x + e.z * (e.id % 2 ? 1 : -1); dz = -e.z - e.x * (e.id % 2 ? 1 : -1); } dd = hyp(dx, dz) || 1; stop = -1; e.age = (e.age || 0) + dt; if (e.age > 16) { e.hp = 0; e.gone = true; continue; } }
      if (e.lunge > 0) { e.lunge -= dt; e.x += e.lx * 11 * dt; e.z += e.lz * 11 * dt; if (tp && bd < K.r + PR + 0.2) hurtP(st, tp, K.d, e); }
      else {
        if ((e.k === 3 || e.k === 6) && tr < 0 && dd < (e.k === 3 ? 5.2 : 4.5)) { gx = -dx / dd * 0.7; gz = -dz / dd * 0.7; } else if (dd > stop) { gx = dx / dd; gz = dz / dd; if (e.k === 1) { var w = Math.sin(st.sc * 4 + e.id) * 0.7; gx += dz / dd * w; gz -= dx / dd * w; } }
        // contournement des rochers
        for (j = 0; j < M.obs.length && e.k !== 2; j++) { var o = M.obs[j], ox = e.x - o.x, oz = e.z - o.z, od = hyp(ox, oz), mm = o.r + K.r + 0.5; if (od < mm) { var side = (ox * dz - oz * dx) > 0 ? 1 : -1; gx += (ox / od + -oz / od * side) * 1.1; gz += (oz / od + ox / od * side) * 1.1; } }
        var gl = hyp(gx, gz); if (gl > 1) { gx /= gl; gz /= gl; }
        e.mx = gx * sp; e.mz = gz * sp; e.x += (gx * sp + e.vx) * dt; e.z += (gz * sp + e.vz) * dt; var fr = Math.exp(-6 * dt); e.vx *= fr; e.vz *= fr;
      }
      // chacun sa petite place (voisins de la grille seulement)
      if (!K.boss) { var ck = (Math.floor(e.x / 2) + 32) * 64 + Math.floor(e.z / 2) + 32, B = st.G[ck]; if (B) for (j = 0; j < B.length; j++) { q = B[j]; if (q === e || q.hp <= 0 || KINDS[q.k].boss) continue; var sx = e.x - q.x, sz = e.z - q.z, sd = hyp(sx, sz), sm = (K.r + KINDS[q.k].r) * 0.9; if (sd < sm && sd > 1e-3) { var f = (sm - sd) * 0.35; e.x += sx / sd * f; e.z += sz / sd * f; } } }
      if (e.k !== 2) { for (j = 0; j < M.obs.length; j++) { var oo = M.obs[j], ax = e.x - oo.x, az = e.z - oo.z, ad = hyp(ax, az), am = oo.r + K.r * 0.8; if (ad < am && ad > 1e-3 && !K.boss) { e.x = oo.x + ax / ad * am; e.z = oo.z + az / ad * am; } } }
      d = hyp(e.x, e.z); if (d > M.R - K.r * 0.5) { e.x *= (M.R - K.r * 0.5) / d; e.z *= (M.R - K.r * 0.5) / d; }
      act(st, e, K, tp, bd, tr, dt);
    }
    st.E = st.E.filter(function (e) { return !e.gone; }); grid(st);
  }
  function act(st, e, K, tp, bd, tr, dt) {
    if (tr >= 0) { var r = st.rel[tr]; if (hyp(r.x - e.x, r.z - e.z) < K.r + 1) { drain(st, r, tr, dt * ech(st, 'r') * (e.k === 2 ? 4.2 : e.k === 4 ? 6 : 1.6)); e.eat = st.sc; } }
    if (!tp || e.k === 7) return;
    var reach = K.r + PR + 0.12;
    if (e.k !== 5 && e.k !== 3 && bd < reach && !(e.ct > st.sc)) { if (hurtP(st, tp, K.d, e)) e.ct = st.sc + (K.boss ? 0.9 : 1.1); }
    if (e.k === 1 && e.t <= 0 && bd < 5.5 && bd > 1.8) { e.t = 3.4 + st.rnd() * 1.5; e.stun = 0.5; var a = Math.atan2(tp.x - e.x, tp.z - e.z); e.lx = Math.sin(a); e.lz = Math.cos(a); e.lunge = 0.42; tele(st, e, 1, e.x, e.z, a, 4.6, 0.9, 0.5, 0); }
    else if (e.k === 3 && e.t <= 0 && bd < 8.5) { e.t = 2.7 + st.rnd(); if (e.puff) { e.puff = 0; enemyShot(st, e, Math.atan2(tp.x - e.x, tp.z - e.z), 5.4, K.d); } else { e.puff = 1; e.t = 0.55; } }
    else if (e.k === 4 && e.t <= 0 && bd < 2.8) { e.t = 4; e.stun = 0.9; tele(st, e, 0, e.x, e.z, 0, 2.5, 0, 0.9, K.d); }
    else if (e.k === 5 && bd < 1.5 && !e.fuse) { e.fuse = 1; e.stun = 0.85; tele(st, e, 0, e.x, e.z, 0, 2.1, 0, 0.8, K.d, { pop: 1 }); }
    else if (e.k === 5 && e.fuse) { e.hp = 0; e.gone = true; addXp(st, 1); }
    else if (e.k === 6 && e.t <= 0) { e.t = 4.2; event(st, ['chant', r1(e.x), r1(e.z)]); around(st, e.x, e.z, 3.6, function (q) { if (q === e || KINDS[q.k].boss) return; q.hp = Math.min(q.mhp, q.hp + q.mhp * (KINDS[q.k].mini ? 0.03 : 0.3)); q.hot = 2.5; }); }
  }
  function enemyShot(st, e, a, sp, dmg) { var r = KINDS[e.k].r; st.S.push({ id: ++st.uid, k: 0, x: e.x + Math.sin(a) * r, z: e.z + Math.cos(a) * r, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, a: a, life: 4.5, dmg: dmg, o: -1, hit: [] }); }

  /* ------------------------------ mini-boss et boss : une suite d'attaques toutes annoncées ------------------------------ */
  function bossAI(st, e, K, players, tp, dt) {
    if (!tp) { e.go = false; return; }
    if (!e.rage && e.hp < e.mhp * 0.5) { e.rage = 1; event(st, ['rage', e.k, r1(e.x), r1(e.z)]); }
    var sp = (e.rage ? 0.78 : 1) * (st.dif === 'dur' ? 0.88 : st.dif === 'facile' ? 1.2 : 1), R = st.M.R, i, a, far = players.reduce(function (m, p) { return hyp(p.x - e.x, p.z - e.z) > hyp(m.x - e.x, m.z - e.z) ? p : m; }, tp), rp = players[Math.floor(st.rnd() * players.length)];
    a = Math.atan2(tp.x - e.x, tp.z - e.z); e.go = !(e.busy > 0); if (e.busy > 0) e.busy -= dt; e.gx = tp.x; e.gz = tp.z; e.fast = 1;
    if (e.leap) { e.leap -= dt; var f = Math.min(1, dt / Math.max(dt, e.leap)); e.x += (e.jx - e.x) * f; e.z += (e.jz - e.z) * f; if (e.leap <= 0) e.leap = 0; e.go = false; }
    if (e.k === 11 && !e.leap) { var o = Math.atan2(e.x, e.z) + 0.5; e.gx = Math.sin(o) * R * 0.62; e.gz = Math.cos(o) * R * 0.62; }
    if (e.t > 0) return; e.seq++;
    var s = e.seq % (e.k === 8 ? 2 : e.k === 9 ? 2 : 4);
    if (e.k === 8) { if (s) { tele(st, e, 0, e.x, e.z, 0, 3.4, 0, 1.1 * sp, K.d); e.busy = 1.1 * sp; e.t = 3 * sp; } else { for (i = 0; i < 2 + Math.ceil(st.n / 2); i++) if (st.E.length < cap(st)) spawn(st, 0, e.x + (st.rnd() - 0.5) * 3, e.z + (st.rnd() - 0.5) * 3); event(st, ['appel', r1(e.x), r1(e.z)]); e.t = 3.4 * sp; } }
    else if (e.k === 9) { if (s) { a = Math.atan2(rp.x - e.x, rp.z - e.z); lane(st, e, a, 8, 1.8, 0.95 * sp, K.d); e.t = 2.5 * sp; } else { for (i = -1; i <= 1; i++) enemyShot(st, e, a + i * 0.35, 5.6, K.d * 0.6); e.t = 2 * sp; } }
    else if (e.k === 10) {
      if (s === 1) { players.slice(0, 2 + Math.ceil(st.n / 2)).forEach(function (p) { tele(st, e, 0, p.x + p.vx * 0.3, p.z + p.vz * 0.3, 0, 1.9, 0, 1.25 * sp, K.d * 0.8, { tar: 1 }); }); e.t = 3 * sp; e.busy = 0.8; }
      else if (s === 2) { tele(st, e, 2, e.x, e.z, a, 6.6, 0.68, 1.15 * sp, K.d); e.busy = 1.2 * sp; e.t = 2.7 * sp; }
      else if (s === 3) { e.jx = far.x; e.jz = far.z; e.leap = 1.5 * sp; tele(st, e, 0, far.x, far.z, 0, 3.5, 0, 1.5 * sp, K.d * 1.3); e.t = 3.5 * sp; }
      else { for (i = 0; i < 3; i++) tele(st, e, 0, e.x + Math.sin(a) * (2.2 + i * 2.6), e.z + Math.cos(a) * (2.2 + i * 2.6), 0, 1.6 + i * 0.35, 0, (0.8 + i * 0.32) * sp, K.d * 0.9); e.busy = 1.3; e.t = 2.8 * sp; }
    } else if (e.k === 11) {
      if (s === 1) { a = Math.atan2(rp.x - e.x, rp.z - e.z); lane(st, e, a, 13, 2.2, 1.15 * sp, K.d); e.t = 3 * sp; }
      else if (s === 2) { for (i = 0; i < 2 + st.n; i++) if (st.E.length < cap(st)) spawn(st, 2, e.x + (st.rnd() - 0.5) * 3, e.z + (st.rnd() - 0.5) * 3); event(st, ['appel', r1(e.x), r1(e.z)]); e.t = 2.6 * sp; }
      else if (s === 3) { var m = 7 + Math.min(5, st.n); for (i = 0; i < m; i++) enemyShot(st, e, a + (i - (m - 1) / 2) * 0.2, 5.2, K.d * 0.6); e.t = 2.4 * sp; }
      else { for (i = 0; i < 4 + st.n; i++) { var q = players[i % players.length], c = st.rnd() * 6.283, d2 = i < players.length ? 0.4 : 2 + st.rnd() * 2; tele(st, e, 0, q.x + Math.sin(c) * d2, q.z + Math.cos(c) * d2, 0, 1.6, 0, (1.1 + (i % 3) * 0.25) * sp, K.d * 0.8); } e.t = 3 * sp; }
    } else {
      if (s === 1) { var inn = e.seq % 8 < 4; e.busy = 1.7 * sp; if (inn) tele(st, e, 3, e.x, e.z, 0, 9, 3.1, 1.7 * sp, K.d * 1.1); else tele(st, e, 0, e.x, e.z, 0, 5, 0, 1.4 * sp, K.d * 1.1); e.t = 2.7 * sp; }
      else if (s === 2) { for (i = 0; i < 4; i++) tele(st, e, 1, e.x, e.z, a + i * Math.PI / 2 * (e.rage ? 0.5 : 1), 12, 1.5, (1.1 + i * 0.3) * sp, K.d * 0.9); e.busy = 2.1 * sp; e.t = 3.2 * sp; }
      else if (s === 3) { var nb = 12 + Math.min(4, st.n); for (i = 0; i < nb; i++) enemyShot(st, e, a + i / nb * 6.283, 4.2, K.d * 0.6); e.t = 2 * sp; }
      else { var L = []; st.rel.forEach(function (r, k) { if (r.on) L.push(k); }); if (L.length) { var k2 = L[Math.floor(st.rnd() * L.length)], r3 = st.rel[k2]; tele(st, e, 0, r3.x, r3.z, 0, 2.4, 0, 2.2 * sp, K.d, { relais: k2 }); e.jx = r3.x * 0.55; e.jz = r3.z * 0.55; e.leap = 0.5; } e.t = 3 * sp; }
    }
  }
  function lane(st, e, a, len, w, T, dmg) { var tx = e.x + Math.sin(a) * len, tz = e.z + Math.cos(a) * len, d = hyp(tx, tz), L = st.M.R - 1; if (d > L) { tx *= L / d; tz *= L / d; } a = Math.atan2(tx - e.x, tz - e.z); tele(st, e, 1, e.x, e.z, a, hyp(tx - e.x, tz - e.z) + 0.6, w, T, dmg); e.busy = T + 0.35; e.dash = { t: T, x: tx, z: tz }; }

  /* ------------------------------ chef d'orchestre : vagues, événements, boss ------------------------------ */
  function wave(st, B, list, arc) {
    var a0 = st.rnd() * 6.283, i = 0, lim = cap(st);
    while (B > 0 && st.E.length < lim && i++ < 60) { var k = list[Math.floor(st.rnd() * list.length)]; if (KINDS[k].c > B + 1) k = 0; B -= KINDS[k].c; var q = edge(st, arc == null ? st.rnd() * 6.283 : a0 + (st.rnd() - 0.5) * arc); spawn(st, k, q[0], q[1]); }
  }
  function budget(st) { var u = (st.clock * 3) % 1; return (4.6 + 17 * st.clock) * (0.4 + 0.44 * st.n) * DIFF[st.dif].b * (0.7 + 0.55 * u) * (boss(st) ? 0.42 : 1); }
  function pool(st) { var c = st.clock, L = [0, 0, 0, 0]; if (c > 0.05) L.push(1, 1); if (c > 0.12) L.push(2, 2); if (c > 0.2) L.push(3); if (c > 0.3) L.push(5, 5, 3); if (c > 0.38) L.push(4); if (c > 0.5) L.push(6, 1, 3); if (c > 0.65) L.push(4, 5, 2); return L; }
  function director(st, dt) {
    st.calm = Math.max(0, (st.calm || 0) - dt); var b = boss(st);
    while (st.pi < st.plan.length && st.clock >= st.plan[st.pi].at && !(b && st.plan[st.pi].k === 'boss')) {
      var q = st.plan[st.pi++], e, i, a;
      if (q.k === 'boss' || q.k === 'mini') { e = edge(st, null, st.M.R * 0.55); spawn(st, q.e, e[0], e[1], { t: 2.6 }); event(st, [q.k, q.e]); if (q.k === 'boss') { st.calm = 4; b = boss(st); } continue; }
      event(st, ['evt', q.k]); st.waveT = Math.max(st.waveT, 7);
      if (q.k === 'ruee') wave(st, budget(st) * 1.5, [0], 0.9); else if (q.k === 'nuee') wave(st, budget(st) * 1.25, [2], 6.3);
      else if (q.k === 'cercle') { var m = Math.min(cap(st) - st.E.length, 8 + 2 * st.n); for (i = 0; i < m; i++) { a = edge(st, i / m * 6.283); spawn(st, i % 4 === 3 && st.clock > 0.1 ? 1 : 0, a[0], a[1]); } }
      else if (q.k === 'brouillard') { st.fog = 16; wave(st, budget(st), [1, 1, 0], 6.3); }
      else if (q.k === 'panne') { var on = []; st.rel.forEach(function (r, k) { if (r.on) on.push(k); }); if (on.length > 1) drain(st, st.rel[on[Math.floor(st.rnd() * on.length)]], on[0], 0); if (on.length > 1) { i = on[Math.floor(st.rnd() * on.length)]; drain(st, st.rel[i], i, 999); } }
      else if (q.k === 'etoiles') { for (i = 0; i < 4 + st.n; i++) { a = edge(st, null, Math.sqrt(st.rnd()) * st.M.R * 0.85); tele(st, null, 0, a[0], a[1], 0, 1.7, 0, 1.4 + i * 0.35, 16, { pop: 1 }); if (i % 3 === 0) st.falling = (st.falling || []).concat([{ t: 1.5 + i * 0.35, x: a[0], z: a[1] }]); } }
      else if (q.k === 'dore') { a = edge(st, null, st.M.R * 0.6); spawn(st, 7, a[0], a[1]); }
    }
    if (st.falling) st.falling = st.falling.filter(function (f) { f.t -= dt; if (f.t <= 0) { drop(st, f.x, f.z); return false; } return true; });
    st.fog = Math.max(0, (st.fog || 0) - dt); st.freeze = Math.max(0, st.freeze - dt);
    st.waveT -= dt * (st.E.length < 2 + st.n * 0.6 ? 2.2 : 1);
    if (st.waveT <= 0 && !st.calm && !st.rush) { st.waveT = 9.5 - 2.4 * st.clock; st.waveN++; wave(st, budget(st), pool(st), st.waveN % 3 ? 1.6 : 6.3); }
  }
  function stepMech(st, dt) {
    if (st.ar === 'gare') {
      var T = train(st.sc, st.M.R), was = train(st.sc - dt, st.M.R); if (T.warn && !was.warn) event(st, ['cloche']);
      if (T.x !== null) { var lo = Math.min(T.x, T.x - T.dir * TRAIN.len), hi = Math.max(T.x, T.x - T.dir * TRAIN.len);
        st.E.forEach(function (e) { if (Math.abs(e.z) < TRAIN.w + KINDS[e.k].r * 0.6 && e.x > lo - 0.5 && e.x < hi + 0.5 && !(e.tr > st.sc)) { e.tr = st.sc + 1.5; hurtE(st, e, KINDS[e.k].boss ? 160 : KINDS[e.k].mini ? 150 : 900, null, '', { kz: e.z < 0 ? -9 : 9, kx: 0.01 }); } });
        up(st).forEach(function (p) { if (Math.abs(p.z) < TRAIN.w + PR * 0.7 && p.x > lo && p.x < hi) { if (hurtP(st, p, 26, null)) { p.vz = (p.z < 0 ? -1 : 1) * 12; p.inv = 0.9; } p.z += (p.z < 0 ? -1 : 1) * 9 * dt; } }); }
    }
    st.rel.forEach(function (r) { r.hurt = Math.max(0, r.hurt - dt); r.fix = Math.max(0, (r.fix || 0) - dt); });
    st.E.forEach(function (e) { if (e.dash) { e.dash.t -= dt; if (e.dash.t <= 0) { e.x += (e.dash.x - e.x) * 0.45; e.z += (e.dash.z - e.z) * 0.45; if (e.dash.t < -0.25) e.dash = null; } } });
    for (var i = st.I.length - 1; i >= 0; i--) if ((st.I[i].life -= dt) <= 0) st.I.splice(i, 1);
  }
  function step(st, dt) {
    st.sc += dt; st.clock = Math.min(1, st.clock + dt * (st.rush ? 7 : 1) / st.night);
    var on = 0; st.rel.forEach(function (r) { if (r.on) on++; }); st.litSum += on / st.rel.length * dt; st.litT += dt;
    grid(st); director(st, dt); grid(st); stepEnemies(st, dt); stepZones(st, dt); stepPlayers(st, dt); stepShots(st, dt); stepTele(st, dt); stepMech(st, dt);
    st.E = st.E.filter(function (e) { return !e.gone; });
    if (!st.offer && st.xp >= xpNeed(st)) levelUp(st);
  }

  /* ------------------------------ fin de nuit ------------------------------
   * Aube : 1 étoile. +1 si la lumière a tenu (relais allumés ≥ 95 % de la nuit). +1 si au plus une chute pour trois joueurs, et les 3 boss battus.
   * Défaite : 1 étoile seulement si le dernier quart de la nuit est atteint. */
  function result(st) {
    var win = st.win, lit = st.litT ? st.litSum / st.litT : 0, okL = lit >= 0.95, okF = st.falls <= Math.floor(st.n / 3) && st.bossDone >= 3;
    var h = hour(st.clock), best = active(st).map(function (id) { return st.pl[id]; });
    return { win: win, stars: win ? 1 + (okL ? 1 : 0) + (okF ? 1 : 0) : st.clock > 0.75 ? 1 : 0, label: win ? 'Vous avez vu l’aube !' : 'La nuit a gagné à ' + h, lit: Math.round(lit * 100), okL: okL, okF: okF, best: best,
      lines: [['Relais allumés', Math.round(lit * 100) + ' % de la nuit'], ['Chutes', String(st.falls)], ['Boss chassés', st.bossDone + ' sur 3'], ['Combos', String(st.combos)], ['Monstres repoussés', String(st.kills)]] };
  }
  function hour(c) { var m = Math.round((22 * 60 + c * 8 * 60) / 5) * 5 % 1440, h = Math.floor(m / 60); return h + ' h ' + ('0' + m % 60).slice(-2); }
  function hostTick(st, dt) {
    st.T += dt; if (st.done) return null;
    st.ev = st.ev.filter(function (e) { return st.T - e.at < 0.6; });
    var A = active(st);
    if (st.ph === 'end') { st.done = true; var r = result(st); st.res = r; return { coop: { win: r.win, stars: r.stars, label: r.label, lines: r.lines } }; }
    if (!A.length) { st.ph = 'end'; st.win = false; return null; }
    st.t += dt;
    if (st.ph === 'choix') { var all = A.every(function (id) { return st.pl[id].role >= 0; }); if (all && !st.allAt) st.allAt = st.t; if (!all) st.allAt = 0; if (st.t >= PICK_S || (all && st.t - st.allAt > 1.2)) startNight(st); return null; }
    if (st.ph === 'cd') { if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; } return null; }
    if (st.offer) {
      st.offT -= dt; if (st.offT <= 0) A.forEach(function (id) { if (st.offer[id]) autoPick(st, st.pl[id]); });
      if (!A.some(function (id) { return st.offer[id]; })) { st.offer = null; A.forEach(function (id) { st.pl[id].inv = Math.max(st.pl[id].inv, 0.5); }); }
    }
    st.acc += dt * (st.offer ? SLOW : 1);
    while (st.acc >= STEP - 1e-9 && st.ph === 'run') {
      st.acc -= STEP; step(st, STEP);
      if (!up(st).length) { st.ph = 'end'; st.win = false; st.offer = null; event(st, ['fin', 0]); }
      else if (st.clock >= 1) { st.ph = 'end'; st.win = true; st.offer = null; st.E = []; st.S = []; st.X = []; event(st, ['fin', 1]); }
    }
    return null;
  }
  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || typeof m !== 'object' || st.gone[pid]) return;
    if (m.t === 'mv') { var v = global.Party3D.readMove(m); p.ix = v.x; p.iz = v.z; }
    else if (m.t === 'role') { if (st.ph === 'choix' && Math.floor(m.k) === m.k && m.k >= 0 && m.k < ROLES.length) takeRole(st, p, m.k); }
    else if (m.t === 'up') { if (st.offer && m.n === st.offN && Math.floor(m.k) === m.k) pick(st, p, m.k); }
    else if (m.t === 'bt' && m.d === 1 && st.ph === 'run' && !p.down) { if (m.id === 'esq') p.wantD = 0.2; else if (m.id === 'comp') p.wantS = 0.3; /* appui un peu en avance : gardé un instant */ }
  }
  function hostLeave(st, pid) { if (!st.pl[pid] || st.gone[pid]) return; st.gone[pid] = true; if (st.offer) delete st.offer[pid]; st.S = st.S.filter(function (s) { return s.o !== st.pl[pid].i; }); }
  function hostConn(st, pid, on) { var p = st.pl[pid]; if (p && !on) { p.ix = 0; p.iz = 0; } }

  /* ------------------------------ snapshot : tableaux d'entiers (positions ×10) ------------------------------ */
  function q10(x) { return Math.round(x * 10); }
  function snapshot(st, pid) {
    var A = active(st), P = [], E = [], S = [], run = st.ph === 'run' || st.ph === 'end';
    A.forEach(function (id) {
      var p = st.pl[id], f = (p.down ? 1 : 0) | (p.dashT > 0 ? 2 : 0) | (p.inv > 0 ? 4 : 0) | (p.star > 0 ? 8 : 0) | (p.aura > 0 ? 16 : 0) | (st.near && st.near[id] ? 32 : 0) | (p.dome ? 64 : 0) | (p.sh > 0 ? 128 : 0) | (p.slow > 0 ? 256 : 0) | (st.offer && st.offer[id] ? 512 : 0) | (p.lit ? 1024 : 0);
      P.push([id, p.i, p.role, r2(p.x), r2(p.z), r2(p.a), Math.ceil(p.hp), p.mhp, f, r2(p.role < 0 ? 0 : p.skT / (p.skM || ROLES[p.role].cd)), r2(p.daT / 2.1), r2(p.rev), p.nAtk, r2(p.spd), U(p, 'luciole')]);
    });
    for (var i = 0; i < st.E.length; i++) { var e = st.E[i], fl = (e.burn > 0 ? 1 : 0) | (e.wet > 0 ? 2 : 0) | (e.oil > 0 ? 4 : 0) | (e.mark > 0 ? 8 : 0) | (e.stun > 0 || st.freeze > 0 ? 16 : 0) | (e.born > 0 ? 32 : 0) | (e.puff || e.fuse || e.rage ? 64 : 0) | (e.hot > 0 ? 128 : 0); E.push(e.id, e.k * 256 + fl, q10(e.x), q10(e.z), Math.max(1, Math.ceil(e.hp / e.mhp * 20))); }
    for (i = Math.max(0, st.S.length - 44); i < st.S.length; i++) { var s = st.S[i]; S.push(s.id, s.k, q10(s.x), q10(s.z), Math.round(Math.atan2(s.vx, s.vz) * 40), Math.round(hyp(s.vx, s.vz))); }
    var out = { T: r2(st.T), ph: st.ph, ar: st.ar, n: st.n, dif: st.dif, t: r2(st.t), sc: r2(st.sc), ck: Math.round(st.clock * 1000), cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0, P: P, ev: st.ev };
    if (st.ph === 'choix') { out.left = Math.ceil(PICK_S - st.t); return out; }
    var bs = boss(st);
    out.R = [].concat.apply([], st.rel.map(function (r) { return [Math.round(r.l), (r.on ? 1 : 0) | (r.hurt > 0 ? 2 : 0) | (r.fix > 0 ? 4 : 0)]; }));
    if (run) {
      out.E = E; out.S = S; out.lv = st.lvl; out.xp = Math.round(Math.min(1, st.xp / xpNeed(st)) * 100); out.fg = st.fog > 0 ? 1 : 0; out.fz = st.freeze > 0 ? 1 : 0;
      out.Z = st.Z.map(function (z) { return [z.id, z.t, q10(z.x), q10(z.z), q10(z.r), r1(z.life)]; });
      out.X = st.X.map(function (x) { return [x.id, x.s, q10(x.x), q10(x.z), r2(x.a), q10(x.r), q10(x.s === 2 ? x.w : x.w), r2(Math.max(0, x.t)), r2(x.T)]; });
      out.I = st.I.map(function (o) { return [o.id, o.t, q10(o.x), q10(o.z), o.life < 5 ? 1 : 0]; });
      if (st.lys.length) out.L = st.lys.map(function (l) { return Math.ceil(l.cd); });
      if (bs) out.B = [bs.k, Math.ceil(bs.hp / bs.mhp * 100), bs.id]; else { var mi = st.E.filter(function (q) { return KINDS[q.k].mini; })[0]; if (mi) out.B = [mi.k, Math.ceil(mi.hp / mi.mhp * 100), mi.id]; }
      if (st.offer) { out.on = st.offN; out.ot = r1(Math.max(0, st.offT)); out.ow = A.filter(function (id) { return st.offer[id]; }).length; if (st.offer[pid]) out.of = st.offer[pid]; }
      if (st.pl[pid]) out.up = st.pl[pid].up;
    }
    if (st.res) out.res = { w: st.res.win ? 1 : 0, s: st.res.stars, l: st.res.label, li: st.res.lines, okL: st.res.okL ? 1 : 0, okF: st.res.okF ? 1 : 0, P: A.map(function (id) { var p = st.pl[id]; return [p.i, p.role, Math.round(p.dmg), p.kills, p.revs, p.relit]; }) };
    return out;
  }

  /* ================================ robots ================================ */
  var LV = { facile: { th: 0.3, dodge: 0.25, sk: 0.05, keep: 0.6 }, normal: { th: 0.6, dodge: 0.75, sk: 0.16, keep: 0.9 }, fort: { th: 1, dodge: 1, sk: 0.4, keep: 1.05 } };
  var LIKE = { force: 5, cadence: 5, multi: 5, maitre: 6, vie: 4, crit: 3, recup: 3, zone: 3, regen: 3, armure: 3, luciole: 4, dos: 3, eclat: 3, brule: 3, secours: 2.5, allume: 2, perce: 3, souffle: 4, vampire: 3, portee: 2 };
  function hash(s, k) { var h = k * 7919 | 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return ((h >>> 0) % 1009) / 1009; }
  function bot(snap, pid, level) {
    var L = LV[level] || LV.normal, me = null, i, j; snap.P.forEach(function (e) { if (e[0] === pid) me = e; }); if (!me) return null;
    if (snap.ph === 'choix') {
      if (me[2] >= 0 || snap.t < 0.8 + hash(pid, 3) * 2) return null;
      var taken = {}; snap.P.forEach(function (e) { taken[e[2]] = 1; }); var F = [[0, 1], [2, 3], [4, 5], [6, 7]].reduce(function (a, q) { return a.concat(q.filter(function (k) { return !taken[k]; }).map(function (k) { return [k, (taken[q[0]] || taken[q[1]] ? 0.5 : 0) + Math.random()]; })); }, []);
      F.sort(function (a, b) { return b[1] - a[1]; }); return F.length ? { t: 'role', k: F[0][0] } : null;
    }
    if (snap.ph !== 'run') return null;
    if (snap.of) {
      if (Math.random() > 0.08) return null; var bi = 0, bs = -1; snap.of.forEach(function (u, k) { var s = (LIKE[UPS[u].id] || 1) + Math.random() * (level === 'facile' ? 8 : level === 'fort' ? 0.5 : 3); if (s > bs) { bs = s; bi = k; } }); return { t: 'up', n: snap.on, k: bi };
    }
    var M = carte(snap.ar, snap.n), x = me[3], z = me[4], down = me[8] & 1, E = [], nx = 0, nz = 0, near = 0, close = 1e9, tgt = null;
    for (i = 0; i < snap.E.length; i += 5) { var e = { k: snap.E[i + 1] >> 8, f: snap.E[i + 1] & 255, x: snap.E[i + 2] / 10, z: snap.E[i + 3] / 10 }; if (e.f & 32) continue; e.d = hyp(e.x - x, e.z - z) - KINDS[e.k].r; E.push(e); if (e.d < close) { close = e.d; tgt = e; } if (e.d < 6) near++; if (e.d < 2.6 && !(e.f & 16) && e.k !== 7) { var w = (2.7 - Math.max(0, e.d)) / (e.d + KINDS[e.k].r + 0.3) * (e.k === 5 ? 2 : 1); nx += (x - e.x) * w; nz += (z - e.z) * w; } }
    if (Math.random() > L.th) return null;
    // danger annoncé : sortir par le plus court
    var bad = null; (snap.X || []).forEach(function (q) { var t = { s: q[1], x: q[2] / 10, z: q[3] / 10, a: q[4], r: q[5] / 10, w: q[6] / 10 }; if (inside(t, x, z, 0.7) && (!bad || q[7] < bad.t)) { bad = t; bad.t = q[7]; } });
    var T = snap.ar === 'gare' ? train(snap.sc, M.R) : null; if (T && (T.warn || T.x !== null) && Math.abs(z) < 2.3) bad = { s: 1, x: -M.R, z: 0, a: Math.PI / 2, r: 2 * M.R, w: 3.6, t: 1 };
    if (bad && hash(pid, Math.floor(snap.sc / 2)) < L.dodge) {
      var best = null, bd = 1e9; for (i = 0; i < 16; i++) for (j = 1; j <= 3; j++) { var a = i / 16 * 6.283, px = x + Math.sin(a) * j * 1.3, pz = z + Math.cos(a) * j * 1.3; if (hyp(px, pz) > M.R - 0.6 || inside(bad, px, pz, 0.55)) continue; if (j < bd) { bd = j; best = [px - x, pz - z]; } }
      if (best) { if (!down && me[10] <= 0 && bad.t < 0.5 && bd > 1 && Math.random() < L.dodge * 0.5) return { t: 'bt', id: 'esq', d: 1 }; return mv(best[0], best[1]); }
    }
    for (i = 0; i < snap.S.length; i += 6) if (snap.S[i + 1] === 0) { var sx = snap.S[i + 2] / 10 - x, sz = snap.S[i + 3] / 10 - z, sa = snap.S[i + 4] / 40, dd = hyp(sx, sz); if (dd < 2.6 && -(sx * Math.sin(sa) + sz * Math.cos(sa)) > dd * 0.8) { var sd = sx * Math.cos(sa) - sz * Math.sin(sa) > 0 ? -1 : 1; nx += Math.cos(sa) * sd * 2.4 * L.dodge; nz += -Math.sin(sa) * sd * 2.4 * L.dodge; } }
    var mates = snap.P.filter(function (e) { return e[0] !== pid; }), ups = mates.filter(function (e) { return !(e[8] & 1); }), gx = 0, gz = 0, cx = 0, cz = 0;
    if (down) { var h = null, hd = 1e9; ups.forEach(function (e) { var d = hyp(e[3] - x, e[4] - z); if (d < hd) { hd = d; h = e; } }); return h ? mv(h[3] - x, h[4] - z) : mv(0, 0); }
    // esquive de survie, compétence au bon moment
    var hpr = me[6] / me[7], R = ROLES[me[2]]; if (hpr < 0.5 && close < 1 && me[10] <= 0 && Math.random() < 0.3 * L.dodge) return { t: 'bt', id: 'esq', d: 1 };
    if (me[9] <= 0 && Math.random() < L.sk) { var hurt = snap.P.filter(function (e) { return !(e[8] & 1) && e[6] / e[7] < 0.65 && hyp(e[3] - x, e[4] - z) < 4; }).length, use = R.id === 'tambour' ? hurt > 0 || near > 5 : R.id === 'rempart' ? (near >= 4 && hpr < 0.8) || hurt > 1 || (snap.B && close < 4) : R.id === 'pluie' ? near >= 3 || hurt > 0 : near >= 3 || (snap.B && near > 0); if (use) return { t: 'bt', id: 'comp', d: 1 }; }
    ups.forEach(function (e) { cx += e[3]; cz += e[4]; }); if (ups.length) { cx = cx / ups.length - x; cz = cz / ups.length - z; }
    // relever un ami, sinon relais le plus faible, bonus, sinon rester groupés
    var goal = null, gd, dn = mates.filter(function (e) { return e[8] & 1; }).sort(function (a, b) { return hyp(a[3] - x, a[4] - z) - hyp(b[3] - x, b[4] - z); })[0];
    if (dn && hpr > 0.25) { var closer = ups.filter(function (e) { return hyp(e[3] - dn[3], e[4] - dn[4]) < hyp(x - dn[3], z - dn[4]) - 0.3; }).length; if (closer < (level === 'facile' ? 1 : 2)) goal = [dn[3], dn[4], 1.0, 1]; }
    if (!goal) { var wr = -1, ws = 1e9; M.rel.forEach(function (r, k) { var l = snap.R[k * 2], c = 0; if (l > 86 && snap.R[k * 2 + 1] & 1) return; ups.forEach(function (e) { if (hyp(e[3] - r.x, e[4] - r.z) < 2.6) c++; }); if (c >= 2) return; var s = l * 0.12 + hyp(r.x - x, r.z - z) * 0.9 + hash(pid, k + 9) * 4 - (snap.R[k * 2 + 1] & 2 ? 4 : 0); if (s < ws) { ws = s; wr = k; } }); if (wr >= 0) goal = [M.rel[wr].x, M.rel[wr].z, 1.7, 0]; }
    if (snap.I) snap.I.forEach(function (it) { var ix = it[2] / 10, iz = it[3] / 10, d = hyp(ix - x, iz - z); if (d < (it[1] === 0 && hpr > 0.8 ? 0 : 5) && (!goal || !goal[3])) goal = [ix, iz, 0, 0]; });
    if (hpr < 0.45 && (!goal || !goal[3])) { var lit = null, ld = 1e9; M.rel.forEach(function (r, k) { if (snap.R[k * 2 + 1] & 1) { var d = hyp(r.x - x, r.z - z); if (d < ld) { ld = d; lit = r; } } }); if (lit) goal = [lit.x, lit.z, 1.6, 0]; }
    if (goal) { gd = hyp(goal[0] - x, goal[1] - z); if (gd > goal[2]) { gx = (goal[0] - x) / gd; gz = (goal[1] - z) / gd; } } else if (tgt) { var want = R.atk.range * 0.72 * L.keep, dx = tgt.x - x, dz = tgt.z - z, d2 = hyp(dx, dz) || 1, s2 = d2 - want; gx = dx / d2 * clamp(s2, -1, 1); gz = dz / d2 * clamp(s2, -1, 1); }
    var cl = hyp(cx, cz); if (cl > 5 && !(goal && goal[3])) { gx += cx / cl * 0.7; gz += cz / cl * 0.7; }
    if (R.atk.range < 4 && tgt && hpr > 0.45) { nx *= 0.25; nz *= 0.25; }
    var nl = hyp(nx, nz), cap2 = goal && goal[3] ? 0.75 : 1.6; if (nl > cap2) { nx *= cap2 / nl; nz *= cap2 / nl; } gx += nx; gz += nz;
    var D = hyp(x, z); if (D > M.R - 2) { gx -= x / D * (D - M.R + 2) * 0.8; gz -= z / D * (D - M.R + 2) * 0.8; }
    M.obs.forEach(function (o) { var ox = x - o.x, oz = z - o.z, od = hyp(ox, oz); if (od < o.r + 0.9 && ox * gx + oz * gz < 0) { var sg = ox * gz - oz * gx > 0 ? 1 : -1; gx += -oz / od * sg * -0.9; gz += ox / od * sg * -0.9; gx += ox / od * 0.3; gz += oz / od * 0.3; } });
    return mv(gx, gz);
    function mv(a, b) { var l = hyp(a, b); if (l < 0.12) return { t: 'mv', x: 0, z: 0 }; if (l > 1 || l > 0.5) { a /= l; b /= l; } return { t: 'mv', x: r2(a), z: r2(b) }; }
  }

  global.RelaisCore = { DIFF: DIFF, ECH: ECH, ROLES: ROLES, UPS: UPS, UI: UI, KINDS: KINDS, ITEMS: ITEMS, COMBOS: COMBOS, ARENES: ARENES, TRAIN: TRAIN, HALO: HALO, PR: PR, STEP: STEP, UP_S: UP_S, PICK_S: PICK_S, REV_S: REV_S, CD_S: CD_S, SELF_REV: SELF_REV,
    arene: arene, carte: carte, maree: maree, train: train, movePlayer: movePlayer, inside: inside, hour: hour, hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot,
    _t: { step: step, spawn: spawn, grid: grid, hurtE: hurtE, hurtP: hurtP, zone: zone, tele: tele, skill: skill, levelUp: levelUp, roll: roll, pick: pick, drop: drop, gain: gain, startNight: startNight, result: result, boss: boss, up: up, drain: drain, cap: cap, wave: wave, U: U } };
})(typeof window !== 'undefined' ? window : globalThis);
