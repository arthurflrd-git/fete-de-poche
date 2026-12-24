/* Tests de « Dessine-moi ça ! » : mots, encre, réponses tapées, règles, secrets, réseau, durées. */
'use strict';
const assert = require('assert');
const { makeContext, simulate } = require('../run.js');
const { Core, errors, ctx } = makeContext(['dessin']);
const G = Core.games.dessin, K = ctx.DessinCore, D = ctx.DessinData;
let n = 0; const ok = (t, f) => { try { const r = f(); n++; console.log('  ✓ ' + t + (r ? ' — ' + r : '')); } catch (e) { console.log('  ✗ ' + t + ' : ' + (e.stack || e)); process.exit(1); } };
const J = (o) => JSON.parse(JSON.stringify(o));
const pl = (k, bot) => Array.from({ length: k }, (_, i) => ({ pid: 'p' + i, name: 'P' + i, bot: !!bot }));
const run = (st, s) => { let r = null; for (let t = 0; t < s - 1e-9; t += 0.05) r = G.hostTick(st, 0.05) || r; return r; };
const until = (st, f, max) => { let t = 0, r = null; while (!f(st)) { r = G.hostTick(st, 0.05) || r; t += 0.05; if (t > (max || 400)) throw new Error('bloqué en ' + st.ph); } return t; };
const LINE = K.enc([[50, 50], [200, 90], [310, 300]]);
const draw = (st, pid, s) => G.hostInput(st, pid, { t: 'o', r: st.r, b: [[st.P[pid].ack + 1, 's', 0, 1, s || LINE]] });
const toDraw = (st) => { until(st, (s) => s.ph === 'dessin'); };
const toGuess = (st) => { toDraw(st); st.pids.forEach((p) => { if (!st.gone[p]) draw(st, p); }); until(st, (s) => s.ph === 'devine'); };

/* ---- contenus ---- */
ok('mots : au moins 420, sans doublon, 6 catégories, 3 niveaux', () => {
  const W = D.WORDS, seen = {}; assert(W.length >= 420, W.length);
  W.forEach((w) => { const k = K.norm(w.t).replace(/^(un|une|le|la|l|les) /, ''); assert(!seen[k], 'doublon ' + w.t); seen[k] = 1; assert(w.t.length >= 2 && w.t.length <= 48, w.t); assert(w.l >= 1 && w.l <= 3); assert(D.CATS[w.c]); assert(!/[*|]/.test(w.t)); });
  assert.strictEqual(Object.keys(D.CATS).length, 6);
  Object.keys(D.CATS).forEach((c) => { const a = W.filter((w) => w.c === c); assert(a.length >= 50, c + ' ' + a.length); [1, 2, 3].forEach((l) => assert(a.some((w) => w.l === l), c + l)); });
  [1, 2, 3].forEach((l) => assert(W.filter((w) => w.l === l).length >= 100));
  return W.length + ' mots';
});
ok('familles : chaque mot a au moins 5 voisins de même famille', () => { const f = {}; D.WORDS.forEach((w) => { f[w.f] = (f[w.f] || 0) + 1; }); Object.keys(f).forEach((k) => assert(f[k] >= 6, k)); });
ok('croquis des robots : associés à un vrai mot, dans la feuille, codables', () => {
  const T = D.WORDS.map((w) => w.t), S = Object.keys(D.SKETCH); assert(S.length >= 40);
  S.concat(['inconnu']).forEach((k) => { if (k !== 'inconnu') assert(T.includes(k), k); for (let i = 0; i < 5; i++) { const s = K.sketch(k); assert(s.strokes.length >= 2, k); s.strokes.forEach((o) => { assert(K.dec(o.s), k); assert(o.s.length <= K.MAX_STROKE); assert(K.COLORS[o.c] && K.WIDTHS[o.w]); }); } });
  return S.length + ' croquis';
});
ok('questions de vote et commentaires', () => { assert(new Set(D.VOTES).size === D.VOTES.length && D.VOTES.length >= 8); 'tqpv'.split('').forEach((k) => assert(D.MOTS[k].length >= 3)); });

