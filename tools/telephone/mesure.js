/* Petit tableau de mesures pour l'essai sur téléphone : ajouté par tools/telephone.js, jamais publié avec le jeu. */
(function () {
  'use strict';
  var D = { id: Math.random().toString(36).slice(2, 12), quand: new Date().toISOString(), appareil: navigator.userAgent, ecran: '', ville: 0, jouable: 0, ips: 0, creux: 0, pire: 0, qualite: '', textures: 0, js: 0, appels: 0, touches: 0, coupures: 0, erreurs: [], minutes: 0 }, clic = 0, av = 0, l = [], tout = [], b, t, ouvert = true;
  function noter(x) { x = String(x).slice(0, 300); if (D.erreurs.length < 20 && D.erreurs.indexOf(x) < 0) D.erreurs.push(x); }
  addEventListener('error', function (e) { noter(e.message ? e.message + ' ' + String(e.filename).split('/').pop() + ':' + e.lineno : 'fichier absent : ' + (e.target && (e.target.src || e.target.href))); }, true);
  addEventListener('unhandledrejection', function (e) { noter(e.reason); }); addEventListener('webglcontextlost', function () { D.coupures++; }, true);
  var ce = console.error; console.error = function () { noter([].join.call(arguments, ' ')); ce.apply(console, arguments); };
  addEventListener('touchstart', function (e) { D.touches = Math.max(D.touches, e.touches.length); }, { passive: true, capture: true });
  addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#btn-new,#btn-continue,#cf-ok')) clic = performance.now(); }, true);
  function image(n) {
    requestAnimationFrame(image); var G = window.GTC3D, U = window.BetonUI; if (!G || !U) return; if (!D.ville && G.pret) D.ville = Math.round(n / 100) / 10;
    var joue = U.mode() === 'game' && G.pret && G.charge() == null; if (joue && !D.jouable) D.jouable = Math.round((n - (clic || n)) / 100) / 10 || 0.1; if (joue && !document.hidden && av && n - av < 2000) { l.push(n - av); tout.push(n - av); D.minutes += (n - av) / 60000; } av = joue && !document.hidden ? n : 0;
  }
  requestAnimationFrame(image);
  function memoire(G) { var s = 0, c = G.ctx(); if (!c || !c.ressources) return 0; c.ressources(c.scene).textures.forEach(function (x) { var i = x.taille || x.image; if (i && i.width) s += i.width * i.height * 4 * (x.generateMipmaps || x.mipmaps && x.mipmaps.length ? 4 / 3 : 1); }); return Math.round(s / 1048576); }
  function tri(q, p) { q = q.slice().sort(function (a, b) { return a - b; }); return q[Math.min(q.length - 1, Math.floor(q.length * p))]; }
  setInterval(function () {
    var G = window.GTC3D, s; if (!b || !G || !G.pret) return; s = G.stats(); D.ecran = innerWidth + ' × ' + innerHeight + ' (densité ' + devicePixelRatio + ')';
    if (l.length > 5) D.ips = Math.round(1000 / tri(l, 0.5)); l = []; if (tout.length > 60) { D.creux = Math.round(1000 / tri(tout, 0.95)); D.pire = Math.round(tri(tout, 1)); if (tout.length > 6000) tout.splice(0, 3000); }
    if (s) { D.qualite = ['bas', 'moyen', 'beau'][s.q.niveau] + ' × ' + s.q.pixel; D.appels = s.appels; } D.js = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0;
    t.textContent = ouvert ? D.ips + ' images/s (creux ' + D.creux + ')\n' + 'ville ' + D.ville + ' s · partie ' + D.jouable + ' s\n' + D.qualite + ' · textures ' + D.textures + ' Mo\n' + (D.erreurs.length + D.coupures ? 'ERREURS : ' + (D.erreurs.length + D.coupures) : 'aucune erreur') : D.ips + ' i/s';
  }, 1000);
  function envoyer() { var G = window.GTC3D; if (!b || !G || !G.pret) return; try { D.textures = memoire(G); } catch (e) { noter(e); } D.minutes = Math.round(D.minutes * 100) / 100; fetch('/__essai/releve', { method: 'POST', body: JSON.stringify(D), keepalive: true }).catch(function () {}); }
  setInterval(envoyer, 5000); addEventListener('pagehide', envoyer);
  addEventListener('DOMContentLoaded', function () {
    b = document.createElement('div'); b.id = 'essai-mesure'; b.style.cssText = 'position:fixed;z-index:999;left:6px;top:42%;padding:5px 8px;border-radius:8px;background:rgba(0,0,0,.72);color:#9effc0;font:600 11px/1.45 monospace;white-space:pre'; t = document.createElement('span'); t.textContent = 'mesure…'; b.appendChild(t); document.body.appendChild(b);
    b.addEventListener('click', function (e) { e.stopPropagation(); ouvert = !ouvert; envoyer(); });
  });
})();
