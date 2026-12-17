import { DEFAULT_AI_MODELS } from '@/data/presets';
import { toLocalDateKey } from '@/lib/dates';
import { isCardDue } from '@/lib/sm2';
import type {
  AppSettings,
  DailyPlan,
  ReviewLog,
  RoleplaySession,
  SRSCard,
  StudySessionLog,
  UserProfile,
} from '@/types';
import type {
  AppBackupPayload,
  DataRepository,
  ListSRSCardsOptions,
} from './repository';

const STORAGE_PREFIX = 'fluentforge_v1';

const KEYS = {
  profile: `${STORAGE_PREFIX}:profile`,
  settings: `${STORAGE_PREFIX}:settings`,
  sessionApiKey: `${STORAGE_PREFIX}:session_api_key`,
  dailyPlans: `${STORAGE_PREFIX}:daily_plans`,
  srsCards: `${STORAGE_PREFIX}:srs_cards`,
  reviewLogs: `${STORAGE_PREFIX}:review_logs`,
  roleplaySessions: `${STORAGE_PREFIX}:roleplay_sessions`,
  studyLogs: `${STORAGE_PREFIX}:study_logs`,
} as const;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  ttsRate: 1,
  ttsVoiceURI: null,
  aiConfig: {
    provider: 'demo',
    apiKey: '',
    model: DEFAULT_AI_MODELS.demo,
  },
  autoAddMistakesToSRS: false,
  showTranslationsByDefault: false,
  dailyAIRequestLimit: 60,
  apiKeyStorageMode: 'local',
};

/**
 * Safe LocalStorage wrapper with in-memory fallback for private browsing
 * or restricted storage environments.
 */
class SafeBrowserStorage {
  private memoryFallback = new Map<string, string>();

  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // Fallback to in-memory store
    }
    return this.memoryFallback.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // Fallback to in-memory store
    }
    this.memoryFallback.set(key, value);
  }

  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // Fallback to in-memory store
    }
    this.memoryFallback.delete(key);
  }
}

export class LocalStorageRepository implements DataRepository {
  private storage = new SafeBrowserStorage();

