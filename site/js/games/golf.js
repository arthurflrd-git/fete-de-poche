/* Golf de l'Impossible (id: golf) — mini-golf où tout le monde joue en même temps sur le même trou.
 * golf-core.js : trous, physique, manches, robots (pur) ; golf-view.js : décor 3D, visée, interface.
 * Les téléphones envoient {t:'tir', h: trou, n: coups déjà joués, a: angle, p: puissance 0-1} et {t:'fun', h, k, o}.
 */
(function (global) {
  'use strict';
  function K() { return global.GolfCore; }
  function V() { return global.GolfView; }
  var INK = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  Core.registerGame({
    id: 'golf', n: 'Golf de l’Impossible',
    desc: 'Un mini-golf complètement fou : canons, portails, tapis roulants, trous qui se sauvent. Tout le monde joue en même temps, le moins de coups gagne !',
    how: 'Pose le doigt n’importe où, tire en arrière pour viser et doser, relâche pour frapper · Reviens au départ pour annuler',
    min: 2, max: 8, orient: 'any', botLevels: true,
    options: [
      { id: 'parcours', n: 'Parcours', choices: [['random', 'Au hasard'], ['jardin', 'Potager géant'], ['iles', 'Îles aux canons'], ['usine', 'Usine Zinzin'], ['mix', 'Grand mélange']] },
      { id: 'longueur', n: 'Longueur', choices: [['6', '6 trous'], ['3', '3 trous'], ['9', '9 trous']] },
      { id: 'chocs', n: 'Balles qui se cognent', choices: [['oui', 'Oui'], ['non', 'Non']] },
      { id: 'surprises', n: 'Trous à surprise', choices: [['oui', 'Oui'], ['non', 'Non']] }
    ],
    icon: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="48" rx="28" ry="11" fill="#6FD155" ' + INK + '/><ellipse cx="38" cy="47" rx="8" ry="3.4" fill="#1E1A3A"/><path d="M38 47 V8" ' + INK + '/><path d="M38 8 L58 15 L38 23 Z" fill="#FF4F6D" ' + INK + '/><circle cx="18" cy="41" r="7.5" fill="#FFFDF7" ' + INK + '/></svg>',
    steps: [
      { ico: '<svg viewBox="0 0 48 48"><circle cx="28" cy="16" r="7" fill="#FFFDF7" ' + INK + '/><path d="M24 22 L12 38" stroke-dasharray="1 6" ' + INK + '/><path d="M10 28 V41 H23" fill="none" ' + INK + '/></svg>', t: 'Tire en arrière, puis relâche' },
      { ico: '<svg viewBox="0 0 48 48"><ellipse cx="22" cy="38" rx="18" ry="6" fill="#6FD155" ' + INK + '/><path d="M24 37 V6 L42 13 L24 20" fill="#FF4F6D" ' + INK + '/></svg>', t: 'Rentre ta balle en peu de coups' },
      { ico: '<svg viewBox="0 0 48 48"><path d="M4 34 Q10 28 16 34 T28 34 T44 34 V44 H4 Z" fill="#4FC3E8" ' + INK + '/><circle cx="24" cy="24" r="7" fill="#FFFDF7" ' + INK + '/><path d="M12 14 L8 8 M24 10 V3 M36 14 L40 8" ' + INK + '/></svg>', t: 'À l’eau : un coup de plus' },
      { ico: '<svg viewBox="0 0 48 48"><circle cx="24" cy="26" r="16" fill="#FFD23F" ' + INK + '/><path d="M24 16 V27 L31 31 M19 5 H29" fill="none" ' + INK + '/></svg>', t: 'Pas de tour : joue quand tu veux' }
    ],
    hostInit: function (players, opts) { return K().create(players, opts); },
    hostInput: function (st, pid, m) { K().input(st, pid, m); },
    hostTick: function (st, dt) { return K().tick(st, dt); },
    hostLeave: function (st, pid) { K().leave(st, pid); },
    snapshot: function (st, pid) { return K().snapshot(st, pid); },
    bot: function (s, pid, lv) { return K().bot(s, pid, lv); },
    mount: function (el, ctx) { V().mount(el, ctx); },
    render: function (s, ctx) { V().render(s, ctx); },
    unmount: function () { V().unmount(); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
