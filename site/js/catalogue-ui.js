/* Fête de poche — affichage du catalogue : cartes illustrées, filtres et fiche d'un jeu.
 *   CatalogueUI.grid(el, { filter, players, selected, picks, solo, onFilter, onCard, onInfo })   (ré)affiche une grille
 *   CatalogueUI.sheet(gid, { actions:[{ label, cls, fn }], players })                             ouvre la fiche d'un jeu
 *   CatalogueUI.close()
 *   CatalogueUI.art(gid)                                                                           HTML de l'illustration
 */
(function (global) {
  'use strict';
  var C = global.Catalogue;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var FILTERS = [{ id: 'tous', n: 'Tous' }, { id: 'chaos' }, { id: 'defi' }, { id: 'ensemble' }, { id: 'nouveau', n: 'Nouveautés', ico: '✨' }, { id: 'classiques', n: 'Classiques', ico: '📼' }]
    .map(function (f) { var c = C.CATS[f.id]; return c ? { id: f.id, n: c.n, ico: c.ico, c: c.c } : f; });

  function matches(g, f) {
    if (g.hidden) return false;
    if (f === 'classiques') return !!(g.retired || g.calm);
    if (f === 'nouveau') return !!g.nouveau;
    if (g.retired) return false;
    return !f || f === 'tous' || g.cats.indexOf(f) >= 0;
  }
  function art(gid) {
    var g = C.get(gid), c = g ? C.CATS[g.cats[0]] : null;
    return '<span class="art" style="--cc:' + (c ? c.c : '#9B5DE5') + '"><img src="art/' + gid + '.svg?v=' + C.VERSION + '" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>';
  }
  function card(g, o) {
    var bad = o.players && (o.players < g.min || o.players > g.max) || (o.solo && g.humains);
    var pos = o.picks ? o.picks.indexOf(g.id) : -1, sel = o.selected === g.id || pos >= 0;
    var cat = C.CATS[g.cats[0]];
    return '<article class="gcard' + (sel ? ' sel' : '') + (bad ? ' na' : '') + '" style="--cc:' + cat.c + '">' +
      '<button class="gcard-main" data-card="' + g.id + '" aria-pressed="' + sel + '" aria-label="' + esc(g.n + ', ' + C.modeLabel(g) + ', ' + C.playersLabel(g) + ', ' + C.durLabel(g)) + '">' + art(g.id) +
      (g.nouveau ? '<i class="gnew">Nouveau</i>' : '') + (pos >= 0 ? '<i class="gpos">' + (pos + 1) + '</i>' : '') +
      '<span class="gtxt"><b>' + esc(g.n) + '</b><span class="gdesc">' + esc(g.desc) + '</span>' +
      '<span class="gmeta"><span>' + cat.ico + ' ' + cat.n + '</span><span>👥 ' + g.min + '–' + g.max + '</span><span>⏱ ' + C.durLabel(g) + '</span></span>' +
      '<span class="gmode">' + C.modeLabel(g) + '</span></span></button>' +
      '<div class="gact">' + (o.play ? '<button class="gplay" data-play="' + g.id + '">Jouer</button>' : '') + '<button class="ginfo" data-info="' + g.id + '" aria-label="Fiche de ' + esc(g.n) + '">' + (o.play ? 'Règles' : 'Fiche du jeu') + '</button></div></article>';
  }
  function grid(el, o) {
    var f = o.filter || 'tous', list = C.GAMES.filter(function (g) { return matches(g, f); });
    var html = '<div class="gfilters" role="tablist" aria-label="Catégories">' + FILTERS.map(function (x) {
      return '<button role="tab" class="gfilter' + (x.id === f ? ' sel' : '') + '" aria-selected="' + (x.id === f) + '" data-filter="' + x.id + '" style="--cc:' + (x.c || '#FFD23F') + '">' + (x.ico ? x.ico + ' ' : '') + x.n + '</button>';
    }).join('') + '</div><div class="ggrid">' + list.map(function (g) { return card(g, o); }).join('') + '</div>';
    el._o = o;
    if (el._html !== html) {
      var sc = el.querySelector('.gfilters'), x0 = sc ? sc.scrollLeft : 0;
      el._html = html; el.innerHTML = html;
      sc = el.querySelector('.gfilters'); if (sc) sc.scrollLeft = x0;
    }
    if (!el._on) {
      el._on = true;
      el.addEventListener('click', function (e) {
        var O = el._o, b = e.target.closest('[data-filter],[data-info],[data-play],[data-card]'); if (!b) return;
        if (b.dataset.filter) O.onFilter(b.dataset.filter);
        else if (b.dataset.info) O.onInfo(b.dataset.info);
        else if (b.dataset.play) O.onPlay(b.dataset.play);
        else O.onCard(b.dataset.card);
      });
    }
  }
  function stepsHTML(def) {
    if (!def) return '<p class="sh-wait">Chargement des règles…</p>';
    if (!def.steps.length) return '<p class="sh-how">' + esc(def.desc) + '</p>' + (def.how ? '<p class="sh-cmd">' + esc(def.how) + '</p>' : '');
    return '<ol class="steps-row">' + def.steps.map(function (s) { return '<li><span class="st-ico">' + s.ico + '</span><span>' + esc(s.t) + '</span></li>'; }).join('') + '</ol>' + (def.how ? '<p class="sh-cmd">' + esc(def.how) + '</p>' : '');
  }
  var box = null, lastFocus = null;
  function sheet(gid, o) {
    close();
    var g = C.get(gid); if (!g) return;
    lastFocus = document.activeElement;
    box = document.createElement('div'); box.className = 'gsheet'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', g.n);
    box.innerHTML = '<div class="gsheet-in"><button class="gsheet-x" aria-label="Fermer">✕</button>' + art(gid) +
      '<div class="gsheet-body"><h2>' + esc(g.n) + '</h2><p class="sh-desc">' + esc(g.desc) + '</p>' +
      '<p class="sh-tags">' + g.cats.map(function (c) { return '<span style="--cc:' + C.CATS[c].c + '">' + C.CATS[c].ico + ' ' + C.CATS[c].n + '</span>'; }).join('') +
      '<span>' + C.modeLabel(g) + '</span><span>👥 ' + C.playersLabel(g) + '</span><span>⏱ ' + C.durLabel(g) + '</span></p>' +
      '<div class="sh-steps">' + stepsHTML(Core.games[gid]) + '</div></div>' +
      '<div class="gsheet-btns">' + (o.actions || []).map(function (a, i) { return '<button class="btn ' + (a.cls || 'sun') + '" data-a="' + i + '">' + esc(a.label) + '</button>'; }).join('') + '</div></div>';
    document.body.appendChild(box);
    var mine = box;
    box.addEventListener('click', function (e) {
      if (e.target === mine || e.target.closest('.gsheet-x')) { close(); return; }
      var b = e.target.closest('[data-a]'); if (b) { var a = o.actions[+b.dataset.a]; close(); if (a.fn) a.fn(); }
    });
    box.querySelector('.gsheet-x').focus();
    if (!Core.games[gid] && global.Loader) Loader.need([gid]).then(function (r) {
      if (box !== mine) return;
      box.querySelector('.sh-steps').innerHTML = r[0] ? stepsHTML(Core.games[gid]) : '<p class="sh-wait">Règles indisponibles : vérifie ta connexion.</p>';
    });
  }
  function close() { if (box) { box.remove(); box = null; if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} } } }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  global.CatalogueUI = { grid: grid, sheet: sheet, close: close, art: art, stepsHTML: stepsHTML, matches: matches };
})(window);
