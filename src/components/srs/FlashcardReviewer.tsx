import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { ERROR_CATEGORY_META } from '@/data/presets';
import { toLocalDateKey } from '@/lib/dates';
import { generateId } from '@/lib/id';
import {
  calculateNextSM2,
  formatIntervalTr,
  previewSM2Intervals,
} from '@/lib/sm2';
import { speechService } from '@/services/speech';
import type { SM2Rating, SRSCard, SRSCardType } from '@/types';

interface FlashcardReviewerProps {
  cards: SRSCard[];
  onCardReviewed?: (cardId: string, rating: SM2Rating) => void;
  onSessionComplete?: (summary: {
    reviewedCount: number;
    durationSeconds: number;
  }) => void;
  onExit?: () => void;
}

const CARD_TYPE_META: Record<
  SRSCardType,
  { badge: string; promptLabel: string; badgeClass: string }
> = {
  vocabulary: {
    badge: 'Kelime',
    promptLabel: 'Türkçe anlamını ve doğal kullanımını zihninde canlandır:',
    badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  },
  error_correction: {
    badge: 'Hata Düzeltme',
    promptLabel: 'Bu hatalı ifadeyi doğru ve doğal İngilizceye çevir:',
    badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
  },
  expression_upgrade: {
    badge: 'İfade Yükseltme (i+1)',
    promptLabel: 'Bu temel ifadenin daha güçlü i+1 karşılığını hatırla:',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  },
};

