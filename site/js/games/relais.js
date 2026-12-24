/* Nuit des Relais (id: relais) — déclaration du jeu. Règles : relais-core.js, affichage : relais-view.js. */
(function (global) {
  'use strict';
  var C = global.RelaisCore, INK = '#1E1A3A', S = 'stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function ico(b) { return '<svg viewBox="0 0 48 48">' + b + '</svg>'; }
  Core.registerGame({
    id: 'relais', n: 'Nuit des Relais',
    desc: 'Tenez ensemble jusqu’à l’aube : gardez les relais allumés, combinez vos pouvoirs, relevez ceux qui tombent.',
    how: 'Joystick : bouger (l’attaque vise toute seule) · « Esquive » : roulade · « Compétence » : ton pouvoir',
    min: 2, max: 8, orient: 'any', coop: true, botLevels: true,
    options: [
      { id: 'arene', n: 'Lieu', choices: [['random', 'Au hasard']].concat(C.ARENES.map(function (a) { return [a.id, a.n]; })) },
      { id: 'difficulte', n: 'Difficulté', choices: [['normal', 'Normale'], ['facile', 'Facile'], ['dur', 'Difficile']] },
      { id: 'duree', n: 'Nuit', choices: [['normale', 'Normale (7 min)'], ['courte', 'Courte (5 min)']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><circle cx="32" cy="22" r="20" fill="#FFD23F" opacity=".45"/><path d="M24 34h16l4 24H20z" fill="#5B3FD1" ' + S + '/><path d="M22 16h20v18H22z" fill="#FFF3B0" ' + S + '/><path d="M18 16L32 5l14 11z" fill="#FF4F9A" ' + S + '/><path d="M32 20c4 5 5 6 5 9a5 5 0 0 1-10 0c0-3 1-4 5-9z" fill="#FF8A3D" ' + S + '/><path d="M8 58c0-9 11-9 11 0zM46 58c0-9 11-9 11 0z" fill="' + INK + '"/><circle cx="12" cy="54" r="1.500" fill="#fff"/><circle cx="15" cy="54" r="1.500" fill="#fff"/><circle cx="50" cy="54" r="1.500" fill="#fff"/><circle cx="53" cy="54" r="1.500" fill="#fff"/></svg>',
    steps: [
      { ico: ico('<circle cx="24" cy="17" r="14" fill="#FFD23F" opacity=".5"/><path d="M19 26h10l3 18H16z" fill="#5B3FD1" ' + S + '/><circle cx="24" cy="17" r="8" fill="#FFF3B0" ' + S + '/>'), t: 'Restez près des relais pour les rallumer' },
      { ico: ico('<circle cx="13" cy="28" r="8" fill="#2EE6A8" ' + S + '/><circle cx="35" cy="28" r="8" fill="#FF8A3D" ' + S + '/><path d="M24 6l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#FFD23F" ' + S + '/>'), t: 'Combinez vos pouvoirs, le jeu les annonce' },
      { ico: ico('<rect x="4" y="8" width="12" height="30" rx="3" fill="#fff" ' + S + '/><rect x="18" y="5" width="12" height="34" rx="3" fill="#FFD23F" ' + S + '/><rect x="32" y="8" width="12" height="30" rx="3" fill="#fff" ' + S + '/><path d="M24 14v14M18.500 21L24 14l5.500 7" ' + S + ' fill="none"/>'), t: 'À chaque niveau, choisis une amélioration' },
      { ico: ico('<path d="M6 40h36" ' + S + '/><ellipse cx="15" cy="34" rx="10" ry="6" fill="#9B5DE5" ' + S + '/><circle cx="34" cy="22" r="8" fill="#2EE6A8" ' + S + '/><path d="M33 30v8M28 28l-7 4" ' + S + '/><path d="M15 12v10M10 17h10" stroke="#FF4F5E" stroke-width="5" stroke-linecap="round"/>'), t: 'Reste à côté d’un ami pour le relever' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot,
    mount: function (el, ctx) { global.RelaisView.mount(el, ctx); },
    render: function (snap, ctx) { global.RelaisView.render(snap, ctx); },
    unmount: function () { global.RelaisView.unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
