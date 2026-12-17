import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { ERROR_CATEGORY_META } from '@/data/presets';
import {
  createSRSCardFromError,
  createSRSCardFromUpgrade,
  findDuplicateSRSCard,
} from '@/lib/srsHelpers';
import type { DetectedError, RoleplaySession, VocabularyUpgrade } from '@/types';

interface RoleplayReportViewProps {
  session: RoleplaySession;
  onUpdateSession: (updated: RoleplaySession) => Promise<void>;
  onBack: () => void;
}

function ScoreCard({
  label,
  score,
  barColor,
}: {
  label: string;
  score: number;
  barColor: string;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-surface-darkElevated">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {label}
        </span>
        <span className="text-xl font-bold text-zinc-900 dark:text-white">
          {score}
          <span className="text-xs font-normal text-zinc-400">/100</span>
        </span>
      </div>
      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

export function RoleplayReportView({
  session,
  onUpdateSession,
  onBack,
}: RoleplayReportViewProps) {
  const { profile, srsCards, upsertSRSCard } = useApp();
  const [showTranscript, setShowTranscript] = useState(false);

  const report = session.report;
  if (!report) return null;

  const handleAddError = async (err: DetectedError) => {
    if (err.addedToSRS) return;
    const existing = findDuplicateSRSCard(
      srsCards,
      err.originalSegment,
      'error_correction'
    );
    const card =
      existing ??
      createSRSCardFromError(
        err,
        'roleplay',
        profile?.targetLevel ?? 'B2',
        session.id
      );

    if (!existing) {
      await upsertSRSCard(card);
    }

    await onUpdateSession({
      ...session,
      report: {
        ...report,
        errors: report.errors.map((item) =>
          item.id === err.id
            ? { ...item, addedToSRS: true, srsCardId: card.id }
            : item
        ),
      },
    });
  };

  const handleAddUpgrade = async (upgrade: VocabularyUpgrade) => {
    if (upgrade.addedToSRS) return;
    const existing = findDuplicateSRSCard(
      srsCards,
      upgrade.basicWord,
      'expression_upgrade'
    );
    const card =
      existing ?? createSRSCardFromUpgrade(upgrade, 'roleplay', session.id);

    if (!existing) {
      await upsertSRSCard(card);
    }

    await onUpdateSession({
      ...session,
      report: {
        ...report,
        vocabularyUpgrades: report.vocabularyUpgrades.map((item) =>
          item.id === upgrade.id
            ? { ...item, addedToSRS: true, srsCardId: card.id }
            : item
        ),
      },
    });
  };

  const minutes = Math.max(1, Math.round(session.durationSeconds / 60));
  const userTurns = session.messages.filter((m) => m.role === 'user').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-surface-darkCard dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <ArrowLeft className="h-4 w-4" /> Senaryolara Dön
        </button>

        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          {userTurns} konuşma turu • ~{minutes} dk
        </span>
      </div>

      {/* Main Report Card */}
      <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-600 dark:text-brand-400">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
              Oturum Değerlendirme Raporu
            </div>
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-white">
              {session.scenarioTitle}
            </h1>
          </div>
        </div>

        {/* 3 Core Scores */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <ScoreCard
            label="Gramer Doğruluğu"
            score={report.grammarScore}
            barColor="bg-brand-500"
          />
          <ScoreCard
            label="Kelime Zenginliği"
            score={report.vocabularyScore}
            barColor="bg-sky-500"
          />
          <ScoreCard
            label="Akıcılık & İletişim"
            score={report.fluencyScore}
            barColor="bg-emerald-500"
          />
        </div>

        {/* Summary & Strengths */}
        <div className="mt-6 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-surface-darkElevated">
          <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
            {report.overallSummaryTr}
          </p>
          {report.strengthsTr.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {report.strengthsTr.map((str, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{str}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Detected Errors */}
        <div className="mt-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
            <AlertTriangle className="h-4 w-4 text-rose-500" />
            Tespit Edilen Hatalar ({report.errors.length})
          </h2>

          {report.errors.length === 0 ? (
            <p className="mt-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
              Bu oturumda kritik bir gramer hatası saptanmadı. İfade yükseltmelerine odaklanabilirsin!
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {report.errors.map((err) => {
                const catMeta = ERROR_CATEGORY_META[err.category];
                return (
                  <div
                    key={err.id}
                    className="rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-surface-darkElevated"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium text-rose-500 line-through">
                            {err.originalSegment}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {err.correctedSegment}
                          </span>
                        </div>
                        <span
                          className={`mt-1.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${catMeta.accentClass}`}
                        >
                          {catMeta.labelTr}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={err.addedToSRS}
                        onClick={() => void handleAddError(err)}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          err.addedToSRS
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : 'bg-brand-600 text-white hover:bg-brand-500'
                        }`}
                      >
                        {err.addedToSRS ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Hata Bankasında
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" /> Hata Bankasına Ekle
                          </>
                        )}
                      </button>
                    </div>

                    <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                      {err.explanationTr}
                    </p>
                    {err.ruleTipTr && (
                      <p className="mt-1 text-[11px] font-medium text-zinc-500">
                        İpucu: {err.ruleTipTr}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Vocabulary Upgrades */}
        {report.vocabularyUpgrades.length > 0 && (
          <div className="mt-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
              <TrendingUp className="h-4 w-4 text-brand-500" />
              Daha Güçlü İfade Önerileri (Upgrade)
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {report.vocabularyUpgrades.map((up) => (
                <div
                  key={up.id}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-surface-darkElevated"
                >
                  <div>
                    <div className="text-xs">
                      <span className="text-zinc-500">{up.basicWord}</span>
                      <span className="mx-1.5 text-zinc-400">→</span>
                      <span className="font-semibold text-brand-600 dark:text-brand-300">
                        {up.upgradedWord}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      {up.meaningTr}
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      &ldquo;{up.exampleInContext}&rdquo;
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={up.addedToSRS}
                    onClick={() => void handleAddUpgrade(up)}
                    className={`mt-3 inline-flex w-fit items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      up.addedToSRS
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'border border-zinc-200 bg-white text-zinc-700 hover:border-brand-500 hover:text-brand-600 dark:border-zinc-700 dark:bg-surface-darkCard dark:text-zinc-300'
                    }`}
                  >
                    {up.addedToSRS ? (
                      <>
                        <Check className="h-3 w-3" /> Bankada
                      </>
                    ) : (
                      <>
                        <Plus className="h-3 w-3" /> SRS Kartı Yap
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Next Practice Tip */}
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-brand-500/25 bg-brand-500/5 p-4">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
          <div>
            <div className="text-xs font-semibold text-brand-600 dark:text-brand-300">
              Sonraki Pratik Önerisi
            </div>
            <p className="mt-0.5 text-xs text-zinc-700 dark:text-zinc-300">
              {report.nextPracticeTipTr}
            </p>
          </div>
        </div>

        {/* Collapsible Transcript */}
        <div className="mt-6 border-t border-zinc-200/80 pt-4 dark:border-zinc-800/80">
          <button
            type="button"
            onClick={() => setShowTranscript((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
          >
            {showTranscript ? (
              <>
                <ChevronUp className="h-4 w-4" /> Konuşma Kaydını Gizle
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" /> Tüm Konuşma Kaydını Gör (
                {session.messages.length} mesaj)
              </>
            )}
          </button>

          {showTranscript && (
            <div className="mt-3 space-y-2">
              {session.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl px-3.5 py-2.5 text-xs ${
                    msg.role === 'user'
                      ? 'bg-brand-500/10 text-zinc-900 dark:text-zinc-100'
                      : 'bg-zinc-100 text-zinc-700 dark:bg-surface-darkElevated dark:text-zinc-300'
                  }`}
                >
                  <span className="font-semibold">
                    {msg.role === 'user' ? 'Sen: ' : 'AI: '}
                  </span>
                  {msg.content}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
