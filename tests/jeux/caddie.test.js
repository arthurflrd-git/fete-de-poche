#!/usr/bin/env node
/* Tests des règles de Caddie Derby : circuits, conduite, bonus, événements, manches, points, messages invalides, absences. */
'use strict';
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['caddie']);
const C = ctx.CaddieCore, G = Core.games.caddie, K = C.K, I = C.I;
const ok = (n) => console.log('  ✓ ' + n);
const must = (c, m) => { if (!c) throw new Error(m); };
const near = (a, b, e, m) => must(Math.abs(a - b) <= e, m + ' : ' + a + ' au lieu de ' + b);
const J = (n, bot) => Array.from({ length: n }, (_, i) => ({ pid: i ? 'p' + i : 'h', name: 'J' + i, bot: !!bot }));
const tick = (st, n, f) => { let r = null; for (let i = 0; i < n && !r; i++) { if (f) f(st); r = G.hostTick(st, 0.05); } return r; };
const bots = (lv) => (st) => st.carts.forEach((c) => { const m = G.bot(G.snapshot(st, c.pid), c.pid, lv || 'normal'); if (m) G.hostInput(st, c.pid, m); });
const run = (n, o) => { const st = G.hostInit(J(n), o || { circuit: 'supermarche' }); while (st.ph !== 'run') G.hostTick(st, 0.05); return st; };
const quiet = (st) => { st.ents = []; st.arts = []; st.micT = 999; st.artT = -999; return st; };
// pose un caddie sur la piste, à l'arrêt ou lancé
const put = (st, c, s, lat, v) => { const q = C.pos(st.track, s, lat || 0); Object.assign(c, { x: q.x, z: q.z, y: q.y, h: q.h, vx: Math.sin(q.h) * (v || 0), vz: Math.cos(q.h) * (v || 0), vy: 0, w: 0, path: 0, i: q.i, s: ((s % st.track.L) + st.track.L) % st.track.L, lat: lat || 0, air: false, sp: 0, sl: 0, inv: 0, dep: 0, bo: 0, dd: 0, dc: 0, stk: 0, bang: 0 }); c.sref = c.s; return c; };
const has = (st, k, pid) => st.ev.some((e) => e[1] === k && (pid === undefined || e[2] === pid));

/* ---- circuits ---- */
C.IDS.forEach((id) => [0, 1].forEach((mir) => {
  const T = C.track(id, mir); must(T.L > 330 && T.L < 430, id + ' : longueur ' + T.L);
  let min = 1e9; for (let i = 0; i < T.n; i += 2) for (let j = i + 20; j < T.n; j += 2) if (T.n - (j - i) >= 20) min = Math.min(min, Math.hypot(T.p[i].x - T.p[j].x, T.p[i].z - T.p[j].z));
  must(min > 2 * T.hw + 3.5, id + ' : deux allées se touchent (' + min.toFixed(1) + ')');
  T.boites.forEach((b) => must(Math.abs(b.lat) < T.hw - 1, id + ' : carton hors piste')); must(T.boites.length === 12, id + ' : 12 cartons');
  must(T.racc.length === 1 && T.racc[0].gain > T.racc[0].L + 10, id + ' : le raccourci doit faire gagner');
  for (let i = 0; i < 8; i++) { const k = C.newKart(T, i); C.locate(T, k, K.R); must(Math.abs(k.lat) < T.hw - 1, id + ' : place de départ ' + i); }
}));
ok('5 magasins et leurs miroirs : couloirs séparés, 8 départs, 12 cartons surprise, un raccourci utile');
{ const a = C.track('jouets', 0), b = C.track('jouets', 1); near(a.p[50].x, -b.p[50].x, 1e-6, 'miroir'); near(a.L, b.L, 1e-6, 'longueur du miroir'); near(a.zones[0].l0, -b.zones[0].l1, 1e-6, 'zones du miroir'); ok('manche en miroir : même circuit inversé, obstacles compris'); }

