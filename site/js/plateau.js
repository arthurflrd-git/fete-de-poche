/* Fête de poche — mode « Plateau » : logique pure (sans DOM, chargée aussi par tests/run.js).
 * Entre deux mini-jeux, chacun lance son dé EN MÊME TEMPS sur son téléphone, puis les pions avancent
 * l'un après l'autre (le dernier du classement d'abord) sur une boucle de cases. Les mini-jeux rapportent
 * des pièces ; avec assez de pièces on achète une étoile en passant dessus. Le plus d'étoiles gagne.
 *
 *   Plateau.MAPS                         [{id, n, emoji, desc}] plateaux disponibles
 *   Plateau.layout(mapId)                [{x, y}] positions des cases (repère 0..100), pour l'affichage
 *   Plateau.create(players, {map, turns}) état ; players = [{pid, name, bot}]
 *   Plateau.beginTurn(b, turn)           ouvre la phase « lancer » du tour n (1..turns)
 *   Plateau.input(b, pid, msg)           msg = {a:'roll', use:true|false}
 *   Plateau.tick(b, dt, online(pid))     → true quand le tour de plateau est terminé
 *   Plateau.award(b, ranking)            pièces gagnées au mini-jeu → {pid: pièces}
 *   Plateau.finalize(b)                  étoiles bonus + classement final → {bonus:[…], ranking:[…]}
 *   Plateau.snapshot(b)                  données envoyées à tous (petites)
 *   Plateau.leave(b, pid)                joueur exclu
 */
