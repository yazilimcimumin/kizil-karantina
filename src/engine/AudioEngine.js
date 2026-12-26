// Full Web Audio API procedural sound synthesizer + Adaptive Dynamic Soundtrack.
// Zero external audio files required.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.combatGain = null;
    this.tensionGain = null;
    this.noiseBuffer = null;

    this.ambientStarted = false;
    this.heartbeatTimer = 0;
    this.musicStepTimer = 0;
    this.musicStep = 0;
    this.dripTimer = 2.0;
    this.rotorTimer = 0;
    this.combatIntensity = 0; // 0 = eerie tension, 1 = full horde combat
    this.muted = false;
    this.musicMuted = false;
    this.masterVolume = 0.75;
    this.sfxVolume = 0.9;
    this.musicVolume = 0.58;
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
    this.master.gain.value = this.muted ? 0 : this.masterVolume;
    this.master.connect(this.ctx.destination);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.sfxVolume;
    this.sfxBus.connect(this.master);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicMuted ? 0 : this.musicVolume;
    this.musicBus.connect(this.master);

    // Sub-buses for adaptive soundtrack crossfading
    this.tensionGain = this.ctx.createGain();
    this.tensionGain.gain.value = 0.85;
    this.tensionGain.connect(this.musicBus);

    this.combatGain = this.ctx.createGain();
    this.combatGain.gain.value = 0.08;
    this.combatGain.connect(this.musicBus);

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
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  setMusicMuted(muted) {
    this.musicMuted = muted;
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(muted ? 0 : this.musicVolume, this.ctx.currentTime, 0.12);
    }
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  setSfxVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  setMusicVolume(vol) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicBus && this.ctx && !this.musicMuted) {
      this.musicBus.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.08);
    }
  }

  playUiHover() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.028);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.028, now);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 0.032);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  playUiClick() {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const now = this.ctx.currentTime;

    // Subtle mechanical thump
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(240, now);
    thump.frequency.exponentialRampToValueAtTime(72, now + 0.055);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.14, now);
    tg.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
    thump.connect(tg).connect(this.sfxBus);
    thump.start(now);
    thump.stop(now + 0.07);

    // Crisp tactical switch click
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2600, now);
    f.Q.setValueAtTime(2.4, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.08, now);
    ng.gain.exponentialRampToValueAtTime(0.0006, now + 0.035);
    n.connect(f).connect(ng).connect(this.sfxBus);
    n.start(now);
    n.stop(now + 0.04);
  }

  startAmbient() {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;
    const now = this.ctx.currentTime;

    // Deep ominous bunker drone
    const drone = this.ctx.createOscillator();
    drone.type = 'sawtooth';
    drone.frequency.setValueAtTime(36.7, now); // Low D1
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(118, now);
    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(0.24, now);
    drone.connect(droneFilter).connect(droneGain).connect(this.tensionGain);
    drone.start();

    // Subtle fifth harmony eerie bowed pad (A1)
    const pad = this.ctx.createOscillator();
    pad.type = 'triangle';
    pad.frequency.setValueAtTime(55, now);
    const padLfo = this.ctx.createOscillator();
    padLfo.frequency.setValueAtTime(0.18, now);
    const padLfoG = this.ctx.createGain();
    padLfoG.gain.setValueAtTime(0.06, now);
    const padG = this.ctx.createGain();
    padG.gain.setValueAtTime(0.14, now);
    padLfo.connect(padLfoG).connect(padG.gain);
    pad.connect(padG).connect(this.tensionGain);
    pad.start();
    padLfo.start();

    // Distant rotating red quarantine siren hum
    const sirenOsc = this.ctx.createOscillator();
    sirenOsc.type = 'triangle';
    sirenOsc.frequency.setValueAtTime(310, now);
    const sirenLfo = this.ctx.createOscillator();
    sirenLfo.frequency.setValueAtTime(0.42, now);
    const sirenLfoG = this.ctx.createGain();
    sirenLfoG.gain.setValueAtTime(95, now);
    sirenLfo.connect(sirenLfoG).connect(sirenOsc.frequency);
    const sFilter = this.ctx.createBiquadFilter();
    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(460, now);
    sFilter.Q.setValueAtTime(3.4, now);
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.02, now);
    sirenOsc.connect(sFilter).connect(sGain).connect(this.sfxBus);
    sirenOsc.start();
    sirenLfo.start();
  }

  /**
   * Call every frame from Game.js to drive the adaptive soundtrack & drips.
   */
  updateMusic(dt, targetIntensity = 0) {
    if (!this.ctx || !this.ambientStarted) return;
    this.combatIntensity += (targetIntensity - this.combatIntensity) * Math.min(1, dt * 1.4);

    if (!this.muted && !this.musicMuted) {
      this.combatGain.gain.setTargetAtTime(0.06 + this.combatIntensity * 0.72, this.ctx.currentTime, 0.25);
      this.tensionGain.gain.setTargetAtTime(0.85 - this.combatIntensity * 0.35, this.ctx.currentTime, 0.25);

      // 112 BPM eighth-note sequencer
      this.musicStepTimer -= dt;
      if (this.musicStepTimer <= 0) {
        this.musicStepTimer = 60 / 112 / 2;
        this.playMusicStep(this.musicStep);
        this.musicStep = (this.musicStep + 1) % 32;
      }
    }

    // Occasional bunker ceiling water drip
    this.dripTimer -= dt;
    if (this.dripTimer <= 0) {
      this.dripTimer = 3.2 + Math.random() * 4.5;
      this.playWaterDrip();
    }
  }

  playMusicStep(step) {
    const now = this.ctx.currentTime;

    // Phrygian horror bassline in D — always subtly audible, intensifies in combat!
    const bassNotes = [73.42, 73.42, 77.78, 73.42, 87.31, 73.42, 98.0, 77.78];
    if (step % 4 === 0 || (this.combatIntensity > 0.15 && step % 2 === 0)) {
      const freq = bassNotes[(step >> 2) % bassNotes.length];
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(190 + this.combatIntensity * 460, now);
      f.frequency.exponentialRampToValueAtTime(90, now + 0.34);
      const g = this.ctx.createGain();
      const baseVol = this.combatIntensity > 0.15 ? 0.28 : 0.13;
      g.gain.setValueAtTime(baseVol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(f).connect(g).connect(this.tensionGain);
      osc.start(now);
      osc.stop(now + 0.38);
    }

    // Industrial kick/taiko pulse
    if (step === 0 || step === 16 || (this.combatIntensity > 0.2 && (step === 8 || step === 12 || step === 24 || step === 28))) {
      const k = this.ctx.createOscillator();
      k.type = 'sine';
      k.frequency.setValueAtTime(118, now);
      k.frequency.exponentialRampToValueAtTime(36, now + 0.2);
      const kg = this.ctx.createGain();
      kg.gain.setValueAtTime(this.combatIntensity > 0.2 ? 0.48 : 0.22, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      k.connect(kg).connect(this.tensionGain);
      k.start(now);
      k.stop(now + 0.25);
    }

    // Haunting TLOU-style minor arpeggio notes (clearly audible even in calm exploration!)
    const arpPattern = [293.66, 0, 349.23, 0, 440.0, 0, 329.63, 0, 277.18, 0, 329.63, 0, 415.3, 0, 349.23, 0];
    const arpNote = arpPattern[step % arpPattern.length];
    if (arpNote > 0 && step % 2 === 0) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(arpNote, now);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(1400, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);
      osc.connect(f).connect(g).connect(this.tensionGain);
      osc.start(now);
      osc.stop(now + 1.0);
    }

    // Metallic tense shaker on offbeats during combat
    if (this.combatIntensity > 0.4 && step % 2 === 1) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(5200, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      n.connect(f).connect(g).connect(this.combatGain);
      n.start(now);
      n.stop(now + 0.05);
    }

    // Sparse TLOU-inspired mournful echoing bell/piano chord every 16 steps
    if (step === 0 || step === 16) {
      const notes = step === 0 ? [293.66, 349.23, 440.0] : [277.18, 329.63, 415.3];
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.18);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now + idx * 0.18);
        g.gain.linearRampToValueAtTime(0.055, now + idx * 0.18 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.18 + 2.8);
        osc.connect(g).connect(this.tensionGain);
        osc.start(now + idx * 0.18);
        osc.stop(now + idx * 0.18 + 2.9);
      });
    }
  }

  playWaterDrip() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const base = 1100 + Math.random() * 650;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.032, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.08);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playGunshot(distance = 0, weaponType = 'rifle') {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.05, 1 / (1 + distance * 0.13));

    if (weaponType === 'pistol') {
      // Crisp suppressed tactical thwip
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(2400, now);
      f.Q.setValueAtTime(1.6, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32 * atten, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      n.connect(f).connect(g).connect(this.sfxBus);
      n.start(now);
      n.stop(now + 0.09);

      const thump = this.ctx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(220, now);
      thump.frequency.exponentialRampToValueAtTime(65, now + 0.06);
      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.28 * atten, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      thump.connect(tg).connect(this.sfxBus);
      thump.start(now);
      thump.stop(now + 0.08);
      return;
    }

    if (weaponType === 'shotgun') {
      // Huge 12-gauge chest-thumping blast
      const kick = this.ctx.createOscillator();
      kick.type = 'triangle';
      kick.frequency.setValueAtTime(150, now);
      kick.frequency.exponentialRampToValueAtTime(24, now + 0.24);
      const kg = this.ctx.createGain();
      kg.gain.setValueAtTime(0.95 * atten, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      kick.connect(kg).connect(this.sfxBus);
      kick.start(now);
      kick.stop(now + 0.3);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(2200, now);
      f.frequency.exponentialRampToValueAtTime(320, now + 0.36);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.92 * atten, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      noise.connect(f).connect(ng).connect(this.sfxBus);
      noise.start(now);
      noise.stop(now + 0.4);

      if (distance < 2) {
        // Delayed pump-action rack clack-clack!
        this.playPumpRack(0.28);
      }
      return;
    }

    // Default M4-KR rifle crack
    const kick = this.ctx.createOscillator();
    const kickGain = this.ctx.createGain();
    kick.type = 'triangle';
    kick.frequency.setValueAtTime(165, now);
    kick.frequency.exponentialRampToValueAtTime(34, now + 0.11);
    kickGain.gain.setValueAtTime(0.64 * atten, now);
    kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    kick.connect(kickGain).connect(this.sfxBus);
    kick.start(now);
    kick.stop(now + 0.14);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(distance > 6 ? 900 : 1900, now);
    filter.Q.setValueAtTime(0.85, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.75 * atten, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    noise.connect(filter).connect(nGain).connect(this.sfxBus);
    noise.start(now);
    noise.stop(now + 0.18);

    const tail = this.ctx.createBufferSource();
    tail.buffer = this.noiseBuffer;
    const tFilter = this.ctx.createBiquadFilter();
    tFilter.type = 'lowpass';
    tFilter.frequency.setValueAtTime(620, now);
    const tGain = this.ctx.createGain();
    tGain.gain.setValueAtTime(0.2 * atten, now + 0.03);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    tail.connect(tFilter).connect(tGain).connect(this.sfxBus);
    tail.start(now + 0.03);
    tail.stop(now + 0.46);

    if (distance < 1.5) this.playShellCasing(0.32 + Math.random() * 0.2);
  }

  playPumpRack(delay = 0.28) {
    if (!this.ctx || this.muted) return;
    [0, 0.14].forEach((off, i) => {
      const t = this.ctx.currentTime + delay + off;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(i === 0 ? 1150 : 1550, t);
      f.Q.setValueAtTime(2.0, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      n.connect(f).connect(g).connect(this.sfxBus);
      n.start(t);
      n.stop(t + 0.09);
    });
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
      osc.connect(gain).connect(this.sfxBus);
      osc.start(t + offset);
      osc.stop(t + offset + 0.05);
    });
  }

  playWeaponSwitch() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.08);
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
    osc.connect(g).connect(this.sfxBus);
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
      f.frequency.setValueAtTime(1800, now);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    }
    noise.connect(f).connect(g).connect(this.sfxBus);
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
    osc.connect(g).connect(this.sfxBus);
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
    g.gain.setValueAtTime(isHeadshot ? 0.24 : 0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g).connect(this.sfxBus);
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
    f.frequency.setValueAtTime(sprint ? 360 : 240, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprint ? 0.13 : 0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    n.connect(f).connect(g).connect(this.sfxBus);
    n.start(now);
    n.stop(now + 0.09);
  }

  playEnemyScream(distance = 8, isDeath = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.06, 1 / (1 + distance * 0.085));
    const dur = isDeath ? 0.95 : 0.72 + Math.random() * 0.35;

    // Layer 1: Deep guttural chest vocal chord ("buuğğğh") with vocal-fry AM rattle
    const baseFreq = isDeath ? 86 : 92 + Math.random() * 28;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq * 1.18, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * (isDeath ? 0.45 : 0.68), now + dur);

    // Sub-octave throat rattle (vocal fry)
    const rattle = this.ctx.createOscillator();
    rattle.type = 'triangle';
    rattle.frequency.setValueAtTime(19 + Math.random() * 9, now);
    const rattleDepth = this.ctx.createGain();
    rattleDepth.gain.setValueAtTime(22, now);
    rattle.connect(rattleDepth).connect(osc.frequency);

    // Formant filter shaping (mouth/throat cavity)
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(isDeath ? 290 : 380 + Math.random() * 140, now);
    f1.frequency.exponentialRampToValueAtTime(isDeath ? 160 : 230, now + dur);
    f1.Q.setValueAtTime(2.8, now);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.36 * atten, now + 0.07);
    g1.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(f1).connect(g1).connect(this.sfxBus);

    // Layer 2: Wet raspy throat exhalation noise
    const rasp = this.ctx.createBufferSource();
    rasp.buffer = this.noiseBuffer;
    const rf = this.ctx.createBiquadFilter();
    rf.type = 'bandpass';
    rf.frequency.setValueAtTime(isDeath ? 520 : 640 + Math.random() * 200, now);
    rf.frequency.exponentialRampToValueAtTime(260, now + dur);
    rf.Q.setValueAtTime(2.1, now);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.001, now);
    rg.gain.linearRampToValueAtTime(0.24 * atten, now + 0.05);
    rg.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.92);
    rasp.connect(rf).connect(rg).connect(this.sfxBus);

    osc.start(now); rattle.start(now); rasp.start(now);
    osc.stop(now + dur + 0.05); rattle.stop(now + dur + 0.05); rasp.stop(now + dur + 0.05);
  }

  playDoorBash(broken = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(115, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + (broken ? 0.28 : 0.16));
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(broken ? 0.52 : 0.34, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + (broken ? 0.32 : 0.18));
    thud.connect(tg).connect(this.sfxBus);
    thud.start(now);
    thud.stop(now + 0.34);

    // Wood crack noise
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(broken ? 780 : 480, now);
    f.Q.setValueAtTime(1.4, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(broken ? 0.38 : 0.2, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (broken ? 0.34 : 0.14));
    n.connect(f).connect(ng).connect(this.sfxBus);
    n.start(now);
    n.stop(now + 0.36);
  }

  playDoorToggle(opening = true) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 190 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 120 : 95, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.18);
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
    osc.connect(g).connect(this.sfxBus);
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
    n.connect(f).connect(g).connect(this.sfxBus);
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
      g.gain.linearRampToValueAtTime(0.16, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
      osc.connect(f).connect(g).connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 1.65);
    });
  }

  playPickup() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [520, 780].forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, now + i * 0.06);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.14);
      o.connect(g).connect(this.sfxBus);
      o.start(now + i * 0.06);
      o.stop(now + i * 0.06 + 0.15);
    });
  }

  playCraft() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 660, 880].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, now + i * 0.07);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.18);
      o.connect(g).connect(this.sfxBus);
      o.start(now + i * 0.07);
      o.stop(now + i * 0.07 + 0.2);
    });
  }

  playHealWrap() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    n.connect(f).connect(g).connect(this.sfxBus);
    n.start(now);
    n.stop(now + 0.3);
  }

  playRadioSquelch() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2100, now);
    f.Q.setValueAtTime(2.5, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    n.connect(f).connect(g).connect(this.sfxBus);
    n.start(now);
    n.stop(now + 0.18);

    const beep = this.ctx.createOscillator();
    beep.type = 'sine';
    beep.frequency.setValueAtTime(1480, now + 0.04);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.08, now + 0.04);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    beep.connect(bg).connect(this.sfxBus);
    beep.start(now + 0.04);
    beep.stop(now + 0.14);
  }

  playListenToggle(on = true) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(on ? 190 : 320, now);
    o.frequency.exponentialRampToValueAtTime(on ? 85 : 140, now + 0.25);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    o.connect(g).connect(this.sfxBus);
    o.start(now);
    o.stop(now + 0.3);
  }

  playObjectiveChime() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, now + i * 0.1);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, now + i * 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.5);
      o.connect(g).connect(this.sfxBus);
      o.start(now + i * 0.1);
      o.stop(now + i * 0.1 + 0.52);
    });
  }

  playBuild() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Hammer knock / metallic bolt
    [0, 0.11].forEach((off, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(i === 0 ? 180 : 240, now + off);
      o.frequency.exponentialRampToValueAtTime(55, now + off + 0.08);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.1);
      o.connect(g).connect(this.sfxBus);
      o.start(now + off);
      o.stop(now + off + 0.11);
    });
  }

  updateHelicopterAudio(dt, distance = 99, active = false) {
    if (!this.ctx || this.muted || !active || distance > 110) {
      this.rotorTimer = 0;
      return;
    }
    const atten = Math.max(0.04, 1 / (1 + distance * 0.032));
    this.rotorTimer -= dt;
    if (this.rotorTimer <= 0) {
      this.rotorTimer = 0.095; // ~10.5 Hz blade-pass thump
      const now = this.ctx.currentTime;
      const thump = this.ctx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(72, now);
      thump.frequency.exponentialRampToValueAtTime(28, now + 0.075);
      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.32 * atten, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      thump.connect(tg).connect(this.sfxBus);
      thump.start(now);
      thump.stop(now + 0.085);

      const wash = this.ctx.createBufferSource();
      wash.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(340, now);
      f.Q.setValueAtTime(1.1, now);
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.14 * atten, now);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      wash.connect(f).connect(wg).connect(this.sfxBus);
      wash.start(now);
      wash.stop(now + 0.09);
    }
  }

  updateHeartbeat(dt, hp) {
    if (!this.ctx || this.muted || hp <= 0 || hp > 42) {
      this.heartbeatTimer = 0;
      return;
    }
    const urgency = 1 - hp / 42;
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
        osc.connect(g).connect(this.sfxBus);
        osc.start(now + off);
        osc.stop(now + off + 0.16);
      });
    }
  }
}
