import type { TTSPlaybackRate } from '@/types';

export interface SpeakOptions {
  rate?: TTSPlaybackRate;
  voiceURI?: string | null;
  lang?: string;
  onEnd?: () => void;
  onError?: (errorMessage: string) => void;
}

export interface ListenCallbacks {
  onInterimResult?: (transcript: string) => void;
  onFinalResult: (transcript: string) => void;
  onError?: (errorMessage: string) => void;
  onEnd?: () => void;
}

/**
 * Web Speech API abstraction for Text-to-Speech (Micro Reading & Roleplay)
 * and Speech-to-Text (Voice Roleplay).
 */
export interface SpeechService {
  readonly isTTSSupported: boolean;
  readonly isSTTSupported: boolean;
  listEnglishVoices(): SpeechSynthesisVoice[];
  speak(text: string, options?: SpeakOptions): void;
  pauseSpeaking(): void;
  resumeSpeaking(): void;
  stopSpeaking(): void;
  startListening(callbacks: ListenCallbacks, lang?: string): void;
  stopListening(): void;
}
