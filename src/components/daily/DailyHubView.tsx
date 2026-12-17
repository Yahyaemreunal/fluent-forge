import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Flame,
  Layers,
  Loader2,
  PenLine,
  RefreshCw,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { generateId } from '@/lib/id';
import { getAIService } from '@/services/ai';
import type {
  AppRoute,
  DailyPlan,
  DailyReviewTask,
  MicroReadingTask,
  WritingTask,
} from '@/types';
import { ActiveWritingStage } from './ActiveWritingStage';
import { DailyReviewStage } from './DailyReviewStage';
import { MicroReadingStage } from './MicroReadingStage';

interface DailyHubViewProps {
  onNavigate: (route: AppRoute) => void;
}

type StageId = 'reading' | 'writing' | 'review';

export function DailyHubView({ onNavigate }: DailyHubViewProps) {
  const {
    profile,
    settings,
    todayKey,
    todayPlan,
    dueCards,
    dashboardSummary,
    saveDailyPlan,
  } = useApp();

  const [activeStage, setActiveStage] = useState<StageId>('reading');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const generateFreshPlan = useCallback(
    async (avoidTitle?: string) => {
      if (!profile) return;
      setIsGenerating(true);
      setGenError(null);
      try {
        const ai = getAIService(settings.aiConfig);
        const [readingData, writingItems] = await Promise.all([
          ai.generateMicroReading({
            profile,
            recentTitles: avoidTitle ? [avoidTitle] : undefined,
          }),
          ai.generateWritingPrompts({
            profile,
            mode: 'translation',
          }),
        ]);

        const now = new Date().toISOString();
        const plan: DailyPlan = {
          id: generateId('plan'),
          dateKey: todayKey,
          currentLevel: profile.currentLevel,
          targetLevel: profile.targetLevel,
          reading: {
            ...readingData,
            id: generateId('rdg'),
            lookedUpWords: {},
            status: 'pending',
            durationSeconds: 0,
          },
          writing: {
            id: generateId('wtk'),
            mode: 'translation',
            items: writingItems.map((item) => ({
              id: generateId('wrt'),
              promptText: item.promptText,
              instructionTr: item.instructionTr,
              hintTr: item.hintTr,
              targetGrammarFocus: item.targetGrammarFocus,
              userResponse: '',
            })),
            status: 'pending',
            durationSeconds: 0,
          },
          review: {
            targetCardCount: dueCards.length,
            completedCardIds: [],
            status: 'pending',
            durationSeconds: 0,
          },
          createdAt: now,
        };

        await saveDailyPlan(plan);
        setActiveStage('reading');
      } catch (err) {
        setGenError(
          err instanceof Error
            ? err.message
            : 'Günlük plan oluşturulurken hata oluştu.'
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [profile, settings.aiConfig, todayKey, dueCards.length, saveDailyPlan]
  );

  // Auto-generate today's plan on first visit each day
  useEffect(() => {
    if (profile && !todayPlan && !isGenerating && !genError) {
      void generateFreshPlan();
    }
  }, [profile, todayPlan, isGenerating, genError, generateFreshPlan]);

  const handleUpdateReading = async (reading: MicroReadingTask) => {
    if (!todayPlan) return;
    const nextPlan: DailyPlan = { ...todayPlan, reading };
    if (
      reading.status === 'completed' &&
      todayPlan.writing.status === 'completed' &&
      todayPlan.review.status === 'completed'
    ) {
      nextPlan.completedAt = new Date().toISOString();
    }
    await saveDailyPlan(nextPlan);
  };

  const handleUpdateWriting = async (writing: WritingTask) => {
    if (!todayPlan) return;
    const nextPlan: DailyPlan = { ...todayPlan, writing };
    if (
      todayPlan.reading.status === 'completed' &&
      writing.status === 'completed' &&
      todayPlan.review.status === 'completed'
    ) {
      nextPlan.completedAt = new Date().toISOString();
    }
    await saveDailyPlan(nextPlan);
  };

  const handleUpdateReview = async (review: DailyReviewTask) => {
    if (!todayPlan) return;
    const nextPlan: DailyPlan = { ...todayPlan, review };
    if (
      todayPlan.reading.status === 'completed' &&
      todayPlan.writing.status === 'completed' &&
      review.status === 'completed'
    ) {
      nextPlan.completedAt = new Date().toISOString();
    }
    await saveDailyPlan(nextPlan);
  };

  const stages: Array<{
    id: StageId;
    step: number;
    title: string;
    subtitle: string;
    icon: typeof BookOpen;
    status: 'pending' | 'in_progress' | 'completed';
  }> = [
    {
      id: 'reading',
      step: 1,
      title: 'Mikro Okuma & Dinleme',
      subtitle: '5–10 dk • i+1 Metin + TTS',
      icon: BookOpen,
      status: todayPlan?.reading.status ?? 'pending',
    },
    {
      id: 'writing',
      step: 2,
      title: 'Aktif Yazma / Çeviri',
      subtitle: '10 dk • 3’lü AI Analizi',
      icon: PenLine,
      status: todayPlan?.writing.status ?? 'pending',
    },
    {
      id: 'review',
      step: 3,
      title: 'Günlük SM-2 Tekrar',
      subtitle: `5 dk • ${dueCards.length} bekleyen kart`,
      icon: Layers,
      status: todayPlan?.review.status ?? 'pending',
    },
  ];

  const completedStagesCount = stages.filter((s) => s.status === 'completed').length;
  const dailyProgressPct = Math.min(
    100,
    Math.round(
      (dashboardSummary.todayStudyMinutes /
        Math.max(1, dashboardSummary.dailyGoalMinutes)) *
        100
    )
  );

  return (
    <div className="space-y-6">
      {/* Daily Header Card */}
      <div className="rounded-3xl border border-zinc-200/80 bg-gradient-to-br from-brand-500/10 via-white to-sky-500/10 p-5 shadow-sm dark:border-zinc-800/80 dark:from-brand-500/15 dark:via-surface-darkCard dark:to-sky-500/10 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-brand-600 dark:text-brand-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Bugünün Çalışma Planı • {todayKey}</span>
              {profile && (
                <span className="rounded-md bg-brand-500/15 px-2 py-0.5">
                  {profile.currentLevel} → {profile.targetLevel}
                </span>
              )}
            </div>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              Merhaba, {profile?.displayName ?? 'Öğrenci'}
            </h1>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 sm:text-sm">
              Bugün <strong>{completedStagesCount}/3</strong> aşama tamamlandı • Günlük süre:{' '}
              <strong>
                {dashboardSummary.todayStudyMinutes} / {dashboardSummary.dailyGoalMinutes} dk
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Flame className="h-4 w-4" /> {dashboardSummary.currentStreakDays} gün seri
            </span>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void generateFreshPlan(todayPlan?.reading.title)}
              title="Bugün için yeni içerik üret"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white/80 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-white disabled:opacity-50 dark:border-zinc-700 dark:bg-surface-darkElevated dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              Yenile
            </button>
            {settings.aiConfig.provider === 'demo' && (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-brand-500/30 bg-brand-500/10 px-3 py-2 text-xs font-semibold text-brand-600 transition hover:bg-brand-500/20 dark:text-brand-300"
              >
                <Settings className="h-3.5 w-3.5" /> API Bağla
              </button>
            )}
          </div>
        </div>

        {/* Daily Goal Progress Bar */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-500 to-sky-500 transition-all duration-500"
            style={{ width: `${Math.max(dailyProgressPct, completedStagesCount * 33)}%` }}
          />
        </div>
      </div>

      {/* 3-Stage Stepper Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        {stages.map((stage) => {
          const Icon = stage.icon;
          const isActive = activeStage === stage.id;
          const isDone = stage.status === 'completed';

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setActiveStage(stage.id)}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                isActive
                  ? 'border-brand-500 bg-brand-500/10 ring-1 ring-brand-500/30'
                  : 'border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-surface-darkCard dark:hover:border-zinc-700'
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  isDone
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : isActive
                      ? 'bg-brand-600 text-white'
                      : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Aşama {stage.step}
                </div>
                <div className="text-sm font-semibold leading-snug text-zinc-900 dark:text-white">
                  {stage.title}
                </div>
                <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {stage.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Error State */}
      {genError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-600 dark:text-rose-300">
          <div className="font-semibold">Günlük plan üretilemedi</div>
          <p className="mt-1 text-xs">{genError}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => void generateFreshPlan()}
              className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              Tekrar Dene
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="rounded-xl border border-rose-500/30 px-3.5 py-1.5 text-xs font-medium"
            >
              API Ayarlarını Kontrol Et
            </button>
          </div>
        </div>
      )}

      {/* Loading / Active Stage */}
      {isGenerating || !todayPlan ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-zinc-200/80 bg-white p-14 text-center dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
          <div className="text-sm font-semibold text-zinc-900 dark:text-white">
            Kişisel i+1 Günlük Planın Hazırlanıyor...
          </div>
          <p className="max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
            İlgi alanlarına uygun 150–200 kelimelik okuma metni ve aktif çeviri görevleri üretiliyor.
          </p>
        </div>
      ) : (
        <>
          {activeStage === 'reading' && (
            <MicroReadingStage
              task={todayPlan.reading}
              onUpdateTask={handleUpdateReading}
              onCompleteStage={() => setActiveStage('writing')}
            />
          )}
          {activeStage === 'writing' && (
            <ActiveWritingStage
              task={todayPlan.writing}
              topicContext={todayPlan.reading.topic}
              onUpdateTask={handleUpdateWriting}
              onCompleteStage={() => setActiveStage('review')}
            />
          )}
          {activeStage === 'review' && (
            <DailyReviewStage
              task={todayPlan.review}
              onUpdateTask={handleUpdateReview}
              onNavigate={onNavigate}
            />
          )}
        </>
      )}
    </div>
  );
}
