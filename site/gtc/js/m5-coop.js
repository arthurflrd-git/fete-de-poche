/* Grand Thune City — module 5 : coopération en ligne (2 à 4 joueurs), sans DOM.
 *
 * Principe : l'hôte fait tourner LA simulation. Le monde (argent du gang, propriétés, usines,
 * recherche, marché, étoiles de police) est unique et partagé. Chaque joueur possède une
 * « tranche » personnelle (position, voiture, santé, armes, XP/niveau, points de compétence,
 * GPS, contrats) rangée dans st.coop.players[id].s. Pour simuler un joueur, l'hôte échange sa
 * tranche avec les champs de st (st.player, st.xp…) : tous les modules 1 à 4 fonctionnent donc
 * sans modification « multijoueur ».
 *
 * Étoiles de police : PARTAGÉES par l'équipe (un seul niveau de recherche pour le gang).
 * La police poursuit en priorité celui qui a fait monter les étoiles ; s'il se planque dans une
 * propriété, elle se rabat sur le coéquipier dehors le plus proche de la dernière position connue.
 *
 * Le transport est abstrait (PeerJS dans le navigateur, file mémoire dans les tests) :
 *   hôte   : transport.send(peer, msg), transport.broadcast(msg), transport.close(peer)
 *   invité : transport.send(msg)
 */
