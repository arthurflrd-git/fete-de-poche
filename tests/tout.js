#!/usr/bin/env node
/* Lance TOUS les tests en parallèle (un processus par jeu) : socle, chaque jeu, tests/jeux/*.test.js, jeux solo.
 *   node tests/tout.js            tout
 *   node tests/tout.js golf bombe seulement ces jeux (simulations + tests propres)
 *   node tests/tout.js --part 1/3  un tiers des suites (pour lancer les trois tiers séparément)
 *   JOBS=2 node tests/tout.js     limite le nombre de processus
 */
'use strict';
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const { makeContext } = require('./run.js');
const argv = process.argv.slice(2), ip = argv.indexOf('--part'), part = ip < 0 ? null : argv.splice(ip, 2)[1].split('/').map(Number);
const only = argv, T = __dirname;
const jobs = [];
const { Core } = makeContext(only.length ? only : null);
const J = path.join(T, 'jeux'), specs = fs.existsSync(J) ? fs.readdirSync(J).filter((f) => f.endsWith('.test.js')) : [];
if (!only.length) {
  jobs.push(['soirée entière', ['run.js', 'soiree']], ['socle', ['run.js', 'socle']]);
  ['carre', 'portes', 'beton'].forEach((n) => jobs.push([n, [n + '.test.js']]));
  fs.readdirSync(T).filter((f) => /^gtc-.*\.test\.js$/.test(f)).forEach((f) => jobs.push([f, [f]]));
}
specs.filter((f) => !only.length || only.indexOf(f.replace('.test.js', '')) >= 0).forEach((f) => jobs.push(['jeux/' + f, [path.join('jeux', f)]]));
Core.order.filter((id) => !only.length || only.indexOf(id) >= 0).forEach((id) => jobs.push(['parties ' + id, ['run.js', id]]));
if (part) jobs.splice(0, jobs.length, ...jobs.filter((_, k) => k % part[1] === part[0] - 1));
const max = Math.max(1, Math.min(+process.env.JOBS || os.cpus().length - 1, 12)), t0 = Date.now();
let live = 0, bad = 0, i = 0, checks = 0;
(function next() {
  while (live < max && i < jobs.length) {
    const [name, args] = jobs[i++], t = Date.now(); let out = ''; live++;
    const p = spawn(process.execPath, [path.join(T, args[0]), ...args.slice(1)], { cwd: path.join(T, '..') });
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => {
      live--; const ok = (out.match(/✓/g) || []).length; checks += ok;
      console.log((code ? '✗ ' : '✓ ') + name.padEnd(28) + ok + ' vérifications, ' + ((Date.now() - t) / 1000).toFixed(1) + ' s');
      if (code) { bad++; const l = out.split('\n').filter((x) => /✗|Error|échec|    at /.test(x)); console.log((l.length ? l : out.split('\n').slice(-15)).slice(0, 14).map((x) => '    ' + x.slice(0, 400)).join('\n')); }
      if (!live && i >= jobs.length) { console.log('\n' + jobs.length + ' suites, ' + checks + ' vérifications en ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s : ' + (bad ? bad + ' en échec' : 'tout est vert.')); process.exit(bad ? 1 : 0); }
      next();
    });
  }
})();
