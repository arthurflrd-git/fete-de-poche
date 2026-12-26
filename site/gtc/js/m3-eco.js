/* Grand Thune City — MODULE 3 « Économie et niveaux ».
 * Argent propre / sale, blanchiment (commerces de façade + express), achat de propriétés, cours du marché
 * par produit et par quartier, réputation (niveaux 1-50), arbre technologique et de compétences. Sans DOM.
 */
var BetonEco = (function () {
  'use strict';

  /* ---------- types de propriétés ---------- */
  var PTYPES = {
    planque: { n: 'Planque', price: 1000, lvl: 1, w: 8, h: 6, heat: 1.0, grid: true },
    garage: { n: 'Garage', price: 9000, lvl: 3, w: 10, h: 7, heat: 0.9, grid: true },
    entrepot: { n: 'Entrepôt', price: 28000, lvl: 6, w: 14, h: 9, heat: 0.85, grid: true },
    maison: { n: 'Maison', price: 45000, lvl: 9, w: 12, h: 8, heat: 0.6, grid: true, safe: true },
    villa: { n: 'Villa', price: 160000, lvl: 16, w: 16, h: 10, heat: 0.5, grid: true, safe: true },
    usine: { n: 'Usine', price: 420000, lvl: 24, w: 22, h: 13, heat: 0.8, grid: true },
    laverie: { n: 'Laverie (façade)', price: 6000, lvl: 2, facade: 6 },
    pizzeria: { n: 'Pizzeria (façade)', price: 24000, lvl: 5, facade: 16 },
    bronzage: { n: 'Salon de bronzage (façade)', price: 75000, lvl: 11, facade: 40 },
    concession: { n: 'Concession auto (façade)', price: 230000, lvl: 20, facade: 100 }
  };

  /* ---------- arbre de recherche (tech : argent + durée) et compétences (points, instantané) ---------- */
  var TREE = [
    // Production
    { id: 'base', br: 'prod', kind: 'tech', n: 'Atelier clandestin', d: 'Quais, convoyeurs, imprimante, expédition, coffre, groupe électrogène.', x: 0, y: 2, req: [], cost: 0, time: 0, lvl: 1, unlock: ['tapis', 'quai', 'sortie', 'stock', 'generateur', 'imprimante'] },
    { id: 'presse', br: 'prod', kind: 'tech', n: 'Métallurgie', d: 'Débloque la Presse (métal → boîtier).', x: 1, y: 0, req: ['base'], cost: 1500, time: 20, lvl: 2, unlock: ['presse'] },
    { id: 'plast', br: 'prod', kind: 'tech', n: 'Plasturgie', d: 'Débloque la Mouleuse (plastique → coque).', x: 1, y: 1, req: ['base'], cost: 1500, time: 20, lvl: 2, unlock: ['mouleuse'] },
    { id: 'massicot', br: 'prod', kind: 'tech', n: 'Coupe de précision', d: 'Débloque le Massicot (liasse → faux billets).', x: 1, y: 2, req: ['base'], cost: 2500, time: 30, lvl: 2, unlock: ['massicot'] },
    { id: 'verre', br: 'prod', kind: 'tech', n: 'Verrerie', d: 'Débloque la Souffleuse (verre → flacon).', x: 1, y: 3, req: ['base'], cost: 2000, time: 25, lvl: 3, unlock: ['souffleuse'] },
    { id: 'tapis2', br: 'prod', kind: 'tech', n: 'Convoyeurs rapides', d: 'Convoyeurs ×2 plus rapides.', x: 1, y: 4, req: ['base'], cost: 2500, time: 30, lvl: 4, unlock: ['tapis2'] },
    { id: 'graveuse', br: 'prod', kind: 'tech', n: 'Électronique pirate', d: 'Débloque la Graveuse (silicium + coque → puce).', x: 2, y: 1, req: ['plast'], cost: 6000, time: 45, lvl: 5, unlock: ['graveuse'] },
    { id: 'emball', br: 'prod', kind: 'tech', n: 'Emballage premium', d: 'Débloque l\u2019Emballeuse : des caisses qui se vendent +50 %.', x: 2, y: 2, req: ['massicot'], cost: 14000, time: 60, lvl: 9, unlock: ['emballeuse'] },
    { id: 'melange', br: 'prod', kind: 'tech', n: 'Chimie des parfums', d: 'Débloque le Mélangeur (flacon + essence → parfum).', x: 2, y: 3, req: ['verre'], cost: 5000, time: 40, lvl: 5, unlock: ['melangeur'] },
    { id: 'grid1', br: 'prod', kind: 'tech', n: 'Agrandissement I', d: 'Toutes les grilles : +2 colonnes, +1 ligne.', x: 2, y: 4, req: ['tapis2'], cost: 5000, time: 40, lvl: 5, fx: { gw: 2, gh: 1 } },
    { id: 'assembl', br: 'prod', kind: 'tech', n: 'Horlogerie', d: 'Débloque l\u2019Assembleuse (boîtier + puce → montre).', x: 3, y: 0, req: ['presse', 'graveuse'], cost: 15000, time: 60, lvl: 8, unlock: ['assembleuse'] },
    { id: 'minage', br: 'prod', kind: 'tech', n: 'Minage de cryptos', d: 'Débloque la Ferme de minage (puce → crypto-jeton).', x: 3, y: 1, req: ['graveuse'], cost: 30000, time: 90, lvl: 13, unlock: ['minage'] },
    { id: 'solaire', br: 'prod', kind: 'tech', n: 'Énergie solaire', d: 'Débloque les Panneaux solaires (gratuits, le jour).', x: 3, y: 3, req: ['verre'], cost: 8000, time: 45, lvl: 7, unlock: ['solaire'] },
    { id: 'tapis3', br: 'prod', kind: 'tech', n: 'Convoyeurs express', d: 'Les convoyeurs les plus rapides.', x: 3, y: 4, req: ['tapis2'], cost: 12000, time: 60, lvl: 11, unlock: ['tapis3'] },
    { id: 'eff1', br: 'prod', kind: 'tech', n: 'Optimisation', d: 'Toutes les machines +20 % de vitesse.', x: 4, y: 2, req: ['emball'], cost: 12000, time: 60, lvl: 10, fx: { speed: 0.2 } },
    { id: 'grid2', br: 'prod', kind: 'tech', n: 'Agrandissement II', d: 'Toutes les grilles : +2 colonnes, +1 ligne.', x: 4, y: 4, req: ['grid1'], cost: 18000, time: 70, lvl: 12, fx: { gw: 2, gh: 1 } },
    { id: 'eff2', br: 'prod', kind: 'tech', n: 'Chaîne parfaite', d: 'Toutes les machines encore +25 %.', x: 5, y: 2, req: ['eff1', 'assembl'], cost: 45000, time: 120, lvl: 20, fx: { speed: 0.25 } },
    { id: 'art', br: 'prod', kind: 'tech', n: 'Atelier du faussaire', d: 'Débloque le Chevalet (toile + pigments → faux tableau).', x: 1, y: 5, req: ['base'], cost: 4000, time: 35, lvl: 4, unlock: ['chevalet'] },
    { id: 'art2', br: 'prod', kind: 'tech', n: 'Certificats « officiels »', d: 'Débloque l\u2019Encadreuse (tableau + boîtier → œuvre).', x: 2, y: 5, req: ['art', 'presse'], cost: 16000, time: 60, lvl: 9, unlock: ['encadreuse'] },
    { id: 'luxe', br: 'prod', kind: 'tech', n: 'Haute contrefaçon', d: 'Palier 4 : l\u2019Atelier Écrin (Coffret Prestige, jeton d\u2019art).', x: 4, y: 5, req: ['art2', 'assembl'], cost: 70000, time: 120, lvl: 16, unlock: ['ecrin'] },
    { id: 'grid3', br: 'prod', kind: 'tech', n: 'Agrandissement III', d: 'Toutes les grilles : +2 colonnes, +2 lignes.', x: 5, y: 4, req: ['grid2'], cost: 60000, time: 120, lvl: 22, fx: { gw: 2, gh: 2 } },
    // Véhicules
    { id: 'moteur1', br: 'auto', kind: 'tech', n: 'Préparation moteur', d: 'Tes voitures +12 % de vitesse.', x: 1, y: 6, req: ['base'], cost: 3000, time: 25, lvl: 3, fx: { carSpeed: 0.12 } },
    { id: 'pneus', br: 'auto', kind: 'tech', n: 'Pneus sport', d: 'Tenue de route +25 %.', x: 2, y: 6, req: ['moteur1'], cost: 4500, time: 30, lvl: 5, fx: { carGrip: 0.25 } },
    { id: 'blindage', br: 'auto', kind: 'tech', n: 'Carrosserie blindée', d: 'Tes voitures encaissent 60 % de chocs en plus.', x: 3, y: 6, req: ['pneus'], cost: 10000, time: 45, lvl: 9, fx: { carHp: 0.6 } },
    { id: 'moteur2', br: 'auto', kind: 'tech', n: 'Turbo', d: 'Tes voitures encore +15 % de vitesse.', x: 4, y: 6, req: ['blindage'], cost: 20000, time: 60, lvl: 14, fx: { carSpeed: 0.15 } },
    // Combat (compétences)
    { id: 'endurance', br: 'combat', kind: 'skill', n: 'Endurance', d: '+25 PV maximum.', x: 1, y: 8, req: ['base'], sp: 1, lvl: 2, fx: { hp: 25 } },
    { id: 'boxe', br: 'combat', kind: 'skill', n: 'Boxe', d: 'Coups de poing +60 %.', x: 2, y: 8, req: ['endurance'], sp: 1, lvl: 2, fx: { melee: 0.6 } },
    { id: 'batte', br: 'combat', kind: 'skill', n: 'Batte', d: 'Débloque la batte de baseball.', x: 3, y: 8, req: ['boxe'], sp: 1, lvl: 3, weapon: 'batte' },
    { id: 'pistolet', br: 'combat', kind: 'skill', n: 'Pistolet', d: 'Débloque le pistolet (munitions en boutique).', x: 2, y: 9, req: ['endurance'], sp: 2, lvl: 4, weapon: 'pistolet' },
    { id: 'visee', br: 'combat', kind: 'skill', n: 'Visée', d: 'Dégâts des armes +30 %.', x: 3, y: 9, req: ['pistolet'], sp: 2, lvl: 6, fx: { dmg: 0.3 } },
    { id: 'smg', br: 'combat', kind: 'skill', n: 'Pistolet-mitrailleur', d: 'Débloque le pistolet-mitrailleur.', x: 4, y: 9, req: ['visee'], sp: 3, lvl: 10, weapon: 'smg' },
    { id: 'confettis', br: 'combat', kind: 'skill', n: 'Artificier de fête', d: 'Débloque le Lance-confettis : une grande gerbe qui étourdit tout un groupe.', x: 2, y: 10, req: ['endurance'], sp: 1, lvl: 3, weapon: 'confettis' },
    { id: 'ventouses', br: 'combat', kind: 'skill', n: 'Archer du dimanche', d: 'Débloque l\u2019Arc à ventouses : silencieux, il englue piétons et voitures.', x: 3, y: 10, req: ['confettis'], sp: 2, lvl: 6, weapon: 'ventouses' },
    { id: 'peau', br: 'combat', kind: 'skill', n: 'Peau dure', d: '+40 PV maximum, récupération plus rapide.', x: 4, y: 8, req: ['batte'], sp: 2, lvl: 12, fx: { hp: 40, regen: 1 } },
    // Discrétion
    { id: 'discret1', br: 'stealth', kind: 'skill', n: 'Profil bas', d: 'La police te repère 25 % moins loin.', x: 1, y: 11, req: ['base'], sp: 1, lvl: 2, fx: { vision: 0.25 } },
    { id: 'discret2', br: 'stealth', kind: 'skill', n: 'Fantôme', d: 'Les étoiles s\u2019éteignent 2× plus vite.', x: 2, y: 11, req: ['discret1'], sp: 2, lvl: 5, fx: { decay: 1 } },
    { id: 'couverture', br: 'stealth', kind: 'skill', n: 'Couverture', d: 'La chaleur de tes propriétés monte 35 % moins vite.', x: 2, y: 12, req: ['discret1'], sp: 2, lvl: 4, fx: { heat: 0.35 } },
    { id: 'contacts', br: 'stealth', kind: 'skill', n: 'Contacts dans la police', d: 'Pots-de-vin et amendes −50 %.', x: 3, y: 12, req: ['couverture'], sp: 2, lvl: 8, fx: { bribe: 0.5 } },
    { id: 'ombre', br: 'stealth', kind: 'skill', n: 'Homme de l\u2019ombre', d: 'Moins de témoins : vols de voiture rarement signalés.', x: 3, y: 11, req: ['discret2'], sp: 2, lvl: 9, fx: { witness: 0.6 } },
    // Négociation
    { id: 'nego1', br: 'nego', kind: 'skill', n: 'Baratin', d: 'Prix de vente +8 %.', x: 1, y: 14, req: ['base'], sp: 1, lvl: 2, fx: { sell: 0.08 } },
    { id: 'grossiste', br: 'nego', kind: 'skill', n: 'Grossiste', d: 'Matières premières −20 %.', x: 1, y: 15, req: ['base'], sp: 1, lvl: 3, fx: { raw: 0.2 } },
    { id: 'nego2', br: 'nego', kind: 'skill', n: 'Marchand', d: 'Prix de vente encore +10 %.', x: 2, y: 14, req: ['nego1'], sp: 2, lvl: 6, fx: { sell: 0.1 } },
    { id: 'compta1', br: 'nego', kind: 'skill', n: 'Comptable', d: 'Frais de blanchiment −8 points.', x: 2, y: 15, req: ['grossiste'], sp: 2, lvl: 4, fx: { fee: 0.08 } },
    { id: 'immo', br: 'nego', kind: 'skill', n: 'Agent immobilier', d: 'Propriétés −15 %.', x: 3, y: 14, req: ['nego2'], sp: 2, lvl: 8, fx: { prop: 0.15 } },
    { id: 'compta2', br: 'nego', kind: 'skill', n: 'Expert-comptable', d: 'Frais de blanchiment encore −8 points.', x: 3, y: 15, req: ['compta1'], sp: 3, lvl: 12, fx: { fee: 0.08 } },
    { id: 'requin', br: 'nego', kind: 'skill', n: 'Requin des affaires', d: 'Contrats +25 % de récompense.', x: 4, y: 14, req: ['immo'], sp: 3, lvl: 15, fx: { contract: 0.25 } }
  ];
  var BRANCHES = { prod: 'Production', auto: 'Véhicules', combat: 'Combat', stealth: 'Discrétion', nego: 'Négociation' };
  var NODE = {}; TREE.forEach(function (n) { NODE[n.id] = n; });

  /* Goûts des quartiers (multiplicateur cible de la demande). */
  var TASTE = {
    centre: { puce: 1.25, crypto: 1.3, billets: 1.1, montre: 1.1, nft: 1.35 },
    port: { caisse_b: 1.3, caisse_m: 1.25, caisse_p: 1.3, parfum: 1.15, coffret: 1.2 },
    banlieue: { billets: 1.25, coque: 1.1, flacon: 1.1, liasse: 1.1, tableau: 1.15 },
    villas: { montre: 1.35, parfum: 1.35, caisse_m: 1.2, crypto: 1.15, oeuvre: 1.4, coffret: 1.3 },
    industrie: { boitier: 1.2, puce: 1.1, liasse: 0.9, tableau: 0.9 }
  };

  /* Une nouvelle région donne les goûts de ses quartiers dans sa fiche (« gout »). */
  function gouts(d) { return TASTE[d] || (BetonVille.DISTRICTS[d] || {}).gout || {}; }

  /* ---------- modificateurs issus des recherches ---------- */
  /** @type {{ key: string, m: any }} */
  var modCache = { key: '', m: null };
  /** @param {Partie} st */
  function mods(st) {
    var key = st.research.done.join(',');
    if (modCache.key === key && modCache.m) return modCache.m;
    var m = { speed: 0, gw: 0, gh: 0, carSpeed: 0, carGrip: 0, carHp: 0, hp: 0, melee: 0, dmg: 0, regen: 0, vision: 0, decay: 0, heat: 0, bribe: 0, witness: 0, sell: 0, raw: 0, fee: 0, prop: 0, contract: 0, unlock: {}, weapons: { poings: true } };
    st.research.done.forEach(function (id) {
      var n = NODE[id]; if (!n) return;
      if (n.fx) for (var k in n.fx) m[k] += n.fx[k];
      if (n.unlock) n.unlock.forEach(function (u) { m.unlock[u] = true; });
      if (n.weapon) m.weapons[n.weapon] = true;
    });
    modCache = { key: key, m: m };
    return m;
  }
  /** @param {Partie} st */
  function unlocked(st, machine) { return !!mods(st).unlock[machine]; }

  /* ---------- argent ---------- */
  /** @param {Partie} st */
  function spend(st, amount, mode) {
    amount = Math.max(0, amount); if (amount !== amount) return false; // prix illisible : rien n'est dépensé
    var M = st.money;
    if (mode === 'propre') { if (M.propre + 1e-9 < amount) return false; M.propre -= amount; return true; }
    if (M.sale + M.propre + 1e-9 < amount) return false;
    var fromSale = Math.min(M.sale, amount);
    M.sale -= fromSale; M.propre -= amount - fromSale;
    if (M.propre < 0) M.propre = 0;
    return true;
  }
  /** @param {Partie} st */
  function totalMoney(st) { return st.money.propre + st.money.sale; }
  /** @param {Partie} st */
  function launderFee(st) { return Math.max(0.05, 0.25 - mods(st).fee); }
  /** @param {Partie} st */
  function expressFee(st) { return Math.max(0.15, 0.35 - mods(st).fee); }
  /** @param {Partie} st */
  function launderExpress(st, amount) {
    amount = Math.min(st.money.sale, Math.max(0, amount));
    if (amount < 1) return 0;
    var got = Math.floor(amount * (1 - expressFee(st)));
    st.money.sale -= amount; st.money.propre += got; st.stats.laundered += got;
    BetonCore.emit(st, 'launder', { amount: amount, got: got });
    return got;
  }

  /* ---------- réputation ---------- */
  function xpNeed(l) { return Math.floor(100 * Math.pow(l, 1.5)); }
  /** @param {Partie} st */
  function addXP(st, n) {
    if (st.level >= 50) return;
    st.xpFrac += n;
    var whole = Math.floor(st.xpFrac); st.xpFrac -= whole; st.xp += whole;
    while (st.level < 50 && st.xp >= xpNeed(st.level)) {
      st.xp -= xpNeed(st.level); st.level++; st.sp++;
      BetonCore.emit(st, 'level', { level: st.level });
    }
  }

  /* ---------- marché ---------- */
  function sellables() { var o = []; for (var k in BetonUsine.ITEMS) if (BetonUsine.ITEMS[k].v) o.push(k); return o; }
  /** @param {Partie} st */
  function init(st) {
    var m = { d: {}, g: {}, hist: {}, ev: null, t: 0, evT: 60 };
    var keys = sellables();
    BetonVille.DLIST.forEach(function (d) {
      m.d[d] = {};
      keys.forEach(function (k) { m.d[d][k] = (gouts(d)[k] || 1) * (0.9 + BetonCore.rnd(st) * 0.2); });
    });
    keys.forEach(function (k) { m.g[k] = 1; m.hist[k] = []; });
    st.market = m;
    for (var i = 0; i < 20; i++) marketTick(st);
  }
  /** @param {Partie} st */
  function marketTick(st) {
    var m = st.market, R = BetonCore.rnd, keys = sellables();
    Object.keys(m.d).forEach(function (d) { // tous les quartiers déjà connus : les usines d'une autre région vendent toujours
      keys.forEach(function (k) {
        var tgt = gouts(d)[k] || 1, f = m.d[d][k];
        f += (tgt - f) * 0.06 + (R(st) - 0.5) * 0.07;
        m.d[d][k] = Math.max(0.55, Math.min(1.7, f));
      });
    });
    keys.forEach(function (k) {
      m.g[k] = Math.max(0.8, Math.min(1.25, m.g[k] + (1 - m.g[k]) * 0.05 + (R(st) - 0.5) * 0.04));
      var h = m.hist[k]; h.push(Math.round(avgPrice(st, k))); if (h.length > 40) h.shift();
    });
  }
  var EVENTS = [
    { k: 'montre', mul: 1.5, t: 'Gala de charité sur la colline : les montres s\u2019arrachent !' },
    { k: 'parfum', mul: 1.5, t: 'Fête des mères : ruée sur les parfums !' },
    { k: 'crypto', mul: 1.6, t: 'Les cryptos s\u2019envolent !' },
    { k: 'crypto', mul: 0.6, t: 'Krach des cryptos…' },
    { k: 'billets', mul: 1.4, t: 'Les distributeurs sont en panne : les faux billets circulent bien.' },
    { k: 'billets', mul: 0.7, t: 'Nouvelle encre anti-fraude : les faux billets se vendent mal.' },
    { k: 'puce', mul: 1.5, t: 'Pénurie mondiale de puces !' },
    { k: 'caisse_m', mul: 1.4, t: 'Un cargo cherche des caisses de montres au port.' }
  ];
  /** @param {Partie} st */
  function eventMul(st, k) { var e = st.market.ev; return e && e.k === k ? e.mul : 1; }
  /* Bonus du module « empire » (prestige de la villa, territoires) — absent dans les vieux tests. */
  function EX() { return typeof BetonEmpire !== 'undefined' ? BetonEmpire : null; }
  /** @param {Partie} st */
  function price(st, k, d) {
    var I = BetonUsine.ITEMS[k]; if (!I) return 0;
    if (I.raw) return Math.round(rawCost(st, k) * 0.5 * 100) / 100;
    var m = st.market, f = (m.d[d] && m.d[d][k]) || 1;
    var ex = EX(), bonus = ex ? ex.sellBonus(st, d) : 0;
    return Math.max(1, Math.round(I.v * f * (m.g[k] || 1) * eventMul(st, k) * (1 + mods(st).sell + bonus)));
  }
  /** @param {Partie} st */
  function avgPrice(st, k) {
    var s = 0; BetonVille.DLIST.forEach(function (d) { s += price(st, k, d); }); return s / BetonVille.DLIST.length;
  }
  /** @param {Partie} st */
  function rawCost(st, k) { return BetonUsine.ITEMS[k].raw * (1 - mods(st).raw); }
  /** @param {Partie} st */
  function bestDistrict(st, k) {
    var best = null, bp = -1;
    BetonVille.DLIST.forEach(function (d) { var p = price(st, k, d); if (p > bp) { bp = p; best = d; } });
    return { d: best, p: bp };
  }

  /* Une vente fait baisser le cours du produit dans ce quartier ; il remonte tout seul (marketTick). Toute vente au cours du marché doit passer par ici. */
  /** @param {Partie} st @param {string} k @param {string} d */
  function peser(st, k, d) {
    var f = st.market.d[d], I = BetonUsine.ITEMS[k];
    if (f && f[k] != null && !I.raw) f[k] = Math.max(0.55, f[k] - 0.0025 * Math.min(4, I.v / 35));
  }

  /* ---------- usine ↔ économie ---------- */
  /** @param {Partie} st @param {string} pid */
  function factoryCtx(st, pid) {
    var p = st.props[pid], def = BetonVille.propDef(pid), d = def ? def.d : 'centre', m = mods(st), lt = BetonVille.light(st.clock);
    var ty = PTYPES[p.type] || PTYPES.planque, ex = EX(), pm = ex ? ex.propMods(st, pid) : { speed: 0, heat: 0 };
    return {
      speedMul: (1 + m.speed) * (1 + pm.speed), daylight: lt.day,
      buy: function (k) { var c = rawCost(st, k); if (!spend(st, c, 'any')) return false; p.spent = (p.spent || 0) + c; return true; },
      sell: function (k) {
        var pr = price(st, k, d);
        st.money.sale += pr; st.stats.sold++; st.stats.earned += pr;
        p.earned = (p.earned || 0) + pr;
        peser(st, k, d);
        addXP(st, pr / 20);
        st.rt.saleAcc += pr;
        st.rt.lastSale = { pid: pid, k: k, p: pr, t: st.t };
        return true;
      },
      pay: function (eur) { return spend(st, eur, 'any'); },
      heat: function (n) { p.heat = Math.min(100, (p.heat || 0) + n * ty.heat * (1 - m.heat) * (1 - pm.heat)); },
      made: function () { st.stats.made++; }
    };
  }
  /** @param {Partie} st */
  function gridSize(st, type) {
    var t = PTYPES[type], m = mods(st);
    return { w: t.w + m.gw, h: t.h + m.gh };
  }
  /** @param {Partie} st @param {string} pid */
  function propPrice(st, pid) {
    var def = BetonVille.propDef(pid); if (!def || !PTYPES[def.type]) return Infinity;
    return Math.round(PTYPES[def.type].price * (1 - mods(st).prop) / 10) * 10;
  }
  /** @param {Partie} st @param {string} pid @returns {Reponse} */
  function canBuy(st, pid) {
    var def = BetonVille.propDef(pid);
    if (!def || !PTYPES[def.type]) return { ok: false, why: 'Pas à vendre' };
    if (st.props[pid]) return { ok: false, why: 'Déjà à toi' };
    if (!BetonVille.propIci(pid)) return { ok: false, why: 'Ce lieu est dans une autre région' };
    var t = PTYPES[def.type];
    if (st.level < t.lvl) return { ok: false, why: 'Réputation ' + t.lvl + ' requise' };
    var pr = propPrice(st, pid);
    if (st.money.propre < pr) return { ok: false, why: 'Il faut ' + BetonCore.fmt(pr) + ' d\u2019argent propre' };
    return { ok: true, price: pr };
  }
  /** @param {Partie} st @param {string} pid */
  function buyProperty(st, pid) {
    var c = canBuy(st, pid); if (!c.ok) return c;
    var def = BetonVille.propDef(pid), t = PTYPES[def.type];
    spend(st, c.price, 'propre');
    var p = { type: def.type, heat: 0, earned: 0, spent: 0, bought: st.t };
    if (t.grid) {
      var gs = gridSize(st, def.type);
      p.grid = BetonUsine.createGrid(gs.w, gs.h);
      if (pid === 'pl1' && !st.tuto.done) starterKit(p.grid);
      else { BetonUsine.place(p.grid, 0, 0, 'generateur', 0); }
    }
    st.props[pid] = p;
    addXP(st, Math.max(40, c.price / 60));
    BetonCore.emit(st, 'buy', { pid: pid, name: def.name });
    return { ok: true };
  }
  /* Kit de départ du tutoriel : groupe électrogène + deux quais déjà posés. */
  function starterKit(g) { // grille neuve : ces deux places sont toujours libres
    BetonUsine.place(g, 0, 5, 'generateur', 0);
    /** @type {any} */ var q1 = BetonUsine.place(g, 0, 1, 'quai', 0); q1.rc = 'papier';
    /** @type {any} */ var q2 = BetonUsine.place(g, 0, 3, 'quai', 0); q2.rc = 'encre';
    g.hints = [{ x: 1, y: 1, t: 'tapis', r: 0 }, { x: 2, y: 1, t: 'tapis', r: 1 }, { x: 1, y: 3, t: 'tapis', r: 0 }, { x: 2, y: 3, t: 'tapis', r: 3 },
      { x: 2, y: 2, t: 'imprimante', r: 0 }, { x: 3, y: 2, t: 'tapis', r: 0 }, { x: 4, y: 2, t: 'tapis', r: 0 }, { x: 5, y: 2, t: 'sortie', r: 0 }];
  }
  /* Placement payant (appelé par l'interface). */
  /** @param {Partie} st @param {string} pid */
  function buildMachine(st, pid, x, y, t, r) {
    var p = st.props[pid]; if (!p || !p.grid) return { ok: false, why: 'Aucune grille' };
    var M = BetonUsine.MACHINES[t];
    if (!M) return { ok: false, why: 'Machine inconnue' };
    if (!unlocked(st, t)) return { ok: false, why: 'À rechercher d\u2019abord' };
    if (!BetonUsine.canPlace(p.grid, x, y, t)) return { ok: false, why: 'Case occupée' };
    if (!spend(st, M.cost, 'any')) return { ok: false, why: 'Pas assez d\u2019argent' };
    BetonUsine.place(p.grid, x, y, t, r);
    if (p.grid.hints) p.grid.hints = p.grid.hints.filter(function (h) { return !(h.x === x && h.y === y); });
    return { ok: true };
  }
  /** @param {Partie} st @param {string} pid */
  function destroyMachine(st, pid, x, y) {
    var p = st.props[pid]; if (!p || !p.grid) return 0;
    var c = BetonUsine.remove(p.grid, x, y); if (!c) return 0;
    var r = BetonUsine.refund(c); st.money.sale += r;
    return r;
  }
  /** @param {Partie} st @param {string} pid */
  function upgradeMachine(st, pid, x, y) {
    var p = st.props[pid], c = p && p.grid && BetonUsine.get(p.grid, x, y);
    if (!c || !BetonUsine.canUpgrade(c)) return { ok: false, why: 'Niveau maximum' };
    var cost = BetonUsine.upgradeCost(c.t, c.lv);
    if (!spend(st, cost, 'any')) return { ok: false, why: 'Pas assez d\u2019argent' };
    BetonUsine.upgrade(c);
    return { ok: true };
  }

  /* ---------- recherche ---------- */
  /** @param {Partie} st */
  function nodeState(st, id) {
    var n = NODE[id], R = st.research;
    if (R.done.indexOf(id) >= 0) return 'done';
    if (R.cur && R.cur.id === id) return 'running';
    for (var i = 0; i < n.req.length; i++) if (R.done.indexOf(n.req[i]) < 0) return 'locked';
    if (st.level < n.lvl) return 'level';
    return 'available';
  }
  /** @param {Partie} st */
  function research(st, id) {
    var n = NODE[id]; if (!n) return { ok: false, why: 'Inconnu' };
    var s = nodeState(st, id);
    if (s === 'done') return { ok: false, why: 'Déjà acquis' };
    if (s === 'running') return { ok: false, why: 'En cours' };
    if (s === 'locked') return { ok: false, why: 'Prérequis manquants' };
    if (s === 'level') return { ok: false, why: 'Réputation ' + n.lvl + ' requise' };
    if (n.kind === 'skill') {
      if (st.sp < n.sp) return { ok: false, why: n.sp + ' point(s) de compétence requis' };
      st.sp -= n.sp; complete(st, id);
      return { ok: true };
    }
    if (st.research.cur) return { ok: false, why: 'Une recherche est déjà en cours' };
    if (!spend(st, n.cost, 'any')) return { ok: false, why: 'Il faut ' + BetonCore.fmt(n.cost) };
    st.research.cur = { id: id, t: 0 };
    BetonCore.emit(st, 'researchStart', { id: id });
    return { ok: true };
  }
  /** @param {Partie} st */
  function complete(st, id) {
    var n = NODE[id];
    if (st.research.done.indexOf(id) < 0) st.research.done.push(id);
    if (n.fx && (n.fx.gw || n.fx.gh)) applyGridSizes(st);
    if (n.weapon) { BetonCore.emit(st, 'weapon', { w: n.weapon }); var don = { pistolet: 36, smg: 90, confettis: 15, ventouses: 20 }[n.weapon]; if (don) st.player.ammo[n.weapon] = (st.player.ammo[n.weapon] || 0) + don; }
    if (n.fx && n.fx.hp) st.player.hp += n.fx.hp;
    addXP(st, n.kind === 'tech' ? Math.max(30, n.cost / 50) : 40);
    BetonCore.emit(st, 'research', { id: id, name: n.n });
  }
  /** @param {Partie} st */
  function applyGridSizes(st) {
    for (var pid in st.props) {
      var p = st.props[pid]; if (!p.grid) continue;
      var gs = gridSize(st, p.type);
      BetonUsine.resize(p.grid, Math.max(gs.w, p.grid.w), Math.max(gs.h, p.grid.h));
    }
  }

  /* ---------- pas ---------- */
  /** @param {Partie} st @param {number} dt */
  function step(st, dt) {
    var m = st.market;
    m.t += dt;
    if (m.t >= 4) { m.t -= 4; marketTick(st); }
    m.evT -= dt;
    if (m.ev) { m.ev.t -= dt; if (m.ev.t <= 0) m.ev = null; }
    if (m.evT <= 0) {
      m.evT = 80 + BetonCore.rnd(st) * 80;
      if (!m.ev && BetonCore.rnd(st) < 0.6) {
        var e = BetonCore.pick(st, EVENTS);
        m.ev = { k: e.k, mul: e.mul, t: 70, text: e.t };
        BetonCore.emit(st, 'market', { text: e.t });
      }
    }
    launder(st, dt);
    var R = st.research;
    if (R.cur) {
      R.cur.t += dt;
      if (R.cur.t >= NODE[R.cur.id].time) { var id = R.cur.id; R.cur = null; complete(st, id); }
    }
    // chaleur : décroissance lente
    for (var pid in st.props) {
      var p = st.props[pid];
      if (p.heat > 0) p.heat = Math.max(0, p.heat - dt * 0.06);
    }
  }
  /** @param {Partie} st @param {number} dt */
  function launder(st, dt) {
    var fee = launderFee(st);
    for (var pid in st.props) {
      var t = PTYPES[st.props[pid].type];
      if (!t || !t.facade || st.money.sale <= 0) continue;
      var ex = EX(), rate = t.facade * (ex ? ex.facadeMul(st, pid) : 1);
      var amt = Math.min(st.money.sale, rate * dt), got = amt * (1 - fee);
      st.money.sale -= amt; st.money.propre += got; st.stats.laundered += got;
      st.props[pid].earned = (st.props[pid].earned || 0) + got;
    }
  }
  /* Temps long (absence) : blanchiment et recherche, sans marché détaillé. */
  /** @param {Partie} st */
  function stepSlow(st, seconds) {
    launder(st, seconds);
    var R = st.research;
    if (R.cur) { R.cur.t += seconds; if (R.cur.t >= NODE[R.cur.id].time) { var id = R.cur.id; R.cur = null; complete(st, id); } }
  }
  /* Le marché connaît les quartiers de la région en cours (arrivée dans une région, chargement). */
  /** @param {Partie} st */
  function ouvrirMarche(st) { var keys = sellables(); BetonVille.DLIST.forEach(function (d) { st.market.d[d] = st.market.d[d] || {}; keys.forEach(function (k) { if (st.market.d[d][k] == null) st.market.d[d][k] = 1; }); }); }
  /** @param {Partie} st */
  function afterLoad(st) {
    modCache.key = '';
    if (!st.market) init(st);
    // nouveaux produits ajoutés depuis la sauvegarde
    var keys = sellables(); ouvrirMarche(st);
    keys.forEach(function (k) { if (st.market.g[k] == null) st.market.g[k] = 1; if (!st.market.hist[k]) st.market.hist[k] = []; });
    applyGridSizes(st);
  }

  /** @param {Partie} st */
  function countProps(st) { var n = 0; for (var k in st.props) n++; return n; }
  /** @param {Partie} st */
  function summary(st) {
    var n = countProps(st);
    return 'Niveau ' + st.level + ' · ' + n + ' propriété' + (n > 1 ? 's' : '') + ' · ' + BetonCore.fmt(totalMoney(st));
  }
  /** @param {Partie} st */
  function maxHp(st) { return 100 + mods(st).hp; }
  /** @param {Partie} st @param {string} pid */
  function propValue(st, pid) { var def = BetonVille.propDef(pid); return def && PTYPES[def.type] ? PTYPES[def.type].price : 0; }

  return {
    PTYPES: PTYPES, TREE: TREE, NODE: NODE, BRANCHES: BRANCHES, TASTE: TASTE,
    mods: mods, unlocked: unlocked, spend: spend, totalMoney: totalMoney, launderFee: launderFee, expressFee: expressFee, launderExpress: launderExpress,
    xpNeed: xpNeed, addXP: addXP, init: init, price: price, avgPrice: avgPrice, rawCost: rawCost, bestDistrict: bestDistrict, sellables: sellables,
    factoryCtx: factoryCtx, gridSize: gridSize, propPrice: propPrice, canBuy: canBuy, buyProperty: buyProperty,
    buildMachine: buildMachine, destroyMachine: destroyMachine, upgradeMachine: upgradeMachine,
    peser: peser, nodeState: nodeState, research: research, step: step, stepSlow: stepSlow, afterLoad: afterLoad, ouvrirMarche: ouvrirMarche, summary: summary, countProps: countProps, maxHp: maxHp, propValue: propValue, EVENTS: EVENTS
  };
})();
