/* Braquage de Bonbons (id: bonbons) — déclaration du jeu : règles dans bonbons-core.js, affichage dans bonbons-view.js. */
(function (global) {
  'use strict';
  var C = global.BonbonsCore, V = global.BonbonsView, I = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function s48(x) { return '<svg viewBox="0 0 48 48">' + x + '</svg>'; }
  function bb(x, y, k, c, r) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + (r || 0) + ') scale(' + k + ')"><path d="M-7 0 L-15 -6 V6 Z M7 0 L15 -6 V6 Z" fill="' + c + '" ' + I + '/><circle r="8" fill="' + c + '" ' + I + '/><path d="M-3 -6 Q1 0 -3 6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>'; }
  function tete(x, y, k, c) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><circle r="10" fill="' + c + '" ' + I + '/><circle cx="-3.5" cy="-1" r="1.8" fill="#1E1A3A"/><circle cx="3.5" cy="-1" r="1.8" fill="#1E1A3A"/></g>'; }
  global.Core.registerGame({
    id: 'bonbons', n: 'Braquage de Bonbons',
    desc: 'Empile les bonbons de la fabrique sur ta tête et rapporte-les à ta base… ou va te servir dans celle du voisin !',
    how: 'Joystick : bouger · « Foncer » : tamponner · « Piège » : utiliser ton objet · Ramasser, déposer, voler : reste à côté',
    min: 2, max: 8, orient: 'any',
    options: [
      { id: 'arene', n: 'Arène', choices: [['random', 'Au hasard']].concat(C.ARENE_IDS.map(function (k) { return [k, C.ARENES[k].n]; })) },
      { id: 'vigile', n: 'Vigile', choices: [['random', 'Normal'], ['double', 'Deux vigiles'], ['aucun', 'En congé']] }
    ],
    icon: '<svg viewBox="0 0 64 64">' + '<path d="M14 58 V44 H50 V58 Z" fill="#FF8FC2" ' + I + '/><circle cx="32" cy="42" r="12" fill="#2EC4B6" ' + I + '/><circle cx="28" cy="41" r="2.2" fill="#1E1A3A"/><circle cx="36" cy="41" r="2.2" fill="#1E1A3A"/><path d="M20 38 Q32 33 44 38" fill="none" stroke="#1E1A3A" stroke-width="6"/>' + bb(30, 24, 0.85, '#FFD23F', 8) + bb(35, 10, 0.8, '#FF4F6D', -14) + '</svg>',
    steps: [
      { ico: s48(tete(24, 37, 0.9, '#3A86FF') + bb(23, 22, 0.62, '#FF4F6D', 6) + bb(26, 11, 0.62, '#FFD23F', -10) + '<path d="M6 20 V34 M2 30 L6 34 L10 30" ' + I + ' fill="none"/>'), t: 'Empile les bonbons sur ta tête' },
      { ico: s48('<path d="M9 42 V26 H39 V42 Z" fill="#7FE3C4" ' + I + '/><path d="M5 26 L24 10 L43 26 Z" fill="#FF8FC2" ' + I + '/>' + bb(24, 33, 0.6, '#FFD23F')), t: 'Dépose tout dans ta base' },
      { ico: s48(tete(12, 30, 0.85, '#FF5D5D') + tete(35, 34, 0.8, '#8BD346') + bb(32, 12, 0.5, '#FF9F1C', 30) + bb(43, 20, 0.45, '#9B5DE5', -30) + '<path d="M22 24 L26 20 M23 31 H27" ' + I + '/>'), t: 'Fonce : sa pile s’éparpille' },
      { ico: s48('<path d="M12 40 V26 A12 12 0 0 1 36 26 V40 Z" fill="#FF3B4E" ' + I + '/><path d="M7 40 H41" ' + I + '/><path d="M24 5 V9 M6 12 L10 15 M42 12 L38 15" ' + I + '/><path d="M18 27 A6 6 0 0 1 24 20" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'), t: 'Vole le voisin… l’alarme sonne !' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot, botLevels: true,
    mount: function (el, ctx) { return V.mount(el, ctx); }, render: function (s, ctx) { return V.render(s, ctx); }, unmount: function () { return V.unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