/* ---- chaque obstacle laisse un passage ---- */
C.IDS.forEach((id) => { const T = C.track(id, 0), o = []; T.obs.filter((x) => !x.path && !x.mov && x.k !== 'porte').forEach((x) => { const L = x.lat - x.r - (-T.hw), R = T.hw - (x.lat + x.r); must(Math.max(L, R) > 2 * K.R + 0.4, id + ' : obstacle ' + x.v + ' infranchissable'); }); T.obs.filter((x) => x.k === 'porte').forEach((x) => { let open = 0; for (let t = 0; t < x.per; t += 0.05) if (C.doorOpen(x, t) > 0.5) open += 0.05; must(open > 1.5, id + ' : porte presque toujours fermée'); C.obsAt(T, x, 0.3, o); must(o.length > 2, 'porte fermée = obstacle'); }); });
ok('tous les obstacles se contournent, portes et presses s’ouvrent assez longtemps');

/* ---- un joueur qui ne touche à rien finit quand même ses tours, partout ---- */
C.IDS.forEach((id) => { const T = C.track(id, 0), k = C.newKart(T, 0); let prog = k.s - T.L, t = 0; while (prog < T.L * 3 && t < 400) { const s = k.s; C.step(T, k, 0, 0, 1 / 60); prog += C.dS(T, s, k.s); t += 1 / 60; } must(t < 140, id + ' : sans toucher, 3 tours en ' + t.toFixed(0) + ' s'); });
ok('sans toucher l’écran, le caddie finit ses 3 tours dans les 5 magasins (personne ne reste coincé)');
{ // pouce bloqué à fond d'un côté, bouton maintenu : la piste avance quand même
  C.IDS.forEach((id) => [-1, 1].forEach((d) => { const T = C.track(id, 0), k = C.newKart(T, 0); let prog = 0; for (let i = 0; i < 60 * 60; i++) { const s = k.s; C.step(T, k, d, i % 200 < 100 ? 1 : 0, 1 / 60); prog += C.dS(T, s, k.s); must(isFinite(k.x + k.z + k.y + k.h), 'valeur folle'); } must(prog > 40, id + ' : bloqué contre un rayon (' + prog.toFixed(0) + ' m)'); }));
  ok('pouce coincé à gauche ou à droite pendant une minute : le caddie avance toujours');
}

