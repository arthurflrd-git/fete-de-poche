/* La Lave Monte (id: lave) — déclaration du jeu : règles dans lave-core.js, affichage dans lave-view.js. */
(function (global) {
  'use strict';
  var C = global.LaveCore, V = global.LaveView, I = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function s48(x) { return '<svg viewBox="0 0 48 48">' + x + '</svg>'; }
  function tete(x, y, r, c) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '" ' + I + '/><circle cx="' + (x - r * 0.35) + '" cy="' + y + '" r="1.8" fill="#1E1A3A"/><circle cx="' + (x + r * 0.35) + '" cy="' + y + '" r="1.8" fill="#1E1A3A"/>'; }
  function ame(x, y, k) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M-12 16 V-2 Q-12 -16 0 -16 Q12 -16 12 -2 V16 L6 11 L0 16 L-6 11 Z" fill="#E6F4FF" ' + I + '/><circle cx="-4" cy="-3" r="2.4" fill="#1E1A3A"/><circle cx="5" cy="-3" r="2.4" fill="#1E1A3A"/></g>'; }
  var lave = '<path d="M2 40 Q8 34 14 40 T26 40 T38 40 T47 40 V47 H2 Z" fill="#FF6A1F" ' + I + '/>';
  global.Core.registerGame({
    id: 'lave', n: 'La Lave Monte',
    desc: 'La montagne s’écroule et la lave la noie étage par étage. Grimpe, pousse les autres… et reviens les hanter si tu tombes !',
    how: 'Joystick : courir · « Saut » : monter d’un étage · « Pousser » : faire tomber · fantôme : «\u00a0Bouh\u00a0!\u00a0»',
    min: 2, max: 8, orient: 'any',
    options: [
      { id: 'tour', n: 'Montagne', choices: [['random', 'Au hasard']].concat(Object.keys(C.CARTES).map(function (k) { return [k, C.CARTES[k].n]; })) },
      { id: 'manches', n: 'Manches', choices: [['random', 'Normal'], ['1', '1 manche'], ['3', '3 manches']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><path d="M10 48 V38 H20 V27 H28 V16 H42 V28 H49 V39 H56 V48 Z" fill="#8CC063" ' + I + '/><path d="M3 50 Q11 42 19 50 T35 50 T51 50 T61 50 V61 H3 Z" fill="#FF6A1F" ' + I + '/><circle cx="35" cy="9" r="5.5" fill="#3AC0FF" ' + I + '/></svg>',
    steps: [
      { ico: s48('<path d="M6 40 V31 H18 V22 H30 V13 H44 V40 Z" fill="#8CC063" ' + I + '/>' + tete(12, 24, 6, '#3AC0FF') + '<path d="M21 13 Q24 6 30 7" fill="none" ' + I + '/>' + lave), t: 'Saute d’étage en étage' },
      { ico: s48(tete(15, 24, 8, '#FF8A3D') + tete(36, 16, 7, '#2EE6A8') + '<path d="M23 23 L29 20 M26 30 L32 28" ' + I + '/>' + lave), t: '« Pousser » dans la lave : +5' },
      { ico: s48('<path d="M8 8 H22 V22 H8 Z" fill="#8CC063" ' + I + '/><path d="M27 17 H41 V31 H27 Z" fill="#9A7A6A" ' + I + '/><path d="M31 21 L35 25 L32 28" fill="none" ' + I + '/>' + lave), t: 'Un bloc tremble ? Il va tomber' },
      { ico: s48(ame(16, 21, 0.95) + '<circle cx="38" cy="10" r="4" fill="#8FE3FF" ' + I + '/><circle cx="41" cy="23" r="4" fill="#8FE3FF" ' + I + '/><circle cx="36" cy="35" r="4" fill="#8FE3FF" ' + I + '/>'), t: 'Fantôme : 3 âmes pour revivre' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot, botLevels: true,
    mount: function (el, ctx) { return V.mount(el, ctx); }, render: function (s, ctx) { return V.render(s, ctx); }, unmount: function () { return V.unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
