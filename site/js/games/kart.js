/* Turbo Galets — course de karts 3D (id: kart). Logique : kart-core.js ; décor 3D : kart-view.js.
 * Hôte : physique arcade 60 Hz, snapshots 20 Hz. Client : prédiction légère de son kart + interpolation des autres.
 */
(function (global) {
  'use strict';
  var K = global.KartLib, KV = global.KartView;

  var ITEM_N = { turbo: 'Turbo', huile: 'Flaque d’huile', fusee: 'Fusée', bouclier: 'Bouclier', aimant: 'Aimant' };
  var ICO = {
    turbo: '<svg viewBox="0 0 64 64"><path d="M14 46 L30 32 L14 18 L24 18 L40 32 L24 46 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/><path d="M30 46 L46 32 L30 18 L40 18 L56 32 L40 46 Z" fill="#FF8A3D" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/></svg>',
    huile: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="46" rx="24" ry="9" fill="#2A2040" stroke="#1E1A3A" stroke-width="3.5"/><path d="M32 8 C40 22 44 28 44 34 A12 12 0 0 1 20 34 C20 28 24 22 32 8 Z" fill="#3B2F5C" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/><ellipse cx="27" cy="32" rx="3" ry="5" fill="#8C7FD1"/></svg>',
    fusee: '<svg viewBox="0 0 64 64"><path d="M12 52 L20 40 L24 44 Z" fill="#FFB020" stroke="#1E1A3A" stroke-width="3"/><path d="M22 42 C26 26 38 14 54 10 C50 26 38 38 22 42 Z" fill="#E63946" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/><circle cx="41" cy="23" r="4.5" fill="#BFE9FF" stroke="#1E1A3A" stroke-width="3"/><path d="M26 30 L16 32 L22 24 Z M34 38 L32 48 L40 42 Z" fill="#FFF4E0" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/></svg>',
    bouclier: '<svg viewBox="0 0 64 64"><path d="M32 6 L54 14 V30 C54 44 44 54 32 58 C20 54 10 44 10 30 V14 Z" fill="#7FE7FF" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/><path d="M32 14 L46 19 V30 C46 39 40 46 32 49 Z" fill="#FFFFFF" opacity=".7"/></svg>',
    aimant: '<svg viewBox="0 0 64 64"><path d="M14 10 H26 V34 A6 6 0 0 0 38 34 V10 H50 V34 A18 18 0 0 1 14 34 Z" fill="#FF4FD8" stroke="#1E1A3A" stroke-width="3.5" stroke-linejoin="round"/><path d="M14 10 H26 V18 H14 Z M38 10 H50 V18 H38 Z" fill="#E8ECF5" stroke="#1E1A3A" stroke-width="3"/><path d="M8 50 L14 46 M32 58 V52 M56 50 L50 46" stroke="#FFD23F" stroke-width="4" stroke-linecap="round"/></svg>'
  };
  function ord(n) { return n === 1 ? '1<sup>er</sup>' : n + '<sup>e</sup>'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtT(t) { t = Math.max(0, t); var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
  function lerpA(a, b, t) { return a + K.wrapA(b - a) * t; }

  /* ============================== CLIENT ============================== */
  var V = null;

  function mount(el, ctx) {
    el.innerHTML =
      '<div class="kt">' +
      ' <div class="kt-gl"></div>' +
      ' <div class="kt-hud">' +
      '  <div class="kt-tl"><div class="kt-pos"><b>–</b><small></small></div><div class="kt-lap">Tour <b>1</b>/3</div><div class="kt-time">0:00.0</div>' +
      '   <button class="kt-tilt hidden" type="button">Inclinaison : non</button></div>' +
      '  <button class="kt-item" type="button" aria-label="Utiliser l’objet"><span class="kt-ico"></span><em></em></button>' +
      '  <canvas class="kt-map" width="150" height="150"></canvas>' +
      '  <div class="kt-warn hidden">Fusée en approche !</div><div class="kt-end hidden"></div>' +
      '  <div class="kt-big"></div>' +
      '  <div class="kt-msg"></div>' +
      '  <div class="kt-res hidden"></div>' +
      '  <div class="kt-load">Chargement du circuit…</div>' +
      ' </div>' +
      ' <div class="kt-ctrl">' +
      '  <div class="kt-steer"><span class="kt-l">◀</span><span class="kt-r">▶</span></div>' +
      '  <div class="kt-btns"><button class="kt-brake" type="button">Frein</button><button class="kt-drift" type="button">Dérapage</button></div>' +
      ' </div>' +
      ' <div class="kt-keys">← → / Q D diriger · Espace déraper · Maj objet · ↓ / S freiner</div>' +
      '</div>';
    var q = function (s) { return el.querySelector(s); };
    var touch = ('ontouchstart' in global) || (global.matchMedia && matchMedia('(pointer: coarse)').matches);
    V = { el: el, ctx: ctx, q: q, snaps: [], world: null, THREE: null, renderer: null, camera: null, karts: {}, oils: {}, rockets: {},
      keys: {}, touchSteer: 0, touchB: 0, touchD: 0, tilt: false, tiltS: 0, lastSent: null, lastSentAt: 0, pred: null, predOK: false,
      raf: 0, last: performance.now(), camH: null, camPos: null, lastEv: -1, hud: {}, msgT: 0, fps: 60, pr: 1, frame: 0, ww: 0, wh: 0,
      wrongT: 0, touch: touch, cdLast: null, rlT: 0, spin: {}, vis: {}, listeners: [] };
    q('.kt').classList.toggle('touch', touch);
    if (document.body.classList.contains('dev')) global.__kt = V;
    if (touch && global.DeviceOrientationEvent) q('.kt-tilt').classList.remove('hidden');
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

  function bindControls() {
    var q = V.q;
    on(global, 'keydown', function (e) {
      var c = e.code;
      if (c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyE' || c === 'Enter') { if (!e.repeat) useItem(); e.preventDefault(); return; }
      if (/^(Arrow|Space|Key[WASDQZ])/.test(c)) { V.keys[c] = 1; if (/^(Arrow|Space)/.test(c)) e.preventDefault(); }
      if (e.key === 'q' || e.key === 'Q') V.keys.KeyA = 1;
      if (e.key === 'z' || e.key === 'Z') V.keys.KeyW = 1;
    });
    on(global, 'keyup', function (e) { delete V.keys[e.code]; if (e.key === 'q' || e.key === 'Q') delete V.keys.KeyA; if (e.key === 'z' || e.key === 'Z') delete V.keys.KeyW; });
    on(global, 'blur', function () { V.keys = {}; });
    // volant tactile : position du pouce dans la zone
    var steer = q('.kt-steer'), ptrs = {};
    function upd() {
      var r = steer.getBoundingClientRect(), s = 0, n = 0;
      for (var id in ptrs) { var dx = (ptrs[id] - (r.left + r.width / 2)) / (r.width * 0.22); s += Math.max(-1, Math.min(1, dx)); n++; }
      V.touchSteer = n ? Math.max(-1, Math.min(1, s / n)) : 0;
      steer.classList.toggle('pl', V.touchSteer < -0.2); steer.classList.toggle('pr', V.touchSteer > 0.2);
    }
    on(steer, 'pointerdown', function (e) { e.preventDefault(); try { steer.setPointerCapture(e.pointerId); } catch (x) {} ptrs[e.pointerId] = e.clientX; upd(); });
    on(steer, 'pointermove', function (e) { if (ptrs[e.pointerId] !== undefined) { ptrs[e.pointerId] = e.clientX; upd(); } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { on(steer, t, function (e) { delete ptrs[e.pointerId]; upd(); }); });
    function hold(btn, key) {
      var cnt = {};
      on(btn, 'pointerdown', function (e) { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (x) {} cnt[e.pointerId] = 1; V[key] = 1; btn.classList.add('on'); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { on(btn, t, function (e) { delete cnt[e.pointerId]; if (!Object.keys(cnt).length) { V[key] = 0; btn.classList.remove('on'); } }); });
    }
    hold(q('.kt-drift'), 'touchD'); hold(q('.kt-brake'), 'touchB');
    on(q('.kt-item'), 'pointerdown', function (e) { e.preventDefault(); useItem(); });
    on(q('.kt-ctrl'), 'contextmenu', function (e) { e.preventDefault(); });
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
      var ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b); // « haut » du monde dans le repère de l'appareil
      var ang = (global.screen && screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (global.orientation || 0);
      var up, right;
      if (ang === 90) { up = ux; right = -uy; } else if (ang === 270 || ang === -90) { up = -ux; right = uy; } else { up = uy; right = ux; }
      var wheel = -Math.atan2(right, up);
      var s = wheel / 0.42; if (Math.abs(s) < 0.08) s = 0;
      V.tiltS = Math.max(-1, Math.min(1, s));
    });
    on(global, 'resize', resize);
  }

  function useItem() {
    if (!V) return;
    var me = myKart(latest());
    if (me && me.it && !me.rl) { V.ctx.send({ t: 'use' }); V.q('.kt-item').classList.add('used'); setTimeout(function () { if (V) V.q('.kt-item').classList.remove('used'); }, 250); }
    else if (V.ctx) V.ctx.sfx('error');
  }

  function curInput() {
    var k = V.keys;
    var s = ((k.ArrowRight || k.KeyD) ? 1 : 0) - ((k.ArrowLeft || k.KeyA || k.KeyQ) ? 1 : 0);
    if (!s) s = V.touchSteer;
    if (!s && V.tilt) s = V.tiltS;
    return { s: Math.round(s * 20) / 20, b: (k.ArrowDown || k.KeyS || V.touchB) ? 1 : 0, d: (k.Space || V.touchD || k.ShiftKeyDrift) ? 1 : 0 };
  }
  function iAmBot() { var p = V.ctx.player(V.ctx.me); return !!(p && p.bot); }
  function sendInput(inp, now) {
    if (iAmBot()) return;
    var key = inp.s + '|' + inp.b + '|' + inp.d;
    if (key !== V.lastSent || now - V.lastSentAt > 350) { V.lastSent = key; V.lastSentAt = now; V.ctx.send({ t: 'in', s: inp.s, b: inp.b, d: inp.d }); }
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
    V.ww = w; V.wh = h;
    V.renderer.setSize(w, h); V.camera.aspect = w / h; V.camera.updateProjectionMatrix();
  }

  function latest() { return V && V.snaps.length ? V.snaps[V.snaps.length - 1].s : null; }
  function myKart(s) { if (!s) return null; for (var i = 0; i < s.k.length; i++) if (s.k[i].p === V.ctx.me) return s.k[i]; return null; }

  function buildWorld() {
    var s = latest(), THREE = V.THREE;
    V.T = K.track(s.c);
    var theme = (global.Themes && Themes.get(s.th)) || V.ctx.theme;
    V.theme = theme;
    V.world = KV.build(THREE, V.T, theme);
    V.E = K.env(s.th);
    V.q('.kt-load').classList.add('hidden');
    V.q('.kt').dataset.th = s.th;
    drawMapBase();
  }

  function kartView(pid) {
    if (V.karts[pid]) return V.karts[pid];
    var p = V.ctx.player(pid) || { name: '?', color: '#999', skin: 'robot' };
    var kv = KV.makeKart(V.THREE, V.world, p, pid === V.ctx.me);
    kv.vis = { spin: 0, dr: 0, hop: 0, lastDd: 0, land: 0, roll: 0, y: 0, lastAir: 0 };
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
    if (V.lastEv < 0) { V.lastEv = s.ev.length ? s.ev[s.ev.length - 1].n : 0; return; }
    s.ev.forEach(function (e) {
      if (e.n <= V.lastEv) return;
      V.lastEv = e.n;
      var mine = e.p === me;
      if (e.k === 'go') { sfx('go'); msg('Partez !', 0.9, 'go'); }
      else if (e.k === 'item' && mine) sfx('ding');
      else if (e.k === 'box' && mine) sfx('tap');
      else if (e.k === 'use' && mine) sfx(e.i === 'turbo' || e.i === 'fusee' ? 'whoosh' : 'play');
      else if (e.k === 'hit' && mine) { sfx('bad'); V.ctx.vibrate([80, 40, 120]); msg(e.i === 'fusee' ? 'Fusée reçue !' : 'Ça glisse !', 1.1, 'bad'); }
      else if (e.k === 'block' && mine) { sfx('alert'); msg('Bouclier !', 0.9); }
      else if (e.k === 'lap' && mine) { sfx('ding'); msg(+e.i === s.L ? 'Dernier tour !' : 'Tour ' + e.i + '/' + s.L, 1.4); }
      else if (e.k === 'fin') { if (mine) { sfx('fanfare'); V.ctx.vibrate(200); msg('Arrivée ! ' + ord(+e.i), 2.5, 'go'); } else sfx('tick'); }
    });
  }

  function msg(html, dur, cls) {
    var m = V.q('.kt-msg'); m.innerHTML = html; m.className = 'kt-msg show ' + (cls || ''); V.msgT = dur;
  }

  function toKart(S) {
    return { x: S.x, z: S.z, y: S.y, vy: S.vy, h: S.h, vx: S.vx, vz: S.vz, f: S.vx * Math.sin(S.h) + S.vz * Math.cos(S.h), air: !!S.a, si: S.si, lat: 0, ts: 0, prog: 0,
      dd: S.dd, dl: S.dl, dc: S.dl === 2 ? 2.05 : S.dl === 1 ? 0.95 : 0, tb: S.tb, sp: S.sp, mg: S.mg, shd: S.sh ? 1 : 0, off: !!S.off, hop: 0, cat: 1 };
  }
  function predictable(s, S) { return S && !iAmBot() && s.t >= 0 && !S.fin && !s.done; }

  function reconcile(s) {
    var S = myKart(s);
    if (!predictable(s, S)) { V.pred = null; return; }
    var T = V.T;
    var ghost = toKart(S); K.locate(T, ghost); ghost.ts = T.p[ghost.si].s;
    var ping = (global.Net && Net.mode === 'client' && Net.ping) ? Net.ping : 0;
    var lat = Math.min(0.25, ping / 2000 + 0.03), inp = curInput();
    for (var t = 0; t < lat; t += 1 / 60) K.stepKart(ghost, inp, Math.min(1 / 60, lat - t), T, V.E);
    var P = V.pred;
    if (!P) { V.pred = ghost; return; }
    var ex = ghost.x - P.x, ez = ghost.z - P.z, d = Math.hypot(ex, ez);
    if (d > 7 || Math.abs(ghost.y - P.y) > 4) { ghost.dd = P.dd; ghost.dc = P.dc; ghost.dl = P.dl; V.pred = ghost; return; }
    var a = 0.22;
    P.x += ex * a; P.z += ez * a; P.h += K.wrapA(ghost.h - P.h) * a;
    P.vx += (ghost.vx - P.vx) * 0.3; P.vz += (ghost.vz - P.vz) * 0.3;
    if (S.tb > P.tb + 0.2) P.tb = S.tb;
    P.sp = S.sp; P.mg = S.mg; P.shd = S.sh ? 1 : 0;
    if (S.sp > 0) { P.dd = 0; P.dl = 0; P.dc = 0; }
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
    // prédiction locale
    if (P) {
      P.acc = (P.acc || 0) + dt;
      var prevDl = P.dl, prevTb = P.tb;
      while (P.acc >= 1 / 60) { P.acc -= 1 / 60; K.stepKart(P, inp, 1 / 60, T, E); }
      if (P.tb > prevTb + 0.3 && prevDl > 0) { V.ctx.sfx('whoosh'); V.ctx.vibrate(30); }
    }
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
      poseKart(kv, st, dt, now);
      if (S.p === me) focus = st;
    });
    for (var pid in V.karts) if (V.karts[pid].seen !== V.frame) { V.karts[pid].root.visible = false; V.karts[pid].shadow.visible = false; }
    if (!focus && s.k.length) { var lead = s.k.slice().sort(function (a, b) { return a.rk - b.rk; })[0]; focus = interp(lead.p, rt); }
    updateObjects(s, dt, now);
    if (focus) updateCamera(focus, dt);
    updateWorldFx(dt, now);
    updateHud(s, sTime, dt, focus);
    V.renderer.render(V.world.scene, V.camera);
  }

  function poseKart(kv, st, dt, now) {
    var S = st.S, vis = kv.vis, src = st.P || S;
    kv.root.visible = !kv.hide;
    kv.root.position.set(st.x, st.y, st.z);
    kv.root.rotation.y = st.h;
    // effets visuels
    var dd = src.dd || 0, dl = src.dl || 0, tb = src.tb || 0, sp = src.sp || 0;
    if (dd && !vis.lastDd) vis.hop = 0.28;
    vis.lastDd = dd;
    if (vis.hop > 0) vis.hop -= dt;
    var air = st.P ? st.P.air : S.a;
    if (vis.lastAir && !air) vis.land = 0.25;
    vis.lastAir = air;
    if (vis.land > 0) vis.land -= dt;
    vis.dr += ((dd ? dd * -0.42 : 0) - vis.dr) * Math.min(1, dt * 8);
    if (sp > 0) vis.spin += dt * 15; else if (vis.spin) { var tgt = Math.round(vis.spin / (Math.PI * 2)) * Math.PI * 2; vis.spin += (tgt - vis.spin) * Math.min(1, dt * 10); if (Math.abs(tgt - vis.spin) < 0.01) vis.spin = 0; }
    var steer = st.P ? curInput().s : 0;
    vis.roll += ((dd ? dd * 0.1 : steer * 0.06) - vis.roll) * Math.min(1, dt * 6);
    kv.body.rotation.set(air ? -0.12 : 0, vis.dr + vis.spin, vis.roll);
    var hopY = vis.hop > 0 ? Math.sin((vis.hop / 0.28) * Math.PI) * 0.45 : 0;
    var sq = vis.land > 0 ? 1 - Math.sin((vis.land / 0.25) * Math.PI) * 0.18 : 1;
    kv.body.position.y = hopY; kv.body.scale.set(1 + (1 - sq) * 0.6, sq, 1);
    kv.flame.visible = tb > 0;
    if (tb > 0) { var fl = 0.8 + Math.random() * 0.5; kv.flame.scale.set(1, 1, fl); kv.flameM.color.setHex(tb > 1.2 ? 0xFF6A2A : 0xFFB020); }
    kv.sparks.visible = !!dd;
    if (dd) { kv.sparkM.color.setHex(dl === 2 ? 0xFF8A2A : dl === 1 ? 0x3DF5FF : 0xFFFFFF); var sc = 0.6 + Math.random() * 0.6 + dl * 0.25; kv.sparks.children.forEach(function (c) { c.scale.set(sc, sc, sc); c.rotation.y += dt * 20; }); }
    kv.shield.visible = !!(src.shd || S.sh); if (kv.shield.visible) kv.shield.rotation.y += dt * 1.5;
    kv.magnet.visible = (src.mg || 0) > 0; if (kv.magnet.visible) { var mp = 1 + Math.sin(now / 80) * 0.12; kv.magnet.scale.set(mp, mp, mp); }
    // ombre au sol
    var gy = st.y;
    if (air && V.T) { var o = { x: st.x, z: st.z, y: st.y, si: S.si }; gy = K.locate(V.T, o); }
    kv.shadow.visible = true;
    kv.shadow.position.set(st.x, gy + 0.12, st.z); kv.shadow.rotation.z = st.h;
    var shs = air ? Math.max(0.4, 1 - (st.y - gy) * 0.12) : 1; kv.shadow.scale.set(shs, shs, 1);
  }

  function updateObjects(s, dt, now) {
    var W = V.world, THREE = V.THREE;
    // boîtes
    W.boxes.forEach(function (g, i) {
      var on = s.b.charAt(i) === '1', u = g.userData;
      u.s += ((on ? 1 : 0) - u.s) * Math.min(1, dt * 6);
      g.visible = u.s > 0.03; g.scale.setScalar(Math.max(0.01, u.s));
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
    V.camH = lerpA(V.camH, f.h, 1 - Math.exp(-(src.dd ? 3.2 : 5.5) * dt));
    var sh = Math.sin(V.camH), ch = Math.cos(V.camH);
    var dist = 6.8, hgt = 3.0;
    var tx = f.x - sh * dist, tz = f.z - ch * dist, ty = f.y + hgt;
    if (!V.camPos) V.camPos = { x: tx, y: ty, z: tz };
    var k = 1 - Math.exp(-24 * dt), cp = V.camPos;
    cp.x += (tx - cp.x) * k; cp.z += (tz - cp.z) * k; cp.y += (ty - cp.y) * (1 - Math.exp(-6 * dt));
    if (cp.y < f.y + 1.6) cp.y = f.y + 1.6;
    cam.position.set(cp.x, cp.y, cp.z);
    cam.lookAt(f.x + sh * 4, f.y + 1.5, f.z + ch * 4);
    var spd = Math.hypot(src.vx || 0, src.vz || 0);
    var fov = 66 + spd * 0.22 + ((src.tb || 0) > 0 ? 7 : 0);
    if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
    V.world.sky.position.set(cp.x, 0, cp.z);
    if (V.world.stars) V.world.stars.position.set(cp.x, 0, cp.z);
    V.focus = f;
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
      // objet
      var it = q('.kt-item');
      if (me.rl) {
        V.rlT += dt;
        var names = K.C.ITEMS, cur = names[Math.floor(V.rlT * 12) % names.length];
        setH('item', '.kt-item .kt-ico', ICO[cur]); setH('itemn', '.kt-item em', '…');
        it.className = 'kt-item roll';
      } else {
        V.rlT = 0;
        setH('item', '.kt-item .kt-ico', me.it ? ICO[me.it] : '');
        setH('itemn', '.kt-item em', me.it ? ITEM_N[me.it] : (V.touch ? 'Objet' : ''));
        it.className = 'kt-item' + (me.it ? ' ready' : ' empty');
      }
      // mauvais sens
      if (focus && V.T && s.t > 0 && !me.fin) {
        var p = V.T.p[me.si], dir = Math.sin(focus.h) * p.tx + Math.cos(focus.h) * p.tz, spd = (focus.P ? Math.hypot(focus.P.vx, focus.P.vz) : 10);
        V.wrongT = dir < -0.3 && spd > 3 ? V.wrongT + dt : 0;
      }
      // fusée qui me vise
      var tgt = s.r.some(function (r) { return r[5] === V.ctx.me; });
      q('.kt-warn').classList.toggle('hidden', !tgt);
    }
    var raceT = Math.max(0, sTime);
    setH('time', '.kt-time', me && me.fin ? fmtT(me.fin) : fmtT(raceT));
    // compte à rebours
    var big = '';
    if (sTime < 0) big = String(Math.ceil(-sTime));
    else if (V.wrongT > 0.8) big = '<span class="wrong">Demi-tour !</span>';
    if (sTime < 0 && big !== V.cdLast) { V.ctx.sfx('tick'); }
    V.cdLast = big;
    setH('big', '.kt-big', big);
    q('.kt-big').classList.toggle('cd', sTime < 0);
    if (V.msgT > 0) { V.msgT -= dt; if (V.msgT <= 0) q('.kt-msg').classList.remove('show'); }
    // résultats
    var showRes = s.done || (me && me.fin);
    q('.kt-res').classList.toggle('hidden', !showRes);
    if (showRes) {
      var rows = s.k.slice().sort(function (a, b) { return a.rk - b.rk; }).map(function (k) {
        var p = V.ctx.player(k.p) || { name: '?' };
        return '<li class="' + (k.p === V.ctx.me ? 'me' : '') + '" style="--pc:' + esc(p.color || '#888') + '"><b>' + k.rk + '</b>' + V.ctx.avatar(k.p, 30) +
          '<span>' + esc(p.name) + '</span><em>' + (k.fin ? fmtT(k.fin) : 'Tour ' + Math.min(k.lap, s.L) + '…') + '</em></li>';
      }).join('');
      var head = s.done ? 'Classement' : (s.endIn >= 0 ? 'Fin de course dans ' + s.endIn + ' s' : 'Classement');
      setH('res', '.kt-res', '<h3>' + head + '</h3><ol>' + rows + '</ol>');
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
    path(); g.strokeStyle = '#1E1A3A'; g.lineWidth = 9; g.stroke();
    path(); g.strokeStyle = '#FFF4E0'; g.lineWidth = 5; g.stroke();
    // partie haute (pont) plus claire
    var s0 = V.mapT(T.p[0].x, T.p[0].z), s1 = V.mapT(T.p[0].x + T.p[0].nx * 9, T.p[0].z + T.p[0].nz * 9), s2 = V.mapT(T.p[0].x - T.p[0].nx * 9, T.p[0].z - T.p[0].nz * 9);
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
      g.beginPath(); g.arc(m[0], m[1], mine ? 6.5 : 4.5, 0, Math.PI * 2);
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
    desc: 'Course de karts en 3 tours ! Déraper dans les virages charge un mini-turbo. Ramasse les boîtes pour des objets : turbo, flaque d’huile, fusée, bouclier, aimant.',
    min: 2, max: 8, orient: 'landscape',
    options: [{ id: 'circuit', n: 'Circuit', choices: [['random', 'Aléatoire'], ['anneau', 'Anneau'], ['huit', 'Grand Huit'], ['col', 'Col des Cimes']] }],
    icon: '<svg viewBox="0 0 64 64"><path d="M8 40 L14 28 H36 L44 20 H52 L56 38 L50 44 H14 Z" fill="#FF4F9A" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="31" cy="22" r="7" fill="#FFD23F" stroke="#1E1A3A" stroke-width="3"/><circle cx="17" cy="45" r="7" fill="#2A2440" stroke="#1E1A3A" stroke-width="3"/><circle cx="47" cy="45" r="7" fill="#2A2440" stroke="#1E1A3A" stroke-width="3"/><path d="M2 30 H8 M0 36 H6" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/></svg>',
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave,
    snapshot: K.snapshot, bot: K.bot, botLevels: true,
    mount: mount, render: render, unmount: unmount,
    _test: K
  });
})(typeof window !== 'undefined' ? window : globalThis);
