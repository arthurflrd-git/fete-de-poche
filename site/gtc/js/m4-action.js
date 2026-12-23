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
    smg: { n: 'Pistolet-mitrailleur', dmg: 11, range: 380, cd: 0.09, ammo: 'smg', spread: 0.12 }
  };
  var CRIMES = {
    tuto: { add: 1, witness: 1 }, carjack: { add: 1, witness: 0.75 }, steal: { add: 1, witness: 0.25 }, copcar: { add: 2, witness: 1 },
    hitped: { add: 0.6, witness: 0.8 }, assault: { add: 0.5, witness: 0.6 }, copassault: { add: 1, witness: 1 }, ram: { add: 0.4, witness: 1 },
    shots: { add: 0.5, witness: 0.5 }, braquage: { add: 2, witness: 1 }, raid: { add: 2, witness: 1 }
  };
  var SHOP = [
    { id: 'soin', n: 'Trousse de soins', d: 'PV au maximum.', price: 150 },
    { id: 'gilet', n: 'Gilet pare-balles', d: 'Armure à 100.', price: 450 },
    { id: 'ammo_p', n: 'Munitions de pistolet ×36', d: 'Pour le pistolet.', price: 220, req: 'pistolet' },
    { id: 'ammo_s', n: 'Chargeurs de PM ×120', d: 'Pour le pistolet-mitrailleur.', price: 420, req: 'smg' },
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
    if (stars(st) !== b) BetonCore.emit(st, 'stars', { n: stars(st), up: stars(st) > b });
  }

  /* ---------- dégâts ---------- */
  function hurtPlayer(st, dmg, fx, fy) {
    var pl = st.player, rt = st.rt;
    if (rt.inside) return;
    if (pl.car && rt.playerCar) {
      var c = rt.playerCar; c.hp = Math.max(0, c.hp - dmg * 0.6 / (1 + mods(st).carHp));
      if (c.hp <= 0 && !c.burnT) { c.burnT = 4; BetonCore.emit(st, 'carDead', { x: c.x, y: c.y }); V().exitCar(st); pl.hp -= 15; }
      return;
    }
    if (pl.armor > 0) { var ab = Math.min(pl.armor, dmg * 0.65); pl.armor -= ab; dmg -= ab; }
    pl.hp -= dmg; rt.hurtT = 0;
    BetonCore.emit(st, 'hurt', { x: pl.x, y: pl.y, dmg: dmg, fx: fx, fy: fy });
    if (pl.hp <= 0) wasted(st);
  }
  function hurtPed(st, p, dmg, fx, fy, byPlayer) {
    if (p.mode === 'ko') return;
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
    else { p.x += dx / dl * 5; p.y += dy / dl * 5; }
    if (byPlayer) {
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
      var p = peds[i]; if (p.mode === 'ko') continue;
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
      if (tg) hurtPed(st, tg, w.dmg * (1 + m.melee), pl.x, pl.y, true);
      // coups sur une voiture
      return;
    }
    if ((pl.ammo[w.ammo] || 0) <= 0) { BetonCore.emit(st, 'empty', {}); rt.attackCd = 0.4; return; }
    pl.ammo[w.ammo]--;
    var ang;
    if (input.aim) ang = Math.atan2(input.aim.y - pl.y, input.aim.x - pl.x);
    else { var t2 = autoTarget(st, w.range, true); ang = t2 ? Math.atan2(t2.y - pl.y, t2.x - pl.x) : pl.a; }
    pl.a = ang; ang += (BetonCore.rnd(st) - 0.5) * w.spread;
    fire(st, pl.x + Math.cos(ang) * 14, pl.y + Math.sin(ang) * 14, ang, w.dmg * (1 + m.dmg), 'player', w.range);
    V().scare(st, pl.x, pl.y, 320);
    if (stars(st) === 0) {
      var civ = rt.peds.some(function (p) { return p.kind === 'civ' && Math.hypot(p.x - pl.x, p.y - pl.y) < 300; });
      if (civ) crime(st, 'shots');
    }
  }
  function fire(st, x, y, a, dmg, from, range) {
    var sp = 950;
    st.rt.bullets.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: (range || 400) / sp, dmg: dmg, from: from });
    BetonCore.emit(st, 'shot', { x: x, y: y, a: a, from: from });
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
            if (Math.abs(p.x - b.x) < 10 && Math.abs(p.y - b.y) < 10) { hurtPed(st, p, b.dmg, b.x - b.vx * 0.02, b.y - b.vy * 0.02, true); alive = false; break; }
          }
          if (alive) for (var k = 0; k < rt.cars.length; k++) {
            var c = rt.cars[k]; if (c.drv === 'player') continue;
            if (Math.hypot(c.x - b.x, c.y - b.y) < V().carRadius(c) * 0.75) {
              c.hp = Math.max(0, c.hp - b.dmg * 0.5); alive = false;
              BetonCore.emit(st, 'spark', { x: b.x, y: b.y });
              if (c.hp <= 0 && !c.burnT) { c.burnT = 4; BetonCore.emit(st, 'carDead', { x: c.x, y: c.y }); if (c.drv === 'npc') { c.drv = null; } }
              if (c.drv === 'cop' || c.type === 'police') crime(st, 'copassault');
              break;
            }
          }
        } else if (!rt.inside) {
          var pp = V().playerPos(st), r = st.player.car ? 18 : 10;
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
    for (var tries = 0; tries < 14; tries++) {
      var i = Math.floor(R(st) * (NB + 1)), j = Math.floor(R(st) * (NB + 1)), d = Math.floor(R(st) * 4);
      var p = V().lanePt(i, j, d), dist = Math.hypot(p.x - pp.x, p.y - pp.y);
      if (dist < 560 || dist > 1000) continue;
      if (tries < 10 && V().los(p.x, p.y, pp.x, pp.y)) continue;
      var c = V().makeCar(st, kind === 'gang' ? 'gang' : kind === 'swat' ? 'swat' : 'police', p.x, p.y, Math.atan2(pp.y - p.y, pp.x - p.x), kind === 'gang' ? 'gang' : 'cop');
      c.col = kind === 'gang' ? '#1F8A70' : kind === 'swat' ? '#23263A' : '#F4F4F8'; c.siren = kind !== 'gang'; c.chase = { rev: 0, stuck: 0 };
      if (kind === 'swat') c.swat = true;
      if (kind === 'gang') c.keep = true;
      return c;
    }
    return null;
  }
  function roadblock(st) {
    var rt = st.rt, pp = V().playerPos(st), pc = rt.playerCar, a = pc ? pc.a : st.player.a, T = V().T, P = V().P;
    var ax = pp.x + Math.cos(a) * 520, ay = pp.y + Math.sin(a) * 520;
    var ni = Math.round((ax / T - 1) / P), nj = Math.round((ay / T - 1) / P);
    ni = Math.max(0, Math.min(V().NB, ni)); nj = Math.max(0, Math.min(V().NB, nj));
    var x = V().nodeXY(ni), y = V().nodeXY(nj);
    if (Math.hypot(x - pp.x, y - pp.y) < 280) return false;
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
      if (anyCopSees(st, vision)) seen = true;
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
      if (c.drv === 'cop' && lvl >= 3 && seen && dist < 260) {
        c.shootT = (c.shootT || 1) - dt;
        if (c.shootT <= 0) { c.shootT = 1.6; var a = Math.atan2(pp.y - c.y, pp.x - c.x) + (BetonCore.rnd(st) - 0.5) * 0.25; fire(st, c.x + Math.cos(a) * 26, c.y + Math.sin(a) * 26, a, 5, 'cop', 300); }
      }
    }
    // agents à pied et membres de gang hostiles
    var nearArrest = false;
    for (i = 0; i < rt.peds.length; i++) {
      var p = rt.peds[i];
      if (p.mode === 'ko') continue;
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
        var dist2 = stepHunter(st, p, dt, ptgt, seen || p.raid);
        if (!seen && !p.raid) dist2 = Math.hypot(pp.x - p.x, pp.y - p.y);
        if (!st.player.car && !rt.inside && dist2 < 22 && !p.raid) nearArrest = true;
        var shooty = p.raid || lvl >= 3;
        if (shooty && !rt.inside && dist2 < 320 && dist2 > 24 && V().los(p.x, p.y, pp.x, pp.y)) {
          p.cd -= dt;
          if (p.cd <= 0) { p.cd = (p.swat ? 0.8 : 1.3) + BetonCore.rnd(st) * 0.6; var a2 = Math.atan2(pp.y - p.y, pp.x - p.x) + (BetonCore.rnd(st) - 0.5) * (p.swat ? 0.12 : 0.2); fire(st, p.x + Math.cos(a2) * 10, p.y + Math.sin(a2) * 10, a2, p.swat ? 8 : p.raid ? 7 : 6, 'cop', 340); }
        }
      } else if (p.kind === 'gang' && p.hostile) {
        var d3 = stepHunter(st, p, dt, pp, true, 120);
        if (!rt.inside && d3 < 360 && V().los(p.x, p.y, pp.x, pp.y)) {
          p.cd -= dt;
          if (p.cd <= 0) {
            p.cd = 1.5 + BetonCore.rnd(st) * 0.8;
            if (d3 < 30) hurtPlayer(st, 8, p.x, p.y);
            else { var a3 = Math.atan2(pp.y - p.y, pp.x - p.x) + (BetonCore.rnd(st) - 0.5) * 0.3; fire(st, p.x + Math.cos(a3) * 10, p.y + Math.sin(a3) * 10, a3, 6, 'gang', 360); }
          }
        }
        if (d3 > 900) p.hostile = false;
      }
    }
    // arrestation
    if (nearArrest && stars(st) > 0) { rt.arrest = (rt.arrest || 0) + dt; if (rt.arrest > 1.3) busted(st); }
    else rt.arrest = Math.max(0, (rt.arrest || 0) - dt * 2);
  }
  function moveFree(p, dt) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.vx || p.vy) p.a = Math.atan2(p.vy, p.vx);
    var o = BetonVille.pushOut(p.x, p.y, 7); p.x = o.x; p.y = o.y;
    p.t += dt;
  }
  function stepHunter(st, p, dt, target, direct, keepDist) {
    var rt = st.rt, dx = target.x - p.x, dy = target.y - p.y, d = Math.hypot(dx, dy), tx = target.x, ty = target.y;
    if (!(direct && V().los(p.x, p.y, target.x, target.y)) && rt.ff) {
      var f = V().flowStep(rt.ff, p.x, p.y, 2); if (f) { tx = f.x; ty = f.y; }
    }
    var mx = tx - p.x, my = ty - p.y, ml = Math.hypot(mx, my) || 1, sp = p.spd || 120;
    if (keepDist && d < keepDist && direct) sp = d < keepDist * 0.6 ? -60 : 0;
    if (rt.inside) sp = Math.min(sp, 40);
    p.vx = mx / ml * sp; p.vy = my / ml * sp;
    moveFree(p, dt);
    if (sp <= 0) p.a = Math.atan2(dy, dx);
    p.mode = 'chase';
    return d;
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
    st.player.ammo.pistolet = Math.floor(st.player.ammo.pistolet / 2); st.player.ammo.smg = Math.floor(st.player.ammo.smg / 2);
    st.stats.busted++;
    failMission(st, 'Arrêté : contrat perdu.');
    clearPolice(st);
    var d = V().propDef('police');
    V().teleport(st, d.door.x, d.door.y + 10);
    st.player.hp = Math.max(st.player.hp, 50);
    BetonCore.emit(st, 'busted', { fee: paid });
  }
  function wasted(st) {
    var fee = 200 + Math.min(5000, Math.floor(st.money.sale * 0.1)), paid = takeMoney(st, fee);
    st.stats.ko++;
    failMission(st, 'K.O. : contrat perdu.');
    clearPolice(st);
    var pp = { x: st.player.x, y: st.player.y }, spot = V().propDef('hopital'), bd = 1e9;
    for (var pid in st.props) {
      var t = BetonEco.PTYPES[st.props[pid].type];
      if (t && t.safe) { var d = V().propDef(pid), dd = Math.hypot(d.door.x - pp.x, d.door.y - pp.y); if (dd < bd) { bd = dd; spot = d; } }
    }
    V().teleport(st, spot.door.x, spot.door.y + 10);
    st.player.hp = BetonEco.maxHp(st); st.player.armor = 0;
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
        if (!p.grid || p.heat < 75) continue;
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
    if (!st.props[r.pid]) { st.raid = null; return; }
    r.t -= dt;
    var near = Math.hypot(def.door.x - pp.x, def.door.y - pp.y) < 320 || rt.inside === r.pid;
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
      var bx = BetonCore.rint(st, 0, NB - 1), by = BetonCore.rint(st, 0, NB - 1);
      if (bx === 7 && by >= 6 || bx === 6 && by === 7) continue;
      var p = V().ringPos(bx, by, BetonCore.rnd(st) * 44 * V().T), d = Math.hypot(p.x - fx, p.y - fy);
      if (d >= dmin && d <= dmax) return { x: p.x, y: p.y };
    }
    return { x: fx + dmin, y: fy };
  }
  function genOffers(st) {
    var M = st.missions, pp = { x: st.player.x, y: st.player.y }, mul = (1 + st.level * 0.12) * (1 + (BetonEco.mods(st).contract || 0));
    var types = ['livraison', 'braquage', 'convoyage'], offers = [];
    var shops = V().city().places.filter(function (p) { return p.type === 'shop'; });
    for (var i = 0; i < 3; i++) {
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
        var c = randomPoint(st, pp.x, pp.y, 600, 1500), drop = V().propDef('garageport');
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
    var pp = V().playerPos(st);
    if (a.type === 'livraison') {
      if (a.stage === 0) {
        if (Math.hypot(pp.x - a.a.x, pp.y - a.a.y) < 50) {
          a.stage = 1; a.t = 0; st.waypoint = { x: a.b.x, y: a.b.y, label: 'Livraison', keep: true };
          BetonCore.emit(st, 'pickup', {});
          if (a.ambush) { a.ambushT = 8 + BetonCore.rnd(st) * 10; }
        }
      } else {
        if (a.ambushT != null) { a.ambushT -= dt; if (a.ambushT <= 0) { a.ambushT = null; spawnCopCar(st, 'gang'); spawnCopCar(st, 'gang'); rt.gangHunt = true; BetonCore.emit(st, 'ambush', {}); } }
        if (a.t > a.time) { rt.gangHunt = false; return failMission(st, 'Trop tard ! Le client est parti.'); }
        if (Math.hypot(pp.x - a.b.x, pp.y - a.b.y) < 55) { rt.gangHunt = false; succeed(st, a.reward + Math.round(Math.max(0, a.time - a.t) * 4), 120 + st.level * 10, 'Colis livré !'); }
      }
    } else if (a.type === 'braquage') {
      if (a.stage === 0) {
        var d = Math.hypot(pp.x - a.a.x, pp.y - a.a.y);
        a.hold = Math.max(0, (a.hold || 0) + (d < 70 && !st.player.car ? dt : -dt * 0.5));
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
    if (rt.hurtT > 5 && pl.hp < maxhp) pl.hp = Math.min(maxhp, pl.hp + (1.5 + m.regen * 2) * dt);
    if (pl.hp > maxhp) pl.hp = maxhp;
    if (input.weapon && WEAPONS[input.weapon] && m.weapons[input.weapon]) pl.weapon = input.weapon;
    if (!rt.inside && (input.attack || input.attackPressed)) attack(st, input);
    stepMission(st, dt);
    // les gangs provoqués perdent patience
    if (!rt.inside && !st.player.car) {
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
    WEAPONS: WEAPONS, CRIMES: CRIMES, SHOP: SHOP, MTYPES: MTYPES,
    init: init, stars: stars, crime: crime, setWanted: setWanted, hurtPlayer: hurtPlayer, hurtPed: hurtPed, attack: attack, fire: fire,
    busted: busted, wasted: wasted, clearPolice: clearPolice, onEnterProperty: onEnterProperty, raidBribe: raidBribe, payRaid: payRaid,
    genOffers: genOffers, acceptOffer: acceptOffer, abandon: abandon, missionText: missionText,
    shopPrice: shopPrice, shopAvailable: shopAvailable, buy: buy, step: step, spawnCopCar: spawnCopCar, spawnCop: spawnCop, provoke: provoke, takeMoney: takeMoney
  };
})();
