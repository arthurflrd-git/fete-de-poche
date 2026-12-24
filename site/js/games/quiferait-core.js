/* Qui ferait ça ? — règles (hôte), sans DOM. Expose QuiCore.
 *
 * annonce (nom de l'épreuve) → vote (secret) → suspense → reveal → … → portraits (un par personne) → palmares → fin
 * Épreuves à 3 et plus :  vote  « Qui pourrait… ? »              duel  deux personnes face à face
 *                         non   « Qui ne pourrait jamais… ? »    soi   vote + « est-ce que ce sera toi ? »
 *                         moi   « Et toi, tu pourrais… ? » + deviner le nombre de oui
 * À 2 joueurs :           duo   ta réponse (toi, l'autre, les deux, personne) + deviner la réponse de l'autre   ·   dnon  pareil, à l'envers
 *                         oui   « tu pourrais ? » oui ou non + deviner le oui ou non de l'autre
 * Points à 3+ : voter comme la majorité +2 (ex æquo +1) · se reconnaître : oui juste +3, non juste +1 · nombre de oui exact +3, à un près +1 (à 5 et plus)
 * Points à 2 : réponse de l'autre devinée +3 (oui/non : +2) · même réponse +1 chacun. La dernière question compte double.
 *
 * Anonymat : seuls les totaux circulent. Chacun ne reçoit que SES points de la question ; les scores des autres restent cachés jusqu'au palmarès,
 * sinon il suffirait de regarder qui gagne des points pour savoir qui a voté quoi.
 */
