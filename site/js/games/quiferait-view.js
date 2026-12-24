/* Qui ferait ça ? — affichage : plateau télé des années 70, téléviseur en bois, pupitres à ampoules, applaudimètre. Expose QuiView. */
(function (global) {
  'use strict';
  var V = null;
  function D() { return global.QuiData; }
  function now() { return performance.now(); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }).replace(/ ([?!:»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); }
  function set(el, h) { if (el && el._h !== h) { el._h = h; el.innerHTML = h; return true; } return false; }
  function $(q) { return V.el.querySelector(q); }
  function name(p) { var x = V.ctx.player(p); return x ? x.name : '?'; }
  function avail(t) { return t.length > 78 ? 'xl' : t.length > 52 ? 'l' : ''; }
  function pl(n, m) { return n + ' ' + m + (n > 1 && !/x$/.test(m) ? 's' : ''); }
  var VAR = {
    vote: { n: 'Le grand vote', r: 'Vote comme la majorité, sans parler.', q: 'Qui pourrait…' },
    duel: { n: 'Le duel', r: 'Deux noms, un seul gagne.', q: 'Entre les deux, qui pourrait…' },
    non: { n: 'Jamais de la vie', r: 'Cherchez la personne la plus sage.', q: 'Qui ne pourrait jamais…' },
    soi: { n: 'Qui se reconnaît ?', r: 'Vote, puis parie : est-ce que ce sera toi ?', q: 'Qui pourrait…' },
    moi: { n: 'Moi le premier', r: 'Avoue en secret, puis devine le nombre de « oui ».', q: 'Et toi, tu pourrais…' },
    duo: { n: 'Toi, moi ou nous ?', r: 'Réponds, puis devine la réponse de l’autre.', q: 'Qui pourrait…' },
    dnon: { n: 'Jamais de la vie', r: 'Tout pareil, mais à l’envers !', q: 'Qui ne pourrait jamais…' },
    oui: { n: 'Aveux à deux', r: 'Avoue, puis devine ce que l’autre avoue.', q: 'Et toi, tu pourrais…' }
  };

  function mount(el, ctx) {
    V = { el: el, ctx: ctx, key: '', end: 0, shown: -1, timers: [], loc: {} };
    el.innerHTML = '<div class="qf"><div class="qf-top"><span class="qf-r"></span><span class="qf-var"></span><span class="qf-me"></span><span class="qf-sec"></span></div><div class="qf-main"><div class="qf-tv"><i class="qf-ant"></i><div class="qf-scr"><div class="qf-in"></div><i class="qf-glass"></i></div><div class="qf-knobs"><i></i><i></i><u></u></div></div><div class="qf-low"></div></div></div>';
    V.root = el.firstChild; V.sec = $('.qf-sec'); el.addEventListener('click', onClick); V.iv = setInterval(tick, 100);
  }
  function unmount() { if (!V) return; clearInterval(V.iv); V.timers.forEach(clearTimeout); V.el.removeEventListener('click', onClick); V = null; }
  function later(f, ms) { V.timers.push(setTimeout(function () { if (V) f(); }, ms)); }

  function onClick(e) {
    var b = e.target.closest('button'), s = V.snap; if (!b || !s || V.ctx.spectating) return; var d = b.dataset, X = V.ctx;
    if (d.k && s.ph === 'vote') {
      var x = d.n !== undefined ? +d.n : d.x; if (mine(s)[d.k] === x) return;
      V.loc[d.k] = x; X.send({ t: 'v', r: s.r, v: s.v, k: d.k, x: x }); X.sfx('play'); X.vibrate(20); low(s); return;
    }
    if (d.act === 'clap' && s.ph === 'reveal') { X.send({ t: 'clap', r: s.r }); clapSound(); X.vibrate(10); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }
    if (d.act === 'ok' && s.ph === 'reveal' && !V.okd) { V.okd = true; X.send({ t: 'ok', r: s.r }); X.sfx('tap'); b.classList.add('on'); b.textContent = 'On attend…'; }
  }
  // mon choix : ce que l'hôte a confirmé, complété par ce que je viens de toucher
  function mine(s) { var c = s.c || {}; return V.ctx.spectating ? {} : { a: V.loc.a !== undefined ? V.loc.a : c.a, b: V.loc.b !== undefined ? V.loc.b : c.b }; }
  function clapSound() { for (var i = 0; i < 3; i++) later(function () { V.ctx.tone(300 + Math.random() * 900, 0.02, 'square'); }, i * 28); }

  function clock() { return Math.max(0, (V.end - now()) / 1000); }
  function tick() {
    var s = V.snap; if (!s) return; var n = Math.ceil(clock()); if (n === V.shown) return; V.shown = n;
    var on = s.ph === 'vote'; V.sec.textContent = on ? n : ''; V.root.classList.toggle('hot', on && n <= 4 && n > 0);
    if (on && n > 0 && n <= 4 && (mine(s).a === undefined)) V.ctx.sfx('tick');
  }

  /* ---------- l'écran du téléviseur ---------- */
  function question(s, small) { var t = D().SITS[s.i].t; return '<p class="qf-q' + (small ? ' s' : '') + '"><small>' + VAR[s.v].q + '</small> <b class="' + (small ? '' : avail(t)) + '">' + esc(t) + '\u00a0?</b></p>'; }
  function screen(s) {
    var c = D().CATS[D().SITS[s.i].c];
    if (s.ph === 'annonce') return '<div class="qf-ann"><i class="qf-sun"></i>' + (s.x2 ? '<em>Dernière question : points doublés !</em>' : '<em>Question ' + s.r + '</em>') + '<h2>' + VAR[s.v].n + '</h2><p>' + (s.v === 'duel' ? esc(name(s.duel[0])) + ' contre ' + esc(name(s.duel[1])) : VAR[s.v].r) + '</p></div>';
    if (s.ph === 'vote') return '<span class="qf-cat">' + c.e + ' ' + c.n + '</span>' + question(s);
    if (s.ph === 'suspense') return question(s, true) + '<p class="qf-dots"><i></i><i></i><i></i></p>';
    if (s.ph === 'reveal') return verdict(s);
    if (s.ph === 'portraits') return portrait(s);
    return '<h2 class="qf-gen">Palmarès</h2><p class="qf-merci">Merci d’avoir ri avec nous !</p>';
  }
  function verdict(s) {
    var h = question(s, true), t = s.top;
    if (s.v === 'moi') return h + '<div class="qf-win"><strong class="qf-big">' + s.nb + ' <small>« oui » sur ' + s.act.length + '</small></strong><p>' + (s.txt ? esc(s.txt) : s.nb === s.act.length ? 'Tout le monde ! Vous êtes parfaits.' : 'Qui ? Ça restera un mystère.') + '</p></div>';
    if (s.v === 'oui') return h + '<div class="qf-win seul"><p>' + (s.same ? 'Même réponse : quelle équipe !' : 'Pas d’accord. Ça promet.') + '</p></div>';
    if (s.vv && !t.length) return h + '<div class="qf-win seul"><p>' + (s.same ? 'Personne ? Vraiment ? Bon.' : 'Pas d’accord ! Expliquez-vous.') + '</p></div>';
    if (!t.length) return h + '<div class="qf-win seul"><p>' + esc(s.txt) + '</p></div>';
    return h + '<div class="qf-win"><div class="qf-star">' + t.slice(0, 4).map(function (p) { return V.ctx.avatar(p, t.length > 2 ? 40 : 58); }).join('') + '</div><div><strong>' + (t.length > 3 ? t.length + ' ex æquo' : t.map(function (p) { return esc(name(p)); }).join(' et ')) + '</strong><p>' + esc(s.txt || 'Vous êtes d’accord !') + '</p></div></div><div class="qf-sash">' + esc(s.h) + '</div>';
  }
  function portrait(s) {
    var p = s.port, c = D().CATS[p.c];
    return '<div class="qf-port"><div class="qf-frame">' + V.ctx.avatar(p.p, 104) + (c ? '<i>' + c.e + '</i>' : '') + '</div><div><h2>' + esc(name(p.p)) + '</h2><p>' + esc(D().fill(p.t, name(p.p))) + '</p><small>' + (p.n ? pl(p.n, 'voix') + (p.nh ? ' · ' + pl(p.nh, 'titre') : '') : 'Aucune voix') + '</small></div></div>' + (p.h ? '<div class="qf-sash">' + esc(p.h) + '</div>' : '');
  }

  /* ---------- le bas : pupitres, boutons, applaudimètre ---------- */
  function desk(s, p, i, opt) {
    var on = opt.sel === p, n = opt.n ? opt.n[p] || 0 : 0;
    return '<button class="qf-d c' + (i % 4) + (on ? ' sel' : '') + (opt.top && opt.top.indexOf(p) >= 0 ? ' top' : opt.top ? ' low' : '') + (opt.dead ? ' dead' : '') + '"' + (opt.k ? ' data-k="' + opt.k + '" data-x="' + esc(p) + '"' : ' tabindex="-1"') + '>' + (opt.n ? '<span class="qf-pile" style="--n:' + n + '">' + (n ? '<b>' + n + '</b>' : '') + '</span>' : '') + V.ctx.avatar(p, opt.n || opt.top || s.act.length > 4 ? 46 : 64) + '<span class="qf-pup"><b>' + esc(name(p)) + '</b><i class="' + (opt.nv && opt.nv.indexOf(p) >= 0 ? 'on' : '') + '"></i></span></button>';
  }
  function desks(s, opt, list) { list = list || s.act; return '<div class="qf-ds n' + list.length + '">' + list.map(function (p, i) { return desk(s, p, s.act.indexOf(p), opt); }).join('') + '</div>'; }
  function four(s, k, sel) {
    var me = V.ctx.me, o = s.act[0] === me ? s.act[1] : s.act[0];
    return '<div class="qf-four">' + [[me, V.ctx.avatar(me, 38), 'Moi'], [o, V.ctx.avatar(o, 38), esc(name(o))], ['+', '<u>👯</u>', 'Les deux'], ['0', '<u>🙅</u>', 'Personne']].map(function (x) { return '<button data-k="' + k + '" data-x="' + esc(x[0]) + '" class="' + (sel === x[0] ? 'sel' : '') + '">' + x[1] + '<b>' + x[2] + '</b></button>'; }).join('') + '</div>';
  }
  function yes(k, sel, y, n) { return '<div class="qf-yes"><button data-k="' + k + '" data-n="1" class="y' + (sel === 1 ? ' sel' : '') + '">' + y + '</button><button data-k="' + k + '" data-n="0" class="n' + (sel === 0 ? ' sel' : '') + '">' + n + '</button></div>'; }
  function lowHtml(s) {
    var m = s.ph === 'vote' || s.ph === 'suspense' ? mine(s) : {}, spec = V.ctx.spectating, wait = s.act.length - (s.nv || []).length, o;
    if (s.ph === 'annonce') return desks(s, { dead: 1 }, s.duel) + '<p class="qf-hint">Prépare ton doigt…</p>';
    if (s.ph === 'vote' || s.ph === 'suspense') {
      var st = s.ph === 'suspense' ? 'Les votes sont fermés !' : null, k = s.ph === 'vote' && !spec ? 'a' : null;
      if (spec && (s.v === 'moi' || s.vv || s.duo)) return desks(s, { nv: s.nv, dead: 1 }) + '<p class="qf-hint">' + (st || 'Chacun répond en secret…') + '</p>';
      if (s.v === 'moi') { var c = '', i; for (i = 0; i <= s.act.length; i++) c += '<button data-k="b" data-n="' + i + '" class="' + (m.b === i ? 'sel' : '') + '">' + i + '</button>'; return yes('a', m.a, 'Oui, j’avoue', 'Non, jamais') + '<p class="qf-hint">Combien de « oui » en tout, toi compris\u00a0?</p><div class="qf-nb n' + s.act.length + '">' + c + '</div>' + foot(m.a !== undefined && m.b !== undefined, wait, st); }
      if (s.duo) {
        o = s.act[0] === V.ctx.me ? s.act[1] : s.act[0]; o = esc(name(o));
        if (s.v === 'oui') return '<p class="qf-hint">Ta réponse, honnêtement</p>' + yes('a', m.a, 'Oui, j’avoue', 'Non, jamais') + '<p class="qf-hint">À ton avis, ' + o + ' répond…</p>' + yes('b', m.b, 'Oui', 'Non') + foot(m.a !== undefined && m.b !== undefined, wait, st);
        return '<p class="qf-hint">Ta réponse</p>' + four(s, 'a', m.a) + '<p class="qf-hint">À ton avis, ' + o + ' répond…</p>' + four(s, 'b', m.b) + foot(m.a !== undefined && m.b !== undefined, wait, st);
      }
      var h = desks(s, { k: k, sel: m.a, nv: s.nv, dead: !k }, s.duel);
      if (s.v === 'soi' && !spec) h += '<p class="qf-hint">Le plus de voix, ce sera toi ?</p>' + yes('b', m.b, 'Oui, c’est moi', 'Non');
      return h + foot(s.v === 'soi' ? m.a !== undefined && m.b !== undefined : m.a !== undefined, wait, st);
    }
    if (s.ph === 'reveal') {
      var body;
      if (s.vv) body = '<div class="qf-two">' + s.act.map(function (p) { var q = s.act[0] === p ? s.act[1] : s.act[0], x = s.vv[p], ok = x.b !== undefined && x.b === s.vv[q].a; return '<div>' + V.ctx.avatar(p, 44) + '<b>' + esc(name(p)) + '</b><strong>' + answer(s, p, x.a) + '</strong><span class="' + (ok ? 'ok' : 'ko') + '">' + (x.b === undefined ? 'n’a rien deviné' : ok ? 'a bien deviné ✓' : 'croyait : ' + answer(s, q, x.b)) + '</span></div>'; }).join('') + '</div>';
      else if (s.v === 'moi') body = desks(s, { dead: 1 });
      else body = desks(s, { n: s.n || {}, top: s.top, dead: 1 }, s.duel);
      return body + (s.v === 'soi' ? '<p class="qf-hint">' + (s.nb ? s.nb + (s.nb > 1 ? ' personnes s’étaient reconnues.' : ' personne s’était reconnue.') : 'Personne ne s’était reconnu.') + '</p>' : '') +
        '<div class="qf-res">' + (spec ? '' : '<p class="qf-gain ' + (s.g ? 'on' : '') + '">' + (s.g ? '+' + s.g + (s.g > 1 ? ' points' : ' point') + ' pour toi' : 'Pas de point cette fois') + '</p>') + '<div class="qf-meter"><i class="qf-arc"></i><i class="qf-needle"></i></div></div>' + (spec ? '' : '<div class="qf-act"><button class="qf-clap" data-act="clap">👏 Applaudir</button><button class="qf-ok" data-act="ok">' + (s.ok || V.okd ? 'On attend…' : 'Suite') + '</button></div>');
    }
    if (s.ph === 'portraits') return '<p class="qf-hint">Portrait ' + (s.k + 1) + ' sur ' + s.nk + '</p>' + desks(s, { top: [s.port.p], dead: 1 });
    var ids = s.act.slice().sort(function (a, b) { return s.sc[b] - s.sc[a]; });
    return '<ol class="qf-pal n' + ids.length + '">' + ids.map(function (p) { var k2 = ids.findIndex(function (q) { return s.sc[q] === s.sc[p]; }); return '<li class="' + (p === V.ctx.me ? 'me' : '') + '"><em>' + (k2 + 1) + '</em>' + V.ctx.avatar(p, 32) + '<span>' + esc(name(p)) + '</span><small>' + (s.nh[p] ? '🏅 ' + s.nh[p] : '') + '</small><b>' + s.sc[p] + '</b></li>'; }).join('') + '</ol>';
  }
  function answer(s, p, x) { if (x === undefined) return 'pas de réponse'; if (x === 1) return 'oui'; if (x === 0) return 'non'; return x === '+' ? 'les deux' : x === '0' ? 'personne' : x === p ? 'moi' : esc(name(x)); }
  function foot(ok, wait, st) { return '<p class="qf-foot">' + (st || (ok ? wait > 0 ? V.snap.duo ? 'C’est noté. On attend l’autre…' : 'C’est noté. On attend encore ' + wait + (wait > 1 ? ' votes.' : ' vote.') : 'Tout le monde a voté !' : V.snap.duo ? 'Rien n’est montré avant la révélation.' : 'Vote anonyme : seuls les totaux s’affichent.')) + '</p>'; }
  function low(s) { var c = V.root.querySelector('.qf-low'), clap = s.clap; if (set(c, lowHtml(s))) { /* reconstruit */ } if (clap !== undefined) { var n = $('.qf-needle'); if (n) n.style.transform = 'rotate(' + (-70 + clap * 14) + 'deg)'; V.root.classList.toggle('ovation', clap >= 10); } }

  function render(s, ctx) {
    if (!V) return; var prev = V.snap, key = s.ph + ':' + s.r + ':' + (s.k === undefined ? '' : s.k) + ':' + s.v, fresh = key !== V.key;
    V.snap = s; V.key = key;
    if (fresh || Math.abs(clock() - s.left) > 1.3) V.end = now() + (fresh && s.left >= s.dur - 0.01 ? s.dur : Math.max(0, s.left - (fresh ? 0 : 0.4))) * 1000;
    if (fresh) { V.shown = -1; V.loc = {}; V.okd = false; V.root.className = 'qf p-' + s.ph + ' v-' + s.v + (s.duo ? ' duo' : '') + (s.x2 ? ' x2' : ''); }
    set($('.qf-r'), s.r + '/' + s.R); set($('.qf-var'), VAR[s.v].n + (s.x2 ? ' <u>×2</u>' : '')); set($('.qf-me'), s.me === undefined || ctx.spectating ? '' : pl(s.me, 'pt'));
    if (set($('.qf-in'), screen(s)) && fresh) { var g = $('.qf-in'); g.classList.remove('zap'); void g.offsetWidth; g.classList.add('zap'); }
    low(s); if (fresh) sounds(s);
    if (prev && prev.nv && s.nv && s.ph === 'vote' && s.nv.length > prev.nv.length) ctx.sfx('tap');
    if (prev && s.clap > (prev.clap || 0) && s.ph === 'reveal') { clapSound(); if (s.clap >= 10 && prev.clap < 10) ctx.sfx('fanfare'); }
  }
  function sounds(s) {
    var X = V.ctx, i;
    if (s.ph === 'annonce') [523, 659, 784, s.x2 ? 1047 : 659].forEach(function (f, k) { later(function () { X.tone(f, 0.13, 'triangle'); }, k * 110); });
    else if (s.ph === 'vote') { X.sfx('go'); X.vibrate(30); }
    else if (s.ph === 'suspense') for (i = 0; i < 16; i++) (function (k) { later(function () { X.tone(110 + (k % 2) * 25, 0.06, 'triangle'); }, k * 95); })(i);
    else if (s.ph === 'reveal') { X.sfx(s.g && !X.spectating ? 'win' : 'ding'); if (s.top.indexOf(X.me) >= 0 && !X.spectating) X.vibrate([40, 40, 80]); }
    else if (s.ph === 'portraits') { X.sfx('whoosh'); later(function () { X.sfx('ding'); }, 350); }
    else if (s.ph === 'palmares') X.sfx('fanfare');
  }
  global.QuiView = { mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
