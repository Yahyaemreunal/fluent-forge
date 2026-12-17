export type CEFRLevel = 'A2' | 'B1' | 'B2' | 'C1';

/** Target level follows Krashen's i+1 principle (one tier above currentLevel). */
export type TargetCEFRLevel = 'B1' | 'B2' | 'C1' | 'C2';

export type LearningGoal =
  | 'daily_conversation'
  | 'business_interview'
  | 'technical_academic'
  | 'travel_abroad';

export type DailyGoalMinutes = 15 | 30 | 45;

export type InterestTopic =
  | 'technology'
  | 'business'
  | 'science'
  | 'sports'
  | 'finance'
  | 'culture_arts'
  | 'health_fitness'
  | 'travel'
  | 'startups'
  | 'gaming';

export type ThemeMode = 'dark' | 'light' | 'system';

export type TTSPlaybackRate = 0.75 | 1 | 1.25;

export interface UserProfile {
  id: string;
  displayName: string;
  currentLevel: CEFRLevel;
  targetLevel: TargetCEFRLevel;
  primaryGoal: LearningGoal;
  dailyGoalMinutes: DailyGoalMinutes;
  interests: InterestTopic[];
  customInterests: string[];
  nativeLanguage: 'tr';
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AIProviderType = 'gemini' | 'openai' | 'demo';

export interface AIConfig {
  provider: AIProviderType;
  apiKey: string;
  model: string;
}

export type ApiKeyStorageMode = 'local' | 'session';

export interface AppSettings {
  theme: ThemeMode;
  ttsRate: TTSPlaybackRate;
  ttsVoiceURI: string | null;
  aiConfig: AIConfig;
  autoAddMistakesToSRS: boolean;
  showTranslationsByDefault: boolean;
  /** Daily max live AI calls (0 = unlimited) to guard against surprise billing. */
  dailyAIRequestLimit: number;
  /** 'local' persists across restarts; 'session' wipes key when browser/app closes. */
  apiKeyStorageMode: ApiKeyStorageMode;
}
