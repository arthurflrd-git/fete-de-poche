/* Grand Thune City — tout le son du jeu, synthétisé en direct (WebAudio), sans aucun fichier. Désactivable.
 * Musiques, jingles, stations et animateurs sont des créations originales pour ce jeu.
 *
 * Principe : chaque son court (note, tambour, choc…) est calculé une fois en JavaScript puis rejoué comme un échantillon.
 * Un son = une source + un gain : très peu de nœuds actifs, même sur téléphone.
 *
 * Interface : play(nom, {vol, pan, loin, type}) · loops(étoiles, vitesse, enVoiture, {type, skid, boost, freine, nuit, pluie, x, y, port…})
 *   stopLoops · unlock · setOn/isOn · STATIONS, radioNext, radioSet, radioInfo · thunder
 *   loops accepte aussi st, usine, td, cap (voir 8 bis) · evenement(e, st) avant de jouer le son d'un événement · play : r = vitesse de lecture
 *   setVolume('maitre'|'musique'|'effets'|'ambiance', 0-1) · getVolume · duck(actif) · titre(actif) · pas(sol, course) */
var BetonAudio = (function () {
  'use strict';
  var PI2 = Math.PI * 2, SR = 32000;

  /* ================= 1. synthèse hors ligne (tableaux de nombres, sans WebAudio) ================= */
  var graine = 4242;
  function al() { graine = graine * 16807 % 2147483647; return graine / 1073741823.5 - 1; }      // -1..1
  function al1() { return (al() + 1) / 2; }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function vide(s, sr) { return new Float32Array(Math.ceil(s * (sr || SR))); }
  function norme(d, p) { var m = 0, i; for (i = 0; i < d.length; i++) { var a = Math.abs(d[i]); if (a > m) m = a; } if (m > 0) { m = (p || 0.9) / m; for (i = 0; i < d.length; i++) d[i] *= m; } return d; }
  function fondu(d, s, sr) { var n = Math.min(d.length, Math.floor(s * (sr || SR))); for (var i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; return d; }
  function sature(d, k) { for (var i = 0; i < d.length; i++) { var x = d[i] * k; d[i] = x / (1 + Math.abs(x)); } return d; }
  /* Filtre à variables d'état ; f : fréquence fixe ou fonction de 0..1. boucle : premier passage à vide pour un raccord propre. */
  function filtre(d, type, f, q, sr, boucle) {
    var n = d.length, k = 1 / (q || 0.7), dyn = typeof f === 'function', s1 = 0, s2 = 0, g = 0, a = 0, i, h, b, l, pass;
    sr = sr || SR;
    for (pass = boucle ? 0 : 1; pass < 2; pass++) {
      for (i = 0; i < n; i++) {
        if (i === 0 || dyn && (i & 31) === 0) { g = Math.tan(Math.PI * borne((dyn ? f(i / n) : f) / sr, 0.0002, 0.45)); a = 1 / (1 + g * (g + k)); }
        h = (d[i] - (k + g) * s1 - s2) * a; b = g * h + s1; s1 = g * h + b; l = g * b + s2; s2 = g * b + l;
        if (pass) d[i] = type === 'lp' ? l : type === 'hp' ? h : b * k;
      }
    }
    return d;
  }
  /* Tables d'onde : une période de 1024 points par timbre et par nombre d'harmoniques. */
  var TB = {}, PAL = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 44];
  var TIMBRES = {
    scie: function (k) { return 1 / k; }, doux: function (k) { return Math.pow(k, -2.3); }, mi: function (k) { return Math.pow(k, -1.5); },
    carre: function (k) { return k % 2 ? 1 / k : 0; }, creux: function (k) { return k % 2 ? Math.pow(k, -1.7) : 0.05 / k; },
    sinus: function (k) { return k === 1 ? 1 : 0; }, orgue: function (k) { return [0, 1, 0.75, 0.55, 0.35, 0, 0.22, 0, 0.2][k] || 0; },
    basseo: function (k) { return [0, 1, 0.5, 0.42, 0.16, 0.1, 0.05][k] || 0; }, flute: function (k) { return [0, 1, 0.32, 0.12, 0.05, 0.02][k] || 0; },
    anche: function (k) { return (k % 2 ? 1 : 0.55) * Math.pow(k, -0.95) * (k > 14 ? 0.4 : 1); }
  };
  function table(nom, f, sr) {
    var m = sr * 0.42 / f, nh = 1, i, k; for (i = 0; i < PAL.length; i++) if (PAL[i] <= m) nh = PAL[i];
    var fo = nom === 'sourdine', cle = nom + nh + (fo ? ':' + Math.round(Math.log(f) * 4) : '');
    if (TB[cle]) return TB[cle];
    var t = new Float32Array(1025), A = TIMBRES[nom];
    for (k = 1; k <= nh; k++) {
      var a = fo ? 0.25 / k + Math.exp(-Math.pow((k * f - 1450) / 800, 2)) * 0.6 : A(k); if (!a) continue;
      for (i = 0; i < 1024; i++) t[i] += a * Math.sin(PI2 * k * i / 1024);
    }
    t[1024] = t[0]; norme(t, 1); return (TB[cle] = t);
  }
  /* Note par table d'onde : A = timbre brillant, B = timbre sourd, mix(t) = part de A, hz = désaccords en Hz, vib = [Hz, profondeur]. */
  function onde(f, dur, A, B, mix, env, hz, vib, sr) {
    sr = sr || SR; hz = hz || [0];
    var n = Math.ceil(dur * sr), d = new Float32Array(n), ta = table(A, f, sr), tb = table(B || A, f, sr), v, i, j;
    for (v = 0; v < hz.length; v++) {
      var ph = hz.length > 1 ? al1() * 1024 : 0, inc = (f + hz[v]) * 1024 / sr, e0 = env(0), m = 1, vb = 1;
      for (i = 0; i < n; i += 32) {
        var t = i / sr, e1 = env(t + 32 / sr), fin = Math.min(n, i + 32), de = (e1 - e0) / 32; m = mix ? mix(t) : 1;
        if (vib) vb = 1 + vib[1] * Math.min(1, t / 0.3) * Math.sin(PI2 * vib[0] * t);
        for (j = i; j < fin; j++) {
          var p = ph | 0, r = ph - p, a = ta[p] + (ta[p + 1] - ta[p]) * r, b = tb[p] + (tb[p + 1] - tb[p]) * r;
          d[j] += (b + (a - b) * m) * e0; e0 += de; ph += inc * vb; if (ph >= 1024) ph -= 1024;
        }
        e0 = e1;
      }
    }
    return d;
  }
  /* Partiels qui s'éteignent : cloches, claviers, tôle. L = [[rapport, amplitude, amortissement], …] */
  function partiels(d, t0, f, L, amp, sr) {
    sr = sr || SR; var i0 = Math.floor(t0 * sr), n = d.length;
    for (var p = 0; p < L.length; p++) {
      var w = PI2 * f * L[p][0] / sr; if (w > 2.8) continue;
      var k = Math.exp(-L[p][2] / sr), c = Math.cos(w) * k, s = Math.sin(w) * k, x = 0, y = L[p][1] * amp, fin = Math.min(n, i0 + Math.ceil(7 / L[p][2] * sr)), at = Math.floor(0.0015 * sr);
      for (var i = i0; i < fin; i++) { var nx = x * c + y * s; y = y * c - x * s; x = nx; d[i] += i - i0 < at ? x * (i - i0) / at : x; }
    }
    return d;
  }
  /* Corde pincée. a = douceur (0-0,9), g = tenue. */
  function corde(f, dur, a, tenue, exc, sr) {
    sr = sr || SR; var n = Math.ceil(dur * sr), d = new Float32Array(n), N = sr / f - a / (1 - a), n0 = Math.floor(N), r = N - n0, lp = 0, g = Math.pow(0.001, 1 / (f * tenue)), e = 0, i;
    for (i = 0; i < n; i++) {
      var x = 0; if (i < N) { e += (al() - e) * exc; x = e; }
      if (i > n0) { var v = d[i - n0] * (1 - r) + d[i - n0 - 1] * r; lp += (v - lp) * (1 - a); x += lp * g; }
      d[i] = x;
    }
    return filtre(d, 'hp', 30, 0.7, sr);
  }
  /* Ajoute un son glissé (f0 → f1). forme : s sinus, c carré doux, d scie. */
  function ton(d, t0, dur, f0, f1, amp, forme, decl, sr) {
    sr = sr || SR; var i0 = Math.floor(t0 * sr), n = Math.min(d.length - i0, Math.floor(dur * sr)), ph = 0, f = f0, kf = Math.pow(f1 / f0, 1 / n), e = 1, ke = Math.exp(-(decl == null ? 5 : decl) / n), at = 0.002 * sr, re = Math.min(n * 0.3, 0.01 * sr);
    for (var i = 0; i < n; i++) {
      ph += f / sr; if (ph > 1) ph -= 1; f *= kf; e *= ke;
      var x = Math.sin(PI2 * ph); if (forme === 'c') x = x * 2.6 / (1 + 1.6 * Math.abs(x)) * 0.8; else if (forme === 'd') x = (x + Math.sin(PI2 * 2 * ph) / 2 + Math.sin(PI2 * 3 * ph) / 3 + Math.sin(PI2 * 4 * ph) / 4) * 0.6;
      d[i0 + i] += x * e * amp * (i < at ? i / at : 1) * (n - i < re ? (n - i) / re : 1);
    }
    return d;
  }
  /* Ajoute un souffle filtré qui glisse de f0 à f1. att : durée de montée. */
  function souffle(d, t0, dur, amp, type, f0, f1, q, decl, att, sr) {
    sr = sr || SR; var i0 = Math.floor(t0 * sr), n = Math.min(d.length - i0, Math.floor(dur * sr)); if (n < 8) return d;
    var b = new Float32Array(n), i, e = 1, ke = Math.exp(-(decl == null ? 5 : decl) / n), at = Math.max(8, (att || 0.001) * sr), re = Math.min(n * 0.3, 0.02 * sr);
    for (i = 0; i < n; i++) b[i] = al();
    filtre(b, type, f1 === f0 ? f0 : function (u) { return f0 * Math.pow(f1 / f0, u); }, q, sr);
    for (i = 0; i < n; i++) { if (i > at) e *= ke; d[i0 + i] += b[i] * e * amp * (i < at ? i / at : 1) * (n - i < re ? (n - i) / re : 1); }
    return d;
  }
  /* Boucle de souffle sans raccord audible : le début est fondu avec la fin. */
  function boucle(dur, sr, fab) {
    var n = Math.floor(dur * sr), m = Math.floor(0.12 * sr), b = fab(new Float32Array(n + m)), d = new Float32Array(n), i, r;
    for (i = 0; i < n; i++) { if (i < m) { r = i / m; d[i] = b[i] * Math.sqrt(r) + b[n + i] * Math.sqrt(1 - r); } else d[i] = b[i]; }
    return d;
  }

  /* ================= 2. instruments ================= */
  function dec(k) { return function (t) { return Math.min(1, t / 0.003) * Math.exp(-k * t); }; }
  function mont(a) { return function (t) { return Math.min(1, t / a); }; }
  function net(k, m) { return function (t) { return (m || 0) + (1 - (m || 0)) * Math.exp(-k * t); }; }
  function tenu(f, A, B, mix, att, hz, vib) { f = Math.max(20, Math.round(f)); return { d: onde(f, 1.3, A, B, mix && function (t) { return mix(Math.min(t, 0.3)); }, mont(att), hz, vib), f: f, l: [0.3, 1.3] }; }      // note tenue : boucle d'une seconde, fréquences entières
  /* v volume, b bus (g c d p : gauche, centre, droite, pompe), r écho (0-1-2), re relâchement, g(f) fabrique. */
  var INST = {
    bs: { v: 0.23, b: 'c', re: 0.05, g: function (f) { return onde(f, 1.3, 'scie', 'doux', net(9, 0.25), dec(1.1), [0, 0.7]); } },
    bf: { v: 0.42, b: 'c', re: 0.05, g: function (f) { var d = corde(f, 1.3, 0.45, 2.2, 0.55); souffle(d, 0, 0.02, 0.25, 'bp', 1800, 1800, 1, 4); return d; } },
    bc: { v: 0.5, b: 'c', re: 0.08, g: function (f) { var d = corde(f, 1.2, 0.72, 1.5, 0.3); ton(d, 0, 0.09, f * 1.5, f, 0.25, 's', 4); return d; } },
    b8: { v: 0.29, b: 'c', re: 0.08, g: function (f) { var d = onde(f, 1.7, 'sinus', 'sinus', null, dec(1.5), [0]); ton(d, 0, 0.05, f * 4, f, 0.4, 's', 5); return sature(d, 1.8); } },
    bh: { v: 0.4, b: 'p', re: 0.04, g: function (f) { return onde(f, 0.9, 'basseo', 'sinus', net(6, 0.25), dec(2.4), [0]); } },
    np: { v: 0.075, b: 'p', r: 1, re: 0.2, s: 1, g: function (f) { return tenu(f, 'mi', 'doux', net(1.2, 0.5), 0.22, [0, 1, -1], null); } },
    na: { v: 0.1, b: 'p', r: 2, re: 0.36, s: 1, g: function (f) { return tenu(f, 'doux', 'sinus', null, 0.29, [0, 1, -1], null); } },
    ep: { v: 0.15, b: 'g', r: 1, re: 0.12, g: function (f) {
      var n = Math.ceil(1.9 * SR), d = new Float32Array(n), w = PI2 * f / SR, i, e = 1, ke = Math.exp(-1.5 / SR), m = 1.3, km = Math.exp(-3.5 / SR), c = 0.35, kc = Math.exp(-16 / SR);
      for (i = 0; i < n; i++) { e *= ke; m *= km; c *= kc; d[i] = Math.sin(w * i + (0.25 + m) * Math.sin(w * i) + c * Math.sin(w * i * 13)) * e * Math.min(1, i / 60); }
      return d; } },
    pn: { v: 0.2, b: 'd', r: 1, re: 0.09, g: function (f) { var L = [], k; for (k = 1; k < 13; k++) L.push([k * Math.sqrt(1 + 0.0004 * k * k), Math.pow(k, -1.15) * (k === 7 ? 0.3 : 1), 1.6 + k * 0.9 + f / 400]); var d = partiels(vide(1.5), 0, f, L, 0.5); return souffle(d, 0, 0.03, 0.06, 'bp', 900, 900, 1, 5); } },
    og: { v: 0.085, b: 'd', r: 1, re: 0.05, s: 1, g: function (f) { return tenu(f, 'orgue', 'orgue', null, 0.006, [0, 1], [6, 0.003]); } },
    gt: { v: 0.2, b: 'g', re: 0.03, g: function (f) { var d = corde(f, 0.5, 0.12, 0.9, 0.95); return filtre(d, 'bp', function (u) { return 700 + 1900 * Math.exp(-u * 5) * (1 - Math.exp(-u * 40)); }, 1.1); } },
    gn: { v: 0.24, b: 'g', r: 1, re: 0.06, g: function (f) { return corde(f, 1.4, 0.4, 1.8, 0.5); } },
    cu: { v: 0.125, b: 'c', r: 1, re: 0.07, s: 1, g: function (f) { return tenu(f, 'scie', 'doux', function (t) { return 0.15 + 0.65 * Math.min(1, t / 0.05) * (0.7 + 0.3 * Math.exp(-6 * t)); }, 0.018, [0, 1, 2], [5, 0.0025]); } },
    pl: { v: 0.17, b: 'd', r: 2, re: 0.08, g: function (f) { return onde(f, 0.8, 'scie', 'doux', net(16), dec(4.5), [0, 1.2]); } },
    ar: { v: 0.12, b: 'g', r: 1, re: 0.05, g: function (f) { return onde(f, 0.5, 'carre', 'creux', net(12, 0.1), dec(7), [0]); } },
    ls: { v: 0.1, b: 'c', r: 2, re: 0.12, s: 1, g: function (f) { return tenu(f, 'mi', 'doux', net(3, 0.55), 0.012, [0, 2], [5, 0.005]); } },
    fl: { v: 0.125, b: 'c', r: 2, re: 0.08, s: 1, g: function (f) {
      var o = tenu(f, 'flute', 'sinus', net(4, 0.6), 0.05, [0], [5, 0.006]), b = boucle(1, SR, function (x) { for (var i = 0; i < x.length; i++) x[i] = al(); return filtre(x, 'bp', Math.min(6000, f * 2.2), 1.2); });
      for (var i = 0; i < o.d.length; i++) o.d[i] += b[i % SR] * (0.07 + 0.25 * Math.exp(-i / 1200)) * Math.min(1, i / 300); return o; } },
    tp: { v: 0.15, b: 'c', r: 1, re: 0.07, s: 1, g: function (f) { return tenu(f, 'sourdine', 'mi', null, 0.025, [0], [5, 0.006]); } },
    ac: { v: 0.105, b: 'c', r: 1, re: 0.06, s: 1, g: function (f) { return tenu(f, 'anche', 'mi', net(2, 0.6), 0.02, [0, 3, -2], null); } },
    vb: { v: 0.24, b: 'd', r: 1, re: 0.25, g: function (f) { var d = partiels(vide(2), 0, f, [[1, 0.8, 1.7], [3.98, 0.22, 4.5], [10.1, 0.07, 14]], 1); for (var i = 0; i < d.length; i++) d[i] *= 0.8 + 0.2 * Math.sin(PI2 * 5.2 * i / SR); return d; } },
    mr: { v: 0.32, b: 'd', r: 1, re: 0.1, g: function (f) { var d = partiels(vide(0.7), 0, f, [[1, 0.9, 7], [3.93, 0.3, 17], [9.2, 0.1, 40]], 1); return souffle(d, 0, 0.012, 0.12, 'bp', 1500, 1500, 1, 4); } },
    clo: { v: 0.16, b: 'g', r: 2, re: 0.2, g: function (f) { return partiels(vide(1.2), 0, f, [[1, 0.8, 3.2], [2.01, 0.3, 4.5], [2.76, 0.28, 6], [5.4, 0.12, 11]], 1); } },
    /* L'animateur : un marmonnement sans paroles, par formants. */
    vx: { v: 0.3, b: 'c', r: 1, re: 0.1, g: function (f) {
      var V = [[700, 1150], [420, 1900], [330, 2200], [480, 900], [350, 750], [600, 1500]], n = Math.ceil(2.4 * SR), s = new Float32Array(n), ta = table('scie', f, SR), ph = 0, i, k = 0, t = 0, syl = [];
      while (t < 2.2) { var du = 0.11 + 0.1 * al1(); syl.push([t, du, V[Math.floor(al1() * 5.99)], 0.85 + 0.4 * al1() - t * 0.08]); t += du + (al1() < 0.18 ? 0.14 : 0.02); }
      var F1 = new Float32Array(Math.ceil(n / 32) + 1), F2 = new Float32Array(F1.length), c1 = 600, c2 = 1300, hau = 1;
      for (i = 0; i < n; i++) {
        t = i / SR; while (k < syl.length - 1 && t > syl[k + 1][0]) k++;
        var y = syl[k], u = (t - y[0]) / y[1], e = u >= 0 && u < 1 ? Math.min(1, u * 7, (1 - u) * 5) : 0;
        if ((i & 31) === 0) { c1 += (y[2][0] - c1) * 0.06; c2 += (y[2][1] - c2) * 0.06; hau += (y[3] - hau) * 0.03; F1[i >> 5] = c1; F2[i >> 5] = c2; }
        ph += f * hau * (1 + 0.012 * Math.sin(t * 31)) * 1024 / SR; if (ph >= 1024) ph -= 1024; s[i] = (ta[ph | 0] + al() * 0.05) * e;
      }
      var a = filtre(new Float32Array(s), 'bp', function (x) { return F1[Math.floor(x * n) >> 5]; }, 6), b = filtre(s, 'bp', function (x) { return F2[Math.floor(x * n) >> 5]; }, 9);
      for (i = 0; i < n; i++) a[i] += b[i] * 0.7; return a; } }
  };
  /* Percussions : une seule hauteur. */
  function metal(d, dur, amp, decl, base) { return partiels(d, 0, base, [[1, 0.5, decl], [1.342, 0.5, decl * 1.1], [1.232, 0.5, decl], [1.617, 0.5, decl * 1.2], [1.955, 0.4, decl * 0.9], [2.63, 0.4, decl * 1.3], [3.41, 0.3, decl]], amp); }
  var PERC = {
    gc: { v: 0.44, b: 'c', g: function () { var d = vide(0.32); ton(d, 0, 0.3, 160, 47, 1, 's', 4.5); ton(d, 0, 0.03, 900, 200, 0.25, 's', 5); return sature(d, 1.5); } },
    gm: { v: 0.36, b: 'c', g: function () { var d = vide(0.36); ton(d, 0, 0.34, 210, 50, 1, 's', 4); souffle(d, 0, 0.012, 0.35, 'hp', 2500, 2500, 0.7, 4); return sature(d, 2); } },
    g8: { v: 0.36, b: 'c', g: function () { var d = vide(0.6); ton(d, 0, 0.58, 130, 41, 1, 's', 4.5); return sature(d, 1.7); } },
    ga: { v: 0.55, b: 'c', g: function () { var d = vide(0.24); ton(d, 0, 0.22, 120, 55, 1, 's', 5); souffle(d, 0, 0.02, 0.3, 'bp', 2200, 1500, 1, 4); return d; } },
    ca: { v: 0.34, b: 'c', r: 1, g: function () { var d = vide(0.26); ton(d, 0, 0.12, 230, 175, 0.6, 's', 5); souffle(d, 0, 0.24, 0.9, 'bp', 3200, 2300, 0.6, 6); return d; } },
    cg: { v: 0.33, b: 'c', r: 1, g: function () { var d = vide(0.34); ton(d, 0, 0.14, 210, 150, 0.7, 's', 5); souffle(d, 0, 0.24, 0.8, 'bp', 2600, 1700, 0.5, 1.6); souffle(d, 0, 0.32, 0.3, 'hp', 3000, 3000, 0.7, 5); return d; } },
    cl: { v: 0.38, b: 'c', r: 1, g: function () { var d = vide(0.26), i; for (i = 0; i < 3; i++) souffle(d, i * 0.011, 0.02, 0.8, 'bp', 1500, 1400, 1.4, 4); souffle(d, 0.033, 0.2, 1, 'bp', 1450, 1200, 1.2, 6); return d; } },
    ri: { v: 0.3, b: 'g', r: 1, g: function () { return partiels(vide(0.09), 0, 1, [[1720, 0.7, 60], [820, 0.6, 70], [2900, 0.2, 90]], 1); } },
    ba: { v: 0.16, b: 'g', g: function () { return souffle(vide(0.3), 0, 0.28, 1, 'bp', 2600, 5000, 0.5, 3, 0.07); } },
    hh: { v: 0.23, b: 'd', g: function () { var d = metal(vide(0.07), 0.07, 0.12, 70, 3300); return souffle(d, 0, 0.05, 1, 'hp', 7000, 7500, 0.8, 5); } },
    ho: { v: 0.2, b: 'd', g: function () { var d = metal(vide(0.3), 0.3, 0.16, 14, 3300); return souffle(d, 0, 0.28, 0.9, 'hp', 6500, 7000, 0.8, 4); } },
    rd: { v: 0.19, b: 'd', g: function () { var d = metal(vide(0.9), 0.9, 0.3, 5, 2750); souffle(d, 0, 0.5, 0.25, 'hp', 7000, 7000, 0.7, 5); return partiels(d, 0, 5200, [[1, 0.35, 45]], 1); } },
    cr: { v: 0.23, b: 'g', r: 1, g: function () { var d = metal(vide(1.7), 1.7, 0.2, 3, 2300); return souffle(d, 0, 1.65, 1, 'hp', 4500, 3500, 0.6, 5.5); } },
    to: { v: 0.4, b: 'g', r: 1, g: function () { var d = vide(0.35); ton(d, 0, 0.33, 175, 88, 1, 's', 4.5); return souffle(d, 0, 0.04, 0.2, 'bp', 1200, 900, 1, 5); } },
    kg: { v: 0.32, b: 'g', r: 1, g: function () { var d = partiels(vide(0.3), 0, 330, [[1, 0.9, 16], [1.5, 0.3, 28], [2.3, 0.2, 40]], 1); return souffle(d, 0, 0.014, 0.35, 'bp', 1800, 1800, 1, 4); } },
    kh: { v: 0.28, b: 'd', r: 1, g: function () { var d = partiels(vide(0.22), 0, 495, [[1, 0.9, 22], [1.52, 0.3, 36], [2.4, 0.25, 50]], 1); return souffle(d, 0, 0.012, 0.5, 'bp', 2400, 2400, 1, 4); } },
    cb: { v: 0.14, b: 'g', g: function () { return filtre(partiels(vide(0.25), 0, 1, [[587, 0.8, 18], [845, 0.7, 20], [1761, 0.3, 26], [2535, 0.25, 30]], 1), 'hp', 500, 0.7); } },
    ss: { v: 0.2, b: 'g', g: function () { return souffle(vide(0.1), 0, 0.09, 1, 'bp', 6500, 7500, 1, 3.5, 0.025); } },
    ve: { v: 0.2, b: 'd', r: 1, g: function () { return partiels(vide(0.12), 0, 1, [[2480, 0.8, 42], [3720, 0.25, 60]], 1); } },
    gu: { v: 0.1, b: 'd', g: function () { var d = vide(0.26), i; for (i = 0; i < 13; i++) souffle(d, i * 0.018, 0.014, 0.5 + i * 0.04, 'bp', 3400, 3800, 2.5, 3); return d; } },
    ti: { v: 0.28, b: 'd', r: 1, g: function () { var d = partiels(vide(0.35), 0, 410, [[1, 0.8, 13], [1.59, 0.5, 17], [2.3, 0.35, 21], [3.6, 0.2, 30]], 1); return souffle(d, 0, 0.05, 0.25, 'hp', 3500, 3500, 0.8, 5); } },
    mt: { v: 0.16, b: 'c', r: 1, g: function () { return souffle(vide(1.9), 0, 1.85, 1, 'bp', 500, 7500, 1.2, -1.2, 1.4); } },
    ch: { v: 0.2, b: 'c', r: 2, g: function () { var d = vide(1.4); ton(d, 0, 1.1, 95, 34, 0.9, 's', 4); return souffle(d, 0, 1.3, 0.35, 'lp', 2600, 250, 0.7, 5); } },
    vn: { v: 0.035, b: 'c', g: function () { var d = vide(1.6), i; souffle(d, 0, 1.6, 0.16, 'hp', 2500, 2500, 0.7, 0, 0.2); for (i = 0; i < 16; i++) souffle(d, al1() * 1.55, 0.004, 0.3 + al1(), 'bp', 2500, 2500, 1, 3); return d; } },
    co: { v: 0.3, b: 'c', g: function () { var d = vide(0.4); ton(d, 0, 0.2, 75, 42, 1, 's', 5); ton(d, 0.17, 0.2, 62, 38, 0.7, 's', 5); return d; } }
  };

  /* ================= 3. partitions (compositions originales) =================
   * ac  : accords par partie, une mesure entre « | », deux accords par mesure avec une virgule.
   * mel : mélodies « note.durée » en doubles croches, « - » = silence ; une mesure entre « | ».
   * pistes : p percussion (x normal, X fort, o doux) · b basse (r fondamentale, 3, 5, 7, o octave, a approche, - tient)
   *          c accords (x, o, - tient) · a arpège (n° de note de l'accord) · m mélodie (décalage d'octave) · h deuxième voix · w basse marchante.
   * forme : « partie lettre mesures pistes… » */
  var MORCEAUX = {
    /* --- le trio du parc (concert de rue, joué dans l'espace) --- */
    parc: { g: 1, t: 'Parking en la mineur', a: 'Le Trio du Banc Public', bpm: 92, fi: 'kg', s16: 0.56,
      ac: { A: 'Am7|Dm7|G|CM7|FM7|Dm7|Em7|Am7', B: 'FM7|G|Em7|Am7|Dm7|G|CM7|Em7' },
      mel: { A: 'E5.4 C5.2 A4.4 B4.2 C5.4|D5.6 C5.2 A4.8|B4.4 D5.2 G5.6 F5.2 D5.2|E5.12 -.4|A5.4 G5.2 E5.4 C5.2 E5.4|F5.6 E5.2 D5.8|E5.3 D5.3 B4.2 G4.8|A4.12 -.4', B: 'C6.6 A5.2 F5.8|B5.6 A5.2 G5.8|G5.3 A5.3 G5.2 E5.8|E5.4 D5.2 C5.2 A4.8|F5.4 A5.2 D5.6 F5.4|G5.4 F5.2 D5.6 B4.4|C5.4 E5.4 G5.8|E5.6 D5.2 B4.8' },
      pistes: { g: { i: 'gn', c: 'x..o..x..o..x.o.', o: 60, v: 0.5 }, b: { i: 'bc', b: 'r-----5---r---o-', o: 33, v: 0.8 }, m: { i: 'gn', m: 0, v: 1.25 }, a: { i: 'gn', a: '0...2...1...3...', o: 69, v: 0.5 }, k: { i: 'to', p: 'X.....o...x.....', v: 0.7 }, s: { i: 'kg', p: '...o..x..o..x..o', v: 0.8 }, z: { i: 'ss', p: 'o.x.o.x.o.x.o.x.', v: 0.8 } },
      forme: ['intro A 4 g', 'couplet A 8 k g b m', 'refrain B 8 k s g b m z', 'couplet A 8 k s g b m a', 'refrain B 8 k s g b m z', 'fin A 4 k g b'] },

    /* --- Thune FM : synthwave --- */
    mauve: { g: 0.94, t: 'Autoroute Mauve', a: 'Les Néons Timides', bpm: 104, cr: 'cr', fi: 'to',
      ac: { A: 'Em9|Em9|CM7|CM7|Am7|Am7|Bm7|D', B: 'CM7|D|Em|G|CM7|D|Bm7|Em', P: 'Am7|Bm7|CM7|D' },
      mel: { A: 'B4.3 B4.3 G4.2 F#4.8|E4.3 F#4.3 G4.2 B4.8|G4.3 G4.3 B4.2 E4.8|D5.4 B4.4 G4.8|C5.6 B4.2 A4.8|E5.3 D5.3 C5.2 A4.8|D5.6 B4.2 F#4.8|A4.3 F#4.3 E4.2 D4.8',
        B: 'G5.6 F#5.2 E5.4 G5.4|F#5.6 E5.2 D5.8|E5.3 F#5.3 G5.2 B5.8|B5.4 A5.4 D5.8|G5.6 F#5.2 E5.4 C5.4|F#5.3 E5.3 D5.2 A5.8|F#5.6 E5.2 D5.4 B4.4|E5.12 -.4', P: 'C5.8 E5.8|D5.8 F#5.8|E5.8 G5.8|F#5.12 A5.4' },
      pistes: { k: { i: 'gc', p: 'X...x...X...x...' }, s: { i: 'cg', p: '....X.......X...' }, h: { i: 'hh', p: 'o.x.o.x.o.x.o.xo' }, o: { i: 'ho', p: '..x...x...x...x.' }, b: { i: 'bs', b: 'r.r.r.r.r.r.o.r.', o: 28 }, n: { i: 'np', c: 'x---------------', o: 62 },
        r: { i: 'ar', a: '0.1.2.3.4.3.2.1.', o: 64 }, r2: { i: 'ar', a: '0121343210213431', o: 66, v: 0.8 }, m: { i: 'ls', m: 0, v: 1.25 }, d: { i: 'ls', h: 1, v: 0.6 }, p: { i: 'pl', c: 'x..x..x.....x...', o: 66, v: 0.6 } },
      forme: ['intro A 4 n r', 'couplet A 8 k h b n r m', 'refrain B 8 k s h o b n r2 m d', 'couplet A 8 k s h b n r m p', 'pont P 8 n r m', 'refrain B 8 k s h o b n r2 m d p', 'fin A 4 k h b n r'] },
    rocade: { g: 0.93, t: 'Minuit sur la Rocade', a: 'Kevlar & Velours', bpm: 88, cr: 'cr', fi: 'to',
      ac: { A: 'Cm9|AbM7|Fm7|Gm7|Cm9|AbM7|Fm7|Gm7', B: 'AbM7|Bb|Cm7|Eb|AbM7|Bb|Gm7|Cm', P: 'Fm7|AbM7|Fm7|G7' },
      mel: { A: '-.2 G4.2 C5.3 D5.3 Eb5.6|C5.4 Bb4.2 G4.2 Eb4.8|-.2 Ab4.2 C5.3 D5.3 Eb5.6|D5.6 Bb4.2 G4.8|-.2 G4.2 C5.3 D5.3 G5.6|G5.4 Eb5.4 C5.8|Eb5.3 D5.3 C5.2 Ab4.8|Bb4.6 C5.2 D5.8',
        B: 'Eb5.4 C5.2 Eb5.2 G5.8|F5.4 D5.2 F5.2 Bb5.8|G5.6 F5.2 Eb5.4 C5.4|Bb4.4 Eb5.4 G5.8|Eb5.4 C5.2 Eb5.2 Ab5.8|Bb5.3 F5.3 D5.2 F5.8|D5.6 Eb5.2 F5.4 D5.4|C5.12 -.4', P: 'Ab4.8 C5.8|Eb5.12 C5.4|C5.8 Eb5.8|D5.8 B4.8' },
      pistes: { k: { i: 'gc', p: 'X.....x...x.....' }, s: { i: 'cg', p: '........X.......' }, h: { i: 'hh', p: 'x.o.x.o.x.o.x.oo' }, b: { i: 'bs', b: 'r--r--r-r--r--5-', o: 27 }, b2: { i: 'bs', b: 'r.rrr.rrr.rro.r5', o: 27, v: 0.9 }, n: { i: 'np', c: 'x---------------', o: 61, v: 1.1 },
        r: { i: 'pl', a: '0..2..4..3..1...', o: 65, v: 0.7 }, r2: { i: 'ar', a: '0.2.4.2.1.3.4.3.', o: 65 }, m: { i: 'ls', m: 0, v: 1.25 }, d: { i: 'fl', m: 1, v: 0.45 }, d2: { i: 'ls', h: 1, v: 0.5 } },
      forme: ['intro A 4 n r', 'couplet A 8 k s h b n r m', 'refrain B 8 k s h b2 n r2 m d2', 'couplet A 8 k s h b n r2 m d', 'pont P 4 n r m', 'refrain B 8 k s h b2 n r2 m d2 d', 'fin A 4 k h b n r'] },

    /* --- Groove & Gravier : funk --- */
    semelles: { g: 0.98, t: 'Semelles Compensées', a: 'L’Orchestre du Rond-Point', bpm: 106, cr: 'cr', fi: 'ca', s16: 0.54,
      ac: { A: 'Em7|A9|Em7|A9|Em7|A9|Em7|A9', B: 'CM7|Bm7|Am7|B7|CM7|Bm7|Am7|B7', P: 'Am7|D9|GM7|B7' },
      mel: { A: 'E5.1 -.1 G5.2 -.2 E5.1 D5.1 -.8|-.4 C#5.2 E5.2 B4.2 A4.2 -.4|E5.1 -.1 G5.2 -.2 A5.1 G5.1 E5.4 -.4|-.4 G5.2 E5.2 C#5.4 -.4|E5.1 -.1 G5.2 -.2 E5.1 D5.1 -.8|-.4 C#5.2 E5.2 B4.2 A4.2 -.4|B5.2 A5.1 G5.1 E5.2 G5.2 D5.4 -.4|E5.2 C#5.2 B4.2 A4.2 C#5.4 -.4',
        B: 'G5.3 E5.3 G5.2 B5.4 G5.4|A5.3 F#5.3 D5.2 F#5.8|E5.3 C5.3 E5.2 G5.4 E5.4|D#5.3 F#5.3 A5.2 B5.8|G5.3 E5.3 G5.2 B5.4 G5.4|A5.3 F#5.3 A5.2 D6.4 B5.4|C6.3 B5.3 A5.2 G5.4 E5.4|F#5.2 -.2 F#5.2 -.2 B5.4 -.4', P: 'E5.2 G5.2 A5.4 -.2 G5.2 E5.4|F#5.2 A5.2 C6.4 -.2 A5.2 F#5.4|D5.2 F#5.2 B5.4 -.2 A5.2 G5.4|D#5.4 F#5.4 A5.4 B5.4' },
      pistes: { k: { i: 'ga', p: 'X..x......x..x..' }, s: { i: 'ca', p: '....X..o.o..X..o' }, h: { i: 'hh', p: 'x.xox.xox.xox.x.' }, o: { i: 'ho', p: '..............x.' }, b: { i: 'bf', b: 'r..o.r.7..5.7.o.', o: 28 }, b2: { i: 'bf', b: 'r.r..o..r.5.7.a.', o: 28 }, g: { i: 'gt', c: 'x.oxo.x.o.xo.xo.', o: 65 }, e: { i: 'ep', c: 'x-----.x-----...', o: 62 },
        m: { i: 'cu', m: 0, v: 1.15 }, d: { i: 'cu', h: 1, v: 0.7 }, f: { i: 'cu', c: '..........x.x-..', o: 64, v: 0.5 }, t: { i: 'cb', p: 'x...x...x...x...' }, c: { i: 'kh', p: '..x..xo...x..xo.' }, v: { i: 'og', c: 'x---------------', o: 64, v: 0.7 }, l: { i: 'ep', m: 0, v: 1.5 } },
      forme: ['intro A 4 k s h g', 'couplet A 8 k s h b g e m', 'refrain B 8 k s h o b2 g v m d t', 'couplet A 8 k s h b g e l c f', 'pont P 8 k h c b2 e m', 'refrain B 8 k s h o b2 g v m d t c', 'fin A 4 k s h b g f'] },
    gravier: { g: 1, t: 'Un Gravier dans la Chaussure', a: 'Gérard Quatre-Cordes', bpm: 96, cr: 'cr', fi: 'ca', s16: 0.57,
      ac: { A: 'Gm7|C9|Gm7|C9|EbM7|Dm7|Cm7|D7', B: 'EbM7|F|Gm7|BbM7|EbM7|F|D7|Gm7', P: 'Cm7|F9|BbM7|D7' },
      mel: { A: '-.2 D5.1 F5.1 G5.2 F5.2 D5.4 -.4|-.2 E5.2 D5.2 C5.2 Bb4.4 -.4|-.2 D5.1 F5.1 G5.2 Bb5.2 A5.2 G5.2 F5.4|E5.4 D5.2 C5.2 E5.4 -.4|G5.3 F5.3 D5.2 Eb5.4 G5.4|F5.3 D5.3 C5.2 A4.8|-.2 C5.2 D5.2 Eb5.2 G5.4 Eb5.4|F#5.2 -.2 F#5.2 A5.2 D5.4 -.4',
        B: 'Bb5.4 G5.2 Bb5.4 G5.2 F5.4|A5.4 F5.2 A5.4 C6.6|Bb5.4 A5.2 G5.2 D5.8|F5.4 D5.2 F5.2 A5.8|Bb5.4 G5.2 Bb5.4 G5.2 F5.4|A5.4 G5.2 F5.2 C5.8|F#5.3 A5.3 C6.2 A5.4 F#5.4|G5.4 -.2 D5.2 G5.4 -.4', P: 'Eb5.2 -.2 G5.2 -.2 Bb5.4 G5.4|A5.2 -.2 G5.2 -.2 Eb5.4 C5.4|D5.2 -.2 F5.2 -.2 A5.4 F5.4|F#5.8 A5.8' },
      pistes: { k: { i: 'ga', p: 'X.....x.x.x.....' }, s: { i: 'ca', p: '....X..o....X.o.' }, h: { i: 'hh', p: 'xoxoxoxoxoxoxoxo' }, b: { i: 'bf', b: 'r-..r.o7..r.5.7.', o: 31 }, b2: { i: 'bf', b: 'r-.r-.o.r-.5.7a.', o: 31 }, g: { i: 'gt', c: '..x...x...x...xo', o: 66 }, e: { i: 'ep', c: 'x--.x-----..x-..', o: 60 },
        m: { i: 'fl', m: 0 }, l: { i: 'og', m: 0, v: 2.4 }, d: { i: 'cu', h: 1, v: 0.6 }, q: { i: 'cu', m: 0, v: 1.15 }, v: { i: 'og', c: 'x-----.x-------.', o: 62, v: 0.7 }, c: { i: 'kg', p: 'x..o..x..o..x.o.' }, z: { i: 'ss', p: 'oxoxoxoxoxoxoxox' } },
      forme: ['intro A 4 k h b z', 'couplet A 8 k s h b g e m', 'refrain B 8 k s h b2 g v q d z', 'couplet A 8 k s h b g e l c', 'pont P 8 k c b2 e m z', 'refrain B 8 k s h b2 g v q d c z', 'fin A 4 k s h b g e'] },

    /* --- Parpaing Club : house --- */
    soussol: { g: 0.85, t: 'Sous-Sol Moins Deux', a: 'Duo Parpaing', bpm: 122, cr: 'cr', fi: 'cl', pompe: 1,
      ac: { A: 'Am9|Am9|FM9|FM9|Dm9|Dm9|Em7|Em7', B: 'FM7|G|Em7|Am7|FM7|G|Em7|Am7', P: 'Dm9|Em7|FM9|G' },
      mel: { A: '-.3 E5.3 D5.2 C5.4 -.4|-.3 A4.3 C5.2 B4.4 -.4|-.3 E5.3 C5.2 A4.4 -.4|-.3 G4.3 A4.2 C5.4 -.4|-.3 F5.3 E5.2 D5.4 -.4|-.3 A4.3 C5.2 E5.4 -.4|-.3 D5.3 B4.2 G4.4 -.4|-.3 B4.3 D5.2 E5.4 -.4',
        B: 'A5.3 G5.3 E5.2 C5.4 E5.4|D5.3 G5.3 B5.2 A5.4 G5.4|B5.3 G5.3 E5.2 D5.4 E5.4|C5.3 E5.3 G5.2 A5.8|A5.3 G5.3 E5.2 C5.4 E5.4|D5.3 G5.3 B5.2 D6.4 B5.4|B5.3 A5.3 G5.2 E5.4 D5.4|E5.12 -.4', P: 'F5.16|G5.16|A5.16|B5.16' },
      pistes: { k: { i: 'gm', p: 'X...X...X...X...' }, s: { i: 'cl', p: '....X.......X...' }, h: { i: 'hh', p: 'o.oxo.oxo.oxo.ox' }, o: { i: 'ho', p: '..x...x...x...x.' }, z: { i: 'ss', p: 'oxoxoxoxoxoxoxox' }, b: { i: 'bh', b: '..r.r..r..r.o.7.', o: 33 }, b2: { i: 'bh', b: 'r..r..r...r.o.5.', o: 33 }, n: { i: 'np', c: 'x---------------', o: 63, v: 1.1 },
        y: { i: 'pn', c: 'x..x..x....x..x.', o: 64 }, m: { i: 'pl', m: 0, v: 2 }, l: { i: 'vb', m: 0, v: 1.4 }, d: { i: 'pl', h: 1, v: 1 }, u: { i: 'mt', p: '................................................X...............' }, c: { i: 'kh', p: '...x..x....x.x..' }, na: { i: 'na', m: 0, v: 1.2 } },
      forme: ['intro A 8 k h z y', 'couplet A 8 k s h o b n m', 'refrain B 8 k s h o b2 n y m d', 'couplet A 8 k s h o b z c l y', 'pont P 4 n na z u', 'refrain B 16 k s h o b2 n y m d c', 'fin A 8 k h o b z'] },
    ascenseur: { g: 0.84, t: 'Ascenseur en Panne', a: 'Les Étages', bpm: 126, cr: 'cr', fi: 'cl', pompe: 1,
      ac: { A: 'Fm7|Fm7|Cm9|Cm7|DbM7|DbM7|Bbm7|C7', B: 'DbM7|Eb|Cm7|Fm7|DbM7|Eb|AbM7|C7', P: 'Bbm7|Cm7|DbM7|C7' },
      mel: { A: 'F5.2 -.1 F5.2 -.1 Eb5.2 C5.4 -.4|Ab4.2 -.1 C5.2 -.1 Bb4.2 Ab4.4 -.4|G4.2 -.1 C5.2 -.1 Eb5.2 D5.4 -.4|Eb5.2 -.1 C5.2 -.1 Bb4.2 G4.4 -.4|F5.2 -.1 F5.2 -.1 Ab5.2 F5.4 -.4|Eb5.2 -.1 C5.2 -.1 Db5.2 Ab4.4 -.4|Bb4.2 -.1 Db5.2 -.1 F5.2 Ab5.4 -.4|G5.2 -.1 E5.2 -.1 C5.2 Bb4.4 -.4',
        B: 'F5.4 Ab5.2 C6.6 Ab5.4|Bb5.4 G5.2 Eb5.6 G5.4|G5.4 Eb5.2 C5.6 Eb5.4|F5.4 Ab5.2 C6.8 -.2|F5.4 Ab5.2 C6.6 Db6.4|Bb5.4 G5.2 Bb5.6 Eb6.4|C6.4 Ab5.2 Eb5.6 Ab5.4|G5.4 E5.4 C5.4 -.4', P: 'Db5.8 F5.8|Eb5.8 G5.8|F5.8 Ab5.8|E5.8 G5.8' },
      pistes: { k: { i: 'gm', p: 'X...X...X...X...' }, s: { i: 'cl', p: '....X..o....X...' }, h: { i: 'hh', p: 'oxoxoxoxoxoxoxox' }, o: { i: 'ho', p: '..x...x...x...x.' }, r: { i: 'ri', p: '...x..x...x..x..' }, b: { i: 'bs', b: '..r...r...r.r.o.', o: 29 }, b2: { i: 'bs', b: '..rr..ro..rr..5o', o: 29 }, n: { i: 'np', c: 'x---------------', o: 63 },
        y: { i: 'ep', c: 'x-.x-.x---..x-..', o: 63 }, g: { i: 'og', c: '..x...x...x...x.', o: 65 }, m: { i: 'mr', m: 0, v: 1.5 }, l: { i: 'fl', m: 0, v: 1 }, d: { i: 'mr', h: 1, v: 0.8 }, na: { i: 'na', m: 0, v: 1.2 }, u: { i: 'mt', p: '................................................X...............' }, a: { i: 'ar', a: '0.2.1.3.2.4.3.1.', o: 66, v: 0.6 } },
      forme: ['intro A 8 k h r g', 'couplet A 8 k s h o b y m', 'refrain B 8 k s h o b2 n g l a', 'couplet A 8 k s o r b y m d', 'pont P 4 n na a u', 'refrain B 16 k s h o b2 n g l a r', 'fin A 8 k h o b r'] },

    /* --- Béton Brut : hip-hop instrumental --- */
    truelle: { g: 1.3, t: 'Truelle Dorée', a: 'Chantier 3000', bpm: 86, fi: 'ca', s16: 0.59,
      ac: { A: 'Dm9|Gm7|Dm9|A7|Dm9|Gm7|Dm9|A7', B: 'BbM7|A7|Dm7|Gm7|BbM7|A7b9|Dm7|Dm7', P: 'Gm7|C9|FM7|A7' },
      mel: { A: 'A4.3 D5.3 F5.2 E5.8|-.4 D5.2 Bb4.2 G4.8|A4.3 D5.3 F5.2 A5.8|G5.4 E5.2 C#5.2 A4.8|A5.3 G5.3 F5.2 E5.4 D5.4|-.4 F5.2 D5.2 Bb4.8|F5.3 E5.3 D5.2 A4.8|C#5.4 E5.4 G5.4 -.4',
        B: 'D5.2 F5.2 A5.4 G5.2 F5.2 D5.4|C#5.2 E5.2 G5.4 F5.2 E5.2 C#5.4|D5.2 F5.2 A5.4 C6.4 A5.4|Bb5.6 A5.2 G5.4 F5.4|D5.2 F5.2 A5.4 G5.2 F5.2 D5.4|C#5.2 E5.2 G5.4 Bb5.4 A5.4|F5.6 E5.2 D5.4 C5.4|D5.8 -.8', P: 'Bb4.4 D5.4 F5.8|E5.4 D5.4 C5.8|A4.4 C5.4 E5.8|G5.4 E5.4 C#5.8' },
      pistes: { k: { i: 'ga', p: 'X.....x...x....oX..x....x.x.....', v: 1.15 }, s: { i: 'ca', p: '....X.......X...' }, h: { i: 'hh', p: 'x.x.x.xox.x.x.xo' }, b: { i: 'bc', b: 'r--...r-..5-..7-', o: 33 }, b2: { i: 'bc', b: 'r--..r--o-.7-.5-', o: 33 }, e: { i: 'ep', c: 'x-------..o-----', o: 60 }, y: { i: 'pn', c: 'x---....x-----..', o: 60, v: 0.7 },
        m: { i: 'vb', m: 0 }, l: { i: 'fl', m: 0, v: 0.7 }, d: { i: 'gn', a: '0..2..3...1..2..', o: 62, v: 0.7 }, q: { i: 'tp', m: 0, v: 0.7 }, j: { i: 'vn', p: 'x...............' }, r: { i: 'ri', p: '..........x..o..' } },
      forme: ['intro A 4 j e', 'couplet A 8 j k s h b e m', 'refrain B 8 j k s h b2 y q d', 'couplet A 8 j k s h b e l r', 'pont P 4 j h e m d', 'refrain B 8 j k s h b2 y q d r', 'fin A 4 j k s h b e'] },
    betonniere: { g: 0.88, t: 'Bétonnière à Minuit', a: 'DJ Niveau à Bulle', bpm: 72, fi: 'to',
      ac: { A: 'Bm|Bm|GM7|F#7|Bm|Bm|GM7|F#7', B: 'Em7|F#7|Bm7|D|Em7|F#7|Bm|Bm', P: 'GM7|A|F#m7|Bm' },
      mel: { A: 'F#5.3 D5.3 B4.2 F#5.3 D5.3 B4.2|A5.3 D5.3 B4.2 F#5.8|D5.3 B4.3 G4.2 D5.3 B4.3 G4.2|C#5.3 A#4.3 F#4.2 E5.8|F#5.3 D5.3 B4.2 F#5.3 D5.3 B4.2|A5.3 F#5.3 D5.2 B5.8|B5.3 G5.3 D5.2 G5.3 F#5.3 D5.2|C#5.3 E5.3 F#5.2 A#4.8',
        B: 'G5.8 E5.4 B4.4|A#4.4 C#5.4 E5.8|F#5.8 D5.4 A4.4|A5.6 F#5.2 D5.8|G5.6 A5.2 B5.8|A#5.4 F#5.4 C#5.8|D5.4 C#5.4 B4.8|B4.4 -.12', P: 'B4.16|C#5.16|A4.8 C#5.8|D5.16' },
      pistes: { k: { i: 'g8', p: 'X.....x...X.....X..x......x.....' }, s: { i: 'cl', p: '........X.......' }, h: { i: 'hh', p: 'x.x.x.x.x.x.x.xxx.x.x.xxx.x.xxxx' }, b: { i: 'b8', b: 'r-----r---r-----r--r------5-----', o: 28 }, n: { i: 'na', c: 'x---------------', o: 60 }, m: { i: 'clo', m: 0, v: 2.4 }, l: { i: 'fl', m: 0, v: 0.9 }, d: { i: 'na', h: 1, v: 1 }, y: { i: 'pn', c: 'x---------------', o: 59, v: 0.8 },
        r: { i: 'ri', p: '....x.....o.x...' }, q: { i: 'ls', m: 0, v: 0.9 }, o: { i: 'ho', p: '......x.......x.' }, a: { i: 'pl', a: '0.2.1.3.2.4.3.2.', o: 62, v: 0.6 } },
      forme: ['intro A 4 n m', 'couplet A 8 k s h b n m', 'refrain B 8 k s h o b y l d a', 'couplet A 8 k s h r b n m', 'pont P 4 n l y', 'refrain B 8 k s h o b y q d a', 'fin A 4 k h b n m'] },

    /* --- Radio Comptoir : chanson-jazz sans paroles --- */
    zinc: { g: 1.5, t: 'La Valse du Zinc', a: 'Trio Tabouret', bpm: 152, mes: 12,
      ac: { A: 'Am|Am|Dm6|Dm6|E7|E7|Am|Am|FM7|FM7|Dm7|Dm7|Bh|E7|Am|E7', B: 'A|A|F#m7|F#m7|Bm7|E7|A|A|DM7|Dm6|A|F#7|Bm7|E7|A|A', P: 'Dm7|G7|CM7|FM7|Bh|E7|Am|E7' },
      mel: { A: 'E5.4 A5.4 C6.4|B5.8 A5.4|F5.4 A5.4 D6.4|C6.4 B5.8|B5.4 G#5.4 E5.4|D5.8 E5.4|C5.4 E5.4 A5.4|E5.8 -.4|C6.6 B5.2 A5.4|E5.4 F5.4 A5.4|A5.6 G5.2 F5.4|D5.8 F5.4|A5.4 F5.4 D5.4|G#5.4 B5.4 D6.4|C6.4 B5.2 A5.6|G#5.8 -.4',
        B: 'C#6.8 B5.4|A5.4 E5.8|A5.8 G#5.4|F#5.4 C#5.8|D5.4 F#5.4 A5.4|G#5.8 B5.4|A5.4 C#6.4 E6.4|C#6.8 -.4|D6.8 C#6.4|B5.4 A5.4 F5.4|E5.4 A5.4 C#6.4|A#5.8 C#6.4|D6.6 C#6.2 B5.4|G#5.4 F#5.4 E5.4|A5.12|-.12', P: 'F5.6 E5.2 D5.4|B5.8 G5.4|G5.6 F5.2 E5.4|C6.8 A5.4|A5.6 F5.2 D5.4|E5.4 G#5.4 B5.4|C6.4 A5.8|B5.12' },
      pistes: { b: { i: 'bc', b: 'r---........5---........', o: 33 }, y: { i: 'gn', c: '....x-..x-..', o: 60 }, y2: { i: 'pn', c: '....x-..x-..', o: 60, v: 0.8 }, m: { i: 'ac', m: 0 }, d: { i: 'ac', h: 1, v: 0.45 }, l: { i: 'gn', m: 0, v: 2.6 }, q: { i: 'vb', m: 0, v: 0.8 }, w: { i: 'ba', p: '....x...x...' }, r: { i: 'rd', p: 'o...x...x...', v: 0.6 }, h: { i: 'hh', p: '....x.......' }, k: { i: 'ga', p: 'x...........', v: 0.5 } },
      forme: ['intro A 8 b y w', 'couplet A 16 b y w m', 'refrain B 16 b y y2 k r m d', 'couplet A 16 b y w h l', 'pont P 8 b y2 w q', 'refrain B 16 b y y2 k r h m d q', 'fin A 8 b y w l'] },
    croissant: { g: 1.3, t: 'Un Croissant pour la Contrebasse', a: 'Raymond et les Sous-Verres', bpm: 132, s8: 0.64, fi: 'ca', vf: 0.4,
      ac: { A: 'FM7|Dm7|Gm7|C9|Am7|D7|Gm7|C9', B: 'Cm7|F9|BbM7|Bbm6|Am7|D7|G9|C9', P: 'Dm7|Dm7|G9|C9' },
      mel: { A: '-.2 C5.2 F5.2 A5.4 G5.2 F5.4|E5.2 F5.2 D5.6 -.6|-.2 D5.2 G5.2 Bb5.4 A5.2 G5.4|F5.2 E5.2 D5.2 C5.4 -.6|E5.4 G5.2 C6.4 A5.2 G5.4|F#5.2 A5.2 C6.2 A5.4 F#5.6|Bb5.4 A5.2 G5.4 D5.2 F5.4|E5.6 D5.2 C5.2 -.6',
        B: 'Eb5.4 G5.2 Bb5.6 G5.4|A5.4 G5.2 Eb5.6 C5.4|D5.4 F5.2 A5.6 F5.4|G5.4 F5.2 Db5.10|C5.2 E5.2 G5.2 C6.6 A5.4|F#5.4 A5.2 C6.4 D6.6|B5.4 A5.2 G5.4 F5.6|E5.2 -.2 G5.2 -.2 Bb5.4 -.4', P: 'F5.2 D5.2 A4.4 -.2 F5.2 D5.4|C5.2 D5.2 F5.4 A5.8|B5.2 A5.2 F5.4 D5.8|Bb5.2 G5.2 E5.4 C5.8' },
      pistes: { b: { i: 'bc', w: 1, o: 32 }, r: { i: 'rd', p: 'x...x.o.x...x.o.' }, w: { i: 'ba', p: '....x.......x...' }, h: { i: 'hh', p: '....x.......x...' }, k: { i: 'ga', p: 'o...o...o...o...', v: 0.5 }, y: { i: 'pn', c: '..x-..........x-', o: 60, v: 1.2 }, y2: { i: 'pn', c: 'x-....x---......', o: 62, v: 1.2 }, m: { i: 'tp', m: 0, v: 0.75 }, l: { i: 'vb', m: 0, v: 0.9 }, q: { i: 'ac', m: 0, v: 1.1 }, d: { i: 'vb', h: 1, v: 0.5 }, g: { i: 'gn', c: 'x-..x-..x-..x-..', o: 58, v: 0.8 }, s: { i: 'ri', p: '............o...' } },
      forme: ['intro P 4 b w', 'couplet A 8 b w h y m', 'couplet A 8 b r h k y m g', 'refrain B 8 b r h k y2 m d g', 'couplet A 8 b w h y l s', 'pont P 8 b w y2 q', 'refrain B 8 b r h k y2 q d g', 'fin A 8 b r h y m'] },

    /* --- Radio Mouette : électro-latine --- */
    sardine: { g: 0.78, t: 'Sardina Caliente', a: 'Los Flamants Roses', bpm: 98, cr: 'cr', fi: 'ti',
      ac: { A: 'Am|Dm7|E7|Am|Am|Dm7|E7|Am', B: 'FM7|G|Am|C|FM7|G|E7|Am', P: 'Dm7|Am|E7|E7' },
      mel: { A: 'A4.3 C5.3 E5.2 D5.3 C5.3 A4.2|F5.3 E5.3 D5.2 A4.8|G#4.3 B4.3 D5.2 B4.3 A4.3 G#4.2|A4.6 C5.2 E5.8|A5.3 G5.3 E5.2 D5.3 C5.3 E5.2|F5.3 A5.3 D5.2 F5.8|E5.3 D5.3 B4.2 G#4.3 B4.3 D5.2|C5.3 B4.3 A4.2 -.8',
        B: 'A5.6 G5.2 F5.3 E5.3 C5.2|D5.6 E5.2 G5.8|C6.6 B5.2 A5.3 G5.3 E5.2|G5.6 E5.2 C5.8|A5.6 G5.2 A5.3 C6.3 A5.2|B5.6 A5.2 G5.3 D5.3 G5.2|G#5.3 B5.3 D6.2 B5.3 G#5.3 E5.2|A5.8 -.8', P: 'D5.4 F5.4 A5.8|C6.4 A5.4 E5.8|B4.4 E5.4 G#5.8|B5.4 D6.4 E6.8' },
      pistes: { k: { i: 'gm', p: 'X...X...X...X...', v: 0.9 }, s: { i: 'ca', p: '...x..x....x..x.', v: 0.9 }, h: { i: 'ss', p: 'x.oxx.oxx.oxx.ox' }, t: { i: 'ti', p: '..............xo' }, c: { i: 'kg', p: 'o..x..o.x..x..o.' }, c2: { i: 'kh', p: '..x..x.o..x..x.x' }, v: { i: 've', p: 'x..x..x...x.x...' }, u: { i: 'gu', p: 'X...o...X...o...' }, b: { i: 'bs', b: 'r--r--5-r--r--o-', o: 33 }, y: { i: 'pn', a: '0.24.2.03.1.42.1', o: 67, v: 1.1 }, g: { i: 'gn', c: '..x-..x-..x-..x-', o: 62, v: 1.2 },
        n: { i: 'np', c: 'x---------------', o: 62 }, m: { i: 'mr', m: 0, v: 1.7 }, q: { i: 'tp', m: 0, v: 0.85 }, d: { i: 'tp', h: 1, v: 0.7 }, l: { i: 'fl', m: 0, v: 0.9 }, p: { i: 'pl', c: 'x..x..x.x..x..x.', o: 64, v: 0.8 } },
      forme: ['intro A 4 h c v g', 'couplet A 8 k s h c b g m', 'refrain B 8 k s h c2 v b n q d p', 'couplet A 8 k s h c c2 b y l t', 'pont P 4 c c2 u g l', 'refrain B 8 k s h c2 v u b n y q d', 'fin A 4 k s h c v b y'] },
    coquillage: { g: 0.78, t: 'Coquillage Électrique', a: 'Paloma et les Embruns', bpm: 112, cr: 'cr', fi: 'ti',
      ac: { A: 'G|Em7|Am7|D7|G|Em7|Am7|D7', B: 'CM7|D|Bm7|Em7|CM7|D|G|G', P: 'Em7|Bm7|CM7|D7' },
      mel: { A: '-.2 B4.2 D5.2 G5.3 F#5.3 D5.4|-.2 E5.2 G5.2 B5.3 A5.3 G5.4|-.2 A4.2 C5.2 E5.3 D5.3 C5.4|A4.3 C5.3 D5.2 F#5.8|-.2 B4.2 D5.2 G5.3 A5.3 B5.4|B5.3 A5.3 G5.2 E5.8|C6.3 B5.3 A5.2 E5.3 G5.3 A5.2|F#5.3 E5.3 D5.2 -.8',
        B: 'E5.4 G5.2 B5.4 C6.2 B5.4|A5.4 F#5.2 D5.4 E5.2 F#5.4|F#5.4 D5.2 B4.4 D5.2 F#5.4|G5.6 F#5.2 E5.8|E5.4 G5.2 B5.4 D6.2 C6.4|A5.4 C6.2 A5.4 F#5.6|G5.3 B5.3 D6.2 B5.4 G5.4|D5.4 -.12', P: 'E5.3 G5.3 B5.10|D5.3 F#5.3 B5.10|C5.3 E5.3 G5.10|F#5.4 A5.4 C6.8' },
      pistes: { k: { i: 'gm', p: 'X...X...X...X...', v: 0.9 }, s: { i: 'cl', p: '......x.......x.', v: 0.7 }, h: { i: 'ss', p: 'x.xox.xox.xox.xo' }, o: { i: 'ho', p: '..x...x...x...x.' }, v: { i: 've', p: '..x.x...x..x..x.' }, c: { i: 'kg', p: '......xx......xx' }, c2: { i: 'kh', p: 'x..o..x...o.x...' }, t: { i: 'cb', p: 'x...x.x.x...x.x.' }, b: { i: 'bs', b: '...5--o-...5--o-', o: 31 }, b2: { i: 'bs', b: 'r--5--o-r--5--7-', o: 31 }, y: { i: 'pn', a: '02.4.2.30.3.1.42', o: 67, v: 1.2 },
        g: { i: 'gn', c: '..xx..xx..xx..xx', o: 62, v: 1.1 }, n: { i: 'np', c: 'x---------------', o: 62 }, m: { i: 'vb', m: 0, v: 1.2 }, q: { i: 'cu', m: 0, v: 1.2 }, d: { i: 'cu', h: 1, v: 0.7 }, l: { i: 'ls', m: 0 }, z: { i: 'mr', m: 0, v: 1.6 } },
      forme: ['intro A 4 h v c c2 y', 'couplet A 8 k h v c b y m', 'refrain B 8 k s h o c2 t b2 n y q d', 'couplet A 8 k s h v c b2 g z', 'pont P 4 h c c2 n l', 'refrain B 8 k s h o c2 t b2 n y q d', 'fin A 4 k h v c c2 b y'] },

    /* --- hors radio --- */
    /* Poursuite : les pistes portent un niveau minimal n (1 filature, 2 poursuite, 3 grande traque). */
    traque: { t: 'La Traque', a: '', bpm: 132,
      ac: { A: 'Dm|Dm|Bb|A7|Dm|Dm|Gm|A7', B: 'Gm|Gm|Dm|Dm|Bb|Bb|A7|A7' },
      mel: { A: 'D5.6 C5.2 A4.8|F5.6 E5.2 D5.8|D5.6 F5.2 Bb4.8|C#5.4 E5.4 A4.8|A5.6 G5.2 F5.4 E5.4|D5.6 E5.2 F5.8|G5.6 F5.2 D5.8|E5.4 C#5.4 A4.8', B: 'G5.8 Bb5.8|A5.4 G5.4 D5.8|F5.8 A5.8|G5.4 F5.4 D5.8|F5.8 D5.8|Bb5.4 A5.4 F5.8|E5.8 G5.8|A5.8 C#5.8' },
      pistes: { co: { i: 'co', p: 'X.......x.......', n: 1 }, b: { i: 'bs', b: 'r..r..r.r..r..7.', o: 26, n: 1 }, tk: { i: 'hh', p: 'o.xoo.xoo.xoo.xo', n: 1 }, na: { i: 'na', c: 'x---------------', o: 58, n: 1 },
        k: { i: 'gm', p: 'X...x..xX...x...', n: 2 }, s: { i: 'cg', p: '....X.......X..o', n: 2 }, r: { i: 'pl', a: '0010200100301020', o: 62, n: 2, v: 0.8 }, m: { i: 'cu', m: -1, n: 2, v: 0.9 },
        t: { i: 'to', p: 'x..x..x...x.xxxx', n: 3, v: 0.8 }, f: { i: 'cu', c: 'x--...x-......x.', o: 64, n: 3, v: 0.8 }, b2: { i: 'bs', b: 'oooooooooooooooo', o: 26, n: 3, v: 0.55 }, o: { i: 'ho', p: '..x...x...x...x.', n: 3 }, q: { i: 'ls', m: 0, n: 3, v: 0.9 }, ch: { i: 'ch', p: 'X...............................................................', n: 2 } },
      forme: ['intro A 4 co b tk na ch k r t', 'couplet A 8 co b tk na k s r t f o ch', 'refrain B 8 co b tk na k s r m t f b2 o q ch', 'couplet A 8 co b tk na k s r m t b2 o ch', 'pont B 4 co na tk r t ch', 'refrain B 8 co b tk na k s r m t f b2 o q ch'] },
    /* Écran titre. */
    aube: { t: 'Port-Lagune à l’aube', a: '', bpm: 78,
      ac: { A: 'FM9|Em7|Am9|G|FM9|Em7|Dm9|G', B: 'AbM7|Bb|CM9|CM9|AbM7|Bb|CM9|G', P: 'Am7|FM9|Dm9|Em7' },
      mel: { A: 'E5.6 C5.2 G5.8|D5.6 B4.2 E5.8|C5.4 B4.4 E5.8|D5.12 -.4|A5.6 G5.2 E5.8|G5.6 E5.2 B4.8|F5.4 E5.4 A4.8|B4.12 -.4', B: 'C5.6 Eb5.2 G5.8|F5.6 D5.2 Bb4.8|E5.6 G5.2 B5.8|D5.8 E5.8|G5.6 Eb5.2 C5.8|D5.6 F5.2 Bb5.8|G5.16|-.16', P: 'C5.8 E5.8|G5.8 E5.8|F5.8 A5.8|G5.12 -.4' },
      pistes: { n: { i: 'na', c: 'x---------------', o: 60, v: 1.2 }, e: { i: 'ep', a: '0..2..4..3..1.2.', o: 62, v: 0.7 }, b: { i: 'bc', b: 'r-----5-----o---', o: 33, v: 0.7 }, m: { i: 'vb', m: 0 }, l: { i: 'fl', m: 0, v: 0.9 }, r: { i: 'pl', a: '0.1.2.3.4.3.2.1.', o: 67, v: 0.3 }, k: { i: 'ga', p: 'o.........o.....', v: 0.7 }, w: { i: 'ba', p: '....x.......x...', v: 0.7 } },
      forme: ['intro A 4 n e', 'couplet A 8 n e b m', 'refrain B 8 n e b k w l r', 'couplet A 8 n e b k w m', 'pont P 4 n r l', 'refrain B 8 n e b k w l m', 'fin A 4 n e b'] },

    /* --- jingles : deux mesures, l'animateur marmonne puis signe --- */
    j0: { bpm: 104, ac: { A: 'Em|D,Em' }, mel: { A: 'E5.2 G5.2 B5.4 F#5.2 A5.2 D6.4|D6.2 A5.2 F#5.4 E5.8', V: 'E3.16|-.16' }, pistes: { v: { i: 'vx', m: 0 }, n: { i: 'np', c: 'x---------------', o: 62 }, m: { i: 'ar', m: 0, v: 1.6 }, k: { i: 'gc', p: 'X...............X.......X.......' } }, forme: ['intro V 2 v n', 'fin A 2 n m k'] },
    j1: { bpm: 106, ac: { A: 'E9|A9,E9' }, mel: { A: 'B4.2 -.1 D5.1 E5.2 -.2 G#5.2 F#5.2 E5.4|-.2 C#5.2 E5.2 G5.2 G#5.2 -.2 E5.2 -.2', V: 'A2.16|-.16' }, pistes: { v: { i: 'vx', m: 0 }, m: { i: 'cu', m: 0 }, k: { i: 'ga', p: 'X..x..x.X...X...' }, g: { i: 'gt', c: 'x.oxo.x.o.xo.xo.', o: 65 } }, forme: ['intro V 2 v g', 'fin A 2 g m k'] },
    j2: { bpm: 122, ac: { A: 'Am9|G,Am9' }, mel: { A: 'E5.3 E5.3 E5.2 G5.4 -.4|D5.3 G5.3 B5.2 A5.8', V: 'C4.16|-.16' }, pistes: { v: { i: 'vx', m: 0 }, m: { i: 'pl', m: 0, v: 1.4 }, k: { i: 'gm', p: 'X...X...X...X...' }, n: { i: 'pn', c: 'x..x..x.........', o: 64 } }, forme: ['intro V 2 v k', 'fin A 2 n m k'] },
    j3: { bpm: 86, ac: { A: 'Dm9|A7,Dm9' }, mel: { A: 'D5.2 A4.2 D5.2 F5.2 E5.8|C#5.2 E5.2 G5.4 F5.8', V: 'D2.16|-.16' }, pistes: { v: { i: 'vx', m: 0 }, m: { i: 'vb', m: 0 }, k: { i: 'ga', p: 'X.....x...x.....' }, s: { i: 'ca', p: '....X.......X...' }, n: { i: 'ep', c: 'x-------x-------', o: 60 } }, forme: ['intro V 2 v k', 'fin A 2 n m k s'] },
    j4: { bpm: 126, s8: 0.64, ac: { A: 'Gm7|C9,F6' }, mel: { A: 'D5.4 Bb4.2 D5.4 F5.6|E5.4 G5.2 F5.10', V: 'F2.16|-.16' }, pistes: { v: { i: 'vx', m: 0 }, m: { i: 'ac', m: 0 }, b: { i: 'bc', w: 1, o: 32 }, n: { i: 'pn', c: '..x-..........x-', o: 60 } }, forme: ['intro V 2 v b', 'fin A 2 n m b'] },
    j5: { bpm: 104, ac: { A: 'G|D7,G' }, mel: { A: 'D5.3 G5.3 B5.2 A5.3 G5.3 D5.2|F#5.3 A5.3 C6.2 B5.8', V: 'G3.16|-.16' }, pistes: { v: { i: 'vx', m: 0 }, m: { i: 'mr', m: 0 }, k: { i: 'kg', p: 'x..x..x.x..x.xx.' }, s: { i: 'ss', p: 'x.xox.xox.xox.xo' }, n: { i: 'pn', a: '02.4.2.30.3.1.42', o: 67 } }, forme: ['intro V 2 v s k', 'fin A 2 n m k s'] }
  };
  /* Stations. n, d, col et bpm sont lus par l'interface ; g : gain d'équilibrage mesuré. */
  var STATIONS = [
    { id: 'thune', n: 'Thune FM', d: 'Synthwave au néon, 24 h/24', bpm: 104, col: '#FF3D8B', an: 'Kévin Kilowatt', g: 1, l: ['mauve', 'rocade'], j: 'j0' },
    { id: 'gravier', n: 'Groove & Gravier', d: 'Funk qui accroche aux semelles', bpm: 106, col: '#FFB02E', an: 'Tonton Moustache', g: 1, l: ['semelles', 'gravier'], j: 'j1' },
    { id: 'parpaing', n: 'Parpaing Club', d: 'House de sous-sol, voisins prévenus', bpm: 122, col: '#5EF0FF', an: 'Sandra Sous-Sol', g: 1, l: ['soussol', 'ascenseur'], j: 'j2' },
    { id: 'beton', n: 'Béton Brut', d: 'Hip-hop instrumental, coulé sur place', bpm: 86, col: '#B8A1FF', an: 'MC Truelle', g: 1, l: ['truelle', 'betonniere'], j: 'j3' },
    { id: 'comptoir', n: 'Radio Comptoir', d: 'Chanson-jazz sans paroles, avec opinions', bpm: 132, col: '#FF8A5C', an: 'Monsieur Raymond', g: 1.15, l: ['zinc', 'croissant'], j: 'j4' },
    { id: 'mouette', n: 'Radio Mouette', d: 'Électro-latine les pieds dans le sable', bpm: 98, col: '#3DFFA2', an: 'Paloma Mirage', g: 1, l: ['sardine', 'coquillage'], j: 'j5' }
  ];
  var ADS = [
    'PUB · Pizzeria Bella Néon : la pizza qui brille dans le noir. Garantie presque sans danger.',
    'PUB · Assurances Mollet & Fils : on vous assure… de faire de notre mieux.',
    'PUB · Carbu+ : le plein de bonne humeur, l’essence en option.',
    'PUB · LaguneTech Phone 12 : maintenant avec un deuxième bouton.',
    'PUB · Salon Tropical : bronzé en 5 minutes, orange en 10.',
    'PUB · Mouettes Transport : on livre partout. Même là où vous ne voulez pas.',
    'PUB · Ribaud Customs : si ça roule, on peut le peindre en rose.',
    'PUB · Dorval Immobilier : la colline, c’est pour les gagnants. Et pour le Baron.',
    'INFO TRAFIC · Bouchon de mouettes sur le périphérique nord. Klaxonnez gentiment.',
    'MÉTÉO · Soleil sur le port, chance de pluie de billets sur la colline.',
    'PUB · Autoport du Pif : pneus presque ronds, prix presque honnêtes.',
    'INFO TRAFIC · Un piano bloque la rocade. Le pianiste demande des partitions.'
  ];
  var MOTS = {
    thune: ['« Mets tes lunettes de soleil, il est minuit. »', '« Ici, même les feux rouges sont roses. »'],
    gravier: ['« Si ton genou ne bouge pas, consulte. »', '« La basse est offerte, le parking est payant. »'],
    parpaing: ['« On baisse le son dès que le voisin danse. »', '« Troisième sous-sol, toujours pas de réseau. »'],
    beton: ['« Vingt-huit jours de séchage, zéro jour de repos. »', '« Casque obligatoire dès le premier couplet. »'],
    comptoir: ['« De mon temps, les ronds-points avaient un centre. »', '« Un petit noir, et la météo peut attendre. »'],
    mouette: ['« Gardez vos frites près du corps, mes chéris. »', '« L’eau est à 22, l’ambiance à 40. »']
  };

  /* ================= 4. de la partition à la liste de notes ================= */
  var QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], m9: [0, 3, 7, 10, 14], M9: [0, 4, 7, 11, 14], 9: [0, 4, 7, 10, 14], m6: [0, 3, 7, 9], 6: [0, 4, 7, 9], h: [0, 3, 6, 10], '7b9': [0, 4, 7, 10, 13] };
  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function accord(s) {
    var alt = s.charAt(1) === '#' ? 1 : s.charAt(1) === 'b' ? -1 : 0, q = s.slice(alt ? 2 : 1);
    return { r: (NOTE[s.charAt(0)] + alt + 12) % 12, q: QUAL[q] || QUAL[''] };
  }
  /* Accord serré autour de o : l'enchaînement des voix reste naturel. */
  function voicing(ac1, o) {
    var L = [], i, q = ac1.q; for (i = 0; i < q.length; i++) { if (i === 0 && q.length > 4) continue; var pc = (ac1.r + q[i]) % 12, m = o - 6 + ((pc - (o - 6)) % 12 + 12) % 12; L.push(m); }
    return L.sort(function (a, b) { return a - b; });
  }
  function melodie(txt) {
    return txt.split('|').map(function (b) {
      var s = 0, L = []; b.trim().split(/\s+/).forEach(function (x) {
        var p = x.lastIndexOf('.'), n = x.slice(0, p), len = +x.slice(p + 1);
        if (n !== '-') { var alt = n.charAt(1) === '#' ? 1 : n.charAt(1) === 'b' ? -1 : 0; L.push([s, len, NOTE[n.charAt(0)] + alt + 12 * (+n.slice(alt ? 2 : 1) + 1)]); }
        s += len; });
      L.total = s; return L; });
  }
  function compile(C) {
    if (C.k) return C.k;
    var mes = C.mes || 16, pas = 60 / C.bpm / 4, ev = [], parties = [], bar = 0, ac1 = {}, ml = {}, g0 = graine, x;
    graine = 777 + C.bpm;
    for (x in C.ac) ac1[x] = C.ac[x].split('|').map(function (b) { return b.split(',').map(accord); });
    for (x in C.mel) ml[x] = melodie(C.mel[x]);
    function temps(s) {      // swing à la croche (s8) ou à la double croche (s16)
      var u = C.s8 ? 4 : C.s16 ? 2 : 0; if (!u) return s * pas;
      var b = Math.floor(s / u), p = s / u - b, k = C.s8 || C.s16; return (b + (p < 0.5 ? p * 2 * k : k + (p - 0.5) * 2 * (1 - k))) * u * pas;
    }
    function pose(P, s, len, m, v) { var t = temps(s); ev.push({ t: t + (s % 4 ? al1() * 0.006 : 0), d: temps(s + len) - t, i: P.i, m: m, v: v * (P.v || 1) * (0.93 + 0.07 * al()), n: P.n || 1 }); }
    function acc(L, b, s) { var A = L[b % L.length]; return A[Math.min(A.length - 1, Math.floor(s / (mes / A.length)))]; }
    function longueur(p, i) { var l = 1; while (i + l < p.length && p.charAt(i + l) === '-') l++; return l; }
    C.forme.forEach(function (F) {
      var f = F.split(' '), L = ac1[f[1]] || ac1.A, M = ml[f[1]] || ml.A, nb = +f[2], roul = C.fi && nb >= 8;
      parties.push({ nom: f[0], bar: bar, t: temps(bar * mes) });
      if (C.cr && f[0] === 'refrain') ev.push({ t: temps(bar * mes), d: 2, i: C.cr, m: 60, v: 0.9, n: 2 });
      for (var b = 0; b < nb; b++) {
        var s0 = (bar + b) * mes, fin = roul && b === nb - 1;
        if (fin) for (var r = 0; r < 4; r++) ev.push({ t: temps(s0 + mes - 4 + r), d: 0.2, i: C.fi, m: 60 + (C.fi === 'to' || C.fi === 'ti' ? 5 - r * 3 : 0), v: (0.45 + r * 0.16) * (C.vf || 1), n: 2 });
        f.slice(3).forEach(function (nom) {
          var P = C.pistes[nom], p = P.p || P.b || P.c || P.a, i, c, l, A, V;
          if (P.m != null || P.h) {
            M[b % M.length].forEach(function (n) {
              if (P.h) {
                if (n[1] < 3) return; A = acc(L, b, n[0]);
                for (l = 3; l < 10; l++) if (A.q.some(function (q) { return (A.r + q) % 12 === (n[2] - l) % 12; })) { pose(P, s0 + n[0], n[1] * 0.92, n[2] - l, 0.8); return; }
              } else pose(P, s0 + n[0], n[1] * 0.94, n[2] + 12 * P.m, n[0] % 4 ? 0.88 : 1);
            });
            return;
          }
          if (P.w) {      // basse marchante : fondamentale, notes de l'accord, approche de l'accord suivant
            for (i = 0; i < 4; i++) {
              A = acc(L, b, i * 4); var suiv = i === 3 ? acc(L, b + 1, 0) : null, base = P.o + ((A.r - P.o) % 12 + 12) % 12, bs = b % 2 ? [0, A.q[2], A.q[1]] : [0, A.q[1], A.q[2]];
              var nn = i < 3 ? base + bs[i] : P.o + ((suiv.r - P.o) % 12 + 12) % 12 + (b % 2 ? 1 : -1); if (nn > P.o + 16) nn -= 12;
              pose(P, s0 + i * 4, 3.6, nn, i ? 0.85 : 1);
            }
            return;
          }
          var tours = Math.max(1, Math.round(p.length / mes)), k0 = (b % tours) * mes;
          for (i = 0; i < mes; i++) {
            c = p.charAt(k0 + i); if (c === '.' || c === '-' || c === '') continue;
            if (P.p) { if (fin && i >= mes - 4 && (P.i === C.fi)) continue; pose(P, s0 + i, 1, 60, c === 'X' ? 1 : c === 'o' ? 0.42 : 0.75); continue; }
            A = acc(L, b, i); l = Math.min(longueur(p, k0 + i), mes * tours - i);
            if (P.b) {
              var R = P.o + ((A.r - P.o) % 12 + 12) % 12, q5 = A.q[2], m = R;
              if (c === '3') m = R + A.q[1]; else if (c === '5') m = R + q5 > P.o + 14 ? R + q5 - 12 : R + q5; else if (c === '7') m = R + (A.q[3] || 12) - (A.q[3] ? 12 : 0); else if (c === 'o') m = R + 12;
              else if (c === 'a') { var S1 = acc(L, b + 1, 0); m = P.o + ((S1.r - P.o) % 12 + 12) % 12 - 1; }
              if (m < 24) m += 12;
              pose(P, s0 + i, l * 0.92, m, i % 4 ? 0.85 : 1);
            } else if (P.c) { V = voicing(A, P.o); if (INST[P.i].s !== 1 || P.i === 'cu') V = V.slice(-3); for (var j = 0; j < V.length; j++) pose(P, s0 + i, l * 0.92, V[j], c === 'o' ? 0.55 : 0.85); }
            else { V = voicing(A, P.o); var id = +c; pose(P, s0 + i, 1.4, V[id % V.length] + 12 * Math.floor(id / V.length), i % 4 ? 0.75 : 1); }
          }
        });
      }
      bar += nb;
    });
    ev.sort(function (a, b) { return a.t - b.t; });
    graine = g0;
    return (C.k = { ev: ev, dur: temps(bar * mes), mesures: bar, parties: parties, mes: temps(mes) });
  }

  /* ================= 5. sortie : contexte, mixage, échantillons ================= */
  var ac = null, essai = false, on = true, bus = null, minuteur = 0, geste = 0, ech = {}, echO = 0, tours = 0;
  var VOL = { maitre: 0.8, musique: 0.8, effets: 0.9, ambiance: 0.8 }, baisse = 1;
  function peutCreer() { try { var u = navigator.userActivation; return !u || u.hasBeenActive; } catch (e) { return true; } }
  function ctx(force) {
    if (ac) return ac;
    if (typeof window === 'undefined' || !force && !peutCreer()) return null;
    try { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; installe(new A()); minuteur = setInterval(tic, 100); } catch (e) { ac = null; }
    return ac;
  }
  function gain(v, vers) { var g = ac.createGain(); g.gain.value = v; if (vers) g.connect(vers); return g; }
  function installe(c) {
    ac = c; ech = {}; echO = 0; bus = {}; moteur = null; sirene = null; decor = null; voix = 0; lecteurs = {}; attente = []; dernier = {}; mv = null; nbBo = 0; nbFx = 0;
    var lim = ac.createWaveShaper(), n = 1025, cb = new Float32Array(n), i, x, comp = ac.createDynamicsCompressor();
    for (i = 0; i < n; i++) { x = i / 512 - 1; var a = Math.abs(x); cb[i] = (x < 0 ? -1 : 1) * (a < 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); }      // jamais plus de 0,95
    lim.curve = cb; lim.connect(ac.destination);
    comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.2; comp.connect(lim);
    bus.maitre = gain(on ? VOL.maitre : 0, comp); bus.musique = gain(VOL.musique * baisse, bus.maitre); bus.effets = gain(VOL.effets, bus.maitre); bus.ambiance = gain(VOL.ambiance, bus.maitre);
    /* petite salle pour la musique */
    try {
      var sr = ac.sampleRate, L = Math.floor(sr * 1.3), ir = ac.createBuffer(2, L, sr), cn = ac.createConvolver(), ch, j;
      for (ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch), lp = 0; for (j = 0; j < L; j++) { var u = j / L; lp += (al() - lp) * (0.75 - 0.6 * u); d[j] = lp * Math.exp(-5.5 * u) * (j < sr * 0.012 ? j / (sr * 0.012) : 1); } }
      cn.buffer = ir; cn.connect(bus.musique); bus.echo = cn;
    } catch (e) { bus.echo = null; }
  }
  /* Rampe douce, ignorée si la valeur ne change presque pas. */
  function vers(p, v, tc) { if (p.cible != null && Math.abs(p.cible - v) <= Math.abs(v) * 0.012 + 1e-5) return; p.cible = v; p.setTargetAtTime(v, ac.currentTime, tc || 0.1); }
  function panneau(v, dest) { if (!ac.createStereoPanner) return dest; var p = ac.createStereoPanner(); p.pan.value = v; p.connect(dest); return p; }
  function enBuffer(d, sr) { var b = ac.createBuffer(1, d.length, sr || SR); b.getChannelData(0).set(d); return b; }
  function maintenant() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
  function cleNote(i, m) { return PERC[i] ? i : i + Math.round(m / 5) * 5; }
  function fabrique(cle, i, m) {      // calcule une note (quelques millisecondes) et la garde
    var P = PERC[i], I = P || INST[i], o, s; if (!I) return null;
    if (P) { o = fondu(norme(P.g()), 0.01); s = { b: enBuffer(o), f: 0 }; }
    else {
      var f = mtof(Math.round(m / 5) * 5); o = I.g(f);
      if (o.d) s = { b: enBuffer(norme(o.d)), f: o.f, l: o.l }; else s = { b: enBuffer(fondu(norme(o), 0.03)), f: f };
    }
    echO += s.b.length * 4; s.u = tours; return (ech[cle] = s);
  }
  function menage() {      // au-delà de 14 Mo, oublie les notes qui ne servent plus
    if (echO < 14e6) return;
    for (var k in ech) if (tours - ech[k].u > 300) { echO -= ech[k].b.length * 4; delete ech[k]; }
    for (var n in lecteurs) lecteurs[n].prets = {};
  }

  /* ================= 6. lecteur de musique : ordonnancement par anticipation ================= */
  var lecteurs = {}, voix = 0, AVANCE = 0.32, MAXV = 40;
  function Lecteur(nom, morceaux) {
    var L = this, g = gain(0, bus.musique), e = bus.echo ? gain(0, bus.echo) : null;
    L.nom = nom; L.g = g; L.e = e; L.v = 0; L.niv = 1; L.prets = {}; L.actif = false; L.base = null; L.i = 0; L.k = 0;
    L.bus = { c: g, g: panneau(-0.38, g), d: panneau(0.38, g), p: gain(1, g) };
    L.e1 = e ? gain(0.16, e) : null; L.e2 = e ? gain(0.42, e) : null;
    L.ids = morceaux; L.deb = []; L.tot = 0;
    morceaux.forEach(function (id) { L.deb.push(L.tot); L.tot += compile(MORCEAUX[id]).dur; });
  }
  Lecteur.prototype.volume = function (v, tc) { if (this.v === v) return; this.v = v; vers(this.g.gain, v, tc); if (this.e) vers(this.e.gain, v, tc); };
  Lecteur.prototype.position = function () { var p = (ac.currentTime - this.base) % this.tot; return p < 0 ? p + this.tot : p; };
  Lecteur.prototype.cale = function () {      // se replace dans le programme, comme une vraie radio qui a continué sans nous
    var p = this.position(), i = this.ids.length - 1; while (i > 0 && this.deb[i] > p) i--;
    var ev = compile(MORCEAUX[this.ids[i]]).ev, a = 0, b = ev.length, q = p - this.deb[i]; while (a < b) { var c = (a + b) >> 1; if (ev[c].t < q) a = c + 1; else b = c; }
    this.i = i; this.k = a; this.t0 = ac.currentTime - q;
  };
  Lecteur.prototype.demarre = function (retard, depart) {
    if (this.base == null) this.base = ac.currentTime + (retard || 0) - (depart || 0);
    this.actif = true; this.attend = ac.currentTime + (retard || 0); this.cale(); this.prets = {};
  };
  Lecteur.prototype.arrete = function (tc) { this.actif = false; this.volume(0, tc || 0.2); };
  /* Calcule à l'avance les notes qui viennent, sans dépasser « budget » millisecondes. */
  Lecteur.prototype.prepare = function (budget) {
    var t = maintenant(), j, k; 
    for (j = 0; j < 2; j++) {
      var i = (this.i + j) % this.ids.length; if (this.prets[i]) continue;
      if (j && this.t0 + compile(MORCEAUX[this.ids[this.i]]).dur - ac.currentTime > 14) return;
      var ev = compile(MORCEAUX[this.ids[i]]).ev;
      for (k = j ? 0 : this.k; k < ev.length; k++) {
        if (ev[k].n > this.niv + 1) continue;
        var c = cleNote(ev[k].i, ev[k].m); if (ech[c]) { ech[c].u = tours; continue; }
        fabrique(c, ev[k].i, ev[k].m); if (maintenant() - t > budget) return;
      }
      this.prets[i] = true;
    }
  };
  Lecteur.prototype.joue = function (e, t) {
    var P = PERC[e.i], I = P || INST[e.i], s = ech[cleNote(e.i, e.m)]; if (!s) { this.prets = {}; return; } if (voix > (this.maxv || MAXV)) return;
    s.u = tours; if (t < ac.currentTime) t = ac.currentTime;
    var src = ac.createBufferSource(), g = ac.createGain(), v = I.v * e.v * (MORCEAUX[this.ids[this.i]].g || 1), r = P ? Math.pow(2, (e.m - 60) / 12) : mtof(e.m) / s.f, fin;
    src.buffer = s.b; src.playbackRate.value = r; g.gain.setValueAtTime(v, t);
    if (s.l) { src.loop = true; src.loopStart = s.l[0]; src.loopEnd = s.l[1]; }
    src.connect(g); g.connect(this.bus[I.b] || this.bus.c); var ec = I.r === 1 ? this.e1 : I.r === 2 ? this.e2 : null; if (ec) g.connect(ec);
    if (P) fin = t + s.b.duration / r; else { fin = t + e.d; if (s.l || fin < t + s.b.duration / r) { g.gain.setValueAtTime(v, fin); g.gain.setTargetAtTime(0, fin, I.re); fin += I.re * 4; } else fin = t + s.b.duration / r; }
    src.start(t); src.stop(fin + 0.02); voix++; src.onended = function () { voix--; g.disconnect(); };
    if (this.pompe && (e.i === 'gm' || e.i === 'gc')) { var q = this.bus.p.gain; q.setTargetAtTime(0.3, t, 0.008); q.setTargetAtTime(1, t + 0.07, 0.09); }
  };
  Lecteur.prototype.avance = function () {
    if (!this.actif) return;
    var now = ac.currentTime; if (now > this.dernier + 0.6) { this.cale(); } this.dernier = now;
    if (now + AVANCE < this.attend) return;
    for (;;) {
      var C = MORCEAUX[this.ids[this.i]], M = compile(C), ev = M.ev; this.pompe = !!C.pompe;
      while (this.k < ev.length && this.t0 + ev[this.k].t < now + AVANCE) { var e = ev[this.k++], t = this.t0 + e.t; if (e.n <= this.niv && t > now - 0.03) this.joue(e, t); }
      if (this.k < ev.length || this.t0 + M.dur > now + AVANCE) return;
      this.t0 += M.dur; this.i = (this.i + 1) % this.ids.length; this.k = 0; this.prets = {}; menage();
    }
  };

  /* ================= 7. effets : tout est calculé une fois puis mis en mémoire ================= */
  function notes(d, inst, L) {      // mélange des notes d'instrument : [début, note, volume, durée]
    L.forEach(function (n) {
      var I = INST[inst] || PERC[inst], o = I.g(mtof(n[1])), x = norme(o.d || o, 1), i0 = Math.floor(n[0] * SR), nb = Math.min(x.length, d.length - i0), du = (n[3] || 9) * SR, re = 0.05 * SR;
      for (var i = 0; i < nb; i++) { var e = i < du ? 1 : 1 - (i - du) / re; if (e <= 0) break; d[i0 + i] += x[i] * n[2] * e; }
    });
    return d;
  }
  function echoSec(d, dt, g) { var n = Math.floor(dt * SR); for (var i = n; i < d.length; i++) d[i] += d[i - n] * g; return d; }
  function tole(d, t0, amp, f) { var L = [], i; for (i = 0; i < 9; i++) L.push([1 + i * 0.61 + al1() * 0.5, 0.6 / (1 + i * 0.3), 14 + al1() * 26]); return partiels(d, t0, f || 210 + al1() * 120, L, amp); }
  function verre(d, t0, nb, dur, amp) { for (var i = 0; i < nb; i++) partiels(d, t0 + Math.pow(al1(), 1.7) * dur, 2200 + al1() * 5200, [[1, 0.6, 28 + al1() * 50], [1.47, 0.35, 60]], amp * (0.3 + 0.7 * al1())); return souffle(d, t0, 0.12, amp * 0.8, 'hp', 4200, 5200, 0.8, 5); }
  function corne(f, dur, tim, desac) { return fondu(onde(f, dur, tim || 'mi', 'doux', null, mont(0.018), [0, desac || 1.5]), 0.06); }
  function pasSol(b, f0, f1, q, dur, cor) { return function () { var d = vide(dur + 0.03); souffle(d, 0, dur, b, 'bp', f0 * (1 + 0.2 * al()), f1, q, 5, 0.004); ton(d, 0, 0.05, 120 + 20 * al(), 70, cor, 's', 5); souffle(d, dur * 0.42, dur * 0.5, b * 0.45, 'bp', f1, f0 * 1.2, q, 5, 0.006); return d; }; }
  /* v volume, n variantes, h variation de hauteur, p priorité (0 ambiance, 1 normal, 2 important), g fabrique */
  var FX = {
    /* interface */
    click: { v: 0.13, h: 0.03, g: function () { return partiels(vide(0.07), 0, 1, [[1450, 0.7, 75], [2620, 0.35, 110], [620, 0.4, 60]], 1); } },
    survol: { v: 0.06, h: 0.03, g: function () { return partiels(vide(0.05), 0, 2100, [[1, 0.7, 110]], 1); } },
    ouvre: { v: 0.16, g: function () { var d = vide(0.3); souffle(d, 0, 0.18, 0.3, 'bp', 700, 3200, 1.4, 1, 0.08); return partiels(d, 0.07, 784, [[1, 0.5, 18], [1.5, 0.4, 20]], 1); } },
    ferme: { v: 0.15, g: function () { var d = vide(0.26); souffle(d, 0, 0.16, 0.3, 'bp', 3000, 600, 1.4, 2, 0.02); return partiels(d, 0.05, 587, [[1, 0.5, 22], [0.75, 0.4, 20]], 1); } },
    place: { v: 0.3, h: 0.05, g: function () { var d = vide(0.18); ton(d, 0, 0.1, 210, 120, 0.8, 's', 5); partiels(d, 0, 1, [[880, 0.4, 50], [1720, 0.25, 70]], 1); return partiels(d, 0.05, 1, [[1320, 0.3, 45]], 1); } },
    remove: { v: 0.24, h: 0.05, g: function () { var d = vide(0.22); ton(d, 0, 0.16, 520, 130, 0.6, 'c', 3); return souffle(d, 0.02, 0.18, 0.4, 'bp', 2600, 500, 1, 4); } },
    error: { v: 0.2, g: function () { var d = vide(0.26); ton(d, 0, 0.09, 196, 190, 0.7, 'c', 1); return ton(d, 0.12, 0.12, 156, 148, 0.7, 'c', 2); } },
    notif: { v: 0.2, g: function () { return notes(vide(0.8), 'mr', [[0, 79, 0.7], [0.1, 86, 0.8]]); } },
    photo: { v: 0.34, g: function () { var d = vide(0.5), i; souffle(d, 0, 0.022, 1, 'bp', 3200, 2400, 1, 3); partiels(d, 0, 1, [[1900, 0.4, 90]], 1); for (i = 0; i < 7; i++) souffle(d, 0.12 + i * 0.024, 0.014, 0.16, 'bp', 1600, 1900, 2, 3); souffle(d, 0.085, 0.03, 0.8, 'bp', 2000, 1500, 1, 4); return ton(d, 0.11, 0.2, 260, 420, 0.06, 'd', 1); } },
    /* argent et récompenses */
    coin: { v: 0.24, h: 0.03, g: function () { var d = vide(0.6); partiels(d, 0, 1245, [[1, 0.5, 16], [2.76, 0.25, 26], [5.1, 0.1, 40]], 1); return partiels(d, 0.065, 1661, [[1, 0.6, 9], [2.76, 0.25, 16], [5.1, 0.1, 30]], 1); } },
    pieces: { v: 0.26, n: 2, g: function () { var d = vide(1), i; for (i = 0; i < 11; i++) partiels(d, i * 0.055 + al1() * 0.04, 1900 + al1() * 1700, [[1, 0.5, 18 + al1() * 14], [2.61, 0.3, 34]], 0.4 + 0.5 * al1()); return d; } },
    buy: { v: 0.32, g: function () { var d = notes(vide(1.3), 'mr', [[0, 67, 0.5], [0.06, 71, 0.55], [0.12, 74, 0.6], [0.18, 79, 0.75]]); partiels(d, 0.24, 1568, [[1, 0.35, 8], [2.76, 0.2, 14], [5.1, 0.08, 24]], 1); return partiels(d, 0.3, 2093, [[1, 0.35, 6], [2.76, 0.15, 12]], 1); } },
    research: { v: 0.3, g: function () { return echoSec(notes(vide(1.3), 'pl', [[0, 69, 0.5], [0.09, 76, 0.55], [0.18, 81, 0.6], [0.27, 88, 0.6]]), 0.18, 0.35); } },
    level: { v: 0.4, p: 2, g: function () { var d = notes(vide(2), 'cu', [[0, 67, 0.45, 0.1], [0.12, 67, 0.4, 0.08], [0.22, 72, 0.5, 0.16], [0.4, 76, 0.45, 0.9], [0.4, 72, 0.4, 0.9], [0.4, 79, 0.45, 0.9], [0.4, 60, 0.4, 0.9]]); notes(d, 'clo', [[0.4, 84, 0.35], [0.5, 88, 0.3], [0.6, 91, 0.3], [0.7, 96, 0.3]]); notes(d, 'cr', [[0.4, 60, 0.22]]); return fondu(d, 0.5); } },
    victoire: { v: 0.42, p: 2, g: function () { var d = notes(vide(3.2), 'cu', [[0, 62, 0.4, 0.14], [0.16, 66, 0.4, 0.14], [0.32, 69, 0.45, 0.3], [0.64, 67, 0.4, 0.14], [0.8, 71, 0.45, 0.3], [1.12, 74, 0.5, 1.4], [1.12, 69, 0.4, 1.4], [1.12, 66, 0.4, 1.4], [1.12, 50, 0.45, 1.4]]); notes(d, 'to', [[0.96, 60, 0.4], [1.04, 57, 0.45]]); notes(d, 'gm', [[0, 60, 0.4], [0.32, 60, 0.4], [1.12, 60, 0.6]]); notes(d, 'clo', [[1.2, 86, 0.25], [1.32, 90, 0.25], [1.44, 93, 0.25], [1.56, 98, 0.25]]); notes(d, 'cr', [[1.12, 60, 0.25]]); return fondu(d, 0.6); } },
    clear: { v: 0.32, g: function () { return echoSec(notes(vide(1.8), 'vb', [[0, 67, 0.4], [0.1, 74, 0.4], [0.2, 76, 0.45], [0.34, 83, 0.5]]), 0.21, 0.28); } },
    checkpoint: { v: 0.26, g: function () { return notes(vide(0.8), 'clo', [[0, 81, 0.5], [0.075, 88, 0.65]]); } },
    confettis: { v: 0.32, p: 2, g: function () { var d = vide(1.5), i; souffle(d, 0, 0.05, 1, 'bp', 900, 600, 0.8, 4); ton(d, 0, 0.07, 300, 90, 0.7, 's', 5); for (i = 0; i < 60; i++) souffle(d, 0.06 + Math.pow(al1(), 1.4) * 1.3, 0.012 + 0.02 * al1(), 0.1 + 0.16 * al1(), 'bp', 3000 + 4000 * al1(), 4000, 1.6, 3); ton(d, 0.1, 0.32, 420, 880, 0.12, 'c', 0.5); return d; } },
    mission: { v: 0.36, p: 2, g: function () { var d = notes(vide(1.9), 'cu', [[0, 57, 0.45, 0.12], [0.15, 64, 0.45, 0.12], [0.3, 69, 0.5, 0.7], [0.3, 60, 0.4, 0.7], [0.3, 45, 0.45, 0.8]]); notes(d, 'gm', [[0, 60, 0.5], [0.15, 60, 0.4], [0.3, 60, 0.6]]); notes(d, 'cr', [[0.3, 60, 0.2]]); return fondu(d, 0.4); } },
    fail: { v: 0.34, p: 2, g: function () { var d = notes(vide(2.2), 'tp', [[0, 67, 0.5, 0.26], [0.32, 66, 0.5, 0.26], [0.64, 65, 0.5, 0.26]]), o = onde(mtof(64), 0.95, 'sourdine', 'mi', null, function (t) { return Math.min(1, t / 0.03) * Math.exp(-t * 1.1); }, [0], [4, 0.028]); for (var i = 0; i < o.length; i++) d[Math.floor(0.96 * SR) + i] += o[i] * 0.4; notes(d, 'bc', [[0.96, 40, 0.5]]); return d; } },
    bad: { v: 0.4, p: 2, g: function () { var d = vide(1.6); ton(d, 0, 1.3, 98, 41, 0.8, 'd', 3.5); notes(d, 'cu', [[0, 58, 0.32, 0.5], [0, 61, 0.3, 0.5], [0, 52, 0.35, 0.5]]); ton(d, 0, 0.4, 80, 36, 0.8, 's', 5); return souffle(d, 0, 0.9, 0.3, 'lp', 1800, 200, 0.7, 5); } },
    star: { v: 0.3, p: 2, g: function () { var d = vide(0.7); ton(d, 0, 0.13, 740, 730, 0.5, 'c', 1); ton(d, 0.15, 0.13, 554, 545, 0.5, 'c', 1); ton(d, 0.3, 0.26, 740, 725, 0.5, 'c', 3); return ton(d, 0, 0.3, 90, 45, 0.5, 's', 5); } },
    alert: { v: 0.3, p: 2, g: function () { var d = vide(0.75), i; for (i = 0; i < 3; i++) { ton(d, i * 0.16, 0.12, 620, 830, 0.5, 'c', 1.5); ton(d, i * 0.16, 0.12, 932, 1245, 0.2, 's', 1.5); } return ton(d, 0, 0.35, 85, 42, 0.5, 's', 5); } },
    /* bagarre et armes */
    punch: { v: 0.52, n: 3, h: 0.08, g: function () { var d = vide(0.24); ton(d, 0, 0.13, 170 + 30 * al(), 52, 1, 's', 5); souffle(d, 0, 0.05, 0.8, 'bp', 1300 + 300 * al(), 500, 0.9, 5); return souffle(d, 0.004, 0.18, 0.25, 'lp', 700, 250, 0.7, 5); } },
    coup: { v: 0.5, n: 2, h: 0.08, g: function () { var d = vide(0.3); ton(d, 0, 0.12, 220, 70, 0.9, 's', 5); partiels(d, 0, 1, [[410, 0.6, 30], [930, 0.35, 45]], 1); return souffle(d, 0, 0.05, 0.7, 'bp', 1900, 900, 1, 5); } },
    swing: { v: 0.2, n: 2, h: 0.12, g: function () { return souffle(vide(0.24), 0, 0.22, 1, 'bp', 600, 2400, 1.3, 2.5, 0.09); } },
    shot: { v: 0.6, n: 3, h: 0.05, g: function () { var d = vide(0.75); souffle(d, 0, 0.03, 1, 'hp', 1800, 1200, 0.7, 4); souffle(d, 0, 0.14, 1, 'bp', 1500, 420, 0.6, 6); ton(d, 0, 0.12, 210, 48, 0.9, 's', 5); souffle(d, 0.03, 0.68, 0.22, 'lp', 1700, 280, 0.7, 6); return sature(d, 1.6); } },
    rafale: { v: 0.44, n: 3, h: 0.07, g: function () { var d = vide(0.34); souffle(d, 0, 0.02, 1, 'hp', 2300, 1600, 0.7, 4); souffle(d, 0, 0.09, 0.9, 'bp', 1900, 600, 0.7, 6); ton(d, 0, 0.07, 240, 70, 0.7, 's', 5); souffle(d, 0.02, 0.3, 0.14, 'lp', 1800, 400, 0.7, 6); return sature(d, 1.5); } },
    copshot: { v: 0.34, n: 2, h: 0.07, g: function () { var d = vide(0.6); souffle(d, 0, 0.1, 1, 'bp', 1100, 420, 0.7, 6); ton(d, 0, 0.1, 170, 50, 0.6, 's', 5); return souffle(d, 0.04, 0.54, 0.28, 'lp', 1100, 220, 0.7, 5); } },
    ricochet: { v: 0.2, n: 2, h: 0.12, g: function () { var d = vide(0.4); partiels(d, 0, 1, [[2700, 0.4, 60], [4100, 0.3, 80]], 1); return ton(d, 0.01, 0.34, 2900, 900, 0.35, 's', 4); } },
    empty: { v: 0.2, g: function () { return partiels(vide(0.06), 0, 1, [[1850, 0.6, 110], [3300, 0.4, 150], [700, 0.3, 90]], 1); } },
    recharge: { v: 0.26, g: function () { var d = vide(0.5); [[0, 1500], [0.17, 1150], [0.32, 1900]].forEach(function (x) { partiels(d, x[0], x[1], [[1, 0.6, 80], [1.9, 0.35, 110]], 1); souffle(d, x[0], 0.03, 0.5, 'bp', 2600, 1900, 1, 4); }); return d; } },
    tower: { v: 0.12, h: 0.08, g: function () { var d = vide(0.12); ton(d, 0, 0.09, 520, 980, 0.6, 'c', 3); return souffle(d, 0, 0.05, 0.3, 'bp', 2500, 1500, 1, 4); } },
    roulade: { v: 0.36, h: 0.06, g: function () { var d = vide(0.55); souffle(d, 0, 0.42, 0.5, 'bp', 900, 1500, 0.7, 2, 0.12); ton(d, 0.06, 0.12, 115, 60, 0.8, 's', 5); ton(d, 0.3, 0.12, 95, 52, 0.7, 's', 5); return souffle(d, 0.3, 0.2, 0.5, 'bp', 1800, 700, 0.8, 5); } },
    saut: { v: 0.22, h: 0.06, g: function () { return souffle(vide(0.2), 0, 0.18, 1, 'bp', 500, 1500, 1, 3, 0.05); } },
    /* chocs */
    crash: { v: 0.6, n: 3, h: 0.07, p: 2, g: function () { var d = vide(1); ton(d, 0, 0.2, 120, 38, 1, 's', 5); souffle(d, 0, 0.24, 1, 'lp', 2600, 300, 0.8, 5); tole(d, 0, 0.55); tole(d, 0.045, 0.3); return verre(d, 0.05, 9, 0.5, 0.16); } },
    tole: { v: 0.42, n: 3, h: 0.1, g: function () { var d = vide(0.7); ton(d, 0, 0.09, 160, 70, 0.6, 's', 5); tole(d, 0, 0.7); tole(d, 0.07, 0.35, 340); return souffle(d, 0, 0.3, 0.5, 'bp', 1500, 600, 1.4, 5); } },
    verre: { v: 0.32, n: 2, h: 0.06, g: function () { return verre(vide(1), 0, 34, 0.7, 0.6); } },
    boom: { v: 0.85, n: 2, h: 0.05, p: 2, g: function () { var d = vide(2.6), i; ton(d, 0, 0.9, 95, 26, 1, 's', 4.5); souffle(d, 0, 0.05, 0.9, 'hp', 1200, 800, 0.7, 4); souffle(d, 0, 2.5, 1.3, 'lp', 1700, 90, 0.7, 5.5); souffle(d, 0.1, 1.6, 0.4, 'bp', 480, 160, 0.8, 4); for (i = 0; i < 9; i++) tole(d, 0.25 + al1() * 1.3, 0.05, 300 + al1() * 500); return sature(d, 1.7); } },
    eau: { v: 0.42, n: 2, h: 0.08, g: function () { var d = vide(1.2), i; souffle(d, 0, 0.6, 1, 'bp', 700, 2600, 0.6, 4, 0.02); ton(d, 0, 0.16, 190, 60, 0.6, 's', 5); souffle(d, 0.18, 0.95, 0.35, 'hp', 2200, 3800, 0.7, 4, 0.15); for (i = 0; i < 12; i++) { var t = 0.2 + al1() * 0.8, f = 350 + al1() * 700; ton(d, t, 0.05, f, f * 1.7, 0.16, 's', 3); } return d; } },
    /* véhicules */
    door: { v: 0.42, h: 0.05, g: function () { var d = vide(0.42); partiels(d, 0, 1, [[1250, 0.3, 90], [2100, 0.2, 120]], 1); ton(d, 0.075, 0.14, 135, 62, 1, 's', 5); souffle(d, 0.075, 0.09, 0.7, 'bp', 700, 350, 0.8, 5); return partiels(d, 0.1, 1, [[420, 0.25, 40], [980, 0.15, 60]], 1); } },
    nitro: { v: 0.42, h: 0.04, g: function () { var d = vide(1.1); souffle(d, 0, 1.05, 1, 'bp', 900, 5200, 0.8, 2.5, 0.05); ton(d, 0, 0.8, 90, 210, 0.45, 'd', 2.5); return ton(d, 0, 0.12, 170, 60, 0.7, 's', 5); } },
    pschit: { v: 0.17, h: 0.1, g: function () { return souffle(vide(0.24), 0, 0.22, 1, 'bp', 3800, 1500, 1.2, 4, 0.01); } },
    retour: { v: 0.26, n: 2, h: 0.1, g: function () { var d = vide(0.24), i; for (i = 0; i < 3; i++) { var t = i * 0.05 + al1() * 0.02; ton(d, t, 0.05, 160, 70, 0.7, 's', 5); souffle(d, t, 0.03, 0.8, 'bp', 1100, 700, 0.9, 4); } return d; } },
    freinair: { v: 0.2, h: 0.06, g: function () { return souffle(vide(0.6), 0, 0.55, 1, 'hp', 2600, 4200, 0.8, 4, 0.02); } },
    horn: { v: 0.24, g: function () { var d = corne(415, 0.42), b = corne(523, 0.42); for (var i = 0; i < d.length; i++) d[i] += b[i]; return d; } },
    horncamion: { v: 0.32, g: function () { var d = corne(147, 0.75, 'scie'), b = corne(185, 0.75, 'scie'), c = corne(220, 0.75, 'mi'); for (var i = 0; i < d.length; i++) d[i] += b[i] + c[i]; return filtre(d, 'lp', 1700, 0.8); } },
    hornmoto: { v: 0.2, g: function () { return corne(622, 0.28, 'carre', 4); } },
    hornbateau: { v: 0.34, g: function () { var d = corne(110, 1.3, 'mi', 0.6), b = corne(165, 1.3, 'mi', 0.6); for (var i = 0; i < d.length; i++) d[i] += b[i] * 0.6; return filtre(d, 'lp', 900, 0.9); } },
    /* pas selon le sol */
    pas_bitume: { v: 0.17, n: 4, h: 0.08, p: 0, g: pasSol(0.8, 1700, 1100, 1.1, 0.075, 0.5) },
    pas_herbe: { v: 0.15, n: 4, h: 0.1, p: 0, g: pasSol(0.9, 3100, 4600, 0.7, 0.13, 0.28) },
    pas_dalle: { v: 0.17, n: 4, h: 0.07, p: 0, g: function () { var d = pasSol(0.5, 2100, 1500, 1.5, 0.06, 0.45)(); return partiels(d, 0, 1, [[1180, 0.22, 90]], 1); } },
    pas_sable: { v: 0.15, n: 3, h: 0.1, p: 0, g: pasSol(0.9, 1300, 2600, 0.6, 0.16, 0.2) },
    pas_bois: { v: 0.19, n: 4, h: 0.07, p: 0, g: function () { var d = pasSol(0.35, 1200, 800, 1, 0.06, 0.4)(); return partiels(d, 0, 1, [[230, 0.6, 34], [515, 0.35, 48]], 1); } },
    pas_eau: { v: 0.2, n: 3, h: 0.1, p: 0, g: function () { var d = vide(0.3); souffle(d, 0, 0.26, 0.9, 'bp', 1100, 3200, 0.7, 4, 0.02); return ton(d, 0.05, 0.05, 420, 760, 0.25, 's', 3); } },
    /* vie de la ville (canal ambiance) */
    oiseau: { v: 0.1, n: 4, h: 0.12, p: 0, a: 1, g: function () { var d = vide(1.1), n = 3 + Math.floor(al1() * 4), f = 2600 + al1() * 1500, i, t = 0; for (i = 0; i < n; i++) { var u = 0.05 + al1() * 0.07; ton(d, t, u, f * (0.9 + 0.3 * al1()), f * (0.85 + 0.5 * al1()), 0.5, 's', 0.6); t += u + 0.03 + al1() * 0.08; } return d; } },
    mouette: { v: 0.13, n: 3, h: 0.08, p: 0, a: 1, g: function () { var d = vide(1.7), n = 2 + Math.floor(al1() * 3), t = 0; for (var i = 0; i < n; i++) { var f = 1050 + al1() * 250; ton(d, t, 0.09, f * 0.8, f * 1.35, 0.4, 'c', 0); ton(d, t + 0.085, 0.24, f * 1.35, f * 0.82, 0.45, 'c', 1.2); t += 0.36 + al1() * 0.12; } return filtre(d, 'bp', 1900, 0.8); } },
    chien: { v: 0.1, n: 2, h: 0.08, p: 0, a: 1, g: function () { var d = vide(0.9), i; for (i = 0; i < 2; i++) { ton(d, i * 0.32, 0.13, 520, 330, 0.7, 'd', 3); souffle(d, i * 0.32, 0.12, 0.5, 'bp', 1100, 700, 1.2, 4); } return filtre(d, 'lp', 1100, 0.7); } },
    klaxonloin: { v: 0.075, n: 2, h: 0.12, p: 0, a: 1, g: function () { var d = vide(1), a = corne(392, 0.22), b = corne(494, 0.22), i, j, n = 1 + Math.floor(al1() * 2); for (j = 0; j <= n; j++) for (i = 0; i < a.length; i++) d[Math.floor(j * 0.3 * SR) + i] += a[i] + b[i]; return filtre(d, 'lp', 850, 0.7); } },
    corneport: { v: 0.17, h: 0.05, p: 0, a: 1, g: function () { var d = onde(82, 2.6, 'mi', 'doux', null, function (t) { return Math.min(1, t / 0.25) * Math.min(1, (2.6 - t) / 0.7); }, [0, 0.5]); return filtre(d, 'lp', 420, 0.8); } },
    sireneloin: { v: 0.075, h: 0.05, p: 0, a: 1, g: function () { var d = vide(5.5), i, ph = 0; for (i = 0; i < d.length; i++) { var t = i / SR; ph += (t % 1.1 < 0.55 ? 440 : 587) * (1 - t * 0.006) / SR; d[i] = Math.sin(PI2 * ph) * Math.sin(Math.PI * t / 5.5); } return filtre(d, 'lp', 900, 0.7); } },
    accroche: { v: 0.14, n: 2, h: 0.1, g: function () { var d = vide(0.9); souffle(d, 0, 0.85, 0.7, 'bp', 1100, 2300, 1.2, 1, 0.1); ton(d, 0.05, 0.35, 700, 2400, 0.16, 's', 1); return ton(d, 0.42, 0.4, 2100, 500, 0.14, 's', 1); } }
  };
  FX.tonnerre = { v: 0.75, n: 2, h: 0.1, p: 2, g: function () { var d = vide(4.2), i; souffle(d, 0, 0.25, 0.5, 'bp', 1400, 500, 0.6, 4, 0.01); for (i = 0; i < 6; i++) souffle(d, i * 0.32 + al1() * 0.25, 1.6, 0.9 - i * 0.1, 'lp', 420 - i * 45, 70, 0.8, 4, 0.05); return d; } };

  /* ================= 7 bis. rue, île, usine, défense, scène =================
   * Même principe que FX. z : son compté dans la mémoire (oublié s'il ne sert plus) · sr : fréquence propre aux sons longs. */
  /* Voix inventée, sans mot : une note glissée (H : hauteurs en Hz) à travers deux résonances (V : [grave, aigu] par étape). */
  function voyelle(d, t0, dur, H, V, amp, souf) {
    var i0 = Math.floor(t0 * SR), n = Math.min(d.length - i0, Math.floor(dur * SR)), s = new Float32Array(n), ta = table('scie', Math.max.apply(null, H), SR), ph = 0, i;
    function entre(L, u, c) { var x = borne(u, 0, 0.9999) * (L.length - 1), k = Math.floor(x), a = L[k], b = L[k + 1] == null ? a : L[k + 1]; if (c != null) { a = a[c]; b = b[c]; } return a + (b - a) * (x - k); }
    for (i = 0; i < n; i++) { var u = i / n; ph += entre(H, u) * (1 + 0.012 * Math.sin(i / SR * 36)) * 1024 / SR; if (ph >= 1024) ph -= 1024; s[i] = (ta[ph | 0] + al() * (souf || 0.05)) * Math.min(1, u * 9, (1 - u) * 5); }
    var a = filtre(new Float32Array(s), 'bp', function (u) { return entre(V, u, 0); }, 5), b = filtre(s, 'bp', function (u) { return entre(V, u, 1); }, 8);
    for (i = 0; i < n; i++) d[i0 + i] += (a[i] + b[i] * 0.6) * amp; return d;
  }
  function bois(d, t0, f, amp) { partiels(d, t0, f, [[1, 0.8, 30], [2.24, 0.4, 44], [3.7, 0.2, 70]], amp); return souffle(d, t0, 0.03, amp * 0.4, 'bp', 1400, 900, 1, 5); }
  function un(L) { return L[Math.floor(al1() * L.length * 0.9999)]; }
  var FXN = {
    /* interface : information, retour en arrière */
    nav: { v: 0.17, g: function () { return notes(vide(0.8), 'vb', [[0, 76, 0.45], [0.085, 83, 0.55]]); } },
    retour: { v: 0.15, g: function () { return notes(vide(0.4), 'mr', [[0, 74, 0.6], [0.065, 67, 0.6]]); } },
    /* rue */
    klaxonrue: { v: 0.23, n: 6, h: 0.04, g: function () { var f = 300 + 230 * al1(), r = un([1.19, 1.26, 1.335, 1.5]), ti = un(['mi', 'creux', 'mi']), L = un([[0.3], [0.1, 0.24], [0.5], [0.09, 0.09, 0.2]]), d = vide(1.1), t = 0; L.forEach(function (x) { [f, f * r].forEach(function (h) { var c = corne(h, x, ti), i0 = Math.floor(t * SR); for (var i = 0; i < c.length && i0 + i < d.length; i++) d[i0 + i] += c[i]; }); t += x + 0.08; }); return d; } },
    crieur: { v: 0.15, n: 4, h: 0.08, p: 0, a: 1, g: function () { var d = vide(1.2), f = 150 + 130 * al1(), k = 2 + Math.floor(al1() * 2), t = 0, i; for (i = 0; i < k; i++) { var u = i === k - 1 ? 0.42 : 0.16; voyelle(d, t, u, [f, f * (1.2 + 0.2 * al1()), f * 0.92], [un([[700, 1200], [520, 1800], [450, 900]]), un([[620, 1350], [430, 1900]])], 1); t += u + 0.05; } return d; } },
    caisse: { v: 0.2, n: 3, h: 0.1, p: 0, a: 1, g: function () { var d = vide(0.5), i, t = 0; for (i = 0; i < 3; i++) { bois(d, t, 170 + 90 * al1(), 0.9 - i * 0.25); t += 0.05 + 0.09 * al1(); } return souffle(d, 0.02, 0.3, 0.12, 'bp', 1800, 900, 0.8, 3); } },
    balance: { v: 0.09, n: 2, h: 0.08, p: 0, a: 1, g: function () { var d = vide(0.8), i; for (i = 0; i < 5; i++) partiels(d, i * 0.06 + al1() * 0.05, 1900 + al1() * 1500, [[1, 0.5, 15 + al1() * 12], [2.7, 0.25, 34]], 0.4 + 0.5 * al1()); return d; } },
    sacpapier: { v: 0.1, n: 2, h: 0.1, p: 0, a: 1, g: function () { var d = vide(0.8), i; for (i = 0; i < 26; i++) souffle(d, al1() * 0.72, 0.012 + 0.03 * al1(), 0.2 + 0.6 * al1(), 'bp', 2600 + 2600 * al1(), 3400, 1.1, 4, 0.003); return d; } },
    bac: { v: 0.17, n: 3, h: 0.08, p: 0, a: 1, g: function () { var d = vide(1.2), i, t = 0; for (i = 0; i < 4; i++) { ton(d, t, 0.13, 130 + 40 * al(), 62, 0.8 - i * 0.14, 's', 5); tole(d, t, 0.32 - i * 0.05, 170 + 90 * al1()); t += 0.11 + 0.14 * al1(); } return filtre(souffle(d, 0.05, 0.6, 0.3, 'bp', 1200, 500, 0.8, 4), 'lp', 3200, 0.6); } },
    verin: { v: 0.11, h: 0.06, p: 0, a: 1, g: function () { var d = vide(2); ton(d, 0, 1.6, 118, 176, 0.5, 'd', 0.3); ton(d, 0, 1.6, 236, 352, 0.2, 's', 0.3); souffle(d, 0, 1.6, 0.35, 'bp', 700, 1500, 1.4, 0.4, 0.2); souffle(d, 1.58, 0.36, 0.7, 'bp', 3000, 1300, 1, 4, 0.01); ton(d, 1.55, 0.12, 110, 55, 0.8, 's', 5); return filtre(d, 'lp', 2400, 0.6); } },
    jappe: { v: 0.17, n: 4, h: 0.1, p: 0, a: 1, g: function () { var d = vide(0.8), n = 1 + Math.floor(al1() * 2.99), f = 330 + 330 * al1(), i; for (i = 0; i < n; i++) { voyelle(d, i * 0.21, 0.13, [f * 1.1, f * 1.5, f * 0.8], [[620, 1350], [900, 1700], [600, 1200]], 1, 0.35); souffle(d, i * 0.21, 0.06, 0.12, 'bp', 1500, 900, 1, 4, 0.008); } return d; } },
    halete: { v: 0.07, h: 0.08, p: 0, a: 1, g: function () { var d = vide(1.5), i; for (i = 0; i < 6; i++) { souffle(d, i * 0.23, 0.1, 0.8, 'bp', 1500, 1900, 1.4, 1.5, 0.04); souffle(d, i * 0.23 + 0.115, 0.1, 0.45, 'bp', 2300, 1700, 1.4, 1.5, 0.04); } return d; } },
    miaou: { v: 0.09, n: 3, h: 0.08, p: 0, a: 1, g: function () { var f = 480 + 170 * al1(), u = 0.5 + 0.35 * al1(); return voyelle(vide(u + 0.05), 0, u, [f, f * 1.38, f * 1.25, f * 0.82], [[420, 2300], [950, 1900], [850, 1500], [430, 1000]], 1, 0.03); } },
    ouvrepluie: { v: 0.15, n: 2, h: 0.1, p: 0, a: 1, g: function () { var d = vide(0.4); partiels(d, 0, 1, [[1700, 0.3, 90]], 1); souffle(d, 0.03, 0.14, 0.9, 'bp', 420, 1500, 0.8, 2, 0.05); ton(d, 0.14, 0.12, 190, 85, 0.8, 's', 5); return souffle(d, 0.15, 0.16, 0.35, 'bp', 1500, 700, 0.9, 5, 0.004); } },
    /* île, vol, parachute, tremplins */
    oiseauile: { v: 0.06, n: 5, h: 0.1, p: 0, a: 1, g: function () { var d = vide(1.5), f = 1500 + al1() * 1500, k = Math.floor(al1() * 3), i; if (k === 0) for (i = 0; i < 9; i++) ton(d, i * 0.062, 0.045, f * (i % 2 ? 1.12 : 1), f * (i % 2 ? 1.05 : 1.08), 0.5, 's', 0.8); else if (k === 1) { ton(d, 0, 0.3, f, f * 1.45, 0.5, 's', 0.4); ton(d, 0.36, 0.42, f * 1.5, f * 0.95, 0.5, 's', 1); } else for (i = 0; i < 3; i++) { ton(d, i * 0.4, 0.09, f * 0.8, f * 1.2, 0.5, 's', 0.4); ton(d, i * 0.4 + 0.12, 0.17, f * 1.25, f * 0.9, 0.5, 's', 1); } return d; } },
    ressac: { v: 0.1, n: 2, h: 0.08, p: 0, a: 1, sr: 16000, g: function () { var d = vide(4.4, 16000); souffle(d, 0, 2.2, 0.75, 'lp', 300, 1500, 0.6, 1.2, 1.1, 16000); souffle(d, 0.9, 3.3, 0.8, 'bp', 2600, 900, 0.5, 3.2, 0.5, 16000); return fondu(d, 0.8, 16000); } },
    hauban: { v: 0.06, n: 3, h: 0.1, p: 0, a: 1, g: function () { var d = vide(1), n = 2 + Math.floor(al1() * 3), t = 0, i; for (i = 0; i < n; i++) { partiels(d, t, 1250 + 500 * al1(), [[1, 0.6, 11], [2.71, 0.3, 19], [4.9, 0.1, 30]], 1 - i * 0.2); t += 0.12 + 0.17 * al1(); } return d; } },
    poule: { v: 0.08, n: 3, h: 0.08, p: 0, a: 1, g: function () { var d = vide(1.3), i, t = 0; for (i = 0; i < 4; i++) { var u = i === 3 ? 0.26 : 0.07; voyelle(d, t, u, i === 3 ? [430, 720, 560] : [460, 400], [[650, 1500], [900, 1900]], 1, 0.2); t += u + 0.09 + 0.09 * al1(); } return d; } },
    clocher: { v: 0.2, h: 0, p: 0, a: 1, sr: 16000, g: function () { var d = partiels(vide(4.8, 16000), 0, 349, [[0.5, 0.45, 0.9], [1, 0.8, 1.2], [1.19, 0.5, 1.7], [1.5, 0.3, 2.2], [2, 0.6, 2.4], [2.52, 0.22, 4], [3.01, 0.2, 5], [4.1, 0.12, 8]], 0.6, 16000); return fondu(souffle(d, 0, 0.03, 0.12, 'bp', 1800, 1400, 1, 5, 0.002, 16000), 1.2, 16000); } },
    anneau: { v: 0.2, g: function () { var d = vide(1); souffle(d, 0, 0.5, 0.45, 'bp', 700, 3600, 1.3, 1.5, 0.12); partiels(d, 0.1, 1319, [[1, 0.3, 5], [1.5, 0.3, 6], [2, 0.22, 7], [3, 0.12, 10]], 1); return fondu(d, 0.2); } },
    decolle: { v: 0.3, h: 0.03, p: 2, g: function () { var d = vide(2); souffle(d, 0, 1.9, 0.8, 'bp', 380, 1900, 0.7, 1.6, 0.35); ton(d, 0, 1.5, 78, 150, 0.45, 'd', 1.5); return notes(d, 'np', [[0.25, 62, 0.16, 1], [0.4, 69, 0.16, 0.9], [0.55, 74, 0.18, 0.9]]); } },
    amerrit: { v: 0.34, h: 0.05, p: 2, g: function () { var d = vide(2.1), i; ton(d, 0, 0.22, 130, 48, 0.8, 's', 5); souffle(d, 0, 0.5, 0.9, 'bp', 520, 1900, 0.6, 3, 0.03); souffle(d, 0.2, 1.8, 0.65, 'bp', 2100, 900, 0.5, 3.4, 0.25); for (i = 0; i < 14; i++) { var t = 0.35 + al1() * 1.3, f = 300 + al1() * 600; ton(d, t, 0.05, f, f * 1.6, 0.09, 's', 3); } return fondu(d, 0.4); } },
    atterrit: { v: 0.33, h: 0.05, p: 2, g: function () { var d = vide(1.3); [0, 0.19].forEach(function (t, i) { ton(d, t, 0.14, 120 - i * 15, 48, 0.9 - i * 0.3, 's', 5); souffle(d, t, 0.13, 0.5 - i * 0.15, 'bp', 1900, 1100, 2.2, 3, 0.004); }); return souffle(d, 0.2, 1, 0.3, 'lp', 900, 260, 0.7, 3, 0.1); } },
    voile: { v: 0.32, h: 0.04, p: 2, g: function () { var d = vide(1.7), i; souffle(d, 0, 0.22, 0.45, 'bp', 1800, 3800, 1, 1, 0.12); ton(d, 0.24, 0.3, 125, 44, 1, 's', 4.5); souffle(d, 0.23, 0.35, 0.9, 'bp', 900, 380, 0.7, 4, 0.006); for (i = 0; i < 6; i++) souffle(d, 0.48 + i * 0.13 + al1() * 0.04, 0.1, 0.34 - i * 0.045, 'bp', 620, 420, 1, 3, 0.02); return souffle(d, 0.4, 1.25, 0.16, 'bp', 1200, 700, 0.8, 1.5, 0.2); } },
    poseok: { v: 0.3, g: function () { var d = vide(1.2); ton(d, 0, 0.12, 115, 58, 0.7, 's', 5); souffle(d, 0, 0.16, 0.4, 'bp', 1500, 800, 0.8, 4, 0.004); souffle(d, 0.12, 0.8, 0.28, 'bp', 1500, 420, 0.8, 2.5, 0.15); return notes(d, 'vb', [[0.1, 71, 0.22], [0.2, 78, 0.25]]); } },
    largue: { v: 0.26, h: 0.03, g: function () { var d = vide(1.5); partiels(d, 0, 1, [[640, 0.4, 40], [1380, 0.25, 60]], 1); ton(d, 0, 0.1, 150, 80, 0.7, 's', 5); return ton(d, 0.12, 1.3, 1500, 420, 0.2, 's', 1.2); } },
    colis: { v: 0.3, h: 0.07, g: function () { var d = vide(0.6); ton(d, 0, 0.18, 140, 50, 1, 's', 5); bois(d, 0.005, 240, 0.5); return souffle(d, 0.02, 0.4, 0.4, 'bp', 1100, 420, 0.7, 4, 0.01); } },
    envol: { v: 0.32, h: 0.05, g: function () { var d = vide(1); ton(d, 0, 0.1, 105, 60, 0.7, 's', 5); partiels(d, 0, 1, [[310, 0.25, 26], [720, 0.12, 40]], 1); return souffle(d, 0.03, 0.9, 0.7, 'bp', 480, 2100, 0.9, 1.4, 0.2); } },
    recep: { v: 0.36, n: 2, h: 0.07, p: 2, g: function () { var d = vide(0.9); ton(d, 0, 0.24, 118, 40, 1, 's', 4.5); souffle(d, 0, 0.1, 0.6, 'bp', 900, 420, 0.8, 5, 0.003); tole(d, 0.02, 0.16, 150); [0.2, 0.36, 0.5].forEach(function (t, i) { ton(d, t, 0.09, 300 - i * 30, 360 - i * 30, 0.1 - i * 0.025, 's', 2); }); return souffle(d, 0.05, 0.3, 0.3, 'bp', 1700, 1100, 2.4, 3, 0.02); } },
    /* usine */
    vente: { v: 0.1, n: 5, g: function () { var f = un([67, 69, 72, 74, 76, 79]); return partiels(notes(vide(0.6), 'mr', [[0, f, 0.6]]), 0.03, mtof(f + 24), [[1, 0.16, 12], [2.76, 0.05, 24]], 1); } },
    pose_tapis: { v: 0.17, n: 4, h: 0.08, g: function () { var d = vide(0.2); ton(d, 0, 0.05, 260, 170, 0.5, 's', 5); partiels(d, 0, 1, [[980 + 200 * al1(), 0.35, 60], [2100, 0.12, 90]], 1); return souffle(d, 0.015, 0.09, 0.2, 'bp', 1500, 2400, 1.4, 3, 0.01); } },
    pose_machine: { v: 0.34, n: 2, h: 0.05, g: function () { var d = vide(0.6); ton(d, 0, 0.18, 128, 52, 1, 's', 5); tole(d, 0.01, 0.2, 190); [0.17, 0.26].forEach(function (t) { partiels(d, t, 1450, [[1, 0.2, 70], [1.6, 0.12, 90]], 1); }); return souffle(d, 0.03, 0.2, 0.25, 'bp', 1300, 700, 0.9, 4, 0.006); } },
    pose_energie: { v: 0.28, g: function () { var d = vide(0.9); ton(d, 0, 0.16, 120, 55, 0.9, 's', 5); ton(d, 0.12, 0.6, 90, 200, 0.24, 'd', 0.8); return partiels(d, 0.5, 880, [[1, 0.18, 12], [1.5, 0.14, 14]], 1); } },
    baisse: { v: 0.2, g: function () { var d = vide(1.2); ton(d, 0, 1.1, 230, 58, 0.6, 'd', 1.6); return filtre(ton(d, 0, 1.1, 463, 117, 0.2, 's', 1.6), 'lp', 1300, 0.7); } },
    relance: { v: 0.18, g: function () { var d = vide(1); ton(d, 0, 0.8, 70, 220, 0.5, 'd', 0.8); filtre(d, 'lp', 1300, 0.7); return partiels(d, 0.6, 988, [[1, 0.16, 12]], 1); } },
    m_papier: { v: 0.1, n: 2, h: 0.08, p: 0, a: 1, g: function () { var d = vide(0.5), i; for (i = 0; i < 4; i++) { souffle(d, i * 0.1, 0.07, 0.6, 'bp', 1500, 2700, 1.2, 1.5, 0.02); ton(d, i * 0.1 + 0.06, 0.03, 190, 130, 0.3, 's', 5); } return d; } },
    m_presse: { v: 0.14, n: 2, h: 0.08, p: 0, a: 1, g: function () { var d = vide(0.6); souffle(d, 0, 0.13, 0.4, 'bp', 2200, 1200, 1, 2, 0.03); ton(d, 0.14, 0.17, 125, 56, 1, 's', 5); partiels(d, 0.14, 330, [[1, 0.2, 24], [2.3, 0.1, 34]], 1); return souffle(d, 0.26, 0.24, 0.3, 'bp', 1700, 2600, 1, 3, 0.02); } },
    m_verre: { v: 0.07, n: 2, h: 0.08, p: 0, a: 1, g: function () { var d = vide(0.8), f = 1500 + 500 * al1(); souffle(d, 0, 0.3, 0.12, 'bp', 900, 1700, 2, 1, 0.1); partiels(d, 0.24, f, [[1, 0.5, 9], [2.32, 0.2, 15]], 1); return partiels(d, 0.34, f * 1.19, [[1, 0.3, 10]], 1); } },
    m_puce: { v: 0.06, n: 3, h: 0.05, p: 0, a: 1, g: function () { var d = vide(0.5), i, f = un([660, 740, 880]); for (i = 0; i < 4; i++) ton(d, i * 0.08, 0.05, f * un([1, 1.25, 1.5]), f, 0.5, 's', 2); return d; } },
    /* défense */
    pose_tour: { v: 0.32, n: 2, h: 0.05, g: function () { var d = vide(0.6); ton(d, 0, 0.14, 150, 62, 0.9, 's', 5); bois(d, 0.005, 210, 0.4); return notes(d, 'mr', [[0.1, 72, 0.25], [0.17, 79, 0.28]]); } },
    vague: { v: 0.25, p: 2, g: function () { var d = vide(3.4), t, i = 0; for (t = 0; t < 2.75; t += 0.172) { var k = 0.25 + 0.6 * t / 2.75; ton(d, t, 0.15, i % 4 ? 150 : 118, i % 4 ? 88 : 60, k * (i % 4 ? 0.55 : 1), 's', 5); souffle(d, t, 0.05, k * 0.22, 'bp', 900, 600, 1, 5, 0.003); i++; } notes(d, 'cu', [[2.75, 50, 0.3, 0.4], [2.75, 57, 0.28, 0.4]]); return ton(d, 2.75, 0.4, 100, 42, 0.9, 's', 4.5); } },
    vaguefin: { v: 0.26, g: function () { return notes(vide(1.3), 'mr', [[0, 67, 0.5], [0.09, 72, 0.5], [0.18, 76, 0.55], [0.3, 84, 0.6]]); } },
    tour_confettis: { v: 0.12, n: 4, h: 0.1, g: function () { var d = vide(0.3), i; ton(d, 0, 0.05, 420, 150, 0.8, 's', 5); souffle(d, 0, 0.04, 0.7, 'bp', 1200, 800, 1, 4); for (i = 0; i < 9; i++) souffle(d, 0.03 + al1() * 0.2, 0.015, 0.09 + 0.09 * al1(), 'bp', 3000 + 2500 * al1(), 3600, 1.6, 3, 0.002); return d; } },
    tour_mousse: { v: 0.09, n: 3, h: 0.1, g: function () { var d = vide(0.5), i; souffle(d, 0, 0.42, 0.5, 'bp', 700, 1500, 1, 2, 0.06); for (i = 0; i < 7; i++) { var f = 320 + 420 * al1(); ton(d, 0.04 + al1() * 0.34, 0.04, f, f * 1.6, 0.22, 's', 3); } return d; } },
    tour_petards: { v: 0.22, n: 3, h: 0.08, g: function () { var d = vide(0.7), i; ton(d, 0, 0.22, 150, 46, 1, 's', 4.5); souffle(d, 0, 0.2, 0.9, 'lp', 2200, 300, 0.7, 5, 0.002); for (i = 0; i < 5; i++) { var t = 0.12 + al1() * 0.4; souffle(d, t, 0.03, 0.35, 'bp', 1500, 900, 1, 5); ton(d, t, 0.03, 300, 130, 0.25, 's', 5); } return d; } },
    tour_vigile: { v: 0.18, n: 3, h: 0.1, g: function () { var d = vide(0.26); ton(d, 0, 0.12, 175 + 30 * al(), 60, 1, 's', 5); return souffle(d, 0, 0.06, 0.6, 'bp', 1000, 450, 0.9, 5, 0.003); } },
    fuite: { v: 0.13, n: 3, h: 0.12, g: function () { var d = vide(0.45), f = 420 + 160 * al1(), i; ton(d, 0, 0.13, f, f * 1.9, 0.45, 's', 1); for (i = 0; i < 4; i++) ton(d, 0.13 + i * 0.06, 0.04, 210, 120, 0.5 - i * 0.1, 's', 5); return d; } },
    /* scène : cabine d'essayage, appareil photo, dialogues */
    rideau: { v: 0.2, n: 2, h: 0.05, g: function () { var d = vide(0.8), i; for (i = 0; i < 9; i++) partiels(d, 0.02 + i * 0.052 + al1() * 0.012, 2300 + 700 * al1(), [[1, 0.13, 50], [1.7, 0.07, 70]], 1); return souffle(d, 0, 0.62, 0.55, 'bp', 1000, 2300, 0.8, 1, 0.18); } },
    tissu: { v: 0.15, n: 4, h: 0.1, g: function () { var d = vide(0.5), t = 0.13 + 0.06 * al1(); souffle(d, 0, 0.17, 0.7, 'bp', 1300, 3000, 0.8, 1, 0.06); return souffle(d, t, 0.26, 0.6, 'bp', 2800, 1100, 0.8, 2, 0.05); } },
    chausse: { v: 0.24, n: 2, h: 0.07, g: function () { var d = vide(0.5); [0, 0.2].forEach(function (t) { ton(d, t, 0.07, 170, 85, 0.8, 's', 5); bois(d, t, 290, 0.35); }); return d; } },
    monture: { v: 0.13, h: 0.05, g: function () { var d = vide(0.3); partiels(d, 0, 1, [[1900, 0.4, 80], [3300, 0.2, 110]], 1); return partiels(d, 0.11, 1, [[2300, 0.5, 60], [3900, 0.2, 90]], 1); } },
    objectif: { v: 0.13, g: function () { var d = vide(0.7); ton(d, 0.1, 0.42, 310, 540, 0.3, 'd', 0.3); souffle(d, 0.1, 0.42, 0.25, 'bp', 1900, 2600, 2, 0.3, 0.05); filtre(d, 'lp', 2600, 0.6); return partiels(d, 0.53, 1, [[1700, 0.4, 70], [900, 0.3, 60]], 1); } },
    tirage: { v: 0.16, g: function () { var d = vide(0.9), i; for (i = 0; i < 9; i++) ton(d, i * 0.055, 0.04, 175, 165, 0.25, 'd', 1); souffle(d, 0, 0.55, 0.45, 'bp', 1500, 2700, 1, 0.6, 0.12); return partiels(d, 0.55, 1047, [[1, 0.3, 9], [1.5, 0.22, 11]], 1); } },
    scene: { v: 0.09, g: function () { return fondu(notes(vide(1.6), 'na', [[0, 57, 0.4, 1.1], [0, 64, 0.35, 1.1], [0.06, 71, 0.25, 1]]), 0.5); } },
    replique: { v: 0.09, n: 3, h: 0.02, g: function () { return notes(vide(0.4), 'mr', un([[[0, 64, 0.6], [0.07, 69, 0.4]], [[0, 67, 0.6], [0.07, 64, 0.4]], [[0, 62, 0.6], [0.07, 67, 0.4]]])); } }
  };
  FX.petarade = FX.retour;      // retour d'échappement : « retour » est maintenant le bouton « revenir » de l'interface
  for (var nomN in FXN) { FXN[nomN].z = 1; FX[nomN] = FXN[nomN]; }
  FX.klaxonloin.n = 5; FX.klaxonloin.g = function () { var d = vide(1.2), f = 330 + 200 * al1(), r = un([1.19, 1.26, 1.335, 1.5]), u = un([0.14, 0.22, 0.4]), a = corne(f, u), b = corne(f * r, u), i, j, n = Math.floor(al1() * 2.99); for (j = 0; j <= n; j++) for (i = 0; i < a.length; i++) { var q = Math.floor(j * (u + 0.08) * SR) + i; if (q < d.length) d[q] += a[i] + b[i]; } return fondu(filtre(d, 'lp', 850, 0.7), 0.05); };

  var ALIAS = { explosion: 'boom', porte: 'door', argent: 'coin', plouf: 'eau', echec: 'fail', klaxon: 'horn', pas: 'pas_bitume', spark: 'ricochet', glass: 'verre', splash: 'eau', roll: 'roulade', win: 'victoire', esquive: 'swing' };
  var PREMIERS = ['click', 'door', 'coin', 'punch', 'swing', 'shot', 'crash', 'copshot', 'horn', 'star', 'error', 'checkpoint', 'mission', 'level', 'buy', 'boom', 'bad', 'clear', 'fail', 'alert', 'eau', 'roulade', 'pas_bitume', 'pas_herbe', 'pas_dalle', 'empty', 'place', 'remove', 'photo', 'tole', 'verre', 'tonnerre', 'victoire'];
  var attente = [], dernier = {}, nbFx = 0;
  function sonFx(nom, k) { var c = 'fx_' + nom + k, s = ech[c]; if (!s) { s = ech[c] = { b: enBuffer(fondu(norme(FX[nom].g()), 0.012, FX[nom].sr), FX[nom].sr) }; if (FX[nom].z) echO += s.b.length * 4; } s.u = FX[nom].z ? tours : Infinity; return s; }
  /* Le contexte tourne, ou un geste vient de le réveiller : sinon on ne garde pas de sons en retard. */
  function pret() { return essai || ac.state === 'running' || Date.now() - geste < 600; }
  function play(nom, o) {
    if (!on) return; nom = ALIAS[nom] || nom; if (nom === 'horn') { var ty = o && o.type || etat.type; nom = { camion: 'horncamion', moto: 'hornmoto', bateau: 'hornbateau' }[famille(ty)] || (o && o.loin != null ? 'klaxonrue' : nom); }
    if (nom === 'coin' && etat.usine) { var U = etat.usine, tn = ac ? ac.currentTime : 0; if (tn < U.tv) return; U.tv = tn + 1.1 + Math.min(4, U.t / 70); nom = 'vente'; o = { vol: habitue(U.t) }; }      // à l'usine, les ventes tintent sans mitrailler
    else if (nom === 'place') nom = etat.td ? 'pose_tour' : etat.usine ? sonPose() : nom;
    var F = FX[nom]; if (!F || !ctx() || !pret()) return;
    var t = essai ? ac.currentTime * 1000 : Date.now(); if (dernier[nom] && t - dernier[nom] < 45) return; dernier[nom] = t;
    if (nbFx > (F.p === 2 ? 20 : F.p === 0 ? 9 : 14)) return;
    if (F.p !== 2 && nbFx + nbBo + (lecteurs.rparc && lecteurs.rparc.actif ? voix : 0) > (F.p === 0 ? 19 : 22)) return;      // au plus 24 sources hors radio
    o = o || {}; if (lieuK != null && (nom === 'klaxonrue' || nom === 'klaxonloin')) { o = { vol: o.vol, loin: o.loin, pan: lieuK }; lieuK = null; }
    var s = sonFx(nom, Math.floor(Math.random() * (F.n || 1))), src = ac.createBufferSource(), g = ac.createGain(), loin = borne(o.loin || 0, 0, 1), v = F.v * (o.vol == null ? 1 : o.vol) * Math.pow(1 - loin, 1.5), dest = F.a ? bus.ambiance : bus.effets, bout = g;
    if (!(v > 0.001)) return;
    src.buffer = s.b; src.playbackRate.value = (o.r || 1) * (1 + (F.h || 0) * (Math.random() * 2 - 1)); g.gain.value = v; src.connect(g);
    if (loin > 0.25) { bout = ac.createBiquadFilter(); bout.type = 'lowpass'; bout.frequency.value = 7000 * Math.pow(0.12, loin); g.connect(bout); }
    bout.connect(o.pan ? panneau(borne(o.pan, -1, 1), dest) : dest);
    if (BetonAudio.espion) BetonAudio.espion(nom, v);      // pour les tests
    src.start(); nbFx++; src.onended = function () { nbFx--; bout.disconnect(); };
  }
  function thunder() { play('tonnerre'); }
  function pas(sol, course, vol) { var n = 'pas_' + (sol || 'bitume'); play(FX[n] ? n : 'pas_bitume', { vol: (course ? 1.35 : 1) * (vol || 1) }); }

  /* ================= 8. boucles : moteur, route, vent, pneus, sirènes, météo, ville ================= */
  /* Une boucle ne crée sa source que lorsqu'elle s'entend, et l'arrête une seconde après le silence. */
  function Boucle(cle, fab, dest, type, f, q) { this.cle = 'bo_' + cle; this.fab = fab; this.g = gain(0, dest); this.f = ac.createBiquadFilter(); this.f.type = type || 'lowpass'; this.f.frequency.value = f || 8000; this.f.Q.value = q || 0.6; this.f.connect(this.g); this.s = null; this.r = 1; this.muet = 0; }
  Boucle.prototype.regle = function (v, tc, r, f) {
    if (v > 0.0004) {
      this.muet = 0; if (this.z && ech[this.cle]) ech[this.cle].u = tours;
      if (!this.s) { var b = ech[this.cle]; if (!b) { if (!essai && bati >= 1) return; bati++; b = this.batit(); } this.s = ac.createBufferSource(); this.s.buffer = b.b; this.s.loop = true; this.s.playbackRate.value = this.r = r || 1; if (f) { this.f.frequency.value = f; this.f.frequency.cible = f; } this.s.connect(this.f); this.s.start(0, Math.random() * b.b.duration * 0.9); nbBo++; }
      if (r) vers(this.s.playbackRate, r, 0.05); if (f) vers(this.f.frequency, f, 0.08);
      vers(this.g.gain, v, tc || 0.12);
    } else if (this.s) { vers(this.g.gain, 0, tc || 0.12); if (!this.muet) this.muet = ac.currentTime; else if (ac.currentTime - this.muet > 1 + (tc || 0) * 4) { this.s.stop(); this.s.disconnect(); this.s = null; this.muet = 0; nbBo--; } }
  };
  Boucle.prototype.batit = function () { var s = ech[this.cle]; if (!s) { s = ech[this.cle] = { b: enBuffer(norme(this.fab()), this.sr), u: this.z ? tours : Infinity }; if (this.z) echO += s.b.length * 4; } return s; };
  var nbBo = 0, bati = 0;      // une seule boucle calculée par image : pas d'à-coup en montant en voiture
  function bruitRose() { return boucle(3.1, SR, function (d) { var a = 0, b = 0, c = 0, i, w; for (i = 0; i < d.length; i++) { w = al(); a = 0.997 * a + w * 0.045; b = 0.963 * b + w * 0.12; c = 0.57 * c + w * 0.35; d[i] = a + b + c + w * 0.12; } return d; }); }
  function gouttes() { return boucle(2.3, SR, function (d) { var i, s = d.length / SR; souffle(d, 0, s, 0.34, 'hp', 1800, 1800, 0.6, 0, 0.001); for (i = 0; i < 260; i++) { var f = 1400 + al1() * 3600; partiels(d, al1() * (s - 0.05), f, [[1, 0.2 + 0.4 * al1(), 130 + al1() * 160]], 1); } return d; }); }
  function grillons() { return boucle(2.4, SR, function (d) { [[4150, 0, 0.42, 0.5], [3720, 0.17, 0.61, 0.3], [4600, 0.3, 0.8, 0.22]].forEach(function (g) { for (var t = g[1]; t < 2.4; t += g[2]) for (var k = 0; k < 4; k++) ton(d, t + k * 0.034, 0.026, g[0], g[0] * 0.985, g[3], 's', 0.6); }); return d; }); }
  function crissement() { return boucle(1.7, SR, function (d) { var n = d.length, i, p1 = 0, p2 = 0, w = 0, w2 = 0; for (i = 0; i < n; i++) { w += (al() - w) * 0.004; w2 += (al() - w2) * 0.012; p1 += (930 + w * 2600) / SR; p2 += (1270 + w2 * 2200) / SR; var a = p1 % 1, b = p2 % 1; d[i] = (Math.sin(PI2 * a) + 0.4 * Math.sin(PI2 * 2 * a)) * (0.42 + w2 * 3) + Math.sin(PI2 * b) * 0.3 + al() * 0.16; } return filtre(d, 'bp', 1250, 0.55); }); }
  function deuxTons() { var n = SR * 1.2, d = new Float32Array(n), i, p = 0, f = 440; for (i = 0; i < n; i++) { f += ((i < n / 2 ? 440 : 585) - f) * 0.01; p += f / SR; var s = Math.sin(PI2 * p); d[i] = s * 2 / (1 + Math.abs(s)) + 0.22 * Math.sin(PI2 * 3 * p); } return fondu(rampe(d), 0.004); }
  function rampe(d) { for (var i = 0; i < 128; i++) d[i] *= i / 128; return d; }
  function hurle(per, bas, haut) { return function () { var n = Math.floor(SR * per), d = new Float32Array(n), i, p = 0; for (i = 0; i < n; i++) { var u = i / n, k = u < 0.45 ? u / 0.45 : 1 - (u - 0.45) / 0.55; p += bas * Math.pow(haut / bas, k * k * (3 - 2 * k)) / SR; var s = Math.sin(PI2 * p); d[i] = s * 2 / (1 + Math.abs(s)) + 0.15 * Math.sin(PI2 * 2 * p); } return fondu(rampe(d), 0.004); }; }
  function pales() { return boucle(1.02, SR, function (d) { for (var t = 0; t < 1.12; t += 0.085) { ton(d, t, 0.06, 95, 48, 0.9, 's', 4); souffle(d, t, 0.07, 0.6, 'bp', 520, 260, 0.8, 4, 0.008); } return d; }); }

  /* Moteurs : cyl explosions par cycle, fb fréquence d'explosion de la boucle, r0/r1 vitesse de lecture au ralenti / au maximum,
     fo résonances d'échappement [Hz, amortissement, force], br souffle, ir irrégularité, rap vitesse maximale de chaque rapport. */
  var MOTEURS = {
    citadine: { cyl: 4, fb: 95, r0: 0.32, r1: 1.85, fo: [[92, 55, 1], [250, 120, 0.55], [600, 260, 0.25]], br: 0.12, ir: 0.12, vmax: 250, rap: [0.24, 0.45, 0.7, 1.05], v: 0.15, cl: 2100 },
    luxe: { cyl: 6, fb: 135, r0: 0.28, r1: 1.75, fo: [[85, 50, 1], [230, 80, 0.8], [520, 180, 0.4]], br: 0.07, ir: 0.08, vmax: 330, rap: [0.2, 0.36, 0.55, 0.78, 1.08], v: 0.15, cl: 2000 },
    v8: { cyl: 8, fb: 150, r0: 0.3, r1: 1.95, fo: [[58, 34, 1], [150, 60, 0.95], [390, 140, 0.6]], br: 0.14, ir: 0.42, vmax: 320, rap: [0.25, 0.46, 0.71, 1.06], v: 0.17, cl: 1900, ret: 0.55 },
    sport: { cyl: 6, fb: 170, r0: 0.3, r1: 2.2, fo: [[105, 58, 0.9], [360, 150, 0.75], [860, 300, 0.35]], br: 0.12, ir: 0.16, vmax: 370, rap: [0.19, 0.33, 0.5, 0.7, 0.88, 1.1], v: 0.15, cl: 3000, sif: 0.012, ret: 0.4 },
    moto: { cyl: 4, fb: 150, r0: 0.34, r1: 2.35, fo: [[150, 75, 0.9], [480, 190, 0.7], [1050, 380, 0.3]], br: 0.12, ir: 0.22, vmax: 355, rap: [0.24, 0.4, 0.57, 0.74, 0.9, 1.1], v: 0.13, cl: 3000, ret: 0.3 },
    camion: { cyl: 6, fb: 62, r0: 0.5, r1: 1.7, fo: [[47, 28, 1], [108, 60, 0.8], [260, 130, 0.35], [1050, 700, 0.3]], br: 0.2, ir: 0.18, vmax: 215, rap: [0.13, 0.25, 0.4, 0.58, 0.8, 1.08], v: 0.27, cl: 1500, sif: 0.008, air: 1 },
    /* engins volants : un seul rapport, hélice qui bat */
    libellule: { cyl: 2, fb: 78, r0: 0.55, r1: 1.75, fo: [[118, 62, 1], [310, 120, 0.7], [740, 260, 0.35]], br: 0.34, ir: 0.3, vmax: 300, rap: [1.05], v: 0.17, cl: 2300 },
    martinet: { cyl: 5, fb: 112, r0: 0.5, r1: 1.7, fo: [[66, 34, 1], [180, 70, 0.9], [460, 170, 0.45]], br: 0.3, ir: 0.16, vmax: 460, rap: [1.05], v: 0.19, cl: 2000, sif: 0.007 },
    bateau: { cyl: 6, fb: 125, r0: 0.34, r1: 1.75, fo: [[80, 42, 1], [240, 90, 0.8], [600, 220, 0.4]], br: 0.2, ir: 0.2, vmax: 340, rap: [1.05], v: 0.22, cl: 1700, eau: 1 }
  };
  function famille(t) {
    t = String(t || '').toLowerCase(); if (MOTEURS[t]) return t;
    if (/supercar|coupe|volante/.test(t)) return 'sport'; if (/cabriolet|toutterrain/.test(t)) return 'v8';
    return /moto|scoot|quad/.test(t) ? 'moto' : /camion|van|bus|swat|fourgon|truck|benne|tank/.test(t) ? 'camion' : /bateau|yacht|jet|boat|bord/.test(t) ? 'bateau' : /sport|police|gt|course/.test(t) ? 'sport' : /muscle|gang|v8|4x4|pickup/.test(t) ? 'v8' : /luxe|limo|berline/.test(t) ? 'luxe' : 'citadine';
  }
  function boucleMoteur(M, charge) {
    return function () {
      var nc = 24, inter = SR / M.fb, n = Math.round(inter * M.cyl * nc), d = new Float32Array(n), am = [], dec1 = [], c, k, i, f, lg = Math.floor(SR * 0.05), b = 0;
      for (c = 0; c < M.cyl; c++) { am.push(1 - M.ir * al1()); dec1.push(al() * M.ir * 0.16 * inter); }
      var imp = new Float32Array(lg); M.fo.forEach(function (R, j) { if (!charge && j > 1) return; for (i = 0; i < lg; i++) { var t = i / SR; imp[i] += Math.sin(PI2 * R[0] * t) * Math.exp(-R[1] * t) * R[2]; } }); for (i = 0; i < 200; i++) imp[lg - 1 - i] *= i / 200;
      for (k = 0; k < nc * M.cyl; k++) {
        var a = am[k % M.cyl] * (1 + 0.1 * al() * (charge ? 1 : 2)), p0 = Math.floor(k * inter + dec1[k % M.cyl] + n) % n; b = 0;
        for (i = 0; i < lg; i++) { var j2 = (p0 + i) % n; b += (al() - b) * 0.35; d[j2] += imp[i] * a + b * M.br * (charge ? 2.4 : 0.9) * a * Math.exp(-i / (SR * 0.004)); }
      }
      return sature(norme(d, 1), charge ? 1.6 : 0.9);
    };
  }
  var etat = { vif: false, t: 0, maj: 0, etoiles: 0, vit: 0, voiture: false, type: 'citadine', pause: false, nuit: 0, pluie: 0 }, moteur = null, sirene = null, decor = null;
  function coupeMoteur() { if (!moteur) return; var m = moteur; moteur = null; mourants.push(m); m.fin = ac.currentTime; }
  var mourants = [];
  function Moteur(nom) {
    var M = MOTEURS[nom]; this.nom = nom; this.M = M; this.x = 0; this.rap = 0; this.ch = 0; this.vp = null; this.chg = 0;
    this.sortie = gain(1, bus.effets); this.a = new Boucle('m1' + nom, boucleMoteur(M, true), this.sortie, 'lowpass', 900, 0.9); this.b = new Boucle('m0' + nom, boucleMoteur(M, false), this.sortie, 'lowpass', 700, 0.7); this.o = null;
  }
  Moteur.prototype.maj = function (v, dt, o) {
    var M = this.M, u = Math.abs(v) / M.vmax, now = ac.currentTime; if (this.vp == null) this.vp = u;
    var acc = (u - this.vp) / dt; this.vp = u; if (Math.abs(acc) > 6) acc = 0;
    var cible = o.gaz != null ? Math.abs(o.gaz) : acc < -0.12 || o.freine ? 0 : borne(acc * 1.8 + u * 0.22, 0, 1); if (o.boost) cible = 1;
    this.ch += (cible - this.ch) * Math.min(1, dt * 7);
    var R = M.rap, x = u / R[this.rap], haut = this.ch > 0.5 ? 0.93 : 0.66, bas = this.ch > 0.6 ? 0.42 : 0.3;
    if (now - this.chg > 0.4) {
      if (x > haut && this.rap < R.length - 1) { this.rap++; this.chg = now; this.creux = now; if (this.ch > 0.55 && o.son !== false) { if (M.air) play('freinair', { vol: 0.5 }); else if (M.sif) play('pschit', { vol: 0.7 }); } }
      else if (x < bas && this.rap > 0) { this.rap--; this.chg = now; }
    }
    x = u / R[this.rap]; if (this.ch > 0.45 && x < 0.3) x = Math.max(x, 0.16 + this.ch * 0.16); if (o.boost) x *= 1.08; x = Math.min(x, 1.08);
    var chute = this.x - x; this.x += (x - this.x) * Math.min(1, dt * (now - this.chg < 0.3 ? 12 : 9));
    if (M.ret && this.ch < 0.25 && this.x > 0.55 && acc < -0.1 && Math.random() < dt * 2.2 * M.ret) play('petarade', { vol: 0.5 + 0.4 * Math.random() });
    var r = M.r0 + (M.r1 - M.r0) * this.x, trou = this.creux && now - this.creux < 0.14 ? 0.35 : 1, vm = M.v * (0.36 + 0.5 * this.ch + 0.14 * Math.min(1, this.x)), k = this.ch;
    r *= 1 + 0.012 * Math.sin(now * 5.3) * (1 - Math.min(1, this.x * 2));
    this.a.regle(vm * Math.sqrt(0.06 + 0.94 * k) * trou, 0.05, r, 260 + M.cl * (0.14 + 0.5 * k + 0.36 * this.x * k)); this.b.regle(vm * Math.sqrt(1 - 0.8 * k) * 0.72, 0.07, r, 240 + M.cl * (0.12 + 0.22 * this.x));
    if (M.sif) {      // turbo : un sifflement discret
      if (!this.o) { this.o = ac.createOscillator(); this.og = gain(0, this.sortie); this.o.frequency.value = 2000; this.o.connect(this.og); this.o.start(); }
      vers(this.o.frequency, 1700 + 3600 * this.x * (0.5 + 0.5 * k), 0.12); vers(this.og.gain, M.sif * k * Math.min(1, this.x * 1.3) * trou, 0.15);
    }
    return chute;
  };
  Moteur.prototype.stop = function () { this.a.regle(0, 0.12); this.b.regle(0, 0.12); if (this.o) vers(this.og.gain, 0, 0.08); if (ac.currentTime - this.fin > 1.7) { if (this.o) { this.o.stop(); this.o = null; } this.sortie.disconnect(); return true; } return false; };

  function installeDecor() {
    var A = bus.ambiance, E = bus.effets;
    decor = { rouler: new Boucle('rose', bruitRose, E, 'lowpass', 300, 0.7), vent: new Boucle('rose', bruitRose, E, 'bandpass', 700, 0.5), pneu: new Boucle('pneu', crissement, E, 'lowpass', 3200, 0.6), pluie: new Boucle('goutte', gouttes, A, 'lowpass', 7000, 0.5), rumeur: new Boucle('rose', bruitRose, A, 'lowpass', 190, 0.5), vagues: new Boucle('rose', bruitRose, A, 'bandpass', 520, 0.5), nuit: new Boucle('gril', grillons, A, 'lowpass', 6000, 0.5), helico: new Boucle('pale', pales, A, 'lowpass', 900, 0.6),
      s1: new Boucle('s1', deuxTons, A, 'lowpass', 900, 0.5), s2: new Boucle('s2', hurle(3.4, 420, 1050), A, 'lowpass', 900, 0.5), s3: new Boucle('s3', hurle(0.36, 560, 1150), A, 'lowpass', 1100, 0.5) };
  }
  /* Proximité de l'eau (0-1) et sol sous les pieds : lus dans le plan de la ville quand x et y sont fournis. */
  function ville() { try { return typeof BetonVille !== 'undefined' ? BetonVille : null; } catch (e) { return null; } }
  function tuile(V, x, y) { var c = V.city(), tx = Math.floor(x / V.T), ty = Math.floor(y / V.T); return tx < 0 || ty < 0 || tx >= V.W || ty >= V.H ? V.WATER : c.tiles[ty * V.W + tx]; }
  function eauProche(x, y) { var V = ville(); if (!V) return 0; var R = [60, 160, 300, 480], i, a; for (i = 0; i < 4; i++) for (a = 0; a < 8; a++) if (tuile(V, x + Math.cos(a * 0.785) * R[i], y + Math.sin(a * 0.785) * R[i]) === V.WATER) return 1 - i * 0.25; return 0; }
  function solSous(x, y) { var V = ville(); if (!V) return 'bitume'; var t = tuile(V, x, y); return t === V.GRASS ? 'herbe' : t === V.PLAZA ? 'dalle' : t === V.WATER ? 'bois' : 'bitume'; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : v === true ? 1 : v === false ? 0 : d; }

  function loops(etoiles, vitesse, enVoiture, o) {
    if (!on || !ctx() || !pret()) return;
    var now = ac.currentTime, dt = now - etat.maj, E = etat; o = o || {};
    E.t = now; E.vif = true; titreOn = false; E.etoiles = borne(num(etoiles, 0), 0, 5); E.voiture = !!enVoiture;
    if (dt < 0.04 && dt >= 0) return; E.maj = now; bati = 0; dt = borne(dt, 0.02, 0.25);
    if (!decor) { installeDecor(); if (!essai) attente.unshift(decor.rouler, decor.pneu, decor.s1, decor.pluie, decor.nuit, decor.s2); }
    vitesse = num(vitesse, 0); E.vit = vitesse; if (o.type) E.type = o.type; E.pause = !!o.pause; E.nuit = borne(num(o.nuit, 0), 0, 1); E.pluie = borne(num(o.pluie, 0), 0, 1);
    var D = decor, xy = typeof o.x === 'number' && typeof o.y === 'number', v = Math.abs(vitesse), voit = E.voiture && !E.pause, fam = famille(E.type), mer = fam === 'bateau' && voit;
    if (!(now - E.tq < 0.8)) { E.tq = now; E.eau = o.port != null ? borne(num(o.port, 0), 0, 1) : xy ? eauProche(o.x, o.y) : 0.12; var V = ville(); try { E.quartier = xy && V && V.districtAt ? V.districtAt(o.x, o.y) : ''; E.quartier = E.quartier && (V.DISTRICTS[E.quartier] || {}).genre || E.quartier; } catch (e) { E.quartier = ''; } }
    /* moteur */
    if (voit && E.type !== 'velo') {
      if (!moteur || moteur.nom !== fam) { coupeMoteur(); moteur = new Moteur(fam); }
      moteur.maj(vitesse, dt, o); if (o.boost && !E.boost) play('nitro'); E.boost = !!o.boost;
    } else { coupeMoteur(); E.boost = false; }
    for (var i = mourants.length - 1; i >= 0; i--) if (mourants[i].stop()) mourants.splice(i, 1);
    /* route, vent, pneus */
    var rv = voit ? Math.min(1, v / 340) : 0, gl = voit && !mer ? num(o.skid, 0) : 0, air = E.pause ? 0 : borne(num(o.alt, 0) / 60, 0, 1), fr = voit && !mer && o.freine && v > 90 ? 0.35 : 0;
    if (air > 0.05) gl = fr = 0; // en l'air : plus de route, le vent siffle
    D.rouler.regle(air > 0.3 ? 0 : mer ? 0.02 + rv * 0.13 : rv * rv * 0.03 + rv * 0.035, 0.12, 1, mer ? 700 + rv * 1500 : 210 + rv * 520 + E.pluie * 900);
    D.vent.regle(air > 0.05 ? air * (o.para ? 0.16 : 0.02 + 0.06 * rv) * (1 + 0.25 * Math.sin(now * 1.3)) : rv > 0.35 ? Math.pow((rv - 0.35) / 0.65, 1.6) * 0.075 * (o.boost ? 1.5 : 1) : 0, 0.2, 1, 480 + rv * 900 + 120 * Math.sin(now * 0.9));
    D.pneu.regle(Math.max(gl, fr) * borne(v / 130, 0, 1) * 0.13 * (1 - 0.6 * E.pluie), gl ? 0.05 : 0.09, 0.86 + Math.min(0.32, v / 1100) + 0.03 * Math.sin(now * 7));
    /* ville et météo : plus discrètes dans l'habitacle */
    var hab = (voit ? 0.5 : 1) * (E.pause ? 0.4 : 1) * (o.interieur ? 0.35 : 1), jour = 1 - E.nuit, dens = E.quartier === 'centre' ? 1.25 : E.quartier === 'villas' ? 0.5 : E.quartier === 'ile' ? 0.3 : 0.85;
    D.rumeur.regle(0.085 * hab * dens * (0.6 + 0.4 * jour) * (1 + 0.2 * Math.sin(now * 0.21)), 0.5, 1, 170 + 50 * jour);
    D.vagues.regle(E.eau > 0.05 ? E.eau * E.eau * 0.12 * hab * (0.5 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(now * 0.74), 2) + 0.15 * Math.sin(now * 1.9)) : 0, 0.35, 1, 420 + 260 * Math.sin(now * 0.74));
    D.pluie.regle(E.pluie > 0.03 ? (0.05 + 0.09 * E.pluie) * (voit ? 0.8 : 1) * (E.pause ? 0.4 : 1) * (o.interieur ? 0.4 : 1) : 0, 0.5, voit ? 0.7 : 1, voit || o.interieur ? 1700 : 7000);
    D.nuit.regle(E.nuit > 0.35 && E.pluie < 0.3 && !mer ? (E.nuit - 0.35) * 0.05 * hab * (E.quartier === 'centre' ? 0.4 : 1) : 0, 0.8);
    D.helico.regle(o.heli ? 0.13 * num(o.heli, 1) * (E.pause ? 0.4 : 1) : 0, 0.5, 1 + 0.02 * Math.sin(now * 0.6), 750 + 250 * Math.sin(now * 0.37));
    /* sirènes : une au loin, puis plus proches et plus nombreuses */
    var n = E.etoiles, k = E.pause ? 0.4 : 1, va = 0.7 + 0.3 * Math.sin(now * 0.43), vb = 0.7 + 0.3 * Math.sin(now * 0.31 + 2);
    D.s1.regle(n > 0 ? (0.016 + 0.009 * Math.min(n, 3)) * va * k * (n >= 4 ? 0.6 : 1) : 0, n ? 0.4 : 0.9, 1 + 0.018 * Math.sin(now * 0.43 + 1.2), 500 + 380 * n);
    D.s2.regle(n >= 3 ? (0.017 + 0.007 * (n - 3)) * vb * k : 0, n ? 0.5 : 0.9, 1 + 0.02 * Math.sin(now * 0.31), 600 + 300 * (n - 2));
    D.s3.regle(n >= 5 ? 0.015 * k * (Math.sin(now * 0.8) > 0.2 ? 1 : 0.15) : 0, 0.35, 1, 1500);
    /* pas automatiques à partir du déplacement */
    if (!voit && !E.pause && xy && o.pas !== false) {
      if (E.px != null) { var dx = o.x - E.px, dy = o.y - E.py, vp = Math.sqrt(dx * dx + dy * dy) / dt; E.vp = (E.vp || 0) + ((vp > 320 ? 0 : vp) - (E.vp || 0)) * 0.5; if (E.vp > 14) { E.foulee = (E.foulee || 0) + dt * borne(1.5 + E.vp / 62, 1.6, 3.7); if (E.foulee >= 1) { E.foulee %= 1; pas(o.sol || (o.interieur ? 'bois' : solSous(o.x, o.y)), E.vp > 120, 0.85 + 0.3 * Math.random()); } } else E.foulee = 0.7; }
      E.px = o.x; E.py = o.y;
    } else E.px = null;
    monde(o, now, dt, voit);
  }
  /* Petits événements de la ville, tirés au hasard. */
  function vie() {
    var E = etat; if (!E.vif || E.pause || !decor) return;
    var h = 0.1, jour = 1 - E.nuit, sec = 1 - E.pluie, c = E.voiture ? 0.45 : 1, eau = E.eau || 0;
    function tire(p, nom, vol, loin) { if (Math.random() < p * h) play(nom, { vol: vol * c * (0.6 + 0.4 * Math.random()), pan: Math.random() * 1.6 - 0.8, loin: loin == null ? 0.3 * Math.random() : loin }); }
    tire(0.2 * jour * jour * sec * (E.quartier === 'centre' ? 0.5 : 1.2), 'oiseau', 1);
    tire((0.03 + 0.2 * eau) * jour, 'mouette', 0.5 + 0.5 * eau);
    if (E.quartier !== 'ile') tire(0.045 * (0.4 + 0.6 * jour) * (E.quartier === 'centre' ? 1.6 : 0.8), 'klaxonloin', 1);
    tire(0.022 * E.nuit * sec, 'chien', 1, 0.35);
    tire(0.02 * (eau > 0.4 || E.quartier === 'port' ? 1 : 0), 'corneport', 1);
    if (!E.etoiles && E.quartier !== 'ile') tire(0.011, 'sireneloin', 1, 0.2);
  }


  /* ================= 8 bis. le monde autour du joueur =================
   * loops reçoit aussi : st (la partie, lue sans jamais être modifiée), usine (propriété ouverte), td (plan de défense ouvert), cap (direction de la caméra).
   * Les boucles suivent le décor (foule, pluie sur les parapluies, benne, vent, usine, bottes) ; vieMonde tire les petits sons ; evenement précise les sons du jeu. */
  function babil() {      // foule : seize voix sans mots, par quatre groupes de voyelles
    var sr = 16000; return boucle(3.7, sr, function (d) {
      var n = d.length;
      [[560, 1500], [430, 1900], [650, 1150], [390, 850]].forEach(function (V) {
        var b = new Float32Array(n), v, i;
        for (v = 0; v < 4; v++) {
          var f = 95 + al1() * 135, ta = table('scie', f * 1.2, sr), t = al1() * 0.5, ph = 0;
          while (t < n / sr) { var u = 0.09 + 0.12 * al1(), h = f * (0.9 + 0.25 * al1()) * 1024 / sr, a = 0.35 + 0.65 * al1(), i0 = Math.floor(t * sr), m = Math.min(n - i0, Math.floor(u * sr)); for (i = 0; i < m; i++) { ph += h; if (ph >= 1024) ph -= 1024; b[i0 + i] += ta[ph | 0] * a * Math.sin(Math.PI * i / m); } t += u + (al1() < 0.22 ? 0.2 + 0.5 * al1() : 0.015); }
        }
        var c = filtre(new Float32Array(b), 'bp', V[0], 4, sr); filtre(b, 'bp', V[1], 6, sr); for (i = 0; i < n; i++) d[i] += c[i] + b[i] * 0.5;
      });
      return d;
    });
  }
  function toile() { return boucle(1.9, 22050, function (d) { var i, s = d.length / 22050; souffle(d, 0, s, 0.05, 'bp', 700, 700, 0.6, 0, 0.001, 22050); for (i = 0; i < 95; i++) { var f = 230 + 330 * al1(); ton(d, al1() * (s - 0.06), 0.035 + 0.02 * al1(), f, f * 0.7, 0.2 + 0.7 * al1() * al1(), 's', 5, 22050); } return d; }); }
  function ronron() { var sr = 16000; return boucle(3, sr, function (d) { var i, n = d.length; for (i = 0; i < n; i++) { var t = i / sr; d[i] = 0.3 * Math.sin(PI2 * 50 * t) + 0.24 * Math.sin(PI2 * 100 * t) + 0.12 * Math.sin(PI2 * 101 * t) + 0.09 * Math.sin(PI2 * 200 * t) + 0.04 * Math.sin(PI2 * 301 * t); } return souffle(d, 0, n / sr, 0.8, 'lp', 420, 420, 0.6, 0, 0.001, sr); }); }
  function rouleaux() { var sr = 16000; return boucle(2, sr, function (d) { var i, n = d.length; souffle(d, 0, n / sr, 0.5, 'bp', 750, 750, 0.7, 0, 0.001, sr); for (i = 0; i < n; i++) d[i] *= 0.72 + 0.28 * Math.sin(PI2 * 6 * i / sr); for (i = 0; i < 17; i++) partiels(d, i * 0.125 + al1() * 0.02, 380 + 160 * al1(), [[1, 0.22, 60], [2.1, 0.08, 90]], 0.5 + 0.5 * al1(), sr); return d; }); }
  function mecanique() { var sr = 16000; return boucle(5.6, sr, function (d) { for (var k = 0; k < 14; k++) { var t = k * 0.4 + 0.03 * al1(), q = k % 7; if (q === 0 || q === 3) { ton(d, t, 0.13, 108, 58, 0.7, 's', 5, sr); souffle(d, t, 0.05, 0.2, 'bp', 700, 420, 1, 4, 0.006, sr); } else if (q === 1 || q === 5) partiels(d, t, 260 + 90 * al1(), [[1, 0.3, 26], [2.2, 0.12, 40]], 0.8, sr); else if (q === 4) souffle(d, t, 0.3, 0.26, 'bp', 1500, 900, 1, 2.5, 0.05, sr); } return souffle(d, 0, d.length / sr, 0.05, 'bp', 500, 500, 0.7, 0, 0.001, sr); }); }
  function marcheAuPas() { var sr = 16000; return boucle(1.92, sr, function (d) { for (var k = 0; k < 4; k++) for (var j = 0; j < 4; j++) { var t = k * 0.48 + 0.05 * al1(); ton(d, t, 0.08, 120 + 30 * al(), 62, 0.45, 's', 5, sr); souffle(d, t, 0.06, 0.4, 'bp', 700 + 300 * al1(), 500, 0.9, 5, 0.004, sr); } return d; }); }

  var mv = null;
  function monteMonde() {
    function B(cle, fab, type, f, q, sr, partage) { var p = ac.createStereoPanner ? ac.createStereoPanner() : null, b; if (p) p.connect(bus.ambiance); b = new Boucle(cle, fab, p || bus.ambiance, type, f, q); b.p = p; b.sr = sr; b.z = !partage; return b; }
    return { B: { foule: B('foule', babil, 'lowpass', 2600, 0.5, 16000), toile: B('toile', toile, 'lowpass', 2600, 0.5, 22050), benne: B('m0camion', boucleMoteur(MOTEURS.camion, false), 'lowpass', 520, 0.6, SR, 1), brise: B('rose', bruitRose, 'bandpass', 420, 0.6, SR, 1), feuilles: B('rose', bruitRose, 'highpass', 1900, 0.5, SR, 1),
      ronron: B('ronron', ronron, 'lowpass', 520, 0.5, 16000), rouleaux: B('rouleaux', rouleaux, 'lowpass', 1500, 0.5, 16000), meca: B('meca', mecanique, 'lowpass', 1500, 0.5, 16000), bottes: B('bottes', marcheAuPas, 'lowpass', 1500, 0.5, 16000) },
      ts: -9, foule: 0, pf: 0, chiens: [], para: {}, npara: 0, marche: null, conc: null, benne: null, tb: 0, air: null, h: null, coups: 0, tc: 0, tr: 0, u: null, td: null, vu: {} };
  }
  function regleP(b, v, tc, r, f, pan) { b.regle(v, tc, r, f); if (b.p && v > 0 && pan != null) vers(b.p.pan, borne(pan, -0.85, 0.85), 0.2); }
  /* Où se trouve (x, y) pour l'oreille : loin 0-1 (portée R), pan selon la caméra. */
  function oreille(x, y, R) { var E = etat, dx = x - E.ox, dy = y - E.oy, d = Math.sqrt(dx * dx + dy * dy); return { d: d, loin: Math.min(1, d / R), pan: (dy * Math.cos(E.cap) - dx * Math.sin(E.cap)) / (d + 40) * 0.8 }; }
  function joueA(nom, x, y, R, vol) { var q = oreille(x, y, R); if (q.loin < 1) play(nom, { vol: vol * etat.hab, loin: q.loin, pan: q.pan }); }
  /* Prépare les sons d'un lieu avant qu'ils servent : un par passage du minuteur. */
  function prevoir(cle, noms) { if (essai || !mv || mv.vu[cle] && tours - mv.vu[cle] < 250) return; mv.vu[cle] = tours; noms.split(' ').forEach(function (n) { for (var k = 0; k < (FX[n].n || 1); k++) if (ech['fx_' + n + k]) ech['fx_' + n + k].u = tours; else attente.push({ batit: sonFx.bind(null, n, k) }); }); }
  function habitue(t) { var u = borne((t - 60) / 200, 0, 1); return 1 - 0.42 * u * u * (3 - 2 * u); }      // l'oreille s'habitue : l'usine s'efface en quatre minutes

  function scruter(st) {
    var E = etat, M = mv, i, L = st.rt.peds || [], n = 0, pf = 0, np = 0, vus = {}, q, p; M.chiens.length = 0;
    for (i = 0; i < L.length; i++) {
      p = L[i]; if (p.dead || p.mode === 'ko' || Math.abs(p.x - E.ox) > 380 || Math.abs(p.y - E.oy) > 380) continue; q = oreille(p.x, p.y, 380); if (q.loin >= 1) continue;
      var w = (1 - q.loin) * (1 - q.loin); if (p.kind === 'civ') { n += w; pf += w * q.pan; }
      if (p.role === 'chien' || p.acc === 'chien') { if (M.chiens.length < 4) M.chiens.push(p); }
      if (p.acc === 'parapluie') { if (q.d < 170) np += 1 - q.d / 170; if (M.para[p.id] === 0 && q.d < 220) joueA('ouvrepluie', p.x, p.y, 260, 1); vus[p.id] = 1; } else vus[p.id] = 0;
    }
    M.para = vus; M.foule = n; M.pf = n ? pf / n : 0; M.npara = E.pluie > 0.03 ? np : 0; if (M.chiens.length) prevoir('chien', 'jappe halete');
    M.benne = null; L = st.rt.cars || []; for (i = 0; i < L.length; i++) if (L[i].service === 'benne' || L[i].look === 'benne') { q = oreille(L[i].x, L[i].y, 620); if (q.loin < 1) { M.benne = L[i]; prevoir('benne', 'bac verin'); } }
    M.marche = M.conc = M.chat = null; if (E.pluie > 0.03 || typeof BetonRue === 'undefined' || !BetonRue.scenes || E.ile) return;
    var ru = st.rt.guest ? null : st.rt.rue; L = BetonRue.scenes(st.day, st.clock);
    for (i = 0; i < L.length; i++) {
      p = L[i]; if (p.k === 'marche' && (!ru || ru.mar === p) && oreille(p.x, p.y, 560).loin < 1) { M.marche = p; prevoir('marche', 'crieur caisse balance sacpapier'); }
      else if (p.k === 'concert' && (!ru || ru.conc === p) && oreille(p.x, p.y, 820).loin < 1) M.conc = p; else if (p.k === 'chat' && oreille(p.x, p.y, 300).loin < 1) { M.chat = p; prevoir('chat', 'miaou'); }
    }
  }
  /* Le trio du parc joue « Parking en la mineur » : lecteur de musique branché sur le canal ambiance, placé dans l'espace. */
  function concert(vol, q) {
    var L = lecteurs.rparc; if (!L && vol < 0.002) return;
    if (!L) { L = lecteur('rparc', ['parc']); L.libre = true; L.maxv = 11; L.g.disconnect(); if (L.e) L.e.disconnect(); L.e = L.e1 = L.e2 = null; L.flt = ac.createBiquadFilter(); L.flt.type = 'lowpass'; L.flt.frequency.value = 5000; L.pan = ac.createStereoPanner ? ac.createStereoPanner() : null; L.g.connect(L.flt); if (L.pan) { L.flt.connect(L.pan); L.pan.connect(bus.ambiance); } else L.flt.connect(bus.ambiance); }
    if (vol < 0.002) { if (L.actif) L.arrete(0.3); return; }
    if (!L.actif) { L.demarre(0.3); L.neuf = ac.currentTime; }
    L.volume(Math.round(vol * 200) / 200, 0.3); vers(L.flt.frequency, 7000 * Math.pow(0.14, q.loin), 0.3); if (L.pan) vers(L.pan.pan, borne(q.pan, -0.8, 0.8), 0.25);
  }
  function monde(o, now, dt, voit) {
    var E = etat, st = o.st && o.st.rt ? o.st : null; E.usine = E.td = null; if (!mv) { if (!st) return; mv = monteMonde(); }
    var M = mv, B = M.B, k, q, dehors = !!st && !E.pause && !o.interieur && !o.td, hab = voit ? 0.45 : 1; E.ox = num(o.x, 0); E.oy = num(o.y, 0); E.cap = num(o.cap, -Math.PI / 2); E.hab = hab; E.ile = E.quartier === 'ile'; E.dehors = dehors;
    if (dehors && now - M.ts > 0.25) { M.ts = now; scruter(st); } else if (!dehors) { M.para = {}; M.chiens.length = 0; M.benne = M.marche = M.conc = M.chat = null; M.foule = M.npara = 0; }
    /* rue */
    var fo = dehors ? Math.min(1, Math.max(0, M.foule - 0.25) / 6.5) : 0, qm = M.marche && oreille(M.marche.x, M.marche.y, 560), vm = qm ? Math.pow(1 - qm.loin, 1.5) : 0;
    regleP(B.foule, (0.09 * Math.pow(fo, 0.75) + 0.04 * vm) * hab * (1 + 0.15 * Math.sin(now * 0.37)), 0.5, 1, 1500 + 1300 * Math.max(fo, vm), qm ? qm.pan * vm : M.pf * 0.6);
    regleP(B.toile, M.npara > 0 ? 0.055 * Math.min(1, M.npara) * (0.4 + 0.6 * E.pluie) * (voit ? 0.2 : 1) : 0, 0.3, 1);
    if (M.benne) { q = oreille(M.benne.x, M.benne.y, 620); regleP(B.benne, 0.09 * Math.pow(1 - q.loin, 1.6) * hab, 0.25, 0.55 + Math.min(0.5, Math.abs(M.benne.v || 0) / 190), 900 * Math.pow(0.3, q.loin), q.pan); } else B.benne.regle(0, 0.4);
    q = M.conc && oreille(M.conc.x, M.conc.y, 820); concert(q ? 0.46 * Math.pow(1 - q.loin, 1.7) * hab * (E.etoiles || voit && radio.i >= 0 ? 0.2 : 1) : 0, q);
    /* île : vent qui monte avec l'altitude du chemin, feuillage ; la voiture qui saute */
    var ht = 0, V8 = typeof BetonLarge !== 'undefined' ? BetonLarge : null; if (dehors && E.ile && V8 && V8.sol) { ht = borne(V8.sol(E.ox, E.oy) / V8.HT, 0, 1); prevoir('ile', 'oiseauile ressac hauban poule clocher decolle'); }
    var raf = 0.62 + 0.25 * Math.sin(now * 0.31) + 0.13 * Math.sin(now * 0.83 + 1), il = dehors && E.ile ? hab * (1 - 0.6 * Math.min(1, num(o.alt, 0) / 60)) : 0;
    regleP(B.brise, il * raf * (0.028 + 0.055 * ht), 0.5, 1, 300 + 330 * raf + 260 * ht, 0.3 * Math.sin(now * 0.13)); regleP(B.feuilles, il * raf * 0.011 * (ht > 0.03 ? 1 : 0.4), 0.6, 1, null, -0.3 * Math.sin(now * 0.17));
    var pc = voit && st ? st.rt.playerCar : null, vole = !!(pc && MOTEURS[pc.type] && /libellule|martinet/.test(pc.type)); E.vole = vole && pc.h > 0; if (vole) prevoir('vol', 'decolle amerrit atterrit voile anneau largue colis poseok');
    if (pc && !vole) { var air = pc.h > 0 && pc.sx != null; if (air && M.air === false) play('envol', { vol: borne(Math.abs(pc.v) / 260, 0.45, 1) }); M.air = air; } else M.air = null;
    /* cloche du village, une fois par heure du jeu */
    if (dehors) { var h = Math.floor(st.clock / 60); if (M.h != null && h !== M.h && E.ile) M.coups = 1 + (h + 11) % 3; M.h = h; }
    usine(o, st, now, dt); defense(o, st, now);
  }
  var MACH = { imprimante: 'm_papier', massicot: 'm_papier', chevalet: 'm_papier', encadreuse: 'm_papier', presse: 'm_presse', mouleuse: 'm_presse', emballeuse: 'm_presse', souffleuse: 'm_verre', melangeur: 'm_verre', graveuse: 'm_puce', assembleuse: 'm_puce', minage: 'm_puce', ecrin: 'm_puce' };
  function usine(o, st, now, dt) {
    var M = mv, B = M.B, g = st && o.usine && !E0() && !o.td && st.props && st.props[o.usine] && st.props[o.usine].grid, U = M.u, i, c;
    if (!g) { B.ronron.regle(0, 0.25); B.rouleaux.regle(0, 0.2); B.meca.regle(0, 0.25); if (U && now - U.vu > 20) M.u = null; return; }
    if (!U || U.id !== o.usine) { U = M.u = { id: o.usine, t: 0, ts: -9, made: [], ty: null, pose: null, tm: now + 1.5, tv: 0, tl: -99, bas: false, nb: 0, nw: 0 }; prevoir('usine', 'vente pose_tapis pose_machine pose_energie m_papier m_presse m_verre m_puce baisse relance'); }
    U.vu = now; U.t += dt; etat.usine = U;
    if (now - U.ts > 0.25) {
      U.ts = now; U.nb = U.nw = 0; U.g = g; var pr = [], neuf = !U.ty; if (neuf) U.ty = [];
      for (i = 0; i < g.cells.length; i++) { c = g.cells[i]; if (!c) { U.made[i] = 0; continue; } if (c.items) { if (c.items.length) U.nb++; } else { if (c.work) U.nw++; if (!neuf && U.made[i] != null && c.made > U.made[i] && MACH[c.t]) pr.push(i); U.made[i] = c.made || 0; } }
      if (neuf) typesVus(U, g);
      if (pr.length && now > U.tm) { i = pr[Math.floor(Math.random() * pr.length)]; play(MACH[g.cells[i].t], { vol: (0.55 + 0.45 * Math.random()) * habitue(U.t), pan: ((i % g.w + 0.5) / g.w - 0.5) * 1.3 }); U.tm = now + 1.7 + 2.6 * Math.random() + Math.min(4, U.t / 60); }
      var r = g.pw ? g.pw.ratio : 1, bas = !!(g.nofuel || r < 0.97 && g.pw.cons > 0); if (bas !== U.bas && now - U.tl > 12) { if (U.t > 0.5) { play(bas ? 'baisse' : 'relance'); U.tl = now; } U.bas = bas; }
    }
    var k = habitue(U.t), taille = Math.min(1, g.w * g.h / 260), cour = U.bas ? 0.45 : 1, act = Math.min(1, U.nw / 26);
    B.ronron.regle((0.045 + 0.025 * taille + 0.02 * act) * k * cour * (1 + 0.12 * Math.sin(now * 0.19)), 0.6, U.bas ? 0.86 : 1, 320 + 260 * act);
    B.rouleaux.regle(U.nb ? (0.014 + 0.026 * Math.sqrt(Math.min(1, U.nb / 60))) * k * cour * (1 + 0.15 * Math.sin(now * 0.13 + 2)) : 0, 0.5, 0.94 + 0.12 * taille);
    B.meca.regle(U.nw ? (0.026 + 0.034 * Math.pow(act, 0.6)) * k * cour * (1 + 0.2 * Math.sin(now * 0.11 + 4)) : 0, 0.6, 0.9 + 0.12 * act, 800 + 600 * act);
  }
  function E0() { return etat.pause; }
  function typesVus(U, g) { for (var i = 0; i < g.cells.length; i++) U.ty[i] = g.cells[i] ? g.cells[i].t : ''; }
  /* « place » dans l'usine : tapis, machine et énergie n'ont pas le même poids. */
  function sonPose() {
    var U = etat.usine, g = U && U.g, t = '', i; if (!g || !U.ty) return 'place';
    for (i = 0; i < g.cells.length; i++) if (g.cells[i] && g.cells[i].t !== U.ty[i]) { t = g.cells[i].t; break; } typesVus(U, g);
    return !t ? 'place' : /^tapis/.test(t) ? 'pose_tapis' : /generateur|solaire/.test(t) ? 'pose_energie' : 'pose_machine';
  }
  var TIR = { confettis: 0.17, mousse: 0.5, petards: 0.22, vigile: 0.26 };
  function defense(o, st, now) {
    var M = mv, b = M.B.bottes, td = st && o.td && !E0() && st.raid && st.raid.td, D = M.td, i, t; if (!td) { b.regle(0, 0.2); M.td = null; return; }
    if (!D) { D = M.td = { cd: [], ids: null, vie: td.lives, t: {}, vague: -1, ph: td.phase, tf: 0, tt: 0 }; prevoir('td', 'vague pose_tour tour_confettis tour_mousse tour_petards tour_vigile fuite vaguefin'); }
    etat.td = D; var n = {}; for (i = 0; i < td.tw.length; i++) n[td.tw[i][2]] = (n[td.tw[i][2]] || 0) + 1;
    for (i = 0; i < td.tw.length; i++) { // une tour tire quand son attente repart de haut
      t = td.tw[i]; if (D.cd[i] != null && t[4] > D.cd[i] + 0.02 && TIR[t[2]] && !(now - D.t[t[2]] < TIR[t[2]]) && now - D.tt > 0.07) { D.t[t[2]] = D.tt = now; play('tour_' + t[2], { vol: 0.5 + 0.5 / Math.sqrt(n[t[2]]), pan: ((t[0] + 0.5) / 12 - 0.5) * 1.2 }); } D.cd[i] = t[4];
    }
    if (td.phase === 'build' && td.bt < 3 && D.vague !== td.wave) { D.vague = td.wave; play('vague'); }
    if (D.ph === 'wave' && td.phase === 'build') play('vaguefin'); D.ph = td.phase;
    var ids = {}, parti = false; for (i = 0; i < td.en.length; i++) ids[td.en[i][0]] = 1; if (D.ids) for (i in D.ids) if (!ids[i]) parti = true; if (parti && td.lives === D.vie && now > D.tf) { play('fuite'); D.tf = now + 0.3; } D.ids = ids; D.vie = td.lives;
    b.regle(td.en.length ? 0.035 + 0.05 * Math.min(1, td.en.length / 9) : 0, 0.3, 1 + 0.03 * Math.sin(now * 0.5));
  }
  /* Petits sons de la rue et de l'île, tirés au hasard autour du joueur. */
  function vieMonde() {
    var E = etat, M = mv, now = ac.currentTime, h = 0.1, q, s, p; if (lecteurs.rparc && lecteurs.rparc.actif) { q = lecteurs.rparc; q.prepare(essai ? 1e9 : 5); q.avance(); }
    if (!M || !E.vif || E.pause || !E.dehors) return; function sort(x) { return Math.random() < x * h; }
    if (M.marche && sort(0.75)) { s = M.marche.etals; p = s && s.length ? s[Math.floor(Math.random() * s.length)] : M.marche; joueA(['crieur', 'caisse', 'balance', 'sacpapier', 'crieur', 'balance'][Math.floor(Math.random() * 6)], p.x, p.y, 480, 0.45 + 0.3 * Math.random()); }
    if (M.benne && now > M.tb) { M.tb = now + 3 + 4 * Math.random(); joueA(Math.random() < 0.6 ? 'bac' : 'verin', M.benne.x, M.benne.y, 520, 1); }
    if (M.chiens.length && sort(0.2)) { p = M.chiens[Math.floor(Math.random() * M.chiens.length)]; joueA(Math.random() < 0.6 ? 'jappe' : 'halete', p.x, p.y, 300, 1); }
    if (M.chat && sort(0.16)) joueA('miaou', M.chat.cx || M.chat.x, M.chat.cy || M.chat.y, 300, 1);
    if (!E.ile) return; var jour = 1 - E.nuit, V8 = BetonLarge, al2 = function () { return Math.random() * 1.4 - 0.7; };
    if (sort(0.26 * jour * (1 - E.pluie))) play('oiseauile', { vol: (0.5 + 0.5 * Math.random()) * E.hab, pan: al2(), loin: 0.35 * Math.random() });
    if (E.eau > 0.4 && now > M.tr) { M.tr = now + 4.5 + 4 * Math.random(); play('ressac', { vol: E.eau * E.hab, pan: al2() * 0.7 }); }
    q = oreille((V8.X0 + 2) * V8_T(), (V8.Y0 + 17) * V8_T(), 520); if (q.loin < 1 && sort(0.22)) play('hauban', { vol: E.hab, loin: q.loin, pan: q.pan });
    q = oreille((V8.X0 + 14) * V8_T(), (V8.Y0 + 16) * V8_T(), 420); if (q.loin < 1 && sort(0.06 * jour)) play('poule', { vol: E.hab, loin: q.loin, pan: q.pan });
    if (M.coups > 0 && now > M.tc) { M.coups--; M.tc = now + 2.1; joueA('clocher', (V8.X0 + 5.5) * V8_T(), (V8.Y0 + 24.5) * V8_T(), 1700, 1); }
  }
  function V8_T() { return BetonVille.T; }
  /* Avant l'affichage d'un événement : donne à « large » le son qui lui va, et place dans l'espace ce qui n'est pas au centre. */
  var LARGE = { decolle: 'decolle', para: 'voile', parapose: 'poseok', largue: 'largue' }, lieuK = null;
  function evenement(e, st) {
    var d = e && e.data; if (!d) return;
    if (e.type === 'large') { if (d.k === 'pose') d.son = d.eau ? 'amerrit' : 'atterrit'; else if (d.k === 'recep') play('recep', { vol: 0.45 + 0.55 * borne(num(d.f, 0.5), 0, 1) }); else if (d.k === 'colis') play('colis', { vol: d.p ? 1 : 0.6 }); else if (LARGE[d.k] && d.son) d.son = LARGE[d.k]; }
    else if (e.type === 'klaxon') lieuK = etat.ox != null ? oreille(d.x, d.y, 620).pan : 0;
    else if (e.type === 'raceCp' && etat.vole) play('anneau', { r: 1 + 0.025 * Math.min(12, num(d.i, 0)) });
    else if (e.type === 'tdWave' && etat.td && etat.td.vague !== d.n - 1) { etat.td.vague = d.n - 1; play('vague', { vol: 0.8 }); }
  }

  /* ================= 9. radio, poursuite, écran titre ================= */
  var radio = { i: -1, depuis: 0, neuf: false }, titreOn = false;
  function lecteur(nom, liste) { return lecteurs[nom] || (lecteurs[nom] = new Lecteur(nom, liste)); }
  function musiques() {
    var E = etat, jeu = E.vif && !E.pause, rad = jeu && E.voiture && radio.i >= 0, ten = jeu && E.etoiles > 0 && !rad, tit = titreOn && !E.vif, but = null, vol = 1, tc = 0.25, L, k, S = null;
    if (rad) { S = STATIONS[radio.i]; but = lecteur('r' + radio.i, [S.j, S.l[0], S.j, S.l[1]]); vol = 0.8 * S.g; }
    else if (ten) { but = lecteur('traque', ['traque']); vol = [0, 0.42, 0.42, 0.44, 0.46, 0.5][Math.round(E.etoiles)]; k = E.etoiles >= 4 ? 3 : E.etoiles >= 3 ? 2 : 1; if (but.niv !== k) { but.niv = k; but.prets = {}; } }
    else if (tit) { but = lecteur('titre', ['aube']); vol = 0.7; tc = 0.9; }
    for (k in lecteurs) { L = lecteurs[k]; if (L !== but && L.actif && !L.libre) { L.arrete(L.nom === 'traque' ? 0.9 : 0.15); if (L.nom[0] !== 'r') L.base = null; } }
    if (!but) return;
    if (rad) but.niv = 9; else if (tit) but.niv = 9;
    if (!but.actif) { if (rad && radio.neuf) play('accroche', { vol: 0.7 }); but.demarre(rad ? (radio.neuf ? 0.7 : 0.1) : 0.15); radio.neuf = false; but.neuf = ac.currentTime; }
    but.volume(vol, tc);
    but.prepare(essai ? 1e9 : ac.currentTime - but.neuf < 2 ? 14 : 5); but.avance();
  }
  function tic() {
    tours++; if (!on || !ac || !essai && ac.state !== 'running') return;
    try {
      if (etat.vif && ac.currentTime - etat.t > 1.5) stopLoops();      // le jeu ne répond plus : on se tait
      musiques(); vie(); vieMonde(); if (tours % 100 === 0) menage();
      if (!essai && tours % 2 && attente.length) { var n = attente.shift(); if (typeof n === 'string') sonFx(n, 0); else n.batit(); }
    } catch (e) { if (typeof console !== 'undefined') console.warn('audio', e); }
  }
  function change(i) { radio.i = i >= 0 && i < STATIONS.length ? i : -1; radio.depuis = Date.now(); radio.neuf = true; return radio.i < 0 ? null : STATIONS[radio.i]; }
  function radioNext() { return change(radio.i + 1); }
  function radioSet(i) { change(+i); }
  function enCours() {
    var S = STATIONS[radio.i], L = lecteurs['r' + radio.i], i = L && L.base != null ? L.i : 0; if (MORCEAUX[L ? L.ids[i] : S.j].t == null) i++;
    return { m: MORCEAUX[[S.j, S.l[0], S.j, S.l[1]][i % 4]], L: L };
  }
  function radioInfo() {
    if (radio.i < 0) return null;
    var S = STATIONS[radio.i], c = enCours(), n = Math.floor((Date.now() - radio.depuis) / 9000), g = Math.floor(n / 3), mots = MOTS[S.id], txt;
    if (n % 3 === 0) txt = 'En ce moment · « ' + c.m.t + ' » — ' + c.m.a; else if (n % 3 === 1) txt = S.an + ' · ' + mots[g % mots.length]; else txt = ADS[(g + radio.i * 2) % ADS.length];
    return { st: S, ad: txt, bar: c.L && c.L.base != null && ac ? Math.max(0, Math.floor((ac.currentTime - c.L.t0) / compile(MORCEAUX[c.L.ids[c.L.i]]).mes)) : 0, titre: c.m.t, artiste: c.m.a, animateur: S.an };
  }

  /* ================= 10. commandes ================= */
  function reprend() { if (ac && on && ac.state !== 'running' && ac.resume) { try { var p = ac.resume(); if (p && p.catch) p.catch(function () { /* pas encore de geste */ }); } catch (e) { /* ignoré */ } } }
  function unlock() {
    geste = Date.now(); if (!on) return; var neuf = !ac, c = ctx(true); if (!c) return;
    if (neuf) { attente = PREMIERS.slice(); }
    if (c.state !== 'running') { reprend(); try { var s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); } catch (e) { /* ignoré */ } }
  }
  function setOn(v) {
    on = !!v; if (!ac) return;
    if (!on) { stopLoops(); titreOn = false; vers(bus.maitre.gain, 0, 0.04); if (!essai) setTimeout(function () { if (!on && ac && ac.suspend) ac.suspend(); }, 300); }
    else { reprend(); vers(bus.maitre.gain, VOL.maitre, 0.05); }
  }
  function stopLoops() {
    if (!ac) return; var k;
    etat.vif = false; etat.px = null; coupeMoteur();
    if (decor) for (k in decor) decor[k].regle(0, 0.05); if (mv) for (k in mv.B) mv.B[k].regle(0, 0.05); etat.usine = etat.td = null;
    mourants.forEach(function (m) { m.stop(); });
    for (k in lecteurs) if (lecteurs[k].actif && lecteurs[k].nom !== 'titre') { lecteurs[k].arrete(0.06); if (k[0] !== 'r') lecteurs[k].base = null; }
    if (!essai) setTimeout(function () { if (!etat.vif && ac) { if (decor) for (var j in decor) decor[j].regle(0, 0); if (mv) for (j in mv.B) mv.B[j].regle(0, 0); for (var i = mourants.length - 1; i >= 0; i--) if (mourants[i].stop()) mourants.splice(i, 1); } }, 1900);
  }
  var NOMS = { musique: 'musique', music: 'musique', effets: 'effets', sfx: 'effets', ambiance: 'ambiance', maitre: 'maitre', general: 'maitre' };
  function setVolume(cat, v) { cat = NOMS[cat]; if (!cat || !isFinite(v)) return; VOL[cat] = borne(+v, 0, 1); if (bus && ac) vers(bus[cat].gain, cat === 'maitre' && !on ? 0 : VOL[cat] * (cat === 'musique' ? baisse : 1), 0.06); }
  function getVolume(cat) { return VOL[NOMS[cat]]; }
  function duck(actif, reste) { baisse = actif ? (typeof reste === 'number' ? borne(reste, 0, 1) : 0.3) : 1; if (bus && ac) vers(bus.musique.gain, VOL.musique * baisse, actif ? 0.12 : 0.5); }
  function titre(actif) { titreOn = !!actif; if (titreOn) etat.vif = false; }

  if (typeof document !== 'undefined' && document.addEventListener) {
    /* iOS verrouillé, appel entrant, onglet caché : on suspend puis on reprend au retour ou au premier geste. */
    document.addEventListener('visibilitychange', function () { if (!ac) return; if (document.hidden) { if (ac.suspend) ac.suspend(); } else reprend(); });
    ['touchend', 'pointerup', 'keydown'].forEach(function (e) { document.addEventListener(e, function () { if (on && (!ac || ac.state !== 'running')) unlock(); }, { passive: true, capture: true }); });
    if (typeof window !== 'undefined') { window.addEventListener('pageshow', reprend); window.addEventListener('focus', reprend); }
  }

  return { STATIONS: STATIONS, radioNext: radioNext, radioSet: radioSet, radioInfo: radioInfo, thunder: thunder, unlock: unlock, play: play, setOn: setOn, loops: loops, stopLoops: stopLoops, isOn: function () { return on; },
    setVolume: setVolume, getVolume: getVolume, duck: duck, titre: titre, pas: pas, evenement: evenement,
    /* pour les tests : rendu dans un OfflineAudioContext */
    _essai: function (c) { essai = true; etat.vif = false; etat.maj = etat.t = 0; etat.tq = -9; mourants = []; radio.i = -1; titreOn = false; baisse = 1; nbFx = 0; installe(c); return { tic: tic, sons: Object.keys(FX), morceaux: MORCEAUX, compile: compile, melodie: melodie, accord: accord, voix: function () { return { musique: voix, effets: nbFx, notes: Object.keys(ech).length, octets: echO, boucles: nbBo }; }, instruments: Object.keys(INST), percus: Object.keys(PERC), sonFx: sonFx, moteurs: Object.keys(MOTEURS), boucles: function () { installeDecor(); var L = []; for (var k in decor) L.push([k, decor[k]]); for (k in MOTEURS) { var m = new Moteur(k); L.push(['moteur ' + k, m.a]); } mv = monteMonde(); for (k in mv.B) L.push(['monde ' + k, mv.B[k]]); return L; }, alias: ALIAS, fx: FX, note: function (i, m) { return fabrique(cleNote(i, m), i, m); } }; } };
})();
