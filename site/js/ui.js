/* Fête de poche — interface : accueil, profil, salon, écrans de jeu, podium.
 * Relie Net (réseau), Core (session hôte) et les jeux (mount/render).
 * Paramètres d'URL :
 *   ?r=CODE                     invitation directe à une partie
 *   ?dev=GAMEID&bots=3          mode test local sans réseau (hôte + N robots), dev=party : soirée complète, dev=lobby : salon
 *   &auto=1                     l'hôte est lui aussi joué par un robot ; &theme=noel  force un décor
 */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var params = new URLSearchParams(location.search);
  var DEV = params.get('dev');
  var COLORS = Net.COLORS, SKIN_IDS = Skins.ids;

  /* ------------------------------ profil ------------------------------ */
  var profile = (function () {
    try { var p = JSON.parse(localStorage.getItem('fdp-profile') || 'null'); if (p && p.skin) return p; } catch (e) {}
    return { name: '', color: COLORS[Math.floor(Math.random() * 8)], skin: SKIN_IDS[Math.floor(Math.random() * SKIN_IDS.length)] };
  })();
  if (SKIN_IDS.indexOf(profile.skin) < 0) profile.skin = SKIN_IDS[0];
  if (COLORS.indexOf(profile.color) < 0) profile.color = COLORS[0];
  function saveProfile() { try { localStorage.setItem('fdp-profile', JSON.stringify(profile)); } catch (e) {} }

  /* ------------------------------ sons ------------------------------ */
  var muted = localStorage.getItem('fdp-mute') === '1';
  var Sfx = (function () {
    var ac = null;
    function actx() {
      if (!ac) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); }
      if (ac.state === 'suspended') ac.resume();
      return ac;
    }
    function tone(f, d, type, v, f2, delay) {
      var a = actx(); if (!a) return;
      var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || 0.12, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.05);
    }
    var S = {
      tap: function () { tone(660, 0.07, 'triangle', 0.12); },
      play: function () { tone(520, 0.08, 'triangle'); tone(780, 0.1, 'triangle', 0.12, null, 0.06); },
      draw: function () { tone(300, 0.12, 'sine', 0.12, 520); },
      error: function () { tone(170, 0.14, 'square', 0.05); },
      alert: function () { tone(880, 0.1, 'square', 0.07); tone(660, 0.16, 'square', 0.07, null, 0.1); },
      ding: function () { tone(1320, 0.28, 'sine', 0.12); },
      win: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.2, 'triangle', 0.13, null, i * 0.1); }); },
      bad: function () { tone(320, 0.3, 'sawtooth', 0.07, 110); },
      whoosh: function () { tone(900, 0.22, 'sine', 0.08, 200); },
      turn: function () { tone(740, 0.08, 'sine', 0.12); tone(988, 0.12, 'sine', 0.12, null, 0.08); },
      go: function () { tone(1046, 0.16, 'square', 0.09); },
      join: function () { tone(600, 0.1, 'triangle', 0.1, 900); },
      tick: function () { tone(1000, 0.04, 'square', 0.04); },
      fanfare: function () { [392, 523, 659, 784, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.12, null, i * 0.12); }); }
    };
    return {
      play: function (n) { if (muted) return; try { S[n] && S[n](); } catch (e) {} },
      // note libre pour les jeux (ctx.tone) — respecte la sourdine
      tone: function (f, d, type, v) { if (muted || !(f > 0)) return; try { tone(f, Math.max(0.02, Math.min(d || 0.25, 3)), type || 'triangle', v || 0.14); } catch (e) {} },
      unlock: function () {
        try {
          var a = actx(); if (!a || a._unlocked) return;
          // iOS : jouer un tampon silencieux pendant le geste débloque la sortie audio
          var b = a.createBuffer(1, 1, 22050), src = a.createBufferSource();
          src.buffer = b; src.connect(a.destination); src.start(0);
          a._unlocked = true;
        } catch (e) {}
      }
    };
  })();
  ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, function once() { Sfx.unlock(); document.removeEventListener(ev, once, true); }, true);
  });
  // iOS ignore user-scalable=no : bloquer le zoom par pincement
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  // (double-tap : réglé par touch-action: manipulation dans le CSS, sans gêner les taps rapides des jeux)
  function renderMute() {
    document.querySelectorAll('.mute-btn').forEach(function (b) { b.textContent = muted ? '🔇' : '🔊'; b.setAttribute('aria-label', muted ? 'Activer le son' : 'Couper le son'); b.setAttribute('aria-pressed', String(muted)); });
  }
  document.querySelectorAll('.mute-btn').forEach(function (b) {
    b.addEventListener('click', function () { muted = !muted; try { localStorage.setItem('fdp-mute', muted ? '1' : '0'); } catch (e) {} renderMute(); if (!muted) Sfx.play('tap'); });
  });
  renderMute();
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  /* ------------------------------ helpers d'interface ------------------------------ */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var current = 'home';
  function show(name) {
    current = name;
    ['home', 'join', 'lobby', 'game'].forEach(function (n) { $('#scr-' + n).classList.toggle('hidden', n !== name); });
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
  }
  var toastT = 0;
  function toast(text, ms) {
    var t = $('#toast'); t.textContent = text; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add('hidden'); }, ms || 2600);
  }
  function banner(text) { var b = $('#banner'); if (!text) { b.classList.add('hidden'); return; } b.textContent = text; b.classList.remove('hidden'); }
  function modal(text, buttons) {
    $('#modal-text').textContent = text;
    var box = $('#modal-btns'); box.innerHTML = '';
    (buttons || [{ label: 'OK' }]).forEach(function (b) {
      var el = document.createElement('button');
      el.className = 'btn ' + (b.cls || 'sun'); el.textContent = b.label;
      el.onclick = function () { $('#modal').classList.add('hidden'); if (b.fn) b.fn(); };
      box.appendChild(el);
    });
    $('#modal').classList.remove('hidden');
  }
  function confirmBox(text, yes, fn) { modal(text, [{ label: 'Annuler', cls: 'ghost' }, { label: yes, cls: 'pink', fn: fn }]); }

  /* ------------------------------ état ------------------------------ */
  var players = [];           // liste de Net
  var meta = null;            // dernier méta reçu
  var session = null;         // Core session (hôte seulement)
  var mounted = null;         // { gid, game }
  var lastSnap = null;
  var lobbySel = { mode: 'party', count: 3, gid: null, theme: localStorage.getItem('fdp-theme') || 'random', gopts: {} };
  var lastErrSeq = -1, rotateDismissed = false, prevScores = {};

  function player(pid) { for (var i = 0; i < players.length; i++) if (players[i].pid === pid) return players[i]; return null; }
  function avatar(pid, size) {
    var p = player(pid) || { skin: 'robot', color: '#999' };
    return '<span class="av' + (p.connected === false ? ' off' : '') + '" style="--pc:' + esc(p.color) + '">' + Skins.svg(p.skin, p.color, size || 40) + '</span>';
  }
  var ctx = {
    get me() { return Net.me; },
    get players() { return players; },
    get isHost() { return Net.isHost; },
    get theme() { return meta && meta.theme ? Themes.get(meta.theme) : null; },
    player: player, avatar: avatar,
    skinSVG: function (skin, color, size) { return Skins.svg(skin, color, size); },
    send: function (msg) { Net.sendInput(msg); },
    sfx: function (n) { Sfx.play(n); },
    tone: function (freq, dur, type) { Sfx.tone(freq, dur, type); },
    hostNow: function () { return Net.hostNow ? Net.hostNow() : Date.now(); },
    vibrate: vibrate,
    el: null
  };

  /* ------------------------------ accueil : logo + profil ------------------------------ */
  $('#logo').innerHTML =
    '<svg viewBox="0 0 320 170" class="logo-svg" role="img" aria-label="Fête de poche">' +
    '<g class="pop">' +
    '<circle cx="118" cy="38" r="9" fill="#FFD23F" stroke="#1E1A3A" stroke-width="4"/>' +
    '<rect x="186" y="20" width="18" height="18" rx="4" transform="rotate(20 195 29)" fill="#2EE6A8" stroke="#1E1A3A" stroke-width="4"/>' +
    '<path d="M150 18 L156 4 L162 18 L176 20 L164 28 L168 42 L156 34 L144 42 L148 28 L136 20 Z" fill="#FF8A3D" stroke="#1E1A3A" stroke-width="4" stroke-linejoin="round"/>' +
    '<path d="M96 56 q6 -14 16 -4" fill="none" stroke="#3A86FF" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M214 54 q10 -12 18 0" fill="none" stroke="#FF4F9A" stroke-width="5" stroke-linecap="round"/>' +
    '</g>' +
    '<path d="M70 58 H250 V112 C250 140 210 160 160 164 C110 160 70 140 70 112 Z" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="6" stroke-linejoin="round"/>' +
    '<path d="M82 70 H238 V112 C238 132 204 150 160 152 C116 150 82 132 82 112 Z" fill="none" stroke="#FFF4E0" stroke-width="3" stroke-dasharray="8 7" opacity=".8"/>' +
    '<path d="M70 58 C110 84 210 84 250 58" fill="#E23D86" stroke="#1E1A3A" stroke-width="6"/>' +
    '<text x="160" y="124" text-anchor="middle" class="logo-t">Fête de poche</text>' +
    '</svg>';

  function renderProfile() {
    $('#me-avatar').innerHTML = Skins.svg(profile.skin, profile.color, 86);
    $('#in-name').value = profile.name || '';
    $('#skin-name').textContent = Skins.get(profile.skin).n;
    $('#pick-skin').innerHTML = Skins.SKINS.map(function (s) {
      return '<button role="radio" aria-label="' + s.n + '" aria-checked="' + (s.id === profile.skin) + '" class="pick' + (s.id === profile.skin ? ' sel' : '') + '" data-skin="' + s.id + '">' + Skins.svg(s.id, profile.color, 46) + '</button>';
    }).join('');
    $('#pick-color').innerHTML = COLORS.map(function (c) {
      return '<button role="radio" aria-label="Couleur" aria-checked="' + (c === profile.color) + '" class="swatch' + (c === profile.color ? ' sel' : '') + '" style="--c:' + c + '" data-color="' + c + '"></button>';
    }).join('');
  }
  $('#pick-skin').addEventListener('click', function (e) { var b = e.target.closest('[data-skin]'); if (!b) return; profile.skin = b.dataset.skin; saveProfile(); renderProfile(); Sfx.play('tap'); });
  $('#pick-color').addEventListener('click', function (e) { var b = e.target.closest('[data-color]'); if (!b) return; profile.color = b.dataset.color; saveProfile(); renderProfile(); Sfx.play('tap'); });
  $('#in-name').addEventListener('input', function () { profile.name = this.value.trim().slice(0, 14); saveProfile(); });
  function needName() {
    profile.name = $('#in-name').value.trim().slice(0, 14);
    if (!profile.name) { toast('Choisis d’abord un pseudo !'); $('#in-name').focus(); $('#profile-box').classList.add('shake'); setTimeout(function () { $('#profile-box').classList.remove('shake'); }, 500); return false; }
    saveProfile(); return true;
  }

  /* ------------------------------ navigation accueil ------------------------------ */
  var inviteCode = Net.normalizeCode(params.get('r'));
  function renderInvite() {
    var on = Net.validCode(inviteCode);
    $('#invite-box').classList.toggle('hidden', !on);
    $('#home-actions').classList.toggle('hidden', on);
    if (on) $('#invite-code').textContent = inviteCode;
  }
  $('#btn-cancel-invite').onclick = function () { inviteCode = ''; history.replaceState(null, '', location.pathname); renderInvite(); };
  $('#btn-join-invite').onclick = function () { if (needName()) doJoin(inviteCode); };
  $('#btn-join').onclick = function () { if (!needName()) return; show('join'); setTimeout(function () { $('#in-code').focus(); }, 50); };
  document.querySelectorAll('[data-go="home"]').forEach(function (b) { b.onclick = function () { show('home'); }; });
  /* Raccourci caché : toucher 5 fois de suite le logo (en moins de 2 s) ouvre Forge & Monster's. */
  var FORGE_URL = 'https://arthurflrd-git.github.io/forge-and-monsters/';
  (function () {
    var taps = [];
    $('#logo').addEventListener('click', function () {
      var now = Date.now(); taps = taps.filter(function (t) { return now - t < 2000; }); taps.push(now);
      if (taps.length >= 5) { taps = []; try { navigator.vibrate && navigator.vibrate(40); } catch (e) {} location.href = FORGE_URL; }
    });
  })();
  $('#in-code').addEventListener('input', function () { var v = Net.normalizeCode(this.value); if (this.value !== v) this.value = v; });
  $('#in-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#btn-do-join').click(); });
  $('#btn-do-join').onclick = function () {
    var c = Net.normalizeCode($('#in-code').value);
    if (!Net.validCode(c)) { toast('Le code fait 4 lettres (ex. : KDPT).'); return; }
    doJoin(c);
  };
  $('#btn-create').onclick = function () {
    if (!needName()) return;
    busy($('#btn-create'), true, 'Création…');
    startHost(null);
  };
  function startHost(wantCode) {
    Net.host(function (code) {
      busy($('#btn-create'), false); banner('');
      session = Core.createSession({ sendTo: Net.sendTo, broadcast: Net.broadcast });
      session.setPlayers(Net.players());
      saveHostRoom();
      startTicker();
      requestWake();
      Sfx.play('join');
      if (wantCode) toast(code === wantCode ? 'Partie ' + code + ' reprise : les joueurs se reconnectent…' : 'Nouveau code : ' + code + ' (l’ancien n’était plus disponible).', 4000);
    }, { name: profile.name, color: profile.color, skin: profile.skin }, 0, wantCode);
  }
  // rechargement de la page de l'hôte : on mémorise le code et les choix du salon pour recréer la même partie
  function saveHostRoom() {
    if (Net.mode !== 'host' || !Net.code) return;
    try { sessionStorage.setItem('fdp-host', JSON.stringify({ code: Net.code, name: profile.name, sel: lobbySel, t: Date.now() })); } catch (e) {}
  }
  function clearHostRoom() { try { sessionStorage.removeItem('fdp-host'); } catch (e) {} }
  function busy(btn, on, label) {
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label; btn.disabled = true; }
    else if (btn.dataset.label) { btn.textContent = btn.dataset.label; btn.disabled = false; }
  }
  function doJoin(code) {
    banner('Connexion à la partie ' + code + '…');
    busy($('#btn-do-join'), true, 'Connexion…'); busy($('#btn-join-invite'), true, 'Connexion…');
    Net.join(code, profile.name, profile.color, profile.skin);
  }
  function resetJoinButtons() { busy($('#btn-do-join'), false); busy($('#btn-join-invite'), false); busy($('#btn-create'), false); }

  function goHome() {
    clearHostRoom();
    stopTicker(); session = null; meta = null; unmountGame(); hideOverlays();
    releaseWake(); banner(''); resetJoinButtons();
    inviteCode = '';
    history.replaceState(null, '', location.pathname);
    renderInvite(); renderProfile(); show('home');
  }
  function leave() {
    var msg = Net.isHost && players.length > 1 ? 'Fermer la partie pour tout le monde ?' : 'Quitter la partie ?';
    confirmBox(msg, 'Quitter', function () { Net.leave(); goHome(); });
  }
  $('#btn-leave-lobby').onclick = leave;
  $('#btn-leave-game').onclick = leave;

  /* ------------------------------ réseau : événements ------------------------------ */
  Net.onPlayers(function (list) {
    var had = players.length;
    players = list;
    if (session) session.setPlayers(list);
    if (list.length > had && had) Sfx.play('join');
    if (current === 'lobby') renderLobby();
    if (mounted && lastSnap && mounted.game.render) { try { mounted.game.render(lastSnap, ctx); } catch (e) { console.error(e); } }
  });
  Net.onInput(function (pid, msg) { if (session) session.input(pid, msg); });
  Net.onStatus(function (st) {
    if (st.type === 'error') {
      banner(''); resetJoinButtons();
      if (!Net.me || Net.mode === null) { modal(st.text); if (current === 'lobby' || current === 'game') goHome(); }
      else toast(st.text, 4000);
    } else if (st.type === 'joined') {
      banner(st.rejoin ? '' : '');
      if (st.rejoin) toast('Reconnecté !');
      resetJoinButtons();
      history.replaceState(null, '', location.pathname + '?r=' + st.code + (params.get('lag') ? '&lag=' + encodeURIComponent(params.get('lag')) : ''));
      requestWake();
    } else if (st.type === 'reconnecting' || st.type === 'reclaiming') banner(st.text);
    else if (st.type === 'hostLost' || st.type === 'kicked') { goHome(); modal(st.text); }
  });
  Net.onMessage(function (m) {
    if (!m) return;
    if (m.t === 'meta') onMeta(m);
    else if (m.t === 'g') onSnap(m);
  });

  /* ------------------------------ salon ------------------------------ */
  var qrFor = null;
  function renderLobby() {
    var isHost = Net.isHost;
    document.body.classList.toggle('is-host', isHost);
    $('#lobby-code').textContent = Net.code || '----';
    var url = location.origin + location.pathname + '?r=' + Net.code;
    $('#share-host').textContent = location.host + location.pathname.replace(/index\.html$/, '');
    if (isHost && Net.code && qrFor !== url && Net.mode === 'host') {
      qrFor = url; $('#qr').innerHTML = '';
      if (window.QRCode) {
        try { new QRCode($('#qr'), { text: url, width: 168, height: 168, colorDark: '#1E1A3A', colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.M }); }
        catch (e) { $('#qr').textContent = Net.code; }
      } else $('#qr').innerHTML = '<div class="qr-fallback">' + Net.code + '</div>';
    }
    $('#share-panel').classList.toggle('hidden', !isHost || Net.mode !== 'host');
    $('#player-count').textContent = players.length + '/8';
    $('#player-list').innerHTML = players.map(function (p) {
      var tags = (p.host ? '<i class="tag host">hôte</i>' : '') + (p.bot ? '<i class="tag">robot</i>' : '') + (p.pid === Net.me ? '<i class="tag me">toi</i>' : '');
      var ping = p.connected === false ? '<em class="pg off">déconnecté</em>' : (p.host || p.bot ? '' : '<em class="pg ' + (p.ping > 250 ? 'bad' : p.ping > 120 ? 'mid' : '') + '">' + (p.ping || '…') + ' ms</em>');
      var kick = isHost && p.pid !== Net.me ? '<button class="kick" data-kick="' + p.pid + '" aria-label="Exclure ' + esc(p.name) + '">✕</button>' : '';
      return '<li class="pl' + (p.connected === false ? ' off' : '') + '" style="--pc:' + esc(p.color) + '">' + avatar(p.pid, 44) + '<span class="pname">' + esc(p.name) + tags + '</span>' + ping + kick + '</li>';
    }).join('');
    if (!isHost) return;
    // jeux
    var n = players.length;
    $('#party-ico').innerHTML = '<svg viewBox="0 0 64 64"><path d="M10 54 L24 14 L50 40 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="4" stroke-linejoin="round"/><circle cx="44" cy="14" r="4" fill="#FF4F9A"/><circle cx="54" cy="26" r="3" fill="#2EE6A8"/><path d="M34 8 l3 6" stroke="#3A86FF" stroke-width="4" stroke-linecap="round"/></svg>';
    $('#tile-party').classList.toggle('sel', lobbySel.mode === 'party');
    $('#party-count').classList.toggle('dim', lobbySel.mode !== 'party');
    $('#party-count').querySelectorAll('button').forEach(function (b) { b.classList.toggle('sel', +b.dataset.count === lobbySel.count); });
    $('#game-tiles').innerHTML = Core.list().map(function (g) {
      var ok = n >= g.min && n <= g.max;
      return '<button class="game-tile' + (lobbySel.mode === 'single' && lobbySel.gid === g.id ? ' sel' : '') + (ok ? '' : ' na') + '" data-gid="' + g.id + '">' +
        '<span class="gi">' + (g.icon || '') + '</span><b>' + esc(g.n) + '</b><small>' + g.min + '–' + g.max + ' joueurs' + (g.orient === 'landscape' ? ' · paysage' : '') + '</small></button>';
    }).join('');
    renderGameOpts();
    $('#theme-row').innerHTML = [{ id: 'random', n: 'Aléatoire', emoji: '🎲' }].concat(Themes.THEMES).map(function (t) {
      var style = t.palette ? ' style="--a:' + t.palette.sky + ';--b:' + t.palette.ground + '"' : '';
      return '<button class="theme-chip' + (lobbySel.theme === t.id ? ' sel' : '') + '" data-theme="' + t.id + '"' + style + '><span>' + t.emoji + '</span>' + t.n + '</button>';
    }).join('');
    // bouton lancer
    var g = lobbySel.mode === 'single' ? Core.games[lobbySel.gid] : null;
    var hint = '', can = true;
    if (lobbySel.mode === 'single' && !g) { can = false; hint = 'Choisis un jeu.'; }
    else if (g && n < g.min) { can = false; hint = 'Il faut au moins ' + g.min + ' joueurs pour ' + g.n + '.'; }
    else if (!g && n < 2) { can = false; hint = 'Il faut au moins 2 joueurs. Fais scanner le QR code !'; }
    $('#start-hint').textContent = hint;
    $('#btn-start').disabled = !can;
    $('#btn-start').textContent = g ? 'Lancer « ' + g.n + ' »' : 'Lancer la soirée';
  }
  // options du jeu choisi (def.options), ex. circuit du kart
  function renderGameOpts() {
    var box = $('#game-opts'); if (!box) return;
    var g = lobbySel.mode === 'single' ? Core.games[lobbySel.gid] : null;
    if (!g || !g.options || !g.options.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    var cur = lobbySel.gopts[g.id] || {};
    box.innerHTML = g.options.map(function (o) {
      var v = cur[o.id] !== undefined ? cur[o.id] : o.choices[0][0];
      return '<div class="gopt"><span class="gopt-n">' + esc(o.n) + '</span><div class="seg" role="radiogroup" aria-label="' + esc(o.n) + '">' +
        o.choices.map(function (c) { return '<button data-oid="' + esc(o.id) + '" data-ov="' + esc(c[0]) + '" class="' + (c[0] === v ? 'sel' : '') + '">' + esc(c[1]) + '</button>'; }).join('') + '</div></div>';
    }).join('');
    box.classList.remove('hidden');
  }
  $('#game-opts').onclick = function (e) {
    var b = e.target.closest('[data-oid]'); if (!b || !lobbySel.gid) return;
    var o = lobbySel.gopts[lobbySel.gid] = lobbySel.gopts[lobbySel.gid] || {};
    o[b.dataset.oid] = b.dataset.ov; Sfx.play('tap'); saveHostRoom(); renderLobby();
  };
  $('#tile-party').onclick = function () { lobbySel.mode = 'party'; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  $('#party-count').onclick = function (e) { var b = e.target.closest('[data-count]'); if (!b) return; lobbySel.mode = 'party'; lobbySel.count = +b.dataset.count; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  $('#game-tiles').onclick = function (e) { var b = e.target.closest('[data-gid]'); if (!b) return; lobbySel.mode = 'single'; lobbySel.gid = b.dataset.gid; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  $('#theme-row').onclick = function (e) { var b = e.target.closest('[data-theme]'); if (!b) return; lobbySel.theme = b.dataset.theme; try { localStorage.setItem('fdp-theme', lobbySel.theme); } catch (x) {} Sfx.play('tap'); renderLobby(); };
  $('#player-list').onclick = function (e) {
    var b = e.target.closest('[data-kick]'); if (!b) return;
    var p = player(b.dataset.kick);
    confirmBox('Exclure ' + (p ? p.name : 'ce joueur') + ' de la partie ?', 'Exclure', function () { Net.kick(b.dataset.kick); });
  };
  $('#btn-start').onclick = function () {
    if (!session) return;
    var opts = lobbySel.mode === 'single'
      ? { mode: 'single', gid: lobbySel.gid, theme: lobbySel.theme, gopts: (function () { var o = {}; o[lobbySel.gid] = lobbySel.gopts[lobbySel.gid] || {}; return o; })() }
      : { mode: 'party', count: lobbySel.count, theme: lobbySel.theme };
    saveHostRoom();
    if (!session.start(opts)) toast(session.error || 'Impossible de lancer.');
  };
  $('#btn-share').onclick = function () {
    var url = location.origin + location.pathname + '?r=' + Net.code;
    if (navigator.share) navigator.share({ title: 'Fête de poche', text: 'Rejoins ma partie (code ' + Net.code + ') !', url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('Lien copié !'); }, function () { toast(url, 5000); });
    else toast(url, 5000);
  };

  /* ------------------------------ phases de jeu ------------------------------ */
  function hideOverlays() { ['#ov-intro', '#ov-podium', '#ov-final', '#ov-spect', '#ending', '#ov-rotate'].forEach(function (s) { $(s).classList.add('hidden'); }); }
  function onMeta(m) {
    var prev = meta; meta = m;
    if (m.error && m.seq !== lastErrSeq && m.phase === 'lobby') { lastErrSeq = m.seq; toast(m.error, 3500); }
    if (m.phase === 'lobby') { unmountGame(); hideOverlays(); show('lobby'); renderLobby(); return; }
    show('game');
    var th = m.theme ? Themes.get(m.theme) : null;
    var scr = $('#scr-game');
    if (th && scr.dataset.theme !== th.id) { scr.dataset.theme = th.id; Themes.apply(scr, th); Themes.particles(scr, th, 22); }
    $('#bar-title').textContent = (m.gname || '') + (m.rounds > 1 ? ' · ' + m.round + '/' + m.rounds : '');
    var inGame = m.inGame.indexOf(Net.me) >= 0;
    hideOverlays();
    if (m.phase === 'intro') { unmountGame(); renderIntro(m); }
    else if (m.phase === 'game') {
      if (!inGame) { unmountGame(); $('#ov-spect').classList.remove('hidden'); }
      else ensureMounted(m.gid);
      $('#ending').classList.toggle('hidden', !m.ending);
      checkRotate();
      if (m.ending && !(prev && prev.ending)) Sfx.play('ding');
    } else if (m.phase === 'podium') { unmountGame(); renderPodium(m); }
    else if (m.phase === 'final') { unmountGame(); renderFinal(m); }
  }
  function onSnap(m) {
    if (!meta || meta.phase !== 'game' || m.gid !== meta.gid) return;
    lastSnap = m.d;
    ensureMounted(m.gid);
    if (mounted) { try { mounted.game.render(m.d, ctx); } catch (e) { console.error('render', e); } }
  }
  function ensureMounted(gid) {
    if (mounted && mounted.gid === gid) return;
    unmountGame();
    var g = Core.games[gid]; if (!g) return;
    var root = $('#game-root');
    root.innerHTML = ''; root.className = 'g-' + gid;
    ctx.el = root;
    mounted = { gid: gid, game: g };
    try { g.mount(root, ctx); } catch (e) { console.error('mount', e); }
    if (lastSnap && meta && meta.gid === gid) { try { g.render(lastSnap, ctx); } catch (e) { console.error(e); } }
  }
  function unmountGame() {
    if (!mounted) return;
    try { mounted.game.unmount && mounted.game.unmount(); } catch (e) { console.error('unmount', e); }
    mounted = null; lastSnap = null;
    $('#game-root').innerHTML = '';
  }
  function checkRotate() {
    var need = meta && meta.orient === 'landscape' && !rotateDismissed && matchMedia('(orientation: portrait)').matches && matchMedia('(pointer: coarse)').matches;
    $('#ov-rotate').classList.toggle('hidden', !need);
  }
  window.addEventListener('resize', function () { if (meta && meta.phase === 'game') checkRotate(); });
  $('#btn-rotate-ok').onclick = function () { rotateDismissed = true; checkRotate(); };

  var cdT = 0;
  function countdown(el, secs, onTick) {
    clearInterval(cdT);
    var end = performance.now() + secs * 1000;
    function step() { var left = Math.max(0, Math.ceil((end - performance.now()) / 1000)); if (el.textContent !== String(left)) { el.textContent = left; if (onTick) onTick(left); } if (left <= 0) clearInterval(cdT); }
    step(); cdT = setInterval(step, 100);
  }
  function renderIntro(m) {
    var g = Core.games[m.gid] || {};
    var th = m.theme ? Themes.get(m.theme) : null;
    var ov = $('#ov-intro');
    ov.innerHTML = '<div class="intro-card">' +
      (m.rounds > 1 ? '<p class="intro-round">Jeu ' + m.round + ' sur ' + m.rounds + '</p>' : '') +
      '<div class="intro-ico">' + (g.icon || '') + '</div><h2>' + esc(g.n) + '</h2><p class="intro-desc">' + esc(g.desc) + '</p>' +
      (th ? '<p class="intro-theme">' + th.emoji + ' Décor : ' + esc(th.n) + '</p>' : '') +
      '<div class="intro-cd" id="intro-cd"></div>' +
      (Net.isHost ? '<button class="btn small ghost" id="btn-skip-intro">Passer</button>' : '') + '</div>';
    ov.classList.remove('hidden');
    countdown($('#intro-cd'), m.left, function (l) { if (l > 0 && l <= 3) Sfx.play('tick'); if (l === 0) Sfx.play('go'); });
    var sk = $('#btn-skip-intro'); if (sk) sk.onclick = function () { if (session) session.next(); };
    Sfx.play('whoosh');
  }
  var MEDALS = ['🥇', '🥈', '🥉'];
  function nameOf(pid) { var p = player(pid); return p ? p.name : '(parti)'; }
  function renderPodium(m) {
    var r = m.lastResult || { ranking: [], points: {} };
    var totals = Object.keys(m.scores).sort(function (a, b) { return m.scores[b] - m.scores[a]; });
    var max = Math.max.apply(null, totals.map(function (p) { return m.scores[p]; }).concat([1]));
    var ov = $('#ov-podium');
    ov.innerHTML = '<div class="podium-card">' +
      '<p class="intro-round">Jeu ' + m.round + ' sur ' + m.rounds + ' terminé</p><h2>' + esc(r.gname) + '</h2>' +
      '<ol class="res">' + r.ranking.map(function (pid, i) {
        return '<li style="--d:' + (i * 0.12) + 's">' + '<span class="rk">' + (MEDALS[i] || (i + 1)) + '</span>' + avatar(pid, 38) + '<span class="nm">' + esc(nameOf(pid)) + '</span><b class="plus">+' + r.points[pid] + '</b></li>';
      }).join('') + '</ol>' +
      '<h3>Classement général</h3><div class="bars">' + totals.map(function (pid, i) {
        var from = (prevScores[pid] || 0) / max * 100, to = m.scores[pid] / max * 100;
        return '<div class="bar" style="--pc:' + esc((player(pid) || {}).color || '#888') + '">' + avatar(pid, 28) + '<span class="bn">' + esc(nameOf(pid)) + '</span><div class="track"><i style="width:' + from + '%" data-to="' + to + '"></i></div><b>' + m.scores[pid] + '</b></div>';
      }).join('') + '</div>' +
      '<p class="next">Jeu suivant dans <b id="pod-cd"></b> s</p>' +
      (Net.isHost ? '<button class="btn sun" id="btn-next">Suivant →</button>' : '') + '</div>';
    ov.classList.remove('hidden');
    requestAnimationFrame(function () { setTimeout(function () { ov.querySelectorAll('.track i').forEach(function (i) { i.style.width = i.dataset.to + '%'; }); }, 300); });
    prevScores = Object.assign({}, m.scores);
    countdown($('#pod-cd'), m.left);
    var nb = $('#btn-next'); if (nb) nb.onclick = function () { if (session) session.next(); };
    var mine = r.ranking.indexOf(Net.me);
    Sfx.play(mine === 0 ? 'win' : 'ding');
    if (mine === 0) confetti(ov);
  }
  function renderFinal(m) {
    prevScores = {};
    var totals = Object.keys(m.scores).sort(function (a, b) { return m.scores[b] - m.scores[a]; });
    var steps = [totals[1], totals[0], totals[2]];
    var ov = $('#ov-final');
    ov.innerHTML = '<div class="final-card"><h2>' + (m.mode === 'single' ? esc(m.gname) : 'Fin de la soirée !') + '</h2>' +
      '<div class="steps">' + steps.map(function (pid, i) {
        if (!pid) return '<div class="step empty"></div>';
        var place = [2, 1, 3][i];
        return '<div class="step s' + place + '" style="--pc:' + esc((player(pid) || {}).color || '#888') + '"><div class="who">' + avatar(pid, place === 1 ? 74 : 58) + '<span>' + esc(nameOf(pid)) + '</span><b>' + m.scores[pid] + ' pts</b></div><div class="block">' + place + '</div></div>';
      }).join('') + '</div>' +
      '<ol class="rest" start="4">' + totals.slice(3).map(function (pid) { return '<li>' + avatar(pid, 28) + '<span>' + esc(nameOf(pid)) + '</span><b>' + m.scores[pid] + '</b></li>'; }).join('') + '</ol>' +
      (Net.isHost ? '<div class="final-btns"><button class="btn big pink" id="btn-replay">Rejouer</button><button class="btn sun" id="btn-lobby">Retour au salon</button></div>'
        : '<p class="next">L’hôte va relancer une partie…</p>') + '</div>';
    ov.classList.remove('hidden');
    confetti(ov);
    Sfx.play(totals[0] === Net.me ? 'fanfare' : 'win');
    var rp = $('#btn-replay'); if (rp) rp.onclick = function () { if (session) session.replay(); };
    var lb = $('#btn-lobby'); if (lb) lb.onclick = function () { if (session) session.toLobby(); };
  }
  function confetti(el) {
    var cols = ['#FF4F9A', '#FFD23F', '#2EE6A8', '#3A86FF', '#FF8A3D', '#9B5DE5'];
    var box = document.createElement('div'); box.className = 'confetti';
    var h = '';
    for (var i = 0; i < 46; i++) h += '<i style="left:' + Math.random() * 100 + '%;background:' + cols[i % cols.length] + ';animation-delay:' + (Math.random() * 0.8).toFixed(2) + 's;animation-duration:' + (2.2 + Math.random() * 1.8).toFixed(2) + 's;--r:' + Math.round(Math.random() * 720 - 360) + 'deg"></i>';
    box.innerHTML = h; el.appendChild(box);
    setTimeout(function () { box.remove(); }, 4500);
  }

  // ping dans la barre
  setInterval(function () {
    var el = $('#bar-ping'); if (!el) return;
    if (Net.mode === 'client') { el.textContent = Net.ping ? Net.ping + ' ms' : '…'; el.className = 'ping' + (Net.ping > 250 ? ' bad' : Net.ping > 120 ? ' mid' : ''); }
    else el.textContent = Net.mode === 'local' ? 'DEV' : (Net.mode === 'host' ? 'hôte' : '');
  }, 1000);

  /* ------------------------------ boucle de l'hôte ------------------------------ */
  // Un Worker cadence la boucle : contrairement à setInterval, il n'est pas ralenti
  // quand l'onglet de l'hôte passe en arrière-plan.
  var worker = null, fallbackT = 0, lastTick = 0;
  function onTickMsg() {
    var now = performance.now(), dt = (now - lastTick) / 1000; lastTick = now;
    if (session) { try { session.tick(dt); } catch (e) { console.error('tick', e); } }
  }
  function startTicker() {
    stopTicker();
    lastTick = performance.now();
    var ms = Math.round(1000 / 20);
    try {
      var src = 'var t=setInterval(function(){postMessage(0)},' + ms + ');onmessage=function(){clearInterval(t);close()};';
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      worker.onmessage = onTickMsg;
    } catch (e) { worker = null; fallbackT = setInterval(onTickMsg, ms); }
  }
  function stopTicker() {
    if (worker) { try { worker.postMessage('stop'); worker.terminate(); } catch (e) {} worker = null; }
    clearInterval(fallbackT);
  }

  /* ------------------------------ écran allumé ------------------------------ */
  var wake = null, wantWake = false;
  function requestWake() {
    wantWake = true;
    if (!('wakeLock' in navigator)) {
      // pas d'API (vieux iOS) : simple conseil, une fois
      if (matchMedia('(pointer: coarse)').matches && !sessionStorage.getItem('fdp-wake-tip')) {
        try { sessionStorage.setItem('fdp-wake-tip', '1'); } catch (e) {}
        setTimeout(function () { toast('Astuce : désactive le verrouillage automatique de l’écran pendant la partie.', 4500); }, 1500);
      }
      return;
    }
    if (document.visibilityState !== 'visible' || wake) return;
    navigator.wakeLock.request('screen').then(function (w) { wake = w; w.addEventListener('release', function () { wake = null; }); }).catch(function () {});
  }
  function releaseWake() { wantWake = false; if (wake) { wake.release().catch(function () {}); wake = null; } }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && wantWake) requestWake(); });
  window.addEventListener('beforeunload', function (e) {
    if (Net.mode === 'host' && players.length > 1) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ------------------------------ démarrage ------------------------------ */
  renderProfile();
  renderInvite();
  if (DEV) {
    document.body.classList.add('dev');
    var bots = Math.max(1, Math.min(7, parseInt(params.get('bots') || '3', 10) || 3));
    if (!profile.name) profile.name = 'Toi';
    Net.local(bots, profile, { autoHost: params.get('auto') === '1' });
    players = Net.players();
    session = Core.createSession({ sendTo: Net.sendTo, broadcast: Net.broadcast });
    session.setPlayers(players);
    startTicker();
    var theme = params.get('theme') || 'random';
    if (DEV === 'party') session.start({ mode: 'party', count: 0, theme: theme });
    else if (DEV !== 'lobby') {
      if (!Core.games[DEV]) { show('lobby'); renderLobby(); toast('Jeu inconnu : ' + DEV); }
      else session.start({ mode: 'single', gid: DEV, theme: theme });
    }
  } else {
    // reprise après rechargement de la page
    var room = null;
    try { room = JSON.parse(sessionStorage.getItem('fdp-room') || 'null'); } catch (e) {}
    var hroom = null;
    try { hroom = JSON.parse(sessionStorage.getItem('fdp-host') || 'null'); } catch (e) {}
    if (hroom && profile.name && hroom.name === profile.name && Net.validCode(hroom.code) && Date.now() - hroom.t < 30 * 60 * 1000 && typeof Peer === 'function') {
      if (hroom.sel) { ['mode', 'count', 'gid', 'theme'].forEach(function (k) { if (hroom.sel[k] !== undefined) lobbySel[k] = hroom.sel[k]; }); lobbySel.gopts = hroom.sel.gopts || {}; }
      banner('Reprise de la partie ' + hroom.code + '…');
      startHost(hroom.code);
    } else if (room && profile.name && (!inviteCode || inviteCode === room.code) && room.name === profile.name) doJoin(room.code);
    show('home');
  }
  if (typeof Peer !== 'function' && !DEV) toast('Bibliothèque réseau non chargée : vérifie ta connexion.', 5000);
  window.FDP = { tone: Sfx.tone, Sfx: Sfx, session: function () { return session; }, ctx: ctx, meta: function () { return meta; } };
})();
