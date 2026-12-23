/* Fête de poche — affichage du mode « Plateau » (DOM). La logique est dans plateau.js (hôte).
 *   BoardUI.mount(el, api)   api = { me, player(pid), avatar(pid,size), skinSVG(skin,color,size,hat), send(msg), sfx(n), vibrate(ms), nextName(), isScreen() }
 *   BoardUI.render(snap)     snapshot Plateau.snapshot reçu (~10 Hz)
 *   BoardUI.unmount()
 * Plateau en 3D (board3d.js) si WebGL est disponible ; sinon (ou si three.js ne se charge pas) plateau 2D ci-dessous.
 * `?board2d=1` force le plateau 2D.
 */
(function (global) {
  'use strict';
  var INK = '#1E1A3A';
  var el = null, api = null, last = null, lay = null, mapId = null, lastMsg = 0, useItem = false, prevPos = {}, prevCoins = {};
  var SPACE = {
    s: { fill: '#FFF4E0', ico: '' }, b: { fill: '#3A86FF', ico: '+' }, r: { fill: '#FF5D5D', ico: '−' },
    e: { fill: '#2EE6A8', ico: '?' }, c: { fill: '#FFD23F', ico: '🎁' }, w: { fill: '#9B5DE5', ico: '🌀' }
  };
  var MAPART = {
    bonbons: { sky: '#6FD6E8', sky2: '#3FB4D6', land: '#FFC6DE', land2: '#FF9CC6', road: '#FFF4E0' },
    foraine: { sky: '#8FD16A', sky2: '#5FB04A', land: '#B9E68F', land2: '#8FD16A', road: '#F6E3B4' },
    lune: { sky: '#241C4E', sky2: '#120E2C', land: '#B8B5CC', land2: '#8E8AA8', road: '#E6E3F2' }
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nameOf(pid) { var p = api.player(pid); return p ? p.name : '?'; }
  function starPath(cx, cy, r) {
    var d = '';
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2); }
    return d + 'Z';
  }
  function decoSVG(id) {
    var h = '', i, rng = (function () { var a = id.length * 977; return function () { a = (a * 9301 + 49297) % 233280; return a / 233280; }; })();
    if (id === 'lune') {
      for (i = 0; i < 40; i++) h += '<circle cx="' + (rng() * 100).toFixed(1) + '" cy="' + (rng() * 100).toFixed(1) + '" r="' + (0.2 + rng() * 0.5).toFixed(2) + '" fill="#fff" opacity="' + (0.4 + rng() * 0.6).toFixed(2) + '"/>';
      h += '<path d="M8 96 Q50 70 92 96 L100 100 L0 100 Z" fill="#8E8AA8" stroke="' + INK + '" stroke-width=".8"/>';
      h += '<circle cx="86" cy="12" r="7" fill="#7FD8FF" stroke="' + INK + '" stroke-width=".8"/><path d="M81 10 q4 -3 8 1 q-2 4 -6 3z" fill="#5BC46A"/>';
      [[50, 50, 9], [24, 30, 3], [74, 72, 4], [30, 74, 2.5]].forEach(function (c) { h += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="#9E9AB8" stroke="' + INK + '" stroke-width=".6"/>'; });
      h += '<g transform="translate(50 46)"><path d="M-3 6 L0 -8 L3 6 Z" fill="#fff" stroke="' + INK + '" stroke-width=".7"/><path d="M-3 6 L-5 9 L-2 7 M3 6 L5 9 L2 7" fill="#FF5D5D" stroke="' + INK + '" stroke-width=".5"/><circle cx="0" cy="-1" r="1.2" fill="#7FD8FF" stroke="' + INK + '" stroke-width=".4"/></g>';
    } else if (id === 'foraine') {
      h += '<g transform="translate(50 47)"><circle r="11" fill="none" stroke="' + INK + '" stroke-width="1.2"/><circle r="11" fill="none" stroke="#FF4F9A" stroke-width=".6"/>';
      for (i = 0; i < 8; i++) { var a = i * Math.PI / 4; h += '<line x1="0" y1="0" x2="' + (11 * Math.cos(a)).toFixed(2) + '" y2="' + (11 * Math.sin(a)).toFixed(2) + '" stroke="' + INK + '" stroke-width=".5"/><rect x="' + (11 * Math.cos(a) - 1.6).toFixed(2) + '" y="' + (11 * Math.sin(a) - 1).toFixed(2) + '" width="3.2" height="2.6" rx=".6" fill="' + ['#FFD23F', '#3A86FF', '#FF5D5D', '#2EE6A8'][i % 4] + '" stroke="' + INK + '" stroke-width=".4"/>'; }
      h += '<path d="M-4 16 L0 0 L4 16" fill="none" stroke="' + INK + '" stroke-width="1"/></g>';
      [[28, 28], [72, 70]].forEach(function (t) { h += '<g transform="translate(' + t[0] + ' ' + t[1] + ')"><path d="M-6 4 L0 -5 L6 4 Z" fill="#FF5D5D" stroke="' + INK + '" stroke-width=".7"/><path d="M-2 4 L0 -5 L2 4" fill="#fff"/><rect x="-5" y="4" width="10" height="5" fill="#FFF4E0" stroke="' + INK + '" stroke-width=".7"/></g>'; });
      for (i = 0; i < 9; i++) h += '<circle cx="' + (rng() * 100).toFixed(1) + '" cy="' + (rng() * 100).toFixed(1) + '" r="1" fill="#fff" opacity=".5"/>';
    } else {
      for (i = 0; i < 14; i++) h += '<path d="M' + (rng() * 100).toFixed(1) + ' ' + (rng() * 100).toFixed(1) + ' q2 -1.5 4 0 q2 1.5 4 0" fill="none" stroke="#fff" stroke-width=".6" opacity=".6"/>';
      h += '<g transform="translate(50 50)"><ellipse rx="12" ry="8" fill="#FFE3EF" stroke="' + INK + '" stroke-width=".8"/>';
      h += '<rect x="-1" y="-14" width="2" height="12" fill="#fff" stroke="' + INK + '" stroke-width=".6"/><circle cx="0" cy="-15" r="5" fill="#FF4F9A" stroke="' + INK + '" stroke-width=".8"/><path d="M-3 -16 q3 -3 6 0" fill="none" stroke="#fff" stroke-width=".8"/>';
      h += '<g transform="translate(-7 2)"><rect x="-2.5" y="-2" width="5" height="4" rx="1" fill="#2EE6A8" stroke="' + INK + '" stroke-width=".5"/><path d="M-2.5 0 L-4.5 -1.5 V1.5 Z M2.5 0 L4.5 -1.5 V1.5 Z" fill="#2EE6A8" stroke="' + INK + '" stroke-width=".5"/></g>';
      h += '<g transform="translate(7 2)"><circle r="2.6" fill="#FFD23F" stroke="' + INK + '" stroke-width=".5"/><path d="M-1.5 -1 L1.5 1 M1.5 -1 L-1.5 1" stroke="#FF5D5D" stroke-width=".5"/></g></g>';
    }
    return h;
  }
  function landPath(pts) {
    // contour de l'île / du terrain : la boucle des cases, élargie
    var cx = 50, cy = 50, d = '';
    pts.forEach(function (p, i) { var dx = p.x - cx, dy = p.y - cy, l = Math.sqrt(dx * dx + dy * dy) || 1, k = (l + 8) / l; d += (i ? 'L' : 'M') + (cx + dx * k).toFixed(1) + ' ' + (cy + dy * k).toFixed(1); });
    return d + 'Z';
  }
  function buildBoard(id) {
    var P = global.Plateau, art = MAPART[id] || MAPART.bonbons;
    lay = P.layout(id); var sp = P.spaces(id);
    var road = lay.map(function (p, i) { return (i ? 'L' : 'M') + p.x + ' ' + p.y; }).join('') + 'Z';
    var h = '<svg class="bd-svg" viewBox="-4 -4 108 108" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Plateau">' +
      '<defs><radialGradient id="bdsky" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="' + art.sky + '"/><stop offset="1" stop-color="' + art.sky2 + '"/></radialGradient>' +
      '<radialGradient id="bdglow"><stop offset="0" stop-color="#FFE680" stop-opacity=".95"/><stop offset="1" stop-color="#FFE680" stop-opacity="0"/></radialGradient></defs>' +
      '<rect x="-4" y="-4" width="108" height="108" rx="6" fill="url(#bdsky)"/>' +
      '<path d="' + landPath(lay) + '" fill="' + art.land + '" stroke="' + INK + '" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<path d="' + landPath(lay.map(function (p) { return { x: 50 + (p.x - 50) * 0.55, y: 50 + (p.y - 50) * 0.55 }; })) + '" fill="' + art.land2 + '" opacity=".55"/>' +
      decoSVG(id) +
      '<path d="' + road + '" fill="none" stroke="' + INK + '" stroke-width="4.6" stroke-linejoin="round"/>' +
      '<path d="' + road + '" fill="none" stroke="' + art.road + '" stroke-width="3" stroke-linejoin="round" stroke-dasharray="1.2 1.6"/>';
    lay.forEach(function (p, i) {
      var t = SPACE[sp[i]] || SPACE.b;
      h += '<g class="bd-sp t-' + sp[i] + '" transform="translate(' + p.x + ' ' + p.y + ')"><circle r="3.4" fill="' + t.fill + '" stroke="' + INK + '" stroke-width=".9"/>' +
        (sp[i] === 's' ? '<path d="M-2 -1.6 H2 V1.6 H-2 Z" fill="none" stroke="' + INK + '" stroke-width=".5"/><path d="M-2 -1.6 H0 V0 H-2 Z M0 0 H2 V1.6 H0 Z" fill="' + INK + '"/>' :
          sp[i] === 'c' ? '<rect x="-1.9" y="-1.1" width="3.8" height="3" rx=".4" fill="#FF4F9A" stroke="' + INK + '" stroke-width=".45"/><rect x="-2.2" y="-1.9" width="4.4" height="1.1" rx=".3" fill="#FF4F9A" stroke="' + INK + '" stroke-width=".45"/><path d="M0 -1.9 V1.9" stroke="#FFF4E0" stroke-width=".6"/><path d="M0 -1.9 q-1.6 -1.6 -1.8 -.2 M0 -1.9 q1.6 -1.6 1.8 -.2" fill="none" stroke="' + INK + '" stroke-width=".4"/>' :
          sp[i] === 'w' ? '<path d="M0 0 m-.3 0 a.6 .6 0 1 1 .9 .4 a1.3 1.3 0 1 1 -1.9 -1 a2 2 0 1 1 2.6 2.1" fill="none" stroke="#fff" stroke-width=".55" stroke-linecap="round"/>' :
          '<text y="1.35" text-anchor="middle" class="bd-ico">' + t.ico + '</text>') + '</g>';
    });
    h += '<g class="bd-star" id="bd-star"><circle r="9" fill="url(#bdglow)"/><path d="' + starPath(0, -1, 4.6) + '" fill="#FFD23F" stroke="' + INK + '" stroke-width=".9" stroke-linejoin="round"/></g>';
    h += '<g id="bd-toks"></g></svg>';
    return h;
  }
  function pips(n) {
    var P = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] }[n] || [];
    return '<svg viewBox="0 0 100 100" class="die-svg"><rect x="6" y="6" width="88" height="88" rx="20" fill="#fff" stroke="' + INK + '" stroke-width="7"/>' + P.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="9" fill="' + INK + '"/>'; }).join('') + '</svg>';
  }

  var BoardUI = {}, mode = null, root3 = null, last3 = null;
  BoardUI.mount = function (root, a) {
    var B3 = global.Board3D;
    if (B3 && B3.supported()) {
      mode = '3d'; root3 = root; last3 = null;
      B3.mount(root, a, function () { // la 3D n'a pas pu démarrer : plateau 2D
        mode = '2d'; mount2D(root, a); if (last3) render2D(last3);
      });
      return;
    }
    mode = '2d'; mount2D(root, a);
  };
  BoardUI.render = function (snap) {
    if (mode === '3d') { last3 = snap; global.Board3D.render(snap); } else render2D(snap);
  };
  BoardUI.unmount = function () {
    if (mode === '3d') global.Board3D.unmount(); else unmount2D();
    mode = null; root3 = null; last3 = null;
  };
  function mount2D(root, a) {
    api = a; el = root; last = null; mapId = null; lastMsg = 0; useItem = false; prevPos = {}; prevCoins = {};
    el.innerHTML = '<div class="bd-wrap">' +
      '<div class="bd-top"><span class="bd-chip" id="bd-turn"></span><span class="bd-chip next" id="bd-next"></span><span class="bd-chip cost" id="bd-cost"></span></div>' +
      '<div class="bd-main"><div class="bd-board" id="bd-board"></div><div class="bd-feed" id="bd-feed" aria-live="polite"></div></div>' +
      '<div class="bd-side"><div class="bd-me panel" id="bd-me"></div><ol class="bd-rank" id="bd-rank"></ol></div>' +
      '</div>';
    el.addEventListener('click', onClick);
  }
  function onClick(e) {
    var b = e.target.closest('[data-bd]'); if (!b || !last) return;
    if (b.dataset.bd === 'roll') {
      api.send({ _b: { a: 'roll', use: useItem } }); api.sfx('draw'); api.vibrate(30);
      b.disabled = true;
    } else if (b.dataset.bd === 'item') { useItem = !useItem; api.sfx('tap'); renderMe(last); }
  }
  function unmount2D() { if (el) { el.removeEventListener('click', onClick); el.innerHTML = ''; } el = null; api = null; last = null; }

  function fmt(m) {
    return esc(m.txt).replace('{p}', '<b>' + esc(m.pid ? nameOf(m.pid) : '') + '</b>').replace('{o}', '<b>' + esc(m.o ? nameOf(m.o) : '') + '</b>');
  }
  function order(snap) {
    return Object.keys(snap.pl).sort(function (x, y) { var X = snap.pl[x], Y = snap.pl[y]; return (Y.s - X.s) || (Y.c - X.c); });
  }
  function renderMe(snap) {
    var me = snap.pl[api.me], box = el.querySelector('#bd-me');
    if (!me) {
      var txt = api.isScreen && api.isScreen() ? '📺 Grand écran : chacun lance son dé sur son téléphone !' : '👀 Tu regardes le plateau. Tu joueras à la prochaine partie !';
      if (box._h !== txt) { box._h = txt; box.innerHTML = '<p class="bd-spec">' + txt + '</p>'; }
      return;
    }
    var P = global.Plateau, it = me.it ? P.ITEMS[me.it] : null, h = '';
    h += '<div class="bd-stats">' + api.avatar(api.me, 46) + '<span class="st coin">🪙 <b>' + me.c + '</b></span><span class="st star">⭐ <b>' + me.s + '</b></span>' +
      '<span class="st item' + (it ? '' : ' none') + '">' + (it ? it.ico + ' ' + esc(it.n) : 'Pas d’objet') + '</span></div>';
    if (snap.ph === 'roll') {
      if (!me.r) {
        h += (it ? '<button class="bd-use' + (useItem ? ' on' : '') + '" data-bd="item" aria-pressed="' + useItem + '">' + (useItem ? '✅ ' : '') + 'Utiliser ' + it.ico + ' ' + esc(it.n) + ' <small>(' + esc(it.desc) + ')</small></button>' : '') +
          '<button class="btn big pink bd-roll" data-bd="roll"><span class="die-ico">' + pips(5) + '</span>Lancer le dé !</button>' +
          '<p class="bd-left">' + snap.left + ' s</p>';
      } else {
        h += '<div class="bd-dice">' + pips(me.r) + (me.r2 ? pips(me.r2) : '') +
          '<span class="bd-tot">' + (me.r + me.r2) + (me.u ? ' <small>+ objet</small>' : '') + '</span></div>';
        var wait = Object.keys(snap.pl).filter(function (p) { return !snap.pl[p].r; }).length;
        h += '<p class="bd-wait">' + (wait ? 'On attend ' + wait + ' joueur' + (wait > 1 ? 's' : '') + '…' : 'C’est parti !') + '</p>';
      }
    } else if (snap.ph === 'move') {
      h += '<p class="bd-wait">' + (snap.cur ? (snap.cur === api.me ? '<b>À toi d’avancer !</b>' : 'Au tour de <b>' + esc(nameOf(snap.cur)) + '</b>') : 'Déplacements…') + '</p>';
    } else h += '<p class="bd-wait">Place au mini-jeu !</p>';
    if (box._h !== h) { box._h = h; box.innerHTML = h; }
  }

  function render2D(snap) {
    if (!el || !snap || !global.Plateau) return;
    var prev = last; last = snap;
    if (mapId !== snap.map) { mapId = snap.map; el.querySelector('#bd-board').innerHTML = buildBoard(snap.map); el.dataset.map = snap.map; }
    el.querySelector('#bd-turn').textContent = 'Tour ' + snap.turn + '/' + snap.turns;
    var nx = api.nextName ? api.nextName() : ''; el.querySelector('#bd-next').textContent = nx ? 'Ensuite : ' + nx : '';
    el.querySelector('#bd-cost').textContent = '⭐ = ' + snap.cost + ' 🪙';
    // étoile
    var sp = lay[snap.star], st = el.querySelector('#bd-star');
    if (sp && st) st.setAttribute('style', 'transform: translate(' + sp.x + 'px,' + (sp.y - 5.5) + 'px)');
    // pions (plusieurs sur une case : petit cercle)
    var groups = {}; Object.keys(snap.pl).forEach(function (pid) { var p = snap.pl[pid].p; (groups[p] = groups[p] || []).push(pid); });
    var toks = el.querySelector('#bd-toks'), have = {};
    toks.querySelectorAll('[data-pid]').forEach(function (g) { have[g.dataset.pid] = g; });
    Object.keys(snap.pl).forEach(function (pid) {
      var p = snap.pl[pid], g = have[pid], grp = groups[p.p], k = grp.indexOf(pid), n = grp.length;
      var base = lay[p.p], ox = n > 1 ? Math.cos(k / n * Math.PI * 2) * 3 : 0, oy = n > 1 ? Math.sin(k / n * Math.PI * 2) * 2.2 : 0;
      if (!g) {
        var pl = api.player(pid) || { skin: 'robot', color: '#999' };
        g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('data-pid', pid); g.setAttribute('class', 'bd-tok');
        g.innerHTML = '<g class="bd-tok-in"><ellipse cy="3.6" rx="3.4" ry="1.1" fill="rgba(0,0,0,.25)"/><g transform="translate(-4.6 -7.4)">' + api.skinSVG(pl.skin, pl.color, 9.2, pl.hat).replace('<svg ', '<svg x="0" y="0" ') + '</g>' +
          (pid === api.me ? '<path d="M0 -10.5 L-1.6 -12.8 H1.6 Z" fill="#FFD23F" stroke="' + INK + '" stroke-width=".5"/>' : '') + '</g>';
        toks.appendChild(g); have[pid] = g;
      }
      g.setAttribute('style', 'transform: translate(' + (base.x + ox).toFixed(2) + 'px,' + (base.y + oy - 1).toFixed(2) + 'px)');
      g.classList.toggle('cur', snap.cur === pid);
      g.classList.toggle('me', pid === api.me);
      if (prevPos[pid] !== undefined && prevPos[pid] !== p.p && snap.ph === 'move') { g.classList.remove('hop'); g.getBoundingClientRect(); g.classList.add('hop'); if (snap.cur === pid) api.sfx('tick'); }
      prevPos[pid] = p.p;
      if (prevCoins[pid] !== undefined && prevCoins[pid] !== p.c && pid === api.me) api.sfx(p.c > prevCoins[pid] ? 'play' : 'bad');
      prevCoins[pid] = p.c;
    });
    Object.keys(have).forEach(function (pid) { if (!snap.pl[pid]) have[pid].remove(); });
    // le pion qui bouge passe au premier plan
    if (snap.cur && have[snap.cur] && toks.lastChild !== have[snap.cur]) toks.appendChild(have[snap.cur]);
    // messages
    var feed = el.querySelector('#bd-feed'), newest = snap.msgs.length ? snap.msgs[snap.msgs.length - 1] : null;
    if (newest && newest.id !== lastMsg) {
      lastMsg = newest.id;
      feed.innerHTML = '<div class="bd-msg' + (newest.fx === 'star' ? ' star' : '') + '"><span class="ico">' + esc(newest.ico) + '</span><span>' + fmt(newest) + '</span></div>';
      if (newest.fx === 'star') { api.sfx('fanfare'); api.vibrate([40, 40, 80]); }
      else if (prev) api.sfx('turn');
    }
    renderMe(snap);
    // classement
    var rows = order(snap).map(function (pid, i) {
      var p = snap.pl[pid], it = p.it ? global.Plateau.ITEMS[p.it] : null;
      var dice = snap.ph === 'roll' ? (p.r ? '<span class="rd">🎲 ' + (p.r + p.r2) + '</span>' : '<span class="rd wait">…</span>') : '';
      return '<li class="' + (pid === api.me ? 'me' : '') + (snap.cur === pid ? ' cur' : '') + '"><span class="rk">' + (i + 1) + '</span>' + api.avatar(pid, 30) +
        '<span class="nm">' + esc(nameOf(pid)) + '</span>' + dice + (it ? '<span class="it" title="' + esc(it.n) + '">' + it.ico + '</span>' : '') +
        '<span class="sc">⭐' + p.s + '</span><span class="sc c">🪙' + p.c + '</span></li>';
    }).join('');
    var rk = el.querySelector('#bd-rank'); if (rk.innerHTML !== rows) rk.innerHTML = rows;
  }
  BoardUI.pips = pips;
  global.BoardUI = BoardUI;
})(typeof window !== 'undefined' ? window : globalThis);
