/* L'Intrus — affichage : tableau d'enquête en liège, polaroids, fil rouge, enveloppe secrète, une de journal. Expose IntrusView. */
(function (global) {
  'use strict';
  var V = null;
  function D() { return global.IntrusData; }
  function now() { return performance.now(); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cap(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
  function set(el, h) { if (el && el._h !== h) { el._h = h; el.innerHTML = h; return true; } return false; }
  function $(q) { return V.el.querySelector(q); }
  function name(pid) { var p = V.ctx.player(pid); return p ? p.name : '?'; }
  function cat(s) { var c = D().CATS[s.cat]; return c.e + ' ' + c.n; }
  function wsz(t) { return t.length > 16 ? 'xl' : t.length > 10 ? 'l' : ''; }
  var DIF = { facile: 'Facile', normal: 'Normal', corse: 'Corsé' };

  function mount(el, ctx) {
    V = { el: el, ctx: ctx, key: '', rkey: '', end: 0, hold: false, held: 0, shown: -1, timers: [], nCl: 0 };
    el.innerHTML = '<div class="in"><div class="in-top"><span class="in-r"></span><span class="in-cat"></span><span class="in-dif"></span><span class="in-sec"></span></div><div class="in-fuse"><i></i></div><div class="in-main"><div class="in-board"><svg class="in-str" aria-hidden="true"></svg><div class="in-pols"></div></div><div class="in-panel"></div></div><div class="in-over hidden"></div></div>';
    V.root = el.firstChild; V.fuse = $('.in-fuse i'); V.sec = $('.in-sec');
    el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit); el.addEventListener('contextmenu', stop);
    el.addEventListener('pointerdown', onHold); ['pointerup', 'pointercancel'].forEach(function (e) { window.addEventListener(e, onRelease); }); window.addEventListener('blur', onRelease);
    V.kd = function (e) { if ((e.key === ' ' || e.key === 'Enter') && e.target.classList && e.target.classList.contains('in-env')) { e.preventDefault(); peek(e.type === 'keydown'); } };
    el.addEventListener('keydown', V.kd); el.addEventListener('keyup', V.kd);
    V.rs = function () { V.strKey = ''; string(); }; window.addEventListener('resize', V.rs);
    V.iv = setInterval(tick, 100);
  }
  function unmount() {
    if (!V) return; clearInterval(V.iv); V.timers.forEach(clearTimeout); window.removeEventListener('resize', V.rs);
    ['pointerup', 'pointercancel', 'blur'].forEach(function (e) { window.removeEventListener(e, onRelease); });
    ['click', 'submit', 'contextmenu', 'pointerdown', 'keydown', 'keyup'].forEach(function (e, i) { V.el.removeEventListener(e, [onClick, onSubmit, stop, onHold, V.kd, V.kd][i]); }); V = null;
  }
  function stop(e) { if (e.target.closest('.in-env')) e.preventDefault(); }
  function later(f, ms) { V.timers.push(setTimeout(function () { if (V) f(); }, ms)); }

  /* ---------- l'enveloppe : on maintient pour lire ---------- */
  function onHold(e) { if (e.target.closest('.in-env')) { e.preventDefault(); peek(true); } }
  function onRelease() { if (V && V.hold) peek(false); }
  function peek(on) {
    if (V.ctx.spectating || V.hold === on) return; V.hold = on; if (on) { V.heldAt = now(); V.ctx.sfx('draw'); V.ctx.vibrate(15); }
    else if (V.snap.ph === 'mot' && now() - V.heldAt > 250) V.ctx.send({ t: 'vu', r: V.snap.r });
    var e = $('.in-env'); if (e) { e.classList.toggle('open', on); $('.in-secret').innerHTML = on ? secret(V.snap) : ''; }
  }
  function secret(s) {
    if (s.duo) return '<small>Ton mot</small><b class="' + wsz(s.w) + '">' + esc(cap(s.w)) + '</b><p class="' + s.mis + '">' + (s.mis === 'bluff' ? '<u>Bluff !</u> Fais-lui croire le contraire de la vérité.' : '<u>Sincère.</u> Aide l’autre à trouver la vérité.') + '</p>';
    if (s.x) return '<small>Pas de mot pour toi</small><b class="x">Tu es l’intrus !</b><p>Catégorie : <u>' + esc(D().CATS[s.cat].n) + '</u>' + (s.h ? '<br>Un indice : <u>' + esc(s.h) + '</u>' : '. Fais semblant !') + '</p>';
    return '<small>' + (s.dif === 'corse' ? 'Ton mot' : 'Le mot secret') + '</small><b class="' + wsz(s.w || '') + '">' + esc(cap(s.w)) + '</b><p>' + (s.dif === 'corse' ? 'L’intrus a un mot voisin… et il l’ignore. <u>C’est peut-être toi.</u>' : 'L’intrus ne le connaît pas. Ne le vends pas !') + '</p>';
  }
  function env(big) {
    if (V.ctx.spectating) return '<div class="in-shut">Mot confidentiel</div>';
    return '<div class="in-envbox' + (big ? ' big' : '') + '"><div class="in-secret" aria-live="off"></div><button class="in-env" aria-label="Maintenir pour voir ton mot"><svg viewBox="0 0 120 70" preserveAspectRatio="none" aria-hidden="true"><path d="M2 2H118V68H2Z" fill="#E9C98B"/><path d="M2 68L48 34M118 68L72 34" stroke="#1E1A3A" stroke-width="2" fill="none"/><path class="flap" d="M2 2L60 42L118 2Z" fill="#F4DCA6" stroke="#1E1A3A" stroke-width="2.500" stroke-linejoin="round"/></svg><i></i><span>Maintiens pour voir ton mot</span></button></div>';
  }

  /* ---------- clics ---------- */
  function onClick(e) {
    var b = e.target.closest('button'), s = V.snap; if (!b || !s || V.ctx.spectating) return; var d = b.dataset, X = V.ctx;
    if (d.p !== undefined) {
      if (d.p === X.me || s.act.indexOf(d.p) < 0) return;
      if (s.ph === 'debat' && !s.duo) { X.send({ t: 'doigt', r: s.r, to: d.p }); X.sfx('tap'); X.vibrate(12); }
      if (s.ph === 'vote') { X.send({ t: 'vote', r: s.r, to: d.p }); X.sfx('play'); X.vibrate(25); }
      return;
    }
    if (d.act === 'dit') { say(''); return; }
    if (d.act === 'go') { X.send({ t: 'go', r: s.r, on: s.go.indexOf(X.me) < 0 }); X.sfx('tap'); return; }
    if (d.sauve !== undefined) { if (V.saved) return; V.saved = true; X.send({ t: 'sauve', r: s.r, i: +d.sauve }); X.sfx('play'); b.classList.add('sel'); return; }
    if (d.sur !== undefined) { V.sure = !V.sure; b.classList.toggle('on', V.sure); b.setAttribute('aria-checked', V.sure); X.sfx('tap'); return; }
    if (d.pari !== undefined && s.v === null) { X.send({ t: 'pari', r: s.r, v: +d.pari, sur: !!V.sure }); X.sfx('play'); X.vibrate(25); }
  }
  function say(x) { var s = V.snap; if (s.ph !== 'indice' || s.sp !== V.ctx.me) return; V.ctx.send({ t: 'dit', r: s.r, k: s.k, x: x }); V.ctx.sfx('play'); }
  function onSubmit(e) { e.preventDefault(); var i = $('.in-say input'); if (i && i.value.trim()) { say(i.value); } }

  function clock() { return Math.max(0, (V.end - now()) / 1000); }
  function tick() {
    var s = V.snap; if (!s) return; var l = clock(), n = Math.ceil(l);
    V.fuse.style.transform = 'scaleX(' + (s.dur ? Math.min(1, l / s.dur) : 0).toFixed(3) + ')';
    if (n !== V.shown) {
      V.shown = n; V.sec.textContent = s.ph === 'fin' || s.ph === 'suspense' ? '' : n;
      var mine = (s.ph === 'indice' && s.sp === V.ctx.me) || (s.ph === 'vote' && !s.v) || (s.ph === 'sauve' && s.opts) || (s.ph === 'choix' && s.v === null);
      V.root.classList.toggle('hot', n <= 4 && n > 0 && s.ph !== 'verdict'); if (mine && n <= 4 && n > 0) V.ctx.sfx('tick'); else if (s.ph === 'indice' && n > 0 && V.ctx.tone) V.ctx.tone(n % 2 ? 900 : 700, 0.03, 'square');
    }
  }

  /* ---------- le tableau ---------- */
  function pols(s) {
    var ids = s.duo ? s.act : s.ord.filter(function (p) { return s.act.indexOf(p) >= 0; }), me = V.ctx.me, box = $('.in-pols');
    box.className = 'in-pols n' + ids.length + (s.duo ? ' duo' : '');
    var h = ids.map(function (p, i) {
      return (s.duo && i ? '<div class="in-vs">' + (s.ph === 'verdict' || s.ph === 'fin' ? (s.same ? '=' : '≠') : '?') + '</div>' : '') + '<button class="in-pol" data-p="' + esc(p) + '" style="--a:' + [-3, 2, -1.5, 3, 1.5, -2.5, 2.5, -1][i % 8] + 'deg"><i class="in-pin"></i><span class="in-ph">' + V.ctx.avatar(p, 60) + '</span><b>' + esc(name(p)) + (p === me ? ' <small>(toi)</small>' : '') + '</b><span class="in-cl"></span><span class="in-fg"></span><span class="in-mk"></span></button>';
    }).join('');
    set(box, h);
    ids.forEach(function (p) {
      var b = box.querySelector('[data-p="' + p + '"]'), mine = s.cl.filter(function (c) { return c[0] === p; });
      set(b.querySelector('.in-cl'), mine.map(function (c) { return '<em class="' + (c[1] ? '' : 'v') + '">' + (c[1] ? esc(c[1]) : 'dit à voix haute') + '</em>'; }).join(''));
      b.classList.toggle('speak', s.ph === 'indice' && s.sp === p); b.classList.toggle('me', p === me);
      b.classList.toggle('tap', (s.ph === 'vote' || s.ph === 'debat') && p !== me && !s.duo); b.classList.toggle('sel', s.ph === 'vote' && s.v === p && !V.ctx.spectating);
      b.classList.toggle('dim', s.ph === 'suspense' && s.acc.indexOf(p) < 0); b.classList.toggle('acc', s.ph === 'suspense' && s.acc.indexOf(p) >= 0);
      var f = s.ph === 'debat' ? Object.keys(s.pt).filter(function (q) { return s.pt[q] === p; }) : [];
      set(b.querySelector('.in-fg'), f.map(function (q) { return '<i>' + V.ctx.avatar(q, 22) + '</i>'; }).join('') + (f.length ? '<u>👈</u>' : ''));
      var k = ''; if (s.ph === 'mot' && s.seen.indexOf(p) >= 0) k = 'Lu'; else if ((s.ph === 'vote' || s.ph === 'choix') && s.nv.indexOf(p) >= 0) k = s.duo ? 'Parié' : 'A voté';
      set(b.querySelector('.in-mk'), k);
    });
    string();
  }
  // le fil rouge relie les suspects dans l'ordre de parole
  function string() {
    var s = V.snap; if (!s) return; var sv = $('.in-str'), box = $('.in-board'), r = box.getBoundingClientRect(), pts = [], last = null;
    s.cl.forEach(function (c) { if (c[0] === last) return; last = c[0]; var p = V.el.querySelector('[data-p="' + c[0] + '"] .in-pin'); if (p) { var q = p.getBoundingClientRect(); pts.push([q.left - r.left + q.width / 2, q.top - r.top + q.height / 2]); } });
    if (s.ph === 'indice') { var z = V.el.querySelector('[data-p="' + s.sp + '"] .in-pin'); if (z && s.sp !== last) { var q2 = z.getBoundingClientRect(); pts.push([q2.left - r.left + q2.width / 2, q2.top - r.top + q2.height / 2]); } }
    var d = pts.map(function (p, i) { if (!i) return 'M' + p[0].toFixed(0) + ' ' + p[1].toFixed(0); var a = pts[i - 1]; return 'Q' + ((a[0] + p[0]) / 2).toFixed(0) + ' ' + ((a[1] + p[1]) / 2 + 14).toFixed(0) + ' ' + p[0].toFixed(0) + ' ' + p[1].toFixed(0); }).join('');
    if (d === V.strKey) return; V.strKey = d; sv.innerHTML = '<path d="' + d + '" fill="none" stroke="#7A0F1B" stroke-width="5" opacity=".35" transform="translate(2 4)"/><path d="' + d + '" fill="none" stroke="#E0263B" stroke-width="3.500" stroke-linecap="round"/>';
  }

  /* ---------- le panneau du bas ---------- */
  function panel(s) {
    var me = V.ctx.me, spec = V.ctx.spectating, h = '', e = env(false);
    if (s.ph === 'mot') h = '<p class="in-t">' + (s.duo ? 'Avez-vous le même mot ?' : s.r > 1 && s.dif === 'corse' ? 'Personne ne sait qui est l’intrus !' : 'Un intrus se cache parmi vous') + '</p>' + env(true) + '<p class="in-n">' + (spec ? 'Chacun découvre son mot.' : 'Cache bien ton écran, puis relâche.') + '</p>';
    else if (s.ph === 'indice') {
      if (s.sp === me && !spec) h = '<p class="in-t hot">À toi : dis un indice à voix haute !</p><button class="in-btn go" data-act="dit">C’est dit !</button><form class="in-say"><input type="text" maxlength="24" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="ou écris-le ici" aria-label="Ton indice écrit"><button type="submit">Afficher</button></form><p class="in-no"></p>' + e;
      else h = '<p class="in-t">' + esc(name(s.sp)) + ' donne un indice…</p><p class="in-n">' + (s.duo ? 'Même mot que toi ? Bluff ?' : next(s)) + '</p>' + e;
    } else if (s.ph === 'debat') { var on = s.go.indexOf(me) >= 0; h = '<p class="in-t">Débattez ! Qui fait semblant ?</p><p class="in-n">' + (spec ? 'Les soupçons volent…' : 'Touche un suspect pour le montrer du doigt.') + '</p>' + (spec ? '' : '<button class="in-btn ' + (on ? 'on' : '') + '" data-act="go">' + (on ? 'Prêt à voter ✓' : 'Passer au vote') + ' <small>' + s.go.length + '/' + (Math.floor(s.act.length / 2) + 1) + '</small></button>') + e; }
    else if (s.ph === 'vote') h = '<p class="in-t hot">' + (s.v && !spec ? 'Tu accuses ' + esc(name(s.v)) + '.' : spec ? 'Vote secret en cours' : 'Vote secret : touche l’intrus !') + '</p><p class="in-n">' + (s.v && !spec ? 'Tu peux encore changer d’avis.' : 'Personne ne saura qui tu accuses.') + '</p>' + e;
    else if (s.ph === 'suspense') h = '<p class="in-t">' + (s.acc.length === 1 ? 'La brigade accuse…' : s.acc.length ? 'La brigade hésite…' : 'Personne n’a voté !') + '</p><p class="in-drum"><i></i><i></i><i></i></p>';
    else if (s.ph === 'sauve') {
      if (s.opts && !spec) h = '<p class="in-t hot">Démasqué ! Trouve le mot pour te sauver.</p><div class="in-opts">' + s.opts.map(function (o, i) { return '<button data-sauve="' + i + '" class="' + wsz(o) + '">' + esc(cap(o)) + '</button>'; }).join('') + '</div>';
      else h = '<p class="in-t">C’était bien ' + esc(name(s.xp)) + ' !</p><p class="in-n">Dernière chance : trouver votre mot secret. Plus un bruit…</p><p class="in-drum"><i></i><i></i><i></i></p>';
    } else if (s.ph === 'choix') {
      if (s.v !== null || spec) h = '<p class="in-t">' + (spec ? 'Pareil ou différent ?' : 'Tu paries « ' + (s.v ? 'pareil' : 'différent') + ' »' + (s.sur ? ', sûr de toi' : '') + '.') + '</p><p class="in-n">On attend le pari de l’autre.</p>';
      else h = '<p class="in-t hot">Même mot que l’autre ?</p><div class="in-duo"><button data-pari="1"><i>=</i>Pareil</button><button data-pari="0"><i>≠</i>Différent</button></div><button class="in-sure' + (V.sure ? ' on' : '') + '" data-sur="1" role="switch" aria-checked="' + !!V.sure + '"><i></i><span>Sûr de moi<small>+3 si c’est juste, −1 sinon</small></span></button>' + e;
    }
    return h;
  }
  function next(s) { var i = s.k + 1, all = s.nk > s.ord.length ? s.ord.concat(s.ord) : s.ord, p = all[i]; return p === undefined ? 'C’est le dernier indice.' : p === V.ctx.me ? 'Prépare-toi, c’est bientôt ton tour.' : 'Écoute bien… ensuite, ' + esc(name(p)) + '.'; }

  /* ---------- verdict : la une du journal ---------- */
  function gains(s) { return '<div class="in-gain">' + s.act.map(function (p) { var g = s.gain[p] || 0; return '<span class="' + (g > 0 ? 'on' : '') + '">' + V.ctx.avatar(p, 32) + '<b>' + (g > 0 ? '+' : g < 0 ? '−' : '') + Math.abs(g) + '</b></span>'; }).join('') + '</div>'; }
  function paper(s) {
    if (s.duo) {
      return '<div class="in-paper duo"><p class="in-gz">La Gazette du soupçon</p><h2>' + (s.same ? 'C’était le même mot !' : 'Deux mots différents !') + '</h2><div class="in-two">' + s.act.map(function (p) {
        var v = s.vv[p], good = v !== undefined && (v === 1) === s.same;
        return '<div>' + V.ctx.avatar(p, 48) + '<b>' + esc(name(p)) + '</b><strong class="' + wsz(s.ww[p]) + '">' + esc(cap(s.ww[p])) + '</strong><small class="' + s.mm[p] + '">' + (s.mm[p] === 'bluff' ? 'devait bluffer' : 'était sincère') + '</small><span class="' + (good ? 'ok' : 'ko') + '">' + (v === undefined ? 'n’a pas parié' : 'a dit « ' + (v ? 'pareil' : 'différent') + ' »' + (s.ss[p] ? ' (sûr)' : '')) + '</span></div>';
      }).join('') + '</div>' + gains(s) + '</div>';
    }
    var st = { pris: 'Démasqué', fuite: 'En fuite', sauve: 'Relaxé', parti: 'Disparu' }[s.out], nv = Object.keys(s.n);
    return '<div class="in-paper ' + s.out + '"><p class="in-gz">La Gazette du soupçon</p><h2>' + esc(s.txt) + '</h2><div class="in-col"><div class="in-mug">' + V.ctx.avatar(s.xp, 92) + '<b>' + esc(name(s.xp)) + '</b><span class="in-stp">' + st + '</span></div><div class="in-art"><p>Le mot secret</p><strong class="' + wsz(s.w) + '">' + esc(cap(s.w)) + '</strong>' + (s.w2 ? '<p>L’intrus avait <b>' + esc(s.w2) + '</b>.</p>' : '') + (s.pick && s.out === 'pris' ? '<p>Tentative : <b>' + esc(s.pick) + '</b>. Raté.</p>' : '') +
      (nv.length ? '<p class="in-vt">' + nv.sort(function (a, b) { return s.n[b] - s.n[a]; }).slice(0, 4).map(function (p) { return '<span>' + V.ctx.avatar(p, 26) + s.n[p] + ' voix</span>'; }).join('') + '</p>' : '<p>Aucun vote. Drôle de brigade.</p>') + '</div></div>' + gains(s) + '</div>';
  }
  function report(s) {
    var ids = Object.keys(s.sc).sort(function (a, b) { return s.sc[b] - s.sc[a]; }), me = V.ctx.me;
    return '<div class="in-rep' + (ids.length > 5 ? ' many' : '') + '"><p class="in-gz">Rapport final</p><h2>Affaire classée</h2><ol>' + ids.map(function (p) { var k = ids.findIndex(function (q) { return s.sc[q] === s.sc[p]; }); return '<li class="' + (p === me ? 'me' : '') + '"><em>' + (k + 1) + '</em>' + V.ctx.avatar(p, ids.length > 5 ? 26 : 36) + '<span>' + esc(name(p)) + '</span><i></i><b>' + s.sc[p] + '</b></li>'; }).join('') + '</ol><div class="in-hon">' + s.hon.map(function (h) { return '<div>' + V.ctx.avatar(h[1], 34) + '<span><b>' + esc(h[0]) + '</b><small>' + esc(name(h[1])) + ', ' + esc(h[2]) + '</small></span></div>'; }).join('') + '</div></div>';
  }

  function render(s, ctx) {
    if (!V) return; var prev = V.snap, key = s.ph + ':' + s.r + ':' + (s.k === undefined ? '' : s.k), fresh = key !== V.key;
    V.snap = s; V.key = key;
    if (fresh || Math.abs(clock() - s.left) > 1.3) V.end = now() + (fresh && s.left >= s.dur - 0.01 ? s.dur : Math.max(0, s.left - (fresh ? 0 : 0.4))) * 1000;
    set($('.in-r'), '<span>' + (s.duo ? 'Manche ' : 'Enquête ') + '</span>' + s.r + '/' + s.R); set($('.in-cat'), cat(s)); set($('.in-dif'), s.duo ? '' : '<em class="' + s.dif + '">' + DIF[s.dif] + '</em>');
    if (fresh) { V.shown = -1; V.root.className = 'in p-' + s.ph + (s.duo ? ' duo' : ''); if (s.ph === 'mot' || s.ph === 'choix') V.sure = false; V.saved = false; sounds(s, prev); }
    V.root.classList.toggle('spec', !!ctx.spectating);
    pols(s); if (fresh) { later(string, 230); later(string, 450); }
    var ph = panel(s), P = $('.in-panel'), inp = $('.in-say input'), val = inp && document.activeElement === inp ? inp.value : null;
    // l'enveloppe ouverte ne doit pas se refermer toute seule pendant la lecture, sauf changement d'étape
    if (P._h !== ph && !(V.hold && !fresh)) { set(P, ph); if (V.hold) { V.hold = false; } var i2 = $('.in-say input'); if (i2 && val !== null) { i2.value = val; i2.focus(); } }
    if (s.no && s.no !== V.noN) { V.noN = s.no; var no = $('.in-no'); if (no) { no.textContent = 'Interdit de donner le mot secret !'; ctx.sfx('error'); ctx.vibrate(100); } } if (!s.no) V.noN = 0;
    var ov = $('.in-over'), full = s.ph === 'verdict' ? paper(s) : s.ph === 'fin' ? report(s) : '';
    if (set(ov, full)) ov.classList.toggle('hidden', !full);
    if (prev && s.cl.length > (prev.r === s.r ? prev.cl.length : 0) && s.cl.length && s.cl[s.cl.length - 1][1]) typing();
    if (prev && s.ph === 'debat' && prev.pt && JSON.stringify(prev.pt) !== JSON.stringify(s.pt)) ctx.sfx('tap');
  }
  function typing() { for (var i = 0; i < 5; i++) later(function () { V.ctx.tone(1500 + Math.random() * 500, 0.025, 'square'); }, i * 70); }
  function sounds(s, prev) {
    var X = V.ctx, i;
    if (s.ph === 'mot') X.sfx('whoosh');
    else if (s.ph === 'indice') { if (s.sp === X.me && !X.spectating) { X.sfx('alert'); X.vibrate([60, 40, 60]); } else X.sfx('turn'); }
    else if (s.ph === 'debat') X.sfx('go'); else if (s.ph === 'vote' || s.ph === 'choix') { X.sfx('alert'); X.vibrate(40); }
    else if (s.ph === 'suspense') { for (i = 0; i < 26; i++) (function (k) { later(function () { X.tone(70 + (k % 2) * 14 + k, 0.09, 'triangle'); }, k * k * 1.1 + k * 80); })(i); }
    else if (s.ph === 'sauve') { X.sfx('fanfare'); X.vibrate(120); }
    else if (s.ph === 'verdict') { var me = X.me, g = s.gain[me] || 0; X.sfx(g > 0 ? 'win' : 'bad'); if (g > 0) X.vibrate(50); }
    else if (s.ph === 'fin') X.sfx('fanfare');
  }
  global.IntrusView = { mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
