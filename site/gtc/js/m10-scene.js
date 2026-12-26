/* Grand Thune City — MODULE 10 « Scène » (sans DOM).
 * Garde-robe (éléments, achats, récompenses, tenue portée) et défis du mode photo.
 * État sauvegardé, personnel à chaque joueur (tranche « garde » en coop) :
 *   st.garde = { v: 1, t: tenue, a: [éléments possédés], ph: {défi: jour}, n: photos prises }
 * La tenue ne contient que des identifiants et des numéros de couleur : l'affichage 3D (persos.js) lit BetonScene.IT.
 */
var BetonScene = (function () {
  'use strict';
  var Core = BetonCore, V = BetonVille, T = 32;

  /* ================= catalogue ================= */
  var RAYONS = [
    { k: 'co', c: 'cc', n: 'Coiffure' }, { k: 'ha', c: 'hc', n: 'Haut' }, { k: 've', c: 'vc', n: 'Veste' }, { k: 'ba', c: 'bc', n: 'Bas' },
    { k: 'ch', c: 'sc', n: 'Pieds' }, { k: 'cp', c: 'pc', n: 'Chapeau' }, { k: 'lu', c: 'lc', n: 'Lunettes' }, { k: 'sa', c: 'ac', n: 'Sac' }
  ];
  /* id, nom, prix (0 = fourni), forme 3D, couleur d'origine ; x : détails d'affichage ; g : comment on le gagne (s succès, m mission, f nombre de défis photo) */
  function el(id, n, prix, forme, col, x, g) { return { id: id, n: n, prix: prix, forme: forme, col: col, x: x || {}, g: g || null }; }
  var CATALOGUE = {
    co: [
      el('c-degrade', 'Dégradé du port', 0, 'degrade', '#1A1210'), el('c-court', 'Coupe courte', 0, 'court', '#2E1D14'), el('c-rase', 'Boule à zéro', 0, 'rase', '#1A1210'), el('c-long', 'Cheveux longs', 0, 'long', '#4A2D1A'), el('c-carre', 'Carré net', 0, 'carre', '#17110F'),
      el('c-chignon', 'Chignon pratique', 150, 'chignon', '#6A4526'), el('c-queue', 'Queue haute', 180, 'queue', '#74321C'), el('c-tresses', 'Tresses fines', 250, 'tresses', '#17110F'), el('c-volume', 'Grand nuage', 250, 'volume', '#1E1512'), el('c-boucles', 'Boucles salées', 300, 'boucles', '#9A7040'), el('c-crete', 'Crête d’écume', 600, 'crete', '#1C6E68')
    ],
    ha: [
      el('h-uni', 'T-shirt uni', 0, 'tshirt', '#DAD3C2'), el('h-debardeur', 'Débardeur', 120, 'debardeur', '#B9B4AA'), el('h-marin', 'Marinière', 180, 'tshirt', '#D8D2C4', { m: 1, c2: '#22304A' }), el('h-docker', 'Maillot des dockers', 220, 'tshirt', '#1C6E68', { m: 4, c2: '#C9962E' }),
      el('h-carreaux', 'Chemise à carreaux', 320, 'chemise', '#B8283A', { m: 3, c2: '#20242E' }), el('h-fleurs', 'Chemise à fleurs', 350, 'chemise', '#2D6FA8', { m: 2, c2: '#E3C04B' }), el('h-pois', 'Chemise à pois', 380, 'chemise', '#6B3FA0', { m: 7, c2: '#D8D2C4' }),
      el('h-robe', 'Robe d’été', 450, 'robe', '#C8642A', { c2: '#D8D2C4', robe: 1 }), el('h-robefleurs', 'Robe de guinguette', 620, 'robe', '#22304A', { m: 2, c2: '#D88AA0', robe: 1 })
    ],
    ve: [
      el('v-aucune', 'Sans veste', 0, null, null), el('v-vague', 'Blouson à la vague', 0, 'veste', '#FF3D8B', { m: 5, joueur: 1 }), el('v-capuche', 'Sweat des quais', 480, 'sweat', '#5A5A60'), el('v-blouson', 'Blouson uni', 700, 'veste', '#8A5A36'), el('v-cire', 'Ciré du port', 900, 'manteau', '#C9962E', { c2: '#6B4A12' }),
      el('v-doudoune', 'Doudoune de l’hiver doux', 1200, 'doudoune', '#2D6FA8'), el('v-manteau', 'Manteau de brume', 2400, 'manteau', '#33323E', { c2: '#17171E' }),
      el('v-sauvetage', 'Gilet de sauvetage', -1, 'sauvetage', '#D8641E', null, { s: 'plouf' }), el('v-gala', 'Veste du sommet', -1, 'veste', '#2A1C36', { c2: '#D0A03A' }, { m: 'a3h' }), el('v-fanfare', 'Veste de fanfare', -1, 'fanfare', '#B8283A', { c2: '#C9962E' }, { m: 'a4m7' })
    ],
    ba: [
      el('b-jean', 'Jean brut', 0, 'pantalon', '#18213A'), el('b-short', 'Short de plage', 150, 'short', '#5F6B4C'), el('b-jupe', 'Jupe plissée', 300, 'jupe', '#22304A'), el('b-cargo', 'Pantalon à poches', 380, 'cargo', '#6E6350'), el('b-salopette', 'Salopette d’atelier', 420, 'salopette', '#2B4A66'), el('b-chic', 'Pantalon de costume', 600, 'pantalon', '#1C1D26')
    ],
    ch: [
      el('s-baskets', 'Baskets claires', 0, null, '#D6D2C8', { sem: '#D8D4CA' }), el('s-montantes', 'Montantes', 350, 'montantes', '#B8283A', { sem: '#D8D4CA' }), el('s-ville', 'Souliers vernis', 450, null, '#15151B', { sem: '#3A2416' }), el('s-bottes', 'Bottes de pluie', 500, 'bottes', '#C9962E', { sem: '#2A2B34' }),
      el('s-palmes', 'Palmes de ville', -1, 'palmes', '#1F7A8C', { sem: '#1F7A8C' }, { f: 5 }), el('s-or', 'Baskets plaquées or', -1, null, '#D0A03A', { sem: '#E8C35A' }, { s: 'or10' })
    ],
    cp: [
      el('p-aucun', 'Tête nue', 0, null, null), el('p-bandana', 'Bandana', 140, 'bandana', '#B8283A'), el('p-bonnet', 'Bonnet', 160, 'bonnet', '#1C6E68'), el('p-casquette', 'Casquette', 180, 'casquette', '#22304A'), el('p-bob', 'Bob de pêcheur', 200, 'bob', '#5F6B4C'), el('p-paille', 'Chapeau de paille', 240, 'chapeau', '#B08D55'), el('p-casque', 'Casque à visière', 900, 'casque', '#B9B4AA'),
      el('p-chantier', 'Casque de chantier', -1, 'chantier', '#C98A1E', null, { m: 'a4m1' }), el('p-forme', 'Haut-de-forme', -1, 'hautdeforme', '#1B1424', null, { s: 'million' }), el('p-mouette', 'Mouette de compagnie', -1, 'mouette', '#D8D4CA', { fixe: 1 }, { f: 8 }), el('p-couronne', 'Couronne de tôle', -1, 'couronne', '#D0A03A', null, { s: 'quartiers' })
    ],
    lu: [
      el('l-aucune', 'Sans lunettes', 0, null, null), el('l-noires', 'Lunettes noires', 200, 'lunettes', '#15161C'), el('l-rondes', 'Lunettes rondes', 260, 'rondes', '#B0802F'), el('l-masque', 'Masque de plongée', 340, 'masque', '#1F7A8C'), el('l-etoiles', 'Lunettes étoiles', -1, 'etoiles', '#D8386E', null, { f: 3 })
    ],
    sa: [
      el('a-aucun', 'Mains libres', 0, null, null), el('a-banane', 'Sac banane', 190, 'banane', '#6B3FA0'), el('a-sacoche', 'Sacoche', 220, 'jsacoche', '#5B3A22'), el('a-dos', 'Sac à dos', 260, 'jsacdos', '#26303F'), el('a-bouee', 'Bouée canard', -1, 'bouee', '#D9A21E', { fixe: 1 }, { s: 'voisin' })
    ]
  };
  var IT = Object.create(null), NB = 0; RAYONS.forEach(function (r) { CATALOGUE[r.k].forEach(function (e) { e.k = r.k; IT[e.id] = e; if (e.forme || e.k === 'ch') NB++; }); });
  var COULEURS = [['Rose néon', '#FF3D8B'], ['Brique', '#B8283A'], ['Corail', '#C8642A'], ['Moutarde', '#C9962E'], ['Kaki', '#5F6B4C'], ['Sapin', '#1F6B4C'], ['Lagune', '#1C6E68'], ['Azur', '#2D6FA8'], ['Marine', '#22304A'], ['Violet', '#6B3FA0'], ['Havane', '#8A5A36'], ['Craie', '#B9B4AA'], ['Ardoise', '#5A5A60'], ['Nuit', '#1C1D26']];
  var CHEVEUX = [['Noir', '#17110F'], ['Châtain', '#4A2D1A'], ['Noisette', '#6A4526'], ['Sable', '#9A7040'], ['Paille', '#B79A62'], ['Roux', '#74321C'], ['Gris', '#7D7A78'], ['Lagune', '#1C6E68'], ['Rose néon', '#C2326E'], ['Violet', '#5A3A8C']];
  var TEINTS = ['#FFDBAC', '#F1C27D', '#E0AC69', '#C68642', '#A9693A', '#8D5524', '#6B3F1D', '#4A2B18'];
  var MORPHOS = [
    { n: 'Menue', gros: 0.92, epa: 0.9, han: 0.98, ven: 0.96, mem: 0.88 }, { n: 'Élancée', gros: 0.96, epa: 0.98, han: 0.95, ven: 0.94, mem: 0.94 }, { n: 'Médiane', gros: 1.04, epa: 1.07, han: 0.98, ven: 0.97, mem: 1.04 },
    { n: 'Athlétique', gros: 1.09, epa: 1.16, han: 0.98, ven: 0.96, mem: 1.14 }, { n: 'Ronde', gros: 1.2, epa: 1.02, han: 1.12, ven: 1.16, mem: 1.06 }, { n: 'Costaude', gros: 1.27, epa: 1.16, han: 1.08, ven: 1.1, mem: 1.2 }
  ];
  var TAILLES = [['Petite', 0.94], ['Moyenne', 1.01], ['Grande', 1.07]];
  var DEFAUT = { co: 'c-degrade', cc: -1, ha: 'h-uni', hc: -1, ve: 'v-vague', vc: -1, ba: 'b-jean', bc: -1, ch: 's-baskets', sc: -1, cp: 'p-aucun', pc: -1, lu: 'l-aucune', lc: -1, sa: 'a-aucun', ac: -1, mo: 2, ta: 1, pe: 2 };

  /* ================= tenue ================= */
  function entier(v, min, max, d) { v = Math.round(+v); return v >= min && v <= max ? v : d; }
  /* Tenue valide à coup sûr (données venues d'une sauvegarde ou du réseau). */
  function tenue(t) {
    t = t || {}; var o = {};
    RAYONS.forEach(function (r) { var e = typeof t[r.k] === 'string' && Object.prototype.hasOwnProperty.call(IT, t[r.k]) ? IT[t[r.k]] : null; o[r.k] = e && e.k === r.k ? e.id : DEFAUT[r.k]; o[r.c] = entier(t[r.c], -1, (r.k === 'co' ? CHEVEUX : COULEURS).length - 1, -1); });
    o.mo = entier(t.mo, 0, MORPHOS.length - 1, DEFAUT.mo); o.ta = entier(t.ta, 0, TAILLES.length - 1, DEFAUT.ta); o.pe = entier(t.pe, 0, TEINTS.length - 1, DEFAUT.pe); return o;
  }
  function code(t) { var s = '', k; for (k in DEFAUT) s += t[k] + ','; return s; }
  var CODE0 = code(DEFAUT);
  function neuve() { return { v: 1, t: tenue(null), a: [], ph: {}, n: 0 }; }
  function nettoyer(g) {
    var o = neuve(), k; if (!g || typeof g !== 'object') return o;
    if (Array.isArray(g.a)) g.a.forEach(function (id) { if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(IT, id) && IT[id].prix !== 0 && o.a.indexOf(id) < 0) o.a.push(id); });
    if (g.ph) for (k in DP) if (g.ph[k] > 0) o.ph[k] = Math.round(g.ph[k]);
    o.n = Math.max(0, Math.round(+g.n || 0)); o.t = tenue(g.t);
    RAYONS.forEach(function (r) { if (!possede(o, o.t[r.k])) { o.t[r.k] = DEFAUT[r.k]; o.t[r.c] = -1; } }); return o;
  }
  /* Même personne, deux sauvegardes (solo et coop) : on réunit les armoires, la première tenue est gardée. */
  function fusion(a, b) { if (!a) return b ? nettoyer(b) : null; if (!b) return nettoyer(a); var o = nettoyer(a), p = nettoyer(b), k; p.a.forEach(function (id) { if (o.a.indexOf(id) < 0) o.a.push(id); }); for (k in p.ph) if (!o.ph[k]) o.ph[k] = p.ph[k]; if (code(o.t) === CODE0) o.t = p.t; return o; }
  function possede(g, id) { var e = IT[id]; return !!e && (e.prix === 0 || g.a.indexOf(id) >= 0); }
  function gagne(st, e) { // condition remplie ?
    var g = e.g; if (!g) return false;
    return g.s ? !!(st.vie && st.vie.succes && st.vie.succes[g.s]) : g.m ? !!(st.story && st.story.done.indexOf(g.m) >= 0) : nbDefis(st.garde) >= g.f;
  }
  function comment(e) { // « Succès : Plouf »
    var g = e.g; if (!g) return ''; var S = typeof BetonVie !== 'undefined' && g.s ? BetonVie.SU[g.s] : null, M = typeof BetonEmpire !== 'undefined' && g.m ? BetonEmpire.SM[g.m] : null;
    return S ? (S.s ? 'Succès secret' : 'Succès « ' + S.n + ' »') : M ? 'Mission « ' + M.n + ' »' : g.f + ' défis photo';
  }
  function couleur(t, r) { var i = t[r.c], L = r.k === 'co' ? CHEVEUX : COULEURS, e = IT[t[r.k]]; return i >= 0 && !e.x.fixe ? L[i][1] : e.col; }

  /* ================= boutique ================= */
  function acheter(st, id) {
    var e = IT[id], g = st.garde; if (!e) return { ok: false, why: 'Article inconnu' };
    if (possede(g, id)) return { ok: false, why: 'Déjà dans ton armoire' };
    if (e.prix < 0) return { ok: false, why: 'Se gagne : ' + comment(e) };
    if (typeof BetonEco !== 'undefined' && !BetonEco.spend(st, e.prix, 'any')) return { ok: false, why: 'Il te faut ' + Core.fmt(e.prix) };
    g.a.push(id); Core.emit(st, 'vetement', { id: id, n: e.n, achat: true }); return { ok: true, id: id };
  }
  function porter(st, t) {
    t = tenue(t); for (var i = 0; i < RAYONS.length; i++) if (!possede(st.garde, t[RAYONS[i].k])) return { ok: false, why: IT[t[RAYONS[i].k]].n + ' : pas encore à toi' };
    st.garde.t = t; return { ok: true };
  }
  /* La friperie « Mouette chic » : un étal contre le pignon d’un hangar des docks, à deux rues du départ. */
  var bout = null;
  function boutique() {
    if (!V.a('friperie')) return null; // elle est à Port-Lagune
    if (bout) return bout; var c = V.city(), b = null, bd = 1e9;
    c.blds.forEach(function (q) { if (q.place || q.kind !== 'hangar' || q.x * T < c.spawn.x) return; var x = q.x * T, y = (q.y + q.h / 2) * T, d = Math.hypot(x - c.spawn.x, y - c.spawn.y); if (d < bd && V.tileAt(x - 16, y) !== V.BUILD) { bd = d; b = q; } });
    var m = b || c.blds[0]; return (bout = { id: 'friperie', n: 'Friperie Mouette chic', x: m.x * T - 21, y: (m.y + m.h / 2) * T, a: Math.PI });
  }

  /* ================= défis photo ================= */
  function vu(p, k) { return !!(p.vus && p.vus[k]); }
  var DEFIS = [
    { id: 'portrait', n: 'Belle gueule', d: 'Toi, de près et de face.', gain: 300, v: function (p) { return vu(p, 'moi') && p.dist < 62 && p.face; } },
    { id: 'roue', n: 'Tour de manège', d: 'La Grande Roue, la nuit.', gain: 400, v: function (p) { return vu(p, 'roue') && p.nuit; } },
    { id: 'statue', n: 'Deux légendes', d: 'Toi et la Statue de la Thune.', gain: 400, v: function (p) { return vu(p, 'moi') && vu(p, 'statue'); } },
    { id: 'phare', n: 'Dernière lumière', d: 'Le Phare de la Pointe au lever ou au coucher du soleil.', gain: 600, v: function (p) { return vu(p, 'phare') && p.dore; } },
    { id: 'pluie', n: 'Sous la flotte', d: 'Toi, pendant la pluie ou l’orage.', gain: 400, v: function (p) { return vu(p, 'moi') && p.pluie; } },
    { id: 'foule', n: 'Bain de foule', d: 'Au moins 5 passants sur l’image.', gain: 400, v: function (p) { return (p.gens || 0) >= 5; } },
    { id: 'police', n: 'Souriez, c’est filmé', d: 'Toi et un agent, avec 2 étoiles ou plus.', gain: 900, v: function (p) { return vu(p, 'moi') && vu(p, 'police') && p.etoiles >= 2; } },
    { id: 'oiseau', n: 'Vue de mouette', d: 'Toi, vu de très haut.', gain: 400, v: function (p) { return vu(p, 'moi') && p.haut > 150; } },
    { id: 'style', n: 'Gravure de mode', d: 'Toi, en pose, avec 4 pièces de la friperie.', gain: 700, v: function (p, st) { var g = st.garde, n = 0; RAYONS.forEach(function (r) { if (IT[g.t[r.k]].prix) n++; }); return vu(p, 'moi') && !!p.pose && n >= 4; } },
    { id: 'bolide', n: 'Sortie d’usine', d: 'Toi à côté d’une voiture, avec un filtre.', gain: 300, v: function (p) { return vu(p, 'moi') && vu(p, 'voiture') && !!p.filtre; } }
  ];
  var DP = {}; DEFIS.forEach(function (d) { DP[d.id] = d; });
  function nbDefis(g) { var n = 0; for (var k in g.ph) if (DP[k]) n++; return n; }
  /* Photo prise : renvoie les défis réussis avec elle. p : ce que voit l'appareil (rempli par l'affichage). */
  function photo(st, p) {
    p = p || {}; var g = st.garde, ok = [], gain = 0; g.n++;
    DEFIS.forEach(function (d) { if (g.ph[d.id] || !d.v(p, st)) return; g.ph[d.id] = st.day || 1; gain += d.gain; ok.push(d.id); });
    if (gain) st.money.propre += gain;
    ok.forEach(function (id) { Core.emit(st, 'defiPhoto', { id: id, n: DP[id].n, gain: DP[id].gain, fait: nbDefis(g), total: DEFIS.length }); });
    recompenses(st); return { ok: true, defis: ok, gain: gain };
  }
  function recompenses(st) {
    var g = st.garde; for (var id in IT) { var e = IT[id]; if (e.g && g.a.indexOf(id) < 0 && gagne(st, e)) { g.a.push(id); Core.emit(st, 'vetement', { id: id, n: e.n, achat: false }); } }
  }

  /* ================= état ================= */
  function init(st) { st.garde = neuve(); }
  function afterLoad(st) { st.garde = nettoyer(st.garde); }
  /* Chaque joueur, toutes les deux secondes de jeu (st.t est commun : tous les joueurs de la coop y passent). */
  function stepMe(st, dt) { if (!st.garde) init(st); if (Math.floor(st.t / 2) !== Math.floor((st.t + dt) / 2)) recompenses(st); }
  function action(st, name, a) {
    if (!st.garde) init(st);
    if (name === 'vetAchat') return acheter(st, a.id);
    if (name === 'vetPorter') return porter(st, a.t);
    if (name === 'photoPrise') return photo(st, a.p);
    return null;
  }
  return {
    RAYONS: RAYONS, CATALOGUE: CATALOGUE, IT: IT, NB: NB, COULEURS: COULEURS, CHEVEUX: CHEVEUX, TEINTS: TEINTS, MORPHOS: MORPHOS, TAILLES: TAILLES, DEFAUT: DEFAUT, CODE0: CODE0, DEFIS: DEFIS, DP: DP,
    init: init, afterLoad: afterLoad, stepMe: stepMe, action: action, neuve: neuve, nettoyer: nettoyer, fusion: fusion, tenue: tenue, code: code, possede: possede, comment: comment, couleur: couleur,
    acheter: acheter, porter: porter, boutique: boutique, photo: photo, nbDefis: nbDefis, recompenses: recompenses
  };
})();
