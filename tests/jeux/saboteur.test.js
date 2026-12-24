#!/usr/bin/env node
/* Saboteur Express — règles, secrets, équilibre. node tests/jeux/saboteur.test.js */
'use strict';
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['saboteur']);
const G = Core.games.saboteur, K = ctx.SaboteurCore, D = ctx.SaboteurData, C = K.C;
// hasard des robots rendu déterministe : mêmes parties à chaque lancement
let sd = 20261224; Math.random = () => { sd = (sd + 0x6D2B79F5) >>> 0; let t = Math.imul(sd ^ (sd >>> 15), sd | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let n = 0; const ok = (c, t) => { if (!c) { console.error('  ✗ ' + t); process.exit(1); } n++; console.log('  ✓ ' + t); };
const P = (k, bot) => Array.from({ length: k }, (_, i) => ({ pid: i ? 'p' + i : 'h', name: 'J' + i, bot: !!bot }));
const mk = (k, o, bot) => K.hostInit(P(k, bot), Object.assign({ seed: 7 }, o));
const ticks = (st, s) => { let r = null; for (let i = 0; i < Math.round(s / 0.05); i++) r = K.hostTick(st, 0.05) || r; return r; };
const snap = (st, p) => JSON.parse(JSON.stringify(K.snapshot(st, p)));
const clean = (st) => { st.evt = null; };
function setRole(st, sab) { st.sab = sab; st.nsab = sab.length; }

/* ---- rôles ---- */
{ let c = { 3: 1, 4: 1, 5: 1, 6: 1, 7: 2, 8: 2 }, good = true; for (const k in c) for (let s = 1; s < 30; s++) { const st = mk(+k, { seed: s }); if (st.sab.length !== c[k] || new Set(st.sab).size !== c[k] || st.sab.includes(K.NPC)) good = false; } ok(good, 'rôles : 1 saboteur de 3 à 6 joueurs, 2 à 7 et 8'); }
{ const seen = {}; for (let s = 1; s < 300; s++) seen[mk(4, { seed: s * 91 }).sab[0]] = (seen[mk(4, { seed: s * 91 }).sab[0]] || 0) + 1; ok(Object.values(seen).length === 4 && Object.values(seen).every((v) => v > 40), 'chaque joueur peut être saboteur, à parts égales'); }
{ let f = 0, h = 0; for (let s = 1; s <= 400; s++) { const st = mk(2, { seed: s * 13 }); st.sab[0] === K.NPC ? f++ : h++; } ok(f > 120 && f < 200 && h > 200, 'à 2 joueurs : Ferraille est coupable dans ' + Math.round(f / 4) + ' % des cas, un humain sinon'); }
ok(mk(5, { saboteurs: '2' }).sab.length === 2 && mk(8, { saboteurs: '1' }).sab.length === 1 && mk(4, { saboteurs: '2' }).sab.length === 1, 'option « nombre de saboteurs » (seulement dès 5 joueurs)');
{ const st = mk(4, { ligne: 'desert', voyage: 'court' }); ok(st.line === 'desert' && st.N === 3 && D.LINES[mk(4).line], 'options de ligne et de voyage'); }

/* ---- mini-tâches ---- */
{
  const r = K.rng(5); let good = true, badOk = true;
  for (const k in K.T) for (let i = 0; i < 60; i++) {
    const x = K.T[k].make(r), t = { k, p: x.p, s: x.s, err: 0 }; let g = 0;
    while (!K.T[k].done(t) && g++ < 80) { const m = K.T[k].bot(t, false, 9); if (!m || !K.T[k].act(t, m, 2, 9)) { good = false; break; } }
    if (!K.T[k].done(t) || t.err) good = false;
    const y = K.T[k].make(r), u = { k, p: y.p, s: y.s, err: 0 };
    for (const m of [{}, { i: -1 }, { i: 99 }, { i: 'x' }, { ms: NaN }, { ms: 1e9 }, { c: 'a' }, { l: 9, r: 0 }, { b: 7, n: 0 }, { i: 1.5 }, { x: -5 }, { i: 0, a: -50 }]) { try { K.T[k].act(u, m, 0.1, 5); } catch (e) { badOk = false; } }
    if (K.T[k].done(u)) badOk = false;
  }
  ok(Object.keys(K.T).length === 10 && good, '10 mini-tâches, toutes faisables sans faute (600 tirages)');
  ok(badOk, 'mini-tâches : gestes invalides ignorés sans plantage');
  let sol = true; for (let i = 0; i < 300; i++) { const x = K.T.aiguillage.make(r); let any = false; for (let q = 0; q < 32; q++) if (K.lane(x.p.x, [0, 1, 2, 3, 4].map((j) => q >> j & 1), x.p.f) === x.p.to) any = true; if (!any || K.lane(x.p.x, x.s.on, x.p.f) === x.p.to) sol = false; }
  ok(sol, 'aiguillages : toujours une solution, jamais déjà résolus');
  const b = K.T.boulons.make(r), t = { p: b.p, s: b.s, err: 0 }; K.T.boulons.act(t, { i: 0, a: 9999 }, 0.05, 1); ok(t.s.a[0] < 200, 'boulons : vitesse de rotation plafonnée par l’hôte');
  const pr = K.T.pression.make(r), tp = { p: pr.p, s: pr.s, err: 0 }; ok(K.T.pression.act(tp, { ms: 1200 }, 0.2, 1) === false, 'pression : durée impossible refusée');
}
function route(k, sab, o) { const st = mk(k, o); setRole(st, sab); K._t.startSeg(st); clean(st); return st; }
function finish(st, p) { const m = st.mem[p]; m.tk.fini = true; m.tk.born = st.T - 5; return m.tk.id; }
{
  const st = route(4, ['p3']); st.mem.h.w = 0; st.g = [50, 50, 50]; const v = K._t.value(st); let id = finish(st, 'h');
  K.hostInput(st, 'h', { t: 'liv', id: id + 99 }); ok(st.g[0] === 50, 'livraison d’une ancienne tâche refusée');
  K.hostInput(st, 'h', { t: 'liv', id }); ok(Math.abs(st.g[0] - 50 - v) < 1e-6, 'livraison propre : la jauge monte de la valeur exacte');
  K.hostInput(st, 'h', { t: 'liv', id }); ok(Math.abs(st.g[0] - 50 - v) < 1e-6, 'double appui sur « Livrer » : compté une seule fois');
  id = finish(st, 'h'); st.mem.h.tk.err = 2; const g0 = st.g[0]; K.hostInput(st, 'h', { t: 'liv', id }); ok(Math.abs(st.g[0] - g0 - v * 0.5) < 1e-6 && st.due.length === 1, 'livraison avec défauts : moitié moins, et la pièce lâchera plus tard');
  st.due = []; id = finish(st, 'h'); st.mem.h.tk.err = 1; const g1 = st.g[0]; K.hostInput(st, 'h', { t: 'liv', id, q: 1 }); ok(st.g[0] === g1, 'polir prend du temps'); const u = st.g[0]; ticks(st, 2.25); ok(st.g[0] > u + v * 0.9 && !st.due.length, 'polir enlève le défaut et rapporte plus');
}
{
  const st = route(4, ['h']); st.mem.h.w = 1; st.g = [90, 60, 90]; const id = finish(st, 'h'); K.hostInput(st, 'h', { t: 'liv', id, q: 1 }); ticks(st, 2.25);
  ok(st.due.length === 1 && st.film.length === 1 && st.g[1] > 60, 'bâcler : la jauge monte d’abord comme pour tout le monde'); const top = st.g[1]; ticks(st, 11); ok(top - st.g[1] > C.DMG[4] * 0.9 && st.film[0].hit > 20, 'bâcler : la pièce lâche quelques secondes plus tard, le film s’en souvient');
  const l = route(4, ['h']); l.mem.h.lock = true; const i2 = finish(l, 'h'); K.hostInput(l, 'h', { t: 'liv', id: i2, q: 1 }); ticks(l, 2.25); ok(!l.due.length && !l.film.length, 'au wagon de queue, le saboteur ne peut plus bâcler'); K.hostInput(l, 'h', { t: 'outil', k: 'vanne' }); ok(l.mem.h.tok === 1, 'au wagon de queue, plus d’outils');
}
/* ---- outils ---- */
for (const k of K.TOOLS) {
  const a = route(4, ['p3']), b = route(4, ['h']); a.g = [50, 50, 50]; b.g = [50, 50, 50];
  for (const st of [a, b]) { K.hostInput(st, 'h', { t: 'outil', k }); K.hostInput(st, 'h', { t: 'outil', k }); }
  const eff = { vanne: [a.g[0] > 60, b.due.some((d) => d.leak)], etiquettes: [a.fx.some((f) => !f.bad), b.fx.some((f) => f.bad)], frein: [a.boost > 0, b.slow > 0], carnet: [a.jourX.length === 1, b.seglog.blur === 1], mano: [a.mem.h.lens > 0, !!b.fake], fusible: [a.g[1] > 54, b.dark > 0] }[k];
  ok(eff[0] && eff[1] && a.mem.h.tok === 0 && b.mem.h.tok === 0 && !a.film.length && b.film.length === 1, 'outil « ' + D.TOOLS[k].n + ' » : aide l’équipe, sabote en douce, 1 jeton par usage');
}
{ const st = route(4, ['p3']); K.hostInput(st, 'h', { t: 'outil', k: 'constructor' }); K.hostInput(st, 'h', { t: 'outil', k: 'xx' }); ok(st.mem.h.tok === 1, 'outil inconnu refusé'); }
{ const st = route(4, ['h']); st.mem.h.w = st.mem.p1.w = 2; st.g = [90, 90, 40]; K.hostInput(st, 'h', { t: 'outil', k: 'etiquettes' }); const id = finish(st, 'p1'); K.hostInput(st, 'p1', { t: 'liv', id }); ok(st.due.length === 1 && st.seglog.def.p1 === 1, 'étiquettes trafiquées : la livraison d’un innocent devient défectueuse'); }
{ const st = route(4, ['h']); st.g = [20, 80, 80]; K.hostInput(st, 'h', { t: 'outil', k: 'mano' }); ok(snap(st, 'p1').g[0] > 70 && st.g[0] === 20, 'manomètre saboté : tout le monde voit une jauge menteuse'); st.mem.p1.lens = 5; ok(snap(st, 'p1').g[0] === 20, 'le manomètre de l’équipe montre la vérité'); }
/* ---- jauges, avaries, déraillement ---- */
{ const st = route(4, ['p3']); st.g = [0.01, 80, 80]; ticks(st, 0.1); ok(st.ess === C.ESS - 1 && st.g[0] > 40, 'jauge vide : un essieu cassé, la jauge repart'); st.ess = 1; st.g = [0.01, 80, 80]; ticks(st, 0.1); ok(st.ph === 'film' && st.win === 'sab' && st.why === 'derail', 'dernier essieu : déraillement, les saboteurs gagnent'); }
/* ---- événements ---- */
for (const k of Object.keys(D.EVTS)) {
  const st = route(3, ['p2']); st.g = [80, 80, 80]; st.evt = { k, at: 0, d: 6, on: false, n: 0, need: 0, end: false }; K.hostTick(st, 0.05); const s = snap(st, 'h');
  let good = s.evt && s.evt.k === k; if (k === 'tunnel') good = good && s.g === null; if (k === 'betes') { const g = st.g[2]; for (let i = 0; i < 50; i++) { K.hostInput(st, 'h', { t: 'sif' }); K.hostInput(st, 'h', { t: 'sif' }); K.hostTick(st, 0.05); } good = good && st.evt.n <= 22 && st.evt.end && st.g[2] > g; }
  if (k === 'montee') { const g = st.g.slice(); ticks(st, 2); good = good && (g[0] - st.g[0]) > 1.8 * (g[1] - st.g[1]); }
  ticks(st, 7); ok(good && (st.evt === null || !st.evt.on), 'événement « ' + D.EVTS[k].n + ' » : effet puis fin');
}
{ const st = route(3, ['p2']); st.g = [80, 80, 80]; st.evt = { k: 'betes', at: 0, d: 2, on: false, n: 0, need: 0, end: false }; ticks(st, 2.2); ok(st.g[2] < 62, 'personne ne siffle : la voie est abîmée'); }
/* ---- déplacements ---- */
{ const st = route(3, ['p2']); const w = st.mem.h.w; K.hostInput(st, 'h', { t: 'go', w: 7 }); K.hostInput(st, 'h', { t: 'go', w }); ok(st.mem.h.w === w && st.mem.h.tk, 'wagon invalide ou identique ignoré'); K.hostInput(st, 'h', { t: 'go', w: (w + 1) % 3 }); ok(st.mem.h.w === (w + 1) % 3 && !st.mem.h.tk, 'changer de wagon abandonne la tâche'); ticks(st, 1); ok(st.mem.h.tk && st.mem.h.tk.w === (w + 1) % 3, 'nouvelle tâche dans le nouveau wagon'); const id = st.mem.h.tk.id; ticks(st, C.TASK_S + 1); ok(st.mem.h.tk.id !== id, 'une tâche laissée en plan est remplacée'); }
/* ---- gare : journal et enquête ---- */
{
  let truth = true, lie = true;
  for (let s = 1; s < 60; s++) {
    const st = route(5, ['h'], { seed: s }); st.seglog.fails.push({ w: 1, pid: 'h', who: ['h', 'p1'], v: 30 }); K._t.endSeg(st); const d = st.jour[0].find((l) => l.k === 'def'); if (!d || !d.who.includes('h') || d.who.length < 2 || JSON.stringify(d).includes('_c')) truth = false;
    const f = route(5, ['h'], { seed: s }); f.seglog.fails.push({ w: 1, pid: 'h', who: ['h', 'p1'], v: 30 }); f.seglog.blur = 1; K._t.endSeg(f); if (f.jour[0].find((l) => l.k === 'def').who.includes('h')) lie = false;
  }
  ok(truth, 'journal : le vrai auteur est toujours parmi les noms cités, jamais seul'); ok(lie, 'carnet trafiqué : le coupable disparaît du journal');
  const st = route(4, ['p3']); st.seglog.liv.p1 = 5; st.seglog.def.p1 = 4; K._t.endSeg(st); K.hostInput(st, 'h', { t: 'insp', p: 'p1' }); K.hostInput(st, 'h', { t: 'insp', p: 'p1' }); K.hostInput(st, 'h', { t: 'insp', p: 'h' }); K.hostInput(st, 'h', { t: 'insp', p: 'zz' });
  ok(st.mem.h.insp === 1 && st.mem.h.notes.length === 1 && st.mem.h.notes[0].d === 2, 'inspecter un joueur : une fois par gare, résultat approximatif (« plusieurs »)'); K.hostInput(st, 'h', { t: 'insp', w: 2 }); K.hostInput(st, 'h', { t: 'insp', w: 1 }); ok(st.mem.h.insp === 0 && st.mem.h.notes.length === 2, 'fouiller un wagon, 2 inspections au total');
  ok(snap(st, 'p1').me.notes.length === 0, 'le résultat d’une inspection reste sur le téléphone de l’enquêteur');
  K.hostInput(st, 'h', { t: 'dire', p: 'p1', v: 1 }); ok(snap(st, 'p2').cl.h[0] === 'p1', 'méfiance affichée à tous'); K.hostInput(st, 'h', { t: 'dire', p: 'p1', v: 1 }); ok(!snap(st, 'p2').cl.h, 'méfiance retirée au 2e appui');
}
/* ---- votes ---- */
function vote(st, v, seg) { st.seg = seg; st.jour = [[]]; st.ph = 'vote'; st.t = 0; st.votes = {}; for (const p in v) K.hostInput(st, p, { t: 'vote', s: seg, v: [].concat(v[p]) }); for (let i = 0; i < 400 && st.ph === 'vote'; i++) K.hostTick(st, 0.05); }
{ const st = route(4, ['p3']); vote(st, { h: 'p3', p1: 'p3', p2: 'h', p3: 'h' }, 2); ok(st.ph === 'verdict' && !st.verdict.out, 'égalité : personne n’est enfermé'); }
{ const st = route(4, ['p3']); vote(st, { h: 'p3', p1: 'p3', p2: '0', p3: 'h' }, 2); ok(st.mem.p3.lock && st.verdict.out === 'p3', 'majorité : wagon de queue'); ticks(st, 6); ok(st.ph === 'route' && snap(st, 'p3').me.lock === 1, 'enfermé pendant le tronçon suivant, en jouant quand même'); K._t.endSeg(st); ok(!st.mem.p3.lock, 'libéré à la gare suivante'); }
{ const st = route(4, ['p3']); vote(st, { h: 'h', p1: 'zz', p2: ['p3', 'p1'], p3: '0' }, 2); ok(Object.keys(st.votes).length === 1, 'bulletins invalides refusés (soi-même, inconnu, trop de noms)'); }
{ const st = route(4, ['p3']); st.ess = 3; vote(st, { h: 'p3', p1: 'p3', p2: 'h', p3: 'h' }, 4); ok(st.ess === 1 && st.win === 'equipe', 'vote final raté : 2 essieux sautent, mais le train peut encore arriver'); }
{ const st = route(4, ['p3']); st.ess = 1; vote(st, { h: 'p3', p1: 'p3', p2: 'p3', p3: 'h' }, 4); ok(st.ess === 1 && st.win === 'equipe' && st.why === 'arrive', 'saboteur démasqué au vote final : rien ne saute'); const r = ticks(st, st.filmS + 0.2); ok(r && r.ranks.h === 0 && r.ranks.p1 === 0 && r.ranks.p2 === 0 && r.ranks.p3 > 0 && K.hostTick(st, 0.05) === null, 'camp vainqueur : même rang pour tous, résultat rendu une seule fois'); }
{ const st = route(4, ['p3']); st.ess = 2; vote(st, { h: 'p3', p1: 'h', p2: 'h', p3: 'h' }, 4); const r = ticks(st, st.filmS + 0.2); ok(st.win === 'sab' && st.why === 'viaduc' && r.ranks.p3 === 0 && r.ranks.h === 1 && r.ranks.p1 === 2, 'défaite au viaduc : le bon votant passe devant les autres perdants'); }
{ const st = route(8, ['p6', 'p7']); st.ess = 2; vote(st, { h: ['p6', 'p7'], p1: ['p6', 'p7'], p2: ['p6', 'p1'], p3: ['p6', 'h'], p4: ['p6', 'p7'], p5: ['p7', 'p6'], p6: ['h', 'p1'], p7: ['h', 'p1'] }, 4); ok(st.out.length === 2 && st.ess === 2, 'deux saboteurs : deux noms par bulletin, les deux démasqués'); }
{ const st = route(8, ['p6', 'p7']); st.ess = 4; vote(st, { h: ['p6', 'p7'], p1: ['p6', 'p2'], p2: ['p6', 'p1'], p3: ['p6', 'h'] }, 4); ok(st.out.length === 1 && st.ess === 3, 'un seul démasqué sur deux : 1 essieu perdu'); }
/* ---- à deux ---- */
{ const st = route(2, [K.NPC]); st.ess = 3; vote(st, { h: K.NPC, p1: K.NPC }, 4); const r = ticks(st, st.filmS + 0.2); ok(r.coop && r.coop.win && r.coop.stars === 3, 'à 2, Ferraille coupable et démasqué par les deux : victoire commune'); }
{ const st = route(2, [K.NPC]); st.ess = 2; vote(st, { h: K.NPC, p1: 'h' }, 4); const r = ticks(st, st.filmS + 0.2); ok(r.coop && !r.coop.win && r.coop.stars === 0, 'à 2, la méfiance entre loyaux fait gagner Ferraille'); }
{ const st = route(2, ['p1']); st.ess = 2; vote(st, { h: 'p1', p1: K.NPC }, 4); const r = ticks(st, st.filmS + 0.2); ok(r.ranks.h === 0 && r.ranks.p1 > 0, 'à 2, bon pari contre l’autre humain : victoire'); }
{ const st = route(2, ['p1']); K.hostInput(st, K.NPC, { t: 'go', w: 0 }); const w = st.mem[K.NPC].w; ok(w === 2, 'personne ne peut jouer à la place de Ferraille'); }
/* ---- secrets : différentiel ---- */
{
  let same = true, sizes = 0, leak = false;
  for (const k of [2, 3, 4, 8]) for (let s = 1; s < 6; s++) {
    // deux mondes identiques ; seul le rôle de p1 change (il ne joue pas) : les autres téléphones ne doivent voir AUCUNE différence
    const a = mk(k, { seed: s }), b = mk(k, { seed: s }), o = k === 2 ? K.NPC : 'p' + (k - 1); setRole(a, ['p1']); setRole(b, [o]);
    for (const st of [a, b]) { st.duo = false; K._t.startSeg(st); }
    for (let i = 0; i < 48 * 20 + 40; i++) { K.hostTick(a, 0.05); K.hostTick(b, 0.05); if (i % 25) continue; for (const p of a.pids) { if (p === 'p1' || p === o) continue; const x = JSON.stringify(K.snapshot(a, p)), y = JSON.stringify(K.snapshot(b, p)); if (x !== y) same = false; sizes = Math.max(sizes, x.length); } }
  }
  ok(same, 'secrets : le rôle d’un joueur ne change rien aux snapshots des autres (route et gare)');
  for (let g = 0; g < 6; g++) { const st = mk(5, { seed: 40 + g }, true); let r = null, i = 0; while (!r && i++ < 30000) { for (const p of st.pids) { const m = K.bot(K.snapshot(st, p), p, 'normal'); if (m) K.hostInput(st, p, m); } r = K.hostTick(st, 0.05); if (st.ph !== 'film' && st.ph !== 'fin' && i % 20 === 0) for (const p of st.pids) { const t = JSON.stringify(K.snapshot(st, p)); sizes = Math.max(sizes, t.length); const mine = st.sab.includes(p); if (/"f":\{|"film"|_mem|"sab"|_c"|bacle/.test(t) || (!mine && /"r":1/.test(t.split('"me":')[1])) || (!mine && /"pal":\[[^\]]/.test(t))) leak = true; } } }
  ok(!leak, 'secrets : aucun indice de sabotage ni mémoire de robot dans les snapshots avant le film');
  ok(sizes < 4096, 'snapshot : ' + sizes + ' octets au maximum');
  const st = mk(5, {}, true); K._t.startFilm(st, 'derail'); ok(snap(st, 'p1').f.sab.length === st.sab.length, 'révélation : tout le monde voit le saboteur pendant le film');
}
/* ---- départs, coupures, inactivité ---- */
{ const st = route(4, ['p3']); K.hostLeave(st, 'p3'); ok(st.ph === 'film' && st.win === 'equipe' && st.why === 'parti', 'le saboteur quitte la partie : l’équipe gagne'); const r = ticks(st, 30); ok(r && r.ranks && r.ranks.p3 === undefined, 'résultat sans le joueur parti'); }
{ const st = route(4, ['p3']); K.hostLeave(st, 'h'); ok(st.ph === 'route', 'un innocent part : la partie continue'); K.hostLeave(st, 'p1'); K.hostLeave(st, 'p2'); ok(st.ph === 'film' && st.win === 'sab', 'plus que le saboteur à bord : il gagne, sans attendre'); }
{ const st = mk(3); let r = null, i = 0; while (!r && i++ < 60 * 20 * 12) r = K.hostTick(st, 0.05); ok(r && st.T < 480, 'téléphones posés sur la table : la partie se termine seule (' + Math.round(st.T) + ' s)'); }
{ const st = mk(4); K.hostConn(st, 'p2', false); K.hostInput(st, 'h', { t: 'ok', ph: 'role', s: 0 }); K.hostInput(st, 'p1', { t: 'ok', ph: 'role', s: 0 }); K.hostInput(st, 'p3', { t: 'ok', ph: 'role', s: 0 }); ticks(st, 3.2); ok(st.ph === 'route', 'un absent ne bloque pas « prêt »'); K.hostConn(st, 'p2', true); ok(!st.away.p2, 'retour d’un joueur déconnecté'); }
{ const st = mk(4); for (const m of [null, 5, 'x', {}, { t: 'vote' }, { t: 'liv' }, { t: 'insp' }, { t: 'dire' }, { t: 'ok' }, { t: 'a', id: {} }]) for (const ph of ['role', 'route', 'gare', 'vote', 'verdict', 'film']) { if (ph === 'route') { K._t.startSeg(st); } st.ph = ph; st.jour = [[]]; if (ph === 'film') { st.film = []; st.cut = []; st.filmS = 9; } K.hostInput(st, 'h', m); K.hostInput(st, 'inconnu', m); } ok(true, 'messages invalides dans toutes les phases : aucun plantage'); }
/* ---- parties complètes ---- */
for (const o of [{ ligne: 'montagne' }, { ligne: 'cote', voyage: 'court' }, { ligne: 'desert', allure: 'infernal' }, { allure: 'tranquille', saboteurs: '2' }]) { const r = simulate(Core, errors, { n: 5, start: { mode: 'single', gid: 'saboteur', theme: 'plage', gopts: { saboteur: o } } }); ok(r.rounds.length === 1, 'partie complète ' + JSON.stringify(o)); }
/* ---- équilibre ---- */
{
  const line = [];
  for (const [k, reps] of [[3, 50], [4, 45], [5, 40], [6, 40], [8, 36]]) {
    let w = 0, dur = 0; for (let g = 0; g < reps; g++) { const st = K.hostInit(P(k, true), { seed: 1000 * k + g }); let r = null, i = 0; while (!r && i++ < 40000) { for (const p of st.pids) { const m = K.bot(K.snapshot(st, p), p, 'normal'); if (m) K.hostInput(st, p, m); } r = K.hostTick(st, 0.05); } if (!r) ok(false, 'partie bloquée'); if (st.win === 'equipe') w++; dur += st.T; }
    const pc = Math.round(w / reps * 100); line.push(k + ' j : ' + pc + ' % en ' + (dur / reps / 60).toFixed(1) + ' min'); ok(pc >= 35 && pc <= 65, 'équilibre à ' + k + ' joueurs : l’équipe gagne ' + pc + ' % (' + (dur / reps / 60).toFixed(1) + ' min)');
  }
}
ok(!errors.length, 'aucune erreur console'); console.log(n + ' vérifications, tout est vert.'); process.exit(0);
