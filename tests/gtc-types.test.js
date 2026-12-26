#!/usr/bin/env node
/* Grand Thune City : vérification automatique des types (TypeScript, checkJs), sans rien convertir. Voir docs/TECHNIQUE.md.
 *   node tests/gtc-types.test.js        → niveau 1 sur tous les modules de règles, niveau 2 (valeurs vides) sur les modules essentiels
 * TypeScript n'est qu'un outil de développement : s'il n'est pas installé (npm install), l'essai est sauté.
 */
'use strict';
const { spawnSync } = require('child_process'), path = require('path'), fs = require('fs');
const RACINE = path.join(__dirname, '..');
/* Modules tenus au niveau 2. Pour en ajouter un : corriger ses remarques, puis l'inscrire ici. */
const STRICTS = ['regions.js', 'core.js', 'm3-eco.js', 'm5-coop.js', 'm6-empire.js', 'm11-voyage.js', 'coop-net.js', 'regions/port-lagune.js'];

let tsc; try { tsc = path.join(path.dirname(require.resolve('typescript/package.json', { paths: [RACINE] })), 'bin', 'tsc'); } catch (e) { tsc = null; }
if (!tsc || !fs.existsSync(tsc)) { console.log('  --  types : TypeScript absent, vérification sautée (npm install pour l’activer)'); process.exit(0); }

function passer(projet, options) {
  const r = spawnSync(process.execPath, [tsc, '-p', projet, '--pretty', 'false'].concat(options || []), { cwd: RACINE, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.error) throw r.error;
  const lignes = (r.stdout + r.stderr).split(/\r?\n/).filter((l) => /error TS\d+/.test(l));
  if (r.status && !lignes.length) throw new Error('TypeScript n’a pas pu travailler : ' + (r.stdout + r.stderr).slice(0, 400));
  return lignes;
}
let ko = 0;
function test(nom, f) { try { const l = f(); if (l.length) { ko++; console.error('ÉCHEC ' + nom + ' : ' + l.length + ' remarque(s)\n    ' + l.slice(0, 20).map((x) => x.slice(0, 400)).join('\n    ')); } else console.log('✓ ' + nom); } catch (e) { ko++; console.error('ÉCHEC ' + nom + '\n', e); } }

test('niveau 1 : tous les modules de règles', () => passer('jsconfig.json'));
test('niveau 2 (valeurs vides) : ' + STRICTS.join(', '), () => passer('jsconfig.json', ['--strictNullChecks']).filter((l) => STRICTS.some((f) => l.replace(/\\/g, '/').startsWith('site/gtc/js/' + f + '('))));
/* L'essai doit vraiment voir les fautes : une faute de frappe volontaire est signalée. */
test('une faute de frappe est bien signalée', () => {
  const f = path.join(RACINE, 'types', '.essai-' + process.pid + '.js'), c = f + 'on';
  fs.writeFileSync(f, "/** @param {Partie} st */\nfunction essaiFaute(st) { return st.money.propres + BetonEco.xpNeed('dix'); }\n");
  fs.writeFileSync(c, JSON.stringify({ extends: '../jsconfig.json', files: ['gtc.d.ts', path.basename(f)], include: ['../site/gtc/js/*.js', '../site/gtc/js/regions/*.js'], exclude: ['../site/gtc/js/render.js', '../site/gtc/js/ui.js', '../site/gtc/js/scene-ui.js', '../site/gtc/js/audio.js'] }));
  try { const l = passer(c).filter((x) => x.includes('.essai-')); return l.some((x) => /propres/.test(x)) ? [] : ['faute non vue : ' + l.join(' | ')]; }
  finally { fs.unlinkSync(f); fs.unlinkSync(c); }
});
if (ko) process.exitCode = 1;
