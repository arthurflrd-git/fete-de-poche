/* Grand Thune City 3D — partie « ciel » : ciel, soleil et ombres, lune, étoiles, nuages, mer, horizon, pluie, orage.
 * Les couleurs du ciel, de la mer et du brouillard sont calculées en couleurs d'écran (sans tone mapping) : dans three r128
 * le brouillard est ajouté après l'encodage, donc ciel, mer et décor se fondent exactement dans la même teinte.
 * Fournit ctx.env, ctx.nuit, ctx.humide, ctx.soleil (direction de la lumière visible) et ctx.eclair (0-1).
 */
GTC3D.parties.ciel = function* (ctx) { // par étapes : « yield » rend la main à la page (chantier.js)
  'use strict';
  var THREE = ctx.THREE, scene = ctx.scene, renderer = ctx.renderer, camera = ctx.camera, V = ctx.V, T = ctx.T, MER = ctx.MER, Q = ctx.q;
  var CX = V.W * T / 2, CY = V.H * T / 2, PI = Math.PI;
  var calme = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lisse(a, b, v) { v = borne((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }

  /* ---------- palette selon l'heure (couleurs d'écran) ----------
   * heure, zénith, milieu, horizon, horizon côté soleil, nuage éclairé, nuage à l'ombre, mer profonde, mer claire,
   * lumière directe, ciel d'ambiance, sol d'ambiance, puis : force directe, force ambiance, exposition, halo du soleil */
  var CLES = [
    [0, '070B16', '0E1524', '212B3B', '2A3242', '2E3646', '151B28', '050B12', '112430', 'A9BEE0', '8394B4', '4A4440', 0.55, 0.9, 0.95, 0],
    [4.7, '070B16', '0E1524', '212B3B', '2A3242', '2E3646', '151B28', '050B12', '112430', 'A9BEE0', '8394B4', '4A4440', 0.48, 0.9, 0.95, 0],
    [5.7, '2A3F66', '63779A', 'B9A8A4', 'E8A77C', 'E8C0A8', '5A5C70', '12283A', '2E5660', 'FFC09A', 'A6B0C8', '665A52', 0.5, 0.9, 0.9, 0.5],
    [6.8, '3A639A', '7FA0C2', 'CFCBC4', 'F0C896', 'FFE6CC', '8C93A6', '1A4258', '4C8C8C', 'FFD2A0', 'B4C4DC', '7C6E60', 1.9, 0.75, 0.78, 0.85],
    [8.5, '33659E', '6E9AC4', 'C0D2DE', 'DEDCD2', 'FCF8F0', '8F9DB2', '16506A', '5CAAA0', 'FFEBD0', 'BCCDE4', '8C7C6A', 2.4, 0.76, 0.76, 0.6],
    [13, '2B5B96', '5D8CBC', 'B4CADA', 'C9D6DC', 'FDFCF9', '8E9FB5', '12506C', '64B6A6', 'FFF4E4', 'BDD0EA', '96846C', 2.6, 0.7, 0.72, 0.45],
    [16.5, '2E5D95', '638EBA', 'BACBD6', 'E0D6C4', 'FFF7EA', '8C99AE', '124C66', '60AC9C', 'FFE8C6', 'B8CAE4', '948066', 2.65, 0.74, 0.74, 0.6],
    [18.5, '325A90', '6E8FB6', 'C4C6C4', 'EFCC9A', 'FFECD2', '838A9E', '15465E', '5A9C90', 'FFD6A2', 'B8C6E0', '96806A', 2.8, 1.0, 0.9, 0.85],
    [19.6, '2C4878', '677A9E', 'CDB4A0', 'F5A661', 'F7C096', '66687E', '14344A', '46747A', 'FFB474', 'A8B4D0', '7C6854', 2.1, 0.95, 0.92, 1.05],
    [20.4, '1B2C4E', '3D5176', '8E8488', 'D2805A', 'A87C78', '363B52', '0D2234', '284854', 'E89A78', '8C9ABC', '584C48', 0.45, 0.9, 0.95, 0.5],
    [21.2, '070B16', '0E1524', '212B3B', '2A3242', '2E3646', '151B28', '050B12', '112430', 'A9BEE0', '8394B4', '4A4440', 0.5, 0.9, 0.95, 0],
    [24, '070B16', '0E1524', '212B3B', '2A3242', '2E3646', '151B28', '050B12', '112430', 'A9BEE0', '8394B4', '4A4440', 0.55, 0.9, 0.95, 0]
  ];
  /* Une région peut avoir son ciel : fiche.ambiance.ciel = lignes au même format, qui remplacent toute la table. */
  var NOMS = ['zen', 'mid', 'hor', 'glow', 'nl', 'ns', 'deep', 'clair', 'dir', 'hs', 'hg'];
  function decoder(t) {
    return t.map(function (c) {
      var o = { h: c[0], n: c.slice(12) };
      NOMS.forEach(function (k, i) { var n = parseInt(c[i + 1], 16); o[k] = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; });
      return o;
    });
  }
  var COMMUNES = decoder(CLES); function ambiance() { var a = V.region().ambiance; CLES = a && a.ciel ? decoder(a.ciel) : COMMUNES; } ambiance();
  var P = { n: [0, 0, 0, 0] }; NOMS.forEach(function (k) { P[k] = [0, 0, 0]; });
  function palette(h) {
    var i = 0; while (i < CLES.length - 2 && CLES[i + 1].h <= h) i++;
    var a = CLES[i], b = CLES[i + 1], k = borne((h - a.h) / (b.h - a.h), 0, 1), j, n;
    for (n = 0; n < NOMS.length; n++) for (j = 0; j < 3; j++) P[NOMS[n]][j] = a[NOMS[n]][j] + (b[NOMS[n]][j] - a[NOMS[n]][j]) * k;
    for (j = 0; j < 4; j++) P.n[j] = a.n[j] + (b.n[j] - a.n[j]) * k;
  }
  function griser(c, g, f, r, v, b) { // rapproche une couleur d'un gris bleuté (temps couvert)
    var l = (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) * f;
    c[0] += (l * r - c[0]) * g; c[1] += (l * v - c[1]) * g; c[2] += (l * b - c[2]) * g;
  }

  /* ---------- textures calculées ---------- */
  var pmrem = ctx.chantier.preparer(function () { return new THREE.PMREMGenerator(renderer); }, function (p) { return [p._blurMaterial]; }); // demandé d'abord : la carte graphique y travaille pendant qu'on peint le ciel
  var graine = 20261; function alea() { graine = (graine * 16807) % 2147483647; return graine / 2147483647; }
  function tex(data, n, m, clamp) {
    var t = new THREE.DataTexture(data, n, m, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = clamp ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = !clamp;
    if (!clamp) t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    t.needsUpdate = true; return t;
  }
  function bruitPeriodique(N, per, oct, out) { // bruit fractal qui se raccorde sur ses bords
    var amp = 1, x, y, o, i;
    for (i = 0; i < out.length; i++) out[i] = 0;
    for (o = 0; o < oct; o++, per *= 2, amp *= 0.52) {
      var g = new Float32Array(per * per), wx = new Float32Array(N), ix = new Int32Array(N);
      for (i = 0; i < g.length; i++) g[i] = alea();
      for (x = 0; x < N; x++) { var f = x * per / N, e = Math.floor(f); f -= e; ix[x] = e; wx[x] = f * f * f * (f * (f * 6 - 15) + 10); }
      for (y = 0; y < N; y++) {
        var y0 = ix[y] * per, y1 = ((ix[y] + 1) % per) * per, ky = wx[y];
        for (x = 0; x < N; x++) {
          var x0 = ix[x], x1 = (x0 + 1) % per, kx = wx[x], a = g[y0 + x0] + (g[y0 + x1] - g[y0 + x0]) * kx, b = g[y1 + x0] + (g[y1 + x1] - g[y1 + x0]) * kx;
          out[y * N + x] += (a + (b - a) * ky) * amp;
        }
      }
    }
  }
  function egaliser(src, out, canal) { // répartition uniforme : un seuil de 0,3 couvre 30 % du ciel
    var tri = Float32Array.from(src).sort(), n = 1024, lo = tri[0], hi = tri[tri.length - 1], lut = new Uint8Array(n + 1), j = 0, i;
    for (i = 0; i <= n; i++) { var v = lo + (hi - lo) * i / n; while (j < tri.length && tri[j] < v) j++; lut[i] = Math.round(j / tri.length * 255); }
    for (i = 0; i < src.length; i++) out[i * 4 + canal] = lut[Math.round((src[i] - lo) / (hi - lo) * n)];
  }
  function* texBruit() { // R : masses de nuages, V : volutes, B : filaments, A : grain fin
    var N = 512, d = new Uint8Array(N * N * 4), f = new Float32Array(N * N);
    bruitPeriodique(N, 5, 6, f); yield; egaliser(f, d, 0); yield;
    bruitPeriodique(N, 12, 5, f); yield; egaliser(f, d, 1); yield;
    bruitPeriodique(N, 7, 3, f); yield; egaliser(f, d, 2); yield;
    bruitPeriodique(N, 64, 3, f); yield; egaliser(f, d, 3); yield;
    return tex(d, N, N);
  }
  function* texVagues() { // somme de houles raccordables : pentes en R et V, hauteur en B
    var N = 256, sx = new Float32Array(N * N), sy = new Float32Array(N * N), h = new Float32Array(N * N), S = new Float32Array(N), C = new Float32Array(N), i, x, y, m = 0, mh = 0;
    for (i = 0; i < N; i++) { S[i] = Math.sin(i / N * 2 * PI); C[i] = Math.cos(i / N * 2 * PI); }
    for (i = 0; i < 54; i++) {
      if (i % 14 === 13) yield;
      var k = 2 + Math.pow(alea(), 1.5) * 30, a = 0.5 + (alea() - 0.5) * 3.4, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), kk = Math.hypot(kx, ky) || 1, A = 1 / Math.pow(kk, 1.15), ph = Math.floor(alea() * N);
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var q = (kx * x + ky * y + ph + N * 4096) % N, p = y * N + x;
        h[p] += S[q] * A; sx[p] += C[q] * A * kx; sy[p] += C[q] * A * ky;
      }
    }
    for (i = 0; i < h.length; i++) { m = Math.max(m, Math.abs(sx[i]), Math.abs(sy[i])); mh = Math.max(mh, Math.abs(h[i])); }
    var d = new Uint8Array(N * N * 4);
    for (i = 0; i < h.length; i++) { d[i * 4] = 127.5 + sx[i] / m * 127; d[i * 4 + 1] = 127.5 + sy[i] / m * 127; d[i * 4 + 2] = 127.5 + h[i] / mh * 127; d[i * 4 + 3] = 255; }
    return tex(d, N, N);
  }
  var MARGE = 16; // tuiles de mer autour de la ville dans la carte des côtes
  var LARGE, EST; function est() { LARGE = V.a('large') ? BetonLarge : null; EST = LARGE ? LARGE.ILE.x0 + LARGE.ILE.W + 8 - V.W : MARGE; } est(); // la carte s'étend à l'est jusqu'à l'île
  function terre(x, y) { // l'île a une côte arrondie, la ville suit ses tuiles
    if (LARGE && x > LARGE.X0 * T) { var u = x / T - LARGE.X0, v = y / T - LARGE.Y0; return LARGE.marge(u, v) > -0.36; }
    return V.tileAt(x, y) !== V.WATER;
  }
  function* texCote() { // distance à la terre : R sur 400 unités (hauts-fonds, reflets), V sur 60 (écume)
    var pas = V.W > 400 ? T : T / 2, nx = Math.ceil((V.W + MARGE + EST) * T / pas), ny = Math.ceil((V.H + MARGE * 2) * T / pas), f = new Float32Array(nx * ny), x, y, p, dg = pas * 1.414; // grand monde : deux fois moins fin
    for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) f[y * nx + x] = terre((x + 0.5) * pas - MARGE * T, (y + 0.5) * pas - MARGE * T) ? 0 : 9999;
    yield;
    function passe(p, a, da) { if (f[a] + da < f[p]) f[p] = f[a] + da; }
    for (y = 1; y < ny; y++) for (x = 1; x < nx - 1; x++) { p = y * nx + x; passe(p, p - 1, pas); passe(p, p - nx, pas); passe(p, p - nx - 1, dg); passe(p, p - nx + 1, dg); }
    for (y = ny - 2; y >= 0; y--) for (x = nx - 2; x > 0; x--) { p = y * nx + x; passe(p, p + 1, pas); passe(p, p + nx, pas); passe(p, p + nx + 1, dg); passe(p, p + nx - 1, dg); }
    yield;
    var d = new Uint8Array(nx * ny * 4);
    for (p = 0; p < f.length; p++) { var v = Math.max(0, f[p] - pas / 2); d[p * 4] = Math.min(255, v / 400 * 255); d[p * 4 + 1] = Math.min(255, v / 60 * 255); d[p * 4 + 3] = 255; }
    for (x = 0; x < nx; x++) { d[x * 4] = d[x * 4 + 1] = 255; p = ((ny - 1) * nx + x) * 4; d[p] = d[p + 1] = 255; }
    for (y = 0; y < ny; y++) { p = y * nx * 4; d[p] = d[p + 1] = 255; p += (nx - 1) * 4; d[p] = d[p + 1] = 255; }
    return tex(d, nx, ny, true);
  }

  /* ---------- uniformes partagés par tous les shaders du ciel ---------- */
  function v3() { return { value: new THREE.Vector3() }; }
  function f1(v) { return { value: v || 0 }; }
  var U = {
    uZen: v3(), uMid: v3(), uHor: v3(), uGlow: v3(), uNl: v3(), uNs: v3(), uDeep: v3(), uClair: v3(), uSolC: v3(), uDirC: v3(), uAmb: v3(),
    uSol: v3(), uSolH: { value: new THREE.Vector2(1, 0) }, uLune: v3(), uLum: v3(), uVel: v3(),
    uHalo: f1(), uDisque: f1(), uLuneK: f1(), uBrume: f1(), uDens: f1(), uNuit: f1(), uCouv: f1(), uGris: f1(), uFlash: f1(), uT: f1(), uExpo: f1(1), uPluie: f1(), uTp: f1(),
    uVent: { value: new THREE.Vector2() }, uEclairD: v3(),
    uBruit: { value: yield* texBruit() }, uVagues: { value: yield* texVagues() }, uCote: { value: yield* texCote() },
    uCoteR: { value: new THREE.Vector4() }, uCentre: { value: new THREE.Vector2(CX, CY) } // centre de la ville : l'horizon l'entoure
  };
  function cadrerCote() { U.uCoteR.value.set(MARGE * T, MARGE * T, 1 / ((V.W + MARGE + EST) * T), 1 / ((V.H + MARGE * 2) * T)); } cadrerCote();
  var COMMUN = [
    'precision highp float;',
    'uniform vec3 uZen,uMid,uHor,uGlow,uNl,uNs,uDeep,uClair,uSolC,uDirC,uAmb,uSol,uLune,uLum,uEclairD;',
    'uniform vec2 uSolH,uVent; uniform vec4 uCoteR;',
    'uniform float uHalo,uDisque,uLuneK,uBrume,uDens,uNuit,uCouv,uGris,uFlash,uT,uExpo,uPluie;',
    'uniform sampler2D uBruit,uVagues,uCote;',
    'vec3 cielBase(vec3 d){',
    '  float y=max(d.y,0.); float s=clamp(dot(normalize(d.xz+vec2(1e-5)),uSolH)*.5+.5,0.,1.); s=pow(s,2.4);',
    '  vec3 ho=mix(uHor,uGlow,s); float y2=y*(1.-.42*s*uHalo*.8);',
    '  vec3 c=mix(ho,uMid,smoothstep(-.02,.34,y2)); c=mix(c,uZen,smoothstep(.14,.95,y2));',
    '  c=mix(c,ho,clamp(uBrume*exp(-y*(7.-5.6*uBrume)),0.,1.));',
    '  float sd=clamp(dot(d,uSol),0.,1.); c+=uSolC*uHalo*(pow(sd,7.)*.13+pow(sd,70.)*.2)*(1.-c*.55);',
    '  c+=vec3(.5,.62,.95)*uLuneK*pow(max(dot(d,uLune),0.),40.)*.11;',
    '  return c+uFlash*vec3(.36,.38,.5)*(.35+.65*pow(max(dot(d,uEclairD),0.),3.));',
    '}',
    'float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}'
  ].join('\n') + '\n';
  function mat(vs, fs, o) {
    var m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: COMMUN + fs, fog: false, toneMapped: false });
    for (var k in o || {}) m[k] = o[k]; return m;
  }
  function poser(geo, m, ordre) { var o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = ordre; o.matrixAutoUpdate = false; scene.add(o); return o; }

  /* ---------- dôme ---------- */
  var VS_CIEL = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }';
  var FS_CIEL = [
    'varying vec3 vD;',
    'void main(){',
    '  vec3 d=normalize(vD); vec3 c=cielBase(d); float sd=clamp(dot(d,uSol),0.,1.);',
    '  if(d.y>0.){',
    '    float clar=1.-uGris;',
    '    if(uNuit>.55){',                                           // étoiles et voie lactée
    '      vec3 p=d*62.; vec3 ce=floor(p); vec3 r=fract(sin(vec3(dot(ce,vec3(127.1,311.7,74.7)),dot(ce,vec3(269.5,183.3,246.1)),dot(ce,vec3(113.5,271.9,124.6))))*43758.5453);',
    '      float e=length(fract(p)-(.25+.5*r)); float b=step(.72,r.x)*(.35+1.1*r.y*r.y*r.y); float sc=.7+.3*sin(uT*(1.5+3.*r.z)+r.y*40.);',
    '      float st=smoothstep(.13,.02,e)*b*sc; vec3 tc=mix(vec3(.72,.83,1.),vec3(1.,.87,.72),r.z);',
    '      float vl=dot(d,normalize(vec3(.55,.35,-.75))); vec2 q=vec2(atan(d.x,d.z)*.32,d.y*.5); float bande=exp(-vl*vl*16.)*texture2D(uBruit,q*1.1).r*(.35+.65*texture2D(uBruit,q*2.3).g);',
    '      c+=(st*tc+bande*vec3(.17,.15,.27))*smoothstep(.55,1.,uNuit)*clar*smoothstep(.02,.3,d.y);',
    '    }',
    '    float disq=smoothstep(uDisque-.00022,uDisque+.00012,sd); vec3 dc=mix(uSolC,vec3(1.,.97,.86),.55);',
    '    c=mix(c,dc,disq*min(1.,uHalo*1.6)*(1.-.97*uGris)); c+=uSolC*pow(sd,900.)*.55*uHalo*clar;',
    '    float ld=dot(d,uLune);',                                   // lune
    '    if(uLuneK>.01&&ld>.99){ vec3 lx=normalize(cross(vec3(0.,1.,0.),uLune)),ly=cross(uLune,lx); vec2 q=vec2(dot(d,lx),dot(d,ly))/.034; float r=length(q);',
    '      float cr=texture2D(uBruit,q*.13+.31).g*.6+texture2D(uBruit,q*.3+.7).r*.4; float z=sqrt(max(0.,1.-r*r)); float ph=smoothstep(-.35,.55,dot(vec3(q,z),normalize(vec3(-.62,.35,.7))));',
    '      vec3 lc=mix(vec3(.62,.67,.8),vec3(1.,.985,.93),smoothstep(.25,.7,cr))*(.14+.86*ph); c=mix(c,lc,smoothstep(1.,.95,r)*uLuneK*(1.-.92*uGris)); }',
    '    vec2 p=d.xz/(d.y+.13); vec2 v=uVent;',                      // nuages : deux couches
    '    float ci=texture2D(uBruit,p*vec2(.03,.085)+v*.5).b*.6+texture2D(uBruit,p*vec2(.07,.21)+v*.7).g*.4;',
    '    float ca=smoothstep(.56,.95,ci)*.4*(1.-.7*uGris)*smoothstep(.03,.2,d.y); c=mix(c,mix(uNl,c,.25)+uSolC*pow(sd,10.)*.16*uHalo,ca);',
    // cumulus : masses à bords découpés, cœur ombré, face au soleil éclairée
    '    vec2 v2=v*1.7; float a=texture2D(uBruit,p*.055+v).r, b2=texture2D(uBruit,p*.16+v2).g, b3=texture2D(uBruit,p*.47+v2*1.6).g, b4=texture2D(uBruit,p*1.21+v2*2.3).a;',
    '    float n=a*.62+b2*.26+b3*.12+(b4-.5)*.05; vec2 so=uSolH*(.3+.3*(1.-uSol.y)); float a2=texture2D(uBruit,(p-so)*.055+v).r*.62+texture2D(uBruit,(p-so*.55)*.16+v2).g*.26+.06;',
    '    float seuil=1.04-uCouv*1.02; float de=smoothstep(seuil-.015,seuil+.14,n); float coeur=smoothstep(seuil+.05,seuil+.32,n);',
    '    float ec=clamp(.86-(a2-n)*2.3-coeur*.62+(b3-.5)*.5+(b4-.5)*.16,0.,1.); ec=mix(ec,.25+.6*b2+(b3-.5)*.3,uGris*.75);',
    '    vec3 nu=mix(uNs,uNl,ec); nu+=uSolC*uHalo*pow(sd,9.)*(1.-coeur*.8)*.34*clar; nu+=uFlash*vec3(.45,.47,.6)*(.3+ec)*(.3+.7*pow(max(dot(d,uEclairD),0.),4.));',
    '    nu=mix(nu,c,.5*(1.-smoothstep(.03,.34,d.y))); c=mix(c,nu,de*smoothstep(.02,.16,d.y)*(1.-.75*uBrume)*.97);',
    // tours de cumulus posées sur l'horizon : base plate, sommet en chou-fleur (biais -16 : pas de couture là où l'angle reboucle)
    '    if(d.y<.34&&uGris<.95){ float az=atan(d.x,d.z)*.15915494; vec2 q=vec2(az*3.+v.x*.6,d.y*2.1);',
    '      float m=texture2D(uBruit,vec2(az*2.+v.x*.35,.37),-16.).r; float pr=smoothstep(.62-uCouv*.55,1.-uCouv*.35,m);',
    '      if(pr>0.){ float o1=texture2D(uBruit,q,-16.).g, o2=texture2D(uBruit,q*3.+.3,-16.).g, o3=texture2D(uBruit,q*vec2(8.,8.)+.7,-16.).a;',
    '        float bouf=o1*.62+o2*.29+o3*.09; float h=(d.y-.028)/(.035+.2*pr*pr); float f=pr*1.15-h+(bouf-.5)*1.5;',
    '        float t=smoothstep(.22,.4,f)*smoothstep(.022,.036,d.y+(o2-.5)*.008);',
    '        if(t>0.){ vec2 ds=vec2(sign(uSol.x*d.z-uSol.z*d.x)*.02,.045); float s1=texture2D(uBruit,q+ds,-16.).g*.62+texture2D(uBruit,(q+ds)*3.+.3,-16.).g*.29+o3*.09;',
    '          float lu=clamp(.3+h*.55+(bouf-s1)*2.6+(1.-smoothstep(.3,.9,f))*.18,0.,1.); vec3 cu=mix(uNs,uNl,lu)+uSolC*uHalo*pow(sd,6.)*(1.-smoothstep(.3,.8,f))*.3;',
    '          cu=mix(cu,c,.46-.3*smoothstep(.03,.2,d.y)); c=mix(c,cu,t*(1.-uGris)*(1.-.8*uBrume)); } } }',
    '  }',
    '  c+=(grain(gl_FragCoord.xy)-.5)/170.; gl_FragColor=vec4(c,1.);',
    '}'].join('\n');
  poser(new THREE.BoxBufferGeometry(2, 2, 2), mat(VS_CIEL, FS_CIEL, { side: THREE.BackSide, depthWrite: false }), 1000);

  /* ---------- mer ---------- */
  function geoMer(A, R) { // A secteurs, R anneaux serrés près de la caméra, larges au loin
    var pos = new Float32Array((A * R + 1) * 3), idx = [], i, j, p = 3;
    for (j = 0; j < R; j++) { var r = 7 * Math.pow(8850 / 7, j / (R - 1)); for (i = 0; i < A; i++, p += 3) { var a = i / A * 2 * PI; pos[p] = Math.cos(a) * r; pos[p + 2] = Math.sin(a) * r; } }
    for (i = 0; i < A; i++) idx.push(0, 1 + (i + 1) % A, 1 + i);
    for (j = 0; j < R - 1; j++) for (i = 0; i < A; i++) { var k = (i + 1) % A, b = 1 + j * A, c = b + A; idx.push(b + i, b + k, c + i, b + k, c + k, c + i); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  }
  var VS_MER = [
    'precision highp float; uniform float uT,uPluie; uniform sampler2D uCote; uniform vec4 uCoteR; varying vec3 vP; varying float vH;',
    'void main(){ vec3 p=position; p.xz+=cameraPosition.xz; float r=length(position.xz); vec4 co=texture2D(uCote,(p.xz+uCoteR.xy)*uCoteR.zw);',
    '  float h=sin(p.x*.031+p.z*.012+uT*1.1)*.5+sin(p.z*.041-p.x*.017+uT*1.37)*.32+sin(p.x*.071+p.z*.063-uT*1.9)*.2;',
    '  vH=h; p.y=' + MER.toFixed(1) + '+h*(1.+.8*uPluie)*(1.-smoothstep(160.,520.,r))*(.3+.7*co.r); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }'].join('\n');
  var FS_MER = [
    'varying vec3 vP; varying float vH;',
    'void main(){',
    '  vec3 w=vP-cameraPosition; float D=length(w); vec3 v=w/D; vec2 p=vP.xz; vec4 co=texture2D(uCote,(p+uCoteR.xy)*uCoteR.zw); float large=.55+.45*co.r;',
    '  vec3 t1=texture2D(uVagues,p*.0019+uT*vec2(.007,.005)).xyz, t2=texture2D(uVagues,p.yx*.0071+uT*vec2(-.016,.019)).xyz, t3=texture2D(uVagues,p*.027+uT*vec2(.05,-.031)).xyz, t4=texture2D(uVagues,p.yx*.079+uT*vec2(-.11,.09)).xyz;',
    '  float pr=1.-smoothstep(120.,1500.,D); vec2 s=(t1.xy-.5)*.42+(t2.yx-.5)*.62+(t3.xy-.5)*(.2+.5*pr)+(t4.yx-.5)*.42*pr*pr;',
    '  s*=large*(1.+.7*uPluie)*(1.-.45*smoothstep(500.,5000.,D)); vec3 n=normalize(vec3(-s.x,1.,-s.y));',
    '  float nv=clamp(dot(n,-v),0.,1.); float F=.025+.975*pow(1.-nv,5.); F=min(F,.6-.16*smoothstep(.1,.5,uSol.y));',
    '  vec3 r=reflect(v,n); r.y=abs(r.y)+.03+.2*(1.-nv)*(1.-.75*uHalo*smoothstep(.35,.05,uSol.y)); r=normalize(r); vec3 re=cielBase(r);',
    '  vec2 q=r.xz/(r.y+.3); float nn=texture2D(uBruit,q*.052+uVent).r*.72+texture2D(uBruit,q*.15+uVent*1.7).g*.28; re=mix(re,mix(uNs,uNl,.65),smoothstep(.95-uCouv,1.35-uCouv,nn)*(.6-.3*uGris)*smoothstep(0.,.25,r.y));',
    '  float bord=1.-co.r; vec3 eau=mix(uDeep,uClair,clamp(bord*bord*.86+.05+(t1.z-.5)*.22+(t2.z-.5)*.2*pr+vH*.05,0.,1.)); eau+=uClair*max(0.,t2.z*.7+t3.z-.98)*.45*pr;',
    '  eau=mix(eau,uClair*vec3(1.08,1.05,.9)+vec3(.09,.075,.035)*(1.-uNuit),smoothstep(.2,.02,co.r)*.55);',
    '  vec3 c=mix(eau,re,F);',
    // chemin de lumière du soleil ou de la lune, avec paillettes
    '  vec3 L=uLum; vec3 h=normalize(L-v); float nh=clamp(dot(normalize(vec3(-s.x*1.25,1.,-s.y*1.25)),h),0.,1.); float force=max(uHalo*(1.-uGris),uLuneK*.55*(1.-uGris));',
    '  float net=pr*smoothstep(.02,.16,-v.y); float gr=mix(.45,smoothstep(.5,.7,t3.z*.45+t4.z*.55),net); float gl=(pow(nh,90.)*.22+pow(nh,420.)*.8)*(.12+1.4*gr); vec2 hv=normalize(v.xz+1e-5); float al=clamp(dot(hv,normalize(L.xz+1e-5)),0.,1.);',
    '  float voie=pow(al,260.)*(.12+gr)*smoothstep(.5,.05,L.y)*pow(1.-nv,2.)*.8;',
    '  vec3 lc=mix(uSolC,vec3(.72,.82,1.),step(uHalo,.02)); c+=lc*min(gl+voie,1.1)*force*(1.-c*.45);',
    // écume et clapot le long des quais
    '  float ec=co.g; float bn=texture2D(uBruit,p*.012+uT*.01).g; float l1=smoothstep(.16,.0,abs(ec-.18-.1*sin(uT*.7+bn*5.)))*smoothstep(.42,.75,bn)+smoothstep(.12,0.,ec)*(.35+.5*bn);',
    '  float mou=smoothstep(.83,.93,t2.z*.55+t3.z*.45)*(.12+.6*uPluie)*pr*large; float ro=fract(co.r*5.4+uT*.16+bn*.7); mou=max(mou,smoothstep(.72,.93,ro)*(1.-smoothstep(.93,1.,ro))*smoothstep(.34,.06,co.r)*smoothstep(.25,.65,bn+(t3.z-.5)*.8)*(1.-smoothstep(900.,2600.,D))*.9); vec3 ecu=mix(uNl,vec3(1.),.35)*(1.-.55*uNuit); c=mix(c,ecu,clamp(l1*.5+mou,0.,.75));',
    // lumières de la ville qui dansent sur l'eau la nuit
    '  if(uNuit>.02){ float br=exp(-co.r*4.2)*step(co.r,.995); float ba=texture2D(uBruit,p*.0045+s*.02).r; vec3 ne=mix(vec3(1.,.66,.34),mix(vec3(1.,.82,.58),vec3(.66,.8,.95),smoothstep(.55,.7,ba)),smoothstep(.35,.55,ba));',
    '    c+=ne*br*uNuit*(.1+.5*smoothstep(.52,.8,t2.z*.5+t3.z*.5))*(.35+.65*F); }',
    '  if(uPluie>.02&&D<420.){ vec2 g=p*.09; vec2 ce=floor(g); float a=grain(ce); float ph=fract(uT*1.6+a*7.); float ro=length(fract(g)-.5-.25*(vec2(a,fract(a*17.))-.5)); c+=uNl*.3*uPluie*smoothstep(.06,0.,abs(ro-ph*.42))*(1.-ph)*(1.-D/420.); }',
    '  vec3 hd=normalize(vec3(v.x,0.,v.z)); float x=D*uDens; float f=1.-exp(-x*x); f=max(f,smoothstep(6200.,8700.,D)); c=mix(c,cielBase(hd),f);',
    '  c+=(grain(gl_FragCoord.xy)-.5)/200.; gl_FragColor=vec4(c,1.);',
    '}'].join('\n');
  var mer = poser(geoMer(72, 46), mat(VS_MER, FS_MER), 900), mersG = [geoMer(48, 28), mer.geometry];

  /* ---------- horizon : îles, ville lointaine, pont ---------- */
  function horizon() {
    var pos = [], nor = [], col = [], dat = [];
    function tri(a, b, c, na, nb, nc, ca, cb, cc, da, db, dc) { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); nor.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]); col.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]); dat.push(da[0], da[1], da[2], db[0], db[1], db[2], dc[0], dc[1], dc[2]); }
    function quad(a, b, c, d, n, co, g, u, v) { var o = g * 1; tri(a, b, c, n, n, n, co, co, co, [o, 0, 0], [o, u, 0], [o, u, v]); tri(a, c, d, n, n, n, co, co, co, [o, 0, 0], [o, u, v], [o, 0, v]); }
    /* Boîte orientée entre deux points (section l × e), genre : 1 immeuble, 2 pont éclairé, 3 balise. */
    function poutre(ax, ay, az, bx, by, bz, l, e, co, g) {
      var dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz); dx /= L; dy /= L; dz /= L;
      var px = -dz, pz = dx, pl = Math.hypot(px, pz), py = 0; if (pl < 0.01) { px = 1; pz = 0; pl = 1; } px /= pl; pz /= pl;
      var qx = dy * pz - dz * py, qy = dz * px - dx * pz, qz = dx * py - dy * px, s = [[1, 1], [-1, 1], [-1, -1], [1, -1]], i;
      for (i = 0; i < 4; i++) {
        var u = s[i], w = s[(i + 1) % 4];
        var p0 = [ax + px * u[0] * l + qx * u[1] * e, ay + py + qy * u[1] * e, az + pz * u[0] * l + qz * u[1] * e], p1 = [ax + px * w[0] * l + qx * w[1] * e, ay + qy * w[1] * e, az + pz * w[0] * l + qz * w[1] * e];
        var nx = px * (u[0] + w[0]) / 2 + qx * (u[1] + w[1]) / 2, ny = qy * (u[1] + w[1]) / 2, nz = pz * (u[0] + w[0]) / 2 + qz * (u[1] + w[1]) / 2;
        var P2 = [p1[0] + dx * L, p1[1] + dy * L, p1[2] + dz * L], P3 = [p0[0] + dx * L, p0[1] + dy * L, p0[2] + dz * L];
        tri(p0, p1, P2, [nx, ny, nz], [nx, ny, nz], [nx, ny, nz], co, co, co, [g, 0, 0], [g, 0, 1], [g, L, 1]); tri(p0, P2, P3, [nx, ny, nz], [nx, ny, nz], [nx, ny, nz], co, co, co, [g, 0, 0], [g, L, 1], [g, L, 0]);
      }
    }
    function polaire(deg, r) { var a = deg * PI / 180; return [C0.x + Math.cos(a) * r, C0.y + Math.sin(a) * r]; }
    var SABLE = [0.78, 0.68, 0.5], HERBE = [0.25, 0.42, 0.24], FORET = [0.13, 0.27, 0.19], ROCHE = [0.42, 0.37, 0.36];
    function mel(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
    /* Île : grille ovale tournée vers la ville, crêtes par somme de bosses. L largeur, E épaisseur, H hauteur. */
    function ile(deg, r, L, E, H, tours) {
      var c = polaire(deg, r), a = deg * PI / 180 + PI / 2, ca = Math.cos(a), sa = Math.sin(a), NX = 64, NZ = 16, b = [], i, j, k, pts = [], ns = [], hs = [];
      for (i = 0; i < (tours ? 5 : 11); i++) b.push([(alea() - 0.5) * 1.5, (alea() - 0.5) * 0.9, 0.2 + alea() * 0.3, 0.3 + alea() * 0.7]);
      var ph = alea() * 9;
      function haut(u, v) {
        var bo = 1 - Math.pow(Math.abs(u), 2.6) - Math.pow(Math.abs(v), 2.2) * (1.16 + 0.16 * Math.sin(u * 7 + ph)); if (bo <= 0) return -14;
        var h = 0, m; for (m = 0; m < b.length; m++) { var dx = (u - b[m][0]) / b[m][2], dy = (v - b[m][1]) / (b[m][2] * 2.4), pic = Math.sqrt(dx * dx + dy * dy + 0.05); h = Math.max(h, b[m][3] * Math.exp(-pic * 1.5) * 1.25) + b[m][3] * 0.13 * Math.exp(-dx * dx - dy * dy); }
        h *= 0.8 + 0.12 * Math.sin(u * 31 + v * 9 + ph) * Math.sin(u * 17 - v * 13) + 0.07 * Math.sin(u * 43 + v * 17 + ph * 2); return -9 + Math.min(1, bo * 5) * (9 + H * h * Math.min(1, bo * 1.7));
      }
      for (j = 0; j <= NZ; j++) for (i = 0; i <= NX; i++) { var u = i / NX * 2.04 - 1.02, v = j / NZ * 2.04 - 1.02, h = haut(u, v); hs.push(h); pts.push([c[0] + ca * u * L + sa * v * E, h, c[1] + sa * u * L - ca * v * E]); }
      for (j = 0; j <= NZ; j++) for (i = 0; i <= NX; i++) { var o = j * (NX + 1), gx = (hs[o + Math.min(NX, i + 1)] - hs[o + Math.max(0, i - 1)]) / (4.08 * L / NX), gz = (hs[Math.min(NZ, j + 1) * (NX + 1) + i] - hs[Math.max(0, j - 1) * (NX + 1) + i]) / (4.08 * E / NZ); var nx = -(ca * gx + sa * gz), nz = -(sa * gx - ca * gz), nl = Math.hypot(nx, 1, nz); ns.push([nx / nl, 1 / nl, nz / nl]); }
      function teinte(p, n) { var y = p[1], s = 1 - n[1]; return y < 8 ? SABLE : mel(mel(HERBE, FORET, borne(y / 90, 0, 1)), ROCHE, borne(s * 2.6 - 0.55 + y / 900, 0, 0.9)); }
      for (j = 0; j < NZ; j++) for (i = 0; i < NX; i++) {
        k = j * (NX + 1) + i; var q = [k, k + 1, k + NX + 2, k + NX + 1]; if (hs[q[0]] < -12 && hs[q[1]] < -12 && hs[q[2]] < -12 && hs[q[3]] < -12) continue;
        var A = pts[q[0]], B = pts[q[1]], C = pts[q[2]], D = pts[q[3]], Z = [0, -1, 0];
        tri(A, B, C, ns[q[0]], ns[q[1]], ns[q[2]], teinte(A, ns[q[0]]), teinte(B, ns[q[1]]), teinte(C, ns[q[2]]), Z, Z, Z); tri(A, C, D, ns[q[0]], ns[q[2]], ns[q[3]], teinte(A, ns[q[0]]), teinte(C, ns[q[2]]), teinte(D, ns[q[3]]), Z, Z, Z);
      }
      if (!tours) return;
      var TT = [[0.36, 0.42, 0.52], [0.5, 0.46, 0.5], [0.3, 0.36, 0.44], [0.56, 0.5, 0.46], [0.4, 0.34, 0.42]];
      for (i = 0; i < tours; i++) { // ville lointaine : plus haute au centre, sommets variés
        var tu = (alea() + alea() + alea()) / 1.5 - 1, tv = (alea() - 0.5) * 0.9, hh = haut(tu, tv); if (hh < 2) continue;
        var W2 = 24 + alea() * 34, D2 = 24 + alea() * 30, HH = (70 + alea() * 170) + 430 * Math.exp(-tu * tu * 9) * alea() * alea() + 60 * Math.exp(-Math.pow((tu - 0.45) * 6, 2)), co = TT[i % 5], x0 = c[0] + ca * tu * L + sa * tv * E, z0 = c[1] + sa * tu * L - ca * tv * E;
        bloc(x0, hh - 8, z0, W2, HH, D2, ca, sa, co);
        if (HH > 210) { bloc(x0, hh - 8 + HH, z0, W2 * 0.62, HH * 0.16, D2 * 0.62, ca, sa, co); if (i % 2) { poutre(x0, hh + HH, z0, x0, hh + HH * 1.34, z0, 3.2, 3.2, [0.5, 0.5, 0.55], 0); bloc(x0, hh + HH * 1.34, z0, 6, 9, 6, ca, sa, [1, 0.2, 0.15], 3); } }
      }
    }
    function bloc(x, y, z, w, h, d, ca, sa, co, g) {
      g = g || 1; var P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(function (p) { return [x + ca * p[0] + sa * p[1], z + sa * p[0] - ca * p[1]]; }), i;
      for (i = 0; i < 4; i++) { var a = P[i], b = P[(i + 1) % 4], nx = b[1] - a[1], nz = a[0] - b[0], l = Math.hypot(nx, nz), sx = (a[0] + b[0]) / 2 - x, sz = (a[1] + b[1]) / 2 - z, s = nx * sx + nz * sz < 0 ? -1 : 1; quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], [nx / l * s, 0, nz / l * s], co, g, l + i * 1000, h); }
      quad([P[0][0], y + h, P[0][1]], [P[1][0], y + h, P[1][1]], [P[2][0], y + h, P[2][1]], [P[3][0], y + h, P[3][1]], [0, 1, 0], mel(co, [0.3, 0.3, 0.34], 0.5), g === 3 ? 3 : 0, 0, 0);
    }
    ile(211, 4750, 1250, 330, 60, 170);                                  // Cap lointain et ses tours
    ile(152, 4700, 1150, 420, 520); ile(133, 5300, 900, 300, 330);
    ile(248, 5200, 1000, 340, 420); ile(272, 4600, 560, 230, 210); ile(299, 5400, 1300, 420, 610);
    ile(334, 4700, 620, 240, 260); ile(6, 5300, 1100, 380, 470); ile(38, 4900, 700, 260, 240); ile(67, 5450, 1250, 400, 560); ile(101, 4800, 560, 220, 190);
    /* Pont des Trois Voiles : trois pylônes en forme de voile (deux jambes qui se rejoignent, mât penché), câbles et suspentes. */
    (function pont() {
      var a = polaire(196, 4480), b = polaire(161, 4480), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux, TAB = 74;
      var CR = [0.8, 0.78, 0.74], CA = [0.16, 0.44, 0.48], i, k, s;
      function pt(d, h, l) { return [a[0] + ux * d + nx * l, h, a[1] + uz * d + nz * l]; }
      function barre(p, q, l, e, co, g) { poutre(p[0], p[1], p[2], q[0], q[1], q[2], l, e, co, g); }
      barre(pt(-120, TAB, 0), pt(L + 120, TAB, 0), 34, 7, CR, 2);
      var X = [L * 0.17, L * 0.5, L * 0.83], HP = [430, 560, 430], pts = [[-60, TAB]];
      for (i = 0; i < 3; i++) {
        var x = X[i], h = HP[i];
        barre(pt(x - 58, -20, 0), pt(x, h * 0.72, 0), 15, 13, CA, 0); barre(pt(x + 58, -20, 0), pt(x, h * 0.72, 0), 15, 13, CA, 0);
        barre(pt(x, h * 0.7, 0), pt(x, h, 0), 12, 11, CA, 0); barre(pt(x - 34, TAB + 70, 0), pt(x + 34, TAB + 70, 0), 12, 8, CA, 0);
        bloc(a[0] + ux * x, -14, a[1] + uz * x, 95, 26, 52, ux, uz, [0.5, 0.48, 0.48], 4); bloc(a[0] + ux * x, h, a[1] + uz * x, 8, 13, 8, ux, uz, [1, 0.2, 0.15], 3);
        pts.push([x, h - 14]);
      }
      pts.push([L + 60, TAB]);
      for (i = 0; i < pts.length - 1; i++) { // câble en chaînette entre deux appuis
        var p = pts[i], q = pts[i + 1], n = 22, bord = i === 0 || i === pts.length - 2, der = null;
        for (k = 0; k <= n; k++) {
          s = k / n; var d = p[0] + (q[0] - p[0]) * s, bas = bord ? 0.16 : 1, yc = p[1] + (q[1] - p[1]) * s - 4 * s * (1 - s) * ((p[1] + q[1]) / 2 - TAB - 26) * bas; if (yc < TAB) yc = TAB;
          var c = pt(d, yc, 0); if (der) barre(der, c, 5, 5, CR, 5); der = c;
          if (k % 2 === 1 && yc > TAB + 24) barre(pt(d, TAB, 0), c, 1.9, 1.9, CR, 0);
        }
      }
      for (i = 0; i < 9; i++) barre(pt(L * (i + 0.5) / 9, -20, 0), pt(L * (i + 0.5) / 9, TAB, 0), 7, 7, CR, 0);
    })();
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dat, 3)); return g;
  }
  var VS_HOR = 'attribute vec3 color,aD; varying vec3 vP,vN,vC,vD; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; vC=color; vD=aD; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }';
  var FS_HOR = [
    'varying vec3 vP,vN,vC,vD; uniform vec2 uCentre;',
    'void main(){',
    '  vec3 w=vP-cameraPosition; float D=length(w); vec3 v=w/D, n=normalize(vN), a=vC, em=vec3(0.); float g=floor(vD.x+.5);',
    '  if(g<.5&&vD.y<-.5){ vec2 m=vec2(atan(vP.x-uCentre.x,vP.z-uCentre.y)*4700.+vP.y*.25,vP.y*1.15+length(vP.xz-uCentre)*.35); float b=texture2D(uBruit,m*.0011).g, b2=texture2D(uBruit,m*.0043).r; float b3=texture2D(uBruit,m*.0105).g; a=mix(a,vec3(.12,.25,.17),smoothstep(.45,.75,b2*.6+b*.4)*smoothstep(330.,120.,vP.y)*step(9.,vP.y)*.8); a*=.5+.4*b+.35*b2+.3*b3; n=normalize(n+vec3(b-.5+(b3-.5)*.7,(b2-.5)*.4,b2-.5)*.8);',
    '    vec2 q=vec2(atan(vP.x-uCentre.x,vP.z-uCentre.y)*200.,vP.y/13.),ce=floor(q); em=vec3(1.,.74,.42)*step(.93,grain(ce))*smoothstep(.45,.15,length((fract(q)-.5)*vec2(1.,1.)))*smoothstep(150.,20.,vP.y)*step(8.,vP.y)*1.3; }',
    '  if(g==1.){ vec2 q=vec2(mod(vD.y,1000.)/15.,vD.z/21.); vec2 ce=floor(q),fr=fract(q); float r=grain(ce+floor(vD.y/1000.)*7.+floor(vC.r*90.)); float fe=step(.2,fr.x)*step(.3,fr.y); a=mix(a,a*.55+uMid*.25,fe*.7); em=mix(vec3(1.,.74,.42),vec3(.6,.82,1.),step(.8,fract(r*13.)))*fe*step(.6,r)*(.3+.6*fract(r*7.)); }',
    '  if(g==2.){ float l=fract(vD.y/60.); em=vec3(1.,.76,.42)*(.3+.9*smoothstep(.34,.1,abs(l-.5))); }',
    '  if(g==5.) em=vec3(.55,.85,1.)*.85;',
    '  if(g==3.) em=vec3(1.,.16,.1)*(.35+.95*step(.45,fract(uT*.55+vP.x*.0007)));',
    '  float di=max(dot(n,uLum),0.); vec3 l=pow(a,vec3(2.2))*(uAmb*(.62+.38*n.y)+uDirC*di)*uExpo*1.2; vec3 c=pow(l/(1.+l*.35),vec3(.4545));',
    '  float x=D*uDens; float f=1.-exp(-x*x); f=clamp(f+.1*exp(-max(vP.y,0.)*.03),0.,1.); vec3 d2=normalize(vec3(v.x,max(v.y,0.),v.z)); c=mix(c,cielBase(d2),f);',
    '  float nt=g==3.?max(uNuit,.35):smoothstep(.35,.95,uNuit); c+=em*nt*(1.-f*.8)*.95; gl_FragColor=vec4(c,1.);',
    '}'].join('\n');
  /* Horizon découpé en 8 secteurs vus du centre de la ville : seuls ceux du champ sont dessinés. */
  var C0 = { x: 1824, y: 1824, W: 114 }, secteurs = [], triH = (function () {
    var g = horizon(), p = g.attributes.position.array, NS = 8, sacs = [], mh = mat(VS_HOR, FS_HOR, { side: THREE.DoubleSide }), i, k; for (i = 0; i < NS; i++) sacs.push([]);
    for (i = 0; i < p.length; i += 9) sacs[Math.floor((Math.atan2(p[i + 2] + p[i + 5] + p[i + 8] - C0.y * 3, p[i] + p[i + 3] + p[i + 6] - C0.x * 3) / PI + 1) / 2 * NS) % NS].push(i);
    sacs.forEach(function (l) {
      if (!l.length) return; var s = new THREE.BufferGeometry(), nm; for (nm in g.attributes) { var a = g.attributes[nm].array, b = new Float32Array(l.length * 9); for (k = 0; k < l.length; k++) b.set(a.subarray(l[k], l[k] + 9), k * 9); s.setAttribute(nm, new THREE.BufferAttribute(b, 3)); }
      var o = poser(s, mh, 890); o.frustumCulled = true; o.name = 'ciel-horizon'; secteurs.push(o);
    });
    return p.length / 9;
  })();

  /* ---------- lumières ---------- */
  var hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.7), dir = new THREE.DirectionalLight(0xffffff, 1);
  var RECUL = 2000, lumDir = new THREE.Vector3(0.4, 0.8, 0.4), exact = new THREE.Vector3(), demi = 0;
  scene.add(hemi); scene.add(dir); scene.add(dir.target); dir.castShadow = true; dir.shadow.camera.near = 20; dir.shadow.bias = -0.00022;
  scene.fog = new THREE.FogExp2(0xffffff, 0.0002);
  function regler(q) {
    var n = q.niveau >= 2 ? 2048 : 1024; dir.castShadow = q.ombres !== false;
    if (dir.shadow.mapSize.x !== n || !dir.shadow.map) { dir.shadow.mapSize.set(n, n); if (dir.shadow.map) dir.shadow.map.dispose(); dir.shadow.map = dir.castShadow ? new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat }) : null; if (dir.shadow.map && ctx.ombreGL2) { ctx.texOmbre.image = { width: n, height: n }; dir.shadow.map.depthTexture = ctx.texOmbre; } }
    mer.geometry = mersG[q.niveau ? 1 : 0]; demi = 0; comparer();
  }
  /* La carte graphique compare elle-même la profondeur (4 valeurs mélangées par lecture). three r128 ne le règle pas : fait ici, et refait si la texture est recréée. */
  var texGL = null;
  function comparer() {
    if (!ctx.ombreGL2 || !dir.shadow.map || !dir.castShadow) return; var p = renderer.properties.get(ctx.texOmbre), gl = renderer.getContext(); if (p.__webglTexture && p.__webglTexture === texGL) return;
    var c = renderer.getRenderTarget(); renderer.setRenderTarget(dir.shadow.map); renderer.setRenderTarget(c); texGL = p.__webglTexture; if (!texGL) return;
    renderer.state.bindTexture(gl.TEXTURE_2D, texGL); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  }
  var ax = new THREE.Vector3(), ay = new THREE.Vector3(), HAUT = new THREE.Vector3(0, 1, 0), avant = new THREE.Vector3(), centre = new THREE.Vector3();
  function placerOmbres(vue) {
    var d = vue.demo ? 1350 : (vue.st && vue.st.player.car ? 500 : 310) * (Q.niveau > 1 ? 1.35 : 1), c = dir.shadow.camera;
    if (vue.alt > 60 && !vue.demo) d = Math.min(1300, d + Math.ceil((vue.alt - 60) / 100) * 110); // en vol, la zone d'ombres s'élargit par paliers
    if (d !== demi) { demi = d; c.left = c.bottom = -d; c.right = c.top = d; c.far = RECUL + d * 1.7 + 300; c.updateProjectionMatrix(); dir.shadow.normalBias = d / dir.shadow.mapSize.x * 1.5; }
    if (exact.angleTo(lumDir) > 0.004) lumDir.copy(exact);              // par petits pas, sinon les ombres scintillent sans arrêt
    centre.set(vue.x, LARGE && vue.x > LARGE.X0 * T ? Math.max(0, ctx.solY(vue.x, vue.y)) : 0, vue.y);
    if (!vue.demo) { var l = Math.hypot(avant.x, avant.z) || 1; centre.x += avant.x / l * d * 0.5; centre.z += avant.z / l * d * 0.5; }
    ax.crossVectors(HAUT, lumDir).normalize(); ay.crossVectors(lumDir, ax);
    var tx = 2 * d / dir.shadow.mapSize.x, px = centre.dot(ax), py = centre.dot(ay);
    centre.addScaledVector(ax, Math.round(px / tx) * tx - px).addScaledVector(ay, Math.round(py / tx) * tx - py);
    dir.target.position.copy(centre); dir.position.copy(centre).addScaledVector(lumDir, RECUL);
  }

  /* ---------- éblouissement du soleil (masqué par les immeubles) ---------- */
  var halo = (function () {
    var c = document.createElement('canvas'), g, r, i; c.width = c.height = 128; g = c.getContext('2d');
    r = g.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 0.75], [0.06, 0.5], [0.18, 0.22], [0.42, 0.07], [0.72, 0.018], [1, 0]].forEach(function (s) { r.addColorStop(s[0], 'rgba(255,255,255,' + s[1] + ')'); });
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    i = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: true, opacity: 0 }));
    i.scale.set(1150, 1150, 1); i.renderOrder = 60; i.visible = false; scene.add(i); return i;
  })(), vuSol = 0;
  function majHalo(dt) {
    var s = U.uSol.value, f = avant.dot(s), libre = 0, i, d;
    if (f > 0.3 && s.y > -0.03 && Q.niveau > 0) {
      libre = 1; for (i = 0, d = 14; i < 40; i++, d *= 1.13) if (ctx.hauteurTuile(camera.position.x + s.x * d, camera.position.z + s.z * d) > camera.position.y + s.y * d) { libre = 0; break; }
    }
    vuSol += (libre - vuSol) * (dt > 0 ? Math.min(1, dt * 7) : libre && !vuSol ? 1 : 0);
    var o = vuSol * U.uHalo.value * (1 - U.uGris.value) * (1 - U.uBrume.value * 0.6) * lisse(-0.03, 0.03, s.y) * lisse(0.3, 0.75, f) * 0.62;
    halo.visible = o > 0.01; if (!halo.visible) return;
    halo.position.copy(camera.position).addScaledVector(s, 1500); halo.material.opacity = o; halo.material.color.setRGB(U.uSolC.value.x, U.uSolC.value.y, U.uSolC.value.z);
  }

  /* ---------- pluie et éclaboussures ---------- */
  var NG = 5200, NE = 110, BX = 300, BY = 190, PERIODE = 8, pluie, eclab, pe, visE = new Float32Array(NE);
  (function () {
    var g = new THREE.InstancedBufferGeometry(), a = new Float32Array(NG * 4), i;
    for (i = 0; i < a.length; i++) a[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aG', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = 0;
    pluie = poser(g, mat([
      'attribute vec4 aG; uniform vec3 uVel; uniform float uTp; varying float vA,vV;',
      'void main(){ vec3 B=vec3(' + BX + '.,' + BY + '.,' + BX + '.); float k=floor(20.+9.*aG.w), j=1.+floor(aG.y*2.); vec3 vi=vec3(-B.x*j,-B.y*k,B.z)/' + PERIODE + '.;',
      '  vec3 av=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); vec3 o=cameraPosition+av*105.; vec3 p=aG.xyz*B+vi*uTp; p=o+mod(p-o,B)-B*.5;',
      '  vec3 re=vi-uVel; float l=length(re); vec3 dd=re/l; vec3 w=p-cameraPosition; float D=length(w); vec3 co=normalize(cross(dd,w)); float la=max(.06,D*.001);',
      '  p+=co*position.x*la-dd*position.y*min(26.,l*.026); vV=position.y; vA=smoothstep(10.,45.,D)*(1.-smoothstep(130.,250.,D))*(.06/la*.5+.5); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }'].join('\n'),
      'varying float vA,vV; void main(){ vec3 c=mix(uHor,uNl,.5)*1.12+vec3(.1,.12,.16)*uNuit+uFlash*.4; gl_FragColor=vec4(c,vA*(1.-vV*.75)*.5); }', { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 40);
    var e = new THREE.InstancedBufferGeometry(); pe = new THREE.InstancedBufferAttribute(new Float32Array(NE * 4), 4); pe.setUsage(THREE.DynamicDrawUsage);
    e.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); e.setIndex([0, 2, 1, 0, 3, 2]); e.setAttribute('aE', pe); e.instanceCount = NE;
    for (i = 0; i < NE; i++) { pe.array[i * 4 + 3] = 2; visE[i] = 0.25 + Math.random() * 0.2; }
    eclab = poser(e, mat('attribute vec4 aE; varying vec2 vU; varying float vK; void main(){ vK=aE.w; vU=position.xz; vec3 p=aE.xyz+position*(.8+2.6*min(aE.w,1.)); if(aE.w>1.) p=vec3(0.,-900.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      'varying vec2 vU; varying float vK; void main(){ float r=length(vU); float a=smoothstep(.22,.0,abs(r-.74))*(1.-vK); gl_FragColor=vec4(mix(uNl,vec3(1.),.3),a*.55*uPluie*(1.-.35*uNuit)); }', { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 5);
    pluie.visible = eclab.visible = false;
  })();
  function majPluie(vue, dt, r) {
    pluie.visible = r > 0.02; eclab.visible = pluie.visible && Q.niveau > 0 && !vue.demo; if (!pluie.visible) return;
    pluie.geometry.instanceCount = Math.floor(NG * [0.3, 0.62, 1][Q.niveau] * Math.min(1, r)); U.uTp.value = (U.uTp.value + dt) % PERIODE;
    if (!eclab.visible || dt <= 0) return;
    var a = pe.array, i, o, l = Math.hypot(avant.x, avant.z) || 1, cx = camera.position.x + avant.x / l * 120, cz = camera.position.z + avant.z / l * 120;
    for (i = 0, o = 0; i < NE; i++, o += 4) {
      a[o + 3] += dt / visE[i]; if (a[o + 3] < 1 || Math.random() > r) continue;
      var x = cx + (Math.random() - 0.5) * 280, z = cz + (Math.random() - 0.5) * 280, t = V.tileAt(x, z);
      if (t === V.BUILD || t === V.WATER) { a[o + 3] = 2; continue; }
      a[o] = x; a[o + 1] = ctx.solY(x, z) + 0.35; a[o + 2] = z; a[o + 3] = 0;
    }
    pe.needsUpdate = true;
  }

  /* ---------- orage ---------- */
  var NB = 46, flash = 0, tonnerre = -1, foudre = (function () {
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 18), 3));
    var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xdfe6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 30; scene.add(m); return m;
  })();
  function eclair() {
    var a = Math.atan2(avant.z, avant.x) + (Math.random() - 0.5) * 1.9, r = 1900 + Math.random() * 2200, X = camera.position.x + Math.cos(a) * r, Z = camera.position.z + Math.sin(a) * r, tx = -Math.sin(a), tz = Math.cos(a), p = foudre.geometry.attributes.position, A = p.array, i, o = 0;
    function seg(x, y, x2, y2, l, l2) { A.set([X + tx * (x - l), y, Z + tz * (x - l), X + tx * (x + l), y, Z + tz * (x + l), X + tx * (x2 + l2), y2, Z + tz * (x2 + l2), X + tx * (x - l), y, Z + tz * (x - l), X + tx * (x2 + l2), y2, Z + tz * (x2 + l2), X + tx * (x2 - l2), y2, Z + tz * (x2 - l2)], o); o += 18; }
    var x = 0, y = 1500, n = 26, bx = 0, by = 0, sens = Math.random() < 0.5 ? -1 : 1;
    for (i = 0; i < n; i++) { var x2 = x + (Math.random() - 0.5) * 95, y2 = y - 1500 / n; seg(x, y, x2, y2, 7 - i * 0.14, 7 - (i + 1) * 0.14); x = x2; y = y2; if (i === 9) { bx = x; by = y; } }
    for (i = n; i < NB; i++) { if (i === n + 10) { bx = x * 0.4; by = 560; sens = -sens; } var bx2 = bx + sens * (12 + Math.random() * 46), by2 = by - 16 - Math.random() * 40; seg(bx, by, bx2, by2, 3, 2.4); bx = bx2; by = by2; }
    p.needsUpdate = true; U.uEclairD.value.set(Math.cos(a), 0.22, Math.sin(a)).normalize(); flash = 0.55; tonnerre = 0.25 + (r - 1900) / 2200 * 1.3;
  }
  function majOrage(vue, dt) {
    if (vue.orage && flash <= 0 && tonnerre < 0 && Math.random() < dt * 0.13) eclair();
    if (tonnerre >= 0 && dt > 0) { tonnerre -= dt; if (tonnerre < 0) { tonnerre = -1; if (!vue.demo && typeof BetonAudio !== 'undefined' && BetonAudio.thunder) BetonAudio.thunder(); } }
    flash = Math.max(0, flash - dt); var t = 0.55 - flash, k = flash <= 0 ? 0 : t < 0.09 ? 1 : t < 0.15 ? 0.25 : t < 0.24 ? 0.85 : Math.max(0, 1 - (t - 0.24) / 0.31) * 0.6;
    foudre.visible = k > 0.05; foudre.material.opacity = Math.min(1, k * 1.2); ctx.eclair = U.uFlash.value = calme ? k * 0.2 : k * 0.85;
  }

  /* ---------- texture d'environnement (reflets des carrosseries et des vitres) ---------- */
  yield* ctx.chantier.programmes();
  var scEnv = new THREE.Scene(), envRT = null, envCle = [-999, 0, 0], envT = 99, perdu = false, copie;
  scEnv.add(new THREE.Mesh(new THREE.BoxBufferGeometry(10, 10, 10), mat('varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', [
    'varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=cielBase(vec3(d.x,abs(d.y)*.9+.02,d.z)); vec2 p=d.xz/(abs(d.y)+.3);',
    '  float n=texture2D(uBruit,p*.06+uVent).r*.7+texture2D(uBruit,p*.17).g*.3; c=mix(c,mix(uNs,uNl,.6),smoothstep(1.-uCouv,1.25-uCouv,n)*.8*step(0.,d.y));',
    '  vec3 l=pow(max(c,0.),vec3(2.2)); l+=uDirC*(pow(max(dot(d,uLum),0.),60.)*1.6+pow(max(dot(d,uLum),0.),500.)*7.)*(1.-uGris);',
    '  float sol=smoothstep(.03,-.05,d.y); vec3 g=vec3(.088,.076,.062)*(uAmb+uDirC*max(uLum.y,0.)); l=mix(l,g,sol);',
    '  float a=atan(d.z,d.x); float im=step(d.y,.06+.2*texture2D(uBruit,vec2(a*.35,.2)).a); l=mix(l,l*.45+g*.5,im*(1.-sol)*.75);',   // silhouettes de rue
    '  vec2 ce=floor(vec2(a*9.,d.y*22.)); float r=grain(ce); vec3 ne=r>.9?vec3(1.,.4,.5):r>.78?vec3(.55,.78,1.):vec3(1.,.68,.38); l+=ne*uNuit*im*(1.-sol)*step(.5,r)*.95;',
    '  gl_FragColor=vec4(l*.9,1.);\n#include <encodings_fragment>\n}'].join('\n'), { side: THREE.BackSide, depthWrite: false, depthTest: false })));
  scEnv.children[0].frustumCulled = false;
  (function () { // recopie dans une texture fixe : les matériaux qui gardent ctx.env restent toujours valables
    var m = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor=texture2D(t,u); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }));
    m.frustumCulled = false; copie = { s: new THREE.Scene(), c: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: m }; copie.s.add(m);
  })();
  renderer.domElement.addEventListener('webglcontextrestored', function () { perdu = true; });
  /* Lumière ambiante du ciel en 9 harmoniques, relue dans le niveau le plus flou (16 × 16 par face) : voir « alleger » dans moteur.js. */
  var sonde = new THREE.LightProbe(), lu = new Uint8Array(48 * 32 * 4), base9 = [0, 0, 0, 0, 0, 0, 0, 0, 0], somme = new Float32Array(27), AL = [PI, 2 * PI / 3, 2 * PI / 3, 2 * PI / 3, PI / 4, PI / 4, PI / 4, PI / 4, PI / 4]; scene.add(sonde);
  function majSonde() {
    renderer.readRenderTargetPixels(envRT, 672, 704, 48, 32, lu); var f, i, j, k, tot = 0, n = v3().value; somme.fill(0);
    for (f = 0; f < 6; f++) for (j = 0; j < 16; j++) for (i = 0; i < 16; i++) {
      var u = 2 * i / 15 - 1, v = 2 * j / 15 - 1, o = (((f > 2 ? 16 : 0) + j) * 48 + (f % 3) * 16 + i) * 4, e = lu[o + 3] ? Math.pow(2, lu[o + 3] - 128) / 255 : 0, w = Math.pow(1 + u * u + v * v, -1.5) * (i % 15 ? 1 : 0.5) * (j % 15 ? 1 : 0.5);
      if (f === 0) n.set(1, v, u); else if (f === 1) n.set(-u, 1, -v); else if (f === 2) n.set(-u, v, 1); else if (f === 3) n.set(-1, v, -u); else if (f === 4) n.set(-u, -1, v); else n.set(u, v, -1);
      THREE.SphericalHarmonics3.getBasisAt(n.normalize(), base9); tot += w; for (k = 0; k < 9; k++) for (var c = 0; c < 3; c++) somme[k * 3 + c] += lu[o + c] * e * w * base9[k];
    }
    // éclairement = π × valeur lue (déjà lissée) ; on divise par le gain de chaque bande, réappliqué dans le shader
    /* Ombres moins bleues : en plein jour, le ciel pur teintait la chaussée comme un néon. La nuit et le couchant gardent leurs couleurs. */
    var jo = 0.8 * lisse(0.05, 0.3, U.uSol.value.y); for (k = 0; k < 9; k++) { var gm = somme[k * 3] * 0.3 + somme[k * 3 + 1] * 0.55 + somme[k * 3 + 2] * 0.15; somme[k * 3] += (gm * 1.03 - somme[k * 3]) * jo; somme[k * 3 + 1] += (gm - somme[k * 3 + 1]) * jo; somme[k * 3 + 2] += (gm * 1.02 - somme[k * 3 + 2]) * jo; }
    for (k = 0; k < 9; k++) sonde.sh.coefficients[k].set(somme[k * 3], somme[k * 3 + 1], somme[k * 3 + 2]).multiplyScalar(4 * PI / tot * PI / AL[k]);
  }
  function majEnv(vue, dt) {
    envT += dt; var h = vue.st.clock, pas = Q.niveau ? 14 : 30, dh = Math.abs(h - envCle[0]), change = dh > pas || Math.abs(M.c - envCle[1]) > 0.22 || Math.abs(M.f - envCle[2]) > 0.25;
    if (envRT && !perdu && (!change || (envT < 5 && dh < 60))) return;
    var ex = U.uFlash.value; U.uFlash.value = 0; var n = pmrem.fromScene(scEnv, 0, 0.1, 50); U.uFlash.value = ex;
    envCle[0] = h; envCle[1] = M.c; envCle[2] = M.f; envT = 0; perdu = false;
    if (!envRT) { envRT = n; ctx.env = n.texture; scene.environment = n.texture; majSonde(); return; }
    var cible = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; copie.m.material.uniforms.t.value = n.texture;
    renderer.setRenderTarget(envRT); renderer.render(copie.s, copie.c); renderer.setRenderTarget(cible); renderer.autoClear = ac; copie.m.material.uniforms.t.value = null; n.dispose(); majSonde();

  }

  /* ---------- mise à jour ---------- */
  var M = { c: 0, f: 0, r: 0, o: 0, init: false }, camAv = new THREE.Vector3(), cF = [0, 0, 0], tmpC = new THREE.Color();
  function versLin(c, v) { return Math.pow(borne(c, 0, 1), 2.2) * (v == null ? 1 : v); }
  function orbite(v, k, haut) { var a = PI * k, e = Math.sin(a) * haut, c = Math.cos(e * PI / 180); v.set(Math.cos(a) * c, Math.sin(e * PI / 180), Math.sin(a) * 0.86 * c + 0.1).normalize(); return v; }
  function poserU(u, c) { u.value.set(c[0], c[1], c[2]); }
  function maj(vue) {
    var dt = Math.min(0.1, vue.dt || 0), me = vue.meteo || { rain: 0, fog: 0, cloud: 0.15 }, h = (vue.st.clock / 60) % 24, k, i;
    if (h < 0) h += 24;
    // météo adoucie ; la première image prend tout de suite les bonnes valeurs
    k = M.init ? 1 - Math.exp(-dt / 4) : 1; M.c += (me.cloud - M.c) * k; M.f += (me.fog - M.f) * k; M.r += (me.rain - M.r) * k; M.o += ((vue.orage ? 1 : 0) - M.o) * k;
    var nuitV = vue.lum ? lisse(0.28, 1, vue.lum.dark / 0.55) : 0; // fenêtres et lampadaires ne s'allument qu'au crépuscule nuitV = Math.max(nuitV, 0.3 * M.o, 0.14 * M.r);
    ctx.nuit = M.init ? ctx.nuit + (nuitV - ctx.nuit) * (1 - Math.exp(-dt / 0.8)) : nuitV;
    var hu = me.rain > 0 ? 1 : 0; ctx.humide = M.init ? ctx.humide + (hu - ctx.humide) * (1 - Math.exp(-dt / (hu ? 7 : 40))) : hu; M.init = true;
    var gris = lisse(0.55, 1, M.c) * (0.86 + 0.14 * M.r); gris = Math.max(gris, M.f * 0.8);

    // astres : lever vers 5 h 40, coucher vers 20 h 30 (à 18 h 30, début de partie, le soleil est encore franc) ; la lune prend le relais
    var kS = (h - 5.65) / 14.85; if (kS < -0.5) kS += 24 / 14.85; orbite(U.uSol.value, borne(kS, -0.2, 1.2), 62);
    var kL = ((h < 12 ? h + 24 : h) - 20.1) / 9.5; orbite(U.uLune.value, borne(kL, -0.1, 1.1), 44);
    var jour = h > 5.65 && h < 20.45, sol = U.uSol.value; U.uSolH.value.set(sol.x, sol.z).normalize();

    // couleurs
    palette(h); var assombri = 1 - 0.2 * M.r - 0.14 * M.o;
    griser(P.zen, gris * 0.88, 0.98 * assombri, 0.98, 1, 1.08); griser(P.mid, gris * 0.86, 0.96 * assombri, 0.98, 1, 1.05); griser(P.hor, gris * 0.72, 0.95 * assombri, 0.98, 1, 1.04); griser(P.glow, gris * 0.72, 0.95 * assombri, 1, 1, 1.02);
    griser(P.nl, gris * 0.7, 0.84 * assombri, 0.98, 1, 1.05); griser(P.ns, gris * 0.7, 0.8 * assombri, 0.96, 1, 1.1); griser(P.deep, gris * 0.6, 0.95, 0.85, 1.02, 1.15); griser(P.clair, gris * 0.5, 0.85, 0.85, 1.05, 1.1); griser(P.dir, gris * 0.6, 1, 1, 1, 1.03); griser(P.hs, gris * 0.4, 1, 0.98, 1, 1.05);
    var na = 0.34 * (ctx.grade ? ctx.grade.x : 0); if (na > 0.001) { griser(P.zen, na, 1.12, 1, 1, 1.06); griser(P.mid, na, 1.06, 1, 1, 1.03); griser(P.hor, na * 0.8, 1, 1.02, 1, 0.98); griser(P.deep, na, 1, 0.95, 1, 1.05); griser(P.clair, na, 0.95, 0.95, 1, 1.02); } // norme : ciel moins bleu
    poserU(U.uZen, P.zen); poserU(U.uMid, P.mid); poserU(U.uHor, P.hor); poserU(U.uGlow, P.glow); poserU(U.uNl, P.nl); poserU(U.uNs, P.ns); poserU(U.uDeep, P.deep); poserU(U.uClair, P.clair);
    var rouge = lisse(0.32, 0.02, sol.y); U.uSolC.value.set(1, 0.93 - 0.36 * rouge, 0.78 - 0.5 * rouge);
    U.uHalo.value = P.n[3] * (1 - 0.88 * gris); U.uGris.value = gris; U.uDisque.value = Math.cos((1.35 + 1.25 * rouge) * PI / 180);
    U.uNuit.value = ctx.nuit; U.uLuneK.value = lisse(20.5, 21.3, h < 12 ? h + 24 : h) * (1 - lisse(28.6, 29.4, h < 12 ? h + 24 : h)) * (1 - 0.85 * gris);
    U.uCouv.value = 0.39 + 0.42 * borne(M.c, 0, 0.7) + lisse(0.6, 1, M.c) * 0.62; U.uBrume.value = 0.12 + 0.14 * M.r + 0.8 * M.f; U.uPluie.value = M.r;
    U.uDens.value = 0.000165 + 0.00004 * M.c + 0.0002 * M.r + 0.00004 * M.o + 0.00085 * M.f;
    U.uT.value = (U.uT.value + dt) % 7200; U.uVent.value.x += dt * (0.0011 + 0.0013 * M.r); U.uVent.value.y += dt * 0.0005;

    // caméra
    camera.getWorldDirection(avant); if (dt > 0) { camAv.sub(camera.position).multiplyScalar(-1 / dt); if (camAv.lengthSq() < 490000) U.uVel.value.lerp(camAv, Math.min(1, dt * 8)); } camAv.copy(camera.position);

    majOrage(vue, dt); var fl = U.uFlash.value;
    // lumière directe : jamais plus basse que 16° pour garder des ombres nettes et lisibles
    var L = jour ? sol : U.uLune.value; exact.copy(L); exact.y = Math.max(exact.y, 0.28); exact.normalize(); U.uLum.value.copy(jour ? sol : U.uLune.value);
    var fd = P.n[0] * (1 - 0.72 * gris), fa = P.n[1] * (1 + 0.12 * gris - 0.12 * M.o) + fl * 0.9;
    dir.intensity = fd; dir.color.setRGB(versLin(P.dir[0]), versLin(P.dir[1]), versLin(P.dir[2]));
    hemi.intensity = fa; hemi.color.setRGB(versLin(P.hs[0]), versLin(P.hs[1]), versLin(P.hs[2])); hemi.groundColor.setRGB(versLin(P.hg[0]), versLin(P.hg[1]), versLin(P.hg[2]));
    U.uDirC.value.set(dir.color.r, dir.color.g, dir.color.b).multiplyScalar(fd); U.uAmb.value.set(hemi.color.r, hemi.color.g, hemi.color.b).multiplyScalar(fa * 1.15);
    U.uExpo.value = renderer.toneMappingExposure = P.n[2]; (ctx.soleil || (ctx.soleil = new THREE.Vector3())).copy(exact);

    // brouillard du décor : teinte de l'horizon dans la direction regardée
    var l = Math.hypot(avant.x, avant.z) || 1, s = Math.pow(borne((avant.x * U.uSolH.value.x + avant.z * U.uSolH.value.y) / l * 0.5 + 0.5, 0, 1), 2.4), sd = Math.pow(Math.max(0, (avant.x * sol.x + avant.z * sol.z) / l), 7) * 0.13 * U.uHalo.value, sc = U.uSolC.value;
    for (i = 0; i < 3; i++) { cF[i] = P.hor[i] + (P.glow[i] - P.hor[i]) * s; cF[i] += (i === 0 ? sc.x : i === 1 ? sc.y : sc.z) * sd * (1 - cF[i] * 0.55) + fl * 0.2; }
    scene.fog.color.setRGB(borne(cF[0], 0, 1), borne(cF[1], 0, 1), borne(cF[2], 0, 1)); scene.fog.density = U.uDens.value;

    sonde.intensity = 1 - 0.18 * lisse(0.05, 0.3, sol.y) * (1 - gris); // au soleil, moins d'ambiance : ombres franches

    comparer(); placerOmbres(vue); majPluie(vue, dt, M.r);
 majHalo(dt); majEnv(vue, dt);
  }
  regler(Q); ctx.nuit = 0; ctx.humide = 0; ctx.eclair = 0;
  // première texture d'environnement avant les autres parties, qui peuvent lire ctx.env dès leur création
  try {
    var st0 = typeof BetonUI !== 'undefined' && BetonUI.state && BetonUI.state(), hd = st0 && st0.clock != null ? st0.clock : 1130;
    maj({ st: { clock: hd, player: {} }, dt: 0, lum: V.light(hd), meteo: null, x: CX, y: CY, demo: true }); M.init = false; vuSol = 0;
  } catch (e) { console.error('GTC3D ciel : ' + (e.stack || e)); }
  /* Horizon : modelé autour d'une ville de 114 tuiles (Port-Lagune), puis recentré sur la région, écarté si elle est plus grande (1,2 fois au plus :
   * au-delà il sortirait de la portée de vue) ; fiche.horizon === false : aucun. */
  function placerHorizon() {
    var k = Math.max(1, Math.min(1.2, V.W / C0.W)); U.uCentre.value.set(CX, CY);
    secteurs.forEach(function (o) { o.visible = V.region().horizon !== false; o.matrix.makeScale(k, k, k).setPosition(CX - C0.x * k, 0, CY - C0.y * k); o.updateMatrixWorld(true); });
  }
  placerHorizon();
  function region() {
    CX = V.W * T / 2; CY = V.H * T / 2; ambiance(); est(); U.uCote.value.dispose(); var pas = texCote(), q; while (!(q = pas.next()).done) { /* petite carte : d'une traite, sous l'écran de trajet */ } U.uCote.value = q.value; cadrerCote(); placerHorizon();
  }
  return { maj: maj, region: region, qualite: regler, triangles: { horizon: triH } };
};
