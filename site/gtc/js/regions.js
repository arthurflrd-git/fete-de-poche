/* Grand Thune City — RÉGIONS (sans DOM). Mode d'emploi : docs/REGIONS.md
 * Une région = une fiche déclarée par BetonRegions.ajouter({…}) dans son propre fichier (regions/<id>.js).
 * Le moteur (m2-ville.js) n'en garde qu'UNE en mémoire à la fois : « activer » charge son plan, « sur » prévient les
 * modules, qui vident alors ce qu'ils avaient calculé pour l'ancienne région.
 *
 * Fiche : { id, n (nom affiché), NB (blocs de côté), quartiers { id: { n, i, ground, mini, genre?, gout?, bande? } }, ordre [quartiers, dans
 *   l'ordre de leur numéro i], lieux [{ id, type, name, b, s }], quartier(bx, by) → id, bassin(bx, by) → vrai si bloc sans rue ni
 *   passant, construire(fiche) → plan de la ville, systemes { nom: true }, parties3d [noms de GTC3D.parties],
 *   flux? { proche, charge, libere } : distances de chargement d'une grande ville (docs/CHARGEMENT.md),
 *   epoque? { an, style } : année et style visuel. Style libre (« actuel », « annees-80 », « cyberpunk »…) : aucune décennie n'est imposée au moteur }
 * genre : ce qu'est un quartier (centre, port, banlieue, villas, industrie), lu par le décor, le trafic, les passants et le son.
 * bande { id, col } : le gang qui y traîne ; sans elle, aucun.
 * Les identifiants de lieux et de quartiers sont uniques dans tout le jeu : ils servent de clés dans les sauvegardes.
 */
var BetonRegions = (function () {
  'use strict';
  var DEFAUT = 'port-lagune', T = 32, P = 14; // tuile et pas des rues : communs à toutes les régions
  var TUILES = { ROAD: 1, WALK: 2, GRASS: 3, BUILD: 4, WATER: 5, PLAZA: 6 };
  var CAR_COLS = ['#FF4F9A', '#2EC4B6', '#FFD23F', '#F25F5C', '#3A86FF', '#F7F7F2', '#8338EC', '#FB8B24', '#06D6A0', '#222831'];
  var FICHES = {}, ORDRE = [], QUARTIERS = {}, LIEUX = {}, LIENS = [], LID = {}, ECOUTE = [];
  function a(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  /* ---------- fiches ---------- */
  /** @param {FicheRegion} f */
  function ajouter(f) {
    var k; if (!f || !/^[a-z0-9-]{2,24}$/.test(f.id || '')) throw new Error('région : identifiant invalide');
    if (a(FICHES, f.id)) throw new Error('région déjà déclarée : ' + f.id);
    if (!(f.NB >= 2) || typeof f.construire !== 'function' || typeof f.quartier !== 'function' || !f.ordre || !f.ordre.length) throw new Error('région incomplète : ' + f.id);
    (f.lieux || (f.lieux = [])).forEach(function (l) { if (a(LIEUX, l.id)) throw new Error(f.id + ' : lieu déjà pris par une autre région : ' + l.id); });
    for (k in f.quartiers) if (a(QUARTIERS, k)) throw new Error(f.id + ' : quartier déjà pris par une autre région : ' + k);
    f.ordre.forEach(function (q, i) { if (!f.quartiers[q] || f.quartiers[q].i !== i) throw new Error(f.id + ' : quartier mal numéroté : ' + q); });
    f.epoque = f.epoque || { an: 2026, style: 'actuel' }; if (!(f.epoque.an > 0) || !/^[a-z0-9-]{2,24}$/.test(f.epoque.style || '')) throw new Error(f.id + ' : époque invalide');
    f.lieux.forEach(function (l) { LIEUX[l.id] = f.id; }); for (k in f.quartiers) QUARTIERS[k] = f.quartiers[k];
    f.systemes = f.systemes || {}; f.parties3d = f.parties3d || []; f.W = f.NB * P + 2; f.bassin = f.bassin || function () { return false; };
    FICHES[f.id] = f; ORDRE.push(f.id); return f;
  }
  /** @param {string} id */
  function fiche(id) { return typeof id === 'string' && a(FICHES, id) ? FICHES[id] : null; }
  /** @param {string} pid */
  function regionDuLieu(pid) { return a(LIEUX, pid) ? LIEUX[pid] : null; }

  /* ---------- liens entre régions ----------
   * relier({ id, type, n?, a: { region, x, y, a? }, b: { region, x, y, a? } }) : x, y = accès au sol, a = direction prise en arrivant.
   * vehicule : le joueur garde-t-il sa voiture ? Un lien reste inactif tant que ses deux régions ne sont pas déclarées. */
  var TYPES = {
    autoroute: { n: 'Autoroute', vehicule: true, seul: true, dit: 'Sur l’autoroute…' }, // seul : réservé aux véhicules
    tunnel: { n: 'Tunnel', vehicule: true, seul: true, dit: 'Dans le tunnel…' },
    train: { n: 'Gare', vehicule: false, seul: false, dit: 'En voiture ! Le train démarre…' },
    ferry: { n: 'Embarcadère', vehicule: true, seul: false, dit: 'Le ferry largue les amarres…' }
  };
  /** @param {Lien} l */
  function relier(l) {
    if (!l || !l.id || a(LID, l.id)) throw new Error('lien sans identifiant, ou déjà déclaré'); if (!a(TYPES, l.type)) throw new Error('lien ' + l.id + ' : type inconnu');
    if (!l.a || !l.b || l.a.region === l.b.region) throw new Error('lien ' + l.id + ' : il faut deux régions différentes');
    LIENS.push(LID[l.id] = l); return l;
  }
  /** @param {Lien} l @param {string} id */
  function vue(l, id) { // le lien vu depuis une région : ici = accès, vers = arrivée
    var d = l.a.region === id ? [l.a, l.b] : l.b.region === id ? [l.b, l.a] : null; if (!d || !fiche(d[0].region) || !fiche(d[1].region)) return null;
    return { id: l.id, type: l.type, t: TYPES[l.type], n: l.n || TYPES[l.type].n, ici: d[0], vers: d[1], dest: fiche(d[1].region) };
  }
  /** @param {string} id */
  function liens(id) { var o = [], i, v; for (i = 0; i < LIENS.length; i++) if ((v = vue(LIENS[i], id))) o.push(v); return o; }
  /** @param {string} lid @param {string} id */
  function lien(lid, id) { return typeof lid === 'string' && a(LID, lid) ? vue(LID[lid], id) : null; }

  /* ---------- changement de région : chaque module vide ses calculs ---------- */
  /** @param {(id: string) => void} f */
  function sur(f) { ECOUTE.push(f); }
  /** @param {string} id */
  function prevenir(id) { for (var i = 0; i < ECOUTE.length; i++) ECOUTE[i](id); }

  return {
    DEFAUT: DEFAUT, T: T, P: P, TUILES: TUILES, CAR_COLS: CAR_COLS, TYPES: TYPES, QUARTIERS: QUARTIERS, ajouter: ajouter, fiche: fiche, regionDuLieu: regionDuLieu,
    liste: function () { return ORDRE.slice(); }, relier: relier, liens: liens, lien: lien, sur: sur, prevenir: prevenir
  };
})();
