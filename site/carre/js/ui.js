/* Carré Magique — interface (DOM, animations, sons, sauvegarde). */
(function () {
  'use strict';
  var L = window.CarreLogic;
  var SAVE_KEY = 'carre.save.v1', META_KEY = 'carre.meta.v1';
  var $ = function (id) { return document.getElementById(id); };
  var FE = '\uFE0E'; // force l'affichage texte des enseignes

  var run = null, meta = null, selected = [], busy = false, renderedHand = {}, ended = false;
  var runTrophies = [], startBest = 0, lastOpts = null;
  var setup = { tab: 'free', deck: 0, enjeu: 1, chal: null, seed: '' };

  /* ================= Stockage ================= */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage plein ou interdit */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* rien */ } }
  function loadMeta() {
    var m = null;
    try { m = JSON.parse(lsGet(META_KEY) || 'null'); } catch (e) { m = null; }
    var fresh = !m;
    m = L.normalizeMeta(m);
    if (fresh) { try { m.settings.reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { /* rien */ } }
    return m;
  }
  function saveMeta() { lsSet(META_KEY, JSON.stringify(meta)); }
  function loadRun() { var s = lsGet(SAVE_KEY); return s ? L.deserialize(s) : null; }
  function saveRun() {
    if (!run || ended) return;
    lsSet(SAVE_KEY, L.serialize(run));
    var rec = L.syncMeta(meta, run);
    trophies({});
    saveMeta();
    if (rec) hubProgress();
  }
  function clearRun() { lsDel(SAVE_KEY); }

  function hubSummary() {
    if (run && !ended) return 'Palier ' + run.palier + ' · record ' + Math.max(meta.bestPalier, run.palier);
    if (meta.bestPalier > 0) return 'Record : palier ' + meta.bestPalier + (meta.wins ? ' · ' + meta.wins + ' victoire' + (meta.wins > 1 ? 's' : '') : '');
    return 'Nouvelle partie';
  }
  function hubProgress() {
    try { if (window.Hub && typeof window.Hub.progress === 'function') window.Hub.progress('carre', hubSummary()); } catch (e) { /* hub absent */ }
  }

  /* ================= Sons (WebAudio) ================= */
  var Snd = {
    ctx: null, master: null, musicGain: null, musicT: null, musicStep: 0, musicNext: 0,
    ensure: function () {
      try {
        if (!this.ctx) {
          var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
          this.ctx = new AC();
          this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
          this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.0001; this.musicGain.connect(this.master);
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
      } catch (e) { return null; }
      return this.ctx;
    },
    on: function () { return meta && meta.settings.sound; },
    tone: function (f, dur, type, vol, delay, f2, dest) {
      if (!dest && !this.on()) return;
      var c = this.ensure(); if (!c) return;
      var t = c.currentTime + (delay || 0);
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest || this.master);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise: function (dur, vol, freq, type) {
      if (!this.on()) return;
      var c = this.ensure(); if (!c) return;
      var len = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      var s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
      f.type = type || 'highpass'; f.frequency.value = freq || 1800;
      s.buffer = b; g.gain.value = vol || 0.08;
      s.connect(f); f.connect(g); g.connect(this.master); s.start();
    },
    click: function () { this.tone(1100, 0.04, 'triangle', 0.05); },
    select: function (up) { this.tone(up ? 760 : 560, 0.06, 'triangle', 0.06, 0, up ? 980 : 440); },
    deal: function () { this.noise(0.07, 0.07, 2400); },
    shuffle: function () { for (var i = 0; i < 6; i++) setTimeout(function () { Snd.noise(0.05, 0.05, 2800); }, i * 40); },
    chip: function (i) { this.tone(520 * Math.pow(1.059, Math.min(i, 30)), 0.08, 'triangle', 0.08); this.noise(0.03, 0.03, 5000); },
    mult: function (i) { this.tone(260 * Math.pow(1.059, Math.min(i, 30)), 0.12, 'square', 0.045); },
    xmult: function () { this.tone(330, 0.2, 'sawtooth', 0.05); this.tone(495, 0.2, 'sawtooth', 0.04, 0.05); this.tone(660, 0.26, 'square', 0.04, 0.1); },
    coin: function () { this.tone(1320, 0.06, 'square', 0.04); this.tone(1980, 0.14, 'square', 0.04, 0.05); },
    total: function (big) { this.tone(523, 0.14, 'triangle', 0.1); this.tone(784, 0.3, 'triangle', 0.1, 0.08); if (big) { this.tone(1047, 0.4, 'triangle', 0.08, 0.16); this.noise(0.5, 0.05, 600, 'lowpass'); } },
    fire: function () { this.noise(0.7, 0.07, 500, 'lowpass'); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { Snd.tone(f, 0.24, 'triangle', 0.1, i * 0.09); }); },
    fanfare: function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { Snd.tone(f, 0.3, 'triangle', 0.09, i * 0.12); Snd.tone(f / 2, 0.3, 'sine', 0.06, i * 0.12); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { Snd.tone(f, 0.32, 'sawtooth', 0.045, i * 0.16); }); },
    buy: function () { this.tone(660, 0.08, 'triangle', 0.08); this.tone(990, 0.14, 'triangle', 0.08, 0.07); },
    error: function () { this.tone(160, 0.16, 'square', 0.05); },
    level: function () { [440, 554, 659, 880].forEach(function (f, i) { Snd.tone(f, 0.16, 'sine', 0.09, i * 0.06); }); },
    pack: function () { this.noise(0.25, 0.08, 1200, 'bandpass'); [660, 880, 1100].forEach(function (f, i) { Snd.tone(f, 0.12, 'sine', 0.06, 0.1 + i * 0.06); }); },
    trophy: function () { [784, 988, 1175, 1568].forEach(function (f, i) { Snd.tone(f, 0.22, 'sine', 0.08, i * 0.07); }); },
    glass: function () { for (var i = 0; i < 5; i++) this.tone(2000 + Math.random() * 2500, 0.12, 'sine', 0.04, i * 0.03); this.noise(0.25, 0.1, 3000); },
    /* --- musique d'ambiance : petit salon jazz génératif --- */
    music: function (on) {
      var c = this.ensure(); if (!c) return;
      var g = this.musicGain.gain;
      g.cancelScheduledValues(c.currentTime);
      g.setTargetAtTime(on ? 0.35 : 0.0001, c.currentTime, 0.6);
      if (on && !this.musicT) {
        this.musicNext = c.currentTime + 0.1;
        this.musicT = setInterval(function () { Snd.schedule(); }, 200);
      } else if (!on && this.musicT) { clearInterval(this.musicT); this.musicT = null; }
    },
    schedule: function () {
      var c = this.ctx; if (!c) return;
      var beat = 60 / 84;
      var prog = [[62, 65, 69, 72], [55, 59, 62, 65], [60, 64, 67, 71], [57, 60, 64, 67]]; // Dm7 G7 Cmaj7 Am7
      var bass = [[38, 41, 45, 43], [43, 47, 50, 49], [36, 40, 43, 45], [45, 43, 41, 40]];
      while (this.musicNext < c.currentTime + 0.6) {
        var bar = Math.floor(this.musicStep / 4) % 4, b = this.musicStep % 4;
        var t = this.musicNext - c.currentTime;
        var hz = function (n) { return 440 * Math.pow(2, (n - 69) / 12); };
        this.tone(hz(bass[bar][b]), beat * 0.9, 'triangle', 0.16, t, null, this.musicGain);
        if (b === 0 || b === 2) prog[bar].forEach(function (n, i) { Snd.tone(hz(n), beat * 1.7, 'sine', 0.035, t + i * 0.012, null, Snd.musicGain); });
        if (Math.random() < 0.35) this.tone(hz(prog[bar][Math.floor(Math.random() * 4)] + 12), beat * 0.4, 'sine', 0.03, t + beat * 0.5, null, this.musicGain);
        this.musicStep++;
        this.musicNext += beat;
      }
    }
  };

  /* ================= Particules (canvas) ================= */
  var FX = {
    cv: null, cx: null, parts: [], raf: 0,
    init: function () {
      this.cv = $('fx'); this.cx = this.cv.getContext('2d');
      this.resize(); window.addEventListener('resize', function () { FX.resize(); });
    },
    resize: function () {
      var d = Math.min(2, window.devicePixelRatio || 1);
      this.cv.width = innerWidth * d; this.cv.height = innerHeight * d;
      this.cv.style.width = innerWidth + 'px'; this.cv.style.height = innerHeight + 'px';
      this.cx.setTransform(d, 0, 0, d, 0, 0);
    },
    off: function () { return meta && meta.settings.reduce; },
    add: function (p) { if (this.off()) return; if (this.parts.length > 500) return; this.parts.push(p); if (!this.raf) this.raf = requestAnimationFrame(FX.tick); },
    burst: function (x, y, o) {
      o = o || {};
      var n = o.n || 14, cols = o.colors || ['#f5dd9a', '#d8b45a', '#fff'];
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, sp = (o.speed || 4) * (0.4 + Math.random());
        this.add({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 1), g: o.g == null ? 0.12 : o.g, life: 1, decay: 0.015 + Math.random() * 0.02,
          size: (o.size || 3) * (0.6 + Math.random()), color: cols[i % cols.length], shape: o.shape || 'spark', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3 });
      }
    },
    burstEl: function (el, o) { if (!el) return; var r = el.getBoundingClientRect(); this.burst(r.left + r.width / 2, r.top + r.height / 2, o); },
    coins: function (fromEl, toEl, n) {
      if (!fromEl || !toEl) return;
      var a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
      for (var i = 0; i < (n || 8); i++) {
        this.add({ x: a.left + a.width / 2 + (Math.random() - 0.5) * a.width * 0.6, y: a.top + a.height / 2, tx: b.left + b.width / 2, ty: b.top + b.height / 2,
          vx: (Math.random() - 0.5) * 6, vy: -3 - Math.random() * 4, home: true, delay: i * 3, life: 1, decay: 0.004, size: 7, color: '#f0c54a', shape: 'coin', rot: 0, vr: 0.2 });
      }
    },
    confetti: function () {
      var cols = ['#f0c54a', '#ec5a6f', '#5fa3e0', '#7fd99a', '#f7f0dc', '#a36be0'];
      for (var i = 0; i < 160; i++) this.add({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.5, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 2.5,
        g: 0.03, life: 1, decay: 0.003, size: 5 + Math.random() * 4, color: cols[i % cols.length], shape: 'confetti', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.25 });
    },
    embers: function (el, n) {
      if (!el) return; var r = el.getBoundingClientRect();
      for (var i = 0; i < (n || 30); i++) this.add({ x: r.left + Math.random() * r.width, y: r.bottom - 4, vx: (Math.random() - 0.5) * 1.2, vy: -1.5 - Math.random() * 3,
        g: -0.02, life: 1, decay: 0.018 + Math.random() * 0.02, size: 2 + Math.random() * 3, color: ['#ffd36b', '#ff8a3d', '#ff5530'][i % 3], shape: 'spark', rot: 0, vr: 0 });
    },
    tick: function () {
      var c = FX.cx; c.clearRect(0, 0, innerWidth, innerHeight);
      var keep = [];
      for (var i = 0; i < FX.parts.length; i++) {
        var p = FX.parts[i];
        if (p.delay) { p.delay--; keep.push(p); continue; }
        if (p.home) {
          var dx = p.tx - p.x, dy = p.ty - p.y, d = Math.sqrt(dx * dx + dy * dy);
          p.vx = p.vx * 0.9 + dx / Math.max(d, 1) * 1.6; p.vy = p.vy * 0.9 + dy / Math.max(d, 1) * 1.6;
          if (d < 14) { p.life = 0; Snd.tone(1500 + Math.random() * 600, 0.04, 'square', 0.02); }
        } else p.vy += p.g;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= p.decay;
        if (p.life <= 0 || p.y > innerHeight + 40) continue;
        keep.push(p);
        c.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
        c.fillStyle = p.color;
        if (p.shape === 'confetti') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); c.restore(); }
        else if (p.shape === 'coin') {
          c.save(); c.translate(p.x, p.y); c.scale(Math.abs(Math.cos(p.rot)) + 0.2, 1);
          c.beginPath(); c.arc(0, 0, p.size, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#7d5a1e'; c.lineWidth = 1.5; c.stroke(); c.restore();
        } else { c.beginPath(); c.arc(p.x, p.y, p.size * p.life + 0.5, 0, Math.PI * 2); c.fill(); }
      }
      c.globalAlpha = 1;
      FX.parts = keep;
      FX.raf = keep.length ? requestAnimationFrame(FX.tick) : 0;
      if (!keep.length) c.clearRect(0, 0, innerWidth, innerHeight);
    }
  };

  /* ================= Utilitaires ================= */
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function speedK() { var s = meta ? meta.settings.speed || 1 : 1; return s >= 3 ? 0.22 : s === 2 ? 0.5 : 1; }
  function D(ms) { return Math.round(ms * speedK()); }
  function fmt(n) {
    n = Math.floor(n);
    if (n >= 1e12) return n.toExponential(2).replace('.', ',').replace('e+', 'e');
    return n.toLocaleString('fr-FR');
  }
  function fmtS(n) {
    if (n >= 1e9) return fmt(n);
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + ' M';
    if (n >= 1e5) return Math.round(n / 1e3) + ' k';
    return fmt(n);
  }
  function fmtM(n) { var r = Math.round(n * 100) / 100; if (r >= 1e6) return fmtS(r); return (r % 1 === 0 ? String(r) : r.toFixed(2).replace(/0$/, '')).replace('.', ','); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function plural(n, w) { return n + ' ' + w + (n > 1 ? 's' : ''); }
  var toastT = 0;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2300);
  }
  function banner(icon, title, sub) {
    var b = document.createElement('div');
    b.className = 'banner';
    b.innerHTML = '<span class="bi">' + icon + '</span><div><b>' + esc(title) + '</b><small>' + esc(sub || '') + '</small></div>';
    $('banners').appendChild(b);
    setTimeout(function () { b.classList.add('out'); }, 2800);
    setTimeout(function () { b.remove(); }, 3300);
  }
  function trophies(ev) {
    if (!meta) return;
    var got = L.checkTrophies(meta, run, ev || {});
    got.forEach(function (id, i) {
      var t = L.TROPHY_BY_ID[id];
      if (run && !ended) runTrophies.push(id);
      setTimeout(function () { banner(t.icon, 'Trophée : ' + t.name, t.desc); Snd.trophy(); }, i * 500);
    });
    if (got.length) saveMeta();
  }
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === id); });
    hideTip();
  }
  function shake(big) {
    if (meta.settings.reduce) return;
    var g = $('scr-game');
    g.classList.remove('shake', 'shake-big'); void g.offsetWidth;
    g.classList.add(big ? 'shake-big' : 'shake');
    if (big && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) { try { navigator.vibrate(40); } catch (e) { /* rien */ } }
  }
  function floatAt(el, text, cls) {
    if (!el) return;
    var r = el.getBoundingClientRect();
    var f = document.createElement('div');
    f.className = 'float ' + cls;
    f.textContent = text;
    f.style.left = (r.left + r.width / 2) + 'px';
    f.style.top = (r.top + r.height * 0.3) + 'px';
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 900);
  }
  function retrig(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function countUp(el, from, to, ms) {
    return new Promise(function (res) {
      if (ms < 30) { el.textContent = fmtS(to); res(); return; }
      var t0 = performance.now();
      (function step(t) {
        var k = Math.min(1, (t - t0) / ms);
        var e = 1 - Math.pow(1 - k, 3);
        el.textContent = fmtS(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(step); else res();
      })(t0);
    });
  }
  function applyBodyClasses() {
    document.body.classList.toggle('reduce', !!meta.settings.reduce);
    document.body.classList.toggle('four', !!meta.settings.fourColor);
  }

  /* ================= Cartes ================= */
  var FACE_CACHE = {};
  function robeColor(s) {
    var four = meta && meta.settings.fourColor;
    return ['#26344c', '#a3243b', four ? '#1f5fa8' : '#b5432a', four ? '#2a7a3a' : '#1e3a2c'][s];
  }
  function faceSVG(r, s) {
    var key = r + '-' + s + (meta && meta.settings.fourColor ? 'f' : '');
    if (FACE_CACHE[key]) return FACE_CACHE[key];
    var robe = robeColor(s), gold = '#d8b45a', ink = '#1c1a16', skin = '#f2d3b3', ivory = '#f7f0dc';
    var hair = r === 13 ? '#e9e3d6' : r === 12 ? '#6b3d1e' : '#b9782f';
    var sw = ' stroke="' + ink + '" stroke-width="1"';
    var h = '';
    h += '<path d="M8 70 L16 50 Q50 37 84 50 L92 70 Z" fill="' + robe + '"' + sw + '/>';
    h += '<path d="M20 62 l4 -4 l4 4 l-4 4z M72 62 l4 -4 l4 4 l-4 4z M30 54 l3 -3 l3 3 l-3 3z M64 54 l3 -3 l3 3 l-3 3z" fill="' + gold + '" opacity=".9"/>';
    h += '<path d="M44 44 L56 44 L59 70 L41 70 Z" fill="' + gold + '" stroke="' + ink + '" stroke-width=".7"/>';
    h += '<path d="M47 50 L53 50 L54 70 L46 70 Z" fill="' + robe + '" opacity=".55"/>';
    if (r === 12) h += '<path d="M38 28 Q35 47 28 51 Q42 54 50 47 Q58 54 72 51 Q65 47 62 28 Z" fill="' + hair + '" stroke="' + ink + '" stroke-width=".7"/>';
    h += '<path d="M33 46 Q50 57 67 46 Q50 51 33 46 Z" fill="' + ivory + '" stroke="' + ink + '" stroke-width=".7"/>';
    h += '<rect x="46" y="35" width="8" height="9" fill="' + skin + '"/>';
    h += '<ellipse cx="50" cy="28.5" rx="9" ry="10" fill="' + skin + '"' + sw + '/>';
    h += '<circle cx="46.6" cy="27.5" r="1" fill="' + ink + '"/><circle cx="53.4" cy="27.5" r="1" fill="' + ink + '"/>';
    h += '<path d="M46 24.6 L48.4 24.2 M51.6 24.2 L54 24.6" stroke="' + ink + '" stroke-width=".6"/>';
    h += '<circle cx="44.8" cy="31" r="1.6" fill="#e38f8f" opacity=".55"/><circle cx="55.2" cy="31" r="1.6" fill="#e38f8f" opacity=".55"/>';
    if (r === 13) {
      h += '<path d="M41 30 Q42 43 50 45 Q58 43 59 30 Q56 37 50 37 Q44 37 41 30 Z" fill="' + hair + '" stroke="' + ink + '" stroke-width=".7"/>';
      h += '<path d="M45 33 Q50 31 55 33 Q50 35 45 33Z" fill="' + hair + '" stroke="' + ink + '" stroke-width=".5"/>';
      h += '<path d="M39 22 L39 10.5 L44.5 15.5 L50 6.5 L55.5 15.5 L61 10.5 L61 22 Z" fill="' + gold + '"' + sw + '/>';
      h += '<rect x="38.5" y="19.5" width="23" height="3.4" fill="' + gold + '"' + sw + '/><circle cx="50" cy="16" r="1.9" fill="' + robe + '"/><circle cx="43" cy="21.2" r="1" fill="' + robe + '"/><circle cx="57" cy="21.2" r="1" fill="' + robe + '"/>';
      h += '<line x1="77" y1="69" x2="77" y2="34" stroke="' + gold + '" stroke-width="2.6"/><circle cx="77" cy="31" r="4" fill="' + gold + '"' + sw + '/><path d="M77 25 L77 21 M75 23 L79 23" stroke="' + gold + '" stroke-width="1.4"/>';
    } else if (r === 12) {
      h += '<path d="M47 33.2 Q50 35 53 33.2" stroke="#b8364a" stroke-width="1" fill="none"/>';
      h += '<path d="M41 24 Q44 17 50 18 Q56 17 59 24 Q55 20.5 50 21 Q45 20.5 41 24Z" fill="' + hair + '"/>';
      h += '<path d="M40 21 Q50 10 60 21 Q50 17.5 40 21Z" fill="' + gold + '"' + sw + '/>';
      h += '<circle cx="44" cy="17.4" r="1.3" fill="' + ivory + '"/><circle cx="50" cy="13.6" r="1.6" fill="' + ivory + '"/><circle cx="56" cy="17.4" r="1.3" fill="' + ivory + '"/>';
      h += '<line x1="75" y1="68" x2="75" y2="41" stroke="#2e6e3a" stroke-width="1.6"/><path d="M75 55 q5 -3 7 -8 q-6 1 -7 8z" fill="#3f8a4e"/>';
      h += '<circle cx="75" cy="37" r="4.4" fill="' + (s === 1 || s === 2 ? '#e05470' : '#f2a2b2') + '"' + sw + '/><circle cx="75" cy="37" r="1.6" fill="' + gold + '"/>';
    } else {
      h += '<path d="M47 33.4 L53 33.4" stroke="' + ink + '" stroke-width=".8"/>';
      h += '<path d="M41 26 Q43 18 50 19 Q57 18 59 26 Q55 22 50 23 Q45 22 41 26Z" fill="' + hair + '"/>';
      h += '<path d="M37 22 Q38 11.5 50 11.5 Q63 11.5 64 22 Z" fill="' + robe + '"' + sw + '/><rect x="37" y="19.5" width="27" height="3" fill="' + gold + '"' + sw + '/>';
      h += '<path d="M60 14 Q73 3 78 7 Q69 10 62 17Z" fill="' + ivory + '" stroke="' + ink + '" stroke-width=".6"/>';
      h += '<line x1="23" y1="69" x2="23" y2="20" stroke="#7a5a2a" stroke-width="2"/><path d="M23 22 L15 28 L23 33 Z" fill="#c9ced6" stroke="' + ink + '" stroke-width=".7"/><path d="M23 14 L25.5 21 L20.5 21 Z" fill="#c9ced6" stroke="' + ink + '" stroke-width=".6"/>';
    }
    h += '<text x="50" y="67" font-size="10" text-anchor="middle" fill="' + ivory + '" font-family="Georgia,serif">' + L.SUITS[s] + FE + '</text>';
    var svg = '<svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="100" height="140" fill="#fbf3dc"/>' +
      '<path d="M0 0 L100 0 L100 140 L0 140Z" fill="none"/>' +
      '<g>' + h + '</g><g transform="rotate(180 50 70)">' + h + '</g>' +
      '<path d="M3 72.5 L97 67.5" stroke="' + gold + '" stroke-width="1.6"/>' +
      '<rect x="1.2" y="1.2" width="97.6" height="137.6" fill="none" stroke="' + robe + '" stroke-width="2.4"/></svg>';
    FACE_CACHE[key] = svg;
    return svg;
  }
  var PIPS = (function () {
    var L0 = 18, M = 50, R = 82;
    return {
      2: [[M, 0], [M, 1]], 3: [[M, 0], [M, 0.5], [M, 1]],
      4: [[L0, 0], [R, 0], [L0, 1], [R, 1]], 5: [[L0, 0], [R, 0], [M, 0.5], [L0, 1], [R, 1]],
      6: [[L0, 0], [R, 0], [L0, 0.5], [R, 0.5], [L0, 1], [R, 1]],
      7: [[L0, 0], [R, 0], [M, 0.25], [L0, 0.5], [R, 0.5], [L0, 1], [R, 1]],
      8: [[L0, 0], [R, 0], [M, 0.25], [L0, 0.5], [R, 0.5], [M, 0.75], [L0, 1], [R, 1]],
      9: [[L0, 0], [R, 0], [L0, 1 / 3], [R, 1 / 3], [M, 0.5], [L0, 2 / 3], [R, 2 / 3], [L0, 1], [R, 1]],
      10: [[L0, 0], [R, 0], [M, 1 / 6], [L0, 1 / 3], [R, 1 / 3], [L0, 2 / 3], [R, 2 / 3], [M, 5 / 6], [L0, 1], [R, 1]]
    };
  })();
  var ENH_TAG = { or: 'Or', verre: '×2', bonus: '+30', mult: '+4 M', acier: '×1,5', chance: '☘' };
  function cardEl(c, opts) {
    opts = opts || {};
    var d = document.createElement('div');
    d.dataset.id = c.id;
    if (opts.hidden) {
      d.className = 'card back';
      d.innerHTML = '<div class="mono">◆</div>';
      return d;
    }
    d.className = 'card s' + c.s + (c.enh ? ' e-' + c.enh : '') + (c.ed ? ' ed-' + c.ed : '') + (opts.mini ? ' mini' : '');
    var suit = L.SUITS[c.s] + FE, rk = L.RANK_LABEL[c.r];
    var html = '';
    if (c.enh === 'pierre') {
      html = '<div class="stone">Pierre</div><div class="tag">+50</div>';
    } else {
      html = '<div class="idx tl"><b>' + rk + '</b><i>' + suit + '</i></div><div class="idx br"><b>' + rk + '</b><i>' + suit + '</i></div>';
      if (opts.mini) html += '<div class="mini-c">' + suit + '</div>';
      else if (c.r >= 11 && c.r <= 13) html += '<div class="art">' + faceSVG(c.r, c.s) + '</div>';
      else if (c.r === 14) html += '<div class="ace"><span>' + suit + '</span></div>';
      else {
        html += '<div class="pips">';
        PIPS[c.r].forEach(function (p) {
          html += '<span style="left:' + p[0] + '%;top:' + (p[1] * 100) + '%"' + (p[1] > 0.5 ? ' class="dn"' : '') + '>' + suit + '</span>';
        });
        html += '</div>';
      }
      if (c.enh && ENH_TAG[c.enh]) html += '<div class="tag">' + ENH_TAG[c.enh] + '</div>';
    }
    if (c.ed) html += '<div class="shine"></div>';
    if (c.st && L.STAMPS[c.st]) html += '<div class="stamp st-' + c.st + '">' + L.STAMPS[c.st].icon + '</div>';
    d.innerHTML = html;
    if (opts.debuff) d.classList.add('debuff');
    return d;
  }
  function cardDescHTML(c, hidden) {
    if (hidden) return '<div class="tn">Carte face cachée</div><div>Elle se révélera une fois jouée ou défaussée.</div>';
    var h = '<div class="tn">' + esc(L.cardName(c)) + '</div>';
    if (c.enh !== 'pierre') h += '<div class="tsub">Valeur : ' + L.rankValue(c.r) + ' Jetons</div>';
    if (c.enh && L.SEALS[c.enh]) h += '<div class="tline">' + L.SEALS[c.enh].icon + ' ' + esc(L.SEALS[c.enh].desc) + '</div>';
    if (c.ed && L.EDITIONS[c.ed]) h += '<div class="tline">' + L.EDITIONS[c.ed].icon + ' ' + esc(L.EDITIONS[c.ed].name) + ' : ' + esc(L.EDITIONS[c.ed].desc) + '</div>';
    if (c.st && L.STAMPS[c.st]) h += '<div class="tline">' + L.STAMPS[c.st].icon + ' ' + esc(L.STAMPS[c.st].name) + ' : ' + esc(L.STAMPS[c.st].desc) + '</div>';
    if (run && L.isDebuffed(run, c)) h += '<div class="tline warn">Affaiblie par le Boss : elle ne compte pas.</div>';
    return h;
  }
  function charmTile(def, ch, opts) {
    opts = opts || {};
    var el = document.createElement('div');
    el.className = 'charm r-' + def.rar + (ch && ch.ed ? ' ed-' + ch.ed : '') + (opts.asleep ? ' asleep' : '');
    var badge = ch ? charmBadge(def, ch) : '';
    el.innerHTML = '<span class="ic">' + def.icon + '</span>' + (badge ? '<span class="val">' + badge + '</span>' : '') +
      (ch && ch.ed ? '<span class="edb">' + L.EDITIONS[ch.ed].icon + '</span><span class="shine"></span>' : '') + (opts.asleep ? '<span class="zz">z<sup>z</sup></span>' : '');
    return el;
  }
  function charmBadge(def, ch) {
    if (def.v0 === undefined) return '';
    if (def.desc.indexOf('×{v}') >= 0) return '×' + fmtM(ch.v);
    return (ch.v >= 0 ? '+' : '') + fmtM(ch.v);
  }
  function consIcon(c) { return c.kind === 'rite' ? L.RITES[c.rite].icon : '📖'; }
  function consName(c) { return c.kind === 'rite' ? L.RITES[c.rite].name : 'Grimoire : ' + L.HAND_BY_ID[c.hand].name; }

  /* ================= Rendu ================= */
  function renderTitle() {
    var saved = loadRun();
    $('btnContinue').classList.toggle('hidden', !saved);
    if (saved) $('btnContinue').innerHTML = 'Continuer<small>' + esc(L.DECK_BY_ID[saved.deckId].name) + ' · palier ' + saved.palier + '</small>';
    var t = [];
    if (meta.bestPalier > 0) t.push('Record : palier ' + meta.bestPalier);
    if (meta.wins) t.push(plural(meta.wins, 'victoire'));
    if (meta.bestHand) t.push('meilleure main ' + fmt(meta.bestHand));
    var nt = Object.keys(meta.trophies).length;
    if (nt) t.push(nt + '/' + L.TROPHIES.length + ' trophées');
    $('titleRecord').textContent = t.join(' · ');
    var today = L.todayStr();
    $('dailySub').textContent = meta.daily.date === today && meta.daily.best ? 'Aujourd’hui : palier ' + meta.daily.best : today.split('-').reverse().join('/');
    var tc = $('titleCards');
    if (!tc.childElementCount) {
      var cards = [L.makeCard(0, 13), L.makeCard(1, 12), L.makeCard(2, 14, 'or'), L.makeCard(3, 11)];
      cards[1].ed = 'irise';
      cards.forEach(function (c, i) {
        var el = cardEl(c);
        var a = (i - 1.5) * 12;
        el.style.transform = 'translateX(' + ((i - 1.5) * 52) + '%) rotate(' + a + 'deg) translateY(' + Math.abs(i - 1.5) * 8 + 'px)';
        el.style.animationDelay = (i * 0.3) + 's';
        tc.appendChild(el);
      });
    }
  }

  function renderHUD() {
    var bi = run.round === 2 ? L.bossInfo(run) : null;
    var dk = L.DECK_BY_ID[run.deckId];
    $('hudTable').innerHTML = '<div class="pal">Palier ' + run.palier + (run.endless ? ' ∞' : '') + '</div>' +
      '<div class="tbl' + (bi ? ' boss' : '') + '">' + esc(L.TABLE_NAMES[run.round]) + (bi ? ' · ' + esc(bi.name) : '') + '</div>';
    $('scoreVal').textContent = fmtS(run.score);
    $('targetVal').textContent = fmtS(run.target);
    var pct = Math.min(100, run.target ? run.score / run.target * 100 : 0);
    $('scoreBar').style.width = pct + '%';
    $('scoreBar').classList.toggle('full', pct >= 100);
    $('moneyVal').textContent = run.money;
    var playing = run.phase === 'play';
    $('handsVal').textContent = playing ? run.handsLeft : '–';
    $('discardsVal').textContent = playing ? run.discardsLeft : '–';
    $('deckVal').textContent = playing ? run.drawPile.length + '/' + run.deck.length : run.deck.length;
    $('scr-game').dataset.phase = run.phase;
    var en = L.ENJEUX[run.enjeu - 1];
    var info = '<div class="si-row"><span class="si-deck" style="--dc:' + dk.color + '">' + dk.icon + '</span><div><b>' + esc(run.challenge ? L.CHALLENGE_BY_ID[run.challenge].name : dk.name) + '</b>' +
      '<small>' + (run.challenge ? 'Défi' : esc(en.name)) + (run.mode === 'daily' ? ' · défi du jour' : '') + '</small></div></div>';
    if (bi && run.phase === 'play') info += '<div class="si-boss' + (bi.disabled ? ' off' : '') + '"><span>' + bi.icon + '</span><div><b>' + esc(bi.name) + '</b><small>' + esc(bi.disabled ? 'Neutralisé par l’Exorciste.' : bi.desc) + '</small></div></div>';
    if (run.privs.length) info += '<div class="si-privs">' + run.privs.map(function (id) { var p = L.PRIV_BY_ID[id]; return '<span title="' + esc(p.name + ' : ' + p.desc) + '">' + p.icon + '</span>'; }).join('') + '</div>';
    if (run.phase !== 'play' && run.phase !== 'result') info = sideSummary() + info;
    $('sideInfo').innerHTML = info;
  }

  // Résumé de la barre latérale hors des mains (boutique, choix de table, fin de partie)
  function sideSummary() {
    var m = L.mods(run), cap = Math.max(0, m.interestCap);
    var inter = m.noInterest || !cap ? 0 : Math.min(Math.floor(Math.max(0, run.money) / m.interestStep), cap);
    var nextT = run.phase === 'shop' || run.phase === 'select' ? L.targetForRun(run, run.round) : run.target;
    var h = '<div class="si-sum"><div class="ss-title">' + (run.phase === 'shop' ? 'Boutique' : run.phase === 'select' ? 'Avant la table' : 'Bilan') + '</div><div class="ss-grid">' +
      '<div><span>Écus</span><b>' + run.money + ' ◈</b></div>' +
      '<div><span>Intérêts à venir</span><b>' + (m.noInterest ? '—' : '+' + inter + ' ◈') + '</b><small>' + (m.noInterest ? 'désactivés' : '1 par ' + m.interestStep + ', max ' + cap) + '</small></div>' +
      '<div><span>Charmes</span><b>' + L.charmSlotsUsed(run) + ' / ' + L.maxCharms(run) + '</b></div>' +
      '<div><span>Objets</span><b>' + run.consumables.length + ' / ' + L.maxCons(run) + '</b></div>';
    if (run.phase === 'shop' || run.phase === 'select') h += '<div class="ss-wide"><span>' + esc(L.TABLE_NAMES[run.round]) + ' · objectif</span><b>' + fmtS(nextT) + '</b></div>';
    return h + '</div></div>';
  }

  function renderCharms(asleep) {
    var row = $('charmRow'); row.innerHTML = '';
    var cap = L.maxCharms(run) + run.charms.filter(function (c) { return c.ed === 'fantome'; }).length;
    var n = Math.max(cap, run.charms.length);
    row.style.setProperty('--n', n);
    var sleepId = run.boss && run.boss.sleep && L.bossActive(run) ? run.boss.sleep : null;
    for (var i = 0; i < n; i++) {
      var ch = run.charms[i];
      if (!ch) { var s = document.createElement('div'); s.className = 'slot'; row.appendChild(s); continue; }
      var def = L.CHARM_BY_ID[ch.id];
      var el = charmTile(def, ch, { asleep: (asleep && asleep[i]) || ch.id === sleepId });
      el.dataset.idx = i;
      el.addEventListener('click', onCharmClick);
      el.addEventListener('mouseenter', onCharmHover);
      el.addEventListener('mouseleave', onTipLeave);
      row.appendChild(el);
    }
    var cr = $('consRow'); cr.innerHTML = '';
    var mc = L.maxCons(run);
    cr.style.setProperty('--n', mc);
    for (var j = 0; j < Math.max(mc, run.consumables.length); j++) {
      var c = run.consumables[j];
      var ce = document.createElement('div');
      if (!c) { ce.className = 'cons empty'; cr.appendChild(ce); continue; }
      ce.className = 'cons k-' + c.kind; ce.dataset.idx = j;
      ce.innerHTML = '<span class="ic">' + consIcon(c) + '</span>';
      ce.setAttribute('aria-label', consName(c));
      ce.addEventListener('click', onConsClick);
      ce.addEventListener('mouseenter', onConsHover);
      ce.addEventListener('mouseleave', onTipLeave);
      cr.appendChild(ce);
    }
  }

  var hp = null; // geste en cours sur une carte de la main
  function renderHand(ids, opts) {
    opts = opts || {};
    var row = $('handRow'); row.innerHTML = '';
    if (run.phase !== 'play' && !opts.force) { renderedHand = {}; return; }
    ids = ids || run.hand;
    var now = {};
    ids.forEach(function (id, i) {
      var c = L.getCard(run, id); if (!c) return;
      var el = cardEl(c, { hidden: !!run.hidden[id], debuff: L.isDebuffed(run, c) });
      if (selected.indexOf(id) >= 0) el.classList.add('sel');
      if (!renderedHand[id] && !opts.noDeal) { el.classList.add('deal'); el.style.animationDelay = (i * 0.045 * speedK()) + 's'; }
      bindHandCard(el, id);
      row.appendChild(el);
      now[id] = 1;
    });
    renderedHand = now;
    layoutHand();
  }
  function layoutHand() {
    var row = $('handRow');
    var cards = row.querySelectorAll('.card');
    var n = cards.length; if (!n) return;
    var W = row.clientWidth - 12, cw = cards[0].offsetWidth;
    var gap = Math.min(6, (W - n * cw) / Math.max(1, n - 1));
    var mid = (n - 1) / 2;
    cards.forEach(function (el, i) {
      el.style.marginLeft = i ? gap + 'px' : '0';
      var off = i - mid;
      el.style.setProperty('--rot', (off * (n > 6 ? 2.2 : 3)) + 'deg');
      el.style.setProperty('--arc', (Math.abs(off) * Math.abs(off) * 1.3) + 'px');
      el.style.zIndex = i + 1;
    });
  }
  function bindHandCard(el, id) {
    el.addEventListener('pointerdown', function (e) {
      if (busy || run.phase !== 'play' || (e.button != null && e.button > 0)) return;
      var st = { id: id, el: el, x0: e.clientX, y0: e.clientY, drag: false, long: false, pid: e.pointerId };
      hp = st;
      try { el.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
      st.timer = setTimeout(function () {
        if (hp === st && !st.drag) { st.long = true; showTip(el, cardDescHTML(L.getCard(run, id), !!run.hidden[id])); if (navigator.vibrate) { try { navigator.vibrate(12); } catch (er) { /* rien */ } } }
      }, 460);
    });
    el.addEventListener('pointermove', function (e) {
      if (!hp || hp.el !== el) return;
      var dx = e.clientX - hp.x0, dy = e.clientY - hp.y0;
      if (!hp.drag && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) { hp.drag = true; clearTimeout(hp.timer); hideTip(); el.classList.add('dragging'); }
      if (hp.drag) { el.style.translate = dx + 'px -14px'; hp.x = e.clientX; }
    });
    var end = function (e, cancel) {
      if (!hp || hp.el !== el) return;
      var st = hp; hp = null;
      clearTimeout(st.timer);
      if (st.drag) {
        el.classList.remove('dragging'); el.style.translate = '';
        if (!cancel) {
          var x = e.clientX, others = Array.prototype.filter.call($('handRow').querySelectorAll('.card'), function (k) { return k !== el; });
          var idx = 0;
          others.forEach(function (k) { var r = k.getBoundingClientRect(); if (r.left + r.width / 2 < x) idx++; });
          var order = run.hand.filter(function (h) { return h !== id; });
          order.splice(idx, 0, id);
          if (L.reorderHand(run, order).ok) { saveRun(); Snd.click(); }
        }
        renderHand(null, { noDeal: true });
        return;
      }
      if (st.long) { return; }
      if (!cancel) toggleSelect(id);
    };
    el.addEventListener('pointerup', function (e) { end(e, false); });
    el.addEventListener('pointercancel', function (e) { end(e, true); });
    el.addEventListener('mouseenter', function () {
      var c = L.getCard(run, id);
      if (!c || hp || busy) return;
      if (c.enh || c.ed || c.st || run.hidden[id] || L.isDebuffed(run, c)) { tipHover = setTimeout(function () { showTip(el, cardDescHTML(c, !!run.hidden[id]), null, true); }, 380); }
    });
    el.addEventListener('mouseleave', onTipLeave);
  }

  function setHandName(name, lvl) {
    $('handName').innerHTML = esc(name) + (lvl ? '<span class="lv">niv. ' + lvl + '</span>' : '');
  }
  function setCM(ch, mu) { $('chipsVal').textContent = fmtS(ch); $('multVal').textContent = fmtM(mu); }
  function renderPreview() {
    var row = $('handRow');
    row.querySelectorAll('.card.willscore').forEach(function (e) { e.classList.remove('willscore'); });
    if (run.phase !== 'play') { setHandName(run.phase === 'shop' ? 'Boutique' : ''); setCM(0, 0); return; }
    var five = L.mustPlayFive(run);
    if (!selected.length) { setHandName(five ? 'Choisissez exactement 5 cartes' : 'Choisissez jusqu’à 5 cartes'); setCM(0, 0); }
    else if (selected.some(function (id) { return run.hidden[id]; })) { setHandName('???'); setCM(0, 0); }
    else {
      var p = L.previewHand(run, selected);
      setHandName(p.name, p.level); setCM(p.chips, p.mult);
      if (!L.mods(run).allScore) p.scoringIds.forEach(function (id) { var e = row.querySelector('.card[data-id="' + id + '"]'); if (e) e.classList.add('willscore'); });
    }
    var can = !busy && selected.length > 0;
    $('btnPlay').disabled = !can || (five && selected.length !== 5);
    $('btnDiscard').disabled = !can || run.discardsLeft <= 0;
    $('btnPlay').innerHTML = 'Jouer<small>' + plural(run.handsLeft, 'main') + '</small>';
    $('btnDiscard').innerHTML = 'Défausser<small>' + run.discardsLeft + ' restante' + (run.discardsLeft > 1 ? 's' : '') + '</small>';
  }

  function renderAll() {
    if (!run) return;
    renderHUD();
    renderCharms();
    renderHand();
    renderPreview();
    renderPanel();
    if (run.pending && $('modal').classList.contains('hidden')) openPending();
  }

  /* ================= Panneaux ================= */
  function tableIcon(i) { return ['◆', '◆◆', '♛'][i]; }
  function statsHTML() {
    var s = run.stats;
    return '<div class="stats">' +
      stat('Palier atteint', run.palier) + stat('Tables gagnées', s.rounds) +
      stat('Meilleure main', fmt(s.bestHand) + (s.bestHandName ? ' <small>(' + esc(s.bestHandName) + ')</small>' : '')) +
      stat('Mains jouées', s.handsPlayed) + stat('Défausses', s.discards) + stat('Écus gagnés', s.ecus) +
      stat('Charmes achetés', s.charmsBought) + stat('Grimoires lus', s.grimoires) + stat('Rites', s.rites) + stat('Boss vaincus', s.bosses) +
      '</div>';
  }
  function stat(k, v) { return '<div class="stat"><span>' + k + '</span><b>' + v + '</b></div>'; }
  function trophyStrip() {
    if (!runTrophies.length) return '';
    return '<div class="shop-section">Trophées obtenus</div><div class="tstrip">' + runTrophies.map(function (id) { var t = L.TROPHY_BY_ID[id]; return '<span title="' + esc(t.desc) + '">' + t.icon + ' ' + esc(t.name) + '</span>'; }).join('') + '</div>';
  }

  function renderPanel() {
    var p = $('panel');
    var ph = run.phase;
    if (ph === 'play') { p.classList.add('hidden'); p.innerHTML = ''; return; }
    p.classList.remove('hidden');
    p.dataset.phase = ph;
    var h = '';
    if (ph === 'select') {
      var bi = L.bossInfo(run);
      h += '<div class="panel-scroll"><h2>Palier ' + run.palier + '</h2>';
      var nextFinal = Math.ceil(run.palier / L.FINAL_PALIER) * L.FINAL_PALIER;
      h += '<p class="sub">' + (run.endless ? 'Mode infini — jusqu’où irez-vous ?' : 'Palier ' + run.palier + ' sur ' + L.FINAL_PALIER) +
        (nextFinal !== run.palier ? ' · Grand Maître au palier ' + nextFinal : ' · <b class="gm">Grand Maître !</b>') + '</p><div class="tables">';
      for (var i = 0; i < 3; i++) {
        var t = L.targetForRun(run, i);
        var reward = i === 2 && bi && bi.final ? L.FINAL_REWARD : (i === 0 && L.mods(run).smallNoReward ? 0 : L.TABLE_REWARD[i]);
        h += '<div class="table-tile' + (i === 2 ? ' boss' : '') + (i === run.round ? ' cur' : i < run.round ? ' done' : '') + (i === 2 && bi && bi.final ? ' final' : '') + '">' +
          '<div class="ti">' + (i === 2 && bi ? bi.icon : tableIcon(i)) + '</div><div class="tt">' + L.TABLE_NAMES[i] + '</div>' +
          '<div class="tg">' + fmtS(t) + '</div><div class="tr">' + (i < run.round ? 'Passée' : 'Gain ' + reward + ' ◈') + '</div>';
        if (i < 2 && i >= run.round && run.favorOffers) {
          var f = L.FAVOR_BY_ID[run.favorOffers[i]];
          h += '<div class="favor" title="' + esc(f.desc) + '"><span>' + f.icon + '</span>' + esc(f.name) + '</div>';
          if (i === run.round) h += '<button class="btn mini-btn" data-act="skip" type="button">Esquiver</button>';
        }
        h += '</div>';
      }
      h += '</div>';
      if (run.round < 2 && run.favorOffers) { var fv = L.FAVOR_BY_ID[run.favorOffers[run.round]]; h += '<p class="hint">Esquiver la table : pas de gains ni de boutique, mais la faveur « ' + esc(fv.name) + ' » — ' + esc(fv.desc) + '</p>'; }
      if (bi) h += '<div class="boss-card' + (bi.final ? ' final' : '') + (bi.disabled ? ' off' : '') + '"><div class="bi">' + bi.icon + '</div><div><div class="bn">' + esc(bi.name) + (bi.final ? ' <small>Grand Maître</small>' : '') + '</div><div class="bd">' + esc(bi.disabled ? 'Neutralisé par votre Exorciste.' : bi.desc) + '</div></div></div>';
      h += '</div><div class="panel-foot"><button class="btn gold big" data-primary data-act="start" type="button">Affronter · ' + L.TABLE_NAMES[run.round] + '</button></div>';
    } else if (ph === 'result') {
      var r = run.reward;
      h += '<div class="panel-scroll"><h2>' + (r.final ? 'Grand Maître vaincu !' : r.boss ? 'Boss vaincu !' : 'Table remportée !') + '</h2>';
      h += '<div class="big-score">Score<b>' + fmt(r.score) + '</b>objectif ' + fmt(r.target) + '</div><div class="result-lines">';
      r.lines.forEach(function (l, k) { h += '<div class="rl" style="animation-delay:' + (k * 0.12 * speedK()) + 's"><span>' + esc(l.label) + '</span><b>+' + l.amt + ' ◈</b></div>'; });
      h += '<div class="rl total" style="animation-delay:' + (r.lines.length * 0.12 * speedK()) + 's"><span>Total</span><b>' + r.total + ' ◈</b></div></div></div>';
      h += '<div class="panel-foot"><button class="btn gold big" id="cashBtn" data-primary data-act="cash" type="button">Encaisser ' + r.total + ' ◈</button></div>';
    } else if (ph === 'shop') {
      h += '<div class="panel-scroll"><div class="shop-head"><h2>Boutique</h2><div class="shop-money"><span class="coin">◈</span>' + run.money + '</div></div>';
      h += '<p class="sub">Charmes : ' + L.charmSlotsUsed(run) + '/' + L.maxCharms(run) + ' · touchez un charme en haut pour le vendre ou le déplacer.</p>';
      var charms = [], cons = [], packs = [];
      run.shop.offers.forEach(function (o, idx) { (o.kind === 'charm' ? charms : o.kind === 'pack' ? packs : cons).push(offerHTML(o, idx)); });
      h += '<div class="shop-rows">';
      if (charms.length) h += '<div class="shop-grp"><div class="shop-section">Charmes</div><div class="offers">' + charms.join('') + '</div></div>';
      if (cons.length) h += '<div class="shop-grp"><div class="shop-section">Grimoires, rites & objets</div><div class="offers">' + cons.join('') + '</div></div>';
      if (packs.length) h += '<div class="shop-grp"><div class="shop-section">Pochettes</div><div class="offers">' + packs.join('') + '</div></div>';
      if (run.privOffer) {
        var pv = L.PRIV_BY_ID[run.privOffer], pp = L.privPrice(run);
        h += '<div class="shop-grp grp-priv"><div class="shop-section">Privilège du palier</div><div class="priv-offer"><div class="pi">' + pv.icon + '</div><div class="pt"><b>' + esc(pv.name) + '</b><span>' + esc(pv.desc) + '</span><small>Permanent pour toute la partie.</small></div>' +
          '<button class="btn gold" data-act="priv" type="button"' + (pp > run.money ? ' disabled' : '') + '>Acheter<small>' + pp + ' ◈</small></button></div></div>';
      }
      h += '</div>';
      h += '</div><div class="panel-foot"><button class="btn blue" data-act="reroll" type="button">Relancer<small>' + (run.shop.free > 0 ? 'Gratuit ×' + run.shop.free : run.shop.rerollCost + ' ◈') + '</small></button>' +
        '<button class="btn gold" data-primary data-act="leave" type="button">Table suivante<small>' + L.TABLE_NAMES[run.round] + '</small></button></div>';
    } else if (ph === 'over') {
      var rec = run.palier > startBest;
      h += '<div class="panel-scroll"><h2>Partie terminée</h2><p class="sub">Battu à la ' + L.TABLE_NAMES[run.round].toLowerCase() + ' du palier ' + run.palier +
        ' (' + fmt(run.score) + ' / ' + fmt(run.target) + ')</p>' + (rec ? '<p class="newrec">Nouveau record : palier ' + run.palier + ' !</p>' : '') + statsHTML() + trophyStrip() +
        '<p class="seedline">Graine : <b>' + L.seedCode(run.seed) + '</b></p></div>';
      h += '<div class="panel-foot"><button class="btn" data-act="tomenu" type="button">Menu</button><button class="btn gold" data-primary data-act="again" type="button">Rejouer</button></div>';
    } else if (ph === 'won') {
      h += '<div class="panel-scroll"><h2>Victoire !</h2><p class="sub">Les ' + L.FINAL_PALIER + ' paliers sont tombés. Le salon vous appartient.</p>';
      if (!run.challenge && run.enjeu < L.ENJEUX.length) h += '<p class="newrec">' + esc(L.ENJEUX[run.enjeu].name) + ' débloqué !</p>';
      h += statsHTML() + trophyStrip() + '<p class="seedline">Graine : <b>' + L.seedCode(run.seed) + '</b></p></div>';
      h += '<div class="panel-foot"><button class="btn" data-act="finish" type="button">Terminer</button><button class="btn gold" data-primary data-act="endless" type="button">Mode infini</button></div>';
    }
    p.innerHTML = h;
  }
  function edBadge(ed) { return ed ? '<span class="oed ed-' + ed + '">' + L.EDITIONS[ed].icon + ' ' + L.EDITIONS[ed].name + '</span>' : ''; }
  function offerHTML(o, idx) {
    var info = L.offerInfo(o);
    var kinds = { charm: 'Charme', grimoire: 'Grimoire', rite: 'Rite', seal: 'Sceau', stamp: 'Cachet', tool: 'Outil', pack: 'Pochette' };
    var cls = 'offer k-' + o.kind + (info.rar ? ' r-' + info.rar : '') + (o.sold ? ' sold' : '') + (o.ed ? ' ed-' + o.ed : '');
    var dis = o.sold || o.price > run.money ? ' disabled' : '';
    var price = o.price === 0 ? 'Gratuit' : o.price + ' ◈';
    var btns;
    if (o.sold) btns = '<button class="btn" disabled type="button">' + (o.kind === 'pack' ? 'Ouverte' : 'Vendu') + '</button>';
    else if (o.kind === 'grimoire' || o.kind === 'rite') btns = '<div class="btns"><button class="btn"' + dis + ' data-act="buy" data-i="' + idx + '" type="button">Garder<small>' + price + '</small></button>' +
      '<button class="btn gold"' + dis + ' data-act="buyuse" data-i="' + idx + '" type="button">' + (o.kind === 'rite' ? 'Utiliser' : 'Lire') + '<small>' + price + '</small></button></div>';
    else btns = '<button class="btn gold"' + dis + ' data-act="buy" data-i="' + idx + '" type="button">' + (o.kind === 'pack' ? 'Ouvrir' : 'Acheter') + ' · ' + price + '</button>';
    var icon = '<div class="oi"><span>' + info.icon + '</span>' + (o.ed ? '<i class="shine"></i>' : '') + '</div>';
    if (o.kind === 'pack') icon = '<div class="oi pack p-' + o.pack + (o.size === 'g' ? ' big' : '') + '"><span>' + info.icon + '</span></div>';
    return '<div class="' + cls + '"><div class="okind">' + kinds[o.kind] + '</div>' + icon + '<div class="on">' + esc(info.name) + '</div>' +
      (info.rar ? '<div class="orar">' + L.RARITY[info.rar].name + '</div>' : '') + edBadge(o.ed) + '<div class="od">' + esc(info.desc) + '</div>' + btns + '</div>';
  }

  function onPanelClick(e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled || busy) return;
    var act = b.dataset.act, res;
    if (act === 'start') { res = L.startTable(run); if (res.ok) { Snd.shuffle(); selected = []; renderedHand = {}; commit(); } }
    else if (act === 'skip') {
      res = L.skipTable(run);
      if (!res.ok) { toast(res.msg); Snd.error(); return; }
      var f = L.FAVOR_BY_ID[res.favor];
      banner(f.icon, 'Faveur : ' + f.name, f.desc); Snd.pack();
      commit();
    }
    else if (act === 'cash') {
      var from = b;
      res = L.cashOut(run);
      if (res.ok) {
        Snd.coin(); FX.coins(from, $('moneyBox'), 10); bumpMoney(); commit(); hubProgress();
        if (res.won) { Snd.fanfare(); FX.confetti(); trophies({ type: 'end' }); }
      }
    }
    else if (act === 'buy' || act === 'buyuse') {
      var i = +b.dataset.i;
      var o = run.shop.offers[i];
      res = L.buy(run, i, { use: act === 'buyuse' });
      if (!res.ok) { toast(res.msg); Snd.error(); return; }
      if (o.kind === 'grimoire' && act === 'buyuse') { Snd.level(); toast(L.HAND_BY_ID[o.hand].name + ' passe au niveau ' + run.levels[o.hand] + ' !'); }
      else if (o.kind === 'rite' && act === 'buyuse' && !run.pending) { Snd.level(); toast(L.RITES[o.rite].name + ' accompli.'); }
      else if (o.kind === 'pack') Snd.pack();
      else Snd.buy();
      FX.burstEl(b, { n: 12 });
      commit();
      if (o.kind === 'charm') { var el = document.querySelector('.charm[data-idx="' + (run.charms.length - 1) + '"]'); retrig(el, 'pulse'); FX.burstEl(el, { n: 18 }); }
    }
    else if (act === 'priv') {
      res = L.buyPriv(run);
      if (!res.ok) { toast(res.msg); Snd.error(); return; }
      var pv = L.PRIV_BY_ID[res.id];
      Snd.fanfare(); banner(pv.icon, 'Privilège : ' + pv.name, pv.desc); FX.burstEl(b, { n: 30, colors: ['#f0c54a', '#fff3c8'] });
      commit();
    }
    else if (act === 'reroll') { res = L.reroll(run); if (!res.ok) { toast(res.msg); Snd.error(); return; } Snd.shuffle(); commit(); }
    else if (act === 'leave') { res = L.leaveShop(run); if (res.ok) commit(); else toast(res.msg); }
    else if (act === 'tomenu') { goTitle(); }
    else if (act === 'again') { startRun(lastOpts || { deck: run.deckId, enjeu: run.enjeu, challenge: run.challenge }); }
    else if (act === 'finish') { endRun(); goTitle(); }
    else if (act === 'endless') { res = L.continueEndless(run); if (res.ok) { commit(); hubProgress(); } }
  }
  function bumpMoney() { retrig($('moneyBox'), 'bump'); }

  function commit() { saveRun(); renderAll(); }

  /* ================= Sélection & actions ================= */
  function toggleSelect(id) {
    if (busy || run.phase !== 'play') return;
    var i = selected.indexOf(id);
    if (i >= 0) selected.splice(i, 1);
    else {
      if (selected.length >= 5) { toast('5 cartes maximum.'); Snd.error(); return; }
      selected.push(id);
    }
    Snd.select(i < 0);
    var el = document.querySelector('#handRow .card[data-id="' + id + '"]');
    if (el) el.classList.toggle('sel', selected.indexOf(id) >= 0);
    renderPreview();
  }

  function elFor(src) {
    if (!src) return null;
    if (src.charm != null) return document.querySelector('.charm[data-idx="' + src.charm + '"]');
    if (src.card != null) return document.querySelector('#playArea .card[data-id="' + src.card + '"]');
    if (src.held != null) return document.querySelector('#handRow .card[data-id="' + src.held + '"]');
    return null;
  }

  async function doPlay() {
    if (busy || run.phase !== 'play' || !selected.length) return;
    var before = run.hand.slice(), oldScore = run.score, ids = selected.slice(), target = run.target;
    var res = L.play(run, ids);
    if (!res.ok) { toast(res.msg); Snd.error(); return; }
    busy = true; selected = [];
    saveRun();
    hideTip();
    $('btnPlay').disabled = true; $('btnDiscard').disabled = true;
    renderHand(before.filter(function (id) { return ids.indexOf(id) < 0; }), { noDeal: true, force: true });
    if (res.asleep) renderCharms(res.asleep);
    var pa = $('playArea');
    pa.querySelectorAll('.card, .total-pop, .zero-pop').forEach(function (n) { n.remove(); });
    res.played.forEach(function (c, i) { var el = cardEl(c); el.style.animationDelay = (i * 0.05 * speedK()) + 's'; pa.appendChild(el); });
    Snd.deal();
    setHandName(res.name, res.level); setCM(res.baseChips, res.baseMult);
    retrig($('handName'), 'pop');
    await wait(D(420));
    res.scoringIds.forEach(function (id) { var el = pa.querySelector('.card[data-id="' + id + '"]'); if (el) el.classList.add('scoring'); });
    await wait(D(240));
    var n = 0, k2 = res.events.length > 36 ? 36 / res.events.length : 1;
    for (var k = 0; k < res.events.length; k++) {
      var ev = res.events[k], el = elFor(ev.src);
      if (ev.kind === 'debuff') { floatAt(el, 'Affaiblie', 'info'); Snd.error(); await wait(D(260)); continue; }
      if (ev.kind === 'retrigger') { floatAt(el, 'Encore !', 'info'); await wait(D(200 * k2)); continue; }
      if (ev.kind === 'lasse') { var zp = document.createElement('div'); zp.className = 'zero-pop'; zp.textContent = ev.reason === 'tyran' ? 'Le Tyran refuse cette main !' : 'Blasé… aucun point !'; pa.appendChild(zp); Snd.error(); await wait(D(700)); continue; }
      if (ev.src && ev.src.charm != null) retrig(el, 'pulse');
      else if (ev.src && ev.src.held != null) retrig(el, 'heldpulse');
      else if (el) retrig(el, 'trig');
      if (ev.kind === 'chips') { floatAt(el, '+' + fmtS(ev.amt), 'chips'); retrig($('chipsBox'), 'hit'); Snd.chip(n); }
      else if (ev.kind === 'mult') { floatAt(el, '+' + fmtM(ev.amt) + ' Mult', 'mult'); retrig($('multBox'), 'hit'); Snd.mult(n); }
      else if (ev.kind === 'xmult') { floatAt(el, '×' + fmtM(ev.amt) + ' Mult', 'xmult'); retrig($('multBox'), 'hit'); Snd.xmult(); FX.burstEl($('multBox'), { n: 10, colors: ['#ec5a6f', '#fff'] }); }
      else if (ev.kind === 'money') { floatAt(el, '+' + ev.amt + ' ◈', 'money'); Snd.coin(); $('moneyVal').textContent = run.money; bumpMoney(); }
      if (el && ev.src && ev.src.charm == null && (ev.kind === 'xmult' || ev.kind === 'mult')) FX.burstEl(el, { n: 6, colors: ['#ec5a6f', '#f5dd9a'], speed: 3 });
      setCM(ev.chips, ev.mult);
      n++;
      await wait(D((ev.src && ev.src.charm != null ? 300 : 230) * k2));
    }
    var ratio = res.total / Math.max(1, target);
    var sb = $('scorebox');
    if (!res.zero) {
      var tp = document.createElement('div');
      tp.className = 'total-pop' + (ratio >= 1 ? ' huge' : ratio >= 0.4 ? ' big' : '');
      tp.textContent = '0';
      pa.appendChild(tp);
      countUp(tp, 0, res.total, D(450)).then(function () { tp.textContent = fmt(res.total); });
      if (ratio >= 0.4) { sb.classList.add('onfire'); if (ratio >= 1) sb.classList.add('inferno'); Snd.fire(); FX.embers(sb, ratio >= 1 ? 60 : 25); }
      Snd.total(ratio >= 1);
      FX.burstEl(tp, { n: ratio >= 1 ? 50 : 18, speed: ratio >= 1 ? 7 : 4 });
      if (ratio >= 1) shake(true); else if (ratio >= 0.3) shake(false);
    }
    await countUp($('scoreVal'), oldScore, run.score, D(600));
    var pct = Math.min(100, run.score / run.target * 100);
    if (run.phase !== 'result') { $('scoreBar').style.width = pct + '%'; $('scoreBar').classList.toggle('full', pct >= 100); }
    else { $('scoreBar').style.width = '100%'; $('scoreBar').classList.add('full'); }
    res.broken.forEach(function (id) { var e2 = pa.querySelector('.card[data-id="' + id + '"]'); floatAt(e2, 'Brisée !', 'info'); if (e2) { e2.classList.add('shatter'); FX.burstEl(e2, { n: 16, colors: ['#cfe8ff', '#fff', '#8fbfe6'] }); } });
    if (res.broken.length) Snd.glass();
    if (res.removedCharms.length) toast('Un charme s’est épuisé : ' + res.removedCharms.map(function (id) { return L.CHARM_BY_ID[id].name; }).join(', '));
    await wait(D(700));
    sb.classList.remove('onfire', 'inferno');
    pa.querySelectorAll('.card').forEach(function (c, i) { c.style.transitionDelay = (i * 0.04 * speedK()) + 's'; c.classList.add('out'); });
    await wait(D(380));
    pa.querySelectorAll('.card, .total-pop, .zero-pop').forEach(function (nd) { nd.remove(); });
    busy = false;
    trophies({ type: 'hand', res: res });
    if (res.roundWon) {
      Snd.win();
      trophies({ type: 'round', reward: run.reward });
      if (run.reward && run.reward.dead && run.reward.dead.length) toast('Charme consumé : ' + run.reward.dead.map(function (id) { return L.CHARM_BY_ID[id].name; }).join(', '));
      if (!meta.settings.reduce) { stampBanner(run.reward.final ? 'Grand Maître vaincu !' : run.reward.boss ? 'Boss vaincu !' : 'Table remportée !'); await wait(D(700)); }
      saveRun();
    }
    if (res.over) { gameOver(); return; }
    renderAll();
  }
  function stampBanner(text) {
    var s = document.createElement('div'); s.className = 'stamp-banner'; s.textContent = text;
    $('stage').appendChild(s); FX.burstEl(s, { n: 40, speed: 6 });
    setTimeout(function () { s.remove(); }, 1300);
  }

  async function doDiscard() {
    if (busy || run.phase !== 'play' || !selected.length) return;
    var ids = selected.slice();
    var res = L.discard(run, ids);
    if (!res.ok) { toast(res.msg); Snd.error(); return; }
    busy = true; selected = [];
    ids.forEach(function (id) { var el = document.querySelector('#handRow .card[data-id="' + id + '"]'); if (el) el.classList.add('gone'); });
    Snd.deal();
    if (res.destroyed && res.destroyed.length) toast('Le Rebut détruit la carte défaussée.');
    if (res.created) toast('Cachet de savoir : un Grimoire apparaît !');
    saveRun();
    await wait(D(280));
    busy = false;
    if (run.phase === 'over') { gameOver(); return; }
    renderAll();
  }

  function doSort(mode) {
    if (busy || !run || run.phase !== 'play') return;
    L.sortHand(run, mode); Snd.click(); saveRun(); renderHand(null, { noDeal: true }); renderPreview();
  }

  function gameOver() {
    Snd.lose();
    endRun();
    renderAll();
  }
  function endRun() {
    if (!run || ended) return;
    L.recordRunEnd(meta, run);
    trophies({ type: 'end' });
    saveMeta();
    clearRun();
    ended = true;
    hubProgress();
  }

  /* ================= Infobulles ================= */
  var tipHover = 0, tipSticky = false;
  function showTip(el, html, binder, hover) {
    clearTimeout(tipHover);
    var t = $('tip');
    t.innerHTML = html;
    t.classList.remove('hidden');
    tipSticky = !hover;
    var r = el.getBoundingClientRect();
    var tw = t.offsetWidth, th = t.offsetHeight;
    var x = Math.max(8, Math.min(window.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2));
    var y = r.bottom + 8;
    if (y + th > window.innerHeight - 8) y = Math.max(8, r.top - th - 8);
    t.style.left = x + 'px'; t.style.top = y + 'px';
    if (binder) binder(t);
  }
  function hideTip() { clearTimeout(tipHover); var t = $('tip'); if (t) t.classList.add('hidden'); tipSticky = false; }
  function onTipLeave() { clearTimeout(tipHover); if (!tipSticky) hideTip(); }
  function charmTipHTML(idx, withActions) {
    var ch = run.charms[idx], def = L.CHARM_BY_ID[ch.id];
    var canAct = withActions && !busy && !run.pending && ['play', 'shop', 'select'].indexOf(run.phase) >= 0;
    var h = '<div class="tn">' + def.icon + ' ' + esc(def.name) + '</div><div class="tr r-' + def.rar + '">' + L.RARITY[def.rar].name + (ch.ed ? ' · ' + L.EDITIONS[ch.ed].name : '') + '</div>' +
      '<div>' + esc(L.charmDesc(def, ch, run)) + '</div>';
    if (ch.ed) h += '<div class="tline">' + L.EDITIONS[ch.ed].icon + ' ' + esc(L.EDITIONS[ch.ed].name) + ' : ' + esc(L.EDITIONS[ch.ed].desc) + '</div>';
    if (run.boss && run.boss.sleep === ch.id && L.bossActive(run)) h += '<div class="tline warn">Endormi par le Renégat pendant cette table.</div>';
    if (canAct) h += '<div class="tb">' + (idx > 0 ? '<button class="btn" data-mv="-1" type="button" aria-label="Vers la gauche">◀</button>' : '') +
      '<button class="btn red" data-sell type="button">Vendre · +' + L.sellValue(ch, run) + ' ◈</button>' +
      (idx < run.charms.length - 1 ? '<button class="btn" data-mv="1" type="button" aria-label="Vers la droite">▶</button>' : '') + '</div>';
    return h;
  }
  function onCharmHover(e) {
    if (tipSticky || (e.pointerType && e.pointerType !== 'mouse')) return;
    var el = e.currentTarget, idx = +el.dataset.idx;
    tipHover = setTimeout(function () { if (run.charms[idx]) showTip(el, charmTipHTML(idx, false), null, true); }, 250);
  }
  function onCharmClick(e) {
    e.stopPropagation();
    var el = e.currentTarget, idx = +el.dataset.idx, ch = run.charms[idx]; if (!ch) return;
    showTip(el, charmTipHTML(idx, true), function (t) {
      var b = t.querySelector('[data-sell]');
      if (b) b.addEventListener('click', function () {
        var res = L.sell(run, idx);
        if (!res.ok) { toast(res.msg); return; }
        Snd.coin(); FX.coins(el, $('moneyBox'), 5); bumpMoney(); hideTip(); commit();
      });
      t.querySelectorAll('[data-mv]').forEach(function (mb) {
        mb.addEventListener('click', function () {
          var to = idx + (+mb.dataset.mv);
          if (L.moveCharm(run, idx, to).ok) { Snd.click(); commit(); var ne = document.querySelector('.charm[data-idx="' + to + '"]'); if (ne) ne.click(); }
        });
      });
    });
  }
  function consTipHTML(idx, withActions) {
    var c = run.consumables[idx];
    var can = withActions && !busy && !run.pending && ['play', 'shop', 'select'].indexOf(run.phase) >= 0;
    var h;
    if (c.kind === 'grimoire') {
      var hd = L.HAND_BY_ID[c.hand];
      h = '<div class="tn">📖 Grimoire : ' + esc(hd.name) + '</div><div>Niveau actuel ' + run.levels[c.hand] + '. Lire : +1 niveau (+' + hd.lc + ' Jetons, +' + hd.lm + ' Mult).</div>';
    } else {
      var rd = L.RITES[c.rite];
      h = '<div class="tn">' + rd.icon + ' ' + esc(rd.name) + '</div><div>' + esc(rd.desc) + '</div>';
      if (rd.n) h += '<div class="tsub">' + (run.phase === 'play' ? 'Sélectionnez jusqu’à ' + rd.n + ' carte' + (rd.n > 1 ? 's' : '') + ' de votre main, puis utilisez-le.' + (selected.length ? ' (' + selected.length + ' sélectionnée' + (selected.length > 1 ? 's' : '') + ')' : '') : 'Hors table : choisissez parmi 8 cartes de votre paquet.') + '</div>';
    }
    if (can) h += '<div class="tb"><button class="btn gold" data-use type="button">' + (c.kind === 'grimoire' ? 'Lire' : 'Utiliser') + '</button><button class="btn red" data-sell type="button">Vendre · +1 ◈</button></div>';
    return h;
  }
  function onConsHover(e) {
    if (tipSticky || (e.pointerType && e.pointerType !== 'mouse')) return;
    var el = e.currentTarget, idx = +el.dataset.idx;
    tipHover = setTimeout(function () { if (run.consumables[idx]) showTip(el, consTipHTML(idx, false), null, true); }, 250);
  }
  function onConsClick(e) {
    e.stopPropagation();
    var el = e.currentTarget, idx = +el.dataset.idx, c = run.consumables[idx]; if (!c) return;
    showTip(el, consTipHTML(idx, true), function (t) {
      var u = t.querySelector('[data-use]'), s = t.querySelector('[data-sell]');
      if (u) u.addEventListener('click', function () { useCons(idx); });
      if (s) s.addEventListener('click', function () {
        var res = L.sellConsumable(run, idx); if (!res.ok) { toast(res.msg); return; }
        Snd.coin(); hideTip(); commit();
      });
    });
  }
  function useCons(idx) {
    var c = run.consumables[idx]; if (!c) return;
    var targets = c.kind === 'rite' && L.RITES[c.rite].n && run.phase === 'play' ? selected.slice() : null;
    var res = L.useConsumable(run, idx, targets);
    if (!res.ok) { toast(res.msg); Snd.error(); return; }
    hideTip();
    if (res.kind === 'grimoire') { Snd.level(); toast(L.HAND_BY_ID[res.hand].name + ' passe au niveau ' + res.level + ' !'); }
    else if (res.pending) { Snd.pack(); }
    else { Snd.level(); toast(riteMsg(res)); }
    if (targets) {
      selected = selected.filter(function (id) { return run.hand.indexOf(id) >= 0; });
      targets.forEach(function (id) { var e2 = document.querySelector('#handRow .card[data-id="' + id + '"]'); FX.burstEl(e2, { n: 12, colors: ['#a36be0', '#f5dd9a'] }); });
      renderedHand = {};
      run.hand.forEach(function (id) { renderedHand[id] = 1; });
    }
    commit();
  }
  function riteMsg(r) {
    var d = L.RITES[r.rite];
    if (r.rite === 'heritage' || r.rite === 'marche') return d.name + ' : +' + r.money + ' écus.';
    if (r.rite === 'mecene') return d.name + ' : ' + L.CHARM_BY_ID[r.charm].name + ' rejoint vos charmes !';
    if (r.rite === 'fortune') return r.miss ? 'La roue tourne… rien cette fois.' : L.CHARM_BY_ID[r.charm].name + ' devient ' + L.EDITIONS[r.ed].name + ' !';
    if (r.rite === 'savant') return d.name + ' : ' + plural(r.count, 'Grimoire') + ' créé' + (r.count > 1 ? 's' : '') + '.';
    if (r.rite === 'juge') return L.HAND_BY_ID[r.hand].name + ' passe au niveau ' + r.level + ' !';
    if (r.rite === 'abime') return d.name + ' : ' + plural(r.destroyed.length, 'carte') + ' détruite' + (r.destroyed.length > 1 ? 's' : '') + '.';
    return d.name + ' accompli.';
  }

  /* ================= Modales ================= */
  function openModal(html, binder, cls) {
    $('modalBox').innerHTML = html;
    $('modalBox').className = 'modal-box deco' + (cls ? ' ' + cls : '');
    $('modal').classList.remove('hidden');
    hideTip();
    if (binder) binder($('modalBox'));
  }
  function closeModal() { $('modal').classList.add('hidden'); $('modalBox').innerHTML = ''; }
  function closeBtn(label) { return '<div class="modal-close"><button class="btn" data-close type="button">' + (label || 'Fermer') + '</button></div>'; }
  function tabsHTML(tabs, cur) { return '<div class="tabs small">' + tabs.map(function (t) { return '<button type="button" data-mtab="' + t[0] + '"' + (t[0] === cur ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>'; }

  function openPending() {
    var p = run.pending; if (!p) return;
    if (p.kind === 'pack') return openPack();
    var name, desc, n = p.kind === 'rite' ? p.n : 1;
    if (p.kind === 'seal') { name = L.SEALS[p.seal].name; desc = L.SEALS[p.seal].desc; }
    else if (p.kind === 'stamp') { name = L.STAMPS[p.stamp].name; desc = L.STAMPS[p.stamp].desc; }
    else if (p.kind === 'rite') { name = L.RITES[p.rite].name; desc = L.RITES[p.rite].desc; }
    else { name = L.TOOLS[p.tool].name; desc = L.TOOLS[p.tool].desc; }
    var cancelLabel = p.kind === 'rite' && p.from === 'pack' ? 'Renoncer' : p.kind === 'rite' && p.from === 'cons' ? 'Annuler (rite conservé)' : 'Annuler (remboursé)';
    var picked = [];
    openModal('<h2>' + esc(name) + '</h2><p class="sub">' + esc(desc) + '<br>' + (n > 1 ? 'Choisissez jusqu’à ' + n + ' cartes :' : 'Choisissez une carte :') + '</p><div class="picker" id="pickerCards"></div>' +
      '<div class="modal-close">' + (n > 1 ? '<button class="btn gold" data-apply type="button" disabled>Appliquer</button>' : '') + '<button class="btn" data-cancel type="button">' + cancelLabel + '</button></div>', function (box) {
      var pc = box.querySelector('#pickerCards'), ab = box.querySelector('[data-apply]');
      var apply = function (ids) {
        var res = L.applyPending(run, n > 1 ? ids : ids[0]);
        if (!res.ok) { toast(res.msg); Snd.error(); return; }
        Snd.buy();
        if (p.kind === 'rite') toast(riteMsg(res));
        else toast(p.kind === 'seal' ? L.cardName(res.card) + ' reçoit le ' + name.toLowerCase() + '.' : p.kind === 'stamp' ? L.cardName(res.card) + ' reçoit le ' + name.toLowerCase() + '.' : p.tool === 'gomme' ? L.cardName(res.card) + ' a été retirée.' : L.cardName(res.card) + ' a été copiée.');
        closeModal(); commit();
      };
      p.choices.forEach(function (id) {
        var c = L.getCard(run, id); if (!c) return;
        var el = cardEl(c);
        el.addEventListener('click', function () {
          if (n === 1) { apply([id]); return; }
          var i = picked.indexOf(id);
          if (i >= 0) picked.splice(i, 1); else if (picked.length < n) picked.push(id); else { Snd.error(); return; }
          el.classList.toggle('sel', picked.indexOf(id) >= 0); Snd.select(i < 0);
          ab.disabled = !picked.length; ab.textContent = 'Appliquer (' + picked.length + '/' + n + ')';
        });
        el.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
        pc.appendChild(el);
      });
      if (ab) ab.addEventListener('click', function () { apply(picked); });
      box.querySelector('[data-cancel]').addEventListener('click', function () { L.cancelPending(run); closeModal(); commit(); });
    });
  }
  function openPack() {
    var p = run.pending, pk = L.PACKS[p.pack];
    var h = '<h2>' + esc((p.size === 'g' ? 'Grande ' : '') + pk.name.toLowerCase()) + '</h2><p class="sub">Choisissez un seul élément — les autres disparaissent.</p><div class="pack-opts">';
    p.options.forEach(function (o, i) {
      var info, art;
      if (o.kind === 'card') { info = { name: L.cardName(o.card), desc: '' }; art = '<div class="pc-card" data-card="' + i + '"></div>'; }
      else {
        info = o.kind === 'charm' ? L.offerInfo({ kind: 'charm', id: o.id, ed: o.ed }) : L.offerInfo(o);
        art = '<div class="oi' + (o.ed ? ' ed-' + o.ed : '') + '"><span>' + info.icon + '</span>' + (o.ed ? '<i class="shine"></i>' : '') + '</div>';
      }
      var extra = '';
      if (o.kind === 'card') {
        var cc = o.card;
        if (cc.enh) extra += '<div class="od">' + L.SEALS[cc.enh].icon + ' ' + esc(L.SEALS[cc.enh].short) + '</div>';
        if (cc.ed) extra += '<div class="od">' + L.EDITIONS[cc.ed].icon + ' ' + esc(L.EDITIONS[cc.ed].name) + '</div>';
        if (cc.st) extra += '<div class="od">' + L.STAMPS[cc.st].icon + ' ' + esc(L.STAMPS[cc.st].name) + '</div>';
      }
      h += '<div class="offer k-' + o.kind + (info.rar ? ' r-' + info.rar : '') + '" style="animation-delay:' + (i * 0.08) + 's">' + art + '<div class="on">' + esc(info.name) + '</div>' +
        (info.rar ? '<div class="orar">' + L.RARITY[info.rar].name + '</div>' : '') + edBadge(o.ed) + (info.desc ? '<div class="od">' + esc(info.desc) + '</div>' : '') + extra +
        '<button class="btn gold" data-pick="' + i + '" type="button">Prendre</button></div>';
    });
    h += '</div><div class="modal-close"><button class="btn" data-skip type="button">Passer</button></div>';
    openModal(h, function (box) {
      box.querySelectorAll('[data-card]').forEach(function (slot) { slot.appendChild(cardEl(Object.assign({ id: -1 }, p.options[+slot.dataset.card].card))); });
      box.querySelectorAll('[data-pick]').forEach(function (b) {
        b.addEventListener('click', function () {
          var o = p.options[+b.dataset.pick];
          var res = L.choosePack(run, +b.dataset.pick);
          if (!res.ok) { toast(res.msg); Snd.error(); return; }
          if (o.kind === 'grimoire') { Snd.level(); toast(L.HAND_BY_ID[o.hand].name + ' passe au niveau ' + res.level + ' !'); }
          else if (o.kind === 'rite' && res.rite) { Snd.level(); toast(riteMsg(res.rite)); }
          else Snd.buy();
          closeModal(); commit();
          if (o.kind === 'charm') { var el = document.querySelector('.charm[data-idx="' + (run.charms.length - 1) + '"]'); retrig(el, 'pulse'); FX.burstEl(el, { n: 18 }); }
        });
      });
      box.querySelector('[data-skip]').addEventListener('click', function () { L.skipPack(run); closeModal(); commit(); });
    }, 'wide');
  }

  function openSettings() {
    var s = meta.settings;
    var spd = ['Normale', 'Rapide', 'Éclair'][(s.speed || 1) - 1];
    var row = function (label, key, on, txt) { return '<div class="setting"><span>' + label + '</span><button class="toggle' + (on ? ' on' : '') + '" data-set="' + key + '" type="button">' + txt + '</button></div>'; };
    openModal('<h2>Réglages</h2>' +
      row('Sons', 'sound', s.sound, s.sound ? 'Activés' : 'Coupés') +
      row('Musique d’ambiance', 'music', s.music, s.music ? 'Activée' : 'Coupée') +
      row('Vitesse des animations', 'speed', (s.speed || 1) > 1, spd) +
      row('Animations réduites', 'reduce', s.reduce, s.reduce ? 'Oui' : 'Non') +
      row('Enseignes 4 couleurs', 'fourColor', s.fourColor, s.fourColor ? 'Oui' : 'Non') +
      '<div class="setting"><span>Effacer toute la progression</span><button class="btn red" data-reset type="button">Effacer</button></div>' +
      closeBtn(), function (box) {
      box.querySelectorAll('[data-set]').forEach(function (b) {
        b.addEventListener('click', function () {
          var k = b.dataset.set;
          if (k === 'speed') { s.speed = (s.speed || 1) % 3 + 1; s.fast = s.speed > 1; }
          else s[k] = !s[k];
          saveMeta(); applyBodyClasses();
          if (k === 'music') Snd.music(s.music);
          if (k === 'fourColor') { FACE_CACHE = {}; if (run) renderAll(); var tc = $('titleCards'); tc.innerHTML = ''; renderTitle(); }
          Snd.click(); openSettings();
        });
      });
      box.querySelector('[data-reset]').addEventListener('click', function () {
        openModal('<h2>Tout effacer ?</h2><p class="sub">Records, trophées, collection et partie en cours seront perdus.</p><div class="menu"><button class="btn red" data-yes type="button">Oui, tout effacer</button><button class="btn" data-close type="button">Annuler</button></div>', function (b2) {
          b2.querySelector('[data-yes]').addEventListener('click', function () {
            var keep = meta.settings;
            meta = L.defaultMeta(); meta.settings = keep; saveMeta(); clearRun(); run = null; ended = false;
            closeModal(); goTitle(); toast('Progression effacée.');
          });
        });
      });
    });
  }

  function openCollection(tab) {
    tab = tab || 'charms';
    var h = '<h2>Collection</h2>' + tabsHTML([['charms', 'Charmes'], ['decks', 'Paquets'], ['boss', 'Boss'], ['privs', 'Privilèges'], ['items', 'Objets']], tab);
    if (tab === 'charms') {
      var known = 0;
      var groups = { commun: [], rare: [], epique: [], legendaire: [] };
      L.CHARMS.forEach(function (d) {
        var unl = L.isUnlocked(d, meta), disc = !!meta.discovered[d.id];
        if (disc) known++;
        var cell;
        if (!unl && !disc) cell = '<div class="coll locked"><div class="ci">🔒</div><div><div class="cn">Verrouillé</div><div class="cd">' + esc(L.unlockText(d)) + '</div></div></div>';
        else if (!disc) cell = '<div class="coll unknown r-' + d.rar + '"><div class="ci">❔</div><div><div class="cn">???</div><div class="cd">Pas encore croisé.</div></div></div>';
        else cell = '<div class="coll r-' + d.rar + '"><div class="ci">' + d.icon + '</div><div><div class="cn">' + esc(d.name) + '</div><div class="cd">' + esc(L.charmDesc(d, null, null)) + '</div></div></div>';
        groups[d.rar].push(cell);
      });
      h += '<p class="sub">Charmes découverts : ' + known + ' / ' + L.CHARMS.length + '</p>';
      Object.keys(groups).forEach(function (r) { h += '<div class="shop-section r-' + r + '">' + L.RARITY[r].name + 's (' + groups[r].length + ')</div><div class="coll-grid">' + groups[r].join('') + '</div>'; });
    } else if (tab === 'decks') {
      h += '<div class="coll-grid">' + L.DECKS.map(function (d) {
        var unl = L.isUnlocked(d, meta), w = meta.deckWins[d.id];
        return '<div class="coll deckc' + (unl ? '' : ' locked') + '"><div class="ci deckmini" style="--dc:' + d.color + '">' + (unl ? d.icon : '🔒') + '</div><div><div class="cn">' + esc(d.name) + '</div><div class="cd">' + esc(unl ? d.desc : L.unlockText(d)) + '</div>' +
          (w ? '<div class="medal" style="--mc:' + L.ENJEUX[w - 1].color + '">Gagné · ' + esc(L.ENJEUX[w - 1].name) + '</div>' : '') + '</div></div>';
      }).join('') + '</div>';
    } else if (tab === 'boss') {
      h += '<div class="shop-section">Boss</div><div class="coll-grid">' + L.BOSSES.filter(function (b) { return !b.final; }).map(function (b) {
        return '<div class="coll"><div class="ci">' + b.icon + '</div><div><div class="cn">' + esc(b.name) + '</div><div class="cd">' + esc(b.desc) + (b.min > 1 ? ' (dès le palier ' + b.min + ')' : '') + '</div></div></div>';
      }).join('') + '</div><div class="shop-section">Grands Maîtres (palier 8, 16…)</div><div class="coll-grid">' + L.BOSSES.filter(function (b) { return b.final; }).map(function (b) {
        return '<div class="coll final"><div class="ci">' + b.icon + '</div><div><div class="cn">' + esc(b.name) + '</div><div class="cd">' + esc(b.desc) + '</div></div></div>';
      }).join('') + '</div>';
    } else if (tab === 'privs') {
      h += '<p class="sub">Un privilège est proposé à chaque palier, en boutique. Ses effets durent toute la partie.</p><div class="coll-grid">' + L.PRIVS.map(function (p) {
        return '<div class="coll priv"><div class="ci">' + p.icon + '</div><div><div class="cn">' + esc(p.name) + '</div><div class="cd">' + esc(p.desc) + (p.req ? ' <i>(après « ' + esc(L.PRIV_BY_ID[p.req].name) + ' »)</i>' : '') + '</div></div></div>';
      }).join('') + '</div>';
    } else {
      var cell = function (icon, name, desc, cls) { return '<div class="coll ' + (cls || '') + '"><div class="ci">' + icon + '</div><div><div class="cn">' + esc(name) + '</div><div class="cd">' + esc(desc) + '</div></div></div>'; };
      h += '<div class="shop-section">Rites</div><div class="coll-grid">' + Object.keys(L.RITES).map(function (k) { var r = L.RITES[k]; return cell(r.icon, r.name, r.desc, 'rite'); }).join('') + '</div>';
      h += '<div class="shop-section">Sceaux</div><div class="coll-grid">' + Object.keys(L.SEALS).map(function (k) { var r = L.SEALS[k]; return cell(r.icon, r.name, r.desc); }).join('') + '</div>';
      h += '<div class="shop-section">Cachets</div><div class="coll-grid">' + Object.keys(L.STAMPS).map(function (k) { var r = L.STAMPS[k]; return cell(r.icon, r.name, r.desc); }).join('') + '</div>';
      h += '<div class="shop-section">Éditions</div><div class="coll-grid">' + Object.keys(L.EDITIONS).map(function (k) { var r = L.EDITIONS[k]; return cell(r.icon, r.name, r.desc + (r.charmOnly ? ' (charmes uniquement)' : '')); }).join('') + '</div>';
      h += '<div class="shop-section">Pochettes & faveurs</div><div class="coll-grid">' + Object.keys(L.PACKS).map(function (k) { var r = L.PACKS[k]; return cell(r.icon, r.name, r.desc.replace('{n}', '3 (ou 5)')); }).join('') +
        L.FAVORS.map(function (f) { return cell(f.icon, 'Faveur : ' + f.name, f.desc); }).join('') + '</div>';
    }
    openModal(h + closeBtn(), function (box) {
      box.querySelectorAll('[data-mtab]').forEach(function (b) { b.addEventListener('click', function () { Snd.click(); openCollection(b.dataset.mtab); }); });
    }, 'wide');
  }

  function openTrophies() {
    var n = Object.keys(meta.trophies).length;
    var h = '<h2>Trophées</h2><p class="sub">' + n + ' / ' + L.TROPHIES.length + ' obtenus</p><div class="bar big"><div class="bar-fill" style="width:' + (n / L.TROPHIES.length * 100) + '%"></div></div><div class="troph-grid">';
    L.TROPHIES.forEach(function (t) {
      var got = !!meta.trophies[t.id];
      h += '<div class="troph' + (got ? ' got' : '') + '"><div class="ti">' + (got ? t.icon : '🔒') + '</div><div><b>' + esc(t.name) + '</b><span>' + esc(t.desc) + '</span></div></div>';
    });
    openModal(h + '</div>' + closeBtn(), null, 'wide');
  }

  function modeLabel(e) {
    if (e.ch && L.CHALLENGE_BY_ID[e.ch]) return 'Défi : ' + L.CHALLENGE_BY_ID[e.ch].name;
    var d = L.DECK_BY_ID[e.deck] ? L.DECK_BY_ID[e.deck].name : e.deck;
    return d + ' · E' + e.enjeu + (e.mode === 'daily' ? ' · du jour' : e.mode === 'seed' ? ' · graine' : '');
  }
  function openRecords(tab) {
    tab = tab || 'board';
    var h = '<h2>Salon des records</h2>' + tabsHTML([['board', 'Classement'], ['hist', 'Historique'], ['stats', 'Statistiques']], tab);
    if (tab === 'board') {
      if (!meta.board.length) h += '<p class="sub">Aucune partie terminée pour l’instant.</p>';
      else h += '<table class="levels board"><tr><th>#</th><th>Palier</th><th>Partie</th><th>Meilleure main</th></tr>' + meta.board.map(function (e, i) {
        return '<tr class="' + (i < 3 ? 'top' + (i + 1) : '') + '"><td>' + (['🥇', '🥈', '🥉'][i] || (i + 1)) + '</td><td><b>' + e.palier + '</b>' + (e.won ? ' 🏆' : '') + (e.endless ? ' ∞' : '') + '</td><td>' + esc(modeLabel(e)) + '<small>' + esc(e.date) + ' · ' + esc(e.seed) + '</small></td><td>' + fmtS(e.best) + '</td></tr>';
      }).join('') + '</table>';
    } else if (tab === 'hist') {
      if (!meta.history.length) h += '<p class="sub">Aucune partie terminée pour l’instant.</p>';
      else h += '<div class="hist">' + meta.history.map(function (e) {
        return '<div class="hrow' + (e.won ? ' won' : '') + '"><div class="hp">' + e.palier + '</div><div><b>' + esc(modeLabel(e)) + '</b><small>' + esc(e.date) + ' · ' + (e.won ? 'Victoire' : 'Défaite') + ' · meilleure main ' + fmtS(e.best) + (e.bestName ? ' (' + esc(e.bestName) + ')' : '') + ' · graine ' + esc(e.seed) + '</small></div></div>';
      }).join('') + '</div>';
    } else {
      h += '<div class="stats">' + stat('Parties', meta.runs) + stat('Victoires', meta.wins) + stat('Meilleur palier', meta.bestPalier || '–') +
        stat('Meilleure main', meta.bestHand ? fmt(meta.bestHand) : '–') + stat('Mains jouées', meta.handsPlayed) + stat('Écus gagnés', meta.ecus) +
        stat('Boss vaincus', meta.bosses) + stat('Tables gagnées', meta.rounds) + stat('Enjeu débloqué', meta.enjeuMax + ' / ' + L.ENJEUX.length) +
        stat('Défis réussis', Object.keys(meta.challenges).length + ' / ' + L.CHALLENGES.length) + '</div>';
      var max = 1; L.HANDS.forEach(function (x) { max = Math.max(max, meta.handCounts[x.id] || 0); });
      h += '<div class="shop-section">Mains jouées</div><div class="hbars">' + L.HANDS.map(function (x) {
        var v = meta.handCounts[x.id] || 0;
        if (x.secret && !v) return '';
        return '<div class="hb"><span>' + esc(x.name) + '</span><div class="hbt"><i style="width:' + (v / max * 100) + '%"></i></div><b>' + v + '</b></div>';
      }).join('') + '</div>';
    }
    openModal(h + closeBtn(), function (box) {
      box.querySelectorAll('[data-mtab]').forEach(function (b) { b.addEventListener('click', function () { Snd.click(); openRecords(b.dataset.mtab); }); });
    }, 'wide');
  }

  function openHands() {
    var rows = L.HANDS.slice().reverse().map(function (h) {
      var b = L.handBase(run, h.id);
      var hidden = h.secret && !run.handPlays[h.id] && run.levels[h.id] <= 1;
      return '<tr' + (hidden ? ' class="secret"' : '') + '><td>' + (hidden ? '??? <small>(main secrète)</small>' : esc(h.name)) + '</td><td>' + b.level + '</td><td class="c">' + b.chips + '</td><td class="m">' + b.mult + '</td><td>' + (run.handPlays[h.id] || 0) + '</td></tr>';
    }).join('');
    openModal('<h2>Niveaux des mains</h2><table class="levels"><tr><th>Main</th><th>Niv.</th><th>Jetons</th><th>Mult</th><th>Jouée</th></tr>' + rows + '</table>' + closeBtn());
  }

  function openDeck() {
    var inPile = {};
    if (run.phase === 'play') run.drawPile.forEach(function (id) { inPile[id] = 1; });
    var enh = run.deck.filter(function (c) { return c.enh || c.ed || c.st; }).length;
    var h = '<h2>Votre paquet</h2><p class="sub">' + run.deck.length + ' cartes · ' + enh + ' améliorée' + (enh > 1 ? 's' : '') + (run.phase === 'play' ? ' · ' + run.drawPile.length + ' encore dans la pioche (les autres sont grisées)' : '') + '</p><div class="deck-grid" id="deckGrid"></div>' + closeBtn();
    openModal(h, function (box) {
      var g = box.querySelector('#deckGrid');
      for (var s = 0; s < 4; s++) {
        var cards = run.deck.filter(function (c) { return c.s === s; }).sort(function (a, b) { return b.r - a.r; });
        var row = document.createElement('div'); row.className = 'deck-suit';
        row.innerHTML = '<div class="ds-h s' + s + '">' + L.SUITS[s] + FE + '<small>' + cards.length + '</small></div>';
        cards.forEach(function (c) {
          var el = cardEl(c, { mini: true });
          if (run.phase === 'play' && !inPile[c.id]) el.classList.add('used');
          el.addEventListener('click', function (e) { e.stopPropagation(); showTip(el, cardDescHTML(c)); });
          row.appendChild(el);
        });
        g.appendChild(row);
      }
    }, 'wide');
  }

  function openRunInfo() {
    var dk = L.DECK_BY_ID[run.deckId], en = L.ENJEUX[run.enjeu - 1];
    var h = '<h2>Infos de la partie</h2><div class="info-list">';
    if (run.challenge) { var cdef = L.CHALLENGE_BY_ID[run.challenge]; h += '<div class="il"><span>' + cdef.icon + '</span><div><b>Défi : ' + esc(cdef.name) + '</b><small>' + esc(cdef.desc) + '</small></div></div>'; }
    else {
      h += '<div class="il"><span class="deckmini" style="--dc:' + dk.color + '">' + dk.icon + '</span><div><b>' + esc(dk.name) + '</b><small>' + esc(dk.desc) + '</small></div></div>';
      h += '<div class="il"><span class="enj" style="--mc:' + en.color + '">' + run.enjeu + '</span><div><b>' + esc(en.name) + '</b><small>' + L.ENJEUX.slice(1, run.enjeu).map(function (e) { return esc(e.desc); }).join(' ') + (run.enjeu === 1 ? esc(en.desc) : '') + '</small></div></div>';
    }
    h += '<div class="il"><span>🌱</span><div><b>Graine ' + L.seedCode(run.seed) + '</b><small>' + (run.mode === 'daily' ? 'Défi du jour du ' + esc(run.daily) : 'Rejouez exactement la même donne en saisissant ce code.') + '</small></div></div>';
    h += '</div>';
    h += '<div class="shop-section">Privilèges (' + run.privs.length + ')</div>' + (run.privs.length ? '<div class="coll-grid">' + run.privs.map(function (id) { var p = L.PRIV_BY_ID[id]; return '<div class="coll priv"><div class="ci">' + p.icon + '</div><div><div class="cn">' + esc(p.name) + '</div><div class="cd">' + esc(p.desc) + '</div></div></div>'; }).join('') + '</div>' : '<p class="sub">Aucun pour l’instant.</p>');
    if (run.favors.length) h += '<div class="shop-section">Faveurs en attente</div><div class="coll-grid">' + run.favors.map(function (id) { var f = L.FAVOR_BY_ID[id]; return '<div class="coll"><div class="ci">' + f.icon + '</div><div><div class="cn">' + esc(f.name) + '</div><div class="cd">' + esc(f.desc) + '</div></div></div>'; }).join('') + '</div>';
    var bi = L.bossInfo(run);
    if (bi) h += '<div class="shop-section">Boss de ce palier</div><div class="boss-card' + (bi.final ? ' final' : '') + '"><div class="bi">' + bi.icon + '</div><div><div class="bn">' + esc(bi.name) + '</div><div class="bd">' + esc(bi.desc) + '</div></div></div>';
    openModal(h + closeBtn());
  }

  function openHowto() {
    openModal('<h2>Comment jouer</h2><div class="howto">' +
      '<p>Chaque <b>palier</b> compte trois tables : petite, grande, puis la <b>table du Boss</b> et sa règle piège. Atteignez le score demandé avant d’épuiser vos mains. Survivez à 8 paliers (le dernier est gardé par un <b>Grand Maître</b>) pour gagner.</p>' +
      '<p>Touchez jusqu’à 5 cartes puis <b>Jouez</b> une main de poker, ou <b>Défaussez</b>-les pour piocher. Glissez une carte de côté pour réordonner votre main ; un appui long affiche ses détails.</p>' +
      '<p>Score = (<b>Jetons</b> de la main + valeur des cartes qui comptent) × <b>Mult</b>. Les figures valent 10, l’As 11.</p>' +
      '<p>Entre les tables, la <b>boutique</b> vend des <b>Charmes</b> (effets permanents), des <b>Grimoires</b> (montent le niveau d’une main), des <b>Rites</b> (transforment vos cartes), des <b>Sceaux</b>, des <b>Cachets</b>, des <b>Pochettes</b> et un <b>Privilège</b> par palier. Chaque tranche de 5 écus rapporte 1 écu d’intérêt.</p>' +
      '<p>Vous pouvez <b>esquiver</b> une petite ou une grande table : pas de gains ni de boutique, mais une <b>faveur</b>.</p>' +
      '<p>Gagnez pour débloquer de nouveaux <b>paquets</b> et des <b>enjeux</b> plus corsés. Les <b>défis</b> et le <b>défi du jour</b> changent les règles.</p>' +
      '<p><b>Clavier</b> : 1-9 sélectionner, Entrée jouer, D défausser, R/E trier, Échap pause.</p></div>' + closeBtn('Compris !'));
  }

  function confirmBox(title, text, yesLabel, onYes) {
    openModal('<h2>' + esc(title) + '</h2><p class="sub">' + esc(text) + '</p><div class="menu"><button class="btn red" data-yes type="button">' + esc(yesLabel) + '</button><button class="btn" data-close type="button">Annuler</button></div>', function (b) {
      b.querySelector('[data-yes]').addEventListener('click', function () { closeModal(); onYes(); });
    });
  }

  /* ================= Défi du jour ================= */
  function openDaily() {
    var today = L.todayStr(), ds = L.dailySetup(today);
    var dk = L.DECK_BY_ID[ds.deck], en = L.ENJEUX[ds.enjeu - 1];
    var best = meta.daily.date === today ? meta.daily : null;
    openModal('<h2>Défi du jour</h2><p class="sub">' + today.split('-').reverse().join('/') + ' — la même donne pour tout le monde aujourd’hui.</p>' +
      '<div class="info-list"><div class="il"><span class="deckmini" style="--dc:' + dk.color + '">' + dk.icon + '</span><div><b>' + esc(dk.name) + '</b><small>' + esc(dk.desc) + '</small></div></div>' +
      '<div class="il"><span class="enj" style="--mc:' + en.color + '">' + ds.enjeu + '</span><div><b>' + esc(en.name) + '</b><small>' + L.ENJEUX.slice(1, ds.enjeu).map(function (e) { return esc(e.desc); }).join(' ') + (ds.enjeu === 1 ? esc(en.desc) : '') + '</small></div></div>' +
      '<div class="il"><span>🌱</span><div><b>Graine ' + L.seedCode(ds.seed) + '</b><small>' + (best && best.best ? 'Votre meilleur aujourd’hui : palier ' + best.best + ' (main de ' + fmt(best.score) + ')' : 'Pas encore tenté aujourd’hui.') + '</small></div></div></div>' +
      '<div class="menu"><button class="btn gold big" data-go type="button">Relever le défi</button><button class="btn" data-close type="button">Plus tard</button></div>', function (box) {
      box.querySelector('[data-go]').addEventListener('click', function () {
        var go = function () { startRun({ seed: ds.seed, deck: ds.deck, enjeu: ds.enjeu, mode: 'daily', daily: today }); };
        var saved = loadRun();
        if (saved) confirmBox('Nouvelle partie ?', 'La partie sauvegardée (palier ' + saved.palier + ') sera abandonnée.', 'Recommencer', function () { run = saved; ended = false; endRun(); go(); });
        else go();
      });
    });
  }

  /* ================= Préparation ================= */
  function openSetup() {
    var idx = 0;
    L.DECKS.forEach(function (d, i) { if (d.id === meta.lastDeck) idx = i; });
    setup.deck = idx;
    setup.enjeu = Math.min(meta.lastEnjeu || 1, meta.enjeuMax);
    setup.seed = '';
    renderSetup();
    showScreen('scr-setup');
  }
  function deckBox(d, unl) {
    return '<div class="deck-box' + (unl ? '' : ' locked') + '" style="--dc:' + d.color + '"><div class="db-inner"><span class="db-ic">' + (unl ? d.icon : '🔒') + '</span><span class="db-n">' + esc(d.name.replace('Paquet ', '')) + '</span></div></div>';
  }
  function renderSetup() {
    document.querySelectorAll('#setupTabs [data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === setup.tab); });
    var h = '';
    var startOk = true;
    if (setup.tab === 'free') {
      var d = L.DECKS[setup.deck], unl = L.isUnlocked(d, meta), w = meta.deckWins[d.id];
      startOk = unl;
      h += '<div class="shop-section">Paquet</div><div class="deck-car"><button class="icon-btn" data-dk="-1" type="button" aria-label="Paquet précédent">‹</button>' +
        '<div class="deck-stack">' + deckBox(L.DECKS[(setup.deck + L.DECKS.length - 1) % L.DECKS.length], L.isUnlocked(L.DECKS[(setup.deck + L.DECKS.length - 1) % L.DECKS.length], meta)).replace('deck-box', 'deck-box side l') +
        deckBox(d, unl) + deckBox(L.DECKS[(setup.deck + 1) % L.DECKS.length], L.isUnlocked(L.DECKS[(setup.deck + 1) % L.DECKS.length], meta)).replace('deck-box', 'deck-box side r') + '</div>' +
        '<button class="icon-btn" data-dk="1" type="button" aria-label="Paquet suivant">›</button></div>';
      h += '<div class="deck-desc"><b>' + esc(d.name) + '</b><span>' + esc(unl ? d.desc : 'Verrouillé — ' + L.unlockText(d)) + '</span>' +
        (w ? '<div class="medal" style="--mc:' + L.ENJEUX[w - 1].color + '">Gagné jusqu’à l’' + esc(L.ENJEUX[w - 1].name) + '</div>' : '') + '</div>';
      h += '<div class="dots">' + L.DECKS.map(function (x, i) { return '<i class="' + (i === setup.deck ? 'on' : '') + (L.isUnlocked(x, meta) ? '' : ' lk') + '"></i>'; }).join('') + '</div>';
      var en = L.ENJEUX[setup.enjeu - 1];
      h += '<div class="shop-section">Enjeu</div><div class="enjeu-row"><button class="icon-btn" data-en="-1" type="button" aria-label="Enjeu inférieur"' + (setup.enjeu <= 1 ? ' disabled' : '') + '>−</button>' +
        '<div class="enjeu-chip" style="--mc:' + en.color + '"><span class="enj">' + setup.enjeu + '</span><b>' + esc(en.name) + '</b></div>' +
        '<button class="icon-btn" data-en="1" type="button" aria-label="Enjeu supérieur"' + (setup.enjeu >= meta.enjeuMax ? ' disabled' : '') + '>+</button></div>';
      h += '<ul class="enjeu-list">' + L.ENJEUX.slice(0, setup.enjeu).map(function (e) { return '<li style="--mc:' + e.color + '">' + esc(e.desc) + '</li>'; }).join('') + '</ul>';
      if (meta.enjeuMax < L.ENJEUX.length) h += '<p class="hint">Gagnez une partie à l’enjeu ' + meta.enjeuMax + ' pour débloquer le suivant.</p>';
      h += '<div class="shop-section">Graine (facultatif)</div><div class="seed-row"><input id="seedIn" type="text" inputmode="text" autocomplete="off" spellcheck="false" maxlength="24" placeholder="ex. K7Q2-9XZ ou un mot" value="' + esc(setup.seed) + '"></div>';
    } else {
      var open = L.challengesUnlocked(meta);
      if (!open) h += '<p class="hint big">Atteignez le palier 3 pour débloquer les défis.</p>';
      h += '<div class="chal-list">' + L.CHALLENGES.map(function (c) {
        var done = !!meta.challenges[c.id];
        return '<button type="button" class="chal' + (setup.chal === c.id ? ' on' : '') + (done ? ' done' : '') + '" data-ch="' + c.id + '"' + (open ? '' : ' disabled') + '><span class="ci">' + c.icon + '</span><span class="ct"><b>' + esc(c.name) + (done ? ' ✓' : '') + '</b><small>' + esc(c.desc) + '</small></span></button>';
      }).join('') + '</div>';
      startOk = open && !!setup.chal;
    }
    $('setupBody').innerHTML = h;
    $('btnStart').disabled = !startOk;
    var si = $('seedIn'); if (si) si.addEventListener('input', function () { setup.seed = si.value; });
  }
  function onSetupClick(e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.dk) { setup.deck = (setup.deck + (+b.dataset.dk) + L.DECKS.length) % L.DECKS.length; Snd.deal(); renderSetup(); }
    else if (b.dataset.en) { setup.enjeu = Math.max(1, Math.min(meta.enjeuMax, setup.enjeu + (+b.dataset.en))); Snd.click(); renderSetup(); }
    else if (b.dataset.ch) { setup.chal = b.dataset.ch; Snd.click(); renderSetup(); }
  }
  var swipeX = null;
  function onSetupStart() {
    var opts;
    if (setup.tab === 'free') {
      var d = L.DECKS[setup.deck];
      if (!L.isUnlocked(d, meta)) return;
      var seed = L.parseSeed(setup.seed);
      opts = { deck: d.id, enjeu: setup.enjeu, mode: seed != null ? 'seed' : 'normal' };
      if (seed != null) opts.seed = seed;
      meta.lastDeck = d.id; meta.lastEnjeu = setup.enjeu; saveMeta();
    } else {
      if (!setup.chal) return;
      opts = { challenge: setup.chal };
    }
    var saved = loadRun();
    if (saved) confirmBox('Nouvelle partie ?', 'La partie sauvegardée (palier ' + saved.palier + ') sera abandonnée.', 'Recommencer', function () { run = saved; ended = false; endRun(); startRun(opts); });
    else startRun(opts);
  }

  /* ================= Pause ================= */
  function openPause() { if (!run || ended) return; hideTip(); $('pauseModal').classList.remove('hidden'); }
  function closePause() { $('pauseModal').classList.add('hidden'); }
  function onPauseClick(e) {
    var b = e.target.closest('[data-act]');
    if (!b) { if (e.target === $('pauseModal')) closePause(); return; }
    var a = b.dataset.act;
    if (a === 'resume') closePause();
    else if (a === 'hands') { closePause(); openHands(); }
    else if (a === 'deck') { closePause(); openDeck(); }
    else if (a === 'info') { closePause(); openRunInfo(); }
    else if (a === 'settings') { closePause(); openSettings(); }
    else if (a === 'menu') { closePause(); saveRun(); goTitle(); }
    else if (a === 'abandon') {
      closePause();
      confirmBox('Abandonner ?', 'La partie en cours sera perdue (vos records sont conservés).', 'Abandonner', function () { endRun(); goTitle(); });
    }
  }

  /* ================= Navigation ================= */
  function goTitle() {
    closeModal(); closePause();
    if (ended) { run = null; ended = false; }
    renderTitle();
    showScreen('scr-title');
    hubProgress();
  }
  function startRun(opts) {
    closeModal();
    if (run && !ended) endRun();
    opts = opts || {};
    lastOpts = opts.mode === 'daily' ? opts : { deck: opts.deck, enjeu: opts.enjeu, challenge: opts.challenge };
    run = L.newRun(opts.seed == null ? null : opts.seed, meta, opts);
    ended = false; selected = []; renderedHand = {}; runTrophies = []; startBest = meta.bestPalier;
    showScreen('scr-game');
    saveRun(); renderAll(); hubProgress();
    Snd.shuffle();
  }
  function onNewClick() { setup.tab = setup.tab || 'free'; openSetup(); }
  function onContinue() {
    var saved = loadRun();
    if (!saved) { renderTitle(); return; }
    run = saved; ended = false; selected = []; renderedHand = {}; runTrophies = []; startBest = meta.bestPalier;
    lastOpts = { deck: run.deckId, enjeu: run.enjeu, challenge: run.challenge };
    showScreen('scr-game');
    renderAll(); hubProgress();
  }

  /* ================= Clavier ================= */
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && e.target.tagName === 'INPUT') return;
    var gameOn = $('scr-game').classList.contains('active');
    if (e.key === 'Escape') {
      if (!$('modal').classList.contains('hidden')) { if (!run || !run.pending || ended) closeModal(); return; }
      if (!$('pauseModal').classList.contains('hidden')) { closePause(); return; }
      if ($('scr-setup').classList.contains('active')) { goTitle(); return; }
      if (gameOn) openPause();
      return;
    }
    if (!gameOn || !run || !$('modal').classList.contains('hidden') || !$('pauseModal').classList.contains('hidden')) return;
    if (run.phase === 'play') {
      if (/^[1-9]$/.test(e.key)) { var id = run.hand[+e.key - 1]; if (id != null) toggleSelect(id); e.preventDefault(); }
      else if (e.key === 'Enter') { doPlay(); e.preventDefault(); }
      else if (e.key === 'd' || e.key === 'D' || e.key === 'Delete' || e.key === 'Backspace') { doDiscard(); e.preventDefault(); }
      else if (e.key === 'r' || e.key === 'R') doSort('rank');
      else if (e.key === 'e' || e.key === 'E') doSort('suit');
    } else if (e.key === 'Enter') {
      var pb = document.querySelector('#panel [data-primary]');
      if (pb && !pb.disabled) { pb.click(); e.preventDefault(); }
    }
  }

  /* ================= Initialisation ================= */
  function init() {
    if (!L) { document.body.innerHTML = '<p style="padding:20px">Erreur de chargement du jeu.</p>'; return; }
    meta = loadMeta();
    applyBodyClasses();
    FX.init();
    $('btnContinue').addEventListener('click', onContinue);
    $('btnNew').addEventListener('click', onNewClick);
    $('btnDaily').addEventListener('click', openDaily);
    $('btnCollection').addEventListener('click', function () { openCollection(); });
    $('btnTrophies').addEventListener('click', openTrophies);
    $('btnRecords').addEventListener('click', function () { openRecords(); });
    $('btnSettings').addEventListener('click', openSettings);
    $('btnHowto').addEventListener('click', openHowto);
    $('btnPause').addEventListener('click', openPause);
    $('btnPlay').addEventListener('click', doPlay);
    $('btnDiscard').addEventListener('click', doDiscard);
    $('deckPill').addEventListener('click', function () { if (run && !busy) openDeck(); });
    $('sortRank').addEventListener('click', function () { doSort('rank'); });
    $('sortSuit').addEventListener('click', function () { doSort('suit'); });
    $('panel').addEventListener('click', onPanelClick);
    $('pauseModal').addEventListener('click', onPauseClick);
    $('setupBack').addEventListener('click', goTitle);
    $('setupBody').addEventListener('click', onSetupClick);
    $('setupBody').addEventListener('pointerdown', function (e) { if (e.target.closest('.deck-car')) swipeX = e.clientX; });
    $('setupBody').addEventListener('pointerup', function (e) {
      if (swipeX == null) return;
      var dx = e.clientX - swipeX; swipeX = null;
      if (Math.abs(dx) > 40 && setup.tab === 'free') { setup.deck = (setup.deck + (dx < 0 ? 1 : -1) + L.DECKS.length) % L.DECKS.length; Snd.deal(); renderSetup(); }
    });
    $('setupTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; setup.tab = b.dataset.tab; Snd.click(); renderSetup(); });
    $('btnStart').addEventListener('click', onSetupStart);
    $('modal').addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { closeModal(); return; }
      if (e.target === $('modal') && !(run && run.pending && !ended)) closeModal();
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('#tip') && !e.target.closest('.charm') && !e.target.closest('.cons') && !e.target.closest('.deck-suit .card')) hideTip(); });
    document.addEventListener('keydown', onKey);
    document.addEventListener('contextmenu', function (e) { if (e.target.closest('.card, .charm, .cons')) e.preventDefault(); });
    document.addEventListener('pointerdown', function () { Snd.ensure(); if (meta.settings.music) Snd.music(true); }, { once: true });
    window.addEventListener('resize', function () { hideTip(); if (run && run.phase === 'play' && !busy) layoutHand(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && run && !ended) saveRun();
      if (Snd.ctx && meta.settings.music) Snd.music(!document.hidden);
    });
    renderTitle();
    hubProgress();
    if (!meta.runs && !loadRun()) setTimeout(openHowto, 400);
  }
  // Accès de débogage (console) : window.__carre.run
  window.__carre = {
    get run() { return run; }, get meta() { return meta; },
    save: function () { saveRun(); renderAll(); },
    start: function (o) { startRun(o || {}); }, setup: openSetup, collection: openCollection, records: openRecords, trophies: openTrophies, daily: openDaily
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