(function (global) {
  'use strict';
  var N = 24, ROLL_S = 15, STEP_S = 0.27;
  var COINS = [10, 6, 4, 2], OTHER_COINS = 1;
  var MAPS = [
    { id: 'bonbons', n: 'Île Bonbon', emoji: '🍬', desc: 'Une île sucrée. Événement spécial : pluie de sucre (+3 pour tous).', pattern: 'bbebcbrb' },
    { id: 'foraine', n: 'Fête foraine', emoji: '🎡', desc: 'Manèges et stands. Événement spécial : la grande roue échange deux pions.', pattern: 'bebrbcbb' },
    { id: 'lune', n: 'Base lunaire', emoji: '🌙', desc: 'Faible gravité. Deux trous de ver vous envoient de l’autre côté.', pattern: 'bbrbebcb' }
  ];
  var ITEMS = {
    double: { n: 'Dé double', ico: '🎲', desc: 'Lance deux dés' },
    turbo: { n: 'Turbo', ico: '🚀', desc: '+3 cases' },
    aimant: { n: 'Aimant', ico: '🧲', desc: 'Vole 5 pièces au plus riche' }
  };
  var ITEM_IDS = Object.keys(ITEMS);

  function mapDef(id) { for (var i = 0; i < MAPS.length; i++) if (MAPS[i].id === id) return MAPS[i]; return MAPS[0]; }
  function spaces(id) {
    var m = mapDef(id), sp = [];
    for (var i = 0; i < N; i++) sp.push(m.pattern[i % m.pattern.length]);
    sp[0] = 's';
    if (m.id === 'lune') { sp[5] = 'w'; sp[17] = 'w'; }
    return sp;
  }
  function layout(id) {
    var out = [];
    for (var i = 0; i < N; i++) {
      var a = -Math.PI / 2 + i / N * Math.PI * 2, x, y, r;
      if (id === 'foraine') {
        var c = Math.cos(a), s = Math.sin(a);
        x = 50 + 40 * Math.sign(c) * Math.pow(Math.abs(c), 0.55); y = 50 + 38 * Math.sign(s) * Math.pow(Math.abs(s), 0.55);
      } else if (id === 'lune') {
        r = 33 + 7 * Math.cos(a * 5 + Math.PI / 2);
        x = 50 + r * Math.cos(a) * 1.08; y = 50 + r * Math.sin(a);
      } else {
        x = 50 + 39 * Math.cos(a) + 3 * Math.cos(3 * a); y = 50 + 35 * Math.sin(a) + 5 * Math.sin(2 * a);
      }
      out.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    }
    return out;
  }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[rnd(a.length)]; }

  var Plateau = { MAPS: MAPS.map(function (m) { return { id: m.id, n: m.n, emoji: m.emoji, desc: m.desc }; }), ITEMS: ITEMS, N: N, COINS: COINS, layout: layout, spaces: spaces };
  Plateau.coinsFor = function (rank) { return rank < COINS.length ? COINS[rank] : OTHER_COINS; };

  Plateau.create = function (players, opts) {
    opts = opts || {};
    var mid = opts.map && opts.map !== 'random' ? mapDef(opts.map).id : pick(MAPS).id;
    var turns = Math.max(1, Math.min(30, opts.turns | 0 || 5));
    var b = {
      map: mid, sp: spaces(mid), turns: turns, turn: 0, cost: turns <= 5 ? 15 : 20,
      star: 0, ph: 'idle', t: 0, left: 0, end: 0, act: [], ai: 0, cur: null, msgs: [], mid: 0,
      order: players.map(function (p) { return p.pid; }), pl: {}
    };
    players.forEach(function (p) {
      b.pl[p.pid] = { pos: 0, c: 5, s: 0, it: null, roll: 0, roll2: 0, use: false, rolled: false, bot: !!p.bot, botAt: 0, gained: 5, wins: 0, steps: 0 };
    });
    b.star = newStarSpot(b, 0);
    return b;
  };
  function newStarSpot(b, from) {
    var cand = [];
    for (var i = 1; i < N; i++) { var d = Math.min(Math.abs(i - from), N - Math.abs(i - from)); if (b.sp[i] === 'b' && d >= 6 && i !== b.star) cand.push(i); }
    return cand.length ? pick(cand) : (from + 12) % N;
  }

  Plateau.beginTurn = function (b, turn) {
    b.turn = turn; b.ph = 'roll'; b.t = 0; b.left = ROLL_S; b.act = []; b.ai = 0; b.cur = null;
    b.order.forEach(function (pid) { var p = b.pl[pid]; p.rolled = false; p.roll = 0; p.roll2 = 0; p.use = false; p.botAt = 0.6 + Math.random() * 2.2; });
    msg(b, 'Tour ' + turn + ' sur ' + b.turns + ' : lancez vos dés !', '🎲');
  };
  function msg(b, txt, ico, pid) { b.msgs.push({ id: ++b.mid, txt: txt, ico: ico || '', pid: pid || null }); if (b.msgs.length > 4) b.msgs.shift(); }

  function doRoll(b, pid, use) {
    var p = b.pl[pid]; if (!p || p.rolled) return;
    p.use = !!(use && p.it);
    p.roll = 1 + rnd(6);
    p.roll2 = p.use && p.it === 'double' ? 1 + rnd(6) : 0;
    p.rolled = true;
  }
  Plateau.input = function (b, pid, m) {
    if (!m || b.ph !== 'roll' || !b.pl[pid]) return;
    if (m.a === 'roll') doRoll(b, pid, m.use === true || m.use === 1);
  };
  Plateau.leave = function (b, pid) {
    b.order = b.order.filter(function (x) { return x !== pid; });
    delete b.pl[pid];
    b.act = b.act.filter(function (a) { return a.pid !== pid && a.o !== pid; });
  };

  /* --------- résolution des déplacements : simulation sur une copie, puis rejouée dans le temps --------- */
  function moveOrder(b) {
    return b.order.slice().sort(function (x, y) { var X = b.pl[x], Y = b.pl[y]; return (X.s - Y.s) || (X.c - Y.c) || (Math.random() - 0.5); });
  }
  function resolve(b) {
    var w = { star: b.star, pl: {} }, A = [], t = 1.1, many = b.order.length > 4;
    b.order.forEach(function (pid) { var p = b.pl[pid]; w.pl[pid] = { pos: p.pos, c: p.c, s: p.s, it: p.it }; });
    function add(o) { o.t = t; A.push(o); }
    function coins(pid, d, txt, ico) {
      var q = w.pl[pid]; if (d < 0) d = -Math.min(q.c, -d);
      if (d) { q.c += d; add({ k: 'c', pid: pid, d: d }); }
      if (txt) add({ k: 'msg', txt: txt, ico: ico, pid: pid });
      return d;
    }
    function richestOther(pid) { var best = null; b.order.forEach(function (o) { if (o !== pid && w.pl[o].c > 0 && (!best || w.pl[o].c > w.pl[best].c)) best = o; }); return best; }
    function poorest(pid) { var best = null; b.order.forEach(function (o) { if (o !== pid && (!best || w.pl[o].s < w.pl[best].s || (w.pl[o].s === w.pl[best].s && w.pl[o].c < w.pl[best].c))) best = o; }); return best; }
    function starCheck(pid, landing) {
      var q = w.pl[pid];
      if (q.pos !== w.star) return;
      if (q.c >= b.cost) {
        q.c -= b.cost; q.s += 1;
        add({ k: 'c', pid: pid, d: -b.cost }); add({ k: 's', pid: pid, d: 1 });
        add({ k: 'msg', txt: '{p} achète une étoile !', ico: '⭐', pid: pid, fx: 'star' });
        t += 1.5;
        w.star = newStarSpot({ sp: b.sp, star: w.star }, w.star);
        add({ k: 'star', v: w.star }); add({ k: 'msg', txt: 'L’étoile s’envole vers une autre case…', ico: '✨' });
        t += 0.9;
      } else {
        add({ k: 'msg', txt: '{p} n’a pas assez de pièces pour l’étoile (' + b.cost + ').', ico: '⭐', pid: pid });
        t += landing ? 0.3 : 0.7;
      }
    }
    moveOrder(b).forEach(function (pid) {
      var p = b.pl[pid], q = w.pl[pid], steps = p.roll + p.roll2;
      add({ k: 'cur', pid: pid });
      t += 0.5;
      if (p.use && q.it) {
        var it = q.it; q.it = null; add({ k: 'it', pid: pid, v: null });
        if (it === 'turbo') { steps += 3; add({ k: 'msg', txt: '{p} active son turbo : +3 cases !', ico: '🚀', pid: pid }); t += 0.9; }
        else if (it === 'double') { add({ k: 'msg', txt: '{p} lance deux dés : ' + p.roll + ' + ' + p.roll2 + ' !', ico: '🎲', pid: pid }); t += 0.9; }
        else if (it === 'aimant') {
          var v = richestOther(pid);
          if (v) { var got = -coins(v, -5); coins(pid, got); add({ k: 'msg', txt: '{p} aimante ' + got + ' pièces à {o} !', ico: '🧲', pid: pid, o: v }); }
          else add({ k: 'msg', txt: 'L’aimant de {p} ne trouve rien à attirer…', ico: '🧲', pid: pid });
          t += 1.2;
        }
      }
      for (var k = 1; k <= steps; k++) {
        q.pos = (q.pos + 1) % N; add({ k: 'pos', pid: pid, v: q.pos }); t += STEP_S;
        starCheck(pid, k === steps);
      }
      // case d'arrivée
      var ty = b.sp[q.pos];
      t += 0.25;
      if (ty === 'b' || ty === 's') coins(pid, 3, '{p} : case bleue, +3 pièces', '🔵');
      else if (ty === 'r') coins(pid, -3, '{p} : case rouge, −3 pièces', '🔴');
      else if (ty === 'c') {
        if (!q.it) { var ni = pick(ITEM_IDS); q.it = ni; add({ k: 'it', pid: pid, v: ni }); add({ k: 'msg', txt: '{p} trouve un objet : ' + ITEMS[ni].n + ' !', ico: ITEMS[ni].ico, pid: pid }); }
        else coins(pid, 2, '{p} a déjà un objet : +2 pièces', '🎁');
      } else if (ty === 'w') {
        q.pos = (q.pos + 12) % N; t += 0.4; add({ k: 'pos', pid: pid, v: q.pos, tp: 1 });
        add({ k: 'msg', txt: '{p} plonge dans un trou de ver !', ico: '🌀', pid: pid });
        t += 0.6; starCheck(pid, true);
      } else if (ty === 'e') {
        var evs = ['tresor', 'collecte', 'taxe', 'etoile', 'echange', 'special', 'special'];
        var ev = pick(evs), o;
        if (ev === 'tresor') coins(pid, 6, '{p} déterre un trésor : +6 pièces !', '💰');
        else if (ev === 'collecte') { b.order.forEach(function (x) { if (x !== pid) coins(pid, -coins(x, -2)); }); add({ k: 'msg', txt: 'Collecte ! Chacun donne 2 pièces à {p}.', ico: '🤲', pid: pid }); }
        else if (ev === 'taxe') { o = poorest(pid); if (o) { var tx = -coins(pid, -4); coins(o, tx); add({ k: 'msg', txt: 'Taxe de la fête : {p} donne ' + tx + ' pièces à {o}.', ico: '🧾', pid: pid, o: o }); } }
        else if (ev === 'etoile') { w.star = newStarSpot({ sp: b.sp, star: w.star }, w.star); add({ k: 'star', v: w.star }); add({ k: 'msg', txt: 'Coup de vent : l’étoile change de place !', ico: '🌬️', pid: pid }); }
        else if (ev === 'echange') {
          o = pick(b.order.filter(function (x) { return x !== pid; }));
          if (o) { var a1 = q.c, a2 = w.pl[o].c; coins(pid, a2 - a1); coins(o, a1 - a2); add({ k: 'msg', txt: 'Échange de bourses entre {p} et {o} !', ico: '🔄', pid: pid, o: o }); }
        } else if (b.map === 'bonbons') { b.order.forEach(function (x) { coins(x, 3); }); add({ k: 'msg', txt: 'Pluie de sucre ! +3 pièces pour tout le monde.', ico: '🍬', pid: pid }); }
        else if (b.map === 'foraine') {
          o = pick(b.order.filter(function (x) { return x !== pid; }));
          if (o) { var pp = q.pos; q.pos = w.pl[o].pos; w.pl[o].pos = pp; add({ k: 'pos', pid: pid, v: q.pos, tp: 1 }); add({ k: 'pos', pid: o, v: pp, tp: 1 }); add({ k: 'msg', txt: 'La grande roue échange {p} et {o} !', ico: '🎡', pid: pid, o: o }); }
        } else { b.order.forEach(function (x) { if (x !== pid) coins(x, -2); }); add({ k: 'msg', txt: 'Pluie de météores ! Tous les autres perdent 2 pièces.', ico: '☄️', pid: pid }); }
      }
      t += many ? 0.85 : 1.1;
    });
    add({ k: 'cur', pid: null });
    b.act = A; b.ai = 0; b.end = t + 0.6;
  }
  function apply(b, a) {
    var p = a.pid ? b.pl[a.pid] : null;
    if (a.k === 'pos' && p) { p.pos = a.v; if (!a.tp) p.steps++; }
    else if (a.k === 'c' && p) { p.c = Math.max(0, p.c + a.d); if (a.d > 0) p.gained += a.d; }
    else if (a.k === 's' && p) p.s += a.d;
    else if (a.k === 'it' && p) p.it = a.v;
    else if (a.k === 'star') b.star = a.v;
    else if (a.k === 'cur') b.cur = a.pid;
    else if (a.k === 'msg') { b.msgs.push({ id: ++b.mid, txt: a.txt, ico: a.ico || '', pid: a.pid || null, o: a.o || null, fx: a.fx || null }); if (b.msgs.length > 4) b.msgs.shift(); }
  }

  Plateau.tick = function (b, dt, online) {
    b.t += dt;
    if (b.ph === 'roll') {
      b.left = Math.max(0, ROLL_S - b.t);
      var all = true;
      b.order.forEach(function (pid) {
        var p = b.pl[pid];
        if (p.rolled) return;
        var on = online ? online(pid) : true;
        if (p.bot && b.t >= p.botAt) doRoll(b, pid, !!p.it && Math.random() < 0.6);
        else if (!p.bot && !on && b.t > 2) doRoll(b, pid, false);
        else if (b.left <= 0) doRoll(b, pid, false);
        if (!p.rolled) all = false;
      });
      if (all) { b.ph = 'move'; b.t = 0; resolve(b); }
      return false;
    }
    if (b.ph === 'move') {
      while (b.ai < b.act.length && b.act[b.ai].t <= b.t) apply(b, b.act[b.ai++]);
      if (b.t >= b.end) { while (b.ai < b.act.length) apply(b, b.act[b.ai++]); b.ph = 'done'; b.t = 0; }
      return false;
    }
    if (b.ph === 'done') return b.t >= 0.8;
    return false;
  };

  // coins : même somme pour tous (jeu coopératif) ; ranks : ex æquo
  Plateau.award = function (b, ranking, coins, ranks) {
    var shared = typeof coins === 'number';
    var out = {};
    ranking.forEach(function (pid, i) {
      var p = b.pl[pid]; if (!p) return;
      var rk = ranks && ranks[pid] !== undefined ? ranks[pid] : i;
      var c = shared ? coins : Plateau.coinsFor(rk);
      p.c += c; p.gained += c; out[pid] = c;
      if (rk === 0 && !shared) p.wins++;
    });
    return out;
  };

  function ranking(b) {
    return b.order.slice().sort(function (x, y) { var X = b.pl[x], Y = b.pl[y]; return (Y.s - X.s) || (Y.c - X.c) || (Y.wins - X.wins); });
  }
  Plateau.ranking = ranking;
  Plateau.finalize = function (b) {
    var defs = [
      { id: 'mini', n: 'Roi des mini-jeux', ico: '🏆', key: 'wins' },
      { id: 'tirelire', n: 'Grosse tirelire', ico: '💰', key: 'gained' },
      { id: 'globe', n: 'Globe-trotteur', ico: '👟', key: 'steps' }
    ];
    var bonus = defs.map(function (d) {
      var best = 0; b.order.forEach(function (pid) { best = Math.max(best, b.pl[pid][d.key]); });
      var who = best > 0 ? b.order.filter(function (pid) { return b.pl[pid][d.key] === best; }) : [];
      who.forEach(function (pid) { b.pl[pid].s += 1; });
      return { id: d.id, n: d.n, ico: d.ico, v: best, pids: who };
    });
    b.bonus = bonus; b.ph = 'over';
    b.final = ranking(b);
    return { bonus: bonus, ranking: b.final };
  };

  Plateau.summary = function (b) {
    var pl = {};
    b.order.forEach(function (pid) { var p = b.pl[pid]; pl[pid] = { c: p.c, s: p.s, it: p.it, w: p.wins }; });
    return { map: b.map, turn: b.turn, turns: b.turns, cost: b.cost, pl: pl, bonus: b.bonus || null, final: b.final || null };
  };
  Plateau.snapshot = function (b) {
    var pl = {};
    b.order.forEach(function (pid) {
      var p = b.pl[pid];
      pl[pid] = { p: p.pos, c: p.c, s: p.s, it: p.it, r: p.rolled ? p.roll : 0, r2: p.rolled ? p.roll2 : 0, u: p.rolled && p.use ? 1 : 0 };
    });
    return { ph: b.ph, turn: b.turn, turns: b.turns, map: b.map, star: b.star, cost: b.cost, left: Math.ceil(b.left), cur: b.cur, msgs: b.msgs.slice(), pl: pl };
  };

  global.Plateau = Plateau;
})(typeof window !== 'undefined' ? window : globalThis);
