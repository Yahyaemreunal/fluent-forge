import type { DetectedError, VocabularyUpgrade } from './daily';
import type { CEFRLevel } from './user';

export type RoleplayCategory =
  | 'job_interview'
  | 'travel_hospitality'
  | 'technical_meeting'
  | 'free_conversation'
  | 'daily_life';

export interface RoleplayScenario {
  id: string;
  title: string;
  titleTr: string;
  category: RoleplayCategory;
  descriptionTr: string;
  aiRole: string;
  userRole: string;
  setting: string;
  openingLine: string;
  suggestedMinTurns: number;
  recommendedLevels: CEFRLevel[];
  keyObjectivesTr: string[];
  iconName: string;
}

export interface RoleplayMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  inputMethod: 'text' | 'voice';
  timestamp: string;
}

export interface RoleplayReport {
  generatedAt: string;
  grammarScore: number;
  vocabularyScore: number;
  fluencyScore: number;
  overallSummaryTr: string;
  strengthsTr: string[];
  errors: DetectedError[];
  vocabularyUpgrades: VocabularyUpgrade[];
  nextPracticeTipTr: string;
}

export interface RoleplaySession {
  id: string;
  scenarioId: string;
  scenarioTitle: string;
  cefrLevel: CEFRLevel;
  messages: RoleplayMessage[];
  startedAt: string;
  endedAt?: string;
  durationSeconds: number;
  status: 'active' | 'completed';
  report?: RoleplayReport;
}