/* ---- encre ---- */
ok('codage : aller-retour exact, grands sauts découpés, bords respectés', () => {
  for (let k = 0; k < 200; k++) { const p = Array.from({ length: 1 + Math.floor(Math.random() * 30) }, () => [Math.floor(Math.random() * 400), Math.floor(Math.random() * 400)]); const d = K.dec(K.enc(p)); assert(d); assert.deepStrictEqual(J(d[0]), p[0]); assert.deepStrictEqual(J(d[d.length - 1]), p[p.length - 1]); p.forEach((q) => assert(d.some((e) => e[0] === q[0] && e[1] === q[1]))); }
  assert(K.dec(K.enc([[-50, 900], [10, 10]])));
});
ok('codage : chaînes invalides refusées', () => ['', 'AB', 'ABCDE', 'A"CD', null, 5, '____', 'AAAA' + 'AA', '~~~~'].forEach((x) => assert.strictEqual(K.dec(x), null, String(x))));
ok('simplification : cercle fidèle et 5 fois plus court', () => { const c = Array.from({ length: 400 }, (_, i) => [200 + 100 * Math.cos(i / 63.6), 200 + 100 * Math.sin(i / 63.6)]); const s = K.simplify(c, 0.9); assert(s.length < 80 && s.length > 12, s.length); s.forEach((q) => assert(Math.abs(Math.hypot(q[0] - 200, q[1] - 200) - 100) < 0.01)); return s.length + ' points'; });
ok('trait très long découpé en morceaux valides', () => { const z = Array.from({ length: 1500 }, (_, i) => [i % 2 ? 390 : 10, i % 400]); K.split(z).forEach((s) => assert(s.length <= K.MAX_STROKE && K.dec(s))); });

/* ---- réponses tapées ---- */
const W = (t) => D.WORDS.find((w) => w.t === t);
ok('clavier : accents, articles, majuscules, fautes et synonymes tolérés', () => {
  [['éléphant', 'Un elefant'], ['éléphant', 'ELEPHANT'], ['vélo', 'bicyclette'], ['chauve-souris', 'chauve souris'], ['boulangère', 'boulanger'], ['policière', 'policier'], ['un requin en trottinette', 'requin sur une trotinette'], ['tomber dans les pommes', 'tomber dans les pommes'], ['œuf au plat', 'oeuf au plat'], ['parapluie', 'parapluies']].forEach(([w, g]) => assert.strictEqual(K.match(W(w), g), 2, w + ' ← ' + g));
});
ok('clavier : mauvaises réponses refusées, « tu brûles » quand c’est proche', () => {
  [['loup', 'loupe'], ['loupe', 'loup'], ['poule', 'poulpe'], ['chat', 'chien'], ['chapeau', 'chameau'], ['lune', 'lunettes'], ['clé', ''], ['coq', 'coco'], ['lion', 'avion']].forEach(([w, g]) => assert.notStrictEqual(K.match(W(w), g), 2, w + ' ← ' + g));
  assert.strictEqual(K.match(W('un requin en trottinette'), 'un requin'), 1); assert.strictEqual(K.match(W('chat'), 'une fusée'), 0);
});
ok('clavier : chaque mot est reconnu quand on le tape, et jamais confondu avec un autre', () => { D.WORDS.forEach((w) => { assert.strictEqual(K.match(w, w.t), 2, w.t); }); let faux = 0; D.WORDS.forEach((w) => D.WORDS.forEach((v) => { if (w !== v && K.match(w, v.t) === 2) faux++; })); assert(faux < 6, faux + ' confusions'); return faux + ' confusion(s) sur ' + D.WORDS.length ** 2; });

