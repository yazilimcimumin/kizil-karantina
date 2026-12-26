// Strict FIFO Synchronized Radio / Emergency System Voice Announcer.
// Guarantees ZERO overlapping voices and keeps subtitles locked 1:1 with the active audio.
// Priority 1: Server-side Gemini TTS (/api/tts) with cached WAV playback.
// Priority 2: Graceful fallback to browser Web Speech API (tr-TR).

export class VoiceAnnouncer {
  constructor(audioEngine, onSubtitle = null) {
    this.audio = audioEngine;
    this.onSubtitle = onSubtitle; // (speaker, text, durationMs) => void
    this.onSubtitleClear = null;
    this.enabled = true;

    this.queue = [];
    this.playing = false;
    this.currentAudio = null;
    this.runToken = 0;
    this.lastKey = '';
    this.lastQueuedAt = 0;

    this.cachedVoice = null;
    this.pickVoice();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => this.pickVoice();
    }
  }

  pickVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return;
    this.cachedVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('tr')) ||
      voices.find((v) => v.name.toLowerCase().includes('turkish')) ||
      voices[0] ||
      null;
  }

  /**
   * Queue a radio announcement. Deduplicates rapid repeats and plays strictly one at a time.
   */
  speak(speaker, text) {
    if (!text) return;
    const cleanSpeaker = (speaker || 'SİSTEM').trim();
    const cleanText = String(text).trim();
    const key = `${cleanSpeaker}:${cleanText}`;
    const now = Date.now();

    // Prevent identical back-to-back announcements from spamming/overlapping
    if (key === this.lastKey && now - this.lastQueuedAt < 4500) return;
    if (this.queue.some((item) => item.key === key)) return;

    this.lastKey = key;
    this.lastQueuedAt = now;

    // Keep queue bounded so stale lines don't pile up
    if (this.queue.length >= 4) this.queue.shift();
    this.queue.push({ speaker: cleanSpeaker, text: cleanText, key });

    if (!this.playing) {
      this.processNext();
    }
  }

  async processNext() {
    if (this.queue.length === 0) {
      this.playing = false;
      this.onSubtitleClear?.();
      return;
    }

    this.playing = true;
    const token = ++this.runToken;
    const { speaker, text } = this.queue.shift();

    // Show subtitle strictly synchronized with this queued line
    const estDuration = Math.max(4200, Math.min(11000, text.length * 72 + 1600));
    this.onSubtitle?.(speaker, text, estDuration);

    if (!this.enabled || this.audio?.muted) {
      await this.wait(Math.min(estDuration, 4600));
      if (token === this.runToken) this.processNext();
      return;
    }

    this.audio?.playRadioSquelch?.();

    // Try Gemini TTS first (with timeout so queue never stalls!)
    let played = false;
    try {
      const ctrl = new AbortController();
      const tId = setTimeout(() => ctrl.abort(), 7000);
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ speaker, text }),
        signal: ctrl.signal
      });
      clearTimeout(tId);

      if (token !== this.runToken) return;
      if (res.ok) {
        const blob = await res.blob();
        if (token !== this.runToken) return;
        const url = URL.createObjectURL(blob);
        played = await this.playAudioUrl(url, token);
        URL.revokeObjectURL(url);
      }
    } catch {
      // Fallback below
    }

    if (token !== this.runToken) return;

    if (!played) {
      await this.speakFallback(speaker, text, estDuration, token);
    }

    // Small natural breath between consecutive radio transmissions
    if (token === this.runToken) {
      await this.wait(320);
      if (token === this.runToken) this.processNext();
    }
  }

  playAudioUrl(url, token) {
    return new Promise((resolve) => {
      const audio = new Audio(url);
      audio.volume = Math.max(0.25, Math.min(1, this.audio?.masterVolume ?? 0.8));
      this.currentAudio = audio;
      const done = (ok) => {
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve(ok);
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      audio.play().catch(() => done(false));
      // Safety cap so a hung element never freezes queue
      setTimeout(() => {
        if (token === this.runToken && this.currentAudio === audio && !audio.paused) return;
        if (this.currentAudio === audio) done(false);
      }, 18000);
    });
  }

  speakFallback(speaker, text, fallbackMs, token) {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        this.wait(fallbackMs).then(resolve);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'tr-TR';
        if (this.cachedVoice) utter.voice = this.cachedVoice;
        const sp = speaker.toUpperCase();
        utter.pitch = sp.includes('SİSTEM') ? 0.78 : sp.includes('YILMAZ') ? 0.94 : 0.86;
        utter.rate = 0.98;
        utter.volume = Math.max(0.25, Math.min(1, this.audio?.masterVolume ?? 0.8));
        const guard = setTimeout(() => resolve(), fallbackMs + 1500);
        utter.onend = () => { clearTimeout(guard); resolve(); };
        utter.onerror = () => { clearTimeout(guard); resolve(); };
        if (token === this.runToken) {
          window.speechSynthesis.speak(utter);
        } else {
          clearTimeout(guard);
          resolve();
        }
      } catch {
        this.wait(fallbackMs).then(resolve);
      }
    });
  }

  wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  stop() {
    this.runToken++;
    this.queue.length = 0;
    this.playing = false;
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.onSubtitleClear?.();
  }
}
