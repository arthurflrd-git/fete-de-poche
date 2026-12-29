/* Grand Thune City — interface : écran titre, HUD, commandes (clavier, souris, tactile), usine, téléphone,
 * dialogues, notifications, sauvegarde automatique et lien avec le hub « Mes jeux ».
 */
var BetonUI = (function () {
  'use strict';
  var Core = BetonCore, U = BetonUsine, V = BetonVille, E = BetonEco, A = BetonAction, R = BetonRender, FR = BetonUsineRender, S = BetonAudio, X = BetonEmpire;
  var $ = function (id) { return document.getElementById(id); };
  var fmt = Core.fmt;
  /* Pas de « ? » ou de « ! » seul en début de ligne : espace insécable, comme en typographie française. */
  function typo(s) { return String(s).replace(/ ([?!:;»€])/g, '\u00A0$1').replace(/« /g, '«\u00A0'); }
  function esc(s) { return typo(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var st = null, demo = null, mode = 'title', paused = false, isTouch = false;
  /* Session : solo par défaut ; la coop (coop.js) fournit un autre objet avec les mêmes méthodes. */
  var SOLO = {
    kind: 'solo',
    save: function () { return st ? Core.save(st) : false; },
    step: function (dt, inp) { var left = dt; while (left > 1e-4) { var d = Math.min(0.033, left); Core.step(st, d, inp); inp.enter = false; inp.attackPressed = false; inp.weapon = null; inp.esquive = false; left -= d; } },
    canPause: true,
    act: null
  };
  var session = SOLO;
  var OPTS = { sound: true, shake: true, name: '', vue: '3d', gfx: 'auto', sens: 1 };
  var G3 = typeof GTC3D !== 'undefined' ? GTC3D : null;
  function en3D() { return !!(G3 && G3.is3D()); }
  var U3 = typeof BetonUsine3D !== 'undefined' ? BetonUsine3D : null, P3 = typeof BetonPlan3D !== 'undefined' ? BetonPlan3D : null; // usine et plan de défense en 3D
  try { var o = JSON.parse(localStorage.getItem('beton.opts') || '{}'); for (var k in o) OPTS[k] = o[k]; } catch (e) { /* stockage indisponible */ }
  function saveOpts() { try { localStorage.setItem('beton.opts', JSON.stringify(OPTS)); } catch (e) { /* ignoré */ } }
  S.setOn(OPTS.sound);
  var VOLS = [['volMusique', 'musique', 'Musique'], ['volEffets', 'effets', 'Effets'], ['volAmbiance', 'ambiance', 'Ambiance']];
  function reglerVolumes() { VOLS.forEach(function (v) { S.setVolume(v[1], OPTS[v[0]] == null ? 1 : OPTS[v[0]]); }); }
  reglerVolumes(); S.titre(true);

  /* ================= démarrage ================= */
  var cityCv = $('city');
  R.init(cityCv);
  window.addEventListener('resize', function () { R.resize(); });
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) setTouch(true);
  window.addEventListener('touchstart', function () { setTouch(true); S.unlock(); }, { passive: true });
  window.addEventListener('pointerdown', function () { S.unlock(); });
  function setTouch(v) { if (isTouch === v) return; isTouch = v; document.body.classList.toggle('touch', v); R.setPerf(v); if (st && !st.tuto.done) showTuto(); }

  function makeDemo() {
    demo = Core.newGame(99); demo.tuto.done = true; demo.clock = 19 * 60 + 10;
    demo.rt.inside = '__demo'; demo.demoT = 0;
  }
  makeDemo();
  function refreshTitle() {
    var has = Core.hasSave();
    $('btn-continue').disabled = !has;
    $('btn-continue').textContent = has ? 'Continuer' : 'Aucune partie solo';
    $('btn-new').classList.toggle('big', !has);
  }
  refreshTitle();
  updateSoundLabels();

  $('btn-continue').onclick = function () {
    var s = Core.load();
    if (s) reprendre(s); else illisible();
  };
  /* La partie ne s'ouvre plus : elle est mise de côté, puis on propose la copie de secours. Rien n'est écrasé sans accord. */
  function illisible() {
    var s = Core.lireSecours(Core.SAVE_KEY, Core.deserialize), cote = Core.mettreDeCote(Core.SAVE_KEY) ? ' Le fichier abîmé est gardé de côté.' : '';
    if (s) confirmBox('Sauvegarde abîmée', 'Ta dernière partie ne s’ouvre plus. Une copie de secours existe : jour ' + s.day + ', ' + fmt(E.totalMoney(s)) + ', du ' + new Date(s.savedAt || Date.now()).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) + '.' + cote, 'Reprendre la copie', function () { reprendre(s); });
    else confirmBox('Sauvegarde illisible', 'Ta dernière partie ne s’ouvre plus et il n’y a pas de copie de secours.' + cote + ' Commencer une nouvelle partie ?', 'Nouvelle partie', nouvelle);
  }
  function reprendre(s) {
    var away = (Date.now() - (s.savedAt || Date.now())) / 1000;
    startGame(s);
    var off = Core.offline(st, away);
    if (off && (off.gain > 0 || off.made > 0)) toast('Pendant ton absence (' + Math.max(1, Math.round(off.seconds / 60)) + ' min) : ' + off.made + ' objets produits, ' + (off.gain >= 0 ? '+' : '') + fmt(off.gain), 'good', 6000);
  }
  $('btn-new').onclick = function () {
    if (Core.hasSave()) confirmBox('Nouvelle partie', 'Ta partie solo actuelle sera remplacée. Continuer ?', 'Recommencer', nouvelle);
    else nouvelle();
  };
  function nouvelle() { if (Core.hasSave() && !Core.load()) Core.mettreDeCote(Core.SAVE_KEY); startGame(Core.newGame()); act('accueil'); showTuto(); }
  /* ---------- les 10 villes ---------- */
  function ouvrirVilles() {
    var L = BetonAtlas.VILLES, g = $('villes-grille'), c = $('villes-carte');
    if (!g.firstChild) {
      g.innerHTML = L.map(function (v) { return '<button class="ville" data-ville="' + v.id + '"><img src="img/villes/' + v.id + '.jpg" alt="" loading="lazy" width="480" height="270"><b>' + esc(v.n) + '</b><span>' + esc(v.dit) + '</span></button>'; }).join('');
      c.insertAdjacentHTML('beforeend', L.map(function (v) { return '<button class="point" data-ville="' + v.id + '" style="left:' + v.x * 100 + '%;top:' + v.y * 100 + '%" aria-label="' + esc(v.n) + '"></button>'; }).join(''));
    }
    $('villes').hidden = false; $('villes').scrollTop = 0;
  }
  function allerVille(id) {
    var v = BetonAtlas.VILLES.filter(function (x) { return x.id === id; })[0], q = BetonAtlas.depart(id), s; if (!v || !q) return;
    $('villes').hidden = true;
    if (Core.hasSave()) { s = Core.load(); if (!s) return illisible(); reprendre(s); }
    else { s = Core.newGame(undefined, BetonAtlas.MONDE); Core.skipTutorial(s); startGame(s); }
    fail(BetonVoyage.rapide(st, BetonAtlas.MONDE, q, v.n));
  }
  $('btn-villes').onclick = ouvrirVilles;
  $('villes-close').onclick = function () { $('villes').hidden = true; };
  $('villes').onclick = function (e) { var b = /** @type {HTMLElement} */ (e.target).closest('[data-ville]'); if (b) allerVille(b.getAttribute('data-ville')); };
  $('btn-sound-t').onclick = toggleSound; $('p-sound').onclick = toggleSound;
  function toggleSound() { OPTS.sound = !OPTS.sound; S.setOn(OPTS.sound); saveOpts(); if (st) st.settings.sound = OPTS.sound; updateSoundLabels(); S.unlock(); S.play('click'); }
  function updateSoundLabels() { var t = 'Son : ' + (OPTS.sound ? 'activé' : 'coupé'); $('btn-sound-t').textContent = t; $('p-sound').textContent = t; }

  function startGame(s, sess) {
    st = s; session = sess || SOLO; st.settings.sound = OPTS.sound; st.settings.shake = OPTS.shake; mode = 'game'; paused = false;
    R.cam.init = false;
    $('title').classList.remove('show'); $('title').hidden = true;
    $('hud').hidden = false;
    document.body.classList.toggle('coop', session.kind !== 'solo' && session.kind !== 'prototype');
    session.save(); hubProgress(true); mapView = { zoom: 1 };
    if (st.regionPerdue) { delete st.regionPerdue; toast('Ta partie était dans une région absente de cette version : te revoilà à ' + V.region().n + '. Rien n’est perdu.', 'info', 7000); }
    if (!st.tuto.done) showTuto(); else $('banner').hidden = true;
    S.unlock(); if (SC()) SC().arrivee();
  }
  function quitToTitle() {
    if (st) session.save();
    if (session.leave) session.leave();
    closeAll(); mode = 'title'; st = null; session = SOLO;
    document.body.classList.remove('coop');
    $('hud').hidden = true; $('title').hidden = false; $('title').classList.add('show');
    Core.oublierSauve(); refreshTitle();
    S.stopLoops(); S.titre(true);
  }
  /* Départ demandé par le joueur : jamais sans prévenir si la partie n'a pas pu être enregistrée. */
  function quitter() {
    if (st) session.save(); if (!st || !Core.etatSauve().pb) return quitToTitle();
    confirmBox('Partie non sauvegardée', 'Si tu quittes maintenant, tu perds tout ce que tu as fait ' + depuisSauve() + '.', 'Quitter quand même', quitToTitle); $('dlg').classList.add('top');
  }

  /* ---------- alerte de sauvegarde ----------
   * Reste affichée tant que l'enregistrement échoue (essai toutes les 4 s), disparaît toute seule dès qu'il remarche. */
  var RAISONS = {
    plein: 'Plus de place pour enregistrer. Libère de l’espace sur l’appareil, puis réessaie. N’efface pas les données de ce site : tes parties y sont.',
    bloque: 'Le navigateur refuse d’enregistrer (navigation privée, ou données de sites bloquées).',
    contenu: 'Erreur interne du jeu. Ta sauvegarde précédente est intacte.'
  };
  function depuisSauve() { var t = Core.etatSauve().ok, m = Math.floor((Date.now() - t) / 60000); return !t ? 'depuis le début de cette session' : m < 1 ? 'depuis moins d’une minute' : 'depuis ' + m + ' min'; }
  function alerteSauve() {
    var e = Core.etatSauve(), b = $('sauve'), la = !!(st && e.pb); if (!la) { b.hidden = true; return; }
    $('sauve-t').textContent = typo((RAISONS[e.pb] || RAISONS.bloque) + ' Rien n’est enregistré ' + depuisSauve() + ' : ne ferme pas la page.'); b.hidden = false;
  }
  Core.surSauve(function (e) { if (e.pb) reduireSauve(false); else if (st) toast('Sauvegarde rétablie.', 'good'); alerteSauve(); });
  $('sauve-r').onclick = function () { S.play('click'); if (st && !session.save()) { alerteSauve(); toast('Toujours impossible d’enregistrer.', 'bad'); } };
  function reduireSauve(oui) { $('sauve').classList.toggle('petit', oui); $('sauve-p').textContent = oui ? 'Voir' : 'Réduire'; }
  $('sauve-p').onclick = function () { S.play('click'); reduireSauve(!$('sauve').classList.contains('petit')); };
  window.addEventListener('beforeunload', function (e) { if (st) session.save(); if (st && Core.etatSauve().pb) { e.preventDefault(); e.returnValue = ''; } });


  /* ================= sauvegarde & hub ================= */
  var lastHub = '';
  function hubProgress(force) {
    if (!st || session.kind === 'prototype') return;
    var s = (session.kind !== 'solo' ? 'Coop · ' : '') + E.summary(st);
    if (force || s !== lastHub) { lastHub = s; try { if (window.Hub && Hub.progress) Hub.progress('beton', s); } catch (e) { /* hub absent */ } }
  }
  setInterval(function () { if (st && mode === 'game') { session.save(); alerteSauve(); hubProgress(); } }, 4000);
  document.addEventListener('visibilitychange', function () { if (document.hidden && st) { session.save(); if (mode === 'game' && !anyOverlay() && session.canPause) openPause(); } });
  window.addEventListener('pagehide', function () { if (st) session.save(); });

  /* ================= entrées ================= */
  var keys = {}, input = {}, enterQueued = false, attackQueued = false, weaponQueued = null, esquiveQueued = false;
  var mouse = { x: 0, y: 0, down: false, t: -99 };
  var joy = { id: null, x: 0, y: 0, vx: 0, vy: 0 }, sprintBtn = false, attackBtn = false;
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    var k = e.key.toLowerCase();
    if (k === 'tab') e.preventDefault();
    if (mode !== 'game') return;
    setTouch(false);
    if (trajet.on) return; // rien ne se commande derrière l'écran de trajet
    if (fOpen && !anyOverlay()) { factoryKey(k, e); return; }
    if (!$('td').hidden && $('phone').hidden && $('pause').hidden && $('dlg').hidden && toucheTD(k)) { e.preventDefault(); return; }
    if (k === 'escape') {
      if (performance.now() - lockT < 300) return; // Échap vient de libérer la souris : la pause est déjà ouverte
      if ($('dlg').hidden === false) closeDlg(); else if (SC() && SC().ouvert()) SC().fermer(); else if (!$('phone').hidden) closePhone(); else if (!$('pause').hidden) closePause(); else openPause();
      return;
    }
    if (anyOverlay()) { if ((k === 'tab' || k === 'm') && !$('phone').hidden) closePhone(); return; }
    keys[k] = true;
    if (k === ' ' || k === 'enter' || (e.ctrlKey && k.length === 1 && 'zqsdwaefpgh'.indexOf(k) >= 0)) e.preventDefault(); // Ctrl sert d'esquive : pas de raccourci du navigateur
    if ((k === 'control' || k === 'x') && !e.repeat && !myCar()) esquiveQueued = true;
    if (k === 'y' && !e.repeat) { reessayer(); blanchirTuto(); }
    if ('njk'.indexOf(k) >= 0 && !e.repeat && ($('alert').hidden || !toucheAlerte(k)) && SC()) SC().toucheAppel(k);
    if (k === 'e' || k === 'f' || k === 'enter') { if (!e.repeat) interact(); }
    if (k === 'v' && !e.repeat && en3D()) toast(G3.changerCamera(), 'info', 1200);
    if (k === 'm') openPhone('carte');
    if (k === 'tab' || k === 'p') openPhone(null);
    if (k === 't') openPhone('recherche');
    if (k === 'c') openPhone('contrats');
    if (k === 'b') openPhone('business');
    if (k === 'h') openPhone('histoire');
    if (k === 'g') openPhone('activites');
    if (k === 'o' && !e.repeat && SC()) SC().ouvrirPhoto();
    if (k === 'r' && !e.repeat) radioNext();
    if (k >= '1' && k <= '6') weaponQueued = A.ORDRE_ARMES[+k - 1];
    if (k === ' ' && !myCar()) attackQueued = true;
  });
  document.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', function () { keys = {}; mouse.down = viseBtn = sprintBtn = attackBtn = nitroBtn = false; joy.id = regard.id = null; joy.vx = joy.vy = 0; $('joy').hidden = true; });
  // Ctrl (roulade) + W, avancer sur un clavier QWERTY, fermerait l'onglet : le navigateur demande confirmation
  window.addEventListener('beforeunload', function (e) { if (mode === 'game' && keys.control && keys.w) { keys = {}; e.preventDefault(); e.returnValue = ''; } });
  /* Vue 3D : la souris capturée tourne la caméra ; sans capture possible, on tourne en glissant. */
  var lockT = -999, lockWanted = false, lockKo = false, lockRate = 0, captif = false, viseBtn = false, regard = { id: null, x: 0, y: 0 };
  function locked() { return document.pointerLockElement === cityCv; }
  function lockMouse() {
    if (lockKo || locked() || !cityCv.requestPointerLock) return false;
    lockWanted = true;
    try { var pr = cityCv.requestPointerLock(); if (pr && pr.catch) pr.catch(function () { lockWanted = false; }); } catch (e) { lockKo = true; lockWanted = false; return false; }
    return true;
  }
  function freeMouse() { lockWanted = false; if (locked()) document.exitPointerLock(); }
  /* Un refus isolé est normal (Chrome l'impose juste après Échap) : on ne renonce qu'après trois refus sans aucune réussite. */
  document.addEventListener('pointerlockerror', function () { lockWanted = false; if (lockRate >= 0 && ++lockRate >= 3) lockKo = true; });
  document.addEventListener('pointerlockchange', function () {
    if (locked()) { lockRate = -1; return; }
    mouse.down = false; viseBtn = false;
    if (lockWanted) { lockWanted = false; captif = true; lockT = performance.now(); if (mode === 'game' && !anyOverlay() && !fOpen) openPause(); }
  });
  cityCv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('mousemove', function (e) {
    if (!en3D() || mode !== 'game' || isTouch) return;
    if (locked() || ((mouse.down || viseBtn) && e.target === cityCv)) G3.regarder(e.movementX || 0, e.movementY || 0);
  });
  // tactile : glisser hors du joystick et des boutons tourne la caméra
  cityCv.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' || regard.id !== null || !en3D()) return; regard.id = e.pointerId; regard.x = e.clientX; regard.y = e.clientY; });
  window.addEventListener('pointermove', function (e) { if (e.pointerId !== regard.id) return; G3.regarder((e.clientX - regard.x) * 2.1, (e.clientY - regard.y) * 1.8); regard.x = e.clientX; regard.y = e.clientY; });
  function finRegard(e) { if (e.pointerId === regard.id) regard.id = null; }
  window.addEventListener('pointerup', finRegard); window.addEventListener('pointercancel', finRegard);
  cityCv.addEventListener('mousemove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); });
  cityCv.addEventListener('mousedown', function (e) {
    if (mode !== 'game' || isTouch) return;
    if (en3D()) {
      if (e.button === 2) viseBtn = true;
      if (!locked() && lockMouse()) return; // le premier clic capture seulement la souris
    }
    if (e.button !== 0) return; mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = performance.now(); attackQueued = true;
  });
  window.addEventListener('mouseup', function (e) { if (e.button === 2) viseBtn = false; else mouse.down = false; });

  // joystick virtuel
  var jz = $('joy-zone'), jv = $('joy'), jk = $('joy-k');
  jz.addEventListener('pointerdown', function (e) {
    if (joy.id !== null) return;
    joy.id = e.pointerId; joy.x = e.clientX; joy.y = e.clientY; joy.vx = joy.vy = 0;
    jv.hidden = false; jv.style.left = joy.x + 'px'; jv.style.top = joy.y + 'px'; jk.style.transform = 'translate(-50%,-50%)';
    try { jz.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ }
    e.preventDefault();
  });
  jz.addEventListener('pointermove', function (e) {
    if (e.pointerId !== joy.id) return;
    var dx = e.clientX - joy.x, dy = e.clientY - joy.y, d = Math.hypot(dx, dy), R0 = 52;
    if (d > R0 * 1.6) { joy.x += dx / d * (d - R0 * 1.6); joy.y += dy / d * (d - R0 * 1.6); jv.style.left = joy.x + 'px'; jv.style.top = joy.y + 'px'; dx = e.clientX - joy.x; dy = e.clientY - joy.y; d = Math.hypot(dx, dy); }
    var kk = Math.min(1, d / R0);
    joy.vx = d ? dx / d * kk : 0; joy.vy = d ? dy / d * kk : 0;
    jk.style.transform = 'translate(calc(-50% + ' + (joy.vx * R0) + 'px), calc(-50% + ' + (joy.vy * R0) + 'px))';
  });
  function joyEnd(e) { if (e.pointerId !== joy.id) return; joy.id = null; joy.vx = joy.vy = 0; jv.hidden = true; }
  jz.addEventListener('pointerup', joyEnd); jz.addEventListener('pointercancel', joyEnd);
  function holdBtn(el, on, off) {
    el.addEventListener('touchend', function (e) { e.preventDefault(); }, { passive: false }); // sinon le « clic » qui suit referme la fenêtre que le bouton vient d'ouvrir
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); el.classList.add('on'); on(); try { el.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ } });
    var up = function () { el.classList.remove('on'); if (off) off(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  }
  holdBtn($('t-attack'), function () { attackBtn = true; attackQueued = true; }, function () { attackBtn = false; });
  holdBtn($('t-sprint'), function () { sprintBtn = true; }, function () { sprintBtn = false; });
  holdBtn($('t-enter'), function () { interact(); });
  holdBtn($('t-weapon'), function () { cycleWeapon(); });
  var nitroBtn = false;
  $('btn-cam').onclick = function () { if (en3D()) toast(G3.changerCamera(), 'info', 1200); this.blur(); };
  holdBtn($('t-nitro'), function () { nitroBtn = true; }, function () { nitroBtn = false; });
  $('radio').addEventListener('click', function () { radioNext(); });
  function radioNext() {
    var s2 = S.radioNext(); S.unlock();
    toast(s2 ? 'Radio : ' + s2.n + ' — ' + s2.d : 'Radio coupée', 'info', 1800);
    updateRadio(true);
  }
  function cycleWeapon() {
    var m = E.mods(st), list = A.ORDRE_ARMES.filter(function (w) { return m.weapons[w]; });
    var i = list.indexOf(st.player.weapon); weaponQueued = list[(i + 1) % list.length]; S.play('click');
  }
  function myCar() { return st && !!st.player.car; }

  function buildInput() {
    var mx = 0, my = 0;
    if (keys.z || keys.w || keys.arrowup) my -= 1;
    if (keys.s || keys.arrowdown) my += 1;
    if (keys.q || keys.a || keys.arrowleft) mx -= 1;
    if (keys.d || keys.arrowright) mx += 1;
    var inCar = myCar(), useJoy = joy.id !== null;
    if (useJoy) { mx = joy.vx; my = joy.vy; }
    var trois = en3D(), avant = 0, aide = false;
    if (trois && !inCar) { // à pied : « haut » = vers le fond de l'image
      var l3 = Math.min(1, Math.hypot(mx, my));
      if (l3 > 0.01) { avant = Math.atan2(my, mx) + G3.camera.yaw + Math.PI / 2; mx = Math.cos(avant) * l3; my = Math.sin(avant) * l3; }
    } else if (trois && useJoy) { // au volant : le pouce posé accélère tout seul, gauche-droite tourne, tirer vers le bas freine puis recule
      var recule = my > 0.45 && my > Math.abs(mx) * 0.7, braque = Math.max(0, Math.min(1, (Math.abs(mx) - 0.08) / 0.84));
      my = recule ? Math.min(1, (my - 0.3) * 1.6) : -Math.max(0.75, Math.min(1, 0.75 - my * 0.5)); mx = Math.sign(mx) * Math.pow(braque, 1.6); useJoy = false; aide = true;
    }
    input = { mx: mx, my: my, abs: useJoy, aide: aide };
    input.sprint = !!keys.shift || sprintBtn;
    input.hb = inCar && (!!keys[' '] || sprintBtn);
    input.nitro = inCar && (!!keys.shift || nitroBtn);
    input.attack = (!inCar && (!!keys[' '] || mouse.down || attackBtn));
    input.attackPressed = attackQueued; attackQueued = false;
    input.enter = enterQueued; enterQueued = false;
    input.weapon = weaponQueued; weaponQueued = null;
    input.aim = null; input.aiming = false;
    if (trois) {
      var feu = !!(A.WEAPONS[st.player.weapon] || {}).ammo, tire = input.attack || input.attackPressed;
      G3.viseur(viseBtn && !inCar);
      if (!isTouch && !inCar && (viseBtn || (feu && tire))) {
        var vs = G3.viser(st); input.face = viseBtn ? vs.a : null; input.aiming = viseBtn;
        if (tire) input.aim = { x: vs.x, y: vs.y };
        $('viseur').classList.toggle('ok', vs.verrou);
      }
      $('viseur').hidden = isTouch || inCar || !(viseBtn || feu);
    } else if (!isTouch && !inCar && performance.now() - mouse.t < 2500) {
      var w = R.toWorld(mouse.x, mouse.y);
      if (mouse.down || input.attackPressed) input.aim = { x: w.x, y: w.y };
      input.face = Math.atan2(w.y - st.player.y, w.x - st.player.x); input.aiming = true;
    }
    return input;
  }

  /* ================= interaction contextuelle ================= */
  function near(p, r) { var pp = V.playerPos(st); return p && Math.hypot(pp.x - p.x, pp.y - p.y) < r; }
  function garageLa() { return myCar() && X.customsOpen(st) && near(X.pos('garageport'), 110) && !V.CARS[st.rt.playerCar.type].boat; }
  function empireContext() {
    if (!st.story) return null;
    var r = myCar() ? 80 : 56, i;
    var garage = garageLa(); if (garage && !(!st.story.active && X.availableStories(st).some(function (m) { return near(X.pos(m.at), r); }))) return { kind: 'customs', label: 'Garage', text: 'Ribaud Customs : peinture, moteur, nitro…' };
    var av; if (!st.story.active) { av = X.availableStories(st); for (i = 0; i < av.length; i++) if (near(X.pos(av[i].at), r)) return { kind: 'story', m: av[i], label: 'Mission', text: av[i].n + ' (' + X.CAST[av[i].who].n + ')' }; }
    if (!st.job && !st.story.active && !A.stars(st)) for (i = 0, av = X.activites(); i < av.length; i++) { var ac = av[i]; if (st.level >= ac.lvl && near(X.pos(ac.start), r + 10)) return { kind: 'job', ac: ac, label: 'Activité', text: ac.n }; }
    return null;
  }
  /* En l'air (engin volant ou parachute) : une seule action utile à la fois. */
  function enVol() { var c = myCar() && st.rt.playerCar; return !!(c && c.h > 0 && V.CARS[c.type].vol); }
  function context() {
    if (!st || st.rt.inside || st.player.para) return null;
    var vm = st.story && X.carMission(st); if (vm) return { kind: 'mcar', label: vm.spot ? 'Monter' : 'Prendre', text: vm.spot ? V.CARS[vm.type].n : 'Véhicule de la mission' };
    if (enVol()) { var lg = st.job && st.job.k === 'largage' ? st.job : st.story && st.story.active && st.story.active.larg ? st.story.active : null; return lg ? { kind: 'largue', label: 'Larguer', text: lg.col ? 'Le colis descend…' : 'Quand le rond touche la cible' } : { kind: 'car', label: 'Sauter', text: 'Sauter en parachute' }; }
    if (myCar() && st.rt.playerCar.h > 0) return null;
    var ec = empireContext(); if (ec) return ec;
    var vg = BetonVoyage.pres(st); if (vg && !(myCar() && BetonVoyage.refus(st, vg))) return { kind: 'voyage', v: vg, label: 'Partir', text: vg.n + ' vers ' + vg.dest.n }; // au volant et départ impossible : le bouton sert à descendre
    if (SC() && !myCar() && near(BetonScene.boutique(), 50)) return { kind: 'friperie', label: 'Friperie', text: BetonScene.boutique().n + ' : vêtements, coiffures, accessoires' };
    var pl = V.nearPlace(st, myCar() ? 70 : 52), va = !myCar() && V.nearCar(st), pj = V.playerPos(st);
    if (pl && va && (!st.tuto.done && st.tuto.step === 6 || Math.hypot(va.x - pj.x, va.y - pj.y) < Math.hypot(pl.door.x - pj.x, pl.door.y - pj.y))) pl = null; // garée devant une porte : le plus proche l'emporte (la voiture d'abord si le tutoriel la demande)
    var but = st.story.active && st.story.active.tgt; if (pl && st.story.active && E.PTYPES[pl.type] && !st.props[pl.id] && (myCar() || but && Math.hypot(pl.door.x - but.x, pl.door.y - but.y) < 90)) pl = null; // en mission : au volant, le bouton sert à sortir ; à pied devant l'objectif, il ne propose pas d'acheter le lieu
    if (pl && pl.type === 'ile') return { kind: 'ile', label: 'Boutique', text: pl.name };
    if (pl && (E.PTYPES[pl.type] || pl.type === 'hopital' || pl.type === 'police')) {
      if (st.props[pl.id]) return { kind: 'place', place: pl, label: E.PTYPES[pl.type].grid ? 'Entrer' : 'Gérer', text: pl.name };
      if (E.PTYPES[pl.type]) return { kind: 'place', place: pl, label: 'Acheter', text: pl.name + ' — ' + fmt(E.propPrice(st, pl.id)) };
      return { kind: 'place', place: pl, label: pl.type === 'hopital' ? 'Soins' : 'Guichet', text: pl.name };
    }
    if (myCar()) return { kind: 'car', label: 'Sortir', text: 'Descendre de voiture' };
    var c = va;
    if (c) return { kind: 'car', label: c.drv ? 'Voler' : 'Monter', text: V.CARS[c.type].n };
    return null;
  }
  function interact() {
    if (!st || paused || trajet.on || st.rt.inside) return;
    var c = context();
    if (!c) return;
    if (c.kind === 'car') { enterQueued = true; return; }
    if (c.kind === 'largue') { fail(act('larguer')); return; }
    if (c.kind === 'mcar') { fail(act('missionCar')); return; }
    if (c.kind === 'ile') return openIle();
    if (c.kind === 'story') return openStory(c.m.id);
    if (c.kind === 'job') return openActivity(c.ac.id);
    if (c.kind === 'customs') return openCustoms();
    if (c.kind === 'friperie') return SC().ouvrirGarde(true);
    if (c.kind === 'voyage') return partir(c.v);
    openPlace(c.place);
  }

  /* ================= voyages entre régions ================= */
  function partir(v) {
    var non = BetonVoyage.refus(st, v), go = function () { fail(act('voyage', { l: v.id, de: V.region().id })); }; if (non) return fail({ ok: false, why: non });
    if (session.kind === 'solo') go(); else confirmBox(v.n + ' vers ' + v.dest.n, 'Tout le groupe voyage ensemble. On y va ?', 'Partir', go);
  }
  /* GPS vers un lieu d'une région : ailleurs, il vise l'accès qui y mène. */
  function gpsVers(region, w) {
    if (region === V.region().id) { act('waypoint', { w: w }); return true; }
    var n = BetonRegions.fiche(region).n, l = BetonVoyage.vers(st, region); if (!l) { toast(w.label + ' : c’est à ' + n + '.', 'info'); return false; }
    act('waypoint', { w: { x: l.ici.x, y: l.ici.y, label: l.n + ' vers ' + n } }); toast(w.label + ' : c’est à ' + n + '. GPS vers le départ.', 'info'); return true;
  }
  /* Écran de trajet : il couvre l'image tant que la nouvelle région n'est pas prête (G3.charge). Seul, la partie attend derrière. */
  var trajet = { on: false, fin: 0 };
  function ouvrirTrajet(dit, n) { trajet.on = true; trajet.fin = performance.now() + (dit ? 1700 : 300); $('tr-dit').textContent = dit || 'Chargement…'; $('tr-nom').textContent = n; $('tr-bar').style.width = '0%'; $('trajet').classList.add('la'); }
  function enTrajet() {
    var c = G3 && G3.charge ? G3.charge() : null, s = st || demo; if (!trajet.on && c != null && mode === 'game') ouvrirTrajet('', BetonRegions.fiche(s.region || BetonRegions.DEFAUT).n);
    if (!trajet.on) return false; $('tr-bar').style.width = Math.round((c == null ? 1 : c) * 100) + '%';
    if (c == null && performance.now() > trajet.fin) { trajet.on = false; $('trajet').classList.remove('la'); }
    return trajet.on;
  }

  /* Actions de jeu : en solo elles s'appliquent directement, en coop elles partent à l'hôte. */
  function act(name, args) {
    if (session.act) return session.act(name, args);
    return applyAction(st, name, args);
  }
  function applyAction(s, name, a) { return Core.applyAction(s, name, a); }

  /* ================= boucle ================= */
  var hudT = 0, sonInfo = {}, imageT = 0;
  function SC() { return typeof BetonSceneUI !== 'undefined' ? BetonSceneUI : null; } // dialogues filmés, garde-robe, photo : scene-ui.js
  /* En coop, onglet caché ou fenêtre recouverte : plus d'images, mais la partie des autres doit continuer.
     Un petit minuteur à part (un Worker n'est pas ralenti par le navigateur) prend alors le relais. */
  function relais() {
    var now = performance.now(), dt = now - imageT; if (session.kind === 'solo' || mode !== 'game' || !st || dt < 180) { relais.t = now; return; }
    dt = Math.min(0.1, (now - (relais.t || now)) / 1000); relais.t = now;
    if (dt > 0) { session.step(dt, { mx: 0, my: 0 }); if (st) handleEvents(Core.drain(st)); }
  }
  try { new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},50)'], { type: 'text/javascript' }))).onmessage = relais; } catch (e) { setInterval(relais, 50); }
  Core.startLoop(function (dt) {
    imageT = performance.now(); var route = enTrajet();
    if (mode === 'title') {
      if (SC()) SC().titre();
      demo.demoT += dt;
      var tt = demo.demoT * 0.05, cx = V.city().W * 16;
      demo.player.x = cx + Math.cos(tt) * 900; demo.player.y = cx + Math.sin(tt * 1.3) * 700;
      if (G3 && G3.sujet) { demo.player.x = G3.sujet.x; demo.player.y = G3.sujet.y; }
      Core.step(demo, Math.min(dt, 0.05), {});
      Core.drain(demo);
      R.draw(demo, dt, { demo: { x: demo.player.x, y: demo.player.y } });
      return;
    }
    if (!st) return;
    if (locked() && (anyOverlay() || fOpen)) { captif = true; freeMouse(); }
    else if (captif && !anyOverlay() && !fOpen) { captif = false; if (en3D() && !isTouch) lockMouse(); } // fenêtre refermée : la souris reprend la caméra
    var allure = SC() && session.canPause ? SC().allure() : 1; dt *= allure; // plan de réussite au ralenti, K.O. et arrestation figés (seul)
    if ((!paused && !route || !session.canPause) && allure > 0) {
      var inp = buildInput(); inp.esquive = esquiveQueued; esquiveQueued = false;
      if (paused || route) inp = { mx: 0, my: 0 };
      session.step(Math.min(dt, 0.1), inp);
      handleEvents(Core.drain(st));
    }
    var ailleurs = !$('td').hidden && U3 && U3.actif(); if (G3 && G3.travailler && (ailleurs || fOpen)) G3.travailler();
    if (ailleurs) { /* ville en pause : le plan de défense est dessiné par updateHudFast */ }
    else if (fOpen) drawFactory(dt);
    else R.draw(st, (paused || route) && session.canPause ? 0 : dt);
    hudT -= dt;
    updateHudFast();
    if (hudT <= 0) { hudT = 0.12; updateHud(); }
    if (!$('phone').hidden && phoneTab === 'carte') drawPhoneMap();
    var pcS = myCar() ? st.rt.playerCar : null, ppS = V.playerPos(st), sonI = sonInfo;
    sonI.type = pcS ? pcS.type : null; sonI.skid = !!(pcS && pcS.skid); sonI.boost = !!(pcS && pcS.boost > 0); sonI.freine = !!(pcS && pcS.brk);
    sonI.nuit = Math.min(1, V.light(st.clock).dark / 0.55); sonI.pluie = st.weather ? X.weatherFx(st).rain || 0 : 0; sonI.x = ppS.x; sonI.y = ppS.y;
    sonI.heli = !!st.rt.heli; sonI.para = !!st.player.para; sonI.alt = sonI.para ? 60 : pcS ? V.vol(pcS) : 0; sonI.gaz = pcS && V.CARS[pcS.type].vol ? (sonI.freine ? 0.25 : 0.75) : null; sonI.pause = paused || route; sonI.interieur = !!st.rt.inside || !!fOpen;
    sonI.st = st; sonI.usine = fOpen; sonI.td = !$('td').hidden; sonI.cap = en3D() ? G3.camera.yaw : -Math.PI / 2; // sons du monde : audio.js, partie 8 bis
    S.loops(paused ? 0 : A.stars(st), pcS ? pcS.v : 0, !paused && !!pcS && !fOpen, sonI);
  });

  /* ================= événements de jeu ================= */
  var emptyT = 0;
  setInterval(function () { if (emptyT > 0) emptyT--; }, 1000);
  function handleEvents(evs) {
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i], d = e.data;
      if (d && d.who != null && session.me != null && d.who !== session.me && /^(level|busted|wasted|empty|weapon|enterCar|exitCar|enterProp|leaveProp|nowitness|arrived|hurt|mission|missionOk|missionFail|pickup|heist|ambush|jobStart|jobOk|jobFail|jobStep|raceCp|noExit|customs|radar|repeche|accroche|pizza|large|esquiveOk|vetement|defiPhoto)$/.test(e.type)) continue;
      R.onEvent(st, e);
      S.evenement(e, st);
      switch (e.type) {
        case 'level': bigMsg('Niveau ' + d.level, '+1 point de compétence'); S.play('level'); dotFlag = true; break;
        case 'buy': toast('Propriété acquise : ' + d.name, 'good'); S.play('buy'); hubProgress(); break;
        case 'research': toast('Recherche terminée : ' + d.name, 'good'); S.play('research'); if (phoneTab === 'recherche' && !$('phone').hidden) renderTab(); break;
        case 'stars': S.play('star'); if (d.up && d.n === 1 && st.tuto.done) toast('La police te recherche !', 'bad'); break;
        case 'clear': toast('Police semée. Tranquille… pour l’instant.', 'good'); S.play('clear'); break;
        case 'busted': if (!SC() || !SC().moment('arrete', d)) bigMsg('Arrêté', 'Amende et caution : ' + fmt(d.fee)); S.play('bad'); break;
        case 'wasted': if (!SC() || !SC().moment('ko', d)) bigMsg('K.O.', 'Réveil : ' + d.where + ' · frais : ' + fmt(d.fee)); S.play('bad'); break;
        case 'raid': toast('Descente de police imminente : ' + d.name + ' ! Défends-la ou paie.', 'bad', 6000); S.play('bad'); break;
        case 'raidFight': toast('Les flics débarquent à ' + d.name + ' : mets-les K.O. !', 'bad'); break;
        case 'raidWon': closeTD(); toast('Descente repoussée à ' + d.name + ' ! (+250 XP)', 'good'); S.play('clear'); break;
        case 'raidLost': closeTD(); toast('Saisie à ' + d.name + ' : ' + d.n + ' objets confisqués.', 'bad', 5000); break;
        case 'raidBribe': toast('Pot-de-vin versé (' + fmt(d.cost) + '). Ils regardent ailleurs.', 'good'); S.play('coin'); break;
        case 'mission': flashBandeau(); S.play('click'); break;
        case 'missionOk': toast(d.text + (d.reward ? ' +' + fmt(d.reward) : ''), 'good'); S.play('buy'); break;
        case 'missionFail': toast(d.why, 'bad'); S.play('bad'); break;
        case 'pickup': toast('Colis récupéré. Fonce !', 'info'); S.play('coin'); break;
        case 'heist': toast('Caisse vidée : +' + fmt(d.amount) + '. Sème la police !', 'good'); S.play('coin'); break;
        case 'ambush': toast('Embuscade ! Une voiture de gang te colle.', 'bad'); break;
        case 'market': discret('Marché : ' + d.text); break;
        case 'crash': S.play('crash'); vibrate(30); break;
        case 'hit': S.play('punch'); break;
        case 'swing': S.play('swing'); break;
        case 'shot': S.play(d.from === 'player' ? 'shot' : 'copshot'); break;
        case 'empty': if (!emptyT) { toast('Plus de munitions : passe à la boutique du téléphone.', 'bad'); emptyT = 4; } S.play('empty'); break;
        case 'enterCar': case 'exitCar': case 'enterProp': case 'leaveProp': S.play('door'); break;
        case 'carDead': S.play('boom'); vibrate(80); break;
        case 'loot': case 'launder': S.play('coin'); break;
        case 'tuto': showTuto(); if (d.step >= 0) S.play('click'); break;
        case 'roadblock': toast('Barrage de police devant !', 'bad'); break;
        case 'heli': toast('Hélicoptère en approche !', 'bad'); break;
        case 'gang': toast((d.gang === 'requins' ? 'Les Requins du Port' : 'Les Vipères') + ' te cherchent des noises !', 'bad'); break;
        case 'weapon': toast('Nouvelle arme : ' + A.WEAPONS[d.w].n, 'good'); break;
        case 'heatUp': toast('Des flics t’ont vu entrer : la chaleur de la propriété monte.', 'bad'); break;
        case 'arrived': if (st.tuto.done) toast('Tu es arrivé.', 'info'); break;
        case 'day': discret('Jour ' + d.day + ' à Grand Thune City'); break;
        case 'horn': S.play('horn'); break;
        case 'klaxon': { var kp = BetonVille.playerPos(st), kd = Math.hypot(d.x - kp.x, d.y - kp.y); if (kd < 620) S.play(kd < 300 ? 'horn' : 'klaxonloin', kd < 300 ? { type: 'berline', loin: kd / 500, vol: 0.6 } : null); break; } // un habitant s'impatiente
        case 'nowitness': if (st.tuto.done && Math.random() < 0.5) toast('Personne n’a rien vu…', 'info', 1800); break;
        case 'voyage': closeAll(); if (SC()) SC().raccrocher(); mapView = { zoom: 1 }; ouvrirTrajet(d.dit, d.n); S.play('notif'); R.cam.init = false; break;
        case 'coop': toast(d.text, d.kind || 'info'); break;
        case 'storyStart': S.play('mission'); if (d.intro) talk(d.intro, d.n, null, d.id); break;
        case 'storyStep': flashBandeau(); S.play('checkpoint'); break; // le bandeau affiche déjà la consigne
        case 'vetement': toast(d.achat ? 'Nouvelle pièce : ' + d.n : 'Vêtement gagné : ' + d.n + '. Il t’attend dans ta garde-robe.', 'good', 4500); S.play(d.achat ? 'buy' : 'notif'); break;
        case 'defiPhoto': toast('Défi photo « ' + d.n + ' » réussi (' + d.fait + '/' + d.total + ') +' + fmt(d.gain), 'good', 4500); S.play('victoire'); break;
        case 'storyOk': if (!SC() || !SC().moment('succes', d)) bigMsg(d.final ? 'Le mot de la fin' : 'Mission réussie', d.n + (d.reward ? ' · +' + fmt(d.reward) : '')); S.play(d.final ? 'victoire' : 'level'); finDialogue(d); hubProgress(); break;
        case 'storyFail': bigMsg('Mission échouée', d.why); S.play('fail'); echecT = performance.now() + 16000; break;
        case 'boss': bigMsg(d.n, 'Esquive ses charges, frappe quand il cale'); S.play('alert'); vibrate(60); break;
        case 'bossCharge': S.play('alert'); break;
        case 'bossCale': toast('Il a calé : à toi de jouer !', 'good', 1800); S.play('pschit'); break;
        case 'bossPhase': toast('Il s’énerve… et il appelle des renforts !', 'bad', 2500); vibrate(60); break;
        case 'bossOk': toast(d.n + ' est hors service !', 'good', 3500); S.play('boom'); break;
        case 'photo': S.play('photo'); toast('Clic-clac ! C’est dans la boîte.', 'good', 2000); break;
        case 'grappin': S.play('accroche'); toast('Grappin lancé !', 'good'); break;
        case 'splash': S.play('eau'); vibrate(25); break;
        case 'ramasse': S.play('coin'); break;
        case 'renc': toast(d.n + ' · ' + d.text, 'info', 5000); S.play('notif'); break;
        case 'rencDit': toast(d.text, 'info', 5000); break;
        case 'rencOk': toast(d.text + (d.gain ? ' +' + fmt(d.gain) : ''), 'good', 5500); S.play('coin'); break;
        case 'rencFail': if (d.text) { toast(d.text, 'info', 3500); S.play('retour'); } break;
        case 'radar': toast('Flash ! ' + d.n + ' : ' + d.v + ' km/h' + (d.rec ? ' · record' : '') + (d.gain ? ' · +' + fmt(d.gain) : ''), d.medal ? 'good' : 'info', 3000); S.play('photo'); break;
        case 'accroche': S.play('accroche'); break;
        case 'pizza': S.play('swing'); break;
        case 'large': if (d.titre) bigMsg(d.titre, d.text || ''); else if (d.text) toast(d.text, d.ton || 'info', 3200); if (d.son) S.play(d.son); if (d.k === 'recep') vibrate(30); break;
        case 'repeche': toast('La vedette de secours te ramène : ' + d.n + '. Tu sens un peu l’algue.', 'info', 4500); S.play('eau'); break;
        case 'esquive': if (d.who == null || d.who === session.me) S.play('roulade'); break;
        case 'confettis': S.play('confettis'); break;
        case 'tirVentouse': S.play('swing'); break;
        case 'ventouse': S.play('pschit'); break;
        case 'carHit': S.play('tole'); break;
        case 'succes': succesPop(d); S.play('victoire'); break;
        case 'jobStart': flashBandeau(); S.play('mission'); break;
        case 'jobOk': bigMsg(d.medal ? 'Médaille ' + d.medal : d.n, (d.place ? (d.place === 1 ? '1re place' : d.place + 'e place') + ' · ' + String(d.time).replace('.', ',') + ' s · ' : '') + '+' + fmt(d.earned)); S.play('level'); if (SC()) SC().bilanMetier(d); break;
        case 'jobFail': toast(d.n + ' : ' + d.why, 'bad', 4000); S.play('fail'); break;
        case 'jobStep': toast(d.text, 'good'); S.play('coin'); break;
        case 'raceCp': S.play('checkpoint'); break;
        case 'gold': toast('Billet doré ' + d.n + '/' + d.total + (d.all ? ' — collection complète ! +25 000 € et peinture Or massif' : ' (+500 €)'), 'good'); S.play('coin'); break;
        case 'customs': toast(d.what, 'good'); S.play('buy'); break;
        case 'staff': toast(d.text, 'good'); S.play('buy'); break;
        case 'staffQuit': toast(d.text, 'bad', 4500); break;
        case 'decor': toast('Villa : ' + d.n + ' installé(e) !', 'good'); S.play('buy'); break;
        case 'news': discret('Bourse · ' + d.text, d.up ? 'good' : 'info'); break;
        case 'turfStart': bigMsg('Guerre de territoire', V.DISTRICTS[d.d].n + ' contre ' + d.g); S.play('alert'); break;
        case 'turfWin': bigMsg('Quartier conquis !', d.n + ' · +10 % sur tes ventes ici'); S.play('level'); break;
        case 'turfFail': toast('Offensive ratée sur ' + d.n + '.', 'bad'); S.play('fail'); break;
        case 'turfAttack': toast(d.g + ' attaquent ' + d.n + ' ! Va défendre ton quartier (2 min).', 'bad', 6000); S.play('alert'); break;
        case 'turfLost': toast(d.n + ' est tombé aux mains des ' + d.g + '.', 'bad', 5000); S.play('fail'); break;
        case 'turfHeld': toast(d.n + ' tient bon ! +1 500 €', 'good'); S.play('clear'); break;
        case 'wave': toast('Vague ' + d.n + (d.of ? '/' + d.of : '') + ' !', 'bad', 2000); S.play('alert'); break;
        case 'tdStart': if (!$('td').hidden || session.me == null || true) openTD(); break;
        case 'tdWave': toast('Défense : vague ' + d.n + '/' + d.of, 'bad', 2000); S.play('alert'); break;
        case 'tdLeak': S.play('error'); vibrate(40); break;
        case 'weather': discret('Météo : ' + d.n); break;
        case 'swat': toast('La brigade d\u2019intervention débarque !', 'bad'); S.play('alert'); break;
        case 'noExit': toast('Impossible de sauter ici : rejoins un ponton ou la côte.', 'bad'); break;
      }
    }
  }
  function vibrate(ms) { try { var ua = navigator.userActivation; if (navigator.vibrate && isTouch && (!ua || ua.hasBeenActive)) navigator.vibrate(ms); } /* un appel peut sonner avant le premier toucher : le navigateur refuserait */ catch (e) { /* ignoré */ } }

  /* Nouvelle consigne : le bandeau clignote au lieu de répéter le texte dans un message. */
  function flashBandeau() { var b = $('banner'); b.classList.remove('neuf'); void b.offsetWidth; b.classList.add('neuf'); }
  /* Nouvelles d'ambiance : seulement quand il ne se passe rien d'autre (elles restent lisibles dans Téléphone → Marché). */
  function discret(t, k) {
    if (!st.tuto.done || A.stars(st) || st.raid || (st.story && st.story.active) || st.job || (st.missions && st.missions.active) || st.stats.play < 240 || $('toasts').children.length || !$('big').hidden || document.querySelector('.bilan:not([hidden]), .appel:not([hidden])')) return;
    toast(t, k || 'info', 4500);
  }

  /* ================= HUD ================= */
  function tch(k) { return isTouch ? '' : ' (' + k + ')'; } // rappel de la touche sur un bouton
  var deltaT = 0, starEls = $('stars').children, dotFlag = false;
  function updateHudFast() {
    var pl = st.player, mh = E.maxHp(st);
    $('b-hp').style.width = Math.max(0, pl.hp / mh * 100) + '%';
    $('b-ar').style.width = pl.armor + '%';
    var pc = st.rt.playerCar;
    $('bar-car').style.display = pc && pl.car ? '' : 'none';
    if (pc && pl.car) $('b-car').style.width = Math.max(0, pc.hp / pc.maxhp * 100) + '%';
    var sp = $('speedo'), inCar = !!(pc && pl.car);
    sp.hidden = !inCar || !!fOpen;
    if (inCar) {
      $('spd').textContent = Math.round(Math.abs(pc.v) * 0.5);
      var hasN = pc.cm && pc.cm.nitro; $('n2o').hidden = !hasN; var aile = !!V.CARS[pc.type].vol; $('t-nitro').hidden = !hasN || aile; if (aile && pc.h > 0) $('district').textContent = 'Altitude ' + Math.round(V.vol(pc) / 10) + ' m';
      if (hasN) $('n2o').firstChild.style.width = Math.round((pc.n2o == null ? 1 : pc.n2o) * 100) + '%';
      sp.classList.toggle('boost', pc.boost > 0);
    } else $('t-nitro').hidden = true;
    $('btn-cam').hidden = !(pc && en3D());
    if (!$('td').hidden) drawTDView();
    if (!fOpen) R.drawMini($('mini'), st, st.t);
  }
  var tutoVu = false;
  function updateHud() {
    var M = st.money;
    $('m-propre').textContent = fmt(M.propre); $('m-sale').textContent = fmt(M.sale);
    if (st.rt.saleAcc > 0.5) {
      deltaT = 2; var md = $('m-delta'); md.textContent = '+' + fmt(st.rt.saleAcc); md.classList.remove('pop'); void md.offsetWidth; md.classList.add('pop'); st.rt.saleAcc = 0;
      if (fOpen) S.play('coin');
    }
    deltaT -= 0.12; if (deltaT <= 0) $('m-delta').textContent = '';
    $('lvl').textContent = st.level;
    var need = E.xpNeed(st.level), ring = $('xp-ring'), circ = 2 * Math.PI * 15;
    ring.style.strokeDasharray = circ; ring.style.strokeDashoffset = circ * (1 - (st.level >= 50 ? 1 : st.xp / need));
    var n = A.stars(st), flash = n > 0 && !st.wanted.seen && Math.floor(st.t * 3) % 2;
    for (var i = 0; i < 5; i++) starEls[i].className = i < n ? (flash ? 'on blink' : 'on') : '';
    $('stars').classList.toggle('hot', n > 0);
    var h = Math.floor(st.clock / 60), m = Math.floor(st.clock % 60);
    $('clock').textContent = (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    var pp = V.playerPos(st), dn = V.DISTRICTS[V.districtAt(pp.x, pp.y)].n, de = $('district');
    if (enVol()) { /* l'altitude remplace le nom du quartier */ if (!de.classList.contains('vol')) { de.classList.remove('show'); de.classList.add('vol'); } } else if (de.classList.contains('vol')) { de.classList.remove('vol'); de.textContent = ''; }
    else if (de.textContent !== dn) { de.textContent = dn; de.classList.remove('show'); void de.offsetWidth; de.classList.add('show'); }
    var c = context(), pr = $('prompt'), te = $('t-enter');
    if (c && !anyOverlay() && !fOpen) {
      pr.hidden = c.kind === 'car' && myCar() && !(enVol() && (st.rt.playerCar.volT || 9) < 4) && Math.abs(st.rt.playerCar.v) > 50; // en roulant, la route reste dégagée
      pr.innerHTML = (isTouch ? '' : '<kbd>E</kbd> ') + '<b>' + esc(c.label) + '</b> · ' + esc(c.text);
      te.textContent = c.label; te.classList.add('hot');
    } else { pr.hidden = true; te.textContent = myCar() ? 'Sortir' : 'Entrer'; te.classList.remove('hot'); }
    document.body.classList.toggle('envol', enVol() || !!st.player.para); document.body.classList.toggle('envoile', !!st.player.para); // en l'air : deux boutons seulement
    $('t-sprint').textContent = st.player.para ? 'Plonger' : enVol() ? 'Descendre' : myCar() ? 'Frein' : 'Sprint';
    var w = A.WEAPONS[st.player.weapon] || A.WEAPONS.poings, ammo = w.ammo ? ' · ' + (st.player.ammo[w.ammo] || 0) : '';
    $('weapon-chip').textContent = w.n + ammo;
    $('t-weapon').textContent = ({ smg: 'Rafale', confettis: 'Confetti', ventouses: 'Arc' }[st.player.weapon] || w.n) + (w.ammo ? '\n' + (st.player.ammo[w.ammo] || 0) : '');
    var enTuto = !st.tuto.done && !(st.story && st.story.active) && !st.job; if (enTuto && !tutoVu) showTuto(); tutoVu = enTuto; // une mission lancée pendant le tutoriel passe devant
    if (!enTuto) {
      var stt = X.storyText(st), jt = X.jobText(st), mt = A.missionText(st), tw = st.turf && (st.turf.war || st.turf.atk);
      var bn = $('banner');
      bn.classList.toggle('story', !!stt); bn.classList.toggle('job', !stt && !!jt);
      if (stt) { bn.hidden = false; $('ban-t').textContent = 'Histoire · ' + stt.title; $('ban-s').textContent = stt.text; $('ban-skip').hidden = true; }
      else if (jt) { bn.hidden = false; $('ban-t').textContent = jt.title; $('ban-s').textContent = jt.text; $('ban-skip').hidden = true; }
      else if (tw) { bn.hidden = false; $('ban-t').textContent = st.turf.war ? 'Guerre · ' + V.DISTRICTS[tw.d].n : 'Contre-attaque · ' + V.DISTRICTS[tw.d].n; $('ban-s').textContent = st.turf.war ? 'Vague ' + Math.max(1, tw.wave) + '/' + tw.waves + ' · ' + (tw.left || 0) + ' ennemi(s) · reste dans la zone' : (tw.spawned ? (tw.left || 0) + ' ennemi(s) à repousser' : 'Rejoins le quartier : ' + Math.ceil(tw.t) + ' s'); $('ban-skip').hidden = true; }
      else if (mt) { bn.hidden = false; $('ban-t').textContent = 'Contrat'; $('ban-s').textContent = mt; $('ban-skip').hidden = true; }
      else if (st.rt.renc) { var re = st.rt.renc; bn.hidden = false; $('ban-t').textContent = 'Dans la rue · ' + re.n; $('ban-s').textContent = re.txt + (re.tl != null ? ' · ' + Math.max(0, Math.ceil(re.tl)) + ' s' : ''); $('ban-skip').hidden = true; }
      else {
        var fil = SC() && SC().fil(); bn.hidden = !fil || n > 0;
        if (fil) { $('ban-t').textContent = 'À suivre · ' + fil.t; $('ban-s').textContent = fil.s + ' · ' + fil.m + ' m'; $('ban-skip').hidden = true; }
      }
      bn.classList.toggle('guide', !stt && !jt && !tw && !mt && !st.rt.renc); if (SC() && (stt || jt || tw || mt)) SC().fil(true);
      bn.classList.toggle('renc', !stt && !jt && !tw && !mt && !!st.rt.renc);
      jaugeBandeau(stt); reprise(bn, stt);
      if (st.story && st.story.active && !anyOverlay() && !fOpen) choixCamp();
    }
    if (SC()) SC().appels(); bBl.hidden = st.tuto.done || !Core.TUTO[st.tuto.step] || Core.TUTO[st.tuto.step].id !== 'launder' || st.money.sale < 1;
    placerHud(); alertePolice(n); epingle2D();
    updateRadio();
    var wk = st.weather ? st.weather.k : 'clair';
    $('wx').textContent = { clair: '☀', nuageux: '☁', pluie: '☂', orage: '⚡', brouillard: '≋' }[wk] || '';
    $('wx').title = X.WEATHER[wk] ? X.WEATHER[wk].n : '';
    var al = $('alert');
    if (st.raid) {
      var r = st.raid, html = '<b>Descente : ' + esc(r.name) + '</b><span>' + Math.ceil(r.t) + ' s' + (r.spawned ? ' · ' + (r.left || 0) + ' agent(s) restants' : '') + '</span>';
      if (r.td) html = '<b>Défense : ' + esc(r.name) + '</b><span>Vague ' + Math.min(X.WAVES.length, r.td.wave + 1) + '/' + X.WAVES.length + ' · ' + r.td.lives + ' ♥</span><div><button class="btn small" data-act="tdopen" data-k="n">Plan de défense' + tch('N') + '</button></div>';
      else if (!r.spawned) html += '<div><button class="btn small" data-act="tdgo" data-k="n">Défendre' + tch('N') + '</button><button class="btn small ghost" data-act="raidgo" data-k="j">Y aller' + tch('J') + '</button><button class="btn small ghost" data-act="raidpay" data-k="k">Payer ' + fmt(A.raidBribe(st)) + tch('K') + '</button></div>';
      al.hidden = false; if (al.__h !== html) { al.innerHTML = html; al.__h = html; }
    } else al.hidden = true;
    $('phone-dot').hidden = !(st.sp > 0 || dotFlag);
    if (session.hudExtra) session.hudExtra();
  }
  $('alert').addEventListener('click', function (e) {
    var a = e.target.getAttribute && e.target.getAttribute('data-act');
    alerteAction(a);
  });
  /* Les mêmes choix au clavier (la souris est capturée en 3D) : N défendre, J y aller, K payer. */
  function toucheAlerte(k) { var b = $('alert').hidden ? null : $('alert').querySelector('[data-k="' + k + '"]'); if (b) alerteAction(b.getAttribute('data-act')); return !!b; }
  function alerteAction(a) {
    if (a === 'raidgo' && st.raid) { var d = V.propDef(st.raid.pid); act('waypoint', { w: { x: d.door.x, y: d.door.y, label: d.name } }); S.play('click'); }
    if (a === 'tdgo') { var rr = act('tdStart'); if (!fail(rr)) openTD(); }
    if (a === 'tdopen') openTD();
    if (a === 'raidpay') { var r = act('payRaid'); if (r && r.ok === false) { toast('Pas assez d’argent.', 'bad'); S.play('error'); } else S.play('coin'); }
  }
  function showTuto() {
    if (!st) return;
    if (st.tuto.done) { $('banner').hidden = true; if (fOpen) $('f-hint').classList.remove('show'); return; }
    var s = Core.TUTO[st.tuto.step]; if (!s) return;
    $('banner').hidden = false; $('ban-t').textContent = st.vie && st.vie.pro ? ['Ta voiture t’attend', 'Saute !', 'Bien joué !'][st.vie.pro.i] : 'Tuto ' + (st.tuto.step + 1) + '/' + Core.TUTO.length + ' · ' + s.title; $('ban-s').textContent = typo(texteTuto(s));
    $('ban-skip').hidden = false;
    if (fOpen) aideUsine();
  }
  /* Consignes selon l'appareil : touches du clavier ou boutons tactiles. */
  function texteTuto(s) {
    var pro = st.vie && st.vie.pro, p1 = st.props.pl1, reste = p1 && p1.grid && p1.grid.hints && p1.grid.hints.length;
    if (pro) return (isTouch ? ['Avance vers la voiture jaune avec le joystick, à gauche. Puis touche « Monter ».', 'Joystick vers le haut, tout droit, jusqu’au tremplin !', 'Maintenant, suis le chemin rose.'] : ['Rejoins la voiture jaune : ZQSD ou flèches, Maj pour courir. Puis E pour monter.', 'Z à fond, tout droit, jusqu’au tremplin !', 'Maintenant, suis le chemin rose.'])[pro.i];
    if ((s.id === 'chain' || s.id === 'sale') && reste) return isTouch ? 'Passe le doigt sur les cases bleues : tout se pose tout seul. Encore ' + reste + '.' : 'Glisse la souris, bouton enfoncé, sur les cases bleues : tout se pose tout seul. Encore ' + reste + '.';
    if (s.id === 'sale' && reste === 0) return 'Ça tourne ! Papier + encre → liasses → camion. Première vente dans un instant.';
    if (s.id === 'launder' && !fOpen) return 'L’argent gagné ici est « sale ». Blanchis-le pour acheter des propriétés. Plus tard : Téléphone → Business.';
    if (s.id === 'launder') return 'Première vente ! Reviens dans la rue' + (isTouch ? ' : bouton « ‹ Rue », en haut.' : ' : touche E.');
    return (isTouch ? s.tactile : s.clavier) || s.text;
  }
  var bBl = creer('button', 'ban-bl', 'btn small', $('banner')); bBl.hidden = true; bBl.textContent = 'Blanchir maintenant'; bBl.onclick = blanchirTuto;
  function blanchirTuto() { if (st && !bBl.hidden && !anyOverlay()) tabAction('launder', '1'); }
  $('ban-skip').onclick = $('p-tuto').onclick = function () { closePause(); confirmBox('Passer le tutoriel ?', 'Tu pourras le revoir dans Téléphone → Options.', 'Passer', function () { if (st.vie) delete st.vie.pro; act('skipTuto'); $('banner').hidden = true; }); };

  /* ================= notifications ================= */
  function toast(msg, kind, ms) {
    var box = $('toasts'), el = document.createElement('div');
    el.className = 'toast ' + (kind || 'info'); el.textContent = typo(msg);
    box.appendChild(el);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 400); }, ms || 3200);
  }
  var bigT = null, bigD = -9999;
  function bigMsg(t, s) {
    var att = bigD + 1500 - performance.now(); if (att > 0) { setTimeout(function () { if (mode === 'game') bigMsg(t, s); }, att + 60); return; } // deux annonces d'affilée : chacune son tour
    bigD = performance.now();
    $('toasts').textContent = ''; // les consignes précédentes ne recouvrent pas l'annonce
    var b = $('big'); b.querySelector('b').textContent = t; b.querySelector('span').textContent = s || '';
    b.hidden = false; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
    clearTimeout(bigT); bigT = setTimeout(function () { b.hidden = true; }, 2600);
  }

  /* ================= superpositions ================= */
  function anyOverlay() { return !$('phone').hidden || !$('pause').hidden || !$('dlg').hidden || !$('td').hidden || !!(SC() && SC().ouvert()); }
  var dlgPauses = false;
  function syncPause() { document.body.classList.toggle('fenetre', !$('dlg').hidden); paused = !$('phone').hidden || !$('pause').hidden || (!$('dlg').hidden && dlgPauses) || !!(SC() && SC().ouvert()); if (paused && session.canPause) S.stopLoops(); }
  function closeAll() { if (SC()) SC().fermer(true); closePhone(); closePause(); closeDlg(); closeTD(); if (fOpen) closeFactory(); }
  function openPause() { if (!st) return; $('pause').hidden = false; $('p-tuto').hidden = !!st.tuto.done; $('pause-sum').textContent = (session.kind !== 'solo' ? 'Coop · ' : '') + E.summary(st) + ' · Jour ' + st.day + (session.kind !== 'solo' ? ' · le monde continue de tourner' : ''); session.save(); syncPause(); }
  function closePause() { $('pause').hidden = true; syncPause(); }
  $('btn-pause').onclick = function () { S.play('click'); openPause(); };
  $('p-resume').onclick = function () { S.play('click'); closePause(); };
  $('p-phone').onclick = function () { closePause(); openPhone(); };
  $('p-quit').onclick = function () { quitter(); };

  var dlgT = 0;
  function openDlg(html, pauses) { dlgT = performance.now(); $('dlg-card').innerHTML = html; $('dlg').hidden = false; dlgPauses = !!pauses; syncPause(); }
  function closeDlg() { $('dlg').hidden = true; $('dlg').classList.remove('top'); $('dlg').classList.remove('lock'); if (SC()) SC().finScene(); syncPause(); }
  $('dlg').addEventListener('click', function (e) { if (e.target === $('dlg') && !$('dlg').classList.contains('lock') && performance.now() - dlgT > 350) closeDlg(); });
  function confirmBox(title, text, ok, fn) {
    openDlg('<h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><div class="row"><button class="btn ghost" id="cf-no">Annuler</button><button class="btn" id="cf-ok">' + esc(ok) + '</button></div>', true);
    $('cf-no').onclick = closeDlg;
    $('cf-ok').onclick = function () { closeDlg(); fn(); };
    if (mode === 'title') $('dlg').classList.add('top');
  }

  /* ---------- lieu (porte) ---------- */
  /* Bazar de l'île : petites douceurs, livrées et accessoires de vol. */
  function openIle() {
    var L = BetonLarge, S8 = st.large || {}, h = '<h2>Bazar de Goémone</h2><p class="muted">« Tout est d’occasion, sauf le vent. » · ' + fmt(E.totalMoney(st)) + '</p>';
    h += L.RAYON.map(function (o) { return '<div class="prop"><div><b>' + esc(o.n) + '</b><small>' + esc(o.d) + '</small></div><div class="pr">' + (o.seul && S8[o.id] ? '<span class="ok">À toi</span>' : '<button class="btn small" data-ile="' + o.id + '">' + fmt(o.p) + '</button>') + '</div></div>'; }).join('');
    h += '<h3 class="sub">Livrée de tes engins volants · ' + fmt(1200) + '</h3><div class="paints">' + L.LIVREES.map(function (o) { return '<button class="paint' + (S8.livree === o.col ? ' on' : '') + '" data-ile="' + o.id + '" title="' + esc(o.n) + '"><i style="background:' + o.col + '"></i><small>' + esc(o.n) + '</small></button>'; }).join('') + '</div>';
    h += '<div class="row"><button class="btn ghost" id="il-x">Fermer</button></div>';
    openDlg(h, true); $('il-x').onclick = closeDlg;
    $('dlg-card').querySelectorAll('[data-ile]').forEach(function (b) { b.onclick = function () { if (!fail(act('ileAchat', { id: b.getAttribute('data-ile') }))) setTimeout(openIle, session.kind === 'guest' ? 250 : 0); }; });
  }
  function openPlace(pl) {
    var t = E.PTYPES[pl.type], owned = st.props[pl.id], html = '<h2>' + esc(pl.name) + '</h2>';
    S.play('click');
    if (t) {
      html += '<p class="muted">' + esc(t.n) + ' · ' + esc(V.DISTRICTS[pl.d].n) + '</p>';
      if (t.grid) {
        var gs = owned ? { w: owned.grid.w, h: owned.grid.h } : E.gridSize(st, pl.type);
        html += '<p>Grille d’usine : <b>' + gs.w + ' × ' + gs.h + '</b>' + (t.safe ? ' · point de réveil après un K.O.' : '') + '</p>';
      } else html += '<p>Commerce de façade : blanchit <b>' + t.facade + ' €/s</b> d’argent sale (frais ' + Math.round(E.launderFee(st) * 100) + ' %).</p>';
      if (owned) {
        html += owned.grid ? '<p>Chaleur : ' + heatBar(owned.heat) + '</p><p class="muted">Ventes totales : ' + fmt(owned.earned || 0) + '</p>' : '<p class="muted">Blanchi au total : ' + fmt(owned.earned || 0) + '</p>';
        html += '<div class="row"><button class="btn ghost" id="pd-close">Fermer</button><button class="btn ghost" id="pd-garde">Garde-robe</button>' + (owned.grid ? '<button class="btn" id="pd-enter">Entrer</button>' : '') + '</div>';
      } else {
        var cb = E.canBuy(st, pl.id);
        html += '<p class="price">' + fmt(E.propPrice(st, pl.id)) + ' <small>argent propre</small></p>';
        if (!cb.ok) html += '<p class="warn">' + esc(cb.why) + '</p>';
        html += '<div class="row"><button class="btn ghost" id="pd-close">Fermer</button><button class="btn" id="pd-buy"' + (cb.ok ? '' : ' disabled') + '>Acheter</button></div>';
      }
    } else if (pl.type === 'hopital') {
      html += '<p>Soins complets pour ' + fmt(150) + '.</p><div class="row"><button class="btn ghost" id="pd-close">Fermer</button><button class="btn" id="pd-heal">Se soigner</button></div>';
    } else if (pl.type === 'police') {
      var n = A.stars(st);
      html += n ? '<p>Un agent compréhensif pourrait « perdre » ton dossier pour ' + fmt(A.shopPrice(st, 'pot')) + ' (−1 étoile).</p>' : '<p>Rien à signaler, citoyen modèle.</p>';
      html += '<div class="row"><button class="btn ghost" id="pd-close">Fermer</button>' + (n ? '<button class="btn" id="pd-bribe">Payer</button>' : '') + '</div>';
    }
    openDlg(html, false);
    var b;
    if ((b = $('pd-close'))) b.onclick = closeDlg;
    if ((b = $('pd-garde'))) b.onclick = function () { closeDlg(); if (SC()) SC().ouvrirGarde(false); };
    if ((b = $('pd-enter'))) b.onclick = function () { closeDlg(); enterFactory(pl.id); };
    if ((b = $('pd-buy'))) b.onclick = function () {
      var r = act('buyProp', { pid: pl.id });
      if (r && r.ok === false) { toast(r.why, 'bad'); S.play('error'); return; }
      closeDlg();
      if (E.PTYPES[pl.type].grid) setTimeout(function () { if (st.props[pl.id]) openPlace(pl); }, 350);
    };
    if ((b = $('pd-heal'))) b.onclick = function () { var r = act('shop', { id: 'soin' }); if (r && r.ok === false) toast(r.why, 'bad'); else toast('Remis à neuf.', 'good'); closeDlg(); };
    if ((b = $('pd-bribe'))) b.onclick = function () { var r = act('shop', { id: 'pot' }); if (r && r.ok === false) toast(r.why, 'bad'); else toast('Dossier égaré…', 'good'); closeDlg(); };
  }
  function heatBar(h) { h = Math.round(h || 0); var c = h > 75 ? '#FF2D55' : h > 45 ? '#FF8A3D' : '#3DFFA2'; return '<span class="heat"><span style="width:' + h + '%;background:' + c + '"></span></span> ' + h + ' %'; }

  /* ================= USINE ================= */
  var fOpen = null, fv = null, fcv = $('f-canvas');
  function enterFactory(pid) {
    var r = act('enterProp', { pid: pid });
    if (r && r.ok === false) return;
    st.rt.inside = pid;
    fOpen = pid; fv = { tool: null, rot: 0, sel: null, zoom: 1, px: 0, py: 0, hover: null };
    $('factory').hidden = false; $('hud').classList.add('in-factory'); document.body.classList.add('infac');
    var d = V.propDef(pid), p = st.props[pid];
    $('f-name').textContent = d.name; $('f-sub').textContent = E.PTYPES[p.type].n + ' · ' + p.grid.w + '×' + p.grid.h;
    buildTools(); closePanel();
    if (!st.tuto.done) aideUsine();
    else if (p.grid.hints && p.grid.hints.length) fHint('Pose les machines sur les cases qui clignotent. Astuce : glisse pour tracer des convoyeurs.');
    else fHint(isTouch ? 'Choisis une machine en bas puis touche une case. Glisse pour tracer des convoyeurs.' : 'Choisis une machine puis clique. Glisse pour tracer des convoyeurs. R : tourner, X : démolir.');
  }
  function closeFactory() {
    if (!fOpen) return;
    fOpen = null; $('factory').hidden = true; $('hud').classList.remove('in-factory'); document.body.classList.remove('infac');
    if (U3) U3.fermer();
    act('leaveProp');
    st.rt.inside = null; if (!st.tuto.done) showTuto();
    R.cam.init = false;
  }
  $('f-back').onclick = function () { S.play('door'); closeFactory(); };
  var hintT = null;
  function fHint(t) { var h = $('f-hint'); h.textContent = t; h.classList.add('show'); clearTimeout(hintT); hintT = setTimeout(function () { if (fOpen && st && !st.tuto.done) aideUsine(); else h.classList.remove('show'); }, 6000); }
  /* Pendant le tutoriel, la consigne reste affichée dans l'usine (le bandeau de la rue y est caché). */
  function aideUsine() { var s = Core.TUTO[st.tuto.step]; clearTimeout(hintT); $('f-hint').textContent = s ? typo(texteTuto(s)) : ''; $('f-hint').classList.toggle('show', !!s); }

  function toolList() {
    return [{ t: null, n: 'Choisir', cost: null }, { t: 'delete', n: 'Démolir', cost: null }].concat(U.ORDER.map(function (t) { return { t: t, n: U.MACHINES[t].n, cost: U.MACHINES[t].cost }; }));
  }
  function techFor(t) { for (var i = 0; i < E.TREE.length; i++) if (E.TREE[i].unlock && E.TREE[i].unlock.indexOf(t) >= 0) return E.TREE[i]; return null; }
  var toolsKey = '';
  function buildTools() {
    var nav = $('f-tools'); nav.innerHTML = '';
    toolsKey = st.research.done.join(',');
    toolList().forEach(function (it) {
      var b = document.createElement('button'), locked = it.t && it.t !== 'delete' && !E.unlocked(st, it.t);
      b.className = 'ftool' + (locked ? ' locked' : '') + (fv.tool === it.t ? ' sel' : '');
      b.dataset.t = it.t || '';
      var cv = document.createElement('canvas'); cv.width = cv.height = 88; b.appendChild(cv);
      var g = cv.getContext('2d'); g.scale(2, 2);
      if (it.t === null) { g.fillStyle = '#FFF8EC'; g.strokeStyle = '#160F24'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(14, 8); g.lineTo(32, 24); g.lineTo(23, 25); g.lineTo(28, 36); g.lineTo(24, 38); g.lineTo(19, 27); g.lineTo(13, 33); g.closePath(); g.fill(); g.stroke(); }
      else if (it.t === 'delete') { g.fillStyle = '#FF2D55'; g.strokeStyle = '#160F24'; g.lineWidth = 2.5; g.beginPath(); g.arc(22, 22, 15, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(15, 15); g.lineTo(29, 29); g.moveTo(29, 15); g.lineTo(15, 29); g.stroke(); }
      else FR.drawIcon(g, it.t, 22, 22, 36);
      var lab = document.createElement('span'); lab.textContent = it.n; b.appendChild(lab);
      if (it.cost != null) { var pr = document.createElement('em'); pr.textContent = locked ? 'Verrouillé' : fmt(it.cost); b.appendChild(pr); }
      b.onclick = function () {
        if (locked) { var tn = techFor(it.t); toast('À débloquer : « ' + (tn ? tn.n : '?') + ' » (Téléphone → Recherche)', 'info'); S.play('error'); return; }
        fv.tool = fv.tool === it.t && it.t ? null : it.t; S.play('click');
        if (it.t && it.t !== 'delete') fHint(U.MACHINES[it.t].desc + ' · Coût ' + fmt(it.cost) + (isTouch ? '' : ' · R pour tourner'));
        refreshToolSel();
      };
      nav.appendChild(b);
    });
  }
  function refreshToolSel() { Array.prototype.forEach.call($('f-tools').children, function (b) { b.classList.toggle('sel', (b.dataset.t || null) === fv.tool); }); }
  var panelT = 0, dehorsT = 0;
  function drawFactory(dt) {
    dehorsT = st.rt.inside === fOpen ? 0 : dehorsT + (dt || 0); // descente, K.O. ou arrestation : le joueur est déjà dans la rue (l'invité attend déjà la confirmation de l'hôte)
    var p = st.props[fOpen]; if (!p || !p.grid || dehorsT > 0.3) { dehorsT = 0; closeFactory(); return; }
    if (st.research.done.join(',') !== toolsKey) buildTools();
    FR.draw(fcv, st, fOpen, fv, st.t);
    var pw = p.grid.pw || { prod: 0, cons: 0, ratio: 1 }, el = $('f-power');
    el.querySelector('span').textContent = pw.prod + ' / ' + pw.cons + ' kW';
    el.querySelector('em').style.width = Math.min(100, pw.ratio * 100) + '%';
    el.className = 'f-power' + (pw.ratio < 1 ? ' low' : '') + (p.grid.nofuel ? ' nofuel' : '');
    $('f-money').innerHTML = '<b class="c">' + fmt(st.money.propre) + '</b><b class="d">' + fmt(st.money.sale) + '</b>';
    if (fv.sel && panelT-- <= 0) { panelT = 10; renderPanel(); }
  }
  /* Gestes : un doigt pose, trace ou démolit ; deux doigts zooment et déplacent ; à la souris, molette et bouton droit. */
  var fp = { down: false, id: null, sx: 0, sy: 0, last: null, moved: false, pinch: null, pts: {} };
  function fLocal(e) { var r = fcv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function vue3() { return U3 && fv ? U3.vue(fv) : null; }
  function caseF(l) { return FR.cellAt(fv, l.x, l.y, grid()); }
  function zoomF(f, x, y) { var v = vue3(); if (v) { P3.zoomer(v, f, x, y); fv.zoom = v.zoom; return; } fv.zoom = Math.max(1, Math.min(3.5, fv.zoom * f)); if (fv.zoom === 1) fv.px = fv.py = 0; }
  function glisserF(x0, y0, x1, y1) { var v = vue3(); if (v) P3.glisser(v, x0, y0, x1, y1); else if (fv.zoom > 1.01) { fv.px += x1 - x0; fv.py += y1 - y0; } }
  function pince(pts) { var ids = Object.keys(pts), a = pts[ids[0]], b = pts[ids[1]]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  function machineEnMain() { return fv.tool && fv.tool !== 'delete' && !isBelt(fv.tool); }
  fcv.addEventListener('pointerdown', function (e) {
    e.preventDefault(); S.unlock(); fv.clavier = false;
    fp.pts[e.pointerId] = fLocal(e);
    if (Object.keys(fp.pts).length === 2) { fp.pinch = pince(fp.pts); fp.down = false; if (e.pointerType !== 'mouse') fv.hover = null; return; }
    try { fcv.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ }
    var l = fLocal(e); fp.down = true; fp.id = e.pointerId; fp.sx = fp.lx = l.x; fp.sy = fp.ly = l.y; fp.moved = fp.trace = false; fp.pan = e.button > 0;
    var c = caseF(l); fp.last = c; fp.painted = false; if (fp.pan) return;
    if (e.pointerType !== 'mouse' && fv.tool) fv.hover = c; // au doigt aussi, le fantôme montre la case avant la pose
    if (c && isBelt(fv.tool) && inGrid(c) && !U.get(grid(), c.x, c.y)) { paint(c, null); fp.painted = true; }
  });
  fcv.addEventListener('pointermove', function (e) {
    var l = fLocal(e);
    if (fp.pts[e.pointerId]) fp.pts[e.pointerId] = l;
    if (fp.pinch) {
      if (Object.keys(fp.pts).length < 2) return;
      var q = pince(fp.pts); glisserF(fp.pinch.x, fp.pinch.y, q.x, q.y); zoomF(q.d / fp.pinch.d, q.x, q.y); fp.pinch = q; return;
    }
    if (!fv) return;
    var c = caseF(l);
    if (e.pointerType === 'mouse') { fv.hover = c; fv.clavier = false; }
    if (!fp.down || e.pointerId !== fp.id) return;
    if (Math.hypot(l.x - fp.sx, l.y - fp.sy) > 8) fp.moved = true;
    if (fp.pan) { if (fp.moved) glisserF(fp.lx, fp.ly, l.x, l.y); }
    else if (isBelt(fv.tool) && (fp.painted || fp.moved)) {
      if (e.pointerType !== 'mouse') fv.hover = c;
      if (c && fp.last && (c.x !== fp.last.x || c.y !== fp.last.y)) {
        var guard = 0;
        while ((c.x !== fp.last.x || c.y !== fp.last.y) && guard++ < 30) {
          var dx = Math.sign(c.x - fp.last.x), dy = dx ? 0 : Math.sign(c.y - fp.last.y);
          var next = { x: fp.last.x + dx, y: fp.last.y + dy }, r = dx > 0 ? 0 : dx < 0 ? 2 : dy > 0 ? 1 : 3;
          paint(next, r, fp.last); fp.painted = true;
          fp.last = next;
        }
      }
    } else if (fv.tool === 'delete') { if (e.pointerType !== 'mouse') fv.hover = c; if (c) deleteAt(c, true); }
    else if (!fv.tool && c && (fp.trace || indice(c) || indice(fp.last))) tracerIndices(c);
    else if (e.pointerType !== 'mouse' && machineEnMain()) fv.hover = c;
    else if (fp.moved) glisserF(fp.lx, fp.ly, l.x, l.y);
    fp.lx = l.x; fp.ly = l.y;
  });
  function fUp(e) {
    delete fp.pts[e.pointerId];
    if (fp.pinch) { if (Object.keys(fp.pts).length < 2) fp.pinch = null; return; }
    if (!fp.down || e.pointerId !== fp.id || !fv) return;
    fp.down = false;
    var l = fLocal(e), c = caseF(l), doigt = e.pointerType !== 'mouse';
    if (doigt) fv.hover = null;
    if (e.type === 'pointercancel') return;
    if (fp.pan) { if (!fp.moved && fv.tool) { fv.tool = null; refreshToolSel(); S.play('click'); } return; } // clic droit : repose l'outil
    if (doigt && fp.moved && machineEnMain()) { if (inGrid(c) && !U.get(grid(), c.x, c.y)) tapCell(c); return; }
    if (fp.moved || fp.painted) return;
    if (c) tapCell(c);
  }
  fcv.addEventListener('pointerup', fUp); fcv.addEventListener('pointercancel', fUp);
  fcv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  fcv.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && fv) fv.hover = null; });
  fcv.addEventListener('wheel', function (e) { e.preventDefault(); var l = fLocal(e); zoomF(e.deltaY < 0 ? 1.12 : 0.89, l.x, l.y); }, { passive: false });
  $('f-zin').onclick = function () { zoomF(1.3); S.play('click'); };
  $('f-zout').onclick = function () { zoomF(1 / 1.3); S.play('click'); };
  $('f-rot').onclick = function () { rotateAction(); };
  $('f-cam').onclick = function () { tournerVue(); };
  function tournerVue() { var v = vue3(); if (v) { U3.tourner(v, 1); S.play('click'); } }
  function rotateAction() {
    S.play('click');
    if (fv.sel && !fv.tool) { act('rotate', { pid: fOpen, x: fv.sel.x, y: fv.sel.y }); panelT = 0; }
    else { fv.rot = (fv.rot + 1) % 4; var v = vue3(); fHint('Orientation : ' + ['vers la droite', 'vers le bas', 'vers la gauche', 'vers le haut'][v ? P3.versEcran(v, fv.rot) : fv.rot]); }
  }
  /* Flèches du clavier : curseur de case, dans le sens de l'écran. */
  var FLECHES = { arrowright: 0, arrowdown: 1, arrowleft: 2, arrowup: 3 };
  function deplacerCurseur(k, v, c, w, h) { var d = U.DIRS[v ? P3.versGrille(v, FLECHES[k]) : FLECHES[k]]; return c && c.x >= 0 && c.y >= 0 && c.x < w && c.y < h ? { x: Math.max(0, Math.min(w - 1, c.x + d[0])), y: Math.max(0, Math.min(h - 1, c.y + d[1])) } : { x: w >> 1, y: h >> 1 }; }
  function isBelt(t) { return t && U.MACHINES[t] && U.MACHINES[t].belt; }
  function grid() { return st.props[fOpen].grid; }
  function inGrid(c) { var g = grid(); return c && c.x >= 0 && c.y >= 0 && c.x < g.w && c.y < g.h; }
  /* Case suggérée (atelier du tutoriel) : la bonne pièce dans le bon sens, quel que soit le geste. */
  function indice(c) { var L = grid().hints || [], i; if (c) for (i = 0; i < L.length; i++) if (L[i].x === c.x && L[i].y === c.y) return L[i]; return null; }
  function poserIndice(c) {
    var h = inGrid(c) && indice(c); if (!h || U.get(grid(), c.x, c.y)) return false; var r = act('build', { pid: fOpen, x: c.x, y: c.y, t: h.t, r: h.r });
    if (r && r.ok === false) { toast(r.why, 'bad'); S.play('error'); return true; } S.play('place'); if (!st.tuto.done) aideUsine(); return true;
  }
  /* Main vide : passer sur les cases suggérées les pose toutes, même d'un geste rapide. */
  function tracerIndices(c) {
    var p = fp.last || c, g = 0; fp.trace = true; poserIndice(p); while ((p.x !== c.x || p.y !== c.y) && g++ < 30) { var dx = Math.sign(c.x - p.x); p = { x: p.x + dx, y: p.y + (dx ? 0 : Math.sign(c.y - p.y)) }; poserIndice(p); } fp.last = c;
  }
  var dragBelts = {};
  function paint(c, r, prev) {
    if (!inGrid(c)) return;
    if (indice(c)) { poserIndice(c); return; }
    var g = grid();
    if (prev && r != null && dragBelts[prev.x + ',' + prev.y]) act('setBeltRot', { pid: fOpen, x: prev.x, y: prev.y, r: r });
    var cur = U.get(g, c.x, c.y);
    if (cur) { if (U.MACHINES[cur.t].belt && r != null && dragBelts[c.x + ',' + c.y]) act('setBeltRot', { pid: fOpen, x: c.x, y: c.y, r: r }); return; }
    var res = act('build', { pid: fOpen, x: c.x, y: c.y, t: fv.tool, r: r != null ? r : fv.rot });
    if (!res || res.ok !== false) {
      var key = c.x + ',' + c.y; dragBelts[key] = true; setTimeout(function () { delete dragBelts[key]; }, 1500);
      if (r != null) fv.rot = r; S.play('place');
    } else { toast(res.why, 'bad'); S.play('error'); fp.down = false; }
  }
  function tapCell(c) {
    if (!inGrid(c)) { fv.sel = null; closePanel(); return; }
    var g = grid(), cur = U.get(g, c.x, c.y);
    if (fv.tool === 'delete') { deleteAt(c); return; }
    if (!cur && poserIndice(c)) return;
    if (fv.tool && !cur) {
      var res = act('build', { pid: fOpen, x: c.x, y: c.y, t: fv.tool, r: fv.rot });
      if (!res || res.ok !== false) { S.play('place'); if (st.tuto.done && (fv.tool === 'quai' || (U.MACHINES[fv.tool].rec || []).length > 1)) { fv.sel = c; panelT = 0; } } // un réglage à choisir : la fiche s'ouvre ; sinon elle cacherait les cases suivantes
      else { toast(res.why, 'bad'); S.play('error'); }
      return;
    }
    if (cur) { fv.sel = c; S.play('click'); panelT = 0; renderPanel(); }
    else { fv.sel = null; closePanel(); }
  }
  function deleteAt(c, quiet) {
    if (!inGrid(c)) return;
    if (!U.get(grid(), c.x, c.y)) return;
    var r = act('destroy', { pid: fOpen, x: c.x, y: c.y });
    S.play('remove');
    if (!quiet && r && r.refund) toast('Démoli : +' + fmt(r.refund) + ' remboursés', 'info', 1500);
    if (fv.sel && fv.sel.x === c.x && fv.sel.y === c.y) { fv.sel = null; closePanel(); }
  }
  function factoryKey(k, e) {
    if (k === 'escape') { if (fv.tool || fv.sel) { fv.tool = null; fv.sel = null; closePanel(); refreshToolSel(); } else closeFactory(); return; }
    if (FLECHES[k] != null) { e.preventDefault(); fv.hover = deplacerCurseur(k, vue3(), fv.hover || fv.sel, grid().w, grid().h); fv.clavier = true; return; }
    if (k === 'enter' || k === ' ') { e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); if (fv.hover && !e.repeat) { S.unlock(); tapCell(fv.hover); } return; }
    if (k === 'v' && !e.repeat) tournerVue();
    if (k === '+' || k === '=') zoomF(1.2); if (k === '-') zoomF(1 / 1.2);
    var pan = { z: [0, 40], w: [0, 40], s: [0, -40], q: [40, 0], a: [40, 0], d: [-40, 0] }[k]; if (pan) glisserF(200, 200, 200 + pan[0], 200 + pan[1]);
    if (k === 'r') rotateAction();
    if (k === 'x' || k === 'delete' || k === 'backspace') { fv.tool = fv.tool === 'delete' ? null : 'delete'; refreshToolSel(); }
    if (k === 'e') closeFactory();
    if (k === 'tab') e.preventDefault();
    var idx = '0123456789'.indexOf(k);
    if (idx >= 0) { var list = toolList(), it = list[idx === 0 ? 0 : idx + 1]; if (it && (!it.t || it.t === 'delete' || E.unlocked(st, it.t))) { fv.tool = it.t; refreshToolSel(); } }
  }
  function closePanel() { $('f-panel').hidden = true; $('f-panel').__h = ''; }
  function renderPanel() {
    if (!fv.sel) return closePanel();
    var g = grid(), c = U.get(g, fv.sel.x, fv.sel.y);
    if (!c) { fv.sel = null; return closePanel(); }
    var M = U.MACHINES[c.t], html = '<div class="fp-head"><canvas id="fp-ic" width="80" height="80"></canvas><div><b>' + esc(M.n) + (M.belt ? '' : ' <small>niv. ' + c.lv + '</small>') + '</b><span>' + esc(U.status(g, c)) + '</span></div><button class="round" id="fp-x" aria-label="Fermer">✕</button></div>';
    html += '<p class="muted">' + esc(M.desc) + '</p>';
    if (c.t === 'quai') {
      html += '<div class="chips">' + U.RAWS.map(function (k) { return '<button class="chip' + (c.rc === k ? ' on' : '') + '" data-raw="' + k + '"><canvas data-item="' + k + '" width="40" height="40"></canvas>' + esc(U.ITEMS[k].n) + ' <em>' + E.rawCost(st, k).toFixed(1).replace('.', ',') + ' €</em></button>'; }).join('') + '</div>';
    } else if (M.rec) {
      html += '<div class="recipes">' + M.rec.map(function (id) {
        var r = U.RECIPES[id], ins = Object.keys(r.in).map(function (k) { return '<span class="it"><canvas data-item="' + k + '" width="40" height="40"></canvas>' + r.in[k] + '× ' + esc(U.ITEMS[k].n) + ' <i>(' + (c.inb[k] || 0) + ')</i></span>'; }).join(' + ');
        return '<button class="recipe' + (c.rc === id ? ' on' : '') + '" data-rc="' + id + '">' + ins + ' → <span class="it"><canvas data-item="' + r.out + '" width="40" height="40"></canvas>' + esc(U.ITEMS[r.out].n) + '</span> <em>' + (r.t / U.LV_SPEED[c.lv]).toFixed(1).replace('.', ',') + ' s</em></button>';
      }).join('') + '</div>';
      html += '<p class="muted">Fabriqués : ' + c.made + '</p>';
    } else if (c.t === 'stock') {
      var keysIn = Object.keys(c.inb);
      html += '<div class="chips">' + (keysIn.length ? keysIn.map(function (k) { return '<span class="chip"><canvas data-item="' + k + '" width="40" height="40"></canvas>' + c.inb[k] + '</span>'; }).join('') : '<span class="muted">Vide</span>') + '</div>';
    } else if (c.t === 'sortie') {
      var d = V.propDef(fOpen).d;
      html += '<p class="muted">Prix ici (' + esc(V.DISTRICTS[d].n) + ') : liasse ' + fmt(E.price(st, 'liasse', d)) + ' · billets ' + fmt(E.price(st, 'billets', d)) + ' · montre ' + fmt(E.price(st, 'montre', d)) + '</p>';
    }
    html += '<div class="row"><button class="btn small ghost" id="fp-rot">Tourner</button>';
    if (U.canUpgrade(c)) html += '<button class="btn small" id="fp-up">Améliorer ' + fmt(U.upgradeCost(c.t, c.lv)) + '</button>';
    html += '<button class="btn small danger" id="fp-del">Démolir +' + fmt(U.refund(c)) + '</button></div>';
    var P = $('f-panel');
    if (P.__h === html && !P.hidden) return;
    P.__h = html; P.innerHTML = html; P.hidden = false;
    FR.drawIcon($('fp-ic').getContext('2d'), c.t, 40, 40, 64);
    P.querySelectorAll('canvas[data-item]').forEach(function (cv) { FR.drawItem(cv.getContext('2d'), cv.getAttribute('data-item'), 20, 20, 30); });
    var sel = { x: fv.sel.x, y: fv.sel.y };
    $('fp-x').onclick = function () { fv.sel = null; closePanel(); };
    $('fp-rot').onclick = function () { act('rotate', { pid: fOpen, x: sel.x, y: sel.y }); S.play('click'); panelT = 0; };
    var up = $('fp-up'); if (up) up.onclick = function () { var r = act('upgrade', { pid: fOpen, x: sel.x, y: sel.y }); if (r && r.ok === false) { toast(r.why, 'bad'); S.play('error'); } else S.play('buy'); panelT = 0; };
    $('fp-del').onclick = function () { deleteAt(sel); };
    P.querySelectorAll('[data-raw]').forEach(function (b) { b.onclick = function () { act('recipe', { pid: fOpen, x: sel.x, y: sel.y, rc: b.getAttribute('data-raw') }); S.play('click'); panelT = 0; }; });
    P.querySelectorAll('[data-rc]').forEach(function (b) { b.onclick = function () { act('recipe', { pid: fOpen, x: sel.x, y: sel.y, rc: b.getAttribute('data-rc') }); S.play('click'); panelT = 0; }; });
  }

  /* ================= TÉLÉPHONE ================= */
  var phoneTab = 'carte';
  function openPhone(tab) {
    if (!st) return;
    if (tab) phoneTab = tab; else if (st.sp > 0 && dotFlag) phoneTab = 'recherche';
    dotFlag = false;
    $('phone').hidden = false; syncPause(); S.play('click');
    renderTab();
  }
  function closePhone() { $('phone').hidden = true; syncPause(); }
  $('btn-phone').onclick = function () { openPhone(); };
  $('ph-close').onclick = function () { S.play('click'); closePhone(); };
  $('phone').addEventListener('click', function (e) { if (e.target === $('phone')) closePhone(); });
  $('ph-tabs').addEventListener('click', function (e) { var t = e.target.getAttribute('data-tab'); if (t) { phoneTab = t; S.play('click'); renderTab(); } });
  setInterval(function () { if (st && !$('phone').hidden && (phoneTab === 'business' || phoneTab === 'marche' || phoneTab === 'contrats' || phoneTab === 'empire' || phoneTab === 'histoire' || phoneTab === 'succes')) renderTab(true); }, 1000);

  function renderTab(soft) {
    Array.prototype.forEach.call($('ph-tabs').children, function (b) { var on = b.getAttribute('data-tab') === phoneTab; if (on && !b.classList.contains('on')) setTimeout(function () { b.scrollIntoView({ block: 'nearest', inline: 'center' }); }, 0); b.classList.toggle('on', on); });
    var body = $('ph-body'), scroll = body.scrollTop;
    var fn = { carte: tabMap, histoire: tabStory, activites: tabActivities, contrats: tabContracts, business: tabBusiness, empire: tabEmpire, marche: tabMarket, recherche: tabResearch, succes: tabSucces, boutique: tabShop, garage: tabGarage, options: tabOptions }[phoneTab];
    var html = fn(body);
    if (soft && body.__h === html) return;
    body.__h = html; body.innerHTML = html; body.scrollTop = scroll;
    body.className = 'ph-body tab-' + phoneTab;
    bindTab(body);
  }
  function bindTab(body) {
    body.querySelectorAll('canvas[data-item]').forEach(function (cv) { FR.drawItem(cv.getContext('2d'), cv.getAttribute('data-item'), cv.width / 2, cv.height / 2, cv.width * 0.72); });
    body.querySelectorAll('canvas[data-spark]').forEach(function (cv) { spark(cv, st.market.hist[cv.getAttribute('data-spark')] || []); });
    body.querySelectorAll('canvas[data-stock]').forEach(function (cv) { spark(cv, st.bourse.h[cv.getAttribute('data-stock')] || []); });
    body.querySelectorAll('canvas[data-face]').forEach(function (cv) { portrait(cv, cv.getAttribute('data-face')); });
    body.querySelectorAll('[data-act]').forEach(function (b) { b.onclick = function () { tabAction(b.getAttribute('data-act'), b.getAttribute('data-arg')); }; });
    if (phoneTab === 'recherche') bindTree();
  }
  function fail(r) { if (r && r.ok === false) { toast(r.why || 'Impossible', 'bad'); S.play('error'); return true; } return false; }
  function tabAction(a, arg) {
    var r;
    S.play('click');
    if (a === 'accept') { r = act('accept', { i: +arg }); if (!fail(r)) closePhone(); }
    else if (a === 'abandon') act('abandon');
    else if (a === 'launder') { r = act('launder', { f: +arg }); if (r && r.ok === false) toast('Rien à blanchir.', 'bad'); else if (r && r.got) toast('Blanchi : +' + fmt(r.got) + ' propres', 'good'); }
    else if (a === 'gps') { var d = V.propDef(arg); if (V.propIci(arg)) toast('GPS : ' + d.name, 'info'); if (gpsVers(BetonRegions.regionDuLieu(arg), { x: d.door.x, y: d.door.y, label: d.name })) closePhone(); }
    else if (a === 'buy') { r = act('shop', { id: arg }); if (!fail(r)) { toast('Acheté !', 'good'); S.play('coin'); } }
    else if (a === 'cleargps') { act('waypoint', { w: null }); if (SC()) SC().taireFil(); }
    else if (a === 'guide') { OPTS.guide = OPTS.guide === false; saveOpts(); }
    else if (a === 'sound') toggleSound();
    else if (a === 'shake') { OPTS.shake = !OPTS.shake; st.settings.shake = OPTS.shake; saveOpts(); }
    else if (a === 'vue') { OPTS.vue = OPTS.vue === '2d' ? '3d' : '2d'; saveOpts(); G3.reglerVue(OPTS.vue); }
    else if (a === 'camera') toast(en3D() ? G3.changerCamera() : 'Disponible en vue 3D', 'info', 1500);
    else if (a === 'gfx') { var gl = ['auto', 'bas', 'moyen', 'haut']; OPTS.gfx = gl[(gl.indexOf(OPTS.gfx) + 1) % 4]; saveOpts(); G3.reglerGfx(OPTS.gfx); }
    else if (a === 'vol') { var vo = OPTS[arg] == null ? 1 : OPTS[arg]; OPTS[arg] = vo > 0.75 ? 0.5 : vo > 0.25 ? 0 : 1; saveOpts(); reglerVolumes(); }
    else if (a === 'sens') { OPTS.sens = OPTS.sens === 1 ? 1.6 : OPTS.sens === 1.6 ? 0.6 : 1; G3.opt.sens = OPTS.sens; saveOpts(); }
    else if (a === 'save') { var ok = session.save(); toast(ok ? 'Partie sauvegardée.' : 'Sauvegarde impossible (stockage plein ou navigation privée).', ok ? 'good' : 'bad'); }
    else if (a === 'reset') { confirmBox('Tout recommencer ?', 'Ta progression solo sera effacée définitivement.', 'Effacer', function () { Core.wipe(); closePhone(); nouvelle(); }); return; }
    else if (a === 'tuto') { st.tuto = { step: 0, done: false, t: 0 }; showTuto(); closePhone(); }
    else if (a === 'title') { closePhone(); quitter(); return; }
    else if (a === 'research') { r = act('research', { id: arg }); if (!fail(r)) S.play('research'); selNode = arg; }
    else if (a === 'node') selNode = arg;
    else if (a === 'story') { closePhone(); openStory(arg); return; }
    else if (a === 'storygps') { var sm0 = X.SM[arg], sp0 = X.pos(sm0.at) || {}; if (V.ici(sm0)) toast('GPS : ' + X.CAST[sm0.who].n, 'info'); if (gpsVers(sm0.region || BetonRegions.DEFAUT, { x: sp0.x, y: sp0.y, label: sm0.n })) closePhone(); return; }
    else if (a === 'storyabort') { confirmBox('Abandonner la mission ?', 'Tu pourras la relancer plus tard.', 'Abandonner', function () { act('storyAbort'); }); return; }
    else if (a === 'job') { closePhone(); openActivity(arg); return; }
    else if (a === 'jobgps') { var jp = X.pos(X.AM[arg].start); act('waypoint', { w: { x: jp.x, y: jp.y, label: X.AM[arg].n } }); closePhone(); return; }
    else if (a === 'rampegps') { var rp = BetonLarge.RAMPES[+arg]; act('waypoint', { w: { x: rp.x, y: rp.y, label: 'Tremplin : ' + rp.n } }); closePhone(); return; }
    else if (a === 'radargps') { var ra = BetonVie.RADARS[+arg]; act('waypoint', { w: { x: ra.x, y: ra.y, label: 'Radar : ' + ra.n } }); closePhone(); return; }
    else if (a === 'jobabort') act('jobAbort');
    else if (a === 'turf') { r = act('turfStart', { d: arg }); if (!fail(r)) { var tp = X.turfPoint(arg); act('waypoint', { w: { x: tp.x, y: tp.y, label: 'Guerre : ' + V.DISTRICTS[arg].n } }); closePhone(); return; } }
    else if (a === 'mapile') { mapView.ile = !(mapView.ile != null ? mapView.ile : V.playerPos(st).x > (V.W + 14) * 32); phoneTab = 'carte'; }
    else if (a === 'turfmap') { mapView.turf = !mapView.turf; phoneTab = 'carte'; }
    else if (a === 'hire') { var hp = arg.split(':'); fail(act('hire', { pid: hp[0], k: hp[1] })); }
    else if (a === 'fire') { var fp2 = arg.split(':'); act('fire', { pid: fp2[0], k: fp2[1] }); }
    else if (a === 'facadeup') fail(act('facadeUp', { pid: arg }));
    else if (a === 'decor') fail(act('decor', { id: arg }));
    else if (a === 'stock') { var sa = arg.split(':'); r = act('trade', { s: sa[0], n: +sa[1] }); if (!fail(r)) S.play('coin'); }
    else if (a === 'gcall') { r = act('garageCall', { i: +arg }); if (!fail(r)) closePhone(); }
    else if (a === 'gsell') { r = act('garageSell', { i: +arg }); if (!fail(r) && r && r.got) toast('Vendu : +' + fmt(r.got), 'good'); }
    else if (a === 'gstore') fail(act('garageStore'));
    else if (a === 'radio') { S.radioSet(+arg); S.unlock(); updateRadio(true); }
    setTimeout(function () { if (!$('phone').hidden) renderTab(); }, session.kind === 'guest' ? 250 : 0);
  }
  function section(t, inner) { return '<section class="ph-sec"><h3>' + t + '</h3>' + inner + '</section>'; }

  /* --- carte --- */
  var mapView = { zoom: 1 };
  function tabMap() {
    return '<div class="map-wrap"><canvas id="ph-map"></canvas><div class="map-ui"><button class="btn small ghost" data-act="cleargps">Effacer le GPS</button>' + (V.city().ile ? '<button class="btn small ghost" data-act="mapile">Ville / Île</button>' : '') + '<button class="btn small ghost" data-act="turfmap">Territoires : ' + (mapView.turf ? 'oui' : 'non') + '</button></div><div class="legend">' + [['#FF3D8B', '!', 'Mission'], ['#5EF0FF', '⚑', 'Course'], ['#FF8A3D', 'P', 'Boulot'], ['#FF8A3D', '◢', 'Tremplin'], ['#FFB35C', '✈', 'Avion'], ['#3A86FF', '⚓', 'Bateau'], ['#FF9EC8', 'F', 'Vêtements'], ['#FFD23F', '€', 'À vendre'], ['#9C8FB8', '€', 'Plus tard'], ['#3DFFA2', '⌂', 'À toi'], ['#FF5470', '+', 'Soins'], ['#6CA8FF', '★', 'Police']].concat(BetonVoyage.acces(st).length ? [['#C9A2FF', '⇄', 'Départ']] : []).map(function (l) { return '<span><i style="background:' + l[0] + '">' + l[1] + '</i>' + l[2] + '</span>'; }).join('') + '</div><div id="map-info" class="map-info" hidden></div><p class="map-tip">Touche un lieu pour ses infos, ou n’importe où pour poser un repère GPS.</p></div>';
  }
  function drawPhoneMap() {
    var cv = $('ph-map'); if (!cv) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    if (!cv.__bound) {
      cv.__bound = true;
      cv.addEventListener('click', function (e) {
        var r = cv.getBoundingClientRect(), sx = (e.clientX - r.left) * dpr, sy = (e.clientY - r.top) * dpr;
        var wx = (sx - mapView.ox) / mapView.sc, wy = (sy - mapView.oy) / mapView.sc, hit = null;
        var poi = null;
        (mapView.hits || []).forEach(function (hh) { if (Math.hypot(hh.x - wx, hh.y - wy) < hh.r) { hit = hh.place || null; poi = hh.poi || null; } });
        var info = $('map-info');
        if (poi) {
          info.hidden = false; info.innerHTML = '<div><b>' + esc(poi.name) + '</b></div><button class="btn small" id="mi-go">GPS</button>';
          $('mi-go').onclick = function () { act('waypoint', { w: { x: poi.x, y: poi.y, label: poi.name } }); S.play('click'); closePhone(); };
        } else if (hit) {
          var t = E.PTYPES[hit.type], owned = st.props[hit.id];
          info.hidden = false;
          info.innerHTML = '<div><b>' + esc(hit.name) + '</b><span>' + (t ? (owned ? 'À toi' : t.n + ' · ' + fmt(E.propPrice(st, hit.id)) + (t.lvl > st.level ? ' · réputation ' + t.lvl : '')) : ({ hopital: 'Hôpital', police: 'Commissariat', shop: 'Commerce', drop: 'Garage clandestin' }[hit.type] || '')) + '</span></div><button class="btn small" id="mi-go">GPS</button>';
          $('mi-go').onclick = function () { act('waypoint', { w: { x: hit.door.x, y: hit.door.y, label: hit.name } }); S.play('click'); closePhone(); };
        } else {
          var c = V.city(); if (wx < 0 || wy < 0 || wx > (c.ile ? c.ile.x0 + c.ile.W : c.W) * 32 || wy > c.W * 32) return;
          act('waypoint', { w: { x: wx, y: wy, label: 'Repère' } }); info.hidden = true; S.play('click');
        }
      });
    }
    R.drawMap(cv, st, st.t, mapView); ciblerCarte(cv, dpr);
  }
  /* Où aller : anneau qui bat et nom de l'objectif, par-dessus les autres symboles. */
  function ciblerCarte(cv, dpr) {
    var w = st.waypoint, g = cv.getContext('2d'); if (!w || !mapView.sc) return; var x = w.x * mapView.sc + mapView.ox, y = w.y * mapView.sc + mapView.oy, k = performance.now() / 900 % 1, t = w.label || 'Repère', l;
    if (x < 0 || y < 0 || x > cv.width || y > cv.height) return; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.strokeStyle = '#FF3D8B'; g.globalAlpha = 1 - k; g.lineWidth = 4 * dpr; g.beginPath(); g.arc(x, y, (12 + 20 * k) * dpr, 0, 7); g.stroke(); g.globalAlpha = 1;
    g.font = '800 ' + 13 * dpr + 'px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; l = g.measureText(t).width / 2 + 9 * dpr; x = Math.max(l + 4, Math.min(cv.width - l - 4, x)); y += (y > cv.height - 50 * dpr ? -30 : 30) * dpr;
    g.fillStyle = '#FF3D8B'; g.fillRect(x - l, y - 11 * dpr, l * 2, 22 * dpr); g.fillStyle = '#fff'; g.fillText(t, x, y + dpr); g.restore();
  }

  /* ================= EMPIRE : histoire, activités, garage, défense ================= */
  function portrait(cv, who) {
    var ch = X.CAST[who] || X.CAST.toi, g = cv.getContext('2d'), w = cv.width, h = cv.height, k = w / 100;
    g.clearRect(0, 0, w, h);
    var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, ch.col); gr.addColorStop(1, '#2A1848');
    g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2 * k, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2 * k, 0, 7); g.clip();
    g.fillStyle = R.shade(ch.col, -0.35); g.beginPath(); g.ellipse(50 * k, 104 * k, 36 * k, 28 * k, 0, 0, 7); g.fill();
    g.fillStyle = ch.skin; g.strokeStyle = '#160F24'; g.lineWidth = 3 * k; g.beginPath(); g.arc(50 * k, 48 * k, 22 * k, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#160F24'; g.beginPath(); g.arc(42 * k, 46 * k, 3 * k, 0, 7); g.arc(58 * k, 46 * k, 3 * k, 0, 7); g.fill();
    g.lineWidth = 2.5 * k; g.beginPath(); g.arc(50 * k, 54 * k, 8 * k, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = ch.col; g.strokeStyle = '#160F24'; g.lineWidth = 3 * k;
    if (ch.hat === 'turban') { g.beginPath(); g.ellipse(50 * k, 30 * k, 26 * k, 14 * k, 0, 0, 7); g.fill(); g.stroke(); }
    else if (ch.hat === 'cap') { g.beginPath(); g.arc(50 * k, 36 * k, 22 * k, Math.PI, 0); g.fill(); g.stroke(); g.fillRect(50 * k, 32 * k, 30 * k, 6 * k); }
    else if (ch.hat === 'hood') { g.beginPath(); g.arc(50 * k, 46 * k, 27 * k, Math.PI * 1.05, Math.PI * 1.95); g.lineTo(50 * k, 22 * k); g.fill(); g.stroke(); }
    else if (ch.hat === 'kepi') { g.fillStyle = '#1F2A5A'; g.fillRect(30 * k, 22 * k, 40 * k, 12 * k); g.strokeRect(30 * k, 22 * k, 40 * k, 12 * k); g.fillStyle = '#FFD23F'; g.fillRect(46 * k, 25 * k, 8 * k, 6 * k); }
    else if (ch.hat === 'tophat') { g.fillStyle = '#160F24'; g.fillRect(34 * k, 8 * k, 32 * k, 22 * k); g.fillRect(26 * k, 28 * k, 48 * k, 5 * k); g.fillStyle = ch.col; g.fillRect(34 * k, 22 * k, 32 * k, 4 * k); g.fillStyle = '#E8B828'; g.beginPath(); g.arc(58 * k, 46 * k, 6 * k, 0, 7); g.stroke(); }
    else if (ch.hat === 'marin') { g.fillStyle = '#FFF8EC'; g.beginPath(); g.ellipse(50 * k, 27 * k, 25 * k, 10 * k, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1F3A6E'; g.fillRect(29 * k, 30 * k, 42 * k, 7 * k); g.strokeRect(29 * k, 30 * k, 42 * k, 7 * k); g.fillStyle = '#E8B828'; g.beginPath(); g.arc(50 * k, 33 * k, 3.5 * k, 0, 7); g.fill(); }
    else if (ch.hat === 'beret') { g.fillStyle = '#5B3FA8'; g.beginPath(); g.ellipse(45 * k, 28 * k, 26 * k, 11 * k, -0.25, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(44 * k, 18 * k); g.lineTo(47 * k, 11 * k); g.stroke(); g.lineWidth = 2.5 * k; g.beginPath(); g.arc(41 * k, 46 * k, 7 * k, 0, 7); g.moveTo(66 * k, 46 * k); g.arc(59 * k, 46 * k, 7 * k, 0, 7); g.stroke(); }
    else if (ch.hat === 'casque') { g.fillStyle = '#E8B828'; g.beginPath(); g.arc(50 * k, 37 * k, 24 * k, Math.PI, 0); g.fill(); g.stroke(); g.fillRect(22 * k, 35 * k, 56 * k, 6 * k); g.strokeRect(22 * k, 35 * k, 56 * k, 6 * k); g.fillRect(46 * k, 12 * k, 8 * k, 22 * k); g.fillStyle = '#C23A22'; g.beginPath(); g.arc(50 * k, 57 * k, 5 * k, 0, 7); g.fill(); }
    else { g.fillStyle = '#2A1B12'; g.beginPath(); g.arc(50 * k, 42 * k, 22 * k, Math.PI * 1.05, Math.PI * 1.95); g.fill(); }
    g.restore();
  }
  /* Dialogues de mission (cartes successives). */
  var talkQ = [];
  function talk(lines, title, apres, id) {
    if (SC() && SC().sousTitres(lines, title, apres, id)) return; // en coop, loin de la scène : de simples sous-titres, sans rien bloquer
    talkQ = lines.slice(); talkTout = lines; talkId = id; talkTitle = title; talkFin = apres || null; S.duck(true); nextTalk();
  }
  var talkTout = [], talkId = null;
  var talkFin = null;
  function finTalk() { talkQ = []; S.duck(false); closeDlg(); var f = talkFin; talkFin = null; if (f) f(); }
  var talkTitle = '';
  function nextTalk() {
    if (!talkQ.length) { finTalk(); return; }
    var l = talkQ.shift(), ch = X.CAST[l[0]] || X.CAST.toi;
    openDlg('<div class="talk"><canvas data-face="' + l[0] + '" width="160" height="160"></canvas><div><small>' + (talkTitle && talkTitle !== ch.n ? esc(talkTitle) : '') + '</small><b style="color:' + ch.col + '">' + esc(ch.n) + '</b><p>' + esc(l[1]) + '</p></div></div><div class="row"><button class="btn small ghost" id="tk-skip">Passer</button><button class="btn small" id="tk-next">' + (talkQ.length ? 'Suivant ›' : 'C’est parti ›') + '</button></div>', true);
    portrait($('dlg-card').querySelector('canvas'), l[0]); if (SC()) SC().replique(talkTout, talkTout.length - talkQ.length - 1, talkId);
    $('tk-next').onclick = function () { S.play('click'); nextTalk(); };
    $('tk-skip').onclick = finTalk;
  }
  function finDialogue(d) { setTimeout(function () { if (mode !== 'game') return; var f = d.fin ? function () { ecranFin(d.fin); } : null; var g = function () { if (f) f(); if (SC()) SC().bilan(d); }; if (d.outro) talk(d.outro, d.n, g, d.id); else g(); }, SC() ? SC().attente() : 1600); }

  /* ---------- compléments : jauge du bandeau, choix, reprise, fin, police, succès ---------- */
  function creer(tag, id, cls, parent) { var e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; parent.appendChild(e); return e; }
  var jauge = creer('div', 'ban-j', 'ban-j', $('banner')); jauge.hidden = true; jauge.innerHTML = '<small></small><i><span></span></i>';
  function jaugeBandeau(stt) {
    var a = stt && st.story.active, j = a && a.j; jauge.hidden = !j; if (!j) return;
    jauge.firstChild.textContent = j.n; var b = jauge.querySelector('span'), v = Math.max(0, Math.min(1, j.v)); b.style.width = Math.round(v * 100) + '%';
    jauge.classList.toggle('mal', !!j.mal || ((j.n !== 'Grappin' && j.n !== 'Mise au point') && v < 0.35));
  }
  /* Choix entre deux camps (rouvert tant qu'il n'est pas fait, y compris après un rechargement). */
  function choixCamp() {
    var a = st.story.active, s = X.stepsOf(X.SM[a.id], a)[a.i]; if (!s || s.k !== 'choix' || talkQ.length) return;
    openDlg('<h2>À toi de choisir</h2><p>' + esc(s.q) + '</p><div class="appr">' + s.options.map(function (o) { return '<button class="card appr-b camp-' + o.id + '" data-choix="' + o.id + '"><b>' + esc(o.n) + '</b><p class="muted small">' + esc(o.d) + '</p></button>'; }).join('') + '</div><p class="muted small">Ce choix décide de la fin. L’autre chemin s’ouvrira ensuite.</p>', true);
    $('dlg').classList.add('lock');
    $('dlg-card').querySelectorAll('[data-choix]').forEach(function (b) { b.onclick = function () { S.play('click'); closeDlg(); fail(act('storyChoice', { id: b.getAttribute('data-choix') })); }; });
  }
  /* « Réessayer » : reprend au dernier point de passage, pendant 16 s après un échec. */
  var echecT = 0, bRe = creer('button', 'ban-re', 'btn small', $('banner')); bRe.hidden = true;
  function peutReprendre() { return st && st.rt.echec && !st.story.active && performance.now() < echecT; }
  function reessayer() { if (!peutReprendre()) return; S.play('click'); echecT = 0; $('big').hidden = true; fail(act('storyRetry', {})); }
  bRe.onclick = reessayer;
  function reprise(bn, stt) {
    var ok = !stt && peutReprendre(); bRe.hidden = !ok; if (!ok) return;
    var m = X.SM[st.rt.echec.id]; bn.hidden = false; bn.classList.add('story'); $('ban-t').textContent = 'Mission ratée'; $('ban-s').textContent = m.n + (st.rt.echec.cp ? ' · reprise au dernier point de passage' : ''); bRe.textContent = 'Réessayer' + (isTouch ? '' : ' (Y)');
  }
  function ecranFin(camp) {
    var F = { lagune: ['La lagune est sauvée', 'Le Bouchon flotte au milieu de la baie : on y danse le samedi. Les commerçants te font des prix, et les mouettes te laissent presque tes frites.', 'Effet durable : +5 % sur toutes tes ventes.'], parpaing: ['Le plus grand parking du monde', 'Quarante mille places, trois voitures, dont la tienne. La mer est derrière, paraît-il. Tu es riche, et tu sais où te garer.', 'Effet durable : le parking te rapporte 3 € par seconde.'] }[camp];
    var n = Object.keys(st.story.flags.fins || {}).length;
    openDlg('<div class="fin fin-' + camp + '"><small>Fin ' + n + ' sur 2</small><h2>' + F[0] + '</h2><p>' + F[1] + '</p><p class="price">' + F[2] + '</p><p class="muted">Jour ' + st.day + ' · réputation ' + st.level + ' · fortune ' + fmt(X.netWorth(st)) + ' · progression ' + X.completion(st) + ' %</p><p class="muted small">' + (n < 2 ? 'La ville reste ouverte, et l’autre chemin de l’acte V est maintenant jouable.' : 'Tu as vu les deux fins. La ville, elle, continue.') + '</p></div><div class="row"><button class="btn big" id="fin-ok">Continuer</button></div>', true);
    $('fin-ok').onclick = function () { S.play('click'); closeDlg(); };
  }
  /* Niveau d'alerte en toutes lettres, sous la mini-carte. */
  var alerteEl = creer('div', 'alerte', 'alerte', document.querySelector('.hud-tr')); alerteEl.hidden = true;
  var alerteN = 0;
  function alertePolice(n) {
    alerteEl.hidden = !n; document.body.classList.toggle('recherche', n > 0); if (!n) { alerteN = 0; return; }
    var p = A.policeInfo(st), t = p.arret > 0.05 ? 'Bouge, vite !' : p.vu ? 'En vue' : 'Caché · ' + Math.ceil(p.reste) + ' s';
    alerteEl.className = 'alerte' + (p.arret > 0.05 ? ' pris' : p.vu ? ' vu' : ''); alerteEl.innerHTML = '<b>' + esc(p.nom) + '</b><span>' + t + '</span><i><s style="width:' + Math.round((p.arret > 0.05 ? p.arret : p.vu ? 0 : p.prog) * 100) + '%"></s></i>';
    if (n > alerteN && n > 1 && st.tuto.done && !(st.vie.debut && n > 2)) toast('Alerte ' + n + ' · ' + p.desc, 'bad', 3500); alerteN = n;
  }
  /* Compteur, radio et invite passent sous le bandeau, quelle que soit sa hauteur (téléphone en portrait). */
  var hudBas = -1;
  function placerHud() { var b = $('banner'), y = b.hidden ? 0 : b.offsetTop + b.offsetHeight; if (y !== hudBas) { hudBas = y; $('hud').style.setProperty('--banb', y + 'px'); } }
  /* Vue 2D : repère de la rencontre (la 3D a ses propres repères). */
  var pin2 = creer('div', 'pin2', 'pin2', $('hud')); pin2.hidden = true;
  function epingle2D() {
    var r = st.rt.renc; if (!r || en3D() || fOpen || anyOverlay()) { pin2.hidden = true; return; }
    var p = R.toScreen(r.x, r.y), m = 30, W = innerWidth, H = innerHeight; pin2.hidden = false; pin2.textContent = r.e ? '!' : '?';
    pin2.style.transform = 'translate(' + Math.round(Math.max(m, Math.min(W - m, p.x))) + 'px,' + Math.round(Math.max(m, Math.min(H - m, p.y - 26))) + 'px)';
  }
  /* Succès débloqué : carte qui glisse, sans arrêter le jeu. */
  var sucEl = creer('div', 'suc-pop', 'suc-pop', document.body), sucT = null; sucEl.hidden = true;
  function succesPop(d) {
    sucEl.innerHTML = '<i>' + COUPE + '</i><div><small>Succès ' + d.fait + '/' + d.total + '</small><b>' + esc(d.n) + '</b><span>' + esc(d.d) + ' +500 €</span></div>';
    sucEl.hidden = false; document.body.classList.add('avec-suc'); sucEl.classList.remove('go'); void sucEl.offsetWidth; sucEl.classList.add('go'); clearTimeout(sucT); sucT = setTimeout(function () { sucEl.hidden = true; document.body.classList.remove('avec-suc'); }, 4600);
  }
  var COUPE = '<svg viewBox="0 0 24 24"><path d="M7 3h10v2h3v3a4 4 0 0 1-3.6 4A5 5 0 0 1 13 15.6V18h3v3H8v-3h3v-2.4A5 5 0 0 1 7.6 12 4 4 0 0 1 4 8V5h3z" fill="currentColor"/></svg>';
  (function () { var o = $('ph-tabs').querySelector('[data-tab="contrats"]'), b = document.createElement('button'); b.setAttribute('data-tab', 'succes'); b.textContent = 'Succès'; $('ph-tabs').insertBefore(b, o); })();
  function tabSucces() {
    var L = BetonVie, pc = X.completion(st), h = section('Progression', '<div class="card prog"><div class="prog-n"><b>' + pc + ' %</b><small>de Port-Lagune</small></div><div class="prog-l">' + X.progression(st).map(function (l) { return '<div><span>' + l[0] + '</span><div class="pbar"><i style="width:' + Math.round(Math.min(1, l[1] / l[2]) * 100) + '%"></i></div><em>' + l[1] + '/' + l[2] + '</em></div>'; }).join('') + '</div></div>');
    h += section('Succès <small class="muted">' + L.nbSucces(st) + '/' + L.SUCCES.length + '</small>', '<div class="suc-g">' + L.SUCCES.map(function (s) {
      var ok = st.vie.succes[s.id], v = s.v(st), sec = s.s && !ok; return '<div class="suc' + (ok ? ' ok' : '') + '"><i>' + COUPE + '</i><div><b>' + esc(sec ? 'Succès secret' : s.n) + '</b><small>' + esc(sec ? 'À découvrir en jouant.' : s.d) + '</small>' + (ok ? '<small class="ok">Jour ' + ok + '</small>' : v[1] > 1 && !sec ? '<div class="pbar"><i style="width:' + Math.round(v[0] / v[1] * 100) + '%"></i></div><small>' + (v[1] >= 1e6 ? fmt(v[0]) + ' / ' + fmt(v[1]) : v[0] + '/' + v[1]) + '</small>' : '') + '</div></div>';
    }).join('') + '</div>');
    return h;
  }
  function scoreTxt(ac, v) { return String(v).replace('.', ',') + ' ' + (ac.unite || 's'); }
  function openStory(id) {
    var m = X.SM[id], s2 = X.storyState(st, id), ch = X.CAST[m.who], html = '';
    html += '<div class="talk"><canvas data-face="' + m.who + '" width="160" height="160"></canvas><div><small>' + esc(X.ACTS[m.act]) + '</small><b>' + esc(m.n) + '</b><p class="muted">' + esc(ch.n) + ' · ' + (m.heist ? 'Casse' : m.prep ? 'Préparation' : 'Mission') + ' · réputation ' + m.lvl + '</p></div></div>';
    html += '<p>' + esc(m.intro[0][1]) + '</p>';
    if (m.approaches) {
      html += '<div class="appr">' + Object.keys(m.approaches).map(function (k) { var ap = m.approaches[k]; return '<button class="card appr-b" data-app="' + k + '"><b>' + esc(ap.n) + '</b><p class="muted small">' + esc(ap.d) + '</p><span class="price">' + fmt(ap.reward) + '</span></button>'; }).join('') + '</div>';
    } else if (m.reward) html += '<p class="price">' + fmt(m.reward) + ' <small>argent sale</small></p>';
    var why = s2 === 'level' ? 'Réputation ' + m.lvl + ' requise' : s2 === 'locked' ? 'Termine d\u2019abord : ' + m.req.filter(function (r) { return st.story.done.indexOf(r) < 0; }).map(function (r) { return X.SM[r].n; }).join(', ') : s2 === 'done' ? 'Déjà réussie' : st.story.active ? 'Une mission est déjà en cours' : '';
    if (why) html += '<p class="warn">' + esc(why) + '</p>';
    html += '<div class="row"><button class="btn ghost" id="sm-close">Plus tard</button>' + (garageLa() ? '<button class="btn ghost" id="sm-gar">Garage</button>' : '') + (m.approaches ? '' : '<button class="btn" id="sm-go"' + (why ? ' disabled' : '') + '>Lancer</button>') + '</div>';
    openDlg(html, true);
    portrait($('dlg-card').querySelector('canvas'), m.who);
    $('sm-close').onclick = closeDlg; if ($('sm-gar')) $('sm-gar').onclick = function () { S.play('click'); openCustoms(); };
    var go = function (app) { var r = act('storyStart', { id: id, app: app }); if (fail(r)) return; closeDlg(); };
    if ($('sm-go')) $('sm-go').onclick = function () { go(null); };
    $('dlg-card').querySelectorAll('[data-app]').forEach(function (b) { b.disabled = !!why; b.onclick = function () { go(b.getAttribute('data-app')); }; });
  }
  function medalTxt(m) { return m === 'or' ? '<span class="medal or">OR</span>' : m === 'argent' ? '<span class="medal ag">ARGENT</span>' : m === 'bronze' ? '<span class="medal br">BRONZE</span>' : ''; }
  function openActivity(id) {
    var ac = X.AM[id], html = '<h2>' + esc(ac.n) + '</h2><p>' + esc(ac.d) + '</p>';
    if (ac.k === 'course') {
      var md = X.medals(ac), best = st.side.best[id];
      html += '<p class="muted">Temps à battre : or ' + md.or.toFixed(1).replace('.', ',') + ' s · argent ' + md.argent.toFixed(1).replace('.', ',') + ' s · bronze ' + md.bronze.toFixed(1).replace('.', ',') + ' s</p>';
      html += '<p>' + (best ? 'Ton record : <b>' + String(best).replace('.', ',') + ' s</b> ' + medalTxt(st.side.medals[id]) : 'Pas encore de record.') + '</p>';
      html += '<p class="muted small">' + (ac.boat ? 'Il faut être à bord d\u2019un bateau (pontons ⚓).' : 'Il faut être au volant. Deux pilotes rivaux prennent le départ.') + '</p>';
    } else if (ac.k === 'taxi') html += '<p class="muted small">Au volant d\u2019une voiture. Courses réalisées : ' + st.side.taxi + '.</p>';
    else if (ac.k !== 'coursier') {
      var rec = st.side.best[id];
      if (ac.paliers) html += '<p class="muted">Médailles : bronze ' + ac.paliers[0] + ' · argent ' + ac.paliers[1] + ' · or ' + ac.paliers[2] + ' ' + ac.unite + '</p>'; else html += '<p class="muted">Médailles selon la longueur de la tournée, tirée au départ.</p>';
      html += '<p>' + (rec ? 'Ton record : <b>' + scoreTxt(ac, rec) + '</b> ' + medalTxt(st.side.medals[id]) : 'Pas encore de record.') + '</p>';
      if (ac.k === 'radars') html += '<p class="muted small">Il faut être au volant. Les radars restent actifs en permanence : bronze ' + BetonVie.SEUILS.join(', argent ').replace(/, argent (\d+)$/, ', or $1') + ' km/h.</p>';
      else html += '<p class="muted small">' + (ac.k === 'ambulance' || ac.k === 'remorquage' ? 'Le véhicule est prêté.' : 'Ton véhicule, ou un véhicule prêté si tu es à pied.') + '</p>';
    }
    else html += '<p class="muted small">À pied, en moto ou en voiture. Pizzas livrées : ' + st.side.pizzas + '.</p>';
    html += '<div class="row"><button class="btn ghost" id="ac-close">Fermer</button><button class="btn" id="ac-go">Démarrer</button></div>';
    openDlg(html, true);
    $('ac-close').onclick = closeDlg;
    $('ac-go').onclick = function () { var r = act('jobStart', { id: id }); if (fail(r)) return; closeDlg(); };
  }
  function openCustoms() {
    var c = st.rt.playerCar; if (!c || !st.player.car) return;
    var cm = c.cm || {}, html = '<h2>Ribaud Customs</h2><p class="muted">' + esc(V.CARS[c.type].n) + ' · ' + fmt(E.totalMoney(st)) + ' disponibles</p>';
    html += '<h3 class="sub">Peinture</h3><div class="paints">' + X.PAINTS.map(function (p) {
      var lock = (p.gold && !st.story.flags.gold) || (p.lvl && st.level < p.lvl);
      return '<button class="paint' + (c.col === p.col ? ' on' : '') + '" data-paint="' + p.id + '"' + (lock ? ' disabled' : '') + ' title="' + esc(p.n) + '"><i style="background:' + p.col + '"></i><small>' + (lock ? 'Verrouillé' : fmt(p.price)) + '</small></button>';
    }).join('') + '</div>';
    html += '<h3 class="sub">Préparation</h3>' + Object.keys(X.UPGRADES).map(function (k) {
      var u = X.UPGRADES[k], lv = cm[k] || 0, cost = X.upgradeCost(st, k);
      var pips = ''; for (var i = 0; i < u.costs.length; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      return '<div class="prop"><div><b>' + esc(u.n) + ' <span class="pips">' + pips + '</span></b><small>' + esc(u.d) + '</small></div><div class="pr">' + (cost == null ? '<span class="ok">Max</span>' : '<button class="btn small" data-up="' + k + '">' + fmt(cost) + '</button>') + '</div></div>';
    }).join('');
    html += '<div class="row"><button class="btn ghost" id="cu-close">Fermer</button><button class="btn ghost" id="cu-fix"' + (c.hp >= c.maxhp ? ' disabled' : '') + '>Réparer</button><button class="btn" id="cu-store">Ranger</button></div>';
    openDlg(html, true);
    var card = $('dlg-card');
    card.querySelectorAll('[data-paint]').forEach(function (b) { b.onclick = function () { if (!fail(act('paint', { id: b.getAttribute('data-paint') }))) setTimeout(openCustoms, session.kind === 'guest' ? 250 : 0); }; });
    card.querySelectorAll('[data-up]').forEach(function (b) { b.onclick = function () { if (!fail(act('carUp', { k: b.getAttribute('data-up') }))) setTimeout(openCustoms, session.kind === 'guest' ? 250 : 0); }; });
    $('cu-close').onclick = closeDlg;
    $('cu-fix').onclick = function () { var r = act('carFix'); if (!fail(r)) { toast('Comme neuve !', 'good'); setTimeout(openCustoms, 100); } };
    $('cu-store').onclick = function () { if (!fail(act('garageStore'))) closeDlg(); };
  }

  /* --- onglet Histoire --- */
  function tabStory() {
    var h = '', a = st.story.active;
    if (a) {
      var m = X.SM[a.id], t = X.storyText(st);
      h += section('En cours', '<div class="card hot story-card"><canvas data-face="' + m.who + '" width="96" height="96"></canvas><div><b>' + esc(m.n) + '</b><p>' + esc(t ? t.text : '') + '</p><button class="btn small ghost" data-act="storyabort">Abandonner</button></div></div>');
    }
    var nx = X.nextStory(st);
    X.ACTS.forEach(function (an, i) {
      var camp = st.story.flags.camp, list = X.STORY.filter(function (m) { return m.act === i && (!m.camp || m.camp === camp || st.story.flags.fin); }), done = list.filter(function (m) { return st.story.done.indexOf(m.id) >= 0; }).length;
      h += section(esc(an) + ' <small class="muted">' + done + '/' + list.length + '</small>', list.map(function (m) {
        var s2 = X.storyState(st, m.id), ch = X.CAST[m.who];
        var badge = s2 === 'done' ? '<span class="ok">Réussie</span>' : s2 === 'active' ? '<span class="tag">En cours</span>' : s2 === 'level' ? '<small class="warn">Réputation ' + m.lvl + '</small>' : s2 === 'locked' ? '<small class="muted">Verrouillée</small>' : '';
        var btns = s2 === 'available' ? '<button class="btn small ghost" data-act="storygps" data-arg="' + m.id + '">GPS</button><button class="btn small" data-act="story" data-arg="' + m.id + '">Voir</button>' : '';
        if (s2 === 'available' && !V.ici(m)) { badge = '<small class="muted">À ' + esc(BetonRegions.fiche(m.region || BetonRegions.DEFAUT).n) + '</small>'; btns = '<button class="btn small ghost" data-act="storygps" data-arg="' + m.id + '">GPS</button>'; }
        return '<div class="prop story-row ' + s2 + (nx && nx.id === m.id ? ' next' : '') + '"><div class="sr-l"><canvas data-face="' + m.who + '" width="64" height="64"></canvas><div><b>' + esc(m.n) + '</b><small>' + esc(ch.n) + (m.heist ? ' · CASSE' : m.prep ? ' · préparation' : '') + '</small></div></div><div class="pr">' + badge + btns + '</div></div>';
      }).join(''));
    });
    h += section('Les personnages', '<div class="cast">' + Object.keys(X.CAST).filter(function (k) { return k !== 'toi'; }).map(function (k) { return '<div class="cast-i"><canvas data-face="' + k + '" width="96" height="96"></canvas><b>' + esc(X.CAST[k].n) + '</b></div>'; }).join('') + '</div>');
    return h;
  }
  /* --- onglet Activités --- */
  function tabActivities() {
    var h = '';
    if (st.job) { var jt = X.jobText(st); h += section('En cours', '<div class="card hot"><b>' + esc(jt.title) + '</b><p>' + esc(jt.text) + '</p><button class="btn small ghost" data-act="jobabort">Arrêter</button></div>'); }
    h += section('Courses, petits boulots', X.activites().map(function (ac) {
      var lock = st.level < ac.lvl, best = st.side.best[ac.id];
      return '<div class="prop"><div><b>' + esc(ac.n) + ' ' + medalTxt(st.side.medals[ac.id]) + '</b><small>' + esc(ac.d) + '</small>' + (best ? '<small>Record : ' + scoreTxt(ac, best) + '</small>' : '') + (lock ? '<small class="warn">Réputation ' + ac.lvl + '</small>' : '') + '</div><div class="pr"><button class="btn small ghost" data-act="jobgps" data-arg="' + ac.id + '">GPS</button><button class="btn small" data-act="job" data-arg="' + ac.id + '"' + (lock || st.job ? ' disabled' : '') + '>Voir</button></div></div>';
    }).join(''));
    if (V.a('radars')) h += section('Radars <small class="muted">bronze ' + BetonVie.SEUILS[0] + ' · argent ' + BetonVie.SEUILS[1] + ' · or ' + BetonVie.SEUILS[2] + ' km/h</small>', BetonVie.RADARS.map(function (r) {
      var v = st.vie.radars[r.i]; return '<div class="prop"><div><b>' + esc(r.n) + ' ' + medalTxt(BetonVie.medailleRadar(v || 0)) + '</b><small>' + (v ? 'Record : ' + v + ' km/h' : 'Jamais flashé') + '</small></div><div class="pr"><button class="btn small ghost" data-act="radargps" data-arg="' + r.i + '">GPS</button></div></div>';
    }).join(''));
    if (V.a('large') && st.large) {
      var PL = BetonLarge.PALIERS; h += section('Tremplins <small class="muted">bronze ' + PL[0] + ' m · argent ' + PL[1] + ' m · or ' + PL[2] + ' m</small>', BetonLarge.RAMPES.map(function (r) {
        var v = st.large.sauts[r.id] || 0; return '<div class="prop"><div><b>' + esc(r.n) + ' ' + medalTxt([null, 'bronze', 'argent', 'or'][BetonLarge.medSaut(v)]) + '</b><small>' + (v ? 'Record : ' + BetonLarge.txtM(v) : 'Jamais sauté') + '</small></div><div class="pr"><button class="btn small ghost" data-act="rampegps" data-arg="' + r.i + '">GPS</button></div></div>';
      }).join(''));
      h += section('Île Bigorne', '<div class="card"><b>' + st.large.obj.length + '/5 bigornes d’or</b><small class="muted"> · ' + (st.large.martinet ? 'Martinet débloqué' : 'Martinet : réussis « Baptême de l’air » ou l’argent aux anneaux') + '</small></div>');
    }
    var nr = st.vie.n.renc || 0; if (V.a('rencontres')) h += section('Rencontres de rue', '<div class="card"><b>' + nr + ' coup' + (nr > 1 ? 's' : '') + ' de main</b><p class="muted small">Voleurs, touristes perdus, ballons envolés… Quand la rue a besoin de toi, un bandeau violet apparaît. Rien d’obligatoire.</p></div>');
    var g = st.side.gold.length;
    if (V.a('billets')) h += section('Billets dorés', '<div class="card"><b>' + g + ' / 24 trouvés</b><div class="pbar"><i style="width:' + Math.round(g / 24 * 100) + '%"></i></div><p class="muted small">Des billets dorés sont cachés dans les recoins de la ville (trottoirs, parcs, quais). +500 € chacun, et une récompense secrète pour la collection complète.</p></div>');
    h += section('Radio', '<div class="row wrap">' + S.STATIONS.map(function (s2, i) { var on = S.radioInfo() && S.radioInfo().st.id === s2.id; return '<button class="btn small ' + (on ? '' : 'ghost') + '" data-act="radio" data-arg="' + i + '">' + esc(s2.n) + '</button>'; }).join('') + '<button class="btn small ghost" data-act="radio" data-arg="-1">Couper</button></div><p class="muted small">La radio joue en voiture. Touche R (PC) ou le bandeau radio pour changer de station.</p>');
    return h;
  }
  /* --- onglet Empire --- */
  function tabEmpire() {
    var h = '', tu = st.turf, owned = 0, d;
    for (d in tu.d) if (tu.d[d].g === 'joueur') owned++;
    h += section('Bilan', '<div class="money-big"><div><i>Fortune nette</i><b>' + fmt(X.netWorth(st)) + '</b></div><div><i>Progression</i><b>' + X.completion(st) + ' %</b></div><div><i>Salaires</i><b>' + fmt(X.payroll(st)) + '/min</b></div><div><i>Racket</i><b>' + fmt(owned * 4 * 60) + '/min</b></div></div>');
    // territoires
    var trows = Object.keys(tu.d).filter(function (dn) { return V.DISTRICTS[dn]; }).map(function (dn) {
      var o = tu.d[dn], gg = X.GANGS[o.g];
      return '<div class="prop' + (o.g === 'joueur' ? ' own' : '') + '"><div><b><i class="gdot" style="background:' + gg.col + '"></i>' + esc(V.DISTRICTS[dn].n) + '</b><small>Contrôlé par : ' + esc(gg.n) + (o.g === 'joueur' ? ' · +10 % de ventes · 4 €/s' : '') + '</small></div><div class="pr">' + (o.g === 'joueur' ? '<span class="ok">À toi</span>' : '<button class="btn small" data-act="turf" data-arg="' + dn + '"' + (X.turfOpen(st) && !tu.war && V.a('territoires') ? '' : ' disabled') + '>Attaquer</button>') + '</div></div>';
    }).join('');
    h += section('Territoires', (X.turfOpen(st) ? '' : '<p class="warn small">Débloqué après « La Guerre des Docks » (acte II) ou à la réputation 9.</p>') + '<button class="btn small ghost" data-act="turfmap">Voir sur la carte</button>' + trows);
    // personnel
    var prow = Object.keys(st.props).map(function (pid) {
      var p = st.props[pid], t = E.PTYPES[p.type], def = V.propDef(pid), o = st.staff[pid] || {};
      var chips = Object.keys(X.STAFF).filter(function (k) { return (X.STAFF[k].grid && t.grid) || (X.STAFF[k].facade && t.facade); }).map(function (k) {
        var S2 = X.STAFF[k]; return o[k] ? '<button class="chip on" data-act="fire" data-arg="' + pid + ':' + k + '" title="Renvoyer">' + esc(S2.n) + ' <em>' + S2.pay + ' €/min</em> ✕</button>' : '<button class="chip" data-act="hire" data-arg="' + pid + ':' + k + '" title="' + esc(S2.d) + '">+ ' + esc(S2.n) + ' <em>' + fmt(S2.pay * 8) + '</em></button>';
      }).join('');
      var fu = X.facadeUpCost(st, pid);
      return '<div class="card"><b>' + esc(def ? def.name : 'Bien d’une autre région') + '</b> <small class="muted">' + esc(t.n) + (t.facade ? ' · niveau ' + (p.lv || 1) + ' · ' + (t.facade * X.facadeMul(st, pid)).toFixed(0) + ' €/s' : '') + '</small><div class="chips" style="margin-top:8px">' + chips + '</div>' + (fu != null ? '<div class="row" style="margin-top:8px"><span class="muted small">Rénover la façade (blanchit plus vite)</span><button class="btn small" data-act="facadeup" data-arg="' + pid + '">' + fmt(fu) + '</button></div>' : '') + '</div>';
    }).join('');
    h += section('Personnel & façades', prow || '<p class="muted">Achète des propriétés pour embaucher (Gérant, Guetteur, Livreur, Vigile, Comptable).</p>');
    // villa
    var home = X.hasHome(st);
    h += section('Villa · prestige ' + st.decor.prestige, '<p class="muted small">Le prestige fait grimper tes prix de vente (jusqu\u2019à +15 %).' + (home ? '' : ' <b class="warn">Achète d\u2019abord une maison ou une villa.</b>') + '</p>' + X.DECOR.map(function (dd) {
      var has = st.decor.items.indexOf(dd.id) >= 0;
      return '<div class="prop' + (has ? ' own' : '') + '"><div><b>' + esc(dd.n) + '</b><small>+' + dd.pr + ' prestige</small></div><div class="pr">' + (has ? '<span class="ok">Installé</span>' : '<span class="price">' + fmt(dd.price) + '</span><button class="btn small" data-act="decor" data-arg="' + dd.id + '"' + (home ? '' : ' disabled') + '>Acheter</button>') + '</div></div>';
    }).join(''));
    // bourse
    var b = st.bourse;
    h += section('Bourse de Port-Lagune · portefeuille ' + fmt(X.portfolio(st)), (b.news ? '<div class="card hot"><b>Flash</b><p>' + esc(b.news.t) + '</p></div>' : '') + X.SYMS.map(function (y) {
      var hst = b.h[y.s], prev = hst.length > 6 ? hst[hst.length - 7] : hst[0], tr = b.p[y.s] - prev, own = b.own[y.s];
      return '<div class="mk stock"><b class="sym">' + y.s + '</b><div class="mk-n"><b>' + esc(y.n) + '</b><small>' + (own ? own + ' actions · PRU ' + fmt(b.avg[y.s]) : 'Aucune action') + '</small></div><canvas data-stock="' + y.s + '" width="140" height="44" class="spark"></canvas><div class="mk-p"><b>' + fmt(b.p[y.s]) + '</b><small class="' + (tr >= 0 ? 'up' : 'down') + '">' + (tr >= 0 ? '▲' : '▼') + ' ' + Math.abs(tr / (prev || 1) * 100).toFixed(1).replace('.', ',') + ' %</small><span class="bs"><button class="btn small" data-act="stock" data-arg="' + y.s + ':10">+10</button><button class="btn small ghost" data-act="stock" data-arg="' + y.s + ':-' + (own || 0) + '"' + (own ? '' : ' disabled') + '>Vendre</button></span></div></div>';
    }).join('') + '<p class="muted small">Achat/vente en argent propre (frais 1 %), ' + fmt(X.BOURSE.plafond) + ' au plus par entreprise. Les cours réagissent aux actus… et à tes casses. Un cours bas peut encore baisser : ne mise pas tout.</p>');
    return h;
  }
  /* --- onglet Garage --- */
  function tabGarage() {
    var h = '', c = st.player.car && st.rt.playerCar;
    h += section('Ribaud Customs', '<p class="muted">' + (X.customsOpen(st) ? 'Va au Garage clandestin du port avec une voiture : peinture, moteur, pneus, blindage, nitro, bandes de course.' : 'Débloqué en aidant Tonton Ribaud (acte I) ou à la réputation 4.') + '</p>' + (c ? '<div class="row wrap"><span>Au volant : <b>' + esc(V.CARS[c.type].n) + '</b></span><button class="btn small" data-act="gstore">Ranger ce véhicule</button></div>' : ''));
    var cars = st.garage.cars;
    h += section('Mes véhicules (' + cars.length + '/6)', cars.length ? cars.map(function (g, i) {
      var cm = g.cm || {}, mods = ['eng', 'grip', 'arm'].map(function (k) { return cm[k] ? X.UPGRADES[k].n + ' ' + cm[k] : ''; }).filter(Boolean).concat(cm.nitro ? ['Nitro'] : []).join(' · ');
      return '<div class="prop"><div><b><i class="gdot" style="background:' + g.col + '"></i>' + esc(V.CARS[g.type].n) + '</b><small>' + (mods || 'Série') + '</small></div><div class="pr"><button class="btn small" data-act="gcall" data-arg="' + i + '">Livrer ici</button><button class="btn small ghost" data-act="gsell" data-arg="' + i + '">Vendre</button></div></div>';
    }).join('') : '<p class="muted">Garage vide. Range une voiture préparée pour la retrouver où tu veux.</p>');
    return h;
  }

  /* --- défense des descentes --- */
  var tdSel = { k: 'confettis', i: null, x: null, y: null, h: null }, tdLay = null;
  function openTD() {
    if (!st || !st.raid || !st.raid.td) return;
    $('td').hidden = false; buildTDTools(); drawTDView();
  }
  function closeTD() { if (!$('td').hidden && U3) U3.fermer(); $('td').hidden = true; tdSel.h = null; }
  function buildTDTools() {
    var nav = $('td-tools'); nav.innerHTML = '';
    Object.keys(X.TOWERS).forEach(function (k) {
      var T2 = X.TOWERS[k], b = document.createElement('button');
      b.className = 'tdtool' + (tdSel.k === k ? ' sel' : ''); b.dataset.k = k;
      b.innerHTML = '<i style="background:' + T2.col + '"></i><b>' + esc(T2.n) + '</b><small>' + esc(T2.d) + '</small><em>' + T2.cost + '</em>';
      b.onclick = function () { tdSel.k = k; tdSel.i = null; S.play('click'); Array.prototype.forEach.call(nav.children, function (x) { x.classList.toggle('sel', x.dataset.k === k); }); };
      nav.appendChild(b);
    });
  }
  function drawTDView() {
    var cv = $('td-canvas'), td = st && st.raid && st.raid.td;
    if (!td) { closeTD(); return; }
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (!(U3 && U3.actif()) && (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr))) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    tdLay = R.drawTD(cv, st, st.t, tdSel); if (tdLay) tdLay.dpr = dpr;
    var info = 'Vague ' + Math.min(X.WAVES.length, td.wave + 1) + '/' + X.WAVES.length + ' · ' + td.lives + ' ♥ · matos ' + td.cash + (td.free ? ' · vigile gratuit ×' + td.free : '') + (td.phase === 'build' ? ' · arrivée dans ' + Math.ceil(td.bt) + ' s' : ' · ' + (td.en.length + td.q.length) + ' flics');
    if ($('td-stats').textContent !== info) $('td-stats').textContent = info;
    $('td-wave').disabled = td.phase !== 'build';
  }
  /* Mêmes gestes que dans l'usine : un doigt ou un clic pose, deux doigts ou la molette zooment. */
  (function () {
    var cv = $('td-canvas'), g = { pts: {}, pinch: null, id: null }; function lo(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function ca(l) { return tdLay && tdLay.cellule ? tdLay.cellule(l.x, l.y) : null; } function v3() { return U3 && U3.vueTD(); }
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); S.unlock(); var l = g.pts[e.pointerId] = lo(e); tdSel.clavier = false; if (Object.keys(g.pts).length === 2) { g.pinch = pince(g.pts); g.id = null; tdSel.h = null; return; } try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ } g.id = e.pointerId; g.x = g.lx = l.x; g.y = g.ly = l.y; g.pan = e.button > 0; g.bouge = false; if (e.pointerType !== 'mouse') tdSel.h = ca(l); });
    cv.addEventListener('pointermove', function (e) {
      var l = lo(e), v = v3(); if (g.pts[e.pointerId]) g.pts[e.pointerId] = l;
      if (g.pinch) { if (Object.keys(g.pts).length > 1 && v) { var q = pince(g.pts); P3.glisser(v, g.pinch.x, g.pinch.y, q.x, q.y); P3.zoomer(v, q.d / g.pinch.d, q.x, q.y); g.pinch = q; } return; }
      if (e.pointerType === 'mouse' || g.id === e.pointerId) tdSel.h = ca(l); if (g.id !== e.pointerId) return; if (Math.hypot(l.x - g.x, l.y - g.y) > 8) g.bouge = true;
      if (g.bouge && v && e.pointerType === 'mouse') P3.glisser(v, g.lx, g.ly, l.x, l.y); g.lx = l.x; g.ly = l.y;
    });
    function fin(e) { delete g.pts[e.pointerId]; if (g.pinch) { if (Object.keys(g.pts).length < 2) g.pinch = null; return; } if (g.id !== e.pointerId) return; g.id = null; var c = ca(lo(e)), souris = e.pointerType === 'mouse'; if (!souris) tdSel.h = null; if (e.type === 'pointerup' && c && !g.pan && !(souris && g.bouge)) toucherTD(c.x, c.y); }
    cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin); cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') tdSel.h = null; });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); var l = lo(e), v = v3(); if (v) P3.zoomer(v, e.deltaY < 0 ? 1.12 : 0.89, l.x, l.y); }, { passive: false });
  })();
  $('td-cam').onclick = function () { var v = U3 && U3.vueTD(); if (v) { U3.tourner(v, 1); S.play('click'); } };
  /* Clavier : 1 à 4 défense, flèches et Entrée pour poser, Espace envoie la vague, V tourne la vue, Échap ferme. */
  function toucheTD(k) {
    var v = U3 && U3.vueTD(), n = +k; if (n >= 1 && n <= 4) { var b = $('td-tools').children[n - 1]; if (b) b.click(); return true; }
    if (FLECHES[k] != null) { tdSel.h = deplacerCurseur(k, v, tdSel.h, X.TDW, X.TDH); return true; }
    if (k === 'enter') { if (tdSel.h) toucherTD(tdSel.h.x, tdSel.h.y); return true; }
    if (k === ' ') { if (!$('td-wave').disabled) $('td-wave').click(); return true; }
    if (k === 'v') { $('td-cam').click(); return true; }
    if (k === 'escape') { closeTD(); return true; }
    return false;
  }
  function toucherTD(x, y) {
    var td = st && st.raid && st.raid.td; if (!td) return;
    if (x < 0 || y < 0 || x >= X.TDW || y >= X.TDH) return;
    var idx = -1; td.tw.forEach(function (t2, i) { if (t2[0] === x && t2[1] === y) idx = i; });
    if (idx >= 0 && tdSel.i !== idx) { tdSel.i = idx; S.play('click'); toast(X.TOWERS[td.tw[idx][2]].n + (td.tw[idx][3] > 1 ? ' (amélioré)' : ' · touche encore pour améliorer (' + Math.round(X.TOWERS[td.tw[idx][2]].cost * 0.8) + ')'), 'info', 1800); return; }
    var res = act('tdPlace', { x: x, y: y, k: tdSel.k });
    if (!fail(res)) { S.play(res && res.up ? 'buy' : 'place'); tdSel.i = idx >= 0 ? idx : null; }
  }
  $('td-wave').onclick = function () { act('tdWave'); S.play('alert'); };
  $('td-close').onclick = function () { S.play('click'); closeTD(); };

  /* --- radio (bandeau) --- */
  var radioKey = '';
  function updateRadio(force) {
    var ri = S.radioInfo(), el = $('radio'), show = !!(ri && myCar() && !fOpen);
    el.hidden = !show; if (!show) return;
    var key = ri.st.id + '|' + ri.ad;
    if (!force && key === radioKey) return; radioKey = key;
    el.style.borderColor = ri.st.col;
    el.innerHTML = '<b style="color:' + ri.st.col + '">♪ ' + esc(ri.st.n) + '</b><span><i>' + esc(ri.ad) + '</i></span>';
  }

  /* --- contrats --- */
  function tabContracts() {
    var M = st.missions, h = '';
    if (M.active) {
      var a = M.active;
      h += section('En cours', '<div class="card hot"><b>' + esc(A.MTYPES[a.type].n) + ' · ' + esc(a.title) + '</b><p>' + esc(A.missionText(st)) + '</p><button class="btn small ghost" data-act="abandon">Abandonner</button></div>');
    }
    h += section('Offres du moment', M.offers.length ? M.offers.map(function (o, i) {
      return '<div class="card"><div class="tag t-' + o.type + '">' + esc(A.MTYPES[o.type].n) + '</div><b>' + esc(o.title) + '</b><p class="muted">' + esc(A.MTYPES[o.type].d) + '</p><p>' + esc(o.txt) + '</p><div class="row"><span class="price">' + (o.type === 'braquage' ? '≈ ' : '') + fmt(o.reward) + '</span><button class="btn small" data-act="accept" data-arg="' + i + '"' + (M.active ? ' disabled' : '') + '>Accepter</button></div></div>';
    }).join('') : '<p class="muted">Reviens plus tard.</p>');
    h += '<p class="muted small">Nouvelles offres dans ' + Math.max(0, Math.ceil(M.refresh)) + ' s · Contrats réussis : ' + M.done + '</p>';
    return h;
  }

  /* --- business --- */
  function tabBusiness() {
    var h = '', fee = E.expressFee(st);
    h += section('Argent' + (session.kind !== 'solo' ? ' du gang' : ''), '<div class="money-big"><div class="clean"><i>Propre</i><b>' + fmt(st.money.propre) + '</b></div><div class="dirty"><i>Sale</i><b>' + fmt(st.money.sale) + '</b></div></div>' +
      '<p class="muted">Les propriétés s’achètent avec de l’argent <b>propre</b>. Tes usines rapportent de l’argent <b>sale</b> : blanchis-le via des commerces de façade ou en express.</p>' +
      '<div class="row wrap"><span>Blanchiment express (frais ' + Math.round(fee * 100) + ' %) :</span><button class="btn small" data-act="launder" data-arg="0.25">25 %</button><button class="btn small" data-act="launder" data-arg="0.5">50 %</button><button class="btn small" data-act="launder" data-arg="1">Tout</button></div>');
    var rows = '';
    var ailleurs = Object.keys(st.props).filter(function (id) { return !V.propIci(id); }).map(V.propDef).filter(Boolean); // biens possédés dans une autre région
    V.city().places.concat(ailleurs).filter(function (p) { return E.PTYPES[p.type]; }).sort(function (a, b) { return (st.props[b.id] ? 1 : 0) - (st.props[a.id] ? 1 : 0) || E.PTYPES[a.type].price - E.PTYPES[b.type].price; }).forEach(function (p) {
      var t = E.PTYPES[p.type];
      var o = st.props[p.id], gs = t.grid ? E.gridSize(st, p.type) : null;
      var line = '<div class="prop' + (o ? ' own' : '') + '"><div><b>' + esc(p.name) + '</b><small>' + esc(t.n) + ' · ' + esc(V.DISTRICTS[p.d].n) + (V.propIci(p.id) ? '' : ' · ' + esc(BetonRegions.fiche(BetonRegions.regionDuLieu(p.id)).n)) + (t.grid ? ' · grille ' + gs.w + '×' + gs.h : ' · ' + t.facade + ' €/s') + '</small>';
      if (o) line += o.grid ? '<small>Chaleur ' + heatBar(o.heat) + ' · ventes ' + fmt(o.earned || 0) + '</small>' : '<small>Blanchi : ' + fmt(o.earned || 0) + '</small>';
      line += '</div><div class="pr">' + (o ? '<span class="ok">À toi</span>' : '<span class="price">' + fmt(E.propPrice(st, p.id)) + '</span>' + (t.lvl > st.level ? '<small>Réputation ' + t.lvl + '</small>' : '')) + '<button class="btn small ghost" data-act="gps" data-arg="' + p.id + '">GPS</button></div></div>';
      rows += line;
    });
    h += section('Propriétés', '<p class="muted small">Va devant la porte (icône €) pour acheter ou entrer.</p>' + rows);
    return h;
  }

  /* --- marché --- */
  function tabMarket() {
    var h = '', m = st.market;
    if (m.ev) h += '<div class="card hot"><b>Actu</b><p>' + esc(m.ev.text) + '</p></div>';
    var rows = E.sellables().map(function (k) {
      var I = U.ITEMS[k], best = E.bestDistrict(st, k), avg = E.avgPrice(st, k), hist = m.hist[k] || [], prev = hist.length > 5 ? hist[hist.length - 6] : avg, tr = avg - prev;
      return '<div class="mk"><canvas data-item="' + k + '" width="44" height="44"></canvas><div class="mk-n"><b>' + esc(I.n) + '</b><small>Palier ' + I.tier + ' · meilleur : ' + esc(V.DISTRICTS[best.d].n) + '</small></div><canvas data-spark="' + k + '" width="140" height="44" class="spark"></canvas><div class="mk-p"><b>' + fmt(best.p) + '</b><small class="' + (tr >= 0 ? 'up' : 'down') + '">' + (tr >= 0 ? '▲' : '▼') + ' moy. ' + fmt(avg) + '</small></div></div>';
    }).join('');
    h += section('Cours des produits', '<p class="muted small">Chaque quartier a ses goûts. Vendre beaucoup au même endroit fait baisser le prix : le Quai d’expédition vend au prix du quartier de la propriété.</p>' + rows);
    h += section('Matières premières', '<div class="chips">' + U.RAWS.map(function (k) { return '<span class="chip"><canvas data-item="' + k + '" width="40" height="40"></canvas>' + esc(U.ITEMS[k].n) + ' <em>' + E.rawCost(st, k).toFixed(1).replace('.', ',') + ' €</em></span>'; }).join('') + '</div>');
    return h;
  }
  function spark(cv, h) {
    var g = cv.getContext('2d'), w = cv.width, hh = cv.height; g.clearRect(0, 0, w, hh);
    if (h.length < 2) return;
    var mn = Math.min.apply(null, h), mx = Math.max.apply(null, h), rg = Math.max(1, mx - mn);
    g.strokeStyle = h[h.length - 1] >= h[0] ? '#3DFFA2' : '#FF5470'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath();
    h.forEach(function (v, i) { var x = i / (h.length - 1) * (w - 4) + 2, y = hh - 4 - (v - mn) / rg * (hh - 8); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.stroke();
  }

  /* --- recherche (graphe navigable) --- */
  var selNode = null, treePan = { x: 12, y: 28 }, TX = 178, TY = 70;
  function tabResearch() {
    var cur = st.research.cur, h = '<div class="tree-top"><span>Points de compétence : <b>' + st.sp + '</b></span>';
    if (cur) { var n = E.NODE[cur.id]; h += '<span class="rs-cur">En cours : ' + esc(n.n) + ' <i class="pb"><i style="width:' + Math.round(cur.t / n.time * 100) + '%"></i></i></span>'; }
    else h += '<span class="muted">Aucune recherche en cours</span>';
    h += '<span class="muted small">Glisse pour parcourir l’arbre</span></div><div class="tree" id="tree"><div class="tree-in" id="tree-in" style="transform:translate(' + treePan.x + 'px,' + treePan.y + 'px)">';
    var svg = '<svg class="tree-lines" width="' + (7 * TX) + '" height="' + (16 * TY + 40) + '">';
    E.TREE.forEach(function (n) { n.req.forEach(function (r) { var p = E.NODE[r], done = st.research.done.indexOf(r) >= 0; svg += '<path d="M' + (p.x * TX + 150) + ' ' + (p.y * TY + 26) + ' C ' + (p.x * TX + 168) + ' ' + (p.y * TY + 26) + ', ' + (n.x * TX - 18) + ' ' + (n.y * TY + 26) + ', ' + (n.x * TX) + ' ' + (n.y * TY + 26) + '" class="' + (done ? 'done' : '') + '"/>'; }); });
    h += svg + '</svg>';
    var brY = { prod: 0, auto: 6, combat: 8, stealth: 11, nego: 14 };
    for (var b in brY) h += '<div class="br-label br-' + b + '" style="top:' + (brY[b] * TY - 20) + 'px">' + E.BRANCHES[b] + '</div>';
    E.TREE.forEach(function (n) {
      var s = E.nodeState(st, n.id);
      h += '<button class="node ' + s + ' k-' + n.kind + ' br-' + n.br + (selNode === n.id ? ' sel' : '') + '" style="left:' + (n.x * TX) + 'px;top:' + (n.y * TY) + 'px" data-act="node" data-arg="' + n.id + '"><b>' + esc(n.n) + '</b><small>' + (s === 'done' ? 'Acquis' : s === 'running' ? 'En cours…' : n.kind === 'skill' ? n.sp + ' pt' + (n.sp > 1 ? 's' : '') + ' · niv. ' + n.lvl : fmt(n.cost) + ' · niv. ' + n.lvl) + '</small></button>';
    });
    h += '</div></div>';
    if (selNode) {
      var nd = E.NODE[selNode], s2 = E.nodeState(st, selNode);
      h += '<div class="node-info"><div><b>' + esc(nd.n) + '</b> <small>' + E.BRANCHES[nd.br] + ' · ' + (nd.kind === 'skill' ? 'compétence (instantanée)' : 'recherche ' + nd.time + ' s') + ' · réputation ' + nd.lvl + '</small><p>' + esc(nd.d) + '</p>' + (nd.req.length ? '<small class="muted">Requiert : ' + nd.req.map(function (r) { return esc(E.NODE[r].n); }).join(', ') + '</small>' : '') + '</div>';
      h += s2 === 'done' ? '<span class="ok">Acquis</span>' : '<button class="btn small" data-act="research" data-arg="' + selNode + '"' + (s2 === 'available' ? '' : ' disabled') + '>' + (nd.kind === 'skill' ? 'Apprendre (' + nd.sp + ' pt)' : 'Rechercher ' + fmt(nd.cost)) + '</button>';
      h += '</div>';
    } else h += '<div class="node-info muted">Touche un nœud pour voir ce qu’il débloque. Les ronds sont des compétences (points gagnés à chaque niveau), les carrés des recherches (argent + temps).</div>';
    return h;
  }
  function treeScale(tr) { return tr.clientWidth < 600 ? 0.74 : 1; }
  function clampPan(tr) {
    var k = treeScale(tr);
    treePan.x = Math.min(40, Math.max(-((6 * TX + 170) * k - tr.clientWidth + 20), treePan.x));
    treePan.y = Math.min(40, Math.max(-((15 * TY + 70) * k - tr.clientHeight + 20), treePan.y));
  }
  function bindTree() {
    var tr = $('tree'), tin = $('tree-in'); if (!tr) return;
    var drag = null;
    function apply() { clampPan(tr); tin.style.transform = 'translate(' + treePan.x + 'px,' + treePan.y + 'px) scale(' + treeScale(tr) + ')'; }
    tr.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, px: treePan.x, py: treePan.y, moved: false, id: e.pointerId }; });
    tr.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; try { tr.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ } }
      if (drag.moved) { treePan.x = drag.px + dx; treePan.y = drag.py + dy; apply(); }
    });
    var end = function () { if (drag && drag.moved) { tr.__jd = true; setTimeout(function () { tr.__jd = false; }, 80); } drag = null; };
    tr.addEventListener('pointerup', end); tr.addEventListener('pointercancel', end);
    tr.addEventListener('click', function (e) { if (tr.__jd) { e.stopPropagation(); e.preventDefault(); } }, true);
    tr.addEventListener('wheel', function (e) { e.preventDefault(); treePan.x -= e.shiftKey ? e.deltaY : e.deltaX; treePan.y -= e.shiftKey ? 0 : e.deltaY; apply(); }, { passive: false });
    apply();
  }

  /* --- boutique --- */
  function tabShop() {
    var m = E.mods(st), h = '';
    h += section('Équipement', A.SHOP.map(function (it) {
      var why = A.shopAvailable(st, it), price = A.shopPrice(st, it.id);
      return '<div class="prop"><div><b>' + esc(it.n) + '</b><small>' + esc(it.d) + '</small>' + (why ? '<small class="warn">' + esc(why) + '</small>' : '') + '</div><div class="pr"><span class="price">' + fmt(price) + '</span><button class="btn small" data-act="buy" data-arg="' + it.id + '"' + (why ? ' disabled' : '') + '>Acheter</button></div></div>';
    }).join(''));
    h += section('Armes', Object.keys(A.WEAPONS).map(function (w, i) {
      var W2 = A.WEAPONS[w], own = m.weapons[w];
      return '<div class="prop' + (own ? ' own' : '') + '"><div><b>' + (i + 1) + ' · ' + esc(W2.n) + '</b><small>' + (own ? (W2.ammo ? 'Munitions : ' + (st.player.ammo[W2.ammo] || 0) : 'Prête') : 'À débloquer dans l’arbre (branche Combat)') + '</small></div><div class="pr">' + (st.player.weapon === w ? '<span class="ok">En main</span>' : '') + '</div></div>';
    }).join(''));
    return h;
  }

  /* --- options --- */
  function tabOptions() {
    var s = st.stats;
    return section('Réglages', '<div class="row wrap"><button class="btn small ghost" data-act="sound">Son : ' + (OPTS.sound ? 'activé' : 'coupé') + '</button>' + VOLS.map(function (v) { return '<button class="btn small ghost" data-act="vol" data-arg="' + v[0] + '">' + v[2] + ' : ' + Math.round((OPTS[v[0]] == null ? 1 : OPTS[v[0]]) * 100) + ' %</button>'; }).join('') + '<button class="btn small ghost" data-act="shake">Tremblements : ' + (OPTS.shake ? 'oui' : 'non') + '</button><button class="btn small ghost" data-act="guide">Suggestions : ' + (OPTS.guide === false ? 'non' : 'oui') + '</button>' + (G3 ? '<button class="btn small ghost" data-act="vue">Vue : ' + (OPTS.vue === '2d' ? 'de dessus (2D)' : '3D') + '</button><button class="btn small ghost" data-act="camera">Changer de caméra</button><button class="btn small ghost" data-act="gfx">Graphismes : ' + { auto: 'automatiques', bas: 'légers', moyen: 'moyens', haut: 'élevés' }[OPTS.gfx] + '</button><button class="btn small ghost" data-act="sens">Sensibilité caméra : ' + { 0.6: 'douce', 1: 'normale', 1.6: 'vive' }[OPTS.sens] + '</button>' : '') + '<button class="btn small ghost" data-act="save">Sauvegarder</button>' + (session.kind === 'solo' ? '<button class="btn small ghost" data-act="tuto">Revoir le tutoriel</button>' : '') + '</div>') +
      (session.optionsExtra ? session.optionsExtra() : '') +
      section('Statistiques', '<p class="muted">Jour ' + st.day + ' · temps de jeu ' + Math.round(s.play / 60) + ' min · objets fabriqués ' + s.made + ' · ventes ' + s.sold + ' (' + fmt(s.earned) + ') · blanchi ' + fmt(s.laundered) + ' · contrats ' + s.missions + ' · arrestations ' + s.busted + ' · K.O. ' + s.ko + '</p>') +
      section('Commandes', '<p class="muted small">PC : ZQSD / WASD / flèches pour bouger ou conduire · Maj : sprint · Espace : attaque (frein à main en voiture) · souris : regarder (clic pour la capturer) · clic : attaquer · clic droit : viser · V : caméra · E : entrer, voler, acheter · M : carte · Tab : téléphone · T : recherche · 1-6 : armes · X, Ctrl ou deux appuis sur Maj : roulade (invulnérable un instant) · Y : réessayer une mission ratée, blanchir pendant le tutoriel · J, K : répondre à un appel · N, J, K : répondre à une descente de police · Échap : pause et souris libre. Usine : R tourner, X démolir, V tourner la vue, molette pour zoomer, flèches et Entrée pour poser au clavier, clic droit pour reposer l’outil ou déplacer la vue. Plan de défense : 1-4, flèches et Entrée, Espace pour la vague.<br>En voiture : Maj = nitro (si installée), R = radio. En vol : gaz à fond = décoller, Espace = descendre, Maj = monter, E = sauter en parachute. H : histoire · G : activités.<br>Mobile : joystick à gauche, boutons à droite, glisse à droite ou en haut de l’écran pour tourner la caméra, N2O pour la nitro, deux appuis rapides sur Sprint pour une roulade ; dans l’usine, glisse pour tracer des convoyeurs ou placer une machine, deux doigts pour zoomer et déplacer la vue.</p>') +
      section('Autres jeux', '<div class="hub-slot" data-hub></div>') +
      section('Partie', '<div class="row wrap"><button class="btn small ghost" data-act="title">Écran titre</button>' + (session.kind === 'solo' ? '<button class="btn small danger" data-act="reset">Tout effacer</button>' : '') + '</div>');
  }

  /* Vérification : grille maximale remplie de toutes les machines, en marche (?dev=jeu-usine-plein-<type>). */
  function usinePleine(g, type) {
    var t = E.PTYPES[type], gr = U.createGrid(t.w + 6, t.h + 4), M = U.ORDER.filter(function (k) { return U.MACHINES[k].rec; }), x, y, n = 0; g.props.pl1.type = type; g.props.pl1.grid = gr; g.money.propre = 9e6;
    for (y = 0; y < gr.h; y++) for (x = 0; x < gr.w; x += 5) {
      var m = M[n++ % M.length], R = U.RECIPES[U.MACHINES[m].rec[0]], k0 = Object.keys(R.in)[0], q = U.place(gr, x, y, U.ITEMS[k0].raw ? 'quai' : 'stock', 0); if (q && q.t === 'quai') q.rc = k0; else if (q) q.inb[k0] = 60;
      U.place(gr, x + 1, y, 'tapis' + ['', '2', '3'][n % 3], 0); var c = U.place(gr, x + 2, y, m, 0); if (c) { c.rc = U.MACHINES[m].rec[0]; c.lv = 1 + n % 3; for (var k in R.in) if (k !== k0) c.inb[k] = 400; }
      U.place(gr, x + 3, y, 'tapis', 0); U.place(gr, x + 4, y, n % 7 === 3 ? 'generateur' : n % 7 === 5 ? 'solaire' : 'sortie', 0);
    }
    gr.cells.forEach(function (c) { if (c && c.t === 'generateur') c.lv = 3; }); U.MACHINES.generateur.gen = 900; for (n = 0; n < 200; n++) U.step(gr, 0.05, null);
  }

  /* Prototype (?proto=<nom>, voir prototype.js) : partie neuve dans sa région, rien n'est enregistré, le retour au titre recharge le jeu normal. */
  function lancerPrototype() {
    var q = typeof GTCProto !== 'undefined' && GTCProto; if (!q || !q.region) return;
    Core.sansSauver(); var g = Core.newGame(q.graine || 5, q.region), s = {}, k; for (k in SOLO) s[k] = SOLO[k];
    s.kind = 'prototype'; s.leave = function () { location.href = location.pathname; }; Core.skipTutorial(g); g.clock = q.heure; if (isTouch) setTouch(true);
    startGame(g, s); if (q.entree) q.entree(g);
  }

  /* Raccourcis de vérification (captures d'écran) : ?dev=jeu | usine | tel-<onglet> | nuit */
  (function () {
    var q = /[?&]dev=([\w-]+)/.exec(location.search); if (!q) return;
    var d = q[1], g = Core.newGame(5);
    if (d.indexOf('touch') >= 0) setTouch(true);
    if (G3) lockKo = true;
    if (d.indexOf('tuto') !== 0) Core.skipTutorial(g);
    if (d.indexOf('planque') >= 0) { E.buyProperty(g, 'pl1'); Core.tutoSet(g, 2); } // tuto-planque : l'atelier du tutoriel
    if (d.indexOf('nuit') >= 0) g.clock = 22 * 60;
    if (d.indexOf('usine') >= 0 || d.indexOf('tel') >= 0 || d.indexOf('td') >= 0 || d.indexOf('empire') >= 0) {
      g.money.propre = 60000; g.money.sale = 23000; g.level = 7; g.sp = 3;
      E.buyProperty(g, 'pl1');
      var gr = g.props.pl1.grid; U.place(gr, 0, 1, 'quai', 0).rc = 'papier'; U.place(gr, 0, 3, 'quai', 0).rc = 'encre';
      [[1, 1, 0], [2, 1, 1], [1, 3, 0], [2, 3, 3], [3, 2, 0], [4, 2, 0]].forEach(function (a) { U.place(gr, a[0], a[1], 'tapis', a[2]); });
      U.place(gr, 2, 2, 'imprimante', 0); U.place(gr, 5, 2, 'massicot', 0); U.place(gr, 6, 2, 'tapis', 1); U.place(gr, 6, 3, 'tapis', 1); U.place(gr, 6, 4, 'sortie', 1);
      g.research.done.push('massicot', 'presse');
      for (var i = 0; i < 300; i++) Core.step(g, 0.05, {});
    }
    startGame(g);
    var mu = /plein(?:-(\w+))?/.exec(d); if (mu && d.indexOf('usine') >= 0) usinePleine(g, E.PTYPES[mu[1]] ? mu[1] : 'usine');
    if (d.indexOf('usine') >= 0 || d.indexOf('planque') >= 0) enterFactory('pl1');
    var m = /tel-(\w+)/.exec(d); if (m) openPhone(m[1]);
    if (/large/.test(d) && typeof BetonLarge !== 'undefined') BetonLarge.vitrine(g, d); // large-ile, large-vol, large-saut, large-piste…
    if (d.indexOf('pause') >= 0) openPause();
    if (d.indexOf('wanted') >= 0) A.setWanted(g, 3);
    var wk = /(pluie|orage|brouillard|nuageux)/.exec(d); if (wk) g.weather.k = wk[1];
    if (d.indexOf('histoire') >= 0) { g.level = 6; g.story.done.push('a1m1', 'a1m2', 'a1m3'); }
    if (d.indexOf('dialogue') >= 0) { g.level = 6; g.story.done.push('a1m1', 'a1m2', 'a1m3'); act('storyStart', { id: 'a2m1' }); handleEvents(Core.drain(g)); }
    if (d.indexOf('casse') >= 0) { g.level = 8; g.story.done.push('a1m1', 'a1m2', 'a1m3', 'a2m1', 'a2p1', 'a2p2'); openStory('a2h'); }
    if (d.indexOf('infiltration') >= 0) { g.level = 6; g.story.done.push('a1m1', 'a1m2', 'a1m3'); act('storyStart', { id: 'a2m1' }); Core.drain(g); var dd = V.propDef('en2').door; V.teleport(g, dd.x, dd.y - 110); for (var j2 = 0; j2 < 10; j2++) Core.step(g, 0.05, {}); g.rt.peds.forEach(function (q) { if (q.guard) q.a0 = q.a = Math.atan2(dd.y - q.y, dd.x - q.x) + Math.PI; }); V.teleport(g, dd.x - 330, dd.y - 60); for (j2 = 0; j2 < 2; j2++) Core.step(g, 0.05, {}); Core.drain(g); }
    if (d.indexOf('course') >= 0) { var sp1 = X.pos(X.AM.r0.start), car1 = V.makeCar(g, 'sport', sp1.x, sp1.y, -Math.PI / 2, null, { col: '#FF3D8B', cm: { eng: 2, grip: 1, arm: 0, nitro: 1, stripe: 1 } }); V.teleport(g, sp1.x + 20, sp1.y); V.enterCar(g, car1); act('jobStart', { id: 'r0' }); for (var j3 = 0; j3 < 50; j3++) Core.step(g, 0.05, {}); Core.drain(g); S.radioSet(0); }
    if (d.indexOf('bateau') >= 0) { var dk = V.city().docks[0], bt = V.makeCar(g, 'bateau', dk.x + 120, dk.y + 40, 0, null); V.teleport(g, bt.x - 30, bt.y); V.enterCar(g, bt); bt.v = 250; for (var j4 = 0; j4 < 20; j4++) Core.step(g, 0.05, { my: -1 }); Core.drain(g); }
    if (d.indexOf('garage') >= 0) { g.money.propre = 90000; g.story.flags.customs = true; var gp = X.pos('garageport'), car2 = V.makeCar(g, 'muscle', gp.x + 30, gp.y + 30, 0, null); V.teleport(g, car2.x, car2.y); V.enterCar(g, car2); openCustoms(); }
    if (d.indexOf('td') >= 0) { g.raid = { pid: 'pl1', t: 90, spawned: false, name: V.propDef('pl1').name }; act('tdStart'); var td0 = g.raid.td; [[1, 0, 'confettis'], [5, 2, 'mousse'], [2, 3, 'petards'], [9, 3, 'vigile'], [6, 6, 'confettis']].forEach(function (q) { X.tdPlace(g, q[0], q[1], q[2]); }); td0.bt = 0; for (var j5 = 0; j5 < 120; j5++) Core.step(g, 0.05, {}); Core.drain(g); openTD(); }
    if (d.indexOf('empire') >= 0) { g.turf.d.port.g = 'joueur'; g.turf.d.banlieue.g = 'joueur'; X.hire(g, 'pl1', 'gerant'); g.money.propre += 300000; E.buyProperty(g, 'vi1'); X.buyDecor(g, 'neons'); X.trade(g, 'LGT', 40); for (var j6 = 0; j6 < 40; j6++) X.step(g, 5); }
    if (d.indexOf('swat') >= 0) { var mc = V.makeCar(g, 'muscle', g.player.x, g.player.y - 40, 0, null, { col: '#FFD23F', cm: { eng: 1, grip: 1, arm: 1, nitro: 1, stripe: 1 } }); V.teleport(g, mc.x + 10, mc.y); V.enterCar(g, mc); A.setWanted(g, 5); for (var j7 = 0; j7 < 3; j7++) { var sc = A.spawnCopCar(g, 'swat'); if (sc) { sc.x = mc.x - 140 - j7 * 70; sc.y = mc.y + (j7 % 2) * 30; } } for (j7 = 0; j7 < 16; j7++) { Core.step(g, 0.05, { my: 0 }); g.player.hp = 100; } Core.drain(g); }
    // scènes de la ville vivante : acte4-<mission>-e<étape>, renc-<type>, metier-<id>, fin-<camp>, choix, succes, radar
    var suite = function () { g.level = 22; g.money.propre = 90000; X.STORY.forEach(function (q) { if (q.act < 3) g.story.done.push(q.id); }); V.step(g, 0.05, {}); };
    var mm = /mission-(\w+)/.exec(d); if (mm) {
      suite(); var M0 = X.SM[mm[1]], et = /-e(\d)/.exec(d); g.story.flags.camp = M0.camp || 'lagune'; M0.req.forEach(function (r) { g.story.done.push(r); }); var pm = X.pos(M0.at); V.teleport(g, pm.x, pm.y); X.storyStart(g, M0.id, null, et ? +et[1] : 0);
      var s0 = X.stepsOf(M0, g.story.active)[g.story.active.i], q0 = X.pos(s0.at || s0.to, g.story.active) || V.playerPos(g), o0 = X.outils.spotNear(g, q0.x, q0.y, 100, 150, 1.2); if (s0.at && !s0.at.dock) V.teleport(g, o0.x, o0.y); g.player.a = Math.atan2(q0.y - g.player.y, q0.x - g.player.x); g.player.grace = 30; Core.drain(g);
      if (s0.k === 'grappin') { var bt2 = V.makeCar(g, 'bateau', V.W * 32 + 230, 1700, 1.57, null); V.enterCar(g, bt2); bt2.x = V.W * 32 + 230; bt2.y = 1700; var tc = X.outils.findCar(g, g.story.active.tcar); tc.x = bt2.x + 10; tc.y = bt2.y + 150; g.story.active.d.c = 0; }
      if (s0.k === 'filature') { var tc2 = X.outils.findCar(g, g.story.active.tcar), fl = V.makeCar(g, 'berline', tc2.x - 250, tc2.y, 0, null); V.enterCar(g, fl); fl.x = tc2.x - Math.cos(tc2.a) * 260; fl.y = tc2.y - Math.sin(tc2.a) * 260; fl.a = tc2.a; }
      if (s0.k === 'boss') { for (var j8 = 0; j8 < 20; j8++) Core.step(g, 0.05, {}); }
    }
    var mr = /renc-(\w+)/.exec(d); if (mr) { V.step(g, 0.05, {}); if (mr[1] === 'defi') { var rc = V.makeCar(g, 'sport', g.player.x, g.player.y + 40, 0, null); V.enterCar(g, rc); } for (var j9 = 0; j9 < 6 && !g.rt.renc; j9++) BetonVie.lancerRenc(g, mr[1]); if (g.rt.renc) { var re0 = g.rt.renc, or = X.outils.spotNear(g, re0.x, re0.y, 60, 110); if (!g.player.car) V.teleport(g, or.x, or.y); g.player.a = Math.atan2(re0.y - g.player.y, re0.x - g.player.x); } }
    var mj = /metier-(\w+)/.exec(d); if (mj) { suite(); var pj = X.pos(X.AM[mj[1]].start); V.teleport(g, pj.x, pj.y); if (mj[1] === 'radars') { var cr = V.makeCar(g, 'sport', pj.x, pj.y, 0, null); V.enterCar(g, cr); } fail(X.jobStart(g, mj[1])); }
    var mf = /fin-(\w+)/.exec(d); if (mf && BetonVie.RENC) { suite(); g.story.flags.fin = mf[1]; g.story.flags.fins = {}; g.story.flags.fins[mf[1]] = 9; ecranFin(mf[1]); }
    if (d.indexOf('succespop') >= 0) succesPop({ n: 'Bon voisin', d: 'Réussis 5 rencontres de rue.', fait: 4, total: 34 });
    if (d.indexOf('roulade') >= 0) { for (var jr = 0; jr < 4; jr++) Core.step(g, 0.05, { mx: 1, esquive: jr === 1 }); }
    if (d.indexOf('confettis') >= 0) { g.research.done.push('confettis', 'ventouses'); g.player.weapon = 'confettis'; g.player.ammo.confettis = 20; g.player.ammo.ventouses = 20; }
    if (d.indexOf('turfmap') >= 0) mapView.turf = true;
    var m2 = /tel-(\w+)/.exec(d); if (m2 && (d.indexOf('empire') >= 0 || d.indexOf('histoire') >= 0 || d.indexOf('mission') >= 0)) openPhone(m2[1]);
  })();
  lancerPrototype();

  return {
    startGame: startGame, quitToTitle: quitToTitle, toast: toast, bigMsg: bigMsg, applyAction: applyAction, confirmBox: confirmBox,
    openDlg: openDlg, closeDlg: closeDlg, esc: esc, opts: OPTS, saveOpts: saveOpts, state: function () { return st; }, session: function () { return session; },
    isTouch: function () { return isTouch; }, refreshTitle: refreshTitle, mode: function () { return mode; },
    act: act, fail: fail, syncPause: syncPause, touches: function () { return keys; }, manette: joy, creer: creer, vibrate: vibrate, portrait: portrait, libre: function () { return mode === 'game' && !anyOverlay() && !fOpen; }
  };
})();
