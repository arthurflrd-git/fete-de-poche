/* Chantier et secteurs, sans navigateur : ordre, temps limité, annulation, libération. node tests/gtc-chargement.test.js */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
let horloge = 0, n = 0; const ok = (nom, f) => { f(); n++; console.log('  ok  ' + nom); };
const code = fs.readFileSync(path.join(__dirname, '../site/gtc/js/3d/chantier.js'), 'utf8');
function neuf() {
  const programmes = [], props = new Map(), appels = { init: 0 };
  const gl = { ACTIVE_UNIFORMS: 1, LINK_STATUS: 2, getExtension: () => ({}), isContextLost: () => false, getProgramInfoLog: () => '' };
  Object.setPrototypeOf(gl, { getProgramParameter: (p, k) => (k === 0x91B1 ? p.pret : k === 1 ? 5 : true) });
  class Reglages { constructor(g, p) { this.n = g.getProgramParameter(p, 1); } }
  const renderer = { debug: {}, info: { programs: programmes }, shadowMap: { enabled: false }, getContext: () => gl, getRenderTarget: () => null, setRenderTarget() {}, initTexture() { appels.init++; }, properties: { get: (m) => { if (!props.has(m)) props.set(m, {}); return props.get(m); } },
    compile(scene) { scene.traverse((o) => { if (programmes.some((p) => p.m === o.material)) return; let u; const p = { m: o.material, program: { pret: false }, getUniforms: () => u || (u = new Reglages(gl, p.program)) }; p.premier = p.getUniforms(); programmes.push(p); }); } };
  const scene = { traverse() {}, traverseVisible() {} }, GTC3D = {};
  new Function('GTC3D', 'performance', code)(GTC3D, { now: () => horloge });
  return { C: GTC3D.creerChantier({ THREE: { PointLight: class {} } }, renderer, scene, {}), programmes, props, appels };
}
const duree = (ms, l, nom, k) => (function* () { for (let i = 0; i < k; i++) { horloge += ms; l.push(nom); yield; } })();

ok('le temps donné est respecté : une étape commencée finit, la suivante attend', () => { const { C } = neuf(), l = []; C.tache('a', duree(4, l, 'a', 10)); C.avancer(10); assert.equal(l.length, 3); C.avancer(1); assert.equal(l.length, 4); });
ok('le rang décide, et la fin est annoncée une seule fois', () => { const { C } = neuf(), l = []; let f = 0; C.tache('loin', duree(1, l, 'loin', 2), { rang: 5 }); C.tache('près', duree(1, l, 'près', 2), { rang: 1, fin: () => f++ }); while (C.reste()) C.avancer(100); assert.deepEqual(l, ['près', 'près', 'loin', 'loin']); assert.equal(f, 1); });
ok('une tâche en attente laisse travailler les autres', () => { const { C } = neuf(), l = []; let libre = false; C.tache('attend', (function* () { while (!libre) yield C.ATTENTE; l.push('attend'); })(), { rang: 0 }); C.tache('b', duree(1, l, 'b', 2), { rang: 3 }); C.avancer(50); assert.deepEqual(l, ['b', 'b']); libre = true; C.avancer(50); assert.equal(l[2], 'attend'); });
ok('annuler un groupe arrête ses tâches et passe par leur nettoyage', () => { const { C } = neuf(), l = []; C.tache('r', (function* () { try { for (;;) yield; } finally { l.push('rangé'); } })(), { groupe: 'region' }); C.tache('g', duree(1, l, 'g', 1)); C.avancer(0); C.annuler('region'); while (C.reste()) C.avancer(9); assert.deepEqual(l.sort(), ['g', 'rangé']); });
ok('une tâche qui échoue ne bloque pas les suivantes', () => { const { C } = neuf(), l = [], e = console.error; console.error = () => {}; C.tache('x', (function* () { throw new Error('essai'); })()); C.tache('y', duree(1, l, 'y', 1)); C.avancer(50); console.error = e; assert.deepEqual(l, ['y']); });

