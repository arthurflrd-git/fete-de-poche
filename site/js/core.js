/* Fête de poche — cœur (registre des jeux + session de l'hôte)
 * Aucun accès au DOM ici : ce fichier est aussi chargé par tests/run.js dans Node.
 * Voir site/js/GAMES.md pour l'interface d'un jeu.
 *
 *   Core.registerGame(def)            enregistre un jeu (voir GAMES.md)
 *   Core.games / Core.list()          jeux enregistrés
 *   Core.POINTS                       [10,7,5,3] puis 1 point
 *   Core.createSession(io)            session autoritaire, côté hôte.
 *       io = { sendTo(pid,msg,droppable), broadcast(msg), log?(txt) }
 *     s.setPlayers(list)              liste de Net (pid,name,color,skin,connected,bot…)
 *     s.start({mode:'party',count:3|5|0, theme, gopts}) ou s.start({mode:'single',gid, theme, gopts})
 *                                     theme = id de themes.js ou 'random' (tiré à chaque jeu)
 *                                     gopts = { gid: {optId: valeur} } options de jeu (def.options), fusionnées dans opts de hostInit
 *   Core.gameOptions(gid, raw)        filtre des options brutes selon def.options
 *     s.input(pid,msg)                entrée d'un joueur (msg pour le jeu en cours, ou {_core:'next'} etc.)
 *     s.tick(dt)                      à appeler ~20 fois/s (dt en secondes)
 *     s.next() / s.toLobby() / s.replay()
 *     s.meta                          dernier méta-état diffusé
 *
 * Messages envoyés aux joueurs :
 *   {t:'meta', phase:'lobby'|'intro'|'game'|'podium'|'final', ...}  (à chaque changement)
 *   {t:'g', gid, d:snapshot}                                          (~20 Hz, seulement aux joueurs du jeu)
 */
