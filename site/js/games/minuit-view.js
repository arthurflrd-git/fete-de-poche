/* Opération Minuit — affichage : lieu (SVG), mécanisme tactile (SVG), fiches d'indices, portes qui s'ouvrent.
 * Le téléphone ne montre que ce que son propriétaire sait : le reste se raconte à voix haute. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', K, D, V = null;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nb(h) { return h.replace(/ ([?!:;%»])/g, '\u00a0$1').replace(/(numéro|cran|prise|pèse|porte) (?=[\dA-F])/g, '$1\u00a0').replace(/(\d) (kilos|doses?)/g, '$1\u00a0$2').replace(/« /g, '«\u00a0'); }
  function $(q) { return V.el.querySelector(q); }
  function qa(q) { return V.el.querySelectorAll(q); }
  function html(el, h) { h = nb(h); if (el && el._h !== h) { el._h = h; el.innerHTML = h; return true; } return false; }
  function name(p) { var o = V.ctx.player(p); return o ? o.name : '?'; }
  function seq(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function mmss(x) { x = Math.max(0, Math.round(x)); return Math.floor(x / 60) + ':' + (x % 60 < 10 ? '0' : '') + x % 60; }
  function act(o) { return ' data-a="' + esc(JSON.stringify(o)) + '"'; }
  function T(x, y, t, sz, o) { return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="' + sz + '" stroke="none" fill="' + ((o && o.f) || INK) + '"' + (o && o.b ? ' class="bd"' : '') + '>' + t + '</text>'; }
  var LET = 'ABCDEF';

  /* ================================ dessins partagés ================================ */
  function glyph(g, x, y, k, col) {
    var f = g % 4, c = Math.floor(g / 4) % 4, m = Math.floor(g / 16);
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')" fill="none" stroke="' + (col || INK) + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">' +
      ['<circle r="17"/>', '<rect x="-16" y="-16" width="32" height="32"/>', '<path d="M0 -20 L19 15 H-19 Z"/>', '<path d="M0 -21 L18 0 L0 21 L-18 0 Z"/>'][f] +
      ['<circle cy="2" r="3" fill="' + (col || INK) + '"/>', '<path d="M0 -8 V11"/>', '<path d="M-8 3 H8"/>', '<path d="M-6 -4 L6 9 M6 -4 L-6 9"/>'][c] +
      ['<path d="M0 -21 V-30 M-7 -29 H7"/>', '<path d="M-28 -6 V8 M28 -6 V8"/>', '<path d="M-13 29 H13 M0 21 V29"/>'][m] + '</g>';
  }
  var FORM = ['<circle r="9"/>', '<rect x="-8" y="-8" width="16" height="16"/>', '<path d="M0 -10 L10 8 H-10 Z"/>', '<path d="M0 -11 L3 -3 L11 -3 L5 2 L7 10 L0 5 L-7 10 L-5 2 L-11 -3 L-3 -3 Z"/>', '<path d="M3 -10 A10 10 0 1 0 9 6 A8 8 0 1 1 3 -10 Z"/>', '<path d="M0 -11 C7 -2 9 2 7 6 A8 8 0 0 1 -7 6 C-9 2 -7 -2 0 -11 Z"/>', '<path d="M-3 -10 H3 V-3 H10 V3 H3 V10 H-3 V3 H-10 V-3 H-3 Z"/>', '<path d="M0 -11 L9 0 L0 11 L-9 0 Z"/>'];
  var FCOL = ['#E8483F', '#3F7FE0', '#F5C52B', '#3FB868', '#9A5BD8', '#F28A2E', '#35B8C4', '#F06BA8'];
  var OBJ = [
    '<path d="M-20 -8 H20 Q14 2 6 3 V9 H14 V15 H-14 V9 H-6 V3 Q-16 2 -20 -8 Z" fill="#8791A6"/>', // enclume
    '<path d="M-18 4 Q-16 16 1 16 Q18 14 16 0 Q8 6 3 -2 Q11 -17 -3 -17 Q-13 -17 -11 -5 L-19 -4 Z" fill="#FFD23F"/><circle cx="-4" cy="-9" r="2" fill="#1E1A3A"/>', // canard
    '<circle r="17" fill="#5B5678"/><circle cx="-5" cy="-6" r="2.500" fill="#1E1A3A"/><circle cx="3" cy="-8" r="2.500" fill="#1E1A3A"/><circle cx="0" cy="-1" r="2.500" fill="#1E1A3A"/>', // boule
    '<path d="M-10 -16 H10 V-4 Q8 4 0 5 Q-8 4 -10 -4 Z M0 5 V11 M-9 16 H9 V11 H-9 Z M-10 -12 H-17 Q-17 -2 -9 -2 M10 -12 H17 Q17 -2 9 -2" fill="#F2B544"/>', // trophée
    '<path d="M-12 -6 H10 Q14 12 6 15 H-8 Q-16 12 -12 -6 Z M10 0 Q20 -2 17 6 Q14 10 11 9 M-12 2 Q-20 0 -19 -8 M-5 -6 Q-1 -14 3 -6" fill="#E98AA8"/>', // théière
    '<path d="M-6 15 V-10 Q0 -20 6 -10 V15 Z M-6 4 H-14 V-5 M6 0 H14 V-8" fill="#4FB477" /><path d="M-10 16 H10" />', // cactus
    '<path d="M-19 8 Q-18 -4 0 -7 Q17 -10 19 -3 Q18 6 0 9 Q-14 13 -19 8 Z" fill="#C5483F"/><path d="M-8 -2 L-5 5 M2 -5 L5 3 M12 -6 L13 0" />' // saucisson
  ];
  var SK = ' stroke="' + INK + '" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"';
  var FACE = ['#F1C9A0', '#F6D7B8', '#C98E5E', '#EDB98A', '#D9A06E', '#F3D0AE'];
  function perso(i) {
    var h = ['<path d="M-13 -4 Q-14 -20 0 -20 Q14 -20 13 -4 Z" fill="#6B4A33"/><path d="M-9 8 Q0 2 9 8 Q0 14 -9 8 Z" fill="#6B4A33"/>', '<circle cy="-18" r="8" fill="#D8DCE6"/><path d="M-14 -2 Q-13 -17 0 -16 Q13 -17 14 -2 Q8 -11 0 -10 Q-8 -11 -14 -2 Z" fill="#D8DCE6"/>', '<path d="M-10 -14 H10 V-30 H-10 Z M-16 -14 H16" fill="#3B3650"/><circle cx="6" cy="-1" r="5" fill="none"/>', '<path d="M-16 12 Q-20 -20 0 -20 Q20 -20 16 12 Q12 -4 9 -9 Q0 -4 -9 -9 Q-12 -4 -16 12 Z" fill="#E8483F"/>', '<path d="M-18 -10 Q0 -26 18 -10 L12 -8 H-12 Z" fill="#2B5DA8"/><path d="M-12 6 Q0 26 12 6 Q0 12 -12 6 Z" fill="#F4F1EA"/>', '<path d="M-15 0 Q-16 -19 0 -19 Q16 -19 15 0 L11 -8 H-11 Z" fill="#C98BFF"/><circle cx="-6" cy="-1" r="5" fill="#CFE6EA"/><circle cx="6" cy="-1" r="5" fill="#CFE6EA"/>'];
    return '<path d="M-20 34 Q-18 16 0 16 Q18 16 20 34 Z" fill="' + FCOL[(i + 1) % 8] + '"/><circle r="14" fill="' + FACE[i] + '"/><circle cx="-5" cy="-1" r="1.600" fill="' + INK + '"/><circle cx="5" cy="-1" r="1.600" fill="' + INK + '"/>' + h[i] + (i === 0 || i === 4 ? '' : '<path d="M-4 7 Q0 10 4 7" fill="none"/>');
  }
  // statue vue par une caméra : 0 de face, 1 tournée vers la gauche de l'image, 2 de dos, 3 vers la droite
  function pose(v) {
    var f = v === 1 ? -1 : 1, b = '<path d="M-22 40 H22 V32 H-22 Z" fill="#8E93B8"/>';
    if (v === 0) return b + '<path d="M-14 32 Q-16 4 0 4 Q16 4 14 32 Z" fill="#D9DCEB"/><circle cy="-8" r="13" fill="#EEF0F8"/><circle cx="-5" cy="-9" r="1.800" fill="' + INK + '"/><circle cx="5" cy="-9" r="1.800" fill="' + INK + '"/><path d="M0 -8 V-3 M-4 1 H4" fill="none"/><circle cx="-9" cy="20" r="4" fill="#EEF0F8"/><circle cx="9" cy="20" r="4" fill="#EEF0F8"/>';
    if (v === 2) return b + '<path d="M-14 32 Q-16 4 0 4 Q16 4 14 32 Z" fill="#D9DCEB"/><circle cy="-8" r="13" fill="#EEF0F8"/><path d="M-12 -12 Q0 -26 12 -12 Q11 4 0 4 Q-11 4 -12 -12 Z" fill="#A9AECB"/><path d="M0 8 V30" fill="none"/>';
    return b + '<g transform="scale(' + f + ' 1)"><path d="M-9 32 Q-12 4 0 4 Q12 6 9 32 Z" fill="#D9DCEB"/><circle cx="1" cy="-8" r="12" fill="#EEF0F8"/><path d="M12 -10 L20 -5 L12 -3 M-10 -14 Q-4 -24 6 -19 Q-4 -12 -8 0 Z" fill="#A9AECB"/><circle cx="7" cy="-10" r="1.800" fill="' + INK + '"/><path d="M4 14 L22 12" stroke-width="6"/><path d="M4 14 L22 12" stroke="#EEF0F8" stroke-width="2"/></g>';
  }
  function lock(x, y) { return '<g transform="translate(' + x + ' ' + y + ')" class="lk"><path d="M-6 -2 V-7 A6 6 0 0 1 6 -7 V-2" fill="none" stroke="#8B90B8" stroke-width="3"/><rect x="-9" y="-2" width="18" height="13" rx="3" fill="#8B90B8" stroke="none"/></g>'; }
  var ARW = { h: 'M0 -13 L13 6 H5 V14 H-5 V6 H-13 Z', b: 'M0 13 L13 -6 H5 V-14 H-5 V-6 H-13 Z', g: 'M-13 0 L6 -13 V-5 H14 V5 H6 V13 Z', d: 'M13 0 L-6 -13 V-5 H-14 V5 H-6 V13 Z' };
  function pad(s, mine, wait) {
    var P = { h: [270, 40], g: [243, 97], d: [297, 97], b: [270, 154] }, h = ''; if (wait) { P.g = [243, 97]; P.att = [270, 211]; }
    for (var c in P) { var m = mine(c); h += '<g transform="translate(' + P[c][0] + ' ' + P[c][1] + ')" class="key' + (m ? '' : ' no') + '"' + (m ? act({ c: c }) : '') + '><rect x="-25" y="-25" width="50" height="50" rx="13" fill="' + (m ? 'var(--mc)' : '#3A3F68') + '"/>' + (c === 'att' ? '<path d="M-6 -9 V9 M6 -9 V9" stroke-width="6"/>' : '<path d="' + ARW[c] + '" fill="' + (m ? '#FFFDF4' : '#5B618F') + '"/>') + '</g>'; }
    return h;
  }

  /* ================================ mécanismes ================================ */
  // draw(s, mine, known) → SVG (320 × 236) ; known = fragments que ce téléphone connaît
  var M = {};
  M.code = {
    draw: function (s, mine) {
      var L = s.pub.L, w = Math.min(64, 300 / L), x0 = 160 - w * L / 2;
      return '<rect x="' + (x0 - 10) + '" y="22" width="' + (w * L + 20) + '" height="192" rx="20" fill="#565C8C"/>' + s.s.v.map(function (v, i) {
        var x = x0 + w * i + w / 2, m = mine(i); return '<g><rect x="' + (x - w / 2 + 3) + '" y="66" width="' + (w - 6) + '" height="104" rx="10" fill="' + (m ? '#FFFDF4' : '#8A8FB6') + '" data-w="' + i + '"/>' + T(x, 88, (v + 9) % 10, 21, { f: '#B9B6CE' }) + T(x, 134, v, 46) + T(x, 165, (v + 1) % 10, 21, { f: '#B9B6CE' }) + T(x, 240, '', 10) +
          (m ? '<g class="key"' + act({ c: i, v: (v + 9) % 10 }) + '><rect x="' + (x - w / 2) + '" y="22" width="' + w + '" height="44" fill="transparent" stroke="none"/><path d="M' + (x - 14) + ' 54 L' + x + ' 34 L' + (x + 14) + ' 54 Z" fill="var(--mc)"/></g><g class="key"' + act({ c: i, v: (v + 1) % 10 }) + '><rect x="' + (x - w / 2) + '" y="170" width="' + w + '" height="44" fill="transparent" stroke="none"/><path d="M' + (x - 14) + ' 182 L' + x + ' 202 L' + (x + 14) + ' 182 Z" fill="var(--mc)"/></g>' : lock(x, 46)) + '</g>';
      }).join('') + '<path d="M' + (x0 - 2) + ' 100 H' + (x0 + w * L + 2) + ' M' + (x0 - 2) + ' 142 H' + (x0 + w * L + 2) + '" stroke="#E8483F" stroke-width="2" opacity=".7"/>';
    },
    drag: function (s, e, p, mine) { var w = e.target.dataset && e.target.dataset.w; if (w === undefined || !mine(+w)) return null; var i = +w, y0 = p.y, v0 = s.s.v[i], last = v0; return { move: function (q) { var v = ((v0 - Math.round((q.y - y0) / 26)) % 10 + 10) % 10; if (v !== last) { last = v; send({ c: i, v: v }); V.ctx.tone(700 + v * 30, 0.03, 'square'); } }, live: 1 }; }
  };
  function pips(n, L, y) { return '<g>' + seq(L).map(function (i) { return '<circle cx="' + (160 + (i - (L - 1) / 2) * 26) + '" cy="' + y + '" r="8" fill="' + (i < n ? '#5FE08A' : '#3A3F68') + '"/>'; }).join('') + '</g>'; }
  M.symboles = {
    draw: function (s, mine) {
      var n = s.pub.T, C = n > 9 ? 4 : 3, w = C === 4 ? 74 : 92, h = 64, x0 = 160 - w * C / 2; return s.pub && seq(n).map(function (i) { var x = x0 + (i % C) * w + w / 2, y = 4 + Math.floor(i / C) * (h + 2) + h / 2, m = mine(i), g = s.my.cv[i], l = s.s.last && s.s.last[0] === i; return '<g class="' + (m ? 'key' : 'no') + (l ? s.s.last[1] ? ' okp' : ' kop' : '') + '"' + (m ? act({ c: i }) : '') + '><rect x="' + (x - w / 2 + 3) + '" y="' + (y - h / 2 + 2) + '" width="' + (w - 6) + '" height="' + (h - 4) + '" rx="12" fill="' + (m ? '#E9E3FF' : '#434871') + '"/>' + (g ? glyph(g.g, x, y, 0.86) : lock(x, y - 1)) + '</g>'; }).join('') + pips(s.s.n, s.pub.L, 218);
    }
  };
  M.musique = {
    draw: function (s, mine) {
      var n = s.pub.K, w = 300 / n; return '<path d="M4 184 H316 V204 H4 Z" fill="#7A5A3C"/>' + seq(n).map(function (i) { var x = 10 + w * i + w / 2, H = 166 - i * (100 / n), m = mine(i), l = s.s.last && s.s.last[0] === i; return '<g class="' + (m ? 'key' : 'no') + (l ? s.s.last[1] ? ' okp' : ' kop' : '') + '"' + (m ? act({ c: i }) : '') + ' data-n="' + i + '"><rect x="' + (x - w / 2) + '" y="0" width="' + w + '" height="204" fill="transparent" stroke="none"/><path d="M' + (x - w / 2 + 6) + ' ' + (184 - H) + ' H' + (x + w / 2 - 6) + ' V168 L' + x + ' 184 L' + (x - w / 2 + 6) + ' 168 Z" fill="' + (m ? 'var(--mc)' : '#565C8C') + '"/><path d="M' + (x - w / 2 + 12) + ' 146 H' + (x + w / 2 - 12) + ' L' + x + ' 160 Z" fill="' + INK + '"/>' + (m ? '' : lock(x, 192 - H + 14)) + '</g>'; }).join('') + T(34, 226, 'grave', 15, { f: '#C9CCEA' }) + T(288, 226, 'aigu', 15, { f: '#C9CCEA' }) + pips(s.s.n, s.pub.L, 220);
    }
  };
  function pat(id, col, p) { return '<pattern id="' + id + '" width="12" height="12" patternUnits="userSpaceOnUse" stroke="none"' + (p === 1 ? ' patternTransform="rotate(45)"' : '') + '><rect width="12" height="12" fill="' + col + '"/>' + (p === 1 ? '<rect width="5" height="12" fill="#FFFDF4"/>' : p === 2 ? '<circle cx="6" cy="6" r="3" fill="#FFFDF4"/>' : '') + '</pattern>'; }
  M.cables = {
    yl: function (s, i) { return 24 + i * (196 / (s.pub.W - 1)); },
    draw: function (s, mine) {
      var me = this, W = s.pub.W, h = '<defs>', w = '', d = V.drag; seq(W).forEach(function (i) { var c = s.my.cv[i]; if (c) h += pat('cb' + i, D.COULEURS[c.col][1], c.pat); }); h += '</defs><rect x="2" y="0" width="316" height="236" rx="16" fill="#2A2F57"/>';
      seq(W).forEach(function (i) { var y = me.yl(s, i); h += '<g><rect x="258" y="' + (y - 17) + '" width="50" height="34" rx="9" fill="#565C8C"/><circle cx="262" cy="' + y + '" r="9" fill="' + INK + '"/>' + T(290, y + 8, LET[i], 22, { f: '#FFFDF4' }) + '</g>'; });
      seq(W).forEach(function (i) { var y = me.yl(s, i), c = s.my.cv[i], m = mine(i), f = c ? 'url(#cb' + i + ')' : '#6B7099', to = s.s.k[i], ex = to >= 0 ? 262 : 98, ey = to >= 0 ? me.yl(s, to) : y + 10; if (d && d.i === i) { ex = d.x; ey = d.y; } w += '<path d="M66 ' + y + ' C' + (ex > 150 ? 150 : 90) + ' ' + y + ' ' + (ex > 150 ? 180 : 90) + ' ' + ey + ' ' + ex + ' ' + ey + '" fill="none" stroke="' + INK + '" stroke-width="17"/><path d="M66 ' + y + ' C' + (ex > 150 ? 150 : 90) + ' ' + y + ' ' + (ex > 150 ? 180 : 90) + ' ' + ey + ' ' + ex + ' ' + ey + '" fill="none" stroke="' + f + '" stroke-width="12"/>'; h += '<g><rect x="6" y="' + (y - 17) + '" width="64" height="34" rx="9" fill="' + (c ? f : '#434871') + '"/>' + (m ? '' : lock(36, y - 2)) + '</g>'; });
      return h + '<g stroke-linecap="round">' + w + '</g>';
    },
    drag: function (s, e, p, mine) { var me = this, W = s.pub.W, i = -1; seq(W).forEach(function (k) { if (Math.abs(p.y - me.yl(s, k)) < 98 / (W - 1) && p.x < 130 && mine(k)) i = k; }); if (i < 0 && p.x > 220) seq(W).forEach(function (k) { if (mine(k) && s.s.k[k] >= 0 && Math.abs(p.y - me.yl(s, s.s.k[k])) < 20) i = k; }); if (i < 0) return null; V.ctx.sfx('tap'); return { i: i, x: p.x, y: p.y, move: function (q) { this.x = q.x; this.y = q.y; paint(); }, up: function (q) { var t = -1; seq(W).forEach(function (k) { if (q.x > 210 && Math.abs(q.y - me.yl(s, k)) < 98 / (W - 1)) t = k; }); send({ c: i, v: t }); if (t >= 0) { V.ctx.tone(120, 0.08, 'square'); V.ctx.tone(880, 0.06); V.ctx.vibrate(20); } } }; }
  };
  M.labyrinthe = {
    draw: function (s, mine, known) {
      var S = s.pub.S, u = 212 / S, ox = 6, oy = 12, h = '<rect x="0" y="6" width="224" height="224" rx="12" fill="#23284F"/>', w = '';
      for (var c = 0; c < S * S; c++) { var x = ox + (c % S) * u, y = oy + Math.floor(c / S) * u; h += '<rect x="' + (x + 1.5) + '" y="' + (y + 1.5) + '" width="' + (u - 3) + '" height="' + (u - 3) + '" rx="4" fill="#3A3F68" stroke="none" data-cell="' + c + '"/>'; }
      known.forEach(function (f) { if (f.m) f.m.forEach(function (a) { var x = ox + (a[0] % S) * u, y = oy + Math.floor(a[0] / S) * u; h += '<rect x="' + x + '" y="' + y + '" width="' + u + '" height="' + u + '" fill="#6E76B8" stroke="none"/>'; if (a[1] & 1 && a[0] % S < S - 1) w += 'M' + (x + u) + ' ' + y + ' V' + (y + u); if (a[1] & 2 && a[0] < S * (S - 1)) w += 'M' + x + ' ' + (y + u) + ' H' + (x + u); }); });
      h += '<path d="' + w + 'M0 0" stroke="#FFE08A" stroke-width="5" fill="none"/>';
      s.s.hit.forEach(function (q) { var c = parseInt(q, 10), d = q.replace(/\d+/, ''), x = ox + (c % S) * u + u / 2, y = oy + Math.floor(c / S) * u + u / 2, v = { h: [0, -1], b: [0, 1], g: [-1, 0], d: [1, 0] }[d]; var a = x + v[0] * u / 2, b = y + v[1] * u / 2; h += '<path d="M' + (a - (v[1] ? u / 2 - 4 : 0)) + ' ' + (b - (v[0] ? u / 2 - 4 : 0)) + ' L' + (a + (v[1] ? u / 2 - 4 : 0)) + ' ' + (b + (v[0] ? u / 2 - 4 : 0)) + '" stroke="#E8483F" stroke-width="5"/>'; });
      s.pub.ex.forEach(function (c, i) { var x = ox + (c % S) * u + u / 2, y = oy + Math.floor(c / S) * u + u / 2, good = known.some(function (f) { return f.ex === i; }); h += '<g transform="translate(' + x + ' ' + y + ')"><path d="M-10 13 V-5 A10 10 0 0 1 10 -5 V13 Z" fill="' + (good ? '#5FE08A' : '#C9975B') + '"/>' + T(0, 8, LET[i], 16) + '</g>'; });
      var px = ox + (s.s.p % S) * u + u / 2, py = oy + Math.floor(s.s.p / S) * u + u / 2; return h + '<g class="pawn" style="transform:translate(' + px + 'px,' + py + 'px)"><circle r="' + (u * 0.62) + '" fill="#FFE08A" opacity=".28" stroke="none"/><circle r="' + (u * 0.27) + '" fill="var(--mc)"/><circle cx="-3" cy="-2" r="1.500" fill="' + INK + '"/><circle cx="3" cy="-2" r="1.500" fill="' + INK + '"/></g>' + pad(s, mine);
    }
  };
  M.gardes = {
    draw: function (s, mine, known) {
      var W = 6, u = 37, oy = 24, ox = 0, h = '<rect x="0" y="' + (oy - 2) + '" width="224" height="' + (u * 5 + 5) + '" rx="8" fill="#23284F"/>', X = function (c) { return ox + 1 + (c % W) * u + u / 2; }, Y = function (c) { return oy + Math.floor(c / W) * u + u / 2; };
      seq(6).forEach(function (i) { h += T(X(i), 17, LET[i], 14, { f: '#C9CCEA' }); });
      for (var c = 0; c < 30; c++) h += '<rect x="' + (X(c) - u / 2 + 1) + '" y="' + (Y(c) - u / 2 + 1) + '" width="' + (u - 2) + '" height="' + (u - 2) + '" rx="4" fill="' + ((c + Math.floor(c / 6)) % 2 ? '#454B7C' : '#3A3F68') + '" stroke="none"/>';
      seq(5).forEach(function (i) { h += '<text x="6" y="' + (oy + i * u + 14) + '" font-size="12" fill="#9BA1D0" stroke="none">' + (i + 1) + '</text>'; });
      s.pub.bl.forEach(function (c) { h += '<g transform="translate(' + X(c) + ' ' + Y(c) + ')"><ellipse cy="12" rx="13" ry="4" fill="#1B1F42" stroke="none"/><path d="M-10 13 L-7 -2 H7 L10 13 Z" fill="#8E93B8"/><circle cy="-8" r="7" fill="#D9DCEB"/></g>'; });
      h += '<g transform="translate(' + X(s.pub.out) + ' ' + Y(s.pub.out) + ')"><path d="M-12 16 V-5 A12 12 0 0 1 12 -5 V16 Z" fill="' + (s.s.k ? '#5FE08A' : '#C9975B') + '"/>' + (s.s.k ? '' : lock(0, 0)) + '</g>';
      known.forEach(function (f) { if (f.key !== undefined && !s.s.k) h += '<g transform="translate(' + X(f.key) + ' ' + Y(f.key) + ') rotate(-35)"><circle cx="-7" r="6" fill="#FFD23F"/><path d="M-1 0 H13 M8 0 V6 M13 0 V6" fill="none" stroke-width="4"/></g>'; });
      known.forEach(function (f) { if (!f.g) return; var g = f.g, a = K.gpos(g, s.s.t), b = K.gpos(g, s.s.t + 1); h += '<path d="M' + X(g.l[0]) + ' ' + Y(g.l[0]) + ' L' + X(g.l[g.l.length - 1]) + ' ' + Y(g.l[g.l.length - 1]) + '" stroke="#E8483F" stroke-dasharray="2 8" stroke-width="4" opacity=".8"/><rect x="' + (X(b) - u / 2 + 3) + '" y="' + (Y(b) - u / 2 + 3) + '" width="' + (u - 6) + '" height="' + (u - 6) + '" rx="6" fill="rgba(232,72,63,.35)" stroke="#E8483F" stroke-dasharray="4 5"/><g class="pawn" style="transform:translate(' + X(a) + 'px,' + Y(a) + 'px)"><path d="M-10 13 Q-11 -2 0 -2 Q11 -2 10 13 Z" fill="#E8483F"/><circle cy="-6" r="7" fill="#F1C9A0"/><path d="M-9 -9 H9 L6 -15 H-6 Z" fill="#2B3A8A"/></g>'; });
      return h + '<g class="pawn" style="transform:translate(' + X(s.s.p) + 'px,' + Y(s.s.p) + 'px)"><circle r="16" fill="#FFE08A" opacity=".3" stroke="none"/><path d="M-9 12 Q-10 -9 0 -9 Q10 -9 9 12 Z" fill="var(--mc)"/><path d="M-8 -3 H8" stroke-width="6"/><circle cx="-3" cy="-3" r="1.600" fill="#fff" stroke="none"/><circle cx="4" cy="-3" r="1.600" fill="#fff" stroke="none"/></g>' + (s.s.k ? T(112, 230, 'Clé en poche, filez à la porte !', 15, { f: '#5FE08A' }) : T(112, 230, 'Il manque la clé', 15, { f: '#C9CCEA' })) + pad(s, mine, 1);
    }
  };
  M.coffre = {
    draw: function (s, mine) {
      var m = mine('cadran'), d = V.drag, a = d && d.a !== undefined ? d.a : s.s.at * 9, h = '<rect x="0" y="4" width="224" height="228" rx="20" fill="#565C8C"/><circle cx="112" cy="118" r="102" fill="#2A2F57"/>';
      for (var i = 0; i < 40; i++) { var q = i * 9 * Math.PI / 180, c = Math.sin(q), t = -Math.cos(q); h += '<path d="M' + (112 + 98 * c).toFixed(1) + ' ' + (118 + 98 * t).toFixed(1) + ' L' + (112 + (i % 5 ? 91 : 86) * c).toFixed(1) + ' ' + (118 + (i % 5 ? 91 : 86) * t).toFixed(1) + '" stroke="#FFFDF4" stroke-width="' + (i % 5 ? 2 : 3.5) + '"/>'; if (i % 5 === 0) h += T((112 + 73 * c).toFixed(1), (124 + 73 * t).toFixed(1), i, 17, { f: '#FFFDF4' }); }
      h += '<g transform="translate(112 118) rotate(' + a.toFixed(1) + ')"' + (m ? '' : ' opacity=".55"') + '><circle r="58" fill="' + (m ? 'var(--mc)' : '#8A8FB6') + '"/><path d="M0 -82 L8 -58 H-8 Z" fill="#E8483F"/>' + seq(12).map(function (i) { return '<path d="M0 -58 V-49" transform="rotate(' + i * 30 + ')"/>'; }).join('') + '<circle r="38" fill="#FFFDF4"/></g>' + T(112, 131, ((Math.round(a / 9) % 40) + 40) % 40, 36);
      h += T(272, 26, 'Essai', 16, { f: '#C9CCEA' }); for (i = 0; i < s.pub.L; i++) { var e = s.s.l[i], y = 56 + i * 38; h += '<rect x="232" y="' + (y - 18) + '" width="84" height="33" rx="9" fill="' + (e ? '#FFFDF4' : '#3A3F68') + '"/>' + (e ? '<path d="' + (e[0] > 0 ? 'M242 ' + (y + 3) + ' A9 9 0 1 1 256 ' + (y + 6) + ' M256 ' + (y - 1) + ' V' + (y + 7) + ' H249' : 'M258 ' + (y + 3) + ' A9 9 0 1 0 244 ' + (y + 6) + ' M244 ' + (y - 1) + ' V' + (y + 7) + ' H251') + '" fill="none" stroke-width="3"/>' + T(290, y + 7, e[1], 22) : ''); }
      return h + (m ? '<g class="key"' + act({ c: 'cadran', z: 1 }) + '><rect x="232" y="188" width="84" height="44" rx="12" fill="#E98A7E"/>' + T(274, 216, 'Effacer', 18) + '</g>' : '');
    },
    drag: function (s, e, p, mine) {
      if (!mine('cadran') || Math.hypot(p.x - 112, p.y - 118) > 108) return null; var a0 = Math.atan2(p.y - 118, p.x - 112), base = s.s.at * 9;
      return { a: base, move: function (q) { var a = Math.atan2(q.y - 118, q.x - 112), k = a - a0; while (k > Math.PI) k -= 2 * Math.PI; while (k < -Math.PI) k += 2 * Math.PI; a0 = a; var o = Math.round(this.a / 9); this.a += k * 180 / Math.PI; if (Math.round(this.a / 9) !== o) { V.ctx.tone(1500, 0.02, 'square'); V.ctx.vibrate(5); } paint(); }, up: function () { var t = Math.round(this.a / 9) - Math.round(base / 9); if (!t) return; send({ c: 'cadran', d: t > 0 ? 1 : -1, v: ((Math.round(this.a / 9) % 40) + 40) % 40 }); V.ctx.tone(220, 0.08, 'square'); } };
    }
  };
  M.leviers = {
    x: function (s, i) { var w = 316 / s.pub.L; return 2 + w * i + w / 2; },
    draw: function (s, mine) {
      var me = this, d = V.drag, h = '<rect x="0" y="2" width="320" height="232" rx="16" fill="#2A2F57"/>'; seq(s.pub.L).forEach(function (i) {
        var x = me.x(s, i), m = mine(i), v = d && d.i === i ? d.v : s.s.v[i], y = 190 - v * 34; h += '<g' + (m ? '' : ' opacity=".5"') + '><rect x="' + (x - 7) + '" y="44" width="14" height="156" rx="7" fill="#14183A"/>' + seq(5).map(function (k) { return '<path d="M' + (x - 14) + ' ' + (190 - k * 34) + ' H' + (x - 8) + ' M' + (x + 8) + ' ' + (190 - k * 34) + ' H' + (x + 14) + '" stroke="#C9CCEA"/>'; }).join('') + '<g class="lev" style="transform:translate(' + x + 'px,' + y + 'px)"><rect x="-17" y="-12" width="34" height="24" rx="9" fill="' + (m ? FCOL[i] : '#6B7099') + '"/><path d="M-9 0 H9" stroke-width="3"/></g><g transform="translate(' + x + ' 24) scale(1.150)" fill="' + FCOL[i] + '">' + FORM[i] + '</g>' + T(x, 226, v + 1, 17, { f: '#FFFDF4' }) + '</g>';
      }); return h;
    },
    drag: function (s, e, p, mine) { var me = this, i = -1; seq(s.pub.L).forEach(function (k) { if (mine(k) && Math.abs(p.x - me.x(s, k)) < 158 / s.pub.L) i = k; }); if (i < 0) return null; function val(q) { return Math.max(0, Math.min(4, Math.round((190 - q.y) / 34))); } var o = { i: i, v: val(p), move: function (q) { var v = val(q); if (v !== this.v) { this.v = v; V.ctx.tone(200 + v * 60, 0.05, 'square'); V.ctx.vibrate(10); paint(); } }, up: function () { send({ c: i, v: this.v }); V.ctx.tone(140, 0.08, 'square'); } }; V.drag = o; paint(); return o; }
  };
  M.portraits = {
    draw: function (s, mine) {
      var n = s.pub.n, w = 316 / n, d = V.drag, h = '<rect x="0" y="0" width="320" height="236" rx="14" fill="#5E2F4E"/><path d="M0 196 H320" stroke-width="6"/><rect x="0" y="198" width="320" height="38" fill="#3E2138" stroke="none"/>', top = '';
      s.s.o.forEach(function (c, i) { var x = 2 + w * i + w / 2, y = 100, m = mine(c), dr = d && d.c === c; if (dr) { x = d.x; y = d.y; } var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + Math.min(1.15, w / 58) * (dr ? 1.12 : 1) + ')"><path d="M0 -74 L-14 -52 M0 -74 L14 -52" fill="none" stroke-width="2"/><rect x="-26" y="-52" width="52" height="92" rx="5" fill="' + (m ? '#F2B544' : '#8A7A5A') + '"/><rect x="-20" y="-46" width="40" height="80" fill="' + ['#BFE0D8', '#D9CBEE', '#F3D9A6', '#F2B9B0', '#B9D3F0', '#CFE5B4'][c] + '"/>' + perso(c) + '<rect x="-29" y="42" width="58" height="21" rx="4" fill="#FFFDF4"/>' + T(0, 58, D.PERSOS[c].replace(/^L[ea] /, ''), 15) + '</g>'; if (dr) top = g; else h += g; if (!dr) h += T(2 + w * i + w / 2, 224, i + 1, 20, { f: '#F2B544' }); });
      return h + top;
    },
    drag: function (s, e, p, mine) { var w = 316 / s.pub.n, i = Math.floor((p.x - 2) / w), c = s.s.o[i]; if (c === undefined || !mine(c)) { if (c !== undefined) toast(D.PERSOS[c] + ' : demande à quelqu’un d’autre', ''); return null; } V.ctx.sfx('tap'); return { c: c, x: p.x, y: p.y, move: function (q) { this.x = q.x; this.y = q.y; paint(); }, up: function (q) { var t = Math.max(0, Math.min(s.pub.n - 1, Math.floor((q.x - 2) / w))); if (t !== i) { send({ c: c, v: t }); V.ctx.sfx('play'); } } }; }
  };
  M.chiffre = {
    draw: function (s, mine) {
      var c0 = s.my.c[0], cv = c0 !== undefined ? s.my.cv[c0] : null, L = s.pub.L, w = Math.min(46, 312 / L), h = '<rect x="0" y="0" width="320" height="106" rx="14" fill="#EADFC4"/><path d="M14 98 H306" stroke-width="2" stroke-dasharray="3 6"/>';
      seq(L).forEach(function (i) { var x = 160 + (i - (L - 1) / 2) * w; h += cv ? glyph(cv.msg[i], x, 36, 0.62) : lock(x, 34); h += '<rect x="' + (x - w / 2 + 3) + '" y="64" width="' + (w - 6) + '" height="34" rx="6" fill="' + (i < s.s.n ? '#5FE08A' : i === s.s.n ? '#FFE08A' : '#FFFDF4') + '"/>' + (i < s.s.n ? T(x, 90, (s.s.w || '')[i] || '', 24) : ''); });
      s.pub.keys.forEach(function (k, i) { var x = 28 + (i % 6) * 53, y = 142 + Math.floor(i / 6) * 58, m = mine(i), l = s.s.last && s.s.last[0] === i; h += '<g class="' + (m ? 'key' : 'no') + (l ? s.s.last[1] ? ' okp' : ' kop' : '') + '"' + (m ? act({ c: i }) : '') + '><rect x="' + (x - 24) + '" y="' + (y - 26) + '" width="48" height="52" rx="11" fill="' + (m ? 'var(--mc)' : '#434871') + '"/>' + T(x, y + 11, k, 30, { f: m ? INK : '#7C82AE' }) + '</g>'; }); return h;
    }
  };
  M.fioles = {
    draw: function (s, mine) {
      var n = s.pub.V, w = 316 / n, col = function (i) { return D.COULEURS[s.pub.col[i]][1]; }, h = '<path d="M0 128 H320 V140 H0 Z" fill="#8A6A4A"/><path d="M118 6 H202 M126 6 V40 L112 60 V118 Q112 126 120 126 H200 Q208 126 208 118 V60 L194 40 V6" fill="#DDF1F2" fill-opacity=".35"/>';
      s.s.g.forEach(function (c, i) { h += '<rect x="115" y="' + (115 - i * 9.5) + '" width="90" height="9.500" fill="' + col(c) + '" stroke="none"' + (i === s.s.g.length - 1 ? ' class="pour"' : '') + '/>'; }); h += '<path d="M112 60 V118 Q112 126 120 126 H200 Q208 126 208 118 V60" fill="none"/>' + T(258, 60, s.s.g.length + ' dose' + (s.s.g.length > 1 ? 's' : ''), 18, { f: '#FFFDF4' }) + T(258, 80, '10 au plus', 14, { f: '#C9CCEA' });
      seq(n).forEach(function (i) { var x = 2 + w * i + w / 2, m = mine(i); h += '<g class="' + (m ? 'key' : 'no') + '"' + (m ? act({ c: i }) : '') + '><rect x="' + (x - w / 2) + '" y="140" width="' + w + '" height="96" fill="transparent" stroke="none"/><g' + (m ? '' : ' opacity=".45"') + '><path d="M' + (x - 9) + ' 148 H' + (x + 9) + ' V166 L' + (x + 24) + ' 200 Q' + (x + 25) + ' 212 ' + (x + 16) + ' 212 H' + (x - 16) + ' Q' + (x - 25) + ' 212 ' + (x - 24) + ' 200 L' + (x - 9) + ' 166 Z" fill="' + col(i) + '"/><path d="M' + (x - 13) + ' 148 H' + (x + 13) + '" stroke-width="6"/><circle cx="' + (x - 5) + '" cy="196" r="4" fill="#fff" stroke="none" opacity=".7"/></g>' + T(x, 231, D.COULEURS[s.pub.col[i]][0], 15, { f: m ? '#FFFDF4' : '#8B90B8' }) + '</g>'; }); return h;
    }
  };
  M.miroirs = {
    draw: function (s, mine, known) {
      var S = 5, u = 39, ox = 62, oy = 21, X = function (c) { return ox + (c % S) * u + u / 2; }, Y = function (c) { return oy + Math.floor(c / S) * u + u / 2; }, sd = {}, h = '<rect x="' + (ox - 7) + '" y="' + (oy - 7) + '" width="' + (S * u + 14) + '" height="' + (S * u + 14) + '" rx="8" fill="#23284F"/>';
      for (var c = 0; c < 25; c++) h += '<rect x="' + (X(c) - u / 2 + 1) + '" y="' + (Y(c) - u / 2 + 1) + '" width="' + (u - 2) + '" height="' + (u - 2) + '" rx="4" fill="#3A3F68" stroke="none"/>';
      known.forEach(function (f) { if (f.cr !== undefined) h += '<g transform="translate(' + X(f.cr) + ' ' + Y(f.cr) + ')"><path d="M0 -14 L10 0 L0 14 L-10 0 Z" fill="#6FE3F2"/><path d="M0 -14 V14 M-10 0 H10" stroke-width="1.500"/></g>'; else sd[f.w + (f.sd !== undefined ? 'd' : 'k')] = f.sd !== undefined ? f.sd : f.rk; });
      ['s', 'e'].forEach(function (w) { var d = sd[w + 'd'], k = sd[w + 'k'], cl = w === 's' ? '#FF5D7A' : '#5FE08A'; if (d === undefined) return; if (k === undefined) { h += '<path d="' + ['M' + ox + ' ' + (oy - 8) + ' H' + (ox + S * u), 'M' + (ox + S * u + 8) + ' ' + oy + ' V' + (oy + S * u), 'M' + ox + ' ' + (oy + S * u + 8) + ' H' + (ox + S * u), 'M' + (ox - 8) + ' ' + oy + ' V' + (oy + S * u)][d] + '" stroke="' + cl + '" stroke-width="7" stroke-dasharray="3 11"/>'; return; } var x = d === 1 ? ox + S * u + 15 : d === 3 ? ox - 15 : X(k), y = d === 0 ? oy - 14 : d === 2 ? oy + S * u + 14 : Y(k * S); h += '<g transform="translate(' + x + ' ' + y + ')"><circle r="12" fill="' + cl + '"/>' + (w === 's' ? '<path d="M-4 -6 L6 0 L-4 6 Z" fill="#fff" stroke="none" transform="rotate(' + [90, 180, 270, 0][d] + ')"/>' : lock(0, 0).replace(/#8B90B8/g, INK).replace('translate(0 0)', 'scale(.7)')) + '</g>'; });
      h += T(36, 14, 'nord', 14, { f: '#C9CCEA' }) + T(36, 234, 'sud', 14, { f: '#C9CCEA' }) + T(20, 100, 'ouest', 14, { f: '#C9CCEA' }) + T(290, 100, 'est', 14, { f: '#C9CCEA' });
      s.pub.m.forEach(function (c, i) { var m = mine(i); h += '<g class="' + (m ? 'key' : 'no') + '"' + (m ? act({ c: i }) : '') + '><rect x="' + (X(c) - u / 2) + '" y="' + (Y(c) - u / 2) + '" width="' + u + '" height="' + u + '" rx="7" fill="' + (m ? 'var(--mc)' : '#5B618F') + '" fill-opacity="' + (m ? 0.55 : 0.4) + '" stroke="' + (m ? 'var(--mc)' : 'none') + '"/><g class="mir" style="transform:translate(' + X(c) + 'px,' + Y(c) + 'px) rotate(' + (s.s.o[i] ? 45 : -45) + 'deg)"><path d="M-17 0 H17" stroke-width="10"/><path d="M-16 0 H16" stroke="' + (m ? '#FFFDF4' : '#A9AECB') + '" stroke-width="5"/></g></g>'; });
      if (V.beam && s.s.b) { var b = s.s.b, x0 = X(b[0][1] * S + b[0][0]) - [0, -1, 0, 1][b[0][2]] * 24, dv = [[0, -1], [1, 0], [0, 1], [-1, 0]][b[0][2]], pts = [[X(b[0][1] * S + b[0][0]) - dv[0] * 26, Y(b[0][1] * S + b[0][0]) - dv[1] * 26]]; b[1].forEach(function (c) { pts.push([X(c), Y(c)]); }); pts.push([ox + b[2][0] * u + u / 2, oy + b[2][1] * u + u / 2]); var d = 'M' + pts.map(function (p) { return p.join(' '); }).join(' L'); h += '<path d="' + d + '" fill="none" stroke="#FF5D7A" stroke-width="9" opacity=".45"/><path class="beam" pathLength="100" d="' + d + '" fill="none" stroke="#FFF" stroke-width="3.500"/>'; }
      return h;
    }
  };
  M.statues = {
    pos: function (s, i) { var n = s.pub.n, r = n > 4 ? 3 : 2; return [160 + ((i % r) - (r - 1) / 2) * (r === 3 ? 74 : 92), 74 + Math.floor(i / r) * 88]; },
    draw: function (s, mine) {
      var me = this, h = '<rect x="50" y="22" width="220" height="192" rx="8" fill="#4A6B5B"/><path d="M50 118 H270 M160 22 V214" stroke="#5E8370" stroke-width="16"/><rect x="50" y="22" width="220" height="192" rx="8" fill="none" stroke-width="5"/>' + T(160, 16, 'nord', 15, { f: '#C9CCEA' }) + T(160, 232, 'sud', 15, { f: '#C9CCEA' }) + T(22, 123, 'ouest', 14.5, { f: '#C9CCEA' }) + T(292, 123, 'est', 15, { f: '#C9CCEA' });
      s.s.v.forEach(function (v, i) { var p = me.pos(s, i), m = mine(i); h += '<g class="' + (m ? 'key' : 'no') + '"' + (m ? act({ c: i, v: (v + 1) % 4 }) : '') + '><circle cx="' + p[0] + '" cy="' + p[1] + '" r="34" fill="' + (m ? 'var(--mc)' : '#3A5548') + '"/><g class="mir" style="transform:translate(' + p[0] + 'px,' + p[1] + 'px) rotate(' + v * 90 + 'deg)"><path d="M0 -33 L9 -18 H-9 Z" fill="#E8483F"/><ellipse rx="22" ry="12" fill="#D9DCEB"/><path d="M-19 -2 L-14 -17 M19 -2 L14 -17" stroke-width="7"/><path d="M-19 -2 L-14 -17 M19 -2 L14 -17" stroke="#EEF0F8" stroke-width="3"/><circle cy="-2" r="11" fill="#EEF0F8"/><path d="M-3 -12 L0 -17 L3 -12" fill="#EEF0F8"/></g><g><circle cx="' + (p[0] + 27) + '" cy="' + (p[1] + 25) + '" r="11" fill="#FFFDF4"/>' + T(p[0] + 27, p[1] + 31, i + 1, 16) + '</g></g>'; }); return h;
    }
  };
  M.balance = {
    draw: function (s, mine) {
      var n = s.pub.n, on = s.s.v, h = '<path d="M60 116 H260 L248 132 H72 Z" fill="#8791A6"/><path d="M150 132 H170 V148 H150 Z" fill="#565C8C"/><rect x="0" y="150" width="320" height="10" fill="#8A6A4A"/>', k = on.reduce(function (a, b) { return a + b; }, 0), j = 0, w = 320 / n;
      on.forEach(function (v, i) { if (v) { var m = mine(i), x = 160 + (j - (k - 1) / 2) * Math.min(38, 190 / k); j++; h += '<g class="' + (m ? 'key' : 'no') + '"' + (m ? act({ c: i, v: 0 }) : '') + ' transform="translate(' + x + ' 96)">' + '<rect x="-20" y="-50" width="40" height="72" fill="transparent" stroke="none"/>' + OBJ[s.pub.ob[i]] + '</g>'; } });
      on.forEach(function (v, i) { var m = mine(i), x = w * i + w / 2; h += '<g class="' + (m ? 'key' : 'no') + '"' + (m ? act({ c: i, v: v ? 0 : 1 }) : '') + '><rect x="' + (x - w / 2 + 2) + '" y="166" width="' + (w - 4) + '" height="64" rx="10" fill="' + (m ? v ? '#434871' : 'var(--mc)' : '#3A3F68') + '"/><g transform="translate(' + x + ' 197)" opacity="' + (v ? 0.2 : m ? 1 : 0.5) + '">' + OBJ[s.pub.ob[i]] + '</g>' + (v && m ? '<path d="M' + (x - 9) + ' 204 L' + x + ' 192 L' + (x + 9) + ' 204" fill="none" stroke="#FFFDF4" stroke-width="4"/>' : '') + '</g>'; });
      return h + T(160, 28, k ? k + ' objet' + (k > 1 ? 's' : '') + ' sur le plateau' : 'Plateau vide', 17, { f: '#FFFDF4' });
    }
  };
  M.mosaique = {
    draw: function (s, mine, known) {
      var u = 48, ox = 78, oy = 30, h = '<rect x="' + (ox - 8) + '" y="' + (oy - 6) + '" width="' + (u * 4 + 16) + '" height="' + (u * 4 + 14) + '" rx="12" fill="#23284F"/>';
      seq(4).forEach(function (i) { h += T(ox + u * i + u / 2, 18, LET[i], 19, { f: mine(LET[i]) ? '#FFFDF4' : '#8B90B8' }) + T(ox - 22, oy + u * i + 31, i + 1, 19, { f: '#FFFDF4' }); });
      known.forEach(function (f) { if (f.ax === 'l') h += T(ox + u * 4 + 26, oy + u * f.i + 31, f.r.join(' · ') || '0', 19, { f: '#FFE08A' }); });
      s.s.v.forEach(function (v, i) { var x = ox + (i % 4) * u, y = oy + Math.floor(i / 4) * u, m = mine(LET[i % 4]); h += '<g class="' + (m ? 'key' : 'no') + '"' + (m ? act({ c: i, v: v ? 0 : 1 }) : '') + '><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + (u - 4) + '" height="' + (u - 4) + '" rx="9" fill="' + (v ? '#FFE08A' : m ? '#5F659C' : '#3A3F68') + '"' + (m ? ' stroke="var(--mc)"' : '') + '/>' + (v ? '<path d="M' + (x + 13) + ' ' + (y + 15) + ' Q' + (x + 18) + ' ' + (y + 10) + ' ' + (x + 26) + ' ' + (y + 11) + '" stroke="#fff" fill="none"/>' : '') + '</g>'; }); return h;
    }
  };

  /* ---------- fiches d'indices ---------- */
  var ONMAP = { labyrinthe: 1, gardes: 1, miroirs: 1 };
  function card(f, k, who) {
    var i = '', c = '', t = f.tx;
    if (k === 'symboles') i = '<svg viewBox="-34 -36 68 72">' + glyph(f.g, 0, 0, 0.98) + '</svg>';
    else if (k === 'chiffre') { i = '<svg viewBox="-34 -36 68 72">' + glyph(f.g, 0, 0, 0.98) + '</svg>'; t = '= ' + f.l; c = ' let'; }
    else if (k === 'musique') { var K0 = f.K; i = '<svg viewBox="0 0 90 72"' + SK + '>' + seq(K0).map(function (n) { return '<path d="M6 ' + (64 - n * (56 / (K0 - 1))) + ' H84" stroke-width="2" opacity=".45"/>'; }).join('') + '<ellipse cx="46" cy="' + (64 - f.note * (56 / (K0 - 1))) + '" rx="10" ry="7.500" fill="#1E1A3A"/></svg>'; c = ' snd'; t += '<small>Touche pour écouter</small>'; }
    else if (k === 'leviers') i = '<svg viewBox="-13 -13 26 26"' + SK.replace('2.600', '2') + ' fill="' + FCOL[f.l] + '">' + FORM[f.l] + '</svg>';
    else if (k === 'statues') i = '<svg viewBox="-32 -30 64 74"' + SK + '><rect x="-32" y="-30" width="64" height="74" fill="#BFD6C8" stroke="none"/>' + pose(f.vu) + '</svg>';
    else if (k === 'balance') i = f.i !== undefined ? '<svg viewBox="-23 -23 46 46"' + SK + '>' + OBJ[V.s.pub.ob[f.i]] + '</svg>' : '<svg viewBox="-23 -23 46 46"' + SK + '><path d="M-18 14 H18 M0 14 V-6 M-16 -6 H16 L10 -16 H-10 Z" fill="#F2B544"/></svg>';
    else if (k === 'cables' && f.col !== undefined) i = '<svg viewBox="0 0 40 40"' + SK + '><path d="M6 32 C6 8 34 32 34 8" fill="none" stroke-width="12"/><path d="M6 32 C6 8 34 32 34 8" fill="none" stroke="' + D.COULEURS[f.col][1] + '" stroke-width="7"/></svg>';
    else if (k === 'cables') i = '<svg viewBox="0 0 40 40"' + SK + '><defs>' + pat('cp' + f.pat, '#9AA0CC', f.pat) + '</defs><rect x="3" y="12" width="34" height="16" rx="8" fill="url(#cp' + f.pat + ')"/></svg>';
    else if (k === 'fioles') { var v = f.v !== undefined ? f.v : f.first !== undefined ? f.first : f.last; i = '<svg viewBox="-20 -22 40 44"' + SK + '><path d="M-6 -18 H6 V-6 L16 14 Q16 19 11 19 H-11 Q-16 19 -16 14 L-6 -6 Z" fill="' + D.COULEURS[V.s.pub.col[v]][1] + '"/></svg>'; }
    return '<li class="mn-f' + (i ? ' pic' : '') + c + (t.replace(/<[^>]+>/g, '').length > 42 ? ' lg' : '') + (who === 'ind' ? ' ind' : who ? ' rob' : '') + '"' + (k === 'musique' ? ' data-note="' + f.note + '"' : '') + '>' + (who && who !== 'ind' ? V.ctx.avatar(who, 26) : '') + i + '<span>' + t + '</span></li>';
  }
  var FREQ = [262, 330, 392, 494, 587, 740, 880];

  /* ================================ lieux ================================ */
  function R(i) { var x = Math.sin(i * 91.7 + 4.1) * 9301.7; return x - Math.floor(x); }
  function scene(m, i) {
    var c = D.MISSIONS[m].c, h = '', k, S2 = ' stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
    if (m === 'musee') { h = '<rect width="420" height="170" fill="#2B2F63"/><path d="M0 0 H420 V26 H0 Z" fill="#1D2150"/><path d="M60 0 L150 150 H20 Z" fill="#8FA3FF" opacity=".16"/><g' + S2 + '>'; for (k = 0; k < 3; k++) { var x = 24 + k * 92, f = [['#E98A7E', '<path d="M14 40 Q26 12 38 40 Z" fill="#FFE08A"/>'], ['#7CC4B8', '<circle cx="26" cy="26" r="11" fill="#F6D7B8"/><path d="M14 46 Q26 32 38 46" fill="#7A3FB0"/>'], ['#F3D98B', '<path d="M8 40 L20 20 L30 34 L38 24 L46 40 Z" fill="#4FB477"/>'], ['#C9A8F0', '<path d="M18 40 V24 H34 V40 M14 24 H38 L26 12 Z" fill="#E8483F"/>']][(k + i) % 4]; h += '<g transform="translate(' + x + ' 38)"><rect x="-4" y="-4" width="60" height="58" fill="#C98A1B"/><rect x="2" y="2" width="48" height="46" fill="' + f[0] + '"/>' + f[1] + '</g>'; } h += '<path d="M54 146 V120 H76 V146 Z M58 120 Q50 96 65 94 Q80 96 72 120" fill="#8E93C8"/><path d="M196 146 V118 H224 V146 Z" fill="#8E93C8"/><path d="M200 118 Q198 100 210 98 Q222 100 220 118 M206 98 Q204 86 212 86 Q220 88 214 98" fill="#D9DCEB"/></g>'; }
    else if (m === 'sousmarin') { h = '<rect width="420" height="170" fill="#17485A"/><g' + S2 + '><path d="M-10 22 H430 M-10 34 H430" stroke="#0F3442" stroke-width="7"/>'; for (k = 0; k < 3; k++) { var px = 48 + k * 86; h += '<circle cx="' + px + '" cy="82" r="31" fill="#C98A4B"/><circle cx="' + px + '" cy="82" r="22" fill="#2A8FB0"/>' + ((k + i) % 3 === 0 ? '<path d="M' + (px - 12) + ' 84 Q' + px + ' 72 ' + (px + 8) + ' 84 L' + (px + 16) + ' 77 V91 L' + (px + 8) + ' 84 Q' + px + ' 96 ' + (px - 12) + ' 84 Z" fill="#FFB23F" class="fish"/>' : (k + i) % 3 === 1 ? '<path d="M' + (px - 9) + ' 98 Q' + (px - 13) + ' 72 ' + px + ' 70 Q' + (px + 13) + ' 72 ' + (px + 9) + ' 98" fill="#E98AA8"/><circle cx="' + (px - 4) + '" cy="80" r="2" fill="#1E1A3A"/><circle cx="' + (px + 4) + '" cy="80" r="2" fill="#1E1A3A"/>' : '<circle cx="' + (px - 5) + '" cy="88" r="3" fill="none"/><circle cx="' + (px + 6) + '" cy="76" r="5" fill="none"/>') + [0, 1, 2, 3, 4, 5].map(function (q) { return '<circle cx="' + (px + 27 * Math.cos(q * 1.047)).toFixed(1) + '" cy="' + (82 + 27 * Math.sin(q * 1.047)).toFixed(1) + '" r="2" fill="#1E1A3A" stroke="none"/>'; }).join(''); } h += '<path d="M0 142 Q60 132 120 142 T240 142 T360 142 T480 142 V170 H0 Z" fill="#3FA8C0" opacity=".8" class="water"/></g>'; }
    else if (m === 'manoir') { h = '<rect width="420" height="170" fill="#3A2350"/><path d="M0 116 H420 V170 H0 Z" fill="#26163A"/><g fill="#4C3068">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (q) { return '<path d="M' + (q * 52 + 6) + ' 12 q8 10 0 20 q-8 -10 0 -20 M' + (q * 52 + 32) + ' 64 q8 10 0 20 q-8 -10 0 -20"/>'; }).join('') + '</g><g' + S2 + '><path d="M30 104 V44 A26 26 0 0 1 82 44 V104 Z" fill="#5C7BC8"/><path d="M56 18 V104 M30 66 H82" /><path d="M66 24 L52 50 H62 L50 78" fill="none" stroke="#FFF3B0" stroke-width="4" class="bolt"/><path d="M122 128 H190 V118 Q190 104 178 104 V72 Q156 58 134 72 V104 Q122 104 122 118 Z" fill="#8E2F52"/><path d="M128 128 V140 M184 128 V140"/><path d="M232 146 V92 M216 92 H248 M216 92 V80 M232 92 V74 M248 92 V80" stroke="#E8B24A" stroke-width="5"/><g fill="#FFD23F" class="flm"><path d="M216 80 q-7 -9 0 -19 q7 10 0 19 M232 74 q-7 -9 0 -19 q7 10 0 19 M248 80 q-7 -9 0 -19 q7 10 0 19"/></g></g>'; }
    else if (m === 'labo') { h = '<rect width="420" height="170" fill="#1F4A3C"/><path d="M0 0 H420 V170" fill="none"/><g stroke="#2B6350" stroke-width="2">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (q) { return '<path d="M' + q * 42 + ' 0 V118"/>'; }).join('') + '<path d="M0 40 H420 M0 80 H420"/></g><g' + S2 + '><rect x="-5" y="112" width="300" height="12" fill="#C9D3CF"/><rect x="6" y="124" width="280" height="50" fill="#5C7A70"/><path d="M34 112 V88 L20 112 M24 112 H60 L46 88 V70 H36 V88 Z" fill="#8BE04E"/><path d="M84 112 V60 H100 V112 Q92 120 84 112 Z" fill="#F06BA8"/><rect x="122" y="66" width="56" height="46" rx="6" fill="#2A2F57"/><path d="M128 90 H138 L144 74 L152 104 L158 90 H172" fill="none" stroke="#8BE04E" class="scope"/><path d="M212 112 V80 H232 V112 M206 80 H238 M222 80 V58" fill="#8791A6"/><circle cx="222" cy="46" r="14" fill="#F2B544"/><path d="M238 42 L250 34 L248 46 L262 40" fill="none" stroke="#FFF3B0" stroke-width="4" class="bolt"/></g><path d="M250 170 Q246 138 268 140 Q292 138 288 170 Z" fill="#A6F06A"' + S2 + ' class="goo"/><circle cx="263" cy="153" r="3" fill="#1E1A3A"/><circle cx="276" cy="153" r="3" fill="#1E1A3A"/><path d="M265 161 Q270 165 275 161" fill="none"' + S2 + '/>'; }
    else { h = '<rect width="420" height="170" fill="#2C2A55"/><g' + S2 + '><rect x="14" y="16" width="250" height="92" rx="40" fill="#0D0F2B"/><g fill="#fff" stroke="none">' + seq(22).map(function (q) { return '<circle cx="' + (30 + R(q) * 215).toFixed(0) + '" cy="' + (26 + R(q + 50) * 70).toFixed(0) + '" r="' + (1 + R(q + 9)).toFixed(1) + '"/>'; }).join('') + '</g><circle cx="' + (80 + i * 26) + '" cy="66" r="27" fill="#FFD96B"/><circle cx="' + (72 + i * 26) + '" cy="58" r="6" fill="#E8B24A"/><circle cx="' + (90 + i * 26) + '" cy="74" r="8" fill="#E8B24A"/><circle cx="' + (90 + i * 26) + '" cy="53" r="3.500" fill="#E8B24A"/><path d="M0 126 H290 L276 170 H0 Z" fill="#6B6FA8"/><circle cx="36" cy="144" r="7" fill="#FF7E5F"/><circle cx="60" cy="144" r="7" fill="#5FE08A" class="blk"/><circle cx="84" cy="144" r="7" fill="#FFD23F"/><rect x="112" y="136" width="70" height="17" rx="5" fill="#1B1F42"/><path d="M118 145 H160" stroke="#6FE3F2" class="scope"/><path d="M206 154 V138 M226 154 V134 M246 154 V141" stroke-width="7"/></g>'; }
    // porte
    var dc = { musee: ['#7A4A2B', '#C98A1B'], sousmarin: ['#C98A4B', '#8A5A2E'], manoir: ['#5A2A3E', '#C98BFF'], labo: ['#C9D3CF', '#8BE04E'], station: ['#8E93C8', '#FF7E5F'] }[m], round = m === 'sousmarin';
    return '<svg viewBox="0 0 420 170" preserveAspectRatio="xMaxYMid slice">' + h + '<rect y="150" width="420" height="20" fill="rgba(10,10,30,.45)"/><g class="door"' + S2 + '>' + (round ? '<circle cx="354" cy="92" r="60" fill="#0F3442"/><circle cx="354" cy="92" r="48" fill="#FFF3B0"/>' : '<path d="M306 152 V44 Q306 22 328 22 H380 Q402 22 402 44 V152 Z" fill="#14122E"/><path d="M314 152 V46 Q314 30 330 30 H378 Q394 30 394 46 V152 Z" fill="#FFF3B0"/>') + '<path class="ray" d="M320 60 L60 170 H394 V60 Z" fill="#FFF3B0" stroke="none" opacity="0"/><g class="leaf">' + (round ? '<circle cx="354" cy="92" r="48" fill="' + dc[0] + '"/><g class="whl"><circle cx="354" cy="92" r="20" fill="none" stroke="' + dc[1] + '" stroke-width="7"/><path d="M354 70 V114 M332 92 H376"/></g>' : '<path d="M314 152 V46 Q314 30 330 30 H378 Q394 30 394 46 V152 Z" fill="' + dc[0] + '"/><path d="M326 48 H382 V84 H326 Z M326 96 H382 V138 H326 Z" fill="none" opacity=".5"/><circle cx="380" cy="92" r="6" fill="' + dc[1] + '"/>') + '</g><rect x="332" y="' + (round ? 20 : 6) + '" width="44" height="16" rx="6" fill="' + INK + '"/><circle class="led" cx="354" cy="' + (round ? 28 : 14) + '" r="4.500" fill="#E8483F" stroke="none"/></g></svg>';
  }

  /* ================================ montage ================================ */
  function mount(el, ctx) {
    K = global.MinuitCore; D = global.MinuitData; V = { el: el, ctx: ctx, s: null, ph: '', evn: -1, drag: null, beam: 0, fire: 0, tk: -1, hold: false };
    el.innerHTML = '<div class="mn"><div class="mn-scene"><div class="mn-bg"></div><div class="mn-hud"><div class="mn-clock"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#FFFDF4" stroke="#1E1A3A" stroke-width="3"/><path class="tm" d="M20 20 L20 7" stroke="#E8483F" stroke-width="3.500" stroke-linecap="round"/><path d="M20 20 L20 11" stroke="#1E1A3A" stroke-width="4" stroke-linecap="round"/></svg><b></b></div><div class="mn-doors"></div></div><div class="mn-title"></div><div class="mn-team"></div></div><div class="mn-toast" aria-live="polite"></div><div class="mn-main"><section class="mn-mech"><p class="mn-say op"></p><div class="mn-plate"><svg class="mk" viewBox="0 0 320 236"' + SK + '></svg></div><div class="mn-go"></div></section><section class="mn-info"><p class="mn-say in"></p><ul class="mn-cards"></ul></section></div><div class="mn-foot"></div><div class="mn-over hidden"></div></div>';
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', noctx);
  }
  function noctx(e) { e.preventDefault(); }
  function unmount() { if (!V) return; clearTimeout(V.tt); clearTimeout(V.bt); var el = V.el; if (V.hold) V.ctx.send({ t: 'a', i: V.s.i, h: 0 }); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('contextmenu', noctx); el.innerHTML = ''; V = null; }
  function toast(t, c) { var x = $('.mn-toast'); x.textContent = nb(t); x.className = 'mn-toast on ' + (c || ''); clearTimeout(V.tt); V.tt = setTimeout(function () { if (V) x.className = 'mn-toast'; }, 1900); }
  function send(m) { m.t = 'a'; m.i = V.s.i; V.ctx.send(m); }

  /* ================================ rendu ================================ */
  function render(s, ctx) {
    if (!V) return; s = JSON.parse(JSON.stringify(s)); V.ctx = ctx; V.s = s; // copie : chez l'hôte le snapshot partage ses objets avec l'état
    var ms = D.MISSIONS[s.m], root = $('.mn'), low = s.left / s.tot, inR = s.ph === 'salle' || s.ph === 'porte'; if (ctx.spectating && s.my) { s.my.f = []; s.my.cv = {}; s.my.c = []; }
    root.className = 'mn m-' + s.m + ' ph-' + s.ph + (inR && s.my.c.length ? ' op' : ' inf') + (inR && ONMAP[s.k] ? ' map' : '') + (s.ph === 'salle' && s.left <= 60 ? ' alarm' : '') + (s.ph === 'salle' && s.left <= 20 ? ' panic' : ''); root.style.setProperty('--mc', ms.c);
    if (V.ph !== s.ph + s.i) { var first = !V.ph; V.ph = s.ph + s.i; enter(s, first); }
    $('.mn-clock b').textContent = mmss(s.left); $('.tm').style.transform = 'rotate(' + (-180 * low) + 'deg)';
    html($('.mn-doors'), seq(s.N).map(function (i) { return '<i class="' + (i < s.i || (i === s.i && s.ph === 'porte') || s.win ? 'ok' : i === s.i ? 'now' : '') + '"></i>'; }).join(''));
    s.ev.forEach(function (e) { if (e[0] <= V.evn) return; V.evn = e[0]; if (e[1] === 'bad') { toast('Raté ! −' + e[2] + ' s', 'bad'); ctx.sfx('error'); ctx.tone(110, 0.4, 'sawtooth'); ctx.vibrate([60, 40, 90]); shake(); } else if (e[1] === 'bump') { toast('Un mur ! −3 s', 'bad'); ctx.tone(150, 0.12, 'square'); ctx.vibrate(40); } else if (e[1] === 'indice') { toast('Indice pour tout le monde : −' + e[2] + ' s', 'ind'); ctx.sfx('ding'); } });
    if (s.ph === 'salle' && s.left <= 60 && s.left !== V.tk) { V.tk = s.left; ctx.tone(s.left % 2 ? 330 : 294, 0.06, 'square'); if (s.left <= 10) ctx.vibrate(20); }
    if (inR) room(s); if (s.ph === 'brief') brief(s); if (s.ph === 'fin' || s.ph === 'fini') fin(s);
  }
  function shake() { var m = $('.mn-main'); m.classList.remove('shk'); void m.offsetWidth; m.classList.add('shk'); }
  function enter(s, first) {
    var ov = $('.mn-over'), c = V.ctx, ms = D.MISSIONS[s.m]; ov._h = null; ov.innerHTML = ''; ov.className = 'mn-over hidden'; if (first) V.evn = s.ev.length ? s.ev[s.ev.length - 1][0] : 0; V.drag = null;
    if (s.ph === 'salle') { html($('.mn-bg'), scene(s.m, s.i)); $('.mn-scene').classList.remove('open'); V.fire = s.s.f || 0; V.beam = 0; V.hold = false; c.sfx('whoosh'); $('.mn-cards')._h = null; $('.mn-main').classList.remove('inn'); void $('.mn-main').offsetWidth; $('.mn-main').classList.add('inn'); }
    if (s.ph === 'porte') { if (!$('.mn-bg').innerHTML) html($('.mn-bg'), scene(s.m, s.i)); var last = s.i === s.N - 1; $('.mn-scene').classList.add('open'); ov.className = 'mn-over door'; html(ov, '<div><h2>' + (last ? 'La sortie !' : ['Clac ! Ça s’ouvre', 'Et une de plus !', 'Bien parlé !', 'Quelle équipe !', 'Dernière ligne droite'][s.i % 5]) + '</h2><p>' + ms.rooms[s.i][1] + ' : ' + (s.log ? s.log[s.log.length - 1] : 0) + ' secondes</p></div>'); c.sfx('win'); c.tone(90, 0.9, 'sawtooth'); c.vibrate([30, 30, 80]); }
    html($('.mn-title'), s.ph === 'salle' || s.ph === 'porte' ? '<small>Salle ' + (s.i + 1) + ' sur ' + s.N + '</small><b>' + ms.rooms[s.i][1] + '</b>' : '');
    if (s.ph === 'fin' || s.ph === 'fini') V.end = 0;
  }
  function brief(s) {
    var o = $('.mn-over'), ms = D.MISSIONS[s.m], L = D.LEVELS[s.lv], me = V.ctx.me, ok = s.rdy.indexOf(me) >= 0; if (!o._b) { o._b = 1; o.className = 'mn-over brief'; o.innerHTML = nb('<div class="mn-dos"><div class="pic">' + scene(s.m, 0) + '</div><div class="tx"><span class="st">Très secret</span><small>Dossier numéro ' + (Object.keys(D.MISSIONS).indexOf(s.m) + 1) + '</small><h2>' + ms.n + '</h2><p>' + ms.brief + '</p><p class="rl"><b>Chacun voit autre chose.</b> Parlez, décrivez, écoutez : personne ne peut s’en sortir seul.</p><div class="ds"><span>' + s.N + ' salles</span><span>' + mmss(s.tot) + ' avant minuit</span><span>' + L.n + '</span></div><button class="mn-ok"></button><div class="mn-rdy"></div></div></div>'); }
    var b = $('.mn-ok'); if (b) { b.textContent = nb(ok ? 'On attend les autres… (' + s.bl + ')' : 'J’ai compris !'); b.classList.toggle('done', ok); html($('.mn-rdy'), s.rdy.map(function (p) { return V.ctx.avatar(p, 30); }).join('')); }
  }
  function known(s) { return s.my.f.concat(s.sh || [], (s.radio || []).map(function (x) { return x[1]; })); }
  function paint() { if (!V || !V.s || !V.s.my) return; var s = V.s, my = s.my.c, el = $('.mk'), h = M[s.k].draw(s, function (c) { return my.indexOf(c) >= 0; }, known(s)); if (el._h !== h) { el._h = h; el.innerHTML = h; } }
  function room(s) {
    var k = s.k, kd = D.KINDS[k], op = s.my.c.length > 0, c = V.ctx, sp = c.spectating;
    if (k === 'miroirs' && s.s.f > V.fire) { V.fire = s.s.f; V.beam = 1; c.tone(880, 0.5, 'sawtooth'); c.tone(1320, 0.5, 'triangle'); clearTimeout(V.bt); V.bt = setTimeout(function () { if (V) { V.beam = 0; paint(); } }, 2600); }
    if (!V.drag || V.drag.live) paint();
    html($('.mn-say.op'), '<i>' + kd.n + '</i>' + (sp ? 'Tu regardes : chut !' : op ? kd.op : 'Le mécanisme est entre les mains des autres.')); html($('.mn-say.in'), sp ? 'Les indices restent secrets.' : s.my.f.length ? '<i>À dire</i>' + kd.info : 'Pas d’indice pour toi ici : pose des questions !');
    var go = '';
    if (op && !sp) { if (k === 'leviers') { var n = s.who.filter(function (w) { return w[2]; }).length; go = '<button class="mn-hold' + (s.s.h.indexOf(c.me) >= 0 ? ' on' : '') + '" data-hold="1"><u style="width:' + Math.round(s.s.k * 100) + '%"></u><span>Tenir tous ensemble · ' + s.s.h.length + '/' + n + '</span></button>'; } else if (kd.go && (k !== 'coffre' || s.my.c.indexOf('poignee') >= 0)) go = (k === 'fioles' ? '<button class="sec" data-a="' + esc('{"z":1}') + '">Vider</button>' : '') + '<button data-a="' + esc('{"go":1}') + '">' + kd.go + '</button>'; }
    var g = $('.mn-go'), hb = $('.mn-hold'); if (hb && k === 'leviers' && go) { hb.classList.toggle('on', s.s.h.indexOf(c.me) >= 0); hb.querySelector('u').style.width = Math.round(s.s.k * 100) + '%'; hb.querySelector('span').textContent = 'Tenir tous ensemble · ' + s.s.h.length + '/' + s.who.filter(function (w) { return w[2]; }).length; } else html(g, go);
    var cards = s.my.f.filter(function (f) { return !(k === 'labyrinthe' && f.m) && !(k === 'gardes' && f.g); }).map(function (f) { return card(f, k); }).join(''), zones = s.my.f.length - (cards.match(/<li/g) || []).length;
    if (zones > 0) cards = '<li class="mn-f onmap"><span>' + (k === 'gardes' ? 'Tu vois ' + zones + ' gardien' + (zones > 1 ? 's' : '') + ' sur le plan. Case rouge : son prochain pas.' : 'Tu vois ' + (zones > 1 ? zones + ' morceaux' : 'un morceau') + ' du plan : murs en jaune.') + '</span></li>' + cards;
    if (s.sh.length) cards += '<li class="mn-h">Indices pour tous</li>' + s.sh.filter(function (f) { return !f.m && !f.g; }).map(function (f) { return card(f, k, 'ind'); }).join('');
    var ra = s.radio && !sp ? s.radio.filter(function (x) { return !x[1].m && !x[1].g; }).map(function (x) { return card(x[1], k, x[0]); }).join('') : ''; if (ra) cards += '<li class="mn-h">Dit à voix haute</li>' + ra; html($('.mn-cards'), cards);
    var h = s.h, mine = h && h[0].indexOf(c.me) >= 0;
    html($('.mn-foot'), '<div class="mn-who">' + s.who.map(function (w) { return '<span class="' + (w[0] === c.me ? 'me' : '') + '">' + c.avatar(w[0], 32) + '<em>' + (w[2] ? '<svg viewBox="0 0 24 24"><path d="M7 12 V6 a2 2 0 0 1 4 0 V4 a2 2 0 0 1 4 0 V6 a2 2 0 0 1 4 0 V14 Q19 21 13 21 Q8 21 4 14 Q5 11 7 13 Z" fill="var(--mc)" stroke="#1E1A3A" stroke-width="2" stroke-linejoin="round"/></svg>' : '') + (w[1] ? '<svg viewBox="0 0 24 24"><path d="M3 4 H21 V16 H12 L6 21 V16 H3 Z" fill="#FFFDF4" stroke="#1E1A3A" stroke-width="2" stroke-linejoin="round"/></svg>' : '') + '</em></span>'; }).join('') + (s.off.length ? '<span class="gone">' + c.avatar(s.off[0], 32) + '<em>parti</em></span>' : '') + '</div>' +
      (h && !sp ? '<button class="mn-hint' + (mine ? ' on' : '') + '" data-hint="1">Indice ?<small>−' + h[2] + ' s · ' + h[0].length + '/' + h[1] + ' vote' + (h[1] > 1 ? 's' : '') + '</small></button>' : ''));
    if (s.ph === 'porte') html($('.mn-team'), s.who.map(function (w, i) { return '<span style="animation-delay:' + (0.5 + i * 0.16) + 's">' + c.avatar(w[0], 40) + '</span>'; }).join('')); else html($('.mn-team'), '');
  }
  function fin(s) {
    var o = $('.mn-over'), ms = D.MISSIONS[s.m], c = V.ctx; if (V.end) return; V.end = 1; var ps = c.players.filter(function (p) { return !p.screen; }).slice(0, 8), av = ps.map(function (p, i) { return '<span style="animation-delay:' + i * 0.12 + 's">' + c.avatar(p.pid, 52) + '</span>'; }).join('');
    o.className = 'mn-over end ' + (s.win ? 'win' : 'lose');
    o.innerHTML = nb('<svg class="sky" viewBox="0 0 400 200" preserveAspectRatio="xMidYMin slice"' + SK + '><circle cx="292" cy="62" r="32" fill="#FFF0C2"/><circle cx="282" cy="54" r="6" fill="#EBD49A" stroke="none"/><circle cx="303" cy="72" r="8" fill="#EBD49A" stroke="none"/><g fill="#FFF0C2" stroke="none">' + seq(14).map(function (i) { return '<circle cx="' + Math.round(R(i) * 390) + '" cy="' + Math.round(8 + R(i + 40) * 170) + '" r="1.800"/>'; }).join('') + '</g></svg><svg class="roof" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice"' + SK + '>' + (s.win ? '' : '<path class="spot" d="M186 80 L60 -160 H330 Z" fill="#FFF3B0" opacity=".3" stroke="none"/>') + '<path d="M0 224 V150 H50 V120 H96 V160 H150 V104 L186 76 L222 104 V150 H270 V126 H326 V156 H400 V224 Z" fill="#151A40"/><g fill="#FFD96B" stroke="none"><rect x="62" y="134" width="10" height="13"/><rect x="164" y="118" width="11" height="15"/><rect x="194" y="118" width="11" height="15"/><rect x="286" y="138" width="10" height="13"/><rect x="110" y="176" width="10" height="13"/><rect x="240" y="180" width="10" height="13"/><rect x="306" y="172" width="10" height="13"/></g></svg><div class="res"><div class="tm2">' + av + '</div><h2>' + (s.win ? 'Évasion réussie !' : 'Minuit. Trop tard !') + '</h2><p>' + (s.win ? ms.win : ms.lose) + '</p>' + (s.win ? '<div class="str">' + [0, 1, 2].map(function (i) { return '<svg viewBox="0 0 48 48" class="' + (i < s.st ? 'on' : '') + '" style="animation-delay:' + (0.5 + i * 0.35) + 's"><path d="M24 4 L30 17 L44 19 L34 29 L36 43 L24 36 L12 43 L14 29 L4 19 L18 17 Z" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/></svg>'; }).join('') + '</div>' : '') + '<div class="ds"><span>' + s.log.length + '/' + s.N + ' salles</span><span>' + s.err + ' erreur' + (s.err > 1 ? 's' : '') + '</span><span>' + s.hints + ' indice' + (s.hints > 1 ? 's' : '') + '</span>' + (s.win ? '<span>reste ' + mmss(s.left) + '</span>' : '') + '</div></div>');
    c.sfx(s.win ? 'fanfare' : 'bad'); if (!s.win) for (var i = 0; i < 4; i++) (function (i) { setTimeout(function () { if (V) V.ctx.tone(196, 0.7, 'triangle'); }, i * 600); })(i); c.vibrate(s.win ? [40, 40, 40, 40, 120] : 300);
  }

  /* ================================ gestes ================================ */
  function pt(e) { var r = $('.mk').getBoundingClientRect(), k = Math.min(r.width / 320, r.height / 236); return { x: (e.clientX - r.left - (r.width - 320 * k) / 2) / k, y: (e.clientY - r.top - (r.height - 236 * k) / 2) / k }; }
  // doigt un peu à côté : la commande la plus proche à moins de 26 px
  function near(e) { var o = null, bd = 26; [].forEach.call(qa('.mk [data-a]'), function (n) { var r = n.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (d < bd) { bd = d; o = n; } }); return o; }
  function down(e) {
    if (!V || !V.s) return; var s = V.s, c = V.ctx, t = e.target; if (!t.closest) return;
    if (t.closest('.mn-ok')) { c.send({ t: 'ok' }); c.sfx('play'); return; }
    if (s.ph !== 'salle' || c.spectating) return; var b;
    if ((b = t.closest('[data-hold]'))) { V.hold = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch (x) {} send({ h: 1 }); c.tone(98, 1.2, 'sawtooth'); c.vibrate(30); b.classList.add('on'); return; }
    if ((b = t.closest('[data-hint]'))) { c.send({ t: 'ind', i: s.i }); c.sfx('tap'); return; }
    if ((b = t.closest('[data-note]'))) { V.tapNote = [b, e.clientX, e.clientY]; return; }
    if (t.closest('.mk') && M[s.k].drag && !t.closest('[data-a]') && !V.drag) { var my = s.my.c, p = pt(e), d = M[s.k].drag(s, e, p, function (q) { return my.indexOf(q) >= 0; }); if (d) { d.id = e.pointerId; d.p = p; V.drag = d; try { V.el.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return; } }
    b = t.closest('[data-a]'); if (!b && t.closest('.mk') && !t.closest('.no')) b = near(e);
    if (b) {
      var m = JSON.parse(b.dataset.a); send(m); b.classList.add('hit'); c.vibrate(12);
      if (s.k === 'musique' && m.c !== undefined) c.tone(FREQ[m.c], 0.5, 'triangle'); else if (m.go) { c.sfx('play'); c.tone(130, 0.25, 'square'); } else if (s.k === 'fioles') c.tone(420 + Math.random() * 200, 0.18, 'sine'); else if (s.k === 'statues') c.tone(120, 0.16, 'sawtooth'); else c.sfx('tap'); return;
    }
    if (t.closest('.mk') && t.closest('.no')) { toast('Ce n’est pas à toi : demande aux autres', ''); c.tone(220, 0.06, 'square'); }
  }
  function move(e) { var d = V && V.drag; if (!d || d.id !== e.pointerId) return; d.p = pt(e); if (d.move) d.move(d.p); }
  function up(e) {
    if (!V) return; if (V.hold !== false && V.hold === e.pointerId) { V.hold = false; send({ h: 0 }); var b = $('.mn-hold'); if (b) b.classList.remove('on'); return; }
    if (V.tapNote) { var n = V.tapNote; V.tapNote = null; if (e.type !== 'pointercancel' && Math.hypot(e.clientX - n[1], e.clientY - n[2]) < 12) { V.ctx.tone(FREQ[+n[0].dataset.note], 0.7, 'triangle'); n[0].classList.add('hit'); setTimeout(function () { n[0].classList.remove('hit'); }, 250); } return; }
    var d = V.drag; if (!d || d.id !== e.pointerId) return; V.drag = null; if (d.up && e.type !== 'pointercancel') d.up(pt(e)); paint();
  }

  global.MinuitView = { mount: mount, render: render, unmount: unmount, scene: function (m, i) { D = global.MinuitData; return scene(m, i); } };
})(typeof window !== 'undefined' ? window : globalThis);
