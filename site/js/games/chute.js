/* Chute Libre (id: chute) — course en descente, tout en glissades et en gamelles.
 * chute-core.js : circuits, physique, manches, robots (pur) ; chute-view.js : décor 3D, prédiction, interface.
 * L'hôte simule tout à 60 Hz ; les téléphones envoient {t:'i', r: manche, s: n°, x, z, j: n° de saut, p: n° de plongeon}.
 */
(function (global) {
  'use strict';
  function K() { return global.ChuteCore; }
  function V() { return global.ChuteView; }
  var INK = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  Core.registerGame({
    id: 'chute', n: 'Chute Libre',
    desc: 'Dévale trois parcours absurdes suspendus dans le ciel : toboggans, marteaux, fausses portes et coussins. Le premier en bas gagne la manche !',
    how: 'Joystick : courir et diriger la glissade · « Sauter » · « Plonger » : foncer sur le ventre et plaquer les autres',
    min: 2, max: 8, orient: 'any', botLevels: true,
    options: [
      { id: 'circuit', n: 'Circuit', choices: [['random', 'Au hasard'], ['foire', 'Foire en l’air'], ['dejeuner', 'Petit-déj renversé'], ['buanderie', 'Grande lessive'], ['chantier', 'Chantier dans les nuages'], ['jouets', 'Chambre de géant']] },
      { id: 'manches', n: 'Manches', choices: [['3', '3 manches'], ['1', '1 manche'], ['5', '5 manches']] },
      { id: 'piment', n: 'Obstacles', choices: [['normal', 'Normaux'], ['doux', 'Tranquilles'], ['fort', 'Enragés']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><path d="M6 10 H26 C38 10 30 34 42 38 L58 44 V56 H40 C22 54 28 26 18 24 H6 Z" fill="#38BDF0" ' + INK + '/><path d="M42 38 L58 44" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/><g transform="rotate(38 38 22)"><ellipse cx="38" cy="22" rx="9" ry="11" fill="#FF6B6B" ' + INK + '/><circle cx="35" cy="19" r="2" fill="#1E1A3A"/><circle cx="41" cy="19" r="2" fill="#1E1A3A"/><path d="M29 18 L22 10 M47 18 L54 10" ' + INK + '/></g></svg>',
    steps: [
      { ico: '<svg viewBox="0 0 48 48"><path d="M4 10 H18 L32 34 H44 V42 H26 L12 18 H4 Z" fill="#38BDF0" ' + INK + '/><path d="M30 8 V22 M24 16 L30 23 L36 16" fill="none" ' + INK + '/></svg>', t: 'Dévale jusqu’en bas avant les autres' },
      { ico: '<svg viewBox="0 0 48 48"><path d="M24 4 V20" ' + INK + '/><rect x="10" y="18" width="28" height="14" rx="4" fill="#FF6B6B" ' + INK + '/><path d="M8 42 L14 36 M24 44 V37 M40 42 L34 36" ' + INK + '/></svg>', t: 'Évite marteaux, gants et boulets' },
      { ico: '<svg viewBox="0 0 48 48"><g transform="rotate(68 24 22)"><ellipse cx="24" cy="22" rx="8" ry="13" fill="#FFD23F" ' + INK + '/><path d="M18 12 L14 2 M30 12 L34 2" ' + INK + '/></g><path d="M4 40 H44 M2 26 H8 M4 18 H10" ' + INK + '/></svg>', t: 'Plonge pour foncer ou plaquer' },
      { ico: '<svg viewBox="0 0 48 48"><path d="M8 20 V44 M8 8 H30 L25 15 L30 22 H8 Z" fill="#2EE6A8" ' + INK + '/><path d="M40 40 A10 10 0 1 1 34 26 M34 20 V27 H27" fill="none" ' + INK + '/></svg>', t: 'Tombé ? Tu repars au dernier drapeau' }
    ],
    hostInit: function (players, opts) { return K().create(players, opts); },
    hostInput: function (st, pid, m) { K().input(st, pid, m); },
    hostTick: function (st, dt) { return K().tick(st, dt); },
    hostLeave: function (st, pid) { K().leave(st, pid); },
    hostConn: function (st, pid, on) { K().conn(st, pid, on); },
    snapshot: function (st, pid) { return K().snapshot(st, pid); },
    bot: function (s, pid, lv) { return K().bot(s, pid, lv); },
    mount: function (el, ctx) { V().mount(el, ctx); },
    render: function (s, ctx) { V().render(s, ctx); },
    unmount: function () { V().unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
