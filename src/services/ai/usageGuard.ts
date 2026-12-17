import { toLocalDateKey } from '@/lib/dates';
import type { AIProviderType } from '@/types';

export type AIHealthStatus =
  | 'healthy'
  | 'quota_exceeded'
  | 'auth_error'
  | 'daily_cap_reached';

export interface AIUsageState {
  dateKey: string;
  requestsToday: number;
  lastStatus: AIHealthStatus;
  lastProvider?: AIProviderType;
  lastErrorMessageTr?: string;
  lastRawError?: string;
  lastUpdatedAt: string;
}

const USAGE_STORAGE_KEY = 'fluentforge_v1:ai_usage';
export const AI_USAGE_EVENT = 'fluentforge:ai-usage-updated';

function createFreshUsage(todayKey: string = toLocalDateKey()): AIUsageState {
  return {
    dateKey: todayKey,
    requestsToday: 0,
    lastStatus: 'healthy',
    lastUpdatedAt: new Date().toISOString(),
  };
}

export function readAIUsageState(): AIUsageState {
  const todayKey = toLocalDateKey();
  if (typeof window === 'undefined') return createFreshUsage(todayKey);

  try {
    const raw = window.localStorage.getItem(USAGE_STORAGE_KEY);
    if (!raw) return createFreshUsage(todayKey);
    const parsed = JSON.parse(raw) as Partial<AIUsageState>;

    // Automatically reset daily counter on a new local calendar day
    if (parsed.dateKey !== todayKey) {
      const fresh = createFreshUsage(todayKey);
      writeAIUsageState(fresh);
      return fresh;
    }

    return {
      dateKey: todayKey,
      requestsToday: typeof parsed.requestsToday === 'number' ? parsed.requestsToday : 0,
      lastStatus: parsed.lastStatus ?? 'healthy',
      lastProvider: parsed.lastProvider,
      lastErrorMessageTr: parsed.lastErrorMessageTr,
      lastRawError: parsed.lastRawError,
      lastUpdatedAt: parsed.lastUpdatedAt ?? new Date().toISOString(),
    };
  } catch {
    return createFreshUsage(todayKey);
  }
}

function writeAIUsageState(state: AIUsageState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent<AIUsageState>(AI_USAGE_EVENT, { detail: state }));
  } catch {
    // Ignore storage write errors
  }
}

/** Reads the user's configured daily request limit directly from persisted settings. */
function getConfiguredDailyLimit(): number {
  if (typeof window === 'undefined') return 60;
  try {
    const raw = window.localStorage.getItem('fluentforge_v1:settings');
    if (!raw) return 60;
    const parsed = JSON.parse(raw) as { dailyAIRequestLimit?: number };
    if (typeof parsed.dailyAIRequestLimit === 'number' && parsed.dailyAIRequestLimit >= 0) {
      return parsed.dailyAIRequestLimit;
    }
  } catch {
    // Fallback to safe default
  }
  return 60;
}

/**
 * Enforces the local daily request guardrail BEFORE calling Gemini/OpenAI
 * so accidental loops or heavy usage cannot trigger unexpected charges.
 */
export function assertWithinDailyLimit(provider: 'gemini' | 'openai'): void {
  const limit = getConfiguredDailyLimit();
  if (limit === 0) return;

  const state = readAIUsageState();
  if (state.requestsToday >= limit) {
    const messageTr = `Günlük güvenli AI istek limitine ulaştın (${state.requestsToday}/${limit}). Beklenmedik harcamayı önlemek için istek durduruldu.`;
    writeAIUsageState({
      ...state,
      lastStatus: 'daily_cap_reached',
      lastProvider: provider,
      lastErrorMessageTr: messageTr,
      lastUpdatedAt: new Date().toISOString(),
    });
    throw new Error(messageTr);
  }
}

/** Records a successful live AI API call and clears previous error alerts. */
export function recordAISuccess(provider: 'gemini' | 'openai'): void {
  const state = readAIUsageState();
  writeAIUsageState({
    dateKey: toLocalDateKey(),
    requestsToday: state.requestsToday + 1,
    lastStatus: 'healthy',
    lastProvider: provider,
    lastErrorMessageTr: undefined,
    lastRawError: undefined,
    lastUpdatedAt: new Date().toISOString(),
  });
}

/** Classifies HTTP/API failures and surfaces a global quota/auth alert banner if needed. */
export function recordAIFailure(
  provider: 'gemini' | 'openai',
  status: number,
  rawError: string
): void {
  const lower = rawError.toLowerCase();
  const state = readAIUsageState();

  const isQuota =
    status === 429 ||
    lower.includes('quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('insufficient_quota') ||
    lower.includes('rate limit') ||
    lower.includes('billing');

  const isAuth =
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid_api_key');

  if (isQuota) {
    writeAIUsageState({
      ...state,
      lastStatus: 'quota_exceeded',
      lastProvider: provider,
      lastErrorMessageTr:
        provider === 'gemini'
          ? 'Gemini API kullanım kotan veya bakiyen doldu (HTTP 429). İstenmeyen faturalandırma olmaması için Google AI Studio / faturalandırma ekranını kontrol et veya Demo Koç’a geç.'
          : 'OpenAI API bakiyen veya kotan doldu (HTTP 429). Faturalandırma ekranını kontrol et veya ücretsiz Gemini / Demo Koç’a geç.',
      lastRawError: rawError,
      lastUpdatedAt: new Date().toISOString(),
    });
    return;
  }

  if (isAuth) {
    writeAIUsageState({
      ...state,
      lastStatus: 'auth_error',
      lastProvider: provider,
      lastErrorMessageTr:
        'API anahtarın geçersiz, iptal edilmiş veya kısıtlanmış görünüyor. Ayarlar’dan anahtarını kontrol et.',
      lastRawError: rawError,
      lastUpdatedAt: new Date().toISOString(),
    });
  }
}

export function clearAIAlertStatus(): void {
  const state = readAIUsageState();
  writeAIUsageState({
    ...state,
    lastStatus: 'healthy',
    lastErrorMessageTr: undefined,
    lastRawError: undefined,
    lastUpdatedAt: new Date().toISOString(),
  });
}

export function resetDailyAIUsageCounter(): void {
  writeAIUsageState(createFreshUsage());
}
