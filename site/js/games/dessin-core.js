/* Dessine-moi ça ! — règles (hôte), sans DOM. Expose DessinCore.
 *
 * Déroulé d'une manche : choix (1 mot parmi 3) → dessin (tout le monde en même temps) → fin (on pose les crayons, derniers paquets)
 *   → pour chaque dessin : devine (rejoué trait par trait) → montre (révélation) → bilan
 * puis galerie (2 votes rigolos) → palmes → fin.
 *
 * RÉSEAU
 *  - Grille 400 × 400. Un trait = 4 caractères (départ) puis 2 par point (écart de -31 à 31), alphabet de 64 signes sans échappement JSON.
 *  - Téléphone → hôte : { t:'o', r, b:[[n,'s',couleur,épaisseur,points] | [n,'u'] | [n,'x']] }, 4 paquets/s au plus, numérotés : l'hôte accuse
 *    réception (snapshot.ack), le téléphone renvoie ce qui s'est perdu, les doublons sont ignorés. Trait ≤ 1 200 signes, dessin ≤ 5 000 signes.
 *  - Hôte → téléphones : un dessin part en morceaux de 1 700 signes au plus, un seul par snapshot, qui tournent (5/s puis 1/s) :
 *    pas d'accusé nécessaire, un téléphone qui revient ou un grand écran recolle tout seul les morceaux.
 *  - Limite réelle d'un message PeerJS en JSON : 16 300 octets. Ici : snapshot < 4 Ko à 8 joueurs, paquet d'encre < 2,6 Ko.
 */
