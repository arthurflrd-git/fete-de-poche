/* Cache-Cache Objets — affichage (three.js via Party3D). Rien n'est exécuté au chargement.
 * Vrais objets et joueurs déguisés passent par les MÊMES maillages instanciés : à l'image, rien ne les distingue tant qu'ils ne bougent pas. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', S = null;
  function C() { return global.CachetteCore; }
  function P3() { return global.Party3D; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // sol a, sol b, mur, plinthe
  var LOOK = { salon: ['#D9965B', '#C98449', '#F4D9B0', '#8A4B2F'], marche: ['#9DB0AE', '#7F9FAE', '#7CC6D6', '#2F6F8F'], jardin: ['#8ED16B', '#7CC25B', '#C98F5A', '#7A4B2A'] };
  var CHAUD = [['Froid…', '#9CD8FF'], ['Tiède', '#FFE14D'], ['Chaud !', '#FF9F1C'], ['Brûlant !', '#FF4F5E']];

  /* ------------------------------ modèles ------------------------------ */
  // chaque pièce : [forme, x, y, z, sx, sy, sz, couleur, rx, ry, rz] ; b boîte, c cylindre (rayon), s sphère (diamètre), k cône (rayon), t anneau
  var B = '#8A4B2F', OBJ = {
    chaise: [['b', 0, 0.44, 0, 0.62, 0.1, 0.62, '#E8743B'], ['b', 0, 0.86, -0.27, 0.62, 0.42, 0.09, '#E8743B'], ['b', -0.25, 0.2, -0.25, 0.09, 0.4, 0.09, B], ['b', 0.25, 0.2, -0.25, 0.09, 0.4, 0.09, B], ['b', -0.25, 0.2, 0.25, 0.09, 0.4, 0.09, B], ['b', 0.25, 0.2, 0.25, 0.09, 0.4, 0.09, B], ['b', -0.25, 0.6, -0.27, 0.08, 0.3, 0.08, B], ['b', 0.25, 0.6, -0.27, 0.08, 0.3, 0.08, B]],
    plante: [['c', 0, 0.2, 0, 0.27, 0.4, 0.27, '#D9623B'], ['c', 0, 0.4, 0, 0.32, 0.08, 0.32, '#F07F52'], ['s', 0, 0.75, 0, 0.5, 0.6, 0.5, '#3FAE5A'], ['s', 0.2, 0.62, 0.12, 0.36, 0.42, 0.36, '#55C76F'], ['s', -0.2, 0.66, 0.08, 0.36, 0.46, 0.36, '#2F9A4C'], ['s', 0.02, 0.62, -0.2, 0.36, 0.42, 0.36, '#55C76F']],
    lampe: [['c', 0, 0.04, 0, 0.27, 0.08, 0.27, '#5B4B8A'], ['c', 0, 0.45, 0, 0.045, 0.8, 0.045, '#5B4B8A'], ['c', 0, 0.98, 0, 0.29, 0.36, 0.29, '#FFE08A'], ['c', 0, 1.17, 0, 0.2, 0.05, 0.2, '#FFC93C']],
    pouf: [['c', 0, 0.2, 0, 0.47, 0.36, 0.47, '#E0559A'], ['s', 0, 0.38, 0, 0.92, 0.26, 0.92, '#F27DB7'], ['s', 0, 0.51, 0, 0.12, 0.07, 0.12, '#FFE14D']],
    carton: [['b', 0, 0.33, 0, 0.78, 0.66, 0.78, '#D2A46C'], ['b', 0, 0.665, 0, 0.16, 0.02, 0.8, '#F0D9A8'], ['b', 0, 0.5, 0.392, 0.16, 0.33, 0.01, '#F0D9A8'], ['b', 0.2, 0.2, 0.393, 0.2, 0.16, 0.01, '#E63946']],
    radio: [['b', 0, 0.27, 0, 0.72, 0.46, 0.34, '#E63946'], ['c', -0.18, 0.25, 0.17, 0.13, 0.04, 0.13, '#2B2640', 1.571], ['c', 0.18, 0.25, 0.17, 0.13, 0.04, 0.13, '#2B2640', 1.571], ['b', 0, 0.43, 0.175, 0.3, 0.07, 0.02, '#FFE9A8'], ['b', 0, 0.56, 0, 0.44, 0.06, 0.08, '#B3202E'], ['c', 0.28, 0.72, 0, 0.018, 0.5, 0.018, '#DDE3F0', 0, 0, -0.35]],
    vase: [['s', 0, 0.32, 0, 0.58, 0.6, 0.58, '#3A86FF'], ['c', 0, 0.63, 0, 0.13, 0.22, 0.13, '#3A86FF'], ['c', 0, 0.75, 0, 0.19, 0.06, 0.19, '#FFFFFF'], ['c', 0, 0.33, 0, 0.296, 0.09, 0.296, '#FFFFFF']],
    nounours: [['s', 0, 0.32, 0, 0.56, 0.6, 0.5, '#B9773F'], ['s', 0, 0.76, 0.03, 0.48, 0.44, 0.44, '#C98A50'], ['s', -0.18, 0.95, 0, 0.18, 0.18, 0.12, '#B9773F'], ['s', 0.18, 0.95, 0, 0.18, 0.18, 0.12, '#B9773F'], ['s', 0, 0.71, 0.22, 0.22, 0.17, 0.14, '#F3D9B4'], ['s', 0, 0.75, 0.29, 0.08, 0.06, 0.05, INK], ['s', -0.1, 0.83, 0.22, 0.06, 0.07, 0.05, INK], ['s', 0.1, 0.83, 0.22, 0.06, 0.07, 0.05, INK], ['s', -0.18, 0.13, 0.26, 0.2, 0.2, 0.24, '#C98A50'], ['s', 0.18, 0.13, 0.26, 0.2, 0.2, 0.24, '#C98A50'], ['s', -0.3, 0.42, 0.08, 0.17, 0.3, 0.17, '#C98A50'], ['s', 0.3, 0.42, 0.08, 0.17, 0.3, 0.17, '#C98A50']],
    pasteque: [['s', 0, 0.38, 0, 0.78, 0.74, 0.78, '#3FAE5A'], ['s', 0, 0.38, 0, 0.16, 0.755, 0.795, '#1F6B3A'], ['s', 0, 0.38, 0, 0.795, 0.755, 0.16, '#1F6B3A'], ['c', 0, 0.78, 0, 0.03, 0.1, 0.03, '#7A5B2A', 0, 0, 0.3]],
    lait: [['b', 0, 0.36, 0, 0.44, 0.72, 0.44, '#FFFFFF'], ['b', 0, 0.3, 0, 0.45, 0.24, 0.45, '#3A86FF'], ['b', 0, 0.75, 0, 0.31, 0.31, 0.43, '#EAF1FF', 0, 0, 0.785], ['b', 0, 0.98, 0, 0.05, 0.12, 0.43, '#3A86FF']],
    conserve: [['c', 0, 0.35, 0, 0.31, 0.7, 0.31, '#8F9AB3'], ['c', 0, 0.35, 0, 0.317, 0.46, 0.317, '#E63946'], ['s', 0, 0.36, 0.27, 0.26, 0.26, 0.12, '#FFE14D'], ['c', 0, 0.71, 0, 0.25, 0.02, 0.25, '#AEB8CC']],
    cagette: [['b', 0, 0.06, 0, 0.84, 0.08, 0.64, '#C98F4E'], ['b', 0, 0.24, 0.31, 0.84, 0.3, 0.05, '#E0AC6B'], ['b', 0, 0.24, -0.31, 0.84, 0.3, 0.05, '#E0AC6B'], ['b', 0.4, 0.24, 0, 0.05, 0.3, 0.64, '#C98F4E'], ['b', -0.4, 0.24, 0, 0.05, 0.3, 0.64, '#C98F4E'], ['s', -0.22, 0.38, 0.1, 0.27, 0.27, 0.27, '#E63946'], ['s', 0.04, 0.4, -0.1, 0.27, 0.27, 0.27, '#F0555F'], ['s', 0.24, 0.38, 0.1, 0.27, 0.27, 0.27, '#8ED16B'], ['s', -0.2, 0.37, -0.15, 0.27, 0.27, 0.27, '#8ED16B'], ['s', 0.02, 0.38, 0.16, 0.25, 0.25, 0.25, '#E63946']],
    panier: [['b', 0, 0.2, 0, 0.74, 0.36, 0.5, '#E63946'], ['b', 0, 0.385, 0, 0.8, 0.06, 0.56, '#FF6B75'], ['b', 0, 0.42, 0, 0.62, 0.03, 0.38, '#7A1822'], ['t', 0, 0.42, 0, 0.6, 0.72, 0.4, '#2B2640']],
    farine: [['b', 0, 0.34, 0, 0.58, 0.68, 0.42, '#D9C08F'], ['b', 0, 0.72, 0, 0.42, 0.14, 0.28, '#B99D68'], ['b', 0, 0.36, 0.215, 0.36, 0.34, 0.01, '#FF9F1C'], ['s', 0, 0.37, 0.22, 0.18, 0.2, 0.03, '#FFFFFF']],
    fromage: [['c', 0, 0.2, 0, 0.42, 0.4, 0.42, '#FFC93C'], ['c', 0, 0.405, 0, 0.37, 0.02, 0.37, '#FFE08A'], ['s', 0.16, 0.41, 0.1, 0.15, 0.04, 0.15, '#D99A1C'], ['s', -0.14, 0.41, -0.08, 0.19, 0.04, 0.19, '#D99A1C'], ['s', -0.05, 0.41, 0.2, 0.1, 0.04, 0.1, '#D99A1C'], ['s', 0.2, 0.2, 0.36, 0.14, 0.14, 0.08, '#D99A1C'], ['s', -0.2, 0.25, 0.36, 0.11, 0.11, 0.08, '#D99A1C']],
    tonneau: [['c', 0, 0.42, 0, 0.42, 0.62, 0.42, '#A8652F'], ['c', 0, 0.42, 0, 0.37, 0.84, 0.37, '#8F5325'], ['c', 0, 0.18, 0, 0.435, 0.08, 0.435, '#6B7390'], ['c', 0, 0.66, 0, 0.435, 0.08, 0.435, '#6B7390'], ['c', 0, 0.85, 0, 0.31, 0.02, 0.31, '#C98A50']],
    nain: [['k', 0, 0.3, 0, 0.34, 0.62, 0.34, '#3A86FF'], ['s', 0, 0.58, 0.03, 0.36, 0.34, 0.34, '#FFD3B0'], ['k', 0, 0.42, 0.13, 0.17, -0.36, 0.1, '#FFFFFF'], ['k', 0, 0.92, 0, 0.23, 0.56, 0.23, '#E63946'], ['s', 0, 0.58, 0.21, 0.1, 0.09, 0.08, '#FF9F8A'], ['s', -0.09, 0.64, 0.18, 0.05, 0.06, 0.04, INK], ['s', 0.09, 0.64, 0.18, 0.05, 0.06, 0.04, INK], ['b', 0, 0.06, 0.12, 0.4, 0.12, 0.34, '#4A2E1E']],
    citrouille: [['s', 0, 0.32, 0, 0.6, 0.62, 0.62, '#FF8A1F'], ['s', 0.2, 0.3, 0, 0.5, 0.56, 0.56, '#F57A12'], ['s', -0.2, 0.3, 0, 0.5, 0.56, 0.56, '#F57A12'], ['s', 0, 0.3, 0.18, 0.5, 0.56, 0.5, '#FF9A3D'], ['s', 0, 0.3, -0.18, 0.5, 0.56, 0.5, '#FF9A3D'], ['c', 0, 0.66, 0, 0.06, 0.18, 0.06, '#4E8A3A', 0, 0, 0.25]],
    fleurs: [['c', 0, 0.18, 0, 0.27, 0.36, 0.27, '#C65D3A'], ['c', 0, 0.36, 0, 0.31, 0.07, 0.31, '#E57A52'], ['c', 0, 0.6, 0, 0.025, 0.45, 0.025, '#3E8E3A'], ['c', 0.13, 0.54, 0.06, 0.025, 0.36, 0.025, '#3E8E3A', 0, 0, -0.3], ['c', -0.13, 0.54, 0.02, 0.025, 0.36, 0.025, '#3E8E3A', 0, 0, 0.3], ['s', 0, 0.86, 0, 0.27, 0.2, 0.27, '#FF5C8A'], ['s', 0, 0.93, 0, 0.12, 0.1, 0.12, '#FFE14D'], ['s', 0.2, 0.74, 0.07, 0.25, 0.18, 0.25, '#FFFFFF'], ['s', 0.2, 0.81, 0.07, 0.11, 0.1, 0.11, '#FFE14D'], ['s', -0.2, 0.74, 0.03, 0.25, 0.18, 0.25, '#B07CFF'], ['s', -0.2, 0.81, 0.03, 0.11, 0.1, 0.11, '#FFE14D']],
    buisson: [['s', 0, 0.36, 0, 0.78, 0.72, 0.74, '#2F9A4C'], ['s', 0.26, 0.28, 0.1, 0.5, 0.52, 0.5, '#3FAE5A'], ['s', -0.26, 0.28, 0.06, 0.5, 0.52, 0.5, '#3FAE5A'], ['s', 0.02, 0.26, -0.26, 0.5, 0.5, 0.48, '#278341'], ['s', 0.12, 0.6, 0.24, 0.1, 0.1, 0.1, '#E63946'], ['s', -0.18, 0.5, 0.29, 0.1, 0.1, 0.1, '#E63946'], ['s', 0.33, 0.45, 0.27, 0.1, 0.1, 0.1, '#E63946']],
    arrosoir: [['c', -0.05, 0.28, 0, 0.27, 0.5, 0.27, '#2EC4B6'], ['c', -0.05, 0.54, 0, 0.29, 0.05, 0.29, '#1E9C90'], ['c', 0.32, 0.4, 0, 0.05, 0.5, 0.05, '#2EC4B6', 0, 0, -0.8], ['c', 0.5, 0.58, 0, 0.11, 0.06, 0.11, '#1E9C90', 0, 0, -0.8], ['t', -0.08, 0.56, 0, 0.44, 0.5, 0.4, '#1E9C90']],
    champi: [['c', 0, 0.22, 0, 0.17, 0.46, 0.17, '#FFF3DC'], ['s', 0, 0.5, 0, 0.84, 0.5, 0.84, '#E63946'], ['c', 0, 0.42, 0, 0.36, 0.05, 0.36, '#F6DDB8'], ['s', 0, 0.73, 0.05, 0.18, 0.07, 0.18, '#FFFFFF'], ['s', 0.25, 0.63, 0.12, 0.15, 0.1, 0.15, '#FFFFFF'], ['s', -0.24, 0.63, 0.14, 0.15, 0.1, 0.15, '#FFFFFF'], ['s', 0.04, 0.62, -0.28, 0.15, 0.1, 0.15, '#FFFFFF']],
    ruche: [['s', 0, 0.2, 0, 0.82, 0.36, 0.82, '#F2B33D'], ['s', 0, 0.42, 0, 0.74, 0.34, 0.74, '#FFC95C'], ['s', 0, 0.62, 0, 0.58, 0.32, 0.58, '#F2B33D'], ['s', 0, 0.79, 0, 0.36, 0.26, 0.36, '#FFC95C'], ['s', 0, 0.26, 0.37, 0.2, 0.2, 0.1, '#4A2E1E']],
    seau: [['c', 0, 0.25, 0, 0.27, 0.5, 0.27, '#3A86FF'], ['c', 0, 0.5, 0, 0.32, 0.07, 0.32, '#6BA5FF'], ['c', 0, 0.53, 0, 0.26, 0.03, 0.26, '#E8C787'], ['t', 0, 0.5, 0, 0.54, 0.6, 0.4, '#DDE3F0']]
  };
  function assemble(v, L, G) { var M = v.merger(); L.forEach(function (q) { M.add(G[q[0]], v.m4(q[1], q[2], q[3], q[4], q[5], q[6], q[8] || 0, q[9] || 0, q[10] || 0), q[7]); }); return M; }
  function meuble(b) { // meubles fixes, en pièces du même format, taille réelle
    var x = b[0], z = b[1], w = b[2] * 2, d = b[3] * 2, L = [], i, k = b[4];
    if (k === 'canape') { L.push(['b', x, 0.3, z, w, 0.44, d, '#3D7DCA'], ['b', x, 0.74, z - d * 0.36, w, 0.7, d * 0.28, '#4C8FE0'], ['b', x - w / 2 + 0.2, 0.52, z, 0.4, 0.5, d, '#4C8FE0'], ['b', x + w / 2 - 0.2, 0.52, z, 0.4, 0.5, d, '#4C8FE0'], ['b', x - w * 0.2, 0.6, z + d * 0.12, w * 0.36, 0.18, d * 0.62, '#7DB1F2'], ['b', x + w * 0.2, 0.6, z + d * 0.12, w * 0.36, 0.18, d * 0.62, '#7DB1F2'], ['b', x + w * 0.26, 0.82, z - 0.05, 0.5, 0.4, 0.16, '#FFE14D', -0.4]); }
    else if (k === 'table') { L.push(['b', x, 0.72, z, w, 0.12, d, '#B26E3C']); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { L.push(['b', x + q[0] * (w / 2 - 0.14), 0.33, z + q[1] * (d / 2 - 0.14), 0.16, 0.66, 0.16, '#8A4B2F']); }); L.push(['b', x, 0.32, z, w - 0.1, 0.1, d - 0.1, '#8A4B2F'], ['c', x, 0.82, z, 0.4, 0.08, 0.4, '#FFFFFF'], ['s', x - 0.12, 0.94, z, 0.26, 0.26, 0.26, '#E63946'], ['s', x + 0.14, 0.93, z + 0.05, 0.24, 0.24, 0.24, '#8ED16B']); }
    else if (k === 'biblio') { var cols = ['#E63946', '#3A86FF', '#FFC93C', '#2EC4B6', '#9B5DE5', '#FF8A3D']; L.push(['b', x, 0.65, z, w, 1.3, d, '#8A4B2F']); for (i = 0; i < Math.floor(d / 0.24) - 1; i++) [0.34, 0.86].forEach(function (y, j) { L.push(['b', x + w / 2, y + 0.02 * (i % 3), z - d / 2 + 0.24 + i * 0.24, 0.1, 0.36 + 0.04 * (i % 3), 0.19, cols[(i * 2 + j) % 6]]); }); L.push(['b', x, 1.33, z, w + 0.1, 0.07, d + 0.1, '#A8623B']); }
    else if (k === 'rayon') { L.push(['b', x, 0.12, z, w, 0.24, d, '#2F6F8F'], ['b', x, 0.62, z, w, 1, 0.12, '#CFE3EA'], ['b', x, 0.62, z, w, 0.08, d, '#FFFFFF'], ['b', x, 1.12, z, w, 0.08, d, '#FFFFFF']); var c2 = ['#FF5C8A', '#FFC93C', '#3FAE5A', '#3A86FF', '#FF8A3D']; for (i = 0; i < Math.floor(w / 0.36); i++) [[0.42, 1], [0.84, 1], [1.3, 0]].forEach(function (q, j) { var px = x - w / 2 + 0.2 + i * 0.36, cc = c2[(i + j * 2) % 5]; L.push(['b', px, q[0], z + q[1] * d * 0.3, 0.27, 0.32, 0.22, cc]); }); }
    else if (k === 'fontaine') { var r = Math.min(w, d) / 2; L.push(['b', x, 0.2, z, w, 0.4, d, '#C9CEDC'], ['b', x, 0.42, z, w - 0.36, 0.06, d - 0.36, '#4FC3F2'], ['c', x, 0.7, z, r * 0.2, 0.8, r * 0.2, '#C9CEDC'], ['c', x, 1.1, z, r * 0.52, 0.12, r * 0.52, '#DDE2EE'], ['c', x, 1.17, z, r * 0.42, 0.04, r * 0.42, '#7DD8FA'], ['s', x, 1.32, z, 0.3, 0.3, 0.3, '#FFFFFF']); }
    else { L.push(['b', x, 0.5, z, w, 1, d, '#2F8F48'], ['b', x, 1.02, z, w - 0.12, 0.08, d - 0.12, '#46B363']); var hx = Math.max(2, Math.round(w / 0.7)), hz = Math.max(2, Math.round(d / 0.7)); for (i = 0; i < hx * hz; i++) L.push(['s', x - w / 2 + (i % hx + 0.5) * w / hx, 1.02, z - d / 2 + (Math.floor(i / hx) + 0.5) * d / hz, w / hx, 0.3, d / hz, i % 3 ? '#3FA85A' : '#58C274']);
      for (i = 0; i < 7; i++) L.push(['s', x - w / 2 + (i + 0.5) * w / 7, 0.4 + (i % 3) * 0.22, z + d / 2, 0.14, 0.14, 0.08, i % 2 ? '#FFFFFF' : '#FF8FB3']); }
    return L;
  }

  /* ------------------------------ montage ------------------------------ */
  function mount(el, ctx) {
    S = { el: el, ctx: ctx, ip: P3().interp({ delay: 0.1, jump: 3 }), snap: null, lastEv: null, rd: 0, w: null, rings: [], labs: {}, mart: {}, stars: {}, rad: null, btn: '' };
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'un', label: 'Copier' }, { id: 'deux', label: 'Pouet' }], onButton: function (id, d) {
      var s = S && S.snap; if (!d || !s || !s.me || ctx.spectating) return; var c = id === 'un' ? s.me.c1 : s.me.c2;
      if (id === 'deux' && s.ph === 'cache') { S.hud.note('Attends le début de la recherche', 1300); ctx.sfx('error'); return; }
      if (s.me.r && s.ph === 'cache') { S.hud.note('Regarde bien où sont les objets', 1300); return; }
      if (c > 0) ctx.sfx('error'); else ctx.vibrate(12);
    } });
    var x = document.createElement('div'); x.className = 'cc';
    x.innerHTML = '<div class="cc-role hide"><b></b><span></span></div><div class="cc-nb hide"></div><div class="cc-feed" aria-live="polite"></div><div class="cc-card hide"><small></small><h3></h3><p></p></div><div class="cc-inter hide"><h4></h4><p></p><div></div></div>';
    el.appendChild(x); S.x = x;
    S.h = P3().create(el, ctx, { frame: frame, fog: [40, 130] });
    S.h.then(function (v) { if (v && S) { S.v = v; if (S.snap) piece(S.snap); } });
  }
  function $(c) { return S.x.querySelector(c); }
  function nom(p) { return p === S.ctx.me && !S.ctx.spectating ? 'Toi' : (S.ctx.player(p) || { name: '?' }).name; }
  function couleur(p) { return (S.ctx.player(p) || {}).color || '#FFFFFF'; }

  /* ------------------------------ la pièce ------------------------------ */
  function libere(w) { var v = S.v; v.scene.remove(w.g); w.g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); } }); Object.keys(S.labs).forEach(function (k) { v.scene.remove(S.labs[k]); }); S.labs = {}; Object.keys(S.stars).forEach(function (k) { v.scene.remove(S.stars[k]); }); S.stars = {}; S.rings.forEach(function (r) { v.scene.remove(r.m); }); S.rings = []; }
  function piece(s) {
    var v = S.v, T = v.THREE, pl = C().plan(s.map, s.seed, s.n0), M = C().CARTES[s.map], L = LOOK[s.map], W = pl.W, D = pl.D, g = new T.Group(), i;
    if (S.w) libere(S.w);
    var sp = new T.SphereGeometry(0.5, 12, 9), G = { b: v.geo.box, c: new T.CylinderGeometry(1, 1, 1, 14), s: sp, k: new T.ConeGeometry(1, 1, 12), t: new T.TorusGeometry(0.5, 0.04, 5, 14, Math.PI) };
    var w = S.w = { g: g, P: pl, rd: s.rd, br: pl.props.map(function () { return 0; }), k: pl.props.map(function () { return 1; }), im: [], T: M.t };
    var tx = v.canvasTex(1024, 832, function (c, cw, ch) {
      c.fillStyle = L[0]; c.fillRect(0, 0, cw, ch); var a, b, q;
      if (s.map === 'salon') { for (a = 0; a < 13; a++) for (b = 0; b < 5; b++) { c.fillStyle = (a * 3 + b) % 4 === 0 ? L[1] : (a + b) % 3 === 0 ? '#E2A268' : L[0]; c.fillRect((b - (a % 2) * 0.5) * 256, a * 64, 254, 62); } c.strokeStyle = '#FFF3DC'; c.lineWidth = 10; c.fillStyle = '#C94F6D'; c.beginPath(); c.ellipse(cw / 2, ch * 0.54, 230, 150, 0, 0, 7); c.fill(); c.stroke(); c.lineWidth = 5; c.beginPath(); c.ellipse(cw / 2, ch * 0.54, 180, 110, 0, 0, 7); c.stroke(); }
      else if (s.map === 'marche') { q = 64; for (a = 0; a < 16; a++) for (b = 0; b < 13; b++) if ((a + b) % 2) { c.fillStyle = L[1]; c.fillRect(a * q, b * q, q, q); } c.fillStyle = '#F2B33D'; c.fillRect(0, ch * 0.49, cw, 14); }
      else { for (a = 0; a < 16; a += 2) { c.fillStyle = L[1]; c.fillRect(a * 64, 0, 64, ch); } c.strokeStyle = '#E9D3A3'; c.lineWidth = 74; c.beginPath(); c.moveTo(0, ch * 0.5); c.lineTo(cw, ch * 0.5); c.moveTo(cw / 2, 0); c.lineTo(cw / 2, ch); c.stroke(); c.fillStyle = '#B9E38F'; for (a = 0; a < 60; a++) { c.beginPath(); c.arc((a * 173) % cw, (a * 97) % ch, 5, 0, 7); c.fill(); } }
    });
    var sol = new T.Mesh(new T.PlaneGeometry(W * 2, D * 2), new T.MeshLambertMaterial({ map: tx })); sol.rotation.x = -Math.PI / 2; g.add(sol);
    var K = [['b', 0, -0.35, 0, W * 2 + 0.8, 0.66, D * 2 + 0.8, L[3]], ['b', 0, 0.75, -D - 0.2, W * 2 + 0.8, 1.5, 0.4, L[2]], ['b', -W - 0.2, 0.5, 0, 0.4, 1, D * 2, L[2]], ['b', W + 0.2, 0.5, 0, 0.4, 1, D * 2, L[2]], ['b', 0, 0.14, D + 0.2, W * 2 + 0.8, 0.28, 0.4, L[2]], ['b', 0, 0.1, -D + 0.02, W * 2, 0.2, 0.06, L[3]], ['b', 0, 1.53, -D - 0.2, W * 2 + 0.9, 0.08, 0.5, L[3]], ['b', -W - 0.2, 1.03, 0, 0.5, 0.08, D * 2 + 0.4, L[3]], ['b', W + 0.2, 1.03, 0, 0.5, 0.08, D * 2 + 0.4, L[3]]];
    if (s.map === 'salon') [-0.5, 0.5].forEach(function (k) { K.push(['b', k * W, 0.9, -D + 0.01, 1.7, 0.85, 0.05, '#FFFFFF'], ['b', k * W, 0.9, -D + 0.04, 1.5, 0.66, 0.04, '#8FD8FF'], ['b', k * W, 0.9, -D + 0.07, 0.07, 0.7, 0.03, '#FFFFFF']); });
    if (s.map === 'marche') K.push(['b', 0, 1, -D + 0.02, 5, 0.6, 0.06, '#FF5C8A'], ['b', 0, 1, -D + 0.05, 4.4, 0.2, 0.05, '#FFFFFF']);
    pl.blocs.forEach(function (b) { K = K.concat(meuble(b)); });
    g.add(assemble(v, K, G).mesh());
    // objets : un maillage par type, avec de la place pour les joueurs déguisés
    M.t.forEach(function (t, ti) {
      var geo = assemble(v, OBJ[t[0]], G).geometry(), n = pl.props.filter(function (p) { return p[0] === ti; }).length, im = new T.InstancedMesh(geo, v.vmat, n + 8); im.frustumCulled = false; g.add(im); w.im.push(im);
    });
    w.ombre = new T.InstancedMesh(new T.CircleGeometry(1.15, 18).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x1e1a3a, transparent: true, opacity: 0.2, depthWrite: false }), pl.props.length + 8); w.ombre.frustumCulled = false; g.add(w.ombre);
    w.cib = new T.Mesh(new T.RingGeometry(0.86, 1.06, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff4f5e, transparent: true, opacity: 0.95, depthWrite: false })); w.cib.position.y = 0.05; w.cib.visible = false; g.add(w.cib);
    w.moi = new T.Mesh(new T.RingGeometry(0.9, 1.12, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(couleur(S.ctx.me)), depthWrite: false })); w.moi.position.y = 0.045; w.moi.visible = false; g.add(w.moi);
    w.fl = new T.Mesh(new T.ConeGeometry(0.2, 0.34, 4).rotateX(Math.PI), new T.MeshBasicMaterial({ color: 0xffe14d })); w.fl.visible = false; g.add(w.fl);
    v.add(g); w.vue = null; if (!S.deco) { S.deco = v.decorRing(Math.max(W, D) + 6, 14, { far: true }); }
  }

  /* ------------------------------ chaque image ------------------------------ */
  function moiOid(s) { var r = null; (s.c || []).forEach(function (c) { if (c[1] === S.ctx.me) r = c[0]; }); return r; }
  function cible() { // la caméra suit ma position sans trop sortir de la pièce
    var s = S.snap, o = null; if (!s || !S.w) return null; o = S.ip.get(moiOid(s) || S.ctx.me); if (!o || S.w.vue === 'tout') return null;
    var W = S.w.P.W, D = S.w.P.D, mx = Math.max(0, W - 4.6), mz = Math.max(0, D - (S.v.portrait ? 6 : 5));
    S.cam = S.cam || {}; S.cam.x = Math.max(-mx, Math.min(mx, o.x)); S.cam.z = Math.max(-mz, Math.min(mz, o.z)); return S.cam;
  }
  function frame(dt, v) {
    var s = S && S.snap, w = S && S.w; if (!s || !w || w.rd !== s.rd || S.v !== v) return;
    var T = v.THREE, t = v.time, i, oid = moiOid(s), Tt = w.T, seek = s.me && s.me.r && !S.ctx.spectating, bilan = s.ph === 'inter' || s.ph === 'fin';
    var vue = (!oid && !S.ip.get(S.ctx.me)) ? 'tout' : v.portrait ? 'p' : 'l';
    if (w.vue !== vue) { w.vue = vue; v.arenaCam(0, 0, vue === 'tout' ? Math.max(w.P.W, w.P.D) : vue === 'p' ? 5 : 5.4, { tilt: 60, top: 0.12, bottom: 0.16, follow: cible, followAmt: 1, lerp: 6 }); }
    var D = S.obj || (S.obj = new T.Object3D()), n = Tt.map(function () { return 0; }), no = 0, L = [];
    function pose(ty, x, y, z, a, k, rz) { D.position.set(x, y, z); D.rotation.set(0, a, rz || 0); D.scale.setScalar(k); D.updateMatrix(); w.im[ty].setMatrixAt(n[ty]++, D.matrix); var r = Tt[ty][2] * k; D.position.set(x, 0.02, z); D.rotation.set(0, 0, 0); D.scale.set(r, 1, r); D.updateMatrix(); w.ombre.setMatrixAt(no++, D.matrix); }
    var vu = {}, objs = s.H.map(function (h) { var o = S.ip.get(h[0]); vu[h[0]] = 1; if (o) L.push([h[0], o.x, o.z, Tt[h[1]][2]]); return [h, o]; });
    // l'ordre des instances ne doit rien trahir : les joueurs passent avant les vrais objets
    objs.forEach(function (q) {
      var h = q[0], o = q[1]; if (!o) return; var mv = h[5] && !bilan, y = mv ? Math.abs(Math.sin(t * 13)) * 0.13 : 0; pose(h[1], o.x, y, o.z, o.a, 1, mv ? Math.sin(t * 13) * 0.13 : 0);
      var c = null; (s.c || []).forEach(function (e) { if (e[0] === h[0]) c = e[1]; }); etiquette(v, h[0], c, o, bilan);
    });
    w.P.props.forEach(function (p, j) { if (w.br[j]) return; L.push([j, p[1], p[2], Tt[p[0]][2]]); pose(p[0], p[1], 0, p[2], p[3], 1, 0); });
    w.im.forEach(function (im, j) { im.count = n[j]; im.instanceMatrix.needsUpdate = true; }); w.ombre.count = no; w.ombre.instanceMatrix.needsUpdate = true;
    Object.keys(S.labs).forEach(function (k) { if (!vu[k]) { v.scene.remove(S.labs[k]); delete S.labs[k]; } });
    // moi, déguisé
    var me = oid && !S.ctx.spectating ? S.ip.get(oid) : null, ty = 0; w.moi.visible = w.fl.visible = !!me && !bilan;
    if (me) { s.H.forEach(function (h) { if (h[0] === oid) ty = h[1]; }); var rr = Tt[ty][2] * (1.12 + Math.sin(t * 5) * 0.05); w.moi.scale.set(rr, 1, rr); w.moi.position.x = me.x; w.moi.position.z = me.z; w.fl.position.set(me.x, 1.65 + Math.sin(t * 5) * 0.08, me.z); w.fl.rotation.y = t * 2; }
    // chercheurs
    var keep = {};
    s.K.forEach(function (k) {
      var o = S.ip.get(k[0]); keep[k[0]] = 1; if (!o) return; var av = v.animAvatar(k[0], { x: o.x, z: o.z, a: o.a, stun: k[4] && !bilan, arms: 0.9, win: bilan && S.top === k[0] }, dt), m = S.mart[k[0]];
      if (!m || m.av !== av) { m = S.mart[k[0]] = { av: av, g: marteau(v), t: 0 }; av.root.add(m.g); }
      m.t = Math.max(0, m.t - dt * 3.6); var f = m.t > 0 ? Math.sin((1 - m.t) * Math.PI) : 0; m.g.rotation.set(-0.35 + f * 1.9, 0, -0.12); m.g.position.set(0.5, 0.62, 0.16);
    });
    v.prune(keep); Object.keys(S.mart).forEach(function (p) { if (!keep[p]) delete S.mart[p]; });
    // cible du chercheur
    var o2 = seek && s.ph === 'run' ? S.ip.get(S.ctx.me) : null, c2 = o2 ? C().vise(L, o2.x, o2.z, o2.a) : null; w.cib.visible = c2 !== null;
    if (c2 !== null) L.forEach(function (e) { if (e[0] === c2) { var q = e[3] * (1.2 + Math.sin(t * 9) * 0.06); w.cib.position.x = e[1]; w.cib.position.z = e[2]; w.cib.scale.set(q, 1, q); } });
    // étoiles
    var es = {}; s.E.forEach(function (e) { es[e[0]] = 1; var m = S.stars[e[0]]; if (!m) { m = S.stars[e[0]] = etoile(v); m.position.set(e[1], 0.6, e[2]); m.scale.setScalar(0.01); v.add(m); } m.scale.setScalar(Math.min(1, m.scale.x + dt * 4)); m.rotation.y = t * 2.4; m.position.y = 0.62 + Math.sin(t * 3 + e[0]) * 0.1; });
    Object.keys(S.stars).forEach(function (k) { if (!es[k]) { v.scene.remove(S.stars[k]); delete S.stars[k]; } });
    // ondes sonores
    for (i = S.rings.length - 1; i >= 0; i--) { var r = S.rings[i]; r.t += dt; var q2 = r.t / 1.1; if (q2 >= 1) { v.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); S.rings.splice(i, 1); continue; } r.m.scale.set(0.4 + q2 * 3.2, 1, 0.4 + q2 * 3.2); r.m.material.opacity = 0.9 * (1 - q2); }
  }
  function etiquette(v, k, pid, o, bilan) { // nom des cachés : entre cachés, et pour tous au bilan
    var l = S.labs[k], voir = pid && (bilan || pid !== S.ctx.me); if (!voir) { if (l) { v.scene.remove(l); delete S.labs[k]; } return; }
    if (!l || l.pid !== pid) { if (l) v.scene.remove(l); l = S.labs[k] = v.label(nom(pid), { size: 0.42, color: couleur(pid) }); l.pid = pid; v.add(l); } l.position.set(o.x, 1.6, o.z);
  }
  function marteau(v) { var T = v.THREE, M = v.merger(), g = new T.Group(); M.add(v.geo.box, v.m4(0, 0.36, 0, 0.09, 0.72, 0.09), '#8A4B2F'); M.add(v.geo.box, v.m4(0, 0.78, 0, 0.34, 0.34, 0.62), '#FF4F5E'); M.add(v.geo.box, v.m4(0, 0.78, 0.31, 0.38, 0.38, 0.08), '#FFE14D'); M.add(v.geo.box, v.m4(0, 0.78, -0.31, 0.38, 0.38, 0.08), '#FFE14D'); g.add(M.mesh()); return g; }
  function etoile(v) {
    var T = v.THREE; if (!v.cacheEt) { var sh = new T.Shape(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5, r = i % 2 ? 0.17 : 0.38; sh[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } v.cacheEt = new T.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06); v.cacheEm = new T.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x6b4a00 }); }
    return new T.Mesh(v.cacheEt, v.cacheEm);
  }
  function onde(v, x, z, col) { var T = v.THREE, m = new T.Mesh(new T.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(col), transparent: true, opacity: 0.9, depthWrite: false })); m.position.set(x, 0.07, z); v.add(m); S.rings.push({ m: m, t: 0 }); }

  /* ------------------------------ à chaque message ------------------------------ */
  function ligne(html) { var f = $('.cc-feed'), d = document.createElement('div'); d.innerHTML = html; f.appendChild(d); while (f.children.length > 3) f.firstChild.remove(); setTimeout(function () { d.remove(); }, 3000); }
  function evenement(e, s) {
    var v = S.v, X = S.ctx, k = e[1], x = e[2], z = e[3], p = e[4], moi = !X.spectating && (p === X.me || p === moiOid(s)), frappe = S.mart[k === 'trouve' ? e[5] : p];
    if (/casse|vent|trouve/.test(k) && frappe) frappe.t = 1;
    if (k === 'casse') { var w = S.w, pr = w && w.P.props[e[5]]; if (v && pr) { var cs = OBJ[w.T[pr[0]][0]]; v.burst(x, 0.5, z, { color: [cs[0][7], cs[cs.length > 2 ? 2 : 0][7], '#FFFFFF'], count: 20, speed: 5, size: 0.18 }); } if (moi) { X.sfx('bad'); X.vibrate([40, 30, 40]); if (v) { v.shake(0.25); v.popText(x, 1.3, z, 'Raté ! −1', '#FF8A8A', { size: 0.9 }); } } else X.sfx('tap'); }
    else if (k === 'vent') { if (moi) X.sfx('whoosh'); }
    else if (k === 'trouve') {
      if (v) { v.burst(x, 0.7, z, { color: [couleur(p), '#FFE14D', '#FFFFFF'], count: 34, speed: 7, size: 0.18 }); v.popText(x, 1.7, z, 'Trouvé !', '#FFE14D'); }
      if (e[5]) ligne(X.avatar(e[5], 22) + '<b>a trouvé</b>' + X.avatar(p, 22));
      if (p === X.me && !X.spectating) { X.sfx('bad'); X.vibrate([90, 40, 120]); S.hud.big('Trouvé ! À toi de chercher', 1700, 'small'); } else if (e[5] === X.me && !X.spectating) { X.sfx('win'); X.vibrate([20, 30, 60]); S.hud.big('Trouvé ! +' + C().PTS.trouve, 1000, 'go'); } else X.sfx('ding');
    } else if (k === 'pouet' || k === 'atchoum') { if (v) { onde(v, x, z, k === 'pouet' ? '#FFE14D' : '#7CFFB2'); v.popText(x, 1.6, z, k === 'pouet' ? 'Pouet !' : 'Atchoum !', k === 'pouet' ? '#FFE14D' : '#7CFFB2'); } X.sfx(k === 'pouet' ? 'turn' : 'alert'); if (moi && k === 'atchoum') { X.vibrate(80); S.hud.note('Tu as éternué ! Fais « Pouet » pour l’éviter', 1900); } }
    else if (k === 'etoile') { if (v) v.burst(x, 0.6, z, { color: ['#FFD23F', '#FFFFFF'], count: 14, speed: 4, size: 0.12 }); if (moi) { X.sfx('fanfare'); if (v) v.popText(x, 1.5, z, '+' + C().PTS.etoile, '#FFD23F'); } }
    else if (k === 'deg') { if (v) v.dust(x, 0.3, z, { count: 7, color: '#FFFFFF' }); if (moi) X.sfx('draw'); }
    else if (k === 'gong') X.sfx('fanfare');
  }
  function tableau(s) { return s.S.slice().sort(function (a, b) { return a[1] - b[1]; }); }
  function objet(s) { var o = moiOid(s), n = ''; s.H.forEach(function (h) { if (h[0] === o) n = C().CARTES[s.map].t[h[1]][1]; }); return n; }
  function render(s, ctx) {
    if (!S) return; S.ctx = ctx; var pv = S.snap, neuf = !pv || pv.ph !== s.ph || pv.rd !== s.rd || (pv.me && s.me && pv.me.r !== s.me.r); S.snap = s;
    if (!pv || pv.rd !== s.rd) { S.ip.reset(); S.rad = null; S.cam = null; }
    if (S.v && (!S.w || S.w.rd !== s.rd)) piece(s);
    if (S.w && S.w.rd === s.rd) S.w.br = C().debits(s.br, S.w.P.props.length);
    var m = {}; s.H.forEach(function (h) { m[h[0]] = { x: h[2], z: h[3], a: h[4] }; }); s.K.forEach(function (k) { m[k[0]] = { x: k[1], z: k[2], a: k[3] }; }); S.ip.push(s.T, m);
    var der = s.ev.length ? s.ev[s.ev.length - 1][0] : 0; if (S.lastEv !== null) s.ev.forEach(function (e) { if (e[0] > S.lastEv) evenement(e, s); }); S.lastEv = der;
    var me = s.me && !ctx.spectating ? s.me : null, jeu = s.ph === 'cache' || s.ph === 'run';
    S.hud.timer(s.ph === 'inter' ? null : s.left); S.hud.scores(s.P.map(function (e) { return { pid: e[0], v: e[2] }; }));
    S.ctl.enable(jeu && !!me); if (me) {
      S.ctl.cooldown('un', me.c1); S.ctl.cooldown('deux', s.ph === 'run' ? me.c2 : 1);
      var b = me.r ? 'r' : 'c'; if (S.btn !== b) { S.btn = b; S.ctl.setLabel('un', me.r ? 'Frapper' : 'Copier'); S.ctl.setLabel('deux', me.r ? 'Radar' : 'Pouet'); }
      if (S.rad !== null && me.rad[0] > S.rad) { var q = CHAUD[me.rad[1]]; S.hud.big(q[0], 1100, 'small'); ctx.sfx(me.rad[1] > 1 ? 'ding' : 'tick'); if (S.v) { var o = S.ip.get(ctx.me); if (o) onde(S.v, o.x, o.z, q[1]); } } S.rad = me.rad[0];
    }
    var ro = $('.cc-role'), nb = $('.cc-nb'); ro.classList.toggle('hide', !jeu || !me); nb.classList.toggle('hide', s.ph !== 'run');
    if (me && jeu) { ro.classList.toggle('ch', !!me.r); var t1 = me.r ? 'Chercheur' : 'Tu es : ' + objet(s), t2 = me.r ? (s.ph === 'cache' ? 'Mémorise la pièce' : 'Frappe les faux objets') : s.ph === 'cache' ? 'Copie un objet et cache-toi' : me.at <= 6 ? 'Tu vas éternuer… Pouet !' : 'Ne bouge plus… ou fais Pouet'; if (ro._t !== t1 + t2) { ro._t = t1 + t2; ro.firstChild.textContent = t1; ro.lastChild.textContent = t2; } }
    var tn = s.nc + (s.nc > 1 ? ' cachés' : ' caché'); if (nb._t !== tn) { nb._t = tn; nb.textContent = tn; }
    if (!neuf) return;
    var ca = $('.cc-card'), it = $('.cc-inter'); ca.classList.toggle('hide', s.ph !== 'pres'); it.classList.toggle('hide', s.ph !== 'inter');
    if (s.ph === 'pres') { ca.children[0].textContent = 'Manche ' + s.rd + ' sur ' + s.N + ' · ' + C().CARTES[s.map].n; ca.children[1].textContent = me ? (me.r ? 'Tu cherches !' : 'Tu te caches !') : C().CARTES[s.map].n; ca.children[2].textContent = me ? (me.r ? 'Retiens bien où sont les objets' : 'Copie un objet et fonds-toi dans le décor') : C().CARTES[s.map].d; }
    if (s.ph === 'run' && (!pv || pv.ph !== 'run')) { S.hud.big(me && me.r ? 'Cherche !' : 'Chut…', 1100, 'go'); ctx.sfx('go'); }
    if (s.ph === 'inter') {
      ctx.sfx('ding'); it.firstChild.textContent = s.nc ? (s.nc > 1 ? s.nc + ' cachés ont tenu !' : nom(s.c[0][1]) + (nom(s.c[0][1]) === 'Toi' ? ', tu as tenu !' : ' a tenu !')) : 'Tout le monde est trouvé !'; it.children[1].textContent = 'Après la manche ' + s.rd + ' sur ' + s.N;
      it.lastChild.innerHTML = tableau(s).map(function (e) { return '<div class="p3-row' + (e[0] === ctx.me ? ' me' : '') + '"><span class="k">' + (e[1] + 1) + '</span>' + ctx.avatar(e[0], 28) + '<span class="n">' + esc(nom(e[0])) + ' <em>+' + e[3] + ' cette manche</em></span><b>' + e[2] + '</b></div>'; }).join('');
    }
    if (s.ph === 'fin') {
      var L = tableau(s); S.top = L.length ? L[0][0] : null; S.hud.end(L.length > 1 && L[1][1] === L[0][1] ? 'Égalité en tête !' : S.top ? (S.top === ctx.me && !ctx.spectating ? 'Tu gagnes !' : nom(S.top) + ' gagne !') : 'Terminé', L.map(function (e) { return { pid: e[0], v: e[2], sub: e[4] + (e[4] > 1 ? ' trouvés' : ' trouvé') }; }));
      ctx.sfx('fanfare'); if (S.v) S.v.confetti(0, 3, 0, { count: 60 });
    }
  }
  function unmount() { if (!S) return; if (S.w && S.v) libere(S.w); if (S.h) S.h.dispose(); S.ctl.dispose(); S.hud.dispose(); S.el.innerHTML = ''; S = null; }

  global.CachetteView = { mount: mount, render: render, unmount: unmount, OBJ: OBJ };
})(typeof window !== 'undefined' ? window : globalThis);
