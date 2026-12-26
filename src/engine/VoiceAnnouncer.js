// Synchronized Radio / Emergency System Voice Announcer.
// Priority 1: Server-side Gemini TTS (/api/tts) with cached WAV playback & radio chime.
// Priority 2: Graceful fallback to browser Web Speech API (tr-TR) if offline/unavailable.

export class VoiceAnnouncer {
  constructor(audioEngine) {
    this.audio = audioEngine;
    this.enabled = true;
    this.currentAudio = null;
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

  async speak(speaker, text) {
    if (!this.enabled || !text) return;
    if (this.audio?.muted) return;

    this.stop();
    this.audio?.playRadioSquelch?.();

    // Try Gemini TTS endpoint first
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ speaker, text })
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.volume = Math.max(0.25, Math.min(1, this.audio?.masterVolume ?? 0.8));
        this.currentAudio = audio;
        audio.onended = () => {
          URL.revokeObjectURL(url);
          if (this.currentAudio === audio) this.currentAudio = null;
        };
        await audio.play();
        return;
      }
    } catch {
      // Fallback below
    }

    // Fallback: Web Speech API (tr-TR)
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'tr-TR';
      if (this.cachedVoice) utter.voice = this.cachedVoice;
      const sp = (speaker || '').toUpperCase();
      utter.pitch = sp.includes('SİSTEM') ? 0.78 : sp.includes('YILMAZ') ? 0.94 : 0.86;
      utter.rate = 0.98;
      utter.volume = Math.max(0.25, Math.min(1, this.audio?.masterVolume ?? 0.8));
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore autoplay blocks gracefully
    }
  }

  stop() {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}
