/* Mime en Folie — affichage : petit théâtre à rideau rouge, poursuite, rampe d'ampoules qui s'éteignent, marinière, billets. Expose MimeView. */
(function (global) {
  'use strict';
  var V = null, HOLD = 700;
  function D() { return global.MimeData; }
  function now() { return performance.now(); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }).replace(/ ([?!:»])/g, '\u00a0$1'); }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function set(el, h) { if (el && el._h !== h) { el._h = h; el.innerHTML = h; return true; } return false; }
  function $(q) { return V.el.querySelector(q); }
  function name(p) { var x = V.ctx.player(p); return x ? x.name : '?'; }
  function word(i) { return cap(D().MOTS[i].m); }
  function pl(n, m) { return n + ' ' + m + (n > 1 ? 's' : ''); }
  function acteur(s) { return !V.ctx.spectating && (s.m === V.ctx.me || s.p === V.ctx.me); }

  function mount(el, ctx) {
    var i, b = ''; for (i = 0; i < 12; i++) b += '<i></i>';
    V = { el: el, ctx: ctx, key: '', end: 0, shown: -1, timers: [], loc: null, hold: 0 };
    el.innerHTML = '<div class="mm"><div class="mm-top"><span class="mm-r"></span><span class="mm-q"></span><span class="mm-me"></span><span class="mm-sec"></span></div><div class="mm-main"><div class="mm-stage"><i class="mm-beam"></i><i class="mm-floor"></i><div class="mm-cast"></div><div class="mm-emo"></div><div class="mm-toast"></div><i class="mm-cur l"></i><i class="mm-cur r"></i><div class="mm-post"></div><i class="mm-val"></i><div class="mm-ramp">' + b + '</div></div><div class="mm-low"></div></div><div class="mm-solo hidden"></div></div>';
    V.root = el.firstChild; V.sec = $('.mm-sec'); V.bulbs = [].slice.call(el.querySelectorAll('.mm-ramp i'));
    el.addEventListener('click', onClick); el.addEventListener('pointerdown', onDown); el.addEventListener('contextmenu', noMenu);
    V.up = function () { stopHold(); }; ['pointerup', 'pointercancel', 'blur'].forEach(function (e) { window.addEventListener(e, V.up); });
    V.kd = function (e) { if ((e.key === ' ' || e.key === 'Enter') && e.target.classList && e.target.classList.contains('mm-pass')) { e.preventDefault(); if (e.type === 'keydown') { if (!V.hold) startHold(); } else stopHold(); } };
    el.addEventListener('keydown', V.kd); el.addEventListener('keyup', V.kd);
    V.rs = function () { fit(); }; window.addEventListener('resize', V.rs); V.iv = setInterval(tick, 100);
  }
  function unmount() {
    if (!V) return; clearInterval(V.iv); stopHold(); V.timers.forEach(clearTimeout); window.removeEventListener('resize', V.rs);
    ['pointerup', 'pointercancel', 'blur'].forEach(function (e) { window.removeEventListener(e, V.up); });
    V.el.removeEventListener('click', onClick); V.el.removeEventListener('pointerdown', onDown); V.el.removeEventListener('contextmenu', noMenu); V.el.removeEventListener('keydown', V.kd); V.el.removeEventListener('keyup', V.kd); V = null;
  }
  function later(f, ms) { V.timers.push(setTimeout(function () { if (V) f(); }, ms)); }
  function noMenu(e) { if (e.target.closest('.mm-solo')) e.preventDefault(); }

  /* ---------- passer un mot : appui long, pour qu'un pouce posé là par hasard ne change rien ---------- */
  function onDown(e) { if (e.target.closest('.mm-pass')) startHold(); }
  function startHold() {
    var s = V.snap, b = $('.mm-pass'); if (!b || b.disabled || V.ctx.spectating || s.ph !== 'mime') return; var k = s.k, r = s.r;
    stopHold(); b.classList.add('hold'); V.ctx.vibrate(10);
    V.hold = setTimeout(function () { if (!V) return; stopHold(); if (V.snap.ph === 'mime' && V.snap.k === k) { V.ctx.send({ t: 'pass', r: r, k: k }); V.ctx.sfx('whoosh'); V.ctx.vibrate(40); } }, HOLD);
  }
  function stopHold() { if (V && V.hold) { clearTimeout(V.hold); V.hold = 0; } var b = V && $('.mm-pass'); if (b) b.classList.remove('hold'); }

  function onClick(e) {
    var b = e.target.closest('button'), s = V.snap; if (!b || !s || V.ctx.spectating) return; var d = b.dataset, X = V.ctx;
    if (d.g !== undefined) {
      if (s.ph !== 'mime' || !s.o || s.my !== undefined || V.loc !== null) return;
      V.loc = +d.g; X.send({ t: 'g', r: s.r, k: s.k, i: +d.g }); X.sfx('play'); X.vibrate(20); b.classList.add('sel'); return;
    }
    if (d.act === 'go') { X.send({ t: 'go', r: s.r }); X.sfx('tap'); X.vibrate(20); }
    if (d.act === 'ok' && !V.okd) { V.okd = true; X.send({ t: 'ok', r: s.r }); X.sfx('tap'); b.classList.add('on'); b.textContent = 'On attend…'; }
  }

  function clock() { return Math.max(0, (V.end - now()) / 1000); }
  function tick() {
    var s = V.snap; if (!s) return; var l = clock(), n = Math.ceil(l), on = s.ph === 'mime', lit = on ? Math.ceil(l / s.dur * V.bulbs.length) : s.ph === 'fin' ? 0 : V.bulbs.length;
    if (lit !== V.lit) { V.lit = lit; V.bulbs.forEach(function (b, i) { b.className = i < lit ? '' : 'off'; }); }
    if (n === V.shown) return; V.shown = n; V.sec.textContent = on ? n : ''; var q = $('.mm-solo .mm-big'); if (q) q.textContent = n;
    V.root.classList.toggle('hot', on && n <= 5 && n > 0);
    if (on && n <= 5 && n > 0) { V.ctx.sfx('tick'); V.ctx.tone(660 + (5 - n) * 90, 0.08, 'triangle'); } else if (on && n <= 10 && n > 0) V.ctx.tone(420, 0.04, 'triangle');
  }

  /* ---------- la personne en scène, en marinière ---------- */
  function figure(p, i) {
    return '<div class="mm-fig f' + i + '"><svg viewBox="0 0 120 130" aria-hidden="true"><g stroke="#1E1A3A" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path class="mm-chair" d="M30 84H90V94H30ZM34 94V126M86 94V126M90 84V40" fill="#B5762F"/><path d="M42 80L38 122H54L60 96L66 122H82L78 80Z" fill="#1E1A3A"/><g class="mm-arm a"><path d="M42 34L16 58L8 34" fill="none" stroke-width="17"/><path d="M42 34L16 58L8 34" fill="none" stroke="#fff" stroke-width="10"/><path d="M34 36L40 43M25 44L31 51M9 45L17 43" stroke-width="3.500"/><circle cx="7" cy="28" r="8" fill="#fff"/></g><g class="mm-arm b"><path d="M78 34L104 58L112 34" fill="none" stroke-width="17"/><path d="M78 34L104 58L112 34" fill="none" stroke="#fff" stroke-width="10"/><path d="M86 36L80 43M95 44L89 51M111 45L103 43" stroke-width="3.500"/><circle cx="113" cy="28" r="8" fill="#fff"/></g><path d="M40 28Q60 18 80 28L82 84H38Z" fill="#fff"/><path d="M41 42H79M40 54H80M40 66H81M39 77H81" stroke-width="5"/><path d="M52 26L60 36L68 26" fill="#D7263D"/></g></svg>' + V.ctx.avatar(p, 74) + '<svg class="mm-beret" viewBox="0 0 70 30" aria-hidden="true"><path d="M6 22C2 4 60 -4 65 19C50 27 22 28 6 22Z" fill="#1E1A3A" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M36 4L39 -1" stroke="#1E1A3A" stroke-width="5" stroke-linecap="round"/><path d="M16 13Q26 7 38 8" fill="none" stroke="#6A628F" stroke-width="3" stroke-linecap="round"/></svg></div>';
  }

  /* ---------- affiche sur le rideau ---------- */
  function poster(s) {
    var C = s.q ? D().CONS[s.q] : null;
    if (s.ph === 'pret') {
      var moi = s.m === V.ctx.me && !V.ctx.spectating, avec = s.p === V.ctx.me && !V.ctx.spectating;
      return '<div class="mm-aff"><small>' + (moi ? 'Debout, c’est à toi !' : avec ? 'Debout, tu joues avec' : 'En scène') + '</small><h2>' + esc(name(s.m)) + (s.p && !avec ? ' et ' + esc(name(s.p)) : '') + '</h2>' + (C ? '<div class="mm-cons"><i>' + C.e + '</i><span><b>' + C.n + '</b>' + esc(moi || avec ? C.r : C.g) + '</span></div>' : '<p>' + (moi ? 'Mime libre : tout le corps, zéro parole.' : 'Mime libre. Ouvre bien les yeux !') + '</p>') + '</div>';
    }
    if (s.ph === 'bilan') {
      var L = s.list.slice(-9);
      return '<div class="mm-aff bil' + (L.length > 6 ? ' many' : '') + '"><small>' + (s.nb ? pl(s.nb, 'mot') + ' trouvé' + (s.nb > 1 ? 's' : '') : 'Aucun mot trouvé') + '</small><h2>' + esc(s.txt) + '</h2><ul>' + L.map(function (x) { return '<li class="' + (x[1] ? 'ok' : 'ko') + '"><i>' + (x[1] ? '✓' : x[2] === 'passe' ? '↷' : '✗') + '</i>' + esc(word(x[0])) + (x[1] > 1 ? ' <u>×' + x[1] + '</u>' : '') + '</li>'; }).join('') + '</ul></div>';
    }
    if (s.ph === 'fin') return s.co ? '<div class="mm-aff"><small>Rappel !</small><h2>' + ['Le public dort encore…', 'Un duo qui promet !', 'Quel duo !', 'Vous lisez dans les pensées !'][s.stars] + '</h2><p class="mm-stars">' + [1, 2, 3].map(function (i) { return '<i class="' + (s.stars >= i ? 'on' : '') + '">★</i>'; }).join('') + '</p><p>' + pl(s.tot, 'mot') + ' trouvé' + (s.tot > 1 ? 's' : '') + ' ensemble, ' + s.best + ' dans le meilleur tour.</p></div>' : '<div class="mm-aff fin"><small>Rappel !</small><h2>Bravo les artistes</h2><div class="mm-hon">' + s.hon.map(function (h) { return '<div>' + V.ctx.avatar(h[1], 36) + '<span><b>' + h[0] + '</b>' + esc(name(h[1])) + ', ' + h[2] + '</span></div>'; }).join('') + '</div></div>';
    return '';
  }

  /* ---------- sous la scène ---------- */
  function low(s) {
    var spec = V.ctx.spectating, me = V.ctx.me, my = spec ? undefined : s.my !== undefined ? s.my : V.loc === null ? undefined : V.loc;
    if (s.ph === 'pret') return s.m === me && !spec ? '<p class="mm-tip">Tiens ton téléphone à bout de bras, écran vers toi. Le mot s’affichera en grand.</p><button class="mm-btn" data-act="go">C’est parti !</button>' : s.p === me && !spec ? '<p class="mm-tip">Rejoins ' + esc(name(s.m)) + ' : vous verrez tous les deux le mot.</p>' : '<p class="mm-tip">Le rideau va s’ouvrir. Un seul essai par mot !</p>' + score(s);
    if (s.ph === 'mime') {
      if (!s.pr) return '<p class="mm-tip">' + esc(name(s.m)) + (s.p ? ' et ' + esc(name(s.p)) + ' miment' : ' mime') + ' un mot secret…</p>' + score(s);
      var h = '<div class="mm-pr' + (s.o ? '' : ' wait') + (my !== undefined ? ' done' : '') + '">' + s.pr.map(function (i) { var t = word(i); return '<button data-g="' + i + '" class="' + (t.length > 24 ? 'xl' : t.length > 13 ? 'l' : '') + (my === i ? ' sel' + (s.good === 1 ? ' good' : s.good === 0 ? ' bad' : '') : '') + '">' + esc(t) + '</button>'; }).join('') + '</div>';
      return h + '<p class="mm-st ' + (spec ? '' : s.good === 1 ? 'ok' : s.good === 0 ? 'ko' : '') + '">' + (spec ? 'Le public cherche…' : s.good === 1 ? (s.co ? 'Trouvé !' : s.f[0] === me ? 'Trouvé en premier ! +3' : s.f[1] === me ? 'Trouvé ! +2' : 'Trouvé ! +1') : s.good === 0 ? 'Raté ! Attends le mot suivant.' : !s.o ? 'Regarde bien…' : s.f.length ? 'Vite, plus que quelques secondes !' : 'Une seule réponse possible.') + '</p>';
    }
    if (s.ph === 'bilan') return (s.co ? '<p class="mm-tip">Total de l’équipe : <b>' + pl(s.tot, 'mot') + '</b></p>' : score(s, s.gain)) + (spec ? '' : '<button class="mm-btn small' + (s.ok ? ' on' : '') + '" data-act="ok">' + (s.ok || V.okd ? 'On attend…' : 'Suite') + '</button>');
    if (s.ph === 'fin') return s.co ? '' : score(s, null, true);
    return '';
  }
  function score(s, gain, rang) {
    if (s.co) return '<div class="mm-duo">' + s.act.map(function (p) { return V.ctx.avatar(p, 52); }).join('') + '<b>' + pl(s.tot, 'mot') + '</b></div>';
    var ids = s.act.slice(); if (rang) ids.sort(function (a, b) { return s.sc[b] - s.sc[a]; });
    return '<div class="mm-sc n' + ids.length + (rang ? ' rang' : '') + '">' + ids.map(function (p) { var k = ids.filter(function (q) { return s.sc[q] > s.sc[p]; }).length + 1, g = gain && gain[p]; return '<div class="' + (p === V.ctx.me ? 'me' : '') + (p === s.m && !rang ? ' star' : '') + '">' + (rang ? '<em>' + k + '</em>' : '') + V.ctx.avatar(p, 34) + '<span>' + esc(name(p)) + '</span><b>' + s.sc[p] + '</b>' + (g ? '<u>+' + g + '</u>' : '') + '</div>'; }).join('') + '</div>';
  }

  /* ---------- l'écran tenu à bout de bras ---------- */
  function solo(s) {
    var C = s.q ? D().CONS[s.q] : null, w = word(s.w), ok = s.f.length;
    return '<div class="mm-stop"><span class="mm-big"></span><span class="mm-cq">' + (C ? C.e + ' ' + C.n : 'Mime libre') + '</span><span class="mm-nb">' + s.nb + ' ✓</span></div><div class="mm-word"><b>' + esc(w) + '</b></div><p class="mm-rule">' + (ok ? 'Trouvé ! Continue pour les autres…' : C ? esc(C.r) : 'Pas un mot, pas un son !') + '</p>' +
      (s.np === undefined ? '<p class="mm-with">En duo avec ' + esc(name(s.m)) + '</p>' : '<button class="mm-pass"' + (s.np && !ok ? '' : ' disabled') + '><i></i><span>' + (s.np ? 'Appui long pour passer (' + s.np + ')' : 'Plus de mot à passer') + '</span></button>');
  }
  // le mot le plus gros possible, sans jamais couper une syllabe
  function fit() {
    if (!V) return; var box = $('.mm-word'), b = box && box.firstChild; if (!b) return; var z = Math.min(150, box.clientHeight * 0.8);
    b.style.fontSize = z + 'px'; while (z > 24 && (b.scrollWidth > box.clientWidth || b.offsetHeight > box.clientHeight)) { z *= 0.93; b.style.fontSize = z.toFixed(1) + 'px'; }
  }

  function render(s, ctx) {
    if (!V) return; var prev = V.snap, key = s.ph + ':' + s.r, fresh = key !== V.key, wk = key + ':' + (s.k || ''), neuf = wk !== V.wk, act = acteur(s) && s.ph === 'mime';
    V.snap = s; V.key = key; V.wk = wk;
    if (fresh || Math.abs(clock() - s.left) > 1.3) V.end = now() + (fresh && s.left >= s.dur - 0.01 ? s.dur : Math.max(0, s.left - (fresh ? 0 : 0.4))) * 1000;
    if (neuf) { V.loc = null; stopHold(); }
    if (fresh) { V.shown = -1; V.okd = false; V.root.className = 'mm p-' + s.ph + (s.q ? ' q-' + s.q : '') + (s.co ? ' co' : '') + (act ? ' acteur' : ''); }
    V.root.classList.toggle('spec', !!ctx.spectating);
    set($('.mm-r'), (s.ph === 'fin' ? 'Final' : 'Tour ' + s.r + '/' + s.R)); set($('.mm-q'), s.q && s.ph === 'mime' ? D().CONS[s.q].e + ' ' + D().CONS[s.q].n : ''); set($('.mm-me'), s.co ? pl(s.tot, 'mot') : ctx.spectating ? '' : pl(s.sc[ctx.me] || 0, 'pt'));
    set($('.mm-cast'), s.ph === 'fin' ? s.act.slice(0, 4).map(figure).join('') : figure(s.m, 0) + (s.p ? figure(s.p, 1) : ''));
    set($('.mm-emo'), s.ph === 'mime' && s.e ? s.e.map(function (e) { return '<i>' + e + '</i>'; }).join('') : '');
    set($('.mm-toast'), s.ph === 'mime' && s.prev && !act ? '<div class="' + (s.prev.s === 'ok' ? 'ok' : 'ko') + '"><small>C’était</small><b>' + esc(word(s.prev.w)) + '</b>' + s.prev.f.slice(0, 5).map(function (p) { return ctx.avatar(p, 26); }).join('') + '</div>' : '');
    set($('.mm-post'), poster(s)); set($('.mm-low'), low(s));
    var so = $('.mm-solo'); so.classList.toggle('hidden', !act); if (act) { if (set(so, solo(s))) { V.shown = -1; fit(); tick(); } so.classList.toggle('found', s.f.length > 0); if (neuf) { so.classList.remove('neuf'); void so.offsetWidth; so.classList.add('neuf'); } } else set(so, '');
    sounds(s, prev, fresh, neuf, act);
  }
  function roll() { for (var i = 0; i < 14; i++) (function (k) { later(function () { V.ctx.tone(120 + (k % 2) * 18, 0.05, 'triangle'); }, k * 70); })(i); }
  function sounds(s, prev, fresh, neuf, act) {
    var X = V.ctx, me = X.me;
    if (fresh) {
      if (s.ph === 'pret') { if (s.m === me && !X.spectating) { X.sfx('alert'); X.vibrate([80, 50, 80]); } else X.sfx('turn'); [0, 260, 520].forEach(function (d) { later(function () { X.tone(95, 0.12, 'square'); }, d + 500); }); }
      else if (s.ph === 'mime') { X.sfx('go'); X.vibrate(40); } else if (s.ph === 'bilan') { X.tone(196, 0.5, 'sawtooth'); X.sfx(s.nb ? 'win' : 'bad'); X.vibrate(100); } else if (s.ph === 'fin') { X.sfx('fanfare'); roll(); }
      return;
    }
    if (s.ph !== 'mime' || !prev || prev.ph !== 'mime') return;
    if (neuf) { X.sfx(act ? 'whoosh' : s.prev && s.prev.s === 'ok' ? 'ding' : 'draw'); if (act) X.vibrate(30); return; }
    if (s.f.length > prev.f.length) { X.sfx(act || s.f[s.f.length - 1] === me ? 'win' : 'ding'); if (act) X.vibrate([30, 30, 30]); }
    if (s.good === 0 && prev.good === undefined && !X.spectating) { X.sfx('error'); X.vibrate(90); }
    if (s.e && prev.e && s.e.length > prev.e.length) X.sfx('tap');
  }
  global.MimeView = { mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
