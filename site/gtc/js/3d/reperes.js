/* Grand Thune City 3D — partie « reperes » : tout ce qui guide le joueur.
 * Au sol : halos, colonnes de lumière, itinéraire GPS, cônes de vigilance, zones, portes de course « soleil rayé », billets dorés.
 * À l'écran (overlay) : épingles, distances, flèches de bord, jauges, bulles, pseudos, textes flottants (partie « effets »).
 * Dernière partie de l'ordre : elle efface l'overlay au début de maj. 5 appels de dessin au plus.
 */
GTC3D.parties.reperes = function (ctx) {
  'use strict';
  var THREE = ctx.THREE, V = ctx.V, scene = ctx.scene, camera = ctx.camera, solY = ctx.solY, MER = ctx.MER, ville = ctx.ville;
  var OUT = '#160F24', ROSE = '#FF3D8B', JAUNE = '#FFD23F', CYAN = '#5EF0FF', VERT = '#3DFFA2', ROUGE = '#FF2D55';
  var PI2 = Math.PI * 2, NS = 90, NC = 72, PORTEE = 620;
  var g = ctx.overlay.getContext('2d'), X = null, vue = null, st = null, t = 0, W = 1, H = 1, dt = 0, jour = 1;
  var camX = 0, camY = 0, camH = 0, avX = 1, avY = 0, drX = 0, drY = 1;

  var teintes = {};
  function rgb(hex) {
    var c = teintes[hex]; if (c) return c;
    var n = /^#[0-9a-f]{6}$/i.test(hex || '') ? parseInt(hex.slice(1), 16) : 0xff3d8b;
    return (teintes[hex] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
  }
  function hyp(a, b) { return Math.sqrt(a * a + b * b); }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sol2(x, y) { var h = solY(x, y); return h < -3 ? MER + 1.4 : h > 2 ? h + 1.2 : 2.3; } // au-dessus du trottoir comme de la chaussée

  /* ---------- shaders communs ---------- */
  var BR = '#ifdef USE_FOG\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear;uniform float fogFar;\n#endif\n#endif\nvarying float vZ;\nfloat voile(){\n#ifdef USE_FOG\n#ifdef FOG_EXP2\nreturn exp(-fogDensity*fogDensity*vZ*vZ);\n#else\nreturn 1.0-smoothstep(fogNear,fogFar,vZ);\n#endif\n#else\nreturn 1.0;\n#endif\n}\n';
  var uT = { value: 0 }, uJ = { value: 1 };
  function matiere(vs, fs, plus) {
    var u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, plus || {}]); u.uT = uT; u.uJ = uJ;
    // fondu « prémultiplié » : la même matière éclaire la nuit et reste lisible en plein jour (uJ = part opaque)
    return new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: BR + 'uniform float uT;uniform float uJ;' + fs, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  }
  function lot(base, max, mat, ordre) {
    var geo = new THREE.InstancedBufferGeometry(), k; for (k in base.attributes) geo.setAttribute(k, base.attributes[k]); if (base.index) geo.setIndex(base.index);
    var b = { n: 0, P: new Float32Array(max * 4), C: new Float32Array(max * 4), R: new Float32Array(max * 4), max: max, geo: geo, at: [] };
    [['iP', b.P], ['iC', b.C], ['iR', b.R]].forEach(function (a) { var at = new THREE.InstancedBufferAttribute(a[1], 4); at.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(a[0], at); b.at.push(at); });
    geo.instanceCount = 0; b.m = new THREE.Mesh(geo, mat); b.m.frustumCulled = false; b.m.renderOrder = ordre; b.m.visible = false; scene.add(b.m); return b;
  }
  function poser(b, x, h, y, r, col, a, p0, p1, p2, p3) {
    if (b.n >= b.max || a <= 0.003) return; var q = b.n++ * 4, c = rgb(col);
    b.P[q] = x; b.P[q + 1] = h; b.P[q + 2] = y; b.P[q + 3] = r; b.C[q] = c[0]; b.C[q + 1] = c[1]; b.C[q + 2] = c[2]; b.C[q + 3] = a; b.R[q] = p0; b.R[q + 1] = p1; b.R[q + 2] = p2; b.R[q + 3] = p3;
  }
  function vider(b) { b.m.visible = b.n > 0; b.geo.instanceCount = b.n; if (b.n) for (var i = 0; i < 3; i++) { b.at[i].updateRange.offset = 0; b.at[i].updateRange.count = b.n * 4; b.at[i].needsUpdate = true; } }

  /* ---------- marques au sol : 0 halo, 1 cible, 2 cône de vigilance, 3 jauge, 4 zone, 5 lueur ---------- */
  var plan = new THREE.BufferGeometry(); plan.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); plan.setIndex([0, 2, 1, 0, 3, 2]);
  var matSol = matiere(
    'attribute vec4 iP;attribute vec4 iC;attribute vec4 iR;varying vec2 vQ;varying vec4 vC;varying vec4 vR;varying float vZ;void main(){float c=cos(iR.w),s=sin(iR.w);vQ=position.xz;vec2 p=vec2(c*vQ.x-s*vQ.y,s*vQ.x+c*vQ.y)*iP.w;vC=iC;vR=iR;vec4 m=modelViewMatrix*vec4(iP.x+p.x,iP.y,iP.z+p.y,1.0);vZ=-m.z;gl_Position=projectionMatrix*m;}',
    'varying vec2 vQ;varying vec4 vC;varying vec4 vR;float an(float r,float c,float w){return 1.0-smoothstep(w*0.5,w,abs(r-c));}' +
    'void main(){float r=length(vQ),a=0.0,op=uJ;if(r>1.0)discard;float A=atan(vQ.y,vQ.x);vec3 c=vC.rgb;float k=vR.x;' +
    'if(k<0.5){float o=fract(uT*0.45+vR.y);a=an(r,0.86,0.09)*0.95+pow(1.0-r,1.5)*0.55+an(r,o*0.86,0.07)*(1.0-o)*0.7;}' +
    'else if(k<1.5){float o=fract(uT*0.8);a=an(r,0.9,0.07)+an(r,0.62,0.05)*step(0.35,fract(A*0.63662+uT*0.35))*0.9+(1.0-r)*0.4+an(r,1.0-o,0.08)*o*0.7;}' +
    'else if(k<2.5){float d=0.65-abs(A);if(d<0.0)discard;float o=fract(r*3.0-uT*0.7);a=(1.0-r)*0.62+(1.0-smoothstep(0.0,0.035,d*r))*0.75*(1.0-r*0.6)+smoothstep(0.75,1.0,o)*0.28*(1.0-r)+an(r,0.97,0.025)*0.5;a*=smoothstep(0.03,0.09,r);}' +
    'else if(k<3.5){float f=fract(A*0.1591549+0.25);float an1=an(r,0.86,0.15);a=an1;if(f>vR.y){c=vec3(0.086,0.059,0.141);a*=0.6;op=1.0;}else op=max(uJ,0.8);}' +
    'else if(k<4.5){a=an(r,0.985,0.014)*step(0.4,fract(A*vR.y+uT*0.6))+an(r,0.97,0.03)*0.25;}' +
    'else a=pow(1.0-r,1.8);' +
    'a=min(1.0,a)*vC.a*voile();gl_FragColor=vec4(c*a,a*op);}');
  var marques = lot(plan, NS, matSol, 6);
  function sol(type, x, y, r, col, a, p1, rot, h) { poser(marques, x, h == null ? sol2(x, y) : h, y, r, col, a, type, p1 || 0, 0, rot || 0); }

  /* ---------- colonnes de lumière : 0 faisceau, 1 rideau de zone ---------- */
  var cyl = new THREE.CylinderGeometry(1, 1, 1, 36, 1, true); cyl.translate(0, 0.5, 0); cyl.deleteAttribute('normal');
  var matCol = matiere(
    'attribute vec4 iP;attribute vec4 iC;attribute vec4 iR;varying vec2 vU;varying vec4 vC;varying vec4 vR;varying float vZ;varying float vB;void main(){vU=vec2(uv.x,position.y);vC=iC;vR=iR;vec4 m=modelViewMatrix*vec4(iP.x+position.x*iP.w,iP.y+position.y*iR.y,iP.z+position.z*iP.w,1.0);vZ=-m.z;vec3 n=normalize(normalMatrix*vec3(position.x,0.0,position.z));vB=abs(n.z);gl_Position=projectionMatrix*m;}',
    'varying vec2 vU;varying vec4 vC;varying vec4 vR;varying float vB;void main(){float a,y=vU.y;if(vR.x<0.5){float o=0.5+0.5*sin(y*vR.y*0.16-uT*4.0);a=pow(1.0-y,1.7)*(0.3+0.45*vB+0.25*o)*smoothstep(18.0,60.0,vZ);}' +
    'else{float d=fract(vU.x*vR.z+uT*0.12);a=(pow(1.0-y,1.8)*0.5+(1.0-smoothstep(0.0,0.05,y))*0.7)*(0.45+0.55*step(0.42,d))*smoothstep(8.0,40.0,vZ);}a*=vC.a*voile();gl_FragColor=vec4(vC.rgb*a,a*uJ*0.8);}');
  var colonnes = lot(cyl, NC, matCol, 7);
  function colonne(x, y, r, h, col, a, type, n) { poser(colonnes, x, solY(x, y) < -3 ? MER : Math.max(0.5, solY(x, y) - 1), y, r, col, a, type || 0, h, n || 0, 0); }

  /* ---------- portes de course : un demi-soleil rayé que l'on traverse ---------- */
  var geoPorte = (function () {
    var a = new THREE.TorusGeometry(1, 0.05, 8, 40, Math.PI).toNonIndexed(), b = new THREE.CircleGeometry(0.95, 40, 0, Math.PI).toNonIndexed(), s1 = new THREE.CylinderGeometry(0.1, 0.13, 0.16, 10).toNonIndexed(), s2 = s1.clone(); s1.translate(-1, 0.02, 0); s2.translate(1, 0.02, 0);
    var P = [], N = [], K = [], q = new THREE.BufferGeometry();
    [[a, 0], [b, 1], [s1, 2], [s2, 2]].forEach(function (e) { var p = e[0].attributes.position, n = e[0].attributes.normal; for (var i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(e[1]); } });
    q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); return q;
  })();
  var matPorte = matiere(
    'attribute float aK;attribute vec4 iP;attribute vec4 iC;attribute vec4 iR;varying vec3 vL;varying vec4 vC;varying vec4 vR;varying float vK;varying float vN;varying float vZ;void main(){float c=cos(iR.x),s=sin(iR.x);vL=position;vC=iC;vR=iR;vK=aK;vec3 p=position*iP.w;vec3 w=vec3(iP.x-s*p.x+c*p.z,iP.y+p.y,iP.z+c*p.x+s*p.z);vN=normal.y*0.5+0.5;vec4 m=modelViewMatrix*vec4(w,1.0);vZ=-m.z;gl_Position=projectionMatrix*m;}',
    'varying vec3 vL;varying vec4 vC;varying vec4 vR;varying float vK;varying float vN;void main(){float a,op;vec3 c;float r=length(vL.xy);' +
    'if(vK<0.5){float A=atan(vL.y,vL.x)*0.31831;c=vC.rgb*(0.6+0.5*vN);if(vR.y>0.5)c=mix(vec3(0.09,0.06,0.14),vec3(1.0,0.97,0.93),step(0.5,fract(A*12.0)));else c=mix(c,vec3(1.0),0.65*smoothstep(0.86,1.0,1.0-abs(fract(A-uT*0.5)-0.5)*2.0));a=1.0;op=1.0;}' +
    'else if(vK>1.5){c=vec3(0.12,0.08,0.2)*(0.7+vN);a=1.0;op=1.0;}' +
    'else{float y=vL.y,b=fract(y*7.0+uT*0.25),w=mix(0.62,0.12,y);a=smoothstep(w,w+0.12,b)*(1.0-smoothstep(0.94,1.0,b));c=mix(vec3(1.0,0.24,0.55),vec3(1.0,0.82,0.25),y*1.05);a*=0.6+0.15*sin(uT*5.0)*vR.z;a+=0.35*smoothstep(0.8,0.95,r);op=uJ;}' +
    'a*=vC.a*voile()*(vK>0.5&&vK<1.5?smoothstep(20.0,110.0,vZ):1.0);gl_FragColor=vec4(c*a,a*op);}');
  var portes = lot(geoPorte, 2, matPorte, 8);

  /* ---------- itinéraire GPS ---------- */
  var NG = 170, gps = { ref: null, sig: 0, n: 0, P: new Float32Array(NG * 6), U: new Float32Array(NG * 6), cx: new Float32Array(NG), cy: new Float32Array(NG), s: new Float32Array(NG) };
  (function () {
    var q = new THREE.BufferGeometry(), ix = []; for (var i = 0; i < NG - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    gps.aP = new THREE.BufferAttribute(gps.P, 3); gps.aU = new THREE.BufferAttribute(gps.U, 3); q.setAttribute('position', gps.aP); q.setAttribute('aU', gps.aU); q.setIndex(ix); q.setDrawRange(0, 0);
    var m = matiere(
      'attribute vec3 aU;varying vec3 vU;varying float vZ;void main(){vU=aU;vec4 m=modelViewMatrix*vec4(position,1.0);vZ=-m.z;gl_Position=projectionMatrix*m;}',
      'uniform vec3 uG;varying vec3 vU;void main(){float w=abs(vU.y),d=fract((vU.x-w*7.0+uT*34.0)/24.0),f=fwidth((vU.x-w*7.0)/24.0),e=min(0.12,f)+0.02;float ch=smoothstep(0.0,e,d)*(1.0-smoothstep(0.44,0.44+e,d));ch=mix(ch,0.45,smoothstep(0.25,0.7,f));float b=1.0-smoothstep(0.72,1.0,w);' +
      'vec3 c=mix(vec3(1.0,0.2,0.52),vec3(1.0,0.66,0.32),ch*0.75);float a=b*(0.3+0.62*ch)+smoothstep(0.7,0.84,w)*(1.0-smoothstep(0.9,1.0,w))*0.5;a*=smoothstep(uG.x+14.0,uG.x+60.0,vU.z)*(1.0-smoothstep(uG.y-260.0,uG.y,vU.z));a*=voile();gl_FragColor=vec4(c*a,a*mix(0.45,0.92,uJ));}', { uG: { value: new THREE.Vector3() } });
    m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6; m.extensions.derivatives = true;
    gps.m = new THREE.Mesh(q, m); gps.m.frustumCulled = false; gps.m.renderOrder = 5; gps.m.visible = false; gps.geo = q; gps.u = m.uniforms.uG.value; scene.add(gps.m);
  })();
  function point(x, y) { // ajoute un point échantillonné tous les 16 u au plus
    var k = gps.n; if (k >= NG) return false;
    if (k && hyp(x - gps.cx[k - 1], y - gps.cy[k - 1]) < 1.5) return true;
    gps.cx[k] = x; gps.cy[k] = y; gps.n++; return true;
  }
  function segment(x0, y0, x1, y1) { var L = hyp(x1 - x0, y1 - y0), q = Math.max(1, Math.ceil(L / 16)); for (var i = 0; i <= q; i++) if (!point(x0 + (x1 - x0) * i / q, y0 + (y1 - y0) * i / q)) return false; return true; }
  function batirGps(r) {
    var p = r.pts, i, m = p.length; gps.n = 0;
    var px = p[0].x, py = p[0].y, plein = false;
    for (i = 1; i < m && !plein; i++) {
      var q = p[i], sx = q.x, sy = q.y, ok = true;
      if (i < m - 1) { // virage arrondi
        var a = p[i + 1], l0 = hyp(q.x - px, q.y - py) || 1, l1 = hyp(a.x - q.x, a.y - q.y) || 1, c = Math.min(26, l0 * 0.5, l1 * 0.5), ax = q.x + (px - q.x) / l0 * c, ay = q.y + (py - q.y) / l0 * c, bx = q.x + (a.x - q.x) / l1 * c, by = q.y + (a.y - q.y) / l1 * c;
        ok = segment(px, py, ax, ay);
        for (var j = 1; j <= 5 && ok; j++) { var u = j / 5, v = 1 - u; ok = point(v * v * ax + 2 * v * u * q.x + u * u * bx, v * v * ay + 2 * v * u * q.y + u * u * by); }
        sx = bx; sy = by;
      } else ok = segment(px, py, q.x, q.y);
      px = sx; py = sy; plein = !ok;
    }
    var n = gps.n, s = 0; for (i = 0; i < n; i++) { if (i) s += hyp(gps.cx[i] - gps.cx[i - 1], gps.cy[i] - gps.cy[i - 1]); gps.s[i] = s; }
    for (i = 0; i < n; i++) {
      var i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), dx = gps.cx[i1] - gps.cx[i0], dy = gps.cy[i1] - gps.cy[i0], L = hyp(dx, dy) || 1, nx = -dy / L * 7.5, ny = dx / L * 7.5, x = gps.cx[i], y = gps.cy[i];
      var h = Math.max(solY(x, y), solY(gps.cx[i0], gps.cy[i0]), solY(gps.cx[i1], gps.cy[i1]), solY(x + nx, y + ny), solY(x - nx, y - ny)) + 0.7, k = i * 6;
      gps.P[k] = x + nx; gps.P[k + 1] = h; gps.P[k + 2] = y + ny; gps.P[k + 3] = x - nx; gps.P[k + 4] = h; gps.P[k + 5] = y - ny;
      var reste = r.d - gps.s[i]; gps.U[k] = gps.U[k + 3] = reste; gps.U[k + 1] = -1; gps.U[k + 4] = 1; gps.U[k + 2] = gps.U[k + 5] = gps.s[i]; // compté depuis l'arrivée : les chevrons ne sautent pas quand la route est recalculée
    }
    gps.u.y = plein ? gps.s[n - 1] : gps.s[n - 1] + 270; gps.aP.needsUpdate = gps.aU.needsUpdate = true; gps.geo.setDrawRange(0, Math.max(0, (n - 1) * 6));
  }
  function majGps() {
    var r = st.rt.gps; if (!r || r.pts.length < 2 || st.rt.inside) { gps.m.visible = false; gps.ref = null; return; }
    if (r !== gps.ref) { gps.ref = r; batirGps(r); }
    var best = 1e18, bs = 0, px = vue.x, py = vue.y; // avancement du joueur le long du ruban
    for (var i = 0; i < gps.n && gps.s[i] < 620; i++) { var dx = gps.cx[i] - px, dy = gps.cy[i] - py, d = dx * dx + dy * dy; if (d < best) { best = d; bs = gps.s[i]; } }
    gps.u.x = bs; gps.m.visible = gps.n > 1;
  }

  /* ---------- billets dorés ---------- */
  var ors = null, oO = new THREE.Object3D();
  function creerOrs(nb) {
    var c = document.createElement('canvas'); c.width = 128; c.height = 64; var q = c.getContext('2d'), d = q.createLinearGradient(0, 0, 128, 64);
    d.addColorStop(0, '#FFE88A'); d.addColorStop(0.5, '#FFC21F'); d.addColorStop(1, '#F29A12'); q.fillStyle = d; q.fillRect(0, 0, 128, 64);
    q.strokeStyle = '#8A5200'; q.lineWidth = 4; q.strokeRect(7, 7, 114, 50); q.fillStyle = '#FFF0AE'; q.beginPath(); q.arc(64, 32, 20, 0, 7); q.fill(); q.stroke(); q.fillStyle = '#8A5200'; q.font = '900 30px Rubik, Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('€', 64, 34); q.fillRect(16, 28, 14, 8); q.fillRect(98, 28, 14, 8);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding;
    ors = new THREE.InstancedMesh(new THREE.BoxGeometry(15, 7.6, 0.8), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }), nb); ors.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ors.frustumCulled = false; ors.count = 0; ors.visible = false; scene.add(ors);
  }

  /* ---------- pictogrammes et épingles (images préparées une fois) ---------- */
  var sprites = {}, ronds = {}, MIN = 2;
  function lettre(q, s, px) { q.font = (px > 15 ? '900 ' : '400 ') + px + 'px ' + (px > 15 ? 'Rubik' : 'Bungee') + ', Rubik, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(s, 0, 1.2); }
  function picto(q, n) {
    var i, a; q.fillStyle = q.strokeStyle = OUT; q.lineCap = q.lineJoin = 'round'; q.lineWidth = 2.6; q.beginPath();
    if (n === 'maison') { q.moveTo(-9, 0); q.lineTo(0, -8.5); q.lineTo(9, 0); q.lineTo(6, 0); q.lineTo(6, 7.5); q.lineTo(2, 7.5); q.lineTo(2, 2.5); q.lineTo(-2, 2.5); q.lineTo(-2, 7.5); q.lineTo(-6, 7.5); q.lineTo(-6, 0); q.closePath(); q.fill(); }
    else if (n === 'croix') { q.rect(-2.6, -8, 5.2, 16); q.rect(-8, -2.6, 16, 5.2); q.fill(); }
    else if (n === 'etoile') { for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; q.lineTo(Math.cos(a) * (i % 2 ? 4 : 9.5), Math.sin(a) * (i % 2 ? 4 : 9.5)); } q.fill(); }
    else if (n === 'engrenage') { for (i = 0; i < 24; i++) { a = i * PI2 / 24; var r = Math.floor(i / 1.5) % 2 ? 6.3 : 9; q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.closePath(); q.moveTo(3, 0); q.arc(0, 0, 3, 0, PI2, true); q.fill(); }
    else if (n === 'drapeau') { q.fillRect(-7, -9, 2.4, 18); for (i = 0; i < 12; i++) if ((i + Math.floor(i / 4)) % 2 === 0) q.fillRect(-4 + (i % 4) * 3.2, -9 + Math.floor(i / 4) * 3.2, 3.2, 3.2); q.lineWidth = 1.2; q.strokeRect(-4, -9, 12.8, 9.6); }
    else if (n === 'ancre') { q.arc(0, -6.5, 2.2, 0, PI2); q.moveTo(0, -4); q.lineTo(0, 8); q.moveTo(-4.5, -1.5); q.lineTo(4.5, -1.5); q.moveTo(-8, 2.5); q.quadraticCurveTo(-6, 8, 0, 8); q.quadraticCurveTo(6, 8, 8, 2.5); q.stroke(); }
    else if (n === 'duel') { q.moveTo(-7, -7); q.lineTo(6, 6); q.moveTo(7, -7); q.lineTo(-6, 6); q.moveTo(2.5, 7.5); q.lineTo(7.5, 2.5); q.moveTo(-2.5, 7.5); q.lineTo(-7.5, 2.5); q.stroke(); }
    else if (n === 'oeil') { q.moveTo(-10, 0); q.quadraticCurveTo(0, -10, 10, 0); q.quadraticCurveTo(0, 10, -10, 0); q.closePath(); q.moveTo(3.6, 0); q.arc(0, 0, 3.6, 0, PI2, true); q.fill('evenodd'); q.beginPath(); q.arc(0, 0, 1.6, 0, PI2); q.fill(); }
    else if (n === 'photo') { q.moveTo(-9, -4.5); q.lineTo(-4.5, -4.5); q.lineTo(-2.6, -7.5); q.lineTo(2.6, -7.5); q.lineTo(4.5, -4.5); q.lineTo(9, -4.5); q.lineTo(9, 7); q.lineTo(-9, 7); q.closePath(); q.moveTo(3.8, 1); q.arc(0, 1, 3.8, 0, PI2, true); q.fill('evenodd'); q.beginPath(); q.arc(0, 1, 1.8, 0, PI2); q.fill(); }
    else if (n === 'pneu') { q.lineWidth = 5.2; q.arc(0, 0, 6.6, 0, PI2); q.stroke(); q.beginPath(); q.arc(0, 0, 1.8, 0, PI2); q.fill(); }
    else if (n === 'crochet') { q.moveTo(0, -9); q.lineTo(0, -2.5); q.arc(-0.5, 2.6, 5, -Math.PI * 0.45, Math.PI * 0.9); q.stroke(); }
    else if (n === 'coeur') { q.moveTo(0, 8); q.bezierCurveTo(-14, -2, -6, -11, 0, -4); q.bezierCurveTo(6, -11, 14, -2, 0, 8); q.fill(); }
    else if (n === 'but') { q.moveTo(0, -9); q.lineTo(9, 0); q.lineTo(0, 9); q.lineTo(-9, 0); q.closePath(); q.moveTo(0, -3.6); q.lineTo(-3.6, 0); q.lineTo(0, 3.6); q.lineTo(3.6, 0); q.closePath(); q.fill('evenodd'); }
    else lettre(q, n, n.length > 1 ? 14 : 19);
  }
  function sprite(col, n, bord) { // disque de 34 px + pointe : l'ancre est le bas de la pointe, à (24, 52)
    var tout = bord ? ronds : sprites, fam = tout[n] || (tout[n] = {}); if (fam[col]) return fam[col];
    var c = document.createElement('canvas'); c.width = 48 * MIN; c.height = 56 * MIN; var q = c.getContext('2d'); q.scale(MIN, MIN); q.translate(24, 22);
    function corps(e) { q.beginPath(); if (bord) { q.arc(0, 0, 15 + e, 0, PI2); return; } q.arc(0, 0, 15 + e, Math.PI * 0.72, Math.PI * 0.28); q.lineTo(e * 0.7, 27 + e * 1.4); q.lineTo(-e * 0.7, 27 + e * 1.4); q.closePath(); }
    q.lineJoin = 'round'; q.shadowColor = col; q.shadowBlur = 7 * MIN; q.fillStyle = OUT; corps(3); q.fill(); q.shadowBlur = 0;
    var d = q.createLinearGradient(0, -15, 0, 24); d.addColorStop(0, BetonRender.shade(col, 0.3)); d.addColorStop(0.45, col); d.addColorStop(1, BetonRender.shade(col, -0.28)); q.fillStyle = d; corps(0); q.fill();
    q.save(); q.beginPath(); q.arc(0, 0, 13.4, 0, PI2); q.clip(); q.fillStyle = 'rgba(255,255,255,.25)'; q.fillRect(-15, 5.5, 30, 1.6); q.fillRect(-15, 8.8, 30, 2); q.restore(); // rayures du soleil de Port-Lagune
    picto(q, n); return (fam[col] = c);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { sprites = {}; ronds = {}; });

  /* ---------- épingles ---------- */
  function fiche() { return { x: 0, y: 0, h: 0, col: JAUNE, ic: '€', actif: 0, prio: 0, ech: 1, jauge: -1, vie: -1, a: 0, vis: 1, vu: 0, sx: 0, sy: 0, ex: 0, ey: 0, bord: false, ang: 0, d: 0, m: -1, mt: '', cote: 1, k: 1, al: 1 }; }
  var liste = [], tick = 0;
  function epingle(f, x, y, h, col, ic, prio, actif, ech) { f.x = x; f.y = y; f.h = h; f.col = col; f.ic = ic; f.prio = prio; f.actif = actif ? 1 : 0; f.ech = ech || 1; f.jauge = -1; f.vie = -1; if (f.vu !== tick - 1) { f.a = 0; f.bord = false; } f.vu = tick; liste.push(f); return f; }
  function degage(x, y, h) { // le point est-il visible depuis la caméra ?
    var dx = x - camX, dy = y - camY, dh = h - camH, L = hyp(dx, dy), q = Math.min(50, Math.ceil(L / 15));
    for (var i = 1; i < q; i++) if (ctx.hauteurTuile(camX + dx * i / q, camY + dy * i / q) > camH + dh * i / q + 1) return false;
    return true;
  }
  /* zones occupées par l'interface, relevées deux fois par seconde */
  var ZID = ['.hud-tl', '.hud-tr', '#banner', '#prompt', '#alert', '#speedo', '#radio', '#weapon-chip', '.tbtns', '#joy', '#coop-tag'], zones = [], nz = 0, zT = 0;
  ZID.forEach(function () { zones.push({ x0: 0, y0: 0, x1: 0, y1: 0 }); }); zones.push({ x0: 0, y0: 0, x1: 0, y1: 0 });
  function releverZones() {
    nz = 0;
    for (var i = 0; i < ZID.length; i++) {
      var e = document.querySelector(ZID[i]); if (!e) continue; var r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
      var z = zones[nz++]; z.x0 = r.left - 25; z.y0 = r.top - 25; z.x1 = r.right + 25; z.y1 = r.bottom + 25;
    }
    if (document.body.classList.contains('touch')) { var j = zones[nz++]; j.x0 = -50; j.y0 = H - Math.min(170, H * 0.34); j.x1 = W * 0.42; j.y1 = H + 50; }
  }
  function dansZone(x, y) { for (var i = 0; i < nz; i++) { var z = zones[i]; if (x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1) return z; } return null; }
  var pt = { x: 0, y: 0 };
  function eviter() { // glisse la flèche hors de l'interface : vers le milieu en hauteur, ou en largeur sur un écran bas
    for (var i = 0; i < 6; i++) { var z = dansZone(pt.x, pt.y); if (!z) return; if (H < 500) pt.x = (z.x0 + z.x1) / 2 < W / 2 ? z.x1 + 1 : z.x0 - 1; else pt.y = (z.y0 + z.y1) / 2 < H * 0.55 ? z.y1 + 1 : z.y0 - 1; }
  }
  var pr = {};
  function placer(f) {
    GTC3D.projeter(f.x, f.y, f.h, pr); f.d = hyp(f.x - vue.x, f.y - vue.y);
    var m = 44, dehors = !pr.devant || pr.x < m || pr.x > W - m || pr.y < m + 30 || pr.y > H - m, but = 1;
    if (!f.actif) {
      if (dehors && (!pr.devant || pr.x < -30 || pr.x > W + 30 || pr.y < -20 || pr.y > H + 60)) { f.al = 0; return; }
      f.bord = false; but = 1 - borne((f.d - 380) / (PORTEE - 380), 0, 1); f.k = borne(1.08 - f.d / 900, 0.5, 1) * f.ech;
      if (f.d < 34) but *= 0.4;
      if ((tick + (f.prio | 0)) % 3 === 0) f.vis = degage(f.x, f.y, f.h) ? 1 : 0.24;
      but *= f.vis;
    } else {
      f.bord = dehors || !!dansZone(pr.x, pr.y - 20); f.k = f.bord ? 0.86 : borne(1.1 - f.d / 1400, 0.72, 1.05) * f.ech;
      if (!f.bord && f.d < 40 && f.jauge < 0) but = 0.55;
    }
    f.a += (but - f.a) * Math.min(1, vue.dt > 0 ? vue.dt * 7 : 0.2); f.al = f.a;
    if (!f.bord) { f.sx = pr.x; f.sy = pr.y; f.ex = pr.x; f.ey = pr.y; return; }
    var cx = W / 2, cy = H * 0.46, dx, dy;
    if (pr.devant && Math.abs(pr.x - cx) < W * 3) { dx = pr.x - cx; dy = pr.y - 20 - cy; f.cote = dx < 0 ? -1 : 1; }
    else { // derrière la caméra : sur le côté, d'autant plus bas que l'objectif est dans le dos
      var rx = f.x - camX, ry = f.y - camY, th = Math.atan2(rx * drX + ry * drY, rx * avX + ry * avY); if (Math.abs(th) < 2.85) f.cote = th < 0 ? -1 : 1;
      dx = f.cote * W; dy = borne((Math.abs(th) - 1) * 0.42, 0, 0.8) * H * 0.5 * (W / (W * 0.5));
    }
    var k = Math.min((W / 2 - m) / Math.max(1, Math.abs(dx)), (dy < 0 ? cy - m - 26 : H - m - 26 - cy) / Math.max(1, Math.abs(dy)));
    f.ang = Math.atan2(dy, dx); pt.x = cx + dx * k; pt.y = cy + dy * k; eviter(); pt.x = borne(pt.x, m, W - m); pt.y = borne(pt.y, m, H - m);
    var li = f.a < 0.15 ? 1 : Math.min(1, dt * 9); f.sx += (pt.x - f.sx) * li; f.sy += (pt.y - f.sy) * li;
  }
  function metres(f) { var m = Math.max(1, Math.round(f.d / 10)); if (m > 40) m = Math.round(m / 5) * 5; if (m !== f.m) { f.m = m; f.mt = m + ' m'; } return f.mt; }
  function contour(s, x, y, px, col, ep, rub) { g.font = rub ? '900 ' + px + 'px Rubik, sans-serif' : '400 ' + px + 'px Bungee, Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = ep || 4; g.strokeStyle = OUT; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); }
  function dessinerEpingle(f) {
    if (f.al < 0.03) return;
    var k = f.k, im = sprite(f.col, f.ic, f.bord), bob = f.bord ? 0 : Math.sin(t * 3 + f.x) * 2.5, x = f.sx, y = f.sy;
    g.globalAlpha = f.al;
    if (f.bord) { // disque + flèche qui pointe vers l'objectif
      var ca = Math.cos(f.ang), sa = Math.sin(f.ang), av = 23 + Math.sin(t * 6) * 2.5;
      g.save(); g.translate(x + ca * av, y + sa * av); g.rotate(f.ang); g.fillStyle = f.col; g.strokeStyle = OUT; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(9, 0); g.lineTo(-4, -9); g.lineTo(-1, 0); g.lineTo(-4, 9); g.closePath(); g.stroke(); g.fill(); g.restore();
      g.drawImage(im, x - 24 * k, y - 22 * k, 48 * k, 56 * k);
      if (f.jauge >= 0) anneau(x, y, 19 * k, f.jauge);
      if (f.vie >= 0) barre(x, y - 25, 44, f.vie);
      contour(metres(f), borne(x, 30, W - 30), y + (sa > 0.75 ? -27 : 27), 14, '#FFF8EC', 4, true); return;
    }
    g.drawImage(im, x - 24 * k, y - 51 * k + bob, 48 * k, 56 * k);
    if (f.jauge >= 0) anneau(x, y - 29 * k + bob, 20 * k, f.jauge);
    if (f.vie >= 0) barre(x, y - 56 * k + bob, 52, f.vie);
    if (f.actif && f.d > 60) contour(metres(f), x, y + 11, 15, '#FFF8EC', 4, true);
  }
  function anneau(x, y, r, p) { g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = OUT; g.beginPath(); g.arc(x, y, r, 0, PI2); g.stroke(); g.lineWidth = 4; g.strokeStyle = JAUNE; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + PI2 * borne(p, 0.001, 1)); g.stroke(); }
  function rond(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function barre(x, y, w, p) { g.fillStyle = 'rgba(22,15,36,.88)'; rond(x - w / 2, y - 4.5, w, 9, 4.5); g.fill(); g.fillStyle = p > 0.4 ? VERT : ROUGE; if (p > 0.02) { rond(x - w / 2 + 2, y - 2.5, Math.max(5, (w - 4) * Math.min(1, p)), 5, 2.5); g.fill(); } }

  /* ---------- lieux ---------- */
  var lieux, docks, departs; // departs : accès aux autres régions
  function relever() {
    lieux = ville.places.map(function (p) { return { p: p, f: fiche(), h: sol2(p.door.x, p.door.y) }; }); docks = ville.docks.map(function (d) { return { d: d, f: fiche() }; });
    departs = typeof BetonRegions !== 'undefined' ? BetonRegions.liens(V.region().id).map(function (l) { return { l: l, f: fiche() }; }) : [];
  }
  relever();
  var FRIPE = fiche(), fBut = fiche(), fConv = fiche(), fRaid = fiche(), fFuite = fiche(), fAllie = fiche(), fPorte = fiche(), fZone = fiche(), fVigie = fiche(), fVip = fiche(), fRenc = fiche(), fRadars = [];
  function loin(x, y) { return hyp(x - vue.x, y - vue.y); }
  function lieu(x, y, col, r, H1, a, ph) { var d = loin(x, y); if (d > 1100) return; var f = 1 - borne((d - 700) / 400, 0, 1); sol(0, x, y, r, col, 0.85 * f * a, ph); colonne(x, y, r * 0.55, H1, col, 0.55 * f * a); }
  function voiture(id) { var c = st.rt.cars; for (var i = 0; i < c.length; i++) if (c[i].id === id) return c[i]; return null; }
  function hauteurPoint(x, y) { return Math.max(0, solY(x, y)) + Math.min(36, ctx.hauteurTuile(x, y)); }

  function dessinerLieux() {
    for (var i = 0; i < lieux.length; i++) {
      var l = lieux[i], p = l.p, d = loin(p.door.x, p.door.y); if (d > 1100) continue;
      var ty = p.type, pt2 = BetonEco.PTYPES[ty], col = null, ic = '';
      if (st.props[p.id]) { col = VERT; ic = 'maison'; } else if (pt2) { col = pt2.lvl > st.level ? '#9C8FB8' : JAUNE; ic = '€'; }
      else if (ty === 'hopital') { col = '#FF5470'; ic = 'croix'; } else if (ty === 'police') { col = '#6CA8FF'; ic = 'etoile'; } else if (ty === 'drop') { col = VERT; ic = 'engrenage'; }
      if (!col) continue;
      lieu(p.door.x, p.door.y, col, 20, 42, 0.9, i * 0.37); if (d < PORTEE) epingle(l.f, p.door.x, p.door.y, 33, col, ic, i, false, 0.92);
    }
    for (i = 0; i < departs.length; i++) { var q = departs[i].l.ici, dq = loin(q.x, q.y); if (dq > 1100) continue; lieu(q.x, q.y, '#C9A2FF', 34, 150, 1, i * 0.3); if (dq < PORTEE) epingle(departs[i].f, q.x, q.y, 42, '#C9A2FF', '⇄', 90 + i, false, 1.15); }
    var fr = typeof BetonScene !== 'undefined' && BetonScene.boutique(); if (fr) { var df = loin(fr.x, fr.y); if (df < 1100) { lieu(fr.x, fr.y, '#FF9EC8', 20, 42, 0.9, 0.6); if (df < PORTEE) epingle(FRIPE, fr.x, fr.y, 33, '#FF9EC8', 'F', 60, false, 0.92); } }
    if (X && st.story) for (i = 0; i < docks.length; i++) { var k = docks[i].d, dd = loin(k.x, k.y); if (dd > 1100) continue; lieu(k.x, k.y, '#3A86FF', 24, 46, 0.9, i * 0.4); if (dd < PORTEE) epingle(docks[i].f, k.x, k.y, 30, '#3A86FF', 'ancre', 40 + i, false, 0.92); }
  }

  /* ---------- objectifs ---------- */
  var cache = {}, dispo = [], dispoT = 0, dispoSt = null, fDispo = [], acts = null, fActs = [], fOr = 0;
  function initiale(n) { return n.replace(/^(Inspecteur|Tonton|Mama|Baron|Capitaine) /, '').charAt(0); }
  function cible(x, y, col, r) { var d = loin(x, y), f = d < 60 ? 0.6 : 1; sol(1, x, y, r + Math.sin(t * 4) * 2, col, f, 0); sol(5, x, y, r * 2, col, 0.4 * f, 0, 0, sol2(x, y) - 0.25); colonne(x, y, r * 0.42, 300, col, 0.75 * borne(d / 260, 0.22, 1)); }
  var JAUGE = { hold: 1, stealth: 1, photo: 1, grappin: 1, protege: 1 };
  var METIER = { course: [CYAN, 'drapeau'], taxi: [JAUNE, 'T'], coursier: ['#FF8A3D', 'P'], four: ['#FF6B3D', 'P'], ambulance: ['#FF5470', 'croix'], derapage: ['#B388FF', 'pneu'], radars: ['#C9D6E3', 'photo'], remorquage: ['#FFB347', 'crochet'] }, METIER0 = ['#FF8A3D', 'but'];
  function proche(q, b, d) { return !!q && !!b && Math.abs(q.x - b.x) < d && Math.abs(q.y - b.y) < d; }
  function jaugeSol(x, y, p) { sol(3, x, y, 40, JAUNE, 1, borne(p, 0, 1), GTC3D.camera.yaw + Math.PI / 2, sol2(x, y) + 0.3); }
  function quidam(id) { var p = st.rt.peds; for (var i = 0; i < p.length; i++) if (p[i].id === id) return p[i]; return null; }
  function objectifs() {
    var ms = st.missions && st.missions.active, b = null, a = X && st.story && st.story.active, j = X && st.job, i, c, f;
    if (ms) { if (ms.type === 'livraison') b = ms.stage === 0 ? ms.a : ms.b; else if (ms.type === 'braquage' && ms.stage === 0) b = ms.a; else if (ms.type === 'convoyage' && ms.stage !== 0) b = ms.b; }
    var contrat = !!b; b = b || st.waypoint;
    var pas = a ? X.stepsOf(X.SM[a.id], a)[a.i] : null, k = pas ? pas.k : '', prog = pas && JAUGE[k] && a.prog > 0 ? borne(a.prog, 0, 1) : -1;
    var fuite = a && a.tcar ? voiture(a.tcar) : null, allie = a && a.ally ? voiture(a.ally) : null, vip = a && a.vip ? quidam(a.vip) : null, course = j && j.k === 'course'; if (fuite && fuite.hp <= 0) fuite = null;
    // un seul repère par cible : l'épingle spéciale (fuyard, allié, porte) remplace celle de l'itinéraire
    if (b && !proche(fuite, b, 70) && !proche(allie, b, 70) && !proche(vip, b, 70) && !(course && st.waypoint && !contrat)) {
      var pr0 = -1; if (contrat) { if (ms.type === 'braquage' && ms.hold > 0) pr0 = ms.hold / 6; } else if (prog >= 0 && proche(a.tgt, b, 40)) pr0 = prog;
      var me = b.job && j ? METIER[j.k] || METIER0 : null, cc = me ? me[0] : ROSE, ic = me ? me[1] : contrat || (b.story && a) ? (k === 'photo' ? 'photo' : '!') : 'but';
      cible(b.x, b.y, cc, 26); f = epingle(fBut, b.x, b.y, 34 + hauteurPoint(b.x, b.y), cc, ic, 200, true, 1.1); f.jauge = pr0; if (pr0 >= 0) jaugeSol(b.x, b.y, pr0);
      if (k === 'photo' && proche(a.tgt, b, 40)) { sol(4, b.x, b.y, pas.max || 260, CYAN, 0.7, 6.366, 0, 2.4); sol(4, b.x, b.y, pas.min || 60, ROUGE, 0.8, 3.183, 0, 2.5); } // bonne distance de prise de vue
    } else if (prog >= 0 && a.tgt && !fuite && !vip && !proche(a.tgt, b, 70)) jaugeSol(a.tgt.x, a.tgt.y, prog);
    if (ms && ms.type === 'convoyage' && ms.stage === 0 && (c = voiture(ms.carId))) { sol(1, c.x, c.y, 34, ROSE, 0.9); colonne(c.x, c.y, 13, 220, ROSE, 0.6); epingle(fConv, c.x, c.y, 26, ROSE, '!', 190, true, 1); }
    if (fuite) { // fuyard, voiture à filer, bateau à accrocher ou gros engin
      var fc = k === 'filature' ? '#FFA02E' : k === 'grappin' ? CYAN : k === 'boss' && fuite.fatigue ? VERT : ROUGE, fh = (V.CARS[fuite.type] || {}).boat ? 22 : fuite.type === 'camion' ? 36 : 26;
      sol(1, fuite.x, fuite.y, k === 'boss' ? 50 : 33, fc, 0.95); if (k !== 'filature') colonne(fuite.x, fuite.y, 12, 200, fc, 0.55);
      if (k === 'filature') sol(4, fuite.x, fuite.y, 165, a.sub === 'pres' ? ROUGE : fc, a.sub === 'pres' ? 1 : 0.65, 5.093, 0, 2.5); // cercle à ne pas franchir
      if (k === 'grappin') sol(4, fuite.x, fuite.y, 185, CYAN, 0.8, 5.093, 0, MER + 1.5);
      f = epingle(fFuite, fuite.x, fuite.y, fh, fc, k === 'filature' ? 'oeil' : k === 'grappin' ? 'ancre' : '!', 195, true, 1.05);
      if (k === 'grappin') f.jauge = Math.max(0, prog); else if (k !== 'filature') f.vie = fuite.hp / fuite.maxhp;
    }
    if (vip) { sol(0, vip.x, vip.y, 30, VERT, 0.9); f = epingle(fVip, vip.x, vip.y, 28, VERT, 'coeur', 194, true, 1); f.vie = borne(vip.hp / (vip.maxhp || (a.j && a.j.v > 0 ? vip.hp / a.j.v : vip.hp) || 1), 0, 1); f.jauge = prog; }
    if (a && a.objs) objets(a.objs);
    if (allie) { sol(0, allie.x, allie.y, 36, VERT, 0.9); epingle(fAllie, allie.x, allie.y, 28, VERT, 'coeur', 194, true, 1).vie = Math.max(0, allie.hp / allie.maxhp); }
    if (st.raid) { var rd = V.propDef(st.raid.pid); sol(1, rd.door.x, rd.door.y, 30, ROUGE, 0.9); colonne(rd.door.x, rd.door.y, 13, 220, ROUGE, 0.6); epingle(fRaid, rd.door.x, rd.door.y, 38, ROUGE, '!', 180, true, 1.1); }
    if (!X || !st.story) return;
    if (!a) { // missions d'histoire disponibles (liste relue deux fois par seconde)
      if (st.t < dispoT || st.t - dispoT > 0.5 || dispoSt !== st) { dispoT = st.t; dispoSt = st; dispo = X.availableStories(st); }
      for (i = 0; i < dispo.length; i++) { var m = dispo[i], q = cache[m.id] || (cache[m.id] = X.pos(m.at)), ch = X.CAST[m.who]; if (!fDispo[i]) fDispo[i] = fiche(); if (!ch.ini) ch.ini = initiale(ch.n); lieu(q.x, q.y, ch.col, 28, 130, 1, i * 0.3); if (loin(q.x, q.y) < PORTEE) epingle(fDispo[i], q.x, q.y, 40, ch.col, ch.ini, 150 + i, false, 1.2); }
    }
    if (!j) {
      if (!acts) acts = X.activites().map(function (ac) { var p = X.pos(ac.start), me = METIER[ac.k] || METIER0; fActs.push(fiche()); return { x: p.x + 18, y: p.y, lvl: ac.lvl, col: me[0], ic: me[1] }; });
      for (i = 0; i < acts.length; i++) { var ac = acts[i]; if (st.level < ac.lvl) continue; lieu(ac.x, ac.y, ac.col, 24, 80, 0.95, i * 0.21); if (loin(ac.x, ac.y) < PORTEE) epingle(fActs[i], ac.x, ac.y, 34, ac.col, ac.ic, 100 + i, false, 1); }
    }
    if (course) {
      var act = X.AM[j.id], cp = cache['c' + j.id] || (cache['c' + j.id] = X.raceCps(act)), ds = cache['d' + j.id] || (cache['d' + j.id] = X.pos(act.start)), ech = act.boat ? 105 : 56;
      for (i = Math.min(cp.length, j.i + 2) - 1; i >= j.i; i--) {
        var o = cp[i], av = i ? cp[i - 1] : ds, der = i === cp.length - 1, princ = i === j.i, h0 = solY(o.x, o.y) < -3 ? MER : 0; if (loin(o.x, o.y) > 2600) continue;
        poser(portes, o.x, h0, o.y, ech * (princ ? 1 + Math.sin(t * 5) * 0.02 : 0.86), CYAN, princ ? 1 : 0.42, Math.atan2(o.y - av.y, o.x - av.x), der ? 1 : 0, princ ? 1 : 0, 0);
        if (princ) { sol(0, o.x, o.y, ech * 1.15, CYAN, 0.7); colonne(o.x, o.y, ech * 0.1, 340, CYAN, 0.38); epingle(fPorte, o.x, o.y, ech + h0 + 8, CYAN, der ? 'drapeau' : (cache[i] || (cache[i] = String(i + 1))), 198, true, 1.1); }
      }
    }
    var tu = st.turf, z = tu && (tu.war || tu.atk);
    if (z) { var tp = cache['t' + z.d] || (cache['t' + z.d] = X.turfPoint(z.d)), zc = tu.war ? ROSE : ROUGE; colonne(tp.x, tp.y, 380, 46, zc, 0.85, 1, 26); sol(4, tp.x, tp.y, 386, zc, 0.95, 6.366, 0, 2.5); epingle(fZone, tp.x, tp.y, 40, zc, 'duel', 192, true, 1.15); }
    var re = st.rt.renc; // rencontre de rue
    if (re) { if (!j && !a) { lieu(re.x, re.y, '#B388FF', 26, 120, 1, 0.4); epingle(fRenc, re.x, re.y, 36 + (re.objs && re.objs[0] && re.objs[0].h || 0), '#B388FF', re.e ? '!' : '?', 188, true, 1.05); } if (re.objs) objets(re.objs); }
    var ra = typeof BetonVie !== 'undefined' && V.a('radars') && BetonVie.RADARS, au = st.player.car && st.rt.playerCar, tour = j && j.k === 'radars';
    if (ra && au && !V.CARS[au.type].boat) for (i = 0; i < ra.length; i++) { // radars : utiles seulement au volant
      if (!fRadars[i]) fRadars[i] = fiche(); if (loin(ra[i].x, ra[i].y) > PORTEE || (tour && j.fl && j.fl[i])) continue;
      sol(4, ra[i].x, ra[i].y, 45, '#C9D6E3', tour ? 0.9 : 0.5, 3.183, 0, 2.4); if (!(tour && proche(j.tgt, ra[i], 20))) epingle(fRadars[i], ra[i].x, ra[i].y, 34, '#C9D6E3', 'photo', 60 + i, false, 0.85);
    }
    billets();
  }

  /* ---------- objets à ramasser ou à photographier (homards, colis, ballon, mouette, pizza, maquette) ---------- */
  var MODELES = {};
  function assembler(L) { // L : [géométrie, couleur, x, y, z, rx, ry, rz, sx, sy, sz] ; le modèle regarde vers +X
    var P = [], N = [], C = [], c = new THREE.Color(), m = new THREE.Object3D();
    L.forEach(function (e) { var q = e[0].index ? e[0].toNonIndexed() : e[0].clone(); m.position.set(e[2] || 0, e[3] || 0, e[4] || 0); m.rotation.set(e[5] || 0, e[6] || 0, e[7] || 0); m.scale.set(e[8] || 1, e[9] || 1, e[10] || 1); m.updateMatrix(); q.applyMatrix4(m.matrix); c.set(e[1]).convertSRGBToLinear(); var p = q.attributes.position, n = q.attributes.normal; for (var i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); } });
    var g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g2.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g2.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g2;
  }
  function modele(k) {
    if (MODELES[k]) return MODELES[k];
    var B = new THREE.BoxGeometry(1, 1, 1), S = new THREE.SphereGeometry(1, 14, 10), Y = new THREE.CylinderGeometry(1, 1, 1, 18), K = new THREE.ConeGeometry(1, 1, 8), L = [], i, h = Math.PI / 2;
    if (k === 'homard') {
      L.push([S, '#C8321E', 0, 2.4, 0, 0, 0, 0, 4.4, 1.9, 2.3]); for (i = 0; i < 4; i++) L.push([S, i % 2 ? '#B02A18' : '#C8321E', -3.6 - i * 1.7, 2, 0, 0, 0, 0, 1.5, 1.4 - i * 0.12, 2 - i * 0.24]);
      L.push([S, '#B02A18', -10.6, 1.5, 0, 0, 0, 0, 1.6, 0.45, 2.6]);
      for (i = -1; i <= 1; i += 2) { L.push([B, '#B02A18', 4.6, 2.2, i * 2.6, 0, -i * 0.5, 0, 4, 0.9, 0.9]); L.push([S, '#DB4426', 8, 2.5, i * 3.7, 0, -i * 0.15, 0, 2.7, 1, 1.5]); L.push([S, '#DB4426', 8.8, 2.5, i * 2.3, 0, i * 0.2, 0, 1.9, 0.7, 0.7]); L.push([S, '#17121F', 4, 4.2, i * 0.9, 0, 0, 0, 0.55, 0.55, 0.55]); L.push([B, '#7A1A10', 7, 4.6, i * 1.4, 0, -i * 0.2, 0.35, 6, 0.22, 0.22]); for (var u = 0; u < 3; u++) L.push([B, '#8E2214', 1.6 - u * 1.8, 1.1, i * 2.9, i * 0.6, 0, 0, 0.5, 0.45, 2.6]); }
    } else if (k === 'ballon') { L.push([S, '#E0245E', 0, 0, 0, 0, 0, 0, 5.4, 6.4, 5.4], [K, '#B81B4B', 0, -6.8, 0, 0, 0, 0, 1.1, 1.4, 1.1], [B, '#E8E2F2', 0, -15, 0, 0, 0, 0.03, 0.22, 16, 0.22], [S, '#FF9DBB', 2.2, 2.8, 3.4, 0, 0, 0, 1.2, 1.6, 0.8]); }
    else if (k === 'mouette') { L.push([S, '#E9EDF2', 0, 4.4, 0, 0, 0, 0.15, 5, 2.5, 2.4], [S, '#F4F7FA', 4.4, 7, 0, 0, 0, 0, 1.8, 1.8, 1.7], [K, '#F2A21B', 7, 6.8, 0, 0, 0, -h, 0.7, 2.8, 0.7], [B, '#7D8794', -5.6, 4.6, 0, 0, 0, 0.1, 3.6, 0.5, 2.4]); for (i = -1; i <= 1; i += 2) L.push([S, '#97A2B0', -0.8, 5.2, i * 3.4, i * -0.35, 0, 0, 4.4, 0.6, 3.4], [B, '#F2A21B', 0.6, 1.2, i * 0.9, 0, 0, 0, 0.4, 2.4, 0.4], [S, '#17121F', 5.4, 7.4, i * 1.2, 0, 0, 0, 0.35, 0.35, 0.35]); }
    else if (k === 'pizza') { L.push([B, '#D8C3A0', 0, 8, 0, 0, 0, 0, 13, 1, 13], [B, '#8A6A45', 0, 4, 0, 0, 0, 0, 2, 8, 2], [Y, '#C9863B', 0, 9, 0, 0, 0, 0, 5.8, 1, 5.8], [Y, '#C23A22', 0, 9.4, 0, 0, 0, 0, 5.1, 0.7, 5.1], [Y, '#EBC75E', 0, 9.6, 0, 0, 0, 0, 4.7, 0.7, 4.7]); for (i = 0; i < 7; i++) L.push([i % 2 ? Y : S, i % 2 ? '#E8B71E' : '#6B4A3A', Math.cos(i * 0.9) * 2.9, 10, Math.sin(i * 0.9) * 2.9, 0, 0, 0, 0.95, 0.3, 0.95]); }
    else if (k === 'maquette') { L.push([B, '#6B4A32', 0, 4.4, 0, 0, 0, 0, 28, 1.4, 20], [B, '#3C8FB0', 0, 5.3, 0, 0, 0, 0, 26, 0.6, 18]); for (i = 0; i < 4; i++) L.push([B, '#5C4130', i % 2 ? 12 : -12, 2, i < 2 ? 8 : -8, 0, 0, 0, 1.6, 4, 1.6]); for (i = 0; i < 5; i++) L.push([B, i % 2 ? '#8F8A94' : '#A8A2AC', 0, 6.4 + i * 1.7, 0, 0, 0, 0, 17 - i * 1.6, 0.8, 11 - i], [B, '#5C5862', 0, 7.2 + i * 1.7, 0, 0, 0, 0, 12 - i * 1.6, 0.9, 7 - i]); L.push([B, '#E07B2A', 0, 16.6, 0, 0, 0, 0, 6, 2.6, 0.6]); }
    else { L.push([B, '#A97845', 0, 5, 0, 0, 0, 0, 11, 9, 10], [B, '#D9B98A', 0, 5.05, 0, 0, 0, 0, 11.2, 9.1, 2.2], [B, '#F0E9DC', 3, 9.6, -2.8, 0, 0.2, 0, 3.6, 0.3, 2.6], [B, '#E0245E', 5.6, 6, 2.6, 0, 0, 0, 0.2, 2.6, 2.6]); }
    var m = new THREE.InstancedMesh(assembler(L), new THREE.MeshLambertMaterial({ vertexColors: true }), 12); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); return (MODELES[k] = m);
  }
  function objets(L) {
    for (var i = 0; i < L.length; i++) {
      var o = L[i]; if (o.pris || loin(o.x, o.y) > 1100) continue; var m = modele(o.k), n = m.count; if (n >= 12) continue;
      var fixe = o.k === 'maquette' || o.k === 'pizza', h = Math.max(0, solY(o.x, o.y)) + (o.h || 0) + (o.k === 'ballon' ? 10 : 0), a = o.a != null ? o.a : fixe ? -0.6 : o.k === 'colis' ? i * 1.3 : Math.atan2(vue.y - o.y, vue.x - o.x);
      oO.position.set(o.x, h + (o.k === 'homard' ? Math.abs(Math.sin(t * 9 + i)) * 0.7 : 0), o.y); oO.rotation.set(o.k === 'mouette' && o.h > 1 ? Math.sin(t * 16) * 0.35 : 0, -a + (o.k === 'homard' ? Math.PI / 2 + Math.sin(t * 9 + i) * 0.12 : 0), o.k === 'ballon' ? Math.sin(t * 1.7 + i) * 0.12 : 0); oO.updateMatrix(); m.setMatrixAt(n, oO.matrix); m.count = n + 1;
      if (!fixe) { sol(0, o.x, o.y, 17, JAUNE, 0.8, i * 0.23); colonne(o.x, o.y, 6, 60, JAUNE, 0.45); }
    }
  }
  function viderObjets() { for (var k in MODELES) MODELES[k].count = 0; }
  function envoyerObjets() { for (var k in MODELES) { var m = MODELES[k]; m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = true; } }
  function billets() {
    var s = X.goldSpots(), got = st.side.gold, k = 0; if (!ors) creerOrs(s.length);
    for (var i = 0; i < s.length; i++) {
      var d = loin(s[i].x, s[i].y); if (d > 900 || got.indexOf(i) >= 0) continue; var h = Math.max(0, solY(s[i].x, s[i].y)) + 12 + Math.sin(t * 2 + i) * 1.6;
      oO.position.set(s[i].x, h, s[i].y); oO.rotation.set(0, t * 2.2 + i, 0.12); oO.updateMatrix(); ors.setMatrixAt(k++, oO.matrix); sol(5, s[i].x, s[i].y, 26, JAUNE, 0.75); colonne(s[i].x, s[i].y, 5, 46, JAUNE, 0.5);
    }
    ors.count = k; ors.visible = k > 0; if (k) ors.instanceMatrix.needsUpdate = true;
  }

  /* ---------- personnages : vigilance, hostiles, clients, coéquipiers ---------- */
  function gens() {
    var ps = st.rt.peds, pire = null, ps0 = 0.12, i, p, d, k;
    for (i = 0; i < ps.length; i++) {
      p = ps[i]; if (p.mode === 'ko') continue; if (!p.guard && !p.fare && !(p.kind === 'gang' && p.hostile)) continue;
      d = loin(p.x, p.y); if (d > 900) continue;
      if (p.guard) { var su = p.susp || 0; sol(2, p.x, p.y, 170, su > 0.6 ? ROUGE : su > 0.15 ? '#FFA02E' : '#FFE27A', 0.95 - borne((d - 600) / 300, 0, 1) * 0.95, 0, p.a || 0); if (su > ps0) { ps0 = su; pire = p; } }
      if (d > 560) continue;
      GTC3D.projeter(p.x, p.y, solY(p.x, p.y) + 25, pr); if (!pr.devant || pr.x < -40 || pr.x > W + 40) continue; k = borne(1.15 - pr.d / 620, 0.5, 1);
      if (p.guard && p.susp > 0.04) { var hot = p.susp > 0.6; barre2(pr.x, pr.y, 34 * k, p.susp, hot ? ROUGE : '#FFB020'); contour(hot ? '!' : '?', pr.x, pr.y - 15 * k, 20 * k + (hot ? Math.sin(t * 14) * 2 : 0), hot ? ROUGE : '#FFB020', 5); }
      else if (p.fare) { var bo = Math.abs(Math.sin(t * 5)) * 6 * k, w = 62 * k, h = 23 * k, y0 = pr.y - 16 * k - bo; g.fillStyle = JAUNE; g.strokeStyle = OUT; g.lineWidth = 3; g.lineJoin = 'round'; rond(pr.x - w / 2, y0 - h / 2, w, h, 8 * k); g.stroke(); g.fill(); g.beginPath(); g.moveTo(pr.x - 5 * k, y0 + h / 2 - 1); g.lineTo(pr.x, y0 + h / 2 + 7 * k); g.lineTo(pr.x + 5 * k, y0 + h / 2 - 1); g.fill(); g.fillStyle = OUT; g.font = '400 ' + (13 * k).toFixed(1) + 'px Bungee, Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI !', pr.x, y0 + 1); }
      else if (p.hostile && !p.guard && degage(p.x, p.y, 24)) { g.save(); g.translate(pr.x, pr.y + 3 + Math.sin(t * 5 + i) * 1.5); g.scale(k * 0.62, k * 0.62); g.beginPath(); for (var s = 0; s < 10; s++) { var a = -Math.PI / 2 + s * Math.PI / 5, r = s % 2 ? 5 : 11; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = OUT; g.stroke(); g.fillStyle = ROUGE; g.fill(); g.restore(); }
    }
    if (pire) { GTC3D.projeter(pire.x, pire.y, 25, pr); if (!pr.devant || pr.x < 10 || pr.x > W - 10) epingle(fVigie, pire.x, pire.y, 25, ps0 > 0.6 ? ROUGE : '#FFB020', ps0 > 0.6 ? '!' : '?', 196, true, 0.9).jauge = ps0; }
  }
  function barre2(x, y, w, p, col) { g.fillStyle = 'rgba(22,15,36,.88)'; rond(x - w / 2, y - 4, w, 8, 4); g.fill(); g.fillStyle = col; rond(x - w / 2 + 1.8, y - 2.2, Math.max(4.4, (w - 3.6) * Math.min(1, p)), 4.4, 2.2); g.fill(); }
  var larg = {};
  function pseudos() {
    var ms = st.rt.mates; if (!ms || !ms.length) return;
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i]; if (m.inside) continue; var d = loin(m.x, m.y); if (d < 1500 && !m.carId) sol(0, m.x, m.y, 14, m.col, 0.6);
      var haut = m.ph || 0; if (m.carId) for (var j = 0, cs = st.rt.cars; j < cs.length; j++) if (cs[j].id === m.carId) haut = cs[j].h || 0; // équipier en vol ou sous sa voile
      GTC3D.projeter(m.x, m.y, Math.max(haut, solY(m.x, m.y)) + (m.carId ? 32 : 26), pr); if (!pr.devant || pr.x < -60 || pr.x > W + 60) continue;
      var k = borne(1.12 - pr.d / 1100, 0.72, 1), w; g.font = '800 14px Rubik, sans-serif'; w = larg[m.name] || (larg[m.name] = g.measureText(m.name).width + 20);
      g.save(); g.globalAlpha = degage(m.x, m.y, 24) ? 1 : 0.6; g.translate(pr.x, pr.y); g.scale(k, k); g.fillStyle = 'rgba(22,15,36,.86)'; rond(-w / 2, -12, w, 23, 11.5); g.fill(); g.strokeStyle = m.col; g.lineWidth = 2.4; g.stroke(); g.fillStyle = '#FFF8EC'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m.name, 0, 0.5); g.restore();
      if (d > 250) contour(Math.round(d / 10) + ' m', pr.x, pr.y + 21 * k, 13, m.col, 3.5, true);
    }
  }

  /* ---------- image ---------- */
  function ranger(a, b) { return a.prio - b.prio; }
  function afficher() {
    var i, j; liste.sort(ranger); for (i = 0; i < liste.length; i++) placer(liste[i]);
    for (i = liste.length - 2; i >= 0; i--) { // écarte les épingles qui se recouvrent (la plus importante ne bouge pas)
      var a = liste[i]; if (a.al < 0.03) continue;
      for (j = liste.length - 1; j > i; j--) { var b = liste[j], e = 31 * Math.max(a.k, b.k); if (b.al < 0.03 || Math.abs(a.sx - b.sx) > e || Math.abs(a.sy - b.sy) > e) continue; if (a.bord) a.sy = b.sy + (a.sy < b.sy ? -1 : 1) * 46; else a.sx = b.sx + (a.sx < b.sx ? -1 : 1) * e; }
    }
    for (i = 0; i < liste.length; i++) dessinerEpingle(liste[i]);
    g.globalAlpha = 1;
  }
  function cacher() { gps.m.visible = false; if (ors) ors.visible = false; marques.n = colonnes.n = portes.n = 0; vider(marques); vider(colonnes); vider(portes); viderObjets(); envoyerObjets(); }
  function maj(v) {
    vue = v; var od = v.od || 1; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ctx.overlay.width, ctx.overlay.height);
    if (v.demo || v.film || !v.st) { cacher(); return; }
    st = v.st; t = v.t; W = v.W; H = v.H; dt = Math.min(0.1, v.dt || 0); tick++; X = typeof BetonEmpire !== 'undefined' ? BetonEmpire : null;
    g.setTransform(od, 0, 0, od, 0, 0); g.globalAlpha = 1;
    jour = v.lum ? v.lum.day : 1; uT.value = t % 1000; uJ.value = 0.3 + 0.6 * jour;
    var e = camera.matrixWorld.elements, l = hyp(e[8], e[10]) || 1; camX = e[12]; camH = e[13]; camY = e[14]; avX = -e[8] / l; avY = -e[10] / l; drX = -avY; drY = avX;
    zT -= v.dt || 0.016; if (zT <= 0) { zT = 0.5; releverZones(); }
    marques.n = colonnes.n = portes.n = 0; liste.length = 0; viderObjets(); if (ors) ors.visible = false;
    majGps(); dessinerLieux(); objectifs(); gens(); pseudos(); vider(marques); vider(colonnes); vider(portes); envoyerObjets(); afficher();
    var ef = ctx.partie('effets'); if (ef && ef.dessinerTextes) ef.dessinerTextes(g);
    g.globalAlpha = 1;
  }
  function region() { // les lieux, missions et billets retenus étaient ceux de l'ancienne région
    ville = ctx.ville; relever(); cache = {}; dispo = []; dispoSt = null; acts = null; fActs = []; fRadars = []; liste.length = 0; if (ors) { ctx.liberer(ors); ors = null; } cacher();
  }
  return { maj: maj, region: region };
};