(function (global) {
  'use strict';
  var Core = { games: {}, order: [], POINTS: [10, 7, 5, 3], OTHER_POINTS: 1 };
  var TICK_HZ = 20, INTRO_S = 4.5, ENDING_S = 3, PODIUM_S = 9;

  Core.registerGame = function (def) {
    var need = ['id', 'n', 'hostInit', 'hostInput', 'hostTick', 'snapshot', 'mount', 'render'];
    need.forEach(function (k) { if (def[k] === undefined) throw new Error('Jeu ' + def.id + ' : champ manquant « ' + k + ' »'); });
    def.min = def.min || 2; def.max = Math.min(def.max || 8, 8);
    def.orient = def.orient || 'portrait';   // 'portrait' | 'landscape' | 'any'
    def.desc = def.desc || '';
    // options proposées dans le salon : [{id, n, choices:[[valeur, libellé], …]}] ; la 1re valeur est celle par défaut
    def.options = Array.isArray(def.options) ? def.options.filter(function (o) { return o && o.id && Array.isArray(o.choices) && o.choices.length; }) : [];
    if (!Core.games[def.id]) Core.order.push(def.id);
    Core.games[def.id] = def;
    return def;
  };
  Core.list = function () { return Core.order.map(function (id) { return Core.games[id]; }); };
  Core.pointsFor = function (rank) { return rank < Core.POINTS.length ? Core.POINTS[rank] : Core.OTHER_POINTS; };
  // options valides d'un jeu à partir d'un objet brut (venant du salon) : valeurs inconnues ignorées
  Core.gameOptions = function (gid, raw) {
    var g = Core.games[gid], out = {};
    if (!g || !raw || typeof raw !== 'object') return out;
    g.options.forEach(function (o) {
      var v = raw[o.id];
      if (o.choices.some(function (c) { return c[0] === v; })) out[o.id] = v;
    });
    return out;
  };
  Core.shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  Core.createSession = function (io) {
    var s = {
      players: [], phase: 'lobby', mode: null, playlist: [], idx: -1,
      gid: null, state: null, gamePids: [], scores: {}, lastResult: null,
      timer: 0, ending: false, seq: 0, meta: null, opts: null, error: null
    };
    var lastSent = {}, lastSentAt = {}, clock = 0;

    function game() { return s.gid ? Core.games[s.gid] : null; }
    function playerById(pid) { for (var i = 0; i < s.players.length; i++) if (s.players[i].pid === pid) return s.players[i]; return null; }
    function eligibleGames(n) { return Core.list().filter(function (g) { return n >= g.min && n <= g.max; }); }

    function buildMeta() {
      var g = game();
      return {
        t: 'meta', seq: ++s.seq, phase: s.phase, mode: s.mode,
        theme: s.theme ? s.theme.id : null,
        gid: s.gid, gname: g ? g.n : null, gdesc: g ? g.desc : null, orient: g ? g.orient : null,
        round: s.idx + 1, rounds: s.playlist.length, playlist: s.playlist.slice(),
        inGame: s.gamePids.slice(), ending: s.ending,
        left: Math.max(0, Math.round(s.timer * 10) / 10),
        scores: copy(s.scores), lastResult: s.lastResult, error: s.error
      };
    }
    function copy(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }
    function pushMeta() { s.meta = buildMeta(); lastSent = {}; io.broadcast(s.meta); }

    s.setPlayers = function (list) {
      var before = {}; s.players.forEach(function (p) { before[p.pid] = p; });
      var nowIds = {};
      s.players = list.map(function (p) { nowIds[p.pid] = 1; return p; });
      // départs (exclusion) pendant un jeu
      var g = game();
      Object.keys(before).forEach(function (pid) {
        if (!nowIds[pid]) {
          if (g && s.state && s.gamePids.indexOf(pid) >= 0 && g.hostLeave) { try { g.hostLeave(s.state, pid); } catch (e) { console.error(e); } }
          s.gamePids = s.gamePids.filter(function (x) { return x !== pid; });
          delete s.scores[pid];
        }
      });
      // (re)connexions : renvoyer le méta à ceux qui arrivent
      list.forEach(function (p) {
        var b = before[p.pid];
        if (p.connected && (!b || !b.connected)) { delete lastSent[p.pid]; if (s.meta) io.sendTo(p.pid, s.meta); }
        if (s.scores[p.pid] === undefined && s.phase !== 'lobby') s.scores[p.pid] = 0;
      });
      if (!s.meta) pushMeta();
    };

    s.start = function (opts) {
      opts = opts || { mode: 'party', count: 3 };
      var n = s.players.length;
      s.error = null;
      var pl;
      if (opts.mode === 'single') {
        var g = Core.games[opts.gid];
        if (!g) return fail('Jeu inconnu.');
        if (n < g.min) return fail(g.n + ' : il faut au moins ' + g.min + ' joueurs.');
        if (n > g.max) return fail(g.n + ' : ' + g.max + ' joueurs maximum.');
        pl = [g.id];
      } else {
        var el = eligibleGames(n).map(function (g) { return g.id; });
        if (!el.length) return fail('Aucun jeu disponible pour ' + n + ' joueur' + (n > 1 ? 's' : '') + '.');
        var count = opts.count > 0 ? opts.count : el.length;
        pl = [];
        while (pl.length < count) {
          var batch = Core.shuffle(el);
          if (pl.length && batch.length > 1 && batch[0] === pl[pl.length - 1]) batch.push(batch.shift());
          pl = pl.concat(batch);
        }
        pl = pl.slice(0, count);
      }
      s.opts = opts; s.mode = opts.mode; s.playlist = pl; s.idx = -1; s.scores = {};
      s.players.forEach(function (p) { s.scores[p.pid] = 0; });
      startRound(0);
      return true;
    };
    function fail(msg) { s.error = msg; pushMeta(); return false; }

    function startRound(i) {
      s.idx = i; s.gid = s.playlist[i]; s.ending = false;
      var g = game();
      s.gamePids = s.players.map(function (p) { return p.pid; });
      var gplayers = s.players.map(function (p) { return { pid: p.pid, name: p.name, color: p.color, skin: p.skin, bot: !!p.bot }; });
      var o = {}, k; for (k in (s.opts || {})) if (k !== 'gopts') o[k] = s.opts[k];
      // options propres au jeu choisies dans le salon (ex. circuit du kart) ; 'random' = laisser le jeu tirer
      var go = Core.gameOptions(s.gid, s.opts && s.opts.gopts && s.opts.gopts[s.gid]);
      for (k in go) if (go[k] !== 'random') o[k] = go[k];
      var T = global.Themes;
      s.theme = T ? T.resolve((s.opts && s.opts.theme) || 'random') : null;
      o.theme = s.theme; o.round = i + 1; o.rounds = s.playlist.length;
      try { s.state = g.hostInit(gplayers, o); }
      catch (e) { console.error(e); s.error = 'Le jeu ' + g.n + ' a planté au démarrage.'; s.state = null; return finishRound(s.gamePids.slice()); }
      s.phase = 'intro'; s.timer = INTRO_S;
      pushMeta();
    }

    function finishRound(ranking) {
      // compléter le classement avec les joueurs absents, retirer les inconnus et doublons
      var seen = {}, r = [];
      (ranking || []).forEach(function (pid) { if (!seen[pid] && s.gamePids.indexOf(pid) >= 0) { seen[pid] = 1; r.push(pid); } });
      s.gamePids.forEach(function (pid) { if (!seen[pid]) r.push(pid); });
      var pts = {};
      r.forEach(function (pid, i) { pts[pid] = Core.pointsFor(i); s.scores[pid] = (s.scores[pid] || 0) + pts[pid]; });
      s.lastResult = { gid: s.gid, gname: game() ? game().n : '', ranking: r, points: pts, round: s.idx + 1 };
      var last = s.idx >= s.playlist.length - 1;
      s.phase = last ? 'final' : 'podium';
      s.timer = last ? 0 : PODIUM_S;
      s.ending = false;
      pushMeta();
    }

    s.next = function () {
      if (s.phase === 'podium') { endGameState(); startRound(s.idx + 1); }
      else if (s.phase === 'intro') { s.timer = 0; }
    };
    function endGameState() { s.state = null; }
    s.toLobby = function () {
      endGameState();
      s.phase = 'lobby'; s.gid = null; s.playlist = []; s.idx = -1; s.gamePids = []; s.lastResult = null; s.ending = false; s.error = null;
      pushMeta();
    };
    s.replay = function () { if (s.opts) s.start(s.opts); };

    s.input = function (pid, msg) {
      if (!msg) return;
      if (msg._core) {
        // commandes réservées à l'hôte (le pid 'h')
        if (pid !== 'h') return;
        if (msg._core === 'next') s.next();
        else if (msg._core === 'lobby') s.toLobby();
        else if (msg._core === 'replay') s.replay();
        else if (msg._core === 'start') s.start(msg.opts);
        return;
      }
      if (s.phase !== 'game' || s.ending || !s.state) return;
      if (s.gamePids.indexOf(pid) < 0) return;
      try { game().hostInput(s.state, pid, msg); } catch (e) { console.error('hostInput', e); }
    };

    function sendSnapshots(force) {
      var g = game(); if (!g || !s.state) return;
      s.gamePids.forEach(function (pid) {
        var p = playerById(pid);
        if (!p || (!p.connected && !p.bot)) return;
        if (p.bot && pid !== 'h') return; // les robots lisent le snapshot directement
        var d;
        try { d = g.snapshot(s.state, pid); } catch (e) { console.error('snapshot', e); return; }
        var str = JSON.stringify(d);
        if (!force && lastSent[pid] === str && clock - (lastSentAt[pid] || 0) < 1) return;
        lastSent[pid] = str; lastSentAt[pid] = clock;
        io.sendTo(pid, { t: 'g', gid: s.gid, d: d }, true);
      });
    }

    function runBots() {
      var g = game(); if (!g || !g.bot || !s.state) return;
      s.gamePids.forEach(function (pid) {
        var p = playerById(pid);
        if (!p || !p.bot) return;
        try {
          var m = g.bot(g.snapshot(s.state, pid), pid);
          if (m) g.hostInput(s.state, pid, m);
        } catch (e) { console.error('bot', e); }
      });
    }

    s.tick = function (dt) {
      dt = Math.min(Math.max(dt || 0, 0), 0.25);
      clock += dt;
      if (s.phase === 'intro') {
        s.timer -= dt;
        if (s.timer <= 0) { s.phase = 'game'; s.timer = 0; pushMeta(); sendSnapshots(true); }
        return;
      }
      if (s.phase === 'game' && s.state) {
        var g = game(), res = null;
        if (s.ending) {
          s.timer -= dt;
          sendSnapshots(false);
          if (s.timer <= 0) finishRound(s.pendingRanking);
          return;
        }
        runBots();
        try { res = g.hostTick(s.state, dt); } catch (e) { console.error('hostTick', e); s.error = 'Erreur dans le jeu ' + g.n + '.'; res = { ranking: s.gamePids.slice() }; }
        sendSnapshots(false);
        if (res && res.ranking) { s.ending = true; s.pendingRanking = res.ranking; s.timer = ENDING_S; pushMeta(); sendSnapshots(true); }
        return;
      }
      if (s.phase === 'podium') {
        s.timer -= dt;
        if (s.timer <= 0) s.next();
      }
    };

    s.TICK_HZ = TICK_HZ;
    s.game = game;
    pushMeta();
    return s;
  };

  global.Core = Core;
})(typeof window !== 'undefined' ? window : globalThis);
