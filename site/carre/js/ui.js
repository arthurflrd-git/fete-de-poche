/* Carré Magique — interface (DOM, animations, sons, sauvegarde). */
(function () {
  'use strict';
  var L = window.CarreLogic;
  var SAVE_KEY = 'carre.save.v1', META_KEY = 'carre.meta.v1';
  var $ = function (id) { return document.getElementById(id); };

  var run = null, meta = null, selected = [], busy = false, renderedHand = {}, ended = false;

  /* ================= Stockage ================= */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage plein ou interdit */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* rien */ } }
  function loadMeta() {
    var m = null;
    try { m = JSON.parse(lsGet(META_KEY) || 'null'); } catch (e) { m = null; }
    return L.normalizeMeta(m);
  }
  function saveMeta() { lsSet(META_KEY, JSON.stringify(meta)); }
  function loadRun() { var s = lsGet(SAVE_KEY); return s ? L.deserialize(s) : null; }
  function saveRun() {
    if (!run || ended) return;
    lsSet(SAVE_KEY, L.serialize(run));
    var rec = L.syncMeta(meta, run);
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
    ctx: null,
    ensure: function () {
      if (!meta || !meta.settings.sound) return null;
      try {
        if (!this.ctx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; this.ctx = new AC(); }
        if (this.ctx.state === 'suspended') this.ctx.resume();
      } catch (e) { return null; }
      return this.ctx;
    },
    tone: function (f, dur, type, vol, delay, f2) {
      var c = this.ensure(); if (!c) return;
      var t = c.currentTime + (delay || 0);
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise: function (dur, vol) {
      var c = this.ensure(); if (!c) return;
      var len = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 1800;
      s.buffer = b; g.gain.value = vol || 0.08;
      s.connect(f); f.connect(g); g.connect(c.destination); s.start();
    },
    click: function () { this.tone(900, 0.05, 'triangle', 0.06); },
    deal: function () { this.noise(0.08, 0.06); },
    chip: function (i) { this.tone(440 * Math.pow(1.06, Math.min(i, 24)), 0.09, 'triangle', 0.09); },
    mult: function (i) { this.tone(220 * Math.pow(1.06, Math.min(i, 24)), 0.12, 'square', 0.05); },
    xmult: function () { this.tone(330, 0.18, 'sawtooth', 0.05); this.tone(495, 0.18, 'sawtooth', 0.04, 0.04); this.tone(660, 0.22, 'square', 0.04, 0.08); },
    coin: function () { this.tone(1320, 0.07, 'square', 0.05); this.tone(1760, 0.12, 'square', 0.05, 0.06); },
    total: function () { this.tone(523, 0.12, 'triangle', 0.1); this.tone(784, 0.25, 'triangle', 0.1, 0.08); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { Snd.tone(f, 0.22, 'triangle', 0.1, i * 0.09); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { Snd.tone(f, 0.3, 'sawtooth', 0.05, i * 0.16); }); },
    buy: function () { this.tone(660, 0.08, 'triangle', 0.08); this.tone(990, 0.14, 'triangle', 0.08, 0.07); },
    error: function () { this.tone(160, 0.18, 'square', 0.05); },
    level: function () { [440, 554, 659, 880].forEach(function (f, i) { Snd.tone(f, 0.16, 'sine', 0.09, i * 0.06); }); }
  };

  /* ================= Utilitaires ================= */
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function D(ms) { return meta && meta.settings.fast ? Math.round(ms * 0.45) : ms; }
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
  function fmtM(n) { var r = Math.round(n * 100) / 100; return (r % 1 === 0 ? String(r) : r.toFixed(2).replace(/0$/, '')).replace('.', ','); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var toastT = 0;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === id); });
    hideTip();
  }
  function shake(big) {
    var g = $('scr-game');
    g.classList.remove('shake', 'shake-big'); void g.offsetWidth;
    g.classList.add(big ? 'shake-big' : 'shake');
    if (big && navigator.vibrate) { try { navigator.vibrate(40); } catch (e) { /* rien */ } }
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
      var t0 = performance.now();
      (function step(t) {
        var k = Math.min(1, (t - t0) / ms);
        var e = 1 - Math.pow(1 - k, 3);
        el.textContent = fmtS(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(step); else res();
      })(t0);
    });
  }

  /* ================= Cartes ================= */
  var FACE = { 11: 'V', 12: 'D', 13: 'R' };
  function cardEl(c, opts) {
    opts = opts || {};
    var d = document.createElement('div');
    d.dataset.id = c.id;
    if (opts.hidden) {
      d.className = 'card back';
      d.innerHTML = '<div class="mono">◆</div>';
      return d;
    }
    var red = c.s === 1 || c.s === 2;
    d.className = 'card' + (red ? ' red' : '') + (c.enh ? ' e-' + c.enh : '');
    var suit = L.SUITS[c.s], rk = L.RANK_LABEL[c.r];
    var html = '';
    if (c.enh === 'pierre') {
      html = '<div class="stone">Pierre</div><div class="tag">+50</div>';
    } else {
      html = '<div class="idx tl"><b>' + rk + '</b><i>' + suit + '</i></div><div class="idx br"><b>' + rk + '</b><i>' + suit + '</i></div>';
      if (FACE[c.r]) html += '<div class="face"><b>' + FACE[c.r] + '</b><i>' + suit + '</i></div>';
      else html += '<div class="pip' + (c.r === 14 ? ' ace' : '') + '">' + suit + '</div>';
      var tags = { or: 'Or', verre: '×2', bonus: '+30', mult: '+4 M', acier: '×1,5', chance: '☘' };
      if (c.enh && tags[c.enh]) html += '<div class="tag">' + tags[c.enh] + '</div>';
    }
    d.innerHTML = html;
    d.title = L.cardName(c) + (c.enh && L.SEALS[c.enh] ? ' — ' + L.SEALS[c.enh].desc : '');
    if (opts.debuff) d.classList.add('debuff');
    return d;
  }

  /* ================= Rendu ================= */
  function renderTitle() {
    var saved = loadRun();
    $('btnContinue').classList.toggle('hidden', !saved);
    var t = [];
    if (meta.bestPalier > 0) t.push('Record : palier ' + meta.bestPalier);
    if (meta.wins) t.push(meta.wins + ' victoire' + (meta.wins > 1 ? 's' : ''));
    if (meta.bestHand) t.push('meilleure main ' + fmt(meta.bestHand));
    $('titleRecord').textContent = t.join(' · ');
    var tc = $('titleCards');
    if (!tc.childElementCount) {
      var cards = [L.makeCard(0, 14), L.makeCard(1, 14), L.makeCard(2, 14, 'or'), L.makeCard(3, 14)];
      cards.forEach(function (c, i) {
        var el = cardEl(c);
        var a = (i - 1.5) * 12;
        el.style.transform = 'translateX(' + ((i - 1.5) * 46) + '%) rotate(' + a + 'deg) translateY(' + Math.abs(i - 1.5) * 6 + 'px)';
        el.style.animationDelay = (i * 0.3) + 's';
        tc.appendChild(el);
      });
    }
  }

  function renderHUD() {
    var bi = run.round === 2 ? L.bossInfo(run) : null;
    $('hudTable').innerHTML = '<div class="pal">Palier ' + run.palier + (run.endless ? ' ∞' : '') + '</div>' +
      '<div class="tbl' + (bi ? ' boss' : '') + '">' + esc(L.TABLE_NAMES[run.round]) + (bi ? ' · ' + esc(bi.name) : '') + '</div>';
    $('scoreVal').textContent = fmtS(run.score);
    $('targetVal').textContent = fmtS(run.target);
    var pct = Math.min(100, run.target ? run.score / run.target * 100 : 0);
    $('scoreBar').style.width = pct + '%';
    $('scoreBar').classList.toggle('full', pct >= 100);
    $('moneyVal').textContent = run.money;
    $('handsVal').textContent = run.phase === 'play' ? run.handsLeft : '–';
    $('discardsVal').textContent = run.phase === 'play' ? run.discardsLeft : '–';
    $('deckVal').textContent = run.phase === 'play' ? run.drawPile.length + '/' + run.deck.length : run.deck.length;
  }

  function charmBadge(def, ch) {
    if (def.v0 === undefined) return '';
    if (def.desc.indexOf('×{v}') >= 0) return '×' + fmtM(ch.v);
    return '+' + fmtM(ch.v);
  }
  function renderCharms() {
    var row = $('charmRow'); row.innerHTML = '';
    for (var i = 0; i < L.MAX_CHARMS; i++) {
      var ch = run.charms[i];
      if (!ch) { var s = document.createElement('div'); s.className = 'slot'; row.appendChild(s); continue; }
      var def = L.CHARM_BY_ID[ch.id];
      var el = document.createElement('div');
      el.className = 'charm r-' + def.rar;
      el.dataset.idx = i;
      el.innerHTML = '<span class="ic">' + def.icon + '</span>' + (charmBadge(def, ch) ? '<span class="val">' + charmBadge(def, ch) + '</span>' : '');
      el.addEventListener('click', onCharmClick);
      row.appendChild(el);
    }
    var cr = $('consRow'); cr.innerHTML = '';
    for (var j = 0; j < L.MAX_CONS; j++) {
      var c = run.consumables[j];
      var ce = document.createElement('div');
      if (!c) { ce.className = 'cons empty'; cr.appendChild(ce); continue; }
      ce.className = 'cons'; ce.dataset.idx = j;
      ce.innerHTML = '<span class="ic">📖</span>';
      ce.title = 'Grimoire : ' + L.HAND_BY_ID[c.hand].name;
      ce.addEventListener('click', onConsClick);
      cr.appendChild(ce);
    }
  }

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
      if (!renderedHand[id] && !opts.noDeal) { el.classList.add('deal'); el.style.animationDelay = (i * 0.04) + 's'; }
      el.addEventListener('click', function () { toggleSelect(id); });
      row.appendChild(el);
      now[id] = 1;
    });
    renderedHand = now;
  }

  function setHandName(name, lvl) {
    $('handName').innerHTML = esc(name) + (lvl ? '<span class="lv">niv. ' + lvl + '</span>' : '');
  }
  function setCM(ch, mu) { $('chipsVal').textContent = fmt(ch); $('multVal').textContent = fmtM(mu); }
  function renderPreview() {
    if (run.phase !== 'play') { setHandName(''); setCM(0, 0); return; }
    if (!selected.length) { setHandName('Choisissez jusqu’à 5 cartes'); setCM(0, 0); }
    else if (selected.some(function (id) { return run.hidden[id]; })) { setHandName('???'); setCM(0, 0); }
    else {
      var p = L.previewHand(run, selected);
      setHandName(p.name, p.level); setCM(p.chips, p.mult);
    }
    var can = !busy && selected.length > 0;
    $('btnPlay').disabled = !can;
    $('btnDiscard').disabled = !can || run.discardsLeft <= 0;
    $('btnPlay').innerHTML = 'Jouer' + '<small>' + run.handsLeft + ' main' + (run.handsLeft > 1 ? 's' : '') + '</small>';
    $('btnDiscard').innerHTML = 'Défausser' + '<small>' + run.discardsLeft + ' restante' + (run.discardsLeft > 1 ? 's' : '') + '</small>';
  }

  function renderAll() {
    if (!run) return;
    renderHUD();
    renderCharms();
    renderHand();
    renderPreview();
    renderPanel();
    if (run.pending) openPicker();
  }

  /* ================= Panneaux ================= */
  function tableIcon(i) { return ['◆', '◆◆', '♛'][i]; }
  function statsHTML() {
    var s = run.stats;
    return '<div class="stats">' +
      stat('Palier atteint', run.palier) + stat('Manches gagnées', s.rounds) +
      stat('Meilleure main', fmt(s.bestHand) + (s.bestHandName ? ' <small>(' + esc(s.bestHandName) + ')</small>' : '')) +
      stat('Mains jouées', s.handsPlayed) + stat('Défausses', s.discards) + stat('Écus gagnés', s.ecus) +
      stat('Charmes achetés', s.charmsBought) + stat('Grimoires lus', s.grimoires) +
      '</div>';
  }
  function stat(k, v) { return '<div class="stat"><span>' + k + '</span><b>' + v + '</b></div>'; }

  function renderPanel() {
    var p = $('panel');
    var ph = run.phase;
    if (ph === 'play') { p.classList.add('hidden'); p.innerHTML = ''; return; }
    p.classList.remove('hidden');
    var h = '';
    if (ph === 'select') {
      var bi = L.bossInfo(run);
      h += '<div class="panel-scroll"><h2>Palier ' + run.palier + '</h2>';
      h += '<p class="sub">' + (run.endless ? 'Mode infini — jusqu’où irez-vous ?' : 'Palier ' + run.palier + ' sur ' + L.FINAL_PALIER) + '</p><div class="tables">';
      for (var i = 0; i < 3; i++) {
        var t = L.targetFor(run.palier, i, run.boss && run.boss.id);
        h += '<div class="table-tile' + (i === 2 ? ' boss' : '') + (i === run.round ? ' cur' : i < run.round ? ' done' : '') + '">' +
          '<div class="ti">' + (i === 2 && bi ? bi.icon : tableIcon(i)) + '</div><div class="tt">' + L.TABLE_NAMES[i] + '</div>' +
          '<div class="tg">' + fmt(t) + '</div><div class="tr">' + (i < run.round ? 'Remportée' : 'Gain ' + [3, 4, 5][i] + ' ◈') + '</div></div>';
      }
      h += '</div>';
      if (bi) h += '<div class="boss-card"><div class="bi">' + bi.icon + '</div><div><div class="bn">' + esc(bi.name) + '</div><div class="bd">' + esc(bi.desc) + '</div></div></div>';
      h += '</div><div class="panel-foot"><button class="btn gold big" data-primary data-act="start" type="button">Affronter · ' + L.TABLE_NAMES[run.round] + '</button></div>';
    } else if (ph === 'result') {
      var r = run.reward;
      h += '<div class="panel-scroll"><h2>Table remportée !</h2>';
      h += '<div class="big-score">Score<b>' + fmt(r.score) + '</b>objectif ' + fmt(r.target) + '</div><div class="result-lines">';
      r.lines.forEach(function (l, k) { h += '<div class="rl" style="animation-delay:' + (k * 0.12) + 's"><span>' + esc(l.label) + '</span><b>+' + l.amt + ' ◈</b></div>'; });
      h += '<div class="rl total" style="animation-delay:' + (r.lines.length * 0.12) + 's"><span>Total</span><b>' + r.total + ' ◈</b></div></div></div>';
      h += '<div class="panel-foot"><button class="btn gold big" data-primary data-act="cash" type="button">Encaisser ' + r.total + ' ◈</button></div>';
    } else if (ph === 'shop') {
      h += '<div class="panel-scroll"><div class="shop-head"><h2>Boutique</h2></div>';
      h += '<p class="sub">Charmes : ' + run.charms.length + '/' + L.MAX_CHARMS + ' — touchez un charme en haut pour le vendre.</p>';
      var charms = [], others = [];
      run.shop.offers.forEach(function (o, idx) { (o.kind === 'charm' ? charms : others).push(offerHTML(o, idx)); });
      if (charms.length) h += '<div class="shop-section">Charmes</div><div class="offers">' + charms.join('') + '</div>';
      h += '<div class="shop-section">Grimoires, sceaux & outils</div><div class="offers">' + others.join('') + '</div>';
      h += '</div><div class="panel-foot"><button class="btn blue" data-act="reroll" type="button">Relancer<small>' + run.shop.rerollCost + ' ◈</small></button>' +
        '<button class="btn gold" data-primary data-act="leave" type="button">Table suivante<small>' + L.TABLE_NAMES[run.round] + '</small></button></div>';
    } else if (ph === 'over') {
      h += '<div class="panel-scroll"><h2>Partie terminée</h2><p class="sub">Battu à la ' + L.TABLE_NAMES[run.round].toLowerCase() + ' du palier ' + run.palier +
        ' (' + fmt(run.score) + ' / ' + fmt(run.target) + ')</p>' + statsHTML() + '</div>';
      h += '<div class="panel-foot"><button class="btn" data-act="tomenu" type="button">Menu</button><button class="btn gold" data-primary data-act="again" type="button">Rejouer</button></div>';
    } else if (ph === 'won') {
      h += '<div class="panel-scroll"><h2>Victoire !</h2><p class="sub">Les ' + L.FINAL_PALIER + ' paliers sont tombés. Le salon vous appartient.</p>' + statsHTML() + '</div>';
      h += '<div class="panel-foot"><button class="btn" data-act="finish" type="button">Terminer</button><button class="btn gold" data-primary data-act="endless" type="button">Mode infini</button></div>';
    }
    p.innerHTML = h;
  }
  function offerHTML(o, idx) {
    var info = L.offerInfo(o);
    var kind = o.kind === 'charm' ? 'Charme' : o.kind === 'grimoire' ? 'Grimoire' : o.kind === 'seal' ? 'Sceau' : 'Outil';
    var cls = 'offer k-' + o.kind + (info.rar ? ' r-' + info.rar : '') + (o.sold ? ' sold' : '');
    var dis = o.sold || o.price > run.money ? ' disabled' : '';
    var btns;
    if (o.sold) btns = '<button class="btn" disabled type="button">Vendu</button>';
    else if (o.kind === 'grimoire') btns = '<div class="btns"><button class="btn"' + dis + ' data-act="buy" data-i="' + idx + '" type="button">Garder<small>' + o.price + ' ◈</small></button>' +
      '<button class="btn gold"' + dis + ' data-act="buyuse" data-i="' + idx + '" type="button">Lire<small>' + o.price + ' ◈</small></button></div>';
    else btns = '<button class="btn gold"' + dis + ' data-act="buy" data-i="' + idx + '" type="button">Acheter · ' + o.price + ' ◈</button>';
    return '<div class="' + cls + '"><div class="okind">' + kind + '</div><div class="oi">' + info.icon + '</div><div class="on">' + esc(info.name) + '</div>' +
      (info.rar ? '<div class="orar">' + L.RARITY[info.rar].name + '</div>' : '') + '<div class="od">' + esc(info.desc) + '</div>' + btns + '</div>';
  }

  function onPanelClick(e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled || busy) return;
    var act = b.dataset.act, res;
    if (act === 'start') { res = L.startTable(run); if (res.ok) { Snd.deal(); selected = []; renderedHand = {}; commit(); } }
    else if (act === 'cash') {
      res = L.cashOut(run);
      if (res.ok) { Snd.coin(); bumpMoney(); commit(); hubProgress(); if (res.won) Snd.win(); }
    }
    else if (act === 'buy' || act === 'buyuse') {
      var i = +b.dataset.i;
      var o = run.shop.offers[i];
      res = L.buy(run, i, { use: act === 'buyuse' });
      if (!res.ok) { toast(res.msg); Snd.error(); return; }
      if (o.kind === 'grimoire' && act === 'buyuse') { Snd.level(); toast(L.HAND_BY_ID[o.hand].name + ' passe au niveau ' + run.levels[o.hand] + ' !'); }
      else Snd.buy();
      commit();
      if (o.kind === 'charm') { var el = document.querySelector('.charm[data-idx="' + (run.charms.length - 1) + '"]'); retrig(el, 'pulse'); }
    }
    else if (act === 'reroll') { res = L.reroll(run); if (!res.ok) { toast(res.msg); Snd.error(); return; } Snd.deal(); commit(); }
    else if (act === 'leave') { res = L.leaveShop(run); if (res.ok) commit(); }
    else if (act === 'tomenu') { goTitle(); }
    else if (act === 'again') { startNew(); }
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
    Snd.click();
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
    var before = run.hand.slice(), oldScore = run.score, ids = selected.slice();
    var res = L.play(run, ids);
    if (!res.ok) { toast(res.msg); Snd.error(); return; }
    busy = true; selected = [];
    saveRun();
    hideTip();
    $('btnPlay').disabled = true; $('btnDiscard').disabled = true;
    renderHand(before.filter(function (id) { return ids.indexOf(id) < 0; }), { noDeal: true, force: true });
    var pa = $('playArea'); pa.innerHTML = '';
    res.played.forEach(function (c) { pa.appendChild(cardEl(c)); });
    Snd.deal();
    setHandName(res.name, res.level); setCM(res.baseChips, res.baseMult);
    await wait(D(380));
    res.scoringIds.forEach(function (id) { var el = pa.querySelector('.card[data-id="' + id + '"]'); if (el) el.classList.add('scoring'); });
    await wait(D(220));
    var n = 0;
    for (var k = 0; k < res.events.length; k++) {
      var ev = res.events[k], el = elFor(ev.src);
      if (ev.kind === 'debuff') { floatAt(el, 'Affaiblie', 'info'); Snd.error(); await wait(D(260)); continue; }
      if (ev.kind === 'retrigger') { floatAt(el, 'Encore !', 'info'); await wait(D(200)); continue; }
      if (ev.kind === 'lasse') { floatAt(pa, 'Blasé… aucun point !', 'info'); Snd.error(); await wait(D(500)); continue; }
      if (ev.src && ev.src.charm != null) retrig(el, 'pulse');
      else if (ev.src && ev.src.held != null) retrig(el, 'heldpulse');
      else if (el) retrig(el, 'trig');
      if (ev.kind === 'chips') { floatAt(el, '+' + fmt(ev.amt), 'chips'); retrig($('chipsBox'), 'hit'); Snd.chip(n); }
      else if (ev.kind === 'mult') { floatAt(el, '+' + fmtM(ev.amt) + ' Mult', 'mult'); retrig($('multBox'), 'hit'); Snd.mult(n); }
      else if (ev.kind === 'xmult') { floatAt(el, '×' + fmtM(ev.amt) + ' Mult', 'xmult'); retrig($('multBox'), 'hit'); Snd.xmult(); }
      else if (ev.kind === 'money') { floatAt(el, '+' + ev.amt + ' ◈', 'money'); Snd.coin(); $('moneyVal').textContent = run.money; bumpMoney(); }
      setCM(ev.chips, ev.mult);
      n++;
      await wait(D(ev.src && ev.src.charm != null ? 300 : 230));
    }
    var tp = document.createElement('div');
    tp.className = 'total-pop'; tp.textContent = fmt(res.total);
    pa.appendChild(tp);
    Snd.total();
    if (res.total >= run.target) shake(true);
    else if (res.total >= run.target * 0.3) shake(false);
    await countUp($('scoreVal'), oldScore, run.score, D(600));
    var pct = Math.min(100, run.score / run.target * 100);
    $('scoreBar').style.width = pct + '%'; $('scoreBar').classList.toggle('full', pct >= 100);
    res.broken.forEach(function (id) { var e2 = pa.querySelector('.card[data-id="' + id + '"]'); floatAt(e2, 'Brisée !', 'info'); });
    if (res.broken.length) Snd.noise(0.25, 0.12);
    if (res.removedCharms.length) toast('Un charme s’est épuisé : ' + res.removedCharms.map(function (id) { return L.CHARM_BY_ID[id].name; }).join(', '));
    await wait(D(650));
    pa.querySelectorAll('.card').forEach(function (c, i) { c.style.transitionDelay = (i * 0.04) + 's'; c.classList.add('out'); });
    await wait(D(380));
    pa.innerHTML = '';
    busy = false;
    if (res.roundWon) Snd.win();
    if (res.over) { gameOver(); return; }
    renderAll();
  }

  async function doDiscard() {
    if (busy || run.phase !== 'play' || !selected.length) return;
    var ids = selected.slice();
    var res = L.discard(run, ids);
    if (!res.ok) { toast(res.msg); Snd.error(); return; }
    busy = true; selected = [];
    ids.forEach(function (id) { var el = document.querySelector('#handRow .card[data-id="' + id + '"]'); if (el) el.classList.add('gone'); });
    Snd.deal();
    saveRun();
    await wait(D(260));
    busy = false;
    if (run.phase === 'over') { gameOver(); return; }
    renderAll();
  }

  function doSort(mode) {
    if (busy || !run || run.phase !== 'play') return;
    L.sortHand(run, mode); Snd.click(); saveRun(); renderHand(null, { noDeal: true });
  }

  function gameOver() {
    Snd.lose();
    renderAll();
    endRun();
  }
  function endRun() {
    if (!run || ended) return;
    L.recordRunEnd(meta, run);
    saveMeta();
    clearRun();
    ended = true;
    hubProgress();
  }

  /* ================= Infobulles ================= */
  function showTip(el, html, binder) {
    var t = $('tip');
    t.innerHTML = html;
    t.classList.remove('hidden');
    var r = el.getBoundingClientRect();
    var tw = t.offsetWidth, th = t.offsetHeight;
    var x = Math.max(8, Math.min(window.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2));
    var y = r.bottom + 8;
    if (y + th > window.innerHeight - 8) y = Math.max(8, r.top - th - 8);
    t.style.left = x + 'px'; t.style.top = y + 'px';
    if (binder) binder(t);
  }
  function hideTip() { var t = $('tip'); if (t) t.classList.add('hidden'); }
  function onCharmClick(e) {
    e.stopPropagation();
    var idx = +e.currentTarget.dataset.idx, ch = run.charms[idx]; if (!ch) return;
    var def = L.CHARM_BY_ID[ch.id];
    var canSell = !busy && !run.pending && ['play', 'shop', 'select'].indexOf(run.phase) >= 0;
    var html = '<div class="tn">' + def.icon + ' ' + esc(def.name) + '</div><div class="tr r-' + def.rar + '">' + L.RARITY[def.rar].name + '</div>' +
      '<div>' + esc(L.charmDesc(def, ch, run)) + '</div>' +
      (canSell ? '<div class="tb"><button class="btn red" data-sell type="button">Vendre · +' + L.sellValue(ch) + ' ◈</button></div>' : '');
    showTip(e.currentTarget, html, function (t) {
      var b = t.querySelector('[data-sell]');
      if (b) b.addEventListener('click', function () {
        var res = L.sell(run, idx);
        if (!res.ok) { toast(res.msg); return; }
        Snd.coin(); bumpMoney(); hideTip(); commit();
      });
    });
  }
  function onConsClick(e) {
    e.stopPropagation();
    var idx = +e.currentTarget.dataset.idx, c = run.consumables[idx]; if (!c) return;
    var h = L.HAND_BY_ID[c.hand];
    var can = !busy && ['play', 'shop', 'select'].indexOf(run.phase) >= 0;
    var html = '<div class="tn">📖 Grimoire : ' + esc(h.name) + '</div><div>Niveau actuel ' + run.levels[c.hand] + '. Lire : +1 niveau (+' + h.lc + ' Jetons, +' + h.lm + ' Mult).</div>' +
      (can ? '<div class="tb"><button class="btn gold" data-use type="button">Lire</button><button class="btn red" data-sell type="button">Vendre · +1 ◈</button></div>' : '');
    showTip(e.currentTarget, html, function (t) {
      var u = t.querySelector('[data-use]'), s = t.querySelector('[data-sell]');
      if (u) u.addEventListener('click', function () {
        var res = L.useConsumable(run, idx); if (!res.ok) { toast(res.msg); return; }
        Snd.level(); toast(h.name + ' passe au niveau ' + res.level + ' !'); hideTip(); commit();
      });
      if (s) s.addEventListener('click', function () {
        var res = L.sellConsumable(run, idx); if (!res.ok) { toast(res.msg); return; }
        Snd.coin(); hideTip(); commit();
      });
    });
  }

  /* ================= Modales ================= */
  function openModal(html, binder) {
    $('modalBox').innerHTML = html;
    $('modal').classList.remove('hidden');
    hideTip();
    if (binder) binder($('modalBox'));
  }
  function closeModal() { $('modal').classList.add('hidden'); $('modalBox').innerHTML = ''; }
  function closeBtn(label) { return '<div class="modal-close"><button class="btn" data-close type="button">' + (label || 'Fermer') + '</button></div>'; }

  function openPicker() {
    var p = run.pending; if (!p) return;
    var name, desc;
    if (p.kind === 'seal') { name = L.SEALS[p.seal].name; desc = L.SEALS[p.seal].desc; }
    else { name = L.TOOLS[p.tool].name; desc = L.TOOLS[p.tool].desc; }
    openModal('<h2>' + esc(name) + '</h2><p class="sub">' + esc(desc) + '<br>Choisissez une carte :</p><div class="picker" id="pickerCards"></div>' +
      '<div class="modal-close"><button class="btn" data-cancel type="button">Annuler (remboursé)</button></div>', function (box) {
      var pc = box.querySelector('#pickerCards');
      p.choices.forEach(function (id) {
        var c = L.getCard(run, id); if (!c) return;
        var el = cardEl(c);
        el.addEventListener('click', function () {
          var res = L.applyPending(run, id);
          if (!res.ok) { toast(res.msg); Snd.error(); return; }
          Snd.buy();
          toast(p.kind === 'seal' ? L.cardName(res.card) + ' reçoit le ' + name.toLowerCase() + '.' : p.tool === 'gomme' ? L.cardName(res.card) + ' a été retirée.' : L.cardName(res.card) + ' a été copiée.');
          closeModal(); commit();
        });
        pc.appendChild(el);
      });
      box.querySelector('[data-cancel]').addEventListener('click', function () { L.cancelPending(run); closeModal(); commit(); });
    });
  }

  function openSettings() {
    var s = meta.settings;
    openModal('<h2>Réglages</h2>' +
      '<div class="setting"><span>Sons</span><button class="toggle' + (s.sound ? ' on' : '') + '" data-set="sound" type="button">' + (s.sound ? 'Activés' : 'Coupés') + '</button></div>' +
      '<div class="setting"><span>Animations rapides</span><button class="toggle' + (s.fast ? ' on' : '') + '" data-set="fast" type="button">' + (s.fast ? 'Oui' : 'Non') + '</button></div>' +
      '<div class="setting"><span>Effacer toute la progression</span><button class="btn red" data-reset type="button">Effacer</button></div>' +
      closeBtn(), function (box) {
      box.querySelectorAll('[data-set]').forEach(function (b) {
        b.addEventListener('click', function () { s[b.dataset.set] = !s[b.dataset.set]; saveMeta(); Snd.click(); openSettings(); });
      });
      box.querySelector('[data-reset]').addEventListener('click', function () {
        openModal('<h2>Tout effacer ?</h2><p class="sub">Records, collection et partie en cours seront perdus.</p><div class="menu"><button class="btn red" data-yes type="button">Oui, tout effacer</button><button class="btn" data-close type="button">Annuler</button></div>', function (b2) {
          b2.querySelector('[data-yes]').addEventListener('click', function () {
            var keep = meta.settings;
            meta = L.defaultMeta(); meta.settings = keep; saveMeta(); clearRun(); run = null; ended = false;
            closeModal(); goTitle(); toast('Progression effacée.');
          });
        });
      });
    });
  }

  function openCollection() {
    var known = 0;
    var cells = L.CHARMS.map(function (d) {
      var unl = L.isUnlocked(d, meta), disc = !!meta.discovered[d.id];
      if (disc) known++;
      if (!unl && !disc) return '<div class="coll locked"><div class="ci">🔒</div><div><div class="cn">Verrouillé</div><div class="cd">' + esc(L.unlockText(d)) + '</div></div></div>';
      if (!disc) return '<div class="coll unknown"><div class="ci">❔</div><div><div class="cn">???</div><div class="cd">Pas encore croisé en boutique.</div></div></div>';
      return '<div class="coll r-' + d.rar + '"><div class="ci">' + d.icon + '</div><div><div class="cn">' + esc(d.name) + '</div><div class="cd">' + esc(L.charmDesc(d, null, null)) + '</div></div></div>';
    }).join('');
    var st = '<div class="stats" style="margin-bottom:14px">' + stat('Meilleur palier', meta.bestPalier || '–') + stat('Victoires', meta.wins) +
      stat('Parties', meta.runs) + stat('Meilleure main', meta.bestHand ? fmt(meta.bestHand) : '–') + stat('Mains jouées', meta.handsPlayed) + stat('Écus gagnés', meta.ecus) + '</div>';
    var boss = '<div class="shop-section">Les Boss</div><div class="coll-grid">' + L.BOSSES.map(function (b) {
      return '<div class="coll"><div class="ci">' + b.icon + '</div><div><div class="cn">' + esc(b.name) + '</div><div class="cd">' + esc(b.desc) + (b.min > 1 ? ' (dès le palier ' + b.min + ')' : '') + '</div></div></div>';
    }).join('') + '</div>';
    openModal('<h2>Collection</h2>' + st + '<div class="shop-section">Charmes découverts : ' + known + ' / ' + L.CHARMS.length + '</div><div class="coll-grid">' + cells + '</div>' + boss + closeBtn());
  }

  function openHands() {
    var rows = L.HANDS.slice().reverse().map(function (h) {
      var b = L.handBase(run, h.id);
      return '<tr><td>' + esc(h.name) + '</td><td>' + b.level + '</td><td class="c">' + b.chips + '</td><td class="m">' + b.mult + '</td><td>' + (run.handPlays[h.id] || 0) + '</td></tr>';
    }).join('');
    openModal('<h2>Niveaux des mains</h2><table class="levels"><tr><th>Main</th><th>Niv.</th><th>Jetons</th><th>Mult</th><th>Jouée</th></tr>' + rows + '</table>' + closeBtn());
  }

  function openDeck() {
    var inPile = {};
    if (run.phase === 'play') run.drawPile.forEach(function (id) { inPile[id] = 1; });
    var h = '<h2>Votre paquet</h2><p class="sub">' + run.deck.length + ' cartes' + (run.phase === 'play' ? ' · ' + run.drawPile.length + ' encore dans la pioche (les autres sont grisées)' : '') + '</p><div class="deck-grid" id="deckGrid"></div>' + closeBtn();
    openModal(h, function (box) {
      var g = box.querySelector('#deckGrid');
      for (var s = 0; s < 4; s++) {
        var row = document.createElement('div'); row.className = 'deck-suit';
        run.deck.filter(function (c) { return c.s === s; }).sort(function (a, b) { return b.r - a.r; }).forEach(function (c) {
          var el = cardEl(c);
          if (run.phase === 'play' && !inPile[c.id]) el.style.opacity = '.35';
          row.appendChild(el);
        });
        g.appendChild(row);
      }
    });
  }

  function openHowto() {
    openModal('<h2>Comment jouer</h2><div class="howto">' +
      '<p>Chaque <b>palier</b> compte trois tables : petite, grande, puis la <b>table du Boss</b> et sa règle piège. Atteignez le score demandé avant d’épuiser vos mains. Survivez à 8 paliers pour gagner.</p>' +
      '<p>Sélectionnez jusqu’à 5 cartes et <b>Jouez</b> une main de poker, ou <b>Défaussez</b>-les pour en piocher d’autres (défausses limitées).</p>' +
      '<p>Score = (<b>Jetons</b> de la main + valeur des cartes qui comptent) × <b>Mult</b>. Les figures valent 10, l’As 11.</p>' +
      '<p>Entre les tables, la <b>boutique</b> vend des <b>Charmes</b> (5 emplacements, effets permanents), des <b>Grimoires</b> (montent le niveau d’une main) et des <b>Sceaux</b> qui transforment vos cartes. Chaque tranche de 5 écus rapporte 1 écu d’intérêt.</p>' +
      '<p><b>Clavier</b> : 1-9 sélectionner, Entrée jouer, D défausser, R/E trier par rang/enseigne, Échap pause.</p></div>' + closeBtn('Compris !'));
  }

  function confirmBox(title, text, yesLabel, onYes) {
    openModal('<h2>' + esc(title) + '</h2><p class="sub">' + esc(text) + '</p><div class="menu"><button class="btn red" data-yes type="button">' + esc(yesLabel) + '</button><button class="btn" data-close type="button">Annuler</button></div>', function (b) {
      b.querySelector('[data-yes]').addEventListener('click', function () { closeModal(); onYes(); });
    });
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
  function startNew() {
    closeModal();
    var go = function () {
      run = L.newRun(null, meta);
      ended = false; selected = []; renderedHand = {};
      showScreen('scr-game');
      saveRun(); renderAll(); hubProgress();
    };
    if (run && !ended) { endRun(); }
    go();
  }
  function onNewClick() {
    var saved = loadRun();
    if (saved) {
      confirmBox('Nouvelle partie ?', 'La partie sauvegardée (palier ' + saved.palier + ') sera abandonnée.', 'Recommencer', function () {
        run = saved; ended = false; startNew();
      });
    } else startNew();
  }
  function onContinue() {
    var saved = loadRun();
    if (!saved) { renderTitle(); return; }
    run = saved; ended = false; selected = []; renderedHand = {};
    showScreen('scr-game');
    renderAll(); hubProgress();
  }

  /* ================= Clavier ================= */
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var gameOn = $('scr-game').classList.contains('active');
    if (e.key === 'Escape') {
      if (!$('modal').classList.contains('hidden')) { if (!run || !run.pending) closeModal(); return; }
      if (!$('pauseModal').classList.contains('hidden')) { closePause(); return; }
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
    $('btnContinue').addEventListener('click', onContinue);
    $('btnNew').addEventListener('click', onNewClick);
    $('btnCollection').addEventListener('click', openCollection);
    $('btnSettings').addEventListener('click', openSettings);
    $('btnHowto').addEventListener('click', openHowto);
    $('btnPause').addEventListener('click', openPause);
    $('btnPlay').addEventListener('click', doPlay);
    $('btnDiscard').addEventListener('click', doDiscard);
    $('sortRank').addEventListener('click', function () { doSort('rank'); });
    $('sortSuit').addEventListener('click', function () { doSort('suit'); });
    $('panel').addEventListener('click', onPanelClick);
    $('pauseModal').addEventListener('click', onPauseClick);
    $('modal').addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { closeModal(); return; }
      if (e.target === $('modal') && !(run && run.pending && !ended)) closeModal();
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('#tip') && !e.target.closest('.charm') && !e.target.closest('.cons')) hideTip(); });
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', function () { Snd.ensure(); }, { once: true });
    window.addEventListener('resize', hideTip);
    document.addEventListener('visibilitychange', function () { if (document.hidden && run && !ended) saveRun(); });
    renderTitle();
    hubProgress();
    if (!meta.runs && !loadRun()) setTimeout(openHowto, 400);
  }
  // Accès de débogage (console) : window.__carre.run
  window.__carre = { get run() { return run; }, save: function () { saveRun(); renderAll(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
