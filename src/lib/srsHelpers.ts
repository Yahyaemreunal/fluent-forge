import { generateId } from '@/lib/id';
import { createInitialSM2State } from '@/lib/sm2';
import type {
  CEFRLevel,
  DetectedError,
  ErrorCategory,
  SRSCard,
  SRSCardSource,
  SRSCardType,
  TargetCEFRLevel,
  VocabularyUpgrade,
  WordLookupResult,
} from '@/types';

export function findDuplicateSRSCard(
  cards: SRSCard[],
  front: string,
  type?: SRSCardType
): SRSCard | undefined {
  const normalized = front.trim().toLowerCase();
  return cards.find(
    (card) =>
      !card.archived &&
      card.front.trim().toLowerCase() === normalized &&
      (!type || card.type === type)
  );
}

export function createSRSCardFromWord(
  lookup: Omit<WordLookupResult, 'addedToSRS' | 'srsCardId'>,
  cefrLevel: CEFRLevel | TargetCEFRLevel,
  sourceRefId?: string
): SRSCard {
  const now = new Date().toISOString();
  return {
    id: generateId('srs'),
    type: 'vocabulary',
    front: lookup.lemma || lookup.word,
    back: lookup.turkishMeaning,
    exampleSentence: lookup.exampleSentence,
    explanationTr:
      [lookup.englishDefinition, lookup.contextNoteTr].filter(Boolean).join(' • ') ||
      undefined,
    pronunciation: lookup.pronunciation,
    source: 'micro_reading',
    sourceRefId,
    tags: [lookup.partOfSpeech, cefrLevel].filter(Boolean),
    cefrLevel,
    sm2: createInitialSM2State(),
    createdAt: now,
    updatedAt: now,
    archived: false,
  };
}

export function createSRSCardFromError(
  error: DetectedError,
  source: Exclude<SRSCardSource, 'micro_reading' | 'manual'>,
  cefrLevel: CEFRLevel | TargetCEFRLevel,
  sourceRefId?: string
): SRSCard {
  const now = new Date().toISOString();
  return {
    id: generateId('srs'),
    type: 'error_correction',
    front: error.originalSegment,
    back: error.correctedSegment,
    explanationTr: [error.explanationTr, error.ruleTipTr].filter(Boolean).join(' — '),
    errorCategory: error.category,
    source,
    sourceRefId,
    tags: [error.category, cefrLevel],
    cefrLevel,
    sm2: createInitialSM2State(),
    createdAt: now,
    updatedAt: now,
    archived: false,
  };
}

export function createSRSCardFromUpgrade(
  upgrade: VocabularyUpgrade,
  source: Exclude<SRSCardSource, 'micro_reading' | 'manual'>,
  sourceRefId?: string
): SRSCard {
  const now = new Date().toISOString();
  return {
    id: generateId('srs'),
    type: 'expression_upgrade',
    front: upgrade.basicWord,
    back: `${upgrade.upgradedWord} (${upgrade.meaningTr})`,
    exampleSentence: upgrade.exampleInContext,
    explanationTr: `"${upgrade.basicWord}" yerine ${upgrade.cefrLevel} seviyesinde daha güçlü ifade.`,
    source,
    sourceRefId,
    tags: ['upgrade', upgrade.cefrLevel],
    cefrLevel: upgrade.cefrLevel,
    sm2: createInitialSM2State(),
    createdAt: now,
    updatedAt: now,
    archived: false,
  };
}

export interface ManualSRSCardInput {
  type: SRSCardType;
  front: string;
  back: string;
  exampleSentence?: string;
  explanationTr?: string;
  errorCategory?: ErrorCategory;
  cefrLevel?: CEFRLevel | TargetCEFRLevel;
}

export function createManualSRSCard(input: ManualSRSCardInput): SRSCard {
  const now = new Date().toISOString();
  return {
    id: generateId('srs'),
    type: input.type,
    front: input.front.trim(),
    back: input.back.trim(),
    exampleSentence: input.exampleSentence?.trim() || undefined,
    explanationTr: input.explanationTr?.trim() || undefined,
    errorCategory: input.type === 'error_correction' ? input.errorCategory : undefined,
    source: 'manual',
    tags: input.errorCategory ? [input.type, input.errorCategory] : [input.type],
    cefrLevel: input.cefrLevel,
    sm2: createInitialSM2State(),
    createdAt: now,
    updatedAt: now,
    archived: false,
  };
}