/* ---- conduite ---- */
{ const T = C.track('entrepot', 0), k = C.newKart(T, 0); for (let i = 0; i < 180; i++) C.step(T, k, 0, 0, 1 / 60); const v = Math.hypot(k.vx, k.vz); must(v > 14 && v <= K.MAXS + 0.1, 'vitesse de croisière ' + v);
  const h = k.h; for (let i = 0; i < 20; i++) C.step(T, k, 1, 0, 1 / 60); must(C.wrapA(k.h - h) < -0.2, 'droite = droite'); ok('accélération automatique jusqu’à ' + v.toFixed(1) + ' m/s, direction du bon côté'); }
{ const T = C.track('entrepot', 0), k = C.newKart(T, 0), q = C.pos(T, 5, 0); Object.assign(k, { x: q.x, z: q.z, i: q.i, h: q.h, vx: Math.sin(q.h) * 16, vz: Math.cos(q.h) * 16 });
  C.step(T, k, 0.9, 1, 1 / 60); must(k.air, 'petit saut à l’appui'); let lv = 0; for (let i = 0; i < 75 && lv < 1; i++) { C.step(T, k, i < 25 ? 0.5 : -1, 1, 1 / 60); lv = Math.max(lv, C.level(k.dc)); } must(k.dd !== 0 && lv >= 1, 'dérapage chargé, niveau ' + lv); C.step(T, k, 0, 0, 1 / 60); must(k.dd === 0 && k.bo > 0.5 && k.pop >= 1, 'boost au relâchement'); ok('« Dérape » : saut, dérapage, charge puis boost au relâchement'); }
{ const T = C.track('entrepot', 0), t = T.trous[0], go = (v) => { const k = C.newKart(T, 0), s = t.s - 9, q = C.pos(T, s, 0); Object.assign(k, { x: q.x, z: q.z, i: q.i, s, h: q.h, vx: Math.sin(q.h) * v, vz: Math.cos(q.h) * v }); let p = 0; for (let i = 0; i < 180 && p < 22; i++) { const s0 = k.s; C.step(T, k, 0, 0, 1 / 60); p += C.dS(T, s0, k.s); if (k.fell) return k; } return k; };
  must(!go(16).fell, 'à vitesse normale on franchit le trou'); const k = go(0.5); if (k.fell) must(C.dS(T, t.s + t.len, k.s) > 0, 'reposé après le trou'); else must(k.y > -1, 'franchi'); const T2 = C.track('parking', 0), P = T2.racc[0], z = C.newKart(T2, 0), q = C.pos(P, P.trous[0].s + 1, 0); Object.assign(z, { x: q.x, z: q.z, y: 0, path: 1, i: Math.round(P.sa / T2.ds), s: P.sa, rs: P.trous[0].s + 1, vx: 0, vz: 0, air: true }); for (let i = 0; i < 90 && !z.fell; i++) C.step(T2, z, 0, 0, 1 / 60); must(z.fell === 1 && z.path === 0 && z.dep > 0, 'saut raté : reposé sur la piste'); ok('trous : franchis à vitesse normale, sinon la grue repose le caddie sur la piste'); }
{ // chaque raccourci se prend et fait avancer
  C.IDS.forEach((id) => { const T = C.track(id, 0), P = T.racc[0], k = C.newKart(T, 0), e = P.trous.length ? 1 : T.hw + 3 /* avec un saut, on prend l'élan depuis l'allée */, q = C.pos(P, e, 0); Object.assign(k, { x: q.x, z: q.z, y: q.y, path: e > 1 ? 1 : 0, rs: e, i: Math.round(P.sa / T.ds) % T.n, s: P.sa, h: q.h, vx: Math.sin(q.h) * 18, vz: Math.cos(q.h) * 18 }); let p = 0, inn = false; for (let i = 0; i < 240 && p < P.gain - 1; i++) { const s = k.s; C.step(T, k, 0, 0, 1 / 60); p += C.dS(T, s, k.s); inn = inn || k.path === 1; } must(inn && !k.fell && p > P.gain * 0.6, id + ' : raccourci ' + p.toFixed(0) + '/' + P.gain.toFixed(0) + (k.fell ? ' tombé' : '')); });
  ok('les 5 raccourcis se traversent et comptent dans la progression');
}
{ const T = C.track('galerie', 0); must(Math.max(...T.p.map((p) => p.y)) === 4 && T.p[0].y === 0, 'mezzanine'); const z = T.zones.filter((q) => q.k === 'tapis'); must(z.some((q) => q.v > 0) && z.some((q) => q.v < 0), 'escalators'); const a = [z.find((q) => q.v > 0), z.find((q) => q.v < 0)].map((q) => { const k = C.newKart(T, 0), p = C.pos(T, q.s + 1, (q.l0 + q.l1) / 2); Object.assign(k, { x: p.x, z: p.z, y: p.y, i: p.i, s: q.s + 1, h: p.h, lat: (q.l0 + q.l1) / 2, vx: Math.sin(p.h) * 14, vz: Math.cos(p.h) * 14 }); const s = k.s; for (let i = 0; i < 40; i++) C.step(T, k, 0, 0, 1 / 60); return C.dS(T, s, k.s); }); must(a[0] > a[1] + 3, 'escalator dans le bon sens plus rapide ' + a); ok('galerie : mezzanine et escalators (dans le bon sens on gagne, à contresens on perd)'); }

