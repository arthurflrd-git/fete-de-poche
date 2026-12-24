/* Cache-Cache Objets (id: cachette) — déclaration du jeu : règles dans cachette-core.js, affichage dans cachette-view.js. */
(function (global) {
  'use strict';
  var C = global.CachetteCore, V = global.CachetteView, I = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function s48(x) { return '<svg viewBox="0 0 48 48">' + x + '</svg>'; }
  function chaise(x, y, k, c, yeux) { // petite chaise, avec ou sans yeux
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M-9 4 V18 M9 4 V18" ' + I + '/><path d="M-10 -18 H10 V2 H-10 Z" fill="' + c + '" ' + I + '/><path d="M-13 0 H13 V7 H-13 Z" fill="' + c + '" ' + I + '/>' + (yeux ? '<circle cx="-4" cy="-9" r="3.2" fill="#fff"/><circle cx="4" cy="-9" r="3.2" fill="#fff"/><circle cx="-3" cy="-9" r="1.6" fill="#1E1A3A"/><circle cx="5" cy="-9" r="1.6" fill="#1E1A3A"/>' : '') + '</g>';
  }
  var MART = '<path d="M20 30 L34 44" stroke="#1E1A3A" stroke-width="8" stroke-linecap="round"/><path d="M20 30 L34 44" stroke="#B26E3C" stroke-width="3.5" stroke-linecap="round"/><path d="M6 22 L22 6 L32 16 L16 32 Z" fill="#FF4F5E" ' + I + '/>';
  global.Core.registerGame({
    id: 'cachette', n: 'Cache-Cache Objets',
    desc: 'Déguise-toi en chaise, en nain ou en pastèque et ne bouge plus. Les chercheurs ont un marteau… et le droit de se tromper !',
    how: 'Caché : « Copier » prend l’apparence de l’objet voisin, « Pouet » rapporte 2 points · Chercheur : « Frapper » l’objet visé, « Radar » dit si tu chauffes',
    min: 2, max: 8, orient: 'any',
    options: [
      { id: 'carte', n: 'Décor', choices: [['random', 'Au hasard']].concat(Object.keys(C.CARTES).map(function (k) { return [k, C.CARTES[k].n]; })) },
      { id: 'duree', n: 'Recherche', choices: [['normal', '1 minute'], ['court', '45 secondes'], ['long', '1 min 30']] }
    ],
    icon: '<svg viewBox="0 0 64 64">' + chaise(24, 36, 1.35, '#FF8A3D', true) + '<circle cx="46" cy="24" r="11" fill="#BFF0FF" fill-opacity=".85" ' + I + '/><path d="M54 33 L61 42" stroke="#1E1A3A" stroke-width="7" stroke-linecap="round"/></svg>',
    steps: [
      { ico: s48(chaise(12, 24, 0.75, '#FF8A3D') + chaise(35, 24, 0.75, '#FF8A3D', true) + '<path d="M20 38 H28 M25 35 L28 38 L25 41" fill="none" ' + I + '/>'), t: 'Copie un objet et cache-toi' },
      { ico: s48('<path d="M24 4 L29.5 17 L43 18 L32.5 27 L36 41 L24 33.5 L12 41 L15.5 27 L5 18 L18.5 17 Z" fill="#FFD23F" ' + I + '/>'), t: 'Étoiles et « Pouet » : des points' },
      { ico: s48(MART), t: 'Chercheur : frappe les faux objets' },
      { ico: s48('<path d="M8 40 L14 26 L22 32 L20 41 Z M26 41 L28 28 L38 24 L41 40 Z" fill="#D2A46C" ' + I + '/><path d="M14 8 L22 16 M22 8 L14 16" stroke="#E63946" stroke-width="5" stroke-linecap="round"/><path d="M28 12 H40" stroke="#E63946" stroke-width="5" stroke-linecap="round"/>'), t: 'Vrai objet cassé : −1' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, voile: C.voile, bot: C.bot, botLevels: true,
    mount: function (el, ctx) { return V.mount(el, ctx); }, render: function (s, ctx) { return V.render(s, ctx); }, unmount: function () { return V.unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
