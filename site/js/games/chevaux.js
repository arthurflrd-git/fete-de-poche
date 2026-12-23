/* Petits chevaux — jeu de plateau au tour par tour (id: chevaux)
 *
 * Plateau en croix (grille 15×15) : 56 cases de parcours + 4 escaliers de 6 marches, 4 écuries.
 * Position d'un cheval p : -1 = écurie, 0..55 = parcours (0 = case de départ, 55 = pied de l'escalier),
 * 56..61 = marches 1..6 (61 = arrivé). Il faut le nombre exact pour finir sur la 6e marche.
 * Un 6 fait sortir de l'écurie et fait rejouer ; tomber sur un adversaire le renvoie à l'écurie.
 * Si toutes ses pièces sont à l'écurie (ou arrivées), on a 3 essais pour faire un 6.
 * Partie rapide (défaut) : 2 chevaux, dont un déjà sur sa case de départ ; partie complète : 4 chevaux à l'écurie.
 *
 * 2 à 4 joueurs : une couleur chacun. 5 à 8 joueurs : équipes (ceil(n/2) couleurs, 2 joueurs max par
 * couleur) qui partagent leurs chevaux et jouent à tour de rôle quand vient le tour de leur couleur.
 * Classement : couleur gagnante d'abord, puis chevaux arrivés, puis distance totale ; à l'intérieur
 * d'une équipe, celui qui a le plus fait avancer / capturé passe devant.
 */
