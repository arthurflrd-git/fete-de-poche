/* Fête de poche — Party3D : kit 3D commun des jeux d'arène (inspiré du rendu de Grand Parcours).
 * Ce fichier n'enregistre aucun jeu. Le haut (maths, interpolation) est pur et chargé dans Node ;
 * tout ce qui touche au DOM / WebGL n'est appelé que depuis mount / render / unmount d'un jeu.
 *
 * Convention d'axes (caméras du kit) : le sol est le plan y = 0, droite de l'écran = +x, bas de l'écran = +z.
 * Un personnage regarde vers +z quand son angle a = 0 ; a = Party3D.yaw(vx, vz) = atan2(vx, vz).
 *
 *   --- pur (Node) ---
 *   Party3D.rng(seed) · clamp · lerp · wrapA(angle) · yaw(vx, vz) · r2(x) · mix(hexA, hexB, t) · shade(hex, f)
 *   Party3D.readMove(msg)          → {x, z} validé (norme ≤ 1) depuis un message {t:'mv', x, z}
 *   Party3D.interp({delay, jump, angles})  tampon d'interpolation entre snapshots (temps hôte T en s)
 *   --- DOM / WebGL ---
 *   Party3D.create(el, ctx, {frame(dt, view, t), fog:[near, far], particles:true, bg:true}) → Promise<view>
 *        (la promesse a aussi .dispose() : à appeler dans unmount, même si la 3D n'est pas encore prête)
 *   Party3D.controls(el, ctx, {buttons:[{id, label, color}], onMove(x, z), onButton(id, down), send:true})
 *   Party3D.hud(el, ctx) → {timer, scores, big, countdown, note, end, dispose}
 *   Voir site/js/GAMES.md, section « Kit 3D (Party3D) », pour l'API complète de view.
 */