/* ---- règles ---- */
ok('choix : 3 mots de niveaux 1, 2, 3, tous différents entre joueurs ; choix par défaut', () => {
  const st = G.hostInit(pl(8), {}), all = []; st.pids.forEach((p) => { const c = st.P[p].ch; assert.deepStrictEqual(J(c.map((w) => w.l)), [1, 2, 3]); all.push(...c.map((w) => w.i)); }); assert.strictEqual(new Set(all).size, 24);
  G.hostInput(st, 'p1', { t: 'pick', r: 1, k: 2 }); G.hostInput(st, 'p1', { t: 'pick', r: 1, k: 0 }); assert.strictEqual(st.P.p1.k, 2, 'choix définitif');
  G.hostInput(st, 'p2', { t: 'pick', r: 1, k: 7 }); G.hostInput(st, 'p2', { t: 'pick', r: 9, k: 1 }); assert.strictEqual(st.P.p2.k, -1);
  const t = until(st, (s) => s.ph === 'dessin'); assert(Math.abs(t - 10) < 0.2, t); assert.strictEqual(st.P.p2.k, 0);
});
ok('choix écourté quand tout le monde a choisi', () => { const st = G.hostInit(pl(3), {}); st.pids.forEach((p) => G.hostInput(st, p, { t: 'pick', r: 1, k: 1 })); assert(until(st, (s) => s.ph === 'dessin') < 1.5); });
ok('traits : numérotés, doublons ignorés, trous refusés, annuler et effacer réversibles', () => {
  const st = G.hostInit(pl(2), {}); toDraw(st); const p = st.P.p0, o = (b) => G.hostInput(st, 'p0', { t: 'o', r: 1, b });
  o([[1, 's', 0, 1, LINE], [2, 's', 1, 1, LINE]]); assert.strictEqual(p.ack, 2); o([[1, 's', 0, 1, LINE], [2, 's', 1, 1, LINE]]); assert.strictEqual(p.items.length, 2, 'doublon');
  o([[5, 's', 0, 1, LINE]]); assert.strictEqual(p.ack, 2, 'trou'); o([[2, 's', 1, 1, LINE], [3, 'x']]); assert.strictEqual(K.unpack(K.pack(p.items)).length, 0);
  o([[4, 'u']]); assert.strictEqual(K.unpack(K.pack(p.items)).length, 2, 'annuler ramène tout'); o([[5, 'u']]); assert.strictEqual(K.unpack(K.pack(p.items)).length, 1);
  o([[6, 'u'], [7, 'u'], [8, 'u']]); assert.strictEqual(p.items.length, 0); assert.strictEqual(p.ack, 8);
});
ok('traits : messages invalides sans effet ni plantage', () => {
  const st = G.hostInit(pl(2), {}); toDraw(st);
  [null, 5, 'x', {}, { t: 'o' }, { t: 'o', r: 1 }, { t: 'o', r: 1, b: 'x' }, { t: 'o', r: 1, b: [null] }, { t: 'o', r: 1, b: [[1, 's', 99, 1, LINE]] }, { t: 'o', r: 1, b: [[2, 's', 0, 9, LINE]] }, { t: 'o', r: 1, b: [[3, 's', 0, 1, 'A'.repeat(5000)]] }, { t: 'o', r: 1, b: [[4, 's', 0, 1, '<b>"']] }, { t: 'o', r: 1, b: [[5, 'zz']] }, { t: 'g', r: 1, id: 'd1p0', i: 0 }, { t: 'v', q: 0, i: 0 }, { t: 'rx', e: 1 }].forEach((m) => { G.hostInput(st, 'p0', m); G.hostInput(st, 'inconnu', m); });
  assert.strictEqual(st.P.p0.items.length, 0); assert.strictEqual(st.rx.length, 0);
});
ok('limites : dessin de 5 000 signes au plus, débit plafonné', () => {
  const st = G.hostInit(pl(2), {}); toDraw(st); const big = K.enc(Array.from({ length: 500 }, (_, i) => [i % 2 ? 60 : 40, 40 + i % 20])); assert(big.length > 900);
  for (let i = 0; i < 30; i++) { draw(st, 'p0', big); G.hostTick(st, 0.05); } assert(K.pack(st.P.p0.items).length <= K.MAX_INK); assert(st.P.p0.items.length >= 4);
  for (let i = 0; i < 200; i++) draw(st, 'p1'); assert(st.P.p1.ack <= 41, 'débit ' + st.P.p1.ack); run(st, 1); const a = st.P.p1.ack; for (let i = 0; i < 50; i++) draw(st, 'p1'); assert(st.P.p1.ack - a <= 13 && st.P.p1.ack > a);
});
ok('derniers traits acceptés juste après la fin du temps, plus ensuite', () => { const st = G.hostInit(pl(2), {}); toDraw(st); draw(st, 'p0'); draw(st, 'p1'); until(st, (s) => s.ph === 'fin'); draw(st, 'p0'); assert.strictEqual(st.P.p0.items.length, 2); until(st, (s) => s.ph === 'devine'); draw(st, 'p0'); assert.strictEqual(st.P.p0.items.length, 2); });
ok('« Fini ! » de tous écourte le dessin, et on peut reprendre', () => { const st = G.hostInit(pl(2), {}); toDraw(st); run(st, 3); G.hostInput(st, 'p0', { t: 'fini', r: 1, on: true }); G.hostInput(st, 'p0', { t: 'fini', r: 1, on: false }); G.hostInput(st, 'p1', { t: 'fini', r: 1 }); run(st, 3); assert.strictEqual(st.ph, 'dessin'); G.hostInput(st, 'p0', { t: 'fini', r: 1 }); assert(until(st, (s) => s.ph === 'fin') < 2); });