var BetonCoop = (function () {
  'use strict';
  var Core = BetonCore, V = BetonVille, E = BetonEco, A = BetonAction;
  var COOP_KEY = 'beton.coop.v1', ME_KEY = 'beton.coopme.v1', MAX = 4;
  var COLORS = ['#FF3D8B', '#5EF0FF', '#FFD23F', '#7CFF6B'];
  var ST_KEYS = ['player', 'xp', 'xpFrac', 'level', 'sp', 'waypoint', 'missions', 'job', 'garde'];
  var RT_KEYS = ['playerCar', 'inside', 'attackCd', 'hurtT', 'gps', 'gpsT'];
  var PERSONAL = /^(hurt|busted|wasted|level|empty|arrived|nowitness|weapon|enterCar|exitCar|enterProp|leaveProp|mission|missionOk|missionFail|pickup|heist|ambush|jobStart|jobOk|jobFail|jobStep|raceCp|noExit|customs|vetement|defiPhoto|esquive|esquiveOk|radar|repeche|accroche|pizza|large)$/;
  var ONESHOT = ['enter', 'attackPressed', 'weapon', 'esquive'];
  var FAST_MS = 50, SLOW_MS = 2000, GRID_MS = 100, GUEST_TIMEOUT = 12000;

  function r1(v) { return Math.round(v * 10) / 10; }
  function nb(v, max) { v = +v; return v >= -max && v <= max ? v : 0; } // nombre reçu du réseau : borné, jamais NaN ni infini
  /* Réglages d'une action reçue du réseau : ni nombre infini, ni nom piégé (« constructor », « __proto__ »…), ni objet sans fond. */
  function sain(v, prof) {
    if (typeof v === 'number') return isFinite(v) ? v : 0; if (typeof v === 'string') return v in {} ? '' : v.slice(0, 200); if (!v || typeof v !== 'object') return typeof v === 'boolean' ? v : null; if (prof > 3) return null;
    if (Array.isArray(v)) return v.slice(0, 200).map(function (x) { return sain(x, prof + 1); });
    var o = {}, n = 0; for (var k in v) if (!(k in {}) && n++ < 60) o[k] = sain(v[k], prof + 1); return o;
  }
  function r2(v) { return Math.round(v * 100) / 100; }
  function cleanName(n) { n = String(n || '').replace(/[<>&"]/g, '').trim().slice(0, 16); return n || 'Inconnu'; }
  function cleanId(id) { id = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40); return id || null; }
  function newId() { var s = 'p'; for (var i = 0; i < 12; i++) s += 'abcdefghijkmnopqrstuvwxyz23456789'.charAt(Math.floor(Math.random() * 33)); return s; }

  /* ================= tranches personnelles ================= */
  function freshLive() { return { playerCar: null, inside: null, attackCd: 0, hurtT: 10, gps: null, gpsT: 0 }; }
  /** @param {Partie} st @returns {Coop} */
  function coop(st) { if (!st.coop) st.coop = /** @type {any} */ ({ host: null, players: {}, cur: null, heat: null }); return /** @type {Coop} */ (st.coop); }
  /** @param {Partie} st */
  function rec(st, id) { return st.coop && st.coop.players[id]; }
  /** @param {Partie} st */
  function sync(st) { // recopie les champs courants dans la tranche active (sans échanger)
    var c = coop(st), r = c.cur && c.players[c.cur]; if (!r) return;
    for (var i = 0; i < ST_KEYS.length; i++) r.s[ST_KEYS[i]] = st[ST_KEYS[i]];
    if (!r.live) r.live = freshLive();
    for (i = 0; i < RT_KEYS.length; i++) r.live[RT_KEYS[i]] = st.rt[RT_KEYS[i]];
  }
  /** @param {Partie} st */
  function swapIn(st, id) {
    var c = coop(st); Core.ensureRuntime(st);
    if (c.cur === id) return;
    sync(st);
    var r = c.players[id]; if (!r) return;
    if (!r.live) r.live = freshLive();
    for (var i = 0; i < ST_KEYS.length; i++) st[ST_KEYS[i]] = r.s[ST_KEYS[i]];
    for (i = 0; i < RT_KEYS.length; i++) st.rt[RT_KEYS[i]] = r.live[RT_KEYS[i]];
    c.cur = id;
  }
  /** @param {Partie} st */
  function online(st) { var c = coop(st), o = []; for (var id in c.players) if (c.players[id].online) o.push(id); o.sort(function (a, b) { return a === c.host ? -1 : b === c.host ? 1 : (c.players[a].joined || 0) - (c.players[b].joined || 0); }); return o; }
  /** @param {Partie} st */
  function freeColor(st) {
    var used = {}, c = coop(st);
    for (var id in c.players) if (c.players[id].online) used[c.players[id].col] = 1;
    for (var i = 0; i < COLORS.length; i++) if (!used[COLORS[i]]) return COLORS[i];
    return COLORS[0];
  }
  /** @param {Partie} st */
  function blankSlice(st, near, me) {
    var lv = me && me.level > 0 ? Math.min(50, me.level | 0) : 1;
    var sp = me && me.sp >= 0 ? Math.min(60, me.sp | 0) : 0;
    var p = { x: near.x, y: near.y, a: -Math.PI / 2, hp: 100, armor: 0, weapon: 'poings', ammo: Core.munitions({}).ammo, car: null };
    var s = { player: p, xp: me && me.xp >= 0 ? Math.min(me.xp | 0, E.xpNeed(lv) - 1) : 0, xpFrac: 0, level: lv, sp: sp, waypoint: null, missions: { offers: [], active: null, done: 0, refresh: 0 }, job: null };
    if (typeof BetonScene !== 'undefined') s.garde = BetonScene.nettoyer(me && me.garde); // armoire apportée par le joueur
    return s;
  }

  /* ================= monde coop ================= */
  function newWorld(seed, host) {
    var st = Core.newGame(seed);
    Core.skipTutorial(st); Core.drain(st);
    st.money.propre = 4000;
    var c = coop(st), id = cleanId(host.id) || newId();
    c.host = id;
    var s = blankSlice(st, st.player, host.me || (host.garde ? { garde: host.garde } : null)); // sa tenue le suit ; son niveau repart de zéro avec le monde
    s.player = st.player; s.player.hp = 100;
    c.players[id] = { id: id, name: cleanName(host.name), col: COLORS[0], online: true, joined: 0, s: s, live: freshLive() };
    c.cur = null; swapIn(st, id);
    st.player.hp = E.maxHp(st);
    return st;
  }
  /* Ajoute (ou fait revenir) un joueur. Renvoie la fiche, ou null si la partie est pleine. */
  /** @param {Partie} st */
  function addPlayer(st, id, name, me) {
    var c = coop(st), r = c.players[id]; V.suivre(st);
    if (!r && online(st).length >= MAX) return null;
    if (r && !r.online && online(st).length >= MAX) return null;
    var keep = c.cur; sync(st);
    var hostRec = c.players[c.host], hp = hostRec ? hostRec.s.player : st.player;
    if (!r) {
      var o = V.aTerre(hp.x + 26, hp.y + 18); // l'hôte est peut-être en mer ou en vol
      r = c.players[id] = { id: id, name: cleanName(name), col: freeColor(st), online: true, joined: Date.now(), s: blankSlice(st, o, me), live: freshLive() };
      r.isNew = true;
    } else {
      r.online = true; r.name = cleanName(name || r.name); r.live = freshLive(); r.isNew = false; r.joined = Date.now();
      var taken = false; for (var k in c.players) if (k !== id && c.players[k].online && c.players[k].col === r.col) taken = true;
      if (taken) r.col = freeColor(st);
      r.s.player.car = r.s.player.para = null; // la voiture n'a pas survécu au départ : le perso revient à pied, au même endroit
      var q = V.aTerre(r.s.player.x, r.s.player.y); r.s.player.x = q.x; r.s.player.y = q.y;
      if (me && me.garde && typeof BetonScene !== 'undefined') r.s.garde = BetonScene.fusion(r.s.garde, me.garde);
    }
    r.input = {}; r.claim = null; r.seen = Date.now();
    swapIn(st, id); if (st.player.hp <= 0) st.player.hp = E.maxHp(st);
    swapIn(st, keep || c.host);
    Core.emit(st, 'coop', { text: r.name + (r.isNew ? ' rejoint le gang' : ' est de retour'), kind: 'good' });
    return r;
  }
  /** @param {Partie} st */
  function removePlayer(st, id) {
    var c = coop(st), r = c.players[id]; if (!r || !r.online || id === c.host) return;
    var keep = c.cur === id ? c.host : c.cur; V.suivre(st);
    swapIn(st, id);
    V.lacherVehicule(st);
    st.rt.inside = null;
    sync(st);
    r.online = false; r.input = {}; r.claim = null;
    swapIn(st, keep);
    if (c.heat === id) c.heat = null;
    Core.emit(st, 'coop', { text: r.name + ' a quitté la partie (progression gardée)', kind: 'info' });
  }

  /** @param {Partie} st */
  function cumXP(st) { var t = st.xp + (st.xpFrac || 0); for (var l = 1; l < st.level; l++) t += E.xpNeed(l); return t; }
  /** @param {Partie} st */
  function tag(st, from, who, onlyPersonal) {
    var ev = st.rt.events;
    for (var i = Math.max(0, from); i < ev.length; i++) {
      var d = ev[i].data; if (!d || d.who != null) continue;
      if (onlyPersonal && !PERSONAL.test(ev[i].type)) continue;
      d.who = who;
    }
  }
  function posOf(r) { return V.ancre(r.s.player, r.live); }
  /** @param {Partie} st */
  function chooseFocus(st, ids) {
    var c = coop(st), cand = [];
    for (var i = 0; i < ids.length; i++) { var r = c.players[ids[i]]; if (!r.live.inside && r.s.player.hp > 0) cand.push(ids[i]); }
    if (!cand.length) return c.heat && ids.indexOf(c.heat) >= 0 ? c.heat : ids[0];
    if (st.wanted.lvl > 0) {
      if (c.heat && cand.indexOf(c.heat) >= 0) return c.heat;
      var best = cand[0], bd = 1e12;
      for (i = 0; i < cand.length; i++) { var p = posOf(c.players[cand[i]]), d = Math.hypot(p.x - st.wanted.lx, p.y - st.wanted.ly); if (d < bd) { bd = d; best = cand[i]; } }
      c.heat = best;
      return best;
    }
    return c.heat && cand.indexOf(c.heat) >= 0 ? c.heat : (cand.indexOf(c.host) >= 0 ? c.host : cand[0]);
  }
  /* L'invité est maître de son propre déplacement (fluidité) ; l'hôte vérifie la vraisemblance. */
  /** @param {Partie} st */
  function applyClaim(st, r) {
    var cl = r.claim; r.claim = null;
    if (!cl || st.rt.inside) return;
    var pl = st.player, pc = st.rt.playerCar;
    if (pl.car && pc && cl.car) {
      if (Math.hypot(cl.car.x - pc.x, cl.car.y - pc.y) < 170) { var CC = V.CARS[pc.type] || V.CARS.berline; pc.x = cl.car.x; pc.y = cl.car.y; pc.a = cl.car.a; pc.v = Math.max(-CC.v * 2.4, Math.min(CC.v * 2.4, cl.car.v)); if (CC.vol) pc.h = cl.car.h; pl.x = pc.x; pl.y = pc.y; pl.a = pc.a; }
    } else if (!pl.car && !cl.car) {
      if (Math.hypot(cl.x - pl.x, cl.y - pl.y) < 120) { var o = pl.para ? cl : V.pushOut(cl.x, cl.y, 8); pl.x = o.x; pl.y = o.y; pl.a = cl.a; pl.moving = cl.m || 0; }
    }
  }
  /* Un pas de simulation coop (côté hôte). inputs : { id: input } — sinon r.input. */
  /** @param {Partie} st @param {number} dt @param {{ [id: string]: Commandes }=} inputs */
  function step(st, dt, inputs) {
    Core.ensureRuntime(st); V.suivre(st);
    if (!(dt > 0)) return;
    if (dt > 0.05) dt = 0.05;
    var c = coop(st), ids = online(st), rt = st.rt, i, r, mark;
    for (i = 0; i < ids.length; i++) {
      r = c.players[ids[i]];
      var inp = (inputs && inputs[ids[i]]) || r.input || {};
      swapIn(st, ids[i]);
      mark = rt.events.length;
      var lvl0 = st.wanted.lvl;
      Core.stepMe(st, dt, inp);
      if (ids[i] !== c.host) applyClaim(st, r);
      if (st.wanted.lvl > lvl0 + 0.01) c.heat = ids[i];
      tag(st, mark, ids[i], false);
      for (var k = 0; k < ONESHOT.length; k++) if (inp[ONESHOT[k]]) inp[ONESHOT[k]] = ONESHOT[k] === 'weapon' ? null : false;
    }
    var focus = chooseFocus(st, ids), anc = [], ins = [];
    for (i = 0; i < ids.length; i++) { r = c.players[ids[i]]; if (c.cur === ids[i]) sync(st); anc.push(posOf(r)); if (r.live.inside) ins.push(r.live.inside); }
    rt.anchors = anc; rt.insides = ins;
    swapIn(st, focus);
    mark = rt.events.length;
    var x0 = cumXP(st);
    Core.stepWorld(st, dt);
    tag(st, mark, focus, true);
    var gain = cumXP(st) - x0;
    // l'XP « business » (ventes, descente repoussée) profite à tout le gang
    if (gain > 0) for (i = 0; i < ids.length; i++) if (ids[i] !== focus) { swapIn(st, ids[i]); mark = rt.events.length; E.addXP(st, gain); tag(st, mark, ids[i], false); }
    swapIn(st, c.host);
  }
  /* Action d'un joueur précis (achat, construction…), exécutée dans sa tranche. */
  /** @param {Partie} st */
  function applyAs(st, id, name, args) {
    var c = coop(st); if (!c.players[id] || !c.players[id].online) return { ok: false, why: 'Joueur inconnu' };
    if (name === 'skipTuto') return { ok: false, why: '?' };
    var keep = c.cur; swapIn(st, id);
    var mark = st.rt.events.length, res;
    try { res = Core.applyAction(st, name, args || {}); } catch (e) { res = { ok: false, why: 'Action impossible' }; }
    tag(st, mark, id, false);
    swapIn(st, keep);
    return res || { ok: true };
  }
  /* Autres joueurs, pour l'affichage (corps à pied, pseudo, pastille sur la carte). */
  /** @param {Partie} st */
  function mates(st, me) {
    var c = coop(st), out = [], ids = online(st);
    for (var i = 0; i < ids.length; i++) {
      if (ids[i] === me) continue;
      var r = c.players[ids[i]], live = c.cur === ids[i] ? st.rt : r.live, p = c.cur === ids[i] ? st.player : r.s.player;
      var pc = live.playerCar;
      out.push({ id: ids[i], name: r.name, col: r.col, x: pc && p.car ? pc.x : p.x, y: pc && p.car ? pc.y : p.y, a: p.a, carId: pc && p.car ? pc.id : 0, inside: live.inside || '', moving: p.moving || 0, w: p.weapon, hp: p.hp, r: p.roule && p.roule > 0 ? r2(p.roule) : 0, ra: r2(p.ra || 0), ph: p.para ? r1(p.para.h) : undefined });
    }
    return out;
  }

  /* ================= sauvegardes ================= */
  /** @param {Partie} st */
  function serializeWorld(st) {
    sync(st);
    st.savedAt = Date.now();
    var c = coop(st), ids = online(st), keep = c.cur;
    for (var i = 0; i < ids.length; i++) { swapIn(st, ids[i]); V.beforeSave(st); }
    swapIn(st, keep);
    return JSON.stringify(st, function (k, v) { return k === 'rt' || k === 'live' || k === 'input' || k === 'claim' || k === 'regionPerdue' ? undefined : v; });
  }
  function deserializeWorld(str) {
    var raw = typeof str === 'string' ? JSON.parse(str) : str;
    if (!raw || !raw.coop || !raw.coop.host || !raw.coop.players || !raw.coop.players[raw.coop.host]) throw new Error('sauvegarde coop invalide');
    var players = raw.coop.players, host = raw.coop.host;
    var st = Core.deserialize(raw);
    st.coop = { host: host, players: players, cur: null, heat: null };
    for (var id in players) {
      var r = players[id]; r.online = id === host; r.live = freshLive(); r.input = {}; r.claim = null;
      if (!r.s || !r.s.player) { delete players[id]; continue; }
      if (st.regionPerdue) { r.s.player.x = null; r.s.player.car = null; r.s.waypoint = null; } // région inconnue de cette version : départ au point de départ
      Core.reparer(r.s.player);
      var o = id === host && r.s.player.car ? V.pushOut(r.s.player.x, r.s.player.y, 8) : V.aTerre(r.s.player.x, r.s.player.y); r.s.player.x = o.x; r.s.player.y = o.y;
      if (!r.s.missions) r.s.missions = { offers: [], active: null, done: 0, refresh: 0 };
      r.s.job = null; if (typeof BetonScene !== 'undefined') r.s.garde = BetonScene.nettoyer(r.s.garde); Core.munitions(r.s.player); r.s.player.roule = 0;
    }
    swapIn(st, host);
    return st;
  }
  /** @param {Partie} st @param {Stockage=} storage */
  function saveWorld(st, storage) { try { (storage || localStorage).setItem(COOP_KEY, serializeWorld(st)); return true; } catch (e) { return false; } }
  function loadWorld(storage) { try { var s = (storage || localStorage).getItem(COOP_KEY); return s ? deserializeWorld(s) : null; } catch (e) { return null; } }
  function hasWorld(storage) { try { return !!(storage || localStorage).getItem(COOP_KEY); } catch (e) { return false; } }
  function worldInfo(storage) {
    try {
      var s = (storage || localStorage).getItem(COOP_KEY); if (!s) return null;
      var o = JSON.parse(s), n = 0; for (var k in o.coop.players) n++;
      return { day: o.day, players: n, money: (o.money.propre || 0) + (o.money.sale || 0), props: Object.keys(o.props || {}).length, savedAt: o.savedAt };
    } catch (e) { return null; }
  }
  /* Progression personnelle (chaque appareil) : identifiant stable, pseudo, niveau, XP. */
  function loadMe(storage) {
    /** @type {any} */
    var me = null;
    try { me = JSON.parse((storage || localStorage).getItem(ME_KEY) || 'null'); } catch (e) { me = null; }
    if (!me || !cleanId(me.id)) me = { v: 1, id: newId(), name: '', level: 1, xp: 0, xpFrac: 0, sp: 0, games: 0 };
    return me;
  }
  function saveMe(me, storage) { try { (storage || localStorage).setItem(ME_KEY, JSON.stringify(me)); return true; } catch (e) { return false; } }
  function meFromSlice(me, s) { if (!s) return me; me.level = s.level; me.xp = s.xp; me.xpFrac = s.xpFrac || 0; me.sp = s.sp; if (s.garde) me.garde = s.garde; return me; }

  /* ================= instantanés ================= */
  /** @param {Partie} st */
  function sliceFor(st, id) { var c = coop(st); return c.cur === id ? { s: { player: st.player, xp: st.xp, xpFrac: st.xpFrac, level: st.level, sp: st.sp, waypoint: st.waypoint, missions: st.missions, job: st.job }, live: st.rt } : c.players[id]; }
  /** @param {Partie} st */
  function storyLite(st) { var a = st.story && st.story.active; return a ? { id: a.id, i: a.i, t: r1(a.t), ts: r1(a.ts), app: a.app, tgt: a.tgt, prog: r2(a.prog || 0), tl: a.tl != null ? r1(a.tl) : null, left: a.left || 0, sub: a.sub || null, drop: a.drop || null, tcar: a.tcar || 0, mcar: a.mcar || 0, ally: a.ally || 0, vip: a.vip || 0, j: a.j || null, an: a.an || undefined, larg: a.larg || undefined, col: a.col || undefined, d: a.larg ? { i: a.d.i } : undefined, objs: a.objs ? a.objs.filter(function (o) { return !o.pris; }).map(function (o) { return { k: o.k, x: Math.round(o.x), y: Math.round(o.y), h: o.h || 0 }; }) : null } : null; }
  /* Région de la partie dans les messages : rien pour Port-Lagune (aucun octet de plus), son identifiant ailleurs. */
  /** @param {Partie} st */
  function regionCode(st) { return st.region && st.region !== BetonRegions.DEFAUT ? st.region : undefined; }
  /** @param {Partie} st */
  function fastSnap(st, id, withGrid) {
    var rt = st.rt, r = sliceFor(st, id), me = r.s.player, live = r.live, pc = live.playerCar;
    var cx = pc && me.car ? pc.x : me.x, cy = pc && me.car ? pc.y : me.y, R = 1700, i;
    var cars = [], peds = [], b = [];
    for (i = 0; i < rt.cars.length; i++) {
      var c = rt.cars[i]; if (Math.abs(c.x - cx) > R || Math.abs(c.y - cy) > R) continue;
      cars.push([c.id, c.type, c.col, r1(c.x), r1(c.y), r2(c.a), r1(c.v), c.drv || 0, c.siren ? 1 : 0, Math.round(c.hp), Math.round(c.maxhp), c.burnT != null ? r1(c.burnT) : null, c.skid ? 1 : 0, c.cm || 0, (c.brk ? 1 : 0) | (c.boost > 0 ? 2 : 0) | (c.fatigue ? 4 : 0) | (c.colle > 0 ? 8 : 0) | (c.panne ? 16 : 0) | (c.toile ? 32 : 0), c.look || 0, c.h > 0 ? r1(c.h) : 0]);
    }
    for (i = 0; i < rt.peds.length; i++) {
      var p = rt.peds[i]; if (Math.abs(p.x - cx) > R || Math.abs(p.y - cy) > R) continue;
      peds.push([p.id, p.kind, p.col, p.skin, r1(p.x), r1(p.y), r2(p.a || 0), p.mode, p.hostile ? 1 : 0, r1(p.vx || 0), r1(p.vy || 0), p.gang || 0, Math.round(p.hp), p.guard ? r2(p.susp || 0) : -1, p.swat ? 1 : p.fare ? 2 : p.ami ? 3 : 0, p.geste || p.qui || p.petit || p.patient || p.renc || p.acc || p.assis ? { g: p.geste, a: p.acc || undefined, s: p.assis || undefined, q: p.qui, p: p.petit ? 1 : 0, m: p.patient ? 1 : 0, r: p.renc || 0 } : 0]);
    }
    for (i = 0; i < rt.bullets.length; i++) { var q = rt.bullets[i]; b.push([r1(q.x), r1(q.y), Math.round(q.vx), Math.round(q.vy), q.from, q.arme || 0]); }
    var snap = {
      k: 's', rg: regionCode(st), t: r2(st.t), clock: r2(st.clock), day: st.day, money: [Math.round(st.money.propre), Math.round(st.money.sale)],
      w: [r2(st.wanted.lvl), st.wanted.seen ? 1 : 0, r1(st.wanted.unseen || 0)], rn: typeof BetonVie !== 'undefined' && st.vie ? BetonVie.rencLite(st) : null, raid: st.raid, heli: rt.heli ? [r1(rt.heli.x), r1(rt.heli.y), r1(rt.heli.a)] : null,
      pl: mates(st, id), cars: cars, peds: peds, b: b,
      me: { player: me, xp: r.s.xp, xpFrac: r.s.xpFrac, level: r.s.level, sp: r.s.sp, waypoint: r.s.waypoint, missions: r.s.missions, job: r.s.job || null, inside: live.inside || null, carId: pc && me.car ? pc.id : 0, gps: live.gps || null },
      res: st.research, sa: storyLite(st), wx: st.weather ? st.weather.k : 'clair', tw: st.turf ? { war: st.turf.war, atk: st.turf.atk } : null
    };
    if (withGrid && live.inside && st.props[live.inside]) snap.g = { pid: live.inside, grid: st.props[live.inside].grid, power: st.props[live.inside].power };
    return snap;
  }
  /* Tenues portées : envoi lent (2 s, ou tout de suite après une action), jamais à chaque image. */
  /** @param {Partie} st */
  function gardes(st) { var c = coop(st), o = {}, ids = online(st); for (var i = 0; i < ids.length; i++) o[ids[i]] = c.cur === ids[i] ? st.garde : c.players[ids[i]].s.garde; return o; }
  /** @param {Partie} st */
  function slowSnap(st) {
    var story = st.story ? { done: st.story.done, flags: st.story.flags, preps: st.story.preps } : null;
    return { k: 'w', props: st.props, research: st.research, market: st.market, stats: st.stats, raidCd: st.raidCd, story: story, side: st.side, garage: st.garage, staff: st.staff, decor: st.decor, bourse: st.bourse, turf: st.turf ? st.turf.d : null, vie: st.vie || null, large: st.large || null, regions: st.regions || undefined, echec: st.rt && st.rt.echec || null, gardes: gardes(st) };
  }

  /* ----- allègement : après un envoi complet, seules les valeurs changées partent (liaison fiable et ordonnée).
   * n = numéro du message, d = 1 si allégé. Ligne allégée : [id, masque des colonnes changées, valeurs…].
   * Un numéro manquant met l'invité en attente du prochain envoi complet (toutes les PLEIN images, 2 s environ). */
  var PLEIN = 30, LOURDS = ['res', 'raid', 'sa', 'rn', 'tw'], LOURDSME = ['missions', 'gps', 'waypoint', 'job'];
  function pareil(a, b) { return a === b || (a && b && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b)); }
  function lignesD(avant, lignes) {
    var out = [], i, j, r, v, o, mq; for (i = 0; i < lignes.length; i++) {
      r = lignes[i]; v = avant[r[0]]; if (!v || v.length !== r.length || r.length > 30) { out.push([r[0], -1].concat(r.slice(1))); continue; }
      o = [r[0], 0]; mq = 0; for (j = 1; j < r.length; j++) if (!pareil(v[j], r[j])) { mq |= 1 << (j - 1); o.push(r[j]); } o[1] = mq; if (!mq) o.length = 1; out.push(o);
    } return out;
  }
  function lignesR(avant, lignes) {
    var out = [], i, j, k, d, r; for (i = 0; i < lignes.length; i++) {
      d = lignes[i]; if (!Array.isArray(d)) return null; if (d[1] === -1) { out.push([d[0]].concat(d.slice(2))); continue; }
      r = avant[d[0]]; if (!r) return null; r = r.slice(); if (d.length > 1) for (j = 1, k = 2; j < r.length; j++) if (d[1] & (1 << (j - 1))) r[j] = d[k++]; out.push(r);
    } return out;
  }
  function parId(l) { var o = Object.create(null); for (var i = 0; i < l.length; i++) o[l[i][0]] = l[i]; return o; }
  function alleger(m, s) { // m = mémoire de cette liaison, s = instantané complet ; rend le message à envoyer
    var cars = parId(s.cars), peds = parId(s.peds), i, k, t, plein = !m.n || m.n % PLEIN === 0, o = s, tx = {};
    for (i = 0; i < LOURDS.length; i++) tx[LOURDS[i]] = JSON.stringify(s[LOURDS[i]] === undefined ? null : s[LOURDS[i]]);
    for (i = 0; i < LOURDSME.length; i++) tx['me.' + LOURDSME[i]] = JSON.stringify(s.me[LOURDSME[i]] === undefined ? null : s.me[LOURDSME[i]]);
    if (!plein) {
      o = {}; for (k in s) o[k] = s[k]; o.me = {}; for (k in s.me) o.me[k] = s.me[k]; o.d = 1; o.id = [];
      o.cars = lignesD(m.cars, s.cars); o.peds = lignesD(m.peds, s.peds);
      for (t in tx) if (tx[t] === m.tx[t] && tx[t].length > 4) { o.id.push(t); if (t.indexOf('me.') === 0) delete o.me[t.slice(3)]; else delete o[t]; }
    }
    m.cars = cars; m.peds = peds; m.tx = tx; m.n = (m.n || 0) + 1; o.n = m.n; return o;
  }
  function retablir(m, s) { // rend l'instantané complet, ou null s'il manque un message
    var i, t, v;
    if (s.d) {
      if (!m.cars || s.n !== m.n + 1 || !Array.isArray(s.id)) { m.cars = null; return null; }
      s.cars = lignesR(m.cars, s.cars); s.peds = lignesR(m.peds, s.peds); if (!s.cars || !s.peds) { m.cars = null; return null; }
      for (i = 0; i < s.id.length; i++) { t = s.id[i]; v = m.tx[t]; if (v === undefined) continue; v = JSON.parse(v); if (t.indexOf('me.') === 0) s.me[t.slice(3)] = v; else s[t] = v; }
    }
    m.cars = parId(s.cars); m.peds = parId(s.peds); m.n = s.n; m.tx = {};
    for (i = 0; i < LOURDS.length; i++) m.tx[LOURDS[i]] = JSON.stringify(s[LOURDS[i]] === undefined ? null : s[LOURDS[i]]);
    for (i = 0; i < LOURDSME.length; i++) m.tx['me.' + LOURDSME[i]] = JSON.stringify(s.me[LOURDSME[i]] === undefined ? null : s.me[LOURDSME[i]]);
    return s;
  }

  /* ================= hôte ================= */
  /** @param {Partie} st */
  function Host(st, transport) {
    this.st = st; this.tr = transport; this.peers = {}; this.started = false;
    this.fastT = 0; this.slowT = 0; this.gridT = 0; this.outEv = []; this.lobbyCb = null; this.code = '';
  }
  Host.prototype.lobby = function () {
    var c = coop(this.st), out = /** @type {any[]} */ ([{ id: c.host, name: c.players[c.host].name, col: c.players[c.host].col, host: true }]);
    for (var k in this.peers) { var p = this.peers[k]; if (p.id) out.push({ id: p.id, name: p.name, col: (c.players[p.id] && c.players[p.id].online && c.players[p.id].col) || COLORS[out.length % COLORS.length], back: !!(c.players[p.id] && !c.players[p.id].isNew && this.started) }); }
    return out;
  };
  Host.prototype.pushLobby = function () {
    var l = this.lobby();
    this.tr.broadcast({ k: 'lobby', players: l, started: this.started, code: this.code });
    if (this.lobbyCb) this.lobbyCb(l);
  };
  Host.prototype.onConnect = function (peer) { this.peers[peer] = { id: null, name: '', seen: Date.now() }; };
  Host.prototype.onClose = function (peer) {
    var p = this.peers[peer]; if (!p) return;
    delete this.peers[peer];
    if (p.id && this.started) removePlayer(this.st, p.id);
    this.pushLobby();
  };
  Host.prototype.welcome = function (peer) {
    var p = this.peers[peer], r = addPlayer(this.st, p.id, p.name, p.me);
    if (!r) { this.tr.send(peer, { k: 'bye', why: 'La partie est pleine (4 joueurs max).' }); this.tr.close(peer); delete this.peers[peer]; return; }
    p.name = r.name; p.mem = {}; // nouvel arrivant : le premier envoi est complet
    this.tr.send(peer, { k: 'welcome', id: p.id, host: coop(this.st).host, world: serializeWorld(this.st), back: !r.isNew });
  };
  Host.prototype.onMessage = function (peer, m) {
    var p = this.peers[peer], st = this.st, c = coop(st);
    if (!p || !m || typeof m !== 'object') return;
    p.seen = Date.now();
    if (m.k === 'hello') {
      var id = cleanId(m.id);
      if (!id || id === c.host) { this.tr.send(peer, { k: 'bye', why: 'Identifiant invalide.' }); this.tr.close(peer); delete this.peers[peer]; return; }
      for (var k in this.peers) if (k !== peer && this.peers[k].id === id) { this.tr.close(k); this.onClose(k); } // reconnexion : on remplace l'ancienne liaison
      var count = 1; for (k in this.peers) if (this.peers[k].id) count++;
      if (count >= MAX + 1 || (this.started && online(st).length >= MAX && !(c.players[id] && c.players[id].online))) { this.tr.send(peer, { k: 'bye', why: 'La partie est pleine (4 joueurs max).' }); this.tr.close(peer); delete this.peers[peer]; return; }
      p.id = id; p.name = cleanName(m.name); p.me = m.me || null;
      if (this.started) this.welcome(peer);
      this.pushLobby();
      return;
    }
    if (!p.id || !this.started) return;
    var r = c.players[p.id]; if (!r || !r.online) return;
    r.seen = Date.now();
    if (m.k === 'in' && m.i) {
      var i = m.i, prev = r.input || {};
      r.input = {
        mx: nb(i.mx, 2), my: nb(i.my, 2), abs: !!i.abs, sprint: !!i.sprint, hb: !!i.hb, brake: !!i.brake, attack: !!i.attack, nitro: !!i.nitro,
        attackPressed: !!i.attackPressed || !!prev.attackPressed, enter: !!i.enter || !!prev.enter, weapon: typeof i.weapon === 'string' && Object.prototype.hasOwnProperty.call(A.WEAPONS, i.weapon) ? i.weapon : prev.weapon || null, esquive: !!i.esquive || !!prev.esquive,
        aim: i.aim && isFinite(i.aim.x) && isFinite(i.aim.y) ? { x: nb(i.aim.x, 1e5), y: nb(i.aim.y, 1e5) } : null, face: typeof i.face === 'number' && isFinite(i.face) ? i.face : null, aiming: !!i.aiming
      };
      if (m.rg !== regionCode(st)) { r.claim = null; r.input.enter = r.input.attackPressed = false; } // commande partie avant le voyage : position d'une autre région
      else if (m.c && isFinite(m.c.x) && isFinite(m.c.y)) r.claim = { x: +m.c.x, y: +m.c.y, a: nb(m.c.a, 1e4), m: nb(m.c.m, 2), car: m.c.car && isFinite(m.c.car.x) && isFinite(m.c.car.y) ? { x: +m.c.car.x, y: +m.c.car.y, a: nb(m.c.car.a, 1e4), v: nb(m.c.car.v, 1e4), h: Math.max(0, Math.min(900, nb(m.c.car.h, 1e4))) } : null };
    } else if (m.k === 'act') {
      var res = m.rg !== regionCode(st) && /^(waypoint|voyage)$/.test(m.n) ? { ok: false, why: 'Le groupe est déjà parti' } : applyAs(st, p.id, String(m.n || ''), sain(m.a, 0) || {});
      this.tr.send(peer, { k: 'ar', q: m.q, n: m.n, r: res });
      this.slowT = SLOW_MS; // l'état partagé a pu changer : prochain envoi complet tout de suite
    }
  };
  Host.prototype.start = function () {
    if (this.started) return;
    this.started = true;
    for (var k in this.peers) if (this.peers[k].id) this.welcome(k);
    this.pushLobby();
  };
  /* Avance la simulation et envoie les instantanés. now en millisecondes. */
  Host.prototype.step = function (dt, hostInput, now) {
    var st = this.st, c = coop(st), rt;
    if (this.started) {
      c.players[c.host].input = hostInput || {};
      var left = Math.min(dt, 0.1);
      while (left > 1e-4) { var d = Math.min(0.033, left); step(st, d); left -= d; }
    } else {
      Core.ensureRuntime(st);
    }
    rt = st.rt;
    // événements à relayer aux invités (copie, l'interface de l'hôte vide la file ensuite)
    for (var i = 0; i < rt.events.length; i++) { var ev = rt.events[i]; if (!ev.sent) { ev.sent = 1; this.outEv.push(ev); } }
    if (!this.started) return;
    now = now || Date.now();
    // invités silencieux trop longtemps : déconnectés
    for (var k in this.peers) { var p = this.peers[k]; if (now - p.seen > GUEST_TIMEOUT) { this.tr.close(k); this.onClose(k); } }
    this.fastT += dt * 1000; this.slowT += dt * 1000; this.gridT += dt * 1000;
    if (this.slowT >= SLOW_MS) { this.slowT = 0; this.tr.broadcast(slowSnap(st)); }
    if (this.fastT >= FAST_MS) {
      this.fastT = 0;
      var grid = this.gridT >= GRID_MS; if (grid) this.gridT = 0;
      var evs = this.outEv.splice(0, this.outEv.length).slice(-60);
      for (k in this.peers) { var q = this.peers[k]; if (!q.id || !c.players[q.id] || !c.players[q.id].online) continue; var s = fastSnap(st, q.id, grid); s = alleger(q.mem || (q.mem = {}), s); if (evs.length) s.ev = evs; this.tr.send(k, s); }
    }
  };
  Host.prototype.end = function (why) { this.tr.broadcast({ k: 'bye', why: why || 'L\u2019hôte a quitté la partie. Elle est sauvegardée chez lui.' }); };

  /* ================= invité ================= */
  function Guest(transport, me) {
    this.tr = transport; this.me = me; this.st = null; this.id = me.id; this.buf = []; this.sendT = 0; this.q = 0; this.pending = {};
    this.lobby = []; this.started = false; this.lastMsg = Date.now(); this.oneshot = {}; this.on = {}; this.insideT = 0; this.myCarId = 0;
  }
  Guest.prototype.hello = function () { this.tr.send({ k: 'hello', id: this.me.id, name: this.me.name, me: { level: this.me.level, xp: this.me.xp, xpFrac: this.me.xpFrac, sp: this.me.sp, garde: this.me.garde || undefined } }); };
  Guest.prototype.emit = function (name, a) { if (this.on[name]) this.on[name](a); };
  Guest.prototype.onMessage = function (m, now) {
    if (!m || typeof m !== 'object') return;
    this.lastMsg = now || Date.now();
    if (m.k === 'lobby') { this.lobby = Array.isArray(m.players) ? m.players : []; this.emit('lobby', m); }
    else if (m.k === 'welcome') {
      var st;
      try { st = deserializeWorld(m.world); } catch (e) { this.emit('end', 'Monde reçu illisible.'); return; }
      if (st.regionPerdue) { this.emit('end', 'Cette partie est dans une région que ta version ne connaît pas : recharge la page.'); return; }
      st.coop.cur = st.coop.host; swapIn(st, m.id);
      st.rt.inside = null; st.rt.playerCar = null; st.player.car = null;
      st.rt.cars = []; st.rt.peds = []; st.rt.mates = []; st.rt.guest = true; st.rt.myCol = st.coop.players[m.id] ? st.coop.players[m.id].col : '#5EF0FF';
      this.st = st; this.started = true; this.buf = []; this.mem = {};
      this.emit('start', { back: m.back });
    }
    else if (m.k === 's' && this.st) { if (m.me && m.me.player && Array.isArray(m.cars) && Array.isArray(m.peds) && Array.isArray(m.b) && Array.isArray(m.pl) && m.money && m.w) { m = m.n ? retablir(this.mem || (this.mem = {}), m) : m; if (m) this.applyFast(m, now || Date.now()); } }
    else if (m.k === 'w' && this.st && m.props && m.market && m.stats) {
      var s = this.st; s.props = m.props; s.research = m.research; s.market = m.market; s.stats = m.stats; s.raidCd = m.raidCd;
      if (m.story && s.story) { s.story.done = m.story.done; s.story.flags = m.story.flags; s.story.preps = m.story.preps; }
      if (m.side) s.side = m.side; if (m.garage) s.garage = m.garage; if (m.staff) s.staff = m.staff; if (m.decor) s.decor = m.decor; if (m.bourse) s.bourse = m.bourse;
      if (m.turf && s.turf) s.turf.d = m.turf;
      if (m.vie) s.vie = m.vie; if (m.regions) s.regions = m.regions; if (m.large) s.large = m.large; s.rt.echec = m.echec || null;
      if (m.gardes && typeof BetonScene !== 'undefined') for (var gi in m.gardes) { // même tenue : on garde l'objet, l'affichage ne recommence pas
        var rg = s.coop.players[gi], ng = m.gardes[gi]; if (!ng) continue; if (!rg) rg = s.coop.players[gi] = { id: gi, s: {} };
        var vg = gi === this.id ? s.garde : rg.s.garde; ng = BetonScene.nettoyer(ng); if (vg && BetonScene.code(vg.t) === BetonScene.code(ng.t)) ng.t = vg.t; rg.s.garde = ng; if (gi === this.id) s.garde = ng;
      }
    }
    else if (m.k === 'ar') { var cb = this.pending[m.q]; delete this.pending[m.q]; if (cb) cb(m.r || {}); this.emit('actResult', m); }
    else if (m.k === 'bye') { this.emit('end', m.why || 'Partie terminée.'); }
  };
  /* L'hôte a emmené le groupe : même nettoyage que chez lui, et l'interpolation repart de zéro. */
  Guest.prototype.changerRegion = function (id, me) {
    var st = this.st, p = me.player; if (!BetonRegions.fiche(id)) { this.emit('end', 'Le groupe est parti dans une région que ta version ne connaît pas : recharge la page.'); return false; }
    BetonVoyage.installer(st, id); this.buf = []; this.myCarId = 0; this.insideT = 0; this.oneshot = {};
    st.player.car = null; st.player.para = null; st.player.x = p.x; st.player.y = p.y; st.player.a = p.a; st.rt.mates = []; return true;
  };
  Guest.prototype.applyFast = function (m, now) {
    var st = this.st, rt = st.rt, me = m.me;
    if (m.rg !== regionCode(st)) { if (!this.changerRegion(m.rg || BetonRegions.DEFAUT, me)) return; rt = st.rt; }
    st.t = m.t; st.clock = m.clock; st.day = m.day;
    st.money.propre = m.money[0]; st.money.sale = m.money[1];
    st.wanted.lvl = m.w[0]; st.wanted.seen = !!m.w[1]; st.wanted.unseen = m.w[2] || 0; rt.renc = m.rn || null;
    st.raid = m.raid; rt.heli = m.heli ? { x: m.heli[0], y: m.heli[1], a: m.heli[2] } : null;
    if (m.res) st.research = m.res;
    rt.bullets = m.b.map(function (q) { return { x: q[0], y: q[1], vx: q[2], vy: q[3], from: q[4], arme: q[5] || undefined, life: 0.1 }; });
    // tranche personnelle
    st.xp = me.xp; st.xpFrac = me.xpFrac; st.level = me.level; st.sp = me.sp; st.missions = me.missions; st.job = me.job || null;
    if (st.story) st.story.active = m.sa || null;
    if (st.weather && m.wx) { st.weather.k = m.wx; if (typeof BetonEmpire !== 'undefined') V.setGrip(BetonEmpire.weatherFx(st).grip); }
    if (st.turf && m.tw) { st.turf.war = m.tw.war; st.turf.atk = m.tw.atk; }
    if (!this.wpT || now - this.wpT > 800) st.waypoint = me.waypoint;
    rt.gps = me.gps;
    var pl = st.player, sp = me.player;
    pl.hp = sp.hp; pl.armor = sp.armor; pl.weapon = sp.weapon; pl.ammo = sp.ammo;
    // intérieur : l'interface décide localement, l'hôte a le dernier mot s'il insiste
    if ((me.inside || null) !== (rt.inside || null)) { this.insideT += 1; if (this.insideT > 30) { rt.inside = me.inside; this.insideT = 0; this.emit('inside', me.inside); } } else this.insideT = 0;
    // voiture
    if (me.carId && (!pl.car || me.carId !== this.myCarId)) { // monté, ou installé d'un coup dans un autre véhicule (avion prêté)
      var sc = null; for (var i = 0; i < m.cars.length; i++) if (m.cars[i][0] === me.carId) sc = m.cars[i];
      if (sc) { var car = this.carObj(sc, null); car.drv = 'player'; rt.playerCar = car; pl.car = { type: car.type, col: car.col, hp: car.hp }; if (car.look) pl.car.look = car.look; pl.x = car.x; pl.y = car.y; pl.a = car.a; this.myCarId = me.carId; }
    } else if (!me.carId && pl.car) { pl.car = null; rt.playerCar = null; pl.x = sp.x; pl.y = sp.y; pl.a = sp.a; this.myCarId = 0; }
    if (!sp.para) pl.para = null; else if (!pl.para && !pl.car) pl.para = { h: sp.para.h, vz: sp.para.vz, t: sp.para.t }; else if (pl.para && Math.abs(pl.para.h - sp.para.h) > 60) pl.para.h = sp.para.h; // voile ouverte ou repliée par l'hôte
    if (pl.car && rt.playerCar) {
      for (var j = 0; j < m.cars.length; j++) if (m.cars[j][0] === me.carId) { var s2 = m.cars[j]; rt.playerCar.hp = s2[9]; pl.car.hp = s2[9]; if (Math.hypot(s2[3] - rt.playerCar.x, s2[4] - rt.playerCar.y) > 260) { rt.playerCar.x = s2[3]; rt.playerCar.y = s2[4]; rt.playerCar.a = s2[5]; } }
    } else if (Math.hypot(sp.x - pl.x, sp.y - pl.y) > 150 || rt.inside) { pl.x = sp.x; pl.y = sp.y; pl.a = sp.a; } // téléportation (arrestation, K.O.…)
    // grille de l'usine où je suis
    if (m.g && st.props[m.g.pid]) { st.props[m.g.pid].grid = m.g.grid; if (m.g.power) st.props[m.g.pid].power = m.g.power; }
    // tampon d'interpolation
    this.buf.push({ at: now, cars: m.cars, peds: m.peds, pl: m.pl });
    if (this.buf.length > 4) this.buf.shift();
    if (m.ev) for (var e = 0; e < m.ev.length; e++) { if (m.ev[e].type === 'esquive' && m.ev[e].data && m.ev[e].data.who === this.id) continue; rt.events.push(m.ev[e]); } // ma roulade est déjà affichée
  };
  Guest.prototype.carObj = function (a, o) {
    o = o || {};
    o.id = a[0]; o.type = a[1]; o.col = a[2]; o.x = a[3]; o.y = a[4]; o.a = a[5]; o.v = a[6]; o.drv = a[7] || null; o.siren = !!a[8]; o.hp = a[9]; o.maxhp = a[10];
    o.burnT = a[11] != null ? a[11] : undefined; o.skid = !!a[12]; o.vs = o.vs || 0; o.t = o.t || 0;
    o.cm = a[13] || null; o.brk = !!(a[14] & 1); o.boost = a[14] & 2 ? 1 : 0; o.fatigue = !!(a[14] & 4); o.colle = a[14] & 8 ? 1 : 0; o.panne = !!(a[14] & 16); o.toile = a[14] & 32 ? 1 : 0; o.h = a[16] || 0; o.look = a[15] || undefined;
    return o;
  };
  function lerpA(a, b, k) { var d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; }
  /* Reconstitue voitures, piétons et coéquipiers à l'instant (maintenant − 100 ms). */
  Guest.prototype.interpolate = function (now) {
    var st = this.st, rt = st.rt, buf = this.buf; if (!buf.length) return;
    var at = now - 100, a = buf[0], b = buf[buf.length - 1];
    for (var i = 0; i < buf.length - 1; i++) if (buf[i].at <= at && buf[i + 1].at >= at) { a = buf[i]; b = buf[i + 1]; break; }
    var k = b.at > a.at ? Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at))) : 1;
    var prevC = {}, prevP = {}, j;
    for (j = 0; j < a.cars.length; j++) prevC[a.cars[j][0]] = a.cars[j];
    for (j = 0; j < a.peds.length; j++) prevP[a.peds[j][0]] = a.peds[j];
    var oldC = {}, oldP = {};
    for (j = 0; j < rt.cars.length; j++) oldC[rt.cars[j].id] = rt.cars[j];
    for (j = 0; j < rt.peds.length; j++) oldP[rt.peds[j].id] = rt.peds[j];
    var cars = [];
    for (j = 0; j < b.cars.length; j++) {
      var cb = b.cars[j]; if (cb[0] === this.myCarId && rt.playerCar) continue;
      var c = this.carObj(cb, oldC[cb[0]]), ca = prevC[cb[0]];
      if (ca) { c.x = ca[3] + (cb[3] - ca[3]) * k; c.y = ca[4] + (cb[4] - ca[4]) * k; c.a = lerpA(ca[5], cb[5], k); if (ca[16] || cb[16]) c.h = (ca[16] || 0) + ((cb[16] || 0) - (ca[16] || 0)) * k; }
      cars.push(c);
    }
    if (rt.playerCar) cars.push(rt.playerCar);
    rt.cars = cars;
    var peds = [];
    for (j = 0; j < b.peds.length; j++) {
      var pb = b.peds[j], p = oldP[pb[0]] || { t: Math.random() * 10 }, pa = prevP[pb[0]];
      p.id = pb[0]; p.kind = pb[1]; p.col = pb[2]; p.skin = pb[3]; p.a = pb[6]; p.mode = pb[7]; p.hostile = !!pb[8]; p.vx = pb[9]; p.vy = pb[10]; p.gang = pb[11] || undefined; p.hp = pb[12];
      p.guard = pb[13] >= 0; p.susp = pb[13] >= 0 ? pb[13] : 0; p.swat = pb[14] === 1; p.fare = pb[14] === 2; p.ami = pb[14] === 3; var xp = pb[15] || {}; p.geste = xp.g; p.qui = xp.q; p.petit = !!xp.p; p.patient = !!xp.m; p.renc = xp.r || undefined; p.acc = xp.a; p.assis = xp.s;
      if (pa) { p.x = pa[4] + (pb[4] - pa[4]) * k; p.y = pa[5] + (pb[5] - pa[5]) * k; p.a = lerpA(pa[6], pb[6], k); } else { p.x = pb[4]; p.y = pb[5]; }
      peds.push(p);
    }
    rt.peds = peds;
    var prevM = {}; for (j = 0; j < a.pl.length; j++) prevM[a.pl[j].id] = a.pl[j];
    rt.mates = b.pl.map(function (m) { var o = {}; for (var key in m) o[key] = m[key]; var pm = prevM[m.id]; if (pm) { o.x = pm.x + (m.x - pm.x) * k; o.y = pm.y + (m.y - pm.y) * k; o.a = lerpA(pm.a || 0, m.a || 0, k); if (pm.ph && m.ph) o.ph = pm.ph + (m.ph - pm.ph) * k; } return o; });
  };
  /* Image côté invité : prédiction locale de son perso, interpolation du reste, envoi des commandes. */
  Guest.prototype.frame = function (dt, input, now) {
    var st = this.st; if (!st) return; V.suivre(st);
    now = now || Date.now();
    input = input || {};
    for (var k = 0; k < ONESHOT.length; k++) if (input[ONESHOT[k]]) this.oneshot[ONESHOT[k]] = input[ONESHOT[k]];
    var local = {}; for (var key in input) local[key] = input[key];
    local.enter = false; local.attackPressed = false; local.attack = false; local.weapon = null;
    var left = Math.min(dt, 0.1);
    while (left > 1e-4) { var d = Math.min(0.033, left), cd0 = st.player.esqCd || 0; V.step(st, d, local, 'me'); if ((st.player.esqCd || 0) > cd0) this.oneshot.esquive = true; local.esquive = false; left -= d; } // une roulade lancée ici est transmise telle quelle à l'hôte
    for (var i = 0; i < st.rt.peds.length; i++) st.rt.peds[i].t = (st.rt.peds[i].t || 0) + dt;
    this.interpolate(now);
    this.sendT += dt * 1000;
    if (this.sendT >= FAST_MS) {
      this.sendT = 0;
      var out = {}; for (key in input) out[key] = input[key];
      for (k = 0; k < ONESHOT.length; k++) out[ONESHOT[k]] = this.oneshot[ONESHOT[k]] || (ONESHOT[k] === 'weapon' ? null : false);
      this.oneshot = {};
      var pl = st.player, pc = st.rt.playerCar;
      var claim = { x: r1(pl.x), y: r1(pl.y), a: r2(pl.a), m: r2(pl.moving || 0), car: pl.car && pc ? { x: r1(pc.x), y: r1(pc.y), a: r2(pc.a), v: r1(pc.v), h: r1(pc.h || 0) } : null };
      this.tr.send({ k: 'in', rg: regionCode(st), i: out, c: claim });
    }
  };
  Guest.prototype.act = function (name, args, cb) {
    var q = ++this.q; this.pending[q] = cb || null;
    if (name === 'waypoint') { this.st.waypoint = args && args.w; this.wpT = Date.now(); }
    this.tr.send({ k: 'act', rg: regionCode(this.st), q: q, n: name, a: args || {} });
    return q;
  };

  return {
    COOP_KEY: COOP_KEY, ME_KEY: ME_KEY, MAX: MAX, COLORS: COLORS, FAST_MS: FAST_MS,
    newWorld: newWorld, addPlayer: addPlayer, removePlayer: removePlayer, swapIn: swapIn, sync: sync, online: online, rec: rec,
    step: step, applyAs: applyAs, mates: mates, chooseFocus: chooseFocus,
    serializeWorld: serializeWorld, deserializeWorld: deserializeWorld, saveWorld: saveWorld, loadWorld: loadWorld, hasWorld: hasWorld, worldInfo: worldInfo,
    loadMe: loadMe, saveMe: saveMe, meFromSlice: meFromSlice, newId: newId, cleanName: cleanName,
    fastSnap: fastSnap, alleger: alleger, retablir: retablir, slowSnap: slowSnap, Host: Host, Guest: Guest
  };
})();
