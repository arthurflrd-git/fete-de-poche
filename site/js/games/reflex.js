/* Réflexes — duel de rapidité (id: reflex)
 * Équité réseau : le client mesure lui-même le temps entre l'affichage du signal
 * et son appui, et l'envoie ; l'hôte compare ces durées, pas les heures d'arrivée.
 */
(function (global) {
  'use strict';
  var ROUNDS = 5, READY_S = 1.6, GO_MAX_S = 3, RESULT_S = 3.2, MIN_MS = 90;
  var PTS = [3, 2, 1], FALSE_START = -1;
  var SIGNALS = [
    { shape: 'star', color: '#FFD23F' }, { shape: 'bolt', color: '#3DDC97' },
    { shape: 'burst', color: '#FF5DA2' }, { shape: 'ring', color: '#3A86FF' }
  ];
  var DECOYS = ['#8A8FA8', '#FF7A45', '#6C5CE7'];

  function hostInit(players) {
    var st = { pids: players.map(function (p) { return p.pid; }), round: 0, phase: 'ready', t: 0, scores: {}, times: {}, taps: {}, results: null, finished: false, reported: false };
    st.pids.forEach(function (p) { st.scores[p] = 0; st.times[p] = []; });
    newRound(st);
    return st;
  }
  function newRound(st) {
    st.round++; st.phase = 'ready'; st.t = 0; st.taps = {}; st.results = null;
    st.wait = 1.5 + Math.random() * 3.5;
    st.sig = SIGNALS[Math.floor(Math.random() * SIGNALS.length)];
    st.decoy = null;
    if (st.round >= 3 && Math.random() < 0.7 && st.wait > 2) {
      var at = 0.6 + Math.random() * (st.wait - 1.6);
      st.decoy = { at: at, until: at + 0.7, color: DECOYS[Math.floor(Math.random() * DECOYS.length)] };
    }
  }
  function active(st) { return st.pids.filter(function (p) { return !st.gone || !st.gone[p]; }); }
  function closeRound(st) {
    var valid = active(st).filter(function (p) { return st.taps[p] && !st.taps[p].fs; })
      .sort(function (a, b) { return st.taps[a].ms - st.taps[b].ms; });
    var res = [];
    valid.forEach(function (p, i) { var pts = PTS[i] || 0; st.scores[p] += pts; st.times[p].push(st.taps[p].ms); res.push({ pid: p, ms: st.taps[p].ms, pts: pts }); });
    active(st).forEach(function (p) {
      var tp = st.taps[p];
      if (tp && tp.fs) { st.scores[p] += FALSE_START; res.push({ pid: p, fs: true, pts: FALSE_START }); }
      else if (!tp) res.push({ pid: p, miss: true, pts: 0 });
    });
    st.results = res; st.phase = 'result'; st.t = 0;
  }
  function ranking(st) {
    function avg(p) { var a = st.times[p]; return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 1e9; }
    return st.pids.slice().sort(function (a, b) { return (st.scores[b] - st.scores[a]) || (avg(a) - avg(b)); });
  }
  function hostTick(st, dt) {
    if (st.finished) { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.t += dt;
    if (st.phase === 'ready' && st.t >= READY_S) { st.phase = 'wait'; st.t = 0; }
    else if (st.phase === 'wait' || st.phase === 'decoy') {
      var d = st.decoy;
      st.phase = d && st.t >= d.at && st.t < d.until ? 'decoy' : 'wait';
      if (st.t >= st.wait) { st.phase = 'go'; st.t = 0; }
    } else if (st.phase === 'go') {
      var all = active(st).every(function (p) { return st.taps[p]; });
      if (all || st.t >= GO_MAX_S) closeRound(st);
    } else if (st.phase === 'result' && st.t >= RESULT_S) {
      if (st.round >= ROUNDS) { st.phase = 'done'; st.finished = true; }
      else newRound(st);
    }
    return null;
  }
  function hostInput(st, pid, m) {
    if (m.t !== 'tap' || m.r !== st.round || st.taps[pid]) return;
    if (st.phase === 'ready' || st.phase === 'result' || st.phase === 'done') return;
    if (m.early || (st.phase !== 'go' && !(typeof m.ms === 'number'))) { st.taps[pid] = { fs: true }; return; }
    if (typeof m.ms !== 'number' || !isFinite(m.ms)) return;
    if (st.phase !== 'go') return; // le signal n'est pas encore parti côté hôte : impossible
    if (m.ms < MIN_MS) { st.taps[pid] = { fs: true, antic: true }; return; }
    st.taps[pid] = { ms: Math.round(Math.min(m.ms, 9999)) };
  }
  function hostLeave(st, pid) { st.gone = st.gone || {}; st.gone[pid] = true; }
  function snapshot(st, pid) {
    var tp = st.taps[pid];
    return {
      round: st.round, total: ROUNDS, phase: st.phase,
      sig: st.phase === 'go' ? st.sig : null,
      decoy: st.phase === 'decoy' ? st.decoy.color : null,
      mine: tp ? (tp.fs ? 'fs' : 'tap') : 'none', myMs: tp && tp.ms,
      results: st.phase === 'result' || st.phase === 'done' ? st.results : null,
      scores: st.scores, waiting: st.phase === 'go' ? active(st).filter(function (p) { return !st.taps[p]; }).length : 0
    };
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.phase === 'go' && s.mine === 'none' && Math.random() < LV(lv, 0.3, 0.5, 0.8)) return { t: 'tap', r: s.round, ms: LV(lv, 290, 170, 150) + Math.random() * LV(lv, 400, 320, 170) };
    if ((s.phase === 'wait' || s.phase === 'decoy') && s.mine === 'none' && Math.random() < (s.phase === 'decoy' ? LV(lv, 0.035, 0.02, 0.006) : LV(lv, 0.003, 0.002, 0.0005))) return { t: 'tap', r: s.round, early: true };
    return null;
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var SHAPES = {
    star: '<path d="M50 4 L62 36 L96 38 L69 59 L79 93 L50 73 L21 93 L31 59 L4 38 L38 36 Z"/>',
    bolt: '<path d="M58 2 L18 56 L46 56 L38 98 L84 40 L54 40 Z"/>',
    burst: '<path d="M50 2 L58 30 L84 14 L70 42 L98 50 L70 58 L84 86 L58 70 L50 98 L42 70 L16 86 L30 58 L2 50 L30 42 L16 14 L42 30 Z"/>',
    ring: '<circle cx="50" cy="50" r="34" fill="none" stroke-width="18"/>'
  };
  var v = null;
  function mount(el, ctx) {
    el.innerHTML = '<div class="rx"><div class="rx-top"><span class="rx-round"></span><span class="rx-score"></span></div><div class="rx-stage"><div class="rx-shape"></div><div class="rx-big"></div><div class="rx-sub"></div></div><div class="rx-res"></div></div>';
    v = { el: el, ctx: ctx, snap: null, goRound: -1, goAt: 0, phaseKey: '', sent: {} };
    v.root = el.querySelector('.rx');
    v.root.addEventListener('pointerdown', onTap);
  }
  function onTap(e) {
    if (!v || !v.snap) return;
    e.preventDefault();
    var s = v.snap, ctx = v.ctx;
    if (v.sent[s.round] || s.mine !== 'none') return;
    if (s.phase === 'go' && v.goRound === s.round && v.goAt) {
      var ms = performance.now() - v.goAt;
      v.sent[s.round] = true; ctx.send({ t: 'tap', r: s.round, ms: ms });
      v.localMs = Math.round(ms); ctx.sfx('tap'); ctx.vibrate(20);
      paint(s, ctx);
    } else if (s.phase === 'wait' || s.phase === 'decoy') {
      v.sent[s.round] = true; ctx.send({ t: 'tap', r: s.round, early: true });
      ctx.sfx('bad'); ctx.vibrate([60, 40, 60]);
      v.localEarly = s.round; paint(s, ctx);
    }
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function render(s, ctx) {
    if (!v) return;
    var prev = v.snap; v.snap = s; v.ctx = ctx;
    if (s.phase === 'go' && v.goRound !== s.round) {
      v.goRound = s.round; v.goAt = performance.now();
      paint(s, ctx);
      // l'instant de référence = la première image où le signal est réellement peint (affiné au rAF)
      requestAnimationFrame(function () { if (v && v.goRound === s.round && !v.sent[s.round]) v.goAt = performance.now(); });
      ctx.sfx('go');
      return;
    }
    var key = s.phase + s.round + s.mine + (s.results ? 'r' : '') + s.waiting;
    if (key !== v.phaseKey) paint(s, ctx);
    if (prev && prev.phase !== s.phase && s.phase === 'result') {
      var mine = (s.results || []).filter(function (r) { return r.pid === ctx.me; })[0];
      if (mine && mine.pts === 3) ctx.sfx('win');
    }
  }
  function paint(s, ctx) {
    v.phaseKey = s.phase + s.round + s.mine + (s.results ? 'r' : '') + s.waiting;
    var r = v.root, q = function (sel) { return r.querySelector(sel); };
    r.className = 'rx ph-' + s.phase;
    r.style.removeProperty('--sig');
    q('.rx-round').textContent = 'Manche ' + s.round + '/' + s.total;
    q('.rx-score').textContent = (s.scores[ctx.me] || 0) + ' pts';
    var shape = '', big = '', sub = '', res = '';
    var early = s.mine === 'fs' || v.localEarly === s.round;
    if (s.phase === 'ready') { big = 'Prêt ?'; sub = 'Tape dès que le signal « TAPE ! » apparaît. Pas avant !'; }
    else if (s.phase === 'wait' || s.phase === 'decoy') {
      if (early) { big = 'Trop tôt !'; sub = 'Faux départ : −1 point'; r.classList.add('early'); }
      else if (s.phase === 'decoy') { r.style.setProperty('--sig', s.decoy); shape = '<svg viewBox="0 0 100 100">' + SHAPES.ring + '</svg>'; big = 'Pas encore…'; sub = 'Piège ! Ne tape pas'; }
      else { big = 'Attends…'; sub = 'Garde le doigt prêt'; }
    } else if (s.phase === 'go') {
      if (early) { big = 'Trop tôt !'; sub = 'Attends la prochaine manche'; r.classList.add('early'); }
      else if (s.mine === 'tap' || v.sent[s.round]) { big = (s.myMs || v.localMs || '…') + ' ms'; sub = s.waiting ? 'On attend les autres…' : ''; r.classList.add('tapped'); }
      else { r.style.setProperty('--sig', s.sig.color); shape = '<svg viewBox="0 0 100 100">' + SHAPES[s.sig.shape] + '</svg>'; big = 'TAPE !'; }
    } else if (s.phase === 'result' || s.phase === 'done') {
      big = s.phase === 'done' ? 'Terminé !' : 'Résultats';
      res = (s.results || []).slice().sort(function (a, b) { return (b.pts - a.pts) || ((a.ms || 1e9) - (b.ms || 1e9)); }).map(function (x) {
        var pl = ctx.player(x.pid) || { name: '?' };
        var what = x.fs ? 'faux départ' : x.miss ? 'trop lent' : x.ms + ' ms';
        return '<div class="rx-row' + (x.pid === ctx.me ? ' me' : '') + '">' + ctx.avatar(x.pid, 30) + '<span>' + esc(pl.name) + '</span><em>' + what + '</em><b class="' + (x.pts < 0 ? 'neg' : '') + '">' + (x.pts > 0 ? '+' : '') + x.pts + '</b></div>';
      }).join('');
      if (s.phase === 'done') {
        res = '<h4>Total</h4>' + Object.keys(s.scores).sort(function (a, b) { return s.scores[b] - s.scores[a]; }).map(function (pid) {
          var pl = ctx.player(pid) || { name: '?' };
          return '<div class="rx-row' + (pid === ctx.me ? ' me' : '') + '">' + ctx.avatar(pid, 30) + '<span>' + esc(pl.name) + '</span><b>' + s.scores[pid] + '</b></div>';
        }).join('');
      }
    }
    q('.rx-shape').innerHTML = shape;
    q('.rx-big').textContent = big;
    q('.rx-sub').textContent = sub;
    q('.rx-res').innerHTML = res;
  }
  function unmount() { if (v) { v.root.removeEventListener('pointerdown', onTap); v.el.innerHTML = ''; } v = null; }

  Core.registerGame({
    id: 'reflex', n: 'Réflexes', retired: true,
    desc: '5 manches. Attends le signal « TAPE ! » puis tape le plus vite possible. Taper trop tôt coûte un point… et méfie-toi des pièges !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><path d="M37 4 L12 36 L29 36 L24 60 L52 26 L34 26 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
