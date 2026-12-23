/* Fête de poche — PartyKit : boîte à outils partagée des mini-jeux de fête
 * (arene, tresor, patate, peche, fragile, memoire, ballons, pouces).
 * Ce fichier n'enregistre aucun jeu. Le haut (maths, aléatoire, classement) est pur (chargé dans Node) ;
 * tout ce qui touche au DOM n'est appelé que depuis mount/render.
 *
 *   PartyKit.rng(seed)            générateur déterministe → fonction () ∈ [0,1)
 *   PartyKit.r2(x) / r1(x)        arrondis pour les snapshots
 *   PartyKit.clamp, lerp, len
 *   PartyKit.rank(pids, key)      classement trié par key(pid) décroissante (tableau ou nombre)
 *   PartyKit.vec(m)               valide un vecteur joystick {x,y} reçu d'un client → {x,y} de norme ≤ 1
 *   --- DOM ---
 *   PartyKit.css()                injecte le CSS commun (HUD, bannière, joystick, tableau de fin)
 *   PartyKit.canvas(el)           {cv,g,w,h,resize(),destroy()} canvas plein cadre, dpr ≤ 2
 *   PartyKit.loop(fn)             boucle rAF fn(dt, now) → stop()
 *   PartyKit.Interp(delay)        tampon d'interpolation de snapshots portant un temps hôte T
 *   PartyKit.img(svg) / skin(skin,color) / deco(name)   images (cache) pour drawImage
 *   PartyKit.FX()                 particules + textes flottants + secousse sur canvas
 *   PartyKit.joystick(zone, cb)   joystick flottant tactile (+ clavier ZQSD/WASD/flèches)
 *   PartyKit.sender(ctx)          envoi limité (~16/s) d'un vecteur de déplacement
 *   PartyKit.banner(el, txt)      gros texte qui claque puis s'efface
 *   PartyKit.board(ctx, rows, t)  HTML du tableau de fin (classement)
 *   PartyKit.tone(freq, dur)      petite note (pour la mémoire) — respecte la sourdine
 */
