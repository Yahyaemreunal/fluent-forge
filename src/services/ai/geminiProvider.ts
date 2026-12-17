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
import { sanitizeApiKey } from './diagnostics';
import {
  assertWithinDailyLimit,
  recordAIFailure,
  recordAISuccess,
} from './usageGuard';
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
  thought?: boolean;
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

const FALLBACK_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
];

export class GeminiAIProvider implements AIService {
  readonly providerName = 'Google Gemini API';
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey: string, model = 'gemini-2.5-flash') {
    this.apiKey = sanitizeApiKey(apiKey);
    this.model = model.trim() || 'gemini-2.5-flash';
  }

  private async requestModel(
    modelName: string,
    systemInstruction: string,
    contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
    expectJson: boolean
  ): Promise<{ ok: boolean; status: number; text: string; errorMessage: string }> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: expectJson ? 0.5 : 0.75,
          ...(expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });

    const rawBody = await response.text();
    let data: GeminiResponse = {};
    try {
      data = JSON.parse(rawBody) as GeminiResponse;
    } catch {
      // Non-JSON error body
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        text: '',
        errorMessage:
          data.error?.message || rawBody.slice(0, 220) || `HTTP ${response.status}`,
      };
    }

    const text =
      data.candidates?.[0]?.content?.parts
        ?.filter((part) => !part.thought)
        .map((part) => part.text ?? '')
        .join('')
        .trim() ?? '';

    if (!text) {
      return {
        ok: false,
        status: 500,
        text: '',
        errorMessage: 'Gemini API boş yanıt döndürdü.',
      };
    }

    return { ok: true, status: response.status, text, errorMessage: '' };
  }

  private async callGemini(
    systemInstruction: string,
    contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
    expectJson: boolean
  ): Promise<string> {
    assertWithinDailyLimit('gemini');

    const modelsToTry = [
      this.model,
      ...FALLBACK_GEMINI_MODELS.filter((m) => m !== this.model),
    ];

    let lastStatus = 500;
    let lastError = 'Gemini API yanıt vermedi.';

    for (const modelName of modelsToTry) {
      const result = await this.requestModel(
        modelName,
        systemInstruction,
        contents,
        expectJson
      );
      if (result.ok) {
        recordAISuccess('gemini');
        return result.text;
      }

      lastStatus = result.status;
      lastError = result.errorMessage;
      // Retry fallback models only if this specific model is unavailable (404) or quota-limited (429)
      if (result.status !== 404 && result.status !== 429) {
        break;
      }
    }

    recordAIFailure('gemini', lastStatus, lastError);
    throw new Error(lastError);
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
