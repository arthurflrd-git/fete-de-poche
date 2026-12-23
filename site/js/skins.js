/* Fête de poche — skins de personnage (originaux, dessinés par code)
 * Un joueur = { name, color (une des 8 couleurs Net.COLORS), skin (id ci-dessous) }.
 * La couleur teinte le corps, le skin ajoute visage + chapeau/accessoire.
 * Sans DOM au chargement.
 *
 *   Skins.SKINS                        [{id, n}]  (12 skins)
 *   Skins.svg(skinId, color, size, hat?) → chaîne SVG (2D : salon, podium, jeux 2D) ; hat = id de Skins.HATS (facultatif)
 *   Skins.HATS / Skins.hat(id)          chapeaux cosmétiques [{id, n, d}] (débloqués par les trophées)
 *   Skins.loadThree()                  → Promise<THREE> (charge three.js r128 à la demande, une seule fois)
 *   Skins.makeSkin3D(THREE, {skin, color})  → THREE.Group low-poly, ~1 unité de haut, pieds en y=0, regarde vers +z
 *        group.userData = { body, head, skinId }  (body : maillage principal à faire rebondir/écraser)
 *   makeSkin3D(THREE, skin)            alias global
 */
(function (global) {
  'use strict';
  var SKINS = [
    { id: 'robot', n: 'Robot' }, { id: 'chat', n: 'Chat' }, { id: 'dino', n: 'Dino' }, { id: 'fantome', n: 'Fantôme' },
    { id: 'chevalier', n: 'Chevalier' }, { id: 'astronaute', n: 'Astronaute' }, { id: 'pingouin', n: 'Pingouin' }, { id: 'renard', n: 'Renard' },
    { id: 'grenouille', n: 'Grenouille' }, { id: 'pirate', n: 'Pirate' }, { id: 'lapin', n: 'Lapin' }, { id: 'magicien', n: 'Magicien' }
  ];
  var INK = '#1E1A3A';
  var S = 'stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"';

  function shade(hex, f) { // f>0 éclaircit, f<0 assombrit
    var n = parseInt(String(hex || '#888888').replace('#', ''), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(c) { return Math.max(0, Math.min(255, Math.round(f > 0 ? c + (255 - c) * f : c * (1 + f)))); }
    return '#' + ((1 << 24) + (m(r) << 16) + (m(g) << 8) + m(b)).toString(16).slice(1);
  }
  var BEAN = 'M22 92 Q14 54 28 36 Q50 14 72 36 Q86 54 78 92 Z';
  function eyes(y, style) {
    y = y || 54;
    if (style === 'visor') return '<rect x="30" y="' + (y - 8) + '" width="40" height="15" rx="7" fill="' + INK + '"/><circle cx="41" cy="' + y + '" r="3.5" fill="#3DF5FF"/><circle cx="59" cy="' + y + '" r="3.5" fill="#3DF5FF"/>';
    return '<ellipse cx="40" cy="' + y + '" rx="6.5" ry="8" fill="#fff" ' + S + '/><ellipse cx="60" cy="' + y + '" rx="6.5" ry="8" fill="#fff" ' + S + '/>' +
      '<circle cx="41.5" cy="' + (y + 1.5) + '" r="3.3" fill="' + INK + '"/><circle cx="61.5" cy="' + (y + 1.5) + '" r="3.3" fill="' + INK + '"/>';
  }
  function smile(y) { y = y || 70; return '<path d="M42 ' + y + ' Q50 ' + (y + 7) + ' 58 ' + y + '" fill="none" ' + S + '/>'; }

  var DRAW = {
    robot: function (c) { return '<path d="M50 20 V8" ' + S + '/><circle cx="50" cy="7" r="5" fill="#FF4F4F" ' + S + '/><rect x="18" y="22" width="64" height="70" rx="14" fill="' + c + '" ' + S + '/>' + eyes(48, 'visor') + '<rect x="38" y="66" width="24" height="8" rx="3" fill="' + shade(c, -0.35) + '" ' + S + '/><circle cx="24" cy="30" r="2.5" fill="' + INK + '"/><circle cx="76" cy="30" r="2.5" fill="' + INK + '"/>'; },
    chat: function (c) { return '<path d="M26 40 L24 14 L44 28 Z M74 40 L76 14 L56 28 Z" fill="' + c + '" ' + S + '/><path d="M28 34 L27 22 L37 29 Z M72 34 L73 22 L63 29 Z" fill="#FFB4C8"/><path d="' + BEAN + '" fill="' + c + '" ' + S + '/>' + eyes(54) + '<path d="M47 63 L53 63 L50 67 Z" fill="#FF7EA0" ' + S + '/><path d="M50 67 Q46 73 42 70 M50 67 Q54 73 58 70" fill="none" ' + S + '/><path d="M20 62 H34 M20 70 L34 67 M80 62 H66 M80 70 L66 67" ' + S.replace('4.5', '3') + '/>'; },
    dino: function (c) { var a = shade(c, -0.3); return '<path d="M58 18 L66 8 L70 22 L80 16 L80 30 L88 30 L82 42" fill="' + a + '" ' + S + '/><path d="' + BEAN + '" fill="' + c + '" ' + S + '/>' + eyes(50) + '<path d="M34 66 Q50 78 66 66" fill="#fff" ' + S + '/><path d="M40 67 L42 71 L44 68 M54 68 L56 71 L58 67" ' + S.replace('4.5', '2.5') + ' fill="none"/><circle cx="32" cy="80" r="3" fill="' + a + '"/><circle cx="66" cy="84" r="3" fill="' + a + '"/>'; },
    fantome: function (c) { var b = shade(c, 0.55); return '<path d="M20 92 V48 A30 30 0 0 1 80 48 V92 L70 84 L60 92 L50 84 L40 92 L30 84 Z" fill="' + b + '" ' + S + '/><ellipse cx="40" cy="52" rx="6" ry="9" fill="' + INK + '"/><ellipse cx="60" cy="52" rx="6" ry="9" fill="' + INK + '"/><ellipse cx="50" cy="70" rx="5" ry="6" fill="' + INK + '"/><circle cx="31" cy="64" r="4" fill="' + c + '" opacity=".7"/><circle cx="69" cy="64" r="4" fill="' + c + '" opacity=".7"/>'; },
    chevalier: function (c) { return '<path d="' + BEAN + '" fill="' + c + '" ' + S + '/><path d="M24 58 Q22 22 50 18 Q78 22 76 58 Z" fill="#C9CED8" ' + S + '/><rect x="30" y="42" width="40" height="8" rx="3" fill="' + INK + '"/><path d="M50 18 V58" ' + S.replace('4.5', '3') + '/><path d="M50 18 C54 4 70 2 74 10 C64 10 58 14 54 20" fill="#E63946" ' + S + '/>' + smile(72); },
    astronaute: function (c) { return '<path d="' + BEAN + '" fill="#F2F4FA" ' + S + '/><rect x="24" y="76" width="52" height="8" fill="' + c + '" ' + S + '/><circle cx="50" cy="50" r="24" fill="#BFE9FF" ' + S + '/><path d="' + 'M34 50 A16 16 0 0 1 50 34' + '" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>' + eyes(52) + '<path d="M74 34 L84 22" ' + S + '/><circle cx="85" cy="20" r="4" fill="' + c + '" ' + S + '/>'; },
    pingouin: function (c) { return '<path d="' + BEAN + '" fill="' + shade(c, -0.45) + '" ' + S + '/><path d="M30 92 Q26 60 50 52 Q74 60 70 92 Z" fill="#FFF" ' + S + '/>' + eyes(46) + '<path d="M42 58 L58 58 L50 68 Z" fill="#FF9F1C" ' + S + '/><path d="M18 64 L8 76 L22 78" fill="' + shade(c, -0.45) + '" ' + S + '/><path d="M82 64 L92 76 L78 78" fill="' + shade(c, -0.45) + '" ' + S + '/>'; },
    renard: function (c) { return '<path d="M80 86 Q100 70 92 50 Q86 72 72 76" fill="' + c + '" ' + S + '/><path d="M92 52 L88 62" ' + S + '/><path d="M24 42 L20 12 L44 30 Z M76 42 L80 12 L56 30 Z" fill="' + c + '" ' + S + '/><path d="' + BEAN + '" fill="' + c + '" ' + S + '/><path d="M28 60 Q50 50 72 60 Q66 86 50 86 Q34 86 28 60 Z" fill="#FFF4E0" ' + S + '/>' + eyes(50) + '<circle cx="50" cy="64" r="4" fill="' + INK + '"/>'; },
    grenouille: function (c) { return '<circle cx="34" cy="30" r="13" fill="' + c + '" ' + S + '/><circle cx="66" cy="30" r="13" fill="' + c + '" ' + S + '/><path d="M18 92 Q12 52 30 40 Q50 32 70 40 Q88 52 82 92 Z" fill="' + c + '" ' + S + '/><circle cx="34" cy="30" r="7" fill="#fff" ' + S + '/><circle cx="66" cy="30" r="7" fill="#fff" ' + S + '/><circle cx="35" cy="31" r="3.5" fill="' + INK + '"/><circle cx="67" cy="31" r="3.5" fill="' + INK + '"/><path d="M30 60 Q50 76 70 60" fill="none" ' + S + '/><circle cx="28" cy="68" r="4" fill="#FF9CC8" opacity=".8"/><circle cx="72" cy="68" r="4" fill="#FF9CC8" opacity=".8"/>'; },
    pirate: function (c) { return '<path d="' + BEAN + '" fill="' + c + '" ' + S + '/><path d="M26 40 Q50 20 74 40 L74 44 Q50 34 26 44 Z" fill="#E63946" ' + S + '/><path d="M74 40 L88 46 L80 52 Z" fill="#E63946" ' + S + '/><circle cx="34" cy="34" r="2.5" fill="#fff"/><circle cx="50" cy="29" r="2.5" fill="#fff"/><circle cx="64" cy="33" r="2.5" fill="#fff"/>' +
      '<ellipse cx="40" cy="56" rx="6.5" ry="8" fill="#fff" ' + S + '/><circle cx="41.5" cy="57.5" r="3.3" fill="' + INK + '"/><ellipse cx="60" cy="56" rx="8" ry="8" fill="' + INK + '"/><path d="M28 46 L72 64" ' + S.replace('4.5', '3') + '/>' + smile(72); },
    lapin: function (c) { var l = shade(c, 0.5); return '<ellipse cx="36" cy="22" rx="8" ry="20" fill="' + c + '" ' + S + '/><ellipse cx="64" cy="22" rx="8" ry="20" fill="' + c + '" ' + S + '/><ellipse cx="36" cy="24" rx="3.5" ry="13" fill="' + l + '"/><ellipse cx="64" cy="24" rx="3.5" ry="13" fill="' + l + '"/><path d="' + BEAN + '" fill="' + c + '" ' + S + '/>' + eyes(54) + '<path d="M47 64 L53 64 L50 67 Z" fill="#FF7EA0" ' + S + '/><rect x="45" y="68" width="10" height="9" rx="2" fill="#fff" ' + S.replace('4.5', '3') + '/><path d="M50 68 V77" ' + S.replace('4.5', '2.5') + '/>'; },
    magicien: function (c) { return '<path d="' + BEAN + '" fill="' + c + '" ' + S + '/><path d="M28 40 L52 2 L74 40 Z" fill="#5B3FD1" ' + S + '/><ellipse cx="50" cy="40" rx="32" ry="7" fill="#5B3FD1" ' + S + '/><path d="M52 16 L54 21 L59 21 L55 24 L57 29 L52 26 L47 29 L49 24 L45 21 L50 21 Z" fill="#FFD23F"/>' + eyes(56) + '<path d="M36 70 Q50 90 64 70 Q58 76 50 76 Q42 76 36 70" fill="#FFF" ' + S + '/>'; }
  };

  var Skins = { SKINS: SKINS, shade: shade };
  Skins.ids = SKINS.map(function (s) { return s.id; });
  Skins.get = function (id) { for (var i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i]; return SKINS[0]; };
  /* Chapeaux : cosmétiques débloqués par les trophées (js/trophees.js). Dessinés au-dessus de la tête. */
  var T3 = S.replace('4.5', '3.5');
  var HATS = [
    { id: 'cotillon', n: 'Cotillon', d: '<path d="M36 26 L51 -8 L66 24 Z" fill="#FF4F9A" ' + T3 + '/><path d="M41 15 L60 19 M46 4 L56 7" stroke="#FFD23F" stroke-width="4" stroke-linecap="round"/><circle cx="51" cy="-9" r="5" fill="#2EE6A8" ' + T3 + '/>' },
    { id: 'couronne', n: 'Couronne', d: '<path d="M30 28 L28 4 L40 15 L50 -2 L60 15 L72 4 L70 28 Z" fill="#FFD23F" ' + T3 + '/><circle cx="50" cy="20" r="3.5" fill="#FF4F9A" ' + T3.replace('3.5', '2') + '/><circle cx="38" cy="22" r="2.5" fill="#3A86FF"/><circle cx="62" cy="22" r="2.5" fill="#2EE6A8"/>' },
    { id: 'casquette', n: 'Casquette', d: '<path d="M27 28 Q28 4 50 4 Q72 4 73 28 Z" fill="#3A86FF" ' + T3 + '/><path d="M60 26 Q84 22 92 30 Q78 34 60 31 Z" fill="#2B5FC7" ' + T3 + '/><circle cx="50" cy="5" r="3.5" fill="#FFD23F" ' + T3.replace('3.5', '2') + '/>' },
    { id: 'aureole', n: 'Auréole', d: '<ellipse cx="50" cy="6" rx="22" ry="7" fill="none" stroke="#1E1A3A" stroke-width="9"/><ellipse cx="50" cy="6" rx="22" ry="7" fill="none" stroke="#FFE680" stroke-width="5"/>' },
    { id: 'noeud', n: 'Nœud', d: '<path d="M64 20 L50 8 L52 30 Z M64 20 L80 8 L78 30 Z" fill="#FF4F9A" ' + T3 + '/><circle cx="64" cy="19" r="5" fill="#FF8FC2" ' + T3 + '/>' },
    { id: 'diademe', n: 'Diadème', d: '<path d="M26 30 Q50 6 74 30" fill="none" stroke="#1E1A3A" stroke-width="8" stroke-linecap="round"/><path d="M26 30 Q50 6 74 30" fill="none" stroke="#E8ECF7" stroke-width="4" stroke-linecap="round"/><path d="M50 4 L57 14 L50 22 L43 14 Z" fill="#9B5DE5" ' + T3 + '/>' },
    { id: 'paille', n: 'Chapeau de paille', d: '<ellipse cx="50" cy="26" rx="38" ry="8" fill="#F4C95D" ' + T3 + '/><path d="M32 26 Q32 4 50 4 Q68 4 68 26 Z" fill="#F4C95D" ' + T3 + '/><path d="M33 20 H67" stroke="#E63946" stroke-width="5"/>' },
    { id: 'etoile', n: 'Étoile filante', d: '<path d="M50 -10 L56 3 L70 4 L59 13 L63 27 L50 19 L37 27 L41 13 L30 4 L44 3 Z" fill="#FFD23F" ' + T3 + '/><path d="M70 0 Q82 -4 90 4 M68 10 Q80 10 86 16" fill="none" stroke="#FFF4E0" stroke-width="3" stroke-linecap="round"/>' },
    { id: 'helice', n: 'Casquette hélice', d: '<path d="M28 28 Q28 8 50 8 Q72 8 72 28 Z" fill="#FF8A3D" ' + T3 + '/><path d="M28 28 Q50 8 50 8 L50 28 Z" fill="#FFD23F" opacity=".9"/><path d="M50 8 V-1" ' + T3 + '/><path d="M30 -4 Q50 -10 50 -2 Q50 6 30 -4 Z M70 -4 Q50 -10 50 -2 Q50 6 70 -4 Z" fill="#2EE6A8" ' + T3 + '/>' },
    { id: 'haut-de-forme', n: 'Haut-de-forme', d: '<rect x="34" y="-6" width="32" height="30" rx="3" fill="#2A2440" ' + T3 + '/><path d="M34 16 H66" stroke="#E63946" stroke-width="6"/><ellipse cx="50" cy="26" rx="28" ry="5" fill="#2A2440" ' + T3 + '/>' },
    { id: 'bandeau', n: 'Bandeau', d: '<rect x="23" y="30" width="54" height="9" rx="4" fill="#E63946" ' + T3 + '/><path d="M76 34 L90 28 L88 40 Z" fill="#E63946" ' + T3 + '/><path d="M44 30 V39 M56 30 V39" stroke="#FFF4E0" stroke-width="3"/>' },
    { id: 'antennes', n: 'Antennes', d: '<path d="M42 26 Q36 10 30 2 M58 26 Q64 10 70 2" fill="none" ' + T3 + '/><circle cx="30" cy="1" r="6" fill="#FF4F9A" ' + T3 + '/><circle cx="70" cy="1" r="6" fill="#2EE6A8" ' + T3 + '/>' },
    { id: 'toque', n: 'Toque de chef', d: '<rect x="35" y="14" width="30" height="14" rx="2" fill="#fff" ' + T3 + '/><path d="M35 16 Q24 2 38 -2 Q42 -12 50 -6 Q58 -12 62 -2 Q76 2 65 16 Z" fill="#fff" ' + T3 + '/>' },
    { id: 'fleur', n: 'Fleur', d: '<g transform="translate(34 16)"><circle cx="0" cy="-9" r="6" fill="#FF8FC2" ' + T3 + '/><circle cx="9" cy="-2" r="6" fill="#FF8FC2" ' + T3 + '/><circle cx="5" cy="8" r="6" fill="#FF8FC2" ' + T3 + '/><circle cx="-6" cy="8" r="6" fill="#FF8FC2" ' + T3 + '/><circle cx="-9" cy="-2" r="6" fill="#FF8FC2" ' + T3 + '/><circle cx="0" cy="0" r="5" fill="#FFD23F" ' + T3 + '/></g>' }
  ];
  var HAT_BY = {}; HATS.forEach(function (h) { HAT_BY[h.id] = h; });
  Skins.HATS = HATS;
  Skins.hat = function (id) { return HAT_BY[id] || null; };
  Skins.svg = function (id, color, size, hat) {
    var f = DRAW[id] || DRAW.robot; size = size || 48;
    var h = hat && HAT_BY[hat];
    return '<svg class="skin" viewBox="' + (h ? '-6 -14 112 114' : '0 0 100 100') + '" width="' + size + '" height="' + size + '" aria-hidden="true"><ellipse cx="50" cy="94" rx="28" ry="4" fill="rgba(0,0,0,.18)"/>' + f(color || '#3A86FF') + (h ? '<g class="hat">' + h.d + '</g>' : '') + '</svg>';
  };

  var threeP = null;
  Skins.loadThree = function () {
    if (global.THREE) return Promise.resolve(global.THREE);
    if (threeP) return threeP;
    threeP = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
      s.onload = function () { res(global.THREE); };
      s.onerror = function () { threeP = null; rej(new Error('Impossible de charger la 3D (three.js).')); };
      document.head.appendChild(s);
    });
    return threeP;
  };

  Skins.makeSkin3D = function (THREE, sk) {
    sk = sk || {};
    var id = sk.skin || 'robot', col = sk.color || '#3A86FF';
    var g = new THREE.Group();
    var M = {};
    function mat(c, extra) {
      var key = c + (extra ? JSON.stringify(extra) : '');
      if (!M[key]) { var o = { color: new THREE.Color(c), flatShading: true }; if (extra) for (var k in extra) o[k] = extra[k]; M[key] = new THREE.MeshLambertMaterial(o); }
      return M[key];
    }
    function add(geo, c, x, y, z, sx, sy, sz, extra, parent) {
      var m = new THREE.Mesh(geo, mat(c, extra));
      m.position.set(x || 0, y || 0, z || 0);
      if (sx) m.scale.set(sx, sy || sx, sz || sx);
      m.castShadow = true;
      (parent || g).add(m); return m;
    }
    var sph = new THREE.SphereGeometry(0.5, 10, 8), cone = new THREE.ConeGeometry(0.5, 1, 8), box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
    var bodyCol = id === 'astronaute' ? '#F2F4FA' : id === 'pingouin' ? shade(col, -0.45) : id === 'fantome' ? shade(col, 0.55) : col;
    var body = id === 'robot' ? add(box, bodyCol, 0, 0.45, 0, 0.62, 0.8, 0.5)
      : add(sph, bodyCol, 0, 0.45, 0, 0.66, 0.9, 0.56, id === 'fantome' ? { transparent: true, opacity: 0.88 } : null);
    var head = new THREE.Group(); head.position.set(0, 0.62, 0); g.add(head);
    // yeux
    if (id === 'robot') { add(box, INK, 0, 0, 0.26, 0.42, 0.13, 0.04, null, head); add(sph, '#3DF5FF', -0.1, 0, 0.29, 0.06, 0.06, 0.03, null, head); add(sph, '#3DF5FF', 0.1, 0, 0.29, 0.06, 0.06, 0.03, null, head); }
    else if (id === 'fantome') { add(sph, INK, -0.1, 0, 0.26, 0.09, 0.13, 0.05, null, head); add(sph, INK, 0.1, 0, 0.26, 0.09, 0.13, 0.05, null, head); }
    else {
      var ey = id === 'grenouille' ? 0.3 : 0;
      [-0.11, 0.11].forEach(function (x) { add(sph, '#FFFFFF', x, ey, 0.24, 0.13, 0.15, 0.08, null, head); add(sph, INK, x, ey, 0.28, 0.06, 0.07, 0.04, null, head); });
    }
    switch (id) {
      case 'robot': add(cyl, '#888', 0, 0.36, 0, 0.03, 0.2, 0.03, null, head); add(sph, '#FF4F4F', 0, 0.48, 0, 0.1); break;
      case 'chat': [-0.18, 0.18].forEach(function (x) { var e = add(cone, col, x, 0.33, 0, 0.16, 0.22, 0.12, null, head); e.rotation.z = -x; }); break;
      case 'dino': for (var i = 0; i < 3; i++) add(cone, shade(col, -0.3), 0, 0.75 - i * 0.2, -0.27 - i * 0.02, 0.1, 0.18, 0.1).rotation.x = -0.6 - i * 0.3; break;
      case 'chevalier': add(cyl, '#C9CED8', 0, 0.15, 0, 0.58, 0.36, 0.52, null, head); add(box, INK, 0, 0.12, 0.27, 0.36, 0.05, 0.03, null, head); add(cone, '#E63946', 0, 0.45, -0.05, 0.12, 0.3, 0.12, null, head).rotation.x = -0.5; break;
      case 'astronaute': add(sph, '#BFE9FF', 0, 0.05, 0.05, 0.56, 0.5, 0.5, { transparent: true, opacity: 0.45 }, head); add(new THREE.TorusGeometry(0.31, 0.05, 6, 14), col, 0, 0.2, 0, 1, 1, 1).rotation.x = Math.PI / 2; break;
      case 'pingouin': add(sph, '#FFFFFF', 0, 0.38, 0.14, 0.46, 0.66, 0.34); add(cone, '#FF9F1C', 0, -0.08, 0.32, 0.08, 0.14, 0.08, null, head).rotation.x = Math.PI / 2; break;
      case 'renard': [-0.17, 0.17].forEach(function (x) { add(cone, col, x, 0.34, 0, 0.15, 0.26, 0.1, null, head).rotation.z = -x; }); add(sph, '#FFF4E0', 0, -0.12, 0.22, 0.3, 0.2, 0.16, null, head); add(cone, col, 0, 0.3, -0.38, 0.16, 0.5, 0.16).rotation.x = -1.9; break;
      case 'grenouille': [-0.11, 0.11].forEach(function (x) { add(sph, col, x, 0.28, 0.16, 0.2, 0.2, 0.2, null, head); }); break;
      case 'pirate': add(cyl, '#E63946', 0, 0.18, 0, 0.6, 0.12, 0.54, null, head); add(sph, INK, 0.11, 0, 0.29, 0.12, 0.12, 0.04, null, head); break;
      case 'lapin': [-0.12, 0.12].forEach(function (x) { add(sph, col, x, 0.48, -0.02, 0.12, 0.42, 0.08, null, head); }); break;
      case 'magicien': add(cyl, '#5B3FD1', 0, 0.2, 0, 0.7, 0.04, 0.62, null, head); add(cone, '#5B3FD1', 0, 0.48, 0, 0.42, 0.56, 0.42, null, head); add(sph, '#FFD23F', 0.05, 0.5, 0.18, 0.07, 0.07, 0.03, null, head); break;
    }
    // pieds
    [-0.15, 0.15].forEach(function (x) { add(sph, shade(bodyCol, -0.3), x, 0.05, 0.05, 0.18, 0.1, 0.24); });
    g.userData = { body: body, head: head, skinId: id };
    return g;
  };

  global.Skins = Skins;
  global.makeSkin3D = Skins.makeSkin3D;
})(typeof window !== 'undefined' ? window : globalThis);
