/* L'Intrus — règles (hôte), sans DOM. Expose IntrusCore.
 *
 * À 3 joueurs et plus : mot (chacun regarde son mot en secret) → indice (chacun son tour, à voix haute) → debat → vote → suspense
 *   → sauve (l'intrus démasqué cherche le mot) → verdict. Difficulté d'une manche :
 *     facile : l'intrus se sait intrus, il a la catégorie et un indice   ·   normal : la catégorie seulement
 *     corse  : l'intrus reçoit un mot voisin et personne, lui compris, ne sait qui il est
 * À 2 joueurs : « Pareil ou différent ? ». Chacun a un mot (le même une fois sur deux) et une mission secrète, sincère ou bluff ;
 *   deux indices chacun, puis chacun parie en secret : même mot ou pas, sûr de soi ou non.
 * Points à 3+ : bon vote +2 · intrus démasqué +2 par enquêteur · intrus qui s'échappe +5 (+4 à 5 joueurs et plus) · intrus qui se sauve +3.
 * Points à 2 : bon pari +2 (sûr : +3, mais −1 si c'est faux) · mission réussie +2.
 */
(function (global) {
  'use strict';
  var T = { mot: 9, indice: 12, debat: 32, vote: 15, suspense: 3.4, sauve: 11, verdict: 7.5, choix: 12 };
  function data() { return global.IntrusData; }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim(); }
  // un indice ne doit pas contenir le mot secret (ni un mot de la même famille)
  function forbidden(word, clue) {
    var c = norm(clue).split(' '), w = norm(word).split(' ').filter(function (x) { return x.length > 2 && ['des', 'les', 'une', 'sur', 'aux'].indexOf(x) < 0; });
    return w.some(function (x) { return c.some(function (y) { return y === x || (x.length >= 5 && y.slice(0, 5) === x.slice(0, 5)) || (x.length > 3 && y.replace(/[sx]$/, '') === x.replace(/[sx]$/, '')); }); });
  }

  function hostInit(players, opts) {
    opts = opts || {};
    var n = players.length;
    var st = {
      pids: players.map(function (p) { return p.pid; }), bots: {}, gone: {}, sc: {}, ph: '', t: 0, dur: 0, r: 0, duo: n === 2,
      R: +opts.manches || (n === 2 ? 6 : 3), dif: ['facile', 'normal', 'corse'].indexOf(opts.difficulte) >= 0 ? opts.difficulte : null,
      cat: data().CATS[opts.categorie] ? opts.categorie : null, used: {}, bag: [], stat: {}, rep: false, cur: null
    };
    players.forEach(function (p) { st.sc[p.pid] = 0; if (p.bot) st.bots[p.pid] = 1; st.stat[p.pid] = { flair: 0, votes: 0, evade: 0, nb: 0, susp: 0 }; });
    startRound(st); return st;
  }
  function active(st) { return st.pids.filter(function (p) { return !st.gone[p]; }); }
  function go(st, ph, dur) { st.ph = ph; st.t = 0; st.dur = dur; }
  function pickPair(st, dif) {
    var P = data().PAIRS, lv = dif === 'facile' ? [1] : dif === 'normal' ? [1, 2] : [1, 2, 3];
    function sel(f) { var a = P.filter(f); return a.length ? a[rnd(a.length)] : null; }
    var ok = function (p) { return !st.used[p.i] && (!st.cat || p.c === st.cat); };
    var p = sel(function (x) { return ok(x) && lv.indexOf(x.l) >= 0 && x.c !== st.lastCat; }) || sel(function (x) { return ok(x) && lv.indexOf(x.l) >= 0; }) || sel(ok) || sel(function (x) { return !st.used[x.i]; });
    st.used[p.i] = 1; st.lastCat = p.c; return p;
  }
  function startRound(st) {
    st.r++;
    var act = active(st), dif = st.dif || (st.r === 1 ? 'normal' : ['facile', 'normal', 'corse', 'corse'][rnd(4)]);
    if (!st.dif && st.r > 1 && dif === st.cur.dif) dif = dif === 'corse' ? 'normal' : 'corse';
    var p = pickPair(st, dif), side = rnd(2), c = st.cur = { p: p, dif: dif, side: side, w: p.w[side], seen: {}, clues: [], k: 0, v: {}, pt: {}, go: {}, no: {}, word: {}, gain: {} };
    if (st.duo) {
      c.same = st.lastSame === undefined ? Math.random() < 0.5 : Math.random() < (st.streak >= 2 ? (st.lastSame ? 0.2 : 0.8) : 0.5);
      st.streak = c.same === st.lastSame ? (st.streak || 1) + 1 : 1; st.lastSame = c.same;
      c.word[act[0]] = side; c.word[act[1]] = c.same ? side : 1 - side; c.mis = {}; c.sure = {};
      act.forEach(function (q) { c.mis[q] = Math.random() < 0.42 ? 'bluff' : 'sincere'; });
      var f = act[(st.r - 1) % 2], o = act[st.r % 2]; c.ord = [f, o, f, o];
    } else {
      st.bag = st.bag.filter(function (q) { return !st.gone[q]; }); if (!st.bag.length) st.bag = shuffle(act);
      c.x = st.bag.pop(); act.forEach(function (q) { c.word[q] = q === c.x ? 1 - side : side; });
      var ord = shuffle(act);
      // l'intrus parle rarement le premier : trop dur sans avoir rien entendu (mais jamais impossible, sinon ce serait un aveu)
      if (dif !== 'corse' && ord[0] === c.x && Math.random() < 0.7) { ord.shift(); ord.splice(1 + rnd(ord.length), 0, c.x); }
      c.base = ord; c.ord = act.length <= 4 ? ord.concat(ord) : ord; st.stat[c.x].nb++;
    }
    go(st, 'mot', T.mot);
  }
  function speaker(st) { return st.cur.ord[st.cur.k]; }
  function nextSpeaker(st) {
    var c = st.cur; c.k++;
    while (c.k < c.ord.length && st.gone[c.ord[c.k]]) c.k++;
    if (c.k >= c.ord.length) return st.duo ? go(st, 'choix', T.choix) : go(st, 'debat', T.debat + (active(st).length > 4 ? 10 : 0));
    go(st, 'indice', T.indice);
  }
  function count(st) { var n = {}; Object.keys(st.cur.v).forEach(function (p) { if (!st.gone[p]) n[st.cur.v[p]] = (n[st.cur.v[p]] || 0) + 1; }); return n; }
  function closeVote(st) {
    var c = st.cur, n = count(st), top = 0; Object.keys(n).forEach(function (p) { top = Math.max(top, n[p]); });
    c.acc = Object.keys(n).filter(function (p) { return n[p] === top; }); c.n = n; // à 5 et plus, un ex æquo de deux suspects suffit : sinon l'intrus s'échapperait presque toujours
    c.caught = c.acc.indexOf(c.x) >= 0 && c.acc.length <= (active(st).length >= 5 ? 2 : 1);
    Object.keys(n).forEach(function (p) { st.stat[p].susp += n[p]; });
    go(st, 'suspense', T.suspense);
  }
  function openSave(st) {
    var c = st.cur, P = data().PAIRS, others = [];
    P.forEach(function (p) { if (p.c === c.p.c && p !== c.p) others.push(p.w[0], p.w[1]); });
    c.opts = shuffle([c.w].concat(c.dif === 'corse' ? [] : [c.p.w[1 - c.side]], shuffle(others)).slice(0, 6));
    go(st, 'sauve', T.sauve);
  }
  function add(st, p, n) { st.sc[p] += n; st.cur.gain[p] = (st.cur.gain[p] || 0) + n; }
  function verdict(st) {
    var c = st.cur, act = active(st);
    if (st.duo) {
      act.forEach(function (p) {
        var o = act[0] === p ? act[1] : act[0], good = c.v[p] !== undefined && (c.v[p] === 1) === c.same;
        if (good) { add(st, p, c.sure[p] ? 3 : 2); st.stat[p].flair++; } else if (c.v[p] !== undefined && c.sure[p]) add(st, p, -1);
        st.stat[p].votes++;
        var og = c.v[o] !== undefined && (c.v[o] === 1) === c.same;
        if (c.v[o] !== undefined && (c.mis[p] === 'bluff' ? !og : og)) { add(st, p, 2); st.stat[p].evade++; }
      });
      return go(st, 'verdict', T.verdict);
    }
    act.forEach(function (p) { if (p === c.x) return; st.stat[p].votes++; if (c.v[p] === c.x) { add(st, p, 2); st.stat[p].flair++; } });
    c.out = st.gone[c.x] ? 'parti' : !c.caught ? 'fuite' : c.saved ? 'sauve' : 'pris';
    if (c.out === 'pris') act.forEach(function (p) { if (p !== c.x) add(st, p, 2); });
    else if (c.out === 'fuite') { add(st, c.x, act.length >= 5 ? 4 : 5); st.stat[c.x].evade++; } else if (c.out === 'sauve') { add(st, c.x, 3); st.stat[c.x].evade++; }
    c.txt = c.out === 'fuite' && c.acc.length !== 1 ? 'egal' : c.out; var X = data().TXT[c.txt]; c.txt = X ? X[rnd(X.length)] : 'L’intrus a quitté la ville.';
    go(st, 'verdict', T.verdict);
  }
  function result(st) {
    var act = active(st), ranks = {};
    st.pids.forEach(function (p) { ranks[p] = st.gone[p] ? 99 : act.filter(function (q) { return st.sc[q] > st.sc[p]; }).length; });
    return { ranks: ranks };
  }
  function hostTick(st, dt) {
    if (st.ph === 'fin') { if (!st.rep) { st.rep = true; return result(st); } return null; }
    st.t += dt;
    var act = active(st), c = st.cur, all = function (o) { return act.every(function (p) { return o[p] !== undefined; }); };
    if (act.length < 2) { go(st, 'fin', 0); return null; }
    if (!st.duo && act.length < 3 && st.ph !== 'verdict') { // à deux, une enquête n'a plus de sens : on conclut
      c.stop = true; if (!c.out) { c.out = 'parti'; c.txt = 'Trop de monde a quitté l’enquête.'; } st.R = st.r; go(st, 'verdict', 4); return null;
    }
    if (!st.duo && st.gone[c.x] && ['mot', 'indice', 'debat', 'vote', 'suspense', 'sauve'].indexOf(st.ph) >= 0) { verdict(st); return null; }
    switch (st.ph) {
      case 'mot': if (st.t >= st.dur || (st.t > 2 && all(c.seen))) { c.k = -1; nextSpeaker(st); } break;
      case 'indice': if (st.t >= st.dur || st.gone[speaker(st)]) nextSpeaker(st); break;
      case 'debat': if (st.t >= st.dur || (st.t > 3 && Object.keys(c.go).filter(function (p) { return !st.gone[p]; }).length > act.length / 2)) go(st, 'vote', T.vote); break;
      case 'vote': if (st.t < st.dur - 1 && all(c.v)) st.dur = st.t + 1; if (st.t >= st.dur) closeVote(st); break;
      case 'suspense': if (st.t >= st.dur) { if (c.caught) openSave(st); else verdict(st); } break;
      case 'sauve': if (st.t >= st.dur || (c.pick !== undefined && st.t > 0.3)) { c.saved = c.pick !== undefined && c.opts[c.pick] === c.w; verdict(st); } break;
      case 'choix': if (st.t < st.dur - 0.7 && all(c.v)) st.dur = st.t + 0.7; if (st.t >= st.dur) verdict(st); break;
      case 'verdict': if (st.t >= st.dur) { if (st.r >= st.R) go(st, 'fin', 0); else startRound(st); } break;
    }
    return null;
  }
  function hostInput(st, pid, m) {
    if (!m || typeof m !== 'object' || m.r !== st.r || st.gone[pid] || st.pids.indexOf(pid) < 0) return;
    var c = st.cur, to = m.to;
    if (m.t === 'vu') { if (st.ph === 'mot') c.seen[pid] = 1; }
    else if (m.t === 'dit') {
      if (st.ph !== 'indice' || m.k !== c.k || speaker(st) !== pid || st.t < 0.6) return;
      var x = typeof m.x === 'string' ? m.x.replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24) : '';
      // seuls ceux qui se savent « dans le secret » sont corrigés : l'intrus ne peut pas s'en servir pour tester des mots
      if (x && (st.duo || c.dif === 'corse' || pid !== c.x) && forbidden(c.p.w[c.word[pid]], x)) { c.no[pid] = (c.no[pid] || 0) + 1; return; }
      c.clues.push([pid, x]); nextSpeaker(st);
    }
    else if (m.t === 'doigt') { if (st.ph === 'debat' && !st.duo) { if (to === null || c.pt[pid] === to) delete c.pt[pid]; else if (typeof to === 'string' && to !== pid && st.pids.indexOf(to) >= 0 && !st.gone[to]) c.pt[pid] = to; } }
    else if (m.t === 'go') { if (st.ph === 'debat') { if (m.on === false) delete c.go[pid]; else c.go[pid] = 1; } }
    else if (m.t === 'vote') { if (st.ph === 'vote' && typeof to === 'string' && to !== pid && st.pids.indexOf(to) >= 0 && !st.gone[to]) c.v[pid] = to; }
    else if (m.t === 'sauve') { if (st.ph === 'sauve' && pid === c.x && c.pick === undefined && m.i >= 0 && m.i < c.opts.length && m.i % 1 === 0) c.pick = m.i; }
    else if (m.t === 'pari') { if (st.ph === 'choix' && c.v[pid] === undefined && (m.v === 0 || m.v === 1)) { c.v[pid] = m.v; c.sure[pid] = m.sur === true; } }
  }
  function hostLeave(st, pid) {
    st.gone[pid] = 1; var c = st.cur; if (!c) return;
    delete c.v[pid]; delete c.pt[pid]; delete c.go[pid];
    Object.keys(c.pt).forEach(function (p) { if (c.pt[p] === pid) delete c.pt[p]; }); Object.keys(c.v).forEach(function (p) { if (c.v[p] === pid) delete c.v[p]; });
  }
  function hint(c) { return c.p.h[c.side][0]; }
  function snapshot(st, pid) {
    var c = st.cur, act = active(st), s = { ph: st.ph, r: st.r, R: st.R, left: Math.max(0, Math.ceil(st.dur - st.t - 0.001)), dur: Math.round(st.dur * 10) / 10, sc: st.sc, cat: c.p.c, dif: c.dif, act: act };
    if (st.duo) s.duo = 1;
    if (['mot', 'indice', 'debat', 'vote', 'choix'].indexOf(st.ph) >= 0 && c.word[pid] !== undefined) {
      // en « corsé », l'intrus reçoit exactement la même chose que les autres : lui non plus ne sait pas
      if (!st.duo && c.dif !== 'corse' && pid === c.x) { s.x = 1; if (c.dif === 'facile') s.h = hint(c); } else s.w = c.p.w[c.word[pid]];
      if (st.duo) s.mis = c.mis[pid];
    }
    s.ord = st.duo ? c.ord : c.base; s.cl = c.clues;
    if (st.ph === 'mot') s.seen = Object.keys(c.seen);
    if (st.ph === 'indice') { s.k = c.k; s.nk = c.ord.length; s.sp = speaker(st); if (c.no[pid]) s.no = c.no[pid]; }
    if (st.ph === 'debat') { s.pt = c.pt; s.go = Object.keys(c.go); }
    if (st.ph === 'vote' || st.ph === 'choix') { s.v = c.v[pid] === undefined ? null : c.v[pid]; s.nv = Object.keys(c.v); if (st.ph === 'choix') s.sur = !!c.sure[pid]; }
    if (st.ph === 'suspense') s.acc = c.acc;
    if (st.ph === 'sauve') { s.xp = c.x; if (pid === c.x) s.opts = c.opts; }
    if (st.ph === 'verdict' || st.ph === 'fin') {
      s.gain = c.gain;
      if (st.duo) { s.same = c.same; s.vv = c.v; s.mm = c.mis; s.ss = c.sure; s.ww = {}; act.forEach(function (p) { s.ww[p] = c.p.w[c.word[p]]; }); }
      else { s.xp = c.x; s.out = c.out; s.txt = c.txt; s.w = c.w; s.n = c.n || {}; if (c.dif === 'corse') s.w2 = c.p.w[1 - c.side]; if (c.pick !== undefined) s.pick = c.opts[c.pick]; }
      if (st.ph === 'fin') s.hon = honours(st);
    }
    // réservé au robot de l'hôte : non énumérable, donc jamais écrit dans un message réseau
    Object.defineProperty(s, '_b', { value: { st: st, t: st.t }, enumerable: false });
    return s;
  }
  function honours(st) {
    var S = st.stat, act = active(st), out = [], top = function (f) { var b = null, v = 0; act.forEach(function (p) { var x = f(S[p]); if (x > v) { v = x; b = p; } }); return b; };
    var a = top(function (s) { return s.votes ? s.flair / s.votes + s.flair / 100 : 0; }), b = top(function (s) { return s.evade; }), c = top(function (s) { return s.susp; });
    if (a) out.push(['Fin limier', a, S[a].flair + ' bon' + (S[a].flair > 1 ? 's' : '') + (st.duo ? ' pari' : ' vote') + (S[a].flair > 1 ? 's' : '')]);
    if (b) out.push([st.duo ? 'Agent double' : 'Roi du bluff', b, st.duo ? S[b].evade + ' mission' + (S[b].evade > 1 ? 's' : '') + ' réussie' + (S[b].evade > 1 ? 's' : '') : 'intrus insaisissable']);
    if (c && !st.duo) out.push(['Tête de coupable', c, S[c].susp + ' accusation' + (S[c].susp > 1 ? 's' : '')]);
    return out;
  }

  /* ---------------- robots : ils raisonnent vraiment sur les indices écrits ---------------- */
  var LV = { facile: { see: 0.35, save: 0.3, hide: 0.2, sure: 0.1 }, normal: { see: 0.68, save: 0.5, hide: 0.5, sure: 0.3 }, fort: { see: 0.95, save: 0.8, hide: 0.85, sure: 0.6 } };
  function clueFor(st, pid, L) {
    var c = st.cur, said = c.clues.map(function (x) { return x[1]; }), R = Math.random, H = c.p.h, src;
    if (st.duo) src = c.mis[pid] === 'bluff' && R() < 0.8 ? H[1 - c.word[pid]] : H[c.word[pid]];
    else if (pid === c.x && c.dif !== 'corse') src = R() < L.hide && said.length ? H[rnd(2)] : data().CATS[c.p.c].v; // il a écouté : il brode
    else src = H[c.word[pid]];
    var free = src.filter(function (x) { return said.indexOf(x) < 0; }); if (!free.length) free = data().CATS[c.p.c].v.filter(function (x) { return said.indexOf(x) < 0; });
    return free.length ? free[rnd(free.length)] : 'pareil';
  }
  function suspect(st, pid, L) {
    var c = st.cur, my = c.p.h[c.word[pid]], best = null, bv = -1, iAmX = pid === c.x && c.dif !== 'corse', V = data().CATS[c.p.c].v;
    active(st).forEach(function (q) {
      if (q === pid) return; var v = Math.random() * (iAmX ? 3 : 1);
      if (!iAmX) c.clues.forEach(function (k) { if (k[0] !== q) return; if (!k[1]) v += 0.3; else if (my.indexOf(k[1]) >= 0) v -= Math.random() < L.see ? 1.5 : 0; else if (Math.random() < L.see) v += V.indexOf(k[1]) >= 0 ? 1.2 : 1.6; });
      if (v > bv || !best) { bv = v; best = q; }
    });
    return best;
  }
  function bot(s, pid, level) {
    var L = LV[level] || LV.normal, R = Math.random, b = s._b; if (!b) return null;
    var st = b.st, c = st.cur;
    if (s.ph === 'mot') return c.seen[pid] || R() > 0.04 ? null : { t: 'vu', r: s.r };
    if (s.ph === 'indice') return s.sp !== pid || b.t < 2.5 || R() > 0.03 ? null : { t: 'dit', r: s.r, k: s.k, x: clueFor(st, pid, L) };
    if (s.ph === 'debat') {
      if (b.t > 5 && !c.go[pid] && R() < 0.006) return { t: 'go', r: s.r };
      if (b.t > 2 && !c.pt[pid] && R() < 0.01) return { t: 'doigt', r: s.r, to: suspect(st, pid, L) };
      return null;
    }
    if (s.ph === 'vote') return s.v !== null || b.t < 1.5 || R() > 0.025 ? null : { t: 'vote', r: s.r, to: suspect(st, pid, L) };
    if (s.ph === 'sauve') {
      if (pid !== c.x || b.t < 3 || R() > 0.03) return null;
      return { t: 'sauve', r: s.r, i: R() < L.save ? c.opts.indexOf(c.w) : rnd(c.opts.length) };
    }
    if (s.ph === 'choix') {
      if (s.v !== null || b.t < 2 || R() > 0.03) return null;
      var my = c.p.h[c.word[pid]], heard = c.clues.filter(function (k) { return k[0] !== pid; }), hit = heard.filter(function (k) { return my.indexOf(k[1]) >= 0; }).length;
      var clear = hit === heard.length || hit === 0, same = R() < L.see ? hit * 2 >= heard.length && hit > 0 : R() < 0.5;
      return { t: 'pari', r: s.r, v: same ? 1 : 0, sur: clear && R() < L.sure };
    }
    return null;
  }
  global.IntrusCore = { T: T, forbidden: forbidden, norm: norm, hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, snapshot: snapshot, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
