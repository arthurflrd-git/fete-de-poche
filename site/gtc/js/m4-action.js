/* Grand Thune City — MODULE 4 « Action et danger ».
 * Recherche policière 5 étoiles (poursuites, barrages, hélico), chaleur et descentes dans les propriétés,
 * gangs rivaux, contrats (livraisons, braquages, convoyages), santé/armure, combat simple avec visée auto.
 * Être arrêté ou mis K.O. coûte de l'argent mais n'efface jamais la progression. Sans DOM.
 */
var BetonAction = (function () {
  'use strict';
  var V = function () { return BetonVille; };

  var WEAPONS = {
    poings: { n: 'Poings', dmg: 9, range: 30, cd: 0.32, melee: true },
    batte: { n: 'Batte', dmg: 22, range: 38, cd: 0.5, melee: true },
    pistolet: { n: 'Pistolet', dmg: 20, range: 420, cd: 0.32, ammo: 'pistolet', spread: 0.04 },
    smg: { n: 'Pistolet-mitrailleur', dmg: 11, range: 380, cd: 0.09, ammo: 'smg', spread: 0.12 },
    confettis: { n: 'Lance-confettis', dmg: 20, range: 170, cd: 0.95, ammo: 'confettis', spread: 0, cone: 0.62, etourdi: 1.7 },
    ventouses: { n: 'Arc à ventouses', dmg: 26, range: 480, cd: 0.6, ammo: 'ventouses', spread: 0.015, vitesse: 620, colle: 4 }
  };
  var ORDRE_ARMES = ['poings', 'batte', 'pistolet', 'smg', 'confettis', 'ventouses'];
  /* Ce que chaque étoile change, pour que le joueur comprenne l'escalade. */
  var ALERTES = [
    null,
    { n: 'Simple contrôle', d: 'Une patrouille te cherche. Personne ne tire : éloigne-toi.' },
    { n: 'Patrouilles', d: 'Plusieurs voitures. Coupe par les cours et les parcs.' },
    { n: 'Renforts armés', d: 'Ils tirent ! Roule, esquive, mets-toi à couvert.' },
    { n: 'Brigade et barrages', d: 'Fourgons d\u2019intervention et routes bloquées.' },
    { n: 'Toute la ville', d: 'Hélicoptère au-dessus de toi. Une planque ou le garage du port, vite !' }
  ];
  var CRIMES = {
    tuto: { add: 1, witness: 1 }, carjack: { add: 1, witness: 0.75 }, steal: { add: 1, witness: 0.25 }, copcar: { add: 2, witness: 1 },
    hitped: { add: 0.6, witness: 0.8 }, assault: { add: 0.5, witness: 0.6 }, copassault: { add: 1, witness: 1 }, ram: { add: 0.4, witness: 1 },
    shots: { add: 0.5, witness: 0.5 }, vandal: { add: 0.25, witness: 0.25 }, braquage: { add: 2, witness: 1 }, raid: { add: 2, witness: 1 }
  };
  var SHOP = [
    { id: 'soin', n: 'Trousse de soins', d: 'PV au maximum.', price: 150 },
    { id: 'gilet', n: 'Gilet pare-balles', d: 'Armure à 100.', price: 450 },
    { id: 'ammo_p', n: 'Munitions de pistolet ×36', d: 'Pour le pistolet.', price: 220, req: 'pistolet' },
    { id: 'ammo_s', n: 'Chargeurs de PM ×120', d: 'Pour le pistolet-mitrailleur.', price: 420, req: 'smg' },
    { id: 'ammo_c', n: 'Sacs de confettis ×15', d: 'Pour le lance-confettis. Biodégradables, promis.', price: 180, req: 'confettis' },
    { id: 'ammo_v', n: 'Flèches à ventouse ×20', d: 'Pour l\u2019arc à ventouses. Mouiller avant usage.', price: 200, req: 'ventouses' },
    { id: 'pot', n: 'Pot-de-vin à un agent', d: 'Retire une étoile de recherche.', price: 0 },
    { id: 'repar', n: 'Dépanneuse express', d: 'Répare ta voiture actuelle.', price: 300 }
  ];

  function init(st) {
    st.wanted = { lvl: 0, unseen: 0, lx: 0, ly: 0 };
    st.missions = { offers: [], active: null, done: 0, refresh: 0 };
    genOffers(st);
  }
  function stars(st) { return Math.max(0, Math.min(5, Math.ceil(st.wanted.lvl - 0.001))); }
  function mods(st) { return BetonEco.mods(st); }
  function anyCopSees(st, maxD) {
    var pp = V().playerPos(st), peds = st.rt.peds, cars = st.rt.cars;
    for (var i = 0; i < peds.length; i++) { var p = peds[i]; if (p.kind === 'cop' && p.mode !== 'ko' && Math.hypot(p.x - pp.x, p.y - pp.y) < maxD && V().los(p.x, p.y, pp.x, pp.y)) return true; }
    for (var j = 0; j < cars.length; j++) { var c = cars[j]; if ((c.drv === 'cop' || c.type === 'police' && c.drv === 'npc') && Math.hypot(c.x - pp.x, c.y - pp.y) < maxD && V().los(c.x, c.y, pp.x, pp.y)) return true; }
    return false;
  }
  function crime(st, kind) {
    var C = CRIMES[kind]; if (!C) return;
    st.stats.crimes++;
    var before = stars(st), pp = V().playerPos(st);
    if (st.wanted.lvl <= 0 && kind !== 'tuto') {
      var w = C.witness * (1 - (mods(st).witness || 0));
      if (anyCopSees(st, 450)) w = 1;
      if (BetonCore.rnd(st) >= w) { BetonCore.emit(st, 'nowitness', { kind: kind }); return; }
    }
    st.wanted.lvl = Math.min(5.99, Math.max(st.wanted.lvl, 0) + C.add);
    if (kind === 'tuto') st.wanted.lvl = Math.max(1, st.wanted.lvl);
    st.wanted.unseen = 0; st.wanted.lx = pp.x; st.wanted.ly = pp.y;
    if (stars(st) > before) BetonCore.emit(st, 'stars', { n: stars(st), up: true });
  }
  function setWanted(st, lvl) {
    var b = stars(st);
    st.wanted.lvl = Math.max(0, lvl); st.wanted.unseen = 0;
    if (stars(st) > b) { var pp = V().playerPos(st); st.wanted.lx = pp.x; st.wanted.ly = pp.y; } // alerte donnée ici : la police sait où chercher
    if (stars(st) !== b) BetonCore.emit(st, 'stars', { n: stars(st), up: stars(st) > b });
  }

  /* ---------- dégâts ---------- */
  /* Altitude du joueur au-dessus du sol (vol, saut, parachute) : hors de portée des tirs et des agents au-delà de 40. */
  function altitude(st) { var pl = st.player, c = pl.car && st.rt.playerCar; return c ? V().vol(c) : pl.para ? pl.para.h - V().relief(pl.x, pl.y) : 0; }
  function enHaut(st) { return altitude(st) > 60; } // hors d'atteinte : rien ne se ramasse, ne se livre ni ne se vise d'en haut
  function hurtPlayer(st, dmg, fx, fy) {
    var pl = st.player, rt = st.rt;
    if (rt.inside || pl.grace > 0 || altitude(st) > 40) return;
    if (pl.roule > 0 && !pl.car) { BetonCore.emit(st, 'esquiveOk', { x: pl.x, y: pl.y }); return; }
    if (pl.car && rt.playerCar) {
      var c = rt.playerCar; c.hp = Math.max(0, c.hp - dmg * 0.4 / (1 + mods(st).carHp));
      if (c.hp <= 0 && !c.burnT) { c.burnT = 4; BetonCore.emit(st, 'carDead', { x: c.x, y: c.y }); V().exitCar(st); pl.hp -= 15; }
      return;
    }
    if (pl.armor > 0) { var ab = Math.min(pl.armor, dmg * 0.65); pl.armor -= ab; dmg -= ab; }
    pl.hp -= dmg; rt.hurtT = 0;
    BetonCore.emit(st, 'hurt', { x: pl.x, y: pl.y, dmg: dmg, fx: fx, fy: fy });
    if (pl.hp <= 0) wasted(st);
  }
  function hurtPed(st, p, dmg, fx, fy, byPlayer) {
    if (p.mode === 'ko' || (p.ami && byPlayer)) return;
    if (p.guard && byPlayer && (p.susp || 0) < 0.6) dmg = Math.max(dmg, p.hp); // neutralisation silencieuse (infiltration)
    p.hp -= dmg;
    var dx = p.x - fx, dy = p.y - fy, dl = Math.hypot(dx, dy) || 1;
    BetonCore.emit(st, 'hit', { x: p.x, y: p.y, kind: p.kind });
    if (p.hp <= 0) {
      p.mode = 'ko'; p.ko = p.kind === 'civ' ? 8 : 14; p.vx = dx / dl * 160; p.vy = dy / dl * 160;
      BetonCore.emit(st, 'ko', { x: p.x, y: p.y, kind: p.kind });
      if (byPlayer) {
        if (p.kind === 'gang') { BetonEco.addXP(st, 15); var loot = 20 + Math.floor(BetonCore.rnd(st) * 80); st.money.sale += loot; BetonCore.emit(st, 'loot', { x: p.x, y: p.y, amount: loot }); }
        if (p.kind === 'cop') BetonEco.addXP(st, 6);
      }
    } else if (p.kind === 'civ') { p.mode = 'flee'; p.fear = 5; p.fx = fx; p.fy = fy; p.x += dx / dl * 6; p.y += dy / dl * 6; }
    else { p.x += dx / dl * 5; p.y += dy / dl * 5; p.cd = Math.max(p.cd || 0, 0.45); if (p.abT != null) p.abT = Math.min(p.abT, 0.3); } // sonné : tir interrompu, puis il cherche un abri
    if (byPlayer) {
      if (p.kind === 'civ' && p.renc) return;
      if (p.kind === 'civ') crime(st, 'assault');
      else if (p.kind === 'cop') crime(st, 'copassault');
      else if (p.kind === 'gang' && !p.guard) provoke(st, p.x, p.y, p.gang);
    }
  }
  function provoke(st, x, y, gang) {
    st.rt.peds.forEach(function (q) { if (q.kind === 'gang' && q.mode !== 'ko' && (!gang || q.gang === gang) && Math.hypot(q.x - x, q.y - y) < 420) q.hostile = true; });
  }

  /* ---------- attaque du joueur ---------- */
  function autoTarget(st, range, cone) {
    var pl = st.player, peds = st.rt.peds, best = null, bs = 1e9, fx = Math.cos(pl.a), fy = Math.sin(pl.a);
    for (var i = 0; i < peds.length; i++) {
      var p = peds[i]; if (p.mode === 'ko' || p.ami || p.fare) continue;
      var dx = p.x - pl.x, dy = p.y - pl.y, d = Math.hypot(dx, dy);
      if (d > range) continue;
      var threat = (p.kind === 'cop' && stars(st) > 0) || (p.kind === 'gang' && p.hostile);
      var facing = (dx * fx + dy * fy) / (d || 1);
      if (!threat && cone && facing < 0.5) continue;
      if (d > 50 && !V().los(pl.x, pl.y, p.x, p.y)) continue;
      var score = d * (threat ? 0.5 : 1) * (1.6 - facing * 0.6);
      if (score < bs) { bs = score; best = p; }
    }
    return best;
  }
  function attack(st, input) {
    var pl = st.player, rt = st.rt, w = WEAPONS[pl.weapon] || WEAPONS.poings, m = mods(st);
    if (!m.weapons[pl.weapon]) { pl.weapon = 'poings'; w = WEAPONS.poings; }
    if (rt.attackCd > 0) return;
    if (pl.car) { rt.attackCd = 0.6; BetonCore.emit(st, 'horn', {}); V().scare(st, pl.x + Math.cos(pl.a) * 80, pl.y + Math.sin(pl.a) * 80, 110); return; }
    rt.attackCd = w.cd;
    if (w.melee) {
      var tg = autoTarget(st, w.range + 14, false);
      if (tg) pl.a = Math.atan2(tg.y - pl.y, tg.x - pl.x);
      BetonCore.emit(st, 'swing', { x: pl.x, y: pl.y, a: pl.a, w: pl.weapon });
      if (tg) { // petit pas vers la cible : les coups portent, même avec la caméra derrière l'épaule
        var td = Math.hypot(tg.x - pl.x, tg.y - pl.y);
        if (td > 24) { var po = V().pushOut(pl.x + Math.cos(pl.a) * Math.min(12, td - 22), pl.y + Math.sin(pl.a) * Math.min(12, td - 22), 8); pl.x = po.x; pl.y = po.y; }
        hurtPed(st, tg, w.dmg * (1 + m.melee), pl.x, pl.y, true);
      } else { var tc = carDevant(st, w.range + 14); if (tc) { pl.a = Math.atan2(tc.y - pl.y, tc.x - pl.x); frapperVoiture(st, tc, w.dmg * (1 + m.melee)); } }
      return;
    }
    if ((pl.ammo[w.ammo] || 0) <= 0) { BetonCore.emit(st, 'empty', {}); rt.attackCd = 0.4; return; }
    pl.ammo[w.ammo]--;
    var ang;
    if (input.aim) ang = Math.atan2(input.aim.y - pl.y, input.aim.x - pl.x);
    else { var t2 = autoTarget(st, w.range, true); ang = t2 ? Math.atan2(t2.y - pl.y, t2.x - pl.x) : pl.a; }
    pl.a = ang;
    if (w.cone) return gerbe(st, w, ang, m);
    ang += (BetonCore.rnd(st) - 0.5) * w.spread;
    if (w.vitesse) { fire(st, pl.x + Math.cos(ang) * 14, pl.y + Math.sin(ang) * 14, ang, w.dmg * (1 + m.dmg), 'player', w.range, w.vitesse, 'ventouse'); return; } // silencieux : ni panique ni témoin
    fire(st, pl.x + Math.cos(ang) * 14, pl.y + Math.sin(ang) * 14, ang, w.dmg * (1 + m.dmg), 'player', w.range);
    V().scare(st, pl.x, pl.y, 320);
    if (stars(st) === 0) {
      var civ = rt.peds.some(function (p) { return p.kind === 'civ' && Math.hypot(p.x - pl.x, p.y - pl.y) < 300; });
      if (civ) crime(st, 'shots');
    }
  }
  function fire(st, x, y, a, dmg, from, range, vitesse, arme) {
    var sp = vitesse || 950, b = { x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: (range || 400) / sp, dmg: dmg, from: from };
    if (arme) b.arme = arme;
    st.rt.bullets.push(b);
    BetonCore.emit(st, arme ? 'tirVentouse' : 'shot', { x: x, y: y, a: a, from: from });
  }
  /* Voiture la plus proche à portée de coup (on mesure depuis la carrosserie, pas depuis le centre). */
  function carDevant(st, r) {
    var pl = st.player, cars = st.rt.cars, best = null, bd = r;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i], C = V().CARS[c.type]; if (c.drv === 'player' || c.hp <= 0 || C.boat) continue;
      var dx = pl.x - c.x, dy = pl.y - c.y, ca = Math.cos(c.a), sa = Math.sin(c.a);
      var u = Math.max(-C.len / 2, Math.min(C.len / 2, dx * ca + dy * sa)), v = Math.max(-C.wid / 2, Math.min(C.wid / 2, -dx * sa + dy * ca));
      var d = Math.hypot(dx - (u * ca - v * sa), dy - (u * sa + v * ca));
      if (c.drv === 'boss') d -= 24; // l'engin d'un grand combat passe avant les voitures garées
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  function blesserVoiture(st, c, dmg) {
    c.hp = Math.max(0, c.hp - dmg);
    if (c.hp <= 0 && !c.burnT) { c.burnT = 4; BetonCore.emit(st, 'carDead', { x: c.x, y: c.y }); if (c.drv === 'npc' && !c.flee) c.drv = null; }
  }
  function frapperVoiture(st, c, dmg) {
    var pl = st.player;
    blesserVoiture(st, c, dmg * (c.fatigue ? 2 : 1));
    BetonCore.emit(st, 'carHit', { x: pl.x + (c.x - pl.x) * 0.55, y: pl.y + (c.y - pl.y) * 0.55, id: c.id, hp: Math.round(c.hp / c.maxhp * 100) });
    if (c.drv === 'cop' || c.type === 'police' || c.type === 'swat') crime(st, 'copassault');
    else if (c.drv === 'npc' && !c.flee) { c.cruise = 210; c.stuck = 0; crime(st, 'vandal'); } // le conducteur détale
    else if (c.drv === null && !c.pris && !c.mission && !c.pret && !c.personal) crime(st, 'vandal');
  }
  /* Lance-confettis : tout ce qui se trouve dans le cône est touché et étourdi. */
  function gerbe(st, w, ang, m) {
    var pl = st.player, rt = st.rt, n = 0;
    BetonCore.emit(st, 'confettis', { x: pl.x + Math.cos(ang) * 14, y: pl.y + Math.sin(ang) * 14, a: ang, range: w.range, cone: w.cone });
    rt.peds.slice().forEach(function (p) {
      if (p.mode === 'ko' || p.ami || p.fare) return;
      var d = Math.hypot(p.x - pl.x, p.y - pl.y); if (d > w.range) return;
      if (d > 26 && Math.abs(V().angDiff(Math.atan2(p.y - pl.y, p.x - pl.x), ang)) > w.cone) return;
      if (!V().los(pl.x, pl.y, p.x, p.y)) return;
      hurtPed(st, p, w.dmg * (1 + m.dmg) * (1 - 0.4 * d / w.range), pl.x, pl.y, true); n++;
      if (p.mode !== 'ko') { p.etourdi = w.etourdi; p.mode = 'etourdi'; p.vx = p.vy = 0; }
      else BetonCore.emit(st, 'koConfettis', { x: p.x, y: p.y });
    });
    rt.cars.forEach(function (c) {
      if (c.drv === 'player') return;
      var d = Math.hypot(c.x - pl.x, c.y - pl.y); if (d > w.range || Math.abs(V().angDiff(Math.atan2(c.y - pl.y, c.x - pl.x), ang)) > w.cone) return;
      if (c.drv === 'boss') blesserVoiture(st, c, 14);
      if (c.drv) c.colle = Math.max(c.colle || 0, 1.2); // plein le pare-brise : il freine
    });
    V().scare(st, pl.x, pl.y, 130);
    return n;
  }
  function stepBullets(st, dt) {
    var rt = st.rt, out = [];
    for (var i = 0; i < rt.bullets.length; i++) {
      var b = rt.bullets[i], alive = true, n = 3;
      for (var s = 0; s < n && alive; s++) {
        b.x += b.vx * dt / n; b.y += b.vy * dt / n;
        var tl = V().tileAt(b.x, b.y);
        if (tl === V().BUILD) { alive = false; BetonCore.emit(st, 'spark', { x: b.x, y: b.y }); break; }
        if (b.from === 'player') {
          for (var j = 0; j < rt.peds.length; j++) {
            var p = rt.peds[j]; if (p.mode === 'ko') continue;
            if (p.ami || p.fare) continue;
            if (Math.abs(p.x - b.x) < 10 && Math.abs(p.y - b.y) < 10) {
              if (b.arme) { p.colle = WEAPONS.ventouses.colle; p.ventouse = 1; BetonCore.emit(st, 'ventouse', { x: b.x, y: b.y, ped: p.id }); }
              hurtPed(st, p, b.dmg, b.x - b.vx * 0.02, b.y - b.vy * 0.02, true); alive = false; break; }
          }
          if (alive) for (var k = 0; k < rt.cars.length; k++) {
            var c = rt.cars[k]; if (c.drv === 'player') continue;
            if (Math.hypot(c.x - b.x, c.y - b.y) < V().carRadius(c) * 0.75) {
              c.hp = Math.max(0, c.hp - b.dmg * 0.5); alive = false;
              if (b.arme) { c.colle = WEAPONS.ventouses.colle; c.ventouse = 1; BetonCore.emit(st, 'ventouse', { x: b.x, y: b.y, car: c.id }); }
              else BetonCore.emit(st, 'spark', { x: b.x, y: b.y });
              if (c.hp <= 0 && !c.burnT) { c.burnT = 4; BetonCore.emit(st, 'carDead', { x: c.x, y: c.y }); if (c.drv === 'npc') { c.drv = null; } }
              if (c.drv === 'cop' || c.type === 'police') crime(st, 'copassault');
              break;
            }
          }
        } else if (!rt.inside) {
          var pp = V().playerPos(st), r = st.player.car ? 18 : 10;
          if (st.player.roule > 0 && !st.player.car) { if (!b.rate && Math.hypot(pp.x - b.x, pp.y - b.y) < 16) { b.rate = 1; BetonCore.emit(st, 'esquiveOk', { x: pp.x, y: pp.y }); } continue; }
          if (Math.hypot(pp.x - b.x, pp.y - b.y) < r) { hurtPlayer(st, b.dmg, b.x, b.y); alive = false; }
        }
      }
      b.life -= dt;
      if (alive && b.life > 0) out.push(b);
    }
    rt.bullets = out;
  }

  /* ---------- police ---------- */
  function spawnCopCar(st, kind) {
    var rt = st.rt, pp = V().playerPos(st), R = BetonCore.rnd, NB = V().NB;
    for (var tries = 0; tries < 60; tries++) { // peu de carrefours conviennent : avec 14 essais, une recherche sur vingt finissait sans qu'une patrouille arrive
      var i = V().caseVers(st, NB + 1, pp.x, 1000), j = V().caseVers(st, NB + 1, pp.y, 1000), d = Math.floor(R(st) * 4);
      var p = V().lanePt(i, j, d), dist = Math.hypot(p.x - pp.x, p.y - pp.y); if (V().hors(i, j)) continue;
      if (dist < 560 || dist > 1000) continue;
      if (tries < 50 && V().los(p.x, p.y, pp.x, pp.y)) continue;
      var c = V().makeCar(st, kind === 'gang' ? 'gang' : kind === 'swat' ? 'swat' : 'police', p.x, p.y, Math.atan2(pp.y - p.y, pp.x - p.x), kind === 'gang' ? 'gang' : 'cop');
      c.col = kind === 'gang' ? '#1F8A70' : kind === 'swat' ? '#23263A' : '#F4F4F8'; c.siren = kind !== 'gang'; c.chase = { rev: 0, stuck: 0 };
      if (kind === 'swat') c.swat = true;
      if (kind === 'gang') c.keep = true;
      return c;
    }
    return null;
  }
  function roadblock(st) {
    if (enHaut(st) || V().tileAt(V().playerPos(st).x, V().playerPos(st).y) === V().WATER) return false; // ni sous un avion, ni en mer
    var rt = st.rt, pp = V().playerPos(st), pc = rt.playerCar, a = pc ? pc.a : st.player.a, T = V().T, P = V().P;
    var ax = pp.x + Math.cos(a) * 520, ay = pp.y + Math.sin(a) * 520;
    var ni = Math.round((ax / T - 1) / P), nj = Math.round((ay / T - 1) / P);
    ni = Math.max(0, Math.min(V().NB, ni)); nj = Math.max(0, Math.min(V().NB, nj));
    var x = V().nodeXY(ni), y = V().nodeXY(nj);
    var db = Math.hypot(x - pp.x, y - pp.y); if (db < 280 || db > 900) return false; // sur l'île, aucun carrefour de la ville n'est « devant »
    var horiz = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a));
    for (var s = -1; s <= 1; s += 2) {
      var cx = x + (horiz ? 0 : s * 22), cy = y + (horiz ? s * 22 : 0);
      var c = V().makeCar(st, 'police', cx, cy, horiz ? Math.PI / 2 : 0, null, { siren: true, block: true, col: '#F4F4F8' });
      c.parked = true;
      spawnCop(st, cx + (horiz ? -40 : 0) * 1, cy + (horiz ? 0 : -40));
    }
    BetonCore.emit(st, 'roadblock', { x: x, y: y });
    return true;
  }
  function spawnCop(st, x, y, o) {
    var p = V().makePed(st, 'cop', x, y, { mode: 'chase', spd: 120, hp: 45, maxhp: 45, col: '#2B4FA8' });
    if (o) for (var k in o) p[k] = o[k];
    var po = V().pushOut(p.x, p.y, 7); p.x = po.x; p.y = po.y;
    return p;
  }
  function stepChaseCar(st, c, dt, target) {
    var rt = st.rt, pp = target, V2 = V();
    var dx = pp.x - c.x, dy = pp.y - c.y, dist = Math.hypot(dx, dy), tgt = null;
    var see = dist < 260 && V2.los(c.x, c.y, pp.x, pp.y);
    if (see) tgt = { x: pp.x, y: pp.y };
    else if (rt.ff) tgt = V2.flowStep(rt.ff, c.x, c.y, 3);
    if (!tgt) tgt = { x: pp.x, y: pp.y };
    var ch = c.chase || (c.chase = { rev: 0, stuck: 0 });
    var want = Math.atan2(tgt.y - c.y, tgt.x - c.x), diff = V2.angDiff(want, c.a);
    var lvl = stars(st), maxMul = c.drv === 'gang' ? 0.95 : (0.72 + lvl * 0.07);
    if (!see && dist < 300 && c.search) { tgt = c.search; }
    var thr = Math.abs(diff) > 1.3 ? 0.35 : 1, steer = Math.max(-1, Math.min(1, diff * 2.6));
    var C = V2.CARS[c.type];
    if (c.v > C.v * maxMul) thr = 0;
    if (ch.rev > 0) { ch.rev -= dt; thr = -0.9; steer = -steer; }
    else if (Math.abs(c.v) < 12 && dist > 60) { ch.stuck += dt; if (ch.stuck > 1.2) { ch.rev = 0.9; ch.stuck = 0; } }
    else ch.stuck = 0;
    if (!st.player.car && dist < 70) thr = -0.6;
    if (c.colle > 0) { c.colle -= dt; if (c.v > 70) thr = -0.4; else thr *= 0.5; }
    if (typeof BetonLarge !== 'undefined') steer = Math.max(-1, Math.min(1, steer + BetonLarge.ecart(c))); // contourne les tremplins
    V2.drive(c, thr, steer, false, dt);
    V2.carWalls(st, c);
    return dist;
  }
  function stepCops(st, dt) {
    var rt = st.rt, lvl = stars(st), pp = V().playerPos(st), m = mods(st), i;
    var wfx = typeof BetonEmpire !== 'undefined' ? BetonEmpire.weatherFx(st) : null;
    var vision = 400 * (1 - m.vision) * (wfx ? wfx.vis : 1);
    // vision
    var seen = false;
    if (lvl > 0 && !rt.inside) {
      if (altitude(st) < 90 && anyCopSees(st, vision)) seen = true;
      if (rt.heli && Math.hypot(rt.heli.x - pp.x, rt.heli.y - pp.y) < 130) seen = true;
    }
    if (lvl > 0) {
      if (seen) { st.wanted.unseen = 0; st.wanted.lx = pp.x; st.wanted.ly = pp.y; }
      else {
        st.wanted.unseen += dt * (1 + m.decay) * (rt.inside ? 1.5 : 1);
        if (st.wanted.unseen > 6 + 3 * lvl) {
          setWanted(st, Math.max(0, Math.ceil(st.wanted.lvl - 0.001) - 1));
          if (st.wanted.lvl <= 0) BetonCore.emit(st, 'clear', {});
        }
      }
    }
    st.wanted.seen = seen;
    // champ de poursuite vers la position connue
    rt.flowT -= dt;
    if (rt.flowT <= 0 && (lvl > 0 || rt.gangHunt)) {
      rt.flowT = 0.45;
      var tx = seen || rt.gangHunt ? pp.x : st.wanted.lx, ty = seen || rt.gangHunt ? pp.y : st.wanted.ly;
      rt.ff = V().flowField(tx, ty);
    }
    var target = (seen || lvl === 0) ? pp : { x: st.wanted.lx, y: st.wanted.ly };
    // vitesse du joueur (anticipation des trajectoires)
    var pcv = st.player.car && rt.playerCar ? rt.playerCar : null, pvx = pcv ? Math.cos(pcv.a) * pcv.v : 0, pvy = pcv ? Math.sin(pcv.a) * pcv.v : 0;
    // zone de recherche : chaque agent fouille autour de la dernière position connue
    rt.searchT = (rt.searchT || 0) - dt;
    var reroll = rt.searchT <= 0;
    if (reroll) rt.searchT = 5 + BetonCore.rnd(st) * 3;
    // effectifs
    var copCars = 0, copPeds = 0;
    for (i = 0; i < rt.cars.length; i++) if (rt.cars[i].drv === 'cop') copCars++;
    for (i = 0; i < rt.peds.length; i++) if (rt.peds[i].kind === 'cop' && rt.peds[i].mode !== 'ko' && !rt.peds[i].leave) copPeds++;
    rt.copSpawnT = (rt.copSpawnT || 0) - dt;
    var wantCars = [0, 1, 2, 3, 4, 5][lvl];
    if (lvl > 0 && copCars < wantCars && rt.copSpawnT <= 0 && !rt.inside) { rt.copSpawnT = 4 - lvl * 0.4; spawnCopCar(st, 'cop'); }
    if (lvl >= 4) {
      rt.blockT = (rt.blockT || 0) - dt;
      if (rt.blockT <= 0 && !rt.inside && st.player.car) { rt.blockT = 22; roadblock(st); }
      // la brigade d'intervention de Port-Lagune : fourgons d'intervention
      var swats = 0; for (i = 0; i < rt.cars.length; i++) if (rt.cars[i].swat && rt.cars[i].drv === 'cop') swats++;
      rt.swatT = (rt.swatT == null ? 6 : rt.swatT) - dt;
      if (rt.swatT <= 0 && swats < (lvl >= 5 ? 2 : 1) && !rt.inside) { rt.swatT = 25; if (spawnCopCar(st, 'swat')) BetonCore.emit(st, 'swat', {}); }
    } else rt.swatT = null;
    // hélicoptère à 5 étoiles
    if (lvl >= 5) {
      if (!rt.heli) { rt.heli = { x: pp.x - 600, y: pp.y - 500, a: 0 }; BetonCore.emit(st, 'heli', {}); }
      var h = rt.heli, hx = target.x - h.x, hy = target.y - h.y, hl = Math.hypot(hx, hy) || 1, hs = Math.min(hl * 2, 230);
      h.x += hx / hl * hs * dt; h.y += hy / hl * hs * dt; h.a += dt * 20;
    } else rt.heli = null;
    // voitures de police
    for (i = 0; i < rt.cars.length; i++) {
      var c = rt.cars[i];
      if (c.drv !== 'cop' && c.drv !== 'gang') continue;
      if (c.drv === 'cop' && lvl === 0) { // retour à la patrouille
        c.drv = 'npc'; c.siren = false;
        var ni = Math.round((c.x / V().T - 1) / V().P), nj = Math.round((c.y / V().T - 1) / V().P);
        c.nav = { i: Math.max(0, Math.min(V().NB, ni)), j: Math.max(0, Math.min(V().NB, nj)), d: 0, next: -1 }; c.cruise = 110;
        continue;
      }
      if (c.hp <= 0) { c.drv = null; continue; }
      var tgtc = c.drv === 'gang' ? pp : target;
      if (c.drv === 'cop' && seen && pcv && c.id % 2 === 0) tgtc = { x: pp.x + pvx * 0.9, y: pp.y + pvy * 0.9 }; // coupe la route
      if (c.drv === 'cop' && !seen && (reroll || !c.search)) { var ra = BetonCore.rnd(st) * 6.283, rr = 150 + BetonCore.rnd(st) * 300; c.search = { x: st.wanted.lx + Math.cos(ra) * rr, y: st.wanted.ly + Math.sin(ra) * rr }; }
      if (seen) c.search = null;
      var dist = stepChaseCar(st, c, dt, tgtc);
      // descendre de voiture quand le joueur est à pied
      if (!st.player.car && !rt.inside && dist < 170 && Math.abs(c.v) < 90 && (c.drv === 'gang' || seen)) {
        var n = c.drv === 'gang' ? 2 : c.swat ? 3 : (lvl >= 3 ? 2 : 1);
        for (var k = 0; k < n; k++) {
          var sa = k === 2 ? Math.PI : (k ? -1.57 : 1.57);
          var ox = c.x + Math.cos(c.a + sa) * 28, oy = c.y + Math.sin(c.a + sa) * 28;
          if (c.drv === 'gang') { var g = V().makePed(st, 'gang', ox, oy, { mode: 'chase', hostile: true, gang: 'requins', col: '#1F8A70', hp: 50, maxhp: 50, keep: true }); g.mission = true; }
          else if (c.swat) spawnCop(st, ox, oy, { swat: true, hp: 90, maxhp: 90, spd: 135, col: '#23263A' });
          else spawnCop(st, ox, oy);
        }
        c.drv = null; c.parked = true;
      }
      // tirs depuis la voiture à 3★+
      if (c.drv === 'cop' && lvl >= 3 && seen && dist < 260 && !enHaut(st)) {
        c.shootT = (c.shootT || 1) - dt;
        if (c.shootT <= 0) { c.shootT = 1.6; var a = Math.atan2(pp.y - c.y, pp.x - c.x) + (BetonCore.rnd(st) - 0.5) * 0.25; fire(st, c.x + Math.cos(a) * 26, c.y + Math.sin(a) * 26, a, 5, 'cop', 300); }
      }
    }
    // agents à pied et membres de gang hostiles
    var nearArrest = false, haut = enHaut(st);
    for (i = 0; i < rt.peds.length; i++) {
      var p = rt.peds[i];
      if (p.mode === 'ko') continue;
      if (p.colle > 0) p.colle -= dt;
      if (p.etourdi > 0 && (p.kind === 'cop' || p.hostile)) { p.etourdi -= dt; p.t += dt; p.vx = p.vy = 0; if (p.etourdi <= 0) p.mode = 'chase'; continue; }
      if (p.kind === 'cop') {
        if (lvl === 0 && !p.raid) { p.leave = true; }
        if (p.leave) { // s'éloigner puis disparaître
          var lx = p.x - pp.x, ly = p.y - pp.y, ll = Math.hypot(lx, ly) || 1;
          p.vx = lx / ll * 60; p.vy = ly / ll * 60; moveFree(p, dt);
          if (ll > 520) p.dead = true;
          continue;
        }
        if (!seen && !p.raid && (reroll || !p.search)) { var pa = BetonCore.rnd(st) * 6.283, pr = 80 + BetonCore.rnd(st) * 260; p.search = { x: st.wanted.lx + Math.cos(pa) * pr, y: st.wanted.ly + Math.sin(pa) * pr }; }
        if (seen) p.search = null;
        var ptgt = p.raid ? pp : (!seen && p.search && Math.hypot(p.x - st.wanted.lx, p.y - st.wanted.ly) < 320 ? p.search : target);
        var shooty = p.raid || lvl >= 3, dpp = Math.hypot(pp.x - p.x, pp.y - p.y);
        if (shooty && !rt.inside && abri(st, p, dt, pp, dpp)) continue;
        var dist2 = stepHunter(st, p, dt, ptgt, seen || p.raid);
        if (!seen && !p.raid) dist2 = Math.hypot(pp.x - p.x, pp.y - p.y);
        if (!st.player.car && !rt.inside && dist2 < 22 && !p.raid) nearArrest = true;
        if (shooty && !rt.inside && !haut && dist2 < 320 && dist2 > 24 && V().los(p.x, p.y, pp.x, pp.y)) {
          p.cd -= dt;
          if (p.cd <= 0) { p.cd = (p.swat ? 0.8 : 1.3) + BetonCore.rnd(st) * 0.6; var a2 = viseeEnnemi(st, p, pp, dist2, p.swat ? 0.13 : 0.2); fire(st, p.x + Math.cos(a2) * 10, p.y + Math.sin(a2) * 10, a2, p.swat ? 8 : p.raid ? 7 : 6, 'cop', 340); }
        }
      } else if (p.kind === 'gang' && p.hostile) {
        if (p.vise) { attaquerCible(st, p, dt, pp); continue; }
        var dg = Math.hypot(pp.x - p.x, pp.y - p.y);
        if (!rt.inside && abri(st, p, dt, pp, dg)) continue;
        var d3 = stepHunter(st, p, dt, pp, true, 120);
        if (!rt.inside && !haut && d3 < 360 && V().los(p.x, p.y, pp.x, pp.y)) {
          p.cd -= dt;
          if (p.cd <= 0) {
            p.cd = 1.5 + BetonCore.rnd(st) * 0.8;
            if (d3 < 30) hurtPlayer(st, 8, p.x, p.y);
            else { var a3 = viseeEnnemi(st, p, pp, d3, 0.24); fire(st, p.x + Math.cos(a3) * 10, p.y + Math.sin(a3) * 10, a3, 6, 'gang', 360); }
          }
        }
        if (d3 > 900) p.hostile = false;
      }
    }
    // arrestation
    if (nearArrest && stars(st) > 0 && altitude(st) < 20) { rt.arrest = (rt.arrest || 0) + dt; if (rt.arrest > 1.3) busted(st); }
    else rt.arrest = Math.max(0, (rt.arrest || 0) - dt * 2);
  }
  /* Imprécision des ennemis : faible de près, forte de loin et contre une cible qui court ou roule vite. */
  function viseeEnnemi(st, p, pp, d, base) {
    var pl = st.player, pc = st.rt.playerCar, vite = pl.car && pc ? Math.min(1, Math.abs(pc.v) / 260) : pl.moving > 1 ? 0.5 : 0;
    return Math.atan2(pp.y - p.y, pp.x - p.x) + (BetonCore.rnd(st) - 0.5) * (base * (0.5 + d / 150) + vite * 0.14);
  }
  /* Couverture : de temps en temps, le tireur court se cacher derrière un mur ou une voiture, puis revient tirer. */
  function chercherAbri(st, p, pp) {
    var best = null, bd = 1e9, i, k;
    for (i = 0; i < 14; i++) {
      var g = i * 0.449 * 2 + p.id, rr = 40 + (i % 4) * 32, x = p.x + Math.cos(g) * rr, y = p.y + Math.sin(g) * rr;
      if (V().solidTile(Math.floor(x / 32), Math.floor(y / 32)) || Math.hypot(x - pp.x, y - pp.y) < 80) continue;
      if (rr < bd && !V().los(x, y, pp.x, pp.y) && V().los(p.x, p.y, x, y)) { bd = rr; best = { x: x, y: y, mur: 1 }; }
    }
    for (k = 0; k < st.rt.cars.length; k++) {
      var c = st.rt.cars[k]; if (Math.abs(c.v) > 15 || c.drv === 'player' || c.burnT > 0) continue;
      var dc = Math.hypot(c.x - p.x, c.y - p.y); if (dc > 150 || dc > bd) continue;
      var a = Math.atan2(c.y - pp.y, c.x - pp.x), cx = c.x + Math.cos(a) * 30, cy = c.y + Math.sin(a) * 30;
      if (Math.hypot(cx - pp.x, cy - pp.y) < 90 || V().solidTile(Math.floor(cx / 32), Math.floor(cy / 32))) continue;
      bd = dc; best = { x: cx, y: cy };
    }
    return best;
  }
  function abri(st, p, dt, pp, d) {
    if (p.abT == null) p.abT = 1.5 + BetonCore.rnd(st) * 3;
    if (!p.abri) {
      p.abT -= dt;
      if (p.abT > 0 || d < 95 || d > 380) return false;
      p.abT = 3 + BetonCore.rnd(st) * 3;
      if (BetonCore.rnd(st) > 0.7) return false;
      var b = chercherAbri(st, p, pp); if (!b) return false;
      p.abri = { x: b.x, y: b.y, t: 0.9 + BetonCore.rnd(st) * 1.2, g: 0 };
    }
    var q = p.abri, dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy);
    q.g += dt;
    if (d < 70 || q.g > 5) { p.abri = null; p.mode = 'chase'; return false; }
    if (l > 9 && q.g < 2.2) { p.mode = 'chase'; p.vx = dx / l * 150; p.vy = dy / l * 150; moveFree(p, dt); return true; }
    p.mode = 'abri'; p.vx = p.vy = 0; p.t += dt; p.a = Math.atan2(pp.y - p.y, pp.x - p.x); // accroupi à couvert
    q.t -= dt; if (q.t <= 0) { p.abri = null; p.mode = 'chase'; p.cd = Math.min(p.cd || 0, 0.35); }
    return true;
  }
  /* Assaillant d'une personne protégée : il fonce sur elle, sauf si le joueur vient au contact. */
  function attaquerCible(st, p, dt, pp) {
    var v = null, i; for (i = 0; i < st.rt.peds.length; i++) if (st.rt.peds[i].id === p.vise) v = st.rt.peds[i];
    if (!v || v.mode === 'ko') { p.vise = 0; return; }
    var dj = Math.hypot(pp.x - p.x, pp.y - p.y), surJoueur = !st.player.car && !st.rt.inside && dj < 60, c = surJoueur ? pp : v;
    var d = Math.hypot(c.x - p.x, c.y - p.y) || 1, sp = d < 24 ? 0 : (p.spd || 100) * (p.colle > 0 ? 0.45 : 1), dx = (c.x - p.x) / d, dy = (c.y - p.y) / d;
    if (sp && p.bloq > 0) { p.bloq -= dt; var s2 = p.id % 2 ? 1 : -1, ox = dx; dx = dx * 0.3 - dy * s2; dy = dy * 0.3 + ox * s2; }
    var x0 = p.x, y0 = p.y; p.vx = dx * sp; p.vy = dy * sp; moveFree(p, dt); p.mode = 'chase';
    if (sp && Math.hypot(p.x - x0, p.y - y0) < sp * dt * 0.4) p.bloq = 0.7;
    if (d < 32) {
      p.a = Math.atan2(c.y - p.y, c.x - p.x); p.cd -= dt;
      if (p.cd <= 0) {
        p.cd = 1.2 + BetonCore.rnd(st) * 0.5;
        BetonCore.emit(st, 'swing', { x: p.x, y: p.y, a: p.a, w: 'poings', ped: p.id });
        if (surJoueur) hurtPlayer(st, 7, p.x, p.y);
        else { v.hp = Math.max(0, v.hp - 7); BetonCore.emit(st, 'hit', { x: v.x, y: v.y, kind: v.kind, ami: 1 }); if (v.hp <= 0) { v.mode = 'ko'; v.ko = 8; v.vx = v.vy = 0; } }
      }
    }
  }
  function moveFree(p, dt) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.vx || p.vy) p.a = Math.atan2(p.vy, p.vx);
    var o = BetonVille.pushOut(p.x, p.y, 7); p.x = o.x; p.y = o.y;
    p.t += dt;
  }
  function stepHunter(st, p, dt, target, direct, keepDist) {
    var rt = st.rt, dx = target.x - p.x, dy = target.y - p.y, d = Math.hypot(dx, dy), tx = target.x, ty = target.y;
    direct = direct && V().los(p.x, p.y, target.x, target.y); // derrière un mur, il contourne au lieu de rester planté à bonne distance
    if (!direct && rt.ff) {
      var f = V().flowStep(rt.ff, p.x, p.y, 2); if (f) { tx = f.x; ty = f.y; }
    }
    var mx = tx - p.x, my = ty - p.y, ml = Math.hypot(mx, my) || 1, sp = (p.spd || 120) * (p.colle > 0 ? 0.45 : 1);
    if (keepDist && d < keepDist && direct) sp = d < keepDist * 0.6 ? -60 : 0;
    if (rt.inside) sp = Math.min(sp, 40);
    p.vx = mx / ml * sp; p.vy = my / ml * sp;
    moveFree(p, dt);
    if (sp <= 0) p.a = Math.atan2(dy, dx);
    p.mode = 'chase';
    return d;
  }

  /* Lecture de l'escalade pour l'affichage : palier, temps restant avant de perdre une étoile. */
  function policeInfo(st) {
    var n = stars(st); if (!n) return null;
    var need = 6 + 3 * n, k = Math.min(1, (st.wanted.unseen || 0) / need), rate = (1 + mods(st).decay) * (st.rt.inside ? 1.5 : 1);
    return { n: n, nom: ALERTES[n].n, desc: ALERTES[n].d, vu: !!st.wanted.seen, prog: k, reste: Math.max(0, (need - (st.wanted.unseen || 0)) / rate), arret: Math.min(1, (st.rt.arrest || 0) / 1.3) };
  }

  /* ---------- sanctions (jamais de perte de progression) ---------- */
  function takeMoney(st, amount) {
    var a = Math.min(amount, st.money.sale); st.money.sale -= a; amount -= a;
    var b = Math.min(amount, st.money.propre); st.money.propre -= b;
    return a + b;
  }
  function clearPolice(st) {
    var rt = st.rt;
    rt.peds = rt.peds.filter(function (p) { return p.kind !== 'cop' && !(p.kind === 'gang' && p.hostile); });
    rt.cars = rt.cars.filter(function (c) { return c.drv !== 'cop' && c.drv !== 'gang' && !c.block; });
    rt.bullets = []; rt.heli = null; rt.arrest = 0; rt.gangHunt = false;
    st.wanted.lvl = 0; st.wanted.unseen = 0;
  }
  function busted(st) {
    var lvl = Math.max(1, stars(st)), fee = Math.round((300 + 450 * lvl) * (1 - mods(st).bribe));
    var paid = takeMoney(st, fee);
    for (var am in st.player.ammo) st.player.ammo[am] = Math.floor((st.player.ammo[am] || 0) / 2);
    st.player.grace = 3;
    st.stats.busted++;
    failMission(st, 'Arrêté : contrat perdu.');
    clearPolice(st);
    var d = V().lieu('police', st.player.x, st.player.y);
    V().teleport(st, d.door.x, d.door.y + 10);
    st.player.hp = Math.max(st.player.hp, 50);
    BetonCore.emit(st, 'busted', { fee: paid });
  }
  function wasted(st) {
    var fee = 200 + Math.min(5000, Math.floor(st.money.sale * 0.1)), paid = takeMoney(st, fee);
    st.stats.ko++;
    failMission(st, 'K.O. : contrat perdu.');
    clearPolice(st);
    var pp = { x: st.player.x, y: st.player.y }, spot = V().lieu('hopital', st.player.x, st.player.y), bd = 1e9;
    for (var pid in st.props) {
      var t = BetonEco.PTYPES[st.props[pid].type];
      if (t && t.safe && V().propIci(pid)) { var d = V().propDef(pid), dd = Math.hypot(d.door.x - pp.x, d.door.y - pp.y); if (dd < bd) { bd = dd; spot = d; } }
    }
    V().teleport(st, spot.door.x, spot.door.y + 10);
    st.player.hp = BetonEco.maxHp(st); st.player.armor = 0; st.player.grace = 3;
    BetonCore.emit(st, 'wasted', { fee: paid, where: spot.name });
  }

  /* ---------- chaleur et descentes ---------- */
  function onEnterProperty(st, pid) {
    var p = st.props[pid], lvl = stars(st);
    if (p && lvl > 0) { p.heat = Math.min(100, (p.heat || 0) + 8 * lvl); BetonCore.emit(st, 'heatUp', { pid: pid }); }
  }
  function raidBribe(st) {
    var r = st.raid; if (!r) return 0;
    var p = st.props[r.pid];
    return Math.round((900 + (p ? p.heat : 50) * 35) * (1 - mods(st).bribe) / 10) * 10;
  }
  function payRaid(st) {
    var r = st.raid; if (!r || r.spawned) return false;
    var cost = raidBribe(st);
    if (!BetonEco.spend(st, cost, 'any')) return false;
    if (st.props[r.pid]) st.props[r.pid].heat = 40;
    st.raid = null; st.raidCd = 200;
    BetonCore.emit(st, 'raidBribe', { cost: cost });
    return true;
  }
  function stepRaids(st, dt) {
    var rt = st.rt;
    st.raidCd -= dt;
    if (!st.raid && st.raidCd <= 0) {
      st.raidCd = 10;
      for (var pid in st.props) {
        var p = st.props[pid];
        if (!p.grid || p.heat < 75 || !V().propIci(pid)) continue; // pas de descente dans une région où le joueur n'est pas
        if (BetonCore.rnd(st) < 0.3 * (p.heat >= 90 ? 2 : 1) * (typeof BetonEmpire !== 'undefined' ? BetonEmpire.raidChance(st, pid) : 1)) {
          var d = V().propDef(pid);
          st.raid = { pid: pid, t: 90, spawned: false, name: d.name };
          BetonCore.emit(st, 'raid', { pid: pid, name: d.name });
          break;
        }
      }
    }
    var r = st.raid; if (!r) return;
    if (r.td) return; // défense en mode « plan de bataille » : gérée par le module empire
    var def = V().propDef(r.pid), pp = V().playerPos(st);
    if (!st.props[r.pid] || !V().propIci(r.pid)) { st.raid = null; return; }
    r.t -= dt;
    var near = Math.hypot(def.door.x - pp.x, def.door.y - pp.y) < 320 && !enHaut(st) || rt.inside === r.pid;
    if (near && !r.spawned) {
      r.spawned = true; r.t = Math.max(r.t, 70);
      if (rt.inside === r.pid) V().leaveProperty(st);
      var n = Math.min(7, 3 + Math.floor(st.level / 8));
      for (var i = 0; i < n; i++) {
        var a = i / n * Math.PI * 2, cop = spawnCop(st, def.door.x + Math.cos(a) * 90, def.door.y + Math.sin(a) * 90 + 30, { raid: true, keep: true, hp: 55, maxhp: 55 });
        cop.raidId = r.pid;
      }
      V().makeCar(st, 'police', def.door.x + 60, def.door.y + 40, 0, null, { siren: true, block: true, col: '#F4F4F8', parked: true });
      if (stars(st) < 2) setWanted(st, 2);
      BetonCore.emit(st, 'raidFight', { name: r.name });
    }
    if (r.spawned) {
      var left = 0;
      rt.peds.forEach(function (q) { if (q.raidId === r.pid && q.mode !== 'ko') left++; });
      r.left = left;
      if (left === 0) {
        st.props[r.pid].heat = 15; st.raid = null; st.raidCd = 180;
        rt.peds.forEach(function (q) { if (q.raidId) { q.raid = false; q.raidId = null; q.keep = false; } });
        BetonEco.addXP(st, 250);
        BetonCore.emit(st, 'raidWon', { name: def.name });
        return;
      }
    }
    if (r.t <= 0) {
      var lost = BetonUsine.seize(st.props[r.pid].grid);
      st.props[r.pid].heat = 10; st.raid = null; st.raidCd = 240;
      rt.peds.forEach(function (q) { if (q.raidId) { q.raid = false; q.raidId = null; q.keep = false; q.leave = true; } });
      BetonCore.emit(st, 'raidLost', { name: def.name, n: lost });
    }
  }

  /* ---------- contrats ---------- */
  var MTYPES = {
    livraison: { n: 'Livraison', d: 'Récupère un colis et livre-le avant la fin du chrono.' },
    braquage: { n: 'Braquage', d: 'Intimide la caisse d\u2019une boutique, puis sème la police.' },
    convoyage: { n: 'Convoyage', d: 'Vole une voiture de luxe et amène-la au garage du port, sans trop l\u2019abîmer.' }
  };
  function randomPoint(st, fx, fy, dmin, dmax) {
    var NB = V().NB;
    for (var i = 0; i < 40; i++) {
      var bx = V().caseVers(st, NB, fx, dmax), by = V().caseVers(st, NB, fy, dmax);
      if (V().bassin(bx, by)) continue;
      var p = V().ringPos(bx, by, BetonCore.rnd(st) * 44 * V().T), d = Math.hypot(p.x - fx, p.y - fy);
      if (d >= dmin && d <= dmax) return { x: p.x, y: p.y };
    }
    if (V().ici()) return { x: fx + dmin, y: fy };
    var o = V().aTerre(fx + dmin < (V().W - 2) * V().T ? fx + dmin : fx - dmin, fy); return { x: o.x, y: o.y };
  }
  function genOffers(st) {
    var M = st.missions, pp = { x: st.player.x, y: st.player.y }, mul = (1 + st.level * 0.12) * (1 + (BetonEco.mods(st).contract || 0));
    var types = ['livraison', 'braquage', 'convoyage'], offers = [];
    var L = V().city().places, pres = function (p) { return Math.hypot(p.door.x - pp.x, p.door.y - pp.y); }, type = function (t) { return L.filter(function (p) { return p.type === t; }).sort(function (a, b) { return pres(a) - pres(b); }); };
    var shops = V().region().monde ? type('shop').slice(0, 3) : L.filter(function (p) { return p.type === 'shop'; }), drop = V().region().monde ? type('drop')[0] : L.filter(function (p) { return p.type === 'drop'; })[0]; // grand monde : la ville où l'on est
    for (var i = 0; i < 3; i++) {
      if (types[i] === 'braquage' && !shops.length || types[i] === 'convoyage' && !drop) continue; // région sans commerce ou sans garage
      var t = types[i], o = { type: t, id: st.t + ':' + i };
      if (t === 'livraison') {
        var a = randomPoint(st, pp.x, pp.y, 400, 1400), b = randomPoint(st, a.x, a.y, 1000, 2300), d = Math.hypot(b.x - a.x, b.y - a.y);
        o.a = a; o.b = b; o.time = Math.round(d / 120 + 35); o.reward = Math.round((350 + d * 0.3) * mul / 10) * 10; o.ambush = BetonCore.rnd(st) < 0.5;
        o.title = 'Colis discret'; o.txt = 'Distance ' + Math.round(d / 32) + ' m · ' + o.time + ' s' + (o.ambush ? ' · gang en embuscade possible' : '');
      } else if (t === 'braquage') {
        var s = BetonCore.pick(st, shops);
        o.shop = s.id; o.a = { x: s.door.x, y: s.door.y }; o.reward = Math.round(1200 * mul / 10) * 10; o.lvl = 2;
        o.title = s.name; o.txt = 'Butin ≈ ' + BetonCore.fmt(o.reward) + ' · 2 étoiles garanties';
      } else {
        var c = randomPoint(st, pp.x, pp.y, 600, 1500);
        o.a = c; o.b = { x: drop.door.x, y: drop.door.y }; o.car = BetonCore.rnd(st) < 0.5 ? 'sport' : 'luxe';
        o.reward = Math.round(2200 * mul / 10) * 10;
        o.title = V().CARS[o.car].n + ' à « emprunter »'; o.txt = 'Payé selon l\u2019état de la voiture';
      }
      offers.push(o);
    }
    M.offers = offers; M.refresh = 180;
  }
  function acceptOffer(st, idx) {
    var M = st.missions;
    if (M.active) return { ok: false, why: 'Un contrat est déjà en cours' };
    var o = M.offers[idx]; if (!o) return { ok: false, why: 'Contrat introuvable' };
    var a = JSON.parse(JSON.stringify(o));
    a.stage = 0; a.t = 0;
    M.active = a; M.offers.splice(idx, 1);
    if (a.type === 'convoyage') {
      var c = V().makeCar(st, a.car, a.a.x, a.a.y, 0, null, { keep: true, mission: true, parked: true, col: '#FFD23F' });
      a.carId = c.id;
    }
    st.waypoint = { x: a.a.x, y: a.a.y, label: a.title, keep: true };
    BetonCore.emit(st, 'mission', { text: MTYPES[a.type].n + ' : ' + a.title });
    return { ok: true };
  }
  function failMission(st, why) {
    var M = st.missions, a = M.active; if (!a) return;
    M.active = null;
    if (st.waypoint && st.waypoint.keep) st.waypoint = null;
    st.rt.peds.forEach(function (p) { if (p.mission) p.keep = false; });
    st.rt.cars.forEach(function (c) { if (c.mission) { c.keep = false; c.mission = false; } });
    BetonCore.emit(st, 'missionFail', { why: why || 'Contrat échoué.' });
  }
  function abandon(st) { failMission(st, 'Contrat abandonné.'); }
  function succeed(st, reward, xp, label) {
    var M = st.missions;
    if (reward > 0) st.money.sale += reward;
    BetonEco.addXP(st, xp);
    M.active = null; M.done++; st.stats.missions++;
    if (st.waypoint && st.waypoint.keep) st.waypoint = null;
    st.rt.cars.forEach(function (c) { if (c.mission) { c.keep = false; c.mission = false; } });
    BetonCore.emit(st, 'missionOk', { reward: reward, text: label });
    if (M.offers.length < 2) genOffers(st);
  }
  function stepMission(st, dt) {
    var M = st.missions, a = M.active, rt = st.rt;
    M.refresh -= dt;
    if (!a && (M.refresh <= 0 || M.offers.length === 0)) genOffers(st);
    if (!a) return;
    a.t += dt;
    var pp = V().playerPos(st), bas = !enHaut(st);
    if (a.type === 'livraison') {
      if (a.stage === 0) {
        if (bas && Math.hypot(pp.x - a.a.x, pp.y - a.a.y) < 50) {
          a.stage = 1; a.t = 0; st.waypoint = { x: a.b.x, y: a.b.y, label: 'Livraison', keep: true };
          BetonCore.emit(st, 'pickup', {});
          if (a.ambush) { a.ambushT = 8 + BetonCore.rnd(st) * 10; }
        }
      } else {
        if (a.ambushT != null) { a.ambushT -= dt; if (a.ambushT <= 0) { a.ambushT = null; spawnCopCar(st, 'gang'); spawnCopCar(st, 'gang'); rt.gangHunt = true; BetonCore.emit(st, 'ambush', {}); } }
        if (a.t > a.time) { rt.gangHunt = false; return failMission(st, 'Trop tard ! Le client est parti.'); }
        if (bas && Math.hypot(pp.x - a.b.x, pp.y - a.b.y) < 55) { rt.gangHunt = false; succeed(st, a.reward + Math.round(Math.max(0, a.time - a.t) * 4), 120 + st.level * 10, 'Colis livré !'); }
      }
    } else if (a.type === 'braquage') {
      if (a.stage === 0) {
        var d = Math.hypot(pp.x - a.a.x, pp.y - a.a.y);
        a.hold = Math.max(0, (a.hold || 0) + (d < 70 && bas && !st.player.car ? dt : -dt * 0.5));
        if (a.hold >= 6) {
          a.stage = 1; st.money.sale += a.reward; crime(st, 'braquage'); V().scare(st, a.a.x, a.a.y, 300);
          st.waypoint = null;
          BetonCore.emit(st, 'heist', { amount: a.reward });
        }
      } else if (stars(st) === 0) succeed(st, 0, 250 + st.level * 15, 'Braquage réussi, police semée !');
    } else if (a.type === 'convoyage') {
      var car = null;
      for (var i = 0; i < rt.cars.length; i++) if (rt.cars[i].id === a.carId) car = rt.cars[i];
      if (!car || car.hp <= 0) return failMission(st, 'La voiture est détruite.');
      if (a.stage === 0 && rt.playerCar === car) { a.stage = 1; st.waypoint = { x: a.b.x, y: a.b.y, label: 'Garage du port', keep: true }; }
      if (a.stage === 1 && rt.playerCar !== car) { a.stage = 0; st.waypoint = { x: car.x, y: car.y, label: 'Ta livraison', keep: true }; }
      if (a.stage === 1 && Math.hypot(car.x - a.b.x, car.y - a.b.y) < 90) {
        var ratio = car.hp / car.maxhp, pay = Math.round(a.reward * (0.3 + 0.7 * ratio) / 10) * 10;
        V().exitCar(st); car.dead = true;
        succeed(st, pay, 180 + st.level * 12, 'Voiture livrée (' + Math.round(ratio * 100) + ' %)');
      }
    }
  }
  function missionText(st) {
    var a = st.missions.active; if (!a) return null;
    if (a.type === 'livraison') return a.stage === 0 ? 'Récupère le colis (GPS)' : 'Livre le colis · ' + Math.max(0, Math.ceil(a.time - a.t)) + ' s';
    if (a.type === 'braquage') return a.stage === 0 ? (a.hold > 0 ? 'Braquage en cours… ' + Math.round(a.hold / 6 * 100) + ' %' : 'Va à ' + a.title + ' et reste devant la caisse (à pied)') : 'Sème la police !';
    if (a.type === 'convoyage') return a.stage === 0 ? 'Vole la ' + V().CARS[a.car].n + ' (GPS)' : 'Amène-la au garage du port';
    return '';
  }

  /* ---------- boutique ---------- */
  function shopPrice(st, id) {
    if (id === 'pot') return Math.round(1000 * Math.max(1, stars(st)) * (1 - mods(st).bribe));
    for (var i = 0; i < SHOP.length; i++) if (SHOP[i].id === id) return SHOP[i].price;
    return 0;
  }
  function shopAvailable(st, it) {
    if (it.req && !mods(st).weapons[it.req]) return 'Compétence ' + WEAPONS[it.req].n + ' requise';
    if (it.id === 'pot' && stars(st) === 0) return 'Personne ne te recherche';
    if (it.id === 'repar' && !st.player.car) return 'Monte dans une voiture';
    return null;
  }
  function buy(st, id) {
    var it = SHOP.filter(function (s) { return s.id === id; })[0]; if (!it) return { ok: false, why: '?' };
    var why = shopAvailable(st, it); if (why) return { ok: false, why: why };
    if (!BetonEco.spend(st, shopPrice(st, id), 'any')) return { ok: false, why: 'Pas assez d\u2019argent' };
    if (id === 'soin') st.player.hp = BetonEco.maxHp(st);
    else if (id === 'gilet') st.player.armor = 100;
    else if (id === 'ammo_p') st.player.ammo.pistolet += 36;
    else if (id === 'ammo_s') st.player.ammo.smg += 120;
    else if (id === 'ammo_c') st.player.ammo.confettis = (st.player.ammo.confettis || 0) + 15;
    else if (id === 'ammo_v') st.player.ammo.ventouses = (st.player.ammo.ventouses || 0) + 20;
    else if (id === 'pot') { setWanted(st, Math.max(0, stars(st) - 1)); if (st.wanted.lvl <= 0) { BetonCore.emit(st, 'clear', {}); } }
    else if (id === 'repar' && st.rt.playerCar) st.rt.playerCar.hp = st.rt.playerCar.maxhp;
    return { ok: true };
  }

  /* ---------- pas ---------- */
  function step(st, dt, input, phase) {
    input = input || {};
    if (phase !== 'me') { stepBullets(st, dt); stepCops(st, dt); stepRaids(st, dt); }
    if (phase !== 'world') stepMe(st, dt, input);
  }
  function stepMe(st, dt, input) {
    var rt = st.rt, pl = st.player, m = mods(st), maxhp = BetonEco.maxHp(st);
    rt.attackCd = Math.max(0, rt.attackCd - dt);
    rt.hurtT += dt;
    if (pl.grace > 0) pl.grace = Math.max(0, pl.grace - dt);
    if (rt.hurtT > 5 && pl.hp < maxhp) pl.hp = Math.min(maxhp, pl.hp + (1.5 + m.regen * 2) * dt);
    if (pl.hp > maxhp) pl.hp = maxhp;
    if (input.weapon && WEAPONS[input.weapon] && m.weapons[input.weapon]) pl.weapon = input.weapon;
    if (!rt.inside && (input.attack || input.attackPressed) && !(pl.para && altitude(st) > 40)) attack(st, input); // sous la voile, personne n'est à portée
    stepMission(st, dt);
    // les gangs provoqués perdent patience
    if (!rt.inside && !st.player.car && !pl.para) {
      for (var i = 0; i < rt.peds.length; i++) {
        var p = rt.peds[i];
        if (p.kind === 'gang' && !p.hostile && !p.guard && p.mode !== 'ko' && Math.hypot(p.x - pl.x, p.y - pl.y) < 46) {
          p.annoy = (p.annoy || 0) + dt;
          if (p.annoy > 2.5) { provoke(st, p.x, p.y, p.gang); BetonCore.emit(st, 'gang', { gang: p.gang }); }
        }
      }
    }
  }

  return {
    WEAPONS: WEAPONS, ORDRE_ARMES: ORDRE_ARMES, ALERTES: ALERTES, policeInfo: policeInfo, blesserVoiture: blesserVoiture, chercherAbri: chercherAbri, viseeEnnemi: viseeEnnemi, CRIMES: CRIMES, SHOP: SHOP, MTYPES: MTYPES,
    init: init, stars: stars, crime: crime, setWanted: setWanted, hurtPlayer: hurtPlayer, hurtPed: hurtPed, attack: attack, fire: fire,
    busted: busted, wasted: wasted, clearPolice: clearPolice, onEnterProperty: onEnterProperty, raidBribe: raidBribe, payRaid: payRaid,
    genOffers: genOffers, acceptOffer: acceptOffer, abandon: abandon, missionText: missionText,
    shopPrice: shopPrice, shopAvailable: shopAvailable, buy: buy, step: step, spawnCopCar: spawnCopCar, spawnCop: spawnCop, provoke: provoke, takeMoney: takeMoney
  };
})();
