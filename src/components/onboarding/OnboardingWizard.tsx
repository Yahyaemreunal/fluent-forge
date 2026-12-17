import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  Wifi,
  X,
} from 'lucide-react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { useApp } from '@/context/AppContext';
import {
  CEFR_OPTIONS,
  DAILY_GOAL_OPTIONS,
  DEFAULT_AI_MODELS,
  INTEREST_TOPIC_OPTIONS,
  LEARNING_GOAL_OPTIONS,
} from '@/data/presets';
import { CEFR_DESCRIPTORS, getTargetLevel } from '@/lib/cefr';
import { generateId } from '@/lib/id';
import {
  AI_PROVIDERS_METADATA,
  detectKeyProvider,
  sanitizeApiKey,
  testAIConnection,
  type ConnectionTestResult,
} from '@/services/ai';
import type {
  AIProviderType,
  CEFRLevel,
  DailyGoalMinutes,
  InterestTopic,
  LearningGoal,
  UserProfile,
} from '@/types';

const TOTAL_STEPS = 4;

export function OnboardingWizard() {
  const { saveProfile, updateSettings } = useApp();

  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState('');
  const [currentLevel, setCurrentLevel] = useState<CEFRLevel>('B1');
  const [primaryGoal, setPrimaryGoal] = useState<LearningGoal>('business_interview');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<DailyGoalMinutes>(30);
  const [interests, setInterests] = useState<InterestTopic[]>(['technology', 'business']);
  const [customInterests, setCustomInterests] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState('');

  // Step 4: Optional AI setup
  const [provider, setProvider] = useState<AIProviderType>('demo');
  const [apiKey, setApiKey] = useState('');
  const [verifiedModel, setVerifiedModel] = useState<string | null>(null);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<ConnectionTestResult | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const targetLevel = getTargetLevel(currentLevel);
  const selectedLevelMeta = CEFR_DESCRIPTORS[currentLevel];

  const toggleInterest = (topic: InterestTopic) => {
    setInterests((prev) =>
      prev.includes(topic)
        ? prev.filter((item) => item !== topic)
        : [...prev, topic]
    );
  };

  const addCustomInterest = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (!customInterests.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setCustomInterests((prev) => [...prev, trimmed]);
    }
    setCustomInput('');
  };

  const canProceed = () => {
    if (step === 3) {
      return interests.length + customInterests.length >= 1;
    }
    return true;
  };

  const handleOnboardingKeyChange = (rawValue: string) => {
    setApiKey(rawValue);
    setKeyTestResult(null);
    setVerifiedModel(null);
    const detected = detectKeyProvider(rawValue);
    if (detected && detected !== provider) {
      setProvider(detected);
    }
  };

  const handleTestKey = async () => {
    const cleaned = sanitizeApiKey(apiKey);
    setApiKey(cleaned);
    setIsTestingKey(true);
    setKeyTestResult(null);
    try {
      const detected = detectKeyProvider(cleaned);
      const effectiveProvider =
        provider !== 'demo' && detected && detected !== provider ? detected : provider;
      if (effectiveProvider !== provider) setProvider(effectiveProvider);

      const res = await testAIConnection({
        provider: effectiveProvider,
        apiKey: cleaned,
        model: DEFAULT_AI_MODELS[effectiveProvider],
      });
      setKeyTestResult(res);
      if (res.ok && res.resolvedModel) {
        setVerifiedModel(res.resolvedModel);
      }
    } finally {
      setIsTestingKey(false);
    }
  };

  const handleFinish = async () => {
    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      const newProfile: UserProfile = {
        id: generateId('usr'),
        displayName: displayName.trim() || 'Öğrenci',
        currentLevel,
        targetLevel,
        primaryGoal,
        dailyGoalMinutes,
        interests: interests.length > 0 ? interests : ['technology'],
        customInterests,
        nativeLanguage: 'tr',
        onboardingCompleted: true,
        createdAt: now,
        updatedAt: now,
      };

      const cleanedKey = sanitizeApiKey(apiKey);
      const detected = detectKeyProvider(cleanedKey);
      const resolvedProvider: AIProviderType =
        provider !== 'demo' && !cleanedKey
          ? 'demo'
          : provider !== 'demo' && detected
            ? detected
            : provider;

      await updateSettings({
        aiConfig: {
          provider: resolvedProvider,
          apiKey: resolvedProvider === 'demo' ? '' : cleanedKey,
          model: verifiedModel || DEFAULT_AI_MODELS[resolvedProvider],
        },
      });
      await saveProfile(newProfile);
    } finally {
      setIsSubmitting(false);
    }
  };

  const progressPercent = (step / TOTAL_STEPS) * 100;

  return (
    <div className="min-h-screen bg-surface-light text-zinc-900 dark:bg-surface-dark dark:text-zinc-100">
      {/* Top Bar */}
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
              FluentForge
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Active Output • i+1 • SM-2 SRS
            </div>
          </div>
        </div>
        <ThemeToggle compact />
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-2 sm:px-6">
        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>Kişisel Çalışma Profili Kurulumu</span>
            <span>
              Adım {step} / {TOTAL_STEPS}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-500 to-sky-500 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Main Card */}
        <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-soft dark:border-zinc-800/80 dark:bg-surface-darkCard sm:p-8">
          {/* STEP 1: Name & CEFR Level */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  Prensip: i+1 Seviye Kalibrasyonu
                </span>
                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                  Mevcut İngilizce seviyeni seç
                </h1>
                <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                  Tüm okuma metinleri, yazma görevleri ve roleplay diyalogları seviyenden tam bir tık yukarıda (<strong className="text-zinc-700 dark:text-zinc-200">i+1</strong>) üretilecek.
                </p>
              </div>

              <div>
                <label
                  htmlFor="onboarding-name"
                  className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Sana nasıl hitap edelim? (İsteğe bağlı)
                </label>
                <input
                  id="onboarding-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Örn: Emre"
                  className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {CEFR_OPTIONS.map((lvl) => {
                  const meta = CEFR_DESCRIPTORS[lvl];
                  const selected = currentLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setCurrentLevel(lvl)}
                      className={`group rounded-2xl border p-4 text-left transition ${
                        selected
                          ? 'border-brand-500 bg-brand-500/10 ring-1 ring-brand-500/40'
                          : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-lg font-bold text-zinc-900 dark:text-white">
                          {lvl}
                        </span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                            selected
                              ? 'bg-brand-600 text-white'
                              : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          Hedef: {meta.targetLevel}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {meta.titleTr}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {meta.summaryTr}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Live i+1 Preview Banner */}
              <div className="rounded-2xl border border-brand-500/25 bg-brand-500/5 p-4 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                <span className="font-semibold text-brand-600 dark:text-brand-300">
                  {currentLevel} → {targetLevel} (i+1) Planı:{' '}
                </span>
                {selectedLevelMeta.iPlusOneHintTr}
              </div>
            </div>
          )}

          {/* STEP 2: Learning Goal & Daily Time */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                  <Target className="h-3.5 w-3.5" /> Odak &amp; Ritim
                </span>
                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                  Ana hedefin ve günlük süren nedir?
                </h1>
                <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                  Çeviri cümleleri, kelime yükseltmeleri (Upgrade) ve roleplay önerileri bu odağa göre şekillenir.
                </p>
              </div>

              <div>
                <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Ana Hedef
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {LEARNING_GOAL_OPTIONS.map((goal) => {
                    const selected = primaryGoal === goal.value;
                    return (
                      <button
                        key={goal.value}
                        type="button"
                        onClick={() => setPrimaryGoal(goal.value)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          selected
                            ? 'border-brand-500 bg-brand-500/10 ring-1 ring-brand-500/40'
                            : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                            {goal.labelTr}
                          </span>
                          {selected && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                          {goal.descriptionTr}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Clock className="h-3.5 w-3.5" /> Günlük Hedef Süre
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {DAILY_GOAL_OPTIONS.map((opt) => {
                    const selected = dailyGoalMinutes === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDailyGoalMinutes(opt.value)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          selected
                            ? 'border-brand-500 bg-brand-500/10 ring-1 ring-brand-500/40'
                            : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-base font-bold text-zinc-900 dark:text-white">
                            {opt.value} dk
                          </span>
                          {opt.badge && (
                            <span className="rounded-md bg-brand-500/15 px-2 py-0.5 text-[10px] font-semibold text-brand-600 dark:text-brand-300">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                          {opt.descriptionTr}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Interests */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                  Kişiselleştirilmiş İçerik
                </span>
                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                  Hangi konular ilgini çeker?
                </h1>
                <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                  Günlük 150–200 kelimelik mikro okuma metinleri ve yazma soruları seçtiğin alanlardan üretilir. En az 1 konu seç.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {INTEREST_TOPIC_OPTIONS.map((topic) => {
                  const selected = interests.includes(topic.value);
                  return (
                    <button
                      key={topic.value}
                      type="button"
                      onClick={() => toggleInterest(topic.value)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition ${
                        selected
                          ? 'border-brand-500 bg-brand-600 text-white shadow-sm'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                      {topic.labelTr}
                    </button>
                  );
                })}

                {customInterests.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-300"
                  >
                    {item}
                    <button
                      type="button"
                      onClick={() =>
                        setCustomInterests((prev) => prev.filter((c) => c !== item))
                      }
                      aria-label={`${item} kaldır`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="pt-2">
                <label
                  htmlFor="custom-interest"
                  className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Listede olmayan kendi alanını ekle
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="custom-interest"
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomInterest();
                      }
                    }}
                    placeholder="Örn: Gömülü Sistemler, Yapay Zekâ, Ekonomi..."
                    className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={addCustomInterest}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Plus className="h-4 w-4" /> Ekle
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Optional AI Key & Final Summary */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  <Cpu className="h-3.5 w-3.5" /> Yapay Zekâ Bağlantısı (Opsiyonel)
                </span>
                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                  Son dokunuş: AI motorunu seç
                </h1>
                <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                  İstersen şimdi Gemini veya OpenAI API anahtarını gir, istersen hemen ücretsiz çevrimdışı Demo Koç ile başlayıp sonra Ayarlar&apos;dan ekle.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {(['demo', 'gemini', 'openai'] as AIProviderType[]).map((item) => {
                  const meta = AI_PROVIDERS_METADATA[item];
                  const selected = provider === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setProvider(item)}
                      className={`rounded-2xl border p-3.5 text-left transition ${
                        selected
                          ? 'border-brand-500 bg-brand-500/10 ring-1 ring-brand-500/40'
                          : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="text-sm font-semibold text-zinc-900 dark:text-white">
                        {item === 'demo' ? 'Şimdilik Demo Koç' : meta.label}
                      </div>
                      <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {item === 'demo'
                          ? 'Anahtar gerektirmez, anında dene'
                          : `Varsayılan: ${meta.defaultModel}`}
                      </div>
                    </button>
                  );
                })}
              </div>

              {provider !== 'demo' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="onboarding-api-key"
                      className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      {AI_PROVIDERS_METADATA[provider].label} Anahtarı
                    </label>
                    <a
                      href={AI_PROVIDERS_METADATA[provider].docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                    >
                      API anahtarı al <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                      <input
                        id="onboarding-api-key"
                        type={showKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={(e) => handleOnboardingKeyChange(e.target.value)}
                        placeholder={provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                        autoComplete="off"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 pl-9 pr-10 font-mono text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                      >
                        {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={isTestingKey || !apiKey.trim()}
                      onClick={() => void handleTestKey()}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-2.5 text-xs font-semibold text-brand-600 transition hover:bg-brand-500/20 disabled:opacity-50 dark:text-brand-300"
                    >
                      {isTestingKey ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Test...
                        </>
                      ) : (
                        <>
                          <Wifi className="h-3.5 w-3.5" /> Anahtarı Test Et
                        </>
                      )}
                    </button>
                  </div>
                  {keyTestResult && (
                    <div
                      className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                        keyTestResult.ok
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {keyTestResult.ok ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="font-medium">{keyTestResult.messageTr}</div>
                        {keyTestResult.rawError && !keyTestResult.ok && (
                          <div className="break-words font-mono text-[11px] opacity-80">
                            Detay: {keyTestResult.rawError}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  <p className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                    Anahtar sadece cihazındaki yerel bellekte tutulur. Boş bırakırsan Demo Koç ile devam edilir.
                  </p>
                </div>
              )}

              {/* Summary Card */}
              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-surface-darkElevated">
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Kişisel Program Özeti
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-[11px] text-zinc-500">Seviye (i+1)</dt>
                    <dd className="font-semibold text-brand-600 dark:text-brand-400">
                      {currentLevel} → {targetLevel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-zinc-500">Günlük Hedef</dt>
                    <dd className="font-semibold text-zinc-900 dark:text-white">
                      {dailyGoalMinutes} dk / gün
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-zinc-500">Ana Odak</dt>
                    <dd className="truncate font-semibold text-zinc-900 dark:text-white">
                      {LEARNING_GOAL_OPTIONS.find((g) => g.value === primaryGoal)
                        ?.labelTr ?? primaryGoal}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-zinc-500">İlgi Alanı</dt>
                    <dd className="font-semibold text-zinc-900 dark:text-white">
                      {interests.length + customInterests.length} konu
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-8 flex items-center justify-between border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <ArrowLeft className="h-4 w-4" /> Geri
              </button>
            ) : (
              <div />
            )}

            {step < TOTAL_STEPS ? (
              <button
                type="button"
                disabled={!canProceed()}
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Devam Et <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleFinish()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-sky-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
              >
                <Rocket className="h-4 w-4" />
                {isSubmitting ? 'Hazırlanıyor...' : 'Çalışma Planımı Başlat'}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