(function (global) {
  'use strict';
  var INK = '#1E1A3A';
  var P3 = {};

  /* ================================ pur ================================ */
  P3.rng = function (seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function wrapA(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  P3.clamp = clamp;
  P3.lerp = function (a, b, k) { return a + (b - a) * k; };
  P3.wrapA = wrapA;
  P3.yaw = function (vx, vz) { return Math.atan2(vx, vz); };
  P3.r2 = function (x) { return Math.round(x * 100) / 100; };
  function shade(hex, f) {
    var n = parseInt(String(hex || '#888888').replace('#', ''), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(c) { return Math.max(0, Math.min(255, Math.round(f > 0 ? c + (255 - c) * f : c * (1 + f)))); }
    return '#' + ((1 << 24) + (m(r) << 16) + (m(g) << 8) + m(b)).toString(16).slice(1);
  }
  function mix(a, b, t) {
    var x = parseInt(String(a).slice(1), 16), y = parseInt(String(b).slice(1), 16);
    var r = Math.round(((x >> 16) & 255) * (1 - t) + ((y >> 16) & 255) * t), g = Math.round(((x >> 8) & 255) * (1 - t) + ((y >> 8) & 255) * t), bl = Math.round((x & 255) * (1 - t) + (y & 255) * t);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
  }
  P3.shade = shade; P3.mix = mix;
  P3.readMove = function (m) {
    var x = m ? +m.x : 0, z = m ? +m.z : 0;
    if (!isFinite(x) || !isFinite(z)) return { x: 0, z: 0 };
    var l = Math.sqrt(x * x + z * z);
    if (l > 1) { x /= l; z /= l; }
    return { x: x, z: z };
  };

  /* Interpolation : ip.push(T, entités) à chaque snapshot (T = temps de simulation de l'hôte, en s ;
   * entités = {id: {x, z, a, …}} ou tableau d'objets portant .id). ip.get(id) → objet interpolé à l'instant
   * de rendu (≈ dernier snapshot − delay) : les champs numériques présents dans les deux snapshots sont
   * interpolés (les angles listés dans opts.angles en passant par le plus court), les autres viennent du plus récent.
   * Un saut de plus de opts.jump (réapparition) n'est pas interpolé. */
  P3.interp = function (opts) {
    opts = opts || {};
    var delay = opts.delay == null ? 0.1 : opts.delay, jump = opts.jump || 4, angles = {};
    (opts.angles || ['a', 'yaw']).forEach(function (k) { angles[k] = 1; });
    var buf = [], off = null;
    function nowS() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }
    var ip = {
      push: function (T, ents) {
        if (typeof T !== 'number') return;
        var m = ents;
        if (Array.isArray(ents)) { m = {}; ents.forEach(function (e) { if (e && e.id !== undefined) m[e.id] = e; }); }
        var now = nowS(), o = now - T;
        if (buf.length && T < buf[buf.length - 1].T) buf = []; // nouvelle manche
        if (buf.length && T === buf[buf.length - 1].T) { buf[buf.length - 1].m = m; return; }
        if (off == null || Math.abs(o - off) > 1) off = o; else if (o < off) off = o; else off += (o - off) * 0.03;
        buf.push({ T: T, m: m || {} });
        if (buf.length > 12) buf.shift();
      },
      now: function () { return off == null ? 0 : nowS() - off - delay; },
      ids: function () { return buf.length ? Object.keys(buf[buf.length - 1].m) : []; },
      latest: function (id) { return buf.length ? buf[buf.length - 1].m[id] || null : null; },
      get: function (id) {
        if (!buf.length) return null;
        var rt = ip.now(), a = null, c = null;
        for (var i = buf.length - 1; i >= 0; i--) {
          var e = buf[i].m[id]; if (!e) continue;
          if (buf[i].T <= rt) { a = buf[i]; break; }
          c = buf[i];
        }
        if (!a && !c) return null;
        if (!a) a = c; if (!c) c = a;
        var ea = a.m[id], ec = c.m[id], k = c.T > a.T ? clamp((rt - a.T) / (c.T - a.T), 0, 1) : 0;
        if (Math.abs((ec.x || 0) - (ea.x || 0)) > jump || Math.abs((ec.z || 0) - (ea.z || 0)) > jump || Math.abs((ec.y || 0) - (ea.y || 0)) > jump) k = 1;
        var out = {};
        for (var key in ec) {
          var vb = ec[key], va = ea[key];
          if (typeof vb === 'number' && typeof va === 'number') out[key] = angles[key] ? va + wrapA(vb - va) * k : va + (vb - va) * k;
          else out[key] = vb;
        }
        return out;
      },
      reset: function () { buf = []; off = null; }
    };
    return ip;
  };

  /* ================================ 3D ================================ */
  function hasDom() { return typeof document !== 'undefined' && typeof window !== 'undefined'; }
  function canvasTex(T, w, h, draw) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    return new T.CanvasTexture(cv);
  }

  // fusion de géométries (couleurs par sommet, faces du dessus claires / côtés plus sombres)
  function Merger(T) { this.T = T; this.pos = []; this.col = []; this.c1 = new T.Color(); this.c2 = new T.Color(); this.a = new T.Vector3(); this.b = new T.Vector3(); this.c = new T.Vector3(); this.e = new T.Vector3(); this.f = new T.Vector3(); }
  Merger.prototype.add = function (geo, m, color, side) {
    var g = geo.index ? (geo.userData.ni || (geo.userData.ni = geo.toNonIndexed())) : geo;
    var pa = g.attributes.position.array, P = this.pos, C = this.col, A = this.a, B = this.b, Cc = this.c;
    var c1 = this.c1.set(color), c2 = this.c2.set(side || color);
    for (var i = 0; i < pa.length; i += 9) {
      A.set(pa[i], pa[i + 1], pa[i + 2]).applyMatrix4(m); B.set(pa[i + 3], pa[i + 4], pa[i + 5]).applyMatrix4(m); Cc.set(pa[i + 6], pa[i + 7], pa[i + 8]).applyMatrix4(m);
      P.push(A.x, A.y, A.z, B.x, B.y, B.z, Cc.x, Cc.y, Cc.z);
      this.e.subVectors(B, A); this.f.subVectors(Cc, A); this.e.cross(this.f).normalize();
      var ny = this.e.y, sh = ny > 0.5 ? 1 : ny < -0.5 ? 0.6 : 0.82, cc = ny > 0.5 ? c1 : c2;
      for (var k = 0; k < 3; k++) C.push(cc.r * sh, cc.g * sh, cc.b * sh);
    }
    return this;
  };
  Merger.prototype.geometry = function () {
    var T = this.T, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  };

  function makeGeos(T) {
    return {
      box: new T.BoxGeometry(1, 1, 1), cyl6: new T.CylinderGeometry(1, 1, 1, 6), cyl10: new T.CylinderGeometry(0.5, 0.5, 1, 10),
      cyl24: new T.CylinderGeometry(1, 1, 1, 32), cone6: new T.ConeGeometry(1, 1, 6), cone8: new T.ConeGeometry(0.5, 1, 8),
      ico: new T.IcosahedronGeometry(0.5, 0), ico1: new T.IcosahedronGeometry(0.5, 1), dode: new T.DodecahedronGeometry(0.5, 0),
      tor: new T.TorusGeometry(0.5, 0.18, 6, 14), octa: new T.OctahedronGeometry(0.5, 0), sph: new T.SphereGeometry(0.5, 8, 6)
    };
  }

  /* -------- décor 3D par nom (Themes.DECO_NAMES) : f(M, x, y, z, s) ajoute des primitives au Merger -------- */
  function decoBuilders(G, P, mat) {
    var trunk = '#8B5A2B';
    function tree(M, x, y, z, s, cols, n) {
      M.add(G.cyl6, mat(x, y + 0.25 * s, z, 0.14 * s, 0.5 * s, 0.14 * s), trunk);
      for (var i = 0; i < n; i++) M.add(G.cone6, mat(x, y + (0.75 + i * 0.5) * s, z, (0.85 - i * 0.2) * s, 0.9 * s, (0.85 - i * 0.2) * s, 0, i * 0.4, 0), cols[i % cols.length]);
    }
    function rockP(M, x, y, z, s, col) { M.add(G.dode, mat(x, y + 0.3 * s, z, 1.1 * s, 0.8 * s, 0.9 * s, 0, s * 3, 0), col || '#9AA0A6'); }
    function mush(M, x, y, z, s) {
      M.add(G.cyl10, mat(x, y + 0.25 * s, z, 0.3 * s, 0.5 * s, 0.3 * s), '#FFF4E0');
      M.add(G.sph, mat(x, y + 0.55 * s, z, 0.9 * s, 0.5 * s, 0.9 * s), '#E63946');
      M.add(G.sph, mat(x + 0.2 * s, y + 0.75 * s, z - 0.15 * s, 0.15 * s), '#FFFFFF');
    }
    return {
      sapin: function (M, x, y, z, s) { tree(M, x, y, z, s, ['#2A9D5C', '#23864E'], 3); M.add(G.octa, mat(x, y + 2.1 * s, z, 0.3 * s), '#FFD23F'); M.add(G.cone6, mat(x, y + 1.85 * s, z, 0.22 * s, 0.3 * s, 0.22 * s), '#FFFFFF'); },
      cadeau: function (M, x, y, z, s) { var cs = ['#E63946', '#3A86FF', '#FFD23F', '#9B5DE5']; var cc = cs[Math.floor(Math.abs(x * 7 + z * 3)) % 4]; M.add(G.box, mat(x, y + 0.35 * s, z, 0.7 * s), cc); M.add(G.box, mat(x, y + 0.36 * s, z, 0.72 * s, 0.72 * s, 0.14 * s), '#FFFFFF'); M.add(G.box, mat(x, y + 0.36 * s, z, 0.14 * s, 0.72 * s, 0.72 * s), '#FFFFFF'); M.add(G.tor, mat(x, y + 0.78 * s, z, 0.3 * s, 0.3 * s, 0.3 * s, 0, 0.6, 0), '#FFFFFF'); },
      bonhomme: function (M, x, y, z, s) { M.add(G.sph, mat(x, y + 0.4 * s, z, 0.8 * s), '#FFFFFF'); M.add(G.sph, mat(x, y + 0.95 * s, z, 0.56 * s), '#FFFFFF'); M.add(G.cone8, mat(x, y + 0.98 * s, z + 0.3 * s, 0.1 * s, 0.3 * s, 0.1 * s, Math.PI / 2, 0, 0), '#FF8A3D'); M.add(G.cyl10, mat(x, y + 1.28 * s, z, 0.4 * s, 0.3 * s, 0.4 * s), INK); M.add(G.cyl10, mat(x, y + 1.14 * s, z, 0.62 * s, 0.04 * s, 0.62 * s), INK); M.add(G.tor, mat(x, y + 0.72 * s, z, 0.55 * s, 0.55 * s, 0.8 * s, Math.PI / 2, 0, 0), '#E63946'); },
      'sucre-orge': function (M, x, y, z, s) { for (var i = 0; i < 6; i++) M.add(G.cyl10, mat(x, y + (0.12 + i * 0.22) * s, z, 0.18 * s, 0.22 * s, 0.18 * s), i % 2 ? '#E63946' : '#FFFFFF'); M.add(G.tor, mat(x + 0.2 * s, y + 1.38 * s, z, 0.4 * s, 0.4 * s, 0.4 * s), '#E63946'); },
      etoile: function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.5 * s, z, 0.06 * s, 1 * s, 0.06 * s), '#C9A227'); M.add(G.octa, mat(x, y + 1.25 * s, z, 0.7 * s, 0.9 * s, 0.25 * s, 0, 0, 0), '#FFD23F'); M.add(G.octa, mat(x, y + 1.25 * s, z, 0.9 * s, 0.55 * s, 0.22 * s, 0, 0, 0.79), '#FFE680'); },
      fleur: function (M, x, y, z, s) { M.add(G.cyl6, mat(x, y + 0.35 * s, z, 0.05 * s, 0.7 * s, 0.05 * s), '#3E8E3A'); for (var i = 0; i < 5; i++) { var a = i * 1.2566; M.add(G.sph, mat(x + Math.cos(a) * 0.2 * s, y + 0.75 * s, z + Math.sin(a) * 0.2 * s, 0.24 * s, 0.1 * s, 0.24 * s), P.accent); } M.add(G.sph, mat(x, y + 0.78 * s, z, 0.18 * s), '#FFD23F'); },
      tulipe: function (M, x, y, z, s) { M.add(G.cyl6, mat(x, y + 0.3 * s, z, 0.05 * s, 0.6 * s, 0.05 * s), '#3E8E3A'); M.add(G.cone8, mat(x, y + 0.75 * s, z, 0.5 * s, 0.5 * s, 0.5 * s, Math.PI, 0, 0), '#FF4F6D'); M.add(G.sph, mat(x + 0.12 * s, y + 0.25 * s, z, 0.12 * s, 0.3 * s, 0.06 * s, 0, 0, -0.6), '#5BB84A'); },
      papillon: function (M, x, y, z, s) { var h = y + 1 * s; M.add(G.sph, mat(x, h, z, 0.08 * s, 0.08 * s, 0.34 * s), INK); M.add(G.sph, mat(x - 0.22 * s, h + 0.05 * s, z, 0.4 * s, 0.04 * s, 0.34 * s, 0, 0, 0.4), '#A78BFA'); M.add(G.sph, mat(x + 0.22 * s, h + 0.05 * s, z, 0.4 * s, 0.04 * s, 0.34 * s, 0, 0, -0.4), '#A78BFA'); M.add(G.cyl6, mat(x, y + 0.45 * s, z, 0.03 * s, 0.9 * s, 0.03 * s), '#3E8E3A'); },
      'arbre-fleuri': function (M, x, y, z, s) { M.add(G.cyl6, mat(x, y + 0.5 * s, z, 0.16 * s, 1 * s, 0.16 * s), trunk); M.add(G.ico, mat(x, y + 1.4 * s, z, 1.5 * s), '#FFC2DD'); M.add(G.ico, mat(x + 0.4 * s, y + 1.2 * s, z - 0.3 * s, 0.9 * s), '#FF9CC8'); },
      champignon: mush,
      pin: function (M, x, y, z, s) { tree(M, x, y, z, s * 1.2, ['#2F6B3A', '#285C32'], 3); },
      souche: function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.25 * s, z, 0.9 * s, 0.5 * s, 0.9 * s), '#8B5A2B'); M.add(G.cyl10, mat(x, y + 0.51 * s, z, 0.78 * s, 0.02 * s, 0.78 * s), '#D9A066'); },
      buisson: function (M, x, y, z, s) { M.add(G.ico, mat(x, y + 0.4 * s, z, 1 * s), '#4E9A3A'); M.add(G.ico, mat(x + 0.5 * s, y + 0.3 * s, z, 0.7 * s), '#5BAA45'); },
      rocher: function (M, x, y, z, s) { rockP(M, x, y, z, s); },
      palmier: function (M, x, y, z, s) { for (var i = 0; i < 4; i++) M.add(G.cyl6, mat(x + i * i * 0.04 * s, y + (0.3 + i * 0.55) * s, z, 0.13 * s, 0.6 * s, 0.13 * s, 0, 0, -i * 0.08), '#A0703C'); for (var k = 0; k < 5; k++) { var a = k * 1.2566; M.add(G.box, mat(x + 0.5 * s + Math.cos(a) * 0.5 * s, y + 2.25 * s, z + Math.sin(a) * 0.5 * s, 1.2 * s, 0.06 * s, 0.34 * s, 0, -a, -0.35), '#2EAA5C'); } M.add(G.sph, mat(x + 0.5 * s, y + 2.1 * s, z, 0.26 * s), '#6B4423'); },
      parasol: function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.7 * s, z, 0.06 * s, 1.4 * s, 0.06 * s), '#FFFFFF'); M.add(G.cone8, mat(x, y + 1.45 * s, z, 2 * s, 0.5 * s, 2 * s), P.accent); M.add(G.cone8, mat(x, y + 1.47 * s, z, 0.9 * s, 0.53 * s, 0.9 * s), '#FFF4E0'); },
      coquillage: function (M, x, y, z, s) { M.add(G.cone8, mat(x, y + 0.2 * s, z, 0.9 * s, 0.4 * s, 0.7 * s, 0, 0.5, 0), '#FFB4A2'); M.add(G.sph, mat(x, y + 0.05 * s, z, 0.5 * s, 0.1 * s, 0.4 * s), '#FF9C87'); },
      crabe: function (M, x, y, z, s) { M.add(G.sph, mat(x, y + 0.25 * s, z, 0.8 * s, 0.4 * s, 0.6 * s), '#FF5A3C'); [-1, 1].forEach(function (d) { M.add(G.sph, mat(x + d * 0.5 * s, y + 0.35 * s, z + 0.25 * s, 0.26 * s), '#FF5A3C'); M.add(G.sph, mat(x + d * 0.12 * s, y + 0.5 * s, z + 0.2 * s, 0.1 * s), INK); }); },
      bouee: function (M, x, y, z, s) { M.add(G.tor, mat(x, y + 0.12 * s, z, 1 * s, 1 * s, 1 * s, Math.PI / 2, 0, 0), '#FF4F4F'); M.add(G.tor, mat(x, y + 0.13 * s, z, 1.02 * s, 1.02 * s, 0.5 * s, Math.PI / 2, 0, 0.8), '#FFFFFF'); },
      citrouille: function (M, x, y, z, s) { M.add(G.sph, mat(x, y + 0.35 * s, z, 0.95 * s, 0.7 * s, 0.95 * s), '#FF7A1A'); M.add(G.cyl6, mat(x, y + 0.75 * s, z, 0.06 * s, 0.2 * s, 0.06 * s), '#3E8E3A'); M.add(G.box, mat(x - 0.16 * s, y + 0.42 * s, z + 0.44 * s, 0.14 * s, 0.14 * s, 0.05 * s, 0, 0, 0.78), '#2A0F00'); M.add(G.box, mat(x + 0.16 * s, y + 0.42 * s, z + 0.44 * s, 0.14 * s, 0.14 * s, 0.05 * s, 0, 0, 0.78), '#2A0F00'); },
      tombe: function (M, x, y, z, s) { M.add(G.box, mat(x, y + 0.45 * s, z, 0.7 * s, 0.9 * s, 0.22 * s), '#8A8FA8'); M.add(G.cyl10, mat(x, y + 0.9 * s, z, 0.7 * s, 0.22 * s, 0.7 * s, Math.PI / 2, 0, 0), '#8A8FA8'); M.add(G.box, mat(x, y + 0.08 * s, z + 0.3 * s, 0.8 * s, 0.16 * s, 0.5 * s), '#5E5470'); },
      'arbre-mort': function (M, x, y, z, s) { M.add(G.cyl6, mat(x, y + 0.8 * s, z, 0.12 * s, 1.6 * s, 0.12 * s), '#3B2F4A'); M.add(G.cyl6, mat(x + 0.3 * s, y + 1.3 * s, z, 0.06 * s, 0.8 * s, 0.06 * s, 0, 0, -0.8), '#3B2F4A'); M.add(G.cyl6, mat(x - 0.25 * s, y + 1.1 * s, z, 0.05 * s, 0.6 * s, 0.05 * s, 0, 0, 0.9), '#3B2F4A'); },
      fantome: function (M, x, y, z, s) { var h = y + 0.3 * s; M.add(G.sph, mat(x, h + 0.7 * s, z, 0.8 * s, 0.8 * s, 0.8 * s), '#F4F0FF'); M.add(G.cone8, mat(x, h + 0.3 * s, z, 1.6 * s, 0.8 * s, 1.6 * s, Math.PI, 0, 0), '#F4F0FF'); [-0.14, 0.14].forEach(function (d) { M.add(G.sph, mat(x + d * s, h + 0.8 * s, z + 0.36 * s, 0.12 * s, 0.16 * s, 0.06 * s), '#1A0F2E'); }); },
      chaudron: function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.35 * s, z, 0.9 * s, 0.7 * s, 0.9 * s), '#2B2238'); M.add(G.cyl10, mat(x, y + 0.71 * s, z, 0.8 * s, 0.04 * s, 0.8 * s), '#9BE564'); M.add(G.sph, mat(x + 0.15 * s, y + 0.8 * s, z, 0.16 * s), '#C8FF9E'); },
      planete: function (M, x, y, z, s) { M.add(G.ico1, mat(x, y + 1.3 * s, z, 0.9 * s), P.accent); M.add(G.tor, mat(x, y + 1.3 * s, z, 1.5 * s, 1.5 * s, 0.4 * s, 1.2, 0.3, 0), P.accent2); },
      fusee: function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.7 * s, z, 0.5 * s, 1.2 * s, 0.5 * s), '#E8ECFF'); M.add(G.cone8, mat(x, y + 1.6 * s, z, 0.5 * s, 0.6 * s, 0.5 * s), P.accent); M.add(G.sph, mat(x, y + 0.95 * s, z + 0.24 * s, 0.2 * s), P.accent2); [0, 2.09, 4.19].forEach(function (a) { M.add(G.box, mat(x + Math.sin(a) * 0.28 * s, y + 0.25 * s, z + Math.cos(a) * 0.28 * s, 0.05 * s, 0.45 * s, 0.3 * s, 0, a, 0), P.accent); }); },
      cratere: function (M, x, y, z, s) { M.add(G.tor, mat(x, y + 0.05 * s, z, 1.4 * s, 1.4 * s, 0.6 * s, Math.PI / 2, 0, 0), '#6A6F98'); M.add(G.cyl10, mat(x, y + 0.02 * s, z, 1.3 * s, 0.04 * s, 1.3 * s), '#3E4270'); },
      antenne: function (M, x, y, z, s) { M.add(G.cyl10, mat(x, y + 0.5 * s, z, 0.08 * s, 1 * s, 0.08 * s), '#D8E4FF'); M.add(G.sph, mat(x, y + 1.05 * s, z, 0.9 * s, 0.25 * s, 0.9 * s, 0.6, 0, 0), '#D8E4FF'); M.add(G.sph, mat(x, y + 1.35 * s, z, 0.12 * s), '#FF3D3D'); },
      asteroide: function (M, x, y, z, s) { M.add(G.dode, mat(x, y + 0.9 * s, z, 1 * s, 0.8 * s, 0.9 * s, s, s * 2, 0), '#8A8FB8'); M.add(G.dode, mat(x + 0.6 * s, y + 0.3 * s, z, 0.4 * s, 0.35 * s, 0.4 * s, 0, s, 0), '#6A6F98'); }
    };
  }

  /* -------- chapeaux 3D (Skins.HATS) : ajoutés au groupe tête -------- */
  function addHat(T, G, head, id, skin) {
    if (!id) return;
    var M = new Merger(T), D = new T.Object3D();
    function m(x, y, z, sx, sy, sz, rx, ry, rz) { D.position.set(x, y, z); D.scale.set(sx, sy, sz); D.rotation.set(rx || 0, ry || 0, rz || 0); D.updateMatrix(); return D.matrix; }
    var y = skin === 'magicien' ? 0.78 : skin === 'lapin' ? 0.34 : 0.3, ok = true;
    switch (id) {
      case 'cotillon': M.add(G.cone8, m(0, y + 0.22, 0, 0.3, 0.45, 0.3), '#FF4F9A'); M.add(G.sph, m(0, y + 0.47, 0, 0.12, 0.12, 0.12), '#2EE6A8'); break;
      case 'couronne': M.add(G.cyl10, m(0, y + 0.07, 0, 0.44, 0.16, 0.44), '#FFD23F'); for (var i = 0; i < 5; i++) { var a = i * 1.2566; M.add(G.cone8, m(Math.sin(a) * 0.19, y + 0.2, Math.cos(a) * 0.19, 0.1, 0.16, 0.1), '#FFD23F'); } M.add(G.sph, m(0, y + 0.08, 0.22, 0.07, 0.07, 0.04), '#FF4F9A'); break;
      case 'casquette': M.add(G.sph, m(0, y, 0, 0.5, 0.36, 0.5), '#3A86FF'); M.add(G.box, m(0, y - 0.02, 0.28, 0.36, 0.03, 0.24), '#2B5FC7'); break;
      case 'aureole': M.add(G.tor, m(0, y + 0.22, 0, 0.42, 0.42, 0.42, Math.PI / 2, 0, 0), '#FFE680'); break;
      case 'noeud': M.add(G.cone8, m(0.12, y + 0.05, 0, 0.14, 0.2, 0.08, 0, 0, Math.PI / 2), '#FF4F9A'); M.add(G.cone8, m(0.32, y + 0.05, 0, 0.14, 0.2, 0.08, 0, 0, -Math.PI / 2), '#FF4F9A'); M.add(G.sph, m(0.22, y + 0.05, 0, 0.08, 0.08, 0.08), '#FF8FC2'); break;
      case 'diademe': M.add(G.tor, m(0, y - 0.02, 0, 0.5, 0.5, 0.36, Math.PI / 2 - 0.25, 0, 0), '#E8ECF7'); M.add(G.octa, m(0, y + 0.1, 0.16, 0.12, 0.16, 0.06), '#9B5DE5'); break;
      case 'paille': M.add(G.cyl10, m(0, y - 0.02, 0, 0.9, 0.03, 0.9), '#F4C95D'); M.add(G.cyl10, m(0, y + 0.08, 0, 0.44, 0.2, 0.44), '#F4C95D'); M.add(G.cyl10, m(0, y + 0.02, 0, 0.45, 0.05, 0.45), '#E63946'); break;
      case 'etoile': M.add(G.octa, m(0, y + 0.22, 0, 0.32, 0.36, 0.12), '#FFD23F'); M.add(G.octa, m(0, y + 0.22, 0, 0.36, 0.26, 0.1, 0, 0, 0.79), '#FFE680'); break;
      case 'helice': M.add(G.sph, m(0, y, 0, 0.48, 0.34, 0.48), '#FF8A3D'); M.add(G.cyl10, m(0, y + 0.2, 0, 0.03, 0.12, 0.03), INK); M.add(G.box, m(0, y + 0.26, 0, 0.6, 0.02, 0.08), '#2EE6A8'); break;
      case 'haut-de-forme': M.add(G.cyl10, m(0, y + 0.16, 0, 0.36, 0.36, 0.36), '#2A2440'); M.add(G.cyl10, m(0, y + 0.06, 0, 0.37, 0.07, 0.37), '#E63946'); M.add(G.cyl10, m(0, y - 0.01, 0, 0.62, 0.03, 0.62), '#2A2440'); break;
      case 'bandeau': M.add(G.tor, m(0, y - 0.12, 0, 0.62, 0.62, 0.4, Math.PI / 2, 0, 0), '#E63946'); M.add(G.box, m(0, y - 0.12, -0.32, 0.06, 0.14, 0.2, 0.5, 0, 0), '#E63946'); break;
      case 'antennes': [-1, 1].forEach(function (d) { M.add(G.cyl10, m(d * 0.12, y + 0.12, 0, 0.03, 0.3, 0.03, 0, 0, -d * 0.35), INK); M.add(G.sph, m(d * 0.18, y + 0.28, 0, 0.12, 0.12, 0.12), d < 0 ? '#FF4F9A' : '#2EE6A8'); }); break;
      case 'toque': M.add(G.cyl10, m(0, y + 0.06, 0, 0.4, 0.14, 0.4), '#FFFFFF'); M.add(G.sph, m(0, y + 0.22, 0, 0.5, 0.3, 0.5), '#FFFFFF'); break;
      case 'fleur': for (var k = 0; k < 5; k++) { var b = k * 1.2566; M.add(G.sph, m(-0.16 + Math.cos(b) * 0.07, y + 0.04 + Math.sin(b) * 0.07, 0.12, 0.08, 0.08, 0.05), '#FF8FC2'); } M.add(G.sph, m(-0.16, y + 0.04, 0.14, 0.06, 0.06, 0.04), '#FFD23F'); break;
      default: ok = false;
    }
    if (!ok) return;
    var mesh = new T.Mesh(M.geometry(), new T.MeshLambertMaterial({ vertexColors: true }));
    head.add(mesh);
  }

  /* ---------------------------------- création ---------------------------------- */
  P3.create = function (el, ctx, opts) {
    opts = opts || {};
    var cancelled = false, view = null;
    var th = (ctx && ctx.theme) || (global.Themes && global.Themes.get('printemps'));
    var P = th.palette;
    var wrap = document.createElement('div');
    wrap.className = 'p3';
    if (opts.bg !== false) wrap.style.background = 'linear-gradient(180deg,' + P.sky + ' 0%,' + P.sky2 + ' 46%,' + P.fog + ' 72%)';
    wrap.innerHTML = '<canvas class="p3-cv"></canvas><div class="p3-load">Chargement de la 3D…</div>';
    el.insertBefore(wrap, el.firstChild);
    var pr = global.Skins.loadThree().then(function (T) {
      if (cancelled) return null;
      view = build(T, wrap, ctx, th, opts);
      if (!view) return null;
      return view;
    }, function () {
      if (!cancelled) wrap.querySelector('.p3-load').textContent = 'Impossible de charger la 3D. Vérifie la connexion.';
      return null;
    });
    pr.dispose = function () {
      cancelled = true;
      if (view) view.dispose(); else if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    };
    return pr;
  };

  function build(T, wrap, ctx, th, opts) {
    var P = th.palette, cv = wrap.querySelector('.p3-cv');
    var mobile = !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
    var dpr = global.devicePixelRatio || 1, r;
    try { r = new T.WebGLRenderer({ canvas: cv, antialias: !mobile || dpr < 2, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { wrap.querySelector('.p3-load').textContent = 'La 3D n’est pas disponible sur cet appareil.'; return null; }
    var prMax = Math.min(dpr, mobile ? 1.75 : 2);
    r.setPixelRatio(prMax); r.setClearColor(0x000000, 0);
    var scene = new T.Scene();
    var fogN = opts.fog ? opts.fog[0] : 35, fogF = opts.fog ? opts.fog[1] : 120;
    scene.fog = new T.Fog(new T.Color(P.fog), fogN, fogF);
    var camera = new T.PerspectiveCamera(50, 1, 0.3, 500);
    camera.position.set(0, 14, 14); camera.lookAt(0, 0, 0);
    var dark = th.id === 'halloween' || th.id === 'espace';
    scene.add(new T.HemisphereLight(new T.Color(P.light), new T.Color(shade(P.ground2, -0.3)), dark ? 0.95 : 0.8));
    var sun = new T.DirectionalLight(new T.Color(P.light), dark ? 0.55 : 0.68);
    sun.position.set(-5, 12, 7); scene.add(sun);

    var G = makeGeos(T), D = new T.Object3D();
    function m4(x, y, z, sx, sy, sz, rx, ry, rz) {
      D.position.set(x || 0, y || 0, z || 0); D.scale.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz);
      D.rotation.set(rx || 0, ry || 0, rz || 0); D.updateMatrix();
      return D.matrix;
    }
    var vmat = new T.MeshLambertMaterial({ vertexColors: true });
    var mats = {};
    var shadowTex = canvasTex(T, 64, 64, function (g) { var gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(20,16,40,0.55)'); gr.addColorStop(1, 'rgba(20,16,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    var shadowGeo = new T.PlaneGeometry(1, 1); shadowGeo.rotateX(-Math.PI / 2);
    var shadowMat = new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    var listeners = [];
    function on(t, ev, fn) { t.addEventListener(ev, fn); listeners.push([t, ev, fn]); }

    var v = {
      THREE: T, T: T, scene: scene, camera: camera, renderer: r, root: wrap, canvas: cv, ctx: ctx, theme: th, palette: P, mobile: mobile,
      geo: G, vmat: vmat, m4: m4, groundY: 0, w: 1, h: 1, portrait: false, time: 0, avatars: {}, alive: true,
      hex: function (c) { return new T.Color(c); }
    };
    var cam = { mode: 'free', look: new T.Vector3(0, 0, 0), pos: new T.Vector3(0, 14, 14), init: false, trauma: 0 };
    v.cam = cam;
    v.mat = function (color, extra) {
      var key = color + (extra ? JSON.stringify(extra) : '');
      if (!mats[key]) { var o = { color: new T.Color(color) }; if (extra) for (var k in extra) o[k] = extra[k]; mats[key] = new T.MeshLambertMaterial(o); }
      return mats[key];
    };
    v.merger = function () {
      var M = new Merger(T);
      M.mesh = function (material) { var me = new T.Mesh(M.geometry(), material || vmat); return me; };
      return M;
    };
    v.add = function (o) { scene.add(o); return o; };
    v.canvasTex = function (w, h, draw) { return canvasTex(T, w, h, draw); };
    v.blob = function (size) { var s = new T.Mesh(shadowGeo, shadowMat); s.scale.set(size || 1, 1, size || 1); s.renderOrder = 1; scene.add(s); return s; };
    v.label = function (text, o) {
      o = o || {};
      var tx = canvasTex(T, 512, 128, function (g, w, h) {
        g.font = (o.font || '400 76px "Bagel Fat One", "Arial Black", sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = INK; g.strokeText(text, w / 2, h / 2 + 4);
        g.fillStyle = o.color || '#FFFFFF'; g.fillText(text, w / 2, h / 2 + 4);
      });
      var sp = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: o.depthTest !== false, fog: false }));
      var s = o.size || 2; sp.scale.set(s * 4, s, 1);
      return sp;
    };

    /* ------------------------------ caméras ------------------------------ */
    v.followCam = function (target, o) {
      o = o || {};
      cam.mode = 'follow'; cam.target = target;
      cam.dist = o.dist || 9; cam.height = o.height || 10; cam.lerp = o.lerp || 6; cam.ahead = o.ahead || 0;
      return v;
    };
    v.arenaCam = function (cx, cz, radius, o) {
      o = o || {};
      cam.mode = 'arena'; cam.cx = cx || 0; cam.cz = cz || 0; cam.r = radius || 10;
      cam.tilt = o.tilt || 58; cam.top = o.top == null ? 0.1 : o.top; cam.bottom = o.bottom == null ? 0.04 : o.bottom;
      cam.follow = o.follow || null; cam.followAmt = o.followAmt == null ? 0.25 : o.followAmt; cam.fitKey = '';
      cam.lerp = o.lerp || 4;
      return v;
    };
    v.shake = function (k) { cam.trauma = Math.min(1, cam.trauma + (k == null ? 0.4 : k)); };
    function tpos(t) { if (!t) return null; if (typeof t === 'function') return t(); if (t.position && t.isObject3D) return t.position; return t; }
    var tmpV = new T.Vector3();
    function fitArena() {
      var key = v.w + 'x' + v.h + ':' + cam.cx + ',' + cam.cz + ',' + cam.r + ',' + cam.tilt + ',' + cam.top + ',' + cam.bottom;
      if (cam.fitKey === key) return;
      cam.fitKey = key;
      var fov = v.portrait ? 52 : 42; camera.fov = fov; camera.aspect = v.w / v.h; camera.updateProjectionMatrix();
      var el = cam.tilt * Math.PI / 180, sy = Math.sin(el), cz = Math.cos(el), R = cam.r;
      var pts = [];
      for (var i = 0; i < 20; i++) { var a = i / 20 * Math.PI * 2; pts.push([cam.cx + Math.cos(a) * R, 0, cam.cz + Math.sin(a) * R]); if (i % 2 === 0) pts.push([cam.cx + Math.cos(a) * R * 0.85, 1.7, cam.cz + Math.sin(a) * R * 0.85]); }
      var yLo = -1 + 2 * cam.bottom, yHi = 1 - 2 * cam.top, xLim = 0.94;
      var lookZ = cam.cz, d = R * 3;
      function ext(dd, lz) {
        camera.position.set(cam.cx, sy * dd, lz + cz * dd); camera.lookAt(cam.cx, 0, lz); camera.updateMatrixWorld();
        var e = { x0: 9, x1: -9, y0: 9, y1: -9 };
        for (var k = 0; k < pts.length; k++) {
          tmpV.set(pts[k][0], pts[k][1], pts[k][2]).project(camera);
          if (tmpV.x < e.x0) e.x0 = tmpV.x; if (tmpV.x > e.x1) e.x1 = tmpV.x; if (tmpV.y < e.y0) e.y0 = tmpV.y; if (tmpV.y > e.y1) e.y1 = tmpV.y;
        }
        return e;
      }
      for (var it = 0; it < 4; it++) {
        var lo = R * 0.4, hi = R * 30;
        for (var b = 0; b < 22; b++) {
          var mid = (lo + hi) / 2, e = ext(mid, lookZ);
          var fits = e.x0 >= -xLim && e.x1 <= xLim && (e.y1 - e.y0) <= (yHi - yLo);
          if (fits) hi = mid; else lo = mid;
        }
        d = hi;
        var e2 = ext(d, lookZ), dy = (e2.y0 + e2.y1) / 2 - (yLo + yHi) / 2;
        lookZ -= dy * R * 0.8;
      }
      cam.aLook = new T.Vector3(cam.cx, 0, lookZ);
      cam.aPos = new T.Vector3(cam.cx, sy * d, lookZ + cz * d);
      cam.aDist = d;
      scene.fog.near = d * 1.05 + R * 0.5; scene.fog.far = scene.fog.near + 90;
    }
    function updateCam(dt) {
      var desiredPos = null, desiredLook = null, k = 1;
      if (cam.mode === 'arena') {
        fitArena();
        desiredPos = tmpA.copy(cam.aPos); desiredLook = tmpB.copy(cam.aLook);
        var f = tpos(cam.follow);
        if (f) { var dx = (f.x - cam.cx) * cam.followAmt, dz = (f.z - cam.cz) * cam.followAmt; desiredPos.x += dx; desiredPos.z += dz; desiredLook.x += dx; desiredLook.z += dz; }
        k = 1 - Math.exp(-dt * cam.lerp);
      } else if (cam.mode === 'follow') {
        var t = tpos(cam.target);
        if (t) {
          var pm = v.portrait ? 1.3 : 1, fov = v.portrait ? 60 : 50;
          if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
          desiredLook = tmpB.set(t.x, (t.y || 0) + 0.6, t.z - cam.ahead);
          desiredPos = tmpA.set(t.x, (t.y || 0) + cam.height * pm, t.z + cam.dist * pm);
          k = 1 - Math.exp(-dt * cam.lerp);
          var dd = Math.sqrt(cam.height * cam.height + cam.dist * cam.dist) * pm;
          scene.fog.near = dd + 12; scene.fog.far = dd + 90;
        }
      }
      if (desiredPos) {
        if (!cam.init) { cam.pos.copy(desiredPos); cam.look.copy(desiredLook); cam.init = true; }
        else { cam.pos.lerp(desiredPos, k); cam.look.lerp(desiredLook, k); }
      }
      camera.position.copy(cam.pos);
      if (cam.trauma > 0) {
        var s2 = cam.trauma * cam.trauma * 0.55, tt = v.time * 40;
        camera.position.x += Math.sin(tt * 1.3) * s2; camera.position.y += Math.sin(tt * 1.7 + 1) * s2 * 0.6; camera.position.z += Math.sin(tt * 1.1 + 2) * s2 * 0.5;
        cam.trauma = Math.max(0, cam.trauma - dt * 1.6);
      }
      camera.lookAt(cam.look);
    }
    var tmpA = new T.Vector3(), tmpB = new T.Vector3();

    /* ------------------------------ sol + décor ------------------------------ */
    v.ground = function (o) {
      o = o || {};
      var shape = o.shape || (o.w ? 'rect' : 'circle'), y = o.y || 0, top = o.color || P.ground, alt = o.color2 || mix(P.ground, P.ground2, 0.32);
      var side = shade(P.ground2, -0.12), rock = shade(P.ground2, -0.38), th2 = o.thickness || 1.2;
      var M = v.merger(), E = [], g = new T.Group();
      if (shape === 'rect') {
        var W = o.w, Dd = o.d || o.w, ts = o.tile || 2, nx = Math.max(1, Math.round(W / ts)), nz = Math.max(1, Math.round(Dd / ts));
        M.add(G.box, m4(0, y - th2 / 2 - 0.01, 0, W + 0.6, th2, Dd + 0.6), shade(top, -0.1), side);
        for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) {
          var c = o.pattern === 'none' ? top : ((i + j) % 2 ? top : alt);
          M.add(G.box, m4(-W / 2 + (i + 0.5) * W / nx, y - 0.05, -Dd / 2 + (j + 0.5) * Dd / nz, W / nx, 0.1, Dd / nz), c, side);
        }
        var hw = W / 2 + 0.3, hd = Dd / 2 + 0.3;
        E.push(-hw, y + 0.005, -hd, hw, y + 0.005, -hd, hw, y + 0.005, -hd, hw, y + 0.005, hd, hw, y + 0.005, hd, -hw, y + 0.005, hd, -hw, y + 0.005, hd, -hw, y + 0.005, -hd);
        if (o.under !== false) for (var q = 0; q < 6; q++) M.add(G.cone6, m4((q % 3 - 1) * W * 0.3, y - th2 - 3, (q < 3 ? -1 : 1) * Dd * 0.22, W * 0.22, 6 + (q % 2) * 2, Dd * 0.25, Math.PI, q, 0), rock);
      } else {
        var R = o.radius || 10, seg = shape === 'hex' ? 6 : 32, geoC = shape === 'hex' ? G.cyl6 : G.cyl24, rings = o.pattern === 'none' ? 1 : (o.rings || 4);
        M.add(geoC, m4(0, y - th2 / 2 - 0.02, 0, R + 0.25, th2, R + 0.25), shade(top, -0.12), side);
        for (var k = 0; k < rings; k++) {
          var rr = R * (1 - k / rings);
          M.add(geoC, m4(0, y - 0.04 + k * 0.012, 0, rr, 0.08, rr), k % 2 ? alt : top, side);
        }
        for (var s = 0; s < seg; s++) {
          var a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2;
          if (shape === 'hex') { a0 += Math.PI / 6; a1 += Math.PI / 6; }
          var RR = R + 0.25;
          E.push(Math.sin(a0) * RR, y + 0.005, Math.cos(a0) * RR, Math.sin(a1) * RR, y + 0.005, Math.cos(a1) * RR);
        }
        if (o.under !== false) {
          M.add(G.cone6, m4(0, y - th2 - R * 0.55, 0, R * 0.95, R * 1.1, R * 0.95, Math.PI, 0.3, 0), rock);
          for (var u = 0; u < 5; u++) { var au = u * 1.2566; M.add(G.cone6, m4(Math.cos(au) * R * 0.55, y - th2 - R * 0.35, Math.sin(au) * R * 0.55, R * 0.35, R * 0.7, R * 0.35, Math.PI, u, 0), shade(rock, 0.08)); }
        }
      }
      g.add(M.mesh());
      if (o.edge !== false) {
        var eg = new T.BufferGeometry(); eg.setAttribute('position', new T.Float32BufferAttribute(E, 3));
        g.add(new T.LineSegments(eg, new T.LineBasicMaterial({ color: new T.Color(INK), transparent: true, opacity: 0.45 })));
      }
      scene.add(g);
      v.groundY = y;
      if (o.sea !== false) addBackdrop(o.seaY == null ? y - 14 : o.seaY);
      return g;
    };
    var backdrop = false;
    function addBackdrop(seaY) {
      if (backdrop) return; backdrop = true;
      var id = th.id, R = P3.rng(1234);
      if (id !== 'espace') {
        var sea = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshLambertMaterial({ color: new T.Color(P.hazard) }));
        sea.rotation.x = -Math.PI / 2; sea.position.set(0, seaY, 0); scene.add(sea);
      } else {
        var sp = [];
        for (var i = 0; i < 700; i++) { var u = R() * 2 - 1, a = R() * Math.PI * 2, rr = Math.sqrt(1 - u * u); sp.push(Math.cos(a) * rr * 220, Math.abs(u) * 200 - 40, Math.sin(a) * rr * 220); }
        var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
        scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: true, fog: false })));
        var pl = new T.Mesh(G.ico1, new T.MeshLambertMaterial({ color: new T.Color(P.accent), fog: false })); pl.scale.set(40, 40, 40); pl.position.set(150, 40, -200); scene.add(pl);
        var ring = new T.Mesh(G.tor, new T.MeshLambertMaterial({ color: new T.Color(P.accent2), fog: false })); ring.scale.set(100, 100, 14); ring.position.copy(pl.position); ring.rotation.set(1.45, 0.25, 0.35); scene.add(ring);
      }
      if (id === 'halloween') { var moon = new T.Mesh(G.ico1, new T.MeshBasicMaterial({ color: 0xFFF1C9, fog: false })); moon.scale.set(30, 30, 30); moon.position.set(-90, 60, -170); scene.add(moon); }
    }
    v.decorRing = function (radius, count, o) {
      o = o || {};
      var R = P3.rng(o.seed || 4242), M = v.merger(), B = decoBuilders(G, P, m4);
      var names = (th.deco || []).filter(function (n) { return B[n]; });
      if (!names.length) names = ['rocher', 'buisson'];
      var rock = shade(P.ground2, -0.38), y0 = o.y == null ? v.groundY : o.y, spread = o.spread || 6;
      count = count || 16;
      for (var i = 0; i < count; i++) {
        var a = (i + R() * 0.6) / count * Math.PI * 2, d = radius + 1.5 + R() * spread;
        var x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (o.skip && o.skip(x, z)) continue;
        var y = y0 - 0.6 - R() * 2.2, rad = 1.3 + R() * 1.4;
        M.add(G.cyl6, m4(x, y - 0.4, z, rad, 0.8, rad, 0, R() * 3, 0), P.ground, shade(P.ground2, -0.12));
        M.add(G.cone6, m4(x, y - 0.8 - rad * 0.8, z, rad * 0.95, rad * 1.6, rad * 0.95, Math.PI, R() * 3, 0), rock);
        var n = 1 + Math.floor(R() * 2.4);
        for (var k = 0; k < n; k++) B[names[Math.floor(R() * names.length)]](M, x + (R() - 0.5) * rad * 0.9, y, z + (R() - 0.5) * rad * 0.9, 0.9 + R() * 0.9);
      }
      if (o.far !== false) {
        // grands éléments lointains + nuages
        var id = th.id, hill = id === 'noel' ? '#E8F0FF' : id === 'halloween' ? '#2B2240' : id === 'plage' ? '#E8C77A' : shade(P.ground2, -0.1);
        for (var j = 0; j < 14; j++) {
          var aa = j / 14 * Math.PI * 2 + R() * 0.3, dd = radius * 2.6 + 18 + R() * 20, hx = Math.cos(aa) * dd, hz = Math.sin(aa) * dd, hy = y0 - 22;
          if (id === 'espace') { if (R() < 0.6) M.add(G.dode, m4(hx, hy + 12 + R() * 10, hz, 3 + R() * 4, 2.5 + R() * 3, 3 + R() * 3, R(), R(), R()), '#6A6F98'); continue; }
          M.add(G.cone6, m4(hx, hy + 6, hz, 6 + R() * 6, 14 + R() * 10, 6 + R() * 6, 0, R() * 3, 0), hill);
          B[names[Math.floor(R() * names.length)]](M, hx * 0.92, hy + 4, hz * 0.92, 3 + R() * 3);
        }
        if (id !== 'espace' && id !== 'halloween') {
          for (var q = 0; q < 14; q++) {
            var ca = R() * Math.PI * 2, cd = radius + 14 + R() * 40, cx = Math.cos(ca) * cd, cz = Math.sin(ca) * cd, cy = 9 + R() * 12;
            for (var b = 0; b < 3; b++) M.add(G.ico, m4(cx + b * 2.2 - 2.2, cy + (b === 1 ? 0.8 : 0), cz, 3.5 - Math.abs(b - 1) * 1.2, 1.8, 2.6), '#FFFFFF');
          }
        }
      }
      var mesh = M.mesh(); scene.add(mesh); return mesh;
    };
    v.deco = function (name, x, y, z, s) { var M = v.merger(), B = decoBuilders(G, P, m4); (B[name] || B.rocher)(M, x, y, z, s || 1); var me = M.mesh(); scene.add(me); return me; };
    v.decoNames = function () { return Object.keys(decoBuilders(G, P, m4)); };

    // particules d'ambiance du thème (neige, pétales…) autour de la caméra
    var parts = null, partDir = 0;
    if (opts.particles !== false) {
      var id = th.id, R0 = P3.rng(99);
      var pcol = { noel: '#FFFFFF', printemps: '#FF9CC8', foret: '#E07A2E', plage: '#FFFFFF', halloween: '#C9A6FF', espace: '#FFFFFF' }[id] || '#FFFFFF';
      var pts = []; for (var j = 0; j < 200; j++) pts.push((R0() - 0.5) * 44, R0() * 18 - 4, (R0() - 0.5) * 44);
      var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      var dot = canvasTex(T, 32, 32, function (g) { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 13, 0, 7); g.fill(); });
      parts = new T.Points(pg, new T.PointsMaterial({ color: new T.Color(pcol), size: id === 'noel' ? 0.3 : 0.22, map: dot, transparent: true, opacity: 0.85, depthWrite: false, alphaTest: 0.1 }));
      parts.frustumCulled = false; partDir = id === 'plage' || id === 'halloween' ? 1 : id === 'espace' ? 0 : -1;
      scene.add(parts);
    }

    /* ------------------------------ personnages ------------------------------ */
    v.avatar = function (pid) {
      if (v.avatars[pid]) return v.avatars[pid];
      var pl = (ctx && ctx.player && ctx.player(pid)) || { skin: 'robot', color: '#999999', name: '?' };
      var g = global.Skins.makeSkin3D(T, { skin: pl.skin, color: pl.color });
      var feet = g.children.slice(-2), body = g.userData.body;
      var am = new T.MeshLambertMaterial({ color: body.material.color.clone().multiplyScalar(0.88) });
      var arms = [-1, 1].map(function (sd) {
        var pv = new T.Group(); pv.position.set(sd * 0.33, 0.55, 0.02);
        var a = new T.Mesh(G.sph, am); a.scale.set(0.13, 0.3, 0.13); a.position.y = -0.14; pv.add(a); g.add(pv); return pv;
      });
      addHat(T, G, g.userData.head, pl.hat, pl.skin);
      var root = new T.Group(); root.add(g); scene.add(root);
      var mList = [];
      g.traverse(function (o) { if (o.material && o.material.emissive && mList.indexOf(o.material) < 0) mList.push(o.material); });
      var av = { pid: pid, root: root, g: g, body: body, bs: body.scale.clone(), feet: feet, fb: feet.map(function (f) { return f.position.clone(); }), arms: arms,
        mats: mList, flashT: 0, flashC: new T.Color(1, 1, 1), ph: 0, sq: 0, wasAir: false, yaw: 0, spin: 0, px: 0, py: 0, pz: 0, sp: 0, vy: 0, init: false, shadow: v.blob(0.95), scale: 1 };
      var isMe = ctx && pid === ctx.me;
      if (!isMe) {
        var tx = canvasTex(T, 256, 64, function (c2) {
          c2.font = '800 34px "Bricolage Grotesque", system-ui, sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
          c2.lineJoin = 'round'; c2.lineWidth = 8; c2.strokeStyle = 'rgba(30,26,58,.92)'; c2.strokeText(pl.name || '?', 128, 34);
          c2.fillStyle = '#FFFFFF'; c2.fillText(pl.name || '?', 128, 34);
        });
        var spr = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false }));
        spr.position.y = 1.5; spr.renderOrder = 10; root.add(spr); av.tag = spr; av.tagW = 1.7; av.tagH = 0.42;
      } else {
        var mk = new T.Mesh(G.cone8, new T.MeshBasicMaterial({ color: new T.Color('#FFD23F'), fog: false, depthTest: false }));
        mk.rotation.x = Math.PI; mk.position.y = 1.55; mk.renderOrder = 11;
        var mo = new T.Mesh(G.cone8, new T.MeshBasicMaterial({ color: new T.Color(INK), fog: false, depthTest: false, side: T.BackSide }));
        mo.scale.set(1.25, 1.2, 1.25); mk.add(mo); mo.renderOrder = 10;
        root.add(mk); av.marker = mk;
      }
      v.avatars[pid] = av;
      return av;
    };
    v.removeAvatar = function (pid) {
      var av = v.avatars[pid]; if (!av) return;
      scene.remove(av.root); scene.remove(av.shadow);
      av.root.traverse(function (o) { if (o.material && o.material.map) o.material.map.dispose(); });
      delete v.avatars[pid];
    };
    v.prune = function (keep) { Object.keys(v.avatars).forEach(function (pid) { if (!keep[pid]) v.removeAvatar(pid); }); };
    v.flash = function (pid, color, dur) {
      var av = typeof pid === 'object' ? pid : v.avatars[pid]; if (!av) return;
      av.flashC.set(color || '#FFFFFF'); av.flashT = dur || 0.25; av.flashD = av.flashT;
    };
    v.squash = function (pid, k) { var av = typeof pid === 'object' ? pid : v.avatars[pid]; if (av) av.sq = k == null ? 1 : k; };
    // o = {x, y?, z, a?, air?, stun?, dash?, dead?, win?, hide?} ; la vitesse (marche) est déduite du déplacement
    v.animAvatar = function (av, o, dt) {
      if (typeof av !== 'object') av = v.avatar(av);
      var y = o.y || 0, t = v.time;
      dt = Math.max(dt, 1e-3);
      if (!av.init) { av.px = o.x; av.py = y; av.pz = o.z; av.yaw = o.a || 0; av.init = true; }
      var vx = (o.x - av.px) / dt, vz = (o.z - av.pz) / dt, vy = (y - av.py) / dt;
      if (vx * vx + vz * vz > 900) { vx = 0; vz = 0; }
      av.sp += (Math.min(9, Math.sqrt(vx * vx + vz * vz)) - av.sp) * Math.min(1, dt * 10);
      av.vy += (vy - av.vy) * Math.min(1, dt * 12);
      av.px = o.x; av.py = y; av.pz = o.z;
      av.root.position.set(o.x, y, o.z);
      var yawT = o.a != null ? o.a : (av.sp > 0.6 ? Math.atan2(vx, vz) : av.yaw);
      av.yaw += wrapA(yawT - av.yaw) * Math.min(1, dt * 14);
      av.root.rotation.y = av.yaw;
      if (o.stun) av.spin += dt * 13; else av.spin += wrapA(0 - av.spin) * Math.min(1, dt * 10);
      av.g.rotation.y = av.spin;
      var air = !!o.air && !o.dead;
      if (av.wasAir && !air) av.sq = Math.max(av.sq, 1);
      av.wasAir = air; av.sq = Math.max(0, av.sq - dt * 6);
      var run = air ? 0 : Math.min(1, av.sp / 5.5);
      av.ph += dt * (5 + av.sp * 2) * (air ? 0.35 : 1);
      var s = Math.sin(av.ph), cs = Math.cos(av.ph);
      for (var i = 0; i < 2; i++) {
        var sg = i ? -1 : 1, f = av.feet[i], b = av.fb[i];
        f.position.z = b.z + sg * s * 0.17 * run + (air ? (i ? -0.1 : 0.12) : 0);
        f.position.y = b.y + Math.max(0, sg * cs) * 0.1 * run + (air ? 0.06 : 0);
      }
      var up = air ? (av.vy > 0 ? 2.5 : 2.0 + Math.sin(t * 22) * 0.4) : o.dead ? 2.6 + Math.sin(t * 30) * 0.5 : 0.18;
      if (o.win) up = 2.7 + Math.sin(t * 8) * 0.3;
      if (o.arms != null) up = o.arms;
      av.arms[0].rotation.set(-s * 1.1 * run, 0, -up);
      av.arms[1].rotation.set(s * 1.1 * run, 0, up);
      var st = air ? (av.vy > 1 ? 0.14 : av.vy < -3 ? -0.04 : 0.05) : 0, sqz = av.sq * 0.28;
      av.body.scale.set(av.bs.x * (1 - st * 0.6 + sqz * 0.7), av.bs.y * (1 + st - sqz), av.bs.z * (1 - st * 0.6 + sqz * 0.7));
      var hop = o.win && !air ? Math.abs(Math.sin(t * 6)) * 0.35 : 0;
      av.g.position.y = Math.abs(s) * 0.05 * run + hop;
      av.g.rotation.x = run * 0.16 + (o.dash ? 0.55 : 0) + (o.stun ? -0.3 : 0);
      if (o.scale != null && o.scale !== av.scale) { av.scale = o.scale; av.g.scale.setScalar(o.scale); }
      // éclat (coup reçu)
      if (av.flashT > 0) {
        av.flashT = Math.max(0, av.flashT - dt);
        var fk = av.flashT / (av.flashD || 0.25);
        for (var mI = 0; mI < av.mats.length; mI++) av.mats[mI].emissive.copy(av.flashC).multiplyScalar(fk * 0.85);
        av.flashing = true;
      } else if (av.flashing) { av.flashing = false; for (var mJ = 0; mJ < av.mats.length; mJ++) av.mats[mJ].emissive.setRGB(0, 0, 0); }
      var vis = !o.hide;
      av.root.visible = vis;
      var gy = o.groundY != null ? o.groundY : v.groundY, hgt = y - gy;
      av.shadow.visible = vis && hgt > -0.5 && o.shadow !== false;
      var sc = clamp(1 - hgt * 0.12, 0.35, 1) * 0.95 * av.scale;
      av.shadow.position.set(o.x, gy + 0.03, o.z); av.shadow.scale.set(sc, 1, sc);
      av.o = o;
      return av;
    };

    /* ------------------------------ effets ------------------------------ */
    function Pool(geo, n, flat) {
      var im = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color: 0xffffff, flatShading: !!flat }), n);
      var white = new T.Color(1, 1, 1);
      for (var i = 0; i < n; i++) im.setColorAt(i, white);
      im.count = 0; im.frustumCulled = false; scene.add(im);
      return { im: im, n: n, list: [] };
    }
    var cubes = Pool(G.box, 320, true), puffs = Pool(G.ico, 120, true);
    function spawn(pool, p) { if (pool.list.length >= pool.n) pool.list.shift(); pool.list.push(p); }
    function colorOf(c) { return c instanceof T.Color ? c : new T.Color(c || '#FFFFFF'); }
    v.burst = function (x, y, z, o) {
      o = o || {};
      var n = o.count || 16, sp = o.speed || 5, cols = [].concat(o.color || ['#FFD23F', '#FFFFFF']), sz = o.size || 0.18;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, u = Math.random() * 0.9 + 0.1, s = sp * (0.5 + Math.random() * 0.6);
        spawn(cubes, { x: x, y: y, z: z, vx: Math.cos(a) * s * (1 - u * 0.5), vy: s * u * (o.up == null ? 1 : o.up), vz: Math.sin(a) * s * (1 - u * 0.5), g: o.gravity == null ? 14 : o.gravity, drag: 1.5,
          life: 0, max: (o.life || 0.7) * (0.7 + Math.random() * 0.6), sx: sz, sy: sz, sz: sz, rx: Math.random() * 6, ry: Math.random() * 6, rs: 8, c: colorOf(cols[i % cols.length]) });
      }
    };
    v.confetti = function (x, y, z, o) {
      o = o || {};
      var n = o.count || 40, cols = [].concat(o.color || ['#FF4F9A', '#FFD23F', '#2EE6A8', '#3A86FF', '#9B5DE5', '#FF8A3D']);
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, s = (o.speed || 4) * (0.4 + Math.random() * 0.8);
        spawn(cubes, { x: x, y: y, z: z, vx: Math.cos(a) * s, vy: 4 + Math.random() * 5, vz: Math.sin(a) * s, g: 6, drag: 2.2, life: 0, max: 1.6 + Math.random() * 1.2,
          sx: 0.2, sy: 0.025, sz: 0.12, rx: Math.random() * 6, ry: Math.random() * 6, rs: 5 + Math.random() * 6, c: colorOf(cols[i % cols.length]) });
      }
    };
    v.dust = function (x, y, z, o) {
      o = o || {};
      var n = o.count || 6, c = colorOf(o.color || mix(P.ground, '#FFFFFF', 0.55)), sz = o.size || 0.45;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, s = (o.speed || 1.6) * (0.5 + Math.random());
        spawn(puffs, { x: x + Math.cos(a) * 0.2, y: y + 0.1, z: z + Math.sin(a) * 0.2, vx: Math.cos(a) * s, vy: 0.6 + Math.random() * 0.8, vz: Math.sin(a) * s, g: 0, drag: 3, life: 0, max: 0.45 + Math.random() * 0.3,
          sx: sz, sy: sz, sz: sz, rx: Math.random() * 6, ry: Math.random() * 6, rs: 2, c: c, grow: true });
      }
    };
    function updPool(pool, dt) {
      var L = pool.list, k = 0, im = pool.im;
      for (var i = 0; i < L.length; i++) {
        var p = L[i]; p.life += dt;
        if (p.life >= p.max) continue;
        var dr = Math.exp(-p.drag * dt);
        p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < v.groundY + 0.02 && p.g > 0) { p.y = v.groundY + 0.02; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
        p.rx += p.rs * dt; p.ry += p.rs * 0.7 * dt;
        var f = p.life / p.max, sc = p.grow ? (f < 0.3 ? 0.4 + f * 2 : 1) * (1 - f * f) : (f > 0.7 ? (1 - f) / 0.3 : 1);
        D.position.set(p.x, p.y, p.z); D.rotation.set(p.rx, p.ry, 0); D.scale.set(p.sx * sc, p.sy * sc, p.sz * sc); D.updateMatrix();
        im.setMatrixAt(k, D.matrix); im.setColorAt(k, p.c);
        L[k++] = p;
      }
      L.length = k; im.count = k;
      if (k) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    }
    var pops = [];
    v.popText = function (x, y, z, text, color, o) {
      o = o || {};
      if (pops.length >= 14) { var old = pops.shift(); scene.remove(old.s); old.s.material.map.dispose(); old.s.material.dispose(); }
      // la toile suit la longueur du texte : un mot long n'est plus coupé
      var W = Math.max(256, Math.min(1024, Math.ceil((String(text).length * 40 + 40) / 64) * 64));
      var tx = canvasTex(T, W, 96, function (g, w, h) {
        g.font = '400 64px "Bagel Fat One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = INK; g.strokeText(text, w / 2, h / 2 + 3, w - 16);
        g.fillStyle = color || '#FFD23F'; g.fillText(text, w / 2, h / 2 + 3, w - 16);
      });
      var s = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false }));
      s.renderOrder = 12; s.position.set(x, y, z); scene.add(s);
      pops.push({ s: s, t: 0, max: o.life || 1.1, y: y, size: o.size || 1, k: W / 96 });
    };
    function updPops(dt, tagK) {
      for (var i = pops.length - 1; i >= 0; i--) {
        var p = pops[i]; p.t += dt;
        if (p.t >= p.max) { scene.remove(p.s); p.s.material.map.dispose(); p.s.material.dispose(); pops.splice(i, 1); continue; }
        var f = p.t / p.max, pop = f < 0.15 ? f / 0.15 * 1.2 : f < 0.25 ? 1.2 - (f - 0.15) * 2 : 1;
        p.s.position.y = p.y + f * 1.4; p.s.material.opacity = f > 0.7 ? (1 - f) / 0.3 : 1;
        var sz = 0.55 * pop * p.size * tagK; p.s.scale.set(sz * p.k, sz, 1);
      }
    }

    /* ------------------------------ boucle ------------------------------ */
    var raf = 0, last = 0, frames = [], pr = prMax;
    function resize() {
      var w = cv.clientWidth || wrap.clientWidth, h = cv.clientHeight || wrap.clientHeight;
      if (!w || !h || (w === v.w && h === v.h)) return;
      v.w = w; v.h = h; v.portrait = h > w;
      r.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      cam.fitKey = '';
    }
    on(global, 'resize', resize);
    on(global, 'orientationchange', resize);
    function frame(now) {
      if (!v.alive) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.1, Math.max(0.001, (now - (last || now)) / 1000)); last = now;
      v.time += dt; v.dt = dt;
      resize();
      if (opts.frame) { try { opts.frame(dt, v, v.time); } catch (e) { if (global.console) console.error(e); } }
      updateCam(dt);
      // étiquettes : taille constante à l'écran (à peu près)
      var cd = camera.position.distanceTo(cam.look), tagK = clamp(cd / 12, 1, 2.8) * (v.portrait ? 1.12 : 1);
      for (var pid in v.avatars) {
        var av = v.avatars[pid];
        if (av.tag) { av.tag.scale.set(av.tagW * tagK, av.tagH * tagK, 1); av.tag.position.y = 1.25 + 0.3 * tagK; }
        if (av.marker) { var ms = 0.26 * tagK; av.marker.scale.set(ms, ms * 0.9, ms); av.marker.position.y = 1.3 + 0.25 * tagK + Math.sin(v.time * 5) * 0.08 * tagK; }
      }
      updPool(cubes, dt); updPool(puffs, dt); updPops(dt, tagK);
      if (parts) {
        var pa = parts.geometry.attributes.position, arr = pa.array, cp = cam.look;
        for (var j = 0; j < arr.length; j += 3) {
          if (partDir) { arr[j + 1] += partDir * dt * (1.2 + (j % 7) * 0.15); arr[j] += Math.sin(v.time + j) * dt * 0.3; }
          if (arr[j + 1] < -6) arr[j + 1] += 22; else if (arr[j + 1] > 16) arr[j + 1] -= 22;
        }
        pa.needsUpdate = true;
        parts.position.set(cp.x, cp.y - 2, cp.z);
      }
      r.render(scene, camera);
      // qualité adaptative
      if (dt < 0.09 && !document.hidden) frames.push(dt);
      if (frames.length >= 120) {
        var avg = 0; for (var f = 0; f < frames.length; f++) avg += frames[f]; avg /= frames.length;
        var floor = Math.min(1, prMax);
        if (avg > 1 / 30 && pr > floor) { pr = Math.max(floor, pr - 0.25); r.setPixelRatio(pr); v.w = 0; }
        else if (avg < 1 / 52 && pr < prMax) { pr = Math.min(prMax, pr + 0.25); r.setPixelRatio(pr); v.w = 0; }
        frames = [];
      }
    }
    v.dispose = function () {
      if (!v.alive) return;
      v.alive = false;
      cancelAnimationFrame(raf);
      listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
      scene.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
      });
      for (var k in G) G[k].dispose();
      shadowTex.dispose();
      r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    };
    wrap.querySelector('.p3-load').classList.add('hide');
    resize();
    raf = requestAnimationFrame(frame);
    return v;
  }

  /* ---------------------------------- commandes ---------------------------------- */
  // Joystick flottant à gauche (apparaît sous le pouce) + jusqu'à 2 gros boutons à droite + clavier.
  // Envoie automatiquement (sauf send:false) {t:'mv', x, z} (≤ ~16/s, seulement si ça change) et {t:'bt', id, d:1|0}.
  P3.controls = function (el, ctx, o) {
    o = o || {};
    var btns = (o.buttons || []).slice(0, 2), send = o.send !== false && ctx && ctx.send;
    var lay = document.createElement('div');
    lay.className = 'p3-ctl' + (btns.length === 2 ? ' two' : btns.length ? ' one' : '');
    var keysTxt = 'ZQSD / flèches : bouger' + (btns[0] ? ' · Espace : ' + btns[0].label.toLowerCase() : '') + (btns[1] ? ' · Maj : ' + btns[1].label.toLowerCase() : '');
    lay.innerHTML = '<div class="p3-joy"><div class="p3-knob"></div></div>' +
      '<div class="p3-btns">' + btns.map(function (b, i) {
        return '<button class="p3-b p3-b' + (i + 1) + '" data-id="' + b.id + '"' + (b.color ? ' style="background:' + b.color + '"' : '') + ' aria-label="' + b.label + '"><i></i><span>' + b.label + '</span></button>';
      }).join('') + '</div>' + (o.hint === false ? '' : '<div class="p3-keys">' + keysTxt + '</div>');
    el.appendChild(lay);
    var joyEl = lay.querySelector('.p3-joy'), knob = lay.querySelector('.p3-knob');
    var joy = { id: null, x: 0, z: 0, ox: 0, oy: 0 }, keys = {}, down = {}, bPtr = {}, enabled = true;
    var cur = { x: 0, z: 0 }, lastSent = '', lastAt = 0, timer = 0, R = 52;
    function vec() {
      var kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), kz = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
      var x = joy.x + kx, z = joy.z + kz, l = Math.sqrt(x * x + z * z);
      if (l > 1) { x /= l; z /= l; }
      if (l < 0.12) { x = 0; z = 0; }
      if (!enabled) { x = 0; z = 0; }
      return { x: Math.round(x * 20) / 20, z: Math.round(z * 20) / 20 };
    }
    function flush() {
      timer = 0;
      var s = cur.x + ',' + cur.z;
      if (s === lastSent) return;
      lastSent = s; lastAt = performance.now();
      if (send) ctx.send({ t: 'mv', x: cur.x, z: cur.z });
    }
    function changed() {
      var nv = vec();
      if (nv.x === cur.x && nv.z === cur.z) return;
      cur = nv;
      if (o.onMove) o.onMove(cur.x, cur.z);
      var wait = 60 - (performance.now() - lastAt);
      if (wait <= 0) flush(); else if (!timer) timer = setTimeout(flush, wait);
    }
    function press(id, d) {
      if (!!down[id] === d) return;
      if (d && !enabled) return;
      down[id] = d;
      var b = lay.querySelector('.p3-b[data-id="' + id + '"]'); if (b) b.classList.toggle('press', d);
      if (send) ctx.send({ t: 'bt', id: id, d: d ? 1 : 0 });
      if (o.onButton) o.onButton(id, d);
    }
    var L = [];
    function on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); L.push([t, ev, fn, opt]); }
    lay.querySelectorAll('.p3-b').forEach(function (b) {
      var id = b.getAttribute('data-id');
      on(b, 'pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); bPtr[e.pointerId] = id; try { b.setPointerCapture(e.pointerId); } catch (x) {} press(id, true); });
      var up = function (e) { if (bPtr[e.pointerId] !== id) return; delete bPtr[e.pointerId]; press(id, false); };
      on(b, 'pointerup', up); on(b, 'pointercancel', up); on(b, 'lostpointercapture', up);
    });
    on(lay, 'pointerdown', function (e) {
      if (e.target.closest && e.target.closest('.p3-b')) return;
      if (joy.id !== null) return;
      var r = lay.getBoundingClientRect();
      if (e.pointerType !== 'mouse' && btns.length && e.clientX - r.left > r.width * 0.6) return;
      e.preventDefault();
      joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = 0; joy.z = 0;
      joyEl.classList.add('on'); joyEl.style.left = (e.clientX - r.left) + 'px'; joyEl.style.top = (e.clientY - r.top) + 'px';
      knob.style.transform = 'translate(-50%,-50%)';
      try { lay.setPointerCapture(e.pointerId); } catch (x) {}
    });
    on(lay, 'pointermove', function (e) {
      if (e.pointerId !== joy.id) return;
      e.preventDefault();
      var dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, d = Math.sqrt(dx * dx + dy * dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      joy.x = dx / R; joy.z = dy / R;
      knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
      changed();
    });
    function joyUp(e) {
      if (e.pointerId !== joy.id) return;
      joy.id = null; joy.x = 0; joy.z = 0;
      joyEl.classList.remove('on'); joyEl.style.left = ''; joyEl.style.top = '';
      knob.style.transform = 'translate(-50%,-50%)';
      changed();
    }
    on(lay, 'pointerup', joyUp); on(lay, 'pointercancel', joyUp);
    on(lay, 'contextmenu', function (e) { e.preventDefault(); });
    on(lay, 'touchstart', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    on(lay, 'touchmove', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    var MAP = { z: 'u', w: 'u', arrowup: 'u', s: 'd', arrowdown: 'd', q: 'l', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' };
    function key(e) {
      var k = (e.key || '').toLowerCase(), dn = e.type === 'keydown';
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '')) return;
      if (MAP[k]) { e.preventDefault(); if (!!keys[MAP[k]] !== dn) { keys[MAP[k]] = dn; changed(); } return; }
      if ((k === ' ' || k === 'spacebar' || k === 'enter') && btns[0]) { e.preventDefault(); if (!e.repeat) press(btns[0].id, dn); return; }
      if ((k === 'shift' || k === 'e' || k === 'f') && btns[1]) { e.preventDefault(); if (!e.repeat) press(btns[1].id, dn); }
    }
    function blur() { keys = {}; Object.keys(down).forEach(function (id) { if (down[id]) press(id, false); }); changed(); }
    on(global, 'keydown', key); on(global, 'keyup', key); on(global, 'blur', blur);
    return {
      el: lay,
      vec: function () { return { x: cur.x, z: cur.z }; },
      isDown: function (id) { return !!down[id]; },
      cooldown: function (id, f) { var b = lay.querySelector('.p3-b[data-id="' + id + '"]'); if (!b) return; f = clamp(f || 0, 0, 1); var s = f.toFixed(2); if (b._cd !== s) { b._cd = s; b.style.setProperty('--cd', s); b.classList.toggle('wait', f > 0); } },
      setLabel: function (id, txt) { var b = lay.querySelector('.p3-b[data-id="' + id + '"] span'); if (b && b.textContent !== txt) b.textContent = txt; },
      enable: function (onOff) { onOff = !!onOff; if (enabled === onOff) return; enabled = onOff; lay.classList.toggle('off', !onOff); if (!onOff) blur(); else changed(); },
      dispose: function () {
        clearTimeout(timer);
        L.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
        if (lay.parentNode) lay.parentNode.removeChild(lay);
      }
    };
  };

  /* ---------------------------------- HUD ---------------------------------- */
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  P3.hud = function (el, ctx) {
    var h = document.createElement('div');
    h.className = 'p3-hud';
    h.innerHTML = '<div class="p3-top"><div class="p3-time hide"></div><div class="p3-scores"></div></div><div class="p3-big"></div><div class="p3-note"></div><div class="p3-end hide"></div>';
    el.appendChild(h);
    function q(s) { return h.querySelector(s); }
    var cache = {}, bigT = 0, noteT = 0, lastCd = null;
    var api = {
      el: h,
      // secondes restantes (null = masqué) ; rouge et pulsant sous `hot` s (10 par défaut)
      timer: function (sec, hot) {
        var txt = sec == null ? '' : (function (t) { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); })(sec);
        if (cache.t === txt) return; cache.t = txt;
        var e = q('.p3-time'); e.textContent = txt; e.classList.toggle('hide', !txt); e.classList.toggle('hot', sec != null && sec <= (hot == null ? 10 : hot));
      },
      // rows = [{pid, v, label?, color?, out?}] dans l'ordre d'affichage ; le joueur local est surligné
      scores: function (rows, o) {
        o = o || {};
        var me = ctx && ctx.me;
        var key = JSON.stringify(rows) + (o.unit || '');
        if (cache.s === key) return; cache.s = key;
        q('.p3-scores').innerHTML = rows.map(function (r) {
          var av = r.pid != null && ctx && ctx.avatar ? ctx.avatar(r.pid, 24) : '';
          return '<div class="p3-sc' + (r.pid === me ? ' me' : '') + (r.out ? ' out' : '') + '"' + (r.color ? ' style="--tc:' + r.color + '"' : '') + '>' + av +
            (r.label ? '<em>' + esc(r.label) + '</em>' : '') + '<b>' + esc(r.v) + (o.unit ? '<small>' + esc(o.unit) + '</small>' : '') + '</b></div>';
        }).join('');
        var bas = q('.p3-top').offsetTop + q('.p3-scores').offsetHeight + 8; if (cache.b !== bas) { cache.b = bas; el.style.setProperty('--p3-bas', bas + 'px'); } // pour placer un bandeau sous les scores, même sur trois lignes
      },
      big: function (txt, ms, cls) {
        var b = q('.p3-big'); b.textContent = txt; b.className = 'p3-big' + (cls ? ' ' + cls : ''); void b.offsetWidth; b.classList.add('pop');
        clearTimeout(bigT); if (ms !== 0) bigT = setTimeout(function () { b.textContent = ''; b.classList.remove('pop'); }, ms || 1000);
      },
      // appeler à chaque snapshot avec le temps restant avant le départ (≤ 0 = parti) : « 3, 2, 1, Partez ! » + sons
      countdown: function (left) {
        if (left == null) { lastCd = null; return; }
        var c = Math.ceil(left);
        if (left > 0) { if (c !== lastCd) { lastCd = c; api.big(String(c), 1100); if (ctx && ctx.sfx) ctx.sfx('tick'); } }
        else if (lastCd !== null && lastCd > 0) { lastCd = 0; api.big('Partez !', 900, 'go'); if (ctx && ctx.sfx) ctx.sfx('go'); if (ctx && ctx.vibrate) ctx.vibrate(30); }
      },
      note: function (txt, ms) {
        var n = q('.p3-note'); n.textContent = txt; n.classList.add('on');
        clearTimeout(noteT); noteT = setTimeout(function () { n.classList.remove('on'); }, ms || 1600);
      },
      // tableau de fin : rows = [{pid, v, sub?}] déjà triés (1er en premier) ; end(null) le masque
      end: function (title, rows, o) {
        var e = q('.p3-end');
        if (!title) { e.classList.add('hide'); cache.e = ''; return; }
        var key = title + JSON.stringify(rows); if (cache.e === key) return; cache.e = key;
        var me = ctx && ctx.me;
        e.innerHTML = '<h4>' + esc(title) + '</h4>' + rows.map(function (r, i) {
          var pl = ctx && ctx.player ? ctx.player(r.pid) : null;
          return '<div class="p3-row' + (r.pid === me ? ' me' : '') + '" style="animation-delay:' + (i * 0.08) + 's"><span class="k">' + (i + 1) + '</span>' + (ctx && ctx.avatar ? ctx.avatar(r.pid, 30) : '') +
            '<span class="n">' + esc(pl ? pl.name : r.pid) + (r.sub ? ' <em>' + esc(r.sub) + '</em>' : '') + '</span><b>' + esc(r.v) + '</b></div>';
        }).join('');
        e.classList.remove('hide');
      },
      dispose: function () { clearTimeout(bigT); clearTimeout(noteT); if (h.parentNode) h.parentNode.removeChild(h); }
    };
    return api;
  };

  P3.available = hasDom;
  global.Party3D = P3;
})(typeof window !== 'undefined' ? window : globalThis);