(function (global) {
  'use strict';
  var PK = {};
  PK.rng = function (seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  PK.seed = function () { return Math.floor(Math.random() * 2147483646) + 1; };
  PK.r2 = function (x) { return Math.round(x * 100) / 100; };
  PK.r1 = function (x) { return Math.round(x * 10) / 10; };
  PK.clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  PK.lerp = function (a, b, k) { return a + (b - a) * k; };
  PK.len = function (x, y) { return Math.sqrt(x * x + y * y); };
  PK.vec = function (m) {
    var x = +m.x, y = +m.y;
    if (!isFinite(x) || !isFinite(y)) return { x: 0, y: 0 };
    var l = Math.sqrt(x * x + y * y);
    if (l > 1) { x /= l; y /= l; }
    return { x: x, y: y };
  };
  // classement : key(pid) → nombre ou tableau de nombres (comparaison lexicographique, plus grand = mieux)
  PK.rank = function (pids, key) {
    var k = {}; pids.forEach(function (p) { var v = key(p); k[p] = Array.isArray(v) ? v : [v]; });
    return pids.slice().sort(function (a, b) {
      var A = k[a], B = k[b];
      for (var i = 0; i < Math.max(A.length, B.length); i++) { var d = (B[i] || 0) - (A[i] || 0); if (d) return d; }
      return 0;
    });
  };
  PK.pick = function (arr, r) { return arr[Math.floor((r || Math.random)() * arr.length)]; };

  /* ================================ DOM ================================ */
  var CSS = [
    '.pk{position:absolute;inset:0;overflow:hidden;touch-action:none;color:var(--th-text,#fff);-webkit-user-select:none;user-select:none}',
    '.pk-cv{position:absolute;inset:0;width:100%;height:100%;display:block}',
    '.pk-hud{position:absolute;z-index:4;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:6px calc(10px + var(--sr,0px)) 0 calc(10px + var(--sl,0px));pointer-events:none}',
    '.pk-pill{font-family:var(--display);font-size:1.15rem;line-height:1;padding:6px 12px 5px;border:2.5px solid var(--ink);border-radius:99px;background:var(--paper);color:var(--ink);box-shadow:0 3px 0 var(--ink);white-space:nowrap}',
    '.pk-pill.sun{background:var(--sun)}.pk-pill.hot{background:#FF4F6D;color:#fff;animation:pkPulse .5s infinite alternate}',
    '.pk-pill small{font-family:var(--body);font-weight:800;font-size:.8125rem;opacity:.75;margin-left:3px}',
    '@keyframes pkPulse{to{transform:scale(1.08)}}',
    '.pk-banner{position:absolute;z-index:6;left:0;right:0;top:38%;text-align:center;pointer-events:none;font-family:var(--display);font-size:clamp(2.4rem,13vw,4.6rem);line-height:1;color:#fff;-webkit-text-stroke:2px var(--ink);paint-order:stroke;text-shadow:0 5px 0 var(--ink);animation:pkBan 1.1s cubic-bezier(.2,1.6,.4,1) forwards}',
    '.pk-banner.small{font-size:clamp(1.6rem,8vw,2.6rem)}.pk-banner.bad{color:#FF6B81}.pk-banner.gold{color:var(--sun)}',
    '@keyframes pkBan{0%{transform:scale(.2) rotate(-8deg);opacity:0}18%{transform:scale(1.1) rotate(2deg);opacity:1}30%{transform:scale(1)}80%{opacity:1}100%{transform:translateY(-30px);opacity:0}}',
    '.pk-joy{position:absolute;z-index:5;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:3px solid rgba(255,255,255,.75);background:rgba(30,26,58,.25);pointer-events:none;display:none}',
    '.pk-joy i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:var(--paper);border:3px solid var(--ink);box-shadow:0 4px 0 var(--ink)}',
    '.pk-joy.on{display:block}',
    '.pk-hint{position:absolute;z-index:3;left:0;right:0;bottom:calc(10px + var(--sb,0px));text-align:center;font-weight:800;font-size:.85rem;opacity:.85;pointer-events:none;text-shadow:0 1px 3px rgba(0,0,0,.6)}',
    '.pk-btn~.pk-hint{left:12px;right:118px;text-align:left}',
    '.pk-btn{position:absolute;z-index:5;right:calc(16px + var(--sr,0px));bottom:calc(26px + var(--sb,0px));width:92px;height:92px;border-radius:50%;border:3px solid var(--ink);background:var(--pink);color:#fff;font-family:var(--display);font-size:1.15rem;box-shadow:0 6px 0 var(--ink);touch-action:none;-webkit-text-stroke:1px var(--ink);paint-order:stroke}',
    '.pk-btn:active,.pk-btn.press{transform:translateY(4px);box-shadow:0 2px 0 var(--ink)}',
    '.pk-btn.cd{filter:grayscale(.8) brightness(.8)}',
    '.pk-end{position:absolute;z-index:7;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92%,420px);max-height:86%;overflow:auto;background:var(--paper);color:var(--ink);border:3px solid var(--ink);border-radius:22px;box-shadow:0 7px 0 var(--ink);padding:12px;animation:pkIn .4s cubic-bezier(.2,1.5,.4,1)}',
    '.pk-end h4{margin:0 0 8px;text-align:center;font-family:var(--display);font-weight:400;font-size:1.5rem}',
    '.pk-row{display:flex;align-items:center;gap:8px;padding:3px 8px 3px 3px;border-radius:14px;border:2.5px solid var(--ink);margin-bottom:5px;font-weight:800;background:#fff;animation:pkIn .35s backwards}',
    '.pk-row.me{background:var(--sun)}.pk-row .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.pk-row .k{font-family:var(--display);font-size:1.1rem;width:24px;text-align:center}',
    '.pk-row em{font-style:normal;font-size:.8125rem;opacity:.7}.pk-row b{font-family:var(--display);font-weight:400;font-size:1.1rem;min-width:36px;text-align:right}',
    '@keyframes pkIn{from{transform:translate(-50%,-50%) scale(.6);opacity:0}}',
    '.pk-row{animation-name:pkRow}@keyframes pkRow{from{transform:translateX(-30px);opacity:0}}',
    '.pk-shake{animation:pkShake .35s}@keyframes pkShake{20%{transform:translate(-6px,2px)}40%{transform:translate(5px,-3px)}60%{transform:translate(-4px,1px)}80%{transform:translate(3px,0)}}'
  ].join('\n');
  PK.css = function () {
    if (typeof document === 'undefined' || document.getElementById('pk-css')) return;
    var s = document.createElement('style'); s.id = 'pk-css'; s.textContent = CSS; document.head.appendChild(s);
  };

  PK.canvas = function (el) {
    var cv = document.createElement('canvas'); cv.className = 'pk-cv';
    el.appendChild(cv);
    var o = { cv: cv, g: cv.getContext('2d'), w: 1, h: 1, dpr: 1 };
    o.resize = function () {
      var r = el.getBoundingClientRect();
      var dpr = Math.min(2, global.devicePixelRatio || 1);
      var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      if (w !== o.w || h !== o.h || dpr !== o.dpr) {
        o.w = w; o.h = h; o.dpr = dpr;
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      }
      o.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    o.resize();
    var onR = function () { o.resize(); };
    global.addEventListener('resize', onR);
    o.destroy = function () { global.removeEventListener('resize', onR); };
    return o;
  };

  PK.loop = function (fn) {
    var raf = 0, last = 0, alive = true;
    function step(now) {
      if (!alive) return;
      var dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016; last = now;
      try { fn(dt, now); } catch (e) { console.error(e); alive = false; return; }
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
    return function () { alive = false; cancelAnimationFrame(raf); };
  };

  // Interpolation : chaque snapshot porte s.T (temps de simulation de l'hôte, en s)
  PK.Interp = function (delay) {
    var buf = [], off = null;
    delay = delay == null ? 0.1 : delay;
    return {
      push: function (s) {
        if (!s || typeof s.T !== 'number') return;
        var now = performance.now() / 1000, o = now - s.T;
        if (buf.length && s.T < buf[buf.length - 1].T) buf = []; // nouvelle manche / réinitialisation
        // décalage horloge ≈ le plus petit retard observé, qui remonte lentement (gigue, onglet ralenti)
        if (off == null || Math.abs(o - off) > 1) off = o; else if (o < off) off = o; else off += (o - off) * 0.03;
        buf.push({ T: s.T, s: s });
        if (buf.length > 12) buf.shift();
      },
      last: function () { return buf.length ? buf[buf.length - 1].s : null; },
      now: function () { return off == null ? 0 : performance.now() / 1000 - off - delay; },
      // → {a, b, k} : snapshots encadrant l'instant de rendu
      sample: function () {
        if (!buf.length) return null;
        var rt = performance.now() / 1000 - off - delay;
        if (rt <= buf[0].T) return { a: buf[0].s, b: buf[0].s, k: 0, t: rt };
        for (var i = buf.length - 1; i >= 0; i--) {
          if (buf[i].T <= rt) {
            var a = buf[i], b = buf[i + 1] || a;
            var k = b.T > a.T ? Math.min(1, (rt - a.T) / (b.T - a.T)) : 0;
            return { a: a.s, b: b.s, k: k, t: rt };
          }
        }
        return { a: buf[0].s, b: buf[0].s, k: 0, t: rt };
      },
      reset: function () { buf = []; off = null; }
    };
  };

  var imgCache = {};
  PK.img = function (svg, key) {
    key = key || svg;
    if (imgCache[key]) return imgCache[key];
    var im = new Image();
    if (svg.indexOf('xmlns=') < 0) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    // une image SVG est du XML strict : retirer les attributs en double (le HTML garde le premier, on fait pareil)
    svg = svg.replace(/<([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/]+="[^"]*")+)\s*(\/?)>/g, function (all, tag, attrs, sl) {
      var seen = {}, out = '';
      attrs.replace(/\s+([^\s=>\/]+)="([^"]*)"/g, function (a, k, val) { if (!seen[k]) { seen[k] = 1; out += ' ' + k + '="' + val + '"'; } return ''; });
      return '<' + tag + out + sl + '>';
    });
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    imgCache[key] = im;
    return im;
  };
  PK.skin = function (skin, color) { return PK.img(global.Skins ? global.Skins.svg(skin, color, 128) : '<svg viewBox="0 0 10 10"/>', 'sk:' + skin + color); };
  PK.deco = function (name) { return PK.img(global.Themes ? global.Themes.deco(name, 128) : '<svg viewBox="0 0 10 10"/>', 'dc:' + name); };
  PK.draw = function (g, im, x, y, s) { if (im && im.complete && im.naturalWidth) g.drawImage(im, x - s / 2, y - s / 2, s, s); };
  // avatar rond (pastille couleur + skin), centré en x,y, diamètre d
  PK.drawPlayer = function (g, p, x, y, d, opt) {
    opt = opt || {};
    g.save();
    if (opt.alpha != null) g.globalAlpha = opt.alpha;
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.beginPath(); g.ellipse(x, y + d * 0.42, d * 0.42, d * 0.14, 0, 0, Math.PI * 2); g.fill();
    if (opt.ring) { g.lineWidth = Math.max(3, d * 0.08); g.strokeStyle = opt.ring; g.beginPath(); g.arc(x, y, d * 0.55, 0, Math.PI * 2); g.stroke(); }
    PK.draw(g, PK.skin(p.skin, p.color), x, y - d * 0.06, d * 1.05);
    g.restore();
  };
  PK.meMarker = function (g, x, y, t, color) {
    var b = Math.sin(t * 6) * 3;
    g.save(); g.fillStyle = color || '#FFD23F'; g.strokeStyle = '#1E1A3A'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x - 8, y - 12 + b); g.lineTo(x + 8, y - 12 + b); g.lineTo(x, y - 2 + b); g.closePath(); g.fill(); g.stroke(); g.restore();
  };
  PK.round = function (g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  };

  // particules / textes flottants / secousse (coordonnées écran)
  PK.FX = function () {
    var ps = [], txt = [], shake = 0;
    return {
      burst: function (x, y, color, n, sp, life, size) {
        n = n || 14; sp = sp || 160; life = life || 0.7; size = size || 5;
        for (var i = 0; i < n; i++) {
          var a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.8);
          ps.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, l: life * (0.6 + Math.random() * 0.6), L: life, c: Array.isArray(color) ? color[i % color.length] : color, s: size * (0.6 + Math.random() * 0.8), sq: Math.random() < 0.5 });
        }
      },
      text: function (x, y, s, color, size) { txt.push({ x: x, y: y, s: s, c: color || '#FFD23F', l: 1, size: size || 22 }); },
      shake: function (a) { shake = Math.max(shake, a || 8); },
      offset: function () { return shake > 0.3 ? { x: (Math.random() - 0.5) * shake, y: (Math.random() - 0.5) * shake } : { x: 0, y: 0 }; },
      update: function (dt) {
        shake *= Math.pow(0.02, dt);
        for (var i = ps.length - 1; i >= 0; i--) { var p = ps[i]; p.l -= dt; if (p.l <= 0) { ps.splice(i, 1); continue; } p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.98; }
        for (var j = txt.length - 1; j >= 0; j--) { var t = txt[j]; t.l -= dt * 0.9; t.y -= 40 * dt; if (t.l <= 0) txt.splice(j, 1); }
      },
      draw: function (g) {
        for (var i = 0; i < ps.length; i++) {
          var p = ps[i]; g.globalAlpha = Math.max(0, Math.min(1, p.l / p.L * 1.5)); g.fillStyle = p.c;
          if (p.sq) g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); else { g.beginPath(); g.arc(p.x, p.y, p.s / 2, 0, 6.283); g.fill(); }
        }
        g.globalAlpha = 1;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (var j = 0; j < txt.length; j++) {
          var t = txt[j], sc = t.l > 0.85 ? 1 + (t.l - 0.85) * 3 : 1;
          g.globalAlpha = Math.min(1, t.l * 2);
          g.font = Math.round(t.size * sc) + 'px "Bagel Fat One", system-ui, sans-serif';
          g.lineWidth = 5; g.strokeStyle = '#1E1A3A'; g.strokeText(t.s, t.x, t.y);
          g.fillStyle = t.c; g.fillText(t.s, t.x, t.y);
        }
        g.globalAlpha = 1;
      }
    };
  };

  // joystick flottant : posé où le doigt touche la zone ; cb(x, y) à chaque changement (norme ≤ 1, y vers le bas)
  PK.joystick = function (zone, cb, opt) {
    opt = opt || {};
    var R = opt.radius || 52, id = null, ox = 0, oy = 0, kx = 0, ky = 0, keys = {};
    var base = document.createElement('div'); base.className = 'pk-joy'; base.innerHTML = '<i></i>';
    zone.appendChild(base);
    var knob = base.firstChild;
    function emit(x, y) { cb(Math.round(x * 20) / 20, Math.round(y * 20) / 20); }
    function down(e) {
      if (id !== null || (e.target.closest && e.target.closest('.pk-btn'))) return;
      e.preventDefault();
      id = e.pointerId; var r = zone.getBoundingClientRect();
      ox = e.clientX - r.left; oy = e.clientY - r.top;
      base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('on');
      knob.style.transform = '';
      try { zone.setPointerCapture(id); } catch (er) {}
    }
    function move(e) {
      if (e.pointerId !== id) return;
      var r = zone.getBoundingClientRect();
      var dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy, l = Math.sqrt(dx * dx + dy * dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      var dead = 0.12, nx = dx / R, ny = dy / R;
      if (Math.sqrt(nx * nx + ny * ny) < dead) { nx = 0; ny = 0; }
      emit(nx, ny);
    }
    function up(e) { if (e.pointerId !== id) return; id = null; base.classList.remove('on'); emit(0, 0); }
    function key(e, on) {
      var k = e.key.toLowerCase(), m = { arrowleft: 'l', q: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', z: 'u', w: 'u', arrowdown: 'd', s: 'd' }[k];
      if (k === ' ' || k === 'enter' || k === 'shift') { if (on && !e.repeat && opt.onAction) { e.preventDefault(); opt.onAction(); } return; }
      if (!m) return;
      e.preventDefault();
      if (!!keys[m] === on) return;
      keys[m] = on;
      kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); ky = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
      var l = Math.sqrt(kx * kx + ky * ky) || 1;
      emit(kx / l, ky / l);
    }
    var kd = function (e) { key(e, true); }, ku = function (e) { key(e, false); };
    zone.addEventListener('pointerdown', down);
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerup', up);
    zone.addEventListener('pointercancel', up);
    global.addEventListener('keydown', kd);
    global.addEventListener('keyup', ku);
    return {
      destroy: function () {
        zone.removeEventListener('pointerdown', down); zone.removeEventListener('pointermove', move);
        zone.removeEventListener('pointerup', up); zone.removeEventListener('pointercancel', up);
        global.removeEventListener('keydown', kd); global.removeEventListener('keyup', ku);
      }
    };
  };

  // envoie {t, x, y} au plus ~16 fois/s, seulement si ça change (et toujours le dernier état)
  PK.sender = function (ctx, type) {
    var last = '', pend = null, timer = 0, lastAt = 0;
    function flush() {
      timer = 0; if (!pend) return;
      var s = pend.x + ',' + pend.y; if (s === last) { pend = null; return; }
      last = s; lastAt = performance.now(); ctx.send({ t: type || 'mv', x: pend.x, y: pend.y }); pend = null;
    }
    return {
      set: function (x, y) {
        pend = { x: x, y: y };
        var wait = 60 - (performance.now() - lastAt);
        if (wait <= 0) flush(); else if (!timer) timer = setTimeout(flush, wait);
      },
      destroy: function () { clearTimeout(timer); }
    };
  };

  PK.banner = function (el, text, cls) {
    var b = document.createElement('div'); b.className = 'pk-banner ' + (cls || ''); b.textContent = text;
    el.appendChild(b);
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 1150);
  };
  PK.esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // rows : [{pid, val, sub}] déjà triés
  PK.board = function (ctx, rows, title) {
    var medal = ['1', '2', '3'];
    return '<div class="pk-end"><h4>' + PK.esc(title || 'Classement') + '</h4>' + rows.map(function (r, i) {
      var p = ctx.player(r.pid) || { name: '?' };
      return '<div class="pk-row' + (r.pid === ctx.me ? ' me' : '') + '" style="animation-delay:' + (i * 0.07).toFixed(2) + 's"><span class="k">' + (medal[i] || i + 1) + '</span>' + ctx.avatar(r.pid, 30) +
        '<span class="n">' + PK.esc(p.name) + '</span>' + (r.sub ? '<em>' + PK.esc(r.sub) + '</em>' : '') + '<b>' + PK.esc(r.val) + '</b></div>';
    }).join('') + '</div>';
  };
  PK.endBoard = function (root, ctx, rows, title) {
    if (root.querySelector('.pk-end')) return;
    var d = document.createElement('div'); d.innerHTML = PK.board(ctx, rows, title);
    root.appendChild(d.firstChild);
  };

  var ac = null;
  PK.tone = function (f, d, type) {
    // passe par le son du cœur (ctx.tone : sourdine + déblocage iOS partagés) quand il est là
    if (global.FDP && global.FDP.tone) { global.FDP.tone(f, d || 0.3, type); return; }
    try {
      if (global.localStorage && localStorage.getItem('fdp-mute') === '1') return;
      if (!ac) { var A = global.AudioContext || global.webkitAudioContext; if (!A) return; ac = new A(); }
      if (ac.state === 'suspended') ac.resume();
      var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
      d = d || 0.3;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.05);
    } catch (e) {}
  };
  PK.pal = function (ctx) {
    var t = ctx && ctx.theme;
    return (t && t.palette) || { sky: '#2A1B5C', sky2: '#5B3FD1', ground: '#8EDB6A', ground2: '#5BB84A', accent: '#FF4F9A', accent2: '#FFD23F', ink: '#1E1A3A', text: '#FFFFFF', fog: '#9FB4E0', light: '#FFFFFF', hazard: '#1A7FD1' };
  };
  PK.decos = function (ctx) { var t = ctx && ctx.theme; return (t && t.deco) || ['etoile']; };
  // assombrit / éclaircit une couleur #rrggbb
  PK.shade = function (hex, k) {
    var n = parseInt(String(hex).slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    var f = function (c) { return Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k))); };
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  };

  PK.lum = function (hex) { var n = parseInt(String(hex).slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

  /* ---- PartyKit.Elim : manches « dernier debout » (pur, sans DOM ; trainees, meteores, boules) ----
   * cfg = { ready, inter, roundMax, gameS, maxRounds }  (secondes)
   *   st = Elim.init(players, cfg)   état de base (ids, sc, wins, surv, gone, T, ph, rd…)
   *   Elim.begin(st)                 nouvelle manche → liste des pid en jeu (st.live), tous vivants
   *   Elim.kill(st, pid)             élimine (même pas de simulation = même rang) → true si c'était un vivant
   *   Elim.left(st)                  vivants
   *   Elim.tick(st, dt, play, next)  phases ready/play/inter/over ; play(dt) simule ; next() lance la manche suivante
   *                                  → { ranking } une seule fois à la fin
   * Points de manche = nombre de joueurs survécus (éliminés avant soi), +1 si seul survivant.
   * Classement final : points, puis manches gagnées, puis temps de survie cumulé, puis extra(pid), puis
   * points de la dernière manche ; un joueur parti en cours de partie est classé après les autres.
   */
  var Elim = {};
  Elim.init = function (players, cfg) {
    var st = { ids: players.map(function (p) { return p.pid; }), cfg: cfg, T: 0, ph: 'ready', pt: 0, rd: 0, el: 0, rt: 0, step: 0,
      sc: {}, wins: {}, surv: {}, last: {}, gone: {}, alive: {}, live: [], out: [], outT: {}, win: null, order: [], reported: false };
    st.ids.forEach(function (p) { st.sc[p] = 0; st.wins[p] = 0; st.surv[p] = 0; st.last[p] = 0; });
    return st;
  };
  Elim.begin = function (st) {
    st.rd++; st.ph = 'ready'; st.pt = 0; st.rt = 0; st.out = []; st.outT = {}; st.win = null; st.order = [];
    st.live = st.ids.filter(function (p) { return !st.gone[p]; });
    st.alive = {}; st.live.forEach(function (p) { st.alive[p] = 1; });
    return st.live;
  };
  Elim.kill = function (st, pid) {
    if (!st.alive[pid]) return false;
    delete st.alive[pid]; st.out.push(pid); st.outT[pid] = st.step;
    return true;
  };
  Elim.left = function (st) { return st.live.filter(function (p) { return st.alive[p]; }); };
  Elim.finish = function (st) {
    var surv = Elim.left(st), pts = {};
    st.out.forEach(function (p) {
      var before = 0; st.out.forEach(function (q) { if (st.outT[q] < st.outT[p]) before++; });
      pts[p] = before;
    });
    surv.forEach(function (p) { pts[p] = st.out.length + (surv.length === 1 ? 1 : 0); });
    st.live.forEach(function (p) { st.sc[p] += pts[p] || 0; st.last[p] = pts[p] || 0; });
    if (surv.length === 1) { st.win = surv[0]; st.wins[surv[0]]++; } else st.win = null;
    // ordre de la manche : dernier debout d'abord
    st.order = st.live.slice().sort(function (a, b) { return (pts[b] || 0) - (pts[a] || 0); });
    st.ph = 'inter'; st.pt = 0;
  };
  Elim.ranking = function (st, extra) {
    return PK.rank(st.ids, function (p) { return [st.gone[p] ? -1 : 0, st.sc[p], st.wins[p], Math.round(st.surv[p] * 10), extra ? extra(p) : 0, st.last[p]]; });
  };
  Elim.tick = function (st, dt, play, next, extra) {
    var c = st.cfg;
    if (st.ph === 'over') { if (!st.reported) { st.reported = true; return { ranking: Elim.ranking(st, extra) }; } return null; }
    st.T += dt; st.pt += dt;
    if (st.ph === 'ready') { if (st.pt >= c.ready) { st.ph = 'play'; st.pt = 0; } return null; }
    if (st.ph === 'inter') {
      if (st.pt >= c.inter) {
        var still = st.ids.filter(function (p) { return !st.gone[p]; }).length;
        if (st.rd >= c.maxRounds || st.el >= c.gameS || still < 2) st.ph = 'over';
        else next();
      }
      return null;
    }
    st.el += dt; st.rt += dt; st.step++;
    play(dt);
    var l = Elim.left(st);
    l.forEach(function (p) { st.surv[p] += dt; });
    if (l.length <= 1 || st.rt >= c.roundMax) Elim.finish(st);
    return null;
  };
  Elim.leave = function (st, pid) { st.gone[pid] = true; return Elim.kill(st, pid); };
  PK.Elim = Elim;
  // libellé de rang « 1er, 2e… »
  PK.nth = function (i) { return (i + 1) + (i === 0 ? 'er' : 'e'); };
  global.PartyKit = PK;
})(typeof window !== 'undefined' ? window : globalThis);