/* ---- départ, minuteurs, tours, arrivée ---- */
{ const st = G.hostInit(J(3), { circuit: 'jouets' }); must(st.ph === 'pres', 'présentation'); let t = 0; while (st.ph === 'pres') { G.hostTick(st, 0.05); t += 0.05; } near(t, K.PRES_S, 0.11, 'présentation'); const x = st.carts[0].x; G.hostInput(st, 'h', { t: 'mv', x: 1, z: 0 }); while (t < K.PRES_S + K.CD_S - 0.4) { G.hostTick(st, 0.05); t += 0.05; } must(st.carts[0].x === x, 'personne ne part avant'); G.hostInput(st, 'h', { t: 'bt', id: 'saut', d: 1 }); while (st.ph === 'cd') G.hostTick(st, 0.05); must(st.carts.find((c) => c.pid === 'h').bo > 0.9 && !st.carts.find((c) => c.pid === 'p1').bo, 'départ canon'); ok('présentation, compte à rebours, départ canon pour un appui au bon moment'); }
{ const st = G.hostInit(J(2), { circuit: 'jouets' }); while (st.ph !== 'cd') G.hostTick(st, 0.05); G.hostInput(st, 'h', { t: 'bt', id: 'saut', d: 1 }); while (st.ph === 'cd') G.hostTick(st, 0.05); must(!st.carts.find((c) => c.pid === 'h').bo, 'appui trop tôt'); ok('appui trop tôt au départ : pas de boost'); }
{ const st = quiet(run(2)), T = st.track, a = st.carts[0], b = st.carts[1]; put(st, a, T.L - 2, 0, 16); a.prog = -2; tick(st, 6); must(a.lap === 1, 'passer la ligne au départ = tour 1'); put(st, a, T.L - 2, 0, 16); a.prog = T.L - 2; tick(st, 6); must(a.lap === 2 && has(st, 'tour', a.pid), 'tour 2');
  put(st, a, T.L - 2, 0, 16); a.prog = 3 * T.L - 2; put(st, b, 60, 0, 0); b.prog = T.L; tick(st, 6); must(a.fin > 0 && st.first && has(st, 'fini', a.pid), 'arrivée'); must(st.mic && st.mic.k === 'ferme', 'annonce de fermeture'); let t = 0; while (st.ph === 'run') { G.hostTick(st, 0.05); t += 0.05; } must(t <= K.CLOSE_S + 0.1, 'fin au plus ' + K.CLOSE_S + ' s après, ici ' + t); must(st.res[0][0] === a.pid && st.res[1][2] === 0, 'classement'); ok('tours comptés, arrivée, magasin fermé au plus ' + K.CLOSE_S + ' s après le premier'); }
{ const st = G.hostInit([{ pid: 'h' }, { pid: 'b1', bot: true }, { pid: 'b2', bot: true }], { circuit: 'jouets' }); while (st.ph !== 'run') G.hostTick(st, 0.05); const h = st.carts.find((c) => c.pid === 'h'); put(st, h, st.track.L - 2, 0, 16); h.prog = 3 * st.track.L - 2; let t = 0; while (st.ph === 'run') { G.hostTick(st, 0.05); t += 0.05; } must(t < 3.6, 'on n’attend pas les robots : ' + t); ok('quand tous les humains sont arrivés, on n’attend pas les robots'); }
{ const st = quiet(run(2)); st.carts.forEach((c) => { c.prog = 0; }); st.rt = K.MAX_RUN - 0.2; tick(st, 8); must(st.ph === 'res', 'limite de temps'); ok('limite absolue d’une manche : ' + K.MAX_RUN + ' s'); }

/* ---- points, panier plein, égalités, manches ---- */
{ const st = quiet(run(4, { circuit: 'jouets', manches: '2' })); st.carts.forEach((c, i) => { c.fin = 50 + i; c.arts = [3, 9, 9, 0][i]; c.prog = 1; }); st.first = 50; const id = st.carts.map((c) => c.pid); G.hostTick(st, 0.05); must(st.ph === 'res', 'tous arrivés = fin'); must(JSON.stringify(st.res.map((r) => [r[0], r[4], r[5], r[6]])) === JSON.stringify([[id[0], 10, 0, 10], [id[1], 8, 2, 10], [id[2], 6, 2, 8], [id[3], 5, 0, 5]]), JSON.stringify(st.res)); ok('points exacts : 10, 8, 6, 5 et +2 aux paniers les plus pleins (égalité comprise)');
  let t = 0; while (st.ph === 'res') { must(!G.hostTick(st, 0.05), 'pas fini'); t += 0.05; } near(t, K.RES_S, 0.11, 'ticket de manche'); must(st.man === 1 && st.ph === 'pres' && st.track.mir, 'manche 2 en miroir'); must(st.carts.reduce((a, c) => (c.s > a.s ? c : a)).tot === 5, 'le dernier part devant'); st.carts.forEach((c) => must(c.arts === 5 && !c.fin && c.lap === 1 && c.item === '', 'remise à zéro'));
  while (st.ph !== 'run') G.hostTick(st, 0.05); quiet(st); st.carts.forEach((c) => { const k = id.indexOf(c.pid); c.fin = 60 - k; c.arts = 0; }); st.first = 57; const tot = {}; st.carts.forEach((c) => { tot[c.pid] = c.tot; }); G.hostTick(st, 0.05); must(st.res[0][0] === id[3] && st.res[0][4] === 20 && st.res[0][5] === 0 && st.res[0][6] === 25, 'points doublés'); const r = tick(st, 200); must(r && r.ranks, 'résultat'); must(r.ranks[id[3]] === 0 && r.ranks[id[2]] === 1 && Object.keys(r.ranks).length === 4, JSON.stringify(r.ranks)); must(G.hostTick(st, 0.05) === null && G.snapshot(st, 'h').p === 'fin', 'résultat rendu une seule fois'); ok('2e manche : points doublés, cumul, dernier devant sur la grille, résultat unique'); }
{ const st = run(3); st.carts[0].tot = 12; st.carts[0].last = 2; st.carts[1].tot = 12; st.carts[1].last = 0; st.carts[2].tot = 3; const r = C.finalRanks(st); must(r[st.carts[1].pid] === 0 && r[st.carts[0].pid] === 1, 'égalité départagée par la dernière manche'); ok('égalité au total : la dernière manche départage'); }
['1', '2', '3'].forEach((m) => { const st = G.hostInit(J(2), { manches: m }); must(st.list.length === +m, 'manches ' + m); must(new Set(st.list.map((l) => l[0])).size === +m, 'magasins tous différents au hasard'); }); must(G.hostInit(J(2), { circuit: 'nawak', manches: 'x' }).list.length === 3, 'options inconnues'); ok('1, 2 ou 3 manches ; au hasard, jamais deux fois le même magasin');

