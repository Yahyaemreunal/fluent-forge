import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { computeDashboardSummary } from '@/lib/analytics';
import { toLocalDateKey } from '@/lib/dates';
import { isCardDue } from '@/lib/sm2';
import {
  DEFAULT_APP_SETTINGS,
  getRepository,
  type AppBackupPayload,
} from '@/services/storage';
import type {
  AppSettings,
  DailyPlan,
  DashboardSummary,
  ReviewLog,
  RoleplaySession,
  SRSCard,
  StudySessionLog,
  UserProfile,
} from '@/types';
import { useTheme } from './ThemeContext';

interface AppContextValue {
  isLoading: boolean;
  todayKey: string;
  profile: UserProfile | null;
  settings: AppSettings;
  todayPlan: DailyPlan | null;
  srsCards: SRSCard[];
  dueCards: SRSCard[];
  studyLogs: StudySessionLog[];
  roleplaySessions: RoleplaySession[];
  dashboardSummary: DashboardSummary;

  saveProfile: (profile: UserProfile) => Promise<UserProfile>;
  updateSettings: (
    updater: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)
  ) => Promise<AppSettings>;
  saveDailyPlan: (plan: DailyPlan) => Promise<DailyPlan>;
  upsertSRSCard: (card: SRSCard) => Promise<SRSCard>;
  deleteSRSCard: (cardId: string) => Promise<void>;
  recordReviewLog: (log: ReviewLog) => Promise<void>;
  saveRoleplaySession: (session: RoleplaySession) => Promise<RoleplaySession>;
  deleteRoleplaySession: (sessionId: string) => Promise<void>;
  appendStudyLog: (log: StudySessionLog) => Promise<void>;
  exportBackup: () => Promise<AppBackupPayload>;
  importBackup: (payload: AppBackupPayload) => Promise<void>;
  resetAllData: () => Promise<void>;
  refreshAll: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(() => getRepository('local'), []);
  const { setTheme } = useTheme();

  const [isLoading, setIsLoading] = useState(true);
  const [todayKey, setTodayKey] = useState(() => toLocalDateKey());
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [todayPlan, setTodayPlan] = useState<DailyPlan | null>(null);
  const [srsCards, setSrsCards] = useState<SRSCard[]>([]);
  const [studyLogs, setStudyLogs] = useState<StudySessionLog[]>([]);
  const [roleplaySessions, setRoleplaySessions] = useState<RoleplaySession[]>([]);

  const loadAll = useCallback(async () => {
    const currentDateKey = toLocalDateKey();
    setTodayKey(currentDateKey);
    const [
      loadedProfile,
      loadedSettings,
      loadedPlan,
      loadedCards,
      loadedStudyLogs,
      loadedSessions,
    ] = await Promise.all([
      repository.getProfile(),
      repository.getSettings(),
      repository.getDailyPlan(currentDateKey),
      repository.listSRSCards({ includeArchived: false }),
      repository.listStudyLogs(),
      repository.listRoleplaySessions(),
    ]);

    setProfile(loadedProfile);
    setSettings(loadedSettings);
    setTheme(loadedSettings.theme);
    setTodayPlan(loadedPlan);
    setSrsCards(loadedCards);
    setStudyLogs(loadedStudyLogs);
    setRoleplaySessions(loadedSessions);
    setIsLoading(false);
  }, [repository, setTheme]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const saveProfile = useCallback(
    async (nextProfile: UserProfile): Promise<UserProfile> => {
      const saved = await repository.saveProfile(nextProfile);
      setProfile(saved);
      return saved;
    },
    [repository]
  );

  const updateSettings = useCallback(
    async (
      updater: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)
    ): Promise<AppSettings> => {
      const current = await repository.getSettings();
      const next: AppSettings =
        typeof updater === 'function'
          ? updater(current)
          : {
              ...current,
              ...updater,
              aiConfig: updater.aiConfig
                ? { ...current.aiConfig, ...updater.aiConfig }
                : current.aiConfig,
            };
      const saved = await repository.saveSettings(next);
      setSettings(saved);
      setTheme(saved.theme);
      return saved;
    },
    [repository, setTheme]
  );

  const saveDailyPlan = useCallback(
    async (plan: DailyPlan): Promise<DailyPlan> => {
      const saved = await repository.saveDailyPlan(plan);
      if (saved.dateKey === toLocalDateKey()) {
        setTodayPlan(saved);
      }
      return saved;
    },
    [repository]
  );

  const upsertSRSCard = useCallback(
    async (card: SRSCard): Promise<SRSCard> => {
      const saved = await repository.upsertSRSCard(card);
      const refreshed = await repository.listSRSCards({ includeArchived: false });
      setSrsCards(refreshed);
      return saved;
    },
    [repository]
  );

  const deleteSRSCard = useCallback(
    async (cardId: string): Promise<void> => {
      await repository.deleteSRSCard(cardId);
      setSrsCards((prev) => prev.filter((c) => c.id !== cardId));
    },
    [repository]
  );

  const recordReviewLog = useCallback(
    async (log: ReviewLog): Promise<void> => {
      await repository.appendReviewLog(log);
    },
    [repository]
  );

  const saveRoleplaySession = useCallback(
    async (session: RoleplaySession): Promise<RoleplaySession> => {
      const saved = await repository.saveRoleplaySession(session);
      const refreshed = await repository.listRoleplaySessions();
      setRoleplaySessions(refreshed);
      return saved;
    },
    [repository]
  );

  const deleteRoleplaySession = useCallback(
    async (sessionId: string): Promise<void> => {
      await repository.deleteRoleplaySession(sessionId);
      setRoleplaySessions((prev) => prev.filter((s) => s.id !== sessionId));
    },
    [repository]
  );

  const appendStudyLog = useCallback(
    async (log: StudySessionLog): Promise<void> => {
      const saved = await repository.appendStudyLog(log);
      setStudyLogs((prev) => [...prev, saved]);
    },
    [repository]
  );

  const exportBackup = useCallback(
    () => repository.exportBackup(),
    [repository]
  );

  const importBackup = useCallback(
    async (payload: AppBackupPayload): Promise<void> => {
      await repository.importBackup(payload);
      await loadAll();
    },
    [repository, loadAll]
  );

  const resetAllData = useCallback(async (): Promise<void> => {
    await repository.clearAll();
    await loadAll();
  }, [repository, loadAll]);

  const dueCards = useMemo(
    () => srsCards.filter((card) => isCardDue(card, todayKey)),
    [srsCards, todayKey]
  );

  const dashboardSummary = useMemo(
    () =>
      computeDashboardSummary({
        studyLogs,
        srsCards,
        dailyGoalMinutes: profile?.dailyGoalMinutes ?? 30,
        todayKey,
      }),
    [studyLogs, srsCards, profile?.dailyGoalMinutes, todayKey]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      isLoading,
      todayKey,
      profile,
      settings,
      todayPlan,
      srsCards,
      dueCards,
      studyLogs,
      roleplaySessions,
      dashboardSummary,
      saveProfile,
      updateSettings,
      saveDailyPlan,
      upsertSRSCard,
      deleteSRSCard,
      recordReviewLog,
      saveRoleplaySession,
      deleteRoleplaySession,
      appendStudyLog,
      exportBackup,
      importBackup,
      resetAllData,
      refreshAll: loadAll,
    }),
    [
      isLoading,
      todayKey,
      profile,
      settings,
      todayPlan,
      srsCards,
      dueCards,
      studyLogs,
      roleplaySessions,
      dashboardSummary,
      saveProfile,
      updateSettings,
      saveDailyPlan,
      upsertSRSCard,
      deleteSRSCard,
      recordReviewLog,
      saveRoleplaySession,
      deleteRoleplaySession,
      appendStudyLog,
      exportBackup,
      importBackup,
      resetAllData,
      loadAll,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
}
