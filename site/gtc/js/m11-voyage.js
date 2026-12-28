/* Grand Thune City — MODULE 11 « Voyages » (sans DOM) : passer d'une région à l'autre par un accès (autoroute, tunnel, train, ferry).
 * Les accès sont déclarés par BetonRegions.relier (regions.js). Sans accès actif, ce module ne fait rien.
 * Un voyage, c'est comme enregistrer ici et recharger là-bas : la rue, les voitures et les passants de l'ancienne région disparaissent
 * d'un bloc (rien à suivre un par un, donc rien en double) ; argent, usines, recherches, missions finies restent dans la partie.
 * En coop, l'hôte décide et tout le groupe voyage ensemble.
 */
var BetonVoyage = (function () {
  'use strict';
  var Core = BetonCore, V = BetonVille, Rg = BetonRegions, PRES = 90;
  /** @param {Partie} st */
  function region(st) { return st.region || Rg.DEFAUT; }
  /* Ce que la partie retient de chaque région : { vu: premier jour, parti: dernier jour, … } ; une région peut y ranger ses propres données. */
  /** @param {Partie} st */
  function donnees(st, id) { var R = st.regions || (st.regions = {}); id = id || region(st); return R[id] || (R[id] = {}); }
  /** @param {Partie} st */
  function acces(st) { return Rg.liens(region(st)); }
  /* Accès à portée du joueur, ou null. */
  /** @param {Partie} st */
  function pres(st, r) {
    var L = acces(st), p, i, b = null, bd = r || PRES, d; if (!L.length) return null; p = V.playerPos(st);
    for (i = 0; i < L.length; i++) { d = Math.hypot(L[i].ici.x - p.x, L[i].ici.y - p.y); if (d < bd) { bd = d; b = L[i]; } } return b;
  }
  /* Plus court chemin en nombre de liaisons, de la région de à la région a : liste des régions traversées (a compris), ou null. */
  /** @param {string} de @param {string} a @returns {string[] | null} */
  function chemin(de, a) {
    var vu = /** @type {{ [id: string]: string }} */ ({}), file = [de], x, i, L; vu[de] = '';
    while (file.length) {
      x = /** @type {string} */ (file.shift()); if (x === a) { L = []; while (x !== de) { L.unshift(x); x = vu[x]; } return L; }
      var l = Rg.liens(x); for (i = 0; i < l.length; i++) if (vu[l[i].dest.id] === undefined) { vu[l[i].dest.id] = x; file.push(l[i].dest.id); }
    }
    return null;
  }
  /* Accès de la région en cours qui mène vers une autre région : la première étape du chemin, le départ le plus proche (au volant, ou un départ à pied sinon), ou null. */
  /** @param {Partie} st */
  function vers(st, id) {
    var p = V.playerPos(st), c = chemin(region(st), id), voiture = roulant(st.player.car && st.rt.playerCar); if (!c || !c.length) return null;
    var ou = p, cout = function (l) { return Math.hypot(l.ici.x - ou.x, l.ici.y - ou.y) + (!voiture && l.t.seul ? 1e6 : 0); };
    var vers1 = c[0]; return acces(st).filter(function (l) { return l.dest.id === vers1; }).sort(function (a, b) { return cout(a) - cout(b); })[0] || null;
  }
  function roulant(c) { var C = c && V.CARS[c.type]; return !!C && !C.boat && !C.vol; }
  /* Pourquoi le voyage est impossible maintenant (texte), ou null. */
  /** @param {Partie} st */
  function refus(st, v) {
    var c = st.player.car && st.rt.playerCar, id, p;
    if (!v) return 'Aucun départ ici';
    if (!st.tuto.done) return 'Termine d’abord le tutoriel';
    if (st.rt.inside || st.player.para || c && c.h > 0) return 'Pose-toi d’abord';
    if (st.wanted.lvl > 0) return 'Sème d’abord la police';
    if (st.story && st.story.active) return 'Termine d’abord ta mission';
    if (st.raid) return 'Une descente menace : défends ta propriété ou paie';
    if (st.turf && (st.turf.war || st.turf.atk)) return 'Un quartier se bat pour toi : reste encore un peu';
    if (st.job || st.missions && st.missions.active) return 'Termine d’abord ton activité';
    if (st.coop) for (id in st.coop.players) { p = st.coop.players[id]; if (p.online && id !== st.coop.cur && p.s && (p.s.job || p.s.missions && p.s.missions.active)) return p.name + ' a une activité en cours'; }
    if (v.t.seul && !roulant(c)) return 'Il te faut une voiture';
    return null;
  }
  /* Applique f à la tranche de chaque joueur (coop) ou au seul joueur (solo). */
  /** @param {Partie} st */
  function chacun(st, f) {
    var c = /** @type {Coop} */ (st.coop), L, i, garde; if (!c || typeof BetonCoop === 'undefined') { f(0); return; }
    garde = c.cur; L = Object.keys(c.players).filter(function (id) { return c.players[id].s; }); L.sort(function (a, b) { return a === garde ? -1 : b === garde ? 1 : 0; });
    for (i = 0; i < L.length; i++) { BetonCoop.swapIn(st, L[i]); f(i); BetonCoop.sync(st); } BetonCoop.swapIn(st, garde);
  }
  /** @param {Partie} st */
  function quitter(st, v) { // à pied, ou au volant si l'accès le permet
    var pl = st.player; if (st.rt.inside) V.leaveProperty(st); pl.para = null;
    if (st.rt.playerCar && pl.car) { if (v.t.vehicule && roulant(st.rt.playerCar)) V.beforeSave(st); else V.lacherVehicule(st); } else if (!v.t.vehicule || !roulant(pl.car)) pl.car = null; // voiture pas encore reposée dans la rue : gardée
    pl.para = null; // lâcher un engin en vol ouvre la voile : pas dans ce cas
    st.waypoint = null; st.job = null; if (st.missions) { st.missions.active = null; st.missions.offers = []; st.missions.refresh = 0; }
  }
  /** @param {Partie} st */
  function poser(st, q, i) { // les suivants arrivent derrière le premier
    var a = q.a || 0, pl = st.player, r = pl.car ? 84 * i : 26 * i, x = q.x - Math.cos(a) * r, y = q.y - Math.sin(a) * r, o = V.aTerre(x, y);
    if (Math.hypot(o.x - q.x, o.y - q.y) > r + 200) o = V.aTerre(q.x, q.y); pl.x = o.x; pl.y = o.y; pl.a = a; pl.moving = 0; pl.roule = 0; pl.nauf = 0; pl.grace = Math.max(pl.grace || 0, 6);
  }
  /** @param {Partie} st */
  function neuf(st) { // toute la rue repart de zéro ; seuls restent la file d'événements et le compteur d'identifiants
    var av = st.rt; st.rt = /** @type {any} */ (null); Core.ensureRuntime(st); st.rt.events = av.events; st.rt.nextId = av.nextId; if (av.guest) { st.rt.guest = av.guest; st.rt.myCol = av.myCol; }
    if (st.coop) for (var id in st.coop.players) { var q = st.coop.players[id]; q.live = null; q.claim = null; if (q.input) q.input.enter = q.input.attackPressed = false; }
  }
  /** @param {Partie} st */
  function installer(st, id) { // la partie passe dans la région id : plan, marché, traces de l'ancienne rue
    st.region = id; neuf(st); V.suivre(st); if (typeof BetonEco !== 'undefined') BetonEco.ouvrirMarche(st); if (st.vie && st.vie.pro) delete st.vie.pro;
  }
  /* depuis : région où la demande a été faite ; une deuxième demande arrivée après le départ ne ramène donc pas le groupe. */
  /** @param {Partie} st */
  function partir(st, lid, depuis) {
    V.suivre(st); var de = region(st); if (depuis && depuis !== de) return { ok: false, why: 'Le groupe est déjà parti' };
    var v = Rg.lien(lid, de), p = V.playerPos(st), non = refus(st, v), arrivee, d; if (non || !v) return { ok: false, why: non }; arrivee = v.vers;
    if (Math.hypot(v.ici.x - p.x, v.ici.y - p.y) > PRES * 1.6) return { ok: false, why: 'Rejoins d’abord le départ' };
    chacun(st, function () { quitter(st, v); });
    donnees(st, de).parti = st.day; installer(st, v.vers.region); d = donnees(st, v.vers.region); if (d.vu == null) d.vu = st.day;
    chacun(st, function (i) { poser(st, arrivee, i); });
    Core.emit(st, 'voyage', { de: de, vers: v.vers.region, n: v.dest.n, type: v.type, dit: v.t.dit });
    return { ok: true, vers: v.vers.region };
  }
  /* Voyage choisi au menu titre : vers un point d'une région, à pied. Mêmes refus qu'un départ normal. */
  /** @param {Partie} st @param {string} id @param {{ x: number, y: number, a?: number }} q @param {string} nom */
  function rapide(st, id, q, nom) {
    V.suivre(st); var de = region(st), v = /** @type {any} */ ({ t: { seul: false, vehicule: false } }), non = refus(st, v), d;
    if (non) return { ok: false, why: non };
    chacun(st, function () { quitter(st, v); });
    donnees(st, de).parti = st.day; installer(st, id); d = donnees(st, id); if (d.vu == null) d.vu = st.day;
    chacun(st, function (i) { poser(st, q, i); });
    Core.emit(st, 'voyage', { de: de, vers: id, n: nom, type: 'menu', dit: 'En route…' });
    return { ok: true, vers: id };
  }
  /** @param {Partie} st */
  function action(st, name, a) { return name === 'voyage' ? partir(st, a.l, a.de) : null; }
  return { PRES: PRES, region: region, donnees: donnees, acces: acces, pres: pres, chemin: chemin, vers: vers, refus: refus, rapide: rapide, partir: partir, installer: installer, action: action };
})();
