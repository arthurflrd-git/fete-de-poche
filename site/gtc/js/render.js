/* Grand Thune City — rendu de la ville (Canvas 2D, vue de dessus avec perspective des immeubles façon maquette).
 * Direction artistique : coucher de soleil néon, contours épais, couleurs franches. Aucune image externe.
 */
var BetonRender = (function () {
  'use strict';
  var cv, ctx, W = 1, H = 1, dpr = 1, cam = { x: 0, y: 0, z: 1, sx: 0, sy: 0 }, shake = 0, fx = [], skids = [], texts = [];
  var CAMZ = 1150, OUT = '#160F24', T = 32, glow = null, visB = [];
  var V = function () { return BetonVille; };
  var X = function () { return typeof BetonEmpire !== 'undefined' ? BetonEmpire : null; };
  var SUN = { x: 6, y: 8 }, rain = [], flash = 0, perf = { low: false };

  function init(canvas) { cv = canvas; ctx = cv.getContext('2d'); glow = makeGlow(); resize(); }
  function resize() {
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, cv.clientWidth); H = Math.max(1, cv.clientHeight);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  function makeGlow() {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  }
  var tintCache = {};
  function tinted(col) {
    if (tintCache[col]) return tintCache[col];
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d'); g.drawImage(glow, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, 128, 128);
    tintCache[col] = c; return c;
  }
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (amt > 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  var shadeCache = {};
  function sh(hex, amt) { var k = hex + amt; return shadeCache[k] || (shadeCache[k] = shade(hex, amt)); }

  /* ---------- caméra ---------- */
  function span() { return Math.max(430, Math.min(W, H) * 0.62); }
  function updateCamera(st, dt, demo) {
    var tx, ty, spd = 0;
    if (demo) { tx = demo.x; ty = demo.y; }
    else {
      var rt = st.rt, pc = rt.playerCar;
      if (pc && st.player.car) { spd = Math.abs(pc.v); tx = pc.x + Math.cos(pc.a) * pc.v * 0.45; ty = pc.y + Math.sin(pc.a) * pc.v * 0.45; }
      else { tx = st.player.x; ty = st.player.y; }
    }
    var wantZ = Math.min(W, H) / (span() * (1 + Math.min(0.45, spd / 600)));
    if (!cam.init) { cam.x = tx; cam.y = ty; cam.z = wantZ; cam.init = true; }
    var k = Math.min(1, dt * 4);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (wantZ - cam.z) * Math.min(1, dt * 1.5);
    shake = Math.max(0, shake - dt * 18);
  }
  function addShake(n) { shake = Math.min(14, shake + n); }
  function toWorld(sx, sy) { return { x: (sx - W / 2) / cam.z + cam.x, y: (sy - H / 2) / cam.z + cam.y }; }
  function toScreen(x, y) { return { x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + H / 2 }; }
  function proj(x, y, z) { var k = CAMZ / (CAMZ - z); return { x: cam.x + (x - cam.x) * k, y: cam.y + (y - cam.y) * k }; }

  /* ---------- effets ---------- */
  function particle(o) { if (fx.length < 400) fx.push(o); }
  function burst(x, y, n, col, spd, life, size, type) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = spd * (0.3 + Math.random() * 0.7);
      particle({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.4), max: life, size: size, col: col, type: type || 'spark' });
    }
  }
  function floatText(x, y, txt, col) { texts.push({ x: x, y: y, txt: txt, col: col || '#FFD23F', life: 1.4 }); if (texts.length > 30) texts.shift(); }
  function onEvent(st, e) {
    var d = e.data;
    switch (e.type) {
      case 'crash': burst(d.x, d.y, 6 + d.f * 10, '#FFD23F', 160 + d.f * 200, 0.4, 3); addShake(3 + d.f * 8); break;
      case 'hit': burst(d.x, d.y, 6, '#FFF4E0', 120, 0.35, 2.5); break;
      case 'ko': for (var i = 0; i < 5; i++) particle({ x: d.x, y: d.y - 10, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 40, life: 0.8, max: 0.8, size: 5, col: '#FFD23F', type: 'star' }); break;
      case 'spark': burst(d.x, d.y, 4, '#FFE66D', 140, 0.25, 2); break;
      case 'shot': particle({ x: d.x, y: d.y, vx: 0, vy: 0, life: 0.06, max: 0.06, size: 14, col: '#FFF1A8', type: 'flash', a: d.a }); if (d.from === 'player') addShake(1.2); break;
      case 'carDead':
        burst(d.x, d.y, 18, '#FF8A3D', 220, 0.6, 5); burst(d.x, d.y, 10, '#FFD23F', 160, 0.5, 4);
        for (var j = 0; j < 8; j++) particle({ x: d.x + (Math.random() - 0.5) * 20, y: d.y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 1.6, max: 1.6, size: 14 + Math.random() * 10, col: '#3A3348', type: 'smoke' });
        addShake(12); break;
      case 'loot': floatText(d.x, d.y - 20, '+' + d.amount + ' €', '#7CFFB2'); break;
      case 'hurt': addShake(2.5); break;
      case 'swing': particle({ x: d.x + Math.cos(d.a) * 18, y: d.y + Math.sin(d.a) * 18, vx: 0, vy: 0, life: 0.15, max: 0.15, size: 16, col: '#FFFFFF', type: 'swing', a: d.a }); break;
      case 'heist': var pp = V().playerPos(st); floatText(pp.x, pp.y - 30, '+' + Math.round(d.amount) + ' €', '#7CFFB2'); break;
      case 'gold': burst(d.x, d.y, 22, '#FFD23F', 220, 0.7, 5); floatText(d.x, d.y - 20, d.n + '/' + d.total, '#FFD23F'); break;
      case 'raceCp': var rp = V().playerPos(st); burst(rp.x, rp.y, 16, '#5EF0FF', 200, 0.5, 4); break;
      case 'storyOk': case 'turfWin': var sp = V().playerPos(st); for (var cf = 0; cf < 40; cf++) particle({ x: sp.x, y: sp.y, vx: (Math.random() - 0.5) * 420, vy: (Math.random() - 0.5) * 420, life: 1.4, max: 1.4, size: 6, col: ['#FF3D8B', '#FFD23F', '#5EF0FF', '#3DFFA2'][cf % 4], type: 'confetti', a: Math.random() * 6 }); break;
      case 'jobStep': if (d.money) { var jp = V().playerPos(st); floatText(jp.x, jp.y - 30, '+' + d.money + ' €', '#7CFFB2'); } break;
    }
  }
  function stepFx(st, dt) {
    var out = [];
    for (var i = 0; i < fx.length; i++) {
      var p = fx[i]; p.life -= dt; if (p.life <= 0) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'smoke') { p.vx *= 0.97; p.vy = p.vy * 0.97 - 8 * dt; p.size += dt * 10; }
      else if (p.type === 'foam') { p.size += dt * 14; p.vx *= 0.95; p.vy *= 0.95; }
      else if (p.type === 'confetti') { p.vx *= 0.94; p.vy = p.vy * 0.94 + 60 * dt; p.a += dt * 8; }
      else { p.vx *= 0.9; p.vy *= 0.9; }
      out.push(p);
    }
    fx = out;
    for (var j = texts.length - 1; j >= 0; j--) { texts[j].life -= dt; texts[j].y -= dt * 30; if (texts[j].life <= 0) texts.splice(j, 1); }
    // traces de pneus et fumée des voitures abîmées
    var cars = st.rt.cars;
    for (var k = 0; k < cars.length; k++) {
      var c = cars[k];
      var CC = V().CARS[c.type];
      if (CC.boat) {
        if (Math.abs(c.v) > 40 && Math.random() < dt * 30) { var bk = -CC.len * 0.5; particle({ x: c.x + Math.cos(c.a) * bk + (Math.random() - 0.5) * 8, y: c.y + Math.sin(c.a) * bk + (Math.random() - 0.5) * 8, vx: -Math.cos(c.a) * 20, vy: -Math.sin(c.a) * 20, life: 1.6, max: 1.6, size: 5, col: '#FFFFFF', type: 'foam' }); }
        continue;
      }
      if (c.boost > 0 && Math.random() < dt * 40) { var bb = -CC.len * 0.55; particle({ x: c.x + Math.cos(c.a) * bb, y: c.y + Math.sin(c.a) * bb, vx: -Math.cos(c.a) * 120, vy: -Math.sin(c.a) * 120, life: 0.25, max: 0.25, size: 5, col: Math.random() < 0.5 ? '#5EF0FF' : '#FFFFFF', type: 'spark' }); }
      if (c.skid && Math.abs(c.v) > 30) {
        var C = CC, fx0 = Math.cos(c.a), fy0 = Math.sin(c.a), bx = c.x - fx0 * C.len * 0.32, by = c.y - fy0 * C.len * 0.32;
        for (var s = -1; s <= 1; s += 2) skids.push({ x: bx - fy0 * C.wid * 0.38 * s, y: by + fx0 * C.wid * 0.38 * s, a: c.a, t: 8 });
      }
      if ((c.hp < c.maxhp * 0.35 || c.burnT > 0) && Math.random() < dt * (c.hp <= 0 ? 14 : 6)) {
        particle({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 20, vy: -10 - Math.random() * 20, life: 1.2, max: 1.2, size: 8 + Math.random() * 6, col: c.hp <= 0 ? '#2A2233' : '#8C8496', type: 'smoke' });
        if (c.burnT > 0 && Math.random() < 0.5) particle({ x: c.x + (Math.random() - 0.5) * 14, y: c.y + (Math.random() - 0.5) * 10, vx: 0, vy: -30, life: 0.4, max: 0.4, size: 6, col: '#FF8A3D', type: 'spark' });
      }
    }
    if (skids.length > 500) skids.splice(0, skids.length - 500);
    for (var m = 0; m < skids.length; m++) skids[m].t -= dt;
    while (skids.length && skids[0].t <= 0) skids.shift();
  }

  /* ---------- sol ---------- */
  var GCOL = {};
  GCOL[1] = ['#2F2A3D', '#33303A', '#2F2C38', '#2F2C38', '#33303A'];        // route par quartier
  GCOL[2] = ['#8C82A6', '#8E949C', '#B5A892', '#C9BFA8', '#99928A'];        // trottoir
  GCOL[3] = ['#4F9C4C', '#4F9C4C', '#5BA650', '#6DBE5C', '#6A8F4A'];        // herbe
  GCOL[6] = ['#4B4263', '#55606A', '#8E8676', '#B9B09A', '#5E584F'];        // dalle / cour
  GCOL[5] = ['#2C8FB8', '#2470A0', '#3FB6D6', '#45C8E8', '#2C8FB8'];        // eau
  /* Île du large (vue 2D de secours) : tuiles, bâtiments et tremplins à plat. */
  var ICOL = { 1: '#8A7F74', 2: '#A9814F', 3: '#5FA656', 6: '#CDBB94' };
  function dessinIle(x0, y0, x1, y1) {
    var L = V().a('large') ? BetonLarge : null; if (!L) return; var I = L.ILE, k;
    if (x1 > I.x0 * T && x0 < (I.x0 + I.W) * T) {
      for (var y = Math.max(0, Math.floor(y0 / T) - I.y0); y < Math.min(I.H, Math.ceil(y1 / T) - I.y0); y++) for (var x = Math.max(0, Math.floor(x0 / T) - I.x0); x < Math.min(I.W, Math.ceil(x1 / T) - I.x0); x++) {
        var v = I.tiles[y * I.W + x]; if (v === 5) continue; ctx.fillStyle = v === 3 && L.marge(x + 0.5, y + 0.5) < 1.4 ? '#E8D29A' : ICOL[v] || '#8A7F74'; ctx.fillRect((I.x0 + x) * T, (I.y0 + y) * T, T + 0.6, T + 0.6);
      }
      L.BATS.forEach(function (b) { ctx.fillStyle = b.t; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.fillRect((I.x0 + b.u) * T, (I.y0 + b.v) * T, b.w * T, b.h * T); ctx.strokeRect((I.x0 + b.u) * T, (I.y0 + b.v) * T, b.w * T, b.h * T); });
    }
    for (k = 0; k < L.RAMPES.length; k++) { var r = L.RAMPES[k]; if (r.x < x0 - 60 || r.x > x1 + 60 || r.y < y0 - 60 || r.y > y1 + 60) continue; ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.a); ctx.fillStyle = '#FF8A3D'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.fillRect(-r.l / 2, -r.w / 2, r.l, r.w); ctx.strokeRect(-r.l / 2, -r.w / 2, r.l, r.w); ctx.fillStyle = '#FFF4E0'; ctx.beginPath(); ctx.moveTo(r.l / 2 - 6, 0); ctx.lineTo(-4, -10); ctx.lineTo(-4, 10); ctx.fill(); ctx.restore(); }
  }
  function drawAvion(c, t, C, dead) {
    var L = C.len, k = 1 + (c.h || 0) / 500, b = c.type === 'martinet' ? 0.95 : 1.05; ctx.fillStyle = 'rgba(12,8,24,.3)'; ctx.beginPath(); ctx.ellipse(c.x + (c.h || 0) * 0.4, c.y + (c.h || 0) * 0.5, L * 0.7, L * 0.5, c.a, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.scale(k, k); ctx.strokeStyle = OUT; ctx.lineWidth = 2.4;
    ctx.fillStyle = '#F4F1EA'; roundRect(-L * 0.3, -12, L * 0.7, 6, 3); ctx.fill(); ctx.stroke(); roundRect(-L * 0.3, 6, L * 0.7, 6, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dead ? '#2A2430' : c.col; roundRect(-4, -L * b, 16, L * b * 2, 6); ctx.fill(); ctx.stroke(); roundRect(-L * 0.62, -L * 0.3, 10, L * 0.6, 4); ctx.fill(); ctx.stroke(); roundRect(-L * 0.6, -4, L * 1.1, 8, 4); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function drawGround(st, x0, y0, x1, y1, t) {
    var c = V().city(), Wt = c.W;
    var tx0 = Math.max(0, Math.floor(x0 / T)), ty0 = Math.max(0, Math.floor(y0 / T)), tx1 = Math.min(Wt - 1, Math.floor(x1 / T)), ty1 = Math.min(Wt - 1, Math.floor(y1 / T));
    var groups = {};
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) {
      var i = ty * Wt + tx, v = c.tiles[i]; if (v === 4) v = 6;
      var key = v * 8 + c.dist[i];
      (groups[key] || (groups[key] = [])).push(tx, ty);
    }
    for (var k in groups) {
      var v2 = (k / 8) | 0, d = k % 8, arr = groups[k];
      ctx.fillStyle = GCOL[v2][d];
      ctx.beginPath();
      for (var j = 0; j < arr.length; j += 2) ctx.rect(arr[j] * T, arr[j + 1] * T, T + 0.6, T + 0.6);
      ctx.fill();
    }
    dessinIle(x0, y0, x1, y1);
    // reflets sur l'eau
    ctx.strokeStyle = 'rgba(200,245,255,.35)'; ctx.lineWidth = 2; ctx.beginPath();
    for (var ty2 = ty0; ty2 <= ty1; ty2++) for (var tx2 = tx0; tx2 <= tx1; tx2++) {
      if (c.tiles[ty2 * Wt + tx2] !== 5) continue;
      var ph = Math.sin(t * 1.5 + tx2 * 1.7 + ty2 * 2.3);
      if (ph > 0.3) { ctx.moveTo(tx2 * T + 6 + ph * 6, ty2 * T + 12); ctx.lineTo(tx2 * T + 16 + ph * 6, ty2 * T + 12); }
    }
    ctx.stroke();
    // bordures de trottoir
    var P = c.P, NB = c.NB;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,14,34,.55)';
    for (var by = 0; by < NB; by++) for (var bx = 0; bx < NB; bx++) {
      var ox = (bx * P + 2) * T, oy = (by * P + 2) * T, s = 12 * T;
      if (ox > x1 || oy > y1 || ox + s < x0 || oy + s < y0) continue;
      ctx.strokeRect(ox, oy, s, s);
    }
    // marquages : lignes centrales et passages piétons
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,63,.85)'; ctx.lineWidth = 2; ctx.setLineDash([16, 14]);
    ctx.beginPath();
    for (var n = 0; n <= NB; n++) {
      var cy = (n * P + 1) * T;
      if (cy >= y0 - T && cy <= y1 + T) for (var m = 0; m < NB; m++) { var a = (m * P + 2) * T + 6, b = ((m + 1) * P) * T - 6; if (b < x0 || a > x1) continue; ctx.moveTo(a, cy); ctx.lineTo(b, cy); }
      var cx = (n * P + 1) * T;
      if (cx >= x0 - T && cx <= x1 + T) for (var m2 = 0; m2 < NB; m2++) { var a2 = (m2 * P + 2) * T + 6, b2 = ((m2 + 1) * P) * T - 6; if (b2 < y0 || a2 > y1) continue; ctx.moveTo(cx, a2); ctx.lineTo(cx, b2); }
    }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(245,240,255,.75)';
    for (var ni = 0; ni <= NB; ni++) for (var nj = 0; nj <= NB; nj++) {
      var nx = (ni * P + 1) * T, ny = (nj * P + 1) * T;
      if (nx < x0 - 100 || nx > x1 + 100 || ny < y0 - 100 || ny > y1 + 100) continue;
      for (var z = 0; z < 5; z++) {
        var o = -T + 4 + z * 12.5;
        if (ni < NB) ctx.fillRect(nx + T + 3, ny + o, 9, 6);
        if (ni > 0) ctx.fillRect(nx - T - 12, ny + o, 9, 6);
        if (nj < NB) ctx.fillRect(nx + o, ny + T + 3, 6, 9);
        if (nj > 0) ctx.fillRect(nx + o, ny - T - 12, 6, 9);
      }
    }
    ctx.restore();
  }
  function drawDecosLow(st, x0, y0, x1, y1, t) {
    var c = V().city();
    c.decos.forEach(function (d) {
      if (d.x < x0 - 200 || d.x > x1 + 200 || d.y < y0 - 200 || d.y > y1 + 200) return;
      if (d.k === 'pool') {
        ctx.fillStyle = '#5EE6F5'; ctx.strokeStyle = '#F5F1E8'; ctx.lineWidth = 5;
        roundRect(d.x + 3, d.y + 3, d.w - 6, d.h - 6, 10); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath();
        for (var i = 0; i < 3; i++) { var yy = d.y + 16 + i * 14, ph = Math.sin(t * 2 + i) * 6; ctx.moveTo(d.x + 20 + ph, yy); ctx.quadraticCurveTo(d.x + 40 + ph, yy - 4, d.x + 60 + ph, yy); }
        ctx.stroke();
      } else if (d.k === 'fountain') {
        ctx.fillStyle = '#C9C2D8'; circle(d.x, d.y, 40); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#4CC9F0'; circle(d.x, d.y, 32); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.8)'; for (var j = 0; j < 6; j++) { var a = t * 1.5 + j; circle(d.x + Math.cos(a) * (10 + (t * 20 + j * 7) % 20), d.y + Math.sin(a) * (10 + (t * 20 + j * 7) % 20), 2.5); ctx.fill(); }
        ctx.fillStyle = '#E8E2F2'; circle(d.x, d.y, 8); ctx.fill(); ctx.stroke();
      } else if (d.k === 'statue') {
        ctx.fillStyle = '#B9B09A'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; roundRect(d.x - 34, d.y - 34, 68, 68, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#D9CFB8'; roundRect(d.x - 22, d.y - 22, 44, 44, 6); ctx.fill(); ctx.stroke();
      } else if (d.k === 'wheel') {
        ctx.fillStyle = '#8E8676'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; roundRect(d.x - 30, d.y - 10, 60, 20, 5); ctx.fill(); ctx.stroke();
      } else if (d.k === 'phare') {
        ctx.fillStyle = '#9C9384'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; circle(d.x, d.y, 60); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#B8AE9A'; circle(d.x, d.y, 44); ctx.fill();
      } else if (d.k === 'boat') {
        ctx.save(); ctx.translate(d.x, d.y + Math.sin(t + d.x) * 2); ctx.rotate(d.a);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(4, 6, 46, 16, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#F5F1E8'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-44, -14); ctx.lineTo(28, -14); ctx.quadraticCurveTo(52, 0, 28, 14); ctx.lineTo(-44, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = d.c; ctx.fillRect(-30, -8, 34, 16); ctx.strokeRect(-30, -8, 34, 16);
        ctx.restore();
      }
    });
  }

  /* ---------- immeubles ---------- */
  function buildingLabel(b) { return b.name; }
  function drawBuildings(st, x0, y0, x1, y1, t, lt) {
    var c = V().city(), list = [];
    for (var i = 0; i < c.blds.length; i++) {
      var b = c.blds[i], bx0 = b.x * T, by0 = b.y * T, bx1 = bx0 + b.w * T, by1 = by0 + b.h * T;
      if (bx1 < x0 - 150 || bx0 > x1 + 150 || by1 < y0 - 150 || by0 > y1 + 150) continue;
      var cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
      list.push({ b: b, d: (cx - cam.x) * (cx - cam.x) + (cy - cam.y) * (cy - cam.y), x0: bx0, y0: by0, x1: bx1, y1: by1 });
    }
    // arbres (avant les immeubles, ils sont bas)
    c.trees.forEach(function (tr) {
      if (tr.x < x0 - 60 || tr.x > x1 + 60 || tr.y < y0 - 60 || tr.y > y1 + 60) return;
      var p = proj(tr.x, tr.y, 34);
      ctx.fillStyle = 'rgba(10,30,10,.3)'; circle(tr.x + 5, tr.y + 6, tr.r); ctx.fill();
      ctx.fillStyle = '#5A3A22'; circle(tr.x, tr.y, 3.5); ctx.fill();
      ctx.fillStyle = '#2E7D32'; circle(p.x, p.y, tr.r); ctx.fill(); ctx.strokeStyle = '#123E16'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#4CAF50'; circle(p.x - tr.r * 0.3, p.y - tr.r * 0.3, tr.r * 0.55); ctx.fill();
    });
    list.sort(function (a, b) { return b.d - a.d; });
    visB = list;
    var props = st.props;
    for (var j = 0; j < list.length; j++) drawBuilding(list[j], t, lt, props);
  }
  function quad(a, b, c2, d) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(d.x, d.y); ctx.closePath(); }
  function drawBuilding(o, t, lt, props) {
    var b = o.b, z = b.z, x0 = o.x0, y0 = o.y0, x1 = o.x1, y1 = o.y1;
    var A = { x: x0, y: y0 }, B = { x: x1, y: y0 }, C = { x: x1, y: y1 }, D = { x: x0, y: y1 };
    var a = proj(x0, y0, z), bb = proj(x1, y0, z), cc = proj(x1, y1, z), dd = proj(x0, y1, z);
    // ombre portée au sol
    ctx.fillStyle = 'rgba(12,6,30,.28)';
    var so = Math.min(40, z * 0.2), kx = so * SUN.x / 8, ky = so * SUN.y / 8;
    ctx.fillRect(x0 + kx, y0 + ky, x1 - x0, y1 - y0);
    ctx.lineJoin = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.2;
    var wall = b.wall;
    if (cam.y > y1) { quad(D, C, cc, dd); ctx.fillStyle = sh(wall, 0); ctx.fill(); ctx.stroke(); windows(b, D, C, dd, cc, lt, 0); }
    if (cam.y < y0) { quad(A, B, bb, a); ctx.fillStyle = sh(wall, -0.35); ctx.fill(); ctx.stroke(); windows(b, A, B, a, bb, lt, 1); }
    if (cam.x < x0) { quad(A, D, dd, a); ctx.fillStyle = sh(wall, -0.18); ctx.fill(); ctx.stroke(); windows(b, D, A, dd, a, lt, 2); }
    if (cam.x > x1) { quad(B, C, cc, bb); ctx.fillStyle = sh(wall, 0.12); ctx.fill(); ctx.stroke(); windows(b, B, C, bb, cc, lt, 3); }
    // toit
    quad(a, bb, cc, dd); ctx.fillStyle = b.roof; ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke();
    roofDetails(b, a, bb, cc, dd, t);
    if (b.landmark) {
      var mc = lerpP(a, cc, 0.5), tip = proj(mc.x, mc.y, z + 120), tipBase = proj(mc.x, mc.y, z);
      ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(tipBase.x, tipBase.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      ctx.strokeStyle = '#C9D6E3'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = Math.floor(t * 2) % 2 ? '#FF2D55' : '#5A1020'; circle(tip.x, tip.y, 6); ctx.fill();
      ctx.font = '900 15px Bungee, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = OUT;
      ctx.strokeText(b.landmark.toUpperCase(), mc.x, mc.y); ctx.fillStyle = '#FFD23F'; ctx.fillText(b.landmark.toUpperCase(), mc.x, mc.y);
    }
    var owned = b.place && props[b.place];
    if (b.place && BetonEco.PTYPES[V().propDef(b.place).type]) {
      ctx.save();
      ctx.lineWidth = 4;
      if (owned) { ctx.strokeStyle = '#3DFFA2'; ctx.setLineDash([]); }
      else { ctx.strokeStyle = '#FFD23F'; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 20; }
      var ins = 5; quad({ x: a.x + ins, y: a.y + ins }, { x: bb.x - ins, y: bb.y + ins }, { x: cc.x - ins, y: cc.y - ins }, { x: dd.x + ins, y: dd.y - ins }); ctx.stroke();
      ctx.restore();
    }
  }
  function lerpP(p, q, k) { return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }; }
  function windows(b, p0, p1, r0, r1, lt, side) {
    if (b.kind === 'container' || b.kind === 'hangar') return;
    var floors = Math.max(1, Math.floor(b.z / 24)), night = lt.dark > 0.2;
    if (b.kind === 'house' || b.kind === 'villa') floors = 1;
    ctx.save();
    for (var f = 0; f < floors; f++) {
      var k0 = (f + 0.3) / (floors + 0.2), k1 = (f + 0.75) / (floors + 0.2);
      var a0 = lerpP(p0, r0, k0), a1 = lerpP(p1, r1, k0), b0 = lerpP(p0, r0, k1), b1 = lerpP(p1, r1, k1);
      var m0 = lerpP(a0, b0, 0.5), m1 = lerpP(a1, b1, 0.5);
      var w = Math.max(2, Math.hypot(b0.x - a0.x, b0.y - a0.y));
      ctx.lineWidth = w; ctx.lineCap = 'butt';
      ctx.setLineDash([7, 5]); ctx.lineDashOffset = ((b.seed >> (f % 8)) % 11);
      ctx.strokeStyle = b.kind === 'house' || b.kind === 'villa' ? 'rgba(40,60,90,.75)' : (night ? 'rgba(30,26,50,.85)' : 'rgba(120,200,255,.45)');
      ctx.beginPath(); ctx.moveTo(lerpP(m0, m1, 0.06).x, lerpP(m0, m1, 0.06).y); ctx.lineTo(lerpP(m0, m1, 0.94).x, lerpP(m0, m1, 0.94).y); ctx.stroke();
    }
    ctx.restore();
  }
  function roofDetails(b, a, bb, cc, dd, t) {
    var cx = (a.x + cc.x) / 2, cy = (a.y + cc.y) / 2, w = bb.x - a.x, h = dd.y - a.y;
    ctx.lineWidth = 2;
    if (b.kind === 'tower' || b.kind === 'shop') {
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.strokeRect(a.x + 6, a.y + 6, w - 12, h - 12);
      ctx.fillStyle = sh(b.roof, -0.25); ctx.strokeStyle = OUT;
      var r = (b.seed % 3);
      ctx.fillRect(a.x + w * 0.2, a.y + h * 0.25, 14, 10); ctx.strokeRect(a.x + w * 0.2, a.y + h * 0.25, 14, 10);
      if (r) { ctx.fillRect(a.x + w * 0.62, a.y + h * 0.6, 12, 12); ctx.strokeRect(a.x + w * 0.62, a.y + h * 0.6, 12, 12); }
      if (b.z > 210) { ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 3; circle(cx, cy, Math.min(w, h) * 0.22); ctx.stroke(); ctx.font = '900 ' + Math.round(Math.min(w, h) * 0.22) + 'px Bungee, sans-serif'; ctx.fillStyle = '#FFD23F'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', cx, cy + 1); }
    } else if (b.kind === 'house') {
      ctx.strokeStyle = sh(b.roof, -0.35); ctx.beginPath();
      if (w > h) { ctx.moveTo(a.x + 4, cy); ctx.lineTo(bb.x - 4, cy); } else { ctx.moveTo(cx, a.y + 4); ctx.lineTo(cx, dd.y - 4); }
      ctx.stroke();
      ctx.fillStyle = sh(b.roof, -0.15); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(bb.x, bb.y); ctx.lineTo(cx + w * 0.3, cy); ctx.lineTo(cx - w * 0.3, cy); ctx.closePath(); ctx.fill();
    } else if (b.kind === 'warehouse' || b.kind === 'factory' || b.kind === 'hangar') {
      ctx.strokeStyle = sh(b.roof, -0.25); ctx.beginPath();
      var n = Math.floor(w / 18);
      for (var i = 1; i < n; i++) { var x = a.x + w * i / n; ctx.moveTo(x, a.y + 3); ctx.lineTo(x, dd.y - 3); }
      ctx.stroke();
      if (b.kind === 'factory') { ctx.fillStyle = 'rgba(120,220,255,.5)'; for (var k = 0; k < 3; k++) ctx.fillRect(a.x + w * (0.15 + k * 0.28), a.y + h * 0.3, w * 0.16, h * 0.4); }
    } else if (b.kind === 'container') {
      ctx.strokeStyle = sh(b.roof, -0.3); ctx.beginPath();
      for (var j = 1; j < 8; j++) { var xx = a.x + w * j / 8; ctx.moveTo(xx, a.y + 2); ctx.lineTo(xx, dd.y - 2); }
      ctx.stroke();
    } else if (b.kind === 'villa') {
      ctx.fillStyle = '#C9A27A'; ctx.fillRect(a.x + w * 0.55, a.y + h * 0.2, w * 0.35, h * 0.6); ctx.strokeStyle = OUT; ctx.strokeRect(a.x + w * 0.55, a.y + h * 0.2, w * 0.35, h * 0.6);
      ctx.fillStyle = '#3DDC97'; circle(a.x + w * 0.25, a.y + h * 0.5, Math.min(w, h) * 0.13); ctx.fill();
    }
    if (b.name) {
      var fs = Math.max(9, Math.min(16, w / (b.name.length * 0.62)));
      ctx.font = '900 ' + fs.toFixed(1) + 'px Bungee, Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = OUT; ctx.strokeText(b.name, cx, cy);
      ctx.fillStyle = signCol(b); ctx.fillText(b.name, cx, cy);
    }
  }
  function signCol(b) {
    var d = V().propDef(b.place); if (!d) return '#fff';
    return { planque: '#FFD23F', garage: '#FF8A3D', entrepot: '#FFB347', maison: '#7CFFB2', villa: '#5EF0FF', usine: '#FF9F1C', laverie: '#5EF0FF', pizzeria: '#FF6B6B', bronzage: '#FF79C6', concession: '#B388FF', hopital: '#FF5470', police: '#6CA8FF', shop: '#FFF4A8', drop: '#3DFFA2' }[d.type] || '#fff';
  }
  function drawDecosHigh(st, x0, y0, x1, y1, t) {
    V().city().decos.forEach(function (d) {
      if (d.x < x0 - 300 || d.x > x1 + 300 || d.y < y0 - 300 || d.y > y1 + 300) return;
      if (d.k === 'chimney') {
        var top = proj(d.x, d.y, 150);
        ctx.strokeStyle = OUT; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(top.x, top.y); ctx.stroke();
        ctx.strokeStyle = '#B5523B'; ctx.lineWidth = 11; ctx.stroke();
        ctx.fillStyle = 'rgba(230,225,240,.5)';
        for (var i = 0; i < 4; i++) { var k = ((t * 0.25 + i * 0.25) % 1); circle(top.x + k * 40, top.y - k * 30, 8 + k * 16); ctx.fill(); }
      } else if (d.k === 'wheel') {
        var hub = proj(d.x, d.y, 120), R0 = 70, rot = t * 0.25;
        ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(d.x - 24, d.y); ctx.lineTo(hub.x, hub.y); ctx.moveTo(d.x + 24, d.y); ctx.lineTo(hub.x, hub.y); ctx.stroke();
        ctx.strokeStyle = '#F4F1EA'; ctx.lineWidth = 4; ctx.stroke();
        ctx.strokeStyle = OUT; ctx.lineWidth = 7; circle(hub.x, hub.y, R0); ctx.stroke(); ctx.strokeStyle = '#FF3D8B'; ctx.lineWidth = 4; ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,248,236,.8)'; ctx.beginPath();
        for (var sp = 0; sp < 8; sp++) { var aa = rot + sp * Math.PI / 4; ctx.moveTo(hub.x, hub.y); ctx.lineTo(hub.x + Math.cos(aa) * R0, hub.y + Math.sin(aa) * R0); }
        ctx.stroke();
        for (sp = 0; sp < 8; sp++) { var ab = rot + sp * Math.PI / 4; ctx.fillStyle = ['#FFD23F', '#5EF0FF', '#3DFFA2', '#FF8A3D'][sp % 4]; ctx.strokeStyle = OUT; ctx.lineWidth = 2; roundRect(hub.x + Math.cos(ab) * R0 - 8, hub.y + Math.sin(ab) * R0 - 5, 16, 13, 4); ctx.fill(); ctx.stroke(); }
        ctx.fillStyle = '#FFD23F'; circle(hub.x, hub.y, 8); ctx.fill(); ctx.stroke();
      } else if (d.k === 'statue') {
        var top2 = proj(d.x, d.y, 90), mid = proj(d.x, d.y, 45);
        ctx.strokeStyle = OUT; ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(mid.x, mid.y); ctx.stroke();
        ctx.strokeStyle = '#E8B828'; ctx.lineWidth = 13; ctx.stroke();
        ctx.fillStyle = '#E8B828'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; circle(mid.x, mid.y, 14); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.translate(top2.x, top2.y); ctx.rotate(Math.sin(t * 0.5) * 0.1);
        ctx.fillStyle = '#FFD23F'; roundRect(-22, -12, 44, 24, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = OUT; ctx.font = '900 18px Bungee, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('€', 0, 1);
        ctx.restore();
      } else if (d.k === 'phare') {
        var tp = proj(d.x, d.y, 210);
        ctx.strokeStyle = OUT; ctx.lineWidth = 34; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(tp.x, tp.y); ctx.stroke();
        ctx.lineWidth = 28; ctx.strokeStyle = '#F4F1EA'; ctx.stroke();
        ctx.setLineDash([22, 22]); ctx.strokeStyle = '#E63946'; ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#FFD23F'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; circle(tp.x, tp.y, 18); ctx.fill(); ctx.stroke();
      } else if (d.k === 'crane') {
        var base = proj(d.x, d.y, 170), a = d.a + Math.sin(t * 0.2) * 0.4;
        ctx.strokeStyle = OUT; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(base.x, base.y); ctx.moveTo(base.x - Math.cos(a) * 50, base.y - Math.sin(a) * 50); ctx.lineTo(base.x + Math.cos(a) * 150, base.y + Math.sin(a) * 150); ctx.stroke();
        ctx.strokeStyle = '#FFB020'; ctx.lineWidth = 5; ctx.stroke();
      }
    });
  }

  /* ---------- véhicules et personnages ---------- */
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
  function carShadow(c, L, Wd, r) {
    ctx.save(); ctx.translate(c.x + SUN.x * 0.5, c.y + SUN.y * 0.5); ctx.rotate(c.a);
    ctx.fillStyle = 'rgba(10,5,25,.32)'; roundRect(-L / 2, -Wd / 2, L, Wd, r); ctx.fill(); ctx.restore();
  }
  function wheels(L, Wd, fl) {
    ctx.fillStyle = '#121018';
    var wl = Math.min(10, L * 0.18), ww = 3.5;
    ctx.fillRect(L * 0.22 - wl / 2, -Wd / 2 - 1.5, wl, ww); ctx.fillRect(L * 0.22 - wl / 2, Wd / 2 - 2, wl, ww);
    ctx.fillRect(-L * 0.3 - wl / 2, -Wd / 2 - 1.5, wl, ww); ctx.fillRect(-L * 0.3 - wl / 2, Wd / 2 - 2, wl, ww);
    if (fl) { ctx.fillRect(-L * 0.05 - wl / 2, -Wd / 2 - 1.5, wl, ww); ctx.fillRect(-L * 0.05 - wl / 2, Wd / 2 - 2, wl, ww); }
  }
  function drawBoat(c, t, C, dead) {
    var L = C.len, Wd = C.wid, yacht = c.type === 'yacht', bob = Math.sin(t * 2 + c.id) * 0.04;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a + bob);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-L * 0.1, 0, L * 0.6, Wd * 0.7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = dead ? '#2A2430' : (yacht ? '#F4F1EA' : c.col); ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-L / 2, -Wd / 2); ctx.lineTo(L * 0.2, -Wd / 2); ctx.quadraticCurveTo(L * 0.5, -Wd * 0.2, L * 0.55, 0); ctx.quadraticCurveTo(L * 0.5, Wd * 0.2, L * 0.2, Wd / 2); ctx.lineTo(-L / 2, Wd / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!dead) {
      ctx.fillStyle = yacht ? c.col : '#F4F1EA'; roundRect(-L * 0.38, -Wd / 2 + 4, L * 0.5, Wd - 8, 5); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#1B2A4A'; ctx.fillRect(L * 0.05, -Wd / 2 + 6, 4, Wd - 12);
      if (yacht) { ctx.fillStyle = '#E8E2F2'; roundRect(-L * 0.28, -Wd / 2 + 8, L * 0.28, Wd - 16, 4); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#2A2430'; ctx.fillRect(-L / 2 - 4, -4, 6, 8);
    }
    ctx.restore();
  }
  function drawMoto(c, t, C, dead) {
    var L = C.len, Wd = C.wid;
    carShadow(c, L, Wd * 0.7, 5);
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
    ctx.fillStyle = '#121018'; roundRect(L * 0.22, -2.5, 9, 5, 2); ctx.fill(); roundRect(-L / 2, -2.5, 9, 5, 2); ctx.fill();
    ctx.fillStyle = dead ? '#2A2430' : c.col; ctx.strokeStyle = OUT; ctx.lineWidth = 2.2;
    roundRect(-L * 0.36, -Wd * 0.3, L * 0.68, Wd * 0.6, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#C9D6E3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L * 0.22, -Wd / 2); ctx.lineTo(L * 0.22, Wd / 2); ctx.stroke();
    if (c.drv && !dead) { ctx.fillStyle = c.drv === 'player' ? '#FF3D8B' : sh(c.col, -0.3); ctx.strokeStyle = OUT; ctx.lineWidth = 2; circle(-2, 0, 5.5); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#1B2A4A'; ctx.fillRect(1, -3, 3, 6); }
    ctx.fillStyle = '#FFF4B0'; ctx.fillRect(L / 2 - 3, -2, 3, 4);
    ctx.fillStyle = c.brk ? '#FF5A70' : '#B0203A'; ctx.fillRect(-L / 2 - 1, -2, 3, 4);
    ctx.restore();
  }
  function drawCar(c, t) {
    var C = V().CARS[c.type], L = C.len, Wd = C.wid, col = c.type === 'police' ? '#F4F4F8' : c.col, dead = c.hp <= 0;
    if (C.boat) return drawBoat(c, t, C, dead);
    if (C.vol) return drawAvion(c, t, C, dead);
    if (C.moto) return drawMoto(c, t, C, dead);
    carShadow(c, L, Wd, 7);
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
    wheels(L, Wd, L > 60);
    ctx.fillStyle = dead ? '#2A2430' : col; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4;
    roundRect(-L / 2, -Wd / 2, L, Wd, 7); ctx.fill(); ctx.stroke();
    if (!dead && c.type === 'camion') {
      ctx.fillStyle = sh(col, 0.25); roundRect(-L / 2 + 2, -Wd / 2 + 2, L * 0.64, Wd - 4, 4); ctx.fill(); ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (var rb = 1; rb < 5; rb++) { var xx = -L / 2 + 2 + rb * L * 0.128; ctx.moveTo(xx, -Wd / 2 + 4); ctx.lineTo(xx, Wd / 2 - 4); } ctx.stroke();
      ctx.fillStyle = '#1B2A4A'; ctx.fillRect(L * 0.32, -Wd / 2 + 3, 4, Wd - 6);
      ctx.fillStyle = '#FFF4B0'; ctx.fillRect(L / 2 - 4, -Wd / 2 + 2, 3, 5); ctx.fillRect(L / 2 - 4, Wd / 2 - 7, 3, 5);
      ctx.fillStyle = c.brk ? '#FF5A70' : '#B0203A'; ctx.fillRect(-L / 2 + 1, -Wd / 2 + 2, 3, 5); ctx.fillRect(-L / 2 + 1, Wd / 2 - 7, 3, 5);
      ctx.restore(); return;
    }
    if (!dead) {
      if (c.type === 'swat') { ctx.fillStyle = '#FFD23F'; ctx.fillRect(-L / 2 + 4, -Wd / 2 + 1, L - 8, 2.5); ctx.fillRect(-L / 2 + 4, Wd / 2 - 3.5, L - 8, 2.5); }
      if (c.cm && c.cm.stripe) { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(-L / 2 + 2, -4.5, L - 4, 3); ctx.fillRect(-L / 2 + 2, 1.5, L - 4, 3); }
      if (c.type === 'police') { ctx.fillStyle = '#1F2A5A'; ctx.fillRect(L * 0.18, -Wd / 2 + 1, L * 0.3, Wd - 2); ctx.fillRect(-L / 2 + 1, -Wd / 2 + 1, L * 0.14, Wd - 2); }
      if (c.type === 'muscle' || c.type === 'sport' || c.type === 'gang') { ctx.fillStyle = c.type === 'gang' ? '#0B3D2E' : 'rgba(255,255,255,.85)'; ctx.fillRect(-L / 2 + 2, -2.5, L - 4, 5); }
      // vitres et toit
      ctx.fillStyle = '#1B2A4A';
      ctx.beginPath(); ctx.moveTo(L * 0.05, -Wd / 2 + 3); ctx.lineTo(L * 0.22, -Wd / 2 + 4.5); ctx.lineTo(L * 0.22, Wd / 2 - 4.5); ctx.lineTo(L * 0.05, Wd / 2 - 3); ctx.closePath(); ctx.fill();
      ctx.fillRect(-L * 0.36, -Wd / 2 + 4, L * 0.09, Wd - 8);
      ctx.fillStyle = c.type === 'police' ? '#E8E8F0' : sh(col, 0.18);
      roundRect(-L * 0.27, -Wd / 2 + 3.5, L * 0.32, Wd - 7, 4); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(L * 0.08, -Wd / 2 + 4, 3, Wd * 0.3);
      // phares
      ctx.fillStyle = '#FFF4B0'; ctx.fillRect(L / 2 - 4, -Wd / 2 + 2, 3, 5); ctx.fillRect(L / 2 - 4, Wd / 2 - 7, 3, 5);
      ctx.fillStyle = c.v < -5 ? '#FFFFFF' : c.brk ? '#FF6A80' : '#B0203A'; ctx.fillRect(-L / 2 + 1, -Wd / 2 + 2, 3, 5); ctx.fillRect(-L / 2 + 1, Wd / 2 - 7, 3, 5);
      if (c.brk && Math.abs(c.v) > 5) { ctx.globalAlpha = 0.5; ctx.drawImage(tinted('#FF2D55'), -L / 2 - 14, -Wd / 2 - 8, 22, Wd + 16); ctx.globalAlpha = 1; }
      if (c.boost > 0) { ctx.fillStyle = '#5EF0FF'; ctx.beginPath(); ctx.moveTo(-L / 2, -4); ctx.lineTo(-L / 2 - 14 - Math.random() * 8, 0); ctx.lineTo(-L / 2, 4); ctx.fill(); }
      if (c.siren || c.type === 'police' || c.type === 'swat') {
        var on = c.siren && (Math.floor(t * 8) % 2 === 0);
        ctx.fillStyle = on ? '#FF2D55' : '#5A1020'; ctx.fillRect(-L * 0.16, -Wd / 2 + 4, 6, (Wd - 8) / 2);
        ctx.fillStyle = !on && c.siren ? '#2D7BFF' : '#10204A'; ctx.fillRect(-L * 0.16, 0, 6, (Wd - 8) / 2);
      }
    }
    ctx.restore();
  }
  function drawCone(p) {
    var su = p.susp || 0, r = 170, half = 0.65;
    ctx.save(); ctx.translate(p.x, p.y);
    var g = ctx.createRadialGradient(0, 0, 10, 0, 0, r);
    var col = su > 0.6 ? '255,45,85' : su > 0.15 ? '255,170,60' : '255,240,150';
    g.addColorStop(0, 'rgba(' + col + ',.38)'); g.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, (p.a || 0) - half, (p.a || 0) + half); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawPed(p, t, isPlayer, st) {
    if (p.guard && p.mode !== 'ko') drawCone(p);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1.3, 1.3);
    if (p.mode === 'ko') {
      ctx.rotate(p.a || 0);
      ctx.fillStyle = 'rgba(10,5,25,.3)'; ctx.beginPath(); ctx.ellipse(2, 3, 15, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = p.col; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 6.5, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.skin; circle(13, 0, 4.5); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#FFD23F';
      for (var s = 0; s < 3; s++) { var a = t * 4 + s * 2.1; star(p.x + Math.cos(a) * 10, p.y - 14 + Math.sin(a) * 4, 3.2); }
      return;
    }
    ctx.fillStyle = 'rgba(10,5,25,.3)'; ctx.beginPath(); ctx.ellipse(2, 3, 10, 8, 0, 0, 7); ctx.fill();
    if (isPlayer) { ctx.strokeStyle = 'rgba(94,240,255,.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -t * 12; circle(0, 0, 15); ctx.stroke(); ctx.setLineDash([]); }
    ctx.rotate(p.a || 0);
    var moving = isPlayer ? (st.player.moving || 0) : (p.mode === 'ring' || Math.hypot(p.vx || 0, p.vy || 0) > 5 ? 1 : 0);
    var sw = moving ? Math.sin((p.t || t) * (isPlayer ? 14 : 10)) * 4.5 : 0;
    ctx.fillStyle = '#1E1A2A';
    ctx.beginPath(); ctx.ellipse(sw, -4, 3.6, 2.4, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-sw, 4, 3.6, 2.4, 0, 0, 7); ctx.fill();
    // bras (balancement)
    ctx.fillStyle = p.skin; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
    circle(-sw * 0.7 + 1, -8.5, 2.6); ctx.fill(); ctx.stroke(); circle(sw * 0.7 + 1, 8.5, 2.6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = p.swat ? '#23263A' : p.col; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 9, 0, 0, 7); ctx.fill(); ctx.stroke();
    if (p.swat) { ctx.fillStyle = '#FFD23F'; ctx.fillRect(-3, -6, 2, 12); }
    // bras / arme
    var w = isPlayer ? st.player.weapon : p.w ? p.w : (p.kind === 'cop' || (p.kind === 'gang' && p.hostile) ? 'pistolet' : null);
    if (w === 'pistolet' || w === 'smg') { ctx.fillStyle = '#20202A'; ctx.fillRect(6, -1.5 + (w === 'smg' ? 0 : 3), w === 'smg' ? 12 : 9, 3.2); }
    else if (w === 'batte') { ctx.strokeStyle = '#B07A45'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(5, 6); ctx.lineTo(18, 10); ctx.stroke(); }
    ctx.fillStyle = p.skin; ctx.strokeStyle = OUT; ctx.lineWidth = 2; circle(1.5, 0, 4.8); ctx.fill(); ctx.stroke();
    if (p.swat) { ctx.fillStyle = '#111320'; circle(1.5, 0, 5.4); ctx.fill(); ctx.fillStyle = '#5EF0FF'; ctx.fillRect(4.5, -2.5, 2, 5); }
    else if (p.kind === 'cop') { ctx.fillStyle = '#16224A'; ctx.beginPath(); ctx.arc(1.5, 0, 4.8, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); ctx.fillRect(4, -2.5, 3, 5); }
    else if (p.kind === 'gang') { ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(1.5, 0, 4.8, Math.PI * 0.6, Math.PI * 1.4); ctx.fill(); }
    else if (isPlayer) { ctx.fillStyle = '#2A1B12'; ctx.beginPath(); ctx.arc(1.5, 0, 4.8, Math.PI * 0.55, Math.PI * 1.45); ctx.fill(); ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 6.8, -0.9, 0.9); ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(40,25,15,.85)'; ctx.beginPath(); ctx.arc(1.5, 0, 4.8, Math.PI * 0.7, Math.PI * 1.3); ctx.fill(); }
    ctx.restore();
    if (p.kind === 'gang' && p.hostile) { ctx.fillStyle = '#FF2D55'; star(p.x, p.y - 17, 3); }
    if (p.guard && p.susp > 0.04 && p.mode !== 'ko') {
      ctx.fillStyle = 'rgba(22,15,36,.85)'; roundRect(p.x - 13, p.y - 30, 26, 7, 3); ctx.fill();
      ctx.fillStyle = p.susp > 0.6 ? '#FF2D55' : '#FFB020'; ctx.fillRect(p.x - 11, p.y - 28, 22 * p.susp, 3);
      ctx.font = '900 14px Bungee, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(p.susp > 0.6 ? '!' : '?', p.x, p.y - 34);
    }
    if (p.fare) {
      var bo = Math.abs(Math.sin(t * 5)) * 4;
      ctx.fillStyle = '#FFD23F'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; roundRect(p.x - 20, p.y - 38 - bo, 40, 15, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = OUT; ctx.font = '900 10px Bungee, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TAXI !', p.x, p.y - 30 - bo);
    }
  }
  function star(x, y, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }

  /* ---------- marqueurs ---------- */
  var PIN = { planque: '€', garage: '€', entrepot: '€', maison: '€', villa: '€', usine: '€', laverie: '€', pizzeria: '€', bronzage: '€', concession: '€' };
  function drawMarkers(st, x0, y0, x1, y1, t) {
    var c = V().city(), s = 1 / cam.z, ms = st.missions.active;
    c.places.forEach(function (p) {
      if (p.door.x < x0 - 60 || p.door.x > x1 + 60 || p.door.y < y0 - 60 || p.door.y > y1 + 60) return;
      var type = p.type, owned = !!st.props[p.id], forSale = !!BetonEco.PTYPES[type] && !owned;
      var col = null, glyph = '';
      if (owned) { col = '#3DFFA2'; glyph = '⌂'; }
      else if (forSale) { col = BetonEco.PTYPES[type].lvl > st.level ? '#9C8FB8' : '#FFD23F'; glyph = '€'; }
      else if (type === 'hopital') { col = '#FF5470'; glyph = '+'; }
      else if (type === 'police') { col = '#6CA8FF'; glyph = '★'; }
      else if (type === 'drop') { col = '#3DFFA2'; glyph = '⚙'; }
      if (!col) return;
      ctx.fillStyle = col; ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 3); circle(p.door.x, p.door.y, 20); ctx.fill(); ctx.globalAlpha = 1;
      pin(p.door.x, p.door.y - 6 * s, col, glyph, s, t);
    });
    // objectif de contrat
    var tgt = null;
    if (ms) {
      if (ms.type === 'livraison') tgt = ms.stage === 0 ? ms.a : ms.b;
      else if (ms.type === 'braquage' && ms.stage === 0) tgt = ms.a;
      else if (ms.type === 'convoyage') tgt = ms.stage === 0 ? null : ms.b;
    }
    if (st.waypoint) tgt = tgt || st.waypoint;
    if (tgt) {
      var r = 26 + Math.sin(t * 4) * 4;
      ctx.strokeStyle = '#FF3D8B'; ctx.lineWidth = 5; circle(tgt.x, tgt.y, r); ctx.stroke();
      ctx.fillStyle = 'rgba(255,61,139,.25)'; circle(tgt.x, tgt.y, r); ctx.fill();
      ctx.drawImage(tinted('#FF3D8B'), tgt.x - 60, tgt.y - 60, 120, 120);
      if (ms && ms.type === 'braquage' && ms.hold > 0) {
        ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(tgt.x, tgt.y, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ms.hold / 6); ctx.stroke();
      }
    }
    if (ms && ms.type === 'convoyage' && ms.stage === 0) {
      var car = null; st.rt.cars.forEach(function (k) { if (k.id === ms.carId) car = k; });
      if (car) pin(car.x, car.y - 30 * s, '#FF3D8B', '!', s, t);
    }
    // raid
    if (st.raid) { var rd = V().propDef(st.raid.pid); pin(rd.door.x, rd.door.y - 10 * s, '#FF2D55', '!', s * 1.2, t); }
    acces(st).forEach(function (l) { if (inView(l.ici.x, l.ici.y, x0, y0, x1, y1, 80)) pin(l.ici.x, l.ici.y - 8 * s, VOYAGE, '⇄', s * 1.2, t); });
    var Xm = X(); if (Xm && st.story) drawEmpireMarkers(st, Xm, x0, y0, x1, y1, t, s);
  }
  function inView(x, y, x0, y0, x1, y1, m) { return x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m; }
  function initial(n) { return n.replace(/^(Inspecteur|Tonton|Mama|Baron) /, '').charAt(0); }
  function drawEmpireMarkers(st, Xm, x0, y0, x1, y1, t, s) {
    var a = st.story.active, j = st.job, i;
    if (!a) Xm.availableStories(st).forEach(function (m) {
      var p = Xm.pos(m.at); if (!inView(p.x, p.y, x0, y0, x1, y1, 80)) return;
      var ch = Xm.CAST[m.who];
      ctx.fillStyle = ch.col; ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 4); circle(p.x, p.y, 28); ctx.fill(); ctx.globalAlpha = 1;
      pin(p.x, p.y - 8 * s, ch.col, initial(ch.n), s * 1.25, t);
    });
    if (!j) Xm.activites().forEach(function (ac) {
      if (st.level < ac.lvl) return;
      var p = Xm.pos(ac.start); if (!inView(p.x, p.y, x0, y0, x1, y1, 60)) return;
      pin(p.x + 18, p.y - 4 * s, ac.k === 'course' ? '#5EF0FF' : ac.k === 'taxi' ? '#FFD23F' : '#FF8A3D', ac.k === 'course' ? '⚑' : ac.k === 'taxi' ? 'T' : 'P', s * 0.9, t);
    });
    if (a && a.tgt && a.prog > 0) {
      var sx = Xm.stepsOf(Xm.SM[a.id], a)[a.i];
      if (sx && (sx.k === 'hold' || sx.k === 'stealth')) { ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(a.tgt.x, a.tgt.y, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, a.prog)); ctx.stroke(); }
    }
    if (a && a.tcar) st.rt.cars.forEach(function (k) { if (k.id === a.tcar && k.hp > 0) pin(k.x, k.y - 26 * s, '#FF2D55', '!', s, t); });
    if (a && a.ally) st.rt.cars.forEach(function (k) { if (k.id === a.ally) { pin(k.x, k.y - 26 * s, '#3DFFA2', '♥', s, t); var f = k.hp / k.maxhp; ctx.fillStyle = 'rgba(22,15,36,.85)'; ctx.fillRect(k.x - 26, k.y + 30, 52, 7); ctx.fillStyle = f > 0.4 ? '#3DFFA2' : '#FF2D55'; ctx.fillRect(k.x - 25, k.y + 31, 50 * f, 5); } });
    if (j && j.k === 'course') {
      var cps = Xm.raceCps(Xm.AM[j.id]);
      for (i = j.i; i < Math.min(cps.length, j.i + 2); i++) {
        var c = cps[i], main = i === j.i, r = (main ? 60 : 44) + (main ? Math.sin(t * 5) * 5 : 0);
        ctx.strokeStyle = main ? '#5EF0FF' : 'rgba(94,240,255,.4)'; ctx.lineWidth = main ? 8 : 4; ctx.setLineDash(main ? [] : [10, 10]); circle(c.x, c.y, r); ctx.stroke(); ctx.setLineDash([]);
        if (main) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(tinted('#5EF0FF'), c.x - 90, c.y - 90, 180, 180); ctx.restore(); pin(c.x, c.y - 10 * s, '#5EF0FF', i === cps.length - 1 ? '⚑' : String(i + 1), s, t); }
      }
    }
    var g = Xm.goldSpots(), got = st.side.gold;
    for (i = 0; i < g.length; i++) {
      if (got.indexOf(i) >= 0 || !inView(g[i].x, g[i].y, x0, y0, x1, y1, 30)) continue;
      var sc = Math.cos(t * 3 + i);
      ctx.save(); ctx.translate(g[i].x, g[i].y - 6 + Math.sin(t * 2 + i) * 3);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(tinted('#FFD23F'), -30, -30, 60, 60); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.scale(Math.abs(sc) < 0.15 ? 0.15 : sc, 1); ctx.fillStyle = '#FFD23F'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; roundRect(-11, -6, 22, 12, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#B8860B'; ctx.font = '900 9px Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('€', 0, 0.5);
      ctx.restore();
    }
    V().city().docks.forEach(function (d) { if (inView(d.x, d.y, x0, y0, x1, y1, 60)) pin(d.x, d.y, '#3A86FF', '⚓', s * 0.85, t); });
    var tu = st.turf, zz = tu && (tu.war || tu.atk);
    if (zz) {
      var tp = Xm.turfPoint(zz.d);
      ctx.strokeStyle = tu.war ? '#FF3D8B' : '#FF2D55'; ctx.lineWidth = 6; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -t * 30; circle(tp.x, tp.y, 380); ctx.stroke(); ctx.setLineDash([]);
      pin(tp.x, tp.y, tu.war ? '#FF3D8B' : '#FF2D55', '⚔', s * 1.2, t);
    }
  }
  function pin(x, y, col, glyph, s, t) {
    var bob = Math.sin(t * 3 + x) * 3 * s;
    ctx.save(); ctx.translate(x, y - 34 * s + bob); ctx.scale(s, s);
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(0, 26); ctx.lineTo(7, 8); ctx.fill();
    ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 3; circle(0, 0, 15); ctx.fill(); ctx.stroke();
    ctx.fillStyle = OUT; ctx.font = '900 17px Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(glyph, 0, 1.5);
    ctx.restore();
  }
  function drawGps(st, t) {
    var g = st.rt.gps; if (!g || g.pts.length < 2) return;
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,61,139,.35)'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(g.pts[0].x, g.pts[0].y); for (var i = 1; i < g.pts.length; i++) ctx.lineTo(g.pts[i].x, g.pts[i].y); ctx.stroke();
    ctx.strokeStyle = '#FF79B0'; ctx.lineWidth = 4; ctx.setLineDash([12, 12]); ctx.lineDashOffset = -t * 40; ctx.stroke();
    ctx.restore();
  }

  /* ---------- lumières de nuit ---------- */
  function drawNight(st, x0, y0, x1, y1, t, lt) {
    var bx = x0 - 200, by = y0 - 200, bw = x1 - x0 + 400, bh = y1 - y0 + 400;
    if (lt.warm > 0.02) { ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = 'rgba(255,96,60,' + (lt.warm * 0.45).toFixed(3) + ')'; ctx.fillRect(bx, by, bw, bh); ctx.restore(); }
    if (lt.dark <= 0.01) return;
    var dk = Math.min(1, lt.dark / 0.55);
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgb(' + Math.round(255 - dk * 165) + ',' + Math.round(255 - dk * 160) + ',' + Math.round(255 - dk * 85) + ')';
    ctx.fillRect(bx, by, bw, bh); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var k = Math.min(1, lt.dark / 0.45);
    ctx.globalAlpha = 0.55 * k;
    var lamp = tinted('#FFB86B');
    V().city().lamps.forEach(function (l) { if (l.x > x0 - 100 && l.x < x1 + 100 && l.y > y0 - 100 && l.y < y1 + 100) ctx.drawImage(lamp, l.x - 70, l.y - 70, 140, 140); });
    // fenêtres allumées
    ctx.globalAlpha = 0.9 * k;
    for (var i = 0; i < visB.length; i++) {
      var o = visB[i], b = o.b; if (b.kind === 'container' || b.kind === 'hangar') continue;
      litWindows(o, t);
    }
    // phares et gyrophares
    var head = tinted('#FFF2C0'), red = tinted('#FF2D55'), blue = tinted('#2D7BFF');
    st.rt.cars.forEach(function (c) {
      if (c.x < x0 - 200 || c.x > x1 + 200 || c.y < y0 - 200 || c.y > y1 + 200 || c.hp <= 0) return;
      if (c.drv) {
        ctx.globalAlpha = 0.5 * k;
        for (var s = 0; s < 3; s++) { var d = 34 + s * 26, r = 22 + s * 14; ctx.drawImage(head, c.x + Math.cos(c.a) * d - r, c.y + Math.sin(c.a) * d - r, r * 2, r * 2); }
      }
      if (c.siren) { ctx.globalAlpha = 0.9; ctx.drawImage(Math.floor(t * 8) % 2 ? blue : red, c.x - 60, c.y - 60, 120, 120); }
    });
    ctx.globalAlpha = 1; ctx.restore();
    // néons de toit
    if (!perf.low) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 3; ctx.globalAlpha = 0.75 * k;
      var NEON = ['#FF3D8B', '#5EF0FF', '#B388FF', '#FFD23F'];
      for (var nn = 0; nn < visB.length; nn++) {
        var ob = visB[nn], bn = ob.b; if (bn.kind === 'container' || bn.kind === 'house' || (bn.seed % 3 && !bn.landmark)) continue;
        var q0 = proj(ob.x0, ob.y0, bn.z), q1 = proj(ob.x1, ob.y0, bn.z), q2 = proj(ob.x1, ob.y1, bn.z), q3 = proj(ob.x0, ob.y1, bn.z);
        ctx.strokeStyle = NEON[bn.seed % 4]; quad(q0, q1, q2, q3); ctx.stroke();
      }
      ctx.restore();
    }
    // les enseignes ressortent en néon
    for (var j = 0; j < visB.length; j++) {
      var b2 = visB[j].b; if (!b2.name) continue;
      var a = proj(visB[j].x0, visB[j].y0, b2.z), c2 = proj(visB[j].x1, visB[j].y1, b2.z), w = c2.x - a.x;
      var fs = Math.max(9, Math.min(16, w / (b2.name.length * 0.62)));
      ctx.font = '900 ' + fs.toFixed(1) + 'px Bungee, Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = signCol(b2); ctx.globalAlpha = 0.85 * k; ctx.fillText(b2.name, (a.x + c2.x) / 2, (a.y + c2.y) / 2); ctx.globalAlpha = 1;
    }
  }
  function litWindows(o, t) {
    var b = o.b, z = b.z;
    var sides = [];
    if (cam.y > o.y1) sides.push([{ x: o.x0, y: o.y1 }, { x: o.x1, y: o.y1 }]);
    if (cam.x < o.x0) sides.push([{ x: o.x0, y: o.y1 }, { x: o.x0, y: o.y0 }]);
    if (cam.x > o.x1) sides.push([{ x: o.x1, y: o.y0 }, { x: o.x1, y: o.y1 }]);
    if (cam.y < o.y0) sides.push([{ x: o.x0, y: o.y0 }, { x: o.x1, y: o.y0 }]);
    var floors = b.kind === 'house' || b.kind === 'villa' ? 1 : Math.max(1, Math.floor(z / 24));
    ctx.strokeStyle = b.seed % 4 === 0 ? '#9FE8FF' : '#FFC86B';
    for (var s = 0; s < sides.length; s++) {
      var p0 = sides[s][0], p1 = sides[s][1], r0 = proj(p0.x, p0.y, z), r1 = proj(p1.x, p1.y, z);
      for (var f = 0; f < floors; f++) {
        var k0 = (f + 0.3) / (floors + 0.2), k1 = (f + 0.75) / (floors + 0.2);
        var a0 = lerpP(p0, r0, k0), b0 = lerpP(p0, r0, k1), a1 = lerpP(p1, r1, k0), b1 = lerpP(p1, r1, k1);
        var m0 = lerpP(a0, b0, 0.5), m1 = lerpP(a1, b1, 0.5);
        ctx.lineWidth = Math.max(2, Math.hypot(b0.x - a0.x, b0.y - a0.y) * 0.8);
        var seed = (b.seed >> (f % 10)) & 31;
        ctx.setLineDash([3 + (seed % 5), 6 + (seed % 9), 5, 12]); ctx.lineDashOffset = seed;
        ctx.beginPath(); ctx.moveTo(lerpP(m0, m1, 0.08).x, lerpP(m0, m1, 0.08).y); ctx.lineTo(lerpP(m0, m1, 0.92).x, lerpP(m0, m1, 0.92).y); ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }

  /* ---------- image principale ---------- */
  function draw(st, dt, opts) {
    opts = opts || {};
    var t = st.t, lt = V().light(st.clock);
    setSun(st.clock);
    updateCamera(st, dt, opts.demo);
    stepFx(st, dt);
    var sx = shake && st.settings.shake !== false ? (Math.random() - 0.5) * shake : 0, sy = shake && st.settings.shake !== false ? (Math.random() - 0.5) * shake : 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1E6E96'; ctx.fillRect(0, 0, W, H);
    var z = cam.z;
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z + sx), dpr * (H / 2 - cam.y * z + sy));
    var hw = W / 2 / z, hh = H / 2 / z, x0 = cam.x - hw, x1 = cam.x + hw, y0 = cam.y - hh, y1 = cam.y + hh;
    // mer
    ctx.strokeStyle = 'rgba(180,240,255,.25)'; ctx.lineWidth = 3; ctx.beginPath();
    for (var wy = Math.floor(y0 / 60) * 60; wy < y1; wy += 60) for (var wx = Math.floor(x0 / 90) * 90; wx < x1; wx += 90) {
      var ph = Math.sin(t + wx * 0.05 + wy * 0.08) * 8; ctx.moveTo(wx + ph, wy); ctx.quadraticCurveTo(wx + 15 + ph, wy - 5, wx + 30 + ph, wy);
    }
    ctx.stroke();
    var c = V().city(), M = c.W * T;
    ctx.fillStyle = '#E8D3A0'; ctx.fillRect(-14, -14, M + 28, M + 28);
    drawGround(st, x0, y0, x1, y1, t);
    drawDecosLow(st, x0, y0, x1, y1, t);
    // traces de pneus
    ctx.fillStyle = 'rgba(15,10,20,.35)';
    for (var i = 0; i < skids.length; i++) { var s0 = skids[i]; if (s0.x > x0 && s0.x < x1 && s0.y > y0 && s0.y < y1) ctx.fillRect(s0.x - 2.5, s0.y - 2.5, 5, 5); }
    drawGps(st, t);
    var rt = st.rt;
    // piétons puis voitures
    for (var p = 0; p < rt.peds.length; p++) { var q = rt.peds[p]; if (q.x > x0 - 30 && q.x < x1 + 30 && q.y > y0 - 30 && q.y < y1 + 30) drawPed(q, t, false, st); }
    if (!rt.inside && !st.player.car && !opts.demo) drawPed({ x: st.player.x, y: st.player.y, a: st.player.a, col: rt.myCol || '#FF3D8B', skin: '#E0AC69', t: t, kind: 'player' }, t, true, st);
    var mates = rt.mates || [];
    for (var mi = 0; mi < mates.length; mi++) { var mt = mates[mi]; if (!mt.inside && !mt.carId) drawPed({ x: mt.x, y: mt.y, a: mt.a, col: mt.col, skin: '#C68642', t: t, kind: 'mate', w: mt.w, vx: (mt.moving || 0) * 40, vy: 0 }, t, false, st); }
    for (var k = 0; k < rt.cars.length; k++) { var cc = rt.cars[k]; if (cc.x > x0 - 60 && cc.x < x1 + 60 && cc.y > y0 - 60 && cc.y < y1 + 60) drawCar(cc, t); }
    // balles
    ctx.strokeStyle = '#FFF1A8'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath();
    for (var b = 0; b < rt.bullets.length; b++) { var bl = rt.bullets[b]; ctx.moveTo(bl.x, bl.y); ctx.lineTo(bl.x - bl.vx * 0.025, bl.y - bl.vy * 0.025); }
    ctx.stroke();
    drawBuildings(st, x0, y0, x1, y1, t, lt);
    drawDecosHigh(st, x0, y0, x1, y1, t);
    // pseudos des coéquipiers (coop)
    if (mates.length) {
      ctx.font = '800 13px Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (mi = 0; mi < mates.length; mi++) {
        mt = mates[mi]; if (mt.inside) continue;
        var ly = mt.y - (mt.carId ? 34 : 28), tw = ctx.measureText(mt.name).width + 14;
        ctx.fillStyle = 'rgba(22,15,36,.82)'; roundRect(mt.x - tw / 2, ly - 10, tw, 20, 10); ctx.fill();
        ctx.strokeStyle = mt.col; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#FFF8EC'; ctx.fillText(mt.name, mt.x, ly + 1);
      }
    }
    drawFx();
    drawNight(st, x0, y0, x1, y1, t, lt);
    drawBeams(st, x0, y0, x1, y1, t, lt);
    if (!opts.demo) drawMarkers(st, x0, y0, x1, y1, t);
    // hélicoptère
    if (rt.heli) {
      var h = rt.heli;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(tinted('#E8F4FF'), h.x - 140, h.y - 140, 280, 280); ctx.restore();
      var hp = proj(h.x - 30, h.y - 40, 300);
      ctx.save(); ctx.translate(hp.x, hp.y);
      ctx.fillStyle = '#1F2A5A'; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 26, 14, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillRect(-50, -3, 28, 6); ctx.strokeStyle = 'rgba(230,230,255,.7)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(Math.cos(h.a) * 50, Math.sin(h.a) * 50); ctx.lineTo(-Math.cos(h.a) * 50, -Math.sin(h.a) * 50); ctx.moveTo(Math.cos(h.a + 1.57) * 50, Math.sin(h.a + 1.57) * 50); ctx.lineTo(-Math.cos(h.a + 1.57) * 50, -Math.sin(h.a + 1.57) * 50); ctx.stroke();
      ctx.restore();
    }
    // textes flottants (taille écran constante)
    texts.forEach(function (tx) {
      ctx.save(); ctx.translate(tx.x, tx.y); ctx.scale(1 / z, 1 / z); ctx.globalAlpha = Math.min(1, tx.life * 2);
      ctx.font = '900 20px Bungee, Rubik, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = OUT; ctx.strokeText(tx.txt, 0, 0); ctx.fillStyle = tx.col; ctx.fillText(tx.txt, 0, 0);
      ctx.restore();
    });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWeather(st, dt, t, lt);
    if (!opts.demo) edgeArrow(st, t);
  }
  function drawBeams(st, x0, y0, x1, y1, t, lt) {
    if (lt.dark < 0.1) return;
    var k = Math.min(1, lt.dark / 0.45);
    V().city().decos.forEach(function (d) {
      if (d.k !== 'phare' || !inView(d.x, d.y, x0, y0, x1, y1, 900)) return;
      var tp = proj(d.x, d.y, 210), a = t * 0.9;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * k;
      var g = ctx.createRadialGradient(tp.x, tp.y, 10, tp.x, tp.y, 900); g.addColorStop(0, 'rgba(255,240,180,.9)'); g.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(tp.x, tp.y); ctx.arc(tp.x, tp.y, 900, a - 0.12, a + 0.12); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.9 * k; ctx.drawImage(tinted('#FFE9A0'), tp.x - 50, tp.y - 50, 100, 100);
      ctx.restore();
    });
  }
  function drawWeather(st, dt, t, lt) {
    var Xm = X(); if (!Xm || !st.weather) return;
    var fx2 = Xm.weatherFx(st);
    if (fx2.cloud > 0.5 && lt.dark < 0.5) { ctx.fillStyle = 'rgba(40,40,70,' + ((fx2.cloud - 0.5) * 0.28).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    if (fx2.fog) {
      var g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.15, W / 2, H / 2, Math.max(W, H) * 0.65);
      g.addColorStop(0, 'rgba(220,215,235,0)'); g.addColorStop(1, 'rgba(220,215,235,.78)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (fx2.rain > 0) {
      var n = Math.round((perf.low ? 60 : 140) * fx2.rain);
      while (rain.length < n) rain.push({ x: Math.random() * W, y: Math.random() * H, l: 10 + Math.random() * 14, s: 700 + Math.random() * 500 });
      rain.length = n;
      ctx.strokeStyle = 'rgba(200,225,255,.45)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (var i = 0; i < rain.length; i++) {
        var r = rain[i]; r.y += r.s * dt; r.x -= r.s * 0.18 * dt;
        if (r.y > H) { r.y = -20; r.x = Math.random() * (W + 100); }
        ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.l * 0.18, r.y + r.l);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(30,40,80,' + (0.12 * fx2.rain).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
      if (st.weather.k === 'orage') {
        if (flash <= 0 && Math.random() < dt * 0.12) { flash = 0.35; if (typeof BetonAudio !== 'undefined' && BetonAudio.thunder) BetonAudio.thunder(); }
        if (flash > 0) { flash -= dt; ctx.fillStyle = 'rgba(240,240,255,' + Math.max(0, flash * 1.6).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
      }
    }
  }
  function setSun(clock) { var h = clock / 60, k = Math.max(-1, Math.min(1, (h - 12.5) / 6)); SUN.x = -k * 14; SUN.y = 8 - (1 - Math.abs(k)) * 2; }
  function drawFx() {
    for (var i = 0; i < fx.length; i++) {
      var p = fx[i], k = p.life / p.max;
      if (p.type === 'smoke') { ctx.globalAlpha = k * 0.7; ctx.fillStyle = p.col; circle(p.x, p.y, p.size); ctx.fill(); }
      else if (p.type === 'star') { ctx.globalAlpha = k; ctx.fillStyle = p.col; star(p.x, p.y, p.size); }
      else if (p.type === 'flash') { ctx.globalAlpha = 1; ctx.fillStyle = p.col; circle(p.x + Math.cos(p.a) * 6, p.y + Math.sin(p.a) * 6, p.size * 0.5); ctx.fill(); }
      else if (p.type === 'foam') { ctx.globalAlpha = k * 0.6; ctx.fillStyle = p.col; circle(p.x, p.y, p.size); ctx.fill(); }
      else if (p.type === 'confetti') { ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore(); }
      else if (p.type === 'swing') { ctx.globalAlpha = k; ctx.strokeStyle = p.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x - Math.cos(p.a) * 14, p.y - Math.sin(p.a) * 14, 18, p.a - 0.9, p.a + 0.9); ctx.stroke(); }
      else { ctx.globalAlpha = k; ctx.fillStyle = p.col; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    }
    ctx.globalAlpha = 1;
  }
  function edgeArrow(st, t) {
    var tgt = st.waypoint; if (!tgt) return;
    var s = toScreen(tgt.x, tgt.y), m = 46;
    if (s.x > m && s.x < W - m && s.y > m + 60 && s.y < H - m) return;
    var cx = W / 2, cy = H / 2, dx = s.x - cx, dy = s.y - cy, k = Math.min((W / 2 - m) / Math.abs(dx || 1), (H / 2 - m) / Math.abs(dy || 1));
    var x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#FF3D8B'; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(18 + Math.sin(t * 6) * 3, 0); ctx.lineTo(-10, -13); ctx.lineTo(-4, 0); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /* ---------- mini-carte et carte ---------- */
  var mapCache = null; // carte de la région en cours
  BetonRegions.sur(function () { mapCache = null; });
  var MINI = { 1: '#4A4458', 2: '#7D7690', 3: '#3F7E3F', 4: '#C9BEDF', 5: '#2C7FA8', 6: '#5A5470' };
  function mapImage() {
    if (mapCache) return mapCache;
    var c = V().city(), s = c.W > 400 ? 1 : 4, cvs = document.createElement('canvas'); cvs.width = cvs.height = c.W * s;
    var g = cvs.getContext('2d'), DC = V().DLIST.map(function (d) { return V().DISTRICTS[d].mini; });
    for (var y = 0; y < c.W; y++) for (var x = 0; x < c.W; x++) {
      var v = c.tiles[y * c.W + x], col = MINI[v];
      if (v === 4) col = DC[c.dist[y * c.W + x]];
      g.fillStyle = col; g.fillRect(x * s, y * s, s, s);
    }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
    c.blds.forEach(function (b) { g.strokeRect(b.x * s + 0.5, b.y * s + 0.5, b.w * s - 1, b.h * s - 1); });
    mapCache = cvs; return cvs;
  }
  /* L'île sur les cartes : même style, dessinée à sa place, à l'est. */
  var ileCache = null;
  function carteIle(g) {
    var L = V().a('large') ? BetonLarge : null; if (!L) return; var I = L.ILE, s = 6;
    if (!ileCache) {
      ileCache = document.createElement('canvas'); ileCache.width = I.W * s; ileCache.height = I.H * s; var k = ileCache.getContext('2d'), x, y;
      for (y = 0; y < I.H * s; y++) for (x = 0; x < I.W * s; x++) { // côte arrondie, relief ombré
        var u = x / s, v = y / s, m = L.marge(u, v), t = I.tiles[Math.floor(v) * I.W + Math.floor(u)], h = L.relief((I.x0 + u) * T, (I.y0 + v) * T); if (m < 0 && t === 5) continue;
        var l = Math.max(0, Math.min(1, h / 176)), o = L.relief((I.x0 + u - 0.4) * T, (I.y0 + v - 0.4) * T) - h, c = t === 1 ? [120, 108, 96] : t === 2 ? [150, 112, 66] : t === 6 ? [196, 178, 140] : m < 1.1 ? [232, 208, 150] : [78 + l * 90, 140 + l * 14, 74 + l * 66];
        o = Math.max(-34, Math.min(34, -o * 1.6)); k.fillStyle = 'rgb(' + Math.round(c[0] + o) + ',' + Math.round(c[1] + o) + ',' + Math.round(c[2] + o) + ')'; k.fillRect(x, y, 1, 1);
      }
      L.BATS.forEach(function (b) { k.fillStyle = b.c; k.fillRect(b.u * s, b.v * s, b.w * s, b.h * s); k.strokeStyle = 'rgba(0,0,0,.45)'; k.lineWidth = 1; k.strokeRect(b.u * s + 0.5, b.v * s + 0.5, b.w * s - 1, b.h * s - 1); });
    }
    g.drawImage(ileCache, I.x0 * T, I.y0 * T, I.W * T, I.H * T);
  }
  var VOYAGE = '#C9A2FF'; // accès aux autres régions (autoroute, tunnel, gare, ferry)
  function acces(st) { return typeof BetonVoyage !== 'undefined' ? BetonVoyage.acces(st) : []; }
  function carteAnneau(g, st) { // prochain anneau, bouée ou cible
    var p = st.job && st.job.tgt && /anneaux|largage|tourile/.test(st.job.k) ? st.job.tgt : st.story && st.story.active && (st.story.active.an || st.story.active.larg) ? st.story.active.tgt : null; if (!p) return;
    g.strokeStyle = '#5EF0FF'; g.lineWidth = 18; g.beginPath(); g.arc(p.x, p.y, 60, 0, 7); g.stroke();
  }
  function drawMini(mc, st, t) {
    var g = mc.getContext('2d'), w = mc.width, h = mc.height, img = mapImage(), c = V().city(), s = img.width / (c.W * T);
    var pp = V().playerPos(st), pcm = st.player.car && st.rt.playerCar, scale = w / (pcm ? 1300 + Math.min(900, Math.abs(pcm.v) * 2.2) : 1300); // plus large à grande vitesse
    g.save(); g.clearRect(0, 0, w, h);
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 1, 0, 7); g.clip();
    g.fillStyle = '#1E6E96'; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2); g.scale(scale, scale); g.translate(-pp.x, -pp.y);
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, img.width / s, img.height / s); carteIle(g); carteAnneau(g, st);
    var gp = st.rt.gps;
    if (gp && gp.pts.length > 1) { g.strokeStyle = '#FF3D8B'; g.lineWidth = 30; g.lineJoin = 'round'; g.beginPath(); g.moveTo(gp.pts[0].x, gp.pts[0].y); gp.pts.forEach(function (p) { g.lineTo(p.x, p.y); }); g.stroke(); }
    c.places.forEach(function (p) {
      var col = st.props[p.id] ? '#3DFFA2' : BetonEco.PTYPES[p.type] ? '#FFD23F' : p.type === 'hopital' ? '#FF5470' : p.type === 'police' ? '#6CA8FF' : null;
      if (!col) return; g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 12; g.beginPath(); g.arc(p.door.x, p.door.y, 34, 0, 7); g.fill(); g.stroke();
    });
    acces(st).forEach(function (l) { g.fillStyle = VOYAGE; g.strokeStyle = '#000'; g.lineWidth = 12; g.beginPath(); g.arc(l.ici.x, l.ici.y, 42, 0, 7); g.fill(); g.stroke(); });
    st.rt.cars.forEach(function (k) { if (k.drv === 'cop' || k.drv === 'gang') { g.fillStyle = k.drv === 'gang' ? '#3DFFA2' : (Math.floor(t * 6) % 2 ? '#FF2D55' : '#2D7BFF'); g.beginPath(); g.arc(k.x, k.y, 30, 0, 7); g.fill(); } });
    st.rt.peds.forEach(function (k) { if (k.kind === 'cop' && k.mode !== 'ko') { g.fillStyle = '#6CA8FF'; g.beginPath(); g.arc(k.x, k.y, 20, 0, 7); g.fill(); } });
    var Xm = X();
    if (Xm && st.story) {
      if (!st.story.active) Xm.availableStories(st).forEach(function (m) { var p = Xm.pos(m.at); g.fillStyle = Xm.CAST[m.who].col; g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(p.x, p.y, 44, 0, 7); g.fill(); g.stroke(); });
      if (st.job && st.job.k === 'course') { var cp = Xm.raceCps(Xm.AM[st.job.id])[st.job.i]; if (cp) { g.strokeStyle = '#5EF0FF'; g.lineWidth = 18; g.beginPath(); g.arc(cp.x, cp.y, 60, 0, 7); g.stroke(); } }
      st.rt.peds.forEach(function (k) { if (k.guard && k.mode !== 'ko') { g.fillStyle = k.susp > 0.5 ? '#FF2D55' : '#FFB020'; g.beginPath(); g.moveTo(k.x, k.y); g.arc(k.x, k.y, 170, k.a - 0.65, k.a + 0.65); g.closePath(); g.globalAlpha = 0.4; g.fill(); g.globalAlpha = 1; } else if (k.mission && k.hostile && k.mode !== 'ko') { g.fillStyle = '#FF2D55'; g.beginPath(); g.arc(k.x, k.y, 22, 0, 7); g.fill(); } });
    }
    if (st.waypoint) { g.fillStyle = '#FF3D8B'; g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(st.waypoint.x, st.waypoint.y, 40, 0, 7); g.fill(); g.stroke(); }
    if (st.rt.heli) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(st.rt.heli.x, st.rt.heli.y, 130, 0, 7); g.fill(); }
    (st.rt.mates || []).forEach(function (m) { if (m.inside) return; g.fillStyle = m.col; g.strokeStyle = '#160F24'; g.lineWidth = 12; g.beginPath(); g.arc(m.x, m.y, 46, 0, 7); g.fill(); g.stroke(); });
    g.restore();
    // joueur (flèche fixe au centre)
    var a = st.player.car && st.rt.playerCar ? st.rt.playerCar.a : st.player.a;
    g.save(); g.translate(w / 2, h / 2); g.rotate(a);
    g.fillStyle = '#FFFFFF'; g.strokeStyle = '#160F24'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -6); g.lineTo(-3, 0); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  function drawMap(mc, st, t, view) {
    var g = mc.getContext('2d'), w = mc.width, h = mc.height, img = mapImage(), c = V().city(), M = c.W * T;
    // carte large : ville et île côte à côte ; en hauteur : l'une ou l'autre (bouton « Île », ou là où se trouve le joueur)
    var il = c.ile, tout = il && w / h > 1.35, vi = il && !tout && (view.ile != null ? view.ile : V().playerPos(st).x > (c.W + 14) * T), MX = tout ? (il.x0 + il.W + 3) * T : M;
    var sc = (tout ? Math.min(w / MX, h / M) : vi ? Math.min(w, h) / (il.W + 8) / T : Math.min(w, h) / M) * (view.zoom || 1) * 0.96, ox = w / 2 - (view.cx != null ? view.cx : vi ? (il.x0 + il.W / 2) * T : MX / 2) * sc, oy = h / 2 - (view.cy != null ? view.cy : vi ? (il.y0 + il.H / 2) * T : M / 2) * sc;
    view.sc = sc; view.ox = ox; view.oy = oy;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#16405A'; g.fillRect(0, 0, w, h);
    g.setTransform(sc, 0, 0, sc, ox, oy);
    g.imageSmoothingEnabled = sc * T < 6 ? true : false;
    g.drawImage(img, 0, 0, M, M); carteIle(g);
    var pr = window.devicePixelRatio > 1 ? 2 : 1, u = pr / sc;
    // noms de quartiers
    g.font = '900 ' + (15 * u) + 'px Bungee, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var LBL = (V().region().etiquettes || []).slice();
    if (il) LBL.push([il.n, (il.x0 + il.W / 2) / c.P, (il.y0 + il.H * 0.62) / c.P]);
    LBL.forEach(function (l) { var x = l[1] * c.P * T, y = l[2] * c.P * T; g.lineWidth = 5 * u; g.strokeStyle = 'rgba(22,15,36,.85)'; g.strokeText(l[0].toUpperCase(), x, y); g.fillStyle = 'rgba(255,248,236,.92)'; g.fillText(l[0].toUpperCase(), x, y); });
    var Xm = X();
    if (Xm && st.turf && view.turf) {
      for (var by = 0; by < c.NB; by++) for (var bx = 0; bx < c.NB; bx++) {
        var dname = V().blockDistrict(bx, by), own = st.turf.d[dname]; if (!own) continue;
        g.fillStyle = Xm.GANGS[own.g].col; g.globalAlpha = own.g === 'joueur' ? 0.38 : 0.26; g.fillRect(bx * c.P * T, by * c.P * T, c.P * T, c.P * T); g.globalAlpha = 1;
      }
    }
    var gp = st.rt.gps;
    if (gp && gp.pts.length > 1) { g.strokeStyle = '#FF3D8B'; g.lineWidth = 5 * u; g.lineJoin = 'round'; g.beginPath(); g.moveTo(gp.pts[0].x, gp.pts[0].y); gp.pts.forEach(function (p) { g.lineTo(p.x, p.y); }); g.stroke(); }
    view.hits = [];
    c.places.forEach(function (p) {
      var pt = BetonEco.PTYPES[p.type], owned = !!st.props[p.id];
      var col = owned ? '#3DFFA2' : pt ? (pt.lvl > st.level ? '#9C8FB8' : '#FFD23F') : p.type === 'hopital' ? '#FF5470' : p.type === 'police' ? '#6CA8FF' : p.type === 'drop' ? '#3DFFA2' : '#FFF4A8';
      var gl = owned ? '⌂' : pt ? '€' : p.type === 'hopital' ? '+' : p.type === 'police' ? '★' : p.type === 'drop' ? '⚙' : '•';
      var r = 11 * u;
      g.fillStyle = col; g.strokeStyle = '#160F24'; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(p.door.x, p.door.y, r, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#160F24'; g.font = '900 ' + (13 * u) + 'px Rubik, sans-serif'; g.fillText(gl, p.door.x, p.door.y + u);
      view.hits.push({ x: p.door.x, y: p.door.y, r: r * 1.6, place: p });
    });
    if (Xm && st.story) {
      var mk = function (x, y, col, gl, lab) { var r2 = 12 * u; g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(x, y, r2, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#160F24'; g.font = '900 ' + (12 * u) + 'px Rubik, sans-serif'; g.fillText(gl, x, y + u); view.hits.push({ x: x, y: y, r: r2 * 1.6, poi: { name: lab, x: x, y: y } }); };
      if (!st.story.active) Xm.availableStories(st).forEach(function (m) { var p = Xm.pos(m.at); mk(p.x, p.y - 30, Xm.CAST[m.who].col, '!', 'Mission : ' + m.n); });
      if (!st.job) Xm.activites().forEach(function (ac) { if (st.level < ac.lvl) return; var p = Xm.pos(ac.start); mk(p.x + 40, p.y, ac.k === 'course' ? '#5EF0FF' : ac.k === 'taxi' ? '#FFD23F' : '#FF8A3D', ac.k === 'course' ? '⚑' : ac.k === 'taxi' ? 'T' : 'P', ac.n); });
      var fr = typeof BetonScene !== 'undefined' && BetonScene.boutique(); if (fr) { mk(fr.x, fr.y, '#FF9EC8', 'F', fr.n); }
      c.docks.concat(il ? il.docks : []).forEach(function (d) { mk(d.x, d.y, '#3A86FF', '⚓', d.n + ' (bateaux)'); });
      acces(st).forEach(function (l) { mk(l.ici.x, l.ici.y, VOYAGE, '⇄', l.n + ' vers ' + l.dest.n); });
      if (il) { il.places.forEach(function (p) { mk(p.door.x, p.door.y, '#2EC4B6', 'B', p.name); }); BetonLarge.SPOTS.forEach(function (q) { if (V().CARS[q.t].vol && (q.t !== 'martinet' || st.large && st.large.martinet)) mk(q.x, q.y, '#FFB35C', '✈', V().CARS[q.t].n); }); BetonLarge.RAMPES.forEach(function (r) { mk(r.x, r.y, '#FF8A3D', '◢', 'Tremplin : ' + r.n); }); }
    }
    if (st.waypoint) { g.fillStyle = '#FF3D8B'; g.strokeStyle = '#fff'; g.lineWidth = 3 * u; g.beginPath(); g.arc(st.waypoint.x, st.waypoint.y, 9 * u, 0, 7); g.fill(); g.stroke(); }
    var pp = V().playerPos(st), a = st.player.car && st.rt.playerCar ? st.rt.playerCar.a : st.player.a;
    g.save(); g.translate(pp.x, pp.y); g.rotate(a); g.scale(u, u);
    g.fillStyle = '#fff'; g.strokeStyle = '#160F24'; g.lineWidth = 3; g.beginPath(); g.moveTo(14, 0); g.lineTo(-9, -9); g.lineTo(-4, 0); g.lineTo(-9, 9); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ---------- défense des descentes (tower defense) ---------- */
  function drawTD(cvs, st, t, sel) {
    var Xm = X(), td = st.raid && st.raid.td; if (!Xm || !td) return null;
    var g = cvs.getContext('2d'), w = cvs.width, h = cvs.height, GW = Xm.TDW, GH = Xm.TDH;
    var tr = h > w * 1.15, VW = tr ? GH : GW, VH = tr ? GW : GH;
    var cs = Math.floor(Math.min(w / (VW + 0.4), h / (VH + 0.4))), ox0 = Math.round((w - cs * VW) / 2), oy0 = Math.round((h - cs * VH) / 2);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#140B26'; g.fillRect(0, 0, w, h);
    // en portrait, la grille est transposée (x <-> y) : on dessine dans le repère de la grille
    if (tr) g.setTransform(0, 1, 1, 0, ox0, oy0); else g.setTransform(1, 0, 0, 1, ox0, oy0);
    var ox = 0, oy = 0;
    var path = Xm.tdPathCells(td.pi), set = {}; path.forEach(function (k) { set[k] = 1; });
    for (var y = 0; y < GH; y++) for (var x = 0; x < GW; x++) {
      var on = set[x + ',' + y];
      g.fillStyle = on ? '#4A4458' : ((x + y) % 2 ? '#2E2148' : '#33264F');
      g.fillRect(ox + x * cs, oy + y * cs, cs, cs);
      if (on) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(ox + x * cs + cs * 0.42, oy + y * cs + cs * 0.42, cs * 0.16, cs * 0.16); }
    }
    var P = Xm.TD_PATHS[td.pi], s0 = P[0], e0 = P[P.length - 1];
    g.fillStyle = '#2D7BFF'; g.fillRect(ox + s0[0] * cs, oy + s0[1] * cs, cs * 0.2, cs);
    g.fillStyle = '#FFD23F'; g.strokeStyle = OUT; g.lineWidth = 3; g.fillRect(ox + e0[0] * cs + cs * 0.15, oy + e0[1] * cs + cs * 0.15, cs * 0.7, cs * 0.7); g.strokeRect(ox + e0[0] * cs + cs * 0.15, oy + e0[1] * cs + cs * 0.15, cs * 0.7, cs * 0.7);
    g.fillStyle = OUT; g.font = '900 ' + Math.round(cs * 0.4) + 'px Bungee, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; txt(g, '€', ox + (e0[0] + 0.5) * cs, oy + (e0[1] + 0.52) * cs, tr);
    td.tw.forEach(function (tw, i) {
      var D = Xm.TOWERS[tw[2]], cx = ox + (tw[0] + 0.5) * cs, cy = oy + (tw[1] + 0.5) * cs;
      if (sel && sel.i === i) { g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, D.range * (tw[3] > 1 ? 1.15 : 1) * cs, 0, 7); g.stroke(); }
      g.fillStyle = '#1C1034'; g.beginPath(); g.arc(cx, cy, cs * 0.42, 0, 7); g.fill();
      g.fillStyle = D.col; g.strokeStyle = OUT; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, cs * 0.32, 0, 7); g.fill(); g.stroke();
      g.fillStyle = OUT; g.font = '900 ' + Math.round(cs * 0.32) + 'px Rubik, sans-serif'; txt(g, { confettis: '✶', mousse: '≈', petards: '✹', vigile: 'V' }[tw[2]] || '?', cx, cy + 1, tr);
      if (tw[3] > 1) { g.fillStyle = '#FFD23F'; star2(g, cx + cs * 0.3, cy - cs * 0.3, cs * 0.14); }
      var cd = Xm.TOWERS[tw[2]].cd;
      if (tw[4] > cd - 0.12) {
        g.strokeStyle = D.col; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, cs * (0.45 + (cd - tw[4]) * 3), 0, 7); g.stroke();
        for (var q = 0; q < td.en.length; q++) if (td.en[q][0] === tw[5]) { var tp = Xm.tdAt(td.pi, td.en[q][2]); g.lineWidth = D.aoe ? 6 : 3; g.setLineDash(D.aoe ? [] : [4, 6]); g.beginPath(); g.moveTo(cx, cy); g.lineTo(ox + tp.x * cs, oy + tp.y * cs); g.stroke(); g.setLineDash([]); break; }
      }
    });
    td.en.forEach(function (e) {
      var p = Xm.tdAt(td.pi, e[2]), C = Xm.COPS[e[1]], ex = ox + p.x * cs, ey = oy + p.y * cs, r = cs * (e[1] === 'chien' ? 0.18 : e[1] === 'swat' ? 0.3 : 0.24);
      g.fillStyle = e[1] === 'chien' ? '#A0522D' : e[1] === 'swat' ? '#23263A' : '#2D4B9B'; g.strokeStyle = OUT; g.lineWidth = 2;
      g.beginPath(); g.arc(ex, ey + Math.sin(t * 12 + e[0]) * 1.5, r, 0, 7); g.fill(); g.stroke();
      if (e[1] === 'bouclier') { g.fillStyle = '#C9D6E3'; g.fillRect(ex + r * 0.4, ey - r, r * 0.45, r * 2); g.strokeRect(ex + r * 0.4, ey - r, r * 0.45, r * 2); }
      if (e[4] > 0) { g.fillStyle = 'rgba(94,240,255,.5)'; g.beginPath(); g.arc(ex, ey, r * 1.3, 0, 7); g.fill(); }
      var f = Math.max(0, e[3] / (C.hp * (1 + st.level * 0.02)));
      g.fillStyle = '#160F24'; g.fillRect(ex - cs * 0.25, ey - r - 7, cs * 0.5, 4); g.fillStyle = f > 0.5 ? '#3DFFA2' : '#FF2D55'; g.fillRect(ex - cs * 0.25, ey - r - 7, cs * 0.5 * f, 4);
    });
    if (sel && sel.x != null && sel.i == null) { g.strokeStyle = '#FFD23F'; g.lineWidth = 3; g.strokeRect(ox + sel.x * cs + 2, oy + sel.y * cs + 2, cs - 4, cs - 4); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    return { ox: ox0, oy: oy0, cs: cs, tr: tr };
  }
  function txt(g, s2, x, y, tr) { g.save(); g.translate(x, y); if (tr) g.transform(0, 1, 1, 0, 0, 0); g.fillText(s2, 0, 0); g.restore(); }
  function star2(g, x, y, r) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
  function setPerf(low) { perf.low = !!low; }

  return {
    drawTD: drawTD, setPerf: setPerf,
    init: init, resize: resize, draw: draw, onEvent: onEvent, toWorld: toWorld, toScreen: toScreen, addShake: addShake,
    floatText: floatText, burst: burst, drawMini: drawMini, drawMap: drawMap, cam: cam, shade: shade
  };
})();
