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
  }
  function stopLoops() {
    if (!ac) return;
    if (siren) siren.g.gain.setTargetAtTime(0, ac.currentTime, 0.05);
    if (engine) engine.g.gain.setTargetAtTime(0, ac.currentTime, 0.05);
  }
  return { unlock: unlock, play: play, setOn: setOn, loops: loops, stopLoops: stopLoops, isOn: function () { return on; } };
})();