(function (global) {
  'use strict';
  var A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', I64 = {};
  for (var z = 0; z < 64; z++) I64[A64[z]] = z;
  var G = 400, MAX_STROKE = 1200, MAX_INK = 5000, MAX_ITEMS = 400, CHUNK = 1700;
  var COLORS = ['#1E1A3A', '#E4343F', '#FF8A1F', '#FFD028', '#7FD14A', '#1F8A4C', '#A8E6F5', '#49B6F2', '#2F56D8', '#8F4FD6', '#FF5FA8', '#FFB9A3', '#8A5530', '#9A9AA8', '#FFFDF4'];
  var ERASER = 14, WIDTHS = [3, 7, 15, 34];
  var T = { choix: 10, fin: 1.2, montre: 5.2, vide: 3.4, bilan: 5.5, galerie: 12, palmes: 6.5 };
  var DRAW_T = { court: 40, normal: 60, long: 90 };
  // défis de dessin : à partir de la 2e manche
  var DEFIS = {
    mono: { n: 'Une seule couleur', d: 'Tout le monde a le même crayon.', e: '🖍️' },
    gros: { n: 'Gros doigts', d: 'Uniquement le pinceau énorme.', e: '🧤' },
    encre: { n: 'Encre fantôme', d: 'Tes traits s’effacent sous tes yeux… mais ils comptent !', e: '👻' },
    miroir: { n: 'Miroir, miroir', d: 'Ton crayon dessine de l’autre côté.', e: '🪞' },
    sprint: { n: 'Sprint', d: 'Vingt-cinq secondes, pas une de plus !', e: '⏱️' },
    traits: { n: 'Trois traits', d: 'Trois traits en tout, sans gomme.', e: '✌️' }
  };
  var EMOS = ['😂', '🤯', '👏', '🥔', '❤️', '🤔'];

  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function data() { return global.DessinData; }

  /* ---------------- encre : codage, simplification ---------------- */
  function enc(pts) {
    var s = '', px, py;
    for (var i = 0; i < pts.length; i++) {
      var x = Math.max(0, Math.min(G - 1, Math.round(pts[i][0]))), y = Math.max(0, Math.min(G - 1, Math.round(pts[i][1])));
      if (!i) { s = A64[x >> 6] + A64[x & 63] + A64[y >> 6] + A64[y & 63]; px = x; py = y; continue; }
      var dx = x - px, dy = y - py; if (!dx && !dy) continue;
      var k = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 31), ox = px, oy = py;
      for (var j = 1; j <= k; j++) { var nx = Math.round(ox + dx * j / k), ny = Math.round(oy + dy * j / k); s += A64[nx - px + 31] + A64[ny - py + 31]; px = nx; py = ny; }
    }
    return s;
  }
  function dec(s) { // → [[x, y], …] ou null si invalide
    if (typeof s !== 'string' || s.length < 4 || s.length % 2) return null;
    for (var c = 0; c < s.length; c++) if (I64[s[c]] === undefined) return null;
    var x = I64[s[0]] * 64 + I64[s[1]], y = I64[s[2]] * 64 + I64[s[3]], o = [[x, y]];
    if (x >= G || y >= G) return null;
    for (var i = 4; i < s.length; i += 2) { x += I64[s[i]] - 31; y += I64[s[i + 1]] - 31; if (x < 0 || y < 0 || x >= G || y >= G) return null; o.push([x, y]); }
    return o;
  }
  function simplify(p, tol) { // Douglas-Peucker, sans récursion
    if (p.length < 3) return p.slice();
    var keep = new Array(p.length), st = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = true;
    while (st.length) {
      var q = st.pop(), a = p[q[0]], b = p[q[1]], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy), m = 0, at = -1;
      for (var i = q[0] + 1; i < q[1]; i++) {
        var d = L < 0.01 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs(dy * p[i][0] - dx * p[i][1] + b[0] * a[1] - b[1] * a[0]) / L;
        if (d > m) { m = d; at = i; }
      }
      if (m > tol) { keep[at] = true; st.push([q[0], at], [at, q[1]]); }
    }
    return p.filter(function (_, i) { return keep[i]; });
  }
  // un trait trop long est coupé en plusieurs morceaux qui se suivent
  function split(pts) {
    var out = [], cur = pts, s;
    while (cur.length) {
      s = enc(cur);
      if (s.length <= MAX_STROKE) { out.push(s); break; }
      var n = Math.max(2, Math.floor(cur.length * MAX_STROKE / s.length * 0.9));
      while (n > 2 && enc(cur.slice(0, n)).length > MAX_STROKE) n = Math.floor(n * 0.8);
      out.push(enc(cur.slice(0, n))); cur = cur.slice(n - 1);
    }
    return out;
  }
  // traits visibles : ce qui suit le dernier « tout effacer »
  function visible(items) { var a = 0; for (var i = 0; i < items.length; i++) if (items[i] === 'x') a = i + 1; return items.slice(a); }
  function pack(items) { return visible(items).map(function (o) { return A64[o.c] + A64[o.w] + o.s; }).join('.'); }
  function unpack(str) {
    return String(str || '').split('.').filter(Boolean).map(function (s) { return { c: I64[s[0]] || 0, w: I64[s[1]] || 0, p: dec(s.slice(2)) || [], s: s.slice(2) }; }).filter(function (o) { return o.p.length; });
  }
  // croquis de robot → [{c, w, s}] avec un léger tremblé
  function sketch(word) {
    var raw = data().SKETCH[word], known = !!raw, j = function () { return (Math.random() - 0.5) * 7; };
    if (!raw) { // pas de croquis : un bonhomme qui fait de grands gestes, et une surprise
      var side = Math.random() < 0.5 ? 1 : -1, X = 200 - side * 70;
      raw = [['o', 0, 1, X, 130, 34, 34], [0, 2, X, 165, X, 260], [0, 1, X, 190, X + side * 75, 150], [0, 1, X, 190, X - side * 50, 230], [0, 1, X, 260, X - 35, 350], [0, 1, X, 260, X + 35, 350],
        ['o', 1 + rnd(12), 1, X + side * 125, 130, 38, 32], ['z', 1 + rnd(12), 1, X + side * 125 - 25, 220, X + side * 125 + 25, 300, 6], [0, 1, X - 14, 142, X, 150, X + 14, 142]];
    }
    return { known: known, strokes: raw.map(function (q) {
      var p = [], i, c, w;
      if (q[0] === 'o') { c = q[1]; w = q[2]; var a0 = Math.random() * 6; for (i = 0; i <= 18; i++) p.push([q[3] + Math.cos(a0 + i / 17.4 * 6.283) * q[5] + j() * 0.6, q[4] + Math.sin(a0 + i / 17.4 * 6.283) * q[6] + j() * 0.6]); }
      else if (q[0] === 'z') { c = q[1]; w = q[2]; for (i = 0; i <= q[7]; i++) p.push([i % 2 ? q[5] : q[3], q[4] + (q[6] - q[4]) * i / q[7]]); }
      else { c = q[0]; w = q[1]; for (i = 2; i < q.length; i += 2) p.push([q[i] + j(), q[i + 1] + j()]); }
      return { c: c, w: w, s: enc(p) };
    }) };
  }

  /* ---------------- réponses tapées : tolérance aux fautes ---------------- */
  var STOP = { un: 1, une: 1, le: 1, la: 1, les: 1, l: 1, des: 1, du: 1, de: 1, d: 1, au: 1, aux: 1, a: 1, en: 1, et: 1, qui: 1, son: 1, sa: 1, ses: 1, dans: 1, sur: 1, avec: 1, avoir: 1, etre: 1, faire: 1, fait: 1, s: 1, se: 1 };
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function bare(t) { var a = norm(t).split(' ').filter(function (w) { return !STOP[w]; }); return a.length ? a : norm(t).split(' '); }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 5) return 9;
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
    return p[b.length];
  }
  function tol(n) { return n <= 3 ? 0 : n <= 6 ? 1 : 2; }
  var KNOWN = null;
  function known(k) { if (!KNOWN) { KNOWN = {}; data().WORDS.forEach(function (w) { KNOWN[bare(w.t).join('')] = w.i; }); data().WORDS.forEach(function (w) { (data().ALIAS[w.t] || []).forEach(function (a) { var x = bare(a).join(''); if (KNOWN[x] === undefined) KNOWN[x] = w.i; }); }); } return KNOWN[k]; }
  // → 2 trouvé, 1 « tu brûles », 0 non
  function match(w, guess) {
    var g = bare(guess), gs = g.join(''), best = 0; if (!gs) return 0;
    var other = known(gs);
    [w.t].concat(data().ALIAS[w.t] || []).forEach(function (t) {
      var a = bare(t), as = a.join('');
      if (as === gs) { best = 2; return; }
      var d = lev(as.replace(/s$/, ''), gs.replace(/s$/, ''));
      if (other === undefined || other === w.i) {
        if (d <= tol(as.length)) { best = 2; return; }
        if (w.c === 'metiers' && as.slice(0, 5) === gs.slice(0, 5) && d <= 3) { best = 2; return; }
      }
      if (a.length > 1) {
        var hit = a.filter(function (x) { return g.some(function (y) { return lev(x, y) <= tol(x.length); }); }).length;
        if (a.length > 2 && hit / a.length >= 0.6 && (other === undefined || other === w.i)) { best = 2; return; }
        if (hit) best = Math.max(best, 1);
      }
      if (d <= tol(as.length) + 1 && as.length > 3) best = Math.max(best, 1);
    });
    return best;
  }

  /* ---------------- partie ---------------- */
  function roundsFor(n) { return n <= 4 ? 3 : 2; }
  function hostInit(players, opts) {
    opts = opts || {};
    var W = data().WORDS, n = players.length;
    var st = {
      pids: players.map(function (p) { return p.pid; }), bots: {}, gone: {}, sc: {}, clk: 0, ph: '', t: 0, dur: 0, r: 0,
      R: +opts.manches || roundsFor(n), draw: DRAW_T[opts.temps] || DRAW_T.normal, key: opts.reponse === 'clavier', defis: opts.defis !== 'non',
      pool: W.filter(function (w) { return !data().CATS[opts.categorie] || w.c === opts.categorie; }), used: {}, shown: {},
      P: {}, defi: null, bag: shuffle(Object.keys(DEFIS)), order: [], cur: null, arch: [], rx: [], rn: 0, stat: {}, rep: false
    };
    players.forEach(function (p) { st.sc[p.pid] = 0; if (p.bot) st.bots[p.pid] = 1; st.stat[p.pid] = { ok: 0, asked: 0, best: 0, fast: 99, found: 0 }; });
    startRound(st);
    return st;
  }
  function active(st) { return st.pids.filter(function (p) { return !st.gone[p]; }); }
  function go(st, ph, dur) { st.ph = ph; st.t = 0; st.dur = dur; }
  function pick(st, pool, ok) { var a = pool.filter(ok); return a.length ? a[rnd(a.length)] : null; }
  function startRound(st) {
    st.r++; st.P = {}; st.cur = null; st.order = [];
    st.defi = st.r > 1 && st.defis ? st.bag[(st.r - 2) % st.bag.length] : null;
    if (st.defi === 'mono') st.mono = [0, 1, 8, 9, 5, 12][rnd(6)];
    active(st).forEach(function (pid) {
      var ch = [];
      [1, 2, 3].forEach(function (l) {
        var free = function (w) { return !st.used[w.i] && ch.indexOf(w) < 0; }, fresh = function (w) { return free(w) && !st.shown[w.i]; }, SK = data().SKETCH;
        var w = (st.bots[pid] && pick(st, st.pool, function (x) { return fresh(x) && x.l === l && SK[x.t]; })) ||
          pick(st, st.pool, function (x) { return fresh(x) && x.l === l; }) || pick(st, st.pool, fresh) ||
          pick(st, st.pool, function (x) { return free(x) && !taken(st, x); }) || pick(st, data().WORDS, function (x) { return free(x) && !taken(st, x); });
        st.shown[w.i] = 1; ch.push(w);
      });
      ch.sort(function (a, b) { return a.l - b.l; });
      st.P[pid] = { ch: ch, k: -1, items: [], ack: 0, ink: 0, fini: false, tok: 40, re: null, bn: 0, sk: null };
    });
    go(st, 'choix', T.choix);
  }
  function taken(st, w) { return Object.keys(st.P).some(function (p) { return st.P[p].ch.indexOf(w) >= 0; }); }
  function word(p) { return p.ch[Math.max(0, p.k)]; }
  function startDraw(st) {
    active(st).forEach(function (pid) { var p = st.P[pid]; if (!p) return; if (p.k < 0) p.k = 0; st.used[word(p).i] = 1; });
    go(st, 'dessin', st.defi === 'sprint' ? 25 : st.draw);
  }
  function startShow(st) {
    st.order = shuffle(active(st).filter(function (p) { return st.P[p]; }));
    nextDrawing(st);
  }
  function lures(st, w) {
    var W = data().WORDS, out = [w], ban = function (x) { return out.indexOf(x) >= 0 || (st.used[x.i] && !current(st, x)) || st.seen && st.seen[x.i]; };
    function add(list, n) { list = shuffle(list.filter(function (x) { return !ban(x); })); for (var i = 0; i < n && i < list.length && out.length < 6; i++) out.push(list[i]); }
    add(W.filter(function (x) { return current(st, x) && x.c === w.c; }), 1);
    add(W.filter(function (x) { return x.f === w.f; }), 3);
    add(W.filter(function (x) { return x.c === w.c; }), 6);
    return shuffle(out);
  }
  function current(st, x) { return Object.keys(st.P).some(function (p) { return st.P[p].k >= 0 && word(st.P[p]) === x; }); }
  function nextDrawing(st) {
    var a = null;
    while (st.order.length) { a = st.order.shift(); if (!st.gone[a]) break; a = null; }
    if (!a) return endRound(st);
    var p = st.P[a], ink = pack(p.items), w = word(p), pts = 0;
    unpack(ink).forEach(function (o) { pts += o.p.length; });
    st.seen = st.seen || {};
    var c = st.cur = { a: a, id: 'd' + st.r + a, ink: ink, w: w, R: Math.round(Math.max(3.5, Math.min(9, 3 + pts / 60)) * 10) / 10, F: {}, seen: {}, tries: {}, wrong: {}, near: {}, last: {}, gain: 0, com: rnd(60), empty: !ink };
    if (c.empty) { c.mots = 'v'; st.seen[w.i] = 1; return go(st, 'montre', T.vide); }
    c.opts = lures(st, w);
    go(st, 'devine', c.R + (st.key ? 17 : 10));
  }
  function guessers(st) { return active(st).filter(function (p) { return p !== st.cur.a; }); }
  function over(st, pid) { var c = st.cur; return !!c.F[pid] || (!st.key && (c.tries[pid] || []).length >= 2) || (st.key && (c.tries[pid] || []).length >= 1); }
  function optsOpen(st) { return !st.key || st.dur - st.t <= 9; }
  function guessPts(st, second) {
    var x = Math.max(0, Math.min(1, (st.t - 1.5) / (st.dur - 1.5)));
    if (st.key && optsOpen(st)) return second ? 2 : 4;
    var v = Math.round(10 - 6 * x); return second ? Math.ceil(v / 2) : v;
  }
  function closeDrawing(st) {
    var c = st.cur, g = guessers(st), f = g.filter(function (p) { return c.F[p]; }), w = c.w;
    var share = g.length ? f.length / g.length : 0, sp = f.length ? f.reduce(function (s, p) { return s + Math.min(1, c.F[p].x / 10); }, 0) / f.length : 0;
    c.gain = Math.round(share * (6 + 3 * (w.l - 1) + 4 * sp));
    st.sc[c.a] += c.gain; st.seen[w.i] = 1;
    var s = st.stat[c.a]; s.asked += g.length; s.ok += f.length;
    c.mots = !f.length ? 'p' : f.length === g.length ? 't' : 'q';
    st.arch.push({ id: c.id, a: c.a, ink: c.ink, w: w.t, gain: c.gain, v: 0 });
    go(st, 'montre', T.montre);
  }
  function endRound(st) { st.cur = null; if (st.r >= st.R || active(st).length < 2) return startGallery(st); go(st, 'bilan', T.bilan); }
  function startGallery(st) {
    var act = active(st), per = Math.max(1, Math.floor(8 / Math.max(1, act.length))), out = [];
    act.forEach(function (pid) { out = out.concat(st.arch.filter(function (d) { return d.a === pid; }).sort(function (a, b) { return b.gain - a.gain; }).slice(0, per)); });
    st.gal = shuffle(out); st.q = 0; st.qs = shuffle(data().VOTES.map(function (_, i) { return i; })).slice(0, 2); st.win = []; st.rub = shuffle(data().RUBANS.map(function (_, i) { return i; })).slice(0, 2);
    st.votes = {};
    var artists = {}; st.gal.forEach(function (d) { artists[d.a] = 1; });
    if (act.length < 2 || Object.keys(artists).length < 2) { st.qs = []; return go(st, 'palmes', 3); }
    go(st, 'galerie', T.galerie);
  }
  function closeVote(st) {
    var cnt = {}; Object.keys(st.votes).forEach(function (p) { cnt[st.votes[p]] = (cnt[st.votes[p]] || 0) + 1; });
    var top = Math.max.apply(null, Object.keys(cnt).map(function (k) { return cnt[k]; }).concat([0]));
    Object.keys(cnt).forEach(function (k) { st.sc[st.gal[k].a] += 2 * cnt[k]; st.gal[k].v += cnt[k]; });
    st.win.push(top ? Object.keys(cnt).filter(function (k) { return cnt[k] === top; }).slice(0, 2).map(function (k) { return [+k, top]; }) : []);
    st.votes = {}; st.q++;
    if (st.q < st.qs.length) go(st, 'galerie', T.galerie); else go(st, 'palmes', T.palmes);
  }
  function result(st) {
    var act = active(st), ranks = {};
    st.pids.forEach(function (p) { ranks[p] = st.gone[p] ? 99 : act.filter(function (q) { return st.sc[q] > st.sc[p]; }).length; });
    return { ranks: ranks };
  }
  function hostTick(st, dt) {
    if (st.ph === 'end') { if (!st.rep) { st.rep = true; return result(st); } return null; }
    st.t += dt; st.clk += dt;
    var act = active(st);
    Object.keys(st.P).forEach(function (p) { var q = st.P[p]; q.tok = Math.min(40, q.tok + dt * 12); if (q.re && (q.re.t += dt) > 4) q.re = null; });
    if (act.length < 2 && st.ph !== 'palmes') { st.cur = null; startGallery(st); return null; }
    switch (st.ph) {
      case 'choix': if (st.t >= st.dur || (st.t > 0.8 && act.every(function (p) { return st.P[p].k >= 0; }))) startDraw(st); break;
      case 'dessin':
        if (st.t < st.dur - 1.2 && st.t > 3 && act.every(function (p) { return st.P[p].fini; })) st.dur = st.t + 1.2;
        if (st.t >= st.dur) go(st, 'fin', T.fin);
        break;
      case 'fin': if (st.t >= st.dur) startShow(st); break;
      case 'devine': {
        var gs = guessers(st);
        if (st.t >= st.dur || st.gone[st.cur.a]) closeDrawing(st);
        else if (st.t > 1 && gs.every(function (p) { return over(st, p); }) && st.dur - st.t > 0.7) st.dur = st.t + 0.7;
        break;
      }
      case 'montre': if (st.t >= st.dur) nextDrawing(st); break;
      case 'bilan': if (st.t >= st.dur) startRound(st); break;
      case 'galerie':
        if (st.t < st.dur - 0.8 && act.every(function (p) { return st.votes[p] !== undefined; })) st.dur = st.t + 0.8;
        if (st.t >= st.dur) closeVote(st);
        break;
      case 'palmes': if (st.t >= st.dur) go(st, 'end', 0); break;
    }
    return null;
  }

  function applyOp(st, p, op) { // → vrai si le trait est gardé ; l'opération est acquittée dans tous les cas
    if (op[1] === 'u') { if (p.items.length) p.items.pop(); recount(p); return true; }
    if (op[1] === 'x') { if (visible(p.items).length) p.items.push('x'); recount(p); return true; }
    if (op[1] !== 's') return false;
    var c = op[2], w = op[3], s = op[4];
    if (!(c >= 0 && c < COLORS.length && c % 1 === 0) || !(w >= 0 && w < WIDTHS.length && w % 1 === 0) || typeof s !== 'string' || s.length > MAX_STROKE || !dec(s)) return false;
    if (p.ink + s.length + 3 > MAX_INK || p.items.length >= MAX_ITEMS) return false;
    if (st.defi === 'mono' && c !== st.mono && c !== ERASER) return false;
    if (st.defi === 'gros' && w !== 3) return false;
    if (st.defi === 'traits' && (c === ERASER || visible(p.items).length >= 3)) return false;
    p.items.push({ c: c, w: w, s: s }); recount(p); return true;
  }
  function recount(p) { p.ink = pack(p.items).length; }
  function react(st, pid, e) {
    if (!(e >= 0 && e < EMOS.length && e % 1 === 0)) return;
    var l = st.stat[pid].rx || 0; if (st.clk - l < 0.35 && l) return; st.stat[pid].rx = st.clk;
    st.rx.push([++st.rn, pid, e]); if (st.rx.length > 6) st.rx.shift();
  }
  function found(st, pid, pts) {
    var c = st.cur, s = st.stat[pid]; if (c.F[pid]) return;
    c.F[pid] = { x: pts, o: Object.keys(c.F).length + 1 }; st.sc[pid] += pts; s.found++; if (st.t < s.fast) s.fast = Math.round(st.t * 10) / 10;
  }
  function hostInput(st, pid, m) {
    if (!m || typeof m !== 'object' || st.gone[pid] || st.pids.indexOf(pid) < 0) return;
    var p = st.P[pid], c = st.cur;
    if (m.t === 'rx') { if (['devine', 'montre', 'bilan', 'galerie', 'palmes'].indexOf(st.ph) >= 0 && (st.ph !== 'devine' || pid === c.a || over(st, pid))) react(st, pid, m.e); return; }
    if (m.t === 'v') {
      if (st.ph !== 'galerie' || m.q !== st.q || !(m.i >= 0 && m.i < st.gal.length && m.i % 1 === 0) || st.gal[m.i].a === pid) return;
      st.votes[pid] = m.i; return;
    }
    if (m.r !== st.r || !p) return;
    if (m.t === 'pick') { if (st.ph === 'choix' && p.k < 0 && (m.k === 0 || m.k === 1 || m.k === 2)) p.k = m.k; return; }
    if (m.t === 'o') {
      if ((st.ph !== 'dessin' && st.ph !== 'fin') || !Array.isArray(m.b)) return;
      for (var i = 0; i < m.b.length && i < 16; i++) {
        var op = m.b[i]; if (!Array.isArray(op) || op[0] !== p.ack + 1) { if (Array.isArray(op) && op[0] <= p.ack) continue; return; }
        if (p.tok < 1) return; // trop vite : le téléphone renverra
        p.tok--; p.ack++; applyOp(st, p, op);
      }
      return;
    }
    if (m.t === 'fini') { if (st.ph === 'dessin') p.fini = m.on !== false; return; }
    if (m.t === 're') { if ((st.ph === 'dessin' || st.ph === 'fin') && !p.re) p.re = { t: 0, a: p.ack, d: pack(p.items) }; return; }
    if (st.ph !== 'devine' || m.id !== c.id || pid === c.a || over(st, pid)) return;
    if (m.t === 'g') {
      if (!optsOpen(st) || !(m.i >= 0 && m.i < c.opts.length && m.i % 1 === 0)) return;
      var tr = c.tries[pid] || (c.tries[pid] = []); if (tr.indexOf(m.i) >= 0) return;
      if (c.opts[m.i] === c.w) { found(st, pid, guessPts(st, tr.length > 0)); return; }
      if (tr.length && st.t - (c.last[pid] || 0) < 0.8) return; // pas deux coups au hasard dans la même seconde
      tr.push(m.i); c.last[pid] = st.t; c.wrong[c.opts[m.i].t] = (c.wrong[c.opts[m.i].t] || 0) + 1;
    } else if (m.t === 'say' && st.key && typeof m.x === 'string') {
      if (st.t - (c.last[pid] || -1) < 0.5) return; c.last[pid] = st.t;
      var x = m.x.replace(/\s+/g, ' ').trim().slice(0, 40); if (!x) return;
      var k = match(c.w, x);
      if (k === 2) { found(st, pid, guessPts(st, false) + 2); return; }
      c.near[pid] = [((c.near[pid] || [0])[0]) + 1, k, x];
      var t = x.toLowerCase(); c.wrong[t] = (c.wrong[t] || 0) + 1;
    }
  }
  function hostLeave(st, pid) {
    st.gone[pid] = 1; if (st.votes) delete st.votes[pid];
    if (st.gal) st.gal.forEach(function (d) { if (d.a === pid) d.left = 1; });
  }

  /* ---------------- ce que voit chaque téléphone ---------------- */
  function chunk(st, str, age) {
    var n = Math.max(1, Math.ceil(str.length / CHUNK)), hz = age * 5 < n * 3 ? 5 : 1, k = Math.floor(age * hz) % n;
    return { n: n, k: k, d: str.substr(k * CHUNK, CHUNK) };
  }
  function pub(w) { return [w.t, w.l, w.c]; }
  function snapshot(st, pid) {
    var c = st.cur, p = st.P[pid], act = active(st), i;
    var s = { ph: st.ph, r: st.r, R: st.R, left: Math.max(0, Math.ceil(st.dur - st.t - 0.001)), dur: Math.round(st.dur * 10) / 10, sc: st.sc };
    if (st.rx.length) s.rx = st.rx;
    if (st.defi) { s.defi = st.defi; if (st.defi === 'mono') s.mono = st.mono; }
    var b = null;
    if (st.ph === 'choix' && p) {
      s.ch = p.ch.map(pub); s.k = p.k; s.ok = act.filter(function (q) { return st.P[q] && st.P[q].k >= 0; });
      b = { sk: p.ch.map(function (w) { return data().SKETCH[w.t] ? 1 : 0; }) };
    } else if ((st.ph === 'dessin' || st.ph === 'fin') && p) {
      s.w = pub(word(p)); s.ack = p.ack; s.fini = p.fini ? 1 : 0; s.ok = act.filter(function (q) { return st.P[q] && st.P[q].fini; });
      if (p.re) { var h = chunk(st, p.re.d, p.re.t); s.re = { a: p.re.a, n: h.n, k: h.k, d: h.d }; }
      b = { p: p, t: st.t, st: st };
    } else if (st.ph === 'devine') {
      s.a = c.a; s.id = c.id; s.T = c.R; s.cat = c.w.c; s.key = st.key ? 1 : 0; s.ink = chunk(st, c.ink, st.t); s.nq = guessers(st).length;
      s.F = Object.keys(c.F).sort(function (x, y) { return c.F[x].o - c.F[y].o; }).map(function (q) { return [q, c.F[q].x]; });
      if (pid === c.a) s.w = pub(c.w);
      else {
        if (optsOpen(st)) s.opts = c.opts.map(function (w) { return w.t; });
        s.tr = c.tries[pid] || []; s.out = over(st, pid) ? 1 : 0; if (c.near[pid]) s.near = c.near[pid];
        if (c.F[pid]) s.w = pub(c.w);
        b = { ans: c.opts.indexOf(c.w), t: st.t, w: c.w.t, q: Math.min(1, 0.35 + c.ink.length / 500), opts: optsOpen(st) };
      }
    } else if (st.ph === 'montre') {
      s.a = c.a; s.id = c.id; s.T = c.R; s.w = pub(c.w); s.ink = chunk(st, c.ink, st.t); s.gain = c.gain; s.vide = c.empty ? 1 : 0;
      var M = data().MOTS[c.mots]; s.com = M[c.com % M.length]; s.nq = guessers(st).length;
      s.F = Object.keys(c.F).sort(function (x, y) { return c.F[x].o - c.F[y].o; }).map(function (q) { return [q, c.F[q].x]; });
      s.bad = Object.keys(c.wrong).sort(function (x, y) { return c.wrong[y] - c.wrong[x]; }).slice(0, 3).map(function (k) { return [k, c.wrong[k]]; });
    } else if (st.ph === 'bilan') {
      s.next = st.defis ? st.bag[(st.r - 1) % st.bag.length] : null;
    } else if (st.ph === 'galerie' || st.ph === 'palmes' || st.ph === 'end') {
      s.gal = st.gal.map(function (d) { return [d.id, d.a, d.w]; }); s.q = st.q; s.nv = Object.keys(st.votes).length; s.nq = act.length;
      // les dessins passent un par un, 8 fois par seconde au début : ceux déjà vus sont gardés par le téléphone
      if (st.gal.length) {
        var all = []; st.gal.forEach(function (d, g) { var n = Math.max(1, Math.ceil(d.ink.length / CHUNK)); for (i = 0; i < n; i++) all.push([g, n, i]); });
        var hz = st.q === 0 && st.ph === 'galerie' ? 8 : 1, a = all[Math.floor(st.clk * hz) % all.length], d = st.gal[a[0]];
        s.ink = { id: d.id, n: a[1], k: a[2], d: d.ink.substr(a[2] * CHUNK, CHUNK) };
      }
      if (st.ph === 'galerie') { s.qt = data().VOTES[st.qs[st.q]]; s.v = st.votes[pid] === undefined ? -1 : st.votes[pid]; b = { gal: 1 }; }
      else {
        s.win = st.win.map(function (w, k) { return [data().RUBANS[st.rub[k]], data().VOTES[st.qs[k]], w]; });
        s.stat = honours(st);
      }
    }
    // réservé au robot de l'hôte : non énumérable, donc jamais écrit dans un message réseau
    if (b) Object.defineProperty(s, '_b', { value: b, enumerable: false });
    return s;
  }
  function honours(st) {
    var act = active(st), out = [], S = st.stat, top = function (f) { var b = null, v = 0; act.forEach(function (p) { var x = f(S[p]); if (x > v) { v = x; b = p; } }); return b; };
    var a = top(function (s) { return s.asked ? s.ok / s.asked + 0.001 : 0; }), f = top(function (s) { return s.fast < 90 ? 60 - s.fast : 0; }), m = top(function (s) { return s.asked && s.ok < s.asked ? 1.001 - s.ok / s.asked : 0; });
    if (a) out.push(['Crayon d’or', a, S[a].ok + ' fois compris']);
    if (f) out.push(['Œil de lynx', f, 'trouvé en ' + String(S[f].fast).replace('.', ',') + ' s']);
    if (m && m !== a) out.push(['Génie incompris', m, 'l’art, ça se mérite']);
    return out;
  }

  /* ---------------- robots ---------------- */
  var LV = { facile: { ok: 0.45, wait: 9, draw: 1.9 }, normal: { ok: 0.68, wait: 6, draw: 1.3 }, fort: { ok: 0.9, wait: 3.2, draw: 0.9 } };
  function bot(s, pid, level) {
    var L = LV[level] || LV.normal, b = s._b, R = Math.random, i;
    if (!b) return null;
    if (s.ph === 'choix') {
      if (s.k >= 0 || R() > 0.05) return null;
      var want = b.sk.map(function (x, k) { return x ? k : -1; }).filter(function (k) { return k >= 0; });
      return { t: 'pick', r: s.r, k: want.length ? want[level === 'fort' ? want.length - 1 : 0] : 0 };
    }
    if (s.ph === 'dessin') {
      var p = b.p; if (s.fini) return null;
      if (!p.sk) p.sk = sketch(s.w[0]);
      var list = p.sk.strokes, n = level === 'facile' ? Math.ceil(list.length * 0.6) : list.length, max = s.defi === 'traits' ? 3 : 99;
      if (p.bn >= Math.min(n, max)) return R() < 0.03 ? { t: 'fini', r: s.r } : null;
      if (R() > 0.05 / L.draw * (s.defi === 'sprint' ? 2 : 1)) return null;
      var o = list[p.bn++], c = s.defi === 'mono' ? s.mono : o.c, w = s.defi === 'gros' ? 3 : o.w;
      return { t: 'o', r: s.r, b: [[s.ack + 1, 's', c, w, o.s]] };
    }
    if (s.ph === 'devine') {
      if (s.out || pid === s.a) return R() < 0.006 ? { t: 'rx', e: Math.floor(R() * EMOS.length) } : null;
      if (b.t < 1.6 || R() > 0.05 / L.wait) return null;
      var good = R() < L.ok * b.q + (s.tr.length ? 0.1 : 0);
      if (!b.opts) return { t: 'say', r: s.r, id: s.id, x: good && R() < 0.6 ? b.w : ['un truc', 'une patate', 'un bidule', 'un chat', 'aucune idée', 'une maison'][Math.floor(R() * 6)] };
      var free = s.opts.map(function (_, k) { return k; }).filter(function (k) { return s.tr.indexOf(k) < 0 && k !== b.ans; });
      i = good ? b.ans : free[Math.floor(R() * free.length)];
      return { t: 'g', r: s.r, id: s.id, i: i };
    }
    if (s.ph === 'montre') return R() < 0.012 ? { t: 'rx', e: Math.floor(R() * EMOS.length) } : null;
    if (s.ph === 'galerie' && s.v < 0 && R() < 0.02) {
      var o2 = s.gal.map(function (_, k) { return k; }).filter(function (k) { return s.gal[k][1] !== pid; });
      return o2.length ? { t: 'v', q: s.q, i: o2[Math.floor(R() * o2.length)] } : null;
    }
    return null;
  }

  global.DessinCore = {
    G: G, COLORS: COLORS, ERASER: ERASER, WIDTHS: WIDTHS, DEFIS: DEFIS, EMOS: EMOS, MAX_STROKE: MAX_STROKE, MAX_INK: MAX_INK, CHUNK: CHUNK, T: T,
    enc: enc, dec: dec, simplify: simplify, split: split, pack: pack, unpack: unpack, visible: visible, sketch: sketch, match: match, norm: norm, lures: lures,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, snapshot: snapshot, bot: bot
  };
})(typeof window !== 'undefined' ? window : globalThis);
