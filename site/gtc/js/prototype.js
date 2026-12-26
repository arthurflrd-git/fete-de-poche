/* Grand Thune City — prototypes de développement. Sans ?proto=… dans l'adresse, ce fichier ne fait RIEN.
 *   ?proto=costa-80               la rue côtière des années 1980 (étape 5), vers 17 h 45
 *   ?proto=costa-80&heure=22      la même rue à 22 h (toute heure de 0 à 24, décimales permises)
 * Les fichiers du prototype ne sont téléchargés que dans ce cas ; la partie est neuve et rien n'est enregistré (voir lancerPrototype, ui.js).
 */
var GTCProto = (function () {
  'use strict';
  var LISTE = { 'costa-80': { region: 'costa-80', heure: 17.75, fichiers: ['regions/costa-80.js', '3d/kit-rue.js', '3d/epoque-80.js', '3d/costa-80.js'] } };
  var q = typeof location === 'undefined' ? null : /[?&]proto=([\w-]+)/.exec(location.search), p = q && Object.prototype.hasOwnProperty.call(LISTE, q[1]) ? LISTE[q[1]] : null; if (!p) return null;
  var h = /[?&]heure=([\d.]+)/.exec(location.search), v = /\?v=\w+/.exec(document.currentScript ? document.currentScript.src : ''), o = { region: p.region, heure: (h && +h[1] >= 0 && +h[1] < 24 ? +h[1] : p.heure) * 60, entree: null };
  p.fichiers.forEach(function (f) { document.write('<script src="js/' + f + (v ? v[0] : '') + '"><\/script>'); }); // pendant la lecture de la page : exécutés juste après ce fichier, dans l'ordre
  return o;
})();