export function FlashcardReviewer({
  cards,
  onCardReviewed,
  onSessionComplete,
  onExit,
}: FlashcardReviewerProps) {
  const { settings, upsertSRSCard, recordReviewLog, appendStudyLog } = useApp();

  // Freeze queue snapshot at session mount so live SRS updates don't shift indices mid-session
  const [queue] = useState<SRSCard[]>(() => cards);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [stats, setStats] = useState<Record<SM2Rating, number>>({
    hard: 0,
    medium: 0,
    easy: 0,
  });

  const sessionStartRef = useRef<number>(Date.now());
  const cardStartRef = useRef<number>(Date.now());

  const currentCard = queue[index];

  const intervalPreview = useMemo(
    () => (currentCard ? previewSM2Intervals(currentCard.sm2) : null),
    [currentCard]
  );

  const handleSpeak = (text: string) => {
    speechService.speak(text, {
      rate: settings.ttsRate,
      voiceURI: settings.ttsVoiceURI,
    });
  };

  const handleRate = useCallback(
    async (rating: SM2Rating) => {
      if (!currentCard || !revealed) return;

      const now = new Date();
      const responseTimeMs = Date.now() - cardStartRef.current;
      const nextSM2 = calculateNextSM2(currentCard.sm2, rating, now);

      const updatedCard: SRSCard = {
        ...currentCard,
        sm2: nextSM2,
        updatedAt: now.toISOString(),
      };

      await upsertSRSCard(updatedCard);
      await recordReviewLog({
        id: generateId('rev'),
        cardId: currentCard.id,
        rating,
        previousIntervalDays: currentCard.sm2.intervalDays,
        newIntervalDays: nextSM2.intervalDays,
        previousEaseFactor: currentCard.sm2.easeFactor,
        newEaseFactor: nextSM2.easeFactor,
        reviewedAt: now.toISOString(),
        dateKey: toLocalDateKey(now),
        responseTimeMs,
      });

      onCardReviewed?.(currentCard.id, rating);
      setStats((prev) => ({ ...prev, [rating]: prev[rating] + 1 }));

      if (index + 1 >= queue.length) {
        const durationSeconds = Math.max(
          15,
          Math.round((Date.now() - sessionStartRef.current) / 1000)
        );
        await appendStudyLog({
          id: generateId('log'),
          dateKey: toLocalDateKey(now),
          activityType: 'srs_review',
          durationSeconds,
          wordsLearned: 0,
          cardsReviewed: queue.length,
          errorsRecorded: [],
          timestamp: now.toISOString(),
        });
        setCompleted(true);
        onSessionComplete?.({ reviewedCount: queue.length, durationSeconds });
      } else {
        setIndex((i) => i + 1);
        setRevealed(false);
        cardStartRef.current = Date.now();
      }
    },
    [
      currentCard,
      revealed,
      index,
      queue.length,
      upsertSRSCard,
      recordReviewLog,
      appendStudyLog,
      onCardReviewed,
      onSessionComplete,
    ]
  );

  // Keyboard shortcuts: Space to reveal, 1/2/3 to rate
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (completed) return;
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (event.code === 'Space' && !revealed) {
        event.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        if (event.key === '1') void handleRate('hard');
        if (event.key === '2') void handleRate('medium');
        if (event.key === '3') void handleRate('easy');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [completed, revealed, handleRate]);

  if (queue.length === 0) {
    return (
      <div className="rounded-3xl border border-zinc-200/80 bg-white p-8 text-center dark:border-zinc-800/80 dark:bg-surface-darkCard">
        <Sparkles className="mx-auto h-8 w-8 text-brand-500" />
        <h3 className="mt-3 text-lg font-semibold text-zinc-900 dark:text-white">
          Tekrar bekleyen kart bulunmuyor
        </h3>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Mikro okuma, yazma veya roleplay sırasında karşılaştığın kelimeleri ve hataları bankaya eklediğinde burada SM-2 takvimiyle karşına çıkacak.
        </p>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="mt-5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-500"
          >
            Bankaya Dön
          </button>
        )}
      </div>
    );
  }

  if (completed) {
    return (
      <div className="rounded-3xl border border-emerald-500/30 bg-white p-8 text-center shadow-sm dark:bg-surface-darkCard">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-xl font-semibold text-zinc-900 dark:text-white">
          Tekrar Oturumu Tamamlandı!
        </h3>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {queue.length} kart SM-2 unutma eğrisine göre yeniden zamanlandı.
        </p>

        <div className="mx-auto mt-6 grid max-w-sm grid-cols-3 gap-3">
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-3">
            <div className="text-xs text-rose-500 dark:text-rose-400">Zor</div>
            <div className="mt-1 text-lg font-bold text-zinc-900 dark:text-white">
              {stats.hard}
            </div>
          </div>
          <div className="rounded-2xl border border-brand-500/20 bg-brand-500/10 p-3">
            <div className="text-xs text-brand-600 dark:text-brand-300">Orta</div>
            <div className="mt-1 text-lg font-bold text-zinc-900 dark:text-white">
              {stats.medium}
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3">
            <div className="text-xs text-emerald-600 dark:text-emerald-400">Kolay</div>
            <div className="mt-1 text-lg font-bold text-zinc-900 dark:text-white">
              {stats.easy}
            </div>
          </div>
        </div>

        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-500"
          >
            <RotateCcw className="h-4 w-4" /> Hata &amp; Kelime Bankasına Dön
          </button>
        )}
      </div>
    );
  }

  if (!currentCard || !intervalPreview) return null;

  const typeMeta = CARD_TYPE_META[currentCard.type];
  const progress = ((index + 1) / queue.length) * 100;

  return (
    <div className="space-y-4">
      {/* Progress Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>SM-2 Aralıklı Tekrar</span>
            <span>
              {index + 1} / {queue.length} kart
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-brand-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            Çık
          </button>
        )}
      </div>

      {/* Flashcard Surface */}
      <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-soft dark:border-zinc-800/80 dark:bg-surface-darkCard sm:p-8">
        {/* Card Metadata Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${typeMeta.badgeClass}`}
            >
              {typeMeta.badge}
            </span>
            {currentCard.errorCategory && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  ERROR_CATEGORY_META[currentCard.errorCategory].accentClass
                }`}
              >
                {ERROR_CATEGORY_META[currentCard.errorCategory].shortLabelTr}
              </span>
            )}
            {currentCard.cefrLevel && (
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {currentCard.cefrLevel}
              </span>
            )}
          </div>

          <span className="font-mono text-[11px] text-zinc-400">
            EF {currentCard.sm2.easeFactor.toFixed(2)} • Tekrar #{currentCard.sm2.repetitions}
          </span>
        </div>

        {/* Front Prompt */}
        <div className="mt-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {typeMeta.promptLabel}
          </p>
          <div className="mt-2 flex items-start justify-between gap-3">
            <div>
              <h2
                className={`text-2xl font-semibold tracking-tight sm:text-3xl ${
                  currentCard.type === 'error_correction'
                    ? 'text-rose-600 line-through decoration-rose-400/60 dark:text-rose-300'
                    : 'text-zinc-900 dark:text-white'
                }`}
              >
                {currentCard.front}
              </h2>
              {currentCard.pronunciation && (
                <p className="mt-1 font-mono text-xs text-zinc-500">
                  {currentCard.pronunciation}
                </p>
              )}
            </div>
            {currentCard.type !== 'error_correction' && (
              <button
                type="button"
                onClick={() => handleSpeak(currentCard.front)}
                aria-label="Telaffuzu dinle"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Reveal or Back Answer */}
        {!revealed ? (
          <div className="mt-10 flex flex-col items-center gap-2 border-t border-zinc-200/80 pt-6 dark:border-zinc-800/80">
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-brand-500 sm:w-auto sm:min-w-[240px]"
            >
              <Eye className="h-4 w-4" /> Cevabı Göster
            </button>
            <span className="hidden text-[11px] text-zinc-400 sm:inline">
              Kısayol: Boşluk (Space)
            </span>
          </div>
        ) : (
          <div className="mt-6 space-y-5 border-t border-zinc-200/80 pt-6 dark:border-zinc-800/80">
            <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Doğru / Doğal Karşılık
                </div>
                <div className="mt-1 text-lg font-semibold text-zinc-900 dark:text-white">
                  {currentCard.back}
                </div>
              </div>
              {currentCard.type !== 'vocabulary' && (
                <button
                  type="button"
                  onClick={() => handleSpeak(currentCard.back.split('(')[0] ?? currentCard.back)}
                  aria-label="Doğru ifadeyi dinle"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-300"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              )}
            </div>

            {currentCard.exampleSentence && (
              <div className="rounded-xl bg-zinc-50 p-3.5 dark:bg-surface-darkElevated">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Örnek Cümle
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSpeak(currentCard.exampleSentence!)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Dinle
                  </button>
                </div>
                <p className="mt-1 text-sm text-zinc-800 dark:text-zinc-200">
                  &ldquo;{currentCard.exampleSentence}&rdquo;
                </p>
              </div>
            )}

            {currentCard.explanationTr && (
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {currentCard.explanationTr}
              </p>
            )}

            {/* SM-2 3-Button Rating Bar */}
            <div>
              <div className="mb-2 text-center text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Hatırlama zorluğun neydi? (SM-2 sonraki tekrarı otomatik hesaplar)
              </div>
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => void handleRate('hard')}
                  className="flex flex-col items-center rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3 py-3 text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
                >
                  <span className="text-sm font-semibold">Zor</span>
                  <span className="mt-0.5 text-[11px] opacity-80">
                    {formatIntervalTr(intervalPreview.hard)} sonra
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleRate('medium')}
                  className="flex flex-col items-center rounded-2xl border border-brand-500/30 bg-brand-500/10 px-3 py-3 text-brand-600 transition hover:bg-brand-500/20 dark:text-brand-300"
                >
                  <span className="text-sm font-semibold">Orta</span>
                  <span className="mt-0.5 text-[11px] opacity-80">
                    {formatIntervalTr(intervalPreview.medium)} sonra
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleRate('easy')}
                  className="flex flex-col items-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-3 text-emerald-600 transition hover:bg-emerald-500/20 dark:text-emerald-300"
                >
                  <span className="text-sm font-semibold">Kolay</span>
                  <span className="mt-0.5 text-[11px] opacity-80">
                    {formatIntervalTr(intervalPreview.easy)} sonra
                  </span>
                </button>
              </div>
              <p className="mt-2 hidden text-center text-[11px] text-zinc-400 sm:block">
                Klavye kısayolları: 1 (Zor) • 2 (Orta) • 3 (Kolay)
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
