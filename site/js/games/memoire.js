/* Mémoire des couleurs (id: memoire) — une séquence de couleurs (et de notes) qui s'allonge à chaque manche.
 * Regarde, puis refais-la sur ton téléphone. Une erreur = éliminé (sauf si tout le monde se trompe).
 * Réussir rapporte la longueur de la séquence ; le plus rapide gagne +3.
 */
(function (global) {
  'use strict';
  var READY_S = 1.2, RESULT_S = 2.4, MAX_ROUNDS = 8, GAME_S = 58;
  var PADS = [
    { c: '#FF4F6D', f: 330, n: 'cœur' }, { c: '#FFD23F', f: 392, n: 'étoile' },
    { c: '#2EE6A8', f: 494, n: 'goutte' }, { c: '#3A86FF', f: 587, n: 'losange' }
  ];
  function K() { return global.PartyKit; }
  function step(rd) { return Math.max(0.36, 0.62 - rd * 0.035); }

  function hostInit(players) {
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'ready', pt: 0, rd: 0, seq: [], sc: {}, outRd: {}, gone: {}, el: 0, reported: false };
    st.ids.forEach(function (p) { st.sc[p] = 0; });
    st.alive = st.ids.slice();
    return st;
  }
  function newRound(st) {
    st.rd++; st.ph = 'show'; st.pt = 0;
    if (!st.seq.length) for (var i = 0; i < 2; i++) st.seq.push(Math.floor(Math.random() * 4));
    var nx; do { nx = Math.floor(Math.random() * 4); } while (st.seq.length > 1 && nx === st.seq[st.seq.length - 1] && nx === st.seq[st.seq.length - 2]);
    st.seq.push(nx);
    st.prog = {}; st.res = {}; st.time = {}; st.fast = null; st.gain = {};
    st.alive.forEach(function (p) { st.prog[p] = 0; st.res[p] = 'play'; });
  }
  function limit(st) { return 3 + st.seq.length * 0.9; }
  function hostTick(st, dt) {
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.T += dt; st.pt += dt; st.el += dt;
    if (st.ph === 'ready') { if (st.pt >= READY_S) newRound(st); return null; }
    if (st.ph === 'show') { if (st.pt >= st.seq.length * step(st.rd) + 0.3) { st.ph = 'input'; st.pt = 0; } return null; }
    if (st.ph === 'input') {
      var pending = st.alive.filter(function (p) { return st.res[p] === 'play'; });
      if (!pending.length || st.pt >= limit(st)) {
        pending.forEach(function (p) { st.res[p] = 'late'; });
        closeRound(st);
      }
      return null;
    }
    if (st.ph === 'result' && st.pt >= RESULT_S) {
      var n0 = st.ids.length;
      if ((n0 > 1 && st.alive.length <= 1) || st.alive.length === 0 || st.rd >= MAX_ROUNDS || st.el >= GAME_S) st.ph = 'over';
      else newRound(st);
    }
    return null;
  }
  function closeRound(st) {
    var ok = st.alive.filter(function (p) { return st.res[p] === 'ok'; });
    ok.sort(function (a, b) { return st.time[a] - st.time[b]; });
    ok.forEach(function (p, i) { var g = st.seq.length + (i === 0 ? 3 : 0); st.sc[p] += g; st.gain[p] = g; });
    st.fast = ok[0] || null;
    if (ok.length) {
      st.alive.forEach(function (p) { if (st.res[p] !== 'ok') st.outRd[p] = st.rd; });
      st.alive = ok.slice();
    }
    st.ph = 'result'; st.pt = 0;
  }
  function ranking(st) {
    return K().rank(st.ids, function (p) { return [st.gone[p] ? -1 : 0, st.alive.indexOf(p) >= 0 ? 99 : (st.outRd[p] || 0), st.sc[p]]; });
  }
  function hostInput(st, pid, m) {
    if (!m || m.t !== 'tap' || st.ph !== 'input' || m.r !== st.rd || st.res[pid] !== 'play') return;
    var i = m.i | 0; if (i < 0 || i > 3) return;
    if (st.seq[st.prog[pid]] === i) {
      st.prog[pid]++;
      if (st.prog[pid] >= st.seq.length) { st.res[pid] = 'ok'; st.time[pid] = st.pt; }
    } else st.res[pid] = 'fail';
  }
  function hostLeave(st, pid) { st.gone[pid] = true; st.alive = st.alive.filter(function (p) { return p !== pid; }); if (st.res) st.res[pid] = 'fail'; if (!st.outRd[pid]) st.outRd[pid] = 0; }
  function snapshot(st, pid) {
    var lit = -1, li = -1;
    if (st.ph === 'show') { var s = step(st.rd), k = Math.floor(st.pt / s); if (k < st.seq.length && st.pt - k * s < s * 0.72) { lit = st.seq[k]; li = k; } }
    return {
      ph: st.ph, rd: st.rd, me: pid, len: st.seq.length, seq: st.ph === 'ready' ? [] : st.seq, lit: lit, li: li,
      tl: st.ph === 'input' ? Math.max(0, Math.ceil(limit(st) - st.pt)) : 0,
      ids: st.ids.filter(function (p) { return !st.gone[p]; }), al: st.alive, res: st.res || {}, prog: st.prog || {}, sc: st.sc, gain: st.gain || {}, fast: st.fast, outRd: st.outRd
    };
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'input' || s.res[pid] !== 'play' || Math.random() > LV(lv, 0.25, 0.35, 0.45)) return null;
    var k = s.prog[pid] || 0, good = s.seq[k];
    var pOk = LV(lv, 0.97 - s.rd * 0.03, 0.985 - s.rd * 0.012, 0.997 - s.rd * 0.004);
    return { t: 'tap', r: s.rd, i: Math.random() < pOk ? good : (good + 1 + Math.floor(Math.random() * 3)) % 4 };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var SH = [
    '<path d="M50 84 C20 62 10 44 22 30 C32 18 46 22 50 34 C54 22 68 18 78 30 C90 44 80 62 50 84 Z"/>',
    '<path d="M50 12 L60 38 L88 40 L66 58 L74 86 L50 70 L26 86 L34 58 L12 40 L40 38 Z"/>',
    '<path d="M50 12 C64 34 76 48 76 62 C76 78 64 88 50 88 C36 88 24 78 24 62 C24 48 36 34 50 12 Z"/>',
    '<path d="M50 10 L88 50 L50 90 L12 50 Z"/>'
  ];
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk mm"><div class="pk-hud"><span class="pk-pill me-rd">Manche 1</span><span class="pk-pill me-t">—</span><span class="pk-pill sun me-sc">0 pt</span></div>' +
      '<div class="me-msg">Prépare-toi…</div><div class="me-dots"></div>' +
      '<div class="me-grid">' + PADS.map(function (p, i) { return '<button class="me-pad" data-i="' + i + '" style="--pc:' + p.c + '"><svg viewBox="0 0 100 100">' + SH[i] + '</svg></button>'; }).join('') + '</div>' +
      '<div class="me-who"></div></div>';
    var root = el.querySelector('.mm');
    v = { el: el, root: root, ctx: ctx, snap: null, pads: root.querySelectorAll('.me-pad'), lastLi: -1, lp: 0, lr: 0, failed: false, whoKey: '' };
    root.querySelector('.me-grid').addEventListener('pointerdown', onTap);
    v.kd = function (e) { var i = ['1', '2', '3', '4'].indexOf(e.key); if (i < 0) i = ['ArrowUp', 'ArrowRight', 'ArrowLeft', 'ArrowDown'].indexOf(e.key); if (i >= 0) { e.preventDefault(); press(i); } };
    global.addEventListener('keydown', v.kd);
  }
  function flash(i, cls) {
    var p = v.pads[i]; if (!p) return;
    p.classList.remove('lit', 'bad'); void p.offsetWidth; p.classList.add(cls || 'lit');
    clearTimeout(p._t); p._t = setTimeout(function () { p.classList.remove('lit', 'bad'); }, 260);
  }
  function onTap(e) { var b = e.target.closest('.me-pad'); if (!b) return; e.preventDefault(); press(+b.dataset.i); }
  function press(i) {
    var s = v.snap, ctx = v.ctx; if (!s) return;
    if (s.ph !== 'input' || s.res[ctx.me] !== 'play' || v.failed || v.lr !== s.rd) { flash(i); K().tone(PADS[i].f * 0.5, 0.12, 'square'); return; }
    if (v.lp >= s.len) return;
    ctx.send({ t: 'tap', r: s.rd, i: i });
    if (s.seq[v.lp] === i) {
      flash(i); K().tone(PADS[i].f, 0.25); ctx.vibrate(12); v.lp++;
      if (v.lp >= s.len) { ctx.sfx('ding'); K().banner(v.root, 'Bravo !', 'gold'); }
    } else {
      flash(i, 'bad'); ctx.sfx('bad'); ctx.vibrate([80, 40, 80]); v.failed = true;
      v.root.classList.remove('pk-shake'); void v.root.offsetWidth; v.root.classList.add('pk-shake');
      K().banner(v.root, 'Raté !', 'bad');
    }
    paintDots(s);
  }
  function paintDots(s) {
    var n = s.len, h = '';
    var prog = s.ph === 'input' ? Math.max(v.lp, s.prog[v.ctx.me] || 0) : s.ph === 'show' ? s.li + 1 : 0;
    for (var i = 0; i < n; i++) h += '<i class="' + (i < prog ? 'on' : '') + '"' + (s.ph !== 'show' && i < prog && s.seq[i] != null ? ' style="--pc:' + PADS[s.seq[i]].c + '"' : '') + '></i>';
    v.root.querySelector('.me-dots').innerHTML = h;
  }
  function render(s, ctx) {
    if (!v) return;
    var PK = K(), prev = v.snap; v.snap = s; v.ctx = ctx;
    var me = ctx.me, q = function (c) { return v.root.querySelector(c); };
    if (v.lr !== s.rd) { v.lr = s.rd; v.lp = 0; v.failed = false; }
    q('.me-rd').textContent = 'Manche ' + Math.max(1, s.rd);
    var t = q('.me-t'); t.textContent = s.ph === 'input' ? s.tl + ' s' : s.len ? s.len + ' couleurs' : '—'; t.className = 'pk-pill me-t' + (s.ph === 'input' && s.tl <= 3 ? ' hot' : '');
    q('.me-sc').textContent = (s.sc[me] || 0) + ' pts';
    if (s.ph === 'show' && s.li !== v.lastLi && s.lit >= 0) { flash(s.lit); PK.tone(PADS[s.lit].f, 0.3); }
    v.lastLi = s.li;
    var inGame = s.al.indexOf(me) >= 0, msg = '';
    if (s.ph === 'ready') msg = 'Regarde bien les couleurs…';
    else if (s.ph === 'show') msg = inGame ? 'Regarde…' : 'Tu es éliminé·e : regarde les autres';
    else if (s.ph === 'input') msg = !inGame ? 'Les autres répètent…' : s.res[me] === 'ok' || v.lp >= s.len ? 'Réussi ! On attend les autres…' : (s.res[me] === 'fail' || v.failed) ? 'Raté…' : 'À toi ! Refais la séquence';
    else if (s.ph === 'result') {
      var g = s.gain[me];
      msg = g ? '+' + g + ' pts' + (s.fast === me ? ' (le plus rapide !)' : '') : s.al.indexOf(me) >= 0 ? 'Tout le monde s’est trompé : on continue' : s.outRd[me] === s.rd ? 'Éliminé·e !' : 'Résultats';
    }
    q('.me-msg').textContent = msg;
    v.root.dataset.ph = s.ph;
    v.root.classList.toggle('turn', s.ph === 'input' && inGame && s.res[me] === 'play' && !v.failed && v.lp < s.len);
    paintDots(s);
    var who = s.ids.map(function (pid) {
      var r = s.al.indexOf(pid) < 0 ? 'out' : s.ph === 'input' || s.ph === 'result' ? (s.res[pid] || 'play') : 'play';
      return '<span class="me-pl ' + r + (pid === me ? ' self' : '') + '">' + ctx.avatar(pid, 34) + '<b>' + (r === 'ok' ? '✓' : r === 'fail' || r === 'late' || r === 'out' ? '✕' : s.ph === 'input' ? (s.prog[pid] || 0) : '') + '</b></span>';
    }).join('');
    if (who !== v.whoKey) { v.whoKey = who; q('.me-who').innerHTML = who; }
    if (prev && prev.ph !== s.ph) {
      if (s.ph === 'input' && inGame) { ctx.sfx('go'); ctx.vibrate(25); }
      if (s.ph === 'result') { if (s.gain[me]) ctx.sfx(s.fast === me ? 'win' : 'ding'); else if (s.outRd[me] === s.rd) ctx.sfx('bad'); }
    }
    if (s.ph === 'over' && (!prev || prev.ph !== 'over')) {
      var ids = s.ids.slice().sort(function (a, b) { var A = s.al.indexOf(a) >= 0 ? 99 : s.outRd[a] || 0, B = s.al.indexOf(b) >= 0 ? 99 : s.outRd[b] || 0; return (B - A) || (s.sc[b] - s.sc[a]); });
      PK.endBoard(v.root, ctx, ids.map(function (p) { return { pid: p, val: s.sc[p] + ' pts', sub: s.al.indexOf(p) >= 0 ? 'jusqu’au bout' : 'manche ' + (s.outRd[p] || 1) }; }), 'Mémoire');
      ctx.sfx('fanfare');
    }
  }
  function unmount() { if (!v) return; global.removeEventListener('keydown', v.kd); v.el.innerHTML = ''; v = null; }

  Core.registerGame({
    id: 'memoire', n: 'Mémoire des couleurs', retired: true,
    desc: 'Regarde la séquence de couleurs puis refais-la sans erreur : elle s’allonge à chaque manche !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><g stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"><rect x="6" y="6" width="24" height="24" rx="7" fill="#FF4F6D"/><rect x="34" y="6" width="24" height="24" rx="7" fill="#FFD23F"/><rect x="6" y="34" width="24" height="24" rx="7" fill="#2EE6A8"/><rect x="34" y="34" width="24" height="24" rx="7" fill="#3A86FF"/></g><circle cx="46" cy="18" r="5" fill="#fff"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
