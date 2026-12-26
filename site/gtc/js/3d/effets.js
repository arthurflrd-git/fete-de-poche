/* Grand Thune City 3D — partie « effets » : particules, balles traçantes, explosions, traces au sol, textes flottants.
 * Réserve fixe : aucune création d'objet pendant le jeu. 6 appels de dessin au plus :
 *   2 Points (fondu normal, additif), 1 lot de traits (étincelles, balles, gouttes), 1 lot de traces au sol, 1 lot de débris,
 *   plus 1 lot de flèches à ventouse seulement quand il y en a.
 * Les couleurs des shaders sont écrites directement en sRGB (pas de courbe de tons) : néons francs de jour comme de nuit.
 * Fournit : texte(x, y, txt, col, h), particule({ x, y, h, vx, vy, vh, vie, taille, col, type }), eclat(x, y, h, col, force),
 *           explosion(x, y, col), dessinerTextes(g) (appelée par « reperes » après l'effacement de l'overlay).
 */
GTC3D.parties.effets = function (ctx) {
  'use strict';
  var THREE = ctx.THREE, V = ctx.V, scene = ctx.scene, camera = ctx.camera, solY = ctx.solY, MER = ctx.MER;
  var R = Math.random, PI2 = Math.PI * 2, NP = 760, NT = 300, NQ = 420, ND = 36;
  var dens = 1, temps = 0, vx0 = 0, vy0 = 0;

  /* ---------- couleurs ---------- */
  var teintes = {};
  function rgb(hex) {
    var c = teintes[hex]; if (c) return c;
    var n = /^#[0-9a-f]{6}$/i.test(hex || '') ? parseInt(hex.slice(1), 16) : 0xffd23f;
    return (teintes[hex] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
  }

  /* ---------- planche de motifs (blanc sur noir : le rouge sert d'opacité) ---------- */
  function planche() {
    var S = 128, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2;
    var g = c.getContext('2d'), i, a, r; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    function bouffe(x, y, rr, k) { var d = g.createRadialGradient(x, y, 0, x, y, rr); d.addColorStop(0, 'rgba(255,255,255,' + k + ')'); d.addColorStop(0.55, 'rgba(255,255,255,' + k * 0.55 + ')'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    function douce(x, y, rr, k) { var d = g.createRadialGradient(x, y, 0, x, y, rr); [1, 0.93, 0.78, 0.56, 0.33, 0.15, 0.04, 0].forEach(function (v, j) { d.addColorStop(j / 7, 'rgba(255,255,255,' + k * v + ')'); }); g.fillStyle = d; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    function cellule(n) { g.save(); g.translate((n % 4) * S + S / 2, Math.floor(n / 4) * S + S / 2); g.beginPath(); g.rect(-S / 2 + 2, -S / 2 + 2, S - 4, S - 4); g.clip(); }
    function fin() { g.restore(); }
    cellule(0); bouffe(0, 0, 60, 1); fin(); // 0 lueur
    cellule(1); var sm = [[0, 0, 40], [-20, -10, 27], [18, -16, 28], [22, 12, 25], [-16, 18, 27], [2, 26, 22], [0, -28, 20], [-30, 6, 18], [32, -2, 17]]; for (i = 0; i < sm.length; i++) douce(sm[i][0], sm[i][1], sm[i][2] * 1.18, 0.24); douce(0, 0, 60, 0.42); fin(); // 1 fumée
    cellule(2); g.fillStyle = '#fff'; g.beginPath(); for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; r = i % 2 ? 24 : 54; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); fin(); // 2 étoile
    cellule(3); g.fillStyle = '#fff'; g.fillRect(-46, -26, 92, 52); fin(); // 3 confetti
    cellule(4); g.fillStyle = '#fff'; g.beginPath(); for (i = 0; i < 18; i++) { a = i * Math.PI / 9; r = i % 2 ? 15 : (i % 4 ? 38 : 58); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); bouffe(0, 0, 40, 1); fin(); // 4 flash
    cellule(5); douce(0, 12, 46, 0.95); douce(-12, -8, 32, 0.7); douce(14, -14, 30, 0.7); douce(0, -34, 24, 0.65); douce(-24, 22, 26, 0.6); douce(24, 20, 28, 0.6); fin(); // 5 flamme
    cellule(6); var hz = function (q) { var z = Math.sin(q * 127.1 + 3.7) * 43758.5; return z - Math.floor(z); }; douce(0, 0, 56, 0.4); for (i = 1; i < 22; i++) { a = hz(i) * PI2; r = 42 * Math.sqrt(hz(i * 3 + 71)); douce(Math.cos(a) * r, Math.sin(a) * r, 11 + hz(i * 7 + 143) * 15, 0.5); } fin(); // 6 écume
    cellule(7); g.strokeStyle = '#fff'; g.lineCap = 'round'; for (i = 0; i < 9; i++) { g.globalAlpha = 0.3; g.lineWidth = 16 - i * 1.6; g.beginPath(); g.arc(-22, 0, 58, -0.95 + i * 0.05, 0.95 - i * 0.05); g.stroke(); } fin(); // 7 arc de coup
    var t = new THREE.CanvasTexture(c); t.anisotropy = 1; return t;
  }

  /* ---------- types de particules ---------- */
  // bac : 0 normal, 1 additif, 2 trait. g : pesanteur (négative = monte), fr : frottement, cr : croissance de la taille par seconde.
  var TY = [
    { n: 'etincelle', bac: 2, g: 300, fr: 1.1, cr: 0, op: 1, lon: 0.045, reb: 0.45 },
    { n: 'goutte', bac: 2, g: 230, fr: 0.6, cr: 0, op: 0.65, lon: 0.035, ec: 1 },
    { n: 'fumee', bac: 0, m: 1, g: -26, fr: 1.3, cr: 15, op: 0.8, ec: 1 },
    { n: 'pneu', bac: 0, m: 1, g: -12, fr: 1.9, cr: 25, op: 0.6, ec: 1 },
    { n: 'poussiere', bac: 0, m: 1, g: -4, fr: 2.2, cr: 17, op: 0.55, ec: 1 },
    { n: 'brume', bac: 0, m: 1, g: 14, fr: 1.8, cr: 20, op: 0.55, ec: 1 },
    { n: 'ecume', bac: 0, m: 6, g: 95, fr: 1.4, cr: 11, op: 0.85, ec: 1 },
    { n: 'boule', bac: 0, m: 5, g: -46, fr: 2.6, cr: 24, op: 1 },
    { n: 'feu', bac: 1, m: 5, g: -70, fr: 1.6, cr: -4, op: 0.9 },
    { n: 'nitro', bac: 1, m: 0, g: 0, fr: 2.5, cr: -14, op: 0.9 },
    { n: 'lueur', bac: 1, m: 0, g: 0, fr: 1, cr: 0, op: 0.9 },
    { n: 'flash', bac: 1, m: 4, g: 0, fr: 0, cr: 0, op: 1 },
    { n: 'etoile', bac: 0, m: 2, g: 26, fr: 1.6, cr: 0, op: 1 },
    { n: 'confetti', bac: 0, m: 3, g: 95, fr: 1.7, cr: 0, op: 1 },
    { n: 'arc', bac: 1, m: 7, g: 0, fr: 0, cr: 40, op: 0.8 },
    { n: 'impact', bac: 0, m: 4, g: 0, fr: 0, cr: 30, op: 1 }
  ], ID = {};
  TY.forEach(function (t, i) { ID[t.n] = i; });
  ID.spark = ID.etincelle; ID.smoke = ID.fumee; ID.foam = ID.ecume; ID.star = ID.etoile; ID.fire = ID.feu; ID.swing = ID.arc;
  var E = ID.etincelle, GO = ID.goutte, FU = ID.fumee, PO = ID.poussiere, PN = ID.pneu, BR = ID.brume, EC = ID.ecume, BO = ID.boule, FE = ID.feu, NI = ID.nitro, LU = ID.lueur, FL = ID.flash, ET = ID.etoile, CO = ID.confetti, AR = ID.arc, IM = ID.impact;

  /* ---------- réserve ---------- */
  var F = function (n) { return new Float32Array(n); };
  var X = F(NP), Y = F(NP), Hh = F(NP), VX = F(NP), VY = F(NP), VH = F(NP), VIE = F(NP), MAX = F(NP), TA = F(NP), RO = F(NP), VR = F(NP), CR = F(NP), CG = F(NP), CB = F(NP), SO = F(NP), TT = new Uint8Array(NP);
  var n = 0, tour = 0;
  function naitre(t, x, y, h, vx, vy, vh, vie, taille, col, rot) {
    var i = n < NP ? n++ : (tour = (tour + 1) % NP), c = rgb(col);
    X[i] = x; Y[i] = y; Hh[i] = h; VX[i] = vx; VY[i] = vy; VH[i] = vh; VIE[i] = MAX[i] = vie; TA[i] = taille;
    CR[i] = c[0]; CG[i] = c[1]; CB[i] = c[2]; TT[i] = t; RO[i] = rot == null ? R() * PI2 : rot; VR[i] = (R() - 0.5) * (t === CO ? 14 : 1.6); SO[i] = solY(x, y);
  }
  function retirer(i) {
    var j = --n; if (i === j) return;
    X[i] = X[j]; Y[i] = Y[j]; Hh[i] = Hh[j]; VX[i] = VX[j]; VY[i] = VY[j]; VH[i] = VH[j]; VIE[i] = VIE[j]; MAX[i] = MAX[j]; TA[i] = TA[j]; RO[i] = RO[j]; VR[i] = VR[j]; CR[i] = CR[j]; CG[i] = CG[j]; CB[i] = CB[j]; SO[i] = SO[j]; TT[i] = TT[j];
  }
  function particule(o) {
    var t = ID[o.type]; if (t == null) t = E;
    naitre(t, o.x, o.y, o.h == null ? 8 : o.h, o.vx || 0, o.vy || 0, o.vh || 0, o.vie || 0.6, o.taille || 3, o.col || '#FFD23F', o.rot);
  }
  function gerbe(t, x, y, h, nb, col, vit, vie, taille, haut) { // éclats dans toutes les directions, plutôt vers le haut
    nb = Math.ceil(nb * dens);
    for (var i = 0; i < nb; i++) { var a = R() * PI2, s = vit * (0.25 + R() * 0.75); naitre(t, x, y, h, Math.cos(a) * s, Math.sin(a) * s, (haut == null ? vit * 0.7 : haut) * (0.2 + R() * 0.8), vie * (0.55 + R() * 0.45), taille * (0.7 + R() * 0.6), col); }
  }
  function combien(q) { return (q | 0) + (R() < q % 1 ? 1 : 0); }

  /* ---------- Points : normal et additif ---------- */
  var BROUILLARD = '#ifdef USE_FOG\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear;uniform float fogFar;\n#endif\n#endif\nvarying float vZ;\nfloat voile(){\n#ifdef USE_FOG\n#ifdef FOG_EXP2\nreturn exp(-fogDensity*fogDensity*vZ*vZ);\n#else\nreturn 1.0-smoothstep(fogNear,fogFar,vZ);\n#endif\n#else\nreturn 1.0;\n#endif\n}\n';
  function unis(o) { return THREE.UniformsUtils.merge([THREE.UniformsLib.fog, o]); }
  var carte = planche();
  function bac(additif) {
    var g = new THREE.BufferGeometry(), b = { n: 0, pos: F(NP * 3), col: F(NP * 4), par: F(NP * 4) };
    b.aP = new THREE.BufferAttribute(b.pos, 3); b.aC = new THREE.BufferAttribute(b.col, 4); b.aR = new THREE.BufferAttribute(b.par, 4);
    [b.aP, b.aC, b.aR].forEach(function (a) { a.setUsage(THREE.DynamicDrawUsage); });
    g.setAttribute('position', b.aP); g.setAttribute('aC', b.aC); g.setAttribute('aR', b.aR); g.setDrawRange(0, 0);
    var u = unis({ uE: { value: 400 }, uM: { value: null } }); u.uM.value = carte;
    var m = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, fog: true, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec4 aC;attribute vec4 aR;uniform float uE;varying vec4 vC;varying vec4 vR;varying float vZ;void main(){vec4 m=modelViewMatrix*vec4(position,1.0);vZ=-m.z;vC=aC;vR=vec4(aR.y,cos(aR.z),sin(aR.z),aR.w);vC.a*=smoothstep(3.0,16.0,vZ)*(aR.y==1.0||aR.y>4.5?1.0-0.85*smoothstep(0.55,1.5,aR.x/max(1.0,vZ)):1.0);gl_PointSize=min(900.0,aR.x*uE/max(1.0,vZ));gl_Position=projectionMatrix*m;vec4 q=projectionMatrix*vec4(m.xy,min(-2.5,m.z+aR.x*(aR.y==0.0?1.1:0.5)),1.0);gl_Position.z=q.z/q.w*gl_Position.w;}', // tirée vers la caméra en profondeur : pas de coupure nette au sol
      fragmentShader: BROUILLARD + 'uniform sampler2D uM;varying vec4 vC;varying vec4 vR;void main(){vec2 p=gl_PointCoord-0.5;vec2 q=vec2(p.x*vR.y+p.y*vR.z,(p.y*vR.y-p.x*vR.z)/max(0.12,vR.w));if(abs(q.x)>0.49||abs(q.y)>0.49)discard;float a=texture2D(uM,vec2((mod(vR.x,4.0)+0.5+q.x)*0.25,1.0-(floor(vR.x*0.25)+0.5+q.y)*0.5)).r;' +
        'vec3 c=vC.rgb;' + (additif ? '' : 'if(vR.x==1.0)c*=0.82+0.42*a*(0.5-p.y);') + 'a*=vC.a*voile();if(a<0.004)discard;gl_FragColor=vec4(c,a);}'
    });
    b.m = new THREE.Points(g, m); b.m.frustumCulled = false; b.m.renderOrder = additif ? 21 : 20; b.g = g; b.u = u; scene.add(b.m); return b;
  }
  var bacs = [bac(false), bac(true)];
  function ecrire(b, i, t, r, g, bl, a, taille, plat) {
    point(b, X[i], Hh[i], Y[i], t.m, RO[i], r, g, bl, a, taille, plat);
  }
  function point(b, x, h, y, motif, rot, r, g, bl, a, taille, plat) {
    if (b.n >= NP) return; var k = b.n++, p = k * 3, q = k * 4;
    b.pos[p] = x; b.pos[p + 1] = h; b.pos[p + 2] = y;
    b.col[q] = r; b.col[q + 1] = g; b.col[q + 2] = bl; b.col[q + 3] = a;
    b.par[q] = taille; b.par[q + 1] = motif; b.par[q + 2] = rot; b.par[q + 3] = plat;
  }
  function envoyer(attr, nb) { attr.updateRange.offset = 0; attr.updateRange.count = nb * attr.itemSize; attr.needsUpdate = true; }

  /* ---------- traits : étincelles, gouttes, balles ---------- */
  var tr = (function () {
    var g = new THREE.InstancedBufferGeometry(), b = { n: 0, A: F(NT * 4), B: F(NT * 4), C: F(NT * 3) };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    b.aA = new THREE.InstancedBufferAttribute(b.A, 4); b.aB = new THREE.InstancedBufferAttribute(b.B, 4); b.aC = new THREE.InstancedBufferAttribute(b.C, 3);
    [b.aA, b.aB, b.aC].forEach(function (a) { a.setUsage(THREE.DynamicDrawUsage); });
    g.setAttribute('iA', b.aA); g.setAttribute('iB', b.aB); g.setAttribute('iC', b.aC); g.instanceCount = 0;
    var m = new THREE.ShaderMaterial({
      uniforms: unis({}), transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 iA;attribute vec4 iB;attribute vec3 iC;varying vec3 vC;varying vec3 vP;varying float vZ;void main(){vec3 a=(modelViewMatrix*vec4(iA.xyz,1.0)).xyz,b=(modelViewMatrix*vec4(iB.xyz,1.0)).xyz;vec3 d=a-b+vec3(1e-4),p=mix(b,a,position.y);vec3 s=normalize(cross(d,p)+vec3(1e-5));float w=max(iA.w,-p.z*0.0014);p+=s*position.x*w;vZ=-p.z;vC=iC;vP=vec3(position.xy,iB.w);gl_Position=projectionMatrix*vec4(p,1.0);}',
      fragmentShader: BROUILLARD + 'varying vec3 vC;varying vec3 vP;void main(){float e=1.0-vP.x*vP.x,a=e*vP.y*vP.z*voile();vec3 c=mix(vC,vec3(1.0,0.98,0.9),pow(e,4.0)*vP.y*0.7);gl_FragColor=vec4(c*a,a*0.45);}'
    });
    b.m = new THREE.Mesh(g, m); b.m.frustumCulled = false; b.m.renderOrder = 22; b.g = g; scene.add(b.m); return b;
  })();
  function trait(x, h, y, x2, h2, y2, larg, a, r, g, bl) {
    if (tr.n >= NT) return; var k = tr.n++, q = k * 4, p = k * 3;
    tr.A[q] = x; tr.A[q + 1] = h; tr.A[q + 2] = y; tr.A[q + 3] = larg; tr.B[q] = x2; tr.B[q + 1] = h2; tr.B[q + 2] = y2; tr.B[q + 3] = a; tr.C[p] = r; tr.C[p + 1] = g; tr.C[p + 2] = bl;
  }

  /* ---------- traces au sol : 0 pneu, 1 brûlure, 2 onde de choc, 3 sillage, 4 lueur ---------- */
  var sol = (function () {
    var g = new THREE.BufferGeometry(), b = { k: 0, lo: 1e9, hi: -1, P: F(NQ * 12), E: F(NQ * 8), I: F(NQ * 16), Q: F(NQ * 8) }, ix = [];
    for (var i = 0; i < NQ; i++) { ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); b.Q.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); for (var j = 0; j < 4; j++) b.I[i * 16 + j * 4] = -999; }
    b.aP = new THREE.BufferAttribute(b.P, 3); b.aE = new THREE.BufferAttribute(b.E, 2); b.aI = new THREE.BufferAttribute(b.I, 4);
    [b.aP, b.aE, b.aI].forEach(function (a) { a.setUsage(THREE.DynamicDrawUsage); });
    g.setAttribute('position', b.aP); g.setAttribute('aE', b.aE); g.setAttribute('aI', b.aI); g.setAttribute('aQ', new THREE.BufferAttribute(b.Q, 2)); g.setIndex(ix);
    b.u = unis({ uT: { value: 0 }, uL: { value: 1 } });
    var m = new THREE.ShaderMaterial({
      uniforms: b.u, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec2 aE;attribute vec4 aI;attribute vec2 aQ;uniform float uT;varying vec2 vQ;varying vec4 vI;varying vec2 vM;varying float vZ;void main(){float k=(uT-aI.x)/aI.y;vQ=aQ;vI=vec4(k,aI.z,aI.w,0.0);vec3 p=position;p.xz+=aE*(uT-aI.x);vM=p.xz;vec4 m=modelViewMatrix*vec4(p,1.0);vZ=-m.z;gl_Position=(k>=1.35||k<0.0)?vec4(2.0,2.0,2.0,1.0):projectionMatrix*m;}',
      fragmentShader: BROUILLARD + 'uniform float uL;varying vec2 vQ;varying vec4 vI;varying vec2 vM;float hz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1,0),vec2(12.9,78.2)),dot(i+vec2(0,1),vec2(12.9,78.2)),dot(i+vec2(1,1),vec2(12.9,78.2))))*437.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}' +
        'void main(){if(vI.x>1.0)discard;float k=vI.x,t=vI.y,r=length(vQ),a=0.0;vec4 c=vec4(0.0);' +
        'if(t<0.5){a=(1.0-smoothstep(0.55,1.0,abs(vQ.x)))*0.62*min(1.0,(1.0-k)*2.2)*(0.72+0.28*sin(vQ.x*16.0));c=vec4(vec3(0.045,0.035,0.06)*a,a);}' +
        'else if(t<1.5){a=(1.0-smoothstep(0.25,1.0,r+0.35*(hz(vM*0.13)-0.5)))*0.8*min(1.0,(1.0-k)*3.0);c=vec4(vec3(0.05,0.035,0.05)*a,a);}' +
        'else if(t<2.5){float e=1.0-pow(1.0-k,2.4),w=mix(0.05,0.2,k);a=smoothstep(e-w,e,r)*(1.0-smoothstep(e,e+0.03,r))*(1.0-k);c=vec4(mix(vec3(1.0,0.9,0.6),vec3(1.0,0.35,0.3),k)*a,a*0.35);}' +
        'else if(t<3.5){float z=hz(vM*0.22)*0.7+hz(vM*0.6)*0.5;a=(1.0-smoothstep(0.3,1.0,abs(vQ.x)))*smoothstep(0.25+k*0.55,0.75+k*0.4,z+0.25)*(1.0-k)*0.8;a*=0.8;c=vec4(vec3(0.93,0.98,1.0)*uL*a,a);}' +
        'else{a=pow(max(0.0,1.0-r),1.7)*(1.0-k)*(1.0-k);c=vec4(vec3(1.0,0.5,0.16)*a,a*0.12);}' +
        'gl_FragColor=c*vI.z*voile();if(c.a+c.r<0.004)discard;}'
    });
    b.m = new THREE.Mesh(g, m); b.m.frustumCulled = false; b.m.renderOrder = 4; scene.add(b.m); return b;
  })();
  function quad(type, vie, force, t0, ax, ay, bx, by, cx, cy, dx, dy, h, h2, ex, ey, fx, fy) { // a, b : bord arrière ; c, d : bord avant ; ex.. élargissement des côtés gauche et droit
    var k = sol.k, p = k * 12, e = k * 8, q = k * 16, P = sol.P, D = sol.E, I = sol.I; sol.k = (k + 1) % NQ;
    P[p] = ax; P[p + 1] = h; P[p + 2] = ay; P[p + 3] = bx; P[p + 4] = h; P[p + 5] = by; P[p + 6] = cx; P[p + 7] = h2; P[p + 8] = cy; P[p + 9] = dx; P[p + 10] = h2; P[p + 11] = dy;
    D[e] = ex; D[e + 1] = ey; D[e + 2] = fx; D[e + 3] = fy; D[e + 4] = fx; D[e + 5] = fy; D[e + 6] = ex; D[e + 7] = ey;
    for (var j = 0; j < 4; j++) { I[q + j * 4] = j < 2 ? t0 : temps; I[q + j * 4 + 1] = vie; I[q + j * 4 + 2] = type; I[q + j * 4 + 3] = force; }
    if (k < sol.lo) sol.lo = k; if (k > sol.hi) sol.hi = k;
  }
  function tache(type, x, y, r, vie, force) { var z = solY(x, y), h = type === 1 ? z + 0.45 : z < -3 ? MER + 1.2 : 2.3; quad(type, vie, force, temps, x - r, y - r, x + r, y - r, x + r, y + r, x - r, y + r, h, h, 0, 0, 0, 0); }

  /* suivi des roues et des coques (une fiche par véhicule, réutilisée) */
  var suivis = []; for (var si = 0; si < 26; si++) suivis.push({ id: -1, x: 0, y: 0, a: 0, h: 0, t: -9 });
  function suivre(c, pas, fn, C) {
    var s = null, vieux = suivis[0];
    for (var i = 0; i < suivis.length; i++) { if (suivis[i].id === c.id) { s = suivis[i]; break; } if (suivis[i].t < vieux.t) vieux = suivis[i]; }
    if (!s) { s = vieux; s.id = c.id; s.t = -9; }
    var neuf = temps - s.t > 0.25, dx = c.x - s.x, dy = c.y - s.y, d = Math.sqrt(dx * dx + dy * dy);
    if (!neuf && d < pas) { return; }
    if (!neuf && d < 90) fn(s, c, C);
    s.x = c.x; s.y = c.y; s.a = c.a; s.t = temps; s.h = C.boat ? MER : solY(c.x, c.y);
  }
  function tracePneus(s, c, C) {
    var ca = Math.cos(s.a), sa = Math.sin(s.a), cb = Math.cos(c.a), sb = Math.sin(c.a), ar = C.len * 0.32, l = C.moto ? 0 : C.wid * 0.36, w = C.moto ? 1.8 : 2.4, h = s.h + 0.45, h2 = solY(c.x, c.y) + 0.45;
    for (var k = -1; k <= 1; k += 2) {
      if (C.moto && k > 0) break;
      var x1 = s.x - ca * ar - sa * l * k, y1 = s.y - sa * ar + ca * l * k, x2 = c.x - cb * ar - sb * l * k, y2 = c.y - sb * ar + cb * l * k, L = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L * w, ny = (x2 - x1) / L * w;
      quad(0, 9, humide > 0.4 ? 0.35 : 1, s.t, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x2 - nx, y2 - ny, x2 + nx, y2 + ny, h, h2, 0, 0, 0, 0);
    }
  }
  function sillage(s, c, C) {
    var ca = Math.cos(s.a), sa = Math.sin(s.a), cb = Math.cos(c.a), sb = Math.sin(c.a), ar = C.len * 0.42, h = MER + 1.1, f = Math.min(1, Math.abs(c.v) / 170), W2 = C.wid * 0.5;
    var x1 = s.x - ca * ar, y1 = s.y - sa * ar, x2 = c.x - cb * ar, y2 = c.y - sb * ar;
    quad(3, 2.6, f, s.t, x1 - sa * W2 * 0.7, y1 + ca * W2 * 0.7, x1 + sa * W2 * 0.7, y1 - ca * W2 * 0.7, x2 + sb * W2 * 0.7, y2 - cb * W2 * 0.7, x2 - sb * W2 * 0.7, y2 + cb * W2 * 0.7, h, h, -sb * 3, cb * 3, sb * 3, -cb * 3);
    for (var k = -1; k <= 1; k += 2) { // les deux bras du V s'écartent avec le temps
      var a1x = x1 - sa * W2 * k, a1y = y1 + ca * W2 * k, a2x = x2 - sb * W2 * k, a2y = y2 + cb * W2 * k, ox = -sb * k, oy = cb * k;
      quad(3, 3.4, f * 0.9, s.t, a1x, a1y, a1x + ox * 5, a1y + oy * 5, a2x + ox * 5, a2y + oy * 5, a2x, a2y, h, h, ox * 17, oy * 17, ox * 25, oy * 25);
    }
  }

  /* ---------- débris ---------- */
  var geoD = new THREE.BoxGeometry(1, 1, 1), deb = new THREE.InstancedMesh(geoD, new THREE.MeshLambertMaterial({ color: 0xffffff }), ND), dO = new THREE.Object3D(), dC = new THREE.Color();
  deb.frustumCulled = false; deb.visible = false; deb.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(deb);
  var D = []; for (var di = 0; di < ND; di++) { D.push({ x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, rx: 0, ry: 0, wx: 0, wy: 0, sx: 1, sy: 1, sz: 1, vie: 0, fum: 0 }); dO.position.set(0, -500, 0); dO.scale.setScalar(0.001); dO.updateMatrix(); deb.setMatrixAt(di, dO.matrix); deb.setColorAt(di, dC); }
  var dTour = 0, dVifs = 0;
  function debris(x, y, h, nb, col, vit) {
    for (var i = 0; i < nb; i++) {
      var k = dTour, d = D[k], a = R() * PI2, s = vit * (0.35 + R() * 0.65), roue = i < 4 && nb > 8; dTour = (dTour + 1) % ND;
      d.x = x; d.y = y; d.h = h; d.vx = Math.cos(a) * s; d.vy = Math.sin(a) * s; d.vh = vit * (0.7 + R() * 0.9); d.rx = R() * 6; d.ry = R() * 6; d.wx = (R() - 0.5) * 22; d.wy = (R() - 0.5) * 16;
      if (roue) { d.sx = d.sy = 5.4; d.sz = 2.6; } else { d.sx = 2 + R() * 6; d.sy = 0.6 + R() * 1.1; d.sz = 1.6 + R() * 4.4; }
      if (nb <= 8) { d.sx *= 0.45; d.sz *= 0.45; }
      d.vie = 2.6 + R() * 1.4; d.fum = nb > 8 && i % 3 === 0 ? 1 : 0;
      dC.set(roue ? '#15121C' : i % 2 ? col : '#3A3544').convertSRGBToLinear(); deb.setColorAt(k, dC);
    }
    deb.instanceColor.needsUpdate = true; dVifs = 1;
  }
  function majDebris(dt) {
    if (!dVifs) return; dVifs = 0;
    for (var i = 0; i < ND; i++) {
      var d = D[i]; if (d.vie <= 0) continue; d.vie -= dt; dVifs++;
      d.vh -= 330 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.h += d.vh * dt; d.rx += d.wx * dt; d.ry += d.wy * dt;
      var s = solY(d.x, d.y) + d.sy * 0.5;
      if (d.h < s) { d.h = s; if (s < -3) { d.vie = 0; gerbe(EC, d.x, d.y, MER + 1, 3, '#FFFFFF', 30, 0.6, 5); } if (d.vh < -40) { d.vh *= -0.38; d.wx *= 0.6; } else { d.vh = 0; d.wx = 0; d.wy *= 0.8; d.rx = Math.round(d.rx / Math.PI) * Math.PI; } d.vx *= 0.6; d.vy *= 0.6; }
      if (d.fum && d.vh > -150 && d.h > s + 2 && R() < dt * 26) naitre(FU, d.x, d.y, d.h, 0, 0, 4, 0.7, 5, '#3A3440');
      var q = Math.min(1, d.vie * 2.5); dO.position.set(d.x, d.h, d.y); dO.rotation.set(d.rx, d.ry, 0); dO.scale.set(d.sx * q + 0.001, d.sy * q + 0.001, d.sz * q + 0.001); dO.updateMatrix(); deb.setMatrixAt(i, dO.matrix);
    }
    deb.visible = dVifs > 0; deb.instanceMatrix.needsUpdate = true;
  }

  /* ---------- flèches à ventouse : en vol, puis collées à leur cible ---------- */
  var NF = 28, fl = (function () {
    var P = [], NO = [], C = [], ROU = [0.55, 0.02, 0.05], BOIS = [0.42, 0.2, 0.07], PLU = [0.05, 0.42, 0.5];
    function cone(x0, r0, x1, r1, nb, c) { var G = new THREE.CylinderBufferGeometry(r1, r0, x1 - x0, nb, 1, false).toNonIndexed(), p, q, k; G.rotateZ(-Math.PI / 2); G.translate((x0 + x1) / 2, 0, 0); p = G.attributes.position.array; q = G.attributes.normal.array; for (k = 0; k < p.length; k += 3) { P.push(p[k], p[k + 1], p[k + 2]); NO.push(q[k], q[k + 1], q[k + 2]); C.push(c[0], c[1], c[2]); } G.dispose(); }
    cone(-10.5, 0.26, -1, 0.26, 6, BOIS); cone(-1.7, 0.4, -0.8, 0.5, 10, ROU); cone(-0.9, 0.5, 0, 1.75, 12, ROU);
    for (var k = 0; k < 3; k++) { var a = k * PI2 / 3, y = Math.cos(a), z = Math.sin(a); [[1, 0, 1, 2], [-1, 0, 2, 1]].forEach(function (s) { [[-10.6, 0.2], [-7.2, 0.2], [-8.6, 1.5], [-10.6, 0.2], [-8.6, 1.5], [-11.4, 1.5]].forEach(function (q, j, T) { var t = s[0] > 0 ? j : [0, 2, 1, 3, 5, 4][j]; q = T[t]; P.push(q[0], y * q[1], z * q[1]); NO.push(0, -z * s[0], y * s[0]); C.push(PLU[0], PLU[1], PLU[2]); }); }); }
    var G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(NO, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    var m = new THREE.InstancedMesh(G, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), NF); m.frustumCulled = false; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m;
  })(), nF = 0, FC = [], fTour = 0, tirX = 0, tirY = 0, tirA = 0;
  for (var fi = 0; fi < 16; fi++) FC.push({ id: null, ped: false, a: 0, b: 0, h: 0, cap: 0, t: 0, o: null });
  function fleche(x, h, y, cap, tang, roul) { if (nF >= NF) return; dO.position.set(x, h, y); dO.rotation.set(roul || 0, -cap, tang, 'YZX'); dO.scale.setScalar(1); dO.updateMatrix(); fl.setMatrixAt(nF++, dO.matrix); }
  function trouver(st, f) { var T = f.ped ? st.rt.peds : st.rt.cars, i; if (f.o && f.o.id === f.id && T.indexOf(f.o) >= 0) return f.o; for (i = 0; i < T.length; i++) if (T[i].id === f.id) return (f.o = T[i]); return null; }
  function coller(st, d) { // la ventouse s'accroche au bord de la cible, dans le sens du tir
    var f = FC[fTour], o, C, k, dx, dy, ca, sa, a, b; f.id = d.ped != null ? d.ped : d.car; f.ped = d.ped != null; f.o = null; o = trouver(st, f); if (!o) { f.id = null; return; }
    fTour = (fTour + 1) % FC.length; dx = d.x - tirX; dy = d.y - tirY; k = Math.hypot(dx, dy); if (k > 500 || k < 1) { dx = Math.cos(tirA); dy = Math.sin(tirA); } else { dx /= k; dy /= k; }
    ca = Math.cos(o.a); sa = Math.sin(o.a); a = (d.x - o.x) * ca + (d.y - o.y) * sa; b = -(d.x - o.x) * sa + (d.y - o.y) * ca; var ua = dx * ca + dy * sa, ub = -dx * sa + dy * ca;
    if (f.ped) { a = -ua * 2.3; b = -ub * 2.3; f.h = o.petit ? 8 : 12; } else { C = V.CARS[o.type] || V.CARS.berline; for (k = 0; k < 40 && Math.abs(a) < C.len * 0.49 && Math.abs(b) < C.wid * 0.46; k++) { a -= ua; b -= ub; } f.h = C.boat ? 5 : C.moto ? 9 : 7.5; }
    f.a = a; f.b = b; f.cap = Math.atan2(ub, ua); f.t = 0;
  }
  function fleches(st, dt) {
    var i, o, f, p, bl = st.rt.bullets, ca, sa; nF = 0;
    for (i = 0; i < bl.length; i++) if (bl[i].arme === 'ventouse') { p = bl[i]; fleche(p.x, 12.6, p.y, Math.atan2(p.vy, p.vx), 0, temps * 14); }
    for (i = 0; i < FC.length; i++) {
      f = FC[i]; if (f.id == null) continue; o = trouver(st, f); f.t += dt; if (!o || f.t > 4.3 || f.t > 0.5 && !(o.colle > 0)) { if (o) gerbe(ET, o.x, o.y, sommet(o.x, o.y) + f.h + 4, 2, '#FF6B7A', 26, 0.5, 3); f.id = null; continue; }
      ca = Math.cos(o.a); sa = Math.sin(o.a); p = Math.exp(-f.t * 4) * 0.34; if (Math.abs(o.x - vx0) > 700 || Math.abs(o.y - vy0) > 700) continue;
      fleche(o.x + ca * f.a - sa * f.b, (V.CARS[o.type] && V.CARS[o.type].boat ? MER : sommet(o.x, o.y)) + f.h, o.y + sa * f.a + ca * f.b, o.a + f.cap + Math.sin(f.t * 44) * p, -0.12 + Math.cos(f.t * 51) * p, 0.4);
    }
    fl.count = nF; fl.visible = nF > 0; if (nF) fl.instanceMatrix.needsUpdate = true;
  }
  function flechee(id, ped) { for (var i = 0; i < FC.length; i++) if (FC[i].id === id && FC[i].ped === ped) return true; return false; }

  /* ---------- lumière unique (toujours présente : pas de recompilation des matériaux) ---------- */
  var lampe = new THREE.PointLight(0xffa050, 0, 460, 2); lampe.castShadow = false; lampe.position.set(0, -400, 0); scene.add(lampe);
  var L = { t: 0, d: 1, f: 0 };
  function eclairer(x, y, h, col, force, duree) {
    var cour = L.t > 0 ? L.f * L.t / L.d : 0; if (cour > force) return;
    lampe.position.set(x, h, y); lampe.color.set(col); L.t = L.d = duree; L.f = force;
  }
  function eclat(x, y, h, col, force) {
    force = force == null ? 1 : force; h = h == null ? 10 : h;
    gerbe(E, x, y, h, 8 + 10 * force, col || '#FFD23F', 90 + 130 * force, 0.5, 0.9 + force * 0.4);
    naitre(LU, x, y, h, 0, 0, 0, 0.16, 26 + 34 * force, col || '#FFD23F'); eclairer(x, y, h + 6, col || '#FFD23F', 1.2 * force, 0.18);
  }

  /* ---------- explosion ---------- */
  function pres(x, y, d) { return Math.max(0, Math.min(1, 1.25 - Math.hypot(x - vx0, y - vy0) / d)); }
  function explosion(x, y, col) {
    var h = Math.max(0, solY(x, y)) + 8, i, a, s, eau = solY(x, y) < -3;
    naitre(FL, x, y, h + 12, 0, 0, 0, 0.09, 170, '#FFE2A0', R() * 3); naitre(LU, x, y, h + 12, 0, 0, 20, 0.4, 210, '#C8702A');
    for (i = 0; i < 24 * dens; i++) { a = R() * PI2; s = 25 + R() * 115; naitre(BO, x + Math.cos(a) * 6, y + Math.sin(a) * 6, h + R() * 14, Math.cos(a) * s, Math.sin(a) * s, 20 + R() * 130, 0.75 + R() * 0.6, 22 + R() * 24, '#FFFFFF'); }
    for (i = 0; i < 8 * dens; i++) { a = R() * PI2; s = 30 + R() * 80; naitre(FE, x, y, h + R() * 20, Math.cos(a) * s, Math.sin(a) * s, 40 + R() * 90, 0.35 + R() * 0.35, 34 + R() * 26, '#FFFFFF'); }
    for (i = 0; i < 16 * dens; i++) { a = R() * PI2; s = 10 + R() * 46; naitre(FU, x + (R() - 0.5) * 22, y + (R() - 0.5) * 22, h + 12 + R() * 34, Math.cos(a) * s, Math.sin(a) * s, 34 + R() * 64, 2 + R() * 1.7, 24 + R() * 20, i % 3 ? '#3B3540' : '#5A515C'); }
    for (i = 0; i < 16 * dens; i++) { a = i / 16 / dens * PI2 + R() * 0.2; naitre(PO, x + Math.cos(a) * 16, y + Math.sin(a) * 16, h - 5, Math.cos(a) * 210, Math.sin(a) * 210, 6, 0.75 + R() * 0.3, 14 + R() * 8, eau ? '#EAF6FF' : '#B9A58C'); }
    gerbe(E, x, y, h + 6, 34, '#FFB347', 330, 1.05, 1.5, 330); gerbe(E, x, y, h + 6, 14, '#FFF1A8', 230, 0.7, 1.1, 260);
    if (eau) gerbe(EC, x, y, MER + 2, 26, '#FFFFFF', 110, 1.1, 9, 230);
    debris(x, y, h + 4, 15, col || '#FF8A3D', 170);
    tache(4, x, y, 210, 0.75, 0.75); tache(2, x, y, 150, 0.6, 1.25); if (!eau) tache(1, x, y, 36, 26, 1);
    eclairer(x, y, h + 26, '#FF9440', 3.2, 0.95);
    secouer(12 * pres(x, y, 760));
  }
  function secouer(k) { if (k > 0.1) BetonRender.addShake(k); }

  /* ---------- textes flottants ---------- */
  var txt = []; for (var ti = 0; ti < 18; ti++) txt.push({ x: 0, y: 0, h: 0, s: '', col: '', vie: 0 });
  var tK = 0, pr = {};
  function texte(x, y, s, col, h) {
    var o = txt[tK], dec = 0; tK = (tK + 1) % txt.length;
    for (var i = 0; i < txt.length; i++) if (txt[i] !== o && txt[i].vie > 1 && Math.abs(txt[i].x - x) < 40 && Math.abs(txt[i].y - y) < 40) dec += 9;
    o.x = x; o.y = y; o.h = (h == null ? Math.max(0, solY(x, y)) + 27 : h) + dec; o.s = String(s); o.col = col || '#FFD23F'; o.vie = 1.6;
  }
  function dessinerTextes(g) {
    dessinerBulles(g);
    for (var i = 0; i < txt.length; i++) {
      var o = txt[i]; if (o.vie <= 0) continue;
      GTC3D.projeter(o.x, o.y, o.h, pr); if (!pr.devant || pr.d > 900) continue;
      var pop = Math.min(1, (1.6 - o.vie) * 7), k = Math.max(0.72, Math.min(1.1, 1.25 - pr.d / 700)) * (0.6 + 0.4 * pop + Math.sin(pop * Math.PI) * 0.25);
      g.save(); g.translate(pr.x, pr.y); g.scale(k, k); g.globalAlpha = Math.min(1, o.vie * 2.2);
      g.font = '400 21px Bungee, Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#160F24'; g.strokeText(o.s, 0, 0); g.fillStyle = o.col; g.fillText(o.s, 0, 0); g.restore();
    }
  }

  /* ---------- bulles de la rue : une phrase courte au-dessus de celui qui parle ---------- */
  var bulles = [], LB = 25;
  function bulleRue(d) {
    if (!d || !d.txt) return; var mots = String(d.txt).split(' '), l = [''], i; for (i = 0; i < mots.length; i++) { if (mots[i].length > 2 && l[l.length - 1] && (l[l.length - 1] + ' ' + mots[i]).length > LB) l.push(''); l[l.length - 1] += (l[l.length - 1] ? ' ' : '') + mots[i]; }
    for (i = bulles.length - 1; i >= 0; i--) if (d.id && bulles[i].id === d.id) bulles.splice(i, 1); if (bulles.length > 4) bulles.shift();
    bulles.push({ id: d.id || 0, x: d.x, y: d.y, l: l, t: 0, vie: 1.9 + String(d.txt).length * 0.05, p: null, w: 0 });
  }
  function majBulles(st, dt) {
    for (var i = bulles.length - 1; i >= 0; i--) {
      var b = bulles[i], L = st.rt.peds, j; b.t += dt; if (b.t > b.vie) { bulles.splice(i, 1); continue; } if (!b.id) continue;
      if (!b.p || b.p.id !== b.id || L.indexOf(b.p) < 0) { b.p = null; for (j = 0; j < L.length; j++) if (L[j].id === b.id) { b.p = L[j]; break; } }
      if (b.p) { b.x = b.p.x; b.y = b.p.y; if (b.p.mode === 'ko') b.t = b.vie; }
    }
  }
  function dessinerBulles(g) {
    var mises = [], i, j; for (i = bulles.length - 1; i >= 0; i--) {
      var b = bulles[i], h = Math.max(0, solY(b.x, b.y)) + 24; GTC3D.projeter(b.x, b.y, h, pr); if (!pr.devant || pr.d > 430) continue;
      var k = Math.max(0.74, Math.min(1.06, 1.2 - pr.d / 620)), a = Math.min(1, b.t * 7, (b.vie - b.t) * 4) * Math.min(1, (430 - pr.d) / 70), H = b.l.length * 16 + 13, x = pr.x, y = pr.y - 8 * k, W;
      g.save(); g.font = '700 14px Rubik, sans-serif'; if (!b.w) for (j = 0; j < b.l.length; j++) b.w = Math.max(b.w, g.measureText(b.l[j]).width); W = b.w + 22;
      for (j = 0; j < mises.length; j++) if (Math.abs(mises[j][0] - x) < (mises[j][2] + W * k) / 2 && Math.abs(mises[j][1] - y) < 46) y = mises[j][1] - 50 * k; mises.push([x, y, W * k]);
      g.globalAlpha = Math.max(0, a); g.translate(x, y); g.scale(k * (0.8 + 0.2 * Math.min(1, b.t * 7)), k * (0.8 + 0.2 * Math.min(1, b.t * 7)));
      g.beginPath(); var x0 = -W / 2, y0 = -H - 8, r = 10; g.moveTo(x0 + r, y0); g.arcTo(-x0, y0, -x0, y0 + H, r); g.arcTo(-x0, y0 + H, x0, y0 + H, r); g.lineTo(7, y0 + H); g.lineTo(0, 0); g.lineTo(-5, y0 + H); g.arcTo(x0, y0 + H, x0, y0, r); g.arcTo(x0, y0, -x0, y0, r); g.closePath();
      g.fillStyle = '#FFFDF4'; g.strokeStyle = '#160F24'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.fill(); g.stroke(); g.fillStyle = '#231A35'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (j = 0; j < b.l.length; j++) g.fillText(b.l[j], 0, y0 + 15 + j * 16); g.restore();
    }
  }

  /* ---------- événements (mêmes informations et secousses que la vue de dessus) ---------- */
  var CONF = ['#FF3D8B', '#FFD23F', '#5EF0FF', '#3DFFA2'];
  function fete(x, y, nb) { var h = Math.max(0, solY(x, y)) + 14; for (var i = 0; i < nb * dens; i++) { var a = R() * PI2, s = 30 + R() * 130; naitre(CO, x + Math.cos(a) * 6, y + Math.sin(a) * 6, h, Math.cos(a) * s, Math.sin(a) * s, 90 + R() * 130, 1.7 + R() * 0.9, 4.2 + R() * 2, CONF[i % 4]); } }
  function sommet(x, y) { return Math.max(0, solY(x, y)); }
  function evenement(st, e) {
    var d = e.data || {}, p, i, h;
    switch (e.type) {
      case 'crash':
        h = sommet(d.x, d.y) + 7; gerbe(E, d.x, d.y, h, 8 + d.f * 22, '#FFD23F', 130 + d.f * 190, 0.55, 1.1); naitre(IM, d.x, d.y, h + 3, 0, 0, 0, 0.09, 16 + d.f * 26, '#FFF1A8');
        gerbe(PO, d.x, d.y, h - 3, 3 + d.f * 5, '#A89C94', 50, 0.8, 9, 16); if (d.f > 0.25) debris(d.x, d.y, h + 2, 2 + Math.round(d.f * 5), '#C9D6E3', 80 + d.f * 60);
        secouer(3 + d.f * 8); break;
      case 'hit': h = sommet(d.x, d.y) + 13; naitre(IM, d.x, d.y, h, 0, 0, 0, 0.11, 13, '#FFFFFF'); gerbe(E, d.x, d.y, h, 6, '#FFF4E0', 100, 0.32, 0.8); break;
      case 'ko': h = sommet(d.x, d.y) + 13; for (i = 0; i < 6; i++) naitre(ET, d.x, d.y, h, (R() - 0.5) * 52, (R() - 0.5) * 52, 34 + R() * 32, 0.9 + R() * 0.3, 5.5, i % 3 ? '#FFD23F' : '#FFF4E0'); gerbe(PO, d.x, d.y, h - 10, 4, '#B9A58C', 34, 0.7, 8, 8); break;
      case 'spark': h = 11; gerbe(E, d.x, d.y, h, 7, '#FFE66D', 130, 0.35, 0.8); naitre(LU, d.x, d.y, h, 0, 0, 0, 0.07, 14, '#FFE66D'); naitre(PO, d.x, d.y, h, 0, 0, 6, 0.6, 5, '#C9BFB4'); break;
      case 'shot':
        h = 13; naitre(FL, d.x + Math.cos(d.a) * 3, d.y + Math.sin(d.a) * 3, h, 0, 0, 0, 0.055, 10 + R() * 4, '#FFE9A0'); naitre(LU, d.x, d.y, h, 0, 0, 0, 0.07, 26, '#FFB04D'); naitre(FU, d.x, d.y, h, Math.cos(d.a) * 14, Math.sin(d.a) * 14, 5, 0.45, 3, '#C9C2CC');
        eclairer(d.x, d.y, h + 5, '#FFC66B', 1.5, 0.07); if (d.from === 'player') secouer(1.2); break;
      case 'carDead': p = null; for (i = 0; i < st.rt.cars.length; i++) if (Math.abs(st.rt.cars[i].x - d.x) < 14 && Math.abs(st.rt.cars[i].y - d.y) < 14) p = st.rt.cars[i]; explosion(d.x, d.y, p && p.type === 'police' ? '#F4F4F8' : p && p.col); break;
      case 'loot': texte(d.x, d.y, '+' + d.amount + ' €', '#7CFFB2'); gerbe(CO, d.x, d.y, 12, 5, '#7CFFB2', 40, 0.9, 4.5, 60); break;
      case 'hurt': secouer(2.5); break;
      case 'bulle': bulleRue(d); break;
      case 'swing': naitre(AR, d.x + Math.cos(d.a) * 11, d.y + Math.sin(d.a) * 11, sommet(d.x, d.y) + 13, 0, 0, 0, 0.14, 19, '#FFFFFF', -Math.PI / 2 + (R() - 0.5) * 1.2); break;
      case 'heist': p = V.playerPos(st); texte(p.x, p.y, '+' + Math.round(d.amount) + ' €', '#7CFFB2'); fete(p.x, p.y, 16); break;
      case 'gold': eclat(d.x, d.y, sommet(d.x, d.y) + 12, '#FFD23F', 1.2); texte(d.x, d.y, d.n + '/' + d.total, '#FFD23F'); break;
      case 'raceCp': p = V.playerPos(st); gerbe(E, p.x, p.y, 12, 22, '#5EF0FF', 190, 0.7, 1.2); naitre(LU, p.x, p.y, 14, 0, 0, 0, 0.25, 90, '#5EF0FF'); break;
      case 'storyOk': case 'turfWin': p = V.playerPos(st); fete(p.x, p.y, 60); break;
      case 'jobStep': if (d.money) { p = V.playerPos(st); texte(p.x, p.y, '+' + d.money + ' €', '#7CFFB2'); } break;
      // ville vivante (module 7)
      case 'rencOk': if (d.gain) texte(d.x, d.y, '+' + d.gain + ' €', '#7CFFB2'); fete(d.x, d.y, 18); break;
      case 'ramasse': eclat(d.x, d.y, sommet(d.x, d.y) + 8, '#FFD23F', 0.4); texte(d.x, d.y, d.gain ? '+' + d.gain + ' €' : '+1', d.gain ? '#7CFFB2' : '#FFD23F'); break;
      case 'splash': gerbe(EC, d.x, d.y, 16, 7, '#D8F2FF', 60, 0.7, 5, 90); gerbe(GO, d.x, d.y, 16, 14, '#CFEFFF', 90, 0.6, 0.7, 110); break;
      case 'radar': naitre(FL, d.x, d.y, 34, 0, 0, 0, 0.09, 90, '#FFFFFF'); naitre(LU, d.x, d.y, 30, 0, 0, 0, 0.22, 190, '#EAF4FF'); eclairer(d.x, d.y, 34, '#FFFFFF', 3.5, 0.2); p = V.playerPos(st); texte(p.x, p.y, d.v + ' km/h', { or: '#FFD23F', argent: '#DCE6F2', bronze: '#FFA35C' }[d.medal] || '#FFF8EC'); if (d.gain) texte(p.x, p.y, '+' + d.gain + ' €', '#7CFFB2'); break;
      case 'photo': naitre(LU, d.x + Math.cos(d.a) * 8, d.y + Math.sin(d.a) * 8, 16, 0, 0, 0, 0.2, 150, '#FFFFFF'); naitre(FL, d.x + Math.cos(d.a) * 8, d.y + Math.sin(d.a) * 8, 15, 0, 0, 0, 0.08, 36, '#FFFFFF'); eclairer(d.x, d.y, 24, '#FFFFFF', 3, 0.22); break;
      case 'grappin': eclat(d.x, d.y, MER + 12, '#5EF0FF', 1.4); gerbe(EC, d.x, d.y, MER + 2, 16, '#FFFFFF', 80, 0.9, 7, 130); fete(d.x, d.y, 20); break;
      case 'accroche': eclat(d.x, d.y, sommet(d.x, d.y) + 8, '#FF8A3D', 0.7); break;
      case 'pizza': for (i = 0; i < 3; i++) { h = Math.hypot(d.tx - d.x, d.ty - d.y) || 1; naitre(CO, d.x, d.y, 16, (d.tx - d.x) / h * 190, (d.ty - d.y) / h * 190, 60 + i * 14, 0.7, 8 - i * 2, ['#FFB347', '#E63946', '#7CFFB2'][i]); } break;
      case 'mouette': gerbe(CO, d.x, d.y, 14, 12, '#FFFFFF', 46, 1.3, 4, 60); break;
      case 'esquive': gerbe(PO, d.x, d.y, sommet(d.x, d.y) + 2, 7, '#B9A58C', 40, 0.6, 7, 12); break;
      case 'esquiveOk': texte(d.x, d.y, 'Esquivé !', '#5EF0FF'); gerbe(E, d.x, d.y, 14, 6, '#5EF0FF', 90, 0.3, 0.8); break;
      case 'repeche': p = V.playerPos(st); gerbe(GO, p.x, p.y, 14, 20, '#CFEFFF', 60, 0.7, 0.7, 80); gerbe(EC, p.x, p.y, 6, 8, '#EAF6FF', 34, 0.8, 6, 40); break;
      case 'boss': gerbe(PO, d.x, d.y, 6, 16, '#B9A58C', 120, 1.1, 14, 26); secouer(6 * pres(d.x, d.y, 700)); break;
      case 'bossCharge': gerbe(FU, d.x, d.y, 18, 9, '#4A434E', 46, 1.3, 12, 60); eclat(d.x, d.y, 24, '#FF2D55', 1); secouer(4 * pres(d.x, d.y, 700)); break;
      case 'bossCale': gerbe(FU, d.x, d.y, 20, 12, '#C9C2CC', 40, 1.6, 13, 70); for (i = 0; i < 6; i++) naitre(ET, d.x, d.y, 30, (R() - 0.5) * 70, (R() - 0.5) * 70, 34 + R() * 30, 1.2, 7, '#FFD23F'); break;
      case 'bossPhase': eclat(d.x, d.y, 22, '#FF8A3D', 2); gerbe(BO, d.x, d.y, 18, 10, '#FFFFFF', 70, 0.7, 20, 80); debris(d.x, d.y, 18, 7, '#C9D6E3', 140); secouer(7 * pres(d.x, d.y, 700)); break;
      case 'bossOk': fete(d.x, d.y, 60); break;
      // armes de fête et tôle froissée
      case 'confettis':
        h = sommet(d.x, d.y) + 13; p = d.range || 170; for (i = 0; i < 74 * dens; i++) { var u = (R() + R() - 1) * (d.cone || 0.62), s = p * 1.75 * (0.25 + R() * 0.85); naitre(CO, d.x + Math.cos(d.a) * 5, d.y + Math.sin(d.a) * 5, h, Math.cos(d.a + u) * s, Math.sin(d.a + u) * s, 14 + R() * 74, 1.3 + R() * 1.1, 3.4 + R() * 2.4, CONF[i % 4]); }
        naitre(FL, d.x + Math.cos(d.a) * 8, d.y + Math.sin(d.a) * 8, h, 0, 0, 0, 0.07, 26, '#FFE9A0'); naitre(LU, d.x, d.y, h, 0, 0, 0, 0.13, 50, '#FF9AC4'); for (i = 0; i < 5; i++) naitre(PO, d.x + Math.cos(d.a) * 7, d.y + Math.sin(d.a) * 7, h, Math.cos(d.a) * (30 + i * 22) + (R() - 0.5) * 20, Math.sin(d.a) * (30 + i * 22) + (R() - 0.5) * 20, 6, 0.6, 7, '#F2EAF0'); secouer(2.4 * pres(d.x, d.y, 400)); break;
      case 'koConfettis': fete(d.x, d.y, 26); for (i = 0; i < 4; i++) naitre(ET, d.x, d.y, sommet(d.x, d.y) + 18, (R() - 0.5) * 60, (R() - 0.5) * 60, 40 + R() * 30, 1, 5.5, '#FFD23F'); break;
      case 'tirVentouse': tirX = d.x; tirY = d.y; tirA = d.a; h = sommet(d.x, d.y) + 13; for (i = 0; i < 3; i++) naitre(PO, d.x, d.y, h, Math.cos(d.a) * 40 * i, Math.sin(d.a) * 40 * i, 3, 0.3, 3, '#F2EAF0'); break;
      case 'ventouse': coller(st, d); h = sommet(d.x, d.y) + 12; naitre(IM, d.x, d.y, h, 0, 0, 0, 0.1, 13, '#FFFFFF'); gerbe(ET, d.x, d.y, h, 4, '#FF6B7A', 44, 0.6, 3.6); texte(d.x, d.y, 'Plop !', '#FF9AA6'); break;
      case 'carHit': // éclats sortis de la tôle, du côté de celui qui frappe
        var cx = d.x, cy = d.y, o = null; for (i = 0; i < st.rt.cars.length; i++) if (st.rt.cars[i].id === d.id) o = st.rt.cars[i];
        if (o) { var C = V.CARS[o.type] || V.CARS.berline, ca = Math.cos(o.a), sa = Math.sin(o.a), ux = vx0 - cx, uy = vy0 - cy, ul = Math.hypot(ux, uy) || 1; for (i = 0; i < 50 && Math.abs((cx - o.x) * ca + (cy - o.y) * sa) < C.len * 0.52 && Math.abs((cy - o.y) * ca - (cx - o.x) * sa) < C.wid * 0.56; i++) { cx += ux / ul; cy += uy / ul; } }
        h = sommet(cx, cy) + 9; gerbe(E, cx, cy, h, 12, '#FFE3A0', 150, 0.42, 0.55); naitre(IM, cx, cy, h, 0, 0, 0, 0.09, 13, '#FFF1D0'); naitre(PO, cx, cy, h, 0, 0, 10, 0.5, 6, '#C9BFB4'); if (R() < 0.6) debris(cx, cy, h, 1, '#B9C2CC', 70); break;
    }
  }

  /* ---------- émission continue des véhicules ---------- */
  var humide = 0;
  function vehicules(st, dt) {
    var cars = st.rt.cars, feuX = 0, feuY = 0, feuD = 1e9;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i], dx = c.x - vx0, dy = c.y - vy0, d2 = dx * dx + dy * dy; if (d2 > 490000) continue;
      var C = V.CARS[c.type] || V.CARS.berline, ca = Math.cos(c.a), sa = Math.sin(c.a), v = Math.abs(c.v), k, s, w, h, x, y;
      if (C.boat) {
        if (v > 24) {
          suivre(c, 11, sillage, C);
          for (k = combien(dt * Math.min(30, v * 0.12) * dens); k > 0; k--) { w = (R() - 0.5) * C.wid * 0.7; naitre(EC, c.x - ca * C.len * 0.5 - sa * w, c.y - sa * C.len * 0.5 + ca * w, MER + 2, -ca * 20 + (R() - 0.5) * 24, -sa * 20 + (R() - 0.5) * 24, 18 + v * 0.16 * R(), 0.7 + R() * 0.4, 5 + R() * 4, '#FFFFFF'); }
          if (v > 90) for (k = combien(dt * v * 0.13 * dens); k > 0; k--) { s = R() < 0.5 ? -1 : 1; naitre(R() < 0.45 ? GO : EC, c.x + ca * C.len * 0.3 - sa * s * C.wid * 0.42, c.y + sa * C.len * 0.3 + ca * s * C.wid * 0.42, MER + 3, ca * v * 0.5 - sa * s * (30 + R() * 45), sa * v * 0.5 + ca * s * (30 + R() * 45), 25 + R() * 40, 0.5 + R() * 0.3, 3.2, '#F2FBFF'); }
        }
      } else {
        h = solY(c.x, c.y);
        if (c.boost > 0) for (k = combien(dt * 30 * dens); k > 0; k--) { w = (R() - 0.5) * C.wid * 0.5; x = c.x - ca * C.len * 0.53 - sa * w; y = c.y - sa * C.len * 0.53 + ca * w; naitre(NI, x, y, h + 4, ca * (c.v - 130), sa * (c.v - 130), 4, 0.2, 9 + R() * 4, R() < 0.6 ? '#5EF0FF' : '#B3F7FF'); if (R() < 0.25) naitre(E, x, y, h + 4, ca * (c.v - 200), sa * (c.v - 200), 20, 0.25, 0.8, '#5EF0FF'); }
        if (c.skid && v > 30) {
          suivre(c, 5, tracePneus, C);
          for (k = combien(dt * 38 * dens); k > 0; k--) { s = C.moto ? 0 : (R() < 0.5 ? -1 : 1); w = C.len * 0.32 + c.v * dt * R(); x = c.x - ca * w - sa * s * C.wid * 0.4; y = c.y - sa * w + ca * s * C.wid * 0.4; naitre(humide > 0.4 ? BR : PN, x, y, h + 3, ca * c.v * 0.15 + (R() - 0.5) * 22, sa * c.v * 0.15 + (R() - 0.5) * 22, 5 + R() * 7, 0.7 + R() * 0.7, 9 + R() * 5, '#E2DCE6'); }
        }
        if (humide > 0.22 && v > 70 && c.hp > 0) for (k = combien(dt * Math.min(60, v * 0.2) * humide * dens * (c.drv === 'player' ? 1 : 0.4)); k > 0; k--) { s = C.moto ? 0 : (R() < 0.5 ? -1 : 1); x = c.x - ca * C.len * 0.38 - sa * s * C.wid * 0.42; y = c.y - sa * C.len * 0.38 + ca * s * C.wid * 0.42; if (R() < 0.45) naitre(GO, x, y, h + 2, ca * c.v * 0.35 - sa * s * 30 * R(), sa * c.v * 0.35 + ca * s * 30 * R(), 26 + R() * 34, 0.4, 0.55, '#CFE6FF'); else naitre(BR, x, y, h + 3, ca * c.v * 0.4, sa * c.v * 0.4, 12 + R() * 14, 0.5 + R() * 0.35, 8, '#DCE8F4'); }
        else if (v > 90 && h > 1 && V.tileAt(c.x, c.y) === 3) for (k = combien(dt * 16 * dens); k > 0; k--) naitre(PO, c.x - ca * C.len * 0.4 + (R() - 0.5) * C.wid, c.y - sa * C.len * 0.4 + (R() - 0.5) * C.wid, h + 2, ca * c.v * 0.12, sa * c.v * 0.12, 8, 0.8, 8, '#A08A5E');
      }
      if (c.colle > 0 && !flechee(c.id, false)) for (k = combien(dt * 26 * dens); k > 0; k--) { w = (R() - 0.5) * C.wid; s = (R() - 0.2) * C.len * 0.6; naitre(CO, c.x + ca * s - sa * w, c.y + sa * s + ca * w, sommet(c.x, c.y) + 15 + R() * 5, c.v * ca * 0.3 + (R() - 0.5) * 40, c.v * sa * 0.3 + (R() - 0.5) * 40, 12 + R() * 30, 1.1, 3.6, CONF[(R() * 4) | 0]); }
      if (c.panne && c.hp > 0) { // moteur chaud : bouffées de vapeur blanche au-dessus du capot ouvert
        w = 0.55 + 0.45 * Math.sin(temps * 1.7 + (c.id % 7)); for (k = combien(dt * (4 + 15 * w) * dens); k > 0; k--) { s = C.len * (0.26 + R() * 0.12); x = (R() - 0.5) * C.wid * 0.4; naitre(FU, c.x + ca * s - sa * x, c.y + sa * s + ca * x, sommet(c.x, c.y) + 11, (R() - 0.5) * 9 + 4, (R() - 0.5) * 9, 20 + R() * 22, 1.1 + R() * 0.7, 4 + R() * 4, '#E4EAEC'); }
      } else if (c.hp < c.maxhp * 0.35 || c.burnT > 0) { // capot qui fume, puis épave en feu
        h = (C.boat ? MER : solY(c.x, c.y)); var mort = c.hp <= 0, brule = c.burnT > 0;
        for (k = combien(dt * (brule ? 15 : mort ? 5 : 8) * dens); k > 0; k--) naitre(FU, c.x + ca * (mort ? (R() - 0.5) * C.len * 0.5 : C.len * 0.3) + (R() - 0.5) * 6, c.y + sa * (mort ? (R() - 0.5) * C.len * 0.5 : C.len * 0.3) + (R() - 0.5) * 6, h + 12, c.v * ca * 0.3 + (R() - 0.5) * 10, c.v * sa * 0.3 + (R() - 0.5) * 10, 16 + R() * 14, mort ? 2.6 + R() : 1.3, mort ? 13 + R() * 9 : 6 + R() * 4, mort ? '#2A2530' : c.hp < c.maxhp * 0.18 ? '#5B5560' : '#A7A0AE');
        if (brule || mort) {
          for (k = combien(dt * (brule ? 34 : 9) * dens); k > 0; k--) { w = (R() - 0.5) * C.wid * 0.7; s = (R() - 0.5) * C.len * 0.75; x = c.x + ca * s - sa * w; y = c.y + sa * s + ca * w; naitre(R() < 0.55 ? BO : FE, x, y, h + 7 + R() * 5, (R() - 0.5) * 8, (R() - 0.5) * 8, 14 + R() * 26, 0.4 + R() * 0.35, brule ? 9 + R() * 8 : 5 + R() * 4, '#FFFFFF'); }
          if (brule && R() < dt * 10) naitre(E, c.x, c.y, h + 14, (R() - 0.5) * 50, (R() - 0.5) * 50, 60 + R() * 50, 0.8, 0.7, '#FFB347');
          if (brule && d2 < feuD) { feuD = d2; feuX = c.x; feuY = c.y; }
        }
      }
    }
    if (feuD < 160000 && L.t <= 0) eclairer(feuX, feuY, 24, '#FF8A3D', 1.4 + R() * 0.7, 0.09);
  }

  /* ---------- simulation et envoi à la carte graphique ---------- */
  function avancer(dt) {
    for (var i = n - 1; i >= 0; i--) {
      VIE[i] -= dt; if (VIE[i] <= 0) { retirer(i); continue; }
      var t = TY[TT[i]], f = Math.max(0, 1 - t.fr * dt);
      VX[i] *= f; VY[i] *= f; VH[i] = VH[i] * f - t.g * dt; X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Hh[i] += VH[i] * dt; TA[i] = Math.max(0.1, TA[i] + t.cr * dt); RO[i] += VR[i] * dt;
      if (t.g > 0 && Hh[i] < SO[i] + 0.8 && VH[i] < 0) {
        Hh[i] = SO[i] + 0.8;
        if (t.reb && VH[i] < -30) { VH[i] *= -t.reb; VX[i] *= 0.7; VY[i] *= 0.7; } else { VH[i] = 0; VX[i] *= 0.8; VY[i] *= 0.8; if (TT[i] === GO) VIE[i] = 0.001; if (TT[i] === CO) VR[i] = 0; }
      }
    }
  }
  function peindre(st, lum) {
    var dk = lum ? lum.dark / 0.55 : 0, wa = lum ? lum.warm : 0, lr = (1 - dk * 0.62) * (1 + wa * 0.06), lg = (1 - dk * 0.6) * (1 - wa * 0.06), lb = (1 - dk * 0.48) * (1 - wa * 0.16);
    var N = bacs[0], A = bacs[1], i, k, r, g, b, a, t, pas; N.n = A.n = tr.n = 0;
    for (pas = 0; pas < 2; pas++) for (i = 0; i < n; i++) { // d'abord les fumées, puis les flammes et le reste par-dessus
      t = TY[TT[i]]; if (t.bac === 2) { if (pas) continue; } else if ((t.ec ? 0 : 1) !== pas) continue;
      k = 1 - VIE[i] / MAX[i]; r = CR[i]; g = CG[i]; b = CB[i]; if (t.ec) { r *= lr; g *= lg; b *= lb; }
      if (t.bac === 2) { a = Math.min(1, (1 - k) * 2) * t.op; trait(X[i], Hh[i], Y[i], X[i] - VX[i] * t.lon, Hh[i] - VH[i] * t.lon, Y[i] - VY[i] * t.lon, Math.max(0.35, TA[i] * (1 - k * 0.5)), a, r, g, b); continue; }
      a = t.op;
      if (TT[i] === BO || TT[i] === FE) {
        if (k < 0.22) { r = 1; g = 0.96 - k * 0.8; b = 0.72 - k * 2.3; } else if (k < 0.6) { var q = (k - 0.22) / 0.38; r = 1 - q * 0.12; g = 0.78 - q * 0.5; b = 0.21 - q * 0.13; } else { var w = (k - 0.6) / 0.4; r = 0.88 - w * 0.7; g = 0.28 - w * 0.15; b = 0.08 + w * 0.07; }
        a *= k < 0.5 ? 1 : (1 - k) * 2; if (TT[i] === BO) a *= 0.92;
      } else if (TT[i] === FU || TT[i] === PN || TT[i] === PO || TT[i] === BR) a *= Math.min(1, k * 9) * (1 - k) * (1.25 - k * 0.25);
      else if (TT[i] === FL || TT[i] === IM) a = 1; else a *= Math.min(1, (1 - k) * 2);
      ecrire(t.bac ? A : N, i, t, r, g, b, Math.min(1, a), TA[i], TT[i] === CO ? Math.abs(Math.cos(temps * 9 + i)) : 1);
    }
    // étoiles qui tournent au-dessus des K.O.
    var ps = st.rt.peds; for (i = 0; i < ps.length; i++) if (ps[i].mode === 'ko' && Math.abs(ps[i].x - vx0) < 380 && Math.abs(ps[i].y - vy0) < 380) for (k = 0; k < 3; k++) { a = temps * 3.4 + k * 2.094 + i; point(N, ps[i].x + Math.cos(a) * 8, sommet(ps[i].x, ps[i].y) + 13 + Math.sin(temps * 2.3 + k) * 1.2, ps[i].y + Math.sin(a) * 8, 2, Math.sin(a) * 0.5, 1, 0.8, 0.22, 1, 4, 1); }
    // spirale d'étoiles, plus haute, au-dessus des étourdis encore debout
    for (i = 0; i < ps.length; i++) if (ps[i].mode === 'etourdi' && Math.abs(ps[i].x - vx0) < 380 && Math.abs(ps[i].y - vy0) < 380) { g = sommet(ps[i].x, ps[i].y) + (ps[i].petit ? 14.5 : 20.5); for (k = 0; k < 4; k++) { a = temps * 5 + k * 1.571 + i; r = 4.4 + k * 0.5; point(N, ps[i].x + Math.cos(a) * r, g + k * 0.55 + Math.sin(temps * 3 + k) * 0.6, ps[i].y + Math.sin(a) * r, 2, a, k % 2 ? 0.62 : 1, k % 2 ? 0.95 : 0.82, k % 2 ? 1 : 0.24, 1, 3.4, 1); } }
    // balles traçantes
    var bl = st.rt.bullets; for (i = 0; i < bl.length; i++) { var o = bl[i]; if (o.arme === 'ventouse') continue; trait(o.x, 12.4, o.y, o.x - o.vx * 0.042, 12.4, o.y - o.vy * 0.042, 1.05, 1, 1, o.from === 'player' ? 0.82 : 0.5, o.from === 'player' ? 0.35 : 0.3); }
    var ech = ctx.renderer.domElement.height * 0.5 * camera.projectionMatrix.elements[5];
    for (i = 0; i < 2; i++) { var c = bacs[i]; c.m.visible = c.n > 0; c.g.setDrawRange(0, c.n); if (c.n) { envoyer(c.aP, c.n); envoyer(c.aC, c.n); envoyer(c.aR, c.n); } c.u.uE.value = ech; }
    tr.m.visible = tr.n > 0; tr.g.instanceCount = tr.n; if (tr.n) { envoyer(tr.aA, tr.n); envoyer(tr.aB, tr.n); envoyer(tr.aC, tr.n); }
    if (sol.hi >= 0) {
      var o0 = sol.lo * 4, nb = (sol.hi - sol.lo + 1) * 4;
      [sol.aP, sol.aE, sol.aI].forEach(function (at) { at.updateRange.offset = o0 * at.itemSize; at.updateRange.count = nb * at.itemSize; at.needsUpdate = true; }); sol.lo = 1e9; sol.hi = -1;
    }
    sol.u.uT.value = temps; sol.u.uL.value = 1 - dk * 0.5;
  }
  function montrer(v) { bacs[0].m.visible = bacs[1].m.visible = tr.m.visible = sol.m.visible = v; if (!v) { deb.visible = fl.visible = false; lampe.intensity = 0; } }

  function maj(vue) {
    var st = vue.st, dt = Math.min(0.06, vue.dt || 0);
    if (vue.demo) { n = 0; montrer(false); return; }
    sol.m.visible = true; temps += dt; vx0 = vue.x; vy0 = vue.y;
    humide = ctx.humide != null ? ctx.humide : vue.meteo && vue.meteo.rain > 0.1 ? 1 : 0;
    if (dt > 0) {
      majBulles(st, dt); vehicules(st, dt); avancer(dt); majDebris(dt);
      L.t = Math.max(0, L.t - dt); lampe.intensity = L.t > 0 ? L.f * (L.t / L.d) * (0.85 + R() * 0.3) : 0;
      for (var i = 0; i < txt.length; i++) if (txt[i].vie > 0) { txt[i].vie -= dt; txt[i].h += dt * (txt[i].vie > 1.1 ? 22 : 8); }
    }
    fleches(st, dt); peindre(st, vue.lum);
  }
  function qualite(q) { dens = [0.45, 0.75, 1][q.niveau]; }
  if (ctx.q) qualite(ctx.q);
  function region() { // plus aucune trace de l'ancienne rue : particules, pneus, débris, textes, bulles
    n = 0; for (var i = 0; i < sol.I.length; i += 4) sol.I[i] = -999; sol.lo = 0; sol.hi = NQ - 1; suivis.forEach(function (s) { s.id = -1; }); D.forEach(function (d) { d.vie = 0; }); txt.forEach(function (x) { x.vie = 0; }); bulles.length = 0; L.t = 0;
  }
  return { maj: maj, region: region, evenement: evenement, qualite: qualite, texte: texte, particule: particule, eclat: eclat, explosion: explosion, dessinerTextes: dessinerTextes };
};
