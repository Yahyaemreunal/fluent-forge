import { INTEREST_TOPIC_OPTIONS, LEARNING_GOAL_OPTIONS } from '@/data/presets';
import type {
  EvaluateWritingInput,
  GenerateReadingInput,
  GenerateWritingTaskInput,
  LookupWordInput,
  RoleplayReplyInput,
  RoleplayReportInput,
  UserProfile,
} from '@/types';

function describeInterests(profile: UserProfile): string {
  const presetNames = profile.interests.map(
    (id) => INTEREST_TOPIC_OPTIONS.find((opt) => opt.value === id)?.englishTopic ?? id
  );
  return [...presetNames, ...profile.customInterests].join(', ') || 'Technology and daily life';
}

function describeGoal(profile: UserProfile): string {
  return (
    LEARNING_GOAL_OPTIONS.find((g) => g.value === profile.primaryGoal)?.labelTr ??
    profile.primaryGoal
  );
}

export function buildMicroReadingPrompt(input: GenerateReadingInput): {
  system: string;
  user: string;
} {
  const topicList = input.preferredTopic || describeInterests(input.profile);
  const avoidTitles =
    input.recentTitles && input.recentTitles.length > 0
      ? `Avoid repeating these recent titles: ${input.recentTitles.join('; ')}.`
      : '';

  return {
    system: `You are an expert EdTech English linguist designing i+1 comprehensible input passages for a Turkish learner.
Always respond with valid raw JSON matching the exact schema requested. No extra commentary.`,
    user: `Create ONE engaging, contemporary English micro-reading article calibrated to CEFR ${input.profile.targetLevel} (one notch above learner's current ${input.profile.currentLevel}).
Learner goal: ${describeGoal(input.profile)}.
Topics of interest: ${topicList}.
${avoidTitles}

Requirements:
- Length MUST be between 155 and 200 words.
- Natural, crisp prose (2-3 short paragraphs) with rich ${input.profile.targetLevel} collocations and expressions.
- Include 5 useful keyVocabulary items drawn directly from the passage with Turkish meanings.
- Include 1 thought-provoking reflectionQuestion in English.

Return JSON with this exact shape:
{
  "title": "string",
  "topic": "string",
  "content": "string (155-200 words, paragraphs separated by \\n\\n)",
  "keyVocabulary": [
    {
      "word": "string",
      "partOfSpeech": "noun|verb|adjective|adverb|phrase",
      "pronunciation": "/ipa/",
      "turkishMeaning": "string (concise Turkish)",
      "exampleSentence": "string (natural English example)"
    }
  ],
  "reflectionQuestion": "string"
}`,
  };
}

export function buildWordLookupPrompt(input: LookupWordInput): {
  system: string;
  user: string;
} {
  return {
    system: `You are a bilingual English-Turkish lexicographer. Explain words accurately in context for a Turkish learner at CEFR ${input.profile.currentLevel} targeting ${input.profile.targetLevel}. Return ONLY valid JSON.`,
    user: `Analyze the clicked word "${input.word}" in this context sentence:
"${input.surroundingSentence}"

Return JSON with exact shape:
{
  "word": "${input.word}",
  "lemma": "base dictionary form",
  "partOfSpeech": "noun|verb|adjective|adverb|preposition|phrase",
  "pronunciation": "/ipa/",
  "turkishMeaning": "contextual Turkish meaning (concise)",
  "englishDefinition": "clear English definition",
  "exampleSentence": "new natural English example at ${input.profile.targetLevel}",
  "exampleTranslationTr": "Turkish translation of the example sentence",
  "contextNoteTr": "optional brief Turkish nuance/collocation note"
}`,
  };
}

export function buildWritingPromptsRequest(input: GenerateWritingTaskInput): {
  system: string;
  user: string;
} {
  const interests = describeInterests(input.profile);
  const goal = describeGoal(input.profile);

  if (input.mode === 'translation') {
    return {
      system: `You design active output translation drills for Turkish English learners targeting CEFR ${input.profile.targetLevel}. Return ONLY valid JSON.`,
      user: `Generate 3 realistic Turkish sentences for the learner to translate into natural CEFR ${input.profile.targetLevel} English.
Learner goal: ${goal}. Interests: ${interests}.
${input.topicContext ? `Optional theme connection: ${input.topicContext}.` : ''}
Each sentence should subtly test common Turkish-to-English traps (prepositions, tenses, articles, natural collocations).

Return JSON:
{
  "items": [
    {
      "promptText": "Turkish sentence to translate",
      "instructionTr": "Doğal ${input.profile.targetLevel} İngilizcesine çevir.",
      "hintTr": "Kısa ipucu (örn: Present Perfect veya spesifik bir bağlaç)",
      "targetGrammarFocus": "preposition|tense|word_choice|article|sentence_structure|subject_verb_agreement|phrasing_naturalness"
    }
  ]
}`,
    };
  }

  return {
    system: `You design active output writing prompts for Turkish English learners targeting CEFR ${input.profile.targetLevel}. Return ONLY valid JSON.`,
    user: `Generate 1 focused, realistic open-ended writing prompt asking the learner to write 3-4 English sentences.
Learner goal: ${goal}. Interests: ${interests}.
${input.topicContext ? `Theme context: ${input.topicContext}.` : ''}

Return JSON:
{
  "items": [
    {
      "promptText": "Engaging English question (1-2 sentences)",
      "instructionTr": "Kendi fikrini 3–4 akıcı İngilizce cümleyle açıkla (sebep ve somut bir örnek ekle).",
      "hintTr": "Kısa yapısal ipucu (Türkçe)",
      "targetGrammarFocus": "phrasing_naturalness"
    }
  ]
}`,
  };
}