/* ---- bonus ---- */
{ const st = quiet(run(3)), T = st.track, [a, b, c] = st.carts; const reset = () => { quiet(st); put(st, a, 40, -2, 14); a.prog = 40; put(st, b, 52, -2, 14); b.prog = 52; put(st, c, 75, 2, 14); c.prog = 75; [a, b, c].forEach((q) => { q.shd = 0; q.lent = 0; q.far = -5; q.bag = 0; q.item = ''; q.rl = 0; q.arts = 8; }); G.hostTick(st, 0.05); }, use = (k, it) => { k.item = it; G.hostInput(st, k.pid, { t: 'bt', id: 'obj', d: 1 }); };
  reset(); use(a, 'soda'); must(a.bo > 2 && a.item === '', 'soda');
  reset(); put(st, a, 200, 0, 0); use(b, 'savon'); tick(st, 24); must(st.ents.filter((e) => e.k === 'savon').length === 4, 'savon : 4 flaques'); const f = st.ents.find((e) => e.k === 'savon'); f.arm = 0; put(st, a, 40, 0, 0); a.x = f.x; a.z = f.z; a.i = Math.round(b.s / T.ds) - 8; a.s = a.i * T.ds; a.inv = 0; a.y = f.y; C.locate(T, a, K.R); G.hostTick(st, 0.05); must(a.sl > 0 || has(st, 'glisse', a.pid), 'savon : ça glisse');
  reset(); use(a, 'pasteque'); tick(st, 40); must(has(st, 'choc', b.pid) && b.arts < 8, 'pastèque : touche celui de devant, qui perd des articles'); must(!has(st, 'choc', a.pid), 'pas de tir contre soi');
  reset(); use(a, 'promo'); must(b.lent > 2 && c.lent > 2 && a.lent <= 0, 'étiquette : ceux de devant sont ralentis');
  reset(); use(b, 'carton'); must(b.shd > 10, 'carton'); use(a, 'promo'); must(b.shd === 0 && !(b.lent > 0) && has(st, 'bloque', b.pid), 'le carton bloque un coup');
  reset(); use(a, 'baguette'); put(st, b, 41.5, -0.5, 14); b.prog = 41.5; b.inv = 0; tick(st, 3); must(b.sp > 0 && a.sp <= 0, 'baguette');
  reset(); use(b, 'farine'); const n = st.ents.filter((e) => e.k === 'farine'); must(n.length === 2, 'farine'); n[0].arm = 0; put(st, a, 40, 0, 0); a.x = n[0].x; a.z = n[0].z; a.y = n[0].y; a.i = Math.max(0, Math.round((b.s - 4) / T.ds)); C.locate(T, a, K.R); tick(st, 1); must(a.far > 2, 'écran blanc'); must(b.far <= 0, 'pas pour celui qui la lâche');
  reset(); const pa = a.prog, pb = b.prog, xb = b.x; use(a, 'echange'); near(a.prog, pb, 0.01, 'échange'); near(b.prog, pa, 0.01, 'échange'); near(a.x, xb, 0.01, 'échange de place'); ok('les 8 bonus font ce qu’ils annoncent (soda, savon, pastèque, étiquette, carton, baguette, farine, échange)');
  reset(); use(c, 'echange'); must(c.bo > 1, 'échange en tête = petit boost'); use(c, 'promo'); must(c.item === '', 'jamais de bonus inutile'); ok('un bonus sans cible se transforme en boost : aucun bouton perdu'); }
{ const cnt = (r) => { const o = {}; for (let i = 0; i < 6000; i++) { const k = C.pick(r, 8, i / 6000); o[k] = (o[k] || 0) + 1; } return o; }, a = cnt(0), z = cnt(7); must(!a.echange && !a.promo && z.echange > 300 && z.soda > a.soda * 3 && a.savon > z.savon * 2, JSON.stringify([a, z])); for (const n of [2, 3, 8]) for (let r = 0; r < n; r++) must(C.ITEMS.includes(C.pick(r, n)), 'tirage'); ok('tirage équilibré : la tête reçoit de quoi se défendre, les derniers de quoi revenir'); }
{ const st = quiet(run(2)), a = st.carts[0], b = st.carts[1], B = st.track.boites[1]; put(st, b, 200, 0, 0); put(st, a, B.s, B.lat, 0); tick(st, 1); must(st.boites[1] > 0 && a.rl > 0, 'carton pris'); tick(st, 22); must(C.ITEMS.includes(a.item), 'bonus reçu'); must(tick(st, 60) === null && st.boites[1] <= 0, 'le carton revient'); ok('carton surprise : roulette, bonus, retour du carton'); }

