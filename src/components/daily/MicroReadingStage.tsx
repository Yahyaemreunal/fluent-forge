import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Loader2,
  Pause,
  Play,
  Plus,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { toLocalDateKey } from '@/lib/dates';
import { generateId } from '@/lib/id';
import {
  createSRSCardFromWord,
  findDuplicateSRSCard,
} from '@/lib/srsHelpers';
import { getAIService } from '@/services/ai';
import { speechService } from '@/services/speech';
import type {
  MicroReadingTask,
  TTSPlaybackRate,
  VocabularyHighlight,
  WordLookupResult,
} from '@/types';

interface MicroReadingStageProps {
  task: MicroReadingTask;
  onUpdateTask: (updated: MicroReadingTask) => Promise<void>;
  onCompleteStage: () => void;
}

const SPEED_OPTIONS: TTSPlaybackRate[] = [0.75, 1, 1.25];

/** Finds the sentence surrounding a clicked word for accurate contextual lookup. */
function extractSentenceForWord(content: string, cleanWord: string): string {
  const sentences = content
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);
  const regex = new RegExp(`\\b${cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return sentences.find((s) => regex.test(s)) ?? sentences[0] ?? content.slice(0, 140);
}

export function MicroReadingStage({
  task,
  onUpdateTask,
  onCompleteStage,
}: MicroReadingStageProps) {
  const { profile, settings, srsCards, upsertSRSCard, appendStudyLog } = useApp();

  const [playbackRate, setPlaybackRate] = useState<TTSPlaybackRate>(settings.ttsRate);
  const [audioState, setAudioState] = useState<'idle' | 'playing' | 'paused'>('idle');

  const [selectedWordKey, setSelectedWordKey] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [activeLookup, setActiveLookup] = useState<WordLookupResult | null>(null);

  const stageStartRef = useRef<number>(Date.now());
  const wordsAddedCountRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      speechService.stopSpeaking();
    };
  }, []);

  const handlePlayToggle = () => {
    if (audioState === 'playing') {
      speechService.pauseSpeaking();
      setAudioState('paused');
      return;
    }
    if (audioState === 'paused') {
      speechService.resumeSpeaking();
      setAudioState('playing');
      return;
    }

    setAudioState('playing');
    speechService.speak(`${task.title}. ${task.content}`, {
      rate: playbackRate,
      voiceURI: settings.ttsVoiceURI,
      onEnd: () => setAudioState('idle'),
      onError: () => setAudioState('idle'),
    });
  };

  const handleStopAudio = () => {
    speechService.stopSpeaking();
    setAudioState('idle');
  };

  const handleSpeedChange = (nextRate: TTSPlaybackRate) => {
    setPlaybackRate(nextRate);
    if (audioState === 'playing') {
      speechService.stopSpeaking();
      setAudioState('playing');
      speechService.speak(`${task.title}. ${task.content}`, {
        rate: nextRate,
        voiceURI: settings.ttsVoiceURI,
        onEnd: () => setAudioState('idle'),
        onError: () => setAudioState('idle'),
      });
    }
  };

  const handleWordClick = async (rawToken: string) => {
    if (!profile) return;
    const clean = rawToken.replace(/^[^a-zA-Z]+|[^a-zA-Z-]+$/g, '');
    if (clean.length < 2) return;

    const normalizedKey = clean.toLowerCase();
    setSelectedWordKey(normalizedKey);
    setLookupError(null);

    // Check task cache first
    const cached = task.lookedUpWords[normalizedKey];
    if (cached) {
      const existsInSRS = Boolean(
        findDuplicateSRSCard(srsCards, cached.lemma || cached.word, 'vocabulary')
      );
      setActiveLookup({ ...cached, addedToSRS: cached.addedToSRS || existsInSRS });
      return;
    }

    setLookupLoading(true);
    setActiveLookup(null);

    try {
      const ai = getAIService(settings.aiConfig);
      const sentence = extractSentenceForWord(task.content, clean);
      const result = await ai.lookupWordInContext({
        word: clean,
        surroundingSentence: sentence,
        profile,
      });

      const existingCard = findDuplicateSRSCard(
        srsCards,
        result.lemma || result.word,
        'vocabulary'
      );

      const fullLookup: WordLookupResult = {
        ...result,
        addedToSRS: Boolean(existingCard),
        srsCardId: existingCard?.id,
      };

      setActiveLookup(fullLookup);
      await onUpdateTask({
        ...task,
        status: task.status === 'pending' ? 'in_progress' : task.status,
        lookedUpWords: {
          ...task.lookedUpWords,
          [normalizedKey]: fullLookup,
        },
      });
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : 'Kelime analizi sırasında hata oluştu.'
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const handleAddLookupToSRS = async (lookup: WordLookupResult) => {
    if (lookup.addedToSRS) return;
    const existing = findDuplicateSRSCard(
      srsCards,
      lookup.lemma || lookup.word,
      'vocabulary'
    );
    const card =
      existing ?? createSRSCardFromWord(lookup, task.cefrLevel, task.id);

    if (!existing) {
      await upsertSRSCard(card);
      wordsAddedCountRef.current += 1;
    }

    const updatedLookup: WordLookupResult = {
      ...lookup,
      addedToSRS: true,
      srsCardId: card.id,
    };
    setActiveLookup(updatedLookup);

    const key = (lookup.word || lookup.lemma).toLowerCase();
    await onUpdateTask({
      ...task,
      lookedUpWords: {
        ...task.lookedUpWords,
        [key]: updatedLookup,
      },
    });
  };

  const handleAddHighlightToSRS = async (vocab: VocabularyHighlight) => {
    const existing = findDuplicateSRSCard(srsCards, vocab.word, 'vocabulary');
    if (existing) return;

    const card = createSRSCardFromWord(
      {
        word: vocab.word,
        lemma: vocab.word,
        partOfSpeech: vocab.partOfSpeech,
        pronunciation: vocab.pronunciation,
        turkishMeaning: vocab.turkishMeaning,
        englishDefinition: '',
        exampleSentence: vocab.exampleSentence,
        exampleTranslationTr: '',
      },
      task.cefrLevel,
      task.id
    );
    await upsertSRSCard(card);
    wordsAddedCountRef.current += 1;
  };

  const handleFinishReading = async () => {
    speechService.stopSpeaking();
    const elapsedSeconds = Math.max(
      30,
      Math.round((Date.now() - stageStartRef.current) / 1000)
    );
    const now = new Date();

    if (task.status !== 'completed') {
      await appendStudyLog({
        id: generateId('log'),
        dateKey: toLocalDateKey(now),
        activityType: 'micro_reading',
        durationSeconds: elapsedSeconds,
        wordsLearned: wordsAddedCountRef.current,
        cardsReviewed: 0,
        errorsRecorded: [],
        timestamp: now.toISOString(),
      });
    }

    await onUpdateTask({
      ...task,
      status: 'completed',
      completedAt: now.toISOString(),
      durationSeconds: task.durationSeconds + elapsedSeconds,
    });

    onCompleteStage();
  };

  const paragraphs = task.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="space-y-5">
      {/* Reading Surface */}
      <article className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm dark:border-zinc-800/80 dark:bg-surface-darkCard sm:p-8">
        {/* Top Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/15 px-3 py-1 text-xs font-semibold text-brand-600 dark:text-brand-300">
              <BookOpen className="h-3.5 w-3.5" /> {task.cefrLevel} (i+1)
            </span>
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {task.topic}
            </span>
            <span className="text-xs text-zinc-400">
              {task.wordCount} kelime • ~{task.estimatedMinutes} dk
            </span>
          </div>

          {task.status === 'completed' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" /> Tamamlandı
            </span>
          )}
        </div>

        <h2 className="mt-4 text-xl font-semibold tracking-tight text-zinc-900 dark:text-white sm:text-2xl">
          {task.title}
        </h2>

        {/* Audio Player Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/90 px-4 py-3 dark:border-zinc-800 dark:bg-surface-darkElevated">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePlayToggle}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-500"
            >
              {audioState === 'playing' ? (
                <>
                  <Pause className="h-3.5 w-3.5" /> Duraklat
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />{' '}
                  {audioState === 'paused' ? 'Devam Et' : 'Metni Dinle'}
                </>
              )}
            </button>

            {audioState !== 'idle' && (
              <button
                type="button"
                onClick={handleStopAudio}
                aria-label="Sesi durdur"
                className="rounded-xl border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-200/60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Playback Speed Selector */}
          <div className="flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-zinc-400" />
            <span className="mr-1 text-[11px] font-medium text-zinc-500">Hız:</span>
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => handleSpeedChange(rate)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  playbackRate === rate
                    ? 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
                    : 'text-zinc-500 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>

        {/* Tip */}
        <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
          İpucu: Metin içinde bilmediğin herhangi bir kelimeye tıkla — anında bağlamdaki Türkçe anlamını gör ve tek tıkla <strong>Kelime Bankasına</strong> ekle.
        </p>

        {/* Interactive Clickable Passage */}
        <div className="mt-4 space-y-4 text-[15px] leading-8 text-zinc-800 dark:text-zinc-200 sm:text-base sm:leading-8">
          {paragraphs.map((para, pIdx) => (
            <p key={pIdx}>
              {para.split(/(\s+)/).map((token, tIdx) => {
                if (/^\s+$/.test(token)) return token;
                const clean = token.replace(/^[^a-zA-Z]+|[^a-zA-Z-]+$/g, '');
                const normalized = clean.toLowerCase();
                const isSelected = selectedWordKey === normalized && clean.length >= 2;
                const isCached = Boolean(task.lookedUpWords[normalized]);

                if (clean.length < 2) {
                  return <span key={tIdx}>{token}</span>;
                }

                return (
                  <button
                    key={tIdx}
                    type="button"
                    onClick={() => void handleWordClick(token)}
                    className={`inline rounded-md px-0.5 transition ${
                      isSelected
                        ? 'bg-brand-500/25 text-brand-700 ring-1 ring-brand-500/40 dark:text-brand-200'
                        : isCached
                          ? 'bg-amber-500/15 text-amber-800 underline decoration-amber-500/50 decoration-dotted underline-offset-4 dark:text-amber-200'
                          : 'hover:bg-brand-500/15 hover:text-brand-600 dark:hover:text-brand-300'
                    }`}
                  >
                    {token}
                  </button>
                );
              })}
            </p>
          ))}
        </div>

        {/* Instant Word Lookup Panel */}
        {(lookupLoading || activeLookup || lookupError) && (
          <div className="mt-6 rounded-2xl border border-brand-500/30 bg-brand-500/5 p-4 dark:bg-brand-500/10">
            <div className="flex items-start justify-between gap-3">
              {lookupLoading ? (
                <div className="flex items-center gap-2 text-sm text-brand-600 dark:text-brand-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>&ldquo;{selectedWordKey}&rdquo; bağlamda çözümleniyor...</span>
                </div>
              ) : lookupError ? (
                <div className="text-xs text-rose-500">{lookupError}</div>
              ) : activeLookup ? (
                <div className="w-full space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-zinc-900 dark:text-white">
                        {activeLookup.lemma || activeLookup.word}
                      </span>
                      {activeLookup.pronunciation && (
                        <span className="font-mono text-xs text-zinc-500">
                          {activeLookup.pronunciation}
                        </span>
                      )}
                      <span className="rounded-md bg-zinc-200/70 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {activeLookup.partOfSpeech}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          speechService.speak(activeLookup.lemma || activeLookup.word, {
                            rate: playbackRate,
                          })
                        }
                        aria-label="Kelimeyi dinle"
                        className="rounded-lg p-1 text-brand-600 hover:bg-brand-500/15 dark:text-brand-300"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={activeLookup.addedToSRS}
                      onClick={() => void handleAddLookupToSRS(activeLookup)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        activeLookup.addedToSRS
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                          : 'bg-brand-600 text-white hover:bg-brand-500'
                      }`}
                    >
                      {activeLookup.addedToSRS ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Kelime Bankasında
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" /> Kelime Bankasına Ekle
                        </>
                      )}
                    </button>
                  </div>

                  <div className="text-sm font-semibold text-brand-700 dark:text-brand-200">
                    {activeLookup.turkishMeaning}
                  </div>
                  {activeLookup.englishDefinition && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {activeLookup.englishDefinition}
                    </p>
                  )}
                  <div className="rounded-xl bg-white/80 p-3 text-xs dark:bg-surface-darkElevated/80">
                    <p className="font-medium text-zinc-800 dark:text-zinc-200">
                      &ldquo;{activeLookup.exampleSentence}&rdquo;
                    </p>
                    {activeLookup.exampleTranslationTr && (
                      <p className="mt-1 text-zinc-500 dark:text-zinc-400">
                        {activeLookup.exampleTranslationTr}
                      </p>
                    )}
                  </div>
                  {activeLookup.contextNoteTr && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Not: {activeLookup.contextNoteTr}
                    </p>
                  )}
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setSelectedWordKey(null);
                  setActiveLookup(null);
                  setLookupError(null);
                }}
                aria-label="Sözlük panelini kapat"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Key i+1 Vocabulary Highlights */}
        {task.keyVocabulary.length > 0 && (
          <div className="mt-6 border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Metindeki Öne Çıkan {task.cefrLevel} İfadeler
            </h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {task.keyVocabulary.map((vocab) => {
                const alreadyInDeck = Boolean(
                  findDuplicateSRSCard(srsCards, vocab.word, 'vocabulary')
                );
                return (
                  <div
                    key={vocab.word}
                    className="flex items-start justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-surface-darkElevated"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                          {vocab.word}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {vocab.partOfSpeech}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-brand-600 dark:text-brand-300">
                        {vocab.turkishMeaning}
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {vocab.exampleSentence}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyInDeck}
                      onClick={() => void handleAddHighlightToSRS(vocab)}
                      title={alreadyInDeck ? 'Bankada' : 'Kelime Bankasına Ekle'}
                      className={`shrink-0 rounded-lg p-1.5 transition ${
                        alreadyInDeck
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'border border-zinc-200 text-zinc-600 hover:border-brand-500 hover:text-brand-600 dark:border-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {alreadyInDeck ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Reflection Prompt + Complete CTA */}
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-surface-darkElevated sm:flex-row sm:items-center">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Kısa Düşünme Sorusu (İçinden İngilizce Cevapla)
            </div>
            <p className="mt-1 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              {task.reflectionQuestion}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleFinishReading()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-500"
          >
            Okumayı Tamamla &amp; Yazmaya Geç <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </article>
    </div>
  );
}
