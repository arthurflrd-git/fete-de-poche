/* Grand Thune City 3D — partie « cinema » : la caméra de mise en scène.
 * Dialogues filmés (plans larges, champ et contrechamp, gros plans), moments forts (réussite, K.O., arrestation),
 * cabine d'essayage, appareil photo, plans de l'écran titre, arrivée en jeu.
 * Rien ici ne change la partie : des acteurs sont ajoutés à l'image (ctx.tournage, lu par « persos ») et la caméra est prise (G.prise).
 * L'interface (scene-ui.js) pilote tout par GTC3D.cine.
 */
GTC3D.parties.cinema = function (ctx) {
  'use strict';
  var G = GTC3D, THREE = ctx.THREE, V = ctx.V, cam = ctx.camera, C = ctx.cam, PI = Math.PI;
  var RECUL_ETAL = 14; // distance entre le point d'accueil de la friperie et son étal
  var F = ctx.tournage = { actif: false, acteurs: [], dt: 0, t: 0, sansMoi: false, vide: null };
  var mode = '', T0 = 0, tm = 0, plans = [], ip = 0, tp = 0, sujet = { x: 0, y: 0 }, derniere = 0, fini = null, calme = false;
  var dehors = { x: 0, y: 0, a: 0, auto: false, ok: false }; // dernière position du joueur avant un K.O. ou une arrestation
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function doux(u) { u = borne(u, 0, 1); return u * u * (3 - 2 * u); }
  function mel(a, b, k) { return a + (b - a) * k; }
  /* AIR : joueur filmé en plein ciel (avion, saut, parachute). Son « sol » est sa propre altitude ; q : ce qui bouge, à suivre. */
  var AIR = null;
  function enAir(st) { var p = st && st.player, c = p && p.car && st.rt.playerCar, h = c ? c.h || 0 : p && p.para ? p.para.h : 0; AIR = h > 0 && !st.rt.inside ? { x: c ? c.x : p.x, y: c ? c.y : p.y, h: h, h0: h, q: c || p, voile: !c, haut: h - Math.max(0, ctx.solY(c ? c.x : p.x, c ? c.y : p.y)) > 40 } : null; }
  function sol(x, y) { return AIR && Math.abs(x - AIR.x) + Math.abs(y - AIR.y) < 0.5 ? AIR.h : ctx.solY(x, y); }
  function paysage() { return cam.aspect > 1; }

  /* ================= cadrage =================
   * Un plan : objectif de départ p, point visé c (x, y, hauteur), largeur et hauteur utiles autour du point visé, d = durée.
   * p2 et c2 : arrivée d'un mouvement lent. L'angle de vue se déduit de l'écran : le même plan tient sur un téléphone en portrait. */
  var P = { x: 0, y: 0, h: 0 }, Q = { x: 0, y: 0, h: 0 };
  function entre(o, a, b, k) { if (!b) b = a; o.x = mel(a[0], b[0], k); o.y = mel(a[1], b[1], k); o.h = mel(a[2], b[2], k); }
  function poser(pl, t) {
    var k = calme ? (pl.fin ? 1 : 0) : pl.lin ? borne(t / pl.d, 0, 1) : doux(t / pl.d); entre(P, pl.p, pl.p2, k); entre(Q, pl.c, pl.c2, k);
    var D = Math.sqrt((P.x - Q.x) * (P.x - Q.x) + (P.y - Q.y) * (P.y - Q.y) + (P.h - Q.h) * (P.h - Q.h)) || 1, demi = Math.max(pl.h / 2, pl.w / 2 / cam.aspect), f = borne(2 * Math.atan(demi / D) * 180 / PI, 12, 88);
    if (Math.abs(cam.fov - f) > 0.02) { cam.fov = f; cam.updateProjectionMatrix(); }
    var bas = pl.libre ? 0 : demi * 0.2; // le texte occupe le bas de l'image : le sujet monte un peu
    cam.position.set(P.x, P.h, P.y); cam.lookAt(Q.x, Q.h - bas, Q.y);
  }

  /* ================= acteurs ================= */
  var QUI = null;
  function cast(q) { QUI = QUI || (typeof BetonEmpire !== 'undefined' ? BetonEmpire.CAST : {}); return QUI[q] || { col: '#5BC0EB' }; }
  function acteur(id, genre, x, y, a, plus) { var A = { id: 'film-' + id, genre: genre, kind: 'film', mode: 'pose', geste: '', x: x, y: y, a: a, vers: null, parle: false, tel: false, neuf: true }, k; for (k in plus || {}) A[k] = plus[k]; if (!A.col) A.col = '#5BC0EB'; F.acteurs.push(A); return A; }
  function moiFilm(x, y, a, plus) { var A = acteur('moi', 'joueur', x, y, a, plus); A.moi = true; return A; }

  /* ================= dialogues ================= */
  var D = null;
  function obstacle(st, x, y, r) { // véhicule posé sur le plateau ?
    var cs = st.rt.cars || [], i; for (i = 0; i < cs.length; i++) { var dx = cs[i].x - x, dy = cs[i].y - y; if (dx * dx + dy * dy < r * r) return true; } return false;
  }
  function bloque(st, px, py, ph, cx, cy, ch) { // quelque chose entre l'objectif et le visage ?
    var n = 7, i, k, m = 0; for (i = 0; i <= n; i++) { k = i / n * 0.86; if (G.touche(mel(px, cx, k), mel(py, cy, k), mel(ph, ch, k))) m += 3; else if (mel(ph, ch, k) < 22 && obstacle(st, mel(px, cx, k), mel(py, cy, k), 24)) m += 1; } return m;
  }
  function plan(p, c, w, h, d, plus) { var o = { p: p, c: c, w: w, h: h, d: d || 6 }, k; for (k in plus || {}) o[k] = plus[k]; return o; }
  /* Plans autour de celui qui parle (S), face à celui qui écoute (L) ; s : côté de la caméra, le même pendant toute la scène. */
  function epaule(S, L, s) { var dx = S.x - L.x, dy = S.y - L.y, d = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / d * s, ny = dx / d * s, g = sol(L.x, L.y), gs = sol(S.x, S.y); dx /= d; dy /= d;
    return plan([L.x - dx * 10 + nx * 6.4, L.y - dy * 10 + ny * 6.4, g + 17.6], [S.x - nx * 1.6, S.y - ny * 1.6, gs + 14.6], 14, 13, 9, { p2: [L.x - dx * 8 + nx * 6, L.y - dy * 8 + ny * 6, g + 17.3] }); }
  function serre(S, L, s) { var a = Math.atan2(L.y - S.y, L.x - S.x) + s * 0.52, g = sol(S.x, S.y); return plan([S.x + Math.cos(a) * 24, S.y + Math.sin(a) * 24, g + 16.6], [S.x, S.y, g + 15.9], 7.4, 7.6, 9, { p2: [S.x + Math.cos(a - s * 0.07) * 21, S.y + Math.sin(a - s * 0.07) * 21, g + 16.4] }); }
  function detail(S, L, s) { var a = Math.atan2(L.y - S.y, L.x - S.x) + s * 0.95, g = sol(S.x, S.y); return plan([S.x + Math.cos(a) * 19, S.y + Math.sin(a) * 19, g + 8.4], [S.x, S.y, g + 15], 14, 14, 1.7, { p2: [S.x + Math.cos(a - s * 0.16) * 18, S.y + Math.sin(a - s * 0.16) * 18, g + 9] }); }
  function large(S, L, s, d) { var mx = (S.x + L.x) / 2, my = (S.y + L.y) / 2, a = Math.atan2(L.y - S.y, L.x - S.x) + s * (PI / 2 - 0.25), g = sol(S.x, S.y); return plan([mx + Math.cos(a + 0.35 * s) * 74, my + Math.sin(a + 0.35 * s) * 74, g + (D.haut || 46)], [mx, my, g + 17], 44, 34, d || 2, { p2: [mx + Math.cos(a) * 52, my + Math.sin(a) * 52, g + 15], c2: [mx, my, g + 11.5] }); }
  function seul(S, a, d) { var g = sol(S.x, S.y); return plan([S.x + Math.cos(a) * 58, S.y + Math.sin(a) * 58, g + (D.haut || 34)], [S.x, S.y, g + 14], 34, 32, d || 1.9, { p2: [S.x + Math.cos(a - 0.2) * 36, S.y + Math.sin(a - 0.2) * 36, g + 14], c2: [S.x, S.y, g + 12] }); }
  function noter(st, pl) { var a = pl.p2 || pl.p, c = pl.c2 || pl.c; return bloque(st, a[0], a[1], a[2], c[0], c[1], c[2]) + (pl.p2 ? bloque(st, pl.p[0], pl.p[1], pl.p[2], pl.c[0], pl.c[1], pl.c[2]) * 0.5 : 0); }
  /* Chacun chez soi au téléphone : « (au téléphone) » en pleine scène, ou épilogue loin du rendez-vous. */
  var CHEZ = { mama: 'garageport', ribaud: 'ga1', zezette: 'change', mollet: 'police', baron: 'vi1', parpaing: 'vi1', pelagie: 'superette', ondine: { dock: 'dk_ouest' } };
  function auSec(q) { var t = ctx.solY(q.x, q.y) < -3 && V.landNear(q.x, q.y); if (!t && q.x > V.W * ctx.T) t = V.pushOut(q.x, q.y, 46); return t || q; } // au ponton, la scène se joue sur le quai ; sur l'île, à l'écart des stores
  function chez(q, sinon) { var p = CHEZ[q] && typeof BetonEmpire !== 'undefined' && BetonEmpire.pos(CHEZ[q]); return auSec(p ? { x: p.x + 13, y: p.y - 6 } : sinon); }
  function cadrer(st, k, A) { var b = 1e9, ba = 0, i, th, n; for (i = 0; i < 12; i++) { th = i * PI / 6 + (k === 'toi' ? st.player.a : 0.4); n = noter(st, seul(A, th)) + noter(st, serre(A, { x: A.x + Math.cos(th) * 15, y: A.y + Math.sin(th) * 15 }, 1)) - Math.min(G.recul(A.x, A.y, sol(A.x, A.y) + 16, th, 0, 160), 160) / 70; if (n < b) { b = n; ba = th; } } D.ang[k] = ba; A.a = ba + 0.3; }
  function visage(q) { return { x: q.x, y: q.y }; }
  /* qui : liste des personnages qui parlent ; lieu : {x, y} du rendez-vous. */
  function dialogue(st, o) {
    if (!pret(st)) return false; var pj = st.player, qui = o.qui.filter(function (q, i, t) { return q !== 'toi' && t.indexOf(q) === i; }).slice(0, 3), base = auSec({ x: o.lieu.x + 13, y: o.lieu.y - 6 }), lx = base.x, ly = base.y, tels = o.tel || [], loins;
    enAir(st); var dedans = !!st.rt.inside, face = !dedans && !(AIR && AIR.haut) && Math.hypot(pj.x - o.lieu.x, pj.y - o.lieu.y) < 300; D = { st: st, qui: {}, cote: 1, face: face, haut: 46, i: 0, ang: {} }; loins = face ? qui.filter(function (q) { return tels.indexOf(q) >= 0; }) : []; if (loins.length === qui.length) loins = []; qui = qui.filter(function (q) { return loins.indexOf(q) < 0; });
    F.acteurs.length = 0; F.sansMoi = face && !pj.car && !AIR; if (!qui.length && !face) { D = null; return false; }
    if (face) { // face à face : on cherche l'orientation et le côté de caméra les mieux dégagés
      var best = 1e9, bt = 0, bs = 1, i, s, th, cx, cy, S = { x: lx, y: ly }, L = { x: 0, y: 0 }, prefer = Math.atan2(pj.y - ly, pj.x - lx);
      for (i = 0; i < 12; i++) for (s = -1; s <= 1; s += 2) {
        th = prefer + i * PI / 6; cx = lx + Math.cos(th) * 15; cy = ly + Math.sin(th) * 15; L.x = cx; L.y = cy;
        var n = (ctx.hauteurTuile(cx, cy) > 0 ? 40 : 0) + (sol(cx, cy) < -3 ? 40 : 0) + (obstacle(st, cx, cy, 20) ? 6 : 0) + Math.abs(sol(cx, cy) - sol(lx, ly)) * 2 + Math.min(i, 12 - i) * 0.25 + noter(st, epaule(S, L, s)) + noter(st, epaule(L, S, -s)) + noter(st, serre(S, L, s)) + noter(st, serre(L, S, -s)) * 0.6 + noter(st, large(S, L, s)) * 0.8;
        n -= Math.min(G.recul(lx, ly, sol(lx, ly) + 16, th, 0, 160), 160) / 60; // profondeur derrière celui qui parle
        if (n < best) { best = n; bt = th; bs = s; }
      }
      D.cote = bs; cx = Math.cos(bt); cy = Math.sin(bt); D.qui.toi = moiFilm(lx + cx * 15, ly + cy * 15, bt + PI);
      qui.forEach(function (q, i) { var c = cast(q), k = i ? (i % 2 ? 1 : -1) * 9.5 : 0; D.qui[q] = acteur(q, q, lx - cy * k * bs - cx * (i ? 4 : 0), ly + cx * k * bs - cy * (i ? 4 : 0), bt + (i ? (i % 2 ? -0.35 : 0.35) * bs : 0), { col: c.col, skin: c.skin }); });
      D.vide = F.vide = { x: lx + cx * 7, y: ly + cy * 7, r: 46 + Math.hypot(lx - o.lieu.x - 13, ly - o.lieu.y + 6) };
      loins.forEach(function (q) { var c = cast(q), p = chez(q, { x: lx + 260, y: ly }); cadrer(st, q, D.qui[q] = acteur(q, q, p.x, p.y, 0, { col: c.col, skin: c.skin, tel: true })); });
    } else { // au téléphone : chacun chez soi
      var pris = []; qui.forEach(function (q) { var c = cast(q), p = q === o.who ? base : chez(q, base), n = pris.filter(function (z) { return Math.hypot(z.x - p.x, z.y - p.y) < 30; }).length; pris.push(p); D.qui[q] = acteur(q, q, p.x + (n ? (n % 2 ? 12 : -12) : 0), p.y + (n ? 5 : 0), 0, { col: c.col, skin: c.skin, tel: true }); });
      if (!dedans && !pj.car && !AIR) { D.qui.toi = moiFilm(pj.x, pj.y, pj.a, { tel: true }); F.sansMoi = true; }
      D.vide = F.vide = { x: lx, y: ly, r: 40 };
      for (var k in D.qui) cadrer(st, k, D.qui[k]);
    }
    commencer('dialogue'); return true;
  }
  /* Choisit les plans et le jeu d'acteur d'une réplique. */
  function replique(qui, texte, i, total) {
    if (!D) return; var S = D.qui[qui] || D.qui.toi || D.qui[Object.keys(D.qui)[0]], k, A, L, s, liste = [], x = String(texte || '').toLowerCase(); D.i = i;
    if (!D.qui[qui] && qui === 'toi') S = D.qui[Object.keys(D.qui)[0]];
    var parle = D.qui[qui] === S;
    for (k in D.qui) { A = D.qui[k]; A.parle = A === S && parle; if (A.tel) A.geste = ''; else A.geste = A === S && parle ? (/ha ha|haha|hé hé|hi hi|rigol/.test(x) ? 'rit' : /jamais|pas question|impossible|aucun|personne|\bnon\b/.test(x) ? 'refuse' : /voilà|là-bas|regarde|va |file|fonce|rapporte|ramène|trouve|port|quai|gare/.test(x) ? 'montre' : 'parle') : 'ecoute'; }
    F.vide = S.tel && S !== D.qui.toi ? { x: S.x, y: S.y, r: 40 } : D.vide;
    if (D.face && !(parle && S.tel)) {
      L = S === D.qui.toi ? (D.qui[avant] && !D.qui[avant].tel ? D.qui[avant] : D.qui[Object.keys(D.qui)[1]]) : D.qui.toi; if (S !== D.qui.toi) avant = qui; for (k in D.qui) { A = D.qui[k]; A.vers = visage(A === S ? L : S); }
      s = S === D.qui.toi ? -D.cote : D.cote; // la caméra reste du même côté de la ligne des regards
      if (i === 0) liste = [large(S, L, s, 2), epaule(S, L, s)]; else if (total > 2 && i % 3 === 2) liste = [detail(S, L, s), serre(S, L, s)]; else liste = [i % 2 ? serre(S, L, s) : epaule(S, L, s)];
      if (liste.length === 1 && noter(D.st, liste[0]) > 3) liste[0] = noter(D.st, serre(S, L, s)) <= 3 ? serre(S, L, s) : large(S, L, s, 6);
    } else {
      var a = D.ang[qui] != null && D.qui[qui] ? D.ang[qui] : D.ang[Object.keys(D.ang)[0]]; L = { x: S.x + Math.cos(a + 0.35) * 15, y: S.y + Math.sin(a + 0.35) * 15 }; S.vers = L;
      liste = i === 0 ? [seul(S, a, 2.2), serre(S, L, -1)] : [i % 2 ? serre(S, L, -1) : plan([S.x + Math.cos(a) * 30, S.y + Math.sin(a) * 30, sol(S.x, S.y) + 13], [S.x, S.y, sol(S.x, S.y) + 12.4], 15, 15, 9, { p2: [S.x + Math.cos(a) * 27, S.y + Math.sin(a) * 27, sol(S.x, S.y) + 14] })];
    }
    sujet.x = S.x; sujet.y = S.y; jouer(liste);
  }
  var avant = '';

  /* ================= moments forts (2 s au plus) ================= */
  function moment(st, k, quand) {
    if (!pret(st) && !mode) return false; if (mode) finir(true); if (k === 'succes') enAir(st); else AIR = null; var pj = st.player, x, y, a, g, A, i, c = null; F.acteurs.length = 0; F.vide = null; F.sansMoi = false;
    if (k === 'succes') {
      if (st.rt.inside) return false; var au = pj.car && st.rt.playerCar; x = au ? au.x : pj.x; y = au ? au.y : pj.y; a = au ? au.a : pj.a; g = sol(x, y);
      if (!au && !AIR) { A = moiFilm(x, y, a, { geste: 'victoire' }); F.sansMoi = true; F.vide = { x: x, y: y, r: 26 }; }
      var R = au ? 78 : 34, w = au ? 62 : 24, h = au ? 44 : 27, b = 1e9, bs = 1, ab = a, mer = au && (V.CARS[au.type] || {}).boat; for (var tour = 0; tour < 8 && b > 0; tour++) for (i = -1; i <= 1; i += 2) { var at = a + (tour % 2 ? 1 : -1) * Math.ceil(tour / 2) * PI / 4, n = 0; [0.2, 0.75].forEach(function (z) { var ex = x + Math.cos(at + z * i) * R, ey = y + Math.sin(at + z * i) * R; n += bloque(st, ex, ey, g + 9, x, y, g + 13) + (mer && sol(ex, ey) > -3 ? 2 : 0); }); if (n < b) { b = n; bs = i; ab = at; } } a = ab;
      c = [plan([x + Math.cos(a + 0.75 * bs) * R, y + Math.sin(a + 0.75 * bs) * R, g + (au ? 12 : 5)], [x, y, g + (au ? 9 : 12.5)], w, h, 1.9, { p2: [x + Math.cos(a + 0.2 * bs) * R * 0.86, y + Math.sin(a + 0.2 * bs) * R * 0.86, g + (au ? 18 : 9)], lin: 1 })];
    } else {
      if (!dehors.ok) return false; x = dehors.x; y = dehors.y; a = dehors.a; if (dehors.auto) { i = V.pushOut(x - Math.sin(a) * 24, y + Math.cos(a) * 24, 8); x = i.x; y = i.y; } g = sol(x, y); F.vide = { x: x, y: y, r: 40 }; F.sansMoi = Math.hypot(pj.x - x, pj.y - y) < 80;
      if (k === 'ko') { moiFilm(x, y, a, { mode: 'ko', ko: 9 }); F.acteurs[0].geste = ''; var bk = 1e9, ak = a + 2; for (i = 0; i < 12; i++) { var ek = a + 2 + i * PI / 6, mk = Math.min(i, 12 - i) * 0.1; for (var rk = 14; rk < 60; rk += 9) if (G.touche(x + Math.cos(ek) * rk, y + Math.sin(ek) * rk, g + 20)) mk += 30 / rk; if (mk < bk) { bk = mk; ak = ek; } } // du côté le plus dégagé, jamais dans un mur
        c = [plan([x + Math.cos(ak) * 30, y + Math.sin(ak) * 30, g + 13], [x, y, g + 5], 30, 24, 1.9, { p2: [x + Math.cos(ak + 0.3) * 27, y + Math.sin(ak + 0.3) * 27, g + 20], c2: [x, y, g + 3], lin: 1 })]; }
      else { // arrestation : mains en l'air, deux agents
        var best = 1e9, ba = a; for (i = 0; i < 12; i++) { var e = a + i * PI / 6, m = bloque(st, x + Math.cos(e) * 44, y + Math.sin(e) * 44, g + 10, x, y, g + 13) + Math.min(i, 12 - i) * 0.1; if (m < best) { best = m; ba = e; } }
        moiFilm(x, y, ba, { geste: 'mainshaut' }); [-1, 1].forEach(function (s) { var q = V.pushOut(x - Math.cos(ba) * 9 - Math.sin(ba) * 13 * s, y - Math.sin(ba) * 9 + Math.cos(ba) * 13 * s, 7); acteur('agent' + s, 'cop', q.x, q.y, Math.atan2(y - q.y, x - q.x), { geste: s > 0 ? 'defi' : 'croise', vers: { x: x, y: y } }); });
        c = [plan([x + Math.cos(ba + 0.55) * 46, y + Math.sin(ba + 0.55) * 46, g + 7], [x, y, g + 11.5], 36, 27, 1.9, { p2: [x + Math.cos(ba + 0.15) * 38, y + Math.sin(ba + 0.15) * 38, g + 11], lin: 1 })];
      }
    }
    sujet.x = x; sujet.y = y; commencer('moment'); F.quoi = k; jouer(c, quand); return true;
  }

  /* ================= cabine d'essayage ================= */
  var studio = null, E = { a: 0.35, v: 0, zone: 'tout', z: 1, tenir: 0, dec: 0 }, SX = -1500, SY = 1500, SH = 60;
  function batirStudio() {
    var c = document.createElement('canvas'), g, i, r, d; c.width = 512; c.height = 256; g = c.getContext('2d'); d = g.createLinearGradient(0, 0, 0, 256); d.addColorStop(0, '#171029'); d.addColorStop(0.42, '#3a2352'); d.addColorStop(0.7, '#7a3a5e'); d.addColorStop(0.84, '#a85c50'); d.addColorStop(0.9, '#5a3048'); d.addColorStop(1, '#4a2a44'); g.fillStyle = d; g.fillRect(0, 0, 512, 256);
    g.globalAlpha = 0.1; for (i = 0; i < 64; i++) { g.fillStyle = i % 2 ? '#ffd9a0' : '#120b22'; g.fillRect(i * 8, 0, 8, 256); } g.globalAlpha = 1; // tentures rayées
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; studio = new THREE.Group(); var h = SH;
    var fond = new THREE.Mesh(new THREE.CylinderGeometry(88, 88, 150, 40, 1, true), new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false })); fond.position.set(SX, h + 60, SY);
    c = document.createElement('canvas'); c.width = c.height = 512; g = c.getContext('2d'); g.fillStyle = '#4a2a44'; g.fillRect(0, 0, 512, 512); r = g.createRadialGradient(256, 256, 10, 256, 256, 250); r.addColorStop(0, '#c98a62'); r.addColorStop(0.3, '#8f5563'); r.addColorStop(1, '#4a2a44'); g.fillStyle = r; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(255,220,150,.5)'; g.lineWidth = 4; g.beginPath(); g.arc(256, 256, 42, 0, 7); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(256, 256, 50, 0, 7); g.stroke();
    tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; var pl = new THREE.Mesh(new THREE.CircleGeometry(90, 40), new THREE.MeshBasicMaterial({ map: tx, fog: false })); pl.rotation.x = -PI / 2; pl.position.set(SX, h + 0.05, SY);
    fond.frustumCulled = pl.frustumCulled = false; studio.add(fond, pl); studio.visible = false; ctx.scene.add(studio);
  }
  function essai(tenue) { // ouvre la cabine ou change la tenue montrée
    if (mode !== 'essai') { if (mode) finir(true); if (!pret(null)) return false; if (!studio) batirStudio(); F.acteurs.length = 0; F.sansMoi = false; F.vide = null; var A = moiFilm(SX, SY, 0, { essai: true, geste: '', hs: SH }); A.fixe = true; E.a = 0.35; E.v = 0; E.zone = 'tout'; E.z = 0; studio.visible = true; commencer('essai'); sujet.heure = 15.2 * 60; }
    sujet.x = SX; sujet.y = SY; F.acteurs[0].tenue = tenue; return true;
  }
  function essaiGeste(g) { if (mode === 'essai') F.acteurs[0].geste = g || ''; }
  var ZONES = { tout: [10.2, 22.5, 16], tete: [16.9, 7.4, 8], haut: [12.6, 11.5, 12], bas: [4.2, 11.5, 10] };
  function majEssai(dt) {
    E.tenir = Math.max(0, E.tenir - dt); E.v *= Math.exp(-dt * 3); if (!calme && E.tenir <= 0) E.v += (0.45 - E.v) * Math.min(1, dt * 1.5); E.a += E.v * dt; var z = ZONES[E.zone] || ZONES.tout, k = E.z ? Math.min(1, dt * 7) : 1; if (!E.z) { E.h = z[0]; E.l = z[1]; E.w = z[2]; E.z = 1; } E.h += (z[0] - E.h) * k; E.l += (z[1] - E.l) * k; E.w += (z[2] - E.w) * k;
    F.acteurs[0].a = E.a; F.acteurs[0].vers = E.zone === 'tete' ? { x: SX + 50, y: SY } : null; var h = SH, ph = E.zone === 'tout' ? h + 13 : h + E.h + 1, W = window.innerWidth, H = window.innerHeight, large = W > H * 1.05, demi = Math.max(E.l / 2, E.w / 2 / (cam.aspect * (large ? 0.5 : 1)));
    if (!large) demi = Math.max(E.l / 2 / 0.46, E.w / 2 / cam.aspect); cam.fov = borne(2 * Math.atan(demi / 62) * 180 / PI, 4, 60); cam.setViewOffset(W, H, large ? W * 0.23 : 0, large ? 0 : H * 0.25, W, H); cam.updateProjectionMatrix();
    cam.position.set(SX + 62, ph, SY); cam.lookAt(SX, h + E.h, SY);
  }

  /* ================= appareil photo ================= */
  var A = { x: 0, y: 0, h: 0, yaw: 0, pitch: 0, fov: 50, cx: 0, cy: 0, pose: '' }, tmp = new THREE.Vector3();
  function photo(st) {
    if (mode) finir(true); if (!pret(st)) return false; enAir(st); var pj = st.player, au = pj.car && st.rt.playerCar; F.acteurs.length = 0; F.vide = null; cam.updateMatrixWorld(); cam.getWorldDirection(tmp);
    A.x = cam.position.x; A.y = cam.position.z; A.h = cam.position.y; A.yaw = Math.atan2(tmp.z, tmp.x); A.pitch = Math.asin(borne(tmp.y, -1, 1)); A.fov = borne(cam.fov, 20, 70); A.cx = au ? au.x : pj.x; A.cy = au ? au.y : pj.y; A.pose = '';
    F.sansMoi = !au && !AIR && !st.rt.inside; if (F.sansMoi) moiFilm(pj.x, pj.y, pj.a, { fixe: true }); commencer('photo'); return true;
  }
  function majPhoto(dt) {
    var e = cine.entree, v = 58 * dt * (e.vite ? 2.4 : 1) * (A.fov / 50), fx = Math.cos(A.yaw), fy = Math.sin(A.yaw), nx, ny, nh; A.yaw += e.dx * 0.0034 * (A.fov / 55); A.pitch = borne(A.pitch - e.dy * 0.003 * (A.fov / 55), -1.45, 1.35); if (e.zoom) A.fov = borne(A.fov * Math.exp(e.zoom), 14, 78); e.dx = e.dy = e.zoom = 0;
    nx = A.x + (fx * -e.my - fy * e.mx) * v; ny = A.y + (fy * -e.my + fx * e.mx) * v; nh = A.h + e.mz * v * 0.8; var dx = nx - A.cx, dy = ny - A.cy, d = Math.sqrt(dx * dx + dy * dy); if (d > 330) { nx = A.cx + dx / d * 330; ny = A.cy + dy / d * 330; }
    nh = borne(nh, sol(nx, ny) + 2.5, AIR ? AIR.h + 200 : 280); if (!G.touche(nx, ny, nh)) { A.x = nx; A.y = ny; A.h = nh; } else if (!G.touche(nx, A.y, A.h)) A.x = nx; else if (!G.touche(A.x, ny, A.h)) A.y = ny; else if (!G.touche(A.x, A.y, nh)) A.h = nh;
    if (F.acteurs[0]) { F.acteurs[0].geste = A.pose; F.acteurs[0].vers = { x: A.x, y: A.y }; } if (cam.fov !== A.fov) { cam.fov = A.fov; cam.updateProjectionMatrix(); }
    cam.position.set(A.x, A.h, A.y); var cp = Math.cos(A.pitch); cam.lookAt(A.x + fx * cp * 50, A.h + Math.sin(A.pitch) * 50, A.y + fy * cp * 50); sujet.x = A.x + Math.cos(A.yaw) * 12; sujet.y = A.y + Math.sin(A.yaw) * 12;
  }
  var pr = {};
  function voit(x, y, h, dmax, exact) { // dans le cadre et pas caché derrière un mur
    G.projeter(x, y, h, pr); if (!pr.devant || pr.d > dmax || pr.x < window.innerWidth * 0.04 || pr.x > window.innerWidth * 0.96 || pr.y < window.innerHeight * 0.03 || pr.y > window.innerHeight * 0.97) return false;
    var n = Math.min(24, Math.ceil(pr.d / 14)), i; for (i = 1; i < n; i++) { var k = i / n * (exact ? 0.88 : 0.96); if (G.touche(mel(A.x, x, k), mel(A.y, y, k), mel(A.h, h, k))) return false; } return true;
  }
  /* Ce que voit l'appareil : sert aux défis photo. */
  function vus(st) {
    cam.updateMatrixWorld(); var o = { vus: {}, gens: 0, etoiles: st.wanted ? st.wanted.lvl : 0, haut: 0, pose: A.pose, dist: 999, face: false }, m = F.acteurs[0] || (AIR && AIR.voile ? { x: AIR.x, y: AIR.y, a: st.player.a } : null), i, h = (st.clock / 60) % 24, me = st.weather ? st.weather.k : '';
    if (m && voit(m.x, m.y, sol(m.x, m.y) + 14, 420)) { o.vus.moi = true; o.dist = Math.hypot(A.x - m.x, A.y - m.y, A.h - 14 - (AIR ? AIR.h : 0)); o.face = Math.abs(V.angDiff(m.a, Math.atan2(A.y - m.y, A.x - m.x))) < 1.05; o.haut = A.h - sol(m.x, m.y); }
    var ps = st.rt.peds; for (i = 0; i < ps.length; i++) if (ps[i].mode !== 'ko' && voit(ps[i].x, ps[i].y, 14, 330)) { if (ps[i].kind === 'cop' || ps[i].swat) o.vus.police = true; else o.gens++; }
    var cs = st.rt.cars; for (i = 0; i < cs.length; i++) if (m && Math.hypot(cs[i].x - m.x, cs[i].y - m.y) < 70 && voit(cs[i].x, cs[i].y, 12, 260)) { o.vus.voiture = true; break; }
    ctx.ville.decos.forEach(function (d) { if (d.k === 'wheel' && voit(d.x, d.y, 96, 1100, 1)) o.vus.roue = true; if (d.k === 'statue' && voit(d.x, d.y, 68, 400, 1)) o.vus.statue = true; if (d.k === 'phare' && voit(d.x, d.y, 80, 1300, 1)) o.vus.phare = true; });
    o.nuit = V.light(st.clock).dark > 0.3; o.dore = (h > 5 && h < 8) || (h > 17.6 && h < 20.6); o.pluie = me === 'pluie' || me === 'orage'; return o;
  }

  /* ================= écran titre : plans qui se suivent ================= */
  var N = 0, titres = null, surCoupe = null, CREW = [['mama', -27], ['ribaud', -14], ['joueur', 0], ['zezette', 14], ['baron', 28]];
  function plansTitre() {
    var m = V.W * ctx.T / 2, w = null, ph = null, f = null; ctx.ville.decos.forEach(function (d) { if (d.k === 'wheel') w = d; if (d.k === 'phare') ph = d; if (d.k === 'statue') f = d; }); w = w || { x: m, y: m }; ph = ph || w; f = f || w; var n1 = { x: V.nodeXY(3), y: V.nodeXY(5) }, n2 = { x: V.nodeXY(6), y: n1.y };
    return [
      { d: 9, rue: 1, x: 1600, y: 1490, crew: { x: 1600, y: 1478, a: -PI / 2 }, pl: plan([1632, 1412, 7], [1600, 1478, 15], 74, 42, 9, { p2: [1566, 1416, 11], c2: [1602, 1478, 14.5], lin: 1, libre: 1 }) },
      { d: 8, x: m, y: m, pl: plan([m - 1500, m + 1900, 560], [m, m + 100, 120], 1700, 1000, 8, { p2: [m - 1000, m + 2150, 480], lin: 1, libre: 1 }) },
      { d: 8, rue: 1, auto: 1, x: n1.x, y: n1.y, x2: n2.x, y2: n2.y, pl: plan([n1.x - 40, n1.y + 7, 15], [n1.x + 260, n1.y - 6, 42], 300, 200, 8, { p2: [n2.x - 160, n2.y + 7, 21], c2: [n2.x + 140, n2.y - 6, 46], lin: 1, libre: 1 }) },
      { d: 8, x: w.x, y: w.y, pl: plan([w.x + 60, w.y + 300, 18], [w.x + 24, w.y, 92], 260, 200, 8, { p2: [w.x + 230, w.y + 250, 70], c2: [w.x + 20, w.y, 100], lin: 1, libre: 1 }) },
      { d: 8, x: ph.x, y: ph.y, pl: plan([ph.x + 360, ph.y + 190, 26], [ph.x - 60, ph.y - 60, 70], 330, 250, 8, { p2: [ph.x + 250, ph.y + 380, 74], c2: [ph.x - 90, ph.y - 60, 74], lin: 1, libre: 1 }) }
    ];
  }
  function titrePlan(i) {
    titres = titres || plansTitre(); N = (i + titres.length) % titres.length; var t = titres[N], c = t.crew, k; F.acteurs.length = 0; F.vide = null; F.sansMoi = true;
    if (c) { var G2 = ['coucou', 'croise', 'hanche', 'ecoute', 'penseur']; CREW.forEach(function (q, j) { var n = cast(q[0]), A2 = acteur('t' + q[0], q[0], c.x - Math.sin(c.a) * q[1] * 1.06, c.y + Math.cos(c.a) * q[1] * 1.06 + Math.sin(c.a) * Math.abs(q[1]) * 0.22, c.a - q[1] * 0.012, { col: q[0] === 'joueur' ? '#FF3D8B' : n.col, skin: q[0] === 'joueur' ? '#E0AC69' : n.skin, geste: G2[j] === 'hanche' ? 'defi' : G2[j] }); A2.fixe = true; }); F.acteurs[2].geste = 'croise'; F.acteurs[1].geste = 'parle'; F.vide = { x: c.x, y: c.y + Math.sin(c.a) * 24, r: 70 }; }
    sujet.x = t.x; sujet.y = t.y; sujet.rue = !!t.rue; k = t.pl; plans = [k]; ip = 0; tp = 0;
  }
  function titre() { if (mode === 'titre') return true; if (mode) finir(true); commencer('titre'); titrePlan(0); return true; }
  function majTitre(dt) {
    var t = titres[N], w = plans[0], k; if (surCoupe && !calme && tp > t.d - 0.55 && !t.vu) { t.vu = true; surCoupe(); } if (!calme && tp > t.d) { t.vu = false; titrePlan(N + 1); t = titres[N]; w = plans[0]; } if (t.x2 != null) { k = borne(tp / t.d, 0, 1); sujet.x = mel(t.x, t.x2, k) + 120; sujet.y = mel(t.y, t.y2, k); }
    if (cam.aspect < 1) { w = { p: w.p, p2: w.p2, c: w.c, c2: w.c2, w: w.w * 0.62, h: w.h, d: w.d, lin: w.lin, libre: 1 }; } if (cam.aspect > 1.1) cam.setViewOffset(window.innerWidth, window.innerHeight, -window.innerWidth * 0.19, 0, window.innerWidth, window.innerHeight); else cam.setViewOffset(window.innerWidth, window.innerHeight, 0, window.innerHeight * 0.13, window.innerWidth, window.innerHeight); poser(w, tp); // sujet à droite du menu, ou au-dessus
  }

  /* ================= retour en douceur vers la caméra de jeu ================= */
  var R = { t: 0, d: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 60, ciel: 0 };
  function retour(d) { if (calme) { R.t = R.d = 0; return; } R.p.copy(cam.position); R.q.copy(cam.quaternion); R.f = cam.fov; R.d = d; R.t = 0; R.ciel = 0; }
  G.retour = function (c) {
    if (mode || R.t >= R.d) return; var t = performance.now(); if (!R.t) R.t0 = t - 16; R.t = (t - R.t0) / 1000; var k = doux(R.t / R.d); if (R.ciel) { R.p.set(c.position.x - Math.cos(C.yaw) * 330, c.position.y + 420, c.position.z - Math.sin(C.yaw) * 330); R.q.copy(c.quaternion); k = 1 - Math.pow(1 - borne(R.t / R.d, 0, 1), 3); }
    else if (R.p.distanceToSquared(c.position) > 90000) { R.t = R.d; return; }
    var h = c.position.y; c.position.lerpVectors(R.p, c.position, k); if (R.ciel) { tmp.set(C.x, C.h + 18, C.y); var q = R.q; c.lookAt(tmp); q.copy(c.quaternion); c.quaternion.copy(q); if (k > 0.72) { /* fin : l'orientation exacte du jeu revient */ } c.position.y = Math.max(c.position.y, h); } else c.quaternion.slerp(R.q, 1 - k);
  };
  /* Arrivée en jeu : la caméra descend du ciel ; les commandes répondent déjà. */
  function arrivee() { if (mode) finir(true); if (calme) return; R.d = 2.1; R.t = 0; R.ciel = 1; R.p.copy(cam.position); }

  /* ================= étal de la friperie =================
   * Deux objets seulement : le stand (couleurs par sommet) et ses deux panneaux peints. */
  function etal() {
    var b = typeof BetonScene !== 'undefined' && BetonScene.boutique(); if (!b) return null; var pos = [], nor = [], col = [], g = new THREE.Group(), c = new THREE.Color(), i, m4 = new THREE.Matrix4(), eu = new THREE.Euler();
    function bloc(geo, x, h, z, teinte, rx, rz) { // x : vers la rue, z : le long du mur
      geo = geo.toNonIndexed(); eu.set(rx || 0, 0, rz || 0); m4.makeRotationFromEuler(eu); m4.setPosition(x, h, z); geo.applyMatrix4(m4); c.set(teinte).convertSRGBToLinear(); var p = geo.attributes.position.array, n = geo.attributes.normal.array, k; for (k = 0; k < p.length; k++) { pos.push(p[k]); nor.push(n[k]); } for (k = 0; k < p.length / 3; k++) col.push(c.r, c.g, c.b);
    }
    function boite(l, h, p) { return new THREE.BoxGeometry(l, h, p); }
    bloc(boite(9, 1.2, 40), -3, 0.6, 0, '#5a4230'); bloc(boite(1, 23, 40), -7, 12.5, 0, '#6d3350'); [-19.4, 19.4].forEach(function (z) { bloc(boite(1, 21, 1), 5.4, 10.5, z, '#d9b46a'); });
    for (i = 0; i < 10; i++) bloc(boite(15, 0.5, 4.2), -0.2, 23, -18.9 + i * 4.2, i % 2 ? '#c9c0ae' : '#b8385f', 0, -0.2); for (i = 0; i < 10; i++) bloc(boite(0.4, 2.2, 4.2), 7.2, 20.6, -18.9 + i * 4.2, i % 2 ? '#c9c0ae' : '#b8385f');
    bloc(new THREE.CylinderGeometry(0.25, 0.25, 24, 6), 1, 15.4, -6, '#8d8f99', PI / 2); [-17.6, 5.6].forEach(function (z) { bloc(new THREE.CylinderGeometry(0.3, 0.3, 14.4, 6), 1, 8.2, z, '#8d8f99'); }); // portant
    var T = ['#a83246', '#c26a2a', '#b8912c', '#4f6b3c', '#23707a', '#2f62a0', '#5c3c8c', '#8f8a80', '#33343c', '#b8447c', '#7a5234']; for (i = 0; i < 11; i++) { var z = -16.4 + i * 2, l = 6.6 + (i * 7 % 4) * 0.7; bloc(boite(4.4, l, 0.8), 1, 14.6 - l / 2, z, T[i]); bloc(boite(6.4, 1.6, 0.7), 1, 13.6, z, T[i]); bloc(new THREE.TorusGeometry(0.5, 0.1, 4, 6), 1, 15.2, z, '#8d8f99', PI / 2); }
    bloc(boite(7, 6, 10), 0.6, 4.2, 13, '#7a5a38'); for (i = 0; i < 6; i++) bloc(boite(3, 0.8, 3.8), i % 2 ? 2.2 : -1.2, 7.6 + (i / 2 | 0) * 0.8, i < 4 ? 10.8 : 15, T[(i * 3 + 1) % 11]); // comptoir et piles pliées
    bloc(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 12), 1.6, 7.4, 15.6, '#c79a4a'); bloc(new THREE.CylinderGeometry(1.3, 1.5, 1.6, 10), 1.6, 8.3, 15.6, '#c79a4a'); // chapeau
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    var corps = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); corps.castShadow = corps.receiveShadow = true; g.add(corps);
    var cv = document.createElement('canvas'), x; cv.width = 512; cv.height = 96; x = cv.getContext('2d'); function peindre() { x.fillStyle = '#23405a'; x.fillRect(0, 0, 512, 96); x.strokeStyle = '#d9b46a'; x.lineWidth = 6; x.strokeRect(6, 6, 500, 84); x.fillStyle = '#f0dfb8'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '46px Bungee, sans-serif'; x.fillText('MOUETTE CHIC', 256, 52, 470); }
    peindre(); var tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { peindre(); tx.needsUpdate = true; });
    var ens = new THREE.Mesh(new THREE.PlaneGeometry(34, 6.4), new THREE.MeshLambertMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.3 })); ens.position.set(4.4, 27.4, 0); ens.rotation.y = PI / 2; g.add(ens);
    g.position.set(b.x - Math.cos(b.a) * RECUL_ETAL, sol(b.x, b.y), b.y - Math.sin(b.a) * RECUL_ETAL); g.rotation.y = -b.a; ctx.scene.add(g); g.updateMatrixWorld(true); g.matrixAutoUpdate = false; return g;
  }
  var etalage = etal();
  function region() { if (mode) finir(true); titres = null; AIR = null; dehors.ok = false; if (etalage) ctx.liberer(etalage); etalage = etal(); }

  /* ================= conduite ================= */
  function pret() { return G.is3D(); }
  function commencer(m) { mode = m; T0 = performance.now(); derniere = T0; tm = tp = 0; ip = 0; plans = []; F.actif = true; F.quoi = ''; sujet.heure = null; sujet.rue = false; G.sujet = sujet; G.prise = prise; R.t = R.d = 0; }
  function jouer(l, quand) { plans = l; ip = 0; tp = 0; fini = quand || null; }
  function finir(sec) {
    if (!mode) return; var m = mode; mode = ''; F.actif = false; F.acteurs.length = 0; F.vide = null; F.sansMoi = false; D = null; AIR = null; G.prise = null; G.sujet = null; if (studio) studio.visible = false; if (cam.view && cam.view.enabled) cam.clearViewOffset(); if (m === 'titre' || m === 'essai') C.fov = 0;
    var f = fini; fini = null; if (!sec) { if (m === 'dialogue' || m === 'photo' || m === 'moment') retour(0.55); if (f) f(); }
  }
  function prise(st, dt, demo) {
    if (mode === 'titre' ? !demo : demo) { finir(true); return false; }
    var t = performance.now(), d = Math.min(0.1, (t - derniere) / 1000); derniere = t; F.dt = d; F.t += d; tm += d; tp += d;
    if (mode === 'titre') { majTitre(d); return true; } if (mode === 'essai') { majEssai(d); return true; } if (mode === 'photo') { majPhoto(d); return true; }
    var pl = plans[ip]; if (!pl) { finir(true); return false; } if (tp > pl.d) { if (ip < plans.length - 1) { pl = plans[++ip]; tp = 0; } else if (mode === 'moment') { finir(); return false; } }
    poser(pl, tp); if (AIR && mode === 'moment') { var q = AIR.q, h = q.h != null ? q.h : q.para ? q.para.h : AIR.h0; cam.position.x += q.x - AIR.x; cam.position.y += h - AIR.h0; cam.position.z += q.y - AIR.y; sujet.x = q.x; sujet.y = q.y; } // la caméra vole avec lui
    return true;
  }
  function maj(vue) { // retient où était le joueur : le K.O. et l'arrestation le déplacent avant de l'annoncer
    if (mode || vue.demo || !vue.st) return; var p = vue.st.player, c = p.car && vue.st.rt.playerCar; if (p.hp > 0 && !vue.st.rt.inside) { dehors.x = c ? c.x : p.x; dehors.y = c ? c.y : p.y; dehors.a = c ? c.a : p.a; dehors.auto = !!c; dehors.ok = true; }
  }
  var cine = G.cine = {
    dialogue: dialogue, replique: replique, moment: moment, essai: essai, essaiGeste: essaiGeste, photo: photo, vus: vus, titre: titre, arrivee: arrivee,
    finir: finir, entree: { mx: 0, my: 0, mz: 0, dx: 0, dy: 0, zoom: 0, vite: false },
    mode: function () { return mode; }, quoi: function () { return F.quoi; }, passer: function () { if (mode === 'moment') finir(); else if (mode === 'titre') { titres[N].vu = false; titrePlan(N + 1); } },
    tourner: function (dx) { E.v = dx * 0.55; E.a += dx * 0.012; E.tenir = 1.6; }, zone: function (z) { E.zone = z; }, poser: function (p) { A.pose = p; }, appareil: A,
    _a: function (a) { E.a = a; E.v = 0; }, calmer: function (v) { calme = !!v; }, coupe: function (f) { surCoupe = f; }, acteurs: function () { return F.acteurs; }, plan: function () { return ip; }
  };
  return { maj: maj, region: region };
};
