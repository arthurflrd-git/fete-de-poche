/* Grand Thune City — MODULE 9 « La rue » (sans DOM).
 * Feux de circulation, conduite des habitants, passants qui vivent leur journée, petites scènes de quartier.
 * m2 délègue ici : conduire(voiture), pieton(passant), naitre(passant), peupler (qui apparaît, où, combien).
 * Fonctions pures, identiques chez l'hôte et l'invité, lues aussi par l'affichage 3D :
 *   feu(t, i, j, axe)       0 vert, 1 orange, 2 rouge, -1 sans feu ; axe 0 = rue est-ouest, 1 = rue nord-sud
 *   pietonVert(t, i, j, axe) secondes de vert restantes pour traverser cette rue
 *   scenes(jour, horloge)   scènes de quartier du moment [{ id, k, x, y, a, … }]
 * État volatil : st.rt.rue (jamais sauvegardé), voiture.dec / att / halte, passant.r (occupation) / acc / assis / geste.
 * Événements : 'bulle' { x, y, id, txt } et 'klaxon' { x, y }.
 */
var BetonRue = (function () {
  'use strict';
  var abs = Math.abs, cos = Math.cos, sin = Math.sin, sqrt = Math.sqrt, max = Math.max, min = Math.min, round = Math.round, floor = Math.floor, hypot = Math.hypot, atan2 = Math.atan2;
  var Core = BetonCore, V = BetonVille, T = V.T, P = V.P, NB = V.NB, PI = Math.PI, COTE = 11 * T;
  var DV = [[1, 0], [0, 1], [-1, 0], [0, -1]], BERLINE = V.CARS.berline;
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  /* Nouvelle région : autre taille de ville, et tout ce qui a été calculé sur l'ancien plan est à refaire. */
  BetonRegions.sur(function () { NB = V.NB; PORTES = LIEUX = LIV = TOITS = null; memoS = { k: -1, l: [] }; });
  /* Ambiance d'un quartier (densité de passants et de voitures) : son nom à Port-Lagune, « genre » dans la fiche d'une autre région. */
  function genre(d) { var q = V.DISTRICTS[d]; return q && q.genre || d; }
  function rue(st) { var rt = st.rt; return rt.rue || (rt.rue = { rng: (st.seed ^ 0x3C6EF372) | 0, trav: [], pied: [], route: [], sir: [], lent: 0, bT: 0, vu: null, sc: {}, plein: {} }); }
  function R(st) { return Core.rnd(rue(st)); }
  function au(st, L) { return L[floor(R(st) * L.length)]; }
  function heure(st) { return st.clock / 60; }
  function melange(a, b) { var h = Math.imul(a * 73856093 ^ b * 19349663, 0x5bd1e995); h ^= h >>> 13; return Math.imul(h, 0x5bd1e995) >>> 0; }

  /* ================= feux ================= */
  var CYCLE = 24, VERT = 9.4, ORANGE = 11.4;
  function aFeu(i, j) { return i > 0 && j > 0 && i < NB && j < NB; }
  function phase(t, i, j, axe) { return (t + ((i + j) * 20) % CYCLE + (axe ? 12 : 0)) % CYCLE; } // décalage : une onde verte vers l'est et le sud
  function feu(t, i, j, axe) { if (!aFeu(i, j)) return -1; var u = phase(t, i, j, axe); return u < VERT ? 0 : u < ORANGE ? 1 : 2; }
  function pietonVert(t, i, j, axe) { if (!aFeu(i, j)) return 0; var u = phase(t, i, j, axe); return u >= 13 && u < 21.5 ? 21.5 - u : 0; }

  /* ================= conduite ================= */
  var FREIN = 150, VOIE = T / 2, LIGNE = 62;
  function versArret(l) { return l <= 0.5 ? 0 : min(sqrt(2 * FREIN * l), 3 + l * 2.6); } // vitesse permise à l unités d'un arrêt
  function bord(i, j, d) { return d % 2 ? i === 0 || i === NB : j === 0 || j === NB; } // rue du pourtour : prioritaire
  /* Remet la voiture sur la voie la plus proche, dans le sens où elle regarde. */
  function recaler(c) {
    var d = ((round(c.a / (PI / 2)) % 4) + 4) % 4, k, best = null, bs = 1e9;
    for (k = 0; k < 4; k++) {
      var e = (d + k) % 4, F = DV[e], pos = e % 2 ? c.y : c.x, tra = e % 2 ? c.x : c.y, n = borne(round((tra / T - 1) / P), 0, NB), u = (pos / T - 1) / P, but = F[0] + F[1] > 0 ? floor(u + 0.12) + 1 : Math.ceil(u - 0.12) - 1;
      if (but < 0 || but > NB) continue;
      var ecart = abs(tra - V.nodeXY(n)) + (k === 2 ? 60 : k ? 45 : 0); if (ecart < bs) { bs = ecart; best = { i: e % 2 ? n : but, j: e % 2 ? but : n, d: e, next: -1 }; }
    }
    c.nav = best || { i: 4, j: 4, d: d, next: -1 }; c.dec = 0; c.perdu = 0;
  }
  function immobile(o) { return o.arret > 0 || o.hp <= 0 || (o.drv !== 'npc' ? abs(o.v) < 10 && (o.drv !== 'player' || o.figeT > 1.2) : !o.nav); }
  /* Peut-on franchir la ligne d'arrêt ? (carrefour occupé, sortie bouchée, piétons, priorités) */
  function passage(st, c, C, nav, tv, nx, ny) {
    var d = nav.d, e = nav.next, F = DV[d], E = DV[e], cars = st.rt.cars, k, tr = rue(st).trav, cede = !aFeu(nav.i, nav.j) && !bord(nav.i, nav.j, d);
    for (k = 0; k < tr.length; k++) { var p = tr[k].r; if (p.i === nav.i && p.j === nav.j && (p.b === e || p.b === (d + 2) % 4)) return false; }
    for (k = 0; k < cars.length; k++) {
      var o = cars[k]; if (o === c || o.h > 40) continue; var ox = o.x - nx, oy = o.y - ny; if (ox > 260 || ox < -260 || oy > 260 || oy < -260) continue;
      var pnj = o.drv === 'npc' && o.nav, od = pnj ? o.nav.d : ((round(o.a / (PI / 2)) % 4) + 4) % 4, sens = (od - d + 4) % 4, O = V.CARS[o.type] || BERLINE, fige = immobile(o) || o.att > 6 && abs(o.v) < 3, dedans = ox < 40 && ox > -40 && oy < 40 && oy > -40;
      if (dedans && !fige && sens && !(sens === 2 && tv !== 3 && o.motif === 3 && abs(o.v) < 5)) { /* motif 3 : il attend que je passe */ if (sens !== 2 || tv === 3 || (pnj && (o.nav.next - od + 4) % 4 === 3)) return false; }
      // sortie bouchée : ne pas s'arrêter au milieu du carrefour
      var oe = ox * E[0] + oy * E[1], ol = -ox * E[1] + oy * E[0]; if (pnj && !fige && o.v < 22 && ol > (od === e ? -34 : 2) && ol < 30 && oe > -10 && oe < 44 + C.len + O.len / 2) return false; // od === e : il double lui-même un obstacle
      if (c.sortie < -10 && !fige && (od - e + 4) % 4 === 2 && oe > 20 && oe < 230 && ol < 0 && ol > -32) return false; // il faudrait déborder devant lui
      if (fige || !pnj && abs(o.v) < 20) continue;
      var reste = -(ox * DV[od][0] + oy * DV[od][1]); if (pnj && sens % 2 && !fige && reste > -36 && reste < 60 + O.len / 2) return false; // il a passé sa ligne
      if (reste < -20 || reste > 70 + abs(o.v) * 1.9) continue; // il arrive au carrefour
      if (sens === 2 && tv === 3 && !o.halte) { if (pnj && (o.nav.next - od + 4) % 4 === 3) { if (o.id < c.id || reste < 58 + O.len / 2) return false; } else if (feu(st.t, nav.i, nav.j, od % 2) < 1 || abs(o.v) > 60) return false; }
      if (cede && sens !== 2 && sens && !o.halte) return false;
    }
    return true;
  }
  /* Écart de voie le plus discret qui évite tous les obstacles posés devant (intervalles interdits [GA, DR]). */
  var GA = [], DR = [], nI = 0;
  function interdit(e, n) { for (var k = 0; k < n; k++) if (e > GA[k] && e < DR[k]) return true; return false; }
  function creneau(n) { var b = null, k; if (!interdit(0, n)) return 0; for (k = 0; k < n; k++) { if (DR[k] <= 9 && !interdit(DR[k], n) && (b == null || DR[k] < abs(b))) b = DR[k]; if (GA[k] >= -37 && !interdit(GA[k], n) && (b == null || -GA[k] < abs(b))) b = GA[k]; } return b; }
  function klaxon(st, c, pause) { if (c.klT > st.t) return; c.klT = st.t + (pause || 3) + R(st) * 3; c.horn = 1; if (V.distAll(st, c.x, c.y) < 620) Core.emit(st, 'klaxon', { x: c.x, y: c.y }); }
  function conduire(st, c, dt) {
    var C = V.CARS[c.type] || BERLINE, nav = c.nav;
    if (!nav) { // choc avec le joueur : le conducteur râle, puis repart
      V.drive(c, 0, 0, true, dt); c.angry = (c.angry == null ? 3 : c.angry) - dt; if (c.angry > 0) return;
      c.angry = null; if (c.hp <= 0) return; recaler(c); klaxon(st, c); bulle(st, c, au(st, TXT.choc)); return;
    }
    if (c.hp <= 0) { V.drive(c, 0, 0, true, dt); return; }
    if (c.dec == null) { c.dec = c.att = c.perdu = c.halte = c.arret = c.recT = c.coinT = c.pourJ = c.sortie = c.par = c.sage = c.klT = c.cli = c.figeT = c.stuck = 0; c.service = c.service || null; var l0 = nav ? (V.nodeXY(nav.i) - c.x) * DV[nav.d][0] + (V.nodeXY(nav.j) - c.y) * DV[nav.d][1] - LIGNE - C.len / 2 - 3 : 99; if (l0 > -8 && c.v > 0) c.v = min(c.v, versArret(l0)); } // apparue près d'un feu : elle a le temps de s'arrêter
    var ru = rue(st), cars = st.rt.cars, urgent = c.flee || c.cruise > 170, F = DV[nav.d], nx = V.nodeXY(nav.i), ny = V.nodeXY(nav.j), av = (nx - c.x) * F[0] + (ny - c.y) * F[1], lat = -(c.x - nx) * F[1] + (c.y - ny) * F[0], dec = c.dec || 0, i, o;
    if (nav.next < 0) nav.next = choisir(st, nav);
    var tv = (nav.next - nav.d + 4) % 4, ray = tv === 1 ? 24 : 40, debut = tv === 1 ? 40 : tv === 3 ? 24 : 0;
    // changement de tronçon : au centre du carrefour, ou une fois le virage bien engagé
    if (tv ? av < debut - 4 && (abs(V.angDiff(nav.next * PI / 2, c.a)) < 0.75 || av < debut - ray - 6) : av <= 0) {
      nav.d = nav.next; nav.i += DV[nav.d][0]; nav.j += DV[nav.d][1]; nav.next = choisir(st, nav); c.dec = dec = tv ? c.sortie || 0 : dec; c.sortie = 0; c.att = 0;
      F = DV[nav.d]; nx = V.nodeXY(nav.i); ny = V.nodeXY(nav.j); av = (nx - c.x) * F[0] + (ny - c.y) * F[1]; lat = -(c.x - nx) * F[1] + (c.y - ny) * F[0]; tv = (nav.next - nav.d + 4) % 4; ray = tv === 1 ? 24 : 40; debut = tv === 1 ? 40 : tv === 3 ? 24 : 0;
    }
    var fx = cos(c.a), fy = sin(c.a), v = c.v, cap = nav.d * PI / 2, dehors = av < -60 || av > 520 || (av > 70 && (abs(lat - VOIE - dec) > 50 || abs(V.angDiff(cap, c.a)) > 1.9));
    c.perdu = dehors ? (c.perdu || 0) + dt : 0; if (c.perdu > 0.6) { recaler(c); return V.drive(c, 0, 0, false, dt); }

    /* vitesse voulue */
    var but = c.cruise || 110, par = 0, pluie = ru.pluie ? 0.88 : 1, s = av - debut, raison = 0; but *= pluie;
    if (tv === 1) debut += c.sortie || 0; else if (tv === 3) debut -= c.sortie || 0; s = av - debut;
    if (tv) but = min(but, sqrt((tv === 1 ? 1900 : 3000) * (urgent ? 1.8 : 1) + 2 * FREIN * max(0, s)));
    /* devant : voitures, passants, joueur à pied */
    var E = DV[nav.next], sortie = 0, demi = C.len / 2, larg = C.wid / 2, lmin = min(lat, VOIE + dec) - larg + 3, lmax = max(lat, VOIE + dec) + larg - 3; nI = 0; var vise = 0, passeG = 0, fermeG = 1e9, kap = (c.kap || 0) / 2, court = abs(V.angDiff(cap, c.a)) > 0.35 ? 70 : 210, hwl, file = false, duel = false;
    for (i = 0; i < cars.length; i++) {
      o = cars[i]; if (o === c || o.drv === 'remorque' || o.h > 40) continue; var ox = o.x - c.x, oy = o.y - c.y; if (ox > 210 || ox < -210 || oy > 210 || oy < -210) continue;
      var fw = ox * fx + oy * fy, la = -ox * fy + oy * fx; if (fw < -75 || la > 75 || la < -75) continue; var O = V.CARS[o.type] || BERLINE; if (O.boat) continue;
      var ca = abs(cos(o.a - c.a)), sa = sqrt(max(0, 1 - ca * ca)), hl = ca * O.len / 2 + sa * O.wid / 2, hw = sa * O.len / 2 + ca * O.wid / 2, vo = o.v * cos(o.a - c.a), ecart = fw - demi - hl, fige = immobile(o) || (urgent && vo < v * 0.6);
      var ola = -(o.x - nx) * F[1] + (o.y - ny) * F[0];
      if (fige && av < 175) { // obstacle juste après le carrefour : préparer une sortie décalée
        var oe = (o.x - nx) * E[0] + (o.y - ny) * E[1], ol2 = -(o.x - nx) * E[1] + (o.y - ny) * E[0], w2 = tv % 2 ? hl : hw; if (tv % 2 && abs(cos(o.a - nav.next * PI / 2)) > 0.7) w2 = O.wid / 2;
        if (oe > 10 && oe < 165 && ol2 - w2 - larg - 5 < VOIE - 1 && ol2 + w2 + larg + 5 > VOIE + 1) sortie = ol2 + w2 + larg + 5 - VOIE <= 9 ? max(sortie, ol2 + w2 + larg + 5 - VOIE) : min(sortie, max(-37, ol2 - w2 - larg - 5 - VOIE));
      }
      if (fige && av > -30) { // obstacle posé là : on le double sans s'arrêter si la voie d'en face est libre
        var al = ox * F[0] + oy * F[1], g = ola - hw - larg - 5 - VOIE, dr = ola + hw + larg + 5 - VOIE; 
        if (al > -(hl + demi + 10) && al < 165 && al < (tv || av > 75 ? av + 40 : 165)) { if (al > 0 && g < -1 && dr > 1 && al - hl - demi < fermeG) { fermeG = al - hl - demi; GA[nI] = GA[0]; DR[nI] = DR[0]; GA[0] = g; DR[0] = dr; } else { GA[nI] = g; DR[nI] = dr; } nI++; } // le plus proche en tête
      }
      if (fw > 0 && fw < court && abs(la - kap * fw * fw) < (larg + hw) * 0.88 + 2 && (av < 66 || ola - (hwl = abs(sin(o.a - cap)) * O.len / 2 + abs(cos(o.a - cap)) * O.wid / 2) < lmax && ola + hwl > lmin)) { // sa largeur vue depuis ma voie, pas depuis mon virage
        if (c.att > 2.5 && o.par === c.id && c.id < o.id && ecart > 1 && abs(o.v) < 5) { but = min(but, 25); continue; } // nez à nez : l'un des deux se faufile
        var lib = ecart - 9 - max(0, v) * 0.22, vs = lib <= 0 ? max(0, min(vo, but) * (ecart > 5 ? 0.9 : 0)) : sqrt(max(0, vo) * max(0, vo) + 2 * FREIN * lib);
        if (vs < but) { but = vs; raison = fige ? 2 : 1; par = o.id; duel = o.par === c.id && o.v < 5 && (c.id > o.id || c.att > 12); file = raison === 1 && (o.motif === 6 || o.file) && abs(o.v) < 6; } if (o.drv === 'player' && ecart < 26 && v < 12 && o.figeT > 0.8) klaxon(st, c, 4);
      }
    }
    c.par = par; c.sortie = sortie;
    if (nI) { vise = creneau(nI); if (vise == null) vise = creneau(1); if (vise == null) vise = -36; if (vise < -1) passeG = vise; }
    if (c.sage > 0) { c.sage -= dt; if (passeG < 0) vise = 0; }
    if (passeG < 0) { // la voie d'en face est-elle libre ?
      passeG = max(passeG, -37); var libre = !(c.sage > 0);
      for (i = 0; i < cars.length && libre; i++) {
        o = cars[i]; if (o === c || o.h > 40 || immobile(o)) continue; var al2 = (o.x - c.x) * F[0] + (o.y - c.y) * F[1], la2 = -(o.x - nx) * F[1] + (o.y - ny) * F[0], vf = o.v * cos(o.a - cap);
        if (la2 < 6 && la2 > -34 && al2 > -10 && al2 < 120 + max(0, fermeG === 1e9 ? 0 : fermeG) - vf * 1.7 && (vf < 5 || al2 < 60) && !(abs(o.v) < 5 && (o.motif === 3 && o.id > c.id || c.att > 6 && al2 > 75))) libre = false;
      }
      if (!libre && lat - VOIE > passeG + 14) { vise = 0; if (fermeG < 1e9) { var w = fermeG - 46; but = min(but, versArret(w)); raison = 3; } }
      else but = min(but, urgent ? 170 : 80);
    }
    if (c.service) { c.srvD = (c.srvD || 0) + abs(v) * dt; if (!vise) vise = 5; if (c.arret > 0) { c.arret -= dt; but = 0; raison = 4; } else if (c.srvD > 135 && av > 130 && av < 340 && !raison) { c.srvD = 0; c.arret = 4; } }
    /* sirène proche : on serre à droite et on lève le pied, jamais au milieu d'un carrefour */
    for (i = 0; i < ru.sir.length; i++) { o = ru.sir[i]; if (o === c) continue; var sx = c.x - o.x, sy = c.y - o.y, sd = hypot(sx, sy); if (sd < 260 && (sx * cos(o.a) + sy * sin(o.a) > -20) && abs(-sx * sin(o.a) + sy * cos(o.a)) < 60) { if (!passeG) vise = 7; if (av > 100 || av < -40) but = min(but, 38); } }
    /* gens sur la chaussée */
    var peds = ru.route, pres = 0, cl = larg + 8;
    for (i = 0; i < peds.length + ru.pied.length; i++) {
      var p = i < peds.length ? peds[i] : ru.pied[i - peds.length], px = p.x - c.x, py = p.y - c.y; if (px > 120 || px < -120 || py > 120 || py < -120) continue;
      var pf = px * fx + py * fy; if (pf < 0 || pf > 26 + demi + v * 0.75) continue; var pl = -px * fy + py * fx, pv = i < peds.length ? -(p.vx || 0) * fy + (p.vy || 0) * fx : 0, d2 = pl + pv * 0.6;
      if ((pl > cl || pl < -cl) && (d2 > cl || d2 < -cl) && pl * d2 > 0) continue;
      var lp = pf - demi - 14; pres = 1; if (urgent && i < peds.length) { but = min(but, 120); continue; }
      but = min(but, versArret(lp * 1.6)); raison = raison || 5; if (i >= peds.length && v < 20) { c.pourJ = (c.pourJ || 0) + dt; klaxon(st, c, 2.5); }
    }
    if (!pres) c.pourJ = 0;
    if (c.pourJ > 3 && !passeG) { vise = -26; if (c.pourJ > 5) but = max(but, 40); } // le joueur reste planté là : on le contourne au pas
    /* ligne d'arrêt */
    var ligne = av - LIGNE - demi - 3; c.halte = 0;
    if (!urgent && ligne > -6 && ligne < 110) {
      var f = feu(st.t, nav.i, nav.j, nav.d % 2), stop = f === 2 || (f === 1 && ligne > v * v / 660);
      if (!stop && ligne < 34) { if (!passage(st, c, C, nav, tv, nx, ny)) { stop = true; c.halte = 1; if (c.att > 12 && (tv || sortie < -10)) { c.att = 0; nav.next = choisir(st, nav); } } }
      else if (f === -1 && !bord(nav.i, nav.j, nav.d)) but = min(but, sqrt(1600 + 2 * FREIN * max(0, ligne)));
      if (stop) { but = min(but, versArret(ligne)); if (!c.halte && ligne < 60) raison = 6; }
    }

    /* trajectoire : point visé un peu plus loin sur la voie, l'arc de virage ou la voie de sortie */
    vise = borne(vise, -37, 9); var vit = 75 * dt * min(1, abs(v) / 45); c.dec = dec = dec + borne(vise - dec, -vit, vit);
    var LK = 25 + abs(v) * 0.2, a1, l1, ligneV = VOIE + dec; if (dec < -4 || vise < -4) ligneV = VOIE + vise;
    if (!tv || LK <= s) { a1 = av - LK; l1 = ligneV; }
    else { var th = (s >= 0 ? 0 : Math.asin(min(1, -s / ray))) + (LK - max(0, s)) / ray, sg = tv === 1 ? 1 : -1; if (th < PI / 2) { a1 = debut - ray * sin(th); l1 = VOIE + sg * ray * (1 - cos(th)); } else { a1 = debut - ray; l1 = VOIE + sg * (ray + (th - PI / 2) * ray); } }
    var vx = nx - F[0] * a1 - F[1] * l1 - c.x, vy = ny - F[1] * a1 + F[0] * l1 - c.y, diff = V.angDiff(atan2(vy, vx), c.a), courbe = borne(2 * sin(borne(diff, -1.5, 1.5)) / max(20, hypot(vx, vy)), -0.052, 0.052);
    c.kap = courbe; if (abs(diff) > 0.5) but = min(but, 55);
    /* coincé contre un obstacle : reculer un peu pour prendre de l'élan */
    if (c.recT > 0) { c.recT -= dt; but = -45; courbe = 0; for (i = 0; i < cars.length; i++) { o = cars[i]; if (o === c) continue; var rx = o.x - c.x, ry = o.y - c.y, rf = rx * fx + ry * fy; if (rf < 0 && rf > -(C.len + 14) && abs(-rx * fy + ry * fx) < 20) { but = 0; c.recT = 0; } } }
    else if (v < 5 && (raison === 2 || raison === 1 && (lat < 4 && av > 60 || duel && c.att > 6))) { c.coinT += dt; if (c.coinT > (raison === 2 ? 0.6 : 2 + c.id % 3)) { c.recT = raison === 2 ? 1.1 : 1.8; if (raison === 1) c.sage = 5; c.coinT = 0; } } else c.coinT = 0;

    var acc = borne((but - v) * 9, -430, C.acc), thr = 0; if (but < -1) thr = v > -40 ? -0.7 : 0; else if (acc > 0) thr = min(1, acc / (C.acc * max(0.12, 1 - max(0, v) / C.v))); else if (acc < -90) thr = acc / 620;
    var arrete = but < 3 && but > -1 && v < 14; if (arrete) thr = 0;
    V.drive(c, thr, courbe * max(130, abs(v)) / C.steer, arrete && !(c.pousse > 0), dt); if (c.pousse > 0) c.pousse -= dt;
    if (but < v - 12 || arrete) c.brk = true; // feux stop allumés à l'arrêt
    c.cli = tv === 3 && av < 190 ? -1 : tv === 1 && av < 190 ? 1 : passeG < 0 ? -1 : 0;
    /* patience : jamais de bouchon définitif */
    c.file = file && raison === 1; // dans la file d'un feu rouge : attente normale
    if (abs(c.v) < 5 && raison !== 6 && raison !== 4 && !c.file) { c.att = (c.att || 0) + dt; if ((raison === 2 || raison === 3) && c.att > 2) klaxon(st, c, 5); } else if (c.v > 15) c.att = 0;
    c.stuck = c.att > 14 ? c.att - 10 : 0; c.motif = raison;
  }

  /* ================= textes ================= */
  var TXT = {
    choc: ['Ma prime de bon conducteur !', 'Je sors de chez le garagiste !', 'Et le clignotant, il est en option ?', 'Ça, c’est un pare-chocs de collection !'],
    bouscule: ['Eh ! Je suis pas un tourniquet !', 'Pardon ? Oui, de rien.', 'Attention, je porte des œufs !', 'On se connaît, pour se cogner ?', 'Trottoir à sens unique, monsieur !', 'Mon coude avait un nom.'],
    frole: ['Chauffard !', 'J’ai vu toute ma vie. C’était court.', 'Le trottoir, c’est MON côté !', 'Permis trouvé dans une huître ?'],
    filme: ['Attendez, je filme en vertical.', 'Ma belle-sœur va adorer.', 'Quelqu’un a vu le début ?', 'Ça fera trois vues, au moins.', 'Refais-le, j’avais le doigt devant !'],
    bravo: ['Bravo ! La même, mais juste !', 'Une autre ! Mais plus courte !', 'J’ai la chair de poule. Ou j’ai froid.', 'Il joue mieux que mon grille-pain !'],
    pluie: ['Mes cheveux ! Trois heures de brushing !', 'Ils avaient dit « éclaircies ».', 'Vite, je suis soluble !', 'Mon journal boit la tasse !'],
    groupe: ['Et là, il me rend la chèvre.', 'Mon voisin a repeint son chat.', 'Non mais dix euros le radis !', 'J’ai rêvé que j’étais une rocade.', 'Tu savais que la lagune est en location ?', 'Il a dit oui, puis il a éternué.'],
    bus: ['Le bus ? Il passait le mardi. En 1998.', 'J’attends. C’est devenu un métier.', 'Le 12 est en avance. Sur demain.', 'J’ai vu grandir cet arbre, ici.'],
    terrasse: ['Un café allongé. Moi aussi, tiens.', 'L’addition est plus salée que les frites.', 'Garçon, il y a une mouette dans ma soupe !', 'On prend un dessert ou un crédit ?'],
    chien: ['Assis, Trombone ! ASSIS !', 'Il ne mord pas. Il juge.', 'Non, Raviole, pas la moto !'],
    jogging: ['Plus que… quarante-neuf rues !', 'Je cours après mon souffle.'],
    livreur: ['Colis fragile ! Enfin, il l’était.', 'Personne ? Je le confie au pigeon.', 'Signez ici. Et là. Et là-bas.', 'C’est lourd… une enclume ? Encore ?'],
    benne: ['Attends-nous, Gérard !', 'Qui jette un piano entier ?!', 'Ça sent la rose. La rose morte.'],
    dispute: [['C’est MA place depuis 1987 !', 'Votre nom est écrit dessus ?', 'Oui ! À la craie ! Il a plu !'], ['Vous êtes garé sur mon ombre !', 'Elle n’avait qu’à bouger !', 'Elle bouge à midi !'], ['Reculez !', 'Avancez, vous !', 'Je n’ai jamais avancé de ma vie !'], ['J’avais mis un cône !', 'Je croyais que c’était de l’art !', 'C’ÉTAIT de l’art !']],
    chat: ['Minou ! J’ai ouvert du thon !', 'Il fait semblant de ne pas m’entendre.', 'Descends, on ne dira rien à papa !', 'Il est monté pour le wifi, je crois.'],
    marche: ['Ils sont beaux, mes citrons bavards !', 'Trois melons pour deux compliments !', 'Le poisson est si frais qu’il répond !', 'Goûtez ! Non, pas l’étiquette !'],
    client: ['Il est mûr ou il est vexé ?', 'Je prends juste l’odeur, merci.', 'Vous faites crédit sur les navets ?'],
    concert: ['Celle-là s’appelle « Parking en la mineur » !', 'On n’a répété que le nom du groupe !', 'Le chapeau accepte les gros billets !']
  };
  function bulle(st, q, txt, force) {
    var ru = rue(st); if (!force && ru.bT > 0 || V.distAll(st, q.x, q.y) > 480) return false;
    ru.bT = 1.6; Core.emit(st, 'bulle', { x: round(q.x), y: round(q.y), id: q.kind ? q.id : 0, txt: txt }); return true;
  }

  /* ================= densités de la journée ================= */
  function foule(st) { var h = heure(st), n = h < 5 ? 12 : h < 7 ? 16 : h < 9.5 ? 28 : h < 11.5 ? 26 : h < 14.5 ? 32 : h < 17 ? 27 : h < 20.5 ? 31 : h < 23 ? 24 : 16; return round(n * (pleut(st) ? 0.7 : 1)); }
  function trafic(st) { var h = heure(st); return h < 5 ? 9 : h < 7 ? 12 : h < 9.5 ? 18 : h < 16.5 ? 16 : h < 19.5 ? 18 : h < 23 ? 14 : 11; }
  function attrait(d, h) { d = genre(d); // probabilité d'accepter un passant dans ce quartier à cette heure
    if (d === 'centre') return 1; if (d === 'villas') return h > 7 && h < 20 ? 0.5 : 0.15; if (d === 'banlieue') return h > 6.5 && h < 21 ? 0.8 : 0.25;
    return d === 'port' ? (h > 19 || h < 2 ? 0.9 : 0.55) : h > 6 && h < 19 ? 0.55 : 0.12;
  }
  function pleut(st) { var k = st.weather && st.weather.k; return k === 'pluie' || k === 'orage'; }
  /* Densité voulue autour d'un joueur : passants à moins de 350, voitures à moins de 500. */
  var DENS_P = { centre: 12.5, port: 8.5, banlieue: 8, villas: 6, industrie: 6 }, DENS_V = { centre: 7.8, port: 7, banlieue: 6.5, villas: 5.5, industrie: 7 };
  function besoin(st, x, y) { var D = genre(V.districtAt(x, y)); return { p: round((DENS_P[D] || 6) * max(0.42, foule(st) / 32)), v: round((DENS_V[D] || 6) * max(0.5, trafic(st) / 17)) }; }
  /* Un joueur peut-il voir ce point ? Regard depuis lui et depuis les places possibles de sa caméra. */
  var OEIL = [[0, 0], [95, 0], [-95, 0], [0, 95], [0, -95]];
  function vu(st, x, y, loin, sauf) { // sauf : le joueur qui vient d'arriver, son écran change de toute façon
    var A = V.anchors(st), i, k;
    for (i = 0; i < A.length; i++) { var q = A[i], d = hypot(q.x - x, q.y - y); if (d > loin || q === sauf) continue; if (d < 60) return true; for (k = 0; k < 5; k++) { var ex = q.x + OEIL[k][0], ey = q.y + OEIL[k][1]; if (k && V.tileAt(ex, ey) === V.BUILD) continue; if (V.los(ex, ey, x, y)) return true; } }
    return false;
  }
  /* Portes par où l'on entre et sort : boutiques et maisons connues, halls des immeubles du centre (monde.js les dessine là). */
  var PORTES = null;
  function portes() {
    if (PORTES) return PORTES; PORTES = []; var v = V.city();
    function ajouter(x, y, nx, ny) { var n = V.ringNearest(x + nx * 16, y + ny * 16); PORTES.push({ x: x, y: y, nx: nx, ny: ny, bx: n.bx, by: n.by, s: n.s }); }
    v.places.forEach(function (p) { if (!/shop|pizzeria|laverie|bronzage|concession|maison|villa|hopital/.test(p.type)) return; for (var k = 0; k < 4; k++) if (V.tileAt(p.door.x + DV[k][0] * T, p.door.y + DV[k][1] * T) === V.BUILD) return ajouter(p.door.x + DV[k][0] * 16, p.door.y + DV[k][1] * 16, -DV[k][0], -DV[k][1]); });
    v.blds.forEach(function (b) {
      if (b.kind !== 'tower' || b.place) return; var C4 = [[b.w / 2, b.h, 0, 1, b.w, 1], [b.w, b.h / 2, 1, 0, b.h, -1], [b.w / 2, 0, 0, -1, b.w, -1], [0, b.h / 2, -1, 0, b.h, 1]];
      for (var k = 0; k < 4; k++) { var c = C4[k], x = (b.x + c[0]) * T, y = (b.y + c[1]) * T; if (V.tileAt(x + c[2] * 8, y + c[3] * 8) !== V.WALK) continue; var L = c[4] * T, nv = max(1, round((L - 8) / 54)), w = (L - 8 - (nv - 1) * 5) / nv, u = (4 + (nv >> 1) * (w + 5) + w / 2 - L / 2) * c[5]; return ajouter(x + abs(c[3]) * u, y + abs(c[2]) * u, c[2], c[3]); }
    });
    return PORTES;
  }
  function bandes(st, x, y) { var n = 0, L = st.rt.peds; for (var i = 0; i < L.length; i++) if (L[i].kind === 'gang' && abs(L[i].x - x) < 450 && abs(L[i].y - y) < 450) n++; return n > 2; } // assez de membres d'une bande par ici
  function sortir(st, q, enVue) { // quelqu'un sort d'un immeuble proche : il était derrière la façade, personne ne l'a vu apparaître
    var L = portes().filter(function (o) { var d = hypot(o.x - q.x, o.y - q.y); return d > 80 && d < 450; }), L2 = enVue ? L.filter(function (o) { return devant(q, o.x, o.y) && V.los(q.x, q.y, o.x + o.nx * 16, o.y + o.ny * 16); }) : L; if (L2.length) L = L2; if (!L.length) return null;
    var ru = rue(st), o = au(st, L); ru.passe = true; var p = V.creerPassant(st, o.bx, o.by, o.s, o.x - o.nx * 14, o.y - o.ny * 14); ru.passe = false; if (p.mode !== 'ring' || p.r) return p;
    p.x = o.x - o.nx * 14; p.y = o.y - o.ny * 14; p.r = { k: 'porte', x: o.x + o.nx * 16, y: o.y + o.ny * 16 }; return p;
  }
  /* Choix de la rue suivante : au hasard, en restant dans le quartier du joueur quand il y manque des voitures. */
  function choisir(st, nav) {
    var w = [0, 0, 0, 0], t = 0, d, d0 = V.distAll(st, V.nodeXY(nav.i), V.nodeXY(nav.j)), pres = rue(st).videV && d0 < 1500;
    for (d = 0; d < 4; d++) { var a = nav.i + DV[d][0], b = nav.j + DV[d][1]; if (d === (nav.d + 2) % 4 || a < 0 || b < 0 || a > NB || b > NB) continue; t += w[d] = (d === nav.d ? pres ? 1.8 : 3 : 1) * (pres ? Math.exp((d0 - V.distAll(st, V.nodeXY(a), V.nodeXY(b))) / 230) : 1) * (bouchee(st, nav.i, nav.j, d) ? 0.001 : garee(nav.i, nav.j, d) ? 0.05 : 1) * (pres && d0 < 900 && enVue(st, V.nodeXY(nav.i) + DV[d][0] * 170, V.nodeXY(nav.j) + DV[d][1] * 170) ? rue(st).rareV ? 9 : 2 : 1); }
    t *= R(st); for (d = 0; d < 4; d++) if (w[d] && (t -= w[d]) <= 0) return d; return V.chooseNext(st, nav);
  }
  /* Un véhicule arrêté (garé, abandonné) occupe-t-il cette voie ? Les habitants passent alors par une autre rue. */
  function bouchee(st, i, j, d) {
    var L = st.rt.cars, F = DV[d], x = V.nodeXY(i), y = V.nodeXY(j);
    for (var k = 0; k < L.length; k++) { var o = L[k]; if (o.drv === 'npc' && o.nav || o.drv === 'player' || abs(o.v) > 8 || o.h > 0) continue; var ox = o.x - x, oy = o.y - y, al = ox * F[0] + oy * F[1], la = -ox * F[1] + oy * F[0]; if (al > 34 && al < P * T - 34 && la > 0 && la < 38) return true; }
    return false;
  }
  function garee(i, j, d) { // une place de stationnement empiète-t-elle sur cette voie ?
    var L = V.city().parking, F = DV[d], x = V.nodeXY(i), y = V.nodeXY(j);
    for (var k = 0; k < L.length; k++) { var ox = L[k].x - x, oy = L[k].y - y, al = ox * F[0] + oy * F[1], la = -ox * F[1] + oy * F[0]; if (al > 0 && al < P * T && la > 0 && la < 38) return true; }
    return false;
  }
  /* Appelé toutes les 0,4 s : fait vivre les rues autour de chaque joueur sans rien faire apparaître ni disparaître sous ses yeux. */
  function peupler(st, neuf, civs, voit) {
    var ru = rue(st), rt = st.rt, A = V.anchors(st), n = A.length, i, k, m, av = ru.anc || []; ru.tour = ((ru.tour || 0) + 1) % n;
    ru.anc = A.map(function (q, j) { var o = av[j], dx = o ? q.x - o.x : 0, dy = o ? q.y - o.y : 0, saut = !o || hypot(dx, dy) > 450; return { x: q.x, y: q.y, vx: saut ? 0 : dx / 0.4, vy: saut ? 0 : dy / 0.4, saut: saut }; }); // un grand saut = arrivée ailleurs, l'écran change d'un coup
    var q = A[ru.tour], e = ru.anc[ru.tour]; for (i = 0; i < n; i++) if (ru.anc[i].saut && av.length) { q = A[i]; e = ru.anc[i]; }
    neuf = neuf || e.saut; var v = hypot(e.vx, e.vy), vite = v > 130, av2 = min(560, v * 1.9), ref = v > 20 ? { x: q.x + e.vx / v * av2, y: q.y + e.vy / v * av2 } : { x: q.x, y: q.y }, b = besoin(st, q.x, q.y), np = 0, nv = 0, nvu = 0, nvv = 0, L = rt.peds, C = rt.cars, c, d;
    for (i = 0; i < L.length; i++) if (L[i].kind === 'civ' && L[i].mode !== 'ko' && (d = hypot(L[i].x - ref.x, L[i].y - ref.y)) < 480) { if (d < 350) np++; if (devant(q, L[i].x, L[i].y) && V.los(q.x, q.y, L[i].x, L[i].y)) nvu++; }
    for (i = 0; i < C.length; i++) if (C[i].drv === 'npc' && (d = hypot(C[i].x - ref.x, C[i].y - ref.y)) < 620) { if (d < 500) nv++; if (devant(q, C[i].x, C[i].y) && V.los(q.x, q.y, C[i].x, C[i].y)) nvv++; }
    // patrouilles vides et vieux barrages : on ne garde que les plus proches, sinon ils bouchent les rues pendant les longues poursuites
    m = null; k = 0; var dm = 380; for (i = 0; i < C.length; i++) { c = C[i]; if (c.drv || c.type !== 'police' && c.type !== 'swat' || c.keep || c.mission || c.spot || c.t < 20) continue; k++; var dc = V.distAll(st, c.x, c.y); if (dc > dm && !vu(st, c.x, c.y, 900)) { dm = dc; m = c; } }
    if (m && k > (st.wanted.lvl ? 10 : 3)) C.splice(C.indexOf(m), 1);
    var vue = round(b.p * 0.65), faim = nvu < vue && np < b.p + 3 || np < b.p; ru.videP = faim; ru.videV = nv < b.v || nvv < b.v * 0.4 && nv < b.v + 1; ru.rareV = nvv < b.v * 0.4 && nv < b.v + 1;
    var capP = foule(st) + 10 + (n - 1) * 6, capV = trafic(st) + 5 + (n - 1) * 3;
    for (var tr = vite ? 3 : 1; tr > 0 && (faim && civs >= capP - tr + 1 || nvu < vue && np >= b.p || np > b.p + 2); tr--) { m = null; d = 0; for (i = 0; i < L.length; i++) { var p = L[i]; if (p.kind !== 'civ' || p.keep || p.fare || p.ami || p.renc || p.hostile || p.guard || p.dead || p.mode !== 'ring' && p.mode !== 'wait' && p.mode !== 'pose' || p.r && (p.r.sc || p.r.k === 'benne')) continue; k = V.distAll(st, p.x, p.y); if (k > (nvu < vue && np >= b.p || np > b.p + 2 ? 230 : 560) && k > d && !(p.r && p.r.k === 'porte') && !((p.t0 || 0) > st.t) && !vu(st, p.x, p.y, 900)) { d = k; m = p; } } if (m) { L.splice(L.indexOf(m), 1); civs--; if (hypot(m.x - ref.x, m.y - ref.y) < 350) np--; faim = nvu < vue && np < b.p + 3 || np < b.p; } }
    for (tr = vite ? 3 : 1; tr > 0 && nv < b.v && voit >= capV - tr + 1; tr--) { m = null; d = 0; for (i = 0; i < C.length; i++) { c = C[i]; if (c.drv !== 'npc' || c.keep || c.mission || c.service || c.flee || c.look || c.dead || c.cruise > 170) continue; k = V.distAll(st, c.x, c.y); if (k > 700 && k > d && !vu(st, c.x, c.y, 1050)) { d = k; m = c; } } if (m) { C.splice(C.indexOf(m), 1); voit--; } }
    for (i = neuf ? 26 : vite ? 4 : 2; i > 0 && faim && civs < capP; i--) { k = L.length; var nou = passant(st, q, ref, neuf, 60, vite ? 620 : 430, nvu < vue); if (nou) { np++; if (nou.r && nou.r.k === 'porte' || devant(q, nou.x, nou.y) && V.los(q.x, q.y, nou.x, nou.y)) nvu++; civs += max(1, L.length - k); faim = nvu < vue && np < b.p + 3 || np < b.p; } }
    for (i = neuf ? 16 : vite ? 4 : 2; i > 0 && nv < b.v && voit < capV; i--) if (voiture(st, q, ref, neuf, vite ? 2 : 1)) { nv++; voit++; }
    for (i = neuf ? 16 : 1; i > 0 && civs < foule(st); i--) if (passant(st, q, ref, neuf, 420, 1100)) civs++; // le reste du quartier, plus loin
    for (i = neuf ? 8 : 1; i > 0 && voit < trafic(st); i--) if (voiture(st, q, ref, neuf, 2)) voit++;
  }
  function devant(q, x, y) { if (q.mur == null) q.mur = !V.los(q.x, q.y, q.x + cos(q.a) * 150, q.y + sin(q.a) * 150); if (q.mur) return true; var dx = x - q.x, dy = y - q.y; return dx * cos(q.a) + dy * sin(q.a) > 0.45 * hypot(dx, dy); } // dans le champ de vision du joueur (toutes les directions s'il regarde un mur)
  function passant(st, q, ref, neuf, r0, r1, enVue) { // enVue : il manque du monde dans la rue que le joueur regarde
    var h = heure(st), ru = rue(st); if (!neuf && r0 < 100 && h > 6.5 && st.t > (ru.porteT || 0) && R(st) < (enVue ? 0.8 : 0.3)) { ru.porteT = st.t + (h < 21 ? 0.9 : 2.5) + R(st); var s0 = sortir(st, q, enVue); if (s0) return s0; }
    for (var t = 0; t < 14; t++) {
      var a = R(st) * 2 * PI, r = r0 + R(st) * (r1 - r0), n = V.ringNearest(ref.x + cos(a) * r, ref.y + sin(a) * r), D = V.blockDistrict(n.bx, n.by), p = V.ringPos(n.bx, n.by, n.s), d = hypot(p.x - q.x, p.y - q.y);
      if (neuf && enVue && t < 12 && !(devant(q, p.x, p.y) && V.los(q.x, q.y, p.x, p.y))) continue;
      if (V.bassin(n.bx, n.by) || d > 1150 || neuf && d < 45 || r0 > 100 && R(st) > attrait(D, h) || vu(st, p.x, p.y, 850, neuf && q)) continue;
      var sens = 0; if (enVue && !neuf) { for (var z2 = -1; z2 < 2; z2 += 2) { var f1 = V.ringPos(n.bx, n.by, n.s + z2 * 130), f2 = V.ringPos(n.bx, n.by, n.s + z2 * 210); if (V.los(q.x, q.y, f1.x, f1.y) && devant(q, f1.x, f1.y) || V.los(q.x, q.y, f2.x, f2.y) && devant(q, f2.x, f2.y)) sens = z2; } if (!sens && t < 10) continue; } // juste derrière un coin, en marche vers la rue du joueur
      ru.passe = !!sens; ru.neuf = neuf && V.anchors(st).length < 2; var o = V.creerPassant(st, n.bx, n.by, n.s, p.x, p.y), w = V.ringPos(n.bx, n.by, n.s + 40), z = V.ringPos(n.bx, n.by, n.s - 40); ru.neuf = ru.passe = false;
      if (sens) { o.dir = sens; o.t0 = st.t + 12; } // le temps d'arriver au coin
      else if (r0 < 100 && R(st) < 0.85) o.dir = hypot(w.x - ref.x, w.y - ref.y) < hypot(z.x - ref.x, z.y - ref.y) ? 1 : -1; return o;
    }
    return null;
  }
  function voiture(st, q, ref, neuf, rayon) {
    var ci = round((ref.x / T - 1) / P), cj = round((ref.y / T - 1) / P), v = hypot(ref.x - q.x, ref.y - q.y);
    for (var t = 0; t < 14; t++) {
      var i = ci + floor(R(st) * (2 * rayon + 1)) - rayon, j = cj + floor(R(st) * (2 * rayon + 1)) - rayon, d = floor(R(st) * 4), a = i + DV[d][0], b = j + DV[d][1]; if (i < 0 || j < 0 || i > NB || j > NB || a < 0 || b < 0 || a > NB || b > NB) continue;
      var f = 0.16 + R(st) * 0.62, u = V.lanePt(i, j, d), w = V.lanePt(a, b, d), x = u.x + (w.x - u.x) * f, y = u.y + (w.y - u.y) * f, l = hypot(x - q.x, y - q.y);
      if (l > 1250 || l < (neuf ? 70 : v > 100 ? 340 : 240) || !degage(st, x, y, 80) || garee(i, j, d) || bouchee(st, i, j, d) || !neuf && R(st) < 0.6 && hypot(w.x - ref.x, w.y - ref.y) > hypot(u.x - ref.x, u.y - ref.y) || vu(st, x, y, 1050, neuf && q) || vu(st, x + DV[d][0] * 26, y + DV[d][1] * 26, 1050, neuf && q)) continue;
      return V.creerTrafic(st, i, j, d, x, y);
    }
    return null;
  }
  function degage(st, x, y, r) { var L = st.rt.cars; for (var i = 0; i < L.length; i++) if (abs(L[i].x - x) < r && abs(L[i].y - y) < r) return false; return true; }

  /* ================= lieux fixes : abribus, terrasses, étals (mobilier.js les dessine au même endroit) ================= */
  var LIEUX = null;
  function point(bx, by, c, s, e) { var x = (bx * P + 2) * T, y = (by * P + 2) * T, G = 12 * T; return c === 0 ? { x: x + s, y: y + e, a: -PI / 2 } : c === 1 ? { x: x + G - e, y: y + s, a: 0 } : c === 2 ? { x: x + s, y: y + G - e, a: PI / 2 } : { x: x + e, y: y + s, a: PI }; }
  function pres(L, x, y, r) { for (var i = 0; i < L.length; i++) { var q = L[i].door || L[i]; if (abs(q.x - x) < r && abs(q.y - y) < r) return true; } return false; }
  function lieux() {
    if (LIEUX) return LIEUX; var v = V.city(), L = LIEUX = { abris: [], terrasses: [], marches: [] }, bx, by, c, k;
    function pris(l, a, b, d, s, r) { return l.some(function (o) { return o.bx === a && o.by === b && o.c === d && abs(o.s - s) < r; }); }
    if (V.a('marches')) [[3, 3, 2, 80, 44], [4, 6, 1, 146, 8]].forEach(function (m) { // marché du matin : allée sud du parc et place du port, un jour sur deux
      var E = []; for (k = 0; k < 6; k++) { var s3 = m[3] + k * 36 + (k > 2 ? m[4] : 0), q3 = point(m[0], m[1], m[2], s3, 43); q3.bx = m[0]; q3.by = m[1]; q3.c = m[2]; q3.s = s3; q3.n = k; E.push(q3); } L.marches.push(E);
    });
    for (by = 0; by < NB; by++) for (bx = 0; bx < NB; bx++) for (c = 0; c < 4; c++) {
      var D = genre(V.blockDistrict(bx, by)); if (!(D === 'centre' && (bx * 5 + by * 3 + c) % 4 === 0 || (D === 'banlieue' && (bx + by * 3 + c) % 7 === 0))) continue;
      var s = 176 + (c % 2 ? 0 : -46), q = point(bx, by, c, s, 27); if (pres(v.places, q.x, q.y, 55) || hypot(q.x - v.spawn.x, q.y - v.spawn.y) < 40) continue;
      q.bx = bx; q.by = by; q.c = c; q.s = s; L.abris.push(q);
    }
    v.places.forEach(function (p) {
      if (!/pizzeria|bronzage|laverie|shop|concession/.test(p.type)) return; var i = floor(p.door.x / T), j = floor(p.door.y / T), b = floor(i / P), d = floor(j / P), ix = i - b * P - 2, iy = j - d * P - 2, c2 = iy === 0 ? 0 : iy === 11 ? 2 : ix === 0 ? 3 : 1, s0 = (c2 % 2 ? iy : ix) * T + 16;
      for (k = 0; k < (p.type === 'pizzeria' ? 4 : 2); k++) { var s2 = s0 + [-52, 52, -78, 78][k], q2 = point(b, d, c2, s2, 26.5); if (s2 < 17 || s2 > 12 * T - 17 || pres(v.places, q2.x, q2.y, 41) || pris(L.abris, b, d, c2, s2, 37) || pris(L.terrasses, b, d, c2, s2, 23)) continue; q2.bx = b; q2.by = d; q2.c = c2; q2.s = s2; L.terrasses.push(q2); }
    });
    return L;
  }

  /* ================= scènes de quartier : fonction pure du jour et de l'heure ================= */
  var LIV = null, memoS = { k: -1, l: [] };
  function scenes(jour, horloge) {
    var cle = jour * 1440 + floor(horloge / 5) * 5; if (memoS.k === cle) return memoS.l;
    var h = horloge / 60, v = V.city(), L = [], lx = lieux(), k, q, n; memoS.k = cle; memoS.l = L;
    if (!LIV) LIV = v.places.filter(function (p) { return /shop|pizzeria|laverie|bronzage|maison|villa|concession/.test(p.type); });
    function garage(p) { for (var i = 0; i < v.parking.length; i++) if (v.parking[i].id === 'pk_' + p.id) return v.parking[i]; return null; }
    if (h >= 6.5 && h < 12.5 && lx.marches.length) { var M = lx.marches[jour % 2]; L.push({ id: 'marche' + jour, k: 'marche', x: (M[2].x + M[3].x) / 2, y: (M[2].y + M[3].y) / 2, a: M[0].a, etals: M }); }
    if (h >= 16.5 && h < 23 && V.a('concerts')) { n = melange(jour, 3) % 4; q = (3 * P + 8) * T; L.push({ id: 'concert' + jour, k: 'concert', x: q + [0, 0, 112, -112][n], y: q + [-112, 112, 0, 0][n], a: [-PI / 2, PI / 2, 0, PI][n] }); }
    if (h >= 8.5 && h < 19 && LIV.length) for (k = 0; k < 2; k++) { n = floor(h / 2); var p = LIV[melange(jour * 31 + n, k + 11) % LIV.length], g = garage(p); if (g && !L.some(function (o) { return o.lieu === p.id; })) L.push({ id: 'livreur' + jour + '_' + n + '_' + k, k: 'livreur', x: g.x, y: g.y, a: g.a, lieu: p.id, porte: p.door, pk: g.id }); }
    if (h >= 10 && h < 21 && LIV.length) { n = floor(h / 3); var p2 = LIV[melange(jour * 17 + n, 5) % LIV.length], g2 = garage(p2); if (g2 && !L.some(function (o) { return o.lieu === p2.id; })) L.push({ id: 'dispute' + jour + '_' + n, k: 'dispute', x: g2.x, y: g2.y, a: g2.a, lieu: p2.id, pk: g2.id }); }
    if ((h >= 8 && h < 11) || (h >= 14 && h < 19)) {
      var T2 = toits(), t = T2.length && T2[melange(jour, h < 12 ? 21 : 22) % T2.length]; if (t) L.push({ id: 'chat' + jour + (h < 12 ? 'm' : 'a'), k: 'chat', x: t.x, y: t.y, a: t.a, cx: t.cx, cy: t.cy, b: t.b });
    }
    return L;
  }
  var TOITS = null;
  function toits() { // maisons des Mouettes, vues depuis le trottoir nord ou sud
    if (TOITS) return TOITS; TOITS = []; V.city().blds.forEach(function (b, n) { if (b.kind !== 'house' || b.place) return; var haut = b.y % P === 3, y = haut ? b.y * T : (b.y + b.h) * T; TOITS.push({ x: (b.x + b.w / 2) * T, y: y + (haut ? -14 : 14), a: haut ? PI / 2 : -PI / 2, cx: (b.x + b.w / 2) * T + 12, cy: y + (haut ? 9 : -9), b: n }); }); return TOITS;
  }

  /* ================= passants ================= */
  var BUREAU = ['#C9D3DE', '#3A4A66', '#8A94A6', '#E3DCCB', '#5A3F52'], VIFS = ['#D7FF3E', '#FF5E3A', '#3DF0FF', '#FF4FA3'], SOIR = ['#B388FF', '#FF3D8B', '#1F1B2E', '#E8B93B', '#2EC4B6', '#C81D4E'];
  /* Choisit un rôle au moment où un passant apparaît. Peut ajouter des amis autour de lui. */
  function naitre(st, p) {
    var ru = rue(st), h = heure(st), D = V.blockDistrict(p.bx, p.by), x = R(st), mouille = pleut(st), k;
    p.lat = R(st) * 8 - 4; p.para = p.id % 5 < 3; if (p.kind !== 'civ') return;
    if (h >= 7 && h < 9.5 && D !== 'villas') { p.col = au(st, BUREAU); p.spd += 16; } else if (h >= 20 || h < 4) p.col = au(st, SOIR);
    if (mouille) return;
    if (x < 0.1 && ((h > 6 && h < 11) || (h > 16.5 && h < 21))) { p.role = 'jogging'; p.spd = 92 + R(st) * 20; p.col = au(st, VIFS); return; }
    if (x < 0.22 && D !== 'industrie' && D !== 'port' && h > 6 && h < 23) { p.role = 'chien'; p.acc = 'chien'; p.spd = 27 + R(st) * 9; return; }
    if (ru.passe) return; // venu pour marcher dans la rue du joueur
    if (x < 0.42) { // groupe qui discute, à l'écart du passage
      var n = 1 + floor(R(st) * 2.4), q = V.ringPos(p.bx, p.by, p.s), nx = -sin(q.a) * 5, ny = cos(q.a) * 5, dur = 25 + R(st) * 45; if (min(p.s % COTE, COTE - p.s % COTE) < 40) return;
      if (!ru.neuf && (vu(st, q.x + 17, q.y + 17, 850) || vu(st, q.x - 17, q.y - 17, 850) || vu(st, q.x + 17, q.y - 17, 850) || vu(st, q.x - 17, q.y + 17, 850))) return;
      for (k = 0; k <= n; k++) { var a = k / (n + 1) * 2 * PI + 0.6, o = k ? V.makePed(st, 'civ', q.x, q.y, { bx: p.bx, by: p.by, s: p.s, lat: 0, para: k > 1 }) : p; o.x = q.x + nx + cos(a) * 8.5; o.y = q.y + ny + sin(a) * 8.5; poser(o, 'groupe', a + PI, 'parle', dur + k * 1.5); if (k) o.col = h >= 20 || h < 4 ? au(st, SOIR) : o.col; }
      return;
    }
    var L = lieux();
    if (x < 0.56) { var ab = proche(L.abris, p.x, p.y, 420, ru, 3); if (ab && (ru.neuf || !vu(st, ab.x, ab.y, 850))) { k = prendre(ru, ab); a = ab.a; p.x = ab.x - sin(a) * [-14, 1, 15][k] + cos(a) * 3; p.y = ab.y + cos(a) * [-14, 1, 15][k] + sin(a) * 3; poser(p, 'bus', a, '', 40 + R(st) * 60); p.mode = 'wait'; p.r.lieu = ab; p.r.k2 = k; replacer(p, ab); return; } }
    if (x < 0.8 && h > 7.5 && h < 23.5) { var tb = proche(L.terrasses, p.x, p.y, 700, ru, 2); if (tb && (ru.neuf || !vu(st, tb.x, tb.y, 850))) attabler(st, p, tb); }
  }
  function aime(st) { var x = R(st); return x < 0.4 ? 'victoire' : x < 0.7 ? 'ecoute' : 'coucou'; } // le public : bras levés, tête qui bat la mesure, grands signes
  function attabler(st, p, t) {
    if (!t) return false; var ru = rue(st), k = prendre(ru, t), z = k ? -5.4 : 5.4; p.x = t.x - sin(t.a) * z; p.y = t.y + cos(t.a) * z; p.assis = 1; // les deux chaises de la table
    poser(p, 'terrasse', t.a + (k ? PI / 2 : -PI / 2), k ? 'mange' : 'parle', 40 + R(st) * 80); p.r.lieu = t; p.r.k2 = k; replacer(p, t); return true;
  }
  function replacer(p, l) { p.bx = l.bx; p.by = l.by; p.s = V.ringNearest(l.x, l.y).s; }
  function cleL(l) { return l.bx + ',' + l.by + ',' + l.c + ',' + l.s; }
  function proche(L, x, y, r, ru, max) { var b = null, bd = r; for (var i = 0; i < L.length; i++) { var d = abs(L[i].x - x) + abs(L[i].y - y), pl = ru.plein[cleL(L[i])]; if (d < bd && !(pl && pl.n >= max)) { bd = d; b = L[i]; } } return b; }
  function prendre(ru, l) { var c = cleL(l), o = ru.plein[c] || (ru.plein[c] = { n: 0, m: 0 }), k = 0; while (o.m & 1 << k) k++; o.m |= 1 << k; o.n++; return k; }
  function liberer(ru, p) { var r = p.r; if (r && r.lieu) { var o = ru.plein[cleL(r.lieu)]; if (o && o.m & 1 << r.k2) { o.m &= ~(1 << r.k2); o.n--; } } p.r = null; p.assis = 0; p.geste = null; if (p.acc === 'colis' || p.acc === 'telephone') p.acc = null; }
  /* Occupation sur place : r = { k, t: secondes restantes, … } */
  function poser(p, k, a, geste, duree) { p.mode = 'pose'; p.vx = p.vy = 0; p.a = a; p.geste = geste || null; p.r = { k: k, t: duree }; }
  function reprendre(st, p) { var k = p.r && p.r.k; liberer(rue(st), p); p.mode = k === 'feu' || k === 'pause' ? 'ring' : 'return'; p.stuckT = 0; p.vx = p.vy = 0; }

  /* Distance au joueur le plus proche, allongée quand un immeuble cache l'endroit : on préfère les rues qu'il voit. */
  function ecartVue(st, x, y) { var A = V.anchors(st), b = 1e9; for (var i = 0; i < A.length; i++) { var d = hypot(A[i].x - x, A[i].y - y); if (d < b) b = min(b, d + (d < 600 && V.los(A[i].x, A[i].y, x, y) ? devant(A[i], x, y) ? 0 : 110 : 220)); } return b; }
  function enVue(st, x, y) { var A = V.anchors(st); for (var i = 0; i < A.length; i++) if (hypot(A[i].x - x, A[i].y - y) < 700 && devant(A[i], x, y) && V.los(A[i].x, A[i].y, x, y)) return true; return false; }
  /* Au coin de la rue : traverser tout droit ? */
  function coin(st, p, a) {
    var dx = round(cos(a)), dy = round(sin(a)), bx = p.bx + dx, by = p.by + dy; if (bx < 0 || by < 0 || bx >= NB || by >= NB) return false;
    if (p.kind === 'gang') { var qg = genre(V.blockDistrict(bx, by)); if (qg !== 'port' && qg !== 'banlieue' || R(st) > 0.42) return false; } // les bandes restent sur leur territoire
    var pr = 0.42, et, eq, da = V.distAll(st, p.x, p.y); if (p.kind === 'civ' && rue(st).videP && da > 150 && da < 1300) { var tq = V.ringPos(p.bx, p.by, round(p.s / COTE) * COTE + p.dir * 150); et = ecartVue(st, p.x + dx * 170, p.y + dy * 170); eq = ecartVue(st, tq.x, tq.y); pr = et < eq ? 0.9 : 0.1; if (min(et, eq) > da + 250 && R(st) < 0.7) { p.dir = -p.dir; return false; } } // le quartier du joueur attire
    if (p.kind === 'civ' && R(st) > pr) return false;
    var c = round(p.s / COTE) * COTE, q = V.ringPos(p.bx, p.by, c + (p.dir > 0 ? -0.01 : 0.01)), mx = q.x + dx * 48, my = q.y + dy * 48, i = round((mx / T - 1) / P), j = round((my / T - 1) / P), ex = mx - V.nodeXY(i), ey = my - V.nodeXY(j), b = abs(ex) > abs(ey) ? (ex > 0 ? 0 : 2) : ey > 0 ? 1 : 3;
    p.r = { k: 'feu', t: 60, i: i, j: j, b: b, x0: q.x, y0: q.y, dx: dx, dy: dy, a: a, bx: bx, by: by }; p.mode = 'wait'; p.vx = p.vy = 0; return true;
  }
  function voieLibre(st, r) { // sans feu : personne n'arrive
    var nx = V.nodeXY(r.i) + DV[r.b][0] * 48, ny = V.nodeXY(r.j) + DV[r.b][1] * 48, L = st.rt.cars;
    for (var i = 0; i < L.length; i++) { var c = L[i], x = nx - c.x, y = ny - c.y; if (abs(c.v) < 6 || x > 260 || x < -260 || y > 260 || y < -260) continue; var f = x * cos(c.a) + y * sin(c.a), l = abs(-x * sin(c.a) + y * cos(c.a)); if (l < 60 && f > -30 && f < 50 + abs(c.v) * 2.1) return false; }
    return true;
  }
  /* Un pas de passant. Renvoie vrai si la rue s'en est occupée (sinon : fuite, esquive et retour du module 2). */
  function pieton(st, p, dt) {
    var r = p.r, m = p.mode;
    if (m !== 'ring' && m !== 'wait' && m !== 'pose' || p.fare || p.renc || p.ami || p.hostile) {
      if (r) liberer(rue(st), p); if (m === 'dodge' && !p.dit) { p.dit = 1; bulle(st, p, au(st, TXT.frole)); } return false;
    }
    if (m !== 'ring' && !r) return false;
    p.t += dt; p.dit = 0;
    if (!r) {
      var s0 = p.s, v = p.spd, q; if (p.trempe) v = max(v, 118); p.s += p.dir * v * dt; q = V.ringPos(p.bx, p.by, p.s); p.a = q.a + (p.dir < 0 ? PI : 0);
      var tx = q.x - sin(q.a) * (p.lat || 0), ty = q.y + cos(q.a) * (p.lat || 0), ex = tx - p.x, ey = ty - p.y, el = sqrt(ex * ex + ey * ey), mx = v * 1.7 * dt; if (el > mx && el < 40) { tx = p.x + ex / el * mx; ty = p.y + ey / el * mx; } p.x = tx; p.y = ty;
      if (floor(s0 / COTE) !== floor(p.s / COTE)) coin(st, p, p.a);
      else if (p.kind === 'civ' && R(st) < dt * 0.12) { var dj = R(st) < 0.12 ? -1 : V.distAll(st, p.x, p.y); if (dj < 0 || rue(st).videP && dj > 250 && dj < 900 && V.distAll(st, p.x + cos(p.a) * 40, p.y + sin(p.a) * 40) > dj) p.dir = -p.dir; }
      return true;
    }
    if (r.k === 'feu') {
      var ax = r.b % 2, w = 96 / max(56, p.spd); r.t -= dt; p.a = r.a; var wx = r.x0 - p.x, wy = r.y0 - p.y, wl = sqrt(wx * wx + wy * wy); if (wl > 1.5) { p.x += wx / wl * min(wl, 50 * dt); p.y += wy / wl * min(wl, 50 * dt); }
      if (aFeu(r.i, r.j) ? pietonVert(st.t, r.i, r.j, ax) > max(0.4, w - 2.2) && !engage(st, r) : voieLibre(st, r)) { r.k = 'trav'; r.v = max(56, p.spd); p.mode = 'ring'; p.vx = r.dx * r.v; p.vy = r.dy * r.v; rue(st).trav.push(p); }
      else if (r.t <= 0) { p.r = null; p.mode = 'ring'; } return true;
    }
    if (r.k === 'trav') {
      p.a = r.a; p.x += p.vx * dt; p.y += p.vy * dt; if ((p.x - r.x0) * r.dx + (p.y - r.y0) * r.dy < 96) return true;
      p.bx = r.bx; p.by = r.by; p.vx = p.vy = 0; var n = V.ringNearest(r.x0 + r.dx * 96, r.y0 + r.dy * 96); p.s = round(n.s / COTE) * COTE; q = V.ringPos(p.bx, p.by, p.s + 6); p.dir = (q.x - p.x) * r.dx + (q.y - p.y) * r.dy > 3 ? 1 : -1; p.s += p.dir * 0.5; p.r = null; return true;
    }
    if (r.k === 'porte') { // sort d'un immeuble, ou y entre
      var qx = r.x - p.x, qy = r.y - p.y, ql = sqrt(qx * qx + qy * qy), qv = min(60, p.spd + 12) * dt; p.vx = p.vy = 0; if (ql > qv) { p.a = atan2(qy, qx); p.x += qx / ql * qv; p.y += qy / ql * qv; return true; }
      if (r.fin) p.dead = true; else p.r = null; return true;
    }
    if (r.k === 'va') { // marche vers un point, puis occupation
      var gx = r.x - p.x, gy = r.y - p.y, gl = sqrt(gx * gx + gy * gy), sp = r.v || 60; r.t -= dt; if (gl < 3 || r.t < 0) { p.vx = p.vy = 0; p.mode = 'pose'; r.fin(st, p, r); return true; }
      p.mode = 'ring'; p.a = atan2(gy, gx); p.vx = gx / gl * sp; p.vy = gy / gl * sp; var o = V.pushOut(p.x + gx / gl * min(gl, sp * dt), p.y + gy / gl * min(gl, sp * dt), 5); p.x = o.x; p.y = o.y; return true;
    }
    if (r.k === 'benne') { // éboueurs : ils courent derrière leur camion
      var c = null, L = st.rt.cars; for (var i = 0; i < L.length; i++) if (L[i].id === r.id) c = L[i]; if (!c || c.drv !== 'npc') { reprendre(st, p); return true; }
      var ar = c.arret > 0.8, u = ar && floor(c.arret + r.n * 0.5) % 2 ? 1 : 0, bx = c.x - cos(c.a) * (42 + u * 9) - sin(c.a) * (r.n * 9 + u * 20), by = c.y - sin(c.a) * (42 + u * 9) + cos(c.a) * (r.n * 9 + u * 20), hx = bx - p.x, hy = by - p.y, hl = sqrt(hx * hx + hy * hy), vm = hl > 160 ? 230 : ar ? 60 : 112;
      p.mode = 'ring'; p.acc = u || ar && hl > 6 ? 'sac' : null; if (hl > 2) { p.a = atan2(hy, hx); p.x += hx / hl * min(hl, vm * dt); p.y += hy / hl * min(hl, vm * dt); } else p.a = c.a; if (R(st) < dt * 0.05) bulle(st, p, au(st, TXT.benne)); return true;
    }
    r.t -= dt; if (r.t <= 0) { if (r.fin) r.fin(st, p, r); else reprendre(st, p); }
    return true;
  }
  /* un véhicule est-il encore engagé sur ce passage ? */
  function engage(st, r) { var nx = V.nodeXY(r.i) + DV[r.b][0] * 44, ny = V.nodeXY(r.j) + DV[r.b][1] * 44, L = st.rt.cars; for (var i = 0; i < L.length; i++) { var c = L[i], x = abs(c.x - nx), y = abs(c.y - ny); if (x < 46 && y < 46 && abs(c.v) > 8) return true; } return false; }

  /* ================= vie de la rue, quatre fois par seconde ================= */
  function noter(st, k, d) { // ce que les passants remarquent
    if (d.x == null) return; var g = k === 'carDead' ? 3 : k === 'crash' && d.f > 0.4 ? 2 : k === 'ko' || k === 'hit' && d.kind === 'civ' ? 1 : 0; if (!g) return; var ru = rue(st); if (!ru.vu || g >= ru.vu.g) ru.vu = { x: d.x, y: d.y, g: g, t: 3 };
  }
  function pas(st, dt) {
    var ru = rue(st), rt = st.rt, A = V.anchors(st), i, k; ru.pluie = pleut(st); ru.bT -= dt;
    ru.trav.length = ru.route.length = ru.pied.length = ru.sir.length = 0; for (i = 0; i < A.length; i++) if (!A[i].car && !A[i].dedans && !(A[i].h > 40) && V.tileAt(A[i].x, A[i].y) === V.ROAD) ru.pied.push(A[i]);
    for (i = 0; i < rt.peds.length; i++) { var p = rt.peds[i]; if ((p.mode !== 'ring' && p.mode !== 'pose' || p.r) && V.tileAt(p.x, p.y) === V.ROAD) ru.route.push(p); if (p.r && p.r.k === 'trav') ru.trav.push(p); } // gens sur la chaussée
    for (i = 0; i < rt.cars.length; i++) { var c = rt.cars[i]; if ((c.siren || c.look === 'ambulance' && c.drv === 'player') && c.drv && abs(c.v) > 60) ru.sir.push(c); if (c.drv === 'player') c.figeT = abs(c.v) < 8 ? (c.figeT || 0) + dt : 0; }
    ru.lent -= dt; if (ru.lent > 0) return; ru.lent += 0.25; if (ru.lent < 0) ru.lent = 0;
    reagir(st, ru, A); ru.scT = (ru.scT || 0) + 1; if (ru.scT % 2 === 0) jouer(st, ru);
  }
  function reagir(st, ru, A) {
    var L = st.rt.peds, vu = ru.vu, rn = st.rt.renc, art = rn && rn.k === 'artiste' ? rn : null, h = heure(st), i, k, t; if (vu) { vu.t -= 0.25; if (vu.t <= 0) ru.vu = null; }
    ru.plein = {}; for (i = 0; i < L.length; i++) if (L[i].r && L[i].r.lieu) { k = cleL(L[i].r.lieu); var oc = ru.plein[k] || (ru.plein[k] = { n: 0, m: 0 }); oc.n++; oc.m |= 1 << L[i].r.k2; } // places prises, d'après les gens encore là
    for (i = 0; i < L.length; i++) {
      var p = L[i], r = p.r; if (p.kind !== 'civ' || p.mode === 'ko' || p.renc || p.ami || p.fare) continue;
      if (p.para) { if (ru.pluie && !p.assis && (!p.acc || p.acc === 'chien')) p.acc = 'parapluie'; else if (!ru.pluie && p.acc === 'parapluie') p.acc = p.role === 'chien' ? 'chien' : null; }
      p.gene = max(0, (p.gene || 0) - 0.25);
      if (p.mode !== 'ring' && p.mode !== 'wait' && p.mode !== 'pose' || r && (r.k === 'trav' || r.k === 'benne' || r.k === 'porte')) continue;
      // bousculé par un joueur à pied
      for (k = 0; k < A.length; k++) { var q = A[k]; if (q.car || q.dedans || q.h > 40) continue; var dx = p.x - q.x, dy = p.y - q.y; if (dx * dx + dy * dy < 170 && !p.gene && !(r && r.k === 'scene') && !p.assis) { p.gene = 12; if (q.vu !== st.t) { bulle(st, p, au(st, TXT.bouscule)); } if (!r) { poser(p, 'pause', atan2(-dy, -dx), 'parle', 1.6); r = p.r; } } }
      if (vu && (!r || r.k === 'groupe' || r.k === 'bus') && !p.gene) { // un accident : on sort le téléphone
        var d = hypot(p.x - vu.x, p.y - vu.y); if (d > 55 && d < 260) { p.gene = 14; if (R(st) < 0.55 && V.los(p.x, p.y, vu.x, vu.y)) { if (r) liberer(ru, p); poser(p, 'pause', atan2(vu.y - p.y, vu.x - p.x), 'montre', 4 + R(st) * 4); if (!p.acc) p.acc = 'telephone'; bulle(st, p, au(st, TXT.filme)); continue; } }
      }
      if (ru.pluie) { // sans parapluie : courir vers un abri
        if (r && (r.k === 'groupe' || r.k === 'terrasse' && !p.para)) { reprendre(st, p); continue; }
        if (!p.para && !r) { if (!p.trempe) { p.trempe = 1; bulle(st, p, au(st, TXT.pluie)); } var ab = proche(lieux().abris, p.x, p.y, 260, ru, 5); if (ab && ab.bx === p.bx && ab.by === p.by) abriter(st, p, ab); }
        continue;
      }
      p.trempe = 0; if (r) { if (r.k === 'abri') r.t = min(r.t, 2 + R(st) * 4); else if (r.k !== 'scene' && r.k !== 'va' && r.k !== 'feu' && R(st) < 0.006) bulle(st, p, au(st, r.k === 'bus' ? TXT.bus : r.k === 'terrasse' ? TXT.terrasse : r.k === 'public' ? TXT.bravo : r.k === 'etal' ? TXT.client : TXT.groupe)); continue; }
      if (art && !p.gene && hypot(p.x - art.x, p.y - art.y) < 75) { p.gene = 40; if (R(st) < 0.7) { poser(p, 'public', atan2(art.y - p.y, art.x - p.x), aime(st), 7 + R(st) * 8); continue; } }
      if (ru.conc && !p.gene && abs(p.x - ru.conc.x) + abs(p.y - ru.conc.y) < 210) { p.gene = 60; if (R(st) < 0.5 && ru.conc.n < 7) { spectateur(st, p, ru.conc); continue; } }
      if (ru.mar && !p.gene && h > 7 && abs(p.x - ru.mar.x) + abs(p.y - ru.mar.y) < 130) { p.gene = 25; if (R(st) < 0.75) { var et = ru.mar.etals[floor(R(st) * 6)], dl = (R(st) - 0.5) * 20; aller(st, p, et.x + cos(et.a) * 15 - sin(et.a) * dl, et.y + sin(et.a) * 15 + cos(et.a) * dl, 55, function (s2, q2) { poser(q2, 'etal', et.a + PI, R(s2) < 0.5 ? 'parle' : 'ecoute', 5 + R(s2) * 8); if (R(s2) < 0.6 && !q2.acc) q2.acc = 'cabas'; }); continue; } }
      if (!p.role && !p.gene && h > 8 && h < 22 && R(st) < 0.05 && genre(V.blockDistrict(p.bx, p.by)) === 'centre' && enVue(st, p.x, p.y)) { var qv = V.ringPos(p.bx, p.by, p.s); p.gene = 25; if (min(p.s % COTE, COTE - p.s % COTE) > 50 && V.tileAt(qv.x - sin(qv.a) * 26, qv.y + cos(qv.a) * 26) === V.BUILD) { poser(p, 'pause', qv.a + PI / 2, R(st) < 0.3 ? 'montre' : '', 6 + R(st) * 12); continue; } } // lèche-vitrine
      if (p.role === 'chien' && R(st) < 0.03) { poser(p, 'pause', p.a, '', 2.5 + R(st) * 3); if (R(st) < 0.4) bulle(st, p, au(st, TXT.chien)); }
      else if (p.role === 'jogging' && R(st) < 0.004) bulle(st, p, au(st, TXT.jogging));
      else if (!p.role && !p.gene && R(st) < 0.0025 && h > 7 && h < 22) { // une course à faire dans la boutique d'à côté
        var po = portes().filter(function (o) { return o.bx === p.bx && o.by === p.by && abs(o.x + o.nx * 16 - p.x) + abs(o.y + o.ny * 16 - p.y) < 26; })[0]; if (po) p.r = { k: 'porte', x: po.x - po.nx * 20, y: po.y - po.ny * 20, fin: 1 };
      } else if (!p.role && !p.gene && R(st) < 0.1 && (k = voisin(L, i)) >= 0 && (!ru.videP || enVue(st, p.x, p.y))) { // deux habitants se croisent et papotent
        var am = L[k], ca = atan2(am.y - p.y, am.x - p.x), dp = 16 + R(st) * 26; p.gene = am.gene = 45; poser(p, 'groupe', ca, 'parle', dp); poser(am, 'groupe', ca + PI, R(st) < 0.5 ? 'ecoute' : 'parle', dp + 0.4);
      } else if (!p.role && !p.gene && R(st) < 0.08 && h > 5.5 && (!ru.videP || enVue(st, p.x, p.y)) && (t = proche(lieux().abris, p.x, p.y, 40, ru, 3)) && t.bx === p.bx && t.by === p.by) { // le bus ? on l'attend
        p.gene = 90; k = prendre(ru, t); var zb = [-14, 1, 15][k] || 0; aller(st, p, t.x - sin(t.a) * zb + cos(t.a) * 3, t.y + cos(t.a) * zb + sin(t.a) * 3, 50, function (s2, q2) { q2.mode = 'wait'; q2.a = q2.r.lieu.a; q2.r.k = 'bus'; q2.r.t = 25 + R(s2) * 45; q2.r.fin = null; }); p.r.lieu = t; p.r.k2 = k;
      } else if (!p.role && !p.gene && R(st) < 0.03 && h > 8 && h < 23) { p.gene = 60; t = proche(lieux().terrasses, p.x, p.y, 90, ru, 2); if (t) aller(st, p, t.x + cos(t.a) * 9, t.y + sin(t.a) * 9, 45, function (s2, q2) { if (!attabler(s2, q2, proche(lieux().terrasses, q2.x, q2.y, 60, rue(s2), 2))) reprendre(s2, q2); }); }
    }
  }
  function voisin(L, i) { var p = L[i]; for (var k = 0; k < L.length; k++) { var o = L[k]; if (k === i || o.kind !== 'civ' || o.mode !== 'ring' || o.r || o.role || o.gene || o.keep || o.ami || o.renc || o.fare || o.dead) continue; var d = abs(o.x - p.x) + abs(o.y - p.y); if (d > 9 && d < 26) return k; } return -1; }
  function aller(st, p, x, y, v, fin) { p.r = { k: 'va', x: x, y: y, v: v, t: 14, fin: fin }; p.geste = null; }
  function abriter(st, p, ab) { var k = prendre(rue(st), ab), z = [-15, 0, 14, -8, 8][k] || 0; aller(st, p, ab.x - sin(ab.a) * z, ab.y + cos(ab.a) * z, 125, function (s2, q) { q.mode = 'wait'; q.a = ab.a; q.trempe = 0; q.r.k = 'abri'; q.r.t = 90; q.r.fin = null; }); p.r.lieu = ab; p.r.k2 = k; }
  function spectateur(st, p, c) { var n = c.n++, a = c.a + (n - 3) * 0.36 + R(st) * 0.1, d = 44 + (n % 2) * 12; aller(st, p, c.x + cos(a) * d, c.y + sin(a) * d, 62, function (s2, q) { poser(q, 'public', atan2(c.y - q.y, c.x - q.x), aime(s2), 14 + R(s2) * 22); }); }

  /* ---------- installation des scènes près des joueurs ---------- */
  function acteur(st, sc, x, y, a, geste, o) { var n = V.ringNearest(x, y), p = V.makePed(st, 'civ', x, y, { bx: n.bx, by: n.by, s: n.s, lat: 0, gene: 9 }); poser(p, 'scene', a, geste, 1e9); p.r.sc = sc.id; for (var k in o || {}) p[k] = o[k]; return p; }
  function decale(q, a, av, la) { return { x: q.x + cos(a) * av - sin(a) * la, y: q.y + sin(a) * av + cos(a) * la }; }
  var INSTALLE = {
    marche: function (st, s) { return s.etals.map(function (e, k) { var q = decale(e, e.a, -11, 0); q = V.pushOut(q.x, q.y, 5); return acteur(st, s, q.x, q.y, e.a, k % 2 ? 'appelle' : 'parle', { col: ['#2F7A56', '#C8323A', '#E8B93B', '#3A6EA5', '#8A4FA3', '#D9691E'][k], role: 'marchand' }); }); },
    concert: function (st, s) {
      var L = [['guitare', -13, '#8338EC'], ['tambour', 0, '#C8303E'], ['guitare', 13, '#1D7F86']].map(function (g, k) { var q = decale(s, s.a, k === 1 ? -9 : 0, g[1]); return acteur(st, s, q.x, q.y, s.a, g[0], { col: g[2], role: 'musicien' }); });
      s.n = 0; for (var k = 0; k < 4; k++) { var a = s.a + (k - 1.5) * 0.5, d = 40 + (k % 2) * 13, p = acteur(st, s, s.x + cos(a) * d, s.y + sin(a) * d, a + PI, aime(st), {}); p.r.k = 'public'; p.r.t = 30 + R(st) * 60; } return L;
    },
    livreur: function (st, s) {
      if (!degage(st, s.x, s.y, 40)) return null; V.makeCar(st, 'van', s.x, s.y, s.a, null, { spot: s.pk, parked: true, col: '#C98A2B' });
      var q = decale(s, s.a, -34, 0), p = acteur(st, s, q.x, q.y, s.a, '', { col: '#C98A2B', role: 'livreur' }); p.r.t = 1; p.r.fin = tournee; p.r.s = s; p.r.n = 0; p.r.de = V.pushOut(q.x, q.y, 6); return [p];
    },
    dispute: function (st, s) {
      if (degage(st, s.x, s.y, 40)) V.makeCar(st, 'citadine', s.x, s.y, s.a, null, { spot: s.pk, parked: true });
      var q = decale(s, s.a, -8, 34), w = decale(s, s.a, 9, 34); q = V.pushOut(q.x, q.y, 6); w = V.pushOut(w.x, w.y, 6); return [acteur(st, s, q.x, q.y, s.a, 'montre', { col: '#B8432F' }), acteur(st, s, w.x, w.y, s.a + PI, 'refuse', { col: '#3A6EA5' })];
    },
    chat: function (st, s) { return [acteur(st, s, s.x - 8, s.y, s.a, 'appelle', { col: '#7E5AA0', regard: 1 }), acteur(st, s, s.x + 12, s.y, s.a, 'montre', { col: '#5FA052', regard: 1, acc: 'telephone' })]; }
  };
  /* le livreur fait l'aller-retour entre son fourgon et la porte */
  function tournee(st, p) {
    var o = p.r, s = o.s, va = o.n % 2 === 0, b = va ? s.porte : o.de, n = o.n + 1; p.acc = va ? 'colis' : null; if (n > 13) { p.acc = null; return reprendre(st, p); }
    aller(st, p, b.x, b.y, 68, function (s2, q) { if (n % 2) { q.acc = null; bulle(s2, q, au(s2, TXT.livreur)); } poser(q, 'scene', q.a, n % 2 ? 'parle' : '', n % 2 ? 3 : 2); q.r.sc = s.id; q.r.s = s; q.r.n = n; q.r.de = o.de; q.r.fin = tournee; }); p.r.sc = s.id; p.r.s = s; p.r.n = o.n; p.r.de = o.de;
  }
  function jouer(st, ru) {
    var L = scenes(st.day, st.clock), i, k, vus = {}, act = st.story && st.story.active, cible = act && act.tgt; ru.conc = ru.mar = null;
    for (i = 0; i < L.length; i++) {
      var s = L[i], e = ru.sc[s.id], d = V.distAll(st, s.x, s.y); vus[s.id] = 1;
      if (ru.pluie && s.k !== 'livreur') { if (e && e.p) ranger(st, e); if (e) e.p = null; continue; }
      if (!e || !e.p) { if (d < 1050 && (!e && !ru.vecu || d > 330 && !vu(st, s.x + 38, s.y + 38, 850) && !vu(st, s.x - 38, s.y - 38, 850) && !vu(st, s.x + 38, s.y - 38, 850) && !vu(st, s.x - 38, s.y + 38, 850)) && !(cible && hypot(cible.x - s.x, cible.y - s.y) < 300) && !(e && e.fini)) { var P2 = INSTALLE[s.k](st, s); ru.sc[s.id] = e = { p: P2, s: s, t: 0, l: 0, n: 0 }; if (!P2) e.fini = d < 330; } continue; }
      if (d > 1400) { delete ru.sc[s.id]; continue; }
      var la = e.p.filter(function (p) { return p.r && p.r.sc === s.id && !p.dead; }); if (!la.length) { e.p = null; e.fini = 1; continue; }
      if (s.k === 'concert') { ru.conc = s; s.n = s.n || 0; if (R(st) < 0.02) s.n = 0; } if (s.k === 'marche') ru.mar = s;
      e.t -= 0.5; if (e.t > 0 || d > 460) continue; k = la[floor(R(st) * la.length)];
      if (s.k === 'dispute') { if (la.length < 2) continue; if (!e.l) e.d = au(st, TXT.dispute); bulle(st, la[e.l % 2], e.d[e.l], true); e.l++; e.t = 3.1; if (e.l >= e.d.length) { e.l = 0; e.t = 9 + R(st) * 6; } }
      else if (TXT[s.k] && s.k !== 'livreur') { bulle(st, s.k === 'chat' ? la[0] : k, au(st, TXT[s.k])); e.t = 9 + R(st) * 9; }
    }
    for (k in ru.sc) if (!vus[k]) { if (ru.sc[k].p) ranger(st, ru.sc[k]); delete ru.sc[k]; }
    ru.vecu = 1; benne(st, ru);
  }
  function ranger(st, e) { e.p.forEach(function (p) { if (p.r && p.r.sc === e.s.id) reprendre(st, p); }); }
  /* camion-poubelle du matin : une voiture ordinaire de la circulation devient la benne du quartier */
  function benne(st, ru) {
    var h = heure(st), L = st.rt.cars, i, c; if (h < 5.5 || h >= 10.5) return; for (i = 0; i < L.length; i++) if (L[i].service) return;
    for (i = 0; i < L.length; i++) { c = L[i]; if (c.drv !== 'npc' || c.keep || c.mission || c.type !== 'van' && c.type !== 'berline' || !c.nav || !V.distAll || V.distAll(st, c.x, c.y) < 620 || !degage2(st, c)) continue; c.dead = true; var b = V.makeCar(st, 'camion', c.x, c.y, c.a, 'npc', { service: 'benne', look: 'benne', col: '#2F7A56', cruise: 66, nav: c.nav }); for (var n = -1; n < 2; n += 2) { var p = acteur(st, { id: 'benne' }, c.x - cos(c.a) * 44, c.y - sin(c.a) * 44 + n * 8, c.a, '', { col: '#F08A12', role: 'eboueur' }); p.r = { k: 'benne', id: b.id, n: n }; } return; }
  }
  function degage2(st, c) { var L = st.rt.cars; for (var i = 0; i < L.length; i++) if (L[i] !== c && abs(L[i].x - c.x) < 80 && abs(L[i].y - c.y) < 80) return false; return true; }

  /* ================= branchement : m7 est appelé à chaque pas du monde et à chaque événement ================= */
  if (typeof BetonVie !== 'undefined') {
    var step0 = BetonVie.step, note0 = BetonVie.note;
    BetonVie.step = function (st, dt) { step0(st, dt); pas(st, dt); };
    BetonVie.note = function (st, k, d) { note0(st, k, d); if (st.rt) noter(st, k, d); };
  }
  return {
    CYCLE: CYCLE, aFeu: aFeu, phase: phase, feu: feu, pietonVert: pietonVert, conduire: conduire, pieton: pieton, naitre: naitre, foule: foule, trafic: trafic, besoin: besoin, peupler: peupler, vu: vu, bandes: bandes, portes: portes, degage: degage,
    lieux: lieux, scenes: scenes, TXT: TXT, pas: pas, bulle: bulle
  };
})();
