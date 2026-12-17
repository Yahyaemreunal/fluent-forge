import type { AIConfig, AIService } from '@/types';
import { DemoAIProvider } from './demoProvider';
import { sanitizeApiKey } from './diagnostics';
import { GeminiAIProvider } from './geminiProvider';
import { OpenAIAIProvider } from './openaiProvider';

export {
  detectKeyProvider,
  sanitizeApiKey,
  testAIConnection,
  type ConnectionTestResult,
} from './diagnostics';

export {
  AI_USAGE_EVENT,
  clearAIAlertStatus,
  readAIUsageState,
  resetDailyAIUsageCounter,
  type AIHealthStatus,
  type AIUsageState,
} from './usageGuard';

export type {
  AIService,
  EvaluateWritingInput,
  GenerateReadingInput,
  GenerateWritingTaskInput,
  LookupWordInput,
  RoleplayReplyInput,
  RoleplayReportInput,
} from '@/types';

export const AI_PROVIDERS_METADATA = {
  gemini: {
    label: 'Google Gemini API',
    defaultModel: 'gemini-2.5-flash',
    docsUrl: 'https://aistudio.google.com/app/apikey',
  },
  openai: {
    label: 'OpenAI API',
    defaultModel: 'gpt-4o-mini',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  demo: {
    label: 'Çevrimdışı Demo Koç (API Anahtarsız)',
    defaultModel: 'local-offline-coach',
    docsUrl: '',
  },
} as const;

const demoSingleton = new DemoAIProvider();

/**
 * Resolves the active AIService based on user's Settings.
 * Automatically falls back to DemoAIProvider if no API key is configured.
 */
export function getAIService(config: AIConfig): AIService {
  const key = sanitizeApiKey(config.apiKey);

  if (config.provider === 'gemini' && key) {
    return new GeminiAIProvider(key, config.model || AI_PROVIDERS_METADATA.gemini.defaultModel);
  }

  if (config.provider === 'openai' && key) {
    return new OpenAIAIProvider(key, config.model || AI_PROVIDERS_METADATA.openai.defaultModel);
  }

  return demoSingleton;
}