ok('programmes : rien n’est lu avant que la carte graphique ait fini, puis les vrais réglages reviennent', () => {
  const { C, programmes, props } = neuf(), m = { uuid: '1' }; C.demander([{ material: m, geometry: {} }]); let fini = 0; C.tache('p', C.programmes(), { fin: () => fini++ });
  assert.equal(programmes[0].premier.n, 0); C.avancer(5); assert.equal(fini, 0); programmes[0].program.pret = true; C.avancer(5); assert.equal(fini, 1); assert.equal(programmes[0].getUniforms().n, 5); assert.equal(props.get(m).__version, -1);
});
ok('programmes : on n’attend pas ceux demandés plus tard ; un même objet n’est demandé qu’une fois', () => {
  const { C, programmes } = neuf(), a = { material: { uuid: '1' }, geometry: {} }; C.demander([a]); let fini = 0; C.tache('p', C.programmes(), { fin: () => fini++ }); C.avancer(1); assert.equal(C.demander([a]), 0); C.demander([{ material: { uuid: '2' }, geometry: {} }]);
  programmes[0].program.pret = true; C.avancer(5); assert.equal(fini, 1); assert.equal(C.enCours(), 1);
});
ok('textures : chacune n’est envoyée qu’une fois', () => { const { C, appels } = neuf(), t = [{ image: {}, version: 1 }, { image: {}, version: 1 }], lire = () => ({ textures: t }); for (let i = 0; i < 2; i++) { C.tache('t', C.textures({}, lire)); while (C.reste()) C.avancer(9); } assert.equal(appels.init, 2); });

function ville(o) { const x = neuf(), l = { faits: [], rendus: [] }, p = { x: 200, y: 200 }; const S = x.C.secteurs(Object.assign({ n: 8, cote: 1, pas: 400, foyer: () => p, construire: function* (s) { l.faits.push(s.id); s.mailles = [1]; yield; }, liberer: (s) => { l.rendus.push(s.id); s.mailles = []; } }, o)); return { C: x.C, S, l, p, tout() { let k = 0; while (x.C.reste() && k++ < 9999) x.C.avancer(5); } }; }
ok('secteurs : du plus proche au plus lointain, sans doublon, la ville entière', () => { const v = ville(); v.S.lancer(); v.S.lancer(); v.tout(); assert.equal(v.l.faits.length, 64); assert.equal(new Set(v.l.faits).size, 64); const d = v.l.faits.map((i) => v.S.distance(v.S.liste[i], v.p)); for (let i = 1; i < 64; i++) assert.ok(d[i] >= d[i - 1] - 1e-9); });
ok('secteurs : si le joueur se déplace, la suite se construit autour de lui', () => { const v = ville(); v.S.lancer(); v.C.avancer(0); v.p.x = v.p.y = 3000; v.C.avancer(0); v.C.avancer(0); v.C.avancer(0); assert.ok(v.l.faits.includes(63)); assert.ok(v.l.faits.length < 6); });
ok('secteurs : le lointain est rendu, puis reconstruit au retour ; jamais trop en mémoire', () => {
  const v = ville({ charge: 600, libere: 1040 }), pres = () => v.S.liste.filter((s) => s.etat === 2).length; let max = 0;
  for (let t = 0; t < 3; t++) for (const x of [200, 1000, 1800, 3000, 1800, 1000]) { v.p.x = v.p.y = x; v.S.maj(1); v.tout(); max = Math.max(max, pres()); assert.ok(v.S.prets(600)); v.S.liste.forEach((s) => assert.ok(s.etat !== 2 || v.S.distance(s, v.p) <= 1040)); }
  assert.ok(max < 40, max + ' secteurs'); assert.equal(v.l.faits.length - v.l.rendus.length, pres());
});
ok('secteurs : une zone tampon évite de reconstruire en boucle au bord', () => { const v = ville({ charge: 600, libere: 1040 }); v.S.maj(1); v.tout(); const a = v.l.faits.length; for (let i = 0; i < 20; i++) { v.p.x = 200 + i % 2 * 160; v.S.maj(1); v.tout(); } assert.ok(v.l.faits.length - a <= 4); assert.equal(v.l.rendus.length, 0); });
ok('secteurs : construction interrompue, le secteur redevient libre', () => { const v = ville(); v.S.lancer(); v.C.avancer(0); assert.equal(v.S.liste.filter((s) => s.etat === 1).length, 1); v.C.annuler('region'); assert.equal(v.S.liste.filter((s) => s.etat === 1).length, 0); assert.equal(v.S.occupe, false); v.S.lancer(); v.tout(); assert.ok(v.S.prets(Infinity)); });
console.log(n + ' vérifications');
