import { useState } from 'react';
import { CheckCircle2, Layers, Sparkles } from 'lucide-react';
import { FlashcardReviewer } from '@/components/srs/FlashcardReviewer';
import { useApp } from '@/context/AppContext';
import type { AppRoute, DailyReviewTask } from '@/types';

interface DailyReviewStageProps {
  task: DailyReviewTask;
  onUpdateTask: (updated: DailyReviewTask) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export function DailyReviewStage({
  task,
  onUpdateTask,
  onNavigate,
}: DailyReviewStageProps) {
  const { dueCards, srsCards } = useApp();
  const [practiceAllMode, setPracticeAllMode] = useState(false);

  const cardsToStudy =
    dueCards.length > 0
      ? dueCards
      : practiceAllMode
        ? srsCards.slice(0, 8)
        : [];

  const handleCardReviewed = (cardId: string) => {
    if (task.completedCardIds.includes(cardId)) return;
    void onUpdateTask({
      ...task,
      status: 'in_progress',
      completedCardIds: [...task.completedCardIds, cardId],
    });
  };

  const handleComplete = (summary: {
    reviewedCount: number;
    durationSeconds: number;
  }) => {
    void onUpdateTask({
      ...task,
      targetCardCount: Math.max(task.targetCardCount, summary.reviewedCount),
      status: 'completed',
      completedAt: new Date().toISOString(),
      durationSeconds: task.durationSeconds + summary.durationSeconds,
    });
  };

  if (cardsToStudy.length > 0) {
    return (
      <div className="mx-auto max-w-2xl">
        <FlashcardReviewer
          cards={cardsToStudy}
          onCardReviewed={handleCardReviewed}
          onSessionComplete={handleComplete}
        />
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-zinc-200/80 bg-white p-8 text-center shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
        {task.status === 'completed' ? (
          <CheckCircle2 className="h-6 w-6" />
        ) : (
          <Sparkles className="h-6 w-6" />
        )}
      </div>
      <h3 className="mt-4 text-lg font-semibold text-zinc-900 dark:text-white">
        {task.status === 'completed'
          ? 'Bugünkü SM-2 Tekrarları Tamamlandı!'
          : 'Bugün Tekrar Zamanı Gelen Kart Yok'}
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
        {srsCards.length === 0
          ? '1. Aşamadaki metinden bilmediğin kelimelere tıklayarak veya 2. Aşamadaki yazma hatalarını tek tıkla ekleyerek kişisel SRS desteni oluşturabilirsin.'
          : `Bankanda toplam ${srsCards.length} kart kayıtlı ve hepsi takviminde güncel. İstersen ek pratik yapabilir veya bugünkü aşamayı tamamlandı işaretleyebilirsin.`}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {srsCards.length > 0 && (
          <button
            type="button"
            onClick={() => setPracticeAllMode(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-500"
          >
            <Layers className="h-4 w-4" /> Ekstra Kart Pratiği Başlat
          </button>
        )}

        {task.status !== 'completed' && (
          <button
            type="button"
            onClick={() =>
              void onUpdateTask({
                ...task,
                status: 'completed',
                completedAt: new Date().toISOString(),
              })
            }
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            Günlük Tekrarı Tamamlandı İşaretle
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('srs')}
          className="rounded-xl border border-zinc-200 px-4 py-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          SRS Bankasına Git
        </button>
      </div>
    </div>
  );
}
