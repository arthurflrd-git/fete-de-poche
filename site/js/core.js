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
 *       ou s.start({mode:'plateau', count:5|8|12, map:'bonbons'|'foraine'|'lune'|'random', theme})   (voir plateau.js)
 *       soirée : cats:['chaos','defi','ensemble'] (filtre du tirage) ou picks:[gid,…] (programme choisi à la main,
 *       joué dans l'ordre ; ordered:false pour le mélanger)
 *       options communes : teams:true (+ teamOf:{pid:0|1}) → 2 équipes (soirée) ; screen:true → l'hôte sert
 *       d'écran partagé (télé / PC) et ne joue pas.
 *                                     theme = id de themes.js ou 'random' (tiré à chaque jeu)
 *                                     gopts = { gid: {optId: valeur} } options de jeu (def.options), fusionnées dans opts de hostInit
 *   Core.gameOptions(gid, raw)        filtre des options brutes selon def.options
 *     s.input(pid,msg)                entrée d'un joueur (msg pour le jeu en cours, ou {_core:'next'} etc.)
 *     s.tick(dt)                      à appeler ~20 fois/s (dt en secondes)
 *     s.setLobby(sel)                 aperçu des choix de l'hôte, montré aux invités dans le salon (meta.lobby)
 *     s.skip()                        l'hôte abandonne le jeu en cours : manche sans point
 *     s.next() / s.toLobby() / s.replay()
 *     s.meta                          dernier méta-état diffusé
 *
 * Messages envoyés aux joueurs :
 *   {t:'meta', phase:'lobby'|'intro'|'game'|'podium'|'final', ...}  (à chaque changement)
 *   {t:'g', gid, d:snapshot}                                          (~20 Hz, seulement aux joueurs du jeu)
 *   {t:'g', gid, d:snapshot, spec:pid}                                 (spectateurs / écran : la vue du joueur suivi)
 *   (le cœur joue à la place d'un humain déconnecté depuis AWAY_S grâce à bot(), pour qu'aucune partie ne reste bloquée)
 *   {t:'b', d:Plateau.snapshot}                                        (~10 Hz pendant la phase « plateau »)
 * Entrées spéciales : {_core:'ready'} (intro : « Prêt ! »), {_core:'follow', to:pid} (spectateur), {_b:{a:'roll',use}} (plateau).
 */
(function (global) {
  'use strict';
  var Core = { games: {}, order: [], POINTS: [10, 7, 5, 3], OTHER_POINTS: 1 };
  var TICK_HZ = 20, INTRO_S = 7, INTRO_STEPS_S = 15, ENDING_S = 3, PODIUM_S = 9, AWAY_S = 4;
  // jeux coopératifs : tout le monde reçoit les mêmes points, selon les étoiles obtenues ensemble (0 à 3)
  Core.COOP_POINTS = [2, 5, 7, 10];
  Core.COOP_COINS = [1, 4, 6, 10];
  Core.BOT_LEVELS = ['facile', 'normal', 'fort'];
  Core.TEAMS = [{ n: 'Équipe Soleil', c: '#FFD23F', ico: '☀️' }, { n: 'Équipe Menthe', c: '#2EE6A8', ico: '🌿' }];

  Core.registerGame = function (def) {
    var need = ['id', 'n', 'hostInit', 'hostInput', 'hostTick', 'snapshot', 'mount', 'render'];
    need.forEach(function (k) { if (def[k] === undefined) throw new Error('Jeu ' + def.id + ' : champ manquant « ' + k + ' »'); });
    def.min = def.min || 2; def.max = Math.min(def.max || 8, 8);
    def.orient = def.orient || 'portrait';   // 'portrait' | 'landscape' | 'any'
    def.desc = def.desc || '';
    def.coop = !!def.coop;
    // règles illustrées de l'intro : [{ ico:'svg ou emoji', t:'phrase courte' }] (3 ou 4)
    def.steps = Array.isArray(def.steps) ? def.steps.filter(function (x) { return x && x.t; }).slice(0, 4) : [];
    // options proposées dans le salon : [{id, n, choices:[[valeur, libellé], …]}] ; la 1re valeur est celle par défaut
    def.options = Array.isArray(def.options) ? def.options.filter(function (o) { return o && o.id && Array.isArray(o.choices) && o.choices.length; }) : [];
    var fiche = global.Catalogue && global.Catalogue.get(def.id);
    if (!def.steps.length && fiche && fiche.steps) def.steps = fiche.steps.map(function (x) { return { ico: x[0], t: x[1] }; });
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
  // Programme d'une soirée au hasard : pas deux fois le même jeu de suite, et on évite d'enchaîner deux jeux de la même catégorie.
  Core.buildPlaylist = function (ids, count) {
    var pl = [], bag = [];
    function cat(id) { var c = global.Catalogue && global.Catalogue.get(id); return c ? c.cats[0] : ''; }
    if (!ids.length) return pl;
    while (pl.length < count) {
      if (!bag.length) bag = Core.shuffle(ids);
      var last = pl[pl.length - 1], k = -1, i;
      for (i = 0; i < bag.length; i++) if (bag[i] !== last && (!last || cat(bag[i]) !== cat(last))) { k = i; break; }
      if (k < 0) for (i = 0; i < bag.length; i++) if (bag[i] !== last) { k = i; break; }
      pl.push(bag.splice(Math.max(0, k), 1)[0]);
    }
    return pl;
  };
  Core.shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  Core.createSession = function (io) {
    var s = {
      players: [], phase: 'lobby', mode: null, playlist: [], idx: -1,
      gid: null, state: null, gamePids: [], scores: {}, lastResult: null,
      timer: 0, ending: false, seq: 0, meta: null, opts: null, error: null,
      ready: {}, follow: {}, screenPid: null, teamOf: null, teamScores: null, board: null, final: null,
      lobby: null, history: [], coopTot: null
    };
    var offAt = {};
    var boardSent = '', boardAt = -9;
    var lastSent = {}, lastSentAt = {}, clock = 0;

    function game() { return s.gid ? Core.games[s.gid] : null; }
    function playerById(pid) { for (var i = 0; i < s.players.length; i++) if (s.players[i].pid === pid) return s.players[i]; return null; }
    function eligibleGames(n) { return Core.list().filter(function (g) { return !g.hidden && !g.calm && !g.retired && n >= g.min && n <= g.max; }); }
    function inCats(g, cats) {
      if (!Array.isArray(cats) || !cats.length) return true;
      var c = global.Catalogue && global.Catalogue.get(g.id);
      return !!c && c.cats.some(function (x) { return cats.indexOf(x) >= 0; });
    }
    function gamePlayers() { return s.players.filter(function (p) { return p.pid !== s.screenPid; }); }
    function online(pid) { var p = playerById(pid); return !!(p && (p.connected || p.bot)); }
    var P = function () { return global.Plateau; };

    function buildMeta() {
      var g = game();
      return {
        t: 'meta', seq: ++s.seq, phase: s.phase, mode: s.mode,
        theme: s.theme ? s.theme.id : null,
        gid: s.gid, gname: g ? g.n : null, gdesc: g ? g.desc : null, orient: g ? g.orient : null,
        round: s.idx + 1, rounds: s.playlist.length, playlist: s.playlist.slice(),
        inGame: s.gamePids.slice(), ending: s.ending,
        left: Math.max(0, Math.round(s.timer * 10) / 10),
        scores: copy(s.scores), lastResult: s.lastResult, error: s.error,
        ready: Object.keys(s.ready), screen: s.screenPid,
        teamOf: s.teamOf ? copy(s.teamOf) : null, teamScores: s.teamScores ? s.teamScores.slice() : null,
        board: s.board && P() ? P().summary(s.board) : null, final: s.final,
        lobby: s.phase === 'lobby' ? s.lobby : null, history: s.history.slice(), coopTot: s.coopTot ? copy(s.coopTot) : null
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
          if (s.board && s.board.pl[pid] && P()) P().leave(s.board, pid);
          if (s.teamOf) delete s.teamOf[pid];
          delete s.scores[pid]; delete s.ready[pid]; delete offAt[pid];
        }
      });
      // (re)connexions : renvoyer le méta à ceux qui arrivent
      list.forEach(function (p) {
        var b = before[p.pid];
        if (b && !p.bot && !!b.connected !== !!p.connected) {
          if (p.connected) delete offAt[p.pid]; else { offAt[p.pid] = clock; if (s.phase === 'lobby') delete s.ready[p.pid]; }
          if (g && s.state && s.gamePids.indexOf(p.pid) >= 0 && g.hostConn) { try { g.hostConn(s.state, p.pid, !!p.connected); } catch (e) { console.error('hostConn', e); } }
        }
        if (p.connected && (!b || !b.connected)) { delete lastSent[p.pid]; if (s.meta) io.sendTo(p.pid, s.meta); }
        if (s.scores[p.pid] === undefined && s.phase !== 'lobby') s.scores[p.pid] = 0;
      });
      if (!s.meta) pushMeta();
    };

    s.start = function (opts) {
      opts = opts || { mode: 'party', count: 3 };
      s.error = null;
      s.screenPid = opts.screen && playerById('h') ? 'h' : null;
      var gp = gamePlayers(), n = gp.length;
      if (opts.mode === 'plateau' && !P()) opts.mode = 'party';
      var pl;
      if (opts.mode === 'single') {
        var g = Core.games[opts.gid];
        if (!g) return fail('Jeu inconnu.');
        if (n < g.min) return fail(g.n + ' : il faut au moins ' + g.min + ' joueurs.');
        if (n > g.max) return fail(g.n + ' : ' + g.max + ' joueurs maximum.');
        pl = [g.id];
      } else {
        if (opts.mode === 'plateau' && n < 2) return fail('Le plateau se joue à 2 joueurs ou plus.');
        if (opts.mode === 'party' && Array.isArray(opts.picks) && opts.picks.length) {
          // programme choisi à la main : tous les jeux visibles sont permis, même les classiques
          pl = opts.picks.slice(0, 30).filter(function (id) { var g = Core.games[id]; return g && !g.hidden && n >= g.min && n <= g.max; });
          if (!pl.length) return fail('Aucun des jeux choisis ne se joue à ' + n + '.');
          if (opts.ordered === false) pl = Core.shuffle(pl);
        } else {
          // en solo contre des robots, pas de jeux qui demandent de vrais humains (mime, dessin…)
          var solo = !!opts.botLevel && gp.filter(function (p) { return !p.bot; }).length < 2;
          var el = eligibleGames(n).filter(function (g) { var c = global.Catalogue && global.Catalogue.get(g.id); return !(solo && c && c.humains); }).filter(function (g) { if (opts.mode !== 'plateau') return inCats(g, opts.cats); var c = global.Catalogue && global.Catalogue.get(g.id); return !c || c.dur[1] <= 5; }) // plateau : des jeux courts entre les tours
         .map(function (g) { return g.id; });
          if (!el.length) return fail('Aucun jeu disponible pour ' + n + ' joueur' + (n > 1 ? 's' : '') + '.');
          pl = Core.buildPlaylist(el, opts.count > 0 ? Math.min(opts.count, 30) : el.length);
        }
      }
      s.opts = opts; s.mode = opts.mode; s.playlist = pl; s.idx = -1; s.scores = {};
      gp.forEach(function (p) { s.scores[p.pid] = 0; });
      s.final = null; s.board = null; s.teamOf = null; s.teamScores = null; s.history = []; s.coopTot = null; s.lastResult = null;
      if (opts.teams && opts.mode !== 'plateau' && n >= 2) {
        // 2 équipes : choix du salon (teamOf) puis équilibrage des autres joueurs
        s.teamOf = {}; var sizes = [0, 0], raw = opts.teamOf || {};
        gp.forEach(function (p) { if (raw[p.pid] === 0 || raw[p.pid] === 1) { s.teamOf[p.pid] = raw[p.pid]; sizes[raw[p.pid]]++; } });
        gp.forEach(function (p) { if (s.teamOf[p.pid] === undefined) { var t = sizes[0] <= sizes[1] ? 0 : 1; s.teamOf[p.pid] = t; sizes[t]++; } });
        if (!sizes[0] || !sizes[1]) { var first = gp[0].pid; s.teamOf[first] = sizes[0] ? 1 : 0; }
        s.teamScores = [0, 0];
      }
      if (opts.mode === 'plateau') {
        s.board = P().create(gp.map(function (p) { return { pid: p.pid, name: p.name, bot: !!p.bot }; }), { map: opts.map, turns: pl.length });
        startBoard(0);
      } else startRound(0);
      return true;
    };
    function fail(msg) { s.error = msg; pushMeta(); return false; }

    function startBoard(i) {
      s.idx = i; s.gid = s.playlist[i]; s.ending = false; s.state = null; s.ready = {};
      s.gamePids = gamePlayers().map(function (p) { return p.pid; }).filter(function (pid) { return s.board.pl[pid]; });
      P().beginTurn(s.board, i + 1);
      s.phase = 'board'; s.timer = 0; boardSent = '';
      pushMeta(); sendBoard(true);
    }
    function sendBoard(force) {
      if (!s.board) return;
      if (!force && clock - boardAt < 0.1) return;
      var d = P().snapshot(s.board), str = JSON.stringify(d);
      if (!force && str === boardSent && clock - boardAt < 1) return;
      boardSent = str; boardAt = clock;
      io.broadcast({ t: 'b', d: d }, true);
    }

    function startRound(i) {
      s.idx = i; s.gid = s.playlist[i]; s.ending = false; s.ready = {};
      var g = game();
      var gp = gamePlayers();
      s.gamePids = gp.map(function (p) { return p.pid; });
      var gplayers = gp.map(function (p) { return { pid: p.pid, name: p.name, color: p.color, skin: p.skin, bot: !!p.bot, connected: !!p.connected }; });
      var o = {}, k; for (k in (s.opts || {})) if (k !== 'gopts' && k !== 'picks' && k !== 'cats') o[k] = s.opts[k];
      // options propres au jeu choisies dans le salon (ex. circuit du kart) ; 'random' = laisser le jeu tirer
      var go = Core.gameOptions(s.gid, s.opts && s.opts.gopts && s.opts.gopts[s.gid]);
      for (k in go) if (go[k] !== 'random') o[k] = go[k];
      var T = global.Themes;
      s.theme = T ? T.resolve((s.opts && s.opts.theme) || 'random') : null;
      o.theme = s.theme; o.round = i + 1; o.rounds = s.playlist.length;
      try { s.state = g.hostInit(gplayers, o); }
      catch (e) { console.error(e); s.error = 'Le jeu ' + g.n + ' a planté au démarrage.'; s.state = null; return finishRound({ ranking: s.gamePids.slice(), skipped: true }); }
      s.phase = 'intro'; s.timer = g.steps.length ? INTRO_STEPS_S : INTRO_S;
      pushMeta();
    }

    // res = { ranking:[pid…], ranks?:{pid: n} (ex æquo : même n = mêmes points), coop?:{win, stars:0-3, label, lines:[[nom, valeur]…]}, skipped? }
    function finishRound(res) {
      var ranking = res.ranking, coop = res.coop || null, given = res.ranks || null;
      if (!ranking && given) ranking = Object.keys(given);
      if (given) ranking = (ranking || []).slice().sort(function (a, b) { return (given[a] === undefined ? 99 : given[a]) - (given[b] === undefined ? 99 : given[b]); });
      // compléter le classement avec les joueurs absents, retirer les inconnus et doublons
      var seen = {}, r = [];
      (ranking || []).forEach(function (pid) { if (!seen[pid] && s.gamePids.indexOf(pid) >= 0) { seen[pid] = 1; r.push(pid); } });
      s.gamePids.forEach(function (pid) { if (!seen[pid]) r.push(pid); });
      var pts = {}, ranks = {}, stars = 0;
      if (coop) {
        stars = Math.max(0, Math.min(3, Math.round(coop.stars === undefined ? (coop.win ? 2 : 0) : coop.stars)));
        coop = { win: !!coop.win, stars: stars, label: String(coop.label || ''), lines: (coop.lines || []).slice(0, 5).map(function (l) { return [String(l[0]), String(l[1])]; }) };
      }
      r.forEach(function (pid, i) {
        var prev = r[i - 1];
        ranks[pid] = coop || res.skipped ? 0 : given && i && given[pid] !== undefined && given[pid] === given[prev] ? ranks[prev] : i;
        pts[pid] = res.skipped ? 0 : coop ? Core.COOP_POINTS[stars] : Core.pointsFor(ranks[pid]);
        s.scores[pid] = (s.scores[pid] || 0) + pts[pid];
      });
      s.lastResult = { gid: s.gid, gname: game() ? game().n : '', ranking: r, ranks: ranks, points: pts, round: s.idx + 1, coop: coop, skipped: !!res.skipped };
      if (coop) { s.coopTot = s.coopTot || { stars: 0, max: 0, games: 0, wins: 0 }; s.coopTot.stars += stars; s.coopTot.max += 3; s.coopTot.games++; if (coop.win) s.coopTot.wins++; }
      s.history.push({ gid: s.gid, coop: coop ? { win: coop.win, stars: stars } : null, first: coop || res.skipped ? [] : r.filter(function (p) { return ranks[p] === 0; }), skipped: !!res.skipped });
      if (s.teamOf) {
        // points d'équipe : somme ramenée à la taille de la plus grande équipe (équitable si 3 contre 2)
        var sum = [0, 0], cnt = [0, 0];
        Object.keys(s.teamOf).forEach(function (pid) { var t = s.teamOf[pid]; cnt[t]++; sum[t] += pts[pid] || 0; });
        var big = Math.max(cnt[0], cnt[1]), tp = [0, 1].map(function (t) { return cnt[t] ? Math.round(sum[t] * big / cnt[t]) : 0; });
        s.teamScores[0] += tp[0]; s.teamScores[1] += tp[1];
        s.lastResult.teamPts = tp;
      }
      if (s.board) s.lastResult.coins = P().award(s.board, r, res.skipped ? 0 : coop ? Core.COOP_COINS[stars] : null, ranks);
      var last = s.idx >= s.playlist.length - 1;
      if (last && s.board) s.final = P().finalize(s.board);
      s.phase = last ? 'final' : 'podium';
      s.timer = last ? 0 : PODIUM_S;
      s.ending = false;
      pushMeta();
    }

    s.next = function () {
      if (s.phase === 'podium') { endGameState(); if (s.board) startBoard(s.idx + 1); else startRound(s.idx + 1); }
      else if (s.phase === 'intro') { s.timer = 0; }
    };
    s.skip = function () {
      if (s.phase !== 'intro' && s.phase !== 'game') return;
      if (s.ending) return;
      finishRound({ ranking: s.gamePids.slice(), skipped: true });
    };
    s.setLobby = function (sel) {
      var a = JSON.stringify(sel || null); if (a === JSON.stringify(s.lobby)) return;
      s.lobby = sel || null;
      if (s.phase === 'lobby') pushMeta();
    };
    function endGameState() { s.state = null; }
    s.toLobby = function () {
      endGameState();
      s.phase = 'lobby'; s.gid = null; s.playlist = []; s.idx = -1; s.gamePids = []; s.lastResult = null; s.ending = false; s.error = null;
      s.history = []; s.coopTot = null; s.scores = {};
      s.board = null; s.final = null; s.teamOf = null; s.teamScores = null; s.ready = {}; s.screenPid = null;
      pushMeta();
    };
    s.replay = function () { if (s.opts) s.start(s.opts); };

    s.input = function (pid, msg) {
      if (!msg) return;
      if (msg._core === 'ready' && s.phase === 'lobby') {
        // salon : « Je suis prêt » / « Pas encore » (msg.on)
        var on = msg.on !== false, pl = playerById(pid);
        if (pl && !!s.ready[pid] !== on) { if (on) s.ready[pid] = 1; else delete s.ready[pid]; pushMeta(); }
        return;
      }
      if (msg._core === 'ready') { if (s.phase === 'intro' && s.gamePids.indexOf(pid) >= 0 && !s.ready[pid]) { s.ready[pid] = 1; checkReady(); pushMeta(); } return; }
      if (msg._core === 'follow') { if (typeof msg.to === 'string' && s.gamePids.indexOf(msg.to) >= 0) { s.follow[pid] = msg.to; delete lastSent['spec:' + pid]; } return; }
      if (msg._b) { if (s.phase === 'board' && s.board && s.gamePids.indexOf(pid) >= 0) { P().input(s.board, pid, msg._b); sendBoard(true); } return; }
      if (msg._core) {
        // commandes réservées à l'hôte (le pid 'h')
        if (pid !== 'h') return;
        if (msg._core === 'next') s.next();
        else if (msg._core === 'skip') s.skip();
        else if (msg._core === 'lobby') s.toLobby();
        else if (msg._core === 'replay') s.replay();
        else if (msg._core === 'start') s.start(msg.opts);
        return;
      }
      if (s.phase !== 'game' || s.ending || !s.state) return;
      if (s.gamePids.indexOf(pid) < 0) return;
      try { game().hostInput(s.state, pid, msg); } catch (e) { console.error('hostInput', e); }
    };

    // « Prêt ! » : quand tous les humains connectés du jeu sont prêts, l'intro se termine
    function checkReady() {
      var all = s.gamePids.every(function (pid) { var p = playerById(pid); return !p || p.bot || !p.connected || s.ready[pid]; });
      var anyHuman = s.gamePids.some(function (pid) { var p = playerById(pid); return p && !p.bot && p.connected; });
      if (all && (anyHuman || s.timer > 1)) s.timer = Math.min(s.timer, anyHuman ? 0.8 : 1);
    }
    function sendSpect(g) {
      if (!s.gamePids.length) return;
      s.players.forEach(function (p) {
        if (p.bot || !p.connected || (s.gamePids.indexOf(p.pid) >= 0)) return;
        var to = s.follow[p.pid];
        if (s.gamePids.indexOf(to) < 0) { to = s.gamePids[0]; s.follow[p.pid] = to; }
        var d; try { d = g.snapshot(s.state, to); if (g.voile) g.voile(d); } catch (e) { return; } // les secrets du joueur suivi ne quittent pas l'hôte
        var key = 'spec:' + p.pid, str = JSON.stringify(d);
        if (lastSent[key] === str && clock - (lastSentAt[key] || 0) < 1) return;
        lastSent[key] = str; lastSentAt[key] = clock;
        io.sendTo(p.pid, { t: 'g', gid: s.gid, d: d, spec: to }, true);
      });
    }
    function sendSnapshots(force) {
      var g = game(); if (!g || !s.state) return;
      sendSpect(g);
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

    // niveau d'un robot : p.level (réglé joueur par joueur, tests) sinon opts.botLevel (salon solo), sinon 'normal'.
    // Le jeu reçoit le niveau en 3e argument de bot() ; s'il ne déclare pas botLevels:true, le cœur applique
    // un réglage générique : « facile » hésite (n'agit qu'un tick sur deux environ), « fort » réfléchit 2× plus vite.
    function botLevel(p) {
      var l = (p && p.level) || (s.opts && s.opts.botLevel) || 'normal';
      return Core.BOT_LEVELS.indexOf(l) >= 0 ? l : 'normal';
    }
    s.botLevel = botLevel;
    function runBots() {
      var g = game(); if (!g || !g.bot || !s.state) return;
      s.gamePids.forEach(function (pid) {
        var p = playerById(pid);
        if (!p) return;
        var away = !p.bot && !p.connected && offAt[pid] !== undefined && clock - offAt[pid] > AWAY_S;
        if (!p.bot && !(away && g.autopilot !== false)) return;
        var lv = away ? 'normal' : botLevel(p);
        try {
          if (!g.botLevels && lv === 'facile' && Math.random() < 0.5) return;
          var m = g.bot(g.snapshot(s.state, pid), pid, lv);
          if (!m && !g.botLevels && lv === 'fort') m = g.bot(g.snapshot(s.state, pid), pid, lv);
          if (m) g.hostInput(s.state, pid, m);
        } catch (e) { console.error('bot', e); }
      });
    }

    s.tick = function (dt) {
      dt = Math.min(Math.max(dt || 0, 0), 0.25);
      clock += dt;
      if (s.phase === 'board') {
        var done = false;
        try { done = P().tick(s.board, dt, online); } catch (e) { console.error('plateau', e); done = true; }
        sendBoard(false);
        if (done) startRound(s.idx);
        return;
      }
      if (s.phase === 'intro') {
        if (s.timer > 1) checkReady();
        s.timer -= dt;
        if (s.timer <= 0) { s.phase = 'game'; s.timer = 0; pushMeta(); sendSnapshots(true); }
        return;
      }
      if (s.phase === 'game' && s.state) {
        var g = game(), res = null;
        if (s.ending) {
          s.timer -= dt;
          sendSnapshots(false);
          if (s.timer <= 0) finishRound(s.pending);
          return;
        }
        runBots();
        try { res = g.hostTick(s.state, dt); } catch (e) { console.error('hostTick', e); s.error = 'Erreur dans le jeu ' + g.n + '.'; res = { ranking: s.gamePids.slice(), skipped: true }; }
        sendSnapshots(false);
        if (res && (res.ranking || res.ranks || res.coop)) { s.ending = true; s.pending = res; s.timer = ENDING_S; pushMeta(); sendSnapshots(true); }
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
