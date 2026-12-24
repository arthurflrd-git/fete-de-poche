#!/usr/bin/env node
/* Écrit docs/JEUX.md (liste complète des jeux) à partir du catalogue et des déclarations des jeux : rien à tenir à jour à la main.
 *   node tools/liste.js          écrit le fichier
 *   node tools/liste.js --check  vérifie qu'il est à jour (code 1 sinon) */
'use strict';
const fs = require('fs'), path = require('path');
const { Core, Catalogue } = require('../tests/run.js').makeContext(null);
const MODE = { solo: 'Chacun pour soi', coop: 'Coopération', equipes: 'Équipes', bluff: 'Rôles secrets', mixte: 'Mixte' };
const oneLine = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
function fiche(g) {
  const d = Core.games[g.id], steps = (d && d.steps) || g.steps || [];
  let s = '### ' + g.n + '\n\n' + g.desc + '\n\n- **Joueurs** : ' + g.min + ' à ' + g.max + ' · **Durée** : ' + Catalogue.durLabel(g) + ' · **Mode** : ' + MODE[g.mode] +
    (g.mode2 ? ' (' + MODE[g.mode2].toLowerCase() + ' à deux)' : '') + ' · **Identifiant** : `' + g.id + '`\n';
  if (steps.length) s += '- **Règles** : ' + steps.map((x) => oneLine(Array.isArray(x) ? x[1] : x.t || x)).join(' → ') + '\n';
  if (d && d.how) s += '- **Commandes** : ' + oneLine(d.how) + '\n';
  if (d && d.options && d.options.length) s += '- **Options** : ' + d.options.map((o) => (o.label || o.name || o.id).toLowerCase()).join(', ') + '\n';
  return s + '\n';
}
const G = Catalogue.GAMES, vis = G.filter((g) => !g.hidden && !g.retired), ret = G.filter((g) => g.retired);
const txt = '# Les jeux de Fête de poche\n\n> Fichier produit par `node tools/liste.js` à partir de `site/js/catalogue.js`. Ne pas le modifier à la main.\n\n' +
  '## Nouveautés (' + vis.filter((g) => g.nouveau).length + ')\n\n' + vis.filter((g) => g.nouveau).map(fiche).join('') +
  '## Les classiques (' + vis.filter((g) => !g.nouveau).length + ')\n\n' + vis.filter((g) => !g.nouveau).map(fiche).join('') +
  '## Petits jeux rapides (' + ret.length + ')\n\nIls restent jouables depuis le catalogue, mais ne sortent pas au hasard dans une soirée.\n\n' + ret.map((g) => '- **' + g.n + '** (`' + g.id + '`) : ' + g.desc).join('\n') + '\n';
const F = path.join(__dirname, '..', 'docs', 'JEUX.md');
if (process.argv.includes('--check')) { const ok = fs.existsSync(F) && fs.readFileSync(F, 'utf8').replace(/\r\n/g, '\n') === txt; console.log(ok ? 'docs/JEUX.md est à jour' : 'docs/JEUX.md est périmé : node tools/liste.js'); process.exit(ok ? 0 : 1); }
fs.writeFileSync(F, txt); console.log('docs/JEUX.md : ' + vis.length + ' + ' + ret.length + ' jeux');
