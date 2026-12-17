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

interface OpenAIResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
}

export class OpenAIAIProvider implements AIService {
  readonly providerName = 'OpenAI API';
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey: string, model = 'gpt-4o-mini') {
    this.apiKey = sanitizeApiKey(apiKey);
    this.model = model.trim() || 'gpt-4o-mini';
  }

  private async callOpenAI(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    expectJson: boolean
  ): Promise<string> {
    assertWithinDailyLimit('openai');

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: expectJson ? 0.5 : 0.75,
        ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
      }),
    });

    const rawBody = await response.text();
    let data: OpenAIResponse = {};
    try {
      data = JSON.parse(rawBody) as OpenAIResponse;
    } catch {
      // Non-JSON error body
    }

    if (!response.ok) {
      const errorMsg =
        data.error?.message ||
        rawBody.slice(0, 220) ||
        `OpenAI API hatası (HTTP ${response.status})`;
      recordAIFailure('openai', response.status, errorMsg);
      throw new Error(errorMsg);
    }

    const content = data.choices?.[0]?.message?.content?.trim() ?? '';
    if (!content) {
      throw new Error('OpenAI API boş yanıt döndürdü.');
    }

    recordAISuccess('openai');
    return content;
  }

  async generateMicroReading(
    input: GenerateReadingInput
  ): Promise<Omit<MicroReadingTask, 'id' | 'lookedUpWords' | 'status' | 'durationSeconds'>> {
    const { system, user } = buildMicroReadingPrompt(input);
    const raw = await this.callOpenAI(
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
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
    const raw = await this.callOpenAI(
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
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
    const raw = await this.callOpenAI(
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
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
    const raw = await this.callOpenAI(
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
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
        parsed.encouragementTr || 'Güzel bir aktif üretim denemesi! Küçük dokunuşlarla çok daha doğal olacak.',
      evaluatedAt: new Date().toISOString(),
    };
  }

  async generateRoleplayReply(input: RoleplayReplyInput): Promise<string> {
    const { system, messages } = buildRoleplayReplyPrompt(input);
    return this.callOpenAI([{ role: 'system', content: system }, ...messages], false);
  }

  async generateRoleplayReport(input: RoleplayReportInput): Promise<RoleplayReport> {
    const { system, user } = buildRoleplayReportPrompt(input);
    const raw = await this.callOpenAI(
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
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
        parsed.overallSummaryTr || 'Sohbeti akıcı bir şekilde sürdürdün.',
      strengthsTr:
        Array.isArray(parsed.strengthsTr) && parsed.strengthsTr.length > 0
          ? parsed.strengthsTr
          : ['Senaryo hedeflerine uygun net yanıtlar'],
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
        'Bir sonraki pratikte geçiş bağlaçlarını (meanwhile, consequently, on top of that) dene.',
    };
  }
}
