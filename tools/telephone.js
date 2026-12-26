#!/usr/bin/env node
/* Essayer la version locale sur un vrai téléphone, sans rien publier.  Mode d'emploi : docs/ESSAI-TELEPHONE.md
 *   node tools/telephone.js               ouvre sur ce PC une page avec un code QR à scanner
 *   --port 8080     --ip 192.168.1.20 (si l'adresse trouvée n'est pas la bonne)     --sans-page
 * Sert le dossier site/ sur le réseau de la maison seulement. Les mesures affichées sur le téléphone sont ajoutées ici, au vol :
 * aucun fichier du jeu n'est modifié. Les relevés restent sur ce PC (tools/telephone/releves/, ignoré par git). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), dgram = require('dgram');
const SITE = path.join(__dirname, '..', 'site'), ICI = path.join(__dirname, 'telephone'), RELEVES = path.join(ICI, 'releves');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
/* L'adresse de ce PC sur la box : celle que le système choisirait pour sortir. Rien n'est envoyé. */
const adresse = () => new Promise((ok) => {
  const s = dgram.createSocket('udp4'), autre = () => { const l = Object.values(os.networkInterfaces()).flat().filter((x) => x.family === 'IPv4' && !x.internal).map((x) => x.address); return l.find((x) => x.startsWith('192.168.')) || l[0] || '127.0.0.1'; };
  s.on('error', () => { s.close(); ok(autre()); }); s.connect(9, '192.0.2.1', () => { const a = s.address().address; s.close(); ok(a && a !== '0.0.0.0' ? a : autre()); });
});
exports.lancer = async (o) => {
  o = o || {}; const ip = o.ip || await adresse(), releves = []; let url = '';
  const repondre = (r, code, type, d) => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); r.end(d); };
  const traiter = (q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/__essai/releve' && q.method === 'POST') {
      let t = ''; q.on('data', (d) => { t += d; if (t.length > 2e5) q.destroy(); }); q.on('end', () => {
        let m; try { m = JSON.parse(t); } catch (e) { return repondre(r, 400, 'text/plain', ''); }
        const i = releves.findIndex((x) => x.id === m.id); if (i < 0) releves.push(m); else releves[i] = m; if (releves.length > 20) releves.shift();
        if (/^[a-z0-9]{6,20}$/.test(m.id || '')) { fs.mkdirSync(RELEVES, { recursive: true }); fs.writeFileSync(path.join(RELEVES, new Date().toISOString().slice(0, 10) + '-' + m.id + '.json'), JSON.stringify(m, null, 1)); } repondre(r, 204, 'text/plain', '');
      }); return;
    }
    if (u === '/__essai/releves.json') return repondre(r, 200, TYPES['.json'], JSON.stringify({ url: url, releves: releves }));
    let base = SITE, f = decodeURIComponent(u); if (f === '/__essai/' || f === '/__essai/mesure.js') { base = ICI; f = f === '/__essai/' ? 'page.html' : 'mesure.js'; }
    f = path.normalize(path.join(base, f)); if (f !== base && !f.startsWith(base + path.sep)) return repondre(r, 403, 'text/plain', ''); if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, d) => {
      if (e) return repondre(r, 404, 'text/plain', 'absent'); if (f === path.join(SITE, 'gtc', 'index.html')) d = d.toString('utf8').replace('</title>', '</title>\n<script src="/__essai/mesure.js"></script>'); // avant le jeu : le chronomètre part du début
      repondre(r, 200, TYPES[path.extname(f)] || 'application/octet-stream', d);
    });
  };
  /* Deux portes seulement : la box (téléphone) et ce PC lui-même. Ni les machines virtuelles ni les autres réseaux. */
  const ouvrir = (h, p) => new Promise((ok, ko) => { const s = http.createServer(traiter); s.on('error', ko); s.listen(p, h, () => ok(s)); });
  let port = o.port == null ? 8080 : o.port, a; for (let n = 0; ; n++) try { a = await ouvrir(ip, port); break; } catch (e) { if (e.code !== 'EADDRINUSE' || n > 9) throw e; port++; }
  port = a.address().port; const b = ip === '127.0.0.1' ? null : await ouvrir('127.0.0.1', port).catch(() => null); url = 'http://' + ip + ':' + port + '/gtc/';
  return { url: url, page: 'http://' + (b ? '127.0.0.1' : ip) + ':' + port + '/__essai/', releves: releves, close: () => { a.close(); if (b) b.close(); } };
};
if (require.main === module) (async () => {
  const A = process.argv, arg = (n) => { const i = A.indexOf('--' + n); return i < 0 ? null : A[i + 1]; };
  const s = await exports.lancer({ ip: arg('ip'), port: arg('port') ? +arg('port') : null });
  console.log('\n  Sur le téléphone (même Wi-Fi) :  ' + s.url + '\n  Code QR et mesures sur ce PC  :  ' + s.page + '\n\n  Ctrl + C pour arrêter. Rien n’est publié.\n');
  if (!A.includes('--sans-page')) { const c = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', s.page]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [s.page]]; require('child_process').spawn(c[0], c[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); }
})().catch((e) => { console.error('Impossible de démarrer : ' + e.message); process.exit(1); });
