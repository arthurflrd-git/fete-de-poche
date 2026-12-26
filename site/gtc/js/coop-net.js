/* Grand Thune City — transport réseau de la coop (navigateur uniquement).
 * WebRTC via PeerJS (serveur de signalisation public PeerJS, puis liaison directe entre appareils).
 * Code de salon à 4 lettres ; identifiant PeerJS = 'gtc-' + code, pour ne pas croiser les autres jeux.
 */
var BetonNet = (function () {
  'use strict';
  var LETTERS = 'ABCDEFGHJKMNPRSTUVWXYZ', PREFIX = 'gtc-';
  var OPTS = { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun2.l.google.com:19302' }] } };

  function makeCode() { var s = ''; for (var i = 0; i < 4; i++) s += LETTERS.charAt(Math.floor(Math.random() * LETTERS.length)); return s; }
  function normalize(s) { return String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); }
  function valid(s) { return /^[A-Z]{4}$/.test(s) && s.split('').every(function (c) { return LETTERS.indexOf(c) >= 0; }); }
  function available() { return typeof window !== 'undefined' && typeof window.Peer === 'function'; }
  function errText(err) {
    var t = err && err.type;
    if (t === 'peer-unavailable') return 'Aucune partie avec ce code. Vérifie les lettres.';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return 'Connexion au serveur impossible. Vérifie ta connexion internet.';
    if (t === 'browser-incompatible') return 'Ce navigateur ne gère pas le jeu en ligne (WebRTC).';
    if (t === 'webrtc') return 'Liaison directe impossible entre les deux appareils (réseau trop filtré).';
    return 'Erreur réseau' + (t ? ' (' + t + ')' : '') + '.';
  }
  function send(conn, msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) { /* liaison fermée */ } }

  /* Hôte : h = { onReady(code), onConnect(key), onMessage(key, msg), onClose(key), onError(text) } */
  /** @param {EcouteHote} h @param {number=} tries */
  function host(h, tries) {
    tries = tries || 0;
    if (!available()) { h.onError('Module réseau indisponible (pas de connexion internet ?).'); return null; }
    var code = makeCode(), peer = new window.Peer(PREFIX + code, OPTS), conns = {}, n = 0, dead = false;
    var api = {
      code: code,
      send: function (key, msg) { send(conns[key], msg); },
      broadcast: function (msg) { for (var k in conns) send(conns[k], msg); },
      close: function (key) { var c = conns[key]; if (!c) return; setTimeout(function () { try { c.close(); } catch (e) { /* déjà fermée */ } }, 400); },
      destroy: function () { dead = true; for (var k in conns) { try { conns[k].close(); } catch (e) { /* ignoré */ } } setTimeout(function () { try { peer.destroy(); } catch (e) { /* ignoré */ } }, 300); }
    };
    peer.on('open', function () { if (!dead) h.onReady(code); });
    peer.on('connection', function (conn) {
      var key = 'c' + (++n);
      conn.on('open', function () { if (dead) return; conns[key] = conn; h.onConnect(key); });
      conn.on('data', function (m) { if (!dead && conns[key]) h.onMessage(key, m); });
      conn.on('close', function () { if (conns[key]) { delete conns[key]; if (!dead) h.onClose(key); } });
      conn.on('error', function () { /* géré par close */ });
    });
    peer.on('disconnected', function () { if (!dead) setTimeout(function () { try { if (!peer.destroyed && !dead) peer.reconnect(); } catch (e) { /* ignoré */ } }, 1500); });
    peer.on('error', function (err) {
      if (dead) return;
      if (err.type === 'unavailable-id' && tries < 10) { dead = true; try { peer.destroy(); } catch (e) { /* ignoré */ } var again = host(h, tries + 1); if (again) for (var k in again) api[k] = again[k]; return; }
      if (err.type === 'peer-unavailable') return;
      h.onError(errText(err));
    });
    return api;
  }

  /* Invité : h = { onOpen(), onMessage(msg), onClose(), onError(text) } */
  /** @param {string} code @param {EcouteInvite} h */
  function join(code, h) {
    if (!available()) { h.onError('Module réseau indisponible (pas de connexion internet ?).'); return null; }
    var peer = new window.Peer(OPTS), /** @type {any} */ conn = null, opened = false, dead = false;
    var timer = setTimeout(function () { if (!opened && !dead) { h.onError('L\u2019hôte ne répond pas. Vérifie le code.'); api.destroy(); } }, 12000);
    var api = {
      send: function (msg) { send(conn, msg); },
      destroy: function () { dead = true; clearTimeout(timer); try { if (conn) conn.close(); } catch (e) { /* ignoré */ } setTimeout(function () { try { peer.destroy(); } catch (e) { /* ignoré */ } }, 300); }
    };
    peer.on('open', function () {
      if (dead) return;
      conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      conn.on('open', function () { if (dead) return; opened = true; clearTimeout(timer); h.onOpen(); });
      conn.on('data', function (m) { if (!dead) h.onMessage(m); });
      conn.on('close', function () { if (!dead) { dead = true; h.onClose(); } });
      conn.on('error', function () { /* géré par close */ });
    });
    peer.on('error', function (err) { if (dead) return; clearTimeout(timer); dead = true; h.onError(errText(err)); });
    return api;
  }

  return { PREFIX: PREFIX, LETTERS: LETTERS, makeCode: makeCode, normalize: normalize, valid: valid, available: available, host: host, join: join };
})();