/* ---- chocs, articles, obstacles ---- */
{ const st = quiet(run(2)), [a, b] = st.carts; put(st, a, 45, 0, 20); put(st, b, 47.2, 0, 4); a.arts = b.arts = 10; const v = Math.hypot(b.vx, b.vz); tick(st, 4); must(Math.hypot(b.vx, b.vz) > v + 4 && has(st, 'pousse'), 'bousculade'); ok('collision entre caddies : celui de devant est poussé'); }
{ const st = quiet(run(2)), a = st.carts[0]; put(st, st.carts[1], 200, 0, 0); const sum = () => a.arts + st.arts.length; a.arts = 10; put(st, a, 45, 3.5, 0); a.vx = C.pos(st.track, 45, 0).h && st.track.p[45].nx * 16; a.vz = st.track.p[45].nz * 16; tick(st, 2); must(a.arts < 10 && sum() === 10, 'les articles tombés sont au sol : ' + a.arts + ' + ' + st.arts.length); must(has(st, 'boum', a.pid), 'choc'); const art = st.arts[0]; art.a = 0; st.arts = [art]; const m = a.arts; put(st, a, 45, 0, 0); a.x = art.x; a.z = art.z; C.locate(st.track, a, K.R); tick(st, 1); must(a.arts === m + 1 && !st.arts.length, 'ramassé'); ok('taper un rayon fait tomber des articles, on peut les ramasser'); }
C.IDS.forEach((id) => {
  const st = quiet(run(2, { circuit: id })), T = st.track, a = st.carts[0], dead = []; put(st, st.carts[1], 200, 0, 0);
  T.obs.forEach((o, j) => {
    // on cherche un instant où l'obstacle est sur la piste, puis on fonce dedans
    let t = 0, c = null; const P = o.path ? T.racc[o.path - 1] : T, hw = P.hw - 1; for (; t < 30 && !c; t += 0.05) { const l = C.obsAt(T, o, t, []).filter((q) => { const n = C.near(P, 0, 9999, q[0], q[1], {}); return Math.abs(n.lat) < (o.balaye ? 1.5 : hw); }); if (l.length) c = l[Math.floor(l.length / 2)].slice(); }
    must(c, id + ' : ' + o.v + ' jamais sur la piste');
    const n = C.near(P, 0, 9999, c[0], c[1], {}), q = C.pos(P, n.s, 0), d = c[2] + K.R * 0.85 + 0.1;
    quiet(st); st.broken[j] = 0; st.ev = []; st.rt = t - 0.05; Object.assign(a, { x: c[0] - Math.sin(q.h) * d, z: c[1] - Math.cos(q.h) * d, h: q.h, vx: Math.sin(q.h) * 16, vz: Math.cos(q.h) * 16, vy: 0, path: o.path || 0, rs: o.path ? n.s - d : 0, i: o.path ? Math.round(P.sa / T.ds) % T.n : n.i, inv: 0, sp: 0, dep: 0, shd: 0, bo: 0, dd: 0, sl: 0, air: false, safe: 0, stk: 0, is: 0, id: 0 });
    C.locate(T, a, K.R); a.y = C.ground(T, a); a.sref = a.s; const bn = a.bangN; tick(st, 3);
    if (!(has(st, 'casse') || has(st, 'choc') || has(st, 'boing') || has(st, 'pardon') || has(st, 'boum') || a.bangN > bn)) dead.push(o.v);
  });
  must(!dead.length, id + ' : obstacles sans effet : ' + dead);
});
ok('dans chaque magasin, tous les obstacles réagissent quand on fonce dedans');

