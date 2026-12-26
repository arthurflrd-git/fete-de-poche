/* Grand Thune City — noyau : état de partie, hasard reproductible, sauvegarde, pas de simulation, tutoriel.
 * Sans DOM : chargeable dans Node (vm). Les modules m1..m4 sont appelés à l'exécution (ordre de chargement libre).
 *   BetonCore.newGame(seed)        → état neuf
 *   BetonCore.step(st, dt, input)  → avance la simulation
 *   BetonCore.serialize / deserialize / save / load
 */
var BetonCore = (function () {
  'use strict';
  var SAVE_KEY = 'beton.save.v1', VERSION = 1;

  /* ---------- hasard reproductible (mulberry32, état numérique sauvegardable) ---------- */
  function rnd(o) {
    var s = (o.rng = (o.rng + 0x6D2B79F5) | 0);
    var t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function makeRng(seed) { var o = { rng: seed | 0 }; return function () { return rnd(o); }; }
  /** @param {Partie} st */
  function R(st) { return rnd(st); }
  /** @param {Partie} st */
  function rint(st, a, b) { return a + Math.floor(rnd(st) * (b - a + 1)); }
  /** @param {Partie} st */
  function pick(st, arr) { return arr[Math.floor(rnd(st) * arr.length)]; }

  function fmt(n) {
    n = Math.round(n || 0);
    var neg = n < 0, s = String(Math.abs(n)), out = '';
    while (s.length > 3) { out = '\u202F' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (neg ? '−' : '') + s + out + '\u00A0€';
  }

  /* ---------- runtime transitoire (non sauvegardé) ---------- */
  /** @param {Partie} st */
  function ensureRuntime(st) {
    if (st.rt) return st.rt;
    st.rt = {
      events: [], peds: [], cars: [], bullets: [], nextId: 1,
      inside: null, bgAcc: 0, spawnT: 0, flowT: 0, flow: null, gps: null, gpsT: 0,
      saleAcc: 0, cam: null, playerCar: null, hurtT: 99, attackCd: 0, ff: null
    };
    return st.rt;
  }
  /** @param {Partie} st @param {any=} data */
  function emit(st, type, data) {
    var rt = ensureRuntime(st);
    if (rt.events.length > 300) rt.events.shift();
    rt.events.push({ type: type, data: data || {} });
    if (typeof BetonVie !== 'undefined' && st.vie && !rt.guest) BetonVie.note(st, type, data || {});
  }
  /** @param {Partie} st */
  function drain(st) { var rt = ensureRuntime(st), e = rt.events; rt.events = []; return e; }

  /* ---------- partie neuve ---------- */
  /* region : où la partie commence (absent : Port-Lagune). */
  /** @param {number=} seed @param {string=} region */
  function newGame(seed, region) {
    seed = (seed == null ? (Date.now() & 0x7fffffff) : seed) | 0;
    var st = /** @type {Partie} */ (/** @type {any} */ ({
      v: VERSION, seed: seed, rng: seed ^ 0x5bd1e995, t: 0, clock: 18 * 60 + 30, day: 1,
      player: { x: 0, y: 0, a: 0, hp: 100, armor: 0, weapon: 'poings', ammo: { pistolet: 0, smg: 0, confettis: 0, ventouses: 0 }, car: null },
      money: { propre: 2500, sale: 0 }, xp: 0, xpFrac: 0, level: 1, sp: 0,
      research: { done: ['base'], cur: null },
      props: {}, market: null,
      wanted: { lvl: 0, unseen: 0, lx: 0, ly: 0 },
      missions: { offers: [], active: null, done: 0, refresh: 0 },
      raid: null, raidCd: 120,
      waypoint: null,
      tuto: { step: 0, done: false, t: 0 },
      stats: { sold: 0, earned: 0, laundered: 0, crimes: 0, busted: 0, ko: 0, missions: 0, play: 0, made: 0 },
      settings: { sound: true, shake: true },
      region: region || 'port-lagune', savedAt: Date.now()
    }));
    suivre(st);
    if (typeof BetonVille !== 'undefined') BetonVille.initState(st);
    if (typeof BetonEco !== 'undefined') BetonEco.init(st);
    if (typeof BetonAction !== 'undefined') BetonAction.init(st);
    if (typeof BetonEmpire !== 'undefined') BetonEmpire.init(st);
    if (typeof BetonVie !== 'undefined') BetonVie.init(st);
    if (typeof BetonLarge !== 'undefined') BetonLarge.init(st);
    if (typeof BetonScene !== 'undefined') BetonScene.init(st);
    ensureRuntime(st);
    return st;
  }

  /* ---------- usines : propriété ouverte à pleine cadence, les autres par paquets de 0,25 s ---------- */
  /** @param {Partie} st @param {number} dt */
  function stepFactories(st, dt) {
    var rt = ensureRuntime(st);
    if (typeof BetonUsine === 'undefined' || typeof BetonEco === 'undefined') return;
    var ins = rt.insides || (rt.inside ? [rt.inside] : []), full = {};
    for (var i = 0; i < ins.length; i++) {
      var id = ins[i];
      if (full[id] || !st.props[id] || !st.props[id].grid) continue;
      full[id] = true;
      BetonUsine.step(st.props[id].grid, dt, BetonEco.factoryCtx(st, id));
    }
    rt.bgAcc += dt;
    while (rt.bgAcc >= 0.25) {
      rt.bgAcc -= 0.25;
      for (var pid in st.props) {
        if (full[pid]) continue;
        var p = st.props[pid];
        if (p.grid) BetonUsine.step(p.grid, 0.25, BetonEco.factoryCtx(st, pid));
      }
    }
  }

  /* ---------- pas principal ---------- */
  /** @param {Partie} st @param {number} dt @param {Commandes} input */
  function step(st, dt, input) {
    ensureRuntime(st);
    if (!(dt > 0)) return;
    if (dt > 0.05) dt = 0.05;
    input = input || {};
    stepMe(st, dt, input);
    stepWorld(st, dt);
    tutorial(st, dt);
  }
  /* Morceaux du pas, réutilisés par la coop : le joueur courant, puis le monde partagé. */
  /* Une seule région en mémoire : avant de toucher à une partie, le moteur se place dans la sienne. */
  /** @param {Partie} st */
  function suivre(st) { if (typeof BetonVille !== 'undefined') BetonVille.suivre(st); }
  /** @param {Partie} st @param {number} dt @param {Commandes} input */
  function stepMe(st, dt, input) {
    suivre(st);
    if (typeof BetonVille !== 'undefined') BetonVille.step(st, dt, input, 'me');
    if (typeof BetonAction !== 'undefined') BetonAction.step(st, dt, input, 'me');
    if (typeof BetonEmpire !== 'undefined') BetonEmpire.stepMe(st, dt, input);
    if (typeof BetonVie !== 'undefined') BetonVie.stepMe(st, dt);
    if (typeof BetonLarge !== 'undefined') BetonLarge.stepMe(st, dt);
    if (typeof BetonScene !== 'undefined') BetonScene.stepMe(st, dt);
  }
  /** @param {Partie} st @param {number} dt */
  function stepWorld(st, dt) {
    suivre(st);
    st.t += dt; st.stats.play += dt;
    st.clock += dt; // 1 minute de jeu par seconde réelle : une journée = 24 min
    if (st.clock >= 1440) { st.clock -= 1440; st.day++; emit(st, 'day', { day: st.day }); }
    if (typeof BetonVille !== 'undefined') BetonVille.step(st, dt, null, 'world');
    if (typeof BetonAction !== 'undefined') BetonAction.step(st, dt, null, 'world');
    if (typeof BetonEmpire !== 'undefined') BetonEmpire.step(st, dt);
    if (typeof BetonVie !== 'undefined') BetonVie.step(st, dt);
    if (typeof BetonLarge !== 'undefined') BetonLarge.step(st, dt);
    if (typeof BetonEco !== 'undefined') BetonEco.step(st, dt);
    stepFactories(st, dt);
  }

  /* Actions du joueur (achats, constructions…) : en solo directes, en coop exécutées par l'hôte. */
  /** @param {Partie} s */
  function applyAction(s, name, a) {
    a = a || {}; suivre(s);
    var U = BetonUsine, E = BetonEco, A = BetonAction, V = BetonVille, g = a.pid && s.props[a.pid] && s.props[a.pid].grid, c;
    switch (name) {
      case 'buyProp': return E.buyProperty(s, a.pid);
      case 'build': return E.buildMachine(s, a.pid, a.x, a.y, a.t, a.r);
      case 'destroy': return { ok: true, refund: E.destroyMachine(s, a.pid, a.x, a.y) };
      case 'rotate': return { ok: !!g && U.rotate(g, a.x, a.y) };
      case 'setBeltRot': c = g && U.get(g, a.x, a.y); if (c && U.MACHINES[c.t].belt) c.r = a.r & 3; return { ok: !!c };
      case 'upgrade': return E.upgradeMachine(s, a.pid, a.x, a.y);
      case 'recipe': c = g && U.get(g, a.x, a.y); return { ok: !!c && U.setRecipe(c, a.rc) };
      case 'research': return E.research(s, a.id);
      case 'launder': var got = E.launderExpress(s, s.money.sale * Math.max(0, Math.min(1, +a.f || 0))); return { ok: got > 0, got: got };
      case 'shop': return A.buy(s, a.id);
      case 'accept': return A.acceptOffer(s, a.i);
      case 'abandon': A.abandon(s); return { ok: true };
      case 'payRaid': return { ok: A.payRaid(s) };
      case 'waypoint': s.waypoint = a.w ? { x: +a.w.x || 0, y: +a.w.y || 0, label: String(a.w.label || '').slice(0, 60), keep: !!a.w.keep } : null; return { ok: true };
      case 'enterProp': return { ok: V.enterProperty(s, a.pid) };
      case 'leaveProp': V.leaveProperty(s); return { ok: true };
      case 'skipTuto': skipTutorial(s); return { ok: true };
    }
    if (typeof BetonEmpire !== 'undefined') { var r = BetonEmpire.action(s, name, a); if (r) return r; }
    if (typeof BetonVie !== 'undefined') { var rv = BetonVie.action(s, name, a); if (rv) return rv; }
    if (typeof BetonLarge !== 'undefined') { var rl = BetonLarge.action(s, name, a); if (rl) return rl; }
    if (typeof BetonScene !== 'undefined') { var rs = BetonScene.action(s, name, a); if (rs) return rs; }
    if (typeof BetonVoyage !== 'undefined') { var rg = BetonVoyage.action(s, name, a); if (rg) return rg; }
    return { ok: false, why: '?' };
  }

  /* ---------- tutoriel des 5 premières minutes ---------- */
  var TUTO = [
    { id: 'goto', title: 'Ta première planque', text: 'Suis le chemin rose jusqu\u2019à la planque à vendre.',
      clavier: 'Suis le chemin rose. ZQSD ou flèches : marcher, Maj : courir, souris : regarder (clique d\u2019abord dans la ville).', tactile: 'Suis le chemin rose. Joystick à gauche : marcher. Glisse à droite : regarder.' },
    { id: 'buy', title: 'Achète la planque', text: 'Approche-toi de la porte et achète l\u2019Arrière-boutique pour 1\u202F000\u00A0€.',
      clavier: 'Devant la porte, appuie sur E et achète l\u2019Arrière-boutique pour 1\u202F000\u00A0€.', tactile: 'Devant la porte, touche « Acheter » : l\u2019Arrière-boutique coûte 1\u202F000\u00A0€.' },
    { id: 'enter', title: 'Entre dans ta planque', text: 'Entre par la porte pour ouvrir la grille d\u2019usine.',
      clavier: 'Devant la porte, appuie sur E pour ouvrir ta grille d\u2019usine.', tactile: 'Devant la porte, touche « Entrer » pour ouvrir ta grille d\u2019usine.' },
    { id: 'chain', title: 'Monte ta première chaîne', text: 'Choisis l\u2019Imprimante, puis le Quai d\u2019expédition, et pose-les sur leurs cases en pointillés. Relie le tout avec des convoyeurs.' },
    { id: 'sale', title: 'Première vente', text: 'Attends que la chaîne tourne : papier + encre → liasses → vente. L\u2019argent gagné est « sale ».' },
    { id: 'launder', title: 'Blanchis ton argent', text: 'Sors dans la rue, puis ouvre Téléphone → Business pour blanchir un peu d\u2019argent sale.',
      clavier: 'Reviens dans la rue (E), puis appuie sur B pour blanchir un peu d\u2019argent sale.', tactile: 'Reviens dans la rue, puis touche le téléphone → Business pour blanchir un peu d\u2019argent sale.' },
    { id: 'steal', title: 'Emprunte une voiture', text: 'Approche-toi d\u2019une voiture et monte dedans. Attention, ça se voit…',
      clavier: 'Dans la rue, approche-toi d\u2019une voiture et appuie sur E. Attention, ça se voit…', tactile: 'Dans la rue, approche-toi d\u2019une voiture et touche « Monter ». Attention, ça se voit…' },
    { id: 'lose', title: 'Sème la police !', text: 'Tourne aux coins de rue pour que la police te perde de vue, puis attends que les étoiles s\u2019éteignent.',
      clavier: 'Z : accélérer, S : freiner, Espace : frein à main. Tourne aux coins de rue, puis attends que les étoiles s\u2019éteignent.', tactile: 'Le joystick fait rouler et tourner, vers le bas il freine. Tourne aux coins de rue et attends que les étoiles s\u2019éteignent.' },
    { id: 'end', title: 'La ville est à toi', text: 'Contrats, recherche, nouvelles propriétés : bâtis ton empire. Bonne chance !' }
  ];
  /** @param {Partie} st */
  function tutoSet(st, i) { st.tuto.step = i; st.tuto.t = 0; emit(st, 'tuto', { step: i }); }
  /** @param {Partie} st @param {number} dt */
  function tutorial(st, dt) {
    var tu = st.tuto; if (tu.done) return;
    tu.t += dt;
    var s = TUTO[tu.step] && TUTO[tu.step].id, rt = st.rt;
    var p1 = st.props.pl1;
    if (s === 'goto') {
      if (p1) return tutoSet(st, 2);
      var d = typeof BetonVille !== 'undefined' ? BetonVille.propDef('pl1') : null;
      if (d) {
        if (!st.waypoint) st.waypoint = { x: d.door.x, y: d.door.y, label: d.name };
        if (Math.hypot(st.player.x - d.door.x, st.player.y - d.door.y) < 90) tutoSet(st, 1);
      }
    } else if (s === 'buy') { if (p1) tutoSet(st, 2); }
    else if (s === 'enter') { if (rt.inside === 'pl1') tutoSet(st, 3); }
    else if (s === 'chain') {
      var g = p1 && p1.grid, hasImp = false, hasOut = false;
      if (g) for (var i = 0; i < g.cells.length; i++) { var c = g.cells[i]; if (!c) continue; if (c.t === 'imprimante') hasImp = true; if (c.t === 'sortie') hasOut = true; }
      if (hasImp && hasOut) tutoSet(st, 4);
      if (st.stats.sold > 0) tutoSet(st, 5);
    } else if (s === 'sale') { if (st.stats.sold > 0) tutoSet(st, 5); }
    else if (s === 'launder') { if (st.stats.laundered > 0 || tu.t > 150) tutoSet(st, 6); }
    else if (s === 'steal') { if (st.player.car) { tutoSet(st, 7); if (st.wanted.lvl < 1 && typeof BetonAction !== 'undefined') BetonAction.crime(st, 'tuto'); } }
    else if (s === 'lose') { if (st.wanted.lvl <= 0 && tu.t > 2) { tutoSet(st, 8); if (typeof BetonEco !== 'undefined') BetonEco.addXP(st, 150); } }
    else if (s === 'end') { if (tu.t > 9) { tu.done = true; st.waypoint = null; emit(st, 'tuto', { step: -1 }); } }
  }
  /** @param {Partie} st */
  function skipTutorial(st) { st.tuto.done = true; st.waypoint = null; emit(st, 'tuto', { step: -1 }); }

  /* ---------- écriture sûre (partie solo, monde coop, fiche de joueur) ----------
   * Chaque écriture est relue. Un échec est retenu par clé et annoncé à l'écran (surSauve, voir ui.js) ; la version précédente reste en place.
   * <clé>.secours : la dernière partie qui s'est bien ouverte ; elle cède sa place si le stockage est plein.
   * <clé>.illisible : une partie qui ne s'ouvre plus, mise de côté avant d'être remplacée. */
  var SECOURS = '.secours', COTE = '.illisible';
  /** @type {{ pb: Object<string, string>, ok: number, f: Array<(e: EtatSauvegarde) => void> }} */
  var sauve = { pb: {}, ok: 0, f: [] };
  function plein(e) { return !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014); }
  /* Prototype ou banc d'essai : plus rien n'est écrit jusqu'au rechargement de la page, la vraie partie du joueur ne risque rien. */
  var essai = false; function sansSauver() { essai = true; }
  /** @param {string} cle @param {() => string} faire @param {Stockage=} storage @returns {boolean} */
  function ecrire(cle, faire, storage) {
    if (essai && !storage) return true;
    var pb = 'contenu', t, s, sec;
    try {
      t = faire(); pb = 'bloque'; s = storage || localStorage;
      try { s.setItem(cle, t); } catch (e) {
        sec = plein(e) ? s.getItem(cle + SECOURS) : null; if (sec == null) throw e; s.removeItem(cle + SECOURS); // la partie en cours passe avant sa copie
        try { s.setItem(cle, t); } catch (e2) { try { s.setItem(cle + SECOURS, sec); } catch (e3) { /* plus de place du tout */ } throw e2; }
      }
      if (s.getItem(cle) === t) pb = '';
    } catch (e) { if (plein(e)) pb = 'plein'; }
    if (!storage) noter(cle, pb); return !pb;
  }
  /** @param {string} cle @param {string} pb */
  function noter(cle, pb) {
    var avant = etatSauve().pb, e; if (pb) sauve.pb[cle] = pb; else { delete sauve.pb[cle]; sauve.ok = Date.now(); }
    e = etatSauve(); if (e.pb !== avant) sauve.f.forEach(function (f) { f(e); });
  }
  /** @returns {EtatSauvegarde} */
  function etatSauve() { for (var k in sauve.pb) return { pb: sauve.pb[k], cle: k, ok: sauve.ok }; return { pb: '', cle: '', ok: sauve.ok }; }
  function oublierSauve() { var a = etatSauve().pb; sauve.pb = {}; sauve.ok = 0; if (a) sauve.f.forEach(function (f) { f(etatSauve()); }); }
  /** @param {(e: EtatSauvegarde) => void} f */
  function surSauve(f) { sauve.f.push(f); }
  /** @param {string} cle @param {(s: string) => any} ouvrir @param {Stockage=} storage */
  function lire(cle, ouvrir, storage) {
    var o, s; try { s = (storage || localStorage).getItem(cle); o = s ? ouvrir(s) : null; } catch (e) { return null; }
    if (o && s && !essai) try { (storage || localStorage).setItem(cle + SECOURS, s); } catch (e) { /* pas de place : partie ouverte quand même */ }
    return o;
  }
  /** @param {string} cle @param {(s: string) => any} ouvrir @param {Stockage=} storage */
  function lireSecours(cle, ouvrir, storage) { try { var s = (storage || localStorage).getItem(cle + SECOURS); return s ? ouvrir(s) : null; } catch (e) { return null; } }
  /** @param {string} cle @param {Stockage=} storage */
  function mettreDeCote(cle, storage) { try { var s = storage || localStorage, t = s.getItem(cle); if (!t) return false; s.setItem(cle + COTE, t); return s.getItem(cle + COTE) === t; } catch (e) { return false; } }

  /* ---------- sauvegarde ---------- */
  /** @param {Partie} st */
  function serialize(st) {
    st.savedAt = Date.now();
    var rt = st.rt;
    if (rt && typeof BetonVille !== 'undefined') BetonVille.beforeSave(st);
    return JSON.stringify(st, function (k, v) { return k === 'rt' || k === 'live' || k === 'regionPerdue' ? undefined : v; });
  }
  function objet(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function deserialize(str) {
    var st = typeof str === 'string' ? JSON.parse(str) : str;
    if (!st || st.v !== VERSION || !st.player || !st.money) throw new Error('sauvegarde invalide');
    /* Région absente : partie d'avant les régions, donc Port-Lagune. Région inconnue de cette version : retour à Port-Lagune, au point
     * de départ ; tout le reste (argent, propriétés, données des régions) est gardé. */
    if (typeof BetonRegions !== 'undefined' && st.region !== undefined && !BetonRegions.fiche(st.region)) { st.regionPerdue = String(st.region).slice(0, 24) || '?'; st.region = BetonRegions.DEFAUT; st.player.x = null; st.player.car = null; st.waypoint = null; if (st.missions) { st.missions.active = null; st.missions.offers = []; } st.raid = null; }
    if (st.regions !== undefined) { var rs = {}, rk; if (objet(st.regions)) for (rk in st.regions) if (rk !== '__proto__' && objet(st.regions[rk])) rs[rk] = st.regions[rk]; st.regions = rs; } // données de régions abîmées
    var fresh = newGame(st.seed, st.region);
    // compléter les champs manquants (sauvegardes d'anciennes versions mineures)
    for (var k in fresh) if (!(k in st) && k !== 'rt') st[k] = fresh[k];
    suivre(st); st.rt = null; ensureRuntime(st); reparer(st.player);
    if (typeof BetonEco !== 'undefined') BetonEco.afterLoad(st);
    if (typeof BetonVille !== 'undefined') BetonVille.afterLoad(st);
    if (typeof BetonEmpire !== 'undefined') BetonEmpire.afterLoad(st);
    if (typeof BetonVie !== 'undefined') BetonVie.afterLoad(st);
    if (typeof BetonLarge !== 'undefined') BetonLarge.afterLoad(st);
    if (typeof BetonScene !== 'undefined') BetonScene.afterLoad(st);
    munitions(st.player);
    return st;
  }
  /* Fiche de joueur abîmée (véhicule inconnu, position illisible) ou enregistrée sous la voile : on repart à pied, au sol. */
  /** @param {Joueur} p */
  function reparer(p) {
    var V = typeof BetonVille !== 'undefined' ? BetonVille : null, c = p.car, k; if (p.para) p.para = null; if (!V) return p;
    if (c && !(typeof c === 'object' && Object.prototype.hasOwnProperty.call(V.CARS, c.type))) p.car = c = null;
    if (c && c.h != null && !(c.h > 0 && c.h < 1200)) delete c.h;
    if (!isFinite(p.x) || !isFinite(p.y) || p.x === null || p.y === null) { k = V.city().spawn; p.x = k.x; p.y = k.y; }
    if (!isFinite(p.a)) p.a = 0; if (!(p.hp > 0)) p.hp = 100; if (!(p.armor >= 0)) p.armor = 0; return p;
  }
  /* Anciennes sauvegardes : munitions des nouvelles armes. */
  function munitions(p) { p.ammo = p.ammo || {}; ['pistolet', 'smg', 'confettis', 'ventouses'].forEach(function (k) { if (!(p.ammo[k] >= 0)) p.ammo[k] = 0; }); return p; }
  /** @param {Partie} st @param {Stockage=} storage */
  function save(st, storage) { return ecrire(SAVE_KEY, function () { return serialize(st); }, storage); }
  /** @param {Stockage=} storage */
  function load(storage) { return lire(SAVE_KEY, deserialize, storage); }
  function hasSave(storage) { try { return !!(storage || localStorage).getItem(SAVE_KEY); } catch (e) { return false; } }
  function wipe(storage) { ['', SECOURS, COTE].forEach(function (q) { try { (storage || localStorage).removeItem(SAVE_KEY + q); } catch (e) { /* stockage indisponible */ } }); }

  /* Production pendant l'absence (page fermée) : simulation grossière plafonnée à 15 min. */
  /** @param {Partie} st */
  function offline(st, seconds) {
    suivre(st);
    seconds = Math.max(0, Math.min(900, seconds || 0));
    if (seconds < 5 || typeof BetonUsine === 'undefined') return null;
    var before = st.money.sale + st.money.propre, made = st.stats.made;
    for (var pid in st.props) {
      var p = st.props[pid];
      if (p.grid) BetonUsine.simulate(p.grid, seconds, BetonEco.factoryCtx(st, pid), 0.5);
    }
    if (typeof BetonEco !== 'undefined') BetonEco.stepSlow(st, seconds);
    if (typeof BetonEmpire !== 'undefined') BetonEmpire.stepSlow(st, seconds);
    return { seconds: seconds, gain: st.money.sale + st.money.propre - before, made: st.stats.made - made };
  }

  /* Boucle d'animation (navigateur seulement). */
  function startLoop(frame) {
    var last = 0;
    function tick(ts) {
      var dt = last ? (ts - last) / 1000 : 0.016; last = ts;
      try { frame(Math.min(0.1, dt)); } catch (e) { if (typeof console !== 'undefined') console.error(e); }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  return {
    SAVE_KEY: SAVE_KEY, VERSION: VERSION, TUTO: TUTO,
    rnd: R, rint: rint, pick: pick, makeRng: makeRng, fmt: fmt,
    newGame: newGame, step: step, stepMe: stepMe, stepWorld: stepWorld, applyAction: applyAction, stepFactories: stepFactories, emit: emit, drain: drain, ensureRuntime: ensureRuntime,
    munitions: munitions, reparer: reparer, serialize: serialize, deserialize: deserialize, save: save, load: load, hasSave: hasSave, wipe: wipe,
    ecrire: ecrire, sansSauver: sansSauver, lire: lire, lireSecours: lireSecours, mettreDeCote: mettreDeCote, etatSauve: etatSauve, surSauve: surSauve, oublierSauve: oublierSauve,
    offline: offline, startLoop: startLoop, skipTutorial: skipTutorial, tutoSet: tutoSet
  };
})();
