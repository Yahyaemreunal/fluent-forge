import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Filter,
  Layers,
  Play,
  Plus,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { ERROR_CATEGORY_META } from '@/data/presets';
import { isCardDue, isCardMastered } from '@/lib/sm2';
import { createManualSRSCard } from '@/lib/srsHelpers';
import { speechService } from '@/services/speech';
import type { ErrorCategory, SRSCard, SRSCardType } from '@/types';
import { FlashcardReviewer } from './FlashcardReviewer';

type FilterTab = 'all' | 'due' | SRSCardType;

export function SRSDeckView() {
  const {
    profile,
    settings,
    todayKey,
    srsCards,
    dueCards,
    upsertSRSCard,
    deleteSRSCard,
  } = useApp();

  const [reviewQueue, setReviewQueue] = useState<SRSCard[] | null>(null);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [categoryFilter, setCategoryFilter] = useState<ErrorCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Manual Card Modal / Drawer state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newType, setNewType] = useState<SRSCardType>('vocabulary');
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newExplanation, setNewExplanation] = useState('');
  const [newErrorCategory, setNewErrorCategory] = useState<ErrorCategory>('preposition');

  const masteredCount = useMemo(
    () => srsCards.filter(isCardMastered).length,
    [srsCards]
  );

  const errorCardsCount = useMemo(
    () => srsCards.filter((c) => c.type === 'error_correction').length,
    [srsCards]
  );

  const filteredCards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return srsCards.filter((card) => {
      if (filterTab === 'due' && !isCardDue(card, todayKey)) return false;
      if (
        filterTab !== 'all' &&
        filterTab !== 'due' &&
        card.type !== filterTab
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && card.errorCategory !== categoryFilter) {
        return false;
      }
      if (query) {
        const haystack = `${card.front} ${card.back} ${card.exampleSentence ?? ''} ${card.explanationTr ?? ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [srsCards, filterTab, categoryFilter, searchQuery, todayKey]);

  const handleAddManualCard = async () => {
    if (!newFront.trim() || !newBack.trim()) return;
    const card = createManualSRSCard({
      type: newType,
      front: newFront,
      back: newBack,
      exampleSentence: newExample,
      explanationTr: newExplanation,
      errorCategory: newType === 'error_correction' ? newErrorCategory : undefined,
      cefrLevel: profile?.targetLevel,
    });
    await upsertSRSCard(card);
    setNewFront('');
    setNewBack('');
    setNewExample('');
    setNewExplanation('');
    setShowAddForm(false);
  };

  const formatDueBadge = (dueDateKey: string) => {
    if (dueDateKey < todayKey) return { text: 'Gecikmiş', cls: 'text-rose-500 bg-rose-500/10' };
    if (dueDateKey === todayKey) return { text: 'Bugün', cls: 'text-amber-600 dark:text-amber-400 bg-amber-500/15' };
    return { text: dueDateKey, cls: 'text-zinc-500 bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-400' };
  };

  if (reviewQueue !== null) {
    return (
      <div className="mx-auto max-w-2xl">
        <FlashcardReviewer
          cards={reviewQueue}
          onExit={() => setReviewQueue(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Akıllı Hata &amp; Kelime Bankası (SRS)
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            SM-2 unutma eğrisi algoritmasıyla kişisel hatalarını ve yeni i+1 kelimelerini kalıcı hafızaya al.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-surface-darkCard dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showAddForm ? 'Kapat' : 'Manuel Kart Ekle'}
          </button>

          <button
            type="button"
            disabled={srsCards.length === 0}
            onClick={() =>
              setReviewQueue(dueCards.length > 0 ? dueCards : srsCards.slice(0, 10))
            }
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {dueCards.length > 0
              ? `Bugünkü Tekrarı Başlat (${dueCards.length})`
              : `Serbest Pratik Yap (${Math.min(10, srsCards.length)})`}
          </button>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <Clock className="h-3.5 w-3.5 text-amber-500" /> Bugün Bekleyen
          </div>
          <div className="mt-1 text-2xl font-bold text-zinc-900 dark:text-white">
            {dueCards.length}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <Layers className="h-3.5 w-3.5 text-brand-500" /> Toplam Kart
          </div>
          <div className="mt-1 text-2xl font-bold text-zinc-900 dark:text-white">
            {srsCards.length}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Kalıcılaşan (21g+)
          </div>
          <div className="mt-1 text-2xl font-bold text-zinc-900 dark:text-white">
            {masteredCount}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <Filter className="h-3.5 w-3.5 text-rose-500" /> Hata Kartları
          </div>
          <div className="mt-1 text-2xl font-bold text-zinc-900 dark:text-white">
            {errorCardsCount}
          </div>
        </div>
      </div>

      {/* Manual Card Creator */}
      {showAddForm && (
        <div className="rounded-2xl border border-brand-500/30 bg-white p-5 shadow-sm dark:bg-surface-darkCard">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Yeni SRS Kartı Oluştur
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Kart Türü
              </label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as SRSCardType)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              >
                <option value="vocabulary">Kelime / İfade</option>
                <option value="error_correction">Hata Düzeltme</option>
                <option value="expression_upgrade">İfade Yükseltme (i+1)</option>
              </select>
            </div>

            {newType === 'error_correction' && (
              <div>
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Hata Kategorisi
                </label>
                <select
                  value={newErrorCategory}
                  onChange={(e) =>
                    setNewErrorCategory(e.target.value as ErrorCategory)
                  }
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
                >
                  {(Object.keys(ERROR_CATEGORY_META) as ErrorCategory[]).map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {ERROR_CATEGORY_META[cat].labelTr}
                      </option>
                    )
                  )}
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                {newType === 'error_correction'
                  ? 'Hatalı İfade (Ön Yüz)'
                  : newType === 'expression_upgrade'
                    ? 'Temel İfade (Ön Yüz)'
                    : 'İngilizce Kelime / Kalıp (Ön Yüz)'}
              </label>
              <input
                type="text"
                value={newFront}
                onChange={(e) => setNewFront(e.target.value)}
                placeholder={
                  newType === 'error_correction'
                    ? 'Örn: depend of the weather'
                    : 'Örn: pragmatic'
                }
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                {newType === 'error_correction'
                  ? 'Doğru Versiyon (Arka Yüz)'
                  : 'Türkçe Anlam / Güçlü Karşılık (Arka Yüz)'}
              </label>
              <input
                type="text"
                value={newBack}
                onChange={(e) => setNewBack(e.target.value)}
                placeholder={
                  newType === 'error_correction'
                    ? 'Örn: depend on the weather'
                    : 'Örn: gerçekçi, sonuç odaklı'
                }
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Örnek Cümle (Opsiyonel)
              </label>
              <input
                type="text"
                value={newExample}
                onChange={(e) => setNewExample(e.target.value)}
                placeholder="Örn: We took a pragmatic approach to the redesign."
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Kısa Kural / Açıklama (Opsiyonel)
              </label>
              <input
                type="text"
                value={newExplanation}
                onChange={(e) => setNewExplanation(e.target.value)}
                placeholder="Örn: depend daima 'on' edatıyla kullanılır."
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:text-zinc-400"
            >
              İptal
            </button>
            <button
              type="button"
              disabled={!newFront.trim() || !newBack.trim()}
              onClick={() => void handleAddManualCard()}
              className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
            >
              Bankaya Kaydet
            </button>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `Tümü (${srsCards.length})` },
              { id: 'due', label: `Bekleyen (${dueCards.length})` },
              { id: 'vocabulary', label: 'Kelimeler' },
              { id: 'error_correction', label: 'Hatalar' },
              { id: 'expression_upgrade', label: 'Upgrade' },
            ] as Array<{ id: FilterTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filterTab === tab.id
                  ? 'bg-brand-600 text-white'
                  : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-surface-darkCard dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Hata kategorisi filtresi"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as ErrorCategory | 'all')
            }
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkCard dark:text-zinc-300"
          >
            <option value="all">Tüm Hata Kategorileri</option>
            {(Object.keys(ERROR_CATEGORY_META) as ErrorCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {ERROR_CATEGORY_META[cat].shortLabelTr}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Kart ara..."
              className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-8 pr-3 text-xs text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkCard dark:text-zinc-100"
            />
          </div>
        </div>
      </div>

      {/* Card List */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-800">
          <Layers className="mx-auto h-8 w-8 text-zinc-400" />
          <p className="mt-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {srsCards.length === 0
              ? 'Bankanda henüz hiç kart yok.'
              : 'Seçili filtrelere uyan kart bulunamadı.'}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Günlük Akış&apos;taki metinlerde bilmediğin kelimelere tıklayarak veya yazma/roleplay hatalarını tek tıkla ekleyerek bankanı büyütebilirsin.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredCards.map((card) => {
            const dueBadge = formatDueBadge(card.sm2.dueDateKey);
            return (
              <div
                key={card.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 transition hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-surface-darkCard dark:hover:border-zinc-700 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        card.type === 'error_correction'
                          ? 'text-rose-600 line-through decoration-rose-400/60 dark:text-rose-300'
                          : 'text-zinc-900 dark:text-white'
                      }`}
                    >
                      {card.front}
                    </span>
                    <span className="text-xs text-zinc-400">→</span>
                    <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                      {card.back}
                    </span>
                  </div>

                  {card.exampleSentence && (
                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                      &ldquo;{card.exampleSentence}&rdquo;
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {card.errorCategory && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          ERROR_CATEGORY_META[card.errorCategory].accentClass
                        }`}
                      >
                        {ERROR_CATEGORY_META[card.errorCategory].shortLabelTr}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${dueBadge.cls}`}
                    >
                      Tekrar: {dueBadge.text}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">
                      Aralık {card.sm2.intervalDays}g • EF {card.sm2.easeFactor.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() =>
                      speechService.speak(
                        card.type === 'error_correction' ? card.back : card.front,
                        { rate: settings.ttsRate, voiceURI: settings.ttsVoiceURI }
                      )
                    }
                    aria-label="Sesli dinle"
                    className="rounded-xl p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSRSCard(card.id)}
                    aria-label="Kartı sil"
                    className="rounded-xl p-2 text-zinc-400 transition hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
