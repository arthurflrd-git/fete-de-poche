/* Dessine-moi ça ! — affichage : carnet de croquis posé sur une ardoise. Expose DessinView { mount, render, unmount }. */
(function (global) {
  'use strict';
  var V = null, INK = '#1E1A3A';
  function C() { return global.DessinCore; }
  function D() { return global.DessinData; }
  function now() { return performance.now(); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cap(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
  function set(el, h) { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } }
  function $(q) { return V.el.querySelector(q); }
  function name(pid) { var p = V.ctx.player(pid); return p ? p.name : '?'; }
  function stars(n) { return '<span class="ds-lv l' + n + '" aria-label="niveau ' + n + '">' + '★★★'.slice(0, n) + '<i>' + '★★★'.slice(n) + '</i></span>'; }

  /* ---------- dessin d'un trait sur un canvas ---------- */
  function stroke(g, s, k, upto, alpha) { // upto : nombre de points à montrer
    var p = s.p, n = Math.min(p.length, upto === undefined ? p.length : Math.ceil(upto)), i;
    if (!n) return;
    var w = C().WIDTHS[s.w] * (s.c === C().ERASER ? 1.7 : 1) * k;
    g.globalAlpha = alpha === undefined ? 1 : alpha;
    g.strokeStyle = g.fillStyle = C().COLORS[s.c]; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    if (n === 1) { g.arc(p[0][0] * k, p[0][1] * k, w / 2, 0, 7); g.fill(); g.globalAlpha = 1; return; }
    g.moveTo(p[0][0] * k, p[0][1] * k);
    for (i = 1; i < n - 1; i++) {
      // angle franc conservé, courbe adoucie sinon
      var ax = p[i][0] - p[i - 1][0], ay = p[i][1] - p[i - 1][1], bx = p[i + 1][0] - p[i][0], by = p[i + 1][1] - p[i][1];
      if (ax * bx + ay * by < 0.35 * Math.hypot(ax, ay) * Math.hypot(bx, by) || Math.hypot(ax, ay) > 90 || Math.hypot(bx, by) > 90) g.lineTo(p[i][0] * k, p[i][1] * k);
      else g.quadraticCurveTo(p[i][0] * k, p[i][1] * k, (p[i][0] + p[i + 1][0]) / 2 * k, (p[i][1] + p[i + 1][1]) / 2 * k);
    }
    g.lineTo(p[n - 1][0] * k, p[n - 1][1] * k); g.stroke(); g.globalAlpha = 1;
  }
  function paper(g, w) { g.globalAlpha = 1; g.fillStyle = '#FFFDF4'; g.fillRect(0, 0, w, w); }
  function drawAll(g, w, list, upto) {
    paper(g, w); var k = w / C().G, tip = null;
    for (var i = 0; i < list.length; i++) {
      var n = list[i].p.length; if (upto !== undefined && upto <= 0) break;
      stroke(g, list[i], k, upto); var q = list[i].p[Math.min(n, Math.ceil(upto === undefined ? n : upto)) - 1]; tip = [q[0], q[1], list[i].c];
      if (upto !== undefined) upto -= n;
    }
    return tip;
  }
  function fit(cv) { // résolution réelle du canvas selon sa taille affichée
    var r = cv.clientWidth, w = Math.round(r * Math.min(2, window.devicePixelRatio || 1)); if (w > 0 && cv.width !== w) { cv.width = cv.height = w; return true; } return false;
  }

  /* ---------- montage ---------- */
  function mount(el, ctx) {
    V = { el: el, ctx: ctx, key: '', t0: 0, end: 0, ink: {}, done: {}, items: [], out: [], seq: 0, sent: 0, sentAt: 0, col: 0, wid: 1, lastCol: 0, cur: null, rn: -1, timers: [], tick: 0, wait: false, reAt: 0, nr: 0, fr: 0 };
    el.innerHTML = '<div class="ds"><div class="ds-top"><span class="ds-r"></span><div class="ds-pencil"><i></i></div><span class="ds-sec"></span></div><div class="ds-body"></div><div class="ds-fly"></div></div>';
    V.body = $('.ds-body'); V.bar = $('.ds-pencil i'); V.sec = $('.ds-sec');
    el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit);
    V.res = function () { V.dirty = true; }; window.addEventListener('resize', V.res);
    V.net = setInterval(flush, 250);
    (function loop() { if (!V) return; V.raf = requestAnimationFrame(loop); frame(); })();
  }
  function unmount() {
    if (!V) return; cancelAnimationFrame(V.raf); clearInterval(V.net); V.timers.forEach(clearTimeout); window.removeEventListener('resize', V.res);
    V.el.removeEventListener('click', onClick); V.el.removeEventListener('submit', onSubmit); V = null;
  }
  function later(f, ms) { V.timers.push(setTimeout(function () { if (V) f(); }, ms)); }

  /* ---------- encre reçue par morceaux ---------- */
  function gotInk(id, k) {
    if (V.done[id] || !k) return; var q = V.ink[id]; if (!q || q.n !== k.n) q = V.ink[id] = { n: k.n, a: [], c: 0 };
    if (q.a[k.k] === undefined) { q.a[k.k] = k.d; q.c++; }
    if (q.c === q.n) { V.done[id] = C().unpack(q.a.join('')); V.dirty = true; }
  }

  /* ---------- dessin au doigt ---------- */
  function vis() { return C().visible(V.items); }
  function inkLen() { return vis().reduce(function (s, o) { return s + o.s.length + 3; }, 0); }
  function op(o) { V.seq++; V.out.push([V.seq].concat(o)); }
  function flush() {
    if (!V || !V.snap || (V.snap.ph !== 'dessin' && V.snap.ph !== 'fin') || !V.out.length || V.wait) return;
    var ack = V.snap.ack; V.out = V.out.filter(function (o) { return o[0] > ack; });
    if (V.sent > ack && now() - V.sentAt > 1600) V.sent = ack; // paquet perdu : on renvoie
    var b = [], z = 0;
    for (var i = 0; i < V.out.length && b.length < 12; i++) { var o = V.out[i]; if (o[0] <= V.sent) continue; var l = (o[4] || '').length + 20; if (b.length && z + l > 2400) break; b.push(o); z += l; }
    if (!b.length) return;
    V.ctx.send({ t: 'o', r: V.snap.r, b: b }); V.sent = b[b.length - 1][0]; V.sentAt = now();
  }
  function canDraw() { var s = V.snap; return s && s.ph === 'dessin' && !s.fini && !V.wait && !V.ctx.spectating; }
  function pos(e) {
    var r = V.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * C().G, y = (e.clientY - r.top) / r.height * C().G;
    if (V.snap.defi === 'miroir') x = C().G - x;
    return [Math.max(0, Math.min(C().G - 1, x)), Math.max(0, Math.min(C().G - 1, y))];
  }
  function down(e) {
    if (!canDraw() || V.cur) return; e.preventDefault();
    if (V.snap.defi === 'traits' && vis().length >= 3) { tip('Plus de traits ! Tu peux annuler.'); V.ctx.sfx('error'); return; }
    if (inkLen() > C().MAX_INK - 260) { tip('Plus d’encre ! Annule ou gomme moins.'); V.ctx.sfx('error'); return; }
    try { V.cv.setPointerCapture(e.pointerId); } catch (x) {}
    V.cur = { id: e.pointerId, c: V.col, w: V.wid, p: [pos(e)] }; closeAsk();
  }
  function move(e) {
    if (!V || !V.cur || e.pointerId !== V.cur.id) return; e.preventDefault();
    var l = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; if (!l.length) l = [e];
    for (var i = 0; i < l.length; i++) { var q = pos(l[i]), a = V.cur.p[V.cur.p.length - 1]; if (Math.abs(q[0] - a[0]) + Math.abs(q[1] - a[1]) > 1.4) V.cur.p.push(q); }
    if (V.cur.p.length > 1500) up(e);
  }
  function up(e) { if (V && V.cur && (!e || e.pointerId === V.cur.id)) endStroke(); }
  function endStroke() {
    var c = V.cur; V.cur = null; if (!c) return;
    var room = C().MAX_INK - inkLen() - 6;
    C().split(C().simplify(c.p, 0.9)).forEach(function (s) {
      if (s.length + 3 > room) { s = s.slice(0, Math.max(4, (room - 3) & ~1)); if (room < 8) return; }
      room -= s.length + 3; V.items.push({ c: c.c, w: c.w, s: s, p: C().dec(s), at: now() }); op(['s', c.c, c.w, s]);
    });
    V.dirty = true; tools();
  }
  function tip(t) { var n = $('.ds-tip'); if (!n) return; n.textContent = t; n.classList.add('on'); clearTimeout(V.tipT); V.tipT = setTimeout(function () { n.classList.remove('on'); }, 1700); }
  function closeAsk() { var a = $('.ds-ask'); if (a) a.classList.add('hidden'); }
  function tools() {
    var s = V.snap; if (!s || s.ph !== 'dessin') return;
    V.el.querySelectorAll('[data-col]').forEach(function (b) { b.classList.toggle('sel', +b.dataset.col === V.col); });
    V.el.querySelectorAll('[data-w]').forEach(function (b) { b.classList.toggle('sel', +b.dataset.w === V.wid); });
    var u = $('[data-act="undo"]'); if (u) u.disabled = !V.items.length;
    var x = $('[data-act="clear"]'); if (x) x.disabled = !vis().length;
    var k = $('.ds-ink'); if (k) { var f = inkLen() / C().MAX_INK; k.classList.toggle('hidden', f < 0.55); k.firstChild.style.transform = 'scaleX(' + Math.max(0, 1 - f).toFixed(2) + ')'; }
    var l = $('.ds-left3'); if (l) l.textContent = 'Traits restants : ' + Math.max(0, 3 - vis().length);
  }

  /* ---------- clics ---------- */
  function onClick(e) {
    var b = e.target.closest('button,[data-v]'); if (!b || !V.snap || V.ctx.spectating) return;
    var s = V.snap, d = b.dataset, X = V.ctx;
    if (d.pick !== undefined) { if (s.k < 0 && !V.picked) { V.picked = true; X.send({ t: 'pick', r: s.r, k: +d.pick }); X.sfx('play'); X.vibrate(20); b.classList.add('sel'); b.parentNode.classList.add('chosen'); } return; }
    if (d.col !== undefined) { V.col = +d.col; if (V.col !== C().ERASER) V.lastCol = V.col; X.sfx('tap'); tools(); return; }
    if (d.w !== undefined) { V.wid = +d.w; X.sfx('tap'); tools(); return; }
    if (d.act === 'undo') { if (V.items.length) { V.items.pop(); op(['u']); V.dirty = true; X.sfx('draw'); tools(); } return; }
    if (d.act === 'clear') { $('.ds-ask').classList.toggle('hidden'); X.sfx('tap'); return; }
    if (d.act === 'yes') { if (vis().length) { V.items.push('x'); op(['x']); V.dirty = true; X.sfx('whoosh'); tip('Effacé ! « Annuler » le ramène.'); tools(); } closeAsk(); return; }
    if (d.act === 'no') { closeAsk(); return; }
    if (d.act === 'fini') { endStroke(); flush(); X.send({ t: 'fini', r: s.r, on: !s.fini }); X.sfx(s.fini ? 'tap' : 'ding'); return; }
    if (d.g !== undefined) {
      if (s.out || s.tr.indexOf(+d.g) >= 0 || V.wrongAt && now() - V.wrongAt < 850) return;
      X.send({ t: 'g', r: s.r, id: s.id, i: +d.g }); b.classList.add('try'); X.sfx('tap'); return;
    }
    if (d.rx !== undefined) { X.send({ t: 'rx', e: +d.rx }); X.sfx('tap'); return; }
    if (d.v !== undefined && s.ph === 'galerie') { if (b.classList.contains('mine')) { X.sfx('error'); return; } X.send({ t: 'v', q: s.q, i: +d.v }); X.sfx('play'); X.vibrate(15); }
  }
  function onSubmit(e) {
    e.preventDefault(); var i = $('.ds-say input'), s = V.snap; if (!i || !i.value.trim() || s.ph !== 'devine') return;
    V.ctx.send({ t: 'say', r: s.r, id: s.id, x: i.value.trim().slice(0, 40) }); V.said = i.value; i.value = ''; V.ctx.sfx('tap');
  }

  /* ---------- à chaque image ---------- */
  function clock() { return Math.max(0, (V.end - now()) / 1000); }
  function frame() {
    var s = V.snap; if (!s) return;
    var l = clock(), f = s.dur ? Math.min(1, l / s.dur) : 0;
    V.bar.style.transform = 'translateX(' + ((f - 1) * 100).toFixed(1) + '%)';
    var n = Math.ceil(l); if (V.shownN !== n) { V.shownN = n; V.sec.textContent = n; var hot = (s.ph === 'dessin' && n <= 10) || (n <= 3 && (s.ph === 'choix' || s.ph === 'galerie')); V.el.firstChild.classList.toggle('hot', hot && n > 0); if (hot && n > 0) V.ctx.sfx('tick'); }
    if (V.cv) {
      var big = fit(V.cv), g = V.cv.getContext('2d'), w = V.cv.width, k = w / C().G; if (!w) return;
      if (s.ph === 'dessin' || s.ph === 'fin') {
        if (V.cur && l <= 0) endStroke();
        var ghost = s.defi === 'encre';
        if (big || V.dirty || V.cur || V.had || ghost) {
          paper(g, w); vis().forEach(function (o) { var a = ghost ? 1 - (now() - o.at - 500) / 900 : 1; if (a > 0) stroke(g, o, k, undefined, Math.min(1, a)); });
          if (V.cur) stroke(g, V.cur, k); V.had = !!V.cur; V.dirty = false;
        }
      } else if (s.id) {
        var list = V.done[s.id]; if (!list) { if (big) paper(g, w); return; }
        if (V.total === undefined) V.total = list.reduce(function (a, o) { return a + o.p.length; }, 0);
        var el = s.ph === 'devine' ? s.dur0 - l : 99, u = Math.min(1, el / s.T), pen = $('.ds-pen');
        if (u < 1 || !V.full || big || V.dirty) {
          var tp = drawAll(g, w, list, u >= 1 ? undefined : Math.max(0.01, u * V.total)); V.full = u >= 1; V.dirty = false;
          if (pen) { pen.classList.toggle('hidden', u >= 1 || !tp); if (tp && u < 1) { pen.style.left = tp[0] / 4 + '%'; pen.style.top = tp[1] / 4 + '%'; pen.style.color = C().COLORS[tp[2] === C().ERASER ? 13 : tp[2]]; if (V.ctx.tone && (V.nr = (V.nr + 1) % 14) === 0) V.ctx.tone(180 + tp[0], 0.02, 'triangle'); } }
        }
      }
    }
    if (V.thumbs) V.el.querySelectorAll('canvas[data-id]').forEach(function (c) {
      var li = V.done[c.dataset.id]; if (!li) return; if (fit(c) || !c._ok || V.dirty) { if (c.width) { drawAll(c.getContext('2d'), c.width, li); c._ok = 1; } }
    });
    if (V.thumbs) V.dirty = false;
  }

  /* ---------- écrans ---------- */
  function sheet(cls, inner) { return '<div class="ds-sheet ' + cls + '"><div class="ds-spiral"></div><canvas class="ds-cv"></canvas>' + (inner || '') + '</div>'; }
  function reactRow() { return '<div class="ds-rx">' + C().EMOS.map(function (e, i) { return '<button data-rx="' + i + '" aria-label="Réaction">' + e + '</button>'; }).join('') + '</div>'; }
  function okRow(s) { return '<div class="ds-oks">' + V.ctx.players.filter(function (p) { return s.sc[p.pid] !== undefined; }).map(function (p) { return '<span class="' + (s.ok.indexOf(p.pid) >= 0 ? 'on' : '') + '">' + V.ctx.avatar(p.pid, 34) + '</span>'; }).join('') + '</div>'; }
  var ICO = {
    undo: '<svg viewBox="0 0 32 32"><path d="M12 6 L5 13 L12 20 M6 13 H19 a7 7 0 0 1 0 14 H12" fill="none" stroke="#1E1A3A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    clear: '<svg viewBox="0 0 32 32"><path d="M8 10 L10 28 H22 L24 10 Z" fill="#fff" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M5 9 H27 M12 9 V5 H20 V9 M14 14 V23 M18 14 V23" fill="none" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/></svg>',
    gum: '<svg viewBox="0 0 32 32"><path d="M4 21 L16 6 L28 14 L18 27 H9 Z" fill="#FF9EC2" stroke="#1E1A3A" stroke-width="2.6" stroke-linejoin="round"/><path d="M10 13.500 L22 22" stroke="#1E1A3A" stroke-width="2.6"/><path d="M4 21 L10 13.500 L22 22 L18 27 H9 Z" fill="#fff" stroke="#1E1A3A" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    pen: '<svg viewBox="0 0 40 40"><path d="M2 38 L8 24 L30 2 L38 10 L16 32 Z" fill="currentColor" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M2 38 L8 24 L16 32 Z" fill="#FFE2B8" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/></svg>'
  };
  function defiCard(id, mono) {
    var d = C().DEFIS[id]; if (!d) return '';
    return '<div class="ds-defi"><span>' + d.e + '</span><div><b>' + esc(d.n) + '</b><small>' + esc(d.d) + '</small></div>' + (mono !== undefined ? '<i style="background:' + C().COLORS[mono] + '"></i>' : '') + '</div>';
  }
  function screenChoix(s) {
    if (V.ctx.spectating) return '<div class="ds-mid"><h2 class="ds-chalk">Chacun choisit son mot…</h2><div class="ds-okbox"></div></div>';
    return '<div class="ds-mid"><h2 class="ds-chalk">Que vas-tu dessiner ?</h2>' + (s.defi ? defiCard(s.defi, s.mono) : '') + '<div class="ds-words">' + s.ch.map(function (w, i) {
      return '<button data-pick="' + i + '" style="--i:' + i + '">' + stars(w[1]) + '<b>' + esc(cap(w[0])) + '</b><small>' + D().CATS[w[2]].e + ' ' + D().CATS[w[2]].n + (w[1] > 1 ? ' · bonus +' + 3 * (w[1] - 1) : '') + '</small></button>';
    }).join('') + '</div><div class="ds-okbox"></div></div>';
  }
  function screenDraw(s) {
    if (V.ctx.spectating) return '<div class="ds-mid"><h2 class="ds-chalk">Tout le monde dessine !</h2>' + (s.defi ? defiCard(s.defi, s.mono) : '') + '<p class="ds-note">Pas de triche : les dessins arrivent bientôt.</p><div class="ds-okbox"></div></div>';
    var cols = [], i, one = s.defi === 'mono', big = s.defi === 'gros', noGum = s.defi === 'traits' || s.defi === 'encre';
    for (i = 0; i < 14; i++) cols.push('<button class="ds-col" data-col="' + i + '" style="--c:' + C().COLORS[i] + '" aria-label="Couleur ' + (i + 1) + '"' + (one && i !== s.mono ? ' disabled' : '') + '></button>');
    return '<div class="ds-draw"><div class="ds-word"><b class="' + (s.w[0].length > 26 ? 'long' : '') + '">' + esc(cap(s.w[0])) + '</b>' + (s.defi ? '<span class="ds-dtag">' + C().DEFIS[s.defi].e + ' ' + esc(C().DEFIS[s.defi].n) + (s.defi === 'traits' ? ' <em class="ds-left3"></em>' : '') + '</span>' : stars(s.w[1])) + '</div>' +
      sheet('me', '<div class="ds-ink hidden"><i></i></div><p class="ds-tip"></p><div class="ds-ask hidden"><b>Tout effacer ?</b><span><button data-act="yes">Oui, j’efface</button><button data-act="no">Non !</button></span></div><div class="ds-over hidden"></div>') +
      '<div class="ds-cols">' + cols.join('') + '</div><div class="ds-tools"><div class="ds-wids">' + [0, 1, 2, 3].map(function (w) { return '<button data-w="' + w + '" aria-label="Épaisseur ' + (w + 1) + '"' + (big && w !== 3 ? ' disabled' : '') + '><i style="--s:' + [5, 10, 17, 27][w] + 'px"></i></button>'; }).join('') + '</div>' +
      '<div class="ds-acts"><button class="ds-gum" data-col="' + C().ERASER + '" aria-label="Gomme"' + (noGum ? ' disabled' : '') + '>' + ICO.gum + '</button><button data-act="undo" aria-label="Annuler">' + ICO.undo + '</button><button data-act="clear" aria-label="Tout effacer">' + ICO.clear + '</button></div>' +
      '<button class="ds-fini" data-act="fini">Fini !</button></div></div>';
  }
  function screenGuess(s) {
    return '<div class="ds-guess"><div class="ds-by"></div>' + sheet('show', '<span class="ds-pen hidden">' + ICO.pen + '</span><div class="ds-found"></div><div class="ds-stamp hidden"></div>') + '<div class="ds-side"></div></div>';
  }
  function guessSide(s) {
    var me = V.ctx.me, h = '';
    if (s.ph === 'montre') {
      var pts = me === s.a ? s.gain : (s.F.filter(function (f) { return f[0] === me; })[0] || [0, 0])[1];
      h = '<p class="ds-com">' + esc(s.com) + '</p>' + (s.vide ? '' : '<div class="ds-line"><span>' + V.ctx.avatar(s.a, 30) + '<b>+' + s.gain + '</b></span>' + s.F.map(function (f) { return '<span>' + V.ctx.avatar(f[0], 30) + '<b>+' + f[1] + '</b></span>'; }).join('') + '</div>') +
        (s.bad.length ? '<p class="ds-bad">On y a aussi vu : ' + s.bad.map(function (b) { return '<b>' + esc(b[0]) + '</b>' + (b[1] > 1 ? ' ×' + b[1] : ''); }).join(', ') + '</p>' : '') + (s.vide ? '' : '<p class="ds-pts ' + (pts ? '' : 'nul') + '">' + (pts ? '+' + pts + ' pour toi' : 'Rien pour toi cette fois') + '</p>');
      return h + reactRow();
    }
    if (V.ctx.spectating) return '<p class="ds-com">Que voyez-vous ?</p>' + (s.opts ? '<div class="ds-opts ro">' + s.opts.map(function (o) { return '<button disabled><b class="' + sz(o) + '">' + esc(cap(o)) + '</b></button>'; }).join('') + '</div>' : '');
    if (me === s.a) return '<p class="ds-com">C’est ton œuvre :<br><b>' + esc(cap(s.w[0])) + '</b><br><small>Garde ton sérieux…</small></p>' + reactRow();
    if (s.F.some(function (f) { return f[0] === me; })) return '<p class="ds-com ok"><b>' + esc(cap(s.w[0])) + ' !</b><br>Bien vu, +' + s.F.filter(function (f) { return f[0] === me; })[0][1] + '. Chut !</p>' + reactRow();
    if (s.out) return '<p class="ds-com">Raté ! On regarde les autres chercher.</p>' + reactRow();
    if (s.key && !s.opts) return '<form class="ds-say"><input type="text" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="C’est… quoi ?" enterkeyhint="send" aria-label="Ta réponse"><button type="submit">Dire</button></form><p class="ds-near"></p><p class="ds-note">Des propositions arrivent à la fin, pour moins de points.</p>';
    return '<p class="ds-q">' + (s.key ? 'Une seule chance !' : s.tr.length ? 'Dernier essai, réfléchis !' : 'C’est quoi, ça ? <small>2 essais</small>') + '</p><div class="ds-opts">' + s.opts.map(function (o, i) { var ko = s.tr.indexOf(i) >= 0; return '<button data-g="' + i + '" class="' + (ko ? 'ko' : '') + '"' + (ko ? ' disabled' : '') + '><b class="' + sz(o) + '">' + esc(cap(o)) + '</b></button>'; }).join('') + '</div>';
  }
  function sz(t) { return t.length > 30 ? 's3' : t.length > 17 ? 's2' : t.length > 11 ? 's1' : ''; }
  function ranking(s) { return Object.keys(s.sc).sort(function (a, b) { return s.sc[b] - s.sc[a]; }); }
  function rows(s) {
    var ids = ranking(s), me = V.ctx.me; return '<ol class="ds-rank' + (ids.length > 6 ? ' many' : '') + '">' + ids.map(function (p, i) {
      var k = ids.findIndex(function (q) { return s.sc[q] === s.sc[p]; });
      return '<li class="' + (p === me ? 'me' : '') + '" style="--i:' + i + '"><em>' + (k + 1) + '</em>' + V.ctx.avatar(p, ids.length > 6 ? 26 : 34) + '<span>' + esc(name(p)) + '</span><b>' + s.sc[p] + '</b></li>';
    }).join('') + '</ol>';
  }
  function screenBilan(s) { return '<div class="ds-mid"><h2 class="ds-chalk">Tableau de chasse</h2>' + rows(s) + (s.next ? '<p class="ds-note">Prochain défi</p>' + defiCard(s.next) : '<p class="ds-note">On retaille les crayons…</p>') + '</div>'; }
  function screenGal(s) {
    return '<div class="ds-gal n' + s.gal.length + '"><div class="ds-gt"><small>Vote ' + (s.q + 1) + ' sur 2</small><h2>' + esc(s.qt) + '</h2></div><div class="ds-frames">' + s.gal.map(function (d, i) {
      return '<div class="ds-frame' + (d[1] === V.ctx.me ? ' mine' : '') + '" data-v="' + i + '" role="button" tabindex="0" aria-label="' + esc(d[2]) + '"><canvas data-id="' + d[0] + '"></canvas><p>' + esc(cap(d[2])) + '</p>' + (d[1] === V.ctx.me ? '<em>À toi</em>' : '') + '</div>';
    }).join('') + '</div></div>';
  }
  function screenPalm(s) {
    var w = s.win.filter(function (x) { return x[2].length; });
    return '<div class="ds-palm">' + (w.length ? '<h2 class="ds-chalk">Le verdict du public</h2><div class="ds-pal">' + w.map(function (x, k) {
      return '<div class="ds-prize" style="--i:' + k + '"><small>' + esc(x[1]) + '</small><div class="ds-pf">' + x[2].map(function (q) { var d = s.gal[q[0]]; return '<div class="ds-frame"><canvas data-id="' + d[0] + '"></canvas><p>' + esc(cap(d[2])) + '</p><span class="ds-who">' + V.ctx.avatar(d[1], 30) + esc(name(d[1])) + '</span></div>'; }).join('') + '</div><b class="ds-rub">' + esc(x[0]) + '</b></div>';
    }).join('') + '</div>' : '<h2 class="ds-chalk">Fin de l’exposition !</h2>') + '</div>';
  }
  function screenEnd(s) {
    return '<div class="ds-mid end"><h2 class="ds-chalk">Vernissage terminé !</h2>' + rows(s) + '<div class="ds-hon">' + s.stat.map(function (h) { return '<div>' + V.ctx.avatar(h[1], 38) + '<span><b>' + esc(h[0]) + '</b><small>' + esc(name(h[1])) + ' · ' + esc(h[2]) + '</small></span></div>'; }).join('') + '</div></div>';
  }

  /* ---------- rendu ---------- */
  function fly(ev) {
    var n = document.createElement('span'); n.className = 'ds-emo'; n.style.left = 12 + (ev[0] * 37 % 76) + '%'; n.innerHTML = '<b>' + C().EMOS[ev[2]] + '</b>' + V.ctx.avatar(ev[1], 26);
    var fly = $('.ds-fly'); if (fly.childNodes.length > 13) fly.removeChild(fly.firstChild); fly.appendChild(n); later(function () { n.remove(); }, 1900);
  }
  function resetInk(s) { V.items = []; V.out = []; V.seq = 0; V.sent = 0; V.cur = null; V.wait = false; V.re = null; V.lastCol = 0; V.col = s.defi === 'mono' ? s.mono : 0; V.wid = s.defi === 'gros' ? 3 : 1; V.round = s.r; }
  function render(s, ctx) {
    if (!V) return;
    var prev = V.snap, key = s.ph + ':' + s.r + ':' + (s.id || '') + ':' + (s.ph === 'galerie' ? s.q : ''), fresh = key !== V.key;
    if (prev && (prev.ph === 'dessin') && s.ph !== 'dessin' && V.cur) { endStroke(); }
    V.snap = s; s.dur0 = s.dur;
    if (fresh || Math.abs(clock() - s.left) > 1.3) V.end = now() + (fresh && s.left >= s.dur - 0.01 ? s.dur : Math.max(0, s.left - (fresh ? 0 : 0.4))) * 1000;
    // la durée initiale sert à recaler le trait rejoué quand l'hôte écourte l'étape
    if (fresh) V.dur0 = s.dur; s.dur0 = V.dur0; if (s.ph === 'devine' && s.dur < V.dur0 - 0.05) s.dur0 = s.dur;
    if (s.ink) gotInk(s.ink.id || s.id, s.ink);
    if (s.rx) { if (V.rn < 0) V.rn = s.rx[s.rx.length - 1][0] - (prev ? 1 : 0); s.rx.forEach(function (e) { if (e[0] > V.rn) { V.rn = e[0]; fly(e); } }); } else if (V.rn < 0) V.rn = 0;
    set($('.ds-r'), s.ph === 'galerie' || s.ph === 'palmes' || s.ph === 'end' ? 'Galerie' : 'Manche ' + s.r + '/' + s.R);

    if (fresh) enter(s, ctx, prev);
    if (s.ph === 'choix' || (ctx.spectating && s.ok)) set($('.ds-okbox'), okRow(s));
    if ((s.ph === 'dessin' || s.ph === 'fin') && !ctx.spectating) syncDraw(s);
    if (s.ph === 'devine' || s.ph === 'montre') {
      if (s.ph === 'devine' && prev && prev.id === s.id && s.tr && prev.tr && s.tr.length > prev.tr.length) { V.wrongAt = now(); ctx.sfx('error'); ctx.vibrate(90); var sh = $('.ds-sheet'); sh.classList.remove('no'); void sh.offsetWidth; sh.classList.add('no'); }
      if (s.F && prev && prev.id === s.id && prev.F && s.F.length > prev.F.length) { var mine = s.F[s.F.length - 1][0] === ctx.me; ctx.sfx(mine ? 'win' : 'ding'); if (mine) ctx.vibrate(40); }
      var gh = guessSide(s); if ($('.ds-side')._h !== gh) { var had = $('.ds-say input'), val = had && had.value; set($('.ds-side'), gh); var i2 = $('.ds-say input'); if (i2 && val) i2.value = val; }
      if (s.near && $('.ds-near') && V.nearN !== s.id + s.near[0]) { V.nearN = s.id + s.near[0]; var nn = $('.ds-near'); nn.textContent = s.near[1] ? '« ' + s.near[2] + ' » : tu brûles !' : '« ' + s.near[2] + ' » : non !'; nn.className = 'ds-near ' + (s.near[1] ? 'hot' : 'no'); ctx.sfx(s.near[1] ? 'alert' : 'error'); }
      set($('.ds-found'), s.ph === 'devine' ? s.F.map(function (f) { return '<span>' + ctx.avatar(f[0], 28) + '</span>'; }).join('') : '');
      set($('.ds-by'), ctx.avatar(s.a, 34) + '<span>' + (s.a === ctx.me && !ctx.spectating ? 'Ton dessin' : 'Un dessin de <b>' + esc(name(s.a)) + '</b>') + '</span>' + (s.ph === 'devine' ? '<em>' + D().CATS[s.cat].e + ' ' + D().CATS[s.cat].n + '</em>' : stars(s.w[1])));
    }
    if (s.ph === 'galerie') { V.el.querySelectorAll('[data-v]').forEach(function (b) { b.classList.toggle('sel', +b.dataset.v === s.v); }); }
  }
  function enter(s, ctx, prev) {
    var same = V.key.split(':')[0] === 'devine' && s.ph === 'montre';
    V.key = s.ph + ':' + s.r + ':' + (s.id || '') + ':' + (s.ph === 'galerie' ? s.q : ''); V.picked = false; V.shownN = -1; V.dirty = true; V.thumbs = false; V.wrongAt = 0;
    var B = V.body;
    if (!same && s.ph !== 'fin') { V.cv = null; V.total = undefined; V.full = false; }
    if (s.ph === 'choix') { resetInk(s); B.innerHTML = screenChoix(s); ctx.sfx('whoosh'); }
    else if (s.ph === 'dessin' || (s.ph === 'fin' && !$('.ds-draw'))) {
      if (V.round !== s.r) resetInk(s);
      B.innerHTML = screenDraw(s); V.cv = $('.ds-cv');
      if (V.cv) { V.cv.addEventListener('pointerdown', down); V.cv.addEventListener('pointermove', move); V.cv.addEventListener('pointerup', up); V.cv.addEventListener('pointercancel', up); V.cv.addEventListener('lostpointercapture', up); }
      tools(); ctx.sfx('go'); ctx.vibrate(40);
    } else if (s.ph === 'fin') { endStroke(); flush(); ctx.sfx('alert'); var o = $('.ds-over'); if (o) { o.textContent = 'On pose les crayons !'; o.classList.remove('hidden'); } }
    else if (s.ph === 'devine') { B.innerHTML = screenGuess(s); V.cv = $('.ds-cv'); ctx.sfx('turn'); }
    else if (s.ph === 'montre') {
      if (!same) { B.innerHTML = screenGuess(s); V.cv = $('.ds-cv'); }
      var st = $('.ds-stamp'); st.innerHTML = '<b class="' + sz(s.w[0]) + '">' + esc(cap(s.w[0])) + '</b>'; st.classList.remove('hidden');
      var pn = $('.ds-pen'); if (pn) pn.classList.add('hidden');
      ctx.sfx(s.vide ? 'bad' : s.F.length ? 'fanfare' : 'bad');
    } else if (s.ph === 'bilan') { B.innerHTML = screenBilan(s); ctx.sfx('turn'); }
    else if (s.ph === 'galerie') { B.innerHTML = screenGal(s); V.thumbs = true; ctx.sfx('whoosh'); }
    else if (s.ph === 'palmes') { B.innerHTML = screenPalm(s); V.thumbs = true; ctx.sfx('fanfare'); }
    else if (s.ph === 'end') { B.innerHTML = screenEnd(s); ctx.sfx('win'); V.sec.textContent = ''; }
    B.className = 'ds-body p-' + s.ph;
  }
  function syncDraw(s) {
    // reprise après une coupure ou un rechargement : l'hôte renvoie notre dessin en morceaux
    if (s.ack > V.seq || V.wait) {
      V.wait = true; if (now() - V.reAt > 900 && !s.re) { V.reAt = now(); V.ctx.send({ t: 're', r: s.r }); }
      if (s.re && s.re.a >= V.seq) {
        if (!V.re || V.re.a !== s.re.a) V.re = { a: s.re.a, n: s.re.n, p: [], c: 0 };
        if (V.re.p[s.re.k] === undefined) { V.re.p[s.re.k] = s.re.d; V.re.c++; }
        if (V.re.c === V.re.n && s.ack === s.re.a) { V.items = C().unpack(V.re.p.join('')).map(function (o) { o.at = -9999; return o; }); V.seq = V.sent = s.re.a; V.out = []; V.wait = false; V.re = null; V.dirty = true; }
      }
    }
    tools();
    var b = $('.ds-fini'), o = $('.ds-over'); if (!b) return;
    set(b, s.fini ? 'Encore !' : 'Fini !'); b.classList.toggle('on', !!s.fini);
    if (s.ph === 'dessin') { set(o, s.fini ? '<b>Bravo l’artiste !</b><small>On attend encore ' + (Object.keys(s.sc).length - s.ok.length) + ' dessin' + (Object.keys(s.sc).length - s.ok.length > 1 ? 's' : '') + '.</small>' + okRow(s) : ''); o.classList.toggle('hidden', !s.fini); }
  }
  global.DessinView = { mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
