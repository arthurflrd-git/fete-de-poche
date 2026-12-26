#!/usr/bin/env node
/* Parcours des 30 missions de Grand Thune City dans Chrome, en 3D, avec la vraie interface.
 *   node tests/gtc-histoire.e2e.js                    toutes les missions (long : préférer un lot)
 *   node tests/gtc-histoire.e2e.js --lot 2            un lot de la liste LOTS
 *   node tests/gtc-histoire.e2e.js a1m1 a4m3          ces missions-là
 *   --app fracas   approche des casses      --heure 14   heure de la ville     --gfx bas|moyen|haut
 *   --photos dossier   planches de vignettes (une image par mission)           --echec   provoque un K.O. puis « Réessayer »
 *   --mobile   téléphone en portrait         --vite 4     vitesse du temps      --max 110   secondes réelles par mission
 * Un robot appuie sur les vraies touches (Z Q S D, Maj, Espace, E, Y) et Puppeteer clique sur les vrais boutons. Seuls les longs
 * trajets sont raccourcis : le joueur est rapproché de l'objectif, puis finit la route lui-même. La police est semée à distance. */
'use strict';
const fs = require('fs'), path = require('path'), N = require('../tools/navigateur.js'), A = process.argv.slice(2);
const arg = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1]; }, has = (k) => A.includes('--' + k);
const LOTS = { 1: ['a1m1', 'a1m2', 'a1m3', 'a2m1'], 2: ['a2p1', 'a2p2', 'a2h', 'a2m4'], 3: ['a3m1', 'a3m2', 'a3p1', 'a3p2', 'a3h'], 4: ['a4m1', 'a4m2', 'a4m3'], 5: ['a4m4', 'a4m5', 'a4m6', 'a4m7'], 6: ['a5m1', 'a5l1', 'a5l2'], 7: ['a5lf', 'a5p1'], 8: ['a5p2', 'a5pf'], 9: ['il1', 'il2', 'il3'] };
const VAL = ['lot', 'app', 'heure', 'gfx', 'photos', 'vite', 'max'], noms = A.filter((x, i) => !x.startsWith('--') && !(i && VAL.includes(A[i - 1].slice(2))));
const LISTE = noms.length ? noms : has('lot') ? LOTS[arg('lot')] : [].concat(...Object.values(LOTS)), VITE = +arg('vite', 4), MAX = +arg('max', 110), MOB = has('mobile');

