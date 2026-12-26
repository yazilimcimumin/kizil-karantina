// Full Web Audio API procedural sound synthesizer — zero external audio files.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.ambientStarted = false;
    this.heartbeatTimer = 0;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.muted = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.65;
    this.master.connect(this.ctx.destination);

    // Pre-generate 2 seconds of white noise buffer for gunshots, impacts, smoke, hiss
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.startAmbient();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.05);
    }
  }

  startAmbient() {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;
    const now = this.ctx.currentTime;

    // Deep ominous bunker drone
    const drone = this.ctx.createOscillator();
    drone.type = 'sawtooth';
    drone.frequency.setValueAtTime(42, now);
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(95, now);
    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(0.08, now);
    drone.connect(droneFilter).connect(droneGain).connect(this.master);
    drone.start();

    // Subtle distant red quarantine siren pulse
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'triangle';
    this.sirenOsc.frequency.setValueAtTime(320, now);

    const sirenLfo = this.ctx.createOscillator();
    sirenLfo.frequency.setValueAtTime(0.42, now);
    const sirenLfoGain = this.ctx.createGain();
    sirenLfoGain.gain.setValueAtTime(110, now);
    sirenLfo.connect(sirenLfoGain).connect(this.sirenOsc.frequency);

    const sirenFilter = this.ctx.createBiquadFilter();
    sirenFilter.type = 'bandpass';
    sirenFilter.frequency.setValueAtTime(480, now);
    sirenFilter.Q.setValueAtTime(3.2, now);

    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.setValueAtTime(0.018, now);

    this.sirenOsc.connect(sirenFilter).connect(this.sirenGain).connect(this.master);
    this.sirenOsc.start();
    sirenLfo.start();
  }

  playGunshot(distance = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.06, 1 / (1 + distance * 0.14));

    // 1. Punchy sub-kick thump
    const kick = this.ctx.createOscillator();
    const kickGain = this.ctx.createGain();
    kick.type = 'triangle';
    kick.frequency.setValueAtTime(165, now);
    kick.frequency.exponentialRampToValueAtTime(34, now + 0.11);
    kickGain.gain.setValueAtTime(0.62 * atten, now);
    kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    kick.connect(kickGain).connect(this.master);
    kick.start(now);
    kick.stop(now + 0.14);

    // 2. Crisp supersonic noise crack
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(distance > 6 ? 900 : 1850, now);
    filter.Q.setValueAtTime(0.85, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.75 * atten, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    noise.connect(filter).connect(nGain).connect(this.master);
    noise.start(now);
    noise.stop(now + 0.18);

    // 3. Concrete hall tail echo
    const tail = this.ctx.createBufferSource();
    tail.buffer = this.noiseBuffer;
    const tFilter = this.ctx.createBiquadFilter();
    tFilter.type = 'lowpass';
    tFilter.frequency.setValueAtTime(620, now);
    const tGain = this.ctx.createGain();
    tGain.gain.setValueAtTime(0.18 * atten, now + 0.03);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    tail.connect(tFilter).connect(tGain).connect(this.master);
    tail.start(now + 0.03);
    tail.stop(now + 0.45);

    // Local shell casing drop tink delayed slightly
    if (distance < 1.5) {
      this.playShellCasing(0.32 + Math.random() * 0.2);
    }
  }

  playShellCasing(delay = 0.35) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const baseFreq = 3400 + Math.random() * 900;

    [0, 0.09].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * (idx === 0 ? 1 : 0.94), t + offset);
      gain.gain.setValueAtTime(idx === 0 ? 0.045 : 0.022, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + offset + 0.045);
      osc.connect(gain).connect(this.master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.05);
    });
  }

  playEmptyClick() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.025);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playReload(stage = 'out') {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    const g = this.ctx.createGain();

    if (stage === 'out') {
      f.frequency.setValueAtTime(1100, now);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else if (stage === 'in') {
      f.frequency.setValueAtTime(640, now);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    } else {
      // bolt rack
      f.frequency.setValueAtTime(1800, now);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    }
    noise.connect(f).connect(g).connect(this.master);
    noise.start(now);
    noise.stop(now + 0.22);
  }

  playFlashlightClick() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playHitMarker(isHeadshot = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isHeadshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isHeadshot ? 2150 : 1250, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 980 : 620, now + 0.06);
    g.gain.setValueAtTime(isHeadshot ? 0.22 : 0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playFootstep(sprint = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(sprint ? 360 : 250, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprint ? 0.13 : 0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    n.connect(f).connect(g).connect(this.master);
    n.start(now);
    n.stop(now + 0.09);
  }

  playEnemyScream(distance = 8, isDeath = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.04, 1 / (1 + distance * 0.1));

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const startF = isDeath ? 390 + Math.random() * 140 : 520 + Math.random() * 240;
    const endF = isDeath ? 75 : 210 + Math.random() * 110;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + (isDeath ? 0.48 : 0.34));

    const mod = this.ctx.createOscillator();
    mod.frequency.setValueAtTime(34 + Math.random() * 18, now);
    const modG = this.ctx.createGain();
    modG.gain.setValueAtTime(55, now);
    mod.connect(modG).connect(osc.frequency);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isDeath ? 620 : 1080, now);
    filter.Q.setValueAtTime(2.6, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isDeath ? 0.52 : 0.38));

    osc.connect(filter).connect(g).connect(this.master);
    osc.start(now);
    mod.start(now);
    osc.stop(now + 0.55);
    mod.stop(now + 0.55);
  }

  playPlayerDamage() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playFlareThrow() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(1800, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.015, now + 1.1);
    n.connect(f).connect(g).connect(this.master);
    n.start(now);
    n.stop(now + 1.15);
  }

  playWaveHorn() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [110, 146.8].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.94, now + 1.4);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(420, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
      osc.connect(f).connect(g).connect(this.master);
      osc.start(now);
      osc.stop(now + 1.65);
    });
  }

  updateHeartbeat(dt, hp) {
    if (!this.ctx || this.muted || hp <= 0 || hp > 42) {
      this.heartbeatTimer = 0;
      return;
    }
    const urgency = 1 - hp / 42; // 0..1
    const interval = 0.95 - urgency * 0.45;
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = interval;
      const now = this.ctx.currentTime;
      const vol = 0.14 + urgency * 0.26;
      [0, 0.18].forEach((off, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 58 : 48, now + off);
        osc.frequency.exponentialRampToValueAtTime(28, now + off + 0.13);
        g.gain.setValueAtTime(vol * (i === 0 ? 1 : 0.72), now + off);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.15);
        osc.connect(g).connect(this.master);
        osc.start(now + off);
        osc.stop(now + off + 0.16);
      });
    }
  }
}
