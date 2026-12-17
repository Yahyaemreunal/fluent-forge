import type { ListenCallbacks, SpeakOptions, SpeechService } from './types';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  0: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const STT_ERROR_MESSAGES_TR: Record<string, string> = {
  'not-allowed': 'Mikrofon izni reddedildi. Tarayıcı ayarlarından mikrofon erişimine izin ver.',
  'no-speech': 'Ses algılanamadı. Mikrofona yakın konuşup tekrar dene.',
  'audio-capture': 'Mikrofon cihazı bulunamadı.',
  network: 'Konuşma tanıma servisi için internet bağlantısı gerekiyor.',
  aborted: 'Dinleme iptal edildi.',
};

class WebSpeechService implements SpeechService {
  private recognition: BrowserSpeechRecognition | null = null;

  get isTTSSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  get isSTTSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  listEnglishVoices(): SpeechSynthesisVoice[] {
    if (!this.isTTSSupported) return [];
    const voices = window.speechSynthesis.getVoices();
    return voices
      .filter((v) => v.lang.toLowerCase().startsWith('en'))
      .sort((a, b) => {
        const aScore = a.name.includes('Natural') || a.name.includes('Google') ? 1 : 0;
        const bScore = b.name.includes('Natural') || b.name.includes('Google') ? 1 : 0;
        return bScore - aScore;
      });
  }

  private pickVoice(voiceURI?: string | null): SpeechSynthesisVoice | null {
    const englishVoices = this.listEnglishVoices();
    if (englishVoices.length === 0) return null;
    if (voiceURI) {
      const exact = englishVoices.find((v) => v.voiceURI === voiceURI);
      if (exact) return exact;
    }
    return (
      englishVoices.find((v) => v.lang === 'en-US') ??
      englishVoices.find((v) => v.lang === 'en-GB') ??
      englishVoices[0] ??
      null
    );
  }

  speak(text: string, options?: SpeakOptions): void {
    if (!this.isTTSSupported) {
      options?.onError?.('Bu tarayıcı sesli okuma (TTS) özelliğini desteklemiyor.');
      return;
    }

    const cleaned = text.trim();
    if (!cleaned) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = options?.lang ?? 'en-US';
    utterance.rate = options?.rate ?? 1;

    const voice = this.pickVoice(options?.voiceURI);
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onend = () => {
      options?.onEnd?.();
    };
    utterance.onerror = (event) => {
      if (event.error !== 'interrupted' && event.error !== 'canceled') {
        options?.onError?.('Sesli okuma sırasında bir hata oluştu.');
      }
      options?.onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
  }

  pauseSpeaking(): void {
    if (this.isTTSSupported && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
    }
  }

  resumeSpeaking(): void {
    if (this.isTTSSupported && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  }

  stopSpeaking(): void {
    if (this.isTTSSupported) {
      window.speechSynthesis.cancel();
    }
  }

  startListening(callbacks: ListenCallbacks, lang = 'en-US'): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError?.(
        'Bu tarayıcı sesli konuşma tanımayı (STT) desteklemiyor. Chrome veya Edge kullanabilirsin.'
      );
      return;
    }

    this.stopListening();

    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;

    let finalBuffer = '';

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript ?? '';
        if (result?.isFinal) {
          finalBuffer += `${transcript} `;
        } else {
          interim += transcript;
        }
      }

      const combinedInterim = `${finalBuffer}${interim}`.trim();
      if (combinedInterim) {
        callbacks.onInterimResult?.(combinedInterim);
      }
    };

    recognition.onerror = (event) => {
      const msg =
        STT_ERROR_MESSAGES_TR[event.error] ??
        `Ses tanıma hatası: ${event.error}`;
      callbacks.onError?.(msg);
    };

    recognition.onend = () => {
      const committed = finalBuffer.trim();
      if (committed) {
        callbacks.onFinalResult(committed);
      }
      this.recognition = null;
      callbacks.onEnd?.();
    };

    this.recognition = recognition;
    try {
      recognition.start();
    } catch {
      this.recognition = null;
      callbacks.onError?.('Mikrofon başlatılamadı.');
    }
  }

  stopListening(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.recognition = null;
    }
  }
}

export const speechService: SpeechService = new WebSpeechService();
export type { ListenCallbacks, SpeakOptions, SpeechService } from './types';
