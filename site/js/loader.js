/* Fête de poche — chargement des jeux à la demande.
 * L'accueil s'affiche sans attendre le code des jeux ; ils arrivent ensuite en arrière-plan.
 *   Loader.need([ids])   promesse : ces jeux (et leurs dépendances) sont enregistrés dans Core
 *   Loader.all()         promesse : tout le catalogue visible
 *   Loader.style(id)     n'active que les styles de ce jeu (les autres restent chargés mais éteints : deux jeux peuvent utiliser les mêmes noms de classes)
 *   Loader.ready(id)     vrai si le jeu est utilisable
 * Un fichier qui échoue est retenté deux fois ; un jeu introuvable n'empêche pas les autres de fonctionner.
 */
(function (global) {
  'use strict';
  var done = {}, sheets = {}, current = null, V = global.Catalogue.VERSION;
  function once(kind, path, tries) {
    return new Promise(function (ok, ko) {
      var el;
      if (kind === 'css') { el = document.createElement('link'); el.rel = 'stylesheet'; el.href = path + '?v=' + V + (tries ? '&t=' + tries : ''); sheets[path] = el; el.media = wanted(path) ? 'all' : 'not all'; }
      else { el = document.createElement('script'); el.async = false; el.src = path + '?v=' + V + (tries ? '&t=' + tries : ''); }
      el.onload = function () { ok(); };
      el.onerror = function () { el.remove(); if (tries < 2) setTimeout(function () { once(kind, path, tries + 1).then(ok, ko); }, 500 * (tries + 1)); else ko(new Error(path)); };
      document.head.appendChild(el);
    });
  }
  function wanted(path) { return !!current && Catalogue.files(current).some(function (f) { return f.css === path; }); }
  function file(f) {
    var kind = f.css ? 'css' : 'js', path = f.css || f.js;
    if (!done[path]) done[path] = once(kind, path, 0).catch(function (e) { delete done[path]; throw e; });
    return done[path];
  }
  function one(id) {
    if (Core.games[id]) return Promise.resolve(true);
    var fs = Catalogue.files(id);
    return Promise.all(fs.map(file)).then(function () { return !!Core.games[id]; }, function (e) { console.warn('Jeu non chargé : ' + id, e && e.message); return false; });
  }
  global.Loader = {
    style: function (id) { current = id; Object.keys(sheets).forEach(function (p) { var m = wanted(p) ? 'all' : 'not all'; if (sheets[p].media !== m) sheets[p].media = m; }); },
    ready: function (id) { return !!Core.games[id]; },
    need: function (ids) { return Promise.all(ids.map(one)); },
    all: function () { return Loader.need(Catalogue.visible().map(function (g) { return g.id; })); }
  };
})(window);
