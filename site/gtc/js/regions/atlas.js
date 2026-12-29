/* Grand Thune City — ATLAS : le monde continu de la carte « Empire Across Eras » : dix villes décrites par des fiches, reliées par la route.
 * Le monde est UNE région (« monde ») : chaque ville est posée à sa place de la carte, des autoroutes les relient, on y roule sans chargement.
 * Une ville = une grille de blocs (une lettre par bloc), une grille de quartiers (un chiffre par bloc) et ses lieux nommés.
 * Plan généré à graine fixe tirée de l'identifiant : ne pas changer l'ordre des tirages ni les lettres d'une ville publiée, les sauvegardes
 * comptent sur les positions. Identifiants de lieux et de quartiers préfixés par ville : ils restent dans les sauvegardes, ne jamais les renommer.
 * Décor 3D : 3d/atlas-decor.js. Carte du monde : carte-monde.js. Sans DOM.
 *
 * Lettres : T tours · M immeubles · H maisons · V villa et piscine · U usine · E entrepôts · P quai à conteneurs · W eau · S plage
 *           K parc · F forêt · D rochers du désert · R repère de la ville
 */
var BetonAtlas = (function () {
  'use strict';
  var R = BetonRegions, K = R.TUILES, T = R.T, P = R.P;

  /* x, y : place sur la carte du monde (site/gtc/img/monde.jpg), de 0 à 1. mer : côtés de la ville qui donnent sur la mer (n s e o).
   * (mer sert à creuser la côte le long de ces côtés)
 * lieux : [suffixe, type, nom, bloc x, bloc y, emplacement 0-3 (haut gauche, haut droit, bas gauche, bas droit)]. */
  /** @type {any[]} */
  var VILLES = [
    {
      id: 'grand-thune', p: 'gtc', n: 'Grand Thune City', x: 0.484, y: 0.417, majeure: true, amb: 'metropole', mer: '',
      dit: 'La ville majeure : sièges sociaux, gratte-ciel et argent qui ne dort jamais.',
      q: [['Les Sommets', 'centre', '#3A3F4E', '#7C74B8'], ['Faubourg Doré', 'banlieue', '#5B6650', '#9DB87F'], ['Les Forges', 'industrie', '#4E4A46', '#C49A5B'], ['Belvédère', 'villas', '#4F7A46', '#C3E0A8']],
      blocs: ['VVHHMMHHUU', 'VKHMMMMHEE', 'HHMTTTTMEU', 'HMTTTTTTMM', 'MMTTRTTTMH', 'MMTTTTTKMH', 'HMTTTTTTMH', 'HHMTTTTMHH', 'EUHMMMMHKV', 'UUHHHHHHVV'],
      zones: ['3331111122', '3311111122', '1100000022', '1000000001', '1000000001', '1000000001', '1000000001', '1110000111', '2211111133', '2211111133'],
      depart: [5, 6],
      lieux: [['ho', 'hopital', 'Clinique Haute-Couronne', 3, 1, 0], ['po', 'police', 'Hôtel de police central', 6, 7, 1], ['s1', 'shop', 'Galerie Sémaphore', 5, 5, 2], ['s2', 'shop', 'Comptoir des Sommets', 4, 3, 1], ['s3', 'shop', 'Armurerie Pavois', 2, 6, 3],
        ['dr', 'drop', 'Atelier Soupape', 8, 2, 0], ['pl', 'planque', 'Studio sous les toits', 5, 7, 0], ['ga', 'garage', 'Garage Trois-Portes', 1, 3, 2], ['ma', 'maison', 'Maison du Faubourg', 1, 7, 1], ['vi', 'villa', 'Villa Belvédère', 0, 0, 1],
        ['en', 'entrepot', 'Halle aux Grues', 9, 1, 2], ['us', 'usine', 'Fonderie Couronne', 0, 9, 0], ['fa', 'concession', 'Vitrine Carrosse & Fils', 7, 6, 3]]
    },
    {
      id: 'vice-bay', p: 'vb', n: 'Vice Bay', x: 0.66, y: 0.779, amb: 'riviera', mer: 'se',
      dit: 'Luxe, soleil et affaires : plages, tours blanches et yachts.',
      q: [['La Corniche', 'centre', '#6A6470', '#F29AB5'], ['Les Cabanes', 'banlieue', '#9C8A66', '#F4D58D'], ['Marina Corail', 'port', '#6B7076', '#4FA8C9'], ['Les Terrasses', 'villas', '#5C8A52', '#B8E0A0']],
      blocs: ['VVHHHHMV', 'VKHMMHMM', 'HMMTTMKH', 'HMTTRTMH', 'MTTTTTTM', 'MTTTTMWW', 'MKTTTMWW', 'SSSSSSSS'],
      zones: ['33111100', '33110000', '11000000', '11000000', '00000000', '00000022', '00000022', '11111111'],
      depart: [3, 6],
      lieux: [['ho', 'hopital', 'Clinique des Palmes', 1, 3, 0], ['po', 'police', 'Poste de la Corniche', 6, 2, 1], ['s1', 'shop', 'Perles du Lagon', 3, 4, 2], ['s2', 'shop', 'Change Soleil', 5, 6, 0], ['s3', 'shop', 'Armurerie Marlin', 0, 4, 3],
        ['dr', 'drop', 'Cale du Ponant', 5, 5, 1], ['pl', 'planque', 'Cabine des Cabanes', 3, 1, 2], ['ga', 'garage', 'Garage Alizé', 0, 2, 1], ['ma', 'maison', 'Maison Pastel', 2, 0, 2], ['vi', 'villa', 'Villa Mirabelle', 0, 0, 0],
        ['en', 'entrepot', 'Hangar à voiles', 7, 4, 1], ['us', 'usine', 'Ateliers Nacre', 6, 0, 3], ['fa', 'bronzage', 'Institut Peau d’Or', 2, 5, 3]]
    },
    {
      id: 'neo-kyoto', p: 'nk', n: 'Neo Kyoto', x: 0.827, y: 0.484, amb: 'neon', mer: 'e',
      dit: 'Technologie et futur : néons, pagodes et une aiguille de lumière.',
      q: [['Cœur Néon', 'centre', '#2B2540', '#B06CFF'], ['Ruelles Lanternes', 'banlieue', '#3C3048', '#FF7AA8'], ['Quais Silice', 'port', '#2E3644', '#4FD6E0']],
      blocs: ['HHKMMHMM', 'HMMTTMEM', 'KMTTTTME', 'MTTRKTMM', 'MTTKRTTM', 'HMTTTTME', 'HHMTTMEW', 'HKHMMMWW'],
      zones: ['11100022', '11000022', '10000022', '00000002', '00000022', '11000022', '11100222', '11100222'],
      depart: [3, 5],
      lieux: [['ho', 'hopital', 'Clinique Lotus', 1, 1, 0], ['po', 'police', 'Kiosque de sécurité', 5, 2, 1], ['s1', 'shop', 'Bazar des Circuits', 3, 5, 2], ['s2', 'shop', 'Change Jade', 4, 1, 3], ['s3', 'shop', 'Armurerie Katsu', 1, 4, 1],
        ['dr', 'drop', 'Atelier Cuivre', 6, 1, 0], ['pl', 'planque', 'Capsule 88', 0, 5, 1], ['ga', 'garage', 'Garage Comète Bleue', 1, 6, 2], ['ma', 'maison', 'Maison du Bambou', 0, 0, 2], ['vi', 'villa', 'Pavillon Jardin Suspendu', 7, 0, 0],
        ['en', 'entrepot', 'Entrepôt Silice', 7, 2, 3], ['us', 'usine', 'Fabrique Holo', 6, 6, 0], ['fa', 'pizzeria', 'Comptoir Ramen Lune', 2, 5, 3]]
    },
    {
      id: 'redstone', p: 'rs', n: 'Redstone City', x: 0.149, y: 0.369, amb: 'desert', mer: '',
      dit: 'Désert et opportunités : roche rouge, poussière et grande antenne.',
      q: [['Rue Principale', 'centre', '#8A6448', '#E08A4A'], ['Les Baraques', 'banlieue', '#A0724A', '#F0B070'], ['La Carrière', 'industrie', '#7A5440', '#B5553A']],
      blocs: ['DDDDDDD', 'DHHDUED', 'DHMMMUD', 'DMMMMHD', 'DHMMHHD', 'DHHHEDR', 'DDDDDDD'],
      zones: ['1111222', '1111222', '1100022', '1000011', '1100111', '1111111', '1111111'],
      depart: [3, 4],
      lieux: [['ho', 'hopital', 'Dispensaire du Mirage', 1, 2, 0], ['po', 'police', 'Bureau du shérif', 4, 3, 1], ['s1', 'shop', 'Comptoir des Prospecteurs', 2, 3, 2], ['s2', 'shop', 'Station Poussière', 4, 4, 3], ['s3', 'shop', 'Armurerie Coyote', 2, 4, 1],
        ['dr', 'drop', 'Casse de la Mesa', 5, 2, 0], ['pl', 'planque', 'Roulotte rouge', 1, 4, 2], ['ga', 'garage', 'Garage Essieu', 2, 5, 1], ['ma', 'maison', 'Ranch Ocre', 1, 1, 0], ['en', 'entrepot', 'Silo abandonné', 4, 5, 3], ['us', 'usine', 'Concasseur Redstone', 4, 1, 0], ['fa', 'laverie', 'Laverie du Cactus', 3, 2, 2]]
    },
    {
      id: 'steelport', p: 'sp', n: 'Steelport', x: 0.716, y: 0.129, amb: 'industrie', mer: 'n',
      dit: 'Industrie et puissance (région d’Ironwood) : hauts fourneaux, cuves et fumées.',
      q: [['Les Quais d’Acier', 'port', '#44494E', '#5E86A0'], ['Hauts Fourneaux', 'industrie', '#4A403A', '#C4713F'], ['Cité Ouvrière', 'banlieue', '#5A5650', '#A8A08A']],
      blocs: ['PPWPPPW', 'PEEPEEP', 'UUMMUUE', 'UUMMRUU', 'EMMMMEU', 'HHMHMHE', 'HHHHKHH'],
      zones: ['0000000', '0000000', '1100111', '1100111', '1000011', '2222221', '2222222'],
      depart: [3, 5],
      lieux: [['ho', 'hopital', 'Infirmerie Sainte-Forge', 2, 4, 0], ['po', 'police', 'Commissariat d’Ironwood', 3, 2, 1], ['s1', 'shop', 'Coopérative du Rivet', 3, 4, 2], ['s2', 'shop', 'Station Gazole', 1, 4, 3], ['s3', 'shop', 'Armurerie Enclume', 2, 3, 1],
        ['dr', 'drop', 'Cale sèche n°3', 1, 1, 0], ['pl', 'planque', 'Chambre d’ouvrier', 2, 5, 1], ['ga', 'garage', 'Garage Boulon', 5, 4, 2], ['ma', 'maison', 'Maison de briques', 0, 6, 1], ['en', 'entrepot', 'Entrepôt Laminoir', 4, 1, 3], ['us', 'usine', 'Aciérie Vieille Braise', 0, 3, 0], ['fa', 'laverie', 'Lavoir de l’Usine', 4, 5, 0]]
    },
    {
      id: 'eastbridge', p: 'eb', n: 'Eastbridge', x: 0.868, y: 0.257, amb: 'ponts', mer: 'e',
      dit: 'Les deux rives et leurs grands ponts suspendus.',
      q: [['Rive Haute', 'centre', '#55525E', '#8C7BB0'], ['Rive Basse', 'banlieue', '#5C6456', '#9DB87F'], ['Les Bassins', 'port', '#4A5258', '#5E9AB0']],
      blocs: ['HHMWMMHH', 'HMTWTMKH', 'MTTWTTMM', 'MTTWRTME', 'MTTWTTEP', 'HMTWTMEP', 'HHMWMHPW', 'HKHWHHWW'],
      zones: ['00000000', '00000000', '00000000', '00000011', '11100022', '11100022', '11100222', '11111222'],
      depart: [4, 4],
      lieux: [['ho', 'hopital', 'Hôpital des Deux-Rives', 1, 2, 0], ['po', 'police', 'Poste du Grand Pont', 4, 2, 1], ['s1', 'shop', 'Halles de l’Arche', 2, 3, 2], ['s2', 'shop', 'Change du Péage', 5, 4, 0], ['s3', 'shop', 'Armurerie Haubans', 1, 5, 3],
        ['dr', 'drop', 'Atelier sous la pile', 6, 3, 1], ['pl', 'planque', 'Loft du tablier', 2, 6, 1], ['ga', 'garage', 'Garage des Rives', 0, 3, 2], ['ma', 'maison', 'Maison de l’Écluse', 0, 0, 2], ['en', 'entrepot', 'Dépôt de la Rive', 7, 3, 3], ['us', 'usine', 'Tréfilerie Câblot', 6, 5, 0], ['fa', 'pizzeria', 'Pizzeria Les Deux Arches', 4, 5, 2]]
    },
    {
      id: 'pinecrest', p: 'pc', n: 'Pinecrest', x: 0.398, y: 0.125, amb: 'neige', mer: '',
      dit: 'Northwood d’en haut : chalets, sapins, lac gelé et sommets enneigés.',
      q: [['Le Village', 'centre', '#C9D2DC', '#B5754A'], ['Les Chalets', 'villas', '#D6DEE6', '#8FB6D0'], ['La Sapinière', 'banlieue', '#BCC8D2', '#4F8A6A']],
      blocs: ['FFFRFFF', 'FVHFHVF', 'FHMMHFF', 'FHMKMHF', 'FWHMHFF', 'FWWHHVF', 'FFFFFFF'],
      zones: ['2222222', '2111112', '2100012', '2100012', '2100012', '2111112', '2222222'],
      depart: [3, 4],
      lieux: [['ho', 'hopital', 'Refuge médical', 2, 2, 0], ['po', 'police', 'Gendarmerie des Cimes', 4, 2, 1], ['s1', 'shop', 'Épicerie du Col', 3, 4, 0], ['s2', 'shop', 'Location Luge & Ski', 4, 3, 2], ['s3', 'shop', 'Armurerie du Trappeur', 2, 3, 1],
        ['dr', 'drop', 'Grange aux moteurs', 4, 5, 1], ['pl', 'planque', 'Cabane du bûcheron', 2, 4, 3], ['ga', 'garage', 'Garage Chasse-neige', 1, 3, 2], ['ma', 'maison', 'Chalet Sapinette', 1, 2, 0], ['vi', 'villa', 'Grand Chalet des Aigles', 5, 1, 1], ['en', 'entrepot', 'Scierie fermée', 4, 4, 3], ['fa', 'bronzage', 'Sauna Bougie', 3, 2, 2]]
    },
    {
      id: 'riverview', p: 'rv', n: 'Riverview', x: 0.113, y: 0.163, amb: 'lacs', mer: 'o',
      dit: 'Northwood d’en bas : lacs, forêts, moulins et vieilles pierres.',
      q: [['Vieux Bourg', 'centre', '#6E6A58', '#B58A5A'], ['Les Étangs', 'banlieue', '#4F7048', '#6FB58A'], ['Bois Dormant', 'villas', '#41603C', '#3F7E4F']],
      blocs: ['FFFHFFF', 'FVWHHVF', 'HWWMMHF', 'HHMRMWW', 'FHMMHWW', 'FVHHWHF', 'FFHFFFF'],
      zones: ['2222222', '2211122', '1110012', '1100011', '2100111', '2211111', '2211222'],
      depart: [3, 4],
      lieux: [['ho', 'hopital', 'Hospice des Saules', 3, 2, 0], ['po', 'police', 'Poste du bailli', 4, 3, 1], ['s1', 'shop', 'Marché couvert', 2, 4, 1], ['s2', 'shop', 'Pêche & Appâts', 1, 3, 3], ['s3', 'shop', 'Armurerie du Garde', 4, 4, 2],
        ['dr', 'drop', 'Hangar de la roue', 5, 2, 0], ['pl', 'planque', 'Barque retournée', 1, 4, 2], ['ga', 'garage', 'Garage Gué', 3, 5, 0], ['ma', 'maison', 'Maison du Meunier', 0, 2, 1], ['vi', 'villa', 'Manoir des Étangs', 1, 1, 0], ['en', 'entrepot', 'Grenier à sel', 0, 3, 3], ['fa', 'pizzeria', 'Auberge du Brochet', 3, 1, 2]]
    },
    {
      id: 'port-santos', p: 'ps', n: 'Port Santos', x: 0.206, y: 0.736, amb: 'port', mer: 'so',
      dit: 'Le grand port : grues géantes, conteneurs et maisons de toutes les couleurs.',
      q: [['La Criée', 'centre', '#665E58', '#E0785A'], ['Les Terminaux', 'port', '#4C5258', '#3D7EA6'], ['La Butte', 'banlieue', '#7A6A52', '#D0B060']],
      blocs: ['HHHHVHH', 'HHHMHHK', 'HMMMMHE', 'MMTMMEU', 'EMMEEEU', 'PEPPRPP', 'WPWPPWP'],
      zones: ['2222222', '2222222', '2000021', '0000011', '1001111', '1111111', '1111111'],
      depart: [3, 3],
      lieux: [['ho', 'hopital', 'Hôpital des Marins', 2, 2, 0], ['po', 'police', 'Capitainerie de police', 4, 3, 1], ['s1', 'shop', 'Halle aux poissons', 3, 4, 0], ['s2', 'shop', 'Change des Escales', 1, 3, 2], ['s3', 'shop', 'Armurerie Harpon', 2, 4, 3],
        ['dr', 'drop', 'Entrepôt sans numéro', 3, 5, 0], ['pl', 'planque', 'Cabine de quart', 1, 2, 1], ['ga', 'garage', 'Garage Amarre', 0, 3, 2], ['ma', 'maison', 'Maison Citron', 1, 0, 3], ['en', 'entrepot', 'Dock 27', 5, 4, 0], ['us', 'usine', 'Conserverie Sardane', 6, 3, 1], ['fa', 'laverie', 'Lavomatic des Équipages', 4, 2, 2]]
    },
    {
      id: 'oceanview', p: 'ov', n: 'Oceanview', x: 0.365, y: 0.572, amb: 'balneaire', mer: 's',
      dit: 'Bord de mer tranquille : pavillons, plage, ponton et phare.',
      q: [['La Promenade', 'centre', '#8A8272', '#E8B070'], ['Les Pavillons', 'banlieue', '#5E8250', '#9DD08A'], ['Cap Tranquille', 'villas', '#55804A', '#C8E6A8']],
      blocs: ['VHHHHVV', 'HHKHHHV', 'HHHMHHH', 'HHMMMKH', 'HMMKMMH', 'MMMMMHR', 'SSSSSSS'],
      zones: ['2111122', '1111122', '1111111', '1100011', '1000001', '0000002', '0000000'],
      depart: [3, 5],
      lieux: [['ho', 'hopital', 'Maison de santé Embruns', 2, 3, 0], ['po', 'police', 'Poste de plage', 4, 4, 2], ['s1', 'shop', 'Glaces & Bouées', 3, 5, 2], ['s2', 'shop', 'Superette des Galets', 2, 2, 1], ['s3', 'shop', 'Armurerie du Phare', 5, 4, 3],
        ['dr', 'drop', 'Hangar à pédalos', 1, 4, 0], ['pl', 'planque', 'Chambre chez l’habitant', 2, 4, 3], ['ga', 'garage', 'Garage Marée Basse', 0, 3, 1], ['ma', 'maison', 'Pavillon Coquillage', 1, 1, 2], ['vi', 'villa', 'Villa Grand Large', 6, 0, 1], ['en', 'entrepot', 'Remise aux filets', 5, 2, 0], ['fa', 'pizzeria', 'Crêperie du Môle', 4, 5, 3]]
    }
  ];
  /* Port-Lagune n'est pas sur l'image : on la place sur les îlots du sud. */
  var DEPART = { id: 'port-lagune', n: 'Port-Lagune', x: 0.43, y: 0.835, dit: 'Là où tout a commencé, sur ses îles.' };
  var PAR = {};
  VILLES.forEach(function (v) { PAR[v.id] = v; });

  function graine(s) { var h = 2166136261, i; for (i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  var TOITS = {
    metropole: ['#3E4A5E', '#4A5A70', '#2F6272', '#5A5264', '#6A7280'], riviera: ['#C9C4B8', '#B8A89A', '#A8BCC0', '#C4A0A0'], neon: ['#3A2F55', '#27364E', '#44304A', '#1F4050'],
    desert: ['#9A5A3A', '#B0764A', '#8A4A34', '#A08060'], industrie: ['#6A6258', '#5A5048', '#7A5A44', '#54585C'], ponts: ['#6A4A44', '#4A5266', '#706054', '#3F5A5E'],
    neige: ['#6A3A2E', '#4A3A34', '#5A2E2A', '#3A4A40'], lacs: ['#8A3E30', '#6A4A34', '#4A5A48', '#7A5A3A'], port: ['#4C6A7A', '#8A4A3A', '#5A6670', '#7A6A40'], balneaire: ['#B05A40', '#4A7A90', '#C08A50', '#8A5060']
  };
  var MURS = {
    metropole: ['#8FA6BE', '#7A8FA8', '#A8B4C4', '#6C7C98', '#B0A89A'], riviera: ['#C8C4BA', '#C9B4AA', '#B8C8CC', '#C9C0A0', '#C0AAB8'], neon: ['#5A4E80', '#3E5478', '#6A4670', '#305A70'],
    desert: ['#B07A50', '#C09060', '#9A6444', '#B8946C'], industrie: ['#8A5A46', '#76665A', '#6E6A66', '#8A7058'], ponts: ['#9A6A58', '#8A8478', '#707C90', '#A89880'],
    neige: ['#8A5A3A', '#9A6A44', '#70503A', '#A89078'], lacs: ['#B0A488', '#9A7A5A', '#A89A80', '#8A8C74'], port: ['#C0604A', '#C89A40', '#4A90A8', '#70986A', '#B87090'], balneaire: ['#C4B89A', '#B0C0C4', '#C9A890', '#A8C0A8', '#C4A0A8']
  };
  var CONT = ['#B63440', '#C47A3A', '#23786E', '#3A6484', '#B89A40', '#6E4A94'];

  /** @param {any} v fiche de ville @param {any} f fiche de région */
  function construire(v, f) {
    var NB = f.NB, W = f.W, H = W, rnd = BetonCore.makeRng(graine(v.id)), tiles = new Uint8Array(W * H), dist = new Uint8Array(W * H);
    var blds = [], trees = [], lamps = [], places = [], props = {}, decos = [], parking = [], docks = [], x, y, bx, by, i;
    var toits = TOITS[v.amb], murs = MURS[v.amb], nommes = {};
    function pris(t) { return t[Math.floor(rnd() * t.length) % t.length]; }
    function set(tx, ty, val) { tiles[ty * W + tx] = val; }
    function zone(cx, cy, w, h, val) { for (var j = 0; j < h; j++) for (var k = 0; k < w; k++) set(cx + k, cy + j, val); }
    function arbre(tx, ty, r, k) { trees.push({ x: tx * T, y: ty * T, r: r, k: k || '' }); }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      tiles[y * W + x] = x % P < 2 || y % P < 2 ? K.ROAD : K.WALK;
      dist[y * W + x] = +v.zones[Math.min(NB - 1, Math.floor(y / P))][Math.min(NB - 1, Math.floor(x / P))];
    }
    v.lieux.forEach(function (l) { nommes[l[3] + ',' + l[4] + ',' + l[5]] = { id: v.p + '_' + l[0], type: l[1], name: l[2] }; });
    function bati(rx, ry, rw, rh, z, d, kind, o) {
      var b = { x: rx, y: ry, w: rw, h: rh, z: z, d: d, kind: kind, roof: pris(toits), wall: pris(murs), seed: Math.floor(rnd() * 1e6) };
      if (o) for (var k in o) b[k] = o[k];
      zone(rx, ry, rw, rh, K.BUILD); blds.push(b); return b;
    }
    function porte(p, rx, ry, rw, rh, lx, ly, d) { // porte sur le trottoir, place de stationnement sur la voie voisine
      var cx = rx + rw / 2, cy = ry + rh / 2, door = ry === ly ? [Math.floor(cx), ly - 1] : ry + rh === ly + 10 ? [Math.floor(cx), ly + 10] : rx === lx ? [lx - 1, Math.floor(cy)] : [lx + 10, Math.floor(cy)];
      var def = { id: p.id, type: p.type, name: p.name, d: d, bld: blds.length - 1, door: { x: (door[0] + 0.5) * T, y: (door[1] + 0.5) * T }, center: { x: cx * T, y: cy * T } };
      places.push(def); props[p.id] = def;
      var px = def.door.x, py = def.door.y, a = 0;
      if (door[1] === ly + 10) { py = (ly + 11.75) * T; }
      else if (door[1] === ly - 1) { py = (ly - 2.75) * T; a = Math.PI; }
      else if (door[0] === lx - 1) { px = (lx - 2.75) * T; a = -Math.PI / 2; }
      else { px = (lx + 11.75) * T; a = Math.PI / 2; }
      parking.push({ id: 'pk_' + p.id, x: px + Math.cos(a) * 40, y: py + Math.sin(a) * 40, a: a });
    }
    function sol(c, lx, ly) {
      zone(lx, ly, 10, 10, c === 'W' ? K.WATER : 'HVKFDS'.indexOf(c) >= 0 ? K.GRASS : K.PLAZA);
    }
    var QUAD = [[0, 0], [6, 0], [0, 6], [6, 6]];
    for (by = 0; by < NB; by++) for (bx = 0; bx < NB; bx++) {
      var c = v.blocs[by][bx], lx = bx * P + 3, ly = by * P + 3, d = f.ordre[+v.zones[by][bx]], si, noms = [];
      for (si = 0; si < 4; si++) if (nommes[bx + ',' + by + ',' + si]) noms.push(si);
      sol(c, lx, ly);
      [[-1, -1], [10, -1], [-1, 10], [10, 10]].forEach(function (q) { lamps.push({ x: (lx + q[0] + 0.5) * T + (q[0] < 0 ? -9 : 9), y: (ly + q[1] + 0.5) * T + (q[1] < 0 ? -9 : 9) }); }); // près du bord : les passants longent sans les traverser
      if (noms.length) { // un bloc avec une enseigne : quatre parcelles, quel que soit le bloc
        for (si = 0; si < 4; si++) {
          var p = nommes[bx + ',' + by + ',' + si], q = QUAD[si], maison = 'HVFDS'.indexOf(c) >= 0, haut = c === 'T' && !p;
          if (p) { bati(lx + q[0], ly + q[1], 4, 4, maison ? 34 : 46 + rnd() * 26, d, 'shop', { place: p.id, name: p.name }); porte(p, lx + q[0], ly + q[1], 4, 4, lx, ly, d); }
          else if (maison) bati(lx + q[0], ly + q[1], 4, 4, 28 + rnd() * 18, d, 'house');
          else bati(lx + (q[0] ? 5 : 0), ly + (q[1] ? 5 : 0), 5, 5, haut ? 90 + rnd() * 110 : 40 + rnd() * 55, d, haut ? 'tower' : 'bloc');
        }
        if ('HVFDS'.indexOf(c) >= 0) for (i = 0; i < 4; i++) arbre(lx + 4.3 + rnd() * 1.4, ly + 0.6 + rnd() * 8.8, 10 + rnd() * 6);
        continue;
      }
      if (c === 'T') {
        [[0, 0], [5, 0], [0, 5], [5, 5]].forEach(function (s) {
          var rentre = rnd() < 0.4 ? 1 : 0, haute = v.majeure ? 100 + rnd() * 190 : 85 + rnd() * 140;
          bati(lx + s[0] + (rentre && s[0] ? 1 : 0), ly + s[1] + (rentre && s[1] ? 1 : 0), 5 - rentre, 5 - rentre, haute, d, 'tower');
        });
      } else if (c === 'M') {
        if (rnd() < 0.5) { bati(lx, ly, 10, 4, 42 + rnd() * 50, d, 'bloc'); bati(lx, ly + 6, 4, 4, 34 + rnd() * 40, d, 'bloc'); bati(lx + 6, ly + 6, 4, 4, 34 + rnd() * 70, d, 'bloc'); }
        else QUAD.forEach(function (s) { bati(lx + s[0], ly + s[1], 4, 4, 30 + rnd() * 66, d, 'bloc'); });
      } else if (c === 'H') {
        QUAD.forEach(function (s) { bati(lx + s[0], ly + s[1], 4, 4, 26 + rnd() * 18, d, 'house'); });
        for (i = 0; i < 5; i++) arbre(lx + 4.3 + rnd() * 1.4, ly + 0.6 + rnd() * 8.8, 9 + rnd() * 8);
      } else if (c === 'V') {
        bati(lx + 2, ly, 6, 5, 44 + rnd() * 14, d, 'villa');
        zone(lx + 3, ly + 6, 4, 2, K.WATER); decos.push({ k: 'pool', x: (lx + 3) * T, y: (ly + 6) * T, w: 4 * T, h: 2 * T });
        for (i = 0; i < 10; i++) { var vx = lx + 0.5 + rnd() * 9, vy = ly + 0.5 + rnd() * 9; if (vx > lx + 1.6 && vx < lx + 8.4 && vy < ly + 8.6) continue; arbre(vx, vy, 12 + rnd() * 8); }
      } else if (c === 'U') {
        bati(lx, ly + 3, 10, 7, 60 + rnd() * 40, d, 'factory');
        decos.push({ k: 'chimney', x: (lx + 2) * T, y: (ly + 1.5) * T }); decos.push({ k: 'chimney', x: (lx + 7.5) * T, y: (ly + 1.5) * T });
      } else if (c === 'E') {
        bati(lx, ly, 10, 4, 42 + rnd() * 26, d, 'warehouse'); bati(lx, ly + 6, 10, 4, 42 + rnd() * 26, d, 'warehouse');
      } else if (c === 'P') {
        bati(lx, ly, 10, 3, 40, d, 'hangar');
        for (var rang = 5; rang < 10; rang += 2) for (var cx2 = 0; cx2 < 10;) {
          var len = rnd() < 0.5 ? 2 : 3; if (cx2 + len > 10) break;
          if (rnd() < 0.8) bati(lx + cx2, ly + rang, len, 1, 20 + Math.floor(rnd() * 3) * 14, d, 'container', { roof: pris(CONT), wall: '#20252B' });
          cx2 += len + (rnd() < 0.4 ? 1 : 0);
        }
        decos.push({ k: 'crane', x: (lx + 8.5) * T, y: (ly + 4) * T, a: rnd() * 6.28 });
      } else if (c === 'K') {
        for (y = 0; y < 10; y++) for (x = 0; x < 10; x++) if (x === 4 || x === 5 || y === 4 || y === 5) set(lx + x, ly + y, K.PLAZA);
        decos.push({ k: 'fountain', x: (lx + 5) * T, y: (ly + 5) * T });
        for (i = 0; i < 18; i++) { var tx = lx + 0.6 + rnd() * 8.8, ty = ly + 0.6 + rnd() * 8.8; if (Math.abs(tx - lx - 5) < 1.6 || Math.abs(ty - ly - 5) < 1.6) continue; arbre(tx, ty, 12 + rnd() * 10); }
      } else if (c === 'F') {
        for (i = 0; i < 26; i++) arbre(lx + 0.5 + rnd() * 9, ly + 0.5 + rnd() * 9, 11 + rnd() * 13);
      } else if (c === 'D') {
        var nr = 1 + Math.floor(rnd() * 2);
        for (i = 0; i < nr; i++) { var rw = 2 + Math.floor(rnd() * 3), rh = 2 + Math.floor(rnd() * 3); bati(lx + (i ? 6 : 0) + Math.floor(rnd() * (i ? 4 - rw + 1 : 4)), ly + (i ? 6 : 1) + Math.floor(rnd() * 2) - (i ? 1 : 0), rw, rh, 24 + rnd() * 90, d, 'rocher'); }
        for (i = 0; i < 6; i++) arbre(lx + 0.6 + rnd() * 8.8, ly + 4.6 + rnd() * 0.8, 8 + rnd() * 8, 'cactus');
      } else if (c === 'S') {
        for (i = 0; i < 5; i++) arbre(lx + 0.6 + rnd() * 8.8, ly + 0.5 + rnd() * 2, 14 + rnd() * 8, 'palmier');
        for (i = 0; i < 6; i++) decos.push({ k: 'parasol', x: (lx + 1 + rnd() * 8) * T, y: (ly + 3.5 + rnd() * 6) * T, c: pris(CONT) });
      } else if (c === 'R') {
        bati(lx + 2, ly + 2, 6, 6, 160, d, 'repere', { landmark: undefined, repere: v.amb });
        for (i = 0; i < 8; i++) arbre(lx + (i % 2 ? 0.8 : 9.2), ly + 0.8 + (i >> 1) * 2.7, 10);
      } else if (c === 'W') {
        decos.push({ k: 'boat', x: (lx + 3 + rnd() * 4) * T, y: (ly + 2 + rnd() * 6) * T, a: rnd() * Math.PI, c: pris(R.CAR_COLS) });
      }
    }
    var dp = v.depart, spawn = { x: (dp[0] * P + 8) * T, y: (dp[1] * P + 2.5) * T };
    /* Voitures en libre-service près du départ : sans voiture, on ne prend pas l'autoroute. */
    [[5, 0.9, 0], [11, 0.9, 0]].forEach(function (s, k) { parking.push({ id: v.p + '_pk' + k, x: (dp[0] * P + s[0]) * T, y: (dp[1] * P + 1.6) * T, a: 0 }); });
    var fin = (W) * T, milieu = (Math.floor(NB / 2) * P + 8) * T;
    if (v.mer.indexOf('n') >= 0) docks.push({ id: 'dk_' + v.p + '_n', x: milieu, y: -0.75 * T, a: 0, n: 'Ponton nord' });
    if (v.mer.indexOf('s') >= 0) docks.push({ id: 'dk_' + v.p + '_s', x: milieu, y: fin + 0.75 * T, a: 0, n: 'Ponton sud' });
    if (v.mer.indexOf('o') >= 0) docks.push({ id: 'dk_' + v.p + '_o', x: -0.75 * T, y: milieu, a: -Math.PI / 2, n: 'Ponton ouest' });
    if (v.mer.indexOf('e') >= 0) docks.push({ id: 'dk_' + v.p + '_e', x: fin + 0.75 * T, y: milieu, a: Math.PI / 2, n: 'Ponton est' });
    return { T: T, P: P, NB: NB, W: W, H: H, tiles: tiles, dist: dist, blds: blds, trees: trees, lamps: lamps, places: places, props: props, decos: decos, parking: parking, spawn: spawn, docks: docks };
  }

  /* ====================================================================== le monde
   * S : unités de jeu par pixel de la carte (monde.jpg, 947 × 705). Carré de NB blocs ; la carte occupe le haut, la mer le reste. */
  var S = 45, NB = 96, W = NB * P + 2, DIM = [947, 705], MONDE = 'monde';
  var COTE = [[95, 60], [200, 30], [330, 8], [470, 4], [580, 20], [700, 36], [770, 52], [855, 108], [912, 160], [930, 240], [918, 340], [906, 425], [880, 482], [830, 545], [760, 595], [700, 640], [655, 624], [590, 612], [535, 590], [500, 552], [478, 520], [455, 505], [428, 535], [392, 525], [340, 560], [300, 592], [222, 602], [160, 592], [128, 545], [80, 502], [58, 425], [28, 335], [22, 232], [44, 130]];
  /* Massifs infranchissables : [x, y, rayon] en pixels de la carte. */
  var MASSIFS = [[232, 34, 17], [262, 26, 20], [296, 30, 16], [330, 24, 18], [435, 28, 19], [468, 22, 22], [504, 30, 18], [540, 36, 14], [66, 196, 20], [55, 236, 17], [62, 288, 22], [86, 330, 18], [214, 196, 16], [236, 214, 13], [228, 326, 17], [92, 384, 19], [262, 326, 12],
    [878, 250, 20], [884, 290, 16], [866, 440, 19], [846, 482, 15], [560, 420, 17], [586, 440, 13], [262, 170, 15], [290, 186, 12], [640, 240, 16], [668, 258, 12]];
  /* Autoroutes : [de, côté de sortie, à, côté d'entrée, points de passage en pixels de la carte, nom]. Elles ne se croisent qu'aux villes. */
  var ROUTES = [
    ['vice-bay', 'n', 'grand-thune', 's', [[603, 472], [548, 428], [500, 388]], 'A1'],
    ['grand-thune', 'o', 'oceanview', 'n', [[383, 312], [350, 345]], 'A2'],
    ['grand-thune', 'e', 'neo-kyoto', 'o', [[560, 302], [650, 324], [710, 340]], 'A3'],
    ['grand-thune', 'o', 'redstone', 'e', [[370, 270], [300, 250], [228, 262]], 'A4'],
    ['grand-thune', 'n', 'pinecrest', 's', [[436, 210], [398, 165]], 'A5'],
    ['grand-thune', 'n', 'steelport', 's', [[512, 220], [580, 165], [660, 152]], 'A6'],
    ['redstone', 's', 'port-santos', 'n', [[150, 340], [172, 420]], 'R7'],
    ['redstone', 'n', 'riverview', 's', [[132, 200], [110, 168]], 'R8'],
    ['riverview', 'e', 'pinecrest', 'o', [[200, 92], [292, 98]], 'R9'],
    ['pinecrest', 'e', 'steelport', 'o', [[480, 80], [580, 72]], 'A10'],
    ['steelport', 'e', 'eastbridge', 'n', [[760, 92], [814, 124]], 'A11'],
    ['eastbridge', 's', 'neo-kyoto', 'n', [[812, 250], [790, 288]], 'A12'],
    ['neo-kyoto', 's', 'vice-bay', 'e', [[782, 432], [748, 512], [696, 548]], 'A13'],
    ['port-santos', 'e', 'oceanview', 'o', [[262, 500], [286, 424]], 'R14'],
    ['oceanview', 's', 'vice-bay', 'o', [[372, 478], [440, 486], [506, 500], [560, 545]], 'R15']
  ];
  var DEMI = 104, VOIES = [26, 66], ZONE = 108; // demi-largeur d'une autoroute, centres des voies, demi-bande goudronnée en tuiles

  var VD = VILLES.map(function (v, k) { // place de chaque ville, en blocs puis en unités
    var n = v.blocs.length, bx = Math.round((v.x * DIM[0] * S - n * P * T / 2) / (P * T)), by = Math.round((v.y * DIM[1] * S - n * P * T / 2) / (P * T));
    return { v: v, k: k, n: n, bx: bx, by: by, tx: bx * P, ty: by * P, x0: bx * P * T, y0: by * P * T, w: (n * P + 2) * T, base: k * 4 };
  });
  var VID = {}; VD.forEach(function (c) { VID[c.v.id] = c; });
  function zoneDe(x, y, marge) { var i, c, m = marge || 0; for (i = 0; i < VD.length; i++) { c = VD[i]; if (x >= c.x0 - m && y >= c.y0 - m && x <= c.x0 + c.w + m && y <= c.y0 + c.w + m) return c; } return null; }

  /* ---------- tracé des autoroutes : une courbe lisse échantillonnée ---------- */
  var DIRS = { n: [0, -1], s: [0, 1], o: [-1, 0], e: [1, 0] };
  var pris = {};
  function noeudRive(c, cote, vise) { // le carrefour du pourtour, de ce côté, le plus proche de la direction voulue et encore libre
    var n = c.n, i, k, ordre = [], u = cote === 'n' || cote === 's' ? (vise[0] - c.x0) / (P * T) : (vise[1] - c.y0) / (P * T); for (i = 1; i < n; i++) ordre.push(i);
    ordre.sort(function (a, b) { return Math.abs(a - u) - Math.abs(b - u); });
    for (i = 0; i < ordre.length; i++) if (!pris[c.v.id + cote + ordre[i]]) break;
    k = ordre[i % ordre.length]; pris[c.v.id + cote + k] = true;
    var ni = cote === 'o' ? 0 : cote === 'e' ? n : k, nj = cote === 'n' ? 0 : cote === 's' ? n : k;
    return { i: c.bx + ni, j: c.by + nj, x: (c.tx + ni * P + 1) * T, y: (c.ty + nj * P + 1) * T, d: DIRS[cote] };
  }
  function courbe(C) { // Catmull-Rom centripète, un point tous les 60 environ
    var out = [C[0]], i, k, q;
    for (i = 0; i < C.length - 1; i++) {
      var p0 = C[i - 1] || [2 * C[i][0] - C[i + 1][0], 2 * C[i][1] - C[i + 1][1]], p1 = C[i], p2 = C[i + 1], p3 = C[i + 2] || [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
      var t1 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 1, t2 = t1 + (Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) || 1), t3 = t2 + (Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 1);
      var n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 60));
      for (k = 1; k <= n; k++) {
        var t = t1 + (t2 - t1) * k / n, r = [0, 0];
        for (q = 0; q < 2; q++) {
          var a1 = (t1 - t) / t1 * p0[q] + t / t1 * p1[q], a2 = (t2 - t) / (t2 - t1) * p1[q] + (t - t1) / (t2 - t1) * p2[q], a3 = (t3 - t) / (t3 - t2) * p2[q] + (t - t2) / (t3 - t2) * p3[q];
          var b1 = (t2 - t) / t2 * a1 + t / t2 * a2, b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3;
          r[q] = (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2;
        }
        out.push(r);
      }
    }
    return out;
  }
  var HW = /** @type {any[][]} */ (ROUTES).map(function (l, n) {
    var a = VID[l[0]], b = VID[l[2]], pts = l[4].map(function (p) { return [p[0] * S, p[1] * S]; });
    var na = noeudRive(a, l[1], pts[0]), nb = noeudRive(b, l[3], pts[pts.length - 1]);
    var R0 = 620, C = [[na.x, na.y], [na.x + na.d[0] * R0 * 0.5, na.y + na.d[1] * R0 * 0.5], [na.x + na.d[0] * R0, na.y + na.d[1] * R0]].concat(pts, [[nb.x + nb.d[0] * R0, nb.y + nb.d[1] * R0], [nb.x + nb.d[0] * R0 * 0.5, nb.y + nb.d[1] * R0 * 0.5], [nb.x, nb.y]]);
    var P2 = courbe(C), s = [0], i; for (i = 1; i < P2.length; i++) s.push(s[i - 1] + Math.hypot(P2[i][0] - P2[i - 1][0], P2[i][1] - P2[i - 1][1]));
    return { n: n, nom: l[5], a: a, b: b, na: na, nb: nb, pts: P2, s: s, len: s[s.length - 1] };
  });
  /* Un massif ne mord jamais sur une autoroute : son rayon s'arrête avant. */
  MASSIFS.forEach(function (m) {
    var d = Infinity; HW.forEach(function (h) { h.pts.forEach(function (p) { d = Math.min(d, Math.hypot(p[0] - m[0] * S, p[1] - m[1] * S)); }); });
    m[2] = Math.max(0, Math.min(m[2], (d - 170) / S));
  });
  /* point, tangente à la distance s d'une autoroute */
  function au(h, s) {
    var a = 0, b = h.s.length - 1, m; s = Math.max(0, Math.min(h.len, s));
    while (b - a > 1) { m = (a + b) >> 1; if (h.s[m] > s) b = m; else a = m; }
    var p = h.pts[a], q = h.pts[b], l = h.s[b] - h.s[a] || 1, k = (s - h.s[a]) / l, tx = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l;
    return { x: p[0] + (q[0] - p[0]) * k, y: p[1] + (q[1] - p[1]) * k, tx: tx, ty: ty };
  }
  /* segments rangés par cases de 512, pour trouver l'autoroute sous un point */
  var CASES = {};
  HW.forEach(function (h) { for (var i = 0; i < h.pts.length - 1; i++) { var p = h.pts[i], k = Math.floor(p[0] / 512) + ',' + Math.floor(p[1] / 512); (CASES[k] || (CASES[k] = [])).push([h, i]); } });
  function surRoute(x, y, portee) { // { h, s, lat (positif à droite dans le sens du tracé), d } ou null
    var cx = Math.floor(x / 512), cy = Math.floor(y / 512), i, j, k, best = null, bd = portee || 140;
    for (i = cx - 1; i <= cx + 1; i++) for (j = cy - 1; j <= cy + 1; j++) {
      var L = CASES[i + ',' + j]; if (!L) continue;
      for (k = 0; k < L.length; k++) {
        var h = L[k][0], n = L[k][1], p = h.pts[n], q = h.pts[n + 1], dx = q[0] - p[0], dy = q[1] - p[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / l2)), ex = x - p[0] - dx * t, ey = y - p[1] - dy * t, d = Math.hypot(ex, ey);
        if (d < bd) { bd = d; var l = Math.sqrt(l2); best = { h: h, s: h.s[n] + t * l, lat: (dx * (y - p[1]) - dy * (x - p[0])) / l, d: d }; }
      }
    }
    return best;
  }
  /* Une ouverture dans la glissière extérieure tous les 1 600 : on peut quitter l'autoroute pour la campagne. */
  function ouvert(h, s) { if (s < 520 || s > h.len - 520) return true; if (s % 1600 >= 260) return false; var p = au(h, s); return surTerre(p.x, p.y); } // sur un pont au-dessus de l'eau, aucun passage
  function plan() { return BetonVille.city(); }
  function surTerre(x, y) { var tx = Math.floor(x / T), ty = Math.floor(y / T); return tx >= 0 && ty >= 0 && tx < W && ty < W && plan().terre[ty * W + tx] !== K.WATER; }
  function alea(graine) { var s = (graine * 2654435761 >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; } // le même tirage que le décor

  /* ---------- massifs : la même silhouette pour le relief dessiné et pour la collision ---------- */
  function hasard(i, j) { var h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
  function bruit(x, y) { var i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); var u = hasard(i, j), v = hasard(i + 1, j), w = hasard(i, j + 1), z = hasard(i + 1, j + 1); return u + (v - u) * a + (w - u) * b + (u - v - w + z) * a * b; }
  function rayonMassif(num) { // angle → rayon du pied du massif num
    var r = alea(404 + num * 17), ox = r() * 90, oz = r() * 90, R0 = MASSIFS[num][2] * S;
    return function (a) { return R0 * (0.8 + 0.2 * bruit(Math.cos(a) * 2.6 + ox, Math.sin(a) * 2.6 + oz)); };
  }

  /* ---------- ponts-routes : une petite route passe au-dessus de l'autoroute, on peut la prendre ----------
   * d : distance en travers de l'autoroute. Tablier à la hauteur H jusqu'à D, talus jusqu'à RL ; L : demi-largeur. */
  var PONT = { H: 72, D: 150, RL: 450, L: 36 };
  function ponts() {
    var c = plan(); if (c.ponts) return c.ponts;
    var l = c.ponts = [];
    HW.forEach(function (h) {
      for (var s = 2600; s < h.len - 1500; s += 3400) {
        var p = au(h, s), b = { h: h, s: s, x: p.x, y: p.y, tx: p.tx, ty: p.ty, nx: -p.ty, ny: p.tx };
        var libre = [-PONT.RL - 30, -PONT.D, 0, PONT.D, PONT.RL + 30].every(function (d) {
          var x = b.x + b.nx * d, y = b.y + b.ny * d, v = surRoute(x, y, 130);
          return surTerre(x, y) && !zoneDe(x, y, 80) && (!v || v.h === h) && MASSIFS.every(function (m) { return Math.hypot(x - m[0] * S, y - m[1] * S) > m[2] * S + 30; });
        });
        if (libre) l.push(b);
      }
    });
    return l;
  }
  function presDunPont(x, y, marge) { return ponts().some(function (b) { var dx = x - b.x, dy = y - b.y; return Math.abs(dx * b.nx + dy * b.ny) < PONT.RL + marge && Math.abs(dx * b.tx + dy * b.ty) < PONT.L + marge; }); }
  function pontA(h, s, marge) { return ponts().some(function (b) { return b.h === h && Math.abs(b.s - s) < marge; }); }
  /* Une voiture (ou le joueur à pied) sur un pont-route : on y entre par le pied d'un talus, les bords retiennent, z donne la hauteur.
   * e reçoit pont (numéro + 1), z et pente ; demi : demi-largeur du mobile, avant : sa demi-longueur. */
  function pont(e, demi, avant) {
    var L = ponts(), i, b, d, l, x, y;
    function ici(q) { x = e.x - q.x; y = e.y - q.y; d = x * q.nx + y * q.ny; l = x * q.tx + y * q.ty; }
    if (e.pont) { b = L[e.pont - 1]; if (b) ici(b); if (!b || Math.abs(d) > PONT.RL + avant + demi + 10 || Math.abs(l) > PONT.L + 40) { delete e.pont; delete e.z; delete e.pente; delete e.hs; b = null; } }
    if (!b) for (i = 0; i < L.length; i++) {
      ici(L[i]);
      if (Math.abs(d) > PONT.RL - 45 && Math.abs(d) <= PONT.RL + avant + demi + 8 && Math.abs(l) <= PONT.L - demi * 0.5) { e.pont = i + 1; b = L[i]; break; }
    }
    if (!b) return;
    var bord = Math.max(2, PONT.L - demi);
    if (Math.abs(l) > bord && Math.abs(d) < PONT.RL) { // parapet et flancs du talus
      var c = l > 0 ? 1 : -1, ec = l - c * bord; e.x -= b.tx * ec; e.y -= b.ty * ec; l = c * bord;
      if (e.v != null) { var fx = Math.cos(e.a), fy = Math.sin(e.a), vx = fx * e.v - fy * e.vs, vy = fy * e.v + fx * e.vs, dehors = (vx * b.tx + vy * b.ty) * c; if (dehors > 0) { vx -= b.tx * c * dehors * 1.2; vy -= b.ty * c * dehors * 1.2; e.v = (vx * fx + vy * fy) * 0.98; e.vs = (-vx * fy + vy * fx) * 0.5; } }
    }
    var k = (PONT.RL - Math.abs(d)) / (PONT.RL - PONT.D);
    e.z = PONT.H * Math.max(0, Math.min(1, k)); e.hs = e.z;
    e.pente = k > 0 && k < 1 ? -(d > 0 ? 1 : -1) * PONT.H / (PONT.RL - PONT.D) * (Math.cos(e.a) * b.nx + Math.sin(e.a) * b.ny) : 0;
    if (e.v != null && e.drv === 'player' && Math.abs(e.vol || 0) < 0.25 && Math.abs(e.v) > 30) { // volant lâché : elle reste au milieu du pont
      var axe = Math.atan2(b.ny, b.nx); if (Math.cos(e.a - axe) < 0) axe += Math.PI;
      var diff = BetonVille.angDiff(axe, e.a), signe = Math.cos(axe) * b.nx + Math.sin(axe) * b.ny >= 0 ? 1 : -1;
      if (Math.abs(diff) < 0.6) e.a += (diff + Math.max(-0.14, Math.min(0.14, l / 120)) * signe) * 0.05;
    }
  }
  /* Axe de l'autoroute sous un point (aide à la conduite). */
  function axe(x, y) { var r = surRoute(x, y, DEMI); if (!r || r.s < 300 || r.s > r.h.len - 300 || zoneDe(x, y)) return null; var p = au(r.h, r.s); return { tx: p.tx, ty: p.ty, lat: r.lat }; }

  /* ---------- mobilier solide des autoroutes et de la campagne (le décor lit les mêmes listes) ---------- */
  function cote(h, s, d) { var p = au(h, s); return { x: p.x - p.ty * d, y: p.y + p.tx * d, tx: p.tx, ty: p.ty }; }
  function portiques(h) { return [700, h.len / 2, h.len - 700].filter(function (s) { return !pontA(h, s, 200); }); }
  function affiches(h) {
    var out = [], s; for (s = 1500; s < h.len - 900; s += 2300) { var c = (s / 2300 | 0) % 2 ? 1 : -1, m = cote(h, s, c * 205); if (surTerre(m.x, m.y) && !presDunPont(m.x, m.y, 90)) out.push({ s: s, c: c, x: m.x, y: m.y }); }
    return out;
  }
  var VERGE = { desert: ['cactus', 'rocher', 'rocher', 'buisson'], neige: ['enneige', 'enneige', 'sapin', 'rocher'], sud: ['palmier', 'palmier', 'buisson', 'feuillu', 'touffe'], vert: ['feuillu', 'sapin', 'buisson', 'feuillu', 'touffe'] };
  function climatNom(x, y) { var c = climat(x, y); return c === 1 ? 'desert' : c === 2 ? 'neige' : y / S > 430 ? 'sud' : 'vert'; }
  var TRONC = { feuillu: 4.5, sapin: 4.5, enneige: 4.5, palmier: 4, cactus: 4, rocher: 7 };
  var TRONCON = 1500, CASE = 1792;
  function verge(h, s0) { // bas-côtés d'un tronçon de 1500
    var c = plan(), cle = 'v' + h.n + '/' + s0, out = (c.bois || (c.bois = {}))[cle]; if (out) return out;
    out = c.bois[cle] = []; var r = alea(h.n * 977 + Math.round(s0)), s1 = Math.min(h.len, s0 + TRONCON), s;
    for (s = s0; s < s1; s += 46) {
      if (s < 250 || s > h.len - 250) continue; var v = cote(h, s, 0);
      [-1, 1].forEach(function (k) {
        if (r() < 0.25) return; var d = 130 + r() * 190, mx = v.x - v.ty * d * k + v.tx * (r() - 0.5) * 40, my = v.y + v.tx * d * k + v.ty * (r() - 0.5) * 40;
        if (!surTerre(mx, my) || zoneDe(mx, my, 40) || BetonVille.tileAt(mx, my) !== K.GRASS) return;
        var e = VERGE[climatNom(mx, my)], a = { e: e[(r() * e.length) | 0], x: mx, y: my, ech: 0.75 + r() * 0.6, tour: r() * 6 };
        if (!presDunPont(mx, my, 40)) out.push(a);
      });
    }
    return out;
  }
  function bosquets(x0, z0) { // campagne d'une case de 1792
    var c = plan(), cle = 'b' + x0 + '/' + z0, out = (c.bois || (c.bois = {}))[cle]; if (out) return out;
    out = c.bois[cle] = []; var r = alea((x0 * 31 + z0) | 0 || 5), i, k;
    for (i = 0; i < 34; i++) {
      var x = x0 + r() * CASE, z = z0 + r() * CASE, e = VERGE[climatNom(x, z)], nb = climatNom(x, z) === 'desert' ? 1 + (r() * 3 | 0) : 2 + (r() * 6 | 0), es = e[(r() * e.length) | 0];
      for (k = 0; k < nb; k++) {
        var px = x + (r() - 0.5) * 150, pz = z + (r() - 0.5) * 150; if (BetonVille.tileAt(px, pz) !== K.GRASS || zoneDe(px, pz, 60) || surRoute(px, pz, 330)) continue;
        var a = { e: k % 3 === 2 ? e[(r() * e.length) | 0] : es, x: px, y: pz, ech: 0.8 + r() * 0.9, tour: r() * 6 };
        if (!presDunPont(px, pz, 40)) out.push(a);
      }
    }
    return out;
  }
  function planter(liste, ajouter) { liste.forEach(function (a) { var t = TRONC[a.e]; if (t) ajouter({ x: a.x, y: a.y, r: t * a.ech }); }); }
  function solidesProches(c, x, y, G) {
    var vus = G.vus, i, j;
    for (i = Math.floor((x - 260) / CASE); i <= Math.floor((x + 260) / CASE); i++) for (j = Math.floor((y - 260) / CASE); j <= Math.floor((y + 260) / CASE); j++) if (!vus[i + ':' + j]) { vus[i + ':' + j] = 1; planter(bosquets(i * CASE, j * CASE), G.ajouter); }
    var cle = Math.floor(x / 512) + '.' + Math.floor(y / 512); if (vus[cle]) return; vus[cle] = 1;
    var cx = (Math.floor(x / 512) + 0.5) * 512, cy = (Math.floor(y / 512) + 0.5) * 512;
    HW.forEach(function (h) { h.pts.forEach(function (p, n) { if (Math.abs(p[0] - cx) > 700 || Math.abs(p[1] - cy) > 700) return; var s0 = Math.floor(h.s[n] / TRONCON) * TRONCON, k = 'h' + h.n + '/' + s0; if (!vus[k]) { vus[k] = 1; planter(verge(h, s0), G.ajouter); } }); });
  }
  /* Partie des monuments qui dépasse de leur parcelle : [dx, dy, demi-largeur, demi-profondeur] ou [dx, dy, rayon]. */
  var DEBORDS = { neige: [[-130, -10, 18, 120]], lacs: [[75, 0, 35, 30]], neon: [[90, 40, 37, 37]], riviera: [[-40, 0, 72, 32]], desert: [[0, 0, 112]], port: [[-117, -30, 5], [-117, 30, 5], [-73, -30, 5], [-73, 30, 5], [73, -30, 5], [73, 30, 5], [117, -30, 5], [117, 30, 5]], balneaire: [[100, 0, 6], [180, 0, 6]] };
  function solidesFixes(c, ajouter) {
    c.blds.forEach(function (b) { if (b.kind !== 'repere') return; var x = (b.x + b.w / 2) * T, y = (b.y + b.h / 2) * T; (DEBORDS[VD[b.v].v.amb] || []).forEach(function (q) { ajouter(q.length === 3 ? { x: x + q[0], y: y + q[1], r: q[2] } : { x: x + q[0], y: y + q[1], w: q[2], h: q[3] }); }); });
    MASSIFS.forEach(function (m, num) {
      var R0 = m[2] * S, mx = m[0] * S, my = m[1] * S; if (R0 < 60) return; var ray = rayonMassif(num);
      ajouter({ x: mx, y: my, w: R0, h: R0, forme: function (x, y, r) { var dx = x - mx, dy = y - my, d = Math.hypot(dx, dy) || 1; if (d > R0 + r) return null; var p = ray(Math.atan2(dy, dx)) * 0.95 + r - d; return p > 0 ? { nx: dx / d, ny: dy / d, p: p } : null; } });
    });
    ponts().forEach(function (b) {
      [-1, 1].forEach(function (k) {
        var d = k * (PONT.D + PONT.RL) / 2; ajouter({ x: b.x + b.nx * d, y: b.y + b.ny * d, ux: b.nx, uy: b.ny, w: (PONT.RL - PONT.D) / 2, h: PONT.L }); // talus
        [-18, 18].forEach(function (l) { ajouter({ x: b.x + b.nx * k * 134 + b.tx * l, y: b.y + b.ny * k * 134 + b.ty * l, r: 11 }); }); // piles
      });
    });
    HW.forEach(function (h) {
      portiques(h).forEach(function (s) { [-118, 118].forEach(function (d) { var m = cote(h, s, d); ajouter({ x: m.x, y: m.y, r: 4 }); }); });
      affiches(h).forEach(function (a) { ajouter({ x: a.x, y: a.y, r: 5 }); });
      [-22, 22].forEach(function (d) { var m = cote(h, h.len * 0.3, 134 + d); ajouter({ x: m.x, y: m.y, r: 2 }); });
      for (var s = 3300; s < h.len - 800; s += 5200) { var e = cote(h, s + 240, 150); ajouter({ x: e.x, y: e.y, w: 16, h: 12 }); } // engin de chantier
    });
  }

  /* ---------- le plan du monde ---------- */
  var ORDRE = [], QUARTIERS = {};
  VD.forEach(function (c) { c.v.q.forEach(function (q, i) { var id = c.v.p + '_q' + i; QUARTIERS[id] = { n: c.v.n + ' · ' + q[0], i: c.base + i, genre: q[1], ground: q[2], mini: q[3] }; ORDRE[c.base + i] = id; }); for (var i = c.v.q.length; i < 4; i++) { var v = c.v.p + '_q' + i; QUARTIERS[v] = { n: c.v.n, i: c.base + i, genre: 'banlieue', ground: '#556', mini: '#889' }; ORDRE[c.base + i] = v; } });
  [['mo_campagne', 'Campagne', '#3f6a38', '#6FA060'], ['mo_desert', 'Désert Rouge', '#a8683e', '#D08850'], ['mo_neige', 'Hautes Neiges', '#c4ced8', '#DCE6EE']].forEach(function (q) { QUARTIERS[q[0]] = { n: q[1], i: ORDRE.length, genre: 'campagne', ground: q[2], mini: q[3] }; ORDRE.push(q[0]); });
  var CAMPAGNE = VD.length * 4;
  function climat(x, y) { // 0 campagne, 1 désert, 2 neige
    var px = x / S, py = y / S; if (Math.hypot((px - 140) / 150, (py - 272) / 118) < 1) return 1; return py < 132 - Math.abs(px - 380) * 0.12 && px > 190 && px < 610 ? 2 : 0;
  }
  var CARREFOURS = new Uint8Array((NB + 1) * (NB + 1));
  VD.forEach(function (c) { for (var i = 0; i <= c.n; i++) for (var j = 0; j <= c.n; j++) CARREFOURS[(c.by + j) * (NB + 1) + c.bx + i] = 1; });
  function villeDuBloc(bx, by) { for (var i = 0; i < VD.length; i++) { var c = VD[i]; if (bx >= c.bx && by >= c.by && bx < c.bx + c.n && by < c.by + c.n) return c; } return null; }

  function construireMonde() {
    var tiles = new Uint8Array(W * W), dist = new Uint8Array(W * W), blds = [], trees = [], lamps = [], places = [], props = {}, decos = [], parking = [], docks = [], x, y, i, j;
    tiles.fill(K.WATER);
    /* terre : la côte, ligne par ligne */
    var poly = COTE.map(function (p) { return [p[0] * S / T, p[1] * S / T]; });
    for (y = 0; y < W; y++) {
      var xs = [], yc = y + 0.5;
      for (i = 0, j = poly.length - 1; i < poly.length; j = i++) { var a = poly[i], b = poly[j]; if (a[1] > yc !== b[1] > yc) xs.push(a[0] + (b[0] - a[0]) * (yc - a[1]) / (b[1] - a[1])); }
      xs.sort(function (p, q) { return p - q; });
      for (i = 0; i + 1 < xs.length; i += 2) tiles.fill(K.GRASS, y * W + Math.max(0, Math.round(xs[i])), y * W + Math.min(W, Math.round(xs[i + 1])));
    }
    function rect(x0, y0, x1, y1, val) { for (var yy = Math.max(0, y0); yy < Math.min(W, y1); yy++) tiles.fill(val, yy * W + Math.max(0, x0), yy * W + Math.min(W, x1)); }
    /* côtes des villes de bord de mer : une anse de 30 tuiles le long de leurs côtés marins ; partout ailleurs, 6 tuiles de terre autour */
    VD.forEach(function (c) { var e = c.n * P + 2; rect(c.tx - 6, c.ty - 6, c.tx + e + 6, c.ty + e + 6, K.GRASS); });
    VD.forEach(function (c) {
      var e = c.n * P + 2, M = 34, m = c.v.mer;
      if (m.indexOf('n') >= 0) rect(c.tx - 4, c.ty - M, c.tx + e + 4, c.ty - 1, K.WATER);
      if (m.indexOf('s') >= 0) rect(c.tx - 4, c.ty + e + 1, c.tx + e + 4, c.ty + e + M, K.WATER);
      if (m.indexOf('o') >= 0) rect(c.tx - M, c.ty - 4, c.tx - 1, c.ty + e + 4, K.WATER);
      if (m.indexOf('e') >= 0) rect(c.tx + e + 1, c.ty - 4, c.tx + e + M, c.ty + e + 4, K.WATER);
    });
    for (y = 0; y < W; y++) for (x = 0; x < W; x++) dist[y * W + x] = CAMPAGNE + (y % 4 || x % 4 ? 0 : 0);
    for (y = 0; y < W; y += 4) for (x = 0; x < W; x += 4) { var cl = CAMPAGNE + climat(x * T, y * T); if (cl !== CAMPAGNE) for (j = 0; j < 4 && y + j < W; j++) dist.fill(cl, (y + j) * W + x, (y + j) * W + Math.min(W, x + 4)); }
    MASSIFS.forEach(function (m) { var cx = m[0] * S / T, cy = m[1] * S / T, r = m[2] * S / T * 0.8; for (var yy = Math.floor(cy - r); yy <= cy + r; yy++) { var w = Math.floor(Math.sqrt(Math.max(0, r * r - (yy - cy) * (yy - cy)))); rect(Math.floor(cx - w), yy, Math.ceil(cx + w), yy + 1, K.BUILD); } });
    /* les villes */
    VD.forEach(function (c) {
      var v = c.v, f = { W: c.n * P + 2, NB: c.n, ordre: v.q.map(function (q, k) { return v.p + '_q' + k; }) }, q = construire(v, f), ox = c.tx, oy = c.ty, X = c.x0, Y = c.y0, base = blds.length;
      for (var yy = 0; yy < q.W; yy++) { var de = yy * q.W, vers = (oy + yy) * W + ox; tiles.set(q.tiles.subarray(de, de + q.W), vers); for (var xx = 0; xx < q.W; xx++) dist[vers + xx] = c.base + q.dist[de + xx]; }
      q.blds.forEach(function (b) { b.x += ox; b.y += oy; b.v = c.k; b.d = v.p + '_q' + (+v.zones[Math.floor((b.y - oy) / P)][Math.floor((b.x - ox) / P)]); blds.push(b); });
      q.places.forEach(function (p) { p.door.x += X; p.door.y += Y; p.center.x += X; p.center.y += Y; p.bld += base; p.v = c.k; places.push(p); props[p.id] = p; });
      [[q.trees, trees], [q.lamps, lamps], [q.decos, decos], [q.parking, parking], [q.docks, docks]].forEach(function (l) { l[0].forEach(function (o) { o.x += X; o.y += Y; o.v = c.k; l[1].push(o); }); });
    });
    var terre = tiles.slice(); // le pays sans les autoroutes : sur l'eau, ce sont des ponts
    /* les autoroutes, par-dessus tout : sur l'eau, ce sont des ponts */
    HW.forEach(function (h) {
      for (var s = 0; s <= h.len; s += 24) {
        var p = au(h, s), r = ZONE / T, cx = p.x / T, cy = p.y / T;
        for (var yy = Math.floor(cy - r); yy <= cy + r; yy++) for (var xx = Math.floor(cx - r); xx <= cx + r; xx++) {
          if (Math.hypot(xx + 0.5 - cx, yy + 0.5 - cy) > r || xx < 0 || yy < 0 || xx >= W || yy >= W) continue;
          var z = zoneDe((xx + 0.5) * T, (yy + 0.5) * T); if (z) continue; // dans la ville, la rue reste la rue
          tiles[yy * W + xx] = K.ROAD;
        }
      }
    });
    var g = VID['grand-thune'], sp = { x: g.x0 + (g.v.depart[0] * P + 8) * T, y: g.y0 + (g.v.depart[1] * P + 2.5) * T };
    return { T: T, P: P, NB: NB, W: W, H: W, terre: terre, tiles: tiles, dist: dist, blds: blds, trees: trees, lamps: lamps, places: places, props: props, decos: decos, parking: parking, spawn: sp, docks: docks };
  }

  /* Point d'arrivée d'une ville (voyage rapide, GPS) : sur le trottoir de son départ. */
  function depart(id) { var c = VID[id]; return c ? { x: c.x0 + (c.v.depart[0] * P + 8) * T, y: c.y0 + (c.v.depart[1] * P + 2.5) * T } : null; }

  /* ---------- GPS : d'une ville à l'autre par les autoroutes ---------- */
  function rueDe(u) { return (Math.round((u / T - 1) / P) * P + 1) * T; }
  function itineraire(fx, fy, tx, ty) {
    var A = zoneDe(fx, fy, 64), Z = zoneDe(tx, ty, 64); if (A && A === Z) return null; if (Math.hypot(tx - fx, ty - fy) < 2400) return null;
    function bouts(x, y, c) { // d'où partir sur le réseau : la ville, ou le milieu d'une autoroute
      if (c) return [{ k: c.k, d: 0, h: null }]; var r = surRoute(x, y, 700), best = null, i; if (r) return [{ k: r.h.a.k, d: r.s, h: r.h, s: r.s, vers: 0 }, { k: r.h.b.k, d: r.h.len - r.s, h: r.h, s: r.s, vers: r.h.len }];
      for (i = 0; i < VD.length; i++) { var q = VD[i], d = Math.hypot(q.x0 + q.w / 2 - x, q.y0 + q.w / 2 - y); if (!best || d < best.d) best = { k: q.k, d: d, h: null }; } return [best];
    }
    var deb = bouts(fx, fy, A), fin = bouts(tx, ty, Z), D = [], prec = [], vu = [], i, k;
    for (i = 0; i < VD.length; i++) D[i] = Infinity; deb.forEach(function (b) { if (b.d < D[b.k]) { D[b.k] = b.d; prec[b.k] = { b: b }; } });
    for (;;) {
      k = -1; for (i = 0; i < VD.length; i++) if (!vu[i] && D[i] < Infinity && (k < 0 || D[i] < D[k])) k = i; if (k < 0) break; vu[k] = true;
      HW.forEach(function (h) { var o = h.a.k === k ? h.b.k : h.b.k === k ? h.a.k : -1; if (o < 0) return; var d = D[k] + h.len; if (d < D[o]) { D[o] = d; prec[o] = { k: k, h: h }; } });
    }
    var arr = null; fin.forEach(function (b) { if (!arr || D[b.k] + b.d < D[arr.k] + arr.d) arr = b; }); if (!arr || D[arr.k] === Infinity) return null;
    var pts = [], chaine = [], x = arr.k; while (prec[x] && prec[x].h) { chaine.unshift(prec[x]); x = prec[x].k; }
    var dep = prec[x] && prec[x].b;
    function troncon(h, s0, s1) { var n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 240)), j, p; for (j = 0; j <= n; j++) { p = au(h, s0 + (s1 - s0) * j / n); pts.push({ x: p.x, y: p.y }); } }
    function grille(x0, y0, x1, y1) { var rx = rueDe(x0), ry = rueDe(y1); pts.push({ x: rx, y: y0 }, { x: rx, y: ry }, { x: x1, y: ry }); }
    pts.push({ x: fx, y: fy });
    if (dep && dep.h) troncon(dep.h, dep.s, dep.vers);
    var ici = { x: fx, y: fy }, ville = A;
    chaine.forEach(function (q) {
      var h = q.h, sens = h.a.k === q.k, n0 = sens ? h.na : h.nb, n1 = sens ? h.nb : h.na; if (ville) grille(ici.x, ici.y, n0.x, n0.y);
      troncon(h, sens ? 0 : h.len, sens ? h.len : 0); ici = n1; ville = sens ? h.b : h.a;
    });
    if (arr.h) troncon(arr.h, arr.vers, arr.s); else if (Z) grille(ici.x, ici.y, tx, ty);
    pts.push({ x: tx, y: ty });
    var L = 0; for (i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return { pts: pts, d: L };
  }

  /* ---------- circulation des autoroutes ---------- */
  function placerAuto(c) { var w = c.hw, h = HW[w.h], p = au(h, w.s), o = VOIES[w.voie] * w.sens; return { x: p.x - p.ty * o, y: p.y + p.tx * o, a: Math.atan2(p.ty * w.sens, p.tx * w.sens) }; }
  function peupler(st, neuf) {
    var V = BetonVille, rnd = BetonCore.rnd, pp = V.playerPos(st), cars = st.rt.cars, i, n = 0;
    for (i = cars.length - 1; i >= 0; i--) { var c = cars[i]; if (!c.hw || c.drv !== 'npc') continue; if (Math.hypot(c.x - pp.x, c.y - pp.y) > 3400 && !c.keep) cars.splice(i, 1); else n++; }
    var r = surRoute(pp.x, pp.y, 900); if (!r && !neuf) { if (rnd(st) > 0.3) return; }
    var voulu = r ? 14 : 5;
    for (var essai = 0; essai < (neuf ? 60 : 8) && n < voulu; essai++) {
      var h, s;
      if (r && rnd(st) < 0.85) { h = r.h; s = r.s + (rnd(st) < 0.7 ? 1 : -1) * (neuf ? 150 + rnd(st) * 2200 : 1100 + rnd(st) * 1500); }
      else { h = HW[Math.floor(rnd(st) * HW.length)]; s = rnd(st) * h.len; }
      if (s < 300 || s > h.len - 300) continue;
      var w = { h: h.n, s: s, sens: rnd(st) < 0.5 ? 1 : -1, voie: rnd(st) < 0.55 ? 1 : 0 }, q = placerAuto({ hw: w }), d = Math.hypot(q.x - pp.x, q.y - pp.y);
      if (d > 3000 || d < (neuf ? 180 : 1000)) continue;
      if (cars.some(function (o) { return Math.hypot(o.x - q.x, o.y - q.y) < 130; })) continue;
      var t = rnd(st), type = t < 0.34 ? 'berline' : t < 0.52 ? 'citadine' : t < 0.66 ? 'van' : t < 0.76 ? 'camion' : t < 0.86 ? 'muscle' : t < 0.93 ? 'sport' : 'moto';
      var k = V.makeCar(st, type, q.x, q.y, q.a, 'npc', { hw: w }); k.cruise = 190 + (w.voie ? 0 : 60) + rnd(st) * 40; if (type === 'camion') k.cruise = 180; k.v = k.cruise; n++;
    }
  }
  function conduire(st, c, dt) {
    var w = c.hw, h = HW[w.h], cars = st.rt.cars, fx = Math.cos(c.a), fy = Math.sin(c.a), cible = c.cruise, i, o, gene = false;
    for (i = 0; i < cars.length; i++) { o = cars[i]; if (o === c) continue; var ox = o.x - c.x, oy = o.y - c.y, av = ox * fx + oy * fy, lat = Math.abs(-ox * fy + oy * fx); if (av > 0 && av < 60 + c.v * 0.45 && lat < 24) { cible = Math.min(cible, av < 70 ? 0 : Math.max(0, o.v * Math.cos(o.a - c.a))); gene = true; } }
    if (gene && cible < c.cruise - 70 && !(w.attente > 0)) { // doubler par l'autre voie si elle est libre
      var v2 = 1 - w.voie, q = placerAuto({ hw: { h: w.h, s: w.s, sens: w.sens, voie: v2 } });
      if (!cars.some(function (u) { return u !== c && Math.hypot(u.x - q.x, u.y - q.y) < 110; })) { w.voie = v2; w.attente = 3; }
    }
    if (w.attente > 0) w.attente -= dt;
    c.brk = cible < c.v - 20; c.v += Math.max(-320 * dt, Math.min(120 * dt, cible - c.v)); w.s += w.sens * c.v * dt;
    if (w.s <= 6 || w.s >= h.len - 6) { // au bout : il entre en ville et roule comme les autres
      var n = w.s <= 6 ? h.na : h.nb, d = n.d[0] ? (n.d[0] > 0 ? 2 : 0) : n.d[1] > 0 ? 3 : 1;
      c.hw = null; c.nav = { i: n.i, j: n.j, d: d, next: -1 }; c.cruise = 100; c.v = Math.min(c.v, 110); return;
    }
    var p = placerAuto(c), k = Math.min(1, dt * 4), ex = p.x - c.x, ey = p.y - c.y, loin = Math.hypot(ex, ey) > 200;
    c.x += fx * c.v * dt; c.y += fy * c.v * dt; c.x += (p.x - c.x) * (loin ? 1 : k); c.y += (p.y - c.y) * (loin ? 1 : k);
    c.a += BetonVille.angDiff(p.a, c.a) * Math.min(1, dt * 8); c.skid = false;
  }
  /* Terre-plein en béton et glissières : la voiture du joueur ne les traverse pas. */
  function murs(st, c) {
    var r = surRoute(c.x, c.y, 150), av = c.mur; if (!r || c.h > 0) { c.mur = null; return 0; }
    c.mur = { h: r.h.n, lat: r.lat }; if (!av || av.h !== r.h.n || r.s < 170 || r.s > r.h.len - 170 || zoneDe(c.x, c.y)) return 0;
    var demi = (BetonVille.CARS[c.type] || BetonVille.CARS.berline).wid * 0.5, bornes = [[0, 5 + demi]], lat = r.lat, out = null;
    if (!ouvert(r.h, r.s)) bornes.push([DEMI, 2 + demi], [-DEMI, 2 + demi]);
    bornes.forEach(function (b) { var e0 = av.lat - b[0], e1 = lat - b[0], cote = e0 >= 0 ? 1 : -1; if (Math.abs(e0) < b[1] - 1 && Math.abs(e0) < 4) return; if (e1 * cote < b[1] && Math.abs(e0) < 70) out = b[0] + cote * b[1]; });
    if (out === null) return 0;
    var p = au(r.h, r.s), ec = out - lat; c.x += -p.ty * ec; c.y += p.tx * ec; c.mur.lat = out;
    var nx = -p.ty * Math.sign(ec), ny = p.tx * Math.sign(ec), fx = Math.cos(c.a), fy = Math.sin(c.a), vx = fx * c.v - fy * c.vs, vy = fy * c.v + fx * c.vs, into = -(vx * nx + vy * ny);
    if (into <= 0) return 0;
    vx += nx * into * 1.05; vy += ny * into * 1.05; c.v = (vx * fx + vy * fy) * (1 - 0.1 * Math.min(1, into / 140)); c.vs = (-vx * fy + vy * fx) * 0.6;
    var sens = fx * p.tx + fy * p.ty >= 0 ? 1 : -1; c.a += BetonVille.angDiff(Math.atan2(p.ty * sens, p.tx * sens), c.a) * Math.min(0.3, into / 500); // la voiture se redresse le long du mur
    return into;
  }

  /* ---------- la région ---------- */
  R.ajouter({
    id: MONDE, n: 'Grand Pays de Thune', NB: NB, ordre: ORDRE, quartiers: QUARTIERS, horizon: false, systemes: {}, parties3d: ['atlas'], monde: true,
    etiquettes: VD.map(function (c) { return /** @type {[string, number, number]} */ ([c.v.n, c.bx + c.n / 2, c.by + c.n / 2]); }),
    lieux: [].concat.apply([], VD.map(function (c) { return c.v.lieux.map(function (l) { return { id: c.v.p + '_' + l[0], type: l[1], name: l[2], b: [c.bx + l[3], c.by + l[4]], s: l[5] }; }); })),
    quartier: function (bx, by) { var c = villeDuBloc(bx, by); return c ? c.v.p + '_q' + (+c.v.zones[by - c.by][bx - c.bx]) : ORDRE[CAMPAGNE + climat((bx + 0.5) * P * T, (by + 0.5) * P * T)]; },
    bassin: function (bx, by) { var c = villeDuBloc(bx, by); return !c || c.v.blocs[by - c.by][bx - c.bx] === 'W'; }, // hors des villes : ni trottoirs ni passants
    carrefour: function (i, j) { return CARREFOURS[j * (NB + 1) + i] === 1; },
    construire: construireMonde, route: itineraire, peupler: peupler, conduire: conduire, murs: murs,
    flux: { proche: 700, charge: 3000, libere: 3900 }, etapes: 150,
    solides: solidesFixes, solidesProches: solidesProches, pont: pont, axe: axe
  });

  /* ---------- Port-Lagune, sur ses îles : le ferry ---------- */
  function quai(id) { var c = VID[id], k = Math.floor(c.n / 2) + 1; return { region: MONDE, x: c.x0 + (k * P + 1) * T + 16, y: c.y0 + (c.n * P + 1) * T - 170, a: -Math.PI / 2 }; }
  /** @type {[string, number][]} */ ([['port-santos', 3], ['oceanview', 4], ['vice-bay', 5]]).forEach(function (q) { R.relier({ id: 'at_ferry_' + q[0], type: 'ferry', n: 'Ferry', a: { region: 'port-lagune', x: (q[1] * P + 1) * T + 16, y: (8 * P + 1) * T - 170, a: -Math.PI / 2 }, b: quai(q[0]) }); });

  return { PONT: PONT, ponts: ponts, pontA: pontA, portiques: portiques, affiches: affiches, verge: verge, bosquets: bosquets, rayonMassif: rayonMassif, VILLES: VILLES, DEPART: DEPART, S: S, DIM: DIM, MONDE: MONDE, VD: VD, HW: HW, MASSIFS: MASSIFS, DEMI: DEMI, au: au, surRoute: surRoute, ouvert: ouvert, climat: climat, depart: depart, zoneDe: zoneDe };
})();
