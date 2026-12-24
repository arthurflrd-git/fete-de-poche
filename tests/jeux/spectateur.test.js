#!/usr/bin/env node
/* Un spectateur (retardataire, grand écran) ne reçoit jamais les secrets du joueur qu'il suit : mots, rôle, indices, votes en cours. */
'use strict';
const { makeContext } = require('../run.js');
const IDS = ['intrus', 'saboteur', 'minuit', 'dessin', 'mime', 'quiferait', 'cachette'];
const { Core, errors } = makeContext(IDS);
const INTERDIT = {
  intrus: (d) => /^(mot|indice|debat|vote|choix|sauve)$/.test(d.ph) && ['x', 'w', 'mis', 'v', 'opts'].some((k) => k in d),
  saboteur: (d) => !/^(film|fin)$/.test(d.ph) && (d.me.r || d.me.pal.length || d.me.notes.length || d.me.used || d.me.lens || d.my),
  minuit: (d) => d.my && (d.my.f.length || d.my.c.length || Object.keys(d.my.cv).length),
  dessin: (d) => /^(choix|dessin|devine)$/.test(d.ph) && ('w' in d || 'ch' in d),
  cachette: (d) => /^(cache|run)$/.test(d.ph) && ('c' in d || (d.ph === 'cache' && d.H.length > 0)),
  mime: (d) => d.ph === 'mime' && ('w' in d || 'good' in d),
  quiferait: (d) => 'me' in d || (d.ph === 'vote' && Object.keys(d.c).length)
};
let bad = 0;
for (const gid of IDS) for (const n of [2, 5]) {
  let vus = 0, fuites = 0, prive = 0;
  const s = Core.createSession({ broadcast() {}, sendTo(pid, m) {
    if (m.t !== 'g') return; const d = JSON.parse(JSON.stringify(m.d));
    if (pid === 'p9') { vus++; if (INTERDIT[gid](d)) fuites++; } else if (INTERDIT[gid](d)) prive++;
  } });
  const P = Array.from({ length: n }, (_, i) => ({ pid: i ? 'b' + i : 'h', name: 'J' + i, color: '#f00', skin: 'chat', connected: true, bot: true }));
  s.setPlayers(P); if (!s.start({ mode: 'single', gid })) throw new Error(gid + ' : ' + s.error);
  s.setPlayers(P.concat({ pid: 'p9', name: 'Vue', color: '#0f0', skin: 'chat', connected: true })); // arrive après le début
  let t = 0; while (s.phase !== 'final' && t < 1500) { s.tick(0.05); t += 0.05; }
  const ok = s.phase === 'final' && vus > 20 && !fuites && prive > 0; if (!ok) bad++;
  console.log((ok ? '✓ ' : '✗ ') + gid + ' à ' + n + ' : ' + vus + ' messages au spectateur, ' + fuites + ' secret (les joueurs, eux, en reçoivent : ' + (prive > 0 ? 'oui' : 'NON') + ')');
}
if (errors.length) { console.log('✗ erreurs : ' + errors.slice(0, 3).join(' | ')); bad++; }
process.exit(bad ? 1 : 0);
