/* Cuisine Panique (id: cuisine) — jeu coopératif 3D : couper, cuire, dresser, servir… sans mettre le feu.
 * Règles : cuisine-core.js · affichage : cuisine-view.js */
(function (global) {
  'use strict';
  var K = global.CuisineCore, V = global.CuisineView, k = 'stroke="#1E1A3A" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
  function svg(b) { return '<svg viewBox="0 0 48 48">' + b + '</svg>'; }
  function at(id, x, y, s) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + V.ICO[id] + '</g>'; }
  Core.registerGame({
    id: 'cuisine', n: 'Cuisine Panique', coop: true, min: 2, max: 8, orient: 'any', botLevels: true,
    desc: 'Coupez, cuisez et servez ensemble… avant que la cuisine prenne feu !',
    how: 'Joystick : bouger · Bouton vert : prendre, poser, servir · Bouton rose : couper, laver, lancer, éteindre',
    icon: '<svg viewBox="0 0 64 64"><path d="M14 30C4 28 5 13 17 14C20 4 44 4 47 14C59 13 60 28 50 30V42H14Z" fill="#fff" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M24 40V30M32 40V28M40 40V30" stroke="#1E1A3A" stroke-width="3" stroke-linecap="round"/><path d="M12 42H52V50C52 54 49 56 46 56H18C15 56 12 54 12 50Z" fill="#FF5A4F" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M52 47H61" stroke="#1E1A3A" stroke-width="5" stroke-linecap="round"/></svg>',
    options: [
      { id: 'cuisine', n: 'Cuisine', choices: [['random', 'Au hasard']].concat(K.MAP_IDS.map(function (m) { return [m, K.MAPS[m].n]; })) },
      { id: 'difficulte', n: 'Difficulté', choices: [['normale', 'Normale'], ['facile', 'Facile'], ['difficile', 'Difficile']] }
    ],
    steps: [
      { ico: svg('<rect x="5" y="4" width="26" height="36" rx="3" fill="#fff" ' + k + '/><path d="M10 10H26" stroke="#2EC46B" stroke-width="4" stroke-linecap="round"/>' + at('sa', 7, 15, 0.42) + at('ch', 16, 15, 0.42) + '<path d="M36 13V34M28 27L36 36L44 27" fill="none" ' + k + ' stroke="#FF4F9A" stroke-width="4"/>'), t: 'Regarde les commandes en haut' },
      { ico: svg('<path d="M4 38H44V43H4Z" fill="#E0A45C" ' + k + '/>' + at('sa', 3, 14, 0.52) + '<path d="M27 32L42 6C47 14 45 25 36 33Z" fill="#CFE0F5" ' + k + '/><path d="M27 33L23 39" stroke="#8B2F2F" stroke-width="6" stroke-linecap="round"/>'), t: 'Coupe, cuis ou mixe les ingrédients' },
      { ico: svg('<ellipse cx="24" cy="36" rx="21" ry="8" fill="#fff" ' + k + '/>' + at('sa', 3, 10, 0.5) + at('ch', 21, 9, 0.5)), t: 'Assemble dans l’assiette et sers vite' },
      { ico: svg('<path d="M15 5C17 13 30 16 30 29C30 38 23 43 17 43S4 38 4 29C4 20 10 19 9 11C13 12 14 14 15 5Z" fill="#FF6A1F" ' + k + '/><path d="M17 25C19 29 23 30 23 35S19 40 17 40S11 38 11 35S15 31 17 25Z" fill="#FFE14A"/><rect x="35" y="18" width="10" height="24" rx="4" fill="#F0423C" ' + k + '/><path d="M40 18V11M34 11H44" ' + k + '/>'), t: 'Trop cuit, ça brûle : attention au feu !' }
    ],
    hostInit: K.hostInit, hostInput: K.hostInput, hostTick: K.hostTick, hostLeave: K.hostLeave, hostConn: K.hostConn, snapshot: K.snapshot, bot: K.bot,
    mount: V.mount, render: V.render, unmount: V.unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
