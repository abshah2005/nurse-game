// Web Audio engine: synthesized SFX, positional sound, layered music driven by intensity.
// Everything here works with no audio files. Voice notes / meme clips are added by voices.js.

export function createAudio(settings) {
  const A = { ready: false, intensity: 0 };
  let ctx = null, master, music, sfx, voice, noiseBuf;

  A.unlock = () => {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ctx = new C();
      master = ctx.createGain(); master.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      comp.connect(master);
      music = ctx.createGain(); sfx = ctx.createGain(); voice = ctx.createGain();
      for (const g of [music, sfx, voice]) g.connect(comp);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      A.ctx = ctx; A.voiceBus = voice; A.sfxBus = sfx;
      buildNurseBus(); buildMusic(); buildLoops();
      A.ready = true;
      A.setVolumes();
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  A.setVolumes = () => {
    if (!ctx) return;
    const v = settings.volume;
    master.gain.value = v.master; music.gain.value = v.music * 0.6; sfx.gain.value = v.sfx; voice.gain.value = v.voice * 1.4;
  };

  // ---------------------------------------------------------------- building blocks
  const now = () => ctx.currentTime;
  function env(g, t, a, peak, d, end = 0.0001) {
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d);
  }
  function out(dest, pos) {
    if (!pos) return dest;
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = 1.3; p.maxDistance = 40;
    p.positionX.value = pos[0]; p.positionY.value = pos[1] ?? 1; p.positionZ.value = pos[2];
    p.connect(dest);
    return p;
  }
  function tone(type, f0, f1, t, dur, vol, dest, a = 0.005) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, a, vol, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + a + dur + 0.05);
    return o;
  }
  function noise(t, dur, vol, dest, type = 'lowpass', f = 800, q = 0.7, f1, a = 0.003) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, a, vol, dur);
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + a + dur + 0.05);
  }
  const thud = (t, f, vol, dest, dur = 0.22) => { tone('sine', f * 1.6, f * 0.6, t, dur, vol, dest); noise(t, dur * 0.5, vol * 0.5, dest, 'lowpass', 300); };

  // ---------------------------------------------------------------- her bus (follows her, muffled through walls)
  function buildNurseBus() {
    // her footsteps & effects: in → lowpass (walls) → 3D panner → sfx
    A.nursePan = out(sfx, [0, 1.4, 0]);
    A.nurseFilter = ctx.createBiquadFilter(); A.nurseFilter.type = 'lowpass'; A.nurseFilter.frequency.value = 12000;
    A.nurseFilter.connect(A.nursePan);
    A.nurseIn = ctx.createGain(); A.nurseIn.connect(A.nurseFilter);
    // her voice: in → lowpass → 3D panner → voice
    A.nurseVoicePan = out(voice, [0, 1.5, 0]);
    A.voiceFilter = ctx.createBiquadFilter(); A.voiceFilter.type = 'lowpass'; A.voiceFilter.frequency.value = 12000;
    A.voiceFilter.connect(A.nurseVoicePan);
    A.nurseVoice = ctx.createGain(); A.nurseVoice.connect(A.voiceFilter);
  }
  A.updateListener = (cam, nurse, clear) => {
    if (!ctx) return;
    const L = ctx.listener, p = cam.position, t = now();
    const f = cam.getWorldDirection(A._v || (A._v = cam.position.clone()));
    if (L.positionX) {
      L.positionX.setTargetAtTime(p.x, t, 0.02); L.positionY.setTargetAtTime(p.y, t, 0.02); L.positionZ.setTargetAtTime(p.z, t, 0.02);
      L.forwardX.setTargetAtTime(f.x, t, 0.02); L.forwardY.setTargetAtTime(f.y, t, 0.02); L.forwardZ.setTargetAtTime(f.z, t, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    if (nurse) {
      for (const pn of [A.nursePan, A.nurseVoicePan, A.snorePan]) if (pn) { pn.positionX.setTargetAtTime(nurse.x, t, 0.03); pn.positionZ.setTargetAtTime(nurse.z, t, 0.03); }
      const cut = clear ? 12000 : 900;
      A.nurseFilter.frequency.setTargetAtTime(cut, t, 0.15);
      A.voiceFilter.frequency.setTargetAtTime(clear ? 12000 : 1400, t, 0.15);
    }
  };

  // ---------------------------------------------------------------- sound effects
  const S = {};
  S.stomp = (heavy = 1, squeak = false) => {
    const t = now(), d = A.nurseIn;
    thud(t, 52, 0.7 * heavy, d, 0.28);
    noise(t, 0.08, 0.15 * heavy, d, 'bandpass', 180, 2);
    if (squeak) { const o = tone('triangle', 1900 + Math.random() * 600, 2600, t + 0.03, 0.07, 0.07, d); o.detune.setValueAtTime(0, t); }
    if (Math.random() < 0.15) tone('sawtooth', 110, 90, t + 0.05, 0.25, 0.03, d, 0.05); // floor creak
  };
  S.step = (pos, kind = 'walk') => {
    const t = now(), v = kind === 'run' ? 0.25 : kind === 'crouch' ? 0.05 : 0.12;
    thud(t, kind === 'run' ? 110 : 140, v, sfx, 0.12);
    if (kind === 'run' && Math.random() < 0.25) tone('triangle', 2400, 3200, t + 0.02, 0.05, 0.04, sfx); // sneaker squeak
  };
  S.boing = () => { const t = now(), o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.5);
    lfo.frequency.setValueAtTime(18, t); lfo.frequency.linearRampToValueAtTime(6, t + 0.9); lg.gain.setValueAtTime(90, t); lg.gain.exponentialRampToValueAtTime(5, t + 0.9);
    lfo.connect(lg); lg.connect(o.frequency); env(g, t, 0.01, 0.35, 0.9); o.connect(g); g.connect(A.nurseIn); o.start(t); lfo.start(t); o.stop(t + 1); lfo.stop(t + 1); };
  S.hipcheck = () => { const t = now(); thud(t, 45, 1, sfx, 0.5); noise(t, 0.3, 0.4, sfx, 'lowpass', 600); };
  S.door = (pos, fast) => { const t = now(), d = out(sfx, pos);
    const o = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 8;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(95, t + 0.5);
    bp.frequency.setValueAtTime(700, t); bp.frequency.linearRampToValueAtTime(1300, t + 0.5);
    env(g, t, 0.05, fast ? 0.05 : 0.08, 0.5); o.connect(bp); bp.connect(g); g.connect(d); o.start(t); o.stop(t + 0.6);
    if (fast) thud(t + 0.05, 70, 0.5, d, 0.3); };
  S.clank = (pos) => { const t = now(), d = out(sfx, pos); for (const f of [523, 1187, 1731, 2410]) tone('triangle', f, f * 0.98, t, 0.35, 0.06, d); noise(t, 0.05, 0.2, d, 'highpass', 2000); };
  S.rustle = (pos) => { const t = now(); noise(t, 0.4, 0.15, out(sfx, pos), 'bandpass', 2500, 0.8, 1500, 0.05); };
  S.beep = (pos, f = 1000, dur = 0.08, vol = 0.05) => tone('sine', f, null, now(), dur, vol, out(sfx, pos));
  S.ding = (pos) => { const t = now(), d = out(sfx, pos); tone('sine', 1318, null, t, 1.1, 0.12, d); tone('sine', 2636, null, t, 0.6, 0.04, d); tone('sine', 1046, null, t + 0.45, 1.3, 0.12, d); };
  S.chime = () => { const t = now(); [880, 1320, 1760].forEach((f, i) => tone('triangle', f, null, t + i * 0.06, 0.25, 0.09, sfx)); };
  S.success = () => { const t = now(); [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, null, t + i * 0.08, 0.35, 0.1, sfx)); };
  S.fail = () => { const t = now(); tone('square', 110, 100, t, 0.3, 0.08, sfx); };
  S.click = () => tone('square', 1800, 1200, now(), 0.03, 0.03, sfx);
  S.splash = (pos) => { const t = now(), d = out(sfx, pos); noise(t, 0.5, 0.35, d, 'bandpass', 1800, 1.2, 400, 0.01); };
  S.plop = (pos) => { const t = now(), d = out(sfx, pos); tone('sine', 320, 110, t, 0.15, 0.25, d); noise(t, 0.08, 0.15, d, 'lowpass', 900); };
  S.pssht = () => { const t = now(); noise(t, 0.45, 0.18, sfx, 'highpass', 3500, 0.7, 6000, 0.01); };
  S.slipSqueak = (pos) => { const t = now(), d = pos ? out(sfx, pos) : sfx; tone('triangle', 900, 2600, t, 0.25, 0.12, d); thud(t + 0.3, 60, 0.8, d, 0.4); };
  S.gasp = () => { const t = now(); noise(t, 0.5, 0.25, sfx, 'bandpass', 1400, 1.5, 900, 0.04); };
  S.clockPunch = (pos) => { const t = now(), d = out(sfx, pos); thud(t, 200, 0.4, d, 0.1); tone('square', 2200, 1800, t + 0.12, 0.04, 0.08, d); thud(t + 0.18, 120, 0.5, d, 0.15); };
  S.buzz = (pos) => { const t = now(), d = out(sfx, pos); tone('square', 190, null, t, 0.5, 0.06, d); tone('sine', 1568, null, t + 0.55, 0.6, 0.1, d); };
  S.boom = () => { const t = now(); const o = tone('sine', 90, 38, t, 1.6, 0.9, sfx, 0.005); noise(t, 0.4, 0.5, sfx, 'lowpass', 400); tone('sawtooth', 55, 30, t, 1.2, 0.15, sfx); return o; };
  S.zap = (pos) => { const t = now(), d = out(sfx, pos); noise(t, 0.35, 0.4, d, 'highpass', 2500); tone('square', 60, 50, t, 0.35, 0.15, d); thud(t, 80, 0.5, d, 0.2); };
  S.stamp = () => thud(now(), 90, 0.7, sfx, 0.25);
  S.win = () => { const t = now(); [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone('triangle', f, null, t + i * 0.11, 0.4, 0.1, sfx)); };
  S.run = () => { const t = now(); tone('sawtooth', 220, 440, t, 0.25, 0.08, sfx); tone('sawtooth', 330, 660, t + 0.05, 0.25, 0.06, sfx); };
  // formant voice fallbacks (used when no voice note is recorded)
  function formant(t, f0, f1, dur, vol, formants, dest) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 6; vg.gain.value = f0 * 0.03; vib.connect(vg); vg.connect(o.frequency);
    const g = ctx.createGain(); env(g, t, 0.03, vol, dur);
    for (const [f, q, a] of formants) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const ga = ctx.createGain(); ga.gain.value = a; o.connect(bp); bp.connect(ga); ga.connect(g); }
    g.connect(dest); o.start(t); vib.start(t); o.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
  }
  S.grunt = (kind = 'shout') => {
    const t = now(), d = A.nurseVoice;
    if (kind === 'shout') { formant(t, 260, 190, 0.45, 0.5, [[750, 6, 1], [1200, 8, 0.6], [2600, 10, 0.2]], d); formant(t + 0.5, 300, 210, 0.35, 0.4, [[650, 6, 1], [1100, 8, 0.6]], d); }
    else if (kind === 'huh') formant(t, 200, 260, 0.35, 0.35, [[500, 6, 1], [1500, 8, 0.4]], d);
    else if (kind === 'ow') formant(t, 340, 180, 0.6, 0.5, [[600, 5, 1], [1000, 7, 0.6]], d);
    else formant(t, 170, 140, 0.5, 0.25, [[450, 6, 1], [1000, 8, 0.3]], d); // grumble
  };
  S.kidScream = (pos) => { const t = now(), d = out(sfx, pos); formant(t, 700, 850, 1.4, 0.35, [[1100, 5, 1], [2400, 8, 0.6], [3500, 10, 0.3]], d); noise(t, 1.2, 0.05, d, 'bandpass', 3000, 2); };
  S.playerScream = () => { const t = now(); formant(t, 420, 650, 0.9, 0.35, [[900, 5, 1], [1700, 7, 0.6], [3000, 9, 0.2]], sfx); };
  A.sfx = S;
  A.positional = (pos, bus) => out(bus === 'voice' ? voice : sfx, pos);
  A.play = (name, ...args) => { if (!A.ready) return; try { S[name]?.(...args); } catch (e) { console.warn(e); } };

  // ---------------------------------------------------------------- loops: hum, monitors, snoring, heartbeat
  function buildLoops() {
    // fluorescent hum
    const hum = ctx.createOscillator(), hg = ctx.createGain(), hf = ctx.createBiquadFilter();
    hum.type = 'sawtooth'; hum.frequency.value = 100; hf.type = 'lowpass'; hf.frequency.value = 400; hg.gain.value = 0.012;
    hum.connect(hf); hf.connect(hg); hg.connect(sfx); hum.start();
    A.humGain = hg;
    // snoring (positional, off until she sleeps)
    A.snorePan = out(sfx, [0, 0.3, 0]);
    A.snoreGain = ctx.createGain(); A.snoreGain.gain.value = 0; A.snoreGain.connect(A.snorePan);
    const sn = ctx.createBufferSource(); sn.buffer = noiseBuf; sn.loop = true;
    const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 220; sf.Q.value = 3;
    const sAmp = ctx.createGain(); sAmp.gain.value = 0;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.35; lg.gain.value = 0.6;
    lfo.connect(lg); lg.connect(sAmp.gain);
    sn.connect(sf); sf.connect(sAmp); sAmp.connect(A.snoreGain); sn.start(); lfo.start();
  }
  A.setSnore = (on) => { if (A.ready) A.snoreGain.gain.setTargetAtTime(on ? 1.2 : 0, now(), 0.3); };
  let hbNext = 0;
  A.heartbeat = (rate, vol) => { // rate in bpm, called every frame
    if (!A.ready || vol < 0.02) return;
    const t = now();
    if (t < hbNext) return;
    hbNext = t + 60 / rate;
    tone('sine', 62, 40, t, 0.12, 0.35 * vol, sfx, 0.01);
    tone('sine', 55, 38, t + 0.18, 0.12, 0.25 * vol, sfx, 0.01);
  };

  // ---------------------------------------------------------------- music: ambient + tension + chase layers
  function buildMusic() {
    A.layers = {};
    const mk = () => { const g = ctx.createGain(); g.gain.value = 0; g.connect(music); return g; };
    // ambient drone
    const amb = mk(); A.layers.amb = amb;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.connect(amb);
    for (const f of [55, 55.6, 82.4]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.08; o.connect(g); g.connect(lp); o.start(); }
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 120; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    // tension: high dissonant cluster
    const ten = mk(); A.layers.ten = ten;
    for (const f of [880, 932, 1245]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.025; const tr = ctx.createOscillator(), tg = ctx.createGain(); tr.frequency.value = 5 + Math.random() * 2; tg.gain.value = 0.015; tr.connect(tg); tg.connect(g.gain); o.connect(g); g.connect(ten); o.start(); tr.start(); }
    // pulse + chase drums: scheduled
    A.layers.pulse = mk(); A.layers.chase = mk();
    let next = 0, beat = 0;
    const bass = [55, 55, 65.4, 55, 73.4, 55, 65.4, 49];
    A.schedule = () => {
      const t = now();
      if (next < t) next = t + 0.05;
      const bpm = 150, spb = 60 / bpm / 2; // eighth notes
      while (next < t + 0.2) {
        const b = beat % 16;
        // pulse layer: heartbeat-ish low thump on 1 and 9
        if (b % 8 === 0) tone('sine', 70, 45, next, 0.2, 0.5, A.layers.pulse, 0.005);
        // chase layer: kick / snare / hats / bass
        const ch = A.layers.chase;
        if (b % 4 === 0) tone('sine', 120, 45, next, 0.18, 0.7, ch, 0.003);
        if (b % 8 === 4) noise(next, 0.14, 0.35, ch, 'bandpass', 1800, 0.8);
        noise(next, 0.03, b % 2 ? 0.05 : 0.09, ch, 'highpass', 7000);
        tone('square', bass[(beat >> 1) % 8], null, next, spb * 0.9, 0.06, ch, 0.005);
        next += spb; beat++;
      }
    };
  }
  A.update = (dt, intensity, opts = {}) => {
    if (!A.ready) return;
    A.intensity = intensity;
    const t = now(), L = A.layers, k = intensity;
    L.amb.gain.setTargetAtTime(0.9 - k * 0.5, t, 0.5);
    L.ten.gain.setTargetAtTime(Math.max(0, (k - 0.25) * 1.4), t, 0.4);
    L.pulse.gain.setTargetAtTime(k > 0.3 && k < 0.8 ? 0.6 : k >= 0.8 ? 0.3 : 0, t, 0.3);
    L.chase.gain.setTargetAtTime(k >= 0.7 ? 0.8 : 0, t, k >= 0.7 ? 0.05 : 0.8);
    A.schedule();
    A.heartbeat(60 + k * 95, settings.volume.heartbeat === false ? 0 : Math.max(0, (k - 0.2) * 1.2));
  };
  return A;
}
