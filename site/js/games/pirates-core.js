/* Pirates ! (id: pirates) — règles pures, sans DOM.
 * Chacun son bateau et son port. On repêche des trésors, on les rapporte à son port pour marquer.
 * Les canons tirent tout seuls dès qu'un adversaire est sur le côté du bateau : à trois impacts, il coule et tout son butin flotte.
 * Un seul bouton : « Éperon », une pointe de vitesse ; percuter quelqu'un lui fait un trou et tomber un trésor.
 * Dans son propre port, on est intouchable et le bateau se répare. Coulé : retour au port 2 s plus tard.
 */
(function (global) {
  'use strict';
  var STEP = 1 / 60, PI = Math.PI;
  var SPD = 5.6, TOURNE = 3.6, RAY = 0.7, PV = 3, SAC = 4, LOURD = 0.07;
  var PORTEE = 5.4, ARC = 0.72, SALVE_CD = 2.5, BOULET_V = 9, TOUCHE_R = 0.85, INVUL_S = 0.8, DISP = 0.34;
  var EPERON_V = 11, EPERON_S = 0.5, EPERON_CD = 4;
  var PORT_R = 2.2, PRES_S = 4.5, RUN_S = 80, FINAL_S = 20, INTER_S = 4.5, MORT_S = 2, PROT_S = 2, GALION = [20, 50], GAL_V = 2.5, GAL_PV = 5;
  // unités pour 4 joueurs environ ; tout est agrandi avec le nombre de joueurs. La mer est une ellipse X × Z, les ports sont sur le bord.
  // o : obstacles ronds [x, z, rayon, genre] ; tour : tourbillon [x, z, rayon] ; flux : courant circulaire entre deux ellipses ; tent : tentacules
  var CARTES = {
    archipel: { n: 'L’archipel', d: 'Faufile-toi entre les îles',
      o: [[-5, -2.4, 1.6, 'ile'], [5, 2.4, 1.6, 'ile'], [-1.4, 4, 1.1, 'ile'], [1.4, -4, 1.1, 'ile'], [6.4, -2.8, 0.7, 'roc'], [-6.4, 2.8, 0.7, 'roc']] },
    tourbillon: { n: 'Le grand tourbillon', d: 'Il avale… et il recrache',
      o: [[-7.6, -1.6, 0.9, 'roc'], [7.6, 1.6, 0.9, 'roc'], [-5.4, 3.9, 0.8, 'roc'], [5.4, -3.9, 0.8, 'roc']], tour: [0, 0, 4.8] },
    kraken: { n: 'La baie du kraken', d: 'Fuis les cercles rouges',
      o: [[-4.4, 0, 1.1, 'epave'], [4.4, 0, 1.1, 'epave'], [0, -4, 0.9, 'roc'], [0, 4, 0.9, 'roc']], tent: true },
    courants: { n: 'La mer des courants', d: 'Laisse-toi porter autour du volcan',
      o: [[0, 0, 2.3, 'volcan'], [-4.1, -1.3, 0.7, 'roc'], [4.1, 1.3, 0.7, 'roc']], flux: [0.44, 0.76, 3.1] }
  };
  var BONUS = { vent: { n: 'Vent arrière', d: 6 }, canons: { n: 'Double canon', d: 8 }, coque: { n: 'Coque blindée', d: 9 } }, B_IDS = ['vent', 'canons', 'coque'];

  function r2(x) { return Math.round(x * 100) / 100; }
  function wrap(a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function echelle(n) { return r2(0.84 + n * 0.04); }
  function melange(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var cache = {};
  function terrain(id, n) { // carte à l'échelle, identique chez l'hôte et sur les téléphones ; n = nombre de ports
    var c = id + n; if (cache[c]) return cache[c];
    var M = CARTES[id], k = echelle(n), X = 14 * k, Z = 10 * k, t = { id: id, k: k, X: X, Z: Z, tent: !!M.tent, flux: M.flux || null, tour: M.tour ? M.tour.map(function (v) { return v * k; }) : null };
    t.o = M.o.map(function (q) { return [q[0] * k, q[1] * k, q[2] * k, q[3]]; });
    // ports répartis à égale distance le long du bord
    var L = [0], i, N = 720; for (i = 1; i <= N; i++) { var a = i / N * 2 * PI, b = (i - 1) / N * 2 * PI; L.push(L[i - 1] + hyp(X * (Math.cos(a) - Math.cos(b)), Z * (Math.sin(a) - Math.sin(b)))); }
    t.p = []; for (var j = 0; j < n; j++) { var v = j / n * L[N]; i = 0; while (L[i] < v) i++; var u = i / N * 2 * PI, x = Math.cos(u), z = Math.sin(u); t.p.push([r2(x * X * 0.9), r2(z * Z * 0.87), Math.atan2(x * Z, z * X)]); }
    return cache[c] = t;
  }
  // courant de l'eau en un point
  function courant(t, x, z) {
    var q, d, f;
    if (t.tour) { x -= t.tour[0]; z -= t.tour[1]; d = hyp(x, z); if (d < t.tour[2] && d > 0.01) { f = 1 - d / t.tour[2]; var tg = 0.8 + 3.4 * f, ra = 0.3 + 2.5 * f; return [(z * tg - x * ra) / d, (-x * tg - z * ra) / d]; } }
    if (t.flux) { q = hyp(x / t.X, z / t.Z); if (q > t.flux[0] && q < t.flux[1]) { f = t.flux[2] * Math.min(1, Math.min(q - t.flux[0], t.flux[1] - q) / 0.07); var tx = z / t.Z * t.X, tz = -x / t.X * t.Z, l = hyp(tx, tz) || 1; return [tx / l * f, tz / l * f]; } }
    return [0, 0];
  }

  /* ------------------------------ mise en place ------------------------------ */
  function hostInit(players, opts) {
    opts = opts || {};
    var ids = players.map(function (p) { return p.pid; }), st = { ids: ids, n: ids.length, T: 0, acc: 0, rd: 0, N: +opts.manches || 2, ph: 'pres', t: 0, pl: {}, ev: [], en: 0, oid: 0, done: false,
      cartes: opts.mer && CARTES[opts.mer] ? [opts.mer] : melange(Object.keys(CARTES)) };
    ids.forEach(function (p) { st.pl[p] = { pid: p, score: 0, coules: 0, noyes: 0, livres: 0, ix: 0, iz: 0 }; });
    manche(st);
    return st;
  }
  function manche(st) {
    st.rd++; st.ph = 'pres'; st.t = 0; st.map = st.cartes[(st.rd - 1) % st.cartes.length]; st.M = terrain(st.map, st.n);
    st.tr = []; st.sa = []; st.bon = []; st.te = []; st.gal = null; st.ng = 0; st.nb = 9; st.nt = 5; st.ns = 0;
    var ordre = melange(st.M.p.map(function (q, i) { return i; }));
    st.ids.forEach(function (p, i) { var b = st.pl[p]; b.port = ordre[i]; amarrer(st, b); b.ix = b.iz = 0; });
    for (var i = 0; i < nbTresors(st); i++) semer(st, i === 0);
  }
  function port(st, b) { return st.M.p[b.port]; }
  function amarrer(st, b) { var q = port(st, b); b.x = q[0]; b.z = q[1]; b.a = wrap(q[2] + PI); b.v = b.kx = b.kz = 0; b.on = 1; b.pv = PV; b.sac = []; b.cg = b.cd = b.ep = b.inv = b.mort = b.pt = b.rep = 0; b.pr = PROT_S; b.pw = ''; b.bl = 0; b.tire = [0.5, 0.5]; b.sau = 0; }
  function ev(st, k, x, z, a, c) { st.ev.push([++st.en, k, r2(x), r2(z), a || '', c == null ? '' : c]); if (st.ev.length > 14) st.ev.shift(); }
  function nbTresors(st) { return 2 + st.ids.length; }
  function finale(st) { return st.ph === 'run' && RUN_S - st.t <= FINAL_S; }
  function dedans(t, x, z, q) { return hyp(x / t.X, z / t.Z) < q; }
  function libre(st, x, z, m) {
    var t = st.M; if (!dedans(t, x, z, 0.9)) return false;
    if (t.tour && hyp(x - t.tour[0], z - t.tour[1]) < 1.5) return false;
    return !t.o.some(function (q) { return hyp(x - q[0], z - q[1]) < q[2] + m; }) && !t.p.some(function (q) { return hyp(x - q[0], z - q[1]) < PORT_R + m; });
  }
  function place(st, m) { for (var i = 0; i < 90; i++) { var a = Math.random() * 2 * PI, d = Math.sqrt(Math.random()) * 0.88, x = Math.cos(a) * d * st.M.X, z = Math.sin(a) * d * st.M.Z; if (libre(st, x, z, m)) return [x, z]; } return [0, st.M.Z * 0.5]; }
  function tresor(st, x, z, v, sauf) { st.tr.push({ id: ++st.oid, x: x, z: z, v: v, t: 0, sauf: sauf || '', kx: 0, kz: 0 }); return st.tr[st.tr.length - 1]; }
  function semer(st, or) { // loin des autres trésors ; l'or plutôt vers le milieu
    var best = null, bs = -1; for (var i = 0; i < 10; i++) { var q = place(st, 0.9), d = 9; st.tr.forEach(function (o) { d = Math.min(d, hyp(o.x - q[0], o.z - q[1])); }); if (or) d += 9 * (1 - hyp(q[0] / st.M.X, q[1] / st.M.Z)); if (d > bs) { bs = d; best = q; } }
    tresor(st, best[0], best[1], or ? 3 : 1);
  }
  function jeter(st, b, v, f) { // un trésor tombe à l'eau à côté du bateau ; son ancien propriétaire ne peut pas le reprendre aussitôt
    var a = Math.random() * 2 * PI, o = tresor(st, b.x, b.z, v, b.pid); o.kx = Math.sin(a) * (f || 3.4); o.kz = Math.cos(a) * (f || 3.4); return o;
  }
  function valeur(b) { return b.sac.reduce(function (a, v) { return a + v; }, 0); }
  function prime(st) { // tête mise à prix : le premier au score, s'il est seul en tête
    var L = st.ids.map(function (p) { return st.pl[p]; }).sort(function (a, b) { return b.score - a.score; }); return L.length > 1 && L[0].score >= 5 && L[0].score > L[1].score ? L[0].pid : '';
  }

  /* ------------------------------ combat ------------------------------ */
  function abrite(st, b) { var q = port(st, b); return hyp(b.x - q[0], b.z - q[1]) < PORT_R; }
  function intouchable(st, b) { return !b.on || b.pr > 0 || b.inv > 0 || b.sau > 0 || abrite(st, b); }
  function coup(st, b, par, k) { // rend vrai si le bateau coule
    if (intouchable(st, b)) return false;
    b.inv = INVUL_S; b.cg = 0;
    if (b.bl > 0) { b.bl--; if (!b.bl) b.pw = ''; ev(st, 'pare', b.x, b.z, b.pid, par); return false; }
    b.pv--; ev(st, k || 'touche', b.x, b.z, b.pid, par); if (b.pv > 0) return false;
    var butin = b.sac.slice(), a = st.pl[par], pri = prime(st) === b.pid; butin.push(pri ? 3 : 1); // une prise en plus, offerte par la mer : le coulé ne perd aucun point déjà marqué
    butin.forEach(function (v) { jeter(st, b, v); }); b.sac = []; b.on = 0; b.mort = MORT_S; b.noyes++; b.pw = ''; b.ep = 0; if (a) a.coules++;
    ev(st, 'coule', b.x, b.z, b.pid, par + (pri ? ':1' : '')); return true;
  }
  function cibles(st, b) {
    var L = st.ids.map(function (p) { return st.pl[p]; }).filter(function (o) { return o !== b && !intouchable(st, o); }).map(function (o) { return { x: o.x, z: o.z, vx: o.dx || 0, vz: o.dz || 0 }; });
    if (st.gal) L.push({ x: st.gal.x + borne(b.x - st.gal.x, -1.4, 1.4), z: st.gal.z, vx: st.gal.vx, vz: 0 });
    return L;
  }
  function canons(st, b, dt) { // un bord après l'autre : bâbord (0) et tribord (1) se rechargent séparément
    b.tire[0] = Math.max(0, b.tire[0] - dt); b.tire[1] = Math.max(0, b.tire[1] - dt); if (b.sau > 0 || b.ep > 0) return;
    var por = PORTEE * (b.pw === 'canons' ? 1.2 : 1), L = null;
    for (var s = 0; s < 2; s++) {
      if (b.tire[s] > 0) continue; L = L || cibles(st, b);
      var n = b.a + (s ? -1 : 1) * PI / 2, best = null, bd = por;
      L.forEach(function (o) { var d = hyp(o.x - b.x, o.z - b.z); if (d < bd && Math.abs(wrap(Math.atan2(o.x - b.x, o.z - b.z) - n)) < ARC && !masque(st, b, o, d)) { bd = d; best = o; } });
      if (!best) continue;
      var vol = bd / BOULET_V * 0.5, va = Math.atan2(best.x + best.vx * vol - b.x, best.z + best.vz * vol - b.z); va = n + borne(wrap(va + (Math.random() - 0.5) * DISP - n), -ARC - 0.15, ARC + 0.15); // vise un peu devant, jamais parfaitement : virer sec fait rater
      b.tire[s] = SALVE_CD * (b.pw === 'canons' ? 0.5 : 1);
      st.sa.push({ id: ++st.oid, p: b.pid, x: b.x + Math.sin(va) * 0.6, z: b.z + Math.cos(va) * 0.6, a: va, d: 0, max: por + 1.2 });
    }
  }
  function masque(st, b, o, d) { return st.M.o.some(function (q) { var k = borne(((q[0] - b.x) * (o.x - b.x) + (q[1] - b.z) * (o.z - b.z)) / (d * d || 1), 0, 1); return hyp(b.x + (o.x - b.x) * k - q[0], b.z + (o.z - b.z) * k - q[1]) < q[2] * 0.9; }); }
  function salves(st, dt) {
    st.sa = st.sa.filter(function (s) {
      s.x += Math.sin(s.a) * BOULET_V * dt; s.z += Math.cos(s.a) * BOULET_V * dt; s.d += BOULET_V * dt;
      for (var i = 0; i < st.ids.length; i++) { var o = st.pl[st.ids[i]]; if (o.pid !== s.p && o.on && !(o.sau > 0) && hyp(o.x - s.x, o.z - s.z) < TOUCHE_R) { if (intouchable(st, o)) ev(st, 'pare', o.x, o.z, o.pid, s.p); else coup(st, o, s.p); return false; } }
      if (st.gal && Math.abs(s.x - st.gal.x) < 2.3 && Math.abs(s.z - st.gal.z) < 0.95) { galTouche(st, s.p); return false; }
      if (st.M.o.some(function (q) { return hyp(q[0] - s.x, q[1] - s.z) < q[2]; })) { ev(st, 'mur', s.x, s.z); return false; }
      if (s.d >= s.max) { ev(st, 'plouf', s.x, s.z); return false; }
      return true;
    });
  }
  function action(st, b) {
    if (!b.on || b.cd > 0 || b.sau > 0) return;
    if (hyp(b.ix, b.iz) > 0.3) { var w = Math.atan2(b.ix, b.iz); b.a = wrap(b.a + borne(wrap(w - b.a), -0.6, 0.6)); }
    // petite aide : l'éperon se tourne vers un adversaire presque en face
    var best = null, bd = 5; st.ids.forEach(function (p) { var o = st.pl[p], d; if (o === b || intouchable(st, o)) return; d = hyp(o.x - b.x, o.z - b.z); if (d < bd && Math.abs(wrap(Math.atan2(o.x + (o.dx || 0) * 0.25 - b.x, o.z + (o.dz || 0) * 0.25 - b.z) - b.a)) < 0.6) { bd = d; best = o; } });
    if (best) b.a = Math.atan2(best.x + (best.dx || 0) * 0.25 - b.x, best.z + (best.dz || 0) * 0.25 - b.z);
    b.ep = EPERON_S; b.cd = EPERON_CD; ev(st, 'eperon', b.x, b.z, b.pid);
  }

  /* ------------------------------ mouvement ------------------------------ */
  function vitesse(b) { return SPD * (1 - LOURD * b.sac.length) * (b.pw === 'vent' ? 1.3 : 1) * (b.pv === 1 ? 0.92 : 1); }
  function naviguer(st, b, dt) {
    var t = st.M, m = Math.min(1, hyp(b.ix, b.iz)), ox = b.x, oz = b.z;
    ['cd', 'inv', 'pr', 'ep', 'sau'].forEach(function (k) { if (b[k] > 0) b[k] = Math.max(0, b[k] - dt); });
    if (b.pw) { b.pt -= dt; if (b.pt <= 0) { b.pw = ''; b.bl = 0; } }
    if (b.ep > 0) b.v = EPERON_V;
    else {
      var cib = 0; if (m > 0.12) { var w = wrap(Math.atan2(b.ix, b.iz) - b.a); b.a = wrap(b.a + borne(w, -TOURNE * dt, TOURNE * dt)); cib = vitesse(b) * m * Math.max(0.4, Math.cos(w)); }
      b.v += (cib - b.v) * Math.min(1, (cib > b.v ? 3.2 : 2.2) * dt);
    }
    var c = b.sau > 0 ? [0, 0] : courant(t, b.x, b.z), f = Math.max(0, 1 - 3 * dt); b.kx *= f; b.kz *= f;
    if (b.pr > 0 || abrite(st, b)) c = [0, 0];
    b.x += (Math.sin(b.a) * b.v + b.kx + c[0]) * dt; b.z += (Math.cos(b.a) * b.v + b.kz + c[1]) * dt;
    t.o.forEach(function (q) { var dx = b.x - q[0], dz = b.z - q[1], d = hyp(dx, dz), R = q[2] + RAY * 1.05; if (d < R) { d = d || 0.01; b.x = q[0] + dx / d * R; b.z = q[1] + dz / d * R; if (b.ep > 0.1 && -(Math.sin(b.a) * dx + Math.cos(b.a) * dz) / d > 0.6) { b.ep = 0; b.v = 1; b.kx = dx / d * 5; b.kz = dz / d * 5; ev(st, 'cogne', b.x, b.z, b.pid); } } });
    var q = hyp(b.x / t.X, b.z / t.Z); if (q > 0.98) { b.x *= 0.98 / q; b.z *= 0.98 / q; }
    if (t.tour && !(b.sau > 0) && hyp(b.x - t.tour[0], b.z - t.tour[1]) < 0.75) { // avalé, puis recraché plus loin, sans dégât
      ev(st, 'avale', b.x, b.z, b.pid); var L = place(st, 1.2); b.x = L[0]; b.z = L[1]; b.v = 0; b.kx = b.kz = 0; b.sau = 0.9; b.ep = 0; b.pr = Math.max(b.pr, 1.5); ev(st, 'crache', b.x, b.z, b.pid);
    }
    b.dx = (b.x - ox) / dt; b.dz = (b.z - oz) / dt; if (b.sau > 0.85) b.dx = b.dz = 0;
    if (b.sau > 0) return;
    // port : décharger et réparer
    if (abrite(st, b)) {
      if (b.sac.length) { var n = valeur(b) * (finale(st) ? 2 : 1); b.score += n; b.livres += b.sac.length; b.sac = []; ev(st, 'livre', b.x, b.z, b.pid, n); }
      if (b.pv < PV) { b.rep += dt; if (b.rep >= 0.5) { b.rep = 0; b.pv++; ev(st, 'repare', b.x, b.z, b.pid); } }
    }
    for (var i = st.tr.length - 1; i >= 0; i--) { var o = st.tr[i]; if (b.sac.length >= SAC) break; if (hyp(o.x - b.x, o.z - b.z) < 1.05 && o.t > 0.35 && (o.sauf !== b.pid || o.t > 1.6)) { st.tr.splice(i, 1); b.sac.push(o.v); ev(st, 'prend', o.x, o.z, b.pid, o.v); } }
    for (i = st.bon.length - 1; i >= 0; i--) if (hyp(st.bon[i][1] - b.x, st.bon[i][2] - b.z) < 1.1) { var k = st.bon[i][3]; st.bon.splice(i, 1); ev(st, 'bonus', b.x, b.z, b.pid, k); bonus(b, k); }
  }
  function bonus(b, k) { b.pw = k; b.pt = BONUS[k].d; b.bl = k === 'coque' ? 2 : 0; if (k === 'canons') b.tire = [0, 0]; }
  function contacts(st) {
    var L = st.ids.map(function (p) { return st.pl[p]; }).filter(function (b) { return b.on && !(b.sau > 0); }), g = st.gal;
    for (var i = 0; i < L.length; i++) {
      for (var j = i + 1; j < L.length; j++) {
        var a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz); if (d >= RAY * 2) continue; d = d || 0.01; dx /= d; dz /= d;
        var k = (RAY * 2 - d) / 2; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k;
        [[a, b, 1], [b, a, -1]].forEach(function (q) {
          var x = q[0], y = q[1], s = q[2]; if (!(x.ep > 0) || (Math.sin(x.a) * dx + Math.cos(x.a) * dz) * s < 0.3) return;
          x.ep = 0; x.v = 1.5; x.kx = -dx * s * 3; x.kz = -dz * s * 3; if (intouchable(st, y)) return;
          y.kx = dx * s * 9; y.kz = dz * s * 9; if (y.sac.length && !y.bl) { var v = Math.max.apply(null, y.sac); y.sac.splice(y.sac.indexOf(v), 1); jeter(st, y, v, 2.4); }
          coup(st, y, x.pid, 'perce');
        });
      }
      var c = L[i]; if (g && Math.abs(c.x - g.x) < 2.6 && Math.abs(c.z - g.z) < 1.4) { var s = c.z >= g.z ? 1 : -1; c.z = g.z + s * 1.4; if (c.ep > 0) { c.ep = 0; c.v = 1; galTouche(st, c.pid); } c.kz = s * 2.5; }
    }
  }

  /* ------------------------------ événements de la mer ------------------------------ */
  function galion(st, dt) { // navire marchand : chaque impact fait tomber un trésor
    var g = st.gal, t = st.M;
    if (!g) {
      if (st.ng >= GALION.length || st.t < GALION[st.ng]) return; st.ng++;
      var best = 0, bs = -1; for (var i = -6; i <= 6; i++) { var z = i / 6 * t.Z * 0.6, m = 9; t.o.forEach(function (q) { m = Math.min(m, Math.abs(q[1] - z) - q[2]); }); m = Math.min(m, 2) + Math.random() * 0.5 - Math.abs(z) * 0.03; if (m > bs) { bs = m; best = z; } }
      var s = Math.random() < 0.5 ? -1 : 1; st.gal = { x: -s * (t.X + 5), z: best, vx: s * GAL_V * t.k, pv: GAL_PV, y: 0 }; ev(st, 'galion', 0, best); return;
    }
    g.x += g.vx * dt; if (Math.abs(g.x) > t.X + 6 && g.x * g.vx > 0) st.gal = null;
  }
  function galTouche(st, par) {
    var g = st.gal; if (!g) return; g.pv--; var o = tresor(st, g.x, g.z, g.pv <= 0 ? 3 : 1), s = Math.random() < 0.5 ? -1 : 1; o.kx = (Math.random() - 0.5) * 3; o.kz = s * 5; o.x = borne(o.x, -st.M.X * 0.8, st.M.X * 0.8);
    ev(st, g.pv > 0 ? 'gtouche' : 'gcoule', g.x, g.z, par); if (g.pv <= 0) st.gal = null;
  }
  function tentacules(st, dt) { // cercle rouge pendant 1,4 s, puis le tentacule s'abat
    if (!st.M.tent) return;
    st.nt -= dt; if (st.nt <= 0) {
      st.nt = Math.max(1.6, 3.4 - st.ids.length * 0.2); var L = st.ids.map(function (p) { return st.pl[p]; }).filter(function (b) { return b.on && !abrite(st, b); }), b = L[Math.floor(Math.random() * L.length)], q = b && Math.random() < 0.75 ? [b.x + (b.dx || 0) * 0.8, b.z + (b.dz || 0) * 0.8] : place(st, 0.5);
      if (dedans(st.M, q[0], q[1], 0.95) && !st.M.p.some(function (r) { return hyp(q[0] - r[0], q[1] - r[1]) < PORT_R + 1.3; })) st.te.push({ id: ++st.oid, x: q[0], z: q[1], t: 0 });
    }
    st.te = st.te.filter(function (e) {
      var av = e.t; e.t += dt; if (av < 1.4 && e.t >= 1.4) { ev(st, 'tent', e.x, e.z); st.ids.forEach(function (p) { var b = st.pl[p], d = hyp(b.x - e.x, b.z - e.z) || 0.01; if (!b.on || d > 1.6) return; b.kx = (b.x - e.x) / d * 6; b.kz = (b.z - e.z) / d * 6; coup(st, b, 'kraken'); }); }
      return e.t < 2.3;
    });
  }
  function flotter(st, dt) {
    st.tr.forEach(function (o) {
      o.t += dt; var f = Math.max(0, 1 - 2.6 * dt), c = courant(st.M, o.x, o.z), t = st.M; o.kx *= f; o.kz *= f;
      if (t.tour) { var d = hyp(o.x - t.tour[0], o.z - t.tour[1]); if (d < 2.4 && d > 0.01) { c[0] = c[0] * 0.3 + (o.x - t.tour[0]) / d * 1.6; c[1] = c[1] * 0.3 + (o.z - t.tour[1]) / d * 1.6; } else { c[0] *= 0.3; c[1] *= 0.3; } } else { c[0] *= 0.35; c[1] *= 0.35; }
      o.x += (o.kx + c[0]) * dt; o.z += (o.kz + c[1]) * dt;
      t.o.forEach(function (q) { var dx = o.x - q[0], dz = o.z - q[1], e = hyp(dx, dz) || 0.01, R = q[2] + 0.55; if (e < R) { o.x = q[0] + dx / e * R; o.z = q[1] + dz / e * R; } });
      var q = hyp(o.x / t.X, o.z / t.Z); if (q > 0.93) { o.x *= 0.93 / q; o.z *= 0.93 / q; }
    });
  }
  function pas(st, dt) {
    st.T += dt; st.t += dt; if (st.ph !== 'run') return;
    st.ids.forEach(function (p) {
      var b = st.pl[p]; if (b.on) { naviguer(st, b, dt); canons(st, b, dt); return; }
      b.mort -= dt; if (b.mort <= 0) { amarrer(st, b); ev(st, 'la', b.x, b.z, p); }
    });
    contacts(st); salves(st, dt); flotter(st, dt); galion(st, dt); tentacules(st, dt);
    st.ns -= dt; if (st.ns <= 0) { st.ns = 1.1; if (st.tr.length < nbTresors(st)) semer(st, !st.tr.some(function (o) { return o.v > 1; }) && Math.random() < 0.3); }
    st.nb -= dt; if (st.nb <= 0) { st.nb = 7 + Math.random() * 3; if (st.bon.length < 2) { var q = place(st, 1); st.bon.push([++st.oid, q[0], q[1], B_IDS[Math.floor(Math.random() * 3)]]); } }
  }
  function rangs(st) {
    function cle(p) { return st.pl[p].score * 100 + st.pl[p].coules; }
    var o = st.ids.slice().sort(function (a, b) { return cle(b) - cle(a); }), r = {}, k = 0; o.forEach(function (p, i) { if (i && cle(p) !== cle(o[i - 1])) k = i; r[p] = k; }); return r;
  }
  function hostTick(st, dt) {
    if (st.done) return null;
    if (st.ids.length < 2) { st.done = true; st.ph = 'fin'; return { ranks: rangs(st) }; }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; pas(st, STEP); }
    if (st.ph === 'pres' && st.t >= PRES_S) { st.ph = 'run'; st.t = 0; }
    else if (st.ph === 'run' && st.t >= RUN_S) { st.t = 0; if (st.rd >= st.N) { st.ph = 'fin'; st.done = true; return { ranks: rangs(st) }; } st.ph = 'inter'; }
    else if (st.ph === 'inter' && st.t >= INTER_S) manche(st);
    return null;
  }
  function hostInput(st, pid, m) {
    var b = st.pl[pid]; if (!b || !m || st.ph === 'fin' || st.ids.indexOf(pid) < 0) return;
    if (m.t === 'mv') { var x = +m.x, z = +m.z; if (!isFinite(x) || !isFinite(z)) return; var l = hyp(x, z); if (l > 1) { x /= l; z /= l; } b.ix = x; b.iz = z; }
    else if (m.t === 'bt' && m.id === 'act' && m.d === 1 && st.ph === 'run') action(st, b);
  }
  function hostLeave(st, pid) { var i = st.ids.indexOf(pid); if (i < 0) return; var b = st.pl[pid]; if (b.on) b.sac.forEach(function (v) { jeter(st, b, v); }); b.sac = []; b.on = 0; st.ids.splice(i, 1); }
  function hostConn(st, pid, on) { var b = st.pl[pid]; if (b && !on) b.ix = b.iz = 0; }

  /* ------------------------------ réseau ------------------------------ */
  // P : [pid, x, z, cap, état (0 coulé, 1 en mer, 2 éperon, 3 recraché), coque, butin "113", recharge 0..1, score, bonus, protégé, port, canons prêts (1 bâbord + 2 tribord)]
  // O : trésors [id, x, z, valeur] ; S : salves [id, x, z, cap, avancée 0..1] ; G : galion [x, z, sens, coque] ; K : tentacules [id, x, z, temps]
  function snapshot(st) {
    var s = {
      T: r2(st.T), ph: st.ph, rd: st.rd, N: st.N, map: st.map, n: st.n, x2: finale(st) ? 1 : 0, pri: prime(st),
      left: st.ph === 'run' ? Math.max(0, Math.ceil(RUN_S - st.t)) : null, cd: st.ph === 'pres' ? r2(Math.max(0, PRES_S - st.t)) : 0,
      P: st.ids.map(function (p) { var b = st.pl[p]; return [p, r2(b.x), r2(b.z), r2(b.a), !b.on ? 0 : b.sau > 0 ? 3 : b.ep > 0 ? 2 : 1, b.pv, b.sac.join(''), r2(b.cd / EPERON_CD), b.score, b.pw, b.pr > 0 || (b.on && abrite(st, b)) ? 1 : 0, b.port, (b.tire[0] <= 0 ? 1 : 0) + (b.tire[1] <= 0 ? 2 : 0)]; }),
      O: st.tr.map(function (o) { return [o.id, r2(o.x), r2(o.z), o.v]; }), S: st.sa.map(function (o) { return [o.id, r2(o.x), r2(o.z), r2(o.a), r2(o.d / o.max)]; }),
      B: st.bon.map(function (o) { return [o[0], r2(o[1]), r2(o[2]), o[3]]; }), G: st.gal ? [r2(st.gal.x), r2(st.gal.z), st.gal.vx > 0 ? 1 : -1, st.gal.pv] : 0, K: st.te.map(function (e) { return [e.id, r2(e.x), r2(e.z), r2(e.t)]; }), ev: st.ev
    };
    if (st.ph === 'inter' || st.ph === 'fin') { var r = rangs(st); s.R = st.ids.map(function (p) { var b = st.pl[p]; return [p, r[p], b.score, b.livres, b.coules]; }); }
    Object.defineProperty(s, '_st', { value: st, enumerable: false }); // réservé aux robots de l'hôte, jamais envoyé
    return s;
  }

  /* ------------------------------ robots ------------------------------ */
  var NIV = {
    facile: { agit: 0.27, sac: 2, chasse: 0, bouton: 0.03, bruit: 1.1, prudent: 0 },
    normal: { agit: 0.45, sac: 2, chasse: 0.5, bouton: 0.1, bruit: 0.45, prudent: 0.5 },
    fort: { agit: 0.9, sac: 2, chasse: 0.5, bouton: 0.35, bruit: 0.12, prudent: 1 }
  };
  // cap pour aller de b à (x, z) en contournant ce qui gêne
  function cap(st, b, x, z) {
    var va = Math.atan2(x - b.x, z - b.z), D = hyp(x - b.x, z - b.z), pire = null, pd = 99, L = st.M.o.map(function (q) { return [q[0], q[1], q[2] + 0.75]; });
    if (st.M.tour && hyp(x - st.M.tour[0], z - st.M.tour[1]) > 2) L.push([st.M.tour[0], st.M.tour[1], st.M.tour[2] * 0.55]);
    st.te.forEach(function (e) { if (e.t < 1.5) L.push([e.x, e.z, 1.9]); }); if (st.gal) L.push([st.gal.x, st.gal.z, 2.8]);
    L.forEach(function (q) { var dx = q[0] - b.x, dz = q[1] - b.z, d = hyp(dx, dz), al = dx * Math.sin(va) + dz * Math.cos(va); if (al < -0.2 || d - q[2] > D || d - q[2] > 7) return; var ec = Math.abs(dx * Math.cos(va) - dz * Math.sin(va)); if (ec < q[2] && d < pd) { pd = d; pire = q; } });
    if (!pire) return va;
    var o = Math.atan2(pire[0] - b.x, pire[1] - b.z), e = pd <= pire[2] ? PI / 2 + 0.3 : Math.asin(Math.min(1, pire[2] / pd)) + 0.08, g = o + e, h = o - e;
    return Math.abs(wrap(g - va)) + Math.abs(wrap(g - b.a)) * 0.35 < Math.abs(wrap(h - va)) + Math.abs(wrap(h - b.a)) * 0.35 ? g : h;
  }
  function bot(s, pid, lv) {
    var st = s._st, b = st && st.pl[pid], L = NIV[lv] || NIV.normal, a;
    if (!b || !b.on || s.ph !== 'run' || Math.random() > L.agit) return null;
    var p = port(st, b), dp = hyp(p[0] - b.x, p[1] - b.z), reste = RUN_S - st.t, autres = st.ids.map(function (q) { return st.pl[q]; }).filter(function (o) { return o !== b && !intouchable(st, o); }), pro = null, pd = 99;
    autres.forEach(function (o) { var d = hyp(o.x - b.x, o.z - b.z); if (d < pd) { pd = d; pro = o; } });
    if (b.cd <= 0 && Math.random() < L.bouton) {
      if (pro && pd < 3.6 && Math.abs(wrap(Math.atan2(pro.x - b.x, pro.z - b.z) - b.a)) < 0.45) return { t: 'bt', id: 'act', d: 1 };
      if (L.prudent === 1 && b.sac.length && dp > 5 && dp < 14 && Math.abs(wrap(Math.atan2(p[0] - b.x, p[1] - b.z) - b.a)) < 0.15) return { t: 'bt', id: 'act', d: 1 };
    }
    var rentre = b.sac.length && (b.sac.length >= L.sac || valeur(b) >= 3 || dp < 3.6 || reste < dp / 4 + 3) || (b.pv === 1 && L.prudent && dp < 9 && pd < 7) || (L.prudent === 1 && b.sac.length && b.pv < PV && pd < 6);
    if (rentre) a = cap(st, b, p[0], p[1]);
    else {
      var best = null, bs = 0; st.tr.forEach(function (o) { if (o.sauf === pid && o.t < 1.6) return; var d = hyp(o.x - b.x, o.z - b.z), v = (L.prudent ? o.v : 1) / (d + 1.5 + (L.prudent === 1 ? hyp(o.x - p[0], o.z - p[1]) * 0.35 : 0)); if (v > bs) { bs = v; best = o; } });
      st.bon.forEach(function (o) { var d = hyp(o[1] - b.x, o[2] - b.z), v = 1 / (d + 1.5); if (v > bs) { bs = v; best = { x: o[1], z: o[2] }; } });
      var proie = null; if (L.chasse) autres.forEach(function (o) { var d = hyp(o.x - b.x, o.z - b.z), v = L.chasse * (0.5 + valeur(o) + (prime(st) === o.pid ? 1.5 : 0) + (o.pv === 1 ? 1 : 0)) / (d + 3.5) * (b.pv > 1 ? 1 : 0.4); if (v > bs && d < 9) { bs = v; proie = o; } });
      if (st.gal && L.chasse && Math.abs(st.gal.x) < st.M.X * 0.9) { var dg = hyp(st.gal.x - b.x, st.gal.z - b.z); if (1.6 / (dg + 2) > bs) { proie = { x: st.gal.x, z: st.gal.z }; } }
      if (proie) { // se met de côté pour que les canons portent
        var va = Math.atan2(proie.x - b.x, proie.z - b.z), d = hyp(proie.x - b.x, proie.z - b.z), g = va + PI / 2, h = va - PI / 2, k = Math.abs(wrap(g - b.a)) < Math.abs(wrap(h - b.a)) ? -1 : 1, ec = borne((d - 3) / 2.5, -0.5, 1);
        a = d > 5.5 ? cap(st, b, proie.x, proie.z) : va + (k < 0 ? 1 : -1) * PI / 2 * (1 - ec * 0.75); if (d <= 5.5) a = cap(st, b, b.x + Math.sin(a) * 2, b.z + Math.cos(a) * 2);
      } else if (best) a = cap(st, b, best.x, best.z); else a = cap(st, b, 0, st.M.Z * 0.4);
    }
    a += (Math.random() - 0.5) * L.bruit;
    return { t: 'mv', x: r2(Math.sin(a)), z: r2(Math.cos(a)) };
  }

  global.PiratesCore = { NIV: NIV, CARTES: CARTES, BONUS: BONUS, SPD: SPD, RAY: RAY, PV: PV, SAC: SAC, PORTEE: PORTEE, ARC: ARC, SALVE_CD: SALVE_CD, BOULET_V: BOULET_V, EPERON_CD: EPERON_CD, PORT_R: PORT_R, PRES_S: PRES_S, RUN_S: RUN_S, FINAL_S: FINAL_S, INTER_S: INTER_S, MORT_S: MORT_S, PROT_S: PROT_S, GALION: GALION, GAL_PV: GAL_PV,
    terrain: terrain, echelle: echelle, courant: courant, wrap: wrap, bonus: bonus, vitesse: vitesse, tresor: tresor, coup: coup, prime: prime, abrite: abrite, rangs: rangs, libre: libre,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
