/* La Couronne (id: couronne) — déclaration du jeu : règles dans couronne-core.js, affichage dans couronne-view.js. */
(function (global) {
  'use strict';
  var C = global.CouronneCore, V = global.CouronneView, I = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function s48(x) { return '<svg viewBox="0 0 48 48">' + x + '</svg>'; }
  function cour(x, y, k, rot) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ') scale(' + k + ')"><path d="M-17 12 L-20 -10 L-10 0 L0 -15 L10 0 L20 -10 L17 12 Z" fill="#FFC928" ' + I + '/><circle cx="0" cy="4" r="3.6" fill="#E0284F"/></g>'; }
  function tete(x, y, r, c) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '" ' + I + '/><circle cx="' + (x - r * 0.35) + '" cy="' + y + '" r="2" fill="#1E1A3A"/><circle cx="' + (x + r * 0.35) + '" cy="' + y + '" r="2" fill="#1E1A3A"/>'; }
  global.Core.registerGame({
    id: 'couronne', n: 'La Couronne',
    desc: 'Une seule couronne pour tout le monde. Porte-la pour marquer des points, et bondis sur le roi pour la voler !',
    how: 'Joystick : courir · « Bond » : voler la couronne · avec la couronne, « Onde » : repousser les autres',
    min: 2, max: 8, orient: 'any',
    options: [
      { id: 'arene', n: 'Arène', choices: [['random', 'Au hasard']].concat(Object.keys(C.CARTES).map(function (k) { return [k, C.CARTES[k].n]; })) },
      { id: 'manches', n: 'Manches', choices: [['random', 'Normal'], ['1', '1 manche'], ['3', '3 manches']] }
    ],
    icon: '<svg viewBox="0 0 64 64">' + cour(32, 34, 1.4) + '</svg>',
    steps: [
      { ico: s48(tete(24, 34, 11, '#3AC0FF') + cour(24, 15, 0.62)), t: 'Porte-la : 1 point par seconde' },
      { ico: s48(tete(35, 36, 9, '#FF8A3D') + cour(35, 20, 0.45) + tete(13, 17, 9, '#2EE6A8') + '<path d="M3 36 Q4 28 8 27 M22 12 Q28 10 31 13" fill="none" ' + I + '/>'), t: '« Bond » sur le roi : volée !' },
      { ico: s48('<circle cx="24" cy="28" r="19" fill="none" stroke="#FFC928" stroke-width="4"/>' + tete(24, 31, 8, '#3AC0FF') + cour(24, 17, 0.42) + '<path d="M4 8 L9 13 M44 8 L39 13" ' + I + '/>'), t: 'Roi : « Onde » les repousse' },
      { ico: s48('<path d="M19 3 H29 L42 38 H6 Z" fill="#FFF0A8" ' + I + '/><ellipse cx="24" cy="38" rx="18" ry="6" fill="#FFE27A" ' + I + '/>' + cour(24, 30, 0.42)), t: 'Sous le projecteur : points ×2' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot, botLevels: true,
    mount: function (el, ctx) { return V.mount(el, ctx); }, render: function (s, ctx) { return V.render(s, ctx); }, unmount: function () { return V.unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
