/* Déménageurs du Chaos (id: demenageurs) — jeu coopératif 3D : vider la maison dans le camion, à plusieurs et sans (trop de) casse.
 * Règles : demenageurs-core.js · affichage : demenageurs-view.js */
(function (global) {
  'use strict';
  var K = global.DemenageursCore, V = global.DemenageursView, k = 'stroke="#1E1A3A" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
  function svg(b) { return '<svg viewBox="0 0 48 48">' + b + '</svg>'; }
  function man(x, y, c) { return '<path d="M' + (x - 6) + ' ' + (y + 17) + 'V' + (y + 8) + 'C' + (x - 6) + ' ' + (y - 5) + ' ' + (x + 6) + ' ' + (y - 5) + ' ' + (x + 6) + ' ' + (y + 8) + 'V' + (y + 17) + 'Z" fill="' + c + '" ' + k + '/><circle cx="' + (x - 2) + '" cy="' + (y + 5) + '" r="1.4" fill="#1E1A3A"/><circle cx="' + (x + 2.5) + '" cy="' + (y + 5) + '" r="1.4" fill="#1E1A3A"/>'; }
  Core.registerGame({
    id: 'demenageurs', n: 'Déménageurs du Chaos', coop: true, min: 2, max: 8, orient: 'any', botLevels: true,
    desc: 'Videz la maison à plusieurs. Le piano ne passe pas la porte, évidemment.',
    how: 'Joystick : bouger · Bouton vert : porter, lâcher, ouvrir · Bouton rose : lancer, forcer, prendre de l’élan',
    icon: '<svg viewBox="0 0 64 64"><path d="M5 20H38V48H5Z" fill="#FFD9A0" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M38 28H50L59 38V48H38Z" fill="#FF7A2F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M43 32H49L54 38H43Z" fill="#9BE3F7" stroke="#1E1A3A" stroke-width="2.4" stroke-linejoin="round"/><path d="M11 20V12C11 9 14 9 14 12V15H28V12C28 9 31 9 31 12V20Z" fill="#FF6B57" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="17" cy="50" r="6" fill="#C6CBDC" stroke="#1E1A3A" stroke-width="3"/><circle cx="47" cy="50" r="6" fill="#C6CBDC" stroke="#1E1A3A" stroke-width="3"/></svg>',
    options: [
      { id: 'maison', n: 'Maison', choices: [['random', 'Au hasard']].concat(K.MAP_IDS.map(function (m) { return [m, K.MAPS[m].n]; })) },
      { id: 'difficulte', n: 'Difficulté', choices: [['normale', 'Normale'], ['facile', 'Facile'], ['difficile', 'Difficile']] }
    ],
    steps: [
      { ico: svg(man(8, 22, '#3A86FF') + man(40, 22, '#FF5D8F') + '<path d="M13 24H35V34H13Z" fill="#FF6B57" ' + k + '/><path d="M13 18H18V24H30V18H35V34" fill="#FF8A73" ' + k + '/>'), t: 'Les gros meubles se portent à plusieurs' },
      { ico: svg('<path d="M4 6H18V42M30 42V6H44" fill="none" ' + k + ' style="stroke-width:5"/><g transform="rotate(68 24 26)"><path d="M11 21H37V31H11Z" fill="#B9713F" ' + k + '/><path d="M24 21V31" ' + k + '/></g><path d="M8 34C4 28 6 20 11 18M7 17L12 17L11 22" fill="none" stroke="#FF4F9A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'), t: 'Pivotez pour passer les portes' },
      { ico: svg('<path d="M3 14H28V36H3Z" fill="#FFD9A0" ' + k + '/><path d="M28 20H37L45 28V36H28Z" fill="#FF7A2F" ' + k + '/><circle cx="12" cy="38" r="5" fill="#C6CBDC" ' + k + '/><circle cx="36" cy="38" r="5" fill="#C6CBDC" ' + k + '/><path d="M15 3V17M9 12L15 18L21 12" fill="none" stroke="#2EC46B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'), t: 'Chargez tout dans le camion' },
      { ico: svg('<path d="M12 10H36V38H12Z" fill="#7FE3FF" ' + k + '/><path d="M24 10L20 20L28 26L22 38M20 20L12 24M28 26L36 22" fill="none" ' + k + '/><path d="M4 8L8 12M44 8L40 12M4 40L8 36M44 40L40 36" stroke="#F0423C" stroke-width="3" stroke-linecap="round"/>'), t: 'Chaque choc fait perdre de l’argent' }
    ],
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave, hostConn: K.hostConn, snapshot: K.snapshot, bot: K.bot,
    mount: V.mount, render: V.render, unmount: V.unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
