#!/usr/bin/env node
/* Bibliothèques locales de Grand Thune City (site/lib, voir docs/TECHNIQUE.md) : copies intactes, licences présentes, aucun serveur extérieur caché. */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const SITE = path.join(__dirname, '..', 'site'), LIB = path.join(SITE, 'lib'), lire = (f) => fs.readFileSync(path.join(SITE, f), 'utf8');
const V = JSON.parse(lire('lib/versions.json')), dit = (t) => console.log('✓ ' + t);

V.forEach((l) => {
  const d = fs.readFileSync(path.join(LIB, l.fichier));
  assert.strictEqual(crypto.createHash('sha512').update(d).digest('base64'), l.sha512, l.fichier + ' a été modifié : reprendre l’original (' + l.source + ')');
}); dit(V.length + ' fichiers identiques aux originaux');

const three = lire('lib/three-r128/three.min.js'); assert(/const e="128"/.test(three.slice(0, 600)), 'three.js doit rester en r128'); assert(/2010-2021 Three\.js Authors/.test(three.slice(0, 200)), 'mention de three.js');
[['three-r128', /three\.js authors/], ['peerjs-1.5.4', /Michelle Bu and Eric Zhang/], ['qrcodejs-1.0.0', /davidshimjs/]].forEach(([d, r]) => assert(r.test(lire('lib/' + d + '/LICENSE.txt')), 'licence de ' + d));
['Bungee', 'Rubik'].forEach((n) => assert(/SIL OPEN FONT LICENSE/i.test(lire('lib/polices/OFL-' + n + '.txt')), 'licence de ' + n));
const pj = lire('lib/peerjs-1.5.4/LICENSE.txt'); ['eventemitter3', 'webrtc-adapter', 'sdp', '@msgpack/msgpack', 'peerjs-js-binarypack'].forEach((n) => assert(pj.includes('----- ' + n + ' -----'), 'licence de ' + n));
dit('licences et mentions présentes');

/* Tout ce que la page demande existe dans le site ; les seules adresses extérieures sont les serveurs de mise en relation de la coop et le menu « Mes jeux ». */
const page = lire('gtc/index.html'), liens = [...page.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => !/^data:/.test(u));
liens.forEach((u) => { assert(!/^(https?:)?\/\//.test(u), 'adresse extérieure dans la page : ' + u); assert(fs.existsSync(path.join(SITE, 'gtc', u.split('?')[0])), 'fichier absent : ' + u); });
const css = lire('lib/polices/gtc.css'); [...css.matchAll(/url\(([^)]+)\)/g)].forEach((m) => assert(fs.existsSync(path.join(LIB, 'polices', m[1])), 'police absente : ' + m[1]));
const m = lire('gtc/js/3d/moteur.js').match(/THREE_URL = '([^']+)'/); assert(m && fs.existsSync(path.join(SITE, 'gtc', m[1])), 'three.js local');
const PERMIS = [/^stun:stun\d?\.l\.google\.com/, /^http:\/\/www\.w3\.org\//], trouves = [];
(function voir(d) { fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const f = path.join(d, e.name); if (e.isDirectory()) return voir(f); if (/\.(js|css|html)$/.test(e.name)) (fs.readFileSync(f, 'utf8').match(/(https?:\/\/|stun:|turn:|wss?:\/\/)[^\s"'`)<>]+/g) || []).forEach((u) => { if (!PERMIS.some((r) => r.test(u))) trouves.push(path.relative(SITE, f) + ' → ' + u); }); }); })(path.join(SITE, 'gtc'));
assert.deepStrictEqual(trouves, [], 'adresse extérieure'); dit(liens.length + ' fichiers de la page trouvés, aucune adresse extérieure dans le jeu');
