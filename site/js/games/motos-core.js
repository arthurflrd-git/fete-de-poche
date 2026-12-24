/* Motos Fluo (id: motos) — règles pures, sans DOM. Remplace l'ancien « Traînées lumineuses ».
 * La moto roule toute seule et vire vers le joystick (direction de l'écran, jamais de commande inversée). Elle laisse une traînée qui s'efface
 * au bout de quelques secondes. Toucher la traînée d'un autre = chute, puis retour en piste 2 s plus tard ; son propriétaire marque.
 * Le bout tout frais (ARME) ne fait pas encore tomber : sans ça, 80 % des chutes venaient d'un simple coude à coude.
 * Sa propre traînée est sans danger (essais : un tiers des chutes venait de là, et c'était frustrant).
 * « Saut » passe par-dessus une traînée. Frôler celle d'un autre recharge le saut et donne un coup d'accélérateur.
 * Le bord ne tue pas : on glisse le long. Dernières secondes : piste qui rétrécit, points doublés.
 * Réseau : chaque snapshot porte la fin de toutes les traînées et, à tour de rôle, une traînée entière (retardataires, paquets perdus).
 */
(function (global) {
  'use strict';
  var STEP = 1 / 60, PI = Math.PI;
  var SPD = 6.4, BOOST = 3.4, TURN = 4.6, PAS = 0.4, VIE_G = 2.5, ARME = 0.35;
  var HIT = 0.24, FROLE = 0.8, H_TR = 0.5, H_G = 1.7;
  var SAUT_V = 6.4, G = 21, SAUT_CD = 3.2, TREMPLIN_V = 9.4;
  var PRES_S = 4.5, RUN_S = 75, FINAL_S = 20, INTER_S = 4.5, MORT_S = 2, FANT_S = 1.3;
  var PTS_KO = 5, PTS_ORBE = 1;
  // positions en fraction du rayon : t = tremplins, p = paires de portails, b = plots (x, z, rayon en unités), trou = rayon du trou central
  var PISTES = {
    velodrome: { n: 'Le vélodrome', d: 'Deux tremplins pour s’envoler', t: [[-0.45, 0], [0.45, 0]], p: [], b: [], trou: 0 },
    portails: { n: 'Les portails', d: 'Entre ici, ressors là-bas', t: [[0, 0]], p: [[[-0.62, -0.42], [0.62, 0.42]], [[0.62, -0.42], [-0.62, 0.42]]], b: [], trou: 0 },
    flipper: { n: 'Le flipper', d: 'Les plots te renvoient', t: [], p: [], b: [[0, 0, 1.1], [-0.5, -0.4, 0.8], [0.5, -0.4, 0.8], [-0.5, 0.4, 0.8], [0.5, 0.4, 0.8]], trou: 0 },
    cratere: { n: 'Le cratère', d: 'Ne tombe pas au milieu !', t: [[-0.52, 0], [0.52, 0], [0, -0.52], [0, 0.52]], p: [], b: [], trou: 0.25 }
  };
  var BONUS = {
    geante: { n: 'Traînée géante', d: 6 },   // trop haute pour être sautée, et elle dure plus longtemps
    fantome: { n: 'Fantôme', d: 4 },         // traverse tout
    gomme: { n: 'Gomme', d: 0 }              // efface les traînées des autres
  };
  var B_IDS = ['geante', 'fantome', 'gomme'];

  function r2(x) { return Math.round(x * 100) / 100; }
  function wrap(a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }
  function hyp(x, z) { return Math.sqrt(x * x + z * z); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ------------------------------ mise en place ------------------------------ */
  function hostInit(players, opts) {
    opts = opts || {};
    var ids = players.map(function (p) { return p.pid; }), n = ids.length, st = {
      ids: ids, T: 0, acc: 0, rd: 0, N: +opts.manches || 2, ph: 'pres', t: 0, pl: {}, ev: [], en: 0, R0: 9.4 + n * 1.05, vie: 4.2 - n * 0.15, // plus on est nombreux, plus la piste est grande et les traînées courtes
      orbs: [], bon: [], oid: 0, done: false,
      maps: opts.piste && PISTES[opts.piste] ? [opts.piste] : melange(Object.keys(PISTES))
    };
    ids.forEach(function (p) { st.pl[p] = { pid: p, score: 0, ko: 0, chutes: 0, frole: 0, ix: 0, iz: 0, tr: [], seq: 0 }; });
    manche(st);
    return st;
  }
  function melange(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function manche(st) {
    st.rd++; st.ph = 'pres'; st.t = 0; st.map = st.maps[(st.rd - 1) % st.maps.length]; st.R = st.R0; st.orbs = []; st.bon = []; st.nb = 6;
    var M = PISTES[st.map], R = st.R0;
    st.tremplins = M.t.map(function (q) { return [q[0] * R, q[1] * R]; });
    st.portails = []; M.p.forEach(function (q) { st.portails.push([q[0][0] * R, q[0][1] * R], [q[1][0] * R, q[1][1] * R]); });
    st.plots = M.b.map(function (q) { return [q[0] * R, q[1] * R, q[2]]; }); st.trou = M.trou * R;
    var off = Math.random() * 2 * PI;
    st.ids.forEach(function (p, i) {
      var a = off + i / st.ids.length * 2 * PI, b = st.pl[p];
      poser(st, b, Math.sin(a) * R * 0.74, Math.cos(a) * R * 0.74, wrap(a + PI / 2), 0.6);
      b.ix = b.iz = 0; b.cd = 0;
    });
    st.no = 2 + Math.ceil(st.ids.length / 2); st.ot = 0; for (var i = 0; i < st.no; i++) orbe(st);
  }
  function poser(st, b, x, z, a, gh) {
    b.x = x; b.z = z; b.a = a; b.y = 0; b.vy = 0; b.v = SPD; b.on = 1; b.mort = 0; b.gh = gh; b.bo = 0; b.pw = ''; b.pt = 0; b.pc = 0; b.fr = 0; b.coupe = 1; b.d = 0; b.tr = [];
  }
  function ev(st, k, x, z, a, c) { st.ev.push([++st.en, k, r2(x), r2(z), a || '', c || '']); if (st.ev.length > 10) st.ev.shift(); }
  function libre(st, x, z, m) { // loin des éléments fixes
    if (hyp(x, z) < st.trou + m) return false;
    return !st.plots.some(function (q) { return hyp(q[0] - x, q[1] - z) < q[2] + m; }) && !st.portails.concat(st.tremplins).some(function (q) { return hyp(q[0] - x, q[1] - z) < 0.9 + m; });
  }
  function place(st, m, k) {
    var x = 0, z = 0;
    for (var i = 0; i < 40; i++) { var a = Math.random() * 2 * PI, r = Math.sqrt(Math.random()) * st.R * (k || 0.86); x = Math.sin(a) * r; z = Math.cos(a) * r; if (libre(st, x, z, m)) break; }
    return [x, z];
  }
  function orbe(st) { var q = place(st, 0.7); st.orbs.push([++st.oid, q[0], q[1]]); }

  /* ------------------------------ géométrie des traînées ------------------------------ */
  // parcourt les segments encore vivants : f(x1, z1, x2, z2, hauteur, moto, âge) ; renvoyer true arrête
  function segments(st, f) {
    for (var i = 0; i < st.ids.length; i++) {
      var b = st.pl[st.ids[i]], t = b.tr, n = t.length;
      for (var j = 1; j < n; j++) if (!t[j][3] && f(t[j - 1][0], t[j - 1][1], t[j][0], t[j][1], t[j][4] ? H_G : H_TR, b, st.T - t[j][2])) return;
      if (n && b.on && !b.coupe && f(t[n - 1][0], t[n - 1][1], b.x, b.z, t[n - 1][4] ? H_G : H_TR, b, 0)) return; // bout frais, jusqu'à la roue
    }
  }
  function dSeg(px, pz, ax, az, bx, bz) {
    var ux = bx - ax, uz = bz - az, l = ux * ux + uz * uz, k = l ? ((px - ax) * ux + (pz - az) * uz) / l : 0; k = k < 0 ? 0 : k > 1 ? 1 : k;
    return hyp(px - ax - ux * k, pz - az - uz * k);
  }
  // distance libre devant (traînées des autres, trou, plots et bord si demandé)
  function devant(st, b, x, z, a, max, bord) {
    var dx = Math.sin(a), dz = Math.cos(a), best = max, qx = x + dx * max, qz = z + dz * max;
    var x0 = Math.min(x, qx) - 0.3, x1 = Math.max(x, qx) + 0.3, z0 = Math.min(z, qz) - 0.3, z1 = Math.max(z, qz) + 0.3;
    segments(st, function (ax, az, bx, bz, h, o) {
      if (o === b) return;
      if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (az < z0 && bz < z0) || (az > z1 && bz > z1)) return;
      var ux = bx - ax, uz = bz - az, det = dx * uz - dz * ux; if (Math.abs(det) < 1e-6) return;
      var k = ((ax - x) * uz - (az - z) * ux) / det, s = ((ax - x) * dz - (az - z) * dx) / det;
      if (k >= 0 && k < best && s >= -0.4 && s <= 1.4) best = k;
    });
    function rond(cx, cz, r) { var ox = cx - x, oz = cz - z, p = ox * dx + oz * dz, q = ox * ox + oz * oz - p * p; if (p > 0 && q < r * r) best = Math.min(best, Math.max(0, p - Math.sqrt(r * r - q))); }
    if (st.trou) rond(0, 0, st.trou + 0.3);
    if (bord) { st.plots.forEach(function (q) { rond(q[0], q[1], q[2] + 0.4); }); var p = x * dx + z * dz, e = st.R - 0.5, D = p * p - (x * x + z * z) + e * e; if (D > 0) best = Math.min(best, Math.max(0, Math.sqrt(D) - p)); }
    return best;
  }

  // même chose sur la largeur de la moto
  function couloir(st, b, a, max) { var c = Math.cos(a) * 0.36, s = Math.sin(a) * 0.36; return Math.min(devant(st, b, b.x + c, b.z - s, a, max, false), devant(st, b, b.x - c, b.z + s, a, max, false)); }

  /* ------------------------------ déroulement ------------------------------ */
  function finale(st) { return st.ph === 'run' && RUN_S - st.t <= FINAL_S; }
  function marque(st, b, n) { n *= finale(st) ? 2 : 1; b.score += n; return n; }
  function chute(st, b, par) {
    if (!b.on) return;
    b.on = 0; b.mort = MORT_S; b.chutes++; b.tr = []; b.pw = ''; b.bo = 0; b.ax = b.x; b.az = b.z;
    if (par) { par.ko++; var n = marque(st, par, PTS_KO); ev(st, 'ko', b.x, b.z, b.pid, par.pid + ':' + n); }
    else ev(st, 'aie', b.x, b.z, b.pid, 'trou');
  }
  function retour(st, b) {
    var best = null, bs = -1;
    for (var i = 0; i < 14; i++) {
      var q = place(st, 1.2, 0.8), m = 9;
      segments(st, function (ax, az, bx, bz) { var d = dSeg(q[0], q[1], ax, az, bx, bz); if (d < m) m = d; });
      st.ids.forEach(function (p) { var o = st.pl[p]; if (o !== b && o.on) m = Math.min(m, hyp(o.x - q[0], o.z - q[1])); });
      if (m > bs) { bs = m; best = q; }
    }
    var ba = 0, bd = -1; for (var k = 0; k < 8; k++) { var a = k * PI / 4, d = devant(st, b, best[0], best[1], a, 8, true); if (d > bd) { bd = d; ba = a; } }
    poser(st, b, best[0], best[1], wrap(ba), FANT_S); b.cd = 0; ev(st, 'la', b.x, b.z, b.pid);
  }
  function rouler(st, b, dt) {
    var i, q, d;
    b.cd = Math.max(0, b.cd - dt); b.gh = Math.max(0, b.gh - dt); b.bo = Math.max(0, b.bo - dt); b.pc = Math.max(0, b.pc - dt); b.fr = Math.max(0, b.fr - dt);
    if (b.pw) { b.pt -= dt; if (b.pt <= 0) { if (b.pw === 'fantome') b.gh = Math.max(b.gh, 0.25); b.pw = ''; } }
    // direction voulue, avec l'aide de dernière seconde : si ça bloque juste devant et que c'est libre à côté, la moto s'écarte
    var want = hyp(b.ix, b.iz) > 0.25 ? Math.atan2(b.ix, b.iz) : b.a, sol = b.y <= 0.02, spd = SPD + (b.bo > 0 ? BOOST : 0);
    if (sol && !b.gh && b.pw !== 'fantome' && couloir(st, b, b.a, spd * 0.27) < spd * 0.27) {
      var g = couloir(st, b, b.a - 0.6, 2), r = couloir(st, b, b.a + 0.6, 2);
      if (Math.max(g, r) > 1.6) want = b.a + (Math.abs(g - r) < 0.05 ? (wrap(want - b.a) < 0 ? -0.8 : 0.8) : g > r ? -0.8 : 0.8);
    }
    var da = wrap(want - b.a), mx = TURN * (sol ? 1 : 0.55) * dt; b.a = wrap(b.a + Math.max(-mx, Math.min(mx, da)));
    b.v += (spd - b.v) * Math.min(1, dt * 6);
    var ox = b.x, oz = b.z; b.x += Math.sin(b.a) * b.v * dt; b.z += Math.cos(b.a) * b.v * dt;
    // saut
    if (b.vy || b.y > 0) { b.vy -= G * dt; b.y += b.vy * dt; if (b.y <= 0) { b.y = 0; b.vy = 0; b.coupe = 1; ev(st, 'pose', b.x, b.z, b.pid); } }
    // bord : on glisse le long, sans chuter
    d = hyp(b.x, b.z); var lim = st.R - 0.4;
    if (d > lim) {
      var nx = b.x / d, nz = b.z / d; b.x = nx * lim; b.z = nz * lim;
      if (Math.sin(b.a) * nx + Math.cos(b.a) * nz > 0) { var s = Math.sin(b.a) * -nz + Math.cos(b.a) * nx >= 0 ? 1 : -1; b.a = Math.atan2(-nz * s - nx * 0.06, nx * s - nz * 0.06); b.v = Math.max(b.v * (1 - 1.2 * dt), SPD * 0.75); }
    }
    // plots : rebond
    for (i = 0; i < st.plots.length; i++) {
      q = st.plots[i]; d = hyp(b.x - q[0], b.z - q[1]);
      if (d < q[2] + 0.35) {
        var mx2 = (b.x - q[0]) / (d || 1), mz2 = (b.z - q[1]) / (d || 1), vx = Math.sin(b.a), vz = Math.cos(b.a), dot = vx * mx2 + vz * mz2;
        b.x = q[0] + mx2 * (q[2] + 0.36); b.z = q[1] + mz2 * (q[2] + 0.36);
        if (dot < 0) { b.a = Math.atan2(vx - 2 * dot * mx2, vz - 2 * dot * mz2); b.bo = Math.max(b.bo, 0.35); ev(st, 'plot', q[0], q[1], b.pid, i); }
      }
    }
    sol = b.y <= 0.02;
    if (sol) {
      for (i = 0; i < st.tremplins.length; i++) if (hyp(b.x - st.tremplins[i][0], b.z - st.tremplins[i][1]) < 0.85) { b.vy = TREMPLIN_V; b.y = 0.03; b.coupe = 1; sol = false; ev(st, 'hop', b.x, b.z, b.pid); break; }
      if (st.trou && hyp(b.x, b.z) < st.trou - 0.1) { chute(st, b, null); return; }
    }
    if (b.pc <= 0) for (i = 0; i < st.portails.length; i++) if (hyp(b.x - st.portails[i][0], b.z - st.portails[i][1]) < 0.75) {
      q = st.portails[i ^ 1]; ev(st, 'port', b.x, b.z, b.pid); b.x = q[0]; b.z = q[1]; b.pc = 1; b.coupe = 1; b.gh = Math.max(b.gh, 0.45); ox = b.x; oz = b.z; ev(st, 'port', b.x, b.z, b.pid); break;
    }
    // traînée laissée au sol
    if (sol && b.gh <= 0 && b.pw !== 'fantome') {
      b.d += hyp(b.x - ox, b.z - oz);
      if (b.coupe || b.d >= PAS) { b.tr.push([b.x, b.z, st.T, b.coupe ? 1 : 0, b.pw === 'geante' ? 1 : 0]); b.seq++; b.coupe = 0; b.d = 0; }
    } else b.coupe = 1;
    // ramassage
    for (i = st.orbs.length - 1; i >= 0; i--) if (hyp(b.x - st.orbs[i][1], b.z - st.orbs[i][2]) < 0.85 && b.y < 1.2) { ev(st, 'orbe', st.orbs[i][1], st.orbs[i][2], b.pid, marque(st, b, PTS_ORBE)); st.orbs.splice(i, 1); }
    for (i = st.bon.length - 1; i >= 0; i--) if (hyp(b.x - st.bon[i][1], b.z - st.bon[i][2]) < 0.95 && b.y < 1.4) { var k = st.bon[i][3]; ev(st, 'bonus', b.x, b.z, b.pid, k); st.bon.splice(i, 1); prendre(st, b, k); }
  }
  function prendre(st, b, k) {
    if (k === 'gomme') { st.ids.forEach(function (p) { var o = st.pl[p]; if (o !== b) { o.tr = []; o.coupe = 1; } }); return; }
    b.pw = k; b.pt = BONUS[k].d; b.coupe = 1;
  }
  function chocs(st) {
    var i, j, a, b, L = st.ids.map(function (p) { return st.pl[p]; }).filter(function (x) { return x.on; });
    // deux motos qui se touchent s'écartent
    for (i = 0; i < L.length; i++) for (j = i + 1; j < L.length; j++) {
      a = L[i]; b = L[j]; var dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz);
      if (d < 0.62 && Math.abs(a.y - b.y) < 0.7 && a.gh <= 0 && b.gh <= 0) { d = d || 0.01; var k = (0.62 - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
    }
    L.forEach(function (m) {
      if (m.gh > 0 || m.pw === 'fantome') return;
      var min = 9, par = null;
      segments(st, function (ax, az, bx, bz, h, o, age) {
        if (o === m || age < ARME || m.y >= h) return;
        if (Math.abs(ax - m.x) > 1.6 || Math.abs(az - m.z) > 1.6) return;
        var d = dSeg(m.x, m.z, ax, az, bx, bz); if (d < min) { min = d; par = o; }
      });
      if (min < HIT) m.touche = par; // appliqué ensuite : deux motos peuvent se piéger au même instant
      else if (min < FROLE && m.fr <= 0 && m.y <= 0.02) { m.fr = 1.6; m.frole++; m.cd = 0; m.bo = Math.max(m.bo, 0.6); ev(st, 'frole', m.x, m.z, m.pid); }
    });
    L.forEach(function (m) { if (m.touche) { var p = m.touche; m.touche = null; chute(st, m, p); } });
  }
  function pas(st, dt) {
    st.T += dt; st.t += dt;
    if (st.ph !== 'run') return;
    var left = RUN_S - st.t; if (left < FINAL_S) st.R = st.R0 * (1 - 0.36 * Math.min(1, (FINAL_S - left) / (FINAL_S - 4)));
    st.ids.forEach(function (p) {
      var b = st.pl[p], t = b.tr;
      while (t.length && st.T - t[0][2] > st.vie + (t[0][4] ? VIE_G : 0)) t.shift();
      if (!b.on) { b.mort -= dt; if (b.mort <= 0) retour(st, b); } else rouler(st, b, dt);
    });
    chocs(st);
    // étincelles : une nouvelle toutes les 4 s par joueur, pour que piéger reste le plus rentable
    if (st.orbs.length < st.no) { st.ot += dt; if (st.ot >= 4 / st.ids.length) { st.ot = 0; orbe(st); } }
    st.orbs.forEach(function (o) { if (hyp(o[1], o[2]) > st.R - 0.5) { var q = place(st, 0.7); o[1] = q[0]; o[2] = q[1]; o[0] = ++st.oid; } });
    st.bon = st.bon.filter(function (o) { return hyp(o[1], o[2]) < st.R - 0.3; });
    st.nb -= dt; if (st.nb <= 0) { st.nb = rnd(5, 8); if (st.bon.length < 2) { var q = place(st, 0.9); st.bon.push([++st.oid, q[0], q[1], B_IDS[Math.floor(Math.random() * 3)]]); } }
  }
  function rangs(st) {
    var o = st.ids.slice().sort(function (a, b) { return st.pl[b].score - st.pl[a].score || st.pl[b].ko - st.pl[a].ko; }), r = {}, k = 0;
    o.forEach(function (p, i) { if (i && (st.pl[p].score !== st.pl[o[i - 1]].score || st.pl[p].ko !== st.pl[o[i - 1]].ko)) k = i; r[p] = k; });
    return r;
  }
  function hostTick(st, dt) {
    if (st.done) return null;
    if (st.ids.length < 2) { st.done = true; st.ph = 'fin'; return { ranks: rangs(st) }; }
    st.acc += dt;
    while (st.acc >= STEP) { st.acc -= STEP; pas(st, STEP); }
    if (st.ph === 'pres' && st.t >= PRES_S) { st.ph = 'run'; st.t = 0; }
    else if (st.ph === 'run' && st.t >= RUN_S) {
      st.t = 0; if (st.rd >= st.N) { st.ph = 'fin'; st.done = true; return { ranks: rangs(st) }; }
      st.ph = 'inter';
    } else if (st.ph === 'inter' && st.t >= INTER_S) manche(st);
    return null;
  }
  function hostInput(st, pid, m) {
    var b = st.pl[pid]; if (!b || !m || st.ph === 'fin') return;
    if (m.t === 'mv') { var x = +m.x, z = +m.z; if (!isFinite(x) || !isFinite(z)) return; var l = hyp(x, z); if (l > 1) { x /= l; z /= l; } b.ix = x; b.iz = z; }
    else if (m.t === 'bt' && m.id === 'saut' && m.d === 1 && st.ph === 'run' && b.on && b.y <= 0.02 && b.cd <= 0) { b.vy = SAUT_V; b.y = 0.03; b.cd = SAUT_CD; b.coupe = 1; ev(st, 'saut', b.x, b.z, pid); }
  }
  function hostLeave(st, pid) { var i = st.ids.indexOf(pid); if (i >= 0) { st.ids.splice(i, 1); st.pl[pid].tr = []; st.pl[pid].on = 0; } }
  function hostConn(st, pid, on) { var b = st.pl[pid]; if (b && !on) b.ix = b.iz = 0; }

  /* ------------------------------ réseau ------------------------------ */
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function e2(v) { v = Math.max(0, Math.min(4095, Math.round((v + 20) * 100))); return ABC[v >> 6] + ABC[v & 63]; }
  function encode(t) { return t.map(function (p) { return e2(p[0]) + e2(p[1]) + ABC[p[3] + 2 * p[4]]; }).join(''); }
  function decode(s) { // → [[x, z, coupure, géante]…]
    var o = [], I = function (c) { return ABC.indexOf(c); };
    for (var i = 0; i + 4 < s.length; i += 5) { var f = I(s[i + 4]); o.push([(I(s[i]) * 64 + I(s[i + 1])) / 100 - 20, (I(s[i + 2]) * 64 + I(s[i + 3])) / 100 - 20, f & 1, f >> 1]); }
    return o;
  }
  // P : [pid, x, z, y, cap, état (0 à terre, 1 en piste, 2 fantôme), bonus, recharge du saut 0..1, score, avance dans la traînée]
  // tr : [premier numéro vivant, numéro suivant, 6 derniers points] ; fu : [rang du joueur, traînée entière]
  function snapshot(st) {
    var n = st.ids.length, k = Math.floor(st.T * 20) % Math.max(1, n), s = {
      T: r2(st.T), ph: st.ph, rd: st.rd, N: st.N, map: st.map, R0: r2(st.R0), R: r2(st.R), x2: finale(st) ? 1 : 0,
      left: st.ph === 'run' ? Math.max(0, Math.ceil(RUN_S - st.t)) : null, cd: st.ph === 'pres' ? r2(Math.max(0, PRES_S - st.t)) : 0,
      P: st.ids.map(function (p) { var b = st.pl[p]; return [p, r2(b.x), r2(b.z), r2(b.y), r2(b.a), b.on ? (b.gh > 0 || b.pw === 'fantome' ? 2 : 1) : 0, b.pw, r2(b.cd / SAUT_CD), b.score, r2(b.seq + (b.coupe ? 0 : Math.min(0.99, b.d / PAS)))]; }),
      tr: st.ids.map(function (p) { var b = st.pl[p]; return [b.seq - b.tr.length, b.seq, encode(b.tr.slice(-6))]; }),
      O: st.orbs.map(function (o) { return [o[0], r2(o[1]), r2(o[2])]; }), B: st.bon.map(function (o) { return [o[0], r2(o[1]), r2(o[2]), o[3]]; }), ev: st.ev
    };
    if (n && st.ph === 'run') s.fu = [k, encode(st.pl[st.ids[k]].tr)];
    if (st.ph === 'inter' || st.ph === 'fin') { var r = rangs(st); s.S = st.ids.map(function (p) { var b = st.pl[p]; return [p, r[p], b.score, b.ko, b.chutes, b.frole]; }); }
    Object.defineProperty(s, '_st', { value: st, enumerable: false }); // réservé aux robots de l'hôte, jamais envoyé
    return s;
  }

  /* ------------------------------ robots ------------------------------ */
  var NIV = {
    facile: { agit: 0.14, vue: 2, eventail: 1, piege: 0, saut: 0.06, bruit: 1.6 },
    normal: { agit: 0.5, vue: 4.2, eventail: 3, piege: 0.35, saut: 0.4, bruit: 0.35 },
    fort: { agit: 1, vue: 6.5, eventail: 4, piege: 0.5, saut: 0.9, bruit: 0.05 }
  };
  function bot(s, pid, lv) {
    var st = s._st, b = st && st.pl[pid], L = NIV[lv] || NIV.normal, i;
    if (!b || !b.on || s.ph !== 'run' || Math.random() > L.agit) return null;
    var face = devant(st, b, b.x, b.z, b.a, 1.5, false);
    if (face < 1.35 && b.cd <= 0 && b.y <= 0.02 && b.gh <= 0 && Math.random() < L.saut) return { t: 'bt', id: 'saut', d: 1 };
    // but : une étincelle, un bonus, ou couper la route du voisin
    var bx = 0, bz = 0, bd = 99, d;
    st.orbs.concat(st.bon).forEach(function (o) { d = hyp(o[1] - b.x, o[2] - b.z) - (o[3] ? 2 : 0) + Math.abs(wrap(Math.atan2(o[1] - b.x, o[2] - b.z) - b.a)) * 1.2; if (d < bd) { bd = d; bx = o[1]; bz = o[2]; } });
    st.ids.forEach(function (p) {
      var o = st.pl[p]; if (o === b || !o.on || o.gh > 0) return;
      var tx = o.x + Math.sin(o.a) * 3.2, tz = o.z + Math.cos(o.a) * 3.2; d = hyp(tx - b.x, tz - b.z);
      if (d < 6 && d * (1.6 - L.piege) < bd && (st.oid + pid.charCodeAt(pid.length - 1)) % 10 < L.piege * 10) { bd = d; bx = tx; bz = tz; }
    });
    var cap = Math.atan2(bx - b.x, bz - b.z) + (Math.random() - 0.5) * L.bruit, best = b.a, bs = -99;
    for (i = -L.eventail; i <= L.eventail; i++) {
      var a = b.a + i * (1.7 / L.eventail), lib = devant(st, b, b.x, b.z, a, L.vue, true), sc = lib / L.vue * 3 - (lib < 1.6 ? 4 : 0) - Math.abs(wrap(cap - a)) * 0.9 - Math.abs(i) * 0.02;
      if (sc > bs) { bs = sc; best = a; }
    }
    if (Math.abs(wrap(cap - best)) < 0.6 && devant(st, b, b.x, b.z, cap, L.vue, true) > Math.min(L.vue, 2.5) - 0.1) best = cap;
    return { t: 'mv', x: r2(Math.sin(best)), z: r2(Math.cos(best)) };
  }

  global.MotosCore = { PISTES: PISTES, BONUS: BONUS, PAS: PAS, ARME: ARME, SPD: SPD, H_TR: H_TR, H_G: H_G, RUN_S: RUN_S, FINAL_S: FINAL_S, PRES_S: PRES_S, MORT_S: MORT_S, SAUT_CD: SAUT_CD, wrap: wrap, decode: decode, encode: encode, devant: devant, prendre: prendre, rangs: rangs,
    hostInit: hostInit, hostInput: hostInput, hostTick: hostTick, hostLeave: hostLeave, hostConn: hostConn, snapshot: snapshot, bot: bot };
})(typeof window !== 'undefined' ? window : globalThis);
