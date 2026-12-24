/* Saboteur Express — règles pures (aucun DOM).
 *
 * Un train, trois jauges (Vapeur, Mécanique, Voie) qui baissent sans arrêt, des essieux. Une jauge vide = un essieu cassé.
 * Plus d'essieu : déraillement, les saboteurs gagnent. Sinon, dernier vote avant le grand viaduc : chaque saboteur encore
 * à bord casse des essieux. Il en reste au moins un ? L'équipe gagne.
 *
 * Phases : role → (route → gare → [vote → verdict])×N → film → fin.  Chacune a un minuteur (« prêt » l'écourte).
 * Secrets : le rôle, les livraisons bâclées et les outils ne sortent que dans le snapshot de leur auteur, jusqu'au film.
 * À 2 joueurs : un contrôleur robot (pid '_F') est à bord et peut être le saboteur ; les deux humains peuvent donc être loyaux.
 */
(function (global) {
  'use strict';
  var D = global.SaboteurData, NPC = '_F';
  var TOOLS = Object.keys(D.TOOLS), WAG = [0, 1, 2];
  var BY_W = [['charbon', 'pression', 'sifflet'], ['rouille', 'boulons', 'cables'], ['aiguillage', 'colis', 'signaux', 'billets']];
  var C = {
    ROLE_S: 12, ROUTE_S: 48, GARE_S: 26, DISC_S: 45, VOTE_S: 16, VERDICT_S: 5.5, FIN_DISC_S: 32,
    WALK_S: 0.7, POLISH_S: 2.2, ESS: 5, DRAIN: 1.32, TOKEN_MAX: 3, TASK_S: 32,
    // valeur d'une livraison = CYC[n] × usure / n : réglé par simulation (tests/jeux/saboteur.test.js)
    CYC: { 2: 9.2, 3: 9.2, 4: 9.2, 5: 9.2, 6: 9.2, 7: 9.2, 8: 9.2 },
    // points perdus quand une pièce bâclée lâche (ne dépend pas du nombre de bras : un saboteur pèse autant à 8 qu'à 3)
    DMG: { 2: 31, 3: 37, 4: 41, 5: 53, 6: 50, 7: 19.3, 8: 20.3 },
    PACE: 4.7, BLOW: 2, BLOW2: 1
  };
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function rngOf(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function ri(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function shuffle(r, a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }
  function int(x, a, b) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x && x >= a && x <= b; }

  /* ======================= mini-tâches =======================
   * make(r) → { p: public, s: progression } ; act(t, m, el) → true si pris en compte (el = secondes depuis la dernière action)
   * Le téléphone n'envoie que des gestes ; c'est l'hôte qui décide du résultat. */
  var T = {
    charbon: {
      steps: 5,
      make: function (r) { var bad = shuffle(r, ['botte', 'poisson', 'pierre', 'canard']).slice(0, 2); return { p: { it: shuffle(r, ['c', 'c', 'c', 'c', 'c'].concat(bad)) }, s: { u: [], n: 0 } }; },
      act: function (t, m) { if (!int(m.i, 0, 6) || t.s.u.indexOf(m.i) >= 0) return false; t.s.u.push(m.i); if (t.p.it[m.i] === 'c') t.s.n++; else t.err++; return true; },
      done: function (t) { return t.s.n >= 5; },
      bot: function (t, bad) { var good = [], ko = []; t.p.it.forEach(function (x, i) { if (t.s.u.indexOf(i) < 0) (x === 'c' ? good : ko).push(i); }); return { i: bad && ko.length ? ko[0] : good[0] }; }
    },
    pression: {
      steps: 3,
      make: function (r) { var z = [0, 1, 2].map(function () { var a = 0.38 + r() * 0.38; return [Math.round(a * 100) / 100, Math.round((a + 0.17) * 100) / 100]; }); return { p: { z: z, full: 1500 }, s: { n: 0 } }; },
      act: function (t, m, el) {
        if (!(m.ms >= 60) || m.ms > el * 1000 + 350 || t.s.n >= 3) return false;
        var v = m.ms / t.p.full, z = t.p.z[t.s.n]; t.s.v = Math.round(Math.min(1.1, v) * 100) / 100;
        if (v >= z[0] - 0.015 && v <= z[1] + 0.015) { t.s.n++; t.s.ok = 1; } else { t.s.ok = 0; t.miss = (t.miss || 0) + 1; if (v > z[1] || t.miss % 2 === 0) t.err++; }
        return true;
      },
      done: function (t) { return t.s.n >= 3; },
      bot: function (t, bad) { var z = t.p.z[t.s.n]; return { ms: Math.round((bad ? z[1] + 0.12 : (z[0] + z[1]) / 2) * t.p.full) }; }
    },
    sifflet: {
      steps: 4,
      make: function (r) { var b = [], x = 0.45; for (var i = 0; i < 4; i++) { b.push(Math.round(x * 100) / 100); x += pick(r, [0.6, 0.6, 0.9]); } return { p: { b: b, per: 3.6 }, s: { h: [] } }; },
      act: function (t, m, el, age) {
        var x = +m.x; if (!(x >= 0) || x / 1000 > age + 0.4) return false;
        var ph = (x / 1000) % t.p.per, hit = -1;
        t.p.b.forEach(function (b, i) { if (Math.abs(ph - b) <= 0.2) hit = i; });
        if (hit < 0) { t.err++; t.s.ok = 0; return true; }
        if (t.s.h.indexOf(hit) >= 0) return false;
        t.s.h.push(hit); t.s.ok = 1; return true;
      },
      done: function (t) { return t.s.h.length >= 4; },
      bot: function (t, bad, age) { if (bad) return { x: 0 }; for (var i = 0; i < 4; i++) if (t.s.h.indexOf(i) < 0 && age > t.p.b[i]) return { x: t.p.b[i] * 1000 }; return null; }
    },
    rouille: {
      steps: 6,
      make: function (r) {
        var hx = ri(r, 1, 3), hy = ri(r, 1, 2), x = [], m = [];
        for (var i = 0; i < 30; i++) { var cx = i % 6, cy = Math.floor(i / 6); if (cx >= hx && cx <= hx + 1 && cy >= hy && cy <= hy + 1) x.push(i); else if (r() < 0.86) m.push(i); }
        return { p: { m: m, x: x }, s: { c: [], r: 0 } };
      },
      act: function (t, m, el) {
        if (!Array.isArray(m.c) || !m.c.length || m.c.length > 30) return false;
        t.bud = Math.min(18, (t.bud === undefined ? 8 : t.bud) + el * 26); var any = false;
        m.c.forEach(function (i) {
          if (!int(i, 0, 29) || t.bud < 1) return;
          if (t.p.x.indexOf(i) >= 0) { if (t.s.x === undefined) t.s.x = []; if (t.s.x.indexOf(i) < 0) { t.s.x.push(i); any = true; if (t.s.x.length % 2 === 0) t.err++; } return; }
          if (t.p.m.indexOf(i) >= 0 && t.s.c.indexOf(i) < 0) { t.s.c.push(i); t.bud--; any = true; }
        });
        return any;
      },
      done: function (t) { return t.s.c.length >= t.p.m.length - 1; },
      bot: function (t, bad) { var l = t.p.m.filter(function (i) { return t.s.c.indexOf(i) < 0; }).slice(0, 5); return { c: bad ? t.p.x.slice(0, 2).concat(l) : l }; }
    },
    boulons: {
      steps: 9,
      make: function (r) { return { p: { need: [0, 1, 2].map(function () { return ri(r, 4, 6) * 90; }) }, s: { a: [0, 0, 0], x: [0, 0, 0] } }; },
      act: function (t, m, el) {
        if (!int(m.i, 0, 2) || !(m.a > 0)) return false;
        var a = Math.min(m.a, 60 + el * 1100), i = m.i, need = t.p.need[i];
        if (t.s.x[i]) return false;
        t.s.a[i] = Math.round(t.s.a[i] + a);
        if (t.s.a[i] > need + 200) { t.s.x[i] = 1; t.s.a[i] = need; t.err++; }
        return true;
      },
      done: function (t) { return t.s.a.every(function (a, i) { return a >= t.p.need[i]; }); },
      bot: function (t, bad) { for (var i = 0; i < 3; i++) { if (t.s.a[i] < t.p.need[i]) { var left = t.p.need[i] - t.s.a[i]; return { i: i, a: bad && left < 200 ? left + 260 : Math.min(200, left) }; } } return null; }
    },
    cables: {
      steps: 4,
      make: function (r) { var ids = shuffle(r, [0, 1, 2, 3, 4, 5]).slice(0, 4); return { p: { l: shuffle(r, ids), r: shuffle(r, ids) }, s: { k: [] } }; },
      act: function (t, m) {
        if (!int(m.l, 0, 3) || !int(m.r, 0, 3)) return false; var id = t.p.l[m.l];
        if (t.s.k.indexOf(id) >= 0 || t.s.k.indexOf(t.p.r[m.r]) >= 0) return false;
        if (t.p.r[m.r] === id) t.s.k.push(id); else t.err++;
        return true;
      },
      done: function (t) { return t.s.k.length >= 4; },
      bot: function (t, bad) { var l = t.p.l.filter(function (id) { return t.s.k.indexOf(id) < 0; }), a = l[0]; return { l: t.p.l.indexOf(a), r: t.p.r.indexOf(bad && l[1] !== undefined ? l[1] : a) }; }
    },
    // 4 voies horizontales, 5 passages (entre la voie v et v+1) ouverts ou fermés ; la draisine prend chaque passage ouvert qu'elle croise
    aiguillage: {
      steps: 4,
      make: function (r) {
        var x, on, from, to, g = 0;
        do { x = [0, 1, 2, 3, 4].map(function () { return ri(r, 0, 2); }); for (var i = 1; i < 5; i++) if (x[i] === x[i - 1]) x[i] = (x[i] + 1) % 3; from = ri(r, 0, 3); var sol = x.map(function () { return r() < 0.6 ? 1 : 0; }); to = lane(x, sol, from); on = x.map(function () { return r() < 0.3 ? 1 : 0; }); } while ((lane(x, on, from) === to || to === from) && g++ < 60);
        return { p: { x: x, f: from, to: to }, s: { on: on } };
      },
      act: function (t, m) {
        if (m.go) { t.s.go = (t.s.go || 0) + 1; t.s.l = lane(t.p.x, t.s.on, t.p.f); if (t.s.l === t.p.to) t.s.ok = 1; else { t.err++; } return true; }
        if (!int(m.i, 0, 4)) return false; t.s.on[m.i] = t.s.on[m.i] ? 0 : 1; return true;
      },
      done: function (t) { return !!t.s.ok; },
      bot: function (t, bad) {
        if (bad || lane(t.p.x, t.s.on, t.p.f) === t.p.to) return { go: 1 };
        var best = null, bd = 9; for (var k = 0; k < 32; k++) { var on = [0, 1, 2, 3, 4].map(function (i) { return k >> i & 1; }); if (lane(t.p.x, on, t.p.f) !== t.p.to) continue; var d = on.reduce(function (s, v, i) { return s + (v !== t.s.on[i] ? 1 : 0); }, 0); if (d < bd) { bd = d; best = on; } }
        for (var i = 0; i < 5; i++) if (best && best[i] !== t.s.on[i]) return { i: i }; return { go: 1 };
      }
    },
    colis: {
      steps: 6,
      make: function (r) { var b = shuffle(r, [0, 1, 2, 3, 4]).slice(0, 3); return { p: { b: b, q: [0, 1, 2, 3, 4, 5].map(function () { return pick(r, b); }) }, s: { n: 0 } }; },
      act: function (t, m) { if (!int(m.b, 0, 2) || m.n !== t.s.n || t.s.n >= 6) return false; t.s.ok = t.p.b[m.b] === t.p.q[t.s.n] ? 1 : 0; if (!t.s.ok) t.err++; t.s.n++; return true; },
      done: function (t) { return t.s.n >= 6; },
      bot: function (t, bad) { var g = t.p.b.indexOf(t.p.q[t.s.n]); return { n: t.s.n, b: bad ? (g + 1) % 3 : g }; }
    },
    signaux: {
      steps: 5,
      make: function (r) { var q = [], l = -1; for (var i = 0; i < 4; i++) { var v; do { v = ri(r, 0, 3); } while (v === l); q.push(v); l = v; } return { p: { q: q }, s: { n: 0, f: 0 } }; },
      act: function (t, m, el, age) { if (!int(m.i, 0, 3) || age < 1.2) return false; if (m.i === t.p.q[t.s.n]) t.s.n++; else { t.err++; t.s.n = 0; t.s.f++; } return true; },
      done: function (t) { return t.s.n >= 4; },
      bot: function (t, bad, age) { if (age < 3) return null; return { i: bad ? (t.p.q[t.s.n] + 1) % 4 : t.p.q[t.s.n] }; }
    },
    billets: {
      steps: 5,
      make: function (r) {
        var g = [ri(r, 0, 3), ri(r, 0, 3)], k = ri(r, 4, 5), l = [];
        for (var i = 0; i < 9; i++) { if (i < k) l.push(g.slice()); else { var a = g.slice(), w = ri(r, 0, 2); if (w !== 1) a[0] = (a[0] + ri(r, 1, 3)) % 4; if (w !== 0) a[1] = (a[1] + ri(r, 1, 3)) % 4; l.push(a); } }
        return { p: { g: g, l: shuffle(r, l) }, s: { u: [] } };
      },
      act: function (t, m) { if (!int(m.i, 0, 8) || t.s.u.indexOf(m.i) >= 0) return false; t.s.u.push(m.i); if (!okB(t, m.i)) t.err++; return true; },
      done: function (t) { return t.p.l.every(function (_, i) { return !okB(t, i) || t.s.u.indexOf(i) >= 0; }); },
      bot: function (t, bad) { for (var i = 0; i < 9; i++) if (t.s.u.indexOf(i) < 0 && okB(t, i) === !bad) return { i: i }; for (i = 0; i < 9; i++) if (t.s.u.indexOf(i) < 0 && okB(t, i)) return { i: i }; return null; }
    }
  };
  function okB(t, i) { return t.p.l[i][0] === t.p.g[0] && t.p.l[i][1] === t.p.g[1]; }
  function lane(x, on, v) { for (var i = 0; i < x.length; i++) if (on[i]) { if (x[i] === v) v++; else if (x[i] === v - 1) v--; } return v; }

  /* ======================= partie ======================= */
  function hostInit(players, opts) {
    opts = opts || {};
    var seed = opts.seed || Math.floor(Math.random() * 4294967295), r = rngOf(seed), n = players.length;
    var line = D.LINES[opts.ligne] ? opts.ligne : pick(r, Object.keys(D.LINES));
    var st = {
      r: r, ph: 'role', t: 0, T: 0, seg: 0, N: opts.voyage === 'court' ? 3 : 4, line: line, n0: n, duo: n === 2,
      dif: opts.allure === 'tranquille' ? 0.88 : opts.allure === 'infernal' ? 1.12 : 1,
      pids: players.map(function (p) { return p.pid; }), mem: {}, gone: {}, bots: {}, away: {},
      g: [72, 72, 72], ess: C.ESS, essMax: C.ESS, ev: [], evn: 0, fx: [], due: [], fake: null, dark: 0, boost: 0, slow: 0,
      evt: null, evq: [], seglog: null, jour: [], claims: {}, votes: {}, rdy: {}, verdict: null, film: [], tid: 0, pace: 1, rep: false, res: null, hist: {}
    };
    players.forEach(function (p) { if (p.bot) st.bots[p.pid] = 1; });
    var all = st.pids.slice(); if (st.duo) all.push(NPC);
    all.forEach(function (p, i) { st.mem[p] = { w: i % 3, walk: 0, tk: null, tok: 1, insp: 2, notes: [], tcd: 0, liv: 0, def: 0, tools: 0, lock: false, lens: 0, last: '', flair: 0 }; });
    // rôles
    var k = st.duo ? 1 : n >= 7 ? 2 : 1;
    if (!st.duo && n >= 5 && (opts.saboteurs === '1' || opts.saboteurs === '2')) k = +opts.saboteurs;
    if (st.duo) st.sab = [r() < 0.4 ? NPC : pick(r, st.pids)]; else st.sab = shuffle(r, st.pids).slice(0, k);
    st.nsab = st.sab.length;
    st.evq = shuffle(r, D.LINES[line].evts);
    while (st.evq.length < st.N) st.evq.push(pick(r, D.LINES[line].evts));
    return st;
  }
  function crew(st) { return Object.keys(st.mem).filter(function (p) { return !st.gone[p]; }); }
  function humans(st) { return st.pids.filter(function (p) { return !st.gone[p]; }); }
  function isSab(st, p) { return st.sab.indexOf(p) >= 0; }
  function value(st) { var n = Math.max(2, crew(st).length); return (C.CYC[Math.min(8, st.n0)] || 11) * C.DRAIN * 3 * (st.duo ? 1.08 : 1) / n; }
  function emit(st, type, a, b) { st.ev.push([++st.evn, type].concat(a === undefined ? [] : [a]).concat(b === undefined ? [] : [b])); if (st.ev.length > 8) st.ev.shift(); }
  function set(st, ph) { st.ph = ph; st.t = 0; st.rdy = {}; }
  function sabLog(st, pid, type, w, hit) { var f = { at: Math.round((st.seg + Math.min(1, st.t / C.ROUTE_S)) * 100) / 100, p: pid, k: type, w: w, hit: hit || 0 }; st.film.push(f); return f; }

  function newTask(st, m, delay) {
    var list = BY_W[m.w].filter(function (k) { return k !== m.last; }), k = pick(st.r, list), x = T[k].make(st.r);
    m.last = k; m.tk = { id: ++st.tid, k: k, w: m.w, p: x.p, s: x.s, err: 0, fini: false, pol: 0, polir: false, born: st.T + (delay || 0), at: st.T + (delay || 0), sent: 0 };
  }
  function startSeg(st) {
    set(st, 'route'); st.claims = {}; st.votes = {}; st.due = []; st.fx = []; st.fake = null; st.dark = 0; st.boost = 0; st.slow = 0; st.jourX = [];
    st.seglog = { liv: {}, def: {}, tools: {}, tby: {}, fails: [], av: 0, blur: 0, by: [0, 1, 2].map(function () { return {}; }) };
    crew(st).forEach(function (p) { var m = st.mem[p]; st.seglog.liv[p] = 0; st.seglog.def[p] = 0; if (st.seg) m.tok = Math.min(C.TOKEN_MAX, m.tok + 1); m.walk = 0; m.lens = 0; newTask(st, m, 0); });
    var key = st.evq[st.seg]; st.evt = { k: key, at: 14 + st.r() * 10, d: key === 'betes' ? 9 : key === 'tunnel' ? 10 : 12, on: false, n: 0, need: 0, end: false };
  }
  function add(st, w, v) { if (st.ph === 'route') st.g[w] = clamp(st.g[w] + v, 0, 100); }

  function deliver(st, pid, m) {
    var tk = m.tk, w = m.w, v = value(st), sab = isSab(st, pid), L = st.seglog, bad = false, src = null;
    var err = tk.err;
    if (tk.polir && !(sab && !m.lock)) { err = 0; v *= 1.2; }
    var tag = null, i;
    for (i = 0; i < st.fx.length; i++) if (st.fx[i].w === w && st.fx[i].n > 0 && st.fx[i].by !== pid) { tag = st.fx[i]; tag.n--; break; }
    if (tag && tag.bad && !tk.polir) { err = Math.max(err, 2); src = tag.rec; } else if (tag && !tag.bad) err = 0;
    v *= err === 0 ? 1 : err === 1 ? 0.75 : 0.5;
    if (st.boost > 0) v *= 1.5; if (st.slow > 0) v *= 0.5; if (evOn(st, 'vent')) v *= 1.5; if (m.lock) v *= 0.6;
    add(st, w, v);
    var who = crew(st).filter(function (p) { return st.mem[p].w === w; });
    if (tk.polir && sab && !m.lock) { bad = true; var rec = sabLog(st, pid, 'bacle', w, 0); st.due.push({ t: 5 + st.r() * 5, w: w, v: C.DMG[Math.min(8, st.n0)], who: who, pid: pid, rec: rec }); }
    else if (err >= 1) { bad = true; st.due.push({ t: 5 + st.r() * 5, w: w, v: value(st) * 0.55, who: who, pid: pid, rec: src }); }
    L.liv[pid] = (L.liv[pid] || 0) + 1; L.by[w][pid] = 1; if (bad) { L.def[pid] = (L.def[pid] || 0) + 1; m.def++; } m.liv++;
    emit(st, 'liv', pid, w);
    newTask(st, m, 0.35);
  }
  function evOn(st, k) { return !!(st.evt && st.evt.on && st.evt.k === k); }
  function useTool(st, pid, m, key) {
    var sab = isSab(st, pid), w = m.w, L = st.seglog, rec;
    if (m.tok <= 0 || m.tcd > 0 || m.lock || m.walk > 0) return;
    m.tok--; m.tcd = 6; m.tools++; L.tools[key] = (L.tools[key] || 0) + 1; L.tby[pid] = (L.tby[pid] || 0) + 1; m.used = [key, st.T];
    var unit = 14;
    if (sab) {
      rec = sabLog(st, pid, key, w, 0);
      if (key === 'vanne') st.due.push({ t: 4 + st.r() * 4, leak: 10, w: w, v: C.DMG[Math.min(8, st.n0)] * 0.9, rec: rec, tool: 1 });
      else if (key === 'etiquettes') st.fx.push({ w: w, n: 2, bad: true, by: pid, rec: rec });
      else if (key === 'frein') { st.slow = 12; st.boost = 0; }
      else if (key === 'carnet') { L.blur++; }
      else if (key === 'mano') { var lo = st.g.indexOf(Math.min.apply(null, st.g)); st.fake = { w: lo, v: 78 + Math.round(st.r() * 14), t: 14 }; }
      else if (key === 'fusible') { st.dark = 9; emit(st, 'noir'); }
    } else {
      if (key === 'vanne') { add(st, w, unit); st.due = st.due.filter(function (d) { return !(d.w === w && (d.leak)); }); }
      else if (key === 'etiquettes') { st.fx = st.fx.filter(function (f) { return !(f.w === w && f.bad); }); st.fx.push({ w: w, n: 2, bad: false, by: null }); }
      else if (key === 'frein') { st.boost = 12; st.slow = 0; }
      else if (key === 'carnet') { st.jourX.push(pid); }
      else if (key === 'mano') { m.lens = 12; }
      else if (key === 'fusible') { if (st.dark > 0) { st.dark = 0; } emit(st, 'lum'); WAG.forEach(function (x) { add(st, x, 5); }); }
    }
  }
  function breakAxle(st, w) {
    st.ess--; st.seglog.av++; emit(st, 'av', w); st.g[w] = 42;
    if (st.ess <= 0) { st.ess = 0; startFilm(st, 'derail'); }
  }

  /* ---------- journal du train : uniquement des faits, sauf si quelqu'un a trafiqué le carnet ---------- */
  function journal(st) {
    var L = st.seglog, r = st.r, all = crew(st), out = [], max = all.length >= 6 ? 3 : 2;
    var tools = TOOLS.filter(function (k) { return L.tools[k]; }).map(function (k) { return [k, L.tools[k]]; });
    out.push({ k: 'outils', l: tools });
    var fails = shuffle(r, L.fails).sort(function (a, b) { return b.v - a.v; }).slice(0, max).map(function (f) {
      var size = Math.max(1, Math.min(all.length - 2, all.length >= 6 ? 3 : 2)), o = shuffle(r, f.who.filter(function (p) { return p !== f.pid && !st.gone[p]; })).slice(0, size);
      shuffle(r, all).forEach(function (p) { if (o.length < size && p !== f.pid && o.indexOf(p) < 0) o.push(p); }); // passés par là un peu avant
      return { k: 'def', w: f.w, who: shuffle(r, o.concat([f.pid])), _c: f.pid };
    });
    if (L.blur) {
      var blur = L.blur;
      fails.forEach(function (f) { if (blur > 0) { var others = all.filter(function (p) { return f.who.indexOf(p) < 0; }); if (others.length) { f.who = f.who.map(function (p) { return p === f._c ? pick(r, others) : p; }); blur--; } } });
      if (blur > 0) { var inn = shuffle(r, all.filter(function (p) { return !isSab(st, p); })).slice(0, 2); if (inn.length) out.push({ k: 'def', w: ri(r, 0, 2), who: inn }); }
    }
    fails.forEach(function (f) { out.push({ k: 'def', w: f.w, who: f.who }); });
    st.jourX.forEach(function (by) {
      var o = all.filter(function (p) { return p !== by; }); if (!o.length) return; var x = pick(r, o);
      out.push({ k: 'loupe', p: x, d: L.def[x] || 0 });
    });
    out.push({ k: 'liv', l: all.map(function (p) { return [p, L.liv[p] || 0]; }) });
    if (L.av) out.push({ k: 'av', n: L.av });
    st.jour.push(out.slice(0, 7));
  }
  function endSeg(st) {
    // ce qui devait lâcher lâche au freinage : rien n'est perdu
    st.due.forEach(function (d) { if (!d.leak) fail(st, d); });
    if (st.ph === 'film') return;
    crew(st).forEach(function (p) { st.mem[p].tk = null; st.mem[p].lock = false; });
    journal(st); st.evt = null; st.seg++;
    // l'usure suit l'allure réelle du groupe : une équipe tranquille n'est pas condamnée d'avance
    var tot = 0, nb = 0; Object.keys(st.seglog.liv).forEach(function (p) { if (!st.gone[p]) { tot += st.seglog.liv[p]; nb++; } });
    st.pace = clamp(0.35 + 0.65 * (tot / Math.max(1, nb)) / C.PACE, 0.62, 1.55);
    set(st, 'gare');
  }
  function last(st) { return st.seg >= st.N; }
  function hasVote(st) { return st.seg >= 2; }
  function gareS(st) { return last(st) ? C.FIN_DISC_S : hasVote(st) ? C.DISC_S : C.GARE_S; }
  function fail(st, d) {
    var before = st.g[d.w]; add(st, d.w, -d.v); st.seglog.fails.push({ w: d.w, pid: d.pid, who: d.who, v: d.v }); if (d.rec) d.rec.hit = Math.round((d.rec.hit || 0) + before - st.g[d.w]);
    emit(st, 'def', d.w, Math.round(d.v));
    if (st.g[d.w] <= 0) breakAxle(st, d.w);
  }

  /* ---------- votes ---------- */
  function votesNeeded(st) { return last(st) ? Math.max(1, st.sab.filter(function (p) { return !st.gone[p]; }).length) : 1; }
  function tally(st) { var c = {}; humans(st).forEach(function (p) { (st.votes[p] || []).forEach(function (x) { c[x] = (c[x] || 0) + 1; }); }); return c; }
  function top(c, k) {
    var ids = Object.keys(c).filter(function (x) { return x !== '0'; }).sort(function (a, b) { return c[b] - c[a]; }), out = [];
    for (var i = 0; i < ids.length && out.length < k; i++) { var tie = ids.filter(function (x) { return c[x] === c[ids[i]] && out.indexOf(x) < 0; }); if (tie.length > k - out.length) break; out = out.concat(tie); i = -1; ids = ids.filter(function (x) { return out.indexOf(x) < 0; }); if (!ids.length) break; }
    return out;
  }
  function closeVote(st) {
    var c = tally(st), fin = last(st), k = votesNeeded(st), out = top(c, k);
    var loyal = humans(st).filter(function (p) { return !isSab(st, p); });
    if (fin) {
      if (humans(st).length <= 2) {
        // à deux : chaque loyal doit avoir désigné le saboteur
        var ok = loyal.length > 0 && loyal.every(function (p) { return (st.votes[p] || []).some(function (x) { return isSab(st, x); }); });
        out = ok ? st.sab.slice() : [];
      }
      loyal.forEach(function (p) { if ((st.votes[p] || []).some(function (x) { return isSab(st, x); })) st.mem[p].flair = 1; });
      st.out = out.filter(function (p) { return isSab(st, p); }); st.outAll = out;
      st.finVotes = {}; humans(st).forEach(function (p) { st.finVotes[p] = st.votes[p] || []; });
      var here = st.sab.filter(function (p) { return !st.gone[p] && st.out.indexOf(p) < 0; });
      st.blow = here.length * (st.nsab > 1 ? C.BLOW2 : C.BLOW);
      st.essB = st.ess; st.ess = Math.max(0, st.ess - st.blow);
      startFilm(st, st.ess > 0 ? 'arrive' : 'viaduc');
      return;
    }
    var pass = c['0'] || 0, w = out.length === 1 && c[out[0]] > pass ? out[0] : null;
    if (w) st.mem[w].lock = true;
    st.verdict = { out: w, c: Object.keys(c).filter(function (x) { return x !== '0'; }).map(function (x) { return [x, c[x]]; }), pass: pass };
    set(st, 'verdict');
  }

  /* ---------- fin ---------- */
  function startFilm(st, why) {
    if (st.ph === 'film' || st.ph === 'fin') return;
    st.why = why; st.win = why === 'arrive' || why === 'parti' ? 'equipe' : 'sab';
    if (st.essB === undefined) { st.essB = st.ess; st.blow = 0; st.out = st.out || []; st.outAll = st.outAll || []; }
    st.cut = st.film.slice().sort(function (a, b) { return (b.hit + (b.k === 'bacle' ? 0 : 14)) - (a.hit + (a.k === 'bacle' ? 0 : 14)); }).slice(0, 8).sort(function (a, b) { return a.at - b.at; })
      .map(function (f) { return [f.at, f.p, f.k, f.w, f.hit]; });
    crew(st).forEach(function (p) { st.mem[p].tk = null; });
    set(st, 'film'); st.filmS = 6 + st.cut.length * 1.35 + 4.2;
  }
  function result(st) {
    var h = humans(st), lines = [['Essieux restants', st.ess + ' / ' + st.essMax], ['Sabotages', String(st.film.length)], ['Saboteur démasqué', st.out.length ? 'oui' : 'non']];
    if (st.sab[0] === NPC) {
      var win = st.win === 'equipe';
      return { coop: { win: win, stars: !win ? 0 : st.ess >= 3 ? 3 : st.ess === 2 ? 2 : 1, label: win ? 'Ferraille démasqué, train sauvé' : 'Ferraille vous a bien eus', lines: lines } };
    }
    var ranks = {}; // 0 = camp vainqueur ; chez les perdants, ceux qui avaient vu juste passent devant
    h.forEach(function (p) { var s = isSab(st, p), w = (st.win === 'sab') === s; ranks[p] = w ? 0 : st.mem[p].flair ? 1 : 2; });
    return { ranks: ranks };
  }

  function phaseS(st) {
    return st.ph === 'role' ? C.ROLE_S : st.ph === 'route' ? C.ROUTE_S : st.ph === 'gare' ? gareS(st) : st.ph === 'vote' ? C.VOTE_S : st.ph === 'verdict' ? C.VERDICT_S : st.ph === 'film' ? st.filmS : 0;
  }
  function allReady(st) { return humans(st).every(function (p) { return st.rdy[p] || st.away[p]; }) && humans(st).some(function (p) { return st.rdy[p]; }); }
  function hostTick(st, dt) {
    if (st.ph === 'fin') return null;
    st.t += dt; st.T += dt;
    if (st.duo && st.ph !== 'film' && !st.gone[NPC]) { var m = bot(snapshot(st, NPC), NPC, 'normal'); if (m) hostInput(st, NPC, m, true); }
    var left = phaseS(st) - st.t;
    if (st.ph === 'role') { if (left <= 0 || (st.t > 3 && allReady(st))) startSeg(st); }
    else if (st.ph === 'route') { tickRoute(st, dt); if (st.ph === 'route' && st.t >= C.ROUTE_S) endSeg(st); }
    else if (st.ph === 'gare') { if (left <= 0 || (st.t > 4 && allReady(st))) { if (hasVote(st)) { st.votes = {}; set(st, 'vote'); } else startSeg(st); } }
    else if (st.ph === 'vote') { if (left <= 0 || (st.t > 1.5 && humans(st).every(function (p) { return st.votes[p] || st.away[p]; }))) closeVote(st); }
    else if (st.ph === 'verdict') { if (left <= 0) startSeg(st); }
    else if (st.ph === 'film') { if (left <= 0) { set(st, 'fin'); st.res = result(st); return st.res; } }
    return null;
  }
  function tickRoute(st, dt) {
    var i, d, e = st.evt;
    if (e && !e.end) {
      if (!e.on && st.t >= e.at) { e.on = true; e.t0 = st.t; e.need = Math.round(crew(st).length * 7); emit(st, 'evt', e.k); }
      if (e.on && (st.t >= e.t0 + e.d || (e.k === 'betes' && e.n >= e.need))) {
        e.on = false; e.end = true;
        if (e.k === 'betes') { if (e.n >= e.need) { add(st, 2, 10); emit(st, 'ouf'); } else { add(st, 2, -20); emit(st, 'aie'); } }
      }
    }
    st.dark = Math.max(0, st.dark - dt); st.boost = Math.max(0, st.boost - dt); st.slow = Math.max(0, st.slow - dt);
    if (st.fake) { st.fake.t -= dt; if (st.fake.t <= 0) st.fake = null; }
    WAG.forEach(function (w) {
      var k = w === 0 && evOn(st, 'montee') || w === 1 && evOn(st, 'sable') || w === 2 && (evOn(st, 'gel') || evOn(st, 'orage')) ? 2 : 1;
      add(st, w, -C.DRAIN * st.dif * st.pace * k * dt * (0.9 + 0.07 * st.seg));
    });
    for (i = 0; i < st.due.length; i++) {
      d = st.due[i]; d.t -= dt; if (d.t > 0) continue;
      if (d.leak) { if (!d.on) { d.on = true; d.l0 = d.leak; emit(st, 'fuite', d.w); } var x = Math.min(dt, d.leak); d.leak -= x; var b = st.g[d.w]; add(st, d.w, -d.v * x / d.l0); d.rec.acc = (d.rec.acc || 0) + b - st.g[d.w]; d.rec.hit = Math.round(d.rec.acc); if (d.leak <= 0) st.due.splice(i--, 1); }
      else { st.due.splice(i--, 1); fail(st, d); if (st.ph !== 'route') return; }
    }
    for (i = 0; i < 3; i++) if (st.g[i] <= 0) { breakAxle(st, i); if (st.ph !== 'route') return; }
    crew(st).forEach(function (p) {
      var m = st.mem[p]; m.tcd = Math.max(0, m.tcd - dt); m.lens = Math.max(0, m.lens - dt);
      if (m.walk > 0) { m.walk -= dt; if (m.walk <= 0) { m.walk = 0; newTask(st, m, 0); } }
      if (m.tk && m.tk.pol > 0) { m.tk.pol -= dt; if (m.tk.pol <= 0) deliver(st, p, m); }
      else if (m.tk && st.T - m.tk.born > C.TASK_S) newTask(st, m, 0); // tâche abandonnée : on en propose une autre
    });
  }

  function hostInput(st, pid, m, inner) {
    if (!m || typeof m !== 'object' || (pid === NPC && !inner)) return;
    var me = st.mem[pid]; if (!me || st.gone[pid]) return;
    if (m.t === 'ok') { if ((st.ph === 'role' || st.ph === 'gare') && m.ph === st.ph && m.s === st.seg) st.rdy[pid] = m.off ? 0 : 1; return; }
    if (st.ph === 'route') {
      if (m.t === 'go') { if (int(m.w, 0, 2) && m.w !== me.w && me.walk <= 0 && !(me.tk && me.tk.pol > 0)) { me.w = m.w; me.walk = C.WALK_S; me.tk = null; } return; }
      if (m.t === 'outil') { if (D.TOOLS[m.k] && TOOLS.indexOf(m.k) >= 0) useTool(st, pid, me, m.k); return; }
      if (m.t === 'sif') { if (evOn(st, 'betes')) { var now = st.T; if (now - (me.sif || -1) >= 0.07) { me.sif = now; st.evt.n++; } } return; }
      var tk = me.tk; if (!tk || m.id !== tk.id) return;
      if (m.t === 'a' && !tk.fini) {
        if (st.T < tk.born - 0.4) return;
        if (T[tk.k].act(tk, m, Math.max(0, st.T - tk.at), st.T - tk.born)) { tk.at = st.T; if (T[tk.k].done(tk)) tk.fini = true; }
        return;
      }
      if (m.t === 'liv' && tk.fini && tk.pol <= 0 && st.T - tk.born > 1) { if (m.q) { tk.polir = true; tk.pol = C.POLISH_S; } else deliver(st, pid, me); }
      return;
    }
    if (st.ph === 'gare') {
      if (m.t === 'insp') {
        if (me.insp <= 0 || !st.seglog) return; var L = st.seglog;
        if (int(m.w, 0, 2)) { me.insp--; me.notes.push({ s: st.seg, w: m.w, l: Object.keys(L.by[m.w]).filter(function (p) { return !st.gone[p]; }), d: L.fails.filter(function (f) { return f.w === m.w; }).length }); }
        else if (typeof m.p === 'string' && st.mem[m.p] && !st.gone[m.p] && m.p !== pid && !me.notes.some(function (x) { return x.s === st.seg && x.p === m.p; })) { me.insp--; me.notes.push({ s: st.seg, p: m.p, l: L.liv[m.p] || 0, d: Math.min(2, L.def[m.p] || 0), o: L.tby[m.p] || 0 }); }
        return;
      }
      if (m.t === 'dire') { if (typeof m.p === 'string' && st.mem[m.p] && !st.gone[m.p] && m.p !== pid) { var v = m.v === 1 ? 1 : 0, old = st.claims[pid]; if (old && old[0] === m.p && old[1] === v) delete st.claims[pid]; else st.claims[pid] = [m.p, v]; } return; }
      return;
    }
    if (st.ph === 'vote' && m.t === 'vote' && pid !== NPC && m.s === st.seg && !st.votes[pid]) {
      var k = votesNeeded(st), a = Array.isArray(m.v) ? m.v : [], seen = {};
      a = a.filter(function (x) { if (typeof x !== 'string' || seen[x] || x === pid) return false; seen[x] = 1; return x === '0' ? !last(st) : st.mem[x] && !st.gone[x]; });
      if (!a.length || a.length > k) return;
      st.votes[pid] = a;
    }
  }
  function hostLeave(st, pid) {
    if (!st.mem[pid] || st.gone[pid]) return; st.gone[pid] = 1; delete st.rdy[pid]; delete st.votes[pid]; delete st.claims[pid];
    if (st.ph === 'film' || st.ph === 'fin') return;
    var h = humans(st);
    if (!h.length || (h.length === 1 && !(st.duo && st.sab[0] === NPC)) || st.sab.every(function (p) { return st.gone[p]; })) startFilm(st, st.sab.every(function (p) { return st.gone[p]; }) ? 'parti' : isSab(st, h[0]) ? 'seul' : 'parti');
  }
  function hostConn(st, pid, on) { if (on) delete st.away[pid]; else st.away[pid] = 1; }

  /* ======================= snapshot ======================= */
  function snapshot(st, pid) {
    var me = st.mem[pid] || {}, all = crew(st), route = st.ph === 'route', over = st.ph === 'film' || st.ph === 'fin';
    var dark = route && (st.dark > 0 || evOn(st, 'tunnel')), lens = me.lens > 0, sab = isSab(st, pid);
    var g = st.g.map(function (v, i) { return Math.round(st.fake && st.fake.w === i && !lens ? Math.max(v, st.fake.v) : v); });
    var s = {
      ph: st.ph, seg: st.seg, N: st.N, line: st.line, left: Math.max(0, Math.ceil(phaseS(st) - st.t)), k: route ? Math.round(st.t / C.ROUTE_S * 100) / 100 : 0,
      g: dark && !lens ? null : g, ess: over && st.essB !== undefined ? st.essB : st.ess, essMax: st.essMax, nsab: st.nsab, duo: st.duo ? 1 : 0,
      crew: all.map(function (p) { var m = st.mem[p]; return [p, m.w, m.lock ? 1 : 0, m.walk > 0 ? 1 : 0]; }), ev: st.ev,
      // --- ce qui suit n'appartient qu'à ce joueur ---
      me: { r: sab ? 1 : 0, pal: sab ? st.sab.filter(function (p) { return p !== pid; }) : [], tok: me.tok || 0, cd: Math.ceil(me.tcd || 0), insp: me.insp || 0, lock: me.lock ? 1 : 0, notes: me.notes || [], liv: me.liv || 0 }
    };
    if (route) {
      if (st.evt && st.evt.on) s.evt = { k: st.evt.k, left: Math.ceil(st.evt.t0 + st.evt.d - st.t), n: st.evt.n, need: st.evt.need };
      if (me.tk) { var t = me.tk; s.tk = { id: t.id, k: t.k, p: t.p, s: t.s, err: t.err, fini: t.fini ? 1 : 0, pol: t.pol > 0 ? 1 : 0 }; if (st.T < t.born) s.tk = null; }
      if (lens) s.me.lens = { t: Math.ceil(me.lens), f: WAG.filter(function (w) { return st.due.some(function (d) { return d.w === w && d.leak; }); }) };
      if (me.used && st.T - me.used[1] < 2) s.me.used = me.used[0];
      s.T = Math.round(st.T * 20) / 20;
    }
    if (st.ph === 'role') s.rdy = Object.keys(st.rdy).filter(function (p) { return st.rdy[p]; });
    if (st.ph === 'gare') { s.j = st.jour[st.jour.length - 1]; s.rdy = Object.keys(st.rdy).filter(function (p) { return st.rdy[p]; }); s.cl = st.claims; s.vote = hasVote(st) ? (last(st) ? 2 : 1) : 0; }
    if (st.ph === 'vote') { s.fin = last(st) ? 1 : 0; s.nv = votesNeeded(st); s.voted = Object.keys(st.votes); s.my = st.votes[pid] || null; s.j = st.jour[st.jour.length - 1]; s.cl = st.claims; }
    if (st.ph === 'verdict') s.vd = st.verdict;
    if (over) {
      s.f = { sab: st.sab, why: st.why, win: st.win, cut: st.cut, out: st.out, outAll: st.outAll, blow: st.blow, essF: st.ess, votes: st.finVotes || {}, t: Math.round(st.ph === 'fin' ? st.filmS * 10 : st.t * 10) / 10, len: st.filmS,
        stats: Object.keys(st.mem).map(function (p) { var m = st.mem[p]; return [p, m.liv, m.def, m.flair]; }) };
    }
    // mémoire de déduction des robots : que des informations déjà vues par ce joueur (journaux publics + ses notes). Jamais sérialisé.
    if (st.bots[pid] || st.away[pid] || pid === NPC) Object.defineProperty(s, '_mem', { value: { jour: st.jour, lockH: st.hist, since: st.T - (me.tk ? me.tk.at : 0), age: st.T - (me.tk ? me.tk.born : 0) }, enumerable: false });
    return s;
  }

  /* ======================= robots ======================= */
  function suspicion(s, pid) {
    var sc = {}, b = s._mem || { jour: [] };
    s.crew.forEach(function (c) { if (c[0] !== pid) sc[c[0]] = 0; });
    b.jour.forEach(function (j) {
      j.forEach(function (l) {
        if (l.k === 'def') { var o = l.who.filter(function (p) { return p !== pid; }); o.forEach(function (p) { if (sc[p] !== undefined) sc[p] += (o.length === l.who.length ? 1 : 1.15) / o.length; }); }
        else if (l.k === 'loupe' && sc[l.p] !== undefined) sc[l.p] += l.d ? 0.7 * l.d : -0.4;
      });
    });
    s.me.notes.forEach(function (n) { if (n.p && sc[n.p] !== undefined) sc[n.p] += n.d >= 2 ? 1.1 : n.d === 1 ? 0.2 : -0.5; });
    if (s.cl) for (var k in s.cl) if (k !== pid && sc[s.cl[k][0]] !== undefined) sc[s.cl[k][0]] += s.cl[k][1] ? 0.22 : -0.1;
    return sc;
  }
  function best(sc, noise) { var b = null, v = -99; for (var k in sc) { var x = sc[k] + Math.random() * noise; if (x > v) { v = x; b = k; } } return b; }
  var PACE = { facile: 10.5, normal: 7.4, fort: 6 }, ERR = { facile: 0.09, normal: 0.05, fort: 0.025 }, NOISE = { facile: 1.6, normal: 0.95, fort: 0.35 };
  function bot(s, pid, level) {
    var L = PACE[level] ? level : 'normal', dt = 0.05, me = s.me, R = Math.random, mem = s._mem || { since: 1, age: 5 };
    if (s.ph === 'role') return R() < 0.02 && s.rdy.indexOf(pid) < 0 ? { t: 'ok', ph: 'role', s: s.seg } : null;
    if (s.ph === 'route') {
      if (s.evt && s.evt.k === 'betes' && R() < (L === 'facile' ? 0.05 : 0.09)) return { t: 'sif' };
      var here = 0, w = 0, cnt = [0, 0, 0]; s.crew.forEach(function (c) { cnt[c[1]]++; if (c[0] === pid) w = c[1]; }); here = cnt[w];
      var g = s.g || [50, 50, 50], low = g.indexOf(Math.min.apply(null, g));
      if (me.tok > 0 && !me.cd && !me.lock && R() < (me.r ? 0.0032 : 0.0022) * (L === 'facile' ? 0.6 : 1)) {
        if (me.r) return { t: 'outil', k: here >= 1 && R() < 0.42 ? 'vanne' : TOOLS[Math.floor(R() * 6)] };
        return { t: 'outil', k: R() < 0.4 ? 'vanne' : TOOLS[Math.floor(R() * 6)] };
      }
      var tk = s.tk; if (!tk) return null;
      if (tk.pol) return null;
      if (tk.fini) {
        if (R() > 0.07) return null;
        if (me.r && !me.lock) return { t: 'liv', id: tk.id, q: R() < (here >= 2 ? 0.62 : 0.3) * (L === 'facile' ? 0.75 : L === 'fort' ? 1.1 : 1) ? 1 : 0 };
        return { t: 'liv', id: tk.id, q: tk.err && R() < (L === 'facile' ? 0.3 : L === 'fort' ? 0.75 : 0.5) ? 1 : 0 };
      }
      if (mem.age < 0.6 && R() < 0.3) { // au début d'une tâche : aller là où c'est utile
        if (g[low] < g[w] - 14 && cnt[low] <= Math.ceil(s.crew.length / 2)) return { t: 'go', w: low };
        if (g[w] > 88) return { t: 'go', w: low };
      }
      var df = T[tk.k]; if (R() > dt * df.steps / PACE[L]) return null;
      var a = df.bot(tk, R() < ERR[L], mem.age); if (!a) return null;
      a.t = 'a'; a.id = tk.id; return a;
    }
    if (s.ph === 'gare') {
      var mineIns = me.notes.some(function (n) { return n.s === s.seg; }), sc = suspicion(s, pid);
      if (me.insp > 0 && !mineIns && s.seg >= (L === 'facile' ? 1 : 2) && R() < 0.03) return { t: 'insp', p: best(sc, NOISE[L]) };
      if (s.vote && !(s.cl && s.cl[pid]) && R() < 0.012) {
        if (me.r) me.pal.forEach(function (p) { sc[p] = -9; });
        var b = best(sc, NOISE[L] + 0.2); return b ? { t: 'dire', p: b, v: 1 } : null;
      }
      return R() < 0.0045 && s.rdy.indexOf(pid) < 0 ? { t: 'ok', ph: 'gare', s: s.seg } : null;
    }
    if (s.ph === 'vote' && !s.my && R() < 0.02) {
      var c = suspicion(s, pid), out = [], v0 = 0; if (me.r) me.pal.forEach(function (p) { c[p] = -9; });
      for (var i = 0; i < s.nv; i++) { var x = best(c, NOISE[L]); if (!x) break; v0 = Math.max(v0, c[x]); out.push(x); delete c[x]; }
      if (!s.fin && v0 < 0.85 && !me.r) out = ['0'];
      return out.length ? { t: 'vote', s: s.seg, v: out } : null;
    }
    return null;
  }

  global.SaboteurCore = { C: C, T: T, TOOLS: TOOLS, BY_W: BY_W, NPC: NPC, lane: lane, rng: rngOf, hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot,
    _t: { startSeg: startSeg, endSeg: endSeg, startFilm: startFilm, closeVote: closeVote, top: top, value: value, crew: crew, journal: journal } };
})(typeof window !== 'undefined' ? window : globalThis);
