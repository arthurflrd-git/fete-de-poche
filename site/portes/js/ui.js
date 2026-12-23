/* Mille Portes — interface (DOM, rendu, entrées, sons, musique, sauvegarde). */
(function () {
  'use strict';
  var L = window.PortesLogic, R = window.PortesRooms, A = window.PortesArt;
  var SAVE_KEY = 'portes.save.v1', META_KEY = 'portes.meta.v1';
  var meta, st, cellPx = 56, animating = false, screen = 'title', prevScreen = 'title';
  var seenCells = {}, lastHub = '', cellKey = [], showLabels = false, showNames = false, sheetOpen = false, rotated = false, lastLvl = null;
  var ui = { lockDial: [1, 1, 1], sealDial: [0, 0, 0, 0], sealMsg: '', melIn: [], melPlaying: false, carnetTab: 'rooms', roomLvl: 'manoir', hintMsg: '' };
  var HOVER = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : false;

  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function svg(name, cls) { return A.glyph(name, cls); }
  function reduced() { return meta && meta.settings.reduced; }
  function lvl() { return L.lvlOf(st); }
  function mode() { return L.modeOf(st); }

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

  /* ================= sons & musique ================= */
  var Snd = (function () {
    var ctx = null, master = null, musicBus = null, music = null;
    function ensure() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch (e) { return null; }
        master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
        musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(f, dur, type, vol, delay, slide, dest) {
      if (!ensure()) return;
      var t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.05);
    }
    function noise(dur, vol, freq, delay) {
      if (!ensure()) return;
      var t = ctx.currentTime + (delay || 0), n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq || 900; g.gain.value = vol || 0.2;
      s.connect(f); f.connect(g); g.connect(master); s.start(t);
    }
    var BELLS = [392, 494, 587, 698];
    function play(name, arg) {
      if (!meta.settings.sound) return;
      switch (name) {
        case 'step': noise(0.06, 0.25, 500 + Math.random() * 300); break;
        case 'door': tone(140, 0.45, 'sawtooth', 0.05, 0, 90); noise(0.3, 0.12, 300); break;
        case 'draft': tone(660, 0.5, 'sine', 0.12); tone(990, 0.6, 'sine', 0.08, 0.06); break;
        case 'place': tone(110, 0.25, 'triangle', 0.25, 0, 60); noise(0.12, 0.2, 200); break;
        case 'coin': tone(1320, 0.12, 'square', 0.05); tone(1760, 0.2, 'square', 0.05, 0.07); break;
        case 'error': tone(120, 0.2, 'square', 0.08); break;
        case 'unlock': noise(0.05, 0.3, 2500); noise(0.05, 0.3, 1800, 0.12); tone(880, 0.2, 'triangle', 0.08, 0.15); break;
        case 'force': noise(0.12, 0.35, 900); noise(0.18, 0.3, 400, 0.12); tone(90, 0.3, 'sawtooth', 0.06, 0.1, 60); break;
        case 'click': noise(0.03, 0.3, 3000); break;
        case 'swipe': noise(0.05, 0.12, 1800); break;
        case 'lever': noise(0.08, 0.3, 700); tone(220, 0.1, 'square', 0.04); break;
        case 'bell': tone(BELLS[arg], 0.9, 'sine', 0.22); tone(BELLS[arg] * 2.01, 0.5, 'sine', 0.06); break;
        case 'good': [523, 659, 784].forEach(function (f, i) { tone(f, 0.4, 'triangle', 0.12, i * 0.09); }); break;
        case 'syn': [784, 988, 1175].forEach(function (f, i) { tone(f, 0.5, 'sine', 0.09, i * 0.07); }); break;
        case 'secret': [440, 554, 659, 880].forEach(function (f, i) { tone(f, 0.7, 'sine', 0.1, i * 0.11); }); break;
        case 'win': [392, 523, 659, 784, 1046].forEach(function (f, i) { tone(f, 1.2, 'sine', 0.14, i * 0.15); }); break;
        case 'bad': tone(200, 0.4, 'sawtooth', 0.06, 0, 120); break;
        case 'travel': noise(0.6, 0.15, 260); tone(196, 0.9, 'sine', 0.08, 0.1, 147); break;
        case 'lantern': tone(1046, 0.6, 'sine', 0.08); tone(1568, 0.8, 'sine', 0.04, 0.05); noise(0.15, 0.1, 4000); break;
        case 'tile': tone(330 + (arg || 0) * 40, 0.12, 'triangle', 0.07); break;
      }
    }
    /* musique générative : nappe d'accords + boîte à musique, différente par niveau */
    var SCORES = {
      manoir: { chords: [[146.8, 174.6, 220], [116.5, 146.8, 174.6], [130.8, 164.8, 196], [110, 138.6, 164.8]], scale: [587, 659, 698, 784, 880, 1047, 1175], cut: 700, rate: [1.6, 3.4] },
      cave:   { chords: [[55, 82.4, 130.8], [43.7, 65.4, 110], [49, 73.4, 116.5], [41.2, 61.7, 98]], scale: [262, 311, 349, 392, 466, 523], cut: 380, rate: [2.6, 5] },
      parc:   { chords: [[196, 246.9, 293.7], [130.8, 164.8, 196], [146.8, 185, 220], [164.8, 196, 246.9]], scale: [784, 880, 988, 1175, 1319, 1568], cut: 1100, rate: [1.2, 2.8] },
      titre:  { chords: [[146.8, 174.6, 220], [130.8, 164.8, 196]], scale: [587, 698, 880, 1047], cut: 600, rate: [2.2, 4.4] }
    };
    function musicStart(name) {
      if (!ensure()) return;
      var sc = SCORES[name] || SCORES.manoir;
      if (music && music.name === name) return;
      musicStop(true);
      var bus = ctx.createGain(); bus.gain.value = 0; bus.connect(musicBus);
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = sc.cut; lp.Q.value = 0.4; lp.connect(bus);
      var voices = [0, 1, 2].map(function (i) {
        var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
        o1.type = 'sine'; o2.type = 'triangle'; o2.detune.value = 7;
        g.gain.value = i === 0 ? 0.13 : 0.08;
        o1.connect(g); o2.connect(g); g.connect(lp); o1.start(); o2.start();
        return { o1: o1, o2: o2 };
      });
      var m = { name: name, sc: sc, bus: bus, voices: voices, chord: -1, nextChord: 0, nextNote: 0, timer: null };
      function setChord() {
        m.chord = (m.chord + 1) % sc.chords.length;
        var c = sc.chords[m.chord], t = ctx.currentTime;
        voices.forEach(function (v, i) { v.o1.frequency.setTargetAtTime(c[i], t, 1.2); v.o2.frequency.setTargetAtTime(c[i] * 2, t, 1.2); });
      }
      setChord();
      bus.gain.setTargetAtTime(1, ctx.currentTime, 2.5);
      m.nextChord = ctx.currentTime + 9; m.nextNote = ctx.currentTime + 2;
      m.timer = setInterval(function () {
        if (!ctx) return;
        var now = ctx.currentTime;
        if (now >= m.nextChord) { setChord(); m.nextChord = now + 8 + Math.random() * 4; }
        if (now >= m.nextNote) {
          var f = sc.scale[Math.floor(Math.random() * sc.scale.length)];
          tone(f, 2.2, 'sine', 0.035, 0, 0, bus); tone(f * 2, 1.2, 'sine', 0.01, 0.01, 0, bus);
          if (Math.random() < 0.35) tone(sc.scale[Math.floor(Math.random() * sc.scale.length)], 1.8, 'sine', 0.025, 0.28, 0, bus);
          m.nextNote = now + sc.rate[0] + Math.random() * (sc.rate[1] - sc.rate[0]);
        }
      }, 250);
      music = m;
    }
    function musicStop(fast) {
      if (!music || !ctx) { music = null; return; }
      var m = music; music = null;
      clearInterval(m.timer);
      try {
        m.bus.gain.setTargetAtTime(0, ctx.currentTime, fast ? 0.4 : 1);
        setTimeout(function () { m.voices.forEach(function (v) { try { v.o1.stop(); v.o2.stop(); } catch (e) { /* déjà arrêté */ } }); }, fast ? 1600 : 3500);
      } catch (e) { /* rien */ }
    }
    function musicOn(on, name) {
      if (!ctx) { if (!on) return; if (!ensure()) return; }
      musicBus.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.8);
      if (on) musicStart(name); else musicStop();
    }
    return { play: play, ensure: ensure, music: musicOn, ready: function () { return !!ctx; } };
  })();
  function sfx(n, a) { try { Snd.play(n, a); } catch (e) { /* audio indisponible */ } }
  function syncAmbient() {
    try {
      var on = meta.settings.sound && meta.settings.ambient && Snd.ready();
      var name = screen === 'game' && st ? lvl() : 'titre';
      Snd.music(on, name);
    } catch (e) { /* rien */ }
  }
  function buzz(ms) { try { if (navigator.vibrate && !reduced() && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms); } catch (e) { /* rien */ } }
  function wake() { Snd.ensure(); syncAmbient(); }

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
    var where = inProgress ? (st.mode !== 'normal' ? R.MODES[st.mode].name + ' · ' : '') + 'Jour ' + st.day + ' · ' + st.res.steps + ' pas' : '';
    $('#b-continue').innerHTML = 'Continuer' + (inProgress ? '<small>' + esc(where) + '</small>' : '');
    $('#b-newday').textContent = meta.days === 0 ? 'Entrer dans le manoir' : 'Nouveau jour';
    $('#b-newday').classList.toggle('btn-main', !inProgress);
    $('#b-modes').innerHTML = 'Modes de jeu' + (meta.ngpReady ? '<small>Nouvelle Partie + disponible</small>' : '');
    $('#title-progress').textContent = meta.days ? L.summary(meta) : 'Aucune visite pour l’instant';
  }

  /* ================= toasts & conseils ================= */
  function toast(text, kind) {
    var box = $('#toasts');
    while (box.children.length > 3) box.removeChild(box.firstChild);
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    var ic = { clue: 'eye', gold: 'star', bad: 'hand', syn: 'spiral', secret: 'book', frag: 'seal' }[kind] || 'candle';
    el.innerHTML = svg(ic, 'tic') + '<span>' + esc(text) + '</span>';
    box.appendChild(el);
    var life = kind === 'clue' || kind === 'frag' ? 6500 : kind === 'secret' ? 4500 : 2800;
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 420); }, life);
  }
  function toastEvents(evs) {
    (evs || []).forEach(function (e, i) {
      var k = '';
      if (/^INDICE/.test(e)) k = 'clue';
      else if (/^FRAGMENT/.test(e)) k = 'frag';
      else if (/^SECRET/.test(e)) k = 'secret';
      else if (/^Synergie/.test(e)) k = 'syn';
      else if (/découverte|débloqué|résolue|Objet trouvé|Note ajoutée|Document retrouvé|Lanterne|Rénovation|passage secret/.test(e)) k = 'gold';
      else if (/^-\d|Mauvaise|bloque|se taisent|Fausse|voile|efface|ricanent/.test(e)) k = 'bad';
      if (/^Vous entrez/.test(e)) return;
      setTimeout(function () { toast(e, k); }, i * 160);
    });
    var list = evs || [];
    if (list.some(function (e) { return /^INDICE|^FRAGMENT/.test(e); })) sfx('win');
    else if (list.some(function (e) { return /^SECRET/.test(e); })) sfx('secret');
    if (list.some(function (e) { return /^Synergie/.test(e); })) { sfx('syn'); tip('syn'); }
  }
  var TIPS = {
    draft: ['Choisir un plan', 'Chaque carte est une pièce possible. Les gemmes paient les plans rares, les dés relancent le tirage. Regardez le nombre de nouvelles portes !'],
    locked: ['Porte verrouillée', 'Une clé l’ouvre. Sans clé, vous pouvez forcer la serrure, au prix de quelques pas.'],
    puzzle: ['Une énigme', 'Résolvez-la pour des récompenses — et, en haut du manoir, des indices pour le Seuil. Bloqué·e ? Un indice coûte 1 or (offert avec une loupe).'],
    lowsteps: ['Plus que 10 pas', 'Les chambres redonnent des pas, l’épicerie et le salon de thé en vendent. Pensez au sablier si vous en avez un.'],
    syn: ['Synergie', 'Certaines pièces s’entraident quand elles sont voisines. Les cartes l’annoncent par ✦.'],
    secret: ['Plus aucune porte ?', 'Le manoir cache toujours un passage : sondez les murs depuis le panneau.'],
    cave: ['Les Fondations', 'Sous le manoir, une seconde maison. Chaque énigme résolue ici peut livrer un fragment du plan originel (un par jour).'],
    parc: ['Le Parc', 'Allumez trois lanternes dans la journée, puis le fanal du Belvédère, tout au fond.'],
    reno: ['Rénovations', 'Dans le Carnet, onglet Pièces, vos éclats peuvent rénover une pièce pour toujours : elle rapportera davantage.'],
    modes: ['Modes de jeu', 'Promenade, Manoir du jour et défis vous attendent dans le menu « Modes de jeu ».']
  };
  var tipQueue = [], tipShown = false;
  function tip(id) {
    if (!meta || meta.tips[id] || !TIPS[id]) return;
    meta.tips[id] = 1; save();
    tipQueue.push(id);
    if (!tipShown) nextTip();
  }
  function nextTip() {
    var box = $('#tipbox');
    var id = tipQueue.shift();
    if (!id) { tipShown = false; box.hidden = true; return; }
    tipShown = true;
    box.innerHTML = '<span class="tip-ic">' + svg('candle') + '</span><div><b>' + esc(TIPS[id][0]) + '</b><p>' + esc(TIPS[id][1]) + '</p></div><button class="btn btn-sm" data-tip="ok">Compris</button>';
    box.hidden = false;
    box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
    clearTimeout(box._t);
    box._t = setTimeout(nextTip, 11000);
  }

  /* ================= mise en page ================= */
  function layout() {
    var wrap = $('#board-wrap');
    if (!wrap || !wrap.clientWidth) return;
    var cs = window.getComputedStyle(wrap);
    var w = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var h = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var orient = meta.settings.orient || 'auto';
    var cV = Math.floor(Math.min(w / 5, (h - 24) / 9, h / 9.42));
    var cH = Math.floor(Math.min((w - 30) / 9, (h - 4) / 5));
    var wide = $('#s-game').classList.contains('wide');
    var rot = orient === 'horizontal' || (orient === 'auto' && wide && cV < 60 && cH > cV * 1.15);
    var c, labels = false;
    if (rot) {
      c = Math.max(30, Math.min(cH, 112));
    } else {
      c = Math.max(30, Math.min(cV, 112));
      labels = (w - 5 * c) / 2 >= 26;
      if (!labels) { c = Math.floor(Math.min((w - 4) / 5, (h - 24) / 9, h / 9.42)); c = Math.max(30, Math.min(c, 112)); }
    }
    var names = c >= 86 && !rot;
    if (labels !== showLabels || names !== showNames || c !== cellPx || rot !== rotated) cellKey = [];
    showLabels = labels; showNames = names; rotated = rot;
    cellPx = c;
    document.documentElement.style.setProperty('--cell', c + 'px');
    var fr = $('#board-frame');
    fr.classList.toggle('labels', labels);
    fr.classList.toggle('names', names);
    fr.classList.toggle('tiny', c < 54);
    fr.classList.toggle('rot', rot);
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
        return '<div class="res r-' + d[0] + '" title="' + d[1] + '" role="img" aria-label="' + d[1] + '">' + A.res(d[0]) + '<b></b>' + (d[0] === 'steps' ? '<i class="bar"><i></i></i>' : '') + '</div>';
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
        if (v <= 10 && v > 0 && !st.over) tip('lowsteps');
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
    // bandeau d'objectif + mode
    var lv = R.LEVELS[lvl()];
    var m = mode();
    var txt = [];
    if (m.id !== 'normal') txt.push(m.name);
    if (st.ngp) txt.push('NG+' + st.ngp);
    if (lvl() === 'parc') txt.push('Lanternes ' + Math.min(3, st.flags.lanterns || 0) + '/3');
    if (lvl() === 'cave') txt.push('Fragments ' + Math.min(3, meta.fragments || 0) + '/3');
    var gl = esc(lv.banner) + (txt.length ? '<small class="gl-sub">' + esc(txt.join(' · ')) + '</small>' : '');
    if ($('#goal-label').innerHTML !== gl) $('#goal-label').innerHTML = gl;
  }

  function roomKinds(x, y) { return L.exits(st, x, y); }

  function boardCells() {
    var b = $('#board');
    if (b.children.length !== L.W * L.H) {
      var h = '';
      for (var y = 0; y < L.H; y++) for (var x = 0; x < L.W; x++) h += '<div class="cell" role="gridcell" data-x="' + x + '" data-y="' + y + '"></div>';
      b.innerHTML = h; cellKey = [];
    }
    return b.children;
  }
  function depthLabel(y) {
    var d = L.depthOf(y);
    if (lvl() === 'cave') return 'S' + (d + 1);
    if (lvl() === 'parc') return '';
    return String(d);
  }
  function renderBoard() {
    var cells = boardCells();
    var frame = $('#board-frame'), lv = lvl();
    if (lastLvl !== lv) { frame.classList.remove('lvl-manoir', 'lvl-cave', 'lvl-parc'); frame.classList.add('lvl-' + lv); lastLvl = lv; cellKey = []; }
    var fr = L.frontier(st), byTarget = {};
    fr.forEach(function (f) { var k = f.tx + ',' + f.ty; (byTarget[k] = byTarget[k] || []).push(f); });
    var goalName = R.LEVELS[lv].goalName;
    for (var y = 0; y < L.H; y++) for (var x = 0; x < L.W; x++) {
      var i = y * L.W + x, c = L.get(st, x, y), k = x + ',' + y, cls = 'cell', key, inner = '', label = '';
      var lab = showLabels && x === 0 ? '<span class="rowlab">' + depthLabel(y) + '</span>' : '';
      var isGoal = x === L.GOAL.x && y === L.GOAL.y;
      if (c) {
        var r = L.room(c.id), kinds = roomKinds(x, y), here = x === st.pos.x && y === st.pos.y;
        var fresh = seenCells[lv + k] !== c.id;
        var pz = c.puzzle ? (c.puzzle.solved ? 's' : c.puzzle.failed ? 'f' : 'p') : '';
        var lit = !!c.done.lantern || (c.id === 'belvedere' && st.flags.ending === 'parc');
        var reno = L.renoLevel(meta, c.id);
        key = 'R' + c.id + c.rot + c.doors.join('') + kinds.join('') + (here ? 'H' : '') + pz + (lit ? 'L' : '') + reno + showNames + showLabels;
        cls += ' has-room' + (here ? ' is-here' : '') + (isGoal ? ' goal-room' : '');
        label = r.name + (here ? ' (vous êtes ici)' : '') + (pz === 'p' ? ', énigme' : '');
        if (key !== cellKey[i]) {
          inner = lab + '<div class="room cat-' + r.cat + (fresh ? ' fresh' : '') + (here ? ' here' : '') + '">' +
            A.tile(c.id, c.doors, kinds, { here: here, lit: lit }) +
            (showNames ? '<div class="rname">' + esc(r.name) + '</div>' : '') +
            (pz === 'p' ? '<span class="badge q" title="Énigme">?</span>' : pz === 's' ? '<span class="badge ok" title="Énigme résolue">✓</span>' : '') +
            (r.special === 'down' || r.special === 'out' || r.special === 'up' || r.special === 'in' ? '<span class="badge lk" title="Passage">' + svg(r.special === 'down' ? 'stairs' : r.special === 'up' ? 'stairs' : 'door') + '</span>' : '') +
            (reno ? '<span class="badge rn" title="Rénovée">★</span>' : '') +
            '</div>';
        }
        seenCells[lv + k] = c.id;
      } else {
        delete seenCells[lv + k];
        var t = byTarget[k];
        key = 'E';
        if (t) {
          var near = t.some(function (f) { return f.x === st.pos.x && f.y === st.pos.y; });
          var allLocked = t.every(function (f) { return f.kind === 'locked'; });
          cls += ' target' + (near ? ' near' : '') + (allLocked ? ' locked' : '');
          key += 'T' + near + allLocked + t.map(function (f) { return f.d + f.kind; }).join('');
          label = allLocked ? 'Porte verrouillée' : 'Porte à ouvrir';
          inner += '<div class="ghost-room"></div>';
          t.forEach(function (f) {
            var s = L.opp(f.d), lk = f.kind === 'locked';
            inner += '<span class="spill-in s' + s + (lk ? ' locked' : '') + '"></span><span class="tdoor s' + s + (lk ? ' locked' : '') + '">' + svg(lk ? 'lock' : 'arch') + '</span>';
          });
        } else cls += ' fog';
        if (isGoal) {
          cls += ' ghost';
          key += 'G' + lv;
          label = goalName;
          inner += '<div class="ghost-in">' + svg(lv === 'parc' ? 'telescope' : 'seal') + '<span>' + esc(goalName) + '</span></div>';
        }
        key += showLabels;
        inner = lab + inner;
      }
      var el = cells[i];
      if (el.className !== cls) el.className = cls;
      if (key !== cellKey[i]) { el.innerHTML = inner; cellKey[i] = key; if (label) el.setAttribute('aria-label', label); else el.removeAttribute('aria-label'); }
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
  /* éclairs de synergie entre la pièce posée et ses voisines */
  function flashSynergy(x, y, list) {
    var layer = $('#syn-layer');
    if (!layer || !list || !list.length || reduced()) return;
    var h = '';
    list.forEach(function (p) {
      var cx = (x + p.x + 1) / 2, cy = (y + p.y + 1) / 2;
      h += '<span class="syn-link ' + (p.x === x ? 'v' : 'h') + '" style="transform:translate(' + (cx * cellPx) + 'px,' + (cy * cellPx) + 'px)"></span>';
      h += '<span class="syn-ring" style="transform:translate(' + (p.x * cellPx) + 'px,' + (p.y * cellPx) + 'px)"></span>';
    });
    layer.innerHTML = h;
    setTimeout(function () { layer.innerHTML = ''; }, 1500);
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
    note: ['Page du carnet', 'scroll'], lore: ['Document', 'scroll'], bless: ['Bénédiction', 'candle'], wish: ['Vœu (1 or)', 'fish'], bank: ['Coffre durable', 'coin'],
    sleep: ['Dormir : +3 éclats', 'bed'], lockAll: ['Verrouille ses portes', 'lock', true], seal: ['Quatre cadrans', 'seal'],
    trade: ['Clé contre 4 or', 'key'], forge: ['Clé pour 2 or', 'key'], lantern: ['Lanterne', 'lamp'], reno: ['Rénovations', 'hammer'],
    down: ['Vers les Fondations', 'stairs'], out: ['Vers le Parc', 'door'], up: ['Vers le manoir', 'stairs'], 'in': ['Vers le manoir', 'door'],
    crypt: ['Trois encoches', 'seal'], beacon: ['Le fanal', 'telescope']
  };
  function giveFx(p, h) {
    ['steps', 'keys', 'gems', 'gold', 'dice'].forEach(function (k) {
      if (p[k]) h.push('<span class="fx ' + (p[k] < 0 ? 'neg' : 'pos') + '">' + A.res(k) + (p[k] > 0 ? '+' : '−') + Math.abs(p[k]) + '</span>');
    });
  }
  function fxHtml(r, syn) {
    var h = [], p = L.placeGains(meta, r);
    giveFx(p, h);
    var tag = function (t, ic, bad, cls) { h.push('<span class="fx tag' + (bad ? ' neg' : '') + (cls ? ' ' + cls : '') + '">' + svg(ic) + esc(t) + '</span>'); };
    if (syn && syn.length) syn.forEach(function (s) {
      var g = s.give, k = Object.keys(g)[0];
      tag('✦ ' + L.room(s.with).name + ' : +' + g[k] + ' ' + { steps: 'pas', keys: 'clé', gems: 'gemme', gold: 'or', dice: 'dé' }[k], 'spiral', false, 'syn');
    });
    if (L.renoLevel(meta, r.id)) tag('Rénovée ' + '★'.repeat(L.renoLevel(meta, r.id)), 'hammer');
    if (r.enter && r.enter.free) tag('Entrée gratuite', 'stairs');
    if (r.enter && r.enter.extra) tag('+' + r.enter.extra + ' pas par passage', 'wave', true);
    if (r.passive && r.passive.draft) tag('+1 plan au tirage', 'book');
    if (r.passive && r.passive.rarity) tag('Plans rares plus fréquents', 'star');
    if (r.dig) tag('Terre meuble', 'shovel');
    if (r.chest) tag('Caisse à briser', 'hammer');
    if (r.shop) tag('Boutique', 'coin');
    if (r.puzzle) tag('Énigme', 'question');
    if (r.loot) tag(r.loot >= 1 ? 'Objet garanti' : 'Trouvaille possible', 'chest');
    if (r.syn && (!syn || !syn.length)) tag('Synergie possible', 'spiral');
    if (r.special && SPECIAL_FX[r.special]) tag(SPECIAL_FX[r.special][0], SPECIAL_FX[r.special][1], SPECIAL_FX[r.special][2]);
    if (r.where && r.where.edge) tag('Bord du manoir', 'leaf');
    return h.join('');
  }
  function rarityHtml(r) {
    if (!r.rarity) return '<span class="rar r0">secours</span>';
    var s = '';
    for (var i = 1; i <= 4; i++) s += '<i class="' + (i <= r.rarity ? 'on' : '') + '"></i>';
    return '<span class="rar r' + r.rarity + '" title="' + esc(R.RARITY[r.rarity]) + '">' + s + '<em>' + esc(R.RARITY[r.rarity]) + '</em></span>';
  }

  /* ---------- panneau / tiroir ---------- */
  var ACT_ICON = { dig: 'shovel', chest: 'hammer', shop: 'coin', puzzle: 'question', wish: 'fish', bank: 'coin', sleep: 'bed', seal: 'seal', arrive: 'seal',
    trade: 'key', forge: 'key', lantern: 'lamp', reno: 'hammer', travel: 'stairs', crypt: 'seal', beacon: 'telescope', search: 'eye' };
  var ACT_PRIO = ['seal', 'arrive', 'crypt', 'beacon', 'puzzle', 'lantern', 'travel', 'shop', 'reno', 'trade', 'forge', 'bank', 'wish', 'dig', 'chest', 'sleep'];
  function setSheet(open) { sheetOpen = !!open; $('#panel').classList.toggle('open', sheetOpen); $('#s-game').classList.toggle('sheet-open', sheetOpen); sheetShift(); }
  function sheetShift() {
    var fr = $('#board-frame');
    if (!fr) return;
    if (!sheetOpen || !st || $('#s-game').classList.contains('wide') || rotated) { fr.style.transform = ''; fr.setAttribute('data-shift', '0'); return; }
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
  function objectiveText() {
    var a = L.actOf(meta), m = mode();
    if (!m.story) return m.challenge ? 'Défi : atteindre le Seuil (étage 8) et le franchir.' : 'Score : pièces, hauteur, énigmes, synergies. Le Seuil rapporte gros.';
    if (lvl() === 'cave') return (meta.fragments || 0) >= 3 ? 'Les trois fragments sont réunis : rejoignez la Crypte, tout au fond.' : 'Résolvez une énigme des Fondations pour un fragment (' + (meta.fragments || 0) + '/3, un par jour).';
    if (lvl() === 'parc') return (st.flags.lanterns || 0) >= 3 ? 'Trois lanternes brillent : allumez le fanal du Belvédère.' : 'Allumez trois lanternes aujourd’hui (' + (st.flags.lanterns || 0) + '/3), puis le fanal du Belvédère.';
    if (a === 1) return L.cluesKnown(meta) < 4 ? 'Acte I — Trouvez les indices du Seuil (' + L.cluesKnown(meta) + '/4) : résolvez des énigmes à partir du ' + L.CLUE_DEPTH[L.cluesKnown(meta)] + 'e étage.' : 'Acte I — Vous connaissez la combinaison : rejoignez le Seuil de Laiton.';
    if (a === 2) return 'Acte II — Une trappe mène aux Fondations. Réunissez 3 fragments (' + (meta.fragments || 0) + '/3) puis ouvrez la Crypte.';
    if (a === 3) return 'Acte III — Une porte-fenêtre ouvre sur le Parc. Trois lanternes et le fanal.';
    return L.trueEligible(meta) ? 'Épilogue — Retournez à la Chambre Zéro. Cette fois, ne dessinez rien.' : 'Épilogue — Réunissez ' + R.TRUE_ENDING_DOCS + ' documents (' + L.docsCount(meta) + ') avant de rouvrir la Chambre Zéro.';
  }
  function renderPanel() {
    var c = L.here(st), r = L.room(c.id), h = '';
    var fr = L.frontier(st);
    var canOpen = st.res.keys + (st.items.passe || 0);
    var acts = L.roomActions(st, meta);
    var banner = '', bannerBtn = '';
    if (L.isExhausted(st)) {
      banner = '<b>Vous êtes épuisé·e.</b> Plus un seul pas possible aujourd’hui.' + (st.items.sablier ? ' Votre sablier peut encore vous sauver.' : '');
      bannerBtn = '<button class="btn btn-main btn-sm" data-act="endday">Terminer la journée</button>';
    } else if (!fr.length) {
      if (L.canSearchWalls(st)) {
        banner = 'Plus aucune porte à ouvrir… mais un mur sonne creux quelque part.';
        bannerBtn = '<button class="btn btn-main btn-sm" data-act="search">' + svg('eye') + '<span>Sonder les murs (' + L.SECRET_COST + ' pas)</span></button>';
        tip('secret');
      } else {
        banner = lvl() === 'manoir' ? 'Plus aucune porte à ouvrir. La nuit redessinera le manoir.' : 'Ce niveau est épuisé. Regagnez l’escalier ou le perron.';
        bannerBtn = '<button class="btn btn-sm" data-act="endday">Finir la journée</button>';
      }
    } else if (!canOpen && fr.every(function (f) { return f.kind === 'locked'; })) {
      banner = 'Toutes les portes restantes sont verrouillées. Sans clé, vous pouvez forcer une serrure (' + L.forceCost(st, meta) + ' pas) : touchez une porte rouge.';
      bannerBtn = '<button class="btn btn-sm" data-act="endday">Finir la journée</button>';
    }
    h += '<button class="sheet-grab" data-act="sheet" aria-label="Afficher les détails de la pièce"><span></span></button>';
    var prim = '';
    if (bannerBtn) prim = bannerBtn;
    else {
      var sorted = acts.filter(function (a) { return a.ok; }).sort(function (a, b) { return ACT_PRIO.indexOf(a.id) - ACT_PRIO.indexOf(b.id); });
      if (sorted.length) prim = '<button class="btn btn-main btn-sm act-prim" data-act="' + sorted[0].id + '">' + svg(ACT_ICON[sorted[0].id] || 'star') + '<span>' + esc(sorted[0].label) + '</span></button>';
    }
    var where = lvl() === 'manoir' ? 'Étage ' + L.depthOf(st.pos.y) : lvl() === 'cave' ? 'Fondations · S' + (L.depthOf(st.pos.y) + 1) : 'Parc';
    h += '<div class="peek cat-' + r.cat + (banner ? ' alert' : '') + '">' +
      '<div class="peek-thumb" data-act="sheet">' + A.tile(c.id, c.doors, roomKinds(st.pos.x, st.pos.y), { here: true, lit: !!c.done.lantern }) + '</div>' +
      '<div class="peek-txt" data-act="sheet"><div class="rcat">' + esc(where) + ' · ' + esc(R.CATS[r.cat].label) + '</div><h3>' + esc(r.name) + '</h3></div>' +
      '<div class="peek-acts">' + prim + '</div></div>';
    h += '<div class="pbody">';
    if (banner) h += '<div class="banner' + (L.isExhausted(st) ? '' : ' info') + '">' + banner + bannerBtn.replace('btn-sm', '') + '</div>';
    h += '<div class="rinfo cat-' + r.cat + '"><div class="rart">' + A.tile(c.id, c.doors, roomKinds(st.pos.x, st.pos.y), { here: true, lit: !!c.done.lantern }) + '</div><div class="rtxt"><div class="rcat">' + esc(R.CATS[r.cat].label) + ' · ' + esc(where.toLowerCase()) + '</div><h3>' + esc(r.name) + '</h3><p>' + esc(r.desc) + '</p></div></div>';
    var fx = fxHtml(r);
    if (fx) h += '<div class="fxs">' + fx + '</div>';
    if (acts.length) {
      h += '<div class="actions">' + acts.map(function (a) {
        return '<div class="act"><button class="btn' + (a.ok && (a.id === 'seal' || a.id === 'puzzle' || a.id === 'crypt' || a.id === 'beacon' || a.id === 'arrive') ? ' btn-main' : '') + '" data-act="' + a.id + '"' + (a.ok ? '' : ' disabled') + '>' + svg(ACT_ICON[a.id] || 'star') + '<span>' + esc(a.label) + '</span></button>' + (!a.ok && a.why ? '<span class="why">' + esc(a.why) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    h += '<div class="objective">' + svg('compass') + '<span>' + esc(objectiveText()) + '</span></div>';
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
      (mode().story ? '<div>' + svg('seal') + '<b>' + kn + '/4</b><span>indices du Seuil</span></div>' : '<div>' + svg('star') + '<b>' + L.score(st) + '</b><span>score du jour</span></div>') +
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
    if (r.puzzle && c.puzzle && !c.puzzle.solved && !c.puzzle.failed) tip('puzzle');
  }

  /* ================= actions ================= */
  function afterAction() { save(); render(); if (st.over) showEnd(); }
  function afterPlace(evs, x, y) {
    sfx('place'); buzz(18);
    save(); render();
    toastEvents(evs);
    if (st.fx && st.fx.length) flashSynergy(x, y, st.fx);
    if (st.over) showEnd();
  }

  function onCellTap(x, y) {
    if (animating || !st || st.over || st.draft) return;
    wake();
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
      if (x === L.GOAL.x && y === L.GOAL.y) toast(R.LEVELS[lvl()].goalName + ' attend ici. Trouvez une porte qui y mène.');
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
      case 'seal': if (mode().story) openSeal(); break;
      case 'wall': sfx('error'); buzz(30); var b = $('#board-stack'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); break;
      case 'tired': toast(r.reason || 'Trop fatigué·e.', 'bad'); sfx('error'); break;
      case 'placed': afterPlace(r.events, r.x, r.y); break;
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
      return 'unexplored';
    });
  }
  function showDraft() {
    var opts = L.currentDraft(st), dr = st.draft;
    if (!opts) return;
    sfx('draft');
    setSheet(false);
    tip('draft');
    var entry = L.opp(dr.d);
    var where = lvl() === 'manoir' ? 'étage ' + L.depthOf(dr.ty) : R.LEVELS[lvl()].name;
    var h = '<div class="draft-box lvl-' + lvl() + '"><div class="draft-head"><div class="dh-kicker">Porte ' + L.DIR_NAMES[dr.d] + ' · ' + esc(where) + '</div><h2>Choisissez un plan</h2>' +
      '<div class="dh-res"><span>' + A.res('gems') + st.res.gems + '</span><span>' + A.res('steps') + st.res.steps + '</span><span>' + A.res('dice') + st.res.dice + '</span></div></div>';
    h += '<div class="cards n' + opts.length + '" id="cards">';
    opts.forEach(function (o, i) {
      var r = L.room(o.id), doors = L.rotDoors(r.shape, o.rot);
      var afford = r.cost <= st.res.gems;
      var outs = previewKinds(doors, dr.tx, dr.ty, entry).filter(function (k) { return k === 'unexplored'; }).length;
      var syn = L.synPreview(st, o.id, dr.tx, dr.ty);
      h += '<button class="card cat-' + r.cat + (afford ? '' : ' poor') + (syn.length ? ' has-syn' : '') + '" data-pick="' + i + '"' + (afford ? '' : ' aria-disabled="true"') + ' style="--i:' + i + '">' +
        '<div class="card-top"><span class="ccat">' + esc(R.CATS[r.cat].label) + '</span>' + rarityHtml(r) + '</div>' +
        '<div class="card-art">' + A.tile(o.id, doors, previewKinds(doors, dr.tx, dr.ty, entry), { here: true }) +
        (!meta.discovered[o.id] ? '<span class="newtag">Nouveau</span>' : '') + (syn.length ? '<span class="syntag">✦ Synergie</span>' : '') + '<span class="kbd-n">' + (i + 1) + '</span></div>' +
        '<div class="cname">' + esc(r.name) + (L.renoLevel(meta, o.id) ? ' <span class="star">★</span>' : '') + '</div>' +
        '<div class="cdoors">' + outs + (outs > 1 ? ' nouvelles portes' : outs === 1 ? ' nouvelle porte' : ' — impasse') + '</div>' +
        '<div class="fxs">' + fxHtml(r, syn) + '</div>' +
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
    var first = cards.querySelector('.card:not(.poor)');
    if (first && HOVER) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) { /* rien */ } }, 60);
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
      setTimeout(function () { picking = false; closeDraft(); afterPlace(r.events, r.x, r.y); }, 260);
    } else { closeDraft(); afterPlace(r.events, r.x, r.y); }
  }

  /* ---------- modales ---------- */
  var modalRender = null, modalHandlers = {}, lastFocus = null;
  function openModal(fn) {
    modalRender = fn; lastFocus = document.activeElement;
    refreshModal(); $('#overlay-modal').classList.add('open'); var m = $('#modal'); m.scrollTop = 0;
    setTimeout(function () { var b = m.querySelector('.btn-main:not([disabled]), button:not(.close):not([disabled])'); if (b && HOVER) try { b.focus({ preventScroll: true }); } catch (e) { /* rien */ } }, 30);
  }
  function refreshModal() { if (modalRender) { var m = $('#modal'), sc = m.scrollTop; m.innerHTML = modalRender(); m.scrollTop = sc; } }
  function closeModal() { $('#overlay-modal').classList.remove('open'); modalRender = null; modalHandlers = {}; ui.hintMsg = ''; if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* rien */ } }
  function closeBtn() { return '<button class="icon-btn close" data-m="close" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg></button>'; }
  function mhead(icon, title) { return '<div class="mhead">' + (icon ? '<span class="mic">' + svg(icon) + '</span>' : '') + '<h2>' + esc(title) + '</h2></div>'; }
  function confirmModal(title, text, okLabel, onOk) {
    modalHandlers = { ok: function () { closeModal(); onOk(); }, no: closeModal };
    openModal(function () {
      return mhead('moon', title) + '<p>' + esc(text) + '</p><div class="menu"><button class="btn btn-main" data-m="ok">' + esc(okLabel) + '</button><button class="btn" data-m="no">Annuler</button></div>';
    });
  }

  function lockedModal(d) {
    tip('locked');
    modalHandlers = {
      key: function () { unlockWith(d, false); },
      passe: function () { unlockWith(d, true); },
      force: function () {
        var r = L.forceDoor(st, meta, d);
        if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; }
        sfx('force'); buzz([20, 40, 20]); closeModal(); toastEvents(r.events); save(); render();
        setTimeout(function () { doDoor(d); }, 280);
      },
      no: closeModal
    };
    var ty = st.pos.y + L.DY[d], tx = st.pos.x + L.DX[d];
    var isGoal = tx === L.GOAL.x && ty === L.GOAL.y;
    var fc = L.forceCost(st, meta);
    openModal(function () {
      return closeBtn() + mhead('lock', isGoal ? 'La porte de ' + R.LEVELS[lvl()].goalName.replace(/^L[ae] /, '').toLowerCase() : 'Porte verrouillée') +
        '<div class="lock-art">' + A.glyph('lock', 'big-lock') + '</div><p class="center">' +
        (isGoal ? 'Derrière cette porte se trouve ' + R.LEVELS[lvl()].goalName.toLowerCase() + '. Elle est fermée à clé.' : 'Cette porte, vers le ' + L.DIR_NAMES[d] + ', est fermée à clé.') + '</p>' +
        '<div class="menu"><button class="btn btn-main" data-m="key"' + (st.res.keys ? '' : ' disabled') + '>' + A.res('keys') + '<span>Utiliser une clé (' + st.res.keys + ')</span></button>' +
        (st.items.passe ? '<button class="btn" data-m="passe">' + svg('key') + '<span>Utiliser le passe-partout</span></button>' : '') +
        '<button class="btn" data-m="force"' + (st.res.steps >= fc + 1 ? '' : ' disabled') + '>' + svg('hammer') + '<span>Forcer la serrure · ' + fc + ' pas</span></button>' +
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
            '<button class="btn btn-sm" data-m="buy" data-arg="' + i + '"' + (o.ok ? '' : ' disabled') + '>' + (o.owned ? 'Possédé' : o.sold ? 'Vendu' : o.banned ? 'Interdit' : o.price + ' or') + '</button></div>';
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
  /* atelier du restaurateur : rénover à l'or */
  function renoList() {
    return Object.keys(meta.discovered).map(function (id) { return L.room(id); })
      .filter(function (r) { return r && L.renovatable(r); })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
  }
  function openReno() {
    modalHandlers = { reno: function (id) { var r = L.renovate(meta, id, st); if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; } sfx('good'); toastEvents(r.events); save(); render(); refreshModal(); } };
    openModal(function () {
      var list = renoList();
      return closeBtn() + mhead('hammer', 'Atelier du restaurateur') + '<p>Une pièce rénovée rapporte davantage, pour toujours : +2 pas ou +1 ressource par niveau. Votre bourse : ' + A.res('gold') + '<b>' + st.res.gold + '</b> or.</p>' +
        '<div class="offers">' + (list.length ? list.map(function (r) {
          var lv = L.renoLevel(meta, r.id), cost = L.renoGoldCost(r, lv), max = lv >= L.RENO_MAX;
          return '<div class="offer"><span class="othumb">' + A.tile(r.id, L.rotDoors(r.shape, 0), null) + '</span><span class="olabel"><b>' + esc(r.name) + ' ' + '<span class="stars">' + '★'.repeat(lv) + '☆'.repeat(L.RENO_MAX - lv) + '</span></b><small>' + fxHtml(r).replace(/<span class="fx tag[\s\S]*$/, '') + '</small></span>' +
            '<button class="btn btn-sm" data-m="reno" data-arg="' + r.id + '"' + (!max && st.res.gold >= cost ? '' : ' disabled') + '>' + (max ? 'Terminé' : cost + ' or') + '</button></div>';
        }).join('') : '<p class="muted">Découvrez des pièces qui rapportent quelque chose pour les rénover.</p>') + '</div>';
    });
  }

  /* énigmes */
  function puzzleDone(r) {
    if (r.solved) { sfx('good'); celebrate(); } else if (r.failed) sfx('bad');
    if (r.solved || r.failed) { closeModal(); toastEvents(r.events); afterAction(); return true; }
    return false;
  }
  function celebrate() {
    if (reduced()) return;
    var v = $('#veil'); v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash');
  }
  function hintRow(p) {
    var avail = L.hintAvailable(st, p), price = L.hintPrice(st, p);
    var lab = price ? 'Indice · 1 or' : 'Indice (loupe)';
    return '<div class="hint-row">' + (ui.hintMsg ? '<p class="hint-msg">' + svg('candle') + '<span>' + esc(ui.hintMsg) + '</span></p>' : '') +
      (avail ? '<button class="btn btn-sm" data-m="hint"' + (st.res.gold >= price ? '' : ' disabled') + '>' + svg('eye') + '<span>' + lab + '</span></button>' : '') + '</div>';
  }
  function hintHandler() {
    var r = L.puzzleHint(st, meta);
    if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; }
    ui.hintMsg = r.hint.text;
    if (r.hint.type === 'lock') ui.lockDial[r.hint.i] = r.hint.v;
    sfx('click'); save(); renderHUD(); refreshModal();
  }
  function openPuzzle() {
    var p = L.puzzleHere(st);
    if (!p) return;
    ui.hintMsg = '';
    ({ lock: openLock, levers: openLevers, riddle: openRiddle, melody: openMelody, tiles: openTiles, sequence: openSequence, cipher: openCipher, truth: openTruth }[p.type] || function () {})();
  }
  function openLock() {
    var p0 = L.puzzleHere(st);
    ui.lockDial = [1, 1, 1];
    (p0.revealed || []).forEach(function (i) { ui.lockDial[i] = p0.code[i]; });
    modalHandlers = {
      up: function (i) { ui.lockDial[i] = ui.lockDial[i] % 6 + 1; sfx('click'); refreshModal(); },
      down: function (i) { ui.lockDial[i] = (ui.lockDial[i] + 4) % 6 + 1; sfx('click'); refreshModal(); },
      hint: hintHandler,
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
      h += '<div class="dials">' + ui.lockDial.map(function (v, i) {
        var known = (p.revealed || []).indexOf(i) >= 0;
        return '<div class="dial"><button class="arrow" data-m="up" data-arg="' + i + '" aria-label="Molette ' + (i + 1) + ' : plus">▲</button><div class="face' + (known ? ' known' : '') + '" aria-live="polite">' + v + '</div><button class="arrow" data-m="down" data-arg="' + i + '" aria-label="Molette ' + (i + 1) + ' : moins">▼</button></div>';
      }).join('') + '</div>';
      h += '<div class="row center"><button class="btn btn-main btn-auto" data-m="go">Essayer</button><span class="muted">' + (p.max - p.guesses.length) + ' essai(s) restant(s)</span></div>';
      if (p.guesses.length) h += '<div class="guesses">' + p.guesses.map(function (g) {
        return '<div><span>' + g.g.join(' ') + '</span><span class="pegs"><span class="ok">' + '●'.repeat(g.ok) + '</span><span class="near">' + '○'.repeat(g.near) + '</span>' + (g.ok + g.near === 0 ? '—' : '') + '</span></div>';
      }).join('') + '</div>';
      return h + hintRow(p);
    });
  }
  function openLevers() {
    modalHandlers = {
      pull: function (i) { var r = L.pullLever(st, meta, +i); sfx('lever'); buzz(10); save(); ui.hintMsg = ''; if (!puzzleDone(r)) refreshModal(); },
      hint: hintHandler
    };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      return closeBtn() + mhead('lever', 'Salle des leviers') + '<p>Chaque levier entraîne ses voisins dans son mouvement. Relevez-les tous.</p>' +
        '<div class="levers">' + p.levers.map(function (u, i) { return '<button class="lever ' + (u ? 'up' : 'down') + (p.hintLever === i ? ' hinted' : '') + '" data-m="pull" data-arg="' + i + '" aria-label="Levier ' + (i + 1) + (u ? ', relevé' : ', baissé') + '"><span></span></button>'; }).join('') + '</div>' +
        '<p class="muted center">' + p.moves + ' mouvement(s)</p>' + hintRow(p);
    });
  }
  function openTiles() {
    modalHandlers = {
      press: function (i) { var r = L.pressTile(st, meta, +i); sfx('tile', +i); buzz(8); save(); ui.hintMsg = ''; if (!puzzleDone(r)) refreshModal(); },
      hint: hintHandler
    };
    var room = L.room(L.here(st).id);
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      return closeBtn() + mhead('grid', room.name) + '<p>Neuf lampes. Toucher une lampe inverse aussi ses voisines du dessus, du dessous et des côtés. Allumez-les toutes.</p>' +
        '<div class="tiles">' + p.lights.map(function (on, i) { return '<button class="tilebtn ' + (on ? 'on' : 'off') + (p.hint === i ? ' hinted' : '') + '" data-m="press" data-arg="' + i + '" aria-label="Lampe ' + (i + 1) + (on ? ', allumée' : ', éteinte') + '"><span></span></button>'; }).join('') + '</div>' +
        '<p class="muted center">' + p.moves + ' mouvement(s) · ' + p.lights.filter(Boolean).length + '/9 allumées</p>' + hintRow(p);
    });
  }
  function choiceModal(icon, title, intro, question, answers, removed, handler) {
    return closeBtn() + mhead(icon, title) + '<p class="muted">' + intro + '</p><div class="riddle-q">' + question + '</div>' +
      '<div class="answers">' + answers.map(function (a, k) {
        if (removed.indexOf(k) >= 0) return '<button class="btn struck" disabled>' + esc(a) + '</button>';
        return '<button class="btn" data-m="' + handler + '" data-arg="' + k + '">' + esc(a) + '</button>';
      }).join('') + '</div>';
  }
  function openRiddle() {
    modalHandlers = { ans: function (k) { var r = L.answerRiddle(st, meta, +k); save(); puzzleDone(r); }, hint: hintHandler };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      var q = R.RIDDLES[p.ri];
      return choiceModal('question', 'Énigme', 'Une seule tentative. Une erreur coûte 2 pas.', '« ' + esc(q.q) + ' »', p.opts.map(function (ai) { return q.a[ai]; }), p.removed, 'ans') + hintRow(p);
    });
  }
  function openSequence() {
    modalHandlers = { ans: function (k) { var r = L.answerSequence(st, meta, +k); save(); puzzleDone(r); }, hint: hintHandler };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      var q = R.SEQUENCES[p.si];
      return choiceModal('eye', 'Suite gravée', 'Quel signe complète la suite ? Une seule tentative.', '<span class="seq">' + esc(q.q) + '</span>', p.opts.map(function (ai) { return q.a[ai]; }), p.removed, 'ans') + hintRow(p);
    });
  }
  function openCipher() {
    modalHandlers = { ans: function (k) { var r = L.answerCipher(st, meta, +k); save(); puzzleDone(r); }, hint: hintHandler };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      var intro = 'Chaque lettre a glissé du même nombre de rangs dans l’alphabet. Quel mot se cache dessous ?' + (p.showShift ? ' <b class="gold">Décalage : ' + p.shift + '.</b>' : '');
      var alpha = p.showShift ? '<div class="alpha">' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(function (ch, i) { return '<span><b>' + String.fromCharCode(65 + (i + p.shift) % 26) + '</b>' + ch + '</span>'; }).join('') + '</div>' : '';
      return choiceModal('scroll', 'Lettre chiffrée', intro, '<span class="cipher">' + esc(p.enc.split('').join(' ')) + '</span>', p.opts, p.removed, 'ans') + alpha + hintRow(p);
    });
  }
  function openTruth() {
    modalHandlers = { ans: function (k) { var r = L.answerTruth(st, meta, +k); save(); puzzleDone(r); }, hint: hintHandler };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      var rule = p.rule === 'one_true' ? 'Un seul des trois dit la vérité.' : 'Un seul des trois ment.';
      var h = closeBtn() + mhead('frame', 'Les trois portraits') + '<p>Une clé est cachée derrière l’un des portraits. <b>' + rule + '</b> Une seule tentative.</p><div class="portraits">';
      [0, 1, 2].forEach(function (k) {
        var out = p.removed.indexOf(k) >= 0;
        h += '<div class="portrait' + (out ? ' out' : '') + '"><div class="pframe">' + svg('frame') + '</div><b>' + esc(L.PORTRAITS[k].replace(/^l[ae] /, '').replace(/^./, function (c) { return c.toUpperCase(); })) + '</b><q>' + esc(L.truthText(p, k).replace(/[«»]/g, '').trim()) + '</q>' +
          '<button class="btn btn-sm" data-m="ans" data-arg="' + k + '"' + (out ? ' disabled' : '') + '>Regarder derrière</button></div>';
      });
      return h + '</div>' + hintRow(p);
    });
  }
  var BELL_COLORS = ['#d98a3a', '#4fa36a', '#4f7fd1', '#9a6ad1'];
  function openMelody() {
    ui.melIn = [];
    modalHandlers = {
      listen: function () { playSeq(); },
      hint: hintHandler,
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
      var hintSeq = p.hintNotes ? '<div class="seq-hint">' + p.seq.slice(0, p.hintNotes).map(function (n) { return '<i style="--b:' + BELL_COLORS[n] + '"></i>'; }).join('') + '</div>' : '';
      return closeBtn() + mhead('bell', 'Salon de musique') + '<p>Écoutez l’air des quatre cloches, puis rejouez-le. ' + p.tries + ' essai(s).</p>' +
        '<div class="bells">' + BELL_COLORS.map(function (c, i) { return '<button class="bell" id="bell' + i + '" style="--b:' + c + '" data-m="bell" data-arg="' + i + '" aria-label="Cloche ' + (i + 1) + '">' + svg('bell') + '</button>'; }).join('') + '</div>' +
        '<div class="seq-dots">' + [0, 1, 2, 3, 4].map(function (i) { return '<span class="' + (i < ui.melIn.length ? 'on' : '') + '"></span>'; }).join('') + '</div>' + hintSeq +
        '<div class="row center mt"><button class="btn btn-main btn-auto" data-m="listen">Écouter l’air</button></div>' + hintRow(p);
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
        return '<div class="dial"><button class="arrow" data-m="up" data-arg="' + i + '" aria-label="Cadran ' + (i + 1) + ' : signe suivant">▲</button><div class="face' + (meta.clues[i] ? ' known' : '') + '" title="' + esc(s.name) + '">' + svg(s.glyph) + '</div><small class="muted">' + esc(s.name) + '</small><button class="arrow" data-m="down" data-arg="' + i + '" aria-label="Cadran ' + (i + 1) + ' : signe précédent">▼</button></div>';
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

  function doTravel() {
    var r = L.travel(st, meta);
    if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; }
    sfx('travel'); buzz(25);
    var v = $('#veil'); v.classList.remove('travel'); void v.offsetWidth; if (!reduced()) v.classList.add('travel');
    seenCells = {}; cellKey = [];
    save();
    setTimeout(function () { render(); syncAmbient(); toastEvents(r.events); if (r.level === 'cave') tip('cave'); if (r.level === 'parc') tip('parc'); }, reduced() ? 0 : 260);
  }

  function panelAction(a) {
    if (animating) return;
    var r;
    wake();
    switch (a) {
      case 'sheet': setSheet(!sheetOpen); break;
      case 'dig': r = L.dig(st); if (r.ok) { sfx('coin'); toastEvents(r.events); afterAction(); } break;
      case 'chest': r = L.breakChest(st); if (r.ok) { sfx('place'); toastEvents(r.events); afterAction(); } break;
      case 'wish': r = L.wish(st, meta); if (r.ok) { sfx('coin'); toastEvents(r.events); afterAction(); } break;
      case 'trade': case 'forge': r = L.trade(st, meta); if (r.ok) { sfx('unlock'); toastEvents(r.events); afterAction(); } else toast(r.reason, 'bad'); break;
      case 'lantern': r = L.lightLantern(st, meta); if (r.ok) { sfx('lantern'); toastEvents(r.events); afterAction(); } break;
      case 'travel': doTravel(); break;
      case 'search': r = L.searchWalls(st, meta); if (r.ok) { sfx('secret'); buzz(20); toastEvents(r.events); afterAction(); } else toast(r.reason, 'bad'); break;
      case 'crypt': r = L.layFragments(st, meta); if (r.ok) { sfx('win'); save(); showEnd(); } else toast(r.reason, 'bad'); break;
      case 'beacon': r = L.lightBeacon(st, meta); if (r.ok) { sfx('win'); save(); showEnd(); } else toast(r.reason, 'bad'); break;
      case 'arrive': r = L.arrive(st, meta); if (r.ok) { sfx('win'); save(); showEnd(); } break;
      case 'reno': openReno(); break;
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
  function newDay(modeId) {
    modeId = modeId || 'normal';
    var seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) | 0;
    if (R.MODES[modeId].daily) { var key = L.dailyKey(); meta.flags.pendingDaily = key; seed = L.dailySeed(key); }
    st = L.newDay(meta, seed, modeId);
    seenCells = {}; lastRes = {}; cellKey = []; lastLvl = null;
    save();
    setSheet(false);
    showScreen('game');
    toast((modeId !== 'normal' ? R.MODES[modeId].name + ' — ' : '') + 'Jour ' + st.day + ' — ' + st.res.steps + ' pas devant vous.', 'gold');
    if (!meta.flags.intro) {
      meta.flags.intro = true; save();
      modalHandlers = { ok: closeModal };
      openModal(function () {
        return mhead('door', 'Bienvenue au manoir') +
          '<p>Chaque nuit, le manoir se redessine. Vous partez du <b>Hall</b>, en bas, avec un nombre limité de <b>pas</b>.</p>' +
          '<p>Ouvrir une porte inconnue vous laisse <b>choisir le plan</b> de la pièce qui apparaîtra derrière. Certaines coûtent des gemmes, d’autres redonnent des pas, cachent des énigmes, des pièges ou des <b>synergies</b> avec leurs voisines.</p>' +
          '<p>Les portes du haut sont souvent <b>verrouillées</b> : gardez vos clés, ou forcez-les au prix de quelques pas. Tout au sommet, au centre, le <b>Seuil de Laiton</b> et ses quatre cadrans mènent à la <b>Chambre Zéro</b>.</p>' +
          '<p>Et ce n’est que le début : sous la maison et autour d’elle, d’autres secrets attendent.</p>' +
          '<div class="menu"><button class="btn btn-main" data-m="ok">En route</button></div>';
      });
    } else if (meta.stats.daysDone >= 3) tip('modes');
  }
  function endDayNow(reason) {
    if (!st || st.over) { showEnd(); return; }
    L.endDay(st, meta, reason);
    save(); showEnd();
  }
  var REASONS = {
    fatigue: 'Vos jambes refusent un pas de plus.', repos: 'Vous vous endormez dans un fauteuil.', sommeil: 'Une nuit profonde dans le lit clos.',
    abandon: 'Vous avez quitté le manoir avant la nuit.', victoire: 'La porte de laiton s’est ouverte.', 'bloqué': 'Plus aucune porte à franchir.',
    arrivee: 'Vous avez franchi le Seuil.', fondations: 'La Pierre angulaire s’est refermée sur les fragments.', parc: 'Le fanal brille au-dessus du domaine.'
  };
  function miniPlan() {
    var h = '<div class="plan" aria-label="Plan du jour">';
    var grid = lvl() === 'manoir' ? st.grid : (st.levels.manoir ? st.levels.manoir.grid : st.grid);
    for (var y = 0; y < L.H; y++) for (var x = 0; x < L.W; x++) {
      var c = grid[y * L.W + x];
      var isLast = lvl() === 'manoir' && x === st.pos.x && y === st.pos.y;
      h += c ? '<div class="pc' + (isLast ? ' last' : '') + '">' + A.tile(c.id, c.doors, null) + '</div>' : '<div class="pc empty' + (x === L.GOAL.x && y === L.GOAL.y ? ' goal' : '') + '"></div>';
    }
    return h + '</div>';
  }
  function showEnd() {
    closeDraft(); closeModal(); $('#overlay-pause').classList.remove('open');
    var rc = st.recap;
    if (!rc) return;
    var h = '<div class="end-grid"><div class="end-main">';
    var md = R.MODES[rc.mode || 'normal'];
    var choices = L.endingChoices(st, meta);
    if (rc.won) {
      h += '<div class="end-kicker">Cycle ' + rc.cycle + '</div><h2>La Chambre Zéro</h2>';
      if (!rc.ending) {
        h += '<p class="epilogue">Derrière la porte de laiton, une pièce vide, parfaitement carrée. Au centre, une table à dessin et un plan vierge, signé d’avance de votre nom. Un crayon attend.</p>' +
          '<div class="choices"><div class="choices-t">Que faites-vous du plan vierge ?</div>' +
          '<button class="btn btn-main" data-end="ending" data-arg="architecte">' + svg('compassdraw') + '<span>Le signer et dessiner</span></button>' +
          '<button class="btn" data-end="ending" data-arg="evade">' + svg('door') + '<span>Le déchirer et sortir</span></button>' +
          (choices.indexOf('vraie') >= 0 ? '<button class="btn btn-true" data-end="ending" data-arg="vraie">' + svg('star') + '<span>Ne rien dessiner</span></button>' :
            (L.actOf(meta) >= 4 ? '<p class="muted small">Une troisième voie existe peut-être… il vous faudrait davantage de documents (' + L.docsCount(meta) + '/' + R.TRUE_ENDING_DOCS + ').</p>' : '')) +
          '</div>';
      } else {
        var E = R.ENDINGS[rc.ending];
        h += '<div class="ending-k">' + esc(E.kicker) + ' — ' + esc(E.name) + '</div><p class="epilogue">' + esc(E.text) + '</p>';
        if (rc.ending === 'vraie') h += '<p class="reason gold">Vous avez percé le mystère des Vasseur. Une <b>Nouvelle Partie +</b> vous attend dans « Modes de jeu ».</p>';
        else if (L.actOf(meta) === 2 && meta.history.length <= 1) h += '<p class="reason">Une trappe vient d’apparaître dans les plans du manoir. Les Fondations vous attendent.</p>';
      }
      h += '<p class="reason">Cycle ' + rc.cycle + ' achevé le jour ' + rc.day + '. Les cadrans ont changé : un nouveau mystère commence.</p>';
    } else if (rc.ending) {
      var E2 = R.ENDINGS[rc.ending];
      h += '<div class="end-kicker">' + esc(E2.kicker) + '</div><h2>' + esc(E2.name) + '</h2><p class="epilogue">' + esc(E2.text) + '</p>';
      if (rc.ending === 'fondations') h += '<p class="reason">Des portes-fenêtres apparaissent désormais dans les plans : le Parc vous attend.</p>';
      if (rc.ending === 'parc') h += '<p class="reason">Il ne reste qu’une vérité : retournez à la Chambre Zéro' + (L.trueEligible(meta) ? '.' : ' avec ' + R.TRUE_ENDING_DOCS + ' documents (' + L.docsCount(meta) + ').') + '</p>';
    } else if (md.score) {
      h += '<div class="end-kicker">' + esc(md.name) + (rc.mode === 'quotidien' ? ' · ' + esc(st.dailyKey || '') : '') + '</div><h2>' + (rc.arrived ? 'Seuil franchi !' : 'Fin du jour ' + rc.day) + '</h2>' +
        '<div class="score-big"><span>Score</span><b>' + rc.score + '</b>' + (rc.best ? '<em>Nouveau record</em>' : '') + '</div><p class="reason">' + esc(REASONS[rc.reason] || '') + '</p>';
    } else {
      h += '<div class="end-kicker">' + (md.id !== 'normal' ? esc(md.name) + ' · ' : '') + 'Le manoir s’endort</div><h2>Fin du jour ' + rc.day + '</h2><p class="reason">' + esc(REASONS[rc.reason] || '') + '</p>';
    }
    var stat = function (ic, v, l) { return '<div class="stat">' + svg(ic) + '<b>' + v + '</b><span>' + l + '</span></div>'; };
    h += '<div class="stats-grid">' + stat('door', rc.placed, 'pièces posées') + stat('stairs', rc.maxDepth + '/8', 'étage atteint') + stat('foot', rc.moves, 'déplacements') + stat('question', rc.puzzles, 'énigmes') + stat('spiral', rc.syn || 0, 'synergies') + stat('coin', rc.gold, 'or perdu') + '</div>';
    var chips = function (t, arr) { return '<h4>' + t + '</h4><div class="chips">' + arr.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>'; };
    if (rc.levels && rc.levels.length) chips('', []);
    if (rc.newRooms.length) h += chips('Nouvelles pièces', rc.newRooms.map(function (id) { return L.room(id).name; }));
    if (rc.clues.length && !rc.won) h += chips('Indices trouvés', rc.clues.map(function (d) { return 'Cadran ' + (d + 1) + ' : ' + R.SYMBOLS[meta.code[d]].name; }));
    if (rc.fragments) h += chips('Fragments du plan', ['+' + rc.fragments + ' (total ' + Math.min(3, meta.fragments || 0) + '/3)']);
    var docs = rc.notes.map(function (n) { return R.NOTES[n].t; }).concat((rc.lore || []).map(function (id) { return R.LORE.filter(function (d) { return d.id === id; })[0].t; }));
    if (docs.length) h += chips('Documents', docs);
    if (rc.secrets && rc.secrets.length) h += chips('Secrets de l’almanach', rc.secrets.map(function (id) { return R.SECRETS.filter(function (s) { return s.id === id; })[0].name; }));
    if (rc.unlocks.length) h += chips('Plans débloqués', rc.unlocks.map(function (k) { return L.room(k).name; }));
    if (rc.items.length) h += chips('Objets laissés derrière', rc.items.map(function (k) { return R.ITEMS[k].name; }));
    h += '<div class="shards">' + A.res('shards') + '<span>+' + rc.shards + ' éclats de mémoire</span><small>total ' + meta.shards + '</small></div>';
    h += '<div class="menu end-menu"><button class="btn btn-main" data-end="new">' + (md.id !== 'normal' && md.id !== 'promenade' ? 'Nouvelle journée' : 'Nouveau jour') + '</button>' +
      (md.id !== 'normal' ? '<button class="btn" data-end="again">' + esc(md.daily ? 'Rejouer le manoir du jour' : 'Rejouer : ' + md.name) + '</button>' : '') +
      '<button class="btn" data-end="carnet">Carnet · Héritage</button><button class="btn" data-end="title">Écran titre</button></div>';
    h += '</div><div class="end-plan"><div class="plan-t">Plan du manoir</div>' + miniPlan() + '</div></div>';
    var sh = $('#end-sheet');
    sh.className = 'sheet' + (rc.won || rc.ending ? ' win' : '') + (rc.ending === 'vraie' ? ' true' : '');
    sh.innerHTML = h;
    showScreen('end');
    $('#s-end').scrollTop = 0;
    if (meta.shards >= 6 && L.discoveredCount(meta) >= 8) tip('reno');
  }

  /* ================= modes ================= */
  function openModes() {
    var chUnlocked = meta.stats.daysDone >= 3;
    modalHandlers = {
      start: function (id) {
        closeModal();
        if (st && !st.over) confirmModal('Commencer : ' + R.MODES[id].name + ' ?', 'La journée en cours sera terminée (ses éclats vous sont acquis).', 'Commencer', function () { L.endDay(st, meta, 'abandon'); newDay(id); });
        else newDay(id);
      },
      ngp: function () {
        closeModal();
        confirmModal('Nouvelle Partie + ?', 'Le mystère recommence depuis l’Acte I, plus exigeant : plus de serrures, moins de pas, plus de malédictions — et davantage d’éclats. Votre carnet, vos rénovations et votre Héritage sont conservés.', 'Recommencer le mystère', function () {
          var r = L.startNGPlus(meta);
          if (r.ok) { sfx('secret'); toastEvents(r.events); toast('Nouvelle Partie + ' + meta.ngp + ' — le manoir vous attend.', 'gold'); save(); updateTitle(); }
        });
      }
    };
    openModal(function () {
      var key = L.dailyKey(), best = meta.daily[key];
      var card = function (id, extra, locked) {
        var md = R.MODES[id];
        return '<div class="mode-card' + (locked ? ' locked' : '') + '"><div class="mc-head"><b>' + esc(md.name) + '</b>' + (extra || '') + '</div><p>' + esc(md.desc) + '</p>' +
          (locked ? '<p class="muted small">' + esc(locked) + '</p>' : '<button class="btn btn-sm" data-m="start" data-arg="' + id + '">Commencer</button>') + '</div>';
      };
      var rec = function (id) { var c = meta.challenges[id]; return c ? '<span class="chip">record ' + c.best + (c.wins ? ' · ✓' : '') + '</span>' : ''; };
      var h = closeBtn() + mhead('compass', 'Modes de jeu');
      if (meta.ngpReady) h += '<div class="mode-card ngp"><div class="mc-head"><b>Nouvelle Partie +' + ((meta.ngp || 0) + 1) + '</b></div><p>Vous avez percé le mystère. Recommencez-le, plus difficile, avec tout votre carnet.</p><button class="btn btn-main btn-sm" data-m="ngp">Recommencer le mystère</button></div>';
      h += card('normal', meta.ngp ? '<span class="chip">NG+' + meta.ngp + '</span>' : '');
      h += card('promenade');
      h += card('quotidien', '<span class="chip">' + key + (best ? ' · meilleur ' + best.score : '') + '</span>');
      h += '<div class="section-title small">Défis</div>';
      ['marche', 'sanscle', 'brume'].forEach(function (id) { h += card(id, rec(id), chUnlocked ? '' : 'Se débloque après 3 journées terminées.'); });
      return h;
    });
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
    if (t === 'rooms') h = carnetRooms();
    else if (t === 'mystere') h = carnetMystere();
    else if (t === 'notes') h = carnetDocs();
    else if (t === 'almanach') h = carnetAlmanach();
    else if (t === 'legacy') h = carnetLegacy();
    else if (t === 'stats') h = carnetStats();
    $('#carnet-body').innerHTML = h;
  }
  function carnetRooms() {
    var h = '', all = R.ROOMS.filter(function (r) { return r.id !== 'debarras' && r.cat !== 'fixe'; });
    var known = all.filter(function (r) { return meta.discovered[r.id]; }).length;
    h += '<div class="progress-line"><span>' + known + ' / ' + all.length + ' pièces découvertes · rénovez vos préférées avec vos éclats</span><i><i style="width:' + Math.round(100 * known / all.length) + '%"></i></i></div>';
    h += '<div class="seg" role="tablist">' + ['manoir', 'cave', 'parc'].map(function (k) {
      var list = all.filter(function (r) { return (r.lvl || 'manoir') === k; }), kn = list.filter(function (r) { return meta.discovered[r.id]; }).length;
      return '<button data-lvl="' + k + '" class="' + (ui.roomLvl === k ? 'on' : '') + '" role="tab" aria-selected="' + (ui.roomLvl === k) + '">' + esc(R.LEVELS[k].short) + ' <small>' + kn + '/' + list.length + '</small></button>';
    }).join('') + '</div>';
    if (ui.roomLvl !== 'manoir' && L.actOf(meta) < (ui.roomLvl === 'cave' ? 2 : 3) && !all.some(function (r) { return r.lvl === ui.roomLvl && meta.discovered[r.id]; })) {
      return h + '<p class="muted center mt">' + esc(R.ACT_TEXT[ui.roomLvl === 'cave' ? 2 : 3]) + '</p>';
    }
    Object.keys(R.CATS).forEach(function (cat) {
      var list = R.ROOMS.filter(function (r) { return r.cat === cat && (r.lvl || 'manoir') === ui.roomLvl && r.id !== 'debarras'; });
      if (!list.length) return;
      h += '<div class="section-title cat-' + cat + '"><i></i>' + esc(R.CATS[cat].label) + (cat === 'fixe' ? 's' : cat === 'exterieur' || cat === 'souterrain' ? '' : 's') + '</div><div class="cgrid">';
      list.forEach(function (r) {
        var disc = meta.discovered[r.id], locked = (r.unlock && !meta.unlocked[r.unlock]) || (r.act && L.actOf(meta) < r.act && !disc);
        var doors = L.rotDoors(r.shape, 0);
        if (disc) {
          var lv = L.renoLevel(meta, r.id), reno = '';
          if (L.renovatable(r)) {
            var cost = L.renoCost(r, lv);
            reno = '<div class="reno"><span class="stars" title="Rénovation">' + '★'.repeat(lv) + '☆'.repeat(L.RENO_MAX - lv) + '</span>' +
              (lv < L.RENO_MAX ? '<button class="btn btn-sm" data-reno="' + r.id + '"' + (meta.shards >= cost ? '' : ' disabled') + '>' + A.res('shards') + '<span>Rénover · ' + cost + '</span></button>' : '<span class="chip">rénovée</span>') + '</div>';
          }
          h += '<div class="centry cat-' + r.cat + '"><div class="cthumb">' + A.tile(r.id, doors, null) + '</div><div class="ctxt"><b>' + esc(r.name) + '</b>' + rarityHtml(r) + '<p>' + esc(r.desc) + '</p>' +
            '<div class="fxs mini">' + fxHtml(r) + '</div><p class="muted">' + (r.cost ? r.cost + ' gemme(s) · ' : '') + 'découverte le jour ' + disc + '</p>' + reno + '</div></div>';
        } else if (locked) {
          h += '<div class="centry locked cat-' + r.cat + '"><div class="cthumb unknown">' + svg('lock') + '</div><div class="ctxt"><b>Plan verrouillé</b><p>' + esc(r.unlock ? R.UNLOCKS[r.unlock] : R.ACT_TEXT[r.act]) + '</p></div></div>';
        } else {
          h += '<div class="centry unknown cat-' + r.cat + '"><div class="cthumb unknown">' + svg('question') + '</div><div class="ctxt"><b>' + (r.cat === 'fixe' ? 'Lieu inconnu' : 'Pièce inconnue') + '</b>' + (r.rarity ? rarityHtml(r) : '') + '</div></div>';
        }
      });
      h += '</div>';
    });
    return h;
  }
  function carnetMystere() {
    var a = L.actOf(meta), h = '';
    var acts = [
      ['Acte I', 'Le Seuil de Laiton', 'Trouver les quatre indices et ouvrir la Chambre Zéro.'],
      ['Acte II', 'Les Fondations', 'Descendre par une trappe, réunir trois fragments du plan, ouvrir la Crypte.'],
      ['Acte III', 'Le Parc', 'Sortir par une porte-fenêtre, allumer trois lanternes puis le fanal du Belvédère.'],
      ['Épilogue', 'Mille Portes', 'Avec ' + R.TRUE_ENDING_DOCS + ' documents, retourner à la Chambre Zéro… et choisir autrement.']
    ];
    h += '<div class="acts">' + acts.map(function (x, i) {
      var n = i + 1, state = a > n ? 'done' : a === n ? 'cur' : 'todo';
      if (n === 4 && meta.endings.vraie) state = 'done';
      return '<div class="actrow ' + state + '"><span class="an">' + (state === 'done' ? '✓' : n) + '</span><div><b>' + x[0] + ' — ' + esc(x[1]) + '</b><p>' + (state === 'todo' ? '<span class="muted">???</span>' : esc(x[2])) + '</p></div></div>';
    }).join('') + '</div>';
    if (meta.ngp) h += '<p class="muted center">Nouvelle Partie + ' + meta.ngp + ' — le manoir est plus exigeant.</p>';
    var n = L.cluesKnown(meta);
    h += '<div class="section-title">Le Seuil de Laiton — cycle ' + meta.cycle + '</div><div class="dials seal">' + meta.code.map(function (v, i) {
      return '<div class="dial"><div class="face' + (meta.clues[i] ? ' known' : '') + '">' + (meta.clues[i] ? svg(R.SYMBOLS[v].glyph) : '?') + '</div><small class="muted">' + (meta.clues[i] ? esc(R.SYMBOLS[v].name) : 'cadran ' + (i + 1)) + '</small></div>';
    }).join('') + '</div>';
    h += '<p>' + n + ' indice(s) sur 4. ' + (n < 4 ? 'Le prochain se révélera en résolvant une énigme du manoir à partir du <b>' + L.CLUE_DEPTH[n] + 'e étage</b>.' : 'Vous connaissez la combinaison. Rejoignez le Seuil !') + '</p>';
    h += '<ul class="cluelist">' + (meta.clueLog.length ? meta.clueLog.map(function (c) { return '<li>Jour ' + c.day + ' — ' + esc(c.text) + '</li>'; }).join('') : '<li class="muted">Rien encore.</li>') + '</ul>';
    if (a >= 2) {
      var f = Math.min(3, meta.fragments || 0);
      h += '<div class="section-title">Fragments du plan originel</div><div class="frags">' + [0, 1, 2].map(function (i) { return '<span class="frag' + (i < f || meta.endings.fondations ? ' on' : '') + '">' + svg('map') + '</span>'; }).join('') + '</div>' +
        '<p class="muted">' + (meta.endings.fondations ? 'La Crypte a été ouverte.' : 'Un fragment par jour, en résolvant une énigme des Fondations.') + '</p>';
    }
    h += '<div class="section-title">Fins</div><div class="cgrid">' + Object.keys(R.ENDINGS).map(function (id) {
      var E = R.ENDINGS[id], got = meta.endings[id];
      return '<div class="centry ending' + (got ? '' : ' unknown') + (E.true ? ' true' : '') + '"><div class="cthumb">' + svg(got ? (E.true ? 'star' : 'seal') : 'question') + '</div><div class="ctxt"><b>' + esc(E.kicker) + (got ? ' — ' + esc(E.name) : '') + '</b><p>' + (got ? esc(E.text) : '<span class="muted">Fin non découverte.</span>') + '</p>' + (got > 1 ? '<p class="muted">obtenue ×' + got + '</p>' : '') + '</div></div>';
    }).join('') + '</div>';
    if (meta.history.length) h += '<div class="section-title">Cycles achevés</div><ul class="cluelist">' + meta.history.map(function (x) { return '<li>Cycle ' + x.cycle + ' — Chambre Zéro atteinte le jour ' + x.day + '</li>'; }).join('') + '</ul>';
    return h;
  }
  function carnetDocs() {
    var h = '<div class="progress-line"><span>' + L.docsCount(meta) + ' / ' + L.docsTotal() + ' documents retrouvés' + (L.actOf(meta) >= 3 ? ' · la vraie fin en demande ' + R.TRUE_ENDING_DOCS : '') + '</span><i><i style="width:' + Math.round(100 * L.docsCount(meta) / L.docsTotal()) + '%"></i></i></div>';
    h += '<div class="section-title">Le carnet d’Aurèle <small class="muted">— bibliothèques, archives, ateliers</small></div>';
    for (var k = 0; k < meta.notes; k++) h += '<div class="note" style="--r:' + ((k % 3) - 1) * 0.6 + 'deg"><b>' + esc(R.NOTES[k].t) + '</b><p>' + esc(R.NOTES[k].b) + '</p></div>';
    if (meta.notes < R.NOTES.length) h += '<p class="muted center">… ' + (R.NOTES.length - meta.notes) + ' page(s) attendent encore quelque part dans le manoir.</p>';
    [['cave', 'Sous la maison', 'les Fondations'], ['parc', 'Dans le parc', 'le Parc']].forEach(function (g) {
      var docs = R.LORE.filter(function (d) { return d.lvl === g[0]; }), got = docs.filter(function (d) { return meta.lore[d.id]; });
      if (!got.length && L.actOf(meta) < (g[0] === 'cave' ? 2 : 3)) return;
      h += '<div class="section-title">' + g[1] + ' <small class="muted">— ' + got.length + '/' + docs.length + '</small></div>';
      got.forEach(function (d, i) { h += '<div class="note lore" style="--r:' + ((i % 3) - 1) * 0.6 + 'deg"><b>' + esc(d.t) + '</b><p>' + esc(d.b) + '</p></div>'; });
      if (got.length < docs.length) h += '<p class="muted center">… d’autres documents dans ' + g[2] + '.</p>';
    });
    return h;
  }
  function carnetAlmanach() {
    var found = R.SECRETS.filter(function (s) { return meta.secrets[s.id]; }).length;
    var h = '<div class="progress-line"><span>' + found + ' / ' + R.SECRETS.length + ' secrets de l’almanach</span><i><i style="width:' + Math.round(100 * found / R.SECRETS.length) + '%"></i></i></div>';
    h += '<div class="alma">' + R.SECRETS.map(function (s) {
      var d = meta.secrets[s.id];
      return '<div class="secret' + (d ? ' got' : '') + '"><span class="sic">' + svg(d ? 'star' : 'question') + '</span><div><b>' + (d ? esc(s.name) : '???') + '</b><p>' + esc(d ? s.desc : s.hint) + '</p></div><span class="sv">' + A.res('shards') + s.shards + '</span></div>';
    }).join('') + '</div>';
    return h;
  }
  function carnetLegacy() {
    var h = '<p>Chaque journée rapporte des <b>éclats de mémoire</b> (pièces posées, hauteur, énigmes, documents, secrets). Dépensez-les pour des avantages permanents — ou pour <b>rénover</b> vos pièces (onglet Pièces).</p>';
    R.UPGRADES.forEach(function (u) {
      var lvl = L.upg(meta, u.id), cost = u.costs[lvl];
      var pips = ''; for (var q = 0; q < u.costs.length; q++) pips += '<i class="' + (q < lvl ? 'on' : '') + '"></i>';
      h += '<div class="upg"><div class="info"><b>' + esc(u.name) + '</b><span class="pips">' + pips + '</span><p>' + esc(u.desc) + '</p></div>' +
        (cost === undefined ? '<span class="chip">acquis</span>' : '<button class="btn btn-sm" data-upg="' + u.id + '"' + (meta.shards >= cost ? '' : ' disabled') + '>' + A.res('shards') + '<span>' + cost + '</span></button>') + '</div>';
    });
    return h;
  }
  function carnetStats() {
    var s = meta.stats;
    var rows = [['Jours commencés', meta.days], ['Journées terminées', s.daysDone], ['Étage le plus haut', s.bestDepth + ' / 8'], ['Pièces posées (total)', s.placed],
      ['Pièces découvertes', L.discoveredCount(meta)], ['Énigmes résolues', s.puzzles], ['Indices demandés', s.hints || 0], ['Synergies', s.synergies || 0],
      ['Clés utilisées', s.keysUsed], ['Serrures forcées', s.forced || 0], ['Or au coffre', meta.bank], ['Pièces rénovées', Object.keys(meta.reno).length],
      ['Éclats gagnés', meta.totalShards], ['Chambre Zéro atteinte', s.wins + ' fois'], ['Fins découvertes', Object.keys(meta.endings).length + ' / ' + Object.keys(R.ENDINGS).length]];
    var h = '<table class="stats">' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>';
    var days = Object.keys(meta.daily).sort().reverse().slice(0, 7);
    h += '<div class="section-title">Manoirs du jour</div>' + (days.length ? '<table class="stats">' + days.map(function (k) { var d = meta.daily[k]; return '<tr><td>' + k + (d.arrived ? ' · Seuil' : '') + '</td><td>' + d.score + '</td></tr>'; }).join('') + '</table>' : '<p class="muted">Aucun pour l’instant.</p>');
    h += '<div class="section-title">Défis</div><table class="stats">' + ['marche', 'sanscle', 'brume'].map(function (id) { var c = meta.challenges[id]; return '<tr><td>' + esc(R.MODES[id].name) + '</td><td>' + (c ? c.best + (c.wins ? ' · réussi ×' + c.wins : '') : '—') + '</td></tr>'; }).join('') + '</table>';
    return h;
  }

  /* ================= réglages & aide ================= */
  function openSettings() {
    $('#overlay-pause').classList.remove('open');
    modalHandlers = {
      orient: function (v) { meta.settings.orient = v; save(); refreshModal(); if (screen === 'game') layout(); },
      reset: function () {
        confirmModal('Tout effacer ?', 'Carnet, héritage, indices, fins et journée en cours seront perdus définitivement.', 'Effacer', function () {
          lsDel(SAVE_KEY); lsDel(META_KEY);
          meta = L.createMeta(); st = null; seenCells = {}; cellKey = [];
          save(); applySettings(); showScreen('title'); toast('Progression effacée.');
        });
      }
    };
    openModal(function () {
      var s = meta.settings;
      var tg = function (k, label) { return '<label class="toggle"><span>' + label + '</span><input type="checkbox" data-set="' + k + '"' + (s[k] ? ' checked' : '') + '><i></i></label>'; };
      var o = s.orient || 'auto';
      return closeBtn() + mhead('gear', 'Réglages') +
        tg('sound', 'Effets sonores') + tg('ambient', 'Musique d’ambiance') + tg('reduced', 'Animations réduites') + tg('big', 'Texte agrandi') + tg('contrast', 'Contraste élevé') +
        '<div class="toggle seg-row"><span>Plan</span><div class="seg small">' + [['auto', 'Auto'], ['vertical', 'Vertical'], ['horizontal', 'Horizontal']].map(function (x) {
          return '<button data-m="orient" data-arg="' + x[0] + '" class="' + (o === x[0] ? 'on' : '') + '" aria-pressed="' + (o === x[0]) + '">' + x[1] + '</button>';
        }).join('') + '</div></div>' +
        '<p class="muted small">En automatique, le plan pivote à l’horizontale sur un téléphone couché.</p>' +
        '<div class="menu"><button class="btn btn-warn" data-m="reset">Effacer la progression</button></div>';
    });
  }
  function openHelp() {
    $('#overlay-pause').classList.remove('open');
    modalHandlers = {};
    openModal(function () {
      return closeBtn() + mhead('question', 'Aide') +
        '<p><b>Explorer.</b> Touchez une case éclairée pour ouvrir une porte et choisir le plan de la pièce. Touchez une pièce connue pour vous y rendre. Chaque entrée coûte un pas.</p>' +
        '<p><b>Ressources.</b> Les <b>gemmes</b> paient les plans rares, les <b>clés</b> ouvrent les portes verrouillées, l’<b>or</b> sert dans les boutiques, les <b>dés</b> relancent un tirage.</p>' +
        '<p><b>Jamais bloqué·e.</b> Une serrure peut se forcer (quelques pas), et quand plus aucune porte ne reste, on peut sonder les murs pour un passage secret.</p>' +
        '<p><b>Synergies.</b> Une cuisine près d’une salle à manger, un salon de musique près d’une salle de bal… les cartes marquées ✦ en profitent.</p>' +
        '<p><b>Énigmes.</b> Huit sortes : coffre, leviers, lampes, devinettes, suites, chiffres, portraits menteurs, cloches. Un indice coûte 1 or (offert avec une loupe).</p>' +
        '<p><b>Le mystère.</b> Quatre indices pour le Seuil, puis les Fondations, puis le Parc. Cinq fins, dont une vraie.</p>' +
        (HOVER ? '<p class="muted">Clavier : flèches ou ZQSD pour ouvrir les portes, 1-5 pour choisir un plan, R pour relancer, C pour le carnet, Échap pour le menu.</p>' : '') +
        '<div class="menu"><button class="btn btn-main" data-m="close">Compris</button></div>';
    });
  }
  function applySettings() {
    var s = meta.settings;
    document.body.classList.toggle('reduced', !!s.reduced);
    document.body.classList.toggle('big', !!s.big);
    document.body.classList.toggle('hc', !!s.contrast);
    syncAmbient();
    if (screen === 'game') layout();
  }

  /* ================= pause ================= */
  function openPause() {
    if (!st) return;
    $('#pause-info').textContent = (st.mode !== 'normal' ? R.MODES[st.mode].name + ' · ' : '') + 'Jour ' + st.day + ' · ' + st.res.steps + ' pas restants · ' + L.summary(meta);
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
    $('#b-continue').addEventListener('click', function () { wake(); if (st && !st.over) { showScreen('game'); if (st.draft) showDraft(); } });
    $('#b-newday').addEventListener('click', function () {
      wake();
      if (st && !st.over) confirmModal('Commencer un nouveau jour ?', 'La journée en cours sera terminée (ses éclats vous sont acquis).', 'Nouveau jour', function () { L.endDay(st, meta, 'abandon'); newDay(); });
      else newDay();
    });
    $('#b-modes').addEventListener('click', function () { wake(); openModes(); });
    $('#b-carnet').addEventListener('click', function () { wake(); openCarnet(); });
    $('#b-settings').addEventListener('click', function () { wake(); openSettings(); });
    $('#b-pause').addEventListener('click', openPause);
    $('#b-carnet-back').addEventListener('click', function () {
      var back = prevScreen === 'carnet' ? 'title' : prevScreen;
      if (back === 'game' && (!st || st.over)) back = st && st.over ? 'end' : 'title';
      showScreen(back);
    });
    $('#carnet-tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (b) { ui.carnetTab = b.getAttribute('data-tab'); renderCarnet(); $('#carnet-body').scrollTop = 0; } });
    $('#carnet-body').addEventListener('click', function (e) {
      var lv = e.target.closest('[data-lvl]');
      if (lv) { ui.roomLvl = lv.getAttribute('data-lvl'); renderCarnet(); return; }
      var rn = e.target.closest('[data-reno]');
      if (rn) {
        var r0 = L.renovate(meta, rn.getAttribute('data-reno'));
        if (r0.ok) { sfx('good'); toastEvents(r0.events); save(); } else toast(r0.reason, 'bad');
        renderCarnet(); return;
      }
      var b = e.target.closest('[data-upg]');
      if (!b) return;
      var r = L.buyUpgrade(meta, b.getAttribute('data-upg'));
      if (r.ok) { sfx('good'); toast('Héritage amélioré.', 'gold'); save(); } else { toast(r.reason, 'bad'); }
      renderCarnet();
    });
    $('#p-resume').addEventListener('click', function () { $('#overlay-pause').classList.remove('open'); });
    $('#p-carnet').addEventListener('click', function () { openCarnet(); });
    $('#p-help').addEventListener('click', openHelp);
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
      if (k === 'ambient' || k === 'sound') wake();
      save(); applySettings();
    });
    $('#tipbox').addEventListener('click', function (e) { if (e.target.closest('[data-tip]')) { clearTimeout($('#tipbox')._t); nextTip(); } });
    $('#end-sheet').addEventListener('click', function (e) {
      var b = e.target.closest('[data-end]');
      if (!b) return;
      var a = b.getAttribute('data-end');
      if (a === 'ending') {
        var r = L.chooseEnding(st, meta, b.getAttribute('data-arg'));
        if (r.ok) { sfx(b.getAttribute('data-arg') === 'vraie' ? 'win' : 'good'); save(); showEnd(); toastEvents(r.events); }
        return;
      }
      if (a === 'new') newDay(st && st.mode === 'promenade' ? 'promenade' : 'normal');
      else if (a === 'again') newDay(st.mode);
      else if (a === 'carnet') openCarnet('legacy');
      else showScreen('title');
    });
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
      if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
        var pa = document.querySelector('#panel .act-prim, #panel .peek-acts .btn');
        if (pa && e.key !== 'Enter') { pa.click(); return; }
      }
      var d = KEYS[e.key];
      if (d === undefined) return;
      e.preventDefault();
      if (animating || st.draft) return;
      if (rotated) d = (d + 3) % 4;
      wake();
      doDoor(d);
    });
  }

  /* ================= démarrage ================= */
  function watchWide() {
    if (!window.matchMedia) return;
    var mq = window.matchMedia('(min-aspect-ratio: 1/1) and (min-width: 640px)');
    var f = function () { $('#s-game').classList.toggle('wide', mq.matches); if (mq.matches) setSheet(false); if (screen === 'game') layout(); };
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
    // la musique ne peut démarrer qu'après un geste
    document.addEventListener('pointerdown', function once() { document.removeEventListener('pointerdown', once); wake(); }, { passive: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
