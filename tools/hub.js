#!/usr/bin/env node
/* Recopie le menu « Mes jeux » (site/hub/hub.js, source unique) vers la copie de secours de Forge & Monster's.
 *   node tools/hub.js           copie        node tools/hub.js --check   signale seulement une différence */
'use strict';
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'site', 'hub', 'hub.js'), dst = process.env.FORGE || path.join(__dirname, '..', '..', 'Forge infinie', 'jeu', 'js', 'hub.js');
if (!fs.existsSync(dst)) { console.log('Forge absent de cet ordinateur : rien à faire.'); process.exit(0); }
const same = fs.readFileSync(src).equals(fs.readFileSync(dst));
if (same) console.log('copie à jour');
else if (process.argv.includes('--check')) { console.error('copie différente : lancer node tools/hub.js'); process.exit(1); }
else { fs.copyFileSync(src, dst); console.log('copie mise à jour : ' + dst); }
