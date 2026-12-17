import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  HelpCircle,
  Loader2,
  PenLine,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { ERROR_CATEGORY_META } from '@/data/presets';
import { toLocalDateKey } from '@/lib/dates';
import { generateId } from '@/lib/id';
import {
  createSRSCardFromError,
  createSRSCardFromUpgrade,
  findDuplicateSRSCard,
} from '@/lib/srsHelpers';
import { getAIService } from '@/services/ai';
import { speechService } from '@/services/speech';
import type {
  DetectedError,
  VocabularyUpgrade,
  WritingMode,
  WritingTask,
} from '@/types';

interface ActiveWritingStageProps {
  task: WritingTask;
  topicContext?: string;
  onUpdateTask: (updated: WritingTask) => Promise<void>;
  onCompleteStage: () => void;
}

export function ActiveWritingStage({
  task,
  topicContext,
  onUpdateTask,
  onCompleteStage,
}: ActiveWritingStageProps) {
  const { profile, settings, srsCards, upsertSRSCard, appendStudyLog } = useApp();

  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [visibleHints, setVisibleHints] = useState<Record<string, boolean>>({});
  const stageStartRef = useRef<number>(Date.now());

  const handleModeSwitch = async (nextMode: WritingMode) => {
    if (!profile || nextMode === task.mode) return;
    setSwitchingMode(true);
    setErrorMessage(null);
    try {
      const ai = getAIService(settings.aiConfig);
      const generated = await ai.generateWritingPrompts({
        profile,
        mode: nextMode,
        topicContext,
      });

      const nextTask: WritingTask = {
        ...task,
        mode: nextMode,
        status: 'pending',
        completedAt: undefined,
        items: generated.map((item) => ({
          id: generateId('wrt'),
          promptText: item.promptText,
          instructionTr: item.instructionTr,
          hintTr: item.hintTr,
          targetGrammarFocus: item.targetGrammarFocus,
          userResponse: '',
        })),
      };
      await onUpdateTask(nextTask);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Yeni yazma görevi üretilemedi.'
      );
    } finally {
      setSwitchingMode(false);
    }
  };

  const handleResponseChange = (itemId: string, value: string) => {
    const nextItems = task.items.map((item) =>
      item.id === itemId ? { ...item, userResponse: value } : item
    );
    void onUpdateTask({
      ...task,
      status: task.status === 'pending' ? 'in_progress' : task.status,
      items: nextItems,
    });
  };

  const handleEvaluate = async (itemId: string) => {
    if (!profile) return;
    const item = task.items.find((i) => i.id === itemId);
    if (!item || item.userResponse.trim().length < 4) return;

    setEvaluatingId(itemId);
    setErrorMessage(null);

    try {
      const ai = getAIService(settings.aiConfig);
      const feedback = await ai.evaluateWriting({
        promptText: item.promptText,
        mode: task.mode,
        userResponse: item.userResponse.trim(),
        profile,
      });

      // Optionally auto-add detected mistakes to SRS if user enabled it in Settings
      let processedErrors = feedback.errors;
      if (settings.autoAddMistakesToSRS && feedback.errors.length > 0) {
        processedErrors = await Promise.all(
          feedback.errors.map(async (err) => {
            const existing = findDuplicateSRSCard(
              srsCards,
              err.originalSegment,
              'error_correction'
            );
            const card =
              existing ??
              createSRSCardFromError(
                err,
                'writing_feedback',
                profile.targetLevel,
                item.id
              );
            if (!existing) {
              await upsertSRSCard(card);
            }
            return { ...err, addedToSRS: true, srsCardId: card.id };
          })
        );
      }

      const finalFeedback = { ...feedback, errors: processedErrors };
      const now = new Date();

      const nextItems = task.items.map((entry) =>
        entry.id === itemId
          ? {
              ...entry,
              submittedAt: now.toISOString(),
              feedback: finalFeedback,
            }
          : entry
      );

      const allEvaluated = nextItems.every((entry) => Boolean(entry.feedback));
      const elapsedSeconds = Math.max(
        30,
        Math.round((Date.now() - stageStartRef.current) / 1000)
      );

      await appendStudyLog({
        id: generateId('log'),
        dateKey: toLocalDateKey(now),
        activityType: 'writing',
        durationSeconds: Math.min(elapsedSeconds, 900),
        wordsLearned: 0,
        cardsReviewed: 0,
        errorsRecorded: processedErrors.map((e) => e.category),
        timestamp: now.toISOString(),
      });
      stageStartRef.current = Date.now();

      await onUpdateTask({
        ...task,
        status: allEvaluated ? 'completed' : 'in_progress',
        completedAt: allEvaluated ? now.toISOString() : task.completedAt,
        durationSeconds: task.durationSeconds + elapsedSeconds,
        items: nextItems,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Değerlendirme sırasında bir hata oluştu.'
      );
    } finally {
      setEvaluatingId(null);
    }
  };

  const handleAddErrorToSRS = async (itemId: string, err: DetectedError) => {
    if (!profile || err.addedToSRS) return;
    const existing = findDuplicateSRSCard(
      srsCards,
      err.originalSegment,
      'error_correction'
    );
    const card =
      existing ??
      createSRSCardFromError(err, 'writing_feedback', profile.targetLevel, itemId);

    if (!existing) {
      await upsertSRSCard(card);
    }

    const nextItems = task.items.map((item) => {
      if (item.id !== itemId || !item.feedback) return item;
      return {
        ...item,
        feedback: {
          ...item.feedback,
          errors: item.feedback.errors.map((e) =>
            e.id === err.id ? { ...e, addedToSRS: true, srsCardId: card.id } : e
          ),
        },
      };
    });

    await onUpdateTask({ ...task, items: nextItems });
  };

  const handleAddUpgradeToSRS = async (
    itemId: string,
    upgrade: VocabularyUpgrade
  ) => {
    if (upgrade.addedToSRS) return;
    const existing = findDuplicateSRSCard(
      srsCards,
      upgrade.basicWord,
      'expression_upgrade'
    );
    const card =
      existing ??
      createSRSCardFromUpgrade(upgrade, 'writing_feedback', itemId);

    if (!existing) {
      await upsertSRSCard(card);
    }

    const nextItems = task.items.map((item) => {
      if (item.id !== itemId || !item.feedback) return item;
      return {
        ...item,
        feedback: {
          ...item.feedback,
          vocabularyUpgrades: item.feedback.vocabularyUpgrades.map((u) =>
            u.id === upgrade.id
              ? { ...u, addedToSRS: true, srsCardId: card.id }
              : u
          ),
        },
      };
    });

    await onUpdateTask({ ...task, items: nextItems });
  };

  const evaluatedCount = task.items.filter((i) => Boolean(i.feedback)).length;
  const allCompleted = task.items.length > 0 && evaluatedCount === task.items.length;

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/80 dark:bg-surface-darkCard">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
            <PenLine className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Aktif Yazma &amp; Çeviri Görevi
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {evaluatedCount} / {task.items.length} görev değerlendirildi
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl bg-zinc-100 p-1 dark:bg-surface-darkElevated">
          <button
            type="button"
            disabled={switchingMode}
            onClick={() => void handleModeSwitch('translation')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              task.mode === 'translation'
                ? 'bg-white text-zinc-900 shadow-sm dark:bg-surface-darkCard dark:text-white'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            3 Cümle Çeviri (TR → EN)
          </button>
          <button
            type="button"
            disabled={switchingMode}
            onClick={() => void handleModeSwitch('open_prompt')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              task.mode === 'open_prompt'
                ? 'bg-white text-zinc-900 shadow-sm dark:bg-surface-darkCard dark:text-white'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            Açık Uçlu Yazma (3–4 Cümle)
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-600 dark:text-rose-300">
          {errorMessage}
        </div>
      )}

      {switchingMode ? (
        <div className="flex items-center justify-center gap-2 rounded-3xl border border-zinc-200/80 bg-white p-12 text-sm text-zinc-500 dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <Loader2 className="h-5 w-5 animate-spin text-brand-500" />
          Yeni yazma görevleri hazırlanıyor...
        </div>
      ) : (
        <div className="space-y-5">
          {task.items.map((item, idx) => {
            const isEvaluating = evaluatingId === item.id;
            const wordCount = item.userResponse
              .trim()
              .split(/\s+/)
              .filter(Boolean).length;
            const showHint = Boolean(visibleHints[item.id]);

            return (
              <div
                key={item.id}
                className="rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard sm:p-6"
              >
                {/* Prompt Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-500/15 text-xs font-bold text-brand-600 dark:text-brand-300">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      {item.instructionTr}
                    </span>
                  </div>

                  {item.hintTr && (
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleHints((prev) => ({
                          ...prev,
                          [item.id]: !prev[item.id],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      {showHint ? 'İpucunu Gizle' : 'İpucu Gör'}
                    </button>
                  )}
                </div>

                <p className="mt-3 text-base font-medium leading-relaxed text-zinc-900 dark:text-white">
                  {item.promptText}
                </p>

                {showHint && item.hintTr && (
                  <div className="mt-2.5 rounded-xl bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-300">
                    <strong>İpucu:</strong> {item.hintTr}
                  </div>
                )}

                {/* User Input */}
                <div className="mt-4">
                  <textarea
                    rows={task.mode === 'open_prompt' ? 5 : 3}
                    value={item.userResponse}
                    onChange={(e) => handleResponseChange(item.id, e.target.value)}
                    placeholder={
                      task.mode === 'translation'
                        ? 'İngilizce çevirini buraya yaz...'
                        : 'En az 3–4 akıcı İngilizce cümle yaz...'
                    }
                    className="w-full resize-y rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm leading-relaxed text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
                  />

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-zinc-400">{wordCount} kelime</span>
                    <button
                      type="button"
                      disabled={isEvaluating || item.userResponse.trim().length < 4}
                      onClick={() => void handleEvaluate(item.id)}
                      className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isEvaluating ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Analiz
                          Ediliyor...
                        </>
                      ) : item.feedback ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5" /> Tekrar Değerlendir
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5" /> AI ile Değerlendir
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* 3-Part AI Feedback */}
                {item.feedback && (
                  <div className="mt-6 space-y-4 border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80">
                    {/* Score + Encouragement */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 dark:text-brand-300">
                        <Sparkles className="h-4 w-4" /> 3&apos;lü AI Geri Bildirimi
                      </span>
                      <span className="rounded-full bg-brand-500/15 px-3 py-1 text-xs font-bold text-brand-600 dark:text-brand-300">
                        Skor: {item.feedback.overallScore} / 100
                      </span>
                    </div>

                    {/* 1. Native Polish */}
                    <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold tracking-wide text-emerald-600 dark:text-emerald-400">
                          1. Doğal Versiyon (Native Polish)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            speechService.speak(item.feedback!.nativePolish, {
                              rate: settings.ttsRate,
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-300"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> Dinle
                        </button>
                      </div>
                      <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-900 dark:text-white">
                        {item.feedback.nativePolish}
                      </p>
                      <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                        {item.feedback.nativePolishNoteTr}
                      </p>
                    </div>

                    {/* 2. Error Analysis */}
                    <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-surface-darkElevated">
                      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                        <AlertTriangle className="h-3.5 w-3.5" /> 2. Hata Analizi (
                        {item.feedback.errors.length})
                      </div>

                      {item.feedback.errors.length === 0 ? (
                        <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                          Belirgin bir gramer hatası tespit edilmedi! Harika iş.
                        </p>
                      ) : (
                        <div className="mt-3 space-y-2.5">
                          {item.feedback.errors.map((err) => {
                            const catMeta = ERROR_CATEGORY_META[err.category];
                            return (
                              <div
                                key={err.id}
                                className="rounded-xl border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-surface-darkCard"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="space-y-1">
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
                                      className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${catMeta.accentClass}`}
                                    >
                                      {catMeta.labelTr}
                                    </span>
                                  </div>

                                  <button
                                    type="button"
                                    disabled={err.addedToSRS}
                                    onClick={() => void handleAddErrorToSRS(item.id, err)}
                                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                      err.addedToSRS
                                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                        : 'bg-brand-600 text-white hover:bg-brand-500'
                                    }`}
                                  >
                                    {err.addedToSRS ? (
                                      <>
                                        <Check className="h-3 w-3" /> Hata Bankasında
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="h-3 w-3" /> Hata Bankasına Ekle
                                      </>
                                    )}
                                  </button>
                                </div>

                                <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                                  {err.explanationTr}
                                </p>
                                {err.ruleTipTr && (
                                  <p className="mt-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                    Kural: {err.ruleTipTr}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 3. Vocabulary Upgrades */}
                    {item.feedback.vocabularyUpgrades.length > 0 && (
                      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-surface-darkElevated">
                        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                          <TrendingUp className="h-3.5 w-3.5" /> 3. Daha Güçlü Kelime
                          Önerileri (Upgrade)
                        </div>
                        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                          {item.feedback.vocabularyUpgrades.map((up) => (
                            <div
                              key={up.id}
                              className="flex flex-col justify-between rounded-xl border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-surface-darkCard"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <div className="text-xs">
                                    <span className="text-zinc-500">{up.basicWord}</span>
                                    <span className="mx-1.5 text-zinc-400">→</span>
                                    <span className="font-semibold text-brand-600 dark:text-brand-300">
                                      {up.upgradedWord}
                                    </span>
                                  </div>
                                  <span className="rounded bg-brand-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand-600 dark:text-brand-300">
                                    {up.cefrLevel}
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
                                onClick={() => void handleAddUpgradeToSRS(item.id, up)}
                                className={`mt-2.5 inline-flex w-fit items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                  up.addedToSRS
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                    : 'border border-zinc-200 text-zinc-700 hover:border-brand-500 hover:text-brand-600 dark:border-zinc-700 dark:text-zinc-300'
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

                    <p className="text-xs italic text-zinc-500 dark:text-zinc-400">
                      {item.feedback.encouragementTr}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Next Stage Bar */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onCompleteStage}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold transition ${
            allCompleted
              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
              : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-surface-darkCard dark:text-zinc-200 dark:hover:bg-zinc-800'
          }`}
        >
          {allCompleted
            ? 'Yazma Tamamlandı • Günlük Tekrara Geç'
            : '3. Aşamaya (Günlük Tekrar) Geç'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
