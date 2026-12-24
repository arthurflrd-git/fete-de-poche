#!/usr/bin/env node
/* Test réseau RÉEL : plusieurs téléphones simulés (Chrome sans fenêtre) dans une vraie partie WebRTC / PeerJS.
 *   node tests/reseau.e2e.js                      scénario complet (~1 min)
 *   node tests/reseau.e2e.js --jeux golf,intrus   lance ces jeux l'un après l'autre à 4 téléphones et vérifie que chacun reçoit et affiche la partie
 *   --fin [vitesse]                               avec --jeux : joue chaque partie jusqu'aux résultats, en accéléré (×8 par défaut)
 *   --spect                                       avec --jeux : un 5e téléphone arrive pendant le premier jeu et regarde
 *   --url https://…/fete-de-poche/                teste le site publié au lieu du dossier local
 *   --muet                                        seulement : première mise en relation sans réponse, reprise automatique
 *   --photos dossier                              enregistre l'écran de chaque téléphone
 * Demande Internet (serveur de mise en relation PeerJS), donc hors de la CI. Pseudos fictifs uniquement. */
'use strict';
const N = require('../tools/navigateur.js'), path = require('path'), fs = require('fs');
const A = process.argv.slice(2), arg = (k) => { const i = A.indexOf('--' + k); return i < 0 ? null : A[i + 1]; };
const ok = (c, m) => { if (!c) throw new Error('✗ ' + m); console.log('  ✓ ' + m); };
(async () => {
  const srv = arg('url') ? { url: arg('url'), close() {} } : await N.serve(), br = await N.launch(), pages = {}; let code = 0;
  const open = async (name, q, landscape) => {
    const c = await br.createBrowserContext(), p = await c.newPage(); await N.phone(p, { landscape });
    await p.evaluateOnNewDocument((n) => { if (!localStorage.getItem('fdp-profile')) localStorage.setItem('fdp-profile', JSON.stringify({ name: n, color: '#3A86FF', skin: 'chat', hat: '' })); }, name);
    await p.goto(srv.url + (q || ''), { waitUntil: 'load' }); p.nom = name; pages[name] = p; return p;
  };
  const until = (p, f, what, ms, ...a) => p.waitForFunction(f, { timeout: ms || 20000, polling: 100 }, ...a).catch(() => { throw new Error('✗ attente trop longue (' + p.nom + ') : ' + what); });
  const click = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e || e.disabled) throw new Error('bouton inutilisable : ' + s); e.click(); }, sel);
  const phase = (p) => p.evaluate(() => FDP.meta() && FDP.meta().phase);
  const all = (list, f, what, ms, ...a) => Promise.all(list.map((p) => until(p, f, what, ms, ...a)));
  const shot = async (tag) => { const d = arg('photos'); if (!d) return; fs.mkdirSync(d, { recursive: true }); for (const k in pages) if (!pages[k].isClosed()) await pages[k].screenshot({ path: path.join(d, tag + '-' + k + '.png') }); };
  const recu = () => { window._recu = 0; Net.onMessage((m) => { if (m && m.t === 'g') window._recu++; }); };
  try {
    const H = await open('Alba'); await click(H, '#btn-create');
    await until(H, () => /^[A-Z]{4}$/.test(document.querySelector('#lobby-code').textContent) && document.body.dataset.screen === 'lobby', 'création', 25000);
    const room = await H.evaluate(() => Net.code);
    ok(true, 'partie créée, code ' + room);
    ok(await H.evaluate((r) => document.querySelector('#qr').title.endsWith('?r=' + r) && !!document.querySelector('#qr canvas, #qr img'), room), 'QR code affiché avec le lien d’invitation');
    const [B, C] = await Promise.all([open('Basile', '?r=' + room), open('Cléo')]);
    await click(B, '#btn-join-invite');
    await click(C, '#btn-join'); await C.type('#in-code', room.toLowerCase()); await click(C, '#btn-do-join');
    await all([H, B, C], () => document.body.dataset.screen === 'lobby' && document.querySelectorAll('#player-list li').length === 3, 'tout le monde au salon', 30000);
    ok(true, 'un invité par lien (QR), un invité par code : 3 joueurs visibles partout');
    if (A.includes('--muet')) {
      const M = await open('Muet', '?r=' + room);
      await M.evaluate(() => { const V = window.Peer; let n = 0; window.Peer = function (a, b) { const p = new V(a, b); if (!n++) { const on = p.on.bind(p); p.on = (e, f) => (e === 'open' ? p : on(e, f)); } return p; }; });
      await click(M, '#btn-join-invite');
      await until(M, () => /nouvel essai/.test(document.querySelector('#banner').textContent), 'nouvel essai annoncé', 12000);
      await until(M, () => document.body.dataset.screen === 'lobby' && Net.me, 'connexion au 2e essai', 12000);
      ok(true, 'mise en relation muette : nouvel essai automatique, puis connecté'); await br.close(); srv.close(); process.exit(0);
    }
    ok(await H.evaluate(() => new Set(FDP.ctx.players.map((p) => p.color)).size === 3), 'même couleur choisie par tous : l’hôte en donne une différente à chacun');
    let D;
    const jeux = arg('jeux') ? arg('jeux').split(',') : null;
    if (jeux) { D = await open('Dune', '?r=' + room); await click(D, '#btn-join-invite'); await all([H, D], () => document.querySelectorAll('#player-list li').length === 4, '4e joueur'); }
    await click(B, '#btn-lobby-ready');
    await until(H, () => /On attend/.test(document.querySelector('#start-hint').textContent) || document.querySelectorAll('.tag.ok').length === 1, 'prêt visible chez l’hôte');
    ok(await H.evaluate(() => document.querySelectorAll('.tag.ok').length === 1), '« Prêt » d’un invité affiché chez l’hôte');
    await click(C, '#btn-lobby-ready'); if (D) await click(D, '#btn-lobby-ready');
    await until(H, () => /Tout le monde est prêt/.test(document.querySelector('#start-hint').textContent), 'tous prêts');
    const lancer = async (gid) => {
      await click(H, '#tile-single'); await H.evaluate((g) => { const L = document.querySelector('#lobby-catalogue'); L.querySelector('[data-filter="tous"]').click(); if (!L.querySelector('[data-card="' + g + '"]')) L.querySelector('[data-filter="classiques"]').click(); L.querySelector('[data-card="' + g + '"]').click(); }, gid);
      const miss = await H.evaluate(() => /On attend|Personne/.test(document.querySelector('#start-hint').textContent));
      await click(H, '#btn-start'); if (miss) await H.evaluate(() => [...document.querySelectorAll('#modal-btns .btn')].pop().click());
    };
    if (jeux) {
      const P = [H, B, C, D]; await Promise.all(P.map((p) => p.evaluate(recu)));
      for (const g of jeux) {
        await lancer(g);
        await all(P, (x) => FDP.meta().gid === x && FDP.meta().phase === 'intro', 'écran de règles de ' + g, 25000, g);
        await H.evaluate(() => FDP.session().next());
        await all(P, () => FDP.meta().phase === 'game', g + ' démarre');
        await Promise.all(P.map((p) => p.evaluate(() => { window._recu = 0; })));
        await N.wait(5000); await shot(g);
        const r = await Promise.all(P.map((p) => p.evaluate(() => [window._recu, document.querySelector('#game-root').childElementCount])));
        ok(r.every((x) => x[0] >= 1 && x[1] > 0), g + ' : affiché et synchronisé sur 4 téléphones (messages reçus en 5 s : ' + r.map((x) => x[0]).join(', ') + ')');
        const css = await H.evaluate((x) => { const l = [...document.querySelectorAll('link[href*="/games/"]')], w = Catalogue.files(x).filter((f) => f.css).length; return [l.filter((e) => e.media === 'all').length === w, l.length]; }, g);
        ok(css[0], g + ' : seuls ses styles sont actifs (' + css[1] + ' feuilles chargées)');
        if (A.includes('--spect') && !pages.Emile) {
          const E = await open('Emile', '?r=' + room); await click(E, '#btn-join-invite');
          await until(E, () => FDP.meta() && FDP.meta().phase === 'game' && FDP.ctx.spectating && document.querySelector('#game-root').childElementCount > 0, 'spectateur');
          ok(true, g + ' : un 5e téléphone arrivé en retard regarde la partie');
        }
        if (A.includes('--fin')) {
          const t0 = Date.now();
          await H.evaluate((v) => {
            const s = FDP.session(), g = Core.games[s.gid]; clearInterval(window._fin);
            window._fin = setInterval(() => {
              for (let k = 0; k < v && s.phase === 'game'; k++) {
                if (!s.ending) s.gamePids.forEach((pid) => { try { const m = g.bot(g.snapshot(s.state, pid), pid, 'normal'); if (m) g.hostInput(s.state, pid, m); } catch (e) { console.error('robot', e); } });
                s.tick(0.05);
              }
            }, 50);
          }, +arg('fin') || 8);
          await N.wait(9000); await shot(g + '-milieu');
          await all(P, () => FDP.meta().phase === 'podium' || FDP.meta().phase === 'final', g + ' : résultats partout', 100000);
          await H.evaluate(() => clearInterval(window._fin)); await N.wait(700); await shot(g + '-fin');
          const f = await Promise.all(P.map((p) => p.evaluate(() => { const m = FDP.meta(), r = m.lastResult || {}, o = document.querySelector('#ov-podium:not(.hidden), #ov-final:not(.hidden)'); return JSON.stringify([m.phase, r.coop ? r.coop.stars : r.ranking || r.ranks, !!(o && o.textContent.length > 20), !!r.skipped]); })));
          ok(f.every((x) => x === f[0]) && /true,false\]$/.test(f[0]), g + ' : partie entière en ' + Math.round((Date.now() - t0) / 1000) + ' s, mêmes résultats affichés sur 4 téléphones ' + f[0]);
        }
        await H.evaluate(() => FDP.session().toLobby()); await all(P, () => document.body.dataset.screen === 'lobby', 'retour au salon');
      }
    } else {
      await H.evaluate(() => { document.querySelector('#tile-single').click(); });
      await H.evaluate(() => document.querySelector('#lobby-catalogue [data-card="ballons"]').click());
      await until(B, () => /Tir aux ballons/.test(document.querySelector('#wait-prev').textContent), 'aperçu du choix de l’hôte');
      ok(true, 'les invités voient ce que l’hôte prépare');
      await H.evaluate(() => { const b = document.querySelector('#btn-start'); b.click(); b.click(); b.click(); }); // triple appui
      await all([H, B, C], () => FDP.meta().phase === 'intro' && FDP.meta().gid === 'ballons', 'règles affichées partout');
      ok(await H.evaluate(() => FDP.meta().round === 1), 'triple appui sur Lancer : une seule partie');
      await Promise.all([H, B, C].map((p) => until(p, () => document.querySelector('#btn-ready') && !document.querySelector('#btn-ready').disabled, 'bouton prêt').then(() => click(p, '#btn-ready'))));
      await all([H, B, C], () => FDP.meta().phase === 'game', 'démarrage quand tout le monde est prêt', 6000);
      ok(true, 'le jeu démarre dès que tous sont prêts');
      D = await open('Dune', '?r=' + room); await click(D, '#btn-join-invite');
      await until(D, () => FDP.meta() && FDP.meta().phase === 'game' && FDP.ctx.spectating, 'retardataire spectateur');
      ok(true, 'retardataire : regarde la partie en cours');
      const pid = await B.evaluate(() => Net.me); await B.reload({ waitUntil: 'load' });
      await until(B, (x) => Net.me === x && FDP.meta() && FDP.meta().phase !== 'lobby', 'reconnexion après rechargement', 25000, pid);
      ok(true, 'page rechargée en pleine partie : même place retrouvée');
      await C.close(); // téléphone éteint
      await until(H, () => FDP.ctx.players.some((p) => p.name === 'Cléo' && !p.connected), 'absence détectée', 15000);
      ok(true, 'téléphone éteint : absence détectée en moins de 15 s');
      await all([H, B, D], () => FDP.meta().phase === 'final', 'fin de partie malgré l’absent', 60000);
      ok(await H.evaluate(() => FDP.meta().lastResult.ranking.length === 3), 'la partie se termine et classe tout le monde');
      await click(H, '#btn-lobby'); await all([H, B, D], () => document.body.dataset.screen === 'lobby', 'salon');
      const C2 = await open('Cléo', '?r=' + room); await click(C2, '#btn-join-invite');
      await until(H, () => FDP.ctx.players.length === 4 && FDP.ctx.players.every((p) => p.connected), 'retour de l’absent', 25000);
      ok(true, 'l’absent revient avec le même pseudo et retrouve sa place, même salon');
      // soirée choisie à la main : deux jeux enchaînés, sans recréer la partie
      await H.evaluate(() => { document.querySelector('#tile-party').click(); document.querySelector('[data-how="choix"]').click(); ['reflex', 'ballons'].forEach((g) => { document.querySelector('#lobby-catalogue [data-filter="' + (g === 'reflex' ? 'classiques' : 'tous') + '"]').click(); document.querySelector('#lobby-catalogue [data-card="' + g + '"]').click(); }); document.querySelector('#btn-start').click(); const m = document.querySelector('#modal'); if (!m.classList.contains('hidden')) [...m.querySelectorAll('.btn')].pop().click(); });
      const P = [H, B, C2, D];
      await all(P, () => FDP.meta().phase === 'intro' && FDP.meta().rounds === 2 && FDP.meta().gid === 'reflex', 'soirée à la carte');
      await H.evaluate(() => { FDP.session().next(); });
      await all(P, () => FDP.meta().phase === 'game', 'manche 1');
      await H.evaluate(() => { document.querySelector('#btn-leave-game').click(); [...document.querySelectorAll('#modal-btns .btn')].find((b) => /Passer/.test(b.textContent)).click(); });
      await all(P, () => FDP.meta().phase === 'podium' && FDP.meta().lastResult.skipped, 'jeu passé par l’hôte');
      await click(H, '#btn-next'); await all(P, () => FDP.meta().phase === 'intro' && FDP.meta().gid === 'ballons' && FDP.meta().inGame.length === 4, 'manche 2 à 4 joueurs');
      ok(true, 'soirée à la carte : jeu passé, suivant enchaîné, 4 joueurs');
      // l'hôte recharge sa page : même code, tout le monde revient
      H.on('dialog', (d) => d.accept()); await H.reload({ waitUntil: 'load' });
      await until(H, (r) => Net.code === r && Net.mode === 'host', 'hôte de retour avec le même code', 40000, room);
      await until(H, () => FDP.ctx.players.filter((p) => p.connected).length === 4, 'retour des invités', 40000);
      ok(true, 'l’hôte recharge sa page : même code, les 3 invités reviennent seuls');
      await H.evaluate(() => { document.querySelector('#btn-leave-lobby').click(); [...document.querySelectorAll('#modal-btns .btn')].pop().click(); });
      await all([B, C2, D], () => document.body.dataset.screen === 'home' && !document.querySelector('#modal').classList.contains('hidden'), 'annonce du départ de l’hôte', 20000);
      ok(true, 'l’hôte ferme la partie : invités prévenus et ramenés à l’accueil');
    }
    const errs = Object.values(pages).flatMap((p) => p.erreurs.map((e) => p.nom + ' ' + e)).filter((e) => !/404|WebSocket|peer/i.test(e));
    ok(!errs.length, 'aucune erreur JavaScript' + (errs.length ? ' : ' + errs.slice(0, 4).join(' | ') : ''));
  } catch (e) { code = 1; console.error(e.message); for (const k in pages) { try { console.error('   ', k, await phase(pages[k]), await pages[k].evaluate(() => [Net.mode, Net.code, document.querySelector('#banner').textContent, document.querySelector('#modal-text').textContent].join(' | ')), pages[k].erreurs.slice(0, 3)); } catch (x) {} } await shot('echec').catch(() => {}); }
  await br.close(); srv.close(); process.exit(code);
})();