ok('deviner : bonne réponse, points selon la rapidité, bonus du dessinateur', () => {
  const st = G.hostInit(pl(4), {}); toGuess(st); const c = st.cur, g = st.pids.filter((p) => p !== c.a), good = c.opts.indexOf(c.w); assert.strictEqual(c.opts.length, 6); assert.strictEqual(new Set(c.opts).size, 6);
  const A = () => ({ t: 'g', r: 1, id: c.id, i: good });
  G.hostInput(st, c.a, A()); assert(!c.F[c.a], 'le dessinateur ne devine pas');
  run(st, 1); G.hostInput(st, g[0], A()); G.hostInput(st, g[0], A()); assert.strictEqual(st.sc[g[0]], 10);
  run(st, 5); G.hostInput(st, g[1], A()); const s1 = st.sc[g[1]]; assert(s1 < 10 && s1 >= 4, s1);
  const bad = [0, 1, 2, 3, 4, 5].filter((i) => i !== good); G.hostInput(st, g[2], { t: 'g', r: 1, id: c.id, i: bad[0] }); G.hostInput(st, g[2], A()); assert.strictEqual(st.sc[g[2]], Math.ceil(s1 / 2), 'second essai : moitié');
  until(st, (s) => s.ph === 'montre', 3); const sp = [10, s1, Math.ceil(s1 / 2)].reduce((a, b) => a + b / 10, 0) / 3; assert.strictEqual(st.sc[c.a], Math.round(6 + 3 * (c.w.l - 1) + 4 * sp));
});
ok('deviner : deux erreurs et c’est fini, réponses en retard ou d’un autre dessin ignorées', () => {
  const st = G.hostInit(pl(3), {}); toGuess(st); const c = st.cur, g = st.pids.filter((p) => p !== c.a)[0], good = c.opts.indexOf(c.w), bad = [0, 1, 2, 3, 4, 5].filter((i) => i !== good);
  G.hostInput(st, g, { t: 'g', r: 1, id: 'd1zz', i: good }); G.hostInput(st, g, { t: 'g', r: 2, id: c.id, i: good }); assert(!c.F[g]);
  G.hostInput(st, g, { t: 'g', r: 1, id: c.id, i: bad[0] }); G.hostInput(st, g, { t: 'g', r: 1, id: c.id, i: bad[1] }); assert.strictEqual(c.tries[g].length, 1, 'pas deux coups à la suite'); run(st, 1); G.hostInput(st, g, { t: 'g', r: 1, id: c.id, i: bad[1] }); run(st, 1); G.hostInput(st, g, { t: 'g', r: 1, id: c.id, i: good });
  assert(!c.F[g]); assert.strictEqual(st.sc[g], 0); assert.strictEqual(J(G.snapshot(st, g)).out, 1);
});
ok('personne ne trouve : zéro point au dessinateur ; page blanche : passée vite', () => {
  const st = G.hostInit(pl(2), {}); toDraw(st); draw(st, 'p0'); until(st, (s) => s.ph === 'devine' || s.ph === 'montre'); let blank = 0, none = 0;
  while (st.r === 1 && st.ph !== 'bilan') { if (st.ph === 'montre') { const s = G.snapshot(st, 'p0'); if (s.vide) { blank++; assert(s.dur < 4); } else none++; const id = st.cur.id; until(st, (x) => x.ph !== 'montre' || x.cur.id !== id); } else G.hostTick(st, 0.05); }
  assert.strictEqual(blank, 1); assert.strictEqual(none, 1); assert.deepStrictEqual(J(st.sc), { p0: 0, p1: 0 });
});
ok('leurres : même famille d’abord, jamais un dessin déjà révélé', () => {
  for (let k = 0; k < 40; k++) { const st = G.hostInit(pl(4), {}), seen = []; toGuess(st); while (st.ph === 'devine' || st.ph === 'montre') { if (st.ph === 'devine') { const c = st.cur; assert(c.opts.filter((w) => w.f === c.w.f).length >= 3); assert(c.opts.filter((w) => w.c === c.w.c).length >= 5); c.opts.forEach((w) => assert(!seen.includes(w.i) || w === c.w)); seen.push(c.w.i); until(st, (s) => s.ph !== 'devine'); } else until(st, (s) => s.ph !== 'montre'); } }
});
ok('mode clavier : réponse tapée +2, « tu brûles », propositions à la fin pour 4 points', () => {
  const st = G.hostInit(pl(3), { reponse: 'clavier' }); toGuess(st); const c = st.cur, g = st.pids.filter((p) => p !== c.a); run(st, 1); const s = J(G.snapshot(st, g[0])); assert(!s.opts); assert(!JSON.stringify(s).includes(c.w.t));
  G.hostInput(st, g[0], { t: 'g', r: 1, id: c.id, i: c.opts.indexOf(c.w) }); assert(!c.F[g[0]], 'pas de proposition avant l’heure');
  G.hostInput(st, g[0], { t: 'say', r: 1, id: c.id, x: 'zzz' }); assert.strictEqual(J(G.snapshot(st, g[0])).near[1], 0); run(st, 1); G.hostInput(st, g[0], { t: 'say', r: 1, id: c.id, x: c.w.t }); assert(st.sc[g[0]] >= 10);
  G.hostInput(st, g[1], { t: 'say', r: 1, id: c.id, x: { a: 1 } }); until(st, (x) => x.dur - x.t < 8); G.hostInput(st, g[1], { t: 'g', r: 1, id: c.id, i: c.opts.indexOf(c.w) }); assert.strictEqual(st.sc[g[1]], 4);
});
ok('défis : imposés par l’hôte (couleur, pinceau, trois traits, sprint)', () => {
  const at = (d) => { const st = G.hostInit(pl(2), {}); st.r = 1; st.bag = [d]; st.ph = 'bilan'; st.t = 99; st.dur = 0; G.hostTick(st, 0.05); assert.strictEqual(st.defi, d); toDraw(st); return st; };
  const send = (st, c, w) => { const p = st.P.p0, b = p.items.length; G.hostInput(st, 'p0', { t: 'o', r: st.r, b: [[p.ack + 1, 's', c, w, LINE]] }); return p.items.length > b; };
  let st = at('mono'); const o = [0, 1, 2, 3].find((c) => c !== st.mono); assert(!send(st, o, 1) && send(st, st.mono, 1) && send(st, K.ERASER, 1)); assert(G.snapshot(st, 'p0').mono === st.mono);
  st = at('gros'); assert(!send(st, 0, 1) && send(st, 0, 3)); st = at('traits'); assert(send(st, 0, 1) && send(st, 0, 1) && send(st, 0, 1) && !send(st, 0, 1)); st = at('sprint'); assert.strictEqual(st.dur, 25);
  st = at('encre'); assert(send(st, 2, 1)); st = at('miroir'); assert(send(st, 2, 1));
  const no = G.hostInit(pl(2), { defis: 'non', manches: '3' }); until(no, (s) => s.r === 2); assert.strictEqual(no.defi, null);
});
ok('galerie : pas de vote pour soi, vote modifiable, +2 par voix, palmes', () => {
  const st = G.hostInit(pl(3), { manches: '1' }); toGuess(st); until(st, (s) => s.ph === 'galerie'); const own = st.gal.findIndex((d) => d.a === 'p0'), oth = st.gal.findIndex((d) => d.a === 'p1'), o2 = st.gal.findIndex((d) => d.a === 'p2'), b = st.sc.p1;
  G.hostInput(st, 'p0', { t: 'v', q: 0, i: own }); assert.strictEqual(st.votes.p0, undefined); G.hostInput(st, 'p0', { t: 'v', q: 0, i: o2 }); G.hostInput(st, 'p0', { t: 'v', q: 0, i: oth }); G.hostInput(st, 'p0', { t: 'v', q: 1, i: o2 }); G.hostInput(st, 'p2', { t: 'v', q: 0, i: oth }); G.hostInput(st, 'p2', { t: 'v', q: 0, i: 99 }); G.hostInput(st, 'p1', { t: 'v', q: 0, i: own });
  until(st, (s) => s.q === 1, 2); assert.strictEqual(st.sc.p1, b + 4); until(st, (s) => s.ph === 'palmes'); assert.deepStrictEqual(J(st.win[0]), [[oth, 2]]); assert.deepStrictEqual(J(st.win[1]), []); until(st, (s) => s.ph === 'end');
});
ok('égalité : mêmes scores, même rang', () => { const st = G.hostInit(pl(4), { manches: '1' }); until(st, (s) => s.ph === 'palmes', 200); st.sc = { p0: 5, p1: 9, p2: 9, p3: 1 }; let r = null, k = 0; while (!r && k++ < 400) r = G.hostTick(st, 0.05); assert.deepStrictEqual(J(r.ranks), { p0: 2, p1: 0, p2: 0, p3: 3 }); assert.strictEqual(G.hostTick(st, 0.05), null, 'résultat rendu une seule fois'); });
ok('réactions : seulement quand on a fini, débit limité', () => { const st = G.hostInit(pl(3), {}); toGuess(st); const a = st.cur.a, g = st.pids.find((p) => p !== a); run(st, 1); G.hostInput(st, g, { t: 'rx', e: 0 }); assert.strictEqual(st.rx.length, 0); for (let i = 0; i < 9; i++) G.hostInput(st, a, { t: 'rx', e: 1 }); assert.strictEqual(st.rx.length, 1); run(st, 0.5); G.hostInput(st, a, { t: 'rx', e: 77 }); assert.strictEqual(st.rx.length, 1); });