/* ================= robot, exécuté dans la page ================= */
function robot() {
  const Core = BetonCore, V = BetonVille, X = BetonEmpire, B = BetonAction, G = GTC3D, U = BetonUI, W = V.W * V.T;
  const H = window.H = { K: 0, on: false, ev: [], notes: [], m: {}, sauts: 0, app: null };
  const st = () => U.state(), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), ad = (a, b) => V.angDiff(a, b), voit = (a, b) => V.los(a.x, a.y, b.x, b.y);
  const auto = (id) => st().rt.cars.find((c) => c.id === id), ped = (id) => st().rt.peds.find((p) => p.id === id), noter = (t) => { if (!H.notes.includes(t)) H.notes.push(t); };
  H.etape = () => { const a = st().story.active; return a ? X.stepsOf(X.SM[a.id], a)[a.i] : null; };
  H.but = () => { const a = st().story.active, s = H.etape(); return a && (a.tgt || (s && X.pos(s.at || s.to, a))); };
  /* ---- touches : de vrais événements clavier ; les pas supplémentaires du temps accéléré relisent les mêmes touches ---- */
  const TOUCHES = ['z', 's', 'q', 'd', 'Shift', ' '], bas = {}; let coup = 0;
  const presser = (k, v) => { if (!!bas[k] === !!v) return; bas[k] = v; document.dispatchEvent(new KeyboardEvent(v ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true })); };
  H.lacher = () => TOUCHES.forEach((k) => presser(k, false));
  const frappe = (k) => { document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); document.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })); };
  const agir = (k) => { if (st().t < coup) return; coup = st().t + 0.7; H.touche = k; };
  function entree() { let mx = (bas.d ? 1 : 0) - (bas.q ? 1 : 0), my = (bas.s ? 1 : 0) - (bas.z ? 1 : 0); const car = !!st().player.car; if (!car && (mx || my)) { const a = Math.atan2(my, mx) + G.camera.yaw + Math.PI / 2; mx = Math.cos(a); my = Math.sin(a); } return { mx, my, sprint: !!bas.Shift, hb: car && !!bas[' '], nitro: false, attack: !car && !!bas[' '], attackPressed: false }; }
  const ses = U.session(), pas0 = 0.033;
  ses.step = (dt, inp) => {
    let reste = dt * (H.on ? H.K : 1), n = 0; if (!H.on) { while (reste > 1e-4) { const d = Math.min(pas0, reste); Core.step(st(), d, inp); inp.enter = inp.attackPressed = inp.esquive = false; inp.weapon = null; reste -= d; } return; }
    while (reste > 1e-4 && st() && U.libre()) {
      const d = Math.min(pas0, reste); let c = {}; try { c = decider(n === 0) || {}; } catch (e) { noter('robot : ' + e.message); }
      TOUCHES.forEach((k) => presser(k, !!c[k])); if (H.touche) { const k = H.touche; H.touche = null; frappe(k); }
      if (n) inp = Object.assign(entree(), { attackPressed: !!c[' '] && n % 6 === 0, enter: false }); Core.step(st(), d, inp); inp.enter = inp.attackPressed = inp.esquive = false; inp.weapon = null; reste -= d; n++; if (H.fige && H.fige()) break;
    }
  };
  const vider = Core.drain; Core.drain = (s) => { const L = vider(s); if (s === st()) L.forEach((e) => { if (/^(story|busted|wasted|carDead|grappin|boss$|bossOk|wave|jobStep|photo$|ambush)/.test(e.type)) H.ev.push({ t: +s.t.toFixed(1), k: e.type, d: e.data }); }); return L; };
  /* ---- déplacements ---- */
  const chemin = (m, p, q) => { if (!m.r || dist(m.rq, q) > 60 || st().t > m.rt) { m.r = V.route(p.x, p.y, q.x, q.y).pts; m.rq = { x: q.x, y: q.y }; m.rt = st().t + 1.2; } return m.r; };
  function visee(L, p, q, d) { let i = 0, b = 1e9, k = 0; for (; i < L.length; i++) { const e = dist(L[i], p); if (e < b) { b = e; k = i; } } let x = L[k] || q, r = d; for (i = k; i < L.length - 1; i++) { const e = dist(L[i], L[i + 1]); if (e >= r) return { x: L[i].x + (L[i + 1].x - L[i].x) * r / e, y: L[i].y + (L[i + 1].y - L[i].y) * r / e }; r -= e; x = L[i + 1]; } return r > 0 ? q : x; }
  function marche(q, o) { // à pied : la souris tourne la caméra vers le but, les touches font le reste
    o = o || {}; const p = V.playerPos(st()), direct = o.direct || (dist(p, q) < 220 && voit(p, q)), c = direct ? q : visee(chemin(H.m, p, q), p, q, 46), a = Math.atan2(c.y - p.y, c.x - p.x), e = ad(a, G.camera.yaw); if (H.prem) G.regarder(Math.max(-90, Math.min(90, e * 120)), 0);
    const s = Math.round(e / (Math.PI / 4)), r = { Shift: o.court !== false }; if (Math.abs(s) <= 1) r.z = 1; if (Math.abs(s) >= 3) r.s = 1; if (s >= 1 && s <= 3) r.d = 1; if (s <= -1 && s >= -3) r.q = 1; if (Math.abs(s) === 4) r.s = 1; return r;
  }
  function conduire(q, o) {
    o = o || {}; const c = st().rt.playerCar, m = H.m, C = V.CARS[c.type]; let v;
    if (o.direct) v = q; else if (C.boat) v = mer(c, q); else v = visee(chemin(m, c, q), c, q, 62 + Math.max(0, c.v) * 0.32);
    const e = ad(Math.atan2(v.y - c.y, v.x - c.x), c.a), r = {}; let vt = Math.min(o.v || 260, Math.abs(e) > 1.1 ? 60 : Math.abs(e) > 0.5 ? 110 : 400); if (!o.fonce && !o.v) vt = Math.min(vt, 60 + dist(c, q) * 0.7);
    if (m.recule > 0) { m.recule -= pas0; r.s = 1; if (e > 0) r.q = 1; else r.d = 1; return r; }
    if (Math.abs(c.v) < 9 && vt > 15) { m.cale = (m.cale || 0) + pas0; if (m.cale > 1.1) { m.cale = 0; m.recule = 0.9; m.chocs = (m.chocs || 0) + 1; } } else m.cale = 0;
    if (c.v < vt) r.z = 1; else if (c.v > vt + 14) r.s = 1; if (e > 0.05) r.d = 1; else if (e < -0.05) r.q = 1; return r;
  }
  const bord = (q) => q.x > W ? 0 : q.y > W ? 1 : q.x < 0 ? 2 : q.y < 0 ? 3 : -1, COINS = [[W + 200, W + 200], [-200, W + 200], [-200, -200], [W + 200, -200]];
  function mer(c, q) { // tour de la ville par la mer ; m.cote : côté longé (0 est, 1 sud, 2 ouest, 3 nord)
    const m = H.m, cote = (p) => { const L = [Math.abs(W - p.x), Math.abs(W - p.y), Math.abs(p.x), Math.abs(p.y)]; return L.indexOf(Math.min(...L)); }, au = (k, p, d) => [{ x: W + d, y: p.y }, { x: p.x, y: W + d }, { x: -d, y: p.y }, { x: p.x, y: -d }][k];
    if (m.cote == null) m.cote = bord(c) >= 0 ? bord(c) : cote(c); const f = bord(q) >= 0 ? bord(q) : cote(q), k = m.cote; if (k === f) return dist(c, q) > 500 ? au(k, q, 170) : q; if (bord(c) < 0) return au(k, c, 160);
    const sens = (f - k + 4) % 4 <= 2, g = sens ? COINS[k] : COINS[(k + 3) % 4], z = { x: g[0], y: g[1] }; if (dist(c, z) < 230) m.cote = sens ? (k + 1) % 4 : (k + 3) % 4; return z;
  }
  function voler(q, bas) { const c = st().rt.playerCar, e = ad(Math.atan2(q.y - c.y, q.x - c.x), c.a), r = {}; if (e > 0.06) r.d = 1; else if (e < -0.06) r.q = 1; if (bas) r.s = 1; else if (Math.abs(e) < 1.2 || !(c.h > 0)) r.z = 1; return r; }
  /* Ellipse : rapproche le joueur (et sa voiture) à « reste » unités du but, sur la route. */
  H.rapprocher = (q, reste) => {
    const s = st(), p = V.playerPos(s), L = V.route(p.x, p.y, q.x, q.y).pts; let r = reste, i = L.length - 1, z = null; for (; i > 0; i--) { const e = dist(L[i], L[i - 1]); if (e >= r) { z = { x: L[i].x + (L[i - 1].x - L[i].x) * r / e, y: L[i].y + (L[i - 1].y - L[i].y) * r / e }; break; } r -= e; } if (!z) return false;
    const c = s.player.car && s.rt.playerCar, f = visee(L, z, q, 90); H.sauts += Math.round(dist(p, z)); H.m.r = null;
    if (c) { s.rt.cars = s.rt.cars.filter((k) => k === c || k.mission || k.keep || dist(k, z) > 150); c.x = z.x; c.y = z.y; c.a = Math.atan2(f.y - z.y, f.x - z.x); c.v = 60; c.vs = 0; s.player.x = z.x; s.player.y = z.y; } else { V.teleport(s, z.x, z.y); s.player.a = Math.atan2(f.y - z.y, f.x - z.x); } G.camera.init = false; return true;
  };
  function volant(type) { const s = st(), m = H.m; if (s.player.car) return true; let c = m.prete && auto(m.prete); if (c && dist(c, s.player) > 150) c = null; if (!c) c = s.rt.cars.find((k) => k.pret && !k.drv && k.hp > 0 && !V.CARS[k.type].boat && dist(k, s.player) < 120); if (c && dist(c, s.player) > 38) { H.versAuto = c; return false; } if (!c) { const p = s.player, z = V.route(p.x, p.y, V.nodeXY(Math.round((p.x / V.T - 1) / V.P)), V.nodeXY(Math.round((p.y / V.T - 1) / V.P))).pts.pop(); V.teleport(s, z.x + 20, z.y); s.rt.cars = s.rt.cars.filter((k) => k.mission || k.keep || dist(k, z) > 110); c = V.makeCar(s, type || 'sport', z.x, z.y, 0, null, { pret: true, keep: true, parked: true, col: '#3A86FF' }); m.prete = c.id; } if (V.nearCar(s) === c || dist(c, s.player) < 40) agir('e'); return false; }
  function descendre() { const c = st().rt.playerCar; if (!st().player.car) return true; if (Math.abs(c.v) < 30) agir('e'); H.sortie = { s: c.v > 20 ? 1 : 0, z: c.v < -20 ? 1 : 0 }; return false; }
  const ennemis = (f) => st().rt.peds.filter((p) => p.mode !== 'ko' && !p.dead && p.hostile && (p.mission || p.kind === 'gang') && (!f || f(p)));
  function battre(L, o) { const p = st().player; if (!L.length) return null; const pr = (z) => dist(z, p) + (o ? dist(z, o) * 0.8 : 0); L.sort((a, b) => pr(a) - pr(b)); const e = L[0], d = dist(e, p), r = d > 26 ? marche(e, { direct: d < 120 && voit(p, e) }) : {}; if (d < 46) r[' '] = 1; return r; }
  /* Infiltration : plan dans l'espace et le temps, les gardes se balancent de façon régulière. */
  function planFurtif(s0, a, but) {
    const s = st(), P = 16, R = 26, dt = P / 115, g = a.d.g.map(ped).filter((q) => q && q.mode !== 'ko' && q.guard), ox = but.x, oy = but.y, n = 2 * R + 1, vus = new Map(), libre = new Map();
    const danger = (x, y, t) => { let c = 0; for (const q of g) { const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy); if (d > 185) continue; if (d < 38) { c += 6; continue; } const an = q.a0 + Math.sin(t * 0.7 + q.ph); if (Math.abs(ad(Math.atan2(dy, dx), an)) < 0.78 && V.los(q.x, q.y, x, y)) c += d < 75 ? 5 : 2; } return c; };
    const ok = (i, j) => { const k = i * n + j; if (!libre.has(k)) libre.set(k, X.outils.free(ox + i * P, oy + j * P)); return libre.get(k); };
    const i0 = Math.round((s.player.x - ox) / P), j0 = Math.round((s.player.y - oy) / P); if (Math.abs(i0) > R || Math.abs(j0) > R) return null;
    const tas = [[0, i0, j0, 0, null]], met = (e) => { tas.push(e); let k = tas.length - 1; while (k && tas[(k - 1) >> 1][0] > e[0]) { tas[k] = tas[(k - 1) >> 1]; k = (k - 1) >> 1; } tas[k] = e; }, ote = () => { const r = tas[0], e = tas.pop(); if (tas.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= tas.length) break; if (c + 1 < tas.length && tas[c + 1][0] < tas[c][0]) c++; if (tas[c][0] >= e[0]) break; tas[k] = tas[c]; k = c; } tas[k] = e; } return r; };
    let nb = 0; while (tas.length && nb++ < 60000) { const e = ote(), [, i, j, h] = e, k = h * 10000 + (i + R) * n + j + R; if (vus.has(k)) continue; vus.set(k, 1); if (Math.hypot(i, j) * P < 34) { const L = []; for (let q = e; q; q = q[4]) L.unshift({ x: ox + q[1] * P, y: oy + q[2] * P, t: s.t + q[3] * dt }); L.cout = e[5] || 0; return L; } if (h > 130) continue;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const a2 = i + di, b2 = j + dj; if (Math.abs(a2) > R || Math.abs(b2) > R || !ok(a2, b2) || (di && dj && (!ok(i, b2) || !ok(a2, j)))) continue; const w = di && dj ? 2 : 1, dg = danger(ox + a2 * P, oy + b2 * P, s.t + (h + w) * dt), c = (e[5] || 0) + dg; met([c * 4 + h + w + Math.hypot(a2, b2) * 1.05, a2, b2, h + w, e, c]); } }
    return null;
  }
  /* ---- une décision par pas ---- */
  function decider(prem) {
    H.prem = prem; const s = st(), pl = s.player, a = s.story.active; if (!a) { if (H.versPnj) return dist(pl, H.versPnj) > 22 ? marche(H.versPnj) : {}; return {}; }
    if (H.m.cle !== a.id + a.i + ':' + H.essai) H.m = { cle: a.id + a.i + ':' + H.essai, t0: s.t, prete: H.m.prete }; const m = H.m, e = H.etape(), k = e.k, c = pl.car && s.rt.playerCar, but = H.but(), p = V.playerPos(s); H.sortie = null; if (!e || s.rt.inside) return {}; if (H.dieu) pl.hp = Math.max(pl.hp, 70);
    if (H.pause) return {}; const t = s.t - m.t0;
    if (k === 'car') { const v = auto(a.mcar); if (!v) return {}; if (c && c !== v) return X.carMission(s) ? (agir('e'), {}) : (descendre(), H.sortie || {}); const d = dist(p, v); if (d > 520 && t > 0.6) { const dk = V.CARS[v.type].boat, q = dk && V.landNear(v.x, v.y); if (q) V.teleport(s, q.x, q.y); else H.rapprocher(v, 300) || V.teleport(s, v.x - 60, v.y); return {}; } if (X.carMission(s)) agir('e'); if (t > 25 && !m.aide) { m.aide = 1; noter('véhicule difficile à atteindre à pied : ' + e.label); V.teleport(s, v.x + 26, v.y + 26); } return marche(v, { direct: d < 150 }); }
    if (k === 'deliver' || k === 'fragile') { const v = auto(a.mcar), q = X.pos(e.to, a); if (!c) { if (v && dist(v, p) < 70) agir('e'); return v ? marche(v, { direct: true }) : {}; } if (k === 'deliver' && t > 5 && dist(p, q) > 900 && !m.saut) { m.saut = 1; if (!V.CARS[c.type].boat) H.rapprocher(q, 620); else { const z = mer(c, q); void z; H.K = Math.max(H.K, 8); } } return conduire(q, k === 'fragile' ? { v: e.vmax * (dist(p, q) < 260 ? 0.55 : 0.86) } : {}); }
    if (k === 'goto' || k === 'pose' && 0) { if (!but) return {}; const d = dist(p, but); if (d > 700 && !m.saut) { m.saut = 1; if (c && V.CARS[c.type].boat) return {}; H.rapprocher(but, Math.max(300, (e.r || 60) + 200)) || V.teleport(s, but.x - 260, but.y); return {}; } if (c && V.CARS[c.type].boat) return conduire(but); return c ? conduire(but) : marche(but); }
    if (k === 'choix') return dist(p, but) > 30 ? marche(but) : {};
    if (k === 'chase') { if (!c) { H.versAuto = null; volant('sport'); return H.versAuto ? marche(H.versAuto, { direct: true }) : {}; } const q = auto(a.tcar); if (!q) return {}; const d = dist(c, q); if (d < 330 && voit(c, q)) return conduire({ x: q.x + Math.cos(q.a) * q.v * 0.22, y: q.y + Math.sin(q.a) * q.v * 0.22 }, { direct: true, fonce: true, v: d < 60 ? 330 : 400 }); if (d > 900 && t > 12 && !(m.rat > s.t)) { m.rat = s.t + 12; H.rapprocher(q, 380); } return conduire(q, { fonce: true, v: 330 }); }
    if (k === 'escort') { const q = auto(a.ally); if (!q) return {}; if (dist(p, q) > 700 && !m.saut) { m.saut = 1; H.rapprocher(q, 260); return {}; } if (!c) { H.versAuto = null; volant('sport'); return H.versAuto ? marche(H.versAuto, { direct: true }) : {}; } const d = dist(c, q); return conduire(q, { v: d < 105 ? Math.max(0, q.v - 30) : d < 180 ? q.v + 6 : 250 }); }
    if (k === 'filature') { const q = auto(a.tcar); if (!q) return {}; if (dist(p, q) > 900 && !m.saut) { m.saut = 1; H.rapprocher(q, 640); return {}; } if (!c) { H.versAuto = null; volant('berline'); return H.versAuto ? marche(H.versAuto, { direct: true }) : {}; } const d = dist(c, q); if (window.TRACE && !(m.tz > s.t)) { m.tz = s.t + 1; TRACE.push([s.t, q.x, q.y, q.v, d, c.v, c.x, c.y].map(Math.round).join(' ')); } m.tr = m.tr || []; if (!m.tr.length || dist(m.tr[m.tr.length - 1], q) > 24) m.tr.push({ x: q.x, y: q.y }); if (!a.d.go) return d > 430 ? conduire(q, { v: 150 }) : {}; let i = 0, b = 1e9; m.tr.forEach((z, j) => { const f = dist(z, c); if (f < b) { b = f; i = j; } }); const z = m.tr[Math.min(m.tr.length - 1, i + 4)]; return conduire(b > 130 ? q : z, { direct: b <= 130, v: d < 235 ? 0.1 : d < 290 ? Math.max(40, q.v - 15) : d < 400 ? Math.max(120, q.v + 25) : 220 }); }
    if (k === 'grappin') { const q = auto(a.tcar); if (!q || !c) return {}; const d = dist(c, q); return bord(c) === bord(q) || d < 320 ? conduire({ x: q.x - Math.cos(q.a) * 60, y: q.y - Math.sin(q.a) * 60 }, { direct: true, v: d < 105 ? q.v * 0.9 : 400 }) : conduire(q, { v: 400 }); }
    if (k === 'lose') { if (s.wanted.lvl <= 0) return {}; const L = B.policeInfo(s); if (t > 5 && L && (L.vu || !m.fui) && !(m.nx > s.t)) { m.nx = s.t + 6; m.fui = (m.fui || 0) + 1; const z = { x: V.nodeXY(p.x > W / 2 ? 1 : 7) + 60, y: V.nodeXY((p.y > W / 2 ? 1 : 6) + m.fui % 2) + 90 }; H.sauts += Math.round(dist(p, z)); if (c && V.CARS[c.type].boat) { c.x = -240; c.y = W * 0.5 + m.fui * 90; c.v = 0; } else if (c) { const o = V.pushOut(z.x - 60, z.y, 14); c.x = o.x; c.y = o.y; c.v = 0; } else V.teleport(s, z.x, z.y); H.K = Math.max(H.K, 6); } if (t <= 5) return c ? conduire({ x: V.nodeXY(4), y: V.nodeXY(4) }, { fonce: true }) : marche({ x: V.nodeXY(4), y: V.nodeXY(4) }); return {}; }
    if (c && !V.CARS[c.type].vol) { if (dist(p, but || p) > 700 && !m.saut) { m.saut = 1; H.rapprocher(but, 340); } if (!m.gare && but && dist(p, but) > 330) return conduire(but); m.gare = 1; descendre(); return H.sortie || {}; }
    if (but && !c && dist(p, but) > 900 && !m.saut) { m.saut = 1; H.rapprocher(but, 360) || V.teleport(s, but.x - 240, but.y); return {}; }
    if (k === 'hold') { const co = s.rt.peds.filter((q) => q.mode !== 'ko' && q.kind === 'cop' && dist(q, pl) < 60); const d = dist(pl, but); if (d > e.r * 0.55) return marche(but); if (co.length) return battre(co); return e.stars ? marche({ x: but.x + Math.cos(s.t * 1.5) * 30, y: but.y + Math.sin(s.t * 1.5) * 30 }, { direct: true }) : {}; }
    if (k === 'fight') return battre(ennemis((q) => q.mission)) || {};
    if (k === 'protege') { const v = ped(a.vip); if (!v) return {}; if (dist(pl, v) > 300) return marche(v); const L = ennemis((q) => dist(q, v) < 300); return battre(L, v) || (dist(pl, v) > 60 ? marche(v) : {}); }
    if (k === 'stealth') { if (dist(pl, but) > 390) return marche(but, { court: false }); if (dist(pl, but) < 40) return {}; if (!m.plan || (s.t > m.rp && !(H.m.fait > 0))) { m.plan = planFurtif(null, a, but); m.rp = s.t + 1.6; if (!m.plan) { if (t > 40 && !m.aide) { m.aide = 1; noter('infiltration : aucun passage sûr trouvé'); V.teleport(s, but.x, but.y); } return {}; } if (m.plan.cout > 0) m.cout = Math.max(m.cout || 0, m.plan.cout); } let z = m.plan.find((q) => q.t >= s.t + 0.12) || m.plan[m.plan.length - 1]; if (dist(z, pl) < 6) return {}; return marche(z, { direct: true, court: dist(z, pl) > 34 }); }
    if (k === 'photo') { const q = { x: a.d.x, y: a.d.y }; if (a.sub === 'cadre') return {}; const d = dist(pl, q); if (d > 210 || !voit(pl, q)) return marche(q, { court: d > 240 }); if (d < 75) { for (let i = 0; i < 24; i++) { const z = V.pushOut(q.x + Math.cos(i * 0.5) * 130, q.y + Math.sin(i * 0.5) * 130, 9); if (!z.hit && voit(z, q)) return marche(z); } } if (!(m.vers > s.t)) m.vers = s.t + 1; return m.vers - s.t > 0.75 ? marche(q, { direct: true, court: false }) : {}; }
    if (k === 'ramasse') { let o = a.objs && a.objs.find((q) => q === m.o && !q.pris); if (!o && a.objs) o = m.o = a.objs.filter((q) => !q.pris).sort((x, y) => dist(x, pl) - dist(y, pl))[0]; return o ? marche(o) : {}; }
    if (k === 'boss') { const q = auto(a.tcar); if (!q) return {}; const d = dist(q, pl); if (d > 700) { H.rapprocher(q, 260); return {}; } const L = ennemis((z) => dist(z, pl) < 60); if (L.length && !q.fatigue) return battre(L); if (q.fatigue) { const r = d > 34 ? marche(q, { direct: d < 160 && voit(pl, q) }) : {}; if (d < 80) r[' '] = 1; return r; } if (d < 105 && Math.abs(q.v) > 40) { if (!(m.esq > s.t)) { m.esq = s.t + 1.1; H.touche = 'x'; } } const an = Math.atan2(pl.y - q.y, pl.x - q.x) + 1.35; return marche({ x: pl.x + Math.cos(an) * 70, y: pl.y + Math.sin(an) * 70 }, { direct: true }); }
    if (k === 'have') return {};
    if (c && (k === 'anneaux' || k === 'largue')) { if (k === 'largue' && c.h > 0 && !a.col) { const f = 0.45 * c.v * (c.h - Math.max(0, BetonLarge.sol(c.x, c.y))) / BetonLarge.CHUTE; if (Math.hypot(c.x + Math.cos(c.a) * f - but.x, c.y + Math.sin(c.a) * f - but.y) < 24) agir('e'); } return voler(but); }
    if (c && k === 'pose') { const P = BetonLarge.PISTE, loin = { x: P.x - 900, y: P.y }; if (!m.appr && dist(c, loin) > 150) return voler(loin); m.appr = 1; return voler({ x: P.x + 600, y: P.y }, c.x > P.x - 560 || !(c.h > 0)); }
    noter('étape sans robot : ' + k); return {};
  }
  /* ---- mise en place d'une mission ---- */
  H.preparer = (id, camp, heure) => {
    H.on = false; H.lacher(); H.ev = []; H.notes = []; H.m = {}; H.sauts = 0; H.dieu = false; H.essai = 0; H.versPnj = null;
    const M = X.SM[id], g = Core.newGame(11 + id.length * 7 + id.charCodeAt(3)), faits = []; (function r(m) { m.req.forEach((q) => { if (!faits.includes(q)) { faits.push(q); r(X.SM[q]); } }); })(M); Core.skipTutorial(g); g.level = M.lvl; g.money.propre = 6000; g.story.done = X.STORY.filter((m) => faits.includes(m.id)).map((m) => m.id);
    X.STORY.forEach((m) => { if (m !== M && !m.fin && JSON.stringify(m.at) === JSON.stringify(M.at) && X.storyState(g, m.id) === 'available' && X.STORY.indexOf(m) < X.STORY.indexOf(M)) g.story.done.push(m.id); }); // au même endroit, le jeu propose d'abord la plus ancienne
    faits.forEach((q) => { const m = X.SM[q]; if (m.unlock) g.story.flags[m.unlock] = true; if (m.prep) g.story.preps[m.prep] = (g.story.preps[m.prep] || 0) + 1; }); if (M.camp) g.story.flags.camp = M.camp; H.camp = camp || M.camp || 'lagune'; if (/^il[23]/.test(id)) g.large.martinet = true;
    g.clock = heure * 60; g.weather.k = 'clair'; g.weather.nx = 9e5; g.raidCd = 1e9; if (g.turf) g.turf.atkT = 1e9; U.closeDlg(); for (const q of ['p-resume', 'bil-ok']) { const b = document.getElementById(q); if (b) b.click(); } U.startGame(g); U.opts.guide = false; V.step(g, 0.05, {}); const q = X.pos(M.at), o = X.outils.spotNear(g, q.x, q.y, 105, 150, 0.7); V.teleport(g, o.x, o.y); g.player.a = Math.atan2(q.y - g.player.y, q.x - g.player.x); G.camera.init = false; H.versPnj = q; return { n: M.n, etat: X.storyState(g, id), lieu: Math.round(dist(o, q)) };
  };
  H.etat = () => { const s = st(), a = s.story.active, e = a && H.etape(), d = document, vu = (q) => { const x = d.querySelector(q); return !!x && !x.hidden && x.getClientRects().length > 0; }, p = V.playerPos(s), b = H.but(); return { t: s.t, id: a && a.id, i: a ? a.i : -1, k: e && e.k, prog: a && a.prog, sub: a && a.sub, d: b ? Math.round(dist(p, b)) : null, cine: G.cine.mode(), dlg: vu('#dlg'), choix: vu('[data-choix]'), bilan: vu('#bilan'), fin: vu('#fin-ok'), invite: vu('#prompt') ? d.querySelector('#prompt').textContent.trim() : '', ban: vu('#banner') ? d.querySelector('#ban-t').textContent + ' | ' + d.querySelector('#ban-s').textContent : '', hp: Math.round(s.player.hp), et: B.stars(s), retry: vu('#ban-re'), wp: s.waypoint && { x: Math.round(s.waypoint.x), y: Math.round(s.waypoint.y) }, phase: a && a.d && a.d.ph, n: H.ev.length }; };
  /* Repère : dans un mur, sous l'eau, trop loin du sol ? */
  H.repere = () => { const b = H.but(); if (!b) return null; const C = G.ctx(), so = Math.round(C.solY(b.x, b.y)); return { x: Math.round(b.x), y: Math.round(b.y), sol: so, mur: C.hauteurTuile(b.x, b.y) > 0, eau: so < -3 }; };
}