/* ---- événements au micro ---- */
C.EVTS.forEach((k) => C.IDS.forEach((id) => { const st = quiet(run(4, { circuit: id })); C.startEvent(st, k); must(st.mic && st.mic.k === k && C.micText(k, st.mic.al, id).length > 8, 'annonce ' + k); if (k === 'panne') must(st.off > 5, 'panne'); else if (k === 'gratuit') must(st.arts.length === 12, 'articles gratuits'); else must(st.ents.length > 0, k + ' : rien'); const f = bots('normal'); for (let i = 0; i < 260; i++) { f(st); G.hostTick(st, 0.05); st.carts.forEach((c) => must(isFinite(c.x + c.z + c.prog), k)); } must(st.off <= 0 && !st.ents.some((e) => e.k === 'palette' && e.life > 5), k + ' : se termine'); }));
ok('7 événements annoncés, joués dans les 5 magasins, tous finissent');
{ const st = quiet(run(2)), a = st.carts[0]; a.arts = 3; C.startEvent(st, 'poulet'); const e = st.ents[0]; e.s = 60; e.lat = 0; put(st, a, 60, 0, 14); tick(st, 1); must(a.arts === 8 && a.bo > 1, 'poulet : +5 articles et un boost'); ok('attraper le poulet : +5 articles et un boost'); }
{ const st = run(2, { circuit: 'jouets', micro: 'fou' }), s2 = run(2, { circuit: 'jouets' }); st.micT = s2.micT = 0; tick(st, 1); tick(s2, 1); must(st.micT < 10 && s2.micT > 11, 'fréquence des annonces'); ok('option « Sans arrêt » : deux fois plus d’annonces'); }

/* ---- messages invalides, doublons, simultanés, hors phase ---- */
{ const st = quiet(run(2)), a = st.carts[0], bad = [null, undefined, 5, 'x', {}, { t: 'mv', x: NaN }, { t: 'mv', x: 'a' }, { t: 'mv', x: 1e9 }, { t: 'in', s: {}, d: 'oui' }, { t: 'bt' }, { t: 'bt', id: 'obj', d: 1 }, { t: 'bt', id: 'zzz', d: 1 }, { t: 'mv', x: Infinity }]; bad.forEach((m) => { G.hostInput(st, a.pid, m); G.hostInput(st, 'inconnu', m); must(a.is >= -1 && a.is <= 1, 'direction bornée'); }); tick(st, 5); must(isFinite(a.x), 'état sain'); ok('messages invalides ou d’inconnus ignorés'); }
{ const st = quiet(run(2)), [a, b] = st.carts; a.item = 'farine'; b.item = 'farine'; [a, a, b, b].forEach((c) => G.hostInput(st, c.pid, { t: 'bt', id: 'obj', d: 1 })); must(st.ents.length === 4, 'un seul usage par joueur même en double appui'); a.item = 'soda'; a.fin = 1; G.hostInput(st, a.pid, { t: 'bt', id: 'obj', d: 1 }); must(a.item === 'soda', 'trop tard'); const s3 = G.hostInit(J(2), {}); s3.carts[0].item = 'soda'; G.hostInput(s3, s3.carts[0].pid, { t: 'bt', id: 'obj', d: 1 }); must(s3.carts[0].item === 'soda', 'avant le départ'); ok('double appui, actions simultanées, appuis hors course : un seul effet'); }

