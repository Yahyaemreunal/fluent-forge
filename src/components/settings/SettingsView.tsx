import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gauge,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  User,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  CEFR_OPTIONS,
  DAILY_GOAL_OPTIONS,
  DEFAULT_AI_MODELS,
  INTEREST_TOPIC_OPTIONS,
  LEARNING_GOAL_OPTIONS,
} from '@/data/presets';
import { CEFR_DESCRIPTORS, getTargetLevel } from '@/lib/cefr';
import {
  AI_PROVIDERS_METADATA,
  AI_USAGE_EVENT,
  clearAIAlertStatus,
  detectKeyProvider,
  readAIUsageState,
  resetDailyAIUsageCounter,
  sanitizeApiKey,
  testAIConnection,
  type AIUsageState,
  type ConnectionTestResult,
} from '@/services/ai';
import type { AppBackupPayload } from '@/services/storage';
import type {
  AIProviderType,
  ApiKeyStorageMode,
  CEFRLevel,
  DailyGoalMinutes,
  InterestTopic,
  LearningGoal,
  ThemeMode,
  TTSPlaybackRate,
} from '@/types';

const MODEL_SUGGESTIONS: Record<AIProviderType, string[]> = {
  gemini: [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash',
    'gemini-2.5-pro',
  ],
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
  demo: ['local-offline-coach'],
};