(function (global) {
  'use strict';
  var TURN_S = 15, ROLL_S = 0.7, HOP = 0.14, PASS_S = 0.9, AUTO1 = 0.45, CAP_S = 0.5, HOME = 61, FOOT = 55;
  var MAX_S = { rapide: 600, complete: 1500 }; // garde-fou : au-delà, classement à l'avancement
  var FALLBACK = ['#FF5D5D', '#3A86FF', '#8BD346', '#FFD23F', '#9B5DE5', '#FF9F1C', '#2EC4B6', '#F15BB5'];

  /* ---------- géométrie (partagée hôte / client) ---------- */
  // 56 cases dans le sens horaire, en partant de la pointe du bras du haut (7,0)
  var PATH = (function () {
    var P = [], i;
    P.push([7, 0]); for (i = 0; i <= 5; i++) P.push([8, i]); P.push([8, 6]); for (i = 9; i <= 14; i++) P.push([i, 6]);
    P.push([14, 7]); for (i = 14; i >= 9; i--) P.push([i, 8]); P.push([8, 8]); for (i = 9; i <= 14; i++) P.push([8, i]);
    P.push([7, 14]); for (i = 14; i >= 9; i--) P.push([6, i]); P.push([6, 8]); for (i = 5; i >= 0; i--) P.push([i, 8]);
    P.push([0, 7]); for (i = 0; i <= 5; i++) P.push([i, 6]); P.push([6, 6]); for (i = 5; i >= 0; i--) P.push([6, i]);
    return P;
  })();
  var STABLE = [[12, 3], [12, 12], [3, 12], [3, 3]]; // centre de l'écurie de chaque siège (haut, droite, bas, gauche)
  function glob(seat, p) { return (14 * seat + 1 + p) % 56; }
  function stairCell(seat, k) { // marche k = 1..6
    return [[7, k], [14 - k, 7], [7, 14 - k], [k, 7]][seat];
  }

  /* ---------- règles (pures) ---------- */
  // teams : [{seat, h:[positions]}] ; renvoie [{h, from, to, cap:[[teamIdx, horse]]}]
  function legalMoves(teams, ti, d) {
    var T = teams[ti], out = [];
    if (!T) return out;
    T.h.forEach(function (p, h) {
      var to;
      if (p === -1) { if (d !== 6) return; to = 0; }
      else if (p >= HOME) return;
      else { to = p + d; if (to > HOME) return; }
      var cap = [];
      if (to <= FOOT) {
        var g = glob(T.seat, to);
        teams.forEach(function (O, oj) {
          if (oj === ti) return;
          O.h.forEach(function (q, k) { if (q >= 0 && q <= FOOT && glob(O.seat, q) === g) cap.push([oj, k]); });
        });
      }
      out.push({ h: h, from: p, to: to, cap: cap });
    });
    return out;
  }
  function onBoard(T) { return T.h.some(function (p) { return p >= 0 && p < HOME; }); }
  function dist(p) { return p < 0 ? 0 : p + 1; }
  // menace : un adversaire peut-il tomber sur la case globale g au prochain coup ?
  function threatened(teams, ti, g) {
    for (var oj = 0; oj < teams.length; oj++) {
      if (oj === ti) continue;
      var O = teams[oj];
      for (var k = 0; k < O.h.length; k++) {
        var q = O.h[k];
        if (q === -1) { if (glob(O.seat, 0) === g) return true; continue; }
        if (q > FOOT) continue;
        var dd = (g - glob(O.seat, q) + 56) % 56;
        if (dd >= 1 && dd <= 6 && q + dd <= FOOT) return true;
      }
    }
    return false;
  }
  function scoreMove(teams, ti, m) {
    var T = teams[ti], s = 0;
    m.cap.forEach(function (c) { s += 100 + dist(teams[c[0]].h[c[1]]); });
    if (m.from === -1) s += 60;
    if (m.to === HOME) s += 80;
    else if (m.from <= FOOT && m.to > FOOT) s += 45;
    if (m.to <= FOOT) {
      if (threatened(teams, ti, glob(T.seat, m.to))) s -= 35;
      if (m.from >= 0 && threatened(teams, ti, glob(T.seat, m.from))) s += 25;
    }
    s += m.from / 10; // faire avancer le plus avancé
    return s;
  }
  function bestMove(teams, ti, d, allowed) {
    var ms = legalMoves(teams, ti, d).filter(function (m) { return !allowed || allowed.indexOf(m.h) >= 0; });
    if (!ms.length) return null;
    var best = ms[0], bs = -1e9;
    ms.forEach(function (m) { var s = scoreMove(teams, ti, m); if (s > bs) { bs = s; best = m; } });
    return best;
  }

  /* ---------- hôte ---------- */
  function seatsFor(k) { return k === 2 ? [0, 2] : k === 3 ? [0, 1, 2] : [0, 1, 2, 3]; }
  function hostInit(players, opts) {
    opts = opts || {};
    var N = opts.partie === 'complete' ? 4 : 2;
    var order = Core.shuffle(players.map(function (p) { return p.pid; }));
    var n = order.length, k = n <= 4 ? n : Math.ceil(n / 2);
    var seats = seatsFor(k), info = {};
    players.forEach(function (p) { info[p.pid] = p; });
    var teams = seats.map(function (s) { return { seat: s, color: null, pids: [], next: 0, h: [] }; });
    order.forEach(function (pid, i) { teams[i % k].pids.push(pid); });
    var used = {};
    teams.forEach(function (T) {
      var c = (info[T.pids[0]] && info[T.pids[0]].color) || null;
      if (!c || used[c]) c = FALLBACK.filter(function (x) { return !used[x]; })[0];
      used[c] = 1; T.color = c;
      for (var i = 0; i < N; i++) T.h.push(i === 0 && N === 2 ? 0 : -1); // partie rapide : un cheval déjà en piste
    });
    var st = {
      N: N, maxT: N === 4 ? MAX_S.complete : MAX_S.rapide, teams: teams, info: info, contrib: {}, turn: Math.floor(Math.random() * k),
      ph: 'roll', die: 0, rs: 0, left: TURN_S, wait: 0, moves: [], tries: 0,
      mv: null, mvSeq: 0, ev: 0, et: '', log: '', winSeat: -1,
      finished: false, reported: false, ranking: null, t: 0
    };
    order.forEach(function (pid) { st.contrib[pid] = 0; });
    event(st, 'start', 'C\u2019est parti ! ' + teamName(st, cur(st)) + ' commence.');
    return st;
  }
  function cur(st) { return st.teams[st.turn]; }
  function actor(T) { return T && T.pids.length ? T.pids[T.next % T.pids.length] : null; }
  function name(st, pid) { return (st.info[pid] && st.info[pid].name) || '?'; }
  function teamName(st, T) { return T.pids.map(function (p) { return name(st, p); }).join(' & '); }
  function event(st, type, text) { st.ev++; st.et = type; st.log = text; }

  function doRoll(st) {
    st.die = 1 + Math.floor(Math.random() * 6);
    st.rs++; st.ph = 'rolling'; st.wait = ROLL_S; st.moves = [];
    event(st, 'roll', name(st, actor(cur(st))) + ' lance le dé…');
  }
  function afterRoll(st) {
    var T = cur(st), ms = legalMoves(st.teams, st.turn, st.die);
    var nm = name(st, actor(T));
    if (!ms.length) {
      var stuck = !onBoard(T);
      if (st.die !== 6 && stuck && st.tries < 2) { st.tries++; st.again = true; event(st, 'miss', nm + ' fait ' + st.die + '… encore ' + (3 - st.tries) + ' essai' + (3 - st.tries > 1 ? 's' : '')); }
      else { st.again = st.die === 6; event(st, 'pass', nm + ' fait ' + st.die + ' : aucun cheval ne peut bouger' + (st.again ? ', mais rejoue !' : '')); }
      st.ph = 'pass'; st.wait = PASS_S;
      return;
    }
    st.moves = ms.map(function (m) { return m.h; });
    st.ph = 'pick'; st.left = TURN_S;
    var froms = {}; ms.forEach(function (m) { froms[m.from] = 1; });
    st.wait = Object.keys(froms).length === 1 ? AUTO1 : 0; // un seul choix réel : on joue tout seul
    event(st, 'rolled', nm + ' fait ' + st.die + (st.wait ? '' : ' : choisis un cheval'));
  }
  function doMove(st, h) {
    var T = cur(st), pid = actor(T);
    var m = legalMoves(st.teams, st.turn, st.die).filter(function (x) { return x.h === h; })[0];
    if (!m) return;
    var path = [];
    if (m.from === -1) path.push(0); else for (var p = m.from + 1; p <= m.to; p++) path.push(p);
    var caps = m.cap.map(function (c) { var O = st.teams[c[0]], from = O.h[c[1]]; O.h[c[1]] = -1; return [O.seat, c[1], from]; });
    T.h[h] = m.to;
    st.contrib[pid] = (st.contrib[pid] || 0) + path.length + 25 * caps.length + (m.to === HOME ? 10 : 0);
    st.mv = { q: ++st.mvSeq, s: T.seat, h: h, path: path, cap: caps, home: m.to === HOME };
    st.ph = 'move'; st.moves = []; st.wait = path.length * HOP + (caps.length ? CAP_S : 0) + 0.2;
    var nm = name(st, pid);
    if (caps.length) event(st, 'cap', nm + ' renvoie ' + caps.map(function (c) { return teamName(st, teamBySeat(st, c[0])); }).join(', ') + ' à l\u2019écurie !');
    else if (m.from === -1) event(st, 'out', nm + ' sort un cheval de l\u2019écurie');
    else if (m.to === HOME) event(st, 'home', nm + ' : un cheval arrivé au sommet !');
    else event(st, 'move', nm + ' avance de ' + st.die);
    if (T.h.every(function (q) { return q === HOME; })) st.winSeat = T.seat;
  }
  function teamBySeat(st, s) { for (var i = 0; i < st.teams.length; i++) if (st.teams[i].seat === s) return st.teams[i]; return null; }
  function endTurn(st, replay) {
    var T = cur(st);
    if (replay) { st.ph = 'roll'; st.left = TURN_S; st.tries = 0; event(st, 'six', name(st, actor(T)) + ' a fait 6 : rejoue !'); return; }
    if (T) T.next++;
    st.turn = (st.turn + 1) % st.teams.length;
    st.ph = 'roll'; st.left = TURN_S; st.tries = 0; st.moves = [];
    event(st, 'turn', 'À ' + teamName(st, cur(st)) + ' de jouer');
  }
  function progress(T) { var home = 0, d = 0; T.h.forEach(function (p) { if (p === HOME) home++; d += dist(p); }); return { home: home, d: d }; }
  function finish(st, winSeat) {
    st.finished = true; st.ph = 'end'; st.winSeat = winSeat;
    var teams = st.teams.slice().sort(function (a, b) {
      if (a.seat === winSeat) return -1; if (b.seat === winSeat) return 1;
      var pa = progress(a), pb = progress(b);
      return (pb.home - pa.home) || (pb.d - pa.d);
    });
    st.ranking = [];
    teams.forEach(function (T) {
      T.pids.slice().sort(function (a, b) { return (st.contrib[b] || 0) - (st.contrib[a] || 0); }).forEach(function (p) { st.ranking.push(p); });
    });
    var W = teamBySeat(st, winSeat);
    event(st, 'win', W ? teamName(st, W) + ' gagne la course !' : 'Fin de la partie');
  }

  function hostInput(st, pid, m) {
    if (st.finished || !m || typeof m !== 'object') return;
    var T = cur(st);
    if (!T || actor(T) !== pid) return;
    if (m.t === 'roll' && st.ph === 'roll') doRoll(st);
    else if (m.t === 'move' && st.ph === 'pick' && typeof m.h === 'number' && st.moves.indexOf(m.h) >= 0) doMove(st, m.h);
  }
  function autoPlay(st) {
    if (st.ph === 'roll') doRoll(st);
    else if (st.ph === 'pick') { var b = bestMove(st.teams, st.turn, st.die, st.moves); if (b) doMove(st, b.h); }
  }
  function hostTick(st, dt) {
    if (st.finished) { if (!st.reported) { st.reported = true; return { ranking: st.ranking }; } return null; }
    st.t += dt;
    if (st.t >= st.maxT && st.ph !== 'move') { // temps écoulé : la couleur la plus avancée gagne
      var lead = st.teams.slice().sort(function (a, b) { var pa = progress(a), pb = progress(b); return (pb.home - pa.home) || (pb.d - pa.d); })[0];
      finish(st, lead.seat); st.log = 'Temps écoulé ! ' + st.log;
      return null;
    }
    if (st.ph === 'roll' || st.ph === 'pick') {
      st.left -= dt;
      if (st.ph === 'pick' && st.wait > 0) { st.wait -= dt; if (st.wait <= 0) autoPlay(st); }
      else if (st.left <= 0) autoPlay(st);
      return null;
    }
    st.wait -= dt;
    if (st.wait > 0) return null;
    if (st.ph === 'rolling') afterRoll(st);
    else if (st.ph === 'pass') {
      if (st.again && st.tries > 0 && st.die !== 6) { st.ph = 'roll'; st.left = TURN_S; }
      else endTurn(st, st.die === 6);
      st.again = false;
    } else if (st.ph === 'move') {
      if (st.winSeat >= 0) finish(st, st.winSeat);
      else endTurn(st, st.die === 6);
    }
    return null;
  }
  function hostLeave(st, pid) {
    var ti = -1;
    st.teams.forEach(function (T, i) { if (T.pids.indexOf(pid) >= 0) ti = i; });
    if (ti < 0) return;
    var T = st.teams[ti], wasActor = ti === st.turn && actor(T) === pid;
    var k = T.pids.indexOf(pid), ci = T.next % T.pids.length;
    T.pids.splice(k, 1);
    T.next = k < ci ? ci - 1 : ci;
    delete st.contrib[pid];
    if (st.finished) { st.ranking = st.ranking && st.ranking.filter(function (p) { return p !== pid; }); return; }
    var nm = name(st, pid);
    if (!T.pids.length) {
      st.teams.splice(ti, 1);
      if (st.winSeat === T.seat) st.winSeat = -1;
      if (st.mv && st.mv.s === T.seat) st.mv = null;
      if (st.teams.length < 2) { finish(st, st.teams.length ? st.teams[0].seat : -1); return; }
      if (ti < st.turn) st.turn--;
      else if (ti === st.turn) { st.turn = st.turn % st.teams.length; st.ph = 'roll'; st.left = TURN_S; st.tries = 0; st.moves = []; }
    } else if (wasActor && st.ph !== 'move') { st.ph = 'roll'; st.left = TURN_S; st.tries = 0; st.moves = []; }
    event(st, 'leave', nm + ' a quitté la partie');
  }

  function snapshot(st, pid) {
    var T = cur(st);
    return {
      me: pid, N: st.N,
      teams: st.teams.map(function (X) { return { seat: X.seat, c: X.color, p: X.pids.slice(), a: actor(X), h: X.h.slice() }; }),
      turn: T ? T.seat : -1, actor: st.finished ? null : actor(T), ph: st.ph, die: st.die, rs: st.rs,
      left: Math.max(0, Math.ceil(st.left)), moves: st.ph === 'pick' ? st.moves.slice() : [], auto: st.ph === 'pick' && st.wait > 0,
      tries: st.tries, mv: st.mv, ev: st.ev, et: st.et, log: st.log,
      fin: st.finished, rk: st.ranking, win: st.winSeat, tl: Math.max(0, Math.ceil(st.maxT - st.t))
    };
  }

  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.fin || s.actor !== pid) return null;
    if (s.ph === 'roll') return Math.random() < 0.18 ? { t: 'roll' } : null;
    if (s.ph === 'pick' && !s.auto && Math.random() < 0.15) {
      var ti = -1; s.teams.forEach(function (T, i) { if (T.seat === s.turn) ti = i; });
      if (s.moves && s.moves.length && Math.random() < LV(lv, 0.7, 0.3, 0)) {
        return { t: 'move', h: s.moves[Math.floor(Math.random() * s.moves.length)] };
      }
      var b = bestMove(s.teams, ti, s.die, s.moves);
      return b ? { t: 'move', h: b.h } : null;
    }
    return null;
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var MUTED = '#CFC8E0', CREAM = '#FFF8EC', INK = '#1E1A3A';
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  var FACE_ROT = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
  var FACE_POS = { 1: 'rotateY(0deg)', 6: 'rotateY(180deg)', 2: 'rotateY(90deg)', 5: 'rotateY(-90deg)', 3: 'rotateX(90deg)', 4: 'rotateX(-90deg)' };

  function mix(hex, w, t) { // mélange hex avec w (hex) à la proportion t
    var a = parseInt(hex.slice(1), 16), b = parseInt(w.slice(1), 16);
    var r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t), g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t), bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var view = null;
  function mount(el, ctx) {
    var faces = '';
    for (var f = 1; f <= 6; f++) {
      var pips = ''; for (var i = 0; i < 9; i++) pips += '<i' + (PIPS[f].indexOf(i) >= 0 ? ' class="on"' : '') + '></i>';
      faces += '<div class="chv-face" style="transform:' + FACE_POS[f] + ' translateZ(var(--dz))">' + pips + '</div>';
    }
    el.innerHTML =
      '<div class="chv">' +
      '  <div class="chv-top"></div>' +
      '  <div class="chv-wrap"><div class="chv-board"><canvas></canvas><div class="chv-layer"></div><div class="chv-fx"></div>' +
      '    <div class="chv-banner hidden"><b>C\u2019est à toi !</b></div><div class="chv-end hidden"></div></div></div>' +
      '  <div class="chv-log"></div>' +
      '  <div class="chv-bottom">' +
      '    <div class="chv-turn"></div>' +
      '    <button class="chv-dicebtn" aria-label="Lancer le dé"><div class="chv-scene"><div class="chv-die">' + faces + '</div></div><div class="chv-shadow"></div></button>' +
      '    <div class="chv-side"><div class="chv-hint"></div><div class="chv-timer"><i></i></div></div>' +
      '  </div>' +
      '</div>';
    var q = function (s) { return el.querySelector(s); };
    view = { el: el, ctx: ctx, q: q, snap: null, parts: {}, pawns: {}, disp: {}, lock: {}, lastMv: -1, lastRs: -1, lastEv: -1,
      rot: [0, 0], spins: 0, cell: 20, timers: [], wasMine: false, lastTurnKey: '', boardKey: '' };
    view.canvas = q('canvas');
    el.addEventListener('click', onClick);
    view.onResize = function () { layout(); };
    global.addEventListener('resize', view.onResize);
    if (global.ResizeObserver) { view.ro = new ResizeObserver(view.onResize); view.ro.observe(q('.chv-wrap')); }
    if (global.document && document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (view) { view.boardKey = ''; drawBoard(); } });
    layout();
  }
  function later(fn, ms) { var id = setTimeout(function () { if (view) fn(); }, ms); view.timers.push(id); return id; }

  function layout() {
    if (!view) return;
    var wrap = view.q('.chv-wrap'), r = wrap.getBoundingClientRect();
    var size = Math.floor(Math.min(r.width, r.height));
    if (size < 60) return;
    size -= size % 15;
    var b = view.q('.chv-board');
    b.style.width = b.style.height = size + 'px';
    view.cell = size / 15;
    b.style.setProperty('--cell', view.cell + 'px');
    view.boardKey = '';
    drawBoard();
    placeAll(false);
  }

  function seatColors(s) {
    var c = [MUTED, MUTED, MUTED, MUTED], used = [false, false, false, false];
    if (s) s.teams.forEach(function (T) { c[T.seat] = T.c; used[T.seat] = true; });
    return { c: c, used: used };
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawBoard() {
    if (!view) return;
    var s = view.snap, sc = seatColors(s), th = view.ctx.theme, pal = (th && th.palette) || { ground: '#8EDB6A', ground2: '#5BB84A', accent: '#FF7EB6', accent2: '#FFD23F' };
    var key = view.cell + '|' + sc.c.join(',') + '|' + (th ? th.id : '') + '|' + (s ? s.N : 0);
    if (key === view.boardKey) return;
    view.boardKey = key;
    var cv = view.canvas, C = view.cell, S = C * 15, dpr = Math.min(global.devicePixelRatio || 1, 3);
    cv.width = Math.round(S * dpr); cv.height = Math.round(S * dpr);
    cv.style.width = cv.style.height = S + 'px';
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, S, S);
    var lw = Math.max(1.5, C * 0.09);
    // socle
    rr(g, lw / 2, lw / 2, S - lw, S - lw, C * 0.8);
    var grd = g.createRadialGradient(S / 2, S / 2, C, S / 2, S / 2, S * 0.75);
    grd.addColorStop(0, mix(pal.ground, '#FFFFFF', 0.25)); grd.addColorStop(1, pal.ground2);
    g.fillStyle = grd; g.fill(); g.lineWidth = lw * 1.4; g.strokeStyle = INK; g.stroke();
    // écuries
    for (var seat = 0; seat < 4; seat++) {
      var col = sc.c[seat], ctr = STABLE[seat], x0 = (ctr[0] - 3) * C + C * 0.45, y0 = (ctr[1] - 3) * C + C * 0.45, w = 6 * C - C * 0.9;
      rr(g, x0, y0 + C * 0.12, w, w, C * 0.9); g.fillStyle = 'rgba(30,26,58,.35)'; g.fill();
      rr(g, x0, y0, w, w, C * 0.9);
      g.fillStyle = sc.used[seat] ? col : mix(MUTED, '#FFFFFF', 0.2); g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
      // motif rayé
      g.save(); rr(g, x0, y0, w, w, C * 0.9); g.clip();
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = C * 0.35;
      for (var k = -6; k < 12; k++) { g.beginPath(); g.moveTo(x0 + k * C, y0); g.lineTo(x0 + k * C + w, y0 + w); g.stroke(); }
      g.restore();
      // emplacements
      var N = s ? s.N : 2;
      for (var h = 0; h < N; h++) {
        var sp = slotXY(seat, h, N);
        g.beginPath(); g.arc(sp[0] * C, sp[1] * C, C * 0.72, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255,248,236,.85)'; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.arc(sp[0] * C, sp[1] * C + C * 0.08, C * 0.42, 0, Math.PI * 2); g.fillStyle = 'rgba(30,26,58,.12)'; g.fill();
      }
    }
    // cases du parcours
    function cellRect(c, r, fill, label, txtCol) {
      var pad = C * 0.06, x = c * C + pad, y = r * C + pad, w = C - 2 * pad;
      rr(g, x, y + C * 0.07, w, w, C * 0.22); g.fillStyle = 'rgba(30,26,58,.45)'; g.fill();
      rr(g, x, y, w, w, C * 0.22); g.fillStyle = fill; g.fill(); g.lineWidth = Math.max(1, lw * 0.7); g.strokeStyle = INK; g.stroke();
      if (label) { g.fillStyle = txtCol || INK; g.font = Math.round(C * 0.55) + "px 'Bagel Fat One', 'Arial Rounded MT Bold', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, c * C + C / 2, r * C + C / 2 + C * 0.04); }
    }
    PATH.forEach(function (pc, i) {
      var startSeat = -1, footSeat = -1;
      for (var s2 = 0; s2 < 4; s2++) { if (glob(s2, 0) === i) startSeat = s2; if (glob(s2, FOOT) === i) footSeat = s2; }
      if (startSeat >= 0) cellRect(pc[0], pc[1], sc.c[startSeat], '', INK);
      else if (footSeat >= 0) cellRect(pc[0], pc[1], mix(sc.c[footSeat], CREAM, 0.6));
      else cellRect(pc[0], pc[1], CREAM);
      if (startSeat >= 0) { // flèche de départ
        var nx = PATH[(i + 1) % 56], dx = nx[0] - pc[0], dy = nx[1] - pc[1], cx = pc[0] * C + C / 2, cy = pc[1] * C + C / 2;
        g.save(); g.translate(cx, cy); g.rotate(Math.atan2(dy, dx));
        g.beginPath(); g.moveTo(C * 0.26, 0); g.lineTo(-C * 0.16, -C * 0.22); g.lineTo(-C * 0.16, C * 0.22); g.closePath();
        g.fillStyle = CREAM; g.fill(); g.lineWidth = Math.max(1, lw * 0.6); g.strokeStyle = INK; g.stroke(); g.restore();
      }
    });
    // escaliers
    for (seat = 0; seat < 4; seat++) for (var m = 1; m <= 6; m++) {
      var sc2 = stairCell(seat, m);
      cellRect(sc2[0], sc2[1], mix(sc.c[seat], CREAM, 0.5 - m * 0.07), String(m), INK);
    }
    // centre : rosace
    var cx0 = 7 * C, cy0 = 7 * C, pad = C * 0.04;
    var tri = [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]];
    for (seat = 0; seat < 4; seat++) {
      var t = tri[seat];
      g.beginPath(); g.moveTo(cx0 + C / 2, cy0 + C / 2); g.lineTo(cx0 + pad + t[0][0] * (C - 2 * pad), cy0 + pad + t[0][1] * (C - 2 * pad)); g.lineTo(cx0 + pad + t[1][0] * (C - 2 * pad), cy0 + pad + t[1][1] * (C - 2 * pad)); g.closePath();
      g.fillStyle = sc.c[seat]; g.fill(); g.lineWidth = Math.max(1, lw * 0.6); g.strokeStyle = INK; g.stroke();
    }
    g.beginPath(); g.arc(cx0 + C / 2, cy0 + C / 2, C * 0.16, 0, Math.PI * 2); g.fillStyle = pal.accent2 || '#FFD23F'; g.fill(); g.stroke();
    // décor du thème au centre des écuries vides
    var deco = view.q('.chv-fx');
    if (th && global.Themes && !view.decoDone) {
      view.decoDone = true;
      deco.insertAdjacentHTML('beforeend', [0, 1, 2, 3].map(function (i) { return '<span class="chv-deco" data-s="' + i + '">' + Themes.deco(th.deco[i % th.deco.length], 40) + '</span>'; }).join(''));
    }
    [].forEach.call(deco.querySelectorAll('.chv-deco'), function (d) {
      var i = +d.dataset.s, ctr = STABLE[i];
      d.style.left = ctr[0] * C + 'px'; d.style.top = ctr[1] * C + 'px';
      d.classList.toggle('used', sc.used[i]);
    });
  }
  function slotXY(seat, h, N) {
    var ctr = STABLE[seat], o = 1.25;
    var offs = N <= 2 ? [[-o, -o], [o, o]] : [[-o, -o], [o, -o], [-o, o], [o, o]];
    var v = offs[h % offs.length];
    return [ctr[0] + v[0], ctr[1] + v[1]];
  }
  // position (en cellules, centre) d'un cheval
  function cellOf(seat, p, h, N) {
    if (p < 0) return { x: slotXY(seat, h, N)[0], y: slotXY(seat, h, N)[1], k: 'st' + seat + h };
    var c = p <= FOOT ? PATH[glob(seat, p)] : stairCell(seat, p - FOOT);
    return { x: c[0] + 0.5, y: c[1] + 0.5, k: c[0] + ',' + c[1] };
  }

  function pawnHTML(T, h, ctx) {
    var pid = T.p.length ? T.p[h % T.p.length] : null, pl = pid && ctx.player(pid);
    var skin = (pl && pl.skin) || 'robot';
    return '<div class="chv-hop"><div class="chv-ring"></div><div class="chv-body" style="--hc:' + T.c + '"></div><div class="chv-head">' + Skins.svg(skin, T.c, 40) + '</div></div>';
  }
  function ensurePawns(s) {
    var layer = view.q('.chv-layer'), seen = {};
    s.teams.forEach(function (T) {
      T.h.forEach(function (p, h) {
        var key = T.seat + '-' + h; seen[key] = 1;
        var sig = T.c + '|' + T.p.join(',');
        var pw = view.pawns[key];
        if (!pw) {
          var d = document.createElement('div'); d.className = 'chv-h'; d.dataset.k = key; d.dataset.seat = T.seat; d.dataset.h = h;
          layer.appendChild(d); pw = view.pawns[key] = { el: d, sig: '' };
          view.disp[key] = p;
        }
        if (pw.sig !== sig) { pw.sig = sig; pw.el.innerHTML = pawnHTML(T, h, view.ctx); }
      });
    });
    Object.keys(view.pawns).forEach(function (k) { if (!seen[k]) { view.pawns[k].el.remove(); delete view.pawns[k]; delete view.disp[k]; } });
  }
  function placeAll(instant) {
    if (!view || !view.snap) return;
    var s = view.snap, C = view.cell, groups = {};
    s.teams.forEach(function (T) {
      T.h.forEach(function (p, h) {
        var key = T.seat + '-' + h, dp = view.disp[key];
        var c = cellOf(T.seat, dp, h, s.N);
        (groups[c.k] = groups[c.k] || []).push({ key: key, c: c, home: dp === HOME });
      });
    });
    Object.keys(groups).forEach(function (gk) {
      var list = groups[gk], n = list.length;
      list.forEach(function (it, i) {
        var pw = view.pawns[it.key]; if (!pw) return;
        var ox = 0, oy = 0, sc = 1;
        if (n > 1) { var a = (i / n) * Math.PI * 2 - Math.PI / 4; ox = Math.cos(a) * 0.2; oy = Math.sin(a) * 0.2; sc = n > 2 ? 0.78 : 0.88; }
        var x = (it.c.x + ox) * C, y = (it.c.y + oy) * C;
        pw.el.style.transition = instant ? 'none' : '';
        pw.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + sc + ')';
        pw.el.style.zIndex = String(Math.round(y) + 10);
        pw.el.classList.toggle('home', it.home);
      });
    });
  }

  function onClick(e) {
    if (!view || !view.snap) return;
    var s = view.snap, ctx = view.ctx, t = e.target;
    if (t.closest('.chv-dicebtn')) {
      if (s.actor === ctx.me && s.ph === 'roll') { ctx.send({ t: 'roll' }); ctx.sfx('tap'); ctx.vibrate(15); view.q('.chv-dicebtn').classList.add('press'); }
      else if (!s.fin) { ctx.sfx('error'); }
      return;
    }
    var pw = t.closest('.chv-h');
    if (pw && s.actor === ctx.me && s.ph === 'pick' && +pw.dataset.seat === s.turn) {
      var h = +pw.dataset.h;
      if (s.moves.indexOf(h) >= 0) { ctx.send({ t: 'move', h: h }); ctx.sfx('play'); ctx.vibrate(15); }
      else { pw.classList.remove('shake'); void pw.offsetWidth; pw.classList.add('shake'); ctx.sfx('error'); }
    }
  }

  function set(key, sel, html) { if (view.parts[key] === html) return; view.parts[key] = html; view.q(sel).innerHTML = html; }

  function animateMove(mv, s) {
    var key = mv.s + '-' + mv.h, ctx = view.ctx;
    view.lock[key] = true;
    mv.cap.forEach(function (c) { view.lock[c[0] + '-' + c[1]] = true; view.disp[c[0] + '-' + c[1]] = c[2]; });
    var i = 0, ms = HOP * 1000;
    function step() {
      if (!view) return;
      view.disp[key] = mv.path[i];
      var pw = view.pawns[key];
      if (pw) { var hop = pw.el.querySelector('.chv-hop'); hop.classList.remove('hopping'); void hop.offsetWidth; hop.classList.add('hopping'); }
      placeAll(false);
      ctx.tone(440 + Math.min(i, 12) * 35, 0.06, 'triangle');
      i++;
      if (i < mv.path.length) later(step, ms);
      else later(arrive, ms);
    }
    function arrive() {
      view.lock[key] = false;
      if (mv.cap.length) {
        var c = cellOf(mv.s, mv.path[mv.path.length - 1], mv.h, s.N);
        poof(c.x, c.y);
        ctx.sfx('bad'); ctx.vibrate([40, 30, 60]);
        mv.cap.forEach(function (cp) {
          var k = cp[0] + '-' + cp[1], pw = view.pawns[k];
          if (pw) pw.el.classList.add('kicked');
          later(function () { view.lock[k] = false; view.disp[k] = -1; if (view.pawns[k]) view.pawns[k].el.classList.remove('kicked'); sync(); ctx.sfx('whoosh'); }, 420);
        });
      } else if (mv.home) { ctx.sfx('ding'); var cc = cellOf(mv.s, HOME, mv.h, s.N); sparkle(cc.x, cc.y); }
      else if (mv.path.length === 1 && mv.path[0] === 0) ctx.sfx('go');
      sync();
    }
    step();
  }
  function poof(x, y) {
    var fx = view.q('.chv-fx'), d = document.createElement('div');
    d.className = 'chv-poof'; d.style.left = x * view.cell + 'px'; d.style.top = y * view.cell + 'px';
    var rays = ''; for (var i = 0; i < 10; i++) rays += '<i style="--a:' + (i * 36) + 'deg"></i>';
    d.innerHTML = rays + '<b>Pouf !</b>';
    fx.appendChild(d); later(function () { d.remove(); }, 900);
  }
  function sparkle(x, y) {
    var fx = view.q('.chv-fx'), d = document.createElement('div');
    d.className = 'chv-poof chv-star'; d.style.left = x * view.cell + 'px'; d.style.top = y * view.cell + 'px';
    var rays = ''; for (var i = 0; i < 8; i++) rays += '<i style="--a:' + (i * 45) + 'deg"></i>';
    d.innerHTML = rays; fx.appendChild(d); later(function () { d.remove(); }, 900);
  }
  // positions affichées = snapshot, sauf chevaux en cours d'animation
  function sync() {
    var s = view.snap;
    s.teams.forEach(function (T) { T.h.forEach(function (p, h) { var k = T.seat + '-' + h; if (!view.lock[k]) view.disp[k] = p; }); });
    placeAll(false);
  }

  function rollDie(v, color) {
    var die = view.q('.chv-die'), btn = view.q('.chv-dicebtn');
    view.spins++;
    var r = FACE_ROT[v], sx = view.spins * 720 + (view.spins % 2 ? 360 : 0), sy = view.spins * 360 + 360;
    die.style.transition = 'transform ' + (ROLL_S * 0.75) + 's cubic-bezier(.2,.75,.25,1)';
    die.style.transform = 'rotateX(' + (r[0] + sx) + 'deg) rotateY(' + (r[1] + sy) + 'deg)';
    btn.classList.remove('rolling', 'press'); void btn.offsetWidth; btn.classList.add('rolling');
    var ctx = view.ctx;
    for (var i = 0; i < 5; i++) later(function () { ctx.tone(180 + Math.random() * 160, 0.04, 'square'); }, 60 + i * 120);
    later(function () { btn.classList.remove('rolling'); if (v === 6) { btn.classList.add('six'); later(function () { btn.classList.remove('six'); }, 900); ctx.sfx('ding'); } }, ROLL_S * 900);
  }
  function showDie(v) {
    var die = view.q('.chv-die'), r = FACE_ROT[v || 1];
    die.style.transition = 'none';
    die.style.transform = 'rotateX(' + (r[0] + view.spins * 720 + (view.spins % 2 ? 360 : 0)) + 'deg) rotateY(' + (r[1] + view.spins * 360 + 360) + 'deg)';
  }

  function render(s, ctx) {
    if (!view) return;
    var first = !view.snap;
    view.snap = s; view.ctx = ctx;
    var me = ctx.me, mine = s.actor === me && !s.fin;
    drawBoard();
    ensurePawns(s);
    // déplacement
    if (s.mv && s.mv.q !== view.lastMv) {
      if (!first) animateMove(s.mv, s);
      view.lastMv = s.mv.q;
    }
    if (first) { if (s.mv) view.lastMv = s.mv.q; sync(); placeAll(true); }
    else sync();
    // dé
    if (s.rs !== view.lastRs) {
      if (!first && s.rs > 0) rollDie(s.die, null); else if (s.die) showDie(s.die);
      view.lastRs = s.rs;
    }
    var curT = null; s.teams.forEach(function (T) { if (T.seat === s.turn) curT = T; });
    var root = view.q('.chv');
    root.classList.toggle('my-turn', mine);
    root.style.setProperty('--tc', curT ? curT.c : '#FFD23F');
    // chevaux jouables
    Object.keys(view.pawns).forEach(function (k) {
      var pw = view.pawns[k], seat = +pw.el.dataset.seat, h = +pw.el.dataset.h;
      pw.el.classList.toggle('mv', s.ph === 'pick' && seat === s.turn && s.moves.indexOf(h) >= 0 && !s.auto);
      pw.el.classList.toggle('mine', mine && s.ph === 'pick' && seat === s.turn && s.moves.indexOf(h) >= 0);
      pw.el.classList.toggle('cur', seat === s.turn && !s.fin);
    });
    // bandeau joueurs
    set('top', '.chv-top', s.teams.map(function (T) {
      var home = T.h.filter(function (p) { return p === HOME; }).length;
      var dots = ''; for (var i = 0; i < s.N; i++) dots += '<i class="' + (i < home ? 'on' : '') + '"></i>';
      var names = T.p.map(function (pid) {
        var pl = ctx.player(pid) || { name: '?' };
        return '<span class="chv-who' + (pid === T.a && T.seat === s.turn ? ' act' : '') + '">' + ctx.avatar(pid, 26) + '<em>' + esc(pid === me ? 'Toi' : pl.name) + '</em></span>';
      }).join('');
      return '<div class="chv-chip' + (T.seat === s.turn && !s.fin ? ' turn' : '') + (T.p.indexOf(me) >= 0 ? ' me' : '') + '" style="--hc:' + T.c + '">' + names + '<span class="chv-dots">' + dots + '</span></div>';
    }).join(''));
    // texte du tour
    var aName = s.actor ? (s.actor === me ? 'Toi' : ((ctx.player(s.actor) || {}).name || '?')) : '';
    set('turn', '.chv-turn', s.fin ? '' : (curT ? ctx.avatar(s.actor, 40) + '<span>' + esc(aName) + '</span>' : ''));
    var hint = '';
    if (s.fin) hint = '';
    else if (mine && s.ph === 'roll') hint = '<b>Touche le dé !</b>' + (s.tries ? '<small>Essai ' + (s.tries + 1) + '/3</small>' : '');
    else if (mine && s.ph === 'pick') hint = s.auto ? '<b>Un seul choix…</b>' : '<b>Choisis un cheval</b><small>qui brille</small>';
    else if (s.ph === 'rolling') hint = '<span>Ça roule…</span>';
    else if (s.ph === 'roll') hint = '<span>' + esc(aName) + ' va lancer</span>';
    else if (s.ph === 'pick') hint = '<span>' + esc(aName) + ' réfléchit</span>';
    set('hint', '.chv-hint', hint);
    set('log', '.chv-log', (!s.fin && s.tl <= 60 ? '<b class="chv-clock">' + s.tl + ' s</b> ' : '') + '<span>' + esc(s.log || '') + '</span>');
    var tm = view.q('.chv-timer');
    var timed = !s.fin && (s.ph === 'roll' || (s.ph === 'pick' && !s.auto));
    tm.classList.toggle('off', !timed);
    tm.style.setProperty('--p', timed ? s.left / TURN_S : 0);
    tm.classList.toggle('urgent', timed && s.left <= 5);
    view.q('.chv-dicebtn').classList.toggle('hot', mine && s.ph === 'roll');
    // « C'est à toi ! »
    var turnKey = s.turn + ':' + s.actor + ':' + (s.ph === 'roll' ? 'r' : '');
    if (mine && s.ph === 'roll' && !view.wasMine) {
      var bn = view.q('.chv-banner'); bn.classList.remove('hidden', 'go'); void bn.offsetWidth; bn.classList.add('go');
      later(function () { bn.classList.add('hidden'); }, 1500);
      ctx.vibrate([60, 40, 60]); ctx.sfx('turn');
    }
    view.wasMine = mine; view.lastTurnKey = turnKey;
    // événements sonores
    if (s.ev !== view.lastEv) {
      if (view.lastEv >= 0) {
        if (s.et === 'win') ctx.sfx('fanfare');
        else if (s.et === 'six') ctx.sfx('alert');
        else if (s.et === 'pass' || s.et === 'miss') ctx.sfx('tick');
      }
      view.lastEv = s.ev;
    }
    // fin
    var end = view.q('.chv-end');
    if (s.fin && s.rk) {
      end.classList.remove('hidden');
      var teamOf = {}; s.teams.forEach(function (T) { T.p.forEach(function (p) { teamOf[p] = T; }); });
      set('end', '.chv-end', '<div class="chv-endbox"><h3>' + esc(s.log) + '</h3><ol>' + s.rk.map(function (pid) {
        var T = teamOf[pid], home = T ? T.h.filter(function (p) { return p === HOME; }).length : 0;
        return '<li style="--hc:' + (T ? T.c : '#888') + '">' + ctx.avatar(pid, 28) + '<span>' + esc((ctx.player(pid) || {}).name || '?') + '</span><b>' + home + '/' + s.N + '</b></li>';
      }).join('') + '</ol></div>');
    } else end.classList.add('hidden');
  }

  function unmount() {
    if (view) {
      view.timers.forEach(clearTimeout);
      view.el.removeEventListener('click', onClick);
      global.removeEventListener('resize', view.onResize);
      if (view.ro) view.ro.disconnect();
      view.el.innerHTML = '';
    }
    view = null;
  }

  Core.registerGame({
    id: 'chevaux', n: 'Petits chevaux', calm: true,
    desc: 'Fais 6 pour sortir un cheval de l\u2019écurie, fais le tour du plateau puis grimpe l\u2019escalier (nombre exact pour la 6e marche). Le 6 fait rejouer, tomber sur un adversaire le renvoie à l\u2019écurie ! À 5 joueurs et plus : équipes de deux par couleur.',
    min: 2, max: 8, orient: 'portrait',
    options: [{ id: 'partie', n: 'Durée', choices: [['rapide', 'Partie rapide (2 chevaux, ~5 min)'], ['complete', 'Partie complète (4 chevaux, longue)']] }],
    icon: '<svg viewBox="0 0 64 64"><rect x="30" y="26" width="26" height="26" rx="6" transform="rotate(12 43 39)" fill="#FFF8EC" stroke="#1E1A3A" stroke-width="3"/><circle cx="37" cy="33" r="2.6" fill="#1E1A3A"/><circle cx="43" cy="39" r="2.6" fill="#1E1A3A"/><circle cx="49" cy="45" r="2.6" fill="#1E1A3A"/><path d="M10 54 h22 l-4 -8 h-14 z" fill="#FF5D5D" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M15 46 C12 34 14 22 22 14 L26 10 L28 16 C33 18 35 24 32 28 L26 27 L27 46 Z" fill="#FF5D5D" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="25" cy="19" r="1.8" fill="#1E1A3A"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount,
    _test: { PATH: PATH, glob: glob, legalMoves: legalMoves, bestMove: bestMove, HOME: HOME, FOOT: FOOT }
  });
})(typeof window !== 'undefined' ? window : globalThis);
