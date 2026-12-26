// Synchronized Radio / Emergency System Voice Announcer.
// Plays a crisp radio squelch chime and speaks Turkish mission briefings
// simultaneously across all connected players.
// Works 100% out-of-the-box via Web Speech API (tr-TR) with zero external API keys required.

export class VoiceAnnouncer {
  constructor(audioEngine) {
    this.audio = audioEngine;
    this.enabled = true;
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

  speak(speaker, text) {
    if (!this.enabled || !text) return;
    if (this.audio?.muted) return;

    this.audio?.playRadioSquelch?.();

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'tr-TR';
      if (this.cachedVoice) utter.voice = this.cachedVoice;

      // Distinct voice character per speaker
      const sp = (speaker || '').toUpperCase();
      if (sp.includes('SİSTEM')) {
        utter.pitch = 0.78;
        utter.rate = 0.96;
      } else if (sp.includes('YILMAZ')) {
        utter.pitch = 0.95;
        utter.rate = 1.02;
      } else {
        utter.pitch = 0.86;
        utter.rate = 1.0;
      }

      const masterVol = this.audio?.masterVolume ?? 0.75;
      utter.volume = Math.max(0.2, Math.min(1, masterVol * 0.95));

      setTimeout(() => {
        try {
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore browser autoplay blocks gracefully
        }
      }, 190);
    } catch {
      // graceful fallback
    }
  }

  stop() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}
