/* Mime en Folie — déclaration (règles : mime-core.js, affichage : mime-view.js, mots : mime-data.js) */
(function (global) {
  'use strict';
  var K = global.MimeCore, S = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function V() { return global.MimeView; }
  var cats = Object.keys(global.MimeData.CATS).map(function (c) { var x = global.MimeData.CATS[c]; return [c, x.e + ' ' + x.n]; });
  global.Core.registerGame({
    id: 'mime', n: 'Mime en Folie', min: 2, max: 8, orient: 'any',
    desc: 'Lève-toi et mime ! Les autres choisissent la bonne réponse sur leur téléphone.',
    how: '🎭 À toi de mimer : tiens ton téléphone à bout de bras, sans parler · les autres touchent la bonne réponse · appui long pour passer un mot',
    icon: '<svg viewBox="0 0 64 64"><path d="M6 6H58V58H6Z" fill="#3A1030" ' + S + '/><path d="M24 58L30 8H36L46 58Z" fill="#FFF3B0" opacity=".8"/><circle cx="33" cy="27" r="11" fill="#FFF" ' + S + '/><path d="M21 21Q32 8 45 19Q34 24 21 21Z" fill="#1E1A3A" ' + S + '/><path d="M29 27V28M37 27V28M29 33Q33 36 37 33" fill="none" ' + S + '/><path d="M23 58Q22 41 33 40Q45 41 44 58Z" fill="#fff" ' + S + '/><path d="M24 47H43M23 53H44" stroke="#1E1A3A" stroke-width="3"/><path d="M6 6H20Q22 34 8 48L6 58Z" fill="#D7263D" ' + S + '/><path d="M58 6H46Q44 34 56 48L58 58Z" fill="#D7263D" ' + S + '/></svg>',
    steps: [
      { t: 'Lis ton mot, puis mime-le', ico: '<svg viewBox="0 0 48 48"><circle cx="20" cy="13" r="8" fill="#fff" ' + S + '/><path d="M11 9Q20 0 29 8Q20 12 11 9Z" fill="#1E1A3A" ' + S + '/><path d="M12 45L14 24H27L29 45" fill="#fff" ' + S + '/><path d="M14 30H27M13 36H28" ' + S + '/><path d="M27 25L41 15M14 25L5 33" fill="none" ' + S + '/><rect x="37" y="7" width="8" height="13" rx="2" fill="#FFD23F" ' + S + '/></svg>' },
      { t: 'Interdit de parler !', ico: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" fill="#fff" ' + S + '/><path d="M17 19V21M31 19V21" ' + S + '/><path d="M16 31H32M19 28V34M24 28V34M29 28V34" stroke="#D7263D" stroke-width="3" stroke-linecap="round"/></svg>' },
      { t: 'Le public touche la bonne réponse', ico: '<svg viewBox="0 0 48 48"><rect x="6" y="5" width="36" height="10" rx="3" fill="#fff" ' + S + '/><rect x="6" y="19" width="36" height="10" rx="3" fill="#FFD23F" ' + S + '/><rect x="6" y="33" width="36" height="10" rx="3" fill="#fff" ' + S + '/><path d="M26 25L31 44L34 38L41 38Z" fill="#D7263D" ' + S + '/></svg>' },
      { t: 'Un seul essai par mot, fais vite', ico: '<svg viewBox="0 0 48 48"><circle cx="24" cy="27" r="16" fill="#fff" ' + S + '/><path d="M24 11V6M19 5H29M37 15L40 12M24 27V17M24 27L31 31" fill="none" ' + S + '/></svg>' }
    ],
    options: [
      { id: 'niveau', n: 'Difficulté', choices: [['random', 'Au hasard'], ['facile', 'Facile'], ['normal', 'Normal'], ['difficile', 'Difficile']] },
      { id: 'consignes', n: 'Consignes', choices: [['random', 'Au hasard'], ['sans', 'Aucune'], ['toujours', 'À chaque tour']] },
      { id: 'tours', n: 'Tours par personne', choices: [['auto', 'Selon le nombre'], ['1', '1'], ['2', '2'], ['3', '3']] },
      { id: 'categorie', n: 'Catégorie', choices: [['random', 'Au hasard']].concat(cats) }
    ],
    botLevels: true,
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave, hostConn: K.hostConn, snapshot: K.snapshot, bot: K.bot,
    voile: function (d) { if (d.ph === 'mime') ['w', 'np', 'my', 'good'].forEach(function (k) { delete d[k]; }); }, // ce qu'un spectateur ne doit pas recevoir
    mount: function (el, ctx) { V().mount(el, ctx); }, render: function (s, ctx) { V().render(s, ctx); }, unmount: function () { V().unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
