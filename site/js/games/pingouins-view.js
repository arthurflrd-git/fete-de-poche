/* Pingouins en Furie — affichage (three.js via Party3D). Rien n'est exécuté au chargement.
 * Banquise au crépuscule polaire : plaques de glace en volume, vrais pingouins ronds (corps à la couleur du joueur, accessoire du skin, chapeau),
 * mer animée, dangers (orque, ours, stalactites, vent), bonus et règles spéciales. Le thème du salon ne change que la lumière et l'eau. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', S = null;
  function C() { return global.PingouinsCore; }
  function P3() { return global.Party3D; }

  /* ------------------------------ ambiance selon le thème ------------------------------ */
  var AMB = {
    noel: { sky: '#17265F', sky2: '#6C8FE0', fog: '#7FA2E4', sea: '#1E63B4', snow: '#FFFFFF', ice: '#BFE6FF', deep: '#69B4EA', acc: '#E63946', acc2: '#FFD23F', light: '#FFF4E4' },
    printemps: { sky: '#FF9DB5', sky2: '#FFE3C4', fog: '#FFC9CB', sea: '#2F9CC4', snow: '#FFFDFB', ice: '#C9EBFA', deep: '#74C3E6', acc: '#FF5C8A', acc2: '#FFC93C', light: '#FFF6EA' },
    foret: { sky: '#0C3547', sky2: '#3FBF9A', fog: '#4FA894', sea: '#12707F', snow: '#F6FFFC', ice: '#B9EFE4', deep: '#5CC0B4', acc: '#FF8A3D', acc2: '#C8F560', light: '#F2FFF4' },
    plage: { sky: '#2FB7F0', sky2: '#D9F7FF', fog: '#A9E6FA', sea: '#0F8AD2', snow: '#FFFFFF', ice: '#BDEBFF', deep: '#5FC1F2', acc: '#FF6B4A', acc2: '#FFE066', light: '#FFFFFF' },
    halloween: { sky: '#251048', sky2: '#C0568B', fog: '#7D4A9C', sea: '#43308F', snow: '#FBF4FF', ice: '#D6C9FA', deep: '#9C86E0', acc: '#FF7A1A', acc2: '#9BE564', light: '#FFE3C9' },
    espace: { sky: '#050822', sky2: '#3A3FA8', fog: '#2D3A92', sea: '#152070', snow: '#F2F7FF', ice: '#B8D3FF', deep: '#6E92E8', acc: '#FF4FD8', acc2: '#3DF5FF', light: '#EAF0FF' }
  };
  // contexte passé au kit : même objet, avec un thème « polaire » (le kit s'en sert pour le ciel, le brouillard, la neige)
  function polarCtx(ctx) {
    var id = ctx.theme && AMB[ctx.theme.id] ? ctx.theme.id : 'noel', a = AMB[id], c = Object.create(ctx);
    S.amb = a; S.th = id;
    Object.defineProperty(c, 'theme', { value: { id: 'noel', n: 'Banquise', deco: ['bonhomme'], palette: { sky: a.sky, sky2: a.sky2, ground: a.snow, ground2: a.ice, accent: a.acc, accent2: a.acc2, ink: INK, text: '#FFFFFF', fog: a.fog, light: a.light, hazard: a.sea } } });
    return c;
  }

  /* ------------------------------ pictos (bouton Bonus, annonces) ------------------------------ */
  var K = 'stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function sv(x) { return '<svg viewBox="0 0 48 48" aria-hidden="true">' + x + '</svg>'; }
  var IC = {
    poisson: sv('<path d="M6 24 C14 10 30 10 36 24 C30 38 14 38 6 24 Z M34 24 L45 14 V34 Z" fill="#FF9F1C" ' + K + '/><circle cx="16" cy="21" r="2.6" fill="#1E1A3A"/><path d="M24 17 Q28 24 24 31" fill="none" ' + K + '/>'),
    crampons: sv('<path d="M10 8 H24 V24 L40 28 V36 H10 Z" fill="#E63946" ' + K + '/><path d="M13 36 L16 44 L19 36 M23 36 L26 44 L29 36 M32 36 L35 44 L38 36" fill="#E8ECF7" ' + K + '/>'),
    boule: sv('<circle cx="17" cy="31" r="10" fill="#fff" ' + K + '/><circle cx="34" cy="32" r="8" fill="#E3F4FF" ' + K + '/><circle cx="26" cy="16" r="9" fill="#fff" ' + K + '/>'),
    igloo: sv('<path d="M5 38 A19 22 0 0 1 43 38 Z" fill="#DDF3FF" ' + K + '/><path d="M18 38 V31 A6 6 0 0 1 30 31 V38 Z" fill="#2F5DA8" ' + K + '/><path d="M9 27 H18 M30 27 H39 M16 19 H32 M24 16 V24" ' + K + ' fill="none" stroke-width="2"/>'),
    morse: sv('<path d="M7 42 C4 20 14 8 24 8 C34 8 44 20 41 42 Z" fill="#A86B45" ' + K + '/><circle cx="17" cy="19" r="2.5" fill="#1E1A3A"/><circle cx="31" cy="19" r="2.5" fill="#1E1A3A"/><ellipse cx="24" cy="27" rx="10" ry="6" fill="#E9C3A0" ' + K + '/><path d="M18 31 V43 M30 31 V43" stroke="#1E1A3A" stroke-width="7"/><path d="M18 31 V42 M30 31 V42" stroke="#fff" stroke-width="3.5"/>'),
    piment: sv('<path d="M12 14 C24 8 34 14 34 26 C34 36 26 42 14 43 C22 36 24 24 12 14 Z" fill="#FF3B30" ' + K + '/><path d="M12 14 C10 8 14 5 20 5" fill="none" stroke="#1E1A3A" stroke-width="7"/><path d="M12 14 C10 8 14 5 20 5" fill="none" stroke="#3DBE5B" stroke-width="3.5"/><path d="M40 16 L44 12 M41 25 H46 M39 34 L43 38" ' + K + '/>'),
    cri: sv('<path d="M6 19 H16 L30 8 V40 L16 29 H6 Z" fill="#9B5DE5" ' + K + '/><path d="M35 17 Q40 24 35 31 M40 11 Q48 24 40 37" fill="none" ' + K + '/>'),
    vide: sv('<path d="M10 16 H38 V40 H10 Z" fill="#fff" fill-opacity=".35" stroke="#1E1A3A" stroke-width="3" stroke-dasharray="5 5"/><path d="M19 26 C19 19 29 19 29 25 C29 29 24 28 24 32 M24 36 V36.5" ' + K + ' fill="none"/>')
  };
  var RI = {
    aucune: ['#3A86FF', sv('<ellipse cx="24" cy="24" rx="14" ry="17" fill="#3A86FF" ' + K + '/><ellipse cx="24" cy="29" rx="8" ry="10" fill="#fff"/><circle cx="19" cy="18" r="2.5" fill="#1E1A3A"/><circle cx="29" cy="18" r="2.5" fill="#1E1A3A"/><path d="M20 22 H28 L24 27 Z" fill="#FF9F1C" ' + K + ' stroke-width="2"/>')],
    geants: ['#FF8A3D', sv('<ellipse cx="20" cy="26" rx="16" ry="18" fill="#FF8A3D" ' + K + '/><ellipse cx="20" cy="31" rx="9" ry="11" fill="#fff"/><circle cx="15" cy="19" r="2.5" fill="#1E1A3A"/><circle cx="25" cy="19" r="2.5" fill="#1E1A3A"/><ellipse cx="41" cy="38" rx="4.5" ry="6" fill="#FFD23F" ' + K + ' stroke-width="2.5"/>')],
    verglas: ['#37BFF2', sv('<path d="M4 34 L14 28 H40 L44 34 L36 42 H10 Z" fill="#BFF0FF" ' + K + '/><path d="M8 12 C16 6 18 18 26 12 S36 8 42 12 M10 21 C17 15 20 26 27 20 S36 17 40 20" fill="none" ' + K + '/>')],
    chaines: ['#8D99AE', sv('<rect x="3" y="17" width="19" height="14" rx="7" fill="none" stroke="#1E1A3A" stroke-width="7"/><rect x="3" y="17" width="19" height="14" rx="7" fill="none" stroke="#DCE3F0" stroke-width="3"/><rect x="26" y="17" width="19" height="14" rx="7" fill="none" stroke="#1E1A3A" stroke-width="7"/><rect x="26" y="17" width="19" height="14" rx="7" fill="none" stroke="#DCE3F0" stroke-width="3"/><path d="M18 24 H30" stroke="#1E1A3A" stroke-width="7" stroke-linecap="round"/><path d="M18 24 H30" stroke="#DCE3F0" stroke-width="3" stroke-linecap="round"/>')],
    bombe: ['#E63946', sv('<path d="M5 28 C11 14 27 14 33 28 C27 42 11 42 5 28 Z M31 28 L43 19 V37 Z" fill="#3B3654" ' + K + '/><circle cx="14" cy="25" r="3" fill="#fff"/><path d="M20 17 C20 9 28 11 28 5" fill="none" ' + K + '/><path d="M28 1 L30 5 L34 6 L30 8 L29 12 L26 8 L22 7 L26 5 Z" fill="#FFD23F" stroke="#1E1A3A" stroke-width="1.5"/>')],
    nuit: ['#5B3FD1', sv('<path d="M30 6 A19 19 0 1 0 43 32 A16 16 0 0 1 30 6 Z" fill="#FFE680" ' + K + '/><path d="M37 12 V18 M34 15 H40" ' + K + ' stroke-width="2.5"/>')],
    lune: ['#9B5DE5', sv('<circle cx="24" cy="38" r="22" fill="#DCE0F5" ' + K + '/><circle cx="16" cy="32" r="3.5" fill="#B4BADC"/><circle cx="30" cy="36" r="4.5" fill="#B4BADC"/><path d="M24 14 V3 M19 8 L24 3 L29 8" fill="none" ' + K + '/>')],
    bouees: ['#FF4F9A', sv('<circle cx="24" cy="24" r="14" fill="none" stroke="#1E1A3A" stroke-width="15"/><circle cx="24" cy="24" r="14" fill="none" stroke="#fff" stroke-width="9"/><circle cx="24" cy="24" r="14" fill="none" stroke="#FF4F9A" stroke-width="9" stroke-dasharray="11 11"/>')],
    boules: ['#2EC4B6', IC.boule]
  };
  var ALERTE = { orque: 'Une orque sous la glace !', ours: 'La patte de l’ours arrive !', stal: 'Attention, stalactites !', vent: 'La tempête se lève !' };

  /* ------------------------------ montage ------------------------------ */
  function mount(el, ctx) {
    S = { el: el, ctx: ctx, ip: P3().interp({ delay: 0.1, jump: 3.5 }), snap: null, by: {}, lastEv: null, view: null, key: '', pg: {}, items: {}, holes: {}, haz: {}, balls: {}, morses: {}, rings: [], feed: [], dark: 0, ui: {} };
    el.classList.add('pg-root');
    S.hud = P3().hud(el, ctx);
    S.ctl = P3().controls(el, ctx, { buttons: [{ id: 'gliss', label: 'Glisser' }, { id: 'bonus', label: 'Bonus' }], onButton: onButton });
    var x = document.createElement('div'); x.className = 'pg-ui';
    x.innerHTML = '<div class="pg-pills"><span class="pg-m"></span><span class="pg-r"></span></div><div class="pg-feed"></div>' +
      '<div class="pg-card hide" role="status"><small></small><h3></h3><p class="pg-ad"></p><div class="pg-rule"><i></i><div><b></b><span></span></div></div></div>' +
      '<div class="pg-inter hide"><h4></h4><div></div></div><div class="pg-swim hide">À l’eau ! Vise les autres avec tes boules</div><div class="pg-snow"></div>';
    el.appendChild(x); S.x = x;
    var bs = S.ctl.el.querySelector('.p3-b2 span'); if (bs) { bs.innerHTML = '<u class="pg-ico">' + IC.vide + '</u><em></em>'; S.bico = bs.querySelector('u'); S.bnum = bs.querySelector('em'); }
    var pc = polarCtx(ctx);
    S.h = P3().create(el, pc, { frame: frame, fog: [40, 130] });
    S.h.then(function (v) { if (!v || !S) return; S.view = v; initWorld(v); if (S.snap) setArena(S.snap); });
  }
  function onButton(id, d) {
    if (!S || !S.snap || S.snap.ph !== 'run' || S.ctx.spectating) return;
    var me = S.by[S.ctx.me]; if (!me) return;
    if (id === 'bonus' && d) { if (!me[10] || (me[5] & 24)) { S.ctx.sfx('error'); if (!(me[5] & 24)) S.hud.note('Ramasse un bonus d’abord', 1200); } else S.ctx.vibrate(15); }
    if (id === 'gliss' && d) S.ctx.vibrate(10);
  }

  /* ------------------------------ géométrie : fusion lisse, couleurs par sommet ------------------------------ */
  function Solid(T) { this.T = T; this.p = []; this.n = []; this.c = []; this.col = new T.Color(); }
  Solid.prototype.add = function (geo, m, color) {
    var g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); var a = g.attributes.position.array, b = g.attributes.normal.array, c = this.col.set(color), i;
    for (i = 0; i < a.length; i++) { this.p.push(a[i]); this.n.push(b[i]); }
    for (i = 0; i < a.length; i += 3) this.c.push(c.r, c.g, c.b);
    g.dispose(); return this;
  };
  Solid.prototype.tri = function (a, b, c, color) { // triangle à plat, normale calculée
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, q = this.col.set(color);
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (var i = 0; i < 3; i++) { this.n.push(nx / l, ny / l, nz / l); this.c.push(q.r, q.g, q.b); }
  };
  Solid.prototype.quad = function (a, b, c, d, color) { this.tri(a, b, c, color); this.tri(a, c, d, color); };
  Solid.prototype.geo = function () {
    var T = this.T, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); return g;
  };

  // plaque de glace : dessus + bord brillant + trait d'encre + flanc bleu + écume au ras de l'eau
  function plateGeo(T, pc, h, cols, seed, foam) {
    var Q = new Solid(T), p = pc.p, n = p.length, rnd = P3().rng(seed), i, mix = P3().mix;
    function ring(k, y) { return p.map(function (q) { var dx = q[0] - pc.cx, dz = q[1] - pc.cz, l = Math.sqrt(dx * dx + dz * dz) || 1; return [pc.cx + dx / l * (l + k), y, pc.cz + dz / l * (l + k)]; }); }
    var top = ring(-0.17, 0), e1 = ring(-0.025, -0.09), e2 = ring(-0.025, -0.17), lo = ring(0.1, -h), fo = foam ? ring(0.34, C().SEA_Y + 0.03) : null, c0 = [pc.cx, 0, pc.cz];
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n, sh = 0.75 + 0.25 * Math.max(0, Math.sin(Math.atan2(p[i][1] - pc.cz, p[i][0] - pc.cx)));
      Q.tri(c0, top[j], top[i], cols.top); Q.quad(top[i], top[j], e1[j], e1[i], cols.rim); Q.quad(e1[i], e1[j], e2[j], e2[i], INK);
      Q.quad(e2[i], e2[j], lo[j], lo[i], mix(INK, cols.side, sh));
      if (fo) { var m0 = [pc.cx, C().SEA_Y + 0.03, pc.cz]; Q.tri(m0, fo[j], fo[i], cols.foam); }
    }
    // rayures de patin et plaques de neige : la glace n'est jamais un aplat
    var nb = Math.max(1, Math.round(pc.area * 0.4));
    for (i = 0; i < nb; i++) {
      var a = rnd() * 6.283, d = Math.sqrt(rnd()) * pc.r * 0.55, x = pc.cx + Math.sin(a) * d, z = pc.cz + Math.cos(a) * d, an = rnd() * 3.14, L = 0.2 + rnd() * 0.4, w = 0.04, ux = Math.sin(an), uz = Math.cos(an);
      if (!C().inPoly(pc.p, x - ux * (L + 0.2), z - uz * (L + 0.2)) || !C().inPoly(pc.p, x + ux * (L + 0.2), z + uz * (L + 0.2))) continue;
      Q.quad([x - ux * L - uz * w, 0.012, z - uz * L + ux * w], [x + ux * L - uz * w, 0.012, z + uz * L + ux * w], [x + ux * L + uz * w, 0.012, z + uz * L - ux * w], [x - ux * L + uz * w, 0.012, z - uz * L - ux * w], i % 2 ? cols.scr : cols.spk);
    }
    return Q.geo();
  }
  function crackGeo(T, pc, seed) {
    var Q = new Solid(T), rnd = P3().rng(seed), n = pc.p.length, col = '#23407E';
    for (var i = 0; i < n; i += n > 6 ? 2 : 1) {
      var a = [pc.cx, pc.cz], b = pc.p[i], pr = a, wd = 0.1;
      for (var s = 1; s <= 4; s++) {
        var t = s / 4, x = a[0] + (b[0] - a[0]) * t * 0.95, z = a[1] + (b[1] - a[1]) * t * 0.95; if (s < 4) { x += (rnd() - 0.5) * 0.5; z += (rnd() - 0.5) * 0.5; }
        var dx = x - pr[0], dz = z - pr[1], l = Math.sqrt(dx * dx + dz * dz) || 1, nx = -dz / l * wd, nz = dx / l * wd;
        Q.quad([pr[0] - nx, 0.02, pr[1] - nz], [pr[0] + nx, 0.02, pr[1] + nz], [x + nx * 0.7, 0.02, z + nz * 0.7], [x - nx * 0.7, 0.02, z - nz * 0.7], col);
        pr = [x, z]; wd *= 0.75;
      }
    }
    var g = Q.geo(); return g;
  }

  /* ------------------------------ monde commun ------------------------------ */
  function initWorld(v) {
    var T = v.THREE, a = S.amb, i;
    v.groundY = 0; S.T = T;
    S.world = new T.Group(); v.scene.add(S.world);
    var sea = new T.Mesh(new T.CircleGeometry(260, 40), new T.MeshLambertMaterial({ color: new T.Color(a.sea) })); sea.rotation.x = -Math.PI / 2; sea.position.y = C().SEA_Y; v.scene.add(sea);
    // géométries partagées
    var s16 = new T.SphereGeometry(0.5, 14, 10), s8 = new T.SphereGeometry(0.5, 9, 7), G = S.G = { s16: s16, s8: s8, cone: new T.ConeGeometry(0.5, 1, 10), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 12), box: v.geo.box, tor: new T.TorusGeometry(0.5, 0.13, 8, 20) };
    S.vm = new T.MeshLambertMaterial({ vertexColors: true });
    S.iceMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); S.crackMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); S.lineMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    S.inkMat = new T.MeshBasicMaterial({ color: new T.Color(INK), side: T.BackSide });
    function flat(geo) { geo.rotateX(-Math.PI / 2); return geo; }
    S.discGeo = flat(new T.CircleGeometry(1, 28)); S.ringGeo = flat(new T.RingGeometry(0.86, 1, 32));
    S.warnMat = new T.MeshBasicMaterial({ color: 0xFF3B4E, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide }); S.warnFill = new T.MeshBasicMaterial({ color: 0xFF3B4E, transparent: true, opacity: 0.25, depthWrite: false });
    S.shadeMat = new T.MeshBasicMaterial({ color: 0x0E1B4A, transparent: true, opacity: 0.55, depthWrite: false });
    S.foamMat = new T.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.8, depthWrite: false });
    // vagues : petits croissants blancs
    var wg = new T.TorusGeometry(0.7, 0.06, 3, 8, 2.1); wg.rotateZ(0.52); wg.rotateX(-Math.PI / 2); S.nWave = 54;
    S.waves = new T.InstancedMesh(wg, new T.MeshBasicMaterial({ color: new T.Color(P3().mix(a.sea, '#FFFFFF', 0.5)) }), S.nWave); S.waves.frustumCulled = false; v.scene.add(S.waves); S.wv = [];
    var r = P3().rng(31); for (i = 0; i < S.nWave; i++) { var an = r() * 6.283, d = 9 + r() * 24; S.wv.push([Math.sin(an) * d, Math.cos(an) * d, r() * 6, 0.7 + r() * 0.7]); }
    S.D = new T.Object3D();
    // vent : traits
    S.nWind = 46; S.windM = new T.InstancedMesh(v.geo.box, new T.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.75, depthWrite: false }), S.nWind); S.windM.frustumCulled = false; S.windM.visible = false; v.scene.add(S.windM); S.wd = [];
    for (i = 0; i < S.nWind; i++) S.wd.push([r() * 30 - 15, 0.4 + r() * 2.4, r() * 24 - 12, 0.7 + r() * 0.6]);
    // chaînes
    S.links = new T.InstancedMesh(new T.TorusGeometry(0.16, 0.06, 5, 8), new T.MeshLambertMaterial({ color: 0xDCE3F0, emissive: 0x3A4058 }), 48); S.links.frustumCulled = false; S.links.count = 0; v.scene.add(S.links);
    // lueur des lanternes (nuit polaire)
    var gt = v.canvasTex(128, 128, function (g) { var gr = g.createRadialGradient(64, 64, 4, 64, 64, 63); gr.addColorStop(0, 'rgba(255,220,140,0.95)'); gr.addColorStop(0.45, 'rgba(255,190,100,0.45)'); gr.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
    S.glowMat = new T.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, fog: false }); S.glowGeo = flat(new T.PlaneGeometry(1, 1));
    S.lights = []; v.scene.traverse(function (o) { if (o.isLight) { o.intensity *= 0.8; S.lights.push([o, o.intensity]); } });
    buildModels(T, v, G); buildFar(v, a, r);
  }
  function buildFar(v, a, r) { // icebergs, bateau, igloo, supporters
    var T = v.THREE, M = v.merger(), m4 = v.m4, G = v.geo, y = C().SEA_Y, mix = P3().mix, i, k;
    S.fans = []; var side = mix(a.deep, a.sea, 0.35);
    for (i = 0; i < 15; i++) {
      var an = i / 15 * 6.283 + r() * 0.25, d = 19 + (i % 3) * 7 + r() * 4, x = Math.sin(an) * d, z = Math.cos(an) * d, s = 2.1 + r() * 2 + (i % 3) * 0.8;
      if (z > 13 && Math.abs(x) < 14) s *= 0.55;
      M.add(G.cyl10, m4(x, y + 0.04, z, s * 3.1, 0.08, s * 2.7, 0, r() * 3, 0), a.ice, a.ice);
      M.add(G.cyl6, m4(x, y + s * 0.22, z, s * 1.2, s * 0.45, s * 1.05, 0, r() * 3, 0), a.snow, side);
      if (i % 3) { M.add(G.cone6, m4(x - s * 0.3, y + s * 1.0, z - s * 0.2, s * 0.62, s * 1.5, s * 0.6, 0, r() * 3, 0.08), a.snow, mix(a.ice, side, 0.35)); M.add(G.cone6, m4(x + s * 0.45, y + s * 0.75, z + s * 0.1, s * 0.4, s * 0.9, s * 0.42, 0.05, r() * 3, -0.1), a.snow, a.ice); }
      if (i % 3 !== 1) for (k = 0; k < 4; k++) S.fans.push([x + (k - 1.5) * s * 0.42, y + s * 0.45, z + s * 0.62 + (k % 2) * 0.35, r() * 6, 0.62 + r() * 0.25]);
      else if (i === 4) { M.add(G.sph, m4(x + s * 0.5, y + s * 0.45, z + s * 0.5, s * 0.9, s * 0.8, s * 0.9), a.snow, a.ice); M.add(G.box, m4(x + s * 0.5, y + s * 0.55, z + s * 0.93, s * 0.25, s * 0.3, s * 0.1), '#FFD27A'); }
    }
    // chalutier rouge au loin
    var bx = -15, bz = -21; M.add(G.box, m4(bx, y + 0.8, bz, 6, 1.6, 2.4), '#8B5A2B', '#D8343F'); M.add(G.cyl6, m4(bx + 3.1, y + 0.8, bz, 1.2, 1.6, 1.2), '#8B5A2B', '#D8343F'); M.add(G.box, m4(bx - 1, y + 2.4, bz, 2.2, 1.8, 1.7), '#FFF4E0'); M.add(G.box, m4(bx - 1, y + 2.6, bz + 0.86, 1.6, 0.6, 0.06), '#2F5DA8'); M.add(G.cyl10, m4(bx - 1.2, y + 3.9, bz, 0.8, 1.4, 0.8), '#FFD23F', '#FFD23F'); M.add(G.cyl10, m4(bx + 1.8, y + 3, bz, 0.16, 4, 0.16), '#8B5A2B');
    // bouées de course
    for (i = 0; i < 8; i++) { an = i / 8 * 6.283 + 0.3; x = Math.sin(an) * 15.6; z = Math.cos(an) * 15.6; M.add(G.cone8, m4(x, y + 0.7, z, 0.9, 1.4, 0.9), a.acc, a.acc); M.add(G.cyl10, m4(x, y + 0.15, z, 1.2, 0.35, 1.2), '#FFFFFF', '#FFFFFF'); M.add(G.sph, m4(x, y + 1.45, z, 0.3), a.acc2); }
    v.scene.add(M.mesh());
    // supporters : bébés pingouins gris qui sautillent
    var Q = new Solid(T); Q.add(S.G.s8, v.m4(0, 0.5, 0, 0.85, 1, 0.8), '#7C88A8'); Q.add(S.G.s8, v.m4(0, 0.42, 0.12, 0.62, 0.72, 0.66), '#FFFFFF'); Q.add(S.G.s8, v.m4(-0.14, 0.72, 0.33, 0.12), INK); Q.add(S.G.s8, v.m4(0.14, 0.72, 0.33, 0.12), INK); Q.add(S.G.cone, v.m4(0, 0.62, 0.44, 0.16, 0.2, 0.14, Math.PI / 2, 0, 0), '#FF9F1C');
    S.fanM = new T.InstancedMesh(Q.geo(), S.vm, S.fans.length); S.fanM.frustumCulled = false; v.scene.add(S.fanM);
  }

  /* ------------------------------ modèles ------------------------------ */
  function buildModels(T, v, G) {
    var m = v.m4, Q, i;
    function mk() { return new Solid(T); }
    // bouée (= une vie) : tranches rouges et blanches
    Q = mk(); for (i = 0; i < 8; i++) { var tg = new T.TorusGeometry(0.72, 0.16, 7, 4, Math.PI / 4); Q.add(tg, m(0, 0, 0, 1, 1, 1, 0, 0, 0).clone().multiply(new T.Matrix4().makeRotationZ(i * Math.PI / 4)), i % 2 ? '#FFFFFF' : '#FF4B4B'); }
    S.buoyGeo = Q.geo(); S.buoyGeo.rotateX(Math.PI / 2);
    S.cramGeo = (function () { var q = mk(); [-0.24, 0.24].forEach(function (x) { q.add(G.box, m(x, 0.1, 0.16, 0.34, 0.14, 0.56), '#E63946'); for (var k = 0; k < 3; k++) q.add(G.cone, m(x, 0.12, 0.02 + k * 0.2, 0.14, 0.32, 0.14, 0, 0, x > 0 ? -1.1 : 1.1), '#E8ECF7'); }); return q.geo(); })();
    Q = mk(); Q.add(new T.SphereGeometry(1, 14, 7, 0, 6.2832, 0, Math.PI / 2), m(0, 0, 0, 1.25, 1.75, 1.25), '#DDF3FF'); S.iglooGeo = Q.geo(); S.iglooMat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false });
    S.iglooLine = new T.LineSegments(new T.EdgesGeometry(new T.SphereGeometry(1, 9, 8, 0, 6.2832, 0, Math.PI / 2), 1), new T.LineBasicMaterial({ color: 0x2F7FD1, transparent: true, opacity: 0.8 })); S.iglooLine.scale.set(1.26, 1.76, 1.26);
    Q = mk(); for (i = 0; i < 4; i++) Q.add(G.cone, m(0, 0, -0.35 - i * 0.26, 0.75 - i * 0.16, 0.8, 0.75 - i * 0.16, -Math.PI / 2, 0, 0), ['#FFE066', '#FFB020', '#FF7A1A', '#FF3B30'][i]); S.flameGeo = Q.geo(); S.flameMat = new T.MeshBasicMaterial({ vertexColors: true });
    // flèche de charge
    var sh = new T.Shape(); sh.moveTo(-0.17, 0); sh.lineTo(-0.17, 0.62); sh.lineTo(-0.42, 0.62); sh.lineTo(0, 1); sh.lineTo(0.42, 0.62); sh.lineTo(0.17, 0.62); sh.lineTo(0.17, 0); S.arrowGeo = new T.ShapeGeometry(sh); S.arrowGeo.rotateX(Math.PI / 2);
    S.arrowMe = new T.MeshBasicMaterial({ color: 0xFFD23F, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide, fog: false }); S.arrowOt = new T.MeshBasicMaterial({ color: 0xFF5D5D, transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide });
    // orque
    Q = mk(); Q.add(G.s16, m(0, 0, 0, 1.9, 1.75, 4.2), '#1D2138'); Q.add(G.s16, m(0, -0.3, 0.25, 1.66, 1.4, 3.7), '#FFFFFF'); [-1, 1].forEach(function (d) { Q.add(G.s8, m(d * 0.72, 0.36, 1.15, 0.36, 0.42, 0.9, 0, -d * 0.25, 0), '#FFFFFF'); Q.add(G.s8, m(d * 0.82, 0.14, 1.5, 0.16, 0.16, 0.2), '#FF4B4B'); Q.add(G.s8, m(d * 1.05, -0.45, 0.5, 1.2, 0.14, 0.6, 0, d * 0.4, -d * 0.5), '#1D2138'); Q.add(G.s8, m(d * 0.6, 0, -2.35, 1.3, 0.14, 0.7, 0, d * 0.5, 0), '#1D2138'); });
    Q.add(G.cone, m(0, 1.2, -0.3, 0.3, 1.3, 0.95, -0.35, 0, 0), '#1D2138'); for (i = 0; i < 7; i++) Q.add(G.cone, m((i - 3) * 0.2, -0.05, 1.98 - Math.abs(i - 3) * 0.09, 0.15, 0.22, 0.12, Math.PI, 0, 0), '#FFFFFF'); S.orcaGeo = Q.geo();
    // ours : tête + épaules ; patte
    Q = mk(); Q.add(G.s16, m(0, 0.3, -0.7, 4.4, 3, 3), '#F4F7FF'); Q.add(G.s16, m(0, 2.1, 0, 2.8, 2.5, 2.5), '#FFFFFF'); [-1, 1].forEach(function (d) { Q.add(G.s8, m(d * 1.05, 3.1, -0.1, 0.85, 0.85, 0.5), '#FFFFFF'); Q.add(G.s8, m(d * 1.05, 3.1, 0.1, 0.5, 0.5, 0.35), '#FFB7C9'); Q.add(G.s8, m(d * 0.55, 2.4, 1.12, 0.3, 0.36, 0.2), INK); Q.add(G.box, m(d * 0.6, 2.78, 1.05, 0.6, 0.13, 0.14, 0, 0, d * 0.45), INK); });
    Q.add(G.s16, m(0, 1.75, 1.2, 1.35, 1, 0.9), '#FFF1DC'); Q.add(G.s8, m(0, 2.05, 1.6, 0.6, 0.4, 0.3), INK); Q.add(G.tor, m(0, 0.95, 0, 2.9, 2.6, 3.4, Math.PI / 2, 0, 0), '#E63946'); S.bearGeo = Q.geo();
    Q = mk(); Q.add(G.s16, m(0, 0.85, 0, 2.7, 1.9, 1.9), '#FFFFFF'); Q.add(G.cyl, m(0, 1.9, -1.7, 1.5, 4, 1.4, 1.0, 0, 0), '#F4F7FF'); for (i = 0; i < 4; i++) { Q.add(G.s8, m((i - 1.5) * 0.62, 0.55, 0.78, 0.7, 0.75, 0.6), '#FFFFFF'); Q.add(G.cone, m((i - 1.5) * 0.62, 0.4, 1.25, 0.24, 0.6, 0.24, Math.PI / 2, 0, 0), INK); } S.pawGeo = Q.geo();
    // stalactite
    Q = mk(); Q.add(G.cone, m(0, 1.3, 0, 1.4, 2.6, 1.4, Math.PI, 0, 0), '#BFE9FF'); Q.add(G.cone, m(0.45, 1.7, 0.2, 0.7, 1.7, 0.7, Math.PI, 0, 0), '#FFFFFF'); Q.add(G.cone, m(-0.42, 1.75, -0.15, 0.7, 1.5, 0.7, Math.PI, 0, 0), '#8FD0F5'); S.stalGeo = Q.geo();
    // morse allié
    Q = mk(); Q.add(G.s16, m(0, 0.75, -0.3, 1.9, 1.5, 2.6), '#A86B45'); Q.add(G.s16, m(0, 1.15, 0.75, 1.35, 1.25, 1.2), '#B87A52'); [-1, 1].forEach(function (d) { Q.add(G.s8, m(d * 0.26, 0.95, 1.28, 0.6, 0.46, 0.4), '#F1D0B0'); Q.add(G.cone, m(d * 0.26, 0.5, 1.36, 0.18, 0.85, 0.18, Math.PI, 0, 0), '#FFFFFF'); Q.add(G.s8, m(d * 0.36, 1.42, 1.18, 0.16), INK); Q.add(G.s8, m(d * 1.0, 0.3, 0.3, 0.9, 0.2, 0.6, 0, d * 0.4, 0), '#8A5636'); Q.add(G.s8, m(d * 0.45, 0.3, -1.6, 0.6, 0.2, 0.8, 0, d * 0.4, 0), '#8A5636'); });
    Q.add(G.s8, m(0, 1.12, 1.42, 0.3, 0.2, 0.2), INK); S.walrusGeo = Q.geo();
    // poisson-bombe
    Q = mk(); Q.add(G.s16, m(0, 0, 0, 0.8, 0.8, 1.05), '#E63946'); Q.add(G.cone, m(0, 0, -0.68, 0.7, 0.5, 0.18, Math.PI / 2, 0, 0), '#35304F'); Q.add(G.cone, m(0, 0.42, -0.1, 0.12, 0.4, 0.5), '#35304F'); Q.add(G.s16, m(0, -0.12, 0.06, 0.66, 0.66, 0.9), '#FFF4E0'); [-1, 1].forEach(function (d) { Q.add(G.s8, m(d * 0.26, 0.14, 0.32, 0.24), '#FFFFFF'); Q.add(G.s8, m(d * 0.32, 0.15, 0.4, 0.12), INK); }); Q.add(G.cyl, m(0, 0.45, 0, 0.2, 0.25, 0.2), '#8D99AE'); Q.add(G.cyl, m(0.06, 0.65, 0, 0.06, 0.3, 0.06, 0, 0, -0.3), '#F1D0B0'); S.bombGeo = Q.geo(); S.bombMat = new T.MeshLambertMaterial({ vertexColors: true });
    // boule de neige
    S.ballMat = new T.MeshLambertMaterial({ color: 0xFFFFFF, emissive: 0x3A4A66 });
    // rouleau de neige du manège : sucre d'orge
    S.barGeo = function (R) { var q = mk(), n = Math.round(R / 0.7), L = (R - 0.4) / n; for (var k = 0; k < n; k++) q.add(G.cyl, m(0, 0.36, 0.4 + (k + 0.5) * L, 0.72, L, 0.72, Math.PI / 2, 0, 0), k % 2 ? '#FFFFFF' : S.amb.acc); q.add(G.s8, m(0, 0.36, R, 0.95), S.amb.acc2); return q.geo(); };
    // bonus : petit modèle posé sur un jeton
    S.itGeo = {}; var IT = { poisson: '#FF9F1C', crampons: '#E63946', boule: '#5FC0F2', igloo: '#2F7FD1', morse: '#A86B45', piment: '#FF3B30', cri: '#9B5DE5' };
    Object.keys(IT).forEach(function (k) {
      var q = mk(), c = IT[k]; q.add(G.cyl, m(0, 0.06, 0, 1.25, 0.12, 1.25), INK); q.add(G.cyl, m(0, 0.09, 0, 1.12, 0.12, 1.12), '#FFFDF7'); q.add(G.cyl, m(0, 0.1, 0, 0.86, 0.12, 0.86), c);
      if (k === 'poisson') { q.add(G.s16, m(0, 0.7, 0, 0.5, 0.62, 1), c); q.add(G.cone, m(0, 0.7, -0.6, 0.62, 0.45, 0.14, Math.PI / 2, 0, 0), '#FFD23F'); q.add(G.s8, m(0.22, 0.8, 0.28, 0.12), INK); q.add(G.s8, m(-0.22, 0.8, 0.28, 0.12), INK); }
      else if (k === 'crampons') { q.add(G.box, m(0, 0.62, -0.1, 0.44, 0.7, 0.44), c); q.add(G.box, m(0, 0.42, 0.18, 0.46, 0.34, 0.9), c); for (var e = 0; e < 3; e++) q.add(G.cone, m(0, 0.22, -0.12 + e * 0.28, 0.2, 0.3, 0.2, Math.PI, 0, 0), '#E8ECF7'); q.add(G.box, m(0, 0.95, -0.1, 0.5, 0.12, 0.5), '#FFFFFF'); }
      else if (k === 'boule') { q.add(G.s16, m(-0.24, 0.42, 0.12, 0.56), '#FFFFFF'); q.add(G.s16, m(0.26, 0.4, 0.1, 0.52), '#EAF6FF'); q.add(G.s16, m(0, 0.76, 0, 0.56), '#FFFFFF'); }
      else if (k === 'igloo') { q.add(new T.SphereGeometry(0.5, 10, 6, 0, 6.2832, 0, Math.PI / 2), m(0, 0.16, 0, 1.05, 1.5, 1.05), '#FFFFFF'); q.add(G.cyl, m(0, 0.32, 0.42, 0.42, 0.42, 0.42, Math.PI / 2, 0, 0), '#BFE6FF'); q.add(G.cyl, m(0, 0.32, 0.62, 0.28, 0.06, 0.28, Math.PI / 2, 0, 0), INK); }
      else if (k === 'morse') { q.add(G.s16, m(0, 0.62, 0, 0.85, 0.85, 0.75), c); [-1, 1].forEach(function (d) { q.add(G.s8, m(d * 0.13, 0.54, 0.36, 0.3, 0.24, 0.2), '#F1D0B0'); q.add(G.cone, m(d * 0.13, 0.32, 0.4, 0.11, 0.42, 0.11, Math.PI, 0, 0), '#FFFFFF'); q.add(G.s8, m(d * 0.2, 0.78, 0.32, 0.1), INK); }); }
      else if (k === 'piment') { q.add(G.s16, m(0, 0.62, 0.02, 0.4, 0.62, 0.42, 0.3, 0, 0), c); q.add(G.cone, m(0, 0.36, -0.2, 0.34, 0.55, 0.34, 3.7, 0, 0), c); q.add(G.cyl, m(0, 0.98, 0.14, 0.1, 0.3, 0.1, 0.4, 0, 0), '#3DBE5B'); q.add(G.s8, m(0, 0.9, 0.1, 0.34, 0.14, 0.34), '#3DBE5B'); }
      else { q.add(G.cone, m(0, 0.62, 0.1, 0.8, 0.85, 0.8, -Math.PI / 2, 0, 0), c); q.add(G.cyl, m(0, 0.62, 0.52, 0.62, 0.05, 0.62, Math.PI / 2, 0, 0), '#FFD23F'); q.add(G.cyl, m(0, 0.62, -0.42, 0.24, 0.3, 0.24, Math.PI / 2, 0, 0), '#FFFFFF'); }
      S.itGeo[k] = q.geo();
    });
  }

  // accessoire du skin, simplifié et posé sur la tête du pingouin (tête : y ≈ 1.45)
  function skinBits(Q, G, m, id, c) {
    var sh = P3().shade, D = [-1, 1];
    switch (id) {
      case 'robot': Q.add(G.cyl, m(0, 1.72, 0, 0.06, 0.4, 0.06), '#8D99AE'); Q.add(G.s8, m(0, 1.95, 0, 0.2), '#FF4F4F'); Q.add(G.box, m(0, 1.2, 0.5, 0.86, 0.3, 0.2), '#2B2F55'); D.forEach(function (d) { Q.add(G.s8, m(d * 0.2, 1.2, 0.62, 0.16, 0.16, 0.1), '#3DF5FF'); }); break;
      case 'chat': D.forEach(function (d) { Q.add(G.cone, m(d * 0.36, 1.58, 0, 0.36, 0.46, 0.24, 0, 0, -d * 0.3), c); Q.add(G.cone, m(d * 0.36, 1.56, 0.07, 0.2, 0.3, 0.16, 0, 0, -d * 0.3), '#FFB7C9'); }); break;
      case 'dino': for (var i = 0; i < 4; i++) Q.add(G.cone, m(0, 1.62 - i * 0.3, -0.18 - i * 0.16, 0.18, 0.42, 0.34, -0.5 - i * 0.35, 0, 0), sh(c, -0.35)); break;
      case 'fantome': Q.add(G.s16, m(0, 1.2, -0.06, 1.24, 1.0, 1.1), '#F4F0FF'); D.forEach(function (d) { Q.add(G.s8, m(d * 0.2, 1.24, 0.5, 0.2, 0.28, 0.12), INK); }); break;
      case 'chevalier': Q.add(G.s16, m(0, 1.3, -0.04, 1.16, 0.86, 1.06), '#C9CED8'); Q.add(G.box, m(0, 1.24, 0.48, 0.74, 0.12, 0.1), INK); Q.add(G.cone, m(0, 1.86, -0.1, 0.24, 0.6, 0.24, -0.5, 0, 0), '#E63946'); break;
      case 'astronaute': Q.add(G.tor, m(0, 0.86, 0, 1.3, 1.2, 1.3, Math.PI / 2, 0, 0), '#F2F4FA'); Q.add(G.box, m(0, 0.85, -0.62, 0.7, 0.8, 0.34), '#F2F4FA'); Q.add(G.box, m(0, 0.95, -0.8, 0.4, 0.2, 0.06), '#3DF5FF'); Q.add(G.cyl, m(0.4, 1.6, 0, 0.05, 0.4, 0.05), '#8D99AE'); Q.add(G.s8, m(0.4, 1.82, 0, 0.14), '#FF4F4F'); break;
      case 'pingouin': D.forEach(function (d) { Q.add(G.s8, m(d * 0.4, 1.45, 0.1, 0.16, 0.12, 0.62, 0.5, d * 0.5, 0), '#FFD23F'); }); Q.add(G.tor, m(0, 0.96, 0.02, 1.16, 1.1, 1.5, Math.PI / 2, 0, 0), '#E63946'); break;
      case 'renard': D.forEach(function (d) { Q.add(G.cone, m(d * 0.36, 1.62, 0, 0.32, 0.56, 0.22, 0, 0, -d * 0.25), c); Q.add(G.cone, m(d * 0.38, 1.76, 0.02, 0.16, 0.26, 0.16, 0, 0, -d * 0.25), INK); }); Q.add(G.cone, m(0, 0.5, -0.85, 0.42, 0.9, 0.42, -1.9, 0, 0), sh(c, -0.1)); Q.add(G.s8, m(0, 0.36, -1.22, 0.3), '#FFF4E0'); break;
      case 'grenouille': D.forEach(function (d) { Q.add(G.s16, m(d * 0.3, 1.52, 0.18, 0.42), c); Q.add(G.s8, m(d * 0.3, 1.56, 0.33, 0.24), '#FFFFFF'); Q.add(G.s8, m(d * 0.3, 1.57, 0.42, 0.12), INK); }); break;
      case 'pirate': Q.add(G.s16, m(0, 1.42, -0.04, 1.02, 0.5, 0.96), '#E63946'); Q.add(G.s8, m(0.44, 1.38, -0.28, 0.24), '#E63946'); Q.add(G.box, m(0.22, 1.2, 0.54, 0.3, 0.24, 0.12), INK); break;
      case 'lapin': D.forEach(function (d) { Q.add(G.s8, m(d * 0.24, 1.86, -0.04, 0.26, 0.9, 0.18, 0, 0, -d * 0.12), c); Q.add(G.s8, m(d * 0.24, 1.86, 0.04, 0.13, 0.66, 0.12, 0, 0, -d * 0.12), '#FFB7C9'); }); break;
      case 'magicien': Q.add(G.cyl, m(0, 1.46, 0, 1.3, 0.07, 1.3), '#5B3FD1'); Q.add(G.cone, m(0, 1.98, 0, 0.8, 1.05, 0.8, -0.08, 0, 0), '#5B3FD1'); Q.add(G.s8, m(0.1, 1.9, 0.32, 0.18), '#FFD23F'); break;
    }
  }
  var HATY = { magicien: 0.62, lapin: 0, chevalier: 0.08, pirate: 0.1, fantome: 0.06, grenouille: 0.05 };
  function stealHat(pid) { // le kit sait fabriquer les chapeaux : on emprunte celui de son avatar
    var v = S.view, pl = S.ctx.player(pid); if (!pl || !pl.hat) return null;
    var av = v.avatar(pid), h = av.g.userData.head.children, m = h[h.length - 1]; v.removeAvatar(pid);
    return m && m.geometry && m.geometry.attributes.color ? m : null;
  }
  function makePingouin(pid) {
    var v = S.view, T = S.T, G = S.G, m = v.m4, pl = S.ctx.player(pid) || { name: '?', color: '#8D99AE', skin: 'pingouin' }, sh = P3().shade, c = pl.color || '#8D99AE', Q = new Solid(T), me = pid === S.ctx.me;
    Q.add(G.s16, m(0, 0.8, 0, 1.36, 1.6, 1.24), c); Q.add(G.s16, m(0, 0.64, 0.12, 1.08, 1.24, 1.08), '#FFFFFF');
    [-1, 1].forEach(function (d) {
      Q.add(G.s16, m(d * 0.21, 1.2, 0.37, 0.44, 0.52, 0.36), '#FFFFFF'); Q.add(G.s8, m(d * 0.17, 1.2, 0.54, 0.17, 0.21, 0.1), INK); Q.add(G.s8, m(d * 0.14, 1.25, 0.59, 0.06), '#FFFFFF');
      if (pl.skin !== 'robot') Q.add(G.box, m(d * 0.23, 1.45, 0.5, 0.32, 0.08, 0.1, 0, 0, d * 0.42), INK);
      Q.add(G.s8, m(d * 0.38, 1.0, 0.45, 0.17, 0.11, 0.08), '#FF9DB5'); Q.add(G.s8, m(d * 0.27, 0.07, 0.24, 0.42, 0.16, 0.6, 0, d * 0.25, 0), '#FF9F1C');
    });
    Q.add(G.cone, m(0, 1.05, 0.68, 0.36, 0.4, 0.2, Math.PI / 2, 0, 0), '#FF9F1C'); Q.add(G.cone, m(0, 0.98, 0.62, 0.26, 0.26, 0.12, Math.PI / 2, 0, 0), '#E07A10'); Q.add(G.cone, m(0, 0.24, -0.62, 0.34, 0.4, 0.16, -1.9, 0, 0), sh(c, -0.25));
    skinBits(Q, G, m, pl.skin, c);
    var mat = new T.MeshLambertMaterial({ vertexColors: true }), g = new T.Group(), root = new T.Group(), body = new T.Mesh(Q.geo(), mat); body.position.y = -0.8; g.add(body);
    var hull = new T.Mesh(G.s16, S.inkMat); hull.scale.set(1.46, 1.7, 1.34); g.add(hull);
    var wm = v.mat(sh(c, -0.18)), wings = [-1, 1].map(function (d) { var p = new T.Group(); p.position.set(d * 0.62, 0.2, 0); var w = new T.Mesh(G.s8, wm); w.scale.set(0.2, 0.86, 0.46); w.position.y = -0.32; p.add(w); g.add(p); return p; });
    var hat = stealHat(pid); if (hat) { hat.position.set(0, 0.62 - 0.3 * 1.75 + (HATY[pl.skin] || 0), 0.02); hat.scale.setScalar(1.75); g.add(hat); }
    g.position.y = 0.8; root.add(g); v.scene.add(root);
    function part(geo, mt, x) { var o = new T.Mesh(geo, mt); o.visible = false; (x || root).add(o); return o; }
    var o = { pid: pid, root: root, g: g, body: body, mat: mat, wings: wings, ph: Math.random() * 6, sp: 0, spin: 0, lay: 0, sq: 0, flash: 0, sc: 1, me: me, sh: v.blob(1.5) };
    o.buoy = part(S.buoyGeo, S.vm, g); o.buoy.position.y = -0.3; o.cram = part(S.cramGeo, S.vm); o.flame = part(S.flameGeo, S.flameMat, g); o.flame.rotation.x = Math.PI / 2 - 0.1; o.flame.position.set(0, -0.75, 0);
    o.igl = part(S.iglooGeo, S.iglooMat); var il = S.iglooLine.clone(); o.igl.add(il); o.igl.renderOrder = 6; o.arrow = part(S.arrowGeo, me ? S.arrowMe : S.arrowOt, v.scene); o.arrow.renderOrder = 4;
    o.glow = part(S.glowGeo, S.glowMat, v.scene); o.glow.scale.set(7.5, 1, 7.5); o.glow.renderOrder = 3;
    if (me) { var mk = new T.Mesh(G.cone, new T.MeshBasicMaterial({ color: 0xFFD23F, depthTest: false, fog: false })); mk.rotation.x = Math.PI; mk.renderOrder = 11; var mo = new T.Mesh(G.cone, new T.MeshBasicMaterial({ color: new T.Color(INK), side: T.BackSide, depthTest: false, fog: false })); mo.scale.set(1.3, 1.2, 1.3); mo.renderOrder = 10; mk.add(mo); root.add(mk); o.mark = mk; o.halo = part(S.ringGeo, new T.MeshBasicMaterial({ color: 0xFFD23F, transparent: true, opacity: 0.9, depthWrite: false }), v.scene); o.halo.scale.setScalar(0.95); o.halo.renderOrder = 2; }
    else {
      var tx = v.canvasTex(256, 64, function (q) { q.font = '800 36px "Bricolage Grotesque", system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.lineWidth = 9; q.strokeStyle = 'rgba(30,26,58,.95)'; q.strokeText(pl.name || '?', 128, 34); q.fillStyle = '#FFFFFF'; q.fillText(pl.name || '?', 128, 34); });
      var sp = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false })); sp.renderOrder = 10; root.add(sp); o.tag = sp;
    }
    S.pg[pid] = o; return o;
  }
  function dropPingouin(pid) {
    var o = S.pg[pid], v = S.view; if (!o) return; [o.root, o.sh, o.arrow, o.glow, o.halo].forEach(function (x) { if (x) v.scene.remove(x); }); o.body.geometry.dispose(); o.mat.dispose(); if (o.tag) { o.tag.material.map.dispose(); o.tag.material.dispose(); } delete S.pg[pid];
  }

  /* ------------------------------ arène ------------------------------ */
  function setArena(snap) {
    var v = S.view, T = S.T, key = snap.ar + snap.sd + ':' + snap.n; if (!v || S.key === key) return;
    S.key = key; var a = S.amb, A = S.A = C().arena(snap.ar, snap.sd, snap.n), mix = P3().mix, sh = P3().shade;
    if (S.ice) { v.scene.remove(S.ice); S.ice.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
    S.ice = new T.Group(); v.scene.add(S.ice); S.fr = A.fr.map(function () { var g = new T.Group(); S.ice.add(g); return g; });
    Object.keys(S.haz).forEach(function (k) { killHaz(k); }); S.rings.forEach(function (r) { v.scene.remove(r.m); }); S.rings = [];
    S.pl = A.P.map(function (pc, i) {
      var h = snap.ar === 'iceberg' ? 2.6 : 1.5, top = mix(a.snow, a.ice, [0.12, 0.42, 0.75, 0.3][i % 4]), rim = mix(a.ice, a.deep, 0.35);
      if (snap.ar === 'manege') { top = pc.k === 'coeur' ? a.acc2 : i % 2 ? a.snow : mix(a.snow, pc.fr ? a.acc : a.deep, pc.fr ? 0.5 : 0.55); rim = mix(top, INK, 0.2); }
      if (snap.ar === 'anneau' && pc.k === 'int') top = mix(a.snow, a.deep, i % 2 ? 0.42 : 0.3);
      if (snap.ar === 'iceberg') top = pc.ring === 0 ? mix(a.snow, a.acc2, 0.3) : pc.ring > 0.9 ? mix(a.snow, a.ice, i % 2 ? 0.5 : 0.3) : a.snow;
      if (pc.k === 'pont') { top = mix(a.ice, a.deep, 0.55); rim = a.snow; h = 0.55; }
      var geo = plateGeo(T, pc, h, { top: top, rim: rim, side: mix(a.deep, a.sea, 0.25), foam: mix(a.sea, '#FFFFFF', 0.55), scr: mix(top, a.deep, 0.5), spk: '#FFFFFF' }, snap.sd + i * 7, pc.k !== 'pont');
      // pivot au centre de la plaque pour la faire basculer en coulant
      geo.translate(-pc.cx, 0, -pc.cz); var me = new T.Mesh(geo, S.iceMat); me.position.set(pc.cx, 0, pc.cz); S.fr[pc.fr].add(me);
      return { m: me, pc: pc, st: 0, t: 0, ck: null, sx: Math.sin(i * 7) * 0.5, sz: Math.cos(i * 5) * 0.5 };
    });
    var M = v.merger(), m4 = v.m4, VG = v.geo, i;
    if (snap.ar === 'manege') {
      S.bar = new T.Group(); S.ice.add(S.bar); for (i = 0; i < A.bar; i++) { var b = new T.Mesh(S.barGeo(A.R), S.vm); b.rotation.y = i * Math.PI; S.bar.add(b); }
      // mât central au chapiteau
      M.add(VG.cyl10, m4(0, 1.2, 0, 0.5, 2.4, 0.5), '#FFFFFF', '#FFFFFF'); for (i = 0; i < 6; i++) M.add(VG.sph, m4(Math.sin(i * 1.047) * 0.62, 2.35, Math.cos(i * 1.047) * 0.62, 0.34), i % 2 ? a.acc : '#FFFFFF'); M.add(VG.cone8, m4(0, 2.85, 0, 1.9, 0.9, 1.9), a.acc, a.acc); M.add(VG.sph, m4(0, 3.4, 0, 0.42), a.acc2); S.ice.add(M.mesh());
    } else S.bar = null;
    if (snap.ar === 'archipel') { // un fanion par îlot
      A.isl.forEach(function (s, k) { if (!k) return; var l = Math.sqrt(s[0] * s[0] + s[1] * s[1]), x = s[0] * (1 + s[2] * 0.72 / l), z = s[1] * (1 + s[2] * 0.72 / l); var F = v.merger(); F.add(VG.cyl10, m4(x - s[0], 0.7, z - s[1], 0.09, 1.4, 0.09), INK); F.add(VG.box, m4(x - s[0] + 0.34, 1.2, z - s[1], 0.62, 0.38, 0.05), ['#E63946', '#FFD23F', '#2EC4B6', '#9B5DE5', '#FF9F1C', '#3A86FF'][k % 6]); var f = F.mesh(); f.position.set(s[0] - A.P[k].cx, 0, s[1] - A.P[k].cz); S.pl[k].m.add(f); });
    }
    var tilt = snap.ar === 'iceberg' ? 52 : 57;
    v.arenaCam(0, 0, A.R + 0.7, { tilt: tilt, top: 0.13, bottom: 0.13, follow: camTarget, followAmt: 0, lerp: 3 });
    S.camR = A.R; S.ip.reset();
  }
  function camTarget() { return S.camT || { x: 0, z: 0 }; }
  function fitCam(v) { // en portrait l'arène est serrée : on zoome et on suit un peu son pingouin
    var p = v.portrait, me = S.by[S.ctx.me], out = !me || (me[5] & 16) || !S.snap || S.snap.ph !== 'run', small = v.w < 480 || v.h < 480, r = S.camR + 0.7, z = p ? 0.82 : small ? 0.98 : 1;
    v.cam.r = out ? r : r * z; v.cam.followAmt = out ? 0 : p ? 0.5 : 0.12; v.cam.top = p ? 0.16 : 0.1; v.cam.bottom = p ? 0.16 : 0.05;
  }
  function hgt(x, z) { return S.tl ? -(S.tl.x * x + S.tl.z * z) * 0.36 : 0; }
  function updIce(dt, t) {
    var sn = S.snap, I = sn.I, i, v = S.view, y0 = C().SEA_Y;
    var pul = 0.5 + 0.5 * Math.sin(t * 14); S.crackMat.color.setRGB(1, 0.62 + pul * 0.3, 0.55 + pul * 0.35);
    for (var f = 0; f < S.fr.length; f++) { var fa = S.ip.get('_f' + f); if (fa) S.fr[f].rotation.y = fa.a; }
    if (S.bar) { var ba = S.ip.get('_b'); if (ba) S.bar.rotation.y = ba.a; S.bar.children.forEach(function (b) { b.visible = sn.ph !== 'ann'; }); }
    var tl = S.ip.get('_t'); S.tl = sn.tl && tl ? tl : null; S.ice.rotation.set(S.tl ? S.tl.z * 0.36 : 0, 0, S.tl ? -S.tl.x * 0.36 : 0);
    for (i = 0; i < S.pl.length; i++) {
      var p = S.pl[i], s = +I[i];
      if (s !== p.st) {
        if (s === 1) { if (!p.ck) { var g = crackGeo(S.T, p.pc, i + 3); g.translate(-p.pc.cx, 0, -p.pc.cz); p.ck = new S.T.Mesh(g, S.lineMat); p.m.add(p.ck); } p.ck.visible = true; p.m.material = S.crackMat; p.t = 0; if (S.quietC !== sn.T) { S.quietC = sn.T; S.ctx.tone(240, 0.05, 'square'); setTimeout(function () { if (S) S.ctx.tone(170, 0.08, 'square'); }, 70); } }
        if (s === 2) { p.t = 0; p.m.material = S.iceMat; var w = p.m.getWorldPosition(new S.T.Vector3()); for (var k = 0; k < 3; k++) { var a = k * 2.1 + i; v.burst(w.x + Math.sin(a) * p.pc.r * 0.6, y0 + 0.3, w.z + Math.cos(a) * p.pc.r * 0.6, { color: ['#FFFFFF', S.amb.ice], count: 5, speed: 4 }); } ripple(w.x, w.z, p.pc.r); if (S.quietS !== sn.T) { S.quietS = sn.T; S.ctx.tone(110, 0.16, 'sine'); } }
        if (s === 0) { p.t = 0; p.m.material = S.iceMat; if (p.ck) p.ck.visible = false; p.rise = 0.5; p.m.visible = true; p.m.rotation.set(0, 0, 0); }
        p.st = s;
      }
      p.t += dt;
      if (s === 1) { p.m.position.y = Math.sin(t * 41 + i) * 0.035 - 0.04; p.m.rotation.x = Math.sin(t * 37 + i) * 0.014; }
      else if (s === 2) { var q = p.t; p.m.position.y = -q * q * 2.2 - q * 0.6; p.m.rotation.set(p.sx * Math.min(1, q), 0, p.sz * Math.min(1, q)); p.m.visible = q < 1.5; }
      else { if (p.rise > 0) { p.rise = Math.max(0, p.rise - dt); p.m.position.y = -p.rise * 2.4; } else p.m.position.y = 0; p.m.rotation.x = 0; }
    }
  }
  function ripple(x, z, r) {
    var v = S.view; if (S.rings.length > 12) { v.scene.remove(S.rings[0].m); S.rings.shift(); }
    var m = new S.T.Mesh(S.ringGeo, S.foamMat); m.position.set(x, C().SEA_Y + 0.06, z); v.scene.add(m); S.rings.push({ m: m, t: 0, r: r });
  }
  function splash(x, z, big) {
    var v = S.view, y = C().SEA_Y + 0.2; v.burst(x, y, z, { color: ['#FFFFFF', '#BFE9FF', S.amb.sea], count: big ? 30 : 14, speed: big ? 8 : 5, size: 0.24, gravity: 16, life: 0.9 }); v.dust(x, y, z, { count: big ? 9 : 4, color: '#FFFFFF', size: 0.7, speed: 2.6 }); ripple(x, z, 0.8); ripple(x, z, 1.5);
  }

  /* ------------------------------ dangers ------------------------------ */
  function killHaz(id) { var h = S.haz[id], v = S.view; if (!h) return; h.o.forEach(function (x) { v.scene.remove(x); }); if (h.free) h.free.forEach(function (x) { x.dispose(); }); delete S.haz[id]; }
  function updHaz(dt, t) {
    var sn = S.snap, v = S.view, T = S.T, seen = {}, late = Math.max(0, Math.min(0.2, S.ip.now() + 0.1 - sn.T));
    (sn.H || []).forEach(function (e) {
      var id = e[0], k = e[1], h = S.haz[id], x = e[2], z = e[3], r = e[4], tt = e[5] + late, w = e[6]; seen[id] = 1;
      if (!h) {
        h = S.haz[id] = { k: k, o: [] }; var add = function (m) { v.scene.add(m); h.o.push(m); return m; };
        if (k === 'ours') {
          var L = S.A.R + 1.5, tx = v.canvasTex(256, 64, function (g) { g.fillStyle = 'rgba(255,59,78,0.42)'; g.fillRect(0, 0, 256, 64); g.fillStyle = 'rgba(255,255,255,0.9)'; for (var i = 0; i < 4; i++) { var q = i * 64 + 14; g.beginPath(); g.moveTo(q, 10); g.lineTo(q + 22, 32); g.lineTo(q, 54); g.lineTo(q + 14, 54); g.lineTo(q + 36, 32); g.lineTo(q + 14, 10); g.fill(); } g.fillStyle = '#FF3B4E'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 59, 256, 5); });
          tx.wrapS = T.RepeatWrapping; tx.repeat.x = L / 4; var mt = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }), ge = new T.PlaneGeometry(L * 2, r * 2); ge.rotateX(-Math.PI / 2); ge.rotateY(-Math.PI / 2);
          h.band = add(new T.Mesh(ge, mt)); h.band.rotation.y = Math.atan2(e[7], e[8]); h.band.position.set(x, 0.07, z); h.band.renderOrder = 2; h.tx = tx; h.free = [ge, mt, tx]; h.L = L;
          h.bear = add(new T.Mesh(S.bearGeo, S.vm)); h.paw = add(new T.Mesh(S.pawGeo, S.vm)); h.bear.rotation.y = h.paw.rotation.y = Math.atan2(e[7], e[8]);
        } else {
          h.fill = add(new T.Mesh(S.discGeo, k === 'orque' ? S.shadeMat : S.warnFill)); h.ring = add(new T.Mesh(S.ringGeo, S.warnMat)); h.fill.renderOrder = 2; h.ring.renderOrder = 3;
          h.b = add(new T.Mesh(k === 'orque' ? S.orcaGeo : S.stalGeo, S.vm)); h.b.visible = false; h.b.rotation.y = id * 1.3;
        }
      }
      var y = hgt(x, z) + 0.06, warn = tt < w, f = Math.min(1, tt / w);
      if (k === 'ours') {
        h.band.visible = tt < w + 0.75; h.band.material.opacity = warn ? 0.65 + Math.sin(t * 12) * 0.3 : 0.4; h.tx.offset.x = -t * 1.4; h.band.position.y = 0.09; if (S.tl) h.band.rotation.set(S.ice.rotation.x, h.band.rotation.y, S.ice.rotation.z, 'XZY');
        var up = Math.min(1, tt / 0.6) * Math.min(1, Math.max(0, 2.9 - tt) / 0.5), bd = h.L + 1.6; h.bear.position.set(x - e[7] * bd, C().SEA_Y - 3.4 + up * 3, z - e[8] * bd); h.bear.rotation.z = Math.sin(t * 5) * 0.06;
        var ps = (tt - w) / e[9], pp = ps < 0 ? -1 - 0.12 * Math.min(1, tt) : ps < 1 ? -1 + ps * 2 : 1 - (ps - 1) * 1.2; h.paw.visible = ps < 1.7; h.paw.position.set(x + e[7] * h.L * pp, ps < 0 ? 0.6 + Math.max(0, f - 0.6) * 4 : ps > 1 ? -(ps - 1) * 4 : 0.05, z + e[8] * h.L * pp);
        if (ps > 0 && ps < 1) v.dust(h.paw.position.x, 0, h.paw.position.z, { count: 1, color: '#FFFFFF' });
      } else {
        h.ring.visible = h.fill.visible = warn; h.ring.position.set(x, y + 0.03, z); h.fill.position.set(x, y, z); h.ring.scale.setScalar(r * (1 + 0.05 * Math.sin(t * 16))); h.fill.scale.setScalar(Math.max(0.05, r * (k === 'orque' ? 0.35 + f * 0.6 : f)));
        if (k === 'orque') { var o = tt - w; h.b.visible = o > -0.12 && o < 1.25; var u = Math.max(0, Math.min(1, (o + 0.12) / 1.35)); h.b.position.set(x, -3 + Math.sin(u * Math.PI) * 5.6, z); h.b.rotation.x = -1.35 + u * 2.6; }
        else { var s = tt - w; h.b.visible = s > -0.45; h.b.position.set(x, y + (s < 0 ? -s * 34 : 0) - Math.max(0, s - 0.25) * 6, z); }
      }
    });
    for (var id in S.haz) if (!seen[id]) killHaz(id);
  }
  function pool(store, list, make, upd) { var seen = {}; list.forEach(function (e) { seen[e[0]] = 1; var o = store[e[0]] || (store[e[0]] = make(e)); upd(o, e); }); for (var id in store) if (!seen[id]) { S.view.scene.remove(store[id]); if (store[id].userData.sh) S.view.scene.remove(store[id].userData.sh); delete store[id]; } }

  /* ------------------------------ image ------------------------------ */
  function frame(dt, v, t) {
    if (!S || !S.snap || !S.A) return;
    var sn = S.snap, T = S.T, i, D = S.D; fitCam(v); updIce(dt, t); updHaz(dt, t);
    // nuit polaire
    var night = sn.rg === 'nuit' && (sn.ph === 'run' || sn.ph === 'cd'); S.dark += ((night ? 1 : 0) - S.dark) * Math.min(1, dt * 2.5);
    S.lights.forEach(function (l) { l[0].intensity = l[1] * (1 - S.dark * 0.8); }); S.glowMat.opacity = S.dark * 0.75; S.el.style.setProperty('--pg-dark', S.dark.toFixed(2));
    var keep = {}, tagK = Math.max(1, Math.min(2.2, v.camera.position.distanceTo(v.cam.look) / 15));
    sn.P.forEach(function (e) { var o = S.ip.get(e[0]); if (o) { keep[e[0]] = 1; animP(S.pg[e[0]] || makePingouin(e[0]), o, e, dt, t, tagK); } });
    for (var pid in S.pg) if (!keep[pid]) dropPingouin(pid);
    S.camT = S.pg[S.ctx.me] ? S.pg[S.ctx.me].root.position : null;
    // bonus au sol
    pool(S.items, sn.U, function (e) { var m = new T.Mesh(S.itGeo[C().ITEMS[e[3] - 1]], S.vm); m.userData = { t: t, sh: v.blob(1.7) }; v.scene.add(m); return m; }, function (m, e) { var k = Math.min(1, (t - m.userData.t) / 0.3), y = hgt(e[1], e[2]), f = Math.min(1, dt * 12); if (m.position.lengthSq() === 0) m.position.set(e[1], y, e[2]); m.position.x += (e[1] - m.position.x) * f; m.position.z += (e[2] - m.position.z) * f; m.position.y = y + 0.18 + Math.sin(t * 3 + e[0]) * 0.1; m.scale.setScalar(1.18 * k * (1 + (1 - k) * 0.5)); m.rotation.y = t * 1.6 + e[0]; m.userData.sh.position.set(e[1], y + 0.05, e[2]); });
    pool(S.holes, sn.L, function () { var g = new T.Group(), a = new T.Mesh(S.discGeo, new T.MeshBasicMaterial({ color: new T.Color(P3().mix(S.amb.sea, INK, 0.35)) })), b = new T.Mesh(S.ringGeo, new T.MeshBasicMaterial({ color: new T.Color(S.amb.deep) })); a.position.y = 0.03; b.position.y = 0.045; b.scale.setScalar(1.12); g.add(a); g.add(b); v.scene.add(g); return g; }, function (m, e) { var f = Math.min(1, dt * 12); if (!m.userData.i) { m.userData.i = 1; m.position.set(e[1], 0, e[2]); } m.position.x += (e[1] - m.position.x) * f; m.position.z += (e[2] - m.position.z) * f; m.position.y = hgt(e[1], e[2]); m.rotation.copy(S.ice.rotation); m.scale.set(e[3], 1, e[3]); });
    pool(S.balls, sn.B || [], function (e) { var m = new T.Mesh(S.G.s8, S.ballMat); m.scale.setScalar(e[3] ? 0.5 : 0.62); m.userData.sh = v.blob(0.7); v.scene.add(m); return m; }, function (m, e) { var o = S.ip.get('b' + e[0]) || { x: e[1], z: e[2] }; m.position.set(o.x, 0.9 + (e[3] ? 0.1 : 0), o.z); m.userData.sh.position.set(o.x, 0.06, o.z); });
    pool(S.morses, sn.M || [], function () { var m = new T.Mesh(S.walrusGeo, S.vm); m.userData.sh = v.blob(3); v.scene.add(m); return m; }, function (m, e) { var o = S.ip.get('m' + e[0]) || { x: e[1], z: e[2] }; m.position.set(o.x, Math.abs(Math.sin(t * 11)) * 0.3 + hgt(o.x, o.z), o.z); m.rotation.set(Math.sin(t * 11) * 0.12, e[3], 0); m.scale.setScalar(1.15); m.userData.sh.position.set(o.x, 0.06, o.z); if (Math.random() < 0.5) v.dust(o.x, 0, o.z, { count: 1, color: '#FFFFFF' }); });
    // poisson-bombe
    if (sn.bo && S.pg[sn.bo[0]]) { if (!S.bomb) { S.bomb = new T.Mesh(S.bombGeo, S.bombMat); var bh = new T.Mesh(S.G.s16, S.inkMat); bh.scale.set(0.94, 0.94, 1.18); S.bomb.add(bh); v.scene.add(S.bomb); S.bombR = new T.Mesh(S.ringGeo, S.warnMat); S.bombR.renderOrder = 3; v.scene.add(S.bombR); } var q = S.pg[sn.bo[0]].root.position, hot = Math.max(0, 1 - sn.bo[1] / 7.5), bl = Math.sin(t * (8 + hot * 30)) > 0 ? hot : 0; S.bomb.visible = true; S.bomb.position.set(q.x, q.y + 3.1 + Math.sin(t * 7) * 0.08, q.z); S.bombR.visible = true; S.bombR.position.set(q.x, hgt(q.x, q.z) + 0.1, q.z); S.bombR.scale.setScalar(1.25 + Math.abs(Math.sin(t * (4 + hot * 12))) * 0.35); S.bomb.rotation.y = t * 2; S.bomb.scale.setScalar(1.55 + bl * 0.35); S.bombMat.emissive.setRGB(bl * 0.9, bl * 0.12, 0); if (Math.random() < 0.6) v.burst(q.x + 0.15, q.y + 4.3, q.z, { color: ['#FFD23F', '#FF7A1A'], count: 1, speed: 2, size: 0.12, life: 0.3 }); }
    else if (S.bomb) S.bomb.visible = S.bombR.visible = false;
    // chaînes
    var n = 0; (sn.ch || []).forEach(function (c) { var a = S.pg[c[0]], b = S.pg[c[1]]; if (!a || !b) return; var A = a.root.position, B = b.root.position; for (var k = 1; k < 10 && n < 48; k++) { var f = k / 10, sag = Math.sin(f * Math.PI) * 0.35; D.position.set(A.x + (B.x - A.x) * f, Math.max(0.1, 0.62 + A.y + (B.y - A.y) * f - sag), A.z + (B.z - A.z) * f); D.rotation.set(k % 2 ? 0 : Math.PI / 2, Math.atan2(B.x - A.x, B.z - A.z) + Math.PI / 2, 0); D.scale.set(1.5, 1, 1); D.updateMatrix(); S.links.setMatrixAt(n++, D.matrix); } }); S.links.count = n; if (n) S.links.instanceMatrix.needsUpdate = true;
    // vent
    S.windM.visible = !!sn.W;
    if (sn.W) { var sp = sn.W[2] ? 26 : 7, an = Math.atan2(sn.W[0], sn.W[1]); S.windM.material.opacity = sn.W[2] ? 0.75 : 0.35; for (i = 0; i < S.nWind; i++) { var w = S.wd[i]; w[0] += sn.W[0] * sp * w[3] * dt; w[2] += sn.W[1] * sp * w[3] * dt; if (w[0] > 15) w[0] -= 30; if (w[0] < -15) w[0] += 30; if (w[2] > 13) w[2] -= 26; if (w[2] < -13) w[2] += 26; D.position.set(w[0], w[1], w[2]); D.rotation.set(0, an, 0); D.scale.set(0.05, 0.05, sn.W[2] ? 2.6 : 1); D.updateMatrix(); S.windM.setMatrixAt(i, D.matrix); } S.windM.instanceMatrix.needsUpdate = true; }
    // mer et supporters
    for (i = 0; i < S.nWave; i++) { var q2 = S.wv[i], fz = (t * 0.22 + q2[2]) % 1, k3 = Math.sin(fz * Math.PI) * q2[3]; D.position.set(q2[0] + Math.sin(q2[2]) * fz * 2, C().SEA_Y + 0.04, q2[1] + fz * 1.4); D.rotation.set(0, 0, 0); D.scale.set(k3, 1, k3 * 0.8); D.updateMatrix(); S.waves.setMatrixAt(i, D.matrix); } S.waves.instanceMatrix.needsUpdate = true;
    S.cheer = Math.max(0, (S.cheer || 0) - dt); for (i = 0; i < S.fans.length; i++) { var a = S.fans[i]; D.position.set(a[0], a[1] + Math.abs(Math.sin(t * (S.cheer ? 9 : 3) + a[3])) * (S.cheer ? 0.55 : 0.14), a[2]); D.rotation.set(0, Math.atan2(-a[0], -a[2]), Math.sin(t * 4 + a[3]) * 0.12); D.scale.setScalar(a[4] * 1.5); D.updateMatrix(); S.fanM.setMatrixAt(i, D.matrix); } S.fanM.instanceMatrix.needsUpdate = true;
    for (i = S.rings.length - 1; i >= 0; i--) { var r = S.rings[i]; r.t += dt; if (r.t > 1) { v.scene.remove(r.m); S.rings.splice(i, 1); } else r.m.scale.setScalar(r.r * (1 + r.t * 1.6) * (r.t > 0.6 ? 1 : 1)); }
  }
  function animP(p, o, e, dt, t, tagK) {
    var v = S.view, f = e[5], air = f & 1, bel = f & 514, stun = f & 4, fall = f & 8, swim = f & 16, tee = f & 32, big = f & 64, dead = fall || swim, y = o.y + (dead ? 0 : hgt(o.x, o.z)), win = (S.snap.ph === 'inter' && S.snap.win === p.pid) || (S.snap.ph === 'end' && S.snap.fin && S.snap.fin[0] && S.snap.fin[0][0] === p.pid);
    var sz = (S.snap.rg === 'geants' ? 1.38 : 1) * (big ? 1.45 : 1); p.sc += (sz - p.sc) * Math.min(1, dt * 8);
    var sp = Math.sqrt(e[7] * e[7] + e[8] * e[8]); p.sp += (sp - p.sp) * Math.min(1, dt * 8); p.ph += dt * (3 + p.sp * 2.6);
    p.root.position.set(o.x, y, o.z); p.root.rotation.y = o.a; p.root.scale.setScalar(p.sc * 1.12);
    p.lay += ((bel ? 1 : 0) - p.lay) * Math.min(1, dt * 14); p.spin = stun || (f & 1024) ? p.spin + dt * (stun ? 11 : 13) : p.spin % 6.283 * Math.max(0, 1 - dt * 12);
    if (p.wasAir && !air) p.sq = 1; p.wasAir = air; p.sq = Math.max(0, p.sq - dt * 5);
    var run = Math.min(1, p.sp / 3.5) * (1 - p.lay), ch = e[6], s = Math.sin(p.ph), wob = tee ? Math.sin(t * 24) * 0.3 : 0, qz = p.sq * 0.2 + ch * 0.24;
    p.g.rotation.set(p.lay * 1.32 - ch * 0.22 + (fall ? t * 6 : 0) + (tee ? 0.25 : 0), p.spin, s * 0.17 * run + wob + (ch ? Math.sin(t * 60) * 0.03 * ch : 0));
    p.g.position.y = 0.8 - p.lay * 0.12 + Math.abs(s) * 0.12 * run - qz * 0.5 + (win ? Math.abs(Math.sin(t * 7)) * 0.7 : 0) + (swim ? Math.sin(t * 3 + p.ph * 0.1) * 0.1 : 0);
    p.g.scale.set(1 + qz * 0.55, 1 - qz, 1 + qz * 0.55);
    var wg = win ? 2.5 + Math.sin(t * 14) * 0.4 : dead || tee ? 1.9 + Math.sin(t * 32) * 0.7 : stun ? 2.2 : air ? 1.5 + Math.sin(t * 26) * 0.5 : bel ? 0.5 : ch ? 0.9 + ch * 0.8 : 0.22 + Math.abs(s) * 0.3 * run;
    p.wings[0].rotation.set(bel ? 0.7 : 0, 0, -wg); p.wings[1].rotation.set(bel ? 0.7 : 0, 0, wg);
    p.buoy.visible = !!(f & 2048) || !!swim; if (S.snap.rg === 'bouees' && !swim) { p.buoy.visible = true; p.buoy.scale.setScalar((f & 2048 ? 1.32 : 1.18) * (1 + Math.sin(t * 9 + p.ph) * 0.03)); } else p.buoy.scale.setScalar(swim ? 1.2 : 1);
    p.cram.visible = !!(f & 128); p.igl.visible = !!(f & 256); p.flame.visible = !!(f & 512); if (p.flame.visible) p.flame.scale.set(1, 1, 0.8 + Math.random() * 0.6);
    p.root.visible = !(f & 4096) || Math.sin(t * 34) > -0.3; // clignote juste après la bouée
    if (p.flash > 0) { p.flash = Math.max(0, p.flash - dt); p.mat.emissive.setScalar(p.flash * 2.6); } else if (p.mat.emissive.r) p.mat.emissive.setScalar(0);
    p.sh.visible = !dead; p.sh.position.set(o.x, hgt(o.x, o.z) + 0.05, o.z); var q = 1.75 * p.sc * Math.max(0.45, 1 - o.y * 0.14); p.sh.scale.set(q, 1, q);
    p.arrow.visible = ch > 0 && !dead; if (p.arrow.visible) { var L = 1.4 + ch * 3.4; p.arrow.position.set(o.x + Math.sin(o.a) * 0.85 * p.sc, hgt(o.x, o.z) + 0.1, o.z + Math.cos(o.a) * 0.85 * p.sc); p.arrow.rotation.y = o.a; p.arrow.scale.set(1 + ch * 0.7, 1, L); if (p.me) p.arrow.material.color.setRGB(1, 0.85 - ch * 0.6, 0.25 - ch * 0.1); if (Math.random() < ch * 0.5) v.dust(o.x - Math.sin(o.a) * 0.7, hgt(o.x, o.z), o.z - Math.cos(o.a) * 0.7, { count: 1, color: '#FFFFFF' }); }
    if (bel && !air && Math.random() < 0.6) v.dust(o.x - Math.sin(o.a) * 0.8, hgt(o.x, o.z), o.z - Math.cos(o.a) * 0.8, { count: 1, color: f & 512 ? '#FF9F1C' : '#FFFFFF' });
    p.glow.visible = S.dark > 0.05 && !fall; if (p.glow.visible) p.glow.position.set(o.x, 0.14 + hgt(o.x, o.z), o.z);
    if (p.tag) { p.tag.scale.set(1.75 * tagK / p.sc, 0.44 * tagK / p.sc, 1); p.tag.position.y = 2.0 + 0.22 * tagK; }
    if (p.mark) { var ms = 0.36 * tagK / p.sc; p.mark.scale.set(ms, ms * 1.1, ms); p.mark.position.y = 2.25 + 0.2 * tagK + Math.sin(t * 5) * 0.12; p.mark.visible = !(S.snap.bo && S.snap.bo[0] === p.pid); p.halo.visible = !dead; p.halo.position.set(o.x, hgt(o.x, o.z) + 0.07, o.z); p.halo.scale.setScalar(0.98 * p.sc); }
  }

  /* ------------------------------ instantanés, événements, interface ------------------------------ */
  function q(s) { return S.x.querySelector(s); }
  function set(el, k, val) { if (el['_' + k] !== val) { el['_' + k] = val; if (k === 'html') el.innerHTML = val; else el.textContent = val; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nm(pid) { return pid === S.ctx.me ? 'Toi' : (S.ctx.player(pid) || { name: '?' }).name; }
  function render(sn, ctx) {
    if (!S) return; S.ctx = ctx; var prev = S.snap; S.snap = sn; S.by = {}; sn.P.forEach(function (e) { S.by[e[0]] = e; });
    if (S.view) setArena(sn);
    var m = {}, me = S.by[ctx.me]; sn.P.forEach(function (e) { m[e[0]] = { x: e[1], z: e[2], y: e[3], a: e[4] }; });
    if (sn.fa) sn.fa.forEach(function (a, i) { m['_f' + i] = { a: a }; }); if (sn.ba !== undefined) m._b = { a: sn.ba }; if (sn.tl) m._t = { x: sn.tl[0], z: sn.tl[1] };
    (sn.B || []).forEach(function (b) { m['b' + b[0]] = { x: b[1], z: b[2] }; }); (sn.M || []).forEach(function (w) { m['m' + w[0]] = { x: w[1], z: w[2] }; });
    S.ip.push(sn.T, m);
    S.hud.countdown(sn.ph === 'cd' ? sn.cd : sn.ph === 'run' ? 0 : null); S.hud.timer(sn.left);
    var rows = sn.P.map(function (e) { return { pid: e[0], v: e[9], out: sn.ph === 'run' && !!(e[5] & 16) }; }).sort(function (a, b) { return b.v - a.v; }); S.hud.scores(rows);
    var A = C().ARENES[sn.ar], R = C().REGLES[sn.rg], ico = RI[sn.rg];
    set(q('.pg-m'), 'txt', sn.m === sn.MM ? 'Finale ×2' : 'Manche ' + sn.m + '/' + sn.MM); set(q('.pg-r'), 'html', sn.rg === 'aucune' || sn.ph === 'ann' ? '' : ico[1] + esc(R.n)); q('.pg-r').style.setProperty('--rc', ico[0]);
    S.x.classList.toggle('many', sn.P.length > 4); S.el.classList.toggle('pg-many', sn.P.length > 4); q('.pg-pills').style.display = sn.ph === 'end' ? 'none' : '';
    var card = q('.pg-card'), showC = sn.ph === 'ann'; card.classList.toggle('hide', !showC);
    if (showC && S.cardK !== sn.m) { S.cardK = sn.m; card.style.setProperty('--rc', ico[0]); set(card.querySelector('small'), 'txt', sn.m === sn.MM ? 'Dernière manche : points doublés !' : 'Manche ' + sn.m + ' sur ' + sn.MM); set(card.querySelector('h3'), 'txt', A.n); set(card.querySelector('.pg-ad'), 'txt', A.d); set(card.querySelector('.pg-rule i'), 'html', ico[1]); set(card.querySelector('.pg-rule b'), 'txt', R.n); set(card.querySelector('.pg-rule span'), 'txt', R.d); ctx.sfx(sn.m === 1 ? 'turn' : 'whoosh'); }
    // boutons
    var swim = me && (me[5] & 16); S.ctl.enable((sn.ph === 'run' || sn.ph === 'cd') && !ctx.spectating); S.ctl.setLabel('gliss', swim ? 'Boule' : 'Glisser'); if (me) S.ctl.cooldown('gliss', sn.ph === 'run' ? me[12] : 0);
    if (S.bico) { var k = me && me[10] && !swim ? C().ITEMS[me[10] - 1] : 'vide'; if (S.bk !== k) { S.bk = k; S.bico.innerHTML = IC[k]; S.ctl.el.querySelector('.p3-b2').classList.toggle('pg-full', k !== 'vide'); } set(S.bnum, 'txt', me && k === 'boule' && me[11] < 99 ? '×' + me[11] : ''); }
    q('.pg-swim').classList.toggle('hide', !(swim && sn.ph === 'run')); q('.pg-snow').classList.toggle('on', !!(sn.W && sn.W[2]));
    renderInter(sn, prev, rows, ctx); events(sn, ctx);
  }
  function renderInter(sn, prev, rows, ctx) {
    var box = q('.pg-inter'), on = sn.ph === 'inter' && sn.gain; box.classList.toggle('hide', !on);
    if (on && S.interK !== sn.m) {
      S.interK = sn.m; box.querySelector('h4').textContent = sn.win ? (sn.win === ctx.me ? 'Tu restes au sec !' : nm(sn.win) + ' reste au sec !') : 'Tout le monde à l’eau !';
      box.querySelector('div').innerHTML = sn.gain.map(function (g, i) { return '<p class="' + (g[0] === ctx.me ? 'me' : '') + '" style="animation-delay:' + (0.25 + i * 0.08) + 's">' + ctx.avatar(g[0], 28) + '<span>' + esc(nm(g[0])) + '</span><b class="g">' + (g[1] ? '+' + g[1] : '·') + '</b><b>' + (S.by[g[0]] ? S.by[g[0]][9] : '') + '</b></p>'; }).join('');
      S.cheer = 3; if (sn.win && S.pg[sn.win] && S.view) { var w = S.pg[sn.win].root.position; S.view.confetti(w.x, 2.4, w.z, { count: 50 }); } ctx.sfx(sn.win === ctx.me ? 'win' : 'ding');
    }
    if (sn.ph === 'end' && sn.fin && !S.ended) {
      S.ended = true; box.classList.add('hide'); ctx.sfx(sn.fin[0] && sn.fin[0][0] === ctx.me ? 'fanfare' : 'win'); S.cheer = 5; if (S.view) S.view.confetti(0, 4, 0, { count: 90, speed: 7 });
      S.hud.end('Pingouins en Furie', sn.fin.map(function (f) { return { pid: f[0], v: f[1], sub: (f[2] ? f[2] + ' manche' + (f[2] > 1 ? 's' : '') + ' · ' : '') + f[3] + ' plouf' + (f[3] > 1 ? 's' : '') }; }));
      var mine = sn.fin.filter(function (f) { return f[0] === ctx.me; })[0]; if (mine && ctx.trophy) ctx.trophy('pingouins', mine[1]);
    }
  }
  function feed(html) { S.feed.push(html); if (S.feed.length > 3) S.feed.shift(); var f = q('.pg-feed'), d = document.createElement('div'); d.innerHTML = html; f.appendChild(d); while (f.children.length > 3) f.removeChild(f.firstChild); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3200); }
  function pos(pid) { var p = S.pg[pid]; return p ? p.root.position : { x: 0, y: 0, z: 0 }; }
  function flash(pid) { if (S.pg[pid]) S.pg[pid].flash = 0.3; }
  var BAM = ['Boum !', 'Paf !', 'Bing !', 'Vlan !'];
  function events(sn, ctx) {
    var ev = sn.ev || []; if (S.lastEv === null) S.lastEv = ev.length ? ev[ev.length - 1][0] : 0;
    var v = S.view, me = ctx.me;
    ev.forEach(function (e) {
      if (e[0] <= S.lastEv) return; S.lastEv = e[0]; if (!v || !S.A) return; var k = e[1], a = e[2], mine = a === me, w;
      switch (k) {
        case 'gliss': w = pos(a); v.dust(w.x, 0, w.z, { count: e[3] > 1 ? 9 : 5, color: '#FFFFFF' }); if (mine) { ctx.sfx('whoosh'); ctx.vibrate(20); if (e[3] > 1) v.shake(0.2); } break;
        case 'hop': if (mine) { ctx.tone(520, 0.07); ctx.tone(780, 0.09); } break;
        case 'pose': w = pos(a); v.dust(w.x, 0, w.z, { count: 4, color: '#FFFFFF' }); break;
        case 'choc': v.burst(e[4], 0.9, e[5], { color: ['#FFD23F', '#FFFFFF', '#FF8A3D'], count: e[6] > 1 ? 22 : 12, speed: 6 }); flash(a); flash(e[3]); if (e[6] > 1) v.popText(e[4], 2, e[5], BAM[e[0] % 4], '#FFD23F'); if (mine || e[3] === me) { v.shake(e[6] > 1 ? 0.55 : 0.3); ctx.tone(95, 0.14, 'square'); ctx.sfx('tap'); ctx.vibrate(e[6] > 1 ? 50 : 25); } else ctx.tone(130, 0.05, 'square'); break;
        case 'toc': if (mine) ctx.tone(210, 0.04, 'square'); break;
        case 'plouf':
          w = pos(a); feed((e[3] ? ctx.avatar(e[3], 24) + '<i class="ar"></i>' : '<i class="oh">Plouf</i>') + ctx.avatar(a, 24)); if (e[3]) { var b = pos(e[3]); v.popText(b.x, 2.3, b.z, '+1', '#2EE6A8'); if (e[3] === me) { ctx.sfx('ding'); ctx.vibrate([20, 30, 20]); } }
          if (mine) { S.hud.big('Plouf !', 1000, 'bad'); ctx.sfx('bad'); ctx.vibrate([70, 40, 110]); if (S.by[me] && (S.by[me][5] & 2048) && sn.t < C().SUDDEN_AT) S.hud.note('Ta bouée te ramène… une seule fois !', 1800); } S.cheer = 1; break;
        case 'spl': splash(e[2], e[3], true); ctx.sfx('whoosh'); ctx.tone(300, 0.1, 'sine'); ctx.tone(150, 0.2, 'sine'); break;
        case 'sauve': v.burst(e[3], 3, e[4], { color: ['#FF4B4B', '#FFFFFF'], count: 14 }); if (mine) { ctx.sfx('go'); S.hud.note('Repêché ! Plus de bouée maintenant', 1800); } break;
        case 'alerte': S.hud.note(ALERTE[a] || '', 1700); ctx.sfx('alert'); break;
        case 'orque': splash(e[2], e[3], true); v.shake(0.5); ctx.tone(70, 0.4, 'sawtooth'); break;
        case 'stal': v.burst(e[2], 0.4, e[3], { color: ['#BFE9FF', '#FFFFFF'], count: 14 }); ctx.tone(900, 0.06, 'triangle'); ctx.tone(620, 0.1, 'triangle'); v.shake(0.12); break;
        case 'patte': case 'morse': case 'roul': v.burst(e[3], 0.8, e[4], { color: ['#FFFFFF', '#FFD23F'], count: 16, speed: 7 }); flash(a); if (mine || !(S.popT > sn.T)) { S.popT = sn.T + 0.8; } else break; v.popText(e[3], 2, e[4], k === 'patte' ? 'Balayé' : k === 'morse' ? 'Morse !' : 'Roulé', '#FF8A3D'); if (mine) { v.shake(0.6); ctx.sfx('bad'); ctx.vibrate(60); } break;
        case 'vol': case 'aie': flash(a); if (mine) { ctx.sfx('bad'); ctx.vibrate(60); v.shake(0.5); } break;
        case 'pris': v.burst(e[4], 0.6, e[5], { color: ['#FFD23F', '#FFFFFF'], count: 12 }); if (mine) { ctx.sfx('ding'); ctx.vibrate(15); S.hud.note({ poisson: 'Poisson géant : deviens énorme', crampons: 'Crampons : tu ne glisses plus', boule: '3 boules de neige à lancer', igloo: 'Igloo : personne ne te bouge', morse: 'Morse allié : il fonce devant toi', piment: 'Piment : fusée sur le ventre', cri: 'Cri polaire : repousse tout le monde' }[e[3]], 1700); } break;
        case 'util': w = pos(a); if (e[3] === 'cri') { for (var i = 0; i < 3; i++) (function (n) { setTimeout(function () { if (S && S.view) shock(w.x, w.z, 2 + n * 1.3); }, n * 90); })(i); v.popText(w.x, 2.4, w.z, 'Couâ !', '#C9A6FF', { size: 1.3 }); v.shake(0.4); ctx.tone(380, 0.35, 'sawtooth'); ctx.tone(290, 0.4, 'sawtooth'); } else { v.burst(w.x, 1, w.z, { color: ['#FFD23F', '#FFFFFF', '#FF4F9A'], count: 14 }); ctx.tone(mine ? 660 : 440, 0.12); if (e[3] === 'morse') v.popText(w.x, 2.4, w.z, 'Zou !', '#FFD23F'); } if (mine) ctx.sfx('go'); break;
        case 'jet': if (mine) { ctx.sfx('play'); ctx.vibrate(12); } break;
        case 'paf': v.burst(e[4], 1, e[5], { color: ['#FFFFFF', '#DDF3FF'], count: 14, speed: 4 }); flash(a); if (mine) { ctx.sfx('tap'); ctx.vibrate(30); } else if (e[3] === me) ctx.sfx('ding'); break;
        case 'bombe': if (mine) { S.hud.note('Tu as le poisson-bombe ! Refile-le', 1700); ctx.sfx('alert'); ctx.vibrate([40, 40, 40]); } else S.hud.note(nm(a) + ' a le poisson-bombe !', 1500); break;
        case 'passe': w = pos(a); v.popText(w.x, 2.8, w.z, mine ? 'À toi !' : 'Tiens !', '#FF6B81'); if (mine) { ctx.sfx('alert'); ctx.vibrate(50); } else ctx.sfx('tap'); break;
        case 'boum': v.burst(e[3], 1, e[4], { color: ['#FF7A1A', '#FFD23F', '#35304F'], count: 44, speed: 11, size: 0.3 }); shock(e[3], e[4], 3.6); v.popText(e[3], 2.6, e[4], 'BOUM !', '#FF7A1A', { size: 1.6 }); v.shake(0.9); ctx.tone(60, 0.5, 'sawtooth'); ctx.sfx('error'); ctx.vibrate(90); break;
        case 'subite': S.hud.big('Débâcle !', 1300, 'bad'); S.hud.note('La glace fond de partout', 1800); ctx.sfx('alert'); break;
        case 'gel': if (mine) ctx.tone(1200, 0.05); break;
      }
    });
  }
  function shock(x, z, r) { var m = new S.T.Mesh(S.ringGeo, S.foamMat); m.position.set(x, 0.3, z); S.view.scene.add(m); S.rings.push({ m: m, t: 0.2, r: r * 0.5 }); }

  function unmount() {
    if (!S) return; S.el.classList.remove('pg-root', 'pg-many'); if (S.view) { S.vm.dispose(); [S.iceMat, S.crackMat, S.lineMat, S.inkMat].forEach(function (m) { m.dispose(); }); for (var k in S.itGeo) S.itGeo[k].dispose(); [S.orcaGeo, S.bearGeo, S.pawGeo, S.stalGeo, S.walrusGeo, S.bombGeo, S.buoyGeo, S.cramGeo, S.iglooGeo, S.flameGeo, S.arrowGeo, S.discGeo, S.ringGeo, S.glowGeo].forEach(function (g) { g.dispose(); }); for (k in S.G) S.G[k].dispose(); }
    S.h.dispose(); S.ctl.dispose(); S.hud.dispose(); if (S.x.parentNode) S.x.parentNode.removeChild(S.x); S = null;
  }
  global.PingouinsView = { mount: mount, render: render, unmount: unmount, _dbg: function () { return S; } };
})(typeof window !== 'undefined' ? window : globalThis);
