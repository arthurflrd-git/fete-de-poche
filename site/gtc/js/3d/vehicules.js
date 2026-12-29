/* Grand Thune City 3D — partie « vehicules » : tout ce qui roule, flotte ou vole.
 * Silhouettes, livrées et textes inventés pour Port-Lagune (aucune marque réelle).
 *
 * Principe : chaque type est UNE géométrie (carrosserie, vitres, lampes, accessoires) dessinée par UN InstancedMesh,
 * avec un seul matériau pour tous. Couleur, métal, rugosité et numéro de lampe sont portés par les sommets ;
 * peinture, dégâts et allumage par des attributs d'instance. Les joints de portes, livrées, calandres et plaques
 * viennent d'un atlas peint au démarrage. Halos, faisceaux, flaques et flammes : un seul appel additif.
 *
 * Repère d'un modèle : +X vers l'avant, +Y vers le haut (0 = sol ou ligne de flottaison), +Z côté droit.
 * Habillages (car.look : depanneuse, benne, toupie, crabe, fanfare, aquarium, mamies, pizza, ambulance) : géométries complètes
 * construites au premier besoin, dessinées à la place du modèle de base ; pièces mobiles et câbles dans de petits lots.
 *
 * MÉTHODE D'UN VÉHICULE CRÉDIBLE (référence : « Ministre 8 », epoque-80.js ; appliquée à tous les modèles)
 *  1. Volumes : la fiche `cles` donne le galbe ; bas de caisse rentré, épaule adoucie (`arete` ≈ 1), capot et coffre bombés (centre 0,5 à 0,7 au-dessus de
 *     l'épaule), pavillon plus étroit que la caisse (`wT` < 8), roue d'environ 0,64 m (`ra` ≈ 3,3) ; `lisse: true` = maillage de flanc plus serré.
 *  2. Jours et plis : `rainure(F, surf, x0, y0, x1, y1, e, sens)` pose deux facettes qui prennent la lumière en sens opposés (sens 1 = creux avec fond noir,
 *     -1 = pli de tôle) ; sur les modèles à dessin d'atlas, `cotePortes` peint le trait noir et son filet clair.
 *  3. Matières (`mat`) : le programme de la carte graphique donne à chacune son aspect. Peinture : vernis, reflet d'horizon, tôle un peu ondulée ;
 *     chrome : horizon contrasté ; gomme : sculpture et flanc ; vitre d'une voiture : teinte légère, sièges, volant et conducteur devinés derrière, sans géométrie.
 *  4. Usure et variété : tirées du numéro stable de l'exemplaire (iEtat.z, jamais du hasard du jeu) : nuance, toit passé, poussière basse, coulures, éclats.
 *     « FIN » (absent en qualité basse et sur téléphone léger) réserve ces calculs aux machines qui les supportent.
 *  5. Optiques : cellules d'atlas avec réflecteur, ampoule et stries ; elles servent aussi de masque à la lumière quand la lampe s'allume.
 *
 * assises(vue) → tableau réutilisé [{x, y, h, a, pose, col, joueur, roulis, tangage}] ; h = hauteur de la selle
 * (« moto », « volant ») ou du plancher (« debout »).
 */
GTC3D.parties.vehicules = function* (ctx) { // par étapes : « yield » rend la main à la page (chantier.js)
  'use strict';
  var THREE = ctx.THREE, V = ctx.V, CARS = V.CARS, scene = ctx.scene, PI = Math.PI;
  var sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, hypot = Math.hypot;
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lisse(a, b, v) { v = borne((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function mel(a, b, k) { return a + (b - a) * k; }
  function lin1(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function lin(hex) { return [lin1((hex >> 16 & 255) / 255), lin1((hex >> 8 & 255) / 255), lin1((hex & 255) / 255)]; }

  /* ================= matières : c couleur, p part de peinture, m métal, r rugosité, f lampe ================= */
  function mat(hex, p, m, r, f) { return { c: lin(hex), p: p, m: m, r: r, f: f || 0 }; }
  var PEINT = mat(0xffffff, 1, 0.34, 0.16), PEINT2 = mat(0x6a6a6a, 1, 0.18, 0.3), NOIR = mat(0x15161a, 0, 0, 0.55), LAQUE = mat(0x0c0d10, 0, 0.3, 0.12), GOMME = mat(0x101012, 0, 0, 0.92),
    CHROME = mat(0xc4c9d0, 0, 1, 0.13), ALU = mat(0xb4b9bf, 0, 0.9, 0.3), ACIER = mat(0x55595f, 0, 0.8, 0.42), VITRE = mat(0x37434d, -1, 0.85, 0.05), DESSOUS = mat(0x070708, 0, 0, 1),
    IVOIRE = mat(0xd9d2c0, 0, 0.1, 0.25), CUIR = mat(0x5a3422, 0, 0, 0.6), CREME = mat(0xb9ad95, 0, 0, 0.7), TECK = mat(0x8a5a34, 0, 0, 0.6), BLANC = mat(0xc9ccd0, 0, 0.1, 0.24), MARINE = mat(0x131f42, 0, 0.15, 0.25),
    PHARE = mat(0xbfc6cc, 0, 0.5, 0.12, 1), FEU = mat(0x6e0a10, 0, 0.2, 0.18, 2), RECUL = mat(0xaab0b4, 0, 0.3, 0.2, 3), GYR = mat(0xc0101e, 0, 0.1, 0.15, 4), GYB = mat(0x1238c4, 0, 0.1, 0.15, 5), ORANGE = mat(0x9a4a08, 0, 0.2, 0.2, 6), LUEUR = mat(0xd8cdb4, 0, 0, 0.5, 7), ETRIER = mat(0xb01818, 0, 0.2, 0.4);

  /* ================= atlas ================= */
  var TA = 2048, ech = ctx.q.niveau >= 1 && !ctx.leger ? 1 : 0.5, cva = document.createElement('canvas'); cva.width = cva.height = TA * ech;
  var g = cva.getContext('2d'), VIDE = [0.9995, 0.0005];
  var BLOCS = ['citadine', 'berline', 'van', 'muscle', 'sport', 'luxe', 'police', 'gang', 'camion', 'swat', 'bateau', 'yacht'];
  var CEL = { // cellules diverses [x, y, l, h] en pixels d'atlas
    phareRond: [0, 1780, 64, 64], phareLed: [66, 1780, 126, 64], phareDuo: [194, 1780, 126, 64], phareCarre: [322, 1780, 62, 64], feuBarres: [386, 1780, 126, 64], feuLed: [514, 1780, 126, 64], feuCarre: [642, 1780, 62, 64], feuRond: [706, 1780, 62, 64],
    nid: [0, 1848, 190, 96], lames: [194, 1848, 190, 96], police: [386, 1848, 318, 64], policeB: [1800, 1978, 246, 68], lagune: [386, 1914, 318, 30], interv: [0, 1948, 382, 46], mammouth: [706, 1848, 506, 152], baleine: [1216, 1780, 316, 100], fissure: [1536, 1780, 260, 260], gyro: [1800, 1780, 126, 64], ecusson: [1800, 1848, 126, 126], num: [1216, 1884, 126, 60], hors: [0, 1998, 382, 44], teck: [386, 1948, 318, 94], persienne: [1216, 1948, 190, 94], aile: [1410, 1884, 120, 60],
    // habillages : place laissée libre par les bateaux (blocs 10 et 11)
    ribaud: [1026, 1186, 508, 90], chevrons: [1026, 1280, 508, 40], ambul: [1026, 1324, 380, 64], damier: [1026, 1392, 380, 60], coeur: [1410, 1324, 124, 124], parpaing: [1026, 1456, 508, 90], fanf: [1026, 1550, 508, 90], aqua: [1026, 1644, 508, 80], benne: [1026, 1728, 508, 46], bac: [1410, 1948, 122, 94],
    pizza: [1538, 1186, 250, 250], pizzat: [1792, 1186, 252, 120], tambour: [1792, 1310, 126, 126], mamies: [1538, 1440, 380, 80], moteur: [1538, 1524, 254, 250], store: [1796, 1524, 126, 126]
  };
  function uvCel(n, u, v, o) { var c = CEL[n]; o[0] = (c[0] + 0.5 + u * (c[2] - 1)) / TA; o[1] = 1 - (c[1] + 0.5 + (1 - v) * (c[3] - 1)) / TA; return o; }
  /* Quatre projections par type : côté, dessus, avant, arrière. */
  function zone(type, vue, s) {
    var i = BLOCS.indexOf(type), bx = (i % 4) * 512, by = Math.floor(i / 4) * 592, L = CARS[type].len + 2, W = CARS[type].wid + 2;
    var r = vue === 'cote' ? [bx, by, 512, 176] : vue === 'dessus' ? [bx, by + 176, 512, 256] : vue === 'avant' ? [bx, by + 432, 256, 160] : [bx + 256, by + 432, 256, 160];
    var u0 = vue === 'cote' || vue === 'dessus' ? -L / 2 : -W / 2, lu = -2 * u0, v0 = vue === 'dessus' ? -W / 2 : 0, lv = vue === 'dessus' ? W : vue === 'cote' ? s.H : s.hF;
    return { r: r, u0: u0, lu: lu, v0: v0, lv: lv, uv: function (u, v, o) { o[0] = (r[0] + 0.5 + borne((u - u0) / lu, 0, 1) * (r[2] - 1)) / TA; o[1] = 1 - (r[1] + 0.5 + borne(vue === 'dessus' ? (v - v0) / lv : 1 - (v - v0) / lv, 0, 1) * (r[3] - 1)) / TA; return o; } };
  }
  function dessinZone(z, fn) { // repère du dessin : unités du véhicule, v vers le haut (sauf dessus : v = z)
    g.save(); g.setTransform(ech, 0, 0, ech, 0, 0); g.beginPath(); g.rect(z.r[0], z.r[1], z.r[2], z.r[3]); g.clip();
    var ex = z.r[2] / z.lu, ey = z.r[3] / z.lv;
    if (z.v0 === 0) g.transform(ex, 0, 0, -ey, z.r[0] - z.u0 * ex, z.r[1] + z.r[3]); else g.transform(ex, 0, 0, ey, z.r[0] - z.u0 * ex, z.r[1] - z.v0 * ey);
    g.lineJoin = g.lineCap = 'round'; fn(); g.restore();
  }
  function dessinCel(n, fn) { var c = CEL[n]; g.save(); g.setTransform(ech, 0, 0, ech, c[0] * ech, c[1] * ech); g.beginPath(); g.rect(0, 0, c[2], c[3]); g.clip(); fn(c[2], c[3]); g.restore(); }
  function trait(p, ferme, l, col) { g.beginPath(); g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (ferme) g.closePath(); g.lineWidth = (l || 0.16) * 0.78; g.strokeStyle = col || 'rgba(6,6,9,.6)'; g.stroke(); }
  function poly(p, col) { g.beginPath(); g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = col; g.fill(); }
  function pave(x, y, l, h, col, r) { g.fillStyle = col; if (!r) { g.fillRect(x, y, l, h); return; } g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + l, y, x + l, y + h, r); g.arcTo(x + l, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + l, y, r); g.closePath(); g.fill(); }
  function rond(x, y, r, col) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); }
  function mot(t, x, y, h, col, police, lmax) { g.save(); g.translate(x, y); g.scale(1, -1); g.font = (police || '900') + ' ' + (h * 10) + 'px Arial, Helvetica, sans-serif'; g.scale(0.1, 0.1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, 0, 0, lmax ? lmax * 10 : undefined); g.restore(); }
  function plaqueImmat(y, t) { pave(-2.9, y - 0.75, 5.8, 1.5, '#0b0c0f', 0.2); pave(-2.7, y - 0.6, 5.4, 1.2, '#d6d2bd', 0.12); pave(-2.7, y - 0.6, 0.6, 1.2, '#1c5a86'); mot(t, 0.3, y - 0.02, 1.08, '#15181f', '900', 4.4); }

  function peindreCellules() {
    function fond(w, h, a, b) { var d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, a); d.addColorStop(1, b); g.fillStyle = d; g.fillRect(0, 0, w, h); }
    function lentille(x, y, r) { // réflecteur bombé, ciel en haut, ampoule au fond, glace striée
      var d = g.createRadialGradient(x, y, r * 0.08, x, y, r); d.addColorStop(0, '#fffdf4'); d.addColorStop(0.16, '#f4ecd6'); d.addColorStop(0.24, '#77808a'); d.addColorStop(0.5, '#b9c2ca'); d.addColorStop(0.78, '#8b949d'); d.addColorStop(1, '#3c434b'); rond(x, y, r, d);
      g.save(); g.beginPath(); g.arc(x, y, r * 0.97, 0, 7); g.clip(); var h = g.createLinearGradient(0, y - r, 0, y + r); h.addColorStop(0, 'rgba(235,244,252,.62)'); h.addColorStop(0.42, 'rgba(235,244,252,.05)'); h.addColorStop(0.6, 'rgba(20,24,30,.3)'); h.addColorStop(1, 'rgba(120,110,96,.3)'); g.fillStyle = h; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      for (var i = -3; i <= 3; i++) { g.fillStyle = 'rgba(30,38,46,.28)'; g.fillRect(x + i * r * 0.27, y - r, 1.1, 2 * r); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + i * r * 0.27 + 1.2, y - r, 0.9, 2 * r); } g.restore(); g.lineWidth = r * 0.11; g.strokeStyle = '#c3c9cf'; g.stroke(); g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = '#1b1f24'; g.stroke(); }
    dessinCel('phareRond', function (w, h) { g.fillStyle = '#3a4047'; g.fillRect(0, 0, w, h); lentille(32, 32, 27); });
    dessinCel('phareLed', function (w, h) { fond(w, h, '#3a424b', '#0b0d10'); g.fillStyle = 'rgba(210,225,238,.22)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.7, 0); g.lineTo(w * 0.45, h * 0.45); g.lineTo(0, h * 0.6); g.fill(); lentille(42, 33, 9); g.fillStyle = 'rgba(160,178,192,.35)'; for (var i = 0; i < 4; i++) g.fillRect(62 + i * 12, 24, 7, 18); g.fillStyle = '#eef6fb'; g.fillRect(8, 9, w - 16, 4); g.fillRect(w - 12, 9, 4, 30); });
    dessinCel('phareDuo', function (w, h) { fond(w, h, '#22262b', '#0f1114'); lentille(33, 32, 24); lentille(93, 32, 24); });
    dessinCel('phareCarre', function (w, h) { fond(w, h, '#dfe6ec', '#7b858e'); lentille(31, 31, 34); g.lineWidth = 5; g.strokeStyle = '#2b3036'; g.strokeRect(1, 1, w - 2, h - 2); });
    function cabochon(x, y, l, h) { // plastique rouge prismatique : fond sombre, ampoule diffuse, grille de prismes
      var d = g.createLinearGradient(0, y, 0, y + h), i; d.addColorStop(0, '#e8443c'); d.addColorStop(0.3, '#c22a28'); d.addColorStop(1, '#6e1014'); g.fillStyle = d; g.fillRect(x, y, l, h); d = g.createRadialGradient(x + l / 2, y + h * 0.52, 1, x + l / 2, y + h * 0.52, min(l, h) * 0.55); d.addColorStop(0, 'rgba(255,176,150,.85)'); d.addColorStop(1, 'rgba(255,90,70,0)'); g.fillStyle = d; g.fillRect(x, y, l, h);
      for (i = 0; i < h; i += 5) { g.fillStyle = 'rgba(40,0,2,.34)'; g.fillRect(x, y + i, l, 1.3); g.fillStyle = 'rgba(255,190,175,.2)'; g.fillRect(x, y + i + 1.6, l, 0.9); } for (i = 0; i < l; i += 5) { g.fillStyle = 'rgba(40,0,2,.2)'; g.fillRect(x + i, y, 1, h); } g.lineWidth = 2.4; g.strokeStyle = '#2a0305'; g.strokeRect(x + 1, y + 1, l - 2, h - 2); }
    dessinCel('feuBarres', function (w, h) { fond(w, h, '#170406', '#0c0203'); for (var i = 0; i < 3; i++) cabochon(6 + i * 39, 6, 35, h - 12); });
    dessinCel('feuLed', function (w, h) { fond(w, h, '#2a0508', '#160304'); cabochon(3, 4, w - 6, 26); g.fillStyle = 'rgba(255,190,176,.75)'; g.fillRect(6, 14, w - 12, 3); cabochon(3, 33, w * 0.62, 27); pave(w * 0.66, 33, w * 0.31, 27, '#a9632a', 2); for (var i = 0; i < 5; i++) { g.fillStyle = 'rgba(50,20,0,.3)'; g.fillRect(w * 0.66, 36 + i * 5, w * 0.31, 1.2); } });
    dessinCel('feuCarre', function (w, h) { cabochon(0, 0, w, h); });
    dessinCel('feuRond', function (w, h) { g.fillStyle = '#1a0405'; g.fillRect(0, 0, w, h); var d = g.createRadialGradient(31, 32, 3, 31, 32, 27); d.addColorStop(0, '#ffd0c6'); d.addColorStop(0.4, '#ff4a44'); d.addColorStop(1, '#7c1015'); rond(31, 32, 27, d); });
    dessinCel('nid', function (w, h) { g.fillStyle = '#050607'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3e45'; g.lineWidth = 1.7; for (var y = 0; y < 14; y++) for (var x = 0; x < 20; x++) { var cx = x * 10.4 + (y % 2) * 5.2, cy = y * 9; g.beginPath(); for (var k = 0; k < 7; k++) g.lineTo(cx + cos(k * PI / 3 + PI / 6) * 5.4, cy + sin(k * PI / 3 + PI / 6) * 5.4); g.stroke(); } });
    dessinCel('lames', function (w, h) { g.fillStyle = '#050607'; g.fillRect(0, 0, w, h); for (var y = 0; y < 7; y++) { var d = g.createLinearGradient(0, y * 14, 0, y * 14 + 8); d.addColorStop(0, '#7e858d'); d.addColorStop(1, '#15171a'); g.fillStyle = d; g.fillRect(0, y * 14, w, 8); } });
    dessinCel('persienne', function (w, h) { g.fillStyle = '#050607'; g.fillRect(0, 0, w, h); for (var x = 0; x < 8; x++) { var d = g.createLinearGradient(x * 24, 0, x * 24 + 17, 0); d.addColorStop(0, '#1a1c20'); d.addColorStop(1, '#3c4046'); g.fillStyle = d; g.fillRect(x * 24, 4, 17, h - 8); } });
    dessinCel('police', function (w, h) { g.fillStyle = '#f2f4f8'; g.font = '900 60px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', w / 2, h / 2 + 3, w - 8); });
    dessinCel('policeB', function (w, h) { g.fillStyle = '#101a3c'; g.font = 'italic 900 62px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', w / 2, h / 2 + 4, w - 12); });
    dessinCel('lagune', function (w, h) { g.fillStyle = '#142354'; g.font = '800 25px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VILLE DE PORT-LAGUNE', w / 2, h / 2 + 1, w - 6); });
    dessinCel('interv', function (w, h) { g.fillStyle = '#e9c13a'; g.font = '900 42px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('INTERVENTION', w / 2, h / 2 + 2, w - 8); });
    dessinCel('hors', function (w, h) { g.fillStyle = '#d9b45a'; g.font = 'italic 900 38px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Petit Baron', w / 2, h / 2 + 1, w - 8); });
    dessinCel('num', function (w, h) { g.fillStyle = '#142354'; g.font = '900 56px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('27', w / 2, h / 2 + 3); });
    dessinCel('mammouth', function (w, h) { // enseigne inventée du transporteur
      g.fillStyle = '#23344f'; g.font = 'italic 900 74px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('MAMMOUTH', 118, 58, 380); g.font = '700 32px Arial, Helvetica, sans-serif'; g.fillStyle = '#c2571b'; g.fillText('FRET & DÉMÉNAGEMENT', 122, 116, 370);
      g.fillStyle = '#c2571b'; g.beginPath(); g.moveTo(10, 122); g.quadraticCurveTo(4, 50, 44, 34); g.quadraticCurveTo(84, 22, 100, 62); g.lineTo(98, 122); g.lineTo(82, 122); g.lineTo(80, 92); g.lineTo(42, 92); g.lineTo(38, 122); g.closePath(); g.fill(); g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = '#efe6d2'; g.beginPath(); g.moveTo(88, 78); g.quadraticCurveTo(92, 108, 110, 96); g.stroke(); rond(84, 56, 4, '#fff');
    });
    dessinCel('baleine', function (w, h) { pave(3, 3, w - 6, h - 6, '#e6e8ea', 26); g.fillStyle = '#1c3350'; g.beginPath(); g.moveTo(14, 58); g.quadraticCurveTo(30, 14, 92, 20); g.quadraticCurveTo(128, 26, 138, 52); g.quadraticCurveTo(152, 48, 156, 30); g.quadraticCurveTo(166, 46, 184, 40); g.quadraticCurveTo(174, 66, 150, 68); g.quadraticCurveTo(120, 92, 66, 88); g.quadraticCurveTo(20, 84, 14, 58); g.fill(); rond(40, 52, 4, '#f2f4f6'); g.font = '900 34px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#1c3350'; g.fillText('BALEINE', 188, 56, 124); g.font = '700 17px Arial, Helvetica, sans-serif'; g.fillText('LIVRAISONS', 190, 82, 120); });
    dessinCel('fissure', function (w, h) { g.strokeStyle = 'rgba(225,235,240,.95)'; var s = 7; function r() { s = (s * 16807) % 2147483647; return s / 2147483647; } for (var k = 0; k < 3; k++) { var cx = 40 + r() * 180, cy = 40 + r() * 180; for (var i = 0; i < 13; i++) { var a = i / 13 * 2 * PI + r() * 0.4, x = cx, y = cy; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); for (var j = 0; j < 5; j++) { x += cos(a) * (10 + r() * 16); y += sin(a) * (10 + r() * 16); a += (r() - 0.5) * 0.9; g.lineTo(x, y); } g.stroke(); } for (var q = 1; q < 4; q++) { g.lineWidth = 1; g.beginPath(); for (var b = 0; b < 12; b++) g.lineTo(cx + cos(b / 12 * 6.4) * q * (9 + r() * 5), cy + sin(b / 12 * 6.4) * q * (9 + r() * 5)); g.stroke(); } rond(cx, cy, 5, 'rgba(235,240,245,.9)'); } });
    dessinCel('gyro', function (w, h) { for (var i = 0; i < 9; i++) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(i * 14, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(i * 14 + 5, 6, 3, 18); } });
    dessinCel('ecusson', function (w, h) { // écusson inventé : une mouette au-dessus des vagues
      poly([63, 4, 116, 22, 110, 84, 63, 122, 16, 84, 10, 22], '#c9a23a'); poly([63, 14, 107, 29, 102, 79, 63, 110, 24, 79, 19, 29], '#16275c'); g.strokeStyle = '#f0f3f8'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(34, 50); g.quadraticCurveTo(50, 34, 63, 54); g.quadraticCurveTo(76, 34, 92, 50); g.stroke(); g.lineWidth = 5; g.strokeStyle = '#4fb3d9'; for (var i = 0; i < 2; i++) { g.beginPath(); g.moveTo(34 + i * 8, 72 + i * 12); g.quadraticCurveTo(49, 64 + i * 12, 63, 72 + i * 12); g.quadraticCurveTo(77, 80 + i * 12, 92 - i * 8, 72 + i * 12); g.stroke(); }
    });
    dessinCel('teck', function (w, h) { for (var i = 0; i < 12; i++) { g.fillStyle = ['#8f6038', '#855731', '#9a6a40'][i % 3]; g.fillRect(0, i * 8, w, 8); g.fillStyle = '#2c1c10'; g.fillRect(0, i * 8, w, 1.2); } });
    dessinCel('aile', function (w, h) { g.fillStyle = 'rgba(12,13,16,.95)'; for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(20 + i * 26, 6); g.lineTo(32 + i * 26, 6); g.lineTo(20 + i * 26, 54); g.lineTo(8 + i * 26, 54); g.closePath(); g.fill(); } });
  }

  function peindreHabillages() { // enseignes et motifs inventés pour Port-Lagune
    dessinCel('benne', function (w, h) { pave(0, 0, w, h, '#d9d4c2'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1d5a40'; g.font = '900 38px Arial, Helvetica, sans-serif'; g.fillText('PORT-LAGUNE PROPRE', w / 2, h / 2 + 2, w - 28); });
    dessinCel('bac', function (w, h) { // bac souriant, son couvercle sur la tête
      rond(61, 47, 45, '#d9d4c2'); poly([38, 34, 84, 34, 79, 80, 43, 80], '#1d5a40'); g.save(); g.translate(61, 26); g.rotate(-0.16); pave(-28, -5, 56, 9, '#1d5a40'); pave(-8, -10, 16, 6, '#1d5a40'); g.restore();
      rond(52, 48, 4.5, '#f0ead8'); rond(70, 48, 4.5, '#f0ead8'); g.beginPath(); g.arc(61, 57, 11, 0.25, PI - 0.25); g.lineWidth = 4.5; g.lineCap = 'round'; g.strokeStyle = '#f0ead8'; g.stroke(); });
    function texte(n, t, police, col, y, h, bord) { dessinCel(n, function (w, H) { g.font = police; g.textAlign = 'center'; g.textBaseline = 'middle'; if (bord) { g.lineJoin = 'round'; g.lineWidth = h || 8; g.strokeStyle = bord; g.strokeText(t, w / 2, y || H / 2 + 3, w - 16); } g.fillStyle = col; g.fillText(t, w / 2, y || H / 2 + 3, w - 16); }); }
    dessinCel('ribaud', function (w, h) { pave(0, 0, w, h, '#17181c'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f0a22c'; g.font = 'italic 900 58px Arial, Helvetica, sans-serif'; g.fillText('RIBAUD', 128, 48, 230); g.fillStyle = '#e8e2d2'; g.font = '900 34px Arial, Helvetica, sans-serif'; g.fillText('DÉPANNAGE', 376, 32, 240); g.font = '700 21px Arial, Helvetica, sans-serif'; g.fillStyle = '#f0a22c'; g.fillText('JOUR, NUIT ET LUNDI', 376, 66, 240); });
    dessinCel('chevrons', function (w, h) { pave(0, 0, w, h, '#d8a21e'); for (var i = -1; i < 14; i++) poly([i * 40, h, i * 40 + 20, h, i * 40 + 44, 0, i * 40 + 24, 0], '#121316'); });
    texte('ambul', 'AMBULANCE', '900 60px Arial, Helvetica, sans-serif', '#b3271c');
    dessinCel('damier', function (w, h) { for (var y = 0; y < 2; y++) for (var x = 0; x < 13; x++) pave(x * 30, y * 30, 30, 30, (x + y) % 2 ? '#c8d23a' : '#b3271c'); });
    dessinCel('coeur', function (w, h) { rond(62, 62, 60, '#dfe3e6'); g.fillStyle = '#b3271c'; g.beginPath(); g.moveTo(62, 106); g.bezierCurveTo(4, 66, 16, 20, 42, 20); g.bezierCurveTo(54, 20, 60, 28, 62, 36); g.bezierCurveTo(64, 28, 70, 20, 82, 20); g.bezierCurveTo(108, 20, 120, 66, 62, 106); g.fill(); g.lineWidth = 6; g.strokeStyle = '#f2f4f6'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(16, 60); g.lineTo(44, 60); g.lineTo(54, 40); g.lineTo(66, 80); g.lineTo(76, 60); g.lineTo(108, 60); g.stroke(); });
    dessinCel('parpaing', function (w, h) { pave(0, 0, w, h, '#22252c'); for (var i = 0; i < 3; i++) pave(16 + (i % 2) * 14, 12 + i * 23, 62, 19, '#c98a1e'); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#e8e2d2'; g.font = '900 54px Arial, Helvetica, sans-serif'; g.fillText('PARPAING', 108, 36, 384); g.fillStyle = '#c98a1e'; g.font = '700 25px Arial, Helvetica, sans-serif'; g.fillText('LE BÉTON QUI A DU GOÛT', 110, 72, 380); });
    dessinCel('fanf', function (w, h) { pave(0, 0, w, h, '#7c1626'); pave(0, 5, w, 4, '#d9a63a'); pave(0, h - 9, w, 4, '#d9a63a'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f0c45a'; g.font = 'italic 900 50px Georgia, serif'; g.fillText('La Fanfare du Quai', w / 2, h / 2 + 2, w - 60); g.font = '40px Georgia, serif'; g.fillText('♪', 24, 44); g.fillText('♫', w - 26, 44); });
    dessinCel('aqua', function (w, h) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 48px Arial, Helvetica, sans-serif'; g.fillStyle = '#e6f4f4'; g.fillText('AQUARIUM À ROULETTES', w / 2, h / 2 + 3, w - 20); });
    dessinCel('pizza', function (w, h) { rond(125, 125, 124, '#7c1b14'); rond(125, 125, 112, '#e9dfc6'); poly([125, 226, 44, 84, 206, 84], '#dba22e'); g.lineWidth = 26; g.lineCap = 'round'; g.strokeStyle = '#a8622a'; g.beginPath(); g.moveTo(44, 82); g.quadraticCurveTo(125, 44, 206, 82); g.stroke(); [[96, 112, 16], [150, 118, 17], [124, 160, 15], [126, 100, 8]].forEach(function (q) { rond(q[0], q[1], q[2], '#a82418'); rond(q[0] - 3, q[1] - 3, q[2] * 0.6, '#c43a26'); }); [[112, 136], [152, 146], [134, 184]].forEach(function (q) { rond(q[0], q[1], 6, '#3f7a34'); }); });
    dessinCel('pizzat', function (w, h) { pave(0, 0, w, h, '#e9dfc6'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#a82418'; g.font = 'italic 900 58px Arial, Helvetica, sans-serif'; g.fillText('PIZZA', w / 2, 42, w - 20); g.font = '900 30px Arial, Helvetica, sans-serif'; g.fillStyle = '#2f5a2a'; g.fillText('QUI VOLE BAS', w / 2, 90, w - 20); });
    dessinCel('tambour', function (w, h) { rond(63, 63, 63, '#7c1626'); rond(63, 63, 54, '#ddd3bd'); g.strokeStyle = '#7c1626'; g.lineWidth = 7; g.lineCap = 'round'; for (var i = 0; i < 3; i++) { g.beginPath(); g.moveTo(28, 62 + i * 14); g.quadraticCurveTo(45, 50 + i * 14, 63, 62 + i * 14); g.quadraticCurveTo(81, 74 + i * 14, 98, 62 + i * 14); g.stroke(); } rond(63, 34, 11, '#c9962e'); });
    texte('mamies', 'Les Mamies du Large', 'italic 900 40px Georgia, serif', '#8a2f5c', 0, 9, '#efe6da');
    dessinCel('store', function (w, h) { for (var i = 0; i < 6; i++) pave(0, i * 21, w, 21, i % 2 ? '#d9d0be' : '#b04a72'); });
    dessinCel('moteur', function (w, h) { // compartiment vu de dessus
      pave(0, 0, w, h, '#0b0c0e'); pave(60, 40, 136, 150, '#33373d', 14); pave(74, 54, 108, 122, '#565c64', 8); for (var i = 0; i < 4; i++) { pave(84, 64 + i * 28, 88, 14, '#23262b', 5); rond(180, 71 + i * 28, 6, '#a4321e'); } pave(206, 30, 40, 60, '#1c1e22', 6); pave(212, 36, 28, 48, '#8c2a1e', 4); pave(10, 120, 40, 70, '#6e7a72', 10); rond(30, 60, 18, '#2a2d33'); rond(30, 60, 10, '#c9962e'); pave(30, 206, 196, 30, '#1a1c20', 6); for (i = 0; i < 16; i++) pave(36 + i * 12, 210, 5, 22, '#4a4f56');
      g.lineWidth = 7; g.strokeStyle = '#17181b'; g.lineCap = 'round'; g.beginPath(); g.moveTo(44, 100); g.quadraticCurveTo(120, 14, 214, 100); g.moveTo(196, 170); g.quadraticCurveTo(240, 170, 226, 206); g.stroke();
    });
  }

  /* ================= constructeur de formes ================= */
  function Forme() { this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.i = []; }
  Forme.prototype.s = function (x, y, z, nx, ny, nz, u, v, M) { var l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.u.push(u, v); this.c.push(M.c[0], M.c[1], M.c[2]); this.m.push(M.p, M.m, M.r, M.f); return this.p.length / 3 - 1; };
  Forme.prototype.t = function (a, b, c) { // le sens du triangle suit toujours la normale voulue
    var p = this.p, n = this.n, A = a * 3, B = b * 3, C = c * 3, ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
    var x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-9) return;
    if (x * (n[A] + n[B] + n[C]) + y * (n[A + 1] + n[B + 1] + n[C + 1]) + z * (n[A + 2] + n[B + 2] + n[C + 2]) < 0) this.i.push(a, c, b); else this.i.push(a, b, c);
  };
  Forme.prototype.miroir = function (dv, di) { // recopie la moitié droite à gauche
    var nv = this.p.length / 3, ni = this.i.length, k, dec = nv - dv;
    for (k = dv; k < nv; k++) { this.p.push(this.p[k * 3], this.p[k * 3 + 1], -this.p[k * 3 + 2]); this.n.push(this.n[k * 3], this.n[k * 3 + 1], -this.n[k * 3 + 2]); this.u.push(this.u[k * 2], this.u[k * 2 + 1]); this.c.push(this.c[k * 3], this.c[k * 3 + 1], this.c[k * 3 + 2]); this.m.push(this.m[k * 4], this.m[k * 4 + 1], this.m[k * 4 + 2], this.m[k * 4 + 3]); }
    for (k = di; k < ni; k += 3) this.i.push(this.i[k] + dec, this.i[k + 2] + dec, this.i[k + 1] + dec);
  };
  Forme.prototype.marque = function () { return [this.p.length / 3, this.i.length]; };
  Forme.prototype.double = function (q) { this.miroir(q[0], q[1]); };
  Forme.prototype.geo = function (garde) { // garde(x) : ne conserver que certains triangles (vue capot)
    var G = new THREE.BufferGeometry(), id = this.i, k; if (garde) { id = []; for (k = 0; k < this.i.length; k += 3) if (garde(this.p[this.i[k] * 3]) && garde(this.p[this.i[k + 1] * 3]) && garde(this.p[this.i[k + 2] * 3])) id.push(this.i[k], this.i[k + 1], this.i[k + 2]); }
    G.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); G.setAttribute('aUv', new THREE.Float32BufferAttribute(this.u, 2)); G.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 3)); G.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 4)); G.setIndex(id); return G;
  };
  Forme.prototype.geoI = function (id) { var g = this.geo(); g.setIndex(id); return g; };
  /* Sépare les vitres (matière p = -1) du reste, sans les triangles d'habitacle à partir de « fin ». */
  Forme.prototype.parts = function (fin) { var t = [], v = [], k, I = this.i, m = this.m; fin = fin == null ? I.length : fin; for (k = 0; k < fin; k += 3) (m[I[k] * 4] === -1 && m[I[k + 1] * 4] === -1 && m[I[k + 2] * 4] === -1 ? v : t).push(I[k], I[k + 1], I[k + 2]); return { tole: t, verre: v }; };
  /* Surface paramétrée quelconque ; normales numériques orientées à l'opposé du point ref(u, v). */
  var P0 = {}, P1 = {}, P2 = {}, P3 = {}, P4 = {}, UV = [0, 0];
  function surface(F, fn, us, vs, ref, M, uv) {
    var nu = us.length, nv = vs.length, i, j, eu = abs(us[nu - 1] - us[0]) * 2e-3, ev = abs(vs[nv - 1] - vs[0]) * 2e-3, base = F.p.length / 3, u0 = min(us[0], us[nu - 1]), u1 = max(us[0], us[nu - 1]), v0 = min(vs[0], vs[nv - 1]), v1 = max(vs[0], vs[nv - 1]);
    for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) {
      var u = us[i], v = vs[j]; fn(u, v, P0);
      var uu = borne(u, u0 + eu, u1 - eu), vv = borne(v, v0 + ev, v1 - ev); fn(uu - eu, vv, P1); fn(uu + eu, vv, P2); fn(uu, vv - ev, P3); fn(uu, vv + ev, P4);
      var ax = P2.x - P1.x, ay = P2.y - P1.y, az = P2.z - P1.z, bx = P4.x - P3.x, by = P4.y - P3.y, bz = P4.z - P3.z, nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      var R = typeof ref === 'function' ? ref(u, v, P0) : ref; if (nx * (P0.x - R[0]) + ny * (P0.y - R[1]) + nz * (P0.z - R[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      if (uv) uv(P0, UV, u, v); else { UV[0] = VIDE[0]; UV[1] = VIDE[1]; }
      F.s(P0.x, P0.y, P0.z, nx, ny, nz, UV[0], UV[1], M);
    }
    for (i = 0; i < nu - 1; i++) for (j = 0; j < nv - 1; j++) { var a = base + i * nv + j, b = a + nv; F.t(a, b, a + 1); F.t(b, b + 1, a + 1); }
    return base;
  }
  function suite(a, b, n) { var r = []; for (var i = 0; i <= n; i++) r.push(a + (b - a) * i / n); return r; }
  /* Interpolation sans dépassement (Hermite monotone) de la colonne k de lignes [x, …]. */
  function courbe(K, k, x) {
    var n = K.length - 1; if (x <= K[0][0]) return K[0][k]; if (x >= K[n][0]) return K[n][k];
    var i = 0; while (x > K[i + 1][0]) i++;
    function pente(a) { return (K[a + 1][k] - K[a][k]) / (K[a + 1][0] - K[a][0]); }
    function tan(a) { if (a === 0) return pente(0); if (a === n) return pente(n - 1); var p = pente(a - 1), q = pente(a); return p * q <= 0 ? 0 : 2 * p * q / (p + q); }
    var h = K[i + 1][0] - K[i][0], t = (x - K[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * K[i][k] + (t3 - 2 * t2 + t) * h * tan(i) + (3 * t2 - 2 * t3) * K[i + 1][k] + (t3 - t2) * h * tan(i + 1);
  }
  function boite(F, x, y, z, lx, ly, lz, M, b, uvf) { // boîte à arêtes adoucies
    b = b == null ? min(lx, ly, lz) * 0.22 : b; var X = lx / 2, Y = ly / 2, Z = lz / 2, s, q;
    function face(n, p) { var id = p.map(function (k) { if (uvf) uvf(k, UV); else { UV[0] = VIDE[0]; UV[1] = VIDE[1]; } return F.s(x + k[0], y + k[1], z + k[2], n[0], n[1], n[2], UV[0], UV[1], M); }); F.t(id[0], id[1], id[2]); if (id.length > 3) F.t(id[0], id[2], id[3]); }
    for (s = -1; s <= 1; s += 2) { face([s, 0, 0], [[s * X, -Y + b, -Z + b], [s * X, Y - b, -Z + b], [s * X, Y - b, Z - b], [s * X, -Y + b, Z - b]]); face([0, s, 0], [[-X + b, s * Y, -Z + b], [X - b, s * Y, -Z + b], [X - b, s * Y, Z - b], [-X + b, s * Y, Z - b]]); face([0, 0, s], [[-X + b, -Y + b, s * Z], [X - b, -Y + b, s * Z], [X - b, Y - b, s * Z], [-X + b, Y - b, s * Z]]); }
    if (b > 0) for (s = -1; s <= 1; s += 2) for (q = -1; q <= 1; q += 2) { face([s, q, 0], [[s * X, q * (Y - b), -Z + b], [s * (X - b), q * Y, -Z + b], [s * (X - b), q * Y, Z - b], [s * X, q * (Y - b), Z - b]]); face([s, 0, q], [[s * X, -Y + b, q * (Z - b)], [s * (X - b), -Y + b, q * Z], [s * (X - b), Y - b, q * Z], [s * X, Y - b, q * (Z - b)]]); face([0, s, q], [[-X + b, s * Y, q * (Z - b)], [-X + b, s * (Y - b), q * Z], [X - b, s * (Y - b), q * Z], [X - b, s * Y, q * (Z - b)]]); }
  }
  /* Tronc de cône le long d'un axe quelconque de A vers B. */
  function tige(F, A, B, r0, r1, n, M, bouts) {
    var dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], l = hypot(dx, dy, dz), ux, uy, uz; dx /= l; dy /= l; dz /= l;
    if (abs(dy) < 0.9) { ux = -dz; uy = 0; uz = dx; } else { ux = 1; uy = 0; uz = 0; } var k = ux * dx + uy * dy + uz * dz; ux -= k * dx; uy -= k * dy; uz -= k * dz; k = hypot(ux, uy, uz); ux /= k; uy /= k; uz /= k;
    var wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux, base = F.p.length / 3, i, e;
    for (i = 0; i <= n; i++) { var c = cos(i / n * 2 * PI), s = sin(i / n * 2 * PI), nx = ux * c + wx * s, ny = uy * c + wy * s, nz = uz * c + wz * s; F.s(A[0] + nx * r0, A[1] + ny * r0, A[2] + nz * r0, nx, ny, nz, VIDE[0], VIDE[1], M); F.s(B[0] + nx * r1, B[1] + ny * r1, B[2] + nz * r1, nx, ny, nz, VIDE[0], VIDE[1], M); }
    for (i = 0; i < n; i++) { F.t(base + i * 2, base + i * 2 + 1, base + i * 2 + 2); F.t(base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2); }
    if (bouts) for (e = 0; e < 2; e++) { var Q = e ? B : A, r = e ? r1 : r0, sg = e ? 1 : -1, ce = F.s(Q[0], Q[1], Q[2], dx * sg, dy * sg, dz * sg, VIDE[0], VIDE[1], bouts === true ? M : bouts); for (i = 0; i <= n; i++) { c = cos(i / n * 2 * PI); s = sin(i / n * 2 * PI); F.s(Q[0] + (ux * c + wx * s) * r, Q[1] + (uy * c + wy * s) * r, Q[2] + (uz * c + wz * s) * r, dx * sg, dy * sg, dz * sg, VIDE[0], VIDE[1], bouts === true ? M : bouts); if (i) F.t(ce, ce + i, ce + i + 1); } }
  }
  function tuyau(F, pts, r, n, M) { for (var i = 0; i < pts.length - 1; i++) tige(F, pts[i], pts[i + 1], r, r, n, M, i === pts.length - 2 || i === 0); }
  function oeuf(F, x, y, z, rx, ry, rz, nu, nv, M) { surface(F, function (u, v, o) { o.x = x + cos(u) * rx; o.y = y + sin(u) * cos(v) * ry; o.z = z + sin(u) * sin(v) * rz; }, suite(0.001, PI - 0.001, nu), suite(0, 2 * PI, nv), [x, y, z], M); }
  /* Fuselage : ellipses [x, yCentre, rayonY, rayonZ] le long de X, entre les angles a0 et a1 (0 = haut, PI = bas). */
  function fuseau(F, K, xs, a0, a1, n, M, exp, uv) {
    exp = exp || 2; function sg(v, e) { return v < 0 ? -Math.pow(-v, e) : Math.pow(v, e); }
    surface(F, function (x, a, o) { o.x = x; o.y = courbe(K, 1, x) + sg(cos(a), 2 / exp) * courbe(K, 2, x); o.z = sg(sin(a), 2 / exp) * courbe(K, 3, x); }, xs, suite(a0, a1, n), function (x) { return [borne(x, K[0][0] + 0.8, K[K.length - 1][0] - 0.8), courbe(K, 1, x), 0]; }, M, uv);
  }

  /* ================= carrosserie de voiture =================
   * cles : [x, bas, épaule, centre, demi-largeur au bas de caisse, au pli, à l'épaule] de l'arrière vers l'avant. */
  function Caisse(type, s) {
    this.s = s; this.type = type; this.W2 = CARS[type].wid / 2; this.x0 = s.cles[0][0]; this.x1 = s.cles[s.cles.length - 1][0]; this.ra = s.ra + (s.jeu || 0.5);
    this.zc = zone(type, 'cote', s); this.zd = zone(type, 'dessus', s); this.zav = zone(type, 'avant', s); this.zar = zone(type, 'arriere', s); this.cx = null;
  }
  Caisse.prototype.avX = function (y, z) { var s = this.s; return courbe(s.nez || [[0, 0], [1, 0]], 1, y) - (s.bow || 1.4) * Math.pow(abs(z) / this.W2, 2.6); };
  Caisse.prototype.arX = function (y, z) { var s = this.s; return -courbe(s.cul || [[0, 0], [1, 0]], 1, y) + (s.bowr || 1) * Math.pow(abs(z) / this.W2, 2.6); };
  Caisse.prototype.sec = function (x, t, o) {
    var s = this.s, K = s.cles, q = this.q || (this.q = { z: [], y: [], mz: [], my: [], d: [] }), i, W2 = this.W2;
    if (this.cx !== x) {
      this.cx = x; var yb = courbe(K, 1, x), ys = courbe(K, 2, x), yc = courbe(K, 3, x), wb = courbe(K, 4, x), wm = courbe(K, 5, x), ws = courbe(K, 6, x), ym = mel(yb, ys, s.pli || 0.6), ar = s.arete || 1.1;
      q.z = [wb * 0.95, wb, mel(wb, wm, 0.7), wm, mel(wm, ws, 0.3), ws, ws - ar, ws * 0.5, 0]; q.y = [yb, yb + 0.7, mel(yb, ym, 0.55), ym, mel(ym, ys, 0.62), ys, ys + (yc - ys) * 0.4, ys + (yc - ys) * 0.86, yc];
      for (i = 0; i < 8; i++) q.d[i] = hypot(q.z[i + 1] - q.z[i], q.y[i + 1] - q.y[i]) || 0.001;
      for (i = 0; i < 9; i++) { var a = max(0, i - 1), b = min(7, i), da = q.d[a], db = q.d[b]; q.mz[i] = ((q.z[a + 1] - q.z[a]) / da * db + (q.z[b + 1] - q.z[b]) / db * da) / (da + db); q.my[i] = ((q.y[a + 1] - q.y[a]) / da * db + (q.y[b + 1] - q.y[b]) / db * da) / (da + db); }
      q.my[8] = 0;
    }
    i = min(7, Math.floor(t)); var k = t - i, k2 = k * k, k3 = k2 * k, h = q.d[i], A = 2 * k3 - 3 * k2 + 1, B = (k3 - 2 * k2 + k) * h, C = 3 * k2 - 2 * k3, D = (k3 - k2) * h;
    var z = A * q.z[i] + B * q.mz[i] + C * q.z[i + 1] + D * q.mz[i + 1], y = A * q.y[i] + B * q.my[i] + C * q.y[i + 1] + D * q.my[i + 1];
    if (t < 5.6) for (i = 0; i < s.ax.length; i++) { var d = hypot(x - s.ax[i], y - s.ra) - this.ra, fl = s.galbe == null ? 0.45 : s.galbe; if (d < 3.4) z += fl * (1 - lisse(0, 3.4, max(0, d))) * (1 - lisse(4.4, 5.6, t)); }
    var wf = lisse(this.x1 - 6, this.x1, x), wr = lisse(this.x0 + 6, this.x0, x);
    o.x = x + (wf > 0 ? wf * this.avX(y, z) : 0) + (wr > 0 ? wr * this.arX(y, z) : 0); o.y = y; o.z = z; return o;
  };
  Caisse.prototype.tY = function (x, y) { var a = 0, b = 5, o = {}; for (var i = 0; i < 22; i++) { var m = (a + b) / 2; if (this.sec(x, m, o).y < y) a = m; else b = m; } return (a + b) / 2; };
  Caisse.prototype.arc = function (x) { for (var i = 0; i < this.s.ax.length; i++) { var d = x - this.s.ax[i]; if (abs(d) <= this.ra) return this.s.ra + Math.sqrt(max(0, this.ra * this.ra - d * d)); } return -1; };
  Caisse.prototype.construire = function (F) {
    var s = this.s, me = this, i, k, x0 = this.x0, x1 = this.x1, M = s.mat || PEINT, ra = this.ra, ref = function (u) { return [borne(u, x0 + 3, x1 - 3), 5.2, 0]; };
    var HAUT = s.lisse ? [5, 5.4, 5.8, 6.4, 7, 8] : [5, 5.4, 6, 7, 8], COTE = s.lisse ? [0, 0.5, 1, 1.6, 2.2, 2.7, 3, 3.4, 3.9, 4.4, 4.7, 5] : [0, 0.5, 1, 2, 3, 3.6, 4.3, 5], cab = s.cab || [x1 + 9, x1 + 9];
    function uvc(p, o, x) { me.zc.uv(x, p.y, o); } function uvd(p, o, x) { me.zd.uv(p.x, p.z, o); }
    // stations hors passages de roues
    var seg = [], deb = x0, axs = s.ax.slice().sort(function (a, b) { return a - b; });
    function stations(a, b) { var r = [a], n = max(1, Math.round((b - a) / (s.lisse ? 2.6 : 3.4))), j; if (a === x0) r.push(a + 0.35, a + 1.1); for (j = 1; j < n; j++) { var v = a + (b - a) * j / n; if ((a !== x0 || v > a + 1.8) && (b !== x1 || v < b - 1.8)) r.push(v); } if (b === x1) r.push(b - 1.1, b - 0.35); r.push(b); return r; }
    var tout = [];
    for (i = 0; i <= axs.length; i++) { var fin = i < axs.length ? axs[i] - ra : x1; if (fin - deb > 0.3) { var st = stations(deb, fin); seg.push([st, 0]); tout = tout.concat(st); } if (i < axs.length) { var A = []; for (k = 0; k <= 12; k++) A.push(axs[i] - ra * cos(k / 12 * PI)); seg.push([A, 1]); tout = tout.concat(A); deb = axs[i] + ra; } }
    var q = F.marque();
    seg.forEach(function (S) {
      surface(F, S[1] ? function (x, t, o) { var t0 = me.tY(x, me.arc(x)); return me.sec(x, t0 + (5 - t0) * t / 5, o); } : function (x, t, o) { return me.sec(x, t, o); }, S[0], COTE, ref, M, uvc);
      // dessus : seulement une bordure sous l'habitacle
      surface(F, function (x, t, o) { return me.sec(x, t, o); }, S[0], [5, 5.4, 6], ref, M, uvd);
    });
    // capot et coffre
    [[s.benne == null ? x0 : s.benne, cab[0] + 2.2], [cab[1] - 2.6, x1]].forEach(function (b) { if (b[1] - b[0] < 0.5) return; var xs = [b[0]].concat(tout.filter(function (v, j, T) { return v > b[0] + 0.2 && v < b[1] - 0.2 && T.indexOf(v) === j; }), [b[1]]); surface(F, function (x, t, o) { return me.sec(x, t, o); }, xs, [6, 7, 8], ref, M, uvd); });
    // passages de roues : voûte, fond et ourlet
    axs.forEach(function (ax) {
      var y0 = s.ra, an = suite(0, PI, 12), pf = s.puits || 6;
      surface(F, function (a, v, o) { var x = ax - ra * cos(a), p = {}; me.sec(x, me.tY(x, y0 + ra * sin(a)), p); o.x = p.x; o.y = y0 + ra * sin(a); o.z = p.z - v * pf; }, an, [0, 1], function (a, v) { return [ax - 2 * ra * cos(a), y0 + 2 * ra * sin(a), me.W2 - v * pf]; }, DESSOUS);
      surface(F, function (a, v, o) { o.x = ax - ra * cos(a) * v; o.y = max(1.2, y0 + ra * sin(a) * v); o.z = me.W2 - pf - 0.6; }, an, [0, 1], [ax, y0, -30], DESSOUS);
      surface(F, function (a, v, o) { var r = ra - v * 0.02, x = ax - r * cos(a), p = {}; me.sec(x, me.tY(x, y0 + ra * sin(a)), p); o.x = p.x; o.y = y0 + r * sin(a); o.z = p.z - 0.04 - v * 0.9; }, an, [0, 1], function (a) { return [ax - 2 * ra * cos(a), y0 + 2 * ra * sin(a), me.W2 - 3]; }, s.ourlet || NOIR);
    });
    F.double(q);
    // faces avant et arrière
    [1, -1].forEach(function (sg) {
      var X = sg > 0 ? x1 : x0, hz = [], hy = [], o = {}; HAUT.concat().forEach(function (t) { me.sec(X, t, o); hz.push(o.z); hy.push(o.y); });
      var cols = [], n = hz.length; for (k = 0; k < n; k++) cols.push([-hz[k] / hz[0], hy[k]]); for (k = n - 2; k >= 0; k--) cols.push([hz[k] / hz[0], hy[k]]);
      var base = F.p.length / 3, T = [0, 0.5, 1, 2, 3, 4, 5], zu = sg > 0 ? me.zav : me.zar, a, b;
      function fx(y, z) { return X + (sg > 0 ? me.avX(y, z) : me.arX(y, z)); }
      T.forEach(function (t) {
        me.sec(X, t, o); var zb = o.z, yb = o.y, e = 0.05; me.sec(X - sg * 0.6, t, P1); var pz = 1, px = sg * (P1.z - zb) / 0.6 + 0.2 * sg;
        cols.forEach(function (c) { var z = c[0] * zb, y = yb + Math.pow(t / 5, 3) * (c[1] - hy[0]), nx = sg, ny = -sg * (fx(y + e, z) - fx(y - e, z)) / (2 * e), nz = -sg * (fx(y, z + e) - fx(y, z - e)) / (2 * e), w = Math.pow(abs(c[0]), 10) * 0.7; nz = mel(nz, (c[0] < 0 ? -1 : 1) * pz, w); nx = mel(nx, max(0.3, abs(px)) * sg, w); if (t > 4.5) ny += 0.5; zu.uv(sg > 0 ? -z : z, y, UV); F.s(fx(y, z), y, z, nx, ny, nz, UV[0], UV[1], M); });
      });
      var nc = cols.length; for (a = 0; a < T.length - 1; a++) for (b = 0; b < nc - 1; b++) { var i0 = base + a * nc + b; F.t(i0, i0 + 1, i0 + nc); F.t(i0 + 1, i0 + nc + 1, i0 + nc); }
    });
    // plancher
    var yf = (s.fond || 2.6), zf = this.W2 - 6.4, fl = [F.s(x0 + 1.5, yf, -zf, 0, -1, 0, VIDE[0], VIDE[1], DESSOUS), F.s(x1 - 1.5, yf, -zf, 0, -1, 0, VIDE[0], VIDE[1], DESSOUS), F.s(x1 - 1.5, yf, zf, 0, -1, 0, VIDE[0], VIDE[1], DESSOUS), F.s(x0 + 1.5, yf, zf, 0, -1, 0, VIDE[0], VIDE[1], DESSOUS)]; F.t(fl[0], fl[1], fl[2]); F.t(fl[0], fl[2], fl[3]);
    var bords = [x0 + 1].concat([].concat.apply([], axs.map(function (a) { return [a - ra, a + ra]; })), [x1 - 1]);
    for (i = 0; i < bords.length; i += 2) if (bords[i + 1] - bords[i] > 0.4) for (k = -1; k <= 1; k += 2) { fl = [[bords[i], zf - 0.5], [bords[i + 1], zf - 0.5], [bords[i + 1], me.W2 - 1.3], [bords[i], me.W2 - 1.3]].map(function (p) { return F.s(p[0], yf + 0.1, p[1] * k, 0, -1, 0, VIDE[0], VIDE[1], DESSOUS); }); F.t(fl[0], fl[1], fl[2]); F.t(fl[0], fl[2], fl[3]); }
  };
  /* Surfaces d'accroche pour les pièces rapportées : point et normale. */
  Caisse.prototype.surf = function (vue) {
    var me = this, e = 0.06, A = {}, B = {};
    if (vue === 'avant' || vue === 'arriere') { var sg = vue === 'avant' ? 1 : -1, X = sg > 0 ? this.x1 : this.x0; return function (z, y, o) { function f(yy, zz) { return X + (sg > 0 ? me.avX(yy, zz) : me.arX(yy, zz)); } o.x = f(y, z); o.y = y; o.z = z; o.nx = sg; o.ny = -sg * (f(y + e, z) - f(y - e, z)) / (2 * e); o.nz = -sg * (f(y, z + e) - f(y, z - e)) / (2 * e); }; }
    if (vue === 'cote') return function (x, y, o) { me.sec(x, me.tY(x, y), o); var x0 = o.x, y0 = o.y, z0 = o.z; me.sec(x + e, me.tY(x + e, y), A); me.sec(x - e, me.tY(x - e, y), B); o.nx = -(A.z - B.z) / (2 * e); me.sec(x, me.tY(x, y + e), A); me.sec(x, me.tY(x, y - e), B); o.ny = -(A.z - B.z) / (2 * e); o.nz = 1; o.x = x0; o.y = y0; o.z = z0; };
    return function (x, z, o) { // dessus
      function f(xx, zz, p) { var a = 5, b = 8; for (var i = 0; i < 20; i++) { var m = (a + b) / 2; if (me.sec(xx, m, p).z > abs(zz)) a = m; else b = m; } return p.y; }
      var y = f(x, z, A); o.nx = -(f(x + e, z, B) - f(x - e, z, B)) / (2 * e); o.nz = -(f(x, z + e, B) - f(x, z - e, B)) / (2 * e); o.ny = 1; o.x = x; o.y = y; o.z = z;
    };
  };
  /* Plaque posée sur une surface : coins q = [bas-gauche, bas-droite, haut-droite, haut-gauche]. */
  var pq = {};
  function plaque(F, surf, q, nu, nv, dec, M, cel, bombe, flipU) {
    var base = F.p.length / 3, i, j; bombe = bombe || 0;
    for (i = 0; i <= nu; i++) for (j = 0; j <= nv; j++) { var u = i / nu, v = j / nv, a = mel(mel(q[0][0], q[1][0], u), mel(q[3][0], q[2][0], u), v), b = mel(mel(q[0][1], q[1][1], u), mel(q[3][1], q[2][1], u), v), d; surf(a, b, pq); var l = hypot(pq.nx, pq.ny, pq.nz); d = (dec + bombe * sin(PI * u) * sin(PI * v)) / l; if (cel) uvCel(cel, flipU ? 1 - u : u, v, UV); else { UV[0] = VIDE[0]; UV[1] = VIDE[1]; } F.s(pq.x + pq.nx * d, pq.y + pq.ny * d, pq.z + pq.nz * d, pq.nx, pq.ny, pq.nz, UV[0], UV[1], M); }
    for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) { var c = base + i * (nv + 1) + j; F.t(c, c + nv + 1, c + 1); F.t(c + nv + 1, c + nv + 2, c + 1); }
  }
  /* Jour de porte (sens 1) ou pli de tôle (sens -1) le long d'une surface : deux facettes inclinées, fond noir au creux. */
  var RA = {}, RB = {}, RC = {};
  function rainure(F, surf, x0, y0, x1, y1, e, sens, M) {
    var L = hypot(x1 - x0, y1 - y0) || 1, px = -(y1 - y0) / L, py = (x1 - x0) / L, n = max(1, Math.ceil(L / 2)), i, k, avant = null, fond = null; M = M || PEINT;
    function point(P, d, ix, iy, iz) { var l = hypot(P.nx, P.ny, P.nz); return F.s(P.x + P.nx * d / l, P.y + P.ny * d / l, P.z + P.nz * d / l, P.nx / l + ix, P.ny / l + iy, P.nz / l + iz, VIDE[0], VIDE[1], M); }
    for (i = 0; i <= n; i++) {
      var x = mel(x0, x1, i / n), y = mel(y0, y1, i / n), w; surf(x, y, RC); surf(x - px * e, y - py * e, RA); surf(x + px * e, y + py * e, RB); w = hypot(RB.x - RA.x, RB.y - RA.y, RB.z - RA.z) || 1; w = 0.75 * sens / w;
      var tx = (RB.x - RA.x) * w, ty = (RB.y - RA.y) * w, tz = (RB.z - RA.z) * w, S = [point(RA, 0.07, 0, 0, 0), point(RC, 0.075, tx, ty, tz), point(RC, 0.075, -tx, -ty, -tz), point(RB, 0.07, 0, 0, 0)];
      if (avant) { for (k = 0; k < 4; k += 2) { F.t(avant[k], S[k], avant[k + 1]); F.t(S[k], S[k + 1], avant[k + 1]); } } avant = S;
      if (sens > 0) { var m0 = M; M = NOIR; surf(x - px * e * 0.34, y - py * e * 0.34, RA); surf(x + px * e * 0.34, y + py * e * 0.34, RB); S = [point(RA, 0.1, 0, 0, 0), point(RB, 0.1, 0, 0, 0)]; M = m0; if (fond) { F.t(fond[0], S[0], fond[1]); F.t(S[0], S[1], fond[1]); } fond = S; }
    }
  }
  function disque(F, surf, ca, cb, r, n, dec, M, cel, bombe) {
    surf(ca, cb, pq); var l = hypot(pq.nx, pq.ny, pq.nz), d = (dec + (bombe || 0)) / l; if (cel) uvCel(cel, 0.5, 0.5, UV); else { UV[0] = VIDE[0]; UV[1] = VIDE[1]; }
    var nx = pq.nx / l, ny = pq.ny / l, nz = pq.nz / l, c = F.s(pq.x + pq.nx * d, pq.y + pq.ny * d, pq.z + pq.nz * d, nx, ny, nz, UV[0], UV[1], M);
    for (var i = 0; i <= n; i++) { var A = i / n * 2 * PI; surf(ca + cos(A) * r, cb + sin(A) * r, pq); l = hypot(pq.nx, pq.ny, pq.nz); d = dec / l; if (cel) uvCel(cel, 0.5 + cos(A) * 0.42, 0.5 + sin(A) * 0.42, UV); F.s(pq.x + pq.nx * d, pq.y + pq.ny * d, pq.z + pq.nz * d, nx, ny + sin(A) * 0.25 * (bombe ? 1 : 0), nz + cos(A) * 0.25 * (bombe ? 1 : 0), UV[0], UV[1], M); if (i) F.t(c, c + i, c + i + 1); }
  }

  /* ================= habitacle =================
   * A bas de pare-brise, B haut de pare-brise, C fin de toit, D bas de lunette ; montants : [x bas, x haut, matière jusqu'au suivant]. */
  function habitacle(F, o) {
    var A = o.A, B = o.B, C = o.C, D = o.D, bo = {};
    function p(a, b, k, dy) { return [mel(a[0], b[0], k), mel(a[1], b[1], k) + (dy || 0)]; }
    var pr = [A, p(A, B, 0.5, o.gb == null ? 0.28 : o.gb), p(A, B, 0.9, 0.12), p(B, C, o.rB || 0.1, 0.05), p(B, C, 0.5, o.toit == null ? 0.35 : o.toit), p(B, C, 1 - (o.rC || 0.1), 0.05), p(C, D, 0.12, 0.1), p(C, D, 0.5, o.gb == null ? 0.28 : o.gb), D];
    function belt(x) { o.base(x, bo); return bo; }
    var bA = o.bowA == null ? 1.7 : o.bowA, bD = o.bowD == null ? 1.2 : o.bowD, wA = belt(A[0] - bA).z, wD = belt(D[0] + bD).z, wT = o.wT, wa = [wA, mel(wA, wT, 0.52), mel(wA, wT, 0.92), wT, wT + 0.15, wT, mel(wT, wD, 0.1), mel(wT, wD, 0.5), wD];
    var bw = [bA, bA * 0.8, bA * 0.55, bA * 0.3, 0, -bD * 0.3, -bD * 0.5, -bD * 0.8, -bD], cr = [0.25, 0.5, 0.75, 0.95, 1, 0.95, 0.75, 0.5, 0.25];
    function spl(T, k) { var i = min(7, Math.floor(k)), t = k - i, a = T[max(0, i - 1)], b = T[i], c = T[i + 1], d = T[min(8, i + 2)]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }
    // profil : cordes centripètes pour éviter tout dépassement
    var ds = [], i, j; for (i = 0; i < 8; i++) ds.push(hypot(pr[i + 1][0] - pr[i][0], pr[i + 1][1] - pr[i][1]));
    function prof(k, ax) { var i = min(7, Math.floor(k)); var t = k - i, h = ds[i]; function tg(n) { var a = max(0, n - 1), b = min(7, n), p = (pr[a + 1][ax] - pr[a][ax]) / ds[a], q = (pr[b + 1][ax] - pr[b][ax]) / ds[b]; return p * q <= 0 ? 0 : 2 * p * q / (p + q); } var t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * pr[i][ax] + (t3 - 2 * t2 + t) * h * tg(i) + (3 * t2 - 2 * t3) * pr[i + 1][ax] + (t3 - t2) * h * tg(i + 1); }
    function Q(k, c, r) { r.x = prof(k, 0) - spl(bw, k) * Math.pow(abs(c), 2.2); r.y = prof(k, 1) - (o.crown || 1) * spl(cr, k) * Math.pow(abs(c), 3.2); r.z = c * spl(wa, k); return r; }
    var ref = [(B[0] + C[0]) / 2, A[1] - 4, 0], Mt = o.matToit || PEINT, Mm = o.matMontant || PEINT, Mj = o.joint || NOIR;
    function refB(k) { return [borne(prof(k, 0), D[0] + 3, A[0] - 3), A[1] - 3, 0]; }
    function uvT(P, w) { if (o.uvd) o.uvd(P.x, P.z, w); else { w[0] = VIDE[0]; w[1] = VIDE[1]; } }
    var cm = [-0.88, -0.45, 0, 0.45, 0.88];
    function bande(k0, k1, n, M, c, uv) { surface(F, Q, suite(k0, k1, n), c, refB, M, uv); }
    // pare-brise et lunette : bord noir, vitre, montants
    [[0, 2.35, o.vA || VITRE], [8, 5.65, o.vD || VITRE]].forEach(function (z) { var a = z[0], b = z[1], L = b - a; bande(a, a + L * 0.05, 1, Mj, cm); bande(a + L * 0.05, a + L * 0.95, 4, z[2], cm); bande(a + L * 0.95, b, 1, Mj, cm); [-1, 1].forEach(function (sg) { bande(a, b, 4, Mm, [sg * 0.88, sg * 0.94, sg]); }); });
    var rendu = { Q: Q, surf: function (k, c, w) { Q(k, c, w); var e = 0.02, a = Q(k + e, c, {}), b = Q(k - e, c, {}), d = Q(k, c + e, {}), f = Q(k, c - e, {}); var nx = (a.y - b.y) * (d.z - f.z) - (a.z - b.z) * (d.y - f.y), ny = (a.z - b.z) * (d.x - f.x) - (a.x - b.x) * (d.z - f.z), nz = (a.x - b.x) * (d.y - f.y) - (a.y - b.y) * (d.x - f.x); if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } w.nx = nx; w.ny = ny; w.nz = nz; } };
    if (o.ouvert) { // cabriolet : un pare-brise dans son cadre, rien d'autre
      var z0 = F.marque(); bande(0, 0.12, 1, Mj, cm); bande(0.12, 2.23, 4, o.vA || VITRE, cm); bande(2.23, 2.6, 1, CHROME, cm); [-1, 1].forEach(function (sg) { bande(0, 2.6, 4, CHROME, [sg * 0.88, sg * 0.95, sg]); });
      var dos = F.p.length / 3; bande(2.23, 2.6, 1, NOIR, cm); for (var v = dos; v < F.p.length / 3; v++) { F.n[v * 3] *= -1; F.n[v * 3 + 1] *= -1; F.n[v * 3 + 2] *= -1; F.p[v * 3 + 1] -= 0.12; }
      for (var t = F.i.length - 1; t > 0; t -= 3) if (F.i[t] >= dos) { var tm = F.i[t]; F.i[t] = F.i[t - 1]; F.i[t - 1] = tm; }
      return rendu;
    }
    bande(2.35, 5.65, o.nt || 6, Mt, [-1, -0.9, -0.5, 0, 0.5, 0.9, 1], uvT);
    var q = F.marque();
    // côtés
    function kDe(x) { var a = 2, b = 6; for (var n = 0; n < 20; n++) { var m = (a + b) / 2; if (Q(m, 1, P1).x > x) a = m; else b = m; } return (a + b) / 2; }
    var mo = o.montants, m0 = [Q(0, 1, {}).x, null, mo[0][2]], T = [[m0[0], 2, mo[0][2]]]; for (i = 1; i < mo.length; i++) T.push([mo[i][0], kDe(mo[i][1]), mo[i][2]]); T.push([Q(8, 1, {}).x, 6, null]);
    var bomb = o.galbe == null ? 0.35 : o.galbe;
    function pan(i0, r0, r1, nr, M, uv) {
      var a = T[i0], b = T[i0 + 1], ns = max(1, Math.round(abs(b[0] - a[0]) / 5));
      surface(F, function (s, r, w) { var xb = mel(a[0], b[0], s), k = mel(a[1], b[1], s), yb, zb; if (i0 === 0 && s === 0) { Q(0, 1, P1); yb = P1.y; zb = P1.z; xb = P1.x; } else if (i0 === T.length - 2 && s === 1) { Q(8, 1, P1); yb = P1.y; zb = P1.z; xb = P1.x; } else { belt(xb); yb = bo.y; zb = bo.z; } Q(k, 1, w); w.x = mel(xb, w.x, r); w.y = mel(yb, w.y, r); w.z = mel(zb, w.z, r) + bomb * sin(PI * r) * (1 - 0.3 * r); }, suite(0, 1, ns), suite(r0, r1, nr), ref, M, uv);
    }
    for (i = 0; i < T.length - 1; i++) { var M = T[i][2]; if (M.p < -1) continue; if (M.p < 0) { pan(i, 0, 0.09, 1, o.jonc || Mj); pan(i, 0.09, 0.93, 3, M); pan(i, 0.93, 1, 1, Mj); } else pan(i, 0, 1, 3, M, M.p === 1 && o.uvc ? function (P, w) { o.uvc(P.x, P.y, w); } : null); }
    // arête de toit : fin jonc qui donne de l'épaisseur aux montants
    var rr = o.arete || 0.3, ks = [0, 1, 1.8, 2.6, 4, 5.4, 6.2, 7, 8], Mr = o.matArete || Mm;
    surface(F, function (k, a, w) { Q(k, 1, w); w.y += sin(a) * rr - 0.05; w.z += cos(a) * rr - 0.05; }, ks, suite(-0.9, 1.9, 3), function (k, a, P) { Q(k, 1, P1); return [P1.x, P1.y - 0.05, P1.z - 0.05]; }, Mr);
    F.double(q);
    return rendu;
  }

  /* ================= petites pièces communes ================= */
  function retro(F, x, y, z, M, k) { k = k || 1; var q = F.marque(); tige(F, [x + 0.2, y - 0.9 * k, z - 1.5], [x, y - 0.1, z + 0.2], 0.3 * k, 0.24 * k, 5, NOIR); oeuf(F, x, y, z + 0.75 * k, 0.85 * k, 0.85 * k, 1.25 * k, 5, 8, M); boite(F, x - 0.62 * k, y, z + 0.75 * k, 0.5 * k, 1.15 * k, 1.9 * k, CHROME, 0.12); F.double(q); }
  function echap(F, x, y, z, r, un) { var q = F.marque(); tige(F, [x + 2.4, y, z], [x, y, z], r, r * 1.05, 9, CHROME); tige(F, [x + 0.05, y, z], [x - 0.02, y, z], r * 0.8, r * 0.8, 9, DESSOUS, true); if (!un) F.double(q); }
  function essuie(F, H, c0) { plaque(F, H.surf, [[0.16, c0], [0.2, c0 + 0.5], [0.27, c0 + 0.5], [0.23, c0]], 3, 1, 0.12, NOIR); }
  function poignee(F, S, x, y, M) { plaque(F, S, [[x, y - 0.24], [x + 2.1, y - 0.18], [x + 2.1, y + 0.2], [x, y + 0.24]], 1, 1, 0.16, M || CHROME); }
  function pareBuffle(F, x, W, y0, y1, M) { var q = F.marque(); tuyau(F, [[x - 0.6, y0, W * 0.2], [x + 0.5, y0 + 0.6, W * 0.2], [x + 0.5, y1, W * 0.2]], 0.34, 6, M); tuyau(F, [[x + 0.45, y1, 0], [x + 0.45, y1, W * 0.3], [x - 0.5, y1 - 0.9, W * 0.42], [x - 1.5, y1 - 2, W * 0.44]], 0.36, 6, M); tuyau(F, [[x + 0.45, (y0 + y1) / 2, 0], [x + 0.45, (y0 + y1) / 2, W * 0.32]], 0.3, 6, M); F.double(q); }

  /* ================= fiches des voitures ================= */
  var FICHES = {}, IMM = { citadine: 'PU-218-CE', berline: 'CO-734-ME', van: 'BA-105-LN', muscle: 'V8-444-TR', sport: 'FA-001-GT', luxe: 'PR-888-SG', police: 'PL-027-PL', gang: 'RQ-666-SH', camion: 'MA-920-FR', swat: 'PL-911-IN' };
  /* Portes, seuils et trappes peints sur le côté. */
  function cotePortes(s, P, seuil) {
    pave(-50, 0, 100, seuil, '#17171a'); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-50, seuil, 100, 0.25);
    P.forEach(function (p) { g.save(); g.translate(0.13, -0.11); trait(p, true, 0.09, 'rgba(255,255,255,.12)'); g.restore(); trait(p, true, 0.13); });
  }

  FICHES.citadine = { H: 16, hF: 9.4, ra: 3.35, lw: 2.2, ax: [11.6, -11.3], jeu: 0.5, galbe: 0.55, pli: 0.55, bow: 1.9, bowr: 1.3, arete: 1.2, cab: [-15.5, 12], fond: 2.7, jante: 1, nez: [[2, -0.5], [4, 0], [6, -0.3], [8.5, -1.1]], cul: [[2, -0.5], [4.6, 0.1], [8.5, -0.6]],
    cles: [[-17.6, 3.2, 8.6, 8.9, 7.6, 8.3, 7.5], [-16.2, 2.7, 9.7, 10.1, 8.7, 9.3, 8.3], [-11.5, 2.4, 10.2, 10.6, 9.0, 9.7, 8.9], [-2, 2.3, 9.9, 10.5, 9.0, 9.6, 9.0], [6, 2.3, 9.6, 10.6, 9.0, 9.6, 8.9], [11.6, 2.4, 9.1, 10.4, 9.0, 9.6, 8.4], [15.2, 2.5, 8.0, 9.2, 8.4, 9.1, 7.5], [17.4, 2.9, 6.6, 7.5, 7.2, 7.9, 6.5]],
    phare: [16, 6.6, 6.2], feu: [-17.3, 8, 6.6],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { cotePortes(s, [[7.6, 9.6, 8, 4.4, 6.4, 3, -3, 3, -3.4, 5, -3, 9.9], [-15.2, 10.1, -15.4, 6.4]], 3); trait([-6.6, 6.6, 7.4, 6.4], false, 0.5, 'rgba(10,10,12,.9)'); trait([-8.4, 8.6, -7, 8.6, -7, 7.4, -8.4, 7.4], true, 0.12); });
      dessinZone(z.dessus, function () { trait([15.4, -6.2, 12.6, -7.2, 9, -7.6], false); trait([15.4, 6.2, 12.6, 7.2, 9, 7.6], false); trait([15.4, -6.2, 15.9, 0, 15.4, 6.2], false); });
      dessinZone(z.avant, function () { pave(-12, 0, 24, 3.3, '#0d0e11'); pave(-5.2, 4.5, 10.4, 1.3, '#08090b', 0.6); for (var i = 0; i < 3; i++) trait([-4.8, 4.8 + i * 0.33, 4.8, 4.8 + i * 0.33], false, 0.08, '#4a4e55'); plaqueImmat(3.65, s.imm); trait([-4.4, 6.2, 4.4, 6.2], false, 0.45, '#0a0b0d'); rond(0, 7.1, 0.75, '#c9ced4'); rond(0, 7.1, 0.5, '#24324a'); });
      dessinZone(z.arriere, function () { pave(-12, 0, 24, 3.7, '#0d0e11'); plaqueImmat(6.6, s.imm); trait([-6.8, 9.2, -6.4, 4.6, 6.4, 4.6, 6.8, 9.2], false); pave(-1.4, 7.9, 2.8, 0.5, '#c9ced4', 0.2); });
    },
    habiter: { A: [12.4, 10.15], B: [5.0, 15.1], C: [-12.4, 14.9], D: [-16.9, 9.9], wT: 7.5, toit: 0.55, crown: 1.3, matToit: 'IVOIRE', rC: 0.08, montants: [[0, 0, 'P'], [9.7, 4.3, 'V'], [-2.6, -2.5, 'N'], [-3.7, -3.5, 'V'], [-11.2, -9.8, 'P']] },
    plus: function (F, C, S, H) {
      var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), z = 5.6;
      disque(F, av, z, 6.9, 1.75, 16, 0.12, CHROME); disque(F, av, z, 6.9, 1.45, 16, 0.22, PHARE, 'phareRond', 0.35); disque(F, av, 6.3, 4.6, 0.55, 8, 0.26, ORANGE, null, 0.1);
      plaque(F, ar, [[6.3, 5.4], [7.7, 5.6], [7.4, 8.7], [6.2, 8.6]], 2, 3, 0.16, FEU, 'feuCarre', 0.15); plaque(F, ar, [[4.9, 4.6], [6, 4.6], [6, 5.2], [4.9, 5.2]], 1, 1, 0.1, RECUL);
      poignee(F, ct, -1.6, 7.9); F.double(q); retro(F, 8.4, 10.9, 9.5, IVOIRE, 0.95); echap(F, -17.6, 2.9, 5.2, 0.5, true); essuie(F, H, -0.62); essuie(F, H, 0.02);
      tige(F, [-10.5, 15.2, 0], [-12.6, 18.4, 0], 0.13, 0.05, 4, NOIR); // antenne
      boite(F, -13.2, 14.55, 0, 2.6, 0.35, 11, NOIR, 0.12);
    } };

  FICHES.berline = { H: 15.2, hF: 10, ra: 3.55, lw: 2.4, ax: [13.4, -12.8], galbe: 0.4, pli: 0.62, bow: 1.8, bowr: 1.4, cab: [-14.8, 10], fond: 2.6, jante: 1, nez: [[2, -0.9], [3.6, 0.1], [5.4, 0.1], [7.6, -0.9]], cul: [[2, -0.6], [4.4, 0.2], [6, 0], [9.2, -0.7]],
    cles: [[-20.8, 3.2, 9.1, 9.4, 8.6, 9.2, 8.2], [-19.4, 2.8, 9.8, 10.2, 9.7, 10.2, 9.1], [-15.5, 2.5, 10.0, 10.5, 10.1, 10.7, 9.6], [-7, 2.3, 9.9, 10.5, 10.1, 10.7, 9.9], [4, 2.3, 9.4, 10.1, 10.1, 10.7, 9.9], [12, 2.4, 8.8, 9.7, 10.1, 10.6, 9.5], [17.2, 2.5, 7.9, 8.9, 9.8, 10.3, 8.7], [19.6, 2.6, 7.1, 7.9, 9.1, 9.7, 7.8], [20.8, 2.9, 6.5, 7.1, 8.4, 9.0, 7.2]],
    phare: [19.6, 6, 7], feu: [-20.6, 8, 7.4],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { cotePortes(s, [[8, 9.2, 8.5, 5, 7.4, 3.1, -1.3, 3.1, -1.5, 9.6], [-1.5, 9.6, -1.3, 3.1, -7.6, 3.1, -9.2, 5.6, -10.4, 7.6, -10.2, 10]], 3.1); trait([-19, 5, 17.5, 4.9], false, 0.12, 'rgba(0,0,0,.35)'); trait([-15.6, 9, -14, 9, -14, 7.7, -15.6, 7.7], true, 0.12); trait([-19.6, 7.2, -17.6, 5.4], false); trait([17.2, 7.2, 17.6, 3], false); });
      dessinZone(z.dessus, function () { trait([18.8, -5.6, 12, -7.4, 8.6, -8], false); trait([18.8, 5.6, 12, 7.4, 8.6, 8], false); trait([18.8, -5.6, 19.4, 0, 18.8, 5.6], false); trait([17.8, -3.2, 9.6, -4.4], false, 0.3, 'rgba(0,0,0,.18)'); trait([17.8, 3.2, 9.6, 4.4], false, 0.3, 'rgba(0,0,0,.18)'); trait([-14.8, -8.2, -20.2, -7.4], false); trait([-14.8, 8.2, -20.2, 7.4], false); trait([-20.2, -7.4, -20.2, 7.4], false); });
      dessinZone(z.avant, function () { pave(-12, 0, 24, 2.9, '#0d0e11'); pave(-7, 2.7, 14, 1.4, '#07080a', 0.6); plaqueImmat(3.5, s.imm); trait([-9.4, 2.9, -7.8, 4.3], false, 0.14); trait([9.4, 2.9, 7.8, 4.3], false, 0.14); });
      dessinZone(z.arriere, function () { pave(-12, 0, 24, 3.4, '#0d0e11'); plaqueImmat(6.4, s.imm); trait([-7.4, 9.4, -5.2, 9, -5, 5.2, 5, 5.2, 5.2, 9, 7.4, 9.4], false); trait([-11, 5, -5, 5], false, 0.1); trait([5, 5, 11, 5], false, 0.1); });
    },
    habiter: { A: [10.8, 9.55], B: [3.4, 14.2], C: [-8, 14.1], D: [-15, 10.15], wT: 7.7, montants: [[0, 0, 'P'], [8.0, 2.6, 'V'], [-1.1, -1.6, 'N'], [-2.1, -2.5, 'V'], [-10.4, -7.9, 'P']] },
    plus: function (F, C, S, H) {
      var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote');
      plaque(F, av, [[8.4, 4.8], [4.4, 4.7], [4.2, 6.2], [7.6, 6.6]], 4, 2, 0.12, LAQUE); plaque(F, av, [[8.2, 4.95], [4.7, 4.85], [4.5, 6.05], [7.5, 6.4]], 4, 2, 0.32, PHARE, 'phareLed', 0.25);
      plaque(F, ct, [[17.9, 5.3], [19, 5.2], [18.9, 5.8], [17.8, 5.9]], 2, 1, 0.2, ORANGE);
      plaque(F, ar, [[5, 6.7], [9.0, 6.6], [8.5, 8.8], [5, 8.7]], 3, 2, 0.16, FEU, 'feuLed', 0.18); plaque(F, ct, [[-20.75, 6.7], [-18.8, 7.1], [-18.9, 8.3], [-20.7, 8.7]], 2, 1, 0.14, FEU, 'feuCarre'); plaque(F, ar, [[5.2, 5.6], [7.6, 5.6], [7.6, 6.3], [5.2, 6.3]], 1, 1, 0.12, RECUL);
      poignee(F, ct, 0.2, 8.4, PEINT); poignee(F, ct, -8.4, 8.7, PEINT); F.double(q);
      plaque(F, av, [[4, 4.6], [-4, 4.6], [-3.8, 6.1], [3.8, 6.1]], 6, 2, 0.14, CHROME); plaque(F, av, [[3.8, 4.75], [-3.8, 4.75], [-3.6, 5.95], [3.6, 5.95]], 6, 2, 0.2, NOIR, 'lames'); disque(F, av, 0, 5.35, 0.62, 10, 0.3, CHROME, null, 0.1);
      plaque(F, ar, [[-4.6, 8.15], [4.6, 8.15], [4.6, 8.55], [-4.6, 8.55]], 4, 1, 0.14, CHROME);
      retro(F, 7.4, 10.8, 10, PEINT, 0.95); echap(F, -20.6, 3, 6.4, 0.55); essuie(F, H, -0.66); essuie(F, H, 0);
    } };

  FICHES.police = { H: 15.6, hF: 10.6, ra: 3.75, lw: 2.6, ax: [14.2, -13.6], galbe: 0.5, pli: 0.62, bow: 1.7, bowr: 1.3, cab: [-15.6, 10.4], fond: 2.8, jante: 0, nez: [[2, -0.9], [3.8, 0.1], [6, 0.1], [8.2, -0.7]], cul: [[2, -0.6], [4.6, 0.2], [6, 0], [9.6, -0.6]],
    cles: [[-21.8, 3.5, 9.7, 10.0, 9.0, 9.7, 8.7], [-20.3, 3.0, 10.4, 10.8, 10.1, 10.7, 9.5], [-16, 2.7, 10.6, 11.0, 10.5, 11.2, 10], [-7, 2.5, 10.4, 10.9, 10.5, 11.1, 10.3], [4, 2.5, 10.0, 10.7, 10.5, 11.1, 10.3], [12, 2.6, 9.5, 10.5, 10.5, 11.1, 9.9], [18, 2.7, 8.7, 9.8, 10.2, 10.8, 9.2], [20.6, 2.8, 7.9, 8.9, 9.6, 10.2, 8.4], [21.8, 3.1, 7.4, 8.2, 8.9, 9.6, 7.9]],
    phare: [20.6, 6.8, 7.4], feu: [-21.6, 8.6, 7.8], gyro: [-1.6, 16.2, 5],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { // livrée : portières blanches, vague marine et liseré doré
        pave(-50, 0, 100, 30, '#101a3c'); g.fillStyle = '#e9ecf1'; g.beginPath(); g.moveTo(9.4, 30); g.lineTo(9.4, 8); g.quadraticCurveTo(8.6, 4.6, 4, 4.6); g.lineTo(-7, 4.6); g.quadraticCurveTo(-11, 4.8, -12.6, 8.6); g.lineTo(-13.4, 30); g.closePath(); g.fill();
        g.strokeStyle = '#d2a53a'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(21, 7.4); g.quadraticCurveTo(12, 7.6, 9.8, 7.2); g.moveTo(-13.1, 8.4); g.quadraticCurveTo(-16, 8.8, -22, 8.4); g.stroke();
        cotePortes(s, [[8.4, 9.8, 8.9, 5.4, 7.8, 3.3, -1.5, 3.3, -1.7, 10.2], [-1.7, 10.2, -1.5, 3.3, -8, 3.3, -9.8, 6, -11, 8, -10.8, 10.6]], 3.3); trait([-20.4, 7.6, -18.4, 5.6], false); });
      dessinZone(z.dessus, function () { pave(9.4, -14, 20, 28, '#101a3c'); pave(-30, -14, 14.4, 28, '#101a3c'); g.save(); g.translate(-3.4, 0); g.rotate(PI / 2); g.scale(1, -1); mot('27', 0, 0, 6.4, '#142354'); g.restore(); trait([19.8, -6, 12, -7.8, 9, -8.4], false); trait([19.8, 6, 12, 7.8, 9, 8.4], false); trait([19.8, -6, 20.4, 0, 19.8, 6], false); trait([-15.8, -8.6, -21, -7.8, -21, 7.8, -15.8, 8.6], false); });
      dessinZone(z.avant, function () { pave(-13, 0, 26, 30, '#101a3c'); pave(-13, 0, 26, 3.1, '#0b0c0f'); pave(-7.4, 2.9, 14.8, 1.7, '#07080a', 0.6); });
      dessinZone(z.arriere, function () { pave(-13, 0, 26, 30, '#101a3c'); pave(-13, 0, 26, 3.7, '#0b0c0f'); plaqueImmat(6.2, s.imm); mot('POLICE', 0, 8.8, 1.5, '#e9ecf1'); trait([-7.8, 10, -5.4, 9.6, -5.2, 5.2, 5.2, 5.2, 5.4, 9.6, 7.8, 10], false); });
    },
    habiter: { A: [11.2, 10.35], B: [4, 15.0], C: [-8.4, 14.9], D: [-15.8, 10.7], wT: 8.1, montants: [[0, 0, 'P'], [8.6, 3.2, 'V'], [-1.3, -1.7, 'N'], [-2.4, -2.7, 'V'], [-10.9, -8.3, 'P']] },
    plus: function (F, C, S, H) {
      var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), k;
      plaque(F, av, [[8.9, 5.2], [4.9, 5.1], [4.7, 7], [8.2, 7.5]], 4, 2, 0.12, LAQUE); plaque(F, av, [[8.7, 5.4], [5.2, 5.3], [5, 6.8], [8.1, 7.2]], 4, 2, 0.32, PHARE, 'phareDuo', 0.25);
      plaque(F, ar, [[5.4, 6.8], [8.9, 6.7], [8.6, 9.3], [5.4, 9.2]], 3, 2, 0.16, FEU, 'feuBarres', 0.15); plaque(F, ct, [[-21.4, 7], [-19.6, 7.4], [-19.6, 8.7], [-21.3, 9.2]], 2, 1, 0.14, FEU, 'feuCarre'); plaque(F, ar, [[5.6, 5.7], [8, 5.7], [8, 6.4], [5.6, 6.4]], 1, 1, 0.12, RECUL);
      poignee(F, ct, 0.2, 9.0, NOIR); poignee(F, ct, -8.9, 9.2, NOIR);
      tige(F, [7.6, 11.6, 9.9], [8.8, 11.7, 10.0], 0.75, 0.75, 9, CHROME, PHARE); // projecteur de portière
      F.double(q);
      var FOND = mat(0xe9ecf1, 0, 0, 0.42);
      [1, -1].forEach(function (sg) { // textes lisibles des deux côtés
        function cs(x, y, o) { ct(x, y, o); o.z *= sg; o.nz *= sg; }
        plaque(F, cs, [[-8.2 * sg, 5.35], [7.8 * sg, 5.35], [7.8 * sg, 8.35], [-8.2 * sg, 8.35]], 14, 5, 0.2, FOND, 'policeB'); plaque(F, cs, [[-6 * sg - 0.3, 4.68], [6 * sg - 0.3, 4.68], [6 * sg - 0.3, 5.35], [-6 * sg - 0.3, 5.35]], 10, 1, 0.19, FOND, 'lagune');
      });
      plaque(F, C.surf('dessus'), [[13.2, -2.1], [13.2, 2.1], [17.6, 2], [17.6, -2]], 4, 4, 0.08, MARINE, 'ecusson');
      plaque(F, av, [[4.4, 5], [-4.4, 5], [-4.2, 6.9], [4.2, 6.9]], 6, 2, 0.14, NOIR, 'nid'); plaque(F, av, [[2.7, 3.2], [-2.7, 3.2], [-2.7, 4.3], [2.7, 4.3]], 2, 1, 0.2, BLANC);
      pareBuffle(F, 23.1, 23, 3.6, 7.8, NOIR);
      // rampe lumineuse
      boite(F, -1.6, 15.75, 0, 2.6, 0.6, 14.2, NOIR, 0.15); boite(F, -1.6, 16.55, 0, 2.3, 1.1, 2.2, CHROME, 0.25);
      q = F.marque(); boite(F, -1.6, 16.55, 4.1, 2.6, 1.25, 5.9, GYB, 0.35, function (k, o) { uvCel('gyro', k[2] / 6 + 0.5, k[1] / 1.4 + 0.5, o); }); boite(F, -1.6, 16.55, -4.1, 2.6, 1.25, 5.9, GYR, 0.35, function (k, o) { uvCel('gyro', k[2] / 6 + 0.5, k[1] / 1.4 + 0.5, o); });
      retro(F, 8, 11.4, 10.4, NOIR); echap(F, -21.6, 3.2, 6.6, 0.6); essuie(F, H, -0.66); essuie(F, H, 0);
      tige(F, [-12.8, 12.3, 5.4], [-13.6, 18.5, 5.4], 0.12, 0.05, 4, NOIR); tige(F, [-12.8, 12.3, -5.4], [-13.6, 17, -5.4], 0.12, 0.05, 4, NOIR);
    } };
  FICHES.police.mat = PEINT;

  FICHES.muscle = { H: 14, hF: 11, ra: 3.85, lw: 3, ax: [14.4, -12.6], galbe: 0.7, pli: 0.6, bow: 0.8, bowr: 0.7, arete: 0.9, cab: [-16.5, 6], fond: 2.5, jante: 0, nez: [[2, -1.2], [3.8, 0], [5, -0.5], [7.4, -0.4], [9, 0.5]], cul: [[2, -0.8], [4, 0.2], [5.4, 0], [9.8, 0.5]],
    cles: [[-21.7, 3.6, 9.9, 10.2, 8.9, 9.7, 9.0], [-20.2, 3, 10.4, 10.8, 10, 10.7, 9.6], [-13, 2.5, 10.5, 10.9, 10.4, 11, 9.8], [-5, 2.4, 9.7, 10.4, 10.3, 10.8, 10], [4, 2.4, 9.2, 10.0, 10.3, 10.8, 9.9], [13, 2.5, 9.3, 10.3, 10.4, 10.9, 9.8], [19, 2.6, 9.0, 9.9, 10.2, 10.6, 9.6], [21, 2.8, 8.7, 9.5, 9.8, 10.2, 9.2], [21.7, 3.1, 8.3, 9.0, 9.4, 9.8, 8.9]],
    phare: [21.4, 6.7, 7.4], feu: [-21.9, 8, 6.5],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { cotePortes(s, [[5, 9.1, 5.4, 4.8, 4.2, 3, -5.6, 3, -6.2, 5, -5.8, 9.7]], 3); trait([-20, 6.6, 20, 6.4], false, 0.14, 'rgba(0,0,0,.4)'); for (var i = 0; i < 3; i++) poly([7.4 + i * 1.1, 7.8, 7.9 + i * 1.1, 7.8, 7.5 + i * 1.1, 5.6, 7 + i * 1.1, 5.6], '#0a0b0d'); });
      dessinZone(z.dessus, function () { trait([20.6, -7.4, 5.4, -8.2], false); trait([20.6, 7.4, 5.4, 8.2], false); trait([20.6, -7.4, 20.8, 0, 20.6, 7.4], false); trait([-16.8, -8.2, -21, -8], false); trait([-16.8, 8.2, -21, 8], false); });
      dessinZone(z.avant, function () { pave(-13, 0, 26, 3.1, '#0b0c0f'); pave(-6.4, 3.2, 12.8, 1.1, '#07080a', 0.4); });
      dessinZone(z.arriere, function () { pave(-13, 0, 26, 3.6, '#0b0c0f'); plaqueImmat(4.8, s.imm); pave(-9, 6.2, 18, 3.2, '#08090b', 0.4); mot('TAUREAU', 0, 7.8, 1.3, '#c5cad0', '900', 6); });
    },
    habiter: { A: [6.8, 9.9], B: [0.4, 13.2], C: [-7.4, 13.0], D: [-18, 10.4], wT: 7.8, gb: 0.35, crown: 0.9, montants: [[0, 0, 'P'], [4.4, 0, 'V'], [-6.2, -5.6, 'P'], [-7.4, -6.6, 'V'], [-10.6, -8.0, 'P']] },
    plus: function (F, C, S, H) {
      var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), i;
      [8.0, 5.3].forEach(function (z) { disque(F, av, z, 6.7, 1.25, 14, 0.3, CHROME); disque(F, av, z, 6.7, 1.05, 14, 0.4, PHARE, 'phareRond', 0.3); });
      plaque(F, av, [[8.6, 3.5], [7, 3.5], [7, 4.3], [8.6, 4.3]], 1, 1, 0.1, ORANGE);
      for (i = 0; i < 3; i++) plaque(F, ar, [[3.7 + i * 1.75, 6.6], [5.2 + i * 1.75, 6.6], [5.2 + i * 1.75, 9], [3.7 + i * 1.75, 9]], 1, 2, 0.14, FEU, 'feuCarre', 0.1);
      plaque(F, ar, [[3.9, 3.9], [6, 3.9], [6, 4.6], [3.9, 4.6]], 1, 1, 0.12, RECUL); poignee(F, ct, -4.7, 8.5); plaque(F, ct, [[18.6, 5.4], [20, 5.4], [20, 6], [18.6, 6]], 2, 1, 0.2, ORANGE);
      F.double(q);
      plaque(F, av, [[9.2, 5.1], [-9.2, 5.1], [-8.9, 8.1], [8.9, 8.1]], 10, 2, 0.1, NOIR, 'nid'); plaque(F, av, [[9.4, 4.9], [-9.4, 4.9], [-9.4, 5.25], [9.4, 5.25]], 10, 1, 0.3, CHROME); plaque(F, av, [[9.1, 8.0], [-9.1, 8.0], [-9, 8.3], [9, 8.3]], 10, 1, 0.3, CHROME);
      plaque(F, av, [[2.8, 3.1], [-2.8, 3.1], [-2.8, 4.3], [2.8, 4.3]], 2, 1, 0.24, BLANC);
      // prise d'air du capot
      surface(F, function (u, v, o) { var w = 3.3 - u * 0.5; o.x = 15 - u * 8; o.z = v * w; o.y = 9.9 + (1 - v * v * v * v) * (1.15 - u * 0.75) * lisse(-0.02, 0.08, u + 0.08); }, suite(0, 1, 4), suite(-1, 1, 8), [11, 0, 0], PEINT); surface(F, function (u, v, o) { o.x = 15.02; o.z = v * 3.1; o.y = 10 + u * (1 - v * v * v * v) * 0.95; }, [0, 1], suite(-1, 1, 8), [0, 10, 0], DESSOUS);
      // becquet en queue de canard
      surface(F, function (u, v, o) { o.x = -19.4 - u * 2.6 + v * v * 0.6; o.z = v * 9.1; o.y = 10.5 + u * u * 1.0; }, suite(0, 1, 3), suite(-1, 1, 6), [-19, 0, 0], PEINT); surface(F, function (u, v, o) { o.x = -22 - u * 0.05 + v * v * 0.6; o.z = v * 9.1; o.y = 11.5 - u * 1.8; }, [0, 1], suite(-1, 1, 6), [0, 10, 0], PEINT); q = F.marque(); surface(F, function (u, v, o) { o.x = -18.8 - u * 2.6; o.y = 9.4 + v * (1.1 + u * u); o.z = 9.1; }, suite(0, 1, 3), [0, 1], [-20, 10, 0], PEINT); F.double(q);
      retro(F, 3.8, 10.5, 10.2, PEINT, 0.95); echap(F, -22, 3.2, 6.8, 0.72); echap(F, -22, 3.2, 8.3, 0.72); essuie(F, H, -0.66); essuie(F, H, 0); boite(F, 20.9, 2.75, 0, 1.4, 0.5, 17, NOIR, 0.12);
    } };

  FICHES.sport = { H: 12.2, hF: 9.8, ra: 3.65, lw: 3.1, jeu: 0.6, ax: [13.0, -12.4], galbe: 0.55, pli: 0.5, bow: 2.4, bowr: 1, arete: 1.6, cab: [-15.5, 9.6], fond: 1.9, jante: 0, nez: [[1.4, 0.6], [2.6, 0], [4.8, -1]], cul: [[2, 0.2], [4, 0.5], [6, -0.2], [9.4, 0.5]],
    cles: [[-20.8, 3.8, 8.9, 9.3, 9.3, 9.8, 9.1], [-19.3, 3.2, 9.5, 9.9, 9.8, 10.3, 9.6], [-12.5, 2, 9.8, 10.1, 10.1, 10.5, 9.6], [-5, 1.6, 8.5, 8.9, 9.8, 10.2, 9.1], [3, 1.5, 7.7, 8.1, 9.6, 10, 8.8], [12.4, 1.6, 8.95, 7.6, 9.9, 10.4, 8.9], [16.8, 1.5, 7.2, 6.3, 9.7, 10.2, 8.3], [19.6, 1.5, 4.9, 5.0, 9.1, 9.6, 7.6], [20.9, 1.7, 3.9, 4.1, 8.3, 8.8, 6.9]],
    phare: [17, 5.6, 7.6], feu: [-20.8, 8, 7],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { cotePortes(s, [[7.8, 7.6, 8.4, 4.6, 7, 2.4, -2.4, 2.4, -3.6, 5, -2.8, 8.2]], 2.3); poly([-3.6, 7.6, -8, 8.3, -7.4, 5, -4.6, 4.2], '#07080a'); trait([-7.6, 5, 7.8, 3.6], false, 0.2, 'rgba(0,0,0,.45)'); });
      dessinZone(z.dessus, function () { trait([18, -4.6, 10, -7.2], false); trait([18, 4.6, 10, 7.2], false); trait([18, -4.6, 18.6, 0, 18, 4.6], false); poly([15.4, -3.4, 12.4, -4.4, 12, -1.8, 14.6, -1.2], '#08090b'); poly([15.4, 3.4, 12.4, 4.4, 12, 1.8, 14.6, 1.2], '#08090b'); });
      dessinZone(z.avant, function () { pave(-6.4, 1.7, 12.8, 1.6, '#07080a', 0.5); poly([-9, 1.8, -7, 1.8, -7.2, 3.6, -9, 3.2], '#07080a'); poly([9, 1.8, 7, 1.8, 7.2, 3.6, 9, 3.2], '#07080a'); });
      dessinZone(z.arriere, function () { pave(-12, 0, 24, 4.4, '#0a0b0d'); pave(-9.6, 6.7, 19.2, 2.4, '#08090b', 0.8); plaqueImmat(5.6, s.imm); });
    },
    habiter: { A: [10.6, 7.55], B: [1.6, 11.45], C: [-5, 11.4], D: [-17.2, 9.7], wT: 6.8, gb: 0.6, crown: 0.9, bowA: 3, galbe: 0.55, matToit: 'P', matMontant: 'LAQUE', montants: [[0, 0, 'LAQUE'], [6.6, 1.0, 'V'], [-3.4, -4.2, 'P']], vD: 'PERS' },
    plus: function (F, C, S, H) {
      var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), ds = C.surf('dessus'), i;
      plaque(F, ds, [[18.6, 7.2], [13.8, 8.4], [12.6, 6.9], [18.2, 5.7]], 4, 2, 0.1, LAQUE); plaque(F, ds, [[18.3, 7.0], [14, 8.1], [13, 7.1], [17.9, 6]], 4, 2, 0.17, PHARE, 'phareLed', 0.12);
      plaque(F, ar, [[2.6, 7.4], [8.9, 7.4], [8.7, 8.7], [2.6, 8.7]], 5, 1, 0.14, FEU, 'feuLed', 0.1); plaque(F, ar, [[4.4, 5.2], [6.6, 5.2], [6.6, 5.8], [4.4, 5.8]], 1, 1, 0.12, RECUL);
      // écope latérale
      boite(F, -6.2, 6.4, 10.2, 4.6, 0.35, 0.9, PEINT, 0.12);
      for (i = 0; i < 4; i++) boite(F, -19.8, 3.1, 1.2 + i * 2, 3.4, 1.7, 0.25, NOIR, 0.05); F.double(q);
      plaque(F, ar, [[-2.5, 7.8], [2.5, 7.8], [2.5, 8.3], [-2.5, 8.3]], 3, 1, 0.13, FEU, 'feuLed');
      boite(F, 20.4, 1.55, 0, 2.6, 0.35, 17.2, LAQUE, 0.1); // lame avant
      boite(F, -20.2, 2.4, 0, 3, 0.4, 17, NOIR, 0.1);
      q = F.marque(); tige(F, [-19, 3.75, 1.05], [-21.6, 3.75, 1.05], 0.8, 0.85, 12, CHROME); tige(F, [-21.4, 3.75, 1.05], [-21.62, 3.75, 1.05], 0.66, 0.66, 12, DESSOUS, true); F.double(q);
      // aileron de série
      q = F.marque(); boite(F, -17.8, 10.6, 6.4, 1.6, 2.2, 0.4, LAQUE, 0.1); F.double(q);
      surface(F, function (u, v, o) { var a = u * 2 * PI; o.x = -18.6 + cos(a) * 1.75 + v * v * 0.5; o.y = 11.95 + sin(a) * 0.24 - cos(a) * 0.2; o.z = v * 9.6; }, suite(0, 1, 6), suite(-1, 1, 6), function (u, v) { return [-18.6, 11.95, v * 9.6]; }, PEINT); q = F.marque(); boite(F, -18.4, 11.8, 9.7, 3.4, 1.3, 0.25, LAQUE, 0.08); F.double(q);
      retro(F, 6.6, 9.0, 8.9, PEINT, 0.85); essuie(F, H, -0.4);
    } };

  FICHES.luxe = { H: 15.8, hF: 11.4, ra: 3.95, lw: 2.8, ax: [15.4, -14.2], galbe: 0.35, pli: 0.64, bow: 1.5, bowr: 1.4, arete: 1.2, cab: [-18.6, 7.6], fond: 2.6, jante: 2, nez: [[2, -0.8], [4, 0.1], [6, 0], [9.6, -0.5]], cul: [[2, -0.6], [4.6, 0.2], [6, 0], [9.6, -0.8]],
    cles: [[-22.7, 3.4, 9.3, 9.7, 8.8, 9.5, 8.4], [-21, 2.9, 10.1, 10.6, 10.1, 10.7, 9.4], [-14, 2.5, 10.6, 11.1, 10.5, 11.1, 9.9], [0, 2.4, 10.4, 11, 10.5, 11.1, 10.2], [8, 2.4, 10.2, 11, 10.5, 11.1, 10.1], [16, 2.5, 9.9, 11, 10.4, 11, 9.8], [20.8, 2.6, 9.2, 10.5, 10.1, 10.6, 9.2], [22.7, 2.9, 8.5, 9.8, 9.3, 9.9, 8.5]],
    phare: [21.8, 7.4, 7.8], feu: [-22.4, 8, 7.8],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { cotePortes(s, [[7, 10, 7.4, 5, 6.4, 3.2, -2.4, 3.2, -2.6, 10.3], [-2.6, 10.3, -2.4, 3.2, -9.8, 3.2, -10.6, 6, -11.8, 8.4, -11.6, 10.5]], 3.1); trait([-20.6, 9, -19.2, 9, -19.2, 7.7, -20.6, 7.7], true, 0.12); });
      dessinZone(z.dessus, function () { trait([21.4, -4.6, 7, -8.4], false); trait([21.4, 4.6, 7, 8.4], false); trait([-18, -8.8, -22, -7.6, -22, 7.6, -18, 8.8], false); });
      dessinZone(z.avant, function () { pave(-13, 0, 26, 3, '#0b0c0f'); pave(-9, 3, 5.4, 1.2, '#07080a', 0.5); pave(3.6, 3, 5.4, 1.2, '#07080a', 0.5); });
      dessinZone(z.arriere, function () { pave(-13, 0, 26, 3.4, '#0b0c0f'); plaqueImmat(5.4, s.imm); trait([-7.6, 9.7, -5.4, 9.4, -5.2, 4.8, 5.2, 4.8, 5.4, 9.4, 7.6, 9.7], false); });
    },
    habiter: { A: [8.6, 10.75], B: [1.6, 15.1], C: [-10.4, 15], D: [-19, 10.75], wT: 8.0, toit: 0.45, jonc: 'CHROME', montants: [[0, 0, 'P'], [6.4, 1, 'V'], [-2.3, -2.6, 'LAQUE'], [-3.2, -3.4, 'V'], [-11.0, -8.8, 'P'], [-11.9, -9.3, 'V'], [-14.4, -10.3, 'P']] },
    plus: function (F, C, S, H) {
      var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), i;
      plaque(F, av, [[9.1, 6.1], [5.2, 6], [5.2, 8.2], [8.6, 8.1]], 4, 2, 0.12, CHROME); plaque(F, av, [[8.9, 6.3], [5.4, 6.2], [5.4, 8], [8.5, 7.9]], 4, 2, 0.32, PHARE, 'phareLed', 0.2);
      plaque(F, ar, [[5.6, 7], [8.8, 6.9], [8.4, 9.1], [5.6, 9]], 3, 2, 0.16, FEU, 'feuBarres', 0.15); plaque(F, ct, [[-22.2, 7.1], [-20.4, 7.6], [-20.4, 8.4], [-22.1, 9]], 2, 1, 0.14, FEU, 'feuCarre'); plaque(F, ar, [[5.6, 5.9], [8, 5.9], [8, 6.6], [5.6, 6.6]], 1, 1, 0.12, RECUL);
      poignee(F, ct, -1.1, 8.9); poignee(F, ct, -10.2, 9.1); plaque(F, ct, [[-20, 4.9], [20, 4.8], [20, 5.15], [-20, 5.25]].map(function (p) { return [borne(p[0], -9.4, 10.6), p[1]]; }), 8, 1, 0.12, CHROME); F.double(q);
      // calandre verticale chromée
      boite(F, 22.5, 7.0, 0, 1.6, 5.4, 8.6, CHROME, 0.4); boite(F, 23.05, 7.0, 0, 0.7, 4.5, 7.6, DESSOUS, 0.05); for (i = -5; i <= 5; i++) boite(F, 23.4, 7.0, i * 0.68, 0.3, 4.5, 0.24, CHROME, 0.05);
      oeuf(F, 22.3, 10.2, 0, 0.7, 0.5, 0.2, 5, 6, CHROME); plaque(F, av, [[2.8, 3], [-2.8, 3], [-2.8, 4.2], [2.8, 4.2]], 2, 1, 0.3, BLANC);
      plaque(F, ar, [[-5, 8.5], [5, 8.5], [5, 8.9], [-5, 8.9]], 4, 1, 0.14, CHROME);
      retro(F, 5.4, 11.5, 10.4, CHROME, 1); echap(F, -22.5, 3, 7, 0.65); essuie(F, H, -0.66); essuie(F, H, 0);
    } };

  FICHES.gang = { H: 13.6, hF: 10.8, ra: 3.6, lw: 2.7, ax: [14.4, -12.9], galbe: 0.25, pli: 0.66, bow: 0.9, bowr: 0.6, arete: 0.8, cab: [-14.6, 5], fond: 2.2, jante: 2, nez: [[2, -1.4], [4, -0.6], [6, -0.2], [8.3, 1.3]], cul: [[2, -0.6], [4.6, 0.3], [6, -0.2], [10.6, 1.2]],
    cles: [[-21.6, 3.4, 11.1, 9.6, 9.2, 9.9, 9.6], [-18, 2.7, 11.0, 9.9, 10, 10.6, 10.1], [-11, 2.2, 10.1, 9.9, 10.3, 10.8, 10.1], [-2, 2, 9.2, 9.8, 10.3, 10.8, 10], [8, 2, 8.9, 9.8, 10.3, 10.8, 9.9], [16, 2.1, 8.7, 9.5, 10.2, 10.7, 9.7], [20.4, 2.4, 8.4, 9, 9.8, 10.2, 9.2], [21.6, 3, 8, 8.4, 9.5, 9.9, 8.9]],
    phare: [21.4, 6.8, 7.6], feu: [-22, 9, 9],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { // ouïes, dents et ventre clair
        g.fillStyle = 'rgba(214,218,222,.9)'; g.beginPath(); g.moveTo(24, 0); g.lineTo(24, 5.2); g.quadraticCurveTo(8, 4.4, -2, 4.6); g.quadraticCurveTo(-14, 5, -24, 3.4); g.lineTo(-24, 0); g.closePath(); g.fill();
        cotePortes(s, [[3.4, 9, 3.8, 4.6, 2.6, 2.7, -7.2, 2.7, -7.8, 5, -7.4, 9.6]], 2.6); for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(8.4 - i * 1.15, 7.9); g.quadraticCurveTo(7.4 - i * 1.15, 6.4, 8.4 - i * 1.15, 4.9); g.lineWidth = 0.34; g.strokeStyle = '#08090b'; g.stroke(); } });
      dessinZone(z.dessus, function () { trait([20.4, -7.6, 4.6, -8.4], false); trait([20.4, 7.6, 4.6, 8.4], false); trait([-15.4, -8, -21, -7.8, -21, 7.8, -15.4, 8], false); trait([20, -1.1, 6, -1.6], false, 0.3, 'rgba(0,0,0,.3)'); trait([20, 1.1, 6, 1.6], false, 0.3, 'rgba(0,0,0,.3)'); });
      dessinZone(z.avant, function () { pave(-13, 0, 26, 2.8, '#0b0c0f'); });
      dessinZone(z.arriere, function () { pave(-13, 0, 26, 3.3, '#0b0c0f'); plaqueImmat(5, s.imm); trait([-7.6, 9.4, -7.4, 6.4, 7.4, 6.4, 7.6, 9.4], false); mot('REQUIN', 0, 7.8, 1.3, '#c5cad0'); });
    },
    habiter: { A: [6.6, 9.75], B: [0.6, 12.9], C: [-8.2, 12.8], D: [-15, 9.95], wT: 7.8, gb: 0.25, crown: 0.8, matToit: 'NOIRMAT', jonc: 'CHROME', montants: [[0, 0, 'P'], [4.4, 0.2, 'V'], [-7.6, -5.8, 'NOIRMAT']] },
    plus: function (F, C, S, H) {
      var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), i;
      [8.1, 5.9].forEach(function (z) { disque(F, av, z, 6.7, 1.05, 12, 0.24, CHROME); disque(F, av, z, 6.7, 0.88, 12, 0.34, PHARE, 'phareRond', 0.2); });
      plaque(F, ar, [[8.3, 6.6], [9.5, 6.6], [9.5, 9.9], [8.8, 9.9]], 1, 4, 0.16, FEU, 'feuCarre', 0.12); plaque(F, ar, [[5.4, 4.2], [7.2, 4.2], [7.2, 4.9], [5.4, 4.9]], 1, 1, 0.12, RECUL);
      poignee(F, ct, -6.2, 8.1); plaque(F, ct, [[-9.4, 3.3], [10.8, 3.3], [10.8, 3.7], [-9.4, 3.7]], 6, 1, 0.13, CHROME);
      for (i = 0; i < 6; i++) { var zt = 0.75 + i * 1.5; plaque(F, av, [[zt + 0.05, 5.5], [zt + 0.05, 5.5], [zt + 0.7, 4.35], [zt - 0.7, 4.35]].map(function (p) { return [p[0], p[1]]; }), 1, 1, 0.34, IVOIRE); plaque(F, av, [[zt - 0.55, 3.35], [zt + 0.55, 3.35], [zt, 4.2], [zt, 4.2]], 1, 1, 0.34, IVOIRE); }
      F.double(q);
      plaque(F, av, [[9.4, 3.3], [-9.4, 3.3], [-9.2, 5.6], [9.2, 5.6]], 10, 2, 0.12, DESSOUS); plaque(F, av, [[4.6, 5.8], [-4.6, 5.8], [-4.6, 7.6], [4.6, 7.6]], 6, 1, 0.16, NOIR, 'lames');
      plaque(F, av, [[9.6, 5.55], [-9.6, 5.55], [-9.6, 5.85], [9.6, 5.85]], 10, 1, 0.3, CHROME);
      surface(F, function (u, v, o) { var h = Math.pow(1 - u, 0.6); o.x = -5.4 - u * 5.2 - v * 2.6; o.y = 12.7 + v * h * 2.6; o.z = 0.16; }, suite(0, 1, 3), [0, 1], [-7, 12, -5], NOIR); surface(F, function (u, v, o) { var h = Math.pow(1 - u, 0.6); o.x = -5.4 - u * 5.2 - v * 2.6; o.y = 12.7 + v * h * 2.6; o.z = -0.16; }, suite(0, 1, 3), [0, 1], [-7, 12, 5], NOIR); // aileron dorsal
      retro(F, 4, 10.4, 10.1, CHROME, 0.8); echap(F, -22, 2.9, 7.6, 0.62); essuie(F, H, -0.66); essuie(F, H, 0);
    } };

  FICHES.van = { H: 22.4, hF: 11.4, ra: 3.85, lw: 2.7, ax: [16.2, -14.8], galbe: 0.4, pli: 0.55, bow: 2, bowr: 0.7, arete: 0.8, cab: [-23, 20], fond: 3, jante: 1, nez: [[2, -0.8], [4, 0.2], [6, 0], [9, -1.1]], cul: [[2, -0.1], [4.6, 0.3], [6, 0], [11, 0]],
    cles: [[-23.6, 3.4, 11.6, 11.7, 10.9, 11.4, 11.1], [-22.4, 3, 11.7, 11.9, 11.5, 11.9, 11.5], [-10, 2.6, 11.8, 12.1, 11.6, 12.0, 11.6], [6, 2.6, 11.7, 12.3, 11.6, 12.0, 11.5], [15, 2.6, 11.2, 12.4, 11.5, 11.9, 11.0], [20.6, 2.7, 9.8, 11.3, 11.0, 11.4, 9.9], [22.8, 2.9, 8.8, 9.9, 10.2, 10.7, 8.9], [23.7, 3.3, 8.1, 9, 9.4, 9.9, 8.2]],
    phare: [22.4, 6.9, 8.4], feu: [-23.8, 9, 10.4],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { cotePortes(s, [[17.6, 11, 14, 11, 12.4, 6, 11.6, 3.4, 4.4, 3.4, 4.2, 20.6], [3.8, 20.4, 3.8, 3.4, -9.6, 3.4, -10, 6.4, -10, 20.4]], 3.4); trait([4, 11.6, -22.8, 11.6], false, 0.3, '#0b0c0f'); trait([-20.6, 10, -19.2, 10, -19.2, 8.6, -20.6, 8.6], true, 0.12); pave(-24, 4.6, 48, 0.9, 'rgba(12,13,16,.95)'); });
      dessinZone(z.dessus, function () { trait([21.6, -6.8, 18.4, -8.6], false); trait([21.6, 6.8, 18.4, 8.6], false); for (var i = 0; i < 5; i++) trait([8 - i * 6.6, -7.8, 8 - i * 6.6, 7.8], false, 0.7, 'rgba(0,0,0,.16)'); });
      dessinZone(z.avant, function () { pave(-13.5, 0, 27, 4.4, '#0d0e11'); plaqueImmat(4.1, s.imm);  });
      dessinZone(z.arriere, function () { pave(-13.5, 0, 27, 4.2, '#0d0e11'); trait([0, 12, 0, 4.2], false, 0.22); plaqueImmat(7.6, s.imm); trait([-9.6, 12, -9.6, 4.4], false); trait([9.6, 12, 9.6, 4.4], false); });
    },
    habiter: { A: [20.9, 11.1], B: [12.6, 20.9], C: [-22.4, 21.3], D: [-23.7, 11.6], wT: 10.1, toit: 0.3, rB: 0.06, rC: 0.03, crown: 1.1, galbe: 0.5, bowA: 2.4, bowD: 0.4, montants: [[0, 0, 'P'], [17.2, 12.6, 'V'], [5.4, 5.6, 'P'], [3, 3, 'P']] },
    plus: function (F, C, S, H, look) {
      var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), k;
      plaque(F, av, [[9.6, 5.6], [5.8, 5.6], [5.6, 7.8], [8.8, 8.2]], 4, 2, 0.12, LAQUE); plaque(F, av, [[9.4, 5.8], [6, 5.8], [5.8, 7.6], [8.7, 7.9]], 4, 2, 0.32, PHARE, 'phareDuo', 0.3);
      plaque(F, ar, [[9.9, 6], [11, 6], [11, 11.2], [9.9, 11.2]], 1, 4, 0.18, FEU, 'feuCarre', 0.14); plaque(F, ar, [[9.9, 4.9], [11, 4.9], [11, 5.8], [9.9, 5.8]], 1, 1, 0.16, RECUL); poignee(F, ct, 5.6, 9.8, NOIR); poignee(F, ct, 1, 9.8, NOIR); F.double(q);
      plaque(F, av, [[5.2, 5.7], [-5.2, 5.7], [-5, 7.5], [5, 7.5]], 6, 1, 0.14, NOIR, 'lames'); disque(F, av, 0, 6.6, 0.85, 12, 0.26, CHROME, null, 0.1);
      if (!look) for (k = -1; k <= 1; k += 2) { var b = F.p.length / 3, xs = k > 0 ? [-20, 0.5] : [0.5, -20], z1 = 11.75, z2 = 10.95; [[xs[0], 13.2, z1, 0, 0], [xs[1], 13.2, z1, 1, 0], [xs[1], 19.3, z2, 1, 1], [xs[0], 19.3, z2, 0, 1]].forEach(function (p) { uvCel('baleine', p[3], p[4], UV); F.s(p[0], p[1], p[2] * k, 0, 0.12, k, UV[0], UV[1], PEINT); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3); }
      retro(F, 14.6, 13.4, 11.4, NOIR, 1.35); echap(F, -23.4, 3, 8, 0.55, true); essuie(F, H, -0.7); essuie(F, H, -0.05);
      if (!look) { q = F.marque(); tuyau(F, [[7, 21.7, 7.4], [-20, 22, 7.4]], 0.25, 5, ALU); F.double(q); for (k = 0; k < 5; k++) boite(F, 5 - k * 5.8, 21.95, 0, 0.7, 0.35, 15.6, ALU, 0.1); }
      boite(F, -24.2, 4.1, 0, 1.6, 1.1, 21.6, NOIR, 0.3);
    } };

  FICHES.swat = { H: 26, hF: 14.6, ra: 4.7, lw: 3.4, ax: [17.2, -15.6], galbe: 0.6, pli: 0.5, bow: 0.8, bowr: 0.3, arete: 0.5, cab: [-25.8, 15], fond: 3.8, jante: 3, nez: [[3, -1.2], [5, 0.2], [8, 0], [12, -0.9]], cul: [[2, 0], [11, 0]], ourlet: NOIR,
    cles: [[-26.4, 4.6, 14, 14.1, 11.2, 11.9, 11.6], [-25.2, 4, 14.1, 14.2, 11.6, 12.3, 11.8], [-8, 3.8, 14.2, 14.3, 11.7, 12.4, 11.9], [8, 3.8, 14, 14.3, 11.7, 12.4, 11.8], [15.6, 3.9, 13.2, 14, 11.5, 12.2, 11.2], [23, 4, 12.2, 13, 10.9, 11.5, 10.2], [25.8, 4.4, 11.5, 12.2, 10.2, 10.8, 9.6], [26.6, 4.9, 10.8, 11.4, 9.8, 10.3, 9.2]],
    phare: [26.2, 9, 8], feu: [-26.8, 9, 10.6], gyro: [10, 26.4, 5.4],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { pave(-60, 0, 120, 40, '#1b2130'); pave(-28, 12.2, 56, 1.1, '#d6a92c'); g.fillStyle = '#10141e'; for (var i = 0; i < 8; i++) poly([-27 + i * 1.6, 5, -26.2 + i * 1.6, 5, -24.6 + i * 1.6, 7.6, -25.4 + i * 1.6, 7.6], '#d6a92c'); cotePortes(s, [[14, 13, 13.4, 6, 11.4, 4.6, 3.6, 4.6, 3.6, 23], [-2, 22.6, -2, 5]], 4.5); for (i = 0; i < 9; i++) { rond(-24 + i * 2.7, 14.4, 0.2, '#0a0d14'); rond(-24 + i * 2.7, 22.6, 0.2, '#0a0d14'); } });
      dessinZone(z.dessus, function () { pave(-60, -20, 120, 40, '#1b2130'); trait([24, -8.2, 15, -9.6], false); trait([24, 8.2, 15, 9.6], false); trait([24, -8.2, 24, 8.2], false); for (var i = 0; i < 4; i++) { pave(17 + i * 1.3, -4, 0.6, 8, '#0a0d14'); } g.save(); g.translate(-13, 0); g.rotate(PI / 2); g.scale(1, -1); mot('PL-9', 0, 0, 6, '#d6a92c'); g.restore(); });
      dessinZone(z.avant, function () { pave(-20, 0, 40, 40, '#1b2130'); pave(-20, 0, 40, 5.4, '#0b0c0f'); pave(-14, 9.9, 28, 0, '#d6a92c'); });
      dessinZone(z.arriere, function () { pave(-20, 0, 40, 40, '#1b2130'); pave(-20, 0, 40, 5.2, '#0b0c0f'); trait([0, 15, 0, 5], false, 0.25); plaqueImmat(6.6, s.imm); trait([-9, 15, -9, 5.2], false); trait([9, 15, 9, 5.2], false); });
    },
    habiter: { A: [16.4, 13.7], B: [12.2, 23], C: [-25, 23.3], D: [-26.5, 14], wT: 10.4, toit: 0.1, gb: 0.05, rB: 0.03, rC: 0.03, crown: 0.5, galbe: 0.05, bowA: 0.9, bowD: 0.1, arete: 0.35, montants: [[0, 0, 'P'], [13.6, 11.2, 'V'], [5, 5, 'P'], [-4, -4, 'V'], [-9, -9, 'P'], [-13, -13, 'V'], [-18, -18, 'P']] },
    plus: function (F, C, S, H) {
      var q = F.marque(), av = C.surf('avant'), ar = C.surf('arriere'), ct = C.surf('cote'), i, k;
      plaque(F, av, [[9.4, 7.6], [6.2, 7.6], [6.2, 10.2], [9.2, 10.2]], 2, 1, 0.12, NOIR); plaque(F, av, [[9.2, 7.8], [6.4, 7.8], [6.4, 10], [9, 10]], 2, 2, 0.34, PHARE, 'phareCarre', 0.25);
      plaque(F, ar, [[9.6, 7], [11.2, 7], [11.2, 11.4], [9.6, 11.4]], 1, 3, 0.18, FEU, 'feuCarre', 0.14); plaque(F, ar, [[9.6, 5.8], [11.2, 5.8], [11.2, 6.8], [9.6, 6.8]], 1, 1, 0.16, RECUL);
      boite(F, 1, 4.1, 12.2, 19, 0.7, 2.6, ACIER, 0.2); poignee(F, ct, 5, 11, NOIR); // marchepied
      for (i = 0; i < 4; i++) boite(F, 12 - i * 2.1, 18, 11.75 - i * 0.02, 0.22, 7.4, 0.3, NOIR, 0.05);
      tige(F, [22.6, 13.1, 8.4], [23.8, 13.2, 8.4], 0.9, 0.9, 9, NOIR, PHARE); tuyau(F, [[-26.9, 6, 9.9], [-27.5, 6.4, 9.9], [-27.5, 21, 9.6], [-26.8, 21.4, 9.6]], 0.22, 5, ACIER); F.double(q);
      for (k = -1; k <= 1; k += 2) { var b = F.p.length / 3, xs = k > 0 ? [-9.6, 11] : [11, -9.6]; [[xs[0], 8.2, 12.62, 0, 0], [xs[1], 8.2, 12.62, 1, 0], [xs[1], 11.2, 12.5, 1, 1], [xs[0], 11.2, 12.5, 0, 1]].forEach(function (p) { uvCel('interv', p[3], p[4], UV); F.s(p[0], p[1], p[2] * k, 0, 0, k, UV[0], UV[1], mat(0x1b2130, 0, 0.1, 0.4)); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3); }
      plaque(F, av, [[5.6, 6.6], [-5.6, 6.6], [-5.4, 10.4], [5.4, 10.4]], 4, 2, 0.14, NOIR, 'nid'); pareBuffle(F, 28.2, 26, 5, 11.4, ACIER);
      boite(F, -8, 24, 0, 6.4, 1.1, 6.4, ACIER, 0.4); boite(F, 10, 24, 0, 2.4, 0.7, 15.6, NOIR, 0.15); boite(F, 10, 25, 4.4, 2.6, 1.5, 6.2, GYB, 0.4, function (p, o) { uvCel('gyro', p[2] / 6.4 + 0.5, p[1] / 1.6 + 0.5, o); }); boite(F, 10, 25, -4.4, 2.6, 1.5, 6.2, GYR, 0.4, function (p, o) { uvCel('gyro', p[2] / 6.4 + 0.5, p[1] / 1.6 + 0.5, o); }); boite(F, 10, 25, 0, 2.2, 1.3, 2.2, CHROME, 0.3);
      retro(F, 13.2, 16.4, 12, NOIR, 1.5); echap(F, -26.6, 4, 7, 0.8, true); essuie(F, H, -0.66); essuie(F, H, 0); tige(F, [-22, 23.4, 8], [-23, 32, 8], 0.16, 0.06, 4, NOIR); boite(F, -27.2, 4.6, 0, 1.6, 1.4, 22.6, NOIR, 0.3);
    } };

  FICHES.camion = { H: 29.8, hF: 16.4, ra: 5, lw: 3.6, ax: [24.4], axe2: [-13.4, -24.4], galbe: 0.4, pli: 0.5, bow: 1.8, bowr: 0.1, arete: 0.7, cab: [12, 31], fond: 4, jante: 3, puits: 7, nez: [[3, -0.6], [6, 0.2], [10, 0], [15, -0.9]], cul: [[2, 0], [11, 0]],
    cles: [[12.6, 5, 15, 15.2, 12.8, 13.2, 12.8], [16, 4.6, 15.1, 15.4, 12.9, 13.3, 12.8], [26, 4.4, 14.8, 15.6, 12.8, 13.2, 12.4], [30.6, 4.5, 14, 14.9, 12.2, 12.6, 11.3], [32.6, 4.9, 13.2, 14, 11.4, 11.8, 10.6]],
    phare: [32.4, 7.6, 9], feu: [-33.4, 6.4, 10.6],
    peindre: function (s, z) {
      dessinZone(z.cote, function () { cotePortes(s, [[30, 14.6, 29.8, 11, 14.6, 11, 14.2, 28]], 5); });
      dessinZone(z.dessus, function () { });
      dessinZone(z.avant, function () { pave(-16, 0, 32, 5.6, '#0d0e11'); plaqueImmat(6.1, s.imm); });
      dessinZone(z.arriere, function () { pave(-16, 0, 32, 40, '#0d0e11'); });
    },
    habiter: { A: [31.2, 14.7], B: [27.4, 26.6], C: [14, 27], D: [12.7, 15], wT: 11.2, toit: 0.5, gb: 0.3, rB: 0.12, rC: 0.06, crown: 1.1, galbe: 0.4, bowA: 1.8, bowD: 0.05, vD: 'P', montants: [[0, 0, 'P'], [29, 26, 'V'], [17.4, 17.4, 'P']] },
    plus: function (F, C, S, H, look) {
      var q = F.marque(), av = C.surf('avant'), ct = C.surf('cote'), i, k, BX = mat(0xb9bcbe, 0, 0.1, 0.42), b;
      plaque(F, av, [[10.8, 6.2], [7, 6.2], [7, 8.8], [10.6, 8.8]], 3, 1, 0.12, NOIR); plaque(F, av, [[10.6, 6.4], [7.3, 6.4], [7.3, 8.6], [10.4, 8.6]], 3, 2, 0.34, PHARE, 'phareDuo', 0.3); plaque(F, av, [[10.8, 9.1], [8.4, 9.1], [8.4, 9.9], [10.7, 9.9]], 3, 1, 0.3, ORANGE); poignee(F, ct, 15.6, 13.2, NOIR);
      boite(F, 19, 5.2, 12.9, 4.6, 0.5, 2, ACIER, 0.15); boite(F, 18.6, 3.2, 12.6, 4, 0.5, 2, ACIER, 0.15); boite(F, 27.6, 27.9, 7, 1, 0.6, 1.4, ORANGE, 0.15); boite(F, 27.8, 28, 3.5, 1, 0.6, 1.4, ORANGE, 0.15);
      // châssis, réservoir, garde-boue, feux
      boite(F, -10, 6, 4.4, 47, 2, 1.4, NOIR, 0.2); tige(F, [-0.5, 5.4, 10.8], [8.6, 5.4, 10.8], 2.4, 2.4, 14, ALU, true); boite(F, 2, 5.4, 10.8, 0.5, 5, 5, NOIR, 0.2); boite(F, 6, 5.4, 10.8, 0.5, 5, 5, NOIR, 0.2);
      boite(F, -31.6, 4.2, 10.8, 0.3, 5, 4, GOMME, 0.05); boite(F, -32.6, 6.4, 10.6, 0.8, 1.8, 4.4, NOIR, 0.2); boite(F, -33.1, 6.4, 11.7, 0.5, 1.5, 1.8, FEU, 0.1, function (p, o) { uvCel('feuCarre', p[2] / 2 + 0.5, p[1] / 1.6 + 0.5, o); }); boite(F, -33.1, 6.4, 9.6, 0.5, 1.4, 1.4, RECUL, 0.1);
      boite(F, -4.6, 5.6, 12.4, 7, 0.4, 0.4, ALU, 0.1); boite(F, -4.6, 4.2, 12.4, 7, 0.4, 0.4, ALU, 0.1);
      tige(F, [11.4, 6, 12], [11.4, 28.6, 11.2], 0.75, 0.75, 8, CHROME); tige(F, [11.4, 28.4, 11.2], [11.1, 29.6, 11.2], 0.78, 0.78, 8, DESSOUS, true);
      F.double(q);
      if (!look) { // caisse
      boite(F, -11.4, 19, 0, 43.4, 21.6, 27.2, BX, 0.5); for (i = 0; i < 2; i++) boite(F, -11.4, i ? 29.4 : 8.5, 0, 43.8, 1.1, 27.7, ALU, 0.25); for (i = 0; i < 2; i++) for (k = -1; k <= 1; k += 2) boite(F, i ? 10 : -32.9, 19, 13.4 * k, 1, 21.2, 1, ALU, 0.25);
      for (i = 0; i < 7; i++) for (k = -1; k <= 1; k += 2) boite(F, -29.4 + i * 6, 19, 13.62 * k, 0.35, 19.6, 0.22, BX, 0.05);
      for (k = -1; k <= 1; k += 2) { // bandeau peint et enseigne
        b = F.p.length / 3; var xs = k > 0 ? [-32.2, 9.4] : [9.4, -32.2]; [[xs[0], 10.4], [xs[1], 10.4], [xs[1], 13.2], [xs[0], 13.2]].forEach(function (p) { F.s(p[0], p[1], 13.8 * k, 0, 0, k, VIDE[0], VIDE[1], PEINT); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3);
        b = F.p.length / 3; xs = k > 0 ? [-29, 6] : [6, -29]; [[xs[0], 15.2, 0, 0], [xs[1], 15.2, 1, 0], [xs[1], 26.2, 1, 1], [xs[0], 26.2, 0, 1]].forEach(function (p) { uvCel('mammouth', p[2], p[3], UV); F.s(p[0], p[1], 13.84 * k, 0, 0, k, UV[0], UV[1], BX); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3);
      }
      // portes arrière
      boite(F, -33.15, 19, 0, 0.3, 19, 0.3, NOIR, 0.05); q = F.marque(); boite(F, -33.3, 19, 4, 0.35, 19, 0.5, ALU, 0.1); boite(F, -33.3, 19, 9.6, 0.35, 19, 0.5, ALU, 0.1); boite(F, -33.4, 14, 5.6, 0.4, 0.5, 3.4, NOIR, 0.1); for (i = 0; i < 3; i++) boite(F, -33.2, 12 + i * 7, 12.6, 0.5, 1, 1.6, ALU, 0.1); boite(F, -33.2, 28.6, 9, 0.4, 0.7, 2, FEU, 0.1); F.double(q);
      plaque(F, function (z, y, o) { o.x = -33.35; o.y = y; o.z = z; o.nx = -1; o.ny = 0; o.nz = 0; }, [[-3, 10], [3, 10], [3, 11.4], [-3, 11.4]], 1, 1, 0.1, IVOIRE); boite(F, -33.2, 4.2, 0, 0.9, 1.2, 24, ALU, 0.2);
      }
      // calandre, pare-soleil, déflecteur
      plaque(F, av, [[6.6, 7.2], [-6.6, 7.2], [-6.6, 12.8], [6.6, 12.8]], 6, 3, 0.16, NOIR, 'lames'); disque(F, av, 0, 11, 1.2, 14, 0.4, CHROME, null, 0.15); boite(F, 28.7, 25.9, 0, 2.6, 0.4, 20.4, LAQUE, 0.12);
      if (look) { boite(F, 11.9, 20.8, 0, 0.8, 12.6, 22, PEINT, 0.3); boite(F, 11.45, 21.6, 0, 0.3, 5.4, 13, VITRE, 0.1); } else { surface(F, function (u, v, o) { o.x = 25 - u * 10; o.y = 27.4 + sin(u * PI / 2) * 2.6; o.z = v * (9 + u); }, suite(0, 1, 4), suite(-1, 1, 4), [20, 20, 0], PEINT); q = F.marque(); surface(F, function (u, v, o) { o.x = 25 - u * 10; o.y = 26.6 + v * (0.8 + sin(u * PI / 2) * 2.6); o.z = 9 + u; }, suite(0, 1, 4), [0, 1], [20, 28, 0], PEINT); F.double(q); }
      retro(F, 28.4, 19, 13, NOIR, 1.9); essuie(F, H, -0.7); essuie(F, H, -0.05);
    } };

  /* Cuve d'habitacle : plancher, parois, planche de bord, volant et sièges, visibles à travers les vitres transparentes. */
  var TAPIS = mat(0x16130f, 0, 0, 0.95), GARNI = mat(0x2a2622, 0, 0, 0.8), PLANCHE = mat(0x101115, 0, 0, 0.55), SELLERIE = mat(0x3d2e24, 0, 0, 0.62), FAUVE = mat(0x7a3f22, 0, 0, 0.55);
  function dedansVoiture(F, C, s, h) {
    var yb = h.A[1] - 0.25, sol = yb - 3.3, W = h.wT + 1.1, x1 = h.A[0] - 1.7, x0 = s.benne != null ? s.benne + 0.6 : h.D[0] + 0.6, xs = h.B[0] - 3.8, cuir = h.ouvert ? FAUVE : SELLERIE, q, k;
    function pan(P, N, M) { var b = F.p.length / 3; P.forEach(function (p) { F.s(p[0], p[1], p[2], N[0], N[1], N[2], VIDE[0], VIDE[1], M); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3); }
    pan([[x0, sol, -W + 2], [x1, sol, -W + 2], [x1, sol, W - 2], [x0, sol, W - 2]], [0, 1, 0], TAPIS);
    for (k = -1; k <= 1; k += 2) { pan([[x0, sol, (W - 2) * k], [x1, sol, (W - 2) * k], [x1, yb, W * k], [x0, yb, W * k]], [0, 0.4, -k], GARNI); pan([[x0, yb, W * k], [x1, yb, W * k], [x1, yb, (W + 1.1) * k], [x0, yb, (W + 1.1) * k]], [0, 1, 0], PLANCHE); }
    pan([[x0, sol, -W + 2], [x0, sol, W - 2], [x0, yb, W], [x0, yb, -W]], [1, 0, 0], GARNI); pan([[x1, sol, -W + 2], [x1, sol, W - 2], [x1, yb, W], [x1, yb, -W]], [-1, 0, 0], PLANCHE);
    pan([[x1, yb, -W], [x1, yb, W], [h.A[0] - 0.5, yb + 0.15, W - 0.4], [h.A[0] - 0.5, yb + 0.15, -W + 0.4]], [0, 1, 0], PLANCHE); // dessus de planche
    boite(F, x1 - 0.6, yb - 0.55, 0, 1.3, 1.1, W * 1.9, PLANCHE, 0.4); boite(F, x1 - 1, yb - 0.15, -h.wT * 0.48, 1.3, 0.8, 4, PLANCHE, 0.35);
    surface(F, function (a, b, w) { var r = 1.45 + cos(b) * 0.2; w.y = yb - 0.35 + cos(a) * r * 0.85; w.x = x1 - 2.1 + cos(a) * r * 0.5 + sin(b) * 0.2; w.z = -h.wT * 0.48 + sin(a) * r; }, suite(0, 2 * PI, 14), suite(0, 2 * PI, 5), function (a) { return [x1 - 2.1 + cos(a) * 0.72, yb - 0.35 + cos(a) * 1.23, -h.wT * 0.48 + sin(a) * 1.45]; }, NOIR);
    var haut = min(1, (h.B[1] - h.A[1]) / 4.4);
    [-1, 1].forEach(function (c) { // sièges avant : dossier galbé, joues, appuie-tête
      var z = c * h.wT * 0.48; boite(F, xs - 1.1, sol + 1.7 + haut * 0.6, z, 1.2, 3.6 + haut * 1.2, 4.2, cuir, 0.55); boite(F, xs - 0.6, sol + 1.6 + haut * 0.6, z - 2.2, 1.1, 3 + haut, 0.7, cuir, 0.3); boite(F, xs - 0.6, sol + 1.6 + haut * 0.6, z + 2.2, 1.1, 3 + haut, 0.7, cuir, 0.3);
      boite(F, xs - 1.35, sol + 4.1 + haut * 1.7, z, 0.9, 1.3, 1.9, cuir, 0.45); boite(F, xs + 1, sol + 0.6, z, 4, 1, 4.2, cuir, 0.45);
    });
    if (xs - x0 > 6.5) { boite(F, x0 + 1.6, sol + 2, 0, 1.4, 3.8, W * 1.6, cuir, 0.6); boite(F, x0 + 3, sol + 0.7, 0, 3.4, 1.2, W * 1.6, cuir, 0.5); }
    boite(F, x1 - 5, sol + 1.1, 0, 7, 1.7, 1.9, PLANCHE, 0.5); tige(F, [x1 - 3.6, sol + 1.8, 0], [x1 - 4, sol + 3.2, 0], 0.22, 0.18, 6, CHROME, true);
  }
  /* Le conducteur vu à travers les vitres : origine au niveau de la ceinture de caisse, à la place du dossier. La veste prend la teinte donnée. */
  function monterChauffeur() {
    var F = new Forme(), PEAU = mat(0x9a6244, 0, 0, 0.65), CHEV = mat(0x1d120b, 0, 0, 0.7);
    fuseau(F, [[-3.4, 0, 0.9, 1.6], [-2, 0, 1.5, 2], [0, 0, 1.6, 2.3], [1.1, 0, 1.3, 2.1], [1.7, 0, 0.3, 0.8]], [-3.4, -2, -0.8, 0, 0.6, 1.1, 1.5, 1.7], -PI, PI, 10, PEINT, 2.4);
    for (var i = 0; i < F.p.length / 3; i++) { var x = F.p[i * 3], y = F.p[i * 3 + 1], nx = F.n[i * 3], ny = F.n[i * 3 + 1]; F.p[i * 3] = -y * 0.9; F.p[i * 3 + 1] = x; F.n[i * 3] = -ny; F.n[i * 3 + 1] = nx; } // couché le long de X puis redressé
    tige(F, [0, 1.3, 0], [0.15, 2.3, 0], 0.55, 0.5, 7, PEAU); oeuf(F, 0.25, 2.85, 0, 1, 1.2, 0.95, 8, 12, PEAU); oeuf(F, -0.05, 3.3, 0, 1.12, 0.92, 1.08, 6, 12, CHEV);
    [-1, 1].forEach(function (c) { tuyau(F, [[0, 0.5, 2 * c], [1.5, -1.3, 2.2 * c], [3.9, -0.5, 1.2 * c]], 0.48, 6, PEINT); oeuf(F, 4.1, -0.45, 1.15 * c, 0.42, 0.38, 0.38, 4, 7, PEAU); });
    return F;
  }

  /* ================= assemblage d'une voiture ================= */
  var NOMS = { P: PEINT, V: VITRE, N: LAQUE, IVOIRE: IVOIRE, LAQUE: LAQUE, CHROME: CHROME, NOIRMAT: mat(0x141418, 0, 0, 0.7), PERS: null, VIDE: mat(0, -2, 0, 1) };
  function monterVoiture(type, look) { // look : même base, sans enseigne ni caisse, avec son habillage
    var L = look && LOOKS[look], s = L && L.fiche || FICHES[type], F = new Forme(), C = new Caisse(type, s), h = s.habiter, o = {}, k; s.imm = s.imm || IMM[type];
    if (s.nue) C.zc.uv = C.zd.uv = C.zav.uv = C.zar.uv = function (u, v, w) { w[0] = VIDE[0]; w[1] = VIDE[1]; return w; }; // carrosserie sans dessin d'atlas : ses lignes sont des pièces
    if (!look) s.peindre(s, { cote: C.zc, dessus: C.zd, avant: C.zav, arriere: C.zar });
    if (L && L.seul) { L.plus(F, C, s); return F; }
    C.construire(F);
    for (k in h) o[k] = h[k]; if (L && L.montants) { h = { montants: L.montants }; }
    ['matToit', 'matMontant', 'jonc', 'vA', 'vD'].forEach(function (n) { if (typeof o[n] === 'string') o[n] = NOMS[o[n]] || NOIR; });
    /* vitre à habitacle : la « couleur » porte les repères des sièges (dossier avant, banquette, ceinture de caisse), lus par le programme graphique */
    var VH = { c: [o.B[0] - 3.4, max(o.C[0] - 1, o.B[0] - 14), o.A[1]], p: -1, m: 0, r: 0.05, f: 0 }; o.vA = o.vA || VH; o.vD = o.vD || VH;
    o.montants = h.montants.map(function (m) { return [m[0], m[1], m[2] === 'V' ? VH : NOMS[m[2]]]; });
    var tp = {}; o.base = function (x, r) { C.sec(borne(x, C.x0, C.x1), 5.75, tp); r.y = tp.y - 0.1; r.z = tp.z; };
    o.uvc = C.zc.uv; o.uvd = C.zd.uv;
    var H = habitacle(F, o); s.plus(F, C, s, H, look); if (L) L.plus(F, C, s, H);
    F.dedans = F.i.length; F.ouvert = !!o.ouvert; dedansVoiture(F, C, s, o); // à la fin : la version de loin s'arrête avant
    return F;
  }

  /* ================= habillages =================
   * base : modèle porteur ; seul : remplace toute la carrosserie ; plus(F, C, s, H) : pièces ajoutées ;
   * anime(c, e, vue, dt, col, deg, mort) : pièces mobiles ; gens : passagers visibles ; gyro, gyroO, guirlande : lumières. */
  var LAITON = mat(0xa9761e, 0, 0.9, 0.24), JAUNE = mat(0xb8820e, 0, 0.1, 0.35), BORDEAUX = mat(0x5e0f1c, 0, 0.1, 0.4), SABLE = mat(0x9a7c48, 0, 0, 0.9), VERT = mat(0x1f5a2c, 0, 0, 0.8), ROSE = mat(0xa8325e, 0, 0, 0.6), SOUCI = mat(0xb86a10, 0, 0, 0.6), VENTRE = mat(0xb08a62, 0, 0.05, 0.5), POISSON = mat(0xb04a10, 0, 0.15, 0.25);
  var AMP = [mat(0xd8a030, 0, 0, 0.4, 7), mat(0xb83a5a, 0, 0, 0.4, 7), mat(0x2f8fa8, 0, 0, 0.4, 7), mat(0x6fa83a, 0, 0, 0.4, 7)];
  /* Panneau rectangulaire imprimé : origine en bas à gauche, u vers la droite du lecteur, v vers le haut (normale = u × v). */
  function quad(F, cel, p, u, v, M) {
    var nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], id = [[0, 0], [1, 0], [1, 1], [0, 1]].map(function (k) { if (cel) uvCel(cel, k[0], k[1], UV); else { UV[0] = VIDE[0]; UV[1] = VIDE[1]; } return F.s(p[0] + u[0] * k[0] + v[0] * k[1], p[1] + u[1] * k[0] + v[1] * k[1], p[2] + u[2] * k[0] + v[2] * k[1], nx, ny, nz, UV[0], UV[1], M); });
    F.t(id[0], id[1], id[2]); F.t(id[0], id[2], id[3]);
  }
  function deuxCotes(F, cel, x0, x1, y0, y1, z, M, dz) { dz = dz || 0; quad(F, cel, [x0, y0, z], [x1 - x0, 0, 0], [0, y1 - y0, dz], M); quad(F, cel, [x1, y0, -z], [x0 - x1, 0, 0], [0, y1 - y0, -dz], M); }
  function rondel(F, cel, x, y, z, r0, M) { // disque imprimé, lisible des deux côtés
    for (var k = -1; k <= 1; k += 2) { var c = F.p.length / 3, i, n = 22; for (i = -1; i < n; i++) { var a = i / n * 2 * PI, u = i < 0 ? 0 : cos(a), v = i < 0 ? 0 : sin(a); uvCel(cel, 0.5 + u * k * 0.49, 0.5 + v * 0.49, UV); F.s(x + u * r0, y + v * r0, z * k, 0, 0, k, UV[0], UV[1], M); } for (i = 0; i < n; i++) F.t(c, c + 1 + i, c + 1 + (i + 1) % n); }
  }
  function arriere(F, cel, x, w, y0, y1, M) { quad(F, cel, [x, y0, -w], [0, 0, 2 * w], [0, y1 - y0, 0], M); }
  function gauche(surf) { return function (x, y, o) { surf(x, y, o); o.z = -o.z; o.nz = -o.nz; }; }
  function flancs(F, ct, cel, q, M) { plaque(F, ct, q, 8, 1, 0.16, M, cel); plaque(F, gauche(ct), q, 8, 1, 0.16, M, cel, 0, true); }
  /* Volume de révolution autour d'un axe quelconque : profil [distance le long de l'axe, rayon]. */
  function tourne(F, o, d, prof, n, M, dedans) { for (var i = 0; i < prof.length - 1; i++) { var a = prof[i], b = prof[i + 1]; tige(F, [o[0] + d[0] * a[0], o[1] + d[1] * a[0], o[2] + d[2] * a[0]], [o[0] + d[0] * b[0], o[1] + d[1] * b[0], o[2] + d[2] * b[0]], a[1], b[1], n, M); } if (dedans) { a = prof[prof.length - 1]; tige(F, [o[0] + d[0] * (a[0] - 0.05), o[1] + d[1] * (a[0] - 0.05), o[2] + d[2] * (a[0] - 0.05)], [o[0] + d[0] * a[0], o[1] + d[1] * a[0], o[2] + d[2] * a[0]], a[1], a[1] * 0.97, n, M, dedans); } }
  function plateau(F, M) { // plancher et ridelles d'un camion ouvert
    boite(F, -11, 10.6, 0, 43.6, 1.1, 27, ACIER, 0.2); var q = F.marque(); boite(F, -11, 12.9, 13.2, 43.6, 4.2, 0.7, M, 0.15); boite(F, -11, 15.1, 13.2, 43.8, 0.4, 0.9, ALU, 0.12); F.double(q);
  }
  /* carapace du crabe : u = du sommet au bord, a = autour ; k = épaisseur ajoutée */
  function carapace(u, a, k, o) { var r = sin(u * PI / 2), c = cos(a), s = sin(a); o.x = -1 + (c < 0 ? -1 : 1) * Math.pow(abs(c), 0.8) * r * (33 + k); o.z = (s < 0 ? -1 : 1) * Math.pow(abs(s), 0.8) * r * (16.4 + k); o.y = 10.5 + (15 + k) * Math.pow(max(0, cos(u * PI / 2)), 0.72); }

  var LOOKS = {
    depanneuse: { base: 'camion', gyroO: true, plus: function (F) {
      var q, i; plateau(F, PEINT); deuxCotes(F, 'ribaud', -24, -4.8, 11.2, 14.7, 13.6, PEINT); arriere(F, 'chevrons', -33.05, 12.6, 9.4, 11.4, PEINT);
      // coffres et treuil derrière la cabine
      q = F.marque(); boite(F, 8.2, 14.4, 9.4, 5, 6.6, 7.4, PEINT, 0.3); boite(F, 8.2, 15, 13.2, 3.6, 3.6, 0.3, ALU, 0.1); boite(F, 4, 13.6, 4.6, 4.4, 5, 0.7, NOIR, 0.15); tige(F, [4, 14.6, 3.6], [4, 14.6, 4.2], 3, 3, 16, JAUNE, true);
      // flèche en A, jambes de force
      tige(F, [2.6, 11, 6.4], [-27.6, 24.4, 1.7], 1.15, 0.8, 8, JAUNE); tige(F, [-12, 11, 6.6], [-15.6, 19, 3.4], 0.75, 0.75, 8, NOIR); tige(F, [-23, 11, 7], [-25.6, 23.4, 2.1], 0.6, 0.6, 8, ALU); boite(F, 2.6, 11.6, 6.4, 3.2, 1.6, 2.6, NOIR, 0.3);
      boite(F, -28.6, 24.6, 1.5, 4.6, 2.8, 0.5, JAUNE, 0.2); boite(F, -34.4, 6, 4.2, 4, 0.9, 1.1, JAUNE, 0.2); boite(F, -36.2, 5.2, 4.2, 0.8, 2.4, 1.1, JAUNE, 0.2); boite(F, 21, 28.7, 7.4, 2.2, 0.5, 3, NOIR, 0.12); oeuf(F, 21, 29.6, 7.4, 1.25, 1.5, 1.25, 6, 10, ORANGE); F.double(q);
      tige(F, [4, 14.6, -3.6], [4, 14.6, 3.6], 1.9, 1.9, 14, ACIER); for (i = -3; i <= 3; i++) tige(F, [4, 14.6, i - 0.36], [4, 14.6, i + 0.36], 2.15, 2.15, 12, ALU);
      tige(F, [-8, 15.7, -4.7], [-8, 15.7, 4.7], 0.5, 0.5, 6, JAUNE); tige(F, [-18, 20.2, -3.1], [-18, 20.2, 3.1], 0.5, 0.5, 6, JAUNE); boite(F, 21, 28.1, 0, 2.6, 0.8, 18.6, NOIR, 0.2);
      tige(F, [-29.2, 24.6, -0.8], [-29.2, 24.6, 0.8], 2.1, 2.1, 16, ACIER, true); tige(F, [4, 16.8, 0], [-28.6, 26.7, 0], 0.22, 0.22, 5, ACIER); tige(F, [-31.2, 24.6, 0], [-31.2, 15.6, 0], 0.22, 0.22, 5, ACIER);
      boite(F, -31.2, 15, 0, 1.6, 2, 1.4, JAUNE, 0.35); tuyau(F, [[-31.2, 14.2, 0], [-31.2, 13, 0], [-30.6, 12.1, 0], [-31.3, 11.5, 0], [-32.2, 12, 0], [-32.3, 12.9, 0]], 0.42, 6, ACIER);
      // roue de secours et cônes
      tige(F, [-3, 11.2, -9.6], [-3, 13.6, -9.6], 4, 4, 16, GOMME, true); tige(F, [-3, 13.5, -9.6], [-3, 13.8, -9.6], 2.3, 2.1, 12, ALU, true); [[-9.6, 9.8], [-12.8, 9.8]].forEach(function (p) { boite(F, p[0], 11.5, p[1], 3, 0.5, 3, SOUCI, 0.1); tige(F, [p[0], 11.6, p[1]], [p[0], 13.4, p[1]], 1.2, 0.85, 9, SOUCI); tige(F, [p[0], 13.4, p[1]], [p[0], 14.4, p[1]], 0.85, 0.62, 9, BLANC); tige(F, [p[0], 14.4, p[1]], [p[0], 16, p[1]], 0.62, 0.25, 9, SOUCI, true); });
    } },

    /* camion-poubelle du quartier : caisse nervurée, gueule ouverte à l'arrière, marchepieds des éboueurs, doudou sur la calandre */
    benne: { base: 'camion', gyroO: true, plus: function (F) {
      var q, i, PELUCHE = mat(0x8a5426, 0, 0, 0.95), MUSEAU = mat(0xb98a5a, 0, 0, 0.9), SAC = mat(0x15171c, 0, 0.1, 0.36), SAC2 = mat(0x24406a, 0, 0.1, 0.4);
      function prisme(pts, z0, z1, M) { // profil convexe (x, y) étiré de z0 à z1
        var cx = 0, cy = 0, n = pts.length, k, s, b; pts.forEach(function (p) { cx += p[0] / n; cy += p[1] / n; });
        for (s = 0; s < 2; s++) { b = F.p.length / 3; for (k = 0; k < n; k++) F.s(pts[k][0], pts[k][1], s ? z1 : z0, 0, 0, s ? 1 : -1, VIDE[0], VIDE[1], M); for (k = 1; k < n - 1; k++) F.t(b, b + k, b + k + 1); }
        for (k = 0; k < n; k++) { var p = pts[k], w = pts[(k + 1) % n], nx = w[1] - p[1], ny = p[0] - w[0]; if (nx * ((p[0] + w[0]) / 2 - cx) + ny * ((p[1] + w[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; } b = F.s(p[0], p[1], z0, nx, ny, 0, VIDE[0], VIDE[1], M); F.s(w[0], w[1], z0, nx, ny, 0, VIDE[0], VIDE[1], M); F.s(w[0], w[1], z1, nx, ny, 0, VIDE[0], VIDE[1], M); F.s(p[0], p[1], z1, nx, ny, 0, VIDE[0], VIDE[1], M); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3); }
      }
      // caisse, nervures, toit clair, enseigne
      boite(F, -7.6, 18, 0, 34.4, 18.6, 25.6, PEINT, 1.3); boite(F, -7.6, 27.6, 0, 31, 0.9, 20, BLANC, 0.3); boite(F, 10.2, 17.4, 0, 1.4, 16, 21, NOIR, 0.4); boite(F, -10, 8.4, 0, 40, 1.1, 24, NOIR, 0.2);
      q = F.marque(); for (i = 0; i < 7; i++) boite(F, -22.6 + i * 5, 23, 12.95, 1.1, 6, 0.7, PEINT, 0.2); boite(F, -7.6, 11, 12.95, 33, 1.3, 0.8, PEINT2, 0.25); F.double(q);
      deuxCotes(F, 'benne', -24, 8.8, 15.1, 18.2, 12.9, PEINT); deuxCotes(F, 'bac', 1.6, 8.4, 19.4, 24.6, 13.34, PEINT);
      // gueule arrière : joues, capot, auge, sacs qui dépassent
      q = F.marque(); prisme([[-24.4, 26.8], [-29, 26.6], [-35, 17.6], [-35.6, 12.4], [-33, 8], [-24.4, 8]], 11.6, 13.2, PEINT); tige(F, [-25.6, 25.4, 13.7], [-30.4, 19.6, 13.7], 0.85, 0.85, 8, NOIR); tige(F, [-30.4, 19.6, 13.7], [-33.6, 15.6, 13.7], 0.45, 0.45, 7, CHROME, true);
      boite(F, -36.4, 5.6, 9.4, 4, 0.7, 6.4, ALU, 0.15); tuyau(F, [[-35.2, 11.6, 14], [-36.6, 12.4, 14], [-36.6, 18.6, 14], [-34.4, 19.2, 14]], 0.32, 6, JAUNE); boite(F, -35, 7.4, 6.5, 0.8, 4, 0.5, ALU, 0.1); boite(F, -35, 7.4, 12.3, 0.8, 4, 0.5, ALU, 0.1); F.double(q);
      prisme([[-24.4, 27.3], [-29.2, 27.1], [-34.2, 19.6], [-32.8, 18.6], [-24.4, 21.2]], -11.7, 11.7, PEINT); prisme([[-24.4, 8.2], [-33, 8.2], [-35.5, 12.2], [-34.4, 12.9], [-24.4, 10.4]], -11.7, 11.7, PEINT2); boite(F, -26.4, 16, 0, 0.8, 11, 23, DESSOUS, 0); boite(F, -27.8, 18.4, 0, 0.7, 5.6, 22.6, ACIER, 0.1);
      quad(F, 'chevrons', [-33.75, 20.45, -11.4], [0, 0, 22.8], [1.35, 2.02, 0], PEINT); arriere(F, 'chevrons', -35.75, 11.4, 9.7, 11.5, PEINT);
      oeuf(F, -30, 13.2, -6.4, 3.4, 3, 3.8, 6, 9, SAC); oeuf(F, -31, 12.8, 0.4, 3, 2.7, 3.4, 6, 9, SAC2); oeuf(F, -29.8, 13.4, 6.6, 3.5, 3.2, 3.7, 6, 9, SAC); tige(F, [-30, 15.8, -6.4], [-30.4, 17.2, -6.7], 0.3, 0.9, 6, SAC); tige(F, [-29.8, 16.2, 6.6], [-30.2, 17.6, 6.9], 0.3, 0.9, 6, SAC);
      // gyrophares, balai et pelle, doudou porte-bonheur
      boite(F, 21, 28.1, 0, 2.6, 0.8, 18.6, NOIR, 0.2); q = F.marque(); oeuf(F, 21, 29.2, 7.4, 1.25, 1.4, 1.25, 6, 10, ORANGE); F.double(q); tige(F, [-23, 13.4, 13.9], [3, 13.8, 13.9], 0.32, 0.32, 6, TECK, true); boite(F, -24, 13.4, 13.9, 2.6, 2.6, 0.9, JAUNE, 0.2);
      oeuf(F, 33.4, 9.2, 0, 1.3, 1.7, 1.5, 6, 9, PELUCHE); oeuf(F, 33.7, 11.5, 0, 1.25, 1.2, 1.3, 6, 9, PELUCHE); oeuf(F, 34.7, 11.2, 0, 0.5, 0.45, 0.55, 5, 7, MUSEAU); q = F.marque(); oeuf(F, 33.5, 12.6, 0.95, 0.4, 0.55, 0.55, 5, 7, PELUCHE); oeuf(F, 33.9, 9.9, 1.6, 0.55, 0.55, 1, 5, 7, PELUCHE); oeuf(F, 34.2, 7.8, 0.95, 0.95, 0.6, 0.6, 5, 7, PELUCHE); F.double(q);
    } },

    toupie: { base: 'camion', plus: function (F) {
      var q = F.marque(), i; boite(F, -11, 11.6, 13.1, 34, 4.6, 0.7, PEINT, 0.2); boite(F, -11, 9.3, 9.6, 43, 0.8, 7.6, NOIR, 0.2); tige(F, [6, 8, 6], [4.4, 17, 4.6], 0.8, 0.8, 7, NOIR); tige(F, [-24, 9, 8.6], [-25.6, 25, 5.4], 0.95, 0.8, 7, NOIR); tige(F, [-16, 9, 9], [-25, 18.6, 6.6], 0.6, 0.6, 6, NOIR); boite(F, -24.6, 16, 7.6, 2.6, 2.4, 2, ACIER, 0.4);
      F.double(q); deuxCotes(F, 'parpaing', -23.4, -2, 9.8, 13.6, 13.5, PEINT);
      boite(F, 5.4, 14.6, 0, 2, 11, 8.6, NOIR, 0.4); tige(F, [9.2, 12.6, -10.6], [9.2, 12.6, 10.6], 2.5, 2.5, 14, IVOIRE, ALU); boite(F, 9.2, 9.6, 0, 3, 1.4, 18, NOIR, 0.2);
      // trémie, goulotte et échelle
      tourne(F, [-28.6, 26, 0], [0, 1, 0], [[-2.4, 2], [0, 2.6], [4.4, 5.6]], 12, PEINT, DESSOUS); boite(F, -26, 25.4, 0, 1.6, 1.2, 12, NOIR, 0.2);
      [0, 1].forEach(function (d) { surface(F, function (u, a, o) { var r = 2.7 - u * 0.5; o.x = mel(-29.6, -37, u); o.z = sin(a) * r; o.y = mel(23.4, 11.4, u) - cos(a) * r * 0.8 + d * 0.12; }, suite(0, 1, 3), suite(-1.5, 1.5, 8), function (u) { return [mel(-29.6, -37, u), mel(23.4, 11.4, u) + (d ? -30 : 1), 0]; }, d ? ACIER : PEINT); });
      tige(F, [-32.6, 8, 0], [-34.6, 13.4, 0], 0.5, 0.5, 6, NOIR); q = [8.6, 11.4]; q.forEach(function (z) { tige(F, [-29.6, 8, z], [-29.6, 27, z - 1], 0.3, 0.3, 5, ALU); }); for (i = 0; i < 8; i++) tige(F, [-29.6, 9.6 + i * 2.2, 8.5 - i * 0.1], [-29.6, 9.6 + i * 2.2, 11.3 - i * 0.1], 0.22, 0.22, 4, ALU);
    }, anime: function (c, e, vue, dt, col, deg, mort) { if (!mort) e.tour = (e.tour + dt * (1.5 + min(4.5, abs(c.v) * 0.016)) * (c.fatigue ? 0.25 : 1)) % (2 * PI); local(M, -9.6, 19.6, 0, 0, -0.2, e.tour, 1, 1, 1); poser(lotPiece('cuve'), ML, col, deg, 0, 0, 0, 0, 0, 0, -1, 0); } },

    crabe: { base: 'camion', seul: true, guirlande: true, plus: function (F) {
      var q, i, o = {}, A = suite(0, 2 * PI, 32), n; function centre(u, a, P) { return [P.x * 0.7, 8, P.z * 0.4]; }
      surface(F, function (u, a, w) { carapace(u, a, 0, w); }, [0.001, 0.2, 0.4, 0.56, 0.7, 0.82, 0.91, 0.97, 1], A, centre, PEINT);
      surface(F, function (v, a, w) { carapace(1, a, 0.9 * sin(v * PI), w); w.y = 10.6 - v * 2.2; }, suite(0, 1, 4), A, function (v, a, P) { return [P.x * 0.9, 9.6, P.z * 0.9]; }, PEINT2);
      surface(F, function (v, a, w) { carapace(1, a, -0.6 - v * 6, w); w.y = 8.8 - v * 5; }, suite(0, 1, 3), A, function (v, a, P) { return [P.x * 0.6, 12, P.z * 0.4]; }, VENTRE);
      [0.5, 0.78].forEach(function (u0) { surface(F, function (u, a, w) { carapace(u, a, 0.18, w); }, [u0 - 0.012, u0 + 0.012], suite(0.75, 2 * PI - 0.75, 26), centre, BORDEAUX); });
      // bosses, piquants, pare-brise, bouche
      [[0.32, 0.4], [0.35, 1.7], [0.3, 2.9], [0.36, 4.1], [0.33, 5.5], [0.62, 1.1], [0.62, 2.1], [0.62, 4.2], [0.62, 5.2], [0.6, 3.14]].forEach(function (b, j) { carapace(b[0], b[1], -0.5, o); oeuf(F, o.x, o.y, o.z, 2.6 - (j % 3) * 0.5, 1.5, 2.2 - (j % 2) * 0.4, 5, 9, VENTRE); });
      for (i = 0; i < 16; i++) { var a = 0.75 + i * (2 * PI - 1.5) / 15; carapace(0.985, a, -0.6, o); var nx = cos(a), nz = sin(a) * 1.6, l = hypot(nx, nz); tige(F, [o.x, 11, o.z], [o.x + nx / l * 3, 12.6, o.z + nz / l * 2.4], 1.15, 0.08, 7, IVOIRE); }
      surface(F, function (u, a, w) { carapace(u, a, 0.22, w); }, suite(0.68, 0.86, 3), suite(-0.62, 0.62, 10), centre, VITRE); [0.655, 0.875].forEach(function (u0) { surface(F, function (u, a, w) { carapace(u, a, 0.34, w); }, [u0 - 0.014, u0 + 0.014], suite(-0.66, 0.66, 10), centre, IVOIRE); });
      surface(F, function (v, z, w) { w.z = z; w.x = 32.5 - z * z * 0.045; w.y = 8.7 - v * (3.4 - z * z * 0.035) + z * z * 0.022; }, [0, 0.5, 1], suite(-8, 8, 10), [0, 7, 0], LAQUE); for (i = -3; i <= 3; i++) boite(F, 32.6 - i * i * 0.18, 8.1 + i * i * 0.09, i * 2.1, 0.7, 1.5, 1.5, IVOIRE, 0.25);
      q = F.marque(); // yeux sur tiges, phares, feux
      tige(F, [20, 19.6, 5.6], [24.4, 29, 7], 1.7, 1.2, 9, PEINT); oeuf(F, 25, 31.2, 7.2, 3.5, 3.7, 3.4, 9, 14, BLANC); oeuf(F, 27.5, 31.3, 7.3, 1.5, 2, 1.7, 7, 10, LAQUE); oeuf(F, 28.7, 32.2, 6.8, 0.4, 0.5, 0.4, 4, 6, BLANC);
      surface(F, function (u, v, w) { var r = 3.75; w.x = 25 - 0.5 + cos(u) * r; w.y = 31.4 + sin(u) * cos(v) * r; w.z = 7.2 + sin(u) * sin(v) * r; }, suite(1.15, PI, 6), suite(-1.5, 1.5, 9), [24.5, 31.2, 7.2], PEINT);
      oeuf(F, 29.8, 8.6, 11, 1.8, 1.9, 1.9, 6, 10, PHARE); oeuf(F, -33.2, 10, 8, 0.9, 1.5, 2, 5, 9, FEU); F.double(q);
      for (i = 0; i < 26; i++) { carapace(1, i / 26 * 2 * PI + 0.12, 1.1, o); oeuf(F, o.x, 9.4, o.z, 0.8, 0.8, 0.8, 4, 7, AMP[i % 4]); }
      // petit chapeau de carnaval
      tige(F, [-3, 24.8, 0], [-3, 25.7, 0], 5, 5, 16, BORDEAUX, true); tige(F, [-3, 25.7, 0], [-3.6, 31, 0], 3.2, 3.6, 16, BORDEAUX, true); tige(F, [-3, 25.7, 0], [-3.1, 27, 0], 3.35, 3.4, 16, LAITON); oeuf(F, -3.6, 32, 0, 1.2, 1.2, 1.2, 5, 9, AMP[0]);
      boite(F, -2, 5, 0, 56, 2.4, 12, DESSOUS, 0.2);
    }, anime: function (c, e, vue, dt, col, deg, mort) {
      var k = c.fatigue || mort ? 1 : 0, i, s, a, n; e.molle += (1 - k - e.molle) * min(1, dt * 5); if (!mort) e.tour = (e.tour + dt * (2.4 + min(9, abs(c.v) * 0.045))) % (2 * PI);
      for (s = -1; s <= 1; s += 2) { a = sin(e.tour * 1 + s); local(M, 23, 11.5, s * 13.4, s * (0.42 + 0.12 * a), mel(-0.12, 0.62 + 0.2 * a, e.molle), s * -0.25, 1, 1, 1); poser(lotPiece('pince'), ML, col, deg, 0, 0, 0, 0, 0, 0, -1, 0);
        for (i = 0; i < 3; i++) { a = sin(e.tour * 2 + i * 2.1 + (s > 0 ? 0 : 1.6)); n = 11 - i * 13.4; local(M, n + (i === 0 ? 2 : -2), 9.6, s * 15.4, (s > 0 ? 0 : PI) + a * 0.16 * e.molle, 0, 0.13 * max(0, a) * -1 * e.molle + 0.05, 1, 1, 1); poser(lotPiece('patte'), ML, col, deg, 0, 0, 0, 0, 0, 0, -1, 0); } }
    } },

    fanfare: { base: 'camion', guirlande: true, gens: [{ x: -4, y: 11.2, z: -1.6, a: PI / 2, pose: 'libre', genre: 'musicien', geste: 'tambour', col: '#C8303E' }, { x: -13, y: 11.2, z: 1.8, a: -PI / 2, pose: 'libre', genre: 'musicien', geste: 'guitare', col: '#C8303E' }], plus: function (F) {
      var q, i, k; plateau(F, PEINT); deuxCotes(F, 'fanf', -22.6, 0.4, 11.1, 14.8, 13.6, PEINT); arriere(F, 'fanf', -33.05, 11, 10.9, 14.6, PEINT); boite(F, -32.6, 12.8, 0, 0.7, 4.2, 26, PEINT, 0.15);
      // tapis rouge, caisse claire, grosse caisse
      boite(F, -11, 11.2, 0, 42, 0.16, 25, BORDEAUX, 0.05); tige(F, [-4, 17.4, 4], [-4, 20.4, 4], 2.3, 2.3, 16, BORDEAUX, IVOIRE); tige(F, [-4, 17.2, 4], [-4, 17.7, 4], 2.45, 2.45, 16, LAITON); tige(F, [-4, 20, 4], [-4, 20.5, 4], 2.45, 2.45, 16, LAITON); [[-5.6, 2.6], [-2.4, 2.6], [-4, 6]].forEach(function (p) { tige(F, [-4, 17.2, 4], [p[0], 11.2, p[1]], 0.18, 0.18, 4, ALU); });
      tige(F, [6, 19, -4.6], [6, 19, 4.6], 6.4, 6.4, 24, BORDEAUX); for (k = -1; k <= 1; k += 2) { tige(F, [6, 19, k * 4.1], [6, 19, k * 4.9], 6.75, 6.75, 24, LAITON, IVOIRE); for (i = 0; i < 8; i++) { var a = i / 8 * 2 * PI; tige(F, [6 + cos(a) * 6.6, 19 + sin(a) * 6.6, -4.4], [6 + cos(a + 0.4) * 6.6, 19 + sin(a + 0.4) * 6.6, 4.4], 0.16, 0.16, 4, IVOIRE); } } rondel(F, 'tambour', 6, 19, 4.98, 6.1, IVOIRE); boite(F, 6, 12, 0, 6, 1.6, 9, NOIR, 0.3);
      // tuba géant : pavillon vers le ciel, tube enroulé
      tourne(F, [-24.6, 17, 0], [-0.24, 0.971, 0], [[0, 1.5], [5, 1.9], [9, 2.7], [12, 4], [14.4, 6.2], [15.8, 8.8], [16.4, 10.4]], 24, LAITON); tourne(F, [-24.6, 17, 0], [-0.24, 0.971, 0], [[16.45, 10.4], [15.9, 8.4], [14.4, 5.8], [12.4, 3.8]], 24, BORDEAUX);
      surface(F, function (a, b, w) { var r = 1.45 + a * 0.03; w.x = -23.2 + cos(a) * 4.4 * (1 - a * 0.03) + cos(b) * r * cos(a); w.y = 17 + sin(a) * 4.4 + cos(b) * r * sin(a); w.z = sin(b) * r + a * 0.35 - 1; }, suite(0, 2 * PI, 20), suite(0, 2 * PI, 8), function (a) { return [-23.2 + cos(a) * 4.4 * (1 - a * 0.03), 17 + sin(a) * 4.4, a * 0.35 - 1]; }, LAITON); for (i = 0; i < 3; i++) { tige(F, [-22.6 + i * 1.9, 14.6, 2.6], [-22.2 + i * 1.9, 20, 2.6], 0.75, 0.75, 9, LAITON, IVOIRE); }
      // trompettes sur la cabine, mâts et guirlandes
      q = F.marque(); tourne(F, [16, 29.2, 5.4], [0.985, 0.17, 0], [[0, 0.5], [7, 0.62], [9.6, 1.1], [11.6, 2.2], [12.4, 3.2]], 16, LAITON, DESSOUS); boite(F, 19, 28.4, 5.4, 1, 2, 1, NOIR, 0.2);
      [10.4, -31.8].forEach(function (x) { tige(F, [x, 11, 12.6], [x, 30.6, 12.6], 0.5, 0.4, 7, IVOIRE); oeuf(F, x, 31.2, 12.6, 0.9, 0.9, 0.9, 5, 8, LAITON); });
      for (i = 0; i <= 13; i++) { var u = i / 13, y = 30 - sin(u * PI) * 3.4, xx = 10.4 - u * 42.2; oeuf(F, xx, y - 0.9, 12.6, 0.75, 0.9, 0.75, 4, 7, AMP[i % 4]); if (i) tige(F, [10.4 - (i - 1) / 13 * 42.2, 30 - sin((i - 1) / 13 * PI) * 3.4, 12.6], [xx, y, 12.6], 0.1, 0.1, 3, NOIR); } F.double(q);
    } },

    aquarium: { base: 'van', montants: [[0, 0, 'P'], [17.2, 12.6, 'V'], [5.4, 5.6, 'P'], [3, 3, 'VIDE'], [-21, -20.6, 'P']], plus: function (F, C) {
      var i, q, ct = C.surf('cote'); flancs(F, ct, 'aqua', [[-9.4, 6.3], [10.6, 6.3], [10.6, 9.5], [-9.4, 9.5]], PEINT);
      boite(F, 3.2, 16, 0, 0.5, 9.4, 20.6, MARINE, 0.1); boite(F, -21.6, 16, 0, 0.5, 9, 20.4, MARINE, 0.1); boite(F, -9, 10.6, 0, 25, 2.6, 21.4, SABLE, 0.3);
      [[-17, 3, 1.9], [-14.6, -4, 1.4], [-2, 5, 1.7], [-6, -6, 2.2]].forEach(function (p) { oeuf(F, p[0], 12, p[1], p[2] * 1.3, p[2], p[2], 5, 8, ACIER); });
      [[-19, 7], [-18, -6.6], [-11.6, 8], [-9.6, -8], [-1, -7.6], [0.6, 7.4], [-5, 8.4]].forEach(function (p, j) { for (i = 0; i < 3; i++) { var h = 3.4 + (i * 7 + j * 5) % 4; tige(F, [p[0] + i * 0.7, 11.8, p[1]], [p[0] + i * 0.7 + 0.5, 11.8 + h * 0.5, p[1] + 0.4], 0.38, 0.32, 4, j % 3 ? VERT : ROSE); tige(F, [p[0] + i * 0.7 + 0.5, 11.8 + h * 0.5, p[1] + 0.4], [p[0] + i * 0.7 - 0.1, 11.8 + h, p[1]], 0.32, 0.05, 4, j % 3 ? VERT : ROSE); } });
      boite(F, -11, 12.9, 1, 4.6, 2.4, 3.6, TECK, 0.3); boite(F, -11, 14.2, 1, 4.8, 0.7, 3.8, LAITON, 0.25); // coffre au trésor
      q = F.marque(); boite(F, -9, 11.7, 11.3, 24, 0.5, 0.7, ALU, 0.1); F.double(q);
      // poisson géant sur le toit
      boite(F, -8, 21.9, 0, 9, 1, 5, NOIR, 0.2); fuseau(F, [[-19, 27.4, 0.9, 0.5], [-15, 27.4, 1.7, 1.3], [-9, 27.4, 4.6, 3.4], [-3, 27.2, 5.4, 4], [2, 26.8, 4.4, 3.4], [5, 26.4, 2.4, 2], [6.2, 26.2, 0.6, 0.5]], suite(-19, 6.2, 14), 0, 2 * PI, 14, POISSON);
      [-6.6, 0].forEach(function (x) { fuseau(F, [[-19, 27.4, 1, 0.6], [-15, 27.4, 1.8, 1.4], [-9, 27.4, 4.72, 3.52], [-3, 27.2, 5.52, 4.12], [2, 26.8, 4.52, 3.52], [5, 26.4, 2.5, 2.1]], [x - 1, x, x + 1], 0, 2 * PI, 14, IVOIRE); });
      surface(F, function (u, v, o) { o.x = -18 - u * 7 + v * v * 2.6; o.y = 27.4 + v * (0.8 + u * 5.4); o.z = 0.25; }, suite(0, 1, 3), suite(-1, 1, 6), [-20, 27, -9], POISSON); surface(F, function (u, v, o) { o.x = -18 - u * 7 + v * v * 2.6; o.y = 27.4 + v * (0.8 + u * 5.4); o.z = -0.25; }, suite(0, 1, 3), suite(-1, 1, 6), [-20, 27, 9], POISSON);
      for (i = -1; i <= 1; i += 2) surface(F, function (u, v, o) { o.x = 0 - u * 10 - v * 2; o.y = 31.6 + v * 3.4 * sin(u * PI * 0.9 + 0.3) - u * u * 1.6; o.z = i * 0.2; }, suite(0, 1, 5), [0, 1], [-4, 32, -i * 9], POISSON);
      q = F.marque(); oeuf(F, 2.4, 28.2, 2.7, 1.3, 1.3, 0.9, 6, 9, BLANC); oeuf(F, 2.8, 28.3, 3.3, 0.7, 0.75, 0.5, 5, 8, LAQUE); surface(F, function (u, v, o) { o.x = -3 - u * 4.4; o.y = 26 - v * 2.6 - u * 1.4; o.z = 3.9 + u * 2.4 + v * 0.3; }, [0, 0.5, 1], [0, 1], [-4, 28, -3], SOUCI); surface(F, function (u, v, o) { o.x = -3 - u * 4.4; o.y = 26 - v * 2.6 - u * 1.4; o.z = 3.8 + u * 2.4 + v * 0.3; }, [0, 0.5, 1], [0, 1], [-4, 24, 30], SOUCI); F.double(q);
    }, anime: function (c, e, vue, dt, col, deg, mort) {
      if (!mort) e.tour = (e.tour + dt) % (200 * PI); for (var i = 0; i < 6; i++) { var a = e.tour * (0.55 + i * 0.09) * (i % 2 ? 1 : -1) + i * 1.7, s = i % 2 ? 1 : -1, k = i === 0 ? 1.7 : 1.05 - i * 0.04; local(M, -9 + cos(a) * (8.6 - i * 0.5), 14 + (i * 1.3) % 5.2 + sin(e.tour * 1.3 + i * 2) * 0.5, sin(a) * (7.6 - (i % 3) * 1.1), Math.atan2(cos(a) * 7 * s, -sin(a) * 8 * s) + sin(e.tour * 9 + i) * 0.12, mort ? 0 : 0.08 * sin(e.tour + i), mort ? PI : 0, k, k, k); poser(lotPiece('poisson'), ML, BANC[i], 0, 0, 0, 0, 0, 0, 0, -1, 0); }
      local(M, 0, 0, 0, 0, 0, 0, 1, 1, 1); poser(lotPiece('eau'), ML, BLANC1, 0, 0, 0, 0, 0, 0, 0, -1, 0);
    } },

    ambulance: { base: 'van', gyro: [9.4, 23, 5.4], plus: function (F, C) {
      var q, ct = C.surf('cote'), av = C.surf('avant'), OR2 = mat(0xb8400c, 0, 0.15, 0.3); flancs(F, ct, 'damier', [[-10, 7.6], [11.4, 7.6], [11.4, 10.6], [-10, 10.6]], PEINT);
      q = F.marque(); plaque(F, ct, [[-23, 10.7], [14, 10.7], [14, 11.3], [-23, 11.3]], 12, 1, 0.14, OR2); F.double(q);
      deuxCotes(F, 'ambul', -13.6, 3, 15.2, 18, 11.62, PEINT, -0.36); deuxCotes(F, 'coeur', -20.4, -15.2, 13.4, 18.6, 11.86, PEINT, -0.68); quad(F, 'ambul', [-23.62, 15.6, -8.4], [0, 0, 16.8], [0.36, 2.8, 0], PEINT); quad(F, 'damier', [-24.1, 12, -9.8], [0, 0, 19.6], [0.2, 2.6, 0], PEINT);
      // cellule rehaussée, rampe, feux d'angle
      surface(F, function (x, v, o) { var k = lisse(8, 3, x) * lisse(-22.4, -20.6, x), w = abs(v); o.x = x; o.z = v * 9.4; o.y = 21 + 2.4 * k * Math.pow(1 - Math.pow(w, 6), 0.5); }, [-22.4, -21.6, -20.6, -14, -6, 2, 4, 6, 8], [-1, -0.97, -0.85, -0.5, 0, 0.5, 0.85, 0.97, 1], [-8, 10, 0], PEINT);
      boite(F, 9.4, 21.9, 0, 3, 0.8, 17.6, NOIR, 0.25); q = F.marque(); boite(F, 9.4, 23, 5.8, 2.6, 1.7, 5.6, GYB, 0.45); boite(F, 9.4, 22.9, 1.5, 2.2, 1.2, 2.4, BLANC, 0.3); boite(F, -22.2, 21.4, 8.2, 1.4, 1.5, 2.2, GYR, 0.35); boite(F, 23.6, 7, 3.6, 0.7, 0.8, 1.8, GYB, 0.2); boite(F, -14, 20.2, 10.5, 2.4, 0.9, 0.7, GYB, 0.2); F.double(q);
    } },

    mamies: { base: 'bateau', gens: [{ x: -16, y: 4.3, z: -3.3, pose: 'banc', genre: 'mamie', col: '#7E5AA0' }, { x: -16, y: 4.3, z: 3.3, pose: 'banc', genre: 'mamie', col: '#2F7F7A' }], plus: function (F) {
      var q, i, k, C6 = [ROSE, SOUCI, BLANC, mat(0x6a3a9a, 0, 0, 0.6)]; deuxCotes(F, 'mamies', -14, 1.6, 1, 4.2, 9.36, PEINT, 0.62);
      // auvent rayé et festons
      function toit(u, v, o, d) { o.x = mel(-22.5, 1.5, u); o.z = v * 9.2; o.y = 19 - v * v * 2.2 - d; } [0, 1].forEach(function (d) { surface(F, function (u, v, o) { toit(u, v, o, d * 0.12); }, suite(0, 1, 6), suite(-1, 1, 8), [-10, d ? 60 : -20, 0], BLANC, function (P, o, u, v) { uvCel('store', v * 0.5 + 0.5, u, o); }); });
      for (k = -1; k <= 1; k += 2) for (i = 0; i < 12; i++) quad(F, null, k > 0 ? [-22.5 + i * 2, 15.5, 9.25] : [-20.5 + i * 2, 15.5, -9.25], [k * 2, 0, 0], [0, 1.35, 0], i % 2 ? CREME : ROSE);
      q = F.marque(); tige(F, [-21.6, 4.6, 8.4], [-21.6, 17, 8.6], 0.32, 0.32, 6, IVOIRE); tige(F, [0.4, 5.4, 9], [0.4, 17, 8.6], 0.32, 0.32, 6, IVOIRE);
      // jardinières
      boite(F, -10.4, 5.7, 9.6, 18, 1.8, 2, TECK, 0.25); for (i = 0; i < 13; i++) { oeuf(F, -18.4 + i * 1.34, 6.9, 9.6 + (i % 2) * 0.5, 1.05, 0.8, 1, 4, 6, VERT); oeuf(F, -18.4 + i * 1.34, 7.7 + (i * 5 % 3) * 0.28, 9.4 + (i % 3) * 0.35, 0.72, 0.6, 0.72, 4, 6, C6[(i * 3) % 4]); } F.double(q);
      // guéridon et théière, bouquet à la proue
      tige(F, [-10.4, 1.5, 0], [-10.4, 5.6, 0], 0.35, 0.35, 6, LAITON); tige(F, [-10.4, 5.6, 0], [-10.4, 6, 0], 2.5, 2.5, 14, IVOIRE, true); oeuf(F, -10.4, 7, 0, 1.1, 0.95, 1.1, 6, 9, ROSE); tige(F, [-9.6, 6.8, 0], [-8.6, 7.7, 0], 0.28, 0.16, 5, ROSE); oeuf(F, -10.4, 8, 0, 0.3, 0.3, 0.3, 4, 6, LAITON); [1.5, -1.5].forEach(function (z) { tige(F, [-11.2, 6, z], [-11.2, 6.7, z], 0.35, 0.55, 8, BLANC); });
      for (i = 0; i < 9; i++) { var a = i * 0.7, r = i ? 1.5 : 0; oeuf(F, 16 + cos(a) * r, 8.6 + (i ? 0 : 0.8), sin(a) * r, 0.95, 0.85, 0.95, 4, 6, i % 3 ? C6[i % 4] : VERT); } tige(F, [16, 6.6, 0], [16, 8.4, 0], 1.2, 1.7, 9, SOUCI);
    } },

    pizza: { base: 'moto', plus: function (F) {
      var RG = mat(0x8e1c12, 0, 0.1, 0.35), k; boite(F, -11.6, 12.9, 0, 7.4, 0.7, 6.6, NOIR, 0.15); boite(F, -11.8, 16.6, 0, 7.6, 6.8, 7.8, RG, 0.5); boite(F, -11.8, 20.2, 0, 7.9, 0.9, 8.1, IVOIRE, 0.3); deuxCotes(F, 'pizzat', -15.2, -8.4, 14.2, 17.6, 3.98, IVOIRE); arriere(F, 'pizzat', -15.68, 3.3, 14.6, 18, IVOIRE); boite(F, -15.7, 13.9, 0, 0.3, 0.7, 5, FEU, 0.1);
      tige(F, [-13.4, 20.4, 0], [-13.4, 24, 0], 0.4, 0.4, 7, ALU); tige(F, [-13.4, 28.2, -0.5], [-13.4, 28.2, 0.5], 4.6, 4.6, 22, RG); rondel(F, 'pizza', -13.4, 28.2, 0.54, 4.5, IVOIRE); for (k = 0; k < 10; k++) { var a = k / 10 * 2 * PI; oeuf(F, -13.4 + cos(a) * 4.7, 28.2 + sin(a) * 4.7, 0, 0.42, 0.42, 0.5, 4, 6, AMP[0]); }
    }, guirlande: true }
  };
  var BANC = [[0.62, 0.16, 0.02], [0.7, 0.45, 0.03], [0.32, 0.06, 0.4], [0.6, 0.04, 0.08], [0.05, 0.2, 0.6], [0.7, 0.3, 0.02]];

  /* Pièces mobiles : chacune dans son petit lot. */
  var MOBILES = {
    moteur: { cap: 6, ombre: false, monter: function () { var F = new Forme(); quad(F, null, [0, -0.012, 0.5], [1, 0, 0], [0, 0, -1], NOIR); quad(F, 'moteur', [0.04, 0.004, 0.46], [0.9, 0, 0], [0, 0, -0.92], NOIR); boite(F, 0.5, -0.05, 0, 1, 0.07, 1, NOIR, 0.01); boite(F, 0.42, 0.03, 0, 0.36, 0.07, 0.4, ACIER, 0.02); boite(F, 0.42, 0.075, 0, 0.3, 0.03, 0.3, BORDEAUX, 0.01); boite(F, 0.9, 0.03, 0, 0.05, 0.08, 0.8, LAQUE, 0.01); return F; } },
    capot: { cap: 6, monter: function () { var F = new Forme(); surface(F, function (x, v, o) { o.x = x; o.z = v * 0.5 * (1 - 0.08 * x * x); o.y = 0.035 - v * v * 0.02 - x * x * 0.03; }, suite(0, 1, 4), suite(-1, 1, 6), [0.5, -5, 0], PEINT); surface(F, function (x, v, o) { o.x = x; o.z = v * 0.5 * (1 - 0.08 * x * x); o.y = 0.005 - v * v * 0.02 - x * x * 0.03; }, suite(0, 1, 4), suite(-1, 1, 6), [0.5, 5, 0], NOIR); boite(F, 0.98, 0, 0, 0.03, 0.05, 0.9, PEINT, 0.01); boite(F, 0.5, -0.01, 0.2, 0.8, 0.03, 0.04, ACIER, 0.005); boite(F, 0.5, -0.01, -0.2, 0.8, 0.03, 0.04, ACIER, 0.005); return F; } },
    cable: { cap: 8, ombre: false, monter: function () { var F = new Forme(); tige(F, [0, 0, 0], [1, 0, 0], 1, 1, 6, JAUNE); return F; } },
    cuve: { cap: 4, monter: function () {
      var F = new Forme(), K = [[-15.4, 0, 4.4, 4.4], [-12, 0, 6.8, 6.8], [-4, 0, 10, 10], [2, 0, 10.4, 10.4], [8, 0, 9.4, 9.4], [12, 0, 6.6, 6.6], [13.6, 0, 3, 3]], k; fuseau(F, K, suite(-15.4, 13.6, 12), 0, 2 * PI, 22, PEINT); tige(F, [-15.4, 0, 0], [-15.7, 0, 0], 4.4, 4.2, 18, NOIR, DESSOUS); tige(F, [-13.4, 0, 0], [-12.2, 0, 0], 6.6, 7.2, 22, ACIER); tige(F, [13.4, 0, 0], [14.6, 0, 0], 3.2, 3.2, 14, ACIER, true);
      for (k = 0; k < 3; k++) surface(F, function (x, v, o) { var a = k * 2 * PI / 3 + x * 0.2 + v * 0.42, r = courbe(K, 2, x) + 0.16; o.x = x; o.y = cos(a) * r; o.z = sin(a) * r; }, suite(-11.6, 11.6, 16), suite(-1, 1, 3), function (x) { return [x * 0.7, 0, 0]; }, IVOIRE); return F;
    } },
    pince: { cap: 4, monter: function () {
      var F = new Forme(), q; tige(F, [-2, 0, 0], [7, 1.4, 0], 2.1, 1.7, 9, PEINT); oeuf(F, 7.6, 1.6, 0, 2.3, 2.3, 2.1, 6, 9, PEINT2); oeuf(F, 14, 3, 0, 6.4, 5, 3.2, 9, 14, PEINT);
      function doigt(y0, d, l) { surface(F, function (u, b, o) { var r = 2.9 * Math.pow(1 - u, 0.6) + 0.05, cx = 16.6 + u * l, cy = y0 + d * (sin(u * PI * 0.8) * 2.6 + 0.6); o.x = cx; o.y = cy + cos(b) * r; o.z = sin(b) * r * 0.8; }, suite(0, 1, 7), suite(0, 2 * PI, 9), function (u) { return [16.6 + u * l, y0 + d * (sin(u * PI * 0.8) * 2.6 + 0.6), 0]; }, PEINT); } doigt(5, 1, 11); doigt(1.2, -1, 8.6);
      for (q = 0; q < 4; q++) { oeuf(F, 19 + q * 1.8, 5.2 + sin(q * 0.5) * 1.1, 0, 0.7, 0.7, 0.7, 4, 6, IVOIRE); if (q < 3) oeuf(F, 19 + q * 1.8, 1 - sin(q * 0.5) * 1.1, 0, 0.7, 0.7, 0.7, 4, 6, IVOIRE); } return F;
    } },
    patte: { cap: 12, monter: function () { var F = new Forme(); tige(F, [0, 0, -2], [0, 5, 5], 2.1, 1.9, 8, PEINT); oeuf(F, 0, 5, 5, 2.1, 2.1, 2.1, 6, 9, PEINT2); tige(F, [0, 5, 5], [0, -3, 8.6], 1.9, 1.5, 8, PEINT); oeuf(F, 0, -3, 8.6, 1.55, 1.55, 1.55, 5, 8, IVOIRE); tige(F, [0, -3, 8.6], [0, -9.2, 7.6], 1.35, 0.12, 8, IVOIRE); return F; } },
    poisson: { cap: 12, ombre: false, monter: function () {
      var F = new Forme(), q = [[-1.6, 0, 0.16, 0.12], [-0.8, 0, 0.7, 0.35], [0.4, 0, 1.05, 0.5], [1.4, 0, 0.7, 0.4], [1.9, 0, 0.1, 0.1]]; fuseau(F, q, suite(-1.6, 1.9, 6), 0, 2 * PI, 9, PEINT); fuseau(F, q.map(function (k) { return [k[0], 0, k[2] + 0.05, k[3] + 0.05]; }), [0.1, 0.55], 0, 2 * PI, 9, BLANC);
      [1, -1].forEach(function (s) { surface(F, function (u, v, o) { o.x = -1.4 - u * 1.2; o.y = v * (0.15 + u * 1.1); o.z = s * 0.05; }, [0, 1], [-1, 0, 1], [-1.8, 0, -s * 3], PEINT); surface(F, function (u, v, o) { o.x = 0.6 - u * 1.4; o.y = 0.9 + v * 0.7 * sin(u * 2.6 + 0.3); o.z = s * 0.05; }, [0, 0.5, 1], [0, 1], [0, 1, -s * 3], PEINT); oeuf(F, 1.25, 0.2, s * 0.4, 0.17, 0.17, 0.1, 4, 6, LAQUE); }); return F;
    } },
    eau: { cap: 4, ombre: false, mat: function () { return new THREE.MeshPhongMaterial({ color: 0x1d8296, specular: 0x9fc4cc, shininess: 90, transparent: true, opacity: 0.36, depthWrite: false }); }, monter: function () { var F = new Forme(); [1, -1].forEach(function (s) { surface(F, function (x, v, o) { o.x = x; o.y = 11.9 + v * 7.9; o.z = s * (11.1 - v * 0.75); }, suite(-20.8, 2.9, 4), [0, 0.5, 1], [-9, 15, 0], VITRE); }); return F; } }
  };


  /* ================= moto ================= */
  function monterMoto(look) {
    var F = new Forme(), q, ch = [[-13.4, 11.6, 0.7, 0.6], [-9.5, 10.6, 1.1, 1.3], [-5, 9.6, 1.3, 1.8], [-2.4, 9.4, 1.3, 1.7]], res = [[-3, 10, 1.4, 1.3], [-1.4, 10.9, 2.1, 2.2], [2, 11.4, 2.4, 2.6], [5, 11, 2, 2.1], [6.6, 10.4, 1.4, 1.4]];
    // cadre, moteur, bras oscillant
    q = F.marque(); tuyau(F, [[6.6, 11.4, 1], [3, 7.4, 1.9], [-3.6, 4.6, 1.9], [-4.4, 7.6, 1.8]], 0.5, 6, ACIER); tuyau(F, [[-3.8, 4.7, 1.9], [-10.2, 3.75, 1.7]], 0.52, 6, ALU); tuyau(F, [[-4.4, 8, 1.4], [-11, 10.6, 0.8]], 0.32, 5, NOIR);
    tuyau(F, [[8.4, 9.6, 1.35], [10.3, 3.8, 1.35]], 0.42, 6, CHROME); tuyau(F, [[7.0, 13, 1.35], [8.6, 8.8, 1.35]], 0.55, 6, ALU); // fourche
    tuyau(F, [[7, 13, 0.4], [6.4, 13.3, 3.2], [5, 13.1, 5.4]], 0.24, 5, NOIR); tige(F, [5.6, 13.15, 4.1], [4.8, 13.05, 5.9], 0.42, 0.42, 7, GOMME, true); tuyau(F, [[6.6, 13.2, 3], [7.4, 15.4, 4.2]], 0.12, 4, NOIR); oeuf(F, 7.4, 15.8, 4.6, 0.3, 0.7, 1.15, 4, 7, LAQUE);
    boite(F, -4.6, 4.4, 2.7, 2.4, 0.4, 1.8, ALU, 0.1); // repose-pieds
    oeuf(F, 0.6, 5.2, 1.7, 1.7, 1.7, 0.9, 5, 9, ACIER); F.double(q);
    boite(F, 0.8, 5.6, 0, 7, 3.8, 3.3, ACIER, 0.8); boite(F, 1.6, 8.3, 0, 3.8, 3, 2.6, ALU, 0.5); for (var i = 0; i < 4; i++) boite(F, 1.8, 7.4 + i * 0.6, 0, 4.4, 0.16, 3.2, ACIER, 0.03);
    boite(F, -10.4, 3.7, 0, 1, 0.8, 3.6, ACIER, 0.15); boite(F, 10.3, 3.7, 0, 0.9, 0.8, 3.2, ACIER, 0.15);
    // réservoir, coque arrière, selle
    fuseau(F, res, suite(-3, 6.6, 8), 0, 2 * PI, 12, PEINT, 2.4); fuseau(F, ch, suite(-13.4, -2.4, 6), 0, 2 * PI, 10, PEINT, 2.6);
    surface(F, function (x, v, o) { o.x = x; o.z = v * (1.8 - lisse(-6, -11, x) * 0.75); o.y = courbe([[-12, 12.4], [-8, 11.45], [-5, 10.85], [-2.6, 11.3]], 1, x) - v * v * v * v * 0.9 + 0.25; }, suite(-12, -2.4, 7), suite(-1, 1, 6), [-6, 5, 0], NOIR);
    boite(F, -13.3, 11.6, 0, 0.7, 0.9, 2, FEU, 0.2, function (p, o) { uvCel('feuLed', p[2] / 2 + 0.5, p[1] + 0.5, o); }); boite(F, -13.2, 8.4, 0, 0.25, 1.4, 2.6, IVOIRE, 0.05); tuyau(F, [[-12, 11, 0], [-13, 8.8, 0]], 0.25, 4, NOIR);
    // carénage et optique
    var car = [[4.6, 11.2, 2.4, 2.2], [7.6, 12, 2.9, 2.7], [10, 11.8, 2.3, 2.3], [12, 11, 1.1, 1.1], [12.6, 10.7, 0.4, 0.4]]; fuseau(F, car, suite(6.2, 12.6, 7), 0, 2 * PI, 12, PEINT, 2.3);
    surface(F, function (u, v, o) { o.x = 9.8 - u * 3.2 - v * v * 1.2; o.z = v * (1.9 - u * 0.3); o.y = 13.7 + u * 2.4 - v * v * 0.8; }, suite(0, 1, 3), suite(-1, 1, 6), [5, 12, 0], VITRE); surface(F, function (u, v, o) { o.x = 9.7 - u * 3.2 - v * v * 1.2; o.z = v * (1.9 - u * 0.3); o.y = 13.65 + u * 2.4 - v * v * 0.8; }, suite(0, 1, 3), suite(-1, 1, 6), [15, 18, 0], NOIR);
    q = F.marque(); [0, 1].forEach(function (dedans) { surface(F, function (x, v, o) { var yh = 10.9 + lisse(2, 8, x) * 0.7, yb = courbe([[-1.8, 8.8], [0.6, 5.6], [3.6, 4.1], [6.4, 6.2], [9.6, 10.4]], 1, x); o.x = x; o.y = mel(yh, yb, v); o.z = 2.35 + sin(v * PI * 0.8) * 0.55 - v * v * 0.9 - lisse(5, 10.5, x) * 0.9 - dedans * 0.1; }, suite(-1.8, 9.6, 8), suite(0, 1, 5), [4, 8, dedans ? 9 : 0], dedans ? NOIR : PEINT); });
    surface(F, function (u, v, o) { var x = mel(9.4 + v * 0.5, 11.7, u), a = mel(1.0, 1.72, v) - u * 0.15, c = cos(a), sn = sin(a); o.x = x; o.y = courbe(car, 1, x) + (c < 0 ? -1 : 1) * Math.pow(abs(c), 0.87) * (courbe(car, 2, x) + 0.1); o.z = Math.pow(abs(sn), 0.87) * (courbe(car, 3, x) + 0.1); }, suite(0, 1, 5), suite(0, 1, 3), [8, 11.5, 0], PHARE, function (P, o, u, v) { uvCel('phareLed', u, 1 - v, o); });
    surface(F, function (u, v, o) { o.x = 3.4 + u * 2.6; o.y = 7.4 + v * 0.5 + u * 0.5; o.z = 3.0; }, [0, 1], [0, 1], [4, 7, 0], DESSOUS); F.double(q);
    // garde-boue, échappement
    surface(F, function (a, v, o) { var rg = 4.15 - v * v * v * v * 0.35; o.x = 10.2 + cos(a) * rg; o.y = 3.8 + sin(a) * rg; o.z = v * 1.15; }, suite(0.85, 2.5, 7), [-1, -0.7, 0, 0.7, 1], [10.2, 3.8, 0], PEINT); surface(F, function (a, v, o) { var rg = 4.2 - v * v * v * v * 0.4; o.x = -10 + cos(a) * rg; o.y = 3.8 + sin(a) * rg; o.z = v * 1.35; }, suite(0.7, 2.0, 5), [-1, -0.7, 0, 0.7, 1], [-10, 3.8, 0], NOIR);
    tuyau(F, [[4, 5.4, 1.4], [2.4, 2.9, 1.6], [-3.6, 2.9, 2.2], [-5.4, 4.6, 2.9]], 0.5, 7, CHROME); tige(F, [-5.2, 4.4, 2.9], [-12.4, 7.6, 3.3], 0.85, 1.05, 10, ALU); tige(F, [-12.4, 7.6, 3.3], [-12.6, 7.7, 3.3], 0.8, 0.8, 10, DESSOUS, true);
    if (look) LOOKS[look].plus(F); return F;
  }

  /* ================= bateaux (0 = ligne de flottaison) ================= */
  function coque(F, K, xs, M, Mbas, uv) { // [x, yPlatBord, wPlatBord, yBouchain, wBouchain, yQuille]
    function flanc(x, t, o) { var y0 = courbe(K, 3, x), w0 = courbe(K, 4, x), y1 = courbe(K, 1, x), w1 = courbe(K, 2, x); o.x = x + t * lisse(K[K.length - 1][0] - 12, K[K.length - 1][0], x) * 2; o.y = mel(y0, y1, t); o.z = mel(w0, w1, Math.pow(t, 0.75)); }
    var q = F.marque(), xa = K[0][0]; surface(F, flanc, xs, [0, 0.3, 0.62], function (x, t, P) { return [min(x, K[K.length - 2][0]), P.y - 1, 0]; }, M, uv); surface(F, flanc, xs, [0.62, 0.7], function (x, t, P) { return [min(x, K[K.length - 2][0]), P.y - 1, 0]; }, CHROME); surface(F, flanc, xs, [0.7, 1], function (x, t, P) { return [min(x, K[K.length - 2][0]), P.y - 1, 0]; }, M, uv);
    surface(F, function (x, t, o) { o.x = x; o.y = mel(courbe(K, 5, x), courbe(K, 3, x), t); o.z = t * courbe(K, 4, x); }, xs, [0, 0.5, 1], function (x) { return [x, 10, 0]; }, Mbas);
    surface(F, function (u, t, o) { o.x = xa; o.y = mel(mel(courbe(K, 5, xa), courbe(K, 3, xa), u), courbe(K, 1, xa), t); o.z = u * mel(courbe(K, 4, xa), courbe(K, 2, xa), Math.pow(t, 0.75)); }, suite(0, 1, 3), [0, 0.3, 0.62, 1], [xa + 9, 0, 0], M);
    F.double(q); return flanc;
  }
  function plan(F, pts, y, M, cel, ny) { // polygone horizontal convexe, points [x, z]
    var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; pts.forEach(function (p) { x0 = min(x0, p[0]); x1 = max(x1, p[0]); z0 = min(z0, p[1]); z1 = max(z1, p[1]); });
    var id = pts.map(function (p) { if (cel) uvCel(cel, (p[0] - x0) / (x1 - x0), (p[1] - z0) / (z1 - z0), UV); else { UV[0] = VIDE[0]; UV[1] = VIDE[1]; } return F.s(p[0], p[2] == null ? y : p[2], p[1], 0, ny || 1, 0, UV[0], UV[1], M); }); for (var i = 1; i < id.length - 1; i++) F.t(id[0], id[i], id[i + 1]);
  }
  function siege(F, x, y, z, l, w, M) { boite(F, x, y + 0.8, z, l, 1.6, w, M, 0.4); boite(F, x - l / 2 + 0.2, y + 2.7, z, 1.1, 3.4, w, M, 0.45); }
  function monterBateau(look) {
    var F = new Forme(), K = [[-23, 4.6, 8.8, 0, 8, -2.6], [-10, 4.8, 9.7, 0.1, 8.8, -3], [4, 5.4, 9.8, 0.4, 8.4, -3], [14, 6.2, 8, 1.4, 5.8, -2.4], [20.5, 6.9, 4.2, 2.8, 2.6, -0.6], [24, 7.2, 0.02, 4.4, 0.015, 3]], xs = [-23, -17, -10, -3, 4, 9, 14, 18, 20.5, 22.5, 24], i, q;
    coque(F, K, xs, PEINT, mat(0x8d9296, 0, 0, 0.5)); function bord(x) { return courbe(K, 2, x); } function haut(x) { return courbe(K, 1, x); }
    // plat-bord, pont avant bombé, cockpit
    q = F.marque(); surface(F, function (x, t, o) { o.x = x + (x > 12 ? lisse(12, 24, x) * 2 : 0); o.y = haut(x) + sin(t * PI) * 0.25; o.z = max(0, bord(x) - t * 1.7); }, xs.slice(0, 6), suite(0, 1, 3), function (x) { return [x, 0, 6]; }, BLANC); surface(F, function (x, t, o) { o.x = x; o.y = mel(haut(x), 1.4, t); o.z = bord(x) - 1.7 - t * 0.5; }, xs.slice(0, 6), [0, 1], function (x) { return [x, 3, 20]; }, CREME); F.double(q);
    surface(F, function (x, v, o) { o.x = x + lisse(12, 24, x) * 2; o.z = v * bord(x); o.y = haut(x) + (1 - v * v) * 0.9 * (1 - lisse(16, 24, x)); }, [6, 9, 12, 14, 17, 20.5, 22.5, 24], suite(-1, 1, 8), [10, -10, 0], BLANC); surface(F, function (u, v, o) { o.x = 6; o.z = v * (bord(6) - 1.4); o.y = mel(1.4, haut(6) + (1 - v * v) * 0.9, u); }, [0, 1], suite(-1, 1, 6), [12, 4, 0], CREME);
    plan(F, [[-22.6, -7.4], [6, -7.6], [6, 7.6], [-22.6, 7.4]], 1.45, TECK, 'teck'); surface(F, function (x, v, o) { o.x = x + lisse(12, 24, x) * 2; o.z = v * max(0.9, bord(x) - 2.6); var w = o.z / bord(x); o.y = haut(x) + (1 - w * w) * 0.9 * (1 - lisse(16, 24, x)) + 0.09; }, [8.6, 10, 12, 14, 17, 19.4], suite(-1, 1, 8), [10, -10, 0], TECK, function (P, o, x, v) { uvCel('teck', (x - 8) / 13, P.z / 16 + 0.5, o); });
    // pare-brise enveloppant
    q = F.marque(); surface(F, function (u, v, o) { var a = u * 1.25; o.x = -1.5 + cos(a) * 9.6 - v * 2.4; o.z = sin(a) * (8.4 - v * 0.8); o.y = 6.1 + v * 3.3; }, suite(0, 1, 6), [0, 0.5, 1], [-3, 4, 0], VITRE); surface(F, function (u, v, o) { var a = u * 1.25; o.x = -1.65 + cos(a) * 9.6 - v * 2.4; o.z = sin(a) * (8.3 - v * 0.8); o.y = 6.1 + v * 3.3; }, suite(0, 1, 6), [0, 1], [20, 9, 0], VITRE); F.double(q);
    q = F.marque(); var pb = []; for (i = 0; i <= 6; i++) { var a = i / 6 * 1.25; pb.push([-3.9 + cos(a) * 9.6, 9.45, sin(a) * 7.6]); } tuyau(F, pb, 0.18, 5, CHROME); tuyau(F, [[16, 7.6, 4.8], [19, 9, 4], [23.6, 9.3, 1], [25.2, 9.3, 0]], 0.14, 4, CHROME); tuyau(F, [[20, 7.2, 3.6], [20, 9.1, 3.6]], 0.13, 4, CHROME); F.double(q);
    // poste de pilotage, sièges, banquette
    boite(F, 4.3, 4, 3.6, 3.2, 5.2, 6.4, BLANC, 0.6); surface(F, function (a, b, o) { var r = 1.5 + cos(b) * 0.16; o.y = 6.1 + cos(a) * r; o.z = 3.6 + sin(a) * r; o.x = 2.2 + sin(b) * 0.16 + cos(a) * -0.5; }, suite(0, 2 * PI, 12), suite(0, 2 * PI, 4), function (a) { return [2.2 - cos(a) * 0.5, 6.1 + cos(a) * 1.5, 3.6 + sin(a) * 1.5]; }, NOIR);
    siege(F, -2.4, 1.5, 3.7, 3.2, 3.8, CREME); siege(F, -2.4, 1.5, -3.7, 3.2, 3.8, CREME); siege(F, -17, 1.5, 0, 4, 13, CREME); boite(F, -20.6, 3.6, 0, 3.4, 2.6, 15, BLANC, 0.6);
    // deux moteurs hors-bord
    q = F.marque(); boite(F, -25.2, 6.4, 3.4, 4.4, 4.2, 3.4, LAQUE, 1); boite(F, -25.2, 5.4, 3.4, 4.5, 0.4, 3.5, PEINT, 0.1); boite(F, -25, 1.6, 3.4, 2.2, 6.4, 1.2, LAQUE, 0.4); boite(F, -25.4, -2, 3.4, 3.6, 0.5, 1.6, ACIER, 0.15); F.double(q);
    // arceau et feux de navigation
    q = F.marque(); tuyau(F, [[-9, 4.8, 8.8], [-11, 11, 7.8], [-11.4, 12.2, 5.4], [-11.4, 12.4, 0]], 0.36, 6, CHROME); F.double(q); boite(F, -11.4, 13.1, 0, 0.7, 0.9, 0.7, LUEUR, 0.2); boite(F, 21.8, 7.7, 0.8, 0.8, 0.6, 0.6, mat(0x0a7a30, 0, 0, 0.3, 7), 0.15); boite(F, 21.8, 7.7, -0.8, 0.8, 0.6, 0.6, mat(0x9a1010, 0, 0, 0.3, 7), 0.15);
    if (look) LOOKS[look].plus(F); return F;
  }
  function monterYacht() {
    var F = new Forme(), K = [[-39, 6.4, 12.6, 0, 11.6, -4], [-20, 7, 14.4, 0, 13.2, -4.6], [4, 8.2, 14.6, 0.6, 12.6, -4.6], [20, 10, 12.4, 2, 8.6, -4], [32, 11.8, 7, 4.4, 3.8, -1.6], [39.5, 12.8, 0.03, 7.4, 0.02, 3.6]], xs = [-39, -30, -20, -8, 4, 12, 20, 26, 32, 36, 39.5], q, i, H, TB = mat(0xb9bdc2, 0, 0.1, 0.22);
    function bord(x) { return courbe(K, 2, x); } function haut(x) { return courbe(K, 1, x); }
    coque(F, K, xs, PEINT, mat(0x7c1c1c, 0, 0, 0.5));
    // hublots
    q = F.marque(); [[6, 7], [-4, 5], [-14, 7]].forEach(function (h) { surface(F, function (x, t, o) { var y = mel(5.2, 6.9, t); o.x = x; o.y = y + (x - h[0]) * 0.02; var y0 = courbe(K, 3, x), y1 = haut(x), k = (y - y0) / (y1 - y0); o.z = mel(courbe(K, 4, x), bord(x), Math.pow(k, 0.75)) + 0.12; }, suite(h[0], h[0] + h[1], 3), [0, 1], [h[0], 0, 0], VITRE); }); F.double(q);
    // pont teck, liseré, plage arrière
    surface(F, function (x, v, o) { o.x = x + lisse(27.5, 39.5, x) * 2; o.z = v * (bord(x) - 0.3); o.y = haut(x) - 0.25; }, xs, [-1, 0, 1], [0, -50, 0], TECK, function (P, o, x, v) { uvCel('teck', ((x + 40) * 0.05) % 1, v * 0.5 + 0.5, o); });
    boite(F, -40.4, 1.6, 0, 4.4, 0.8, 20, TECK, 0.2);
    q = F.marque(); surface(F, function (x, a, o) { o.x = x + lisse(27.5, 39.5, x) * 2; o.y = haut(x) + sin(a) * 0.4; o.z = bord(x) - 0.2 + cos(a) * 0.45; }, xs, suite(-0.6, 3.6, 4), function (x) { return [x + lisse(27.5, 39.5, x) * 2, haut(x), bord(x) - 0.2]; }, BLANC);
    var rl = []; for (i = 0; i <= 7; i++) { var x = 2 + i * 5.2, xx = x + lisse(27.5, 39.5, x) * 2; rl.push([xx, haut(x) + 3.2, max(0, bord(x) - 0.7)]); if (i) tige(F, [xx, haut(x), max(0.02, bord(x) - 0.7)], [xx, haut(x) + 3.2, max(0.02, bord(x) - 0.7)], 0.12, 0.12, 4, CHROME); } tuyau(F, rl, 0.17, 4, CHROME); F.double(q);
    // salon puis passerelle : deux étages vitrés
    H = habitacle(F, { A: [21, 9.8], B: [12, 16], C: [-15, 16], D: [-17, 7.4], wT: 9.4, toit: 0.3, bowA: 5, bowD: 0.3, crown: 0.6, galbe: 0.2, matToit: TB, matMontant: TB, base: function (x, r) { r.y = haut(x) - 0.3; r.z = min(10.9, bord(x) - 2); }, montants: [[0, 0, TB], [15.4, 10.6, VITRE], [2, 2, TB], [0.6, 0.6, VITRE], [-13.4, -13.4, TB]] });
    boite(F, -12.6, 16.3, 0, 26, 0.7, 21.6, TB, 0.3); H = habitacle(F, { A: [10.4, 16.2], B: [4.4, 21.6], C: [-6, 21.6], D: [-8, 16.2], wT: 6.6, toit: 0.25, bowA: 3, bowD: 0.2, crown: 0.5, galbe: 0.1, matToit: TB, matMontant: TB, base: function (x, r) { r.y = 16.1; r.z = 7.8; }, montants: [[0, 0, TB], [7, 3.6, VITRE], [-5.4, -5, TB]] });
    boite(F, -3.2, 22.1, 0, 16.4, 0.5, 14.6, PEINT, 0.2);
    q = F.marque(); tuyau(F, [[-10.6, 16.6, 6], [-10.4, 22, 5.8]], 0.3, 5, CHROME); tuyau(F, [[-9, 16.6, 9.8], [-9, 19.4, 9.8], [-24.6, 19.4, 9.8], [-24.6, 19.4, 0]], 0.16, 4, CHROME); tuyau(F, [[-24.6, 7, 9], [-24.4, 16, 9.4]], 0.34, 6, BLANC); for (i = 0; i < 3; i++) tige(F, [-13 - i * 5, 16.6, 9.8], [-13 - i * 5, 19.4, 9.8], 0.12, 0.12, 4, CHROME);
    F.double(q);
    siege(F, -19, 16.6, 5, 4, 5, CREME); siege(F, -19, 16.6, -5, 4, 5, CREME); siege(F, -32, 6.4, 0, 4.4, 17, CREME); boite(F, -26, 8, 0, 4.6, 0.5, 7, TECK, 0.15); tige(F, [-26, 6.6, 0], [-26, 7.9, 0], 0.5, 0.5, 6, CHROME); boite(F, 26, 11.6, 0, 7, 0.9, 7, CREME, 0.35); boite(F, 23.2, 12.3, 0, 1.6, 1, 6.6, CREME, 0.35);
    // mât, radar, antennes
    q = F.marque(); tuyau(F, [[-5.6, 22.2, 3.6], [-7.6, 26.6, 2]], 0.42, 6, BLANC); F.double(q); boite(F, -7.6, 26.9, 0, 1.6, 0.7, 5.4, BLANC, 0.25); boite(F, -7.4, 28, 0, 1, 0.8, 6.6, LAQUE, 0.25); tige(F, [-7.4, 27, 0], [-7.4, 27.8, 0], 0.4, 0.4, 7, ACIER); oeuf(F, -3.4, 23.4, 3.6, 1.5, 1.5, 1.5, 6, 9, BLANC); tige(F, [-7.8, 27, 2.4], [-9.4, 35, 2.6], 0.13, 0.05, 4, NOIR); tige(F, [-7.6, 28.2, 0], [-7.6, 30.4, 0], 0.16, 0.16, 5, NOIR); boite(F, -7.6, 30.7, 0, 0.7, 0.8, 0.7, LUEUR, 0.2);
    // lampes de pont, nom
    for (i = 0; i < 4; i++) { boite(F, -16 + i * 7, 15.7, 10.3, 1.4, 0.3, 0.4, LUEUR, 0.05); boite(F, -16 + i * 7, 15.7, -10.3, 1.4, 0.3, 0.4, LUEUR, 0.05); }
    plaque(F, function (z, y, o) { o.x = -39.05; o.y = y; o.z = z; o.nx = -1; o.ny = 0; o.nz = 0; }, [[-7, 3.2], [7, 3.2], [7, 5.4], [-7, 5.4]], 2, 1, 0.1, PEINT, 'hors');
    return F;
  }

  /* ================= hélicoptère de police ================= */
  function monterHeli() {
    var F = new Forme(), MB = mat(0x101a3c, 0, 0.2, 0.25), K = [[-52, 9, 0.9, 0.8], [-46, 8, 1.5, 1.3], [-26, 3, 2.4, 2.2], [-15, -0.5, 6, 5.4], [-6, -1.6, 9.2, 8.6], [6, -2, 9.6, 9], [17, -3.4, 7.4, 7.2], [23, -5, 4, 4.4], [26, -5.8, 0.6, 0.8]], q, k, b;
    fuseau(F, K, [-52, -46, -36, -26, -20, -15, -10, -6, 0, 3], 0, 2 * PI, 16, MB, 2.3); fuseau(F, K, [3, 9, 14, 18, 21, 23.6, 25.2, 26], 2.15, 2 * PI - 2.15, 8, MB, 2.3); fuseau(F, K, [3, 4.2], -2.15, 2.15, 14, NOIR, 2.3); fuseau(F, K, [4.2, 9, 14, 18, 21, 23.6, 25.2, 26], -2.15, 2.15, 14, VITRE, 2.3);
    for (k = -2; k <= 2; k++) (function (a) { surface(F, function (x, v, o) { var c = cos(a + v * 0.035), s = sin(a + v * 0.035); o.x = x; o.y = courbe(K, 1, x) + (c < 0 ? -1 : 1) * Math.pow(abs(c), 0.87) * (courbe(K, 2, x) + 0.14); o.z = (s < 0 ? -1 : 1) * Math.pow(abs(s), 0.87) * (courbe(K, 3, x) + 0.14); }, [4.2, 9, 14, 18, 21, 23.6, 25.6], [-1, 1], [10, -3, 0], MB); })(k * 0.95);
    boite(F, -5, 9, 0, 16, 5.4, 7.6, MB, 1.6); boite(F, 1.6, 9.2, 0, 3, 2.6, 5, DESSOUS, 0.4); tige(F, [-4, 11, 0], [-4, 16.4, 0], 1.1, 0.8, 8, ACIER); boite(F, -4, 16.4, 0, 3.4, 1.4, 3.4, ACIER, 0.4); q = F.marque(); tige(F, [-12, 9.6, 2.4], [-15.4, 10, 3], 1.1, 1.2, 8, ACIER, DESSOUS);
    // patins, stabilisateurs
    tuyau(F, [[19, -15, 8.6], [15, -16.6, 8.6], [-13, -16.6, 8.6]], 0.6, 6, NOIR); tuyau(F, [[8, -9.6, 4.6], [8.4, -16.4, 8.6]], 0.5, 6, NOIR); tuyau(F, [[-6, -9, 4.6], [-6.4, -16.4, 8.6]], 0.5, 6, NOIR); boite(F, -42, 6.8, 5.6, 4.6, 0.6, 10, MB, 0.2); boite(F, -42, 7.2, 10.6, 5.6, 5, 0.5, MB, 0.15); boite(F, -6, -3.6, 8.9, 9, 0.9, 1, mat(0xd2a53a, 0, 0.3, 0.4), 0.2); F.double(q);
    surface(F, function (u, v, o) { o.x = -47 - u * 7 - v * 3; o.y = 9.4 + v * 10; o.z = 0.4; }, [0, 1], [0, 1], [-49, 12, -9], MB); surface(F, function (u, v, o) { o.x = -47 - u * 7 - v * 3; o.y = 9.4 + v * 10; o.z = -0.4; }, [0, 1], [0, 1], [-49, 12, 9], MB); boite(F, -52, 19.6, 0, 7, 0.9, 1, mat(0xd2a53a, 0, 0.3, 0.4), 0.2);
    // projecteur, gyrophares, nom
    tige(F, [16, -9.6, 0], [18.4, -12.4, 0], 2, 2.3, 10, ACIER, LUEUR); boite(F, -8, -11.2, 0, 2, 1.2, 2, GYR, 0.4); boite(F, -51, 20.6, 0, 1.4, 1.2, 1.2, GYB, 0.3);
    for (k = -1; k <= 1; k += 2) { b = F.p.length / 3; var xs = k > 0 ? [-15, 2] : [2, -15]; surface(F, function (x, t, o) { var y = mel(-2.6, 2, t), r = (y - courbe(K, 1, x)) / courbe(K, 2, x); o.x = x; o.y = y; o.z = k * (courbe(K, 3, x) * Math.pow(max(0, 1 - Math.pow(abs(r), 2.3)), 1 / 2.3) + 0.15); }, suite(xs[0], xs[1], 5), [0, 0.5, 1], [-6, 0, 0], MB, function (P, o, x, t) { uvCel('police', (x - xs[0]) / (xs[1] - xs[0]), t, o); }); }
    return F;
  }
  /* ================= engins du large (formes inventées) ================= */
  /* Aile : cordes c0 → c1 et milieux x0 → x1 de z0 à z1 ; y(k) = hauteur le long de l'envergure. */
  function aile(F, x0, x1, c0, c1, z0, z1, y, ep, M, n) {
    surface(F, function (k, a, o) { var c = mel(c0, c1, k), q = cos(a); o.x = mel(x0, x1, k) + q * c / 2; o.y = y(k) + sin(a) * ep * mel(1, 0.6, k) * (0.45 + 0.55 * Math.sqrt(max(0, (1 + q) / 2))) * (sin(a) < 0 ? 0.45 : 1); o.z = mel(z0, z1, k); }, suite(0, 1, n || 6), suite(0, 2 * PI, 12), function (k) { return [mel(x0, x1, k), y(k), mel(z0, z1, k)]; }, M);
    var S = [], i; for (i = 0; i < 12; i++) S.push(i / 12 * 2 * PI); var ce = F.s(x1, y(1), z1, 0, 0, z1 > z0 ? 1 : -1, VIDE[0], VIDE[1], M), p = null; for (i = 0; i <= 12; i++) { var a = S[i % 12], q = cos(a), id = F.s(x1 + q * c1 / 2, y(1) + sin(a) * ep * 0.6 * (0.45 + 0.55 * Math.sqrt(max(0, (1 + q) / 2))) * (sin(a) < 0 ? 0.45 : 1), z1, 0, 0, z1 > z0 ? 1 : -1, VIDE[0], VIDE[1], M); if (p != null) F.t(ce, p, id); p = id; }
  }
  function flotteur(F, z, x0, x1, y, r, M) { // coque à redan
    var K = [[x0, y + r * 0.7, 0.2, 0.3], [x0 + 5, y + r * 0.35, r * 0.62, r * 0.62], [(x0 + x1) / 2, y, r, r], [x1 - 7, y + r * 0.2, r * 0.92, r * 0.9], [x1 - 2, y + r * 0.7, r * 0.45, r * 0.45], [x1, y + r, 0.1, 0.1]], n = F.p.length / 3, i;
    fuseau(F, K, [x0, x0 + 2.5, x0 + 6, (x0 + x1) / 2 - 3, (x0 + x1) / 2 + 4, x1 - 7, x1 - 4, x1 - 1.6, x1], 0, 2 * PI, 12, M, 2.5); for (i = n; i < F.p.length / 3; i++) F.p[i * 3 + 2] += z;
  }
  function derive(F, P, M) { [0.35, -0.35].forEach(function (z) { var b = P.map(function (p) { return F.s(p[0], p[1], z, 0, 0, z, VIDE[0], VIDE[1], M); }); for (var i = 2; i < b.length; i++) F.t(b[0], b[i - 1], b[i]); }); for (var i = 0; i < P.length; i++) { var a = P[i], c = P[(i + 1) % P.length], nx = c[1] - a[1], ny = a[0] - c[0], q = F.p.length / 3; [[a, 0.35], [c, 0.35], [c, -0.35], [a, -0.35]].forEach(function (k) { F.s(k[0][0], k[0][1], k[1], nx, ny, 0, VIDE[0], VIDE[1], M); }); F.t(q, q + 1, q + 2); F.t(q, q + 2, q + 3); } }
  function monterLibellule() { // ULM à flotteurs : nacelle ouverte, aile de toile, moteur poussant, longue queue fine
    var F = new Forme(), q, TOILE = mat(0xc9c4b6, 0, 0, 0.7), yA = function (k) { return 29.5 + k * k * 4.4; };
    fuseau(F, [[-8, 9.4, 2.2, 2.8], [-2, 9, 3.2, 4], [8, 8.8, 3.4, 4], [15, 8.8, 2.4, 3], [19, 8.4, 0.1, 0.1]], [-8, -5, -2, 3, 8, 11, 15, 17.6, 19], 1.2, 2 * PI - 1.2, 12, PEINT, 2.4); fuseau(F, [[7, 8.8, 3.45, 4.05], [15, 8.8, 2.45, 3.05], [19, 8.4, 0.1, 0.1]], [7, 9, 12, 15, 17.6, 19], -1.25, 1.25, 8, PEINT, 2.4);
    boite(F, 1.2, 7.6, 0, 6.4, 1.6, 6, CUIR, 0.6); boite(F, -2.6, 11, 0, 1.6, 7.6, 6, CUIR, 0.6); boite(F, 9.4, 11.6, 0, 1, 3, 5.4, NOIR, 0.4); surface(F, function (u, v, o) { o.x = 10.4 - v * 2.6 - u * u * 1.2; o.y = 12 + v * 5.6; o.z = u * (3.9 - v * 1.1); }, suite(-1, 1, 6), [0, 0.5, 1], [2, 11, 0], VITRE);
    tuyau(F, [[-4, 10, 0], [-22, 17, 0], [-40, 20.4, 0]], 0.9, 8, PEINT); boite(F, -7, 22.6, 0, 8, 5.4, 5.4, ACIER, 1); boite(F, -6, 26, 0, 6, 1.6, 4, CHROME, 0.5); tige(F, [-11, 23, 0], [-13.6, 23, 0], 1.1, 0.8, 8, CHROME, true);
    derive(F, [[-31, 20.2], [-35.5, 31], [-41, 32], [-42.4, 21], [-39, 16.4]], PEINT);
    q = F.marque(); aile(F, 1, -1.4, 17, 11, 0, 43, yA, 1.5, PEINT, 8); aile(F, 1.2, 0, 17.4, 15, 14, 20, function (k) { return yA((14 + k * 6) / 43) + 0.12; }, 1.6, TOILE, 2); aile(F, -1.1, -1.4, 11.9, 11.2, 37, 43.2, function (k) { return yA((37 + k * 6.2) / 43) + 0.1; }, 1.55, TOILE, 2);
    aile(F, -38, -39, 9.4, 6, 0.3, 14.5, function () { return 20.6; }, 0.8, PEINT, 3); tuyau(F, [[3, 9.6, 4], [2.4, yA(0.5) - 0.8, 21]], 0.5, 6, CHROME); tuyau(F, [[-3, 9.6, 4], [-3.4, yA(0.5) - 0.8, 21]], 0.5, 6, CHROME); tuyau(F, [[5, 11, 3.6], [4.4, 29, 2.6]], 0.55, 6, CHROME); tuyau(F, [[-4, 11, 3], [-5, 29, 2.6]], 0.55, 6, CHROME);
    flotteur(F, 10.4, -21, 20, 2.6, 2.6, BLANC); tuyau(F, [[8, 7, 3], [8, 4, 9.8]], 0.55, 6, CHROME); tuyau(F, [[-5, 7, 2.6], [-6, 4, 9.8]], 0.55, 6, CHROME); boite(F, 1, 4.8, 10.4, 22, 0.5, 2, NOIR, 0.1); boite(F, -20.6, 4.6, 10.4, 2.4, 3.6, 0.5, PEINT, 0.1); boite(F, 43 * 0 - 1, yA(1), 43.3, 2, 0.8, 0.7, LUEUR, 0.2); F.double(q); return F;
  }
  function monterMartinet() { // hydravion rapide : ailes en croissant, queue fourchue, hélice au nez
    var F = new Forme(), q, K = [[-33, 15.4, 0.7, 0.7], [-24, 14.6, 2, 1.7], [-12, 13.4, 4, 3.4], [0, 12.8, 5.1, 4.4], [12, 12.8, 4.7, 4.4], [22, 13, 3.6, 3.6], [26.5, 13, 2.2, 2.2], [29.5, 13, 0.1, 0.1]], ya = function (k) { return 11.6 + sin(k * 2.2) * 4.4; }, CR = mat(0xd9d2c0, 0, 0.1, 0.25);
    fuseau(F, K, [-33, -29, -24, -18, -12, -6, 0, 6, 12, 17, 22], 0, 2 * PI, 16, PEINT, 2.2); fuseau(F, K, [22, 23, 24.4], 0, 2 * PI, 16, CR, 2.2); fuseau(F, K, [24.4, 26.5, 28.4, 29.5], 0, 2 * PI, 12, ALU, 2);
    fuseau(F, [[-11, 15.6, 0.2, 0.2], [-6, 16.6, 3.6, 2.7], [1, 17, 4.6, 3.1], [6, 16.4, 3.6, 2.8], [10.5, 15.6, 0.2, 0.2]], [-11, -8.6, -6, -2.5, 1, 4, 6, 8.6, 10.5], -1.75, 1.75, 12, VITRE, 2.1); fuseau(F, [[0.4, 17, 4.7, 3.2], [1.2, 17, 4.7, 3.2]], [0.4, 1.2], -1.7, 1.7, 12, PEINT, 2.1);
    boite(F, 3, 12.8, 0, 26, 1.1, 9.2, CR, 0.4); [[-1], [1]].forEach(function (s) { tuyau(F, [[18, 14.6, s[0] * 3.4], [13, 13.8, s[0] * 5.1], [9, 13.6, s[0] * 5.2]], 0.7, 7, CHROME); });
    q = F.marque(); surface(F, function (k, a, o) { var c = mel(17, 4.4, Math.pow(k, 1.3)), t = cos(a); o.x = 4 - 15 * k * k + t * c / 2; o.y = ya(k) + sin(a) * mel(1.5, 0.6, k) * (0.45 + 0.55 * Math.sqrt(max(0, (1 + t) / 2))) * (sin(a) < 0 ? 0.5 : 1); o.z = 2.5 + k * 36; }, suite(0, 1, 10), suite(0, 2 * PI, 12), function (k) { return [4 - 15 * k * k, ya(k), 2.5 + k * 36]; }, PEINT);
    surface(F, function (k, a, o) { var t = cos(a), e = 0.78 + k * 0.225, c = mel(17, 4.4, Math.pow(e, 1.3)) + 0.3; o.x = 4 - 15 * e * e + t * c / 2; o.y = ya(e) + sin(a) * mel(1.7, 0.8, e) * (0.45 + 0.55 * Math.sqrt(max(0, (1 + t) / 2))) * (sin(a) < 0 ? 0.5 : 1); o.z = 2.5 + e * 36 * (1 + k * 0.004); }, [0, 0.5, 1], suite(0, 2 * PI, 12), function (k) { var e = 0.78 + k * 0.22; return [4 - 15 * e * e, ya(e), 2.5 + e * 36]; }, CR);
    aile(F, -27, -37, 8, 3, 0.6, 14, function (k) { return 15.6 + k * 7; }, 0.7, PEINT, 5); aile(F, -34.6, -37.4, 4.6, 3.1, 10.4, 14.2, function (k) { return 20.8 + k * 1.9; }, 0.8, CR, 2);
    flotteur(F, 11.4, -20, 25, 2.9, 2.9, CR); boite(F, 2, 5.4, 11.4, 24, 0.5, 2, NOIR, 0.1); aile(F, 7, 7, 5, 4, 3.6, 10.8, function (k) { return 9.6 - k * 5; }, 1, PEINT, 2); aile(F, -7, -7, 5, 4, 3, 10.8, function (k) { return 9.8 - k * 5; }, 1, PEINT, 2); boite(F, -12.4, ya(1), 38.7, 2, 0.9, 0.7, LUEUR, 0.2); F.double(q); return F;
  }
  function monterVoile() { // parachute-aile rayé, suspentes ; le porteur est à l'origine
    var F = new Forme(), i, n = 11, Bl = mat(0xcfc9ba, 0, 0, 0.7), To = mat(0xffffff, 1, 0, 0.7);
    for (i = 0; i < n; i++) (function (a0, a1, M) { surface(F, function (a, b, o) { var t = cos(b), r = 41 + sin(b) * (sin(b) > 0 ? 3.2 : 0.8) * (0.5 + 0.5 * Math.sqrt((1 + t) / 2)) + sin((a - a0) / (a1 - a0) * PI) * 0.9; o.x = 1 + t * 11.5; o.y = 5 + cos(a) * r; o.z = sin(a) * r * 1.12; }, suite(a0, a1, 3), suite(0, 2 * PI, 10), function (a) { return [1, 5 + cos(a) * 41, sin(a) * 41 * 1.12]; }, M); })(-0.92 + 1.84 * i / n, -0.92 + 1.84 * (i + 1) / n, i % 2 ? Bl : To);
    for (i = 0; i <= n; i += i === 5 ? 1 : 2) { var a = -0.92 + 1.84 * i / n, y = 5 + cos(a) * 40.6, z = sin(a) * 40.6 * 1.12, s = i < n / 2 ? -1 : 1; tige(F, [9, y, z], [1, 9, s * 2.6], 0.13, 0.13, 3, NOIR); tige(F, [-7, y, z], [-1, 9, s * 2.6], 0.13, 0.13, 3, NOIR); } return F;
  }
  function monterPales() { var F = new Forme(), M = mat(0x1b1d22, 0, 0.1, 0.5), J = mat(0xc49a2c, 0, 0, 0.5), i; for (i = 0; i < 4; i++) { var a = i * PI / 2, c = cos(a), s = sin(a), F2 = new Forme(); boite(F2, 26, 0, 0, 42, 0.35, 2.6, M, 0.08); boite(F2, 48.5, 0, 0, 3, 0.36, 2.6, J, 0.08); boite(F2, 3, 0, 0, 5, 0.8, 1, ACIER, 0.1); var b = F.p.length / 3, k; for (k = 0; k < F2.p.length; k += 3) { F.p.push(F2.p[k] * c - F2.p[k + 2] * s, F2.p[k + 1], F2.p[k] * s + F2.p[k + 2] * c); F.n.push(F2.n[k] * c - F2.n[k + 2] * s, F2.n[k + 1], F2.n[k] * s + F2.n[k + 2] * c); } F.u = F.u.concat(F2.u); F.c = F.c.concat(F2.c); F.m = F.m.concat(F2.m); F2.i.forEach(function (j) { F.i.push(j + b); }); } return F; }

  /* ================= roues (rayon 1, largeur 1, face extérieure +Z) ================= */
  function monterRoue(style) {
    var F = new Forme(), N = 22, k, moto = style === 4, rj = moto ? 0.72 : style === 3 ? 0.6 : style === 2 ? 0.7 : 0.72;
    var pn = [[rj, 0.43], [rj + 0.05, 0.485], [0.86, 0.5], [0.965, 0.43], [1, 0.33], [1, -0.33], [0.94, -0.47], [rj, -0.48]];
    surface(F, function (a, t, o) { var i = min(6, Math.floor(t)), f = t - i, r = mel(pn[i][0], pn[i + 1][0], f), z = mel(pn[i][1], pn[i + 1][1], f); o.x = cos(a) * r; o.y = sin(a) * r; o.z = z; }, suite(0, 2 * PI, N), moto ? [0, 2, 3, 4, 5, 7] : [0, 1, 2, 3, 4, 5, 6], function (a, t) { return [cos(a) * 0.72, sin(a) * 0.72, 0]; }, GOMME);
    var Mj = style === 2 ? mat(0xb9bec4, 0, 0.65, 0.2) : style === 0 ? mat(0x6d727a, 0, 0.6, 0.3) : style === 4 ? LAQUE : style === 3 ? mat(0x9b9ea2, 0, 0.5, 0.45) : mat(0xa4a9b0, 0, 0.6, 0.28);
    function anneau(r0, z0, r1, z1, M, n) { surface(F, function (a, t, o) { var r = mel(r0, r1, t); o.x = cos(a) * r; o.y = sin(a) * r; o.z = mel(z0, z1, t); }, suite(0, 2 * PI, n || N), [0, 1], function (a) { return [cos(a) * (z0 === z1 ? r0 : 3), sin(a) * (z0 === z1 ? r0 : 3), z0 === z1 ? -5 : -0.6]; }, M); }
    anneau(rj + 0.01, 0.47, rj - 0.07, 0.44, style === 4 ? ALU : style === 0 ? CHROME : Mj); anneau(rj - 0.07, 0.44, rj - 0.09, -0.1, NOIR); anneau(0.02, -0.1, rj - 0.07, -0.1, moto ? DESSOUS : NOIR);
    if (moto) { anneau(rj + 0.01, -0.47, rj - 0.07, -0.44, ALU); anneau(0.02, -0.12, rj - 0.05, -0.12, DESSOUS); }
    if (!moto) surface(F, function (a, t, o) { var r = mel(0.02, 0.95, t); o.x = cos(a) * r; o.y = sin(a) * r; o.z = -0.47; }, suite(0, 2 * PI, 12), [0, 1], [0, 0, 5], DESSOUS); // dos de la roue
    anneau(0.2, 0.0, moto ? 0.5 : 0.52, 0.0, mat(0x7c8086, 0, 0.9, 0.35), 14); // disque de frein
    if (style === 3) { // jante tôle à trous
      anneau(0.02, 0.18, 0.34, 0.24, Mj, 14); anneau(0.34, 0.24, 0.55, 0.1, Mj, 14); for (k = 0; k < 8; k++) { var a3 = k / 8 * 2 * PI; tige(F, [cos(a3) * 0.44, sin(a3) * 0.44, 0.15], [cos(a3) * 0.44, sin(a3) * 0.44, 0.19], 0.065, 0.065, 6, DESSOUS, true); tige(F, [cos(a3 + 0.4) * 0.22, sin(a3 + 0.4) * 0.22, 0.2], [cos(a3 + 0.4) * 0.22, sin(a3 + 0.4) * 0.22, 0.27], 0.03, 0.025, 4, ACIER, true); } tige(F, [0, 0, 0.2], [0, 0, 0.4], 0.15, 0.12, 10, ACIER, true);
    } else {
      var nb = style === 0 ? 5 : style === 1 ? 7 : style === 2 ? 12 : 6, lb = style === 0 ? 0.13 : style === 2 ? 0.035 : style === 4 ? 0.07 : 0.085;
      for (k = 0; k < nb; k++) { // rayons
        var A = k / nb * 2 * PI, c = cos(A), s = sin(A), rr = rj - 0.05, P = [[0.1, lb * 0.75], [rr, lb * (style === 0 ? 1.25 : 1)]], z1 = 0.36, z0 = 0.4, id = [];
        /* rayon à dos bombé : deux pans inclinés, flancs jusqu'au voile */
        [1, -1].forEach(function (g2) { id = []; [[P[0][0], 0, z1 + 0.05], [P[1][0], 0, z0 + 0.03], [P[1][0], P[1][1], z0 - 0.03], [P[0][0], P[0][1], z1]].forEach(function (p) { id.push(F.s(c * p[0] - s * p[1] * g2, s * p[0] + c * p[1] * g2, p[2], -s * g2 * 0.55, c * g2 * 0.55, 1, VIDE[0], VIDE[1], Mj)); }); F.t(id[0], id[1], id[2]); F.t(id[0], id[2], id[3]); });
        [1, -1].forEach(function (g2) { var i2 = []; [[P[0][0], P[0][1], z1], [P[1][0], P[1][1], z0 - 0.03], [P[1][0], P[1][1] * 0.8, 0.1], [P[0][0], P[0][1] * 0.8, 0.1]].forEach(function (p) { i2.push(F.s(c * p[0] - s * p[1] * g2, s * p[0] + c * p[1] * g2, p[2], -s * g2, c * g2, 0.15, VIDE[0], VIDE[1], Mj)); }); F.t(i2[0], i2[1], i2[2]); F.t(i2[0], i2[2], i2[3]); });
      }
      if (!moto) for (k = 0; k < 5; k++) { var ae = (k + 0.5) / 5 * 2 * PI; tige(F, [cos(ae) * 0.155, sin(ae) * 0.155, 0.36], [cos(ae) * 0.155, sin(ae) * 0.155, 0.43], 0.03, 0.026, 4, ACIER, true); } // écrous
      tige(F, [0, 0, 0.1], [0, 0, moto ? 0.42 : 0.4], moto ? 0.17 : 0.215, moto ? 0.13 : 0.2, 12, style === 0 ? LAQUE : Mj, style === 0 && moto ? CHROME : true); if (!moto) tige(F, [0, 0, 0.38], [0, 0, 0.45], 0.1, 0.075, 10, style === 0 ? LAQUE : ALU, CHROME);
    }
    return F;
  }
  function monterRoueVelo() { // pneu fin, jante et rayons
    var F = new Forme(), i, J = mat(0xb4b9bf, 0, 0.9, 0.3); function an(r0, r1, z0, z1, M) { surface(F, function (a, t, o) { var r = mel(r0, r1, t); o.x = cos(a) * r; o.y = sin(a) * r; o.z = mel(z0, z1, t); }, suite(0, 2 * PI, 24), [0, 1], function (a) { return [cos(a) * (r0 === r1 ? 0 : r0), sin(a) * (r0 === r1 ? 0 : r0), r0 === r1 ? 0 : -3]; }, M); }
    an(1, 1, -0.3, 0.3, GOMME); an(1, 0.86, 0.3, 0.42, GOMME); an(1, 0.86, -0.3, -0.42, GOMME); an(0.87, 0.8, 0.3, 0.3, J); var q = F.marque(); an(0.87, 0.8, 0.3, 0.3, J); for (i = q[0]; i < F.p.length / 3; i++) { F.p[i * 3 + 2] = -0.3; F.n[i * 3 + 2] = -1; } for (i = q[1]; i < F.i.length; i += 3) { var t = F.i[i + 1]; F.i[i + 1] = F.i[i + 2]; F.i[i + 2] = t; }
    for (i = 0; i < 10; i++) { var a = i / 10 * 2 * PI; tige(F, [0, 0, i % 2 ? 0.2 : -0.2], [cos(a) * 0.82, sin(a) * 0.82, 0], 0.028, 0.028, 4, J); } tige(F, [0, 0, -0.5], [0, 0, 0.5], 0.13, 0.13, 8, J, true); return F;
  }
  function monterRoueLoin() { // vue de loin : pneu et disque de jante
    var F = new Forme(), J = mat(0x8b9097, 0, 0.5, 0.35); tige(F, [0, 0, -0.48], [0, 0, 0.44], 1, 1, 12, GOMME, GOMME); tige(F, [0, 0, 0.4], [0, 0, 0.47], 0.7, 0.66, 10, ALU, J); return F;
  }
  function monterAileron() { var F = new Forme(), q; surface(F, function (u, v, o) { var a = u * 2 * PI; o.x = cos(a) * 1.9 + v * v * 0.4; o.y = 3.1 + sin(a) * 0.26 - cos(a) * 0.25; o.z = v * 9.8; }, suite(0, 1, 6), suite(-1, 1, 6), function (u, v) { return [0, 3.1, v * 9.8]; }, PEINT); q = F.marque(); boite(F, 0.2, 1.4, 6, 1.7, 3.2, 0.4, LAQUE, 0.1); boite(F, 0.2, 3, 9.9, 3.8, 1.6, 0.28, LAQUE, 0.08); F.double(q); return F; }
  function monterJupes() { var F = new Forme(), q = F.marque(); boite(F, 0, 2.1, 11, 16.4, 1.1, 1, LAQUE, 0.25); boite(F, 0, 2.3, 11.4, 16, 0.3, 0.5, PEINT, 0.08); F.double(q); return F; }

  /* ================= matériau commun ================= */
  var texA = new THREE.CanvasTexture(cva); texA.premultiplyAlpha = true; texA.anisotropy = min(8, ctx.renderer.capabilities.getMaxAnisotropy()); texA.encoding = THREE.LinearEncoding;
  var RF = { uCielR: { value: new THREE.Color(0.5, 0.7, 1) }, uVilleR: { value: new THREE.Color(0.2, 0.2, 0.22) }, uRouteR: { value: new THREE.Color(0.06, 0.06, 0.06) }, uSoleil: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uSolC: { value: new THREE.Color(0, 0, 0) } };
  var materiau = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, envMapIntensity: 0.95 });
  var FIN = ctx.q.niveau >= 1 && !ctx.leger; if (FIN) materiau.defines.FIN = 1; // aspect détaillé : habitacle deviné, usure, sculpture des pneus
  materiau.onBeforeCompile = function (sh) {
    sh.uniforms.uAtlas = { value: texA }; for (var u in RF) sh.uniforms[u] = RF[u];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute vec4 aMat; attribute vec2 aUv; attribute vec4 iCol; attribute vec4 iFeu; attribute vec4 iEtat;\nvarying vec3 vColA; varying vec3 vMatA; varying vec2 vUvA; varying vec3 vPL; varying vec4 vTeint; varying vec3 vLampe; varying vec3 vEtat; varying vec4 vRL;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvColA=aCol; vMatA=aMat.xyz; vUvA=aUv; vPL=position; vRL=vec4(position-(cameraPosition-(modelMatrix*instanceMatrix[3]).xyz)*mat3(instanceMatrix), iFeu.x); vTeint=iCol; vEtat=vec3(iEtat.y,iEtat.z,normal.y);\nfloat f=aMat.w, lw=iEtat.w, cg=0.; vLampe=vec3(0.);\nif(abs(lw)>10.){ cg=sign(lw); lw-=cg*20.; cg*=position.z; }\nif(f>.5){ if(f<1.5) vLampe=vec3(1.,.93,.8)*iFeu.x; else if(f<2.5) vLampe=vec3(1.,.035,.03)*iFeu.y; else if(f<3.5) vLampe=cg>0.?vec3(3.4,1.15,.06):vec3(.9,.95,1.)*iFeu.z; else if(f<4.5) vLampe=vec3(1.,.02,.05)*iFeu.w; else if(f<5.5) vLampe=vec3(.04,.14,1.)*iEtat.x; else if(f<6.5) vLampe=vec3(1.,.38,.04)*(cg>0.?5.:lw); else vLampe=aCol*2.2*lw; }\nif(iCol.w>.01 && iEtat.z>=0.){ vec3 q=position*.3+iEtat.z*17.; float b=sin(q.x*1.3+q.y*1.9)*sin(q.z*1.5+q.x*.7+1.3)+.5*sin(q.x*3.1+q.z*2.3+q.y*2.7); transformed-=normal*max(0.,b)*(iCol.w>1.5?1.25:.85)*min(iCol.w,1.); transformed.y+=.35*min(iCol.w,1.)*sin(q.x*.9+q.z); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uAtlas; uniform vec3 uCielR, uVilleR, uRouteR; varying vec3 vColA; varying vec3 vMatA; varying vec2 vUvA; varying vec3 vPL; varying vec4 vTeint; varying vec3 vLampe; varying vec3 vEtat; varying vec4 vRL; uniform vec3 uSoleil, uSolC; vec4 txA; vec3 txC; float usure; float salete; float bruitV(vec3 p){ return sin(p.x*2.1+sin(p.y*1.7+p.z))*sin(p.y*2.3+sin(p.z*1.9+p.x*1.1))*sin(p.z*2.7+sin(p.x*1.3)); }\n#ifdef FIN\n/* habitacle deviné derrière la vitre : on suit le regard jusqu\'aux sièges, au volant, au conducteur ou à la vitre d\'en face */\nvec3 dedans(){ vec3 d=normalize(vRL.xyz), p=vPL; float xs=vColA.x, xr=vColA.y, yb=vColA.z, bon=1e3, t; vec3 c=vec3(.03,.027,.024), q;\n float dz=abs(d.z)<.001?.001:d.z; t=((dz>0.?7.4:-7.4)-p.z)/dz; if(t>0.){ q=p+d*t; bon=t; float f=smoothstep(yb,yb+.5,q.y)*(1.-smoothstep(yb+3.4,yb+4.2,q.y))*smoothstep(xr-1.5,xr,q.x)*(1.-smoothstep(xs+7.,xs+10.,q.x))*step(.35,abs(q.x-xs+1.6)); c=mix(q.y>yb+2.?vec3(.12,.105,.085):vec3(.05,.04,.034), min(mix(uVilleR*1.1,uCielR*.34,smoothstep(yb+1.2,yb+4.4,q.y)),vec3(.34)), f*.75); }\n float dx=abs(d.x)<.001?.001:d.x;\n t=(xr-p.x)/dx; if(t>0.&&t<bon){ q=p+d*t; if(abs(q.z)<7.&&q.y<yb+1.3-.4*abs(sin(q.z*.45))){ bon=t; c=vec3(.15,.1,.07)*(.5+.5*smoothstep(yb-3.,yb+1.,q.y)); } }\n t=(xs-p.x)/dx; if(t>0.&&t<bon){ q=p+d*t; float z=abs(abs(q.z)-3.6), h=yb+1.5-.5*pow(z/2.6,4.); if((z<2.6&&q.y<h)||(z<1.15&&q.y<yb+3.&&q.y>yb+1.85)||(z<.8&&abs(z-.55)<.1&&q.y<yb+2.)){ bon=t; c=vec3(.17,.115,.08)*(.45+.55*smoothstep(yb-3.,yb+1.5,q.y))*(.85+.15*smoothstep(.05,.2,abs(z-1.5))); } }\n if(vRL.w>.3){ t=(xs+1.5-p.x)/dx; if(t>0.&&t<bon){ q=p+d*t; vec2 e=vec2(q.z+3.6,q.y-yb); float te=length((e-vec2(0.,2.75))*vec2(1.15,.9)), co=e.y<1.5?abs(e.x)/(2.3-.5*max(0.,e.y+.2)):9.; if(te<1.){ bon=t; c=mix(vec3(.2,.115,.07),vec3(.03,.022,.018),step(.35,e.y-2.85+.25*sin(e.x*3.))); } else if(co<1.||(abs(e.x)<.5&&e.y<2.&&e.y>1.2)){ bon=t; c=.5*vec3(.12+.2*fract(vEtat.y*5.3),.12+.15*fract(vEtat.y*9.1),.13+.18*fract(vEtat.y*3.7)); } } }\n t=(xs+5.4-p.x)/dx; if(t>0.&&t<bon){ q=p+d*t; float r=length(vec2(q.z+3.6,(q.y-yb-.1)*1.1)); if(abs(r-1.55)<.16||(r<1.5&&abs(q.y-yb-.1)<.16)){ bon=t; c=vec3(.012); } }\n if(d.y<-.001){ t=(yb-.25-p.y)/d.y; if(t>0.&&t<bon){ q=p+d*t; if(q.x>xs+5.6||q.x<xr-1.2) c=vec3(.045,.036,.03)*(.8+.4*smoothstep(-.2,.2,sin(q.z*1.1))); } }\n return c*vec3(.3,.34,.35); }\n#endif')
      .replace('#include <color_fragment>', 'txA=texture2D(uAtlas,vUvA); txC=pow(txA.rgb/max(txA.a,.004),vec3(2.2)); float pm=max(vMatA.x,0.); usure=0.; salete=0.; bool vitre=vMatA.x<-.5, cabine=vitre&&vMatA.y<.05;\nvec3 base=vColA*mix(vec3(1.),vTeint.rgb,pm); if(cabine) base=vec3(.03,.038,.044);\n#ifdef FIN\n\n#ifndef VITRAGE\nif(cabine&&vEtat.y>=0.) base=dedans();\n#endif\n float loin=length(vViewPosition);\nif(pm>.9&&vEtat.y>=0.&&vTeint.w<1.5){ float g=vEtat.y, haut=smoothstep(.55,.95,vEtat.z)*smoothstep(6.,8.,vPL.y); base*=vec3(1.+.07*(fract(g*7.3)-.5),1.,1.-.07*(fract(g*7.3)-.5))*(.92+.16*fract(g*5.1)); float f=haut*fract(g*13.7)*(.6+.4*bruitV(vPL*.23+g*7.)); base=mix(base,mix(vec3(dot(base,vec3(.3,.55,.15))),base,.55)*1.16+.012,f*.6); salete=f*.1; }\n#endif\nif(vEtat.x>.5 && pm>.9){ float zz=abs(vPL.z); base=mix(base,vec3(.8),smoothstep(1.,1.15,zz)*(1.-smoothstep(3.3,3.45,zz))); }\nbase=mix(base,txC,txA.a); if(vEtat.y>=0.&&!vitre) base*=mix(.55,1.,smoothstep(1.5,7.,vPL.y));\n#ifdef FIN\nif(vEtat.y>=0.&&vMatA.x>-.1&&vTeint.w<1.5){ float g=vEtat.y, n=bruitV(vec3(vPL.x*.5,vPL.y*.9,vPL.z*.5)+g*11.), cote=1.-abs(vEtat.z), k=(1.-smoothstep(1.8,6.4,vPL.y+n*1.6))*(.22+.4*fract(g*3.7))+.02*step(.5,vEtat.z); k+=.1*cote*pm*smoothstep(.35,.9,bruitV(vec3(vPL.x*2.1,vPL.y*.12,vPL.z*2.1)+g*5.))*fract(g*8.9); base=mix(base,vec3(.17,.135,.1),k); salete=max(salete,k); if(pm>.9&&loin<150.){ float e=bruitV(vPL*vec3(3.7,4.9,3.7)+g*31.)*bruitV(vPL*vec3(6.1,5.3,6.7)+2.); base=mix(base,vec3(.09,.06,.045),smoothstep(.6,.66,e)*(1.-smoothstep(80.,150.,loin))*(1.-smoothstep(4.,7.5,vPL.y))*fract(g*4.3)); } }\nif(vEtat.y<-.5&&vMatA.x<.5){ float r=length(vPL.xy), an=atan(vPL.y,vPL.x), z=vPL.z, pres=1.-smoothstep(90.,240.,loin); if(vMatA.z>.9&&r>.55){ float roul=smoothstep(.965,.985,r); vec3 go=vec3(.03,.0285,.027); go=mix(go*(1.+.35*smoothstep(.02,0.,abs(r-.9))-.4*smoothstep(.02,0.,abs(r-.8))+.55*pres*smoothstep(.02,.0,abs(r-.85)-.018)*step(.15,sin(an*70.)*sin(an*9.))), mix(go,go*(.3+.9*smoothstep(.02,.05,abs(abs(z)-.17))*smoothstep(-.5,-.1,sin(an*52.+abs(z)*16.))),pres),roul); base=mix(go,vec3(.13,.105,.08),.16+.14*bruitV(vec3(an*3.,r*9.,z*4.))); } else base=mix(base*.45,base,smoothstep(.16,.5,r)); }\n#endif\nif(vTeint.w>.01){ float k=min(vTeint.w,1.), n=bruitV(vPL*.2+vEtat.y*9.)*.6+bruitV(vPL*.55+4.)*.3+bruitV(vec3(vPL.x*.6,vPL.yz*4.))*.25+bruitV(vPL*3.7)*.12+.3; usure=smoothstep(.45-k*.2,1.15-k*.35,n)*(.35+.4*k); base=mix(base,vec3(.05,.042,.036),usure)*(1.-.38*k);\n if(vMatA.x<-.5){ vec4 fz=texture2D(uAtlas,vec2((1536.+fract((vPL.x+vPL.z)*.045)*258.)/2048.,1.-(1780.+fract(vPL.y*.045+vPL.x*.013+vEtat.y)*258.)/2048.)); usure=0.; base=mix(base,vec3(.6),fz.a*step(.3,k)); }\n if(vTeint.w>1.5){ base=mix(vec3(.012,.011,.011),vec3(.07,.045,.032),smoothstep(.2,.8,n)); usure=1.; } }\ndiffuseColor.rgb=base;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(vMatA.z,.42,txA.a*step(.0,vMatA.x)),.85,max(usure,min(.9,salete*1.3))); roughnessFactor=max(roughnessFactor,.34*smoothstep(160.,700.,length(vViewPosition))); // au loin, pas de scintillement')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMatA.y*(1.-txA.a*.85)*(1.-usure)*(1.-salete);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef FIN\nif(vMatA.x>.9&&vEtat.y>=0.) normal=normalize(normal+.011*vec3(bruitV(vPL*.42+vEtat.y*3.),bruitV(vPL.yzx*.42+5.),bruitV(vPL.zxy*.42+9.))); // tôle légèrement ondulée\n#endif\nif(vTeint.w>.01 && vEtat.y>=0.){ vec3 q=vPL*.4+vEtat.y*5.; normal=normalize(normal+vec3(bruitV(q),bruitV(q.yzx+3.),bruitV(q.zxy+7.))*(vMatA.x<-.5?.12:.6)*min(vTeint.w,1.)); }')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ vec3 vd=normalize(vViewPosition), rf=inverseTransformDirection(reflect(-vd,normal),viewMatrix); float fr=pow(1.-saturate(dot(vd,normal)),4.), az=atan(rf.z,rf.x), hb=.1+.045*sin(az*5.+1.)+.04*sin(az*11.3)+.02*sin(az*23.), fl=.02+.3*roughnessFactor, chr=step(.9,vMatA.y)*step(vMatA.z,.2); vec3 re=mix(uVilleR*(.75+.25*sin(az*17.)), mix(uCielR*1.3,uCielR*.6,smoothstep(0.,.75,rf.y)), smoothstep(hb-fl,hb+fl,rf.y)); re=mix(uRouteR*(1.+.6*chr),re,smoothstep(-.02-fl,.02,rf.y)); float kk=cabine?.11+.8*fr:vitre?.17+.75*fr:chr>.5?.42+.4*fr:vMatA.x>.5?.125+.7*fr:vMatA.z<.2?.12+.4*fr:0.; reflectedLight.indirectSpecular+=re*kk*(1.-usure)*(1.-salete)*(1.-.8*txA.a*step(-.5,vMatA.x)); if(vMatA.x>.5||vitre){ float so=max(dot(rf,uSoleil),0.), di=smoothstep(120.,500.,length(vViewPosition)); reflectedLight.indirectSpecular+=uSolC*(pow(so,mix(260.,40.,di))*mix(2.6,.6,di)+pow(so,14.)*.11)*(1.-usure)*(1.-salete)*(1.-.7*txA.a); } }')
      .replace('#include <emissivemap_fragment>', 'if(vTeint.w<1.5) totalEmissiveRadiance+=vLampe*mix(1.,dot(txC,vec3(.33)),txA.a);')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#ifdef VITRAGE\ngl_FragColor.a=clamp(.82+.17*pow(1.-saturate(abs(dot(normalize(vViewPosition),normal))),3.)+usure,0.,1.);\n#endif');
  };
  /* Vitres des voitures proches : mêmes matières, mais on voit à travers. La couleur sort déjà atténuée : les reflets restent entiers. */
  var vitrage = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, envMapIntensity: 0.95, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  if (FIN) vitrage.defines.FIN = 1; vitrage.defines.VITRAGE = 1; vitrage.onBeforeCompile = materiau.onBeforeCompile; vitrage.customProgramCacheKey = function () { return 'vitrage'; };
  /* Env. de secours tant que la partie « ciel » n'en fournit pas. */
  var envSecours = null;
  function reflets() {
    if (scene.environment) { if (materiau.envMap) { materiau.envMap = vitrage.envMap = null; materiau.needsUpdate = vitrage.needsUpdate = true; } return; }
    var e = ctx.env; if (!e) { if (!envSecours) { var c = document.createElement('canvas'); c.width = 256; c.height = 128; var k = c.getContext('2d'), d = k.createLinearGradient(0, 0, 0, 128); d.addColorStop(0, '#4d86c4'); d.addColorStop(0.42, '#b8d3e6'); d.addColorStop(0.495, '#f3e9d6'); d.addColorStop(0.505, '#4a4845'); d.addColorStop(1, '#2b2a2a'); k.fillStyle = d; k.fillRect(0, 0, 256, 128); for (var i = 0; i < 26; i++) { k.fillStyle = i % 2 ? '#5c6672' : '#7d8692'; var h = 6 + (i * 37 % 17); k.fillRect(i * 10, 64 - h, 8, h); } var t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding; var pm = new THREE.PMREMGenerator(ctx.renderer); envSecours = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose(); } e = envSecours; }
    if (materiau.envMap !== e) { var neuf = !materiau.envMap; materiau.envMap = vitrage.envMap = e; if (neuf) materiau.needsUpdate = vitrage.needsUpdate = true; }
  }

  /* ================= lots d'instances ================= */
  var lots = [];
  function Lot(geo, cap, ombre, autre) {
    var G = geo; this.cap = cap; this.n = 0;
    this.iCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.iFeu = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.iEtat = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    G.setAttribute('iCol', this.iCol); G.setAttribute('iFeu', this.iFeu); G.setAttribute('iEtat', this.iEtat);
    this.mesh = new THREE.InstancedMesh(G, autre || materiau, cap); if (autre) this.mesh.renderOrder = 3; this.m = this.mesh.instanceMatrix; [this.iCol, this.iFeu, this.iEtat, this.m].forEach(function (a) { a.setUsage(THREE.DynamicDrawUsage); });
    this.mesh.frustumCulled = false; this.mesh.castShadow = ombre !== false; this.mesh.receiveShadow = true; this.mesh.visible = false; scene.add(this.mesh); lots.push(this);
  }
  /* Version de loin d'un modèle, faite toute seule : les sommets d'une même case de « pas » unités sont soudés, les triangles écrasés disparaissent.
   * Normales, couleurs et matières restent celles du modèle ; aucun trou. Construite au premier besoin. */
  function alleger(g, pas) { // pas petit : le galbe reste propre à moyenne distance
    var P = g.attributes.position.array, I = g.index.array, N = P.length / 3, K = new Map(), rep = new Int32Array(N), Q = new Float32Array(P.length), J = [], i, a, b, c, k, r;
    for (i = 0; i < N; i++) { k = (Math.round(P[i * 3] / pas) + 512) * 1048576 + (Math.round(P[i * 3 + 1] / pas) + 512) * 1024 + Math.round(P[i * 3 + 2] / pas) + 512; r = K.get(k); if (r === undefined) K.set(k, r = i); rep[i] = r; Q[i * 3] = P[r * 3]; Q[i * 3 + 1] = P[r * 3 + 1]; Q[i * 3 + 2] = P[r * 3 + 2]; }
    for (i = 0; i < I.length; i += 3) { a = rep[I[i]]; b = rep[I[i + 1]]; c = rep[I[i + 2]]; if (a !== b && b !== c && a !== c) J.push(I[i], I[i + 1], I[i + 2]); }
    var h = new THREE.BufferGeometry(); for (k in g.attributes) if (!/^i(Col|Feu|Etat)$/.test(k)) h.setAttribute(k, g.attributes[k]); h.setAttribute('position', new THREE.BufferAttribute(Q, 3)); h.setIndex(new THREE.BufferAttribute(N > 65535 ? new Uint32Array(J) : new Uint16Array(J), 1)); return h;
  }
  Lot.prototype.deLoin = function () { return this.loin || (this.loin = new Lot(alleger(this.mesh.geometry, 0.9), this.cap)); };
  Lot.prototype.fin = function () { var n = this.n; this.mesh.count = n; this.mesh.visible = n > 0; if (n) { this.m.updateRange.count = n * 16; this.m.needsUpdate = true; this.iCol.updateRange.count = this.iFeu.updateRange.count = this.iEtat.updateRange.count = n * 4; this.iCol.needsUpdate = this.iFeu.needsUpdate = this.iEtat.needsUpdate = true; } this.n = 0; };

  yield; peindreCellules(); yield; peindreHabillages(); yield;
  /* Époques (GTC3D.epoques, voir epoque-80.js) : chacune ajoute ses modèles et choisit lequel montrer pour une voiture. Aucune déclarée : rien ne change. */
  var EPOQUES = GTC3D.epoques || {}, JANTES = {}, ep; function epoque() { var r = V.region(); return EPOQUES[r.epoque.style] || null; }
  var ENTIERS = {}, O = { g: g, looks: LOOKS, fiches: FICHES, jantes: JANTES, cellules: CEL, dessinCel: dessinCel, uvCel: uvCel, pave: pave, rond: rond, mat: mat, Forme: Forme, surface: surface, suite: suite, boite: boite, tige: tige, tuyau: tuyau, oeuf: oeuf, plaque: plaque, disque: disque, retro: retro, rainure: rainure, echap: echap, essuie: essuie, poignee: poignee, gauche: gauche,
    M: { PEINT: PEINT, PEINT2: PEINT2, NOIR: NOIR, LAQUE: LAQUE, GOMME: GOMME, CHROME: CHROME, ALU: ALU, ACIER: ACIER, NOIRMAT: NOMS.NOIRMAT, VITRE: VITRE, DESSOUS: DESSOUS, IVOIRE: IVOIRE, PHARE: PHARE, FEU: FEU, RECUL: RECUL, ORANGE: ORANGE, PEINT: PEINT, DESSOUS: DESSOUS }, fuseau: fuseau, pareBuffle: pareBuffle, entiers: ENTIERS, pieces: MOBILES };
  if (GTC3D.modeles) { GTC3D.modeles.ajouter(O); yield; }
  for (ep in EPOQUES) if (EPOQUES[ep].vehicules) { EPOQUES[ep].vehicules(O); yield; }
  for (type in FICHES) FICHES[type].lisse = true;
  var FORMES = {}, LOTS = {}, CAPOTS = {}, type;
  function deLoinGeo(F) { return F.dedans == null || F.ouvert ? F.geo() : F.geoI(F.i.slice(0, F.dedans)); }
  /* Versions proches : tôle avec habitacle d'un côté, vitres transparentes de l'autre ; bâties au premier besoin. */
  var PROCHES = {};
  function proche(cle, F, cap) { var p = PROCHES[cle]; if (!p) { var d = F.parts(); p = PROCHES[cle] = { tole: new Lot(F.geoI(d.tole), cap), verre: new Lot(F.geoI(d.verre), cap, false, vitrage) }; } return p; }
  for (type in CARS) { var F0 = ENTIERS[type] || (type === 'moto' ? monterMoto() : type === 'bateau' ? monterBateau() : type === 'libellule' ? monterLibellule() : type === 'martinet' ? monterMartinet() : type === 'yacht' ? monterYacht() : FICHES[type] ? monterVoiture(type) : null); if (F0) { FORMES[type] = F0; LOTS[type] = new Lot(deLoinGeo(F0), type === 'yacht' ? 8 : 48); LOTS[type].F = F0; } yield; }
  var ROUES = [0, 1, 2, 3, 4].map(function (s) { return new Lot(monterRoue(s).geo(), s === 4 ? 48 : 140, s === 4); }), RVELO = new Lot(monterRoueVelo().geo(), 24), CHAUFFEUR = new Lot(monterChauffeur().geo(), 24, false), RLOIN = new Lot(monterRoueLoin().geo(), 260, false);
  for (ep in JANTES) ROUES[ep] = new Lot(JANTES[ep]().geo(), 140, false); // comme les autres roues : leur ombre se confond avec celle de la caisse
  yield;
  var LAIL = new Lot(monterAileron().geo(), 16), LJUP = new Lot(monterJupes().geo(), 16), LHEL = new Lot(monterHeli().geo(), 1), LPAL = new Lot(monterPales().geo(), 16), LTOI = typeof BetonLarge === 'undefined' ? null : new Lot(monterVoile().geo(), 10);
  /* caisse lointaine : proportions d'une berline de 44 × 21, étirée à la taille de chaque modèle */
  function monterCaisse() {
    var F = new Forme(), q; boite(F, 0, 5.6, 0, 43.4, 5.6, 20.4, PEINT, 1.5); boite(F, 0, 2.6, 0, 41, 1.8, 19.6, NOIR, 0.4);
    [[-14.6, 8.2, 13.4, 8.2, 6.4, 12.7, -9.6, 12.7]].forEach(function (p) { var k, b, z0 = 9.2, z1 = 7.4, c = [[p[0], p[1], z0], [p[2], p[3], z0], [p[4], p[5], z1], [p[6], p[7], z1]]; [1, -1].forEach(function (s) { b = F.p.length / 3; c.forEach(function (v) { F.s(v[0], v[1], v[2] * s, 0, 0.35, s, VIDE[0], VIDE[1], VITRE); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3); }); [[1, 2, 1], [0, 3, -1]].forEach(function (a) { b = F.p.length / 3; [[a[0], 1], [a[1], 1], [a[1], -1], [a[0], -1]].forEach(function (v) { F.s(c[v[0]][0], c[v[0]][1], c[v[0]][2] * v[1], a[2], 0.8, 0, VIDE[0], VIDE[1], VITRE); }); F.t(b, b + 1, b + 2); F.t(b, b + 2, b + 3); }); });
    boite(F, -1.6, 12.8, 0, 16.6, 0.7, 15.2, PEINT, 0.25); q = F.marque(); boite(F, 21.5, 6.2, 7.4, 0.6, 1.5, 4, PHARE, 0); boite(F, -21.5, 6.6, 7.6, 0.6, 1.5, 4, FEU, 0); boite(F, 21.3, 4.6, 8.4, 0.6, 0.9, 2.4, ORANGE, 0); boite(F, -21.4, 5.2, 8.2, 0.6, 0.9, 2.4, RECUL, 0); F.double(q); return F;
  }
  var LCAISSE = new Lot(monterCaisse().geo(), 48, false), LOINTAIN = { citadine: 1, berline: 1, muscle: 1, sport: 1, luxe: 1, police: 1, gang: 1 };
  texA.needsUpdate = true;
  /* habillages et pièces mobiles : construits au premier besoin, aucun appel de dessin quand ils sont absents */
  var LLOOK = {}, PIECES = {};
  function lotLook(look, type) { var k = LOOKS[look]; if (!k || k.base !== type) return null; var L = LLOOK[look]; if (!L) { var F = type === 'moto' ? monterMoto('pizza') : type === 'bateau' ? monterBateau('mamies') : monterVoiture(type, look); L = LLOOK[look] = new Lot(deLoinGeo(F), k.cap || 4); L.F = F; } return L; }
  function lotPiece(n) { var k = MOBILES[n]; return PIECES[n] || (PIECES[n] = new Lot(k.monter().geo(), k.cap, k.ombre, k.mat && k.mat())); }
  var HAUTS = { camion: 0, van: -2.2, swat: -1.4 };
  function planche() { // tableau de bord des cabines hautes, sans capot visible
    var F = new Forme(), q; surface(F, function (u, v, o) { o.x = 17.5 - u * 5; o.y = 10.4 - u * u * 2.6 - v * v * 0.5; o.z = v * 13.5; }, suite(0, 1, 4), suite(-1, 1, 8), [14, 0, 0], NOIR); boite(F, 14.4, 10.6, -5.2, 2.4, 1.5, 6.4, LAQUE, 0.5); boite(F, 13.15, 10.6, -5.2, 0.1, 0.9, 5, LUEUR, 0);
    surface(F, function (a, b, w) { var ra = 3.1 + cos(b) * 0.24; w.y = 9.4 + cos(a) * ra * 0.8; w.x = 12 + cos(a) * ra * 0.6 + sin(b) * 0.24; w.z = -5.2 + sin(a) * ra; }, suite(-1.7, 1.7, 14), suite(0, 2 * PI, 5), function (a) { return [12 + cos(a) * 1.86, 9.4 + cos(a) * 2.48, -5.2 + sin(a) * 3.1]; }, GOMME);
    q = F.marque(); boite(F, 18.6, 18, 13.6, 1, 16, 1, NOIR, 0.2); F.double(q); return new Lot(F.geo(), 1, false);
  }
  var CAPLOOK = {};
  function lotCapot(type, look, s) {
    if (look && s && s.habiter) { var lx = s.habiter.A[0] - 1.6; return CAPLOOK[look] || (CAPLOOK[look] = new Lot(monterVoiture(type, look).geo(function (x) { return x > lx; }), 1, false)); }
    if (HAUTS[type] != null) return CAPOTS.haut || (CAPOTS.haut = planche());
    // vue intérieure : seulement ce qui est devant le pare-brise
    if (!CAPOTS[type]) { var lim = type === 'moto' ? 4 : !FICHES[type] ? 2 : (FICHES[type] && FICHES[type].habiter ? FICHES[type].habiter.A[0] - 1.6 : 8); CAPOTS[type] = new Lot(FORMES[type].geo(function (x) { return x > lim; }), 1, false); } return CAPOTS[type];
  }

  /* ================= halos, faisceaux, ombres de contact ================= */
  var cvf = document.createElement('canvas'); cvf.width = 1024; cvf.height = 512; g = cvf.getContext('2d');
  function dessinFx(i, fn) { g.save(); g.translate((i % 4) * 256, Math.floor(i / 4) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); fn(); g.restore(); }
  function image(i, f) { var I = g.createImageData(256, 256), d = I.data; for (var y = 0; y < 256; y++) for (var x = 0; x < 256; x++) { var v = borne(f((x + 0.5) / 256, 1 - (y + 0.5) / 256), 0, 1), k = (y * 256 + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = v * 255; } g.putImageData(I, (i % 4) * 256, Math.floor(i / 4) * 256); }
  var HALO = 0, FLAQUE = 1, FAISC = 2, FLAMME = 3, OMBRE = 4, SILLAGE = 5, ROTOR = 6, ETOILE = 7;
  image(HALO, function (u, v) { var r = hypot(u - 0.5, v - 0.5) * 2; return Math.pow(max(0, 1 - r), 2.1); });
  image(FLAQUE, function (u, v) { // deux lobes de phare qui s'élargissent
    var s = 0, k; for (k = -1; k <= 1; k += 2) { var c = 0.5 + k * (0.1 + u * 0.09), w = 0.05 + u * 0.21, d = (v - c) / w; s += Math.exp(-d * d) * lisse(0, 0.12, u) * Math.pow(max(0, 1 - u), 1.25) * 1.05; } return s * lisse(0, 0.06, v) * lisse(1, 0.94, v); });
  image(FAISC, function (u, v) { var w = 0.06 + u * 0.42, d = abs(v - 0.5) / w; return max(0, 1 - d) * Math.pow(1 - u, 1.7) * lisse(0, 0.02, u) * 0.9; });
  image(FLAMME, function (u, v) { var w = (0.34 * Math.pow(1 - u, 0.7)) * lisse(-0.05, 0.12, u) + 0.001, d = abs(v - 0.5) / w; return Math.pow(max(0, 1 - d), 1.2) * Math.pow(1 - u, 0.8) * 1.5; });
  image(OMBRE, function (u, v) { var x = abs(u - 0.5) * 2, y = abs(v - 0.5) * 2; return lisse(1, 0.62, x) * lisse(1, 0.5, y); });
  image(SILLAGE, function (u, v) { var y = abs(v - 0.5) * 2, b = 0.12 + (1 - u) * 0.8, d = (y - b) / 0.1, n = 0.6 + 0.4 * sin(u * 60 + v * 23) * sin(v * 71 + u * 31); return (Math.exp(-d * d) * 0.85 + (y < b ? 0.42 * Math.pow(u, 1.4) * n : 0) * 1.2) * lisse(0, 0.3, u) * lisse(1, 0.9, u) * n * 1.3; });
  image(ROTOR, function (u, v) { var r = hypot(u - 0.5, v - 0.5) * 2; return r > 1 ? 0 : (0.45 + 0.25 * lisse(0.6, 0.98, r)) * lisse(1, 0.97, r) * lisse(0.05, 0.2, r); });
  image(ETOILE, function (u, v) { var x = (u - 0.5) * 2, y = (v - 0.5) * 2, r = hypot(x, y); return max(0, 1 - r) * (Math.pow(max(0, 1 - abs(y) * 9), 2) * 0.7 + Math.pow(max(0, 1 - r * 2.6), 2) * 1.2 + Math.pow(max(0, 1 - r), 3) * 0.5); });
  var texF = new THREE.CanvasTexture(cvf); texF.encoding = THREE.LinearEncoding;
  function Fx(cap, additif, ordre) {
    var G = new THREE.PlaneBufferGeometry(1, 1), me = this; this.cap = cap; this.n = 0; this.c = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.k = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); G.setAttribute('iC', this.c); G.setAttribute('iK', this.k);
    this.u = { uT: { value: texF }, uBrume: { value: 0.0004 } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: 'attribute vec4 iC; attribute float iK; uniform float uBrume; varying vec2 vU; varying vec4 vC; void main(){ vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; vC=iC; vC.a*=exp(p.z*uBrume); vU=vec2((mod(iK,4.)+.002+uv.x*.996)*.25, (1.-floor(iK/4.)+.002+uv.y*.996)*.5); }',
      fragmentShader: 'uniform sampler2D uT; varying vec2 vU; varying vec4 vC; void main(){ float a=texture2D(uT,vU).a*vC.a; if(a<.003) discard; gl_FragColor=vec4(vC.rgb,a); }' });
    this.mesh = new THREE.InstancedMesh(G, this.mat, cap); this.m = this.mesh.instanceMatrix; [this.c, this.k, this.m].forEach(function (a) { a.setUsage(THREE.DynamicDrawUsage); }); this.mesh.frustumCulled = false; this.mesh.renderOrder = ordre; this.mesh.visible = false; scene.add(me.mesh);
  }
  Fx.prototype.fin = function () { var n = this.n; this.mesh.count = n; this.mesh.visible = n > 0; if (n) { this.m.updateRange.count = n * 16; this.c.updateRange.count = n * 4; this.k.updateRange.count = n; this.m.needsUpdate = this.c.needsUpdate = this.k.needsUpdate = true; } this.n = 0; };
  Fx.prototype.mettre = function (cel, r, gg, b, a, ax, ay, az, bx, by, bz, x, y, z) { if (this.n >= this.cap || a < 0.004) return; var i = this.n++, m = this.m.array, k = i * 16, c = this.c.array; m[k] = ax; m[k + 1] = ay; m[k + 2] = az; m[k + 3] = 0; m[k + 4] = bx; m[k + 5] = by; m[k + 6] = bz; m[k + 7] = 0; m[k + 8] = 0; m[k + 9] = 1; m[k + 10] = 0; m[k + 11] = 0; m[k + 12] = x; m[k + 13] = y; m[k + 14] = z; m[k + 15] = 1; k = i * 4; c[k] = r; c[k + 1] = gg; c[k + 2] = b; c[k + 3] = a; this.k.array[i] = cel; };
  /* À plat au sol : centre (x, z), longueur l dans la direction (c, s), largeur w. */
  Fx.prototype.sol = function (cel, r, gg, b, a, x, y, z, c, s, l, w) { this.mettre(cel, r, gg, b, a, c * l, 0, s * l, -s * w, 0, c * w, x, y, z); };
  /* Face à la caméra, avancé de « av » vers elle pour ne pas être coupé par la carrosserie. */
  Fx.prototype.face = function (cel, r, gg, b, a, x, y, z, t, av) { var E = cam.matrixWorld.elements, dx = cam.position.x - x, dy = cam.position.y - y, dz = cam.position.z - z, l = hypot(dx, dy, dz) || 1; av = min(av || 0, l * 0.5) / l; this.mettre(cel, r, gg, b, a, E[0] * t, E[1] * t, E[2] * t, E[4] * t, E[5] * t, E[6] * t, x + dx * av, y + dy * av, z + dz * av); };
  /* Ruban de (x0…) à (x1…), tourné vers la caméra autour de son axe. */
  Fx.prototype.axe = function (cel, r, gg, b, a, x0, y0, z0, x1, y1, z1, w) { var ax = x1 - x0, ay = y1 - y0, az = z1 - z0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, dx = cam.position.x - cx, dy = cam.position.y - cy, dz = cam.position.z - cz, bx = ay * dz - az * dy, by = az * dx - ax * dz, bz = ax * dy - ay * dx, l = hypot(bx, by, bz) || 1; w /= l; this.mettre(cel, r, gg, b, a, ax, ay, az, bx * w, by * w, bz * w, cx, cy, cz); };
  var cam = ctx.camera, OMB = new Fx(180, false, 2), LUM = new Fx(520, true, 6);

  /* ================= état visuel et mouvement ================= */
  var etats = {}, M = new Float32Array(16), image_ = 0, teinte = {}, LP = {}, colT = new THREE.Color();
  /* La circulation porte des peintures de série (blanc, gris, argent, noir, bleu nuit, rouge sombre) : les couleurs
   * vives du jeu restent des repères (le jaune reste jaune) mais deviennent des teintes de catalogue. La peinture
   * choisie au garage (cm.paint) est rendue telle quelle. */
  var SOBRE = { '#FF4F9A': '#86181f', '#2EC4B6': '#74848e', '#FFD23F': '#c2931f', '#F25F5C': '#99201c', '#3A86FF': '#1c355c', '#F7F7F2': '#dadcdd', '#8338EC': '#2b2d32', '#FB8B24': '#a7acb2', '#06D6A0': '#213a30', '#222831': '#121418' };
  function teinteDe(h) { // les couleurs claires sont assombries : elles seraient surexposées au soleil
    var t = teinte[h]; if (t) return t; colT.set(h || '#888888'); var r = lin1(colT.r), v = lin1(colT.g), b = lin1(colT.b), l = max(r, v, b), k = 0.62 + 0.2 * (1 - l) - 0.12 * min(r, v, b); return (teinte[h] = [r * k + 0.004, v * k + 0.004, b * k + 0.004]);
  }
  function sol(x, y) { return max(0, ctx.solY(x, y)); }
  function base(m, x, h, y, a, p, r) { var c = cos(a), s = sin(a), cp = cos(p), sp = sin(p), cr = cos(r), sr = sin(r), a1 = cp, a2 = sp, b1 = -sp * cr, b2 = cp * cr, b3 = sr, c1 = sp * sr, c2 = -cp * sr, c3 = cr; m[0] = c * a1; m[1] = a2; m[2] = s * a1; m[3] = 0; m[4] = c * b1 - s * b3; m[5] = b2; m[6] = s * b1 + c * b3; m[7] = 0; m[8] = c * c1 - s * c3; m[9] = c2; m[10] = s * c1 + c * c3; m[11] = 0; m[12] = x; m[13] = h; m[14] = y; m[15] = 1; }
  function pt(m, x, y, z, o) { o.x = m[0] * x + m[4] * y + m[8] * z + m[12]; o.y = m[1] * x + m[5] * y + m[9] * z + m[13]; o.z = m[2] * x + m[6] * y + m[10] * z + m[14]; return o; }
  function poser(L, m, col, deg, f1, f2, f3, f4, e1, e2, e3, e4) { if (L.n >= L.cap) return; var i = L.n++, A = L.m.array, k = i * 16, j; for (j = 0; j < 16; j++) A[k + j] = m[j]; k = i * 4; A = L.iCol.array; A[k] = col[0]; A[k + 1] = col[1]; A[k + 2] = col[2]; A[k + 3] = deg; A = L.iFeu.array; A[k] = f1; A[k + 1] = f2; A[k + 2] = f3; A[k + 3] = f4; A = L.iEtat.array; A[k] = e1; A[k + 1] = e2; A[k + 2] = e3; A[k + 3] = e4; }
  /* Roue : m = repère porteur, centre local (x, y, z), braquage, rotation, rayon, largeur. */
  var R = new Float32Array(16), GRIS = [0.5, 0.5, 0.5];
  function roue(L, m, x, y, z, br, rot, r, w, mort) {
    var g2 = z < 0 ? PI : 0, b = br + g2, cb = cos(-b), sb = sin(-b), t = g2 ? rot : -rot, ct = cos(t), st = sin(t), k;
    // Ry(-b) · Rz(t), mis à l'échelle
    var x1 = cb * ct * r, x2 = st * r, x3 = -sb * ct * r, y1 = -cb * st * r, y2 = ct * r, y3 = sb * st * r, z1 = sb * w, z3 = cb * w;
    for (k = 0; k < 3; k++) { R[k] = m[k] * x1 + m[4 + k] * x2 + m[8 + k] * x3; R[4 + k] = m[k] * y1 + m[4 + k] * y2 + m[8 + k] * y3; R[8 + k] = m[k] * z1 + m[8 + k] * z3; R[12 + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k]; }
    R[3] = R[7] = R[11] = 0; R[15] = 1; poser(L, R, GRIS, mort ? 2 : 0, 0, 0, 0, 0, 0, 0, -1, 0);
  }
  function etat(c, C) {
    var e = etats[c.id]; if (e && e.type === c.type) return e;
    return (etats[c.id] = { type: c.type, x: c.x, y: c.y, a: c.a, v: c.v, acc: 0, lac: 0, br: 0, rot: 0, tan: 0, vt: 0, rou: 0, vr: 0, sus: 0, vsus: 0, h: [0, 0, 0, 0], neuf: true, vu: 0, gr: (c.id * 0.137) % 1, stop: 0, sir: (c.id * 0.31) % 1, C: C, tour: (c.id * 1.7) % 6, molle: 1, ouv: 0, hx: 0, hy: 0, hz: 0, hvu: -9 });
  }
  function bouger(c, C, e, dt) {
    var ca = cos(c.a), sa = sin(c.a), fe = C.len * 0.32, la = C.wid * 0.42, i, saut = hypot(c.x - e.x, c.y - e.y) > 90 || e.neuf;
    if (!C.boat) for (i = 0; i < 4; i++) { var fx = i < 2 ? fe : -fe, fz = i % 2 ? la : -la, hc = sol(c.x + ca * fx - sa * fz, c.y + sa * fx + ca * fz); e.h[i] = saut ? hc : e.h[i] + (hc - e.h[i]) * min(1, dt * (7 + abs(c.v) * 0.09)); }
    if (dt <= 0 || saut) { e.x = c.x; e.y = c.y; e.a = c.a; e.v = c.v; e.neuf = false; return; }
    var da = V.angDiff(c.a, e.a), lac = da / dt, acc = borne((c.v - e.v) / dt, -900, 900), k = min(1, dt * 9); if (abs(lac) > 8) lac = 0;
    e.acc += (acc - e.acc) * k; e.lac += (lac - e.lac) * min(1, dt * 12);
    // braquage : rayon de virage, contre-braquage en glisse
    var glisse = abs(c.v) > 40 ? Math.atan2(c.vs || 0, abs(c.v)) : 0, brc = borne(e.lac * C.len * 0.62 / max(60, abs(c.v)) * (c.v < 0 ? -1 : 1) * 1.7 + glisse * 0.6, -0.58, 0.58); e.br += (brc - e.br) * min(1, dt * 11);
    var s = FICHES[c.type], r = C.moto ? 3.75 : s ? s.ra : 4; e.rot = (e.rot + c.v * dt / r) % (2 * PI * 420);
    // ressorts : tangage, roulis, pilonnement
    var ct = C.moto ? borne(e.acc / 900 + (c.boost > 0 ? 0.12 : 0), -0.1, 0.3) : borne(e.acc / 620 * (C.len > 50 ? 0.05 : 0.07), -0.055, 0.05), cr = C.moto ? 0 : borne(-e.lac * c.v / 1500 - (c.vs || 0) / 2600, -0.085, 0.085) * (c.type === 'sport' ? 0.55 : C.len > 47 ? 1.25 : 1), pas = min(dt, 0.033), n = max(1, Math.ceil(dt / 0.02)), q;
    if (C.moto) { var pen = borne(e.lac * c.v / 620, -0.72, 0.72); if (!c.drv && abs(c.v) < 20) pen = -0.17; e.rou += (pen - e.rou) * min(1, dt * 8); e.tan += (ct - e.tan) * min(1, dt * 7); }
    else if (C.boat) { var vk = borne(abs(c.v) / C.v, 0, 1), dj = c.type === 'yacht' ? 0.05 : 0.13; ct = dj * lisse(0.05, 0.45, vk) * (1 - 0.45 * lisse(0.5, 1, vk)) + borne(e.acc / 5000, -0.05, 0.05); cr = borne(e.lac * c.v / 900, -0.3, 0.3) * (c.type === 'yacht' ? 0.4 : 1); e.tan += (ct - e.tan) * min(1, dt * 2.6); e.rou += (cr - e.rou) * min(1, dt * 3.4); e.sus += (lisse(0.1, 0.7, vk) - e.sus) * min(1, dt * 2); }
    else { pas = dt / n; if (n > 6) { n = 6; } for (q = 0; q < n; q++) { e.vt += ((ct - e.tan) * 120 - e.vt * 13) * pas; e.tan += e.vt * pas; e.vr += ((cr - e.rou) * 110 - e.vr * 12) * pas; e.rou += e.vr * pas; } var hm = (e.h[0] + e.h[1] + e.h[2] + e.h[3]) / 4, vit = (hm - (e.hm == null ? hm : e.hm)) / dt; e.hm = hm; for (q = 0; q < n; q++) { e.vsus += (-e.sus * 170 - e.vsus * 13 - vit * 5) * pas; e.sus = borne(e.sus + e.vsus * pas, -0.8, 0.8); } }
    e.x = c.x; e.y = c.y; e.a = c.a; e.v = c.v;
  }

  /* ================= pièces mobiles ================= */
  var ML = new Float32Array(16), BLANC1 = [1, 1, 1];
  /* m = repère porteur ; déplacement, lacet ry (vers la droite), tangage rz, roulis rx, échelles → ML */
  function local(m, x, y, z, ry, rz, rx, sx, sy, sz) {
    var cy = cos(ry), s1 = sin(ry), cz = cos(rz), s2 = sin(rz), cx = cos(rx), s3 = sin(rx), k, a1 = cy * cz, a2 = s2, a3 = s1 * cz, b1 = -cy * s2 * cx - s1 * s3, b2 = cz * cx, b3 = -s1 * s2 * cx + cy * s3, c1 = cy * s2 * s3 - s1 * cx, c2 = -cz * s3, c3 = s1 * s2 * s3 + cy * cx;
    for (k = 0; k < 3; k++) { ML[k] = (m[k] * a1 + m[4 + k] * a2 + m[8 + k] * a3) * sx; ML[4 + k] = (m[k] * b1 + m[4 + k] * b2 + m[8 + k] * b3) * sy; ML[8 + k] = (m[k] * c1 + m[4 + k] * c2 + m[8 + k] * c3) * sz; ML[12 + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k]; }
    ML[3] = ML[7] = ML[11] = 0; ML[15] = 1; return ML;
  }
  function capotOuvert(c, e, s, col, deg) { // compartiment moteur posé sur l'avant, capot relevé au pied du pare-brise
    var x0 = s.cab[1] - 0.4, x1 = s.cles[s.cles.length - 1][0] - 4.2, y0 = courbe(s.cles, 3, x0), y1 = courbe(s.cles, 3, x1), l = hypot(x1 - x0, y1 - y0), w = courbe(s.cles, 6, x1) * 1.6;
    local(M, x0, y0 + (c.type === 'muscle' ? 1.15 : 0.12), 0, 0, Math.atan2(y1 - y0, x1 - x0), 0, l, l, w); poser(lotPiece('moteur'), ML, col, deg, 0, 0, 0, 0, 0, 0, -1, 0);
    local(M, x0 + 0.2, y0 + 0.5, 0, 0, Math.atan2(y1 - y0, x1 - x0) + 1.12 * e.ouv + 0.012 * sin(e.gr * 40 + e.rot), 0, l, l, w * 1.06); poser(lotPiece('capot'), ML, col, deg, 0, 0, 0, 0, 0, 0, -1, 0);
  }
  /* Câbles du crochet de la dépanneuse vers les deux coins avant de la voiture tirée. */
  var CROCHET = [-31.2, 12.6, 0];
  function cabler(c, s, st) {
    var cars = st.rt.cars, i, b = null, bd = 60 * 60, q, hx, hz, av = V.CARS[c.type].len / 2, fx = c.x + cos(c.a) * av, fy = c.y + sin(c.a) * av;
    for (i = 0; i < cars.length; i++) { q = cars[i]; if (q === c || q.type !== 'camion') continue; hx = q.x + cos(q.a) * -37 - fx; hz = q.y + sin(q.a) * -37 - fy; hx = hx * hx + hz * hz; if (q.look !== 'depanneuse') hx += 400; if (hx < bd) { bd = hx; b = q; } }
    if (!b) return; var e = etats[b.id], vu = e && e.hvu >= image_ - 1 && b.look === 'depanneuse', x = vu ? e.hx : b.x + cos(b.a) * CROCHET[0], y = vu ? e.hy : CROCHET[1], z = vu ? e.hz : b.y + sin(b.a) * CROCHET[0], k, xa = s.cles[s.cles.length - 1][0] - 1.2;
    for (k = -1; k <= 1; k += 2) { pt(M, xa, 4.6, k * 6.4, LP); cable(x, y, z, LP.x, LP.y, LP.z, 0.32); }
  }
  function cable(ax, ay, az, bx, by, bz, r) { // tige unité couchée le long de X
    var dx = bx - ax, dy = by - ay, dz = bz - az, l = hypot(dx, dy, dz) || 1, h = hypot(dx, dz) || 1e-3; dx /= l; dy /= l; dz /= l; h /= l;
    ML[0] = dx * l; ML[1] = dy * l; ML[2] = dz * l; ML[4] = -dx * dy / h * r; ML[5] = h * r; ML[6] = -dz * dy / h * r; ML[8] = -dz / h * r; ML[9] = 0; ML[10] = dx / h * r; ML[3] = ML[7] = ML[11] = 0; ML[12] = ax; ML[13] = ay; ML[14] = az; ML[15] = 1; poser(lotPiece('cable'), ML, BLANC1, 0, 0, 0, 0, 0, 0, 0, -1, 0);
  }

  /* ================= personnes assises ================= */
  var places = [], reserve = [];
  function assise(c, C, st) { var i = places.length, o = reserve[i] || (reserve[i] = {}); places.push(o); var P = c.type === 'moto' ? [-3.6, 11.4, 0] : c.type === 'velo' ? [-3.2, 10.8, 0] : c.type === 'jetski' ? [-3.6, 4.6, 0] : c.type === 'bateau' ? [-2.2, 3.1, 3.7] : c.type === 'libellule' ? [0.6, 8.6, 0] : [-12.6, 16.7, 0]; pt(M, P[0], P[1], P[2], LP); o.x = LP.x; o.y = LP.z; o.h = LP.y; o.a = c.a; o.pose = c.type === 'moto' || c.type === 'velo' || c.type === 'jetski' ? 'moto' : c.type === 'bateau' || c.type === 'libellule' ? 'volant' : 'debout'; o.joueur = c.drv === 'player'; o.col = o.joueur ? '#FF3D8B' : c.drv === 'cop' ? '#1F2A5A' : c.col; o.roulis = etats[c.id].rou; o.tangage = etats[c.id].tan; o.drv = c.drv; o.id = c.id; o.passager = false; o.genre = o.geste = undefined; }
  function passager(c, G, i) { // musiciens, mamies… : purement visuels
    var n = places.length, o = reserve[n] || (reserve[n] = {}), e = etats[c.id]; places.push(o); pt(M, G.x, G.y, G.z, LP); o.x = LP.x; o.y = LP.z; o.h = LP.y; o.a = c.a + (G.a || 0); o.pose = G.pose; o.joueur = false; o.passager = true; o.genre = G.genre; o.geste = G.geste; o.col = G.col; o.drv = null; o.id = c.id + 'p' + i; o.roulis = G.a ? 0 : e.rou; o.tangage = G.a ? 0 : e.tan;
  }

  /* ================= hélicoptère ================= */
  var hel = { on: false, x: 0, y: 0, cap: 0, tan: 0, rou: 0, sx: 0, sy: 0, rot: 0, h: 260 };
  function helico(vue) {
    var h = vue.st.rt && vue.st.rt.heli; if (!h) { hel.on = false; return; }
    var dt = vue.dt, pc = vue.st.player.car && vue.st.rt.playerCar, tx = pc ? pc.x : vue.st.player.x, ty = pc ? pc.y : vue.st.player.y;
    if (!hel.on) { hel.on = true; hel.x = h.x; hel.y = h.y; hel.sx = h.x; hel.sy = h.y; hel.cap = Math.atan2(ty - h.y, tx - h.x); hel.h = 300; }
    if (dt > 0) { var vx = (h.x - hel.x) / dt, vy = (h.y - hel.y) / dt, v = min(260, hypot(vx, vy)), cible = v > 45 ? Math.atan2(vy, vx) : hel.cap + 0.18 * dt * 4, d = V.angDiff(cible, hel.cap); hel.cap += d * min(1, dt * 1.6); hel.rou += (borne(d * 0.5, -0.35, 0.35) - hel.rou) * min(1, dt * 2); hel.tan += (-v / 1500 - hel.tan) * min(1, dt * 1.6); hel.x = h.x; hel.y = h.y; hel.rot = (hel.rot + dt * 27) % (2 * PI); var k = min(1, dt * 2.4); hel.sx += (tx + sin(vue.t * 0.9) * 26 - hel.sx) * k; hel.sy += (ty + cos(vue.t * 0.7) * 26 - hel.sy) * k; hel.h += (258 + sin(vue.t * 0.8) * 5 - hel.h) * min(1, dt); }
    base(M, h.x, hel.h, h.y, hel.cap, hel.tan, hel.rou); var f = vue.t * 1.6 % 1, r = f < 0.12 ? 5 : 0.1, b = f > 0.5 && f < 0.62 ? 5 : 0.1; poser(LHEL, M, GRIS, 0, 0, 0, 0, r, b, 0, 0, 1.6);
    pt(M, -4, 17.2, 0, LP); var x = LP.x, y = LP.y, z = LP.z, cr = cos(hel.rot), sr = sin(hel.rot), m = R, i;
    for (i = 0; i < 3; i++) { m[i] = M[i] * cr + M[8 + i] * sr; m[4 + i] = M[4 + i]; m[8 + i] = -M[i] * sr + M[8 + i] * cr; } m[3] = m[7] = m[11] = 0; m[12] = x; m[13] = y; m[14] = z; m[15] = 1; poser(LPAL, m, GRIS, 0, 0, 0, 0, 0, 0, 0, -1, 0);
    OMB.mettre(ROTOR, 0.08, 0.09, 0.12, 0.38, M[0] * 100, M[1] * 100, M[2] * 100, M[8] * 100, M[9] * 100, M[10] * 100, x, y + 0.4, z);
    pt(M, -51, 12, 1.6, LP); cr = cos(hel.rot * 3); sr = sin(hel.rot * 3); for (i = 0; i < 3; i++) { m[i] = (M[i] * cr + M[4 + i] * sr) * 0.15; m[4 + i] = M[8 + i] * 0.3; m[8 + i] = (-M[i] * sr + M[4 + i] * cr) * 0.15; } m[12] = LP.x; m[13] = LP.y; m[14] = LP.z; poser(LPAL, m, GRIS, 0, 0, 0, 0, 0, 0, 0, -1, 0);
    // projecteur
    var n = nuit, sh = ctx.solY(hel.sx, hel.sy); if (sh < 0) sh = 0; pt(M, 18.4, -12.4, 0, LP); LUM.axe(FAISC, 0.8, 0.9, 1, 0.1 + 0.2 * n, LP.x, LP.y, LP.z, hel.sx + (hel.sx - LP.x) * 0.5, -LP.y * 0.5, hel.sy + (hel.sy - LP.z) * 0.5, 150); LUM.sol(HALO, 0.8, 0.9, 1, 0.22 + 0.45 * n, hel.sx, sh + 1.9, hel.sy, 1, 0, 190, 190); LUM.sol(HALO, 0.9, 0.95, 1, 0.12 + 0.4 * n, hel.sx, sh + 2, hel.sy, 1, 0, 90, 90); LUM.face(HALO, 0.85, 0.93, 1, 0.35 + 0.5 * n, LP.x, LP.y, LP.z, 26, 6);
    if (r > 1) LUM.face(HALO, 1, 0.1, 0.12, 0.9, h.x, hel.h - 12, h.y, 40, 10); if (b > 1) LUM.face(HALO, 0.15, 0.35, 1, 0.9, h.x - M[0] * 51, hel.h + 20, h.y - M[2] * 51, 34, 4);
  }

  /* ================= vol, sauts et parachutes ================= */
  /* Tangage et roulis déduits du mouvement : l'invité, qui ne reçoit que l'altitude, voit la même chose. */
  function altitude(c, C, e, dt, sf) {
    var but = c.h > 0 ? c.h : sf, saut = e.alt == null || abs(but - e.alt) > 160; if (saut) { e.alt = but; e.vh = e.air = 0; }
    if (dt > 0 && !saut) { var a = e.alt; e.alt += (but - e.alt) * min(1, dt * (c.h > 0 ? 22 : 12)); e.vh += ((e.alt - a) / dt - e.vh) * min(1, dt * 9); }
    var ct = c.h > 0 ? borne(Math.atan2(e.vh, max(90, abs(c.v))) * (C.vol ? 0.75 : 0.6), -0.5, 0.5) : 0; e.air += (ct - e.air) * min(1, dt * (C.vol ? 4 : 6)); return e.alt;
  }
  function voilure(x, h, y, a, col, r) { if (LTOI) { base(MR, x, h, y, a, sin(image_ * 0.03) * 0.04, r || 0); poser(LTOI, MR, col, 0, 0, 0, 0, 0, 0, 0, -1, 0); } }
  var VOILE1 = '#ff5a48', VOILE2 = '#7a4fd0';
  function helice(m, x, y, r, rot, vite) { // disque perpendiculaire au fuselage
    pt(m, x, y, 0, LP); var c = cos(rot), s = sin(rot), k = r / 50, i; for (i = 0; i < 3; i++) { R[i] = (m[4 + i] * c + m[8 + i] * s) * k; R[4 + i] = m[i] * k * 2.4; R[8 + i] = (-m[4 + i] * s + m[8 + i] * c) * k * 1.6; } R[3] = R[7] = R[11] = 0; R[12] = LP.x; R[13] = LP.y; R[14] = LP.z; R[15] = 1; poser(LPAL, R, GRIS, 0, 0, 0, 0, 0, 0, 0, -1, 0);
    if (vite > 0.05) { var d = r * 2.05; OMB.mettre(ROTOR, 0.55, 0.58, 0.62, 0.34 * vite, m[4] * d, m[5] * d, m[6] * d, m[8] * d, m[9] * d, m[10] * d, LP.x, LP.y, LP.z); }
  }
  /* Tout ce qui est propre à un engin volant, une fois la coque posée. */
  function engin(c, C, e, vue, dt, d, eau, sf, mort) {
    var mar = c.type === 'martinet', tour = mort || !c.drv && abs(c.v) < 5 ? 0 : 1, t = vue.t, k, ca = cos(c.a), sa = sin(c.a), haut = max(0, e.alt - sf), v = borne(abs(c.v) / 160, 0, 1); e.regime = (e.regime || 0) + (tour - (e.regime || 0)) * min(1, dt * 1.5); e.rot2 = ((e.rot2 || 0) + dt * 23 * e.regime) % (2 * PI);
    helice(M, mar ? 27.6 : -13.2, mar ? 13 : 23, mar ? 10.5 : 11.5, e.rot2, e.regime);
    if (c.toile) voilure(c.x, e.alt + 14, c.y, c.a, teinteDe(VOILE1), 0);
    var om = 1 - lisse(40, 420, haut); if (om > 0.02) { OMB.sol(OMBRE, 0, 0, 0.01, 0.6 * om, c.x, sf + 0.4, c.y, ca, sa, C.len * 1.25, C.wid * 0.8); OMB.sol(OMBRE, 0, 0, 0.01, 0.42 * om, c.x, sf + 0.5, c.y, ca, sa, 19, mar ? 80 : 88); }
    if (eau && haut < 2 && abs(c.v) > 14) for (k = -1; k <= 1; k += 2) OMB.sol(SILLAGE, 0.9, 0.95, 0.97, 0.7 * v, c.x - ca * 26 - sa * k * 11, ctx.MER + 0.6, c.y - sa * 26 + ca * k * 11, ca, sa, 46 + v * 40, 15 + v * 10);
    if (nuit > 0.05 && !mort) { pt(M, mar ? -12.4 : -1, mar ? 15.5 : 34, mar ? 39 : 43.6, LP); LUM.face(HALO, 0.1, 1, 0.3, nuit, LP.x, LP.y, LP.z, 13 + d * 0.012, 2); pt(M, mar ? -12.4 : -1, mar ? 15.5 : 34, mar ? -39 : -43.6, LP); LUM.face(HALO, 1, 0.1, 0.08, nuit, LP.x, LP.y, LP.z, 13 + d * 0.012, 2); pt(M, mar ? -33 : -41, mar ? 17 : 32, 0, LP); if (t % 1.2 < 0.12) LUM.face(ETOILE, 1, 1, 1, 1, LP.x, LP.y, LP.z, 60 + d * 0.02, 2); }
    if (!mar && c.drv && d < 1200) assise(c, C, vue.st);
    /* traînée : fumigène coloré du bazar, sinon fin filet blanc en montée rapide */
    var fum = c.drv === 'player' && vue.st.large && vue.st.large.fumee; if (!fum || !(c.h > 0) && !e.tr) return; if (!e.tr) { e.tr = new Float32Array(120); e.ti = 0; e.tt = 0; }
    e.tt -= dt; if (e.tt <= 0 && c.h > 0) { e.tt = 0.07; pt(M, -26, 12, 0, LP); k = e.ti % 30 * 4; e.ti++; e.tr[k] = LP.x; e.tr[k + 1] = LP.y; e.tr[k + 2] = LP.z; e.tr[k + 3] = t; }
    var F1 = FUM[(c.id | 0) % 3]; for (k = 0; k < 120; k += 4) { var age = t - e.tr[k + 3]; if (e.tr[k + 3] > 0 && age >= 0 && age < 2.1) OMB.face(HALO, F1[0], F1[1], F1[2], 0.75 * (1 - age / 2.1), e.tr[k], e.tr[k + 1], e.tr[k + 2], 14 + age * 22, 0); }
  }
  var FUM = [[1, 0.25, 0.45], [1, 0.62, 0.12], [0.2, 0.75, 0.85]];
  function parachutistes(st) { // joueur et équipiers sous leur voile
    var pl = st.player, i, m, L = st.rt.mates || [], v2 = st.large && st.large.voile; if (pl.para && !pl.car) suspendu(pl.x, pl.y, pl.para.h, pl.a, v2 ? VOILE2 : VOILE1, true, 'moi', '#FF3D8B', pl.va || 0);
    for (i = 0; i < L.length; i++) { m = L[i]; if (m.ph > 0 && !m.carId && !m.inside) suspendu(m.x, m.y, m.ph, m.a || 0, VOILE1, false, 'm' + m.id, m.col, 0); }
  }
  function suspendu(x, y, h, a, col, moi, id, tenue) {
    voilure(x, h + 6, y, a, teinteDe(col), 0); var i = places.length, o = reserve[i] || (reserve[i] = {}); places.push(o); o.x = x; o.y = y; o.h = h + 8; o.a = a; o.pose = 'volant'; o.joueur = moi; o.col = tenue; o.drv = moi ? 'player' : null; o.id = id; o.passager = false; o.genre = o.geste = undefined; o.roulis = 0; o.tangage = sin(image_ * 0.03) * 0.08;
    var s = sol(x, y); OMB.sol(OMBRE, 0, 0, 0.01, 0.45 * (1 - lisse(60, 500, h - s)), x, s + 0.4, y, cos(a), sin(a), 24, 60);
  }

  /* ================= image ================= */
  var nuit = 0, reglage = ctx.q;
  function voiture(c, vue, dt) {
    var C = CARS[c.type]; if (!C || !LOTS[c.type]) return; var e = etat(c, C); e.vu = image_; bouger(c, C, e, dt);
    var dx = c.x - cam.position.x, dy = -cam.position.y, dz = c.y - cam.position.z, E = cam.matrixWorld.elements, prof = -(dx * E[8] + dy * E[9] + dz * E[10]), lat = abs(dx * E[0] + dy * E[1] + dz * E[2]), d = hypot(dx, dy, dz);
    if (prof < -140 || d > 2900) return; if (lat > (max(0, prof) + 60) * Math.tan(cam.fov * PI / 360) * cam.aspect + 170) return;
    var EP = epoque(), look = EP && EP.look && EP.look(c) || c.look, LK = look && LOOKS[look] && LOOKS[look].base === c.type ? LOOKS[look] : null, s = LK && LK.fiche || FICHES[c.type], h, tan = e.tan, rou = e.rou, joueur = c.drv === 'player', mort = c.hp <= 0, q = c.hp / (c.maxhp || C.hp), deg = mort ? 2 : c.panne ? 0.22 : q < 0.35 ? 1 : q < 0.6 ? 0.45 : 0, ca = cos(c.a), sa = sin(c.a), t = vue.t;
    if (C.boat) { var am = c.type === 'yacht' ? 0.5 : 1; h = ctx.MER + 0.9 + sin(t * 1.3 + c.id) * 0.5 * am + e.sus * (c.type === 'yacht' ? 0.8 : 2.2) - (mort ? 3 : 0); tan += sin(t * 1.1 + c.id * 1.7) * 0.018 * am + e.sus * sin(t * 7.3) * 0.012; rou += sin(t * 0.9 + c.id) * 0.03 * am + (mort ? 0.25 : 0); }
    else { var hv = (e.h[0] + e.h[1]) / 2, hr = (e.h[2] + e.h[3]) / 2, hg = (e.h[0] + e.h[2]) / 2, hd = (e.h[1] + e.h[3]) / 2; h = (hv + hr) / 2 + e.sus; if (!C.moto) { tan += Math.atan2(hv - hr, C.len * 0.64); rou += Math.atan2(hg - hd, C.wid * 0.84); } else tan += Math.atan2(hv - hr, C.len * 0.64); if (mort && !C.moto) h -= 0.9; }
    if (c.z) { h += c.z; tan += Math.atan(c.pente || 0); } // sur un pont-route : hauteur et inclinaison du talus
    var sf = h, eau = false; // sf : sol (ou mer) sous le véhicule
    if (C.vol) { eau = ctx.solY(c.x, c.y) < -3; if (eau) { sf = ctx.MER + 0.6 + sin(t * 1.3 + c.id) * 0.5; if (!(c.h > 0)) { tan = e.tan + sin(t * 1.1 + c.id) * 0.015; rou = sin(t * 0.9 + c.id) * 0.025; } } else sf = h - e.sus; e.pen = (e.pen || 0) + ((c.h > 0 ? borne(e.lac * 0.36, -0.62, 0.62) : 0) - (e.pen || 0)) * min(1, dt * 4); h = altitude(c, C, e, dt, sf); if (c.h > 0) { tan = e.tan * 0.3; rou = 0; } tan += e.air; rou += e.pen; }
    else if (!C.boat) { if (c.h > 0 || e.alt != null) { h = altitude(c, C, e, dt, h); tan += e.air; if (c.h > 0) { rou += sin(c.id + c.h * 0.02) * 0.05; e.h[0] = e.h[1] = e.h[2] = e.h[3] = max(0, h - 1.6); } else if (abs(h - sf) < 0.3 && abs(e.air) < 0.02) e.alt = null; } }
    if (c.recep > 0) h -= c.recep * (C.vol ? 2.4 : 2);
    var tire = c.drv === 'remorque', pil = c.drv && !tire, warn = 0;
    if (tire && s) { tan += 0.1; h += C.len * 0.032; } // soulevée par l'avant
    var lev = s && s.sustente && !mort ? 2.4 + sin(t * 2.3 + c.id) * 0.35 : 0;
    base(M, c.x, h + lev, c.y, c.a, tan, rou);
    // lumières
    var allume = !mort && (pil || abs(c.v) > 25 && !tire || c.siren) ? nuit : 0, stop = !mort && c.brk && (pil || abs(c.v) > 60) ? 1 : 0; if ((c.panne || tire) && !mort && s) warn = (t * 1.35 + e.gr) % 1 < 0.5 ? 1 : 0.02; e.stop += (stop - e.stop) * min(1, dt * 18); stop = e.stop; if (abs(c.v) < 3 && c.drv === null) stop = 0;
    var recul = c.v < -5 && c.drv && !mort ? 1 : 0, fr = 0.05, fb = 0.05, pol = c.type === 'police' || c.type === 'swat'; if (c.siren && !mort) { var f = (t * 1.7 + e.sir) % 1; fr = f < 0.5 && (f * 8 % 1) < 0.62 ? 6 : 0.12; fb = f >= 0.5 && (f * 8 % 1) < 0.62 ? 6 : 0.12; }
    var cap = joueur && vue.capot && !C.vol, int_ = cap && vue.interieur, L = cap ? lotCapot(c.type, int_ && LK ? look : null, s) : LOTS[c.type], col = teinteDe(c.type === 'swat' ? '#262F44' : pol ? '#EDEFF4' : C.vol || c.cm && c.cm.paint ? c.col : SOBRE[String(c.col).toUpperCase()] || c.col), bande = c.cm && c.cm.stripe && !pol && !C.boat ? 1 : 0, fav = pil && !mort ? 0.35 : 0; if (LK && !cap) { L = lotLook(look, c.type); if (LK.col) col = teinteDe(LK.col); }
    if (int_) { vue.interieur.col = col; }
    if (cap && s) { decaler(M, int_ ? 0 : HAUTS[c.type] || 0, int_ || HAUTS[c.type] != null ? 0 : 14.5 - s.habiter.A[1] - 4.3, 0, 1, 1, 1); for (var u = 0; u < 16; u++) MC[u] = R[u]; } // le capot reste visible quelle que soit la hauteur de caisse
    /* clignotant (c.cli : -1 gauche, 1 droite) : le côté est porté par le signe de la dernière valeur d'état, sans attribut de plus */
    var cli = c.cli && s && !mort && !warn && (t * 1.45 + e.gr) % 1 < 0.55 ? (c.cli < 0 ? -20 : 20) : 0;
    /* au loin (moins de 30 pixels), une berline tient en quelques volumes et ne projette pas d'ombre */
    if (d > 950 && s && (!LK || LK.fiche) && !joueur && LOINTAIN[c.type]) { decaler(M, 0, 0, 0, C.len / 44, 1, C.wid / 21); poser(LCAISSE, R, col, deg, mort ? 0 : fav + allume * 5, mort ? 0 : allume * 0.9 + stop * 5, recul * 4, fr, fb, 0, e.gr, cli + (warn ? warn * 5 : allume * 1.6)); }
    else if (!(int_ && HAUTS[c.type] != null && !LK)) {
      var e4 = cli + (C.boat ? 0.15 + (mort ? 0 : nuit * 3) : warn ? warn * 5 : LK && LK.guirlande ? (mort ? 0 : 0.35 + nuit * 2.2) : LK && LK.gyroO && pil && !mort ? ((t * 1.6 + e.gr) % 1 < 0.4 ? 5 : 0.3 + allume) : allume * 1.6), f1 = mort ? 0 : fav + allume * 3.2, f2 = mort ? 0 : allume * 0.9 + stop * 5;
      var vit = FIN && !cap && s && s.habiter && L.F && L.F.dedans != null && !C.moto && !C.boat && (joueur || d < [0, 430, 640][reglage.niveau]);
      if (vit) { var PR = proche(LK ? look : c.type, L.F, LK ? LK.cap || 4 : 24); poser(PR.tole, M, col, deg, f1, f2, recul * 4, fr, fb, bande, e.gr, e4); poser(PR.verre, M, col, deg, f1, f2, recul * 4, fr, fb, bande, e.gr, e4); }
      else poser(!cap && !joueur && s && d > [260, 520, 800][reglage.niveau] ? L.deLoin() : L, cap && s ? MC : M, col, deg, f1, f2, recul * 4, fr, fb, bande, e.gr, e4);
      if (!cap && c.drv && !tire && !mort && s && s.habiter && !C.moto && !C.boat && (vit || s.habiter.ouvert && d < 1100)) chauffeur(c, s);
    }
    if (cli && !cap && d < 1100) for (var g1 = -1; g1 <= 1; g1 += 2) { pt(M, g1 > 0 ? s.phare[0] - 0.4 : s.feu[0], g1 > 0 ? s.phare[1] - 0.6 : s.feu[1] - 0.6, (g1 > 0 ? s.phare[2] : s.feu[2]) * (cli < 0 ? -1.08 : 1.08), LP); LUM.face(HALO, 1, 0.45, 0.05, 0.55 + 0.35 * nuit, LP.x, LP.y, LP.z, 8 + d * 0.012, 2.5); }
    if (LK && LK.anime && !cap) LK.anime(c, e, vue, dt, col, deg, mort, d);
    if (warn && !cap) { e.ouv += ((c.panne ? 1 : 0) - e.ouv) * min(1, dt * 5 + (e.pv ? 0 : 1)); e.pv = 1; if (warn > 0.5 && d < 1400) for (var w1 = -1; w1 <= 1; w1 += 2) for (var w2 = -1; w2 <= 1; w2 += 2) { pt(M, w1 > 0 ? s.phare[0] - 0.4 : s.feu[0], w1 > 0 ? s.phare[1] - 0.6 : s.feu[1] - 0.6, (w1 > 0 ? s.phare[2] : s.feu[2]) * w2 * 1.08, LP); LUM.face(HALO, 1, 0.45, 0.05, 0.55 + 0.35 * nuit, LP.x, LP.y, LP.z, 9 + d * 0.012, 2.5); } if (c.panne) capotOuvert(c, e, s, col, deg); }
    if (C.vol) return engin(c, C, e, vue, dt, d, eau, sf, mort);
    if (c.type === 'velo') { roue(RVELO, M, 7.2, 3.4, 0.001, borne(e.br, -0.3, 0.3), e.rot, 3.4, 0.9, mort); roue(RVELO, M, -6.6, 3.4, 0.001, 0, e.rot, 3.4, 0.9, mort); }
    else if (C.moto) { roue(ROUES[4], M, 10.2, 3.75, 0.001, borne(e.br, -0.3, 0.3), e.rot, 3.75, 2.1, mort); roue(ROUES[4], M, -10.1, 3.75, 0.001, 0, e.rot, 3.75, 2.7, mort); }
    else if (s) { // les roues suivent le sol, la caisse bouge au-dessus
      var i, k, W = C.wid / 2 - s.lw / 2 - 0.35, tot = !s.ax.length ? 0 : s.axe2 ? 3 : 2, LR = d > [200, 260, 420][reglage.niveau] ? RLOIN : ROUES[s.jante], tm = Math.atan2(hv - hr, C.len * 0.64), rm = Math.atan2(hg - hd, C.wid * 0.84);
      if (tire) { tm += 0.1; } if (c.h > 0) tm += e.air; if (c.z) tm += Math.atan(c.pente || 0); base(MR, c.x, (c.h > 0 ? h - 0.8 : (hv + hr) / 2 + (c.z || 0)) + (tire ? C.len * 0.032 : 0), c.y, c.a, tm, rm); for (i = 0; i < tot; i++) for (k = -1; k <= 1; k += 2) { var ax = i === 0 ? s.ax[0] : s.axe2 ? s.axe2[i - 1] : s.ax[1]; if (cap) continue; roue(LR, MR, ax, s.ra - (mort ? 0.7 : 0), W * k, i === 0 ? e.br : 0, e.rot + i, s.ra, s.lw, mort); }
      if (c.cm && !pol && !mort && !cap) { if ((c.cm.eng || 0) >= 2 && c.type !== 'van' && c.type !== 'camion' && c.type !== 'sport' && c.type !== 'citadine') { var yq = s.cles[1][3]; decaler(M, s.cles[0][0] + 2.4, yq - 0.2, 0, 1, 1, C.wid / 22); poser(LAIL, R, col, deg, 0, 0, 0, 0, 0, 0, e.gr, 0); } if ((c.cm.grip || 0) >= 2 && s.ax.length > 1) { decaler(M, (s.ax[0] + s.ax[1]) / 2, 0, 0, (s.ax[0] - s.ax[1] - 2 * s.ra - 2) / 16.6, 1, C.wid / 22.6); poser(LJUP, R, col, deg, 0, 0, 0, 0, 0, 0, e.gr, 0); } }
    }
    if (C.boat) { var vb = abs(c.v), sg = c.v < 0 ? -1 : 1, pl = C.len, ve = borne(vb / 160, 0, 1); OMB.sol(OMBRE, 0.02, 0.05, 0.08, 0.35, c.x, ctx.MER + 0.35, c.y, ca, sa, pl * 1.08, C.wid * 1.15); if (vb > 12) { var lg = pl * (1.1 + ve * 1.7), wd = C.wid * (1.5 + ve * 1.1); OMB.sol(SILLAGE, 0.9, 0.95, 0.97, 0.75 * ve, c.x - ca * sg * (lg * 0.5 - pl * 0.34), ctx.MER + 0.6, c.y - sa * sg * (lg * 0.5 - pl * 0.34), ca * sg, sa * sg, lg, wd); } }
    else OMB.sol(OMBRE, 0, 0, 0.01, (C.moto ? 0.5 : 0.72) * (c.h > 0 ? 0.7 : 1), c.x, (c.h > 0 ? sol(c.x, c.y) : h - e.sus) + 0.22, c.y, ca, sa, C.len * 1.1, C.moto ? 8 : C.wid * 1.22);
    if (s && s.sustente && !mort) { LUM.sol(HALO, 0.2, 0.9, 0.85, 0.2 + 0.4 * nuit, c.x, h - e.sus + 0.6, c.y, ca, sa, C.len * 1.1, C.wid * 1.6); }
    if (c.type === 'pickup' && !LK && c.id % 4 && d < 1600) remorque(c, e, h - e.sus, col, deg, dt);
    if (c.toile) voilure(c.x, h + 12, c.y, c.a, teinteDe(VOILE1), 0);
    if (c.drv && (C.moto || C.boat) && !cap && d < 1500) assise(c, C, vue.st);
    if (LK && LK.gens && !mort && d < 900) for (i = 0; i < LK.gens.length; i++) passager(c, LK.gens[i], i);
    if (c.look === 'depanneuse' && LK) { pt(M, CROCHET[0], CROCHET[1], CROCHET[2], LP); e.hx = LP.x; e.hy = LP.y; e.hz = LP.z; e.hvu = image_; } else if (tire && s && !cap) cabler(c, s, vue.st);
    if (mort || d > 2300) return;
    lueurs(c, C, s, e, vue, allume, stop, recul, fr, fb, d, h, ca, sa, cap);
  }
  var MR = new Float32Array(16), MC = new Float32Array(16), MT = new Float32Array(16);
  var VESTES = ['#3e5a78', '#8a3a32', '#d8cfb8', '#44604a', '#2b2c31', '#a8763a'], COQUES = ['#b3271c', '#e9e4d4', '#1f6f8c', '#d9a21e', '#3c8c6a'];
  function chauffeur(c, s) {
    var h = s.habiter, k = min(1, (h.B[1] - h.A[1]) / 4.5), vest = teinteDe(c.drv === 'player' ? '#FF3D8B' : c.drv === 'cop' ? '#1F2A5A' : VESTES[c.id % 6]);
    decaler(M, h.B[0] - 3.9, h.A[1] - 0.2, -h.wT * 0.48, 0.95, max(0.7, k), 0.95); poser(CHAUFFEUR, R, vest, 0, 0, 0, 0, 0, 0, 0, -1, 0);
    if (c.drv !== 'player' && c.id % 3 === 0) { decaler(M, h.B[0] - 3.9, h.A[1] - 0.45, h.wT * 0.48, 0.92, max(0.68, k * 0.96), 0.92); poser(CHAUFFEUR, R, teinteDe(VESTES[(c.id + 2) % 6]), 0, 0, 0, 0, 0, 0, 0, -1, 0); }
  }
  /* Remorque : suit la boule d'attelage, son cap traîne derrière celui du pick-up (décor, sans collision). */
  function remorque(c, e, h, col, deg, dt) {
    if (e.rq == null || abs(V.angDiff(c.a, e.rq)) > 2.6) e.rq = c.a;
    e.rq += sin(V.angDiff(c.a, e.rq)) * c.v / 24 * min(dt, 0.05); var ec = V.angDiff(c.a, e.rq); if (abs(ec) > 1.1) e.rq = c.a - (ec > 0 ? 1.1 : -1.1);
    pt(M, -26.8, 0, 0, LP); var hx = LP.x, hz = LP.z; base(MT, hx, h, hz, e.rq, 0, 0);
    poser(lotPiece('remorque'), MT, teinteDe(COQUES[c.id % 5]), deg, nuit * 5, 0, 0, 0, 0, 0, e.gr, 0);
    OMB.sol(OMBRE, 0, 0, 0.01, 0.55, hx - cos(e.rq) * 19, h + 0.24, hz - sin(e.rq) * 19, cos(e.rq), sin(e.rq), 30, 19);
  }
  function decaler(m, x, y, z, sx, sy, sz) { pt(m, x, y, z, LP); for (var i = 0; i < 3; i++) { R[i] = m[i] * sx; R[4 + i] = m[4 + i] * sy; R[8 + i] = m[8 + i] * sz; } R[3] = R[7] = R[11] = 0; R[12] = LP.x; R[13] = LP.y; R[14] = LP.z; R[15] = 1; }
  var PH = { moto: [12.2, 11.2, 0], bateau: [22, 7, 0], yacht: [34, 11, 0], velo: [5, 10.6, 0], jetski: [9, 3.4, 0] }, FE = { moto: [-13.6, 11.6, 0], bateau: [-23, 5, 0], yacht: [-39, 6, 0], velo: [-6, 9.4, 0], jetski: [-10, 2, 0] };
  function lueurs(c, C, s, e, vue, al, stop, recul, fr, fb, d, h, ca, sa, cap) {
    var ph = s ? s.phare : PH[c.type], fe = s ? s.feu : FE[c.type], k, vx = cam.position.x - c.x, vz = cam.position.z - c.y, vl = hypot(vx, vz) || 1, dev = (vx * ca + vz * sa) / vl, bas = reglage.niveau < 1, p = LP, solh = h - e.sus + 1.9, solb = h - e.sus + 0.4;
    if (al > 0.02 && !C.boat) {
      var lo = C.moto ? 105 : 135, la = C.moto ? 62 : 96, x0 = ph[0] - 1; LUM.sol(FLAQUE, 1, 0.9, 0.7, 0.5 * al, c.x + ca * (x0 + lo / 2), solh, c.y + sa * (x0 + lo / 2), ca, sa, lo, la);
      if (!bas && d < 1100) for (k = C.moto ? 0 : -1; k <= 1; k += 2) { pt(M, ph[0], ph[1], ph[2] * k, p); LUM.axe(FAISC, 1, 0.93, 0.78, (cap ? 0.03 : 0.1) * al * (1 + pluie), p.x, p.y, p.z, p.x + ca * 80 - sa * k * 5, p.y - 6, p.z + sa * 80 + ca * k * 5, 30); if (C.moto) break; }
      if (dev > 0.05) for (k = C.moto ? 0 : -1; k <= 1; k += 2) { pt(M, ph[0], ph[1], ph[2] * k, p); var it = al * lisse(0.05, 0.6, dev); LUM.face(HALO, 1, 0.92, 0.75, (0.34 + 0.3 * lisse(120, 600, d)) * it, p.x, p.y, p.z, 15 + d * 0.012, 3); if (d < 900) LUM.face(ETOILE, 1, 0.95, 0.85, 0.34 * it, p.x, p.y, p.z, 26 + d * 0.02, 3.4); if (C.moto) break; }
    }
    if ((al > 0.02 || stop > 0.05 || recul) && !C.boat) {
      var fo = al * 0.42 + stop * 0.62; if (dev < -0.02) for (k = C.moto ? 0 : -1; k <= 1; k += 2) { pt(M, fe[0], fe[1], fe[2] * k, p); LUM.face(HALO, 1, 0.09, 0.07, fo * lisse(0.02, 0.5, -dev), p.x, p.y, p.z, 10 + stop * 7 + d * 0.008, 2.5); if (C.moto) break; }
      if (nuit > 0.05) { LUM.sol(HALO, 1, 0.08, 0.05, (al * 0.16 + stop * 0.42) * nuit, c.x + ca * (fe[0] - 9), solb, c.y + sa * (fe[0] - 9), ca, sa, 44, C.wid * 2); if (recul) LUM.sol(HALO, 0.9, 0.95, 1, 0.35 * nuit, c.x + ca * (fe[0] - 16), solb, c.y + sa * (fe[0] - 16), ca, sa, 56, C.wid * 2.2); }
    }
    var gy = s && (c.look && LOOKS[c.look] && LOOKS[c.look].gyro || s.gyro);
    if (c.siren && gy) { // rouge à gauche, bleu à droite, en alternance
      var j = 0.35 + 0.65 * nuit; for (k = -1; k <= 1; k += 2) { var on = (k < 0 ? fr : fb) > 1; if (!on) continue; pt(M, gy[0], gy[1], gy[2] * k, p); var r = k < 0 ? 1 : 0.1, v = k < 0 ? 0.06 : 0.28, b = k < 0 ? 0.1 : 1; LUM.face(HALO, r, v, b, 0.85, p.x, p.y, p.z, 34, 4); LUM.face(ETOILE, mel(r, 1, 0.4), mel(v, 1, 0.4), mel(b, 1, 0.4), 0.8, p.x, p.y, p.z, 58, 5); LUM.sol(HALO, r, v, b, 0.5 * j, c.x - sa * k * 26, solb, c.y + ca * k * 26, ca, sa, 190, 170); }
    }
    if (c.boost > 0 && !C.boat && !cap) for (k = C.moto ? 0 : -1; k <= 1; k += 2) { pt(M, fe[0] - 0.6, C.moto ? 7.6 : 3.3, C.moto ? 3.3 : c.type === 'sport' ? k * 0.6 : 7 * k, p); var lf = 15 + 7 * sin(vue.t * 61 + k * 2 + c.id) + 4 * sin(vue.t * 97); LUM.axe(FLAMME, 0.25, 0.6, 1, 0.95, p.x, p.y, p.z, p.x - ca * lf, p.y + 0.6, p.z - sa * lf, 8); LUM.axe(FLAMME, 0.9, 0.97, 1, 0.95, p.x, p.y, p.z, p.x - ca * lf * 0.5, p.y + 0.3, p.z - sa * lf * 0.5, 4.2); LUM.face(HALO, 0.2, 0.55, 1, 0.5, p.x, p.y, p.z, 26, 3); if (C.moto) break; }
  }
  var pluie = 0;
  return {
    maj: function (vue) {
      var st = vue.st, i; if (!st || !st.rt) return; image_++; places.length = 0; reflets();
      var me = vue.meteo || {}; pluie = me.rain || 0; nuit = max(borne(ctx.nuit != null ? ctx.nuit : vue.lum.dark / 0.45, 0, 1), min(0.6, pluie * 0.6 + (me.fog || 0) * 0.6)); if (nuit < 0.03) nuit = 0;
      var j = vue.lum.day == null ? 1 : vue.lum.day, w = vue.lum.warm || 0, gris = max(me.cloud || 0, pluie) * 0.6; RF.uCielR.value.setRGB(mel(0.03 + 0.5 * j, 0.5, gris * j) + 0.5 * w, mel(0.035 + 0.72 * j, 0.55, gris * j) + 0.12 * w, mel(0.08 + 0.95 * j, 0.6, gris * j) - 0.05 * w); RF.uVilleR.value.setRGB(0.1 + 0.16 * j, 0.075 + 0.17 * j, 0.06 + 0.2 * j); RF.uRouteR.value.setRGB(0.012 + 0.08 * j, 0.012 + 0.08 * j, 0.016 + 0.085 * j);
      if (ctx.soleil) RF.uSoleil.value.copy(ctx.soleil).normalize(); var so = max(0, j - gris * 1.3); RF.uSolC.value.setRGB(so * 1.05 + 0.5 * w, so * 0.95 + 0.25 * w, so * 0.8);
      var fo = scene.fog; LUM.u.uBrume.value = OMB.u.uBrume.value = fo ? (fo.density != null ? fo.density : 1.2 / max(200, fo.far)) : 0.0003;
      var cars = st.rt.cars || []; for (i = 0; i < cars.length; i++) voiture(cars[i], vue, vue.dt);
      helico(vue); if (LTOI) parachutistes(st);
      for (i = 0; i < lots.length; i++) lots[i].fin(); OMB.fin(); LUM.fin();
      if (image_ % 240 === 0) for (var id in etats) if (etats[id].vu < image_ - 2) delete etats[id];
    },
    evenement: function (st, ev) { // coup sur la tôle : la caisse tremble
      if (ev.type !== 'carHit' || !ev.data) return; var e = etats[ev.data.id]; if (!e || e.C.moto || e.C.boat) return; var dx = ev.data.x - e.x, dy = ev.data.y - e.y, a = dx * cos(e.a) + dy * sin(e.a), b = -dx * sin(e.a) + dy * cos(e.a), l = hypot(a, b) || 1; e.vt += a / l * 0.75; e.vr -= b / l * 1.15; e.vsus -= 5;
    },
    assises: function () { return places; },
    /* modèle affiché pour une voiture (habillage d'époque compris), pour la vue conducteur */
    fiche: function (c) { var EP = epoque(), look = EP && EP.look && EP.look(c) || c.look, LK = look && LOOKS[look] && LOOKS[look].base === c.type ? LOOKS[look] : null, s = LK && LK.fiche || FICHES[c.type]; return s && s.habiter && !CARS[c.type].moto && !CARS[c.type].boat && !CARS[c.type].vol ? s : null; },
    qualite: function (q) { reglage = q; },
    formes: FORMES
  };
};
