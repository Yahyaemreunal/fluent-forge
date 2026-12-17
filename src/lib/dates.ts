const TURKISH_SHORT_DAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'] as const;

/** Formats a Date object as a local YYYY-MM-DD key (avoids UTC midnight drift). */
export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses a local YYYY-MM-DD date key into a Date at local noon (safe against DST shifts). */
export function parseLocalDateKey(dateKey: string): Date {
  const parts = dateKey.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/** Adds `days` calendar days to a YYYY-MM-DD key and returns the resulting key. */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = parseLocalDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
}

/** Returns Turkish 3-letter weekday label for a local YYYY-MM-DD key. */
export function getTurkishDayLabel(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return TURKISH_SHORT_DAYS[date.getDay()] ?? 'Pzt';
}

/** Returns the last `count` local date keys ending with `endDateKey` (oldest -> newest). */
export function getRecentDateKeys(
  count: number,
  endDateKey: string = toLocalDateKey()
): string[] {
  const keys: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    keys.push(addDaysToDateKey(endDateKey, -offset));
  }
  return keys;
}

/**
 * Calculates both current active streak and all-time longest streak
 * from a collection of active YYYY-MM-DD study date keys.
 */
export function calculateStreaks(
  activeDateKeys: Iterable<string>,
  todayKey: string = toLocalDateKey()
): { currentStreakDays: number; longestStreakDays: number } {
  const uniqueSet = new Set(activeDateKeys);
  if (uniqueSet.size === 0) {
    return { currentStreakDays: 0, longestStreakDays: 0 };
  }

  // Current streak stays alive if user studied today OR yesterday
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  let currentStreakDays = 0;
  let cursor = uniqueSet.has(todayKey)
    ? todayKey
    : uniqueSet.has(yesterdayKey)
      ? yesterdayKey
      : null;

  while (cursor && uniqueSet.has(cursor)) {
    currentStreakDays += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  // Longest streak across full sorted history
  const sorted = Array.from(uniqueSet).sort();
  let longestStreakDays = 0;
  let running = 0;
  let prevKey: string | null = null;

  for (const key of sorted) {
    if (prevKey !== null && addDaysToDateKey(prevKey, 1) === key) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreakDays) {
      longestStreakDays = running;
    }
    prevKey = key;
  }

  return { currentStreakDays, longestStreakDays };
}