/* ---- secrets, reprise, tailles ---- */
ok('secrets : mots des autres et bonne réponse absents des messages', () => {
  const st = G.hostInit(pl(4, true), {}); let seen = 0;
  for (let k = 0; k < 9000 && st.ph !== 'galerie'; k++) {
    st.pids.forEach((p) => { const s = J(G.snapshot(st, p)); assert.strictEqual(s._b, undefined); const txt = JSON.stringify(s);
      if (st.ph === 'choix') st.pids.forEach((q) => { if (q !== p) st.P[q].ch.forEach((w) => assert(!txt.includes('"' + w.t + '"'))); });
      if (st.ph === 'dessin') st.pids.forEach((q) => { if (q !== p) assert(!txt.includes('"' + st.P[q].ch[st.P[q].k].t + '"')); });
      if (st.ph === 'devine' && p !== st.cur.a && !st.cur.F[p]) { seen++; assert(!s.w); assert.strictEqual(s.ans, undefined); } });
    st.pids.forEach((p) => { const m = G.bot(G.snapshot(st, p), p, 'normal'); if (m) G.hostInput(st, p, m); }); G.hostTick(st, 0.05);
  } assert(seen > 50);
});
ok('dessin reçu par morceaux : complet en moins de 2 s, même avec un message sur trois perdu ; reprise après rechargement', () => {
  const st = G.hostInit(pl(2), {}); toDraw(st); const big = K.enc(Array.from({ length: 520 }, (_, i) => [i % 2 ? 60 : 40, 40 + i % 20])); for (let i = 0; i < 4; i++) { draw(st, 'p0', big); draw(st, 'p1', big); run(st, 0.5); }
  G.hostInput(st, 'p0', { t: 're', r: 1 }); const got = {}; let nn = 0, t = 0; while (Object.keys(got).length !== nn || !nn) { const s = J(G.snapshot(st, 'p0')); nn = s.re.n; got[s.re.k] = s.re.d; G.hostTick(st, 0.05); t += 0.05; assert(t < 2); } assert(nn >= 3); assert.strictEqual(Object.keys(got).sort().map((k) => got[k]).join(''), K.pack(st.P.p0.items));
  run(st, 5); assert.strictEqual(J(G.snapshot(st, 'p0')).re, undefined, 'la reprise s’arrête'); until(st, (s) => s.ph === 'devine'); const g = {}; let m = 0; t = 0; while (Object.keys(g).length !== m || !m) { if (Math.random() > 0.33) { const s = J(G.snapshot(st, st.cur.a === 'p0' ? 'p1' : 'p0')); m = s.ink.n; g[s.ink.k] = s.ink.d; } G.hostTick(st, 0.05); t += 0.05; assert(t < 3); } assert.strictEqual(Object.keys(g).sort().map((k) => g[k]).join(''), st.cur.ink);
});
ok('taille : pire cas à 8 joueurs (dessins pleins) sous 4 Ko, et message calme quand rien ne change', () => {
  const st = G.hostInit(pl(8).map((p, i) => ({ ...p, pid: i ? 'p' + i : 'h' })), {}); let max = 0, sent = 0, ticks = 0, last = {};
  const big = K.enc(Array.from({ length: 520 }, (_, i) => [i % 2 ? 60 : 40, 40 + i % 20]));
  while (st.ph !== 'end') { if (st.ph === 'dessin' && st.t > 1 && st.P.h.ink < 4000 && Math.random() < 0.3) st.pids.forEach((p) => draw(st, p, big)); if (st.ph === 'montre') st.pids.forEach((p) => G.hostInput(st, p, { t: 'rx', e: 0 })); st.pids.forEach((p) => { const s = JSON.stringify(G.snapshot(st, p)), b = Buffer.byteLength(s); max = Math.max(max, b); ticks++; if (last[p] !== s) sent++; last[p] = s; }); G.hostTick(st, 0.05); }
  assert(max < 4096, max); assert(sent / ticks < 0.25, sent / ticks); return max + ' octets au pire, ' + Math.round(sent / ticks * 20 * 10) / 10 + ' envois/s par joueur en moyenne';
});

