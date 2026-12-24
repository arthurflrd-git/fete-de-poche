#!/usr/bin/env node
/* Opération Minuit — énigmes, répartition, secrets, missions. node tests/jeux/minuit.test.js */
'use strict';
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['minuit']);
const G = Core.games.minuit, K = ctx.MinuitCore, D = ctx.MinuitData, KINDS = Object.keys(K.P);
let sd = 20261224; Math.random = () => { sd = (sd + 0x6D2B79F5) >>> 0; let t = Math.imul(sd ^ (sd >>> 15), sd | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let n = 0; const ok = (c, t) => { if (!c) { console.error('  ✗ ' + t); process.exit(1); } n++; console.log('  ✓ ' + t); };
const J = JSON.stringify, seq = (k) => Array.from({ length: k }, (_, i) => i);
const P = (k, bot) => seq(k).map((i) => ({ pid: i ? 'p' + i : 'h', name: 'J' + i, bot: !!bot }));
const mk = (k, o, bot) => K.hostInit(P(k, bot), Object.assign({ seed: 7, mission: 'musee' }, o));
const ticks = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = K.hostTick(st, 0.05) || r; return r; };
const snap = (st, p) => JSON.parse(J(K.snapshot(st, p)));
// partie arrêtée dans une salle d'un mécanisme donné
function room(k, players, o, bot) { const st = mk(players, o, bot); st.M = Object.assign({}, st.M, { rooms: st.M.rooms.slice() }); st.M.rooms[0] = [k, 'Essai', 'x']; K._t.startRoom(st); return st; }
const owner = (st, c) => { const H = K.holds(st); return Object.keys(H).find((p) => H[p].c.includes(c)); };
const anyOp = (st) => { const H = K.holds(st); return Object.keys(H).find((p) => H[p].c.length); };
// prochain geste juste, avec son auteur
function next(st) { const H = K.holds(st), S = K.P[st.z.k].solve(st.z, st.z.F)[0]; for (const p in H) { if (!H[p].c.length) continue; const m = K.P[st.z.k].bot(st.z, H[p].c, S, p); if (m) return [p, Object.assign({ t: 'a', i: st.i }, m)]; } return null; }
function play(st, max) { let g = 0; while (st.ph === 'salle' && g++ < (max || 400)) { const q = next(st); if (q) K.hostInput(st, q[0], q[1]); K.hostTick(st, 0.05); if (st.z.k !== 'leviers') st.T += 1; } return st.ph !== 'salle'; }

/* ---- énigmes : solution unique, informations suffisantes, personne seul ---- */
ok(KINDS.length === 15 && KINDS.every((k) => D.KINDS[k] && D.KINDS[k].op && D.KINDS[k].info), '15 mécanismes, chacun avec ses deux consignes');
for (const k of KINDS) {
  let bad = '', tot = 0; const sols = new Set();
  for (let pl = 2; pl <= 8; pl++) for (let d = 0; d <= 3; d++) for (let s = 0; s < 8; s++) {
    const r = K.rng(s * 7919 + pl * 131 + d * 17 + 3), z = K.make(r, k, d, pl), pids = seq(pl).map((i) => 'p' + i), all = K.P[k].solve(z, z.F); tot++; sols.add(J([z.sol, z.F.map((f) => f.tx), z.pub]));
    if (all.length !== 1 || J(all[0]) !== J(z.sol)) bad = 'solution non unique';
    const H = K.deal(r, k, z, pids, s), fr = [].concat(...pids.map((p) => H[p].f)), cs = [].concat(...pids.map((p) => H[p].c));
    if (fr.length !== z.F.length || new Set(fr).size !== fr.length || cs.length !== z.C.length || new Set(cs).size !== cs.length) bad = 'fragment perdu ou en double';
    for (const p of pids) { const h = H[p]; if (!h.f.length && !h.c.length) bad = 'un joueur n’a rien à ' + pl; if (h.c.length === z.C.length && K.P[k].solve(z, h.f.map((i) => z.F[i])).length === 1) bad = 'faisable par un seul téléphone à ' + pl; if (h.f.length && K.P[k].solve(z, z.F.filter((_, i) => !h.f.includes(i))).length === 1) bad = 'indices inutiles à ' + pl; }
  }
  ok(!bad && sols.size > 40, k + ' : ' + tot + ' tirages de 2 à 8 joueurs, solution unique, personne seul, chacun nécessaire' + (bad ? ' (' + bad + ')' : ''));
}
{ let same = true; for (const k of KINDS) if (J(K.make(K.rng(99), k, 1, 4)) !== J(K.make(K.rng(99), k, 1, 4))) same = false; ok(same, 'même graine, même énigme'); }
{ let good = true; for (const L in D.WORDS) for (const w of D.WORDS[L]) if (w.length !== +L || new Set(w).size !== w.length || !/^[A-Z]+$/.test(w)) good = false; ok(good, 'mots de passe : bonne longueur, lettres toutes différentes'); }

/* ---- chaque mécanisme joué ---- */
for (const k of KINDS) { let good = true; for (const pl of [2, 3, 5, 8]) for (let s = 1; s < 5; s++) { const st = room(k, pl, { seed: s * 31, niveau: s % 2 ? 'expert' : 'normal' }); if (!play(st) || st.ph !== 'porte' || st.err || st.bumps) good = false; } ok(good, k + ' : résolu par les gestes justes, sans erreur, à 2, 3, 5 et 8'); }
for (const k of KINDS) {
  const st = room(k, 4, { seed: 5 }), before = J([st.z.s, st.err, st.left]), H = K.holds(st);
  const junk = [null, 5, 'x', {}, { t: 'a' }, { t: 'a', i: 0 }, { t: 'a', i: 3, go: 1 }, { t: 'a', i: 0, c: -1, v: 0 }, { t: 'a', i: 0, c: 99, v: 1 }, { t: 'a', i: 0, c: 'zz', v: 1 }, { t: 'a', i: 0, c: 0, v: 1e9 }, { t: 'a', i: 0, c: 0, v: 1.5 }, { t: 'a', i: 0, c: NaN, v: NaN }, { t: 'a', i: 0, c: {}, v: [] }, { t: 'a', i: 0, c: '__proto__' }];
  const seqLike = ['symboles', 'musique', 'chiffre', 'fioles', 'miroirs'].includes(k); // pour eux { c: 0 } est un vrai geste
  for (const p of st.pids) for (const m of junk) if (!(seqLike && m && m.c === 0)) K.hostInput(st, p, m); K.hostInput(st, 'inconnu', { t: 'a', i: 0, go: 1 });
  // qui n'a pas la commande ne peut pas l'utiliser
  for (const c of st.z.C) for (const p of st.pids) if (!H[p].c.includes(c)) K.hostInput(st, p, { t: 'a', i: 0, c: k === 'mosaique' ? 'ABCD'.indexOf(c) : c, v: 1, d: 1 });
  for (const p of st.pids) if (!H[p].c.length) { K.hostInput(st, p, { t: 'a', i: 0, go: 1 }); K.hostInput(st, p, { t: 'a', i: 0, z: 1 }); K.hostInput(st, p, { t: 'a', i: 0, h: 1 }); }
  ok(J([st.z.s, st.err, st.left]) === before, k + ' : gestes invalides, d’une autre salle ou d’un autre joueur, tous ignorés');
}
{ // une erreur coûte du temps, jamais la partie
  const wrong = { code: 1, cables: 1, portraits: 1, miroirs: 1, statues: 1, balance: 1, mosaique: 1 }; let good = true;
  for (const k in wrong) { let st, s = 1; do { st = room(k, 4, { seed: s++ }); } while (J(st.z.s.v || st.z.s.k || st.z.s.o) === J(st.z.sol)); const l = st.left; K.hostInput(st, anyOp(st), { t: 'a', i: 0, go: 1 }); if (st.err !== 1 || Math.abs(l - st.left - st.L.cost) > 1e-6 || st.ph !== 'salle') good = false; K.hostInput(st, anyOp(st), { t: 'a', i: 0, go: 1 }); if (st.err !== 1) good = false; }
  ok(good, 'validation fausse : temps retiré exact, une seule fois même en appuyant deux fois');
  const st = room('symboles', 4, { seed: 3 }); play(st, 2); st.z.s.n = 2; const c = st.z.C.find((x) => x !== st.z.key?.[2] && x !== st.z.sol[2]); K.hostInput(st, owner(st, c), { t: 'a', i: 0, c }); ok(st.err === 1 && st.z.s.n === 0, 'runes : une fausse remet la suite à zéro');
  const w = room('chiffre', 4, { seed: 3 }); let q = next(w); K.hostInput(w, q[0], q[1]); w.T += 1; const c2 = w.z.C.find((x) => x !== w.z.sol[1]); K.hostInput(w, owner(w, c2), { t: 'a', i: 0, c: c2 }); ok(w.err === 1 && w.z.s.n === 1, 'message codé : une mauvaise lettre garde les lettres trouvées');
  const f = room('fioles', 4, { seed: 3 }); const op = anyOp(f), oc = K.holds(f)[op].c[0]; K.hostInput(f, op, { t: 'a', i: 0, go: 1 }); ok(f.err === 0, 'mixture : mélanger à vide ne compte pas'); for (let i = 0; i < 14; i++) { f.T += 1; K.hostInput(f, op, { t: 'a', i: 0, c: oc }); } ok(f.z.s.g.length === 10, 'mixture : 10 doses au plus'); f.T += 2; K.hostInput(f, op, { t: 'a', i: 0, go: 1 }); ok(f.err === 1 && !f.z.s.g.length, 'mixture ratée : bécher vidé, temps perdu');
}
{ const st = room('labyrinthe', 3, { seed: 9 }); const l = st.left; let hit = null; for (const c of ['h', 'g', 'd', 'b']) { const p0 = st.z.s.p; K.hostInput(st, owner(st, c), { t: 'a', i: 0, c }); st.T += 1; if (st.z.s.p === p0) { hit = c; break; } } ok(hit && st.z.s.hit.length === 1 && Math.abs(l - st.left - 3) < 1e-6 && st.err === 0, 'labyrinthe : se cogner coûte 3 secondes et laisse une trace'); }
{ // gardes : se faire voir ramène au départ ; attente possible
  let caught = false, waited = false; for (let s = 1; s < 60 && !(caught && waited); s++) { const st = room('gardes', 4, { seed: s }); for (let i = 0; i < 40 && st.ph === 'salle' && !st.err; i++) { const c = ['h', 'd', 'att', 'g', 'b', 'd'][(i * 7 + s) % 6], t = st.z.s.t, p = st.z.s.p; K.hostInput(st, owner(st, c), { t: 'a', i: 0, c }); st.T += 1; if (c === 'att' && st.z.s.t === t + 1 && st.z.s.p === p) waited = true; if (st.err) caught = st.z.s.p === st.z.pub.a || st.z.s.p !== p; } } ok(caught && waited, 'rondes : attendre fait avancer les gardiens, être vu ramène au départ'); }
{ const st = room('leviers', 4, { seed: 2 }), H = K.holds(st), ops = Object.keys(H).filter((p) => H[p].c.length); for (const p in H) for (const c of H[p].c) K.hostInput(st, p, { t: 'a', i: 0, c, v: st.z.sol[c] }); ok(ops.length === 4, 'leviers : à 4, chacun a le sien'); for (const p of ops.slice(1)) K.hostInput(st, p, { t: 'a', i: 0, h: 1 }); ticks(st, 3); ok(st.ph === 'salle', 'leviers : s’il en manque un, rien ne part'); K.hostInput(st, ops[0], { t: 'a', i: 0, h: 1 }); ticks(st, 1); K.hostInput(st, ops[0], { t: 'a', i: 0, h: 0 }); ticks(st, 1); ok(st.ph === 'salle', 'leviers : lâcher trop tôt annule'); K.hostInput(st, ops[0], { t: 'a', i: 0, h: 1 }); ticks(st, 1.6); ok(st.ph === 'porte', 'leviers : tous ensemble, la porte s’ouvre');
  const b = room('leviers', 4, { seed: 2 }); for (const p in K.holds(b)) K.hostInput(b, p, { t: 'a', i: 0, h: 1 }); ticks(b, 8); ok(b.err === 1, 'leviers mal réglés : une seule erreur tant que personne ne relâche'); }
{ const st = room('miroirs', 4, { seed: 4 }); K.hostInput(st, anyOp(st), { t: 'a', i: 0, go: 1 }); ok(st.z.s.f === 1 && st.z.s.b && st.z.s.b[1].length > 0, 'laser : le trajet du rayon est montré à tous'); }
{ const st = room('portraits', 4, { seed: 4 }), a = st.z.s.o[0]; K.hostInput(st, owner(st, a), { t: 'a', i: 0, c: a, v: 2 }); ok(st.z.s.o[2] === a && new Set(st.z.s.o).size === st.z.pub.n, 'portraits : glisser échange deux cadres'); }
{ const st = room('cables', 4, { seed: 4 }), x = st.z.C[0], y = st.z.C[1]; K.hostInput(st, owner(st, x), { t: 'a', i: 0, c: x, v: 1 }); K.hostInput(st, owner(st, y), { t: 'a', i: 0, c: y, v: 1 }); ok(st.z.s.k[x] === -1 && st.z.s.k[y] === 1, 'câblage : une prise n’accepte qu’un câble'); }
{ const st = room('coffre', 2, { seed: 4 }), o = owner(st, 'cadran'); K.hostInput(st, o, { t: 'a', i: 0, c: 'cadran', d: 1, v: 5 }); K.hostInput(st, o, { t: 'a', i: 0, c: 'cadran', d: 1, v: 9 }); ok(J(st.z.s.l) === '[[1,9]]', 'coffre : continuer dans le même sens corrige le nombre'); K.hostInput(st, o, { t: 'a', i: 0, c: 'cadran', z: 1 }); ok(!st.z.s.l.length, 'coffre : effacer recommence l’essai'); ok(!!owner(st, 'poignee'), 'coffre : quelqu’un tient la poignée'); }

/* ---- déroulé, temps, indices, étoiles ---- */
{ const st = mk(3); ok(st.ph === 'brief', 'un dossier de mission avant de commencer'); for (const p of st.pids) K.hostInput(st, p, { t: 'ok' }); ticks(st, 3); ok(st.ph === 'salle' && st.i === 0, 'tout le monde est prêt : on commence plus tôt'); const b = mk(3); ticks(b, 16.2); ok(b.ph === 'salle', 'personne ne répond : on commence quand même');
  play(st); ok(st.ph === 'porte', 'salle résolue : la porte s’ouvre'); const l = st.left; ticks(st, 3); ok(st.left === l && st.ph === 'porte', 'le temps ne passe pas pendant l’ouverture'); K.hostInput(st, 'h', { t: 'a', i: 0, go: 1 }); ok(st.err === 0, 'message en retard pendant la porte : ignoré'); ticks(st, 1.5); ok(st.ph === 'salle' && st.i === 1 && st.z.k === 'portraits', 'puis la salle suivante commence'); }
{ const st = room('code', 4); st.left = 4; ticks(st, 5); ok(st.ph === 'fin' && st.win === false && st.stars === 0, 'minuit sonne : perdu, sans étoile'); const r = ticks(st, 7); ok(r && r.coop && r.coop.win === false && r.coop.stars === 0 && /salle 1 sur 4/.test(r.coop.label), 'défaite : résultat commun à toute l’équipe'); }
{ const st = room('code', 4); K.hostInput(st, 'h', { t: 'ind', i: 0 }); ok(!Object.keys(st.hv).length && !snap(st, 'h').h, 'indice refusé au début'); ticks(st, D.LEVELS.normal.hintAt + 0.2); ok(snap(st, 'h').h[1] === 2, 'après une minute : indice possible, majorité demandée'); const l = st.left; K.hostInput(st, 'h', { t: 'ind', i: 0 }); K.hostInput(st, 'h', { t: 'ind', i: 0 }); ok(!st.hints && !Object.keys(st.hv).length, 'rappuyer retire son vote'); K.hostInput(st, 'h', { t: 'ind', i: 0 }); K.hostInput(st, 'p2', { t: 'ind', i: 0 }); ok(st.hints === 1 && Math.abs(l - st.left - st.L.hintCost) < 1e-6 && snap(st, 'p1').sh.length >= 2, 'majorité atteinte : un tiers des indices montré à tous, contre du temps'); ok(!snap(st, 'h').h, 'pas deux indices d’affilée');
  const e = room('code', 2); e.rerr = 3; ok(K._t.canHint(e) && snap(e, 'h').h[1] === 1, 'trois erreurs dans la salle ouvrent aussi l’indice, une voix suffit à 2'); }
{ const S = K._t.stars, b = { total: 400, N: 5, err: 0, hints: 0 }, g = (o) => S(Object.assign({}, b, o)); ok(g({ left: 260 }) === 3 && g({ left: 200 }) === 3 && g({ left: 199 }) === 2 && g({ left: 200, err: 2 }) === 2 && g({ left: 200, hints: 1 }) === 2 && g({ left: 200, hints: 2 }) === 1 && g({ left: 70 }) === 1 && g({ left: 200, err: 6 }) === 1, 'étoiles : temps restant, erreurs et indices, seuils exacts'); }
{ const st = mk(4, { mission: 'zzz', niveau: '??' }); ok(D.MISSIONS[st.m] && st.lv === 'normal', 'options inconnues : mission au hasard, niveau normal'); const seen = new Set(seq(60).map((s) => K.hostInit(P(4), { seed: s * 77 + 1 }).m)); ok(seen.size === 5, 'au hasard : les 5 missions sortent'); ok(mk(4, { niveau: 'facile' }).total > mk(4).total && mk(4).total > mk(4, { niveau: 'expert' }).total, 'niveaux : moins de temps en expert'); let a = 0, c = 0; for (let s = 1; s < 9; s++) { const x = room('code', 4, { seed: s, niveau: 'facile' }), y = room('code', 4, { seed: s, niveau: 'expert' }); a += x.z.pub.L; c += y.z.pub.L; } ok(a < c, 'niveaux : codes plus longs en expert'); }

/* ---- secrets ---- */
{ let leak = '', big = 0; for (const k of KINDS) for (const pl of [2, 4, 8]) { const st = room(k, pl, { seed: pl * 5 }), H = K.holds(st); for (const p of st.pids) { const s = snap(st, p), t = J(s); big = Math.max(big, t.length); if (s.my.f.length !== H[p].f.length || s.sh.length || s._radio || s.sol || t.includes('"sol"') || t.includes('"key":[')) leak = k; for (const q of st.pids) if (q !== p) for (const i of H[q].f) { const f = st.z.F[i]; if (s.my.f.some((x) => x.id === i) || (s.radio || []).length || (f.tx && f.tx !== 'Un morceau du plan' && !H[p].f.some((j) => st.z.F[j].tx === f.tx) && t.includes(J(f.tx)))) leak = k; } for (const c of Object.keys(s.my.cv)) if (!H[p].c.map(String).includes(c)) leak = k + ' commande'; } }
  ok(!leak, 'le téléphone ne reçoit ni la solution, ni les indices des autres, ni leurs commandes' + (leak ? ' : ' + leak : '')); ok(big < 4096, 'snapshot : ' + big + ' octets au plus à l’ouverture'); }
{ // test différentiel : changer un indice d'un autre ne change rien à mon snapshot
  const st = room('leviers', 4, { seed: 8 }), H = K.holds(st), other = H.p1.f[0], a = J(K.snapshot(st, 'h')); st.z.F[other].v = (st.z.F[other].v + 1) % 5; st.z.F[other].tx = 'autre'; ok(J(K.snapshot(st, 'h')) === a, 'l’indice d’un autre ne transparaît nulle part'); }
{ const st = room('code', 3, { seed: 2 }, true), s = K.snapshot(st, 'p1'); ok(s._radio && !J(s).includes('_radio') && !Object.keys(s).includes('_radio'), 'canal des robots : présent chez l’hôte, jamais sérialisé'); const h = room('code', 3, { seed: 2 }); ok(!K.snapshot(h, 'h')._radio && K.bot(K.snapshot(h, 'h'), 'h', 'fort') === null, 'un humain n’a pas ce canal'); }
{ const pl = P(3); pl[1].bot = pl[2].bot = true; const st = K.hostInit(pl, { seed: 3, mission: 'musee' }); K._t.startRoom(st); ok(!(snap(st, 'h').radio || []).length, 'les robots ne disent pas tout d’un coup'); ticks(st, 40); const H = K.holds(st), tot = H.p1.f.length + H.p2.f.length; ok(snap(st, 'h').radio.length === tot, 'les robots disent leurs indices à voix haute, un toutes les 3 secondes'); }

/* ---- départs et coupures ---- */
{ let good = true, back = true; for (const k of KINDS) for (const pl of [2, 3, 8]) { const st = room(k, pl, { seed: pl + 40 }), H0 = J(K.holds(st)); K.hostConn(st, 'p1', false); const H = K.holds(st), f = [].concat(...Object.values(H).map((h) => h.f)), c = [].concat(...Object.values(H).map((h) => h.c)); if (H.p1 || f.length !== st.z.F.length || c.length !== st.z.C.length) good = false; K.hostConn(st, 'p1', true); if (J(K.holds(st)) !== H0) back = false; K.hostLeave(st, 'p1'); if (!play(st)) good = false; } ok(good, 'un joueur part : ses indices et commandes passent aux autres, la salle reste faisable (15 mécanismes)'); ok(back, 'il revient : il retrouve exactement ce qu’il avait'); }
{ const st = room('code', 4); ticks(st, 65); K.hostInput(st, 'p1', { t: 'ind', i: 0 }); K.hostLeave(st, 'p1'); ok(!st.hv.p1 && snap(st, 'h').h[1] === 2, 'le vote d’un absent ne compte plus'); K.hostInput(st, 'p1', { t: 'ind', i: 0 }); ok(!st.hv.p1, 'un joueur parti ne peut plus rien envoyer'); }
{ const st = mk(2); K.hostLeave(st, 'p1'); K.hostInput(st, 'h', { t: 'ok' }); let r = null, g = 0; while (!r && g++ < 30000) { if (st.ph === 'salle') { const q = next(st); if (q) K.hostInput(st, q[0], q[1]); st.T += 1; } r = K.hostTick(st, 0.05); } ok(r && r.coop.win, 'seul rescapé : il reçoit tout et peut finir'); const e = room('code', 2); K.hostLeave(e, 'h'); K.hostLeave(e, 'p1'); ok(ticks(e, 1) || e.ph === 'fini', 'plus personne : la partie s’arrête'); }
{ const st = mk(4); K.hostConn(st, 'p2', false); const a = K.bot(K.snapshot(st, 'p2'), 'p2', 'normal'); K._t.startRoom(st); let acted = false; for (let i = 0; i < 4000; i++) if (K.bot(K.snapshot(st, 'p2'), 'p2', 'normal')) acted = true; ok(!acted, 'téléphone absent : le pilote automatique ne résout rien à la place des autres'); }
{ const st = mk(3); const r = ticks(st, 16 + st.total + 10); ok(r && r.coop && !r.coop.win, 'équipe inactive : la partie finit toute seule'); }

/* ---- missions entières avec robots ---- */
function run(m, lv, pl, bl, s) { const st = K.hostInit(P(pl, true), { mission: m, niveau: lv, seed: s }); let r = null, g = 0, mx = 0; while (!r && g++ < 26000) { if (st.ph === 'brief' || (st.ph === 'salle' && st.rt > 14)) for (const p of st.pids) { const q = K.bot(K.snapshot(st, p), p, bl); if (q) K.hostInput(st, p, q); } if (g % 400 === 1) mx = Math.max(mx, J(K.snapshot(st, 'h')).length); r = K.hostTick(st, 0.05); } return { r, st, mx }; }
{ let mx = 0; for (const m in D.MISSIONS) { let T = 0, w = 0, c = 0, stars = 0; for (const pl of [2, 3, 4, 8]) { const x = run(m, 'normal', pl, 'fort', pl * 13); if (!x.r) ok(false, m + ' : partie bloquée à ' + pl); T += x.st.T; w += x.st.win ? 1 : 0; stars += x.st.stars; c++; mx = Math.max(mx, x.mx); } ok(w === c, D.MISSIONS[m].n + ' : terminée à 2, 3, 4 et 8, ' + (T / c / 60).toFixed(1) + ' min avec de bons robots'); } ok(mx < 4096, 'snapshot : ' + mx + ' octets au plus en partie'); }
{ const res = {}; for (const bl of ['facile', 'normal', 'fort']) { res[bl] = 0; for (const m in D.MISSIONS) for (let s = 1; s < (bl === 'normal' ? 3 : 2); s++) res[bl] += run(m, 'normal', 4, bl, s * 101).st.stars; res[bl] /= bl === 'normal' ? 10 : 5; } ok(res.facile < res.normal && res.normal < res.fort && res.normal >= 1 && res.normal <= 2.5, 'étoiles moyennes : facile ' + res.facile.toFixed(1) + ', normal ' + res.normal.toFixed(1) + ', fort ' + res.fort.toFixed(1)); }
for (const lv of ['facile', 'expert']) { let w = 0; for (const m in D.MISSIONS) w += run(m, lv, 4, 'fort', 5).st.win ? 1 : 0; ok(w === 5, 'niveau ' + D.LEVELS[lv].n + ' : les 5 missions se gagnent'); }

/* ---- dans le socle ---- */
ok(G && G.coop && G.min === 2 && G.max === 8 && G.botLevels && G.orient === 'any' && G.steps.length === 4 && G.options.every((o) => o.choices.length >= 3) && G.options[0].choices[0][0] === 'random', 'fiche : coop, 2 à 8, règles illustrées, options');
for (const k of [2, 4, 8]) { const r = simulate(Core, errors, { n: k, start: { mode: 'single', gid: 'minuit', rounds: 1 } }); ok(r.rounds.length === 1 && r.rounds[0].coop, 'partie complète dans le socle à ' + k); }
{ const r = simulate(Core, errors, { n: 4, start: { mode: 'single', gid: 'minuit', rounds: 1 }, offAt: 25, backAt: 60, kickAt: 90 }); ok(r.rounds.length === 1, 'coupure, retour et départ pendant la partie'); }
ok(!errors.length, 'aucune erreur');
console.log('minuit : ' + n + ' vérifications');
