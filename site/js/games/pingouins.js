/* Pingouins en Furie (id: pingouins) — déclaration du jeu : règles dans pingouins-core.js, affichage dans pingouins-view.js. */
(function (global) {
  'use strict';
  var C = global.PingouinsCore, V = global.PingouinsView, I = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function s48(x) { return '<svg viewBox="0 0 48 48">' + x + '</svg>'; }
  function ping(x, y, k, c, rot) { // petit pingouin réutilisable (corps rond, ventre blanc, bec)
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ') scale(' + k + ')"><ellipse rx="11" ry="12" fill="' + c + '" ' + I + '/><ellipse cy="3" rx="6.5" ry="7.5" fill="#fff"/><circle cx="-3.5" cy="-4" r="1.8" fill="#1E1A3A"/><circle cx="3.5" cy="-4" r="1.8" fill="#1E1A3A"/><path d="M-3 -1 H3 L0 3 Z" fill="#FF9F1C" stroke="#1E1A3A" stroke-width="1.5" stroke-linejoin="round"/></g>';
  }
  function list(o, first) { return first.concat(Object.keys(o).map(function (k) { return [k, o[k].n]; })); }
  global.Core.registerGame({
    id: 'pingouins', n: 'Pingouins en Furie',
    desc: 'Glisse sur le ventre, pousse les autres à l’eau et reste au sec. Le dernier pingouin sur la glace gagne la manche !',
    how: 'Joystick : marcher · « Glisser » : maintiens pour charger, lâche pour foncer (appui court : pirouette) · « Bonus » : utiliser l’objet',
    min: 2, max: 8, orient: 'any',
    options: [
      { id: 'arene', n: 'Arène', choices: list(C.ARENES, [['random', 'Au hasard']]) },
      { id: 'regle', n: 'Règle spéciale', choices: list(C.REGLES, [['random', 'Au hasard']]) },
      { id: 'manches', n: 'Manches', choices: [['random', 'Normal'], ['3', '3 manches'], ['7', '7 manches']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><path d="M4 48 L14 40 H50 L60 48 L52 58 H12 Z" fill="#BFE9FF" ' + I + '/><ellipse cx="32" cy="30" rx="17" ry="20" fill="#3A5BD9" ' + I + '/><ellipse cx="32" cy="35" rx="10" ry="13" fill="#fff"/><circle cx="26" cy="23" r="3" fill="#1E1A3A"/><circle cx="38" cy="23" r="3" fill="#1E1A3A"/><path d="M21 16 L29 20 M43 16 L35 20" ' + I + ' fill="none"/><path d="M27 28 H37 L32 34 Z" fill="#FF9F1C" stroke="#1E1A3A" stroke-width="2.5" stroke-linejoin="round"/><path d="M15 30 L6 24 M49 30 L58 24" ' + I + ' fill="none"/></svg>',
    steps: [
      { ico: s48('<path d="M3 34 H45 L40 43 H8 Z" fill="#BFE9FF" ' + I + '/>' + ping(28, 24, 0.95, '#3A86FF', 78) + '<path d="M3 18 H11 M3 25 H9 M5 11 H13" ' + I + '/>'), t: 'Charge, lâche, glisse sur le ventre' },
      { ico: s48('<path d="M2 32 H26 L23 42 H5 Z" fill="#BFE9FF" ' + I + '/><path d="M28 42 Q33 38 38 42 T48 42" fill="none" stroke="#2F7FD1" stroke-width="3"/>' + ping(13, 21, 0.75, '#FF5D5D') + ping(36, 20, 0.75, '#FFD23F', 40) + '<path d="M23 20 L27 20" ' + I + '/>'), t: 'Pousse les autres à l’eau' },
      { ico: s48('<path d="M3 26 L20 20 L24 28 L19 42 H6 Z M29 19 L45 26 L42 42 H27 L31 29 Z" fill="#BFE9FF" ' + I + '/><path d="M10 27 L14 33 L11 38 M37 26 L35 33 L39 38" ' + I + ' fill="none"/><path d="M24 4 V12 M24 16 V16.5" stroke="#E63946" stroke-width="5" stroke-linecap="round"/>'), t: 'Fuis la glace qui craque' },
      { ico: s48('<path d="M2 36 Q9 30 16 36 T30 36 T46 36 V46 H2 Z" fill="#5FC0F2" ' + I + '/>' + ping(15, 27, 0.7, '#9B5DE5') + '<circle cx="36" cy="14" r="6" fill="#fff" ' + I + '/><path d="M24 20 L28 18" ' + I + '/>'), t: 'À l’eau ? Lance des boules !' }
    ],
    hostInit: C.hostInit, hostInput: C.hostInput, hostTick: C.hostTick, hostLeave: C.hostLeave, hostConn: C.hostConn, snapshot: C.snapshot, bot: C.bot, botLevels: true,
    mount: function (el, ctx) { return V.mount(el, ctx); }, render: function (s, ctx) { return V.render(s, ctx); }, unmount: function () { return V.unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
