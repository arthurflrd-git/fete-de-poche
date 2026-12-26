/* Grand Thune City — écrans de la coop : menu, salon (code, QR, lien), sessions hôte et invité.
 * La simulation coop est dans m5-coop.js ; le transport dans coop-net.js.
 */
(function () {
  'use strict';
  var UI = BetonUI, C = BetonCoop, Net = BetonNet, Core = BetonCore, E = BetonEco, S = BetonAudio;
  var $ = function (id) { return document.getElementById(id); };
  var esc = UI.esc, fmt = Core.fmt;
  var me = C.loadMe();
  function armoire(m) { // les vêtements gagnés en solo suivent le joueur en coop
    try { var s = typeof BetonScene !== 'undefined' && BetonCore.hasSave() && BetonCore.load(); if (s && s.garde) m.garde = BetonScene.fusion(m.garde, s.garde); } catch (e) { /* sauvegarde solo absente ou illisible */ } return m;
  }
  if (!me.name && UI.opts.name) me.name = UI.opts.name;
  var cur = null; // { kind:'host'|'guest', net, host|guest, code, players }

  function inviteUrl(code) { return location.origin + location.pathname + '?coop=' + code; }
  function dlg(html, lock) { UI.openDlg('<div class="coop-card">' + html + '</div>', true); $('dlg').classList.add('top'); $('dlg').classList.toggle('lock', !!lock); }
  function close() { UI.closeDlg(); }
  function setName() {
    var f = $('cp-name'); if (!f) return !!me.name;
    var n = C.cleanName(f.value); if (!f.value.trim()) { f.focus(); f.classList.add('bad'); UI.toast('Choisis un pseudo.', 'bad'); return false; }
    me.name = n; UI.opts.name = n; UI.saveOpts(); C.saveMe(me); return true;
  }
  function ago(t) { if (!t) return ''; var m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'à l’instant' : m < 60 ? 'il y a ' + m + ' min' : m < 2880 ? 'il y a ' + Math.round(m / 60) + ' h' : 'il y a ' + Math.round(m / 1440) + ' j'; }

  /* ================= menu ================= */
  function menu(code) {
    var info = C.worldInfo();
    dlg('<h2>Coop en ligne</h2>' +
      '<p class="muted">Monte un empire à plusieurs (2 à 4). L’argent, les propriétés, les usines et la recherche sont communs ; chacun garde sa réputation.</p>' +
      '<label class="lbl" for="cp-name">Ton pseudo</label><input id="cp-name" class="field" maxlength="16" autocomplete="nickname" value="' + esc(me.name || '') + '" placeholder="Ex. : Lulu">' +
      '<div class="cp-split">' +
      '<div class="cp-col"><h3>Héberger</h3>' +
      (info ? '<button class="btn big" id="cp-resume">Reprendre la partie coop<small>Jour ' + info.day + ' · ' + info.props + ' propriété' + (info.props > 1 ? 's' : '') + ' · ' + fmt(info.money) + ' · ' + ago(info.savedAt) + '</small></button>' : '') +
      '<button class="btn' + (info ? ' ghost' : ' big') + '" id="cp-create">' + (info ? 'Nouvelle partie coop' : 'Créer une partie') + '</button></div>' +
      '<div class="cp-col"><h3>Rejoindre</h3><input id="cp-code" class="field code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" value="' + esc(code || '') + '">' +
      '<button class="btn" id="cp-join">Rejoindre</button></div>' +
      '</div>' +
      '<p class="fine">Le monde est sauvegardé chez l’hôte. Ta progression personnelle (pseudo, niveau) reste sur cet appareil.</p>' +
      '<div class="row"><button class="btn ghost" id="cp-back">Retour</button></div>');
    $('cp-back').onclick = close;
    $('cp-create').onclick = function () {
      if (!setName()) return;
      if (info) UI.confirmBox('Nouvelle partie coop', 'Le monde coop sauvegardé sera remplacé au premier enregistrement. Continuer ?', 'Créer', function () { hostStart(C.newWorld(null, armoire(me))); });
      else hostStart(C.newWorld(null, armoire(me)));
    };
    if ($('cp-resume')) $('cp-resume').onclick = function () {
      if (!setName()) return;
      var st = C.loadWorld();
      if (!st) { // partie abîmée : mise de côté, puis copie de secours si elle existe
        var cote = Core.mettreDeCote(C.COOP_KEY) ? ' Le fichier abîmé est gardé de côté.' : ''; st = Core.lireSecours(C.COOP_KEY, C.deserializeWorld);
        if (!st) { UI.toast('Partie coop illisible, sans copie de secours.' + cote, 'bad', 7000); return; }
        UI.confirmBox('Partie coop abîmée', 'Elle ne s’ouvre plus. Une copie de secours existe : jour ' + st.day + ', ' + ago(st.savedAt) + '.' + cote, 'Reprendre la copie', function () { reprendre(st); }); return;
      }
      reprendre(st);
    };
    function reprendre(st) {
      if (st.coop.host !== me.id) { me.id = st.coop.host; C.saveMe(me); } // même appareil, ancien identifiant
      var r = st.coop.players[st.coop.host]; r.name = me.name;
      hostStart(st);
    }
    var cf = $('cp-code');
    cf.oninput = function () { var v = Net.normalize(cf.value); if (cf.value !== v) cf.value = v; };
    cf.onkeydown = function (e) { if (e.key === 'Enter') $('cp-join').onclick(); };
    $('cp-join').onclick = function () {
      if (!setName()) return;
      var c = Net.normalize(cf.value);
      if (!Net.valid(c)) { cf.focus(); UI.toast('Le code fait 4 lettres.', 'bad'); return; }
      guestStart(c);
    };
    if (code) setTimeout(function () { (me.name ? $('cp-join') : $('cp-name')).focus(); }, 50);
  }

  /* ================= hôte ================= */
  function hostStart(st) {
    stopNet();
    var host = null, waitT = null;
    cur = { kind: 'host', code: '', players: [] };
    lobbyHost('Ouverture du salon…');
    var net = Net.host({
      onReady: function (code) { cur.code = code; host.code = code; lobbyHost(); },
      onConnect: function (k) { host.onConnect(k); },
      onMessage: function (k, m) { host.onMessage(k, m); },
      onClose: function (k) { host.onClose(k); },
      onError: function (t) { if (!host.started) { lobbyError(t); } else UI.toast(t, 'bad', 5000); }
    });
    if (!net) { lobbyError('Le module réseau n’a pas pu se charger. Vérifie ta connexion internet puis recharge la page.'); return; }
    host = new C.Host(st, net);
    host.lobbyCb = function (list) { cur.players = list; if (!host.started) lobbyHost(); else if (list.length > (cur.n || 0)) S.play('coin'); cur.n = list.length; };
    cur.net = net; cur.host = host; cur.st = st;
    clearTimeout(waitT);
  }
  function playersHtml(list) {
    return '<div class="plist">' + list.map(function (p) { return '<div><i style="background:' + esc(p.col) + '"></i>' + esc(p.name) + (p.id === me.id ? ' <em>(toi)</em>' : '') + '<small>' + (p.host ? 'hôte' : p.back ? 'de retour' : 'invité') + '</small></div>'; }).join('') + '</div>';
  }
  function lobbyHost(status) {
    if (!cur || cur.kind !== 'host') return;
    var code = cur.code, list = cur.players.length ? cur.players : [{ id: me.id, name: me.name, col: C.COLORS[0], host: true }];
    dlg('<h2>Salon coop</h2>' +
      (code ? '<p class="muted center">Code de la partie</p><div class="lobby-code">' + code + '</div><div class="lobby-qr" id="cp-qr"></div>' +
        '<div class="row"><button class="btn small ghost" id="cp-copy">Copier le lien</button>' + (navigator.share ? '<button class="btn small ghost" id="cp-share">Partager</button>' : '') + '</div>'
        : '<p class="center muted">' + esc(status || 'Connexion…') + '</p><div class="spinner"></div>') +
      '<h3>Joueurs (' + list.length + '/' + C.MAX + ')</h3>' + playersHtml(list) +
      '<p class="fine">Les retardataires peuvent rejoindre en cours de partie avec le même code.</p>' +
      '<div class="row"><button class="btn ghost" id="cp-cancel">Annuler</button><button class="btn big" id="cp-go"' + (code ? '' : ' disabled') + '>Lancer la partie</button></div>', true);
    $('cp-cancel').onclick = function () { stopNet(); close(); };
    $('cp-go').onclick = function () { launchHost(); };
    if (code) {
      var url = inviteUrl(code);
      if (window.QRCode) { try { new window.QRCode($('cp-qr'), { text: url, width: 148, height: 148, colorDark: '#160F24', colorLight: '#FFFFFF', correctLevel: window.QRCode.CorrectLevel.M }); } catch (e) { $('cp-qr').hidden = true; } }
      else $('cp-qr').hidden = true;
      $('cp-copy').onclick = function () { copy(url); };
      if ($('cp-share')) $('cp-share').onclick = function () { navigator.share({ title: 'Grand Thune City — coop', text: 'Rejoins mon gang ! Code ' + code, url: url }).catch(function () {}); };
    }
  }
  function copy(text) {
    var ok = function () { UI.toast('Lien copié !', 'good'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () { prompt('Lien à partager :', text); });
    else prompt('Lien à partager :', text);
  }
  function launchHost() {
    var h = cur.host, st = cur.st;
    h.start();
    close();
    UI.startGame(st, hostSession());
    C.saveWorld(st);
    UI.toast('Partie lancée. Code ' + cur.code + ' pour les retardataires.', 'good', 5000);
  }
  function hostSession() {
    var c = cur, st = c.st;
    return {
      kind: 'host', me: st.coop.host, canPause: false,
      save: function () { var ok = C.saveWorld(st); C.meFromSlice(me, { level: st.level, xp: st.xp, xpFrac: st.xpFrac, sp: st.sp }); C.saveMe(me); return ok; },
      step: function (dt, inp) { c.host.step(dt, inp, Date.now()); st.rt.mates = C.mates(st, st.coop.host); },
      act: function (name, args) { return C.applyAs(st, st.coop.host, name, args); },
      leave: function () { C.saveWorld(st); c.host.end(); setTimeout(stopNet, 300); },
      hudExtra: function () { tag(c.code, C.online(st).map(function (id) { return st.coop.players[id]; })); },
      optionsExtra: function () {
        return '<section class="sec"><h3>Coop · code ' + esc(c.code) + '</h3>' + playersHtml(C.online(st).map(function (id) { var r = st.coop.players[id]; return { id: id, name: r.name, col: r.col, host: id === st.coop.host }; })) +
          '<p class="fine">Tu es l’hôte : le monde est sauvegardé sur cet appareil (Reprendre la partie coop). Si tu quittes, la partie s’arrête pour tout le monde.</p>' +
          '<div class="row wrap"><button class="btn small ghost" onclick="BetonCoopUI.copyInvite()">Copier le lien d’invitation</button></div></section>';
      }
    };
  }

  /* ================= invité ================= */
  function guestStart(code) {
    stopNet();
    cur = { kind: 'guest', code: code, players: [] };
    lobbyGuest('Connexion à la partie ' + code + '…');
    var g = new C.Guest(null, armoire(me));
    var net = Net.join(code, {
      onOpen: function () { g.hello(); lobbyGuest('Connecté ! En attente que l’hôte lance la partie…'); },
      onMessage: function (m) { g.onMessage(m, Date.now()); },
      onClose: function () { guestEnd('La liaison avec l’hôte est coupée. Le monde reste sauvegardé chez lui : rejoins-le avec un nouveau code.'); },
      onError: function (t) { if (cur && cur.kind === 'guest' && !cur.inGame) lobbyError(t); else guestEnd(t); }
    });
    if (!net) { lobbyError('Le module réseau n’a pas pu se charger. Vérifie ta connexion internet puis recharge la page.'); return; }
    g.tr = net; cur.net = net; cur.guest = g;
    g.on.lobby = function (m) { cur.players = m.players || []; if (!cur.inGame) lobbyGuest(m.started ? 'Partie en cours, arrivée imminente…' : 'Connecté ! En attente que l’hôte lance la partie…'); };
    g.on.start = function (o) {
      cur.inGame = true; close();
      UI.startGame(g.st, guestSession());
      UI.toast(o.back ? 'Te revoilà ! Ton perso t’attendait là où tu l’avais laissé.' : 'Bienvenue dans le gang !', 'good', 4500);
    };
    g.on.end = function (why) { guestEnd(why); };
    g.on.actResult = function (m) { if (m.r && m.r.ok === false && m.r.why) { UI.toast(m.r.why, 'bad'); S.play('error'); } };
    g.on.inside = function (pid) { if (!pid) UI.toast('Tu as été sorti de la propriété.', 'info'); };
    // l'hôte muet trop longtemps : partie perdue
    cur.watch = setInterval(function () { if (cur && cur.guest === g && cur.inGame && Date.now() - g.lastMsg > 10000) guestEnd('L’hôte ne répond plus. Le monde reste sauvegardé chez lui.'); }, 2000);
  }
  function lobbyGuest(status) {
    if (!cur || cur.kind !== 'guest') return;
    dlg('<h2>Partie ' + esc(cur.code) + '</h2><p class="center muted">' + esc(status) + '</p>' + (cur.players.length ? '<h3>Joueurs</h3>' + playersHtml(cur.players) : '<div class="spinner"></div>') +
      '<div class="row"><button class="btn ghost" id="cp-cancel">Quitter</button></div>', true);
    $('cp-cancel').onclick = function () { stopNet(); close(); };
  }
  function lobbyError(t) {
    stopNet();
    dlg('<h2>Oups</h2><p>' + esc(t) + '</p><div class="row"><button class="btn ghost" id="cp-back">Fermer</button><button class="btn" id="cp-again">Réessayer</button></div>');
    $('cp-back').onclick = close; $('cp-again').onclick = function () { menu(''); };
  }
  function guestSession() {
    var c = cur, g = c.guest;
    return {
      kind: 'guest', me: me.id, canPause: false,
      save: function () { if (!g.st) return false; C.meFromSlice(me, { level: g.st.level, xp: g.st.xp, xpFrac: g.st.xpFrac, sp: g.st.sp, garde: g.st.garde }); return C.saveMe(me); },
      step: function (dt, inp) { g.frame(dt, inp, Date.now()); },
      act: function (name, args) { g.act(name, args); return { ok: true, pending: true }; },
      leave: function () { C.meFromSlice(me, { level: g.st.level, xp: g.st.xp, xpFrac: g.st.xpFrac, sp: g.st.sp, garde: g.st.garde }); C.saveMe(me); c.leaving = true; stopNet(); },
      hudExtra: function () { tag(c.code, (g.buf.length ? [{ name: me.name, col: g.st.coop.players[me.id] ? g.st.coop.players[me.id].col : '#fff' }].concat(g.buf[g.buf.length - 1].pl) : [])); },
      optionsExtra: function () {
        var list = [{ id: me.id, name: me.name, col: '#fff' }].concat(g.buf.length ? g.buf[g.buf.length - 1].pl : []);
        return '<section class="sec"><h3>Coop · partie ' + esc(c.code) + '</h3>' + playersHtml(list) + '<p class="fine">Le monde est sauvegardé chez l’hôte. Ton niveau et ton XP sont gardés sur cet appareil et chez l’hôte : reviens quand tu veux avec son nouveau code.</p></section>';
      }
    };
  }
  function guestEnd(why) {
    if (!cur || cur.kind !== 'guest' || cur.ended) return;
    cur.ended = true;
    var inGame = cur.inGame;
    if (cur.guest && cur.guest.st) { var s = cur.guest.st; C.meFromSlice(me, { level: s.level, xp: s.xp, xpFrac: s.xpFrac, sp: s.sp }); C.saveMe(me); }
    stopNet();
    if (inGame && UI.mode() === 'game') UI.quitToTitle();
    dlg('<h2>Fin de la partie coop</h2><p>' + esc(why) + '</p><p class="fine">Ta progression personnelle est sauvegardée (niveau ' + me.level + ').</p><div class="row"><button class="btn" id="cp-ok">OK</button></div>');
    $('cp-ok').onclick = close;
  }

  /* ================= commun ================= */
  function stopNet() {
    if (!cur) return;
    if (cur.watch) clearInterval(cur.watch);
    if (cur.net) { try { cur.net.destroy(); } catch (e) { /* ignoré */ } }
    cur.net = null;
  }
  var tagHtml = '';
  function tag(code, list) {
    var h = '<b>' + esc(code) + '</b>' + list.map(function (p) { return '<i style="background:' + esc(p.col) + '" title="' + esc(p.name) + '"></i>'; }).join('');
    if (h !== tagHtml) { tagHtml = h; $('coop-tag').innerHTML = h; }
  }

  $('btn-coop').onclick = function () { S.unlock(); S.play('click'); menu(''); };
  window.addEventListener('pagehide', function () { if (cur && cur.kind === 'host' && cur.host && cur.host.started) { C.saveWorld(cur.st); cur.host.end(); } });
  // lien d'invitation ?coop=CODE
  var m = /[?&]coop=([A-Za-z]{4})/.exec(location.search);
  if (m && UI.mode() === 'title') setTimeout(function () { menu(Net.normalize(m[1])); }, 300);

  window.BetonCoopUI = { menu: menu, copyInvite: function () { if (cur && cur.code) copy(inviteUrl(cur.code)); }, current: function () { return cur; } };
})();
