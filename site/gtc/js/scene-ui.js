/* Grand Thune City — interface de la mise en scène : dialogues filmés, moments forts, fiche de fin de mission,
 * garde-robe, mode photo, écran titre et transitions.
 * La caméra et les acteurs sont dans 3d/cinema.js (GTC3D.cine), les règles dans m10-scene.js (BetonScene).
 * Sans 3D (vue de dessus, appareil sans WebGL), tout reste utilisable : seuls les plans filmés manquent.
 */
var BetonSceneUI = (function () {
  'use strict';
  var UI = BetonUI, B = BetonScene, S = BetonAudio, X = BetonEmpire, V = BetonVille, E = BetonEco, Core = BetonCore, esc = UI.esc, fmt = Core.fmt;
  var G3 = typeof GTC3D !== 'undefined' ? GTC3D : null, corps = document.body;
  function $(id) { return document.getElementById(id); }
  function cine() { return G3 && G3.is3D() && G3.cine ? G3.cine : null; }
  function solo() { var s = UI.session(); return !s || s.kind === 'solo'; }
  function cree(tag, id, cls, html) { var e = UI.creer(tag, id, cls, corps); if (html) e.innerHTML = html; return e; }
  function st() { return UI.state(); }
  function plein(cls, v) { corps.classList.toggle(cls, !!v); }

  /* ---------- réduire les animations (réglage de l'appareil) ---------- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function calme() { return !!(mq && mq.matches); }
  function appliquerCalme() { plein('calme', calme()); if (G3 && G3.cine) G3.cine.calmer(calme()); }
  if (mq && mq.addEventListener) mq.addEventListener('change', appliquerCalme);

  /* ---------- voile : fondus entre deux écrans ou deux plans ---------- */
  var voile = cree('div', 'voile', 'voile'); voile.setAttribute('aria-hidden', 'true');
  function fondu(ms) { voile.style.transition = 'none'; voile.style.opacity = 1; void voile.offsetWidth; voile.style.transition = 'opacity ' + ms + 'ms ease-out'; voile.style.opacity = 0; }

  /* ================= écran titre ================= */
  var titreOn = false;
  function titre() {
    var c = cine(); if (!c) return; if (c.mode() === 'titre') { titreOn = true; return; }
    appliquerCalme(); c.coupe(function () { voile.style.transition = 'opacity .5s ease-in'; voile.style.opacity = 1; setTimeout(function () { if (UI.mode() === 'title') { voile.style.transition = 'opacity .8s ease-out'; voile.style.opacity = 0; } }, 560); });
    if (c.titre() && !titreOn) { titreOn = true; fondu(900); }
  }
  function arrivee() { var c = cine(); titreOn = false; appliquerCalme(); if (c) { if (c.mode()) c.finir(true); c.arrivee(); } fondu(700); }

  /* ================= dialogues filmés ================= */
  function lieuDe(id) { var m = X.SM[id], s = st(); try { var d = m && m.steps && m.steps[m.steps.length - 1]; return m ? X.pos(d && d.k === 'choix' && X.storyState(s, id) === 'done' ? d.at : m.at, s.story.active) : null; } catch (e) { return null; } }
  function replique(lignes, i, id) {
    if (!mo.hidden) finMoment(); // appareil lent : le plan précédent cède la place au dialogue
    var c = cine(), s = st(), d = $('dlg'), l = lignes[i]; if (!c || !s || !l) return; var lieu = id && lieuDe(id); if (!lieu) return;
    if (c.mode() !== 'dialogue') { if (c.mode()) c.finir(true); if (!c.dialogue(s, { qui: lignes.map(function (q) { return q[0]; }), lieu: lieu, who: X.SM[id].who, tel: lignes.filter(function (q) { return /^\(au téléphone\)/.test(q[1]); }).map(function (q) { return q[0]; }) })) return; }
    S.play(i ? 'replique' : 'scene');
    c.replique(l[0], l[1], i, lignes.length); d.classList.add('cine'); plein('tournage', true);
  }
  function finScene() { var c = cine(), d = $('dlg'); if (!d.classList.contains('cine')) return; d.classList.remove('cine'); plein('tournage', false); if (c && c.mode() === 'dialogue') c.finir(); }

  /* En coop, celui qui est loin de la scène (et toute conclusion de mission) reçoit de simples sous-titres : ses commandes restent actives. */
  var bande = cree('div', 'sous-titres', 'sous-titres', '<b></b><p></p><button class="btn small ghost" id="st-passer">Passer</button>'), file = [], minut = null, apresB = null; bande.hidden = true;
  function sousTitres(lignes, titreM, apres, id) {
    if (solo() || !st() || !id) return false; var lieu = lieuDe(id), p = V.playerPos(st()), actif = st().story.active && st().story.active.id === id; if (actif && !ouvert() && lieu && Math.hypot(p.x - lieu.x, p.y - lieu.y) < 300) return false;
    if (file.length && apresB) apresB(); file = lignes.slice(); apresB = apres || null; suiteB(); return true;
  }
  function suiteB() { clearTimeout(minut); if (!file.length) { finB(); return; } var l = file.shift(), ch = X.CAST[l[0]] || X.CAST.toi; bande.hidden = false; bande.querySelector('b').textContent = ch.n; bande.querySelector('b').style.color = ch.col; bande.querySelector('p').textContent = l[1]; minut = setTimeout(suiteB, 1500 + l[1].length * 45); }
  function finB() { clearTimeout(minut); file = []; bande.hidden = true; var f = apresB; apresB = null; if (f) f(); }
  $('st-passer').onclick = function () { S.play('click'); finB(); };

  /* ================= moments forts ================= */
  var mo = cree('div', 'moment', 'moment', '<div class="mo-t"><b></b><span></span></div><small>Touche l’écran pour passer</small>'), moT = 0, moK = '', moS = 0; mo.hidden = true; // moS : au pire, le plan se ferme seul
  function moment(k, d) {
    var c = cine(), s = st(); if (!c || !s || !solo() || $('factory').hidden === false) return false; UI.closeDlg(); if (!c.moment(s, k, finMoment)) return false;
    clearTimeout(moS); moS = setTimeout(finMoment, 2600); moK = k; moT = performance.now(); mo.className = 'moment ' + k; mo.querySelector('b').textContent = k === 'ko' ? 'K.O.' : k === 'arrete' ? 'Arrêté' : d.final ? 'Le mot de la fin' : 'Mission réussie';
    mo.querySelector('span').textContent = k === 'ko' ? 'Réveil : ' + d.where + ' · frais : ' + fmt(d.fee) : k === 'arrete' ? 'Amende et caution : ' + fmt(d.fee) : d.n + (d.reward ? ' · +' + fmt(d.reward) : ''); mo.hidden = false; plein('tournage', true); $('toasts').textContent = ''; $('big').hidden = true; return true;
  }
  function finMoment() { clearTimeout(moS); if (mo.hidden) return; mo.hidden = true; plein('tournage', false); var c = cine(); if (c && c.mode() === 'moment') c.finir(true); if (moK !== 'succes') { fondu(450); if (c && G3.camera) G3.camera.init = false; } moK = ''; }
  function passer(e) { if (mo.hidden || performance.now() - moT < 260) return; if (e && e.preventDefault) { e.preventDefault(); e.stopPropagation(); } var c = cine(); if (c && c.mode() === 'moment') c.passer(); finMoment(); }
  mo.addEventListener('pointerdown', passer); document.addEventListener('keydown', function (e) { if (!mo.hidden && UI.mode() === 'game' && !e.repeat) passer(e); }, true); // une touche restée enfoncée ne saute pas le plan
  function allure() { return mo.hidden ? 1 : moK === 'succes' ? 0.3 : 0; }
  function attente() { return mo.hidden ? (solo() ? 1600 : 400) : 1950; }

  /* ================= fiche de fin de mission : gains et record, sans bloquer le jeu ================= */
  var bil = cree('div', 'bilan', 'bilan'), bilT = null; bil.hidden = true; bil.setAttribute('role', 'status');
  var DEBLOQUE = { customs: 'Garage Ribaud Customs ouvert', turf: 'Guerres de quartier ouvertes' };
  function duree(t) { t = Math.round(t); return (t >= 60 ? Math.floor(t / 60) + ' min ' : '') + (t % 60) + ' s'; }
  function montrerBilan(titreB, nom, lignes, rec, medaille) {
    var h = '<small>' + esc(titreB) + '</small><h3>' + esc(nom) + '</h3>' + (medaille ? '<i class="med ' + medaille + '"></i>' : '') + '<dl>'; lignes.forEach(function (l, i) { h += '<div style="--i:' + i + '"><dt>' + esc(l[0]) + '</dt><dd>' + esc(l[1]) + '</dd></div>'; });
    h += '</dl>' + (rec ? '<p class="rec">' + esc(rec) + '</p>' : '') + '<button class="btn small" id="bil-ok">OK</button><u></u>'; bil.innerHTML = h; bil.hidden = false; bil.classList.remove('va'); void bil.offsetWidth; bil.classList.add('va'); $('bil-ok').onclick = finBilan; clearTimeout(bilT); bilT = setTimeout(finBilan, 7500);
  }
  function finBilan() { clearTimeout(bilT); bil.hidden = true; }
  function bilan(d) {
    var l = [], s = st(); if (!s || d.fin) return; if (d.reward) l.push(['Gain (argent sale)', '+' + fmt(d.reward)]); if (d.xp) l.push(['Expérience', '+' + d.xp + ' XP']); if (d.t) l.push(['Temps', duree(d.t)]);
    if (d.quoi) l.push(['Débloqué', DEBLOQUE[d.quoi] || (/^heist/.test(d.quoi) ? 'Un nouveau casse' : 'Du nouveau en ville')]); var n = X.availableStories(s)[0]; if (n) l.push(['À suivre', n.n + ' · ' + X.CAST[n.who].n]);
    montrerBilan('Mission terminée', d.n, l, d.rec ? 'Record : ton plus gros butin !' : '');
  }
  function bilanMetier(d) {
    var l = []; if (d.earned) l.push(['Gain', '+' + fmt(d.earned)]); if (d.place) l.push(['Classement', d.place === 1 ? '1re place' : d.place + 'e place']); if (d.time) l.push(['Temps', String(d.time).replace('.', ',') + ' s']); else if (d.score) l.push(['Score', d.score.replace(/ · record battu !$/, '')]);
    if (d.vieux) l.push([d.rec ? 'Ancien record' : 'Ton record', String(Math.round(d.vieux * 10) / 10).replace('.', ',') + (d.time ? ' s' : '')]); montrerBilan('Activité terminée', d.n, l, d.rec ? 'Nouveau record !' : '', d.medal);
  }

  /* ================= fil conducteur : bandeau « À suivre », GPS et appels (règles : BetonVie.guide et appel) ================= */
  var fG = null, fTu = null, fT = 0;
  function aMoi(w) { return !!w && !!fG && w.label === fG.t && Math.abs(w.x - fG.x) < 3 && Math.abs(w.y - fG.y) < 3; }
  /* Renvoie { t, s, m } pour le bandeau, ou null. Le GPS n'est posé que si le joueur n'a pas choisi son propre repère. */
  function fil(occupe) {
    var s = st(), w = s.waypoint, n = performance.now(), g, p;
    if (occupe || UI.opts.guide === false) { if (aMoi(w) && n - fT > 1500) { fT = n; UI.act('waypoint', { w: null }); } return null; }
    if (w && !aMoi(w)) return null;
    g = BetonVie.guide(s, fG && fG.id); if (!g) { if (w) UI.act('waypoint', { w: null }); fG = null; return null; }
    if (g.id === fTu) return null; fTu = null;
    if (!w || g.id !== fG.id || g.x !== fG.x || g.y !== fG.y) { if (w && n - fT < 1500) return null; fT = n; fG = g; UI.act('waypoint', { w: { x: g.x, y: g.y, label: g.t, keep: true } }); }
    p = V.playerPos(s); return { t: g.t, s: g.s, m: Math.round(Math.hypot(g.x - p.x, g.y - p.y) / 10) };
  }
  function taireFil() { var g = fG; fTu = g && g.id; } // « Effacer le GPS » : plus de suggestion jusqu'à la suivante
  /* Un habitant appelle : une phrase, un bouton, jamais de pause. */
  var ap = cree('div', 'appel', 'appel', '<canvas width="112" height="112"></canvas><div><b></b><p></p><div class="row"><button class="btn small" id="ap-oui"></button><button class="btn small ghost" id="ap-non"></button></div></div>'), apA = null, apT = 0, apS = 0; ap.hidden = true;
  function appels() {
    var s = st(), n = performance.now(), a; if (!ap.hidden) { if (n > apT || s.wanted.lvl > 0 || s.story.active || s.job) finAppel(); return; }
    if (n < apS || UI.opts.guide === false || !s.tuto.done || !bil.hidden || !$('big').hidden || s.rt.inside || corps.classList.contains('tournage') || !UI.libre() || ($('ban-re') && !$('ban-re').hidden)) { /* jamais par-dessus « Réessayer » */ if (n > apS) apS = n + 2500; return; }
    apS = n + 1500; a = BetonVie.appel(s); if (!a) return; apA = a; apS = n + 60000; UI.act('appelVu', { id: a.id }); if (s.vie.appels === undefined) s.vie.appels = {}; s.vie.appels[a.id] = 1;
    UI.portrait(ap.querySelector('canvas'), a.qui); ap.querySelector('b').textContent = X.CAST[a.qui].n; ap.querySelector('b').style.color = X.CAST[a.qui].col; ap.querySelector('p').textContent = a.dit; var pc = !UI.isTouch();
    $('ap-oui').hidden = !!a.suivi; $('ap-oui').textContent = 'J’y vais' + (pc ? ' (J)' : ''); $('ap-non').textContent = (a.suivi ? 'D’accord' : 'Plus tard') + (pc ? ' (K)' : '');
    ap.hidden = false; ap.classList.remove('va'); void ap.offsetWidth; ap.classList.add('va'); apT = n + (a.suivi ? 7000 : 12000); S.play('notif'); UI.vibrate(40);
  }
  function finAppel() { ap.hidden = true; apA = null; }
  function repondre(oui) { var a = apA; if (!a) return; S.play('click'); finAppel(); if (oui && !a.suivi) { UI.act('waypoint', { w: { x: a.x, y: a.y, label: a.n } }); UI.toast('GPS : ' + a.n, 'info', 2000); } }
  function toucheAppel(k) { if (k === 'j' || k === 'k') repondre(k === 'j'); }
  $('ap-oui').onclick = function () { repondre(true); }; $('ap-non').onclick = function () { repondre(false); };

  /* ================= garde-robe ================= */
  var IC = { // pictogrammes dessinés ici
    co: 'M5 15c-1-8 3-12 7-12s8 4 7 12c-1-4-3-6-5-7-3 2-6 2-8 2-1 1-1 3-1 5z', ha: 'M8 3l-6 4 2 5 3-1v10h10V11l3 1 2-5-6-4c-1 2-7 2-8 0z', ve: 'M8 3L3 6 2 19h4v2h5V7L8 3zm8 0l5 3 1 13h-4v2h-5V7l3-4z', ba: 'M6 3h12l1 18h-5l-2-11-2 11H5z', ch: 'M3 9h6l3 4 7 2c2 1 2 2 2 4H3z', cp: 'M5 14c0-6 3-9 7-9s7 3 7 9zm-3 1h20c0 2-2 3-4 3H6c-2 0-4-1-4-3z', lu: 'M2 9h8c1 6-7 7-8 0zm12 0h8c-1 7-9 6-8 0zm-4 0h4v2h-4z', sa: 'M8 7c0-5 8-5 8 0h3v13H5V7zm2 0h4c0-2-4-2-4 0zm-2 5h8v5H8z', corps: 'M12 2a3.4 3.4 0 1 1 0 6.8A3.4 3.4 0 0 1 12 2zM6 10h12l-1 7h-2l-.6 5H9.600L9 17H7z'
  };
  function icone(k, col) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="' + (col || 'currentColor') + '" d="' + IC[k] + '"/></svg>'; }
  var gr = cree('section', 'garde', 'screen-over garde'), gO = null; gr.hidden = true; gr.setAttribute('aria-label', 'Garde-robe');
  gr.innerHTML = '<div class="gr-vue" id="gr-vue"><span class="gr-aide">Glisse pour tourner</span></div><div class="gr-pan"><header><div><h2 id="gr-t"></h2><small id="gr-s"></small></div><button class="round" id="gr-x" aria-label="Fermer">✕</button></header><nav id="gr-nav"></nav><div id="gr-liste" class="gr-liste"></div><div id="gr-pied" class="gr-pied"></div></div>';
  var ZONE = { co: 'tete', cp: 'tete', lu: 'tete', ha: 'haut', ve: 'haut', ba: 'bas', ch: 'bas', sa: 'tout', corps: 'tout' };
  function ouvrirGarde(magasin) {
    var s = st(); if (!s) return; if (!s.garde) B.init(s); if (magasin) UI.act('essaiVu'); S.play('door'); finB(); gO = { mag: !!magasin, r: magasin ? 've' : 've', t: B.tenue(s.garde.t), choix: null, cle: '' }; gr.hidden = false; UI.syncPause(); plein('en-garde', true); var c = cine(); if (c) { appliquerCalme(); if (c.mode()) c.finir(true); c.essai(gO.t); } gr.classList.toggle('sans3d', !c); fondu(350); dessinerGarde(true); clearInterval(gO.iv); gO.iv = setInterval(function () { if (gO && cleGarde() !== gO.cle) dessinerGarde(); }, 250);
    if (gO) S.play('rideau');
  }
  function fermerGarde() { if (!gO) return; clearInterval(gO.iv); gO = null; gr.hidden = true; plein('en-garde', false); var c = cine(); if (c && c.mode() === 'essai') { c.finir(true); G3.camera.init = false; } fondu(350); UI.syncPause(); }
  $('gr-x').addEventListener('click', function () { S.play('rideau'); });
  function cleGarde() { var g = st().garde; return g.a.length + '|' + B.code(g.t) + '|' + Math.round(st().money.propre + st().money.sale); }
  function montrer() { var c = cine(); if (c && c.mode() === 'essai') { c.essai(B.tenue(gO.t)); c.zone(gO.r === 'corps' || gO.vueTout ? 'tout' : ZONE[gO.r]); } }
  function rayon(k) { for (var i = 0; i < B.RAYONS.length; i++) if (B.RAYONS[i].k === k) return B.RAYONS[i]; return null; }
  function manque() { var g = st().garde, l = []; B.RAYONS.forEach(function (r) { if (!B.possede(g, gO.t[r.k])) l.push(B.IT[gO.t[r.k]]); }); return l; }
  function enregistrer() { if (manque().length) return; UI.act('vetPorter', { t: B.tenue(gO.t) }); }
  function dessinerGarde(neuf) {
    var s = st(), g = s.garde, r = rayon(gO.r), h = '', i, L; gO.cle = cleGarde(); $('gr-t').textContent = gO.mag && B.boutique() ? B.boutique().n : 'Ta garde-robe';
    $('gr-s').innerHTML = gO.mag ? 'Propre ' + fmt(s.money.propre) + ' · sale ' + fmt(s.money.sale) : 'Les nouveautés sont à la friperie des docks.';
    if (neuf) { $('gr-nav').innerHTML = [{ k: 'corps', n: 'Corps' }].concat(B.RAYONS).map(function (q) { return '<button data-r="' + q.k + '">' + icone(q.k) + '<span>' + q.n + '</span></button>'; }).join(''); }
    [].forEach.call($('gr-nav').children, function (b) { b.classList.toggle('on', b.getAttribute('data-r') === gO.r); });
    if (gO.r === 'corps') {
      h += '<h4>Carrure</h4><div class="gr-puces">' + B.MORPHOS.map(function (m, j) { return '<button data-c="mo" data-v="' + j + '" class="' + (gO.t.mo === j ? 'on' : '') + '">' + m.n + '</button>'; }).join('') + '</div><h4>Taille</h4><div class="gr-puces">' + B.TAILLES.map(function (m, j) { return '<button data-c="ta" data-v="' + j + '" class="' + (gO.t.ta === j ? 'on' : '') + '">' + m[0] + '</button>'; }).join('') + '</div><h4>Teint</h4><div class="gr-coul">' + B.TEINTS.map(function (c, j) { return '<button data-c="pe" data-v="' + j + '" aria-label="Teint ' + (j + 1) + '" class="' + (gO.t.pe === j ? 'on' : '') + '" style="--c:' + c + '"></button>'; }).join('') + '</div>';
    } else {
      L = B.CATALOGUE[gO.r].filter(function (e) { return gO.mag || B.possede(g, e.id); }); h += '<div class="gr-cartes">' + L.map(function (e) {
        var ok = B.possede(g, e.id), on = gO.t[gO.r] === e.id, c = on ? B.couleur(gO.t, r) : e.col; return '<button data-e="' + e.id + '" class="gr-c' + (on ? ' on' : '') + (ok ? ' ok' : '') + (!ok && e.prix < 0 ? ' verr' : '') + '">' + (e.forme || e.k === 'ch' ? icone(gO.r, c) : '<i class="rien"></i>') + '<b>' + esc(e.n) + '</b><small>' + (ok ? (g.t[gO.r] === e.id ? 'Porté' : 'À toi') : e.prix < 0 ? 'À gagner' : fmt(e.prix)) + '</small></button>';
      }).join('') + '</div>';
      var cur = B.IT[gO.t[gO.r]], pal = gO.r === 'co' ? B.CHEVEUX : B.COULEURS; if (cur.col && !cur.x.fixe) h += '<h4>Couleur</h4><div class="gr-coul"><button data-c="' + r.c + '" data-v="-1" aria-label="Couleur d’origine" class="' + (gO.t[r.c] < 0 ? 'on' : '') + '" style="--c:' + (cur.x.joueur ? (s.rt.myCol || cur.col) : cur.col) + '"></button>' + pal.map(function (c, j) { return c[1].toUpperCase() === (cur.x.joueur ? (s.rt.myCol || cur.col) : cur.col).toUpperCase() && gO.t[r.c] !== j ? '' : '<button data-c="' + r.c + '" data-v="' + j + '" aria-label="' + c[0] + '" class="' + (gO.t[r.c] === j ? 'on' : '') + '" style="--c:' + c[1] + '"></button>'; }).join('') + '</div>';
    }
    var li = $('gr-liste'), haut = li.scrollTop; li.innerHTML = h; li.scrollTop = neuf ? 0 : haut;
    var m = manque(), p = $('gr-pied'), prix = 0, bloc = null; m.forEach(function (e) { if (e.prix < 0) bloc = e; else prix += e.prix; });
    if (bloc) p.innerHTML = '<p>« ' + esc(bloc.n) + ' » se gagne : ' + esc(B.comment(bloc)) + '</p><button class="btn small ghost" id="gr-rem">Remettre</button>'; else if (m.length) p.innerHTML = '<button class="btn small ghost" id="gr-rem">Remettre</button><button class="btn" id="gr-ok"' + (s.money.propre + s.money.sale < prix ? ' disabled' : '') + '>Acheter · ' + fmt(prix) + '</button>'; else p.innerHTML = gO.mag ? '<p>Touche un article pour l’essayer.</p><button class="btn small" id="gr-fin">Terminé</button>' : '<button class="btn small ghost" id="gr-gps">Itinéraire friperie</button><button class="btn small" id="gr-fin">Terminé</button>';
    if ($('gr-rem')) $('gr-rem').onclick = function () { S.play('retour'); gO.t = B.tenue(st().garde.t); dessinerGarde(); montrer(); };
    if ($('gr-ok')) $('gr-ok').onclick = acheter; if ($('gr-fin')) $('gr-fin').onclick = fermer; if ($('gr-gps')) $('gr-gps').onclick = function () { var b = B.boutique(); if (!b) return UI.toast('La friperie est à ' + BetonRegions.fiche(BetonRegions.DEFAUT).n + '.', 'info'); UI.act('waypoint', { w: { x: b.x, y: b.y, label: b.n } }); UI.toast('GPS : ' + b.n, 'info'); fermer(); };
    if (neuf) montrer();
  }
  function acheter() { var l = manque(), i, r; for (i = 0; i < l.length; i++) { r = UI.act('vetAchat', { id: l[i].id }); if (UI.fail(r)) return; } var t = B.tenue(gO.t); UI.act('vetPorter', { t: t }); var c = cine(); if (c && c.mode() === 'essai') { c.essaiGeste('coucou'); setTimeout(function () { if (gO && cine()) cine().essaiGeste(''); }, 1400); } dessinerGarde(); }
  $('gr-x').onclick = fermer; $('gr-nav').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.play('click'); gO.r = b.getAttribute('data-r'); gO.vueTout = false; dessinerGarde(); $('gr-liste').scrollTop = 0; montrer(); });
  $('gr-liste').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.play('click'); if (b.hasAttribute('data-e')) gO.t[gO.r] = b.getAttribute('data-e'), gO.t[rayon(gO.r).c] = -1; else gO.t[b.getAttribute('data-c')] = +b.getAttribute('data-v'); enregistrer(); dessinerGarde(); montrer(); });
  $('gr-liste').addEventListener('click', function (e) { var b = e.target.closest('[data-e]'); if (b) S.play(gO && gO.r === 'ch' ? 'chausse' : gO && gO.r === 'lu' ? 'monture' : 'tissu'); });
  var gl = null; $('gr-vue').addEventListener('pointerdown', function (e) { gl = { id: e.pointerId, x: e.clientX, x0: e.clientX }; try { this.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ } });
  $('gr-vue').addEventListener('pointermove', function (e) { if (!gl || e.pointerId !== gl.id) return; var c = cine(); if (c) c.tourner(e.clientX - gl.x); gl.x = e.clientX; });
  $('gr-vue').addEventListener('pointerup', function (e) { if (gl && Math.abs(e.clientX - gl.x0) < 5 && gO) { gO.vueTout = !gO.vueTout; montrer(); } gl = null; }); $('gr-vue').addEventListener('pointercancel', function () { gl = null; });

  /* ================= mode photo ================= */
  /* Six filtres faits maison : matrice de couleurs (la même à l'écran et dans l'image enregistrée), bords assombris, voile de couleur. */
  var FILTRES = [
    { id: '', n: 'Sans filtre' }, { id: 'lagune', n: 'Lagune', m: [1.02, 0.06, -0.04, 0.02, -0.03, 1.02, 0.04, 0, -0.08, 0.14, 1.06, 0.03], v: 0.35 }, { id: 'neon', n: 'Néon', m: [1.3, -0.22, 0.16, -0.05, -0.12, 0.98, 0.1, -0.05, 0.16, -0.14, 1.42, -0.02], v: 0.5 },
    { id: 'postale', n: 'Carte postale', m: [0.86, 0.16, 0.04, 0.1, 0.05, 0.84, 0.05, 0.075, 0.02, 0.12, 0.68, 0.07], v: 0.2, t: 'rgba(255,196,120,.10)' }, { id: 'encre', n: 'Encre', m: [0.42, 0.82, 0.16, -0.17, 0.42, 0.82, 0.16, -0.17, 0.42, 0.82, 0.16, -0.16], v: 0.55 },
    { id: 'sel', n: 'Sel', m: [0.72, 0.2, 0.06, 0.09, 0.12, 0.8, 0.08, 0.1, 0.1, 0.18, 0.84, 0.13], v: 0.12 }, { id: 'braise', n: 'Braise', m: [1.12, 0.28, 0.02, -0.02, 0.14, 0.74, 0.02, -0.03, 0.04, 0.1, 0.52, 0.02], v: 0.5 }
  ];
  var POSES = [['', 'Naturel'], ['coucou', 'Coucou'], ['victoire', 'Victoire'], ['croise', 'Bras croisés'], ['muscles', 'Costaud'], ['penseur', 'Penseur'], ['defi', 'Défi'], ['rit', 'Fou rire'], ['accroupi', 'Accroupi'], ['vol', 'Envol']];
  var ph = cree('section', 'photo', 'screen-over photo'), pO = null; ph.hidden = true; ph.setAttribute('aria-label', 'Mode photo');
  ph.innerHTML = '<svg width="0" height="0" aria-hidden="true"><defs>' + FILTRES.slice(1).map(function (f) { var m = f.m; return '<filter id="gtc-f-' + f.id + '" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix values="' + [m[0], m[1], m[2], 0, m[3], m[4], m[5], m[6], 0, m[7], m[8], m[9], m[10], 0, m[11], 0, 0, 0, 1, 0].join(' ') + '"/></filter>'; }).join('') + '</defs></svg>' +
    '<canvas id="ph-cadre"></canvas><div class="ph-geste" id="ph-geste"></div><div class="ph-haut"><button class="btn small ghost" id="ph-x">‹ Jeu</button><button class="btn small ghost" id="ph-defis"></button><button class="btn small ghost" id="ph-bord"></button></div>' +
    '<div class="ph-joy" id="ph-joy"><i></i></div><div class="ph-alt"><button class="round" id="ph-up" aria-label="Monter">▲</button><button class="round" id="ph-dn" aria-label="Descendre">▼</button></div>' +
    '<div class="ph-bas"><div class="ph-puces" id="ph-poses"></div><div class="ph-puces" id="ph-filtres"></div></div><button class="ph-clic" id="ph-clic" aria-label="Prendre la photo"><i></i></button><p class="ph-aide" id="ph-aide"></p><div class="ph-liste" id="ph-liste" hidden></div><div class="ph-tirage" id="ph-tirage" hidden></div>';
  function cote() { return Math.max(window.innerWidth, window.innerHeight); }
  function ouvrirPhoto() {
    var s = st(), c = cine(); if (!s || UI.mode() !== 'game' || ouvert() || !$('dlg').hidden || !mo.hidden) return; if (!c) { UI.toast('Le mode photo demande la vue 3D (Téléphone → Options).', 'bad'); return; } if (s.rt.inside || $('factory').hidden === false) { UI.toast('Sors dans la rue pour prendre une photo.', 'info'); return; }
    if (!$('pause').hidden) $('p-resume').click(); appliquerCalme(); if (!c.photo(s)) return; pO = { f: 0, p: 0, bord: true, tir: null }; ph.hidden = false; finBilan(); plein('en-photo', true); S.play('photo'); UI.syncPause(); if (document.pointerLockElement) document.exitPointerLock(); puces(); boucle();
    S.play('objectif');
  }
  function fermerPhoto() { if (!pO) return; if (pO.url) URL.revokeObjectURL(pO.url); pO = null; ph.hidden = true; plein('en-photo', false); filtrer(''); $('ph-tirage').hidden = $('ph-liste').hidden = true; var c = cine(); if (c && c.mode() === 'photo') c.finir(); UI.syncPause(); }
  function filtrer(id) { var cv = $('city3d'); if (cv) cv.style.filter = id ? 'url(#gtc-f-' + id + ')' : ''; }
  function puces() {
    $('ph-poses').innerHTML = POSES.map(function (p, i) { return '<button data-i="' + i + '" class="' + (pO.p === i ? 'on' : '') + '">' + p[1] + '</button>'; }).join(''); $('ph-filtres').innerHTML = FILTRES.map(function (f, i) { return '<button data-i="' + i + '" class="' + (pO.f === i ? 'on' : '') + '">' + f.n + '</button>'; }).join('');
    $('ph-defis').textContent = 'Défis ' + B.nbDefis(st().garde) + '/' + B.DEFIS.length; $('ph-bord').textContent = pO.bord ? 'Cadre : oui' : 'Cadre : non'; $('ph-aide').textContent = UI.isTouch() ? 'Glisse pour viser, deux doigts pour zoomer' : 'ZQSD : bouger · A et E : descendre, monter · glisser : viser · molette : zoom · Espace : photo'; cadre();
  }
  function rondC(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  /* Bords du filtre et cadre du jeu (vague, lieu, jour) : même dessin à l'écran et dans l'image. */
  function habillage(g, W, H, avecCadre) {
    var f = FILTRES[pO.f], s = st(), k = Math.min(W, H) / 720, d, i; if (f.t) { g.fillStyle = f.t; g.fillRect(0, 0, W, H); } if (f.v) { d = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56); d.addColorStop(0, 'rgba(10,4,24,0)'); d.addColorStop(1, 'rgba(10,4,24,' + f.v + ')'); g.fillStyle = d; g.fillRect(0, 0, W, H); }
    if (!avecCadre) return; var m = 14 * k, b = 58 * k; g.fillStyle = '#FFF8EC'; g.beginPath(); g.rect(0, 0, W, H); var x0 = m, y0 = m, x1 = W - m, y1 = H - b; g.moveTo(x0, y0); g.lineTo(x0, y1); for (i = 0; i <= 60; i++) g.lineTo(x0 + (x1 - x0) * i / 60, y1 + Math.sin(i / 60 * Math.PI * 2 * Math.round((x1 - x0) / (90 * k))) * 4 * k); g.lineTo(x1, y0); g.closePath(); g.fill('evenodd');
    var p = V.playerPos(s), q = V.DISTRICTS[V.districtAt(p.x, p.y)].n, h = Math.floor(s.clock / 60) % 24, mi = Math.floor(s.clock % 60), y = H - b * 0.42; g.textBaseline = 'middle'; g.fillStyle = '#D81B6A'; g.font = '400 ' + 23 * k + 'px Bungee, Rubik, sans-serif'; g.textAlign = 'left'; g.fillText('Grand Thune City', m + 6 * k, y); var w = g.measureText('Grand Thune City').width;
    g.fillStyle = '#160F24'; g.font = '700 ' + 17 * k + 'px Rubik, sans-serif'; g.textAlign = 'right'; var tx = q + ' · jour ' + s.day + ' · ' + h + ' h ' + (mi < 10 ? '0' : '') + mi; if (w + g.measureText(tx).width + 50 * k > W) tx = q + ' · jour ' + s.day; if (w + g.measureText(tx).width + 40 * k < W) g.fillText(tx, W - m - 6 * k, y);
  }
  function cadre() { var c = $('ph-cadre'), od = Math.min(2, window.devicePixelRatio || 1); c.width = window.innerWidth * od; c.height = window.innerHeight * od; habillage(c.getContext('2d'), c.width, c.height, pO.bord); }
  function appliquer(g, W, H, m) { var im = g.getImageData(0, 0, W, H), d = im.data, i, r, v, b; for (i = 0; i < d.length; i += 4) { r = d[i]; v = d[i + 1]; b = d[i + 2]; d[i] = m[0] * r + m[1] * v + m[2] * b + m[3] * 255; d[i + 1] = m[4] * r + m[5] * v + m[6] * b + m[7] * 255; d[i + 2] = m[8] * r + m[9] * v + m[10] * b + m[11] * 255; } g.putImageData(im, 0, 0); }
  function declencher() {
    if (!pO || pO.tir) return; var c = cine(), s = st(); if (!c) return; pO.tir = true; S.play('photo'); UI.vibrate(30); ph.classList.remove('flash'); void ph.offsetWidth; ph.classList.add('flash'); var toile = document.createElement('canvas'), f = FILTRES[pO.f], vus = c.vus(s); vus.filtre = f.id;
    try { G3.photographier(s, {}, UI.isTouch() ? 1600 : 1920, function (src) { toile.width = src.width; toile.height = src.height; var g = toile.getContext('2d'); g.drawImage(src, 0, 0); if (f.m) appliquer(g, toile.width, toile.height, f.m); habillage(g, toile.width, toile.height, pO.bord); }); } catch (e) { pO.tir = null; UI.toast('Photo impossible sur cet appareil.', 'bad'); return; }
    var r = UI.act('photoPrise', { p: vus }); toile.toBlob(function (bl) { if (!pO) return; if (pO.url) URL.revokeObjectURL(pO.url); pO.url = URL.createObjectURL(bl); tirage(r && r.defis || []); }, 'image/jpeg', 0.92);
  }
  function tirage(defis) {
    var t = $('ph-tirage'), nom = 'grand-thune-city-jour-' + st().day + '-' + (st().garde.n || 1) + '.jpg'; t.innerHTML = '<div class="ph-carte"><img alt="Ta photo" src="' + pO.url + '">' + (defis.length ? '<p class="ok">Défi réussi : ' + defis.map(function (i) { return esc(B.DP[i].n); }).join(', ') + '</p>' : '') + '<div class="row"><button class="btn small ghost" id="ph-re">Continuer</button><a class="btn small" id="ph-dl" download="' + nom + '" href="' + pO.url + '">Enregistrer</a></div><small>L’image reste sur ton appareil.</small></div>'; t.hidden = false;
    S.play('tirage');
    $('ph-re').onclick = function () { S.play('click'); finTirage(); }; $('ph-dl').onclick = function () { S.play('click'); setTimeout(finTirage, 400); };
  }
  function finTirage() { if (!pO) return; $('ph-tirage').hidden = true; pO.tir = null; puces(); }
  function listeDefis() { var l = $('ph-liste'), g = st().garde; l.innerHTML = '<div class="ph-carte"><h3>Défis photo</h3><ul>' + B.DEFIS.map(function (d) { return '<li class="' + (g.ph[d.id] ? 'fait' : '') + '"><b>' + esc(d.n) + '</b><span>' + esc(d.d) + '</span><em>' + (g.ph[d.id] ? 'Réussi' : '+' + fmt(d.gain)) + '</em></li>'; }).join('') + '</ul><p>3 défis : lunettes étoiles · 5 : palmes de ville · 8 : mouette de compagnie</p><button class="btn small" id="ph-lf">Fermer</button></div>'; l.hidden = false; $('ph-lf').onclick = function () { S.play('click'); l.hidden = true; }; }
  $('ph-x').onclick = function () { S.play('retour'); fermerPhoto(); }; $('ph-clic').onclick = declencher; $('ph-defis').onclick = function () { S.play('click'); listeDefis(); }; $('ph-bord').onclick = function () { S.play('click'); pO.bord = !pO.bord; puces(); };
  $('ph-poses').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; S.play('click'); pO.p = +b.getAttribute('data-i'); cine().poser(POSES[pO.p][0]); puces(); }; $('ph-filtres').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; S.play('click'); pO.f = +b.getAttribute('data-i'); filtrer(FILTRES[pO.f].id); puces(); };
  window.addEventListener('resize', function () { if (pO) cadre(); });
  /* commandes : clavier et souris, ou un doigt pour viser, deux pour zoomer, petit joystick pour avancer */
  var tk = {}, joy = null, alt = 0, ptr = {}, ecart = 0;
  document.addEventListener('keydown', function (e) { if (!pO) return; var k = e.key.toLowerCase(); if (k === 'escape') return; tk[k] = true; if (k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) { if (pO.tir) finTirage(); else declencher(); } } if (k === 'o' && !e.repeat && pO.vu) fermerPhoto(); if (k.indexOf('arrow') === 0) e.preventDefault(); });
  document.addEventListener('keyup', function (e) { tk[e.key.toLowerCase()] = false; if (pO) pO.vu = true; }); window.addEventListener('blur', function () { tk = {}; });
  var pg = $('ph-geste'); function cles() { return Object.keys(ptr); }
  pg.addEventListener('pointerdown', function (e) { ptr[e.pointerId] = { x: e.clientX, y: e.clientY }; ecart = 0; try { pg.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ } });
  pg.addEventListener('pointermove', function (e) { var p = ptr[e.pointerId], c = cine(), n; if (!p || !c) return; n = cles(); if (n.length === 1) { var k = UI.isTouch() ? 1.7 : 1; c.entree.dx -= (e.clientX - p.x) * k; c.entree.dy -= (e.clientY - p.y) * k; } p.x = e.clientX; p.y = e.clientY; if (n.length === 2) { var a = ptr[n[0]], b = ptr[n[1]], d = Math.hypot(a.x - b.x, a.y - b.y); if (ecart) c.entree.zoom -= (d - ecart) * 0.006; ecart = d; } });
  function lache(e) { delete ptr[e.pointerId]; ecart = 0; } pg.addEventListener('pointerup', lache); pg.addEventListener('pointercancel', lache); pg.addEventListener('wheel', function (e) { e.preventDefault(); if (cine()) cine().entree.zoom += e.deltaY > 0 ? 0.09 : -0.09; }, { passive: false });
  var pj = $('ph-joy'), pk = pj.firstChild; pj.addEventListener('pointerdown', function (e) { var r = pj.getBoundingClientRect(); joy = { id: e.pointerId, x: r.left + r.width / 2, y: r.top + r.height / 2, vx: 0, vy: 0 }; try { pj.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ } bougeJ(e); });
  function bougeJ(e) { if (!joy || e.pointerId !== joy.id) return; var dx = (e.clientX - joy.x) / 40, dy = (e.clientY - joy.y) / 40, l = Math.max(1, Math.hypot(dx, dy)); joy.vx = dx / l; joy.vy = dy / l; pk.style.transform = 'translate(' + joy.vx * 30 + 'px,' + joy.vy * 30 + 'px)'; } pj.addEventListener('pointermove', bougeJ); function finJ() { joy = null; pk.style.transform = ''; } pj.addEventListener('pointerup', finJ); pj.addEventListener('pointercancel', finJ);
  [['ph-up', 1], ['ph-dn', -1]].forEach(function (q) { var b = $(q[0]); b.addEventListener('pointerdown', function () { alt = q[1]; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { b.addEventListener(n, function () { alt = 0; }); }); });
  function boucle() { if (!pO) return; var c = cine(); if (!c || c.mode() !== 'photo') { fermerPhoto(); return; } var e = c.entree, fige = !!pO.tir; e.mx = fige ? 0 : (tk.d || tk.arrowright ? 1 : 0) - (tk.q || tk.arrowleft ? 1 : 0) + (joy ? joy.vx : 0); e.my = fige ? 0 : (tk.s || tk.arrowdown ? 1 : 0) - (tk.z || tk.w || tk.arrowup ? 1 : 0) + (joy ? joy.vy : 0); e.mz = fige ? 0 : (tk.e ? 1 : 0) - (tk.a ? 1 : 0) + alt; e.vite = !!tk.shift; requestAnimationFrame(boucle); }

  /* ================= général ================= */
  function ouvert() { return !!(gO || pO); }
  function fermer(tout) { if (gO) fermerGarde(); if (pO) { if (!tout && !$('ph-liste').hidden) $('ph-liste').hidden = true; else if (!tout && pO.tir) finTirage(); else fermerPhoto(); } if (tout === true) { finB(); finBilan(); finMoment(); var c = cine(); if (c && c.mode()) c.finir(true); plein('tournage', false); } }
  $('p-photo').onclick = function () { S.play('click'); ouvrirPhoto(); };
  appliquerCalme();

  /* scènes de vérification : ?dev=garderobe, friperie, photo, scene-<mission>[-outro], moment-succes|ko|arrete, bilan, boutique */
  function essais() {
    var d = /[?&]dev=([^&]*)/.exec(location.search); d = d && decodeURIComponent(d[1]); if (!d || !st()) return; var s = st(), m; function quand(f) { var iv = setInterval(function () { if (cine() && !$('trajet').classList.contains('la')) { clearInterval(iv); setTimeout(f, 300); } }, 60); }
    if (d.indexOf('garderobe') === 0) quand(function () { ouvrirGarde(false); }); if (d.indexOf('friperie') === 0) { s.money.propre = 4000; quand(function () { ouvrirGarde(true); }); } if (d.indexOf('boutique') === 0) { var b = B.boutique(); V.teleport(s, b.x - 26, b.y + 6); s.player.a = 0; }
    if (d.indexOf('photo') === 0) quand(ouvrirPhoto); var ms; if ((ms = /^scene-(\w+?)(-outro)?(-loin)?(-touch)?$/.exec(d))) { var M = X.SM[ms[1]], p = X.pos(M.at); if (!ms[3]) V.teleport(s, p.x, p.y); s.tuto.done = true; quand(function () { var i = Core.emit, l = ms[2] ? (M.outros ? M.outros.lagune : M.outro) : M.intro; i(s, ms[2] ? 'storyOk' : 'storyStart', ms[2] ? { id: M.id, n: M.n, reward: M.reward, outro: l, xp: M.xp, t: 214, rec: true, quoi: M.unlock } : { id: M.id, n: M.n, intro: l, who: M.who }); }); }
    if ((m = /^moment-(\w+)/.exec(d))) { s.tuto.done = true; quand(function () { setTimeout(function () { moment(m[1], { n: 'Mama et les cuves', reward: 2600, where: 'Hôpital', fee: 300 }); }, 700); }); } if (d.indexOf('bilan') === 0) quand(function () { bilan({ n: 'La Guerre des Docks', reward: 5000, xp: 800, t: 214, rec: true, quoi: 'turf' }); });
  }
  setTimeout(essais, 0);

  return { titre: titre, arrivee: arrivee, raccrocher: finAppel, replique: replique, finScene: finScene, sousTitres: sousTitres, moment: moment, allure: allure, attente: attente, bilan: bilan, bilanMetier: bilanMetier, ouvrirGarde: ouvrirGarde, ouvrirPhoto: ouvrirPhoto, ouvert: ouvert, fermer: fermer, declencher: declencher, calme: calme, fil: fil, taireFil: taireFil, appels: appels, toucheAppel: toucheAppel };
})();
