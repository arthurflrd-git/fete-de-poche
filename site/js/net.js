/* Fête de poche — couche réseau (PeerJS / WebRTC, hôte autoritaire)
 * ----------------------------------------------------------------------------
 * L'hôte crée un Peer d'identifiant 'fdp-' + CODE (4 lettres sans ambiguïté).
 * Les clients s'y connectent (DataConnection fiable, sérialisation JSON).
 * L'hôte est aussi un joueur (pid 'h') : ses propres messages passent en boucle
 * locale, sans réseau. Les joueurs clients ont des pid 'p1', 'p2'… ; les robots
 * du mode dev ont des pid 'b1', 'b2'….
 *
 * API
 *   Net.host(onReady(code), profile)   crée une partie. profile = {name,color,skin}
 *   Net.join(code, name, color, skin) rejoint une partie (le statut arrive via onStatus)
 *   Net.local(nBots, profile, opts)    mode sans réseau (solo / dev) : hôte + N robots locaux
 *   Net.setBots(n)                     (local) change le nombre de robots
 *   Net.onPlayers(fn(list))            liste des joueurs [{pid,name,color,skin,connected,ping,bot,host}]
 *   Net.onMessage(fn(msg))             messages hôte → moi (sur l'hôte : boucle locale)
 *   Net.onInput(fn(pid, msg))          (hôte) entrées reçues des joueurs, y compris l'hôte lui-même
 *   Net.onStatus(fn({type,text}))      'ready' | 'joined' | 'error' | 'reconnecting' | 'hostLost' | 'kicked'
 *   Net.sendInput(msg)                 client → hôte (sur l'hôte : appelle directement onInput('h', msg))
 *   Net.sendTo(pid, msg, droppable)    (hôte) message à un joueur ; droppable = peut être sauté si le canal sature
 *   Net.broadcast(msg, droppable)      (hôte) message à tous (hôte compris)
 *   Net.kick(pid)                      (hôte) exclut un joueur
 *   Net.leave()                        quitte / ferme la partie
 *   Net.hostNow()                      heure estimée de l'hôte (ms, base Date.now) grâce au ping ; sur l'hôte = Date.now()
 *   ?lag=120                           (dev) retarde chaque envoi de 120 ms ± 40 (ordre conservé)
 *   Net.players()                      liste courante ; Net.me (pid) ; Net.code ; Net.isHost ; Net.ping (ms)
 *
 * Fiabilité : tout passe par des canaux fiables ; l'état (~20 Hz, envoyé par core.js)
 * est marqué « droppable » et sauté si le tampon d'envoi déborde (le plus récent gagne).
 * Ping toutes les 1,5 s ; un joueur muet depuis 6 s est marqué déconnecté.
 * Reconnexion : un joueur qui revient avec le même pseudo reprend sa place
 * (même jeton local → immédiat, sinon seulement si l'ancien est déconnecté).
 */