/* ---- départs, absences ---- */
{ const st = run(4), f = bots(); tick(st, 60, f); const x = st.carts[1].pid; G.hostLeave(st, x); must(st.carts.length === 3, 'retiré'); const r = tick(st, 9000, f); must(r && !(x in r.ranks) && Object.keys(r.ranks).length === 3, 'partie finie sans lui'); ok('un joueur quitte la course : elle continue et se termine'); }
{ const st = run(2), f = bots(); G.hostLeave(st, 'p1'); const r = tick(st, 9000, f); must(r && r.ranks.h === 0, 'seul'); const s2 = run(2); G.hostLeave(s2, 'h'); G.hostLeave(s2, 'p1'); must(G.hostTick(s2, 0.05), 'plus personne'); ok('il ne reste qu’une personne (ou plus personne) : fin propre'); }
{ const st = run(2), a = st.carts[0]; G.hostInput(st, a.pid, { t: 'in', s: 1, d: 1 }); G.hostConn(st, a.pid, false); must(a.is === 0 && a.id === 0, 'commandes relâchées'); G.hostConn(st, a.pid, true); G.hostInput(st, a.pid, { t: 'mv', x: -0.5 }); must(a.is === -0.5, 'reprise'); ok('coupure réseau : commandes relâchées, reprise au retour'); }

/* ---- snapshots, durée, robots ---- */
{ let max = 0; const st = run(8, { circuit: 'galerie', micro: 'fou' }), f = bots('fort'); while (st.ph === 'run') { f(st); G.hostTick(st, 0.05); if (st.tick % 5 === 0) { const s = G.snapshot(st, 'h'); max = Math.max(max, JSON.stringify(s).length); must(s.C.length === 8 && s.C.every((c) => c.length === 25), 'format'); } } must(max < 4000, 'snapshot de ' + max + ' octets'); ok('snapshot à 8 joueurs : ' + max + ' octets au plus'); }
{ const d = {}; [2, 3, 4, 8].forEach((n) => { d[n] = []; C.IDS.forEach((id, k) => { if ((k + n) % 2 && n !== 4) return; const st = G.hostInit(J(n, 1), { circuit: id }), f = bots('normal'); let t = 0, r = null; while (!r && t < 500) { f(st); r = G.hostTick(st, 0.05); t += 0.05; } must(r && Object.keys(r.ranks).length === n, id + ' à ' + n); must(t > 180 && t < 300, id + ' à ' + n + ' : ' + t.toFixed(0) + ' s'); d[n].push(t); }); }); ok('parties complètes à 2, 3, 4 et 8 : ' + Object.keys(d).map((n) => n + ' j. ' + Math.round(d[n].reduce((a, b) => a + b) / d[n].length) + ' s').join(', ')); }
{ let f = 0, z = 0; for (let k = 0; k < 6; k++) { const st = G.hostInit(J(4, 1), { circuit: C.IDS[k % 5], manches: '1' }), lv = ['fort', 'facile', 'normal', 'normal']; let r = null; while (!r) { st.carts.forEach((c) => { const m = G.bot(G.snapshot(st, c.pid), c.pid, lv[['h', 'p1', 'p2', 'p3'].indexOf(c.pid)]); if (m) G.hostInput(st, c.pid, m); }); r = G.hostTick(st, 0.05); } f += r.ranks.h; z += r.ranks.p1; } must(f < z, 'fort ' + f + ' / facile ' + z); ok('robots : « fort » devant « facile »'); }
simulate(Core, errors, { n: 5, start: { mode: 'single', gid: 'caddie' }, offAt: 20, backAt: 10 });
must(!errors.length, errors.join(' | '));
ok('partie complète par le cœur avec coupure et retour, sans erreur');
console.log('Caddie Derby : tout est bon.');
