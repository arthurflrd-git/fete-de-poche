/* Qui ferait ça ? — déclaration (règles : quiferait-core.js, affichage : quiferait-view.js, situations : quiferait-data.js) */
(function (global) {
  'use strict';
  var K = global.QuiCore, S = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function V() { return global.QuiView; }
  var cats = Object.keys(global.QuiData.CATS).map(function (c) { var x = global.QuiData.CATS[c]; return [c, x.e + ' ' + x.n]; });
  global.Core.registerGame({
    id: 'quiferait', n: 'Qui ferait ça ?', min: 2, max: 8, orient: 'any',
    desc: 'Une situation absurde. Votez en secret pour la personne la plus capable de le faire.',
    how: '👆 Lis la situation · touche le pupitre de la personne qui en serait capable (toi compris) · vote comme la majorité',
    icon: '<svg viewBox="0 0 64 64"><path d="M22 5L32 15L43 4" fill="none" ' + S + '/><rect x="5" y="15" width="54" height="40" rx="9" fill="#C8622D" ' + S + '/><rect x="11" y="21" width="34" height="28" rx="7" fill="#FFF1CC" ' + S + '/><path d="M23 30C23 24 34 24 34 30C34 34 28 34 28 38" fill="none" stroke="#E4572E" stroke-width="5" stroke-linecap="round"/><circle cx="28" cy="44" r="2.600" fill="#E4572E"/><circle cx="52" cy="27" r="3.500" fill="#F2B134" ' + S + '/><circle cx="52" cy="38" r="3.500" fill="#2A9D8F" ' + S + '/><path d="M16 55V60M48 55V60" ' + S + '/></svg>',
    steps: [
      { t: 'Une situation absurde s’affiche', ico: '<svg viewBox="0 0 48 48"><path d="M17 3L24 10L32 3" fill="none" ' + S + '/><rect x="4" y="10" width="40" height="30" rx="7" fill="#C8622D" ' + S + '/><rect x="9" y="15" width="25" height="20" rx="5" fill="#FFF1CC" ' + S + '/><path d="M14 22H28M14 28H24" ' + S + '/><circle cx="39" cy="20" r="1.500" fill="#1E1A3A" ' + S + '/><path d="M12 40V45M36 40V45" ' + S + '/></svg>' },
      { t: 'Vote en secret : qui ferait ça ?', ico: '<svg viewBox="0 0 48 48"><path d="M6 24H42L38 44H10Z" fill="#F2B134" ' + S + '/><circle cx="24" cy="15" r="10" fill="#FFD9A8" ' + S + '/><path d="M20 14V14.100M28 14V14.100M20 19Q24 22 28 19" fill="none" ' + S + '/><circle cx="24" cy="34" r="5" fill="#E4572E" ' + S + '/></svg>' },
      { t: 'Vise la même personne que la majorité', ico: '<svg viewBox="0 0 48 48"><rect x="4" y="28" width="10" height="15" fill="#2A9D8F" ' + S + '/><rect x="19" y="10" width="10" height="33" fill="#E4572E" ' + S + '/><rect x="34" y="34" width="10" height="9" fill="#F2B134" ' + S + '/><path d="M18 5L21 8L24 3L27 8L30 5" fill="none" ' + S + '/></svg>' },
      { t: 'À la fin, chacun a son portrait', ico: '<svg viewBox="0 0 48 48"><rect x="8" y="4" width="32" height="40" rx="3" fill="#F2B134" ' + S + '/><rect x="13" y="9" width="22" height="24" fill="#8FD3C8" ' + S + '/><circle cx="24" cy="19" r="6" fill="#FFD9A8" ' + S + '/><path d="M15 33Q24 22 33 33" fill="#E4572E" ' + S + '/><path d="M17 39H31" ' + S + '/></svg>' }
    ],
    options: [
      { id: 'categorie', n: 'Catégorie', choices: [['random', 'Au hasard']].concat(cats) },
      { id: 'longueur', n: 'Longueur', choices: [['normal', 'Normale · 12'], ['court', 'Courte · 8'], ['long', 'Longue · 16']] },
      { id: 'epreuves', n: 'Épreuves', choices: [['random', 'Au hasard'], ['classique', 'Vote simple']] }
    ],
    botLevels: true,
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave, snapshot: K.snapshot, bot: K.bot,
    voile: function (d) { if (d.ph === 'vote' || d.ph === 'suspense') d.c = {}; delete d.me; }, // ce qu'un spectateur ne doit pas recevoir
    mount: function (el, ctx) { V().mount(el, ctx); }, render: function (s, ctx) { V().render(s, ctx); }, unmount: function () { V().unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
