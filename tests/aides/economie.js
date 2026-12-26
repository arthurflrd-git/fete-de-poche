/* Simulations économiques de Grand Thune City : des robots jouent avec le vrai code des règles, sans navigateur.
 * charger(dossier js) → modules ; bourse(J, …) et livreur(J, …) → gains mesurés. Utilisé par gtc-economie.test.js et tools/economie-gtc.js. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const FICHIERS = ['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', 'm7-ville-vivante.js', 'm8-large.js', 'm9-rue.js', 'm10-scene.js', 'm11-voyage.js', 'm5-coop.js'];
exports.charger = (dir) => {
  dir = dir || path.join(__dirname, '..', '..', 'site', 'gtc', 'js'); const c = { console, Math, JSON, Date }; c.globalThis = c; vm.createContext(c);
  FICHIERS.forEach((f) => { let t = fs.readFileSync(path.join(dir, f), 'utf8'); if (f === 'm6-empire.js') t = t.replace('bourseShock: bourseShock,', 'bourseShock: bourseShock, _bourse: stepBourse, _equipe: stepStaff,'); if (f === 'm3-eco.js') t = t.replace('ouvrirMarche: ouvrirMarche,', 'ouvrirMarche: ouvrirMarche, _marche: marketTick,'); vm.runInContext(t, c, { filename: f }); }); // _bourse, _equipe et _marche : ces pas-là tout seuls, pour simuler des heures en un instant
  return vm.runInContext('({ Core: BetonCore, V: BetonVille, E: BetonEco, X: BetonEmpire, U: BetonUsine })', c);
};
const med = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1], moy = (l) => l.reduce((s, x) => s + x, 0) / l.length; exports.med = med; exports.moy = moy;

/* ---------- robots boursiers : regardent toutes les 5 s, comme un joueur collé à l'écran ---------- */
const recent = (b, s, n) => moy(b.h[s].slice(-n));
exports.ROBOTS = {
  creux: { n: 'achète sous 80 % du prix de base, revend à 100 %', achat: (b, y) => b.p[y.s] < y.p0 * 0.8, vente: (b, y) => b.p[y.s] >= y.p0 },
  profond: { n: 'achète sous 60 %, revend à 110 %', achat: (b, y) => b.p[y.s] < y.p0 * 0.6, vente: (b, y) => b.p[y.s] >= y.p0 * 1.1 },
  moyenne: { n: 'achète 10 % sous la moyenne récente, revend au-dessus', achat: (b, y) => b.h[y.s].length > 24 && b.p[y.s] < recent(b, y.s, 48) * 0.9, vente: (b, y) => b.p[y.s] > recent(b, y.s, 48) * 1.02 },
  nouvelles: { n: 'achète après une mauvaise nouvelle, revend à +15 %', achat: (b, y) => b.news && b.news.s === y.s && b.news.m < 1, vente: (b, y) => b.p[y.s] > b.avg[y.s] * 1.15 },
  elan: { n: 'achète ce qui monte, coupe à -5 %', achat: (b, y) => b.h[y.s].length > 12 && b.p[y.s] > recent(b, y.s, 12) * 1.06, vente: (b, y) => b.p[y.s] < Math.max(...b.h[y.s].slice(-12)) * 0.95 },
  garde: { n: 'achète tout au début et garde', achat: () => true, vente: () => false },
  carbu: { n: 'garde seulement Carbu+, qui n’a que de bonnes nouvelles', achat: (b, y) => y.s === 'CRB', vente: () => false }
};
/* Une partie : `capital` d'argent propre, `heures` de jeu. Rend la fortune finale (argent + actions vendues, frais compris). */
exports.bourse = (J, robot, graine, capital, heures) => {
  const st = J.Core.newGame(graine), r = exports.ROBOTS[robot], S = J.X.SYMS; st.money.propre = capital; st.money.sale = 0; for (let i = 0; i < 100; i++) J.X._bourse(st, 5); // un marché déjà vivant
  for (let i = 0; i < heures * 720; i++) {
    J.X._bourse(st, 5); const b = st.bourse; S.forEach((y) => { if (b.own[y.s] && r.vente(b, y)) J.X.trade(st, y.s, -b.own[y.s]); });
    const l = S.filter((y) => r.achat(b, y)); l.forEach((y, k) => { let n = Math.floor(st.money.propre / (l.length - k) / (b.p[y.s] * 1.0101)); const max = J.X.maxAchat ? J.X.maxAchat(st, y.s) : Infinity; n = Math.min(n, max); if (n > 0) J.X.trade(st, y.s, n); });
  }
  S.forEach((y) => { if (st.bourse.own[y.s]) J.X.trade(st, y.s, -st.bourse.own[y.s]); }); return st.money.propre;
};
exports.bilanBourse = (J, robot, o) => { const l = []; for (let g = 1; g <= o.graines; g++) l.push(exports.bourse(J, robot, g * 7 + 1, o.capital, o.heures) / o.capital); l.sort((a, b) => a - b); return { mediane: med(l), moyenne: moy(l), bas: l[Math.floor(l.length * 0.1)], haut: l[Math.floor(l.length * 0.9)], pertes: l.filter((x) => x < 1).length / l.length, gain: (moy(l) - 1) * o.capital / o.heures / 60 }; };

/* ---------- livreur : n usines, coffres toujours pleins du même produit, pendant `minutes` ---------- */
exports.livreur = (J, produit, usines, minutes, graine) => {
  const st = J.Core.newGame(graine || 5), X = J.X, T = Object.keys(J.V.city().props).filter((k) => J.E.PTYPES[J.V.propDef(k).type] && J.E.PTYPES[J.V.propDef(k).type].w).slice(0, usines); J.Core.skipTutorial(st); st.level = 60; st.raidCd = 1e9; st.money.propre = 1e9;
  const caisses = T.map((p) => { const r = J.E.buyProperty(st, p); if (!r.ok) throw new Error(p + ' : ' + r.why); st.staff[p] = { livreur: 1 }; const g = st.props[p].grid; let c = null; for (let i = 0; i < g.cells.length && !c; i++) if (!g.cells[i]) { J.U.place(g, i % g.w, i / g.w | 0, 'stock', 0); c = g.cells[i]; } return c; });
  st.money.sale = 0; const parMin = []; for (let m = 0; m < minutes; m++) { const a = st.money.sale; for (let s = 0; s < 60; s++) { caisses.forEach((c) => { c.inb[produit] = 40; }); st.t += 1; if (s % 4 === 0) J.E._marche(st); X._equipe(st, 1); } parMin.push(st.money.sale - a); } return parMin;
};