export function SettingsView() {
  const {
    profile,
    settings,
    saveProfile,
    updateSettings,
    exportBackup,
    importBackup,
    resetAllData,
  } = useApp();

  // AI settings local state
  const [provider, setProvider] = useState<AIProviderType>(settings.aiConfig.provider);
  const [apiKey, setApiKey] = useState(settings.aiConfig.apiKey);
  const [model, setModel] = useState(settings.aiConfig.model);
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
  const [showKey, setShowKey] = useState(false);
  const [aiSavedToast, setAiSavedToast] = useState(false);
  const [isTestingAI, setIsTestingAI] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);
  const [autoSwitchNotice, setAutoSwitchNotice] = useState<string | null>(null);
  const [aiUsage, setAiUsage] = useState<AIUsageState>(() => readAIUsageState());

  useEffect(() => {
    const onUsageUpdate = () => setAiUsage(readAIUsageState());
    window.addEventListener(AI_USAGE_EVENT, onUsageUpdate);
    return () => window.removeEventListener(AI_USAGE_EVENT, onUsageUpdate);
  }, []);

  useEffect(() => {
    setProvider(settings.aiConfig.provider);
    setApiKey(settings.aiConfig.apiKey);
    setModel(settings.aiConfig.model);
  }, [settings.aiConfig.provider, settings.aiConfig.apiKey, settings.aiConfig.model]);

  // Profile local state
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [currentLevel, setCurrentLevel] = useState<CEFRLevel>(
    profile?.currentLevel ?? 'B1'
  );
  const [primaryGoal, setPrimaryGoal] = useState<LearningGoal>(
    profile?.primaryGoal ?? 'daily_conversation'
  );
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<DailyGoalMinutes>(
    profile?.dailyGoalMinutes ?? 30
  );
  const [interests, setInterests] = useState<InterestTopic[]>(
    profile?.interests ?? ['technology']
  );
  const [customInterests, setCustomInterests] = useState<string[]>(
    profile?.customInterests ?? []
  );
  const [customInterestDraft, setCustomInterestDraft] = useState('');
  const [profileSavedToast, setProfileSavedToast] = useState(false);

  // Data management state
  const [confirmReset, setConfirmReset] = useState(false);
  const [dataMessage, setDataMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleProviderSelect = (nextProvider: AIProviderType) => {
    setProvider(nextProvider);
    setModel(DEFAULT_AI_MODELS[nextProvider]);
    setTestResult(null);
    setAutoSwitchNotice(null);
  };

  const handleApiKeyChange = (rawValue: string) => {
    setApiKey(rawValue);
    setTestResult(null);
    const detected = detectKeyProvider(rawValue);
    if (detected && detected !== provider) {
      setProvider(detected);
      setModel(DEFAULT_AI_MODELS[detected]);
      setAutoSwitchNotice(
        detected === 'gemini'
          ? 'Google Gemini anahtarı algılandı — sağlayıcı otomatik Gemini olarak seçildi.'
          : 'OpenAI anahtarı algılandı — sağlayıcı otomatik OpenAI olarak seçildi.'
      );
    } else {
      setAutoSwitchNotice(null);
    }
  };

  const handleTestAndSaveAI = async () => {
    const cleanedKey = sanitizeApiKey(apiKey);
    const detected = detectKeyProvider(cleanedKey);
    const effectiveProvider: AIProviderType =
      provider !== 'demo' && detected && detected !== provider
        ? detected
        : provider;
    const effectiveModel =
      effectiveProvider !== provider
        ? DEFAULT_AI_MODELS[effectiveProvider]
        : model.trim() || DEFAULT_AI_MODELS[effectiveProvider];

    setProvider(effectiveProvider);
    setApiKey(cleanedKey);

    if (effectiveProvider === 'demo') {
      await updateSettings({
        aiConfig: {
          provider: 'demo',
          apiKey: '',
          model: DEFAULT_AI_MODELS.demo,
        },
      });
      setTestResult({
        ok: true,
        messageTr: 'Çevrimdışı Demo Koç kaydedildi.',
      });
      setAiSavedToast(true);
      window.setTimeout(() => setAiSavedToast(false), 2200);
      return;
    }

    setIsTestingAI(true);
    setTestResult(null);
    try {
      const result = await testAIConnection({
        provider: effectiveProvider,
        apiKey: cleanedKey,
        model: effectiveModel,
      });

      setTestResult(result);
      if (result.availableModels && result.availableModels.length > 0) {
        setDiscoveredModels(result.availableModels);
      }

      const finalModel = result.resolvedModel || effectiveModel;
      setModel(finalModel);

      // Save even if user wants to keep their key after seeing diagnostics,
      // and definitely save on success with the verified working model.
      if (result.ok) {
        clearAIAlertStatus();
        await updateSettings({
          aiConfig: {
            provider: effectiveProvider,
            apiKey: cleanedKey,
            model: finalModel,
          },
        });
        setAiSavedToast(true);
        window.setTimeout(() => setAiSavedToast(false), 2500);
      }
    } finally {
      setIsTestingAI(false);
    }
  };

  const handleClearApiKeyOnly = async () => {
    setApiKey('');
    setTestResult(null);
    clearAIAlertStatus();
    await updateSettings({
      aiConfig: {
        provider: 'demo',
        apiKey: '',
        model: DEFAULT_AI_MODELS.demo,
      },
    });
  };

  const handleStorageModeChange = async (mode: ApiKeyStorageMode) => {
    await updateSettings({ apiKeyStorageMode: mode });
  };

  const handleDailyLimitChange = async (limit: number) => {
    clearAIAlertStatus();
    await updateSettings({ dailyAIRequestLimit: limit });
  };

  const handleSaveAI = async () => {
    const cleanedKey = sanitizeApiKey(apiKey);
    setApiKey(cleanedKey);
    clearAIAlertStatus();
    await updateSettings({
      aiConfig: {
        provider,
        apiKey: provider === 'demo' ? '' : cleanedKey,
        model: model.trim() || DEFAULT_AI_MODELS[provider],
      },
    });
    setAiSavedToast(true);
    window.setTimeout(() => setAiSavedToast(false), 2200);
  };

  const toggleInterest = (topic: InterestTopic) => {
    setInterests((prev) => {
      if (prev.includes(topic)) {
        if (prev.length === 1 && customInterests.length === 0) return prev;
        return prev.filter((item) => item !== topic);
      }
      return [...prev, topic];
    });
  };

  const handleAddCustomInterest = () => {
    const trimmed = customInterestDraft.trim();
    if (!trimmed) return;
    if (!customInterests.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setCustomInterests((prev) => [...prev, trimmed]);
    }
    setCustomInterestDraft('');
  };

  const handleSaveProfile = async () => {
    if (!profile) return;
    await saveProfile({
      ...profile,
      displayName: displayName.trim() || 'Öğrenci',
      currentLevel,
      targetLevel: getTargetLevel(currentLevel),
      primaryGoal,
      dailyGoalMinutes,
      interests: interests.length > 0 ? interests : ['technology'],
      customInterests,
    });
    setProfileSavedToast(true);
    window.setTimeout(() => setProfileSavedToast(false), 2200);
  };

  const handleExport = async () => {
    const payload = await exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fluentforge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setDataMessage('Yedek dosyası indirildi.');
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppBackupPayload;
      if (parsed.schemaVersion !== 1 || !parsed.settings) {
        setDataMessage('Geçersiz yedek dosyası formatı.');
        return;
      }
      await importBackup(parsed);
      setDataMessage('Yedek başarıyla geri yüklendi.');
    } catch {
      setDataMessage('Yedek dosyası okunamadı.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReset = async () => {
    await resetAllData();
    setConfirmReset(false);
  };

  const targetLevel = getTargetLevel(currentLevel);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
          Ayarlar
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Yapay zekâ bağlantını, i+1 öğrenme profilini, ses hızını ve yerel verilerini buradan yönet.
        </p>
      </div>

      {/* 1. AI Engine & API Key */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-500 dark:text-brand-400">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                Yapay Zekâ Motoru &amp; API Anahtarı
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Günlük i+1 metinler, 3&apos;lü yazma analizi ve canlı roleplay için sağlayıcı seç.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {(['gemini', 'openai', 'demo'] as AIProviderType[]).map((item) => {
            const meta = AI_PROVIDERS_METADATA[item];
            const selected = provider === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => handleProviderSelect(item)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  selected
                    ? 'border-brand-500 bg-brand-500/10 ring-1 ring-brand-500/40'
                    : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                }`}
              >
                <div className="text-sm font-semibold text-zinc-900 dark:text-white">
                  {meta.label}
                </div>
                <div className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {meta.defaultModel}
                </div>
              </button>
            );
          })}
        </div>

        {provider !== 'demo' && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="ai-api-key"
                  className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  API Anahtarı
                </label>
                {AI_PROVIDERS_METADATA[provider].docsUrl && (
                  <a
                    href={AI_PROVIDERS_METADATA[provider].docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                  >
                    Anahtar al <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="ai-api-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => handleApiKeyChange(e.target.value)}
                  placeholder={provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 pl-9 pr-10 font-mono text-sm text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                  aria-label={showKey ? 'Anahtarı gizle' : 'Anahtarı göster'}
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="ai-model"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Model
              </label>
              <select
                id="ai-model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 font-mono text-sm text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              >
                {Array.from(
                  new Set([
                    model,
                    ...MODEL_SUGGESTIONS[provider],
                    ...(provider === 'gemini' ? discoveredModels : []),
                  ].filter(Boolean))
                ).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {autoSwitchNotice && (
          <div className="mt-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs text-sky-700 dark:text-sky-300">
            {autoSwitchNotice}
          </div>
        )}

        {testResult && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
              testResult.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div className="min-w-0 space-y-1">
              <div className="font-medium">{testResult.messageTr}</div>
              {testResult.rawError && !testResult.ok && (
                <div className="break-words font-mono text-[11px] opacity-80">
                  Detay: {testResult.rawError}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600 dark:bg-surface-darkElevated dark:text-zinc-400">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
            API anahtarın yalnızca cihazının yerel belleğinde saklanır.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {provider !== 'demo' && (
              <button
                type="button"
                disabled={isTestingAI}
                onClick={() => void handleSaveAI()}
                className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Sadece Kaydet
              </button>
            )}
            <button
              type="button"
              disabled={isTestingAI}
              onClick={() => void handleTestAndSaveAI()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-500 disabled:opacity-60"
            >
              {isTestingAI ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Test Ediliyor...
                </>
              ) : aiSavedToast ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Kaydedildi
                </>
              ) : provider === 'demo' ? (
                'Demo Koçu Kaydet'
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5" /> Test Et &amp; Kaydet
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 1b. Security, Spend Guardrail & Quota Protection */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                Güvenlik, Kota &amp; Harcama Koruması
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Beklenmedik API harcamalarını engelle, günlük kullanımını izle ve anahtar saklama güvenliğini yönet.
              </p>
            </div>
          </div>

          <a
            href={
              provider === 'openai'
                ? 'https://platform.openai.com/settings/organization/billing/overview'
                : 'https://aistudio.google.com/usage'
            }
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-brand-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-brand-400 dark:hover:bg-zinc-800"
          >
            Kota &amp; Faturalandırma <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Live Daily Request Meter */}
        <div className="mt-5 rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-surface-darkElevated">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <Gauge className="h-4 w-4 text-brand-500" />
              Bugünkü Canlı AI İsteği ({aiUsage.dateKey})
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-zinc-900 dark:text-white">
                {aiUsage.requestsToday} /{' '}
                {settings.dailyAIRequestLimit === 0
                  ? '∞'
                  : settings.dailyAIRequestLimit}
              </span>
              {aiUsage.requestsToday > 0 && (
                <button
                  type="button"
                  onClick={() => resetDailyAIUsageCounter()}
                  title="Günlük sayacı sıfırla"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-3 w-3" /> Sıfırla
                </button>
              )}
            </div>
          </div>

          {settings.dailyAIRequestLimit > 0 && (
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className={`h-full rounded-full transition-all ${
                  aiUsage.requestsToday >= settings.dailyAIRequestLimit
                    ? 'bg-rose-500'
                    : aiUsage.requestsToday >=
                        Math.ceil(settings.dailyAIRequestLimit * 0.8)
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      (aiUsage.requestsToday / settings.dailyAIRequestLimit) * 100
                    )
                  )}%`,
                }}
              />
            </div>
          )}

          <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
            Limitin %80&apos;ine ulaşınca sarı uyarı, %100&apos;üne ulaşınca kırmızı koruma bandı açılır ve yeni ücretli/canlı istekler otomatik durdurulur. Gemini/OpenAI HTTP 429 (kota/bakiye bitti) döndüğünde de anında bildirim alırsın.
          </p>
        </div>

        {/* Daily Limit + Storage Mode */}
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Günlük Güvenli İstek Limiti
            </span>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {[
                { value: 30, label: '30' },
                { value: 60, label: '60' },
                { value: 120, label: '120' },
                { value: 0, label: 'Sınırsız' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void handleDailyLimitChange(opt.value)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    settings.dailyAIRequestLimit === opt.value
                      ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                      : 'border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              API Anahtarı Saklama Güvenliği
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleStorageModeChange('local')}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                  settings.apiKeyStorageMode === 'local'
                    ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                    : 'border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400'
                }`}
              >
                <div className="font-semibold">Bu Cihazda Kalıcı</div>
                <div className="text-[10px] opacity-75">Kendi telefonun için</div>
              </button>
              <button
                type="button"
                onClick={() => void handleStorageModeChange('session')}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                  settings.apiKeyStorageMode === 'session'
                    ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                    : 'border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400'
                }`}
              >
                <div className="font-semibold">Kapanınca Sil</div>
                <div className="text-[10px] opacity-75">Ortak cihazlar için</div>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200/70 pt-4 text-xs dark:border-zinc-800/70">
          <span className="text-zinc-500 dark:text-zinc-400">
            <strong className="text-zinc-700 dark:text-zinc-200">Otomatik Maskeleme Aktif:</strong>{' '}
            JSON yedek dosyalarına API anahtarın asla dahil edilmez.
          </span>
          {settings.aiConfig.apiKey && (
            <button
              type="button"
              onClick={() => void handleClearApiKeyOnly()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" /> Yalnızca API Anahtarını Sil
            </button>
          )}
        </div>
      </section>

      {/* 2. Learner Profile */}
      {profile && (
        <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500 dark:text-sky-400">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                Öğrenme Profili &amp; i+1 Hedefi
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Günlük görevler bu profildeki seviye, amaç ve ilgi alanlarına göre uyarlanır.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Görünen İsim
              </label>
              <input
                id="profile-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Adın"
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <span>Mevcut Seviye</span>
                <span className="text-brand-600 dark:text-brand-400">
                  Hedef (i+1): {targetLevel}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-2">
                {CEFR_OPTIONS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCurrentLevel(lvl)}
                    className={`rounded-xl border py-2 text-sm font-semibold transition ${
                      currentLevel === lvl
                        ? 'border-brand-500 bg-brand-600 text-white'
                        : 'border-zinc-200 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                {CEFR_DESCRIPTORS[currentLevel].iPlusOneHintTr}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-goal"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Ana Hedef
              </label>
              <select
                id="profile-goal"
                value={primaryGoal}
                onChange={(e) => setPrimaryGoal(e.target.value as LearningGoal)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              >
                {LEARNING_GOAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.labelTr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Günlük Hedef Süre
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {DAILY_GOAL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDailyGoalMinutes(opt.value)}
                    className={`rounded-xl border py-2 text-sm font-semibold transition ${
                      dailyGoalMinutes === opt.value
                        ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                        : 'border-zinc-200 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    {opt.value} dk
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interests */}
          <div className="mt-5">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              İlgi Alanları
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {INTEREST_TOPIC_OPTIONS.map((topic) => {
                const active = interests.includes(topic.value);
                return (
                  <button
                    key={topic.value}
                    type="button"
                    onClick={() => toggleInterest(topic.value)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                        : 'border-zinc-200 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {topic.labelTr}
                  </button>
                );
              })}
              {customInterests.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-300"
                >
                  {item}
                  <button
                    type="button"
                    onClick={() =>
                      setCustomInterests((prev) => prev.filter((c) => c !== item))
                    }
                    aria-label={`${item} etiketini kaldır`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={customInterestDraft}
                onChange={(e) => setCustomInterestDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomInterest();
                  }
                }}
                placeholder="Özel ilgi alanı ekle (örn: Gömülü Sistemler, Mimari...)"
                className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={handleAddCustomInterest}
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5" /> Ekle
              </button>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => void handleSaveProfile()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-500"
            >
              {profileSavedToast ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Profil Güncellendi
                </>
              ) : (
                'Profili Kaydet'
              )}
            </button>
          </div>
        </section>
      )}

      {/* 3. Appearance & Audio Preferences */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
            <Sliders className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              Görünüm &amp; Ses Tercihleri
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Tema, varsayılan dinleme hızı ve otomatik SRS ekleme davranışı.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Tema
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'dark', label: 'Koyu' },
                  { value: 'light', label: 'Açık' },
                  { value: 'system', label: 'Sistem' },
                ] as Array<{ value: ThemeMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void updateSettings({ theme: opt.value })}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    settings.theme === opt.value
                      ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                      : 'border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <Volume2 className="h-3.5 w-3.5" /> Varsayılan Dinleme Hızı (TTS)
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {([0.75, 1, 1.25] as TTSPlaybackRate[]).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => void updateSettings({ ttsRate: rate })}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    settings.ttsRate === rate
                      ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                      : 'border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-zinc-200/80 p-3.5 dark:border-zinc-800">
          <div>
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Hataları Otomatik SRS Bankasına Ekle
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Açık olduğunda yazma analizinde tespit edilen gramer hataları tek tık beklemeden SRS kartına dönüşür.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoAddMistakesToSRS}
            onChange={(e) =>
              void updateSettings({ autoAddMistakesToSRS: e.target.checked })
            }
            className="h-4 w-4 accent-brand-600"
          />
        </label>
      </section>

      {/* 4. Data Backup & Portability */}
      <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
          Veri Yönetimi &amp; Yedekleme
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Verilerin şu an cihazında (LocalStorage) tutulur. İstediğin zaman JSON yedeği alabilir veya yeni bir cihaza aktarabilirsin.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="h-4 w-4" /> JSON Dışa Aktar
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Upload className="h-4 w-4" /> JSON İçe Aktar
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="ml-auto inline-flex items-center gap-2 rounded-xl border border-rose-500/30 px-3.5 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
            >
              <Trash2 className="h-4 w-4" /> Tüm Verileri Sıfırla
            </button>
          ) : (
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-rose-500">Emin misin?</span>
              <button
                type="button"
                onClick={() => void handleReset()}
                className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Evet, Sıfırla
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-zinc-300 px-3 py-1.5 text-xs font-medium dark:border-zinc-700"
              >
                Vazgeç
              </button>
            </div>
          )}
        </div>

        {dataMessage && (
          <p className="mt-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {dataMessage}
          </p>
        )}
      </section>
    </div>
  );
}
