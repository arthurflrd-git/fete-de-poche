#!/usr/bin/env node
/* Une longue soirée sur UN téléphone : tous les jeux montés puis démontés à la suite (Chrome sans fenêtre, ~1 min).
 * Vérifie : aucune erreur, aucun contexte 3D perdu, rien qui s'accumule (canvas, écouteurs, mémoire). Demande Chrome.
 *   node tests/endurance.e2e.js [secondes par jeu, 0.5 par défaut] */
'use strict';
const N = require('../tools/navigateur.js');
(async () => {
  const S = +process.argv[2] || 0.5, srv = await N.serve(), br = await N.launch(), p = await (await br.createBrowserContext()).newPage(); let bad = 0;
  await N.phone(p, {}); const warn = []; p.on('console', (m) => { if (/WebGL|Too many|context lost/i.test(m.text())) warn.push(m.text().slice(0, 160)); });
  let octets = 0; const cdp = await p.createCDPSession(); await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { octets += e.encodedDataLength; });
  await p.goto(srv.url + '?dev=party&bots=3&count=0', { waitUntil: 'load' });
  await p.waitForFunction(() => window.FDP && FDP.session() && FDP.meta() && FDP.meta().phase === 'intro', { timeout: 30000 });
  await p.evaluate(() => Loader.all());
  const ids = await p.evaluate(() => Catalogue.visible().filter((g) => Core.games[g.id]).map((g) => g.id));
  const mem = async () => { await cdp.send('HeapProfiler.collectGarbage'); const m = await p.metrics(); return [Math.round(m.JSHeapUsedSize / 1e6), m.JSEventListeners, m.Nodes]; };
  const jouer = async (id) => {
    await p.evaluate((g) => { const s = FDP.session(); s.toLobby(); s.start({ mode: 'single', gid: g }); s.next(); }, id);
    await p.waitForFunction((g) => FDP.meta().gid === g && FDP.meta().phase === 'game', { timeout: 8000 }, id); await N.wait(S * 1000);
  };
  const tour = async () => { for (const id of ids) { const n = p.erreurs.length; await jouer(id); const e = p.erreurs.slice(n).filter((x) => !/404/.test(x)); if (e.length) { bad++; console.log('✗ ' + id + ' : ' + e[0]); } } await jouer('reflex'); return mem(); };
  const a = await tour(), b = await tour();
  const cv = await p.evaluate(() => document.querySelectorAll('canvas').length);
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
  ok(true, ids.length + ' jeux enchaînés deux fois ; ' + (octets / 1e6).toFixed(1) + ' Mo téléchargés en tout');
  ok(!warn.length, 'aucun contexte 3D perdu' + (warn.length ? ' : ' + warn.length + ' × ' + warn[0] : ''));
  ok(b[0] < a[0] * 1.25 + 5, 'mémoire après un tour, puis deux : ' + a[0] + ' → ' + b[0] + ' Mo'); ok(b[1] < a[1] + 400, 'écouteurs : ' + a[1] + ' → ' + b[1]); ok(cv <= 6, 'canvas restants : ' + cv + ', nœuds : ' + a[2] + ' → ' + b[2]);
  await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('✗', e.message); process.exit(1); });
