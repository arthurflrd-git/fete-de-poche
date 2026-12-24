/* Cache-Cache Objets (id: cachette) — règles pures, sans DOM.
 * Chaque manche : les chercheurs mémorisent la pièce (« cache ») pendant que les cachés se déguisent en objets, puis la recherche commence.
 * Frapper un vrai objet le casse et coûte 1 point : la pièce se vide et se cacher devient dur. Un caché trouvé devient chercheur.
 * Les cachés gagnent des points en tenant, en ramassant des étoiles et en faisant « pouet » ; sans pouet, ils finissent par éternuer.
 * Chacun commence chercheur autant de fois que les autres.
 * Secret : un chercheur ne reçoit jamais qui est un objet vivant ; pendant « cache » il ne reçoit même pas les cachés (snapshot, voile).
 */
(function (global) {
  'use strict';
  var STEP = 1 / 30, PI = Math.PI;
  var PRES_S = 4, CACHE_S = 12, INTER_S = 6, DUREE = { court: 45, normal: 60, long: 90 };
  var V_CACHE = 5, V_CACHE_R = 3.3, V_CHERCHE = 4.7, R_J = 0.36;
  var PORTEE = 1.05, CD_TAPE = 0.45, SONNE = 1, SONNE_TROUVE = 1.6, CD_RADAR = 12, CD_DEG = 3, CD_POUET = 8, ATCHOUM_S = 20;
  var PTS = { trouve: 8, tous: 5, casse: -1, tient: 1, etoile: 3, pouet: 2, survit: 10 }, TIENT_S = 4;
  // types d'objets : [clé, nom, rayon] ; blocs = meubles fixes [x, z, largeur, profondeur] en fraction de la demi-pièce, modèle, hauteur
  var CARTES = {
    salon: { n: 'Le grand salon', d: 'Des poufs, des plantes… et des intrus',
      t: [['chaise', 'Chaise', 0.42], ['plante', 'Plante', 0.42], ['lampe', 'Lampe', 0.32], ['pouf', 'Pouf', 0.48], ['carton', 'Carton', 0.45], ['radio', 'Radio', 0.38], ['vase', 'Vase', 0.3], ['nounours', 'Nounours', 0.38]],
      b: [[0, -0.5, 0.42, 0.13, 'canape'], [-0.62, 0.35, 0.12, 0.34, 'biblio'], [0.55, 0.3, 0.2, 0.18, 'table']] },
    marche: { n: 'La supérette', d: 'Qui est la fausse pastèque ?',
      t: [['pasteque', 'Pastèque', 0.4], ['lait', 'Brique de lait', 0.3], ['conserve', 'Conserve', 0.32], ['cagette', 'Cagette', 0.48], ['panier', 'Panier', 0.42], ['farine', 'Sac de farine', 0.4], ['fromage', 'Fromage', 0.42], ['tonneau', 'Tonneau', 0.45]],
      b: [[-0.45, -0.42, 0.3, 0.09, 'rayon'], [0.45, -0.42, 0.3, 0.09, 'rayon'], [-0.45, 0.3, 0.3, 0.09, 'rayon'], [0.45, 0.3, 0.3, 0.09, 'rayon']] },
    jardin: { n: 'Le jardin', d: 'Méfie-toi des nains',
      t: [['nain', 'Nain de jardin', 0.34], ['citrouille', 'Citrouille', 0.46], ['fleurs', 'Pot de fleurs', 0.36], ['buisson', 'Buisson', 0.5], ['arrosoir', 'Arrosoir', 0.4], ['champi', 'Champignon', 0.4], ['ruche', 'Ruche', 0.42], ['seau', 'Seau', 0.34]],
      b: [[0, 0, 0.16, 0.18, 'fontaine'], [-0.6, -0.55, 0.22, 0.1, 'haie'], [0.6, 0.55, 0.22, 0.1, 'haie'], [0.62, -0.5, 0.1, 0.22, 'haie']] }
  };

  function r2(x) { return Math.round(x * 100) / 100; }
  function wrap(a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function melange(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function alea(seed) { var s = seed >>> 0 || 1; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ------------------------------ la pièce : même calcul chez l'hôte et sur chaque téléphone ------------------------------ */
  function plan(map, seed, n) {
    var M = CARTES[map], R = alea(seed), W = 8 + n * 0.32, D = 6.6 + n * 0.28, props = [], i, j, k;
    var blocs = M.b.map(function (b) { return [b[0] * W, b[1] * D, b[2] * W, b[3] * D, b[4]]; });
    function libre(x, z, r, gap) {
      if (Math.abs(x) > W - r - 0.12 || Math.abs(z) > D - r - 0.12) return false;
      if (blocs.some(function (b) { return Math.abs(x - b[0]) < b[2] + r + 0.12 && Math.abs(z - b[1]) < b[3] + r + 0.12; })) return false;
      return !props.some(function (p) { return hyp(p[1] - x, p[2] - z) < M.t[p[0]][2] + r + gap; });
    }
    // des petits groupes du même objet : un déguisement s'y fond, et un chercheur attentif remarque l'objet en trop
    for (k = 0; k < 3 + Math.round(n / 4); k++) for (i = 0; i < M.t.length; i++) {
      var r = M.t[i][2], nb = 1 + Math.floor(R() * 3);
      for (j = 0; j < 30; j++) {
        var x = (R() * 2 - 1) * W, z = (R() * 2 - 1) * D; if (!libre(x, z, r, 0.8)) continue;
        var a = Math.floor(R() * 8) * PI / 4, dir = Math.floor(R() * 4) * PI / 2, m = 0;
        for (var q = 0; q < nb; q++) { var px = x + Math.sin(dir) * q * (r * 2 + 0.14), pz = z + Math.cos(dir) * q * (r * 2 + 0.14); if (libre(px, pz, r, 0.05)) { props.push([i, r2(px), r2(pz), a]); m++; } }
        if (m) break;
      }
    }
    return { W: W, D: D, blocs: blocs, props: props };
  }

  /* ------------------------------ mise en place ------------------------------ */
  function hostInit(players, opts) {
    opts = opts || {};
    var ids = players.map(function (p) { return p.pid; }), n = ids.length, st = {
      ids: ids, T: 0, acc: 0, rd: 0, ph: 'pres', t: 0, pl: {}, ev: [], en: 0, done: false, n0: n, dur: DUREE[opts.duree] || DUREE.normal,
      maps: opts.carte && CARTES[opts.carte] ? [opts.carte] : melange(Object.keys(CARTES)), equipes: []
    };
    ids.forEach(function (p) { st.pl[p] = { pid: p, score: 0, g: 0, tr: 0, ix: 0, iz: 0 }; });
    // chacun est chercheur de départ exactement une fois (deux fois à 2 joueurs)
    var tour = n === 3 || n === 5 || n === 6 ? 3 : 4, o = melange(ids.slice()), i;
    for (i = 0; i < tour; i++) st.equipes.push([]);
    for (i = 0; i < (n === 2 ? 4 : n); i++) st.equipes[i % tour].push(o[i % n]);
    st.N = tour; manche(st);
    return st;
  }
  function manche(st) {
    st.rd++; st.ph = 'pres'; st.t = 0; st.map = st.maps[(st.rd - 1) % st.maps.length]; st.seed = 1 + Math.floor(Math.random() * 1e9);
    st.P = plan(st.map, st.seed, st.n0); st.br = st.P.props.map(function () { return 0; }); st.et = []; st.eid = st.eid || 0;
    var ch = (st.equipes[st.rd - 1] || []).filter(function (p) { return st.ids.indexOf(p) >= 0; }); if (!ch.length) ch = [st.ids[Math.floor(Math.random() * st.ids.length)]];
    st.dep = ch; var num = melange(st.ids.map(function (_, i) { return i + 1; }));
    st.ids.forEach(function (p, i) {
      var b = st.pl[p], q = coin(st, 0.6); b.r = ch.indexOf(p) >= 0 ? 1 : 0; b.g = 0; b.trm = 0; b.x = q[0]; b.z = q[1]; b.a = 0; b.ix = b.iz = 0; b.mv = 0;
      b.o = 'o' + num[i]; b.ty = Math.floor(Math.random() * 8); b.c1 = b.c2 = 0; b.so = 0; b.tt = 0; b.at = ATCHOUM_S; b.rad = [0, 0]; b.m = {}; b.vu = 0;
    });
  }
  function rayon(st, b) { return b.r ? R_J : CARTES[st.map].t[b.ty][2]; }
  function ok(st, x, z, r) {
    var P = st.P, T = CARTES[st.map].t;
    if (Math.abs(x) > P.W - r || Math.abs(z) > P.D - r) return false;
    if (P.blocs.some(function (b) { return Math.abs(x - b[0]) < b[2] + r && Math.abs(z - b[1]) < b[3] + r; })) return false;
    return !P.props.some(function (p, i) { return !st.br[i] && hyp(p[1] - x, p[2] - z) < T[p[0]][2] + r; });
  }
  function coin(st, r) { var x = 0, z = 0; for (var i = 0; i < 80; i++) { x = (Math.random() * 2 - 1) * (st.P.W - 1); z = (Math.random() * 2 - 1) * (st.P.D - 1); if (ok(st, x, z, r)) break; } return [r2(x), r2(z)]; }
  function ev(st, k, x, z, a, c) { st.ev.push([++st.en, k, r2(x), r2(z), a == null ? '' : a, c == null ? '' : c]); if (st.ev.length > 10) st.ev.shift(); }
  function pts(b, n) { var o = b.g; b.g = Math.max(0, b.g + n); b.score += b.g - o; } // une manche ne peut pas finir en négatif
  function caches(st) { return st.ids.map(function (p) { return st.pl[p]; }).filter(function (b) { return !b.r; }); }

  /* ------------------------------ déplacements ------------------------------ */
  function bouge(st, b, dt) {
    b.c1 = Math.max(0, b.c1 - dt); b.c2 = Math.max(0, b.c2 - dt); b.so = Math.max(0, b.so - dt);
    var l = hyp(b.ix, b.iz), v = b.so > 0 ? 0 : b.r ? V_CHERCHE : st.ph === 'cache' ? V_CACHE : V_CACHE_R, r = rayon(st, b), P = st.P, T = CARTES[st.map].t, i, k;
    b.mv = l > 0.15 && v > 0 ? 1 : 0;
    if (b.mv) { b.x += b.ix * v * dt; b.z += b.iz * v * dt; b.a = Math.atan2(b.ix, b.iz); }
    else if (!b.r) b.a = wrap(Math.round(b.a / (PI / 4)) * PI / 4); // immobile : rangé comme les vrais objets
    for (k = 0; k < 3; k++) {
      for (i = 0; i < P.props.length; i++) {
        if (st.br[i]) continue; var p = P.props[i], dx = b.x - p[1], dz = b.z - p[2], m = T[p[0]][2] + r, d2 = dx * dx + dz * dz;
        if (d2 < m * m) { var d = Math.sqrt(d2); if (d < 0.01) { dx = 0.01; dz = 0; d = 0.01; } b.x = p[1] + dx / d * m; b.z = p[2] + dz / d * m; }
      }
      for (i = 0; i < P.blocs.length; i++) {
        var q = P.blocs[i], ex = b.x - q[0], ez = b.z - q[1], ox = q[2] + r - Math.abs(ex), oz = q[3] + r - Math.abs(ez);
        if (ox > 0 && oz > 0) { if (ox < oz) b.x += ex < 0 ? -ox : ox; else b.z += ez < 0 ? -oz : oz; }
      }
      b.x = clamp(b.x, r - P.W, P.W - r); b.z = clamp(b.z, r - P.D, P.D - r);
    }
  }
  // objet visé par un chercheur : L = [[clé, x, z, rayon]…] ; même calcul côté téléphone pour surligner la cible
  function vise(L, x, z, a) {
    var best = null, bs = 9;
    L.forEach(function (o) {
      var dx = o[1] - x, dz = o[2] - z, e = hyp(dx, dz) - o[3] - R_J; if (e > PORTEE) return;
      var an = Math.abs(wrap(Math.atan2(dx, dz) - a)); if (an > 1.25) return; var s = e + an * 0.55; if (s < bs) { bs = s; best = o[0]; }
    });
    return best;
  }
  function cibles(st) {
    var T = CARTES[st.map].t, L = [];
    st.P.props.forEach(function (p, i) { if (!st.br[i]) L.push([i, p[1], p[2], T[p[0]][2]]); });
    caches(st).forEach(function (c) { L.push([c.o, c.x, c.z, rayon(st, c)]); });
    return L;
  }
  function proche(st, b) { // objet le plus proche, à copier
    var best = -1, bd = 2.6; st.P.props.forEach(function (p, i) { if (st.br[i]) return; var d = hyp(p[1] - b.x, p[2] - b.z); if (d < bd) { bd = d; best = i; } }); return best;
  }

  /* ------------------------------ actions ------------------------------ */
  function trouve(st, c, par) {
    ev(st, 'trouve', c.x, c.z, c.pid, par ? par.pid : ''); if (par) { pts(par, PTS.trouve); par.tr++; }
    c.r = 1; c.so = SONNE_TROUVE; c.c1 = 0; c.c2 = 4; c.m = {}; c.mv = 0;
    if (!caches(st).length) { st.dep.forEach(function (p) { if (st.pl[p]) pts(st.pl[p], PTS.tous); }); fin(st); }
  }
  function tape(st, b) {
    var k = vise(cibles(st), b.x, b.z, b.a); b.c1 = CD_TAPE;
    if (k === null) { ev(st, 'vent', b.x + Math.sin(b.a) * 0.8, b.z + Math.cos(b.a) * 0.8, b.pid); return; }
    if (typeof k === 'number') { st.br[k] = 1; b.so = SONNE; pts(b, PTS.casse); ev(st, 'casse', st.P.props[k][1], st.P.props[k][2], b.pid, k); return; }
    caches(st).some(function (c) { if (c.o !== k) return false; trouve(st, c, b); return true; });
  }
  function hostInput(st, pid, m) {
    var b = st.pl[pid]; if (!b || !m || st.ids.indexOf(pid) < 0) return;
    if (m.t === 'mv') { var x = +m.x, z = +m.z; if (!isFinite(x) || !isFinite(z)) return; var l = hyp(x, z); if (l > 1) { x /= l; z /= l; } b.ix = x; b.iz = z; return; }
    if (m.t !== 'bt' || m.d !== 1 || b.so > 0 || (st.ph !== 'cache' && st.ph !== 'run')) return;
    if (m.id === 'un') {
      if (b.c1 > 0) return;
      if (b.r) { if (st.ph === 'run') tape(st, b); return; }
      var i = proche(st, b); if (i < 0 || st.P.props[i][0] === b.ty) return; b.ty = st.P.props[i][0]; b.a = st.P.props[i][3]; b.c1 = st.ph === 'cache' ? 0.4 : CD_DEG; if (st.ph === 'run') ev(st, 'deg', b.x, b.z, b.o);
    } else if (m.id === 'deux' && st.ph === 'run' && b.c2 <= 0) {
      if (b.r) {
        b.c2 = CD_RADAR; var d = 99; caches(st).forEach(function (c) { d = Math.min(d, hyp(c.x - b.x, c.z - b.z)); }); b.rad = [b.rad[0] + 1, d < 2.2 ? 3 : d < 4.5 ? 2 : d < 8 ? 1 : 0];
      } else { b.c2 = CD_POUET; b.at = ATCHOUM_S; pts(b, PTS.pouet); ev(st, 'pouet', b.x, b.z, b.o); }
    }
  }

  /* ------------------------------ déroulement ------------------------------ */
  function fin(st) { st.ph = 'inter'; st.t = 0; st.ids.forEach(function (p) { st.pl[p].mv = 0; }); }
  function pas(st, dt) {
    st.T += dt; st.t += dt;
    if (st.ph !== 'cache' && st.ph !== 'run') return;
    st.ids.forEach(function (p) { bouge(st, st.pl[p], dt); });
    if (st.ph !== 'run') return;
    while (st.et.length < 3) { var q = coin(st, 0.5); st.et.push([++st.eid, q[0], q[1]]); }
    caches(st).forEach(function (b) {
      b.tt += dt; if (b.tt >= TIENT_S) { b.tt -= TIENT_S; pts(b, PTS.tient); }
      b.at -= dt; if (b.at <= 0) { b.at = ATCHOUM_S; ev(st, 'atchoum', b.x, b.z, b.o); }
      for (var i = st.et.length - 1; i >= 0; i--) if (hyp(st.et[i][1] - b.x, st.et[i][2] - b.z) < rayon(st, b) + 0.4) { pts(b, PTS.etoile); ev(st, 'etoile', st.et[i][1], st.et[i][2], b.o); st.et.splice(i, 1); }
    });
    if (st.t >= st.dur) { caches(st).forEach(function (b) { pts(b, PTS.survit); }); ev(st, 'gong', 0, 0); fin(st); }
  }
  function rangs(st) {
    var o = st.ids.slice().sort(function (a, b) { return st.pl[b].score - st.pl[a].score || st.pl[b].tr - st.pl[a].tr; }), r = {}, k = 0;
    o.forEach(function (p, i) { if (i && (st.pl[p].score !== st.pl[o[i - 1]].score || st.pl[p].tr !== st.pl[o[i - 1]].tr)) k = i; r[p] = k; }); return r;
  }
  function hostTick(st, dt) {
    if (st.done) return null;
    if (st.ids.length < 2) { st.done = true; st.ph = 'fin'; return { ranks: rangs(st) }; }
    st.acc += dt; while (st.acc >= STEP) { st.acc -= STEP; pas(st, STEP); }
    if (st.ph === 'pres' && st.t >= PRES_S) { st.ph = 'cache'; st.t = 0; }
    else if (st.ph === 'cache' && st.t >= CACHE_S) { st.ph = 'run'; st.t = 0; }
    else if (st.ph === 'inter' && st.t >= INTER_S) { if (st.rd >= st.N) { st.ph = 'fin'; st.done = true; return { ranks: rangs(st) }; } manche(st); }
    return null;
  }
  function hostLeave(st, pid) {
    var i = st.ids.indexOf(pid); if (i < 0) return; st.ids.splice(i, 1);
    if ((st.ph !== 'cache' && st.ph !== 'run' && st.ph !== 'pres') || st.ids.length < 2) return;
    var c = caches(st); if (!c.length) return fin(st);
    if (c.length === st.ids.length) { var b = c[Math.floor(Math.random() * c.length)]; b.r = 1; b.so = st.ph === 'run' ? SONNE_TROUVE : 0; b.m = {}; st.dep = [b.pid]; } // plus de chercheur : un caché le remplace
  }
  function hostConn(st, pid, on) { var b = st.pl[pid]; if (b && !on) b.ix = b.iz = 0; }

  /* ------------------------------ réseau ------------------------------ */
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function bits(L) { var s = ''; for (var i = 0; i < L.length; i += 6) { var v = 0; for (var j = 0; j < 6; j++) if (L[i + j]) v |= 1 << j; s += ABC[v]; } return s; }
  function debits(s, n) { var o = []; for (var i = 0; i < n; i++) o.push(((ABC.indexOf(s[Math.floor(i / 6)] || 'A') >> (i % 6)) & 1)); return o; }
  // P : [pid, rôle (1 chercheur), points, gain de la manche] ; K : chercheurs [pid, x, z, cap, sonné, en marche] ; H : objets vivants [clé, type, x, z, cap, en marche]
  // c : qui est quel objet (cachés entre eux, et tout le monde au bilan) ; me : ce qui ne regarde que ce joueur
  function snapshot(st, pid) {
    var b = st.pl[pid], cache = !!b && !b.r && st.ids.indexOf(pid) >= 0, bilan = st.ph === 'inter' || st.ph === 'fin', prep = st.ph === 'pres' || st.ph === 'cache';
    var tot = st.ph === 'pres' ? PRES_S : st.ph === 'cache' ? CACHE_S : st.ph === 'run' ? st.dur : INTER_S, C = caches(st), s = {
      T: r2(st.T), ph: st.ph, left: st.ph === 'fin' ? null : Math.max(0, Math.ceil(tot - st.t)), rd: st.rd, N: st.N, map: st.map, seed: st.seed, n0: st.n0, nc: C.length,
      P: st.ids.map(function (p) { var q = st.pl[p]; return [p, q.r, q.score, q.g]; }),
      K: prep && cache ? [] : st.ids.filter(function (p) { return st.pl[p].r; }).map(function (p) { var q = st.pl[p]; return [p, r2(q.x), r2(q.z), r2(q.a), q.so > 0 ? 1 : 0, q.mv]; }),
      H: prep && !cache ? [] : C.map(function (q) { return [q.o, q.ty, r2(q.x), r2(q.z), r2(q.a), q.mv]; }).sort(function (x, y) { return x[0] < y[0] ? -1 : 1; }),
      br: bits(st.br), E: st.et.map(function (e) { return e.slice(); }), ev: st.ev
    };
    if (cache || bilan) s.c = C.map(function (q) { return [q.o, q.pid]; });
    if (b) s.me = { r: b.r, c1: r2(b.c1 / (b.r ? CD_TAPE : CD_DEG)), c2: r2(b.c2 / (b.r ? CD_RADAR : CD_POUET)), rad: b.rad, at: cache ? Math.ceil(b.at) : 0 };
    if (bilan) { var R = rangs(st); s.S = st.ids.map(function (p) { var q = st.pl[p]; return [p, R[p], q.score, q.g, q.tr, q.r]; }); }
    Object.defineProperty(s, '_st', { value: st, enumerable: false }); // réservé aux robots de l'hôte, jamais envoyé
    return s;
  }
  // un spectateur ne doit pas savoir qui se cache où : il voit la pièce comme un chercheur
  function voile(d) { if (d.ph === 'inter' || d.ph === 'fin') return; delete d.c; if (d.ph !== 'run') d.H = []; if (d.me) { d.me.at = 0; d.me.rad = [0, 0]; } }

  /* ------------------------------ robots ------------------------------ */
  // chercheurs : ils ne trichent pas, un caché immobile est tiré au sort comme n'importe quel objet ; le niveau règle l'attention (mouvement, bruit) et la mémoire
  var NIV = {
    facile: { agit: 0.3, oeil: 1, oreille: 1, mem: 0.5, prudent: 2, etoile: 0.2, pouet: 0.03, fuite: 0 },
    normal: { agit: 0.65, oeil: 2.5, oreille: 2, mem: 0.8, prudent: 4, etoile: 0.35, pouet: 0.2, fuite: 0.25 },
    fort: { agit: 0.9, oeil: 5, oreille: 4, mem: 1, prudent: 5.5, etoile: 0.45, pouet: 0.9, fuite: 0.6 }
  };
  function vers(st, b, x, z) { // va vers un point ; si ça coince, contourne un instant
    var m = b.m, dx = x - b.x, dz = z - b.z, a = Math.atan2(dx, dz);
    if (m.lx != null && hyp(b.x - m.lx, b.z - m.lz) < 0.05 && st.T - (m.lt || 0) > 0.12) { if (!(m.dev > st.T)) { m.dev = st.T + 0.5 + Math.random() * 0.5; m.sg = Math.random() < 0.5 ? -1 : 1; } }
    if (!m.lt || st.T - m.lt > 0.12) { m.lx = b.x; m.lz = b.z; m.lt = st.T; }
    if (m.dev > st.T) a += m.sg * 1.35;
    return { t: 'mv', x: r2(Math.sin(a)), z: r2(Math.cos(a)) };
  }
  function bot(s, pid, lv) {
    var st = s._st, b = st && st.pl[pid], L = NIV[lv] || NIV.normal, STOP = { t: 'mv', x: 0, z: 0 };
    if (!b || (s.ph !== 'cache' && s.ph !== 'run') || Math.random() > L.agit) return null;
    return b.r ? botCherche(st, b, L, s.ph, STOP) : botCache(st, b, L, s.ph, STOP);
  }
  function botCherche(st, b, L, ph, STOP) {
    var m = b.m, T = CARTES[st.map].t, C = cibles(st), i;
    if (ph === 'cache') { if (!m.but || hyp(m.but[0] - b.x, m.but[1] - b.z) < 0.7 || st.T > m.fin) { m.but = coin(st, 0.5); m.fin = st.T + 4; } return vers(st, b, m.but[0], m.but[1]); }
    if (b.so > 0) return null;
    var cur = null; C.forEach(function (o) { if (o[0] === m.k) cur = o; });
    if (!cur || st.T > m.fin) {
      var w = [], tot = 0;
      C.forEach(function (o) {
        var d = hyp(o[1] - b.x, o[2] - b.z), p = 1 / (1 + d * d * 0.25), c = null;
        if (typeof o[0] === 'string') { st.ids.forEach(function (q) { if (st.pl[q].o === o[0]) c = st.pl[q]; }); p *= L.mem; if (c.mv && d < 7) p *= L.oeil; }
        st.ev.forEach(function (e) { if (/pouet|atchoum|deg/.test(e[1]) && st.en - e[0] < 6 && hyp(e[2] - o[1], e[3] - o[2]) < 1.3) p *= L.oreille; });
        w.push(p); tot += p;
      });
      var r = Math.random() * tot; for (i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) break; } cur = C[Math.min(i, C.length - 1)]; if (!cur) return STOP; m.k = cur[0]; m.fin = st.T + 5;
    }
    var e = hyp(cur[1] - b.x, cur[2] - b.z) - cur[3] - R_J, v = vise(C, b.x, b.z, b.a);
    if (e < PORTEE * 0.8 && v === cur[0] && b.c1 <= 0) { m.k = null; return { t: 'bt', id: 'un', d: 1 }; }
    if (b.c2 <= 0 && Math.random() < 0.02) return { t: 'bt', id: 'deux', d: 1 };
    return vers(st, b, cur[1], cur[2]);
  }
  function botCache(st, b, L, ph, STOP) {
    var m = b.m, near = 99, nk = null; st.ids.forEach(function (p) { var k = st.pl[p]; if (k.r) { var d = hyp(k.x - b.x, k.z - b.z); if (d < near) { near = d; nk = k; } } });
    if (ph === 'cache') near = 99;
    function abri() { var P = st.P.props, i, j; for (j = 0; j < 20; j++) { i = Math.floor(Math.random() * P.length); if (!st.br[i] && hyp(P[i][1] - b.x, P[i][2] - b.z) < (ph === 'cache' ? 14 : 5)) break; } var a = Math.floor(Math.random() * 4) * PI / 2, r = CARTES[st.map].t[P[i][0]][2] * 2 + 0.15; m.but = [P[i][1] + Math.sin(a) * r, P[i][2] + Math.cos(a) * r]; m.cop = 1; m.fin = st.T + 6; }
    if (!m.init) { m.init = 1; abri(); }
    if (near < 1.9 && !m.fui && Math.random() < L.fuite * 0.15) { m.fui = 1; var fx = b.x + (b.x - nk.x) * 3, fz = b.z + (b.z - nk.z) * 3; m.but = [clamp(fx, 1 - st.P.W, st.P.W - 1), clamp(fz, 1 - st.P.D, st.P.D - 1)]; m.cop = 0; m.fin = st.T + 2; }
    if (m.but) {
      var d = hyp(m.but[0] - b.x, m.but[1] - b.z);
      if (d < 0.3 || st.T > m.fin) { m.but = null; if (m.cop && b.c1 <= 0) { m.cop = 0; return b.mv ? (m.apres = 1, STOP) : { t: 'bt', id: 'un', d: 1 }; } m.pause = st.T + 1.5 + Math.random() * 3; return STOP; }
      if (near < L.prudent * 0.6 && !m.fui && ph === 'run') { return STOP; } // un chercheur tout près : on ne bouge plus
      return vers(st, b, m.but[0], m.but[1]);
    }
    if (m.apres) { m.apres = 0; return { t: 'bt', id: 'un', d: 1 }; }
    if (ph === 'cache') return b.mv ? STOP : null;
    if (near > 3) m.fui = 0;
    if (b.c2 <= 0 && near > L.prudent && Math.random() < L.pouet) return { t: 'bt', id: 'deux', d: 1 };
    if (near > L.prudent && !(m.pause > st.T)) {
      m.pause = st.T + 2;
      if (Math.random() < L.etoile) { var bd = 9, be = null; st.et.forEach(function (e) { var q = hyp(e[1] - b.x, e[2] - b.z); if (q < bd) { bd = q; be = e; } }); if (be) { m.but = [be[1], be[2]]; m.cop = 0; m.fin = st.T + 5; return vers(st, b, be[1], be[2]); } }
      if (m.exp !== st.rd && proche(st, b) < 0) abri();
    }
    return b.mv ? STOP : null;
  }

  global.CachetteCore = { CARTES: CARTES, PTS: PTS, R_J: R_J, PRES_S: PRES_S, CACHE_S: CACHE_S, INTER_S: INTER_S, CD_POUET: CD_POUET, ATCHOUM_S: ATCHOUM_S, SONNE: SONNE, wrap: wrap, plan: plan, vise: vise, bits: bits, debits: debits, rangs: rangs, proche: proche,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, voile: voile, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
