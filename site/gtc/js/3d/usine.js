/* Grand Thune City 3D — intérieur des usines et plan de défense.
 * Une seule carte graphique : le rendu passe par le moteur de la ville, qui est en pause pendant ce temps. Aucune règle de jeu ici, on lit la simulation.
 * BetonPlan3D : calculs purs de la caméra (cadrage, écran ↔ case), vérifiés par tests/gtc-usine.test.js.
 * BetonUsine3D : la scène. BetonUsineRender et BetonRender.drawTD gardent la même interface ; sans WebGL ou en vue 2D, les dessins 2D reprennent la main.
 */
var BetonPlan3D = (function () {
  'use strict';
  var FOV = 30 * Math.PI / 180, ZMAX = 5;
  /* v : { q quart de tour, yaw angle affiché, zoom, cx, cz déplacement }. Grille de gw × gh cases centrée sur l'origine, case (x, y) en X = x - gw/2, Z = y - gh/2. */
  function vue(o) { o = o || {}; return { q: o.q || 0, yaw: o.yaw == null ? (o.q || 0) * Math.PI / 2 : o.yaw, biais: o.biais || 0, zoom: o.zoom || 1, cx: o.cx || 0, cz: o.cz || 0, pente: o.pente || 0.93, cam: null }; }
  function base(yaw, p) { var s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(p), cp = Math.cos(p); return { R: [c, 0, -s], U: [-s * sp, cp, -c * sp], F: [-s * cp, -sp, -c * cp] }; }
  function pt3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  /* Recul nécessaire pour voir toute la grille dans W × H, et centre visé. */
  function cadrer(yaw, pente, gw, gh, W, H) {
    var B = base(yaw, pente), ty = Math.tan(FOV / 2), tx = ty * W / H, mx = Math.max(0.8, 1 - 14 / W), my = Math.max(0.8, 1 - 20 / H), pts = [], i, T = [0, 0, 0], d = 1, a = gw / 2 + 0.3, b = gh / 2 + 0.3;
    [[-a, -b], [a, -b], [a, b], [-a, b]].forEach(function (p) { pts.push([p[0], 0, p[1]], [p[0] * 0.94, 0.8, p[1] * 0.94]); });
    for (var k = 0; k < 6; k++) {
      d = 1; var lo = 9, hi = -9;
      for (i = 0; i < pts.length; i++) { var r = [pts[i][0] - T[0], pts[i][1], pts[i][2] - T[2]], z = pt3(r, B.F); d = Math.max(d, Math.abs(pt3(r, B.R)) / (tx * mx) - z, Math.abs(pt3(r, B.U)) / (ty * my) - z); }
      for (i = 0; i < pts.length; i++) { r = [pts[i][0] - T[0], pts[i][1], pts[i][2] - T[2]]; var n = pt3(r, B.U) / ((d + pt3(r, B.F)) * ty); lo = Math.min(lo, n); hi = Math.max(hi, n); }
      if (k < 5) { var s = (lo + hi) / 2 * d * ty / Math.sin(pente); T[0] += -Math.sin(yaw) * s; T[2] += -Math.cos(yaw) * s; }
    }
    return { d: d, T: T };
  }
  /* Calcule la caméra de l'image : à appeler avant toute conversion. */
  function camera(v, gw, gh, W, H) {
    W = Math.max(1, W); H = Math.max(1, H); var y = v.yaw + v.biais, c = v.cad;
    if (!c || c.y !== y || c.p !== v.pente || c.gw !== gw || c.gh !== gh || c.W !== W || c.H !== H) { c = cadrer(y, v.pente, gw, gh, W, H); c.y = y; c.p = v.pente; c.gw = gw; c.gh = gh; c.W = W; c.H = H; v.cad = c; }
    v.zoom = Math.max(1, Math.min(ZMAX, v.zoom)); var lx = gw / 2 * (1 - 1 / v.zoom) * 1.1, lz = gh / 2 * (1 - 1 / v.zoom) * 1.1; v.cx = Math.max(-lx, Math.min(lx, v.cx)); v.cz = Math.max(-lz, Math.min(lz, v.cz));
    var B = base(y, v.pente), d = c.d / v.zoom, T = [c.T[0] / v.zoom + v.cx, 0, c.T[2] / v.zoom + v.cz], ty = Math.tan(FOV / 2);
    return (v.cam = { E: [T[0] - B.F[0] * d, T[1] - B.F[1] * d, T[2] - B.F[2] * d], T: T, R: B.R, U: B.U, F: B.F, tx: ty * W / H, ty: ty, W: W, H: H, d: d, gw: gw, gh: gh });
  }
  function rayon(c, sx, sy) { var a = (sx / c.W * 2 - 1) * c.tx, b = (1 - sy / c.H * 2) * c.ty; return [c.F[0] + c.R[0] * a + c.U[0] * b, c.F[1] + c.R[1] * a + c.U[1] * b, c.F[2] + c.R[2] * a + c.U[2] * b]; }
  /* Point du plan de hauteur h (en coordonnées de grille) sous un pixel. */
  function sol(c, sx, sy, h) { var r = rayon(c, sx, sy), t = ((h || 0) - c.E[1]) / Math.min(-1e-4, r[1]); return { x: c.E[0] + r[0] * t + c.gw / 2, y: c.E[2] + r[2] * t + c.gh / 2 }; }
  /* Pixel d'un point de la grille (x, y en cases, h hauteur). */
  function ecran(c, x, y, h) { var p = [x - c.gw / 2 - c.E[0], (h || 0) - c.E[1], y - c.gh / 2 - c.E[2]], z = pt3(p, c.F); return { x: (pt3(p, c.R) / (z * c.tx) * 0.5 + 0.5) * c.W, y: (0.5 - pt3(p, c.U) / (z * c.ty) * 0.5) * c.H }; }
  /* Case touchée : la première machine rencontrée par le regard (hauteur donnée par haut(x, y), 0 = vide), sinon la case au sol. Ce qu'on voit est ce qu'on touche. */
  var HMAX = 0.62, BORD = 0.07;
  function caseA(c, sx, sy, haut) {
    var g = sol(c, sx, sy, 0), fin = { x: Math.floor(g.x), y: Math.floor(g.y) }; if (!haut) return fin;
    var a = sol(c, sx, sy, HMAX), dx = g.x - a.x, dy = g.y - a.y, best = 2, bx = fin.x, by = fin.y;
    var x0 = Math.floor(Math.min(a.x, g.x)), x1 = Math.floor(Math.max(a.x, g.x)), y0 = Math.floor(Math.min(a.y, g.y)), y1 = Math.floor(Math.max(a.y, g.y));
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var h = haut(x, y); if (!h) continue;
      var t0 = 1 - Math.min(h, HMAX) / HMAX, t1 = 1, k, lo, hi; // t = 0 en haut, 1 au sol
      k = [[a.x, dx, x], [a.y, dy, y]].every(function (q) { lo = q[2] + BORD; hi = q[2] + 1 - BORD; if (Math.abs(q[1]) < 1e-9) return q[0] >= lo && q[0] <= hi; var u = (lo - q[0]) / q[1], w = (hi - q[0]) / q[1]; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); return t0 <= t1; });
      if (k && t0 < best) { best = t0; bx = x; by = y; }
    }
    return { x: bx, y: by };
  }
  /* Déplacement : le point saisi reste sous le doigt. */
  function glisser(v, x0, y0, x1, y1) { var c = v.cam; if (!c) return; var a = sol(c, x0, y0, 0), b = sol(c, x1, y1, 0); v.cx += a.x - b.x; v.cz += a.y - b.y; camera(v, c.gw, c.gh, c.W, c.H); }
  function zoomer(v, f, sx, sy) { var c = v.cam; if (!c) return; if (sx == null) { sx = c.W / 2; sy = c.H / 2; } var a = sol(c, sx, sy, 0); v.zoom *= f; c = camera(v, c.gw, c.gh, c.W, c.H); var b = sol(c, sx, sy, 0); v.cx += a.x - b.x; v.cz += a.y - b.y; camera(v, c.gw, c.gh, c.W, c.H); }
  /* Direction r de la grille (0 E, 1 S, 2 O, 3 N) vue à l'écran : 0 droite, 1 bas, 2 gauche, 3 haut ; et l'inverse. */
  function versEcran(v, r) { return ((r + v.q) % 4 + 4) % 4; }
  function versGrille(v, e) { return ((e - v.q) % 4 + 4) % 4; }
  /* Quart de tour qui montre la grille en plus grand (écran en hauteur : longueur vers le bas). */
  function meilleurQuart(pente, gw, gh, W, H) { return cadrer(0, pente, gw, gh, W, H).d <= cadrer(Math.PI / 2, pente, gw, gh, W, H).d * 1.06 ? 0 : 1; }
  return { FOV: FOV, ZMAX: ZMAX, vue: vue, camera: camera, sol: sol, ecran: ecran, caseA: caseA, glisser: glisser, zoomer: zoomer, versEcran: versEcran, versGrille: versGrille, meilleurQuart: meilleurQuart };
})();

