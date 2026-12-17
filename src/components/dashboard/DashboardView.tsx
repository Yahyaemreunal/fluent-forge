import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Clock,
  Flame,
  Layers,
  Mic,
  PenLine,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { ERROR_CATEGORY_META } from '@/data/presets';
import type { AppRoute, StudyActivityType } from '@/types';

interface DashboardViewProps {
  onNavigate: (route: AppRoute) => void;
}

const ACTIVITY_LABELS: Record<
  StudyActivityType,
  { label: string; icon: typeof BookOpen; colorClass: string }
> = {
  micro_reading: {
    label: 'Mikro Okuma & Dinleme',
    icon: BookOpen,
    colorClass: 'bg-brand-500/15 text-brand-500',
  },
  writing: {
    label: 'Aktif Yazma / Çeviri',
    icon: PenLine,
    colorClass: 'bg-sky-500/15 text-sky-500',
  },
  srs_review: {
    label: 'SM-2 Aralıklı Tekrar',
    icon: Layers,
    colorClass: 'bg-emerald-500/15 text-emerald-500',
  },
  roleplay: {
    label: 'Canlı Roleplay Oturumu',
    icon: Mic,
    colorClass: 'bg-purple-500/15 text-purple-500',
  },
};

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { profile, dashboardSummary, studyLogs } = useApp();

  const maxMinutesInWeek = Math.max(
    dashboardSummary.dailyGoalMinutes,
    ...dashboardSummary.last7DaysActivity.map((d) => d.minutes),
    10
  );

  const goalLineBottomPct = Math.min(
    95,
    Math.round((dashboardSummary.dailyGoalMinutes / maxMinutesInWeek) * 100)
  );

  const recentLogs = [...studyLogs]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            İlerleme &amp; Analiz Paneli
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Ölçülebilir gelişimini, günlük serini ve en çok tekrar ettiğin hata kategorilerini takip et.
          </p>
        </div>

        {profile && (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-brand-500/25 bg-brand-500/10 px-4 py-2 text-xs font-semibold text-brand-600 dark:text-brand-300">
            <Sparkles className="h-4 w-4" />
            Aktif Hedef: {profile.currentLevel} → {profile.targetLevel} (i+1)
          </div>
        )}
      </div>

      {/* 4 Core KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <Flame className="h-4 w-4 shrink-0 text-amber-500" /> Günlük Seri
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-900 dark:text-white">
            {dashboardSummary.currentStreakDays} gün
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            En uzun seri: {dashboardSummary.longestStreakDays} gün
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <Clock className="h-4 w-4 shrink-0 text-sky-500" /> Toplam Süre
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-900 dark:text-white">
            {dashboardSummary.totalStudyMinutes} dk
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            Bugün: {dashboardSummary.todayStudyMinutes} /{' '}
            {dashboardSummary.dailyGoalMinutes} dk
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <Trophy className="h-4 w-4 shrink-0 text-emerald-500" /> Kelimeler
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-900 dark:text-white">
            {dashboardSummary.totalWordsLearned}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            Kalıcılaşan kart: {dashboardSummary.masteredCardsCount}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('srs')}
          className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-4 text-left shadow-sm transition hover:border-brand-500/40 dark:border-zinc-800/80 dark:bg-surface-darkCard"
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <Layers className="h-4 w-4 shrink-0 text-brand-500" /> SRS Tekrarı
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-900 dark:text-white">
            {dashboardSummary.dueCardsCount}
            <span className="ml-1 text-xs font-normal text-zinc-400">
              / {dashboardSummary.totalSRSCards}
            </span>
          </div>
          <div className="mt-1 text-[11px] font-medium text-brand-600 dark:text-brand-400">
            Bekleyen kartları aç →
          </div>
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* 7-Day Study Duration Chart */}
        <section className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                Son 7 Günlük Çalışma Süresi
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Günlük hedef: {dashboardSummary.dailyGoalMinutes} dk
              </p>
            </div>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {dashboardSummary.last7DaysActivity.filter((d) => d.goalMet).length}/7 hedef tuttu
            </span>
          </div>

          <div className="relative mt-8 h-48">
            {/* Dashed Daily Goal Line */}
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-brand-500/40"
              style={{ bottom: `${goalLineBottomPct}%` }}
            >
              <span className="absolute -top-4 right-0 rounded bg-brand-500/10 px-1.5 py-0.5 text-[10px] font-medium text-brand-600 dark:text-brand-300">
                Hedef {dashboardSummary.dailyGoalMinutes} dk
              </span>
            </div>

            <div className="grid h-full grid-cols-7 items-end gap-2.5 pt-4">
              {dashboardSummary.last7DaysActivity.map((point) => {
                const heightPct =
                  point.minutes > 0
                    ? Math.max(8, Math.round((point.minutes / maxMinutesInWeek) * 100))
                    : 3;

                return (
                  <div
                    key={point.dateKey}
                    className="flex h-full flex-col items-center justify-end gap-2"
                  >
                    <div className="flex w-full flex-1 flex-col items-center justify-end gap-1">
                      {point.minutes > 0 && (
                        <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                          {point.minutes} dk
                        </span>
                      )}
                      <div
                        title={`${point.dateKey}: ${point.minutes} dk`}
                        className={`w-full rounded-t-xl transition-all duration-500 ${
                          point.goalMet
                            ? 'bg-emerald-500'
                            : point.minutes > 0
                              ? 'bg-brand-500'
                              : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      {point.labelTr}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Top 3 Most Frequent Error Categories */}
        <section className="flex flex-col justify-between rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                  En Sık Yapılan 3 Hata Kategorisi
                </h2>
              </div>
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Yazma ve Roleplay analizlerinden otomatik derlenen zayıf halkaların.
            </p>

            {dashboardSummary.topErrorCategories.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-zinc-200 p-6 text-center dark:border-zinc-800">
                <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Henüz hata analizi verisi oluşmadı.
                </p>
                <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Günlük Akış&apos;taki Aktif Yazma görevini veya bir Roleplay oturumunu tamamladığında en sık tekrarladığın 3 hata kategorisi burada görünecek.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {dashboardSummary.topErrorCategories.map((stat, idx) => {
                  const meta = ERROR_CATEGORY_META[stat.category];
                  return (
                    <div key={stat.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-900 dark:text-white">
                          {idx + 1}. {meta.labelTr}
                        </span>
                        <span className="font-mono text-zinc-500 dark:text-zinc-400">
                          {stat.count} kez (%{stat.percentage})
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-500"
                          style={{ width: `${Math.max(10, stat.percentage)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {meta.descriptionTr}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end border-t border-zinc-200/70 pt-4 dark:border-zinc-800/70">
            <button
              type="button"
              onClick={() => onNavigate('srs')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Hata Bankasında Çalış <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Recent Activity Feed */}
      <section className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            Son Çalışma Oturumları
          </h2>
          <span className="text-xs text-zinc-400">
            Toplam {dashboardSummary.totalSessionsCompleted} oturum
          </span>
        </div>

        {recentLogs.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-zinc-200 py-8 text-center dark:border-zinc-800">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              İlk aktif çalışma oturumuna hazır mısın?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('daily')}
                className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-500"
              >
                Günlük Akışa Başla
              </button>
              <button
                type="button"
                onClick={() => onNavigate('roleplay')}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Roleplay Studio&apos;yu Dene
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {recentLogs.map((log) => {
              const meta = ACTIVITY_LABELS[log.activityType];
              const Icon = meta.icon;
              const mins = Math.max(1, Math.round(log.durationSeconds / 60));

              return (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${meta.colorClass}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {meta.label}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {log.dateKey}
                        {log.cardsReviewed > 0
                          ? ` • ${log.cardsReviewed} kart tekrar edildi`
                          : ''}
                        {log.errorsRecorded.length > 0
                          ? ` • ${log.errorsRecorded.length} hata analiz edildi`
                          : ''}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {mins} dk
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
