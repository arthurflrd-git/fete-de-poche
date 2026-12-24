/* Motos Fluo (id: motos) — déclaration du jeu : règles dans motos-core.js, affichage dans motos-view.js. */
(function (global) {
  'use strict';
  var C = global.MotosCore, V = global.MotosView, I = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function s48(x) { return '<svg viewBox="0 0 48 48">' + x + '</svg>'; }
  function moto(x, y, k, c, rot) { // petite moto de profil, vers la droite
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ') scale(' + k + ')"><path d="M-14 0 L-8 -9 H4 L14 -1 L8 4 H-10 Z" fill="' + c + '" ' + I + '/><circle cx="-11" cy="5" r="6" fill="#fff" ' + I + '/><circle cx="12" cy="5" r="6" fill="#fff" ' + I + '/></g>';
  }
  global.Core.registerGame({
    id: 'motos', n: 'Motos Fluo',
    desc: 'Ta moto laisse un ruban de lumière. Fais tomber les autres dedans, saute par-dessus les leurs et ramasse les étincelles !',
    how: 'Joystick : va où tu pousses · « Saut » : passe par-dessus une traînée · la tienne est sans danger',
    min: 2, max: 8, orient: 'any',
    options: [
      { id: 'piste', n: 'Piste', choices: [['random', 'Au hasard']].concat(Object.keys(C.PISTES).map(function (k) { return [k, C.PISTES[k].n]; })) },
      { id: 'manches', n: 'Manches', choices: [['random', 'Normal'], ['1', '1 manche'], ['3', '3 manches']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><path d="M3 44 V28 L30 24 V42 Z" fill="#3DF5FF" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/>' + moto(40, 34, 1.25, '#FF4FD8') + '</svg>',
    steps: [
      { ico: s48('<circle cx="16" cy="31" r="12" fill="#D9D4F2" ' + I + '/><circle cx="21" cy="26" r="6" fill="#fff" ' + I + '/><path d="M31 18 L42 7 M33 7 H42 V16" fill="none" ' + I + '/>'), t: 'La moto va où tu pousses' },
      { ico: s48('<path d="M22 42 V8 H31 V42 Z" fill="#3DF5FF" ' + I + '/>' + moto(12, 28, 0.62, '#FF4FD8') + '<path d="M36 14 L43 9 M37 24 H45 M36 34 L43 39" ' + I + ' fill="none"/>'), t: 'Piège les autres : +5' },
      { ico: s48('<path d="M20 44 V32 H28 V44 Z" fill="#FFE14D" ' + I + '/>' + moto(24, 14, 0.75, '#3A86FF', -12) + '<path d="M5 40 Q8 26 13 22 M43 40 Q41 28 36 22" fill="none" ' + I + ' stroke-dasharray="4 5"/>'), t: 'Saute par-dessus les traînées' },
      { ico: s48('<path d="M8 6 V42" stroke="#FF4FD8" stroke-width="7" stroke-linecap="round"/>' + moto(27, 30, 0.7, '#2EE6A8', -80) + '<path d="M40 8 L34 20 H41 L36 32" fill="#FFE14D" ' + I + '/>'), t: 'Frôle un ruban : saut rechargé' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot, botLevels: true,
    mount: function (el, ctx) { return V.mount(el, ctx); }, render: function (s, ctx) { return V.render(s, ctx); }, unmount: function () { return V.unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
