#!/usr/bin/env node
/* Usine et plan de défense de Grand Thune City en 3D, sans navigateur : node tests/gtc-usine.test.js
 * Conversion écran ↔ case à plusieurs angles, tailles et zooms ; un modèle propre pour chaque machine, objet, tour et policier. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), DIR = path.join(__dirname, '..', 'site', 'gtc', 'js');
const c = { console, Math }; vm.createContext(c);
['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', '3d/usine-modeles.js', '3d/usine.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), c, { filename: f }));
const { P, M, U, X, E, Core } = vm.runInContext('({ P: BetonPlan3D, M: BetonUsineModeles, U: BetonUsine, X: BetonEmpire, E: BetonEco, Core: BetonCore })', c);
let n = 0; const test = (nom, f) => { try { f(); n++; console.log('  ok  ' + nom); } catch (e) { process.exitCode = 1; console.error('ÉCHEC ' + nom + '\n', e); } };
const ECRANS = [[1280, 520], [390, 600], [360, 420], [844, 212], [1920, 860]], GRILLES = [[8, 6], [12, 7], [16, 10], [28, 17]];
const vues = (f) => { for (const [W, H] of ECRANS) for (const [w, h] of GRILLES) for (let q = -1; q < 4; q++) for (const biais of [0, 0.11]) for (const zoom of [1, 1.7, 4]) { const v = P.vue({ q, biais, zoom, cx: zoom > 1 ? 1.3 : 0, cz: zoom > 1 ? -0.8 : 0 }); f(v, P.camera(v, w, h, W, H), w, h, W, H); } };

test('écran → case : aller-retour exact à tous les angles, tailles et zooms', () => {
  let k = 0; vues((v, cam, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [a, b] of [[0.5, 0.5], [0.02, 0.98], [0.98, 0.03]]) { const e = P.ecran(cam, x + a, y + b, 0), r = P.caseA(cam, e.x, e.y); assert(r.x === x && r.y === y, `${x},${y} → ${r.x},${r.y}`); k++; } });
  assert(k > 100000);
});
test('à zoom 1, toute la grille tient dans l’écran', () => {
  vues((v, cam, w, h, W, H) => { if (v.zoom > 1) return; for (const x of [0, w]) for (const y of [0, h]) { const e = P.ecran(cam, x, y, 0); assert(e.x >= -1 && e.x <= W + 1 && e.y >= -1 && e.y <= H + 1, JSON.stringify([w, h, W, H, v.q, e])); } });
});
test('on touche ce qu’on voit : le haut d’une machine désigne la machine, pas la case cachée derrière', () => {
  vues((v, cam, w, h) => { const mx = w >> 1, my = h >> 1, haut = (x, y) => (x === mx && y === my ? 0.55 : 0); for (const y of [0.05, 0.3, 0.5]) { const e = P.ecran(cam, mx + 0.5, my + 0.5, y), r = P.caseA(cam, e.x, e.y, haut); assert(r.x === mx && r.y === my); }
    const d = P.ecran(cam, mx + 2.5, my + 0.5, 0), s = P.caseA(cam, d.x, d.y, haut); assert(s.x === mx + 2 && s.y === my, 'les autres cases ne bougent pas'); });
});
test('hors de la grille : coordonnées hors limites, jamais une case du bord', () => { vues((v, cam, w, h) => { for (const [x, y] of [[-0.4, 1.5], [w + 0.4, 1.5], [1.5, -0.4], [1.5, h + 0.4]]) { const e = P.ecran(cam, x, y, 0), r = P.caseA(cam, e.x, e.y); assert(r.x < 0 || r.y < 0 || r.x >= w || r.y >= h); } }); });
test('glisser garde le point saisi sous le doigt ; zoomer garde le point visé', () => {
  const v = P.vue({ zoom: 3 }); P.camera(v, 28, 17, 1280, 520); let a = P.sol(v.cam, 600, 260, 0); P.glisser(v, 600, 260, 520, 300); let b = P.sol(v.cam, 520, 300, 0); assert(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6);
  a = P.sol(v.cam, 700, 200, 0); P.zoomer(v, 1.3, 700, 200); b = P.sol(v.cam, 700, 200, 0); assert(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6); P.zoomer(v, 0.001, 700, 200); assert(v.zoom === 1 && Math.abs(v.cx) + Math.abs(v.cz) < 1e-9, 'dézoomé : recentré'); P.zoomer(v, 999, 1, 1); assert(v.zoom === P.ZMAX);
});
test('flèches du clavier et orientation suivent l’écran après un quart de tour', () => {
  for (let q = -2; q < 5; q++) { const v = P.vue({ q }), cam = P.camera(v, 12, 9, 900, 900), o = P.ecran(cam, 6.5, 4.5, 0); for (let r = 0; r < 4; r++) { const d = U.DIRS[r], p = P.ecran(cam, 6.5 + d[0], 4.5 + d[1], 0), dx = p.x - o.x, dy = p.y - o.y, vu = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; assert.strictEqual(P.versEcran(v, r), vu, `q ${q} r ${r}`); assert.strictEqual(P.versGrille(v, vu), r); } }
});
test('téléphone en hauteur : la grille est montrée dans sa longueur', () => { assert.strictEqual(P.meilleurQuart(1, 16, 9, 390, 600), 1); assert.strictEqual(P.meilleurQuart(1, 16, 9, 1280, 520), 0); });

const sain = (f, nom, max, larg) => { assert(f && f.triangles() > 5, nom + ' : modèle absent'); assert(f.triangles() <= max, nom + ' : ' + f.triangles() + ' triangles'); for (const t of [f.p, f.n, f.k, f.s, f.an]) assert(t.every(Number.isFinite), nom + ' : valeur invalide'); const N = f.p.length / 3; assert(f.n.length === N * 3 && f.k.length === N * 3 && f.s.length === N * 3 && f.an.length === N * 4 && f.i.every((i) => i < N), nom); if (larg) for (let i = 0; i < f.p.length; i += 3) assert(Math.abs(f.p[i]) <= larg && Math.abs(f.p[i + 2]) <= larg && f.p[i + 1] < 1.4, nom + ' dépasse de sa case'); };
const empreinte = (f) => f.p.map((v) => v.toFixed(2)).join();
test('chaque machine a son modèle animé, propre et contenu dans sa case', () => {
  const vus = new Set(); for (const t of U.ORDER) { if (U.MACHINES[t].belt) continue; const f = M.machine(t), l = M.machine(t, true); sain(f, t, 560, 0.52); sain(l, t + ' léger', 400, 0.52); assert(l.triangles() < f.triangles()); vus.add(empreinte(f)); const mv = new Set(f.an.filter((_, i) => i % 4 === 0)); mv.delete(0); mv.delete(M.ANIM.NIV); assert(mv.size > 0, t + ' sans mouvement'); assert(f.s.filter((_, i) => i % 3 === 2).includes(M.LUM.VOYANT), t + ' sans voyant'); assert(mv && f.an.includes(M.ANIM.NIV), t + ' : niveaux invisibles'); }
  assert.strictEqual(vus.size, U.ORDER.filter((t) => !U.MACHINES[t].belt).length); for (const k of ['droit', 'g', 'd']) sain(M.tapis[k](), 'tapis ' + k, 120, 0.91);
});
test('chaque objet a son modèle, posé sur le convoyeur', () => { const vus = new Set(); for (const k in U.ITEMS) { const f = M.objet(k); sain(f, k, 110, 0.2); sain(M.objet(k, true), k + ' léger', 110, 0.2); assert(Math.min(...f.p.filter((_, i) => i % 3 === 1)) > -0.05, k); vus.add(empreinte(f) + f.k.map((v) => v.toFixed(2)).join()); } assert.strictEqual(vus.size, Object.keys(U.ITEMS).length); });
test('salles : un décor différent par type, jamais au-dessus de la grille', () => {
  for (const t in E.PTYPES) { if (!E.PTYPES[t].grid) continue; assert(M.SALLES[t], t); const w = E.PTYPES[t].w, h = E.PTYPES[t].h, R = M.salle(t, w, h); [R.base, ...R.murs].forEach((f) => { sain(f, t, 2600); for (let i = 0; i < f.p.length; i += 3) assert(!(Math.abs(f.p[i]) < w / 2 && Math.abs(f.p[i + 2]) < h / 2 && f.p[i + 1] > 0.01), t + ' : décor sur la grille'); }); assert(R.baies.length > 0, t + ' sans fenêtre'); }
});
test('employés : un accessoire pour chaque rôle embauchable', () => { for (const k in X.STAFF) if (X.STAFF[k].grid) assert(M.ROLES[k], k); sain(M.gens('employe'), 'employé', 700); });
test('défense : tours, brigade et plan ont leur modèle ; toutes les cases se touchent, tours comprises', () => {
  for (const k in X.TOWERS) sain(M.tour(k), k, 600, 0.52); for (const k in X.COPS) sain(M.gens(k), k, 500, 0.62);
  X.TD_PATHS.forEach((p, i) => { const pris = {}; X.tdPathCells(i).forEach((k) => { pris[k] = 1; }); const f = M.cour(X.TDW, X.TDH, p, pris); sain(f, 'cour ' + i, 4000); sain(f.planque, 'façade', 400); });
  for (const q of [0, -1, 2]) for (const [W, H] of ECRANS) { const v = P.vue({ q, biais: 0.11 }), cam = P.camera(v, X.TDW, X.TDH, W, H); for (let y = 0; y < X.TDH; y++) for (let x = 0; x < X.TDW; x++) { const e = P.ecran(cam, x + 0.5, y + 0.5, 0.5), r = P.caseA(cam, e.x, e.y, (a, b) => (a === x && b === y ? 0.6 : 0)); assert(r.x === x && r.y === y); } }
});
test('défense : mêmes règles, une tour posée par la case touchée tire et arrête la brigade', () => {
  const st = Core.newGame(3); Core.skipTutorial(st); st.level = 20; st.money.propre = 1e5; E.buyProperty(st, 'pl1'); st.raid = { pid: 'pl1', t: 90, spawned: false, name: 'x' }; assert(X.tdStart(st).ok); const td = st.raid.td, cam = P.camera(P.vue({}), X.TDW, X.TDH, 1280, 530), e = P.ecran(cam, 1.5, 0.5, 0), r = P.caseA(cam, e.x, e.y);
  assert(X.tdPlace(st, r.x, r.y, 'confettis').ok); assert.strictEqual(td.tw[0][0] + ',' + td.tw[0][1], '1,0'); X.tdWave(st); let tir = false; for (let i = 0; i < 200 && st.raid; i++) { Core.step(st, 0.05, {}); if (td.tw[0][5]) tir = true; } assert(tir);
});
console.log(n + ' tests réussis');
