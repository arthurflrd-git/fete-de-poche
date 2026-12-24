#!/usr/bin/env node
/* Mesure de la force des robots par niveau (Facile / Normal / Fort), jeu par jeu.
 *   node tests/botlevels.js            → tous les jeux, 24 parties chacun
 *   node tests/botlevels.js kart 40    → un jeu, 40 parties
 * Chaque partie : 4 robots (1 facile, 1 fort, 2 normaux, places tirées au hasard).
 * Affiche le rang moyen (1 = toujours premier) de chaque niveau et le % de victoires.
 * --check : échoue si un jeu n'ordonne pas fort < normal < facile (avec une marge).
 */
'use strict';
process.env.GRAINE = process.env.GRAINE || 'hasard';
const { makeContext } = require('./run.js');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const CHECK = process.argv.includes('--check');
const { Core, errors } = makeContext();
const ids = args[0] && args[0] !== 'all' ? [args[0]] : Core.order.filter((id) => Core.games[id].bot);
const reps = +args[1] || 24;

function play(gid) {
  const io = { sendTo() {}, broadcast() {} };
  const s = Core.createSession(io);
  const lv = ['facile', 'fort', 'normal', 'normal'].sort(() => Math.random() - 0.5);
  const players = lv.map((l, i) => ({ pid: i === 0 ? 'h' : 'b' + i, name: 'R' + i, color: '#f00', skin: 'robot', connected: true, bot: true, level: l }));
  s.setPlayers(players);
  if (!s.start({ mode: 'single', gid })) throw new Error(s.error);
  let t = 0;
  while (s.phase !== 'final' && t < 60 * 30) { s.tick(0.05); t += 0.05; }
  if (s.phase !== 'final') throw new Error('pas fini');
  const rk = s.lastResult.ranking;
  const out = {};
  players.forEach((p) => { (out[p.level] = out[p.level] || []).push(rk.indexOf(p.pid) + 1); });
  return out;
}

let bad = 0;
console.log('jeu          facile  normal  fort    | victoires facile/fort');
ids.forEach((gid) => {
  const acc = { facile: [], normal: [], fort: [] }, wins = { facile: 0, fort: 0 };
  for (let k = 0; k < reps; k++) {
    const r = play(gid);
    for (const l in r) acc[l].push(...r[l]);
    if (r.facile[0] === 1) wins.facile++;
    if (r.fort[0] === 1) wins.fort++;
  }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const f = avg(acc.facile), n = avg(acc.normal), s = avg(acc.fort);
  // facile doit être nettement le plus faible ; fort au moins aussi bon que normal (les jeux de chance restent serrés)
  const ok = f > n + 0.15 && f > s + 0.3 && s < n + 0.2;
  if (!ok) bad++;
  console.log(gid.padEnd(12) + ' ' + f.toFixed(2).padEnd(7) + ' ' + n.toFixed(2).padEnd(7) + ' ' + s.toFixed(2).padEnd(7) + ' | ' +
    Math.round(wins.facile / reps * 100) + '% / ' + Math.round(wins.fort / reps * 100) + '%' + (ok ? '' : '   ← à régler'));
});
if (errors.length) { console.log('erreurs : ' + errors.slice(0, 3).join(' | ')); process.exit(1); }
if (CHECK && bad) { console.log(bad + ' jeu(x) mal ordonné(s)'); process.exit(1); }
