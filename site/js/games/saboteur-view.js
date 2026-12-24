/* Saboteur Express — affichage : décor défilant (Canvas 2D), établi tactile (SVG), gares, votes et film final.
 * Le téléphone n'envoie que des gestes ; l'hôte décide. Tous les rôles voient les mêmes boutons, aux mêmes endroits. */
(function (global) {
  'use strict';
  var INK = '#1E1A3A', D, K, V = null;
  var SIG = [ // signes : forme + couleur (jamais la couleur seule)
    ['#E2574C', '<path d="M0 -13 L4 -4 L13 -4 L6 2 L9 12 L0 6 L-9 12 L-6 2 L-13 -4 L-4 -4 Z"/>'],
    ['#4C7FD9', '<path d="M4 -13 A13 13 0 1 0 12 6 A11 11 0 1 1 4 -13 Z"/>'],
    ['#2F9E6E', '<path d="M0 -13 C10 -8 11 4 0 13 C-11 4 -10 -8 0 -13 Z M0 -8 V9"/>'],
    ['#E0A021', '<path d="M-10 6 C-7 4 -8 -10 0 -12 C8 -10 7 4 10 6 Z M-3 9 A3 3 0 0 0 3 9"/>'],
    ['#8A55C7', '<path d="M0 -13 L12 0 L0 13 L-12 0 Z"/>'],
    ['#D8662B', '<circle cx="-6" cy="-5" r="6"/><path d="M-2 -1 L10 11 M6 7 L10 3"/>']
  ];
  var TICO = {
    vanne: '<circle cx="24" cy="21" r="12"/><path d="M24 9 V33 M12 21 H36 M24 33 V42 M14 42 H34" fill="none"/>',
    etiquettes: '<path d="M7 13 H27 L41 25 L27 37 H7 Z"/><circle cx="29" cy="25" r="3" fill="#FFF7E2"/>',
    frein: '<path d="M8 40 H40 V32 H8 Z"/><path d="M22 32 L32 10" fill="none" stroke-width="5"/><circle cx="33" cy="9" r="5"/>',
    carnet: '<path d="M10 7 H36 V41 H10 Z"/><path d="M16 7 V41 M21 16 H31 M21 23 H31 M21 30 H27" fill="none"/>',
    mano: '<circle cx="24" cy="24" r="16"/><path d="M24 24 L33 15 M13 30 H16 M32 30 H35 M24 12 V15" fill="none"/>',
    fusible: '<path d="M15 14 H33 V34 H15 Z"/><path d="M19 14 V6 M29 14 V6 M24 34 V42 M19 24 L23 20 L25 27 L29 22" fill="none"/>'
  };
  var ESSIEU = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#E8B24A" stroke="#1E1A3A" stroke-width="2.5"/><path d="M12 4 V20 M4 12 H20 M6.500 6.500 L17.500 17.500 M17.500 6.500 L6.500 17.500" stroke="#1E1A3A" stroke-width="1.600"/><circle cx="12" cy="12" r="3" fill="#7A1F2B" stroke="#1E1A3A" stroke-width="2"/></svg>';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sig(i, x, y, k) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + (k || 1) + ')" fill="' + SIG[i][0] + '" stroke="' + INK + '" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round">' + SIG[i][1] + '</g>'; }
  function $(q, r) { return (r || V.el).querySelector(q); }
  function name(p) { if (p === '_F') return 'Ferraille'; var o = V.ctx.player(p); return o ? o.name : '?'; }
  var FER = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M20 98 V78 Q50 62 80 78 V98 Z" fill="#7A1F2B" stroke="#1E1A3A" stroke-width="5"/><rect x="24" y="30" width="52" height="46" rx="10" fill="#C9A26A" stroke="#1E1A3A" stroke-width="5"/><path d="M18 32 H82 L74 14 H26 Z" fill="#1F4D45" stroke="#1E1A3A" stroke-width="5" stroke-linejoin="round"/><path d="M22 26 H78" stroke="#E8B24A" stroke-width="5"/><circle cx="39" cy="48" r="8" fill="#FFF3C4" stroke="#1E1A3A" stroke-width="4"/><circle cx="61" cy="48" r="8" fill="#FFF3C4" stroke="#1E1A3A" stroke-width="4"/><circle cx="41" cy="48" r="3" fill="#1E1A3A"/><circle cx="59" cy="48" r="3" fill="#1E1A3A"/><path d="M36 65 H64 M43 61 V69 M50 61 V69 M57 61 V69" stroke="#1E1A3A" stroke-width="3.500"/></svg>';
  function av(p, z) { return p === '_F' ? '<span class="av" style="--pc:#C9A26A;width:' + z + 'px;height:' + z + 'px">' + FER.replace('<svg', '<svg width="' + z + '" height="' + z + '"') + '</span>' : V.ctx.avatar(p, z); }
  function img(p) {
    var key = p, o = p === '_F' ? null : V.ctx.player(p); if (o) key = o.skin + o.color; if (V.im[key]) return V.im[key];
    var svg = p === '_F' ? FER : V.ctx.skinSVG(o ? o.skin : 'robot', o ? o.color : '#999', 96), im = new Image();
    if (svg.indexOf('xmlns=') < 0) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    svg = svg.replace(/<([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/]+="[^"]*")+)\s*(\/?)>/g, function (all, tag, attrs, sl) { var seen = {}, out = ''; attrs.replace(/\s+([^\s=>\/]+)="([^"]*)"/g, function (a, k, v) { if (!seen[k]) { seen[k] = 1; out += ' ' + k + '="' + v + '"'; } return ''; }); return '<' + tag + out + sl + '>'; });
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); return (V.im[key] = im);
  }
  function nb(h) { return h.replace(/ ([?!:;%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); }
  function html(el, h) { h = nb(h); if (el && el._h !== h) { el._h = h; el.innerHTML = h; return true; } return false; }

  /* ================================ montage ================================ */
  function mount(el, ctx) {
    D = global.SaboteurData; K = global.SaboteurCore;
    V = { el: el, ctx: ctx, im: {}, s: null, evn: -1, tk: null, off: 0, spd: 0, shake: 0, puffs: [], sparks: [], ph: '', sheet: null, sel: [], tiles: false, tunnel: 0, stop: false, last: performance.now(), arr: 0, conf: [], hide: null };
    el.innerHTML = '<div class="sx"><div class="sx-top"><canvas class="sx-cv"></canvas><div class="sx-hud"><div class="sx-ess" aria-label="Essieux"></div><div class="sx-line"></div><div class="sx-time"></div></div><div class="sx-toast" aria-live="polite"></div><div class="sx-dials">' +
      D.WAGONS.map(function (w, i) { return '<button class="sx-dial" data-w="' + i + '" style="--wc:' + w.c + '"><svg viewBox="0 0 100 60"><path d="M12 54 A38 38 0 0 1 88 54" fill="none" stroke="#1E1A3A" stroke-width="17"/><path d="M12 54 A38 38 0 0 1 24 26" fill="none" stroke="#E2453C" stroke-width="12"/><path d="M24 26 A38 38 0 0 1 50 16" fill="none" stroke="#F0B63A" stroke-width="12"/><path d="M50 16 A38 38 0 0 1 88 54" fill="none" stroke="#5FBF7A" stroke-width="12"/><g class="nd"><path d="M50 22 L54 54 H46 Z" fill="#1E1A3A"/></g><circle cx="50" cy="54" r="6" fill="#E8B24A" stroke="#1E1A3A" stroke-width="3"/></svg><b>' + w.g + '</b><i class="leak">Fuite !</i></button>'; }).join('') +
      '</div></div><div class="sx-bench"><div class="sx-task"></div><div class="sx-event"></div><div class="sx-foot"><button class="sx-tool"></button><button class="sx-ticket">Mon billet<small>maintenir</small></button></div></div><div class="sx-over hidden"></div><div class="sx-sheet hidden"></div><div class="sx-card hidden"></div></div>';
    V.cv = $('.sx-cv'); V.g = V.cv.getContext('2d');
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', stopE);
    V.loop = function (n) { if (!V) return; V.raf = requestAnimationFrame(V.loop); frame(n); }; V.raf = requestAnimationFrame(V.loop);
  }
  function stopE(e) { e.preventDefault(); }
  function unmount() {
    if (!V) return; cancelAnimationFrame(V.raf); clearTimeout(V.hide); var el = V.el;
    el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('contextmenu', stopE);
    el.innerHTML = ''; V = null;
  }
  function toast(t, cls) { var x = $('.sx-toast'); x.className = 'sx-toast on ' + (cls || ''); x.textContent = nb(t); clearTimeout(V.hide); V.hide = setTimeout(function () { if (V) x.className = 'sx-toast'; }, 2300); }

  /* ================================ rendu d'un snapshot ================================ */
  function render(s, ctx) {
    if (!V) return; var old = V.s; V.s = s; V.ctx = ctx; var root = $('.sx');
    root.className = 'sx ph-' + s.ph + ' line-' + s.line + (s.me.lock ? ' locked' : '') + (s.ph === 'route' && !s.g ? ' dark' : '');
    if (V.ph !== s.ph + s.seg) { phase(s, V.ph); V.ph = s.ph + s.seg; }
    html($('.sx-ess'), Array.apply(null, Array(s.essMax)).map(function (_, i) { return '<i class="' + (i < s.ess ? '' : 'ko') + '">' + ESSIEU + '</i>'; }).join(''));
    var L = D.LINES[s.line], dots = ''; for (var i = 0; i <= s.N; i++) dots += '<i class="' + (i <= s.seg ? 'on' : '') + (i === s.N ? ' end' : '') + '" style="left:' + (i / s.N * 100) + '%"></i>';
    html($('.sx-line'), '<u></u>' + dots + '<b></b>'); $('.sx-line b').style.left = Math.min(1, (s.seg + (s.ph === 'route' ? s.k : 0)) / s.N) * 100 + '%';
    $('.sx-time').textContent = s.ph === 'film' || s.ph === 'fin' ? '' : s.left; $('.sx-time').classList.toggle('hot', s.left <= 8 && s.ph !== 'route');
    dials(s);
    if (s.ph === 'route') { events(s); task(s); foot(s); evt(s); }
    else if (s.ph === 'role') roleUI(s); else if (s.ph === 'gare') gareUI(s); else if (s.ph === 'vote') voteUI(s); else if (s.ph === 'verdict') verdictUI(s); else filmUI(s);
    if (old && old.ess > s.ess && s.ph === 'route') { V.shake = 1; ctx.vibrate([80, 40, 120]); }
  }
  function phase(s) {
    var o = $('.sx-over'); V.sheet = null; V.sel = []; closeSheet(); $('.sx-card').classList.add('hidden');
    o.classList.toggle('hidden', s.ph === 'route'); o._h = ''; o.innerHTML = ''; o.className = 'sx-over o-' + s.ph + (s.ph === 'route' ? ' hidden' : ''); o.scrollTop = 0;
    if (s.ph === 'route') { V.tk = null; V.evn = s.ev.length ? s.ev[s.ev.length - 1][0] : 0; V.ctx.tone(740, 0.35, 'triangle'); V.ctx.tone(932, 0.5, 'triangle'); toast(s.seg ? 'En voiture ! Tronçon ' + (s.seg + 1) + ' sur ' + s.N : 'En voiture !'); }
    if (s.ph === 'gare') V.ctx.sfx('ding'); if (s.ph === 'vote') V.ctx.sfx('alert'); if (s.ph === 'film') V.film = -1;
  }
  function dials(s) {
    var my = 0; s.crew.forEach(function (c) { if (c[0] === V.ctx.me) my = c[1]; });
    V.el.querySelectorAll('.sx-dial').forEach(function (d, i) {
      var v = s.g ? s.g[i] : null; d.classList.toggle('me', i === my && s.ph === 'route'); d.classList.toggle('low', v !== null && v < 25); d.classList.toggle('dk', v === null);
      d.querySelector('.nd').style.transform = 'rotate(' + (v === null ? 0 : (v - 50) * 1.72) + 'deg)';
      d.classList.toggle('lk', !!(s.me.lens && s.me.lens.f.indexOf(i) >= 0)); d.setAttribute('aria-label', D.WAGONS[i].n + (v === null ? '' : ' : ' + v + ' %'));
    });
  }
  function events(s) {
    s.ev.forEach(function (e) {
      if (e[0] <= V.evn) return; V.evn = e[0]; var c = V.ctx;
      if (e[1] === 'liv') { if (e[2] !== c.me) c.tone(660, 0.05); V.puffs.push({ w: e[3], a: 0, plus: 1, c: e[2] === c.me }); }
      else if (e[1] === 'def') { toast('Crac ! Une pièce lâche ' + D.WAGONS[e[2]].a, 'bad'); c.sfx('bad'); V.shake = Math.max(V.shake, 0.4); spark(e[2]); }
      else if (e[1] === 'fuite') { toast('Pschhh… ça fuit ' + D.WAGONS[e[2]].a, 'bad'); c.tone(300, 0.7, 'sawtooth'); }
      else if (e[1] === 'av') { toast('Avarie ' + D.WAGONS[e[2]].a + ' : un essieu cassé !', 'bad big'); c.sfx('error'); c.tone(90, 0.8, 'sawtooth'); spark(e[2]); spark(e[2]); }
      else if (e[1] === 'noir') { toast('Les plombs ont sauté !', 'bad'); c.tone(140, 0.4, 'square'); }
      else if (e[1] === 'lum') { toast('Lumière ! Tout remonte un peu', 'good'); c.sfx('ding'); }
      else if (e[1] === 'evt') { var x = D.EVTS[e[2]]; toast(e[2] === 'betes' ? D.LINES[s.line].bete : x.n + ' : ' + x.d.toLowerCase(), 'evt'); c.sfx('alert'); }
      else if (e[1] === 'ouf') { toast('Voie libre, bien joué !', 'good'); c.sfx('win'); }
      else if (e[1] === 'aie') { toast('Trop tard… la voie est abîmée', 'bad'); c.sfx('bad'); V.shake = 0.5; }
    });
  }
  function evt(s) {
    var e = s.evt, el = $('.sx-event');
    if (!e) { html(el, ''); el.className = 'sx-event'; return; }
    el.className = 'sx-event on' + (e.k === 'betes' ? ' cow' : '');
    if (e.k === 'betes') { if (!$('.sx-moo')) html(el, '<button class="sx-moo" data-moo="1"><b>Sifflez tous !</b><span><i></i></span></button>'); var b = $('.sx-moo i'); if (b) b.style.width = Math.min(100, e.n / e.need * 100) + '%'; }
    else html(el, '<p><b>' + D.EVTS[e.k].n + '</b> ' + D.EVTS[e.k].d + ' · ' + e.left + ' s</p>');
  }
  function foot(s) {
    var m = s.me, dots = ''; for (var i = 0; i < 3; i++) dots += '<i class="' + (i < m.tok ? 'on' : '') + '"></i>';
    html($('.sx-tool'), 'Boîte à outils<span>' + dots + '</span>'); $('.sx-tool').classList.toggle('off', !m.tok || m.lock);
    if (V.tiles) tilesUI(s);
  }
  // mêmes cases, mêmes noms, mêmes couleurs pour tous : seule la petite phrase dépend du rôle
  function tilesUI(s) {
    var m = s.me, el = $('.sx-sheet'); el.classList.remove('hidden'); el.className = 'sx-sheet tools';
    html(el, '<div class="sx-sh"><h3>Boîte à outils</h3><p>' + (m.lock ? 'Confisquée jusqu’à la prochaine gare' : m.cd ? 'On range… ' + m.cd + ' s' : m.tok ? 'Encore ' + m.tok + ' jeton' + (m.tok > 1 ? 's' : '') + ' · un nouveau à chaque gare' : 'Plus de jeton : attends la prochaine gare') + '</p><div class="sx-tiles">' +
      K.TOOLS.map(function (k) { return '<button data-tool="' + k + '"' + (m.tok && !m.cd && !m.lock ? '' : ' disabled') + '><svg viewBox="0 0 48 48" fill="#E8B24A" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' + TICO[k] + '</svg><b>' + D.TOOLS[k].n + '</b><small>' + D.TOOLS[k][m.r && !V.ctx.spectating ? 'mal' : 'bon'] + '</small></button>'; }).join('') + '</div><button class="sx-close" data-close="1">Fermer</button></div>');
  }
  function closeSheet() { V.tiles = false; V.pick = null; var e = $('.sx-sheet'); e.className = 'sx-sheet hidden'; e._h = ''; e.innerHTML = ''; }

  /* ---------- le billet secret ---------- */
  function ticket(s) {
    var r = s.me.r, hid = V.ctx.spectating, pal = s.me.pal || [];
    return '<div class="sx-tk"><div class="stub">Billet<br>secret</div><div class="body"><small>Tu voyages comme</small><b>' + (hid ? 'Billet caché' : r ? 'Saboteur' : 'Équipe du train') + '</b><p>' +
      (hid ? 'Son rôle reste secret jusqu’au film.' : r ? 'Fais dérailler le train sans te faire prendre.' + (pal.length ? ' Complice : ' + pal.map(function (p) { return esc(name(p)); }).join(', ') + '.' : '') : 'Garde les trois jauges hautes et trouve qui sabote.') + '</p></div></div>';
  }
  function roleUI(s) {
    var o = $('.sx-over'), L = D.LINES[s.line];
    if (!o._h) html(o, '<div class="sx-poster"><p class="sx-kick">' + esc(L.d) + '</p><h2>' + esc(L.n) + '</h2><p class="lead">' + (s.duo ? 'Vous êtes deux, avec Ferraille, le contrôleur robot. <b>L’un des trois sabote le train.</b> Peut-être Ferraille. Peut-être pas.' : (s.nsab > 1 ? '<b>' + s.nsab + ' saboteurs</b> sont' : '<b>Un saboteur</b> est') + ' à bord. Gardez les jauges hautes, et ouvrez l’œil.') + '</p>' +
      '<div class="sx-flip" data-peek="1"><div class="in"><div class="verso"><span>Ton rôle secret</span><b>Maintiens le doigt ici</b><small>et cache ton écran</small></div>' + ticket(s) + '</div></div><button class="sx-go" data-ok="role" disabled>Regarde d’abord ton billet</button><div class="sx-rdy"></div></div>');
    var mine = s.rdy.indexOf(V.ctx.me) >= 0, b = $('.sx-go'); b.disabled = !V.peeked && !mine; b.textContent = mine ? 'On attend les autres…' : V.peeked ? 'J’ai lu, en route !' : 'Regarde d’abord ton billet'; b.classList.toggle('done', mine);
    html($('.sx-rdy'), s.rdy.map(function (p) { return av(p, 30); }).join(''));
  }

  /* ---------- gare : journal, enquête, discussion ---------- */
  function names(l) { var a = l.map(function (p) { return '<span class="nm">' + av(p, 22) + esc(name(p)) + '</span>'; }); return a.length > 1 ? a.slice(0, -1).join(', ') + ' ou ' + a[a.length - 1] : a[0] || ''; }
  function jline(l) {
    if (l.k === 'outils') return l.l.length ? '<li><b>Outils sortis</b> ' + l.l.map(function (x) { return '<span class="tl"><svg viewBox="0 0 48 48" fill="#E8B24A" stroke="' + INK + '" stroke-width="3.500" stroke-linejoin="round">' + TICO[x[0]] + '</svg>' + D.TOOLS[x[0]].n + (x[1] > 1 ? ' ×' + x[1] : '') + '</span>'; }).join(' ') + '</li>' : '<li><b>Outils</b> Personne n’a ouvert la boîte.</li>';
    if (l.k === 'def') return '<li class="hot"><b>Pièce défectueuse ' + D.WAGONS[l.w].a + '</b> Livrée par ' + names(l.who) + '.</li>';
    if (l.k === 'loupe') return '<li class="lo"><b>Vu à la loupe</b> ' + names([l.p]) + ' : ' + (l.d ? l.d + ' livraison' + (l.d > 1 ? 's' : '') + ' avec défaut.' : 'que du travail propre.') + '</li>';
    if (l.k === 'av') return '<li class="hot"><b>' + l.n + ' essieu' + (l.n > 1 ? 'x cassés' : ' cassé') + '</b> sur ce tronçon.</li>';
    if (l.k === 'liv') return '<li><b>Livraisons</b> ' + l.l.map(function (x) { return '<span class="nm">' + av(x[0], 22) + x[1] + '</span>'; }).join(' ') + '</li>';
    return '';
  }
  function board(s) { return '<h2 class="sx-flap">' + D.LINES[s.line].gares[Math.max(0, s.seg - 1 + (s.seg >= s.N ? 5 - s.N : 0))].split('').map(function (c) { return c === ' ' ? '<i class="sp"></i>' : '<i>' + esc(c) + '</i>'; }).join('') + '</h2>'; }
  function note(n) { return n.p ? '<li>' + names([n.p]) + ' : ' + n.l + ' livraison' + (n.l > 1 ? 's' : '') + ', <b>' + (n.d > 1 ? 'plusieurs défauts' : n.d ? 'un défaut' : 'aucun défaut') + '</b>, ' + (n.o ? 'outils sortis' : 'pas d’outil') + '.</li>' : '<li>' + D.WAGONS[n.w].n + ' : <b>' + n.d + ' panne' + (n.d > 1 ? 's' : '') + '</b>, y ont livré ' + (n.l.length ? names(n.l).replace(/ ou (?!.* ou )/, ' et ') : 'personne') + '.</li>'; }
  function claims(s, p) { var a = [], b = []; for (var k in (s.cl || {})) if (s.cl[k][0] === p) (s.cl[k][1] ? a : b).push(k); return '<em>' + a.map(function (k) { return '<span class="cl bad">' + av(k, 20) + '</span>'; }).join('') + b.map(function (k) { return '<span class="cl ok">' + av(k, 20) + '</span>'; }).join('') + '</em>'; }
  function gareUI(s) {
    var o = $('.sx-over'), me = V.ctx.me, mine = s.rdy.indexOf(me) >= 0, notes = s.me.notes.filter(function (n) { return n.s === s.seg; });
    if (!o._h) { o._h = 1; o.innerHTML = '<div class="sx-st"><div class="sx-sth"></div><div class="sx-two"><div class="sx-j"></div><div class="sx-inq"></div></div><div class="sx-bar"><button class="sx-go" data-ok="gare"></button></div></div>'; }
    html($('.sx-sth'), '<small>' + (s.vote === 2 ? 'Dernière gare avant le viaduc' : 'Arrêt en gare') + '</small>' + board(s) + '<p>' + (s.vote === 2 ? 'Parlez-vous ! Ensuite, vote final : ' + (s.nsab > 1 ? 'désignez les ' + s.nsab + ' saboteurs.' : 'qui est le saboteur ?') : s.vote ? 'Parlez-vous ! Ensuite, vote : qui finit au wagon de queue ?' : 'Lisez le journal à voix haute. Pas encore de vote.') + '</p>');
    html($('.sx-j'), '<h3>Journal du train</h3><ul>' + s.j.map(jline).join('') + '</ul>' + (notes.length && !V.ctx.spectating ? '<div class="mine"><h4>Vu par toi seul</h4><ul>' + notes.map(note).join('') + '</ul></div>' : ''));
    html($('.sx-inq'), '<h3>L’enquête <span>' + (s.me.insp ? s.me.insp + ' inspection' + (s.me.insp > 1 ? 's' : '') + ' en poche' : 'plus d’inspection') + '</span></h3><div class="sx-crew">' +
      s.crew.map(function (c) { return '<button data-who="' + c[0] + '"' + (c[0] === me ? ' disabled class="me"' : '') + '>' + av(c[0], 44) + '<b>' + esc(name(c[0])) + '</b>' + claims(s, c[0]) + '</button>'; }).join('') + '</div><div class="sx-wg">' +
      D.WAGONS.map(function (w, i) { return '<button data-iw="' + i + '"' + (s.me.insp ? '' : ' disabled') + ' style="--wc:' + w.c + '">Fouiller<b>' + w.n + '</b></button>'; }).join('') + '</div>');
    html($('.sx-go'), mine ? 'On attend les autres (' + s.rdy.length + '/' + s.crew.filter(function (c) { return c[0] !== '_F'; }).length + ')' : s.vote ? 'On a tout dit, au vote !' : 'Prêt à repartir'); $('.sx-go').classList.toggle('done', mine);
    if (V.pick) whoSheet(s, V.pick);
  }
  function whoSheet(s, p) {
    V.pick = p; var el = $('.sx-sheet'), cl = (s.cl || {})[V.ctx.me], done = s.me.notes.some(function (n) { return n.p === p && n.s === s.seg; }); el.className = 'sx-sheet who';
    html(el, '<div class="sx-sh">' + av(p, 64) + '<h3>' + esc(name(p)) + '</h3><button class="a1" data-insp="' + p + '"' + (s.me.insp && !done ? '' : ' disabled') + '>Inspecter en secret<small>' + (done ? 'Déjà fait à cette gare' : s.me.insp ? 'Tu seras seul à voir le résultat' : 'Tu n’as plus d’inspection') + '</small></button><div class="row"><button class="a2' + (cl && cl[0] === p && cl[1] ? ' on' : '') + '" data-say="1">Je me méfie</button><button class="a3' + (cl && cl[0] === p && !cl[1] ? ' on' : '') + '" data-say="0">J’ai confiance</button></div><p>Méfiance et confiance sont vues par tous.</p><button class="sx-close" data-close="1">Fermer</button></div>');
  }

  /* ---------- votes ---------- */
  function voteUI(s) {
    var o = $('.sx-over'), me = V.ctx.me, my = s.my;
    if (!o._h) { o._h = 1; o.innerHTML = '<div class="sx-st vote"><div class="sx-sth"></div><div class="sx-crew big"></div><div class="sx-j"></div><div class="sx-bar"><button class="sx-go" data-vote="1"></button></div></div>'; }
    html($('.sx-sth'), '<small>Vote secret</small><h2>' + (s.fin ? (s.nv > 1 ? 'Qui sont les ' + s.nv + ' saboteurs ?' : 'Qui est le saboteur ?') : 'Qui part au wagon de queue ?') + '</h2><p>' + (s.fin ? 'S’il reste à bord, il fera sauter le viaduc : ' + (s.nsab > 1 ? '1 essieu perdu par saboteur oublié.' : '2 essieux perdus.') : 'Au wagon de queue : plus d’outils et livraisons réduites, jusqu’à la prochaine gare.') + '</p>');
    html($('.sx-j'), '<h3>Rappel du journal</h3><ul>' + ((s.j || []).filter(function (l) { return l.k === 'def' || l.k === 'loupe' || l.k === 'outils'; }).map(jline).join('') || '<li>Rien à signaler.</li>') + '</ul>');
    var sel = my || V.sel;
    html($('.sx-crew'), s.crew.filter(function (c) { return c[0] !== me; }).map(function (c) { return '<button data-v="' + c[0] + '" class="' + (sel.indexOf(c[0]) >= 0 ? 'sel' : '') + '"' + (my ? ' disabled' : '') + '>' + av(c[0], 58) + '<b>' + esc(name(c[0])) + '</b>' + claims(s, c[0]) + '</button>'; }).join('') + (s.fin ? '' : '<button data-v="0" class="no ' + (sel.indexOf('0') >= 0 ? 'sel' : '') + '"' + (my ? ' disabled' : '') + '><span class="q">?</span><b>Personne</b></button>'));
    var b = $('.sx-go'); b.disabled = !!my || !sel.length || (s.fin && sel.length < Math.min(s.nv, s.crew.length - 1)); html(b, my ? 'A voté ! (' + s.voted.length + ' bulletin' + (s.voted.length > 1 ? 's' : '') + ')' : 'Glisser le bulletin'); b.classList.toggle('done', !!my);
  }
  function verdictUI(s) {
    var v = s.vd; if (!v) return;
    if (html($('.sx-over'), '<div class="sx-verd">' + (v.out ? '<div class="cage">' + av(v.out, 120) + '<svg viewBox="0 0 160 160"><path d="M10 10 H150 V150 H10 Z M34 10 V150 M57 10 V150 M80 10 V150 M103 10 V150 M126 10 V150" fill="none" stroke="#1E1A3A" stroke-width="7"/></svg></div><h2>' + esc(name(v.out)) + ' file au wagon de queue</h2><p>Coupable ? Si les pannes continuent, vous vous êtes trompés…</p>' : '<div class="cage no"><svg viewBox="0 0 160 160"><path d="M10 10 H150 V150 H10 Z M34 10 V150 M57 10 V150 M80 10 V150 M103 10 V150 M126 10 V150" fill="none" stroke="#1E1A3A" stroke-width="7"/></svg></div><h2>Personne n’est enfermé</h2><p>Le saboteur respire. Discrètement.</p>') +
      '<div class="tally">' + v.c.map(function (x) { return '<span>' + av(x[0], 34) + '×' + x[1] + '</span>'; }).join('') + (v.pass ? '<span>Personne ×' + v.pass + '</span>' : '') + '</div></div>')) { V.ctx.tone(v.out ? 160 : 440, 0.6, 'triangle'); V.ctx.sfx(v.out ? 'alert' : 'turn'); V.ctx.vibrate(60); }
  }

  /* ---------- le film de la vérité ---------- */
  function filmUI(s) {
    var f = s.f, o = $('.sx-over'), t = f.t, c = V.ctx, n = f.cut.length, step;
    if (s.ph === 'fin') { endUI(s); return; }
    if (t < 2.4) step = 'a'; else if (t < 6) step = 'b'; else { var i = Math.floor((t - 6) / 1.35); step = i < n ? 'c' + i : 'd'; }
    if (V.film === step) return; V.film = step;
    if (step === 'a') { html(o, '<div class="sx-film t1"><p>' + (f.why === 'derail' ? 'Le train a déraillé…' : f.why === 'parti' || f.why === 'seul' ? 'Quelqu’un a sauté du train…' : 'Les bulletins sont ouverts…') + '</p><h2>' + (f.sab.length > 1 ? 'Les saboteurs étaient' : 'Le saboteur était') + '<span class="dots">…</span></h2></div>'); c.tone(110, 1.6, 'sawtooth'); c.tone(165, 1.6, 'triangle'); }
    else if (step === 'b') { html(o, '<div class="sx-film t2"><div class="who">' + f.sab.map(function (p) { return '<div>' + av(p, f.sab.length > 1 ? 104 : 140) + '<h2>' + esc(name(p)) + (p === c.me && !/^toi$/i.test(name(p)) ? ' (toi !)' : '') + '</h2></div>'; }).join('') + '</div><p>' + (f.out.length >= f.sab.length ? 'Démasqué au dernier vote. Joli flair !' : f.sab[0] === '_F' ? 'Le contrôleur robot. Évidemment.' : f.out.length ? 'Un sur deux démasqué…' : 'Et vous n’avez rien vu.') + '</p></div>'); c.sfx('fanfare'); c.vibrate([60, 60, 180]); }
    else if (step[0] === 'c') {
      var x = f.cut[+step.slice(1)], km = Math.round(x[0] * 60) + 8, tx = D.FILM[x[2]];
      html(o, '<div class="sx-film t3"><div class="reel"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="shot"><small>Kilomètre ' + km + ' · ' + D.WAGONS[x[3]].n + '</small>' + av(x[1], 70) + '<p><b>' + esc(name(x[1])) + '</b> ' + tx[(+step.slice(1) + km) % tx.length] + '</p>' + (x[4] > 0 ? '<strong>− ' + x[4] + ' ' + D.WAGONS[x[3]].g + '</strong>' : '<strong class="s">ni vu ni connu</strong>') + '</div><div class="reel"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>');
      c.sfx('tick'); c.tone(260 + (+step.slice(1)) * 24, 0.14, 'square'); if (x[4] > 20) V.shake = 0.35;
    } else {
      var win = f.win === 'equipe';
      html(o, '<div class="sx-film t4 ' + (win ? 'win' : 'lose') + '">' + (f.blow ? '<p>Un saboteur oublié à bord : le viaduc saute ! <b>−' + f.blow + ' essieu' + (f.blow > 1 ? 'x' : '') + '</b></p>' : '') + '<h2>' + (win ? (f.why === 'parti' ? 'Le saboteur a sauté en marche !' : 'Terminus ! Le train arrive') : 'Déraillement !') + '</h2><p>' + (win ? 'Il roule encore sur ' + f.essF + ' essieu' + (f.essF > 1 ? 'x' : '') + ' : ça compte !' : 'La gare suivante devra attendre.') + '</p></div>');
      if (win) { V.arr = 0.01; for (var q0 = 0; q0 < 40; q0++) V.conf.push({ x: Math.random(), y: -Math.random() * 0.8, v: 0.35 + Math.random() * 0.4, c: ['#E8B24A', '#C5352F', '#5FBF7A', '#F6E7C6'][q0 % 4], r: Math.random() * 6 }); c.sfx('win'); c.tone(740, 0.5); c.tone(932, 0.7); } else { V.shake = 1.4; V.crash = 1; c.tone(70, 1.4, 'sawtooth'); c.sfx('bad'); c.vibrate([150, 60, 250]); } if (f.blow && win) V.shake = 1;
    }
  }
  function endUI(s) {
    var f = s.f, o = $('.sx-over'); if (V.film === 'end') return; V.film = 'end';
    var st = f.stats, bestL = 0, worst = 0, clean = null; st.forEach(function (x) { bestL = Math.max(bestL, x[1]); worst = Math.max(worst, x[2]); });
    function row(x) {
      var sab = f.sab.indexOf(x[0]) >= 0, won = (f.win === 'sab') === sab, v = (f.votes[x[0]] || []), tt = sab ? 'Saboteur' : x[3] ? 'Fin limier : bon vote' : x[2] === worst && worst > 1 ? 'Deux mains gauches' : x[1] === bestL ? 'Bras droit du chauffeur' : x[2] === 0 ? 'Doigts de fée' : 'Équipe du train';
      return '<li class="' + (won ? 'won' : '') + (x[0] === V.ctx.me ? ' me' : '') + '">' + av(x[0], 38) + '<span><b>' + esc(name(x[0])) + '</b><small>' + tt + '</small></span><em>' + x[1] + ' livr.<br>' + x[2] + ' défaut' + (x[2] > 1 ? 's' : '') + '</em></li>';
    }
    html(o, '<div class="sx-end"><h2>' + (f.win === 'equipe' ? 'L’équipe gagne !' : f.sab[0] === '_F' ? 'Ferraille gagne…' : f.sab.length > 1 ? 'Les saboteurs gagnent !' : 'Le saboteur gagne !') + '</h2><ul>' + st.map(row).join('') + '</ul></div>');
    V.ctx.sfx((f.win === 'sab') === (f.sab.indexOf(V.ctx.me) >= 0) ? 'win' : 'turn');
  }

  /* ================================ l'établi : les mini-tâches ================================ */
  var UI = {};
  function svg(inner) { return '<svg class="tk" viewBox="0 0 320 232" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' + inner + '</svg>'; }
  function send(m) { m.id = V.tk.id; m.t = m.t || 'a'; V.ctx.send(m); }
  function err() { V.ctx.sfx('error'); V.ctx.vibrate(70); var b = $('.sx-pap'); if (b) { b.classList.remove('oops'); void b.offsetWidth; b.classList.add('oops'); } }
  function ok(f) { V.ctx.tone(f || 700, 0.09); V.ctx.vibrate(14); }
  function clack() { V.ctx.tone(180, 0.06, 'square'); V.ctx.tone(1250, 0.05, 'square'); V.ctx.vibrate(25); }

  function task(s) {
    var el = $('.sx-task'), t = s.tk ? JSON.parse(JSON.stringify(s.tk)) : null; // copie : chez l'hôte, le snapshot partage ses objets avec l'état
    if (!t) { if (el._k !== 'w') { el._k = 'w'; V.tk = null; el.innerHTML = '<div class="sx-pap walk"><p>' + (V.stampT && performance.now() - V.stampT < 900 ? '<span class="stamp">Livré !</span>' : 'On change de wagon…') + '</p></div>'; } return; }
    var step = t.pol ? 'p' : t.fini ? 'f' : 't', key = t.id + step;
    if (el._k !== key) {
      var fresh = !V.tk || V.tk.id !== t.id; el._k = key; V.drag = null;
      if (step === 't') {
        V.tk = { id: t.id, k: t.k, p: t.p, s: t.s, err: t.err, L: {}, t0: performance.now() };
        el.innerHTML = '<div class="sx-pap' + (fresh ? ' in' : '') + '" style="--wc:' + D.WAGONS[wagOf(t.k)].c + '"><header><b>' + D.TASKS[t.k].n + '</b><span>' + nb(D.TASKS[t.k].c) + '</span></header>' + svg(UI[t.k].draw(t.p, t.s)) + '</div>';
        if (UI[t.k].init) UI[t.k].init(V.tk);
      } else if (step === 'f') {
        V.tk = V.tk || { id: t.id, L: {} }; ok(990); V.ctx.sfx('ding');
        var sab = s.me.r && !s.me.lock && !V.ctx.spectating;
        el.innerHTML = '<div class="sx-pap fini" style="--wc:' + D.WAGONS[wagOf(t.k)].c + '"><header><b>' + D.TASKS[t.k].n + ' : terminé</b><span>' + (t.err ? 'Aïe, il y a un défaut. Polir l’enlève.' : 'Beau travail, sans défaut.') + '</span></header><div class="crate">' + crate(t.err) + '</div><div class="two"><button class="liv" data-liv="0">Livrer<small>tout de suite</small></button><button class="pol" data-liv="1">Polir<small>' + (sab ? 'non : bâcler en douce' : '2 s, +20 %, sans défaut') + '</small></button></div></div>';
      } else { el.innerHTML = '<div class="sx-pap fini pol" style="--wc:' + D.WAGONS[wagOf(t.k)].c + '"><header><b>On polit…</b><span>Ça brille, ça brille.</span></header><div class="crate">' + crate(0) + '<div class="rag"></div></div></div>'; V.ctx.tone(500, 0.3, 'sine'); V.stampT = performance.now() + 2200; }
      return;
    }
    if (step === 't' && V.tk) { var o = V.tk; if (t.err > o.err) err(); var ch = JSON.stringify(t.s) !== JSON.stringify(o.s), prev = o.s; o.err = t.err; o.s = t.s; if (ch && UI[t.k].up) UI[t.k].up(o, prev); }
  }
  function wagOf(k) { for (var i = 0; i < 3; i++) if (K.BY_W[i].indexOf(k) >= 0) return i; return 0; }
  function crate(e) { return '<svg viewBox="0 0 200 120" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"><ellipse cx="100" cy="110" rx="80" ry="8" fill="rgba(30,26,58,.25)" stroke="none"/><path d="M40 40 H160 V106 H40 Z" fill="#C98A4B"/><path d="M40 62 H160 M40 84 H160 M52 40 V106 M148 40 V106" fill="none" stroke-width="3"/><path d="M34 26 H166 V42 H34 Z" fill="#DDA562"/><g class="gear"><circle cx="100" cy="22" r="15" fill="' + (e ? '#B9A48C' : '#E8B24A') + '"/><circle cx="100" cy="22" r="5" fill="#FFF7E2"/></g>' + (e ? '<path d="M92 12 L99 22 L94 27 L103 36" fill="none" stroke="#E2453C" stroke-width="4"/>' : '<path d="M128 8 L131 16 L139 18 L131 21 L128 29 L125 21 L117 18 L125 16 Z" fill="#FFF7E2" stroke-width="2.500"/>') + '</svg>'; }

  /* point dans le repère du SVG de la tâche */
  function pt(e) { var v = $('.tk'); if (!v) return null; var r = v.getBoundingClientRect(), k = Math.min(r.width / 320, r.height / 232); return { x: (e.clientX - r.left - (r.width - 320 * k) / 2) / k, y: (e.clientY - r.top - (r.height - 232 * k) / 2) / k }; }
  function q(sel) { return $('.tk ' + sel); }
  function qa(sel) { return V.el.querySelectorAll('.tk ' + sel); }
  function near(p, x, y, d) { return Math.hypot(p.x - x, p.y - y) < d; }
  function tr(el, x, y, k) { if (el) el.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')' + (k ? ' scale(' + k + ')' : '')); }

  var COAL = '<path d="M-19 4 L-12 -14 L6 -17 L19 -4 L15 14 L-8 16 Z" fill="#3B3650"/><path d="M-10 -6 L0 -10 M4 2 L10 -3" stroke="#8B86A6" stroke-width="2.500" fill="none"/>';
  var ITEM = { c: COAL, botte: '<path d="M-8 -17 H8 V2 L18 6 V16 H-8 Z" fill="#8A4B2B"/><path d="M-8 -9 H8" fill="none"/>', poisson: '<path d="M-20 0 Q-4 -16 10 -2 L20 -10 V10 L10 2 Q-4 16 -20 0 Z" fill="#7FC4D8"/><circle cx="-11" cy="-2" r="2" fill="#1E1A3A"/>', pierre: '<path d="M-18 10 Q-16 -14 0 -14 Q18 -12 18 10 Z" fill="#C9C2B4"/><path d="M-6 -4 L2 0" fill="none"/>', canard: '<path d="M-16 4 Q-14 16 2 16 Q18 14 16 0 Q8 6 4 -2 Q12 -16 -2 -16 Q-12 -16 -10 -4 L-18 -4 Z" fill="#FFD23F"/><circle cx="-3" cy="-9" r="2" fill="#1E1A3A"/>' };
  UI.charbon = {
    pos: function (i) { return i < 4 ? [46 + i * 76, 168] : [84 + (i - 4) * 76, 210]; },
    draw: function (p, s) {
      var h = '<path d="M84 128 V52 Q84 6 160 6 Q236 6 236 52 V128 Z" fill="#54486B"/><path d="M104 126 V60 Q104 26 160 26 Q216 26 216 60 V126 Z" fill="#2A1520"/><g class="flame"><path d="M118 124 Q110 90 134 74 Q132 94 146 92 Q142 58 166 44 Q166 74 182 80 Q186 68 182 62 Q210 92 202 124 Z" fill="#F0642B" stroke="none"/><path d="M138 124 Q134 104 150 98 Q152 82 164 78 Q164 98 180 104 Q186 114 182 124 Z" fill="#FFD23F" stroke="none"/></g><path d="M76 128 H244" stroke-width="7"/><circle cx="96" cy="70" r="3" fill="#E8B24A"/><circle cx="224" cy="70" r="3" fill="#E8B24A"/><path d="M8 142 H312 V230 H8 Z" fill="#8A5A3A" stroke-width="3"/><path d="M8 186 H312" stroke-width="2" opacity=".4"/>', me = this;
      p.it.forEach(function (x, i) { var a = me.pos(i); h += '<g class="it" data-i="' + i + '" transform="translate(' + a[0] + ' ' + a[1] + ')"' + (s.u.indexOf(i) >= 0 ? ' style="display:none"' : '') + '><circle r="26" fill="transparent" stroke="none"/>' + ITEM[x] + '</g>'; });
      return h;
    },
    down: function (o, p) { for (var i = 0; i < 7; i++) { var a = this.pos(i); if (o.s.u.indexOf(i) < 0 && !(o.L.u || {})[i] && near(p, a[0], a[1], 32)) { V.drag = { i: i, a: a }; var el = q('[data-i="' + i + '"]'); el.parentNode.appendChild(el); this.move(o, p); V.ctx.sfx('tap'); return; } } },
    move: function (o, p) { if (V.drag) tr(q('[data-i="' + V.drag.i + '"]'), p.x, p.y - 8, 1.15); },
    up: function (o, p) {
      var d = V.drag; if (!d) return; var el = q('[data-i="' + d.i + '"]');
      if (p.y < 134 && p.x > 70 && p.x < 250) { el.style.display = 'none'; (o.L.u = o.L.u || {})[d.i] = 1; send({ i: d.i }); if (o.p.it[d.i] === 'c') { V.ctx.tone(150, 0.16, 'sawtooth'); ok(420 + 60 * o.s.n); var f = q('.flame'); f.classList.remove('pf'); void f.getBoundingClientRect(); f.classList.add('pf'); } } else tr(el, d.a[0], d.a[1]);
    }
  };
  function arc(cx, cy, r, a, b) { var A = Math.PI + a * Math.PI, B = Math.PI + b * Math.PI; return 'M' + (cx + r * Math.cos(A)).toFixed(1) + ' ' + (cy + r * Math.sin(A)).toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + (cx + r * Math.cos(B)).toFixed(1) + ' ' + (cy + r * Math.sin(B)).toFixed(1); }
  UI.pression = {
    draw: function (p, s) {
      return '<path d="' + arc(160, 128, 96, 0, 1) + '" fill="none" stroke-width="34"/><path d="' + arc(160, 128, 96, 0, 1) + '" fill="none" stroke="#F3E3BE" stroke-width="27"/><path class="z" d="' + this.z(p, s) + '" fill="none" stroke="#4FB477" stroke-width="27" stroke-linecap="butt"/><path d="' + arc(160, 128, 96, 0.93, 1) + '" fill="none" stroke="#E2453C" stroke-width="27" stroke-linecap="butt"/><g class="nd2" style="transform-origin:160px 128px"><path d="M66 128 L160 119 V137 Z" fill="#7A1F2B"/></g><circle cx="160" cy="128" r="13" fill="#E8B24A"/><g class="pips">' + [0, 1, 2].map(function (i) { return '<circle cx="' + (34 + i * 26) + '" cy="196" r="9" fill="' + (i < s.n ? '#4FB477' : '#FFF7E2') + '"/>'; }).join('') + '</g><g class="valve"><circle cx="214" cy="188" r="40" fill="#D9482B"/><circle cx="214" cy="188" r="25" fill="#8E2A1B"/><path d="M214 150 V226 M176 188 H252" stroke-width="8"/><circle cx="214" cy="188" r="10" fill="#E8B24A"/></g>';
    },
    z: function (p, s) { var a = p.z[Math.min(2, s.n)]; return arc(160, 128, 96, a[0], a[1]); },
    down: function (o) { V.drag = { t: performance.now() }; $('.tk').classList.add('hold'); },
    tick: function (o, n) { var v = V.drag ? Math.min(1.02, (n - V.drag.t) / o.p.full) : Math.max(0, (o.L.v || 0) - 0.05); if (V.drag && Math.floor(v * 12) !== Math.floor((o.L.v || 0) * 12)) V.ctx.tone(200 + v * 500, 0.05, 'sine'); o.L.v = v; var e = q('.nd2'); if (e) e.style.transform = 'rotate(' + (v * 180) + 'deg)'; },
    up: function (o) { if (!V.drag) return; $('.tk').classList.remove('hold'); send({ ms: Math.round(performance.now() - V.drag.t) }); }
  };
  UI.pression.sync = function (o, old) { if (o.s.n > old.n) { ok(600 + o.s.n * 120); q('.z').setAttribute('d', this.z(o.p, o.s)); qa('.pips circle').forEach(function (c, i) { c.setAttribute('fill', i < o.s.n ? '#4FB477' : '#FFF7E2'); }); } else if (o.s.ok === 0) V.ctx.sfx('error'); };
  var BELL = '<path d="M-14 8 C-10 5 -12 -14 0 -16 C12 -14 10 5 14 8 Z"/><circle cy="12" r="4"/>';
  UI.sifflet = {
    x: function (t, p) { return 24 + t / p.per * 272; },
    draw: function (p, s) {
      var me = this; return '<path d="M16 74 H304" stroke-width="16"/><path d="M16 74 H304" stroke="#F3E3BE" stroke-width="10"/>' + p.b.map(function (b, i) { return '<g class="bl" transform="translate(' + me.x(b, p) + ' 74)" fill="' + (s.h.indexOf(i) >= 0 ? '#4FB477' : '#E8B24A') + '">' + BELL + '</g>'; }).join('') + '<g class="mk"><path d="M0 40 L-9 24 H9 Z" fill="#D9482B"/><path d="M0 40 V104" stroke="#D9482B" stroke-width="4"/></g><g class="pull"><path d="M160 112 V150" stroke-width="5"/><rect x="66" y="148" width="188" height="72" rx="36" fill="#D9482B"/><text x="160" y="193" text-anchor="middle" class="big" fill="#FFF7E2" stroke="none">Siffler</text></g>';
    },
    tick: function (o, n) { var m = q('.mk'), t = ((n - o.t0) / 1000) % o.p.per; if (m) tr(m, this.x(t, o.p), 0); },
    down: function (o) { var x = performance.now() - o.t0; send({ x: Math.round(x) }); var g = q('.pull'); g.classList.remove('hit'); void g.getBoundingClientRect(); g.classList.add('hit'); V.ctx.tone(740, 0.16); V.ctx.tone(932, 0.16); },
    sync: function (o) { qa('.bl').forEach(function (b, i) { b.setAttribute('fill', o.s.h.indexOf(i) >= 0 ? '#4FB477' : '#E8B24A'); }); }
  };
  UI.rouille = {
    draw: function (p, s) {
      var h = '<rect x="16" y="6" width="288" height="220" rx="14" fill="#9DB4B8"/>', x0 = 22, y0 = 12, w = 46, k = 41.6;
      [[28, 18], [292, 18], [28, 214], [292, 214]].forEach(function (a) { h += '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="4" fill="#E8B24A" stroke-width="2"/>'; });
      p.m.forEach(function (i) { var a = x0 + (i % 6) * w + w / 2, b = y0 + Math.floor(i / 6) * k + k / 2, d = (i * 37) % 9; h += '<path class="r" data-r="' + i + '" stroke="none" fill="' + (i % 3 ? '#B5622E' : '#9A4A22') + '" d="M' + (a - 25) + ' ' + (b - 14 + d / 2) + ' Q' + (a - 8) + ' ' + (b - 26 + d) + ' ' + (a + 14) + ' ' + (b - 21) + ' Q' + (a + 29) + ' ' + (b - 4) + ' ' + (a + 22) + ' ' + (b + 16) + ' Q' + (a + 3) + ' ' + (b + 27 - d) + ' ' + (a - 17) + ' ' + (b + 20) + ' Q' + (a - 30) + ' ' + b + ' ' + (a - 25) + ' ' + (b - 14 + d / 2) + ' Z"' + (s.c.indexOf(i) >= 0 ? ' style="opacity:0"' : '') + '/>'; });
      var hx = p.x[0] % 6, hy = Math.floor(p.x[0] / 6), cx = x0 + (hx + 1) * w, cy = y0 + (hy + 1) * k;
      return h + '<g class="hub"><circle cx="' + cx + '" cy="' + cy + '" r="42" fill="#E8B24A"/><circle cx="' + cx + '" cy="' + cy + '" r="30" fill="#BFE6EE"/><path d="M' + (cx - 16) + ' ' + (cy - 8) + ' Q' + (cx - 8) + ' ' + (cy - 20) + ' ' + (cx + 4) + ' ' + (cy - 20) + '" fill="none" stroke="#fff" stroke-width="5"/></g>';
    },
    cell: function (p) { var c = Math.floor((p.x - 22) / 46), r = Math.floor((p.y - 12) / 41.6); return c >= 0 && c < 6 && r >= 0 && r < 5 ? r * 6 + c : -1; },
    down: function (o, p) { V.drag = { p: p }; o.L.b = o.L.b || []; this.move(o, p); },
    move: function (o, p) {
      if (!V.drag) return; var a = V.drag.p, n = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 14)), me = this; V.drag.p = p;
      for (var i = 1; i <= n; i++) { var c = me.cell({ x: a.x + (p.x - a.x) * i / n, y: a.y + (p.y - a.y) * i / n }); if (c < 0) continue; if (o.p.x.indexOf(c) >= 0) { if (!(o.L.x = o.L.x || {})[c]) { o.L.x[c] = 1; o.L.b.push(c); } continue; } if (o.p.m.indexOf(c) < 0 || o.s.c.indexOf(c) >= 0 || o.L.b.indexOf(c) >= 0) continue; o.L.b.push(c); var e = q('[data-r="' + c + '"]'); if (e) e.style.opacity = 0; if (c % 2) V.ctx.tone(1400 + (c * 97) % 500, 0.04, 'sawtooth'); }
    },
    up: function () {},
    tick: function (o, n) { if (o.L.b && o.L.b.length && n - (o.L.at || 0) > 120) { o.L.at = n; o.L.b = o.L.b.filter(function (c) { return o.s.c.indexOf(c) < 0; }); if (o.L.b.length) send({ c: o.L.b.slice(0, 12) }); o.L.b = o.L.b.filter(function (c) { return o.p.x.indexOf(c) < 0; }); } }
  };
  UI.boulons = {
    draw: function (p, s) {
      return '<rect x="6" y="20" width="308" height="190" rx="18" fill="#6E7F8D"/><path d="M6 60 H314 M6 170 H314" stroke-width="2" opacity=".35"/>' + [0, 1, 2].map(function (i) { return '<g transform="translate(' + (60 + i * 100) + ' 115)"><circle r="46" fill="#3E4C59"/><circle class="rg" r="41" fill="none" stroke="#E8B24A" stroke-width="8" stroke-linecap="butt" stroke-dasharray="258" stroke-dashoffset="258" transform="rotate(-90)"/><g class="nut"><path d="M-27 0 L-14 -24 H14 L27 0 L14 24 H-14 Z" fill="#D7DEE3"/><circle r="11" fill="#8A97A3"/><path d="M0 -24 V-14" stroke="#D9482B" stroke-width="5"/></g></g>'; }).join('');
    },
    init: function (o) { this.sync(o); },
    down: function (o, p) { for (var i = 0; i < 3; i++) if (near(p, 60 + i * 100, 115, 52)) V.drag = { i: i, a: Math.atan2(p.y - 115, p.x - 60 - i * 100) }; o.L.r = o.L.r || [0, 0, 0]; o.L.acc = 0; },
    move: function (o, p) {
      var d = V.drag; if (!d) return; var x = 60 + d.i * 100; if (near(p, x, 115, 7)) return; var a = Math.atan2(p.y - 115, p.x - x), k = a - d.a; d.a = a; while (k > Math.PI) k -= 2 * Math.PI; while (k < -Math.PI) k += 2 * Math.PI;
      if (k <= 0) return; k = k * 180 / Math.PI; o.L.acc += k; o.L.r[d.i] += k; qa('.nut')[d.i].setAttribute('transform', 'rotate(' + o.L.r[d.i].toFixed(0) + ')'); if (Math.floor(o.L.r[d.i] / 45) !== Math.floor((o.L.r[d.i] - k) / 45)) V.ctx.tone(900, 0.025, 'square');
    },
    tick: function (o, n) { if (V.drag && o.L.acc > 12 && n - (o.L.at || 0) > 90) { o.L.at = n; send({ i: V.drag.i, a: Math.round(o.L.acc) }); o.L.acc = 0; } },
    up: function (o) { if (V.drag && o.L.acc > 2) send({ i: V.drag.i, a: Math.round(o.L.acc) }); o.L.acc = 0; },
    sync: function (o, old) { qa('.rg').forEach(function (c, i) { var k = Math.min(1, o.s.a[i] / o.p.need[i]); c.setAttribute('stroke-dashoffset', 258 * (1 - k)); c.setAttribute('stroke', o.s.x[i] ? '#E2453C' : k >= 1 ? '#5FD08A' : '#E8B24A'); if (old && k >= 1 && old.a[i] < o.p.need[i]) { clack(); } }); }
  };
  UI.cables = {
    y: function (i) { return 34 + i * 55; },
    draw: function (p, s) {
      var me = this, h = '<rect x="4" y="4" width="312" height="224" rx="16" fill="#2B3A4A"/>';
      h += '<g class="wires" fill="none" stroke-width="9"></g>';
      p.l.forEach(function (c, i) { h += '<g><rect x="8" y="' + (me.y(i) - 21) + '" width="62" height="42" rx="10" fill="#F6E7C6"/>' + sig(c, 34, me.y(i), 1.05) + '<circle cx="66" cy="' + me.y(i) + '" r="9" fill="' + SIG[c][0] + '"/></g>'; });
      p.r.forEach(function (c, i) { h += '<g><rect x="250" y="' + (me.y(i) - 21) + '" width="62" height="42" rx="10" fill="#F6E7C6"/>' + sig(c, 286, me.y(i), 1.05) + '<circle cx="254" cy="' + me.y(i) + '" r="9" fill="#1E1A3A"/></g>'; });
      return h;
    },
    wire: function (c, x, y, x2, y2) { return '<path d="M' + x + ' ' + y + ' C' + (x + 70) + ' ' + y + ' ' + (x2 - 70) + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" stroke="' + INK + '" stroke-width="13"/><path d="M' + x + ' ' + y + ' C' + (x + 70) + ' ' + y + ' ' + (x2 - 70) + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" stroke="' + SIG[c][0] + '" stroke-width="7.500"/>'; },
    init: function (o) { this.sync(o); },
    sync: function (o, old, live) { var me = this, h = ''; o.s.k.forEach(function (c) { h += me.wire(c, 66, me.y(o.p.l.indexOf(c)), 254, me.y(o.p.r.indexOf(c))); }); if (V.drag) h += me.wire(o.p.l[V.drag.i], 66, me.y(V.drag.i), V.drag.p.x, V.drag.p.y); q('.wires').innerHTML = h; if (old && o.s.k.length > old.k.length && !live) { ok(500 + 110 * o.s.k.length); V.ctx.tone(90, 0.08, 'square'); } },
    down: function (o, p) { for (var i = 0; i < 4; i++) if (p.x < 100 && Math.abs(p.y - this.y(i)) < 27 && o.s.k.indexOf(o.p.l[i]) < 0) { V.drag = { i: i, p: p }; V.ctx.sfx('tap'); this.sync(o); return; } },
    move: function (o, p) { if (V.drag) { V.drag.p = p; this.sync(o, null, 1); } },
    up: function (o, p) { var d = V.drag; if (!d) return; V.drag = null; for (var i = 0; i < 4; i++) if (p.x > 205 && Math.abs(p.y - this.y(i)) < 28) send({ l: d.i, r: i }); this.sync(o); }
  };
  UI.aiguillage = {
    y: function (v) { return 24 + v * 42; }, x: function (i) { return 82 + i * 39; },
    draw: function (p, s) {
      var me = this, h = '<rect x="4" y="2" width="312" height="172" rx="14" fill="#B9C98F"/>';
      for (var v = 0; v < 4; v++) h += '<path d="M20 ' + me.y(v) + ' H300" stroke-width="13" stroke="#8A6A4A" stroke-dasharray="4 7" stroke-linecap="butt"/><path d="M20 ' + me.y(v) + ' H300" stroke-width="5"/>';
      p.x.forEach(function (c, i) { h += '<g class="ps" data-s="' + i + '"><path class="tr" d="M' + (me.x(i) - 12) + ' ' + me.y(c) + ' L' + (me.x(i) + 12) + ' ' + me.y(c + 1) + '" stroke-width="8"/><circle cx="' + me.x(i) + '" cy="' + (me.y(c) + 21) + '" r="15"/></g>'; });
      return h + '<g transform="translate(296 ' + me.y(p.to) + ')"><path d="M0 0 V-22 L16 -15 L0 -8" fill="#5FBF7A"/></g><g class="car" transform="translate(24 ' + me.y(p.f) + ')"><rect x="-15" y="-9" width="30" height="13" rx="3" fill="#E2574C"/><path d="M0 -9 V-20 M-9 -20 H9"/><circle cx="-8" cy="6" r="5" fill="#E8B24A"/><circle cx="8" cy="6" r="5" fill="#E8B24A"/></g><g class="gob"><rect x="60" y="180" width="200" height="50" rx="16" fill="#2F7F6B"/><text x="160" y="213" text-anchor="middle" class="big" fill="#FFF7E2" stroke="none">Envoyer</text></g>';
    },
    init: function (o) { this.sync(o); },
    sync: function (o, old) { var me = this; o.p.x.forEach(function (c, i) { var g = q('[data-s="' + i + '"]'), on = o.s.on[i]; g.classList.toggle('on', !!on); }); if (old && (o.s.go || 0) > (old.go || 0)) { o.L.run = performance.now(); if (!o.s.ok) V.ctx.sfx('error'); } },
    down: function (o, p) { if (p.y > 176) { send({ go: 1 }); V.ctx.sfx('whoosh'); return; } var b = -1, bd = 34; for (var i = 0; i < 5; i++) { var d = Math.hypot(p.x - this.x(i), p.y - this.y(o.p.x[i]) - 21); if (d < bd) { bd = d; b = i; } } if (b >= 0) { send({ i: b }); clack(); } },
    tick: function (o, n) { if (!o.L.run) return; var t = (n - o.L.run) / 700, x = 24 + Math.min(1, t) * 264, v = o.p.f, me = this, y = me.y(v); o.p.x.forEach(function (c, i) { if (!o.s.on[i]) return; var a = me.x(i) - 12, to = c === v ? v + 1 : c === v - 1 ? v - 1 : v; if (to === v) return; if (x > a) { y = me.y(v) + (me.y(to) - me.y(v)) * Math.min(1, (x - a) / 24); v = to; } }); tr(q('.car'), x, y); if (t > 1.35) { o.L.run = 0; tr(q('.car'), 24, me.y(o.p.f)); } }
  };
  UI.colis = {
    draw: function (p, s) { return '<path d="M0 96 H320" stroke-width="5"/><path d="M0 104 H320" stroke-width="9" stroke="#6B4A33" stroke-dasharray="14 8" stroke-linecap="butt"/><g class="q"></g>' + p.b.map(function (c, i) { return '<g class="bin" data-b="' + i + '"><path d="M' + (10 + i * 103) + ' 138 H' + (104 + i * 103) + ' L' + (97 + i * 103) + ' 226 H' + (17 + i * 103) + ' Z" fill="#C98A4B"/><path d="M' + (12 + i * 103) + ' 156 H' + (102 + i * 103) + '" stroke-width="2.500"/><circle cx="' + (57 + i * 103) + '" cy="188" r="25" fill="#F6E7C6"/>' + sig(c, 57 + i * 103, 188, 1.35) + '</g>'; }).join('') + '<g class="now"></g>'; },
    box: function (c, k) { return '<g transform="scale(' + k + ')"><rect x="-30" y="-28" width="60" height="56" rx="5" fill="#E3B878"/><path d="M-30 -8 H-22 M22 -8 H30 M0 -28 V-20" stroke-width="2.500"/><circle r="19" fill="#FFF7E2"/>' + sig(c, 0, 0, 1.05) + '</g>'; },
    init: function (o) { this.sync(o); },
    sync: function (o, old) { var n = o.s.n, h = ''; for (var i = n + 1; i < Math.min(6, n + 4); i++) h += '<g transform="translate(' + (160 + (i - n) * 64) + ' 68)">' + this.box(o.p.q[i], 0.8) + '</g>'; q('.q').innerHTML = h; q('.now').innerHTML = n < 6 ? this.box(o.p.q[n], 1.25) : ''; tr(q('.now'), 160, 54); V.drag = null; o.L.w = 0; if (old && o.s.ok) ok(520 + n * 50); },
    down: function (o, p) { if (o.L.w) return; if (p.y > 132) { this.put(o, Math.max(0, Math.min(2, Math.floor(p.x / 107)))); return; } if (near(p, 160, 54, 62)) V.drag = { p: p }; },
    move: function (o, p) { if (V.drag) tr(q('.now'), p.x, p.y); },
    up: function (o, p) { if (!V.drag) return; if (p.y > 118) this.put(o, Math.max(0, Math.min(2, Math.floor(p.x / 107)))); else tr(q('.now'), 160, 54); },
    put: function (o, b) { o.L.w = 1; tr(q('.now'), 57 + b * 103, 160, 0.6); send({ n: o.s.n, b: b }); V.ctx.sfx('tap'); }
  };
  var LC = ['#E2453C', '#F0B63A', '#4FB477', '#4C9BE0'];
  UI.signaux = {
    draw: function () { return '<rect x="4" y="4" width="312" height="224" rx="16" fill="#1B2A41"/><path d="M20 26 H300" stroke="#E8B24A" stroke-width="5"/>' + LC.map(function (c, i) { return '<g class="lp" data-l="' + i + '" transform="translate(' + (46 + i * 76) + ' 0)"><path d="M0 26 V52" stroke="#E8B24A"/><path d="M-22 72 L-13 52 H13 L22 72 Z" fill="#54486B"/><rect x="-29" y="72" width="58" height="82" rx="13" fill="' + c + '"/><rect x="-20" y="82" width="40" height="62" rx="9" fill="#fff" opacity=".25" stroke="none"/><path d="M-20 154 H20 L14 168 H-14 Z" fill="#54486B"/></g>'; }).join('') + '<g class="pips">' + [0, 1, 2, 3].map(function (i) { return '<circle cx="' + (106 + i * 36) + '" cy="200" r="10" fill="#54486B" stroke="#F6E7C6"/>'; }).join('') + '</g>'; },
    init: function (o) { o.L.d0 = performance.now() + 250; },
    tick: function (o, n) { if (o.L.d0 === undefined) return; var t = (n - o.L.d0) / 480, i = Math.floor(t), on = i >= 0 && i < 4 && t - i < 0.72 ? o.p.q[i] : -1; if (on !== o.L.on) { o.L.on = on; qa('.lp').forEach(function (l, k) { l.classList.toggle('lit', k === on); }); if (on >= 0) V.ctx.tone([392, 494, 587, 740][on], 0.22); } if (i >= 4) { o.L.d0 = undefined; $('.tk').classList.add('go'); } },
    down: function (o, p) { if (o.L.d0 !== undefined || p.y > 180) return; var i = Math.max(0, Math.min(3, Math.floor((p.x - 8) / 76))); send({ i: i }); V.ctx.tone([392, 494, 587, 740][i], 0.18); var l = qa('.lp')[i]; l.classList.add('lit'); setTimeout(function () { l.classList.remove('lit'); }, 160); },
    sync: function (o, old) { qa('.pips circle').forEach(function (c, i) { c.setAttribute('fill', i < o.s.n ? '#5FD08A' : '#54486B'); }); if (o.s.f > old.f) { o.L.d0 = performance.now() + 500; $('.tk').classList.remove('go'); } }
  };
  UI.billets = {
    pos: function (i) { return [115 + (i % 3) * 78, 42 + Math.floor(i / 3) * 74]; },
    tk: function (a, k) { return '<g transform="scale(' + k + ')"><path d="M-34 -28 H34 V-7 A7 7 0 0 0 34 7 V28 H-34 V7 A7 7 0 0 0 -34 -7 Z" fill="' + ['#F4C9B8', '#C9E2C4', '#F5E3A6', '#C6D9F2'][a[1]] + '"/><path d="M-20 -28 V28" stroke-width="2" stroke-dasharray="3 5"/>' + sig(a[0], 8, 0, 1.15) + '</g>'; },
    draw: function (p, s) { var me = this; return '<rect x="2" y="24" width="72" height="150" rx="12" fill="#7A1F2B"/><text x="38" y="50" text-anchor="middle" class="sm" fill="#FFF7E2" stroke="none">Modèle</text><g transform="translate(38 100)">' + me.tk(p.g, 0.92) + '</g><path d="M22 142 L34 154 L56 132" fill="none" stroke="#5FD08A" stroke-width="6"/>' + p.l.map(function (a, i) { var x = me.pos(i); return '<g class="bi" data-i="' + i + '" transform="translate(' + x[0] + ' ' + x[1] + ')">' + me.tk(a, 1.06) + '</g>'; }).join('') + '<g class="holes"></g>'; },
    down: function (o, p) { for (var i = 0; i < 9; i++) { var a = this.pos(i); if (Math.abs(p.x - a[0]) < 38 && Math.abs(p.y - a[1]) < 36 && o.s.u.indexOf(i) < 0) { send({ i: i }); clack(); } } },
    sync: function (o) { var me = this; q('.holes').innerHTML = o.s.u.map(function (i) { var a = me.pos(i), g = o.p.l[i][0] === o.p.g[0] && o.p.l[i][1] === o.p.g[1]; return '<g transform="translate(' + (a[0] + 20) + ' ' + (a[1] - 14) + ')"><circle r="11" fill="' + (g ? '#5FD08A' : '#E2453C') + '"/>' + (g ? '<path d="M-5 0 L-1 5 L6 -4" fill="none"/>' : '<path d="M-4 -4 L4 4 M4 -4 L-4 4"/>') + '</g>'; }).join(''); }
  };
  Object.keys(UI).forEach(function (k) { var u = UI[k]; var rel = u.up; u.rel = rel; u.up = u.sync ? function (o, prev) { u.sync(o, prev); } : null; });

  /* ================================ gestes ================================ */
  function down(e) {
    if (!V || !V.s) return; var s = V.s, t = e.target, c = V.ctx, b = t.closest && t.closest('button,[data-peek]');
    if (b && b.disabled) return;
    if (b) {
      var d = b.dataset;
      if (d.peek) { b.classList.add('on'); V.peek = b; V.peeked = true; c.sfx('turn'); render(s, c); return; }
      if (b.classList.contains('sx-ticket')) { var k = $('.sx-card'); k.innerHTML = ticket(s) + '<p>Relâche pour cacher</p>'; k.classList.remove('hidden'); V.peek = k; c.sfx('turn'); return; }
      if (b.classList.contains('sx-dial')) { if (s.ph === 'route') { c.send({ t: 'go', w: +d.w }); c.sfx('whoosh'); } return; }
      if (b.classList.contains('sx-tool')) { if (s.ph === 'route') { V.tiles = true; tilesUI(s); c.sfx('tap'); } return; }
      if (d.moo) { c.send({ t: 'sif' }); c.tone(740 + Math.random() * 60, 0.12); c.vibrate(10); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); return; }
      if (d.liv) { if (V.tk && !V.tk.sent) { V.tk.sent = 1; send({ t: 'liv', q: +d.liv }); c.sfx('play'); c.vibrate(20); V.stampT = performance.now(); b.classList.add('hit'); } return; }
      V.tap = { b: b, x: e.clientX, y: e.clientY }; return; // le reste se valide au relâchement (les listes défilent)
    }
    if (t.closest && t.closest('.sx-sheet') && !t.closest('.sx-sh')) { closeSheet(); return; }
    if (s.ph === 'route' && V.tk && t.closest && t.closest('.tk') && V.pid === undefined) { var u = UI[V.tk.k], p = pt(e); if (u && p && u.down) { V.pid = e.pointerId; try { V.el.setPointerCapture(e.pointerId); } catch (x) {} u.down(V.tk, p); e.preventDefault(); } }
  }
  function move(e) { if (!V || V.pid !== e.pointerId || !V.tk || !V.drag) return; var u = UI[V.tk.k], p = pt(e); if (u && p && u.move) u.move(V.tk, p); }
  function up(e) {
    if (!V) return;
    if (V.peek) { V.peek.classList.remove('on'); if (V.peek.classList.contains('sx-card')) V.peek.classList.add('hidden'); V.peek = null; return; }
    if (V.pid === e.pointerId) { V.pid = undefined; var u = V.tk && UI[V.tk.k], p = pt(e); if (u && p && u.rel) u.rel(V.tk, p); V.drag = null; return; }
    var a = V.tap; V.tap = null; if (!a || e.type === 'pointercancel' || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 14) return;
    var b = a.b, d = b.dataset, s = V.s, c = V.ctx; if (!b.isConnected && !d.tool) return;
    if (d.close) { closeSheet(); c.sfx('tap'); }
    else if (d.tool) { c.send({ t: 'outil', k: d.tool }); c.sfx('play'); c.vibrate(20); closeSheet(); }
    else if (d.ok) { c.send({ t: 'ok', ph: d.ok, s: s.seg, off: s.rdy && s.rdy.indexOf(c.me) >= 0 ? 1 : 0 }); c.sfx('play'); }
    else if (d.who) { whoSheet(s, d.who); c.sfx('tap'); }
    else if (d.iw) { c.send({ t: 'insp', w: +d.iw }); c.sfx('draw'); }
    else if (d.insp) { c.send({ t: 'insp', p: d.insp }); c.sfx('draw'); closeSheet(); }
    else if (d.say) { c.send({ t: 'dire', p: V.pick, v: +d.say }); c.sfx('play'); closeSheet(); }
    else if (d.v && !s.my) { var i = V.sel.indexOf(d.v); if (i >= 0) V.sel.splice(i, 1); else { V.sel.push(d.v); if (V.sel.length > s.nv) V.sel.shift(); } c.sfx('tap'); voteUI(s); }
    else if (d.vote && !s.my && V.sel.length) { c.send({ t: 'vote', s: s.seg, v: V.sel.slice() }); c.sfx('play'); c.vibrate(30); }
  }

  /* ================================ décor : Canvas 2D ================================ */
  var PAL = {
    montagne: { sky: ['#3E5C9A', '#F2B79B'], far: '#8FA3CF', mid: '#E9F1F7', midS: '#A9BEDA', near: '#3F6B5C', gr: '#EEF4F8', gr2: '#C9D8E6' },
    cote: { sky: ['#2F7FA8', '#FBD79A'], far: '#6FB3C6', mid: '#D98E62', midS: '#B26A4A', near: '#5E8C4A', gr: '#E9CF95', gr2: '#C6A566' },
    desert: { sky: ['#D8663E', '#FBD27E'], far: '#C9704E', mid: '#A8442F', midS: '#7E2F2A', near: '#6E8A48', gr: '#EDB56A', gr2: '#CF8E45' }
  };
  function spark(w) { for (var i = 0; i < 14; i++) V.sparks.push({ w: w, x: Math.random() * 0.6 + 0.2, y: 0, vx: Math.random() * 1.6 - 0.3, vy: -Math.random() * 90 - 30, a: 0 }); }
  function hill(g, w, h, off, step, base, amp, seed, col, shade, sharp) {
    var a = Math.floor(off / step) - 1; g.fillStyle = col; g.beginPath(); g.moveTo(-step, h);
    for (var i = a, x; (x = i * step - off) < w + step * 2; i++) { var r = rnd(i + seed), y = base - amp * (0.35 + 0.65 * r); if (sharp) { g.lineTo(x, base + 6); g.lineTo(x + step * 0.5, y); } else g.quadraticCurveTo(x - step * 0.5, y, x, base - amp * 0.3 * rnd(i + seed + 9)); }
    g.lineTo(w + step, h); g.closePath(); g.fill();
    if (shade) { g.fillStyle = shade; for (i = a; (x = i * step - off) < w + step * 2; i++) { var y2 = base - amp * (0.35 + 0.65 * rnd(i + seed)); g.beginPath(); g.moveTo(x + step * 0.5, y2); g.lineTo(x + step, base + 6); g.lineTo(x + step * 0.62, base + 6); g.lineTo(x + step * 0.54, y2 + (base - y2) * 0.4); g.closePath(); g.fill(); } }
  }
  function rnd(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function mixc(a, b, t) { function p(c, i) { return parseInt(c.substr(1 + i * 2, 2), 16); } var o = '#'; for (var i = 0; i < 3; i++) { var v = Math.round(p(a, i) + (p(b, i) - p(a, i)) * t); o += (v < 16 ? '0' : '') + v.toString(16); } return o; }
  function wheel(g, x, y, r, a) { g.fillStyle = '#E8B24A'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = 1.6; g.beginPath(); for (var i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.moveTo(-r, 0); g.lineTo(r, 0); } g.stroke(); g.restore(); g.fillStyle = '#7A1F2B'; g.beginPath(); g.arc(x, y, r * 0.35, 0, 7); g.fill(); }

  function frame(now) {
    var dt = Math.min(0.05, (now - V.last) / 1000); V.last = now;
    if (V.tk && V.s && V.s.ph === 'route' && $('.tk') && UI[V.tk.k] && UI[V.tk.k].tick) { try { UI[V.tk.k].tick(V.tk, now); } catch (e) {} }
    var cv = V.cv, W = cv.clientWidth, H = cv.clientHeight; if (!W || !H || !V.s) return;
    var dpr = Math.min(2, global.devicePixelRatio || 1); if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var g = V.g, s = V.s, P = PAL[s.line], film = s.ph === 'film' || s.ph === 'fin', go = s.ph === 'route' || (film && !V.crash && !V.arr) ? 1 : 0; if (V.arr) V.arr = Math.min(1, V.arr + dt * 0.55);
    V.spd += (go * 190 - V.spd) * Math.min(1, dt * (V.crash ? 3 : 1.4)); V.off += V.spd * dt; V.shake = Math.max(0, V.shake - dt * 1.1);
    var prog = Math.min(1, (s.seg + (s.ph === 'route' ? s.k : 0)) / s.N), night = Math.max(0, Math.min(1, (prog - 0.35) / 0.5)), tun = s.ph === 'route' && !s.g ? 1 : 0; V.tunnel += (tun - V.tunnel) * Math.min(1, dt * 6);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.save(); if (V.shake > 0) g.translate((Math.random() - 0.5) * 12 * V.shake, (Math.random() - 0.5) * 9 * V.shake);
    // ciel : on part de jour, on arrive de nuit
    var sk = g.createLinearGradient(0, 0, 0, H * 0.8); sk.addColorStop(0, mixc(P.sky[0], '#0F1736', night)); sk.addColorStop(1, mixc(P.sky[1], '#4A3A6E', night)); g.fillStyle = sk; g.fillRect(-12, -12, W + 24, H + 24);
    if (night > 0.3) { g.fillStyle = 'rgba(255,247,226,' + (night * 0.8) + ')'; for (var i = 0; i < 26; i++) g.fillRect(rnd(i) * W, rnd(i + 40) * H * 0.5, 2, 2); }
    g.fillStyle = mixc('#FFE9A8', '#F6F0DA', night); g.beginPath(); g.arc(W * 0.78, H * (0.24 + 0.1 * Math.sin(prog * 3)), H * 0.1, 0, 7); g.fill();
    var nz = function (c) { return mixc(c, '#1B2247', night * 0.62); }, gy = H - 24;
    if (s.line === 'cote') { g.fillStyle = nz(P.far); g.fillRect(-12, H * 0.52, W + 24, H); g.fillStyle = 'rgba(255,255,255,.35)'; for (i = 0; i < 12; i++) { var wx = ((rnd(i) * W * 1.4 - V.off * 0.12) % (W * 1.2) + W * 1.2) % (W * 1.2) - 20; g.fillRect(wx, H * (0.55 + 0.02 * i), 18 + 10 * rnd(i + 3), 2); } var bx = ((W * 0.6 - V.off * 0.08) % (W + 80) + W + 80) % (W + 80) - 40; g.fillStyle = '#FFF7E2'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, H * 0.36); g.lineTo(bx + 20, H * 0.53); g.lineTo(bx, H * 0.53); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#7A1F2B'; g.beginPath(); g.moveTo(bx - 14, H * 0.54); g.lineTo(bx + 24, H * 0.54); g.lineTo(bx + 14, H * 0.6); g.lineTo(bx - 6, H * 0.6); g.closePath(); g.fill(); g.stroke(); }
    else hill(g, W, H, V.off * 0.08, 90, H * 0.66, H * 0.42, 3, nz(P.far), null, s.line === 'montagne');
    hill(g, W, H, V.off * 0.2, s.line === 'cote' ? 170 : 128, H * 0.76, H * (s.line === 'cote' ? 0.26 : 0.46), 21, nz(P.mid), s.line === 'cote' ? null : nz(P.midS), s.line === 'montagne' || s.line === 'desert');
    g.fillStyle = nz(P.gr); g.fillRect(-12, H * 0.74, W + 24, H);
    var st = 64, a = Math.floor(V.off * 0.55 / st) - 1; for (i = a; i * st - V.off * 0.55 < W + 60; i++) { if (rnd(i + 70) < 0.3) continue; prop(g, s.line, i * st - V.off * 0.55 + rnd(i) * 24, H * 0.77, H * (0.14 + 0.08 * rnd(i + 5)), nz(P.near), nz); }
    // voie
    g.fillStyle = nz(P.gr2); g.fillRect(-12, gy - 6, W + 24, 40); g.fillStyle = nz('#6B4A33'); for (var x = -(V.off % 22) - 22; x < W + 22; x += 22) g.fillRect(x, gy + 6, 12, 7); g.fillStyle = INK; g.fillRect(-12, gy + 2, W + 24, 4);
    if (V.arr) station(g, W + 30 - (W * 0.62 + 30) * (1 - Math.pow(1 - V.arr, 3)), gy, H, now);
    train(g, s, W, H, gy, now, dt, night);
    if (V.conf.length) { V.conf.forEach(function (p) { p.y += p.v * dt; g.save(); g.translate(p.x * W, (p.y % 1.1) * H); g.rotate(now / 300 + p.r); g.fillStyle = p.c; g.fillRect(-4, -3, 9, 6); g.restore(); }); }
    if (V.tunnel > 0.02) { g.fillStyle = 'rgba(14,11,28,' + (V.tunnel * 0.72) + ')'; g.fillRect(-12, -12, W + 24, H + 24); }
    g.restore();
  }
  // gare d'arrivée : elle glisse derrière le train pendant qu'il freine
  function station(g, x, gy, H, now) {
    var w = 210, h = Math.min(150, H * 0.55), y = gy - 4 - h; g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round';
    g.fillStyle = '#F6E7C6'; g.fillRect(x, y + h * 0.3, w, h * 0.7); g.strokeRect(x, y + h * 0.3, w, h * 0.7);
    g.fillStyle = '#7A1F2B'; g.beginPath(); g.moveTo(x - 12, y + h * 0.32); g.lineTo(x + 30, y + 4); g.lineTo(x + w - 30, y + 4); g.lineTo(x + w + 12, y + h * 0.32); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#1F4D45'; g.fillRect(x + w / 2 - 22, y - 26, 44, 44); g.strokeRect(x + w / 2 - 22, y - 26, 44, 44); g.fillStyle = '#FFF7E2'; g.beginPath(); g.arc(x + w / 2, y - 4, 15, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + w / 2, y - 14); g.lineTo(x + w / 2, y - 4); g.lineTo(x + w / 2 + 8, y); g.stroke();
    for (var i = 0; i < 4; i++) { g.fillStyle = '#FFE3A0'; rr(g, x + 16 + i * 48, y + h * 0.42, 32, h * 0.28, 12); g.fill(); g.stroke(); }
    for (i = 0; i < 9; i++) { g.fillStyle = ['#E8B24A', '#C5352F', '#5FBF7A'][i % 3]; var fx = x + i * w / 8, fy = y + h * 0.32 + Math.sin(i * Math.PI / 4) * 3 + 3; g.beginPath(); g.moveTo(fx - 9, fy); g.lineTo(fx + 9, fy); g.lineTo(fx + Math.sin(now / 160 + i) * 3, fy + 15); g.closePath(); g.fill(); g.lineWidth = 2; g.stroke(); }
  }
  function prop(g, line, x, y, h, col, nz) {
    g.strokeStyle = INK; g.lineWidth = 2; g.fillStyle = col; g.beginPath();
    if (line === 'montagne') { g.moveTo(x, y - h); g.lineTo(x + h * 0.42, y - h * 0.1); g.lineTo(x - h * 0.42, y - h * 0.1); g.closePath(); g.fill(); g.stroke(); g.fillStyle = nz('#FFFFFF'); g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.2, y - h * 0.57); g.lineTo(x, y - h * 0.66); g.lineTo(x - h * 0.2, y - h * 0.57); g.closePath(); g.fill(); g.stroke(); }
    else if (line === 'cote') { g.arc(x, y - h * 0.5, h * 0.42, 0, 7); g.fill(); g.stroke(); g.fillStyle = nz('#6B4A33'); g.fillRect(x - 2.5, y - h * 0.2, 5, h * 0.24); }
    else { rr(g, x - h * 0.11, y - h, h * 0.22, h, h * 0.1); g.fill(); g.stroke(); rr(g, x + h * 0.11, y - h * 0.72, h * 0.3, h * 0.14, h * 0.06); g.fill(); g.stroke(); rr(g, x + h * 0.27, y - h * 0.92, h * 0.15, h * 0.34, h * 0.07); g.fill(); g.stroke(); }
  }
  function perRow(n, w, h) { var b = 1, bz = 0; for (var p = 1; p <= Math.max(1, n); p++) { var z = Math.min(w / p, h * 1.16 / Math.ceil(n / p)); if (z > bz + 0.5) { bz = z; b = p; } } return b; }
  var COL = ['#7A1F2B', '#C98A1B', '#2F7F6B'];
  function train(g, s, W, H, gy, now, dt, night) {
    var U = (W - 10) / 3, th = Math.min(H * 0.44, U * 0.72), t = now / 1000, crash = V.crash ? Math.min(1, V.crash += dt * 0.9) : 0;
    if (V.crash) crash = Math.min(1, V.crash - 1);
    for (var w = 2; w >= 0; w--) {
      var x = 5 + w * U, bob = V.spd > 20 ? Math.sin(t * 9 + w * 1.7) * 1.3 : 0, y = gy - th - 6 + bob; g.save();
      if (crash > 0) { g.translate(x + U / 2, gy); g.rotate((w % 2 ? 0.34 : -0.3) * crash); g.translate(-x - U / 2, -gy - Math.sin(crash * Math.PI) * 34 + 6 * crash); }
      g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round';
      if (w < 2) { g.beginPath(); g.moveTo(x + U - 9, gy - 14); g.lineTo(x + U + 8, gy - 14); g.lineWidth = 6; g.stroke(); g.lineWidth = 3; }
      var win, i, tail = s.crew.filter(function (c) { return c[1] === w; });
      if (w === 0) { // locomotive, elle avance vers la gauche
        g.fillStyle = '#1F4D45'; rr(g, x + 10, y + th * 0.3, U * 0.48, th * 0.52, 12); g.fill(); g.stroke();
        g.fillStyle = '#E8B24A'; g.fillRect(x + U * 0.2, y + th * 0.3, 6, th * 0.52); g.strokeRect(x + U * 0.2, y + th * 0.3, 6, th * 0.52);
        g.fillStyle = INK; g.beginPath(); g.moveTo(x + 17, y + th * 0.3); g.lineTo(x + 13, y - 3); g.lineTo(x + 35, y - 3); g.lineTo(x + 31, y + th * 0.3); g.closePath(); g.fill();
        g.fillStyle = '#E8B24A'; g.beginPath(); g.arc(x + U * 0.36, y + th * 0.3, 8, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#FFE9A8'; g.beginPath(); g.arc(x + 8, y + th * 0.48, 7, 0, 7); g.fill(); g.stroke();
        if (night > 0.35 || V.tunnel > 0.3) { var lg = g.createLinearGradient(x, 0, x - 70, 0); lg.addColorStop(0, 'rgba(255,233,168,.6)'); lg.addColorStop(1, 'rgba(255,233,168,0)'); g.fillStyle = lg; g.beginPath(); g.moveTo(x + 4, y + th * 0.45); g.lineTo(x - 70, y + th * 0.2); g.lineTo(x - 70, y + th); g.closePath(); g.fill(); }
        g.fillStyle = COL[0]; rr(g, x + U * 0.44, y, U * 0.54 - 6, th * 0.88, 6); g.fill(); g.stroke(); g.fillStyle = '#1E1A3A'; rr(g, x + U * 0.41, y - 6, U * 0.6 - 4, 9, 4); g.fill();
        win = [x + U * 0.44 + 6, y + 8, U * 0.54 - 18, th * 0.56];
        g.fillStyle = '#7A1F2B'; g.beginPath(); g.moveTo(x + 8, gy - 12); g.lineTo(x - 2, gy + 2); g.lineTo(x + 22, gy + 2); g.lineTo(x + 22, gy - 12); g.closePath(); g.fill(); g.stroke();
      } else { g.fillStyle = COL[w]; rr(g, x + 3, y + 2, U - 12, th * 0.86, 8); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,247,226,.85)'; g.fillRect(x + 5, y + th * 0.7, U - 16, 4); g.fillStyle = '#1E1A3A'; rr(g, x, y - 5, U - 6, 10, 5); g.fill(); win = [x + 10, y + 11, U - 26, th * 0.52]; }
      g.fillStyle = night > 0.35 || V.tunnel > 0.3 ? '#FFE3A0' : '#CFE6EA'; rr(g, win[0], win[1], win[2], win[3], 6); g.fill(); g.lineWidth = 2.5; g.stroke();
      // passagers à la fenêtre : on voit qui travaille où
      var n = tail.length, per = perRow(n, win[2], win[3]), rows = Math.ceil(n / per), z = Math.min(win[2] / per, win[3] / rows * 1.16, 64); g.save(); rr(g, win[0], win[1], win[2], win[3], 6); g.clip();
      tail.forEach(function (c, i) {
        var r = Math.floor(i / per), inr = Math.min(per, n - r * per), cx = win[0] + win[2] / 2 + ((i % per) - (inr - 1) / 2) * Math.min(win[2] / per, z * 1.02), cy = win[1] + win[3] - (rows - r - 0.5) * (win[3] / rows) + Math.abs(Math.sin(t * 5 + i * 2 + w)) * -2, im = img(c[0]); g.globalAlpha = c[3] ? 0.45 : 1;
        if (c[0] === V.ctx.me) { g.fillStyle = 'rgba(255,210,63,.95)'; g.beginPath(); g.arc(cx, cy, z * 0.5, 0, 7); g.fill(); }
        if (im.complete && im.naturalWidth) g.drawImage(im, cx - z / 2, cy - z / 2, z, z); g.globalAlpha = 1;
        if (c[2]) { g.strokeStyle = INK; g.lineWidth = 2; for (var b = -1; b <= 1; b++) { g.beginPath(); g.moveTo(cx + b * z * 0.3, cy - z / 2); g.lineTo(cx + b * z * 0.3, cy + z / 2); g.stroke(); } }
      }); g.restore(); g.strokeStyle = INK; g.lineWidth = 2.5;
      var nw = w === 0 ? 3 : 2, R = Math.min(11, th * 0.17); for (i = 0; i < nw; i++) wheel(g, x + (w === 0 ? U * (0.2 + i * 0.29) : U * (0.2 + i * 0.52)), gy - R + 3, R, -V.off / R);
      g.restore();
      if (s.g && s.g[w] < 25 && s.ph === 'route' && Math.random() < 0.25) V.puffs.push({ x: x + U * 0.6, y: y, a: 0, dark: 1 });
    }
    if (V.spd > 15 && Math.random() < dt * 9) V.puffs.push({ x: 5 + 24, y: gy - th - 14, a: 0 });
    V.puffs = V.puffs.filter(function (p) { p.a += dt; return p.a < (p.plus ? 1 : 1.5); });
    V.puffs.forEach(function (p) {
      if (p.plus) { g.globalAlpha = 1 - p.a; g.fillStyle = p.c ? '#FFD23F' : '#FFF7E2'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); var X = 5 + (p.w + 0.5) * U, Y = gy - th - 10 - p.a * 24; g.moveTo(X - 9, Y); g.lineTo(X - 2, Y + 7); g.lineTo(X + 10, Y - 7); g.lineWidth = 8; g.stroke(); g.strokeStyle = g.fillStyle; g.lineWidth = 4; g.stroke(); g.globalAlpha = 1; return; }
      g.globalAlpha = Math.max(0, 0.75 - p.a * 0.5); g.fillStyle = p.dark ? '#4A4058' : '#FFF7E2'; g.beginPath(); g.arc(p.x + p.a * (30 + V.spd * 0.35), p.y - p.a * 20, 6 + p.a * 13, 0, 7); g.fill(); g.globalAlpha = 1;
    });
    V.sparks = V.sparks.filter(function (p) { p.a += dt; p.vy += 260 * dt; p.y += p.vy * dt; return p.a < 0.9; }); g.fillStyle = '#FFD23F'; V.sparks.forEach(function (p) { g.fillRect(5 + (p.w + p.x + p.vx * p.a) * U, gy - 14 + p.y, 4, 4); });
  }

  global.SaboteurView = { mount: mount, render: render, unmount: unmount };
})(typeof window !== 'undefined' ? window : globalThis);