export function buildEvaluateWritingPrompt(input: EvaluateWritingInput): {
  system: string;
  user: string;
} {
  return {
    system: `You are an elite, encouraging English writing coach for a Turkish learner (current: ${input.profile.currentLevel}, target i+1: ${input.profile.targetLevel}).
Provide sharp, concrete, non-generic 3-part feedback:
1. Native Polish (most natural idiomatic version preserving learner's meaning)
2. Error Analysis (exact mistakes with standardized errorCategory and clear Turkish explanation)
3. Vocabulary Upgrades (upgrade basic words to ${input.profile.targetLevel} level).
Return ONLY valid JSON.`,
    user: `Task mode: ${input.mode === 'translation' ? 'Turkish-to-English Translation' : 'Open English Response'}
Prompt: "${input.promptText}"
Learner's English output: "${input.userResponse}"

Allowed error categories: "preposition", "tense", "word_choice", "article", "sentence_structure", "subject_verb_agreement", "phrasing_naturalness", "spelling_punctuation".

Return JSON with this exact shape:
{
  "overallScore": 0-100,
  "nativePolish": "natural native-level English version",
  "nativePolishNoteTr": "1-2 sentences in Turkish explaining why the polished version sounds more natural",
  "errors": [
    {
      "originalSegment": "exact erroneous phrase from learner text",
      "correctedSegment": "corrected phrase",
      "category": "one of allowed error categories",
      "explanationTr": "clear Turkish explanation of why it was wrong",
      "ruleTipTr": "short reusable grammar rule in Turkish"
    }
  ],
  "vocabularyUpgrades": [
    {
      "basicWord": "basic word or phrase used or implied",
      "upgradedWord": "stronger ${input.profile.targetLevel} word/collocation",
      "cefrLevel": "${input.profile.targetLevel}",
      "meaningTr": "Turkish meaning",
      "exampleInContext": "natural example sentence using upgradedWord"
    }
  ],
  "encouragementTr": "1 motivating, specific sentence in Turkish"
}`,
  };
}

export function buildRoleplayReplyPrompt(input: RoleplayReplyInput): {
  system: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
} {
  return {
    system: `You are roleplaying in English with a Turkish learner (current CEFR ${input.profile.currentLevel}, target ${input.profile.targetLevel}).
Role: ${input.scenario.aiRole}
User's Role: ${input.scenario.userRole}
Setting: ${input.scenario.setting}

CRITICAL RULES:
- Stay 100% in character. Do NOT correct grammar or break character during the conversation!
- Keep replies concise (2-4 natural spoken sentences) and always end with an engaging follow-up cue or question to keep the learner speaking.
- Calibrate your vocabulary to CEFR ${input.profile.targetLevel} (natural, clear, idiomatic).`,
    messages: input.history.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  };
}

export function buildRoleplayReportPrompt(input: RoleplayReportInput): {
  system: string;
  user: string;
} {
  const transcript = input.history
    .map((m) => `${m.role === 'user' ? 'LEARNER' : 'AI'}: ${m.content}`)
    .join('\n');

  return {
    system: `You are a senior English speaking evaluator reviewing a completed roleplay transcript for a Turkish learner (current ${input.profile.currentLevel}, target ${input.profile.targetLevel}).
Return ONLY valid JSON.`,
    user: `Scenario: ${input.scenario.title} (${input.scenario.setting})
Transcript:
${transcript}

Allowed error categories: "preposition", "tense", "word_choice", "article", "sentence_structure", "subject_verb_agreement", "phrasing_naturalness", "spelling_punctuation".

Evaluate ONLY the LEARNER's turns and return JSON:
{
  "grammarScore": 0-100,
  "vocabularyScore": 0-100,
  "fluencyScore": 0-100,
  "overallSummaryTr": "2-3 sentence honest, constructive summary in Turkish",
  "strengthsTr": ["strength 1 in Turkish", "strength 2 in Turkish"],
  "errors": [
    {
      "originalSegment": "exact phrase from learner",
      "correctedSegment": "corrected phrase",
      "category": "one of allowed error categories",
      "explanationTr": "clear Turkish explanation",
      "ruleTipTr": "short reusable tip in Turkish"
    }
  ],
  "vocabularyUpgrades": [
    {
      "basicWord": "simpler phrasing learner used",
      "upgradedWord": "stronger ${input.profile.targetLevel} expression",
      "cefrLevel": "${input.profile.targetLevel}",
      "meaningTr": "Turkish meaning",
      "exampleInContext": "example sentence in this scenario"
    }
  ],
  "nextPracticeTipTr": "1 concrete practice recommendation in Turkish"
}`,
  };
}
