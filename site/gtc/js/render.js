/* Grand Thune City — rendu de la ville (Canvas 2D, vue de dessus avec perspective des immeubles façon maquette).
 * Direction artistique : coucher de soleil néon, contours épais, couleurs franches. Aucune image externe.
 */
var BetonRender = (function () {
  'use strict';
  var cv, ctx, W = 1, H = 1, dpr = 1, cam = { x: 0, y: 0, z: 1, sx: 0, sy: 0 }, shake = 0, fx = [], skids = [], texts = [];
  var CAMZ = 1150, OUT = '#160F24', T = 32, glow = null, visB = [];
  var V = function () { return BetonVille; };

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
    }
  }
  function stepFx(st, dt) {
    var out = [];
    for (var i = 0; i < fx.length; i++) {
      var p = fx[i]; p.life -= dt; if (p.life <= 0) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'smoke') { p.vx *= 0.97; p.vy = p.vy * 0.97 - 8 * dt; p.size += dt * 10; } else { p.vx *= 0.9; p.vy *= 0.9; }
      out.push(p);
    }
    fx = out;
    for (var j = texts.length - 1; j >= 0; j--) { texts[j].life -= dt; texts[j].y -= dt * 30; if (texts[j].life <= 0) texts.splice(j, 1); }
    // traces de pneus et fumée des voitures abîmées
    var cars = st.rt.cars;
    for (var k = 0; k < cars.length; k++) {
      var c = cars[k];
      if (c.skid && Math.abs(c.v) > 30) {
        var C = V().CARS[c.type], fx0 = Math.cos(c.a), fy0 = Math.sin(c.a), bx = c.x - fx0 * C.len * 0.32, by = c.y - fy0 * C.len * 0.32;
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
    var so = Math.min(26, z * 0.18);
    ctx.fillRect(x0 + so * 0.6, y0 + so, (x1 - x0), (y1 - y0));
    ctx.lineJoin = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.2;
    var wall = b.wall;
    if (cam.y > y1) { quad(D, C, cc, dd); ctx.fillStyle = sh(wall, 0); ctx.fill(); ctx.stroke(); windows(b, D, C, dd, cc, lt, 0); }
    if (cam.y < y0) { quad(A, B, bb, a); ctx.fillStyle = sh(wall, -0.35); ctx.fill(); ctx.stroke(); windows(b, A, B, a, bb, lt, 1); }
    if (cam.x < x0) { quad(A, D, dd, a); ctx.fillStyle = sh(wall, -0.18); ctx.fill(); ctx.stroke(); windows(b, D, A, dd, a, lt, 2); }
    if (cam.x > x1) { quad(B, C, cc, bb); ctx.fillStyle = sh(wall, 0.12); ctx.fill(); ctx.stroke(); windows(b, B, C, bb, cc, lt, 3); }
    // toit
    quad(a, bb, cc, dd); ctx.fillStyle = b.roof; ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke();
    roofDetails(b, a, bb, cc, dd, t);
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
  function drawCar(c, t) {
    var C = V().CARS[c.type], L = C.len, Wd = C.wid, col = c.type === 'police' ? '#F4F4F8' : c.col, dead = c.hp <= 0;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
    ctx.fillStyle = 'rgba(10,5,25,.35)'; roundRect(-L / 2 + 3, -Wd / 2 + 5, L, Wd, 7); ctx.fill();
    ctx.fillStyle = dead ? '#2A2430' : col; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4;
    roundRect(-L / 2, -Wd / 2, L, Wd, 7); ctx.fill(); ctx.stroke();
    if (!dead) {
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
      ctx.fillStyle = c.v < -5 ? '#FFFFFF' : '#FF3355'; ctx.fillRect(-L / 2 + 1, -Wd / 2 + 2, 3, 5); ctx.fillRect(-L / 2 + 1, Wd / 2 - 7, 3, 5);
      if (c.siren || c.type === 'police') {
        var on = c.siren && (Math.floor(t * 8) % 2 === 0);
        ctx.fillStyle = on ? '#FF2D55' : '#5A1020'; ctx.fillRect(-L * 0.16, -Wd / 2 + 4, 6, (Wd - 8) / 2);
        ctx.fillStyle = !on && c.siren ? '#2D7BFF' : '#10204A'; ctx.fillRect(-L * 0.16, 0, 6, (Wd - 8) / 2);
      }
    }
    ctx.restore();
  }
  function drawPed(p, t, isPlayer, st) {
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
    ctx.fillStyle = p.col; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 9, 0, 0, 7); ctx.fill(); ctx.stroke();
    // bras / arme
    var w = isPlayer ? st.player.weapon : p.w ? p.w : (p.kind === 'cop' || (p.kind === 'gang' && p.hostile) ? 'pistolet' : null);
    if (w === 'pistolet' || w === 'smg') { ctx.fillStyle = '#20202A'; ctx.fillRect(6, -1.5 + (w === 'smg' ? 0 : 3), w === 'smg' ? 12 : 9, 3.2); }
    else if (w === 'batte') { ctx.strokeStyle = '#B07A45'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(5, 6); ctx.lineTo(18, 10); ctx.stroke(); }
    ctx.fillStyle = p.skin; ctx.strokeStyle = OUT; ctx.lineWidth = 2; circle(1.5, 0, 4.8); ctx.fill(); ctx.stroke();
    if (p.kind === 'cop') { ctx.fillStyle = '#16224A'; ctx.beginPath(); ctx.arc(1.5, 0, 4.8, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); ctx.fillRect(4, -2.5, 3, 5); }
    else if (p.kind === 'gang') { ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(1.5, 0, 4.8, Math.PI * 0.6, Math.PI * 1.4); ctx.fill(); }
    else if (isPlayer) { ctx.fillStyle = '#2A1B12'; ctx.beginPath(); ctx.arc(1.5, 0, 4.8, Math.PI * 0.55, Math.PI * 1.45); ctx.fill(); ctx.strokeStyle = '#FFD23F'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 6.8, -0.9, 0.9); ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(40,25,15,.85)'; ctx.beginPath(); ctx.arc(1.5, 0, 4.8, Math.PI * 0.7, Math.PI * 1.3); ctx.fill(); }
    ctx.restore();
    if (p.kind === 'gang' && p.hostile) { ctx.fillStyle = '#FF2D55'; star(p.x, p.y - 17, 3); }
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
    if (!opts.demo) edgeArrow(st, t);
  }
  function drawFx() {
    for (var i = 0; i < fx.length; i++) {
      var p = fx[i], k = p.life / p.max;
      if (p.type === 'smoke') { ctx.globalAlpha = k * 0.7; ctx.fillStyle = p.col; circle(p.x, p.y, p.size); ctx.fill(); }
      else if (p.type === 'star') { ctx.globalAlpha = k; ctx.fillStyle = p.col; star(p.x, p.y, p.size); }
      else if (p.type === 'flash') { ctx.globalAlpha = 1; ctx.fillStyle = p.col; circle(p.x + Math.cos(p.a) * 6, p.y + Math.sin(p.a) * 6, p.size * 0.5); ctx.fill(); }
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
  var mapCache = null;
  var MINI = { 1: '#4A4458', 2: '#7D7690', 3: '#3F7E3F', 4: '#C9BEDF', 5: '#2C7FA8', 6: '#5A5470' };
  function mapImage() {
    if (mapCache) return mapCache;
    var c = V().city(), s = 4, cvs = document.createElement('canvas'); cvs.width = cvs.height = c.W * s;
    var g = cvs.getContext('2d'), DC = ['#6B5B95', '#3D7EA6', '#7FB069', '#B8E0A0', '#C49A5B'];
    for (var y = 0; y < c.W; y++) for (var x = 0; x < c.W; x++) {
      var v = c.tiles[y * c.W + x], col = MINI[v];
      if (v === 4) col = DC[c.dist[y * c.W + x]];
      g.fillStyle = col; g.fillRect(x * s, y * s, s, s);
    }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
    c.blds.forEach(function (b) { g.strokeRect(b.x * s + 0.5, b.y * s + 0.5, b.w * s - 1, b.h * s - 1); });
    mapCache = cvs; return cvs;
  }
  function drawMini(mc, st, t) {
    var g = mc.getContext('2d'), w = mc.width, h = mc.height, img = mapImage(), c = V().city(), s = img.width / (c.W * T);
    var pp = V().playerPos(st), scale = w / 1300; // 1300 unités visibles
    g.save(); g.clearRect(0, 0, w, h);
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 1, 0, 7); g.clip();
    g.fillStyle = '#1E6E96'; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2); g.scale(scale, scale); g.translate(-pp.x, -pp.y);
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, img.width / s, img.height / s);
    var gp = st.rt.gps;
    if (gp && gp.pts.length > 1) { g.strokeStyle = '#FF3D8B'; g.lineWidth = 30; g.lineJoin = 'round'; g.beginPath(); g.moveTo(gp.pts[0].x, gp.pts[0].y); gp.pts.forEach(function (p) { g.lineTo(p.x, p.y); }); g.stroke(); }
    c.places.forEach(function (p) {
      var col = st.props[p.id] ? '#3DFFA2' : BetonEco.PTYPES[p.type] ? '#FFD23F' : p.type === 'hopital' ? '#FF5470' : p.type === 'police' ? '#6CA8FF' : null;
      if (!col) return; g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 12; g.beginPath(); g.arc(p.door.x, p.door.y, 34, 0, 7); g.fill(); g.stroke();
    });
    st.rt.cars.forEach(function (k) { if (k.drv === 'cop' || k.drv === 'gang') { g.fillStyle = k.drv === 'gang' ? '#3DFFA2' : (Math.floor(t * 6) % 2 ? '#FF2D55' : '#2D7BFF'); g.beginPath(); g.arc(k.x, k.y, 30, 0, 7); g.fill(); } });
    st.rt.peds.forEach(function (k) { if (k.kind === 'cop' && k.mode !== 'ko') { g.fillStyle = '#6CA8FF'; g.beginPath(); g.arc(k.x, k.y, 20, 0, 7); g.fill(); } });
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
    var sc = Math.min(w, h) / M * (view.zoom || 1) * 0.96, ox = w / 2 - (view.cx != null ? view.cx : M / 2) * sc, oy = h / 2 - (view.cy != null ? view.cy : M / 2) * sc;
    view.sc = sc; view.ox = ox; view.oy = oy;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#16405A'; g.fillRect(0, 0, w, h);
    g.setTransform(sc, 0, 0, sc, ox, oy);
    g.imageSmoothingEnabled = sc * T < 6 ? true : false;
    g.drawImage(img, 0, 0, M, M);
    var pr = window.devicePixelRatio > 1 ? 2 : 1, u = pr / sc;
    // noms de quartiers
    g.font = '900 ' + (15 * u) + 'px Bungee, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var LBL = [['Colline des Villas', 1.3, 1.1], ['Zone industrielle', 6.4, 1.1], ['Centre-ville', 4, 4], ['Les Mouettes', 1.2, 6.4], ['Le Port', 6.4, 6.0]];
    LBL.forEach(function (l) { var x = l[1] * c.P * T, y = l[2] * c.P * T; g.lineWidth = 5 * u; g.strokeStyle = 'rgba(22,15,36,.85)'; g.strokeText(l[0].toUpperCase(), x, y); g.fillStyle = 'rgba(255,248,236,.92)'; g.fillText(l[0].toUpperCase(), x, y); });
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
    if (st.waypoint) { g.fillStyle = '#FF3D8B'; g.strokeStyle = '#fff'; g.lineWidth = 3 * u; g.beginPath(); g.arc(st.waypoint.x, st.waypoint.y, 9 * u, 0, 7); g.fill(); g.stroke(); }
    var pp = V().playerPos(st), a = st.player.car && st.rt.playerCar ? st.rt.playerCar.a : st.player.a;
    g.save(); g.translate(pp.x, pp.y); g.rotate(a); g.scale(u, u);
    g.fillStyle = '#fff'; g.strokeStyle = '#160F24'; g.lineWidth = 3; g.beginPath(); g.moveTo(14, 0); g.lineTo(-9, -9); g.lineTo(-4, 0); g.lineTo(-9, 9); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  return {
    init: init, resize: resize, draw: draw, onEvent: onEvent, toWorld: toWorld, toScreen: toScreen, addShake: addShake,
    floatText: floatText, burst: burst, drawMini: drawMini, drawMap: drawMap, cam: cam, shade: shade
  };
})();