var BetonUsine3D = (function () {
  'use strict';
  if (typeof GTC3D === 'undefined' || typeof BetonUsineRender === 'undefined') return null;
  var P3 = BetonPlan3D, M3 = BetonUsineModeles, U = BetonUsine, FR = BetonUsineRender, L = M3.LUM, PI = Math.PI;
  var base2D = { draw: FR.draw, cellAt: FR.cellAt, td: BetonRender.drawTD }, X = function () { return BetonEmpire; };
  var S = null, THREE, ko = false; // S : la scène, créée à la première ouverture
  function on() { return !ko && GTC3D.is3D() && (S || monter()); }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lisse(k) { k = borne(k, 0, 1); return k * k * (3 - 2 * k); }

  /* ================= shaders ================= */
  var F = Math.floor, GL_VERT = [
    'attribute vec3 surf; attribute vec4 anim; varying vec3 vSurf; varying vec4 vAn; varying vec3 vMonde;',
    '#ifdef ANIME', 'attribute vec4 iE; attribute vec3 iCol; varying vec4 vE; varying vec3 vIC;',
    'vec2 rot2(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(p.x*c-p.y*s,p.x*s+p.y*c); }',
    'void animer(inout vec3 p,inout vec3 n){ int k=int(anim.x+.5); vec3 q=anim.yzw; float t=iE.y,a; if(k==0) return;',
    '  if(k==1){ a=mod(t*q.z,6.28318); p.yz=rot2(p.yz-q.xy,a)+q.xy; n.yz=rot2(n.yz,a); }',
    '  else if(k==2){ a=mod(t*q.z,6.28318); p.xz=rot2(p.xz-q.xy,a)+q.xy; n.xz=rot2(n.xz,a); }',
    '  else if(k==3){ a=mod(t*q.z,6.28318); p.xy=rot2(p.xy-q.xy,-a)+q.xy; n.xy=rot2(n.xy,-a); }',
    '  else if(k==4){ float f=fract(iE.x*q.z); p.y-=q.x*smoothstep(.5,.66,f)*(1.-smoothstep(.72,.96,f)); }',
    '  else if(k==5) p.x+=q.x*sin(t*q.y+q.z); else if(k==6) p.z+=q.x*sin(t*q.y+q.z); else if(k==7) p.y+=q.x*sin(t*q.y+q.z);',
    '  else if(k==8){ float g=mix(.06,1.,clamp(iE.x,0.,1.)); p.y=q.y+(p.y-q.y)*g; if(q.z>.5) p.xz=vec2(q.x,.24)+(p.xz-vec2(q.x,.24))*g; }',
    '  else if(k==9){ if(iE.w<q.x-.5) p=vec3(0.,-.4,0.); }',
    '  else if(k==10){ a=sin(t)*q.z*iE.x; p.xy=rot2(p.xy-q.xy,a)+q.xy; n.xy=rot2(n.xy,a); }',
    '  else if(k==11){ a=q.z*sin(t*1.9)*(.75+.25*sin(t*.83)); p.xz=rot2(p.xz-q.xy,a)+q.xy; n.xz=rot2(n.xz,a); }',
    '  else if(k==12){ p.x-=q.x*iE.x; p.xz=rot2(p.xz,iE.y); n.xz=rot2(n.xz,iE.y); }',
    '  else if(k==13){ if(abs(iE.w-q.x)>.5) p=vec3(0.,.4,0.); }',
    '  else if(k==14){ p.y+=q.x*sin(t*41.); p.x+=q.x*.6*sin(t*33.+1.); } }', '#endif'].join('\n');
  var GL_FRAG = [
    'varying vec3 vSurf; varying vec4 vAn; varying vec3 vMonde; uniform float uT,uCourant,uJour; uniform sampler2D uVille,uMur,uSol;',
    '#ifdef ANIME', 'varying vec4 vE; varying vec3 vIC;', '#else', 'const vec4 vE=vec4(0.,0.,1.,1.); const vec3 vIC=vec3(1.);', '#endif',
    'vec3 lueur=vec3(0.); vec3 lineaire(vec3 c){ return pow(max(c,0.),vec3(2.2)); }',
    'float hach(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }'].join('\n');
  var GL_COUL = ['#include <color_fragment>', 'int kl=int(vSurf.z+.5);',
    'if(kl==1){ lueur=diffuseColor.rgb*1.15; diffuseColor.rgb*=.3; }',
    'else if(kl==2){ float s=vE.z; vec3 c=s<.5?vec3(.16,.18,.2):s<1.5?vec3(.0,.9,.16):s<2.5?vec3(1.,.42,.02):s<3.5?vec3(1.,.08,.03):vec3(1.,.02,.05); float b=s<.5?.3:s<1.5?.62:s<2.5?.2+.6*step(.5,fract(uT*1.4)):s<3.5?.7:.08+.7*step(.6,fract(uT*1.1)); lueur=c*b; diffuseColor.rgb=c*.12; }',
    'else if(kl==3){ float w=step(.5,vE.z)*step(vE.z,1.5); float b=mix(.08,.85+.15*sin(uT*17.)+.1*sin(uT*31.),w); lueur=diffuseColor.rgb*b*1.7; diffuseColor.rgb*=.4; }',
    '#ifdef ANIME', 'else if(kl==4){ float u=vAn.y,v=vAn.z; if(vAn.w>.5){ v=(length(vAn.yz)-.5)/.31; u=atan(vAn.z,vAn.y)/3.14159; } u-=uT*vE.x; v=abs(v); float f=fract(u*2.+v*.42), m=smoothstep(.02,.07,f)*(1.-smoothstep(.27,.32,f))*(1.-smoothstep(.6,.7,v)); float r=fract(u*10.); diffuseColor.rgb*=.75+.5*smoothstep(.0,.2,r)*(1.-smoothstep(.75,1.,r)); diffuseColor.rgb=mix(diffuseColor.rgb,vIC*.62,m); lueur=vIC*m*.16; }', '#endif',
    'else if(kl==5){ float l=step(.35,fract(vMonde.y*46.+hach(floor(vMonde.xz*9.))*3.-uT*.8*step(.5,vE.z))); vec3 c=vE.z>2.5?vec3(.9,.12,.08):vE.z>1.5?vec3(.95,.5,.08):vec3(.1,.75,.95); lueur=c*(.35+.5*l)*(vE.z>3.5?.12:1.); diffuseColor.rgb=vec3(.02); }',
    'else if(kl==6) diffuseColor.rgb=vIC;',
    'else if(kl==8){ float h=hach(floor(vMonde.xz*31.)+floor(vMonde.y*23.)); lueur=diffuseColor.rgb*(vE.z>3.5?.05:.35+.95*step(.35,fract(h*7.+uT*(.6+h*1.7)))); diffuseColor.rgb*=.3; }',
    'else if(kl==9){ float g=vE.z>3.5?.1:1.; lueur=vIC*.75*g; diffuseColor.rgb=vIC*.4; }',
    'else if(kl==10){ lueur=diffuseColor.rgb*1.5*uCourant; diffuseColor.rgb*=.3; }',
    'else if(kl==11){ lueur=lineaire(texture2D(uVille,vAn.yz).rgb)*mix(.95,1.25,uJour); diffuseColor.rgb=vec3(.02,.025,.035); }',
    'else if(kl==12) diffuseColor.rgb*=lineaire(texture2D(uMur,vAn.yz*.5).rgb)*1.35;',
    'else if(kl==13) diffuseColor.rgb=lineaire(texture2D(uSol,vAn.yz*.25).rgb);',
    'else if(kl==14){ float g=step(.5,fract(uT*1.7+vAn.w*.5)); lueur=diffuseColor.rgb*(.15+2.2*g); }'].join('\n');
  var GL_LUM = ['totalEmissiveRadiance+=lueur;', 'if(kl==7){ float nv=1.-abs(dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=diffuseColor.rgb*(.22+.75*nv*nv)+vec3(.12)*nv*nv*nv; diffuseColor.rgb*=.45; }'].join('\n');
  /* Reflets de l'atelier (deux rampes au plafond, fenêtres à gauche, chaleur à droite) calculés au lieu d'être lus dans une image : + 10 images/s sur GT 710. */
  var GL_REFL = ['#include <lights_fragment_maps>', '{ vec3 wn=inverseTransformDirection(geometry.normal,viewMatrix), wr=inverseTransformDirection(reflect(-geometry.viewDir,geometry.normal),viewMatrix); float ro=.08+vSurf.x*.75, ra=5.5*abs(wr.z)/max(wr.y,.02);',
    'float tb=smoothstep(.8+ro*3.,.8-ro*.5,abs(ra-3.))*smoothstep(0.,.3,wr.y)/(1.+ro*2.4);',
    'radiance+=.6*(vec3(.14,.108,.115)+vec3(3.4,2.5,1.5)*tb+vec3(.9,1.1,1.5)*.6*smoothstep(.75-ro*.5,.95,-wr.x)+vec3(1.3,.6,.5)*.5*smoothstep(.75-ro*.5,.95,wr.x));',
    'iblIrradiance+=1.885*(mix(vec3(.17,.135,.13),vec3(.62,.46,.32),smoothstep(-.4,1.,wn.y))+vec3(.09,.11,.15)*max(-wn.x,0.)+vec3(.1,.05,.04)*max(wn.x,0.)); }'].join('\n');
  var UN = { uT: { value: 0 }, uCourant: { value: 1 }, uJour: { value: 1 }, uVille: { value: null }, uMur: { value: null }, uSol: { value: null }, uOmb: { value: null } };
  function matiere(anime, fant) {
    var m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, transparent: !!fant, depthWrite: !fant });
    m.defines = m.defines || {}; if (anime) m.defines.ANIME = 1; if (fant) m.defines.FANT = 1;
    m.onBeforeCompile = function (s) {
      for (var k in UN) if (k !== 'uOmb') s.uniforms[k] = UN[k]; if (s.uniforms.gtcOmbre) s.uniforms.gtcOmbre = UN.uOmb;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GL_VERT)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; vec3 posA=position; vSurf=surf; vAn=anim;\n#ifdef ANIME\nvE=iE; vIC=iCol; animer(posA,objectNormal);\n#endif')
        .replace('#include <begin_vertex>', 'vec3 transformed=posA;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wm=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwm=instanceMatrix*wm;\n#endif\nvMonde=(modelMatrix*wm).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL_FRAG).replace('#include <color_fragment>', GL_COUL).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;')
        .replace('#include <lights_fragment_maps>', GL_REFL).replace('#include <emissivemap_fragment>', GL_LUM).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#ifdef FANT\ngl_FragColor=vec4(mix(gl_FragColor.rgb,vIC,.5),.66);\n#endif');
    };
    m.customProgramCacheKey = function () { return 'gtc-usine' + (anime ? 'A' : 'S') + (fant ? 'F' : ''); };
    return m;
  }

  /* ================= planche d'images : objets, alertes, flèches, particules ================= */
  var CASES = {}, NC = 8;
  function planche() {
    var c = document.createElement('canvas'), T = 128, n = 0; c.width = c.height = NC * T; var g = c.getContext('2d');
    function ajoute(nom, fn) { CASES[nom] = n; g.save(); g.beginPath(); g.rect((n % NC) * T, F(n / NC) * T, T, T); g.clip(); g.translate((n % NC) * T + T / 2, F(n / NC) * T + T / 2); fn(g); g.restore(); n++; }
    function radial(a) { return function (g) { var r = g.createRadialGradient(0, 0, 0, 0, 0, 62); a.forEach(function (q) { r.addColorStop(q[0], 'rgba(255,255,255,' + q[1] + ')'); }); g.fillStyle = r; g.fillRect(-64, -64, 128, 128); }; }
    function texte(s, k) { return function (g) { g.font = '900 ' + (k || 84) + 'px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = '#160F24'; g.strokeText(s, 0, 6); g.fillStyle = '#fff'; g.fillText(s, 0, 6); }; }
    function poly(g, p) { g.beginPath(); p.forEach(function (q, i) { g[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); g.closePath(); }
    for (var k in U.ITEMS) (function (k) { ajoute(k, function (g) { FR.drawItem(g, k, 0, 0, 92); }); })(k);
    ajoute('euro', texte('€')); ajoute('alerte', texte('!', 96));
    ajoute('eclair', function (g) { poly(g, [[14, -50], [-28, 8], [-4, 8], [-14, 50], [28, -10], [4, -10]]); g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#160F24'; g.stroke(); g.fillStyle = '#fff'; g.fill(); });
    ajoute('bidon', function (g) { g.fillStyle = '#fff'; g.strokeStyle = '#160F24'; g.lineWidth = 9; g.beginPath(); g.rect(-28, -26, 56, 66); g.fill(); g.stroke(); g.beginPath(); g.rect(-6, -44, 28, 16); g.fill(); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(-14, -8); g.lineTo(14, 26); g.moveTo(14, -8); g.lineTo(-14, 26); g.stroke(); });
    ajoute('croix', function (g) { g.lineCap = 'round'; [['#160F24', 30], ['#fff', 16]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1]; g.beginPath(); g.moveTo(-28, -28); g.lineTo(28, 28); g.moveTo(28, -28); g.lineTo(-28, 28); g.stroke(); }); });
    ajoute('doux', radial([[0, 1], [0.3, 0.62], [0.65, 0.17], [1, 0]])); ajoute('bouffee', radial([[0, 0.85], [0.45, 0.6], [0.8, 0.14], [1, 0]]));
    ajoute('disque', function (g) { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 58, 0, 7); g.fill(); });
    ajoute('bulle', function (g) { radial([[0, 0.55], [0.6, 0.6], [0.88, 1], [0.96, 0.4], [1, 0]])(g); g.fillStyle = '#fff'; g.beginPath(); g.arc(-20, -20, 11, 0, 7); g.fill(); });
    ajoute('carre', function (g) { g.fillStyle = '#fff'; g.fillRect(-46, -46, 92, 92); });
    ajoute('etoile', function (g) { var p = []; for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, r = i % 2 ? 24 : 56; p.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(g, p); g.fillStyle = '#fff'; g.fill(); });
    ajoute('fleche', function (g) { poly(g, [[46, 0], [-18, -44], [-6, 0], [-18, 44]]); g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#160F24'; g.stroke(); g.fillStyle = '#fff'; g.fill(); });
    ajoute('cadre', function (g) { g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(-55, -55, 110, 110); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-55, -55, 110, 110); });
    ajoute('coins', function (g) { g.strokeStyle = '#fff'; g.lineWidth = 13; g.lineCap = 'round'; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { g.beginPath(); g.moveTo(54 * q[0], 22 * q[1]); g.lineTo(54 * q[0], 54 * q[1]); g.lineTo(22 * q[0], 54 * q[1]); g.stroke(); }); });
    ajoute('pointille', function (g) { g.strokeStyle = '#fff'; g.lineWidth = 9; g.setLineDash([22, 14.7]); g.strokeRect(-55, -55, 110, 110); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-55, -55, 110, 110); });
    ajoute('anneau', function (g) { g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.beginPath(); g.arc(0, 0, 61, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.13)'; g.fill(); });
    ajoute('ombre', function (g) { var i; for (i = 0; i < 12; i++) { g.fillStyle = 'rgba(255,255,255,.12)'; var r = 62 - i * 2.6; g.fillRect(-r, -r, 2 * r, 2 * r); } });
    ajoute('jour', function (g) { for (var i = 0; i < 16; i++) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(-60 + i * 2, -62 + i * 2.6, 120 - i * 4, 124 - i * 5.2); } });
    ajoute('barre', function (g) { g.fillStyle = '#fff'; g.fillRect(-64, -64, 128, 128); });
    for (var d = 0; d < 10; d++) ajoute('n' + d, texte(String(d), 104)); ajoute('plus', texte('+', 104));
    var t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  /* Images orientées vers la caméra (panneaux) ou posées à plat ; un seul appel de dessin chacun. iPlus : additif, avancement (-1 : aucun). */
  function images(plat, cap, prof) {
    var g = new THREE.InstancedBufferGeometry(), a = {}, defs = { iPos: 4, iDim: 3, iCol: 4, iPlus: 2 }; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (var k in defs) { a[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * defs[k]), defs[k]); a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); }
    var m = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: S.tex }, uDr: { value: S.dr }, uHa: { value: S.ha } }, defines: plat ? { PLAT: 1 } : {}, transparent: true, depthWrite: false, depthTest: prof, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false,
      vertexShader: 'attribute vec4 iPos; attribute vec3 iDim; attribute vec4 iCol; attribute vec2 iPlus; uniform vec3 uDr,uHa; varying vec2 vU; varying vec4 vC; varying vec3 vP; void main(){ vec2 q=position.xy*iDim.xy; float c=cos(iPos.w),s=sin(iPos.w); q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);\n#ifdef PLAT\nvec3 p=iPos.xyz+vec3(q.x,0.,q.y);\n#else\nvec3 p=iPos.xyz+uDr*q.x+uHa*q.y;\n#endif\nvU=vec2(position.x,-position.y); vC=iCol; vP=vec3(iPlus,iDim.z); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: 'uniform sampler2D uTex; varying vec2 vU; varying vec4 vC; varying vec3 vP; vec4 lire(vec2 u,float n){ n=floor(n+.5); vec2 k=vec2(mod(n,8.),floor(n/8.+.001)); u=clamp(u+.5,.01,.99); return texture2D(uTex,vec2(k.x+u.x,8.-k.y-u.y)/8.); }\nvoid main(){ vec4 c; if(vP.y<-.5){ c=lire(vU,vP.z)*vC; }\n#ifndef PLAT\nelse if(vP.z>99.){ float b=step(.42,max(abs(vU.x),abs(vU.y)*.97)); c=vec4(mix(vU.x+.5<vP.y?vC.rgb:vec3(.1,.06,.14),vec3(.05,.03,.08),b),.95); }\nelse { float r=length(vU), a=atan(vU.x,-vU.y)/6.28318+step(vU.x,0.)*step(.0,1.); a=fract(atan(vU.x,-vU.y)/6.28318+1.); vec4 i=lire(vU*1.45,vP.z); i.a*=step(max(abs(vU.x),abs(vU.y))*1.45,.5); vec3 f=mix(vec3(.93,.89,.8),mix(vec3(.16,.11,.24),vC.rgb,step(a,vP.y)),smoothstep(.375,.39,r)); c=vec4(mix(f,i.rgb,i.a),smoothstep(.5,.475,r)*.94*vC.a); }\n#endif\nif(c.a<.004) discard; gl_FragColor=vec4(c.rgb*c.a,c.a*(1.-vP.x)); }'
    });
    var o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = plat ? 5 : prof ? 8 : 12; S.scene.add(o);
    var l = { n: 0, cap: cap, o: o, a: a };
    l.mettre = function (x, y, z, rot, w, h, nom, r, v, b, al, add, pr) { if (l.n >= cap) return; var i = l.n++, p = a.iPos.array, d = a.iDim.array, c = a.iCol.array, q = a.iPlus.array; p[i * 4] = x; p[i * 4 + 1] = y; p[i * 4 + 2] = z; p[i * 4 + 3] = rot; d[i * 3] = w; d[i * 3 + 1] = h; d[i * 3 + 2] = nom === 'vie' ? 100 : CASES[nom]; c[i * 4] = r; c[i * 4 + 1] = v; c[i * 4 + 2] = b; c[i * 4 + 3] = al; q[i * 2] = add || 0; q[i * 2 + 1] = pr == null ? -1 : pr; };
    l.fin = function () { g.instanceCount = l.n; o.visible = l.n > 0; for (var k in defs) { a[k].updateRange.count = l.n * defs[k]; a[k].needsUpdate = true; } };
    return l;
  }

  /* ================= textures des salles ================= */
  function toile(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
  function grains(g, w, h, n, a, r) { for (var i = 0; i < n; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '0,0,0' : '255,245,225') + ',' + Math.random() * a + ')'; var s = 1 + Math.random() * r; g.fillRect(Math.random() * w, Math.random() * h, s, s); } }
  /* Sol : 4 × 4 cases par image, quadrillage net, repères aux coins. */
  function texSol(D) {
    return toile(1024, 1024, function (g, w) {
      var i, j, n, c = 256; g.fillStyle = D.sol[0]; g.fillRect(0, 0, w, w);
      if (D.s === 'parquet') { for (j = 0; j < 16; j++) for (i = -1; i < 4; i++) { n = ((i * 7 + j * 13) % 9 + 9) % 9; g.fillStyle = 'rgba(' + (n % 2 ? '0,0,0' : '255,220,170') + ',' + (0.03 + n * 0.012) + ')'; g.fillRect(i * 341 + (j % 3) * 113, j * 64, 339, 62); g.fillStyle = 'rgba(25,10,5,.4)'; g.fillRect(i * 341 + (j % 3) * 113, j * 64, 2, 64); } g.fillStyle = 'rgba(25,10,5,.35)'; for (j = 0; j < 16; j++) g.fillRect(0, j * 64, w, 2); }
      else if (D.s === 'vinyle') { for (j = 0; j < 8; j++) for (i = 0; i < 8; i++) { g.fillStyle = (i + j) % 2 ? D.sol[1] : D.sol[0]; g.fillRect(i * 128, j * 128, 128, 128); g.fillStyle = 'rgba(255,240,215,.05)'; g.fillRect(i * 128 + 4, j * 128 + 4, 120, 4); } }
      else if (D.s === 'marbre') { for (j = 0; j < 4; j++) for (i = 0; i < 4; i++) { g.fillStyle = (i + j) % 2 ? D.sol[1] : D.sol[0]; g.fillRect(i * c, j * c, c, c); g.save(); g.beginPath(); g.rect(i * c, j * c, c, c); g.clip(); for (n = 0; n < 7; n++) { g.strokeStyle = 'rgba(' + (n % 2 ? '70,58,50' : '245,236,220') + ',' + (0.08 + Math.random() * 0.14) + ')'; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); var x = i * c + Math.random() * c, y = j * c - 10; g.moveTo(x, y); for (var k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 90; y += 52; g.lineTo(x, y); } g.stroke(); } g.restore(); } }
      else for (n = 0; n < 26; n++) { x = Math.random() * w; y = Math.random() * w; var r = 40 + Math.random() * 130, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(' + (n % 3 ? '20,20,28,.12' : '230,225,215,.08') + ')'); d.addColorStop(1, 'rgba(20,20,28,0)'); g.fillStyle = d; g.fillRect(0, 0, w, w); }
      grains(g, w, w, 5000, 0.07, 3);
      for (i = 0; i < 4; i++) { g.fillStyle = 'rgba(12,8,20,.42)'; g.fillRect(i * c - 2.5, 0, 5, w); g.fillRect(0, i * c - 2.5, w, 5); g.fillStyle = 'rgba(255,236,205,.2)'; g.fillRect(i * c + 2.5, 0, 2.5, w); g.fillRect(0, i * c + 2.5, w, 2.5); } g.fillStyle = 'rgba(12,8,20,.42)'; g.fillRect(w - 2.5, 0, 3, w); g.fillRect(0, w - 2.5, w, 3);
      g.fillStyle = 'rgba(255,214,120,.5)'; for (j = 0; j <= 4; j++) for (i = 0; i <= 4; i++) { g.fillRect(i * c - 15, j * c - 2, 30, 4); g.fillRect(i * c - 2, j * c - 15, 4, 30); }
    });
  }
  function texMur(D) { // 2 × 2 cases ; gris moyen, multiplié par la couleur du mur
    return toile(512, 512, function (g, w) {
      var i, j, n; g.fillStyle = '#d6d2cc'; g.fillRect(0, 0, w, w);
      if (D.t === 'brique' || D.t === 'parpaing') { var bh = D.t === 'brique' ? 32 : 64, bw = bh * 2; g.fillStyle = '#93887f'; g.fillRect(0, 0, w, w); for (j = 0; j < w / bh; j++) for (i = -1; i < w / bw; i++) { n = 178 + Math.random() * 52; g.fillStyle = 'rgb(' + n + ',' + (n - 5) + ',' + (n - 9) + ')'; var x = i * bw + (j % 2) * bh; g.fillRect(x + 2, j * bh + 2, bw - 4, bh - 4); if (x + bw > w) g.fillRect(x - w + 2, j * bh + 2, bw - 4, bh - 4); g.fillStyle = 'rgba(255,250,240,.18)'; g.fillRect(x + 2, j * bh + 2, bw - 4, 2.5); } }
      else if (D.t === 'tole') for (i = 0; i < 16; i++) { var d = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0); d.addColorStop(0, '#918f8b'); d.addColorStop(0.35, '#e2dfd8'); d.addColorStop(0.7, '#c2beb7'); d.addColorStop(1, '#8b8985'); g.fillStyle = d; g.fillRect(i * 32, 0, 32, w); }
      else if (D.t === 'papier') for (i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#dcd6cb' : '#c9c1b2'; g.fillRect(i * 64, 0, 64, w); g.fillStyle = 'rgba(90,50,40,.28)'; for (j = 0; j < 8; j++) { g.beginPath(); g.ellipse(i * 64 + 32, j * 64 + 32 + (i % 2) * 32, 8, 16, 0, 0, 7); g.fill(); } }
      grains(g, w, w, 2600, 0.08, 4);
    });
  }
  /* Vue sur Port-Lagune par les fenêtres : ciel de l'heure, mer, silhouettes et fenêtres allumées. */
  function peindreVille(h) {
    var g = S.ville.g, W = 1024, H = 256, k, i, x, C = [[0, '#0a1030', '#27305e', 0], [5, '#101a40', '#4a4a7c', 0], [6.3, '#4c6ba4', '#f0a987', 0.4], [8.5, '#3f86c8', '#cfe2ea', 1], [16.5, '#3a7fc0', '#e6dcc0', 1], [18.3, '#4a5aa4', '#ff9a58', 0.65], [19.6, '#2c2a68', '#e0607a', 0.25], [21, '#0c1438', '#34386e', 0], [24, '#0a1030', '#27305e', 0]];
    for (i = 0; i < C.length - 2 && C[i + 1][0] <= h; i++); var a = C[i], b = C[i + 1]; k = borne((h - a[0]) / (b[0] - a[0]), 0, 1);
    function mix(c, d) { var o = 'rgb(', p = parseInt(c.slice(1), 16), q = parseInt(d.slice(1), 16); for (var s = 16; s >= 0; s -= 8) o += Math.round((p >> s & 255) + ((q >> s & 255) - (p >> s & 255)) * k) + (s ? ',' : ')'); return o; }
    var haut = mix(a[1], b[1]), bas = mix(a[2], b[2]), jour = a[3] + (b[3] - a[3]) * k, d = g.createLinearGradient(0, 0, 0, H * 0.72); d.addColorStop(0, haut); d.addColorStop(1, bas); g.fillStyle = d; g.fillRect(0, 0, W, H);
    if (jour < 0.3) { g.fillStyle = 'rgba(255,255,255,.7)'; for (i = 0; i < 70; i++) g.fillRect((i * 397) % W, (i * 131) % 110, 1.6, 1.6); }
    d = g.createLinearGradient(0, H * 0.7, 0, H); d.addColorStop(0, bas); d.addColorStop(1, jour > 0.5 ? '#1d6a8c' : '#0e1a3c'); g.fillStyle = d; g.fillRect(0, H * 0.7, W, H * 0.3);
    for (var c = 0; c < 3; c++) { x = -10; i = 0; var teinte = [0.45, 0.68, 0.9][c]; while (x < W) { var s = ((x * 13 + c * 71 + i * 57) % 97 + 97) % 97, w = 22 + s % 34, hh = (c === 1 ? 60 : 34) + (s * 7) % (c === 1 ? 92 : 58), y = H * (0.72 + c * 0.05) - hh; g.fillStyle = bas; g.fillRect(x, y, w, H - y); g.fillStyle = 'rgba(' + (jour > 0.5 ? '44,58,88' : '14,12,40') + ',' + teinte + ')'; g.fillRect(x, y, w, H - y); if (c) for (var wy = y + 5; wy < H * 0.86; wy += 8) for (var wx = x + 4; wx < x + w - 4; wx += 7) { var e = ((wx * 31 + wy * 17) % 23 + 23) % 23; if (jour < 0.55 ? e < 11 : e < 4) { g.fillStyle = jour < 0.55 ? ['#ffd58a', '#ffbf66', '#8fd8ff', '#ff8fc8'][F(e) % 4] : 'rgba(225,240,250,.5)'; g.fillRect(wx, wy, 3.4, 4.4); } } x += w + (s % 7); i++; } }
    S.ville.t.needsUpdate = true; S.ville.jour = jour; S.ville.bas = bas; S.ville.haut = haut; S.ville.h = h;
  }

  /* ================= assemblage ================= */
  function geo(f) {
    var g = new THREE.BufferGeometry(), n = f.p.length / 3; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(f.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(f.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(f.k), 3));
    g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(f.s), 3)); g.setAttribute('anim', new THREE.BufferAttribute(new Float32Array(f.an), 4)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(f.i) : new Uint16Array(f.i), 1)); return g;
  }
  /* Lot d'exemplaires d'un même modèle. mettre() remplit, fin() envoie. */
  function lot(f, cap, mat, ombre, groupe, ordre) {
    var src = geo(f), l = { n: 0 };
    function creer(c) {
      var g = new THREE.BufferGeometry(); for (var k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index);
      var E = new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(c * 3), 3); E.setUsage(THREE.DynamicDrawUsage); C.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iE', E); g.setAttribute('iCol', C);
      var o = new THREE.InstancedMesh(g, mat, c); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = !!ombre; o.receiveShadow = !!ombre; o.renderOrder = ordre || 0; o.matrixAutoUpdate = false; if (l.o) { groupe.remove(l.o); o.instanceMatrix.array.set(l.o.instanceMatrix.array); E.array.set(l.E.array); C.array.set(l.C.array); l.o.geometry.dispose(); } groupe.add(o); l.o = o; l.E = E; l.C = C; l.cap = c;
    }
    creer(cap);
    l.mettre = function (x, y, z, ang, s, e0, e1, e2, e3, col, sy) {
      if (l.n >= l.cap) creer(l.cap * 2); var i = l.n++, m = l.o.instanceMatrix.array, j = i * 16, c = Math.cos(ang) * s, d = Math.sin(ang) * s, E = l.E.array, C = l.C.array;
      m[j] = c; m[j + 1] = 0; m[j + 2] = d; m[j + 3] = 0; m[j + 4] = 0; m[j + 5] = sy == null ? s : sy; m[j + 6] = 0; m[j + 7] = 0; m[j + 8] = -d; m[j + 9] = 0; m[j + 10] = c; m[j + 11] = 0; m[j + 12] = x; m[j + 13] = y; m[j + 14] = z; m[j + 15] = 1;
      j = i * 4; E[j] = e0; E[j + 1] = e1; E[j + 2] = e2; E[j + 3] = e3; j = i * 3; C[j] = col[0]; C[j + 1] = col[1]; C[j + 2] = col[2];
    };
    l.fin = function () { l.o.count = l.n; l.o.visible = l.n > 0; if (!l.n) return; [[l.o.instanceMatrix, 16], [l.E, 4], [l.C, 3]].forEach(function (q) { q[0].updateRange.count = l.n * q[1]; q[0].needsUpdate = true; }); };
    return l;
  }
  var COUL = {}; // couleurs d'accent des machines : plus sombres que les icônes, la lumière les éclaircit
  var TEINTES = { tapis: '#f0b41e', tapis2: '#ff5a26', tapis3: '#2fd6ee', quai: '#1f9d92', sortie: '#d92c70', stock: '#8a5a34', generateur: '#e0911a', solaire: '#2f58d8', imprimante: '#5b45cf', presse: '#c46a2c', mouleuse: '#d9558f', souffleuse: '#2b86ad', massicot: '#2f9c55', graveuse: '#0f9470', melangeur: '#8d4bc4', assembleuse: '#e0a01e', minage: '#ff8a14', emballeuse: '#3c78b8', chevalet: '#d9607e', encadreuse: '#b8852a', ecrin: '#d4256e' };
  var BLANC = [1, 1, 1], VERT = [0.24, 1, 0.55], ROUGE = [1, 0.18, 0.33], CYAN = [0.37, 0.94, 1];
  function monter() {
    try {
      var c = GTC3D.ctx(); if (!c) return false; THREE = c.THREE;
      S = { ctx: c, rd: c.renderer, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(30, 1, 0.5, 260), dr: new THREE.Vector3(1, 0, 0), ha: new THREE.Vector3(0, 1, 0), t: 0, mode: null };
      S.tex = planche(); S.gU = new THREE.Group(); S.gT = new THREE.Group(); S.scene.add(S.gU, S.gT);
      S.mA = matiere(true); S.mS = matiere(false); S.mF = matiere(true, true);
      S.hemi = new THREE.HemisphereLight(0xffe8cc, 0x4a3a4c, 0.8); S.dir = new THREE.DirectionalLight(0xffe2b8, 1); S.scene.add(S.hemi, S.dir, S.dir.target); lumiereOmbre();
      var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; S.ville = { g: cv.getContext('2d'), t: new THREE.CanvasTexture(cv), h: -99, jour: 1 }; S.ville.t.wrapS = THREE.RepeatWrapping; UN.uVille.value = S.ville.t;
      cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; S.fond = { g: cv.getContext('2d'), t: new THREE.CanvasTexture(cv) }; S.fond.t.encoding = THREE.sRGBEncoding; S.scene.background = S.fond.t; for (var k in TEINTES) COUL[k] = M3.rgb(TEINTES[k]);
      S.mach = {}; S.obj = {}; S.gens = {}; S.tours = {}; S.fant = {}; S.sols = {};
      S.plats = images(true, 700, true); S.part = images(false, 420, true); S.pann = images(false, 620, false);
      S.P = []; for (var i = 0; i < 300; i++) S.P.push({ v: 0 }); S.pi = 0;
      return true;
    } catch (e) { console.error('GTC3D usine : ' + (e.stack || e)); ko = true; S = null; return false; }
  }
  /* Ombre propre à la salle, recalculée seulement quand la grille change. */
  function lumiereOmbre() {
    var d = S.dir, n = 1024, c = S.ctx; d.castShadow = true; d.shadow.mapSize.set(n, n); d.shadow.bias = -0.0012; d.shadow.normalBias = 0.02; d.shadow.map = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat });
    if (!c.ombreGL2) return; var t = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.minFilter = t.magFilter = THREE.LinearFilter; d.shadow.map.depthTexture = t; UN.uOmb.value = t; S.prof = t;
  }
  function comparer() { // la carte graphique compare elle-même la profondeur (voir « ciel »)
    if (!S.prof) return; var p = S.rd.properties.get(S.prof), gl = S.rd.getContext(); if (p.__webglTexture && p.__webglTexture === S.profGL) return;
    S.rd.setRenderTarget(S.dir.shadow.map); S.rd.setRenderTarget(null); S.profGL = p.__webglTexture; if (!S.profGL) return;
    S.rd.state.bindTexture(gl.TEXTURE_2D, S.profGL); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  }

  /* ================= particules ================= */
  function part(x, y, z, vx, vy, vz, vie, t0, t1, nom, col, al, add, g) { var p = S.P[S.pi = (S.pi + 1) % S.P.length]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.v = p.v0 = vie; p.t0 = t0; p.t1 = t1; p.nom = nom; p.c = col; p.al = al; p.add = add || 0; p.g = g || 0; p.r = nom === 'carre' || nom === 'etoile' ? Math.random() * 6 : 0; p.vr = nom === 'carre' ? (Math.random() - 0.5) * 14 : 0; }
  function a2(n) { return (Math.random() - 0.5) * n; }
  var CONF = [[1, 0.24, 0.55], [1, 0.82, 0.25], [0.37, 0.94, 1], [0.3, 0.9, 0.5], [0.7, 0.45, 1]];
  function poussiere(x, z, n, col) { for (var i = 0; i < n; i++) { var a = i / n * 6.28; part(x + Math.cos(a) * 0.4, 0.08, z + Math.sin(a) * 0.4, Math.cos(a) * 0.9, 0.35, Math.sin(a) * 0.9, 0.5, 0.16, 0.42, 'bouffee', col || [0.75, 0.68, 0.6], 0.5); } }
  function majPart(dt) { for (var i = 0; i < S.P.length; i++) { var p = S.P[i]; if (p.v <= 0) continue; p.v -= dt; if (p.v <= 0) continue; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g && p.y < 0.05) { p.y = 0.05; p.vx *= 0.7; p.vz *= 0.7; p.vy = 0; } p.r += p.vr * dt; var k = 1 - p.v / p.v0, s = p.t0 + (p.t1 - p.t0) * k; S.part.mettre(p.x, p.y, p.z, p.r, s, s * (p.nom === 'carre' ? 0.6 : 1), p.nom, p.c[0], p.c[1], p.c[2], p.al * Math.min(1, (1 - k) * 2.2), p.add); } }
  /* Nombre flottant fait de chiffres de la planche. */
  function nombre(x, y, z, s, txt, c, al) { var n = txt.length; for (var i = 0; i < n; i++) { var k = txt.charAt(i), o = (i - (n - 1) / 2) * s * 0.6; S.pann.mettre(x + S.dr.x * o, y + S.dr.y * o, z + S.dr.z * o, 0, s, s, k === '+' ? 'plus' : k === '€' ? 'euro' : 'n' + k, c[0], c[1], c[2], al); } }

  /* ================= salle ouverte ================= */
  function ouvrir(st, pid, p) {
    var g = p.grid, cle = pid + '/' + p.type + '/' + g.w + 'x' + g.h; if (S.salleCle === cle) return; S.salleCle = cle;
    if (S.murs) S.murs.concat([S.base]).forEach(function (o) { S.gU.remove(o); o.geometry.dispose(); });
    var R = M3.salle(p.type, g.w, g.h); S.R = R; S.base = maille(R.base, S.gU, 3); S.murs = R.murs.map(function (f) { return maille(f, S.gU, 2); }); S.base.receiveShadow = true;
    if (!S.sols[p.type]) S.sols[p.type] = [texSol(R.def), texMur(R.def)]; UN.uSol.value = S.sols[p.type][0]; UN.uMur.value = S.sols[p.type][1];
    var n = g.w * g.h; S.ph = new Float32Array(n); S.ne = new Float32Array(n).fill(-9); S.fait = new Float32Array(n).fill(-1); S.vuT = []; S.lat = new Float32Array(n * 8); S.latN = new Uint8Array(n); S.ombreT = 1; S.emp = null; S.ventes = []; S.neuf = true; S.pid = pid;
    for (var i = 0; i < S.P.length; i++) S.P[i].v = 0;
  }
  function maille(f, gr, ordre) { var m = new THREE.Mesh(geo(f), S.mS); m.renderOrder = ordre; m.receiveShadow = true; m.matrixAutoUpdate = false; gr.add(m); return m; }
  function machLot(t) { var tp = t === 'droit' || t === 'g' || t === 'd', k = S.leger && !tp ? t + '~' : t; return S.mach[k] || (S.mach[k] = lot(tp ? M3.tapis[t]() : M3.machine(t, S.leger), 48, S.mA, true, S.gU, 0)); }
  function objLot(t) { var k = S.leger ? t + '~' : t; return S.obj[k] || (S.obj[k] = lot(M3.objet(t, S.leger), 64, S.mA, false, S.gU, 1)); }
  function fantLot(t, f, gr) { return S.fant[t] || (S.fant[t] = lot(f(), 12, S.mF, false, gr, 6)); }

  /* Ce que pousse la case (x, y) vers sa voisine : vrai si elle alimente la case (tx, ty). */
  function nourrit(g, x, y, tx, ty) { var c = U.get(g, x, y); if (!c) return false; var M = U.MACHINES[c.t], d = U.DIRS[c.r]; return !M.gen && c.t !== 'sortie' && x + d[0] === tx && y + d[1] === ty; }
  /* Forme d'un convoyeur : 'droit', ou virage quand il n'est nourri que par un côté. Retient aussi les côtés qui l'alimentent. */
  var COTES = { ar: false, g: false, d: false };
  function formeTapis(g, x, y, r) {
    var d = U.DIRS[r]; COTES.ar = nourrit(g, x - d[0], y - d[1], x, y); COTES.g = nourrit(g, x + d[1], y - d[0], x, y); COTES.d = nourrit(g, x - d[1], y + d[0], x, y);
    return !COTES.ar && COTES.g !== COTES.d ? (COTES.g ? 'g' : 'd') : 'droit';
  }
  /* État affiché : 0 repos, 1 marche, 2 manque de matière, 3 sortie bloquée, 4 sans courant, sans argent ou sans carburant. */
  function etat(g, c) {
    var M = U.MACHINES[c.t]; if (M.gen) return g.nofuel && !M.solar ? 4 : 1; if (c.t === 'stock') return U.total(c.inb) ? 1 : 0;
    if (g.pw && g.pw.ratio <= 0 && M.pw) return 4; if (c.t === 'sortie') return 1; if (c.t === 'quai') return c.starved ? 4 : U.total(c.outb) >= 2 && c.pr >= 1 ? 3 : 1;
    if (U.total(c.outb) >= 4) return 3; return c.work ? 1 : 2;
  }
  function manque(c) { var R = c.rc && U.RECIPES[c.rc]; if (R) for (var k in R.in) if ((c.inb[k] || 0) < R.in[k]) return k; return null; }

  /* Heure, éclairage et fond. */
  function lumieres(st, courant, dehors, dt) {
    var h = (st.clock / 60) % 24; if (Math.abs(h - S.ville.h) > 0.2) { peindreVille(h); S.fondCle = ''; }
    var j = S.ville.jour, soir = Math.max(0, 1 - Math.abs(h - 18.6) / 1.8), cle = (dehors ? 'd' : 'u') + F(h * 5);
    if (cle !== S.fondCle) { S.fondCle = cle; var f = S.fond.g, d = f.createLinearGradient(0, 0, 0, 128); if (dehors) { d.addColorStop(0, S.ville.haut); d.addColorStop(1, S.ville.bas); f.fillStyle = d; f.fillRect(0, 0, 4, 128); f.fillStyle = 'rgba(24,14,40,.5)'; f.fillRect(0, 0, 4, 128); } else { d.addColorStop(0, j > 0.5 ? '#3a2c4e' : '#1a1230'); d.addColorStop(0.55, j > 0.5 ? '#2a1f3c' : '#150e26'); d.addColorStop(1, '#0e0919'); f.fillStyle = d; f.fillRect(0, 0, 4, 128); } S.fond.t.needsUpdate = true; }
    S.cour = S.cour == null ? courant : S.cour + (courant - S.cour) * Math.min(1, dt * 4); UN.uCourant.value = S.cour; UN.uJour.value = j;
    if (dehors) { S.hemi.color.setRGB(0.55 + 0.3 * j + soir * 0.15, 0.58 + 0.3 * j, 0.95 - 0.05 * soir); S.hemi.groundColor.setRGB(0.36, 0.3, 0.34); S.hemi.intensity = 0.5; S.dir.color.setRGB(1, 0.78 + 0.16 * j - soir * 0.12, 0.72 + 0.12 * j - soir * 0.25); S.dir.intensity = 1.2 + 0.7 * j; S.rd.toneMappingExposure = 0.86; }
    else { var l = S.cour; S.hemi.color.setRGB(0.95 * l + 0.1, 0.78 * l + 0.1 + j * 0.08, 0.66 * l + 0.16 + j * 0.14); S.hemi.groundColor.setRGB(0.4, 0.27, 0.27); S.hemi.intensity = 0.4 + 0.12 * j; S.dir.color.setRGB(1, 0.8 + 0.06 * j - soir * 0.06, 0.58 + 0.2 * j - soir * 0.1); S.dir.intensity = (0.4 + 1.25 * l) * (0.92 + 0.25 * j); S.rd.toneMappingExposure = 0.86; }
  }

  function placerCamera(v, W, H, dt) {
    var cible = v.q * PI / 2, k = S.neuf ? 1 : Math.min(1, dt * 9); v.yaw += (cible - v.yaw) * k; if (Math.abs(cible - v.yaw) < 0.0015) v.yaw = cible;
    S.v = v; var c = P3.camera(v, v.gw, v.gh, W, H), o = S.cam; o.position.set(c.E[0], c.E[1], c.E[2]); o.up.set(0, 1, 0); o.lookAt(c.T[0], c.T[1], c.T[2]); if (o.aspect !== W / H) { o.aspect = W / H; o.updateProjectionMatrix(); } o.updateMatrixWorld();
    S.dr.set(c.R[0], c.R[1], c.R[2]); S.ha.set(c.U[0], c.U[1], c.U[2]); S.px = H / (2 * c.ty * c.d); return c; // S.px : pixels par case au centre
  }
  function ombres(demiX, demiZ, sale) {
    var d = S.dir, c = d.shadow.camera, m = Math.hypot(demiX, demiZ) + 0.8; if (S.demi !== m) { S.demi = m; c.left = c.bottom = -m; c.right = c.top = m; c.near = 1; c.far = 80; c.updateProjectionMatrix(); d.position.set(-0.46 * 40, 0.8 * 40, -0.32 * 40); d.target.position.set(0, 0, 0); d.target.updateMatrixWorld(); sale = true; }
    d.castShadow = S.ctx.q.ombres !== false; if (d.castShadow !== S.ombOn) { S.ombOn = d.castShadow; S.ombreT = 0.3; sale = true; } if (d.castShadow) comparer(); return sale;
  }
  function rendre(cv, W, H, sale) {
    var r = cv.getBoundingClientRect(), rd = S.rd, IH = window.innerHeight, sm = rd.shadowMap; sm.autoUpdate = false; if (sale) sm.needsUpdate = true;
    rd.setViewport(r.left, IH - r.bottom, W, H); rd.setScissor(r.left, IH - r.bottom, W, H); rd.setScissorTest(true);
    try { rd.render(S.scene, S.cam); } finally { rd.setScissorTest(false); rd.setViewport(0, 0, window.innerWidth, IH); sm.autoUpdate = true; sm.needsUpdate = false; }
    if (GTC3D.surveiller) GTC3D.surveiller(); S.neuf = false;
  }
  function pas(st) { var n = window.performance ? performance.now() : Date.now(), r = S.av ? borne((n - S.av) / 1000, 0, 0.1) : 0.016; S.av = n; var dt = S.st === st ? borne(st.t - S.t, 0, 0.1) : 0; S.st = st; S.t = st.t; UN.uT.value = st.t % 1000; S.reel = (S.reel || 0) + r; return { r: r, dt: dt }; }
  function vider(cv) { if (cv.width !== 1) cv.width = cv.height = 1; } // le dessin 2D laisse la place à la 3D, le canvas reçoit toujours les gestes
  function mode(m) { if (S.mode === m) return; S.mode = m; S.gU.visible = m === 'usine'; S.gT.visible = m === 'td'; S.demi = 0; S.neuf = true; S.plats.n = S.part.n = S.pann.n = 0; for (var i = 0; i < S.P.length; i++) S.P[i].v = 0; }

  /* ================= employés ================= */
  function employes(st, pid, g) {
    var o = X().staffOf ? X().staffOf(st, pid) : {}, n = 0, i, l = []; for (i = 0; i < g.cells.length; i++) if (g.cells[i] && U.MACHINES[g.cells[i].t].rec) n++;
    var voulu = ['gerant', 'guetteur', 'livreur', 'vigile'].filter(function (k) { return o[k]; }), ouv = borne(Math.ceil(n / 5), 1, 6); for (i = 0; i < ouv; i++) voulu.push('ouvrier'); var cle = voulu.join();
    if (S.emp && S.emp.cle === cle) return S.emp; var coul = { ouvrier: '#2f6f9c', gerant: '#4a3f72', guetteur: '#5c6b3a', livreur: '#b0522e', vigile: '#23262f' };
    voulu.forEach(function (r, k) { var e = { r: r, x: -0.7, z: g.h / 2 + (k - 1) * 0.35, a: 0, ph: k * 2, m: 0, att: 0.4 + k * 0.7, ch: null, c: M3.rgb(r === 'ouvrier' ? ['#2f6f9c', '#a8472f', '#3c7a4c'][k % 3] : coul[r]) }; if (r === 'vigile') { e.x = -1; e.z = g.h / 2 - 1.05; e.fixe = true; } if (r === 'guetteur') { e.x = g.w * 0.5; e.z = -0.95; e.fixe = true; e.a = -PI / 2; } l.push(e); });
    S.emp = { cle: cle, l: l }; return S.emp;
  }
  var file = null, prec = null;
  function chemin(g, e) { // parcours en largeur dans l'allée et les cases libres, jusqu'à un poste choisi au hasard
    var w = g.w + 2, h = g.h + 2, n = w * h; if (!file || file.length < n) { file = new Int16Array(n); prec = new Int16Array(n); }
    function libre(i) { var x = i % w - 1, y = F(i / w) - 1; return x < 0 || y < 0 || x >= g.w || y >= g.h || !g.cells[y * g.w + x]; }
    var sx = borne(Math.round(e.x - 0.5) + 1, 0, w - 1), sy = borne(Math.round(e.z - 0.5) + 1, 0, h - 1), d = sy * w + sx, a = 0, b = 0, i, but = [], D = [1, -1, w, -w]; prec.fill(-1, 0, n); prec[d] = d; file[b++] = d;
    while (a < b) { i = file[a++]; for (var k = 0; k < 4; k++) { var j = i + D[k]; if (j < 0 || j >= n || (k < 2 && F(j / w) !== F(i / w)) || prec[j] >= 0) continue; if (!libre(j)) { if (U.MACHINES[g.cells[(F(j / w) - 1) * g.w + j % w - 1].t].belt == null) but.push([i, j]); continue; } prec[j] = i; file[b++] = j; } }
    var c = but.length ? but[F(Math.random() * but.length)] : [file[F(Math.random() * b)], -1], r = []; i = c[0]; while (i !== d && r.length < 200) { r.unshift([i % w - 0.5, F(i / w) - 0.5]); i = prec[i]; } e.vers = c[1] >= 0 ? [c[1] % w - 0.5, F(c[1] / w) - 0.5] : null; return r;
  }
  function majEmployes(g, E, dt, hx, hz) {
    E.l.forEach(function (e) {
      var v = 0; if (!e.fixe) {
        if (e.ch && e.ch.length) { var q = e.ch[0], dx = q[0] - e.x, dz = q[1] - e.z, d = Math.hypot(dx, dz), ci = F(q[1]) * g.w + F(q[0]); if (q[0] > 0 && q[1] > 0 && q[0] < g.w && q[1] < g.h && g.cells[ci] && !(F(e.x) === F(q[0]) && F(e.z) === F(q[1]))) { e.ch = null; e.att = 0.2; } else { v = 0.95; if (d < v * dt + 0.02) { e.x = q[0]; e.z = q[1]; e.ch.shift(); if (!e.ch.length) e.att = 2 + Math.random() * 4; } else { e.x += dx / d * v * dt; e.z += dz / d * v * dt; e.but = Math.atan2(dz, dx); } } }
        else { e.att -= dt; if (e.vers) e.but = Math.atan2(e.vers[1] - e.z, e.vers[0] - e.x); if (e.att <= 0) e.ch = chemin(g, e); }
      }
      if (e.but != null) { var da = Math.atan2(Math.sin(e.but - e.a), Math.cos(e.but - e.a)); e.a += da * Math.min(1, dt * 9); }
      e.m += ((v ? 1 : 0) - e.m) * Math.min(1, dt * 8); e.ph += dt * (v ? 9 : 2.2); var tra = !v && e.vers && !e.fixe, x = e.x - hx, z = e.z - hz; if (!S.gens.employe) S.gens.employe = lot(M3.gens('employe'), 12, S.mA, false, S.gU, 1);
      S.gens.employe.mettre(x, Math.abs(Math.sin(e.ph)) * 0.02 * e.m, z, e.a, 0.96, tra ? 0.35 : e.m, e.ph, 1, M3.ROLES[e.r], e.c); S.plats.mettre(x, 0.012, z, 0, 0.42, 0.42, 'doux', 0.04, 0.02, 0.06, 0.55);
    });
  }

  /* ================= image de l'usine ================= */
  function preparer(v, gw, gh, W, H, fond) { // première image : le quart de tour qui montre la grille en plus grand
    var c = v.v3; if (!c) { c = v.v3 = P3.vue({}); c.pente = H > W ? 1.02 : 0.93; c.q = P3.meilleurQuart(c.pente, gw, gh, W, H) * (fond ? -1 : 1); c.yaw = c.q * PI / 2; c.zoom = v.zoom || 1; } c.gw = gw; c.gh = gh; c.biais = W > H * 1.3 && gw < 13 ? 0.11 : 0; return c;
  }
  var OBJ_PAS = [];
  var HORS = false;
  function draw(cv, st, pid, view, t) {
    var ok = on(); document.body.classList.toggle('salle3d', !!ok); if (!ok) return base2D.draw(cv, st, pid, view, t);
    var p = st.props[pid]; if (!p || !p.grid) return; var g = p.grid, W = cv.clientWidth, H = cv.clientHeight; if (W < 2 || H < 2) return; vider(cv); mode('usine'); ouvrir(st, pid, p);
    var T = pas(st), dt = T.dt, v = preparer(view, g.w, g.h, W, H), hx = g.w / 2, hz = g.h / 2, i, k, c, x, y, M, n = g.cells.length, ratio = g.pw ? g.pw.ratio : 1, sale = false;
    placerCamera(v, W, H, T.r); view.zoom = v.zoom; var panne = g.pw && g.pw.cons > 0 && ratio <= 0; lumieres(st, panne ? 0.3 : 1, false, T.r);
    for (k in S.mach) S.mach[k].n = 0; for (k in S.obj) S.obj[k].n = 0; for (k in S.fant) S.fant[k].n = 0; for (k in S.gens) S.gens[k].n = 0; S.plats.n = S.part.n = S.pann.n = 0;
    // murs du côté de la caméra : cachés
    var C = v.cam, R = S.R; S.murs[0].visible = C.E[2] > -R.Z + 0.3; S.murs[1].visible = C.E[0] < R.X - 0.3; S.murs[2].visible = C.E[2] < R.Z - 0.3; S.murs[3].visible = C.E[0] > -R.X + 0.3;
    // lumière des fenêtres sur le sol, puis cercles chauds des suspensions
    var jour = S.ville.jour, sr = jour > 0.3 ? [1, 0.82, 0.55] : [0.45, 0.42, 1], fj = jour > 0.3 ? 0.2 : 0.09; R.baies.forEach(function (b) { var q = b[0], u = b[1], pr = 1.5 + b[2] * 0.3; if (q === 0) S.plats.mettre(u + 0.4, 0.007, -R.Z + pr * 0.75, 0, b[2] * 0.95, pr, 'jour', sr[0], sr[1], sr[2], fj, 1); else if (q === 3) S.plats.mettre(-R.X + pr * 0.75, 0.007, u + 0.3, 0, pr, b[2] * 0.95, 'jour', sr[0], sr[1], sr[2], fj, 1); });
    var lc = M3.rgb(R.def.lampe); R.lampes.forEach(function (l) { S.plats.mettre(l[0], 0.008, l[1], 0, 5.4, 5.4, 'doux', lc[0], lc[1], lc[2], 0.17 * S.cour, 1); });
    var petit = S.px < 24, lg = S.px < 70 && n > 120; if (lg !== S.leger) { S.leger = lg; S.ombreT = 0.3; } var ombre = S.ombOn === false;
    // zoomé : les cases hors de l'écran ne sont pas dessinées, sauf quand la carte des ombres est refaite (tout doit y figurer)
    var trier = v.zoom > 1.05 && !(S.ombreT > 0) && !S.neuf, bord = S.px * 1.7;
    for (i = 0; i < n; i++) {
      c = g.cells[i]; x = i % g.w - hx + 0.5; y = F(i / g.w) - hz + 0.5; var sig = c ? c.t + c.r : '';
      if (S.vuT[i] !== sig) { if (!S.neuf && S.vuT.length > i) { if (c && (!S.vuT[i] || S.vuT[i].slice(0, -1) !== c.t)) { S.ne[i] = S.reel; poussiere(x, y, 7); } else if (!c) poussiere(x, y, 9, [0.9, 0.5, 0.42]); } S.vuT[i] = sig; S.ombreT = 0.5; S.ph[i] = (i * 0.37) % 3; }
      if (!c) continue; M = U.MACHINES[c.t]; var age = S.reel - S.ne[i], s = age < 0.34 ? 0.6 + 0.4 * lisse(age / 0.2) + Math.sin(borne(age / 0.34, 0, 1) * PI) * 0.13 : 1, ang = c.r * PI / 2, d = U.DIRS[c.r];
      HORS = false; if (trier) { var ec = P3.ecran(C, i % g.w + 0.5, F(i / g.w) + 0.5, 0.4); HORS = ec.x < -bord || ec.y < -bord || ec.x > W + bord || ec.y > H + bord; }
      if (M.belt) {
        var f = formeTapis(g, i % g.w, F(i / g.w), c.r); if (!HORS) machLot(f).mettre(x, 0, y, ang, s, M.belt, 0, 1, 1, COUL[c.t]); if (S.vuT[i + n] !== f) { S.vuT[i + n] = f; S.ombreT = 0.3; }
        objets(i, c, f, x, y, d, dt, M.belt); continue;
      }
      var e = etat(g, c), gen = !!M.gen, tourne = e === 1 && (c.work || gen || c.t === 'sortie' || c.t === 'stock'), av = gen ? (M.solar ? jour : 1) : c.t === 'stock' ? U.total(c.inb) / M.cap : c.pr || 0;
      if (tourne) S.ph[i] += dt * (gen || c.t === 'stock' ? 1 : Math.max(0.25, ratio)) * (c.t === 'stock' ? 0.5 : 0.8 + 0.25 * c.lv);
      if (HORS) { if (c.t === 'sortie') S.fait[i] = c.made; continue; }
      machLot(c.t).mettre(x, 0, y, ang, s, Math.min(1, av), S.ph[i], e, c.lv, COUL[c.t]); if (ombre) S.plats.mettre(x, 0.014, y, 0, 1.25, 1.25, 'ombre', 0.03, 0.015, 0.05, 0.5);
      if (!gen) S.plats.mettre(x + d[0] * 0.53, 0.235, y + d[1] * 0.53, ang, 0.27, 0.27, 'fleche', 1, 1, 1, 1);
      if (tourne && dt > 0) souffle(c, x, y, ang, dt);
      if (c.t === 'sortie') { if (S.fait[i] >= 0 && c.made > S.fait[i]) vente(st, pid, x, y); S.fait[i] = c.made; }
      // pastilles : produit et avancement, ingrédient manquant, alertes
      var hy = c.t === 'ecrin' ? 1.35 : 1.28, clig = F(S.t * 3) % 2 === 0, al = null; if (e === 4) al = c.t === 'quai' && c.starved ? 'euro' : gen ? 'bidon' : 'eclair'; else if (e === 3) al = 'alerte';
      if (al) { S.pann.mettre(x, hy, y, 0, 0.5, 0.5, 'disque', e === 3 ? 0.95 : 1, e === 3 ? 0.42 : 0.12, e === 3 ? 0.1 : 0.27, clig ? 1 : 0.65); S.pann.mettre(x, hy, y, 0, 0.42, 0.42, al, 1, 1, 1, 1); }
      else if (!petit) {
        var q = e === 2 ? manque(c) : null, sk = c.t === 'quai' ? c.rc : c.rc && U.RECIPES[c.rc] ? U.RECIPES[c.rc].out : null;
        if (q && clig) S.pann.mettre(x, hy, y, 0, 0.4, 0.4, q, 1, 0.6, 0.12, 1, 0, 1); else if (sk) S.pann.mettre(x, hy, y, 0, 0.38, 0.38, sk, 0.24, 1, 0.6, q ? 0.45 : 0.95, 0, Math.min(1, c.pr || 0));
        if (c.t === 'stock') nombre(x, hy - 0.12, y, 0.34, String(U.total(c.inb)), BLANC, 1);
      }
    }
    curseurs(st, g, view, hx, hz); majEmployes(g, employes(st, pid, g), dt, hx, hz); ventesFlottantes(T.r); majPart(dt || 0);
    for (k in S.mach) S.mach[k].fin(); for (k in S.obj) S.obj[k].fin(); for (k in S.fant) S.fant[k].fin(); for (k in S.gens) S.gens[k].fin(); S.plats.fin(); S.part.fin(); S.pann.fin();
    if (S.ombreT > 0) { S.ombreT -= T.r; sale = true; } sale = ombres(R.X, R.Z, sale); rendre(cv, W, H, sale);
  }
  /* Objets d'un convoyeur. Un objet venu d'un côté suit un quart de cercle ; S.lat retient d'où vient chacun (lecture seule de la simulation). */
  function objets(i, c, f, x, y, d, dt, vit) {
    var its = c.items, n = Math.min(4, its.length), L0 = S.lat, b = i * 8, pn = S.latN[i], j, k, m = [0, 0, 0, 0];
    if (f === 'droit' && (COTES.g || COTES.d)) for (j = 0; j < n; j++) { var p = its[j].p, trouve = -1; for (k = 0; k < pn; k++) if (L0[b + k * 2] <= p + 0.001 && L0[b + k * 2] >= p - vit * dt * 2.5 - 0.02) trouve = k; m[j] = trouve >= 0 ? L0[b + trouve * 2 + 1] : p >= 0.499 && p < 0.52 + vit * dt * 2 && pn < 9 ? (COTES.g ? -1 : 1) : 0; }
    else if (f !== 'droit') for (j = 0; j < n; j++) m[j] = f === 'g' ? -1 : 1;
    for (j = 0; j < n; j++) {
      p = its[j].p; L0[b + j * 2] = p; L0[b + j * 2 + 1] = m[j]; var o = p - 0.5, l = 0, a = 0; if (m[j] && p >= 0.499) { a = (p - 0.5) * PI; o = 0.5 - 0.5 * Math.cos(a); l = m[j] * (0.5 - 0.5 * Math.sin(a)); a = -m[j] * (PI / 2 - a); }
      if (!HORS) objLot(its[j].k).mettre(x + d[0] * o - d[1] * l, M3.TAPIS_H + 0.005, y + d[1] * o + d[0] * l, Math.atan2(d[1], d[0]) + a, 1.12, 0, 0, 1, 1, BLANC);
    }
    S.latN[i] = n;
  }
  /* Vapeur, fumée, étincelles des machines en marche. (lx, lz) dans le repère de la machine. */
  function souffle(c, x, z, a, dt) {
    var ca = Math.cos(a), sa = Math.sin(a); function po(lx, lz) { OBJ_PAS[0] = x + lx * ca - lz * sa; OBJ_PAS[1] = z + lx * sa + lz * ca; } function ch(n) { return Math.random() < n * dt; }
    if (c.t === 'generateur') { if (ch(7)) { po(-0.32, 0.22); part(OBJ_PAS[0], 0.92, OBJ_PAS[1], a2(0.1), 0.55, a2(0.1), 1.3, 0.12, 0.5, 'bouffee', [0.45, 0.42, 0.46], 0.4); } }
    else if (c.t === 'presse') { if (ch(4)) { po(-0.02, a2(0.5)); part(OBJ_PAS[0], 0.3, OBJ_PAS[1], a2(0.5), 0.3, a2(0.5), 0.6, 0.08, 0.28, 'bouffee', [0.9, 0.92, 0.95], 0.4); } }
    else if (c.t === 'mouleuse' || c.t === 'imprimante') { if (ch(3)) { po(0.1, a2(0.3)); part(OBJ_PAS[0], 0.66, OBJ_PAS[1], a2(0.12), 0.45, a2(0.12), 1, 0.1, 0.36, 'bouffee', [0.95, 0.9, 0.92], 0.3); } }
    else if (c.t === 'souffleuse') { if (ch(5)) { po(-0.24, 0); part(OBJ_PAS[0], 0.92, OBJ_PAS[1], a2(0.1), 0.6, a2(0.1), 1.1, 0.12, 0.42, 'bouffee', [0.55, 0.5, 0.5], 0.36); } if (ch(9)) { po(0.15, a2(0.14)); part(OBJ_PAS[0], 0.4, OBJ_PAS[1], ca * 0.6 + a2(0.5), 0.8, sa * 0.6 + a2(0.5), 0.45, 0.05, 0.02, 'disque', [1, 0.65, 0.2], 1, 1, 3); } }
    else if (c.t === 'assembleuse' || c.t === 'graveuse' || c.t === 'encadreuse') { if (ch(12)) { po(c.t === 'graveuse' ? 0.02 + Math.sin(S.t) * 0.1 : 0.16, 0); part(OBJ_PAS[0], c.t === 'graveuse' ? 0.36 : 0.42, OBJ_PAS[1], a2(1.4), 0.9, a2(1.4), 0.35, 0.05, 0.015, 'disque', c.t === 'graveuse' ? [1, 0.4, 0.85] : [1, 0.8, 0.35], 1, 1, 5); } }
    else if (c.t === 'melangeur') { if (ch(4)) { po(0, 0); part(OBJ_PAS[0], 1.0, OBJ_PAS[1], a2(0.2), 0.4, a2(0.2), 1, 0.08, 0.2, 'bulle', [0.85, 0.62, 1], 0.7); } }
    else if (c.t === 'ecrin' || c.t === 'minage') { if (ch(3)) { po(a2(0.6), a2(0.6)); part(OBJ_PAS[0], 0.5 + Math.random() * 0.4, OBJ_PAS[1], 0, 0.25, 0, 0.8, 0.14, 0.02, 'etoile', c.t === 'ecrin' ? [1, 0.75, 0.9] : [1, 0.75, 0.25], 0.9, 1); } }
    else if (c.t === 'chevalet') { if (ch(3)) { po(0.02, a2(0.4)); part(OBJ_PAS[0], 0.6, OBJ_PAS[1], ca * 0.3, 0.2, sa * 0.3, 0.6, 0.05, 0.03, 'disque', CONF[F(Math.random() * 5)], 1, 0, 2); } }
  }
  function vente(st, pid, x, z) { var ls = st.rt.lastSale, pr = ls && ls.pid === pid ? Math.max(1, Math.round(ls.p)) : 0; if (pr) { if (S.ventes.length > (S.leger ? 4 : 11)) S.ventes.shift(); S.ventes.push({ x: x + a2(0.3), z: z, t: 0, s: '+' + pr + '€' }); } for (var i = 0; i < 4; i++) part(x, 0.75, z, a2(1), 1.5 + Math.random(), a2(1), 0.7, 0.1, 0.08, 'disque', [1, 0.78, 0.2], 1, 0, 4); }
  function ventesFlottantes(dt) { var ta = S.px < 30 ? 0.6 : S.px < 54 ? 0.5 : 0.4; for (var i = S.ventes.length - 1; i >= 0; i--) { var v = S.ventes[i]; v.t += dt; if (v.t > 1.3) { S.ventes.splice(i, 1); continue; } nombre(v.x, 1.0 + lisse(v.t) * 0.8, v.z, ta, v.s, [1, 0.62, 0.3], Math.min(1, (1.3 - v.t) * 2.5)); } }
  function fleche(x, z, r, y, c, al) { var d = U.DIRS[r]; S.plats.mettre(x + d[0] * 0.4, y, z + d[1] * 0.4, r * PI / 2, 0.36, 0.36, 'fleche', c[0], c[1], c[2], al); }
  function fantome(t, x, z, r, col, g, cx, cy) { var b = U.MACHINES[t].belt, f = b ? 'droit' : t; fantLot('u-' + f, function () { return b ? M3.tapis[f]() : M3.machine(t); }, S.gU).mettre(x, 0.015, z, r * PI / 2, 1, 0.4, S.t, 1, 1, col); fleche(x, z, r, b ? 0.25 : 0.27, BLANC, 1); }
  /* Cases conseillées, fantôme de pose, démolition, sélection, curseur du clavier. */
  function curseurs(st, g, view, hx, hz) {
    var pul = 0.5 + 0.5 * Math.sin(S.reel * 5), hv = view.hover, sel = view.sel, x, z;
    if (g.hints) g.hints.forEach(function (h) { if (g.cells[h.y * g.w + h.x] || (hv && view.tool && hv.x === h.x && hv.y === h.y)) return; x = h.x + 0.5 - hx; z = h.y + 0.5 - hz; fantome(h.t, x, z, h.r, CYAN); S.plats.mettre(x, 0.02, z, 0, 0.98, 0.98, 'pointille', CYAN[0], CYAN[1], CYAN[2], 0.55 + 0.45 * pul); });
    if (hv && hv.x >= 0 && hv.y >= 0 && hv.x < g.w && hv.y < g.h) {
      var oc = g.cells[hv.y * g.w + hv.x]; x = hv.x + 0.5 - hx; z = hv.y + 0.5 - hz;
      if (view.tool === 'delete') { S.plats.mettre(x, 0.022, z, 0, 1.04, 1.04, 'cadre', 1, 0.18, 0.33, oc ? 1 : 0.4); if (oc) S.pann.mettre(x, 0.75, z, 0, 0.55, 0.55, 'croix', 1, 0.2, 0.34, 1); }
      else if (view.tool) { var M = U.MACHINES[view.tool], ko2 = !!oc || st.money.propre + st.money.sale < M.cost, col = ko2 ? ROUGE : VERT; S.plats.mettre(x, 0.022, z, 0, 1.04, 1.04, 'cadre', col[0], col[1], col[2], 1); if (oc) S.pann.mettre(x, 0.75, z, 0, 0.5, 0.5, 'croix', 1, 0.2, 0.34, 1); else fantome(view.tool, x, z, view.rot, col); }
      else S.plats.mettre(x, 0.022, z, 0, 1.0, 1.0, view.clavier ? 'coins' : 'cadre', 1, 1, 1, view.clavier ? 1 : 0.35);
    }
    if (sel) { x = sel.x + 0.5 - hx; z = sel.y + 0.5 - hz; var s = 1.1 + 0.07 * pul; S.plats.mettre(x, 0.24, z, 0, s, s, 'coins', 1, 1, 1, 1); S.plats.mettre(x, 0.024, z, 0, 1.5, 1.5, 'doux', 1, 0.9, 0.6, 0.35, 1); }
  }
  /* Hauteur touchable d'une case : sert à la conversion écran → case. */
  function hauteurs(g) { return function (x, y) { var c = U.get(g, x, y); return !c ? 0 : U.MACHINES[c.t].belt ? 0.2 : 0.55; }; }
  function cellAt(view, sx, sy, g) { return view.v3 && view.v3.cam && S && GTC3D.is3D() && !ko ? P3.caseA(view.v3.cam, sx, sy, g ? hauteurs(g) : null) : base2D.cellAt(view, sx, sy); }
  function trois(view) { return view.v3 && S && !ko && GTC3D.is3D() ? view.v3 : null; }

  /* ================= plan de défense ================= */
  function ouvrirTD(td) {
    var XX = X(), cle = td.pi; if (S.tdCle === cle && S.tdRef === td) return; S.tdRef = td; S.tdM = {}; S.tdT = {}; S.tdFin = null;
    if (S.tdCle !== cle) { S.tdCle = cle; if (S.cour3) [S.cour3, S.faca].forEach(function (o) { S.gT.remove(o); o.geometry.dispose(); }); var set = {}; XX.tdPathCells(td.pi).forEach(function (k) { set[k] = 1; }); S.tdSet = set; var fo = M3.cour(XX.TDW, XX.TDH, XX.TD_PATHS[td.pi], set); S.cour3 = maille(fo, S.gT, 3); S.faca = maille(fo.planque, S.gT, 2); }
  }
  var tdVue = {}, tdT = { w: 0, h: 0 };
  function drawTD(cv, st, t, sel) {
    var ok = on(); document.body.classList.toggle('salle3d', !!ok); if (!ok) { var l2 = base2D.td(cv, st, t, sel); if (l2) l2.cellule = function (x, y) { var d = l2.dpr || 1, a = F((x * d - l2.ox) / l2.cs), b = F((y * d - l2.oy) / l2.cs); return l2.tr ? { x: b, y: a } : { x: a, y: b }; }; return l2; }
    var XX = X(), td = st.raid && st.raid.td, W = cv.clientWidth, H = cv.clientHeight; if (!td || W < 2 || H < 2) return null; vider(cv); mode('td'); ouvrirTD(td);
    if ((tdT.w > tdT.h) !== (W > H)) tdVue = {}; tdT.w = W; tdT.h = H; var T = pas(st), dt = T.dt, GW = XX.TDW, GH = XX.TDH, v = preparer(tdVue, GW, GH, W, H, true), hx = GW / 2, hz = GH / 2, k, sale = false; placerCamera(v, W, H, T.r); S.faca.visible = v.cam.E[0] < hx + 1; lumieres(st, 1, true, T.r);
    for (k in S.tours) S.tours[k].n = 0; for (k in S.gens) S.gens[k].n = 0; for (k in S.fant) S.fant[k].n = 0; S.plats.n = S.part.n = S.pann.n = 0;
    var E0 = XX.TD_PATHS[td.pi], fin = E0[E0.length - 1], nuit = 1 - S.ville.jour; S.plats.mettre(fin[0] + 0.5 - hx, 0.012, fin[1] + 0.5 - hz, 0, 3.2, 3.2, 'doux', 1, 0.62, 0.28, 0.35 + 0.2 * nuit, 1); S.plats.mettre(E0[0][0] - 0.2 - hx, 0.012, E0[0][1] + 0.5 - hz, 0, 3.4, 3.4, 'doux', F(S.t * 3.4) % 2 ? 0.2 : 1, 0.25, F(S.t * 3.4) % 2 ? 1 : 0.25, 0.4, 1);
    S.pann.mettre(fin[0] + 0.5 - hx, 1.15 + Math.sin(S.reel * 2.4) * 0.05, fin[1] + 0.5 - hz, 0, 0.6, 0.6, 'euro', 1, 0.8, 0.25, 1);
    // brigade
    var vus = {}, vieMax = 1 + st.level * 0.02;
    td.en.forEach(function (e) {
      var q = XX.tdAt(td.pi, e[2]), q2 = XX.tdAt(td.pi, e[2] + 0.12), CO = XX.COPS[e[1]], m = S.tdM[e[0]] || (S.tdM[e[0]] = { ph: e[0] * 1.7, a: 0, neuf: true }), x = q.x - hx, z = q.y - hz, cap = Math.atan2(q2.y - q.y, q2.x - q.x), o = Math.sin(e[0] * 2.4) * 0.17; vus[e[0]] = 1;
      if (Math.hypot(q2.x - q.x, q2.y - q.y) < 0.01) cap = m.a; if (m.neuf) { m.a = cap; m.neuf = false; m.d = m.dv = 0; } m.a += Math.atan2(Math.sin(cap - m.a), Math.cos(cap - m.a)) * Math.min(1, dt * 8); m.k = e[1]; m.s = e[2]; if (m.hp > e[3] + 0.01) m.touche = 0.16; m.hp = e[3]; m.touche = Math.max(0, (m.touche || 0) - dt);
      x -= Math.sin(m.a) * o; z += Math.cos(m.a) * o; m.x = x; m.z = z; m.ph += dt * CO.spd * (e[4] > 0 ? 0.5 : 1) * (e[1] === 'chien' ? 9 : 8.5); if (!S.gens[e[1]]) S.gens[e[1]] = lot(M3.gens(e[1]), 24, S.mA, true, S.gT, 1);
      var gr = e[1] === 'swat' ? 1.12 : 1; S.gens[e[1]].mettre(x, Math.abs(Math.sin(m.ph)) * 0.035, z, m.a, gr * (m.touche ? 1.08 : 1), 1, m.ph, 1, 1, BLANC, gr * (m.touche ? 0.9 : 1)); S.plats.mettre(x, 0.014, z, 0, 0.6 * gr, 0.6 * gr, 'doux', 0.04, 0.02, 0.06, 0.6);
      if (e[4] > 0) { S.plats.mettre(x, 0.02, z, 0, 0.75, 0.75, 'bulle', 0.7, 0.95, 1, 0.8); if (Math.random() < dt * 9) part(x + a2(0.3), 0.1 + Math.random() * 0.3, z + a2(0.3), 0, 0.25, 0, 0.6, 0.12, 0.2, 'bulle', [0.85, 0.98, 1], 0.9); }
      var f = borne(e[3] / (CO.hp * vieMax), 0, 1), hy = e[1] === 'chien' ? 0.62 : 1.02 * gr; S.pann.mettre(x, hy, z, 0, 0.56, 0.1, 'vie', f > 0.5 ? 0.24 : 1, f > 0.5 ? 0.95 : f > 0.25 ? 0.6 : 0.2, f > 0.5 ? 0.55 : 0.15, 1, 0, f);
    });
    var Lg = XX.tdPathLen(td.pi); for (k in S.tdM) if (!vus[k]) { var mo = S.tdM[k]; delete S.tdM[k]; if (mo.s > Lg - 0.25) { for (var i = 0; i < 9; i++) part(mo.x, 0.4, mo.z, a2(2), 1.6 + Math.random(), a2(2), 0.7, 0.14, 0.05, 'etoile', [1, 0.25, 0.3], 1, 0, 4); } else { for (i = 0; i < 12; i++) part(mo.x + a2(0.2), 0.35 + a2(0.3), mo.z + a2(0.2), a2(2.4), 1 + Math.random() * 1.6, a2(2.4), 0.8, 0.11, 0.1, 'carre', CONF[i % 5], 1, 0, 4.5); poussiere(mo.x, mo.z, 7, [0.95, 0.9, 0.85]); } }
    // tours
    td.tw.forEach(function (tw, i) {
      var D = XX.TOWERS[tw[2]], key = tw[0] + ',' + tw[1], m = S.tdT[key] || (S.tdT[key] = { a: 0, r: 0, ph: i, ne: S.reel, cd: tw[4] }), x = tw[0] + 0.5 - hx, z = tw[1] + 0.5 - hz, cb = null, j; if (m.ne === S.reel) { poussiere(x, z, 8); S.ombreT = 0.5; }
      var tir = tw[4] > m.cd + 0.05; m.cd = tw[4]; for (j = 0; j < td.en.length; j++) if (td.en[j][0] === tw[5]) cb = S.tdM[td.en[j][0]]; if (!cb && tir && m.der) cb = m.der; if (cb) m.der = { x: cb.x, z: cb.z };
      if (cb) { var ca = Math.atan2(cb.z - z, cb.x - x); m.a += Math.atan2(Math.sin(ca - m.a), Math.cos(ca - m.a)) * (tir ? 1 : Math.min(1, dt * 10)); } m.r = Math.max(0, m.r - dt * 4.5); m.ph += dt * (cb ? 3 : 0.5);
      if (tir) { m.r = 1; if (m.lv0) tirer(tw[2], x, z, m, cb, D); } m.lv0 = true; if (m.lv && tw[3] > m.lv) for (j = 0; j < 14; j++) part(x, 0.5, z, a2(2), 1.5 + Math.random(), a2(2), 0.8, 0.16, 0.05, 'etoile', [1, 0.82, 0.25], 1, 1, 3); m.lv = tw[3];
      var age = S.reel - m.ne, s = age < 0.34 ? 0.6 + 0.4 * lisse(age / 0.2) + Math.sin(borne(age / 0.34, 0, 1) * PI) * 0.13 : 1; if (!S.tours[tw[2]]) S.tours[tw[2]] = lot(M3.tour(tw[2]), 24, S.mA, true, S.gT, 0);
      S.tours[tw[2]].mettre(x, 0.07, z, 0, s, m.r, tw[2] === 'mousse' ? m.ph : m.a, 1, tw[3], COULT[tw[2]] || (COULT[tw[2]] = M3.rgb({ confettis: '#d92c70', mousse: '#1f9db4', petards: '#d08a18', vigile: '#2a9a5c' }[tw[2]])));
      if (sel && sel.i === i) portee(x, z, D.range * (tw[3] > 1 ? 1.15 : 1), [1, 1, 1]);
    });
    // emplacement visé
    var h = sel && sel.h; if (h && h.x >= 0 && h.y >= 0 && h.x < GW && h.y < GH) {
      var occ = td.tw.some(function (q) { return q[0] === h.x && q[1] === h.y; }), D2 = XX.TOWERS[sel.k], x2 = h.x + 0.5 - hx, z2 = h.y + 0.5 - hz, mal = S.tdSet[h.x + ',' + h.y] || (!occ && td.cash < (sel.k === 'vigile' && td.free > 0 ? 0 : D2.cost)), cl = mal ? ROUGE : VERT;
      if (occ) S.plats.mettre(x2, 0.09, z2, 0, 1.08, 1.08, 'coins', 1, 0.85, 0.3, 1); else { S.plats.mettre(x2, 0.09, z2, 0, 1.02, 1.02, 'cadre', cl[0], cl[1], cl[2], 1); portee(x2, z2, D2.range, cl); fantLot('t-' + sel.k, function () { return M3.tour(sel.k); }, S.gT).mettre(x2, 0.075, z2, 0, 1, 0, 0, 1, 1, cl); }
    }
    majPart(dt); for (k in S.tours) S.tours[k].fin(); for (k in S.gens) S.gens[k].fin(); for (k in S.fant) S.fant[k].fin(); S.plats.fin(); S.part.fin(); S.pann.fin();
    sale = ombres(hx + 1.6, hz + 1.2, td.en.length > 0 || S.ombreT > 0); if (S.ombreT > 0) S.ombreT -= T.r; rendre(cv, W, H, sale || S.neuf);
    return { cellule: function (x, y) { return P3.caseA(v.cam, x, y, function (a, b) { for (var i = 0; i < td.tw.length; i++) if (td.tw[i][0] === a && td.tw[i][1] === b) return 0.6; return 0; }); }, v3: v };
  }
  var COULT = {};
  function portee(x, z, r, c) { S.plats.mettre(x, 0.095, z, 0, r * 2.1, r * 2.1, 'anneau', c[0], c[1], c[2], 0.85); }
  function tirer(k, x, z, m, cb, D) {
    var dx = Math.cos(m.a), dz = Math.sin(m.a), i, l = cb ? Math.hypot(cb.x - x, cb.z - z) : 1.5;
    if (k === 'confettis') { for (i = 0; i < 9; i++) { var v = l / 0.26 * (0.7 + Math.random() * 0.4); part(x + dx * 0.4, 0.62, z + dz * 0.4, dx * v + a2(1.2), 0.5 + a2(0.8), dz * v + a2(1.2), 0.32 + Math.random() * 0.15, 0.09, 0.08, 'carre', CONF[i % 5], 1, 0, 3); } part(x + dx * 0.45, 0.6, z + dz * 0.45, 0, 0, 0, 0.12, 0.5, 0.25, 'doux', [1, 0.7, 0.85], 0.9, 1); }
    else if (k === 'mousse') for (i = 0; i < 5; i++) { var a = m.ph + i * 1.257 + a2(0.5); part(x + Math.cos(a) * 0.35, 0.6, z + Math.sin(a) * 0.35, Math.cos(a) * D.range * 1.5, 0.35, Math.sin(a) * D.range * 1.5, 0.55, 0.12, 0.34, 'bulle', [0.86, 0.98, 1], 0.85, 0, 1.6); }
    else if (k === 'petards') { var bx = cb ? cb.x : x + dx * 2, bz = cb ? cb.z : z + dz * 2; for (i = 0; i < 8; i++) part(x + (bx - x) * i / 8, 0.6 + Math.sin(i / 8 * PI) * 0.9, z + (bz - z) * i / 8, 0, 0, 0, 0.12 + i * 0.025, 0.12, 0.06, 'disque', [1, 0.8, 0.4], 0.9, 1); part(bx, 0.35, bz, 0, 0.2, 0, 0.3, 0.7, 2.1, 'doux', [1, 0.6, 0.2], 1, 1); for (i = 0; i < 18; i++) { a = i / 18 * 6.283; part(bx, 0.3, bz, Math.cos(a) * 2.6, 1.2 + Math.random() * 1.4, Math.sin(a) * 2.6, 0.6, 0.12, 0.04, i % 2 ? 'etoile' : 'carre', CONF[i % 5], 1, i % 2, 4); } poussiere(bx, bz, 8, [0.7, 0.62, 0.58]); }
    else { bx = cb ? cb.x : x + dx; bz = cb ? cb.z : z + dz; for (i = 0; i < 6; i++) part(bx + a2(0.2), 0.55, bz + a2(0.2), a2(2.4), 1 + Math.random(), a2(2.4), 0.4, 0.2, 0.05, 'etoile', [1, 0.9, 0.35], 1, 1, 2); part(bx, 0.5, bz, 0, 0, 0, 0.14, 0.3, 0.8, 'doux', [1, 1, 0.8], 0.8, 1); }
  }

  /* ================= façade ================= */
  FR.draw = draw; FR.cellAt = cellAt; BetonRender.drawTD = drawTD;
  return {
    actif: on, vue: trois, vueTD: function () { return S && !ko && GTC3D.is3D() ? tdVue.v3 || null : null; }, fermer: function () { document.body.classList.remove('salle3d'); if (S) { S.salleCle = null; S.emp = null; S.mode = null; } }, scene: function () { return S; },
    tourner: function (v, d) { v.q += d; }, formeTapis: formeTapis
  };
})();
