/* Éclair — enchaînement de micro-défis de quelques secondes (id: eclair)
 * 10 défis tirés parmi 10 types (taper vite, couleur piège, compter, calcul, chrono à l'aveugle, intrus,
 * flèches, réflexe, plus grand nombre, mémoire). Tout le monde joue en même temps.
 * Équité réseau : le client mesure son temps de réponse depuis l'affichage du défi (comme Réflexes) ;
 * l'hôte vérifie que ce temps est plausible par rapport à sa propre horloge.
 * Les 3 derniers défis comptent double.
 */
(function (global) {
  'use strict';
  var ROUNDS = 10, CD_S = 1.6, RES_S = 1.9, DOUBLE_FROM = 8;
  var PTS = [5, 4, 3, 2];
  var KINDS = ['tap', 'couleur', 'compte', 'calcul', 'chrono', 'intrus', 'fleche', 'reflexe', 'grand', 'memo'];
  var LIMIT = { tap: 4, couleur: 4.5, compte: 6, calcul: 5.5, chrono: 0, intrus: 5.5, fleche: 3.5, reflexe: 0, grand: 4, memo: 6.5 };
  var COLS = [['ROUGE', '#FF4F5E'], ['BLEU', '#3A86FF'], ['VERT', '#2BC46B'], ['JAUNE', '#FFC61A'], ['VIOLET', '#9B5DE5'], ['ROSE', '#FF6FB5']];
  var SHAPES = ['etoile', 'coeur', 'rond', 'triangle', 'carre', 'losange', 'lune', 'eclair'];
  var DIRS = ['haut', 'droite', 'bas', 'gauche'];
  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- génération d'un défi : q = public, ans = réponse (gardée par l'hôte) ---------- */
  function make(k) {
    var q = {}, ans = null, lim = LIMIT[k], i;
    if (k === 'tap') { q.goal = 'Tape le plus vite possible !'; }
    else if (k === 'couleur') {
      var mode = Math.random() < 0.5 ? 'mot' : 'encre', ids = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4), target = ids[rint(0, 3)];
      var inks = shuffle(ids);
      // le mot et l'encre d'un même bouton diffèrent toujours (piège)
      for (i = 0; i < 4; i++) if (inks[i] === ids[i]) { var j = (i + 1) % 4; var t = inks[i]; inks[i] = inks[j]; inks[j] = t; }
      for (i = 0; i < 4; i++) if (inks[i] === ids[i]) { var j2 = (i + 2) % 4; var t2 = inks[i]; inks[i] = inks[j2]; inks[j2] = t2; }
      q.mode = mode; q.target = target; q.opts = ids.map(function (w, n) { return [w, inks[n]]; });
      ans = q.opts.findIndex(function (o) { return (mode === 'mot' ? o[0] : o[1]) === target; });
    } else if (k === 'compte') {
      var sh = SHAPES[rint(0, 3)], n = rint(5, 12), items = [], others = SHAPES.filter(function (s) { return s !== sh; });
      var cells = shuffle(Array.from({ length: 30 }, function (_, x) { return x; }));
      for (i = 0; i < n + rint(4, 8); i++) { var c = cells[i]; items.push([c % 5, Math.floor(c / 5), i < n ? sh : others[rint(0, 3)], rint(0, 5)]); }
      q.shape = sh; q.items = shuffle(items);
      var opts = [n]; while (opts.length < 4) { var o = n + rint(-3, 3); if (o > 0 && opts.indexOf(o) < 0) opts.push(o); }
      q.opts = shuffle(opts); ans = q.opts.indexOf(n);
    } else if (k === 'calcul') {
      var op = ['+', '−', '×'][rint(0, 2)], a, b, r;
      if (op === '+') { a = rint(6, 39); b = rint(5, 29); r = a + b; } else if (op === '−') { a = rint(20, 60); b = rint(3, 19); r = a - b; } else { a = rint(3, 9); b = rint(3, 9); r = a * b; }
      q.txt = a + ' ' + op + ' ' + b;
      var o2 = [r]; while (o2.length < 4) { var x = r + [-10, -2, -1, 1, 2, 10, 3, -3][rint(0, 7)]; if (x >= 0 && o2.indexOf(x) < 0) o2.push(x); }
      q.opts = shuffle(o2); ans = q.opts.indexOf(r);
    } else if (k === 'chrono') { q.target = rint(2, 4); lim = q.target + 2.5; ans = q.target * 1000; }
    else if (k === 'intrus') {
      var base = SHAPES[rint(0, 7)], kind = ['couleur', 'forme', 'sens'][rint(0, 2)], odd;
      if (kind === 'forme') { var oth = SHAPES.filter(function (s) { return s !== base; }); odd = oth[rint(0, oth.length - 1)]; }
      q.base = base; q.kind = kind; q.col = rint(0, 5); q.odd = odd || base; q.oddCol = kind === 'couleur' ? (q.col + rint(1, 5)) % 6 : q.col;
      ans = rint(0, 15); q.at = ans; // les clients doivent dessiner l'intrus : sa position fait partie du défi
    } else if (k === 'fleche') { q.dir = rint(0, 3); q.inv = Math.random() < 0.45; ans = q.inv ? (q.dir + 2) % 4 : q.dir; }
    else if (k === 'reflexe') { q.at = Math.round((1.2 + Math.random() * 2.3) * 100) / 100; lim = q.at + 1.6; }
    else if (k === 'grand') {
      var nums = []; while (nums.length < 4) { var v = rint(12, 99); if (nums.indexOf(v) < 0) nums.push(v); }
      var sorted = nums.slice().sort(function (p, s) { return p - s; });
      q.opts = nums; q.size = nums.map(function (v) { return 4 - sorted.indexOf(v); }); // les petits nombres écrits en GROS
      ans = nums.indexOf(sorted[3]);
    } else if (k === 'memo') {
      var pool = shuffle(SHAPES), seen = pool.slice(0, 4), absent = pool[4];
      q.seq = seen.map(function (s) { return [s, rint(0, 5)]; }); q.show = 1.8;
      var cand = shuffle([absent].concat(seen.slice(0, 3)));
      q.opts = cand; ans = cand.indexOf(absent);
    }
    return { k: k, q: q, ans: ans, lim: lim };
  }

  function hostInit(players) {
    var st = { pids: players.map(function (p) { return p.pid; }), bots: {}, sc: {}, gone: {}, r: 0, ph: 'cd', t: 0, cur: null, resp: {}, last: null, fin: false, rep: false };
    players.forEach(function (p) { st.sc[p.pid] = 0; if (p.bot) st.bots[p.pid] = 1; });
    var pool = shuffle(KINDS); st.kinds = pool.slice(0, ROUNDS);
    return st;
  }
  function active(st) { return st.pids.filter(function (p) { return !st.gone[p]; }); }
  function start(st) { st.r++; st.cur = make(st.kinds[(st.r - 1) % st.kinds.length]); st.resp = {}; st.ph = 'q'; st.t = 0; st.last = null; }
  function mult(st) { return st.r >= DOUBLE_FROM ? 2 : 1; }
  function close(st) {
    var c = st.cur, list = active(st), out = {}, m = mult(st);
    list.forEach(function (p) { out[p] = 0; });
    var ranked;
    if (c.k === 'tap') ranked = list.filter(function (p) { return st.resp[p] && st.resp[p].n > 0; }).sort(function (a, b) { return st.resp[b].n - st.resp[a].n; });
    else if (c.k === 'chrono') ranked = list.filter(function (p) { var r = st.resp[p]; return r && Math.abs(r.ms - c.ans) < 1500; }).sort(function (a, b) { return Math.abs(st.resp[a].ms - c.ans) - Math.abs(st.resp[b].ms - c.ans); });
    else ranked = list.filter(function (p) { return st.resp[p] && st.resp[p].ok; }).sort(function (a, b) { return st.resp[a].ms - st.resp[b].ms; });
    var prevV = null, prevPts = 0;
    ranked.forEach(function (p, i) {
      var v = c.k === 'tap' ? st.resp[p].n : null;
      var pts = v !== null && v === prevV ? prevPts : (PTS[i] || 1);
      prevV = v; prevPts = pts;
      out[p] = pts * m; st.sc[p] += pts * m;
    });
    st.last = out; st.ph = 'res'; st.t = 0;
  }
  function hostTick(st, dt) {
    if (st.fin) { if (!st.rep) { st.rep = true; return { ranking: ranking(st) }; } return null; }
    st.t += dt;
    if (st.ph === 'cd' && st.t >= CD_S) start(st);
    else if (st.ph === 'q') {
      var c = st.cur, all = active(st).every(function (p) { return st.resp[p] && st.resp[p].done; });
      if (st.t >= c.lim || (all && c.k !== 'tap')) close(st);
    } else if (st.ph === 'res' && st.t >= RES_S) {
      if (st.r >= ROUNDS) { st.ph = 'end'; st.fin = true; } else start(st);
    }
    return null;
  }
  function ranking(st) { return st.pids.slice().sort(function (a, b) { return (st.sc[b] - st.sc[a]) || ((st.gone[a] ? 1 : 0) - (st.gone[b] ? 1 : 0)); }); }
  function hostInput(st, pid, m) {
    if (!m || st.ph !== 'q' || m.r !== st.r || st.gone[pid]) return;
    var c = st.cur, prev = st.resp[pid];
    var hostMs = st.t * 1000;
    if (c.k === 'tap') {
      if (m.t !== 'tap') return;
      var n = Math.floor(+m.n);
      if (!(n >= 0)) return;
      n = Math.min(n, Math.ceil(st.t * 17) + 2, 90);
      if (!prev || n > prev.n) st.resp[pid] = { n: n, done: false };
      return;
    }
    if (prev) return; // une seule réponse
    var ms = +m.ms;
    if (!isFinite(ms) || ms < 0) return;
    if (c.k === 'chrono') {
      if (m.t !== 'stop') return;
      if (ms > hostMs + 400) ms = hostMs; // ne peut pas avoir attendu plus longtemps que l'hôte
      st.resp[pid] = { ms: Math.round(ms), done: true, ok: Math.abs(ms - c.ans) < 1500 };
      return;
    }
    if (c.k === 'reflexe') {
      if (m.t !== 'tap') return;
      if (m.early) { st.resp[pid] = { done: true, ok: false, early: true }; return; }
      if (ms < 100 || hostMs + 400 < c.q.at * 1000 + ms) { st.resp[pid] = { done: true, ok: false, early: true }; return; }
      st.resp[pid] = { ms: Math.round(ms), done: true, ok: true };
      return;
    }
    if (m.t !== 'ans') return;
    var a = m.a | 0;
    if (ms < 150 || ms > hostMs + 400) ms = Math.max(150, Math.min(ms, hostMs));
    if (c.k === 'memo' && ms < c.q.show * 1000 - 300) return; // pas avant la fin de l'affichage
    var max = c.k === 'intrus' ? 15 : 3;
    if (a < 0 || a > max) return;
    st.resp[pid] = { a: a, ms: Math.round(ms), done: true, ok: a === c.ans };
  }
  function hostLeave(st, pid) { st.gone[pid] = true; }
  function snapshot(st, pid) {
    var c = st.cur, r = st.resp[pid];
    var s = { ph: st.ph, r: st.r, n: ROUNDS, x2: st.r >= DOUBLE_FROM ? 1 : 0, sc: st.sc };
    if (c && (st.ph === 'q' || st.ph === 'res')) {
      s.k = c.k; s.q = c.q; s.lim = c.lim; s.left = Math.max(0, Math.round((c.lim - st.t) * 10) / 10);
      s.done = r ? (c.k === 'tap' ? r.n : 1) : 0;
      if (st.ph === 'res') {
        s.ans = c.ans; s.last = st.last; s.mine = r ? { ok: !!r.ok, ms: r.ms, n: r.n, a: r.a, early: !!r.early } : null;
        s.cnt = {}; active(st).forEach(function (p) { var x = st.resp[p]; s.cnt[p] = x ? (c.k === 'tap' ? x.n : c.k === 'chrono' ? x.ms : x.ok ? 1 : 0) : null; });
      }
      if (st.bots[pid] && st.ph === 'q') { s.bot = { ans: c.ans, t: st.t }; }
    }
    return s;
  }
  function bot(s, pid) {
    if (s.ph !== 'q' || !s.bot) return null;
    var t = s.bot.t;
    if (s.k === 'tap') return Math.random() < 0.3 ? { t: 'tap', r: s.r, n: Math.floor(t * (6 + Math.random() * 5)) } : null;
    if (s.done) return null;
    if (s.k === 'chrono') { var tg = s.q.target; return t >= tg - 0.4 && Math.random() < 0.25 ? { t: 'stop', r: s.r, ms: Math.round(tg * 1000 + (Math.random() - 0.5) * 700) } : null; }
    if (s.k === 'reflexe') { if (t < s.q.at + 0.25) return null; return Math.random() < 0.3 ? { t: 'tap', r: s.r, ms: Math.round((t - s.q.at) * 1000) } : null; }
    if (s.k === 'memo' && t < s.q.show + 0.3) return null;
    if (t < 0.9 || Math.random() > 0.08) return null;
    var max = s.k === 'intrus' ? 15 : 3, a = Math.random() < 0.78 ? s.bot.ans : Math.floor(Math.random() * (max + 1));
    return { t: 'ans', r: s.r, a: a, ms: Math.round(t * 1000) };
  }

  /* ================================ CLIENT ================================ */
  var INK = '#1E1A3A';
  function shapeSVG(name, col, size, rot) {
    var c = typeof col === 'number' ? COLS[col][1] : col, st = 'stroke="' + INK + '" stroke-width="6" stroke-linejoin="round"', d;
    switch (name) {
      case 'etoile': d = '<path d="M50 6 L61 37 L94 38 L68 58 L77 90 L50 71 L23 90 L32 58 L6 38 L39 37 Z" fill="' + c + '" ' + st + '/>'; break;
      case 'coeur': d = '<path d="M50 88 C10 60 6 34 22 20 C34 10 46 16 50 28 C54 16 66 10 78 20 C94 34 90 60 50 88 Z" fill="' + c + '" ' + st + '/>'; break;
      case 'rond': d = '<circle cx="50" cy="50" r="38" fill="' + c + '" ' + st + '/>'; break;
      case 'triangle': d = '<path d="M50 10 L90 86 L10 86 Z" fill="' + c + '" ' + st + '/>'; break;
      case 'carre': d = '<rect x="14" y="14" width="72" height="72" rx="12" fill="' + c + '" ' + st + '/>'; break;
      case 'losange': d = '<path d="M50 6 L90 50 L50 94 L10 50 Z" fill="' + c + '" ' + st + '/>'; break;
      case 'lune': d = '<path d="M62 8 A42 42 0 1 0 92 66 A34 34 0 1 1 62 8 Z" fill="' + c + '" ' + st + '/>'; break;
      default: d = '<path d="M58 4 L18 56 H46 L38 96 L82 40 H54 Z" fill="' + c + '" ' + st + '/>';
    }
    return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '"' + (rot ? ' style="transform:rotate(' + rot + 'deg)"' : '') + '>' + d + '</svg>';
  }
  var ARROWS = ['⬆', '➡', '⬇', '⬅'];
  var TITLES = { tap: 'Tape tape tape !', couleur: 'Couleur piège', compte: 'Compte vite', calcul: 'Calcul éclair', chrono: 'Chrono à l’aveugle', intrus: 'Trouve l’intrus', fleche: 'Flèches', reflexe: 'Réflexe', grand: 'Le plus grand', memo: 'Mémoire' };
  var BG = { tap: '#FF4F9A', couleur: '#3E2A8A', compte: '#2EC4B6', calcul: '#FF8A3D', chrono: '#3A86FF', intrus: '#8BD346', fleche: '#9B5DE5', reflexe: '#FF5D5D', grand: '#FFD23F', memo: '#F15BB5' };
  var V = null;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function mount(el, ctx) {
    V = { el: el, ctx: ctx, key: '', t0: 0, taps: 0, sentTaps: 0, tapT: 0, raf: 0, stopped: false, early: false, green: false, resKey: '', endDone: false };
    el.innerHTML = '<div class="ec"><div class="ec-hud"><span class="ec-pill" id="ec-r"></span><span class="ec-pill sun" id="ec-sc"></span></div>' +
      '<div class="ec-bar"><i id="ec-bar"></i></div><div class="ec-card" id="ec-card"></div><div class="ec-res hidden" id="ec-res"></div></div>';
    el.addEventListener('pointerdown', onDown);
    V.loop = function () { V.raf = requestAnimationFrame(V.loop); frame(); };
    V.raf = requestAnimationFrame(V.loop);
  }
  function unmount() { if (!V) return; cancelAnimationFrame(V.raf); V.el.removeEventListener('pointerdown', onDown); clearInterval(V.tapI); V = null; }
  function now() { return performance.now(); }
  function elapsed() { return now() - V.t0; }
  function send(m) { V.ctx.send(m); }
  function onDown(e) {
    if (!V || !V.snap || V.snap.ph !== 'q') return;
    var s = V.snap, b = e.target.closest('[data-a]');
    if (s.k === 'tap') {
      if (!e.target.closest('.ec-tapzone')) return;
      V.taps++; V.ctx.vibrate(8); if (V.taps % 2) V.ctx.sfx('tap');
      var z = V.el.querySelector('.ec-count'); if (z) z.textContent = V.taps;
      var zz = V.el.querySelector('.ec-tapzone'); if (zz) { zz.classList.remove('hit'); void zz.offsetWidth; zz.classList.add('hit'); }
      return;
    }
    if (V.answered) return;
    if (s.k === 'chrono') { if (!e.target.closest('.ec-stop')) return; V.answered = true; send({ t: 'stop', r: s.r, ms: Math.round(elapsed()) }); V.ctx.sfx('play'); mark('Arrêté à ' + (elapsed() / 1000).toFixed(2).replace('.', ',') + ' s'); return; }
    if (s.k === 'reflexe') {
      if (!e.target.closest('.ec-reflex')) return;
      V.answered = true;
      if (!V.green) { send({ t: 'tap', r: s.r, early: true }); V.ctx.sfx('bad'); V.ctx.vibrate(120); mark('Trop tôt !', true); }
      else { var ms = Math.round(now() - V.greenAt); send({ t: 'tap', r: s.r, ms: ms }); V.ctx.sfx('play'); mark(ms + ' ms'); }
      return;
    }
    if (!b) return;
    if (s.k === 'memo' && elapsed() < s.q.show * 1000) return;
    V.answered = true;
    send({ t: 'ans', r: s.r, a: +b.dataset.a, ms: Math.round(elapsed()) });
    b.classList.add('picked'); V.ctx.sfx('play'); V.ctx.vibrate(15);
    V.el.querySelectorAll('[data-a]').forEach(function (x) { if (x !== b) x.classList.add('off'); });
  }
  function mark(txt, bad) { var m = V.el.querySelector('.ec-mark'); if (m) { m.textContent = txt; m.classList.toggle('bad', !!bad); m.classList.remove('hidden'); } }
  function frame() {
    var s = V.snap; if (!s) return;
    if (s.ph === 'q') {
      var left = Math.max(0, s.lim * 1000 - elapsed()), bar = V.el.querySelector('#ec-bar');
      if (bar) bar.style.transform = 'scaleX(' + (left / (s.lim * 1000)).toFixed(3) + ')';
      if (s.k === 'chrono') {
        var cv = V.el.querySelector('.ec-chrono'), e = elapsed() / 1000;
        if (cv && !V.answered) cv.textContent = e < 1.2 ? e.toFixed(2).replace('.', ',') : '?,??';
      } else if (s.k === 'reflexe' && !V.green && !V.answered && elapsed() >= s.q.at * 1000) {
        V.green = true; V.greenAt = now();
        var z = V.el.querySelector('.ec-reflex'); if (z) { z.classList.add('go'); z.innerHTML = '<b>TAPE !</b>'; }
        V.ctx.sfx('go'); V.ctx.vibrate(40);
      } else if (s.k === 'memo' && !V.memoHidden && elapsed() >= s.q.show * 1000) {
        V.memoHidden = true;
        var sq = V.el.querySelector('.ec-seq'); if (sq) sq.classList.add('gone');
        var op = V.el.querySelector('.ec-opts'); if (op) op.classList.remove('wait');
        var ti = V.el.querySelector('.ec-q'); if (ti) ti.textContent = 'Lequel n’était PAS là ?';
        V.ctx.sfx('turn');
      }
      if (s.k === 'tap' && V.taps !== V.sentTaps && now() - V.tapT > 150) { V.sentTaps = V.taps; V.tapT = now(); send({ t: 'tap', r: s.r, n: V.taps }); }
    }
  }
  function question(s) {
    var q = s.q, h = '', i;
    if (s.k === 'tap') h = '<p class="ec-q">Tape la cible le plus de fois possible !</p><button class="ec-tapzone"><span class="ec-count">0</span><small>taps</small></button>';
    else if (s.k === 'couleur') {
      h = '<p class="ec-q">Touche ' + (q.mode === 'mot' ? 'le <u>MOT</u>' : 'l’<u>ENCRE</u>') + ' <span class="ec-target" style="background:' + COLS[q.target][1] + '">' + COLS[q.target][0] + '</span></p><div class="ec-opts g2">' +
        q.opts.map(function (o, n) { return '<button class="ec-opt word" data-a="' + n + '" style="color:' + COLS[o[1]][1] + '">' + COLS[o[0]][0] + '</button>'; }).join('') + '</div>';
    } else if (s.k === 'compte') {
      h = '<p class="ec-q">Combien de ' + shapeSVG(q.shape, '#FFD23F', 30) + ' ?</p><div class="ec-field">' +
        q.items.map(function (it) { return '<span style="left:' + (it[0] * 20 + 3 + (it[1] % 2) * 6) + '%;top:' + (it[1] * 16.6 + 1) + '%">' + shapeSVG(it[2], it[2] === q.shape ? '#FFD23F' : it[3], 34, (it[0] * 37 + it[1] * 53) % 60 - 30) + '</span>'; }).join('') +
        '</div><div class="ec-opts g4">' + q.opts.map(function (o, n) { return '<button class="ec-opt num" data-a="' + n + '">' + o + '</button>'; }).join('') + '</div>';
    } else if (s.k === 'calcul') {
      h = '<p class="ec-big">' + esc(q.txt) + ' = ?</p><div class="ec-opts g2">' + q.opts.map(function (o, n) { return '<button class="ec-opt num" data-a="' + n + '">' + o + '</button>'; }).join('') + '</div>';
    } else if (s.k === 'chrono') {
      h = '<p class="ec-q">Arrête le chrono à <b>' + q.target + ',00 s</b> pile !<br><small>Il disparaît après 1 seconde…</small></p><div class="ec-chrono">0,00</div><button class="ec-stop">STOP</button><p class="ec-mark hidden"></p>';
    } else if (s.k === 'intrus') {
      h = '<p class="ec-q">Touche celui qui est différent !</p><div class="ec-grid">';
      for (i = 0; i < 16; i++) {
        var odd = i === q.at;
        h += '<button class="ec-cell" data-a="' + i + '">' + shapeSVG(odd ? q.odd : q.base, odd ? q.oddCol : q.col, 54, odd && q.kind === 'sens' ? 180 : 0) + '</button>';
      }
      h += '</div>';
    } else if (s.k === 'fleche') {
      h = '<p class="ec-q">' + (q.inv ? 'Touche la flèche <u>OPPOSÉE</u> !' : 'Touche la <u>MÊME</u> flèche !') + '</p><div class="ec-arrow' + (q.inv ? ' inv' : '') + '">' + ARROWS[q.dir] + '</div><div class="ec-cross">' +
        [0, 1, 2, 3].map(function (d) { return '<button class="ec-opt arr d' + d + '" data-a="' + d + '" aria-label="' + DIRS[d] + '">' + ARROWS[d] + '</button>'; }).join('') + '</div>';
    } else if (s.k === 'reflexe') {
      h = '<p class="ec-q">Attends que ça passe au <b>VERT</b>… puis tape !</p><button class="ec-reflex"><b>Attends…</b></button><p class="ec-mark hidden"></p>';
    } else if (s.k === 'grand') {
      h = '<p class="ec-q">Touche le nombre le plus <u>GRAND</u> !</p><div class="ec-opts g2">' + q.opts.map(function (o, n) { return '<button class="ec-opt num sz' + q.size[n] + '" data-a="' + n + '">' + o + '</button>'; }).join('') + '</div>';
    } else if (s.k === 'memo') {
      h = '<p class="ec-q">Retiens bien ces formes…</p><div class="ec-seq">' + q.seq.map(function (x) { return shapeSVG(x[0], x[1], 62); }).join('') + '</div>' +
        '<div class="ec-opts g4 wait">' + q.opts.map(function (o, n) { return '<button class="ec-opt shp" data-a="' + n + '">' + shapeSVG(o, '#FFF4E0', 46) + '</button>'; }).join('') + '</div>';
    }
    return h;
  }
  function render(s, ctx) {
    if (!V) return;
    V.snap = s;
    var me = ctx.me;
    V.el.querySelector('#ec-r').innerHTML = s.ph === 'cd' ? 'Prêts ?' : 'Défi ' + Math.max(1, s.r) + '/' + s.n + (s.x2 ? ' <small class="x2">×2</small>' : '');
    V.el.querySelector('#ec-sc').textContent = (s.sc[me] || 0) + ' pts';
    var card = V.el.querySelector('#ec-card'), res = V.el.querySelector('#ec-res');
    var key = s.ph === 'cd' ? 'cd' : s.r + ':' + s.k;
    if (s.ph === 'cd') {
      if (V.key !== 'cd') { V.key = 'cd'; card.style.setProperty('--bg', '#5B3FD1'); card.innerHTML = '<p class="ec-title">Éclair !</p><p class="ec-q">10 micro-défis.<br>Lis vite, réponds plus vite !</p>'; }
      return;
    }
    if (s.ph === 'q' && V.key !== key) {
      V.key = key; V.t0 = now(); V.answered = false; V.green = false; V.memoHidden = false; V.taps = 0; V.sentTaps = 0;
      res.classList.add('hidden');
      card.style.setProperty('--bg', BG[s.k]);
      card.className = 'ec-card k-' + s.k + ' pop';
      card.innerHTML = '<p class="ec-title">' + TITLES[s.k] + (s.x2 ? ' <span class="ec-x2">×2</span>' : '') + '</p>' + question(s);
      ctx.sfx(s.r === 1 ? 'go' : 'whoosh');
      if (s.r === 8) ctx.sfx('alert');
    }
    if (s.ph === 'res' && V.resKey !== key) {
      V.resKey = key; V.key = key;
      var mine = s.last ? s.last[me] || 0 : 0;
      // révéler la bonne réponse
      var good = V.el.querySelector('[data-a="' + s.ans + '"]'); if (good && s.k !== 'tap' && s.k !== 'chrono') good.classList.add('good');
      var sub = '';
      if (s.k === 'tap') sub = (s.mine && s.mine.n ? s.mine.n : 0) + ' taps';
      else if (s.k === 'chrono') sub = s.mine && s.mine.ms ? 'Écart : ' + (Math.abs(s.mine.ms - s.ans) / 1000).toFixed(2).replace('.', ',') + ' s' : 'Pas arrêté';
      else if (s.k === 'reflexe') sub = s.mine ? (s.mine.early ? 'Faux départ' : s.mine.ms + ' ms') : 'Trop lent';
      else sub = s.mine ? (s.mine.ok ? 'Bonne réponse' : 'Raté') : 'Pas de réponse';
      var tops = Object.keys(s.last || {}).filter(function (p) { return s.last[p] > 0; }).sort(function (a, b) { return s.last[b] - s.last[a]; }).slice(0, 4);
      res.innerHTML = '<div class="ec-verdict ' + (mine > 0 ? 'ok' : 'ko') + '">' + (mine > 0 ? '+' + mine : '✗') + '</div><p class="ec-sub">' + esc(sub) + '</p>' +
        '<div class="ec-tops">' + tops.map(function (p) { return '<span>' + ctx.avatar(p, 30) + '<b>+' + s.last[p] + '</b></span>'; }).join('') + '</div>';
      res.classList.remove('hidden');
      ctx.sfx(mine > 0 ? 'ding' : 'error'); if (mine > 0) ctx.vibrate(25);
    }
    if (s.ph === 'end' && !V.endDone) {
      V.endDone = true; res.classList.add('hidden');
      var ids = Object.keys(s.sc).sort(function (a, b) { return s.sc[b] - s.sc[a]; });
      card.className = 'ec-card end'; card.style.setProperty('--bg', '#2A1B5C');
      card.innerHTML = '<p class="ec-title">Résultats</p><div class="ec-final">' + ids.map(function (p, i) {
        var pl = ctx.player(p) || { name: '?' };
        return '<div class="ec-row' + (p === me ? ' me' : '') + '" style="animation-delay:' + (i * 0.08) + 's"><span class="k">' + (i + 1) + '</span>' + ctx.avatar(p, 34) + '<span class="n">' + esc(pl.name) + '</span><b>' + s.sc[p] + '</b></div>';
      }).join('') + '</div>';
      if (ctx.trophy) ctx.trophy('eclair', s.sc[me] || 0);
    }
  }

  global.Core.registerGame({
    id: 'eclair', n: 'Éclair', min: 2, max: 8, orient: 'portrait',
    desc: '10 micro-défis de quelques secondes : couleurs pièges, calcul, chrono, intrus, réflexe… Le plus rapide marque le plus. Les 3 derniers comptent double !',
    how: 'Lis la consigne en haut, réponds en touchant l’écran. Une seule réponse par défi.',
    icon: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="#5B3FD1" stroke="#1E1A3A" stroke-width="3"/><path d="M36 6 L16 36 H30 L26 58 L48 26 H34 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="12" r="5" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="3"/><circle cx="12" cy="50" r="4" fill="#2EE6A8" stroke="#1E1A3A" stroke-width="3"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, snapshot: snapshot, bot: bot,
    mount: mount, render: render, unmount: unmount,
    _test: { make: make, KINDS: KINDS }
  });
})(typeof window !== 'undefined' ? window : globalThis);
