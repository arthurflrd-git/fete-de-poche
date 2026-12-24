/* Dessine-moi ça ! — déclaration (règles : dessin-core.js, affichage : dessin-view.js, mots : dessin-data.js) */
(function (global) {
  'use strict';
  var K = global.DessinCore, S = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function V() { return global.DessinView; }
  global.Core.registerGame({
    id: 'dessin', n: 'Dessine-moi ça !', min: 2, max: 8, orient: 'any',
    desc: 'Dessine ton mot au doigt, fais deviner les autres, ris du résultat.',
    how: '👆 Dessine avec le doigt · ↶ pour annuler · puis touche ce que tu crois voir',
    icon: '<svg viewBox="0 0 64 64"><rect x="8" y="12" width="44" height="46" rx="5" fill="#FFFDF4" ' + S + '/><path d="M14 12 V7 M24 12 V7 M34 12 V7 M44 12 V7" ' + S + '/><path d="M16 46 C20 28 28 28 30 40 S40 44 42 28" fill="none" stroke="#FF5FA8" stroke-width="5" stroke-linecap="round"/><path d="M40 34 L56 14 L62 19 L46 39 L39 42 Z" fill="#FFD028" ' + S + '/></svg>',
    steps: [
      { t: 'Choisis un mot, facile ou corsé', ico: '<svg viewBox="0 0 48 48"><rect x="4" y="12" width="17" height="26" rx="3" transform="rotate(-9 12 25)" fill="#FFFDF4" ' + S + '/><rect x="27" y="12" width="17" height="26" rx="3" transform="rotate(9 36 25)" fill="#FFFDF4" ' + S + '/><rect x="15" y="8" width="18" height="29" rx="3" fill="#FFD028" ' + S + '/><path d="M24 14 L26 20 H31 L27 23.500 L29 29 L24 26 L19 29 L21 23.500 L17 20 H22 Z" fill="#fff" stroke="#1E1A3A" stroke-width="2" stroke-linejoin="round"/></svg>' },
      { t: 'Dessine-le au doigt, tous en même temps', ico: '<svg viewBox="0 0 48 48"><rect x="4" y="7" width="33" height="35" rx="3" fill="#FFFDF4" ' + S + '/><path d="M10 33 C13 18 18 20 20 28 S27 30 29 18" fill="none" stroke="#FF5FA8" stroke-width="4" stroke-linecap="round"/><path d="M27 25 L40 7 L46 12 L33 29 L26 32 Z" fill="#49B6F2" ' + S + '/></svg>' },
      { t: 'Devine vite les dessins des autres', ico: '<svg viewBox="0 0 48 48"><path d="M5 8 H43 V30 H24 L15 41 V30 H5 Z" fill="#7FD14A" ' + S + '/><path d="M19 15 C20 11 29 11 29 16 C29 20 24 19 24 22.500" fill="none" ' + S + '/><circle cx="24" cy="26.500" r="1.400" fill="#1E1A3A" stroke="#1E1A3A"/></svg>' },
      { t: 'Vote pour les chefs-d’œuvre', ico: '<svg viewBox="0 0 48 48"><rect x="7" y="5" width="34" height="28" rx="2" fill="#C98A3B" ' + S + '/><rect x="13" y="11" width="22" height="16" fill="#FFFDF4" ' + S + '/><circle cx="24" cy="19" r="4" fill="#FF8A1F" stroke="#1E1A3A" stroke-width="2"/><path d="M18 33 L15 45 L24 39 L33 45 L30 33 Z" fill="#E4343F" ' + S + '/></svg>' }
    ],
    options: [
      { id: 'categorie', n: 'Catégorie', choices: [['random', 'Tout mélangé'], ['animaux', '🐾 Animaux'], ['metiers', '🧰 Métiers'], ['objets', '☂️ Objets'], ['expressions', '💬 Expressions'], ['personnages', '🧙 Personnages'], ['absurde', '🤪 Absurde']] },
      { id: 'manches', n: 'Manches', choices: [['auto', 'Selon le nombre'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']] },
      { id: 'temps', n: 'Temps de dessin', choices: [['normal', '60 s'], ['court', '40 s'], ['long', '90 s']] },
      { id: 'reponse', n: 'Pour deviner', choices: [['choix', 'Propositions'], ['clavier', 'Au clavier']] },
      { id: 'defis', n: 'Défis de dessin', choices: [['oui', 'Avec'], ['non', 'Sans']] }
    ],
    botLevels: true,
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave, snapshot: K.snapshot, bot: K.bot,
    voile: function (d) { if (/^(choix|dessin|fin|devine)$/.test(d.ph)) ['ch', 'w', 're', 'tr', 'near'].forEach(function (k) { delete d[k]; }); }, // ce qu'un spectateur ne doit pas recevoir
    mount: function (el, ctx) { V().mount(el, ctx); }, render: function (s, ctx) { V().render(s, ctx); }, unmount: function () { V().unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
