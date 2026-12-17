import { ERROR_CATEGORY_META } from '@/data/presets';
import {
  calculateStreaks,
  getRecentDateKeys,
  getTurkishDayLabel,
  toLocalDateKey,
} from '@/lib/dates';
import { isCardDue, isCardMastered } from '@/lib/sm2';
import type {
  DailyActivityPoint,
  DashboardSummary,
  ErrorCategory,
  ErrorCategoryStat,
  SRSCard,
  StudySessionLog,
} from '@/types';

export interface ComputeDashboardInput {
  studyLogs: StudySessionLog[];
  srsCards: SRSCard[];
  dailyGoalMinutes: number;
  todayKey?: string;
}

/**
 * Aggregates study logs and SRS cards into the Dashboard summary:
 * streak, study minutes, vocabulary count, and top 3 recurring error categories.
 */
export function computeDashboardSummary({
  studyLogs,
  srsCards,
  dailyGoalMinutes,
  todayKey = toLocalDateKey(),
}: ComputeDashboardInput): DashboardSummary {
  const activeCards = srsCards.filter((card) => !card.archived);

  // Aggregate seconds per dateKey
  const secondsByDate = new Map<string, number>();
  let totalSeconds = 0;

  // Error counts from study logs + SRS error cards
  const errorCounts = new Map<ErrorCategory, number>();

  for (const log of studyLogs) {
    totalSeconds += log.durationSeconds;
    secondsByDate.set(
      log.dateKey,
      (secondsByDate.get(log.dateKey) ?? 0) + log.durationSeconds
    );
    for (const category of log.errorsRecorded) {
      errorCounts.set(category, (errorCounts.get(category) ?? 0) + 1);
    }
  }

  // If user added error cards directly to SRS without a matching study log entry,
  // include them so the top-3 mistake radar always reflects the Error Bank.
  if (errorCounts.size === 0) {
    for (const card of activeCards) {
      if (card.errorCategory) {
        errorCounts.set(
          card.errorCategory,
          (errorCounts.get(card.errorCategory) ?? 0) + 1
        );
      }
    }
  }

  const activeDateKeys = Array.from(secondsByDate.entries())
    .filter(([, secs]) => secs > 0)
    .map(([dateKey]) => dateKey);

  const { currentStreakDays, longestStreakDays } = calculateStreaks(
    activeDateKeys,
    todayKey
  );

  const todayStudyMinutes = Math.round((secondsByDate.get(todayKey) ?? 0) / 60);
  const totalStudyMinutes = Math.round(totalSeconds / 60);

  const totalErrorMentions = Array.from(errorCounts.values()).reduce(
    (sum, n) => sum + n,
    0
  );

  const topErrorCategories: ErrorCategoryStat[] = Array.from(errorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([category, count]) => ({
      category,
      labelTr: ERROR_CATEGORY_META[category].shortLabelTr,
      count,
      percentage:
        totalErrorMentions > 0
          ? Math.round((count / totalErrorMentions) * 100)
          : 0,
    }));

  const last7DaysActivity: DailyActivityPoint[] = getRecentDateKeys(7, todayKey).map(
    (dateKey) => {
      const minutes = Math.round((secondsByDate.get(dateKey) ?? 0) / 60);
      return {
        dateKey,
        labelTr: getTurkishDayLabel(dateKey),
        minutes,
        goalMet: minutes >= dailyGoalMinutes,
      };
    }
  );

  const vocabularyCardsCount = activeCards.filter(
    (card) => card.type === 'vocabulary' || card.type === 'expression_upgrade'
  ).length;

  return {
    currentStreakDays,
    longestStreakDays,
    totalStudyMinutes,
    todayStudyMinutes,
    dailyGoalMinutes,
    totalWordsLearned: vocabularyCardsCount,
    totalSRSCards: activeCards.length,
    masteredCardsCount: activeCards.filter(isCardMastered).length,
    dueCardsCount: activeCards.filter((card) => isCardDue(card, todayKey)).length,
    totalSessionsCompleted: studyLogs.length,
    topErrorCategories,
    last7DaysActivity,
  };
}
