/* Turbo Galets — course de karts 3D (id: kart). Logique : kart-core.js ; décor 3D : kart-view.js.
 * Conduite assistée : le kart accélère et suit la piste tout seul, le joueur se décale à gauche / à droite,
 * tient les virages pour charger un turbo et lance ses objets avec un seul gros bouton.
 * Hôte : physique arcade 60 Hz, snapshots 20 Hz. Client : prédiction légère de son kart + interpolation des autres.
 */
(function (global) {
  'use strict';
  var K = global.KartLib, KV = global.KartView;

  var ITEM_N = { turbo: 'Turbo', huile: 'Flaque', fusee: 'Fusée chercheuse', bouclier: 'Bulle' };
  var ICO = {
    turbo: '<svg viewBox="0 0 64 64"><path d="M14 46 L30 32 L14 18 L24 18 L40 32 L24 46 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/><path d="M30 46 L46 32 L30 18 L40 18 L56 32 L40 46 Z" fill="#FF8A3D" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/></svg>',
    huile: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="46" rx="24" ry="9" fill="#2A2040" stroke="#1E1A3A" stroke-width="3.5"/><path d="M32 8 C40 22 44 28 44 34 A12 12 0 0 1 20 34 C20 28 24 22 32 8 Z" fill="#3B2F5C" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/><ellipse cx="27" cy="32" rx="3" ry="5" fill="#8C7FD1"/></svg>',
    fusee: '<svg viewBox="0 0 64 64"><path d="M12 52 L20 40 L24 44 Z" fill="#FFB020" stroke="#1E1A3A" stroke-width="3"/><path d="M22 42 C26 26 38 14 54 10 C50 26 38 38 22 42 Z" fill="#E63946" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/><circle cx="41" cy="23" r="4.5" fill="#BFE9FF" stroke="#1E1A3A" stroke-width="3"/><path d="M26 30 L16 32 L22 24 Z M34 38 L32 48 L40 42 Z" fill="#FFF4E0" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/></svg>',
    bouclier: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="24" fill="#7FE7FF" stroke="#1E1A3A" stroke-width="3.5"/><path d="M20 24 A14 14 0 0 1 34 16" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="40" r="4" fill="#FFFFFF" opacity=".8"/></svg>'
  };
  var FLAME = ['#FFE066', '#FFB020', '#FF6A2A'];
  function ord(n) { return n === 1 ? '1<sup>er</sup>' : n + '<sup>e</sup>'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtT(t) { t = Math.max(0, t); var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
  function lerpA(a, b, t) { return a + K.wrapA(b - a) * t; }
  function store(k, v) { try { if (v === undefined) return global.localStorage.getItem(k); global.localStorage.setItem(k, v); } catch (e) {} return null; }

  /* ============================== CLIENT ============================== */
  var V = null;

  function mount(el, ctx) {
    el.innerHTML =
      '<div class="kt">' +
      ' <div class="kt-gl"></div>' +
      ' <canvas class="kt-fx"></canvas>' +
      ' <div class="kt-hud">' +
      '  <div class="kt-tl"><div class="kt-pos"><b>–</b><small></small></div><div class="kt-lap">Tour <b>1</b>/3</div><div class="kt-time">0:00.0</div>' +
      '   <div class="kt-opts"><button class="kt-mode hidden" type="button"></button><button class="kt-tilt hidden" type="button">Inclinaison : non</button></div></div>' +
      '  <canvas class="kt-map" width="150" height="150"></canvas>' +
      '  <div class="kt-dg hidden"><span>Mini-turbo</span><i><b></b><b></b></i></div>' +
      '  <div class="kt-warn hidden">Fusée en approche !</div><div class="kt-end hidden"></div>' +
      '  <div class="kt-big"></div>' +
      '  <div class="kt-msg"></div>' +
      '  <div class="kt-res hidden"></div>' +
      '  <div class="kt-load">Chargement du circuit…</div>' +
      ' </div>' +
      ' <div class="kt-ctrl">' +
      '  <div class="kt-zone"><div class="kt-pads"><span class="kt-l">◀</span><span class="kt-r">▶</span></div>' +
      '   <div class="kt-stick hidden"><i></i></div><div class="kt-hint">◀ glisse ici ▶</div></div>' +
      ' </div>' +
      ' <button class="kt-item" type="button" aria-label="Utiliser l’objet"><span class="kt-ico"></span><em></em></button>' +
      ' <div class="kt-keys">← → / Q D : se décaler · Espace : objet</div>' +
      '</div>';
    var q = function (s) { return el.querySelector(s); };
    var touch = ('ontouchstart' in global) || (global.matchMedia && matchMedia('(pointer: coarse)').matches);
    V = { el: el, ctx: ctx, q: q, snaps: [], world: null, THREE: null, renderer: null, camera: null, karts: {}, oils: {}, rockets: {},
      keys: {}, touchSteer: 0, tilt: false, tiltS: 0, lastSent: null, lastSentAt: 0, pred: null,
      raf: 0, last: performance.now(), camH: null, camPos: null, lastEv: -1, hud: {}, msgT: 0, fps: 60, pr: 1, frame: 0, ww: 0, wh: 0,
      touch: touch, cdLast: null, rlT: 0, listeners: [], mode: store('kt-mode') === 'boutons' ? 'boutons' : 'glisse',
      shake: 0, lastBu: null, my: { dd: 0, dl: 0, tb: 0 }, fxOn: false, sl: [] };
    q('.kt').classList.toggle('touch', touch);
    if (document.body.classList.contains('dev')) global.__kt = V;
    if (touch) { q('.kt-mode').classList.remove('hidden'); if (global.DeviceOrientationEvent) q('.kt-tilt').classList.remove('hidden'); }
    setMode(V.mode);
    bindControls();
    Skins.loadThree().then(function (THREE) {
      if (!V || V.el !== el) return;
      V.THREE = THREE;
      initRenderer();
      if (V.snaps.length) buildWorld();
      V.raf = requestAnimationFrame(loop);
    }).catch(function (e) { if (V) q('.kt-load').textContent = e.message || 'Erreur 3D'; });
  }

  function on(target, type, fn, opts) { target.addEventListener(type, fn, opts || false); V.listeners.push([target, type, fn, opts || false]); }

  function setMode(m) {
    V.mode = m; store('kt-mode', m);
    V.q('.kt').classList.toggle('m-btn', m === 'boutons');
    V.q('.kt-mode').textContent = m === 'boutons' ? 'Commande : boutons ◀ ▶' : 'Commande : glisser';
    V.q('.kt-hint').textContent = m === 'boutons' ? '' : '◀ glisse ici ▶';
  }

  function bindControls() {
    var q = V.q;
    on(global, 'keydown', function (e) {
      var c = e.code;
      if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyE' || c === 'Enter' || c === 'ArrowUp' || c === 'KeyW' || c === 'KeyZ') {
        if (!e.repeat) useItem(); e.preventDefault(); return;
      }
      if (/^(Arrow|Key[ADQ])/.test(c)) { V.keys[c] = 1; if (/^Arrow/.test(c)) e.preventDefault(); }
      if (e.key === 'q' || e.key === 'Q') V.keys.KeyA = 1;
    });
    on(global, 'keyup', function (e) { delete V.keys[e.code]; if (e.key === 'q' || e.key === 'Q') delete V.keys.KeyA; });
    on(global, 'blur', function () { V.keys = {}; });
    // zone de direction : moitié gauche de l'écran
    var zone = q('.kt-zone'), stick = q('.kt-stick'), knob = stick.querySelector('i'), ptr = null, R = 56;
    function setSteer(s) {
      V.touchSteer = Math.max(-1, Math.min(1, s));
      zone.classList.toggle('pl', V.touchSteer < -0.2); zone.classList.toggle('pr', V.touchSteer > 0.2);
    }
    function move(x) {
      var r = zone.getBoundingClientRect();
      if (V.mode === 'boutons') { setSteer(x < r.left + r.width / 2 ? -1 : 1); return; }
      var dx = x - ptr.x0;
      if (dx > R * 1.25) { ptr.x0 = x - R * 1.25; dx = R * 1.25; }
      if (dx < -R * 1.25) { ptr.x0 = x + R * 1.25; dx = -R * 1.25; }
      var s = dx / R; if (Math.abs(s) < 0.1) s = 0;
      setSteer(s);
      stick.style.left = (ptr.x0 - r.left) + 'px'; stick.style.top = (ptr.y0 - r.top) + 'px';
      knob.style.transform = 'translateX(' + Math.max(-R, Math.min(R, dx)) + 'px)';
    }
    on(zone, 'pointerdown', function (e) {
      e.preventDefault(); if (ptr) return;
      try { zone.setPointerCapture(e.pointerId); } catch (x) {}
      ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
      if (V.mode !== 'boutons') { stick.classList.remove('hidden'); q('.kt-hint').classList.add('gone'); }
      move(e.clientX);
    });
    on(zone, 'pointermove', function (e) { if (ptr && ptr.id === e.pointerId) move(e.clientX); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) {
      on(zone, t, function (e) { if (!ptr || ptr.id !== e.pointerId) return; ptr = null; setSteer(0); stick.classList.add('hidden'); });
    });
    on(q('.kt-item'), 'pointerdown', function (e) { e.preventDefault(); useItem(); });
    on(q('.kt'), 'contextmenu', function (e) { e.preventDefault(); });
    on(q('.kt-mode'), 'click', function () { setMode(V.mode === 'boutons' ? 'glisse' : 'boutons'); });
    on(q('.kt-tilt'), 'click', function () {
      if (V.tilt) { V.tilt = false; V.tiltS = 0; q('.kt-tilt').textContent = 'Inclinaison : non'; return; }
      var DOE = global.DeviceOrientationEvent;
      var go = function () { V.tilt = true; q('.kt-tilt').textContent = 'Inclinaison : oui'; };
      if (DOE && typeof DOE.requestPermission === 'function') {
        DOE.requestPermission().then(function (r) { if (r === 'granted') go(); else msg('Inclinaison refusée', 1.5); }).catch(function () { msg('Inclinaison indisponible', 1.5); });
      } else go();
    });
    on(global, 'deviceorientation', function (e) {
      if (!V.tilt || e.beta === null) return;
      var b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
      var ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b);
      var ang = (global.screen && screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (global.orientation || 0);
      var up, right;
      if (ang === 90) { up = ux; right = -uy; } else if (ang === 270 || ang === -90) { up = -ux; right = uy; } else { up = uy; right = ux; }
      var wheel = -Math.atan2(right, up);
      var s = wheel / 0.42; if (Math.abs(s) < 0.1) s = 0;
      V.tiltS = Math.max(-1, Math.min(1, s));
    });
    on(global, 'resize', resize);
  }

  function useItem() {
    if (!V) return;
    var me = myKart(latest());
    if (me && me.it && !me.rl && !me.sp) { V.ctx.send({ t: 'use' }); V.q('.kt-item').classList.add('used'); setTimeout(function () { if (V) V.q('.kt-item').classList.remove('used'); }, 250); }
    else if (V.ctx) V.ctx.sfx('error');
  }

  function curInput() {
    var k = V.keys;
    var s = ((k.ArrowRight || k.KeyD) ? 1 : 0) - ((k.ArrowLeft || k.KeyA || k.KeyQ) ? 1 : 0);
    if (!s) s = V.touchSteer;
    if (!s && V.tilt) s = V.tiltS;
    return { s: Math.round(s * 20) / 20 };
  }
  function iAmBot() { var p = V.ctx.player(V.ctx.me); return !!(p && p.bot); }
  function sendInput(inp, now) {
    if (iAmBot() || V.ctx.spectating) return;
    var key = String(inp.s);
    if (key !== V.lastSent || now - V.lastSentAt > 350) { V.lastSent = key; V.lastSentAt = now; V.ctx.send({ t: 'in', s: inp.s }); }
  }

  function initRenderer() {
    var THREE = V.THREE, host = V.q('.kt-gl');
    var r = new THREE.WebGLRenderer({ antialias: !V.touch, powerPreference: 'high-performance' });
    V.pr = Math.min(global.devicePixelRatio || 1, 1.5);
    r.setPixelRatio(V.pr);
    host.appendChild(r.domElement);
    V.renderer = r;
    V.camera = new THREE.PerspectiveCamera(68, 1, 0.3, 2400);
    resize();
  }
  function resize() {
    if (!V || !V.renderer) return;
    var w = V.el.clientWidth || 1, h = V.el.clientHeight || 1;
    V.ww = w; V.wh = h; V.portrait = h > w * 1.05;
    V.renderer.setSize(w, h); V.camera.aspect = w / h; V.camera.updateProjectionMatrix();
    var fx = V.q('.kt-fx'); fx.width = Math.round(w / 2); fx.height = Math.round(h / 2);
    V.q('.kt').classList.toggle('portrait', V.portrait);
  }

  function latest() { return V && V.snaps.length ? V.snaps[V.snaps.length - 1].s : null; }
  function myKart(s) { if (!s) return null; for (var i = 0; i < s.k.length; i++) if (s.k[i].p === V.ctx.me) return s.k[i]; return null; }

  function buildWorld() {
    var s = latest(), THREE = V.THREE;
    V.T = K.track(s.c);
    var theme = (global.Themes && Themes.get(s.th)) || V.ctx.theme;
    V.theme = theme;
    V.world = KV.build(THREE, V.T, theme);
    V.fx = KV.makeFx(THREE, V.world, 700);
    V.E = K.env(s.th);
    V.q('.kt-load').classList.add('hidden');
    V.q('.kt').dataset.th = s.th;
    drawMapBase();
  }

  function kartView(pid) {
    if (V.karts[pid]) return V.karts[pid];
    var p = V.ctx.player(pid) || { name: '?', color: '#999', skin: 'robot' };
    var kv = KV.makeKart(V.THREE, V.world, p, pid === V.ctx.me);
    kv.vis = { spin: 0, dr: 0, hop: 0, lastDd: 0, land: 0, roll: 0, lastAir: 0 };
    V.karts[pid] = kv;
    return kv;
  }

  /* ---------- rendu ---------- */
  function render(snap, ctx) {
    if (!V) return;
    V.ctx = ctx;
    var now = performance.now();
    V.snaps.push({ t: now, s: snap });
    if (V.snaps.length > 40) V.snaps.shift();
    if (V.THREE && !V.world) buildWorld();
    handleEvents(snap);
    if (V.world) reconcile(snap);
  }

  function handleEvents(s) {
    var me = V.ctx.me, sfx = V.ctx.sfx;
    var mk = myKart(s);
    if (mk) {
      if (V.lastBu !== null && mk.bu !== V.lastBu) { V.shake = Math.max(V.shake, 0.35); V.ctx.tone(110, 0.09, 'square'); V.ctx.vibrate(25); V.bumpFx = 1; }
      V.lastBu = mk.bu;
    }
    if (V.lastEv < 0) { V.lastEv = s.ev.length ? s.ev[s.ev.length - 1].n : 0; return; }
    s.ev.forEach(function (e) {
      if (e.n <= V.lastEv) return;
      V.lastEv = e.n;
      var mine = e.p === me;
      if (e.k === 'go') { sfx('go'); msg('Partez !', 0.9, 'go'); V.ctx.vibrate(60); }
      else if (e.k === 'item' && mine) { sfx('ding'); }
      else if (e.k === 'box' && mine) { sfx('tap'); V.ctx.tone(880, 0.06); }
      else if (e.k === 'use' && mine) { sfx(e.i === 'turbo' || e.i === 'fusee' ? 'whoosh' : 'play'); if (e.i === 'turbo') V.shake = Math.max(V.shake, 0.2); }
      else if (e.k === 'hit' && mine) { sfx('bad'); V.ctx.vibrate([80, 40, 120]); V.shake = 0.8; msg(e.i === 'fusee' ? 'Fusée reçue !' : 'Ça glisse !', 1.1, 'bad'); }
      else if (e.k === 'hit') { var kv = V.karts[e.p]; if (kv && V.camPos && Math.hypot(kv.root.position.x - V.camPos.x, kv.root.position.z - V.camPos.z) < 60) sfx('tick'); burst(e.p, '#FFE066', 18); }
      else if (e.k === 'block') { if (mine) { sfx('alert'); msg('Bulle !', 0.9); } burst(e.p, '#7FE7FF', 22); }
      else if (e.k === 'lap' && mine) { sfx('ding'); msg(+e.i === s.L ? 'Dernier tour !' : 'Tour ' + e.i + '/' + s.L, 1.4); }
      else if (e.k === 'fin') { if (mine) { sfx('fanfare'); V.ctx.vibrate(200); msg('Arrivée ! ' + ord(+e.i), 2.5, 'go'); burst(e.p, '#FFD23F', 40); } else sfx('tick'); }
      if (e.k === 'hit' && mine) burst(e.p, '#FFE066', 24);
    });
  }

  function burst(pid, color, n) {
    var kv = V.karts[pid]; if (!kv || !V.fx) return;
    var p = kv.root.position;
    for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 6; V.fx.emit(p.x, p.y + 1, p.z, Math.cos(a) * sp, 3 + Math.random() * 6, Math.sin(a) * sp, color, 0.6 + Math.random() * 0.4, 14); }
  }

  function msg(html, dur, cls) {
    var m = V.q('.kt-msg'); m.innerHTML = html; m.className = 'kt-msg show ' + (cls || ''); V.msgT = dur;
  }

  function toKart(S) {
    return { x: S.x, z: S.z, y: S.y, vy: S.vy, h: S.h, vx: S.vx, vz: S.vz, f: S.vx * Math.sin(S.h) + S.vz * Math.cos(S.h), air: !!S.a, si: S.si, lat: 0, ts: 0, prog: 0,
      dd: S.dd, dl: S.dl, dc: S.dl === 2 ? 1.55 : S.dl === 1 ? 0.65 : 0, dh: 0, dg: 0, tb: S.tb, sp: S.sp, shd: S.sh ? 1 : 0, off: !!S.off, edge: 0, hop: 0, cat: S.ct || 1, go: true };
  }
  function predictable(s, S) { return S && !iAmBot() && !V.ctx.spectating && s.t >= 0 && !S.fin && !s.done; }

  function reconcile(s) {
    var S = myKart(s);
    if (!predictable(s, S)) { V.pred = null; return; }
    var T = V.T;
    var ghost = toKart(S); K.locate(T, ghost);
    var ping = (global.Net && Net.mode === 'client' && Net.ping) ? Net.ping : 0;
    var lat = Math.min(0.25, ping / 2000 + 0.03), inp = curInput();
    for (var t = 0; t < lat; t += 1 / 60) K.stepKart(ghost, inp, Math.min(1 / 60, lat - t), T, V.E);
    var P = V.pred;
    if (!P) { V.pred = ghost; return; }
    P.cat = S.ct || 1;
    var ex = ghost.x - P.x, ez = ghost.z - P.z, d = Math.hypot(ex, ez);
    if (d > 7 || Math.abs(ghost.y - P.y) > 4) { ghost.dd = P.dd; ghost.dc = P.dc; ghost.dl = P.dl; ghost.dh = P.dh; ghost.dg = P.dg; V.pred = ghost; return; }
    var a = 0.22;
    P.x += ex * a; P.z += ez * a; P.h += K.wrapA(ghost.h - P.h) * a;
    P.vx += (ghost.vx - P.vx) * 0.3; P.vz += (ghost.vz - P.vz) * 0.3;
    if (S.tb > P.tb + 0.2) P.tb = S.tb;
    P.sp = S.sp; P.shd = S.sh ? 1 : 0;
    if (S.sp > 0) { P.dd = 0; P.dl = 0; P.dc = 0; }
    K.locate(T, P);
  }

  function interp(pid, rt) {
    var sn = V.snaps, a = null, b = null;
    for (var i = sn.length - 1; i >= 0; i--) { if (sn[i].t <= rt) { a = sn[i]; b = sn[i + 1] || null; break; } }
    if (!a) a = sn[0];
    var ka = find(a.s, pid); if (!ka) return null;
    var kb = b ? find(b.s, pid) : null;
    if (!kb) { var ex = Math.min(0.12, (rt - a.t) / 1000); return { x: ka.x + ka.vx * ex, z: ka.z + ka.vz * ex, y: ka.y, h: ka.h, S: ka }; }
    var u = Math.max(0, Math.min(1, (rt - a.t) / (b.t - a.t || 1)));
    return { x: ka.x + (kb.x - ka.x) * u, z: ka.z + (kb.z - ka.z) * u, y: ka.y + (kb.y - ka.y) * u, h: lerpA(ka.h, kb.h, u), S: kb };
  }
  function find(s, pid) { for (var i = 0; i < s.k.length; i++) if (s.k[i].p === pid) return s.k[i]; return null; }

  function loop(now) {
    if (!V) return;
    V.raf = requestAnimationFrame(loop);
    var dt = Math.min(0.1, (now - V.last) / 1000); V.last = now;
    V.frame++;
    V.fps = V.fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
    if (V.frame % 90 === 0 && V.fps < 27 && V.pr > 0.75) { V.pr = Math.max(0.75, V.pr - 0.25); V.renderer.setPixelRatio(V.pr); resize(); }
    var s = latest();
    if (!V.world || !s) return;
    var inp = curInput();
    sendInput(inp, now);
    var me = V.ctx.me, T = V.T, P = V.pred, E = V.E;
    var lastRecv = V.snaps[V.snaps.length - 1].t;
    var sTime = s.t + (now - lastRecv) / 1000;
    if (P) { P.acc = (P.acc || 0) + dt; while (P.acc >= 1 / 60) { P.acc -= 1 / 60; K.stepKart(P, inp, 1 / 60, T, E); } }
    var rt = now - 95;
    var focus = null;
    s.k.forEach(function (S) {
      var kv = kartView(S.p), st;
      if (S.p === me && P) st = { x: P.x, z: P.z, y: P.y, h: P.h, S: S, P: P };
      else st = interp(S.p, rt) || { x: S.x, z: S.z, y: S.y, h: S.h, S: S };
      kv.seen = V.frame;
      var cd = V.camPos ? Math.hypot(st.x - V.camPos.x, st.z - V.camPos.z) : 99;
      if (kv.tag) kv.tag.visible = cd > 7 && cd < 90;
      kv.hide = S.p !== me && cd < 2.6;
      poseKart(kv, st, dt, now, S.p === me, cd);
      if (S.p === me) focus = st;
    });
    for (var pid in V.karts) if (V.karts[pid].seen !== V.frame) { V.karts[pid].root.visible = false; V.karts[pid].shadow.visible = false; }
    if (!focus && s.k.length) { var lead = s.k.slice().sort(function (a, b) { return a.rk - b.rk; })[0]; focus = interp(lead.p, rt); }
    myFeedback(focus, dt);
    updateObjects(s, dt, now);
    if (focus) updateCamera(focus, dt);
    V.fx.update(dt);
    updateWorldFx(dt, now);
    speedLines(focus, dt);
    updateHud(s, sTime, dt, focus);
    V.renderer.render(V.world.scene, V.camera);
  }

  // sons et vibrations de mon kart : dérapage, paliers du mini-turbo, turbo
  function myFeedback(f, dt) {
    if (!f) return;
    var src = f.P || f.S, my = V.my;
    var dd = src.dd || 0, dl = src.dl || 0, tb = src.tb || 0;
    if (dd && !my.dd) V.ctx.tone(260, 0.07, 'sawtooth');
    if (dd && dl > my.dl) { V.ctx.tone(dl === 2 ? 990 : 660, 0.1, 'square'); V.ctx.vibrate(15); }
    if (tb > (my.tb || 0) + 0.4) { V.ctx.sfx('whoosh'); V.shake = Math.max(V.shake, 0.25); if (my.dd) msg(my.dl === 2 ? 'Super turbo !' : 'Turbo !', 0.7, 'go'); }
    my.dd = dd; my.dl = dl; my.tb = tb;
    var dg = V.q('.kt-dg');
    dg.classList.toggle('hidden', !dd);
    if (dd) {
      var c = src.dc !== undefined ? src.dc : (dl === 2 ? 1.6 : dl === 1 ? 0.7 : 0.2);
      var key = Math.round(Math.min(c, 1.6) * 20) + '|' + dl;
      if (V.hud.dg !== key) {
        V.hud.dg = key; var bs = dg.querySelectorAll('b');
        bs[0].style.backgroundSize = Math.min(100, c / 0.6 * 100) + '% 100%'; bs[1].style.backgroundSize = Math.max(0, Math.min(100, (c - 0.6) / 0.9 * 100)) + '% 100%';
        dg.className = 'kt-dg l' + dl;
      }
    }
  }

  function poseKart(kv, st, dt, now, mine, cd) {
    var S = st.S, vis = kv.vis, src = st.P || S;
    kv.root.visible = !kv.hide;
    kv.root.position.set(st.x, st.y, st.z);
    kv.root.rotation.y = st.h;
    var dd = src.dd || 0, dl = src.dl || 0, tb = src.tb || 0, sp = src.sp || 0;
    if (dd && !vis.lastDd) vis.hop = 0.28;
    vis.lastDd = dd;
    if (vis.hop > 0) vis.hop -= dt;
    var air = st.P ? st.P.air : S.a;
    if (vis.lastAir && !air) { vis.land = 0.25; if (mine) V.shake = Math.max(V.shake, 0.2); }
    vis.lastAir = air;
    if (vis.land > 0) vis.land -= dt;
    vis.dr += ((dd ? dd * -0.45 : 0) - vis.dr) * Math.min(1, dt * 8);
    if (sp > 0) vis.spin += dt * 15; else if (vis.spin) { var tgt = Math.round(vis.spin / (Math.PI * 2)) * Math.PI * 2; vis.spin += (tgt - vis.spin) * Math.min(1, dt * 10); if (Math.abs(tgt - vis.spin) < 0.01) vis.spin = 0; }
    var steer = mine && st.P ? curInput().s : (S.s || 0);
    vis.roll += ((dd ? dd * 0.1 : steer * 0.07) - vis.roll) * Math.min(1, dt * 6);
    kv.body.rotation.set(air ? -0.12 : 0, vis.dr + vis.spin - steer * 0.12, vis.roll);
    var hopY = vis.hop > 0 ? Math.sin((vis.hop / 0.28) * Math.PI) * 0.45 : 0;
    var sq = vis.land > 0 ? 1 - Math.sin((vis.land / 0.25) * Math.PI) * 0.18 : 1;
    kv.body.position.y = hopY; kv.body.scale.set(1 + (1 - sq) * 0.6, sq, 1);
    kv.flame.visible = tb > 0;
    if (tb > 0) { var fl = 0.8 + Math.random() * 0.6 + (tb > 1.2 ? 0.4 : 0); kv.flame.scale.set(1, 1, fl); kv.flameM.color.setHex(tb > 1.2 ? 0xFF6A2A : 0xFFB020); }
    kv.sparks.visible = !!dd;
    if (dd) { kv.sparkM.color.setHex(dl === 2 ? 0xFF8A2A : dl === 1 ? 0x3DF5FF : 0xFFFFFF); var sc = 0.6 + Math.random() * 0.6 + dl * 0.25; kv.sparks.children.forEach(function (c) { c.scale.set(sc, sc, sc); c.rotation.y += dt * 20; }); }
    kv.shield.visible = !!(src.shd > 0 || S.sh); if (kv.shield.visible) kv.shield.rotation.y += dt * 1.5;
    kv.magnet.visible = false;
    // particules (seulement près de la caméra)
    if (V.fx && cd < 70 && kv.root.visible) {
      var sh = Math.sin(st.h), ch = Math.cos(st.h), rx = st.x - sh * 1.1, rz = st.z - ch * 1.1, vb = Math.hypot(S.vx || 0, S.vz || 0) * 0.15;
      if (dd) {
        var colr = dl === 2 ? '#FF8A2A' : dl === 1 ? '#3DF5FF' : '#9A9AB0', nE = mine ? 2 : 1;
        for (var e = 0; e < nE; e++) { var side = Math.random() < 0.5 ? -1 : 1; V.fx.emit(rx + ch * side * 1, st.y + 0.25, rz - sh * side * 1, (Math.random() - 0.5) * 5 - sh * vb, 2 + Math.random() * 3, (Math.random() - 0.5) * 5 - ch * vb, colr, 0.35, 16); }
      }
      if (tb > 0) for (var e2 = 0; e2 < (mine ? 2 : 1); e2++) V.fx.emit(st.x - sh * 2.3 + (Math.random() - 0.5) * 0.6, st.y + 0.5, st.z - ch * 2.3 + (Math.random() - 0.5) * 0.6, -sh * 6, 1 + Math.random(), -ch * 6, FLAME[Math.floor(Math.random() * 3)], 0.3, 0);
      if ((src.off || src.edge) && !air && Math.random() < 0.3) V.fx.emit(rx + (Math.random() - 0.5) * 2, st.y + 0.3, rz + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2, '#5A4A34', 0.45, 2);
      if (mine && V.bumpFx) { V.bumpFx = 0; for (var e3 = 0; e3 < 12; e3++) { var a = Math.random() * 6.28; V.fx.emit(st.x + Math.cos(a), st.y + 0.8, st.z + Math.sin(a), Math.cos(a) * 6, 2 + Math.random() * 4, Math.sin(a) * 6, '#FFF4E0', 0.4, 10); } }
    }
    // ombre au sol
    var gy = st.y;
    if (air && V.T) { var o = { x: st.x, z: st.z, y: st.y, si: S.si }; gy = K.locate(V.T, o); }
    kv.shadow.visible = true;
    kv.shadow.position.set(st.x, gy + 0.12, st.z); kv.shadow.rotation.z = st.h;
    var shs = air ? Math.max(0.4, 1 - (st.y - gy) * 0.12) : 1; kv.shadow.scale.set(shs, shs, 1);
  }

  function updateObjects(s, dt, now) {
    var W = V.world, THREE = V.THREE;
    W.boxes.forEach(function (g, i) {
      var on = s.b.charAt(i) === '1', u = g.userData;
      if (u.on && !on && V.fx) { for (var e = 0; e < 14; e++) { var a = Math.random() * 6.28; V.fx.emit(g.position.x, g.position.y, g.position.z, Math.cos(a) * 7, Math.random() * 6, Math.sin(a) * 7, ['#FF4F9A', '#FFD23F', '#3DF5FF'][e % 3], 0.5, 8); } }
      u.on = on;
      u.s += ((on ? 1 : 0) - u.s) * Math.min(1, dt * 6);
      g.visible = u.s > 0.03; g.scale.setScalar(Math.max(0.01, u.s) * 1.25);
      u.m.rotation.y += dt * 1.6; u.m.rotation.x += dt * 0.9;
      g.position.y = V.T.boxes[i].y + 1.5 + Math.sin(now / 400 + u.ph) * 0.25;
    });
    sync(V.oils, s.o, function () { return KV.makeOil(THREE, W); }, function (m, o) { m.position.set(o[1], o[3] + 0.08, o[2]); m.rotation.y = o[0]; });
    sync(V.rockets, s.r, function () { return KV.makeRocket(THREE, W); }, function (m, r) {
      var tx = r[1], tz = r[2];
      if (m.userData.x === undefined) { m.userData.x = tx; m.userData.z = tz; }
      m.userData.x += (tx - m.userData.x) * Math.min(1, dt * 14); m.userData.z += (tz - m.userData.z) * Math.min(1, dt * 14);
      m.position.set(m.userData.x, r[3], m.userData.z); m.rotation.y = r[4];
      m.userData.f.scale.set(1, 0.8 + Math.random() * 0.6, 1);
      if (V.fx) V.fx.emit(m.userData.x - Math.sin(r[4]) * 1.6, r[3], m.userData.z - Math.cos(r[4]) * 1.6, 0, 0.6, 0, Math.random() < 0.5 ? '#FFC040' : '#FF6A2A', 0.35, 0);
    });
  }
  function sync(pool, list, make, upd) {
    var seen = {};
    list.forEach(function (o) { var id = o[0]; seen[id] = 1; if (!pool[id]) pool[id] = make(); upd(pool[id], o); });
    for (var id in pool) if (!seen[id]) { V.world.scene.remove(pool[id]); delete pool[id]; }
  }

  function updateCamera(f, dt) {
    var cam = V.camera, S = f.S, src = f.P || S;
    if (V.camH === null) V.camH = f.h;
    V.camH = lerpA(V.camH, f.h, 1 - Math.exp(-(src.dd ? 3.5 : 5) * dt));
    var sh = Math.sin(V.camH), ch = Math.cos(V.camH);
    var por = V.portrait, dist = por ? 8.6 : 6.9, hgt = por ? 4.4 : 3.1;
    var tx = f.x - sh * dist, tz = f.z - ch * dist, ty = f.y + hgt;
    if (!V.camPos) V.camPos = { x: tx, y: ty, z: tz };
    var k = 1 - Math.exp(-20 * dt), cp = V.camPos;
    cp.x += (tx - cp.x) * k; cp.z += (tz - cp.z) * k; cp.y += (ty - cp.y) * (1 - Math.exp(-6 * dt));
    if (cp.y < f.y + 1.6) cp.y = f.y + 1.6;
    V.shake = Math.max(0, V.shake - dt * 1.8);
    var shk = V.shake * V.shake;
    cam.position.set(cp.x + (Math.random() - 0.5) * shk, cp.y + (Math.random() - 0.5) * shk, cp.z + (Math.random() - 0.5) * shk);
    var la = por ? 6 : 4;
    cam.lookAt(f.x + sh * la, f.y + (por ? 1.2 : 1.5), f.z + ch * la);
    var spd = Math.hypot(src.vx || 0, src.vz || 0);
    var base = por ? Math.min(88, 2 * Math.atan(Math.tan(36 * Math.PI / 180) / Math.max(0.4, V.ww / V.wh)) * 180 / Math.PI) : 64;
    var fov = base + spd * 0.2 + ((src.tb || 0) > 0 ? 8 : 0);
    if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
    V.world.sky.position.set(cp.x, 0, cp.z);
    if (V.world.stars) V.world.stars.position.set(cp.x, 0, cp.z);
    V.focus = f;
    V.spd = spd; V.tbOn = (src.tb || 0) > 0;
  }

  // traits de vitesse (calque 2D) : apparaissent au-delà de ~85 % de la vitesse max et en turbo
  function speedLines(f, dt) {
    var cv = V.q('.kt-fx'), g = cv.getContext('2d'), w = cv.width, h = cv.height;
    var it = f ? Math.max(0, Math.min(1, ((V.spd || 0) - 27) / 12)) : 0;
    if (V.tbOn) it = Math.max(it, 0.75);
    if (it < 0.04) { if (V.fxOn) { g.clearRect(0, 0, w, h); V.fxOn = false; } return; }
    V.fxOn = true;
    g.clearRect(0, 0, w, h);
    var cx = w / 2, cy = h * (V.portrait ? 0.45 : 0.42), R = Math.hypot(w, h) * 0.55, n = Math.round(10 + it * 22);
    g.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, r0 = R * (0.55 + Math.random() * 0.3), r1 = r0 + R * (0.15 + it * 0.3);
      g.strokeStyle = V.tbOn && i % 3 === 0 ? 'rgba(255,190,80,' + (0.35 + it * 0.4) + ')' : 'rgba(255,255,255,' + (0.18 + it * 0.4) + ')';
      g.lineWidth = 0.6 + Math.random() * 1.2;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
    }
  }

  function updateWorldFx(dt, now) {
    var W = V.world;
    if (W.padMesh) W.padMesh.material.opacity = 0.65 + Math.sin(now / 120) * 0.3;
    if (W.particles && V.camPos) {
      var pa = W.particles, arr = pa.pts.geometry.attributes.position, A = arr.array, cx = V.camPos.x, cz = V.camPos.z, cy = V.camPos.y;
      for (var i = 0; i < A.length; i += 3) {
        A[i + 1] -= pa.fall * dt; A[i] += Math.sin(now / 900 + i) * pa.sway * dt;
        if (A[i + 1] < cy - 12) A[i + 1] += 40; if (A[i + 1] > cy + 28) A[i + 1] -= 40;
        if (A[i] < cx - 60) A[i] += 120; if (A[i] > cx + 60) A[i] -= 120;
        if (A[i + 2] < cz - 60) A[i + 2] += 120; if (A[i + 2] > cz + 60) A[i + 2] -= 120;
      }
      arr.needsUpdate = true;
    }
  }

  function setH(key, sel, html) { if (V.hud[key] === html) return; V.hud[key] = html; V.q(sel).innerHTML = html; }

  function updateHud(s, sTime, dt, focus) {
    var me = myKart(s), n = s.k.length, q = V.q;
    if (me) {
      setH('pos', '.kt-pos', '<b>' + ord(me.rk) + '</b><small>/' + n + '</small>');
      setH('lap', '.kt-lap', 'Tour <b>' + Math.min(me.lap, s.L) + '</b>/' + s.L);
      var it = q('.kt-item');
      if (me.rl) {
        V.rlT += dt;
        var names = K.C.ITEMS, cur = names[Math.floor(V.rlT * 12) % names.length];
        setH('item', '.kt-item .kt-ico', ICO[cur]); setH('itemn', '.kt-item em', '…');
        it.className = 'kt-item roll';
      } else {
        V.rlT = 0;
        setH('item', '.kt-item .kt-ico', me.it ? ICO[me.it] : '<svg viewBox="0 0 64 64"><text x="32" y="44" text-anchor="middle" font-size="34" font-family="Bagel Fat One, Arial Black, sans-serif" fill="#1E1A3A" opacity=".45">?</text></svg>');
        setH('itemn', '.kt-item em', me.it ? ITEM_N[me.it] : 'Objet');
        it.className = 'kt-item' + (me.it ? ' ready' : ' empty');
      }
      var tgt = s.r.some(function (r) { return r[5] === V.ctx.me; });
      q('.kt-warn').classList.toggle('hidden', !tgt);
    }
    var raceT = Math.max(0, sTime);
    setH('time', '.kt-time', me && me.fin ? fmtT(me.fin) : fmtT(raceT));
    var big = '';
    if (sTime < 0) big = String(Math.ceil(-sTime));
    if (sTime < 0 && big !== V.cdLast) { V.ctx.sfx('tick'); V.ctx.tone(big === '1' ? 660 : 440, 0.12); }
    V.cdLast = big;
    setH('big', '.kt-big', big);
    q('.kt-big').classList.toggle('cd', sTime < 0);
    if (sTime < -0.4 && !V.helpShown) { V.helpShown = true; msg(V.touch ? 'Le kart roule tout seul :<br><small>glisse à gauche pour te décaler !</small>' : 'Le kart roule tout seul :<br><small>← → pour te décaler, Espace pour l’objet</small>', 2.6, 'help'); }
    if (V.msgT > 0) { V.msgT -= dt; if (V.msgT <= 0) q('.kt-msg').classList.remove('show'); }
    var showRes = s.done || (me && me.fin);
    q('.kt-res').classList.toggle('hidden', !showRes);
    q('.kt').classList.toggle('finished', !!showRes);
    if (showRes) {
      var rows = s.k.slice().sort(function (a, b) { return a.rk - b.rk; }).map(function (k) {
        var p = V.ctx.player(k.p) || { name: '?' };
        return '<li class="' + (k.p === V.ctx.me ? 'me' : '') + (k.rk === 1 ? ' gold' : '') + '" style="--pc:' + esc(p.color || '#888') + '"><b>' + k.rk + '</b>' + V.ctx.avatar(k.p, 30) +
          '<span>' + esc(p.name) + '</span><em>' + (k.fin ? fmtT(k.fin) : 'Tour ' + Math.min(k.lap, s.L) + '…') + '</em></li>';
      }).join('');
      var head = s.done ? 'Classement final' : (s.endIn >= 0 ? 'Fin de course dans ' + s.endIn + ' s' : 'Classement');
      var win = s.k.filter(function (k) { return k.rk === 1; })[0], wp = win && V.ctx.player(win.p);
      var sub = s.done && wp ? '<p>' + esc(wp.name) + ' gagne la course !</p>' : '';
      setH('res', '.kt-res', '<h3>' + head + '</h3>' + sub + '<ol>' + rows + '</ol>');
    }
    var endOn = s.endIn >= 0 && me && !me.fin && !s.done;
    q('.kt-end').classList.toggle('hidden', !endOn);
    if (endOn) setH('end', '.kt-end', 'Le 1<sup>er</sup> est arrivé ! Fin dans <b>' + s.endIn + '</b> s');
    if (V.frame % 3 === 0) drawMap(s);
  }

  /* ---------- mini-carte ---------- */
  function drawMapBase() {
    var T = V.T, cv = document.createElement('canvas'), W = 150, b = T.bounds, pad = 12;
    cv.width = W; cv.height = W;
    var sc = (W - pad * 2) / Math.max(b.x1 - b.x0, b.z1 - b.z0);
    var ox = (W - (b.x1 - b.x0) * sc) / 2, oz = (W - (b.z1 - b.z0) * sc) / 2;
    V.mapT = function (x, z) { return [W - (ox + (x - b.x0) * sc), oz + (z - b.z0) * sc]; };
    var g = cv.getContext('2d');
    g.lineJoin = 'round'; g.lineCap = 'round';
    function path() { g.beginPath(); T.p.forEach(function (p, i) { var m = V.mapT(p.x, p.z); if (i) g.lineTo(m[0], m[1]); else g.moveTo(m[0], m[1]); }); g.closePath(); }
    path(); g.strokeStyle = '#1E1A3A'; g.lineWidth = 10; g.stroke();
    path(); g.strokeStyle = '#FFF4E0'; g.lineWidth = 6; g.stroke();
    var s1 = V.mapT(T.p[0].x + T.p[0].nx * 11, T.p[0].z + T.p[0].nz * 11), s2 = V.mapT(T.p[0].x - T.p[0].nx * 11, T.p[0].z - T.p[0].nz * 11);
    g.strokeStyle = '#FF4F9A'; g.lineWidth = 3; g.beginPath(); g.moveTo(s1[0], s1[1]); g.lineTo(s2[0], s2[1]); g.stroke();
    V.mapBase = cv;
  }
  function drawMap(s) {
    var cv = V.q('.kt-map'); if (!cv || !V.mapBase) return;
    var g = cv.getContext('2d');
    g.clearRect(0, 0, 150, 150); g.drawImage(V.mapBase, 0, 0);
    s.k.slice().sort(function (a, b) { return b.rk - a.rk; }).forEach(function (k) {
      var p = V.ctx.player(k.p) || { color: '#999' }, mine = k.p === V.ctx.me;
      var x = k.x, z = k.z; if (mine && V.pred) { x = V.pred.x; z = V.pred.z; }
      var m = V.mapT(x, z);
      g.beginPath(); g.arc(m[0], m[1], mine ? 7 : 5, 0, Math.PI * 2);
      g.fillStyle = p.color || '#999'; g.fill(); g.lineWidth = mine ? 3 : 2; g.strokeStyle = mine ? '#FFFFFF' : '#1E1A3A'; g.stroke();
    });
    s.r.forEach(function (r) { var m = V.mapT(r[1], r[2]); g.fillStyle = '#E63946'; g.fillRect(m[0] - 2, m[1] - 2, 4, 4); });
  }

  function unmount() {
    if (!V) return;
    cancelAnimationFrame(V.raf);
    V.listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
    try {
      if (V.world) V.world.dispose();
      if (V.renderer) { V.renderer.dispose(); if (V.renderer.forceContextLoss) V.renderer.forceContextLoss(); }
    } catch (e) {}
    V.el.innerHTML = '';
    V = null;
  }

  Core.registerGame({
    id: 'kart', n: 'Turbo Galets',
    desc: 'Course de karts en 3 tours, conduite assistée : ton kart accélère et suit la piste tout seul, à toi de te placer ! Tiens les virages pour charger un turbo, ramasse les boîtes : turbo, flaque, fusée chercheuse, bulle.',
    how: 'Glisse à gauche (ou ← →) pour te décaler · Tiens les virages = turbo · Gros bouton (Espace) : objet',
    min: 2, max: 8, orient: 'any',
    options: [{ id: 'circuit', n: 'Circuit', choices: [['random', 'Aléatoire'], ['anneau', 'Anneau'], ['huit', 'Grand Huit'], ['col', 'Col des Cimes']] }],
    icon: '<svg viewBox="0 0 64 64"><path d="M8 40 L14 28 H36 L44 20 H52 L56 38 L50 44 H14 Z" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="31" cy="22" r="7" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3"/><circle cx="17" cy="45" r="7" fill="#2A2440" stroke="#1E1A3A" stroke-width="3"/><circle cx="47" cy="45" r="7" fill="#2A2440" stroke="#1E1A3A" stroke-width="3"/><path d="M2 30 H8 M0 36 H6" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/></svg>',
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave,
    snapshot: K.snapshot, bot: K.bot, botLevels: true,
    mount: mount, render: render, unmount: unmount,
    _test: K
  });
})(typeof window !== 'undefined' ? window : globalThis);
