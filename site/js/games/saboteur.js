/* Saboteur Express — déclaration du jeu (règles : saboteur-core.js, affichage : saboteur-view.js, textes : saboteur-data.js) */
(function (global) {
  'use strict';
  var K = global.SaboteurCore, V = global.SaboteurView, S = ' stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function ico(x) { return '<svg viewBox="0 0 48 48"><g' + S + '>' + x + '</g></svg>'; }
  global.Core.registerGame({
    id: 'saboteur', n: 'Saboteur Express', min: 2, max: 8, orient: 'any',
    desc: 'Réparez le train ensemble. L’un de vous fait tout pour qu’il n’arrive jamais.',
    how: 'Touche une jauge pour changer de wagon · fais ta tâche au doigt · « Livrer » remonte la jauge · maintiens « Mon billet » pour revoir ton rôle',
    options: [
      { id: 'ligne', n: 'Ligne', choices: [['random', 'Au hasard'], ['montagne', 'Montagne'], ['cote', 'Falaises'], ['desert', 'Canyons']] },
      { id: 'voyage', n: 'Voyage', choices: [['normal', '4 tronçons'], ['court', '3 tronçons']] },
      { id: 'allure', n: 'Allure', choices: [['normal', 'Normale'], ['tranquille', 'Tranquille'], ['infernal', 'Infernale']] },
      { id: 'saboteurs', n: 'Saboteurs', choices: [['auto', 'Selon le nombre'], ['1', '1 (dès 5 joueurs)'], ['2', '2 (dès 5 joueurs)']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><g' + S + '><path d="M6 44 V26 H34 V44 Z" fill="#1F4D45"/><path d="M34 48 V14 H56 V48 Z" fill="#7A1F2B"/><path d="M39 20 H51 V32 H39 Z" fill="#FFE3A0"/><path d="M11 26 L8 12 H20 L17 26 Z" fill="#1E1A3A"/><path d="M4 48 H60" fill="none"/><circle cx="15" cy="50" r="7" fill="#E8B24A"/><circle cx="31" cy="50" r="7" fill="#E8B24A"/><circle cx="48" cy="50" r="7" fill="#E8B24A"/></g></svg>',
    steps: [
      { ico: ico('<path d="M8 36 A16 16 0 0 1 40 36" fill="none" stroke-width="10"/><path d="M8 36 A16 16 0 0 1 40 36" fill="none" stroke="#5FBF7A" stroke-width="5"/><path d="M24 36 L32 24"/><circle cx="24" cy="36" r="4" fill="#E8B24A"/>'), t: 'Gardez les trois jauges hautes' },
      { ico: ico('<path d="M10 20 H38 V40 H10 Z" fill="#C98A4B"/><path d="M8 13 H40 V21 H8 Z" fill="#DDA562"/><path d="M18 30 L23 35 L32 25" fill="none" stroke="#FFF7E2" stroke-width="4"/>'), t: 'Fais ta tâche, puis livre' },
      { ico: ico('<path d="M8 12 H40 V36 H8 Z" fill="#7A1F2B"/><path d="M13 24 Q18 17 24 24 Q30 17 35 24 Q30 31 24 25 Q18 31 13 24 Z" fill="#FFF7E2"/>'), t: 'Un saboteur casse tout en douce' },
      { ico: ico('<path d="M9 22 H39 V41 H9 Z" fill="#2F7F6B"/><path d="M17 22 V9 H31 V22" fill="#FFF7E2"/><path d="M15 22 H33" stroke-width="4"/>'), t: 'En gare, discutez puis votez' }
    ],
    botLevels: true,
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave, hostConn: K.hostConn, snapshot: K.snapshot, bot: K.bot,
    voile: function (d) { if (d.ph === 'film' || d.ph === 'fin') return; d.me.r = 0; d.me.pal = []; d.me.notes = []; d.me.liv = 0; delete d.me.lens; delete d.me.used; if (d.my) d.my = null; }, // ce qu'un spectateur ne doit pas recevoir
    mount: V.mount, render: V.render, unmount: V.unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
