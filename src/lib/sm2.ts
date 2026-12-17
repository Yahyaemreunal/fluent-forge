import type { SM2Rating, SM2State, SRSCard } from '@/types';
import { addDaysToDateKey, toLocalDateKey } from './dates';

export const DEFAULT_EASE_FACTOR = 2.5;
export const MIN_EASE_FACTOR = 1.3;
export const MASTERED_INTERVAL_DAYS = 21;
export const MASTERED_MIN_REPETITIONS = 3;

/** Maps Turkish UI 3-button ratings (Zor / Orta / Kolay) to SM-2 quality scores (0-5). */
const RATING_QUALITY_MAP: Record<SM2Rating, number> = {
  hard: 2,
  medium: 4,
  easy: 5,
};

/** Creates the initial SM-2 state for a brand-new card (immediately due today). */
export function createInitialSM2State(todayDateKey: string = toLocalDateKey()): SM2State {
  return {
    repetitions: 0,
    intervalDays: 0,
    easeFactor: DEFAULT_EASE_FACTOR,
    dueDateKey: todayDateKey,
    lapses: 0,
  };
}

/**
 * Pure SuperMemo-2 (SM-2) scheduler adapted for the 3-choice UX:
 * - `hard` (Zor): quality 2 -> resets repetition streak, schedules next day (1d), drops EF.
 * - `medium` (Orta): quality 4 -> standard SM-2 progression (1d -> 6d -> round(I * EF)).
 * - `easy` (Kolay): quality 5 -> accelerated progression (3d -> 8d -> round(I * EF * 1.3)), raises EF.
 */
export function calculateNextSM2(
  current: SM2State,
  rating: SM2Rating,
  now: Date = new Date()
): SM2State {
  const quality = RATING_QUALITY_MAP[rating];
  const todayKey = toLocalDateKey(now);

  // Standard SM-2 ease factor update formula
  const rawEaseFactor =
    current.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  const nextEaseFactor = Number(
    Math.max(MIN_EASE_FACTOR, rawEaseFactor).toFixed(2)
  );

  let nextRepetitions = current.repetitions;
  let nextIntervalDays = current.intervalDays;
  let nextLapses = current.lapses;

  if (rating === 'hard') {
    nextRepetitions = 0;
    nextIntervalDays = 1;
    nextLapses += 1;
  } else if (rating === 'medium') {
    if (current.repetitions === 0) {
      nextIntervalDays = 1;
    } else if (current.repetitions === 1) {
      nextIntervalDays = 6;
    } else {
      nextIntervalDays = Math.max(1, Math.round(current.intervalDays * nextEaseFactor));
    }
    nextRepetitions += 1;
  } else {
    // rating === 'easy'
    if (current.repetitions === 0) {
      nextIntervalDays = 3;
    } else if (current.repetitions === 1) {
      nextIntervalDays = 8;
    } else {
      nextIntervalDays = Math.max(
        2,
        Math.round(current.intervalDays * nextEaseFactor * 1.3)
      );
    }
    nextRepetitions += 1;
  }

  return {
    repetitions: nextRepetitions,
    intervalDays: nextIntervalDays,
    easeFactor: nextEaseFactor,
    dueDateKey: addDaysToDateKey(todayKey, nextIntervalDays),
    lastReviewedAt: now.toISOString(),
    lapses: nextLapses,
  };
}

/** Previews next interval in days for each rating button ("Zor: 1 gün", "Orta: 6 gün", ...). */
export function previewSM2Intervals(
  current: SM2State,
  now: Date = new Date()
): Record<SM2Rating, number> {
  return {
    hard: calculateNextSM2(current, 'hard', now).intervalDays,
    medium: calculateNextSM2(current, 'medium', now).intervalDays,
    easy: calculateNextSM2(current, 'easy', now).intervalDays,
  };
}

/** Returns true if a non-archived card is due on or before `referenceDateKey`. */
export function isCardDue(
  card: SRSCard,
  referenceDateKey: string = toLocalDateKey()
): boolean {
  if (card.archived) return false;
  return card.sm2.dueDateKey <= referenceDateKey;
}

/** Returns true once a card reaches stable long-term memory retention. */
export function isCardMastered(card: SRSCard): boolean {
  return (
    !card.archived &&
    card.sm2.intervalDays >= MASTERED_INTERVAL_DAYS &&
    card.sm2.repetitions >= MASTERED_MIN_REPETITIONS
  );
}

/** Formats an interval in days into a crisp Turkish duration label. */
export function formatIntervalTr(intervalDays: number): string {
  if (intervalDays <= 1) return '1 gün';
  if (intervalDays < 30) return `${intervalDays} gün`;
  const months = Math.round(intervalDays / 30);
  return months === 1 ? '1 ay' : `${months} ay`;
}
