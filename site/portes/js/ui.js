/* Mille Portes — interface (DOM, rendu, entrées, sons, sauvegarde). */
(function () {
  'use strict';
  var L = window.PortesLogic, R = window.PortesRooms, A = window.PortesArt;
  var SAVE_KEY = 'portes.save.v1', META_KEY = 'portes.meta.v1';
  var meta, st, cellPx = 56, animating = false, screen = 'title', prevScreen = 'title';
  var seenCells = {}, lastHub = '', cellKey = [], showLabels = false, showNames = false, sheetOpen = false;
  var ui = { lockDial: [1, 1, 1], sealDial: [0, 0, 0, 0], sealMsg: '', melIn: [], melPlaying: false, carnetTab: 'rooms' };
  var HOVER = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : false;

  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function svg(name, cls) { return A.glyph(name, cls); }
  function reduced() { return meta && meta.settings.reduced; }

  /* ================= stockage ================= */
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) { /* rien */ } }
  function loadAll() {
    var m = null, s = null;
    try { m = JSON.parse(lsGet(META_KEY)); } catch (e) { m = null; }
    meta = L.migrateMeta(m);
    try { s = JSON.parse(lsGet(SAVE_KEY)); } catch (e) { s = null; }
    st = L.validState(s) ? s : null;
  }
  function save() {
    lsSet(META_KEY, JSON.stringify(meta));
    if (st) lsSet(SAVE_KEY, JSON.stringify(st)); else lsDel(SAVE_KEY);
    var sum = L.summary(meta);
    if (sum !== lastHub) {
      lastHub = sum;
      try { if (window.Hub && window.Hub.progress) window.Hub.progress('portes', sum); } catch (e) { /* hub absent */ }
    }
  }

  /* ================= sons ================= */
  var Snd = (function () {
    var ctx = null, master = null, amb = null;
    function ensure() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch (e) { return null; }
        master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(f, dur, type, vol, delay, slide) {
      if (!meta.settings.sound || !ensure()) return;
      var t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
    }
    function noise(dur, vol, freq, delay) {
      if (!meta.settings.sound || !ensure()) return;
      var t = ctx.currentTime + (delay || 0), n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq || 900; g.gain.value = vol || 0.2;
      s.connect(f); f.connect(g); g.connect(master); s.start(t);
    }
    var BELLS = [392, 494, 587, 698];
    function play(name, arg) {
      switch (name) {
        case 'step': noise(0.06, 0.25, 500 + Math.random() * 300); break;
        case 'door': tone(140, 0.45, 'sawtooth', 0.05, 0, 90); noise(0.3, 0.12, 300); break;
        case 'draft': tone(660, 0.5, 'sine', 0.12); tone(990, 0.6, 'sine', 0.08, 0.06); break;
        case 'place': tone(110, 0.25, 'triangle', 0.25, 0, 60); noise(0.12, 0.2, 200); break;
        case 'coin': tone(1320, 0.12, 'square', 0.05); tone(1760, 0.2, 'square', 0.05, 0.07); break;
        case 'error': tone(120, 0.2, 'square', 0.08); break;
        case 'unlock': noise(0.05, 0.3, 2500); noise(0.05, 0.3, 1800, 0.12); tone(880, 0.2, 'triangle', 0.08, 0.15); break;
        case 'click': noise(0.03, 0.3, 3000); break;
        case 'swipe': noise(0.05, 0.12, 1800); break;
        case 'lever': noise(0.08, 0.3, 700); tone(220, 0.1, 'square', 0.04); break;
        case 'bell': tone(BELLS[arg], 0.9, 'sine', 0.22); tone(BELLS[arg] * 2.01, 0.5, 'sine', 0.06); break;
        case 'good': [523, 659, 784].forEach(function (f, i) { tone(f, 0.4, 'triangle', 0.12, i * 0.09); }); break;
        case 'win': [392, 523, 659, 784, 1046].forEach(function (f, i) { tone(f, 1.2, 'sine', 0.14, i * 0.15); }); break;
        case 'bad': tone(200, 0.4, 'sawtooth', 0.06, 0, 120); break;
      }
    }
    function ambient(on) {
      if (!on) { if (amb) { try { amb.g.gain.setTargetAtTime(0, ctx.currentTime, 0.5); var a = amb; setTimeout(function () { a.o.forEach(function (o) { o.stop(); }); }, 1500); } catch (e) { /* rien */ } amb = null; } return; }
      if (amb || !ensure()) return;
      var g = ctx.createGain(); g.gain.value = 0; g.connect(master);
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.connect(g);
      var os = [55, 82.4, 110.3].map(function (fr, i) { var o = ctx.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = fr; o.connect(f); o.start(); return o; });
      var lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.025; lfo.connect(lg); lg.connect(g.gain); lfo.start(); os.push(lfo);
      g.gain.setTargetAtTime(0.05, ctx.currentTime, 2);
      amb = { g: g, o: os };
    }
    return { play: play, ambient: ambient, ensure: ensure };
  })();
  function sfx(n, a) { try { Snd.play(n, a); } catch (e) { /* audio indisponible */ } }
  function syncAmbient() { try { Snd.ambient(meta.settings.sound && meta.settings.ambient && screen === 'game'); } catch (e) { /* rien */ } }
  function buzz(ms) { try { if (navigator.vibrate && !reduced() && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms); } catch (e) { /* rien */ } }

  /* ================= écrans ================= */
  function showScreen(name) {
    if (name !== 'carnet') prevScreen = name;
    screen = name;
    ['title', 'game', 'end', 'carnet'].forEach(function (n) { $('#s-' + n).classList.toggle('active', n === name); });
    if (name === 'game') { layout(); render(); }
    if (name === 'title') updateTitle();
    syncAmbient();
  }
  function updateTitle() {
    var inProgress = st && !st.over;
    $('#b-continue').style.display = inProgress ? '' : 'none';
    $('#b-continue').innerHTML = 'Continuer' + (inProgress ? '<small>Jour ' + st.day + ' · ' + st.res.steps + ' pas</small>' : '');
    $('#b-newday').textContent = meta.days === 0 ? 'Entrer dans le manoir' : 'Nouveau jour';
    $('#b-newday').classList.toggle('btn-main', !inProgress);
    $('#title-progress').textContent = meta.days ? L.summary(meta) : 'Aucune visite pour l’instant';
  }

  /* ================= toasts ================= */
  function toast(text, kind) {
    var box = $('#toasts');
    while (box.children.length > 3) box.removeChild(box.firstChild);
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    var ic = kind === 'clue' ? 'eye' : kind === 'gold' ? 'star' : kind === 'bad' ? 'hand' : 'candle';
    el.innerHTML = svg(ic, 'tic') + '<span>' + esc(text) + '</span>';
    box.appendChild(el);
    var life = kind === 'clue' ? 6500 : 2800;
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 420); }, life);
  }
  function toastEvents(evs) {
    (evs || []).forEach(function (e, i) {
      var k = '';
      if (/^INDICE/.test(e)) k = 'clue';
      else if (/découverte|débloqué|résolue|Objet trouvé|Note ajoutée/.test(e)) k = 'gold';
      else if (/^-\d|Mauvaise|bloque|se taisent|Fausse/.test(e)) k = 'bad';
      if (/^Vous entrez/.test(e)) return;
      setTimeout(function () { toast(e, k); }, i * 160);
    });
    if ((evs || []).some(function (e) { return /^INDICE/.test(e); })) sfx('win');
  }

  /* ================= mise en page ================= */
  function layout() {
    var wrap = $('#board-wrap');
    if (!wrap || !wrap.clientWidth) return;
    var cs = window.getComputedStyle(wrap);
    var w = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var h = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var c = Math.floor(Math.min(w / 5, (h - 24) / 9, h / 9.42));
    c = Math.max(30, Math.min(c, 112));
    var labels = (w - 5 * c) / 2 >= 26;
    if (!labels) { c = Math.floor(Math.min((w - 4) / 5, (h - 24) / 9, h / 9.42)); c = Math.max(30, Math.min(c, 112)); }
    var names = c >= 86;
    if (labels !== showLabels || names !== showNames || c !== cellPx) cellKey = [];
    showLabels = labels; showNames = names;
    cellPx = c;
    document.documentElement.style.setProperty('--cell', c + 'px');
    var fr = $('#board-frame');
    fr.classList.toggle('labels', labels);
    fr.classList.toggle('names', names);
    fr.classList.toggle('tiny', c < 54);
    if (st) renderBoard();
    placeToken(false);
    sheetShift();
  }
  var rzT = null;
  window.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(function () { if (screen === 'game') layout(); }, 60); });

  /* ================= rendu ================= */
  function render() {
    if (!st) return;
    renderHUD(); renderBoard(); renderPanel(); placeToken(true);
  }

  var RES_DEF = [['steps', 'pas'], ['keys', 'clés'], ['gems', 'gemmes'], ['gold', 'or'], ['dice', 'dés']];
  var lastRes = {};
  function renderHUD() {
    $('#hud-day').innerHTML = '<span class="d-lab">Jour</span><span class="d-num">' + st.day + '</span>';
    var box = $('#hud-res');
    if (!box.children.length) {
      box.innerHTML = RES_DEF.map(function (d) {
        return '<div class="res r-' + d[0] + '" title="' + d[1] + '" aria-label="' + d[1] + '">' + A.res(d[0]) + '<b></b>' + (d[0] === 'steps' ? '<i class="bar"><i></i></i>' : '') + '</div>';
      }).join('');
    }
    RES_DEF.forEach(function (d) {
      var k = d[0], el = box.querySelector('.r-' + k), v = st.res[k];
      el.querySelector('b').textContent = v;
      el.setAttribute('aria-label', v + ' ' + d[1]);
      if (k === 'steps') {
        el.classList.toggle('low', v <= 8);
        var max = Math.max(st.stats.startSteps || 50, v);
        el.querySelector('.bar i').style.width = Math.round(100 * v / max) + '%';
      }
      if (lastRes[k] !== undefined && lastRes[k] !== v) {
        var diff = v - lastRes[k], f = document.createElement('span');
        f.className = 'float ' + (diff > 0 ? 'up' : 'down');
        f.textContent = (diff > 0 ? '+' : '') + diff;
        el.appendChild(f);
        el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
        setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1200);
      }
    });
    lastRes = Object.assign({}, st.res);
  }

  function roomKinds(x, y) { return L.exits(st, x, y); }

  function boardCells() {
    var b = $('#board');
    if (b.children.length !== L.W * L.H) {
      var h = '';
      for (var y = 0; y < L.H; y++) for (var x = 0; x < L.W; x++) h += '<div class="cell" data-x="' + x + '" data-y="' + y + '"></div>';
      b.innerHTML = h; cellKey = [];
    }
    return b.children;
  }
  function renderBoard() {
    var cells = boardCells();
    var fr = L.frontier(st), byTarget = {};
    fr.forEach(function (f) { var k = f.tx + ',' + f.ty; (byTarget[k] = byTarget[k] || []).push(f); });
    for (var y = 0; y < L.H; y++) for (var x = 0; x < L.W; x++) {
      var i = y * L.W + x, c = L.get(st, x, y), k = x + ',' + y, cls = 'cell', key, inner = '';
      var lab = showLabels && x === 0 ? '<span class="rowlab">' + L.depthOf(y) + '</span>' : '';
      var isGoal = x === L.GOAL.x && y === L.GOAL.y;
      if (c) {
        var r = L.room(c.id), kinds = roomKinds(x, y), here = x === st.pos.x && y === st.pos.y;
        var fresh = seenCells[k] !== c.id;
        var pz = c.puzzle ? (c.puzzle.solved ? 's' : c.puzzle.failed ? 'f' : 'p') : '';
        key = 'R' + c.id + c.rot + kinds.join('') + (here ? 'H' : '') + pz + showNames + showLabels;
        cls += ' has-room' + (here ? ' is-here' : '') + (isGoal ? ' goal-room' : '');
        if (key !== cellKey[i]) {
          inner = lab + '<div class="room cat-' + r.cat + (fresh ? ' fresh' : '') + (here ? ' here' : '') + '">' +
            A.tile(c.id, c.doors, kinds, { here: here }) +
            (showNames ? '<div class="rname">' + esc(r.name) + '</div>' : '') +
            (pz === 'p' ? '<span class="badge q" title="Énigme">?</span>' : pz === 's' ? '<span class="badge ok" title="Énigme résolue">✓</span>' : '') +
            '</div>';
        }
        seenCells[k] = c.id;
      } else {
        delete seenCells[k];
        var t = byTarget[k];
        key = 'E';
        if (t) {
          var near = t.some(function (f) { return f.x === st.pos.x && f.y === st.pos.y; });
          var allLocked = t.every(function (f) { return f.kind === 'locked'; });
          cls += ' target' + (near ? ' near' : '') + (allLocked ? ' locked' : '');
          key += 'T' + near + allLocked + t.map(function (f) { return f.d + f.kind; }).join('');
          inner += '<div class="ghost-room"></div>';
          t.forEach(function (f) {
            var s = L.opp(f.d), lk = f.kind === 'locked';
            inner += '<span class="spill-in s' + s + (lk ? ' locked' : '') + '"></span><span class="tdoor s' + s + (lk ? ' locked' : '') + '">' + svg(lk ? 'lock' : 'arch') + '</span>';
          });
        } else cls += ' fog';
        if (isGoal) {
          cls += ' ghost';
          key += 'G';
          inner += '<div class="ghost-in">' + svg('seal') + '<span>Le Seuil</span></div>';
        }
        key += showLabels;
        inner = lab + inner;
      }
      var el = cells[i];
      if (el.className !== cls) el.className = cls;
      if (key !== cellKey[i]) { el.innerHTML = inner; cellKey[i] = key; }
    }
  }

  function tokenXY(x, y) { return 'translate(' + (x * cellPx) + 'px,' + (y * cellPx) + 'px)'; }
  function placeToken(animated) {
    var tok = $('#token');
    if (!tok || !st) return;
    if (!animated) tok.style.transition = 'none';
    tok.style.transform = tokenXY(st.pos.x, st.pos.y);
    if (!animated) { void tok.offsetWidth; tok.style.transition = ''; }
  }
  function animatePath(path, cb) {
    var tok = $('#token');
    clearPreview();
    if (!path || !path.length || reduced()) { if (cb) cb(); return; }
    animating = true;
    tok.classList.add('walk');
    var i = 0, px = null;
    (function stepAnim() {
      if (i >= path.length) { animating = false; tok.classList.remove('walk'); if (cb) cb(); return; }
      var p = path[i++];
      var prev = i > 1 ? path[i - 2] : px;
      if (prev && p.x !== prev.x) tok.classList.toggle('flip', p.x < prev.x);
      tok.style.transform = tokenXY(p.x, p.y);
      sfx('step');
      setTimeout(stepAnim, 190);
    })();
  }

  /* aperçu de trajet (souris) */
  function clearPreview() { var l = $('#path-layer'); if (l && l.innerHTML) l.innerHTML = ''; }
  function showPreview(x, y) {
    if (!st || st.over || st.draft || animating) { clearPreview(); return; }
    var c = L.get(st, x, y), path = null, cost = 0, label = '';
    if (c) {
      if (x === st.pos.x && y === st.pos.y) { clearPreview(); return; }
      var p = L.pathTo(st, x, y);
      if (!p) { clearPreview(); return; }
      path = p.path; cost = p.cost; label = cost + ' pas';
    } else {
      var cands = L.frontier(st).filter(function (f) { return f.tx === x && f.ty === y; });
      if (!cands.length) { clearPreview(); return; }
      cands.sort(function (a, b) { return a.cost - b.cost; });
      var f = cands[0];
      var pp = (f.x === st.pos.x && f.y === st.pos.y) ? { path: [], cost: 0 } : L.pathTo(st, f.x, f.y);
      if (!pp) { clearPreview(); return; }
      path = pp.path.concat([{ x: x, y: y }]); cost = pp.cost + 1;
      label = f.kind === 'locked' ? 'Clé · ' + cost + ' pas' : 'Ouvrir · ' + cost + ' pas';
    }
    var h = '';
    path.forEach(function (q, j) {
      if (j === path.length - 1) return;
      h += '<span class="pdot" style="transform:translate(' + (q.x * cellPx) + 'px,' + (q.y * cellPx) + 'px)"></span>';
    });
    h += '<span class="pcost' + (cost > st.res.steps ? ' bad' : '') + '" style="transform:translate(' + (x * cellPx) + 'px,' + (y * cellPx) + 'px)"><b>' + esc(label) + '</b></span>';
    $('#path-layer').innerHTML = h;
  }

  /* ---------- effets d'une pièce ---------- */
  var SPECIAL_FX = {
    note: ['Page du carnet', 'scroll'], bless: ['Bénédiction', 'candle'], wish: ['Vœu (1 or)', 'fish'], bank: ['Coffre durable', 'coin'],
    sleep: ['Dormir : +3 éclats', 'bed'], lockAll: ['Verrouille ses portes', 'lock', true], seal: ['Quatre cadrans', 'seal']
  };
  function fxHtml(r) {
    var h = '', p = r.place || {};
    ['steps', 'keys', 'gems', 'gold', 'dice'].forEach(function (k) {
      if (p[k]) h += '<span class="fx ' + (p[k] < 0 ? 'neg' : 'pos') + '">' + A.res(k) + (p[k] > 0 ? '+' : '−') + Math.abs(p[k]) + '</span>';
    });
    var tag = function (t, ic, bad) { h += '<span class="fx tag' + (bad ? ' neg' : '') + '">' + svg(ic) + esc(t) + '</span>'; };
    if (r.enter && r.enter.free) tag('Entrée gratuite', 'stairs');
    if (r.enter && r.enter.extra) tag('+' + r.enter.extra + ' pas par passage', 'wave', true);
    if (r.passive && r.passive.draft) tag('+1 plan au tirage', 'book');
    if (r.passive && r.passive.rarity) tag('Plans rares plus fréquents', 'star');
    if (r.dig) tag('Terre meuble', 'shovel');
    if (r.chest) tag('Caisse à briser', 'hammer');
    if (r.shop) tag('Boutique', 'coin');
    if (r.puzzle) tag('Énigme', 'question');
    if (r.loot) tag(r.loot >= 1 ? 'Objet garanti' : 'Trouvaille possible', 'chest');
    if (r.special && SPECIAL_FX[r.special]) tag(SPECIAL_FX[r.special][0], SPECIAL_FX[r.special][1], SPECIAL_FX[r.special][2]);
    if (r.where && r.where.edge) tag('Bord du manoir', 'leaf');
    return h;
  }
  function rarityHtml(r) {
    if (!r.rarity) return '<span class="rar r0">secours</span>';
    var s = '';
    for (var i = 1; i <= 4; i++) s += '<i class="' + (i <= r.rarity ? 'on' : '') + '"></i>';
    return '<span class="rar r' + r.rarity + '" title="' + esc(R.RARITY[r.rarity]) + '">' + s + '<em>' + esc(R.RARITY[r.rarity]) + '</em></span>';
  }

  /* ---------- panneau / tiroir ---------- */
  var ACT_ICON = { dig: 'shovel', chest: 'hammer', shop: 'coin', puzzle: 'question', wish: 'fish', bank: 'coin', sleep: 'bed', seal: 'seal' };
  var ACT_PRIO = ['seal', 'puzzle', 'shop', 'bank', 'wish', 'dig', 'chest', 'sleep'];
  function setSheet(open) { sheetOpen = !!open; $('#panel').classList.toggle('open', sheetOpen); $('#s-game').classList.toggle('sheet-open', sheetOpen); sheetShift(); }
  /* tiroir ouvert : on remonte le plan pour garder votre pièce visible au-dessus */
  function sheetShift() {
    var fr = $('#board-frame');
    if (!fr) return;
    if (!sheetOpen || !st || $('#s-game').classList.contains('wide')) { fr.style.transform = ''; fr.setAttribute('data-shift', '0'); return; }
    var p = $('#panel'), scr = $('#s-game').getBoundingClientRect();
    var natural = 0;
    for (var i = 0; i < p.children.length; i++) natural += p.children[i].classList.contains('pbody') ? p.children[i].scrollHeight : p.children[i].offsetHeight;
    var target = Math.min(natural + parseFloat(window.getComputedStyle(p).paddingBottom || 0), scr.height * 0.6, 640);
    var cur = parseFloat(fr.getAttribute('data-shift') || '0');
    var r = fr.getBoundingClientRect(), top = r.top - cur;
    var stackTop = top + r.height - 9 * cellPx;
    var playerMid = stackTop + (st.pos.y + 0.5) * cellPx;
    var visTop = $('#hud').getBoundingClientRect().bottom, visBot = scr.bottom - target;
    var shift = Math.min(0, Math.round((visTop + visBot) / 2 - playerMid));
    fr.setAttribute('data-shift', String(shift));
    fr.style.transform = shift ? 'translateY(' + shift + 'px)' : '';
  }
  function renderPanel() {
    var c = L.here(st), r = L.room(c.id), h = '';
    var fr = L.frontier(st);
    var canOpen = st.res.keys + (st.items.passe || 0);
    var acts = L.roomActions(st);
    var banner = '', bannerBtn = '';
    if (L.isExhausted(st)) {
      banner = '<b>Vous êtes épuisé·e.</b> Plus un seul pas possible aujourd’hui.' + (st.items.sablier ? ' Votre sablier peut encore vous sauver.' : '');
      bannerBtn = '<button class="btn btn-main btn-sm" data-act="endday">Terminer la journée</button>';
    } else if (!fr.length) {
      banner = 'Plus aucune porte à ouvrir. La nuit redessinera le manoir.';
      bannerBtn = '<button class="btn btn-sm" data-act="endday">Finir la journée</button>';
    } else if (!canOpen && fr.every(function (f) { return f.kind === 'locked'; })) {
      banner = 'Toutes les portes restantes sont verrouillées et vous n’avez plus de clé.';
      bannerBtn = '<button class="btn btn-sm" data-act="endday">Finir la journée</button>';
    }
    // poignée + aperçu
    h += '<button class="sheet-grab" data-act="sheet" aria-label="Afficher les détails de la pièce"><span></span></button>';
    var prim = '';
    if (bannerBtn) prim = bannerBtn;
    else {
      var sorted = acts.filter(function (a) { return a.ok; }).sort(function (a, b) { return ACT_PRIO.indexOf(a.id) - ACT_PRIO.indexOf(b.id); });
      if (sorted.length) prim = '<button class="btn btn-main btn-sm act-prim" data-act="' + sorted[0].id + '">' + svg(ACT_ICON[sorted[0].id] || 'star') + '<span>' + esc(sorted[0].label) + '</span></button>';
    }
    h += '<div class="peek cat-' + r.cat + (banner ? ' alert' : '') + '">' +
      '<div class="peek-thumb" data-act="sheet">' + A.tile(c.id, c.doors, roomKinds(st.pos.x, st.pos.y), { here: true }) + '</div>' +
      '<div class="peek-txt" data-act="sheet"><div class="rcat">Étage ' + L.depthOf(st.pos.y) + ' · ' + esc(R.CATS[r.cat].label) + '</div><h3>' + esc(r.name) + '</h3></div>' +
      '<div class="peek-acts">' + prim + '</div></div>';
    // corps
    h += '<div class="pbody">';
    if (banner) h += '<div class="banner' + (L.isExhausted(st) ? '' : ' info') + '">' + banner + bannerBtn.replace('btn-sm', '') + '</div>';
    h += '<div class="rinfo cat-' + r.cat + '"><div class="rart">' + A.tile(c.id, c.doors, roomKinds(st.pos.x, st.pos.y), { here: true }) + '</div><div class="rtxt"><div class="rcat">' + esc(R.CATS[r.cat].label) + ' · étage ' + L.depthOf(st.pos.y) + '</div><h3>' + esc(r.name) + '</h3><p>' + esc(r.desc) + '</p></div></div>';
    var fx = fxHtml(r);
    if (fx) h += '<div class="fxs">' + fx + '</div>';
    if (acts.length) {
      h += '<div class="actions">' + acts.map(function (a) {
        return '<div class="act"><button class="btn' + (a.id === 'seal' || a.id === 'puzzle' ? ' btn-main' : '') + '" data-act="' + a.id + '"' + (a.ok ? '' : ' disabled') + '>' + svg(ACT_ICON[a.id] || 'star') + '<span>' + esc(a.label) + '</span></button>' + (!a.ok && a.why ? '<span class="why">' + esc(a.why) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    var items = Object.keys(st.items);
    h += '<div class="sec-t">Sacoche</div>';
    h += items.length ? '<div class="items">' + items.map(function (id) {
      var it = R.ITEMS[id], n = st.items[id];
      return '<button class="item' + (it.usable ? ' usable' : '') + '" data-item="' + id + '" title="' + esc(it.desc) + '">' + svg(it.glyph) + '<span>' + esc(it.name) + (n > 1 ? ' ×' + n : '') + '</span>' + (it.usable ? '<em>utiliser</em>' : '') + '</button>';
    }).join('') + '</div>' : '<p class="empty-note">Vide pour l’instant. Les réserves, greniers et boutiques cachent des objets.</p>';
    var lines = st.log.slice(-4).reverse();
    h += '<div class="sec-t">Journal</div><div class="loglines">' + lines.map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>';
    var kn = L.cluesKnown(meta);
    h += '<div class="sec-t">Progression</div><div class="prog">' +
      '<div>' + svg('seal') + '<b>' + kn + '/4</b><span>indices du Seuil</span></div>' +
      '<div>' + svg('stairs') + '<b>' + st.stats.maxDepth + '/8</b><span>étage du jour</span></div>' +
      '<div>' + svg('door') + '<b>' + st.stats.placed + '</b><span>pièces posées</span></div>' +
      '<div>' + A.res('shards') + '<b>' + meta.shards + '</b><span>éclats</span></div></div>';
    h += '<div class="panel-foot"><button class="btn" data-act="carnet">' + svg('book') + '<span>Carnet</span></button><button class="btn" data-act="sleepask">' + svg('moon') + '<span>Dormir</span></button></div>';
    if (meta.days <= 2) h += '<div class="hint">Touchez une case éclairée pour ouvrir une porte, une pièce connue pour vous y rendre.' + (HOVER ? ' Clavier : <kbd>↑↓←→</kbd> ou <kbd>ZQSD</kbd>, <kbd>C</kbd> carnet, <kbd>Échap</kbd> menu.' : '') + '</div>';
    h += '</div>';
    var p = $('#panel'), sc = p.querySelector('.pbody') ? p.querySelector('.pbody').scrollTop : 0;
    p.innerHTML = h;
    var nb = p.querySelector('.pbody'); if (nb) nb.scrollTop = sc;
    if (sheetOpen) sheetShift();
  }

  /* ================= actions ================= */
  function afterAction() { save(); render(); if (st.over) showEnd(); }
  function afterPlace(evs) {
    sfx('place'); buzz(18);
    save(); render();
    toastEvents(evs);
    if (st.over) showEnd();
  }

  function onCellTap(x, y) {
    if (animating || !st || st.over || st.draft) return;
    Snd.ensure();
    var c = L.get(st, x, y);
    if (c) {
      if (x === st.pos.x && y === st.pos.y) { setSheet(!sheetOpen); return; }
      var m = L.moveTo(st, meta, x, y);
      if (!m.ok) { toast(m.reason, 'bad'); sfx('error'); return; }
      animatePath(m.path, afterAction);
      return;
    }
    var cands = L.frontier(st).filter(function (f) { return f.tx === x && f.ty === y; });
    if (!cands.length) {
      if (x === L.GOAL.x && y === L.GOAL.y) toast('Le Seuil de Laiton attend ici. Trouvez une porte qui y mène.');
      return;
    }
    cands.sort(function (a, b) { return a.cost - b.cost || (a.kind === 'locked') - (b.kind === 'locked'); });
    var f = cands[0];
    if (f.x !== st.pos.x || f.y !== st.pos.y) {
      var mv = L.moveTo(st, meta, f.x, f.y);
      if (!mv.ok) { toast(mv.reason, 'bad'); sfx('error'); return; }
      animatePath(mv.path, function () { save(); render(); doDoor(f.d); });
    } else doDoor(f.d);
  }
  function doDoor(d) {
    if (L.isExhausted(st)) { toast('Vous êtes trop fatigué·e pour aller plus loin.', 'bad'); return; }
    handleDoor(L.openDoor(st, meta, d), d);
  }
  function handleDoor(r, d) {
    switch (r.type) {
      case 'moved': animatePath(r.path, afterAction); break;
      case 'draft': sfx('door'); save(); showDraft(); break;
      case 'locked': lockedModal(d); break;
      case 'seal': openSeal(); break;
      case 'wall': sfx('error'); buzz(30); var b = $('#board-stack'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); break;
      case 'tired': toast(r.reason || 'Trop fatigué·e.', 'bad'); sfx('error'); break;
      case 'placed': afterPlace(r.events); break;
    }
  }

  /* ---------- tirage ---------- */
  function previewKinds(doors, tx, ty, entry) {
    return [0, 1, 2, 3].map(function (d) {
      if (!doors[d]) return 'wall';
      if (d === entry) return 'entry';
      var nx = tx + L.DX[d], ny = ty + L.DY[d];
      if (!L.inGrid(nx, ny)) return 'wall';
      var nb = L.get(st, nx, ny);
      if (nb) return nb.doors[L.opp(d)] ? 'open' : 'wall';
      if (nx === L.START.x && ny === L.START.y) return 'wall';
      return 'unexplored';
    });
  }
  function showDraft() {
    var opts = L.currentDraft(st), dr = st.draft;
    if (!opts) return;
    sfx('draft');
    setSheet(false);
    var entry = L.opp(dr.d);
    var h = '<div class="draft-box"><div class="draft-head"><div class="dh-kicker">Porte ' + L.DIR_NAMES[dr.d] + ' · étage ' + L.depthOf(dr.ty) + '</div><h2>Choisissez un plan</h2>' +
      '<div class="dh-res"><span>' + A.res('gems') + st.res.gems + '</span><span>' + A.res('steps') + st.res.steps + '</span><span>' + A.res('dice') + st.res.dice + '</span></div></div>';
    h += '<div class="cards n' + opts.length + '" id="cards">';
    opts.forEach(function (o, i) {
      var r = L.room(o.id), doors = L.rotDoors(r.shape, o.rot);
      var afford = r.cost <= st.res.gems;
      var outs = previewKinds(doors, dr.tx, dr.ty, entry).filter(function (k) { return k === 'unexplored'; }).length;
      h += '<button class="card cat-' + r.cat + (afford ? '' : ' poor') + '" data-pick="' + i + '"' + (afford ? '' : ' aria-disabled="true"') + ' style="--i:' + i + '">' +
        '<div class="card-top"><span class="ccat">' + esc(R.CATS[r.cat].label) + '</span>' + rarityHtml(r) + '</div>' +
        '<div class="card-art">' + A.tile(o.id, doors, previewKinds(doors, dr.tx, dr.ty, entry), { here: true }) +
        (!meta.discovered[o.id] ? '<span class="newtag">Nouveau</span>' : '') + '<span class="kbd-n">' + (i + 1) + '</span></div>' +
        '<div class="cname">' + esc(r.name) + '</div>' +
        '<div class="cdoors">' + outs + (outs > 1 ? ' nouvelles portes' : outs === 1 ? ' nouvelle porte' : ' — impasse') + '</div>' +
        '<div class="fxs">' + fxHtml(r) + '</div>' +
        '<div class="cdesc">' + esc(r.desc) + '</div>' +
        '<div class="cfoot">' + (r.cost ? '<span class="cost' + (afford ? '' : ' no') + '">' + A.res('gems') + r.cost + (afford ? '' : ' · trop cher') + '</span>' : '<span class="cost free">Gratuit</span>') + '<span class="pick">Poser</span></div>' +
        '</button>';
    });
    h += '</div><div class="dots" id="dots">' + opts.map(function (o, i) { return '<i class="' + (i ? '' : 'on') + '"></i>'; }).join('') + '</div>';
    h += '<div class="draft-foot"><button class="btn" data-draft="cancel">' + svg('door') + '<span>Reculer</span></button><button class="btn" data-draft="reroll"' + (st.res.dice ? '' : ' disabled') + '>' + A.res('dice') + '<span>Relancer · ' + st.res.dice + '</span></button></div></div>';
    var ov = $('#overlay-draft');
    ov.innerHTML = h;
    ov.classList.add('open');
    var cards = $('#cards');
    cards.scrollLeft = 0;
    cards.addEventListener('scroll', onCardsScroll, { passive: true });
  }
  var lastActiveCard = 0;
  function activeCard() {
    var cards = $('#cards');
    if (!cards) return 0;
    var mid = cards.scrollLeft + cards.clientWidth / 2, best = 0, bd = Infinity;
    for (var i = 0; i < cards.children.length; i++) {
      var ch = cards.children[i], cm = ch.offsetLeft + ch.offsetWidth / 2, d = Math.abs(cm - mid);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function onCardsScroll() {
    var a = activeCard(), dots = document.querySelectorAll('#dots i');
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i === a);
    if (a !== lastActiveCard) { lastActiveCard = a; sfx('swipe'); }
  }
  function carousel() { var c = $('#cards'); return c && c.scrollWidth > c.clientWidth + 8; }
  function closeDraft() { $('#overlay-draft').classList.remove('open'); }
  var picking = false;
  function pickDraft(i) {
    if (picking || !st.draft) return;
    var r = L.chooseDraft(st, meta, i);
    if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; }
    var card = document.querySelector('[data-pick="' + i + '"]');
    if (card && !reduced()) {
      card.classList.add('chosen');
      picking = true;
      setTimeout(function () { picking = false; closeDraft(); afterPlace(r.events); }, 260);
    } else { closeDraft(); afterPlace(r.events); }
  }

  /* ---------- modales ---------- */
  var modalRender = null;
  function openModal(fn) { modalRender = fn; refreshModal(); $('#overlay-modal').classList.add('open'); var m = $('#modal'); m.scrollTop = 0; }
  function refreshModal() { if (modalRender) { var m = $('#modal'), sc = m.scrollTop; m.innerHTML = modalRender(); m.scrollTop = sc; } }
  function closeModal() { $('#overlay-modal').classList.remove('open'); modalRender = null; modalHandlers = {}; }
  var modalHandlers = {};
  function closeBtn() { return '<button class="icon-btn close" data-m="close" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg></button>'; }
  function mhead(icon, title) { return '<div class="mhead">' + (icon ? '<span class="mic">' + svg(icon) + '</span>' : '') + '<h2>' + esc(title) + '</h2></div>'; }
  function confirmModal(title, text, okLabel, onOk) {
    modalHandlers = { ok: function () { closeModal(); onOk(); }, no: closeModal };
    openModal(function () {
      return mhead('moon', title) + '<p>' + esc(text) + '</p><div class="menu"><button class="btn btn-main" data-m="ok">' + esc(okLabel) + '</button><button class="btn" data-m="no">Annuler</button></div>';
    });
  }

  function lockedModal(d) {
    modalHandlers = {
      key: function () { unlockWith(d, false); },
      passe: function () { unlockWith(d, true); },
      no: closeModal
    };
    var ty = st.pos.y + L.DY[d], tx = st.pos.x + L.DX[d];
    var isSeuil = tx === L.GOAL.x && ty === L.GOAL.y;
    openModal(function () {
      return closeBtn() + mhead('lock', isSeuil ? 'La porte de laiton' : 'Porte verrouillée') +
        '<div class="lock-art">' + A.glyph('lock', 'big-lock') + '</div><p class="center">' +
        (isSeuil ? 'Derrière cette porte se trouve le Seuil. Elle exige une clé.' : 'Cette porte, vers le ' + L.DIR_NAMES[d] + ', est fermée à clé.') + '</p>' +
        '<div class="menu"><button class="btn btn-main" data-m="key"' + (st.res.keys ? '' : ' disabled') + '>' + A.res('keys') + '<span>Utiliser une clé (' + st.res.keys + ')</span></button>' +
        (st.items.passe ? '<button class="btn" data-m="passe">' + svg('key') + '<span>Utiliser le passe-partout</span></button>' : '') +
        '<button class="btn" data-m="no">Laisser</button></div>';
    });
  }
  function unlockWith(d, passe) {
    var r = L.unlockDoor(st, meta, d, passe);
    if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; }
    sfx('unlock'); buzz(15); closeModal(); save(); render();
    setTimeout(function () { doDoor(d); }, 250);
  }

  /* boutique */
  function openShop() {
    modalHandlers = { buy: function (i) { var r = L.buy(st, +i); if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; } sfx('coin'); toastEvents(r.events); save(); render(); refreshModal(); } };
    openModal(function () {
      var c = L.here(st), r = L.room(c.id);
      return closeBtn() + mhead('coin', r.name) + '<p class="purse">Votre bourse : ' + A.res('gold') + '<b>' + st.res.gold + '</b> or</p><div class="offers">' +
        L.shopOffers(st).map(function (o, i) {
          var ic = o.item ? svg(R.ITEMS[o.item].glyph, 'oic') : A.res(o.give.steps ? 'steps' : o.give.keys ? 'keys' : o.give.gems ? 'gems' : 'dice', 'oic');
          return '<div class="offer">' + ic + '<span class="olabel"><b>' + esc(o.label) + '</b>' + (o.item ? '<small>' + esc(R.ITEMS[o.item].desc) + '</small>' : '') + '</span>' +
            '<button class="btn btn-sm" data-m="buy" data-arg="' + i + '"' + (o.ok ? '' : ' disabled') + '>' + (o.owned ? 'Possédé' : o.sold ? 'Vendu' : o.price + ' or') + '</button></div>';
        }).join('') + '</div>';
    });
  }
  function openBank() {
    modalHandlers = {
      dep: function () { var r = L.bankDeposit(st, meta); if (r.ok) { sfx('coin'); toastEvents(r.events); } else toast(r.reason, 'bad'); save(); render(); refreshModal(); },
      wd: function () { var r = L.bankWithdraw(st, meta); if (r.ok) { sfx('coin'); toastEvents(r.events); } else toast(r.reason, 'bad'); save(); render(); refreshModal(); }
    };
    openModal(function () {
      return closeBtn() + mhead('coin', 'Coffre d’épargne') + '<p>L’or déposé ici traverse les nuits. Vous le retrouverez dans n’importe quelle Caisse d’épargne, un autre jour.</p>' +
        '<div class="bank-row"><div>' + A.res('gold') + '<b>' + meta.bank + '</b><small>dans le coffre</small></div><div>' + A.res('gold') + '<b>' + st.res.gold + '</b><small>sur vous</small></div></div>' +
        '<div class="menu"><button class="btn btn-main" data-m="dep"' + (st.res.gold ? '' : ' disabled') + '>Tout déposer</button><button class="btn" data-m="wd"' + (meta.bank ? '' : ' disabled') + '>Tout retirer</button></div>';
    });
  }

  /* énigmes */
  function puzzleDone(r) {
    if (r.solved) sfx('good'); else if (r.failed) sfx('bad');
    if (r.solved || r.failed) { closeModal(); toastEvents(r.events); afterAction(); return true; }
    return false;
  }
  function openPuzzle() {
    var p = L.puzzleHere(st);
    if (!p) return;
    if (p.type === 'lock') openLock();
    else if (p.type === 'levers') openLevers();
    else if (p.type === 'riddle') openRiddle();
    else if (p.type === 'melody') openMelody();
  }
  function openLock() {
    var hint = L.lockHint(st);
    ui.lockDial = [1, 1, 1];
    if (hint) ui.lockDial[hint.i] = hint.v;
    modalHandlers = {
      up: function (i) { ui.lockDial[i] = ui.lockDial[i] % 6 + 1; sfx('click'); refreshModal(); },
      down: function (i) { ui.lockDial[i] = (ui.lockDial[i] + 4) % 6 + 1; sfx('click'); refreshModal(); },
      go: function () {
        var r = L.lockGuess(st, meta, ui.lockDial.slice());
        save();
        if (!puzzleDone(r)) { sfx(r.feedback && r.feedback.ok + r.feedback.near ? 'unlock' : 'error'); refreshModal(); }
      }
    };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      var h = closeBtn() + mhead('lock', 'Coffre à molettes') + '<p>Trois molettes de 1 à 6. Après chaque essai, le coffre cliquette : <span class="pegs"><span class="ok">●</span> chiffre bien placé, <span class="near">○</span> chiffre présent ailleurs</span>.</p>';
      if (hint) h += '<p class="muted">Votre loupe distingue l’usure de la première molette : ' + hint.v + '.</p>';
      h += '<div class="dials">' + ui.lockDial.map(function (v, i) {
        return '<div class="dial"><button class="arrow" data-m="up" data-arg="' + i + '" aria-label="Plus">▲</button><div class="face">' + v + '</div><button class="arrow" data-m="down" data-arg="' + i + '" aria-label="Moins">▼</button></div>';
      }).join('') + '</div>';
      h += '<div class="row center"><button class="btn btn-main btn-auto" data-m="go">Essayer</button><span class="muted">' + (p.max - p.guesses.length) + ' essai(s) restant(s)</span></div>';
      if (p.guesses.length) h += '<div class="guesses">' + p.guesses.map(function (g) {
        return '<div><span>' + g.g.join(' ') + '</span><span class="pegs"><span class="ok">' + '●'.repeat(g.ok) + '</span><span class="near">' + '○'.repeat(g.near) + '</span>' + (g.ok + g.near === 0 ? '—' : '') + '</span></div>';
      }).join('') + '</div>';
      return h;
    });
  }
  function openLevers() {
    modalHandlers = {
      pull: function (i) { var r = L.pullLever(st, meta, +i); sfx('lever'); buzz(10); save(); if (!puzzleDone(r)) refreshModal(); }
    };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      return closeBtn() + mhead('lever', 'Salle des leviers') + '<p>Chaque levier entraîne ses voisins dans son mouvement. Relevez-les tous.</p>' +
        '<div class="levers">' + p.levers.map(function (u, i) { return '<button class="lever ' + (u ? 'up' : 'down') + '" data-m="pull" data-arg="' + i + '" aria-label="Levier ' + (i + 1) + '"><span></span></button>'; }).join('') + '</div>' +
        '<p class="muted center">' + p.moves + ' mouvement(s)</p>';
    });
  }
  function openRiddle() {
    modalHandlers = {
      ans: function (k) { var r = L.answerRiddle(st, meta, +k); save(); puzzleDone(r); },
      loupe: function () { L.riddleRemove(st); save(); refreshModal(); }
    };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      var q = R.RIDDLES[p.ri];
      return closeBtn() + mhead('question', 'Énigme') + '<p class="muted">Une seule tentative. Une erreur coûte 2 pas.</p><div class="riddle-q">« ' + esc(q.q) + ' »</div>' +
        '<div class="answers">' + p.opts.map(function (ai, k) {
          if (p.removed.indexOf(k) >= 0) return '<button class="btn struck" disabled>' + esc(q.a[ai]) + '</button>';
          return '<button class="btn" data-m="ans" data-arg="' + k + '">' + esc(q.a[ai]) + '</button>';
        }).join('') + '</div>' +
        (st.items.loupe && !p.removed.length ? '<div class="row center mt"><button class="btn btn-sm" data-m="loupe">' + svg('eye') + '<span>Examiner à la loupe</span></button></div>' : '');
    });
  }
  var BELL_COLORS = ['#d98a3a', '#4fa36a', '#4f7fd1', '#9a6ad1'];
  function openMelody() {
    ui.melIn = [];
    modalHandlers = {
      listen: function () { playSeq(); },
      bell: function (i) {
        if (ui.melPlaying) return;
        i = +i; sfx('bell', i);
        ui.melIn.push(i);
        if (ui.melIn.length >= 5) {
          var seq = ui.melIn.slice(); ui.melIn = [];
          setTimeout(function () {
            var r = L.playMelody(st, meta, seq); save();
            if (!puzzleDone(r)) { toastEvents(r.events); sfx('bad'); refreshModal(); }
          }, 350);
        }
        refreshModal(); flashBell(i);
      }
    };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      return closeBtn() + mhead('bell', 'Salon de musique') + '<p>Écoutez l’air des quatre cloches, puis rejouez-le. ' + p.tries + ' essai(s).</p>' +
        '<div class="bells">' + BELL_COLORS.map(function (c, i) { return '<button class="bell" id="bell' + i + '" style="--b:' + c + '" data-m="bell" data-arg="' + i + '" aria-label="Cloche ' + (i + 1) + '">' + svg('bell') + '</button>'; }).join('') + '</div>' +
        '<div class="seq-dots">' + [0, 1, 2, 3, 4].map(function (i) { return '<span class="' + (i < ui.melIn.length ? 'on' : '') + '"></span>'; }).join('') + '</div>' +
        '<div class="row center mt"><button class="btn btn-main btn-auto" data-m="listen">Écouter l’air</button></div>';
    });
  }
  function flashBell(i) { var b = document.getElementById('bell' + i); if (!b) return; b.classList.add('lit'); setTimeout(function () { var bb = document.getElementById('bell' + i); if (bb) bb.classList.remove('lit'); }, 280); }
  function playSeq() {
    var p = L.puzzleHere(st);
    if (!p || ui.melPlaying) return;
    ui.melPlaying = true; ui.melIn = []; refreshModal();
    p.seq.forEach(function (n, k) { setTimeout(function () { sfx('bell', n); flashBell(n); }, 300 + k * 600); });
    setTimeout(function () { ui.melPlaying = false; }, 300 + p.seq.length * 600);
  }

  /* le Seuil */
  function openSeal() {
    ui.sealDial = meta.code.map(function (v, i) { return meta.clues[i] ? v : 0; });
    ui.sealMsg = '';
    modalHandlers = {
      up: function (i) { ui.sealDial[i] = (ui.sealDial[i] + 1) % 6; sfx('click'); refreshModal(); },
      down: function (i) { ui.sealDial[i] = (ui.sealDial[i] + 5) % 6; sfx('click'); refreshModal(); },
      go: function () {
        var r = L.sealTry(st, meta, ui.sealDial.slice());
        if (!r.ok) { toast(r.reason, 'bad'); return; }
        if (r.win) { sfx('win'); closeModal(); save(); showEnd(); return; }
        sfx('bad'); ui.sealMsg = r.right + ' cadran(s) sur 4 ont résonné juste.'; toastEvents(r.events);
        save(); render();
        if (st.over || L.isExhausted(st)) { closeModal(); afterAction(); return; }
        refreshModal();
      }
    };
    openModal(function () {
      var h = closeBtn() + mhead('seal', 'Les quatre cadrans') + '<p>Chaque cadran porte six signes. Tournez-les, puis la poignée. Une erreur coûte 3 pas.</p>';
      h += '<div class="dials seal">' + ui.sealDial.map(function (v, i) {
        var s = R.SYMBOLS[v];
        return '<div class="dial"><button class="arrow" data-m="up" data-arg="' + i + '" aria-label="Signe suivant">▲</button><div class="face' + (meta.clues[i] ? ' known' : '') + '" title="' + esc(s.name) + '">' + svg(s.glyph) + '</div><small class="muted">' + esc(s.name) + '</small><button class="arrow" data-m="down" data-arg="' + i + '" aria-label="Signe précédent">▼</button></div>';
      }).join('') + '</div>';
      if (ui.sealMsg) h += '<p class="center gold">' + esc(ui.sealMsg) + '</p>';
      h += '<div class="row center"><button class="btn btn-main btn-auto" data-m="go">Tourner la poignée</button></div>';
      h += '<ul class="cluelist">' + (meta.clueLog.length ? meta.clueLog.map(function (c) { return '<li>' + esc(c.text) + '</li>'; }).join('') : '<li class="muted">Aucun indice pour l’instant. Les énigmes du manoir en cachent.</li>') + '</ul>';
      return h;
    });
  }

  function itemTap(id) {
    var it = R.ITEMS[id];
    if (it.usable) {
      var r = L.useItem(st, id);
      if (r.ok) { sfx('good'); toastEvents(r.events); afterAction(); } else toast(r.reason, 'bad');
    } else toast(it.name + ' — ' + it.desc);
  }

  function panelAction(a) {
    if (animating) return;
    var r;
    switch (a) {
      case 'sheet': setSheet(!sheetOpen); break;
      case 'dig': r = L.dig(st); if (r.ok) { sfx('coin'); toastEvents(r.events); afterAction(); } break;
      case 'chest': r = L.breakChest(st); if (r.ok) { sfx('place'); toastEvents(r.events); afterAction(); } break;
      case 'wish': r = L.wish(st); if (r.ok) { sfx('coin'); toastEvents(r.events); afterAction(); } break;
      case 'shop': openShop(); break;
      case 'bank': openBank(); break;
      case 'puzzle': openPuzzle(); break;
      case 'seal': openSeal(); break;
      case 'sleep': confirmModal('Dormir ici ?', 'La journée se termine. Le lit clos vous accorde 3 éclats de plus.', 'Dormir', function () { L.sleepHere(st, meta); save(); showEnd(); }); break;
      case 'sleepask': confirmModal('Finir la journée ?', 'Vous vous endormez où vous êtes. Il vous reste ' + st.res.steps + ' pas.', 'Dormir', function () { endDayNow('repos'); }); break;
      case 'endday': endDayNow(L.isExhausted(st) ? 'fatigue' : (L.frontier(st).length ? 'repos' : 'bloqué')); break;
      case 'carnet': openCarnet(); break;
    }
  }

  /* ================= journée ================= */
  function newDay() {
    st = L.newDay(meta, (Date.now() ^ Math.floor(Math.random() * 1e9)) | 0);
    seenCells = {}; lastRes = {}; cellKey = [];
    save();
    setSheet(false);
    showScreen('game');
    toast('Jour ' + st.day + ' — ' + st.res.steps + ' pas devant vous.', 'gold');
    if (!meta.flags.intro) {
      meta.flags.intro = true; save();
      modalHandlers = { ok: closeModal };
      openModal(function () {
        return mhead('door', 'Bienvenue au manoir') +
          '<p>Chaque nuit, le manoir se redessine. Vous partez du <b>Hall</b>, en bas, avec un nombre limité de <b>pas</b>.</p>' +
          '<p>Ouvrir une porte inconnue vous laisse <b>choisir le plan</b> de la pièce qui apparaîtra derrière. Certaines coûtent des gemmes, d’autres vous redonnent des pas, cachent des énigmes ou des pièges.</p>' +
          '<p>Les portes du haut sont souvent <b>verrouillées</b> : gardez vos clés. Tout au sommet, au centre, le <b>Seuil de Laiton</b> et ses quatre cadrans mènent à la <b>Chambre Zéro</b>.</p>' +
          '<p>Ce que vous découvrez s’inscrit dans votre <b>Carnet</b> et vous rapporte des éclats pour l’Héritage.</p>' +
          '<div class="menu"><button class="btn btn-main" data-m="ok">En route</button></div>';
      });
    }
  }
  function endDayNow(reason) {
    if (!st || st.over) { showEnd(); return; }
    L.endDay(st, meta, reason);
    save(); showEnd();
  }
  var REASONS = {
    fatigue: 'Vos jambes refusent un pas de plus.', repos: 'Vous vous endormez dans un fauteuil.', sommeil: 'Une nuit profonde dans le lit clos.',
    abandon: 'Vous avez quitté le manoir avant la nuit.', victoire: 'La porte de laiton s’est ouverte.', 'bloqué': 'Plus aucune porte à franchir.'
  };
  function miniPlan() {
    var h = '<div class="plan" aria-label="Plan du jour">';
    for (var y = 0; y < L.H; y++) for (var x = 0; x < L.W; x++) {
      var c = L.get(st, x, y);
      h += c ? '<div class="pc' + (x === st.pos.x && y === st.pos.y ? ' last' : '') + '">' + A.tile(c.id, c.doors, L.exits(st, x, y)) + '</div>' : '<div class="pc empty' + (x === L.GOAL.x && y === L.GOAL.y ? ' goal' : '') + '"></div>';
    }
    return h + '</div>';
  }
  function showEnd() {
    closeDraft(); closeModal(); $('#overlay-pause').classList.remove('open');
    var rc = st.recap;
    if (!rc) return;
    var h = '<div class="end-grid"><div class="end-main">';
    if (rc.won) {
      h += '<div class="end-kicker">Cycle ' + rc.cycle + '</div><h2>La Chambre Zéro</h2><p class="epilogue">Derrière la porte de laiton, une pièce vide, parfaitement carrée. Au centre, une table à dessin et un plan vierge, signé de votre nom. Vous comprenez : demain, c’est vous qui dessinerez le manoir.</p>' +
        '<p class="reason">Cycle ' + rc.cycle + ' achevé en ' + rc.day + ' jours. Les cadrans ont changé : un nouveau mystère commence.</p>';
    } else {
      h += '<div class="end-kicker">Le manoir s’endort</div><h2>Fin du jour ' + rc.day + '</h2><p class="reason">' + esc(REASONS[rc.reason] || '') + '</p>';
    }
    var stat = function (ic, v, l) { return '<div class="stat">' + svg(ic) + '<b>' + v + '</b><span>' + l + '</span></div>'; };
    h += '<div class="stats-grid">' + stat('door', rc.placed, 'pièces posées') + stat('stairs', rc.maxDepth + '/8', 'étage atteint') + stat('foot', rc.moves, 'déplacements') + stat('question', rc.puzzles, 'énigmes') + stat('seal', rc.seuil ? 'oui' : 'non', 'Seuil atteint') + stat('coin', rc.gold, 'or perdu') + '</div>';
    var chips = function (t, arr) { return '<h4>' + t + '</h4><div class="chips">' + arr.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>'; };
    if (rc.newRooms.length) h += chips('Nouvelles pièces', rc.newRooms.map(function (id) { return L.room(id).name; }));
    if (rc.clues.length && !rc.won) h += chips('Indices trouvés', rc.clues.map(function (d) { return 'Cadran ' + (d + 1) + ' : ' + R.SYMBOLS[meta.code[d]].name; }));
    if (rc.notes.length) h += chips('Notes ajoutées', rc.notes.map(function (n) { return R.NOTES[n].t; }));
    if (rc.unlocks.length) h += chips('Plans débloqués', rc.unlocks.map(function (k) { return L.room(k).name; }));
    if (rc.items.length) h += chips('Objets laissés derrière', rc.items.map(function (k) { return R.ITEMS[k].name; }));
    h += '<div class="shards">' + A.res('shards') + '<span>+' + rc.shards + ' éclats de mémoire</span><small>total ' + meta.shards + '</small></div>';
    h += '<div class="menu end-menu"><button class="btn btn-main" data-end="new">Nouveau jour</button><button class="btn" data-end="carnet">Carnet · Héritage</button><button class="btn" data-end="title">Écran titre</button></div>';
    h += '</div><div class="end-plan"><div class="plan-t">Plan du jour</div>' + miniPlan() + '</div></div>';
    var sh = $('#end-sheet');
    sh.className = 'sheet' + (rc.won ? ' win' : '');
    sh.innerHTML = h;
    showScreen('end');
    $('#s-end').scrollTop = 0;
  }

  /* ================= carnet ================= */
  function openCarnet(tab) {
    if (tab) ui.carnetTab = tab;
    prevScreen = screen === 'carnet' ? prevScreen : screen;
    $('#overlay-pause').classList.remove('open');
    renderCarnet();
    screen = 'carnet';
    ['title', 'game', 'end', 'carnet'].forEach(function (n) { $('#s-' + n).classList.toggle('active', n === 'carnet'); });
    syncAmbient();
  }
  function renderCarnet() {
    var tabs = document.querySelectorAll('#carnet-tabs button');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('active', tabs[i].getAttribute('data-tab') === ui.carnetTab);
    $('#carnet-shards').innerHTML = A.res('shards') + meta.shards + ' éclats';
    var h = '', t = ui.carnetTab;
    if (t === 'rooms') {
      var all = R.ROOMS.filter(function (r) { return r.id !== 'debarras'; });
      var known = all.filter(function (r) { return meta.discovered[r.id]; }).length;
      h += '<div class="progress-line"><span>' + known + ' / ' + all.length + ' pièces découvertes</span><i><i style="width:' + Math.round(100 * known / all.length) + '%"></i></i></div>';
      Object.keys(R.CATS).forEach(function (cat) {
        var list = R.ROOMS.filter(function (r) { return r.cat === cat; });
        if (!list.length) return;
        h += '<div class="section-title cat-' + cat + '"><i></i>' + esc(R.CATS[cat].label) + 's</div><div class="cgrid">';
        list.forEach(function (r) {
          var disc = meta.discovered[r.id], locked = r.unlock && !meta.unlocked[r.unlock];
          var doors = L.rotDoors(r.shape, 0);
          if (disc) {
            h += '<div class="centry cat-' + r.cat + '"><div class="cthumb">' + A.tile(r.id, doors, null) + '</div><div class="ctxt"><b>' + esc(r.name) + '</b>' + rarityHtml(r) + '<p>' + esc(r.desc) + '</p><p class="muted">' +
              (r.cost ? r.cost + ' gemme(s) · ' : '') + 'découverte le jour ' + disc + '</p></div></div>';
          } else if (locked) {
            h += '<div class="centry locked cat-' + r.cat + '"><div class="cthumb unknown">' + svg('lock') + '</div><div class="ctxt"><b>Plan verrouillé</b><p>' + esc(R.UNLOCKS[r.unlock]) + '</p></div></div>';
          } else {
            h += '<div class="centry unknown cat-' + r.cat + '"><div class="cthumb unknown">' + svg('question') + '</div><div class="ctxt"><b>Pièce inconnue</b>' + (r.rarity ? rarityHtml(r) : '') + '</div></div>';
          }
        });
        h += '</div>';
      });
    } else if (t === 'clues') {
      var n = L.cluesKnown(meta);
      h += '<div class="section-title">Le Seuil de Laiton — cycle ' + meta.cycle + '</div><div class="dials seal">' + meta.code.map(function (v, i) {
        return '<div class="dial"><div class="face' + (meta.clues[i] ? ' known' : '') + '">' + (meta.clues[i] ? svg(R.SYMBOLS[v].glyph) : '?') + '</div><small class="muted">' + (meta.clues[i] ? esc(R.SYMBOLS[v].name) : 'cadran ' + (i + 1)) + '</small></div>';
      }).join('') + '</div>';
      h += '<p>' + n + ' indice(s) sur 4. ' + (n < 4 ? 'Le prochain se révélera en résolvant une énigme à partir du <b>' + L.CLUE_DEPTH[n] + 'e étage</b>.' : 'Vous connaissez la combinaison. Rejoignez le Seuil !') + '</p>';
      h += '<ul class="cluelist">' + (meta.clueLog.length ? meta.clueLog.map(function (c) { return '<li>Jour ' + c.day + ' — ' + esc(c.text) + '</li>'; }).join('') : '<li class="muted">Rien encore.</li>') + '</ul>';
      if (meta.history.length) h += '<div class="section-title">Cycles achevés</div><ul class="cluelist">' + meta.history.map(function (x) { return '<li>Cycle ' + x.cycle + ' — Chambre Zéro atteinte le jour ' + x.day + '</li>'; }).join('') + '</ul>';
    } else if (t === 'notes') {
      h += '<p class="muted">' + meta.notes + ' / ' + R.NOTES.length + ' notes retrouvées dans les bibliothèques, archives et ateliers.</p>';
      for (var k = 0; k < meta.notes; k++) h += '<div class="note" style="--r:' + ((k % 3) - 1) * 0.6 + 'deg"><b>' + esc(R.NOTES[k].t) + '</b><p>' + esc(R.NOTES[k].b) + '</p></div>';
      if (meta.notes < R.NOTES.length) h += '<p class="muted center">… d’autres pages attendent quelque part dans le manoir.</p>';
    } else if (t === 'legacy') {
      h += '<p>Chaque journée rapporte des <b>éclats de mémoire</b> (pièces posées, hauteur atteinte, énigmes). Dépensez-les pour des avantages permanents.</p>';
      R.UPGRADES.forEach(function (u) {
        var lvl = L.upg(meta, u.id), cost = u.costs[lvl];
        var pips = ''; for (var q = 0; q < u.costs.length; q++) pips += '<i class="' + (q < lvl ? 'on' : '') + '"></i>';
        h += '<div class="upg"><div class="info"><b>' + esc(u.name) + '</b><span class="pips">' + pips + '</span><p>' + esc(u.desc) + '</p></div>' +
          (cost === undefined ? '<span class="chip">acquis</span>' : '<button class="btn btn-sm" data-upg="' + u.id + '"' + (meta.shards >= cost ? '' : ' disabled') + '>' + A.res('shards') + '<span>' + cost + '</span></button>') + '</div>';
      });
    } else if (t === 'stats') {
      var s = meta.stats;
      var rows = [['Jours commencés', meta.days], ['Journées terminées', s.daysDone], ['Étage le plus haut', s.bestDepth + ' / 8'], ['Pièces posées (total)', s.placed],
        ['Pièces découvertes', L.discoveredCount(meta)], ['Énigmes résolues', s.puzzles], ['Clés utilisées', s.keysUsed], ['Or au coffre', meta.bank],
        ['Éclats gagnés', meta.totalShards], ['Chambre Zéro atteinte', s.wins + ' fois']];
      h += '<table class="stats">' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>';
    }
    $('#carnet-body').innerHTML = h;
  }

  /* ================= réglages ================= */
  function openSettings() {
    $('#overlay-pause').classList.remove('open');
    modalHandlers = {
      reset: function () {
        confirmModal('Tout effacer ?', 'Carnet, héritage, indices et journée en cours seront perdus définitivement.', 'Effacer', function () {
          lsDel(SAVE_KEY); lsDel(META_KEY);
          meta = L.createMeta(); st = null; seenCells = {}; cellKey = [];
          save(); showScreen('title'); toast('Progression effacée.');
        });
      }
    };
    openModal(function () {
      var s = meta.settings;
      return closeBtn() + mhead('gear', 'Réglages') +
        '<label class="toggle"><span>Effets sonores</span><input type="checkbox" data-set="sound"' + (s.sound ? ' checked' : '') + '><i></i></label>' +
        '<label class="toggle"><span>Ambiance nocturne</span><input type="checkbox" data-set="ambient"' + (s.ambient ? ' checked' : '') + '><i></i></label>' +
        '<label class="toggle"><span>Animations réduites</span><input type="checkbox" data-set="reduced"' + (s.reduced ? ' checked' : '') + '><i></i></label>' +
        '<div class="menu"><button class="btn btn-warn" data-m="reset">Effacer la progression</button></div>';
    });
  }
  function applySettings() { document.body.classList.toggle('reduced', !!meta.settings.reduced); syncAmbient(); }

  /* ================= pause ================= */
  function openPause() {
    if (!st) return;
    $('#pause-info').textContent = 'Jour ' + st.day + ' · ' + st.res.steps + ' pas restants · ' + L.summary(meta);
    $('#overlay-pause').classList.add('open');
  }

  /* ================= événements ================= */
  function bindSheetSwipe() {
    var p = $('#panel'), y0 = null, moved = false;
    p.addEventListener('touchstart', function (e) {
      if (!e.target.closest('.sheet-grab, .peek')) { y0 = null; return; }
      y0 = e.touches[0].clientY; moved = false;
    }, { passive: true });
    p.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      var dy = e.touches[0].clientY - y0;
      if (Math.abs(dy) > 24 && !moved) { moved = true; setSheet(dy < 0); }
    }, { passive: true });
    p.addEventListener('touchend', function () { y0 = null; });
    p.addEventListener('click', function (e) { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }
  function bind() {
    $('#b-continue').addEventListener('click', function () { Snd.ensure(); if (st && !st.over) { showScreen('game'); if (st.draft) showDraft(); } });
    $('#b-newday').addEventListener('click', function () {
      Snd.ensure();
      if (st && !st.over) confirmModal('Commencer un nouveau jour ?', 'La journée en cours sera terminée (ses éclats vous sont acquis).', 'Nouveau jour', function () { L.endDay(st, meta, 'abandon'); newDay(); });
      else newDay();
    });
    $('#b-carnet').addEventListener('click', function () { openCarnet(); });
    $('#b-settings').addEventListener('click', openSettings);
    $('#b-pause').addEventListener('click', openPause);
    $('#b-carnet-back').addEventListener('click', function () {
      var back = prevScreen === 'carnet' ? 'title' : prevScreen;
      if (back === 'game' && (!st || st.over)) back = st && st.over ? 'end' : 'title';
      showScreen(back);
    });
    $('#carnet-tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (b) { ui.carnetTab = b.getAttribute('data-tab'); renderCarnet(); $('#carnet-body').scrollTop = 0; } });
    $('#carnet-body').addEventListener('click', function (e) {
      var b = e.target.closest('[data-upg]');
      if (!b) return;
      var r = L.buyUpgrade(meta, b.getAttribute('data-upg'));
      if (r.ok) { sfx('good'); toast('Héritage amélioré.', 'gold'); save(); } else { toast(r.reason, 'bad'); }
      renderCarnet();
    });
    $('#p-resume').addEventListener('click', function () { $('#overlay-pause').classList.remove('open'); });
    $('#p-carnet').addEventListener('click', function () { openCarnet(); });
    $('#p-settings').addEventListener('click', openSettings);
    $('#p-end').addEventListener('click', function () { $('#overlay-pause').classList.remove('open'); confirmModal('Finir la journée ?', 'Le manoir se redessinera cette nuit. Vos découvertes restent dans le carnet.', 'Finir la journée', function () { endDayNow('repos'); }); });
    $('#p-title').addEventListener('click', function () { $('#overlay-pause').classList.remove('open'); showScreen('title'); });
    $('#overlay-pause').addEventListener('click', function (e) { if (e.target.id === 'overlay-pause') $('#overlay-pause').classList.remove('open'); });
    $('#board').addEventListener('click', function (e) {
      var c = e.target.closest('.cell');
      if (!c) return;
      if (sheetOpen && !$('#s-game').classList.contains('wide')) { setSheet(false); return; }
      onCellTap(+c.getAttribute('data-x'), +c.getAttribute('data-y'));
    });
    if (HOVER) {
      $('#board').addEventListener('mousemove', function (e) {
        var c = e.target.closest('.cell');
        if (!c) { clearPreview(); return; }
        var k = c.getAttribute('data-x') + ',' + c.getAttribute('data-y');
        if (k === $('#board').getAttribute('data-hover')) return;
        $('#board').setAttribute('data-hover', k);
        showPreview(+c.getAttribute('data-x'), +c.getAttribute('data-y'));
      });
      $('#board').addEventListener('mouseleave', function () { $('#board').removeAttribute('data-hover'); clearPreview(); });
    }
    $('#panel').addEventListener('click', function (e) {
      var a = e.target.closest('[data-act]');
      if (a && !a.disabled) { panelAction(a.getAttribute('data-act')); return; }
      var it = e.target.closest('[data-item]');
      if (it) itemTap(it.getAttribute('data-item'));
    });
    bindSheetSwipe();
    $('#overlay-draft').addEventListener('click', function (e) {
      var c = e.target.closest('[data-pick]');
      if (c) {
        var i = +c.getAttribute('data-pick');
        if (carousel() && activeCard() !== i) { c.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); return; }
        if (c.classList.contains('poor')) { toast('Il faut ' + L.room(L.currentDraft(st)[i].id).cost + ' gemme(s).', 'bad'); sfx('error'); return; }
        pickDraft(i); return;
      }
      var b = e.target.closest('[data-draft]');
      if (!b || b.disabled) return;
      if (b.getAttribute('data-draft') === 'cancel') { L.cancelDraft(st); closeDraft(); save(); render(); }
      else { var r = L.reroll(st, meta); if (r.ok) { save(); showDraft(); renderHUD(); } else toast(r.reason, 'bad'); }
    });
    $('#overlay-modal').addEventListener('click', function (e) {
      if (e.target.id === 'overlay-modal') { closeModal(); return; }
      var b = e.target.closest('[data-m]');
      if (!b || b.disabled) return;
      var m = b.getAttribute('data-m');
      if (m === 'close') { closeModal(); return; }
      if (modalHandlers[m]) modalHandlers[m](b.getAttribute('data-arg'));
    });
    $('#overlay-modal').addEventListener('change', function (e) {
      var k = e.target.getAttribute && e.target.getAttribute('data-set');
      if (!k) return;
      meta.settings[k] = !!e.target.checked;
      save(); applySettings();
    });
    $('#end-sheet').addEventListener('click', function (e) {
      var b = e.target.closest('[data-end]');
      if (!b) return;
      var a = b.getAttribute('data-end');
      if (a === 'new') newDay();
      else if (a === 'carnet') openCarnet('legacy');
      else showScreen('title');
    });
    // pas de zoom accidentel (pincement iOS)
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

    var KEYS = { ArrowUp: 0, z: 0, w: 0, Z: 0, W: 0, ArrowRight: 1, d: 1, D: 1, ArrowDown: 2, s: 2, S: 2, ArrowLeft: 3, q: 3, a: 3, Q: 3, A: 3 };
    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
      if ($('#overlay-modal').classList.contains('open')) { if (e.key === 'Escape') closeModal(); return; }
      if ($('#overlay-draft').classList.contains('open')) {
        if (/^[1-5]$/.test(e.key)) { var btn = document.querySelector('[data-pick="' + (+e.key - 1) + '"]'); if (btn && !btn.classList.contains('poor')) pickDraft(+e.key - 1); }
        else if (e.key === 'r' || e.key === 'R') { var rb = document.querySelector('[data-draft="reroll"]'); if (rb && !rb.disabled) rb.click(); }
        else if (e.key === 'Escape') { L.cancelDraft(st); closeDraft(); save(); render(); }
        return;
      }
      if ($('#overlay-pause').classList.contains('open')) { if (e.key === 'Escape') $('#overlay-pause').classList.remove('open'); return; }
      if (screen === 'carnet' && e.key === 'Escape') { $('#b-carnet-back').click(); return; }
      if (screen !== 'game' || !st || st.over) return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { openPause(); return; }
      if (e.key === 'c' || e.key === 'C') { openCarnet(); return; }
      var d = KEYS[e.key];
      if (d === undefined) return;
      e.preventDefault();
      if (animating || st.draft) return;
      Snd.ensure();
      doDoor(d);
    });
  }

  /* ================= démarrage ================= */
  function watchWide() {
    if (!window.matchMedia) return;
    var mq = window.matchMedia('(min-aspect-ratio: 1/1) and (min-width: 640px)');
    var f = function () { $('#s-game').classList.toggle('wide', mq.matches); if (mq.matches) setSheet(false); };
    f();
    if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f);
  }
  function start() {
    document.body.insertAdjacentHTML('afterbegin', A.defs());
    $('#title-art').innerHTML = A.facade();
    $('#token').innerHTML = A.token();
    loadAll();
    bind();
    watchWide();
    applySettings();
    save();
    showScreen('title');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
