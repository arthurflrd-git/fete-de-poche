/* Cuisine Panique — règles pures (aucun DOM). L'hôte fait autorité.
 * Une cuisine = une grille de cases ; des postes (bacs, planches, fourneaux, mixeur, assiettes, évier, passe-plat…)
 * tenus par des objets. Deux boutons contextuels : « a » (prendre / poser) et « b » (couper, laver, lancer, éteindre, élan…).
 * Un « chef de brigade » (plan) calcule pour chaque joueur le prochain geste utile : il guide les robots
 * et sert d'aide aux joueurs perdus.
 */
(function (global) {
  'use strict';
  var STEP = 1 / 40, PR = 0.3, CD_S = 3.2, GAME_S = 210, SPEED = 3.7;

  /* ------------------------------ ingrédients et recettes ------------------------------ */
  // C = coupé, K = cuit, M = mixé, R = tel quel, B = brûlé
  var ING = {
    sa: { n: 'Salade', r: ['C'] }, ch: { n: 'Chaussette', r: ['C'] }, pa: { n: 'Pain', r: [] }, ca: { n: 'Canard de bain', r: ['K'] },
    oe: { n: 'Œuf de dragon', r: ['K'] }, pi: { n: 'Piment', r: ['C'] }, cx: { n: 'Cactus', r: ['M'] }, gl: { n: 'Glace', r: [] },
    pe: { n: 'Pelote de laine', r: ['K'] }, fr: { n: 'Fromage', r: ['C'] }, sv: { n: 'Savon', r: ['C'] }, po: { n: 'Poulpe', r: ['C', 'K'] }
  };
  var REC = [
    { n: 'Salade de chaussette', c: ['saC', 'chC'] },
    { n: 'Burger de canard', c: ['paR', 'caK'] },
    { n: 'Glace au piment', c: ['glR', 'piC'] },
    { n: 'Spaghettis en laine', c: ['peK', 'frC'] },
    { n: 'Smoothie de cactus', c: ['cxM', 'glR'] },
    { n: 'Omelette de dragon', c: ['oeK', 'piC'] },
    { n: 'Poulpe grognon', c: ['poK', 'saC'] },
    { n: 'Croque-savon', c: ['paR', 'svC', 'frC'] },
    { n: 'Burger impossible', c: ['paR', 'caK', 'chC', 'frC'] },
    { n: 'Soupe qui pique', c: ['poK', 'cxM', 'piC'] },
    { n: 'Croque-dragon', c: ['paR', 'oeK', 'frC'] }
  ];
  REC.forEach(function (r) {
    r.w = 0; r.c.forEach(function (x) { r.w += 1 + ING[x.slice(0, 2)].r.length; });
    r.v = 6 + r.w * 3;
  });

  /* ------------------------------ cuisines ------------------------------ */
  // # mur · . sol · = plan de travail · B planche · F fourneau · M mixeur · A assiettes · E évier · S passe-plat · X extincteur
  // P poubelle · 1-7 bacs · v ^ tapis roulant (boucle) · ~ route · g portillon (s'ouvre si un côté n'a plus personne)
  var MAPS = {
    mamie: { n: 'Chez Mamie', bins: ['sa', 'ch', 'pa', 'ca', 'pe', 'fr', 'sv'], menu: [0, 1, 3, 7, 8], tip: 'Tout le monde partout !',
      s: ['#1234=567#', '=........=', 'B........A', 'B..====..S', '=..=BB=..S', 'F........E', 'F........=', 'F........X', '#=P====P=#'],
      l: ['#123=4==567#', '=..........=', 'B..........A', 'B..======..S', '=..=BBBB=..S', 'F..........E', 'F..........E', 'F..==FF==..=', '=..........X', '#=P======P=#'] },
    cloison: { n: 'Le Grand Hôtel', bins: ['gl', 'pi', 'oe', 'cx', 'po', 'sa'], menu: [2, 5, 4, 6, 9], tip: 'Un mur au milieu : passez-vous tout !',
      s: ['#12=3#=FF=#', '4....=....F', '5....=....=', 'B....=....M', 'B....g....A', '=....=....S', '6....X....S', '=....P....=', '#=E==#====#'],
      l: ['#12=3=#=FFF=#', '4.....=.....F', '5.....=.....M', 'B.....=.....M', 'B.....=.....A', 'B.....g.....=', 'B.....=.....S', '6.....X.....S', '=.....P.....=', '#=EE==#==F==#'] },
    usine: { n: 'L’Usine à tapis', bins: ['pa', 'ca', 'sv', 'fr', 'pe', 'ch', 'sa'], menu: [1, 3, 7, 0, 8], tip: 'Le tapis roulant fait la navette.',
      s: ['#123=##=FF=#', '4....v^....F', '5....v^....=', 'B....v^....A', 'B....v^....S', '=....v^....S', '6....v^....=', '7....gg....E', '#=PX=##=XP=#'],
      l: ['#123=##=FFFF#', '4....v^.....F', '5....v^.....=', 'B....v^.....A', 'B....v^.....=', 'B....v^.....S', 'B....v^.....S', '=....v^.....=', '6....v^.....E', '7....gg.....=', '#=PX=##=XP==#'] },
    bateau: { n: 'Le Rafiot', bins: ['pa', 'ca', 'po', 'sa', 'cx', 'gl', 'pi'], menu: [1, 6, 4, 2, 9], tip: 'Ça tangue : accroche-toi !',
      s: ['#=12345==#', '6........B', '7........B', '=........=', '#=.X==P.=#', '=........A', 'F........S', 'F........S', 'M........E', '#==F==F==#'],
      l: ['#=123=45==6#', '7..........B', '=..........B', '=..........B', '=..........=', '#=.=XB=P.==#', '=..........A', 'F..........S', 'F..........S', 'M..........E', '#=F=FM=F===#'] },
    route: { n: 'Resto-route', bins: ['sa', 'ch', 'oe', 'pi', 'pa', 'ca', 'fr'], menu: [0, 1, 5, 10, 8], tip: 'Regarde avant de traverser !',
      s: ['#1234=567#', '=........B', '=...==...B', 'P........=', '~~~~~~~~~~', '~~~~~~~~~~', '=........A', 'F........S', 'F........S', '=........E', '#=F=X=P==#'],
      l: ['#1234==567##', '=..........B', '=...====...B', 'P..........B', '~~~~~~~~~~~~', '~~~~~~~~~~~~', '=..........A', 'F..........S', 'F...====...S', 'F..........E', '#=F=FX==P==#'] }
  };
  var MAP_IDS = ['mamie', 'cloison', 'usine', 'bateau', 'route'];
  var DIFF = {
    facile: { pat: 100, rate: 0.8, cook: 1, burn: 15, fire: 9, ev: [27, 34], dirty: false, pen: 4, th: 0.8 },
    normale: { pat: 78, rate: 1, cook: 1, burn: 10, fire: 7, ev: [19, 26], dirty: true, pen: 6, th: 1 },
    difficile: { pat: 60, rate: 1.2, cook: 1, burn: 7, fire: 5, ev: [13, 18], dirty: true, pen: 8, th: 1.12 }
  };
  var ORDER_EVERY = [0, 24, 15, 11.5, 9.2, 7.8, 6.6, 5.8, 5.2];
  // pièces attendues pour 1, 2 et 3 étoiles (partie normale, par nombre de joueurs présents au départ)
  // = recette moyenne d'une brigade de robots « normaux », mesurée cuisine par cuisine pour 1 à 8 joueurs
  var GOAL = {
    mamie: [0, 100, 240, 410, 540, 605, 730, 860, 975], cloison: [0, 80, 185, 305, 440, 505, 525, 690, 705], usine: [0, 60, 130, 345, 350, 470, 480, 645, 660],
    bateau: [0, 75, 165, 320, 450, 540, 655, 755, 870], route: [0, 70, 160, 315, 435, 490, 605, 710, 835]
  }, STARS = [0.4, 0.95, 1.3];
  var EASE = { usine: 1.3, cloison: 1.12, route: 1.08 }; // cuisines coupées en deux : clients plus patients en petit comité
  var UNLOCK = [0, 0, 40, 85, 130];
  var BELT_S = 0.6, COOK_S = 7, MIX_S = 4.5, CHOP_S = 1.9, WASH_S = 1.7, FIX_S = 2, FIRE_LIFE = 22;
  var EVENTS = {
    feu: 'Ça sent le brûlé !', pluie: 'Le plafond craque : il pleut des ingrédients !', glisse: 'Qui a renversé l’huile ?', avalanche: 'Un car de touristes arrive !',
    panne: 'Une machine fait un bruit bizarre…', chat: 'Le chat a faim !', chariot: 'Chariot fou droit devant !', colis: 'Livraison ! Signez ici.', vague: 'Grosse vague !'
  };

  function r2(x) { return Math.round(x * 100) / 100; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function wrapA(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function isBin(t) { return t >= '1' && t <= '9'; }
  function isBelt(t) { return t === 'v' || t === '^'; }
  function isTop(t) { return t === '=' || t === 'g' || isBelt(t); }

  /* ------------------------------ objets ------------------------------ */
  function next(it) { // prochaine transformation d'un ingrédient (null = prêt, 'X' = à jeter)
    if (it.s === 'B') return 'X';
    var r = ING[it.k].r;
    if (it.s === 'R') return r[0] || null;
    return r[r.indexOf(it.s) + 1] || null;
  }
  function code(it) {
    if (!it) return '';
    if (it.x) return 'X';
    if (it.pl) return 'P' + it.c.join('');
    return it.k + it.s;
  }
  function parts(c) { var o = []; for (var i = 1; i < c.length; i += 3) o.push(c.slice(i, i + 3)); return o; }
  function subset(a, b) { // a ⊂ b (listes sans doublon)
    for (var i = 0; i < a.length; i++) if (b.indexOf(a[i]) < 0) return false;
    return true;
  }
  function fits(st, c) { return st.menu.some(function (r) { return subset(c, REC[r].c); }); }
  function ready(it) { return it && it.k && next(it) === null; }
  function canAdd(st, plate, it) {
    if (!plate || !plate.pl || !ready(it)) return false;
    var x = it.k + it.s;
    return plate.c.indexOf(x) < 0 && fits(st, plate.c.concat([x]));
  }

  /* ------------------------------ plan de la cuisine ------------------------------ */
  function build(id, big) {
    var m = MAPS[id], g = big ? m.l : m.s, W = g[0].length, D = g.length;
    var L = { id: id, big: !!big, W: W, D: D, ox: (W - 1) / 2, oz: (D - 1) / 2, grid: g, sta: [], at: {}, belt: [], road: [], bins: m.bins, menu: m.menu };
    for (var r = 0; r < D; r++) for (var c = 0; c < W; c++) {
      var t = g[r][c];
      if (t === '~') { if (L.road.indexOf(r) < 0) L.road.push(r); continue; }
      if (t === '.' || t === '#') continue;
      L.at[r * W + c] = L.sta.length;
      L.sta.push({ i: L.sta.length, c: c, r: r, x: c - L.ox, z: r - L.oz, t: t, k: isBin(t) ? m.bins[+t - 1] : null });
    }
    // boucle du tapis : colonne qui descend, puis colonne qui remonte
    var dn = L.sta.filter(function (s) { return s.t === 'v'; }), up = L.sta.filter(function (s) { return s.t === '^'; }).reverse();
    L.belt = dn.concat(up).map(function (s) { return s.i; });
    return L;
  }
  function nav(st) {
    var L = st.L, W = L.W, D = L.D, fl = [], id = {}, i, j;
    for (var r = 0; r < D; r++) for (var c = 0; c < W; c++) if (!solid(st, c, r)) { id[r * W + c] = fl.length; fl.push([c, r]); }
    var n = fl.length, nb = fl.map(function (f) {
      var o = [];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var k = id[(f[1] + d[1]) * W + f[0] + d[0]]; if (k !== undefined && f[0] + d[0] >= 0 && f[0] + d[0] < W) o.push(k); });
      return o;
    });
    var dist = [], reg = new Array(n), nr = 0;
    for (i = 0; i < n; i++) {
      var d = new Array(n), q = [i]; for (j = 0; j < n; j++) d[j] = 999;
      d[i] = 0;
      for (j = 0; j < q.length; j++) nb[q[j]].forEach(function (k) { if (d[k] === 999) { d[k] = d[q[j]] + 1; q.push(k); } });
      dist.push(d);
    }
    for (i = 0; i < n; i++) if (reg[i] === undefined) { for (j = 0; j < n; j++) if (dist[i][j] < 999) reg[j] = nr; nr++; }
    var acc = L.sta.map(function (s) { // cases d'où l'on atteint chaque poste
      if (s.t === 'g' && st.gate) return [];
      var o = [];
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d) { var c = s.c + d[0], r = s.r + d[1]; if (c < 0 || c >= W || r < 0 || r >= D) return; var k = id[r * W + c]; if (k !== undefined) o.push(k); });
      return o;
    });
    var regs = acc.map(function (a) { var o = {}; a.forEach(function (k) { o[reg[k]] = 1; }); return o; });
    if (L.belt.length) { var all = {}; L.belt.forEach(function (b) { for (var k in regs[b]) all[k] = 1; }); L.belt.forEach(function (b) { regs[b] = all; }); }
    st.nav = { fl: fl, id: id, nb: nb, dist: dist, reg: reg, nr: nr, acc: acc, regs: regs };
  }
  function solid(st, c, r) {
    var L = st.L;
    if (c < 0 || r < 0 || c >= L.W || r >= L.D) return true;
    var t = L.grid[r][c];
    if (t === '.' || t === '~') return !!st.crate && st.crate.c === c && st.crate.r === r;
    return !(t === 'g' && st.gate);
  }
  function cellOf(st, x, z) {
    var L = st.L, c = clamp(Math.round(x + L.ox), 0, L.W - 1), r = clamp(Math.round(z + L.oz), 0, L.D - 1), k = st.nav.id[r * L.W + c];
    if (k !== undefined) return k;
    var b = 0, bd = 1e9; // case de sol la plus proche
    st.nav.fl.forEach(function (f, i) { var d = hyp(f[0] - L.ox - x, f[1] - L.oz - z); if (d < bd) { bd = d; b = i; } });
    return b;
  }
  function cx(st, k) { return st.nav.fl[k][0] - st.L.ox; }
  function cz(st, k) { return st.nav.fl[k][1] - st.L.oz; }

  /* ------------------------------ création ------------------------------ */
  function hostInit(players, opts) {
    opts = opts || {};
    var ids = players.map(function (p) { return p.pid; }), n = ids.length;
    var id = MAPS[opts.cuisine] ? opts.cuisine : pick(MAP_IDS), df = DIFF[opts.difficulte] ? opts.difficulte : 'normale';
    var L = build(id, n > 4);
    var st = { ids: ids, n: n, L: L, df: df, D: DIFF[df], T: 0, t: 0, ph: 'cd', acc: 0, pl: {}, gone: {}, off: {}, sta: [], fl: [], fly: [], ent: [], rain: [], orders: [], oid: 0, iid: 0,
      nextO: 0, menu: L.menu, open: 2, coins: 0, combo: 0, best: 0, served: 0, missed: 0, tips: 0, burnt: 0, fires: 0, done: false, ev: [], evn: 0, gate: false, crate: null,
      slip: 0, tilt: 0, push: 0, ann: null, nextE: 0, bag: [], beltT: 0, beltN: 0, road: null, nextV: 5, planT: 0, lastR: [], dirtyQ: [], regT: 0 };
    st.sta = L.sta.map(function (s) {
      var o = { it: null, fire: 0, brk: 0, p: 0 };
      if (s.t === 'X') o.it = { x: 1 };
      if (s.t === 'A') o.n = Math.max(3, Math.ceil(n * 0.8) + 2);
      if (s.t === 'E') { o.dirty = 0; o.n = 0; }
      return o;
    });
    nav(st);
    st.nextE = rnd(18, 24);
    var g = GOAL[id][Math.min(8, n)] * st.D.th;
    st.goal = STARS.map(function (f) { return Math.round(g * f / 5) * 5; });
    // places de départ : un joueur par zone à tour de rôle, le plus loin possible des autres
    var used = [];
    ids.forEach(function (pid, i) {
      var reg = (i + (id === 'usine' ? n % 2 : 0)) % st.nav.nr, b = 0, bs = -1e9;
      st.nav.fl.forEach(function (f, k) {
        if (st.nav.reg[k] !== reg || L.road.indexOf(f[1]) >= 0) return;
        var s = -Math.abs(f[0] - L.ox) * 0.15 - Math.abs(f[1] - L.oz) * 0.1;
        used.forEach(function (u) { s += Math.min(2.5, hyp(f[0] - u[0], f[1] - u[1])) * 2; });
        if (s > bs) { bs = s; b = k; }
      });
      used.push(st.nav.fl[b]);
      st.pl[pid] = { x: cx(st, b), z: cz(st, b), vx: 0, vz: 0, ix: 0, iz: 0, a: 0, it: null, stun: 0, dash: 0, dcd: 0, hold: false, bdn: false, act: null, tg: null, la: null, lb: null, h: null, job: null, idle: 0,
        s: { chop: 0, srv: 0, thr: 0, cat: 0, wash: 0, ext: 0, fall: 0, fix: 0, plate: 0 } };
    });
    return st;
  }
  function event(st, e) { e.unshift(++st.evn); st.ev.push(e); if (st.ev.length > 9) st.ev.shift(); }

  /* ------------------------------ postes : que peut-on faire ? ------------------------------ */
  function busy(st, i) { var s = st.sta[i]; return s.fire > 0 || s.brk > 0; }
  function fireNear(st, p) {
    var b = -1, bd = 2.2;
    st.L.sta.forEach(function (s, i) {
      if (st.sta[i].fire <= 0) return;
      var dx = s.x - p.x, dz = s.z - p.z, d = hyp(dx, dz), c = d > 0.01 ? (dx * Math.sin(p.a) + dz * Math.cos(p.a)) / d : 1;
      if (d < bd && (c > 0.35 || d < 0.8)) { bd = d; b = i; }
    });
    return b;
  }
  // geste « a » pour un poste donné : libellé ou null
  function labelA(st, p, i) {
    var s = st.sta[i], t = st.L.sta[i].t, h = p.it, it = s.it;
    if (s.fire > 0) return null;
    if (!h) {
      if (isBin(t)) return 'Prendre';
      if ((t === 'A' || t === 'E') && s.n > 0) return 'Assiette';
      if (it) return t === 'X' ? 'Extincteur' : 'Prendre';
      return null;
    }
    if (h.x) return it || t === 'E' ? null : t === 'X' || isTop(t) ? 'Ranger' : null;
    if (t === 'P') return h.pl ? (h.c.length ? 'Vider' : null) : 'Jeter';
    if (h.pl) {
      if (t === 'S') return h.c.length && st.orders.some(function (o) { return same(h.c, REC[o.r].c); }) ? 'Servir' : null;
      if (it && canAdd(st, h, it) && !s.brk) return 'Dresser';
      if (it && it.pl && it.c.length === 1 && !h.c.length) return 'Dresser';
      if (t === 'A' && !h.c.length) return 'Ranger';
      if (isTop(t)) return it ? (it.x || it.pl ? null : 'Échanger') : 'Poser';
      return null;
    }
    if (it && canAdd(st, it, h)) return 'Dresser';
    if (isBin(t)) return st.L.sta[i].k === h.k && h.s === 'R' && !h.p ? 'Ranger' : null;
    if (t === 'B') return !it && next(h) === 'C' ? 'Poser' : null;
    if (t === 'F') return !it && next(h) === 'K' && !s.brk ? 'Cuire' : null;
    if (t === 'M') return !it && next(h) === 'M' && !s.brk ? 'Mixer' : null;
    if (isTop(t)) return it ? (it.x || it.pl ? null : 'Échanger') : 'Poser';
    return null;
  }
  function same(a, b) { return a.length === b.length && subset(a, b); }
  function labelB(st, p, i) {
    var h = p.it;
    if (h && h.x) return 'Éteindre';
    if (i >= 0) {
      var s = st.sta[i], t = st.L.sta[i].t;
      if (s.brk > 0) return 'Réparer';
      if (!h && !s.fire) {
        if (t === 'B' && s.it && s.it.k && next(s.it) === 'C') return 'Couper';
        if (t === 'E' && s.dirty > 0) return 'Laver';
      }
    }
    if (!h && st.crate && hyp(st.crate.x - p.x, st.crate.z - p.z) < 1.35) return 'Déballer';
    if (h && h.k) return 'Lancer';
    return 'Élan';
  }
  // poste ou objet au sol visé par un joueur
  function resolve(st, p) {
    var ax = p.x + Math.sin(p.a) * 0.72, az = p.z + Math.cos(p.a) * 0.72, best = null, bs = 1.15, L = st.L;
    var c0 = Math.round(p.x + L.ox), r0 = Math.round(p.z + L.oz);
    for (var r = r0 - 1; r <= r0 + 1; r++) for (var c = c0 - 1; c <= c0 + 1; c++) {
      if (c < 0 || c >= L.W) continue;
      var i = L.at[r * L.W + c]; if (i === undefined || (L.sta[i].t === 'g' && st.gate)) continue;
      var s = L.sta[i], dx = Math.max(0, Math.abs(s.x - p.x) - 0.5), dz = Math.max(0, Math.abs(s.z - p.z) - 0.5);
      if (hyp(dx, dz) > 0.62) continue;
      var la = labelA(st, p, i), lb = labelB(st, p, i), use = la || lb === 'Couper' || lb === 'Laver' || lb === 'Réparer';
      var sc = hyp(s.x - ax, s.z - az) - (use ? 0.55 : 0) + (la === 'Échanger' ? 0.15 : 0);
      if (sc < bs) { bs = sc; best = { k: 's', i: i, a: la, b: lb }; }
    }
    if (!p.it) st.fl.forEach(function (f) {
      var d = hyp(f.x - p.x, f.z - p.z); if (d > 0.95) return;
      var sc = hyp(f.x - p.x - Math.sin(p.a) * 0.4, f.z - p.z - Math.cos(p.a) * 0.4) - 0.6;
      if (sc < bs) { bs = sc; best = { k: 'f', i: f.id, a: 'Ramasser', b: labelB(st, p, -1) }; }
    });
    p.tg = best; p.la = best ? best.a : null; p.lb = best ? best.b : labelB(st, p, -1);
    if (!p.la && p.it && p.it.k && (!best || best.k !== 's')) p.la = 'Poser';
  }

  /* ------------------------------ geste « a » ------------------------------ */
  function drop(st, it, x, z, life) {
    if (!it || !it.k) return;
    var k = cellOf(st, x, z), px = cx(st, k), pz = cz(st, k);
    x = clamp(x, px - 0.35, px + 0.35); z = clamp(z, pz - 0.35, pz + 0.35);
    if (st.fl.length >= 9) st.fl.shift();
    st.fl.push({ id: ++st.iid, it: it, x: x, z: z, t: life || 25 });
  }
  function doA(st, pid) {
    var p = st.pl[pid]; if (p.stun > 0) return;
    resolve(st, p);
    var tg = p.tg, h = p.it, i = tg && tg.k === 's' ? tg.i : -1;
    if (tg && tg.k === 'f') {
      for (var f = 0; f < st.fl.length; f++) if (st.fl[f].id === tg.i) { p.it = st.fl[f].it; st.fl.splice(f, 1); event(st, ['take', pid]); return; }
      return;
    }
    if (i < 0 || !p.la) {
      if (h && h.k && i < 0) { drop(st, h, p.x + Math.sin(p.a) * 0.45, p.z + Math.cos(p.a) * 0.45); p.it = null; event(st, ['put', pid]); }
      else event(st, ['no', pid, i]);
      return;
    }
    var s = st.sta[i], S = st.L.sta[i], t = S.t;
    if (!h) {
      if (isBin(t)) p.it = { k: S.k, s: 'R', p: 0 };
      else if ((t === 'A' || t === 'E') && s.n > 0) { s.n--; p.it = { pl: 1, c: [] }; }
      else { p.it = s.it; s.it = null; }
      event(st, ['take', pid, i]); return;
    }
    if (p.la === 'Servir') return serve(st, pid, i);
    if (p.la === 'Jeter') { if (h.s === 'B') st.trash = (st.trash || 0) + 1; p.it = null; event(st, ['bin', pid, i]); return; }
    if (p.la === 'Vider') { h.c = []; event(st, ['bin', pid, i]); return; }
    if (p.la === 'Dresser') {
      if (h.pl && s.it.pl) { p.it = s.it; s.it = h; }
      else if (h.pl) { h.c.push(code(s.it)); s.it = null; }
      else { s.it.c.push(code(h)); p.it = null; }
      p.s.plate++;
      var c = h.pl ? p.it.c : s.it.c;
      event(st, [st.menu.some(function (r) { return same(REC[r].c, c); }) ? 'full' : 'dress', pid, i]); return;
    }
    if (p.la === 'Échanger') { p.it = s.it; s.it = h; event(st, ['take', pid, i]); return; }
    if (p.la === 'Ranger' && isBin(t)) { p.it = null; event(st, ['put', pid, i]); return; }
    if (p.la === 'Ranger' && t === 'A') { p.it = null; s.n++; event(st, ['put', pid, i]); return; }
    s.it = h; p.it = null; event(st, [t === 'F' ? 'cook' : t === 'M' ? 'mix' : 'put', pid, i]);
  }
  function serve(st, pid, i) {
    var p = st.pl[pid], best = null;
    st.orders.forEach(function (o) { if (same(p.it.c, REC[o.r].c) && (!best || o.t < best.t)) best = o; });
    if (!best) return;
    st.orders.splice(st.orders.indexOf(best), 1);
    st.combo++; st.best = Math.max(st.best, st.combo); st.served++;
    var tip = Math.round(REC[best.r].v * 0.5 * clamp(best.t / best.T, 0, 1)) + Math.min(5, st.combo - 1);
    st.coins += REC[best.r].v + tip; st.tips += tip; p.it = null; p.s.srv++;
    if (st.D.dirty) st.dirtyQ.push(6); else st.dirtyQ.push(5);
    event(st, ['serve', pid, i, REC[best.r].v + tip, best.r, tip]);
  }

  /* ------------------------------ geste « b » ------------------------------ */
  function pressB(st, pid) {
    var p = st.pl[pid]; if (p.stun > 0) return;
    resolve(st, p);
    var l = p.lb;
    if (l === 'Couper' || l === 'Laver' || l === 'Réparer') {
      p.act = { l: l, i: p.tg.i };
      if (l === 'Couper' && st.T - (p.ham || 0) > 0.11) { p.ham = st.T; work(st, pid, 0.11 * CHOP_S); } // marteler le bouton va plus vite
      return;
    }
    if (l === 'Éteindre') { p.act = { l: l, i: -1 }; return; }
    if (l === 'Déballer') { p.act = { l: l, i: -1 }; return; }
    if (l === 'Lancer') return toss(st, pid);
    if (p.dcd <= 0) {
      var dx = p.ix, dz = p.iz, d = hyp(dx, dz);
      if (d < 0.2) { dx = Math.sin(p.a); dz = Math.cos(p.a); d = 1; }
      p.vx = dx / d * 8.5; p.vz = dz / d * 8.5; p.dash = 0.22; p.dcd = 0.9; event(st, ['dash', pid]);
    }
  }
  function stillAt(st, p, i) {
    var S = st.L.sta[i]; return hyp(Math.max(0, Math.abs(S.x - p.x) - 0.5), Math.max(0, Math.abs(S.z - p.z) - 0.5)) < 0.75;
  }
  function work(st, pid, dt) {
    var p = st.pl[pid], a = p.act; if (!a) return;
    if (a.l === 'Éteindre') {
      if (!p.it || !p.it.x) { p.act = null; return; }
      var f = fireNear(st, p); a.i = f;
      if (f >= 0) { var F = st.sta[f]; F.fire -= dt * 0.75; if (F.fire <= 0) { F.fire = 0; p.s.ext++; st.fires++; event(st, ['out', pid, f]); } }
      // la mousse pousse les copains
      st.ids.forEach(function (q) { var o = st.pl[q]; if (!o || q === pid) return; var dx = o.x - p.x, dz = o.z - p.z, d = hyp(dx, dz); if (d < 1.9 && d > 0.05 && (dx * Math.sin(p.a) + dz * Math.cos(p.a)) / d > 0.8) { o.vx += dx / d * 16 * dt; o.vz += dz / d * 16 * dt; } });
      return;
    }
    if (a.l === 'Déballer') {
      if (!st.crate || hyp(st.crate.x - p.x, st.crate.z - p.z) > 1.5) { p.act = null; return; }
      st.crate.p += dt / 1.1;
      if (st.crate.p >= 1) { var C = st.crate; st.crate = null; nav(st); st.coins += 8; st.tips += 8; p.act = null; event(st, ['crate', pid, r2(C.x), r2(C.z), 8]); }
      return;
    }
    if (!stillAt(st, p, a.i)) { p.act = null; return; }
    var s = st.sta[a.i];
    if (a.l === 'Réparer') {
      if (s.brk <= 0) { p.act = null; return; }
      s.fix = (s.fix || 0) + dt / FIX_S; if (s.fix >= 1) { s.brk = 0; s.fix = 0; p.s.fix++; p.act = null; event(st, ['fixed', pid, a.i]); }
    } else if (s.fire > 0 || p.it) p.act = null;
    else if (a.l === 'Couper') {
      if (!s.it || !s.it.k || next(s.it) !== 'C') { p.act = null; return; }
      s.it.p = (s.it.p || 0) + dt / CHOP_S;
      if (s.it.p >= 1) { s.it.s = 'C'; s.it.p = 0; p.s.chop++; p.act = null; event(st, ['chopped', pid, a.i]); }
    } else if (a.l === 'Laver') {
      if (!(s.dirty > 0)) { p.act = null; return; }
      s.p += dt / WASH_S; if (s.p >= 1) { s.p = 0; s.dirty--; s.n++; p.s.wash++; event(st, ['washed', pid, a.i]); if (s.dirty <= 0) p.act = null; }
    }
  }
  // lancer : visée automatique (coéquipier les mains vides, sinon poste utile, sinon le sol)
  function aim(st, pid) {
    var p = st.pl[pid], sx = Math.sin(p.a), sz = Math.cos(p.a), best = null, bs = 1e9, it = p.it;
    st.ids.forEach(function (q) {
      var o = st.pl[q]; if (!o || q === pid || o.it || o.stun > 0) return;
      var dx = o.x - p.x, dz = o.z - p.z, d = hyp(dx, dz); if (d < 1 || d > 8.5) return;
      var c = (dx * sx + dz * sz) / d; if (c < 0.82) return;
      var s = d * 0.1 + (1 - c) * 9; if (s < bs) { bs = s; best = { q: q, x: o.x, z: o.z, d: d }; }
    });
    st.L.sta.forEach(function (S, i) {
      var s = st.sta[i], dx = S.x - p.x, dz = S.z - p.z, d = hyp(dx, dz); if (d < 1.4 || d > 7.5 || s.fire > 0 || (S.t === 'g' && st.gate)) return;
      var c = (dx * sx + dz * sz) / d; if (c < (isTop(S.t) ? 0.96 : 0.9) || (d > 5.5 && isTop(S.t))) return;
      if (!it || !landOK(st, i, it) || (S.t === 'P' && it.s !== 'B')) return; // on ne vise la poubelle qu'avec du brûlé
      var sc = d * 0.1 + (1 - c) * 14 + (S.t === '=' || isBelt(S.t) ? 1.1 : S.t === 'P' ? 0 : 0.15); if (sc < bs) { bs = sc; best = { i: i, x: S.x, z: S.z, d: d }; }
    });
    return best;
  }
  function landOK(st, i, it) {
    var s = st.sta[i], t = st.L.sta[i].t, nx = next(it);
    if (s.fire > 0) return false;
    if (s.it) return canAdd(st, s.it, it);
    if (t === 'P') return true;
    if (s.brk > 0) return false;
    return (t === 'B' && nx === 'C') || (t === 'F' && nx === 'K') || (t === 'M' && nx === 'M') || isTop(t);
  }
  function toss(st, pid) {
    var p = st.pl[pid], b = aim(st, pid), it = p.it, tx, tz, d;
    if (!it || !it.k) return;
    if (b) { tx = b.x; tz = b.z; d = b.d; p.a = Math.atan2(tx - p.x, tz - p.z); }
    else {
      d = 4; for (; d > 0.8; d -= 0.4) { tx = p.x + Math.sin(p.a) * d; tz = p.z + Math.cos(p.a) * d; if (!solid(st, Math.round(tx + st.L.ox), Math.round(tz + st.L.oz))) break; }
      tx = p.x + Math.sin(p.a) * d; tz = p.z + Math.cos(p.a) * d;
    }
    st.fly.push({ id: ++st.iid, it: it, x0: p.x, z0: p.z, x1: tx, z1: tz, t: 0, T: 0.28 + d * 0.075, h: 0.7 + d * 0.16, q: b && b.q, i: b && b.i !== undefined ? b.i : -1, by: pid });
    p.it = null; p.s.thr++; event(st, ['toss', pid]);
  }
  function land(st, f) {
    var i, s;
    // attrapé par la personne la plus proche qui a les mains libres
    var bp = null, bd = f.i >= 0 ? 0 : 1.15;
    st.ids.forEach(function (q) { var o = st.pl[q]; if (!o || o.it || o.stun > 0 || (q === f.by && f.q !== q)) return; var d = hyp(o.x - f.x1, o.z - f.z1); if (d < bd) { bd = d; bp = q; } });
    if (bp) { st.pl[bp].it = f.it; st.pl[bp].s.cat++; event(st, ['catch', bp]); return; }
    i = f.i;
    if (i < 0) { var k = st.L.at[Math.round(f.z1 + st.L.oz) * st.L.W + Math.round(f.x1 + st.L.ox)]; if (k !== undefined) i = k; }
    if (i >= 0 && landOK(st, i, f.it) && !(st.L.sta[i].t === 'g' && st.gate)) {
      s = st.sta[i];
      if (st.L.sta[i].t === 'P') { event(st, ['bin', f.by, i]); return; }
      if (s.it && s.it.pl) { s.it.c.push(code(f.it)); event(st, ['dress', f.by, i]); return; }
      s.it = f.it; event(st, [st.L.sta[i].t === 'F' ? 'cook' : 'put', f.by, i]); return;
    }
    drop(st, f.it, f.x1, f.z1); event(st, ['plop', f.by, r2(f.x1), r2(f.z1)]);
  }

  function knock(st, pid, vx, vz, dur) {
    var p = st.pl[pid]; if (p.stun > 0) return;
    p.stun = dur || 0.9; p.vx = vx; p.vz = vz; p.act = null; p.s.fall++;
    if (p.it && p.it.k) { drop(st, p.it, p.x, p.z); p.it = null; }
    event(st, ['ouch', pid]);
  }

  /* ------------------------------ physique ------------------------------ */
  function collide(st, o, r) {
    var L = st.L, hit = 0, c0 = Math.round(o.x + L.ox), r0 = Math.round(o.z + L.oz);
    for (var rr = r0 - 1; rr <= r0 + 1; rr++) for (var cc = c0 - 1; cc <= c0 + 1; cc++) {
      if (!solid(st, cc, rr)) continue;
      var x = cc - L.ox, z = rr - L.oz, qx = clamp(o.x, x - 0.5, x + 0.5), qz = clamp(o.z, z - 0.5, z + 0.5), dx = o.x - qx, dz = o.z - qz, d = hyp(dx, dz);
      if (d >= r) continue;
      if (d < 1e-4) { // centre dans le mur : sortir vers la case de sol la plus proche
        var k = cellOf(st, o.x, o.z), ex = cx(st, k) - o.x, ez = cz(st, k) - o.z, el = hyp(ex, ez) || 1; o.x += ex / el * 0.08; o.z += ez / el * 0.08; continue;
      }
      var nx = dx / d, nz = dz / d, vn = o.vx * nx + o.vz * nz;
      o.x = qx + nx * r; o.z = qz + nz * r;
      if (vn < 0) { hit |= Math.abs(nx) > Math.abs(nz) ? 1 : 2; if (!o.ball) { o.vx -= vn * nx; o.vz -= vn * nz; } }
    }
    return hit;
  }
  function physics(st, dt) {
    var L = st.L, ids = st.ids.filter(function (q) { return st.pl[q]; });
    var tilt = 0;
    if (L.id === 'bateau') { tilt = Math.sin(st.t * 0.95) * 0.75 + st.push; st.push *= Math.exp(-1.6 * dt); }
    st.tilt = tilt;
    ids.forEach(function (pid) {
      var p = st.pl[pid], slip = st.slip > 0;
      p.stun = Math.max(0, p.stun - dt); p.dash = Math.max(0, p.dash - dt); p.dcd = Math.max(0, p.dcd - dt);
      var fr = p.stun > 0 ? 2.5 : p.dash > 0 ? 2 : slip ? 1.7 : 12, sp = SPEED;
      var wx = p.stun > 0 ? 0 : p.ix * sp, wz = p.stun > 0 ? 0 : p.iz * sp;
      p.vx += (wx - p.vx) * Math.min(1, fr * dt); p.vz += (wz - p.vz) * Math.min(1, fr * dt);
      p.x += (p.vx + tilt * 0.95) * dt; p.z += p.vz * dt;
      if (p.stun <= 0 && p.ix * p.ix + p.iz * p.iz > 0.02) p.a = Math.atan2(p.ix, p.iz);
      collide(st, p, PR); collide(st, p, PR);
      if (p.act && p.bdn && p.stun <= 0) work(st, pid, dt); else p.act = null;
    });
    // joueurs : on se pousse sans jamais se bloquer
    for (var i = 0; i < ids.length; i++) for (var j = i + 1; j < ids.length; j++) {
      var a = st.pl[ids[i]], b = st.pl[ids[j]], dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz);
      if (d >= PR * 2) continue;
      if (d < 1e-3) { dx = 0.01; dz = 0.01 * (i - j); d = hyp(dx, dz); }
      var ov = (PR * 2 - d) * Math.min(1, 7 * dt), nx = dx / d, nz = dz / d;
      a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov;
      if (a.dash > 0 && b.dash <= 0) { b.vx += nx * 2.5; b.vz += nz * 2.5; } else if (b.dash > 0 && a.dash <= 0) { a.vx -= nx * 2.5; a.vz -= nz * 2.5; }
    }
    if (tilt) st.fl.forEach(function (f) { f.vx = 0; f.vz = 0; f.x += tilt * 0.5 * dt; collide(st, f, 0.25); });
  }

  /* ------------------------------ cuisson, feu, tapis, commandes ------------------------------ */
  function ignite(st, i) {
    var s = st.sta[i], n = 0; st.sta.forEach(function (o) { if (o.fire > 0) n++; });
    if (s.fire > 0 || n >= 5) return false;
    s.fire = 1; s.life = FIRE_LIFE; s.spr = rnd(5, 8); s.brk = 0;
    if (s.it) { if (s.it.k) { s.it.s = 'B'; s.it.p = 0; } else if (s.it.pl) s.it.c = []; }
    event(st, ['fire', i]); return true;
  }
  function kitchen(st, dt) {
    var L = st.L;
    st.sta.forEach(function (s, i) {
      var t = L.sta[i].t;
      if (s.fire > 0) {
        s.life -= dt; s.spr -= dt; if (s.fire < 1) s.fire = Math.min(1, s.fire + dt * 0.08);
        if (s.life <= 0) { s.fire = 0; event(st, ['out', '', i]); return; }
        if (s.spr <= 0) {
          s.spr = rnd(6, 9);
          var nb = []; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var k = L.at[(L.sta[i].r + d[1]) * L.W + L.sta[i].c + d[0]]; if (k !== undefined && 'XSAE'.indexOf(L.sta[k].t) < 0 && !isBin(L.sta[k].t) && !isBelt(L.sta[k].t) && !st.sta[k].fire) nb.push(k); });
          if (nb.length && st.D.dirty) ignite(st, pick(nb));
        }
        return;
      }
      if (s.brk > 0) { s.brk -= dt; if (s.brk <= 0) { s.brk = 0; s.fix = 0; event(st, ['fixed', '', i]); } return; }
      var it = s.it; if (!it || !it.k) return;
      if (t === 'F') {
        if (next(it) === 'K') { it.p = (it.p || 0) + dt / COOK_S; if (it.p >= 1) { it.s = 'K'; it.p = 0; event(st, ['done', i]); } }
        else if (it.s === 'K') { it.p += dt / st.D.burn; if (it.p >= 1) { it.s = 'B'; it.p = 0; st.burnt++; event(st, ['burnt', i]); } }
        else if (it.s === 'B') { it.p += dt / st.D.fire; if (it.p >= 1) { it.p = 0; ignite(st, i); } }
      } else if (t === 'M' && next(it) === 'M') { it.p = (it.p || 0) + dt / MIX_S; if (it.p >= 1) { it.s = 'M'; it.p = 0; event(st, ['done', i]); } }
    });
    if (L.belt.length) {
      st.beltT += dt;
      if (st.beltT >= BELT_S) {
        st.beltT -= BELT_S; st.beltN++;
        var b = L.belt, last = st.sta[b[b.length - 1]].it;
        for (var k = b.length - 1; k > 0; k--) st.sta[b[k]].it = st.sta[b[k - 1]].it;
        st.sta[b[0]].it = last;
      }
    }
    for (var q = st.dirtyQ.length - 1; q >= 0; q--) {
      st.dirtyQ[q] -= dt; if (st.dirtyQ[q] > 0) continue;
      st.dirtyQ.splice(q, 1);
      var tgt = -1; st.sta.forEach(function (s, i) { if (L.sta[i].t === (st.D.dirty ? 'E' : 'A') && (tgt < 0 || (s.dirty || 0) < (st.sta[tgt].dirty || 0))) tgt = i; });
      if (st.D.dirty) st.sta[tgt].dirty++; else st.sta[tgt].n++;
      event(st, ['plates', tgt]);
    }
    for (var f = st.fl.length - 1; f >= 0; f--) { st.fl[f].t -= dt; if (st.fl[f].t <= 0) st.fl.splice(f, 1); }
    for (f = st.fly.length - 1; f >= 0; f--) { var y = st.fly[f]; y.t += dt; if (y.q && st.pl[y.q]) { y.x1 = st.pl[y.q].x; y.z1 = st.pl[y.q].z; } if (y.t >= y.T) { st.fly.splice(f, 1); land(st, y); } }
  }
  function addOrder(st, pat) {
    var op = st.menu.slice(0, st.open), cnt = {}, pool = [];
    st.orders.forEach(function (o) { cnt[o.r] = (cnt[o.r] || 0) + 1; });
    op.forEach(function (r, i) { if ((cnt[r] || 0) >= 2 && op.length > 2) return; var w = i === op.length - 1 && st.lastR.indexOf(r) < 0 ? 4 : st.lastR[st.lastR.length - 1] === r ? 1 : 2; if (st.n > 4 && REC[r].c.length > 2) w += 2; while (w--) pool.push(r); });
    var r = pick(pool.length ? pool : op); st.lastR.push(r); if (st.lastR.length > 3) st.lastR.shift();
    var T = pat || st.D.pat * (0.88 + REC[r].w * 0.035) * (EASE[st.L.id] || 1);
    st.orders.push({ id: ++st.oid, r: r, t: T, T: T });
    event(st, ['order', st.oid]);
  }
  function ordersTick(st, dt) {
    var left = GAME_S - st.t;
    while (st.open < st.menu.length && st.t >= UNLOCK[st.open]) { st.open++; st.nextO = Math.min(st.nextO, 1.2); event(st, ['new', st.menu[st.open - 1]]); }
    for (var i = st.orders.length - 1; i >= 0; i--) {
      var o = st.orders[i]; o.t -= dt;
      if (o.t <= 0) { st.orders.splice(i, 1); st.missed++; st.combo = 0; var c = Math.min(st.coins, st.D.pen); st.coins -= c; event(st, ['miss', o.id, o.r, c]); }
    }
    st.nextO -= dt;
    if (st.orders.length < 2) st.nextO = Math.min(st.nextO, 1.5);
    var np = Math.max(1, st.ids.filter(function (q) { return st.pl[q]; }).length);
    if (st.nextO <= 0) {
      if (st.orders.length < (np > 5 ? 6 : 5) && left > 14) { addOrder(st); st.nextO = ORDER_EVERY[Math.min(8, np)] * (st.n < 4 ? EASE[st.L.id] || 1 : 1) / st.D.rate * rnd(0.85, 1.15); }
      else st.nextO = 1;
    }
  }

  /* ------------------------------ événements ------------------------------ */
  function stationsOf(st, f) { var o = []; st.L.sta.forEach(function (s, i) { if (f(s, st.sta[i], i)) o.push(i); }); return o; }
  function announce(st, k) {
    var a = { k: k, t: k === 'pluie' ? 1.4 : 1.9, i: -1 }, c;
    if (k === 'feu') { c = stationsOf(st, function (s, o) { return s.t === 'F' && !o.fire; }); if (!c.length) return false; a.i = pick(c); }
    if (k === 'panne') { c = stationsOf(st, function (s, o) { return (s.t === 'F' || s.t === 'M') && !o.fire && !o.brk; }); if (!c.length) return false; a.i = pick(c); }
    if (k === 'colis') { a.c = crateCell(st); if (!a.c) return false; }
    if (k === 'vague' && st.L.id !== 'bateau') return false;
    if (k === 'avalanche' && st.orders.length > 3) return false;
    st.ann = a; event(st, ['ann', k, a.i]); return true;
  }
  function crateCell(st) { // une case qui ne coupe aucun passage et laisse chaque poste accessible
    var N = st.nav, c = [];
    N.fl.forEach(function (f, k) {
      if (st.L.road.indexOf(f[1]) >= 0) return;
      if (st.ids.some(function (q) { var p = st.pl[q]; return p && hyp(p.x - cx(st, k), p.z - cz(st, k)) < 1.2; })) return;
      if (N.acc.some(function (a) { return a.length === 1 && a[0] === k; })) return;
      c.push(f);
    });
    for (var t = 0; t < 12 && c.length; t++) {
      var f = pick(c), nr = st.nav.nr, old = st.nav; st.crate = { c: f[0], r: f[1], p: 0 }; nav(st);
      var ok = st.nav.nr === nr; st.crate = null; st.nav = old;
      if (ok) return f;
    }
    return null;
  }
  function edgeCell(st) { var c = []; st.nav.fl.forEach(function (f, k) { if (st.L.road.indexOf(f[1]) < 0 && st.nav.nb[k].length < 4) c.push(k); }); return pick(c); }
  function start(st, a) {
    var k = a.k, i, n;
    if (k === 'feu') { ignite(st, a.i); }
    else if (k === 'panne') { var s = st.sta[a.i]; if (!s.fire) { s.brk = 20; s.fix = 0; } }
    else if (k === 'glisse') st.slip = 9;
    else if (k === 'avalanche') { n = Math.min(3, 6 - st.orders.length); for (i = 0; i < n; i++) addOrder(st); }
    else if (k === 'pluie') {
      n = 4 + Math.min(5, st.n);
      for (i = 0; i < n; i++) { var c = pick(st.nav.fl); st.rain.push({ x: c[0] - st.L.ox + rnd(-0.3, 0.3), z: c[1] - st.L.oz + rnd(-0.3, 0.3), t: 1.1 + i * 0.28, k: pick(st.L.bins) }); }
    } else if (k === 'chat') { var e = edgeCell(st); st.ent.push({ k: 'chat', id: ++st.iid, x: cx(st, e), z: cz(st, e), a: 0, ph: 'in', t: 16, home: e, tgt: -1, it: null, w: 0 }); }
    else if (k === 'chariot') { var g = edgeCell(st), an = rnd(0, 6.28); st.ent.push({ k: 'chariot', id: ++st.iid, ball: 1, x: cx(st, g), z: cz(st, g), a: an, vx: Math.sin(an) * 4.6, vz: Math.cos(an) * 4.6, t: 8.5 }); }
    else if (k === 'colis') { st.crate = { c: a.c[0], r: a.c[1], x: a.c[0] - st.L.ox, z: a.c[1] - st.L.oz, p: 0, t: 16 }; nav(st); st.ids.forEach(function (q) { var p = st.pl[q]; if (p && hyp(p.x - st.crate.x, p.z - st.crate.z) < 0.7) { p.stun = 0; knock(st, q, rnd(-3, 3), 3, 0.7); } }); }
    else if (k === 'vague') { st.push = (Math.random() < 0.5 ? -1 : 1) * 5.2; }
    event(st, ['ev', k, a.i]);
  }
  function eventsTick(st, dt) {
    var left = GAME_S - st.t;
    if (st.ann) { st.ann.t -= dt; if (st.ann.t <= 0) { var a = st.ann; st.ann = null; start(st, a); } }
    else {
      st.nextE -= dt;
      if (st.nextE <= 0 && left > 16) {
        if (!st.bag.length) { st.bag = Object.keys(EVENTS).filter(function (k) { return k !== 'vague' || st.L.id === 'bateau'; }); for (var i = st.bag.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = st.bag[i]; st.bag[i] = st.bag[j]; st.bag[j] = t; } }
        if (announce(st, st.bag.pop())) st.nextE = rnd(st.D.ev[0], st.D.ev[1]); else st.nextE = 0.5;
      }
    }
    st.slip = Math.max(0, st.slip - dt);
    if (st.crate) { st.crate.t -= dt; if (st.crate.t <= 0) { var C = st.crate; st.crate = null; nav(st); event(st, ['poof', r2(C.x), r2(C.z)]); } }
    for (var r = st.rain.length - 1; r >= 0; r--) {
      var m = st.rain[r]; m.t -= dt; if (m.t > 0) continue;
      st.rain.splice(r, 1); drop(st, { k: m.k, s: 'R', p: 0 }, m.x, m.z, 14); event(st, ['plop', '', r2(m.x), r2(m.z)]);
      st.ids.forEach(function (q) { var p = st.pl[q]; if (p && hyp(p.x - m.x, p.z - m.z) < 0.5) knock(st, q, 0, 0, 0.7); });
    }
    for (var e = st.ent.length - 1; e >= 0; e--) if (!(st.ent[e].k === 'chat' ? cat : st.ent[e].k === 'chariot' ? trolley : truck)(st, st.ent[e], dt)) st.ent.splice(e, 1);
    // circulation
    if (st.L.road.length) {
      if (st.road) { st.road.t -= dt; if (st.road.t <= 0) { var ln = st.road.l, dir = ln ? 1 : -1; st.ent.push({ k: 'camion', id: ++st.iid, l: ln, v: st.road.v, x: -dir * (st.L.ox + 4), z: st.L.road[ln] - st.L.oz, dir: dir, a: dir > 0 ? Math.PI / 2 : -Math.PI / 2, vx: dir * 9.5, vz: 0 }); st.road = null; st.nextV = rnd(6, 9.5); } }
      else if (!st.ent.some(function (o) { return o.k === 'camion'; })) { st.nextV -= dt; if (st.nextV <= 0) { st.road = { l: Math.random() < 0.5 ? 0 : 1, t: 1.7, v: Math.floor(Math.random() * 3) }; event(st, ['horn', st.road.l]); } }
    }
  }
  function truck(st, o, dt) {
    o.x += o.vx * dt;
    st.ids.forEach(function (q) { var p = st.pl[q]; if (!p || p.stun > 0) return; if (Math.abs(p.z - o.z) < 0.72 && Math.abs(p.x - o.x) < 1.25) { var up = p.z < 0 ? -1 : 1; knock(st, q, o.dir * 5, up * 7.5, 1.15); } });
    for (var f = st.fl.length - 1; f >= 0; f--) if (Math.abs(st.fl[f].z - o.z) < 0.6 && Math.abs(st.fl[f].x - o.x) < 1.1) { event(st, ['plop', '', r2(st.fl[f].x), r2(st.fl[f].z)]); st.fl.splice(f, 1); }
    return Math.abs(o.x) < st.L.ox + 4.5;
  }
  function trolley(st, o, dt) {
    o.t -= dt; o.x += o.vx * dt; o.z += o.vz * dt;
    var h = collide(st, o, 0.42); if (h & 1) o.vx = -o.vx; if (h & 2) o.vz = -o.vz;
    if (h) { var a = Math.atan2(o.vx, o.vz) + rnd(-0.35, 0.35); o.vx = Math.sin(a) * 4.6; o.vz = Math.cos(a) * 4.6; }
    o.a = Math.atan2(o.vx, o.vz);
    st.ids.forEach(function (q) { var p = st.pl[q]; if (p && p.stun <= 0 && hyp(p.x - o.x, p.z - o.z) < 0.7) { var dx = p.x - o.x, dz = p.z - o.z, d = hyp(dx, dz) || 1; knock(st, q, dx / d * 4.5, dz / d * 4.5, 0.85); } });
    if (o.t <= 0) { event(st, ['poof', r2(o.x), r2(o.z)]); return false; }
    return true;
  }
  function cat(st, o, dt) {
    o.t -= dt;
    var near = st.ids.some(function (q) { var p = st.pl[q]; return p && hyp(p.x - o.x, p.z - o.z) < 0.95; });
    if (near && o.ph !== 'out') { // chassé !
      o.ph = 'out'; event(st, ['miaou', r2(o.x), r2(o.z)]);
      if (o.it) { drop(st, o.it, o.x, o.z); o.it = null; }
    }
    if (o.t <= 0) o.ph = 'out';
    if (o.ph === 'in') {
      if (o.tgt < 0 || !st.sta[o.tgt].it || !st.sta[o.tgt].it.k) {
        var c = stationsOf(st, function (s, q, i) { return q.it && q.it.k && !q.fire && (s.t === '=' || s.t === 'B' || s.t === 'g') && dist(st, o, i) < 900; });
        o.tgt = c.length ? pick(c) : -1; if (o.tgt < 0) { o.w += dt; if (o.w > 6) o.ph = 'out'; return true; }
      }
      if (walk(st, o, stationCell(st, o, o.tgt), 2.3, dt)) { o.ph = 'sit'; o.w = 0; }
    } else if (o.ph === 'sit') {
      o.a = Math.atan2(st.L.sta[o.tgt].x - o.x, st.L.sta[o.tgt].z - o.z); o.w += dt;
      if (o.w > 1.6) { var s = st.sta[o.tgt]; if (s.it && s.it.k) { o.it = s.it; s.it = null; o.ph = 'out'; o.t = 8; event(st, ['vol', r2(o.x), r2(o.z)]); } else { o.ph = 'in'; o.tgt = -1; } }
    } else if (walk(st, o, o.home, 3.4, dt) || o.t < -6) { event(st, ['poof', r2(o.x), r2(o.z)]); return false; }
    return true;
  }
  function walk(st, o, k, v, dt) {
    var c = cellOf(st, o.x, o.z), w = c;
    if (st.nav.dist[c][k] === 0 || st.nav.dist[c][k] >= 999) w = k; else st.nav.nb[c].forEach(function (q) { if (st.nav.dist[q][k] < st.nav.dist[w][k]) w = q; });
    var dx = cx(st, w) - o.x, dz = cz(st, w) - o.z, d = hyp(dx, dz);
    if (d < 0.06) return w === k; o.a = Math.atan2(dx, dz); var m = Math.min(d, v * dt); o.x += dx / d * m; o.z += dz / d * m; return false;
  }

  /* ------------------------------ chef de brigade : qui fait quoi ? ------------------------------ */
  function dist(st, o, i) { // distance de marche jusqu'à un poste
    var c = cellOf(st, o.x, o.z), b = 999; st.nav.acc[i].forEach(function (k) { if (st.nav.dist[c][k] < b) b = st.nav.dist[c][k]; }); return b;
  }
  function stationCell(st, o, i) { var c = cellOf(st, o.x, o.z), b = 999, r = c; st.nav.acc[i].forEach(function (k) { var d = st.nav.dist[c][k]; if (d < b) { b = d; r = k; } }); return r; }
  function plan(st) {
    var L = st.L, N = st.nav, ids = st.ids.filter(function (q) { return st.pl[q]; }), res = {}, regOf = {}, i;
    if (!ids.length) return;
    ids.forEach(function (q) { var p = st.pl[q]; regOf[q] = N.reg[cellOf(st, p.x, p.z)]; p.h = null; });
    function free(j) { var s = st.sta[j]; return !s.it && !s.fire && !s.brk && !res[j] && !(L.sta[j].t === 'g' && st.gate); }
    function typeOf(nx) { return nx === 'C' ? 'B' : nx === 'K' ? 'F' : 'M'; }
    var byT = {}; L.sta.forEach(function (s, j) { (byT[s.t] = byT[s.t] || []).push(j); });
    var tops = (byT['='] || []).concat(st.gate ? [] : byT.g || []), belt = L.belt;
    function regHas(r, list) { return list.some(function (j) { return N.regs[j][r]; }); }
    // rencontre d'un objet qui avance sur le tapis : case où l'attendre
    function meet(p, r, j) {
      var a = belt.indexOf(j), n = belt.length;
      for (var s = 0; s < n * 2; s++) { var q = belt[(a + s) % n]; if (!N.acc[q].some(function (k) { return N.reg[k] === r; })) continue; var tt = dist(st, p, q) / SPEED + 0.15; if (s * BELT_S + (BELT_S - st.beltT) >= tt || s >= n) return { j: q, d: Math.max(dist(st, p, q), s * 1.5), ok: s === 0 }; }
      return null;
    }
    function near(p, list, extra) { var b = -1, bd = 900; list.forEach(function (j) { var d = dist(st, p, j) + (extra ? extra(j) : 0); if (d < bd) { bd = d; b = j; } }); return b; }
    function go(q, j, act, ok) { var p = st.pl[q]; p.h = { i: j, a: act, ok: ok !== false }; if (act === 'A' && !(L.belt.indexOf(j) >= 0 && !p.it)) res[j] = q; }
    function shared(j, r) { return Object.keys(N.regs[j]).length > 1 && N.regs[j][r]; }
    // poser quelque chose qui doit rejoindre un poste de `list`
    function route(q, list, act) {
      var p = st.pl[q], r = regOf[q], j = near(p, list);
      if (j >= 0) { go(q, j, act || 'A'); return true; }
      var hop = tops.filter(function (k) { return free(k) && shared(k, r); }).concat(belt.filter(function (k) { return free(k) && shared(k, r); }));
      j = near(p, hop); if (j >= 0) { go(q, j, 'A'); far(q, list); return true; }
      return false;
    }
    function far(q, list) { // lancer par-dessus la cloison ou la route
      var p = st.pl[q], b = -1, bd = 7; if (!p.it || !p.it.k) return;
      list.forEach(function (j) { var d = hyp(L.sta[j].x - p.x, L.sta[j].z - p.z); if (d > 1.8 && d < bd && landOK(st, j, p.it)) { bd = d; b = j; } });
      if (b >= 0 && p.h) p.h.thr = b;
    }
    function park(q) { // poser sur un plan de travail libre, de préférence pas celui qui sert de passage
      var p = st.pl[q], S = byT.S, plate = p.it && p.it.pl;
      var j = near(p, tops.filter(free), function (k) { var o = shared(k, regOf[q]) ? 2 : 0; if (plate) { var ds = 99; S.forEach(function (s) { ds = Math.min(ds, hyp(L.sta[s].x - L.sta[k].x, L.sta[s].z - L.sta[k].z)); }); o += ds * 0.5; } return o; });
      if (j < 0) j = near(p, belt.filter(free));
      if (j < 0 && !plate) j = near(p, byT.P);
      if (j >= 0) go(q, j, 'A');
    }
    // inventaire
    var plates = [], ings = [], ords = st.orders.slice().sort(function (a, b) { return a.t - b.t; }).map(function (o) { return { o: o, c: REC[o.r].c, pl: null, miss: [], has: {} }; });
    st.sta.forEach(function (s, j) { var it = s.it; if (!it || s.fire) return; if (it.pl) plates.push({ it: it, j: j }); else if (it.k) ings.push({ it: it, j: j }); });
    ids.forEach(function (q) { var it = st.pl[q].it; if (!it) return; if (it.pl) plates.push({ it: it, q: q }); else if (it.k) ings.push({ it: it, q: q }); });
    st.fl.forEach(function (f) { ings.push({ it: f.it, f: f }); });
    st.fly.forEach(function (f) { ings.push({ it: f.it, y: 1 }); });
    ords.forEach(function (o) {
      var b = null, bs = -1;
      plates.forEach(function (p) { if (p.o || !subset(p.it.c, o.c)) return; var s = p.it.c.length * 10 + (p.q ? 2 : 1); if (p.it.c.length && !same(p.it.c, o.c) && ords.some(function (z) { return z !== o && !z.pl && same(p.it.c, z.c); })) return; if (s > bs) { bs = s; b = p; } });
      if (b) { b.o = o; o.pl = b; }
      o.miss = o.c.filter(function (x) { return !b || b.it.c.indexOf(x) < 0; });
    });
    ords.forEach(function (o) {
      o.miss.forEach(function (x) {
        var b = null, bs = -1, k = x.slice(0, 2);
        ings.forEach(function (g) { if (g.o || g.it.k !== k || g.it.s === 'B') return; var s = 1 + (ready(g.it) ? 30 : g.it.s !== 'R' ? 15 : 0) + (g.q ? 6 : g.j !== undefined && 'FM'.indexOf(L.sta[g.j].t) >= 0 ? 12 : g.j !== undefined && L.sta[g.j].t === 'B' ? 9 : 3) + (g.it.p || 0); if (s > bs) { bs = s; b = g; } });
        if (b) { b.o = o; o.has[x] = b; }
      });
    });
    var fires = []; st.sta.forEach(function (s, j) { if (s.fire > 0) fires.push(j); });
    var nPl = plates.length, clean = 0, dirty = 0; st.sta.forEach(function (s, j) { if (L.sta[j].t === 'A' || L.sta[j].t === 'E') { clean += s.n; dirty += s.dirty || 0; } });

    /* --- mains pleines --- */
    ids.forEach(function (q) {
      var p = st.pl[q], it = p.it, r = regOf[q]; if (!it) return;
      if (it.x) {
        var f = near(p, fires); if (f >= 0) { p.h = { i: f, a: 'E', ok: true }; return; }
        var xs = byT.X.filter(free), xj = near(p, xs); if (xj >= 0) go(q, xj, 'A'); else park(q); return;
      }
      if (it.pl) {
        var me = plates.filter(function (z) { return z.q === q; })[0], o = me.o;
        if (o && !o.miss.length) { route(q, byT.S); return; }
        if (o) {
          var c = []; o.miss.forEach(function (x) { var g = o.has[x]; if (g && g.j !== undefined && ready(g.it) && !busy(st, g.j) && belt.indexOf(g.j) < 0) c.push(g.j); });
          o.miss.forEach(function (x) { L.sta.forEach(function (s, j) { if (s.k && s.k + 'R' === x) c.push(j); }); });
          var j = near(p, c.filter(function (k) { return !isBin(L.sta[k].t); })); if (j >= 0) { go(q, j, 'A'); return; }
        }
        if (!o && it.c.length && tops.filter(free).length < 3) { route(q, byT.P); return; }
        if (o && !regHas(r, byT.S)) { route(q, byT.S); return; }
        park(q); return;
      }
      var g = ings.filter(function (z) { return z.q === q; })[0], nx = next(it);
      if (nx === 'X') { route(q, byT.P); return; }
      if (nx) {
        var all = (byT[typeOf(nx)] || []), fr = all.filter(free);
        if (!g.o && (belt.length || tops.filter(free).length < 4)) { route(q, byT.P); return; }
        if (fr.length && route(q, fr)) { if (dist(st, p, p.h.i) > 5) far(q, fr); return; }
        if (!regHas(r, all) && fr.length) return;
        park(q); return;
      }
      if (g.o && g.o.pl && g.o.pl.j !== undefined && belt.indexOf(g.o.pl.j) < 0) { if (route(q, [g.o.pl.j])) { if (dist(st, p, p.h.i) > 5) far(q, [g.o.pl.j]); return; } }
      if (g.o && g.o.pl && g.o.pl.q) { var ho = st.pl[g.o.pl.q]; if (regOf[g.o.pl.q] !== r) { if (route(q, L.sta.map(function (s, k) { return k; }).filter(function (k) { return isTop(L.sta[k].t) && belt.indexOf(k) < 0 && free(k) && N.regs[k][regOf[g.o.pl.q]]; }))) return; } if (ho) { park(q); return; } }
      if (!g.o && tops.filter(free).length < 4) { route(q, byT.P); return; }
      if (!regHas(r, byT.S)) { route(q, tops.filter(function (k) { return free(k) && !N.regs[k][r]; }).concat(tops.filter(function (k) { return free(k) && shared(k, r); }))); if (p.h) return; }
      park(q);
    });

    /* --- mains libres : liste des tâches --- */
    var jobs = [];
    function job(id, prio, j, act, dest, fl) { jobs.push({ id: id, p: prio, j: j, a: act, dest: dest, f: fl }); }
    var extOut = ids.filter(function (q) { return st.pl[q].it && st.pl[q].it.x; }).length;
    if (fires.length > extOut) st.sta.forEach(function (s, j) { if (s.it && s.it.x && !s.fire) job('x' + j, 100, j, 'A', fires); });
    function destOf(g) {
      var nx = next(g.it);
      if (nx === 'X') return byT.P;
      if (nx) return byT[typeOf(nx)] || [];
      if (g.o && g.o.pl && g.o.pl.j !== undefined) return [g.o.pl.j];
      return byT.S;
    }
    var waiting = { B: 0, F: 0, M: 0 }, crowd = belt.filter(function (j) { return st.sta[j].it; }).length;
    ings.forEach(function (g) {
      var nx = next(g.it), oi = g.o ? ords.indexOf(g.o) : 9, t = g.j !== undefined ? L.sta[g.j].t : '';
      if (g.q || g.y) { if (nx && nx !== 'X') waiting[typeOf(nx)]++; return; }
      if (g.f) { if (g.o) job('f' + g.f.id, 66 - oi, -1, 'A', destOf(g), g.f); else if (nx === 'X' || Math.random() < 0.3) job('f' + g.f.id, 14, -1, 'A', byT.P, g.f); return; }
      if (busy(st, g.j)) return;
      if (t === 'B' && nx === 'C') { if (!g.o && Math.random() < 0.5) return; job('c' + g.j, g.o ? 82 - oi : 20, g.j, 'B', null); return; }
      if (t === 'F' || t === 'M') {
        if (nx === typeCook(t)) return;
        if (nx === 'X') job('t' + g.j, 74, g.j, 'A', byT.P); else job('t' + g.j, (t === 'F' ? 92 : 77) - (g.o ? oi : 6), g.j, 'A', null);
        return;
      }
      if (nx === 'X') { job('t' + g.j, 40, g.j, 'A', byT.P); return; }
      if (!g.o) { if (t === 'B') job('t' + g.j, 34, g.j, 'A', null); else if (isBelt(t) && crowd > belt.length * 0.4) job('t' + g.j, 65, g.j, 'A', byT.P); return; }
      if (nx) { waiting[typeOf(nx)]++; if ((byT[typeOf(nx)] || []).some(free)) job('t' + g.j, 71 - oi, g.j, 'A', byT[typeOf(nx)]); else if (Object.keys(N.regs[g.j]).length < N.nr) job('t' + g.j, 50 - oi, g.j, 'A', byT[typeOf(nx)], null); return; }
      if (g.o.pl && g.o.pl.j !== undefined) job('t' + g.j, 79 - oi, g.j, 'A', [g.o.pl.j]);
      else if (t === 'B' || belt.indexOf(g.j) >= 0 || !Object.keys(N.regs[g.j]).some(function (r) { return regHas(r, byT.S); })) job('t' + g.j, 60 - oi, g.j, 'A', byT.S);
    });
    function typeCook(t) { return t === 'F' ? 'K' : 'M'; }
    ords.forEach(function (o, oi) {
      if (o.pl && !o.miss.length && o.pl.j !== undefined) job('s' + o.pl.j, 97 - oi, o.pl.j, 'A', byT.S);
      else if (o.pl && o.pl.j !== undefined && (belt.indexOf(o.pl.j) >= 0 || !Object.keys(N.regs[o.pl.j]).some(function (r) { return regHas(r, byT.S); }))) job('s' + o.pl.j, 75 - oi, o.pl.j, 'A', byT.S);
      if (oi > ids.length) return;
      if (!o.pl) byT.A.concat(byT.E).forEach(function (j) { if (st.sta[j].n > 0) job('p' + oi, (o.c.some(function (x) { return o.has[x] && ready(o.has[x].it); }) ? 81 : 68) - oi * 3, j, 'A', byT.S); });
      o.miss.forEach(function (x) {
        if (o.has[x]) return;
        var k = x.slice(0, 2), nx = ING[k].r[0], ty = nx ? typeOf(nx) : null;
        if (ty) { var cap = (byT[ty] || []).filter(function (j) { return !st.sta[j].brk && !st.sta[j].fire; }).length, use = (byT[ty] || []).filter(function (j) { return st.sta[j].it; }).length; if (use + waiting[ty] >= cap + 1) return; }
        else if (!o.pl) return;
        L.sta.forEach(function (s, j) { if (s.k === k) job('b' + o.o.id + x, 64 - oi * 4 + (ty === 'F' ? 2 : 0), j, 'A', ty ? byT[ty] : (o.pl && o.pl.j !== undefined ? [o.pl.j] : byT.S)); });
        if (ty) waiting[ty]++;
      });
    });
    st.sta.forEach(function (s, j) {
      if (s.brk > 0) job('r' + j, 58, j, 'B', null);
      if (L.sta[j].t === 'E' && s.dirty > 0) job('w' + j, clean < 1 ? 90 : clean < 3 ? 52 : 25, j, 'B', null);
    });
    jobs.sort(function (a, b) { return b.p - a.p; });
    var freeP = ids.filter(function (q) { return !st.pl[q].it; }), taken = {}, usedJ = {};
    function can(q, J) {
      var r = regOf[q]; if (!J.dest) return true;
      if (regHas(r, J.dest)) return true;
      if (J.j >= 0) { for (var k in N.regs[J.j]) if (+k !== r && regHas(+k, J.dest)) return false; } // l'autre côté peut le prendre lui-même
      return tops.concat(belt).some(function (k) { return free(k) && shared(k, r); });
    }
    jobs.forEach(function (J) {
      if (!freeP.length || taken[J.id] || (J.j >= 0 && usedJ[J.j] && J.a !== 'W' && !isBin(L.sta[J.j].t))) return;
      var b = null, bd = 900, bm = null;
      freeP.forEach(function (q) {
        var p = st.pl[q], d, m = null;
        if (J.f) { var c0 = cellOf(st, p.x, p.z); d = N.dist[c0][cellOf(st, J.f.x, J.f.z)]; }
        else if (J.a === 'A' && belt.indexOf(J.j) >= 0) { m = meet(p, regOf[q], J.j); d = m ? m.d : 999; }
        else d = dist(st, p, J.j);
        if (d >= 900 || !can(q, J)) return;
        d -= p.job === J.id ? 3 : 0;
        if (d < bd) { bd = d; b = q; bm = m; }
      });
      if (!b) return;
      if (bm && !bm.ok) jobs.some(function (K) { // un autre objet utile du tapis est déjà devant lui : le prendre
        if (K === J || taken[K.id] || K.a !== 'A' || belt.indexOf(K.j) < 0 || !can(b, K)) return false;
        var m = meet(st.pl[b], regOf[b], K.j); if (!m || !m.ok) return false;
        J = K; bm = m; return true;
      });
      taken[J.id] = 1; if (J.j >= 0) usedJ[J.j] = 1; freeP.splice(freeP.indexOf(b), 1); st.pl[b].job = J.id;
      st.pl[b].h = J.f ? { i: -1, f: J.f.id, a: 'A', ok: true, x: J.f.x, z: J.f.z } : { i: bm ? bm.j : J.j, a: J.a, ok: bm ? bm.ok : true };
    });
    freeP.forEach(function (q) { st.pl[q].job = null; });
    // prochain point de passage
    ids.forEach(function (q) { var p = st.pl[q], h = p.h; if (h) way(st, p, h); });
  }
  function clear(st, x0, z0, x1, z1) { // ligne droite libre (épaisseur du joueur)
    var d = hyp(x1 - x0, z1 - z0), n = Math.ceil(d / 0.25), nx = -(z1 - z0) / (d || 1) * 0.27, nz = (x1 - x0) / (d || 1) * 0.27, L = st.L;
    for (var i = 1; i <= n; i++) { var x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (solid(st, Math.round(x + nx + L.ox), Math.round(z + nz + L.oz)) || solid(st, Math.round(x - nx + L.ox), Math.round(z - nz + L.oz))) return false; }
    return true;
  }
  function way(st, p, h) {
    var N = st.nav, c = cellOf(st, p.x, p.z), k, tx, tz;
    if (h.i >= 0) { k = h.a === 'E' && dist(st, p, h.i) >= 900 ? c : stationCell(st, p, h.i); tx = st.L.sta[h.i].x; tz = st.L.sta[h.i].z; } else { k = cellOf(st, h.x, h.z); tx = h.x; tz = h.z; }
    var gx = cx(st, k), gz = cz(st, k);
    if (c === k) { h.x = tx; h.z = tz; h.n = hyp(p.x - gx, p.z - gz) < 0.55 ? 1 : 0; if (!h.n) { h.x = gx; h.z = gz; } return; }
    var cur = c, wx = cx(st, c), wz = cz(st, c), g = 0; h.n = 0;
    while (cur !== k && g++ < 12) {
      var nb = N.nb[cur], b = -1, bd = N.dist[cur][k]; for (var i = 0; i < nb.length; i++) if (N.dist[nb[i]][k] < bd) { bd = N.dist[nb[i]][k]; b = nb[i]; }
      if (b < 0) break;
      if (g > 1 && !clear(st, p.x, p.z, cx(st, b), cz(st, b))) break;
      cur = b; wx = cx(st, b); wz = cz(st, b);
    }
    h.x = wx; h.z = wz;
    if (st.L.road.length) { // attendre sur le trottoir quand un camion arrive
      var r = N.fl[c][1], tr = Math.round(p.z + (wz > p.z ? 0.75 : -0.75) + st.L.oz);
      if (st.L.road.indexOf(r) < 0 && st.L.road.indexOf(tr) >= 0 && Math.abs(wz - p.z) > 0.3 && (st.road || st.ent.some(function (o) { return o.k === 'camion' && o.x * o.dir < st.L.ox; }))) h.w = 1;
    }
  }

  /* ------------------------------ boucle hôte ------------------------------ */
  function hostTick(st, dt) {
    if (st.done) return null;
    st.T += dt; st.t += dt;
    if (st.ph === 'cd') { st.ids.forEach(function (q) { if (st.pl[q]) resolve(st, st.pl[q]); }); if (st.t >= CD_S) { st.ph = 'run'; st.t = 0; } return null; }
    st.acc += dt; var k = 0;
    while (st.acc >= STEP && k++ < 12) { st.acc -= STEP; physics(st, STEP); }
    kitchen(st, dt); ordersTick(st, dt); eventsTick(st, dt);
    st.regT -= dt; if (st.regT <= 0) { st.regT = 1; checkGate(st); }
    st.ids.forEach(function (q) { var p = st.pl[q]; if (!p) return; if (!p.act) resolve(st, p); else { p.la = null; p.lb = p.act.l; } p.idle = p.ix || p.iz || p.act ? 0 : p.idle + dt; });
    st.planT -= dt; if (st.planT <= 0) { st.planT = 0.14; plan(st); }
    if (st.t >= GAME_S || !st.ids.some(function (q) { return st.pl[q]; })) { st.ph = 'end'; st.done = true; st.res = result(st); return { coop: st.res }; }
    return null;
  }
  // un côté de la cuisine n'a plus personne : le portillon s'ouvre
  function checkGate(st) {
    if (st.gate || st.nav.nr < 2) return;
    var on = {}; st.ids.forEach(function (q) { var p = st.pl[q]; if (p) on[st.nav.reg[cellOf(st, p.x, p.z)]] = 1; });
    if (Object.keys(on).length >= st.nav.nr) return;
    st.L.sta.forEach(function (s, i) { if (s.t === 'g' && st.sta[i].it) { var it = st.sta[i].it; st.sta[i].it = null; if (it.k) st._late = it; else { var j = stationsOf(st, function (z, o) { return z.t === '=' && !o.it && !o.fire; })[0]; if (j !== undefined) st.sta[j].it = it; } } });
    st.gate = true; nav(st);
    if (st._late) { drop(st, st._late, 0, 0); st._late = null; }
    event(st, ['gate']);
  }
  function starsOf(st) { var s = 0; st.goal.forEach(function (g) { if (st.coins >= g) s++; }); return s; }
  function result(st) {
    var s = starsOf(st), f = 0; Object.keys(st.pl).forEach(function (q) { f += st.pl[q].s.fall; });
    var l = [['Pièces', st.coins + ' (pourboires ' + st.tips + ')'], ['Commandes ratées', String(st.missed)], ['Meilleure série', String(st.best)], ['Feux éteints', String(st.fires)], ['Gamelles', String(f)]];
    return { win: s >= 1, stars: s, label: st.served + (st.served > 1 ? ' plats servis' : ' plat servi'), lines: l };
  }
  // un titre rigolo différent pour chacun (jamais de classement)
  var TITLES = [['chop', 'Couteau d’or'], ['srv', 'Grand service'], ['ext', 'Pompier'], ['thr', 'Catapulte'], ['cat', 'Gants magiques'], ['wash', 'Plongeur chic'], ['fix', 'Clé à molette'], ['plate', 'Artiste'], ['fall', 'Cascadeur']];
  function titles(st) {
    var o = {}, used = {}, ids = st.ids.filter(function (q) { return st.pl[q]; }), pairs = [];
    ids.forEach(function (q) { TITLES.forEach(function (t, k) { var v = st.pl[q].s[t[0]], tot = 0; if (!v) return; ids.forEach(function (z) { tot += st.pl[z].s[t[0]]; }); pairs.push([v / tot + v * 0.02, q, k]); }); });
    pairs.sort(function (a, b) { return b[0] - a[0]; });
    pairs.forEach(function (x) { if (o[x[1]] || used[x[2]]) return; used[x[2]] = 1; o[x[1]] = TITLES[x[2]][1]; });
    ids.forEach(function (q) { if (!o[q]) o[q] = 'Fin gourmet'; });
    return o;
  }

  function hostInput(st, pid, m) {
    var p = st.pl[pid]; if (!p || !m || typeof m !== 'object' || st.ph !== 'run' || st.off[pid] === 2) return;
    if (m.t === 'mv') { var v = global.Party3D.readMove(m); p.ix = v.x; p.iz = v.z; }
    else if (m.t === 'bt' && m.id === 'a') { if (m.d === 1 && !p.adn) { p.adn = true; if (p.act) { p.act = null; } doA(st, pid); } else if (m.d === 0) p.adn = false; }
    else if (m.t === 'bt' && m.id === 'b') { if (m.d === 1 && !p.bdn) { p.bdn = true; pressB(st, pid); } else if (m.d === 0) { p.bdn = false; p.act = null; } }
  }
  function release(st, pid) { var p = st.pl[pid]; if (p) { p.ix = 0; p.iz = 0; p.adn = false; p.bdn = false; p.act = null; } }
  function hostConn(st, pid) { release(st, pid); }
  function hostLeave(st, pid) {
    var p = st.pl[pid]; if (!p) return; st.gone[pid] = 1;
    if (p.it) { // ne jamais perdre une assiette ni l'extincteur
      if (p.it.k) drop(st, p.it, p.x, p.z);
      else { var j = stationsOf(st, function (s, o) { return !o.it && !o.fire && (s.t === '=' || (p.it.x && s.t === 'X')); })[0]; if (j !== undefined) st.sta[j].it = p.it; }
    }
    delete st.pl[pid];
  }

  /* ------------------------------ snapshot ------------------------------ */
  function snapshot(st, pid) {
    var L = st.L, S = [], me = st.pl[pid];
    st.sta.forEach(function (s, i) {
      var t = L.sta[i].t, it = s.it, f = (s.fire > 0 ? 1 : 0) | (s.brk > 0 ? 2 : 0), p = 0;
      if (t === 'E') { if (s.dirty || s.n) S.push([i, '', r2(s.p), f, s.dirty, s.n]); return; }
      if (t === 'A') { S.push([i, '', 0, f, 0, s.n]); return; }
      if (t === 'X' && it) return;
      if (f & 1) p = s.fire; else if (f & 2) p = s.fix || 0; else if (it && it.k && it.p) p = Math.min(1, it.p);
      if (it || f || t === 'X') S.push([i, code(it), r2(p), f]);
    });
    var o = { T: r2(st.T), ph: st.ph, cd: st.ph === 'cd' ? r2(CD_S - st.t) : 0, left: st.ph === 'run' ? Math.ceil(GAME_S - st.t) : null, k: L.id, big: L.big ? 1 : 0, df: st.df, co: st.coins, goal: st.goal, nx: st.combo, open: st.open,
      O: st.orders.map(function (x) { return [x.id, x.r, r1(x.t), Math.round(x.T)]; }), S: S, ev: st.ev };
    o.P = []; st.ids.forEach(function (q) { var p = st.pl[q]; if (p) o.P.push([q, r2(p.x), r2(p.z), r2(p.a), code(p.it), (p.stun > 0 ? 1 : 0) | (p.dash > 0 ? 2 : 0) | (p.act ? 4 : 0), p.act ? p.act.l.charAt(0) + p.act.i : '']); });
    if (st.fl.length) o.F = st.fl.map(function (f) { return [f.id, code(f.it), r2(f.x), r2(f.z)]; });
    if (st.fly.length) o.J = st.fly.map(function (f) { var u = Math.min(1, f.t / f.T); return [f.id, code(f.it), r2(f.x0 + (f.x1 - f.x0) * u), r2(0.75 + Math.sin(u * Math.PI) * f.h), r2(f.z0 + (f.z1 - f.z0) * u)]; });
    if (st.ent.length) o.E = st.ent.map(function (e) { return [e.id, e.k, r2(e.x), r2(e.z), r2(e.a), e.k === 'camion' ? e.v : code(e.it)]; });
    if (st.rain.length) o.M = st.rain.map(function (m) { return [r2(m.x), r2(m.z), r2(m.t), m.k]; });
    if (st.crate) o.C = [r2(st.crate.x), r2(st.crate.z), r2(st.crate.p)];
    if (st.ann) o.an = [st.ann.k, st.ann.i];
    if (st.slip > 0) o.sl = 1; if (st.gate) o.g = 1;
    if (L.id === 'bateau') o.ti = r2(st.tilt);
    if (L.belt.length) o.b = [st.beltN % L.belt.length, r2(st.beltT / BELT_S)];
    if (st.road) o.R = [st.road.l, r1(st.road.t)];
    if (me) {
      o.me = { a: me.la, b: me.lb, mv: me.ix || me.iz ? 1 : 0, bd: me.bdn ? 1 : 0, ad: me.adn ? 1 : 0, dc: r2(me.dcd / 0.9) };
      if (me.tg) o.me.tg = [me.tg.k, me.tg.i];
      if (me.act) o.me.ac = me.act.i;
      if (me.h) o.me.h = [me.h.i, me.h.a, r2(me.h.x), r2(me.h.z), me.h.n || 0, me.h.ok ? (me.h.i >= 0 && isBelt(L.sta[me.h.i].t) ? 2 : 1) : 0, me.h.w || 0, me.h.f || 0, me.h.thr === undefined ? -1 : me.h.thr];
      if (st.df === 'facile' || me.idle > 5) o.me.help = 1;
    }
    if (st.ph === 'end') { o.end = { served: st.served, missed: st.missed, tips: st.tips, best: st.best, stars: starsOf(st), ti: titles(st) }; }
    return o;
  }

  /* ------------------------------ robots ------------------------------ */
  // Le chef de brigade dit quoi faire ; le niveau règle la vitesse, l'hésitation et l'adresse.
  var LV = { facile: { v: 0.6, act: 0.1, think: 0.3, thr: 0.004, ham: 0, zz: 0.65, zt: 3.6 }, normal: { v: 0.78, act: 0.2, think: 0.6, thr: 0.015, ham: 0.02, zz: 0.5, zt: 2.6 }, fort: { v: 1, act: 0.75, think: 1, thr: 0.1, ham: 0.3, zz: 0.12, zt: 1.5 } };
  // petite distraction de temps en temps (la tête ailleurs), tirée du temps et du nom du robot : reste sans état
  function dreamy(T, pid, c) {
    var w = Math.floor(T / 7), h = 7; for (var i = 0; i < pid.length; i++) h = (h * 31 + pid.charCodeAt(i)) % 9973;
    h = Math.sin(h * 12.9898 + w * 78.233) * 43758.5453; h -= Math.floor(h);
    return h < c.zz && T - w * 7 < c.zt;
  }
  function bot(s, pid, level) {
    if (s.ph !== 'run' || !s.me) return null;
    var c = LV[level] || LV.normal, M = s.me, h = M.h, p = null;
    for (var i = 0; i < s.P.length; i++) if (s.P[i][0] === pid) p = s.P[i];
    if (!p || p[5] & 1) return null;
    if (M.ad) return { t: 'bt', id: 'a', d: 0 };
    if (!M.bd && dreamy(s.T, pid, c)) return M.mv ? { t: 'mv', x: 0, z: 0 } : null;
    if (!h) { if (M.bd) return { t: 'bt', id: 'b', d: 0 }; return M.mv && Math.random() < 0.4 ? { t: 'mv', x: 0, z: 0 } : null; }
    var dx = h[2] - p[1], dz = h[3] - p[2], d = hyp(dx, dz) || 1, want = Math.atan2(dx, dz);
    if (h[6]) { return M.mv ? { t: 'mv', x: 0, z: 0 } : null; } // un camion passe
    if (M.ac !== undefined && M.bd) { // en plein travail
      if (h[1] === 'E' || (h[1] === 'B' && M.ac === h[0])) {
        if (h[1] === 'E' && Math.abs(wrapA(want - p[3])) > 0.3) return { t: 'mv', x: r2(dx / d), z: r2(dz / d) };
        if (h[1] === 'E' && h[4] && M.mv) return { t: 'mv', x: 0, z: 0 };
        if (c.ham && Math.random() < c.ham && h[1] === 'B') return { t: 'bt', id: 'b', d: 0 };
        if (M.mv && h[4]) return { t: 'mv', x: 0, z: 0 };
        if (h[4]) return null;
      } else return { t: 'bt', id: 'b', d: 0 };
    } else if (M.bd) return { t: 'bt', id: 'b', d: 0 };
    if (h[8] >= 0 && M.b === 'Lancer' && Math.random() < c.thr) { // lancer par-dessus
      return { t: 'bt', id: 'b', d: 1 };
    }
    var on = M.tg && (h[0] >= 0 ? M.tg[0] === 's' && M.tg[1] === h[0] : M.tg[0] === 'f' && M.tg[1] === h[7]);
    if (h[1] === 'E' && (h[4] || hyp(dx, dz) < 1.6)) { if (Math.abs(wrapA(want - p[3])) < 0.4 && M.b === 'Éteindre') return { t: 'bt', id: 'b', d: 1 }; return { t: 'mv', x: r2(dx / d * 0.5), z: r2(dz / d * 0.5) }; }
    if (on && (h[4] || h[0] < 0)) {
      if (M.mv) return { t: 'mv', x: 0, z: 0 };
      if (h[1] === 'A' && h[5] && M.a && Math.random() < c.act * (h[5] > 1 ? 3 : 1)) return { t: 'bt', id: 'a', d: 1 };
      if (h[1] === 'B' && M.b !== 'Élan' && M.b !== 'Lancer' && Math.random() < c.act) return { t: 'bt', id: 'b', d: 1 };
      return null;
    }
    if (!M.mv && Math.random() > c.think * 0.6) return null;
    if (Math.random() > 0.6) return null;
    if (level === 'fort' && d > 3 && M.b === 'Élan' && !M.dc && Math.random() < 0.05) return { t: 'bt', id: 'b', d: 1 };
    var v = c.v; if (d < 0.5) v *= 0.7;
    var jit = (Math.random() - 0.5) * (level === 'facile' ? 0.5 : 0.16), ca = Math.cos(jit), sa = Math.sin(jit), ux = dx / d, uz = dz / d;
    return { t: 'mv', x: r2((ux * ca - uz * sa) * v), z: r2((ux * sa + uz * ca) * v) };
  }

  global.CuisineCore = { ING: ING, REC: REC, MAPS: MAPS, MAP_IDS: MAP_IDS, DIFF: DIFF, EVENTS: EVENTS, TITLES: TITLES, GAME_S: GAME_S, CD_S: CD_S, FIRE_LIFE: FIRE_LIFE, GOAL: GOAL, build: build, nav: nav, next: next, code: code, parts: parts, solid: solid,
    isBin: isBin, isBelt: isBelt, isTop: isTop, landOK: landOK, canAdd: canAdd, resolve: resolve, plan: plan, announce: announce, crateCell: crateCell, ignite: ignite, addOrder: addOrder, checkGate: checkGate, titles: titles, starsOf: starsOf, knock: knock,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
