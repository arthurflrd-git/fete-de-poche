/* Mille Portes — illustrations (SVG en ligne, aucune image externe).
 * PortesArt.defs()      → <svg> caché contenant motifs de sol, dégradés et lumières (à insérer une fois)
 * PortesArt.tile(id, doors, kinds, opts) → tuile illustrée vue de dessus (viewBox 100×100)
 *   kinds[d] : open | unexplored | locked | wall | seal | entry | plain
 * PortesArt.res(nom)    → icône pleine de ressource (steps, keys, gems, gold, dice, shards)
 * PortesArt.glyph(nom)  → pictogramme au trait (24×24)
 */
var PortesArt = (function () {
  'use strict';

  /* ---------- pictogrammes au trait ---------- */
  var G = {
    door: '<path d="M6 21V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16M4 21h16"/><circle cx="15" cy="13" r="1"/>',
    seal: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/>',
    bed: '<path d="M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
    candle: '<path d="M9 21h6M10 21V11h4v10M12 11V9"/><path d="M12 3c1.5 2 1.5 3.5 0 5-1.5-1.5-1.5-3 0-5z"/>',
    crown: '<path d="M4 18h16M5 18 4 8l5 4 3-6 3 6 5-4-1 10"/>',
    star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
    bath: '<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    arrows: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
    corner: '<path d="M6 21V10a4 4 0 0 1 4-4h11M17 2l4 4-4 4"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5 13 13l-4.5 2.5L11 11z"/>',
    frame: '<rect x="4" y="3" width="16" height="18" rx="1"/><rect x="7" y="6" width="10" height="12"/><circle cx="12" cy="10.5" r="2"/><path d="M9 17c.5-2 1.5-3 3-3s2.5 1 3 3"/>',
    stairs: '<path d="M3 21h4v-4h4v-4h4V9h4V5h2"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    circle: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    leaf: '<path d="M5 19C5 10 10 5 20 4c-1 10-6 15-15 15zM5 19l8-8"/>',
    sprout: '<path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5zM6 21h12"/>',
    tree: '<circle cx="12" cy="9" r="6"/><path d="M12 15v6M9 21h6M10 11l2 2 2-3"/>',
    grid: '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    fish: '<path d="M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2z"/><circle cx="8" cy="11" r=".8"/>',
    maze: '<rect x="3" y="3" width="18" height="18"/><path d="M7 3v10h6M17 7v14M11 17H7M13 7h-2v4"/>',
    hex: '<path d="M12 3l7 4v10l-7 4-7-4V7z"/><path d="M12 8l3.5 2v4L12 16l-3.5-2v-4z"/>',
    basket: '<path d="M3 10h18l-2 10H5zM7 10l3-6M17 10l-3-6M9 14v3M12 14v3M15 14v3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/>',
    gem: '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l3 16 3-16"/>',
    chest: '<rect x="3" y="9" width="18" height="11" rx="1"/><path d="M3 9a9 5 0 0 1 18 0M3 13h18"/><rect x="10.5" y="12" width="3" height="3"/>',
    coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><path d="M12 9v6"/>',
    cup: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M3 21h16M9 3c-1 1.5 1 2.5 0 4M13 3c-1 1.5 1 2.5 0 4"/>',
    book: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
    telescope: '<path d="M3 13l14-7 2 4-14 7zM10 14l-3 7M12 13l3 8M19 5l2 4"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.5"/>',
    lever: '<path d="M4 20h16M12 20v-4M12 16 7 5"/><circle cx="7" cy="5" r="2"/>',
    question: '<path d="M8.5 8.5a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3v1"/><circle cx="12" cy="19" r=".8"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    compassdraw: '<circle cx="12" cy="4" r="1.5"/><path d="M11 5.5 6 21M13 5.5 18 21M8 15h8"/>',
    mirror: '<ellipse cx="12" cy="10" rx="6" ry="7"/><path d="M12 17v4M8 21h8M9 7l2-2M9 10l4-4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    scroll: '<path d="M6 4h11a2 2 0 0 1 2 2v12M6 4a2 2 0 0 0-2 2v1h4V6a2 2 0 0 0-2-2zM8 7v12a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1H10v1a2 2 0 0 1-2 2M11 9h5M11 12h5"/>',
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4M12 3v2"/>',
    key: '<circle cx="7.5" cy="12" r="4"/><path d="M11.5 12H21M17 12v3M20 12v2"/>',
    barrel: '<ellipse cx="12" cy="5" rx="6" ry="2"/><path d="M6 5c-1.5 5-1.5 9 0 14M18 5c1.5 5 1.5 9 0 14"/><ellipse cx="12" cy="19" rx="6" ry="2"/><path d="M5.2 10h13.6M5.2 14h13.6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M12 7v10M8 11h8"/>',
    coat: '<path d="M9 3l3 3 3-3 5 3-2 5-2-1v11H8V10l-2 1-2-5zM12 6v15"/>',
    box: '<path d="M3 8l9-5 9 5v9l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v9"/>',
    crack: '<rect x="3" y="3" width="18" height="18"/><path d="M8 3l3 6-4 4 5 4-2 4M11 9l6 1M12 17l5-1"/>',
    wave: '<path d="M2 9c3-3 5 3 8 0s5 3 8 0 3-1 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3-1 4 0"/>',
    snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/>',
    hand: '<path d="M7 12V5a1.5 1.5 0 0 1 3 0v6M10 10V3.5a1.5 1.5 0 0 1 3 0V11M13 10V4.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7c-3 0-5-2-7-5l-2-3a1.5 1.5 0 0 1 2.5-1.7L7 14"/>',
    spiral: '<path d="M12 12a1 1 0 1 1 1 1 3 3 0 1 1-3-3 5 5 0 1 1-1 9.8A7 7 0 1 1 19 12"/>',
    cloud: '<path d="M6 18a4 4 0 0 1 0-8 6 6 0 0 1 11.6-1.5A4.5 4.5 0 0 1 17.5 18z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    shovel: '<path d="M14 10 20 4M18 2l4 4M14 10l-2-2-6 6a3 3 0 0 0 4 4l6-6z"/>',
    lamp: '<path d="M9 21h6M12 21v-3M7 18h10l-1-8H8z"/><path d="M12 3c1.6 2 1.6 3.5 0 5-1.6-1.5-1.6-3 0-5z"/>',
    hammer: '<path d="M14 6l4 4M3 21l9-9M10 4h6l4 4-3 3-5-5h-2z"/>',
    boot: '<path d="M7 3h6v9l6 3a2 2 0 0 1 1 2v2H5V3zM5 19h15"/>',
    foot: '<path d="M8 3c2 0 3 2.5 3 5.5S10 13 8 13s-3-1.5-3-4.5S6 3 8 3zM16 9c2 0 3 2.5 3 5.5s-1 4.5-3 4.5-3-1.5-3-4.5S14 9 16 9z"/><path d="M6 15.5h4v1.5a2 2 0 0 1-4 0zM14 21h4"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/>',
    arch: '<path d="M6 20V10a6 6 0 0 1 12 0v10z"/>',
    pin: '<path d="M12 21s-6-6.2-6-11a6 6 0 0 1 12 0c0 4.8-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    sheet: '<path d="M4 15l8-8 8 8"/>',
    journal: '<path d="M6 3h12v18H6z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    moonbed: '<path d="M3 18V9M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><path d="M16 3.5a3 3 0 1 0 3.5 3.5 2.4 2.4 0 0 1-3.5-3.5z"/>'
  };
  function glyph(name, cls, extra) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + (G[name] || G.question) + '</svg>';
  }

  /* ---------- icônes pleines de ressources ---------- */
  var RES = {
    steps: '<path d="M8.2 2.5c2.3 0 3.4 2.8 3.4 6s-1.2 5-3.4 5-3.3-1.7-3.3-5 1-6 3.3-6z" fill="#e9dcb8"/><path d="M5.6 15h5v1.8a2.5 2.5 0 0 1-5 0z" fill="#e9dcb8"/><path d="M16 7.5c2.3 0 3.3 2.8 3.3 6s-1.1 5-3.3 5-3.4-1.7-3.4-5 1.1-6 3.4-6z" fill="#cdbb8c"/><path d="M13.4 20h5v.6a2.5 2.5 0 0 1-5 0z" fill="#cdbb8c"/>',
    keys: '<circle cx="7.5" cy="12" r="4.6" fill="none" stroke="#f0d08a" stroke-width="2.6"/><path d="M11.8 12H21.5M17.5 12v3.6M20.6 12v2.6" stroke="#f0d08a" stroke-width="2.6" stroke-linecap="round"/><circle cx="7.5" cy="12" r="1.4" fill="#f0d08a"/>',
    gems: '<path d="M6 4h12l3.5 5L12 21 2.5 9z" fill="#9a6ad1"/><path d="M2.5 9h19L12 21z" fill="#7d4fb8"/><path d="M6 4l3 5h6l3-5z" fill="#c9a6f2"/><path d="M9 9l3 12 3-12" fill="none" stroke="#e7d6ff" stroke-width=".8" opacity=".7"/>',
    gold: '<circle cx="12" cy="12" r="9.5" fill="#b8862e"/><circle cx="12" cy="12" r="8" fill="#f0c55a"/><circle cx="12" cy="12" r="5.6" fill="none" stroke="#b8862e" stroke-width="1.2"/><path d="M12 8.5v7M10 10.3c.6-1 3.4-1 3.7.3.4 1.6-3.7 1.4-3.6 3 .2 1.4 3.1 1.3 3.8.3" fill="none" stroke="#8a6220" stroke-width="1.3" stroke-linecap="round"/><path d="M7 7.5a6.5 6.5 0 0 1 4-2.4" stroke="#fff3c9" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4" fill="#efe4c8"/><rect x="3" y="15" width="18" height="6" rx="3" fill="#d4c59e"/><circle cx="8" cy="8" r="1.7" fill="#2a2218"/><circle cx="16" cy="16" r="1.7" fill="#2a2218"/><circle cx="16" cy="8" r="1.7" fill="#2a2218"/><circle cx="8" cy="16" r="1.7" fill="#2a2218"/><circle cx="12" cy="12" r="1.7" fill="#9b2d2d"/>',
    shards: '<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#9fc3ff"/><path d="M12 2l3 7-3 3-3-3z" fill="#d8e7ff"/>'
  };
  function res(name, cls) {
    return '<svg class="ri ri-' + name + ' ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (RES[name] || '') + '</svg>';
  }

  /* ---------- primitives ---------- */
  function n(v) { return Math.round(v * 10) / 10; }
  function rc(x, y, w, h, f, ex) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" fill="' + f + '"' + (ex || '') + '/>'; }
  function ci(x, y, r, f, ex) { return '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '" fill="' + f + '"' + (ex || '') + '/>'; }
  function el(x, y, rx, ry, f, ex) { return '<ellipse cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(rx) + '" ry="' + n(ry) + '" fill="' + f + '"' + (ex || '') + '/>'; }
  function pa(d, f, ex) { return '<path d="' + d + '" fill="' + (f || 'none') + '"' + (ex || '') + '/>'; }
  function sk(c, w) { return ' stroke="' + c + '" stroke-width="' + w + '"'; }
  function g(inner, tr) { return '<g' + (tr ? ' transform="' + tr + '"' : '') + '>' + inner + '</g>'; }

  var WOOD = '#6e4526', WOOD2 = '#8d5c33', WOODD = '#3d2513', BR = '#c9a45c', BR2 = '#f0d08a', IRON = '#3d4049', LIN = '#ece3cf', DK = 'rgba(10,8,20,.35)';

  function shadow(x, y, w, h, rr) { return rc(x + 1.6, y + 2.2, w, h, 'rgba(0,0,0,.33)', rr ? ' rx="' + rr + '"' : ''); }
  function glow(x, y, r) { return ci(x, y, r, 'url(#mp-glow)'); }
  function candle(x, y) { return glow(x, y, 9) + ci(x, y, 1.9, '#f6ecd0') + ci(x, y, .9, '#ffcf5a'); }
  function bed(x, y, w, h, blanket, fold) {
    return shadow(x, y, w, h, 2) + rc(x, y, w, h, WOOD, ' rx="2"') + rc(x - 1, y - 1, w + 2, 5, WOODD, ' rx="1.5"') +
      rc(x + 2, y + 4, w - 4, h - 6, LIN, ' rx="1.5"') +
      rc(x + 3.5, y + 5.5, (w - 9) / 2, 6, '#fffaf0', ' rx="2.6"') + rc(x + 5.5 + (w - 9) / 2, y + 5.5, (w - 9) / 2, 6, '#fffaf0', ' rx="2.6"') +
      rc(x + 2, y + h * 0.42, w - 4, h * 0.58 - 2, blanket, ' rx="1.5"') + rc(x + 2, y + h * 0.42, w - 4, 3.2, fold || 'rgba(255,255,255,.3)') +
      pa('M' + n(x + 4) + ' ' + n(y + h * 0.7) + 'q' + n(w / 4) + ' 3 ' + n(w / 2 - 4) + ' 0t' + n(w / 2 - 4) + ' 0', '', sk('rgba(0,0,0,.18)', .8));
  }
  function rug(x, y, w, h, c1, c2) { return rc(x, y, w, h, c1, ' rx="2"') + rc(x + 2.5, y + 2.5, w - 5, h - 5, 'none', ' rx="1.5"' + sk(c2, 1.1) + ' stroke-dasharray="2 1.4"'); }
  function rugO(x, y, rx, ry, c1, c2) { return el(x, y, rx, ry, c1) + el(x, y, rx - 3, ry - 3, 'none', sk(c2, 1.1) + ' stroke-dasharray="2 1.4"'); }
  function table(x, y, r) { return ci(x + 1.4, y + 2, r, 'rgba(0,0,0,.33)') + ci(x, y, r, WOOD2) + ci(x, y, r - 1.6, '#9c6a3c') + pa('M' + n(x - r * .55) + ' ' + n(y - r * .5) + 'a' + n(r * .75) + ' ' + n(r * .75) + ' 0 0 1 ' + n(r * .8) + ' ' + n(-r * .3), '', sk('rgba(255,235,200,.35)', 1)); }
  function chair(x, y, rot) { return g(rc(-3.2, -3.2, 6.4, 6.4, WOOD2, ' rx="1.2"') + rc(-3.6, -4.6, 7.2, 2, WOODD, ' rx=".8"'), 'translate(' + n(x) + ' ' + n(y) + ') rotate(' + (rot || 0) + ')'); }
  function crate(x, y, s) { return shadow(x, y, s, s) + rc(x, y, s, s, '#8a6538') + rc(x + 1, y + 1, s - 2, s - 2, 'none', sk('#5a3f1f', 1)) + pa('M' + n(x + 1.5) + ' ' + n(y + 1.5) + 'L' + n(x + s - 1.5) + ' ' + n(y + s - 1.5) + 'M' + n(x + s - 1.5) + ' ' + n(y + 1.5) + 'L' + n(x + 1.5) + ' ' + n(y + s - 1.5), '', sk('#5a3f1f', 1.4)); }
  function barrel(x, y, r) { return ci(x + 1.3, y + 1.8, r, 'rgba(0,0,0,.33)') + ci(x, y, r, '#7a4e2a') + ci(x, y, r * .78, 'none', sk('#3a2a1e', 1.2)) + ci(x, y, r * .42, '#5e3b1f') + ci(x - r * .35, y - r * .35, r * .18, 'rgba(255,230,190,.25)'); }
  var SPINES = ['#8b2e2e', '#2e5a8b', '#3f7a3a', '#b8924a', '#5a3a7a', '#a0522d', '#2f6f6f'];
  function shelf(x, y, w, h, seed) {
    var s = shadow(x, y, w, h) + rc(x, y, w, h, WOODD), k = seed || 0, vert = h > w;
    var len = vert ? h : w;
    for (var i = 1.2; i < len - 1.4; i += 2.6) {
      var c = SPINES[(k++ * 3 + Math.floor(i)) % SPINES.length];
      s += vert ? rc(x + 1, y + i, w - 2, 2, c) : rc(x + i, y + 1, 2, h - 2, c);
    }
    return s;
  }
  function plant(x, y, r, c) {
    c = c || '#3f8a46';
    return ci(x + 1, y + 1.6, r, 'rgba(0,0,0,.3)') + ci(x, y, r * .62, '#9a5b33') +
      ci(x - r * .35, y - r * .2, r * .55, c) + ci(x + r * .4, y - r * .15, r * .5, c) + ci(x, y + r * .35, r * .5, c) + ci(x - r * .1, y - r * .4, r * .4, '#5fae5a');
  }
  function bush(x, y, r) { return ci(x + 1, y + 1.5, r, 'rgba(0,0,0,.28)') + ci(x, y, r, '#2c6a35') + ci(x - r * .3, y - r * .3, r * .55, '#3f8a46') + ci(x + r * .35, y + r * .1, r * .3, '#4f9c52'); }
  function flowers(x, y, c) { return ci(x, y, 1.3, c) + ci(x + 3, y + 1.5, 1.1, c) + ci(x + 1.2, y + 3.2, 1.2, c) + ci(x + 1.5, y + 1.6, .6, '#ffe48a'); }
  function jar(x, y, c) { return rc(x, y, 4, 5, c, ' rx="1"') + rc(x + .6, y - 1, 2.8, 1.4, '#e9dcb8'); }
  function gemS(x, y, s, c) { return pa('M' + n(x) + ' ' + n(y - s) + 'l' + n(s) + ' ' + n(s * .8) + 'l' + n(-s) + ' ' + n(s * 1.2) + 'l' + n(-s) + ' ' + n(-s * 1.2) + 'z', c || '#b892ec', sk('#f2e6ff', .5)); }
  function coinS(x, y, r) { return ci(x, y, r, '#d9a640') + ci(x, y, r * .65, 'none', sk('#8a6220', .6)); }
  function clockS(x, y, r) { return ci(x + 1, y + 1.4, r, 'rgba(0,0,0,.3)') + ci(x, y, r, WOODD) + ci(x, y, r - 1.3, '#efe4c8') + pa('M' + n(x) + ' ' + n(y) + 'v' + n(-r * .6) + 'M' + n(x) + ' ' + n(y) + 'l' + n(r * .45) + ' ' + n(r * .2), '', sk('#2a2218', .9)); }
  function bellS(x, y, r, c) { return pa('M' + n(x - r) + ' ' + n(y + r) + 'q0 ' + n(-r * 2) + ' ' + n(r) + ' ' + n(-r * 2) + 'q' + n(r) + ' 0 ' + n(r) + ' ' + n(r * 2) + 'z', c, sk('#5a4520', .7)) + ci(x, y + r * 1.1, r * .3, '#5a4520'); }
  function lockS(x, y, s, c) { return pa('M' + n(x - s * .55) + ' ' + n(y) + 'v' + n(-s * .4) + 'a' + n(s * .55) + ' ' + n(s * .55) + ' 0 0 1 ' + n(s * 1.1) + ' 0v' + n(s * .4), '', sk('#2a2a30', s * .28)) + rc(x - s * .8, y - s * .05, s * 1.6, s * 1.2, c || '#c9473f', ' rx="' + n(s * .2) + '"' + sk('#2a1210', s * .12)) + ci(x, y + s * .5, s * .2, '#1b0d0b'); }

  /* ---------- scènes (mur arrière libre au nord) ---------- */
  var S = {};
  S.chambre_amis = function () { return rug(20, 32, 60, 44, '#25407a', '#7aa0e8') + bed(31, 9, 38, 46, '#3f63b0') + rc(11, 10, 12, 11, WOOD2, ' rx="1"') + candle(17, 15.5) + chair(80, 75, 30); };
  S.alcove = function () { return pa('M20 8h60v18a30 26 0 0 1-60 0z', '#5a2a4a') + pa('M25 8h50v15a25 21 0 0 1-50 0z', '#7a3a62') + rugO(50, 32, 18, 9, '#3a1d33', '#c98ab5') + rc(44, 22, 12, 7, '#d8b5c8', ' rx="3"') + candle(50, 52) + rc(46.5, 54, 7, 3, WOOD2) + plant(80, 80, 7); };
  S.dortoir = function () { return bed(10, 9, 22, 34, '#4a6fb5') + bed(39, 9, 22, 34, '#5a7ab0') + bed(68, 9, 22, 34, '#4a6fb5') + rc(14, 70, 30, 14, '#efe4c8', ' rx="1"') + pa('M17 74h20M17 77h14M17 80h18', '', sk('#7a6a50', .8)); };
  S.suite = function () { return rug(14, 28, 72, 54, '#4a1a3a', '#e0a8c8') + bed(28, 9, 44, 50, '#8a2a5a', 'rgba(255,200,230,.35)') + ci(28, 9, 2.5, BR) + ci(72, 9, 2.5, BR) + ci(28, 58, 2.5, BR) + ci(72, 58, 2.5, BR) + pa('M28 9Q50 20 72 9M28 58Q50 47 72 58', '', sk('rgba(200,90,150,.55)', 2)) + candle(15, 15) + candle(85, 15); };
  S.nursery = function () { return rug(18, 30, 64, 46, '#2f5a8a', '#f0d08a') + bed(10, 9, 22, 32, '#e07a5a') + pa('M55 50q8-10 16 0M57 50l2-8h9l2 8', '', sk('#8a4a2a', 2)) + ci(63, 40, 4, '#c96a3a') + rc(30, 64, 6, 6, '#d9574d') + rc(37, 66, 6, 6, '#4f7fd1') + rc(33, 58, 6, 6, '#f0c55a') + ci(78, 22, 4, '#6fbf86') + ci(78, 22, 1.5, '#fff'); };
  S.bains = function () { return el(51, 31, 20, 13, 'rgba(0,0,0,.3)') + el(50, 29, 20, 13, '#f4f1ea', sk('#b9b2a2', 1.2)) + el(50, 30, 16, 9.5, '#7fb6d6') + el(46, 28, 6, 3, 'rgba(255,255,255,.45)') + ci(32, 22, 1.4, BR) + ci(36, 20, 1.4, BR) + rugO(50, 66, 16, 8, '#e9dfc6', '#7fb6d6') + pa('M44 12q2-3 0-6M52 12q2-3 0-6M60 12q2-3 0-6', '', sk('rgba(255,255,255,.4)', 1.2)) + plant(84, 84, 6); };
  S.chambre_hiver = function () { return pa('M7 25L50 14 93 25M7 50L93 50M7 75L50 86 93 75', '', sk('rgba(50,30,15,.55)', 3)) + bed(36, 10, 28, 36, '#6a8ac0') + rc(14, 60, 20, 14, '#5a4a3a') + ci(70, 66, 7, '#9fb8d8', sk('#e9f2ff', 1)) + pa('M66 63l8 6M74 63l-8 6', '', sk('#e9f2ff', .9)); };
  S.lit_clos = function () { return shadow(18, 8, 64, 40) + rc(18, 8, 64, 40, '#5a3218', ' rx="2"') + rc(22, 12, 56, 30, '#2a1a10') + rc(24, 14, 52, 26, '#3f63b0', ' rx="1.5"') + rc(24, 14, 52, 7, LIN) + pa('M22 12l12 30M78 12l-12 30', '', sk('#8a5a32', 2)) + pa('M30 48h40', '', sk(BR, 1.6)) + rugO(50, 70, 20, 10, '#25407a', '#7aa0e8') + candle(84, 84); };

  function runner(doors, c1, c2) {
    var s = '', w = 18;
    var parts = [[41, 7, w, 43], [50, 41, 43, w], [41, 50, w, 43], [7, 41, 43, w]];
    for (var d = 0; d < 4; d++) if (doors[d]) { var p = parts[d]; s += rc(p[0], p[1], d % 2 ? p[2] : w, d % 2 ? w : p[3], c1); }
    s += rc(41, 41, w, w, c1);
    for (d = 0; d < 4; d++) if (doors[d]) { var q = parts[d]; s += rc(q[0] + 2, q[1] + 2, (d % 2 ? q[2] : w) - 4, (d % 2 ? w : q[3]) - 4, 'none', sk(c2, .9)); }
    return s + ci(50, 50, 6.5, c2) + ci(50, 50, 4, c1) + ci(50, 50, 1.6, c2);
  }
  function cornerDeco(doors) {
    return plant(16, 16, 5.5) + rc(76, 77, 11, 11, WOOD2, ' rx="1"') + candle(81.5, 82.5);
  }
  S.couloir = function (o) { return runner(o.doors, '#8a2a26', '#e0b070') + cornerDeco(o.doors) + rc(78, 12, 10, 4, WOODD); };
  S.coude = function (o) { return runner(o.doors, '#7a2a40', '#e0b070') + plant(84, 84, 6) + plant(16, 84, 5) ; };
  S.carrefour = function (o) { return runner(o.doors, '#5a2a1a', '#e0b070') + pa('M50 22v-8M50 78v8M22 50h-8M78 50h8', '', sk(BR, 1.3)) + plant(16, 16, 5.5) + plant(84, 16, 5.5) + plant(16, 84, 5.5) + plant(84, 84, 5.5); };
  S.vestibule = function (o) { return runner(o.doors, '#2f4a6a', '#d0b27a') + rc(13, 10, 3, 3, BR) + rc(21, 10, 3, 3, BR) + rc(76, 10, 3, 3, BR) + rc(84, 10, 3, 3, BR) + rc(76, 76, 12, 8, WOOD2, ' rx="1"') + pa('M14 80l6-6', '', sk('#5a3a22', 2)); };
  S.galerie = function (o) {
    var fr = function (x, y, w, h, c) { return shadow(x, y, w, h) + rc(x, y, w, h, BR) + rc(x + 1.5, y + 1.5, w - 3, h - 3, c); };
    return runner(o.doors, '#6a2a2a', '#e0b070') + fr(12, 9, 14, 9, '#3a5a7a') + fr(74, 9, 14, 9, '#7a4a3a') + fr(9, 74, 9, 13, '#4a6a4a') + fr(82, 74, 9, 13, '#6a4a7a') + ci(19, 13.5, 2, '#e9c9a0') + ci(81, 13.5, 2, '#e9c9a0');
  };
  S.escalier = function (o) {
    var s = '';
    for (var i = 0; i < 8; i++) s += rc(20, 10 + i * 10, 60, 10, i % 2 ? '#8a8070' : '#9a8f7c') + rc(20, 10 + i * 10, 60, 2, 'rgba(0,0,0,.25)');
    return s + rc(17, 8, 4, 84, WOODD) + rc(79, 8, 4, 84, WOODD) + rc(32, 8, 36, 84, 'rgba(138,42,38,.55)') + pa('M50 30l-6 8h12zM50 70l-6-8h12z', 'rgba(240,208,138,.7)');
  };
  S.passage = function (o) { return runner(o.doors, '#3a2a4a', '#c9a45c') + g(shelf(0, 0, 26, 7, 2), 'translate(14 18) rotate(-28)') + shelf(70, 10, 20, 6, 4) + pa('M16 28q6 4 12 2', '', sk(BR2, 1) + ' stroke-dasharray="2 2"') + ci(80, 84, 3, BR2) + pa('M80 84h6', '', sk(BR2, 1.5)); };
  S.rotonde = function () { return ci(50, 50, 38, '#cfc2a2') + ci(50, 50, 38, 'url(#mp-f-fixe)', ' opacity=".5"') + ci(50, 50, 30, 'none', sk(BR, 1.4)) + pa('M50 12v76M12 50h76M23 23l54 54M77 23L23 77', '', sk('rgba(125,100,49,.45)', .9)) + ci(50, 50, 9, '#2a2a4a', sk(BR, 1.4)) + glow(50, 50, 16) + gemS(50, 51, 4.5, '#b892ec') + ci(15, 15, 3, BR) + ci(85, 15, 3, BR) + ci(15, 85, 3, BR) + ci(85, 85, 3, BR); };

  S.serre = function () { return rc(7, 7, 86, 86, 'url(#mp-glass)') + rc(12, 10, 76, 12, '#5a3a22', ' rx="1"') + plant(20, 16, 6, '#2f8a56') + plant(38, 16, 6, '#3f9a5a') + plant(62, 16, 6, '#2f8a56') + plant(80, 16, 6, '#4aa060') + bush(20, 78, 9) + bush(80, 80, 8) + gemS(50, 72, 3.8, '#9fe0b0') + glow(50, 72, 8); };
  S.potager = function () { var s = ''; for (var i = 0; i < 4; i++) { s += rc(14 + i * 19, 12, 14, 52, '#5a3a22', ' rx="2"'); for (var j = 0; j < 5; j++) s += ci(21 + i * 19, 18 + j * 10, 2.6, j % 2 ? '#5fae5a' : '#4f9c52') + (j % 2 && i % 2 ? ci(21 + i * 19, 18 + j * 10, 1, '#d9574d') : ''); } return s + rc(70, 74, 14, 10, '#9a8f7c', ' rx="1"') + pa('M72 74l-6-6', '', sk(WOOD, 2)); };
  S.verger = function () { return pa('M50 7v86', '', sk('#9a8a6a', 10)) + bush(24, 24, 11) + bush(76, 24, 11) + bush(24, 72, 11) + bush(76, 72, 11) + ci(20, 20, 1.8, '#e0c040') + ci(28, 27, 1.8, '#e0c040') + ci(73, 21, 1.8, '#e0c040') + ci(79, 76, 1.8, '#e0c040') + ci(26, 69, 1.8, '#e0c040') + gemS(50, 50, 3.6); };
  S.cour = function () { return rc(7, 7, 86, 86, 'url(#mp-pavers)') + ci(50, 50, 10, '#7a7466', sk('#5a5448', 1.4)) + ci(50, 50, 6, '#3a6a8a') + bush(16, 16, 6) + bush(84, 84, 6) + ci(30, 75, 3, '#4f8a4a', ' opacity=".7"') + ci(72, 28, 2.5, '#4f8a4a', ' opacity=".7"'); };
  S.bassin = function () { return el(51, 46, 34, 26, 'rgba(0,0,0,.3)') + el(50, 44, 34, 26, '#8a8070') + el(50, 44, 30, 22, 'url(#mp-water)') + g(pa('M-5 0q5-4 10 0q-5 4-10 0zM5 0l4-3v6z', '#f08a3a'), 'translate(40 40) rotate(20)') + g(pa('M-5 0q5-4 10 0q-5 4-10 0zM5 0l4-3v6z', '#f0c55a'), 'translate(60 50) rotate(200)') + el(36, 54, 4, 2.5, '#3f8a46') + ci(64, 34, 3, '#3f8a46') + ci(64, 34, 1.2, '#f0a0c0') + coinS(55, 40, 1.6); };
  S.jardin_hiver = function () { return rc(7, 7, 86, 86, 'url(#mp-glass)') + rc(7, 7, 86, 86, 'rgba(200,230,255,.18)') + pa('M30 40l5-12 5 12-5 8zM60 30l4-10 4 10-4 7zM55 68l5-12 5 12-5 8zM24 70l3-8 3 8-3 5z', '#bfe6ff', sk('#ffffff', .6)) + glow(50, 50, 20) + bush(84, 16, 6) + bush(16, 16, 6); };
  S.buis = function () { return rc(7, 7, 86, 86, '#c9b98a') + pa('M14 14h72v72H14zM24 24h52v20M24 34v42h40M76 54v22M34 44h32v22H44', '', sk('#2c6a35', 7.5) + ' stroke-linecap="square"') + pa('M14 14h72v72H14zM24 24h52v20M24 34v42h40M76 54v22M34 44h32v22H44', '', sk('#3f8a46', 4) + ' stroke-linecap="square"') + rc(46, 52, 8, 8, '#efe4c8', ' rx="2"') + ci(48.5, 54.5, .8, '#2a2218') + ci(51.5, 57.5, .8, '#2a2218'); };
  S.rucher = function () { var hive = function (x, y) { return shadow(x - 6, y - 6, 12, 12, 2) + rc(x - 6, y - 6, 12, 12, '#e0b050', ' rx="2"') + pa('M' + (x - 6) + ' ' + (y - 2) + 'h12M' + (x - 6) + ' ' + (y + 2) + 'h12', '', sk('#9a6a20', 1)) + ci(x, y + 4, 1.2, '#3a2a10'); }; return hive(24, 22) + hive(50, 20) + hive(76, 22) + flowers(20, 64, '#e07ab0') + flowers(70, 70, '#f0d050') + flowers(44, 76, '#b07ae0') + ci(60, 50, 1.2, '#f0c040') + ci(36, 44, 1.2, '#f0c040') + coinS(80, 82, 2.2); };

  function counter(c, y, w) { y = y || 9; w = w || 80; return shadow(10, y, w, 12) + rc(10, y, w, 12, WOOD, ' rx="1.5"') + rc(10, y, w, 3, WOOD2) + rc(10, y + 10, w, 2.5, c || BR, ' opacity=".6"'); }
  S.epicerie = function () { return counter('#d9b43a') + jar(14, 11, '#d9574d') + jar(21, 11, '#e0b050') + jar(28, 11, '#6fbf86') + jar(66, 11, '#9a6ad1') + jar(73, 11, '#d98a3a') + jar(80, 11, '#4f7fd1') + rc(43, 12, 14, 6, '#efe4c8') + crate(12, 72, 14) + barrel(80, 78, 7) + ci(19, 79, 2.4, '#d9574d') + ci(16, 76, 2.2, '#e07a3a'); };
  S.quincaillerie = function () { return counter('#8a8f9a') + rc(12, 24, 4, 50, IRON) + pa('M20 30l8 8M20 44h10M20 56l6-6M22 66h8', '', sk('#9aa0ab', 2)) + ci(80, 34, 5, 'none', sk('#c08a3a', 2.4)) + ci(80, 34, 2, 'none', sk('#c08a3a', 1.6)) + pa('M74 60l12 12M86 60l-12 12', '', sk('#9aa0ab', 2.2)) + crate(40, 70, 14) + lockS(50, 13, 4, '#c9a45c'); };
  S.bijouterie = function () { return counter('#9a6ad1') + rc(30, 11, 40, 7, 'rgba(200,230,255,.35)', sk('#e9f2ff', .6)) + gemS(36, 15, 2.6, '#b892ec') + gemS(46, 15, 2.6, '#6fd1c1') + gemS(56, 15, 2.6, '#e05a7a') + gemS(64, 15, 2.6, '#f0d08a') + rugO(50, 56, 22, 14, '#3a1d4a', '#c9a6f2') + pa('M44 54h12M50 48v12M44 54l-3 6h6zM56 54l-3 6h6z', '', sk(BR, 1.2)) + chair(50, 72, 0); };
  S.brocante = function () { return crate(12, 10, 14) + crate(28, 12, 11) + barrel(78, 18, 7) + rc(56, 10, 14, 6, '#7a3a62', ' rx="1"') + clockS(22, 50, 6) + ci(80, 50, 6, '#5a6a7a', sk(BR, 1)) + rc(40, 68, 20, 12, '#5a3a22', ' rx="1"') + pa('M42 72h16M42 76h10', '', sk(BR2, .8)) + rc(70, 72, 10, 14, '#6a8ab0', ' rx="2"') + pa('M18 76l10 6', '', sk('#c9a45c', 2)); };
  S.banque = function () { return shadow(28, 8, 44, 20) + rc(28, 8, 44, 20, '#4a4e58', ' rx="2"') + ci(50, 18, 7.5, '#6a707c', sk(BR, 1.4)) + pa('M50 12v12M44 18h12M45.5 13.5l9 9M54.5 13.5l-9 9', '', sk('#c9a45c', 1)) + ci(50, 18, 2.2, BR2) + counter('#d9b43a', 62) + coinS(30, 46, 2.6) + coinS(34, 48, 2.6) + coinS(32, 44, 2.6) + coinS(68, 46, 2.6); };
  S.cartographe = function () { return shelf(10, 9, 30, 6, 1) + shelf(60, 9, 30, 6, 5) + shadow(26, 32, 48, 34) + rc(26, 32, 48, 34, WOOD2, ' rx="1.5"') + rc(29, 35, 42, 28, '#e9dcb8') + pa('M33 40l8 4 8-4 8 4 8-4v18l-8 4-8-4-8 4-8-4z', '', sk('#8a6a3a', .8)) + pa('M36 52q8-10 26-4', '', sk('#c9473f', 1) + ' stroke-dasharray="1.6 1.4"') + ci(62, 48, 1.6, '#c9473f') + chair(50, 74, 0) + glyphAt('compass', 82, 82, 10, BR2); };
  S.salon_the = function () { return rugO(50, 52, 30, 24, '#5a2a2a', '#e0b070') + table(50, 50, 13) + ci(46, 47, 2.6, '#f4f1ea') + ci(55, 53, 2.6, '#f4f1ea') + el(52, 45, 3.6, 2.8, '#c9d4e0', sk('#8a96a6', .6)) + ci(44, 54, 2, '#e0a070') + chair(50, 30, 0) + chair(50, 70, 180) + chair(30, 50, 270) + chair(70, 50, 90) + counter('#d9b43a', 9, 26); };

  function arcane(c) { return ci(50, 52, 28, 'rgba(20,10,40,.45)') + ci(50, 52, 26, 'none', sk(c, 1.1)) + ci(50, 52, 19, 'none', sk(c, .7) + ' stroke-dasharray="2 2"') + pa('M50 26l22.5 39h-45z', '', sk(c, .7)) + pa('M50 78L27.5 39h45z', '', sk(c, .7)); }
  S.bibliotheque = function () { return shelf(9, 9, 82, 7, 0) + shelf(9, 20, 7, 30, 3) + shelf(84, 20, 7, 30, 6) + rugO(50, 60, 24, 16, '#3a1d4a', '#c9a6f2') + chair(40, 58, -20) + table(56, 60, 6) + rc(53, 57, 7, 5, '#efe4c8') + pa('M56.5 57v5', '', sk('#8a6a3a', .5)) + candle(60, 70); };
  S.lunette = function () { return rc(7, 7, 86, 86, 'url(#mp-stars)') + ci(50, 50, 26, 'none', sk('rgba(240,208,138,.35)', 1)) + g(rc(-4, -16, 8, 30, '#b8924a', ' rx="3"') + rc(-5.5, -18, 11, 5, '#8a6a2a', ' rx="2"') + ci(0, 14, 3, IRON), 'translate(50 50) rotate(35)') + pa('M44 64l-8 12M56 64l8 12M50 64v14', '', sk(WOODD, 1.6)) + ci(78, 22, 2, '#fff8d0') + glow(78, 22, 7); };
  S.coffre = function () { return shadow(28, 9, 44, 34) + rc(28, 9, 44, 34, '#4a4e58', ' rx="3"') + rc(31, 12, 38, 28, '#5a606c', ' rx="2"') + ci(42, 26, 3.6, '#2a2c33', sk(BR, 1)) + ci(50, 26, 3.6, '#2a2c33', sk(BR, 1)) + ci(58, 26, 3.6, '#2a2c33', sk(BR, 1)) + pa('M42 24v2M50 24v2M58 24v2', '', sk(BR2, 1)) + rc(64, 20, 3, 12, BR) + arcane('rgba(201,164,92,.35)').replace('r="28"', 'r="0"'); };
  S.leviers = function () { var s = shadow(16, 10, 68, 10) + rc(16, 10, 68, 10, '#5a3a22', ' rx="1.5"'); for (var i = 0; i < 6; i++) s += rc(21 + i * 11, 13, 2.4, 4, IRON) + pa('M' + (22.2 + i * 11) + ' 15l' + (i % 2 ? 3 : -3) + ' 14', '', sk('#b06a3a', 2)) + ci(22.2 + i * 11 + (i % 2 ? 3 : -3), 29, 2.4, i % 2 ? BR2 : '#a65a3a'); return s + pa('M22 15c10 6 46 6 56 0', '', sk('#8a8f9a', .8) + ' stroke-dasharray="1.5 1"') + arcane('rgba(154,106,209,.55)').replace('r="28"', 'r="0"').replace(/cy="52"/g, 'cy="60"'); };
  S.enigmes = function () { return rugO(50, 56, 26, 18, '#3a1d4a', '#c9a6f2') + shadow(40, 12, 20, 18, 3) + rc(40, 12, 20, 18, '#4a3a5a', ' rx="3"') + ci(50, 18, 5, '#c9a45c') + ci(48, 17.5, 1, '#2a2218') + ci(52, 17.5, 1, '#2a2218') + rc(46, 24, 8, 4, '#2a2218', ' rx="1"') + chair(50, 64, 180) + glyphAt('question', 50, 46, 12, BR2) + candle(16, 16) + candle(84, 16); };
  S.salle_cartes = function () { return shadow(16, 22, 68, 44) + rc(16, 22, 68, 44, WOODD, ' rx="2"') + rc(19, 25, 62, 38, '#e9dcb8') + pa('M24 30h20v12H24zM48 30h28v8H48zM48 42h12v16H48zM64 42h12v16H64zM24 46h20v12H24z', '', sk('#3a5a8a', .9)) + ci(70, 34, 2, '#c9473f') + shelf(10, 9, 80, 6, 2).replace(/rgba\(0,0,0,.33\)/, 'rgba(0,0,0,0)') + chair(50, 78, 180); };
  S.atelier = function () { return g(shadow(-22, -14, 44, 28) + rc(-22, -14, 44, 28, WOOD2, ' rx="1.5"') + rc(-19, -11, 38, 22, '#dde6f2') + pa('M-14 -6h20v12h-20zM-14 0h20M-4 -6v12', '', sk('#3a5a8a', .8)) + pa('M8 -9l6 16M10 -9l-2 16', '', sk(IRON, 1)), 'translate(50 34) rotate(-6)') + chair(50, 58, 180) + shelf(10, 9, 6, 30, 4) + rc(70, 70, 16, 12, '#efe4c8', ' rx="1"') + pa('M73 74h10M73 77h8', '', sk('#7a6a50', .7)) + candle(84, 16); };
  S.miroirs = function () { var m = function (x, y, rx, ry) { return el(x, y, rx + 1.5, ry + 1.5, BR) + el(x, y, rx, ry, '#a9c0d8') + pa('M' + (x - rx * .4) + ' ' + (y - ry * .3) + 'l' + rx * .6 + ' ' + (-ry * .4), '', sk('rgba(255,255,255,.7)', 1)); }; return m(24, 14, 7, 4) + m(76, 14, 7, 4) + m(14, 76, 4, 7) + m(86, 76, 4, 7) + ci(50, 50, 14, 'rgba(200,220,255,.12)', sk('rgba(240,208,138,.5)', 1)) + gemS(50, 51, 4, '#cfe0ff') + glow(50, 50, 18); };
  S.chapelle = function () { return rugO(50, 60, 16, 26, '#4a1a2a', '#e0b070') + shadow(30, 10, 40, 12) + rc(30, 10, 40, 12, '#cfc2a2', ' rx="1"') + rc(30, 10, 40, 3, BR) + pa('M44 16h12M50 12v8', '', sk('#7a5a2a', 1.6)) + candle(34, 16) + candle(66, 16) + rc(22, 40, 16, 5, WOOD) + rc(62, 40, 16, 5, WOOD) + rc(22, 54, 16, 5, WOOD) + rc(62, 54, 16, 5, WOOD) + glow(50, 16, 16); };
  S.horloges = function () { return clockS(18, 16, 7) + clockS(36, 14, 5) + clockS(64, 14, 5) + clockS(82, 16, 7) + clockS(14, 84, 6) + clockS(86, 84, 6) + shadow(42, 40, 16, 26, 2) + rc(42, 40, 16, 26, WOOD, ' rx="2"') + ci(50, 47, 5.5, '#efe4c8') + pa('M50 47v-4M50 47l3 1', '', sk('#2a2218', .8)) + pa('M50 53v9', '', sk(BR, 1)) + ci(50, 62, 2.2, BR2); };
  S.archives = function () { var cab = function (x) { return shadow(x, 9, 14, 16) + rc(x, 9, 14, 16, '#6a6458', ' rx="1"') + rc(x + 1.5, 11, 11, 5, '#7a7466') + rc(x + 1.5, 18, 11, 5, '#7a7466') + rc(x + 5.5, 13, 3, 1, BR) + rc(x + 5.5, 20, 3, 1, BR); }; return cab(10) + cab(26) + cab(60) + cab(76) + rc(30, 50, 40, 22, WOOD2, ' rx="1"') + rc(34, 53, 12, 9, '#efe4c8') + rc(50, 55, 14, 10, '#e2d2ab') + coinS(42, 66, 2) + crate(12, 74, 12); };
  S.musique = function () { return pa('M20 12h60', '', sk(WOODD, 3)) + bellS(28, 18, 5, '#d98a3a') + bellS(43, 18, 5, '#4fa36a') + bellS(58, 18, 5, '#4f7fd1') + bellS(73, 18, 5, '#9a6ad1') + shadow(30, 50, 40, 24, 3) + pa('M30 50h40v10q-10 0-14 14H30z', '#2a1e18') + rc(30, 50, 40, 5, '#efe4c8') + pa('M34 50v3M38 50v3M42 50v3M46 50v3M50 50v3M54 50v3M58 50v3M62 50v3M66 50v3', '', sk('#2a2218', 1.2)) + chair(42, 82, 180); };

  S.remise = function () { return crate(12, 10, 15) + crate(14, 27, 11) + pa('M74 10l4 40M80 10l-2 40', '', sk('#a07a40', 1.8)) + el(76, 50, 5, 3, '#8a6a3a') + ci(66, 70, 6, '#7a7f8a', sk('#4a4e58', 1.2)) + glyphAt('key', 40, 22, 9, BR2) + barrel(80, 80, 6); };
  S.cellier = function () { return barrel(18, 18, 8) + barrel(36, 16, 7) + barrel(18, 36, 7) + rc(60, 10, 30, 6, WOODD) + ci(65, 13, 2, '#9a3a5a') + ci(71, 13, 2, '#3a6a3a') + ci(77, 13, 2, '#9a3a5a') + ci(83, 13, 2, '#3a6a3a') + ci(60, 70, 4, '#c94a3a') + ci(66, 74, 4, '#d9a03a') + ci(62, 78, 4, '#a63a2a') + coinS(30, 74, 2.4); };
  S.armurerie = function () { var arm = function (x) { return shadow(x - 6, 9, 12, 18, 4) + rc(x - 6, 9, 12, 18, '#8a909c', ' rx="4"') + ci(x, 12, 4, '#a0a6b0', sk('#5a606c', .8)) + rc(x - 1, 14, 2, 10, '#5a606c'); }; return arm(22) + arm(50) + arm(78) + pa('M14 60l20 20M34 60L14 80', '', sk('#a0a6b0', 2)) + shadow(56, 64, 26, 16, 2) + rc(56, 64, 26, 16, '#5a3a22', ' rx="2"') + pa('M56 70h26M69 64v16', '', sk(IRON, 1.6)); };
  S.grenier = function () { return pa('M7 30L93 30M7 70L93 70', '', sk('rgba(50,30,15,.6)', 3.5)) + shadow(32, 10, 36, 20, 2) + rc(32, 10, 36, 20, '#7a4e2a', ' rx="3"') + rc(32, 17, 36, 3, IRON) + rc(48, 15, 4, 6, BR) + el(22, 56, 10, 7, 'rgba(230,220,200,.35)') + el(76, 50, 8, 10, 'rgba(230,220,200,.35)') + crate(70, 76, 12) + pa('M15 82q5-4 10 0', '', sk('rgba(240,240,240,.35)', .8)); };
  S.vestiaire = function () { var s = pa('M14 12h72', '', sk(WOODD, 2)); var cols = ['#4a3a5a', '#7a3a2a', '#2f4a6a', '#3a5a3a', '#6a5a3a']; for (var i = 0; i < 5; i++) s += pa('M' + (20 + i * 15) + ' 12l-6 4v18h12V16z', cols[i], sk('rgba(0,0,0,.3)', .6)); return s + rc(14, 66, 30, 4, WOODD) + el(22, 74, 4, 2.5, '#3a2a1e') + el(34, 74, 4, 2.5, '#5a3a22') + coinS(70, 70, 2.4) + coinS(74, 74, 2.4) + coinS(68, 76, 2.4); };
  S.tresor = function () { var pile = function (x, y, r) { var s = ''; for (var i = 0; i < 6; i++) s += coinS(x + Math.cos(i * 2) * r * .5, y + Math.sin(i * 2.4) * r * .4, r * .32); return ci(x, y, r, '#b8862e') + s; }; return glow(50, 50, 40) + pile(26, 24, 12) + pile(74, 26, 11) + pile(50, 60, 14) + gemS(36, 70, 3.5, '#e05a7a') + gemS(66, 70, 3.5, '#6fd1c1') + rc(42, 10, 16, 9, '#6a2a2a', ' rx="2"') + pa('M44 13l3 3 3-4 3 4 3-3v5H44z', BR2); };
  S.trousseau = function () { var s = shadow(24, 9, 52, 22) + rc(24, 9, 52, 22, WOOD, ' rx="1.5"'); for (var i = 0; i < 6; i++) s += ci(30 + i * 8, 14, 1, BR); return s + glyphAt('key', 34, 22, 8, BR2) + glyphAt('key', 50, 22, 8, BR2) + rugO(50, 62, 20, 12, '#3a2a1e', '#c9a45c'); };
  S.lingerie = function () { var s = ''; var c = ['#efe4c8', '#cfe0f0', '#f0d0d8', '#e9f0d8']; for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) s += rc(12 + i * 20, 10 + j * 5, 15, 4.4, c[(i + j) % 4], sk('rgba(0,0,0,.2)', .4)); return rc(10, 8, 80, 18, WOODD, ' opacity=".6"') + s + el(50, 66, 16, 10, '#e8e0cc', sk('#b9b09a', .8)) + pa('M40 64q10-6 20 0', '', sk('#b9b09a', .8)) + barrel(82, 82, 5); };
  S.debarras = function () { return crate(12, 10, 13) + crate(26, 10, 11) + crate(70, 12, 16) + rc(12, 26, 10, 10, '#7a6a5a') + pa('M60 70h22M62 76h18', '', sk('#6a5a4a', 2.4)) + el(30, 72, 9, 6, 'rgba(200,190,170,.35)'); };

  S.effondre = function () { return pa('M30 30l14-4 18 6 10 14-4 18-16 8-18-4-8-16z', '#06040a') + pa('M32 34l12-3 16 5 8 12-3 15-14 7-15-4-7-13z', 'url(#mp-pit)') + pa('M30 30l-10-8M72 46l12-3M54 72l4 12M22 62l-10 4', '', sk('#1a120a', 1.4)) + rc(18, 40, 18, 4, '#8a6a3a', ' transform="rotate(-25 27 42)"') + rc(60, 66, 16, 4, '#8a6a3a', ' transform="rotate(30 68 68)"'); };
  S.cave = function () { return rc(7, 7, 86, 86, 'url(#mp-water)') + rc(7, 7, 86, 86, 'rgba(20,40,60,.35)') + barrel(24, 26, 7) + crate(66, 64, 14) + el(50, 50, 10, 3, 'none', sk('rgba(200,230,255,.4)', .8)) + el(30, 70, 7, 2, 'none', sk('rgba(200,230,255,.35)', .8)); };
  S.froide = function () { return rc(7, 7, 86, 86, 'rgba(190,225,255,.25)') + pa('M12 12l10 10M20 10l-6 14M80 14l6 10M86 12l-10 8', '', sk('#e9f6ff', 1)) + shadow(18, 40, 16, 30) + rc(18, 40, 16, 30, '#9fc8e8', ' rx="1"' + sk('#e9f6ff', .8)) + shadow(66, 40, 16, 30) + rc(66, 40, 16, 30, '#9fc8e8', ' rx="1"' + sk('#e9f6ff', .8)) + gemS(26, 54, 3.5, '#d8f0ff') + gemS(74, 50, 3.5, '#d8f0ff') + ci(50, 80, 6, '#cfe8ff', ' opacity=".6"'); };
  S.verrous = function () { return lockS(20, 16, 6) + lockS(80, 16, 6) + lockS(16, 80, 6) + lockS(84, 80, 6) + pa('M20 22v20h60V22', '', sk(IRON, 1.6) + ' stroke-dasharray="3 2"') + glyphAt('key', 50, 56, 10, BR2) + glow(50, 56, 10); };
  S.ombres = function () { return rc(7, 7, 86, 86, 'rgba(5,3,15,.55)') + pa('M14 20q10 10 4 22t8 24M86 24q-12 8-6 22t-10 26M40 14q4 12 14 14M60 86q-6-10-16-10', '', sk('rgba(0,0,0,.75)', 4) + ' stroke-linecap="round"') + ci(44, 44, 1.6, '#d9574d') + ci(52, 44, 1.6, '#d9574d') + pa('M30 70l6-6M70 30l-6 6', '', sk('rgba(80,40,60,.6)', 2)); };
  S.echos = function () { return pa('M50 50m-4 0a4 4 0 1 1 4 4a9 9 0 1 1 9-9a15 15 0 1 1-15-15a22 22 0 1 1 22 22a30 30 0 1 1-30-30', '', sk('rgba(217,87,77,.5)', 1.6)) + gemS(50, 51, 3.6, '#e0a0f0') + glow(50, 50, 10); };
  S.poussiere = function () { var cov = function (x, y, w, h) { return shadow(x, y, w, h, 4) + rc(x, y, w, h, '#d8d0bc', ' rx="4"') + pa('M' + (x + 3) + ' ' + (y + h - 3) + 'q' + w / 4 + ' -4 ' + (w - 6) + ' 0', '', sk('rgba(0,0,0,.15)', 1)); }; return cov(26, 10, 48, 18) + cov(14, 52, 18, 18) + cov(68, 52, 18, 18) + el(50, 62, 14, 8, 'rgba(230,220,200,.3)') + ci(40, 80, 5, 'rgba(230,220,200,.25)') + ci(60, 40, 6, 'rgba(230,220,200,.2)'); };


  /* ================= nouvelles pièces ================= */
  function lantern(x, y, lit) {
    return (lit ? glow(x, y, 12) : '') + pa('M' + n(x) + ' ' + n(y + 4) + 'v7', '', sk(IRON, 1.3)) + rc(x - 3, y - 4, 6, 8, lit ? '#ffd98a' : '#4a4436', ' rx="1.2"' + sk('#1e1810', .9)) +
      pa('M' + n(x - 4) + ' ' + n(y - 4) + 'h8l-4 -3z', '#2a2218') + (lit ? ci(x, y, 1.6, '#fff3cf') : '');
  }
  function gearS(x, y, r, c) {
    var s = '';
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; s += ci(x + Math.cos(a) * r, y + Math.sin(a) * r, r * .26, c); }
    return ci(x + 1, y + 1.6, r, 'rgba(0,0,0,.3)') + s + ci(x, y, r * .92, c) + ci(x, y, r * .55, 'none', sk('rgba(0,0,0,.35)', 1)) + ci(x, y, r * .22, '#2a2a30');
  }
  function pillar(x, y, r) { return ci(x + 1.4, y + 2, r, 'rgba(0,0,0,.4)') + ci(x, y, r, '#8a8476') + ci(x, y, r * .72, '#a39d8c') + ci(x - r * .3, y - r * .3, r * .25, 'rgba(255,255,240,.25)'); }
  function tree(x, y, r, c) { return ci(x + 1.5, y + 2.2, r, 'rgba(0,0,0,.35)') + ci(x, y, r, c || '#24582c') + ci(x - r * .3, y - r * .25, r * .62, '#2f6e37') + ci(x + r * .28, y + r * .2, r * .38, '#3d8444') + ci(x - r * .1, y - r * .45, r * .25, '#57a05a'); }
  function path(doors, c1, c2) {
    var s = '', w = 16;
    var parts = [[42, 4, w, 46], [50, 42, 46, w], [42, 50, w, 46], [4, 42, 46, w]];
    for (var d = 0; d < 4; d++) if (doors[d]) { var p = parts[d]; s += rc(p[0], p[1], d % 2 ? p[2] : w, d % 2 ? w : p[3], c1, ' rx="3"'); }
    s += ci(50, 50, 10, c1);
    for (d = 0; d < 4; d++) if (doors[d]) { var q = parts[d]; s += rc(q[0] + 3, q[1] + 3, (d % 2 ? q[2] : w) - 6, (d % 2 ? w : q[3]) - 6, 'none', sk(c2, .6) + ' stroke-dasharray="1 2.4"'); }
    return s;
  }
  function vault(doors) {
    return runner(doors, '#3a4a48', '#7fb0a8') + pa('M14 30h72M14 70h72M30 14v72M70 14v72', '', sk('rgba(10,20,20,.45)', 2.2));
  }
  function tuft(x, y) { return pa('M' + n(x) + ' ' + n(y) + 'l-2 -4M' + n(x) + ' ' + n(y) + 'l0 -5M' + n(x) + ' ' + n(y) + 'l2 -4', '', sk('#6fae5a', 1) + ' stroke-linecap="round"'); }
  function tools(x, y) { return pa('M' + x + ' ' + y + 'l8 8M' + (x + 12) + ' ' + y + 'v12M' + (x + 18) + ' ' + y + 'l-3 12', '', sk('#9aa0ab', 1.8) + ' stroke-linecap="round"'); }
  function stove(x, y) { return shadow(x, y, 22, 14, 2) + rc(x, y, 22, 14, '#2a2a30', ' rx="2"') + ci(x + 6, y + 7, 3.4, '#4a4a52', sk('#c96a3a', .8)) + ci(x + 16, y + 7, 3.4, '#4a4a52', sk('#c96a3a', .8)) + glow(x + 11, y + 7, 9); }
  function armchair(x, y, rot, c) { return g(shadow(-6, -6, 12, 12, 3) + rc(-6, -6, 12, 12, c || '#6a3a22', ' rx="3"') + rc(-6, -6, 12, 4, 'rgba(0,0,0,.3)', ' rx="2"') + rc(-6, -6, 3, 12, 'rgba(0,0,0,.18)', ' rx="1.5"') + rc(3, -6, 3, 12, 'rgba(0,0,0,.18)', ' rx="1.5"'), 'translate(' + n(x) + ' ' + n(y) + ') rotate(' + (rot || 0) + ')'); }
  function frameS(x, y, w, h, c) { return shadow(x, y, w, h) + rc(x, y, w, h, BR) + rc(x + 1.5, y + 1.5, w - 3, h - 3, c) + ci(x + w / 2, y + h * .42, Math.min(w, h) * .18, '#e9c9a0'); }
  function water(x, y, w, h) { return rc(x, y, w, h, 'url(#mp-water)', ' rx="4"') + rc(x, y, w, h, 'rgba(20,40,60,.25)', ' rx="4"'); }
  function ghost(x, y, s) { return pa('M' + x + ' ' + (y + s) + 'q0 ' + n(-s * 1.6) + ' ' + n(s * .8) + ' ' + n(-s * 1.6) + 'q' + n(s * .8) + ' 0 ' + n(s * .8) + ' ' + n(s * 1.6) + 'l' + n(-s * .27) + ' ' + n(-s * .3) + 'l' + n(-s * .27) + ' ' + n(s * .3) + 'l' + n(-s * .26) + ' ' + n(-s * .3) + 'z', 'rgba(235,235,245,.42)'); }
  function house(x, y, c) { return rc(x, y, 8, 7, c) + pa('M' + (x - 1) + ' ' + y + 'l5 -4l5 4z', '#6a3a2a'); }

  S.cuisine = function () { return stove(12, 9) + rc(40, 9, 48, 10, WOOD, ' rx="1"') + ci(48, 14, 3, '#c98a4a', sk('#8a5a2a', .8)) + ci(58, 14, 3.4, '#c98a4a', sk('#8a5a2a', .8)) + ci(69, 14, 2.8, '#c98a4a', sk('#8a5a2a', .8)) + rc(30, 44, 40, 22, WOOD2, ' rx="1.5"') + jar(36, 50, '#d9574d') + jar(44, 49, '#e0b050') + ci(58, 55, 4, '#efe4c8') + ci(58, 55, 2.4, '#d9a040') + barrel(82, 80, 6) + crate(12, 74, 12); };
  S.salle_manger = function () { var s = shadow(24, 30, 52, 40) + rc(24, 30, 52, 40, WOOD, ' rx="3"') + rc(27, 33, 46, 34, '#efe4c8', ' rx="2"'); for (var i = 0; i < 3; i++) s += chair(32 + i * 18, 25, 0) + chair(32 + i * 18, 75, 180) + ci(32 + i * 18, 40, 2.6, '#f4f1ea') + ci(32 + i * 18, 60, 2.6, '#f4f1ea'); return s + candle(50, 50) + chair(19, 50, 270) + chair(81, 50, 90); };
  S.chambre_maitre = function () { return rug(16, 30, 68, 52, '#3a2a5a', '#d0b0f0') + bed(26, 8, 48, 50, '#5a3a8a', 'rgba(220,200,255,.35)') + rc(10, 10, 12, 24, WOODD, ' rx="1"') + rc(78, 10, 12, 12, WOOD2, ' rx="1"') + candle(84, 16) + armchair(80, 76, -30, '#5a3a6a'); };
  S.salon_feu = function () { return rc(32, 7, 36, 14, '#5a4a3a') + rc(38, 10, 24, 9, '#1a0e08') + glow(50, 16, 22) + pa('M42 19q4-9 8-2q3-8 8 2z', '#ff9a3a') + pa('M46 19q3-5 5-1q2-4 4 1z', '#ffd27a') + rugO(50, 56, 26, 16, '#5a2a1a', '#e0b070') + armchair(32, 50, 30) + armchair(68, 50, -30) + table(50, 62, 5) + plant(84, 84, 6); };
  S.boudoir = function () { return rc(30, 8, 40, 10, '#e0c8d8', ' rx="1"') + el(50, 10, 10, 6, BR) + el(50, 10, 8, 4.6, '#b9c8dc') + ci(38, 13, 1.6, '#d98ab0') + ci(42, 13, 1.4, '#8ab0d9') + ci(60, 13, 1.6, '#e0c070') + chair(50, 26, 180) + rugO(50, 60, 24, 16, '#6a2a4a', '#f0b0d0') + armchair(26, 74, 20, '#a04a6a') + coinS(70, 60, 2.2) + coinS(73, 62, 2.2) + candle(84, 16); };
  S.billard = function () { var s = shadow(20, 24, 60, 40, 3) + rc(20, 24, 60, 40, '#5a3218', ' rx="4"') + rc(24, 28, 52, 32, '#1f6a3a', ' rx="2"'); [[24, 28], [50, 28], [76, 28], [24, 60], [50, 60], [76, 60]].forEach(function (p) { s += ci(p[0], p[1], 2.2, '#0a0a0a'); }); s += ci(40, 40, 2.4, '#f4f1ea') + ci(56, 44, 2.4, '#d9574d') + ci(60, 38, 2.4, '#f0c55a'); for (var j = 0; j < 3; j++) s += glow(32 + j * 18, 44, 10) + ci(32 + j * 18, 12, 2.6, '#ffd27a', sk(BR, .8)); return s + pa('M14 72l30 14M86 72l-26 14', '', sk('#c9a45c', 1.6)); };
  S.oratoire = function () { return frameS(14, 8, 18, 22, '#3a2a4a') + frameS(41, 7, 18, 24, '#4a2a2a') + frameS(68, 8, 18, 22, '#2a3a4a') + rugO(50, 62, 16, 22, '#3a1d2a', '#d0a070') + rc(42, 70, 16, 6, WOOD, ' rx="1"') + candle(20, 46) + candle(80, 46) + glow(50, 20, 16); };
  S.curiosites = function () { var cab = function (x, y) { return shadow(x, y, 18, 12) + rc(x, y, 18, 12, WOODD, ' rx="1"') + rc(x + 1.5, y + 1.5, 15, 9, 'rgba(190,220,240,.28)', sk('#e9f2ff', .5)); }; return cab(10, 9) + cab(72, 9) + jar(13, 11, '#6fbf86') + jar(19, 11, '#d98a3a') + pa('M80 13a3 3 0 1 1 3 3a5 5 0 1 1-5-5', '', sk('#e0d0a0', .9)) + shadow(36, 38, 28, 22) + rc(36, 38, 28, 22, WOOD2, ' rx="1"') + rc(38, 40, 24, 18, 'rgba(190,220,240,.3)', sk('#e9f2ff', .6)) + pa('M42 49h4M48 49h4M54 49h4', '', sk(BR2, 1.6)) + ci(50, 46, 1.2, BR2) + plant(16, 82, 6) + crate(74, 72, 13); };
  S.scriptorium = function () { var desk = function (x, y) { return g(shadow(-8, -5, 16, 10) + rc(-8, -5, 16, 10, WOOD2, ' rx="1"') + rc(-6, -3.5, 12, 7, '#efe4c8') + pa('M-4 -1h8M-4 1.5h6', '', sk('#7a6a50', .6)), 'translate(' + x + ' ' + y + ')') + chair(x, y + 10, 180); }; return desk(28, 30) + desk(72, 30) + desk(28, 62) + desk(72, 62) + shelf(36, 9, 28, 6, 3) + candle(50, 50) + pa('M44 82h12', '', sk(BR, 1.2)); };
  S.fumoir = function () { return rugO(50, 54, 30, 22, '#3a2214', '#c9a45c') + armchair(30, 40, 35, '#5a2e18') + armchair(70, 40, -35, '#5a2e18') + armchair(50, 72, 180, '#5a2e18') + table(50, 52, 6) + ci(50, 52, 2, '#c96a3a') + el(40, 26, 10, 5, 'rgba(220,220,230,.18)') + el(58, 20, 12, 5, 'rgba(220,220,230,.14)') + shelf(10, 9, 22, 6, 6) + glyphAt('key', 82, 14, 9, BR2); };
  S.salle_bal = function () { var s = ''; for (var i = 0; i < 8; i++) s += pa('M50 50L' + n(50 + Math.cos(i * Math.PI / 4) * 44) + ' ' + n(50 + Math.sin(i * Math.PI / 4) * 44), '', sk('rgba(60,30,10,.35)', 1)); for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3; s += ci(50 + Math.cos(a) * 9, 50 + Math.sin(a) * 9, 1.6, '#fff3cf'); } return s + ci(50, 50, 30, 'none', sk('rgba(240,208,138,.35)', 1.2)) + ci(50, 50, 18, 'none', sk('rgba(240,208,138,.25)', 1)) + glow(50, 50, 26) + ci(50, 50, 6, BR) + ci(50, 50, 3, '#fff3cf') + ci(15, 15, 3, BR) + ci(85, 15, 3, BR) + ci(15, 85, 3, BR) + ci(85, 85, 3, BR); };
  S.monte_charge = function (o) { return runner(o.doors, '#2a3a4a', '#9aa0ab') + rc(70, 12, 18, 18, '#2a2a30', sk('#9aa0ab', 1)) + pa('M72 14l14 14M86 14L72 28', '', sk('#6a707c', .8)) + pa('M79 7v5', '', sk('#c9a45c', 1.2)) + ci(79, 21, 2, BR2) + crate(12, 74, 12); };
  S.salle_garde = function () { return rc(12, 8, 40, 6, WOODD) + pa('M16 14v14M24 14v14M32 14v14M40 14v14M48 14v14', '', sk('#a0a6b0', 1.6)) + rc(62, 9, 26, 14, WOOD, ' rx="1"') + ci(68, 13, 1, BR) + ci(74, 13, 1, BR) + ci(80, 13, 1, BR) + glyphAt('key', 70, 18, 7, BR2) + table(46, 58, 10) + rc(42, 55, 4, 6, '#efe4c8') + rc(48, 56, 4, 6, '#efe4c8') + chair(34, 58, 270) + chair(58, 58, 90) + candle(84, 84); };
  S.restaurateur = function () { return shadow(12, 9, 76, 14) + rc(12, 9, 76, 14, WOOD, ' rx="1"') + tools(18, 11) + rc(52, 11, 10, 9, '#c9a45c', ' rx="1"') + rc(66, 11, 16, 9, '#3a5a7a', sk(BR, 1)) + shadow(28, 40, 44, 30, 2) + rc(28, 40, 44, 30, BR, ' rx="1"') + rc(31, 43, 38, 24, '#5a4a3a') + rc(31, 43, 19, 24, '#7a5a3a') + pa('M50 43v24', '', sk(BR2, 1.2)) + chair(50, 80, 180) + barrel(84, 80, 5); };
  S.pigeonnier = function () { var s = ci(50, 50, 30, '#8a7a62', sk('#5a4a38', 1.4)) + ci(50, 50, 24, '#9a8a70'); for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; s += ci(50 + Math.cos(a) * 27, 50 + Math.sin(a) * 27, 2, '#2a2218'); } return s + el(44, 46, 3.6, 2.4, '#d8d8dc') + el(58, 54, 3.6, 2.4, '#b8b8c0') + el(52, 40, 3.2, 2.2, '#e8e8ec') + gemS(50, 58, 3, '#9fe0b0') + glyphAt('key', 66, 40, 7, BR2) + tuft(14, 86) + tuft(86, 18); };
  S.trappe = function (o) { return runner(o.doors, '#4a3a2a', '#c9a45c') + shadow(62, 62, 24, 24, 2) + rc(62, 62, 24, 24, '#5a3a22', ' rx="1.5"') + pa('M62 70h24M62 78h24', '', sk('#3a2214', 1)) + rc(62, 62, 24, 24, 'none', sk(IRON, 1.6)) + ci(74, 74, 3.2, 'none', sk('#c9a45c', 1.4)) + glow(74, 74, 10); };
  S.porte_fenetre = function () { return rc(14, 7, 30, 6, '#9fc3e8', sk('#e9f2ff', .7)) + rc(56, 7, 30, 6, '#9fc3e8', sk('#e9f2ff', .7)) + pa('M29 7v6M71 7v6', '', sk('#e9f2ff', .7)) + pa('M10 7q4 14 0 26M90 7q-4 14 0 26', '', sk('#7a2a3a', 4)) + pa('M14 13L30 60h40L86 13z', 'rgba(190,215,255,.12)') + rugO(50, 66, 22, 14, '#2a3a5a', '#9fc3e8') + plant(16, 82, 6) + plant(84, 82, 6); };
  S.courants = function (o) { return runner(o.doors, '#3a3a4a', '#a0b0c8') + pa('M14 22q10-6 20 0t20 0M46 78q10-6 20 0t20 0M14 64q8-5 16 0', '', sk('rgba(220,235,255,.45)', 1.4) + ' stroke-linecap="round"') + el(28, 36, 3, 1.6, '#c98a3a') + el(72, 66, 3, 1.6, '#a07a3a') + rc(78, 14, 7, 7, '#efe4c8', ' rx="1.5"') + ci(81.5, 17.5, .9, '#2a2218'); };
  S.combles = function () { return pa('M7 28L93 28M7 72L93 72M28 7v86M72 7v86', '', sk('rgba(40,25,12,.6)', 3.4)) + ghost(30, 44, 12) + ghost(62, 52, 10) + ci(36, 40, .9, '#1a1a2a') + ci(41, 40, .9, '#1a1a2a') + shadow(36, 10, 28, 14, 2) + rc(36, 10, 28, 14, '#7a4e2a', ' rx="2"') + rc(48, 14, 4, 5, BR) + crate(72, 76, 12); };
  S.chambre_noire = function () { return rc(7, 7, 86, 86, 'rgba(160,20,20,.32)') + pa('M14 20h72', '', sk('#2a2218', .8)) + rc(20, 21, 9, 11, '#e8e0d0') + rc(36, 21, 9, 11, '#d8d0c0') + rc(52, 21, 9, 11, '#e8e0d0') + rc(68, 21, 9, 11, '#c8c0b0') + rc(26, 50, 22, 14, '#2a2a30', ' rx="1"') + rc(52, 50, 22, 14, '#2a2a30', ' rx="1"') + rc(28, 52, 18, 10, 'rgba(180,40,40,.5)') + rc(54, 52, 18, 10, 'rgba(180,40,40,.4)') + gemS(50, 80, 3, '#ffb0b0') + glow(84, 14, 9) + ci(84, 14, 2, '#ff5a4a'); };

  /* ---- Fondations ---- */
  S.pied_cave = function () { var s = ''; for (var i = 0; i < 5; i++) s += rc(30, 7 + i * 7, 40, 7, i % 2 ? '#6e6758' : '#7d7666') + rc(30, 7 + i * 7, 40, 1.6, 'rgba(0,0,0,.35)'); return s + rc(27, 7, 3, 36, WOODD) + rc(70, 7, 3, 36, WOODD) + glow(16, 20, 12) + glow(84, 20, 12) + ci(16, 20, 2, '#ffb84a') + ci(84, 20, 2, '#ffb84a') + pa('M50 56l-6 7h12z', 'rgba(240,208,138,.7)') + pillar(18, 80, 5) + pillar(82, 80, 5); };
  S.crypte = function () { return glow(50, 46, 34) + pillar(16, 16, 6) + pillar(84, 16, 6) + pillar(16, 84, 6) + pillar(84, 84, 6) + shadow(28, 30, 44, 30, 2) + rc(28, 30, 44, 30, '#9a9484', ' rx="2"') + rc(31, 33, 38, 24, '#aaa494', ' rx="1"') + rc(35, 40, 8, 10, '#2a2620', ' rx="1"') + rc(46, 40, 8, 10, '#2a2620', ' rx="1"') + rc(57, 40, 8, 10, '#2a2620', ' rx="1"') + pa('M36 37h28', '', sk('#6a6458', .8)) + pa('M50 64v14M43 71h14', '', sk(BR, 1.4)); };
  S.galerie_voutee = function (o) { return vault(o.doors) + pillar(16, 16, 4) + pillar(84, 84, 4) + ci(82, 18, 1.2, '#7fb0d8') + ci(20, 80, 1, '#7fb0d8'); };
  S.coude_sous = function (o) { return vault(o.doors) + pillar(84, 16, 4.5) + pillar(16, 84, 4.5) + el(76, 78, 7, 3, 'rgba(120,170,200,.3)'); };
  S.croisee = function (o) { return vault(o.doors) + pillar(18, 18, 6) + pillar(82, 18, 6) + pillar(18, 82, 6) + pillar(82, 82, 6) + ci(50, 50, 9, 'none', sk('#7fb0a8', 1.2)); };
  S.piliers = function () { var s = ''; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) s += pillar(24 + i * 26, 24 + j * 26, 5.5); return s + coinS(44, 62, 2.2); };
  S.cave_vin = function () { var s = rc(10, 8, 80, 18, '#3a2a1e', ' rx="1"'); for (var i = 0; i < 12; i++) for (var j = 0; j < 3; j++) s += ci(14 + i * 6.4, 12 + j * 5, 2, j % 2 ? '#3a1a2a' : '#2a3a1a'); return s + barrel(24, 60, 8) + barrel(44, 66, 7) + barrel(76, 62, 8) + coinS(60, 80, 2.4) + coinS(63, 82, 2.4); };
  S.puits = function () { return ci(51, 52, 22, 'rgba(0,0,0,.35)') + ci(50, 50, 22, '#8a8476') + ci(50, 50, 17, '#1a2a3a') + ci(50, 50, 17, 'url(#mp-water)', ' opacity=".6"') + rc(24, 47, 52, 6, WOOD) + ci(50, 50, 3, IRON) + pa('M50 50v12', '', sk('#c9a45c', .8)) + rc(46, 60, 8, 7, '#7a5a3a', ' rx="1"') + glyphAt('key', 50, 18, 9, BR2) + glow(50, 18, 8); };
  S.citerne = function () { var s = water(7, 30, 86, 63); for (var i = 0; i < 3; i++) s += rc(10, 8 + i * 7, 80, 7, i % 2 ? '#6e6758' : '#7d7666'); return s + gemS(40, 60, 3.4, '#9fe0f0') + gemS(64, 72, 3.4, '#b892ec') + glow(52, 66, 14) + pillar(18, 50, 4) + pillar(82, 50, 4); };
  S.chaufferie = function () { return shadow(30, 9, 40, 28, 4) + rc(30, 9, 40, 28, '#4a2a22', ' rx="6"') + rc(36, 22, 28, 10, '#1a0a06', ' rx="2"') + glow(50, 27, 20) + pa('M40 32q5-8 10-1q5-7 10 1z', '#ff8a3a') + pa('M14 30h16M70 30h16M14 30v56M86 30v56', '', sk('#8a6a4a', 3.4)) + ci(14, 86, 3, '#6a4a2a') + ci(86, 86, 3, '#6a4a2a') + gemS(50, 66, 3, '#ffb070'); };
  S.forge = function () { return shadow(14, 9, 24, 18, 3) + rc(14, 9, 24, 18, '#3a2a22', ' rx="4"') + rc(19, 14, 14, 9, '#1a0a06') + glow(26, 18, 16) + pa('M21 22q3-6 5 0q2-5 5 0z', '#ff9a3a') + pa('M52 50h22l-4 6h-14z', '#4a4e58') + rc(58, 56, 10, 10, '#3a3e48') + rc(60, 12, 26, 12, WOOD, ' rx="1"') + glyphAt('key', 67, 18, 7, BR2) + glyphAt('key', 79, 18, 7, '#9aa0ab') + tools(16, 70) + coinS(40, 78, 2); };
  S.salle_machines = function () { return gearS(30, 30, 12, '#8a6a3a') + gearS(56, 24, 8, '#a07a40') + gearS(70, 46, 11, '#7a5a30') + gearS(36, 64, 9, '#9a7a48') + pa('M30 30L56 24L70 46L36 64z', '', sk('rgba(240,208,138,.25)', .8) + ' stroke-dasharray="2 2"') + rc(62, 72, 24, 14, '#2a2a30', ' rx="1"') + ci(68, 79, 2, '#74c88c') + ci(74, 79, 2, '#e0645a') + ci(80, 79, 2, '#f0d08a'); };
  S.crypte_laterale = function () { return shadow(30, 26, 40, 22, 2) + rc(30, 26, 40, 22, '#8a8476', ' rx="2"') + rc(33, 29, 34, 16, '#9a9484', ' rx="1"') + pa('M38 34h24M38 38h18M38 42h22', '', sk('#5a5448', .9) + ' stroke-dasharray="2.4 1.2"') + candle(22, 20) + candle(78, 20) + candle(50, 66) + pillar(16, 84, 4.5) + pillar(84, 84, 4.5); };
  S.maquettes = function () { return shadow(14, 26, 72, 30, 2) + rc(14, 26, 72, 30, WOOD2, ' rx="1.5"') + house(20, 36, '#e9dcb8') + house(34, 38, '#d8c8a0') + house(48, 36, '#efe4c8') + house(62, 39, '#e0d0b0') + house(74, 36, '#d0c090') + rc(30, 64, 40, 12, '#efe4c8', ' rx="1"') + pa('M34 70h8M44 70h6M52 70h12', '', sk('#3a5a8a', 1)) + candle(84, 14) + shelf(10, 9, 30, 6, 2); };
  S.outils = function () { var s = pa('M12 12h76', '', sk(WOODD, 2.2)); for (var i = 0; i < 7; i++) s += pa('M' + (18 + i * 11) + ' 12v' + (10 + (i % 3) * 4), '', sk('#8a909c', 1.6)) + ci(18 + i * 11, 24 + (i % 3) * 4, 1.8, i % 2 ? '#a65a3a' : '#9aa0ab'); return s + rc(26, 56, 12, 10, '#9a9484', ' rx="1"') + rc(44, 56, 12, 10, '#9a9484', ' rx="1"') + rc(62, 56, 12, 10, '#9a9484', ' rx="1"') + pa('M29 61h6M47 61h6M65 61h6', '', sk('#4a4438', 1)); };
  S.archives_noyees = function () { return water(7, 7, 86, 86) + g(rc(-7, -5, 14, 10, '#e9dcb8') + pa('M-4 -2h8M-4 1h6', '', sk('#7a6a50', .6)), 'translate(32 34) rotate(-14)') + g(rc(-6, -4, 12, 8, '#e0cfa6'), 'translate(66 58) rotate(22)') + g(rc(-5, -4, 10, 8, '#efe4c8'), 'translate(40 72) rotate(8)') + shelf(10, 9, 28, 6, 5) + crate(70, 12, 13); };
  S.tunnel = function (o) { var s = '', v = !!(o.doors[0] || o.doors[2]); for (var i = 0; i < 9; i++) s += v ? rc(36, 8 + i * 10, 28, 3, '#5a3a22') : rc(8 + i * 10, 36, 3, 28, '#5a3a22'); s += v ? pa('M42 7v86M58 7v86', '', sk('#8a909c', 1.8)) : pa('M7 42h86M7 58h86', '', sk('#8a909c', 1.8)); return s + g(rc(-9, -7, 18, 14, '#4a4e58', ' rx="2"') + rc(-7, -5, 14, 10, '#2a2a30') + coinS(-2, -1, 2) + coinS(2, 1, 2), 'translate(50 50)') + pillar(16, 16, 4) + pillar(84, 84, 4); };
  S.reservoir = function () { return pa('M28 28l18-4 20 6 8 16-4 20-18 8-20-4-8-18z', '#06040a') + water(32, 32, 36, 34) + pa('M28 28l-12-10M74 46l12-2M54 74l4 12M22 62l-10 4', '', sk('#1a120a', 1.4)) + rc(14, 70, 14, 5, '#6e6758', ' transform="rotate(20 21 72)"') + gemS(50, 50, 3.2, '#9fe0f0') + pillar(84, 16, 5); };
  S.cellule = function () { return shadow(12, 10, 20, 40, 2) + rc(12, 10, 20, 40, '#5a5a4a', ' rx="1"') + rc(14, 12, 16, 36, '#8a8a72', ' rx="1"') + rc(14, 12, 16, 7, LIN) + rc(52, 10, 34, 16, WOOD, ' rx="1"') + rc(55, 12, 12, 10, '#efe4c8') + rc(69, 13, 14, 9, '#e2d2ab') + pa('M44 40h40M44 46h32M44 52h36', '', sk('rgba(240,230,200,.35)', .7) + ' stroke-dasharray="3 1.4"') + candle(70, 34) + chair(64, 32, 180) + crate(70, 72, 12); };

  /* ---- Parc ---- */
  S.perron = function () { var s = rc(7, 7, 86, 14, '#2a3a6a') + rc(7, 19, 86, 3, '#c9a45c'); for (var i = 0; i < 3; i++) s += rc(24 - i * 4, 22 + i * 6, 52 + i * 8, 6, i % 2 ? '#8a8272' : '#9a9282') + rc(24 - i * 4, 22 + i * 6, 52 + i * 8, 1.4, 'rgba(0,0,0,.3)'); return s + rc(42, 7, 16, 14, '#3a2410') + ci(55, 15, 1, BR2) + lantern(20, 50, true) + lantern(80, 50, true) + tree(16, 82, 8) + tree(84, 82, 8); };
  S.belvedere = function (o) { return ci(50, 50, 30, '#8a8272', sk('#5a5448', 1.6)) + ci(50, 50, 24, 'url(#mp-pavers)') + ci(50, 50, 10, '#3a2a1a', sk(BR, 1.4)) + (o.lit ? glow(50, 50, 30) + ci(50, 50, 5, '#ffd27a') : ci(50, 50, 5, '#2a1a0a')) + g(rc(-3, -12, 6, 20, '#b8924a', ' rx="2"'), 'translate(72 30) rotate(40)') + tree(14, 14, 6) + tree(86, 86, 6); };
  S.allee = function (o) { var v = !!(o.doors[0] || o.doors[2]); return path(o.doors, '#8a8070', '#5a5448') + (v ? tree(22, 22, 9) + tree(78, 50, 9) + tree(22, 78, 9) : tree(22, 22, 9) + tree(50, 78, 9) + tree(78, 22, 9)) + lantern(v ? 72 : 70, v ? 20 : 74, o.lit); };
  S.pelouse = function (o) { var s = path(o.doors, 'rgba(140,128,112,.55)', 'rgba(90,84,72,.6)'); [[18, 20], [30, 74], [76, 24], [82, 70], [62, 84], [16, 52]].forEach(function (p) { s += tuft(p[0], p[1]); }); return s + flowers(70, 60, '#f0e0a0') + flowers(24, 30, '#c8a0e0'); };
  S.sentier = function (o) { return path(o.doors, '#8a8070', '#5a5448') + bush(78, 78, 9) + bush(20, 80, 6) + flowers(70, 22, '#e07ab0'); };
  S.kiosque = function (o) { var pts = []; for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + Math.PI / 8; pts.push(n(50 + Math.cos(a) * 24) + ' ' + n(50 + Math.sin(a) * 24)); } return path(o.doors, '#8a8070', '#5a5448') + pa('M' + pts.join('L') + 'z', '#e9dcb8', sk('#7a2a2a', 2)) + ci(50, 50, 16, 'none', sk(BR, .8)) + ci(50, 50, 5, '#7a2a2a') + lantern(50, 44, o.lit) + tree(14, 14, 6) + tree(86, 86, 6); };
  S.fontaine = function () { return ci(51, 52, 26, 'rgba(0,0,0,.3)') + ci(50, 50, 26, '#9a9282') + ci(50, 50, 21, 'url(#mp-water)') + ci(50, 50, 6, '#9a9282') + ci(50, 50, 3, '#bfe6ff') + pa('M50 44q-6-8-12-2M50 44q6-8 12-2', '', sk('rgba(200,230,255,.6)', 1)) + coinS(40, 58, 1.8) + coinS(58, 60, 1.8) + coinS(54, 40, 1.6) + tree(14, 84, 7) + tree(86, 84, 7); };
  S.roseraie = function () { var s = ''; [[22, 22], [50, 18], [78, 24], [20, 54], [80, 56], [34, 80], [66, 80]].forEach(function (p, i) { s += bush(p[0], p[1], 7) + flowers(p[0] - 3, p[1] - 3, i % 2 ? '#e05a7a' : '#f0a0b0'); }); return s + gemS(50, 52, 3.2, '#f0a0c0') + glow(50, 52, 9); };
  S.orangerie = function () { var s = rc(7, 7, 86, 86, 'url(#mp-glass)', ' opacity=".55"'); [[24, 26], [50, 26], [76, 26], [24, 62], [76, 62]].forEach(function (p) { s += rc(p[0] - 6, p[1] - 6, 12, 12, '#6a4a2a', ' rx="1"') + tree(p[0], p[1], 7, '#2a6a30') + ci(p[0] - 2, p[1] + 1, 1.5, '#f0a030') + ci(p[0] + 3, p[1] - 2, 1.5, '#f0a030'); }); return s + gemS(50, 64, 3, '#ffd090'); };
  S.grotte = function () { return pa('M10 40q4-30 40-32q36 2 40 32l-6 14q-34-12-68 0z', '#5a5650') + pa('M30 44q20-18 40 0q-20 10-40 0z', '#0a0a0e') + ci(24, 30, 2, '#e9dcd0') + ci(76, 28, 2.4, '#f0d8c8') + ci(62, 20, 1.6, '#d8e0f0') + pa('M20 70q10-4 20 0M60 76q10-4 20 0', '', sk('#7a766e', 3)) + tuft(16, 86) + tuft(86, 86); };
  S.charmille = function () { var h = function (d) { return pa(d, '', sk('#24582c', 7) + ' stroke-linecap="round"') + pa(d, '', sk('#3d8444', 3.6) + ' stroke-linecap="round"'); }; return h('M16 18h20v12H16v12h20') + h('M52 18v24M64 18h14v24H64') + h('M24 66h52') + rc(44, 72, 12, 12, '#efe4c8', ' rx="2"') + pa('M48 76h4M50 74v4', '', sk('#2a2218', 1.2)); };
  S.etang = function (o) { var v = !!(o.doors[0] || o.doors[2]); return water(14, 14, 72, 72) + el(32, 34, 5, 3.4, '#3d8444') + el(66, 64, 6, 4, '#3d8444') + ci(66, 63, 1.6, '#f0a0c0') + el(30, 70, 4, 3, '#3d8444') + (v ? rc(44, 7, 12, 86, '#7a5a3a') + pa('M44 20h12M44 34h12M44 48h12M44 62h12M44 76h12', '', sk('#4a3420', .8)) : rc(7, 44, 86, 12, '#7a5a3a') + pa('M20 44v12M34 44v12M48 44v12M62 44v12M76 44v12', '', sk('#4a3420', .8))) + gemS(30, 34, 2.6, '#9fe0b0') + lantern(76, 26, o.lit); };
  S.cabane = function () { return shadow(24, 10, 52, 34, 2) + rc(24, 10, 52, 34, '#6a4a2a', ' rx="1"') + pa('M24 27h52', '', sk('#4a3018', 1.4)) + pa('M30 10v34M40 10v34M50 10v34M60 10v34M70 10v34', '', sk('rgba(0,0,0,.18)', .7)) + rc(44, 40, 12, 8, '#3a2410') + crate(14, 66, 14) + tools(56, 64) + ci(80, 80, 6, '#7a7f8a', sk('#4a4e58', 1)); };
  S.pont = function (o) { var v = !!(o.doors[0] || o.doors[2]); return (v ? water(7, 34, 86, 32) : water(34, 7, 32, 86)) + (v ? rc(40, 7, 20, 86, '#a8302a', ' rx="2"') + pa('M40 12v76M60 12v76', '', sk('#5a1410', 2)) : rc(7, 40, 86, 20, '#a8302a', ' rx="2"') + pa('M12 40h76M12 60h76', '', sk('#5a1410', 2))) + lantern(v ? 34 : 22, v ? 22 : 34, o.lit) + lantern(v ? 66 : 78, v ? 78 : 66, o.lit) + tree(14, 14, 6) + tree(86, 86, 6); };
  S.serre_tropicale = function () { var leaf = function (x, y, r, a) { return g(pa('M0 0q' + n(r * .5) + ' ' + n(-r) + ' ' + n(r * 1.4) + ' 0q' + n(-r * .5) + ' ' + n(r * .9) + ' ' + n(-r * 1.4) + ' 0z', '#2f8a46', sk('#1f5a2a', .6)), 'translate(' + x + ' ' + y + ') rotate(' + a + ')'); }; return rc(7, 7, 86, 86, 'url(#mp-glass)') + leaf(30, 30, 14, -30) + leaf(70, 28, 12, 200) + leaf(28, 70, 12, 20) + leaf(72, 72, 14, 160) + flowers(48, 46, '#ff6a4a') + gemS(50, 62, 3, '#9fe0b0') + gemS(58, 40, 3, '#9fe0b0') + glow(50, 50, 18); };
  S.pavillon = function () { return shadow(26, 12, 48, 36, 3) + rc(26, 12, 48, 36, '#e9dcb8', ' rx="3"' + sk('#7a5a3a', 1.4)) + rc(30, 16, 40, 28, '#d8c8a0', ' rx="2"') + pa('M46 22v14M46 36l-6 6M46 36l6 6', '', sk('#3a2a1a', 1.2)) + rc(40, 19, 12, 7, '#efe4c8') + rc(54, 30, 12, 8, '#f4ecd8') + candle(64, 22) + tree(14, 80, 8) + tree(86, 80, 8) + flowers(46, 74, '#c8a0e0'); };
  S.cadran_solaire = function () { var s = ci(50, 50, 30, 'none', sk('rgba(240,230,200,.25)', 1)); for (var i = 0; i < 9; i++) { var a = i * 2 * Math.PI / 9; s += el(50 + Math.cos(a) * 28, 50 + Math.sin(a) * 28, 5, 3.6, '#9a9282', sk('#5a5448', .6)); } return s + ci(50, 50, 12, '#b8b0a0', sk('#6a6458', 1)) + pa('M50 50l9-8', '', sk('#3a3a3a', 2.4)) + pa('M50 41v2M59 50h-2M50 59v-2M41 50h2', '', sk('#3a3a3a', 1)); };
  S.ronces = function () { var s = ''; for (var i = 0; i < 9; i++) { var x = 14 + (i % 3) * 30 + (i % 2) * 6, y = 16 + Math.floor(i / 3) * 30; s += pa('M' + x + ' ' + y + 'q8 -6 16 2t10 8M' + (x + 4) + ' ' + (y + 6) + 'q6 4 12 -2', '', sk('#3a2a1a', 2) + ' stroke-linecap="round"') + ci(x + 8, y - 2, 1, '#7a2a3a') + ci(x + 14, y + 4, 1, '#7a2a3a'); } return s; };
  S.vergers_parc = function () { return tree(24, 24, 11, '#2a5a28') + tree(76, 24, 11, '#2a5a28') + tree(50, 56, 12, '#2a5a28') + ci(20, 22, 1.8, '#d9574d') + ci(28, 28, 1.8, '#d9574d') + ci(74, 20, 1.8, '#d9574d') + ci(48, 52, 1.8, '#d9574d') + ci(34, 80, 2, '#c94a3a') + ci(66, 84, 2, '#c94a3a') + tuft(16, 86) + tuft(86, 62); };

  S.hall = function () { return rc(7, 7, 86, 86, 'url(#mp-f-hall)') + ci(50, 50, 18, '#e9dfc6', sk(BR, 1.6)) + pa('M50 32l4 14 14 4-14 4-4 14-4-14-14-4 14-4z', '#c9a45c') + pa('M50 32v36M32 50h36', '', sk('#7d6431', .6)) + ci(50, 50, 3, '#1b3063') + rc(12, 12, 18, 6, WOOD, ' rx="1"') + rc(70, 12, 18, 6, WOOD, ' rx="1"') + plant(14, 84, 6) + plant(86, 84, 6); };
  S.seuil = function () { return rc(7, 7, 86, 86, 'url(#mp-f-fixe)') + glow(50, 30, 34) + ci(50, 26, 21, '#7d6431') + ci(50, 26, 19, '#c9a45c') + ci(50, 26, 15, '#2a2010') + [[-7, -7], [7, -7], [-7, 7], [7, 7]].map(function (p, i) { return ci(50 + p[0], 26 + p[1], 4.6, '#efe4c8', sk('#7d6431', 1)) + pa('M' + (50 + p[0]) + ' ' + (26 + p[1]) + 'l0 -3', '', sk('#2a2218', 1)); }).join('') + ci(50, 26, 2.2, BR2) + rugO(50, 70, 20, 12, '#1b3063', '#f0d08a'); };

  var FLOOR = { bains: 'mp-tiles', hall: 'mp-f-hall', escalier: 'mp-stone', cour: 'mp-pavers', cave: 'mp-stone', rotonde: 'mp-f-fixe', lunette: 'mp-f-mystere', buis: 'mp-f-jardin',
    cuisine: 'mp-tiles', salle_bal: 'mp-f-couloir', billard: 'mp-f-couloir', pigeonnier: 'mp-f-jardin', porte_fenetre: 'mp-f-chambre', trappe: 'mp-f-reserve',
    pied_cave: 'mp-f-souterrain', crypte: 'mp-f-souterrain', perron: 'mp-f-exterieur', belvedere: 'mp-f-exterieur', reservoir: 'mp-f-souterrain', ronces: 'mp-f-exterieur' };
  var NOROT = { couloir: 1, coude: 1, carrefour: 1, vestibule: 1, galerie: 1, passage: 1, monte_charge: 1, trappe: 1, courants: 1, galerie_voutee: 1, coude_sous: 1, croisee: 1, tunnel: 1,
    allee: 1, pelouse: 1, sentier: 1, kiosque: 1, etang: 1, pont: 1, belvedere: 1 };

  function glyphAt(name, x, y, s, c) {
    var k = s / 24;
    return '<g transform="translate(' + n(x - s / 2) + ' ' + n(y - s / 2) + ') scale(' + n(k * 100) / 100 + ')" fill="none" stroke="' + c + '" stroke-width="' + n(2 / k * 0.55) + '" stroke-linecap="round" stroke-linejoin="round">' + (G[name] || '') + '</g>';
  }

  /* ---------- tuile ---------- */
  var CAT_WALL = { chambre: '#1d2640', couloir: '#2a1d14', jardin: '#1f2a1c', boutique: '#2a2414', mystere: '#221a33', reserve: '#2a2218', piege: '#2e1714', fixe: '#2e2614', souterrain: '#141c1c', exterieur: '#0f1a12' };
  var LVL_WALL = { cave: '#121818', parc: '#0d170f' };
  function freeSide(doors) {
    var pref = [0, 2, 3, 1];
    for (var i = 0; i < 4; i++) if (!doors[pref[i]]) return pref[i];
    return -1;
  }
  function tile(id, doors, kinds, opts) {
    opts = opts || {};
    var room = (typeof PortesRooms !== 'undefined') ? PortesRooms.BY_ID[id] : null;
    var cat = room ? room.cat : 'couloir';
    var floor = FLOOR[id] || ('mp-f-' + cat);
    var wall = (room && (room.cat === 'fixe' || room.cat === 'piege') && room.lvl && LVL_WALL[room.lvl]) || CAT_WALL[cat] || '#2a2218';
    if (room && room.lvl === 'parc' && !FLOOR[id]) floor = 'mp-f-exterieur';
    if (room && room.lvl === 'cave' && !FLOOR[id]) floor = 'mp-f-souterrain';
    var o = '';
    // mur + sol
    o += rc(0, 0, 100, 100, wall);
    o += rc(7, 7, 86, 86, 'url(#' + floor + ')');
    // passages de porte (le sol traverse le mur)
    for (var d = 0; d < 4; d++) {
      if (!doors[d]) continue;
      var k = kinds ? kinds[d] : 'plain';
      if (k === 'open' || k === 'entry' || k === 'plain' || k === 'unexplored' || k === 'locked' || k === 'seal') o += gapRect(d, 'url(#' + floor + ')');
    }
    // décor
    var fn = S[id];
    if (fn) {
      var side = freeSide(doors), body = fn({ doors: doors, cat: cat, lit: !!opts.lit });
      if (NOROT[id]) o += body;
      else if (side <= 0) o += side < 0 ? g(body, 'translate(50 50) scale(.8) translate(-50 -50)') : body;
      else o += g(body, 'rotate(' + side * 90 + ' 50 50)');
    }
    // ombre portée intérieure + lumière
    o += rc(7, 7, 86, 86, 'none', sk('rgba(0,0,0,.42)', 3.2));
    o += rc(9.5, 9.5, 81, 81, 'none', sk('rgba(0,0,0,.16)', 3));
    o += rc(7, 7, 86, 86, opts.here ? 'url(#mp-lamp)' : 'url(#mp-light)');
    // arête claire du mur
    o += rc(6.5, 6.5, 87, 87, 'none', sk('rgba(255,236,200,.14)', .8));
    // portes
    for (d = 0; d < 4; d++) if (doors[d]) o += doorArt(d, kinds ? kinds[d] : 'plain');
    // portes vers rien (pour le carnet : rien), cadenas non tournés
    for (d = 0; d < 4; d++) if (doors[d] && kinds && kinds[d] === 'locked') { var p = DP[d]; o += lockS(p[0], p[1] + 1, 5.2, '#c9473f'); }
    return '<svg class="tile' + (opts.cls ? ' ' + opts.cls : '') + '" viewBox="0 0 100 100" aria-hidden="true">' + o + '</svg>';
  }
  var DP = [[50, 8], [92, 50], [50, 92], [8, 50]];
  function gapRect(d, fill) {
    if (d === 0) return rc(37, 0, 26, 8, fill);
    if (d === 1) return rc(92, 37, 8, 26, fill);
    if (d === 2) return rc(37, 92, 26, 8, fill);
    return rc(0, 37, 8, 26, fill);
  }
  function doorArt(d, k) {
    // dessiné pour le nord puis tourné
    var s = '';
    s += rc(33.5, 0, 3.6, 9.5, '#7d6431') + rc(62.9, 0, 3.6, 9.5, '#7d6431') + rc(34, 0, 2.4, 9, BR) + rc(63.6, 0, 2.4, 9, BR);
    if (k === 'unexplored') {
      s += rc(37, 9, 26, 12, 'url(#mp-spill)', ' class="spill"');
      s += rc(37.5, 1.2, 25, 6.4, '#6b4423') + rc(38.8, 2.4, 10.4, 4, '#7d5230') + rc(50.8, 2.4, 10.4, 4, '#7d5230') + ci(56.5, 4.4, 1.1, BR2) + rc(37.5, 7.2, 25, 1.4, '#ffd98a', ' opacity=".85"');
    } else if (k === 'locked') {
      s += rc(37.5, 1.2, 25, 6.4, '#4a2e18') + pa('M37.5 3h25M37.5 6h25', '', sk(IRON, 1.2)) + rc(37.5, 7.2, 25, 1, '#d9574d', ' opacity=".6"');
    } else if (k === 'wall') {
      s += rc(37, 0, 26, 8, 'url(#mp-brick)');
    } else if (k === 'seal') {
      s += rc(37, 9, 26, 14, 'url(#mp-spill)', ' class="spill"') + rc(37.5, 0.5, 25, 7, '#c9a45c') + ci(50, 4, 3, '#2a2010') + ci(50, 4, 1.2, BR2);
    } else if (k === 'entry') {
      s += pa('M44 12l6 7 6-7', '', sk(BR2, 2.6) + ' stroke-linecap="round" stroke-linejoin="round"') + rc(37, 0, 26, 1.6, BR2);
    } else {
      s += rc(37, 0.2, 26, 1.2, 'rgba(240,208,138,.35)');
    }
    return d ? g(s, 'rotate(' + d * 90 + ' 50 50)') : s;
  }

  /* ---------- définitions partagées ---------- */
  function defs() {
    return '<svg id="mp-defs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>' +
      '<radialGradient id="mp-light" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#ffd890" stop-opacity=".16"/><stop offset=".45" stop-color="#ffd890" stop-opacity="0"/><stop offset="1" stop-color="#050818" stop-opacity=".55"/></radialGradient>' +
      '<radialGradient id="mp-lamp" cx="50%" cy="50%" r="65%"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".42"/><stop offset=".5" stop-color="#ffcf70" stop-opacity=".1"/><stop offset="1" stop-color="#050818" stop-opacity=".35"/></radialGradient>' +
      '<radialGradient id="mp-glow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="mp-pit"><stop offset="0" stop-color="#000"/><stop offset=".8" stop-color="#1a1008"/><stop offset="1" stop-color="#3a2410"/></radialGradient>' +
      '<linearGradient id="mp-spill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a" stop-opacity=".7"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></linearGradient>' +
      pat('mp-f-chambre', 12, 12, rc(0, 0, 12, 12, '#2a3d6c') + pa('M6 .8L11.2 6 6 11.2.8 6z', '', sk('#36508c', .8)) + ci(6, 6, 1.1, '#5a78bc') + ci(0, 0, .8, '#c9a45c') + ci(12, 0, .8, '#c9a45c') + ci(0, 12, .8, '#c9a45c') + ci(12, 12, .8, '#c9a45c')) +
      pat('mp-f-couloir', 24, 8, rc(0, 0, 24, 8, '#7a4a26') + rc(0, 0, 24, 4, '#87552c') + pa('M0 4h24M0 8h24M9 0v4M21 4v4M3 4v4', '', sk('#4f2f16', .6)) + pa('M2 1.5h5M12 5.5h6', '', sk('rgba(255,220,170,.12)', .6))) +
      pat('mp-f-jardin', 14, 14, rc(0, 0, 14, 14, '#2e5a31') + pa('M2 5l1-3M3.2 5l.8-3.4M9 12l1-3M10.2 12l.8-3.4M11.5 5l-1-2.4M6 9.5l-.8-2.6', '', sk('#4c8848', .8) + ' stroke-linecap="round"') + ci(12, 12.5, .7, '#e8d36a') + ci(4.5, 11.5, .6, '#e8a0c8')) +
      pat('mp-f-boutique', 12, 12, rc(0, 0, 12, 12, '#a38f66') + rc(0, 0, 6, 6, '#7a6745') + rc(6, 6, 6, 6, '#7a6745') + rc(0, 0, 12, 12, 'none', sk('rgba(0,0,0,.15)', .4))) +
      pat('mp-f-mystere', 16, 16, rc(0, 0, 16, 16, '#2a1f45') + pa('M8 0L16 8 8 16 0 8z', '', sk('#3d2d63', .8)) + pa('M8 5.6l.7 1.7 1.7.7-1.7.7L8 10.4l-.7-1.7L5.6 8l1.7-.7z', '#c9a45c') + ci(2, 2, .5, '#c9a6f2')) +
      pat('mp-f-reserve', 9, 30, rc(0, 0, 9, 30, '#6b5537') + rc(0, 0, 4.5, 30, '#735c3c') + pa('M0 0v30M4.5 0v30M0 18h4.5M4.5 7h4.5', '', sk('#3f3020', .6)) + ci(2.2, 3, .5, '#2a2018') + ci(6.7, 25, .5, '#2a2018')) +
      pat('mp-f-piege', 20, 20, rc(0, 0, 20, 20, '#4a2a26') + pa('M0 0h11v9H0zM11 0h9v13h-9zM0 9h7v11H0zM7 9h4v4H7zM7 13h13v7H7z', '#553230', sk('#2a1614', .7)) + pa('M3 3l3 4 2-1M14 15l3 2', '', sk('#1e0e0c', .5))) +
      pat('mp-f-fixe', 14, 14, rc(0, 0, 14, 14, '#d8cba6') + rc(0, 0, 7, 7, '#c4b48a') + rc(7, 7, 7, 7, '#c4b48a') + pa('M0 0l14 14', '', sk('rgba(255,255,255,.18)', .5))) +
      pat('mp-f-hall', 20, 20, rc(0, 0, 20, 20, '#e2d6b4') + pa('M10 0L20 10 10 20 0 10z', '#1d2c55') + pa('M10 3L17 10 10 17 3 10z', '#e2d6b4') + ci(10, 10, 1.5, '#c9a45c')) +
      pat('mp-tiles', 8, 8, rc(0, 0, 8, 8, '#dfe8ee') + rc(0, 0, 8, 8, 'none', sk('#9fb4c2', .5)) + rc(3, 3, 2, 2, '#7fa6c6')) +
      pat('mp-stone', 16, 12, rc(0, 0, 16, 12, '#6e6758') + pa('M0 0h16M0 6h16M8 0v6M0 6v6M12 6v6', '', sk('#4a4438', .8))) +
      pat('mp-pavers', 10, 10, rc(0, 0, 10, 10, '#4a5a3c') + rc(.6, .6, 4, 4, '#8a8272', ' rx="1"') + rc(5.4, .6, 4, 4, '#7d7666', ' rx="1"') + rc(.6, 5.4, 4, 4, '#7d7666', ' rx="1"') + rc(5.4, 5.4, 4, 4, '#8a8272', ' rx="1"')) +
      pat('mp-water', 20, 10, rc(0, 0, 20, 10, '#244a6a') + pa('M0 5q5-3 10 0t10 0', '', sk('#3f6e96', 1)) + pa('M2 1.5q3-1.5 6 0', '', sk('rgba(200,230,255,.3)', .6))) +
      pat('mp-glass', 21.5, 21.5, rc(0, 0, 21.5, 21.5, '#2c5638') + rc(0, 0, 21.5, 21.5, 'none', sk('rgba(220,240,230,.35)', 1)) + pa('M3 6l5-4', '', sk('rgba(255,255,255,.22)', 1))) +
      pat('mp-brick', 8, 4, rc(0, 0, 8, 4, '#5a3a2c') + pa('M0 2h8M4 0v2M0 2v2M8 2v2', '', sk('#2a1a14', .5))) +
      pat('mp-f-souterrain', 18, 12, rc(0, 0, 18, 12, '#3a4442') + rc(0, 0, 9, 6, '#424d4a') + rc(9, 6, 9, 6, '#36403e') + pa('M0 0h18M0 6h18M9 0v6M0 6v6M13 6v6M4 6v6', '', sk('#1e2625', .7)) + ci(14, 3, .6, 'rgba(120,200,190,.25)')) +
      pat('mp-f-exterieur', 16, 16, rc(0, 0, 16, 16, '#1f3d24') + pa('M2 6l1-3M3.4 6l.8-3.2M10 14l1-3M11.4 14l.8-3.2M13 6l-1-2.6M6 11l-.8-2.6', '', sk('#36663a', .8) + ' stroke-linecap="round"') + ci(13, 13, .6, '#cfe0a0') + ci(5, 2, .5, '#9fc3ff')) +
      pat('mp-stars', 25, 25, rc(0, 0, 25, 25, '#121a3a') + ci(4, 6, .6, '#fff') + ci(17, 3, .4, '#fff') + ci(12, 15, .7, '#f0d08a') + ci(21, 20, .5, '#fff') + ci(6, 21, .4, '#9fc3ff')) +
      '</defs></svg>';
  }
  function pat(id, w, h, body) { return '<pattern id="' + id + '" width="' + w + '" height="' + h + '" patternUnits="userSpaceOnUse">' + body + '</pattern>'; }

  /* ---------- personnage ---------- */
  function token() {
    return '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<ellipse cx="20" cy="33" rx="10" ry="3.6" fill="rgba(0,0,0,.45)"/>' +
      '<circle cx="20" cy="20" r="17" fill="url(#mp-glow)"/>' +
      '<g class="tk-body">' +
      '<path d="M11 31c0-9 3.5-15 9-15s9 6 9 15z" fill="#2a3d6c" stroke="#0b1530" stroke-width="1.4"/>' +
      '<path d="M15 31c0-7 2-11 5-11s5 4 5 11z" fill="#3a5490"/>' +
      '<circle cx="20" cy="13" r="6" fill="#efe4c8" stroke="#0b1530" stroke-width="1.4"/>' +
      '<path d="M14.2 12.5a6 6 0 0 1 11.6 0c-1.5-1.6-3.4-2.4-5.8-2.4s-4.3.8-5.8 2.4z" fill="#3d2513"/>' +
      '<g class="tk-lamp"><path d="M29 18v5" stroke="#7d6431" stroke-width="1.2"/><rect x="26.6" y="22.5" width="4.8" height="6" rx="1.2" fill="#f0d08a" stroke="#7d6431" stroke-width="1"/><circle cx="29" cy="25.5" r="5.5" fill="#ffd27a" opacity=".35"/></g>' +
      '</g></svg>';
  }

  /* ---------- façade de l'écran titre ---------- */
  function facade() {
    var win = function (x, y, lit) { return '<rect x="' + x + '" y="' + y + '" width="9" height="14" rx="4.5" fill="' + (lit ? 'url(#tw)' : '#0d1736') + '" stroke="#c9a45c" stroke-opacity=".5" stroke-width=".8"/>' + (lit ? '<path d="M' + (x + 4.5) + ' ' + y + 'v14M' + x + ' ' + (y + 7) + 'h9" stroke="#3a2a10" stroke-width=".6"/>' : ''); };
    var s = '<svg class="facade" viewBox="0 0 320 190" aria-hidden="true"><defs>' +
      '<linearGradient id="tw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6a8"/><stop offset="1" stop-color="#e09a3a"/></linearGradient>' +
      '<linearGradient id="tf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a55"/><stop offset="1" stop-color="#0b1530"/></linearGradient>' +
      '<radialGradient id="tm"><stop offset="0" stop-color="#fff6d8"/><stop offset=".6" stop-color="#f0d08a" stop-opacity=".25"/><stop offset="1" stop-color="#f0d08a" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<circle cx="258" cy="36" r="34" fill="url(#tm)"/><circle cx="258" cy="36" r="13" fill="#fff3cf"/><circle cx="263" cy="32" r="12" fill="#152452" opacity=".9"/>' +
      '<g fill="#fff" opacity=".8"><circle cx="30" cy="22" r=".9"/><circle cx="70" cy="40" r=".7"/><circle cx="120" cy="14" r="1"/><circle cx="200" cy="26" r=".7"/><circle cx="300" cy="80" r=".8"/><circle cx="16" cy="70" r=".6"/></g>' +
      '<path d="M40 190V92l30-24 30 24v98z" fill="url(#tf)" stroke="#c9a45c" stroke-opacity=".55"/>' +
      '<path d="M220 190V92l30-24 30 24v98z" fill="url(#tf)" stroke="#c9a45c" stroke-opacity=".55"/>' +
      '<path d="M95 190V78l65-46 65 46v112z" fill="url(#tf)" stroke="#c9a45c" stroke-opacity=".7"/>' +
      '<path d="M150 40V20h8v15" fill="#0e1a3d" stroke="#c9a45c" stroke-opacity=".5"/>' +
      '<circle cx="160" cy="70" r="11" fill="none" stroke="#c9a45c" stroke-width="1.6"/><circle cx="160" cy="70" r="7" fill="url(#tw)" opacity=".85"/><path d="M160 63v14M153 70h14" stroke="#3a2a10" stroke-width=".8"/>' +
      win(110, 96, true) + win(128, 96, false) + win(183, 96, true) + win(201, 96, true) + win(110, 126, false) + win(201, 126, true) +
      win(56, 104, false) + win(76, 104, true) + win(236, 104, true) + win(256, 104, false) + win(56, 136, true) + win(256, 136, true) +
      '<path d="M146 190v-34a14 14 0 0 1 28 0v34z" fill="#3a2410" stroke="#c9a45c" stroke-width="1.4"/><path d="M146 190v-34a14 14 0 0 1 28 0v34" fill="none" stroke="#ffd98a" stroke-opacity=".35" stroke-width="5"/>' +
      '<circle cx="168" cy="174" r="1.6" fill="#f0d08a"/>' +
      '<path d="M0 190c40-10 80-8 120-4M200 186c40-6 80-6 120 4" stroke="#1d2c55" stroke-width="8" fill="none"/>' +
      '</svg>';
    return s;
  }

  function hasArt(id) { return typeof S[id] === 'function'; }
  return { G: G, glyph: glyph, res: res, tile: tile, hasArt: hasArt, defs: defs, token: token, facade: facade, glyphAt: glyphAt };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = PortesArt;