(function (global) {
  'use strict';
  var T = { annonce: 2, premiere: 3.4, vote: 14, double: 18, suspense: 1.8, reveal: 7.5, portrait: 4, palmares: 5 };
  var LEN = { court: 8, normal: 12, long: 16 };
  // a : réponse principale, b : pari secondaire
  var VAR = {
    vote: { a: 'qui' }, duel: { a: 'duel' }, non: { a: 'qui' }, soi: { a: 'qui', b: 'oui' }, moi: { a: 'oui', b: 'nombre' },
    duo: { a: 'quatre', b: 'quatre' }, dnon: { a: 'quatre', b: 'quatre' }, oui: { a: 'oui', b: 'oui' }
  };
  function data() { return global.QuiData; }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[rnd(a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function active(st) { return st.pids.filter(function (p) { return !st.gone[p]; }); }
  function go(st, ph, dur) { st.ph = ph; st.t = 0; st.dur = dur; }

  function hostInit(players, opts) {
    opts = opts || {};
    var st = {
      pids: players.map(function (p) { return p.pid; }), bots: {}, gone: {}, sc: {}, ph: '', t: 0, dur: 0, r: 0, R: LEN[opts.longueur] || LEN.normal,
      cat: data().CATS[opts.categorie] ? opts.categorie : null, simple: opts.epreuves === 'classique', used: {}, vus: {}, bag: [], cbag: [], pbag: [], rec: {}, sage: {}, tit: {}, seed: rnd(1e9), rep: false, cur: null
    };
    players.forEach(function (p) { st.sc[p.pid] = 0; st.rec[p.pid] = {}; st.sage[p.pid] = 0; st.tit[p.pid] = []; if (p.bot) st.bots[p.pid] = 1; });
    startRound(st); return st;
  }
  function pickSit(st) {
    var cat = st.cat; if (!cat) { if (!st.cbag.length) st.cbag = shuffle(Object.keys(data().CATS)); cat = st.cbag.pop(); }
    var a = data().SITS.filter(function (s) { return s.c === cat && !st.used[s.i]; }); if (!a.length) a = data().SITS.filter(function (s) { return !st.used[s.i]; });
    var s = pick(a); st.used[s.i] = 1; return s;
  }
  function pickVar(st, duo) {
    var last = st.r >= st.R;
    if (st.simple) return duo ? 'duo' : 'vote';
    if (duo) { if (st.r <= 2 || last) return 'duo'; } else if (st.r <= 2 || last) return 'vote';
    if (!st.bag.length || st.bagDuo !== duo) { st.bagDuo = duo; st.bag = shuffle(duo ? ['duo', 'oui', 'dnon', 'duo', 'oui'] : ['vote', 'duel', 'moi', 'non', 'soi']); if (st.bag[st.bag.length - 1] === (st.cur && st.cur.v0)) st.bag.reverse(); }
    return st.bag.pop();
  }
  function setVar(st, c, v) {
    c.v0 = v; c.v = {}; delete c.duel;
    if (v === 'duel') {
      var act = active(st); st.pbag = st.pbag.filter(function (p) { return !st.gone[p]; });
      if (st.pbag.length < 2) { var keep = st.pbag; st.pbag = shuffle(act.filter(function (p) { return keep.indexOf(p) < 0; })).concat(keep); }
      c.duel = [st.pbag.pop(), st.pbag.pop()];
    }
  }
  function startRound(st) {
    st.r++; var act = active(st), duo = act.length === 2, c = { s: pickSit(st), gain: {}, clap: {}, ok: {}, x2: st.r >= st.R };
    var v = pickVar(st, duo); setVar(st, c, v); st.cur = c;
    c.neuf = !st.vus[v]; st.vus[v] = 1; go(st, 'annonce', c.neuf || c.x2 ? T.premiere : T.annonce);
  }
  function need(c) { return VAR[c.v0].b ? 2 : 1; }
  function done(c, p) { var x = c.v[p]; return !!x && x.a !== undefined && (need(c) < 2 || x.b !== undefined); }
  function valid(st, kind, x) {
    var act = active(st), c = st.cur;
    if (kind === 'qui') return typeof x === 'string' && act.indexOf(x) >= 0;
    if (kind === 'duel') return typeof x === 'string' && c.duel.indexOf(x) >= 0;
    if (kind === 'quatre') return x === '+' || x === '0' || (typeof x === 'string' && act.indexOf(x) >= 0);
    if (kind === 'oui') return x === 0 || x === 1;
    return typeof x === 'number' && x % 1 === 0 && x >= 0 && x <= act.length;
  }
  function add(st, p, n) { if (!n) return; if (st.cur.x2) n *= 2; st.sc[p] += n; st.cur.gain[p] = (st.cur.gain[p] || 0) + n; }

  function reveal(st) {
    var c = st.cur, act = active(st), v0 = c.v0, X = data().TXT, n = {}, top = 0, vs = act.filter(function (p) { return c.v[p] && c.v[p].a !== undefined; });
    act.forEach(function (p) { c.gain[p] = 0; });
    if (VAR[v0].a === 'quatre' || v0 === 'oui') { // à deux
      var A = act[0], B = act[1], va = c.v[A] || {}, vb = c.v[B] || {};
      if (B !== undefined) { if (va.b !== undefined && va.b === vb.a) add(st, A, v0 === 'oui' ? 2 : 3); if (vb.b !== undefined && vb.b === va.a) add(st, B, v0 === 'oui' ? 2 : 3); }
      c.same = va.a !== undefined && va.a === vb.a; if (c.same) { add(st, A, 1); add(st, B, 1); }
      act.forEach(function (p) {
        var x = (c.v[p] || {}).a; if (x === undefined) return;
        if (v0 === 'oui') { if (x === 1) vote(st, p, 1); return; }
        act.forEach(function (q) { if (x === q || x === '+') { if (v0 === 'dnon') st.sage[q]++; else vote(st, q, 1); } });
      });
      // un titre seulement si les deux tombent d'accord
      c.top = c.same && v0 !== 'oui' ? (va.a === '+' ? act.slice() : va.a === '0' ? [] : [va.a]) : []; c.sans = !c.top.length;
    } else if (v0 === 'moi') {
      c.nb = vs.filter(function (p) { return c.v[p].a === 1; }).length; c.top = [];
      act.forEach(function (p) { var b = (c.v[p] || {}).b; if (b === undefined) return; if (b === c.nb) add(st, p, 3); else if (act.length >= 5 && Math.abs(b - c.nb) === 1) add(st, p, 1); });
      c.txt = !vs.length ? pick(X.zero) : c.nb ? '' : pick(X.non);
    } else {
      vs.forEach(function (p) { var q = c.v[p].a; n[q] = (n[q] || 0) + 1; }); Object.keys(n).forEach(function (q) { top = Math.max(top, n[q]); if (v0 === 'non') st.sage[q] += n[q]; else vote(st, q, n[q]); });
      c.n = n; c.top = top >= 2 || (v0 === 'duel' && top) ? act.filter(function (q) { return n[q] === top; }) : [];
      vs.forEach(function (p) { if (c.top.indexOf(c.v[p].a) >= 0) add(st, p, c.top.length === 1 ? 2 : 1); });
      if (v0 === 'soi') { c.nb = 0; act.forEach(function (p) { var b = (c.v[p] || {}).b, me = c.top.indexOf(p) >= 0; if (b === 1) { c.nb++; if (me) add(st, p, 3); } else if (b === 0 && !me) add(st, p, 1); }); }
      c.txt = pick(!vs.length ? X.zero : !c.top.length ? X.perdu : c.top.length > 1 ? X.egal : v0 === 'duel' ? X.duel : top === act.length ? X.una : X.net);
    }
    if (c.top.length) { c.h = v0 === 'non' || v0 === 'dnon' ? pick(data().SAGE) : c.s.h; c.top.forEach(function (p) { st.tit[p].push(c.h); }); }
    go(st, 'reveal', T.reveal);
  }
  function vote(st, p, k) { var o = st.rec[p]; o[st.cur.s.c] = (o[st.cur.s.c] || 0) + k; }

  function portraits(st) {
    var X = data().TXT, used = {}, out = [];
    active(st).forEach(function (p) {
      var rec = st.rec[p], cats = shuffle(Object.keys(rec)).sort(function (a, b) { return rec[b] - rec[a]; }), tot = cats.reduce(function (a, c) { return a + rec[c]; }, 0), t = null;
      function free(a) { var f = a.filter(function (x) { return !used[x]; }); return f.length ? pick(f) : null; }
      if (!tot) t = free(st.sage[p] ? X.sage.concat(X.fantome) : X.fantome);
      else if (st.sage[p] > tot * 1.5) t = free(X.sage);
      if (!t && cats.length) t = free(data().CATS[cats[0]].p);
      if (!t) t = free(X.tous) || pick(X.tous);
      used[t] = 1; out.push({ p: p, c: cats[0] || '', t: t, n: tot, h: st.tit[p].length ? st.tit[p][st.tit[p].length - 1] : '', nh: st.tit[p].length });
    });
    st.port = shuffle(out); st.k = 0; go(st, 'portraits', T.portrait);
  }
  function result(st) {
    var act = active(st), ranks = {};
    st.pids.forEach(function (p) { ranks[p] = st.gone[p] ? 99 : act.filter(function (q) { return st.sc[q] > st.sc[p]; }).length; });
    return { ranks: ranks };
  }
  function hostTick(st, dt) {
    if (st.ph === 'fin') { if (!st.rep) { st.rep = true; return result(st); } return null; }
    st.t += dt; var act = active(st), c = st.cur, all = function (f) { return act.every(f); };
    if (act.length < 2) { go(st, 'fin', 0); return null; }
    if (st.ph === 'annonce' || st.ph === 'vote') {
      // des départs peuvent changer la nature de l'épreuve : on la rejoue aussitôt sous une forme qui a du sens
      if (act.length === 2 && VAR[c.v0].a !== 'quatre' && c.v0 !== 'oui') { setVar(st, c, 'duo'); go(st, 'annonce', T.premiere); return null; }
      if (c.duel && c.duel.some(function (p) { return st.gone[p]; })) { setVar(st, c, 'vote'); go(st, 'annonce', T.annonce); return null; }
    }
    switch (st.ph) {
      case 'annonce': if (st.t >= st.dur) go(st, 'vote', need(c) > 1 ? T.double : T.vote); break;
      case 'vote': if (st.t < st.dur - 0.9 && all(function (p) { return done(c, p); })) st.dur = st.t + 0.9; if (st.t >= st.dur) go(st, 'suspense', T.suspense); break;
      case 'suspense': if (st.t >= st.dur) reveal(st); break;
      case 'reveal': if (st.t >= st.dur || (st.t > 2.5 && all(function (p) { return c.ok[p]; }))) { if (st.r >= st.R) portraits(st); else startRound(st); } break;
      case 'portraits': while (st.k < st.port.length && st.gone[st.port[st.k].p]) { st.k++; st.t = 0; } if (st.k >= st.port.length) { go(st, 'palmares', T.palmares); break; } if (st.t >= st.dur) { st.k++; if (st.k >= st.port.length) go(st, 'palmares', T.palmares); else go(st, 'portraits', T.portrait); } break;
      case 'palmares': if (st.t >= st.dur) go(st, 'fin', 0); break;
    }
    return null;
  }
  function hostInput(st, pid, m) {
    if (!m || typeof m !== 'object' || m.r !== st.r || st.gone[pid] || st.pids.indexOf(pid) < 0) return;
    var c = st.cur;
    if (m.t === 'v') {
      if (st.ph !== 'vote' || (m.k !== 'a' && m.k !== 'b') || m.v !== c.v0) return;
      var kind = VAR[c.v0][m.k]; if (!kind || !valid(st, kind, m.x)) return;
      (c.v[pid] = c.v[pid] || {})[m.k] = m.x;
    } else if (m.t === 'clap') { if (st.ph === 'reveal' && (c.clap[pid] || 0) < 6) c.clap[pid] = (c.clap[pid] || 0) + 1; }
    else if (m.t === 'ok') { if (st.ph === 'reveal') c.ok[pid] = 1; }
  }
  function hostLeave(st, pid) {
    st.gone[pid] = 1; var c = st.cur; if (!c || st.ph === 'reveal') return; delete c.v[pid];
    Object.keys(c.v).forEach(function (p) { ['a', 'b'].forEach(function (k) { if (c.v[p][k] === pid) delete c.v[p][k]; }); });
  }
  function claps(st) { var c = st.cur, act = active(st), t = 0; act.forEach(function (p) { t += c.clap[p] || 0; }); return Math.min(10, Math.floor(t / (act.length * 6) * 12)); }
  function snapshot(st, pid) {
    var c = st.cur, act = active(st), s = { ph: st.ph, r: st.r, R: st.R, left: Math.max(0, Math.ceil(st.dur - st.t - 0.001)), dur: Math.round(st.dur * 10) / 10, act: act, v: c.v0, i: c.s.i };
    if (c.x2) s.x2 = 1; if (c.duel) s.duel = c.duel; if (c.neuf) s.neuf = 1; if (act.length === 2) s.duo = 1;
    if (st.sc[pid] !== undefined && st.ph !== 'fin' && st.ph !== 'palmares') s.me = st.sc[pid];
    if (st.ph === 'vote' || st.ph === 'suspense') { s.c = c.v[pid] || {}; s.nv = act.filter(function (p) { return done(c, p); }); }
    if (st.ph === 'reveal') {
      s.g = c.gain[pid] || 0; s.top = c.top; if (c.h) s.h = c.h; if (c.txt) s.txt = c.txt; if (c.n) s.n = c.n; if (c.nb !== undefined) s.nb = c.nb;
      if (VAR[c.v0].a === 'quatre' || c.v0 === 'oui') { s.vv = {}; act.forEach(function (p) { s.vv[p] = c.v[p] || {}; }); s.same = !!c.same; }
      s.clap = claps(st); s.ok = c.ok[pid] ? 1 : 0;
    }
    if (st.ph === 'portraits') { s.k = st.k; s.nk = st.port.length; s.port = st.port[Math.min(st.k, st.port.length - 1)]; }
    if (st.ph === 'palmares' || st.ph === 'fin') { s.sc = st.sc; s.nh = {}; act.forEach(function (p) { s.nh[p] = st.tit[p].length; }); }
    Object.defineProperty(s, '_b', { value: { st: st, t: st.t }, enumerable: false }); // réservé au robot de l'hôte, jamais envoyé
    return s;
  }

  /* ---------------- robots : une « réputation » commune, plus ou moins bien connue selon le niveau ---------------- */
  var LV = { facile: 0.25, normal: 0.58, fort: 0.92 };
  function h(st, p, k) { var t = st.seed + '|' + p + '|' + k, x = 2166136261, i; for (i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } x ^= x >>> 15; x = Math.imul(x, 2246822507); x ^= x >>> 13; return (x >>> 0) / 4294967296; }
  function crazy(st, p) { return h(st, p, st.cur.s.c) * 0.45 + h(st, p, st.cur.s.i) * 0.55; }
  function commun(st, list, inv) { var b = null, v = -9; list.forEach(function (p) { var x = crazy(st, p) * (inv ? -1 : 1); if (x > v) { v = x; b = p; } }); return b; }
  function quatre(st, act, inv) { var a = crazy(st, act[0]) > 0.5, b = crazy(st, act[1]) > 0.5; if (inv) { a = !a; b = !b; } return a && b ? '+' : a ? act[0] : b ? act[1] : '0'; }
  function bot(s, pid, level) {
    var b = s._b, R = Math.random, see = LV[level] || LV.normal; if (!b) return null; var st = b.st, c = st.cur, act = active(st);
    if (s.ph === 'reveal') { if (b.t > 1.5 && (c.top.length || c.v0 === 'moi') && (c.clap[pid] || 0) < 4 && R() < 0.03) return { t: 'clap', r: s.r }; return b.t > 4 && !c.ok[pid] && R() < 0.05 ? { t: 'ok', r: s.r } : null; }
    if (s.ph !== 'vote' || b.t < 1.5 || R() > 0.03) return null;
    var me = c.v[pid] || {}, V = VAR[c.v0], k = me.a === undefined ? 'a' : V.b && me.b === undefined ? 'b' : null, x, know = R() < see; if (!k) return null;
    var inv = c.v0 === 'non' || c.v0 === 'dnon', kind = V[k];
    if (kind === 'qui') x = know ? commun(st, act, inv) : pick(act);
    else if (kind === 'duel') x = know ? commun(st, c.duel) : pick(c.duel);
    else if (kind === 'quatre') x = (k === 'a' ? R() < 0.75 : know) ? quatre(st, act, inv) : pick(['+', '0', act[0], act[1]]);
    else if (c.v0 === 'soi') x = know ? (commun(st, act) === pid ? 1 : 0) : rnd(2);
    else if (kind === 'nombre') { x = act.reduce(function (n, p) { return n + (p === pid ? me.a : crazy(st, p) > 0.5 ? 1 : 0); }, 0); if (!know) x = R() < 0.4 ? rnd(act.length + 1) : x + (R() < 0.5 ? 1 : -1); x = Math.max(0, Math.min(act.length, x)); }
    else if (k === 'a') x = (crazy(st, pid) > 0.5) === (R() < 0.85) ? 1 : 0;
    else { var o = act[0] === pid ? act[1] : act[0]; x = know ? (crazy(st, o) > 0.5 ? 1 : 0) : rnd(2); }
    return { t: 'v', r: s.r, v: c.v0, k: k, x: x };
  }
  global.QuiCore = { T: T, LEN: LEN, VAR: VAR, hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, snapshot: snapshot, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