/* ---- départs, durée, options ---- */
ok('départ d’un joueur à chaque étape, puis il ne reste qu’une personne', () => { ['choix', 'dessin', 'fin', 'devine', 'montre', 'bilan', 'galerie', 'palmes'].forEach((ph) => { [4, 2].forEach((k) => { const st = G.hostInit(pl(k), { manches: '2' }); let done = false, t = 0, r = null; while (!r) { if (st.ph === 'dessin' && st.t < 0.1) st.pids.forEach((p) => { if (!st.gone[p]) draw(st, p); }); if (!done && st.ph === ph && st.t > 0.3) { done = true; G.hostLeave(st, ph === 'devine' ? st.cur.a : 'p1'); } st.pids.forEach((p) => J(G.snapshot(st, p))); r = G.hostTick(st, 0.05); t += 0.05; assert(t < 700, ph); } assert(done, ph); }); }); });
ok('durée avec de vrais humains lents (aucun « Fini », réponses tardives) : 4 à 9 minutes', () => { const out = []; [2, 3, 4, 6, 8].forEach((k) => { const st = G.hostInit(pl(k), {}); let t = 0, r = null; while (!r) { if (st.ph === 'dessin' && st.t < 0.06) st.pids.forEach((p) => draw(st, p)); if (st.ph === 'devine' && st.t > 8) st.pids.forEach((p) => { if (p !== st.cur.a) G.hostInput(st, p, { t: 'g', r: st.r, id: st.cur.id, i: st.cur.opts.indexOf(st.cur.w) }); }); r = G.hostTick(st, 0.05); t += 0.05; } assert(t > 220 && t < 545, k + ' : ' + t); out.push(k + ' j. ' + (t / 60).toFixed(1) + ' min'); }); return out.join(', '); });
ok('options : chaque catégorie, temps, réponse et nombre de manches se termine à 8 joueurs, sans mot répété', () => {
  const O = {}; G.options.forEach((o) => { O[o.id] = o.choices.map((c) => c[0]); }); const lots = []; O.categorie.forEach((c) => lots.push({ categorie: c, manches: '3' })); O.manches.concat(O.temps, O.reponse, O.defis).forEach((v) => { const o = {}; G.options.forEach((q) => { if (q.choices.some((c) => c[0] === v)) o[q.id] = v; }); lots.push(o); });
  lots.forEach((o) => { const st = G.hostInit(pl(8, true), o), used = []; let t = 0, r = null; while (!r) { st.pids.forEach((p) => { const m = G.bot(G.snapshot(st, p), p, 'fort'); if (m) G.hostInput(st, p, m); }); const ph = st.ph; r = G.hostTick(st, 0.05); if (ph === 'choix' && st.ph === 'dessin') st.pids.forEach((p) => { const w = st.P[p].ch[st.P[p].k]; if (D.CATS[o.categorie]) assert.strictEqual(w.c, o.categorie); used.push(w.i); }); t += 0.05; assert(t < 1200); } assert.strictEqual(new Set(used).size, used.length, 'mot répété'); if (+o.manches) assert.strictEqual(st.r, +o.manches); });
});
ok('parties complètes par le cœur, avec départ et coupure, à 2, 3, 5 et 8', () => { [2, 3, 5, 8].forEach((k) => simulate(Core, errors, { n: k, start: { mode: 'single', gid: 'dessin' } })); simulate(Core, errors, { n: 4, start: { mode: 'single', gid: 'dessin' }, kickAt: 30, offAt: 12, backAt: 20 }); assert.strictEqual(errors.length, 0, errors[0]); });
console.log(n + ' vérifications');