(function (global) {
  'use strict';
  var LETTERS = 'ABCDEFGHJKMNPRSTUVWXYZ'; // sans I, L, O, Q
  var PREFIX = 'fdp-';
  var MAX_PLAYERS = 8;
  var PEER_OPTS = {
    debug: 1,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
      ]
    }
  };

  var h = { players: [], message: [], input: [], status: [] };
  function emit(kind) { var a = Array.prototype.slice.call(arguments, 1); h[kind].forEach(function (f) { try { f.apply(null, a); } catch (e) { console.error(e); } }); }

  var Net = {
    me: null, code: null, isHost: false, ping: 0, mode: null,
    onPlayers: function (f) { h.players.push(f); },
    onMessage: function (f) { h.message.push(f); },
    onInput: function (f) { h.input.push(f); },
    onStatus: function (f) { h.status.push(f); },
    players: function () { return roster.map(publicP); },
    normalizeCode: function (s) { return String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); },
    validCode: function (s) { return /^[A-Z]{4}$/.test(s) && s.split('').every(function (c) { return LETTERS.indexOf(c) >= 0; }); }
  };

  var peer = null, roster = [], conns = {}, hostConn = null, nextPid = 1;
  var timers = [], closing = false, joinInfo = null, lastHostMsg = 0, reconnectTries = 0;

  function version() { return (global.Catalogue && global.Catalogue.VERSION) || ''; }
  function randCode() { var s = ''; for (var i = 0; i < 4; i++) s += LETTERS[Math.floor(Math.random() * LETTERS.length)]; return s; }
  // chapeau (cosmétique débloqué localement) : simple identifiant court, les inconnus sont ignorés au dessin
  function cleanHat(h) { return typeof h === 'string' && /^[a-z-]{1,16}$/.test(h) ? h : ''; }
  function publicP(p) { return { pid: p.pid, name: p.name, color: p.color, skin: p.skin, hat: p.hat || '', connected: p.connected, ping: p.ping, bot: !!p.bot, host: !!p.host }; }
  function every(ms, f) { var id = setInterval(f, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearInterval); timers = []; }
  function status(type, text, extra) { var o = { type: type, text: text || '' }; if (extra) for (var k in extra) o[k] = extra[k]; emit('status', o); }
  function rosterChanged() {
    var list = Net.players();
    emit('players', list);
    if (Net.mode === 'host') for (var pid in conns) rawSend(conns[pid], { t: 'roster', list: list });
  }
  // ?lag=120 (outil de dev) : retarde chaque envoi de ~120 ms ± 1/3 de gigue, en gardant l'ordre (canal fiable)
  var LAG = (function () {
    try { var v = parseInt(new URLSearchParams(global.location.search).get('lag'), 10); return v > 0 ? Math.min(v, 2000) : 0; } catch (e) { return 0; }
  })();
  function rawSend(conn, obj, droppable) {
    if (!conn || !conn.open) return false;
    try {
      if (droppable && conn.dataChannel && conn.dataChannel.bufferedAmount > 65536) return false;
      if (LAG) {
        var now = Date.now(), at = Math.max(conn._lagAt || 0, now + LAG + (Math.random() * 2 - 1) * LAG / 3);
        conn._lagAt = at;
        /* file d'attente par connexion : l'ordre d'envoi est toujours conservé */
        var q = conn._lagQ || (conn._lagQ = []);
        q.push({ at: at, o: obj });
        if (q.length === 1) (function flush() {
          var t = Date.now();
          while (q.length && q[0].at <= t) { var m = q.shift(); try { if (conn.open) conn.send(m.o); } catch (e) {} }
          if (q.length) setTimeout(flush, Math.max(0, q[0].at - t));
        })();
        return true;
      }
      conn.send(obj); return true;
    } catch (e) { console.warn('send', e); return false; }
  }
  function peerErrorText(err) {
    switch (err && err.type) {
      case 'peer-unavailable': return 'Aucune partie avec ce code. Vérifie les 4 lettres (ou l\u2019hôte a quitté).';
      case 'network': case 'socket-error': case 'socket-closed': case 'server-error':
        return 'Problème de réseau : impossible de joindre le serveur de mise en relation. Vérifie ta connexion et réessaie.';
      case 'browser-incompatible': return 'Ce navigateur ne gère pas le jeu en réseau (WebRTC). Essaie Safari, Chrome ou Firefox à jour.';
      case 'webrtc': return 'La connexion directe entre appareils a échoué. Essayez le même Wi\u2011Fi pour tous les téléphones (ou partagez la connexion d\u2019un téléphone).';
      case 'unavailable-id': return 'Ce code est déjà pris.';
      default: return 'Erreur réseau inattendue' + (err && err.type ? ' (' + err.type + ')' : '') + '.';
    }
  }
  function needPeerJS() {
    if (typeof global.Peer !== 'function') { status('error', 'Impossible de charger la bibliothèque réseau. Vérifie ta connexion Internet.'); return false; }
    return true;
  }

  /* ------------------------------ HÔTE ------------------------------ */
  // wantCode (facultatif) : recréer la partie avec ce code (rechargement de la page de l'hôte).
  // L'ancien identifiant peut rester réservé quelques secondes sur le serveur : on réessaie, puis on tire un nouveau code.
  Net.host = function (onReady, profile, _tries, wantCode) {
    if (!needPeerJS()) return;
    _tries = _tries || 0;
    Net.leave(true);
    closing = false;
    Net.mode = 'host'; Net.isHost = true; Net.me = 'h';
    var code = wantCode && Net.validCode(wantCode) ? wantCode : randCode();
    var p = new global.Peer(PREFIX + code, PEER_OPTS);
    peer = p;
    p.on('open', function () {
      if (peer !== p) return;
      Net.code = code;
      roster = [{ pid: 'h', name: profile.name, color: profile.color, skin: profile.skin, hat: cleanHat(profile.hat), connected: true, ping: 0, host: true }];
      rosterChanged();
      status('ready', '', { code: code });
      if (onReady) onReady(code);
      every(1000, hostHeartbeat);
    });
    p.on('connection', function (conn) { hostAccept(conn); });
    p.on('disconnected', function () {
      // perte du serveur de signalisation : les connexions existantes restent valides
      if (!closing && peer === p && !p.destroyed) setTimeout(function () { try { if (!p.destroyed) p.reconnect(); } catch (e) {} }, 1500);
    });
    p.on('error', function (err) {
      if (peer !== p) return;
      if (err.type === 'unavailable-id') {
        try { p.destroy(); } catch (e) {}
        if (wantCode && _tries < 8) { status('reclaiming', 'Reprise de la partie ' + wantCode + '…'); setTimeout(function () { if (peer === p) Net.host(onReady, profile, _tries + 1, wantCode); }, 2000); return; }
        if (_tries < 13) { Net.host(onReady, profile, _tries + 1); return; }
      }
      if (err.type === 'peer-unavailable') return; // sans objet pour l'hôte
      status('error', peerErrorText(err));
    });
  };

  function hostAccept(conn) {
    var pid = null;
    conn.on('data', function (m) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'hello') {
        var res = hostHello(conn, m);
        if (res.deny) { rawSend(conn, { t: 'deny', reason: res.deny }); setTimeout(function () { try { conn.close(); } catch (e) {} }, 500); return; }
        pid = res.pid; return;
      }
      if (!pid || conns[pid] !== conn) return;
      var p = byPid(pid); if (p) p.lastSeen = Date.now();
      if (m.t === 'ping') {
        rawSend(conn, { t: 'pong', ts: m.ts, ht: Date.now() });
        if (p && typeof m.rtt === 'number' && Math.abs(p.ping - m.rtt) > 3) { p.ping = Math.round(m.rtt); rosterChanged(); }
      } else if (m.t === 'i') emit('input', pid, m.d);
      else if (m.t === 'bye') hostDrop(pid);
    });
    conn.on('close', function () { if (pid && conns[pid] === conn) hostDrop(pid); });
    conn.on('error', function (e) { console.warn('conn error', e); });
  }
  function byPid(pid) { for (var i = 0; i < roster.length; i++) if (roster[i].pid === pid) return roster[i]; return null; }
  // deux joueurs n'ont jamais la même couleur (8 couleurs, 8 places) : la couleur demandée si elle est libre, sinon la première libre
  function freeColor(want, me) {
    var used = roster.filter(function (p) { return p !== me; }).map(function (p) { return p.color; });
    if (COLORS.indexOf(want) >= 0 && used.indexOf(want) < 0) return want;
    return COLORS.filter(function (c) { return used.indexOf(c) < 0; })[0] || COLORS[0];
  }
  function hostHello(conn, m) {
    var name = String(m.name || '').trim().slice(0, 14) || 'Joueur';
    var low = name.toLowerCase();
    var same = roster.filter(function (p) { return p.name.toLowerCase() === low; })[0];
    var p;
    if (same) {
      if (same.host) return { deny: 'Ce pseudo est celui de l\u2019hôte. Choisis-en un autre.' };
      if (same.connected && same.token !== m.token) return { deny: 'Ce pseudo est déjà utilisé dans la partie. Choisis-en un autre.' };
      p = same; // reprise de place
      if (conns[p.pid] && conns[p.pid] !== conn) { try { conns[p.pid].close(); } catch (e) {} }
    } else {
      if (roster.length >= MAX_PLAYERS) return { deny: 'La partie est complète (8 joueurs maximum).' };
      p = { pid: 'p' + (nextPid++), name: name, ping: 0 };
      roster.push(p);
    }
    p.color = freeColor(p.color && m.color === p.want ? p.color : m.color, p); p.want = m.color; p.skin = m.skin; p.hat = cleanHat(m.hat); p.token = m.token; p.connected = true; p.lastSeen = Date.now();
    conns[p.pid] = conn;
    rawSend(conn, { t: 'welcome', pid: p.pid, code: Net.code, v: version() });
    if ((m.v || '') !== version()) status('version');
    rosterChanged();
    return { pid: p.pid };
  }
  function hostDrop(pid) {
    var p = byPid(pid); if (!p || !p.connected) return;
    p.connected = false;
    var c = conns[pid]; delete conns[pid];
    try { c && c.close(); } catch (e) {}
    rosterChanged();
  }
  function hostHeartbeat() {
    var now = Date.now();
    roster.forEach(function (p) { if (!p.host && !p.bot && p.connected && now - (p.lastSeen || 0) > 6000) hostDrop(p.pid); });
  }

  Net.sendTo = function (pid, msg, droppable) {
    if (pid === Net.me) { emit('message', msg); return; }
    if (Net.mode === 'host') rawSend(conns[pid], { t: 'm', d: msg }, droppable);
  };
  Net.broadcast = function (msg, droppable) {
    for (var pid in conns) rawSend(conns[pid], { t: 'm', d: msg }, droppable);
    emit('message', msg);
  };
  Net.kick = function (pid) {
    if (Net.mode === 'host' || Net.mode === 'local') {
      if (pid === 'h') return;
      var c = conns[pid];
      if (c) { rawSend(c, { t: 'kick' }); setTimeout(function () { try { c.close(); } catch (e) {} }, 300); }
      delete conns[pid];
      roster = roster.filter(function (p) { return p.pid !== pid; });
      rosterChanged();
    }
  };

  /* ------------------------------ CLIENT ------------------------------ */
  function token() {
    try {
      var t = localStorage.getItem('fdp-token');
      if (!t) { t = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('fdp-token', t); }
      return t;
    } catch (e) { return 'tok' + Math.random(); }
  }
  Net.join = function (code, name, color, skin, hat) {
    if (!needPeerJS()) return;
    Net.leave(true);
    closing = false;
    code = Net.normalizeCode(code);
    Net.mode = 'client'; Net.isHost = false; Net.code = code; Net.me = null;
    joinInfo = { code: code, name: name, color: color, skin: skin, hat: hat || '' };
    reconnectTries = 0; maxTries = 4; clockOff = 0; clockRtt = Infinity; clockAt = 0; joinTries = 0;
    openClient();
  };
  // Première connexion : si rien n'aboutit en 9 s (mise en relation muette, message perdu), on repart de zéro, deux fois au plus.
  var JOIN_MS = 9000, JOIN_TRIES = 3, joinTries = 0, joinTimer = null;
  function openClient() {
    var p = new global.Peer(PEER_OPTS);
    peer = p; joinTries++;
    clearTimeout(joinTimer);
    joinTimer = setTimeout(function () {
      if (peer !== p || closing || Net.me) return;
      if (joinTries < JOIN_TRIES) {
        status('reconnecting', 'Connexion difficile… nouvel essai (' + (joinTries + 1) + '/' + JOIN_TRIES + ')');
        hostConn = null; peer = null; try { p.destroy(); } catch (e) {}
        openClient(); return;
      }
      status('error', 'Impossible de se connecter à l\u2019hôte. Essayez le même Wi\u2011Fi pour tous (les réseaux 4G/5G ou publics bloquent parfois la connexion directe), puis réessayez.'); Net.leave(true);
    }, JOIN_MS);
    p.on('open', function () { if (peer === p) clientConnect(); });
    p.on('disconnected', function () { if (!closing && peer === p && !p.destroyed) setTimeout(function () { try { if (!p.destroyed) p.reconnect(); } catch (e) {} }, 1500); });
    p.on('error', function (err) {
      if (peer !== p) return;
      if (err.type === 'peer-unavailable') {
        if (Net.me) {
          // pendant une reprise (hôte qui recharge), l'identifiant peut être absent quelques secondes
          if (maxTries > 4 && reconnectTries < maxTries) { retryReconnect(); return; }
          hostGone('La partie est terminée : l\u2019hôte a quitté.');
        }
        else { status('error', peerErrorText(err)); Net.leave(true); }
        return;
      }
      if (err.type === 'network' && (Net.me || joinTries < JOIN_TRIES)) return; // les nouvelles tentatives s'en chargent
      status('error', peerErrorText(err));
      if (!Net.me) Net.leave(true);
    });
  }
  function clientConnect() {
    var conn = peer.connect(PREFIX + joinInfo.code, { reliable: true, serialization: 'json' });
    hostConn = conn;
    var opened = false;
    var to = setTimeout(function () {
      if (!opened && hostConn === conn && !closing) {
        try { conn.close(); } catch (e) {}
        if (Net.me) retryReconnect(); // première connexion : voir openClient
      }
    }, 12000);
    conn.on('open', function () {
      opened = true; clearTimeout(to);
      lastHostMsg = Date.now();
      rawSend(conn, { t: 'hello', name: joinInfo.name, color: joinInfo.color, skin: joinInfo.skin, hat: joinInfo.hat, token: token(), v: version() });
    });
    conn.on('data', function (m) {
      if (hostConn !== conn || !m) return;
      lastHostMsg = Date.now();
      switch (m.t) {
        case 'welcome':
          var first = !Net.me;
          Net.me = m.pid; reconnectTries = 0; maxTries = 4;
          try { sessionStorage.setItem('fdp-room', JSON.stringify({ code: joinInfo.code, name: joinInfo.name })); } catch (e) {}
          status('joined', first ? '' : 'Reconnecté !', { code: joinInfo.code, pid: m.pid, rejoin: !first });
          if ((m.v || '') !== version()) status('version');
          if (first) { clearTimers(); every(1500, clientPing); clientPing(); }
          break;
        case 'roster': roster = m.list; emit('players', m.list.slice()); break;
        case 'pong': onPong(m); break;
        case 'm': emit('message', m.d); break;
        case 'deny': status('error', m.reason); Net.leave(true); break;
        case 'kick': clearRoom(); status('kicked', 'L\u2019hôte t\u2019a retiré de la partie.'); Net.leave(true); break;
        case 'bye':
          if (m.soft) { hostSoftGone(); break; } // l'hôte recharge peut-être sa page : on patiente
          hostGone('La partie est terminée : l\u2019hôte a quitté.'); break;
      }
    });
    conn.on('close', function () {
      if (hostConn !== conn || closing) return;
      if (Net.me) retryReconnect();
    });
    conn.on('error', function (e) { console.warn('conn error', e); });
  }
  // horloge de l'hôte estimée : décalage mesuré sur l'échange au plus petit aller-retour récent
  var clockOff = 0, clockRtt = Infinity, clockAt = 0;
  function onPong(m) {
    var now = Date.now(), rtt = now - m.ts;
    Net.ping = Math.round(rtt);
    if (typeof m.ht !== 'number' || rtt < 0) return;
    var off = m.ht + rtt / 2 - now;
    // un échange plus rapide est plus fiable ; la référence vieillit (dérive, changement de réseau)
    if (rtt <= clockRtt * 1.2 || now - clockAt > 15000) { clockOff = clockRtt === Infinity ? off : clockOff + (off - clockOff) * 0.5; clockRtt = rtt; clockAt = now; }
    else clockRtt += 2;
  }
  Net.hostNow = function () { return Net.mode === 'client' ? Date.now() + clockOff : Date.now(); };
  Net.clockOffset = function () { return Net.mode === 'client' ? clockOff : 0; };
  Net._onPong = onPong; Net._rawSend = function (c, o, d) { return rawSend(c, o, d); }; // tests
  function clientPing() {
    if (!hostConn) return;
    if (Date.now() - lastHostMsg > 7000 && Net.me) { try { hostConn.close(); } catch (e) {} retryReconnect(); return; }
    rawSend(hostConn, { t: 'ping', ts: Date.now(), rtt: Net.ping });
  }
  var maxTries = 4;
  function hostSoftGone() { maxTries = 10; reconnectTries = 0; retryReconnect(2500); }
  function retryReconnect(wait) {
    if (closing) return;
    if (reconnectTries >= maxTries) { hostGone('Connexion à l\u2019hôte perdue. La partie est peut-être terminée.'); return; }
    reconnectTries++;
    status('reconnecting', 'Connexion perdue… reconnexion (' + reconnectTries + '/' + maxTries + ')');
    var c = hostConn; hostConn = null;
    try { c && c.close(); } catch (e) {}
    setTimeout(function () {
      if (closing || !peer) return;
      if (peer.disconnected && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} }
      lastHostMsg = Date.now();
      clientConnect();
    }, wait || (maxTries > 4 ? 2500 : 1500));
  }
  function clearRoom() { try { sessionStorage.removeItem('fdp-room'); } catch (e) {} }
  function hostGone(text) { clearRoom(); Net.leave(true); status('hostLost', text); }

  Net.sendInput = function (msg) {
    if (Net.mode === 'host' || Net.mode === 'local') { emit('input', Net.me, msg); return; }
    if (hostConn) rawSend(hostConn, { t: 'i', d: msg });
  };

  /* ------------------------------ MODE DEV LOCAL ------------------------------ */
  var BOT_HATS = ['', 'cotillon', '', 'helice', '', 'couronne', 'fleur'];
  var BOT_NAMES = ['Robotine', 'Zigzag', 'Bip-Bop', 'Pistache', 'Turbo', 'Mimosa', 'Gadget'];
  var COLORS = ['#FF5D5D', '#FF9F1C', '#FFD23F', '#8BD346', '#2EC4B6', '#3A86FF', '#9B5DE5', '#F15BB5'];
  var SKINS_IDS = ['robot', 'chat', 'dino', 'fantome', 'chevalier', 'astronaute', 'pingouin', 'renard', 'grenouille', 'pirate', 'lapin', 'magicien'];
  Net.local = function (nBots, profile, opts) {
    Net.leave(true);
    opts = opts || {};
    Net.mode = 'local'; Net.isHost = true; Net.me = 'h'; Net.code = 'DEV';
    roster = [{ pid: 'h', name: profile.name || 'Toi', color: profile.color || COLORS[5], skin: profile.skin || 'robot', hat: cleanHat(profile.hat), connected: true, ping: 0, host: true, bot: !!opts.autoHost }];
    for (var i = 0; i < Math.min(nBots, MAX_PLAYERS - 1); i++) roster.push(makeBot(i));
    rosterChanged();
  };
  function makeBot(i) {
    return { pid: 'b' + (i + 1), name: BOT_NAMES[i], color: COLORS[(i + 6) % 8], skin: SKINS_IDS[(i * 5 + 1) % 12], hat: BOT_HATS[i % BOT_HATS.length], connected: true, ping: 0, bot: true };
  }
  // mode local (solo) : change le nombre de robots (1 à 7) sans toucher au joueur
  Net.setBots = function (n) {
    if (Net.mode !== 'local') return;
    n = Math.max(1, Math.min(MAX_PLAYERS - 1, n | 0));
    roster = roster.filter(function (p) { return !p.bot || p.host; });
    for (var i = 0; i < n; i++) roster.push(makeBot(i));
    rosterChanged();
  };

  Net.leave = function (silent) {
    closing = true;
    clearTimers();
    if (Net.mode === 'host') {
      for (var pid in conns) rawSend(conns[pid], { t: 'bye' });
    } else if (Net.mode === 'client' && hostConn && !silent) {
      rawSend(hostConn, { t: 'bye' }); clearRoom();
    }
    var p = peer, cs = conns, hc = hostConn;
    peer = null; conns = {}; hostConn = null;
    setTimeout(function () {
      for (var k in cs) { try { cs[k].close(); } catch (e) {} }
      try { hc && hc.close(); } catch (e) {}
      try { p && p.destroy(); } catch (e) {}
    }, 200);
    roster = []; Net.mode = null; Net.isHost = false; Net.me = null; Net.code = null; Net.ping = 0;
  };

  if (global.addEventListener) global.addEventListener('pagehide', function () {
    // fermeture ou rechargement de l'onglet : « bye » doux, les joueurs patientent ~25 s au cas où l'hôte revient
    if (Net.mode === 'host') for (var pid in conns) { try { conns[pid].send({ t: 'bye', soft: true }); } catch (e) {} }
  });

  Net.LAG = LAG; Net.COLORS = COLORS; Net.SKIN_IDS = SKINS_IDS; Net.LETTERS = LETTERS;
  global.Net = Net;
})(typeof window !== 'undefined' ? window : globalThis);
