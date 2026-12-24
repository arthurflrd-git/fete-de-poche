/* Pirates ! (id: pirates) — déclaration du jeu : règles dans pirates-core.js, affichage dans pirates-view.js. */
(function (global) {
  'use strict';
  var C = global.PiratesCore, V = global.PiratesView, I = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function s48(x) { return '<svg viewBox="0 0 48 48">' + x + '</svg>'; }
  function nef(x, y, k, c, fl) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + (fl ? -k : k) + ' ' + k + ')"><path d="M0 6 V-22" ' + I + '/><path d="M-13 -20 H13 Q17 -9 13 1 H-13 Q-9 -9 -13 -20 Z" fill="#fff" ' + I + '/><path d="M-22 5 H20 L25 1 L19 18 H-15 Z" fill="' + c + '" ' + I + '/></g>'; }
  function coffre(x, y, k) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M-12 0 Q-12 -11 -4 -11 H4 Q12 -11 12 0 V10 H-12 Z" fill="#C07A3E" ' + I + '/><path d="M-12 0 H12" ' + I + '/><rect x="-3.5" y="-3" width="7" height="7" fill="#FFC928" ' + I + '/></g>'; }
  var mer = '<path d="M2 41 Q8 36 14 41 T26 41 T38 41 T48 41 V48 H2 Z" fill="#3AA6E8" ' + I + '/>';
  global.Core.registerGame({
    id: 'pirates', n: 'Pirates !',
    desc: 'Repêche des trésors et rapporte-les à ton port. Tes canons tirent tout seuls sur les côtés : coule les autres et rafle leur butin !',
    how: 'Joystick : naviguer · les canons tirent seuls sur les côtés · « Éperon » : foncer et percuter',
    min: 2, max: 8, orient: 'any',
    options: [
      { id: 'mer', n: 'Mer', choices: [['random', 'Au hasard']].concat(Object.keys(C.CARTES).map(function (k) { return [k, C.CARTES[k].n]; })) },
      { id: 'manches', n: 'Manches', choices: [['random', 'Normal'], ['1', '1 manche'], ['3', '3 manches']] }
    ],
    icon: '<svg viewBox="0 0 64 64">' + nef(31, 38, 1.15, '#FF6B4A') + '</svg>',
    steps: [
      { ico: s48(coffre(12, 14, 0.8) + '<path d="M22 24 L30 31 M30 31 L30 24 M30 31 L23 31" fill="none" ' + I + '/><path d="M33 44 V20" ' + I + '/><path d="M33 21 H46 L42 26 L46 31 H33 Z" fill="#2EE6A8" ' + I + '/>'), t: 'Rapporte les trésors à ton port' },
      { ico: s48(nef(23, 26, 0.62, '#3AC0FF') + '<circle cx="5" cy="30" r="3.5" fill="#1E1A3A"/><circle cx="43" cy="30" r="3.5" fill="#1E1A3A"/>' + mer), t: 'Ennemi sur le côté : ça tire tout seul' },
      { ico: s48(nef(15, 30, 0.5, '#FF8A3D') + nef(37, 32, 0.4, '#9B5DE5') + '<path d="M27 6 L30 12 L37 10 L33 16 L38 21 L31 21 L28 27 L25 21 L18 21 L23 16 L19 10 L25 12 Z" fill="#FFC928" ' + I + '/>' + mer), t: '« Éperon » : fonce et fais un trou' },
      { ico: s48('<g transform="rotate(24 20 30)">' + nef(18, 30, 0.6, '#FF4F9A') + '</g>' + coffre(38, 30, 0.62) + mer), t: 'Trois trous : il coule, prends tout' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot, botLevels: true,
    mount: function (el, ctx) { return V.mount(el, ctx); }, render: function (s, ctx) { return V.render(s, ctx); }, unmount: function () { return V.unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
