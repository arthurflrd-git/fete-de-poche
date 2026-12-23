/* Grand Thune City — sons synthétisés (WebAudio), aucun fichier. Désactivables. */
var BetonAudio = (function () {
  'use strict';
  var ac = null, master = null, on = true, siren = null, engine = null, noiseBuf = null;
  function ctx() {
    if (ac) return ac;
    try {
      var A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
      ac = new A(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate);
      var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
    return ac;
  }
  function unlock() { var c = ctx(); if (c && c.state === 'suspended') c.resume(); }
  function setOn(v) { on = !!v; if (!on) { stopLoops(); } }
  function tone(f, t0, dur, type, vol, f2) {
    var c = ctx(); if (!c || !on) return;
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + (t0 || 0);
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(t0, dur, vol, freq, q) {
    var c = ctx(); if (!c || !on) return;
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + (t0 || 0);
    s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq || 1200; f.Q.value = q || 1;
    g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  }
  var last = {};
  function play(name) {
    if (!on) return;
    var now = Date.now(); if (last[name] && now - last[name] < 45) return; last[name] = now;
    switch (name) {
      case 'click': tone(660, 0, 0.06, 'square', 0.08); break;
      case 'place': tone(320, 0, 0.05, 'square', 0.12); tone(480, 0.04, 0.06, 'square', 0.1); break;
      case 'remove': tone(300, 0, 0.12, 'sawtooth', 0.1, 120); break;
      case 'error': tone(140, 0, 0.18, 'square', 0.12); break;
      case 'coin': tone(988, 0, 0.07, 'square', 0.1); tone(1319, 0.06, 0.12, 'square', 0.1); break;
      case 'buy': [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.07, 0.14, 'square', 0.12); }); break;
      case 'level': [392, 523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, i * 0.08, 0.16, 'triangle', 0.2); }); break;
      case 'research': [659, 880, 1175].forEach(function (f, i) { tone(f, i * 0.09, 0.18, 'triangle', 0.18); }); break;
      case 'punch': noise(0, 0.09, 0.4, 600); tone(110, 0, 0.08, 'sine', 0.3, 60); break;
      case 'shot': noise(0, 0.12, 0.45, 2600); tone(180, 0, 0.1, 'square', 0.15, 60); break;
      case 'copshot': noise(0, 0.1, 0.25, 2000); break;
      case 'crash': noise(0, 0.3, 0.5, 900); tone(90, 0, 0.25, 'sawtooth', 0.2, 40); break;
      case 'boom': noise(0, 0.8, 0.7, 500); tone(70, 0, 0.6, 'sine', 0.5, 30); break;
      case 'door': tone(220, 0, 0.06, 'square', 0.1); tone(160, 0.07, 0.08, 'square', 0.1); break;
      case 'horn': tone(392, 0, 0.3, 'square', 0.12); tone(494, 0, 0.3, 'square', 0.1); break;
      case 'star': tone(880, 0, 0.12, 'square', 0.14); tone(660, 0.12, 0.12, 'square', 0.14); break;
      case 'clear': [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, i * 0.06, 0.12, 'triangle', 0.15); }); break;
      case 'bad': tone(330, 0, 0.2, 'sawtooth', 0.15, 160); tone(220, 0.18, 0.3, 'sawtooth', 0.15, 90); break;
      case 'empty': tone(1200, 0, 0.03, 'square', 0.08); break;
      case 'swing': noise(0, 0.08, 0.15, 3000); break;
      case 'mission': [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.09, 0.2, 'triangle', 0.18); }); tone(262, 0, 0.5, 'sawtooth', 0.08); break;
      case 'fail': [392, 330, 262, 196].forEach(function (f, i) { tone(f, i * 0.14, 0.24, 'sawtooth', 0.12); }); break;
      case 'checkpoint': tone(1047, 0, 0.08, 'square', 0.12); tone(1568, 0.07, 0.12, 'square', 0.12); break;
      case 'nitro': noise(0, 0.5, 0.35, 4000); tone(200, 0, 0.5, 'sawtooth', 0.1, 600); break;
      case 'alert': tone(880, 0, 0.1, 'square', 0.15); tone(1175, 0.1, 0.1, 'square', 0.15); tone(880, 0.2, 0.1, 'square', 0.15); break;
      case 'tower': tone(600, 0, 0.05, 'square', 0.06, 900); break;
    }
  }
  /* Boucles : sirène (selon les étoiles) et moteur (selon la vitesse). */
  function loops(starsN, carSpeed, inCar) {
    var c = ctx(); if (!c || !on) return;
    if (starsN > 0) {
      if (!siren) {
        var o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
        o.type = 'square'; o.frequency.value = 700; l.type = 'square'; l.frequency.value = 1.6; lg.gain.value = 160;
        l.connect(lg); lg.connect(o.frequency); g.gain.value = 0; o.connect(g); g.connect(master); o.start(); l.start();
        siren = { o: o, g: g, l: l };
      }
      siren.g.gain.setTargetAtTime(0.018 + starsN * 0.006, c.currentTime, 0.3);
    } else if (siren) { siren.g.gain.setTargetAtTime(0, c.currentTime, 0.3); }
    if (inCar) {
      if (!engine) {
        var e = c.createOscillator(), eg = c.createGain(), ef = c.createBiquadFilter();
        e.type = 'sawtooth'; ef.type = 'lowpass'; ef.frequency.value = 500; eg.gain.value = 0;
        e.connect(ef); ef.connect(eg); eg.connect(master); e.start();
        engine = { o: e, g: eg };
      }
      engine.o.frequency.setTargetAtTime(45 + Math.abs(carSpeed) * 0.35, c.currentTime, 0.08);
      engine.g.gain.setTargetAtTime(0.05, c.currentTime, 0.1);
    } else if (engine) engine.g.gain.setTargetAtTime(0, c.currentTime, 0.1);
    radioTick(inCar);
  }
  /* ---------- radio : 3 stations générées en direct (aucun fichier) ---------- */
  var STATIONS = [
    { id: 'thune', n: 'Thune FM', d: 'Synthpop néon 24h/24', bpm: 108, col: '#FF3D8B',
      prog: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], scale: [0, 3, 5, 7, 10] },
    { id: 'mouette', n: 'Radio Mouette', d: 'Reggae de plage et chill', bpm: 78, col: '#3DFFA2',
      prog: [[55, 59, 62], [60, 64, 67], [62, 66, 69], [60, 64, 67]], scale: [0, 2, 4, 7, 9] },
    { id: 'beton', n: 'Béton 8-Bit', d: 'Chiptune pour conducteurs nerveux', bpm: 140, col: '#5EF0FF',
      prog: [[52, 55, 59], [48, 52, 55], [50, 53, 57], [47, 50, 54]], scale: [0, 3, 5, 7, 10, 12] }
  ];
  var ADS = [
    'PUB · Pizzeria Bella Néon : la pizza qui brille dans le noir. Garantie presque sans danger.',
    'PUB · Assurances Mollet & Fils : on vous assure… de faire de notre mieux.',
    'PUB · Carbu+ : le plein de bonne humeur, l\u2019essence en option.',
    'PUB · LaguneTech Phone 12 : maintenant avec un deuxième bouton.',
    'PUB · Salon Tropical : bronzé en 5 minutes, orange en 10.',
    'PUB · Mouettes Transport : on livre partout. Même là où vous ne voulez pas.',
    'PUB · Ribaud Customs : si ça roule, on peut le peindre en rose.',
    'PUB · Dorval Immobilier : la colline, c\u2019est pour les gagnants. Et pour le Baron.',
    'INFO TRAFIC · Bouchon de mouettes sur le périphérique nord. Klaxonnez gentiment.',
    'MÉTÉO · Soleil sur le port, chance de pluie de billets sur la colline.'
  ];
  var radio = { i: -1, g: null, next: 0, step: 0, bar: 0, seed: 1, ad: 0 };
  function rgain() { var c = ctx(); if (!c) return null; if (!radio.g) { radio.g = c.createGain(); radio.g.gain.value = 0; radio.g.connect(master); } return radio.g; }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function rn(n) { radio.seed = (radio.seed * 1103515245 + 12345) & 0x7fffffff; return radio.seed % n; }
  function rtone(f, t, dur, type, vol, dest, f2) {
    var c = ac, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  function rnoise(t, dur, vol, freq, dest, hp) {
    var c = ac, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; f.type = hp ? 'highpass' : 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.05);
  }
  function schedStep(S, t, k, dest) {
    var spb = 60 / S.bpm / 4, chord = S.prog[radio.bar % 4], root = chord[0], j;
    if (S.id === 'thune') {
      if (k % 4 === 0) rtone(110, t, 0.18, 'sine', 0.5, dest, 40);
      if (k % 8 === 4) rnoise(t, 0.16, 0.25, 1800, dest);
      if (k % 2 === 1) rnoise(t, 0.04, 0.08, 7000, dest, true);
      if (k % 2 === 0) rtone(mtof(root - 24), t, spb * 1.8, 'sawtooth', 0.07, dest);
      if (k === 0) for (j = 0; j < 3; j++) rtone(mtof(chord[j]), t, spb * 15, 'triangle', 0.035, dest);
      rtone(mtof(chord[k % 3] + 12 * (k % 8 < 4 ? 1 : 0)), t, spb * 0.9, 'square', 0.018, dest);
      if (radio.bar % 2 && k % 4 === 2 && rn(3) === 0) rtone(mtof(root + 12 + S.scale[rn(S.scale.length)]), t, spb * 3, 'triangle', 0.05, dest);
    } else if (S.id === 'mouette') {
      if (k === 0 || k === 10) rtone(mtof(root - 24), t, spb * 3.5, 'sine', 0.22, dest);
      if (k === 6) rtone(mtof(root - 17), t, spb * 2, 'sine', 0.18, dest);
      if (k % 4 === 2) for (j = 0; j < 3; j++) rtone(mtof(chord[j] + 12), t, spb * 0.6, 'square', 0.02, dest);
      if (k === 8) rtone(150, t, 0.14, 'sine', 0.35, dest, 60);
      if (k % 2 === 0) rnoise(t, 0.03, 0.05, 6000, dest, true);
      if (k % 4 === 0 && rn(2) === 0) rtone(mtof(root + 12 + S.scale[rn(S.scale.length)]), t, spb * 2.5, 'triangle', 0.045, dest);
    } else {
      if (k % 4 === 0) rnoise(t, 0.07, 0.22, 400, dest);
      if (k % 8 === 4) rnoise(t, 0.09, 0.18, 3000, dest);
      rtone(mtof(root - 12 + (k % 2 ? 12 : 0)), t, spb * 0.8, 'triangle', 0.08, dest);
      if (k % 2 === 0) { var nt = rn(4) ? root + 12 + S.scale[rn(S.scale.length)] : 0; if (nt) rtone(mtof(nt), t, spb * 1.6, 'square', 0.035, dest); }
      if (k % 4 === 1) rtone(mtof(chord[(k >> 2) % 3] + 24), t, spb * 0.5, 'square', 0.015, dest);
    }
  }
  function jingle(t, dest) { [72, 76, 79, 84].forEach(function (m, i) { rtone(mtof(m), t + i * 0.12, 0.22, 'triangle', 0.08, dest); }); }
  function radioTick(inCar) {
    var c = ctx(); if (!c || !on) return;
    var g = rgain(); if (!g) return;
    var want = inCar && radio.i >= 0 ? 0.55 : 0;
    g.gain.setTargetAtTime(want, c.currentTime, 0.25);
    if (radio.i < 0 || !inCar) { radio.next = 0; return; }
    var S = STATIONS[radio.i], spb = 60 / S.bpm / 4;
    if (radio.next < c.currentTime) { radio.next = c.currentTime + 0.05; radio.step = 0; }
    while (radio.next < c.currentTime + 0.25) {
      if (radio.step === 0 && radio.bar % 16 === 15) jingle(radio.next, g);
      else schedStep(S, radio.next, radio.step, g);
      radio.next += spb; radio.step++;
      if (radio.step >= 16) { radio.step = 0; radio.bar++; if (radio.bar % 16 === 0) radio.ad++; }
    }
  }
  function radioNext() { radio.i = radio.i + 1 >= STATIONS.length ? -1 : radio.i + 1; radio.bar = 0; radio.step = 0; radio.seed = 7 + radio.i * 31; radio.next = 0; return radio.i < 0 ? null : STATIONS[radio.i]; }
  function radioSet(i) { radio.i = i; radio.seed = 7 + i * 31; radio.next = 0; }
  function radioInfo() { return radio.i < 0 ? null : { st: STATIONS[radio.i], ad: ADS[(radio.ad + radio.i * 3) % ADS.length], bar: radio.bar }; }
  function thunder() { noise(0, 1.4, 0.5, 260); noise(0.1, 0.9, 0.35, 120); }
  function stopLoops() {
    if (!ac) return;
    if (siren) siren.g.gain.setTargetAtTime(0, ac.currentTime, 0.05);
    if (engine) engine.g.gain.setTargetAtTime(0, ac.currentTime, 0.05);
    if (radio.g) radio.g.gain.setTargetAtTime(0, ac.currentTime, 0.05);
  }
  return { STATIONS: STATIONS, radioNext: radioNext, radioSet: radioSet, radioInfo: radioInfo, thunder: thunder, unlock: unlock, play: play, setOn: setOn, loops: loops, stopLoops: stopLoops, isOn: function () { return on; } };
})();
