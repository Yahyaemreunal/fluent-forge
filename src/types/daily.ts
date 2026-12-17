import type { ErrorCategory } from './srs';
import type { CEFRLevel, TargetCEFRLevel } from './user';

export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export interface VocabularyHighlight {
  word: string;
  partOfSpeech: string;
  pronunciation?: string;
  turkishMeaning: string;
  exampleSentence: string;
}

export interface WordLookupResult {
  word: string;
  lemma: string;
  partOfSpeech: string;
  pronunciation?: string;
  turkishMeaning: string;
  englishDefinition: string;
  exampleSentence: string;
  exampleTranslationTr: string;
  contextNoteTr?: string;
  addedToSRS: boolean;
  srsCardId?: string;
}

export interface MicroReadingTask {
  id: string;
  title: string;
  topic: string;
  cefrLevel: TargetCEFRLevel;
  /** 150-200 word AI-generated passage calibrated to user's i+1 level. */
  content: string;
  wordCount: number;
  estimatedMinutes: number;
  keyVocabulary: VocabularyHighlight[];
  reflectionQuestion: string;
  /** Cache of tapped words so repeat lookups are instant and free. */
  lookedUpWords: Record<string, WordLookupResult>;
  status: TaskStatus;
  completedAt?: string;
  durationSeconds: number;
}

export interface DetectedError {
  id: string;
  originalSegment: string;
  correctedSegment: string;
  category: ErrorCategory;
  explanationTr: string;
  ruleTipTr: string;
  addedToSRS: boolean;
  srsCardId?: string;
}

export interface VocabularyUpgrade {
  id: string;
  basicWord: string;
  upgradedWord: string;
  cefrLevel: TargetCEFRLevel;
  meaningTr: string;
  exampleInContext: string;
  addedToSRS: boolean;
  srsCardId?: string;
}

/**
 * 3-part Active Output feedback model:
 * 1. Native Polish (Doğal Versiyon)
 * 2. Error Analysis (Hata Analizi)
 * 3. Vocabulary Upgrades (Daha Güçlü Kelime Önerileri)
 */
export interface WritingFeedback {
  overallScore: number;
  nativePolish: string;
  nativePolishNoteTr: string;
  errors: DetectedError[];
  vocabularyUpgrades: VocabularyUpgrade[];
  encouragementTr: string;
  evaluatedAt: string;
}

export type WritingMode = 'translation' | 'open_prompt';

export interface WritingPromptItem {
  id: string;
  promptText: string;
  instructionTr: string;
  hintTr?: string;
  targetGrammarFocus?: ErrorCategory;
  userResponse: string;
  submittedAt?: string;
  feedback?: WritingFeedback;
}

export interface WritingTask {
  id: string;
  mode: WritingMode;
  items: WritingPromptItem[];
  status: TaskStatus;
  completedAt?: string;
  durationSeconds: number;
}

export interface DailyReviewTask {
  targetCardCount: number;
  completedCardIds: string[];
  status: TaskStatus;
  completedAt?: string;
  durationSeconds: number;
}

export interface DailyPlan {
  id: string;
  /** Local date string YYYY-MM-DD; auto-regenerated each new day. */
  dateKey: string;
  currentLevel: CEFRLevel;
  targetLevel: TargetCEFRLevel;
  reading: MicroReadingTask;
  writing: WritingTask;
  review: DailyReviewTask;
  createdAt: string;
  completedAt?: string;
}
