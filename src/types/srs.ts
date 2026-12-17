import type { CEFRLevel, TargetCEFRLevel } from './user';

/**
 * Standardized grammatical & lexical error categories tracked across
 * Writing Lab, Roleplay Studio, SRS Deck, and Analytics Dashboard.
 */
export type ErrorCategory =
  | 'preposition'
  | 'tense'
  | 'word_choice'
  | 'article'
  | 'sentence_structure'
  | 'subject_verb_agreement'
  | 'phrasing_naturalness'
  | 'spelling_punctuation';

export type SRSCardType = 'vocabulary' | 'error_correction' | 'expression_upgrade';

export type SRSCardSource =
  | 'micro_reading'
  | 'writing_feedback'
  | 'roleplay'
  | 'manual';

/** User review ratings mapped to Turkish UI ("Zor / Orta / Kolay") and SM-2 quality scores. */
export type SM2Rating = 'hard' | 'medium' | 'easy';

export interface SM2State {
  /** Number of consecutive successful reviews. */
  repetitions: number;
  /** Interval in days until next scheduled review. */
  intervalDays: number;
  /** SM-2 easiness factor (initial 2.5, floor 1.3). */
  easeFactor: number;
  /** Local YYYY-MM-DD date key when the card is next due. */
  dueDateKey: string;
  /** ISO timestamp of the last review. */
  lastReviewedAt?: string;
  /** Total number of times the card was rated "hard" (lapse/struggle counter). */
  lapses: number;
}

export interface SRSCard {
  id: string;
  type: SRSCardType;
  /** Prompt side: English word, Turkish cue, or erroneous sentence to correct. */
  front: string;
  /** Answer side: Turkish meaning, natural English phrase, or corrected sentence. */
  back: string;
  exampleSentence?: string;
  explanationTr?: string;
  pronunciation?: string;
  errorCategory?: ErrorCategory;
  source: SRSCardSource;
  sourceRefId?: string;
  tags: string[];
  cefrLevel?: CEFRLevel | TargetCEFRLevel;
  sm2: SM2State;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
}

export interface ReviewLog {
  id: string;
  cardId: string;
  rating: SM2Rating;
  previousIntervalDays: number;
  newIntervalDays: number;
  previousEaseFactor: number;
  newEaseFactor: number;
  reviewedAt: string;
  dateKey: string;
  responseTimeMs?: number;
}
