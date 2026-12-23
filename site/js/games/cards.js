/* Couleurs folles — jeu de défausse par couleur / valeur (id: cards) */
(function (global) {
  'use strict';
  var COLORS = ['fr', 'ma', 'me', 'la'];
  var CNAME = { fr: 'Framboise', ma: 'Mangue', me: 'Menthe', la: 'Lavande' };
  var TURN_S = 20, LAST_GRACE = 3, START_HAND = 7;
  var VLABEL = { '+2': '+2', rev: 'Inverser', skip: 'Passer', wild: 'Joker', wild4: 'Joker +4' };

  function makeDeck() {
    var d = [], id = 0;
    COLORS.forEach(function (c) {
      d.push({ id: id++, c: c, v: '0' });
      for (var n = 1; n <= 9; n++) for (var k = 0; k < 2; k++) d.push({ id: id++, c: c, v: String(n) });
      ['+2', 'rev', 'skip'].forEach(function (v) { for (var k = 0; k < 2; k++) d.push({ id: id++, c: c, v: v }); });
    });
    for (var k = 0; k < 4; k++) { d.push({ id: id++, c: null, v: 'wild' }); d.push({ id: id++, c: null, v: 'wild4' }); }
    return shuffle(d);
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function points(c) { return /^\d$/.test(c.v) ? +c.v : (c.c ? 20 : 50); }
  function top(st) { return st.discard[st.discard.length - 1]; }
  function cur(st) { return st.order[st.turn]; }
  function canPlay(st, c) {
    if (st.pending > 0) return c.v === '+2';
    if (!c.c) return true;
    return c.c === st.color || c.v === top(st).v;
  }
  function name(st, pid) { return (st.info[pid] && st.info[pid].name) || '?'; }
  function drawN(st, pid, n) {
    var got = 0;
    for (var i = 0; i < n; i++) {
      if (!st.deck.length) {
        if (st.discard.length <= 1) break;
        var t = st.discard.pop();
        st.deck = shuffle(st.discard); st.discard = [t];
      }
      st.hands[pid].push(st.deck.pop()); got++;
    }
    if (st.hands[pid].length !== 1) { st.declared[pid] = false; if (st.vuln && st.vuln.pid === pid) st.vuln = null; }
    return got;
  }
  function advance(st, steps) {
    var N = st.order.length;
    st.turn = ((st.turn + st.dir * steps) % N + N) % N;
    st.left = TURN_S; st.drawn = null;
  }
  function event(st, type, text) { st.ev++; st.evType = type; st.log = text; }

  function hostInit(players) {
    var st = {
      order: Core.shuffle(players.map(function (p) { return p.pid; })), info: {},
      deck: makeDeck(), discard: [], hands: {}, turn: 0, dir: 1, color: null, pending: 0,
      left: TURN_S, drawn: null, vuln: null, declared: {}, ev: 0, evType: '', log: '', t: 0,
      finished: false, reported: false, ranking: null
    };
    players.forEach(function (p) { st.info[p.pid] = p; st.hands[p.pid] = []; st.declared[p.pid] = false; });
    for (var i = 0; i < START_HAND; i++) st.order.forEach(function (pid) { st.hands[pid].push(st.deck.pop()); });
    // première carte : un chiffre
    var idx = st.deck.length - 1;
    while (!/^\d$/.test(st.deck[idx].v)) idx--;
    var first = st.deck.splice(idx, 1)[0];
    st.discard.push(first); st.color = first.c;
    st.turn = Math.floor(Math.random() * st.order.length);
    event(st, 'start', 'C\u2019est parti ! ' + name(st, cur(st)) + ' commence.');
    return st;
  }

  function finish(st, winner) {
    st.finished = true;
    var rest = st.order.filter(function (p) { return p !== winner; });
    rest.sort(function (a, b) {
      var d = st.hands[a].length - st.hands[b].length;
      if (d) return d;
      var pa = st.hands[a].reduce(function (s, c) { return s + points(c); }, 0);
      var pb = st.hands[b].reduce(function (s, c) { return s + points(c); }, 0);
      return pa - pb;
    });
    st.ranking = winner ? [winner].concat(rest) : rest;
    event(st, 'win', winner ? name(st, winner) + ' a vidé sa main !' : 'Fin de la partie');
  }

  function play(st, pid, id, color) {
    if (cur(st) !== pid) return;
    var hand = st.hands[pid];
    var i = -1; for (var k = 0; k < hand.length; k++) if (hand[k].id === id) i = k;
    if (i < 0) return;
    var c = hand[i];
    if (st.drawn !== null && st.drawn !== id) return;
    if (!canPlay(st, c)) return;
    hand.splice(i, 1);
    st.discard.push(c);
    st.color = c.c || (COLORS.indexOf(color) >= 0 ? color : COLORS[Math.floor(Math.random() * 4)]);
    if (st.vuln && st.vuln.pid !== pid && st.vuln.t < LAST_GRACE) { /* rien */ }
    if (hand.length === 0) { finish(st, pid); return; }
    if (hand.length === 1) { if (!st.declared[pid]) st.vuln = { pid: pid, t: 0 }; }
    else st.declared[pid] = false;
    var N = st.order.length, nm = name(st, pid);
    switch (c.v) {
      case '+2': st.pending += 2; advance(st, 1); event(st, 'plus', nm + ' joue +2 → ' + name(st, cur(st)) + ' doit piocher ' + st.pending + ' (ou relancer un +2)'); break;
      case 'rev': st.dir *= -1; advance(st, N === 2 ? 2 : 1); event(st, 'rev', nm + ' inverse le sens !'); break;
      case 'skip': var skipped = st.order[((st.turn + st.dir) % N + N) % N]; advance(st, 2); event(st, 'skip', nm + ' fait passer son tour à ' + name(st, skipped)); break;
      case 'wild4':
        var victim = st.order[((st.turn + st.dir) % N + N) % N];
        drawN(st, victim, 4); advance(st, 2);
        event(st, 'plus', nm + ' joue Joker +4 (' + CNAME[st.color] + ') : ' + name(st, victim) + ' pioche 4 et passe'); break;
      case 'wild': advance(st, 1); event(st, 'wild', nm + ' choisit ' + CNAME[st.color]); break;
      default: advance(st, 1); event(st, 'play', nm + ' joue ' + c.v + ' ' + CNAME[c.c]);
    }
  }

  function drawAction(st, pid, auto) {
    if (cur(st) !== pid) return;
    var nm = name(st, pid);
    if (st.pending > 0) {
      var n = st.pending; st.pending = 0; drawN(st, pid, n); advance(st, 1);
      event(st, 'draw', nm + ' pioche ' + n + ' cartes' + (auto ? ' (temps écoulé)' : ''));
      return;
    }
    if (st.drawn !== null) { advance(st, 1); event(st, 'pass', nm + ' garde sa carte'); return; }
    var got = drawN(st, pid, 1);
    var c = st.hands[pid][st.hands[pid].length - 1];
    if (!auto && got && canPlay(st, c)) { st.drawn = c.id; st.left = Math.min(st.left, 10); event(st, 'draw', nm + ' pioche une carte jouable…'); return; }
    advance(st, 1);
    event(st, 'draw', nm + ' pioche' + (auto ? ' (temps écoulé)' : ''));
  }

  function hostInput(st, pid, m) {
    if (st.finished || !st.hands[pid]) return;
    if (m.t === 'play') play(st, pid, m.id, m.color);
    else if (m.t === 'draw' || m.t === 'keep') drawAction(st, pid, false);
    else if (m.t === 'last') {
      var n = st.hands[pid].length;
      if (n === 1 && st.vuln && st.vuln.pid === pid) { st.vuln = null; st.declared[pid] = true; event(st, 'last', name(st, pid) + ' crie « Dernière ! »'); }
      else if (n === 2 && cur(st) === pid && !st.declared[pid]) { st.declared[pid] = true; event(st, 'last', name(st, pid) + ' annonce « Dernière ! »'); }
    } else if (m.t === 'catch') {
      var v = st.vuln;
      if (v && v.pid !== pid && v.t >= LAST_GRACE && st.hands[v.pid].length === 1) {
        st.vuln = null; drawN(st, v.pid, 2);
        event(st, 'caught', name(st, pid) + ' : « Pris ! » ' + name(st, v.pid) + ' pioche 2');
      }
    }
  }

  function hostTick(st, dt) {
    if (st.finished) { if (!st.reported) { st.reported = true; return { ranking: st.ranking }; } return null; }
    st.t += dt;
    if (st.vuln) st.vuln.t += dt;
    st.left -= dt;
    if (st.left <= 0) drawAction(st, cur(st), true);
    return null;
  }

  function hostLeave(st, pid) {
    var i = st.order.indexOf(pid); if (i < 0) return;
    var wasCur = i === st.turn;
    st.deck = shuffle(st.hands[pid].concat(st.deck));
    delete st.hands[pid];
    st.order.splice(i, 1);
    if (st.vuln && st.vuln.pid === pid) st.vuln = null;
    if (st.order.length < 2) { finish(st, st.order[0] || null); return; }
    if (i < st.turn) st.turn--;
    st.turn = st.turn % st.order.length;
    if (wasCur) { st.left = TURN_S; st.drawn = null; }
    event(st, 'leave', name(st, pid) + ' a quitté la table');
  }

  var ORDER_V = { '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '+2': 10, rev: 11, skip: 12, wild: 13, wild4: 14 };
  function snapshot(st, pid) {
    var hand = (st.hands[pid] || []).slice().sort(function (a, b) {
      var ca = a.c ? COLORS.indexOf(a.c) : 9, cb = b.c ? COLORS.indexOf(b.c) : 9;
      return ca - cb || ORDER_V[a.v] - ORDER_V[b.v] || a.id - b.id;
    });
    var my = cur(st) === pid && !st.finished;
    var v = st.vuln;
    return {
      me: pid,
      hand: hand,
      playable: my ? hand.filter(function (c) { return (st.drawn === null || st.drawn === c.id) && canPlay(st, c); }).map(function (c) { return c.id; }) : [],
      myTurn: my,
      players: st.order.map(function (p) { return { pid: p, n: st.hands[p].length, last: st.declared[p] && st.hands[p].length <= 2 }; }),
      turn: cur(st), dir: st.dir, top: top(st), color: st.color, pending: st.pending,
      left: Math.max(0, Math.ceil(st.left)), drawn: my ? st.drawn : null, deckN: st.deck.length,
      canLast: (v && v.pid === pid) || (my && hand.length === 2 && !st.declared[pid]),
      catchable: v && v.pid !== pid && v.t >= LAST_GRACE ? v.pid : null,
      log: st.log, ev: st.ev, evType: st.evType,
      finished: st.finished, ranking: st.ranking,
      counts: st.finished ? st.order.reduce(function (o, p) { o[p] = st.hands[p].length; return o; }, {}) : null
    };
  }

  function LV(lv, a, b, c) { return lv === 'facile' ? a : lv === 'fort' ? c : b; }
  function bot(s, pid, lv) {
    if (s.finished) return null;
    if (s.catchable && Math.random() < LV(lv, 0.015, 0.04, 0.12)) return { t: 'catch' };
    if (s.canLast && s.hand.length === 1 && Math.random() < LV(lv, 0.02, 0.06, 0.25)) return { t: 'last' };
    if (!s.myTurn || Math.random() > 0.09) return null;
    if (s.canLast && s.hand.length === 2 && Math.random() < LV(lv, 0.25, 0.6, 1)) return { t: 'last' };
    if (s.playable.length && lv === 'facile' && s.drawn === null && Math.random() < 0.3) return { t: 'draw' }; // distrait : pioche alors qu'il pouvait jouer
    if (s.playable.length) {
      var cards = s.hand.filter(function (c) { return s.playable.indexOf(c.id) >= 0; });
      if (lv === 'facile') cards.sort(function () { return Math.random() - 0.5; });
      else if (lv === 'fort') {
        // garde les jokers, joue d'abord la couleur dont il a le plus de cartes
        var cn = {}; s.hand.forEach(function (h) { if (h.c) cn[h.c] = (cn[h.c] || 0) + 1; });
        cards.sort(function (a, b) { return ((a.c ? 0 : 10) - (b.c ? 0 : 10)) || ((cn[b.c] || 0) - (cn[a.c] || 0)); });
      } else cards.sort(function (a, b) { return (a.c ? 0 : 1) - (b.c ? 0 : 1); });
      var c = cards[0], color = null;
      if (!c.c) {
        var cnt = { fr: 0, ma: 0, me: 0, la: 0 };
        s.hand.forEach(function (h) { if (h.c) cnt[h.c]++; });
        color = COLORS.slice().sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
      }
      return { t: 'play', id: c.id, color: color };
    }
    return { t: s.drawn !== null ? 'keep' : 'draw' };
  }

  /* ------------------------------ AFFICHAGE ------------------------------ */
  var SUIT = {
    fr: '<circle cx="50" cy="50" r="40"/>',
    ma: '<path d="M50 8 L94 88 L6 88 Z" stroke-linejoin="round"/>',
    me: '<path d="M50 4 L96 50 L50 96 L4 50 Z"/>',
    la: '<path d="M50 4 L62 36 L96 38 L69 59 L79 93 L50 73 L21 93 L31 59 L4 38 L38 36 Z"/>'
  };
  var ICON = {
    rev: '<svg viewBox="0 0 100 100" class="cf-ico"><path d="M22 40 A30 30 0 0 1 76 30 L84 22 L86 52 L56 50 L66 40 A18 18 0 0 0 34 44 Z"/><path d="M78 60 A30 30 0 0 1 24 70 L16 78 L14 48 L44 50 L34 60 A18 18 0 0 0 66 56 Z"/></svg>',
    skip: '<svg viewBox="0 0 100 100" class="cf-ico"><circle cx="50" cy="50" r="34" fill="none" stroke-width="13"/><path d="M26 74 L74 26" stroke-width="13"/></svg>',
    wild: '<svg viewBox="0 0 100 100" class="cf-ico cf-wheel"><path d="M50 50 L50 6 A44 44 0 0 1 94 50 Z" fill="#E8336D"/><path d="M50 50 L94 50 A44 44 0 0 1 50 94 Z" fill="#FF9F1C"/><path d="M50 50 L50 94 A44 44 0 0 1 6 50 Z" fill="#19B9A5"/><path d="M50 50 L6 50 A44 44 0 0 1 50 6 Z" fill="#7B61FF"/><circle cx="50" cy="50" r="15" fill="#1E1A3A"/></svg>'
  };
  function cardHTML(c, extra) {
    extra = extra || '';
    if (!c) return '<div class="cf-card cf-empty"></div>';
    var cls = 'cf-card ' + (c.c ? 'cf-' + c.c : 'cf-wild') + ' ' + extra;
    var lab = /^\d$/.test(c.v) || c.v === '+2' ? c.v : (c.v === 'wild4' ? '+4' : '');
    var mid;
    if (c.v === 'rev' || c.v === 'skip') mid = ICON[c.v];
    else if (!c.c) mid = ICON.wild + (c.v === 'wild4' ? '<b class="cf-big cf-on">+4</b>' : '');
    else mid = '<svg viewBox="0 0 100 100" class="cf-suit">' + SUIT[c.c] + '</svg><b class="cf-big">' + lab + '</b>';
    var corner = lab || (c.v === 'rev' ? '⇄' : c.v === 'skip' ? '⊘' : '✱');
    return '<div class="' + cls + '" data-id="' + c.id + '"><i class="cf-k">' + corner + '</i><div class="cf-mid">' + mid + '</div><i class="cf-k cf-k2">' + corner + '</i></div>';
  }

  var view = null;
  function mount(el, ctx) {
    el.innerHTML =
      '<div class="cf">' +
      '  <div class="cf-opps"></div>' +
      '  <div class="cf-table">' +
      '    <div class="cf-dir"></div>' +
      '    <button class="cf-deck" aria-label="Piocher"><div class="cf-card cf-back"><span>CF</span></div><em class="cf-deckn"></em></button>' +
      '    <div class="cf-pile"></div>' +
      '    <div class="cf-info"><div class="cf-color"></div><div class="cf-pend"></div><div class="cf-timer"><i></i></div></div>' +
      '  </div>' +
      '  <div class="cf-log"></div>' +
      '  <div class="cf-actions"></div>' +
      '  <div class="cf-hand"></div>' +
      '  <div class="cf-picker hidden"><div class="cf-pick-box"><h3>Choisis la couleur</h3><div class="cf-pick-row"></div><button class="btn ghost cf-pick-cancel">Annuler</button></div></div>' +
      '</div>';
    view = { el: el, ctx: ctx, parts: {}, snap: null, lastEv: -1, pendingWild: null };
    var q = function (s) { return el.querySelector(s); };
    view.q = q;
    q('.cf-pick-row').innerHTML = COLORS.map(function (c) {
      return '<button class="cf-pick cf-' + c + '" data-color="' + c + '"><svg viewBox="0 0 100 100">' + SUIT[c] + '</svg><span>' + CNAME[c] + '</span></button>';
    }).join('');
    var th = ctx.theme;
    if (th && global.Themes) {
      var tb = q('.cf-table');
      tb.insertAdjacentHTML('afterbegin', '<span class="cf-deco d1">' + Themes.deco(th.deco[0], 44) + '</span><span class="cf-deco d2">' + Themes.deco(th.deco[1], 38) + '</span><span class="cf-deco d3">' + Themes.deco(th.deco[2], 34) + '</span>');
    }
    el.addEventListener('click', onClick);
  }
  function onClick(e) {
    if (!view) return;
    var s = view.snap, ctx = view.ctx; if (!s) return;
    var t = e.target;
    var pick = t.closest('.cf-pick');
    if (pick) { ctx.send({ t: 'play', id: view.pendingWild, color: pick.dataset.color }); view.q('.cf-picker').classList.add('hidden'); view.pendingWild = null; ctx.sfx('play'); return; }
    if (t.closest('.cf-pick-cancel')) { view.q('.cf-picker').classList.add('hidden'); view.pendingWild = null; return; }
    if (t.closest('.cf-deck')) { if (s.myTurn) { ctx.send({ t: s.drawn !== null ? 'keep' : 'draw' }); ctx.sfx('draw'); } else ctx.sfx('error'); return; }
    var act = t.closest('[data-act]');
    if (act) { ctx.send({ t: act.dataset.act }); ctx.sfx(act.dataset.act === 'catch' ? 'alert' : 'tap'); ctx.vibrate(30); return; }
    var card = t.closest('.cf-hand .cf-card');
    if (card) {
      var id = +card.dataset.id;
      if (s.playable.indexOf(id) < 0) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); ctx.sfx('error'); return; }
      var c = s.hand.filter(function (h) { return h.id === id; })[0];
      if (!c.c) { view.pendingWild = id; view.q('.cf-picker').classList.remove('hidden'); return; }
      ctx.send({ t: 'play', id: id }); ctx.sfx('play'); ctx.vibrate(15);
      card.classList.add('flying');
    }
  }
  function set(key, sel, html) {
    if (view.parts[key] === html) return;
    view.parts[key] = html; view.q(sel).innerHTML = html;
  }
  function render(s, ctx) {
    if (!view) return;
    view.snap = s; view.ctx = ctx;
    var root = view.q('.cf');
    root.classList.toggle('my-turn', s.myTurn);
    // adversaires
    set('opps', '.cf-opps', s.players.map(function (p) {
      var pl = ctx.player(p.pid) || { name: '?' };
      var cls = 'cf-opp' + (p.pid === s.turn ? ' turn' : '') + (p.pid === s.me ? ' me' : '') + (p.pid === s.catchable ? ' vuln' : '');
      return '<div class="' + cls + '" style="--pc:' + (pl.color || '#888') + '">' + ctx.avatar(p.pid, 34) +
        '<span class="cf-oname">' + esc(p.pid === s.me ? 'Toi' : pl.name) + '</span><b class="cf-ocount">' + p.n + '</b>' +
        (p.last ? '<em class="cf-olast">1 !</em>' : '') + '</div>';
    }).join(''));
    set('dir', '.cf-dir', '<span class="' + (s.dir > 0 ? 'cw' : 'ccw') + '">' + (s.dir > 0 ? '↻' : '↺') + '</span>');
    set('pile', '.cf-pile', cardHTML(s.top, 'cf-top'));
    view.q('.cf-pile').style.setProperty('--cc', colorHex(s.color));
    view.q('.cf-deckn').textContent = s.deckN;
    view.q('.cf-deck').classList.toggle('hot', s.myTurn && (!s.playable.length || s.pending > 0 || s.drawn !== null));
    set('color', '.cf-color', '<i class="cf-dot cf-' + s.color + '"></i>' + (CNAME[s.color] || ''));
    set('pend', '.cf-pend', s.pending ? '<b>+' + s.pending + '</b> à piocher' : '');
    var tm = view.q('.cf-timer');
    tm.style.setProperty('--p', (s.left / TURN_S));
    tm.classList.toggle('urgent', s.left <= 5);
    tm.dataset.s = s.left;
    var turnName = s.myTurn ? '<b>À toi de jouer !</b> ' : '';
    if (s.finished) turnName = '';
    set('log', '.cf-log', turnName + '<span>' + esc(s.log || '') + '</span>');
    // actions
    var acts = '';
    if (s.canLast) acts += '<button class="btn big cf-last" data-act="last">Dernière !</button>';
    if (s.catchable) acts += '<button class="btn big cf-catch" data-act="catch">Pris ! <small>' + esc((ctx.player(s.catchable) || {}).name || '') + '</small></button>';
    if (s.drawn !== null && s.myTurn) acts += '<button class="btn cf-keep" data-act="keep">Garder et passer</button>';
    if (s.myTurn && s.pending > 0 && !s.playable.length) acts += '<button class="btn cf-keep" data-act="draw">Piocher ' + s.pending + '</button>';
    if (s.finished) acts = '<div class="cf-end">' + s.ranking.map(function (pid, i) {
      return '<span>' + (i + 1) + '. ' + esc((ctx.player(pid) || {}).name || '?') + ' — ' + s.counts[pid] + ' carte' + (s.counts[pid] > 1 ? 's' : '') + '</span>';
    }).join('') + '</div>';
    set('acts', '.cf-actions', acts);
    // main
    var n = s.hand.length;
    var hand = s.hand.map(function (c, i) {
      var ok = s.playable.indexOf(c.id) >= 0;
      return cardHTML(c, (ok ? 'ok' : (s.myTurn ? 'no' : '')) + (c.id === s.drawn ? ' drawn' : ''));
    }).join('');
    var handEl = view.q('.cf-hand');
    handEl.style.setProperty('--n', n);
    handEl.classList.toggle('many', n > 7);
    handEl.classList.toggle('lots', n > 12);
    set('hand', '.cf-hand', hand);
    // événements
    if (s.ev !== view.lastEv) {
      if (view.lastEv >= 0) {
        var p = view.q('.cf-pile .cf-card'); if (p) p.classList.add('pop');
        var map = { play: 'play', wild: 'play', plus: 'bad', rev: 'whoosh', skip: 'whoosh', draw: 'draw', caught: 'alert', last: 'ding', win: 'win', pass: 'tap' };
        if (map[s.evType]) ctx.sfx(map[s.evType]);
      }
      view.lastEv = s.ev;
    }
    if (s.myTurn && !view.wasMine) { ctx.vibrate(40); ctx.sfx('turn'); }
    view.wasMine = s.myTurn;
  }
  function colorHex(c) { return { fr: '#E8336D', ma: '#FF9F1C', me: '#19B9A5', la: '#7B61FF' }[c] || '#fff'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function unmount() { if (view) { view.el.removeEventListener('click', onClick); view.el.innerHTML = ''; } view = null; }

  Core.registerGame({
    id: 'cards', n: 'Couleurs folles', calm: true,
    desc: 'Pose une carte de la même couleur ou de la même valeur. Videz vos mains ! Appuie sur « Dernière ! » quand il te reste une carte, sinon gare au « Pris ! ».',
    min: 2, max: 8, orient: 'portrait',
    icon: '<svg viewBox="0 0 64 64"><rect x="10" y="12" width="26" height="38" rx="5" transform="rotate(-14 23 31)" fill="#E8336D" stroke="#1E1A3A" stroke-width="3"/><rect x="26" y="10" width="26" height="38" rx="5" transform="rotate(10 39 29)" fill="#19B9A5" stroke="#1E1A3A" stroke-width="3"/><circle cx="39" cy="29" r="7" fill="#FFF4E0"/></svg>',
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave,
    snapshot: snapshot, bot: bot, botLevels: true, mount: mount, render: render, unmount: unmount,
    _test: { makeDeck: makeDeck, canPlay: canPlay }
  });
})(typeof window !== 'undefined' ? window : globalThis);
