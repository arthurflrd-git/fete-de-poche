/* Fête de poche — interface : accueil, profil, salon, écrans de jeu, podium.
 * Relie Net (réseau), Core (session hôte) et les jeux (mount/render).
 * Paramètres d'URL :
 *   ?r=CODE                     invitation directe à une partie
 *   ?dev=GAMEID&bots=3          mode test local sans réseau (hôte + N robots), dev=party : soirée complète, dev=lobby : salon
 *   ?dev=plateau&map=lune&turns=5   mode plateau ; &teams=1 (soirée en équipes) ; &screen=1 (l'hôte = grand écran, spectateur)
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
  if (window.Trophees) Trophees.init();
  function hatOK(h) { return !!(h && window.Trophees && Trophees.hats().indexOf(h) >= 0 && Skins.hat(h)); }
  if (!hatOK(profile.hat)) profile.hat = '';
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
    ['home', 'join', 'lobby', 'game', 'troph'].forEach(function (n) { $('#scr-' + n).classList.toggle('hidden', n !== name); });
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
  var lobbySel = { mode: 'party', count: 5, how: 'hasard', cats: [], picks: [], gid: null, theme: localStorage.getItem('fdp-theme') || 'random', gopts: {}, turns: 5, map: 'random', teams: false, teamOf: {}, screen: false };
  // mode solo : réglages mémorisés (nombre de robots, niveau)
  var SOLO = false;
  var soloPrefs = (function () {
    var d = { bots: 3, level: 'normal' };
    try { var o = JSON.parse(localStorage.getItem('fdp-solo') || 'null'); if (o) { if (o.bots >= 1 && o.bots <= 7) d.bots = o.bots | 0; if (Core.BOT_LEVELS.indexOf(o.level) >= 0) d.level = o.level; } } catch (e) {}
    return d;
  })();
  function saveSolo() { try { localStorage.setItem('fdp-solo', JSON.stringify(soloPrefs)); } catch (e) {} }
  var homeFilter = 'tous', lobbyFilter = 'tous', wantGame = null, lobbyReady = false;
  var specPid = null, boardOn = false, recorded = {}, introKey = '';
  var lastErrSeq = -1, rotateDismissed = false, prevScores = {};

  function player(pid) { for (var i = 0; i < players.length; i++) if (players[i].pid === pid) return players[i]; return null; }
  function avatar(pid, size) {
    var p = player(pid) || { skin: 'robot', color: '#999' };
    return '<span class="av' + (p.connected === false ? ' off' : '') + '" style="--pc:' + esc(p.color) + '">' + Skins.svg(p.skin, p.color, size || 40, p.hat) + '</span>';
  }
  var ctx = {
    get me() { return specPid || Net.me; },
    get spectating() { return !!specPid; },
    get players() { return players; },
    get isHost() { return Net.isHost; },
    get theme() { return meta && meta.theme ? Themes.get(meta.theme) : null; },
    player: player, avatar: avatar,
    skinSVG: function (skin, color, size, hat) { return Skins.svg(skin, color, size, hat); },
    send: function (msg) { if (!specPid) Net.sendInput(msg); },
    // meilleur score personnel (ex. Éclair) → trophées locaux ; ignoré en spectateur
    trophy: function (key, v) { if (!specPid && !DEV && window.Trophees) showUnlocks(Trophees.recordBest(key, v)); },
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
    $('#in-name').value = profile.name || '';
    $('#skin-name').textContent = Skins.get(profile.skin).n;
    $('#pick-skin').innerHTML = Skins.SKINS.map(function (s) {
      return '<button role="radio" aria-label="' + s.n + '" aria-checked="' + (s.id === profile.skin) + '" class="pick' + (s.id === profile.skin ? ' sel' : '') + '" data-skin="' + s.id + '">' + Skins.svg(s.id, profile.color, 46) + '</button>';
    }).join('');
    $('#pick-color').innerHTML = COLORS.map(function (c) {
      return '<button role="radio" aria-label="Couleur" aria-checked="' + (c === profile.color) + '" class="swatch' + (c === profile.color ? ' sel' : '') + '" style="--c:' + c + '" data-color="' + c + '"></button>';
    }).join('');
    $('#me-avatar').innerHTML = Skins.svg(profile.skin, profile.color, 86, profile.hat);
    var hats = window.Trophees ? Trophees.hats() : [];
    $('#hat-name').textContent = profile.hat ? Skins.hat(profile.hat).n : 'Aucun';
    $('#pick-hat').innerHTML = '<button role="radio" aria-label="Sans chapeau" aria-checked="' + !profile.hat + '" class="pick hat-pick' + (!profile.hat ? ' sel' : '') + '" data-hat=""><span class="none">Aucun</span></button>' +
      Skins.HATS.map(function (h) {
        var ok = hats.indexOf(h.id) >= 0, b = window.Trophees ? Trophees.badgeForHat(h.id) : null;
        return '<button role="radio" aria-label="' + esc(h.n) + (ok ? '' : ' (verrouillé)') + '" aria-checked="' + (profile.hat === h.id) + '" class="pick hat-pick' + (profile.hat === h.id ? ' sel' : '') + (ok ? '' : ' locked') + '" data-hat="' + h.id + '"' + (b ? ' data-how="' + esc(b.n + ' : ' + b.desc) + '"' : '') + '>' + Skins.svg(profile.skin, profile.color, 46, h.id) + '</button>';
      }).join('');
    $('#troph-n').textContent = (window.Trophees ? Trophees.stats.got.length : 0) + '/' + (window.Trophees ? Trophees.BADGES.length : 0);
  }
  $('#pick-hat').addEventListener('click', function (e) {
    var b = e.target.closest('[data-hat]'); if (!b) return;
    if (b.classList.contains('locked')) { toast('🔒 ' + (b.dataset.how || 'Chapeau verrouillé') + ' pour le débloquer.', 3200); Sfx.play('error'); return; }
    profile.hat = b.dataset.hat; saveProfile(); renderProfile(); Sfx.play('tap');
  });
  /* ------------------------------ trophées ------------------------------ */
  function renderTroph() {
    var T = window.Trophees; if (!T) return;
    var st = T.stats, list = T.list();
    var nbGames = Object.keys(st.per).length;
    $('#troph-stats').innerHTML = [[st.games, 'jeux joués'], [st.wins, 'victoires'], [st.podiums, 'podiums'], [st.soirees, 'soirées'], [st.plateaux, 'plateaux'], [nbGames, 'jeux essayés']].map(function (x) { return '<div class="sg"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('');
    $('#troph-count').textContent = st.got.length + '/' + list.length;
    $('#troph-list').innerHTML = list.map(function (b) {
      return '<div class="badge' + (b.done ? '' : ' locked') + '"><span class="bico">' + b.ico + '</span><span class="btx"><b>' + esc(b.n) + '</b><small>' + esc(b.desc) + '</small><small>Chapeau : ' + esc(Skins.hat(b.hat).n) + (b.done ? ' ✓' : '') + '</small>' +
        (b.done ? '' : '<span class="prog"><i style="width:' + Math.round(b.cur / b.max * 100) + '%"></i></span>') + '</span>' + Skins.svg(profile.skin, profile.color, 44, b.hat) + '</div>';
    }).join('');
  }
  $('#btn-troph').onclick = function () { renderTroph(); show('troph'); Sfx.play('tap'); };
  $('#btn-how').onclick = function () {
    modal('Un téléphone crée la partie (l’hôte), les autres scannent le QR code ou tapent le code à 4 lettres. Chacun touche « Je suis prêt·e », puis l’hôte lance un jeu, une Soirée (des jeux d’affilée) ou le Plateau (dés, pièces et étoiles entre les jeux). Chaque jeu explique ses règles avant de commencer. Une télé ou un PC peut servir de grand écran. Les badges débloquent des chapeaux !');
  };
  var popT = 0;
  function showUnlocks(list) {
    if (!list || !list.length) return;
    list.forEach(function (b, i) {
      setTimeout(function () {
        var old = document.querySelector('.unlock-pop'); if (old) old.remove();
        var d = document.createElement('div'); d.className = 'unlock-pop';
        d.innerHTML = '<span class="ui">' + Skins.svg(profile.skin, profile.color, 54, b.hat) + '</span><span>' + b.ico + ' Badge « ' + esc(b.n) + ' » !<small>Chapeau débloqué : ' + esc(Skins.hat(b.hat).n) + '</small></span>';
        document.body.appendChild(d); Sfx.play('fanfare'); vibrate([30, 40, 60]);
        clearTimeout(popT); popT = setTimeout(function () { d.remove(); }, 3600);
      }, i * 3800 + 600);
    });
  }
  $('#pick-skin').addEventListener('click', function (e) { var b = e.target.closest('[data-skin]'); if (!b) return; profile.skin = b.dataset.skin; saveProfile(); renderProfile(); Sfx.play('tap'); });
  $('#pick-color').addEventListener('click', function (e) { var b = e.target.closest('[data-color]'); if (!b) return; profile.color = b.dataset.color; saveProfile(); renderProfile(); Sfx.play('tap'); });
  $('#in-name').addEventListener('input', function () { profile.name = this.value.trim().slice(0, 14); saveProfile(); });
  $('#btn-look').onclick = function () {
    var open = $('#look-box').classList.toggle('hidden') === false;
    this.setAttribute('aria-expanded', String(open)); this.textContent = open ? 'Fermer' : 'Look'; Sfx.play('tap');
  };
  $('#me-avatar').onclick = function () { $('#btn-look').click(); };

  /* ------------------------------ catalogue de l'accueil ------------------------------ */
  function renderHomeCat() {
    $('#cat-count').textContent = Catalogue.visible().filter(function (g) { return !g.retired; }).length + ' jeux';
    CatalogueUI.grid($('#home-catalogue'), { filter: homeFilter, play: true, onFilter: function (f) { homeFilter = f; Sfx.play('tap'); renderHomeCat(); }, onCard: homeSheet, onInfo: homeSheet, onPlay: playFromHome });
  }
  function homeSheet(gid) {
    Sfx.play('tap');
    var g = Catalogue.get(gid), acts = [{ label: 'Jouer avec des amis', cls: 'big pink', fn: function () { playFromHome(gid); } }];
    if (!g.humains) acts.push({ label: 'Essayer contre des robots', cls: 'mint', fn: function () { pickGame(gid); $('#btn-solo').click(); } });
    CatalogueUI.sheet(gid, { actions: acts });
  }
  function pickGame(gid) { lobbySel.mode = 'single'; lobbySel.gid = gid; }
  function playFromHome(gid) { pickGame(gid); $('#btn-create').click(); }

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
  $('#btn-solo').onclick = function () {
    if (!profile.name) { profile.name = 'Toi'; $('#in-name').value = ''; }
    startSolo();
  };
  function startSolo() {
    SOLO = true; document.body.classList.add('solo');
    lobbySel.screen = false;
    Net.local(soloPrefs.bots, { name: profile.name || 'Toi', color: profile.color, skin: profile.skin, hat: profile.hat });
    players = Net.players();
    session = Core.createSession({ sendTo: Net.sendTo, broadcast: Net.broadcast });
    session.setPlayers(players);
    startTicker();
    requestWake();
    Sfx.play('join');
  }
  var SOLO_TIPS = {
    facile: 'Les robots hésitent et se trompent souvent : idéal pour découvrir les jeux.',
    normal: 'Des robots qui jouent correctement, sans être parfaits.',
    fort: 'Réflexes rapides et bonne stratégie : bonne chance !'
  };
  function renderSolo() {
    $('#solo-bots').querySelectorAll('button').forEach(function (b) { b.classList.toggle('sel', +b.dataset.bots === players.length - 1); });
    $('#solo-level').querySelectorAll('button').forEach(function (b) { b.classList.toggle('sel', b.dataset.level === soloPrefs.level); });
    $('#solo-tip').textContent = SOLO_TIPS[soloPrefs.level];
  }
  $('#solo-bots').onclick = function (e) {
    var b = e.target.closest('[data-bots]'); if (!b || !SOLO) return;
    soloPrefs.bots = +b.dataset.bots; saveSolo(); Net.setBots(soloPrefs.bots); Sfx.play('tap');
  };
  $('#solo-level').onclick = function (e) {
    var b = e.target.closest('[data-level]'); if (!b || !SOLO) return;
    soloPrefs.level = b.dataset.level; saveSolo(); Sfx.play('tap'); renderLobby();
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
    }, { name: profile.name, color: profile.color, skin: profile.skin, hat: profile.hat }, 0, wantCode);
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
    Net.join(code, profile.name, profile.color, profile.skin, profile.hat);
  }
  function resetJoinButtons() { busy($('#btn-do-join'), false); busy($('#btn-join-invite'), false); busy($('#btn-create'), false); }

  function goHome() {
    clearHostRoom();
    stopTicker(); session = null; meta = null; specPid = null; unmountGame(); hideOverlays(); hideBoard(); document.body.classList.remove('screen-host');
    SOLO = false; document.body.classList.remove('solo');
    releaseWake(); banner(''); resetJoinButtons();
    inviteCode = '';
    history.replaceState(null, '', location.pathname);
    renderInvite(); renderProfile(); show('home');
  }
  function leave() {
    var msg = SOLO ? 'Quitter la partie solo ?' : Net.isHost && players.length > 1 ? 'Fermer la partie pour tout le monde ?' : 'Quitter la partie ?';
    confirmBox(msg, 'Quitter', function () { Net.leave(); goHome(); });
  }
  $('#btn-leave-lobby').onclick = leave;
  // en jeu : l'hôte peut passer un jeu ou revenir au salon sans fermer la partie
  $('#btn-leave-game').onclick = function () {
    if (!Net.isHost || !session) return leave();
    var b = [{ label: 'Continuer', cls: 'sun' }];
    if (session.phase === 'game' || session.phase === 'intro') b.push({ label: 'Passer ce jeu', cls: '', fn: function () { if (session) session.skip(); } });
    b.push({ label: 'Retour au salon', cls: 'mint', fn: function () { if (session) session.toLobby(); } }, { label: 'Quitter la partie', cls: 'pink', fn: leave });
    modal('Menu de la partie', b);
  };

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
    else if (st.type === 'version') toast('Les téléphones n’ont pas la même version du jeu : rechargez la page si quelque chose cloche.', 7000);
    else if (st.type === 'hostLost' || st.type === 'kicked') { goHome(); modal(st.text); }
  });
  Net.onMessage(function (m) {
    if (!m) return;
    if (m.t === 'meta') onMeta(m);
    else if (m.t === 'g') onSnap(m);
    else if (m.t === 'b') onBoard(m.d);
  });

  /* ------------------------------ salon ------------------------------ */
  var qrFor = null, seatedAt = {};
  function humansReady() {
    var r = (meta && meta.phase === 'lobby' && meta.ready) || [];
    var hs = players.filter(function (p) { return !p.bot && !p.host && p.connected !== false; });
    return { all: hs, missing: hs.filter(function (p) { return r.indexOf(p.pid) < 0; }), ids: r };
  }
  function seg(sel, attr, v) { $(sel).querySelectorAll('button').forEach(function (b) { var on = b.dataset[attr] === String(v); b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on)); }); }
  // aperçu des choix de l'hôte, envoyé aux invités
  function lobbyPreview() {
    var o = { mode: lobbySel.mode };
    if (o.mode === 'single') o.gid = lobbySel.gid;
    else if (o.mode === 'plateau') { o.turns = lobbySel.turns; o.map = lobbySel.map; }
    else { o.how = lobbySel.how; if (o.how === 'choix') o.picks = lobbySel.picks.slice(); else { o.count = lobbySel.count; o.cats = lobbySel.cats.slice(); } o.teams = !!lobbySel.teams; }
    return o;
  }
  function plural(n, w) { return n + ' ' + w + (n > 1 && !/[sx]$/.test(w) ? 's' : ''); }
  function previewHTML(o) {
    if (!o) return '';
    var ids = o.mode === 'single' ? (o.gid ? [o.gid] : []) : o.picks || [];
    var t = o.mode === 'single' ? (o.gid && Catalogue.get(o.gid) ? Catalogue.get(o.gid).n : '')
      : o.mode === 'plateau' ? 'Plateau en ' + plural(o.turns, 'tour')
        : 'Soirée · ' + (o.picks ? plural(o.picks.length, 'jeu').replace('jeus', 'jeux') : o.count ? plural(o.count, 'manche') : 'tous les jeux') + (o.cats && o.cats.length ? ' · ' + o.cats.map(function (c) { return Catalogue.CATS[c] ? Catalogue.CATS[c].n : ''; }).join(' + ') : '') + (o.teams ? ' · en équipes' : '');
    return (t ? '<b class="wp-t">' + esc(t) + '</b>' : '') + (ids.length ? '<div class="wp-row">' + ids.slice(0, 12).map(function (g) { return '<button data-info="' + esc(g) + '" aria-label="Règles">' + (Catalogue.get(g) ? CatalogueUI.art(g) : '') + '</button>'; }).join('') + '</div><small>Touche une image pour lire les règles.</small>' : '');
  }
  $('#wait-prev').onclick = function (e) { var b = e.target.closest('[data-info]'); if (b) { Sfx.play('tap'); CatalogueUI.sheet(b.dataset.info, {}); } };
  $('#btn-lobby-ready').onclick = function () { lobbyReady = !lobbyReady; Net.sendInput({ _core: 'ready', on: lobbyReady }); Sfx.play(lobbyReady ? 'play' : 'tap'); vibrate(20); renderLobby(); };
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
    var rd = humansReady();
    var html = players.map(function (p) {
      var tags = (p.host ? '<i class="tag host">hôte</i>' : '') + (p.bot ? '<i class="tag">robot</i>' : '') + (p.pid === Net.me ? '<i class="tag me">toi</i>' : '');
      if (isHost && lobbySel.screen && p.pid === 'h') tags += '<i class="tag">écran</i>';
      if (!p.host && !p.bot && p.connected !== false) tags += rd.ids.indexOf(p.pid) >= 0 ? '<i class="tag ok">prêt·e ✓</i>' : '<i class="tag wait">pas prêt·e</i>';
      var ping = p.connected === false ? '<em class="pg off">déconnecté</em>' : (p.host || p.bot ? '' : '<em class="pg ' + (p.ping > 250 ? 'bad' : p.ping > 120 ? 'mid' : '') + '">' + (p.ping || '…') + ' ms</em>');
      var kick = isHost && p.pid !== Net.me ? '<button class="kick" data-kick="' + p.pid + '" aria-label="Exclure ' + esc(p.name) + '">✕</button>' : '';
      var team = '';
      if (isHost && lobbySel.teams && lobbySel.mode === 'party' && !(lobbySel.screen && p.pid === 'h')) {
        var T = Core.TEAMS[teamOfLobby(p.pid)];
        team = '<button class="team-badge" style="--tc:' + T.c + '" data-team="' + p.pid + '" aria-label="Changer d’équipe">' + T.ico + ' ' + esc(T.n.replace('Équipe ', '')) + '</button>';
      }
      var fresh = !seatedAt[p.pid]; seatedAt[p.pid] = 1;
      return '<li class="pl' + (p.connected === false ? ' off' : '') + (fresh ? ' fresh' : '') + '" style="--pc:' + esc(p.color) + '">' + avatar(p.pid, 44) + '<span class="pname">' + esc(p.name) + tags + '</span>' + ping + team + kick + '</li>';
    }).join('');
    var pl = $('#player-list'); if (pl._h !== html) { pl._h = html; pl.innerHTML = html; }
    if (!isHost) {
      var rb = $('#btn-lobby-ready');
      rb.textContent = lobbyReady ? 'Prêt·e ✓' : 'Je suis prêt·e'; rb.className = 'btn big ' + (lobbyReady ? 'mint' : 'pink'); rb.setAttribute('aria-pressed', String(lobbyReady));
      var pv = previewHTML(meta && meta.lobby), wp = $('#wait-prev');
      $('#wait-txt').textContent = pv ? 'L’hôte prépare :' : 'L’hôte choisit le jeu…';
      if (wp._h !== pv) { wp._h = pv; wp.innerHTML = pv; }
      return;
    }
    if (SOLO) renderSolo();
    if (session) session.setLobby(lobbyPreview());
    var n = players.length - (lobbySel.screen ? 1 : 0), mode = lobbySel.mode;
    if (!$('#single-ico').innerHTML) {
      $('#single-ico').innerHTML = '<svg viewBox="0 0 64 64"><rect x="10" y="14" width="44" height="38" rx="9" fill="#3A86FF" stroke="#1E1A3A" stroke-width="4"/><path d="M26 24v18l16-9z" fill="#FFF4E0" stroke="#1E1A3A" stroke-width="3.4" stroke-linejoin="round"/></svg>';
      $('#board-ico').innerHTML = '<svg viewBox="0 0 64 64"><circle cx="32" cy="34" r="24" fill="#2EE6A8" stroke="#1E1A3A" stroke-width="4"/><circle cx="18" cy="30" r="5" fill="#3A86FF" stroke="#1E1A3A" stroke-width="3"/><circle cx="30" cy="18" r="5" fill="#FF5D5D" stroke="#1E1A3A" stroke-width="3"/><circle cx="46" cy="26" r="5" fill="#3A86FF" stroke="#1E1A3A" stroke-width="3"/><path d="M34 34l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/></svg>';
      $('#party-ico').innerHTML = '<svg viewBox="0 0 64 64"><path d="M10 54 L24 14 L50 40 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="4" stroke-linejoin="round"/><circle cx="44" cy="14" r="4" fill="#FF4F9A"/><circle cx="54" cy="26" r="3" fill="#2EE6A8"/><path d="M34 8 l3 6" stroke="#3A86FF" stroke-width="4" stroke-linecap="round"/></svg>';
    }
    [['#tile-single', 'single'], ['#tile-party', 'party'], ['#tile-board', 'plateau']].forEach(function (x) { $(x[0]).classList.toggle('sel', mode === x[1]); $(x[0]).setAttribute('aria-pressed', String(mode === x[1])); });
    $('#mode-tip').textContent = mode === 'single' ? 'Choisis un jeu dans le catalogue ci-dessous.' : mode === 'party' ? 'Des jeux d’affilée, un classement général et un podium. ' + partyTime() : 'Dés, pièces et étoiles entre les jeux.';
    $('#party-opts').classList.toggle('dim', mode !== 'party');
    $('#board-opts').classList.toggle('dim', mode !== 'plateau');
    seg('#party-how', 'how', lobbySel.how); seg('#party-count', 'count', lobbySel.count); seg('#board-turns', 'turns', lobbySel.turns);
    $('#party-random').classList.toggle('hidden', lobbySel.how !== 'hasard');
    $('#party-picks').classList.toggle('hidden', lobbySel.how !== 'choix');
    $('#party-cats').innerHTML = '<button class="cat-chip' + (lobbySel.cats.length ? '' : ' sel') + '" data-cat="" aria-pressed="' + !lobbySel.cats.length + '" style="--cc:#FFD23F">🎲 Mélange</button>' + ['chaos', 'defi', 'ensemble'].map(function (c) {
      var K = Catalogue.CATS[c], on = lobbySel.cats.indexOf(c) >= 0;
      return '<button class="cat-chip' + (on ? ' sel' : '') + '" data-cat="' + c + '" aria-pressed="' + on + '" style="--cc:' + K.c + '">' + K.ico + ' ' + K.n + '</button>';
    }).join('');
    $('#picks-tip').textContent = lobbySel.picks.length ? 'Joués dans cet ordre. Touche un jeu pour l’enlever.' : 'Touche les jeux du catalogue ci-dessous, dans l’ordre où vous voulez les jouer.';
    $('#picks-list').innerHTML = lobbySel.picks.map(function (gid, i) { var g = Catalogue.get(gid); return '<li><button data-unpick="' + i + '" aria-label="Enlever ' + esc(g ? g.n : gid) + '">' + (i + 1) + '. ' + esc(g ? g.n : gid) + ' <span>✕</span></button></li>'; }).join('');
    $('#picks-clear').disabled = !lobbySel.picks.length;
    $('#map-row').innerHTML = [{ id: 'random', n: 'Au hasard', emoji: '🎲' }].concat(Plateau.MAPS).map(function (m) {
      return '<button class="map-chip' + (lobbySel.map === m.id ? ' sel' : '') + '" data-map="' + m.id + '"' + (m.desc ? ' title="' + esc(m.desc) + '"' : '') + '><span>' + m.emoji + '</span>' + esc(m.n) + '</button>';
    }).join('');
    $('#tg-teams').setAttribute('aria-checked', String(!!lobbySel.teams));
    $('#tg-screen').setAttribute('aria-checked', String(!!lobbySel.screen));
    document.body.classList.toggle('screen-host', !!lobbySel.screen);
    var browse = mode === 'single' || (mode === 'party' && lobbySel.how === 'choix');
    $('#cat-panel').classList.toggle('hidden', !browse);
    if (browse) CatalogueUI.grid($('#lobby-catalogue'), { filter: lobbyFilter, players: n, solo: SOLO, selected: mode === 'single' ? lobbySel.gid : null, picks: mode === 'party' ? lobbySel.picks : null,
      onFilter: function (f) { lobbyFilter = f; Sfx.play('tap'); renderLobby(); }, onCard: lobbyCard, onInfo: lobbySheet });
    renderGameOpts();
    $('#theme-row').innerHTML = [{ id: 'random', n: 'Aléatoire', emoji: '🎲' }].concat(Themes.THEMES).map(function (t) {
      var style = t.palette ? ' style="--a:' + t.palette.sky + ';--b:' + t.palette.ground + '"' : '';
      return '<button class="theme-chip' + (lobbySel.theme === t.id ? ' sel' : '') + '" data-theme="' + t.id + '"' + style + '><span>' + t.emoji + '</span>' + t.n + '</button>';
    }).join('');
    // bouton lancer
    var g = mode === 'single' ? Catalogue.get(lobbySel.gid) : null, hint = '', can = true;
    if (mode === 'single' && !g) { can = false; hint = 'Choisis un jeu.'; }
    else if (n < 2) { can = false; hint = 'Il faut au moins 2 joueurs' + (lobbySel.screen ? ' (sans compter l’écran)' : '') + '. Fais scanner le QR code !'; }
    else if (g && SOLO && g.humains) { can = false; hint = g.n + ' se joue entre humains.'; }
    else if (g && n < g.min) { can = false; hint = 'Il faut au moins ' + g.min + ' joueurs pour ' + g.n + '.'; }
    else if (g && n > g.max) { can = false; hint = g.n + ' se joue à ' + g.max + ' maximum.'; }
    else if (mode === 'party' && lobbySel.how === 'choix' && !lobbySel.picks.length) { can = false; hint = 'Ajoute au moins un jeu au programme.'; }
    else if (rd.missing.length) hint = rd.missing.length === rd.all.length ? 'Personne n’est encore prêt.' : 'On attend ' + rd.missing.map(function (p) { return p.name; }).join(', ') + '.';
    else if (rd.all.length) hint = 'Tout le monde est prêt !';
    $('#start-hint').textContent = hint;
    var st = $('#btn-start');
    st.disabled = !can || starting;
    st.classList.toggle('pulse', can && rd.all.length > 0 && !rd.missing.length);
    st.textContent = starting ? 'Chargement…' : g ? 'Lancer « ' + g.n + ' »' : mode === 'plateau' ? 'Lancer le plateau' : 'Lancer la soirée';
  }
  // durée estimée de la soirée (moyenne des fiches + règles et podiums)
  function partyTime() {
    var ids = lobbySel.how === 'choix' ? lobbySel.picks : null, pool = (ids ? ids.map(Catalogue.get) : Catalogue.visible().filter(function (g) { return !g.retired && !g.calm && !(SOLO && g.humains) && (!lobbySel.cats.length || g.cats.some(function (c) { return lobbySel.cats.indexOf(c) >= 0; })); })).filter(Boolean);
    if (!pool.length) return '';
    var avg = pool.reduce(function (t, g) { return t + (g.dur[0] + g.dur[1]) / 2 + 0.6; }, 0) / pool.length, n = ids ? pool.length : lobbySel.count || pool.length, m = avg * n;
    return 'Environ ' + (m < 60 ? Math.max(5, Math.round(m / 5) * 5) + ' min.' : Math.floor(m / 60) + ' h ' + ('0' + Math.round(m % 60 / 15) * 15 % 60).slice(-2) + '.');
  }
  var starting = false;
  function lobbyChanged() { Sfx.play('tap'); saveHostRoom(); renderLobby(); }
  function lobbyCard(gid) {
    if (lobbySel.mode === 'party') { var i = lobbySel.picks.indexOf(gid); if (i >= 0) lobbySel.picks.splice(i, 1); else if (lobbySel.picks.length < 30) lobbySel.picks.push(gid); }
    else lobbySel.gid = gid;
    lobbyChanged();
  }
  function lobbySheet(gid) {
    var party = lobbySel.mode === 'party', on = party && lobbySel.picks.indexOf(gid) >= 0;
    Sfx.play('tap');
    CatalogueUI.sheet(gid, { actions: [{ label: party ? (on ? 'Enlever du programme' : 'Ajouter au programme') : 'Choisir ce jeu', cls: 'big pink', fn: function () { lobbyCard(gid); } }] });
  }
  $('#party-how').onclick = function (e) { var b = e.target.closest('[data-how]'); if (b) { lobbySel.how = b.dataset.how; lobbyChanged(); } };
  $('#party-cats').onclick = function (e) {
    var b = e.target.closest('[data-cat]'); if (!b) return;
    var c = b.dataset.cat, i = lobbySel.cats.indexOf(c);
    if (!c) lobbySel.cats = []; else if (i >= 0) lobbySel.cats.splice(i, 1); else lobbySel.cats.push(c);
    if (lobbySel.cats.length === 3) lobbySel.cats = [];
    lobbyChanged();
  };
  $('#picks-list').onclick = function (e) { var b = e.target.closest('[data-unpick]'); if (b) { lobbySel.picks.splice(+b.dataset.unpick, 1); lobbyChanged(); } };
  $('#picks-clear').onclick = function () { lobbySel.picks = []; lobbyChanged(); };
  $('#picks-dice').onclick = function () {
    var n = players.length - (lobbySel.screen ? 1 : 0);
    var pool = Catalogue.visible().filter(function (g) { return !g.retired && !g.calm && !(SOLO && g.humains) && n <= g.max && lobbySel.picks.indexOf(g.id) < 0; });
    if (pool.length) { lobbySel.picks.push(pool[Math.floor(Math.random() * pool.length)].id); lobbyChanged(); }
  };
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
  $('#tile-single').onclick = function () { lobbySel.mode = 'single'; lobbyChanged(); };
  $('#game-opts').onclick = function (e) {
    var b = e.target.closest('[data-oid]'); if (!b || !lobbySel.gid) return;
    var o = lobbySel.gopts[lobbySel.gid] = lobbySel.gopts[lobbySel.gid] || {};
    o[b.dataset.oid] = b.dataset.ov; Sfx.play('tap'); saveHostRoom(); renderLobby();
  };
  $('#tile-party').onclick = function () { lobbySel.mode = 'party'; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  $('#tile-board').onclick = function () { lobbySel.mode = 'plateau'; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  $('#board-turns').onclick = function (e) { var b = e.target.closest('[data-turns]'); if (!b) return; lobbySel.mode = 'plateau'; lobbySel.turns = +b.dataset.turns; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  $('#map-row').onclick = function (e) { var b = e.target.closest('[data-map]'); if (!b) return; lobbySel.mode = 'plateau'; lobbySel.map = b.dataset.map; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  $('#tg-teams').onclick = function () { lobbySel.teams = !lobbySel.teams; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  $('#tg-screen').onclick = function () { lobbySel.screen = !lobbySel.screen; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  function teamOfLobby(pid) {
    if (lobbySel.teamOf[pid] === 0 || lobbySel.teamOf[pid] === 1) return lobbySel.teamOf[pid];
    var list = players.filter(function (p) { return !(lobbySel.screen && p.pid === 'h'); }), i = list.map(function (p) { return p.pid; }).indexOf(pid);
    return i < 0 ? 0 : i % 2;
  }
  $('#party-count').onclick = function (e) { var b = e.target.closest('[data-count]'); if (!b) return; lobbySel.mode = 'party'; lobbySel.count = +b.dataset.count; Sfx.play('tap'); saveHostRoom(); renderLobby(); };
  $('#theme-row').onclick = function (e) { var b = e.target.closest('[data-theme]'); if (!b) return; lobbySel.theme = b.dataset.theme; try { localStorage.setItem('fdp-theme', lobbySel.theme); } catch (x) {} Sfx.play('tap'); renderLobby(); };
  $('#player-list').onclick = function (e) {
    var tb = e.target.closest('[data-team]');
    if (tb) { lobbySel.teamOf[tb.dataset.team] = 1 - teamOfLobby(tb.dataset.team); Sfx.play('tap'); saveHostRoom(); renderLobby(); return; }
    var b = e.target.closest('[data-kick]'); if (!b) return;
    var p = player(b.dataset.kick);
    confirmBox('Exclure ' + (p ? p.name : 'ce joueur') + ' de la partie ?', 'Exclure', function () { Net.kick(b.dataset.kick); });
  };
  $('#btn-start').onclick = function () {
    if (!session || starting || session.phase !== 'lobby') return;
    var miss = humansReady().missing;
    if (miss.length) { confirmBox(miss.map(function (p) { return p.name; }).join(', ') + (miss.length > 1 ? ' ne sont pas prêts.' : ' n’est pas prêt·e.') + ' Lancer quand même ?', 'Lancer', launch); return; }
    launch();
  };
  // charge le code des jeux nécessaires avant de lancer
  function launch() {
    if (!session || starting || session.phase !== 'lobby') return;
    starting = true; renderLobby();
    var want = lobbySel.mode === 'single' ? Loader.need([lobbySel.gid]) : lobbySel.mode === 'party' && lobbySel.how === 'choix' ? Loader.need(lobbySel.picks) : Loader.all();
    var mine = session;
    want.then(function () { starting = false; if (session === mine && session && session.phase === 'lobby') { renderLobby(); reallyStart(); } });
  }
  function reallyStart() {
    var opts = lobbySel.mode === 'single'
      ? { mode: 'single', gid: lobbySel.gid, theme: lobbySel.theme, gopts: (function () { var o = {}; o[lobbySel.gid] = lobbySel.gopts[lobbySel.gid] || {}; return o; })() }
      : lobbySel.mode === 'plateau' ? { mode: 'plateau', count: lobbySel.turns, map: lobbySel.map, theme: lobbySel.theme }
        : lobbySel.how === 'choix' ? { mode: 'party', picks: lobbySel.picks.slice(), theme: lobbySel.theme }
          : { mode: 'party', count: lobbySel.count, cats: lobbySel.cats.slice(), theme: lobbySel.theme };
    if (opts.mode !== 'single') opts.gopts = lobbySel.gopts;
    if (lobbySel.screen && !SOLO) opts.screen = true;
    if (SOLO) opts.botLevel = soloPrefs.level;
    if (lobbySel.teams && opts.mode === 'party') { opts.teams = true; opts.teamOf = {}; players.forEach(function (p) { opts.teamOf[p.pid] = teamOfLobby(p.pid); }); }
    saveHostRoom();
    if (!session.start(opts)) toast(session.error || 'Impossible de lancer.');
  }
  $('#btn-share').onclick = function () {
    var url = location.origin + location.pathname + '?r=' + Net.code;
    if (navigator.share) navigator.share({ title: 'Fête de poche', text: 'Rejoins ma partie (code ' + Net.code + ') !', url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('Lien copié !'); }, function () { toast(url, 5000); });
    else toast(url, 5000);
  };

  /* ------------------------------ phases de jeu ------------------------------ */
  function hideOverlays() { ['#ov-intro', '#ov-podium', '#ov-final', '#ov-spect', '#ending', '#ov-rotate', '#spec-bar'].forEach(function (s) { $(s).classList.add('hidden'); }); }
  function onMeta(m) {
    var prev = meta; meta = m;
    if (m.error && m.seq !== lastErrSeq && m.phase === 'lobby') { lastErrSeq = m.seq; toast(m.error, 3500); }
    document.body.classList.toggle('screen-host', !!(m.screen && m.screen === Net.me));
    if (m.phase !== 'board') hideBoard();
    if (m.phase === 'lobby') { introKey = ''; lobbyReady = (m.ready || []).indexOf(Net.me) >= 0; unmountGame(); hideOverlays(); show('lobby'); renderLobby(); return; }
    show('game');
    var th = m.theme ? Themes.get(m.theme) : null;
    CatalogueUI.close();
    if (m.gid && !Loader.ready(m.gid)) Loader.need([m.gid]).then(function (r) { if (meta && meta.gid === m.gid) { if (r[0]) { introKey = ''; onMeta(meta); } else toast('Impossible de charger ce jeu : vérifie ta connexion, puis recharge la page.', 6000); } });
    var scr = $('#scr-game');
    if (th && scr.dataset.theme !== th.id) { scr.dataset.theme = th.id; Themes.apply(scr, th); Themes.particles(scr, th, 22); }
    $('#bar-title').textContent = m.phase === 'board' ? 'Plateau · tour ' + m.round + '/' + m.rounds : (m.gname || '') + (m.rounds > 1 ? ' · ' + m.round + '/' + m.rounds : '');
    var inGame = m.inGame.indexOf(Net.me) >= 0;
    if (m.phase === 'intro' && m.round === 1 && !(prev && prev.phase === 'intro' && prev.round === 1)) recorded = {};
    if (m.phase === 'board' && m.round === 1 && !(prev && prev.phase === 'board')) recorded = {};
    var keepIntro = m.phase === 'intro' && introKey === m.round + ':' + m.gid && !$('#ov-intro').classList.contains('hidden');
    if (!keepIntro) hideOverlays();
    if (m.phase === 'intro') { unmountGame(); if (keepIntro) updateIntro(m); else renderIntro(m); }
    else if (m.phase === 'board') { introKey = ''; unmountGame(); showBoard(); }
    else if (m.phase === 'game') {
      introKey = '';
      if (!inGame) { if (!specPid) { unmountGame(); $('#ov-spect').classList.remove('hidden'); } else renderSpecBar(); }
      else { specPid = null; ensureMounted(m.gid); }
      $('#ending').classList.toggle('hidden', !m.ending);
      checkRotate();
      if (m.ending && !(prev && prev.ending)) Sfx.play('ding');
    } else if (m.phase === 'podium') { introKey = ''; unmountGame(); recordRound(m); renderPodium(m); }
    else if (m.phase === 'final') { introKey = ''; unmountGame(); recordRound(m); recordFinal(m); renderFinal(m); }
  }
  function onSnap(m) {
    if (!meta || meta.phase !== 'game' || m.gid !== meta.gid) return;
    if (m.spec) {
      // vue spectateur : on affiche le jeu tel que le voit le joueur suivi
      if (meta.inGame.indexOf(Net.me) >= 0) return;
      if (specPid !== m.spec) { specPid = m.spec; unmountGame(); }
      $('#ov-spect').classList.add('hidden');
      renderSpecBar();
    } else if (specPid) { specPid = null; unmountGame(); $('#spec-bar').classList.add('hidden'); }
    lastSnap = m.d;
    ensureMounted(m.gid);
    if (mounted) { try { mounted.game.render(m.d, ctx); } catch (e) { console.error('render', e); } }
  }
  function renderSpecBar() {
    var bar = $('#spec-bar'); if (!specPid || !meta) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    var h = '<span class="eye">👀</span>' + avatar(specPid, 30) + '<span>' + esc(nameOf(specPid)) + '</span>';
    if ($('#spec-who')._h !== h) { $('#spec-who')._h = h; $('#spec-who').innerHTML = h; }
  }
  function specStep(d) {
    if (!meta || !meta.inGame.length) return;
    var i = meta.inGame.indexOf(specPid), to = meta.inGame[(i + d + meta.inGame.length) % meta.inGame.length];
    Net.sendInput({ _core: 'follow', to: to }); Sfx.play('tap');
  }
  $('#spec-prev').onclick = function () { specStep(-1); };
  $('#spec-next').onclick = function () { specStep(1); };
  function ensureMounted(gid) {
    if (mounted && mounted.gid === gid) return;
    unmountGame();
    var g = Core.games[gid]; if (!g) return;
    var root = $('#game-root');
    root.innerHTML = ''; root.className = 'g-' + gid + (specPid ? ' spectating' : '');
    ctx.el = root;
    mounted = { gid: gid, game: g }; Loader.style(gid);
    try { g.mount(root, ctx); } catch (e) { console.error('mount', e); }
    if (lastSnap && meta && meta.gid === gid) { try { g.render(lastSnap, ctx); } catch (e) { console.error(e); } }
  }
  function unmountGame() {
    if (!mounted) { if (!meta || meta.phase !== 'game') specPid = null; return; }
    try { mounted.game.unmount && mounted.game.unmount(); } catch (e) { console.error('unmount', e); }
    mounted = null; lastSnap = null;
    $('#game-root').innerHTML = ''; Loader.style(null);
    if (!meta || meta.phase !== 'game') specPid = null;
  }
  /* plateau */
  function boardApi() {
    return { me: Net.me, player: player, avatar: avatar, skinSVG: function (a, b, c, d) { return Skins.svg(a, b, c, d); },
      send: function (m) { Net.sendInput(m); }, sfx: function (n) { Sfx.play(n); }, vibrate: vibrate,
      nextName: function () { return meta && meta.gname; }, isScreen: function () { return !!(meta && meta.screen === Net.me); } };
  }
  function showBoard() {
    var el = $('#ov-board');
    el.classList.remove('hidden');
    if (!boardOn) { boardOn = true; BoardUI.mount(el, boardApi()); Sfx.play('whoosh'); }
  }
  function hideBoard() { if (boardOn) { BoardUI.unmount(); boardOn = false; } $('#ov-board').classList.add('hidden'); }
  function onBoard(d) { if (meta && meta.phase === 'board') { showBoard(); BoardUI.render(d); } }

  function checkRotate() {
    var need = meta && meta.orient === 'landscape' && !specPid && !rotateDismissed && matchMedia('(orientation: portrait)').matches && matchMedia('(pointer: coarse)').matches;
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
  function teamChips(m) {
    if (!m.teamOf) return '';
    return '<div class="intro-teams">' + [0, 1].map(function (t) {
      var T = Core.TEAMS[t];
      return '<span class="tm" style="--tc:' + T.c + '">' + T.ico + ' ' + Object.keys(m.teamOf).filter(function (p) { return m.teamOf[p] === t; }).map(function (p) { return avatar(p, 26); }).join('') + '</span>';
    }).join('') + '</div>';
  }
  function readyRow(m) {
    return m.inGame.map(function (pid) { var p = player(pid) || {}; var ok = p.bot || m.ready.indexOf(pid) >= 0; return avatar(pid, 34).replace('class="av', 'class="av ' + (ok ? 'yes' : 'no')); }).join('');
  }
  function renderIntro(m) {
    var g = Core.games[m.gid] || {}, fiche = Catalogue.get(m.gid) || {};
    var th = m.theme ? Themes.get(m.theme) : null;
    var ov = $('#ov-intro');
    introKey = m.round + ':' + m.gid;
    var playing = m.inGame.indexOf(Net.me) >= 0, isReady = (m.ready || []).indexOf(Net.me) >= 0;
    ov.innerHTML = '<div class="intro-card">' +
      (m.rounds > 1 ? '<p class="intro-round">' + (m.mode === 'plateau' ? 'Mini-jeu du tour ' : 'Jeu ') + m.round + ' sur ' + m.rounds + '</p>' : '') +
      (fiche.id && !fiche.hidden ? '<div class="intro-art">' + CatalogueUI.art(m.gid) + '</div>' : '<div class="intro-ico">' + (g.icon || '') + '</div>') + '<h2>' + esc(g.n || fiche.n || m.gname) + '</h2>' +
      (fiche.mode ? '<p class="intro-tag">' + esc(Catalogue.modeLabel(fiche, m.inGame.length)) + '</p>' : '') +
      (g.steps && g.steps.length ? CatalogueUI.stepsHTML(g) : '<p class="intro-desc">' + esc(g.desc || m.gdesc) + '</p>' + ((g.how || HOW[g.id]) ? '<p class="intro-how">' + esc(g.how || HOW[g.id]) + '</p>' : '')) +
      (th ? '<p class="intro-theme">' + th.emoji + ' Décor : ' + esc(th.n) + '</p>' : '') +
      teamChips(m) +
      '<div class="ready-row" id="ready-row">' + readyRow(m) + '</div>' +
      '<div class="intro-foot"><div class="intro-cd" id="intro-cd"></div>' +
      (playing ? '<button class="btn big ' + (isReady ? 'mint done' : 'pink') + ' btn-ready" id="btn-ready"' + (isReady ? ' disabled' : '') + '>' + (isReady ? 'Prêt·e ✓' : 'Prêt ! 👍') + '</button>' : '<p class="next">Tu regardes cette manche.</p>') +
      (Net.isHost ? '<button class="btn small ghost" id="btn-skip-intro">Commencer sans attendre</button>' : '') + '</div></div>';
    ov.classList.remove('hidden');
    countdown($('#intro-cd'), m.left, function (l) { if (l > 0 && l <= 3) Sfx.play('tick'); if (l === 0) Sfx.play('go'); });
    var sk = $('#btn-skip-intro'); if (sk) sk.onclick = function () { if (session) session.next(); };
    var rb = $('#btn-ready'); if (rb) rb.onclick = function () { Net.sendInput({ _core: 'ready' }); rb.disabled = true; rb.className = 'btn big mint done btn-ready'; rb.textContent = 'Prêt·e ✓'; Sfx.play('play'); vibrate(20); };
    Sfx.play('whoosh');
  }
  function updateIntro(m) {
    var r = $('#ready-row'); if (r) { var h = readyRow(m); if (r._h !== h) { r._h = h; r.innerHTML = h; } }
    countdown($('#intro-cd'), m.left, function (l) { if (l > 0 && l <= 3) Sfx.play('tick'); if (l === 0) Sfx.play('go'); });
  }
  // commandes résumées pour l'écran d'intro (si le jeu ne fournit pas def.how)
  var HOW = {
    arene: '👆 Glisse pour bouger · bouton « Élan » pour pousser', ballons: '👆 Tape les ballons', boules: '👆 Glisse pour bouger · « Lancer » tire devant toi',
    cards: '👆 Touche une carte pour la poser · « Piocher » si tu ne peux pas jouer', chevaux: '🎲 Lance le dé puis touche le cheval à avancer',
    fragile: '👆 Glisse pour bouger · « Saut » pour franchir un trou', kart: '📱 Paysage · boutons à gauche pour tourner, à droite dérapage et objet',
    memoire: '👆 Regarde, puis touche les couleurs dans l’ordre', meteores: '👆 Glisse pour esquiver · « Choc » pour bousculer',
    monstre: '👆 Glisse pour bouger · boutons de pouvoir en bas', parcours: '👆 Joystick à gauche · « Sauter » et « Pousser » à droite',
    patate: '👆 Touche un joueur pour lui lancer la patate', peche: '👆 Glisse le doigt pour déplacer ton panier', pouces: '👆 Tape vite pour courir · glisse vers le haut pour sauter',
    reflex: '👆 Tape dès que « TAPE ! » apparaît', trainees: '👆 Boutons ou glisse pour tourner', tresor: '👆 Glisse n’importe où pour te déplacer'
  };
  var MEDALS = ['🥇', '🥈', '🥉'];
  function nameOf(pid) { var p = player(pid); return p ? p.name : '(parti)'; }
  function teamBars(m, plus) {
    if (!m.teamScores) return '';
    var lead = m.teamScores[0] === m.teamScores[1] ? -1 : (m.teamScores[0] > m.teamScores[1] ? 0 : 1);
    return '<div class="team-bars">' + [0, 1].map(function (t) {
      var T = Core.TEAMS[t];
      return '<div class="tb' + (lead === t ? ' lead' : '') + '" style="--tc:' + T.c + '"><span>' + T.ico + ' ' + esc(T.n) + '</span><b>' + m.teamScores[t] + '</b>' + (plus && plus[t] ? '<em>+' + plus[t] + '</em>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function starsHTML(n, max) { var h = ''; for (var i = 0; i < (max || 3); i++) h += '<i class="' + (i < n ? 'on' : '') + '" style="--d:' + (0.3 + i * 0.25) + 's">★</i>'; return '<div class="co-stars" role="img" aria-label="' + n + ' étoiles sur ' + (max || 3) + '">' + h + '</div>'; }
  // résultat d'un jeu coopératif : une réussite commune, pas de classement
  function coopHTML(r, pids) {
    var c = r.coop;
    return '<div class="coop-res ' + (c.win ? 'win' : 'lose') + '"><p class="co-t">' + (c.win ? 'Mission réussie !' : 'Raté… mais ensemble !') + '</p>' + starsHTML(c.stars) +
      (c.label ? '<p class="co-l">' + esc(c.label) + '</p>' : '') +
      '<div class="co-team">' + pids.map(function (p) { return avatar(p, 40); }).join('') + '</div>' +
      (c.lines.length ? '<dl>' + c.lines.map(function (l) { return '<div><dt>' + esc(l[0]) + '</dt><dd>' + esc(l[1]) + '</dd></div>'; }).join('') + '</dl>' : '') + '</div>';
  }
  function rankOf(r, pid) { return r.ranks && r.ranks[pid] !== undefined ? r.ranks[pid] : r.ranking.indexOf(pid); }
  function boardOrder(b) { return Object.keys(b.pl).sort(function (x, y) { return (b.pl[y].s - b.pl[x].s) || (b.pl[y].c - b.pl[x].c); }); }
  function renderPodium(m) {
    var r = m.lastResult || { ranking: [], points: {} };
    var totals = Object.keys(m.scores).sort(function (a, b) { return m.scores[b] - m.scores[a]; });
    var max = Math.max.apply(null, totals.map(function (p) { return m.scores[p]; }).concat([1]));
    var ov = $('#ov-podium'), b = m.board;
    var general;
    if (b) {
      general = '<h3>Classement du plateau</h3><ol class="res">' + boardOrder(b).map(function (pid, i) {
        return '<li style="--d:' + (0.4 + i * 0.08) + 's"><span class="rk">' + (i + 1) + '</span>' + avatar(pid, 30) + '<span class="nm">' + esc(nameOf(pid)) + '</span><b>⭐ ' + b.pl[pid].s + '</b>&nbsp;<b>🪙 ' + b.pl[pid].c + '</b></li>';
      }).join('') + '</ol>';
    } else {
      general = (m.teamScores ? '<h3>Équipes</h3>' + teamBars(m, r.teamPts) : '') + '<h3>Classement général</h3><div class="bars">' + totals.map(function (pid, i) {
        var from = (prevScores[pid] || 0) / max * 100, to = m.scores[pid] / max * 100;
        return '<div class="bar" style="--pc:' + esc((player(pid) || {}).color || '#888') + '">' + avatar(pid, 28) + '<span class="bn">' + esc(nameOf(pid)) + '</span><div class="track"><i style="width:' + from + '%" data-to="' + to + '"></i></div><b>' + m.scores[pid] + '</b></div>';
      }).join('') + '</div>';
    }
    ov.innerHTML = '<div class="podium-card">' +
      '<p class="intro-round">' + (b ? 'Tour ' : 'Jeu ') + m.round + ' sur ' + m.rounds + ' terminé</p><h2>' + esc(r.gname) + '</h2>' +
      (r.skipped ? '<p class="next">Jeu passé : aucun point.</p>' : '') + (r.coop ? coopHTML(r, r.ranking) + (b ? '' : '<p class="co-pts">+' + (r.points[r.ranking[0]] || 0) + ' points pour chacun</p>') : '<ol class="res">' + (r.skipped ? [] : r.ranking).map(function (pid, i) {
        var gain = b && r.coins ? '<b class="coin-plus">+' + (r.coins[pid] || 0) + ' 🪙</b>' : '<b class="plus">+' + r.points[pid] + '</b>';
        return '<li style="--d:' + (i * 0.12) + 's">' + '<span class="rk">' + (MEDALS[rankOf(r, pid)] || (rankOf(r, pid) + 1)) + '</span>' + avatar(pid, 38) + '<span class="nm">' + esc(nameOf(pid)) + '</span>' + gain + '</li>';
      }).join('') + '</ol>') + general +
      '<p class="next">' + (b ? 'Retour au plateau dans ' : 'Jeu suivant dans ') + '<b id="pod-cd"></b> s</p>' +
      (Net.isHost ? '<button class="btn sun" id="btn-next">Suivant →</button>' : '') + '</div>';
    ov.classList.remove('hidden');
    requestAnimationFrame(function () { setTimeout(function () { ov.querySelectorAll('.track i').forEach(function (i) { i.style.width = i.dataset.to + '%'; }); }, 300); });
    prevScores = Object.assign({}, m.scores);
    countdown($('#pod-cd'), m.left);
    var nb = $('#btn-next'); if (nb) nb.onclick = function () { if (session) session.next(); };
    var mine = r.coop ? (r.coop.win ? 0 : 1) : r.skipped ? 1 : rankOf(r, Net.me);
    Sfx.play(mine === 0 ? 'win' : 'ding');
    if (mine === 0) confetti(ov);
  }
  function recapHTML(m) {
    var h = m.history || []; if (h.length < 2) return '';
    return '<h3>Le film de la soirée</h3><ol class="recap">' + h.map(function (x) {
      var g = Catalogue.get(x.gid) || Core.games[x.gid] || { n: x.gid };
      return '<li>' + CatalogueUI.art(x.gid) + '<span>' + esc(g.n) + '</span>' + (x.skipped ? '<em>passé</em>' : x.coop ? '<em class="st">' + '★★★'.slice(0, x.coop.stars) + '<s>' + '★★★'.slice(x.coop.stars) + '</s></em>' : '<em>' + x.first.slice(0, 3).map(function (p) { return avatar(p, 26); }).join('') + '</em>') + '</li>';
    }).join('') + '</ol>';
  }
  function renderFinal(m) {
    prevScores = {};
    var b = m.board && m.final ? m.board : null, r = m.lastResult || { ranking: [], points: {} };
    var single = m.mode === 'single', T = m.coopTot, h = m.history || [];
    var allCoop = !b && h.length > 0 && h.every(function (x) { return x.coop || x.skipped; }) && !!T;
    var totals = b ? m.final.ranking.slice() : single ? r.ranking.slice() : Object.keys(m.scores).sort(function (a, c) { return m.scores[c] - m.scores[a]; });
    var place = {}; // ex æquo : même marche
    totals.forEach(function (pid, i) { var pv = totals[i - 1]; place[pid] = b || !i ? i : single ? rankOf(r, pid) : m.scores[pid] === m.scores[pv] ? place[pv] : i; });
    var ov = $('#ov-final');
    var label = function (pid) { return b && b.pl[pid] ? '<b class="stars">⭐ ' + b.pl[pid].s + '</b><b>🪙 ' + b.pl[pid].c + '</b>' : '<b>' + m.scores[pid] + ' pts</b>'; };
    var head = '';
    if (b) {
      head = '<p class="intro-round">Étoiles bonus</p><ul class="bonus-list">' + m.final.bonus.map(function (x, i) {
        return '<li style="--d:' + (0.2 + i * 0.35) + 's"><span class="bi">' + x.ico + '</span><span class="bt">' + esc(x.n) + '<small>' + (x.pids.length ? '+1 ⭐ pour ' + x.pids.map(nameOf).map(esc).join(', ') : 'Personne') + '</small></span><span class="bw">' + x.pids.slice(0, 3).map(function (p) { return avatar(p, 30); }).join('') + '</span></li>';
      }).join('') + '</ul>';
    } else if (m.teamScores) {
      var w = m.teamScores[0] === m.teamScores[1] ? -1 : (m.teamScores[0] > m.teamScores[1] ? 0 : 1);
      head = '<p class="intro-round">' + (w < 0 ? 'Égalité parfaite !' : Core.TEAMS[w].ico + ' ' + esc(Core.TEAMS[w].n) + ' gagne !') + '</p>' + teamBars(m);
    }
    var skippedOnly = h.length && h.every(function (x) { return x.skipped; });
    var body;
    if (skippedOnly) body = '<p class="next">Jeu passé : aucun résultat.</p>';
    else if (allCoop && single) body = coopHTML(r, totals);
    else if (allCoop) body = '<div class="coop-res win"><p class="co-t">' + T.stars + ' étoiles sur ' + T.max + '</p><p class="co-l">' + (T.stars >= T.max * 0.8 ? 'Équipe de légende.' : T.stars >= T.max * 0.5 ? 'Belle équipe !' : 'Vous y étiez presque. On remet ça ?') + '</p><div class="co-team">' + totals.map(function (p) { return avatar(p, 48); }).join('') + '</div></div>';
    else {
      body = '<div class="steps fest">' + [totals[1], totals[0], totals[2]].map(function (pid, i) {
        if (!pid) return '<div class="step empty"></div>';
        var slot = [2, 1, 3][i];
        return '<div class="step s' + slot + '" style="--pc:' + esc((player(pid) || {}).color || '#888') + '"><div class="who">' + (slot === 1 ? '<span class="crown">👑</span>' : '') + avatar(pid, slot === 1 ? 74 : 58) + '<span>' + esc(nameOf(pid)) + '</span>' + label(pid) + '</div><div class="block">' + (place[pid] + 1) + '</div></div>';
      }).join('') + '</div>' +
      '<ol class="rest">' + totals.slice(3).map(function (pid) { return '<li><i>' + (place[pid] + 1) + '</i>' + avatar(pid, 28) + '<span>' + esc(nameOf(pid)) + '</span>' + label(pid) + '</li>'; }).join('') + '</ol>' +
      (T && !single ? '<p class="co-sum">🤝 Missions d’équipe : <b>' + T.stars + '/' + T.max + ' étoiles</b>, partagées par tous.</p>' : '');
    }
    ov.innerHTML = '<div class="final-card"><h2>' + (single ? esc(m.gname) : b ? 'Fin du plateau !' : 'Fin de la soirée !') + '</h2>' + head + body + recapHTML(m) +
      (Net.isHost ? '<div class="final-btns"><button class="btn big pink" id="btn-replay">Rejouer</button><button class="btn sun" id="btn-lobby">' + (single ? 'Changer de jeu' : 'Retour au salon') + '</button></div>'
        : '<p class="next">L’hôte va relancer une partie…</p>') + '</div>';
    ov.classList.remove('hidden');
    var happy = !skippedOnly && !(allCoop && single && !r.coop.win);
    if (happy) { confetti(ov); if (!single || !allCoop) setTimeout(function () { if (meta && meta.seq === m.seq) confetti(ov); }, 1600); }
    Sfx.play(skippedOnly ? 'ding' : allCoop ? (happy ? 'fanfare' : 'bad') : place[Net.me] === 0 ? 'fanfare' : 'win');
    var rp = $('#btn-replay'); if (rp) rp.onclick = function () { rp.disabled = true; if (session && session.phase === 'final') session.replay(); };
    var lb = $('#btn-lobby'); if (lb) lb.onclick = function () { if (session) session.toLobby(); };
  }
  /* trophées : une seule fois par manche / par partie */
  function recordRound(m) {
    var r = m.lastResult; if (!r || !window.Trophees || DEV) return; // le mode test (robots) ne compte pas
    var key = 'r' + r.round + ':' + r.gid;
    if (recorded[key]) return; recorded[key] = 1;
    if (r.skipped || r.ranking.indexOf(Net.me) < 0) return;
    var rank = r.coop ? (r.coop.win ? 0 : 9) : rankOf(r, Net.me);
    showUnlocks(Trophees.recordRound({ gid: r.gid, rank: rank, n: r.ranking.length, mode: m.mode }));
  }
  function recordFinal(m) {
    if (!window.Trophees || DEV || recorded.final || m.mode === 'single') return;
    recorded.final = 1;
    if ((m.history || []).every(function (x) { return x.skipped; })) return;
    var rank, extra = {};
    if (m.board && m.final) { rank = m.final.ranking.indexOf(Net.me); extra.stars = m.board.pl[Net.me] ? m.board.pl[Net.me].s : 0; }
    else rank = Object.keys(m.scores).sort(function (a, c) { return m.scores[c] - m.scores[a]; }).indexOf(Net.me);
    if (rank < 0) return;
    var team = !!m.teamScores, my = m.teamOf ? m.teamOf[Net.me] : -1;
    showUnlocks(Trophees.recordFinal({ mode: m.mode, rank: rank, stars: extra.stars || 0, team: team, teamWon: team && my >= 0 && m.teamScores[my] > m.teamScores[1 - my] }));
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
    else el.textContent = Net.mode === 'local' ? (SOLO ? 'solo' : 'DEV') : (Net.mode === 'host' ? 'hôte' : '');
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
  renderHomeCat();
  if (!profile.name) $('#profile-box').classList.add('new');
  var theme, devOpts = {}, devList = function (k) { return (params.get(k) || '').split(',').filter(Boolean); };
  if (DEV) {
    document.body.classList.add('dev');
    var bots = Math.max(1, Math.min(7, parseInt(params.get('bots') || '3', 10) || 3));
    if (!profile.name) profile.name = 'Toi';
    Net.local(bots, profile, { autoHost: params.get('auto') === '1' });
    players = Net.players();
    session = Core.createSession({ sendTo: Net.sendTo, broadcast: Net.broadcast });
    session.setPlayers(players);
    startTicker();
    theme = params.get('theme') || 'random';
    // &opt_circuit=huit : option du jeu ; &cats=chaos,ensemble ou &picks=golf,intrus : soirée
    params.forEach(function (v, k) { if (k.indexOf('opt_') === 0) devOpts[k.slice(4)] = v; });
    (DEV === 'party' || DEV === 'plateau' || DEV === 'lobby' ? Loader.all() : Loader.need([DEV])).then(devStart);
  }
  function devStart() {
    if (DEV === 'party') session.start({ mode: 'party', count: +params.get('count') || 0, cats: devList('cats'), picks: devList('picks'), theme: theme, teams: params.get('teams') === '1', screen: params.get('screen') === '1' });
    else if (DEV === 'plateau') session.start({ mode: 'plateau', count: +params.get('turns') || 5, map: params.get('map') || 'random', theme: theme, screen: params.get('screen') === '1' });
    else if (DEV !== 'lobby') {
      if (!Core.games[DEV]) { show('lobby'); renderLobby(); toast('Jeu inconnu : ' + DEV); }
      else { var go = {}; go[DEV] = devOpts; session.start({ mode: 'single', gid: DEV, theme: theme, gopts: go, botLevel: params.get('level') || undefined, screen: params.get('screen') === '1' }); }
    }
  }
  if (!DEV) {
    // reprise après rechargement de la page
    var room = null;
    try { room = JSON.parse(sessionStorage.getItem('fdp-room') || 'null'); } catch (e) {}
    var hroom = null;
    try { hroom = JSON.parse(sessionStorage.getItem('fdp-host') || 'null'); } catch (e) {}
    if (hroom && profile.name && hroom.name === profile.name && Net.validCode(hroom.code) && Date.now() - hroom.t < 30 * 60 * 1000 && typeof Peer === 'function') {
      if (hroom.sel) { ['mode', 'count', 'how', 'cats', 'picks', 'gid', 'theme', 'turns', 'map', 'teams', 'screen'].forEach(function (k) { if (hroom.sel[k] !== undefined) lobbySel[k] = hroom.sel[k]; }); lobbySel.gopts = hroom.sel.gopts || {}; }
      banner('Reprise de la partie ' + hroom.code + '…');
      startHost(hroom.code);
    } else if (room && profile.name && (!inviteCode || inviteCode === room.code) && room.name === profile.name) doJoin(room.code);
    show('home');
    // le code des jeux arrive en arrière-plan, une fois l'accueil affiché
    var later = function () { Loader.all().then(function () { if (current === 'lobby') renderLobby(); }); };
    if (window.requestIdleCallback) requestIdleCallback(later, { timeout: 2500 }); else setTimeout(later, 1200);
  }
  if (typeof Peer !== 'function' && !DEV) toast('Bibliothèque réseau non chargée : vérifie ta connexion.', 5000);
  window.FDP = { tone: Sfx.tone, Sfx: Sfx, session: function () { return session; }, ctx: ctx, meta: function () { return meta; } };
})();
