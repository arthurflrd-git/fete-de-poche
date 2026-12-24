#!/usr/bin/env node
/* Change le numéro de version du site (catalogue.js + tous les ?v= d'index.html) : les téléphones rechargent
 * alors tous les fichiers ensemble, sans mélange entre ancienne et nouvelle version.
 *   node tools/version.js            → date + heure
 *   node tools/version.js 2026.1     → valeur choisie */
'use strict';
const fs = require('fs'), path = require('path');
const S = path.join(__dirname, '..', 'site');
const v = process.argv[2] || new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
const c = path.join(S, 'js/catalogue.js'), h = path.join(S, 'index.html');
fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace(/VERSION: '[^']*'/, "VERSION: '" + v + "'"));
fs.writeFileSync(h, fs.readFileSync(h, 'utf8').replace(/((?:src|href)=")((?:js|css|hub)\/[^"?]+)(?:\?v=[^"]*)?"/g, (_, a, u) => a + u + '?v=' + v + '"'));
console.log('version ' + v);
