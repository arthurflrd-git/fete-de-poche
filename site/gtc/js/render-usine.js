/* Grand Thune City — rendu de la grille d'usine (module 1) : machines, convoyeurs animés, objets, fantôme de pose.
 * Les icônes de machines et d'objets sont dessinées au canvas (réutilisées par la barre d'outils).
 */
var BetonUsineRender = (function () {
  'use strict';
  var OUT = '#160F24';
  var MCOL = {
    tapis: '#FFD23F', tapis2: '#FF6B3D', tapis3: '#5EF0FF', quai: '#2EC4B6', sortie: '#FF3D8B', stock: '#B5835A', generateur: '#FFB020', solaire: '#3A6BFF',
    imprimante: '#7B61FF', presse: '#9AA5B1', mouleuse: '#FF7EB6', souffleuse: '#4CC9F0', massicot: '#4FD978', graveuse: '#14B88A', melangeur: '#C77DFF',
    assembleuse: '#FFD23F', minage: '#FF9F1C', emballeuse: '#C49A6C', chevalet: '#FF8FAB', encadreuse: '#E9C46A', ecrin: '#FF3D8B'
  };
  function U() { return BetonUsine; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }

  /* ---------- icônes d'objets (centrées, taille s) ---------- */
  function drawItem(g, k, x, y, s) {
    var I = U().ITEMS[k]; if (!I) return;
    g.save(); g.translate(x, y); g.lineWidth = Math.max(1.2, s * 0.12); g.strokeStyle = OUT; g.fillStyle = I.c; g.lineJoin = 'round';
    var h = s / 2;
    switch (I.s) {
      case 'sheet': rr(g, -h * 0.75, -h, h * 1.5, h * 2, s * 0.08); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-h * 0.4, -h * 0.3); g.lineTo(h * 0.4, -h * 0.3); g.moveTo(-h * 0.4, h * 0.2); g.lineTo(h * 0.4, h * 0.2); g.stroke(); break;
      case 'drop': g.beginPath(); g.moveTo(0, -h); g.quadraticCurveTo(h, h * 0.1, 0, h); g.quadraticCurveTo(-h, h * 0.1, 0, -h); g.fill(); g.stroke(); break;
      case 'bar': g.beginPath(); g.moveTo(-h, h * 0.5); g.lineTo(-h * 0.6, -h * 0.5); g.lineTo(h, -h * 0.5); g.lineTo(h * 0.6, h * 0.5); g.closePath(); g.fill(); g.stroke(); break;
      case 'ball': circ(g, 0, 0, h * 0.85); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.6)'; circ(g, -h * 0.3, -h * 0.3, h * 0.25); g.fill(); break;
      case 'gem': g.beginPath(); g.moveTo(0, -h); g.lineTo(h, -h * 0.2); g.lineTo(0, h); g.lineTo(-h, -h * 0.2); g.closePath(); g.fill(); g.stroke(); break;
      case 'wafer': circ(g, 0, 0, h * 0.9); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.strokeRect(-h * 0.45, -h * 0.45, h * 0.9, h * 0.9); break;
      case 'stack': for (var i = 2; i >= 0; i--) { rr(g, -h, -h * 0.55 + i * h * 0.28 - h * 0.2, h * 2, h * 0.9, s * 0.08); g.fill(); g.stroke(); } g.fillStyle = OUT; g.font = '900 ' + (s * 0.5) + 'px Rubik,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('€', 0, h * 0.4); break;
      case 'ring': circ(g, 0, 0, h * 0.85); g.fill(); g.stroke(); g.fillStyle = '#2A2440'; circ(g, 0, 0, h * 0.45); g.fill(); break;
      case 'box': rr(g, -h * 0.85, -h * 0.85, h * 1.7, h * 1.7, s * 0.15); g.fill(); g.stroke(); break;
      case 'bottle': rr(g, -h * 0.6, -h * 0.25, h * 1.2, h * 1.25, s * 0.15); g.fill(); g.stroke(); g.fillRect(-h * 0.22, -h, h * 0.44, h * 0.8); g.strokeRect(-h * 0.22, -h, h * 0.44, h * 0.8); break;
      case 'chip': rr(g, -h * 0.7, -h * 0.7, h * 1.4, h * 1.4, s * 0.08); g.fill(); g.stroke(); g.beginPath(); for (var j = -1; j <= 1; j++) { g.moveTo(-h, j * h * 0.4); g.lineTo(-h * 0.7, j * h * 0.4); g.moveTo(h, j * h * 0.4); g.lineTo(h * 0.7, j * h * 0.4); } g.stroke(); break;
      case 'watch': g.fillStyle = '#2A2440'; g.fillRect(-h * 0.35, -h, h * 0.7, h * 2); g.fillStyle = I.c; circ(g, 0, 0, h * 0.7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h * 0.45); g.moveTo(0, 0); g.lineTo(h * 0.3, 0); g.stroke(); break;
      case 'coin': circ(g, 0, 0, h * 0.9); g.fill(); g.stroke(); g.fillStyle = OUT; g.font = '900 ' + (s * 0.6) + 'px Rubik,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('¢', 0, h * 0.06); break;
      case 'crate': rr(g, -h * 0.95, -h * 0.8, h * 1.9, h * 1.6, s * 0.06); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-h * 0.95, -h * 0.8); g.lineTo(h * 0.95, h * 0.8); g.moveTo(h * 0.95, -h * 0.8); g.lineTo(-h * 0.95, h * 0.8); g.stroke(); break;
      case 'frame': g.fillStyle = '#B07A45'; rr(g, -h * 0.95, -h * 0.75, h * 1.9, h * 1.5, s * 0.05); g.fill(); g.stroke(); g.fillStyle = I.c; g.fillRect(-h * 0.65, -h * 0.45, h * 1.3, h * 0.9); g.strokeRect(-h * 0.65, -h * 0.45, h * 1.3, h * 0.9); g.fillStyle = '#3DA35D'; g.beginPath(); g.moveTo(-h * 0.65, h * 0.45); g.lineTo(-h * 0.2, -h * 0.1); g.lineTo(h * 0.15, h * 0.2); g.lineTo(h * 0.65, -h * 0.25); g.lineTo(h * 0.65, h * 0.45); g.closePath(); g.fill(); break;
      case 'chest': rr(g, -h * 0.95, -h * 0.35, h * 1.9, h * 1.15, s * 0.08); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-h * 0.95, -h * 0.35); g.quadraticCurveTo(0, -h * 1.1, h * 0.95, -h * 0.35); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#FFD23F'; g.fillRect(-h * 0.18, -h * 0.5, h * 0.36, h * 0.5); g.strokeRect(-h * 0.18, -h * 0.5, h * 0.36, h * 0.5); break;
      default: circ(g, 0, 0, h * 0.8); g.fill(); g.stroke();
    }
    g.restore();
  }

  /* ---------- icônes de machines (glyphes sur fond coloré) ---------- */
  function glyph(g, t, s) {
    var h = s / 2; g.lineWidth = Math.max(1.5, s * 0.08); g.strokeStyle = OUT; g.fillStyle = '#FFF8EC'; g.lineJoin = 'round'; g.lineCap = 'round';
    switch (t) {
      case 'quai': rr(g, -h * 0.7, -h * 0.5, h * 1.0, h * 1.0, 3); g.fill(); g.stroke(); g.beginPath(); g.moveTo(h * 0.35, 0); g.lineTo(h * 0.8, 0); g.moveTo(h * 0.6, -h * 0.25); g.lineTo(h * 0.85, 0); g.lineTo(h * 0.6, h * 0.25); g.stroke(); break;
      case 'sortie': rr(g, -h * 0.8, -h * 0.4, h * 1.0, h * 0.75, 3); g.fill(); g.stroke(); rr(g, h * 0.2, -h * 0.15, h * 0.55, h * 0.5, 3); g.fill(); g.stroke(); g.fillStyle = OUT; circ(g, -h * 0.5, h * 0.48, h * 0.16); g.fill(); circ(g, h * 0.45, h * 0.48, h * 0.16); g.fill(); g.font = '900 ' + (s * 0.36) + 'px Rubik,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('€', -h * 0.3, -h * 0.02); break;
      case 'stock': rr(g, -h * 0.75, -h * 0.55, h * 1.5, h * 1.15, 4); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-h * 0.75, -h * 0.1); g.lineTo(h * 0.75, -h * 0.1); g.stroke(); g.fillStyle = '#FFD23F'; g.fillRect(-h * 0.15, -h * 0.22, h * 0.3, h * 0.28); g.strokeRect(-h * 0.15, -h * 0.22, h * 0.3, h * 0.28); break;
      case 'generateur': g.fillStyle = '#FFF8EC'; g.beginPath(); g.moveTo(h * 0.15, -h * 0.85); g.lineTo(-h * 0.45, h * 0.1); g.lineTo(-h * 0.02, h * 0.1); g.lineTo(-h * 0.15, h * 0.85); g.lineTo(h * 0.45, -h * 0.1); g.lineTo(h * 0.02, -h * 0.1); g.closePath(); g.fill(); g.stroke(); break;
      case 'solaire': g.fillStyle = '#1B2A6A'; rr(g, -h * 0.8, -h * 0.6, h * 1.6, h * 1.2, 2); g.fill(); g.stroke(); g.strokeStyle = '#9FD3FF'; g.lineWidth = 1.2; g.beginPath(); for (var i = 1; i < 4; i++) { g.moveTo(-h * 0.8 + i * h * 0.4, -h * 0.6); g.lineTo(-h * 0.8 + i * h * 0.4, h * 0.6); } g.moveTo(-h * 0.8, 0); g.lineTo(h * 0.8, 0); g.stroke(); break;
      case 'imprimante': rr(g, -h * 0.75, -h * 0.2, h * 1.5, h * 0.75, 3); g.fill(); g.stroke(); g.fillStyle = '#F3EBD3'; g.fillRect(-h * 0.45, -h * 0.75, h * 0.9, h * 0.6); g.strokeRect(-h * 0.45, -h * 0.75, h * 0.9, h * 0.6); g.fillStyle = '#4FD978'; g.fillRect(-h * 0.45, h * 0.3, h * 0.9, h * 0.35); g.strokeRect(-h * 0.45, h * 0.3, h * 0.9, h * 0.35); break;
      case 'presse': g.fillRect(-h * 0.7, -h * 0.8, h * 1.4, h * 0.3); g.strokeRect(-h * 0.7, -h * 0.8, h * 1.4, h * 0.3); g.fillRect(-h * 0.15, -h * 0.5, h * 0.3, h * 0.5); g.strokeRect(-h * 0.15, -h * 0.5, h * 0.3, h * 0.5); g.fillRect(-h * 0.5, 0, h, h * 0.25); g.strokeRect(-h * 0.5, 0, h, h * 0.25); g.fillRect(-h * 0.8, h * 0.5, h * 1.6, h * 0.3); g.strokeRect(-h * 0.8, h * 0.5, h * 1.6, h * 0.3); break;
      case 'mouleuse': g.beginPath(); g.moveTo(-h * 0.7, -h * 0.1); g.lineTo(h * 0.7, -h * 0.1); g.lineTo(h * 0.5, h * 0.75); g.lineTo(-h * 0.5, h * 0.75); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#FF7EB6'; g.beginPath(); g.moveTo(0, -h * 0.9); g.quadraticCurveTo(h * 0.35, -h * 0.4, 0, -h * 0.25); g.quadraticCurveTo(-h * 0.35, -h * 0.4, 0, -h * 0.9); g.fill(); g.stroke(); break;
      case 'souffleuse': rr(g, -h * 0.35, -h * 0.3, h * 0.7, h * 1.0, 4); g.fill(); g.stroke(); g.fillRect(-h * 0.12, -h * 0.75, h * 0.24, h * 0.45); g.strokeRect(-h * 0.12, -h * 0.75, h * 0.24, h * 0.45); g.fillStyle = '#FF8A3D'; g.beginPath(); g.moveTo(h * 0.55, h * 0.8); g.quadraticCurveTo(h * 0.95, h * 0.3, h * 0.6, -h * 0.1); g.quadraticCurveTo(h * 0.5, h * 0.3, h * 0.55, h * 0.8); g.fill(); break;
      case 'massicot': g.fillRect(-h * 0.8, h * 0.2, h * 1.6, h * 0.45); g.strokeRect(-h * 0.8, h * 0.2, h * 1.6, h * 0.45); g.fillStyle = '#D8E0EA'; g.beginPath(); g.moveTo(-h * 0.7, -h * 0.75); g.lineTo(h * 0.7, -h * 0.2); g.lineTo(h * 0.7, 0); g.lineTo(-h * 0.7, -h * 0.45); g.closePath(); g.fill(); g.stroke(); break;
      case 'graveuse': g.fillStyle = '#1F2D3A'; rr(g, -h * 0.55, -h * 0.55, h * 1.1, h * 1.1, 3); g.fill(); g.stroke(); g.strokeStyle = '#FFF8EC'; g.beginPath(); for (var j = -1; j <= 1; j++) { g.moveTo(-h * 0.85, j * h * 0.35); g.lineTo(-h * 0.55, j * h * 0.35); g.moveTo(h * 0.85, j * h * 0.35); g.lineTo(h * 0.55, j * h * 0.35); g.moveTo(j * h * 0.35, -h * 0.85); g.lineTo(j * h * 0.35, -h * 0.55); g.moveTo(j * h * 0.35, h * 0.85); g.lineTo(j * h * 0.35, h * 0.55); } g.stroke(); g.fillStyle = '#2EE6A6'; circ(g, 0, 0, h * 0.2); g.fill(); break;
      case 'melangeur': g.beginPath(); g.moveTo(-h * 0.2, -h * 0.8); g.lineTo(-h * 0.2, -h * 0.2); g.lineTo(-h * 0.7, h * 0.7); g.lineTo(h * 0.7, h * 0.7); g.lineTo(h * 0.2, -h * 0.2); g.lineTo(h * 0.2, -h * 0.8); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#C77DFF'; g.beginPath(); g.moveTo(-h * 0.45, h * 0.25); g.lineTo(h * 0.45, h * 0.25); g.lineTo(h * 0.65, h * 0.65); g.lineTo(-h * 0.65, h * 0.65); g.closePath(); g.fill(); break;
      case 'assembleuse': g.beginPath(); for (var k = 0; k < 16; k++) { var a = k * Math.PI / 8, r = k % 2 ? h * 0.62 : h * 0.85; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); g.fillStyle = MCOL.assembleuse; circ(g, 0, 0, h * 0.28); g.fill(); g.stroke(); break;
      case 'minage': g.fillStyle = '#FFD23F'; circ(g, -h * 0.15, h * 0.15, h * 0.6); g.fill(); g.stroke(); g.fillStyle = OUT; g.font = '900 ' + (s * 0.5) + 'px Rubik,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('¢', -h * 0.15, h * 0.2); g.strokeStyle = '#FFF8EC'; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(h * 0.2, -h * 0.2); g.lineTo(h * 0.85, -h * 0.85); g.stroke(); g.beginPath(); g.arc(h * 0.75, -h * 0.75, h * 0.35, 0.6, 2.6); g.stroke(); break;
      case 'emballeuse': g.fillStyle = '#E0B583'; rr(g, -h * 0.75, -h * 0.6, h * 1.5, h * 1.2, 3); g.fill(); g.stroke(); g.fillStyle = '#FFF8EC'; g.fillRect(-h * 0.15, -h * 0.6, h * 0.3, h * 1.2); g.strokeRect(-h * 0.15, -h * 0.6, h * 0.3, h * 1.2); break;
      case 'chevalet': g.beginPath(); g.moveTo(-h * 0.6, h * 0.9); g.lineTo(0, -h * 0.9); g.lineTo(h * 0.6, h * 0.9); g.stroke(); g.fillStyle = '#FFB86B'; g.fillRect(-h * 0.55, -h * 0.55, h * 1.1, h * 0.8); g.strokeRect(-h * 0.55, -h * 0.55, h * 1.1, h * 0.8); g.fillStyle = '#FF5FD2'; circ(g, -h * 0.15, -h * 0.15, h * 0.18); g.fill(); break;
      case 'encadreuse': g.fillStyle = '#B07A45'; g.fillRect(-h * 0.8, -h * 0.65, h * 1.6, h * 1.3); g.strokeRect(-h * 0.8, -h * 0.65, h * 1.6, h * 1.3); g.fillStyle = '#FFF8EC'; g.fillRect(-h * 0.5, -h * 0.38, h, h * 0.76); g.strokeRect(-h * 0.5, -h * 0.38, h, h * 0.76); g.fillStyle = '#FF2D55'; circ(g, h * 0.5, h * 0.45, h * 0.22); g.fill(); g.stroke(); break;
      case 'ecrin': g.beginPath(); g.moveTo(-h * 0.85, -h * 0.1); g.lineTo(-h * 0.45, -h * 0.7); g.lineTo(h * 0.45, -h * 0.7); g.lineTo(h * 0.85, -h * 0.1); g.lineTo(0, h * 0.85); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-h * 0.85, -h * 0.1); g.lineTo(h * 0.85, -h * 0.1); g.moveTo(-h * 0.2, -h * 0.7); g.lineTo(0, h * 0.85); g.lineTo(h * 0.2, -h * 0.7); g.stroke(); break;
      default:
        if (U().MACHINES[t] && U().MACHINES[t].belt) { g.strokeStyle = OUT; g.lineWidth = s * 0.14; g.beginPath(); for (var c = -1; c <= 1; c++) { g.moveTo(c * h * 0.5 - h * 0.25, -h * 0.5); g.lineTo(c * h * 0.5 + h * 0.15, 0); g.lineTo(c * h * 0.5 - h * 0.25, h * 0.5); } g.stroke(); }
    }
  }
  /* Bouton d'outil : fond arrondi coloré + glyphe. */
  function drawIcon(g, t, x, y, s) {
    g.save(); g.translate(x, y);
    var col = MCOL[t] || '#888';
    g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, -s / 2 + 1, -s / 2 + 3, s, s, s * 0.22); g.fill();
    g.fillStyle = col; g.strokeStyle = OUT; g.lineWidth = Math.max(2, s * 0.06);
    rr(g, -s / 2, -s / 2, s, s, s * 0.22); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.22)'; rr(g, -s / 2 + 3, -s / 2 + 3, s - 6, s * 0.35, s * 0.15); g.fill();
    glyph(g, t, s * 0.66);
    g.restore();
  }

  /* ---------- grille ---------- */
  function layout(view, g, W, H) {
    var cell = Math.floor(Math.min((W - 16) / g.w, (H - 16) / g.h));
    cell = Math.max(14, Math.min(92, cell)) * (view.zoom || 1);
    var gw = cell * g.w, gh = cell * g.h;
    var ox = Math.round((W - gw) / 2 + (view.px || 0)), oy = Math.round((H - gh) / 2 + (view.py || 0));
    view.cell = cell; view.ox = ox; view.oy = oy;
    return view;
  }
  function draw(cv, st, pid, view, t) {
    var g2 = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var p = st.props[pid]; if (!p || !p.grid) return;
    var g = p.grid;
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    // fond
    var bg = g2.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1C1430'); bg.addColorStop(1, '#0F0A1C');
    g2.fillStyle = bg; g2.fillRect(0, 0, W, H);
    layout(view, g, W, H);
    var c = view.cell, ox = view.ox, oy = view.oy, gw = c * g.w, gh = c * g.h;
    // bande de sécurité
    g2.save(); rr(g2, ox - 9, oy - 9, gw + 18, gh + 18, 10); g2.clip();
    g2.fillStyle = '#FFD23F'; g2.fillRect(ox - 9, oy - 9, gw + 18, gh + 18);
    g2.strokeStyle = '#160F24'; g2.lineWidth = 7; g2.beginPath();
    for (var s = -gh - 40; s < gw + 40; s += 22) { g2.moveTo(ox + s, oy - 12); g2.lineTo(ox + s + gh + 24, oy + gh + 12); }
    g2.stroke(); g2.restore();
    g2.fillStyle = '#2C2639'; g2.fillRect(ox, oy, gw, gh);
    g2.strokeStyle = 'rgba(255,255,255,.06)'; g2.lineWidth = 1; g2.beginPath();
    for (var x = 0; x <= g.w; x++) { g2.moveTo(ox + x * c + 0.5, oy); g2.lineTo(ox + x * c + 0.5, oy + gh); }
    for (var y = 0; y <= g.h; y++) { g2.moveTo(ox, oy + y * c + 0.5); g2.lineTo(ox + gw, oy + y * c + 0.5); }
    g2.stroke();
    // indices du tutoriel
    if (g.hints) g.hints.forEach(function (h) {
      if (g.cells[h.y * g.w + h.x]) return;
      var a = 0.45 + 0.35 * Math.sin(t * 5);
      g2.save(); g2.globalAlpha = a; drawIcon(g2, h.t, ox + (h.x + 0.5) * c, oy + (h.y + 0.5) * c, c * 0.8); arrow(g2, ox + (h.x + 0.5) * c, oy + (h.y + 0.5) * c, h.r, c, '#FFFFFF'); g2.restore();
      g2.strokeStyle = '#5EF0FF'; g2.lineWidth = 3; g2.setLineDash([6, 5]); g2.lineDashOffset = -t * 20; g2.strokeRect(ox + h.x * c + 2, oy + h.y * c + 2, c - 4, c - 4); g2.setLineDash([]);
    });
    var D = U().DIRS, M = U().MACHINES;
    // convoyeurs d'abord
    for (var i = 0; i < g.cells.length; i++) {
      var cl = g.cells[i]; if (!cl || !M[cl.t].belt) continue;
      belt(g2, cl, ox + (i % g.w) * c, oy + ((i / g.w) | 0) * c, c, t);
    }
    // machines
    for (var j = 0; j < g.cells.length; j++) {
      var m = g.cells[j]; if (!m || M[m.t].belt) continue;
      machine(g2, g, m, ox + (j % g.w) * c, oy + ((j / g.w) | 0) * c, c, t);
    }
    // objets sur convoyeurs
    for (var k = 0; k < g.cells.length; k++) {
      var b = g.cells[k]; if (!b || !b.items || !b.items.length) continue;
      var bx = ox + (k % g.w + 0.5) * c, by = oy + (((k / g.w) | 0) + 0.5) * c, d = D[b.r];
      for (var n = 0; n < b.items.length; n++) { var it = b.items[n], o = (it.p - 0.5) * c; drawItem(g2, it.k, bx + d[0] * o, by + d[1] * o, c * 0.44); }
    }
    // fantôme / sélection
    var hv = view.hover;
    if (hv && hv.x >= 0 && hv.y >= 0 && hv.x < g.w && hv.y < g.h && view.tool) {
      var hx = ox + hv.x * c, hy = oy + hv.y * c, occ = g.cells[hv.y * g.w + hv.x];
      if (view.tool === 'delete') { g2.fillStyle = occ ? 'rgba(255,45,85,.35)' : 'rgba(255,255,255,.08)'; g2.fillRect(hx, hy, c, c); g2.strokeStyle = '#FF2D55'; g2.lineWidth = 3; g2.strokeRect(hx + 1.5, hy + 1.5, c - 3, c - 3); }
      else {
        g2.save(); g2.globalAlpha = 0.6; drawIcon(g2, view.tool, hx + c / 2, hy + c / 2, c * 0.82); g2.restore();
        arrow(g2, hx + c / 2, hy + c / 2, view.rot, c, '#FFFFFF');
        g2.strokeStyle = occ ? '#FF2D55' : '#3DFFA2'; g2.lineWidth = 3; g2.strokeRect(hx + 1.5, hy + 1.5, c - 3, c - 3);
      }
    }
    if (view.sel) {
      var sx = ox + view.sel.x * c, sy = oy + view.sel.y * c;
      g2.strokeStyle = '#FFFFFF'; g2.lineWidth = 3; g2.setLineDash([8, 6]); g2.lineDashOffset = -t * 24; g2.strokeRect(sx - 2, sy - 2, c + 4, c + 4); g2.setLineDash([]);
    }
  }
  function arrow(g2, x, y, r, c, col) {
    var d = U().DIRS[r]; g2.save(); g2.translate(x + d[0] * c * 0.36, y + d[1] * c * 0.36); g2.rotate(r * Math.PI / 2);
    g2.fillStyle = col; g2.strokeStyle = OUT; g2.lineWidth = 2; g2.beginPath(); g2.moveTo(c * 0.13, 0); g2.lineTo(-c * 0.08, -c * 0.12); g2.lineTo(-c * 0.08, c * 0.12); g2.closePath(); g2.fill(); g2.stroke(); g2.restore();
  }
  function belt(g2, cl, x, y, c, t) {
    var M = U().MACHINES[cl.t], col = MCOL[cl.t];
    g2.save(); g2.translate(x + c / 2, y + c / 2); g2.rotate(cl.r * Math.PI / 2);
    g2.fillStyle = '#1B1724'; g2.fillRect(-c / 2, -c * 0.36, c, c * 0.72);
    g2.fillStyle = '#4A4458'; g2.fillRect(-c / 2, -c * 0.42, c, c * 0.08); g2.fillRect(-c / 2, c * 0.34, c, c * 0.08);
    g2.beginPath(); g2.rect(-c / 2, -c * 0.34, c, c * 0.68); g2.clip();
    g2.strokeStyle = col; g2.globalAlpha = 0.55; g2.lineWidth = Math.max(2, c * 0.07); g2.lineCap = 'round';
    var off = (t * M.belt * c) % (c / 2);
    g2.beginPath();
    for (var k = -1; k < 3; k++) { var cx = -c / 2 + k * c / 2 + off; g2.moveTo(cx - c * 0.08, -c * 0.18); g2.lineTo(cx + c * 0.08, 0); g2.lineTo(cx - c * 0.08, c * 0.18); }
    g2.stroke();
    g2.restore();
  }
  function machine(g2, g, m, x, y, c, t) {
    var work = m.work, bounce = work ? Math.sin(t * 14 + x) * c * 0.025 : 0, pad = c * 0.07;
    g2.save();
    g2.translate(0, bounce);
    drawIcon(g2, m.t, x + c / 2, y + c / 2, c - pad * 2);
    g2.restore();
    var M = U().MACHINES[m.t];
    if (!M.gen) arrow(g2, x + c / 2, y + c / 2, m.r, c, '#FFFFFF');
    // niveaux
    for (var l = 0; l < m.lv; l++) { g2.fillStyle = '#FFD23F'; g2.strokeStyle = OUT; g2.lineWidth = 1.5; circ(g2, x + pad + 5 + l * 7, y + pad + 5, 3); g2.fill(); g2.stroke(); }
    // progression
    if ((M.rec || m.t === 'quai') && m.pr > 0) {
      g2.fillStyle = 'rgba(0,0,0,.5)'; g2.fillRect(x + pad + 3, y + c - pad - 8, c - pad * 2 - 6, 5);
      g2.fillStyle = '#3DFFA2'; g2.fillRect(x + pad + 3, y + c - pad - 8, (c - pad * 2 - 6) * Math.min(1, m.pr), 5);
    }
    // produit de la recette / matière du quai
    var outK = m.t === 'quai' ? m.rc : (m.rc && U().RECIPES[m.rc] ? U().RECIPES[m.rc].out : null);
    if (outK && c >= 30) { g2.fillStyle = 'rgba(22,15,36,.85)'; circ(g2, x + c - pad - 7, y + pad + 7, c * 0.16); g2.fill(); drawItem(g2, outK, x + c - pad - 7, y + pad + 7, c * 0.2); }
    if (m.t === 'stock' && c >= 26) {
      var n = U().total(m.inb); g2.fillStyle = '#FFF8EC'; g2.font = '800 ' + Math.round(c * 0.22) + 'px Rubik,sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineWidth = 3; g2.strokeStyle = OUT; g2.strokeText(n, x + c / 2, y + c * 0.78); g2.fillText(n, x + c / 2, y + c * 0.78);
    }
    // alertes
    var warn = null;
    if (m.t === 'quai' && m.starved) warn = ['€', '#FF2D55'];
    else if ((M.pw || M.rec) && g.pw && g.pw.ratio <= 0) warn = ['⚡', '#FF2D55'];
    else if (M.rec && U().total(m.outb) >= 4) warn = ['!', '#FF8A3D'];
    else if (M.gen && g.nofuel && !M.solar) warn = ['⛽', '#FF2D55'];
    if (warn && Math.floor(t * 3) % 2 === 0) {
      g2.fillStyle = warn[1]; g2.strokeStyle = OUT; g2.lineWidth = 2; circ(g2, x + c - pad - 6, y + c - pad - 8, Math.max(7, c * 0.15)); g2.fill(); g2.stroke();
      g2.fillStyle = '#fff'; g2.font = '900 ' + Math.max(9, Math.round(c * 0.17)) + 'px Rubik,sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(warn[0], x + c - pad - 6, y + c - pad - 7);
    }
    if (work && (M.rec || M.gen) && Math.random() < 0.08) { /* petites bouffées gérées par l'UI si besoin */ }
  }
  function cellAt(view, sx, sy) {
    if (!view.cell) return null;
    return { x: Math.floor((sx - view.ox) / view.cell), y: Math.floor((sy - view.oy) / view.cell) };
  }

  return { MCOL: MCOL, drawItem: drawItem, drawIcon: drawIcon, draw: draw, cellAt: cellAt };
})();
