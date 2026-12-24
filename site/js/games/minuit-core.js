/* Opération Minuit — règles pures (aucun DOM) : générateurs d'énigmes, répartition des informations, robots.
 *
 * Une énigme = P[genre].gen(r, d, need) → { pub, F, C, cv, sol, s }
 *   pub : visible de tous · s : état du mécanisme, visible de tous
 *   F   : fragments d'information [{ id, tx, for:[commandes] | null (sert à toutes), … }] ; chacun est nécessaire
 *   C   : commandes (molette, câble, flèche…) · cv[c] : ce que seul le porteur de la commande c voit
 *   act(z, m, has) → 'ok' | 'bad' (erreur) | 'bump' (petite erreur) | null (ignoré) ; done(z)
 *   solve(z, F) → toutes les solutions compatibles avec ces fragments ('?' = ambigu) : sert aux tests et aux robots
 *   bot(z, cs) → prochain geste vers la solution avec les commandes cs
 *
 * Répartition (deal) : chacun reçoit au moins un fragment ou une commande, et personne n'a une commande
 * avec tous les fragments qui la concernent. Joueur absent : ses morceaux passent aux présents (holds).
 *
 * Canal des robots : snapshot(...)._radio (propriété NON énumérable, donc jamais sérialisée ni envoyée à un téléphone)
 * simule la parole : tous les fragments de la salle. Les fragments tenus par un robot sont en plus « dits à voix haute »
 * (snapshot.radio, public) pour qu'un humain puisse jouer avec des robots.
 */
