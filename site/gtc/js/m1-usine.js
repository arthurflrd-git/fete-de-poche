/* Grand Thune City — MODULE 1 « La grille d'usine ».
 * Chaque propriété possède une grille intérieure. Machines 1×1 orientées (r : 0 Est, 1 Sud, 2 Ouest, 3 Nord).
 * Flux réel d'objets sur les convoyeurs, recettes sur 3 paliers, électricité (production / consommation),
 * améliorations de machines. Sans DOM.
 *   ctx (fourni par le module 3) : { buy(k)→bool, sell(k)→bool, pay(€)→bool, heat(n), made(k), speedMul, daylight, unlocked(t) }
 */
var BetonUsine = (function () {
  'use strict';
  var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var GAP = 0.5;          // écart minimal entre deux objets sur un convoyeur (en cases)
  var LV_SPEED = [0, 1, 1.6, 2.3], LV_POWER = [0, 1, 1.3, 1.6];
  var QUAI_T = 2.2;       // secondes par livraison au niveau 1

  /* s = forme dessinée */
  var ITEMS = {
    papier: { n: 'Papier', c: '#F3EBD3', s: 'sheet', raw: 2 },
    encre: { n: 'Encre', c: '#3B6BFF', s: 'drop', raw: 3 },
    metal: { n: 'Métal', c: '#AEB9C8', s: 'bar', raw: 4 },
    plastique: { n: 'Plastique', c: '#FF7EB6', s: 'ball', raw: 2 },
    verre: { n: 'Verre', c: '#9FF3FF', s: 'gem', raw: 3 },
    silicium: { n: 'Silicium', c: '#7C80A6', s: 'wafer', raw: 6 },
    essence: { n: 'Essence florale', c: '#FFB347', s: 'drop', raw: 5 },
    toile: { n: 'Toile vierge', c: '#F7F0DC', s: 'sheet', raw: 3 },
    pigment: { n: 'Pigments', c: '#FF5FD2', s: 'ball', raw: 4 },
    liasse: { n: 'Liasse vierge', c: '#DDF3C8', s: 'stack', v: 14, tier: 1 },
    boitier: { n: 'Boîtier', c: '#D6DCE6', s: 'ring', v: 11, tier: 1 },
    coque: { n: 'Coque', c: '#FF5FA2', s: 'box', v: 6, tier: 1 },
    flacon: { n: 'Flacon', c: '#BFF8FF', s: 'bottle', v: 8, tier: 1 },
    billets: { n: 'Faux billets', c: '#4FD978', s: 'stack', v: 34, tier: 2 },
    puce: { n: 'Puce piratée', c: '#2EE6A6', s: 'chip', v: 32, tier: 2 },
    parfum: { n: 'Parfum de contrebande', c: '#C77DFF', s: 'bottle', v: 38, tier: 2 },
    montre: { n: 'Montre contrefaite', c: '#FFD23F', s: 'watch', v: 98, tier: 3 },
    crypto: { n: 'Crypto-jeton', c: '#FF9F1C', s: 'coin', v: 150, tier: 3 },
    caisse_b: { n: 'Caisse de billets', c: '#3FAF5C', s: 'crate', v: 205, tier: 3 },
    caisse_m: { n: 'Caisse de montres', c: '#E0B000', s: 'crate', v: 430, tier: 3 },
    caisse_p: { n: 'Caisse de parfums', c: '#9B5DE5', s: 'crate', v: 215, tier: 3 },
    tableau: { n: 'Faux tableau de maître', c: '#FFB86B', s: 'frame', v: 44, tier: 2 },
    oeuvre: { n: 'Œuvre « authentique »', c: '#E9C46A', s: 'frame', v: 170, tier: 3 },
    nft: { n: 'Jeton d\u2019art numérique', c: '#5EF0FF', s: 'coin', v: 560, tier: 4 },
    coffret: { n: 'Coffret Prestige', c: '#FF3D8B', s: 'chest', v: 1100, tier: 4 }
  };
  var RAWS = ['papier', 'encre', 'metal', 'plastique', 'verre', 'silicium', 'essence', 'toile', 'pigment'];

  var RECIPES = {
    imp: { m: 'imprimante', in: { papier: 1, encre: 1 }, out: 'liasse', t: 2.4, heat: 0.12 },
    pre: { m: 'presse', in: { metal: 1 }, out: 'boitier', t: 2, heat: 0.06 },
    mou: { m: 'mouleuse', in: { plastique: 1 }, out: 'coque', t: 1.5, heat: 0.04 },
    sou: { m: 'souffleuse', in: { verre: 1 }, out: 'flacon', t: 2, heat: 0.05 },
    mas: { m: 'massicot', in: { liasse: 1 }, out: 'billets', t: 2.6, heat: 0.25 },
    gra: { m: 'graveuse', in: { silicium: 1, coque: 1 }, out: 'puce', t: 3.2, heat: 0.2 },
    mel: { m: 'melangeur', in: { flacon: 1, essence: 1 }, out: 'parfum', t: 3, heat: 0.18 },
    ass: { m: 'assembleuse', in: { boitier: 1, puce: 1 }, out: 'montre', t: 4, heat: 0.4 },
    min: { m: 'minage', in: { puce: 1 }, out: 'crypto', t: 8, heat: 0.3 },
    emb: { m: 'emballeuse', in: { billets: 4 }, out: 'caisse_b', t: 4, heat: 0.3 },
    emm: { m: 'emballeuse', in: { montre: 3 }, out: 'caisse_m', t: 4, heat: 0.4 },
    emp: { m: 'emballeuse', in: { parfum: 4 }, out: 'caisse_p', t: 4, heat: 0.3 },
    pei: { m: 'chevalet', in: { toile: 1, pigment: 1 }, out: 'tableau', t: 3, heat: 0.08 },
    enc: { m: 'encadreuse', in: { tableau: 1, boitier: 1 }, out: 'oeuvre', t: 4.5, heat: 0.25 },
    cof: { m: 'ecrin', in: { montre: 1, parfum: 1, oeuvre: 1 }, out: 'coffret', t: 6, heat: 0.6 },
    nft: { m: 'ecrin', in: { crypto: 1, tableau: 2 }, out: 'nft', t: 6, heat: 0.4 }
  };

  /* cat : log (logistique), prod (production), pow (énergie). tech : recherche requise (module 3). */
  var MACHINES = {
    tapis: { n: 'Convoyeur', cost: 10, cat: 'log', belt: 1.6, desc: 'Transporte les objets dans le sens de la flèche.' },
    tapis2: { n: 'Convoyeur rapide', cost: 30, cat: 'log', belt: 3, tech: 'tapis2', desc: 'Deux fois plus rapide.' },
    tapis3: { n: 'Convoyeur express', cost: 80, cat: 'log', belt: 5, tech: 'tapis3', desc: 'Le plus rapide du marché noir.' },
    quai: { n: 'Quai de livraison', cost: 150, cat: 'log', pw: 2, desc: 'Achète une matière première en continu et la pousse devant lui.' },
    stock: { n: 'Coffre', cost: 200, cat: 'log', cap: 60, desc: 'Stocke jusqu\u2019à 60 objets et les ressort devant lui.' },
    sortie: { n: 'Quai d\u2019expédition', cost: 300, cat: 'log', pw: 2, desc: 'Vend tout ce qu\u2019il reçoit au prix du quartier (argent sale).' },
    generateur: { n: 'Groupe électrogène', cost: 400, cat: 'pow', gen: 50, run: 0.12, desc: '+50 kW. Consomme du carburant (0,12 €/s).' },
    solaire: { n: 'Panneaux solaires', cost: 900, cat: 'pow', gen: 30, solar: true, tech: 'solaire', desc: '+30 kW le jour, presque rien la nuit. Gratuit.' },
    imprimante: { n: 'Imprimante', cost: 500, cat: 'prod', pw: 10, rec: ['imp'], desc: 'Papier + encre → liasse vierge.' },
    presse: { n: 'Presse', cost: 600, cat: 'prod', pw: 12, rec: ['pre'], tech: 'presse', desc: 'Métal → boîtier.' },
    mouleuse: { n: 'Mouleuse', cost: 450, cat: 'prod', pw: 8, rec: ['mou'], tech: 'plast', desc: 'Plastique → coque.' },
    souffleuse: { n: 'Souffleuse de verre', cost: 550, cat: 'prod', pw: 10, rec: ['sou'], tech: 'verre', desc: 'Verre → flacon.' },
    massicot: { n: 'Massicot', cost: 900, cat: 'prod', pw: 10, rec: ['mas'], tech: 'massicot', desc: 'Liasse → faux billets.' },
    graveuse: { n: 'Graveuse de puces', cost: 1500, cat: 'prod', pw: 18, rec: ['gra'], tech: 'graveuse', desc: 'Silicium + coque → puce piratée.' },
    melangeur: { n: 'Mélangeur', cost: 1200, cat: 'prod', pw: 12, rec: ['mel'], tech: 'melange', desc: 'Flacon + essence → parfum.' },
    assembleuse: { n: 'Assembleuse', cost: 3000, cat: 'prod', pw: 20, rec: ['ass'], tech: 'assembl', desc: 'Boîtier + puce → montre contrefaite.' },
    minage: { n: 'Ferme de minage', cost: 5000, cat: 'prod', pw: 45, rec: ['min'], tech: 'minage', desc: 'Puce → crypto-jeton. Très gourmande en courant.' },
    emballeuse: { n: 'Emballeuse', cost: 2500, cat: 'prod', pw: 10, rec: ['emb', 'emm', 'emp'], tech: 'emball', desc: 'Met en caisse : 4 billets, 3 montres ou 4 parfums.' },
    chevalet: { n: 'Chevalet du faussaire', cost: 1100, cat: 'prod', pw: 6, rec: ['pei'], tech: 'art', desc: 'Toile + pigments → faux tableau de maître.' },
    encadreuse: { n: 'Encadreuse « certifiée »', cost: 3500, cat: 'prod', pw: 14, rec: ['enc'], tech: 'art2', desc: 'Tableau + boîtier doré → œuvre avec certificat (très) officiel.' },
    ecrin: { n: 'Atelier Écrin', cost: 9000, cat: 'prod', pw: 30, rec: ['cof', 'nft'], tech: 'luxe', desc: 'Palier 4 : montre + parfum + œuvre → Coffret Prestige, ou crypto + 2 tableaux → jeton d\u2019art.' }
  };
  var ORDER = ['tapis', 'tapis2', 'tapis3', 'quai', 'sortie', 'stock', 'generateur', 'solaire', 'imprimante', 'presse', 'mouleuse', 'souffleuse', 'massicot', 'graveuse', 'melangeur', 'assembleuse', 'minage', 'emballeuse', 'chevalet', 'encadreuse', 'ecrin'];

  var NULLCTX = { buy: function () { return true; }, sell: function () { return true; }, pay: function () { return true; }, heat: function () {}, made: function () {}, speedMul: 1, daylight: 1 };

  /* ---------- grille ---------- */
  function createGrid(w, h) {
    var g = { w: w, h: h, cells: [], pw: { prod: 0, cons: 0, ratio: 1 }, nofuel: false, sold: 0 };
    for (var i = 0; i < w * h; i++) g.cells.push(null);
    return g;
  }
  function resize(g, w, h) {
    if (w === g.w && h === g.h) return g;
    var cells = [];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) cells.push(x < g.w && y < g.h ? g.cells[y * g.w + x] : null);
    // les machines hors de la nouvelle grille (rétrécissement) sont perdues ; ne se produit pas en jeu
    g.w = w; g.h = h; g.cells = cells;
    return g;
  }
  function get(g, x, y) { return x < 0 || y < 0 || x >= g.w || y >= g.h ? undefined : g.cells[y * g.w + x]; }
  function newCell(t, r) {
    var c = { t: t, r: (r | 0) & 3, lv: 1, pr: 0, made: 0 };
    var M = MACHINES[t];
    if (M.belt) c.items = [];
    else { c.inb = {}; c.outb = {}; }
    if (M.rec) c.rc = M.rec.length === 1 ? M.rec[0] : null;
    if (t === 'quai') c.rc = 'papier';
    return c;
  }
  function canPlace(g, x, y, t) {
    return !!MACHINES[t] && get(g, x, y) === null;
  }
  function place(g, x, y, t, r) {
    if (!canPlace(g, x, y, t)) return null;
    var c = newCell(t, r);
    g.cells[y * g.w + x] = c;
    return c;
  }
  function remove(g, x, y) {
    var c = get(g, x, y);
    if (!c) return null;
    g.cells[y * g.w + x] = null;
    return c;
  }
  function rotate(g, x, y, d) {
    var c = get(g, x, y);
    if (!c) return false;
    c.r = (c.r + (d || 1) + 4) & 3;
    return true;
  }
  function refund(c) {
    var M = MACHINES[c.t]; if (!M) return 0;
    var paid = M.cost;
    for (var l = 2; l <= c.lv; l++) paid += upgradeCost(c.t, l - 1);
    return Math.floor(paid * 0.8);
  }
  function upgradeCost(t, lv) { var M = MACHINES[t]; return M.belt ? 0 : Math.round(M.cost * 1.5 * lv); }
  function canUpgrade(c) { return !!c && !MACHINES[c.t].belt && c.lv < 3; }
  function upgrade(c) { if (!canUpgrade(c)) return false; c.lv++; return true; }
  function setRecipe(c, rc) {
    var M = MACHINES[c.t];
    if (c.t === 'quai') { if (ITEMS[rc] && ITEMS[rc].raw) { c.rc = rc; c.pr = 0; return true; } return false; }
    if (!M.rec || M.rec.indexOf(rc) < 0) return false;
    if (c.rc !== rc) { c.rc = rc; c.pr = 0; }
    return true;
  }

  function total(o) { var n = 0; for (var k in o) n += o[k]; return n; }
  function itemCount(g) {
    var n = 0;
    for (var i = 0; i < g.cells.length; i++) {
      var c = g.cells[i]; if (!c) continue;
      if (c.items) n += c.items.length; else n += total(c.inb) + total(c.outb);
    }
    return n;
  }
  /* Saisie de police : vide convoyeurs, coffres et tampons. Renvoie le nombre d'objets perdus. */
  function seize(g) {
    var n = itemCount(g);
    for (var i = 0; i < g.cells.length; i++) {
      var c = g.cells[i]; if (!c) continue;
      if (c.items) c.items = []; else { c.inb = {}; c.outb = {}; c.pr = 0; }
    }
    return n;
  }

  /* ---------- électricité ---------- */
  function power(g, ctx) {
    var prod = 0, cons = 0, run = 0, day = ctx && ctx.daylight != null ? ctx.daylight : 1;
    for (var i = 0; i < g.cells.length; i++) {
      var c = g.cells[i]; if (!c) continue;
      var M = MACHINES[c.t];
      if (M.gen) {
        if (M.solar) prod += M.gen * (0.15 + 0.85 * day) * LV_POWER[c.lv];
        else if (!g.nofuel) { prod += M.gen * LV_POWER[c.lv]; run += M.run * LV_POWER[c.lv]; }
      }
      if (M.pw) cons += M.pw * LV_POWER[c.lv];
    }
    var ratio = cons <= 0 ? 1 : Math.min(1, prod / cons);
    return { prod: Math.round(prod), cons: Math.round(cons), ratio: ratio, run: run };
  }

  /* ---------- transferts ---------- */
  function pickRecipe(c, k) {
    var M = MACHINES[c.t];
    if (c.rc && RECIPES[c.rc].in[k]) return c.rc;
    var idle = total(c.inb) === 0 && c.pr === 0;
    if (c.rc && !idle) return null;
    for (var i = 0; i < M.rec.length; i++) if (RECIPES[M.rec[i]].in[k]) return M.rec[i];
    return null;
  }
  /* (x,y) : case cible ; (fx,fy) : case source. */
  function accept(g, x, y, k, fx, fy, ctx) {
    var c = get(g, x, y);
    if (!c) return false;
    var M = MACHINES[c.t];
    if (M.belt) {
      var d = DIRS[c.r], sx = fx - x, sy = fy - y;
      if (sx === d[0] && sy === d[1]) return false;           // on ne remonte pas un convoyeur
      var entry = (sx === -d[0] && sy === -d[1]) ? 0 : 0.5;    // par l'arrière ou par le côté
      var its = c.items;
      for (var i = 0; i < its.length; i++) if (Math.abs(its[i].p - entry) < GAP) return false;
      var it = { k: k, p: entry }, j = 0;
      while (j < its.length && its[j].p > entry) j++;
      its.splice(j, 0, it);
      return true;
    }
    if (c.t === 'sortie') {
      if (!ITEMS[k]) return false;
      if (ctx.sell(k) === false) return false;
      c.made++; g.sold = (g.sold || 0) + 1;
      return true;
    }
    if (c.t === 'stock') {
      if (total(c.inb) >= M.cap) return false;
      c.inb[k] = (c.inb[k] || 0) + 1;
      return true;
    }
    if (M.rec) {
      var rc = pickRecipe(c, k);
      if (!rc) return false;
      var need = RECIPES[rc].in[k];
      if ((c.inb[k] || 0) >= need * 2 + 1) return false;
      if (c.rc !== rc) { c.rc = rc; c.pr = 0; }
      c.inb[k] = (c.inb[k] || 0) + 1;
      return true;
    }
    return false;
  }
  function emitOne(g, x, y, c, ctx) {
    var d = DIRS[c.r];
    for (var k in c.outb) {
      if (c.outb[k] > 0) {
        if (accept(g, x + d[0], y + d[1], k, x, y, ctx)) { c.outb[k]--; if (!c.outb[k]) delete c.outb[k]; return true; }
        return false;
      }
    }
    return false;
  }

  /* ---------- pas de simulation ---------- */
  function step(g, dt, ctx) {
    ctx = ctx || NULLCTX;
    var pw = power(g, ctx);
    if (pw.run > 0) {
      if (!ctx.pay(pw.run * dt)) { if (!g.nofuel) { g.nofuel = true; pw = power(g, ctx); } }
    } else if (g.nofuel) g.nofuel = false;
    if (g.nofuel && pw.run === 0 && hasType(g, 'generateur')) {
      // retenter de payer le carburant de temps en temps
      g.fuelT = (g.fuelT || 0) + dt;
      if (g.fuelT > 3) { g.fuelT = 0; if (ctx.pay(0.5)) g.nofuel = false; }
    }
    g.pw = { prod: pw.prod, cons: pw.cons, ratio: pw.ratio };
    var ratio = pw.ratio, sm = ctx.speedMul || 1, w = g.w, i, c, x, y;
    // 1) convoyeurs
    for (i = 0; i < g.cells.length; i++) {
      c = g.cells[i];
      if (!c || !c.items || !c.items.length) continue;
      x = i % w; y = (i / w) | 0;
      var spd = MACHINES[c.t].belt * dt, its = c.items;
      for (var j = 0; j < its.length; j++) {
        var lim = j === 0 ? 1 : its[j - 1].p - GAP;
        if (its[j].p < lim) its[j].p = Math.min(lim, its[j].p + spd);
      }
      if (its[0].p >= 1) {
        var d = DIRS[c.r];
        if (accept(g, x + d[0], y + d[1], its[0].k, x, y, ctx)) its.shift();
      }
    }
    // 2) machines
    for (i = 0; i < g.cells.length; i++) {
      c = g.cells[i];
      if (!c || c.items) continue;
      x = i % w; y = (i / w) | 0;
      var M = MACHINES[c.t];
      c.work = false;
      if (c.t === 'quai') {
        if (!c.rc) continue;
        if (c.pr < 1) c.pr += dt * ratio * LV_SPEED[c.lv] * sm / QUAI_T;
        if (c.pr >= 1 && total(c.outb) < 2) {
          if (ctx.buy(c.rc)) { c.outb[c.rc] = (c.outb[c.rc] || 0) + 1; c.pr = 0; c.made++; c.starved = false; }
          else { c.pr = 1; c.starved = true; }
        }
        c.work = ratio > 0 && !c.starved;
        emitOne(g, x, y, c, ctx);
      } else if (c.t === 'stock') {
        c.pr += dt * 4;
        if (c.pr >= 1) {
          c.pr = 0;
          var d2 = DIRS[c.r];
          for (var k in c.inb) {
            if (c.inb[k] > 0 && accept(g, x + d2[0], y + d2[1], k, x, y, ctx)) { c.inb[k]--; if (!c.inb[k]) delete c.inb[k]; }
            break;
          }
        }
      } else if (M.rec) {
        var R = c.rc && RECIPES[c.rc];
        if (R && total(c.outb) < 4) {
          var ok = true;
          for (var ik in R.in) if ((c.inb[ik] || 0) < R.in[ik]) { ok = false; break; }
          if (ok && ratio > 0) {
            c.work = true;
            c.pr += dt * ratio * LV_SPEED[c.lv] * sm / R.t;
            if (c.pr >= 1) {
              for (var ik2 in R.in) { c.inb[ik2] -= R.in[ik2]; if (!c.inb[ik2]) delete c.inb[ik2]; }
              c.outb[R.out] = (c.outb[R.out] || 0) + 1;
              c.pr = 0; c.made++;
              if (ctx.heat) ctx.heat(R.heat);
              if (ctx.made) ctx.made(R.out);
            }
          }
        }
        emitOne(g, x, y, c, ctx);
      }
    }
  }
  function hasType(g, t) { for (var i = 0; i < g.cells.length; i++) if (g.cells[i] && g.cells[i].t === t) return true; return false; }

  /* Simulation grossière (absence / arrière-plan). */
  function simulate(g, seconds, ctx, dtStep) {
    dtStep = dtStep || 0.25;
    var n = Math.ceil(seconds / dtStep);
    for (var i = 0; i < n; i++) step(g, dtStep, ctx);
  }

  /* Statut lisible d'une machine pour l'interface. */
  function status(g, c) {
    var M = MACHINES[c.t];
    if (M.belt) return c.items.length ? c.items.length + ' objet(s)' : 'Vide';
    if (M.gen) return g.nofuel && !M.solar ? 'Plus de carburant !' : 'Produit du courant';
    if (c.t === 'quai') return c.starved ? 'Pas assez d\u2019argent' : (g.pw.ratio < 1 ? 'Courant insuffisant' : 'Livre : ' + ITEMS[c.rc].n);
    if (c.t === 'stock') return total(c.inb) + ' / ' + M.cap;
    if (c.t === 'sortie') return c.made + ' vendus';
    if (!c.rc) return 'En attente d\u2019ingrédients';
    if (total(c.outb) >= 4) return 'Sortie bloquée';
    if (g.pw.ratio <= 0) return 'Pas de courant';
    if (!c.work) return 'Manque d\u2019ingrédients';
    return g.pw.ratio < 1 ? 'Ralentie (courant faible)' : 'En production';
  }

  return {
    DIRS: DIRS, ITEMS: ITEMS, RAWS: RAWS, RECIPES: RECIPES, MACHINES: MACHINES, ORDER: ORDER, LV_SPEED: LV_SPEED, GAP: GAP,
    createGrid: createGrid, resize: resize, get: get, canPlace: canPlace, place: place, remove: remove, rotate: rotate,
    refund: refund, upgradeCost: upgradeCost, canUpgrade: canUpgrade, upgrade: upgrade, setRecipe: setRecipe,
    power: power, accept: accept, step: step, simulate: simulate, itemCount: itemCount, seize: seize, status: status, total: total
  };
})();