/* ================= conduite des tests ================= */
const attendre = async (p, f, ms, ...a) => { try { await p.waitForFunction(f, { timeout: ms || 8000, polling: 60 }, ...a); return true; } catch (e) { return false; } };
async function mission(p, id, photos) {
  const T0 = Date.now(), R = { id, etapes: [], ko: [], notes: [], photos: [] }, heure = +arg('heure', /f$|h$/.test(id) ? 20 : 15), ev = (f, ...a) => p.evaluate(f, ...a);
  const photo = async (nom) => { if (!photos) return; const k = await ev(() => { const k = H.K; H.K = 0; return k; }); R.photos.push([nom, await p.screenshot({ type: 'jpeg', quality: 72, encoding: 'base64' })]); await ev((k) => { H.K = k; }, k); };
  p.erreurs.length = 0; await p.bringToFront(); await N.wait(150); const m = await ev((i, c, h) => H.preparer(i, c, h), id, arg('camp', null), heure); R.n = m.n; if (m.etat !== 'available') { R.ko.push('indisponible : ' + m.etat); return R; }
  // rejoindre le commanditaire à pied, puis E
  await ev((v) => { H.on = true; H.K = 1; }, VITE); await N.wait(1300); await photo('accueil'); if (!await attendre(p, () => /Mission/.test(document.querySelector('#prompt').textContent) && !document.querySelector('#prompt').hidden, 9000)) { R.ko.push('invite « Mission » absente : ' + (await ev(() => H.etat())).invite); await photo('sans invite'); await ev(() => { BetonVille.teleport(BetonUI.state(), H.versPnj.x, H.versPnj.y); }); await N.wait(500); }
  await N.wait(250); R.invite = (await ev(() => H.etat())).invite; await ev(() => { H.on = false; H.lacher(); H.versPnj = null; }); if (MOB) { await p.touchscreen.tap(190, 330); await N.wait(400); await p.tap('#t-enter'); } else await p.keyboard.press('e'); if (!await attendre(p, () => !document.querySelector('#dlg').hidden, 3000)) { R.ko.push('la fiche de mission ne s’ouvre pas'); return R; }
  await N.wait(200); await photo('fiche'); const b = await ev((a) => { const L = [...document.querySelectorAll('[data-app]')]; return L.length ? (a && L.some((x) => x.dataset.app === a) ? a : L[0].dataset.app) : null; }, arg('app', null)); R.app = b; await p.click(b ? '[data-app="' + b + '"]' : '#sm-go');
  const dialogue = async (nom) => { let i = 0; if (!await attendre(p, () => GTC3D.cine.mode() === 'dialogue' || document.querySelector('#tk-next'), 5000)) { R.ko.push(nom + ' : pas de dialogue'); return; } while (i < 9 && await ev(() => !!document.querySelector('#tk-next') && !document.querySelector('#dlg').hidden)) { await N.wait(i ? 420 : 2500); await photo(nom + ' ' + (i + 1)); if (await ev(() => GTC3D.cine.mode()) !== 'dialogue') R.notes.push(nom + ' ' + (i + 1) + ' non filmé'); await p.click('#tk-next'); await N.wait(120); i++; } };
  { const q = await ev(() => { const a = BetonUI.state().story.active; return a && a.id; }); if (q !== id) R.ko.push('mission lancée : ' + q); } await dialogue('intro'); await ev((v) => { H.on = true; H.K = v; }, VITE);
  let i = -1, vus = {}, e, fini = false, essais = 0, tE = 0, t0 = Date.now(), echecFait = !has('echec');
  while (Date.now() - T0 < MAX * 1000) {
    e = await ev(() => H.etat()); const L = await ev(() => H.ev.splice(0)); for (const x of L) if (/storyFail|busted|wasted/.test(x.k)) { R.notes.push(x.k + ' (étape ' + (i + 1) + ') : ' + (x.d.why || x.d.where || '')); if (x.k === 'storyFail') fini = 'rate'; } else if (x.k === 'storyOk') { fini = 'ok'; R.t = x.d.t; R.gain = x.d.reward; R.xp = x.d.xp; }
    if (fini === 'ok') break;
    if (fini === 'rate') { // vraie reprise : bandeau, touche Y
      fini = false; if (++essais > 4) { R.ko.push('échecs répétés'); break; } if (essais >= 2) { await ev(() => { H.dieu = true; }); R.notes.push('robot protégé après deux échecs'); } if (!await attendre(p, () => !document.querySelector('#ban-re').hidden && !document.body.classList.contains('tournage'), 6000)) { R.ko.push('« Réessayer » n’apparaît pas'); break; } await photo('échec'); const av = Date.now(); if (MOB) await p.tap('#ban-re'); else await p.keyboard.press('y'); if (!await attendre(p, () => !!BetonUI.state().story.active, 2000)) { R.ko.push('la reprise ne relance rien'); break; } await ev(() => { H.essai++; H.ev.length = 0; }); R.reprise = (Date.now() - av) + ' ms'; e = await ev(() => H.etat()); R.notes.push('reprise à l’étape ' + (e.i + 1)); i = -1; await N.wait(500); await photo('reprise'); continue;
    }
    if (e.i !== i && e.i >= 0) { if (i >= 0) { const q = R.etapes[R.etapes.length - 1]; q.s = Math.round(e.t - tE); } i = e.i; tE = e.t; vus = {}; await ev((v) => { H.K = v; }, VITE); const r = await ev(() => H.repere()); R.etapes.push({ i, k: e.k, ban: e.ban, r }); await N.wait(e.k === 'lose' ? 150 : 650); await photo((i + 1) + ' ' + e.k); }
    if (e.choix) { await photo('choix'); await p.click('[data-choix="' + await ev(() => H.camp) + '"]'); await N.wait(300); continue; }
    if (e.k === 'have' && !vus.h) { vus.h = 1; await photo('fortune'); await ev(() => { const s = BetonUI.state(), E = BetonEco; s.money.propre = 2e6; ['pl1', 'fa2', 'en1', 'fa1', 'ga1', 'fa3', 'pl2'].forEach((q) => { try { E.buyProperty(s, q); } catch (x) { /* déjà prise */ } }); }); }
    if (!echecFait && (e.i >= 1 || Date.now() - t0 > 9000) && Date.now() - t0 > 2500) { echecFait = true; await ev(() => { const s = BetonUI.state(); s.player.grace = 0; if (s.player.car) { s.rt.playerCar.h = 0; BetonVille.exitCar(s); } s.player.hp = 1; s.player.armor = 0; BetonAction.hurtPlayer(s, 99, s.player.x + 5, s.player.y); }); await N.wait(500); await photo('K.O. provoqué'); continue; }
    if (!vus.p && e.d != null && e.d < 210 && e.d > 60) { vus.p = 1; await photo((i + 1) + ' ' + e.k + ' à ' + Math.round(e.d / 10) + ' m'); }
    if (!vus.m && e.prog > 0.35 && e.prog < 0.97 && !/deliver|fragile|escort/.test(e.k || '')) { vus.m = 1; await photo((i + 1) + ' ' + e.k + ' ' + Math.round(e.prog * 100) + ' %'); }
    if (/deliver|fragile|escort/.test(e.k || '') && !vus.m && e.t - tE > 14) { vus.m = 1; await photo((i + 1) + ' ' + e.k + ' en route'); }
    if (e.k === 'boss' && e.phase && !vus['b' + e.phase]) { vus['b' + e.phase] = 1; await photo('phase ' + (e.phase + 1)); }
    await N.wait(120);
  }
  if (fini === 'ok') { const q = R.etapes[R.etapes.length - 1]; if (q) q.s = Math.round((await ev(() => BetonUI.state().t)) - tE); await ev(() => { H.on = false; H.lacher(); }); await N.wait(350); await photo('réussite'); const f = await attendre(p, () => !!document.querySelector('#tk-next') && !document.querySelector('#dlg').hidden, 6000); if (f) await dialogue('fin'); else R.ko.push('pas d’épilogue'); await N.wait(500); const z = await ev(() => H.etat()); if (z.fin) { await photo('écran de fin'); await p.click('#fin-ok'); } else if (z.bilan) await photo('bilan'); else R.ko.push('pas de fiche de fin'); }
  else if (!R.ko.length) { R.ko.push('bloquée à l’étape ' + (i + 1) + ' : ' + JSON.stringify(e)); await photo('blocage'); }
  if (has('trace')) R.notes.push(...await ev(() => TRACE.splice(0))); R.notes.push(...await ev(() => H.notes)); R.sauts = await ev(() => H.sauts); R.chocs = await ev(() => H.m.chocs || 0); R.err = [...new Set(p.erreurs)].slice(0, 4); if (R.err.length) R.ko.push('erreurs JavaScript'); R.reel = Math.round((Date.now() - T0) / 1000); return R;
}
async function planche(br, R, dossier) { // toutes les vignettes d'une mission sur une image
  if (!R.photos.length) return; const p = await br.newPage(), col = MOB ? 8 : 4, w = MOB ? 190 : 392; await p.setViewport({ width: col * (w + 4), height: 600 });
  await p.setContent('<body style="margin:0;background:#111;color:#fff;font:700 13px sans-serif;display:grid;grid-template-columns:repeat(' + col + ',' + w + 'px);gap:4px">' + R.photos.map((q) => '<div style="position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,' + q[1] + '"><b style="position:absolute;right:2px;bottom:2px;background:#000c;padding:1px 5px">' + q[0] + '</b></div>').join('') + '</body>'); const f = path.join(dossier, R.id + (R.app ? '-' + R.app : '') + (MOB ? '-mobile' : '') + (has('echec') ? '-echec' : '') + '.jpg'); await p.screenshot({ path: f, type: 'jpeg', quality: 78, fullPage: true }); await p.close(); return f;
}
(async () => {
  const s = await N.serve(), br = await N.launch(), d = has('photos') && path.resolve(arg('photos')); if (d) fs.mkdirSync(d, { recursive: true }); let ko = 0;
  try {
    const p = await br.newPage(); if (MOB) await N.phone(p, {}); else { await p.setViewport({ width: 1120, height: 630 }); p.erreurs = []; p.on('pageerror', (e) => p.erreurs.push(String(e.stack || e).slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|net::ERR|404/.test(m.text())) p.erreurs.push(m.text().slice(0, 400)); }); }
    await p.goto(s.url + 'gtc/index.html?gfx=' + arg('gfx', 'bas') + '&dev=jeu' + (MOB ? '-touch' : ''), { waitUntil: 'load' }); await p.waitForFunction(() => GTC3D.pret && BetonUI.mode() === 'game', { timeout: 60000 }); await p.evaluate(robot); if (has('trace')) await p.evaluate(() => { window.TRACE = []; });
    for (const id of LISTE) {
      let R; try { R = await mission(p, id, !!d); } catch (e) { R = { id, ko: ['robot : ' + (e.stack || e)], notes: [], etapes: [], photos: [] }; } if (R.ko.length) ko++;
      console.log((R.ko.length ? 'ÉCHEC ' : '  ok  ') + id + (R.app ? ' (' + R.app + ')' : '') + ' « ' + R.n + ' » · ' + (R.t || '?') + ' s de jeu, ' + R.reel + ' s réelles, trajets coupés ' + Math.round((R.sauts || 0) / 10) + ' m · gain ' + R.gain + ' · ' + R.xp + ' XP' + (R.reprise ? ' · reprise ' + R.reprise : ''));
      if (has('photos') || has('detail') || R.ko.length) R.etapes.forEach((e) => console.log('        ' + (e.i + 1) + ' ' + e.k + ' ' + (e.s == null ? '' : e.s + ' s') + ' · ' + e.ban + (e.r ? ' · ' + JSON.stringify(e.r) : '')));
      R.ko.concat(R.notes, R.err || []).forEach((x) => console.log('        - ' + x)); if (d) await planche(br, R, d); if (R.photos) R.photos.length = 0;
    }
  } finally { await br.close(); s.close(); }
  process.exit(ko ? 1 : 0);
})();
