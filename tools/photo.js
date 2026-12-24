#!/usr/bin/env node
/* Photographie un jeu sur un faux téléphone, joué par des robots.
 *   node tools/photo.js golf                         portrait, 3 robots, photos à 4, 12 et 25 s
 *   node tools/photo.js golf --at 3,8,20 --bots 7    autres instants, autre nombre de robots
 *   --paysage   --petit (360 × 640)   --dpr 2   --theme noel   --out dossier
 *   --moi       mon joueur n'est PAS un robot (pour voir l'interface qui attend un geste)
 *   --q "opt_mode=course&level=fort"   paramètres d'URL en plus (options du jeu…)
 *   --js "code"  exécuté dans la page avant chaque photo (ex. un clic)
 *   --page accueil|salon                photo de l'accueil / du salon au lieu d'un jeu
 *   --intro     photographie aussi l'écran de règles
 * Les instants sont comptés depuis le début du jeu (après l'intro). Affiche les erreurs JavaScript et les images/s mesurées. */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const N = require('./navigateur.js');
const A = process.argv.slice(2), id = A[0] && !A[0].startsWith('--') ? A[0] : null;
const arg = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1]; }, has = (k) => A.indexOf('--' + k) >= 0;
(async () => {
  const out = path.resolve(arg('out', path.join(os.tmpdir(), 'fdp-photos'))); fs.mkdirSync(out, { recursive: true });
  const srv = await N.serve(), br = await N.launch(); let code = 0;
  try {
    const p = await br.newPage(); await N.phone(p, { landscape: has('paysage'), small: has('petit'), dpr: +arg('dpr', 1) });
    const pg = arg('page', ''), name = (id || pg) + (has('paysage') ? '-paysage' : '') + (has('petit') ? '-petit' : '') + (has('moi') ? '-moi' : '');
    let u = srv.url + (pg === 'accueil' ? '?x=1' : pg === 'salon' ? '?dev=lobby&bots=' + arg('bots', 3) : '?dev=' + id + '&bots=' + arg('bots', 3) + (has('moi') ? '' : '&auto=1') + '&theme=' + arg('theme', 'printemps'));
    if (arg('q')) u += '&' + arg('q');
    await p.goto(u, { waitUntil: 'load' }); 
    const snap = async (t) => { const f = path.join(out, name + '-' + t + '.png'); await p.screenshot({ path: f }); console.log(f); };
    if (!pg) {
      await p.waitForFunction(() => window.FDP && FDP.meta() && FDP.meta().phase !== 'lobby', { timeout: 20000 });
      if (has('intro')) { await p.evaluate(() => { const S = FDP.session(); S._tick = S.tick; S.tick = () => {}; }); await N.wait(900); await snap('intro'); await p.evaluate(() => { const S = FDP.session(); S.tick = S._tick; }); }
      await p.evaluate(() => FDP.session().next());
      await p.waitForFunction(() => FDP.meta().phase === 'game', { timeout: 20000 });
    }
    const t0 = Date.now(), js = arg('js');
    await p.evaluate(() => { window._n = 0; (function f() { window._n++; requestAnimationFrame(f); })(); window._t = performance.now(); });
    for (const t of String(arg('at', pg ? '1' : '4,12,25')).split(',').map(Number)) {
      await N.wait(Math.max(0, t * 1000 - (Date.now() - t0)));
      if (js) { await p.evaluate(js); await N.wait(350); }
      await snap(t + 's');
    }
    console.log(await p.evaluate(() => Math.round(window._n / (performance.now() - window._t) * 1000) + ' images/s (rendu logiciel, sans carte graphique) ; phase ' + (window.FDP && FDP.meta() ? FDP.meta().phase : '-') + ' ; débordement horizontal : ' + (document.documentElement.scrollWidth > innerWidth + 1)));
    if (p.erreurs.length) { code = 1; console.log('ERREURS :\n' + [...new Set(p.erreurs)].slice(0, 8).join('\n')); } else console.log('aucune erreur JavaScript');
  } catch (e) { code = 1; console.error(e.message); }
  await br.close(); srv.close(); process.exit(code);
})();
