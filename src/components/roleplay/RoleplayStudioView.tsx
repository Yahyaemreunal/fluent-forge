import { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Coffee,
  Cpu,
  FileBarChart2,
  History,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { ROLEPLAY_SCENARIOS } from '@/data/presets';
import { toLocalDateKey } from '@/lib/dates';
import { generateId } from '@/lib/id';
import { getAIService } from '@/services/ai';
import { speechService } from '@/services/speech';
import type {
  RoleplayMessage,
  RoleplayScenario,
  RoleplaySession,
} from '@/types';
import { RoleplayReportView } from './RoleplayReportView';

const SCENARIO_ICONS: Record<string, typeof Briefcase> = {
  Briefcase,
  Cpu,
  Building2,
  UtensilsCrossed,
  Coffee,
};

export function RoleplayStudioView() {
  const {
    profile,
    settings,
    roleplaySessions,
    saveRoleplaySession,
    deleteRoleplaySession,
    appendStudyLog,
  } = useApp();

  const [activeScenario, setActiveScenario] = useState<RoleplayScenario | null>(null);
  const [activeSession, setActiveSession] = useState<RoleplaySession | null>(null);
  const [viewingReportSession, setViewingReportSession] =
    useState<RoleplaySession | null>(null);

  // Live chat UI state
  const [draft, setDraft] = useState('');
  const [interimVoiceText, setInterimVoiceText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [showObjectives, setShowObjectives] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [chatError, setChatError] = useState<string | null>(null);

  // Custom scenario modal state
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customAiRole, setCustomAiRole] = useState('');
  const [customOpening, setCustomOpening] = useState('');

  // History view tab
  const [galleryTab, setGalleryTab] = useState<'scenarios' | 'history'>('scenarios');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const sessionStartMsRef = useRef<number>(Date.now());

  // Timer during active live session
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'active') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds(
        Math.floor((Date.now() - sessionStartMsRef.current) / 1000)
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeSession]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, isSending]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      speechService.stopSpeaking();
      speechService.stopListening();
    };
  }, []);

  const startScenario = async (scenario: RoleplayScenario) => {
    if (!profile) return;
    setChatError(null);
    sessionStartMsRef.current = Date.now();
    setElapsedSeconds(0);

    const now = new Date().toISOString();
    const openingMessage: RoleplayMessage = {
      id: generateId('msg'),
      role: 'assistant',
      content: scenario.openingLine,
      inputMethod: 'text',
      timestamp: now,
    };

    const newSession: RoleplaySession = {
      id: generateId('rps'),
      scenarioId: scenario.id,
      scenarioTitle: scenario.titleTr,
      cefrLevel: profile.currentLevel,
      messages: [openingMessage],
      startedAt: now,
      durationSeconds: 0,
      status: 'active',
    };

    setActiveScenario(scenario);
    setActiveSession(newSession);
    await saveRoleplaySession(newSession);

    if (autoSpeak && speechService.isTTSSupported) {
      speechService.speak(scenario.openingLine, {
        rate: settings.ttsRate,
        voiceURI: settings.ttsVoiceURI,
      });
    }
  };

  const handleStartCustomScenario = () => {
    if (!customTitle.trim() || !customAiRole.trim()) return;
    const custom: RoleplayScenario = {
      id: generateId('rp-custom'),
      title: customTitle.trim(),
      titleTr: customTitle.trim(),
      category: 'free_conversation',
      descriptionTr: `Özel senaryo: ${customAiRole.trim()}`,
      aiRole: customAiRole.trim(),
      userRole: 'Yourself',
      setting: customTitle.trim(),
      openingLine:
        customOpening.trim() ||
        `Hi! I'm ready for our conversation about ${customTitle.trim()}. Whenever you're ready, go ahead and start!`,
      suggestedMinTurns: 4,
      recommendedLevels: ['A2', 'B1', 'B2', 'C1'],
      keyObjectivesTr: [
        'Akışı bozmadan doğal ve tam cümlelerle iletişim kur',
        'Takip soruları sorarak sohbeti derinleştir',
      ],
      iconName: 'Coffee',
    };
    setShowCustomForm(false);
    setCustomTitle('');
    setCustomAiRole('');
    setCustomOpening('');
    void startScenario(custom);
  };

  const sendMessage = async (
    rawText: string,
    inputMethod: 'text' | 'voice'
  ) => {
    if (!activeSession || !activeScenario || !profile) return;
    const text = rawText.trim();
    if (!text || isSending) return;

    speechService.stopSpeaking();
    setChatError(null);
    setDraft('');
    setInterimVoiceText('');

    const userMessage: RoleplayMessage = {
      id: generateId('msg'),
      role: 'user',
      content: text,
      inputMethod,
      timestamp: new Date().toISOString(),
    };

    const withUser: RoleplaySession = {
      ...activeSession,
      messages: [...activeSession.messages, userMessage],
      durationSeconds: Math.floor((Date.now() - sessionStartMsRef.current) / 1000),
    };
    setActiveSession(withUser);
    setIsSending(true);

    try {
      const ai = getAIService(settings.aiConfig);
      const replyText = await ai.generateRoleplayReply({
        scenario: activeScenario,
        history: withUser.messages,
        profile,
      });

      const assistantMessage: RoleplayMessage = {
        id: generateId('msg'),
        role: 'assistant',
        content: replyText,
        inputMethod: 'text',
        timestamp: new Date().toISOString(),
      };

      const withReply: RoleplaySession = {
        ...withUser,
        messages: [...withUser.messages, assistantMessage],
        durationSeconds: Math.floor((Date.now() - sessionStartMsRef.current) / 1000),
      };
      setActiveSession(withReply);
      await saveRoleplaySession(withReply);

      if (autoSpeak && speechService.isTTSSupported) {
        speechService.speak(replyText, {
          rate: settings.ttsRate,
          voiceURI: settings.ttsVoiceURI,
        });
      }
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'AI yanıtı alınamadı.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      speechService.stopListening();
      setIsListening(false);
      return;
    }

    speechService.stopSpeaking();
    setChatError(null);
    setInterimVoiceText('');
    setIsListening(true);

    speechService.startListening(
      {
        onInterimResult: (transcript) => {
          setInterimVoiceText(transcript);
        },
        onFinalResult: (finalTranscript) => {
          setInterimVoiceText('');
          void sendMessage(finalTranscript, 'voice');
        },
        onError: (msg) => {
          setChatError(msg);
          setIsListening(false);
        },
        onEnd: () => {
          setIsListening(false);
        },
      },
      'en-US'
    );
  };

  const handleEndSessionAndReport = async () => {
    if (!activeSession || !activeScenario || !profile) return;

    const userTurns = activeSession.messages.filter((m) => m.role === 'user').length;
    if (userTurns === 0) {
      setChatError('Rapor oluşturmak için önce en az 1 mesaj gönder.');
      return;
    }

    speechService.stopSpeaking();
    speechService.stopListening();
    setIsGeneratingReport(true);
    setChatError(null);

    try {
      const ai = getAIService(settings.aiConfig);
      const report = await ai.generateRoleplayReport({
        scenario: activeScenario,
        history: activeSession.messages,
        profile,
      });

      const now = new Date();
      const durationSeconds = Math.max(
        30,
        Math.floor((Date.now() - sessionStartMsRef.current) / 1000)
      );

      const completedSession: RoleplaySession = {
        ...activeSession,
        endedAt: now.toISOString(),
        durationSeconds,
        status: 'completed',
        report,
      };

      await saveRoleplaySession(completedSession);
      await appendStudyLog({
        id: generateId('log'),
        dateKey: toLocalDateKey(now),
        activityType: 'roleplay',
        durationSeconds,
        wordsLearned: 0,
        cardsReviewed: 0,
        errorsRecorded: report.errors.map((e) => e.category),
        timestamp: now.toISOString(),
      });

      setActiveSession(null);
      setActiveScenario(null);
      setViewingReportSession(completedSession);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Oturum raporu oluşturulurken hata oluştu.'
      );
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  // VIEW 1: Post-Session Report
  if (viewingReportSession) {
    return (
      <RoleplayReportView
        session={viewingReportSession}
        onUpdateSession={async (updated) => {
          setViewingReportSession(updated);
          await saveRoleplaySession(updated);
        }}
        onBack={() => setViewingReportSession(null)}
      />
    );
  }

  // VIEW 2: Active Live Roleplay Chat
  if (activeSession && activeScenario) {
    const userTurnCount = activeSession.messages.filter(
      (m) => m.role === 'user'
    ).length;

    return (
      <div className="flex h-[calc(100vh-9.5rem)] flex-col overflow-hidden rounded-3xl border border-zinc-200/80 bg-white shadow-soft dark:border-zinc-800/80 dark:bg-surface-darkCard md:h-[calc(100vh-5rem)]">
        {/* Chat Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-5 py-3.5 dark:border-zinc-800/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              <h2 className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                {activeScenario.titleTr}
              </h2>
            </div>
            <div className="mt-0.5 flex items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> {formatTimer(elapsedSeconds)}
              </span>
              <span>
                Tur: {userTurnCount} / {activeScenario.suggestedMinTurns}+ önerilen
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowObjectives((prev) => !prev)}
              className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                showObjectives
                  ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                  : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              Hedefler
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoSpeak((prev) => !prev);
                if (autoSpeak) speechService.stopSpeaking();
              }}
              title={autoSpeak ? 'Otomatik sesli okuma açık' : 'Otomatik sesli okuma kapalı'}
              className="rounded-xl border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {autoSpeak ? (
                <Volume2 className="h-4 w-4 text-brand-500" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              disabled={isGeneratingReport || isSending}
              onClick={() => void handleEndSessionAndReport()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {isGeneratingReport ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Rapor
                  Hazırlanıyor...
                </>
              ) : (
                <>
                  <FileBarChart2 className="h-3.5 w-3.5" /> Oturumu Bitir
                </>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Objectives Drawer */}
        {showObjectives && (
          <div className="border-b border-zinc-200/80 bg-brand-500/5 px-5 py-3 text-xs dark:border-zinc-800/80">
            <div className="font-semibold text-brand-600 dark:text-brand-300">
              Bu senaryoda odaklanacağın hedefler:
            </div>
            <ul className="mt-1.5 space-y-1 text-zinc-700 dark:text-zinc-300">
              {activeScenario.keyObjectivesTr.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {activeSession.messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                    isUser
                      ? 'rounded-br-md bg-brand-600 text-white'
                      : 'rounded-bl-md border border-zinc-200/80 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100'
                  }`}
                >
                  <p>{msg.content}</p>
                  <div
                    className={`mt-1.5 flex items-center justify-between gap-3 text-[10px] ${
                      isUser ? 'text-brand-100' : 'text-zinc-400'
                    }`}
                  >
                    <span>
                      {isUser
                        ? msg.inputMethod === 'voice'
                          ? 'Sesli yanıt'
                          : 'Yazılı yanıt'
                        : activeScenario.aiRole.split(' at ')[0]}
                    </span>
                    {!isUser && speechService.isTTSSupported && (
                      <button
                        type="button"
                        onClick={() =>
                          speechService.speak(msg.content, {
                            rate: settings.ttsRate,
                            voiceURI: settings.ttsVoiceURI,
                          })
                        }
                        aria-label="Mesajı tekrar dinle"
                        className="inline-flex items-center gap-1 hover:text-brand-500"
                      >
                        <Volume2 className="h-3 w-3" /> Dinle
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-zinc-200/80 bg-zinc-50 px-4 py-3 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-500" />
                Yanıt hazırlanıyor...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Error / Interim Voice Feedback */}
        {(chatError || isListening) && (
          <div className="border-t border-zinc-200/80 px-4 py-2 text-xs dark:border-zinc-800/80">
            {isListening && (
              <div className="flex items-center gap-2 text-rose-500">
                <span className="h-2 w-2 animate-ping rounded-full bg-rose-500" />
                <span>
                  Dinleniyor (İngilizce konuş):{' '}
                  <strong className="text-zinc-800 dark:text-zinc-200">
                    {interimVoiceText || '...'}
                  </strong>
                </span>
              </div>
            )}
            {chatError && <p className="text-rose-500">{chatError}</p>}
          </div>
        )}

        {/* Composer Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(draft, 'text');
          }}
          className="flex items-center gap-2 border-t border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800/80 dark:bg-surface-darkElevated"
        >
          {speechService.isSTTSupported && (
            <button
              type="button"
              disabled={isSending || isGeneratingReport}
              onClick={toggleVoiceInput}
              aria-label={isListening ? 'Mikrofonu durdur' : 'Mikrofonla konuş'}
              title={isListening ? 'Durdur' : 'İngilizce konuş (Mikrofon)'}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                isListening
                  ? 'bg-rose-600 text-white shadow-sm ring-4 ring-rose-500/25'
                  : 'border border-zinc-200 bg-white text-zinc-700 hover:border-brand-500 hover:text-brand-600 dark:border-zinc-700 dark:bg-surface-darkCard dark:text-zinc-200'
              }`}
            >
              {isListening ? (
                <MicOff className="h-5 w-5" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>
          )}

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={isSending || isGeneratingReport}
            placeholder="İngilizce yanıtını yaz veya mikrofon butonuna basıp konuş..."
            className="h-11 flex-1 rounded-xl border border-zinc-200 bg-white px-4 text-sm text-zinc-900 outline-none transition focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkCard dark:text-zinc-100"
          />

          <button
            type="submit"
            disabled={!draft.trim() || isSending || isGeneratingReport}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 text-xs font-semibold text-white transition hover:bg-brand-500 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Gönder</span>
          </button>
        </form>
      </div>
    );
  }

  // VIEW 3: Scenario Gallery & Past Reports
  const completedSessions = roleplaySessions.filter((s) => s.report);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Canlı Senaryo &amp; Rol Yapma (Roleplay Studio)
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Sohbet boyunca akış bozulmadan gerçekçi konuşma pratiği yap; bitirdiğinde gramer, kelime ve akıcılık raporunu al.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-500"
        >
          {showCustomForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCustomForm ? 'Kapat' : 'Özel Senaryo Oluştur'}
        </button>
      </div>

      {/* Custom Scenario Builder */}
      {showCustomForm && (
        <div className="rounded-2xl border border-brand-500/30 bg-white p-5 shadow-sm dark:bg-surface-darkCard">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Kendi Roleplay Senaryonu Tanımla
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Senaryo Başlığı / Ortam
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Örn: Yatırımcı Sunumu Soru-Cevap"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Yapay Zekâ Rolü (İngilizce veya Türkçe)
              </label>
              <input
                type="text"
                value={customAiRole}
                onChange={(e) => setCustomAiRole(e.target.value)}
                placeholder="Örn: Curious VC investor asking tough product questions"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Açılış Cümlesi (Opsiyonel)
              </label>
              <input
                type="text"
                value={customOpening}
                onChange={(e) => setCustomOpening(e.target.value)}
                placeholder="Örn: Thanks for pitching today. What makes your product defensible?"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-brand-500 dark:border-zinc-800 dark:bg-surface-darkElevated dark:text-zinc-100"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={!customTitle.trim() || !customAiRole.trim()}
              onClick={handleStartCustomScenario}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" /> Senaryoyu Başlat
            </button>
          </div>
        </div>
      )}

      {/* Tabs: Scenarios vs History */}
      <div className="flex items-center gap-2 border-b border-zinc-200/80 pb-3 dark:border-zinc-800/80">
        <button
          type="button"
          onClick={() => setGalleryTab('scenarios')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            galleryTab === 'scenarios'
              ? 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
              : 'text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
          }`}
        >
          <MessageSquare className="h-4 w-4" /> Hazır Senaryolar (
          {ROLEPLAY_SCENARIOS.length})
        </button>
        <button
          type="button"
          onClick={() => setGalleryTab('history')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            galleryTab === 'history'
              ? 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
              : 'text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
          }`}
        >
          <History className="h-4 w-4" /> Geçmiş Raporlar (
          {completedSessions.length})
        </button>
      </div>

      {galleryTab === 'scenarios' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {ROLEPLAY_SCENARIOS.map((scenario) => {
            const Icon = SCENARIO_ICONS[scenario.iconName] ?? MessageSquare;
            const matchesLevel = profile
              ? scenario.recommendedLevels.includes(profile.currentLevel)
              : false;

            return (
              <div
                key={scenario.id}
                className="flex flex-col justify-between rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-sm transition hover:border-brand-500/40 dark:border-zinc-800/80 dark:bg-surface-darkCard"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-600 dark:text-brand-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {matchesLevel && (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          Seviyene Uygun
                        </span>
                      )}
                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        {scenario.recommendedLevels[0]}–
                        {scenario.recommendedLevels[scenario.recommendedLevels.length - 1]}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">
                    {scenario.titleTr}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {scenario.descriptionTr}
                  </p>

                  <ul className="mt-3.5 space-y-1">
                    {scenario.keyObjectivesTr.slice(0, 2).map((obj, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-400"
                      >
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-brand-500" />
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-zinc-200/70 pt-4 dark:border-zinc-800/70">
                  <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                    <Mic className="h-3.5 w-3.5" /> Yazılı + Sesli
                  </span>
                  <button
                    type="button"
                    onClick={() => void startScenario(scenario)}
                    className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-500"
                  >
                    Oturumu Başlat
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : completedSessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-800">
          <History className="mx-auto h-8 w-8 text-zinc-400" />
          <p className="mt-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Henüz tamamlanmış roleplay raporu yok.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Bir senaryoyu tamamlayıp &ldquo;Oturumu Bitir&rdquo; dediğinde raporların burada saklanır.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {completedSessions.map((sess) => (
            <div
              key={sess.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800/80 dark:bg-surface-darkCard"
            >
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                  {sess.scenarioTitle}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{sess.startedAt.slice(0, 10)}</span>
                  {sess.report && (
                    <>
                      <span>Gramer: {sess.report.grammarScore}</span>
                      <span>Kelime: {sess.report.vocabularyScore}</span>
                      <span>Akıcılık: {sess.report.fluencyScore}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewingReportSession(sess)}
                  className="rounded-xl bg-brand-500/15 px-3.5 py-2 text-xs font-semibold text-brand-600 hover:bg-brand-500/25 dark:text-brand-300"
                >
                  Raporu Aç
                </button>
                <button
                  type="button"
                  onClick={() => void deleteRoleplaySession(sess.id)}
                  aria-label="Oturumu sil"
                  className="rounded-xl p-2 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
