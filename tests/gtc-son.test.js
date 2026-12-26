/* Grand Thune City — tests du son (site/gtc/js/audio.js), sans navigateur : node tests/gtc-son.test.js
 * Chaque nom de son joué par le jeu existe ; les sons de la partie 7 bis restent sages (crête, début et fin sans clic) ; les événements reçoivent le bon son. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const DIR = path.join(__dirname, '..', 'site', 'gtc', 'js'), lire = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
/* Faux contexte audio : assez pour fabriquer les sons et noter ceux qui partent. */
const partis = []; function finis() { partis.splice(0).forEach((s) => s.onended && s.onended()); } // les sons courts se terminent aussitôt
function contexte() {
  const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime(v) { this.value = v; } });
  const noeud = () => ({ gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect() {}, disconnect() {}, start() { partis.push(this); }, stop() {} });
  const c = { currentTime: 0, sampleRate: 48000, state: 'running', destination: {}, createBuffer: (n, l, sr) => { const L = [...Array(n)].map(() => new Float32Array(l)); return { length: l, duration: l / sr, getChannelData: (k) => L[k] }; } };
  ['Gain', 'WaveShaper', 'DynamicsCompressor', 'Convolver', 'StereoPanner', 'BiquadFilter', 'BufferSource', 'Oscillator'].forEach((n) => { c['create' + n] = noeud; }); return c;
}
const g = { console, Math, JSON, Date, setTimeout, setInterval, performance }; vm.createContext(g); vm.runInContext(lire('audio.js'), g, { filename: 'audio.js' });
const A = vm.runInContext('BetonAudio', g), ctx = contexte(), T = A._essai(ctx), FX = T.fx, existe = (n) => !!(FX[n] || T.alias[n] && FX[T.alias[n]]);
let nb = 0, rate = 0; function test(nom, f) { try { f(); nb++; console.log('  ok  ' + nom); } catch (e) { rate++; console.log('ÉCHEC ' + nom + '\n ' + String(e.stack).split('\n').slice(0, 5).join('\n ')); } }
const joues = []; A.espion = (n) => joues.push(n); function suivant() { ctx.currentTime += 1; finis(); joues.length = 0; }
console.log('Grand Thune City — le son');

