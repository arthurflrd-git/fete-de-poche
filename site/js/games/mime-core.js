/* Mime en Folie — règles (hôte), sans DOM. Expose MimeCore.
 *
 * pret (on se lève, la consigne s'affiche) → mime (une série de mots contre la montre) → bilan → … → fin
 * Pour chaque mot, les autres ont 6 propositions de la même famille et UN seul essai. Les boutons s'ouvrent après un court instant
 * (sinon on gagnerait à appuyer sans regarder). Dès la première bonne réponse, il reste 3 s aux autres, puis on passe au mot suivant.
 * Points à 3 et plus : bonnes réponses 3 / 2 / 1 / 1… · la personne qui mime : +2 par mot trouvé, +1 si la moitié du public l'a.
 *   Consigne « À deux » : l'associé connaît le mot, ne devine pas et marque les mêmes points que la personne qui mime.
 * À 2 joueurs : en équipe, chacun mime à son tour, 0 à 3 étoiles selon le nombre de mots trouvés ensemble.
 * Mime robot ou absent : des pictos apparaissent un par un sur les téléphones à la place du spectacle.
 */
(function (global) {
  'use strict';
  var T = { pret: 9, bilan: 6.5, ouvre: 2, apres: 3, tous: 0.7, eclat: 1.3, auto: 24, picto: 1.9 };
  var TOURS = { 2: 3, 3: 2, 4: 2, 5: 1, 6: 1, 7: 1, 8: 1 }, SECS = { 2: 40, 3: 45, 4: 35, 5: 50, 6: 45, 7: 40, 8: 38 };
  var PASSES = 3, ETOILES = [2, 4, 6.3]; // mots par tour de 40 s
  function data() { return global.MimeData; }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[rnd(a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function active(st) { return st.pids.filter(function (p) { return !st.gone[p]; }); }
  function go(st, ph, dur) { st.ph = ph; st.t = 0; st.dur = dur; }
  function robot(st, p) { return !!(st.bots[p] || st.off[p]); }

  function hostInit(players, opts) {
    opts = opts || {}; var n = Math.max(2, Math.min(8, players.length)), D = data();
    var st = {
      pids: players.map(function (p) { return p.pid; }), bots: {}, off: {}, gone: {}, sc: {}, stat: {}, ph: '', t: 0, dur: 0, r: 0, coop: players.length === 2, rep: false, cur: null, used: {}, qbag: [], assoc: {}, tot: 0, best: 0, secsTot: 0,
      niv: { facile: 1, normal: 2, difficile: 3 }[opts.niveau] || 0, cat: D.CATS[opts.categorie] ? opts.categorie : null, cons: ['sans', 'toujours'].indexOf(opts.consignes) >= 0 ? opts.consignes : 'random'
    };
    st.tours = +opts.tours >= 1 && +opts.tours <= 3 ? Math.floor(+opts.tours) : TOURS[n]; st.secs = SECS[n];
    players.forEach(function (p) { st.sc[p.pid] = 0; st.stat[p.pid] = { mime: 0, vite: 0, bons: 0, faux: 0 }; st.assoc[p.pid] = 0; if (p.bot) st.bots[p.pid] = 1; });
    var ord = shuffle(st.pids); st.queue = []; for (var i = 0; i < st.tours; i++) st.queue = st.queue.concat(ord);
    startTurn(st); return st;
  }
  function left(st) { return st.queue.filter(function (p) { return !st.gone[p]; }).length; }
  function pickWord(st) {
    var M = data().MOTS, lv = st.niv === 1 ? [1] : st.niv === 2 ? [1, 2, 2] : st.niv === 3 ? [2, 3, 3] : [1, 1, 1, 2, 2, 3], l = pick(lv), t = st.cur;
    function sel(f) { var a = M.filter(function (m) { return !st.used[m.i] && f(m); }); return a.length ? pick(a) : null; }
    var inC = function (m) { return !st.cat || m.c === st.cat; }, max = st.niv || 3;
    var m = sel(function (m) { return inC(m) && m.l === l && t.cats.indexOf(m.c) < 0; }) || sel(function (m) { return inC(m) && m.l === l; }) || sel(function (m) { return inC(m) && m.l <= max; }) || sel(inC) || sel(function (m) { return m.l === l; }) || sel(function () { return true; }) || pick(M);
    st.used[m.i] = 1; t.cats.push(m.c); if (t.cats.length > 5) t.cats.shift(); return m;
  }
  function propos(m) {
    var M = data().MOTS, fam = shuffle(M.filter(function (x) { return x.f === m.f && x !== m; })), near = fam.filter(function (x) { return Math.abs(x.l - m.l) <= 1; });
    return shuffle([m.i].concat(near.concat(fam.filter(function (x) { return near.indexOf(x) < 0; })).slice(0, 5).map(function (x) { return x.i; })));
  }
  function startTurn(st) {
    while (st.queue.length && st.gone[st.queue[0]]) st.queue.shift();
    if (!st.queue.length) return go(st, 'fin', 0);
    st.r++; var act = active(st), c = st.cur = { m: st.queue.shift(), p: null, q: null, k: 0, list: [], gain: {}, pass: PASSES, cats: st.cur ? st.cur.cats : [], ok: {}, prev: null };
    if (st.cons === 'toujours' || (st.cons === 'random' && st.r > 1 && (st.r % 3 !== 0 || st.r === 3))) {
      if (!st.qbag.length) st.qbag = shuffle(Object.keys(data().CONS));
      var ix = 0; if (act.length < 4) while (ix < st.qbag.length && st.qbag[ix] === 'duo') ix++; // à deux sur scène, il faut encore un public
      if (ix >= st.qbag.length) { st.qbag = shuffle(Object.keys(data().CONS).filter(function (q) { return q !== 'duo'; })); ix = 0; }
      c.q = st.qbag.splice(ix, 1)[0];
      if (c.q === 'duo') { var o = shuffle(act.filter(function (p) { return p !== c.m; })).sort(function (a, b) { return st.assoc[a] - st.assoc[b]; }); c.p = o[0]; st.assoc[c.p]++; }
    }
    go(st, 'pret', T.pret);
  }
  function publicOf(st) { var c = st.cur; return active(st).filter(function (p) { return p !== c.m && p !== c.p; }); }
  function nextWord(st) { var c = st.cur; c.k++; c.w = pickWord(st); c.pr = propos(c.w); c.try = {}; c.found = []; c.wt = 0; c.end = null; }
  function add(st, p, n) { st.sc[p] += n; st.cur.gain[p] = (st.cur.gain[p] || 0) + n; }
  function closeWord(st, how) {
    var c = st.cur, n = c.found.length, pub = publicOf(st).length;
    if (n) {
      st.tot++;
      if (!st.coop) [c.m, c.p].forEach(function (p) { if (p && !st.gone[p]) add(st, p, 2 + (pub > 1 && n * 2 >= pub ? 1 : 0)); });
      st.stat[c.m].mime++;
    }
    c.list.push([c.w.i, n, n ? 'ok' : how]); c.prev = { w: c.w.i, f: c.found.slice(), s: n ? 'ok' : how };
  }
  function endTurn(st) {
    var c = st.cur; if (c.w && c.wt !== undefined && !c.ended) { if (c.found.length || c.wt > 1.5) closeWord(st, 'temps'); c.ended = true; }
    var ok = c.list.filter(function (x) { return x[1]; }).length, X = data().TXT; c.nb = ok; st.best = Math.max(st.best, ok); st.secsTot += st.secs;
    c.txt = pick(ok === 0 ? X.zero : ok <= 2 ? X.peu : ok <= 5 ? X.bien : X.top); go(st, 'bilan', T.bilan);
  }
  function stars(st) { var x = st.tot / Math.max(1, st.secsTot / 40); return x >= ETOILES[2] ? 3 : x >= ETOILES[1] ? 2 : x >= ETOILES[0] ? 1 : 0; }
  function result(st) {
    if (st.coop) {
      var s = stars(st);
      return { coop: { win: s > 0, stars: s, label: ['Le public dort encore…', 'Un duo qui promet !', 'Quel duo !', 'Vous lisez dans les pensées !'][s], lines: [['Mots trouvés', st.tot], ['Meilleur tour', st.best], ['Erreurs', st.pids.reduce(function (a, p) { return a + st.stat[p].faux; }, 0)]] } };
    }
    var act = active(st), ranks = {}; st.pids.forEach(function (p) { ranks[p] = st.gone[p] ? 99 : act.filter(function (q) { return st.sc[q] > st.sc[p]; }).length; }); return { ranks: ranks };
  }
  function hostTick(st, dt) {
    if (st.ph === 'fin') { if (!st.rep) { st.rep = true; return result(st); } return null; }
    st.t += dt; var c = st.cur, act = active(st);
    if (act.length < 2) { if (st.ph === 'mime') endTurn(st); go(st, 'fin', 0); return null; }
    if (st.gone[c.m] && (st.ph === 'pret' || st.ph === 'mime')) { if (st.ph === 'mime') endTurn(st); else startTurn(st); return null; }
    if (c.p && st.gone[c.p]) { c.p = null; c.q = null; }
    if (c.p && publicOf(st).length < 1) { c.p = null; c.q = null; } // l'associé redevient public : il n'y avait plus personne pour deviner
    if (st.ph === 'pret') { if (st.t >= st.dur) { go(st, 'mime', st.secs); nextWord(st); } }
    else if (st.ph === 'mime') {
      c.wt += dt;
      if (st.t >= st.dur) { endTurn(st); return null; }
      var pub = publicOf(st);
      if (c.end === null && pub.length && pub.every(function (p) { return c.try[p] !== undefined; })) c.end = c.wt + T.tous;
      if ((c.end !== null && c.wt >= c.end) || c.wt >= T.auto) { closeWord(st, c.wt >= T.auto && c.end === null ? 'long' : 'rate'); nextWord(st); }
    } else if (st.ph === 'bilan') { if (st.t >= st.dur || (st.t > 2 && act.every(function (p) { return c.ok[p]; }))) startTurn(st); }
    return null;
  }
  function hostInput(st, pid, m) {
    if (!m || typeof m !== 'object' || m.r !== st.r || st.gone[pid] || st.pids.indexOf(pid) < 0) return; var c = st.cur;
    if (m.t === 'go') { if (st.ph === 'pret' && pid === c.m && st.t > 0.8) { go(st, 'mime', st.secs); nextWord(st); } }
    else if (m.t === 'ok') { if (st.ph === 'bilan') c.ok[pid] = 1; }
    else if (m.t === 'pass') {
      if (st.ph !== 'mime' || pid !== c.m || m.k !== c.k || c.pass <= 0 || c.wt < 1 || c.found.length) return;
      c.pass--; closeWord(st, 'passe'); nextWord(st);
    } else if (m.t === 'g') {
      if (st.ph !== 'mime' || m.k !== c.k || pid === c.m || pid === c.p || c.wt < T.ouvre - 0.05 || c.try[pid] !== undefined || typeof m.i !== 'number' || c.pr.indexOf(m.i) < 0) return;
      c.try[pid] = m.i;
      if (m.i === c.w.i) { c.found.push(pid); st.stat[pid].bons++; if (c.found.length === 1) { st.stat[pid].vite++; c.end = c.wt + T.apres; } if (!st.coop) add(st, pid, [3, 2, 1][Math.min(2, c.found.length - 1)]); } else st.stat[pid].faux++;
      if (publicOf(st).every(function (p) { return c.try[p] !== undefined; })) c.end = Math.min(c.end === null ? 1e9 : c.end, c.wt + T.tous);
    }
  }
  function hostConn(st, pid, on) { if (on) delete st.off[pid]; else st.off[pid] = 1; }
  function hostLeave(st, pid) { st.gone[pid] = 1; }

  function snapshot(st, pid) {
    var c = st.cur, act = active(st), s = { ph: st.ph, r: st.r, R: st.r + left(st), left: Math.max(0, Math.ceil(st.dur - st.t - 0.001)), dur: st.dur, act: act, m: c.m, sc: st.sc };
    if (st.coop) { s.co = 1; s.tot = st.tot; } if (c.p) s.p = c.p; if (c.q) s.q = c.q;
    if (st.ph === 'mime') {
      s.k = c.k; s.f = c.found; s.nt = Object.keys(c.try); s.nb = c.list.filter(function (x) { return x[1]; }).length;
      if (c.wt < T.eclat && c.prev) s.prev = c.prev;
      if (pid === c.m || pid === c.p) { s.w = c.w.i; if (pid === c.m) s.np = c.pass; }
      else {
        s.pr = c.pr; if (c.wt >= T.ouvre) s.o = 1;
        if (c.try[pid] !== undefined) { s.my = c.try[pid]; s.good = c.try[pid] === c.w.i ? 1 : 0; }
      }
      if (robot(st, c.m)) s.e = c.w.e.slice(0, Math.max(0, Math.floor((c.wt - 0.6) / T.picto) + 1));
    }
    if (st.ph === 'bilan') { s.list = c.list; s.gain = c.gain; s.txt = c.txt; s.nb = c.nb; s.ok = c.ok[pid] ? 1 : 0; }
    if (st.ph === 'fin') { if (st.coop) { s.stars = stars(st); s.best = st.best; } else s.hon = honneurs(st); }
    Object.defineProperty(s, '_b', { value: { st: st, t: st.t }, enumerable: false }); // réservé au robot de l'hôte, jamais envoyé
    return s;
  }
  function honneurs(st) {
    var out = [], act = active(st); function top(k) { var b = null, v = 0; act.forEach(function (p) { if (st.stat[p][k] > v) { v = st.stat[p][k]; b = p; } }); return b; }
    var a = top('mime'), b = top('vite'), f = top('faux'), s = function (n, m) { return n + ' ' + m + (n > 1 ? 's' : ''); };
    if (a) out.push(['Mime d’or', a, s(st.stat[a].mime, 'mot') + ' transmis' ]); if (b) out.push(['Œil de lynx', b, st.stat[b].vite + ' fois en premier']); if (f) out.push(['Imagination débordante', f, s(st.stat[f].faux, 'erreur')]); return out;
  }

  /* ---------------- robots ---------------- */
  // de : délai moyen avant de répondre, ok : chances de comprendre le mime
  var LV = { facile: { de: 7.2, ok: 0.42 }, normal: { de: 5.6, ok: 0.66 }, fort: { de: 4.2, ok: 0.9 } };
  function bot(s, pid, level) {
    var L = LV[level] || LV.normal, R = Math.random, b = s._b; if (!b) return null; var st = b.st, c = st.cur;
    if (st.ph === 'pret') return pid === c.m && b.t > 2.6 && R() < 0.05 ? { t: 'go', r: st.r } : null;
    if (st.ph === 'bilan') return b.t > 3 && !c.ok[pid] && R() < 0.04 ? { t: 'ok', r: st.r } : null;
    if (st.ph !== 'mime') return null;
    if (pid === c.m) return c.pass > 0 && c.w.l === 3 && c.wt > 11 && !c.found.length && R() < 0.01 ? { t: 'pass', r: st.r, k: c.k } : null;
    if (pid === c.p || c.try[pid] !== undefined || c.wt < Math.max(T.ouvre + 0.2, L.de * 0.55) || R() > 0.05 / (L.de * 0.45)) return null;
    var good = R() < L.ok - (c.w.l - 1) * 0.07;
    return { t: 'g', r: st.r, k: c.k, i: good ? c.w.i : pick(c.pr) };
  }
  global.MimeCore = { T: T, TOURS: TOURS, SECS: SECS, ETOILES: ETOILES, PASSES: PASSES, propos: propos, hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
