/* Mille Portes — interface (DOM, rendu, entrées, sons, sauvegarde). */
(function () {
  'use strict';
  var L = window.PortesLogic, R = window.PortesRooms;
  var SAVE_KEY = 'portes.save.v1', META_KEY = 'portes.meta.v1';
  var meta, st, cellPx = 56, animating = false, screen = 'title', prevScreen = 'title';
  var seenCells = {}, lastHub = '';
  var ui = { lockDial: [1, 1, 1], sealDial: [0, 0, 0, 0], sealMsg: '', melIn: [], melPlaying: false, carnetTab: 'rooms' };

  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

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

  /* ================= glyphes ================= */
  var G = {
    door: '<path d="M6 21V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16M4 21h16"/><circle cx="15" cy="13" r="1"/>',
    seal: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/>',
    bed: '<path d="M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
    candle: '<path d="M9 21h6M10 21V11h4v10M12 11V9"/><path d="M12 3c1.5 2 1.5 3.5 0 5-1.5-1.5-1.5-3 0-5z"/>',
    crown: '<path d="M4 18h16M5 18 4 8l5 4 3-6 3 6 5-4-1 10"/>',
    star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
    bath: '<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    arrows: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
    corner: '<path d="M6 21V10a4 4 0 0 1 4-4h11M17 2l4 4-4 4"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5 13 13l-4.5 2.5L11 11z"/>',
    frame: '<rect x="4" y="3" width="16" height="18" rx="1"/><rect x="7" y="6" width="10" height="12"/><circle cx="12" cy="10.5" r="2"/><path d="M9 17c.5-2 1.5-3 3-3s2.5 1 3 3"/>',
    stairs: '<path d="M3 21h4v-4h4v-4h4V9h4V5h2"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    circle: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    leaf: '<path d="M5 19C5 10 10 5 20 4c-1 10-6 15-15 15zM5 19l8-8"/>',
    sprout: '<path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5zM6 21h12"/>',
    tree: '<circle cx="12" cy="9" r="6"/><path d="M12 15v6M9 21h6M10 11l2 2 2-3"/>',
    grid: '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    fish: '<path d="M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2z"/><circle cx="8" cy="11" r=".8"/>',
    maze: '<rect x="3" y="3" width="18" height="18"/><path d="M7 3v10h6M17 7v14M11 17H7M13 7h-2v4"/>',
    hex: '<path d="M12 3l7 4v10l-7 4-7-4V7z"/><path d="M12 8l3.5 2v4L12 16l-3.5-2v-4z"/>',
    basket: '<path d="M3 10h18l-2 10H5zM7 10l3-6M17 10l-3-6M9 14v3M12 14v3M15 14v3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/>',
    gem: '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l3 16 3-16"/>',
    chest: '<rect x="3" y="9" width="18" height="11" rx="1"/><path d="M3 9a9 5 0 0 1 18 0M3 13h18"/><rect x="10.5" y="12" width="3" height="3"/>',
    coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="M12 9v6"/>',
    cup: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M3 21h16M9 3c-1 1.5 1 2.5 0 4M13 3c-1 1.5 1 2.5 0 4"/>',
    book: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
    telescope: '<path d="M3 13l14-7 2 4-14 7zM10 14l-3 7M12 13l3 8M19 5l2 4"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.5"/>',
    lever: '<path d="M4 20h16M12 20v-4M12 16 7 5"/><circle cx="7" cy="5" r="2"/>',
    question: '<path d="M8.5 8.5a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3v1"/><circle cx="12" cy="19" r=".8"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    compassdraw: '<circle cx="12" cy="4" r="1.5"/><path d="M11 5.5 6 21M13 5.5 18 21M8 15h8"/>',
    mirror: '<ellipse cx="12" cy="10" rx="6" ry="7"/><path d="M12 17v4M8 21h8M9 7l2-2M9 10l4-4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    scroll: '<path d="M6 4h11a2 2 0 0 1 2 2v12M6 4a2 2 0 0 0-2 2v1h4V6a2 2 0 0 0-2-2zM8 7v12a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1H10v1a2 2 0 0 1-2 2M11 9h5M11 12h5"/>',
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4M12 3v2"/>',
    key: '<circle cx="7.5" cy="12" r="4"/><path d="M11.5 12H21M17 12v3M20 12v2"/>',
    barrel: '<ellipse cx="12" cy="5" rx="6" ry="2"/><path d="M6 5c-1.5 5-1.5 9 0 14M18 5c1.5 5 1.5 9 0 14"/><ellipse cx="12" cy="19" rx="6" ry="2"/><path d="M5.2 10h13.6M5.2 14h13.6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M12 7v10M8 11h8"/>',
    coat: '<path d="M9 3l3 3 3-3 5 3-2 5-2-1v11H8V10l-2 1-2-5zM12 6v15"/>',
    box: '<path d="M3 8l9-5 9 5v9l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v9"/>',
    crack: '<rect x="3" y="3" width="18" height="18"/><path d="M8 3l3 6-4 4 5 4-2 4M11 9l6 1M12 17l5-1"/>',
    wave: '<path d="M2 9c3-3 5 3 8 0s5 3 8 0 3-1 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3-1 4 0"/>',
    snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/>',
    hand: '<path d="M7 12V5a1.5 1.5 0 0 1 3 0v6M10 10V3.5a1.5 1.5 0 0 1 3 0V11M13 10V4.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7c-3 0-5-2-7-5l-2-3a1.5 1.5 0 0 1 2.5-1.7L7 14"/>',
    spiral: '<path d="M12 12a1 1 0 1 1 1 1 3 3 0 1 1-3-3 5 5 0 1 1-1 9.8A7 7 0 1 1 19 12"/>',
    cloud: '<path d="M6 18a4 4 0 0 1 0-8 6 6 0 0 1 11.6-1.5A4.5 4.5 0 0 1 17.5 18z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    shovel: '<path d="M14 10 20 4M18 2l4 4M14 10l-2-2-6 6a3 3 0 0 0 4 4l6-6z"/>',
    lamp: '<path d="M9 21h6M12 21v-3M7 18h10l-1-8H8z"/><path d="M12 3c1.6 2 1.6 3.5 0 5-1.6-1.5-1.6-3 0-5z"/>',
    hammer: '<path d="M14 6l4 4M3 21l9-9M10 4h6l4 4-3 3-5-5h-2z"/>',
    boot: '<path d="M7 3h6v9l6 3a2 2 0 0 1 1 2v2H5V3zM5 19h15"/>',
    foot: '<path d="M8 3c2 0 3 2.5 3 5.5S10 13 8 13s-3-1.5-3-4.5S6 3 8 3zM16 9c2 0 3 2.5 3 5.5s-1 4.5-3 4.5-3-1.5-3-4.5S14 9 16 9z"/><path d="M6 15.5h4v1.5a2 2 0 0 1-4 0zM14 21h4"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/>',
    arch: '<path d="M6 20V10a6 6 0 0 1 12 0v10z"/>'
  };
  function svg(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (G[name] || G.question) + '</svg>';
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

  /* ================= écrans ================= */
  function showScreen(name) {
    if (name !== 'carnet') prevScreen = name === 'carnet' ? prevScreen : name;
    screen = name;
    ['title', 'game', 'end', 'carnet'].forEach(function (n) { $('#s-' + n).classList.toggle('active', n === name); });
    if (name === 'game') { layout(); render(); }
    if (name === 'title') updateTitle();
    syncAmbient();
  }
  function updateTitle() {
    var inProgress = st && !st.over;
    $('#b-continue').style.display = inProgress ? '' : 'none';
    $('#b-newday').textContent = meta.days === 0 ? 'Entrer dans le manoir' : 'Nouveau jour';
    $('#b-newday').classList.toggle('btn-main', !inProgress);
    $('#title-progress').textContent = meta.days ? L.summary(meta) : 'Aucune visite pour l’instant';
  }

  /* ================= toasts ================= */
  function toast(text, kind) {
    var box = $('#toasts');
    while (box.children.length > 4) box.removeChild(box.firstChild);
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = text;
    box.appendChild(el);
    var life = kind === 'clue' ? 6000 : 2600;
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 420); }, life);
  }
  function toastEvents(evs) {
    (evs || []).forEach(function (e, i) {
      var k = '';
      if (/^INDICE/.test(e)) k = 'clue';
      else if (/découverte|débloqué|résolue|Objet trouvé|Note ajoutée/.test(e)) k = 'gold';
      else if (/^-\d|Mauvaise|bloque|se taisent|Fausse/.test(e)) k = 'bad';
      if (/^Vous entrez/.test(e)) return;
      setTimeout(function () { toast(e, k); }, i * 140);
    });
    if ((evs || []).some(function (e) { return /^INDICE/.test(e); })) sfx('win');
  }

  /* ================= mise en page ================= */
  function layout() {
    var wrap = $('#board-wrap');
    if (!wrap || !wrap.clientWidth) return;
    var w = wrap.clientWidth - 40, h = wrap.clientHeight - 14;
    var c = Math.floor(Math.min(w / 5, h / 9.42));
    c = Math.max(30, Math.min(c, 96));
    cellPx = c;
    document.documentElement.style.setProperty('--cell', c + 'px');
    placeToken(false);
  }
  window.addEventListener('resize', function () { if (screen === 'game') layout(); });

  /* ================= rendu ================= */
  function render() {
    if (!st) return;
    renderHUD(); renderBoard(); renderPanel(); placeToken(true);
  }
  var lastRes = {};
  function renderHUD() {
    $('#hud-day').textContent = 'Jour ' + st.day;
    var r = st.res;
    var defs = [['steps', 'foot', 'pas'], ['keys', 'key', 'clés'], ['gems', 'gem', 'gemmes'], ['gold', 'coin', 'or'], ['dice', 'dice', 'dés']];
    $('#hud-res').innerHTML = defs.map(function (d) {
      var cls = 'res ' + d[0];
      if (d[0] === 'steps' && r.steps <= 8) cls += ' low';
      if (lastRes[d[0]] !== undefined && lastRes[d[0]] !== r[d[0]]) cls += r[d[0]] > lastRes[d[0]] ? ' flash-up' : ' flash-down';
      return '<span class="' + cls + '" title="' + d[2] + '">' + svg(d[1]) + r[d[0]] + '</span>';
    }).join('');
    setTimeout(function () { var els = document.querySelectorAll('.res.flash-up,.res.flash-down'); for (var i = 0; i < els.length; i++) els[i].classList.remove('flash-up', 'flash-down'); }, 450);
    lastRes = Object.assign({}, r);
  }

  function tileSvg(cell, x, y) {
    var ex = L.exits(st, x, y), out = '';
    out += '<rect class="bg" x="3" y="3" width="94" height="94" fill="currentColor" fill-opacity=".16"/>';
    out += '<rect x="9" y="9" width="82" height="82" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="1"/>';
    var sides = [[3, 3, 97, 3], [97, 3, 97, 97], [3, 97, 97, 97], [3, 3, 3, 97]];
    for (var d = 0; d < 4; d++) {
      var s = sides[d], horiz = d % 2 === 0;
      if (!cell.doors[d]) { out += line(s[0], s[1], s[2], s[3], 'currentColor', 3.2); continue; }
      if (horiz) { out += line(3, s[1], 36, s[1], 'currentColor', 3.2) + line(64, s[1], 97, s[1], 'currentColor', 3.2); }
      else { out += line(s[0], 3, s[0], 36, 'currentColor', 3.2) + line(s[0], 64, s[0], 97, 'currentColor', 3.2); }
      var cx = horiz ? 50 : s[0], cy = horiz ? s[1] : 50;
      var k = ex[d];
      if (k === 'wall') out += horiz ? line(38, cy, 62, cy, 'currentColor', 1.2, '2 3') : line(cx, 38, cx, 62, 'currentColor', 1.2, '2 3');
      if (k === 'unexplored') out += '<circle cx="' + cx + '" cy="' + cy + '" r="4.5" fill="#f0d08a"/>';
      if (k === 'locked') out += '<rect x="' + (cx - 5) + '" y="' + (cy - 5) + '" width="10" height="10" rx="2" fill="#d9574d"/>';
      if (k === 'seal') out += '<circle cx="' + cx + '" cy="' + cy + '" r="7" fill="none" stroke="#f0d08a" stroke-width="2.5"/><circle cx="' + cx + '" cy="' + cy + '" r="2.5" fill="#f0d08a"/>';
    }
    return '<svg class="tile" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + out + '</svg>';
  }
  function line(x1, y1, x2, y2, c, w, dash) {
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + c + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' stroke-linecap="square"/>';
  }

  function renderBoard() {
    var fr = L.frontier(st), byTarget = {};
    fr.forEach(function (f) { var k = f.tx + ',' + f.ty; (byTarget[k] = byTarget[k] || []).push(f); });
    var html = '';
    for (var y = 0; y < L.H; y++) for (var x = 0; x < L.W; x++) {
      var c = L.get(st, x, y), k = x + ',' + y, cls = 'cell', inner = '';
      if (x === 0) inner += '<span class="rowlab">' + L.depthOf(y) + '</span>';
      if (c) {
        var r = L.room(c.id), rc = 'room cat-' + r.cat;
        if (seenCells[k] === c.id) rc += ' old';
        seenCells[k] = c.id;
        if (x === st.pos.x && y === st.pos.y) rc += ' here';
        if (c.puzzle) rc += c.puzzle.solved ? ' done-puzzle' : (!c.puzzle.failed ? ' has-puzzle' : '');
        inner += '<div class="' + rc + '" title="' + esc(r.name) + '">' + tileSvg(c, x, y) + svg(r.glyph, 'glyph') + '<div class="rname">' + esc(r.name) + '</div></div>';
      } else {
        delete seenCells[k];
        var t = byTarget[k];
        if (t) {
          cls += ' target';
          var near = t.some(function (f) { return f.x === st.pos.x && f.y === st.pos.y; });
          if (near) cls += ' near';
          if (t.every(function (f) { return f.kind === 'locked'; })) cls += ' locked';
          t.forEach(function (f) {
            inner += '<span class="door-mark s' + L.opp(f.d) + (f.kind === 'locked' ? ' locked' : '') + '">' + svg(f.kind === 'locked' ? 'lock' : 'arch') + '</span>';
          });
        }
        if (x === L.GOAL.x && y === L.GOAL.y) { cls += ' ghost'; inner += '<div class="ghost-in">' + svg('seal') + 'Le Seuil</div>'; }
      }
      html += '<div class="' + cls + '" data-x="' + x + '" data-y="' + y + '">' + inner + '</div>';
    }
    $('#board').innerHTML = html;
  }

  function placeToken(animated) {
    var tok = $('#token');
    if (!tok || !st) return;
    if (!animated) tok.style.transition = 'none';
    tok.style.transform = 'translate(' + (st.pos.x * cellPx + 1) + 'px,' + (st.pos.y * cellPx + 1) + 'px)';
    if (!animated) { void tok.offsetWidth; tok.style.transition = ''; }
  }
  function animatePath(path, cb) {
    var tok = $('#token');
    if (!path || !path.length || meta.settings.reduced) { if (cb) cb(); return; }
    animating = true;
    var i = 0;
    (function stepAnim() {
      if (i >= path.length) { animating = false; if (cb) cb(); return; }
      var p = path[i++];
      tok.style.transform = 'translate(' + (p.x * cellPx + 1) + 'px,' + (p.y * cellPx + 1) + 'px)';
      sfx('step');
      setTimeout(stepAnim, 170);
    })();
  }

  function renderPanel() {
    var c = L.here(st), r = L.room(c.id), h = '';
    var fr = L.frontier(st);
    var canOpen = st.res.keys + (st.items.passe || 0);
    if (L.isExhausted(st)) {
      h += '<div class="banner"><b>Vous êtes épuisé·e.</b> Plus un seul pas possible aujourd’hui.' +
        (st.items.sablier ? ' Votre sablier peut encore vous sauver.' : '') +
        '<button class="btn btn-main" data-act="endday">Terminer la journée</button></div>';
    } else if (!fr.length) {
      h += '<div class="banner info">Plus aucune porte à ouvrir. La nuit redessinera le manoir.<button class="btn" data-act="endday">Finir la journée</button></div>';
    } else if (!canOpen && fr.every(function (f) { return f.kind === 'locked'; })) {
      h += '<div class="banner info">Toutes les portes restantes sont verrouillées et vous n’avez plus de clé.<button class="btn" data-act="endday">Finir la journée</button></div>';
    }
    h += '<div class="rinfo cat-' + r.cat + '">' + svg(r.glyph, 'rglyph') + '<div><div class="rcat">' + esc(R.CATS[r.cat].label) + ' · étage ' + L.depthOf(st.pos.y) + '</div><h3>' + esc(r.name) + '</h3><p>' + esc(r.desc) + '</p></div></div>';
    var acts = L.roomActions(st);
    if (acts.length) {
      h += '<div class="actions">' + acts.map(function (a) {
        return '<button class="btn' + (a.id === 'seal' || a.id === 'puzzle' ? ' btn-main' : '') + '" data-act="' + a.id + '"' + (a.ok ? '' : ' disabled') + '>' + esc(a.label) + '</button>' + (!a.ok && a.why ? '<span class="why">' + esc(a.why) + '</span>' : '');
      }).join('') + '</div>';
    }
    var items = Object.keys(st.items);
    if (items.length) {
      h += '<div class="items">' + items.map(function (id) {
        var it = R.ITEMS[id], n = st.items[id];
        return '<button class="item" data-item="' + id + '" title="' + esc(it.desc) + '">' + svg(it.glyph) + esc(it.name) + (n > 1 ? ' ×' + n : '') + (it.usable ? ' · utiliser' : '') + '</button>';
      }).join('') + '</div>';
    }
    var lines = st.log.slice(-3).reverse();
    h += '<div class="loglines">' + lines.map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>';
    h += '<div class="panel-foot"><button class="btn" data-act="carnet">Carnet</button><button class="btn" data-act="sleepask">Dormir</button></div>';
    if (meta.days <= 2) h += '<div class="hint">Touchez une case en pointillés pour ouvrir une porte, une pièce connue pour vous y rendre. Clavier : <kbd>↑↓←→</kbd> ou <kbd>ZQSD</kbd>.</div>';
    $('#panel').innerHTML = h;
  }

  /* ================= actions ================= */
  function afterAction() { save(); render(); if (st.over) showEnd(); }
  function afterPlace(evs) {
    sfx('place');
    save(); render();
    toastEvents(evs);
    if (st.over) showEnd();
  }

  function onCellTap(x, y) {
    if (animating || !st || st.over || st.draft) return;
    Snd.ensure();
    var c = L.get(st, x, y);
    if (c) {
      if (x === st.pos.x && y === st.pos.y) return;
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
      case 'wall': sfx('error'); var b = $('#board'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); break;
      case 'tired': toast(r.reason || 'Trop fatigué·e.', 'bad'); sfx('error'); break;
      case 'placed': afterPlace(r.events); break;
    }
  }

  /* ---------- tirage ---------- */
  function showDraft() {
    var opts = L.currentDraft(st), dr = st.draft;
    if (!opts) return;
    sfx('draft');
    var cols = Math.min(opts.length, 3);
    var h = '<div class="draft-head"><h2>Choisissez un plan</h2><p>Porte ' + L.DIR_NAMES[dr.d] + ' · étage ' + L.depthOf(dr.ty) + ' · ' + svg('gem', '').replace('<svg', '<svg style="display:inline;width:14px;height:14px;vertical-align:-2px"') + ' ' + st.res.gems + '</p></div>';
    h += '<div class="cards" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">';
    opts.forEach(function (o, i) {
      var r = L.room(o.id), doors = L.rotDoors(r.shape, o.rot);
      var afford = r.cost <= st.res.gems;
      h += '<button class="card cat-' + r.cat + '" data-pick="' + i + '"' + (afford ? '' : ' disabled') + '>' +
        (!meta.discovered[o.id] ? '<span class="newtag">NOUVEAU</span>' : '') +
        svg(r.glyph, 'cglyph') + '<div class="cname">' + esc(r.name) + '</div>' +
        '<div class="ccat">' + esc(R.CATS[r.cat].label) + '</div>' +
        '<div class="rar">' + (r.rarity ? '◆'.repeat(r.rarity) + '◇'.repeat(4 - r.rarity) : 'secours') + '</div>' +
        '<div class="cdesc">' + esc(r.desc) + '</div>' +
        '<div class="cfoot">' + shapeSvg(doors, L.opp(dr.d)) + (r.cost ? '<span class="cost">' + svg('gem') + r.cost + '</span>' : '<span class="cost" style="color:#4a7a3a">gratuit</span>') + '</div>' +
        '</button>';
    });
    h += '</div><div class="draft-foot"><button class="btn" data-draft="reroll"' + (st.res.dice ? '' : ' disabled') + '>Relancer · ' + st.res.dice + ' dé' + (st.res.dice > 1 ? 's' : '') + '</button><button class="btn" data-draft="cancel">Reculer</button></div>';
    var ov = $('#overlay-draft');
    ov.innerHTML = h;
    ov.classList.add('open');
  }
  function shapeSvg(doors, entry) {
    var s = '<rect x="6" y="6" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2"/>';
    var pos = [[20, 6], [34, 20], [20, 34], [6, 20]];
    for (var d = 0; d < 4; d++) if (doors[d]) {
      var p = pos[d], horiz = d % 2 === 0;
      s += '<rect x="' + (horiz ? p[0] - 5 : p[0] - 2) + '" y="' + (horiz ? p[1] - 2 : p[1] - 5) + '" width="' + (horiz ? 10 : 4) + '" height="' + (horiz ? 4 : 10) + '" fill="' + (d === entry ? '#a8833f' : '#efe4c8') + '" stroke="' + (d === entry ? '#a8833f' : 'none') + '"/>';
    }
    return '<svg class="shape" viewBox="0 0 40 40" aria-label="portes">' + s + '</svg>';
  }
  function closeDraft() { $('#overlay-draft').classList.remove('open'); }
  function pickDraft(i) {
    var r = L.chooseDraft(st, meta, i);
    if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; }
    closeDraft();
    afterPlace(r.events);
  }

  /* ---------- modales ---------- */
  var modalRender = null;
  function openModal(fn) { modalRender = fn; refreshModal(); $('#overlay-modal').classList.add('open'); }
  function refreshModal() { if (modalRender) $('#modal').innerHTML = modalRender() ; }
  function closeModal() { $('#overlay-modal').classList.remove('open'); modalRender = null; modalHandlers = {}; }
  var modalHandlers = {};
  function closeBtn() { return '<button class="icon-btn close" data-m="close" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg></button>'; }
  function confirmModal(title, text, okLabel, onOk) {
    modalHandlers = { ok: function () { closeModal(); onOk(); }, no: closeModal };
    openModal(function () {
      return '<h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><div class="menu"><button class="btn btn-main" data-m="ok">' + esc(okLabel) + '</button><button class="btn" data-m="no">Annuler</button></div>';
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
      return closeBtn() + '<h2>' + (isSeuil ? 'La porte de laiton' : 'Porte verrouillée') + '</h2><p>' +
        (isSeuil ? 'Derrière cette porte se trouve le Seuil. Elle exige une clé.' : 'Cette porte, vers le ' + L.DIR_NAMES[d] + ', est fermée à clé.') + '</p>' +
        '<div class="menu"><button class="btn btn-main" data-m="key"' + (st.res.keys ? '' : ' disabled') + '>Utiliser une clé (' + st.res.keys + ')</button>' +
        (st.items.passe ? '<button class="btn" data-m="passe">Utiliser le passe-partout</button>' : '') +
        '<button class="btn" data-m="no">Laisser</button></div>';
    });
  }
  function unlockWith(d, passe) {
    var r = L.unlockDoor(st, meta, d, passe);
    if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; }
    sfx('unlock'); closeModal(); save(); render();
    setTimeout(function () { doDoor(d); }, 250);
  }

  /* boutique */
  function openShop() {
    modalHandlers = { buy: function (i) { var r = L.buy(st, +i); if (!r.ok) { toast(r.reason, 'bad'); sfx('error'); return; } sfx('coin'); toastEvents(r.events); save(); render(); refreshModal(); } };
    openModal(function () {
      var r = L.room(L.here(st).id);
      return closeBtn() + '<h2>' + esc(r.name) + '</h2><p class="muted">Votre bourse : ' + st.res.gold + ' or</p><div class="offers">' +
        L.shopOffers(st).map(function (o, i) {
          var g = o.item ? R.ITEMS[o.item].glyph : (o.give.steps ? 'foot' : o.give.keys ? 'key' : o.give.gems ? 'gem' : 'dice');
          return '<div class="offer">' + svg(g).replace('<svg ', '<svg style="width:22px;height:22px;color:#f0d08a" ') + '<span class="olabel">' + esc(o.label) + (o.item ? '<br><small class="muted">' + esc(R.ITEMS[o.item].desc) + '</small>' : '') + '</span>' +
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
      return closeBtn() + '<h2>Coffre d’épargne</h2><p>L’or déposé ici traverse les nuits. Vous le retrouverez dans n’importe quelle Caisse d’épargne, un autre jour.</p>' +
        '<p>Dans le coffre : <b>' + meta.bank + ' or</b> · Sur vous : <b>' + st.res.gold + ' or</b></p>' +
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
      var h = closeBtn() + '<h2>Coffre à molettes</h2><p>Trois molettes de 1 à 6. Après chaque essai, le coffre cliquette : <span class="pegs"><span class="ok">●</span> chiffre bien placé, <span class="near">○</span> chiffre présent ailleurs</span>.</p>';
      if (hint) h += '<p class="muted">Votre loupe distingue l’usure de la première molette : ' + hint.v + '.</p>';
      h += '<div class="dials">' + ui.lockDial.map(function (v, i) {
        return '<div class="dial"><button class="arrow" data-m="up" data-arg="' + i + '">▲</button><div class="face">' + v + '</div><button class="arrow" data-m="down" data-arg="' + i + '">▼</button></div>';
      }).join('') + '</div>';
      h += '<div class="row center"><button class="btn btn-main" style="width:auto" data-m="go">Essayer</button><span class="muted">' + (p.max - p.guesses.length) + ' essai(s) restant(s)</span></div>';
      if (p.guesses.length) h += '<div class="guesses" style="margin-top:10px">' + p.guesses.map(function (g) {
        return '<div><span>' + g.g.join(' ') + '</span><span class="pegs"><span class="ok">' + '●'.repeat(g.ok) + '</span><span class="near">' + '○'.repeat(g.near) + '</span>' + (g.ok + g.near === 0 ? '—' : '') + '</span></div>';
      }).join('') + '</div>';
      return h;
    });
  }
  function openLevers() {
    modalHandlers = {
      pull: function (i) { var r = L.pullLever(st, meta, +i); sfx('lever'); save(); if (!puzzleDone(r)) refreshModal(); }
    };
    openModal(function () {
      var p = L.puzzleHere(st);
      if (!p) return '';
      return closeBtn() + '<h2>Salle des leviers</h2><p>Chaque levier entraîne ses voisins dans son mouvement. Relevez-les tous.</p>' +
        '<div class="levers">' + p.levers.map(function (u, i) { return '<button class="lever ' + (u ? 'up' : 'down') + '" data-m="pull" data-arg="' + i + '" aria-label="Levier ' + (i + 1) + '"><span></span></button>'; }).join('') + '</div>' +
        '<p class="muted" style="text-align:center">' + p.moves + ' mouvement(s)</p>';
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
      return closeBtn() + '<h2>Énigme</h2><p class="muted">Une seule tentative. Une erreur coûte 2 pas.</p><div class="riddle-q">« ' + esc(q.q) + ' »</div>' +
        '<div class="answers">' + p.opts.map(function (ai, k) {
          if (p.removed.indexOf(k) >= 0) return '<button class="btn" disabled style="text-decoration:line-through">' + esc(q.a[ai]) + '</button>';
          return '<button class="btn" data-m="ans" data-arg="' + k + '">' + esc(q.a[ai]) + '</button>';
        }).join('') + '</div>' +
        (st.items.loupe && !p.removed.length ? '<div class="row center" style="margin-top:10px"><button class="btn btn-sm" data-m="loupe">Examiner à la loupe</button></div>' : '');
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
      return closeBtn() + '<h2>Salon de musique</h2><p>Écoutez l’air des quatre cloches, puis rejouez-le. ' + p.tries + ' essai(s).</p>' +
        '<div class="bells">' + BELL_COLORS.map(function (c, i) { return '<button class="bell" id="bell' + i + '" style="--b:' + c + '" data-m="bell" data-arg="' + i + '" aria-label="Cloche ' + (i + 1) + '"></button>'; }).join('') + '</div>' +
        '<div class="seq-dots">' + [0, 1, 2, 3, 4].map(function (i) { return '<span class="' + (i < ui.melIn.length ? 'on' : '') + '"></span>'; }).join('') + '</div>' +
        '<div class="row center" style="margin-top:12px"><button class="btn btn-main" style="width:auto" data-m="listen">Écouter l’air</button></div>';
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
      var h = closeBtn() + '<h2>Les quatre cadrans</h2><p>Chaque cadran porte six signes. Tournez-les, puis la poignée. Une erreur coûte 3 pas.</p>';
      h += '<div class="dials">' + ui.sealDial.map(function (v, i) {
        var s = R.SYMBOLS[v];
        return '<div class="dial"><button class="arrow" data-m="up" data-arg="' + i + '">▲</button><div class="face' + (meta.clues[i] ? ' known' : '') + '" title="' + esc(s.name) + '">' + svg(s.glyph) + '</div><small class="muted">' + esc(s.name) + '</small><button class="arrow" data-m="down" data-arg="' + i + '">▼</button></div>';
      }).join('') + '</div>';
      if (ui.sealMsg) h += '<p style="text-align:center;color:#f0d08a">' + esc(ui.sealMsg) + '</p>';
      h += '<div class="row center"><button class="btn btn-main" style="width:auto" data-m="go">Tourner la poignée</button></div>';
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
    seenCells = {}; lastRes = {};
    save();
    showScreen('game');
    toast('Jour ' + st.day + ' — ' + st.res.steps + ' pas devant vous.', 'gold');
    if (!meta.flags.intro) {
      meta.flags.intro = true; save();
      modalHandlers = { ok: closeModal };
      openModal(function () {
        return '<h2>Bienvenue au manoir</h2>' +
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
  function showEnd() {
    closeDraft(); closeModal(); $('#overlay-pause').classList.remove('open');
    var rc = st.recap;
    if (!rc) return;
    var h = '';
    if (rc.won) {
      h += '<h2>La Chambre Zéro</h2><p class="epilogue">Derrière la porte de laiton, une pièce vide, parfaitement carrée. Au centre, une table à dessin et un plan vierge, signé de votre nom. Vous comprenez : demain, c’est vous qui dessinerez le manoir.</p>' +
        '<p class="reason">Cycle ' + rc.cycle + ' achevé en ' + rc.day + ' jours. Les cadrans ont changé : un nouveau mystère commence.</p>';
    } else {
      h += '<h2>Fin du jour ' + rc.day + '</h2><p class="reason">' + esc(REASONS[rc.reason] || '') + '</p>';
    }
    h += '<table><tr><td>Pièces posées</td><td>' + rc.placed + '</td></tr><tr><td>Étage le plus haut</td><td>' + rc.maxDepth + ' / 8</td></tr>' +
      '<tr><td>Déplacements</td><td>' + rc.moves + '</td></tr><tr><td>Énigmes résolues</td><td>' + rc.puzzles + '</td></tr>' +
      '<tr><td>Seuil atteint</td><td>' + (rc.seuil ? 'oui' : 'non') + '</td></tr><tr><td>Or non dépensé (perdu)</td><td>' + rc.gold + '</td></tr></table>';
    if (rc.newRooms.length) h += '<h4>Nouvelles pièces</h4><div class="chips">' + rc.newRooms.map(function (id) { return '<span>' + esc(L.room(id).name) + '</span>'; }).join('') + '</div>';
    if (rc.clues.length && !rc.won) h += '<h4>Indices trouvés</h4><div class="chips">' + rc.clues.map(function (d) { return '<span>Cadran ' + (d + 1) + ' : ' + esc(R.SYMBOLS[meta.code[d]].name) + '</span>'; }).join('') + '</div>';
    if (rc.notes.length) h += '<h4>Notes ajoutées</h4><div class="chips">' + rc.notes.map(function (n) { return '<span>' + esc(R.NOTES[n].t) + '</span>'; }).join('') + '</div>';
    if (rc.unlocks.length) h += '<h4>Plans débloqués</h4><div class="chips">' + rc.unlocks.map(function (k) { return '<span>' + esc(L.room(k).name) + '</span>'; }).join('') + '</div>';
    if (rc.items.length) h += '<h4>Objets laissés derrière</h4><div class="chips">' + rc.items.map(function (k) { return '<span>' + esc(R.ITEMS[k].name) + '</span>'; }).join('') + '</div>';
    h += '<div class="shards">+' + rc.shards + ' éclats de mémoire <small>(total ' + meta.shards + ')</small></div>';
    h += '<div class="menu"><button class="btn btn-main" data-end="new">Nouveau jour</button><button class="btn" data-end="carnet">Carnet · Héritage</button><button class="btn" data-end="title">Écran titre</button></div>';
    var sh = $('#end-sheet');
    sh.className = 'sheet' + (rc.won ? ' win' : '');
    sh.innerHTML = h;
    showScreen('end');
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
    $('#carnet-shards').innerHTML = svg('star') + meta.shards + ' éclats';
    var h = '', t = ui.carnetTab;
    if (t === 'rooms') {
      var all = R.ROOMS.filter(function (r) { return r.id !== 'debarras'; });
      var known = all.filter(function (r) { return meta.discovered[r.id]; }).length;
      h += '<p class="muted">' + known + ' / ' + all.length + ' pièces découvertes</p>';
      Object.keys(R.CATS).forEach(function (cat) {
        var list = R.ROOMS.filter(function (r) { return r.cat === cat; });
        if (!list.length) return;
        h += '<div class="section-title">' + esc(R.CATS[cat].label) + 's</div><div class="cgrid">';
        list.forEach(function (r) {
          var disc = meta.discovered[r.id], locked = r.unlock && !meta.unlocked[r.unlock];
          if (disc) {
            h += '<div class="centry cat-' + r.cat + '"><div class="row">' + svg(r.glyph) + '<b>' + esc(r.name) + '</b></div><p>' + esc(r.desc) + '</p><p class="muted">' +
              (r.rarity ? esc(R.RARITY[r.rarity]) : 'spéciale') + (r.cost ? ' · ' + r.cost + ' gemme(s)' : '') + ' · jour ' + disc + '</p></div>';
          } else if (locked) {
            h += '<div class="centry locked cat-' + r.cat + '"><div class="row">' + svg('lock') + '<b>Plan verrouillé</b></div><p>' + esc(R.UNLOCKS[r.unlock]) + '</p></div>';
          } else {
            h += '<div class="centry unknown"><div class="row">' + svg('question') + '<b>???</b></div><p>' + (r.rarity ? esc(R.RARITY[r.rarity]) : '') + '</p></div>';
          }
        });
        h += '</div>';
      });
    } else if (t === 'clues') {
      var n = L.cluesKnown(meta);
      h += '<div class="section-title">Le Seuil de Laiton — cycle ' + meta.cycle + '</div><div class="dials">' + meta.code.map(function (v, i) {
        return '<div class="dial"><div class="face' + (meta.clues[i] ? ' known' : '') + '">' + (meta.clues[i] ? svg(R.SYMBOLS[v].glyph) : '?') + '</div><small class="muted">' + (meta.clues[i] ? esc(R.SYMBOLS[v].name) : 'cadran ' + (i + 1)) + '</small></div>';
      }).join('') + '</div>';
      h += '<p>' + n + ' indice(s) sur 4. ' + (n < 4 ? 'Le prochain se révélera en résolvant une énigme à partir du <b>' + L.CLUE_DEPTH[n] + 'e étage</b>.' : 'Vous connaissez la combinaison. Rejoignez le Seuil !') + '</p>';
      h += '<ul class="cluelist">' + (meta.clueLog.length ? meta.clueLog.map(function (c) { return '<li>Jour ' + c.day + ' — ' + esc(c.text) + '</li>'; }).join('') : '<li class="muted">Rien encore.</li>') + '</ul>';
      if (meta.history.length) h += '<div class="section-title">Cycles achevés</div><ul class="cluelist">' + meta.history.map(function (x) { return '<li>Cycle ' + x.cycle + ' — Chambre Zéro atteinte le jour ' + x.day + '</li>'; }).join('') + '</ul>';
    } else if (t === 'notes') {
      h += '<p class="muted">' + meta.notes + ' / ' + R.NOTES.length + ' notes retrouvées dans les bibliothèques, archives et ateliers.</p>';
      for (var k = 0; k < meta.notes; k++) h += '<div class="note" style="--r:' + ((k % 3) - 1) * 0.6 + 'deg"><b>' + esc(R.NOTES[k].t) + '</b><p>' + esc(R.NOTES[k].b) + '</p></div>';
      if (meta.notes < R.NOTES.length) h += '<p class="muted" style="text-align:center">… d’autres pages attendent quelque part dans le manoir.</p>';
    } else if (t === 'legacy') {
      h += '<p>Chaque journée rapporte des <b>éclats de mémoire</b> (pièces posées, hauteur atteinte, énigmes). Dépensez-les pour des avantages permanents.</p>';
      R.UPGRADES.forEach(function (u) {
        var lvl = L.upg(meta, u.id), cost = u.costs[lvl];
        h += '<div class="upg"><div class="info"><b>' + esc(u.name) + '</b> <span class="lvl">' + lvl + '/' + u.costs.length + '</span><p>' + esc(u.desc) + '</p></div>' +
          (cost === undefined ? '<span class="chip">acquis</span>' : '<button class="btn" data-upg="' + u.id + '"' + (meta.shards >= cost ? '' : ' disabled') + '>' + cost + ' éclats</button>') + '</div>';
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
          meta = L.createMeta(); st = null; seenCells = {};
          save(); showScreen('title'); toast('Progression effacée.');
        });
      }
    };
    openModal(function () {
      var s = meta.settings;
      return closeBtn() + '<h2>Réglages</h2>' +
        '<label class="toggle"><span>Effets sonores</span><input type="checkbox" data-set="sound"' + (s.sound ? ' checked' : '') + '></label>' +
        '<label class="toggle"><span>Ambiance nocturne</span><input type="checkbox" data-set="ambient"' + (s.ambient ? ' checked' : '') + '></label>' +
        '<label class="toggle"><span>Animations réduites</span><input type="checkbox" data-set="reduced"' + (s.reduced ? ' checked' : '') + '></label>' +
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
  function bind() {
    $('#b-continue').addEventListener('click', function () { Snd.ensure(); if (st && !st.over) showScreen('game'); });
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
    $('#carnet-tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (b) { ui.carnetTab = b.getAttribute('data-tab'); renderCarnet(); } });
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
    $('#board').addEventListener('click', function (e) {
      var c = e.target.closest('.cell');
      if (c) onCellTap(+c.getAttribute('data-x'), +c.getAttribute('data-y'));
    });
    $('#panel').addEventListener('click', function (e) {
      var a = e.target.closest('[data-act]');
      if (a && !a.disabled) { panelAction(a.getAttribute('data-act')); return; }
      var it = e.target.closest('[data-item]');
      if (it) itemTap(it.getAttribute('data-item'));
    });
    $('#overlay-draft').addEventListener('click', function (e) {
      var c = e.target.closest('[data-pick]');
      if (c && !c.disabled) { pickDraft(+c.getAttribute('data-pick')); return; }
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

    var KEYS = { ArrowUp: 0, z: 0, w: 0, Z: 0, W: 0, ArrowRight: 1, d: 1, D: 1, ArrowDown: 2, s: 2, S: 2, ArrowLeft: 3, q: 3, a: 3, Q: 3, A: 3 };
    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
      if ($('#overlay-modal').classList.contains('open')) { if (e.key === 'Escape') closeModal(); return; }
      if ($('#overlay-draft').classList.contains('open')) {
        if (/^[1-5]$/.test(e.key)) { var btn = document.querySelector('[data-pick="' + (+e.key - 1) + '"]'); if (btn && !btn.disabled) pickDraft(+e.key - 1); }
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
  function start() {
    loadAll();
    bind();
    applySettings();
    save();
    if (st && st.draft) { /* reprise exacte d'un tirage en cours */ }
    showScreen('title');
    if (st && !st.over && st.draft) { /* le tirage réapparaîtra en continuant */ }
    $('#b-continue').addEventListener('click', function () { if (st && st.draft) showDraft(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