  private readJson<T>(key: string, fallback: T): T {
    const raw = this.storage.getItem(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  private writeJson<T>(key: string, value: T): void {
    this.storage.setItem(key, JSON.stringify(value));
  }

  // --- User Profile ---
  async getProfile(): Promise<UserProfile | null> {
    return this.readJson<UserProfile | null>(KEYS.profile, null);
  }

  async saveProfile(profile: UserProfile): Promise<UserProfile> {
    const updated: UserProfile = {
      ...profile,
      updatedAt: new Date().toISOString(),
    };
    this.writeJson(KEYS.profile, updated);
    return updated;
  }

  private readSessionApiKey(): string {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        return window.sessionStorage.getItem(KEYS.sessionApiKey) ?? '';
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
    return '';
  }

  private writeSessionApiKey(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        if (key) {
          window.sessionStorage.setItem(KEYS.sessionApiKey, key);
        } else {
          window.sessionStorage.removeItem(KEYS.sessionApiKey);
        }
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  }

  // --- App Settings ---
  async getSettings(): Promise<AppSettings> {
    const stored = this.readJson<Partial<AppSettings> | null>(KEYS.settings, null);
    if (!stored) {
      return {
        ...DEFAULT_APP_SETTINGS,
        aiConfig: { ...DEFAULT_APP_SETTINGS.aiConfig },
      };
    }

    const storageMode = stored.apiKeyStorageMode === 'session' ? 'session' : 'local';
    const mergedAi = {
      ...DEFAULT_APP_SETTINGS.aiConfig,
      ...(stored.aiConfig ?? {}),
    };
    if (storageMode === 'session') {
      mergedAi.apiKey = this.readSessionApiKey();
    }

    return {
      ...DEFAULT_APP_SETTINGS,
      ...stored,
      apiKeyStorageMode: storageMode,
      dailyAIRequestLimit:
        typeof stored.dailyAIRequestLimit === 'number'
          ? stored.dailyAIRequestLimit
          : DEFAULT_APP_SETTINGS.dailyAIRequestLimit,
      aiConfig: mergedAi,
    };
  }

  async saveSettings(settings: AppSettings): Promise<AppSettings> {
    if (settings.apiKeyStorageMode === 'session') {
      // Keep API key strictly in sessionStorage (wiped when browser/app closes)
      this.writeSessionApiKey(settings.aiConfig.apiKey);
      const persisted: AppSettings = {
        ...settings,
        aiConfig: { ...settings.aiConfig, apiKey: '' },
      };
      this.writeJson(KEYS.settings, persisted);
    } else {
      this.writeSessionApiKey('');
      this.writeJson(KEYS.settings, settings);
    }
    return settings;
  }

  // --- Daily Plans ---
  async getDailyPlan(dateKey: string): Promise<DailyPlan | null> {
    const plans = this.readJson<DailyPlan[]>(KEYS.dailyPlans, []);
    return plans.find((plan) => plan.dateKey === dateKey) ?? null;
  }

  async saveDailyPlan(plan: DailyPlan): Promise<DailyPlan> {
    const plans = this.readJson<DailyPlan[]>(KEYS.dailyPlans, []);
    const index = plans.findIndex((item) => item.dateKey === plan.dateKey);
    if (index >= 0) {
      plans[index] = plan;
    } else {
      plans.unshift(plan);
    }
    // Keep most recent 60 days to stay well within LocalStorage quota
    const trimmed = plans
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .slice(0, 60);
    this.writeJson(KEYS.dailyPlans, trimmed);
    return plan;
  }

  async listDailyPlans(limit = 30): Promise<DailyPlan[]> {
    const plans = this.readJson<DailyPlan[]>(KEYS.dailyPlans, []);
    return plans
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .slice(0, limit);
  }

  // --- SRS Cards ---
  async listSRSCards(options?: ListSRSCardsOptions): Promise<SRSCard[]> {
    const cards = this.readJson<SRSCard[]>(KEYS.srsCards, []);
    const filtered = options?.includeArchived
      ? cards
      : cards.filter((card) => !card.archived);
    return filtered.sort((a, b) => a.sm2.dueDateKey.localeCompare(b.sm2.dueDateKey));
  }

  async getDueSRSCards(referenceDateKey: string = toLocalDateKey()): Promise<SRSCard[]> {
    const cards = await this.listSRSCards({ includeArchived: false });
    return cards.filter((card) => isCardDue(card, referenceDateKey));
  }

  async upsertSRSCard(card: SRSCard): Promise<SRSCard> {
    const cards = this.readJson<SRSCard[]>(KEYS.srsCards, []);
    const updated: SRSCard = {
      ...card,
      updatedAt: new Date().toISOString(),
    };
    const index = cards.findIndex((item) => item.id === card.id);
    if (index >= 0) {
      cards[index] = updated;
    } else {
      cards.unshift(updated);
    }
    this.writeJson(KEYS.srsCards, cards);
    return updated;
  }

  async deleteSRSCard(cardId: string): Promise<void> {
    const cards = this.readJson<SRSCard[]>(KEYS.srsCards, []);
    this.writeJson(
      KEYS.srsCards,
      cards.filter((card) => card.id !== cardId)
    );
  }

  // --- Review Logs ---
  async listReviewLogs(): Promise<ReviewLog[]> {
    return this.readJson<ReviewLog[]>(KEYS.reviewLogs, []);
  }

  async appendReviewLog(log: ReviewLog): Promise<ReviewLog> {
    const logs = this.readJson<ReviewLog[]>(KEYS.reviewLogs, []);
    logs.push(log);
    // Cap at 5,000 most recent logs for LocalStorage efficiency
    const trimmed = logs.length > 5000 ? logs.slice(logs.length - 5000) : logs;
    this.writeJson(KEYS.reviewLogs, trimmed);
    return log;
  }

  // --- Roleplay Sessions ---
  async listRoleplaySessions(): Promise<RoleplaySession[]> {
    const sessions = this.readJson<RoleplaySession[]>(KEYS.roleplaySessions, []);
    return sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  async getRoleplaySession(sessionId: string): Promise<RoleplaySession | null> {
    const sessions = this.readJson<RoleplaySession[]>(KEYS.roleplaySessions, []);
    return sessions.find((s) => s.id === sessionId) ?? null;
  }

  async saveRoleplaySession(session: RoleplaySession): Promise<RoleplaySession> {
    const sessions = this.readJson<RoleplaySession[]>(KEYS.roleplaySessions, []);
    const index = sessions.findIndex((s) => s.id === session.id);
    if (index >= 0) {
      sessions[index] = session;
    } else {
      sessions.unshift(session);
    }
    const trimmed = sessions
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, 50);
    this.writeJson(KEYS.roleplaySessions, trimmed);
    return session;
  }

  async deleteRoleplaySession(sessionId: string): Promise<void> {
    const sessions = this.readJson<RoleplaySession[]>(KEYS.roleplaySessions, []);
    this.writeJson(
      KEYS.roleplaySessions,
      sessions.filter((s) => s.id !== sessionId)
    );
  }

  // --- Study Analytics Logs ---
  async listStudyLogs(): Promise<StudySessionLog[]> {
    return this.readJson<StudySessionLog[]>(KEYS.studyLogs, []);
  }

  async appendStudyLog(log: StudySessionLog): Promise<StudySessionLog> {
    const logs = this.readJson<StudySessionLog[]>(KEYS.studyLogs, []);
    logs.push(log);
    this.writeJson(KEYS.studyLogs, logs);
    return log;
  }

  // --- Backup / Import / Reset ---
  async exportBackup(): Promise<AppBackupPayload> {
    const [
      profile,
      settings,
      dailyPlans,
      srsCards,
      reviewLogs,
      roleplaySessions,
      studyLogs,
    ] = await Promise.all([
      this.getProfile(),
      this.getSettings(),
      this.listDailyPlans(60),
      this.listSRSCards({ includeArchived: true }),
      this.listReviewLogs(),
      this.listRoleplaySessions(),
      this.listStudyLogs(),
    ]);

    // SECURITY: Never include raw API keys inside downloadable backup files.
    const sanitizedSettings: AppSettings = {
      ...settings,
      aiConfig: {
        ...settings.aiConfig,
        apiKey: '',
      },
    };

    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      profile,
      settings: sanitizedSettings,
      dailyPlans,
      srsCards,
      reviewLogs,
      roleplaySessions,
      studyLogs,
    };
  }

  async importBackup(payload: AppBackupPayload): Promise<void> {
    const existingSettings = await this.getSettings();
    const mergedSettings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...payload.settings,
      aiConfig: {
        ...DEFAULT_APP_SETTINGS.aiConfig,
        ...(payload.settings?.aiConfig ?? {}),
        // Preserve current device's local API key if the backup was redacted
        apiKey:
          payload.settings?.aiConfig?.apiKey || existingSettings.aiConfig.apiKey || '',
      },
    };

    if (payload.profile) {
      this.writeJson(KEYS.profile, payload.profile);
    } else {
      this.storage.removeItem(KEYS.profile);
    }
    await this.saveSettings(mergedSettings);
    this.writeJson(KEYS.dailyPlans, payload.dailyPlans ?? []);
    this.writeJson(KEYS.srsCards, payload.srsCards ?? []);
    this.writeJson(KEYS.reviewLogs, payload.reviewLogs ?? []);
    this.writeJson(KEYS.roleplaySessions, payload.roleplaySessions ?? []);
    this.writeJson(KEYS.studyLogs, payload.studyLogs ?? []);
  }

  async clearAll(): Promise<void> {
    Object.values(KEYS).forEach((key) => this.storage.removeItem(key));
    this.writeSessionApiKey('');
  }
}
