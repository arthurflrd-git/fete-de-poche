/* L'Intrus — déclaration (règles : intrus-core.js, affichage : intrus-view.js, mots : intrus-data.js) */
(function (global) {
  'use strict';
  var K = global.IntrusCore, S = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function V() { return global.IntrusView; }
  var cats = Object.keys(global.IntrusData.CATS).map(function (c) { var x = global.IntrusData.CATS[c]; return [c, x.e + ' ' + x.n]; });
  global.Core.registerGame({
    id: 'intrus', n: 'L’Intrus', min: 2, max: 8, orient: 'any',
    desc: 'Tout le monde a le mot secret, sauf un. Trouvez qui fait semblant.',
    how: '👆 Maintiens l’enveloppe pour lire ton mot · donne tes indices à voix haute · touche un suspect pour voter',
    icon: '<svg viewBox="0 0 64 64"><rect x="7" y="7" width="38" height="46" rx="3" transform="rotate(-5 26 30)" fill="#FFFDF4" ' + S + '/><rect x="13" y="13" width="26" height="25" transform="rotate(-5 26 26)" fill="#49617E" ' + S + '/><circle cx="26" cy="23" r="6" fill="#FFD9A8" ' + S + '/><path d="M16 38 Q26 24 37 36" fill="#E0263B" ' + S + '/><circle cx="42" cy="40" r="12" fill="#BFE8FF" fill-opacity=".85" ' + S + '/><path d="M51 49 L60 58" stroke="#1E1A3A" stroke-width="7" stroke-linecap="round"/><path d="M39 37 C39 33 46 33 46 37 C46 40 42 40 42 43" fill="none" ' + S + '/></svg>',
    steps: [
      { t: 'Regarde ton mot en cachette', ico: '<svg viewBox="0 0 48 48"><path d="M5 13H43V39H5Z" fill="#E9C98B" ' + S + '/><path d="M5 13L24 28L43 13" fill="#F4DCA6" ' + S + '/><circle cx="24" cy="28" r="5" fill="#E0263B" ' + S + '/></svg>' },
      { t: 'Donne un indice à voix haute', ico: '<svg viewBox="0 0 48 48"><circle cx="15" cy="24" r="10" fill="#FFD9A8" ' + S + '/><circle cx="18" cy="21" r="1.300" fill="#1E1A3A" stroke="#1E1A3A"/><path d="M19 29 Q23 28 22 25" fill="#E0263B" ' + S + '/><path d="M31 17 Q36 24 31 31 M37 12 Q45 24 37 36" fill="none" ' + S + '/></svg>' },
      { t: 'Débattez : qui fait semblant ?', ico: '<svg viewBox="0 0 48 48"><path d="M4 7H28V23H15L9 30V23H4Z" fill="#FFD23F" ' + S + '/><path d="M20 27H44V41H40V47L33 41H20Z" fill="#7FC8F8" ' + S + '/><path d="M13 12C14 9 20 10 19 13C19 15 16 15 16 17M27 34H37" fill="none" ' + S + '/></svg>' },
      { t: 'Votez en secret contre l’intrus', ico: '<svg viewBox="0 0 48 48"><rect x="9" y="6" width="28" height="35" rx="2" transform="rotate(-4 23 23)" fill="#FFFDF4" ' + S + '/><rect x="14" y="11" width="18" height="17" transform="rotate(-4 23 20)" fill="#49617E" ' + S + '/><circle cx="23" cy="19" r="5" fill="#FFD9A8" stroke="#1E1A3A" stroke-width="2"/><circle cx="33" cy="32" r="11" fill="none" stroke="#E0263B" stroke-width="4"/><path d="M33 17V47M18 32H48" stroke="#E0263B" stroke-width="3"/></svg>' }
    ],
    options: [
      { id: 'difficulte', n: 'Difficulté', choices: [['random', 'Au hasard'], ['facile', 'Facile'], ['normal', 'Normal'], ['corse', 'Corsé']] },
      { id: 'manches', n: 'Manches', choices: [['auto', 'Selon le nombre'], ['2', '2'], ['3', '3'], ['4', '4'], ['6', '6'], ['8', '8']] },
      { id: 'categorie', n: 'Catégorie', choices: [['random', 'Au hasard']].concat(cats) }
    ],
    botLevels: true,
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave, snapshot: K.snapshot, bot: K.bot,
    voile: function (d) { if (/^(mot|indice|debat|vote|choix|sauve)$/.test(d.ph)) ['x', 'w', 'h', 'mis', 'no', 'v', 'sur', 'opts'].forEach(function (k) { delete d[k]; }); }, // ce qu'un spectateur ne doit pas recevoir
    mount: function (el, ctx) { V().mount(el, ctx); }, render: function (s, ctx) { V().render(s, ctx); }, unmount: function () { V().unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
