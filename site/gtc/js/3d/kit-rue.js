/* Grand Thune City 3D — « kit de rue » : de quoi bâtir une rue réaliste et habitée dans n'importe quelle région ou époque.
 * Matières, façades à vraies ouvertures (embrasures, cadres, jalousies), enseignes peintes et néons, mobilier, végétation côtière.
 * Rien n'est propre à une rue : le plan, les textes et les palettes viennent de l'appelant (voir costa-80.js). Tout est peint ou modelé ici.
 *   var K = GTC3D.kitRue(ctx, { palette: 'annees-80' }) → K.L (lots), K.pal, K.facade(…), K.palmier(…), K.mailler(…), K.maj(vue)
 * Économie : une matière = un lot fusionné ; les façades partagent un enduit teinté par sommet, une feuille de fenêtres et une feuille d'enseignes.
 */
GTC3D.palettes = {
  /* Couleurs passées par le soleil. Rien de plus clair que « craie » (au-delà, les façades brûlent en plein soleil). */
  'annees-80': {
    murs: { creme: '#CDBFA3', rose: '#BF8F84', menthe: '#8FB0A0', bleu: '#86A3B0', sel: '#C4A869', beton: '#9A9388', craie: '#D0C4AE', brique: '#A8765C', sauge: '#9DA68A' },
    accents: { corail: '#B5503C', sarcelle: '#1F6A6A', bordeaux: '#6A2430', nuit: '#2C3E50', ocre: '#B07A34' },
    neons: { rose: '#FF4F7E', turquoise: '#35D0C8', ambre: '#FFA63A', blanc: '#FFE9C8' },
    alu: '#A9A69C', bois: '#7A5638', fer: '#4E5450', rouille: '#7A4A30', toile: '#D8CDB4'
  }
};
GTC3D.kitRue = function (ctx, reglage) {
  'use strict';
  var THREE = ctx.THREE, PI = Math.PI, SOL = ctx.TROTTOIR, O = GTC3D.outils(ctx), C = O.C, Lot = O.Lot, pt = O.pt, mb = O.mb, mq = O.mq, alea = O.alea, pris = O.pris, borne = O.borne, mul = O.mul, BLANC = O.BLANC, toile = O.toile, texture = O.texture, bruit = O.bruit;
  var q = reglage || {}, pal = GTC3D.palettes[q.palette || 'annees-80'], petit = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), FIN = petit ? 1 : 2;
  var U = { nuit: { value: 0 }, hum: { value: 0 }, t: { value: 0 }, part: { value: 0 } }, K = { O: O, U: U, pal: pal, petit: petit }, L = K.L = {}, mats = K.mats = {}, recettes = {}, ech = {};
  function grande(w, h) { var k = petit ? 0.5 : 1, c = toile(w * k, h * k); c.getContext('2d').scale(k, k); return c; }
  var NO = K.norme = GTC3D.norme({ THREE: THREE, U: U, toile: toile, grande: grande, texture: texture, bruit: bruit, alea: alea, pris: pris, matiere: O.matiere, aniso: Math.min(4, O.aniso), sobre: ctx.q.niveau < 1, pas: ctx.ville.P * ctx.T, rue: 2 * ctx.T, fin: FIN });

  /* ====================================================================== matières */
  function lot(nom, recette, e) { recettes[nom] = recette; ech[nom] = e; return (L[nom] = new Lot(e)); }
  K.lot = lot;
  /* Enduit ou carrelage peint : la teinte vient du sommet et reste franche ; le soleil la passe par plaques, la peinture s'écaille près du sol et sous les coulures. */
  function matMur(t, cle, r) {
    return NO.greffe(new THREE.MeshStandardMaterial({ vertexColors: true, map: t.map, roughness: 1, metalness: 0 }), 'mur-' + cle, { uRel: { value: t.relief }, uForce: { value: r.force }, uFond: { value: new THREE.Color(r.dessous).convertSRGBToLinear() }, uEc: { value: r.ecaille } }, function (s) {
      s.fragmentShader = 'uniform float uForce, uEc; uniform vec3 uFond;\n' + s.fragmentShader;
      NO.rempl(s, 'map_fragment', '#include <map_fragment>\nvec4 rel = texture2D( uRel, vUv );');
      NO.rempl(s, 'color_fragment', 'vec2 qm = vec2( vM.x + vM.z, vM.y ); vec4 sa = texture2D( uSale, qm * 0.0037 + 0.13 ), sb = texture2D( uSale, qm * 0.0155 );\n'
        + 'float pied = exp( - max( vM.y - 1.6, 0.0 ) * 0.07 ), ec = smoothstep( 0.79, 0.83, sb.a * 0.62 + sa.r * 0.38 + pied * 0.1 ) * uEc; vec3 teinte = vColor * ( 0.93 + 0.2 * sa.a ), gris = vec3( dot( teinte, vec3( 0.3, 0.59, 0.11 ) ) ) * vec3( 1.1, 1.02, 0.9 );\n'
        + 'teinte = mix( teinte, gris * 1.06, 0.1 + 0.3 * smoothstep( 0.45, 0.8, sa.r ) ); diffuseColor.rgb = vieillir( diffuseColor.rgb * mix( teinte, uFond, ec ), 0.85 ); rel.b = min( 1.0, rel.b + ec * 0.3 );');
      NO.rempl(s, 'roughnessmap_fragment', 'float roughnessFactor = rel.b;'); NO.rempl(s, 'metalnessmap_fragment', 'float metalnessFactor = 0.0;'); NO.rempl(s, 'normal_fragment_maps', NO.PENTE);
    });
  }
  function plat(n, v) { var a = new Uint8Array(n * n); a.fill(v); return a; }
  function* texEnduit() { // crépi taloché : grain, passes de taloche, fissures fines
    var n = 512, r = alea(8101), c = toile(n, n), g = O.matiere(c, '#ded9cf', 0.16, 0.07, 4, r), H = new Float32Array(n * n), ru = new Uint8Array(n * n), a = bruit(n, 64, 2, r), b = bruit(n, 7, 4, r), k, i, j, d; yield;
    g.lineCap = 'round'; for (i = 0; i < 9; i++) { var x = r() * n, y = r() * n, an = r() * 6.3; g.strokeStyle = 'rgba(70,58,46,' + (0.22 + r() * 0.2) + ')'; g.lineWidth = 0.7 + r() * 0.5; g.beginPath(); g.moveTo(x, y); for (j = 0; j < 12; j++) { an += (r() - 0.5) * 1.1; x += Math.cos(an) * 11; y += Math.sin(an) * 11; g.lineTo(x, y); } g.stroke(); }
    d = NO.lire(c); for (k = 0; k < n * n; k++) { H[k] = a[k] * 0.55 + b[k] * 0.5 + d[k * 4 + 1] / 255 * 0.5; ru[k] = 205 + a[k] * 40; } yield;
    return { map: texture(c, true), relief: NO.relief(H, n, 150, ru, plat(n, 255)) };
  }
  function* texCarreau() { // carreaux de céramique 20 cm : nuances de cuisson, joints gris, quelques éclats
    var n = 512, m = 16, p = n / m, r = alea(8102), c = toile(n, n), g = c.getContext('2d'), H = new Float32Array(n * n), ru = new Uint8Array(n * n), x, y, k, i, j; g.fillStyle = '#8d8678'; g.fillRect(0, 0, n, n);
    for (y = 0; y < m; y++) for (x = 0; x < m; x++) { k = 206 + r() * 30 | 0; var casse = r() < 0.03; g.fillStyle = casse ? '#a99f8d' : 'rgb(' + (k + 4) + ',' + k + ',' + (k - 8) + ')'; g.fillRect(x * p + 1.2, y * p + 1.2, p - 2.4, p - 2.4); var pe = (r() - 0.5) * 0.12, pf = (r() - 0.5) * 0.12, z0 = 0.6 + r() * 0.05;
      for (j = 0; j < p; j++) for (i = 0; i < p; i++) { var e = Math.min(i, j, p - 1 - i, p - 1 - j), o = (y * p + j) * n + x * p + i; H[o] = e < 1.5 ? 0.3 : z0 + pe * i / p + pf * j / p - (e < 3 ? 0.05 : 0); ru[o] = e < 1.5 || casse ? 215 : 62 + (k & 15); } }
    yield; O.salir(c, 0.14, 0.04, r); return { map: texture(c, true), relief: NO.relief(H, n, 190, ru, plat(n, 255)) };
  }
  function* texSable() {
    var n = 512, r = alea(8103), c = toile(n, n), g = O.matiere(c, '#c0a67c', 0.2, 0.16, 5, r), i, a; for (i = 0; i < 900; i++) { g.fillStyle = r() < 0.6 ? 'rgba(90,70,48,.25)' : 'rgba(235,222,196,.3)'; g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r()); }
    for (i = 0; i < 70; i++) { a = r() * n; var b = r() * n, t = g.createRadialGradient(a, b, 1, a, b, 9); t.addColorStop(0, 'rgba(84,64,42,.3)'); t.addColorStop(0.6, 'rgba(84,64,42,.12)'); t.addColorStop(1, 'rgba(84,64,42,0)'); g.fillStyle = t; g.fillRect(a - 9, b - 9, 18, 18); } yield; return yield* NO.sol(c, 130, 240, 90);
  }
  lot('mur', function* () { return matMur(yield* texEnduit(), 'enduit', { force: 0.8, ecaille: 0.85, dessous: '#A79B88' }); }, 48);
  lot('carreau', function* () { return matMur(yield* texCarreau(), 'carreau', { force: 0.9, ecaille: 0, dessous: '#8d8678' }); }, 32);
  lot('route', function* () { return NO.matSol(yield* NO.bitume(), 'route', 1, 0.9, true); }, 128);
  lot('dalle', function* () { return NO.matSol(yield* NO.trottoir(), 'dalle', 0.85, 0.8, false); }, 64);
  lot('sable', function* () { return NO.matSol(yield* texSable(), 'dalle', 0.35, 0.9, false); }, 96);
  lot('uni', function () { var c = toile(128, 128); O.matiere(c, '#e2ded6', 0.2, 0.07, 4, alea(8104)); return NO.matSimple(texture(c, true), 'uni', 0.12); }, 48); // peinture, bois, béton moulé
  lot('metal', function () { return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55, envMapIntensity: 1.1 }); }, 48);
  lot('vitrine', function () { return NO.matVitrine(q.vitrines); });

  /* ---------- fenêtres : une feuille de 4 × 4 intérieurs (rideaux, stores, pièce, téléviseur allumé…). Alpha = ce qui éclaire la nuit. aG = tirage : la fenêtre s'allume quand il passe sous la part d'habitants éveillés. */
  function texBaies() {
    var c = grande(1024, 1024), g = c.getContext('2d'), r = alea(8105), i, k, x, y; g.fillStyle = '#17191b'; g.fillRect(0, 0, 1024, 1024);
    for (i = 0; i < 16; i++) {
      x = i % 4 * 256; y = (i >> 2) * 256; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); var t = g.createLinearGradient(0, 0, 0, 256), mur = pris(r, ['#8a7a5e', '#7c8274', '#927262', '#6f7a80']); t.addColorStop(0, mur); t.addColorStop(0.75, '#4c4338'); t.addColorStop(1, '#2a241f'); g.fillStyle = t; g.fillRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(24 + r() * 90, 70 + r() * 30, 50, 40); g.fillStyle = '#5a4630'; g.fillRect(120 + r() * 60, 150, 70, 106); // tableau, meuble
      if (i % 4 === 3) { t = g.createRadialGradient(80, 90, 4, 80, 90, 90); t.addColorStop(0, '#ffe2a0'); t.addColorStop(0.2, '#e0b070'); t.addColorStop(1, 'rgba(160,110,60,0)'); g.fillStyle = t; g.fillRect(0, 0, 256, 256); }
      if (i < 5) { var v = pris(r, ['206,190,158', '176,150,122', '150,164,158', '196,150,132']); for (k = 0; k < 256; k += 5) { if (k > 84 && k < 172 && i < 3) continue; g.fillStyle = 'rgba(' + v + ',' + (0.74 + 0.22 * Math.sin(k * 0.55)) + ')'; g.fillRect(k, 0, 5, 256); } g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 0, 256, 10); } // rideaux
      else if (i < 9) { var b = 90 + r() * 166; for (k = 0; k < b; k += 9) { g.fillStyle = pris(r, ['#b3a88e', '#a99e86', '#bcb197']); g.fillRect(0, k, 256, 7); g.fillStyle = 'rgba(20,16,12,.55)'; g.fillRect(0, k + 7, 256, 2); } } // stores à lames
      else if (i < 11) { g.fillStyle = 'rgba(204,190,164,.5)'; g.fillRect(0, 0, 256, 256); for (k = 0; k < 256; k += 3) { g.fillStyle = 'rgba(255,248,230,' + 0.1 * r() + ')'; g.fillRect(k, 0, 2, 256); } } // voilage
      g.restore();
    }
    return texture(c, true, false);
  }
  lot('baie', function () {
    return NO.greffe(new THREE.MeshStandardMaterial({ vertexColors: true, map: texBaies(), roughness: 0.09, metalness: 0, envMapIntensity: 1.25 }), 'baie', {}, function (s) {
      NO.rempl(s, 'map_fragment', '#include <map_fragment>\nvec3 piece = diffuseColor.rgb; vec4 sa = texture2D( uSale, vec2( vM.x + vM.z, vM.y ) * 0.03 ); diffuseColor.rgb = piece * 0.34 + 0.012 + 0.03 * sa.r;'); NO.rempl(s, 'color_fragment', '');
      NO.rempl(s, 'roughnessmap_fragment', 'float roughnessFactor = roughness + 0.12 * sa.a;');
      NO.rempl(s, 'emissivemap_fragment', 'float al = step( vG, uPart * 1.25 ) * uNuit; totalEmissiveRadiance += piece * piece * al * mix( vec3( 3.4, 2.1, 1.05 ), vec3( 3.0, 2.5, 1.8 ), fract( vG * 13.0 ) ) + piece * 0.05 * uNuit;');
      s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3( 0.11 );');
    });
  });

  /* ---------- feuille d'enseignes : l'appelant y dépose ses dessins, le kit les range et rend leur place */
  var AT = { l: 2048, h: 1024, x: 0, y: 0, r: 0, d: [] };
  K.deposer = function (w, h, peindre) { // une rangée à la fois : déposer les plus hautes d'abord
    if (AT.x + w > AT.l) { AT.x = 0; AT.y += AT.r + 2; AT.r = 0; } if (AT.y + h > AT.h) throw new Error('feuille d’enseignes pleine'); var o = { x: AT.x, y: AT.y, w: w, h: h, u0: (AT.x + 1) / AT.l, v0: 1 - (AT.y + h - 1) / AT.h, u1: (AT.x + w - 1) / AT.l, v1: 1 - (AT.y + 1) / AT.h }; AT.x += w + 2; AT.r = Math.max(AT.r, h); AT.d.push([o, peindre]); return o;
  };
  var texE = null; function feuille() { if (texE) return texE; var c = grande(AT.l, AT.h), g = c.getContext('2d'); AT.d.forEach(function (e) { g.save(); g.translate(e[0].x, e[0].y); g.beginPath(); g.rect(0, 0, e[0].w, e[0].h); g.clip(); e[1](g, e[0].w, e[0].h); g.restore(); }); return (texE = texture(c, true, false)); }
  /* aG : 0 = peinte (éclairée par la lumière du lieu), sinon caisson lumineux de cette force la nuit. */
  lot('ens', function () { return NO.greffe(new THREE.MeshLambertMaterial({ vertexColors: true, map: feuille() }), 'kit-ens', {}, function (s) { NO.rempl(s, 'emissivemap_fragment', 'totalEmissiveRadiance += diffuseColor.rgb * ( 0.02 + uNuit * vG );'); }); });
  /* Décalques : affiches, taches, marquages ; blanc sur transparent accepté. */
  lot('decal', function () { var m = new THREE.MeshLambertMaterial({ vertexColors: true, map: feuille(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); return m; });
  /* Tubes au néon dessinés sur fond noir et ajoutés à l'image : verre pâle le jour, lumière la nuit. aG > 0,5 : tube fatigué qui tremble. */
  lot('tube', function () {
    return NO.greffe(new THREE.MeshBasicMaterial({ vertexColors: true, map: feuille(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }), 'kit-tube', {}, function (s) {
      s.vertexShader = s.vertexShader.replace('vNw = normal;', 'vNw = vec3( 0.0, 1.0, 0.0 );');
      NO.rempl(s, 'color_fragment', 'vec3 des = diffuseColor.rgb; float br = vG > 0.5 ? 0.35 + 0.65 * step( 0.16, fract( sin( floor( uT * 11.0 ) + vG * 40.0 ) * 437.5 ) ) : 1.0; diffuseColor.rgb = mix( vColor * des.r * 0.1 + des.r * des.r * 0.05, ( vColor * ( des.g * 0.55 + des.r * 1.1 ) + des.r * des.r * 0.55 ) * br, uNuit );');
    });
  });
  lot('lampe', function () { return NO.greffe(new THREE.MeshBasicMaterial({ vertexColors: true }), 'kit-lampe', {}, function (s) { s.vertexShader = s.vertexShader.replace('vNw = normal;', 'vNw = vec3( 0.0, 1.0, 0.0 );'); NO.rempl(s, 'color_fragment', 'diffuseColor.rgb *= mix( vColor * 0.62, vColor * 1.9, uNuit );'); }); });
  lot('halo', function () { var c = toile(128, 128), g = c.getContext('2d'), l = g.createRadialGradient(64, 64, 0, 64, 64, 64), i; for (i = 0; i <= 10; i++) l.addColorStop(i / 10, 'rgba(255,255,255,' + Math.pow(1 - i / 10, 2.1).toFixed(3) + ')'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = l; g.fillRect(0, 0, 128, 128); return new THREE.MeshBasicMaterial({ map: texture(c, true, false), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); });

  /* ---------- feuillages et claustras : découpés par transparence */
  function decoupe(c, repete, dep) { var t = texture(c, true, repete); var m = new THREE.MeshLambertMaterial({ vertexColors: true, map: t, alphaTest: 0.32, alphaToCoverage: true, side: THREE.DoubleSide }); if (dep) m.userData.ombre = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.4, side: THREE.DoubleSide }); return m; }
  lot('feuille', function () { // moitié haute : une palme ; bas gauche : touffe ; bas droite : bougainvillée
    var c = toile(512, 512), g = c.getContext('2d'), r = alea(8106), i, k; g.lineCap = 'round';
    for (k = -1; k < 2; k += 2) for (i = 0; i < 74; i++) { var x = 14 + i * 6.4, l = 112 * Math.pow(Math.sin(PI * (0.08 + 0.9 * i / 74)), 0.62), v = 128 + r() * 62 | 0; g.strokeStyle = r() < 0.07 ? '#9a8450' : 'rgb(' + (v * 0.8 | 0) + ',' + v + ',' + (v * 0.4 | 0) + ')'; g.lineWidth = 4.4; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 16, 128 + k * l * 0.5, x + 34 + r() * 8, 128 + k * l * (0.92 + r() * 0.1)); g.stroke(); }
    g.strokeStyle = '#a3965c'; g.lineWidth = 5; g.beginPath(); g.moveTo(2, 128); g.lineTo(500, 128); g.stroke();
    function touffe(x0, fleurs) { for (i = 0; i < 620; i++) { var a = r() * 6.3, d = Math.pow(r(), 0.55) * 116, px = x0 + 128 + Math.cos(a) * d, py = 384 + Math.sin(a) * d * 0.94, v = 96 + r() * 90 | 0; g.fillStyle = fleurs && r() < 0.5 ? pris(r, ['#a83a68', '#b84a74', '#8c2c58']) : 'rgb(' + (v * 0.66 | 0) + ',' + v + ',' + (v * 0.42 | 0) + ')'; g.save(); g.translate(px, py); g.rotate(r() * 6.3); g.beginPath(); g.ellipse(0, 0, 8, 3.4, 0, 0, 7); g.fill(); g.restore(); } }
    touffe(0); touffe(256, true); return decoupe(c, false, true);
  });
  lot('claustra', function () { // parpaings ajourés : un cercle dans un carré
    var c = toile(128, 128), g = c.getContext('2d'); O.matiere(c, '#d6d0c2', 0.2, 0.08, 4, alea(8107)); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(64, 64, 40, 0, 7); g.fill(); [[0, 0], [128, 0], [0, 128], [128, 128]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 34, 0, 7); g.fill(); });
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(60,50,40,.6)'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 42, 0, 7); g.stroke(); g.lineWidth = 2; g.strokeRect(0, 0, 128, 128); return decoupe(c, true, true);
  }, 7);

  /* ====================================================================== façades
   * Un mur est percé de vraies ouvertures : chacune a son embrasure, son cadre en retrait, sa vitre, son appui. */
  /* mur : F cadre, de u0 à u1 et h0 à h1, percé de trous [{u0,h0,u1,h1}] */
  K.mur = function (F, u0, h0, u1, h1, trous, col, o) {
    o = o || {}; var l = L[o.lot || 'mur'], us = [u0, u1], hs = [h0, h1], i, j, e = l.ech, n = o.n || 0; function uniq(t) { return t.sort(function (a, b) { return a - b; }).filter(function (v, k, T) { return !k || v - T[k - 1] > 0.01; }); }
    trous.forEach(function (t) { [t.u0, t.u1].forEach(function (v) { if (v > u0 && v < u1) us.push(v); }); [t.h0, t.h1].forEach(function (v) { if (v > h0 && v < h1) hs.push(v); }); }); us = uniq(us); hs = uniq(hs);
    for (j = 0; j < hs.length - 1; j++) for (i = 0; i < us.length - 1; i++) { var a = (us[i] + us[i + 1]) / 2, b = (hs[j] + hs[j + 1]) / 2; if (trous.some(function (t) { return a > t.u0 && a < t.u1 && b > t.h0 && b < t.h1; })) continue; l.quad(pt(F, us[i], hs[j], n), pt(F, us[i + 1], hs[j], n), pt(F, us[i + 1], hs[j + 1], n), pt(F, us[i], hs[j + 1], n), us[i] / e, hs[j] / e, us[i + 1] / e, hs[j + 1] / e, col); }
  };
  /* Tableau d'une ouverture : les quatre faces en creux, plus sombres au fond (ombre de contact). */
  K.embrasure = function (F, t, p, col, lotNom) {
    var l = L[lotNom || 'mur'], e = l.ech, f = mul(col, 0.62), g = mul(col, 0.9);
    l.quad(pt(F, t.u0, t.h0, 0), pt(F, t.u0, t.h0, -p), pt(F, t.u0, t.h1, -p), pt(F, t.u0, t.h1, 0), 0, t.h0 / e, p / e, t.h1 / e, g); l.quad(pt(F, t.u1, t.h0, -p), pt(F, t.u1, t.h0, 0), pt(F, t.u1, t.h1, 0), pt(F, t.u1, t.h1, -p), 0, t.h0 / e, p / e, t.h1 / e, g);
    l.quad(pt(F, t.u0, t.h1, -p), pt(F, t.u1, t.h1, -p), pt(F, t.u1, t.h1, 0), pt(F, t.u0, t.h1, 0), t.u0 / e, 0, t.u1 / e, p / e, f); l.quad(pt(F, t.u0, t.h0, 0), pt(F, t.u1, t.h0, 0), pt(F, t.u1, t.h0, -p), pt(F, t.u0, t.h0, -p), t.u0 / e, 0, t.u1 / e, p / e, g);
  };
  var tirage = alea(8120);
  function vitre(F, u0, h0, u1, h1, n, no) { var i = no == null ? tirage() * 16 | 0 : no, a = i % 4 * 0.25 + 0.004, b = 1 - (i >> 2) * 0.25 - 0.246; L.baie.quad(pt(F, u0, h0, n), pt(F, u1, h0, n), pt(F, u1, h1, n), pt(F, u0, h1, n), a, b, a + 0.242, b + 0.242, BLANC, null, 0.04 + tirage() * 0.95); }
  /* Fenêtre. t : ouverture ; o : { style: 'jalousie' | 'coulissante' | 'guillotine', cadre, mur, appui, volet, clim } */
  K.fenetre = function (F, t, o) {
    var p = 3.4, w = t.u1 - t.u0, h = t.h1 - t.h0, c = C(o.cadre || pal.alu), U_ = L.uni, i, k, st = o.style || 'guillotine', m = (t.h0 + t.h1) / 2, u = (t.u0 + t.u1) / 2; K.embrasure(F, t, p, o.mur, o.lot); vitre(F, t.u0, t.h0, t.u1, t.h1, -p + 0.1, o.no);
    [[t.u0, t.h0, t.u1, t.h0 + 0.8], [t.u0, t.h1 - 0.8, t.u1, t.h1], [t.u0, t.h0, t.u0 + 0.8, t.h1], [t.u1 - 0.8, t.h0, t.u1, t.h1]].forEach(function (b) { mb(U_, F, b[0], b[1], b[2], b[3], -p, -p + 1.1, c, true); });
    if (st === 'jalousie') { mb(U_, F, u - 0.4, t.h0, u + 0.4, t.h1, -p, -p + 1.1, c, true); for (k = 0; k < 2; k++) for (i = 0; i < h / 2.3 - 1; i++) { var a = t.h0 + 1.2 + i * 2.3, u0 = k ? u + 0.6 : t.u0 + 1, u1 = k ? t.u1 - 1 : u - 0.6; L.baie.quad(pt(F, u0, a, -p + 1.7), pt(F, u1, a, -p + 1.7), pt(F, u1, a + 1.9, -p + 0.5), pt(F, u0, a + 1.9, -p + 0.5), 0.52, 0.3, 0.7, 0.33, BLANC, null, 2); } } // lames de verre inclinées
    else if (st === 'coulissante') mb(U_, F, u - 0.6, t.h0, u + 0.6, t.h1, -p, -p + 1.3, c, true);
    else { mb(U_, F, t.u0, m - 0.5, t.u1, m + 0.5, -p, -p + 1.4, c, true); if (w > 15) mb(U_, F, u - 0.35, t.h0, u + 0.35, t.h1, -p, -p + 1, c, true); }
    if (o.appui !== false) { mb(U_, F, t.u0 - 0.9, t.h0 - 1.2, t.u1 + 0.9, t.h0, -0.2, 1.3, mul(o.mur, 0.92), true); if (o.coulure !== false && K.dessins.coulure) O.image(L.decal, F, K.dessins.coulure, t.u0 - 0.5, t.h0 - 1.2 - 8 - tirage() * 7, t.u1 + 0.5, t.h0 - 1.2, 0.12, [0.5, 0.42, 0.34]); }
    if (o.volet) { c = C(o.volet); [[t.u0 - w * 0.36 - 0.4, t.u0 - 0.4], [t.u1 + 0.4, t.u1 + w * 0.36 + 0.4]].forEach(function (v) { mb(U_, F, v[0], t.h0, v[1], t.h1, 0.1, 0.9, c, true); for (i = 1; i < h / 1.7; i++) mb(U_, F, v[0] + 0.5, t.h0 + i * 1.7 - 0.9, v[1] - 0.5, t.h0 + i * 1.7 - 0.2, 0.9, 1.25, mul(c, 1.15), true); }); }
    if (o.clim) K.climatiseur(F, u, t.h0 + 0.2, -p + 0.6);
  };
  /* Climatiseur de fenêtre : caisson de tôle, grille, traînée de rouille. */
  K.climatiseur = function (F, u, h, n) {
    var c = C('#B4AC98'), i; mb(L.uni, F, u - 3.4, h, u + 3.4, h + 4.4, n, 4.2, c, true); mb(L.uni, F, u - 3, h + 0.4, u + 3, h + 4, 4.2, 4.35, C('#4c4a44'), true); for (i = 0; i < 6; i++) mb(L.uni, F, u - 3.1, h + 0.55 + i * 0.58, u + 3.1, h + 0.8 + i * 0.58, 4.3, 4.6, mul(c, 0.86), true); mb(L.metal, F, u - 3, h - 1.6, u - 2.6, h, 0, 3.6, C(pal.rouille), true); mb(L.metal, F, u + 2.6, h - 1.6, u + 3, h, 0, 3.6, C(pal.rouille), true);
    if (K.dessins.coulure) O.image(L.decal, F, K.dessins.coulure, u - 2.6, h - 19, u + 2.6, h - 1, 0.14, C(pal.rouille));
  };
  /* Vitrine : vraie pièce derrière la vitre, porte vitrée comprise. theme : voir norme.js ; o : { cadre, porte: rang du panneau, bas: hauteur du soubassement } */
  K.vitrine = function (F, t, theme, o) {
    var p = 3.6, w = t.u1 - t.u0, c = C(o.cadre || pal.alu), n = o.pans || Math.max(2, Math.round(w / 15)), i, u, b = t.h0 + (o.bas || 3), im = o.imposte || t.h1 - 6; K.embrasure(F, t, p, o.mur, o.lot);
    L.vitrine.quad(pt(F, t.u0, t.h0, -p + 0.1), pt(F, t.u1, t.h0, -p + 0.1), pt(F, t.u1, t.h1, -p + 0.1), pt(F, t.u0, t.h1, -p + 0.1), 0, 0, w, 25.4 * (t.h1 - t.h0) / 25.4, BLANC, null, NO.theme(theme) + Math.min(w, 250) / 256);
    for (i = 0; i <= n; i++) { u = t.u0 + (w - 0.9) * i / n; mb(L.uni, F, u, t.h0, u + 0.9, t.h1, -p, -p + 1.4, c, true); if (i < n && i !== o.porte) mb(L.uni, F, u + 0.9, t.h0, u + (w - 0.9) / n, b, -p, -p + 1.2, C(o.soubassement || '#6d6456'), true); }
    mb(L.uni, F, t.u0, t.h1 - 1, t.u1, t.h1, -p, -p + 1.4, c, true); mb(L.uni, F, t.u0, im, t.u1, im + 0.8, -p, -p + 1.3, c, true);
    if (o.porte != null) { u = t.u0 + (w - 0.9) * o.porte / n + 0.9; var v = u + (w - 0.9) / n - 0.9; mb(L.uni, F, u, t.h0, v, t.h0 + 2, -p, -p + 1.1, c, true); mb(L.metal, F, u + 0.8, t.h0 + 8.6, v - 0.8, t.h0 + 9.3, -p + 1, -p + 1.7, C('#B8B2A2'), true); mb(L.uni, F, u - 0.5, t.h0 - 1.2, v + 0.5, t.h0, -p, 1.6, C('#8f877a'), true); }
  };
  /* Porte pleine en retrait. */
  K.porte = function (F, t, col, mur, o) {
    o = o || {}; var p = 3, c = C(col), w = t.u1 - t.u0; K.embrasure(F, t, p, mur, o.lot); mb(L.uni, F, t.u0, t.h0, t.u1, t.h1, -p - 0.3, -p + 0.2, mul(c, 0.85)); mb(L.uni, F, t.u0 + 1.4, t.h0 + 1.6, t.u1 - 1.4, t.h0 + 8.6, -p + 0.2, -p + 0.6, c, true); mb(L.uni, F, t.u0 + 1.4, t.h0 + 10.4, t.u1 - 1.4, t.h1 - 1.6, -p + 0.2, -p + 0.6, c, true);
    mb(L.metal, F, t.u1 - 1.7, t.h0 + 9.1, t.u1 - 1, t.h0 + 9.8, -p + 0.4, -p + 1.4, C('#B09A5C'), true); if (o.numero) O.image(L.decal, F, o.numero, t.u0 + w / 2 - 1.6, t.h1 - 5.4, t.u0 + w / 2 + 1.6, t.h1 - 2.2, -p + 0.7, C('#d8c890'));
  };
  /* Auvent de toile rayée : pente, joues, lambrequin, bras. */
  K.auvent = function (F, u0, u1, h, prof, chute, c1, c2, l) {
    var n = Math.round((u1 - u0) / 4.2), i, w = (u1 - u0) / n, a = C(c1), b = C(c2); for (i = 0; i < n; i++) { var c = i % 2 ? b : a, x0 = u0 + i * w, x1 = x0 + w; L.uni.quad(pt(F, x0, h - chute, prof), pt(F, x1, h - chute, prof), pt(F, x1, h, 0.3), pt(F, x0, h, 0.3), 0, 0, 0.1, 0.4, mul(c, 0.94), c); L.uni.quad(pt(F, x1, h - chute, prof), pt(F, x0, h - chute, prof), pt(F, x0, h, 0.3), pt(F, x1, h, 0.3), 0, 0, 0.1, 0.4, mul(c, 0.42)); L.uni.quad(pt(F, x0, h - chute - (l || 2.6), prof + 0.05), pt(F, x1, h - chute - (l || 2.6), prof + 0.05), pt(F, x1, h - chute, prof + 0.05), pt(F, x0, h - chute, prof + 0.05), 0, 0, 0.1, 0.1, mul(c, 0.88)); }
    [u0, u1].forEach(function (u) { L.uni.trig(pt(F, u, h, 0.3), pt(F, u, h - chute, 0.3), pt(F, u, h - chute, prof), mul(a, 0.7)); L.uni.trig(pt(F, u, h, 0.3), pt(F, u, h - chute, prof), pt(F, u, h - chute, 0.3), mul(a, 0.7)); L.metal.barre(pt(F, u, h - chute - 0.2, prof), pt(F, u, h - chute - 3, 0), 0.22, C(pal.fer)); });
  };
  K.descente = function (F, u, h0, h1, col) { var c = C(col || '#8d867a'), i; mb(L.uni, F, u - 0.7, h0, u + 0.7, h1, 0.3, 1.7, c, true); for (i = h0 + 6; i < h1; i += 16) mb(L.metal, F, u - 1, i, u + 1, i + 0.6, 0, 1.9, C(pal.fer), true); };
  K.corniche = function (F, u0, u1, h, e, n, col) { mb(L.mur, F, u0, h, u1, h + e, 0, n, col, true); };
  K.lettrage = function (F, o, u0, h0, u1, n, g, col) { O.image(L.ens, F, o, u0, h0, u1, h0 + (u1 - u0) * o.h / o.w, n, col, g); };
  K.neon = function (F, o, u0, h0, u1, n, col, tremble, halo) { var h1 = h0 + (u1 - u0) * o.h / o.w, c = C(col), w = (u1 - u0) * 0.75, m = (u0 + u1) / 2, k = (h0 + h1) / 2; O.image(L.tube, F, o, u0, h0, u1, h1, n, c, tremble ? 0.7 + tremble * 0.2 : 0); if (halo !== 0) K.haloMur(F, m, k, 0.4, w, (h1 - h0) * 1.3 + 5, mul(c, 0.34 * (halo || 1))); };
  /* Toiture terrasse : dalle, acrotère, édicules. */
  K.toit = function (x0, z0, x1, z1, h, col, acro) { var c = C(col), a = acro == null ? 5 : acro, e = 2.4; O.plan(L.uni, x0, z0, x1, z1, h, C('#8a8274')); if (a) { L.mur.boite(x0, h, z0, x1, h + a, z0 + e, c, 62); L.mur.boite(x0, h, z1 - e, x1, h + a, z1, c, 62); L.mur.boite(x0, h, z0 + e, x0 + e, h + a, z1 - e, c, 62); L.mur.boite(x1 - e, h, z0 + e, x1, h + a, z1 - e, c, 62); } };
  K.antenne = function (x, z, h) { var c = C('#8f8d86'), i; L.metal.barre([x, h, z], [x, h + 17, z], 0.22, c); L.metal.barre([x - 5, h + 16, z], [x + 6, h + 16, z], 0.16, c); for (i = 0; i < 7; i++) L.metal.barre([x - 4.6 + i * 1.7, h + 16, z - 3.6 + i * 0.3], [x - 4.6 + i * 1.7, h + 16, z + 3.6 - i * 0.3], 0.1, c); };
  K.citerne = function (x, z, h) { var c = C('#A09684'), i; for (i = 0; i < 4; i++) L.uni.boite(x + (i & 1 ? 5 : -6), h, z + (i & 2 ? 5 : -6), x + (i & 1 ? 6 : -5), h + 9, z + (i & 2 ? 6 : -5), C(pal.fer)); L.uni.cyl(x, z, 8.5, 8.5, h + 9, h + 22, 14, c, 0); L.uni.cyl(x, z, 9, 0.6, h + 22, h + 26, 14, mul(c, 0.8), 0); };

  /* ====================================================================== lumière simulée */
  K.halo = function (x, z, h, w, d, col) { L.halo.quad([x - w, h, z + d], [x + w, h, z + d], [x + w, h, z - d], [x - w, h, z - d], 0, 0, 1, 1, col); };
  K.haloMur = function (F, u, h, n, w, k, col) { var a = Math.max(-w, q.bordHalo ? q.bordHalo.u0 - u : -w), b = w, c = Math.max(-k, SOL - h); L.halo.quad(pt(F, u + a, h + c, n), pt(F, u + b, h + c, n), pt(F, u + b, h + k, n), pt(F, u + a, h + k, n), (a + w) / 2 / w, (c + k) / 2 / k, 1, 1, col); };

  /* ====================================================================== mobilier urbain */
  K.lampadaire = function (x, z, dx, dz, t) { // mât de béton, crosse et tête « cobra », lumière sodium
    var b = C('#A49C8C'), h = 78, k = 21, a = [x + dx * k, h + 5, z + dz * k], or = C('#FFB765'); L.uni.cyl(x, z, 1.9, 1.7, SOL, SOL + 5, 8, mul(b, 0.8), 1); L.uni.cyl(x, z, 1.25, 0.75, SOL + 5, h, 8, b, 0); L.metal.barre([x, h - 1, z], [x + dx * k * 0.5, h + 4.4, z + dz * k * 0.5], 0.42, C('#8f8d86')); L.metal.barre([x + dx * k * 0.5, h + 4.4, z + dz * k * 0.5], a, 0.42, C('#8f8d86'));
    L.metal.boite(a[0] - 1.6 - Math.abs(dx) * 2.4, a[1] - 1, a[2] - 1.6 - Math.abs(dz) * 2.4, a[0] + 1.6 + Math.abs(dx) * 2.4, a[1] + 0.8, a[2] + 1.6 + Math.abs(dz) * 2.4, C('#8b897f'), 63); L.lampe.boite(a[0] - 1.2 - Math.abs(dx) * 1.6, a[1] - 1.7, a[2] - 1.2 - Math.abs(dz) * 1.6, a[0] + 1.2 + Math.abs(dx) * 1.6, a[1] - 1, a[2] + 1.2 + Math.abs(dz) * 1.6, or, 61);
    K.halo(a[0], a[2], t == null ? 0.25 : t, 74, 74, mul(or, 0.5)); K.halo(x + (dx < 0 ? 6 : -6) * Math.abs(dx), z, SOL + 0.2, 25, 62, mul(or, 0.4)); L.halo.quad([a[0], a[1] - 9, a[2] + 8], [a[0], a[1] - 9, a[2] - 8], [a[0], a[1] + 7, a[2] - 8], [a[0], a[1] + 7, a[2] + 8], 0, 0, 1, 1, mul(or, 0.7)); L.halo.quad([a[0] - 8, a[1] - 9, a[2]], [a[0] + 8, a[1] - 9, a[2]], [a[0] + 8, a[1] + 7, a[2]], [a[0] - 8, a[1] + 7, a[2]], 0, 0, 1, 1, mul(or, 0.7));
  };
  K.poteau = function (x, z, h, tr) { // poteau électrique de bois, traverses, isolateurs, transformateur
    var b = C('#6E5A46'), i; L.uni.cyl(x, z, 1.35, 0.95, SOL, h, 8, b, 1); [h - 5, h - 13].forEach(function (y, k) { L.uni.boite(x - 0.6, y, z - 9 + k * 2, x + 0.6, y + 1.3, z + 9 - k * 2, mul(b, 0.85), 63); for (i = -1; i < 2; i += 2) { L.uni.cyl(x, z + i * (8 - k * 2), 0.45, 0.35, y + 1.3, y + 2.7, 6, C('#7d8f8a'), 1); L.uni.cyl(x, z + i * 3.6, 0.45, 0.35, y + 1.3, y + 2.7, 6, C('#7d8f8a'), 1); } });
    if (tr) { L.uni.cyl(x + 3.4, z, 2.5, 2.5, h - 26, h - 16, 10, C('#8c8f88'), 3); L.metal.barre([x, h - 18, z], [x + 3, h - 18, z], 0.4, C(pal.fer)); }
  };
  K.cable = function (a, b, fleche, r, col) { var n = 9, i, p = a; for (i = 1; i <= n; i++) { var t = i / n, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * fleche * t * (1 - t), a[2] + (b[2] - a[2]) * t]; L.uni.barre(p, c, r || 0.16, col || C('#2a2826')); p = c; } };
  K.cabine = function (x, z, rot) { // cabine téléphonique : auvent de plexiglas fumé sur pied, combiné et cordon
    var F = O.cadre(rot, x - 5, z - 5, x + 5, z + 5), a = C('#9a978d'), b = C(pal.accents.sarcelle); mb(L.metal, F, 4.2, SOL, 5.8, 14, -5.4, -4, a, true); mb(L.uni, F, 0.4, 14, 9.6, 27.5, -6.2, -5.6, b, true); mb(L.uni, F, 0.2, 13.6, 0.8, 27.6, -6.2, 0.4, b, true); mb(L.uni, F, 9.2, 13.6, 9.8, 27.6, -6.2, 0.4, b, true); mb(L.uni, F, 0, 27.4, 10, 30.2, -6.2, 0.7, C('#D0C4AE'), true);
    if (K.dessins.telephone) O.image(L.ens, F, K.dessins.telephone, 0.3, 27.6, 9.7, 30, 0.76, BLANC, 0.9); mb(L.metal, F, 2.6, 16, 7.4, 25, -5.6, -3.8, C('#6f6d67'), true); mb(L.uni, F, 5, 17.6, 6.8, 21.6, -3.8, -3.6, C('#c8c2b2'), true); mb(L.uni, F, 3, 17.4, 4, 23.6, -3.8, -2.6, C('#1c1b1a'), true); mb(L.uni, F, 2.8, 17, 4.2, 18.6, -3.8, -2.2, C('#1c1b1a'), true); mb(L.uni, F, 2.8, 22.6, 4.2, 24.2, -3.8, -2.2, C('#1c1b1a'), true); K.cable(pt(F, 3.5, 17, -3), pt(F, 6, 16.4, -3.4), 3, 0.12); mb(L.uni, F, 1, 14, 9, 14.8, -5.6, -1.4, C('#6b6558'), true);
    K.halo(x, z, SOL + 0.22, 16, 16, [0.16, 0.2, 0.18]);
  };
  K.journaux = function (x, z, rot, col, o) { var F = O.cadre(rot, x - 2.6, z - 2.3, x + 2.6, z + 2.3), c = C(col); mb(L.metal, F, 0.5, SOL, 1.1, 6, -4, -3.4, C(pal.fer), true); mb(L.metal, F, 4.1, SOL, 4.7, 6, -4, -3.4, C(pal.fer), true); mb(L.metal, F, 0.5, SOL, 1.1, 6, -1, -0.4, C(pal.fer), true); mb(L.metal, F, 4.1, SOL, 4.7, 6, -1, -0.4, C(pal.fer), true); mb(L.uni, F, 0, 5.6, 5.2, 14.4, -4.6, 0, c, true); if (o) O.image(L.ens, F, o, 0.6, 8.2, 4.6, 13.6, 0.08, BLANC, 0.05); mb(L.metal, F, 1, 7, 4.2, 7.6, 0, 0.4, C('#b5b0a2'), true); };
  K.poubelle = function (x, z, col) { var c = C(col || '#5F6A58'), i; L.uni.cyl(x, z, 2.7, 3, SOL, SOL + 9, 12, c, 0); for (i = 0; i < 12; i++) { var a = i / 12 * 6.283; L.uni.barre([x + Math.cos(a) * 2.95, SOL + 0.6, z + Math.sin(a) * 2.95], [x + Math.cos(a) * 3.2, SOL + 8.6, z + Math.sin(a) * 3.2], 0.24, mul(c, 1.25)); } L.uni.cyl(x, z, 3.3, 3.3, SOL + 8.8, SOL + 9.8, 12, mul(c, 0.8), 0); L.uni.disque(x, z, 2.9, SOL + 8.4, 12, C('#1c1b19')); };
  K.banc = function (x, z, lon, axe, regard) { // lattes de bois sur pieds de béton ; axe 'z' : le long de la rue ; regard : sens de l'assise
    var b = C('#8A6A48'), i, s; for (i = 0; i < 4; i++) L.uni.boite(x - 2.4 * regard + i * 1.35 * regard - 0.5, 6.1, z - lon / 2, x - 2.4 * regard + i * 1.35 * regard + 0.5, 6.7, z + lon / 2, mul(b, 0.9 + 0.1 * (i % 2)), 63); for (i = 0; i < 3; i++) L.uni.boite(x - (3.1 + i * 0.3) * regard - 0.3, 7.8 + i * 1.8, z - lon / 2, x - (3.1 + i * 0.3) * regard + 0.3, 9.1 + i * 1.8, z + lon / 2, b, 63);
    for (s = -1; s < 2; s += 2) { L.uni.boite(x - 2.6, SOL, z + s * lon * 0.38 - 0.9, x + 2.6, 6.1, z + s * lon * 0.38 + 0.9, C('#A59D8E')); L.uni.barre([x - 2.7 * regard, 5.4, z + s * lon * 0.38], [x - 3.9 * regard, 13, z + s * lon * 0.38], 0.4, C(pal.fer)); }
  };
  K.bouche = function (x, z, col) { var c = C(col || '#B08A34'); L.uni.cyl(x, z, 1.5, 1.5, SOL, SOL + 0.7, 10, c, 1); L.uni.cyl(x, z, 1.05, 1, SOL + 0.7, SOL + 5.4, 10, c, 0); L.uni.cyl(x, z, 1.35, 1.3, SOL + 4.6, SOL + 5.4, 10, c, 1); L.uni.cyl(x, z, 1.1, 0.4, SOL + 5.4, SOL + 7, 10, c, 1); L.uni.boite(x - 0.5, SOL + 3, z - 1.9, x + 0.5, SOL + 4.1, z + 1.9, mul(c, 0.8), 63); };
  K.parcmetre = function (x, z) { var c = C('#82827c'); L.metal.cyl(x, z, 0.4, 0.4, SOL, SOL + 9.6, 6, c, 0); L.metal.boite(x - 0.8, SOL + 9.6, z - 1.1, x + 0.8, SOL + 12.4, z + 1.1, c, 63); L.metal.cyl(x, z, 1.1, 0.7, SOL + 12.4, SOL + 13.5, 8, c, 1); L.uni.boite(x - 0.9, SOL + 11, z - 0.8, x + 0.9, SOL + 12.3, z + 0.8, C('#c9c2ae')); };
  K.boiteLettres = function (x, z, col) { var c = C(col), i, n = 6; L.uni.boite(x - 2.2, SOL + 1.4, z - 2.4, x + 2.2, SOL + 9.6, z + 2.4, c); for (i = 0; i < n; i++) { var a = i / n * PI, b = (i + 1) / n * PI; L.uni.quad([x - 2.2, SOL + 9.6 + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4], [x + 2.2, SOL + 9.6 + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4], [x + 2.2, SOL + 9.6 + Math.sin(b) * 2.4, z + Math.cos(b) * 2.4], [x - 2.2, SOL + 9.6 + Math.sin(b) * 2.4, z + Math.cos(b) * 2.4], 0, 0, 0.1, 0.1, mul(c, 1.1)); L.uni.trig([x - 2.2, SOL + 9.6, z], [x - 2.2, SOL + 9.6 + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4], [x - 2.2, SOL + 9.6 + Math.sin(b) * 2.4, z + Math.cos(b) * 2.4], c); L.uni.trig([x + 2.2, SOL + 9.6, z], [x + 2.2, SOL + 9.6 + Math.sin(b) * 2.4, z + Math.cos(b) * 2.4], [x + 2.2, SOL + 9.6 + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4], c); } [[-1.8, -2], [1.4, -2], [-1.8, 1.6], [1.4, 1.6]].forEach(function (p) { L.uni.boite(x + p[0], SOL, z + p[1], x + p[0] + 0.4, SOL + 1.4, z + p[1] + 0.4, C(pal.fer)); }); };
  K.abribus = function (x, z, lon) { var c = C('#8E8B80'), i; for (i = -1; i < 2; i += 2) { L.metal.boite(x - 5.5, SOL, z + i * lon / 2 - 0.5, x - 4.5, 27, z + i * lon / 2 + 0.5, c); L.metal.boite(x + 4.5, SOL, z + i * lon / 2 - 0.5, x + 5.5, 26, z + i * lon / 2 + 0.5, c); } L.uni.boite(x - 7, 26.4, z - lon / 2 - 2, x + 8, 28.2, z + lon / 2 + 2, C('#B9AE98'), 63); L.uni.boite(x + 8, 26, z - lon / 2 - 2, x + 8.5, 29, z + lon / 2 + 2, C(pal.accents.corail), 63); for (i = 0; i < 3; i++) L.uni.boite(x - 4 + i * 1.5, 6, z - lon * 0.4, x - 2.8 + i * 1.5, 6.7, z + lon * 0.4, C('#8A6A48'), 63); L.uni.boite(x - 3.6, SOL, z - lon * 0.36, x - 0.8, 6, z - lon * 0.36 + 1.2, C('#A59D8E')); L.uni.boite(x - 3.6, SOL, z + lon * 0.36 - 1.2, x - 0.8, 6, z + lon * 0.36, C('#A59D8E')); };
  K.panneau = function (x, z, h, rot, o, w) { var F = O.cadre(rot, x - w / 2, z - 0.4, x + w / 2, z + 0.4); if (rot & 1) F = O.cadre(rot, x - 0.4, z - w / 2, x + 0.4, z + w / 2); L.metal.cyl(x, z, 0.36, 0.36, SOL, h + w * o.h / o.w, 6, C('#8f8d86'), 1); O.image(L.ens, F, o, 0, h, w, h + w * o.h / o.w, 0.12, BLANC, 0.04); mb(L.metal, F, 0, h, w, h + w * o.h / o.w, -0.35, 0.02, C('#97948a'), true); };

  /* ====================================================================== végétation */
  K.palmier = function (x, z, h, graine, o) { // stipe annelé et courbe, palmes retombantes, palmes sèches sous la couronne
    o = o || {}; var r = alea(graine), a = r() * 6.283, d = (o.penche == null ? 0.09 : o.penche) * h, n = 9, i, k, px = [], b = C('#8B7961'); for (i = 0; i <= n; i++) { var t = i / n; px.push([x + Math.cos(a) * d * t * t, (o.sol == null ? SOL : o.sol) + (h - 1) * t, z + Math.sin(a) * d * t * t, (1.7 - 0.75 * t + (i === 0 ? 0.9 : 0)) * (o.gros || 1)]); }
    for (i = 0; i < n; i++) { var A = px[i], B = px[i + 1], m = 9, j; for (j = 0; j < m; j++) { var c0 = j / m * 6.283, c1 = (j + 1) / m * 6.283, ton = mul(b, i % 2 ? 0.92 : 1.04), r0 = A[3] * (i ? 0.97 : 1), r1 = B[3] * 1.02; var I = L.uni.s(A[0] + Math.cos(c1) * r0, A[1], A[2] + Math.sin(c1) * r0, Math.cos(c1), 0, Math.sin(c1), 0, i * 0.3, ton); L.uni.s(A[0] + Math.cos(c0) * r0, A[1], A[2] + Math.sin(c0) * r0, Math.cos(c0), 0, Math.sin(c0), 0.1, i * 0.3, ton); L.uni.s(B[0] + Math.cos(c0) * r1, B[1], B[2] + Math.sin(c0) * r1, Math.cos(c0), 0, Math.sin(c0), 0.1, i * 0.3 + 0.3, ton); L.uni.s(B[0] + Math.cos(c1) * r1, B[1], B[2] + Math.sin(c1) * r1, Math.cos(c1), 0, Math.sin(c1), 0, i * 0.3 + 0.3, ton); L.uni.tri(I, I + 1, I + 2); L.uni.tri(I, I + 2, I + 3); } }
    var T = px[n], np = o.palmes || 24, lg = (o.long || 25) * (0.94 + r() * 0.12); L.uni.boule(T[0], T[1], T[2], 2, 2.6, 2, 8, 5, C('#7d6a44'));
    for (k = 0; k < np; k++) {
      var seche = k >= np - 4, az = k * 2.399 + r() * 0.3, el = seche ? -0.75 - r() * 0.3 : 1.05 - k / np * 1.25 + (r() - 0.5) * 0.16, l = lg * (seche ? 0.72 : 0.86 + r() * 0.2), S = 5, P = [T[0], T[1] + 1, T[2]], ca = Math.cos(az), sa = Math.sin(az), wi = 3.7 * (o.gros || 1), tr = (r() - 0.5) * 0.5, col = seche ? [0.62, 0.44, 0.24] : mul([1, 0.98, 0.7], 0.8 + r() * 0.34);
      for (i = 0; i < S; i++) {
        var e1 = el - i * 0.36 - 0.08, P2 = [P[0] + ca * Math.cos(e1) * l / S, P[1] + Math.sin(e1) * l / S, P[2] + sa * Math.cos(e1) * l / S], u0 = i / S, u1 = (i + 1) / S, tb = -wi * 0.42; [1, -1].forEach(function (s) { // deux moitiés en V renversé
          var nx = -sa * s, nz = ca * s, q0 = [P[0] + nx * wi, P[1] + tb + tr * s, P[2] + nz * wi], q1 = [P2[0] + nx * wi, P2[1] + tb + tr * s, P2[2] + nz * wi], v = s > 0 ? 1 : 0.5, I2, c2 = mul(col, 0.72 + 0.28 * u0), up = 0.8;
          I2 = L.feuille.s(P[0], P[1], P[2], nx * 0.3, up, nz * 0.3, u0 * 0.98 + 0.01, 0.75, c2); L.feuille.s(P2[0], P2[1], P2[2], nx * 0.3, up, nz * 0.3, u1 * 0.98 + 0.01, 0.75, c2); L.feuille.s(q1[0], q1[1], q1[2], nx * 0.5, up, nz * 0.5, u1 * 0.98 + 0.01, v === 1 ? 0.99 : 0.51, c2); L.feuille.s(q0[0], q0[1], q0[2], nx * 0.5, up, nz * 0.5, u0 * 0.98 + 0.01, v === 1 ? 0.99 : 0.51, c2); L.feuille.tri(I2, I2 + 1, I2 + 2); L.feuille.tri(I2, I2 + 2, I2 + 3);
        }); P = P2;
      }
    }
  };
  K.touffe = function (x, h, z, w, ht, fleurs, r) { var a = r() * 3, k, u = fleurs ? 0.5 : 0; for (k = 0; k < 3; k++) { var c = Math.cos(a + k * 1.05) * w, s = Math.sin(a + k * 1.05) * w, g = 0.75 + r() * 0.35, b = [g * 0.6, g * 0.6, g * 0.6], t = [g, g, g], I = L.feuille.s(x - c, h, z - s, 0, 1, 0, u, 0, b); L.feuille.s(x + c, h, z + s, 0, 1, 0, u + 0.5, 0, b); L.feuille.s(x + c, h + ht, z + s, 0, 1, 0, u + 0.5, 0.5, t); L.feuille.s(x - c, h + ht, z - s, 0, 1, 0, u, 0.5, t); L.feuille.tri(I, I + 1, I + 2); L.feuille.tri(I, I + 2, I + 3); } };
  K.dessins = {}; // images communes déposées par l'appelant : coulure, telephone…

  /* ====================================================================== mise en scène */
  /* Peint les matières puis fusionne les lots. zone : nom ; portee : distance où disparaissent les petits détails (0 = toujours là). */
  var groupe = K.groupe = new THREE.Group(), fins = [], halos = []; groupe.name = 'kit-rue'; ctx.scene.add(groupe);
  var ORDRE = { route: 3, dalle: 3, sable: 3, decal: 4, tube: 5, halo: 6 }, SANS_OMBRE = { route: 1, dalle: 1, sable: 1, decal: 1, tube: 1, halo: 1, lampe: 1, ens: 1, baie: 1, vitrine: 1 };
  K.mailler = function* (zone, portee) {
    for (var nom in L) {
      var l = L[nom]; if (!l.i.length) continue; if (!mats[nom]) { var m = recettes[nom](); if (m && typeof m.next === 'function') m = yield* m; mats[nom] = m; yield; }
      var mat = mats[nom], uv = !!mat.map || nom === 'baie', aG = mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile, tri = [[], []], k; for (k = 0; k < l.i.length; k += 3) tri[portee && l.f[l.i[k]] && nom !== 'mur' ? 1 : 0].push(l.i[k], l.i[k + 1], l.i[k + 2]);
      [0, 1].forEach(function (f) {
        var I = tri[f]; if (!I.length) return; var v = new Map(), G = new THREE.BufferGeometry(), ix = [], ids = []; I.forEach(function (i) { var o = v.get(i); if (o === undefined) { o = ids.length; v.set(i, o); ids.push(i); } ix.push(o); });
        function att(n, src, t) { var A = new Float32Array(ids.length * t), a, b; for (a = 0; a < ids.length; a++) for (b = 0; b < t; b++) A[a * t + b] = src[ids[a] * t + b]; G.setAttribute(n, new THREE.BufferAttribute(A, t)); }
        att('position', l.p, 3); if (!mat.isMeshBasicMaterial) att('normal', l.n, 3); att('color', l.c, 3); if (uv) att('uv', l.u, 2); if (aG) att('aG', l.g, 1); G.setIndex(ids.length > 65535 ? new THREE.BufferAttribute(new Uint32Array(ix), 1) : new THREE.BufferAttribute(new Uint16Array(ix), 1)); G.computeBoundingBox(); G.computeBoundingSphere();
        var o = new THREE.Mesh(G, mat); o.name = 'kit-' + zone + '-' + nom + (f ? '-fin' : ''); o.matrixAutoUpdate = false; o.renderOrder = ORDRE[nom] || 0; o.receiveShadow = nom !== 'halo' && nom !== 'tube' && nom !== 'lampe'; o.castShadow = !SANS_OMBRE[nom] && !(f && nom !== 'feuille'); if (mat.userData.ombre) o.customDepthMaterial = mat.userData.ombre; groupe.add(o); if (f) fins.push({ m: o, b: G.boundingBox, r: portee }); if (nom === 'halo') halos.push(o);
      }); l.vider(); yield;
    }
  };
  var PORTEE = [0.45, 1, 1.7], nuitVue = null;
  K.maj = function (v) {
    var n = ctx.nuit == null ? 0 : ctx.nuit, h = v.st ? (v.st.clock / 60) % 24 : 21, c = ctx.camera.position, i, o, k; U.nuit.value = n; U.hum.value = ctx.humide || 0; U.t.value = v.st ? v.t % 3600 : 0; U.part.value = n * (h > 17 ? 0.5 : h < 1.5 ? 0.36 : h < 5 ? 0.18 : 0.26);
    if (n > 0.03 !== nuitVue) { nuitVue = n > 0.03; halos.forEach(function (m) { m.visible = nuitVue; }); } if (mats.halo) mats.halo.opacity = n * 0.85;
    for (i = 0; i < fins.length; i++) { o = fins[i]; var dx = Math.max(o.b.min.x - c.x, 0, c.x - o.b.max.x), dz = Math.max(o.b.min.z - c.z, 0, c.z - o.b.max.z); o.m.visible = Math.sqrt(dx * dx + dz * dz) < o.r * PORTEE[ctx.q.niveau]; }
    if (ctx.env && !ctx.scene.environment) for (k in mats) if (mats[k].isMeshStandardMaterial && mats[k].envMap !== ctx.env) { mats[k].envMap = ctx.env; mats[k].needsUpdate = true; }
  };
  K.qualite = function () { NO.qualite(ctx.q.niveau); };
  K.repos = function () { NO.repos(); };
  return K;
};
