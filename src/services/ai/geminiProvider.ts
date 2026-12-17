import { generateId } from '@/lib/id';
import type {
  AIService,
  DetectedError,
  EvaluateWritingInput,
  GenerateReadingInput,
  GenerateWritingTaskInput,
  LookupWordInput,
  MicroReadingTask,
  RoleplayReplyInput,
  RoleplayReport,
  RoleplayReportInput,
  VocabularyUpgrade,
  WordLookupResult,
  WritingFeedback,
  WritingPromptItem,
} from '@/types';
import { clampScore, normalizeErrorCategory, parseAIJson } from './jsonParser';
import {
  buildEvaluateWritingPrompt,
  buildMicroReadingPrompt,
  buildRoleplayReplyPrompt,
  buildRoleplayReportPrompt,
  buildWordLookupPrompt,
  buildWritingPromptsRequest,
} from './prompts';

interface GeminiPart {
  text?: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
  }>;
  error?: {
    message?: string;
  };
}

export class GeminiAIProvider implements AIService {
  readonly providerName = 'Google Gemini API';
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey: string, model = 'gemini-2.5-flash') {
    this.apiKey = apiKey;
    this.model = model;
  }

  private async callGemini(
    systemInstruction: string,
    contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
    expectJson: boolean
  ): Promise<string> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: expectJson ? 0.5 : 0.75,
          ...(expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });

    const data = (await response.json()) as GeminiResponse;
    if (!response.ok) {
      throw new Error(
        data.error?.message ?? `Gemini API hatası (HTTP ${response.status})`
      );
    }

    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('')
        .trim() ?? '';

    if (!text) {
      throw new Error('Gemini API boş yanıt döndürdü.');
    }

    return text;
  }

  async generateMicroReading(
    input: GenerateReadingInput
  ): Promise<Omit<MicroReadingTask, 'id' | 'lookedUpWords' | 'status' | 'durationSeconds'>> {
    const { system, user } = buildMicroReadingPrompt(input);
    const raw = await this.callGemini(
      system,
      [{ role: 'user', parts: [{ text: user }] }],
      true
    );

    const parsed = parseAIJson<{
      title: string;
      topic: string;
      content: string;
      keyVocabulary?: MicroReadingTask['keyVocabulary'];
      reflectionQuestion?: string;
    }>(raw);

    const content = parsed.content?.trim() ?? '';
    const wordCount = content.split(/\s+/).filter(Boolean).length;

    return {
      title: parsed.title || 'Daily i+1 Reading',
      topic: parsed.topic || input.preferredTopic || 'General',
      cefrLevel: input.profile.targetLevel,
      content,
      wordCount,
      estimatedMinutes: Math.max(4, Math.round(wordCount / 35)),
      keyVocabulary: Array.isArray(parsed.keyVocabulary) ? parsed.keyVocabulary : [],
      reflectionQuestion:
        parsed.reflectionQuestion || 'What is your main takeaway from this passage?',
    };
  }

  async lookupWordInContext(
    input: LookupWordInput
  ): Promise<Omit<WordLookupResult, 'addedToSRS' | 'srsCardId'>> {
    const { system, user } = buildWordLookupPrompt(input);
    const raw = await this.callGemini(
      system,
      [{ role: 'user', parts: [{ text: user }] }],
      true
    );

    const parsed = parseAIJson<Omit<WordLookupResult, 'addedToSRS' | 'srsCardId'>>(raw);
    return {
      word: parsed.word || input.word,
      lemma: parsed.lemma || input.word.toLowerCase(),
      partOfSpeech: parsed.partOfSpeech || 'word',
      pronunciation: parsed.pronunciation,
      turkishMeaning: parsed.turkishMeaning || 'Bağlam anlamı bulunamadı',
      englishDefinition: parsed.englishDefinition || '',
      exampleSentence: parsed.exampleSentence || input.surroundingSentence,
      exampleTranslationTr: parsed.exampleTranslationTr || '',
      contextNoteTr: parsed.contextNoteTr,
    };
  }

  async generateWritingPrompts(
    input: GenerateWritingTaskInput
  ): Promise<
    Array<Pick<WritingPromptItem, 'promptText' | 'instructionTr' | 'hintTr' | 'targetGrammarFocus'>>
  > {
    const { system, user } = buildWritingPromptsRequest(input);
    const raw = await this.callGemini(
      system,
      [{ role: 'user', parts: [{ text: user }] }],
      true
    );

    const parsed = parseAIJson<{
      items: Array<{
        promptText: string;
        instructionTr?: string;
        hintTr?: string;
        targetGrammarFocus?: string;
      }>;
    }>(raw);

    return (parsed.items ?? []).map((item) => ({
      promptText: item.promptText,
      instructionTr:
        item.instructionTr ||
        (input.mode === 'translation'
          ? `Doğal ${input.profile.targetLevel} İngilizcesine çevir.`
          : '3–4 cümleyle İngilizce cevap yaz.'),
      hintTr: item.hintTr,
      targetGrammarFocus: item.targetGrammarFocus
        ? normalizeErrorCategory(item.targetGrammarFocus)
        : undefined,
    }));
  }

  async evaluateWriting(input: EvaluateWritingInput): Promise<WritingFeedback> {
    const { system, user } = buildEvaluateWritingPrompt(input);
    const raw = await this.callGemini(
      system,
      [{ role: 'user', parts: [{ text: user }] }],
      true
    );

    const parsed = parseAIJson<{
      overallScore?: number;
      nativePolish?: string;
      nativePolishNoteTr?: string;
      errors?: Array<Omit<DetectedError, 'id' | 'addedToSRS'>>;
      vocabularyUpgrades?: Array<Omit<VocabularyUpgrade, 'id' | 'addedToSRS'>>;
      encouragementTr?: string;
    }>(raw);

    return {
      overallScore: clampScore(parsed.overallScore, 78),
      nativePolish: parsed.nativePolish || input.userResponse,
      nativePolishNoteTr:
        parsed.nativePolishNoteTr || 'Daha doğal bir akış için önerilen versiyon.',
      errors: (parsed.errors ?? []).map((err) => ({
        id: generateId('err'),
        originalSegment: err.originalSegment || '',
        correctedSegment: err.correctedSegment || '',
        category: normalizeErrorCategory(err.category),
        explanationTr: err.explanationTr || '',
        ruleTipTr: err.ruleTipTr || '',
        addedToSRS: false,
      })),
      vocabularyUpgrades: (parsed.vocabularyUpgrades ?? []).map((up) => ({
        id: generateId('upg'),
        basicWord: up.basicWord || '',
        upgradedWord: up.upgradedWord || '',
        cefrLevel: input.profile.targetLevel,
        meaningTr: up.meaningTr || '',
        exampleInContext: up.exampleInContext || '',
        addedToSRS: false,
      })),
      encouragementTr:
        parsed.encouragementTr || 'Güzel bir aktif üretim denemesi! Küçük düzeltmelerle çok daha akıcı olacak.',
      evaluatedAt: new Date().toISOString(),
    };
  }

  async generateRoleplayReply(input: RoleplayReplyInput): Promise<string> {
    const { system, messages } = buildRoleplayReplyPrompt(input);
    const contents = messages.map((m) => ({
      role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
      parts: [{ text: m.content }],
    }));

    return this.callGemini(system, contents, false);
  }

  async generateRoleplayReport(input: RoleplayReportInput): Promise<RoleplayReport> {
    const { system, user } = buildRoleplayReportPrompt(input);
    const raw = await this.callGemini(
      system,
      [{ role: 'user', parts: [{ text: user }] }],
      true
    );

    const parsed = parseAIJson<{
      grammarScore?: number;
      vocabularyScore?: number;
      fluencyScore?: number;
      overallSummaryTr?: string;
      strengthsTr?: string[];
      errors?: Array<Omit<DetectedError, 'id' | 'addedToSRS'>>;
      vocabularyUpgrades?: Array<Omit<VocabularyUpgrade, 'id' | 'addedToSRS'>>;
      nextPracticeTipTr?: string;
    }>(raw);

    return {
      generatedAt: new Date().toISOString(),
      grammarScore: clampScore(parsed.grammarScore, 75),
      vocabularyScore: clampScore(parsed.vocabularyScore, 75),
      fluencyScore: clampScore(parsed.fluencyScore, 78),
      overallSummaryTr:
        parsed.overallSummaryTr || 'Sohbeti başarıyla sürdürdün ve ana mesajını net ilettin.',
      strengthsTr:
        Array.isArray(parsed.strengthsTr) && parsed.strengthsTr.length > 0
          ? parsed.strengthsTr
          : ['İletişimi kesintiye uğratmadan sürdürme becerisi'],
      errors: (parsed.errors ?? []).map((err) => ({
        id: generateId('err'),
        originalSegment: err.originalSegment || '',
        correctedSegment: err.correctedSegment || '',
        category: normalizeErrorCategory(err.category),
        explanationTr: err.explanationTr || '',
        ruleTipTr: err.ruleTipTr || '',
        addedToSRS: false,
      })),
      vocabularyUpgrades: (parsed.vocabularyUpgrades ?? []).map((up) => ({
        id: generateId('upg'),
        basicWord: up.basicWord || '',
        upgradedWord: up.upgradedWord || '',
        cefrLevel: input.profile.targetLevel,
        meaningTr: up.meaningTr || '',
        exampleInContext: up.exampleInContext || '',
        addedToSRS: false,
      })),
      nextPracticeTipTr:
        parsed.nextPracticeTipTr ||
        'Bir sonraki oturumda cevabına kısa bir örnek veya gerekçe ekleyerek cümlelerini genişlet.',
    };
  }
}
