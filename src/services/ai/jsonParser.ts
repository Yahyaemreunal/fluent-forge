import type { ErrorCategory } from '@/types';

const VALID_ERROR_CATEGORIES = new Set<ErrorCategory>([
  'preposition',
  'tense',
  'word_choice',
  'article',
  'sentence_structure',
  'subject_verb_agreement',
  'phrasing_naturalness',
  'spelling_punctuation',
]);

/** Extracts and parses JSON safely even if wrapped in markdown code fences or prose. */
export function parseAIJson<T>(rawText: string): T {
  const trimmed = rawText.trim();

  // Strip ```json ... ``` fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch?.[1]?.trim() ?? trimmed;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    // Attempt to slice outermost object or array
    const firstObj = candidate.indexOf('{');
    const lastObj = candidate.lastIndexOf('}');
    if (firstObj !== -1 && lastObj > firstObj) {
      return JSON.parse(candidate.slice(firstObj, lastObj + 1)) as T;
    }
    const firstArr = candidate.indexOf('[');
    const lastArr = candidate.lastIndexOf(']');
    if (firstArr !== -1 && lastArr > firstArr) {
      return JSON.parse(candidate.slice(firstArr, lastArr + 1)) as T;
    }
    throw new Error('Yapay zekâ yanıtı geçerli JSON formatında ayrıştırılamadı.');
  }
}

export function normalizeErrorCategory(value: unknown): ErrorCategory {
  if (typeof value === 'string' && VALID_ERROR_CATEGORIES.has(value as ErrorCategory)) {
    return value as ErrorCategory;
  }
  return 'phrasing_naturalness';
}

export function clampScore(value: unknown, fallback = 75): number {
  const num = Number(value);
  if (Number.isNaN(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}
