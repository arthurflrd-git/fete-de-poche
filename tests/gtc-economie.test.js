#!/usr/bin/env node
/* Simulations économiques de Grand Thune City (voir docs/ECONOMIE.md) : aucune stratégie ne doit rapporter sans limite ou sans risque.
 *   node tests/gtc-economie.test.js            environ 25 s
 *   node tests/gtc-economie.test.js --table    affiche aussi les mesures ; --js <dossier> pour mesurer une autre version */
'use strict';
const assert = require('assert'), Q = require('./aides/economie.js'), A = process.argv, TABLE = A.includes('--table'), i = A.indexOf('--js'), J = Q.charger(i > 0 ? A[i + 1] : null), { Core, E, X, V } = J;
let n = 0, ko = 0; const test = (nom, f) => { n++; try { f(); if (TABLE) console.log('  ok  ' + nom); } catch (e) { ko++; console.log('  ÉCHEC ' + nom + ' : ' + (e.stack || e).toString().slice(0, 500)); } };
const partie = (g) => { const st = Core.newGame(g); Core.skipTutorial(st); st.raidCd = 1e9; return st; };
const pct = (x) => (x * 100).toFixed(0) + ' %', B = {};

test('bourse : aucun robot ne gagne à coup sûr, et aucun ne s’envole', () => {
  Object.keys(Q.ROBOTS).forEach((r) => { const b = B[r] = Q.bilanBourse(J, r, { graines: 120, capital: 50000, heures: 1 }); if (TABLE) console.log('      ' + r.padEnd(10) + ' médiane ×' + b.mediane.toFixed(2) + ', moyenne ×' + b.moyenne.toFixed(2) + ', perd ' + pct(b.pertes) + ' du temps : ' + Q.ROBOTS[r].n); });
  Object.keys(B).forEach((r) => { assert(B[r].pertes >= 0.2, r + ' : trop peu de risque, ' + pct(B[r].pertes)); assert(B[r].mediane <= 1.4 && B[r].moyenne <= 1.5, r + ' : gagne trop, ×' + B[r].moyenne.toFixed(2)); });
});
test('bourse : acheter et garder ne rapporte rien en moyenne, même la société aux bonnes nouvelles', () => { ['garde', 'carbu'].forEach((r) => assert(B[r].moyenne > 0.85 && B[r].moyenne < 1.1, r + ' ×' + B[r].moyenne)); });
test('bourse : un joueur très riche ne gagne pas plus vite qu’avec une usine', () => {
  const b = Q.bilanBourse(J, 'creux', { graines: 40, capital: 2e6, heures: 2 }); if (TABLE) console.log('      2 M€ en caisse, meilleur robot : ' + Math.round(b.gain) + ' €/min en moyenne'); assert(b.gain < 6000, b.gain + ' €/min');
});
test('bourse : les cours restent vivants pendant 100 heures', () => {
  const st = partie(9), m = {}; X.SYMS.forEach((y) => { m[y.s] = [9, 0]; }); for (let k = 0; k < 72000; k++) { X._bourse(st, 5); X.SYMS.forEach((y) => { const q = st.bourse.p[y.s] / y.p0; assert(isFinite(q) && q > 0); m[y.s][0] = Math.min(m[y.s][0], q); m[y.s][1] = Math.max(m[y.s][1], q); }); }
  X.SYMS.forEach((y) => { assert(m[y.s][0] < 0.8 && m[y.s][1] > 1.2 && m[y.s][1] < 15, y.s + ' : ' + m[y.s]); });
});
test('bourse : plafond par entreprise, achat réduit à ce qui reste, revente toujours possible', () => {
  const st = partie(3); st.money.propre = 1e6; const p = st.bourse.p.DRV, max = X.maxAchat(st, 'DRV'); assert.strictEqual(max, Math.floor(X.BOURSE.plafond / p));
  assert(X.trade(st, 'DRV', 1e9).ok); assert.strictEqual(st.bourse.own.DRV, max); assert(1e6 - st.money.propre <= X.BOURSE.plafond * 1.011); const r = X.trade(st, 'DRV', 10); assert(!r.ok && /Pas plus/.test(r.why)); assert.strictEqual(st.bourse.own.DRV, max);
  assert(X.trade(st, 'DRV', -max).ok && st.bourse.own.DRV === 0); assert(st.money.propre < 1e6, 'aller-retour immédiat : on perd les frais');
});
test('ancienne partie : actions au-delà du plafond et argent gardés, vendables d’un coup', () => {
  const st = partie(4); st.money.propre = 123456; st.money.sale = 9876543; st.bourse.own.LGT = 90000; st.bourse.avg.LGT = 40; st.bourse.p.LGT = 52; const s = Core.deserialize(Core.serialize(st)); assert(s, 'partie relue');
  assert.strictEqual(s.bourse.own.LGT, 90000); assert.strictEqual(s.money.propre, 123456); assert.strictEqual(s.money.sale, 9876543); assert(!X.trade(s, 'LGT', 10).ok, 'pas d’achat de plus'); const r = X.trade(s, 'LGT', -90000); assert(r.ok && r.got > 4.6e6); assert.strictEqual(s.bourse.own.LGT, 0);
});
test('livreur : ses ventes font baisser le cours, qui remonte ensuite', () => {
  const st = partie(5), av = E.bestDistrict(st, 'montre'); for (let k = 0; k < 20; k++) E.peser(st, 'montre', av.d); assert(E.price(st, 'montre', av.d) < av.p, 'le cours baisse'); for (let k = 0; k < 60; k++) E._marche(st); assert(E.price(st, 'montre', av.d) > av.p * 0.8, 'puis il remonte');
});
test('livreur : rentable avec une usine, de moins en moins avec six sur le même produit', () => {
  ['montre', 'coffret'].forEach((p) => { const f = (u) => { const l = Q.livreur(J, p, u, 14, 5).slice(4); return Q.moy(l) / u; }, un = f(1), six = f(6); if (TABLE) console.log('      ' + p + ' : ' + Math.round(un) + ' €/min pour une usine, ' + Math.round(six) + ' chacune à six'); assert(un > 55 * 20, 'le salaire est largement remboursé'); assert(six < un * 0.7, p + ' : ' + six + ' contre ' + un); assert(six > un * 0.35, 'jamais ridicule'); });
});
test('livreur : la même vente par tapis ou par livreur pèse autant', () => {
  const a = partie(6), b = partie(6), T = Object.keys(V.city().props).find((k) => k === 'pl1'); a.money.propre = b.money.propre = 1e6; E.buyProperty(a, T); E.buyProperty(b, T); const d = V.propDef(T).d; E.factoryCtx(a, T).sell('montre'); E.peser(b, 'montre', d); assert.strictEqual(a.market.d[d].montre, b.market.d[d].montre);
});
console.log((ko ? 'ÉCHEC ' : 'OK ') + (n - ko) + '/' + n + ' vérifications économiques'); process.exit(ko ? 1 : 0);