(function (global) {
  'use strict';
  var D = global.MinuitData, N = Math.floor;
  function rngOf(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function ri(r, a, b) { return a + N(r() * (b - a + 1)); }
  function pick(r, a) { return a[N(r() * a.length)]; }
  function shuffle(r, a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = N(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function seq(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function int(x, a, b) { return typeof x === 'number' && isFinite(x) && N(x) === x && x >= a && x <= b; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function eq(a, b) { return a.length === b.length && a.every(function (x, i) { return x === b[i]; }); }
  function ord(i) { return i === 0 ? '1er' : (i + 1) + 'e'; }
  var COL = D.COULEURS, DX = { h: [0, -1], b: [0, 1], g: [-1, 0], d: [1, 0] }, OPP = [2, 3, 0, 1];
  // retire les indices superflus : chaque fragment restant est indispensable
  function minimal(F, count, keep) { var l = F.slice(); for (var i = l.length - 1; i >= 0 && l.length > (keep || 0); i--) { var t = l.slice(0, i).concat(l.slice(i + 1)); if (count(t) === 1) l = t; } return l; }
  function perms(n) { var out = []; (function go(a, left) { if (!left.length) out.push(a); left.forEach(function (x, i) { go(a.concat(x), left.slice(0, i).concat(left.slice(i + 1))); }); })([], seq(n)); return out; }
  var PERM = {}; function permsOf(n) { return PERM[n] || (PERM[n] = perms(n)); }

  /* signes abstraits : forme × cœur × marque (4 × 4 × 3 = 48), faciles à confondre */
  function glyphs(r, n, near) {
    var a = near !== undefined ? [near] : [ri(r, 0, 47)], g = 0;
    while (a.length < n && g++ < 500) { var b = a[ri(r, 0, a.length - 1)], x = [b % 4, N(b / 4) % 4, N(b / 16)], k = ri(r, 0, 2); x[k] = (x[k] + ri(r, 1, k === 2 ? 2 : 3)) % (k === 2 ? 3 : 4); var v = x[0] + x[1] * 4 + x[2] * 16; if (a.indexOf(v) < 0) a.push(v); }
    return shuffle(r, a);
  }

  var P = {};
  /* ---- 1. digicode : deux indices par chiffre, il faut les deux ---- */
  var CT = { pair: [function (v) { return v % 2 === 0; }, 'est pair'], impair: [function (v) { return v % 2 === 1; }, 'est impair'], haut: [function (v) { return v >= 5; }, 'vaut 5 ou plus'], bas: [function (v) { return v < 5; }, 'vaut moins de 5'] };
  P.code = {
    gen: function (r, d, need) {
      var L = Math.max(3 + Math.min(2, d), need > 6 ? 4 : 3), sol = [], F = [];
      for (var i = 0; i < L; i++) {
        var v = ri(r, 0, 9), byPar = r() < 0.5, o; do { o = ri(r, 0, 9); } while (o === v || (byPar ? o % 2 === v % 2 : (o >= 5) === (v >= 5)));
        var t = byPar ? (v % 2 ? 'impair' : 'pair') : v >= 5 ? 'haut' : 'bas', two = [v, o].sort();
        sol.push(v); F.push({ i: i, ou: two, tx: 'Le ' + ord(i) + ' chiffre est ' + two[0] + ' ou ' + two[1] + '.', for: [i] }, { i: i, ct: t, tx: 'Le ' + ord(i) + ' chiffre ' + CT[t][1] + '.', for: [i] });
      }
      return { pub: { L: L }, F: F, C: seq(L), cv: {}, sol: sol, s: { v: seq(L).map(function () { return ri(r, 0, 9); }) } };
    },
    act: function (z, m, has) { if (m.go) { if (eq(z.s.v, z.sol)) { z.s.ok = 1; return 'ok'; } return 'bad'; } if (!int(m.c, 0, z.pub.L - 1) || !has(m.c) || !int(m.v, 0, 9)) return null; z.s.v[m.c] = m.v; return 'ok'; },
    solve: function (z, F) { var out = [[]]; for (var i = 0; i < z.pub.L; i++) { var c = seq(10).filter(function (v) { return F.every(function (f) { return f.i !== i || (f.ou ? f.ou.indexOf(v) >= 0 : CT[f.ct][0](v)); }); }), n = []; out.slice(0, 40).forEach(function (o) { c.forEach(function (v) { n.push(o.concat(v)); }); }); out = n; } return out; },
    bot: function (z, cs, S) { for (var i = 0; i < cs.length; i++) if (z.s.v[cs[i]] !== S[cs[i]]) return { c: cs[i], v: S[cs[i]] }; return eq(z.s.v, S) ? { go: 1 } : null; }
  };
  /* suite à reproduire : runes et mélodie */
  function seqAct(z, m, has) { if (!int(m.c, 0, z.C.length - 1) || !has(m.c)) return null; if (m.c === z.key[z.s.n]) { z.s.n++; if (z.s.n >= z.key.length) z.s.ok = 1; z.s.last = [m.c, 1, (z.s.last ? z.s.last[2] : 0) + 1]; return 'ok'; } z.s.last = [m.c, 0, (z.s.last ? z.s.last[2] : 0) + 1]; z.s.n = 0; return 'bad'; }
  function seqBot(z, cs, S) { return cs.indexOf(z.key[z.s.n]) >= 0 ? { c: z.key[z.s.n] } : null; }
  P.symboles = {
    gen: function (r, d, need) {
      var L = clamp(Math.max(3 + d, need), 3, 6), T = L <= 4 ? 9 : 12, g = glyphs(r, T), ids = shuffle(r, seq(T)).slice(0, L), cv = {};
      seq(T).forEach(function (i) { cv[i] = { g: g[i] }; });
      return { pub: { L: L, T: T }, F: ids.map(function (t, i) { return { i: i, g: g[t], tx: 'Rune numéro ' + (i + 1), for: [t] }; }), C: seq(T), cv: cv, sol: ids.slice(), key: ids, s: { n: 0 } };
    },
    act: seqAct, bot: seqBot,
    solve: function (z, F) { var o = []; for (var i = 0; i < z.pub.L; i++) { var f = F.filter(function (x) { return x.i === i; })[0]; if (!f) return ['?', '??']; var t = z.C.filter(function (c) { return z.cv[c].g === f.g; }); if (t.length !== 1) return ['?', '??']; o.push(t[0]); } return [o]; }
  };
  var NOTES = ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si'];
  P.musique = {
    gen: function (r, d, need) {
      var L = clamp(Math.max(3 + d, need), 4, 6), K = d >= 2 ? 6 : 5, k = [], v = -1; for (var i = 0; i < L; i++) { do { v = ri(r, 0, K - 1); } while (v === k[i - 1]); k.push(v); }
      return { pub: { L: L, K: K }, F: k.map(function (n, i) { return { i: i, note: n, K: K, tx: 'Note numéro ' + (i + 1), for: [n] }; }), C: seq(K), cv: {}, sol: k.slice(), key: k, s: { n: 0 } };
    },
    act: seqAct, bot: seqBot,
    solve: function (z, F) { var o = []; for (var i = 0; i < z.pub.L; i++) { var f = F.filter(function (x) { return x.i === i; })[0]; if (!f) return ['?', '??']; o.push(f.note); } return [o]; }
  };
  /* ---- câblage : le manuel donne une prise par couleur, corrigée selon le motif ---- */
  var LET = 'ABCDEF';
  P.cables = {
    gen: function (r, d) {
      var W = 4 + Math.min(2, d), cols = shuffle(r, seq(6)).slice(0, W), pat = shuffle(r, [1, 2].concat(seq(W - 2).map(function (i) { return i < 2 ? ri(r, 0, 2) : 0; }))), sol = shuffle(r, seq(W)), F = [], cv = {};
      seq(W).forEach(function (i) { cv[i] = { col: cols[i], pat: pat[i] }; var b = (sol[i] - [0, 1, -1][pat[i]] + W) % W; F.push({ col: cols[i], b: b, tx: 'Câble ' + COL[cols[i]][0] + ' : prise ' + LET[b] + '.', for: [i] }); });
      [1, 2].forEach(function (p) { F.push({ pat: p, tx: p === 1 ? 'Câble rayé : une prise plus loin (après ' + LET[W - 1] + ', on revient à A).' : 'Câble à pois : une prise avant (avant A, on va à ' + LET[W - 1] + ').', for: seq(W).filter(function (i) { return pat[i] === p; }) }); });
      return { pub: { W: W }, F: F, C: seq(W), cv: cv, sol: sol, s: { k: seq(W).map(function () { return -1; }) } };
    },
    act: function (z, m, has) { if (m.go) { if (eq(z.s.k, z.sol)) { z.s.ok = 1; return 'ok'; } return 'bad'; } if (!int(m.c, 0, z.pub.W - 1) || !has(m.c) || !int(m.v, -1, z.pub.W - 1)) return null; var o = z.s.k.indexOf(m.v); if (m.v >= 0 && o >= 0 && o !== m.c) z.s.k[o] = -1; z.s.k[m.c] = m.v; return 'ok'; },
    solve: function (z, F) { var W = z.pub.W, o = []; for (var i = 0; i < W; i++) { var c = z.cv[i], f = F.filter(function (x) { return x.col === c.col; })[0], p = !c.pat || F.some(function (x) { return x.pat === c.pat; }); if (!f || !p) return ['?', '??']; o.push((f.b + [0, 1, -1][c.pat] + W) % W); } return [o]; },
    bot: function (z, cs, S) { for (var i = 0; i < cs.length; i++) if (z.s.k[cs[i]] !== S[cs[i]]) return { c: cs[i], v: S[cs[i]] }; return eq(z.s.k, S) ? { go: 1 } : null; }
  };
  /* ---- labyrinthe parfait (un seul chemin), plan découpé en zones ---- */
  function open(w, S, x, y, d) { // w[i] bit1 = mur à droite, bit2 = mur en bas
    var v = DX[d], nx = x + v[0], ny = y + v[1]; if (nx < 0 || ny < 0 || nx >= S || ny >= S) return false;
    return d === 'd' ? !(w[y * S + x] & 1) : d === 'b' ? !(w[y * S + x] & 2) : d === 'g' ? !(w[y * S + nx] & 1) : !(w[ny * S + x] & 2);
  }
  function route(w, S, a, b) { var q = [a], from = {}; from[a] = [null, null]; while (q.length) { var c = q.shift(); if (c === b) { var p = []; while (from[c][1]) { p.unshift(from[c][1]); c = from[c][0]; } return p; } for (var d in DX) if (open(w, S, c % S, N(c / S), d)) { var n = c + DX[d][0] + DX[d][1] * S; if (!from[n]) { from[n] = [c, d]; q.push(n); } } } return null; }
  P.labyrinthe = {
    gen: function (r, d, need) {
      var S = 5 + Math.min(2, d), w = seq(S * S).map(function () { return 3; }), st = [ri(r, 0, S * S - 1)], seen = {}; seen[st[0]] = 1;
      while (st.length) { var c = st[st.length - 1], x = c % S, y = N(c / S), o = Object.keys(DX).filter(function (k) { var a = x + DX[k][0], b = y + DX[k][1]; return a >= 0 && b >= 0 && a < S && b < S && !seen[b * S + a]; }); if (!o.length) { st.pop(); continue; } var k = pick(r, o), n = c + DX[k][0] + DX[k][1] * S; if (k === 'd') w[c] &= 2; if (k === 'b') w[c] &= 1; if (k === 'g') w[n] &= 2; if (k === 'h') w[n] &= 1; seen[n] = 1; st.push(n); }
      // portes dans des culs-de-sac : une fausse sortie ne se trouve jamais sur le bon chemin
      var a = S * (S - 1) + ri(r, 0, S - 1), far = seq(S * S).filter(function (c) { return c !== a && Object.keys(DX).filter(function (k) { return open(w, S, c % S, N(c / S), k); }).length === 1; }).sort(function (p, q) { return route(w, S, a, q).length - route(w, S, a, p).length; }), ex = [far[0]];
      far.forEach(function (c) { if (ex.length < 3 && ex.every(function (e) { return Math.abs(e % S - c % S) + Math.abs(N(e / S) - N(c / S)) >= 3; })) ex.push(c); }); if (ex.length < 3) return null;
      ex = shuffle(r, ex); var good = ri(r, 0, 2), zc = need > 4 ? 6 : 4, zx = zc === 6 ? 3 : 2, F = [];
      seq(zc).forEach(function (i) { var cs = seq(S * S).filter(function (c) { return N((c % S) * zx / S) + zx * N(N(c / S) * 2 / S) === i; }); F.push({ z: i, m: cs.map(function (c) { return [c, w[c]]; }), tx: 'Un morceau du plan', for: null }); });
      F.push({ ex: good, tx: 'La vraie sortie est la porte ' + LET[good] + '.', for: null });
      return { pub: { S: S, ex: ex }, F: F, C: ['h', 'g', 'd', 'b'], cv: {}, sol: ex[good], w: w, s: { p: a, hit: [], t: 0 }, a: a };
    },
    act: function (z, m, has) {
      if (!DX[m.c] || !has(m.c)) return null; var S = z.pub.S, p = z.s.p, x = p % S, y = N(p / S); z.s.t++;
      if (!open(z.w, S, x, y, m.c)) { var h = p + m.c; if (z.s.hit.indexOf(h) < 0 && z.s.hit.length < 30) z.s.hit.push(h); return 'bump'; }
      z.s.p = p + DX[m.c][0] + DX[m.c][1] * S; if (z.s.p === z.sol) { z.s.ok = 1; return 'ok'; } return z.pub.ex.indexOf(z.s.p) >= 0 ? 'bad' : 'ok';
    },
    solve: function (z, F) { var S = z.pub.S, w = [], e = null; F.forEach(function (f) { if (f.m) f.m.forEach(function (c) { w[c[0]] = c[1]; }); else e = f.ex; }); for (var i = 0; i < S * S; i++) if (w[i] === undefined) return ['?', '??']; if (e === null) return z.pub.ex.slice(); return route(w, S, z.a, z.pub.ex[e]) ? [z.pub.ex[e]] : []; },
    bot: function (z, cs) { var w = route(z.w, z.pub.S, z.s.p, z.sol); return w && w.length && cs.indexOf(w[0]) >= 0 ? { c: w[0] } : null; }
  };
  /* ---- coffre : zone + unité pour chaque nombre, et le sens de départ ---- */
  P.coffre = {
    gen: function (r, d, need) {
      var L = d >= 2 || need > 7 ? 4 : 3, v = [], F = [], dir = r() < 0.5 ? 1 : -1; for (var i = 0; i < L; i++) { var x; do { x = ri(r, 0, 39); } while (v.indexOf(x) >= 0 || (i && Math.abs(x - v[i - 1]) < 4)); v.push(x); F.push({ i: i, t: N(x / 10), tx: 'Le ' + ord(i) + ' nombre est entre ' + N(x / 10) * 10 + ' et ' + (N(x / 10) * 10 + 9) + '.', for: ['cadran'] }, { i: i, u: x % 10, tx: 'Le ' + ord(i) + ' nombre finit par ' + x % 10 + '.', for: ['cadran'] }); }
      F.push({ dir: dir, tx: 'On commence en tournant vers la ' + (dir > 0 ? 'droite' : 'gauche') + '.', for: ['cadran'] });
      return { pub: { L: L }, F: F, C: ['cadran', 'poignee'], cv: {}, sol: v.map(function (x, i) { return [i % 2 ? -dir : dir, x]; }), s: { l: [], at: 0 } };
    },
    act: function (z, m, has) {
      if (m.c === 'cadran' && has('cadran')) { if (m.z) { z.s.l = []; return 'ok'; } if ((m.d !== 1 && m.d !== -1) || !int(m.v, 0, 39) || z.s.l.length >= z.pub.L) return null; var q = z.s.l[z.s.l.length - 1]; if (q && q[0] === m.d) q[1] = m.v; else z.s.l.push([m.d, m.v]); z.s.at = m.v; return 'ok'; }
      if (m.go && has('poignee')) { if (JSON.stringify(z.s.l) === JSON.stringify(z.sol)) { z.s.ok = 1; return 'ok'; } z.s.l = []; return 'bad'; } return null;
    },
    solve: function (z, F) { var o = [], dir = 0; F.forEach(function (f) { if (f.dir) dir = f.dir; }); if (!dir) return ['?', '??']; for (var i = 0; i < z.pub.L; i++) { var t = null, u = null; F.forEach(function (f) { if (f.i === i) { if (f.t !== undefined) t = f.t; else u = f.u; } }); if (t === null || u === null) return ['?', '??']; o.push([i % 2 ? -dir : dir, t * 10 + u]); } return [o]; },
    bot: function (z, cs, S) { var l = z.s.l, good = l.every(function (x, i) { return S[i] && x[0] === S[i][0] && x[1] === S[i][1]; }); if (cs.indexOf('cadran') >= 0) { if (!good) return { c: 'cadran', z: 1 }; if (l.length < S.length) return { c: 'cadran', d: S[l.length][0], v: S[l.length][1] }; } return cs.indexOf('poignee') >= 0 && good && l.length === S.length ? { go: 1 } : null; }
  };
  /* ---- leviers : chacun règle le sien d'après un autre, puis tout le monde tient en même temps ---- */
  P.leviers = {
    all: true,
    gen: function (r, d, need, n) { var L = Math.max(4, n), sol = seq(L).map(function () { return ri(r, 0, 4); }); return { pub: { L: L }, F: sol.map(function (v, i) { return { l: i, v: v, tx: 'Levier ' + D.FORMES[i] + ' : cran ' + (v + 1) + '.', for: [i] }; }), C: seq(L), cv: {}, sol: sol, s: { v: sol.map(function (v) { return (v + ri(r, 1, 4)) % 5; }), h: [], k: 0 } }; },
    act: function (z, m, has, pid) { if (m.h !== undefined) { var i = z.s.h.indexOf(pid); if (m.h && i < 0) z.s.h.push(pid); if (!m.h && i >= 0) { z.s.h.splice(i, 1); z.s.k = 0; z.lock = false; } return 'ok'; } if (!int(m.c, 0, z.pub.L - 1) || !has(m.c) || !int(m.v, 0, 4)) return null; z.s.v[m.c] = m.v; z.s.k = 0; return 'ok'; },
    tick: function (z, dt, owners) { z.s.h = z.s.h.filter(function (p) { return owners.indexOf(p) >= 0; }); if (!owners.length || z.lock || !owners.every(function (p) { return z.s.h.indexOf(p) >= 0; })) { z.s.k = 0; return null; } z.s.k = Math.min(1, z.s.k + dt / 1.4); if (z.s.k < 1) return null; if (eq(z.s.v, z.sol)) { z.s.ok = 1; return 'ok'; } z.s.k = 0; z.lock = true; return 'bad'; },
    solve: function (z, F) { var o = []; for (var i = 0; i < z.pub.L; i++) { var f = F.filter(function (x) { return x.l === i; })[0]; if (!f) return ['?', '??']; o.push(f.v); } return [o]; },
    bot: function (z, cs, S, pid) { for (var i = 0; i < cs.length; i++) if (z.s.v[cs[i]] !== S[cs[i]]) return { c: cs[i], v: S[cs[i]] }; var held = z.s.h.indexOf(pid) >= 0, all = eq(z.s.v, S); if (all && !held) return { h: 1 }; if (held && (z.lock || !all)) return { h: 0 }; return null; }
  };
  /* ---- portraits : un seul ordre respecte tous les témoignages ---- */
  var PT = {
    ag: [function (p, a, b) { return p[a] + 1 === p[b]; }, function (a, b) { return a + ' est juste à gauche de ' + b + '.'; }],
    dr: [function (p, a, b) { return p[a] > p[b]; }, function (a, b) { return a + ' est quelque part à droite de ' + b + '.'; }],
    pc: [function (p, a, b) { return Math.abs(p[a] - p[b]) !== 1; }, function (a, b) { return a + ' refuse d’être à côté de ' + b + '.'; }],
    un: [function (p, a, b) { return Math.abs(p[a] - p[b]) === 2; }, function (a, b) { return 'Il y a un seul portrait entre ' + a + ' et ' + b + '.'; }],
    co: [function (p, a, b) { return Math.abs(p[a] - p[b]) === 1; }, function (a, b) { return a + ' et ' + b + ' sont côte à côte.'; }],
    nb: [function (p, a, b, n) { return p[a] > 0 && p[a] < n - 1; }, function (a) { return a + ' n’est pas à un bout.'; }],
    bo: [function (p, a, b, n) { return p[a] === 0 || p[a] === n - 1; }, function (a) { return a + ' est à un bout.'; }]
  };
  function minName(x) { return x.replace(/^L([ea]) /, 'l$1 '); }
  function deLe(t) { return t.replace(/\bde le /g, 'du ').replace(/de Odile/g, 'd’Odile'); }
  function sat(n, F) { return permsOf(n).filter(function (o) { var p = []; o.forEach(function (x, i) { p[x] = i; }); return F.every(function (f) { return PT[f.k][0](p, f.a, f.b, n); }); }); }
  P.portraits = {
    gen: function (r, d, need) {
      var n = d >= 1 || need > 4 ? 5 : 4, best = null, sol = null; if (d >= 3) n = 6;
      for (var g = 0; g < 60; g++) {
        var o = shuffle(r, seq(n)), p = [], all = []; o.forEach(function (x, i) { p[x] = i; });
        seq(n).forEach(function (a) { seq(n).forEach(function (b) { Object.keys(PT).forEach(function (k) { if ((k === 'nb' || k === 'bo') ? a === b : a !== b && (k === 'dr' || k === 'ag' || a < b)) if (PT[k][0](p, a, b, n)) all.push({ k: k, a: a, b: b }); }); }); });
        all = shuffle(r, all).sort(function (x, y) { return (x.k === 'ag') - (y.k === 'ag'); });
        var l = [], left = permsOf(n).length; for (var i = 0; i < all.length && left > 1; i++) { var c = sat(n, l.concat(all[i])).length; if (c < left) { l.push(all[i]); left = c; } }
        if (left !== 1) continue; l = minimal(l, function (F) { return sat(n, F).length; }); if (!best || (best.length < Math.max(4, need) && l.length > best.length)) { best = l; sol = o; } if (best.length >= Math.max(4, need)) break;
      }
      best.forEach(function (f) { var A = D.PERSOS[f.a], B = minName(D.PERSOS[f.b]); if (f.k === 'un') A = minName(A); f.tx = deLe(PT[f.k][1](A, B)); f.for = null; });
      var s0; do { s0 = shuffle(r, seq(n)); } while (eq(s0, sol)); return { pub: { n: n }, F: best, C: seq(n), cv: {}, sol: sol, s: { o: s0 } };
    },
    act: function (z, m, has) { if (m.go) { if (eq(z.s.o, z.sol)) { z.s.ok = 1; return 'ok'; } return 'bad'; } if (!int(m.c, 0, z.pub.n - 1) || !has(m.c) || !int(m.v, 0, z.pub.n - 1)) return null; var i = z.s.o.indexOf(m.c), t = z.s.o[m.v]; z.s.o[m.v] = m.c; z.s.o[i] = t; return 'ok'; },
    solve: function (z, F) { return sat(z.pub.n, F); },
    bot: function (z, cs, S) { for (var i = 0; i < cs.length; i++) { var w = S.indexOf(cs[i]); if (z.s.o[w] !== cs[i]) return { c: cs[i], v: w }; } return eq(z.s.o, S) ? { go: 1 } : null; }
  };
  /* ---- message codé ---- */
  P.chiffre = {
    gen: function (r, d, need) {
      var L = clamp(Math.max(5 + Math.min(2, d), need), 5, 7), w = pick(r, D.WORDS[L]).split(''), abc = shuffle(r, 'ABCDEFGHIJLMNOPRSTUV'.split('').filter(function (c) { return w.indexOf(c) < 0; })).slice(0, 12 - L), keys = w.concat(abc).sort(), g = glyphs(r, L), cv = {};
      keys.forEach(function (k, i) { cv[i] = { msg: g }; });
      return { pub: { L: L, keys: keys }, F: w.map(function (c, i) { return { g: g[i], l: c, tx: 'Ce signe vaut ' + c, for: [keys.indexOf(c)] }; }), C: seq(12), cv: cv, msg: g, sol: w.map(function (c) { return keys.indexOf(c); }), key: w.map(function (c) { return keys.indexOf(c); }), s: { n: 0 } };
    },
    act: function (z, m, has) { var n = z.s.n, o = seqAct(z, m, has); if (o === 'bad') z.s.n = n; else if (z.s.n > n) z.s.w = (z.s.w || '') + z.pub.keys[m.c]; return o; }, bot: seqBot,
    solve: function (z, F) { var o = []; for (var i = 0; i < z.msg.length; i++) { var f = F.filter(function (x) { return x.g === z.msg[i]; })[0]; if (!f) return ['?', '??']; o.push(z.pub.keys.indexOf(f.l)); } return [o]; }
  };
  /* ---- rondes : au tour par tour, chaque garde fait des allers-retours ---- */
  function gpos(g, t) { var n = g.l.length, q = (t + g.f) % (2 * n - 2); return g.l[q < n ? q : 2 * n - 2 - q]; }
  function gstep(z, p, key, t, c) { // → [p, key] ou null si pris ou bloqué
    var W = z.pub.W, x = p % W, y = N(p / W), n = p; if (c !== 'att') { var v = DX[c], a = x + v[0], b = y + v[1]; if (a < 0 || b < 0 || a >= W || b >= z.pub.H || z.pub.bl.indexOf(b * W + a) >= 0) return null; n = b * W + a; }
    for (var i = 0; i < z.gd.length; i++) { var g0 = gpos(z.gd[i], t), g1 = gpos(z.gd[i], t + 1); if (g1 === n || (g1 === p && g0 === n)) return 0; } return [n, key || n === z.key ? 1 : 0];
  }
  function gplan(z, p0, k0, t0) {
    var q = [[p0, k0, t0]], from = {}, id = function (a) { return a[0] + '|' + a[1] + '|' + a[2] % 12; }; from[id(q[0])] = [null, null]; var g = 0;
    while (q.length && g++ < 4000) { var a = q.shift(); if (a[1] && a[0] === z.pub.out) { var p = [], c = id(a); while (from[c][1]) { p.unshift(from[c][1]); c = from[c][0]; } return p; } ['h', 'd', 'g', 'b', 'att'].forEach(function (c) { var n = gstep(z, a[0], a[1], a[2], c); if (!n) return; var b = [n[0], n[1], a[2] + 1]; if (!from[id(b)]) { from[id(b)] = [id(a), c]; q.push(b); } }); }
    return null;
  }
  P.gardes = {
    gen: function (r, d, need) {
      for (var g = 0; g < 200; g++) {
        var W = 6, H = 5, G = clamp(Math.max(2 + d, need - 1), 2, 5), a = W * (H - 1), out = W - 1, bl = [], gd = [], used = {};
        shuffle(r, seq(W * H)).forEach(function (c) { if (bl.length < 4 && c !== a && c !== out && c !== a + 1 && c !== a - W && c !== out - 1 && c !== out + W) bl.push(c); });
        for (var i = 0; i < 60 && gd.length < G; i++) { var h = r() < 0.5, len = r() < 0.5 ? 3 : 4, x = ri(r, 0, W - (h ? len : 1)), y = ri(r, 0, H - (h ? 1 : len)), l = seq(len).map(function (k) { return h ? y * W + x + k : (y + k) * W + x; }); if (l.some(function (c) { return bl.indexOf(c) >= 0 || used[c] > 0 || c === a || c === out || c === a + 1 || c === a - W; })) continue; l.forEach(function (c) { used[c] = (used[c] || 0) + 1; }); gd.push({ l: l, f: ri(r, 0, 2 * len - 3) }); }
        if (gd.length < G) continue; var free = seq(W * H).filter(function (c) { return bl.indexOf(c) < 0 && c !== a && c !== out && Math.abs(c % W - 0) + (H - 1 - N(c / W)) >= 3; }), key = pick(r, free);
        var z = { pub: { W: W, H: H, bl: bl, out: out, a: a }, gd: gd, key: key }, p = gplan(z, a, 0, 0); if (!p || p.length < 9) continue;
        var naive = gplan({ pub: z.pub, gd: [], key: key }, a, 0, 0), t = 0, st = [a, 0], hit = naive.some(function (c) { st = gstep(z, st[0], st[1], t++, c); return !st; }); if (!hit) continue; // le chemin direct doit croiser un garde
        z.F = gd.map(function (q, i) { return { gi: i, g: q, tx: 'Ronde numéro ' + (i + 1), for: null }; }); z.F.push({ key: key, tx: 'La clé est cachée en ' + LET[key % W] + (N(key / W) + 1) + '.', for: null });
        z.C = ['h', 'g', 'att', 'd', 'b']; z.cv = {}; z.sol = [key, out]; z.s = { p: a, k: 0, t: 0, pris: 0 }; return z;
      }
      return null;
    },
    act: function (z, m, has) { if (z.C.indexOf(m.c) < 0 || !has(m.c)) return null; var n = gstep(z, z.s.p, z.s.k, z.s.t, m.c); if (n === null) return null; z.s.t++; if (n === 0) { z.s.p = z.pub.a; z.s.k = 0; z.s.pris++; return 'bad'; } z.s.p = n[0]; z.s.k = n[1]; if (z.s.k && z.s.p === z.pub.out) z.s.ok = 1; return 'ok'; },
    solve: function (z, F) { var k = null, n = 0; F.forEach(function (f) { if (f.g) n++; else k = f.key; }); if (k === null || n < z.gd.length) return ['?', '??']; return gplan(z, z.pub.a, 0, 0) ? [[k, z.pub.out]] : []; },
    bot: function (z, cs) { var p = gplan(z, z.s.p, z.s.k, z.s.t); if (!p) p = ['att']; return cs.indexOf(p[0]) >= 0 ? { c: p[0] } : null; }
  };
  /* ---- mixture ---- */
  P.fioles = {
    gen: function (r, d, need) {
      var V = d >= 1 || need > 5 ? 5 : 4, cols = shuffle(r, seq(6)).slice(0, V), q, tot; do { q = cols.map(function () { return ri(r, 0, 3); }); tot = q.reduce(function (a, b) { return a + b; }, 0); } while (tot < 4 || tot > 8 || q.filter(function (x) { return x; }).length < 3);
      var on = shuffle(r, seq(V).filter(function (i) { return q[i]; })), f = on[0], l = on[1], F = [], done = [], nm = function (i) { return COL[cols[i]][0]; };
      shuffle(r, seq(V)).forEach(function (i) { var b = done.filter(function (j) { return q[j] === q[i] - 1 || q[j] === q[i]; })[0]; if (d >= 2 && b !== undefined && done.length > 1) F.push({ v: i, rel: b, dq: q[i] - q[b], tx: 'Fiole ' + nm(i) + ' : ' + (q[i] === q[b] ? 'autant de doses que de ' : 'une dose de plus que de ') + nm(b) + '.', for: [i] }); else F.push({ v: i, q: q[i], tx: 'Fiole ' + nm(i) + ' : ' + (q[i] ? q[i] + ' dose' + (q[i] > 1 ? 's' : '') + '.' : 'zéro dose, surtout pas !'), for: [i] }); done.push(i); });
      F.push({ first: f, tx: 'La toute première dose est de la fiole ' + nm(f) + '.', for: null }, { last: l, tx: 'La toute dernière dose est de la fiole ' + nm(l) + '.', for: null });
      return { pub: { V: V, col: cols }, F: F, C: seq(V), cv: {}, sol: [q, f, l], s: { g: [] } };
    },
    ok: function (z, S) { var g = z.s.g, c = seq(z.pub.V).map(function (i) { return g.filter(function (x) { return x === i; }).length; }); return eq(c, S[0]) && g[0] === S[1] && g[g.length - 1] === S[2]; },
    act: function (z, m, has) { if (m.z) { z.s.g = []; return 'ok'; } if (m.go) { if (!z.s.g.length) return null; if (P.fioles.ok(z, z.sol)) { z.s.ok = 1; return 'ok'; } z.s.g = []; return 'bad'; } if (!int(m.c, 0, z.pub.V - 1) || !has(m.c) || z.s.g.length >= 10) return null; z.s.g.push(m.c); return 'ok'; },
    solve: function (z, F) { var q = [], f = null, l = null, left = F.length; F.forEach(function (x) { if (x.q !== undefined) q[x.v] = x.q; if (x.first !== undefined) f = x.first; if (x.last !== undefined) l = x.last; }); for (var g = 0; g < 6; g++) F.forEach(function (x) { if (x.rel !== undefined && q[x.rel] !== undefined) q[x.v] = q[x.rel] + x.dq; }); for (var i = 0; i < z.pub.V; i++) if (q[i] === undefined) return ['?', '??']; return f === null || l === null ? ['?', '??'] : [[q, f, l]]; },
    bot: function (z, cs, S) {
      var g = z.s.g, c = seq(z.pub.V).map(function (i) { return g.filter(function (x) { return x === i; }).length; }); if (P.fioles.ok(z, S)) return { go: 1 };
      if ((g.length && g[0] !== S[1]) || c.some(function (n, i) { return n > S[0][i]; }) || (g.length && c.every(function (n, i) { return n === S[0][i]; }))) return { z: 1 };
      var nx = !g.length ? S[1] : null; if (nx === null) { for (var i = 0; i < c.length; i++) { var left = S[0][i] - c[i] - (i === S[2] ? 1 : 0); if (left > 0) { nx = i; break; } } if (nx === null) nx = S[2]; } return cs.indexOf(nx) >= 0 ? { c: nx } : null;
    }
  };
  /* ---- laser et miroirs : un seul réglage relie la source au verrou par tous les cristaux ---- */
  // dirs : 0 haut 1 droite 2 bas 3 gauche ; miroir 0 = « / », 1 = « \ »
  var DV = [[0, -1], [1, 0], [0, 1], [-1, 0]], REF = [[1, 0, 3, 2], [3, 2, 1, 0]];
  function beam(S, src, mir, o) { var x = src[0], y = src[1], d = src[2], path = [], g = 0; while (x >= 0 && y >= 0 && x < S && y < S && g++ < 60) { path.push(y * S + x); var i = mir.indexOf(y * S + x); if (i >= 0) d = REF[o[i]][d]; x += DV[d][0]; y += DV[d][1]; } return { p: path, end: [x, y] }; }
  function edge(S, side, k) { return side === 0 ? [k, 0, 2] : side === 1 ? [S - 1, k, 3] : side === 2 ? [k, S - 1, 0] : [0, k, 1]; }
  function rang(k) { return ['1re', '2e', '3e', '4e', '5e'][k]; }
  function msolve(S, mir, src, end, cr) { var out = []; for (var k = 0; k < 1 << mir.length; k++) { var o = mir.map(function (_, i) { return k >> i & 1; }), b = beam(S, src, mir, o); if (b.end[0] === end[0] && b.end[1] === end[1] && cr.every(function (c) { return b.p.indexOf(c) >= 0; })) out.push(o); } return out; }
  P.miroirs = {
    gen: function (r, d, need) {
      var S = 5, M = clamp(3 + d, 4, 6);
      for (var g = 0; g < 4000; g++) {
        var side = ri(r, 0, 3), k = ri(r, 0, S - 1), src = edge(S, side, k), x = src[0], y = src[1], dd = src[2], mir = [], o = [], seen = {}, okk = true, cells = [];
        while (x >= 0 && y >= 0 && x < S && y < S) { var c = y * S + x; if (mir.indexOf(c) >= 0 || seen[c] > 1) { okk = false; break; } cells.push(c); if (!seen[c] && mir.length < M && r() < 0.5) { var q = ri(r, 0, 1); mir.push(c); o.push(q); dd = REF[q][dd]; } seen[c] = (seen[c] || 0) + 1; x += DV[dd][0]; y += DV[dd][1]; }
        if (!okk || mir.length !== M) continue; var bm = beam(S, src, mir, o), end = [x, y]; if (JSON.stringify(bm.end) !== JSON.stringify(end)) continue; if (end[0] === src[0] - DV[src[2]][0] && end[1] === src[1] - DV[src[2]][1]) continue;
        var cr = []; shuffle(r, bm.p.filter(function (c, i) { return mir.indexOf(c) < 0 && bm.p.indexOf(c) === i; })).forEach(function (c) { cr.push(c); }); if (cr.length < 2 || msolve(S, mir, src, end, cr).length !== 1) continue;
        cr = minimal(cr, function (l) { return msolve(S, mir, src, end, l).length; }); if (!cr.length && g < 600) continue;
        var ord2 = shuffle(r, seq(M)), es = end[1] < 0 ? 0 : end[0] >= S ? 1 : end[1] >= S ? 2 : 3, ek = es % 2 ? end[1] : end[0], F = [{ w: 's', sd: side, tx: 'Le rayon entre par le mur ' + D.MURS[side] + '.', for: null }, { w: 's', rk: k, tx: 'Le rayon entre à la ' + rang(k) + ' case de ce mur.', for: null }, { w: 'e', sd: es, tx: 'Le verrou est sur le mur ' + D.MURS[es] + '.', for: null }, { w: 'e', rk: ek, tx: 'Le verrou est à la ' + rang(ek) + ' case de son mur.', for: null }].concat(cr.map(function (c) { return { cr: c, tx: 'Un cristal à traverser', for: null }; })), m2 = ord2.map(function (i) { return mir[i]; }), sol = ord2.map(function (i) { return o[i]; }), s0; do { s0 = sol.map(function () { return ri(r, 0, 1); }); } while (eq(s0, sol));
        return { pub: { S: S, m: m2 }, F: F, C: seq(M), cv: {}, sol: sol, src: src, s: { o: s0, f: 0 } };
      }
      return null;
    },
    act: function (z, m, has) { if (m.go) { z.s.f++; var b = beam(z.pub.S, z.src, z.pub.m, z.s.o); z.s.b = [z.src].concat([b.p, b.end]); if (eq(z.s.o, z.sol)) { z.s.ok = 1; return 'ok'; } return 'bad'; } if (!int(m.c, 0, z.C.length - 1) || !has(m.c)) return null; z.s.o[m.c] ^= 1; return 'ok'; },
    solve: function (z, F) { var q = {}, c = [], S = z.pub.S; F.forEach(function (f) { if (f.cr !== undefined) c.push(f.cr); else q[f.w + (f.sd !== undefined ? 'd' : 'k')] = f.sd !== undefined ? f.sd : f.rk; }); if (q.sd === undefined || q.sk === undefined || q.ed === undefined || q.ek === undefined) return ['?', '??']; return msolve(S, z.pub.m, edge(S, q.sd, q.sk), [[q.ek, -1], [S, q.ek], [q.ek, S], [-1, q.ek]][q.ed], c); },
    bot: function (z, cs, S) { for (var i = 0; i < cs.length; i++) if (z.s.o[cs[i]] !== S[cs[i]]) return { c: cs[i] }; return eq(z.s.o, S) ? { go: 1 } : null; }
  };
  /* ---- statues vues par des caméras accrochées à des murs différents ---- */
  P.statues = {
    gen: function (r, d, need) { var n = clamp(Math.max(3 + d, need), 4, 6), sol = seq(n).map(function () { return ri(r, 0, 3); }); return { pub: { n: n }, F: sol.map(function (v, i) { var c = d === 0 && r() < 0.6 ? 0 : ri(r, 0, 3); return { i: i, cam: c, vu: (v - c + 4) % 4, tx: 'Statue ' + (i + 1) + ', caméra du mur ' + D.MURS[c], for: [i] }; }), C: seq(n), cv: {}, sol: sol, s: { v: sol.map(function (v) { return (v + ri(r, 1, 3)) % 4; }) } }; },
    act: function (z, m, has) { if (m.go) { if (eq(z.s.v, z.sol)) { z.s.ok = 1; return 'ok'; } return 'bad'; } if (!int(m.c, 0, z.pub.n - 1) || !has(m.c) || !int(m.v, 0, 3)) return null; z.s.v[m.c] = m.v; return 'ok'; },
    solve: function (z, F) { var o = []; for (var i = 0; i < z.pub.n; i++) { var f = F.filter(function (x) { return x.i === i; })[0]; if (!f) return ['?', '??']; o.push((f.vu + f.cam) % 4); } return [o]; }, bot: P.code.bot
  };
  /* ---- balance : un seul lot d'objets fait le poids ---- */
  function bsolve(w, T) { var out = []; for (var k = 1; k < 1 << w.length; k++) { var t = 0; for (var i = 0; i < w.length; i++) if (k >> i & 1) t += w[i]; if (t === T) out.push(w.map(function (_, i) { return k >> i & 1; })); } return out; }
  P.balance = {
    gen: function (r, d, need) {
      var n = clamp(Math.max(4 + d, need - 1), 5, 7);
      for (var g = 0; g < 3000; g++) { var w = shuffle(r, seq(n + 6).map(function (i) { return i + 1; })).slice(0, n), on = w.map(function () { return ri(r, 0, 1); }), c = on.reduce(function (a, b) { return a + b; }, 0); if (c < 2 || c > n - 1) continue; var T = w.reduce(function (s, x, i) { return s + x * on[i]; }, 0); if (bsolve(w, T).length !== 1) continue; var ob = shuffle(r, seq(7)).slice(0, n); return { pub: { n: n, ob: ob }, F: w.map(function (x, i) { var nm = D.OBJETS[ob[i]]; return { i: i, w: x, tx: nm.charAt(0).toUpperCase() + nm.slice(1) + ' pèse ' + x + ' kilo' + (x > 1 ? 's' : '') + '.', for: [i] }; }).concat([{ T: T, tx: 'Il faut poser exactement ' + T + ' kilos.', for: null }]), C: seq(n), cv: {}, sol: on, s: { v: w.map(function () { return 0; }) } }; }
      return null;
    },
    act: function (z, m, has) { if (m.go) { if (eq(z.s.v, z.sol)) { z.s.ok = 1; return 'ok'; } return 'bad'; } if (!int(m.c, 0, z.pub.n - 1) || !has(m.c) || !int(m.v, 0, 1)) return null; z.s.v[m.c] = m.v; return 'ok'; },
    solve: function (z, F) { var w = [], T = null; F.forEach(function (f) { if (f.T) T = f.T; else w[f.i] = f.w; }); for (var i = 0; i < z.pub.n; i++) if (!w[i]) return ['?', '??']; return T === null ? ['?', '??'] : bsolve(w, T); }, bot: P.code.bot
  };
  /* ---- voyants : petit logigramme 4 × 4, indices de lignes et de colonnes ---- */
  function runs(a) { var o = [], c = 0; a.forEach(function (x) { if (x) c++; else if (c) { o.push(c); c = 0; } }); if (c) o.push(c); return o; }
  function nono(F, max) {
    var rows = seq(4).map(function (y) { var f = F.filter(function (x) { return x.ax === 'l' && x.i === y; })[0]; return seq(16).map(function (k) { return [k >> 3 & 1, k >> 2 & 1, k >> 1 & 1, k & 1]; }).filter(function (a) { return !f || eq(runs(a), f.r); }); }), cols = F.filter(function (x) { return x.ax === 'c'; }), out = [];
    rows[0].some(function (a) { return rows[1].some(function (b) { return rows[2].some(function (c) { return rows[3].some(function (e) { var g = [a, b, c, e]; if (cols.every(function (f) { return eq(runs(g.map(function (q) { return q[f.i]; })), f.r); })) out.push(a.concat(b, c, e)); return out.length >= max; }); }); }); }); return out;
  }
  P.mosaique = {
    gen: function (r, d, need) {
      var best = null, bs = null; for (var g = 0; g < 80; g++) {
        var v = seq(16).map(function () { return r() < 0.52 ? 1 : 0; }), F = []; if (v.reduce(function (a, b) { return a + b; }, 0) < 5) continue;
        seq(4).forEach(function (i) { F.push({ ax: 'l', i: i, r: runs(v.slice(i * 4, i * 4 + 4)) }, { ax: 'c', i: i, r: runs([v[i], v[i + 4], v[i + 8], v[i + 12]]) }); }); if (nono(F, 2).length !== 1) continue;
        F = minimal(shuffle(r, F), function (l) { return nono(l, 2).length; }); if (!best || F.length > best.length) { best = F; bs = v; } if (best.length >= Math.max(5 + Math.min(d, 1), need)) break;
      }
      best.forEach(function (f) { f.tx = (f.ax === 'l' ? 'Ligne ' + (f.i + 1) : 'Colonne ' + LET[f.i]) + ' : ' + (f.r.length ? f.r.join(' puis ') : 'aucune case') + (f.r.length ? ' à la suite.' : '.').replace(/ à la suite\./, f.r.length > 1 ? ', séparées.' : ' à la suite.'); f.for = null; });
      return { pub: {}, F: best, C: ['A', 'B', 'C', 'D'], cv: {}, sol: bs, s: { v: seq(16).map(function () { return 0; }) } };
    },
    act: function (z, m, has) { if (m.go) { if (eq(z.s.v, z.sol)) { z.s.ok = 1; return 'ok'; } return 'bad'; } if (!int(m.c, 0, 15) || !has(LET[m.c % 4]) || !int(m.v, 0, 1)) return null; z.s.v[m.c] = m.v; return 'ok'; },
    solve: function (z, F) { return nono(F, 3); },
    bot: function (z, cs, S) { for (var i = 0; i < 16; i++) if (cs.indexOf(LET[i % 4]) >= 0 && z.s.v[i] !== S[i]) return { c: i, v: S[i] }; return eq(z.s.v, S) ? { go: 1 } : null; }
  };

  /* ======================= répartition ======================= */
  function opsFor(k, n, z) { return Math.min(z.C.length, P[k].all ? n : n === 2 ? (z.F.every(function (f) { return f.for; }) && k !== 'coffre' ? 2 : 1) : n <= 3 ? 1 : n <= 5 ? 2 : n <= 7 ? 3 : 4); }
  function touches(f, c) { return !f.for || f.for.indexOf(c) >= 0; }
  // pid peut-il recevoir ce fragment sans pouvoir se débrouiller seul avec une de ses commandes ?
  function may(z, h, f) { var own = h.f.concat(f); return h.c.every(function (c) { return !z.F.some(function (x) { return touches(x, c); }) || z.F.some(function (x, i) { return touches(x, c) && own.indexOf(i) < 0; }); }); }
  function deal(r, k, z, pids, shift) {
    var n = pids.length, H = {}, i, order = pids.map(function (_, j) { return pids[(j + shift) % n]; }), ops = n === 1 ? 1 : opsFor(k, n, z); pids.forEach(function (p) { H[p] = { f: [], c: [] }; });
    for (i = 0; i < z.C.length; i++) H[order[P[k].all ? i % n : N(i * ops / z.C.length)]].c.push(z.C[i]);
    var left = shuffle(r, seq(z.F.length)); if (n === 1) { H[pids[0]].f = left; return H; }
    function load(p) { return H[p].f.length + (H[p].c.length ? 0.9 : 0); }
    // d'abord un fragment à ceux qui n'ont aucune commande
    order.forEach(function (p) { if (!H[p].c.length && left.length) H[p].f.push(left.shift()); });
    // les plus contraints d'abord : peu de porteurs possibles
    left.map(function (f) { return [f, order.filter(function (p) { return may(z, H[p], f); }).length]; }).sort(function (a, b) { return a[1] - b[1]; }).forEach(function (x) {
      var c = order.filter(function (p) { return may(z, H[p], x[0]); }); if (!c.length) c = order.filter(function (p) { return !H[p].c.length; }); if (!c.length) c = order;
      c.sort(function (a, b) { return load(a) - load(b); }); H[c[0]].f.push(x[0]);
    });
    pids.forEach(function (p) { H[p].f.sort(function (a, b) { return a - b; }); }); return H;
  }
  // porteurs réels : les morceaux des absents passent aux présents, et leur reviennent s'ils reviennent
  function holds(st) {
    var on = active(st), H = {}; on.forEach(function (p) { var h = st.deal[p] || { f: [], c: [] }; H[p] = { f: h.f.slice(), c: h.c.slice() }; }); if (!on.length) return H;
    function least(l) { return l.slice().sort(function (a, b) { return H[a].f.length + H[a].c.length - H[b].f.length - H[b].c.length; })[0]; }
    Object.keys(st.deal).forEach(function (p) { if (H[p]) return; st.deal[p].c.forEach(function (c) { var ok = on.filter(function (q) { var h = { f: [], c: H[q].c.concat(c) }; return on.length > 1 && H[q].f.every(function () { return true; }) && may(st.z, { f: H[q].f, c: h.c }, []); }); H[least(ok.length ? ok : on)].c.push(c); }); });
    Object.keys(st.deal).forEach(function (p) { if (H[p]) return; st.deal[p].f.forEach(function (f) { var ok = on.filter(function (q) { return may(st.z, H[q], f); }); H[least(ok.length ? ok : on)].f.push(f); }); });
    return H;
  }

  /* ======================= partie ======================= */
  var BRIEF_S = 16, DOOR_S = 4.2, END_S = 6;
  function active(st) { return st.pids.filter(function (p) { return !st.gone[p] && !st.away[p]; }); }
  function hostInit(players, opts) {
    opts = opts || {}; var r = rngOf(opts.seed || N(Math.random() * 4294967295)), id = D.MISSIONS[opts.mission] ? opts.mission : pick(r, Object.keys(D.MISSIONS)), M = D.MISSIONS[id], lv = D.LEVELS[opts.niveau] ? opts.niveau : 'normal', L = D.LEVELS[lv];
    var st = { r: r, ph: 'brief', t: 0, T: 0, m: id, lv: lv, L: L, M: M, i: 0, N: M.rooms.length, pids: players.map(function (p) { return p.pid; }), bots: {}, gone: {}, away: {}, rdy: {}, err: 0, hints: 0, hv: {}, ev: [], evn: 0, shift: ri(r, 0, 7), shown: [], log: [], cut: 0 };
    players.forEach(function (p) { if (p.bot) st.bots[p.pid] = 1; });
    st.total = Math.round(M.rooms.length * L.s + (players.length > 5 ? M.rooms.length * 6 : 0)); st.left = st.total; return st;
  }
  function emit(st, type, a) { st.ev.push([++st.evn, type, a === undefined ? 0 : a]); if (st.ev.length > 5) st.ev.shift(); }
  function make(r, k, d, n) { var need = Math.max(3, n - (n <= 3 ? 1 : n <= 5 ? 2 : n <= 7 ? 3 : 4)); if (k === 'coffre' && n > 5) need = n - 2; for (var g = 0; g < 60; g++) { var z = P[k].gen(r, d, need, n); if (z) { z.k = k; z.F.forEach(function (f, i) { f.id = i; }); return z; } } throw new Error('énigme impossible : ' + k); }
  function startRoom(st) {
    var on = active(st); if (!on.length) on = st.pids.filter(function (p) { return !st.gone[p]; });
    var k = st.M.rooms[st.i][0], d = clamp(st.L.d + (st.M.tier >= 3 ? 1 : 0) - (st.i === 0 && st.L.d < 2 ? 1 : 0), 0, 3); if (st.L.d === 0) d = Math.min(d, 1);
    st.z = make(st.r, k, d, on.length); st.sol = st.z.sol; st.deal = deal(st.r, k, st.z, on, st.shift); st.shift += 1 + (on.length > 3 ? 1 : 0);
    st.ph = 'salle'; st.t = 0; st.rt = 0; st.rerr = 0; st.hv = {}; st.shown = []; st.acts = {}; st.spoke = 0;
  }
  function humansOn(st) { return active(st).filter(function (p) { return !st.bots[p]; }); }
  function hintNeed(st) { var n = humansOn(st).length || active(st).length; return Math.max(1, Math.ceil(n / 2)); }
  function canHint(st) { return st.ph === 'salle' && st.shown.length < st.z.F.length && st.rt - (st.hintT || 0) >= (st.shown.length ? 25 : 0) && (st.rt >= st.L.hintAt || st.rerr >= 3); }
  function giveHint(st) {
    var left = seq(st.z.F.length).filter(function (i) { return st.shown.indexOf(i) < 0; }), k = Math.max(1, Math.ceil(st.z.F.length / 3)); st.shown = st.shown.concat(shuffle(st.r, left).slice(0, k)); st.hints++; st.hv = {}; st.hintT = st.rt; st.left = Math.max(1, st.left - st.L.hintCost); emit(st, 'indice', st.L.hintCost);
  }
  function outcome(st, o) {
    if (o === 'bad') { st.err++; st.rerr++; st.left = Math.max(0.05, st.left - st.L.cost); emit(st, 'bad', st.L.cost); }
    else if (o === 'bump') { st.bumps = (st.bumps || 0) + 1; st.left = Math.max(0.05, st.left - 3); emit(st, 'bump', 3); }
    if (st.z.s.ok && st.ph === 'salle') { st.log.push(Math.round(st.rt)); st.ph = 'porte'; st.t = 0; emit(st, 'porte', st.i); }
  }
  // 3 étoiles : vite, presque sans erreur et sans indice ; 2 : du temps de reste ; 1 : sortis quand même
  function stars(st) { var k = st.left / st.total; return k >= 0.5 && st.err <= Math.max(1, Math.floor(st.N / 3)) && !st.hints ? 3 : k >= 0.2 && st.err <= st.N && st.hints <= 1 ? 2 : 1; }
  function mmss(x) { x = Math.max(0, Math.round(x)); return N(x / 60) + ' min ' + (x % 60 < 10 ? '0' : '') + x % 60; }
  function finish(st, win) { st.ph = 'fin'; st.t = 0; st.win = win; st.stars = win ? stars(st) : 0; }
  function hostTick(st, dt) {
    if (st.ph === 'fini') return null; st.t += dt; st.T += dt; var on = active(st);
    if (!st.pids.some(function (p) { return !st.gone[p]; })) { finish(st, false); st.t = END_S; }
    if (st.ph === 'brief') { if (st.t >= BRIEF_S || (st.t > 2.5 && on.length && on.every(function (p) { return st.rdy[p]; }))) startRoom(st); }
    else if (st.ph === 'salle') {
      st.left -= dt; st.rt += dt;
      if (P[st.z.k].tick) { var H = holds(st), o = P[st.z.k].tick(st.z, dt, on.filter(function (p) { return H[p].c.length; })); if (o) outcome(st, o); }
      if (st.ph === 'salle' && st.left <= 0) { st.left = 0; finish(st, false); }
    } else if (st.ph === 'porte') { if (st.t >= DOOR_S) { st.i++; if (st.i >= st.N) finish(st, true); else startRoom(st); } }
    else if (st.ph === 'fin' && st.t >= END_S) {
      st.ph = 'fini'; return { coop: { win: st.win, stars: st.stars, label: st.win ? 'Sortis à ' + mmss(st.left) + ' de minuit' : 'Coincés salle ' + Math.min(st.N, st.i + 1) + ' sur ' + st.N, lines: [['Salles ouvertes', st.log.length + ' / ' + st.N], ['Erreurs', String(st.err)], ['Indices demandés', String(st.hints)], ['Mission', st.M.n]] } };
    }
    return null;
  }
  function hostInput(st, pid, m) {
    if (!m || typeof m !== 'object' || st.pids.indexOf(pid) < 0 || st.gone[pid]) return;
    if (m.t === 'ok') { if (st.ph === 'brief') st.rdy[pid] = 1; return; }
    if (st.ph !== 'salle' || m.i !== st.i) return;
    if (m.t === 'ind') { if (canHint(st) || Object.keys(st.hv).length) { if (!canHint(st)) return; if (st.hv[pid]) delete st.hv[pid]; else st.hv[pid] = 1; if (Object.keys(st.hv).filter(function (p) { return !st.gone[p] && !st.away[p]; }).length >= hintNeed(st)) giveHint(st); } return; }
    if (m.t !== 'a') return; var h = holds(st)[pid]; if (!h || !h.c.length) return;
    if (m.go || m.z || m.c !== undefined) { var now = st.T, l = st.acts[pid] === undefined ? -1 : st.acts[pid]; if (m.go && st.goT !== undefined && now - st.goT < 1) return; if (now - l < 0.04 && m.go) return; st.acts[pid] = now; if (m.go) st.goT = now; }
    var o = P[st.z.k].act(st.z, m, function (c) { return h.c.indexOf(c) >= 0; }, pid); if (o) outcome(st, o);
  }
  function hostLeave(st, pid) { st.gone[pid] = 1; delete st.hv[pid]; delete st.rdy[pid]; }
  function hostConn(st, pid, on) { if (on) delete st.away[pid]; else { st.away[pid] = 1; delete st.hv[pid]; } }

  function snapshot(st, pid) {
    var s = { ph: st.ph, m: st.m, lv: st.lv, i: st.i, N: st.N, left: Math.ceil(st.left), tot: st.total, err: st.err, hints: st.hints, ev: st.ev };
    if (st.ph === 'brief') { s.rdy = Object.keys(st.rdy); s.bl = Math.max(0, Math.ceil(BRIEF_S - st.t)); }
    if (st.ph === 'salle' || st.ph === 'porte') {
      var z = st.z, H = holds(st), h = H[pid] || { f: [], c: [] }, cv = {}; h.c.forEach(function (c) { if (z.cv[c]) cv[c] = z.cv[c]; }); s.k = z.k; s.pub = z.pub; s.s = z.s;
      s.my = { f: h.f.map(function (i) { return z.F[i]; }), c: h.c, cv: cv };
      s.sh = st.shown.map(function (i) { return z.F[i]; });
      s.who = active(st).map(function (p) { return [p, H[p].f.length, H[p].c.length ? H[p].c : 0]; }); s.off = st.pids.filter(function (p) { return st.away[p] && !st.gone[p]; });
      // les robots « parlent » : leurs fragments sont dits à voix haute, un par un
      var say = []; Object.keys(H).forEach(function (p) { if (st.bots[p] && p !== pid) H[p].f.forEach(function (i) { say.push([p, z.F[i]]); }); }); if (humansOn(st).length) { say = say.slice(0, N(st.rt / 3)); if (say.length) s.radio = say.map(function (x) { return [x[0], x[1]]; }); }
      s.h = canHint(st) ? [Object.keys(st.hv), hintNeed(st), st.L.hintCost] : 0; if (st.ph === 'porte') { s.pt = Math.round(st.t * 10) / 10; s.log = st.log; }
      if (st.bots[pid] && !st.away[pid]) Object.defineProperty(s, '_radio', { value: { z: z, rt: st.rt, F: z.F, n: active(st).length, since: st.T - (st.acts[pid] || 0), room: st.T - st.rt }, enumerable: false });
    }
    if (st.ph === 'fin' || st.ph === 'fini') { s.win = st.win ? 1 : 0; s.st = st.stars; s.log = st.log; s.et = Math.round(st.t * 2) / 2; }
    return s;
  }

  /* ======================= robots ======================= */
  // TALK = temps pour se dire les informations de la salle ; STEP = secondes entre deux gestes ; ERR = erreur par salle environ
  var TALK = { facile: 55, normal: 46, fort: 25 }, STEP = { facile: 3.5, normal: 2.8, fort: 1.6 }, ERR = { facile: 0.1, normal: 0.07, fort: 0.02 };
  function bot(s, pid, level) {
    var L = TALK[level] ? level : 'normal', R = Math.random; if (s.ph === 'brief') return R() < 0.02 ? { t: 'ok' } : null; if (s.ph !== 'salle') return null;
    var b = s._radio; if (!b) return null; // téléphone absent : ses morceaux sont déjà passés aux autres
    if (s.h && s.h[0].indexOf(pid) < 0 && b.rt > 95 && R() < 0.004) return { t: 'ind', i: s.i };
    if (!s.my.c.length || b.rt < TALK[L] * (0.75 + 0.05 * b.F.length)) return null; var z = b.z, S = P[z.k].solve(z, b.F)[0], held = z.k === 'leviers';
    if (R() > 0.05 / STEP[L] * (z.k === 'labyrinthe' || z.k === 'gardes' ? 1.3 : 1)) return null;
    var m = P[z.k].bot(z, s.my.c, S, pid); if (!m) return null;
    if (R() < ERR[L] * 3 && !m.go && !held && m.c !== undefined) { if (m.v !== undefined && typeof m.v === 'number' && z.k !== 'coffre' && R() < 0.3) return { t: 'a', i: s.i, go: 1 }; if (m.v === undefined) m = { c: s.my.c[N(R() * s.my.c.length)] }; }
    m.t = 'a'; m.i = s.i; return m;
  }

  global.MinuitCore = { P: P, D: D, rng: rngOf, make: make, deal: deal, holds: holds, beam: beam, gpos: gpos, opsFor: opsFor, DOOR_S: DOOR_S, NOTES: NOTES, hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot, _t: { startRoom: startRoom, active: active, stars: stars, canHint: canHint } };
})(typeof window !== 'undefined' ? window : globalThis);
