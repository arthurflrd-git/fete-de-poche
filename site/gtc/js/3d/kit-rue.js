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
  /* Feuilles peintes une à une. Le vide autour prend la couleur moyenne de sa case : ni liseré noir ni feuillage qui s'assombrit au loin. */
  function feuillage(c, cases) {
    var w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4), k = w / 1024;
    cases.forEach(function (q) {
      var x0 = q[0] * k, y0 = q[1] * k, x1 = x0 + q[2] * k, y1 = y0 + q[3] * k, m = [0, 0, 0, 0], x, y, i, j, a; for (y = y0; y < y1; y += 2) for (x = x0; x < x1; x += 2) { i = (y * w + x) * 4; if (s[i + 3] > 200) { m[0] += s[i]; m[1] += s[i + 1]; m[2] += s[i + 2]; m[3]++; } }
      a = m[3] || 1; for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { i = (y * w + x) * 4; j = ((h - 1 - y) * w + x) * 4; var p = s[i + 3] > 60; d[j] = p ? s[i] : m[0] / a; d[j + 1] = p ? s[i + 1] : m[1] / a; d[j + 2] = p ? s[i + 2] : m[2] / a; d[j + 3] = s[i + 3]; }
    });
    var t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.encoding = THREE.sRGBEncoding; t.anisotropy = Math.min(4, O.aniso); t.needsUpdate = true; t.jetable = true; return t;
  }
  /* Cases de la feuille (toile de 1024) : deux palmes couchées, puis arbuste, fleurs, éventail, grandes feuilles, herbe, éventail sec, raisinier, fougère. */
  var CASES = K.cases = { palme: [0, 0, 1024, 256], palmeB: [0, 256, 1024, 256], arbuste: [0, 512, 256, 256], fleurs: [256, 512, 256, 256], eventail: [512, 512, 256, 256], grandes: [768, 512, 256, 256], herbe: [0, 768, 256, 256], eventailSec: [256, 768, 256, 256], raisinier: [512, 768, 256, 256], fougere: [768, 768, 256, 256] };
  function uvCase(n) { var q = CASES[n], m = 2; return { u0: (q[0] + m) / 1024, v0: 1 - (q[1] + q[3] - m) / 1024, u1: (q[0] + q[2] - m) / 1024, v1: 1 - (q[1] + m) / 1024 }; }
  lot('feuille', function () {
    var c = grande(1024, 1024), g = c.getContext('2d'), r = alea(8106), i, k; g.lineCap = 'round';
    function vert(v, j) { return 'rgb(' + (v * (0.8 + j) | 0) + ',' + (v | 0) + ',' + (v * (0.43 - j * 0.4) | 0) + ')'; }
    /* lame effilée, arquée, avec sa nervure */
    function lame(x, y, a, l, w, arc, col, ner) {
      var ca = Math.cos(a), sa = Math.sin(a), mx = x + ca * l * 0.5 - sa * arc * 0.6, my = y + sa * l * 0.5 + ca * arc * 0.6, ex = x + ca * l - sa * arc * 1.5, ey = y + sa * l + ca * arc * 1.5, nx = -sa * w, ny = ca * w;
      g.fillStyle = col; g.beginPath(); g.moveTo(x - nx * 0.4, y - ny * 0.4); g.quadraticCurveTo(mx - nx * 1.3, my - ny * 1.3, ex, ey); g.quadraticCurveTo(mx + nx * 1.3, my + ny * 1.3, x + nx * 0.4, y + ny * 0.4); g.fill(); if (ner) { g.strokeStyle = ner; g.lineWidth = Math.max(0.7, w * 0.16); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); g.stroke(); }
    }
    function dans(n, f) { var q = CASES[n]; g.save(); g.beginPath(); g.rect(q[0] + 1, q[1] + 1, q[2] - 2, q[3] - 2); g.clip(); g.translate(q[0], q[1]); f(); g.restore(); }
    /* palme pennée vue à plat, pétiole à gauche. Folioles inégales, couchées vers la pointe, quelques-unes cassées ou manquantes, bouts secs. */
    function palme(nb, trou, vieux) {
      for (var passe = 0; passe < 2; passe++) for (k = -1; k < 2; k += 2) { var saute = 0; for (i = 0; i < nb; i++) {
        var t = (i + r() * 0.8) / nb; if (saute > 0) { saute--; continue; } if (r() < trou) saute = 1 + r() * 3 | 0;
        var x = 128 + t * 866, l = (vieux ? 122 : 128) * Math.pow(Math.sin(PI * (0.1 + 0.87 * Math.pow(t, 0.86))), 0.55) * (0.8 + r() * 0.24), an = (1.2 - 0.75 * t + (r() - 0.5) * 0.24) * k, v = (passe ? 118 : 74) + r() * 44 + t * 14, casse = r() < (vieux ? 0.1 : 0.035);
        if (casse) l *= 0.55; var col = r() < (vieux ? 0.12 : 0.03) ? 'rgb(' + (142 + r() * 26 | 0) + ',' + (130 + r() * 20 | 0) + ',76)' : vert(v, r() * 0.1 + (vieux ? 0.08 : 0)); lame(x, 128 + k * 2, an, l / Math.max(0.62, Math.abs(Math.sin(an))) * 0.94, 3.3 + r() * 1.5, k * (r() - 0.25) * 7, col, passe ? vert(v + 34, 0.1) : null);
        if (r() < 0.2) { var bx = x + Math.cos(an) * l, by = 128 + k * 2 + Math.sin(an) * l; g.fillStyle = 'rgba(150,134,82,.7)'; g.beginPath(); g.ellipse(bx, by, 9, 2.6, an, 0, 7); g.fill(); }
      } }
      var d = g.createLinearGradient(0, 0, 1000, 0); d.addColorStop(0, '#8a7a48'); d.addColorStop(0.2, '#9a9a56'); d.addColorStop(1, '#7f8f48'); g.fillStyle = d; g.beginPath(); g.moveTo(0, 116); g.lineTo(150, 122); g.lineTo(1000, 127); g.lineTo(1000, 129); g.lineTo(150, 134); g.lineTo(0, 140); g.fill(); g.fillStyle = 'rgba(50,44,20,.4)'; g.beginPath(); g.moveTo(0, 130); g.lineTo(150, 129); g.lineTo(1000, 128); g.lineTo(150, 134); g.lineTo(0, 140); g.fill();
    }
    dans('palme', function () { palme(88, 0.02, false); }); dans('palmeB', function () { palme(64, 0.075, true); });
    /* rameaux : une tige arquée et ses feuilles alternées, du fond sombre vers le devant clair */
    function rameaux(n, long, large, haut, col, bas) { for (var j = 0; j < n; j++) { var p = j / n, a = -PI / 2 + (r() - 0.5) * 2.5, L = haut * (0.55 + r() * 0.5) * (1 - 0.3 * Math.abs(Math.cos(a))), x0 = 128 + (r() - 0.5) * (bas || 70), y0 = 250 - r() * 90 * p, cx, cy; g.strokeStyle = 'rgba(74,58,36,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0); cx = x0 + Math.cos(a) * L; cy = y0 + Math.sin(a) * L; g.lineTo(cx, cy); g.stroke(); for (var m = 2; m < 13; m++) { var q = m / 12, s = m % 2 ? 1 : -1, lx = x0 + (cx - x0) * q, ly = y0 + (cy - y0) * q; col(lx, ly, a + s * (0.95 - q * 0.45) + (r() - 0.5) * 0.4, long * (0.75 + r() * 0.5) * (1 - 0.25 * q), large * (0.8 + r() * 0.4), 66 + p * 58 + r() * 26 + (250 - ly) * 0.1); } } }
    dans('arbuste', function () { rameaux(44, 23, 5.6, 205, function (x, y, a, l, w, v) { lame(x, y, a, l, w, 2, vert(v, r() * 0.12), r() < 0.5 ? vert(v + 26, 0.1) : null); }); });
    dans('fleurs', function () { rameaux(38, 19, 5.4, 215, function (x, y, a, l, w, v) { if (r() < 0.36 + (250 - y) * 0.0016) { var h = ['150,52,92', '168,64,104', '128,40,80', '178,86,118'][r() * 4 | 0]; g.save(); g.translate(x, y); g.rotate(a); for (var n = 0; n < 3; n++) { g.rotate(2.1); g.fillStyle = 'rgba(' + h + ',' + (0.8 + 0.2 * r()) + ')'; g.beginPath(); g.ellipse(4.6, 0, 6.4, 4, 0.2, 0, 7); g.fill(); } g.fillStyle = 'rgba(232,214,176,.9)'; g.fillRect(-1, -1, 2, 2); g.restore(); } else lame(x, y, a, l, w, 2, vert(v, r() * 0.1), null); }, 40); });
    /* éventail : segments rayonnants soudés à la base, bouts fendus et pendants */
    function eventail(sec) { for (var passe = 0; passe < 2; passe++) for (i = 0; i < 46; i++) { var u = (i + r() * 0.7) / 46, a = -PI / 2 + (u - 0.5) * 4.7, l = (sec ? 92 : 112) * (0.82 + 0.2 * Math.cos((u - 0.5) * 4)) * (0.88 + r() * 0.16), v = (passe ? 112 : 78) + r() * 36, col = sec ? 'rgb(' + (v * 1.12 | 0) + ',' + (v * 0.86 | 0) + ',' + (v * 0.52 | 0) + ')' : vert(v, 0.05 + r() * 0.08); lame(128, 150, a, l, 5.2, (r() - 0.5) * (sec ? 26 : 12), col, passe && !sec ? vert(v + 32, 0.12) : null); if (!sec && r() < 0.45) lame(128 + Math.cos(a) * l * 0.9, 150 + Math.sin(a) * l * 0.9, a + (r() - 0.5) * 0.9, 17, 1.2, 4, 'rgb(150,138,84)', null); } g.strokeStyle = sec ? '#7a5c3a' : '#8c8a4c'; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 256); g.lineTo(128, 146); g.stroke(); }
    dans('eventail', function () { eventail(false); }); dans('eventailSec', function () { eventail(true); });
    dans('grandes', function () { for (i = 0; i < 15; i++) { var p = i / 15, a = -PI / 2 + (r() - 0.5) * 2 * (1.15 - p * 0.45), L = 95 + r() * 80, v = 72 + p * 48 + r() * 18, x = 128 + Math.cos(a) * L * 0.42, y = 252 + Math.sin(a) * L * 0.42; g.strokeStyle = vert(v * 0.9, 0.12); g.lineWidth = 4; g.beginPath(); g.moveTo(128 + (r() - 0.5) * 26, 254); g.lineTo(x, y); g.stroke(); lame(x, y, a, L * 0.86, 17, (r() - 0.5) * 22, vert(v, 0), vert(v + 42, 0.1)); g.strokeStyle = vert(v * 0.78, 0); g.lineWidth = 1; for (k = 2; k < 11; k++) for (var s = -1; s < 2; s += 2) { var q = k / 12, w = 15 * Math.sin(PI * q); g.beginPath(); g.moveTo(x + Math.cos(a) * L * 0.86 * q, y + Math.sin(a) * L * 0.86 * q); g.lineTo(x + Math.cos(a) * L * 0.86 * (q + 0.07) - Math.sin(a) * w * s, y + Math.sin(a) * L * 0.86 * (q + 0.07) + Math.cos(a) * w * s); g.stroke(); } } });
    dans('herbe', function () { for (i = 0; i < 150; i++) { var p = i / 150, x = 128 + (r() - 0.5) * 110, a = -PI / 2 + (x - 128) * 0.0085 + (r() - 0.5) * 0.7, v = 82 + p * 60 + r() * 24; lame(x, 256, a, 110 + r() * 130, 2.6, (a + PI / 2) * 34 + (r() - 0.5) * 18, r() < 0.24 ? 'rgb(' + (v * 1.2 | 0) + ',' + (v * 1.02 | 0) + ',' + (v * 0.62 | 0) + ')' : vert(v, 0.1 + r() * 0.1), null); } });
    dans('raisinier', function () { rameaux(30, 25, 12, 190, function (x, y, a, l, w, v) { g.fillStyle = r() < 0.09 ? 'rgb(156,92,54)' : vert(v, 0.02 + r() * 0.1); g.beginPath(); g.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 12.5, 11, a, 0, 7); g.fill(); g.strokeStyle = 'rgba(196,150,92,.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20); g.stroke(); }, 110); });
    dans('fougere', function () { for (i = 0; i < 17; i++) { var p = i / 17, a = -PI / 2 + (r() - 0.5) * 2.5, L = 120 + r() * 100, arc = (a + PI / 2) * 60, v = 70 + p * 58; for (k = 1; k < 26; k++) { var q = k / 26, x = 128 + Math.cos(a) * L * q - Math.sin(a) * arc * q * q, y = 254 + Math.sin(a) * L * q + Math.cos(a) * arc * q * q, w = 21 * Math.pow(Math.sin(PI * (0.1 + q * 0.88)), 0.8), b = a + 0.5 * (a + PI / 2) * q; lame(x, y, b + 1.15, w, 2.2, 1, vert(v + r() * 20, 0.05), null); lame(x, y, b - 1.15, w, 2.2, -1, vert(v + r() * 20, 0.05), null); } } });
    var tx = feuillage(c, Object.keys(CASES).map(function (n) { return CASES[n]; })), m = new THREE.MeshLambertMaterial({ vertexColors: true, map: tx, alphaTest: 0.32, alphaToCoverage: true, side: THREE.DoubleSide }); m.onBeforeCompile = function (s) { // une feuille mince laisse passer la lumière : à contre-jour elle reste verte
      s.fragmentShader = s.fragmentShader.replace('reflectedLight.directDiffuse = ( gl_FrontFacing ) ? vLightFront : vLightBack;', 'reflectedLight.directDiffuse = ( gl_FrontFacing ? vLightFront + vLightBack * 0.5 : vLightBack + vLightFront * 0.5 ) * vec3( 1.0, 1.0, 0.8 );'); }; m.customProgramCacheKey = function () { return 'kit-feuille'; };
    m.userData.ombre = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tx, alphaTest: 0.4, side: THREE.DoubleSide }); return m;
  });
  /* Écorce et bois, une seule feuille : moitié gauche = stipe de palmier (cicatrices de feuilles en anneaux inégaux, gerçures), moitié droite = bois patiné, fil dans la longueur. Relief compris. */
  lot('ecorce', function* () {
    var n = petit ? 256 : 512, m = n / 2, r = alea(8108), c = toile(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data, h = new Float32Array(m * m), ru = new Uint8Array(m * m), A = bruit(256, 8, 3, r), B = bruit(256, 48, 2, r), D = bruit(256, 4, 3, r), an = [], y0 = 0, x, y, k; while (y0 < 0.985) { an.push(y0); y0 += 0.04 + r() * 0.05; } an.push(1);
    function lu(T, u, v) { return T[((v * 256 | 0) & 255) * 256 + ((u * 256 | 0) & 255)]; }
    for (y = 0; y < n; y++) { if (y === m) yield; for (x = 0; x < n; x++) {
      var X = x / m, Y = y / n, H, t, cr, cg, cb; if (X < 1) {
        var yy = Y + 0.011 * Math.sin(6.2832 * (X + D[(y * 256 / n | 0) * 256] * 0.9)) + (lu(A, X, Y) - 0.5) * 0.022; yy -= Math.floor(yy); k = 0; while (an[k + 1] <= yy) k++; var f = (yy - an[k]) / (an[k + 1] - an[k]), lev = Math.min(1, f / 0.16), ger = Math.max(0, lu(B, X * 1, Y * 0.18) - 0.6) * 2.2, li = Math.max(0, lu(D, X, Y) - 0.6) * 1.5;
        H = 0.35 + 0.5 * lev * (1 - 0.45 * f) - ger * 0.26 + (lu(B, X, Y) - 0.5) * 0.2; t = 0.56 + 0.34 * lev - 0.1 * f - ger * 0.24 + (lu(A, X, Y * 1.0) - 0.5) * 0.3 + (r() - 0.5) * 0.08; cr = t * 226 + li * 20; cg = t * 212 + li * 26; cb = t * 190 + li * 22;
      } else { X -= 1; var fil = lu(B, X + 0.006 * Math.sin(Y * 12.566), Y * 0.05), gros = lu(A, X, Y * 0.07), fe = Math.max(0, fil - 0.66) * 2.6, us = lu(D, X, Y); H = 0.7 - fe * 0.6 - (fil - 0.5) * 0.3; t = 0.86 + (gros - 0.5) * 0.24 - (fil - 0.5) * 0.24 - fe * 0.42 + (r() - 0.5) * 0.06; var pa = Math.max(0, us - 0.45) * 0.9; cr = t * (228 - pa * 26); cg = t * (212 - pa * 6); cb = t * (190 + pa * 18); }
      k = (y * n + x) * 4; d[k] = cr; d[k + 1] = cg; d[k + 2] = cb; d[k + 3] = 255; if (!(y & 1) && !(x & 1)) { h[(y >> 1) * m + (x >> 1)] = H; ru[(y >> 1) * m + (x >> 1)] = 225; }
    } }
    g.putImageData(im, 0, 0); var rel = NO.relief(h, m, 150, ru, plat(m, 255)); yield;
    return NO.greffe(new THREE.MeshStandardMaterial({ vertexColors: true, map: texture(c, true), roughness: 1, metalness: 0 }), 'ecorce', { uRel: { value: rel }, uForce: { value: 0.95 } }, function (s) {
      s.fragmentShader = 'uniform float uForce;\n' + s.fragmentShader; NO.rempl(s, 'map_fragment', '#include <map_fragment>\nvec4 rel = texture2D( uRel, vUv );'); NO.rempl(s, 'color_fragment', '#include <color_fragment>\ndiffuseColor.rgb = vieillir( diffuseColor.rgb, 0.45 );');
      NO.rempl(s, 'roughnessmap_fragment', 'float roughnessFactor = rel.b;'); NO.rempl(s, 'metalnessmap_fragment', 'float metalnessFactor = 0.0;'); NO.rempl(s, 'normal_fragment_maps', NO.PENTE);
    });
  }, 24);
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

  /* ====================================================================== pièces tournées, planches, coques */
  /* Pièce tournée : anneaux [hauteur, rayon, couleur] de bas en haut, ombrage continu (o.dur : arêtes nettes). Sur l'écorce, o.bois prend le fil du bois. */
  K.fut = function (l, x, z, an, n, o) {
    o = o || {}; var i, j, ec = l === L.ecorce, u0 = ec && o.bois ? 0.5 : 0, k = ec ? 0.5 : 1, e = ec ? 24 : 48, dv = o.dv || 0, S = [], av = l.fin; if (o.fin) l.fin = 1;
    if (o.dur) for (j = 0; j < an.length - 1; j++) { S.push([an[j], an[j], an[j + 1]], [an[j + 1], an[j], an[j + 1]]); } else for (j = 0; j < an.length; j++) S.push([an[j], an[Math.max(0, j - 1)], an[Math.min(an.length - 1, j + 1)]]);
    var b = l.p.length / 3; S.forEach(function (s) { var dr = s[1][1] - s[2][1], dh = s[2][0] - s[1][0], q = Math.sqrt(dr * dr + dh * dh) || 1, ny = dr / q, nr = Math.abs(dh) / q; for (i = 0; i <= n; i++) { var a = -i / n * 2 * PI, ca = Math.cos(a), sa = Math.sin(a); l.s(x + ca * s[0][1], s[0][0], z + sa * s[0][1], ca * nr, ny, sa * nr, u0 + i / n * k, s[0][0] / e + dv, s[0][2]); } });
    for (j = 0; j < S.length - 1; j += o.dur ? 2 : 1) for (i = 0; i < n; i++) { var p = b + j * (n + 1) + i, q = p + n + 1; l.tri(p, p + 1, q + 1); l.tri(p, q + 1, q); } l.fin = av;
  };
  /* Planche ou poutre de bois : le fil suit la longueur, chaque pièce prend un autre morceau de bois. */
  var tb = alea(8121);
  K.planche = function (x0, h0, z0, x1, h1, z1, col, fin) {
    var A = [Math.min(x0, x1), h0, Math.min(z0, z1)], B = [Math.max(x0, x1), h1, Math.max(z0, z1)], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], q = d[0] > d[1] && d[0] > d[2] ? 0 : d[1] > d[2] ? 1 : 2, u = 0.52 + tb() * 0.36, v = tb() * 3, l = L.ecorce, av = l.fin; l.fin = fin ? 1 : 0;
    [0, 1, 2].forEach(function (n) { var L2 = n === q ? (q + 1) % 3 : q, p = 3 - n - L2; [-1, 1].forEach(function (s) {
      var sens = ((p + 1) % 3 === L2 ? 1 : -1) * s, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { var o = [0, 0, 0]; o[n] = s > 0 ? B[n] : A[n]; o[p] = c[0] * sens > 0 ? B[p] : A[p]; o[L2] = c[1] > 0 ? B[L2] : A[L2]; return o; }), w = Math.min(0.1, d[p] / 24), h = d[L2] / 24;
      l.quadUV(P[0], P[1], P[2], P[3], [u, v], [u + w, v], [u + w, v + h], [u, v + h], n === q ? mul(col, 0.72) : col);
    }); }); l.fin = av;
  };
  /* Coque en sections rectangulaires le long de (dx, dz) : [avance, demi-largeur, bas, haut]. */
  K.coque = function (l, x, z, dx, dz, S, col) {
    function p(s, k) { var w = [-s[1], s[1], s[1], -s[1]][k], h = [s[2], s[2], s[3], s[3]][k]; return [x + dx * s[0] - dz * w, h, z + dz * s[0] + dx * w]; }
    for (var i = 0; i < S.length - 1; i++) for (var k = 0; k < 4; k++) { var m = (k + 1) % 4; l.quad(p(S[i], m), p(S[i], k), p(S[i + 1], k), p(S[i + 1], m), 0, 0, 0.05, 0.05, col); }
    var a = S[0], b = S[S.length - 1]; l.quad(p(a, 0), p(a, 1), p(a, 2), p(a, 3), 0, 0, 0.05, 0.05, col); l.quad(p(b, 1), p(b, 0), p(b, 3), p(b, 2), 0, 0, 0.05, 0.05, col);
  };
  /* Dessus arrondi (boîte aux lettres, parcmètre) : demi-cylindre d'axe x, de rayon r et de demi-longueur e. */
  K.voute = function (l, x, z, h, r, e, col, n) { for (var i = 0; i < n; i++) { var a = i / n * PI, b = (i + 1) / n * PI, A = [h + Math.sin(a) * r, z + Math.cos(a) * r], B = [h + Math.sin(b) * r, z + Math.cos(b) * r], c = mul(col, 0.94 + 0.12 * Math.sin((a + b) / 2)); l.quad([x - e, A[0], A[1]], [x + e, A[0], A[1]], [x + e, B[0], B[1]], [x - e, B[0], B[1]], 0, 0, 0.1, 0.1, c); l.trig([x - e, h, z], [x - e, A[0], A[1]], [x - e, B[0], B[1]], col); l.trig([x + e, h, z], [x + e, B[0], B[1]], [x + e, A[0], A[1]], col); } };
  function boulons(x, z, e, h, col) { for (var i = 0; i < 4; i++) L.metal.boite(x + (i & 1 ? e : -e) - 0.14, h, z + (i & 2 ? e : -e) - 0.14, x + (i & 1 ? e : -e) + 0.14, h + 0.3, z + (i & 2 ? e : -e) + 0.14, col, 62); }

  /* ====================================================================== mobilier urbain
   * Proportions réelles (10 unités = 1 m). Rouille et crasse montent du sol : la teinte change d'un anneau à l'autre. */
  K.lampadaire = function (x, z, dx, dz, t) { // mât de béton centrifugé sur platine boulonnée, crosse de tube, tête « cobra », lumière sodium
    var b = C('#A29A8A'), fer = C('#8b897f'), h = 78, k = 21, a = [x + dx * k, h + 5, z + dz * k], or = C('#FFB765'), i, p = null;
    L.metal.boite(x - 1.35, SOL, z - 1.35, x + 1.35, SOL + 0.25, z + 1.35, C('#6a675f'), 62); boulons(x, z, 1.05, SOL + 0.25, C('#5a5750')); K.fut(L.uni, x, z, [[SOL + 0.2, 1.12, mul(b, 0.62)], [SOL + 2, 1.08, mul(b, 0.84)], [SOL + 12, 1, b], [SOL + 40, 0.8, mul(b, 1.03)], [h, 0.58, mul(b, 0.96)]], 10); L.uni.disque(x, z, 0.58, h, 8, mul(b, 0.8));
    K.coque(L.metal, x, z, dx, dz, [[0.7, 0.42, SOL + 5, SOL + 8.4], [1.12, 0.42, SOL + 5, SOL + 8.4]], mul(b, 0.75)); [h - 1.4, h - 4.6].forEach(function (y) { K.fut(L.metal, x, z, [[y, 0.72, fer], [y + 0.6, 0.72, fer]], 8, { fin: 1 }); }); // trappe et colliers
    for (i = 0; i <= 6; i++) { var u = i / 6, q = [x + dx * (0.6 + (k - 2.6) * u), h - 4.4 + 9.6 * Math.sin(u * PI * 0.5), z + dz * (0.6 + (k - 2.6) * u)]; if (p) L.metal.barre(p, q, 0.27, fer); p = q; } L.metal.barre([x + dx * 0.6, h - 1.2, z + dz * 0.6], [x + dx * 6.4, h + 0.1, z + dz * 6.4], 0.16, fer);
    K.coque(L.metal, a[0], a[2], dx, dz, [[-3.6, 0.42, a[1] - 0.25, a[1] + 0.35], [-2.2, 0.95, a[1] - 0.6, a[1] + 0.62], [1.4, 1.3, a[1] - 0.8, a[1] + 0.7], [3.7, 0.75, a[1] - 0.7, a[1] + 0.15]], fer); K.coque(L.lampe, a[0], a[2], dx, dz, [[-1.4, 0.8, a[1] - 1.15, a[1] - 0.7], [0.6, 1.05, a[1] - 1.5, a[1] - 0.75], [2.9, 0.6, a[1] - 1.05, a[1] - 0.7]], or);
    K.halo(a[0], a[2], t == null ? 0.25 : t, 74, 74, mul(or, 0.5)); K.halo(x + (dx < 0 ? 6 : -6) * Math.abs(dx), z, SOL + 0.2, 25, 62, mul(or, 0.4)); L.halo.quad([a[0], a[1] - 9, a[2] + 8], [a[0], a[1] - 9, a[2] - 8], [a[0], a[1] + 7, a[2] - 8], [a[0], a[1] + 7, a[2] + 8], 0, 0, 1, 1, mul(or, 0.7)); L.halo.quad([a[0] - 8, a[1] - 9, a[2]], [a[0] + 8, a[1] - 9, a[2]], [a[0] + 8, a[1] + 7, a[2]], [a[0] - 8, a[1] + 7, a[2]], 0, 0, 1, 1, mul(or, 0.7));
  };
  K.poteau = function (x, z, h, tr) { // poteau électrique de bois fendu, traverses haubanées, isolateurs de verre, transformateur
    var b = C('#77675A'), fer = C(pal.fer), i, ve = C('#6f8a80'); K.fut(L.ecorce, x, z, [[SOL, 1.3, mul(b, 0.5)], [SOL + 3, 1.28, mul(b, 0.72)], [SOL + 20, 1.18, b], [h * 0.6, 1.02, mul(b, 1.12)], [h - 0.4, 0.85, mul(b, 0.9)], [h, 0.6, mul(b, 0.7)]], 10, { bois: 1 });
    function isolateur(zz, y) { K.fut(L.uni, x, zz, [[y, 0.14, fer], [y + 0.5, 0.42, ve], [y + 0.85, 0.3, ve], [y + 1.05, 0.38, mul(ve, 1.2)], [y + 1.4, 0.12, ve]], 6, { fin: 1 }); }
    [h - 5, h - 13].forEach(function (y, k) { var w = 9 - k * 2; K.planche(x - 0.5, y, z - w, x + 0.5, y + 1.15, z + w, mul(b, 0.95)); for (i = -1; i < 2; i += 2) { isolateur(z + i * (w - 1), y + 1.15); isolateur(z + i * 3.6, y + 1.15); L.metal.barre([x - 0.6, y + 0.3, z + i * w * 0.55], [x - 0.6, y - 4.4, z], 0.13, fer); } });
    L.metal.boite(x - 1.28, SOL + 16, z - 0.7, x - 1.2, SOL + 18, z + 0.7, C('#B9B2A0'), 4); L.uni.barre([x + 0.2, SOL, z - 1.28], [x + 0.2, h - 14, z - 1.05], 0.09, C('#4a4640')); // plaque, descente de terre
    if (tr) { var g = C('#868a83'); K.fut(L.uni, x + 3.6, z, [[h - 26, 1.5, mul(g, 0.6)], [h - 25.6, 2.3, mul(g, 0.8)], [h - 24, 2.35, g], [h - 17.4, 2.35, g], [h - 17.2, 2.6, mul(g, 1.1)], [h - 16.6, 2.5, g], [h - 16, 0.4, mul(g, 0.8)]], 12); for (i = -1; i < 2; i += 2) { K.fut(L.uni, x + 3.6, z + i * 1.2, [[h - 16.4, 0.3, ve], [h - 15.6, 0.55, C('#8a6a4c')], [h - 14.8, 0.35, C('#8a6a4c')], [h - 14, 0.12, fer]], 6, { fin: 1 }); L.uni.barre([x + 3.6, h - 14.1, z + i * 1.2], [x + 0.2, h - 11.6, z + i * 3.6], 0.08, C('#2a2826')); } [h - 24, h - 18.6].forEach(function (y) { L.metal.boite(x + 0.7, y, z - 0.45, x + 1.5, y + 0.7, z + 0.45, fer, 63); }); for (i = 0; i < 7; i++) L.uni.boite(x + 5.8, h - 24.6, z - 1.5 + i * 0.5, x + 6.4, h - 18.6, z - 1.38 + i * 0.5, mul(g, 0.8), 62); }
  };
  K.cable = function (a, b, fleche, r, col) { var n = 9, i, p = a; for (i = 1; i <= n; i++) { var t = i / n, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * fleche * t * (1 - t), a[2] + (b[2] - a[2]) * t]; L.uni.barre(p, c, r || 0.16, col || C('#2a2826')); p = c; } };
  K.cabine = function (x, z, rot) { // cabine téléphonique : auvent de plexiglas fumé sur pied, combiné et cordon
    var F = O.cadre(rot, x - 5, z - 5, x + 5, z + 5), a = C('#9a978d'), b = C(pal.accents.sarcelle); mb(L.metal, F, 4.5, SOL, 5.5, 14, -5.3, -4.3, a, true); mb(L.metal, F, 3.7, SOL, 6.3, SOL + 0.3, -6.1, -3.5, C('#6a4f3c'), true); mb(L.uni, F, 0.4, 14, 9.6, 27.5, -6.2, -5.6, b, true); mb(L.uni, F, 0.2, 13.6, 0.8, 27.6, -6.2, 0.4, b, true); mb(L.uni, F, 9.2, 13.6, 9.8, 27.6, -6.2, 0.4, b, true); mb(L.uni, F, 0, 27.4, 10, 30.2, -6.2, 0.7, C('#D0C4AE'), true);
    if (K.dessins.telephone) O.image(L.ens, F, K.dessins.telephone, 0.3, 27.6, 9.7, 30, 0.76, BLANC, 0.9); mb(L.metal, F, 2.6, 16, 7.4, 25, -5.6, -3.8, C('#6f6d67'), true); mb(L.uni, F, 5, 17.6, 6.8, 21.6, -3.8, -3.6, C('#c8c2b2'), true); mb(L.uni, F, 3, 17.4, 4, 23.6, -3.8, -2.6, C('#1c1b1a'), true); mb(L.uni, F, 2.8, 17, 4.2, 18.6, -3.8, -2.2, C('#1c1b1a'), true); mb(L.uni, F, 2.8, 22.6, 4.2, 24.2, -3.8, -2.2, C('#1c1b1a'), true); K.cable(pt(F, 3.5, 17, -3), pt(F, 6, 16.4, -3.4), 3, 0.12); mb(L.uni, F, 1, 14, 9, 14.8, -5.6, -1.4, C('#6b6558'), true);
    K.halo(x, z, SOL + 0.22, 16, 16, [0.16, 0.2, 0.18]);
  };
  K.journaux = function (x, z, rot, col, o) { // distributeur de journaux : tôle peinte, vitrine encadrée, monnayeur, pieds rouillés
    var F = O.cadre(rot, x - 2.6, z - 2.3, x + 2.6, z + 2.3), c = C(col), f = C('#6d5a48'); [[0.4, -4.1], [4.4, -4.1], [0.4, -0.8], [4.4, -0.8]].forEach(function (p) { mb(L.metal, F, p[0], SOL, p[0] + 0.4, 6, p[1], p[1] + 0.4, f, true); mb(L.metal, F, p[0] - 0.2, SOL, p[0] + 0.6, SOL + 0.18, p[1] - 0.2, p[1] + 0.6, mul(f, 0.8), true); });
    mb(L.uni, F, 0, 5.6, 5.2, 13.6, -4.6, 0, c, true); mb(L.uni, F, 0.15, 13.6, 5.05, 14.2, -4.4, -0.3, mul(c, 1.12), true); mb(L.uni, F, 0, 5.6, 5.2, 6.2, -4.62, 0.06, mul(c, 0.55), true); mb(L.uni, F, 0.35, 7.9, 4.85, 13.3, 0, 0.12, mul(c, 0.8), true);
    if (o) O.image(L.ens, F, o, 0.7, 8.3, 4.5, 12.9, 0.16, BLANC, 0.05); mb(L.metal, F, 1.2, 7.15, 4, 7.5, 0, 0.5, C('#b5b0a2'), true); mb(L.uni, F, 0.5, 14.2, 2.1, 15.6, -2.6, -0.9, mul(c, 0.85), true); mb(L.metal, F, 1.1, 14.7, 1.5, 15.2, -0.9, -0.78, C('#b5b0a2'), true);
  };
  K.poubelle = function (x, z, col) { // corbeille à lattes de tôle, deux cerclages, sac qui déborde
    var c = C(col || '#5C6655'), i, n = 18, ro = C('#6a4a34'), s = C('#24231f'), sac = C('#8f8c80'), g = tb() * 6; K.fut(L.uni, x, z, [[SOL + 0.5, 2.25, mul(s, 0.6)], [SOL + 8.4, 2.5, s]], 12); K.fut(L.uni, x, z, [[SOL, 2.35, mul(ro, 0.8)], [SOL + 0.7, 2.45, ro], [SOL + 0.7, 2.2, s]], 12, { dur: 1 });
    for (i = 0; i < n; i++) { var a = i / n * 2 * PI, b = a + 0.235, m = (a + b) / 2, k = 0.86 + tb() * 0.24, R = [[SOL + 0.35, 2.52, 0.5], [SOL + 1.8, 2.56, 0.85], [SOL + 8.7, 2.86, 1]], I = L.uni.p.length / 3; R.forEach(function (q) { var t = q[2] < 0.6 ? ro : mul(c, q[2] * k); L.uni.s(x + Math.cos(b) * q[1], q[0], z + Math.sin(b) * q[1], Math.cos(m), 0, Math.sin(m), 0, q[0] / 48, t); L.uni.s(x + Math.cos(a) * q[1], q[0], z + Math.sin(a) * q[1], Math.cos(m), 0, Math.sin(m), 0.02, q[0] / 48, t); }); L.uni.tri(I, I + 1, I + 3); L.uni.tri(I, I + 3, I + 2); L.uni.tri(I + 2, I + 3, I + 5); L.uni.tri(I + 2, I + 5, I + 4); }
    [[SOL + 2.2, 2.62], [SOL + 6.6, 2.8]].forEach(function (q) { K.fut(L.uni, x, z, [[q[0], q[1], mul(c, 0.8)], [q[0] + 0.5, q[1] + 0.03, mul(c, 1.15)]], 14, { fin: 1 }); }); K.fut(L.uni, x, z, [[SOL + 8.5, 2.86, mul(c, 0.8)], [SOL + 8.8, 3.02, c], [SOL + 9.05, 2.98, mul(c, 1.25)], [SOL + 9.1, 2.7, mul(c, 1.1)], [SOL + 8.7, 2.6, sac]], 16);
    for (i = 0; i < 9; i++) { var e = g + i / 9 * 6.283, f = e + 0.7, y0 = SOL + 9.1, y1 = SOL + 7.3 + tb() * 1.1; L.uni.quad([x + Math.cos(f) * 3.02, y1 + tb() * 0.5, z + Math.sin(f) * 3.02], [x + Math.cos(e) * 3.02, y1, z + Math.sin(e) * 3.02], [x + Math.cos(e) * 2.75, y0, z + Math.sin(e) * 2.75], [x + Math.cos(f) * 2.75, y0, z + Math.sin(f) * 2.75], 0, 0, 0.1, 0.1, mul(sac, 0.8 + tb() * 0.3)); }
    L.uni.disque(x, z, 2.6, SOL + 7.9, 10, C('#2a2824')); for (i = 0; i < 4; i++) L.uni.boule(x + Math.cos(g + i * 1.7) * 1.3, SOL + 8, z + Math.sin(g + i * 1.7) * 1.3, 0.9, 0.6, 0.8, 5, 3, C(['#a39a84', '#7d4a36', '#8f8a78', '#5e6a5a'][i]));
  };
  K.banc = function (x, z, lon, axe, regard) { // lattes vissées, montants de fonte, piètements de béton évasés ; axe 'z' : le long de la rue ; regard : sens de l'assise
    var b = C('#8E7355'), i, s, be = C('#9F9788'), fe = C('#3f3e3b'); for (i = 0; i < 5; i++) { var p = x + (-2.5 + i * 1.06) * regard, d = (tb() - 0.5) * 0.3; K.planche(p, 5.5 + (i === 4 ? -0.12 : 0), z - lon / 2 + d, p + 0.86 * regard, 5.95 + (i === 4 ? -0.12 : 0), z + lon / 2 + d, mul(b, 0.82 + tb() * 0.36)); }
    for (i = 0; i < 3; i++) { p = x - (3.05 + i * 0.42) * regard; d = (tb() - 0.5) * 0.3; K.planche(p - 0.22, 7.3 + i * 1.75, z - lon / 2 + d, p + 0.22, 8.75 + i * 1.75, z + lon / 2 + d, mul(b, 0.84 + tb() * 0.34)); }
    for (s = -1; s < 2; s += 2) { var q = z + s * lon * 0.36; L.uni.boite(x - 2.7, SOL, q - 0.8, x + 2.7, SOL + 0.55, q + 0.8, mul(be, 0.8), 62); K.coque(L.uni, x, q, 1, 0, [[-1.7, 0.6, SOL + 0.5, 5], [1.7, 0.6, SOL + 0.5, 5]], be); L.uni.boite(x - 2.6, 4.9, q - 0.65, x + 2.7, 5.5, q + 0.65, mul(be, 1.05), 63);
      L.metal.barre([x - 2.4 * regard, 5.2, q], [x - 3.3 * regard, 7, q], 0.26, fe); L.metal.barre([x - 3.3 * regard, 7, q], [x - 4.35 * regard, 12.6, q], 0.24, fe); for (i = 0; i < 3; i++) L.metal.boite(x - (2.95 + i * 0.42) * regard - 0.14, 7.9 + i * 1.75, q - 0.14, x - (2.95 + i * 0.42) * regard + 0.14, 8.16 + i * 1.75, q + 0.14, C('#8b8578'), 63); }
  };
  K.bouche = function (x, z, col) { // borne d'incendie : bride boulonnée, fût, bonnet nervuré, prises et chaînettes
    var c = C(col || '#A88438'), ro = C('#7a5232'), i, a; K.fut(L.uni, x, z, [[SOL, 1.45, ro], [SOL + 0.45, 1.45, mul(c, 0.7)], [SOL + 0.5, 0.98, mul(c, 0.8)], [SOL + 1.4, 0.92, c], [SOL + 4.5, 0.9, c], [SOL + 4.6, 1.22, mul(c, 0.9)], [SOL + 5, 1.22, c], [SOL + 5.05, 1.05, c], [SOL + 5.7, 0.95, mul(c, 1.08)], [SOL + 6.3, 0.62, mul(c, 1.1)], [SOL + 6.55, 0.3, c], [SOL + 7, 0.26, mul(c, 0.8)], [SOL + 7.02, 0.02, c]], 12, { dur: 1 });
    for (i = 0; i < 6; i++) { a = i * 1.047; L.uni.boite(x + Math.cos(a) * 1.2 - 0.13, SOL + 0.45, z + Math.sin(a) * 1.2 - 0.13, x + Math.cos(a) * 1.2 + 0.13, SOL + 0.75, z + Math.sin(a) * 1.2 + 0.13, ro, 62); } [-1, 1].forEach(function (s) { K.coque(L.uni, x, z, 0, s, [[0.8, 0.42, SOL + 3.1, SOL + 3.95], [1.35, 0.42, SOL + 3.1, SOL + 3.95]], c); K.coque(L.uni, x, z, 0, s, [[1.35, 0.55, SOL + 2.95, SOL + 4.1], [1.75, 0.5, SOL + 3, SOL + 4.05]], mul(c, 0.85)); }); K.coque(L.uni, x, z, -1, 0, [[0.8, 0.6, SOL + 2.7, SOL + 3.9], [1.45, 0.6, SOL + 2.7, SOL + 3.9]], c); K.coque(L.uni, x, z, -1, 0, [[1.45, 0.72, SOL + 2.6, SOL + 4], [1.8, 0.66, SOL + 2.65, SOL + 3.95]], mul(c, 0.85));
  };
  K.parcmetre = function (x, z) { // tête de fonte arrondie, cadran vitré, fente, tube galvanisé
    var c = C('#7c7e78'), t = C('#92908a'); K.fut(L.metal, x, z, [[SOL, 0.75, mul(t, 0.6)], [SOL + 0.2, 0.75, mul(t, 0.7)], [SOL + 0.25, 0.32, mul(t, 0.7)], [SOL + 9.2, 0.3, t], [SOL + 9.3, 0.5, c], [SOL + 9.9, 0.55, c]], 8, { dur: 1 }); L.uni.boite(x - 0.58, SOL + 9.9, z - 0.95, x + 0.58, SOL + 12, z + 0.95, c, 63); K.voute(L.uni, x, z, SOL + 12, 0.95, 0.58, mul(c, 1.08), 8);
    [-1, 1].forEach(function (s) { L.uni.boite(x + s * 0.6 - 0.03, SOL + 11.9, z - 0.62, x + s * 0.6 + 0.03, SOL + 12.6, z + 0.62, C('#c9c2ae'), 63); L.uni.boite(x + s * 0.63 - 0.02, SOL + 12.05, z - 0.05, x + s * 0.63 + 0.02, SOL + 12.5, z + 0.05, C('#8a3024'), 63); L.metal.boite(x + s * 0.6 - 0.04, SOL + 10.5, z - 0.4, x + s * 0.6 + 0.04, SOL + 11.3, z + 0.4, mul(c, 0.6), 63); });
  };
  K.boiteLettres = function (x, z, col) { // caisson riveté à dessus arrondi, abattant, plaque d'horaires, pieds
    var c = C(col), f = C(pal.fer); L.uni.boite(x - 2.2, SOL + 1.3, z - 2.4, x + 2.2, SOL + 9.6, z + 2.4, c); K.voute(L.uni, x, z, SOL + 9.6, 2.4, 2.2, mul(c, 1.1), 10); L.uni.boite(x - 2.3, SOL + 1.2, z - 2.5, x + 2.3, SOL + 1.8, z + 2.5, mul(c, 0.7), 63); L.uni.boite(x - 2.26, SOL + 9.4, z - 2.46, x + 2.26, SOL + 9.65, z + 2.46, mul(c, 0.8), 62);
    L.uni.boite(x - 2.5, SOL + 9.9, z - 1.7, x - 2.1, SOL + 10.9, z + 1.7, mul(c, 1.2), 63); L.metal.boite(x - 2.7, SOL + 10.2, z - 1, x - 2.5, SOL + 10.45, z + 1, C('#a7a294'), 63); L.uni.boite(x - 2.26, SOL + 5, z - 1.4, x - 2.18, SOL + 7.8, z + 1.4, C('#c4bca6'), 4); L.uni.boite(x - 2.28, SOL + 7, z - 1.15, x - 2.24, SOL + 7.3, z + 1.15, C('#4a4a48'), 4); L.uni.boite(x - 2.24, SOL + 2.4, z - 1.9, x - 2.18, SOL + 4.6, z + 1.9, mul(c, 0.86), 4);
    [[-1.9, -2.1], [1.5, -2.1], [-1.9, 1.7], [1.5, 1.7]].forEach(function (p) { L.uni.boite(x + p[0], SOL, z + p[1], x + p[0] + 0.4, SOL + 1.3, z + p[1] + 0.4, f); L.uni.boite(x + p[0] - 0.2, SOL, z + p[1] - 0.2, x + p[0] + 0.6, SOL + 0.15, z + p[1] + 0.6, C('#6a4a34')); });
  };
  K.abribus = function (x, z, lon) { // auvent de béton mince sur tubes, bandeau peint, banc de bois, panneau d'horaires
    var c = C('#87857b'), i, be = C('#ABA291'), k; for (i = -1; i < 2; i += 2) [[-5, 26.6], [5, 26]].forEach(function (p) { var zz = z + i * lon / 2; K.fut(L.metal, x + p[0], zz, [[SOL, 0.95, C('#6a4f3c')], [SOL + 0.25, 0.95, C('#6d6a62')], [SOL + 0.3, 0.42, C('#6a4f3c')], [SOL + 2.4, 0.42, c], [p[1], 0.42, c]], 8, { dur: 1 }); L.metal.barre([x + p[0], p[1] - 4, zz], [x + p[0] - Math.sign(p[0]) * 3.4, p[1] + 0.2, zz], 0.2, c); });
    for (i = -2; i < 3; i++) L.metal.boite(x - 6.2, 25.9, z + i * lon / 4.4 - 0.25, x + 7.4, 26.5, z + i * lon / 4.4 + 0.25, c, 63); L.uni.boite(x - 7, 26.5, z - lon / 2 - 2, x + 8, 27.3, z + lon / 2 + 2, be, 63); L.uni.boite(x - 6.4, 27.3, z - lon / 2 - 1.5, x + 7.4, 27.5, z + lon / 2 + 1.5, mul(be, 0.72), 62); L.uni.boite(x + 8, 26.2, z - lon / 2 - 2.1, x + 8.3, 28.4, z + lon / 2 + 2.1, C(pal.accents.corail), 63); L.metal.boite(x + 7.9, 28.4, z - lon / 2 - 2.1, x + 8.4, 28.6, z + lon / 2 + 2.1, C('#a9a596'), 63); L.metal.barre([x - 6.8, 26.4, z + lon / 2 + 1.6], [x - 6.8, SOL, z + lon / 2 + 1.6], 0.25, C('#8a8578')); // descente d'eau
    for (i = 0; i < 3; i++) K.planche(x - 4 + i * 1.3, 5.6, z - lon * 0.4, x - 2.95 + i * 1.3, 6.05, z + lon * 0.4, mul(C('#8E7355'), 0.84 + tb() * 0.32)); [-0.34, 0, 0.34].forEach(function (k) { L.uni.boite(x - 3.4, SOL, z + lon * k - 0.5, x - 1, 5.1, z + lon * k + 0.5, C('#9F9788')); L.uni.boite(x - 4, 5.1, z + lon * k - 0.6, x - 0.2, 5.6, z + lon * k + 0.6, C('#A89F90'), 63); });
    k = z - lon / 2 + 0.6; L.metal.boite(x - 3.2, 12, k - 0.2, x + 1.6, 20, k + 0.2, C('#8b897f'), 63); L.uni.boite(x - 2.8, 12.4, k + 0.2, x + 1.2, 19.6, k + 0.28, C('#c9c1aa'), 32); for (i = 0; i < 7; i++) L.uni.boite(x - 2.4, 13 + i * 0.8, k + 0.28, x + 0.8 - (i % 3) * 0.6, 13.22 + i * 0.8, k + 0.32, C('#5c5a54'), 32); L.uni.boite(x - 2.8, 18.7, k + 0.28, x + 1.2, 19.6, k + 0.33, C('#2F5A66'), 32);
  };
  K.panneau = function (x, z, h, rot, o, w) { // tôle à bord relevé, colliers, tube coiffé
    var F = O.cadre(rot, x - w / 2, z - 0.4, x + w / 2, z + 0.4), H = h + w * o.h / o.w, g = C('#8f8d86'), i; if (rot & 1) F = O.cadre(rot, x - 0.4, z - w / 2, x + 0.4, z + w / 2); K.fut(L.metal, x, z, [[SOL, 0.7, C('#6d5a48')], [SOL + 0.2, 0.7, mul(g, 0.7)], [SOL + 0.22, 0.3, C('#6d5a48')], [SOL + 1.6, 0.29, g], [H + 0.7, 0.28, g], [H + 0.95, 0.05, mul(g, 0.8)]], 8, { dur: 1 });
    O.image(L.ens, F, o, 0, h, w, H, 0.12, BLANC, 0.04); mb(L.metal, F, -0.1, h - 0.1, w + 0.1, H + 0.1, -0.1, 0.05, C('#97948a'), true); [0.2, 0.8].forEach(function (k) { var y = h + (H - h) * k; mb(L.metal, F, w / 2 - 0.5, y - 0.18, w / 2 + 0.5, y + 0.18, -0.75, -0.05, mul(g, 0.8), true); for (i = -1; i < 2; i += 2) mb(L.metal, F, w / 2 + i * w * 0.36 - 0.1, y - 0.1, w / 2 + i * w * 0.36 + 0.1, y + 0.1, 0.12, 0.2, C('#b5b0a2'), true); });
  };

  /* ====================================================================== végétation */
  /* Palme : S tronçons le long d'un arc souple, folioles tombant en V de part et d'autre du rachis. */
  function fronde(T, az, el, lg, w, chute, vrille, tombe, cas, col, S, derive) {
    var q = uvCase(cas), vm = (q.v0 + q.v1) / 2, l = L.feuille, i, s, P = T.slice(), pas = lg / S, I0 = l.p.length / 3; for (i = 0; i <= S; i++) {
      var t = i / S, e = el - chute * Math.pow(t, 1.35), a = az + derive * t * t, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e), ux = -ca * se, uy = ce, uz = -sa * se, th = tombe * (0.75 + 0.6 * t), rh = vrille * t, u = q.u0 + (q.u1 - q.u0) * t, c = mul(col, 0.5 + 0.5 * Math.min(1, t * 2.4)); if (i) { P[0] += ca * ce * pas; P[1] += se * pas; P[2] += sa * ce * pas; }
      for (s = -1; s < 2; s++) { var hw = s ? w : 0, an = th + s * rh, co = Math.cos(an) * s, si = Math.sin(an), dx = -sa * co - ux * si, dy = -uy * si, dz = ca * co - uz * si, nx = ux * 0.8 + dx * 0.35, ny = uy * 0.8 + 0.35, nz = uz * 0.8 + dz * 0.35, m = Math.sqrt(nx * nx + ny * ny + nz * nz); l.s(P[0] + dx * hw, P[1] + dy * hw, P[2] + dz * hw, nx / m, ny / m, nz / m, u, s < 0 ? q.v0 : s ? q.v1 : vm, s ? mul(c, 0.92) : c); }
      if (i) { var b = I0 + i * 3 - 3; l.tri(b, b + 1, b + 4); l.tri(b, b + 4, b + 3); l.tri(b + 1, b + 2, b + 5); l.tri(b + 1, b + 5, b + 4); }
    }
  }
  /* Feuille en éventail au bout de son pétiole (la case porte les deux) : quatre faces repliées. */
  function eventail(T, az, el, lg, w, plie, cas, col) {
    var q = uvCase(cas), um = (q.u0 + q.u1) / 2, l = L.feuille, ca = Math.cos(az), sa = Math.sin(az), S = [[0, el], [0.55, el - 0.12], [1, el - 0.55]], P = T.slice(), I = l.p.length / 3; S.forEach(function (k, i) { if (i) { var d = lg * (k[0] - S[i - 1][0]); P[0] += ca * Math.cos(k[1]) * d; P[1] += Math.sin(k[1]) * d; P[2] += sa * Math.cos(k[1]) * d; } for (var s = -1; s < 2; s++) { var c = mul(col, i ? 1 : 0.6), hw = w * (i ? 1 : 0.8); l.s(P[0] - sa * s * hw, P[1] - Math.abs(s) * plie * hw, P[2] + ca * s * hw, ca * 0.3 - sa * s * 0.25, 0.85, sa * 0.3 + ca * s * 0.25, s < 0 ? q.u0 : s ? q.u1 : um, q.v0 + (q.v1 - q.v0) * k[0], c); } });
    for (var i = 0; i < 2; i++) { var b = I + i * 3; l.tri(b, b + 1, b + 4); l.tri(b, b + 4, b + 3); l.tri(b + 1, b + 2, b + 5); l.tri(b + 1, b + 5, b + 4); }
  }
  /* Palmier. o.espece : 0 cocotier (stipe arqué, longues palmes souples, noix), 1 palmier à jupe (stipe droit, éventails, manteau de feuilles mortes), 2 palmier royal (stipe lisse et renflé, manchon vert). Aucun n'a la même courbe. */
  K.palmier = function (x, z, h, graine, o) {
    o = o || {}; var r = alea(graine), E = o.espece || 0, g = o.gros || 1, sol = o.sol == null ? SOL : o.sol, a = r() * 6.283, d = (o.penche == null ? 0.09 : o.penche) * h * [1.25, 0.35, 0.2][E] * (0.6 + r() * 0.8), b2 = a + 1.2 + r() * 1.6, d2 = h * (0.012 + r() * 0.022) * (E ? 0.6 : 1), ph = r() * 6, n = petit ? 9 : 14, m = petit ? 7 : 10, i, j, k, P = [], l = L.ecorce, dv = r() * 5, ec = 0.8 + r() * 0.45, base = C(['#A08E78', '#8E7760', '#ADA595'][E]), haut = C(['#97805E', '#6E5638', '#A8A28E'][E]), p0 = 1.2 + r() * 0.5;
    for (i = 0; i <= n; i++) { var t = i / n, y = Math.pow(t, 1.12), av = d * (E ? y : Math.pow(y, 1.7) + 0.16 * Math.sin(y * PI)), w = Math.sin(y * 5 + ph) * d2 * y; P.push([x + Math.cos(a) * av + Math.cos(b2) * w, sol + (h - 1) * y, z + Math.sin(a) * av + Math.sin(b2) * w, g * ((E === 2 ? 1.45 + 0.35 * Math.sin(PI * Math.min(1, y * 1.25)) - 0.55 * y : 1.42 * p0 / 1.45 - 0.5 * y + 0.09 * Math.sin(y * 17 + ph)) + (E === 1 ? 0.7 : 1.15) * Math.exp(-y * h / 3.4)), y]); }
    var I = l.p.length / 3, f0 = l.fin; l.fin = 0; P.forEach(function (q, i) { var c = O.melange(mul(base, i ? 1 : 0.62), haut, q[4] * q[4]), dr = i ? (P[i - 1][3] - q[3]) / Math.max(1, q[1] - P[i - 1][1]) : 0.4; for (j = 0; j <= m; j++) { var an = -j / m * 6.2832 + a, e = 1 + 0.05 * Math.sin(an * 3 + i * 1.7 + ph) + (i === 0 ? 0.12 * Math.sin(an * 5 + ph) : 0); l.s(q[0] + Math.cos(an) * q[3] * e, q[1], q[2] + Math.sin(an) * q[3] * e, Math.cos(an), dr, Math.sin(an), j / m * 0.5, (q[1] * (E === 2 ? 0.55 : ec)) / 18 + dv, mul(c, 0.93 + 0.14 * Math.sin(i * 2.3 + ph) * 0.5 + 0.05)); } });
    for (i = 0; i < n; i++) for (j = 0; j < m; j++) { k = I + i * (m + 1) + j; l.tri(k, k + 1, k + m + 2); l.tri(k, k + m + 2, k + m + 1); } l.fin = f0;
    var T = P[n], np = o.palmes || 24, lg = (o.long || [33, 15, 29][E]) * (0.92 + r() * 0.16), S = np < 13 || petit ? 5 : 7, vert = [[0.92, 0.93, 0.72], [0.86, 0.96, 0.8], [0.8, 0.92, 0.74]][E], sec = [0.96, 0.84, 0.66], tj = r() * 6;
    if (E === 2) { var mv = C('#6f8450'), mc = C('#8c9a5e'); K.fut(L.uni, T[0], T[2], [[T[1] - 7, T[3] * 0.98, C('#8a8a60')], [T[1] - 6, T[3] * 1.2, mv], [T[1] - 2, T[3] * 1.05, mc], [T[1] + 1.4, T[3] * 0.55, mv]], 9); T = [T[0], T[1] + 0.8, T[2], T[3]]; }
    else { K.fut(l, T[0], T[2], [[T[1] - 3, T[3], haut], [T[1] - 0.8, T[3] * 1.55, mul(haut, 0.8)], [T[1] + 1.6, T[3] * 1.25, mul(haut, 0.9)], [T[1] + 3, 0.1, mul(haut, 0.7)]], 8); }
    if (E === 1) { // jupe de feuilles mortes plaquées contre le stipe, puis éventails
      var nj = petit ? 14 : 30; for (k = 0; k < nj; k++) { var hy = k / nj, q = P[n], y2 = q[1] - 1 - hy * h * 0.2; eventail([q[0] + (P[n - 3][0] - q[0]) * hy, y2, q[2] + (P[n - 3][2] - q[2]) * hy], k * 2.4 + r() * 0.5, -1.02 - r() * 0.35, 10 + r() * 4, 4.6 + r() * 1.6, 0.35, 'eventailSec', mul(sec, 0.55 + r() * 0.5)); }
      np = petit ? 18 : np < 13 ? 20 : 38; for (k = 0; k < np; k++) { var f = k / np; eventail([T[0], T[1] + 1, T[2]], k * 2.399 + r() * 0.4, 1.35 - f * 1.75 + (r() - 0.5) * 0.3, lg * (0.86 + r() * 0.3), 5.6 + r() * 1.3, 0.12 + r() * 0.35, 'eventail', mul(vert, 0.72 + r() * 0.44)); } return;
    }
    var ns = o.nain ? 1 : E ? 1 : 4; for (k = 0; k < np; k++) {
      var se = k >= np - ns, j2 = k / (np - ns), jeune = k < 3, az = k * 2.399 + (r() - 0.5) * 0.5 + tj, el = se ? -0.7 - r() * 0.5 : jeune ? 1.38 - r() * 0.2 : 1.12 - j2 * (E ? 1.15 : 1.45) + (r() - 0.5) * 0.24, l2 = lg * (se ? 0.72 : jeune ? 0.66 : 0.84 + r() * 0.28), co = se ? mul(sec, 0.7 + r() * 0.35) : mul([vert[0] * (1 + 0.16 * j2), vert[1], vert[2] * (1 - 0.12 * j2)], (jeune ? 1.08 : 0.94 - 0.22 * j2) + (r() - 0.5) * 0.22);
      fronde([T[0] + Math.cos(az) * 0.5, T[1] + 1.2 - j2, T[2] + Math.sin(az) * 0.5], az, el, l2, (E ? 5.4 : 6) * g * (o.long ? o.long / 26 : 1) * (jeune ? 0.6 : 0.9 + r() * 0.2), (jeune ? 0.5 : (E ? 1.25 : 1.5) + r() * 0.5) * (se ? 0.45 : 1), (r() - 0.5) * 0.8, se ? 1.1 : jeune ? 0.75 : (E ? 0.25 : 0.42) + r() * 0.35, se || r() < 0.4 ? 'palmeB' : 'palme', co, S, (r() - 0.5) * 0.5);
    }
    if (!E && !o.nain && !petit) for (k = 0; k < 7; k++) { var an2 = tj + k * 1.1, R2 = 1.6 + r() * 0.7, no = C(['#7d8446', '#94703c', '#8a8a4a'][k % 3]); L.uni.boule(T[0] + Math.cos(an2) * R2, T[1] - 0.9 - r() * 1.6, T[2] + Math.sin(an2) * R2, 0.95, 1.15, 0.95, 6, 4, mul(no, 0.8 + r() * 0.3)); }
  };
  /* Plante basse ou arbuste : cartes piquées autour du pied, penchées vers l'extérieur ; aucune ne passe par le centre, donc pas de croix visible. */
  K.plante = function (x, h, z, w, ht, cas, graine, nb) {
    var r = alea(graine), q = uvCase(cas), n = nb || 5, a0 = r() * 6.3, k, l = L.feuille, ray = cas === 'herbe' || cas === 'grandes' ? 0.12 : 0.34; for (k = 0; k < n; k++) {
      var a = a0 + k * 6.283 / n + (r() - 0.5) * 0.7, ca = Math.cos(a), sa = Math.sin(a), px = x + ca * w * ray, pz = z + sa * w * ray, hw = w * (0.62 + r() * 0.3), hh = ht * (0.74 + r() * 0.38), pe = hh * (0.18 + r() * 0.3), tw = (r() - 0.5) * 0.9, tx = -Math.sin(a + tw), tz = Math.cos(a + tw), g = 0.78 + r() * 0.34, b = [g * 0.5, g * 0.5, g * 0.48], t = [g, g, g * 0.96], mi = r() < 0.5, u0 = mi ? q.u1 : q.u0, u1 = mi ? q.u0 : q.u1, I = l.s(px - tx * hw, h, pz - tz * hw, ca * 0.5, 0.8, sa * 0.5, u0, q.v0, b);
      l.s(px + tx * hw, h, pz + tz * hw, ca * 0.5, 0.8, sa * 0.5, u1, q.v0, b); l.s(px + tx * hw + ca * pe, h + hh, pz + tz * hw + sa * pe, ca * 0.4, 0.9, sa * 0.4, u1, q.v1, t); l.s(px - tx * hw + ca * pe, h + hh, pz - tz * hw + sa * pe, ca * 0.4, 0.9, sa * 0.4, u0, q.v1, t); l.tri(I, I + 1, I + 2); l.tri(I, I + 2, I + 3);
    }
  };
  /* Frange de palmes sèches autour d'un parasol de paille. */
  K.frange = function (x, h, z, ray, n, graine) { var r = alea(graine), k, l = L.feuille, q = uvCase('palmeB'); for (k = 0; k < n; k++) { var a = k / n * 6.283 + (r() - 0.5) * 0.2, d = 6.283 / n * 0.66, b = 3 + r() * 2.2, g = 0.6 + r() * 0.35, c = [1.25 * g, 0.98 * g, 0.62 * g], u = r() * 0.55 + 0.15, P = [[a + d, ray + 0.5, h - b], [a - d, ray + 0.5, h - b], [a - d, ray * 0.52, h + 3], [a + d, ray * 0.52, h + 3]].map(function (p) { return [x + Math.cos(p[0]) * p[1], p[2], z + Math.sin(p[0]) * p[1]]; }), I = l.p.length / 3, U0 = [[u, q.v0], [u + 0.14, q.v0], [u + 0.14, (q.v0 + q.v1) / 2], [u, (q.v0 + q.v1) / 2]]; P.forEach(function (p, i) { l.s(p[0], p[1], p[2], Math.cos(a) * 0.6, 0.75, Math.sin(a) * 0.6, U0[i][0], U0[i][1], c); }); l.tri(I, I + 1, I + 2); l.tri(I, I + 2, I + 3); } };
  var nT = 0; K.touffe = function (x, h, z, w, ht, fleurs, r) { var g = r() * 1e5; r(); r(); r(); K.plante(x, h, z, w, ht, typeof fleurs === 'string' ? fleurs : fleurs ? 'fleurs' : 'arbuste', 9100 + (g | 0) + nT++, 5); }; // quatre tirages pris à l'appelant, comme toujours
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