/* Premier argument de chaque appel, puis ses chaînes (sans celles qui servent à comparer). */
function noms(src, re) {
  const L = []; let m; while ((m = re.exec(src))) { let i = m.index + m[0].length, p = 0, q = '', a = ''; for (; i < src.length; i++) { const c = src[i]; if (q) { if (c === q) q = ''; } else if (c === "'" || c === '"') q = c; else if ('([{'.includes(c)) p++; else if (')]}'.includes(c)) { if (!p--) break; } else if (!p && (c === ',' || c === ';')) break; a += c; } a.replace(/[=!]==?\s*'[^']*'/g, '').replace(/'([\w-]+)'/g, (x, n) => L.push(n)); } return L;
}
test('chaque son joué par le jeu existe', () => {
  const vus = {}; for (const f of fs.readdirSync(DIR, { recursive: true }).map(String).filter((x) => x.endsWith('.js'))) {
    const s = lire(f), L = noms(s, /\b(?:S|BetonAudio|A)\.play\(/g); if (/^m\d/.test(path.basename(f))) L.push(...noms(s, /\bson: /g)); if (f === 'audio.js') L.push(...noms(s, /[^.\w](?:play|joueA)\(/g).filter((n) => n !== 'tour_'));
    L.forEach((n) => { (vus[n] = vus[n] || new Set()).add(f); });
  }
  const n = Object.keys(vus), inconnus = n.filter((x) => !existe(x)).map((x) => x + ' (' + [...vus[x]] + ')'); assert(n.length > 60, 'seulement ' + n.length + ' noms trouvés'); assert.deepStrictEqual(inconnus, []);
  for (const t of ['confettis', 'mousse', 'petards', 'vigile']) assert(existe('tour_' + t), t);
});
test('sons nouveaux : pas de clic, crête sous −9 dB, mémoire sous 14 Mo', () => {
  let oct = 0; for (const n in FX) { if (!FX[n].z) continue; assert(FX[n].v * 0.9 * 0.9 * 0.8 < 0.355, n + ' trop fort'); for (let k = 0; k < (FX[n].n || 1); k++) { const b = T.sonFx(n, k).b, d = b.getChannelData(0); oct += d.length * 4; assert(Math.abs(d[0]) < 0.03 && Math.abs(d[d.length - 1]) < 0.01, n + ' : clic'); assert(d.every(isFinite), n); } }
  for (const [n, b] of T.boucles()) if (/^monde/.test(n)) { const s = b.batit().b, d = s.getChannelData(0); let m = 0; for (let i = 1; i < d.length; i++) m = Math.max(m, Math.abs(d[i] - d[i - 1])); assert(Math.abs(d[0] - d[d.length - 1]) <= m, n + ' : raccord'); oct += d.length * 4; }
  assert(oct < 17.5e6, 'tout à la fois : ' + oct); for (let i = 0; i < 450; i++) T.tic(); assert(T.voix().octets < 14e6, 'après 45 s, ce qui ne sert plus est oublié : ' + T.voix().octets);
});
test('chaque événement du large reçoit son propre son', () => {
  T.tic(); const son = (d) => { const e = { type: 'large', data: d }; A.evenement(e, null); return d.son; };
  assert.deepStrictEqual([son({ k: 'decolle', son: 'nitro' }), son({ k: 'para', son: 'esquive' }), son({ k: 'parapose', son: 'nav' }), son({ k: 'largue', son: 'esquive' }), son({ k: 'pose', eau: true, son: 'eau' }), son({ k: 'pose', eau: false, son: 'nav' }), son({ k: 'saut', son: 'nav' })], ['decolle', 'voile', 'poseok', 'largue', 'amerrit', 'atterrit', 'nav']);
  suivant(); A.evenement({ type: 'large', data: { k: 'recep', f: 0.8 } }); A.evenement({ type: 'large', data: { k: 'colis', p: 70 } }); assert.deepStrictEqual(joues, ['recep', 'colis']);
  A.evenement({ type: 'klaxon', data: { x: 1, y: 2 } }); A.evenement({ type: 'inconnu' }); suivant(); A.play('horn', { type: 'berline', loin: 0.3, vol: 0.6 }); assert.deepStrictEqual(joues, ['klaxonrue']); suivant(); A.play('horn'); assert.deepStrictEqual(joues, ['horn']);
});
test('usine et défense : pose, ventes espacées, tours, vague', () => {
  const cells = Array(48).fill(null), grid = { w: 8, h: 6, cells, pw: { prod: 5, cons: 2, ratio: 1 } }, st = { rt: { peds: [], cars: [] }, props: { a: { grid } }, clock: 600, day: 1 }, o = { st, x: 0, y: 0, usine: 'a', interieur: true };
  const tour = (n, f) => { for (let i = 0; i < n; i++) { ctx.currentTime += 0.05; finis(); if (f) f(i); A.loops(0, 0, false, o); T.tic(); } };
  tour(4); suivant(); cells[3] = { t: 'tapis', items: [] }; A.play('place'); ctx.currentTime += 1; cells[4] = { t: 'presse', made: 0 }; A.play('place'); ctx.currentTime += 1; A.play('place'); assert.deepStrictEqual(joues.filter((n) => /^p/.test(n)), ['pose_tapis', 'pose_machine', 'place']);
  joues.length = 0; tour(200, () => A.play('coin')); const v = joues.filter((n) => n === 'vente').length; assert(v >= 3 && v <= 9, 'ventes en 10 s : ' + v); assert(!joues.includes('coin'));
  o.usine = null; o.td = true; st.raid = { td: { wave: 0, lives: 10, phase: 'build', bt: 3.5, tw: [[1, 1, 'confettis', 1, 0], [2, 2, 'petards', 1, 0]], en: [] } }; joues.length = 0; const td = st.raid.td;
  tour(80, () => { td.bt -= 0.05; }); assert.strictEqual(joues.filter((n) => n === 'vague').length, 1); td.phase = 'wave'; td.en = [[1, 'agent', 0, 9, 0], [2, 'agent', 0, 9, 0]]; tour(4); td.tw[0][4] = 0.45; tour(2); td.tw[1][4] = 1.6; tour(2); td.en.pop(); tour(2); td.phase = 'build'; td.bt = 12; tour(2);
  for (const n of ['tour_confettis', 'tour_petards', 'fuite', 'vaguefin']) assert(joues.includes(n), n + ' absent : ' + joues); o.td = false; joues.length = 0; tour(3); A.play('coin'); assert(joues.includes('coin'), 'dehors, la pièce sonne comme avant');
});
console.log(nb + ' réussis, ' + rate + ' échec(s)'); process.exit(rate ? 1 : 0);
