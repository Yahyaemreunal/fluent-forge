import type {
  AppSettings,
  DailyPlan,
  ReviewLog,
  RoleplaySession,
  SRSCard,
  StudySessionLog,
  UserProfile,
} from '@/types';

export interface AppBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  profile: UserProfile | null;
  settings: AppSettings;
  dailyPlans: DailyPlan[];
  srsCards: SRSCard[];
  reviewLogs: ReviewLog[];
  roleplaySessions: RoleplaySession[];
  studyLogs: StudySessionLog[];
}

export interface ListSRSCardsOptions {
  includeArchived?: boolean;
}

/**
 * Storage-agnostic asynchronous repository contract.
 * Keeping every operation Promise-based allows swapping LocalStorage/IndexedDB
 * for Supabase later without modifying UI components or business logic.
 */
export interface DataRepository {
  // User Profile
  getProfile(): Promise<UserProfile | null>;
  saveProfile(profile: UserProfile): Promise<UserProfile>;

  // App Settings (theme, TTS, AI provider & key)
  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<AppSettings>;

  // Daily Hub Plans (keyed by YYYY-MM-DD)
  getDailyPlan(dateKey: string): Promise<DailyPlan | null>;
  saveDailyPlan(plan: DailyPlan): Promise<DailyPlan>;
  listDailyPlans(limit?: number): Promise<DailyPlan[]>;

  // Smart Error & Vocabulary SRS Bank
  listSRSCards(options?: ListSRSCardsOptions): Promise<SRSCard[]>;
  getDueSRSCards(referenceDateKey?: string): Promise<SRSCard[]>;
  upsertSRSCard(card: SRSCard): Promise<SRSCard>;
  deleteSRSCard(cardId: string): Promise<void>;

  // SRS Review Logs
  listReviewLogs(): Promise<ReviewLog[]>;
  appendReviewLog(log: ReviewLog): Promise<ReviewLog>;

  // Roleplay Studio Sessions
  listRoleplaySessions(): Promise<RoleplaySession[]>;
  getRoleplaySession(sessionId: string): Promise<RoleplaySession | null>;
  saveRoleplaySession(session: RoleplaySession): Promise<RoleplaySession>;
  deleteRoleplaySession(sessionId: string): Promise<void>;

  // Study Analytics Logs
  listStudyLogs(): Promise<StudySessionLog[]>;
  appendStudyLog(log: StudySessionLog): Promise<StudySessionLog>;

  // Backup / Migration / Reset
  exportBackup(): Promise<AppBackupPayload>;
  importBackup(payload: AppBackupPayload): Promise<void>;
  clearAll(): Promise<void>;
}
