/* Patate chaude (id: patate) — une patate-pétard passe de main en main : tape l'avatar d'un joueur pour la lui lancer.
 * Elle explose au bout d'un temps caché : celui qui la tient est éliminé. Le dernier en lice gagne.
 * Interdit de la renvoyer directement à celui qui vient de te la lancer (sauf à deux).
 */
(function (global) {
  'use strict';
  var READY_S = 1.4, FLY_S = 0.32, BOOM_S = 2.3, CATCH_CD = 0.2;
  function K() { return global.PartyKit; }

  function hostInit(players) {
    var st = { ids: players.map(function (p) { return p.pid; }), T: 0, ph: 'ready', pt: 0, rd: 0, out: [], hold: {}, gone: {}, reported: false };
    var n = st.ids.length; st.lives = {};
    st.ids.forEach(function (p) { st.hold[p] = 0; st.lives[p] = n === 2 ? 3 : n === 3 ? 2 : 1; });
    st.alive = st.ids.slice();
    newRound(st);
    return st;
  }
  function newRound(st) {
    st.rd++; st.ph = st.rd === 1 ? 'ready' : 'play'; st.pt = 0; st.ft = 0;
    var n = st.alive.length;
    st.fuse = (n > 4 ? 3.5 + Math.random() * 5 : 4.5 + Math.random() * 6);
    st.holder = st.alive[Math.floor(Math.random() * n)]; st.from = null; st.fly = null; st.cd = 0.6; st.boom = null;
  }
  function hostTick(st, dt) {
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: ranking(st) }; } return null; }
    st.T += dt; st.pt += dt;
    if (st.ph === 'ready') { if (st.pt >= READY_S) { st.ph = 'play'; st.pt = 0; } return null; }
    if (st.ph === 'boom') {
      if (st.pt >= BOOM_S) { if (st.alive.length <= 1) st.ph = 'over'; else newRound(st); }
      return null;
    }
    st.ft += dt; st.cd = Math.max(0, st.cd - dt);
    if (st.fly) { st.fly.t += dt; if (st.fly.t >= FLY_S) { st.from = st.fly.from; st.holder = st.fly.to; st.fly = null; st.cd = CATCH_CD; } }
    else if (st.holder) st.hold[st.holder] += dt;
    if (st.ft >= st.fuse) {
      var victim = st.fly ? st.fly.to : st.holder;
      st.fly = null; st.boom = victim; st.holder = victim;
      explode(st, victim);
    }
    return null;
  }
  function explode(st, pid) {
    st.lives[pid] = Math.max(0, st.lives[pid] - 1);
    st.ph = 'boom'; st.pt = 0;
    if (st.lives[pid] > 0) return;
    st.alive = st.alive.filter(function (p) { return p !== pid; });
    if (st.out.indexOf(pid) < 0) st.out.push(pid);
    st.ph = 'boom'; st.pt = 0;
  }
  function ranking(st) {
    return st.alive.slice().sort(function (a, b) { return st.lives[b] - st.lives[a]; }).concat(st.out.slice().reverse());
  }
  function canPass(st, pid, to) {
    if (st.ph !== 'play' || st.fly || st.holder !== pid || st.cd > 0) return false;
    if (to === pid || st.alive.indexOf(to) < 0) return false;
    if (to === st.from && st.alive.length > 2) return false;
    return true;
  }
  function hostInput(st, pid, m) {
    if (!m || m.t !== 'pass' || typeof m.to !== 'string') return;
    if (!canPass(st, pid, m.to)) return;
    st.fly = { from: pid, to: m.to, t: 0 };
  }
  function hostLeave(st, pid) {
    st.gone[pid] = true;
    if (st.alive.indexOf(pid) < 0) return;
    st.alive = st.alive.filter(function (p) { return p !== pid; });
    st.out.push(pid);
    if (st.holder === pid || (st.fly && (st.fly.to === pid || st.fly.from === pid))) {
      if (st.alive.length <= 1) { st.ph = 'over'; return; }
      st.fly = null; st.holder = st.alive[Math.floor(Math.random() * st.alive.length)]; st.from = null;
    }
    if (st.alive.length <= 1 && st.ph !== 'boom') st.ph = 'over';
  }
  function snapshot(st, pid) {
    var heat = st.ph === 'play' ? Math.min(3, Math.floor(st.ft / st.fuse * 4)) : 0, hold = {};
    st.ids.forEach(function (p) { hold[p] = Math.round(st.hold[p] * 10) / 10; });
    return {
      ph: st.ph, rd: st.rd, ids: st.ids.filter(function (p) { return !st.gone[p]; }), al: st.alive, h: st.holder, fr: st.from,
      fl: st.fly ? [st.fly.from, st.fly.to] : null, heat: heat, boom: st.boom, out: st.out, hold: hold, lv: st.lives, cd: st.cd > 0 ? 1 : 0,
      rem: st.ph === 'ready' ? Math.ceil(READY_S - st.pt) : 0
    };
  }
  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.ph !== 'play' || s.h !== pid || s.fl || s.cd) return null;
    if (Math.random() > LV(lv, 0.035, 0.07, 0.3) + s.heat * LV(lv, 0.015, 0.03, 0.08)) return null;
    var opts = s.al.filter(function (p) { return p !== pid && (p !== s.fr || s.al.length <= 2); });
    if (!opts.length) return null;
    return { t: 'pass', to: opts[Math.floor(Math.random() * opts.length)] };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var POTATO = '<svg viewBox="0 0 120 120" class="pt-potato"><path class="pt-fuse" d="M70 26 C78 10 92 12 96 4" fill="none" stroke="#1E1A3A" stroke-width="5" stroke-linecap="round"/>' +
    '<g class="pt-spark"><path d="M96 4 l4 -8 l2 9 l8 -3 l-6 7 l8 4 l-9 1 l1 9 l-6 -7 l-6 6 l2 -9 z" fill="#FFD23F" stroke="#FF4F1A" stroke-width="2"/></g>' +
    '<path d="M24 52 C18 30 44 18 66 24 C92 30 106 50 100 74 C94 100 66 112 42 104 C20 96 28 76 24 52 Z" fill="#D99A4E" stroke="#1E1A3A" stroke-width="5"/>' +
    '<path d="M40 40 C50 32 62 32 72 36" fill="none" stroke="#F2C285" stroke-width="5" stroke-linecap="round"/>' +
    '<circle cx="38" cy="76" r="3" fill="#A86B2C"/><circle cx="84" cy="86" r="3.5" fill="#A86B2C"/><circle cx="88" cy="50" r="2.5" fill="#A86B2C"/>' +
    '<g class="pt-face"><circle cx="52" cy="64" r="6" fill="#1E1A3A"/><circle cx="74" cy="62" r="6" fill="#1E1A3A"/><circle cx="54" cy="62" r="2" fill="#fff"/><circle cx="76" cy="60" r="2" fill="#fff"/>' +
    '<path d="M44 54 L58 58 M82 52 L68 56" stroke="#1E1A3A" stroke-width="4" stroke-linecap="round"/><path d="M54 82 Q64 74 74 82" fill="none" stroke="#1E1A3A" stroke-width="4" stroke-linecap="round"/></g></svg>';
  var v = null;
  function mount(el, ctx) {
    var PK = K(); PK.css();
    el.innerHTML = '<div class="pk pt"><div class="pk-hud"><span class="pk-pill pt-rd">Manche 1</span><span class="pk-pill sun pt-left"></span></div>' +
      '<div class="pt-ring"><div class="pt-ball">' + POTATO + '</div></div><div class="pt-msg"></div></div>';
    var root = el.querySelector('.pt');
    v = { el: el, root: root, ctx: ctx, ring: root.querySelector('.pt-ring'), ball: root.querySelector('.pt-ball'), msg: root.querySelector('.pt-msg'), snap: null, key: '', av: {}, tickAt: 0 };
    v.ring.addEventListener('pointerdown', onTap);
    v.tick = setInterval(ticker, 50);
  }
  function ticker() {
    if (!v || !v.snap || v.snap.ph !== 'play') return;
    var now = performance.now(), iv = [700, 450, 260, 140][v.snap.heat || 0];
    if (now - v.tickAt > iv) { v.tickAt = now; v.ctx.sfx('tick'); if (v.snap.h === v.ctx.me && v.snap.heat >= 2) v.ctx.vibrate(15); }
  }
  function onTap(e) {
    if (!v || !v.snap) return;
    var b = e.target.closest('.pt-av'); if (!b) return;
    e.preventDefault();
    var s = v.snap, to = b.dataset.pid, me = v.ctx.me;
    if (s.ph !== 'play' || s.h !== me || s.fl) return;
    if (to === me || s.al.indexOf(to) < 0) return;
    if (to === s.fr && s.al.length > 2) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); v.ctx.sfx('error'); return; }
    v.ctx.send({ t: 'pass', to: to }); v.ctx.sfx('whoosh'); v.ctx.vibrate(20);
    // anticipation locale : la patate part tout de suite
    v.pending = to; place(to, true);
  }
  function layout(s, ctx) {
    var n = s.ids.length, html = '', size = n > 6 ? 62 : n > 4 ? 72 : 84;
    v.pos = {};
    s.ids.forEach(function (pid, i) {
      // moi en bas, les autres autour
      var mi = s.ids.indexOf(ctx.me), k = (i - (mi < 0 ? 0 : mi) + n) % n;
      var a = Math.PI / 2 + k / n * Math.PI * 2, x = 50 + Math.cos(a) * 40, y = 50 + Math.sin(a) * 40;
      v.pos[pid] = { x: x, y: y };
      var p = ctx.player(pid) || { name: '?' };
      html += '<button class="pt-av" data-pid="' + pid + '" style="left:' + x + '%;top:' + y + '%;--sz:' + size + 'px">' + ctx.avatar(pid, size - 10) +
        '<span class="pt-name">' + K().esc(pid === ctx.me ? 'Toi' : p.name) + '</span><span class="pt-lv"></span><span class="pt-x">✕</span></button>';
    });
    v.ring.querySelectorAll('.pt-av').forEach(function (e) { e.remove(); });
    v.ring.insertAdjacentHTML('beforeend', html);
    v.av = {}; v.ring.querySelectorAll('.pt-av').forEach(function (e) { v.av[e.dataset.pid] = e; });
  }
  function place(pid, flying) {
    var p = v.pos && v.pos[pid]; if (!p) return;
    var center = pid === v.ctx.me && !flying && v.snap && v.snap.ph === 'play';
    v.ball.style.left = (center ? 50 : p.x) + '%'; v.ball.style.top = (center ? 50 : p.y - 6) + '%';
    v.ball.classList.toggle('big', center);
  }
  function render(s, ctx) {
    if (!v) return;
    var PK = K(), prev = v.snap; v.snap = s; v.ctx = ctx;
    var idKey = s.ids.join(',');
    if (idKey !== v.key) { v.key = idKey; layout(s, ctx); }
    var me = ctx.me, iHold = s.h === me && !s.fl && s.ph === 'play';
    v.root.querySelector('.pt-rd').textContent = 'Manche ' + s.rd;
    v.root.querySelector('.pt-left').textContent = s.al.length + ' en lice';
    s.ids.forEach(function (pid) {
      var e = v.av[pid]; if (!e) return;
      var dead = s.al.indexOf(pid) < 0;
      e.classList.toggle('dead', dead);
      e.classList.toggle('hold', s.h === pid && !s.fl);
      e.classList.toggle('target', iHold && !dead && pid !== me && !(pid === s.fr && s.al.length > 2));
      e.classList.toggle('lock', iHold && pid === s.fr && s.al.length > 2);
      e.classList.toggle('me', pid === me);
      var lv = s.lv && s.lv[pid], lvs = lv > 0 && s.ids.length <= 3 ? new Array(lv + 1).join('♥') : '';
      var le = e.querySelector('.pt-lv'); if (le.textContent !== lvs) le.textContent = lvs;
    });
    v.root.classList.toggle('iHold', iHold);
    v.root.dataset.heat = s.heat;
    if (s.fl) { place(s.fl[1], true); v.pending = null; }
    else if (v.pending && s.h === me && s.ph === 'play') { /* attend la confirmation */ }
    else { v.pending = null; if (s.h) place(s.h, false); }
    v.ball.classList.toggle('hide', s.ph === 'boom' || s.ph === 'over');
    var msg = '';
    if (s.ph === 'ready') msg = 'Prépare-toi…';
    else if (s.ph === 'play') msg = iHold ? 'À toi ! Tape un joueur pour la lancer' : s.al.indexOf(me) < 0 ? 'Éliminé·e… regarde les autres trembler' : s.h === me ? '' : 'Elle chauffe… prépare-toi à la renvoyer';
    else if (s.ph === 'boom') { var bp = ctx.player(s.boom) || { name: '?' }; var alive2 = s.al.indexOf(s.boom) >= 0; msg = s.boom === me ? (alive2 ? 'BOUM ! Tu perds une vie' : 'BOUM ! Tu es éliminé·e') : 'BOUM ! ' + bp.name + (alive2 ? ' perd une vie' : ' saute'); }
    v.msg.textContent = msg; v.msg.classList.toggle('mine', iHold);
    if (prev) {
      if (s.h === me && prev.h !== me && s.ph === 'play' && !s.fl) { ctx.sfx('alert'); ctx.vibrate([40, 30, 40]); }
      if (s.ph === 'boom' && prev.ph !== 'boom') {
        var e2 = v.av[s.boom], r = v.ring.getBoundingClientRect();
        var boom = document.createElement('div'); boom.className = 'pt-boom';
        var p = v.pos[s.boom] || { x: 50, y: 50 }; boom.style.left = p.x + '%'; boom.style.top = p.y + '%';
        boom.innerHTML = '<svg viewBox="0 0 100 100"><path d="M50 2 L60 30 L88 14 L72 42 L98 52 L70 60 L84 88 L56 72 L48 98 L40 70 L12 86 L28 58 L2 48 L30 40 L14 12 L42 28 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="4" stroke-linejoin="round"/><path d="M50 22 L56 40 L74 34 L64 50 L78 60 L58 60 L54 78 L46 62 L28 70 L38 54 L24 42 L44 42 Z" fill="#FF5A1F"/></svg>';
        v.ring.appendChild(boom); setTimeout(function () { boom.remove(); }, 1200);
        v.root.classList.remove('pk-shake'); void v.root.offsetWidth; v.root.classList.add('pk-shake');
        if (e2) e2.classList.add('blown');
        ctx.sfx('bad'); ctx.vibrate(s.boom === me ? [200, 60, 200] : 80);
        if (s.boom === me) PK.banner(v.root, 'BOUM !', 'bad');
        void r;
      }
      if (s.ph === 'play' && prev.ph !== 'play') { ctx.sfx('go'); PK.banner(v.root, s.rd === 1 ? 'C’est parti !' : 'Manche ' + s.rd, 'small'); }
    }
    if (s.ph === 'over' && (!prev || prev.ph !== 'over')) {
      var order = s.al.concat(s.out.slice().reverse());
      PK.endBoard(v.root, ctx, order.map(function (pid, i) { return { pid: pid, val: i === 0 ? 'Survivant' : 'Éliminé', sub: 'tenue ' + (s.hold[pid] || 0).toFixed(1) + ' s' }; }), 'Patate chaude');
      ctx.sfx(order[0] === me ? 'win' : 'fanfare');
    }
  }
  function unmount() { if (!v) return; clearInterval(v.tick); v.ring.removeEventListener('pointerdown', onTap); v.el.innerHTML = ''; v = null; }

  Core.registerGame({
    id: 'patate', n: 'Patate chaude', retired: true,
    desc: 'Tape un joueur pour lui lancer la patate avant qu’elle explose : celui qui la tient au BOUM est éliminé !',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><path d="M38 16 C42 8 50 8 52 4" fill="none" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/><path d="M52 4 l3 -3 l1 4 l4 0 l-3 3 l2 4 l-4 -1 l-2 3 l-1 -4 l-4 0 l3 -3 z" fill="#FFD23F" stroke="#FF4F1A" stroke-width="1.5"/><path d="M12 30 C9 18 22 12 34 15 C48 18 56 28 53 41 C50 55 35 61 22 57 C10 53 14 42 12 30 Z" fill="#D99A4E" stroke="#1E1A3A" stroke-width="3"/><circle cx="27" cy="36" r="3" fill="#1E1A3A"/><circle cx="39" cy="35" r="3" fill="#1E1A3A"/><path d="M28 45 Q33 41 38 45" fill="none" stroke="#1E1A3A" stroke-width="2.5" stroke-linecap="round"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
