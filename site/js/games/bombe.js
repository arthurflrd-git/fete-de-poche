/* Bombe Minute (id: bombe) — déclaration du jeu. Règles : bombe-core.js, affichage : bombe-view.js. */
(function (global) {
  'use strict';
  var C = global.BombeCore, INK = '#1E1A3A';
  var S = 'stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function ico(body) { return '<svg viewBox="0 0 48 48">' + body + '</svg>'; }
  Core.registerGame({
    id: 'bombe', n: 'Bombe Minute',
    desc: 'Pose tes pétards dans le labyrinthe et cours te cacher. Dernier debout, la manche est à toi !',
    how: 'Joystick : courir · « Bombe » : poser un pétard · « Pouvoir » : utiliser l’objet ramassé',
    min: 2, max: 8, orient: 'any', botLevels: true,
    options: [
      { id: 'arene', n: 'Arène', choices: [['random', 'Au hasard']].concat(C.ARENES.map(function (a) { return [a.id, a.n]; })) },
      { id: 'manches', n: 'Manches', choices: [['normal', 'Normal (3 min)'], ['court', '2 manches'], ['long', 'Longue (5 min)']] },
      { id: 'bonus', n: 'Bonus', choices: [['normal', 'Normal'], ['beaucoup', 'Beaucoup'], ['rare', 'Rares']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><path d="M40 20c2-8 8-10 14-8" fill="none" ' + S + '/><path d="M54 4l2 5 5 1-4 4 1 5-4-3-5 2 1-5-3-4 5-1z" fill="#FFD23F" ' + S + '/><rect x="14" y="20" width="30" height="36" rx="7" fill="#E8483F" ' + S + '/><path d="M14 30h30M14 47h30" ' + S + '/><path d="M29 32l2.200 4.500 5 .7-3.600 3.500.9 5-4.500-2.400-4.500 2.400.9-5-3.600-3.500 5-.7z" fill="#FFF4E0" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/></svg>',
    steps: [
      { ico: ico('<path d="M4 36h40M12 36V12M36 36V12" ' + S + ' fill="none"/><rect x="18" y="18" width="12" height="16" rx="3" fill="#E8483F" ' + S + '/><path d="M24 18c0-5 3-7 7-7" fill="none" ' + S + '/><circle cx="33" cy="10" r="3" fill="#FFD23F" ' + S + '/>'), t: 'Pose un pétard, puis file !' },
      { ico: ico('<path d="M24 4v40M4 24h40" stroke="#FF8A3D" stroke-width="11" stroke-linecap="round"/><path d="M24 4v40M4 24h40" stroke="#FFD23F" stroke-width="5" stroke-linecap="round"/><circle cx="24" cy="24" r="7" fill="#E8483F" ' + S + '/>'), t: 'Le sol rougit là où ça va sauter' },
      { ico: ico('<rect x="5" y="16" width="22" height="22" rx="3" fill="#D9A066" ' + S + '/><path d="M5 27h22M16 16v22" ' + S + '/><path d="M34 8l3 6 6 1-4.500 4.500 1 6.500-5.500-3-5.500 3 1-6.500L25 15l6-1z" fill="#2EE6A8" ' + S + '/>'), t: 'Casse les caisses, prends les pouvoirs' },
      { ico: ico('<rect x="4" y="30" width="40" height="13" rx="3" fill="#7B6FD0" ' + S + '/><circle cx="16" cy="19" r="8" fill="#fff" ' + S + '/><path d="M13 18v2M19 18v2" ' + S + '/><path d="M26 12c5-6 12-5 15 3" fill="none" stroke="' + INK + '" stroke-width="3" stroke-dasharray="1 5" stroke-linecap="round"/><circle cx="41" cy="20" r="4" fill="#E8483F" ' + S + '/>'), t: 'Éliminé ? Vise depuis le bord' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot,
    mount: function (el, ctx) { global.BombeView.mount(el, ctx); },
    render: function (snap, ctx) { global.BombeView.render(snap, ctx); },
    unmount: function () { global.BombeView.unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
