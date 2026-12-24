/* Cuisine Panique — affichage (kit Party3D). Rien n'est exécuté au chargement, sauf la définition des dessins. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', C = null, S = null;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ================================ dessins 2D (tickets, bulles, règles) ================================ */
  var K = 'stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
  var ICO = {
    sa: '<path d="M24 42C10 42 5 33 8 25C4 18 12 9 19 11C23 4 33 6 34 12C43 12 45 22 40 27C43 36 35 43 24 42Z" fill="#7BCB4E" ' + K + '/><path d="M24 39V18M24 30L15 23M24 27L33 20" fill="none" stroke="#3E8E3A" stroke-width="2.6" stroke-linecap="round"/>',
    ch: '<path d="M17 5H32V25C32 28 34 29 38 31C45 35 42 43 35 43H22C16 43 15 38 16 33Z" fill="#FF7FB0" ' + K + '/><path d="M17 12H32M17 20H32" stroke="#fff" stroke-width="4"/><path d="M17 5H32V25C32 28 34 29 38 31C45 35 42 43 35 43H22C16 43 15 38 16 33Z" fill="none" ' + K + '/><path d="M36 42C34 38 37 34 41 34" fill="none" ' + K + '/>',
    pa: '<path d="M5 24C5 12 14 7 24 7S43 12 43 24Z" fill="#F0A347" ' + K + '/><path d="M5 31H43V35C43 40 39 41 36 41H12C8 41 5 40 5 35Z" fill="#F7C67E" ' + K + '/><path d="M15 15L18 13M25 13L28 12M33 18L36 17M22 20L25 19" ' + K + ' stroke="#FFF1D2"/>',
    ca: '<path d="M6 27C10 30 15 27 19 25C14 20 15 8 25 8C34 8 37 16 33 23C41 26 43 41 28 42H18C9 42 5 35 6 27Z" fill="#FFD23F" ' + K + '/><path d="M33 15L43 18L34 22Z" fill="#FF8A3D" ' + K + '/><circle cx="27" cy="15" r="2.6" fill="' + INK + '"/><path d="M18 33C23 36 28 34 30 30" fill="none" ' + K + '/>',
    oe: '<path d="M24 5C34 5 41 19 41 28C41 38 34 44 24 44S7 38 7 28C7 19 14 5 24 5Z" fill="#9B5DE5" ' + K + '/><circle cx="18" cy="19" r="4" fill="#2EE6A8"/><circle cx="31" cy="25" r="5" fill="#2EE6A8"/><circle cx="18" cy="34" r="4.5" fill="#2EE6A8"/>',
    pi: '<path d="M33 12C40 20 36 41 8 43C6 43 6 40 8 40C20 37 22 27 21 18C20 10 29 7 33 12Z" fill="#F0423C" ' + K + '/><path d="M28 10C28 6 31 4 35 4" fill="none" stroke="#2F8F3A" stroke-width="5" stroke-linecap="round"/><path d="M28 15C31 20 30 27 27 31" fill="none" stroke="#FFB0A8" stroke-width="2.6" stroke-linecap="round"/>',
    cx: '<path d="M18 44V12C18 5 30 5 30 12V44Z" fill="#3FB56B" ' + K + '/><path d="M18 31H13C8 31 8 26 8 21M30 27H35C40 27 40 22 40 17" fill="none" stroke="' + INK + '" stroke-width="9" stroke-linecap="round"/><path d="M19 31H13C8 31 8 26 8 21M29 27H35C40 27 40 22 40 17" fill="none" stroke="#3FB56B" stroke-width="4.5" stroke-linecap="round"/><path d="M24 14V18M24 24V28M24 34V38" stroke="#DFFFE0" stroke-width="2.6" stroke-linecap="round"/><circle cx="24" cy="7" r="3.6" fill="#FF7FB0" ' + K + '/>',
    gl: '<path d="M13 24L24 45L35 24Z" fill="#E8A65A" ' + K + '/><path d="M17 31L30 34M31 31L20 37" stroke="#B87430" stroke-width="2"/><circle cx="17" cy="19" r="9" fill="#FFB3D1" ' + K + '/><circle cx="31" cy="19" r="9" fill="#FFF6E3" ' + K + '/><circle cx="24" cy="11" r="8.5" fill="#9BE3F0" ' + K + '/>',
    pe: '<circle cx="23" cy="25" r="18" fill="#FF6FA5" ' + K + '/><path d="M9 17C18 14 30 18 38 30M6 26C16 22 26 27 32 40M16 9C26 10 36 16 40 24M28 8C20 16 14 28 14 40" fill="none" stroke="#C93A78" stroke-width="2.6" stroke-linecap="round"/><path d="M36 38C41 45 45 40 46 44" fill="none" ' + K + '/>',
    fr: '<path d="M4 30L34 10C41 13 44 20 44 27V41H4Z" fill="#FFC531" ' + K + '/><path d="M4 30H44" ' + K + '/><circle cx="15" cy="36" r="3" fill="#E08E0B"/><circle cx="29" cy="35" r="3.6" fill="#E08E0B"/><circle cx="32" cy="21" r="3" fill="#E08E0B"/>',
    sv: '<rect x="6" y="20" width="33" height="20" rx="7" fill="#63C7F2" ' + K + '/><path d="M13 29H31" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><circle cx="35" cy="14" r="7" fill="#E4F7FF" ' + K + '/><circle cx="21" cy="11" r="5" fill="#E4F7FF" ' + K + '/><circle cx="43" cy="26" r="3" fill="#E4F7FF" ' + K + '/>',
    po: '<path d="M10 28C5 34 8 40 4 43M17 32C13 38 17 42 13 45M31 32C35 38 31 42 35 45M38 28C43 34 40 40 44 43M24 33V44" fill="none" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/><path d="M10 28C5 34 8 40 4 43M17 32C13 38 17 42 13 45M31 32C35 38 31 42 35 45M38 28C43 34 40 40 44 43M24 33V44" fill="none" stroke="#E8604C" stroke-width="3.6" stroke-linecap="round"/><path d="M8 25C8 12 14 4 24 4S40 12 40 25C40 33 32 35 24 35S8 33 8 25Z" fill="#E8604C" ' + K + '/><circle cx="18" cy="22" r="3" fill="#fff"/><circle cx="30" cy="22" r="3" fill="#fff"/><path d="M13 16L20 19M35 16L28 19" ' + K + '/><path d="M20 30Q24 27 28 30" fill="none" ' + K + '/>',
    plate: '<ellipse cx="24" cy="27" rx="21" ry="12" fill="#fff" ' + K + '/><ellipse cx="24" cy="26" rx="12" ry="6" fill="#DCE9F7" stroke="#8FB3DB" stroke-width="2"/>'
  };
  // pastille d'étape : couteau (coupé), flamme (cuit), hélice (mixé)
  var BADGE = {
    C: '<circle cx="37" cy="37" r="10.5" fill="#fff" stroke="' + INK + '" stroke-width="2.2"/><path d="M31 42L41 30C43 34 41 38 36 41Z" fill="#7FA8D8" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/><path d="M31.5 42.5L33.5 40" stroke="#8B4A20" stroke-width="3.6" stroke-linecap="round"/>',
    K: '<circle cx="37" cy="37" r="10.5" fill="#FFE98A" stroke="' + INK + '" stroke-width="2.2"/><path d="M37 28C38 32 43 34 43 39S39 45 37 45S31 43 31 39S34 35 34 32C35 33 36 33 37 28Z" fill="#FF5A2C" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>',
    M: '<circle cx="37" cy="37" r="10.5" fill="#C9F7DC" stroke="' + INK + '" stroke-width="2.2"/><path d="M37 37C31 35 32 29 35 29S38 33 37 37C39 31 45 33 45 36S40 39 37 37C42 40 40 45 37 45S34 41 37 37" fill="#16A870" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>'
  };
  function ico(x, sz) { // x = 'saC' (ingrédient + étape) ou 'plate'
    var k = ICO[x] ? x : x.slice(0, 2), s = ICO[x] ? '' : x.charAt(2);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="' + (sz || 24) + '" height="' + (sz || 24) + '">' + (s && BADGE[s] ? '<g transform="translate(-2 -2) scale(.92)">' + ICO[k] + '</g>' + BADGE[s] : ICO[k]) + '</svg>';
  }
  // plat terminé : dessins empilés sur l'assiette
  function dish(r, sz) {
    var c = C.REC[r].c, bun = c.indexOf('paR') >= 0, out = '<ellipse cx="32" cy="50" rx="28" ry="10" fill="#fff" ' + K + '/>';
    function put(k, x, y, s) { return '<g transform="translate(' + (x - 24 * s) + ' ' + (y - 24 * s) + ') scale(' + s + ')">' + ICO[k] + '</g>'; }
    if (bun) {
      var mid = c.filter(function (x) { return x !== 'paR'; });
      out += '<path d="M12 46H52V49C52 54 48 54 46 54H18C14 54 12 53 12 49Z" fill="#F7C67E" ' + K + '/>';
      mid.forEach(function (x, i) { out += put(x.slice(0, 2), mid.length > 1 ? 20 + i * (24 / (mid.length - 1)) : 32, 35 + (i % 2) * 2, mid.length > 2 ? 0.52 : 0.62); });
      out += '<path d="M11 25C12 13 21 8 32 8S52 13 53 25Z" fill="#F0A347" ' + K + '/><path d="M22 16L25 14M34 13L37 13M43 18L46 18" ' + K + ' stroke="#FFF1D2"/>';
    } else c.forEach(function (x, i) { out += put(x.slice(0, 2), c.length === 2 ? 22 + i * 20 : 17 + i * 15, c.length === 3 && i === 1 ? 24 : 32, c.length === 3 ? 0.66 : 0.8); });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="' + (sz || 40) + '" height="' + (sz || 40) + '">' + out + '</svg>';
  }

  /* ================================ objets 3D ================================ */
  // chaque fonction ajoute l'objet centré en (x, y, z), ~0,55 de large, posé sur y
  function builders(G, m) {
    var o = {};
    function bun(M, x, y, z, s, top) {
      if (!top) M.add(G.cyl10, m(x, y + 0.05 * s, z, 0.56 * s, 0.1 * s, 0.56 * s), '#F7C67E', '#D98C3A');
      else { M.add(G.ico1, m(x, y + 0.06 * s, z, 0.6 * s, 0.42 * s, 0.6 * s), '#F0A347', '#D9822B'); [[0, 0], [0.13, 0.08], [-0.12, 0.1], [0.05, -0.14], [-0.14, -0.08]].forEach(function (p) { M.add(G.box, m(x + p[0] * s, y + (0.262 - (p[0] * p[0] + p[1] * p[1]) * 1.4) * s, z + p[1] * s, 0.05 * s, 0.02 * s, 0.03 * s, 0, p[0] * 9, 0), '#FFF6DC'); }); }
    }
    o.bun = bun;
    o.saR = function (M, x, y, z, s) { M.add(G.ico1, m(x, y + 0.24 * s, z, 0.5 * s), '#8ADB5A', '#5DB13B'); for (var i = 0; i < 5; i++) { var a = i * 1.257; M.add(G.sph, m(x + Math.cos(a) * 0.2 * s, y + 0.17 * s, z + Math.sin(a) * 0.2 * s, 0.28 * s, 0.34 * s, 0.12 * s, 0.25, -a + 1.57, 0), i % 2 ? '#6CC644' : '#A6E873', '#4FA032'); } };
    o.saC = function (M, x, y, z, s) { for (var i = 0; i < 9; i++) M.add(G.box, m(x + Math.sin(i * 2.4) * 0.17 * s, y + (0.05 + (i % 3) * 0.05) * s, z + Math.cos(i * 1.7) * 0.15 * s, 0.24 * s, 0.05 * s, 0.09 * s, 0.2, i, 0.2), i % 2 ? '#A6E873' : '#6CC644', '#4FA032'); };
    o.chR = function (M, x, y, z, s) {
      ['#FF7FB0', '#FFFFFF', '#FF7FB0', '#FFFFFF'].forEach(function (c, i) { M.add(G.cyl10, m(x - 0.08 * s, y + (0.5 - i * 0.095) * s, z, 0.25 * s, 0.1 * s, 0.25 * s), c, c === '#FFFFFF' ? '#E8E4F0' : '#E85A94'); });
      M.add(G.sph, m(x + 0.03 * s, y + 0.12 * s, z, 0.5 * s, 0.26 * s, 0.28 * s), '#FF7FB0', '#E85A94'); M.add(G.sph, m(x + 0.2 * s, y + 0.12 * s, z, 0.2 * s, 0.24 * s, 0.26 * s), '#5B3FD1');
    };
    o.chC = function (M, x, y, z, s) { [[-0.14, -0.08], [0.12, -0.1], [0, 0.12], [-0.02, -0.02]].forEach(function (p, i) { M.add(G.tor, m(x + p[0] * s, y + (0.07 + (i === 3 ? 0.1 : 0)) * s, z + p[1] * s, 0.22 * s, 0.22 * s, 0.4 * s, 1.57 + i * 0.1, 0, i), i % 2 ? '#FFFFFF' : '#FF7FB0', i % 2 ? '#E8E4F0' : '#E85A94'); }); };
    o.paR = function (M, x, y, z, s) { bun(M, x, y, z, s); bun(M, x, y + 0.1 * s, z, s, 1); };
    o.caR = function (M, x, y, z, s, c, d) {
      c = c || '#FFD23F'; d = d || '#EFAE1C';
      M.add(G.sph, m(x - 0.03 * s, y + 0.17 * s, z, 0.52 * s, 0.32 * s, 0.4 * s), c, d); M.add(G.sph, m(x + 0.13 * s, y + 0.4 * s, z, 0.29 * s), c, d); M.add(G.cone8, m(x - 0.29 * s, y + 0.25 * s, z, 0.18 * s, 0.2 * s, 0.18 * s, 0, 0, 0.9), c, d);
      M.add(G.cone8, m(x + 0.31 * s, y + 0.38 * s, z, 0.15 * s, 0.17 * s, 0.17 * s, 0, 0, -1.57), '#FF8A3D'); [-1, 1].forEach(function (q) { M.add(G.sph, m(x + 0.2 * s, y + 0.46 * s, z + q * 0.1 * s, 0.07 * s), INK); });
    };
    o.caK = function (M, x, y, z, s) { o.caR(M, x, y, z, s, '#C9772B', '#9A5216'); [-0.12, 0, 0.12].forEach(function (d) { M.add(G.box, m(x + d * s, y + 0.325 * s, z, 0.035 * s, 0.03 * s, 0.26 * s, 0, 0.5, 0), '#5C2C0C'); }); };
    o.oeR = function (M, x, y, z, s) { M.add(G.ico1, m(x, y + 0.27 * s, z, 0.42 * s, 0.56 * s, 0.42 * s), '#A66BF0', '#7B3FD0'); [[0.13, 0.36, 0.14], [-0.14, 0.32, 0.13], [0.02, 0.46, 0.1], [0, 0.2, 0.21], [-0.12, 0.44, -0.06], [0.18, 0.2, -0.03]].forEach(function (p) { M.add(G.ico, m(x + p[0] * s, y + p[1] * s, z + p[2] * s, 0.11 * s), '#2EE6A8', '#1FBF8B'); }); };
    o.oeK = function (M, x, y, z, s) { M.add(G.cyl10, m(x, y + 0.03 * s, z, 0.58 * s, 0.05 * s, 0.5 * s), '#FFFFFF', '#E6E0F2'); M.add(G.cyl10, m(x + 0.15 * s, y + 0.03 * s, z + 0.13 * s, 0.34 * s, 0.05 * s, 0.3 * s), '#FFFFFF', '#E6E0F2'); M.add(G.sph, m(x, y + 0.08 * s, z, 0.28 * s, 0.2 * s, 0.28 * s), '#B07BFF', '#8B4BE0'); };
    o.piR = function (M, x, y, z, s) { for (var i = 0; i < 5; i++) M.add(G.sph, m(x + (-0.2 + i * 0.1) * s, y + (0.1 + Math.abs(i - 2) * 0.02) * s, z + Math.sin(i * 0.8) * 0.08 * s, (0.1 + i * 0.03) * s, (0.1 + i * 0.03) * s, (0.1 + i * 0.028) * s), '#F0423C', '#C4231F'); M.add(G.cyl10, m(x + 0.3 * s, y + 0.15 * s, z, 0.07 * s, 0.16 * s, 0.07 * s, 0, 0, -1), '#2F8F3A'); };
    o.piC = function (M, x, y, z, s) { for (var i = 0; i < 6; i++) M.add(G.tor, m(x + Math.sin(i * 2.1) * 0.16 * s, y + (0.05 + (i % 2) * 0.05) * s, z + Math.cos(i * 2.1) * 0.14 * s, 0.15 * s, 0.15 * s, 0.28 * s, 1.57, 0.15 * i, 0), '#FF5A4F', '#C4231F'); };
    o.cxR = function (M, x, y, z, s) {
      M.add(G.cyl10, m(x, y + 0.07 * s, z, 0.32 * s, 0.14 * s, 0.32 * s), '#E07A3A', '#B9571E'); M.add(G.sph, m(x, y + 0.34 * s, z, 0.28 * s, 0.5 * s, 0.28 * s), '#4FC97C', '#2F9A57');
      M.add(G.sph, m(x + 0.18 * s, y + 0.34 * s, z, 0.14 * s, 0.24 * s, 0.14 * s), '#4FC97C', '#2F9A57'); M.add(G.sph, m(x - 0.17 * s, y + 0.4 * s, z, 0.13 * s, 0.2 * s, 0.13 * s), '#4FC97C', '#2F9A57'); M.add(G.ico, m(x, y + 0.6 * s, z, 0.14 * s, 0.1 * s, 0.14 * s), '#FF7FB0');
      [[0.05, 0.3, 0.13], [-0.07, 0.42, 0.11], [0.03, 0.5, 0.09]].forEach(function (p) { M.add(G.box, m(x + p[0] * s, y + p[1] * s, z + p[2] * s, 0.05 * s, 0.015 * s, 0.05 * s, 0.8, 0.8, 0), '#F4FFE8'); });
    };
    o.cxM = function (M, x, y, z, s) { M.add(G.cyl10, m(x, y + 0.17 * s, z, 0.28 * s, 0.34 * s, 0.28 * s), '#7BE495', '#58C878'); M.add(G.cyl10, m(x, y + 0.35 * s, z, 0.31 * s, 0.04 * s, 0.31 * s), '#D6FFE0', '#BFF0CC'); M.add(G.cyl10, m(x + 0.05 * s, y + 0.46 * s, z, 0.045 * s, 0.32 * s, 0.045 * s, 0, 0, -0.3), '#FF4F9A'); M.add(G.ico, m(x - 0.1 * s, y + 0.4 * s, z + 0.03 * s, 0.12 * s), '#FF7FB0'); };
    o.glR = function (M, x, y, z, s) { M.add(G.cone8, m(x, y + 0.15 * s, z, 0.3 * s, 0.32 * s, 0.3 * s, Math.PI, 0, 0), '#E8A65A', '#C27E34'); M.add(G.sph, m(x - 0.1 * s, y + 0.36 * s, z, 0.25 * s), '#FFB3D1', '#F58FB8'); M.add(G.sph, m(x + 0.11 * s, y + 0.36 * s, z, 0.25 * s), '#FFF6E3', '#EBDDBB'); M.add(G.sph, m(x, y + 0.52 * s, z, 0.25 * s), '#9BE3F0', '#6CC6D8'); M.add(G.ico, m(x, y + 0.67 * s, z, 0.1 * s), '#F0423C'); };
    o.peR = function (M, x, y, z, s) { M.add(G.ico1, m(x, y + 0.25 * s, z, 0.5 * s), '#FF6FA5', '#D9407F'); [[0, 0.3, 0], [1.1, 0, 0.6], [0.5, 1.1, 0], [1.5, 0.3, 0.9]].forEach(function (r, i) { M.add(G.tor, m(x, y + 0.25 * s, z, 0.45 * s, 0.45 * s, 0.13 * s, r[0], r[1], r[2]), i % 2 ? '#FFC1DA' : '#C93A78'); }); };
    o.peK = function (M, x, y, z, s) { for (var i = 0; i < 6; i++) M.add(G.tor, m(x + Math.sin(i * 1.9) * 0.08 * s, y + (0.07 + i * 0.045) * s, z + Math.cos(i * 1.9) * 0.08 * s, (0.42 - i * 0.045) * s, (0.42 - i * 0.045) * s, 0.35 * s, 1.57 + Math.sin(i) * 0.2, Math.cos(i) * 0.2, 0), i % 2 ? '#FF9CC2' : '#FF6FA5', '#D9407F'); };
    o.frR = function (M, x, y, z, s) { M.add(G.cyl6, m(x, y + 0.15 * s, z, 0.3 * s, 0.28 * s, 0.24 * s), '#FFD65A', '#FFB81F'); M.add(G.cyl10, m(x + 0.08 * s, y + 0.296 * s, z + 0.05 * s, 0.11 * s, 0.01, 0.11 * s), '#E08E0B'); M.add(G.cyl10, m(x - 0.12 * s, y + 0.296 * s, z - 0.05 * s, 0.09 * s, 0.01, 0.09 * s), '#E08E0B'); M.add(G.sph, m(x + 0.02 * s, y + 0.15 * s, z + 0.2 * s, 0.1 * s), '#E08E0B'); M.add(G.sph, m(x - 0.16 * s, y + 0.12 * s, z + 0.16 * s, 0.07 * s), '#E08E0B'); };
    o.frC = function (M, x, y, z, s) { [[-0.1, -0.06, 0.2], [0.09, -0.03, -0.3], [0, 0.1, 0.9]].forEach(function (p, i) { M.add(G.box, m(x + p[0] * s, y + (0.03 + i * 0.045) * s, z + p[1] * s, 0.32 * s, 0.04 * s, 0.3 * s, 0, p[2], 0.05), '#FFD65A', '#F5A90F'); M.add(G.cyl10, m(x + (p[0] + 0.05) * s, y + (0.053 + i * 0.045) * s, z + p[1] * s, 0.07 * s, 0.006, 0.07 * s), '#E08E0B'); }); };
    o.svR = function (M, x, y, z, s) { M.add(G.box, m(x, y + 0.13 * s, z, 0.5 * s, 0.22 * s, 0.32 * s, 0, 0.3, 0), '#7AD3F7', '#3FA9DC'); M.add(G.box, m(x, y + 0.245 * s, z, 0.32 * s, 0.02, 0.14 * s, 0, 0.3, 0), '#FFFFFF'); [[0.2, 0.34, 0.06, 0.18], [-0.12, 0.33, -0.06, 0.14], [0.05, 0.42, 0, 0.12]].forEach(function (p) { M.add(G.ico1, m(x + p[0] * s, y + p[1] * s, z + p[2] * s, p[3] * s), '#F2FCFF', '#CDEFFC'); }); };
    o.svC = function (M, x, y, z, s) { for (var i = 0; i < 5; i++) M.add(G.box, m(x + Math.sin(i * 2.5) * 0.15 * s, y + 0.07 * s, z + Math.cos(i * 2.5) * 0.13 * s, 0.14 * s, 0.13 * s, 0.14 * s, 0, i, 0), i % 2 ? '#B7E8FB' : '#7AD3F7', '#3FA9DC'); M.add(G.ico1, m(x, y + 0.2 * s, z, 0.15 * s), '#F2FCFF', '#CDEFFC'); };
    o.poR = function (M, x, y, z, s, c, d) {
      c = c || '#F0705C'; d = d || '#C9432F';
      for (var i = 0; i < 6; i++) { var a = i * 1.047; M.add(G.sph, m(x + Math.cos(a) * 0.2 * s, y + 0.07 * s, z + Math.sin(a) * 0.2 * s, 0.26 * s, 0.13 * s, 0.12 * s, 0, -a, 0.2), c, d); }
      M.add(G.ico1, m(x, y + 0.29 * s, z, 0.4 * s, 0.44 * s, 0.4 * s), c, d); [-1, 1].forEach(function (q) { M.add(G.sph, m(x + q * 0.08 * s, y + 0.27 * s, z + 0.18 * s, 0.1 * s), '#FFFFFF'); M.add(G.sph, m(x + q * 0.08 * s, y + 0.27 * s, z + 0.225 * s, 0.05 * s), INK); M.add(G.box, m(x + q * 0.09 * s, y + 0.35 * s, z + 0.2 * s, 0.13 * s, 0.03 * s, 0.03 * s, 0, 0, q * 0.45), INK); });
    };
    function tent(M, x, y, z, s, c, d) { for (var i = 0; i < 5; i++) { var px = x + Math.sin(i * 2.5) * 0.15 * s, pz = z + Math.cos(i * 2.5) * 0.14 * s; M.add(G.tor, m(px, y + 0.07 * s, pz, 0.17 * s, 0.17 * s, 0.4 * s, 1.57, 0, i), c, d); M.add(G.ico, m(px, y + 0.1 * s, pz, 0.09 * s), '#FFE0D6'); } }
    o.poC = function (M, x, y, z, s) { tent(M, x, y, z, s, '#F58E7C', '#D0533F'); };
    o.poK = function (M, x, y, z, s) { tent(M, x, y, z, s, '#C2502E', '#7E2A14'); M.add(G.sph, m(x, y + 0.16 * s, z, 0.24 * s, 0.2 * s, 0.24 * s), '#C2502E', '#7E2A14'); [-0.05, 0.05].forEach(function (q) { M.add(G.box, m(x + q * s, y + 0.26 * s, z, 0.025 * s, 0.02 * s, 0.18 * s), '#3E1208'); }); };
    o.B = function (M, x, y, z, s) { M.add(G.dode, m(x, y + 0.14 * s, z, 0.42 * s, 0.26 * s, 0.38 * s, 0.2, 0.5, 0), '#3A3442', '#221D2B'); M.add(G.ico, m(x + 0.15 * s, y + 0.2 * s, z + 0.08 * s, 0.2 * s), '#4C4556', '#2B2534'); M.add(G.ico, m(x - 0.1 * s, y + 0.25 * s, z, 0.1 * s), '#FF7A2E'); };
    function plate(M, x, y, z, s, dirty) { M.add(G.cyl10, m(x, y + 0.03 * s, z, 0.44 * s, 0.05 * s, 0.44 * s), '#2C5FA8'); M.add(G.cyl24, m(x, y + 0.055 * s, z, 0.4 * s, 0.03 * s, 0.4 * s), dirty ? '#C9A86A' : '#3F8FE8', '#2C5FA8'); M.add(G.cyl24, m(x, y + 0.075 * s, z, 0.32 * s, 0.01, 0.32 * s), dirty ? '#E6D9B8' : '#F4F8FF'); M.add(G.cyl24, m(x, y + 0.083 * s, z, 0.2 * s, 0.006, 0.2 * s), dirty ? '#A9793F' : '#C9DDF3'); if (dirty) M.add(G.ico, m(x + 0.08 * s, y + 0.09 * s, z, 0.14 * s, 0.05 * s, 0.1 * s), '#7A4E1E'); }
    o.plate = plate;
    o.X = function (M, x, y, z, s) { M.add(G.cyl10, m(x, y + 0.24 * s, z, 0.28 * s, 0.44 * s, 0.28 * s), '#FF4B4B', '#D92B2B'); M.add(G.sph, m(x, y + 0.46 * s, z, 0.28 * s, 0.18 * s, 0.28 * s), '#FF4B4B', '#D92B2B'); M.add(G.box, m(x, y + 0.6 * s, z, 0.1 * s, 0.12 * s, 0.1 * s), INK); M.add(G.cyl10, m(x + 0.16 * s, y + 0.56 * s, z + 0.06 * s, 0.06 * s, 0.32 * s, 0.06 * s, 0, 0, 1.2), '#3A3650'); M.add(G.box, m(x, y + 0.25 * s, z + 0.137 * s, 0.16 * s, 0.14 * s, 0.02 * s), '#FFFFFF'); };
    function one(M, x3, x, y, z, s) { if (x3.charAt(2) === 'B') o.B(M, x, y, z, s); else (o[x3] || o.B)(M, x, y, z, s); }
    o.any = function (M, code, x, y, z, s) {
      if (code === 'X') return o.X(M, x, y, z, s);
      if (code.charAt(0) !== 'P') return one(M, code, x, y, z, s);
      plate(M, x, y, z, s); var c = C.parts(code), b = c.indexOf('paR') >= 0, r = c.filter(function (q) { return q !== 'paR'; }), h = y + 0.09 * s;
      if (b) { bun(M, x, h, z, s * 0.95); h += 0.09 * s; r.forEach(function (q) { one(M, q, x, h, z, s * 0.78); h += (q === 'caK' ? 0.3 : 0.16) * s; }); if (r.length) bun(M, x, h - 0.02 * s, z, s * 0.95, 1); else bun(M, x, h, z, s * 0.95, 1); }
      else r.forEach(function (q, i) { var a = i * 6.283 / r.length + 0.5, d = r.length > 1 ? 0.15 * s : 0; one(M, q, x + Math.cos(a) * d, h, z + Math.sin(a) * d, s * (r.length > 1 ? 0.72 : 0.95)); });
    };
    return o;
  }

  /* ================================ cuisines ================================ */
  var LOOK = {
    mamie: { f1: '#FBEFD6', f2: '#EDB49A', c: '#6FAF93', cd: '#4F8D74', t: '#F2D29A', td: '#C99A55', w: '#F7C9A9', w2: '#E89F7C', trim: '#FFF6E3' },
    cloison: { f1: '#F4F6FC', f2: '#C3D0EC', c: '#3B4C92', cd: '#28356C', t: '#E9BE7C', td: '#B98A45', w: '#6478C4', w2: '#4A5CA3', trim: '#F2C24B' },
    usine: { f1: '#C9CED9', f2: '#B4BAC8', c: '#667085', cd: '#474F62', t: '#E3E8F0', td: '#9AA3B5', w: '#FFC13D', w2: '#E8A11C', trim: '#2E2A44' },
    bateau: { f1: '#E3AE73', f2: '#D39A5C', c: '#2E86C4', cd: '#1D6296', t: '#FAE9BF', td: '#CFA662', w: '#FFFFFF', w2: '#D5E6F2', trim: '#F0423C' },
    route: { f1: '#FFF3F7', f2: '#A9EBE1', c: '#FF6D9B', cd: '#D9447A', t: '#DCE6F2', td: '#9FB0C8', w: '#35C9BE', w2: '#1FA79C', trim: '#FFD23F' }
  };
  var TOP = 0.7; // hauteur des plans de travail

  // les lumières du kit saturent les teintes claires vues de haut : on assombrit un peu tout ce qui est fusionné
  function mg(v, f) { var M = v.merger(), a = M.add, sh = global.Party3D.shade; f = f == null ? -0.1 : f; M.add = function (g, m, c, s) { return a.call(M, g, m, sh(c, f), sh(s || c, f)); }; return M; }
  function scene(v, L, snap) {
    var T = v.THREE, G = v.geo, m = v.m4, P3 = global.Party3D, M = mg(v, -0.25), B = S.B, k = LOOK[L.id], W = L.W, D = L.D, hw = W / 2, hd = D / 2;
    var boat = L.id === 'bateau', R = P3.rng(77);
    // sol
    for (var r = 0; r < D; r++) for (var c = 0; c < W; c++) {
      var x = c - L.ox, z = r - L.oz, road = L.grid[r][c] === '~';
      if (road) { M.add(G.box, m(x, -0.06, z, 1, 0.1, 1), '#565468', '#3E3C50'); continue; }
      if (boat) { for (var q = 0; q < 3; q++) M.add(G.box, m(x, -0.05, z - 0.333 + q * 0.333, 1, 0.1, 0.31), (c * 3 + q + r) % 4 ? k.f1 : k.f2, '#B57F45'); continue; }
      M.add(G.box, m(x, -0.05, z, 0.97, 0.1, 0.97), (r + c) % 2 ? k.f1 : k.f2, P3.shade(k.f2, -0.25));
    }
    if (!boat) M.add(G.box, m(0, -0.14, 0, W + 0.5, 0.2, D + 0.5), P3.shade(k.f2, -0.3), P3.shade(k.cd, -0.2));
    if (L.road.length) { // la rue continue de chaque côté
      var z0 = L.road[0] - L.oz - 0.5, z1 = L.road[L.road.length - 1] - L.oz + 0.5, zm = (z0 + z1) / 2;
      M.add(G.box, m(0, -0.07, zm, 60, 0.11, z1 - z0 + 0.3), '#565468', '#3E3C50');
      for (var d = -28; d < 29; d += 1.6) if (Math.abs(d) > hw - 1 || Math.abs(d % 3.2) < 0.1) M.add(G.box, m(d, 0.0, zm, 0.8, 0.02, 0.09), '#FFD23F');
      for (var b = -2; b < 3; b++) for (var h = 0; h < 2; h++) M.add(G.box, m(b * 0.62, 0.004, z0 + 0.5 + h, 0.34, 0.02, 0.82), '#F3F1FA');
      [z0 - 0.02, z1 + 0.02].forEach(function (y) { M.add(G.box, m(0, 0.01, y, W, 0.1, 0.12), '#FFD23F', '#C99A12'); });
    }
    // postes
    var seeds = {};
    L.grid.forEach(function (row, r) {
      for (var c = 0; c < W; c++) {
        var t = row[c], x = c - L.ox, z = r - L.oz; if (t === '.' || t === '~' || t === 'g') continue;
        base(M, x, z, t, k);
        if (t === '#') corner(M, x, z, c, r);
        else if (C.isBin(t)) bin(M, x, z, L.bins[+t - 1]);
        else if (t === 'B') { M.add(G.box, m(x, TOP + 0.04, z, 0.78, 0.07, 0.62, 0, 0.05, 0), '#F0B56B', '#C07F35'); M.add(G.box, m(x + 0.33, TOP + 0.085, z - 0.12, 0.09, 0.03, 0.34), '#E9EFF8', '#9FB0C8'); M.add(G.box, m(x + 0.33, TOP + 0.09, z + 0.14, 0.07, 0.05, 0.2), '#8B2F2F'); }
        else if (t === 'F') { M.add(G.box, m(x, TOP + 0.01, z, 0.92, 0.04, 0.92), '#2E2A3E'); M.add(G.tor, m(x, TOP + 0.05, z, 0.66, 0.66, 0.3, 1.57, 0, 0), '#FF7A3D'); M.add(G.cyl10, m(x, TOP + 0.09, z, 0.76, 0.08, 0.76), '#5C5A72', '#3A384E'); M.add(G.cyl10, m(x, TOP + 0.135, z, 0.62, 0.012, 0.62), '#33303F'); M.add(G.box, m(x + 0.1, TOP + 0.1, z + 0.5, 0.1, 0.06, 0.34, 0, 0.2, 0), '#2A2636'); [-0.25, 0, 0.25].forEach(function (d) { M.add(G.cyl10, m(x + d, 0.52, z + 0.505, 0.1, 0.03, 0.1, 1.57, 0, 0), '#FF5A4F'); }); }
        else if (t === 'M') { M.add(G.cyl10, m(x, TOP + 0.1, z, 0.56, 0.2, 0.56), '#FF5D8F', '#C93A6B'); M.add(G.cyl10, m(x + 0.16, TOP + 0.12, z + 0.25, 0.1, 0.06, 0.1, 1.2, 0, 0), '#FFD23F'); }
        else if (t === 'S') { M.add(G.box, m(x, TOP + 0.03, z, 0.96, 0.05, 0.96), '#FFD23F', '#D99E12'); M.add(G.box, m(x, TOP + 0.06, z, 0.74, 0.02, 0.74), '#FFF2BF'); var o = L.grid[r][c - 1] === '.' ? 1 : -1; M.add(G.sph, m(x + 0.32 * o, TOP + 0.1, z - 0.3, 0.2, 0.2, 0.2), '#F2B705'); M.add(G.sph, m(x + 0.32 * o, TOP + 0.21, z - 0.3, 0.06), INK); for (var s = 0; s < 3; s++) M.add(G.box, m(x + o * 0.62, 1.5, z - 0.333 + s * 0.333, 0.7, 0.07, 0.335, 0, 0, -o * 0.35), s % 2 ? '#FFFFFF' : '#F0423C'); M.add(G.box, m(x + o * 0.9, 0.7, z, 0.06, 1.4, 0.06), '#8B5A2B'); }
        else if (t === 'E') { M.add(G.box, m(x, TOP + 0.01, z, 0.92, 0.06, 0.92), '#DCE6F0', '#9FB0C8'); M.add(G.box, m(x, TOP + 0.045, z + 0.05, 0.72, 0.01, 0.62), '#5CC3EE'); M.add(G.cyl10, m(x, TOP + 0.24, z - 0.36, 0.08, 0.42, 0.08), '#A8B6C8'); M.add(G.box, m(x, TOP + 0.45, z - 0.24, 0.08, 0.07, 0.3), '#C6D3E2'); [[0.2, 0.2], [-0.22, 0.1], [0.05, 0.28]].forEach(function (p) { M.add(G.ico1, m(x + p[0], TOP + 0.07, z + p[1], 0.16, 0.1, 0.16), '#FFFFFF'); }); }
        else if (t === 'P') { M.add(G.cyl10, m(x, TOP + 0.02, z, 0.78, 0.06, 0.78), '#2E8B57', '#1F6B40'); M.add(G.cyl10, m(x, TOP + 0.055, z, 0.6, 0.02, 0.6), '#16301F'); M.add(G.tor, m(x, TOP + 0.06, z, 0.72, 0.72, 0.4, 1.57, 0, 0), '#57C785', '#2E8B57'); }
        else if (t === 'X') { M.add(G.box, m(x, TOP + 0.02, z, 0.7, 0.05, 0.7), '#FF4B4B', '#B92020'); M.add(G.box, m(x, TOP + 0.05, z, 0.5, 0.02, 0.5), '#FFFFFF'); }
        else if (t === 'A') { M.add(G.box, m(x, TOP + 0.02, z, 0.86, 0.05, 0.86), '#BFE0F7', '#7FB2D8'); }
      }
    });
    function base(M, x, z, t, k) {
      if (t === 'v' || t === '^') { M.add(G.box, m(x, 0.33, z, 1, 0.6, 1), '#3A384E', '#2A2838'); M.add(G.box, m(x + (t === 'v' ? -0.46 : 0.46), 0.66, z, 0.09, 0.12, 1), '#FFC13D', '#C98A0E'); return; }
      var bin = C.isBin(t);
      M.add(G.box, m(x, TOP / 2 - 0.04, z, 1, TOP - 0.08, 1), t === 'F' ? '#4A475E' : bin ? '#B9763A' : k.c, t === 'F' ? '#35324A' : bin ? '#9A5E2A' : k.cd);
      if (t !== 'F' && !bin) M.add(G.box, m(x, TOP - 0.04, z, 1.02, 0.09, 1.02), k.t, k.td);
      if (t === '=' || t === '#') { M.add(G.box, m(x, 0.36, z + 0.505, 0.72, 0.36, 0.02), P3.shade(k.c, 0.12)); M.add(G.box, m(x, 0.48, z + 0.525, 0.2, 0.05, 0.03), k.trim); }
    }
    function bin(M, x, z, ing) {
      [[0, 0.46, 1, 0.08], [0, -0.46, 1, 0.08], [0.46, 0, 0.08, 1], [-0.46, 0, 0.08, 1]].forEach(function (p) { M.add(G.box, m(x + p[0], TOP - 0.02, z + p[1], p[2], 0.2, p[3]), '#E0A45C', '#B9763A'); });
      M.add(G.box, m(x, TOP - 0.08, z, 0.9, 0.06, 0.9), '#6E4318');
      B[ing + 'R'](M, x - 0.2, TOP - 0.06, z - 0.2, 0.74); B[ing + 'R'](M, x + 0.22, TOP - 0.06, z - 0.12, 0.74); B[ing + 'R'](M, x, TOP - 0.02, z + 0.2, 0.86);
    }
    function corner(M, x, z, c, r) {
      var n = (c * 5 + r * 3) % 4;
      if (n === 0) { M.add(G.cyl10, m(x, TOP + 0.13, z, 0.34, 0.26, 0.34), '#E07A3A', '#B9571E'); M.add(G.ico, m(x, TOP + 0.46, z, 0.56), '#5DB13B', '#3E8E3A'); M.add(G.ico, m(x + 0.16, TOP + 0.6, z, 0.3), '#7BCB4E', '#4FA032'); }
      else if (n === 1) { M.add(G.cyl10, m(x, TOP + 0.18, z, 0.56, 0.36, 0.56), '#D9DEE8', '#9AA3B5'); M.add(G.cyl10, m(x, TOP + 0.38, z, 0.6, 0.05, 0.6), '#C3CAD8'); M.add(G.sph, m(x, TOP + 0.44, z, 0.12), INK); }
      else if (n === 2) { for (var i = 0; i < 3; i++) M.add(G.cyl10, m(x - 0.24 + i * 0.24, TOP + 0.17, z, 0.18, 0.34, 0.18), ['#F0423C', '#FFD23F', '#9B5DE5'][i]), M.add(G.cyl10, m(x - 0.24 + i * 0.24, TOP + 0.36, z, 0.12, 0.06, 0.12), '#FFFFFF'); }
      else { M.add(G.box, m(x, TOP + 0.08, z, 0.56, 0.14, 0.4, 0, 0.3, 0), '#3A86FF', '#2560C0'); M.add(G.box, m(x, TOP + 0.21, z, 0.5, 0.11, 0.38, 0, -0.1, 0), '#FFD23F', '#D9A50E'); M.add(G.sph, m(x + 0.05, TOP + 0.35, z, 0.22), '#F0423C'); }
    }
    // mur du fond et ambiance
    var zb = -hd - 0.16;
    if (!boat) {
      M.add(G.box, m(0, 0.85, zb, W + 0.5, 1.9, 0.3), k.trim, k.w); M.add(G.box, m(0, 1.72, zb, W + 0.6, 0.16, 0.38), k.trim);
      M.add(G.box, m(0, 0.98, zb + 0.16, W + 0.4, 0.1, 0.05), k.w2);
      [-1, 1].forEach(function (q) { if (!L.road.length) M.add(G.box, m(q * (hw + 0.14), 0.3, 0, 0.22, 0.9, D + 0.3), k.trim, k.w2); });
    }
    if (L.id === 'mamie') {
      [-W * 0.3, W * 0.3].forEach(function (x) { M.add(G.box, m(x, 1.34, zb + 0.17, 1.7, 0.66, 0.04), '#BDE8FF'); M.add(G.box, m(x, 1.34, zb + 0.2, 0.06, 0.66, 0.04), '#FFFFFF'); [-1, 1].forEach(function (q) { M.add(G.box, m(x + q * 0.74, 1.36, zb + 0.22, 0.34, 0.74, 0.06), '#F0423C'); }); M.add(G.box, m(x, 1.68, zb + 0.23, 1.9, 0.14, 0.08), '#FFFFFF'); });
      for (var i = -1; i < 2; i++) { M.add(G.cyl10, m(i * 0.62, 1.4, zb + 0.22, 0.44, 0.06, 0.44, 1.57, 0, 0), ['#E07A3A', '#C96A2E', '#E8935A'][i + 1]); M.add(G.box, m(i * 0.62, 1.68, zb + 0.2, 0.06, 0.2, 0.04), '#5C3A1E'); }
    } else if (L.id === 'cloison') {
      for (i = -2; i < 3; i++) { M.add(G.box, m(i * W / 5.4, 1.35, zb + 0.18, 0.9, 0.6, 0.04), '#F2C24B'); M.add(G.box, m(i * W / 5.4, 1.35, zb + 0.2, 0.74, 0.46, 0.04), ['#FF7FB0', '#7BCB4E', '#FFF6E3', '#63C7F2', '#FF8A3D'][i + 2]); }
      [-1, 1].forEach(function (q) { M.add(G.cyl10, m(q * W * 0.28, 2.1, -0.5, 0.05, 1, 0.05), '#F2C24B'); M.add(G.ico1, m(q * W * 0.28, 1.7, -0.5, 0.01), '#FFF3C0'); });
    } else if (L.id === 'usine') {
      for (i = 0; i < W * 2; i++) M.add(G.box, m(-hw + 0.25 + i * 0.5, 0.86, zb + 0.18, 0.2, 0.2, 0.04, 0, 0, 0.6), '#2E2A44');
      [-0.36, 0.36].forEach(function (q, i) { var x = q * W; M.add(G.cyl10, m(x, 1.42, zb + 0.24, 0.6, 0.12, 0.6, 1.57, 0, 0), '#8A93A8'); for (var j = 0; j < 6; j++) M.add(G.box, m(x + Math.cos(j * 1.047) * 0.32, 1.42 + Math.sin(j * 1.047) * 0.32, zb + 0.24, 0.16, 0.16, 0.1, 0, 0, j * 1.047), '#8A93A8'); });
      [-1.6, 1.4].forEach(function (x, i) { M.add(G.cyl10, m(x, 2.1, zb - 0.5, 0.7, 2.4, 0.7), '#D9DEE8', '#8A93A8'); M.add(G.cyl10, m(x, 3.2, zb - 0.5, 0.78, 0.2, 0.78), '#F0423C'); });
    } else if (L.id === 'route') {
      M.add(G.box, m(0, 2.1, zb, W * 0.62, 0.7, 0.24), '#FFD23F', '#FF5D8F'); for (i = 0; i < 9; i++) M.add(G.ico, m(-W * 0.28 + i * W * 0.07, 2.36, zb + 0.16, 0.13), '#FFFFFF');
      B.caR(M, -W * 0.16, 1.78, zb + 0.16, 1); B.glR(M, 0, 1.76, zb + 0.2, 0.9); B.paR(M, W * 0.16, 1.82, zb + 0.16, 1.05);
      [-1, 1].forEach(function (q) { M.add(G.cyl10, m(q * (hw + 0.7), 1, zm - 1.6, 0.1, 2, 0.1), '#3A384E'); M.add(G.box, m(q * (hw + 0.7), 2, zm - 1.6, 0.34, 0.7, 0.3), '#2A2838'); });
    } else if (boat) {
      // coque, pont, bastingage, mât et mer
      M.add(G.box, m(0, -0.5, 0, W + 0.7, 0.86, D + 0.4), '#C98B50', '#B93A34'); M.add(G.box, m(0, -0.72, 0, W + 0.8, 0.2, D + 0.5), '#FFFFFF');
      M.add(G.cyl6, m(0, -0.5, -hd - 0.2, hw * 0.96, 0.86, 2.2, 0, 0.52, 0), '#D39A5C', '#B93A34'); M.add(G.cyl6, m(0, -0.72, -hd - 0.2, hw * 0.98, 0.2, 2.26, 0, 0.52, 0), '#FFFFFF');
      for (i = 0; i < D; i++) [-1, 1].forEach(function (q) { M.add(G.box, m(q * (hw + 0.2), 0.45, i - L.oz, 0.08, 1.0, 0.08), '#FFFFFF'); });
      [-1, 1].forEach(function (q) { M.add(G.box, m(q * (hw + 0.2), 0.95, 0, 0.12, 0.1, D), '#FFFFFF', '#D5E6F2'); [-hd + 1.5, hd - 1.6].forEach(function (z) { M.add(G.tor, m(q * (hw + 0.3), 0.5, z, 0.62, 0.62, 0.62, 0, 1.57, 0), '#F0423C'); }); });
      M.add(G.cyl10, m(0, 1.6, -hd - 0.7, 0.2, 3.2, 0.2), '#8B5A2B'); M.add(G.box, m(0.75, 2.6, -hd - 0.7, 1.4, 0.8, 0.04), '#F0423C'); B.ico; M.add(G.ico1, m(0.75, 2.62, -hd - 0.66, 0.4, 0.4, 0.06), '#FFFFFF'); M.add(G.cyl10, m(-hw * 0.6, 0.5, -hd - 0.9, 0.7, 1.1, 0.7), '#F0423C'); M.add(G.cyl10, m(-hw * 0.6, 1, -hd - 0.9, 0.74, 0.2, 0.74), '#2A2838');
      var sea = new T.Mesh(new T.PlaneGeometry(260, 260, 1, 1), new T.MeshLambertMaterial({ color: 0x2F9FD8 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.95; v.add(sea);
      S.waves = new T.InstancedMesh(G.box, new T.MeshLambertMaterial({ color: 0xD8F4FF }), 60); S.wv = []; for (i = 0; i < 60; i++) S.wv.push([(R() - 0.5) * 46, (R() - 0.5) * 44, R() * 6, 0.6 + R() * 1.6]); S.waves.frustumCulled = false; v.add(S.waves);
    }
    var me = M.mesh(); v.add(me); v.groundY = 0;
    // portillon (retiré quand il s'ouvre)
    var g = mg(v, -0.25), any = false;
    L.sta.forEach(function (s) { if (s.t !== 'g') return; any = true; base(g, s.x, s.z, '=', k); for (var i = -1; i < 2; i++) g.add(G.box, m(s.x + i * 0.3, 0.36, s.z + 0.53, 0.12, 0.5, 0.03, 0, 0, 0.5), '#FFD23F'); g.add(G.box, m(s.x, TOP + 0.008, s.z, 0.9, 0.02, 0.12, 0, 0.6, 0), '#FFD23F'); });
    if (any) { S.gate = g.mesh(); v.add(S.gate); }
    // alentours aux couleurs du thème
    if (!boat) {
      v.ground({ w: W + 5, d: D + 5, pattern: 'none', y: -0.26, thickness: 1.5, edge: false }); v.groundY = 0;
      var rx = hw + 1.4, rz = hd + 1.4;
      if (L.road.length) v.decorRing(Math.max(hw, hd) + 3.4, 18, { spread: 5, y: -0.6, skip: function (x, z) { return Math.abs(z - zm) < 3.4; } });
      else v.decorRing(Math.max(hw, hd) + 3, 18, { spread: 5, y: -0.6 });
      var DM = (v.theme.deco || []), spots = [[-rx, hd * 0.9], [rx, hd * 0.95], [-rx * 0.45, rz], [rx * 0.5, rz + 0.1], [-rx, -hd * 0.1], [rx, 0.2 - hd * 0.2]];
      spots.forEach(function (p, i) { if (DM.length && !(L.road.length && Math.abs(p[1] - zm) < 2)) v.deco(DM[i % DM.length], p[0], -0.26, p[1], 0.75); });
    }
  }

  /* ---------- petits modèles mobiles ---------- */
  function models(v) {
    var G = v.geo, m = v.m4, o = {}, M;
    M = mg(v); // chat
    M.add(G.sph, m(0, 0.24, 0, 0.36, 0.32, 0.56), '#FF9F3D', '#E07F1E'); M.add(G.sph, m(0, 0.42, 0.28, 0.36, 0.33, 0.32), '#FF9F3D', '#E07F1E');
    [-1, 1].forEach(function (q) { M.add(G.cone8, m(q * 0.11, 0.6, 0.27, 0.13, 0.18, 0.08), '#FF9F3D', '#E07F1E'); M.add(G.sph, m(q * 0.08, 0.45, 0.43, 0.07, 0.09, 0.04), INK); [-0.16, 0.16].forEach(function (z) { M.add(G.cyl10, m(q * 0.11, 0.07, z, 0.1, 0.16, 0.1), '#FFFFFF'); }); });
    [-0.12, 0, 0.12].forEach(function (z) { M.add(G.box, m(0, 0.395, z, 0.24, 0.02, 0.05), '#C9600E'); }); M.add(G.sph, m(0, 0.38, 0.43, 0.14, 0.09, 0.08), '#FFFFFF'); M.add(G.sph, m(0, 0.41, 0.48, 0.05), '#FF7FB0');
    for (var i = 0; i < 4; i++) M.add(G.sph, m(0, 0.3 + i * 0.11, -0.3 - Math.sin(i) * 0.08, 0.11), i === 3 ? '#FFFFFF' : '#FF9F3D', '#E07F1E'); o.chat = M.geometry();
    M = mg(v); // chariot
    [0.24, 0.62].forEach(function (y) { M.add(G.box, m(0, y, 0, 0.62, 0.06, 0.86), '#C6D3E2', '#8A93A8'); }); [-1, 1].forEach(function (q) { [-0.36, 0.36].forEach(function (z) { M.add(G.box, m(q * 0.28, 0.45, z, 0.05, 0.7, 0.05), '#8A93A8'); M.add(G.cyl10, m(q * 0.28, 0.07, z, 0.16, 0.08, 0.16, 0, 0, 1.57), INK); }); });
    M.add(G.box, m(0, 0.84, -0.42, 0.66, 0.06, 0.06), '#F0423C'); S.B.plate(M, -0.06, 0.65, 0.16, 0.8); S.B.caK(M, -0.06, 0.72, 0.16, 0.8); M.add(G.cyl10, m(0.1, 0.8, -0.2, 0.3, 0.3, 0.3), '#D9DEE8', '#9AA3B5'); S.B.peK(M, 0, 0.28, 0.1, 0.9); o.chariot = M.geometry();
    var cols = [['#F0423C', '#B92020'], ['#3A86FF', '#2560C0'], ['#7BCB4E', '#4FA032']];
    o.camion = cols.map(function (c, n) { // roule vers +z
      var M = mg(v);
      M.add(G.box, m(0, 0.62, -0.35, 0.96, 0.96, 1.5), n === 1 ? '#FFF6E3' : c[0], n === 1 ? '#E3D3AE' : c[1]); M.add(G.box, m(0, 0.5, 0.75, 0.9, 0.72, 0.62), c[0], c[1]); M.add(G.box, m(0, 0.68, 1.03, 0.74, 0.3, 0.08), '#BDE8FF'); M.add(G.box, m(0, 0.28, 1.08, 0.94, 0.14, 0.08), '#D9DEE8');
      [-1, 1].forEach(function (q) { M.add(G.sph, m(q * 0.32, 0.4, 1.08, 0.16), '#FFF2A8'); [-0.7, 0.62].forEach(function (z) { M.add(G.cyl10, m(q * 0.44, 0.17, z, 0.36, 0.14, 0.36, 0, 0, 1.57), INK, '#3A384E'); }); });
      M.add(G.ico1, m(0, 1.26, -0.35, 0.5), n === 0 ? '#FFD23F' : n === 1 ? '#FF7FB0' : '#F0423C'); if (n === 1) S.B.glR(M, 0, 1.1, -0.35, 1.4); else if (n === 2) S.B.saR(M, 0, 1.1, -0.35, 1.5); else S.B.paR(M, 0, 1.1, -0.35, 1.6);
      return M.geometry();
    });
    M = mg(v); M.add(G.box, m(0, 0.38, 0, 0.8, 0.74, 0.8), '#D9A066', '#B97F42'); M.add(G.box, m(0, 0.755, 0, 0.82, 0.02, 0.16), '#FFE6B8'); M.add(G.box, m(0, 0.4, 0.405, 0.16, 0.74, 0.02), '#FFE6B8'); M.add(G.box, m(0.24, 0.5, 0.41, 0.2, 0.2, 0.02), '#FFFFFF'); M.add(G.box, m(-0.22, 0.3, 0.41, 0.2, 0.06, 0.02), '#F0423C'); o.colis = M.geometry();
    M = mg(v); M.add(G.box, m(0, 0, 0.44, 0.96, 0.05, 0.08), '#FFFFFF'); M.add(G.box, m(0, 0, -0.44, 0.96, 0.05, 0.08), '#FFFFFF'); M.add(G.box, m(0.44, 0, 0, 0.08, 0.05, 0.96), '#FFFFFF'); M.add(G.box, m(-0.44, 0, 0, 0.08, 0.05, 0.96), '#FFFFFF'); o.cadre = M.geometry();
    M = mg(v); S.B.plate(M, 0, 0, 0, 1); o.assiette = M.geometry(); M = mg(v); S.B.plate(M, 0, 0, 0, 1, true); o.sale = M.geometry();
    M = mg(v); M.add(G.cyl10, m(0, 0.24, 0, 0.44, 0.46, 0.44), '#E8FBFF', '#BFE9F7'); M.add(G.cyl10, m(0, 0.5, 0, 0.48, 0.08, 0.48), INK); o.bol = M.geometry();
    return o;
  }

  /* ================================ montage ================================ */
  var EVT = { // icône et couleur des annonces
    feu: ['🔥', '#FF6B3D'], pluie: ['🥬', '#7BCB4E'], glisse: ['🍌', '#FFD23F'], avalanche: ['🚌', '#FF7FB0'], panne: ['🔧', '#9FB0C8'], chat: ['🐈', '#FF9F3D'], chariot: ['🛒', '#63C7F2'], colis: ['📦', '#E0A45C'], vague: ['🌊', '#4FB3E8']
  };
  var EV_ON = { feu: 'Au feu ! Attrape l’extincteur !', pluie: 'Attention à la tête !', glisse: 'Ça glisse !', avalanche: 'Trois commandes d’un coup !', panne: 'En panne ! Répare la machine.', chat: 'Au voleur ! Chasse le chat.', chariot: 'Poussez-vous !', colis: 'Un colis bloque le passage : déballe-le.', vague: 'Accrochez-vous !' };

  function mount(el, ctx) {
    C = global.CuisineCore;
    var root = document.createElement('div'); root.className = 'cu'; el.appendChild(root);
    S = { el: root, ctx: ctx, snap: null, L: null, ip: global.Party3D.interp({ jump: 3 }), lastEv: null, v: null, items: {}, geo: {}, bars: [], tags: {}, cache: {}, tix: {}, chopT: 0, timers: [], bub: {}, tilt: 0 };
    root.innerHTML = '<div class="cu-ui"><div class="cu-bar"><div class="cu-clock"><span>3:30</span></div><div class="cu-cash"><i class="cu-coin"></i><b>0</b><div class="cu-stars"><u></u><s></s><s></s><s></s></div></div><div class="cu-combo"></div></div><div class="cu-tix"></div>' +
      '<div class="cu-ann"></div><div class="cu-new"></div><div class="cu-help"></div><div class="cu-end"></div></div>';
    S.q = function (s) { return root.querySelector(s); };
    S.hud = global.Party3D.hud(root, ctx);
    S.ctl = global.Party3D.controls(root, ctx, { buttons: [{ id: 'a', label: 'Prendre' }, { id: 'b', label: 'Élan' }], hint: true,
      onButton: function (id, d) { if (d && S) { ctx.vibrate(12); } } });
    var ctx2 = Object.create(ctx); ctx2.player = function (pid) { var p = ctx.player(pid); if (!p) return p; var o = {}; for (var k in p) o[k] = p[k]; o.hat = 'toque'; return o; };
    S.h = global.Party3D.create(root, ctx2, { frame: frame, particles: true });
    S.h.then(function (v) { if (!v || !S) return; S.v = v; S.B = builders(v.geo, v.m4); if (S.snap) setup(); });
  }
  function setup() {
    var v = S.v, T = v.THREE, sn = S.snap; if (!v || S.L) return;
    var L = S.L = C.build(sn.k, sn.big);
    S.mo = models(v); scene(v, L, sn);
    // cadre du poste visé et flèche d'aide
    S.hl = new T.Mesh(S.mo.cadre, new T.MeshBasicMaterial({ color: 0xFFE14A, fog: false })); S.hl.visible = false; v.add(S.hl);
    S.arrow = new T.Mesh(v.geo.cone8, new T.MeshBasicMaterial({ color: 0x2EE6A8, fog: false, depthTest: false })); S.arrow.rotation.x = Math.PI; S.arrow.scale.set(0.42, 0.5, 0.42); S.arrow.renderOrder = 9; S.arrow.visible = false; v.add(S.arrow);
    var ar = new T.Mesh(v.geo.cone8, new T.MeshBasicMaterial({ color: 0x1E1A3A, fog: false, depthTest: false, side: T.BackSide })); ar.scale.set(1.3, 1.25, 1.3); ar.renderOrder = 8; S.arrow.add(ar);
    // flammes
    S.fl1 = new T.InstancedMesh(v.geo.cone8, new T.MeshBasicMaterial({ color: 0xFF6A1F, fog: false }), 40); S.fl2 = new T.InstancedMesh(v.geo.cone8, new T.MeshBasicMaterial({ color: 0xFFE14A, fog: false }), 40);
    [S.fl1, S.fl2].forEach(function (o) { o.count = 0; o.frustumCulled = false; v.add(o); });
    // mousse de l'extincteur
    S.pl = new T.InstancedMesh(S.mo.assiette, v.vmat, 60); S.ps = new T.InstancedMesh(S.mo.sale, v.vmat, 24); [S.pl, S.ps].forEach(function (o) { o.count = 0; o.frustumCulled = false; v.add(o); });
    // bols des mixeurs
    S.bols = L.sta.filter(function (s) { return s.t === 'M'; }).map(function (s) { var b = new T.Mesh(S.mo.bol, new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false })); b.position.set(s.x, TOP + 0.2, s.z); b.renderOrder = 3; v.add(b); return { i: s.i, m: b }; });
    // chevrons du tapis
    if (L.belt.length) { S.chev = new T.InstancedMesh(v.geo.box, new T.MeshLambertMaterial({ color: 0x8C8AA6 }), L.belt.length * 4); S.chev.frustumCulled = false; v.add(S.chev); }
    // flaques
    var R = global.Party3D.rng(31), fl = []; L.grid.forEach(function (row, r) { for (var c = 0; c < L.W; c++) if (row[c] === '.') fl.push([c - L.ox, r - L.oz]); });
    var Pm = mg(v); for (var i = 0; i < Math.min(14, fl.length); i++) { var f = fl[Math.floor(R() * fl.length)], s = 0.5 + R() * 0.45; Pm.add(v.geo.cyl24, v.m4(f[0], 0.015 + i * 0.001, f[1], s, 0.01, s * 0.8, 0, R() * 3, 0), '#FFE14A'); Pm.add(v.geo.cyl24, v.m4(f[0] - 0.12, 0.03 + i * 0.001, f[1] - 0.12, s * 0.3, 0.01, s * 0.16, 0, 0.6, 0), '#FFFFFF'); }
    S.puddle = Pm.mesh(new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.62 })); S.puddle.visible = false; v.add(S.puddle);
    S.quad = new T.PlaneGeometry(1, 1); S.mBg = new T.MeshBasicMaterial({ color: 0x1E1A3A, depthTest: false, fog: false, transparent: true });
    S.mf = {}; ['#2EE6A8', '#FF4B4B', '#FFD23F', '#63C7F2'].forEach(function (c) { S.mf[c] = new T.MeshBasicMaterial({ color: new T.Color(c), depthTest: false, fog: false, transparent: true }); });
    S.tex = {}; [['ok', '#2EC46B', '✓'], ['warn', '#FF3B3B', '!'], ['fix', '#FFB01F', '🔧']].forEach(function (t) {
      S.tex[t[0]] = new T.SpriteMaterial({ map: v.canvasTex(96, 96, function (g) { g.beginPath(); g.arc(48, 48, 40, 0, 7); g.fillStyle = t[1]; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = (t[0] === 'fix' ? '44px' : '400 62px "Bagel Fat One",') + ' sans-serif'; g.fillText(t[2], 48, 52); }), transparent: true, depthTest: false, fog: false });
    });
    v.scene.traverse(function (o) { if (o.isLight) { var w = new T.Color(1, 1, 1); o.color.lerp(w, 0.7); if (o.groundColor) o.groundColor.lerp(w, 0.35); } }); // couleurs lisibles quel que soit le thème
    S.fit = ''; S.v.cam.mode = 'free';
  }

  /* ---------- caméra : toute la cuisine dans la zone libre de l'écran ---------- */
  function fit(v) {
    var key = v.w + 'x' + v.h; if (S.fit === key || !v.w) return; S.fit = key;
    var T = v.THREE, L = S.L, w = v.w, h = v.h, por = v.portrait, cam = v.camera, hw = L.W / 2 + 0.25, hd = L.D / 2;
    var ui = S.el.getBoundingClientRect(), tx = S.q('.cu-tix').getBoundingClientRect(), z;
    if (por) z = { x0: 4, x1: w - 4, y0: Math.min(h * 0.32, 48 + 104), y1: h - (h < 660 ? 116 : 188) };
    else { var sd = Math.max(140, w * 0.17); z = { x0: sd, x1: w - Math.max(174, w * 0.205), y0: 8, y1: h - 6 }; }
    cam.near = 5; cam.far = 320; cam.fov = por ? 34 : 32; cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix();
    var tilt = (por ? 64 : 57) * Math.PI / 180, look = new T.Vector3(0, 0, 0), p = new T.Vector3(), pts = [];
    [-1, 1].forEach(function (a) { pts.push([a * hw, 0, hd + 0.35], [a * hw, 0.7, hd], [a * hw, 1.35, -hd - 0.2], [a * hw, 0, -hd]); });
    function ext(d) {
      cam.position.set(0, Math.sin(tilt) * d, Math.cos(tilt) * d); cam.up.set(0, 1, 0); cam.lookAt(look); cam.updateMatrixWorld();
      var e = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
      pts.forEach(function (q) { p.set(q[0], q[1], q[2]).project(cam); var X = (p.x + 1) / 2 * w, Y = (1 - p.y) / 2 * h; e.x0 = Math.min(e.x0, X); e.x1 = Math.max(e.x1, X); e.y0 = Math.min(e.y0, Y); e.y1 = Math.max(e.y1, Y); }); return e;
    }
    var lo = 6, hi = 90; for (var i = 0; i < 26; i++) { var mid = (lo + hi) / 2, e = ext(mid); if (e.x1 - e.x0 <= z.x1 - z.x0 && e.y1 - e.y0 <= z.y1 - z.y0) hi = mid; else lo = mid; }
    var E = ext(hi), dx = (E.x0 + E.x1) / 2 - (z.x0 + z.x1) / 2, dy = (E.y0 + E.y1) / 2 - (z.y0 + z.y1) / 2;
    if (por) dy = Math.min(dy, E.y0 - z.y0 - (z.y1 - z.y0 - (E.y1 - E.y0)) * 0.35);
    v.cam.pos.copy(cam.position); v.cam.look.copy(look); v.cam.init = true; S.dist = hi;
    cam.setViewOffset(w, h, Math.round(dx), Math.round(dy), w, h); cam.updateProjectionMatrix();
    v.scene.fog.near = hi + 14; v.scene.fog.far = hi + 90;
    S.quat = null;
  }

  /* ---------- objets portés / posés ---------- */
  function geoOf(code) {
    if (!S.geo[code]) { var M = mg(S.v); S.B.any(M, code, 0, 0, 0, 1); S.geo[code] = M.geometry(); }
    return S.geo[code];
  }
  function item(key, code, x, y, z, ry, sc) {
    var o = S.items[key];
    if (!o) { o = S.items[key] = { m: new S.v.THREE.Mesh(geoOf(code), S.v.vmat), code: code, pop: 1 }; S.v.scene.add(o.m); }
    if (o.code !== code) { o.code = code; o.m.geometry = geoOf(code); o.pop = 1; }
    if (o.off) { o.off = false; o.m.visible = true; o.pop = 1; }
    o.seen = S.fr; o.pop = Math.max(0, o.pop - S.dt * 4.5);
    var k = (sc || 1) * (1 + Math.sin(o.pop * Math.PI) * 0.28);
    o.m.position.set(x, y, z); o.m.rotation.y = ry || 0; o.m.scale.set(k, k * (1 - Math.sin(o.pop * Math.PI) * 0.15), k);
    return o;
  }
  // bulle au-dessus d'une assiette : ce qu'il y a dedans
  function bubble(key, code, x, y, z) {
    if (!S.bub[code]) {
      var c = C.parts(code), n = c.length, cv = document.createElement('canvas'); cv.width = 64 * n + 16; cv.height = 76; var g = cv.getContext('2d'), full = isFull(c);
      g.fillStyle = full ? '#FFE98A' : '#FFFDF7'; g.strokeStyle = INK; g.lineWidth = 6; rr(g, 4, 4, cv.width - 8, 64, 24); g.fill(); g.stroke();
      var tx = new S.v.THREE.CanvasTexture(cv); tx.minFilter = S.v.THREE.LinearFilter; tx.generateMipmaps = false;
      c.forEach(function (k, i) { var im = new Image(); im.onload = function () { if (!S) return; g.drawImage(im, 12 + i * 64, 10, 52, 52); tx.needsUpdate = true; }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ico(k, 104)); });
      S.bub[code] = { mat: new S.v.THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false }), r: cv.width / cv.height };
    }
    var b = S.bub[code], o = S.tags['b' + key]; if (!o) { o = S.tags['b' + key] = new S.v.THREE.Sprite(b.mat); o.renderOrder = 7; S.v.scene.add(o); }
    o.material = b.mat; o.visible = true; o.seen = S.fr; o.position.set(x, y, z); var h = S.dist * 0.019; o.scale.set(h * b.r, h, 1);
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function isFull(c) { return C.MAPS[S.snap.k].menu.some(function (r) { return C.REC[r].c.length === c.length && c.every(function (x) { return C.REC[r].c.indexOf(x) >= 0; }); }); }
  function badge(key, t, x, y, z, k) { var o = S.tags['i' + key]; if (!o) { o = S.tags['i' + key] = new S.v.THREE.Sprite(S.tex[t]); o.renderOrder = 8; S.v.scene.add(o); } o.material = S.tex[t]; o.visible = true; o.seen = S.fr; o.position.set(x, y, z); var s = S.dist * 0.02 * (k || 1); o.scale.set(s, s, 1); }
  function bar(p, col, x, y, z) {
    var o = S.bars[S.nb++], T = S.v.THREE;
    if (!o) { o = { g: new T.Group() }; o.bg = new T.Mesh(S.quad, S.mBg); o.bg.scale.set(0.86, 0.22, 1); o.bg.renderOrder = 5; o.f = new T.Mesh(S.quad, S.mf['#2EE6A8']); o.f.renderOrder = 6; o.g.add(o.bg); o.g.add(o.f); S.v.scene.add(o.g); S.bars.push(o); }
    o.g.visible = true; o.g.position.set(x, y, z); o.g.quaternion.copy(S.v.camera.quaternion); o.f.material = S.mf[col]; p = clamp(p, 0.02, 1); o.f.scale.set(0.76 * p, 0.13, 1); o.f.position.x = -0.38 * (1 - p);
  }

  /* ================================ boucle d'image ================================ */
  function frame(dt, v, t) {
    if (!S || !S.snap || !S.v) return;
    if (!S.L) setup();
    var L = S.L, sn = S.snap, T = v.THREE, ctx = S.ctx, i; S.fr = (S.fr || 0) + 1; S.dt = dt; S.nb = 0; fit(v);
    var D = S.D || (S.D = new T.Object3D());
    // roulis du bateau
    S.tilt += (((sn.ti || 0) * 0.045) - S.tilt) * Math.min(1, dt * 5); v.camera.up.set(Math.sin(S.tilt), Math.cos(S.tilt), 0);
    if (S.waves) { for (i = 0; i < S.wv.length; i++) { var w = S.wv[i], wx = ((w[0] + t * 0.5 + 60) % 46) - 23; D.position.set(wx, -0.93 + Math.sin(t * 1.3 + w[2]) * 0.05, w[1]); D.rotation.set(0, 0.15, 0); D.scale.set(w[3], 0.04, 0.09); D.updateMatrix(); S.waves.setMatrixAt(i, D.matrix); } S.waves.instanceMatrix.needsUpdate = true; }
    // postes
    var nf = 0, npl = 0, nps = 0, st = S.st = {}; sn.S.forEach(function (s) { st[s[0]] = s; });
    var step = sn.b ? sn.b[0] : 0, bf = sn.b ? clamp(sn.b[1] + (S.ip.now ? Math.max(0, Math.min(0.4, (perf() - S.at))) / 0.6 : 0), 0, 1) : 0;
    function plates(o, n, x, y, z) { for (var j = 0; j < Math.min(n, 7); j++) { D.position.set(x, y + j * 0.055, z); D.rotation.set(0, 0, 0); D.scale.setScalar(0.92); D.updateMatrix(); if (o === S.pl ? npl < 60 : nps < 24) o.setMatrixAt(o === S.pl ? npl++ : nps++, D.matrix); } }
    L.sta.forEach(function (s, i) {
      var e = st[i], x = s.x, z = s.z, y = TOP + 0.02;
      if (s.t === 'X' && !e) { item('s' + i, 'X', x, TOP + 0.05, z, 0.4, 0.95); return; }
      if (!e) return;
      var c = e[1], p = e[2], f = e[3];
      if (s.t === 'A') { plates(S.pl, e[5], x, TOP + 0.05, z); return; }
      if (s.t === 'E') { plates(S.ps, e[4], x - 0.2, TOP + 0.05, z + 0.08); plates(S.pl, e[5], x + 0.24, TOP + 0.05, z + 0.08); if (p > 0) bar(p, '#63C7F2', x, 1.45, z); return; }
      if (s.t === 'v' || s.t === '^') { // l'objet avance avec le tapis
        var k = L.belt.indexOf(i), nx = L.sta[L.belt[(k + 1) % L.belt.length]]; x += (nx.x - x) * (bf - 0.5); z += (nx.z - z) * (bf - 0.5); if (bf < 0.5) { var pv = L.sta[L.belt[(k + L.belt.length - 1) % L.belt.length]]; x = s.x + (pv.x - s.x) * (0.5 - bf); z = s.z + (pv.z - s.z) * (0.5 - bf); }
      } else if (s.t === 'B') y += 0.06; else if (s.t === 'F') y += 0.13; else if (s.t === 'M') y += 0.2;
      if (c) {
        var ing = c.charAt(0) !== 'P' && c !== 'X', kk = s.t === 'M' ? 0.62 : c.charAt(0) === 'P' ? 0.92 : 1, ry = s.t === 'M' && c.charAt(2) !== 'M' && !f ? t * 14 : 0, jy = 0;
        if (s.t === 'F' && ing && !f) { jy = Math.abs(Math.sin(t * 7 + i)) * 0.03; if (Math.random() < dt * 2.2) v.dust(x, 0.95, z, { count: 1, color: c.charAt(2) === 'B' ? '#3A3442' : '#FFFFFF', size: 0.22, speed: 0.3 }); }
        var worked = s.t === 'B' && p > 0 && S.busy && S.busy[i]; if (worked) jy = Math.abs(Math.sin(t * 22)) * 0.05;
        item('s' + i, c, x, y + jy, z, ry, kk);
        if (c.length > 1 && c.charAt(0) === 'P') bubble('s' + i, c, x, y + 0.72, z - 0.1);
        if (ing && !f) {
          if (s.t === 'B' && p > 0) bar(p, '#FFD23F', x, 1.4, z);
          if (s.t === 'M' && c.charAt(2) !== 'M' && p > 0) bar(p, '#2EE6A8', x, 1.6, z);
          if (s.t === 'M' && c.charAt(2) === 'M') badge(i, 'ok', x, 1.65, z);
          if (s.t === 'F') { var q = c.charAt(2); if (q === 'K') { if (p > 0.45) badge(i, 'warn', x, 1.55 + Math.abs(Math.sin(t * 9)) * 0.12, z, 1.15); else badge(i, 'ok', x, 1.55, z); bar(p, '#FF4B4B', x, 1.16, z + 0.45); } else if (q === 'B') badge(i, 'warn', x, 1.55 + Math.abs(Math.sin(t * 14)) * 0.15, z, 1.2); else if (p > 0) bar(p, '#2EE6A8', x, 1.4, z); }
        }
      }
      if (f & 1) { for (var a = 0; a < 4 && nf < 40; a++) { var fx = s.x + Math.sin(a * 1.7 + i) * 0.24, fz = s.z + Math.cos(a * 1.7 + i) * 0.22, fh = (0.55 + Math.sin(t * 13 + a * 2 + i) * 0.16) * (0.45 + p * 0.65); D.rotation.set(0, 0, Math.sin(t * 9 + a) * 0.12); D.position.set(fx, TOP + fh / 2, fz); D.scale.set(0.42, fh, 0.42); D.updateMatrix(); S.fl1.setMatrixAt(nf, D.matrix); D.position.set(fx, TOP + fh * 0.32, fz + 0.1); D.scale.set(0.24, fh * 0.6, 0.24); D.updateMatrix(); S.fl2.setMatrixAt(nf, D.matrix); nf++; } if (Math.random() < dt * 5) v.dust(s.x, 1.5, s.z, { count: 1, color: '#4A4456', size: 0.4, speed: 0.4 }); if (p < 0.98) bar(1 - p, '#63C7F2', s.x, 1.75, s.z); }
      if (f & 2) { badge(i, 'fix', s.x, 1.55 + Math.abs(Math.sin(t * 5)) * 0.08, s.z, 1.15); if (p > 0) bar(p, '#FFD23F', s.x, 1.16, s.z + 0.3); if (Math.random() < dt * 4) v.dust(s.x, 0.9, s.z, { count: 1, color: '#6E6880', size: 0.3 }); }
    });
    S.fl1.count = S.fl2.count = nf; if (nf) { S.fl1.instanceMatrix.needsUpdate = true; S.fl2.instanceMatrix.needsUpdate = true; }
    S.pl.count = npl; S.ps.count = nps; S.pl.instanceMatrix.needsUpdate = true; S.ps.instanceMatrix.needsUpdate = true;
    S.bols.forEach(function (b) { var e = st[b.i], on = e && e[1] && e[1].charAt(2) !== 'M' && !e[3]; b.m.position.x = L.sta[b.i].x + (on ? Math.sin(t * 60) * 0.02 : 0); });
    if (S.chev) { var n = 0; L.belt.forEach(function (b, k) { var s = L.sta[b], dir = s.t === 'v' ? 1 : -1; for (var j = 0; j < 2; j++) for (var q = -1; q < 2; q += 2) { var off = ((j / 2 + bf) % 1) - 0.5; D.position.set(s.x + q * 0.14 - 0.02 * dir, 0.645, s.z + off * dir); D.rotation.set(0, q * dir * 0.7, 0); D.scale.set(0.36, 0.02, 0.09); D.updateMatrix(); S.chev.setMatrixAt(n++, D.matrix); } }); S.chev.instanceMatrix.needsUpdate = true; }
    if (S.gate) S.gate.visible = !sn.g; S.puddle.visible = !!sn.sl;
    // objets au sol et en l'air
    (sn.F || []).forEach(function (f) { item('f' + f[0], f[1], f[2], 0.02, f[3], f[0], 0.85); });
    (sn.J || []).forEach(function (f) { var o = S.ip.get('j' + f[0]) || { x: f[2], y: f[3], z: f[4] }; item('j' + f[0], f[1], o.x, o.y, o.z, t * 9, 0.95); });
    (sn.M || []).forEach(function (m, k) { var sh = S.rain && S.rain[k]; if (!S.rain) S.rain = []; if (!sh) sh = S.rain[k] = v.blob(1); sh.visible = true; var u = clamp(1 - m[2] / 1.6, 0.1, 1); sh.scale.set(1.5 * u, 1, 1.5 * u); sh.position.set(m[0], 0.05, m[1]); item('r' + k, m[3] + 'R', m[0], 0.2 + m[2] * 6, m[1], t * 5, 1.05); });
    if (S.rain) for (i = (sn.M || []).length; i < S.rain.length; i++) S.rain[i].visible = false;
    // bestioles et véhicules
    var keepE = {}; S.ents = S.ents || {};
    (sn.E || []).forEach(function (e) {
      var o = S.ip.get('e' + e[0]) || { x: e[2], z: e[3], a: e[4] }, m = S.ents[e[0]]; keepE[e[0]] = 1;
      if (!m) { m = S.ents[e[0]] = new T.Mesh(e[1] === 'camion' ? S.mo.camion[e[5] || 0] : S.mo[e[1]], v.vmat); v.scene.add(m); m.sh = v.blob(1); if (e[1] === 'camion') m.scale.setScalar(1.1); }
      m.position.set(o.x, e[1] === 'chat' ? Math.abs(Math.sin(t * 11)) * 0.07 : e[1] === 'chariot' ? Math.abs(Math.sin(t * 20)) * 0.05 : Math.abs(Math.sin(t * 16)) * 0.03, o.z); m.rotation.set(0, o.a, e[1] === 'chariot' ? Math.sin(t * 17) * 0.08 : 0);
      m.sh.position.set(o.x, 0.03, o.z); m.sh.scale.set(e[1] === 'camion' ? 3.6 : 1, 1, e[1] === 'camion' ? 1.6 : 1.1);
      if (e[1] === 'chat' && e[5]) item('e' + e[0], e[5], o.x + Math.sin(o.a) * 0.4, 0.3, o.z + Math.cos(o.a) * 0.4, o.a, 0.7);
      if (e[1] === 'camion' && Math.random() < dt * 12) v.dust(o.x - Math.sin(o.a) * 1.4, 0.1, o.z, { count: 1, color: '#8E8CA0' });
    });
    Object.keys(S.ents).forEach(function (id) { if (!keepE[id]) { v.scene.remove(S.ents[id]); v.scene.remove(S.ents[id].sh); delete S.ents[id]; } });
    if (sn.C) { if (!S.colis) { S.colis = new T.Mesh(S.mo.colis, v.vmat); v.scene.add(S.colis); S.colisT = 0; } S.colisT += dt; S.colis.visible = true; var cy = Math.max(0, 5 - S.colisT * 14), sq = sn.C[2] > 0 ? Math.sin(t * 30) * 0.05 : 0; S.colis.position.set(sn.C[0], cy, sn.C[1]); S.colis.rotation.y = sq; if (sn.C[2] > 0) bar(sn.C[2], '#FFD23F', sn.C[0], 1.3, sn.C[1]); } else if (S.colis) { S.colis.visible = false; S.colisT = 0; }
    if (sn.R && Math.floor(t * 6) % 2) { var rz = L.road[sn.R[0]] - L.oz, sd = sn.R[0] ? -1 : 1; badge('road', 'warn', sd * (L.W / 2 - 0.4), 0.9, rz, 1.7); }
    // joueurs
    var keep = {}; S.busy = {};
    sn.P.forEach(function (e) {
      var pid = e[0], o = S.ip.get(pid); if (!o) return; keep[pid] = 1;
      var av = skin(v, pid), h = e[4], work = e[6] ? e[6].charAt(0) : '', wi = e[6] ? +e[6].slice(1) : -1;
      if (work === 'C') S.busy[wi] = 1;
      v.animAvatar(av, { x: o.x, z: o.z, a: o.a, stun: !!(e[5] & 1), dash: !!(e[5] & 2), win: sn.ph === 'end' && sn.end && sn.end.stars > 0 }, dt);
      if (h) { av.arms[0].rotation.set(-1.45, 0, 0.25); av.arms[1].rotation.set(-1.45, 0, -0.25); var hx = o.x + Math.sin(o.a) * 0.42, hz = o.z + Math.cos(o.a) * 0.42, hy = 0.5 + Math.abs(Math.sin(av.ph)) * 0.04 * Math.min(1, av.sp / 4); item('h' + pid, h, hx, hy, hz, o.a, h.charAt(0) === 'P' ? 0.86 : 0.84); if (h.length > 1 && h.charAt(0) === 'P') bubble('h' + pid, h, hx, 1.22, hz - 0.1); }
      else if (work) { var s = Math.sin(t * 24); av.arms[0].rotation.set(-1.2 - s * 0.7, 0, 0.2); av.arms[1].rotation.set(-1.2 + s * 0.7, 0, -0.2); }
      if (work === 'É' && Math.random() < dt * 40) { var a = o.a + (Math.random() - 0.5) * 0.5, r = 0.9 + Math.random() * 1.1; v.dust(o.x + Math.sin(a) * r, 0.5 + Math.random() * 0.5, o.z + Math.cos(a) * r, { count: 2, color: '#FFFFFF', size: 0.4, speed: 1.4 }); }
      if (work === 'L' && Math.random() < dt * 8) v.dust(L.sta[wi].x, 0.8, L.sta[wi].z, { count: 1, color: '#BFEFFF', size: 0.25 });
      if (work === 'C' && Math.random() < dt * 9) { var cd = st[wi] && st[wi][1]; v.burst(L.sta[wi].x, 0.95, L.sta[wi].z, { count: 2, speed: 2.4, size: 0.08, color: [CHIP[cd && cd.slice(0, 2)] || '#FFFFFF'], life: 0.4 }); }
      if (pid === ctx.me && (work === 'C' || work === 'R' || work === 'D')) { S.chopT -= dt; if (S.chopT <= 0) { S.chopT = 0.16; ctx.tone(work === 'C' ? 190 + Math.random() * 60 : 420, 0.04, 'square'); } }
    });
    v.prune(keep);
    // poste visé + aide
    var M = sn.me, tg = M && M.tg && sn.ph !== 'end' ? M.tg : null, ok = tg && !ctx.spectating; S.hl.visible = !!ok;
    if (ok) {
      var hx, hz, hy = TOP + 0.07 + Math.sin(t * 7) * 0.02, sc = 1.02 + Math.sin(t * 7) * 0.03;
      if (tg[0] === 's') { hx = L.sta[tg[1]].x; hz = L.sta[tg[1]].z; } else { var ff = null; (sn.F || []).forEach(function (f) { if (f[0] === tg[1]) ff = f; }); if (ff) { hx = ff[2]; hz = ff[3]; hy = 0.05; sc *= 0.7; } else S.hl.visible = false; }
      if (hx !== undefined) { S.hl.position.set(hx, hy, hz); S.hl.scale.set(sc, 1.6, sc); S.hl.material.color.setHex(M.a || (M.b && M.b !== 'Élan' && M.b !== 'Lancer') ? 0xFFE14A : 0xFFFFFF); }
    }
    var hp = M && M.help && M.h && M.h[0] >= 0 && sn.ph === 'run' && !ctx.spectating; S.arrow.visible = !!hp;
    if (hp) S.arrow.position.set(L.sta[M.h[0]].x, 1.75 + Math.abs(Math.sin(t * 5)) * 0.25, L.sta[M.h[0]].z);
    // ménage
    for (var k2 in S.items) { var it = S.items[k2]; if (it.seen !== S.fr && !it.off) { it.off = true; it.m.visible = false; if ('fjre'.indexOf(k2.charAt(0)) >= 0) { v.scene.remove(it.m); delete S.items[k2]; } } }
    for (k2 in S.tags) if (S.tags[k2].seen !== S.fr) S.tags[k2].visible = false;
    for (i = S.nb; i < S.bars.length; i++) S.bars[i].g.visible = false;
  }
  // pseudos plus discrets et repère au sol pour mon personnage (la caméra est loin)
  function skin(v, pid) {
    var av = v.avatar(pid); if (av._cu) return av; av._cu = 1; av.g.scale.setScalar(1.12); av.scale = 1.12;
    if (av.tag) { av.tagW *= 0.5; av.tagH *= 0.5; }
    if (av.marker) {
      av.root.remove(av.marker); av.marker = null; var T = v.THREE, ring = new T.Mesh(v.geo.tor, new T.MeshBasicMaterial({ color: 0xFFE14A, fog: false })); ring.rotation.x = Math.PI / 2; ring.scale.set(0.86, 0.86, 0.3); ring.position.y = 0.04; av.root.add(ring);
      var sp = new T.Sprite(new T.SpriteMaterial({ map: v.canvasTex(64, 64, function (g) { g.beginPath(); g.moveTo(8, 12); g.lineTo(56, 12); g.lineTo(32, 54); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#FFE14A'; g.fill(); }), transparent: true, depthTest: false, fog: false })); sp.scale.set(0.5, 0.5, 1); sp.position.y = 1.75; sp.renderOrder = 11; av.root.add(sp); av._mk = sp;
    }
    return av;
  }
  function pop(x, y, z, t, c, o) { o = o || {}; o.size = (o.size || 1) * 0.6; S.v.popText(x, y, z, t, c, o); }
  function perf() { return performance.now() / 1000; }
  var CHIP = { sa: '#8ADB5A', ch: '#FF7FB0', pi: '#F0423C', fr: '#FFD65A', sv: '#B7E8FB', po: '#F0705C' };

  /* ================================ interface ================================ */
  function render(sn, ctx) {
    if (!S) return;
    var prev = S.snap; S.ctx = ctx; S.snap = sn; S.at = perf();
    if (S.v && !S.L) setup();
    var m = {}; sn.P.forEach(function (e) { m[e[0]] = { x: e[1], z: e[2], a: e[3] }; }); (sn.E || []).forEach(function (e) { m['e' + e[0]] = { x: e[2], z: e[3], a: e[4] }; }); (sn.J || []).forEach(function (f) { m['j' + f[0]] = { x: f[2], y: f[3], z: f[4] }; });
    S.ip.push(sn.T, m);
    S.hud.countdown(sn.ph === 'cd' ? sn.cd : 0);
    if (!prev) { var mp = C.MAPS[sn.k]; S.hud.note(mp.n + ' · ' + mp.tip, 3200); }
    // chrono, pièces, étoiles
    var left = sn.left == null ? (sn.ph === 'end' ? 0 : C.GAME_S) : sn.left; txt('.cu-clock span', Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2)); S.q('.cu-clock').classList.toggle('hot', sn.ph === 'run' && left <= 15);
    if (sn.ph === 'run' && left <= 10 && (!prev || prev.left !== sn.left)) ctx.sfx('tick');
    txt('.cu-cash b', String(sn.co));
    var top = sn.goal[2], pr = clamp(sn.co / top, 0, 1); S.q('.cu-stars u').style.transform = 'scaleX(' + pr.toFixed(3) + ')';
    var ss = S.el.querySelectorAll('.cu-stars s'); for (var i = 0; i < 3; i++) { var on = sn.co >= sn.goal[i]; ss[i].style.left = (sn.goal[i] / top * 100) + '%'; if (on && !ss[i].classList.contains('on') && prev) { ctx.sfx('ding'); S.hud.big(['Une étoile !', 'Deux étoiles !', 'Trois étoiles !'][i], 1100, 'go small'); } ss[i].classList.toggle('on', on); }
    var cb = S.q('.cu-combo'); txt('.cu-combo', sn.nx > 1 ? 'Série ×' + sn.nx : ''); cb.classList.toggle('on', sn.nx > 1);
    tickets(sn);
    // boutons
    var M = sn.me, live = sn.ph === 'run' && !ctx.spectating && !!M; S.ctl.enable(live);
    if (M) {
      var la = M.a === 'Extincteur' ? 'Prendre' : M.a; S.ctl.setLabel('a', la || 'Prendre'); S.ctl.setLabel('b', M.b || 'Élan'); S.ctl.cooldown('b', M.b === 'Élan' ? M.dc : 0);
      cls('.p3-b1', 'dim', !la); cls('.p3-b2', 'hot', !!M.b && M.b !== 'Élan' && M.b !== 'Lancer');
      var tip = live && M.help && M.h ? help(sn, M) : ''; if (S.cache.help !== tip) { S.cache.help = tip; S.q('.cu-help').textContent = tip; } cls('.cu-help', 'on', !!tip);
    }
    events(sn, ctx, prev);
    if (sn.ph === 'end' && (!prev || prev.ph !== 'end')) finish(sn, ctx);
  }
  function txt(sel, t) { if (S.cache[sel] !== t) { S.cache[sel] = t; S.q(sel).textContent = t; } }
  function cls(sel, c, on) { var k = sel + c; if (S.cache[k] !== on) { S.cache[k] = on; var e = S.q(sel); if (e) e.classList.toggle(c, on); } }
  function help(sn, M) {
    var h = M.h, me = null; sn.P.forEach(function (p) { if (p[0] === S.ctx.me) me = p; });
    if (h[0] < 0) return 'Ramasse ce qui traîne';
    var s = S.L ? S.L.sta[h[0]] : null; if (!s) return ''; var hand = me ? me[4] : '', e = null; sn.S.forEach(function (q) { if (q[0] === h[0]) e = q; }); var on = e && e[1];
    if (h[1] === 'E') return 'Arrose le feu : garde le bouton appuyé';
    if (h[1] === 'B') return e && e[3] & 2 ? 'Répare la machine' : s.t === 'E' ? 'Lave les assiettes' : 'Coupe sur la planche : appuie vite !';
    if (C.isBin(s.t)) return 'Va prendre : ' + C.ING[s.k].n.toLowerCase();
    if (hand) return s.t === 'S' ? 'Va servir le plat' : s.t === 'B' ? 'Pose-le sur la planche' : s.t === 'F' ? 'Mets-le à cuire' : s.t === 'M' ? 'Mets-le dans le mixeur' : s.t === 'P' ? 'Jette ça à la poubelle' : on && on.charAt(0) === 'P' ? 'Ajoute-le dans l’assiette' : hand.charAt(0) === 'P' && on ? 'Garnis l’assiette' : 'Pose-le ici';
    return s.t === 'A' || s.t === 'E' ? 'Prends une assiette' : s.t === 'X' ? 'Prends l’extincteur !' : s.t === 'F' ? 'Sors-le du feu, c’est cuit' : on && on.charAt(0) === 'P' ? 'Emporte l’assiette' : 'Prends l’ingrédient';
  }
  function tickets(sn) {
    var box = S.q('.cu-tix'), seen = {}, n = sn.O.length; box.style.setProperty('--n', Math.max(4, n)); if (S.cache.tn !== n) { S.cache.tn = n; box.classList.toggle('many', n > 5); }
    sn.O.forEach(function (o) {
      var t = S.tix[o[0]]; seen[o[0]] = 1;
      if (!t) {
        t = S.tix[o[0]] = document.createElement('div'); t.className = 'cu-t c' + C.REC[o[1]].c.length; t.setAttribute('aria-label', C.REC[o[1]].n);
        t.innerHTML = '<div class="tb"><i></i></div><div class="td">' + dish(o[1], 44) + '</div><div class="ti">' + C.REC[o[1]].c.map(function (x) { return ico(x, 26); }).join('') + '</div>'; box.appendChild(t); t._b = t.querySelector('.tb i');
      }
      var f = clamp(o[2] / o[3], 0, 1); t._b.style.transform = 'scaleX(' + f.toFixed(3) + ')'; var st = f < 0.22 ? 'bad' : f < 0.5 ? 'mid' : ''; if (t._s !== st) { t._s = st; t.classList.toggle('bad', st === 'bad'); t.classList.toggle('mid', st === 'mid'); }
    });
    Object.keys(S.tix).forEach(function (id) { if (seen[id]) return; var t = S.tix[id]; delete S.tix[id]; t.classList.add(S.gone && S.gone[id] ? 'lost' : 'done'); S.timers.push(setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 420)); });
  }
  function banner(ic, text, col, ms) { var a = S.q('.cu-ann'); a.innerHTML = '<span>' + ic + '</span><b>' + esc(text) + '</b>'; a.style.setProperty('--ac', col); a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); clearTimeout(S.annT); S.annT = setTimeout(function () { if (S) a.classList.remove('on'); }, ms || 2100); }
  function newCard(r) {
    var e = S.q('.cu-new'), R = C.REC[r]; e.innerHTML = dish(r, 56) + '<div><small>Nouvelle recette</small><b>' + esc(R.n) + '</b><p>' + R.c.map(function (x) { return ico(x, 28); }).join('<i>+</i>') + '</p></div>';
    e.classList.add('on'); S.ctx.sfx('go'); S.timers.push(setTimeout(function () { if (S) e.classList.remove('on'); }, 3600));
  }
  function events(sn, ctx, prev) {
    var evs = sn.ev || [], v = S.v && S.L ? S.v : null;
    if (S.lastEv === null) { S.lastEv = 0; if (evs.length > 6) S.lastEv = evs[evs.length - 1][0]; }
    evs.forEach(function (e) {
      if (e[0] <= S.lastEv) return; S.lastEv = e[0];
      var k = e[1], pid = e[2], me = pid === ctx.me, s = S.L && S.L.sta[k === 'fire' || k === 'done' || k === 'burnt' || k === 'plates' ? e[2] : e[3]], x = s ? s.x : 0, z = s ? s.z : 0;
      if (k === 'take' || k === 'put') { if (me) ctx.sfx('tap'); }
      else if (k === 'cook') { if (me) ctx.sfx('whoosh'); if (v && s) v.dust(x, 0.9, z, { count: 5, color: '#FFFFFF' }); }
      else if (k === 'mix') { if (me) ctx.tone(110, 0.4, 'sawtooth'); }
      else if (k === 'no') { if (me) { ctx.sfx('error'); if (v) v.squash(pid, 0.7); } }
      else if (k === 'dress') { if (me) ctx.sfx('draw'); if (v && s) v.burst(x, 1, z, { count: 6, size: 0.1, speed: 3 }); }
      else if (k === 'full') { ctx.sfx('ding'); if (v && s) { v.burst(x, 1, z, { count: 18, color: ['#FFD23F', '#FFFFFF', '#2EE6A8'] }); pop(x, 1.5, z, 'Prêt !', '#2EE6A8'); } }
      else if (k === 'chopped') { if (me) { ctx.sfx('ding'); ctx.vibrate(20); } if (v && s) pop(x, 1.4, z, 'Coupé !', '#FFFFFF', { size: 0.75, life: 0.8 }); }
      else if (k === 'done') { ctx.sfx('ding'); if (v && s) v.burst(x, 1.1, z, { count: 8, color: ['#2EE6A8', '#FFFFFF'], size: 0.12 }); }
      else if (k === 'burnt') { ctx.sfx('alert'); if (v && s) { pop(x, 1.6, z, 'Brûlé !', '#FF6B3D'); v.dust(x, 1, z, { count: 14, color: '#3A3442' }); } }
      else if (k === 'fire') { ctx.sfx('alert'); ctx.vibrate([40, 40, 80]); if (v && s) { v.shake(0.35); v.burst(x, 1, z, { count: 20, color: ['#FF6A1F', '#FFE14A'] }); } }
      else if (k === 'out') { if (v && s) { v.dust(x, 0.9, z, { count: 14, color: '#FFFFFF' }); if (pid) pop(x, 1.5, z, 'Éteint !', '#63C7F2'); } if (me) ctx.sfx('win'); }
      else if (k === 'washed') { if (me) ctx.tone(900, 0.08); if (v && s) v.burst(x, 1, z, { count: 7, color: ['#FFFFFF', '#BFEFFF'], size: 0.1 }); }
      else if (k === 'fixed') { if (v && s) pop(x, 1.5, z, 'Réparé !', '#FFD23F'); if (me) ctx.sfx('win'); }
      else if (k === 'bin') { if (me) ctx.tone(140, 0.12); if (v && s) v.dust(x, 0.8, z, { count: 5, color: '#8FBF9F' }); }
      else if (k === 'serve') { ctx.sfx(me ? 'win' : 'ding'); if (me) ctx.vibrate(40); if (v && s) { v.confetti(x, 1.1, z, { count: 26 }); pop(x, 1.5, z, '+' + e[4], '#FFD23F', { size: 1.25, life: 1.4 }); } S.q('.cu-cash').classList.remove('bump'); void S.q('.cu-cash').offsetWidth; S.q('.cu-cash').classList.add('bump'); }
      else if (k === 'miss') { S.gone = S.gone || {}; S.gone[e[2]] = 1; ctx.sfx('bad'); banner('😡', 'Commande ratée ! −' + e[4], '#FF8A8A', 1500); }
      else if (k === 'order') { ctx.sfx('join'); }
      else if (k === 'new') newCard(e[2]);
      else if (k === 'toss') { ctx.sfx('whoosh'); if (v) v.squash(pid, 0.8); }
      else if (k === 'catch') { if (me) { ctx.sfx('play'); ctx.vibrate(15); } if (v) { var a = v.avatars[pid]; if (a) pop(a.px, 1.6, a.pz, 'Hop !', '#FFFFFF', { size: 0.8, life: 0.8 }); } }
      else if (k === 'plop') { if (v) v.dust(e[3], 0.05, e[4], { count: 6 }); if (me) ctx.sfx('error'); }
      else if (k === 'ouch') { if (v) { v.flash(pid, '#FFFFFF', 0.3); var b = v.avatars[pid]; if (b) { v.burst(b.px, 0.8, b.pz, { count: 10, color: ['#FFD23F', '#FFFFFF'] }); pop(b.px, 1.5, b.pz, OUCH[e[0] % OUCH.length], '#FF6B81', { size: 0.9 }); } } if (me) { ctx.sfx('bad'); ctx.vibrate([50, 30, 50]); if (v) v.shake(0.5); } }
      else if (k === 'dash') { if (me) ctx.tone(320, 0.08); if (v) { var d = v.avatars[pid]; if (d) v.dust(d.px, 0, d.pz, { count: 4 }); } }
      else if (k === 'crate') { ctx.sfx('win'); if (v) { v.confetti(e[3], 0.8, e[4], { count: 22 }); pop(e[3], 1.4, e[4], '+' + e[5], '#FFD23F'); } }
      else if (k === 'poof') { if (v) v.dust(e[2], 0.3, e[3], { count: 14 }); }
      else if (k === 'miaou') { ctx.tone(700, 0.12, 'sawtooth'); if (v) pop(e[2], 1.1, e[3], 'Miaou !', '#FF9F3D'); }
      else if (k === 'vol') { ctx.sfx('alert'); if (v) pop(e[2], 1.2, e[3], 'Miam !', '#FF9F3D'); }
      else if (k === 'horn') { ctx.tone(330, 0.25, 'sawtooth'); ctx.tone(415, 0.25, 'sawtooth'); }
      else if (k === 'gate') { banner('🚪', 'Le portillon est ouvert !', '#FFD23F'); }
      else if (k === 'ann') { ctx.sfx('turn'); banner(EVT[e[2]][0], C.EVENTS[e[2]], EVT[e[2]][1], 2000); }
      else if (k === 'ev') { ctx.sfx(e[2] === 'avalanche' ? 'join' : 'alert'); if (v && (e[2] === 'vague' || e[2] === 'chariot')) v.shake(0.7); banner(EVT[e[2]][0], EV_ON[e[2]], EVT[e[2]][1], 2300); }
    });
  }
  var OUCH = ['Aïe !', 'Boum !', 'Ouille !', 'Splatch !'];

  function finish(sn, ctx) {
    var e = sn.end || {}, st = e.stars || 0; ctx.sfx(st >= 2 ? 'fanfare' : st ? 'win' : 'bad'); S.q('.cu-ann').classList.remove('on'); S.q('.cu-new').classList.remove('on'); cls('.cu-help', 'on', false);
    if (S.v && st) for (var i = 0; i < 4; i++) S.v.confetti((i - 1.5) * 2.4, 2.4, 0, { count: 26 });
    var TT = ['Le chef pleure…', 'Service terminé !', 'Bravo, chefs !', 'Un festin de légende !'];
    S.q('.cu-end').innerHTML = '<div class="cu-card"><h3>' + TT[st] + '</h3><div class="es">' + [0, 1, 2].map(function (i) { return '<svg viewBox="0 0 48 48" class="' + (i < st ? 'on' : '') + '" style="animation-delay:' + (0.25 + i * 0.28) + 's"><path d="M24 4L30 18L45 19L33 29L37 44L24 36L11 44L15 29L3 19L18 18Z"/></svg>'; }).join('') + '</div>' +
      '<p class="ec"><b>' + sn.co + '</b> pièces · <b>' + e.served + '</b> plats · <b>' + e.missed + '</b> ratés</p><div class="et">' + sn.P.map(function (p) { var pl = ctx.player(p[0]) || { name: '?' }; return '<div class="' + (p[0] === ctx.me ? 'me' : '') + '">' + ctx.avatar(p[0], 28) + '<span><b>' + esc(pl.name) + '</b><em>' + esc(e.ti ? e.ti[p[0]] : '') + '</em></span></div>'; }).join('') + '</div></div>';
    S.q('.cu-end').classList.add('on');
  }
  function unmount() {
    if (!S) return; S.timers.forEach(clearTimeout); clearTimeout(S.annT);
    for (var k in S.geo) S.geo[k].dispose(); for (k in S.bub) { S.bub[k].mat.map.dispose(); S.bub[k].mat.dispose(); } for (k in (S.tex || {})) { S.tex[k].map.dispose(); S.tex[k].dispose(); }
    if (S.mo) for (k in S.mo) [].concat(S.mo[k]).forEach(function (g) { g.dispose(); });
    S.h.dispose(); S.ctl.dispose(); S.hud.dispose(); if (S.el.parentNode) S.el.parentNode.removeChild(S.el); S = null;
  }
  global.CuisineView = { mount: mount, render: render, unmount: unmount, ICO: ICO, BADGE: BADGE };
})(typeof window !== 'undefined' ? window : globalThis);
