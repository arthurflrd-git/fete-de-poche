/* Fête de poche — thèmes de carte (choisis par l'hôte dans le salon)
 * Sans DOM au chargement (chargé aussi par tests/run.js).
 *
 *   Themes.THEMES            tableau [{id, n, emoji, palette, deco, particle, music}]
 *   Themes.get(id)           thème par id (ou null)
 *   Themes.resolve(id)       id, ou 'random' → thème tiré au hasard (objet complet)
 *   Themes.hex('#aabbcc')    → 0xaabbcc (pour THREE.Color)
 *   Themes.deco(name, size)  → SVG (chaîne) d'un élément de décor 2D (sapin, fleur, citrouille…)
 *   Themes.apply(el, theme)  pose les variables CSS --th-* et la classe th-<id> sur el
 *   Themes.particles(el, theme, n)  ajoute une couche de particules animées (neige, pétales…) ; renvoie l'élément
 *
 * palette : sky, sky2 (dégradé du ciel), ground, ground2 (sol), accent, accent2, ink (traits), text (texte sur ciel),
 *           fog (brouillard 3D), light (lumière 3D), hazard (pièges / lave / vide)
 */
(function (global) {
  'use strict';
  var THEMES = [
    { id: 'noel', n: 'Noël', emoji: '🎄', particle: 'neige',
      palette: { sky: '#1B2A57', sky2: '#4E6CB8', ground: '#F4F8FF', ground2: '#C9D8F2', accent: '#E63946', accent2: '#2A9D5C', ink: '#14213D', text: '#FFFFFF', fog: '#9FB4E0', light: '#FFF3D6', hazard: '#7FD3FF' },
      deco: ['sapin', 'cadeau', 'bonhomme', 'sucre-orge', 'etoile'] },
    { id: 'printemps', n: 'Printemps', emoji: '🌸', particle: 'petales',
      palette: { sky: '#8FD3FF', sky2: '#FFE3F1', ground: '#8EDB6A', ground2: '#5BB84A', accent: '#FF7EB6', accent2: '#FFD23F', ink: '#2E3A1F', text: '#1E1A3A', fog: '#DDF2FF', light: '#FFFFFF', hazard: '#5AB4E8' },
      deco: ['fleur', 'tulipe', 'papillon', 'arbre-fleuri', 'champignon'] },
    { id: 'foret', n: 'Forêt', emoji: '🌲', particle: 'feuilles',
      palette: { sky: '#1F4E3D', sky2: '#9CCB86', ground: '#5E8C3A', ground2: '#3E6B2A', accent: '#E07A2E', accent2: '#F2C14E', ink: '#1A2B17', text: '#FFFFFF', fog: '#7FA67A', light: '#FFF1C9', hazard: '#4A3020' },
      deco: ['pin', 'souche', 'champignon', 'buisson', 'rocher'] },
    { id: 'plage', n: 'Plage', emoji: '🏖️', particle: 'bulles',
      palette: { sky: '#3EC1F0', sky2: '#FFF0C2', ground: '#F7D98B', ground2: '#E8B85C', accent: '#FF6B4A', accent2: '#1FB5A8', ink: '#1E3A4A', text: '#1E1A3A', fog: '#BFEFFF', light: '#FFFBEA', hazard: '#1A7FD1' },
      deco: ['palmier', 'parasol', 'coquillage', 'crabe', 'bouee'] },
    { id: 'halloween', n: 'Halloween', emoji: '🎃', particle: 'chauves-souris',
      palette: { sky: '#1A0F2E', sky2: '#5B2A86', ground: '#3B2F4A', ground2: '#241B30', accent: '#FF7A1A', accent2: '#9BE564', ink: '#0D0716', text: '#FFFFFF', fog: '#3A2456', light: '#FFB36B', hazard: '#7CFF6B' },
      deco: ['citrouille', 'tombe', 'arbre-mort', 'fantome', 'chaudron'] },
    { id: 'espace', n: 'Espace', emoji: '🚀', particle: 'etoiles',
      palette: { sky: '#070B24', sky2: '#2B1B6B', ground: '#8A8FB8', ground2: '#5A5F88', accent: '#FF4FD8', accent2: '#3DF5FF', ink: '#05061A', text: '#FFFFFF', fog: '#1A1C4A', light: '#D8E4FF', hazard: '#FF3D3D' },
      deco: ['planete', 'fusee', 'cratere', 'antenne', 'asteroide'] }
  ];
  var byId = {}; THEMES.forEach(function (t) { byId[t.id] = t; });

  var Themes = {
    THEMES: THEMES,
    get: function (id) { return byId[id] || null; },
    resolve: function (id) { return byId[id] || THEMES[Math.floor(Math.random() * THEMES.length)]; },
    hex: function (s) { return parseInt(String(s).replace('#', ''), 16); }
  };

  var I = 'stroke="#1E1A3A" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  var DECO = {
    sapin: '<path d="M50 6 L78 44 H64 L86 74 H14 L36 44 H22 Z" fill="#2A9D5C" ' + I + '/><rect x="43" y="74" width="14" height="18" fill="#8B5A2B" ' + I + '/><circle cx="40" cy="56" r="4" fill="#E63946"/><circle cx="60" cy="62" r="4" fill="#FFD23F"/><circle cx="52" cy="36" r="4" fill="#3A86FF"/>',
    cadeau: '<rect x="18" y="40" width="64" height="50" rx="4" fill="#E63946" ' + I + '/><rect x="14" y="30" width="72" height="14" rx="3" fill="#FF5D6C" ' + I + '/><rect x="45" y="30" width="10" height="60" fill="#FFD23F"/><path d="M50 30 C36 10 24 22 50 30 C76 22 64 10 50 30" fill="none" ' + I + '/>',
    bonhomme: '<circle cx="50" cy="68" r="24" fill="#FFF" ' + I + '/><circle cx="50" cy="32" r="16" fill="#FFF" ' + I + '/><path d="M50 32 L66 36 L50 38 Z" fill="#FF8A3D"/><circle cx="44" cy="28" r="2.5" fill="#1E1A3A"/><circle cx="56" cy="28" r="2.5" fill="#1E1A3A"/><path d="M34 46 H66" stroke="#E63946" stroke-width="7"/>',
    'sucre-orge': '<path d="M38 92 V36 A14 14 0 0 1 66 36 V44" fill="none" stroke="#FFF" stroke-width="14" stroke-linecap="round"/><path d="M38 92 V36 A14 14 0 0 1 66 36 V44" fill="none" stroke="#E63946" stroke-width="14" stroke-dasharray="7 7" stroke-linecap="butt"/>',
    etoile: '<path d="M50 6 L62 38 L96 40 L69 60 L79 94 L50 74 L21 94 L31 60 L4 40 L38 38 Z" fill="#FFD23F" ' + I + '/>',
    fleur: '<g fill="#FF7EB6" ' + I + '><circle cx="50" cy="26" r="14"/><circle cx="72" cy="42" r="14"/><circle cx="64" cy="66" r="14"/><circle cx="36" cy="66" r="14"/><circle cx="28" cy="42" r="14"/></g><circle cx="50" cy="48" r="11" fill="#FFD23F" ' + I + '/>',
    tulipe: '<path d="M50 94 V52" stroke="#3E8E3A" stroke-width="6"/><path d="M30 26 L40 36 L50 20 L60 36 L70 26 V46 A20 20 0 0 1 30 46 Z" fill="#FF4F6D" ' + I + '/><path d="M50 78 C64 64 74 66 78 60 C70 74 62 78 50 80" fill="#5BB84A" ' + I + '/>',
    papillon: '<path d="M50 50 C30 16 6 26 18 50 C6 74 30 84 50 50 C70 84 94 74 82 50 C94 26 70 16 50 50" fill="#A78BFA" ' + I + '/><path d="M50 30 V74" ' + I + '/>',
    'arbre-fleuri': '<rect x="44" y="58" width="12" height="34" fill="#8B5A2B" ' + I + '/><circle cx="50" cy="40" r="30" fill="#FFC2DD" ' + I + '/><circle cx="40" cy="34" r="4" fill="#FF7EB6"/><circle cx="60" cy="46" r="4" fill="#FF7EB6"/><circle cx="54" cy="26" r="4" fill="#FF7EB6"/>',
    champignon: '<rect x="40" y="52" width="20" height="38" rx="8" fill="#FFF4E0" ' + I + '/><path d="M12 56 A38 38 0 0 1 88 56 Z" fill="#E63946" ' + I + '/><circle cx="36" cy="40" r="6" fill="#FFF"/><circle cx="62" cy="34" r="7" fill="#FFF"/>',
    pin: '<path d="M50 4 L74 40 H62 L80 66 H20 L38 40 H26 Z" fill="#2F6B3A" ' + I + '/><rect x="44" y="66" width="12" height="26" fill="#6B4423" ' + I + '/>',
    souche: '<path d="M22 90 L28 52 H72 L78 90 Z" fill="#8B5A2B" ' + I + '/><ellipse cx="50" cy="52" rx="22" ry="8" fill="#D9A066" ' + I + '/>',
    buisson: '<path d="M12 86 C4 60 30 50 36 60 C40 36 66 38 66 56 C82 46 98 70 88 86 Z" fill="#4E9A3A" ' + I + '/>',
    rocher: '<path d="M10 88 L24 52 L48 40 L76 50 L92 88 Z" fill="#9AA0A6" ' + I + '/>',
    palmier: '<path d="M52 92 C48 70 50 50 56 34" fill="none" stroke="#8B5A2B" stroke-width="9" stroke-linecap="round"/><path d="M56 34 C40 18 20 22 14 34 C30 28 44 32 56 34 C60 14 80 10 90 22 C76 20 64 26 56 34 C72 34 86 44 88 58 C76 46 66 40 56 34" fill="#2EAA5C" ' + I + '/>',
    parasol: '<path d="M50 30 V92" ' + I + '/><path d="M8 44 A42 30 0 0 1 92 44 Z" fill="#FF6B4A" ' + I + '/><path d="M36 44 A14 30 0 0 1 64 44" fill="#FFF4E0" stroke="none"/>',
    coquillage: '<path d="M50 88 L14 46 A38 38 0 0 1 86 46 Z" fill="#FFB4A2" ' + I + '/><path d="M50 88 L30 30 M50 88 V24 M50 88 L70 30" ' + I + '/>',
    crabe: '<ellipse cx="50" cy="60" rx="28" ry="18" fill="#FF5A3C" ' + I + '/><circle cx="20" cy="38" r="10" fill="#FF5A3C" ' + I + '/><circle cx="80" cy="38" r="10" fill="#FF5A3C" ' + I + '/><circle cx="42" cy="54" r="3" fill="#1E1A3A"/><circle cx="58" cy="54" r="3" fill="#1E1A3A"/>',
    bouee: '<circle cx="50" cy="50" r="38" fill="#FFF" ' + I + '/><circle cx="50" cy="50" r="16" fill="#3EC1F0" ' + I + '/><path d="M50 12 V34 M50 66 V88 M12 50 H34 M66 50 H88" stroke="#FF4F4F" stroke-width="12"/>',
    citrouille: '<ellipse cx="50" cy="58" rx="38" ry="30" fill="#FF7A1A" ' + I + '/><path d="M50 28 V14" stroke="#3E8E3A" stroke-width="8" stroke-linecap="round"/><path d="M34 50 L42 58 H30 Z M66 50 L58 58 H70 Z" fill="#1A0F2E"/><path d="M32 70 Q50 82 68 70" fill="none" ' + I + '/>',
    tombe: '<path d="M24 92 V36 A26 26 0 0 1 76 36 V92 Z" fill="#8A8FA8" ' + I + '/><path d="M50 40 V68 M40 50 H60" ' + I + '/>',
    'arbre-mort': '<path d="M50 92 V48 L30 26 M50 60 L72 34 L82 38 M50 48 L44 18" fill="none" stroke="#3B2F4A" stroke-width="8" stroke-linecap="round"/>',
    fantome: '<path d="M20 90 V44 A30 30 0 0 1 80 44 V90 L70 80 L60 90 L50 80 L40 90 L30 80 Z" fill="#F4F0FF" ' + I + '/><circle cx="40" cy="46" r="5" fill="#1A0F2E"/><circle cx="60" cy="46" r="5" fill="#1A0F2E"/>',
    chaudron: '<path d="M14 40 H86 L78 86 H22 Z" fill="#2B2238" ' + I + '/><ellipse cx="50" cy="40" rx="36" ry="8" fill="#9BE564" ' + I + '/>',
    planete: '<circle cx="50" cy="50" r="26" fill="#FF4FD8" ' + I + '/><ellipse cx="50" cy="50" rx="46" ry="12" fill="none" ' + I + ' transform="rotate(-18 50 50)"/>',
    fusee: '<path d="M50 6 C70 24 70 56 62 74 H38 C30 56 30 24 50 6 Z" fill="#E8ECFF" ' + I + '/><circle cx="50" cy="40" r="9" fill="#3DF5FF" ' + I + '/><path d="M38 74 L24 90 L36 70 M62 74 L76 90 L64 70" fill="#FF4FD8" ' + I + '/><path d="M42 76 L50 96 L58 76 Z" fill="#FFB020"/>',
    cratere: '<ellipse cx="50" cy="64" rx="40" ry="16" fill="#5A5F88" ' + I + '/><ellipse cx="50" cy="66" rx="26" ry="9" fill="#3E4270"/>',
    antenne: '<path d="M50 92 V40 M30 92 L50 60 L70 92" ' + I + ' fill="none"/><path d="M24 30 A30 30 0 0 0 76 30 Z" fill="#D8E4FF" ' + I + '/><circle cx="50" cy="14" r="5" fill="#FF3D3D"/>',
    asteroide: '<path d="M20 50 L30 24 L58 16 L82 32 L84 62 L62 84 L32 80 Z" fill="#8A8FB8" ' + I + '/><circle cx="46" cy="44" r="7" fill="#5A5F88"/><circle cx="64" cy="62" r="5" fill="#5A5F88"/>'
  };
  Themes.deco = function (name, size) {
    size = size || 48;
    return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true">' + (DECO[name] || DECO.etoile) + '</svg>';
  };
  Themes.DECO_NAMES = Object.keys(DECO);

  Themes.apply = function (el, t) {
    if (!el || !t) return;
    var p = t.palette;
    for (var k in p) el.style.setProperty('--th-' + k, p[k]);
    THEMES.forEach(function (x) { el.classList.remove('th-' + x.id); });
    el.classList.add('th-' + t.id);
  };
  var PART = {
    neige: { ch: ['❄', '•', '•', '✦'], color: '#FFFFFF', fall: 1 },
    petales: { ch: ['❀', '✿', '•'], color: '#FF9CC8', fall: 1 },
    feuilles: { ch: ['🍂', '🍁', '❦'], color: '#E07A2E', fall: 1 },
    bulles: { ch: ['○', '◦', '°'], color: '#FFFFFF', fall: -1 },
    'chauves-souris': { ch: ['🦇', '•'], color: '#C9A6FF', fall: -1 },
    etoiles: { ch: ['✦', '·', '✧', '•'], color: '#FFFFFF', fall: 0 }
  };
  Themes.particles = function (el, t, n) {
    if (!el || !t || typeof document === 'undefined') return null;
    var old = el.querySelector(':scope > .th-particles'); if (old) old.remove();
    var cfg = PART[t.particle] || PART.etoiles;
    var layer = document.createElement('div');
    layer.className = 'th-particles ' + (cfg.fall > 0 ? 'fall' : cfg.fall < 0 ? 'rise' : 'twinkle');
    var html = '';
    n = n || 18;
    for (var i = 0; i < n; i++) {
      var ch = cfg.ch[i % cfg.ch.length];
      html += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;top:' + (Math.random() * 100).toFixed(1) + '%;font-size:' + (10 + Math.random() * 16).toFixed(0) +
        'px;animation-duration:' + (6 + Math.random() * 9).toFixed(1) + 's;animation-delay:-' + (Math.random() * 12).toFixed(1) + 's;color:' + cfg.color + '">' + ch + '</i>';
    }
    layer.innerHTML = html;
    el.insertBefore(layer, el.firstChild);
    return layer;
  };

  global.Themes = Themes;
})(typeof window !== 'undefined' ? window : globalThis);
