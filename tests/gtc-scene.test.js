#!/usr/bin/env node
/* Garde-robe et défis photo de Grand Thune City, sans navigateur : node tests/gtc-scene.test.js
 * Catalogue, achats, récompenses, anciennes sauvegardes, coopération, scènes sans dépendance manquante. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), DIR = path.join(__dirname, '..', 'site', 'gtc', 'js');
const c = { console, Math, JSON, Date }; c.globalThis = c; vm.createContext(c);
['core.js', 'm1-usine.js', 'regions.js', 'regions/port-lagune.js', 'm2-ville.js', 'm3-eco.js', 'm4-action.js', 'm6-empire.js', 'm7-ville-vivante.js', 'm8-large.js', 'm9-rue.js', 'm10-scene.js', 'm11-voyage.js', 'm5-coop.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), c, { filename: f }));
const { Core, V, E, X, L, C, B } = vm.runInContext('({ Core: BetonCore, V: BetonVille, E: BetonEco, X: BetonEmpire, L: BetonVie, C: BetonCoop, B: BetonScene })', c);
const { P: PERSOS } = { P: fs.readFileSync(path.join(DIR, '3d', 'persos.js'), 'utf8') };
let n = 0; const test = (nom, f) => { try { f(); n++; console.log('  ok  ' + nom); } catch (e) { process.exitCode = 1; console.error('ÉCHEC ' + nom + '\n', e); } };
const J = (v) => JSON.parse(JSON.stringify(v)), egal = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
const jeu = (argent) => { const st = Core.newGame(5); st.tuto.done = true; st.money.propre = argent == null ? 100000 : argent; Core.drain(st); return st; };
const pas = (st, s) => { for (let i = 0; i < s * 30; i++) Core.step(st, 1 / 30, {}); };

console.log('Grand Thune City — garde-robe et photos');

test('catalogue : au moins 40 articles, tous les rayons, identifiants uniques, formes dessinées', () => {
  assert(B.NB >= 40, B.NB + ' articles'); const ids = []; for (const r of B.RAYONS) { const l = B.CATALOGUE[r.k]; assert(l.length >= 4, r.n); assert(l.some((e) => e.id === B.DEFAUT[r.k] && e.prix === 0), r.n + ' : article de départ gratuit'); l.forEach((e) => ids.push(e.id)); }
  assert.strictEqual(new Set(ids).size, ids.length); for (const id of ids) { const e = B.IT[id]; assert(e.n && !/[<>&]/.test(e.n), id); assert(e.col == null || /^#[0-9A-F]{6}$/i.test(e.col), id); if (e.forme) assert(new RegExp('\\b' + e.forme + '\\b').test(PERSOS), 'forme absente de persos.js : ' + e.forme); }
  assert(B.TEINTS.length >= 6 && B.MORPHOS.length >= 4 && B.COULEURS.length >= 10);
});
test('articles à gagner : chaque succès, mission ou nombre de défis existe vraiment', () => {
  const g = Object.values(B.IT).filter((e) => e.g); assert(g.length >= 6); for (const e of g) { assert(e.prix < 0, e.id); if (e.g.s) assert(L.SU[e.g.s], e.id); if (e.g.m) assert(X.SM[e.g.m], e.id); if (e.g.f) assert(e.g.f <= B.DEFIS.length, e.id); assert(B.comment(e).length > 5); }
});
test('acheter : argent débité une seule fois, refus clairs', () => {
  const st = jeu(500), prix = B.IT['p-bonnet'].prix; let r = Core.applyAction(st, 'vetAchat', { id: 'p-bonnet' }); assert(r.ok); assert.strictEqual(st.money.propre, 500 - prix);
  r = Core.applyAction(st, 'vetAchat', { id: 'p-bonnet' }); assert(!r.ok && r.why); assert.strictEqual(st.money.propre, 500 - prix);
  st.money.propre = 10; st.money.sale = 0; r = Core.applyAction(st, 'vetAchat', { id: 'v-manteau' }); assert(!r.ok && r.why); assert.strictEqual(st.money.propre, 10);
  for (const id of ['p-couronne', 'nimporte', '__proto__', 'constructor', undefined]) assert(!Core.applyAction(st, 'vetAchat', { id }).ok, String(id)); assert.strictEqual(st.garde.a.length, 1);
});
test('porter : seulement ce qu’on possède, valeurs bornées', () => {
  const st = jeu(), t = J(st.garde.t); t.cp = 'p-bob'; assert(!Core.applyAction(st, 'vetPorter', { t }).ok); assert.strictEqual(st.garde.t.cp, 'p-aucun');
  assert(Core.applyAction(st, 'vetAchat', { id: 'p-bob' }).ok); t.pc = 3; t.mo = 4; t.pe = 99; assert(Core.applyAction(st, 'vetPorter', { t }).ok); assert.strictEqual(st.garde.t.cp, 'p-bob'); assert.strictEqual(st.garde.t.pc, 3); assert.strictEqual(st.garde.t.mo, 4); assert.strictEqual(st.garde.t.pe, B.DEFAUT.pe);
});
test('récompenses : succès et missions donnent leur vêtement, une seule fois', () => {
  const st = jeu(); st.vie.succes.plouf = 1; st.story.done.push('a4m1'); pas(st, 3); assert(st.garde.a.includes('v-sauvetage') && st.garde.a.includes('p-chantier')); const ev = Core.drain(st).filter((e) => e.type === 'vetement' || e.t === 'vetement' || e.k === 'vetement' || e.n === 'vetement'); const nb = st.garde.a.length; pas(st, 5); assert.strictEqual(st.garde.a.length, nb); assert(ev.length <= nb);
});
test('défis photo : réussis une fois, payés une fois, vêtements à 3, 5 et 8 défis', () => {
  const st = jeu(0), t = J(st.garde.t); assert.strictEqual(B.DEFIS.length, 10); assert.strictEqual(Core.applyAction(st, 'photoPrise', { p: {} }).defis.length, 0);
  let r = Core.applyAction(st, 'photoPrise', { p: { vus: { moi: true }, dist: 30, face: true } }); egal(r.defis, ['portrait']); assert.strictEqual(st.money.propre, 300); r = Core.applyAction(st, 'photoPrise', { p: { vus: { moi: true }, dist: 30, face: true } }); egal(r.defis, []); assert.strictEqual(st.money.propre, 300);
  Core.applyAction(st, 'photoPrise', { p: { vus: { moi: true, statue: true, voiture: true }, dist: 90, filtre: 'encre' } }); assert(st.garde.a.includes('l-etoiles'), '3 défis');
  Core.applyAction(st, 'photoPrise', { p: { vus: { roue: true, phare: true }, nuit: true, dore: true } }); assert(st.garde.a.includes('s-palmes'), '5 défis');
  Core.applyAction(st, 'photoPrise', { p: { vus: { moi: true, police: true }, pluie: true, etoiles: 2, gens: 6, haut: 200, dist: 200 } }); assert(st.garde.a.includes('p-mouette'), '8 défis');
  st.money.propre = 5000; for (const [k, id] of [['ha', 'h-marin'], ['ba', 'b-cargo'], ['cp', 'p-bonnet'], ['lu', 'l-noires']]) { assert(Core.applyAction(st, 'vetAchat', { id }).ok); t[k] = id; } Core.applyAction(st, 'vetPorter', { t }); Core.applyAction(st, 'photoPrise', { p: { vus: { moi: true }, pose: 'coucou', dist: 100 } }); assert.strictEqual(B.nbDefis(st.garde), 10);
});
test('sauvegarde : tenue, armoire et défis reviennent à l’identique', () => {
  const st = jeu(), s = mem(); Core.applyAction(st, 'vetAchat', { id: 'v-cire' }); const t = J(st.garde.t); t.ve = 'v-cire'; t.vc = 5; Core.applyAction(st, 'vetPorter', { t }); Core.applyAction(st, 'photoPrise', { p: { gens: 9 } }); const g = J(st.garde); assert(Core.save(st, s)); egal(Core.load(s).garde, g);
});
test('ancienne sauvegarde sans garde-robe : complétée, le reste ne bouge pas', () => {
  const st = jeu(4321), o = JSON.parse(Core.serialize(st)); delete o.garde; const r = Core.deserialize(JSON.stringify(o)); egal(r.garde, B.neuve()); assert.strictEqual(r.money.propre, 4321); pas(r, 1);
  const ancien = JSON.parse(Core.serialize(jeu())); delete ancien.garde; ancien.vie.succes.plouf = 1; const q = Core.deserialize(ancien); pas(q, 3); assert(q.garde.a.includes('v-sauvetage'), 'les succès déjà obtenus comptent');
});
test('données abîmées ou trafiquées : nettoyées', () => {
  for (const g of [null, 5, 'x', [], { a: 'p-bob' }, { a: [1, null, '__proto__', 'p-bob', 'p-bob', 'h-uni'], t: { cp: 'v-cire', ve: 'v-manteau', pc: 1e9, pe: 'z' }, ph: { portrait: 1, faux: 1 }, n: -4 }]) { const o = B.nettoyer(g); egal(o, B.nettoyer(J(o))); egal(Object.keys(o.t), Object.keys(B.DEFAUT)); for (const r of B.RAYONS) assert(B.possede(o, o.t[r.k])); }
  const o = B.nettoyer({ a: ['p-bob', 'p-bob', 'faux'], ph: { portrait: 1, faux: 1 } }); egal(o.a, ['p-bob']); egal(o.ph, { portrait: 1 });
});
test('friperie : accessible à pied, près du départ', () => {
  const b = B.boutique(), s = V.city().spawn; assert(Math.hypot(b.x - s.x, b.y - s.y) < 900); const p = V.pushOut(b.x, b.y, 8); assert(Math.hypot(p.x - b.x, p.y - b.y) < 1, 'pas dans un mur');
});

function reseau(st) {
  const net = { q: [], guests: {} }; net.host = new C.Host(st, { send: (p, m) => net.q.push([p, JSON.stringify(m)]), broadcast: (m) => { for (const k in net.guests) net.q.push([k, JSON.stringify(m)]); }, close: () => {} });
  net.connect = (p, g) => { net.guests[p] = g; net.host.onConnect(p); g.tr = { send: (m) => net.q.push(['host', JSON.stringify(m), p]) }; g.hello(); net.flush(0); };
  net.flush = (t) => { for (let k = 0; k < 50 && net.q.length; k++) for (const [a, m, de] of net.q.splice(0)) { if (a === 'host') net.host.onMessage(de, JSON.parse(m)); else net.guests[a].onMessage(JSON.parse(m), t); } };
  net.t = 1000; net.run = (s) => { for (let i = 0; i < s * 30; i++) { net.t += 1000 / 30; net.host.step(1 / 30, {}, net.t); Core.drain(st); for (const k in net.guests) if (net.guests[k].st) { net.guests[k].frame(1 / 30, {}, net.t); Core.drain(net.guests[k].st); } net.flush(net.t); } }; return net;
}
const invite = (id, garde) => new C.Guest(null, { id, name: id, level: 1, xp: 0, xpFrac: 0, sp: 0, garde });
test('coop : chacun sa tenue, vue par les autres, armoires séparées, argent commun', () => {
  const me = C.loadMe(mem()); me.name = 'Hôte'; me.garde = { a: ['p-bob'], t: Object.assign(J(B.DEFAUT), { cp: 'p-bob' }) }; const st = C.newWorld(9, me); assert.strictEqual(st.garde.t.cp, 'p-bob'); st.money.propre = 5000;
  const net = reseau(st), g1 = invite('i1', { a: ['l-noires'], t: Object.assign(J(B.DEFAUT), { lu: 'l-noires' }) }), g2 = invite('i2'); net.connect('c1', g1); net.connect('c2', g2); net.host.start(); net.flush(0); net.run(2.5);
  const vu = (g, id) => g.st.coop.players[id].s.garde; assert.strictEqual(vu(g2, 'i1').t.lu, 'l-noires', 'invité vu par un invité'); assert.strictEqual(vu(g2, me.id).t.cp, 'p-bob', 'hôte vu par un invité'); assert.strictEqual(st.coop.players.i1.s.garde.t.lu, 'l-noires', 'invité vu par l’hôte'); assert.strictEqual(g2.st.garde.t.lu, 'l-aucune');
  const avant = st.money.propre; assert(C.applyAs(st, 'i2', 'vetAchat', { id: 'v-cire' }).ok); assert(st.money.propre < avant); assert(!st.garde.a.includes('v-cire') && !st.coop.players.i1.s.garde.a.includes('v-cire')); assert(C.applyAs(st, 'i2', 'vetPorter', { t: Object.assign(J(B.DEFAUT), { ve: 'v-cire', vc: 5 }) }).ok);
  net.run(2.5); assert.strictEqual(g2.st.garde.t.ve, 'v-cire'); assert.strictEqual(vu(g1, 'i2').t.vc, 5); const objet = vu(g1, 'i2').t; net.run(2.5); assert.strictEqual(vu(g1, 'i2').t, objet, 'tenue inchangée : même objet, aucun habit reconstruit');
});
test('coop : retour d’un invité et ancienne sauvegarde de monde', () => {
  const s = mem(), me = C.loadMe(mem()), st = C.newWorld(9, me); st.money.propre = 9000; const net = reseau(st), g = invite('i1'); net.connect('c1', g); net.host.start(); net.flush(0); net.run(1); C.applyAs(st, 'i1', 'vetAchat', { id: 'p-bonnet' }); assert(C.saveWorld(st, s));
  const w = C.loadWorld(s), n2 = reseau(w); n2.host.start(); const r = invite('i1', { a: ['a-dos'], t: B.DEFAUT }); n2.connect('z', r); n2.run(2.5); egal(J(r.st.garde.a).sort(), ['a-dos', 'p-bonnet'], 'armoires réunies');
  const o = JSON.parse(s.getItem(C.COOP_KEY)), vide = (q) => { if (q && typeof q === 'object') { delete q.garde; Object.values(q).forEach(vide); } }; vide(o); s.setItem(C.COOP_KEY, JSON.stringify(o)); const v = C.loadWorld(s); assert(v && v.garde && v.garde.t); assert(v.coop.players.i1.s.garde.t); pas(v, 0.1);
});
test('aucune image ne quitte l’appareil : pas d’envoi réseau dans la mise en scène', () => {
  for (const f of ['scene-ui.js', '3d/cinema.js', 'm10-scene.js']) assert(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//.test(fs.readFileSync(path.join(DIR, f), 'utf8')), f);
});
console.log('\n' + n + ' tests réussis.');
