import type {
  MicroReadingTask,
  WordLookupResult,
  WritingFeedback,
  WritingMode,
  WritingPromptItem,
} from './daily';
import type { RoleplayMessage, RoleplayReport, RoleplayScenario } from './roleplay';
import type { UserProfile } from './user';

export interface GenerateReadingInput {
  profile: UserProfile;
  /** Optional topic override; otherwise rotates across user's interests. */
  preferredTopic?: string;
  recentTitles?: string[];
}

export interface LookupWordInput {
  word: string;
  surroundingSentence: string;
  profile: UserProfile;
}

export interface GenerateWritingTaskInput {
  profile: UserProfile;
  mode: WritingMode;
  topicContext?: string;
}

export interface EvaluateWritingInput {
  promptText: string;
  mode: WritingMode;
  userResponse: string;
  profile: UserProfile;
}

export interface RoleplayReplyInput {
  scenario: RoleplayScenario;
  history: RoleplayMessage[];
  profile: UserProfile;
}

export interface RoleplayReportInput {
  scenario: RoleplayScenario;
  history: RoleplayMessage[];
  profile: UserProfile;
}

/**
 * Provider-agnostic AI engine contract.
 * Implemented by GeminiProvider, OpenAIProvider, and OfflineDemoProvider.
 */
export interface AIService {
  readonly providerName: string;
  generateMicroReading(input: GenerateReadingInput): Promise<Omit<MicroReadingTask, 'id' | 'lookedUpWords' | 'status' | 'durationSeconds'>>;
  lookupWordInContext(input: LookupWordInput): Promise<Omit<WordLookupResult, 'addedToSRS' | 'srsCardId'>>;
  generateWritingPrompts(input: GenerateWritingTaskInput): Promise<Array<Pick<WritingPromptItem, 'promptText' | 'instructionTr' | 'hintTr' | 'targetGrammarFocus'>>>;
  evaluateWriting(input: EvaluateWritingInput): Promise<WritingFeedback>;
  generateRoleplayReply(input: RoleplayReplyInput): Promise<string>;
  generateRoleplayReport(input: RoleplayReportInput): Promise<RoleplayReport>;
}
