/* Opération Minuit — déclaration du jeu (règles : minuit-core.js, affichage : minuit-view.js, missions : minuit-data.js) */
(function (global) {
  'use strict';
  var K = global.MinuitCore, V = global.MinuitView, S = ' stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function ico(x) { return '<svg viewBox="0 0 48 48"><g' + S + '>' + x + '</g></svg>'; }
  global.Core.registerGame({
    id: 'minuit', n: 'Opération Minuit', min: 2, max: 8, orient: 'any', coop: true,
    desc: 'Évadez-vous avant minuit. Chacun voit un bout de la solution : il faut se parler !',
    how: 'Lis tes indices à voix haute · les commandes grises sont aux autres · bloqués ? Votez pour un indice',
    options: [
      { id: 'mission', n: 'Mission', choices: [['random', 'Au hasard'], ['musee', 'Musée (facile)'], ['sousmarin', 'Sous-marin'], ['manoir', 'Manoir'], ['labo', 'Labo'], ['station', 'Station (dur)']] },
      { id: 'niveau', n: 'Niveau', choices: [['normal', 'Normal'], ['facile', 'Tranquille'], ['expert', 'Expert']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><g' + S + '><circle cx="32" cy="32" r="26" fill="#232A5C"/><path d="M32 6 A26 26 0 0 1 58 32 A26 26 0 0 1 32 58 Z" fill="#F2B544"/><path d="M22 52 V30 A10 10 0 0 1 42 30 V52 Q32 60 22 52 Z" fill="#FFF3B0"/><path d="M32 40 V22 M32 40 L26 31" fill="none" stroke-width="4"/><circle cx="32" cy="40" r="3" fill="#E8483F"/></g></svg>',
    steps: [
      { ico: ico('<path d="M5 9 H27 V25 H16 L10 31 V25 H5 Z" fill="#FFF7E2"/><path d="M21 22 H43 V38 H38 V44 L32 38 H21 Z" fill="#F2B544"/><path d="M11 17 H21 M27 30 H37" fill="none"/>'), t: 'Chacun a des indices différents : parlez !' },
      { ico: ico('<circle cx="24" cy="24" r="17" fill="#565C8C"/><circle cx="24" cy="24" r="8" fill="#F2B544"/><path d="M24 7 V13 M41 24 H35 M24 41 V35 M7 24 H13"/>'), t: 'Les commandes en couleur sont à toi' },
      { ico: ico('<path d="M10 42 V12 Q10 6 16 6 H32 Q38 6 38 12 V42 Z" fill="#FFF3B0"/><path d="M10 42 V12 Q10 6 16 6 L28 12 V46 Z" fill="#7A4A2B"/><circle cx="23" cy="28" r="2" fill="#F2B544"/>'), t: 'Ouvrez chaque salle jusqu’à la sortie' },
      { ico: ico('<circle cx="24" cy="25" r="17" fill="#FFF7E2"/><path d="M24 25 V13 M24 25 L18 20" stroke="#E8483F"/><path d="M8 8 L14 5 M40 8 L34 5"/>'), t: 'Une erreur coûte du temps, minuit approche' }
    ],
    botLevels: true,
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave, hostConn: K.hostConn, snapshot: K.snapshot, bot: K.bot,
    voile: function (d) { if (d.my) d.my = { f: [], c: [], cv: {} }; }, // ce qu'un spectateur ne doit pas recevoir
    mount: V.mount, render: V.render, unmount: V.unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
