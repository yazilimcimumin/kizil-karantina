// Peer-to-peer WebRTC Voice Chat signaled over Socket.io.
// Supports Push-to-Talk (V) and Open Mic toggle + speaking detection.

export class VoiceChat {
  constructor(network, onSpeakingChange) {
    this.network = network;
    this.onSpeakingChange = onSpeakingChange;
    this.stream = null;
    this.peers = new Map(); // remoteId -> RTCPeerConnection
    this.remoteAudios = new Map();
    this.enabled = false;
    this.openMic = false;
    this.pttHeld = false;
    this.isSpeaking = false;
    this.analyser = null;
    this.audioCtx = null;
    this.sampleBuf = null;
    this.statusText = 'KAPALI';
    this.level = 0;
    this.voiceVolume = 1.0;
  }

  async enable() {
    if (this.enabled) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.statusText = 'DESTEKLENMİYOR (HTTPS/LOCALHOST GEREKLİ)';
      return false;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });
      this.enabled = true;
      this.statusText = this.openMic ? 'AÇIK MİKROFON' : 'BAS-KONUŞ [V]';
      this.applyTrackState();
      this.setupAnalyser();
      return true;
    } catch {
      this.statusText = 'İZİN REDDEDİLDİ';
      return false;
    }
  }

  disable() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    for (const pc of this.peers.values()) {
      pc.close();
    }
    this.peers.clear();
    for (const audio of this.remoteAudios.values()) {
      audio.remove();
    }
    this.remoteAudios.clear();
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.sampleBuf = null;
    this.enabled = false;
    this.level = 0;
    if (this.isSpeaking) {
      this.isSpeaking = false;
      this.onSpeakingChange?.(false);
      this.network.socket?.emit('voiceSpeaking', { speaking: false });
    }
    this.statusText = 'KAPALI';
  }

  setVoiceVolume(vol) {
    this.voiceVolume = Math.max(0, Math.min(1, vol));
    for (const audio of this.remoteAudios.values()) {
      audio.volume = this.voiceVolume;
    }
  }

  getLevel() {
    return this.level;
  }

  setupAnalyser() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx || !this.stream) return;
    this.audioCtx = new AudioCtx();
    const src = this.audioCtx.createMediaStreamSource(this.stream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 256;
    src.connect(this.analyser);
    this.sampleBuf = new Uint8Array(this.analyser.frequencyBinCount);
  }

  setOpenMic(on) {
    this.openMic = on;
    if (this.enabled) {
      this.statusText = on ? 'AÇIK MİKROFON' : 'BAS-KONUŞ [V]';
      this.applyTrackState();
    }
  }

  setPttHeld(held) {
    this.pttHeld = held;
    this.applyTrackState();
  }

  applyTrackState() {
    if (!this.stream) return;
    const active = this.enabled && (this.openMic || this.pttHeld);
    this.stream.getAudioTracks().forEach((t) => {
      t.enabled = active;
    });
  }

  createPeer(remoteId, isInitiator) {
    if (this.peers.has(remoteId)) return this.peers.get(remoteId);
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    if (this.stream) {
      this.stream.getTracks().forEach((track) => pc.addTrack(track, this.stream));
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.network.socket?.emit('voiceIce', { to: remoteId, candidate: e.candidate });
      }
    };

    pc.ontrack = (e) => {
      let audio = this.remoteAudios.get(remoteId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.playsInline = true;
        audio.volume = this.voiceVolume;
        document.body.appendChild(audio);
        this.remoteAudios.set(remoteId, audio);
      }
      audio.volume = this.voiceVolume;
      audio.srcObject = e.streams[0];
    };

    this.peers.set(remoteId, pc);

    if (isInitiator && this.stream) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          this.network.socket?.emit('voiceOffer', { to: remoteId, offer: pc.localDescription });
        })
        .catch(() => {});
    }

    return pc;
  }

  syncPlayers(playerIds, selfId) {
    if (!this.enabled) return;
    const aliveSet = new Set(playerIds);
    for (const id of playerIds) {
      if (id !== selfId && !this.peers.has(id) && selfId < id) {
        this.createPeer(id, true);
      }
    }
    for (const [id, pc] of this.peers) {
      if (!aliveSet.has(id)) {
        pc.close();
        this.peers.delete(id);
        const audio = this.remoteAudios.get(id);
        if (audio) {
          audio.remove();
          this.remoteAudios.delete(id);
        }
      }
    }
  }

  async handleOffer(from, offer) {
    const pc = this.createPeer(from, false);
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.network.socket?.emit('voiceAnswer', { to: from, answer: pc.localDescription });
    } catch {
      // ignore failed handshake gracefully
    }
  }

  async handleAnswer(from, answer) {
    const pc = this.peers.get(from);
    if (!pc) return;
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(answer));
    } catch {
      // ignore
    }
  }

  async handleIce(from, candidate) {
    const pc = this.peers.get(from);
    if (!pc) return;
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // ignore
    }
  }

  update() {
    if (!this.enabled || !this.analyser || !this.sampleBuf) {
      this.level *= 0.85;
      return;
    }
    const active = this.openMic || this.pttHeld;
    let speakingNow = false;
    let rawLevel = 0;
    if (active) {
      this.analyser.getByteFrequencyData(this.sampleBuf);
      let sum = 0;
      for (let i = 0; i < this.sampleBuf.length; i++) sum += this.sampleBuf[i];
      const avg = sum / this.sampleBuf.length;
      rawLevel = Math.min(1, avg / 55);
      speakingNow = avg > 14;
    }
    this.level += (rawLevel - this.level) * 0.35;
    if (speakingNow !== this.isSpeaking) {
      this.isSpeaking = speakingNow;
      this.onSpeakingChange?.(speakingNow);
      this.network.socket?.emit('voiceSpeaking', { speaking: speakingNow });
    }
  }
}
