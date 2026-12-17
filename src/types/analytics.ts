import type { ErrorCategory } from './srs';

export type StudyActivityType =
  | 'micro_reading'
  | 'writing'
  | 'srs_review'
  | 'roleplay';

export interface StudySessionLog {
  id: string;
  /** Local YYYY-MM-DD date key. */
  dateKey: string;
  activityType: StudyActivityType;
  durationSeconds: number;
  wordsLearned: number;
  cardsReviewed: number;
  errorsRecorded: ErrorCategory[];
  timestamp: string;
}

export interface ErrorCategoryStat {
  category: ErrorCategory;
  labelTr: string;
  count: number;
  percentage: number;
}

export interface DailyActivityPoint {
  dateKey: string;
  labelTr: string;
  minutes: number;
  goalMet: boolean;
}

export interface DashboardSummary {
  currentStreakDays: number;
  longestStreakDays: number;
  totalStudyMinutes: number;
  todayStudyMinutes: number;
  dailyGoalMinutes: number;
  totalWordsLearned: number;
  totalSRSCards: number;
  masteredCardsCount: number;
  dueCardsCount: number;
  totalSessionsCompleted: number;
  /** Top 3 most frequent error categories shown on Dashboard. */
  topErrorCategories: ErrorCategoryStat[];
  last7DaysActivity: DailyActivityPoint[];
}
