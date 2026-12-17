import type { CEFRLevel, TargetCEFRLevel } from '@/types';

const NEXT_LEVEL_MAP: Record<CEFRLevel, TargetCEFRLevel> = {
  A2: 'B1',
  B1: 'B2',
  B2: 'C1',
  C1: 'C2',
};

/** Maps user's current CEFR level to Krashen's i+1 comprehensible input target. */
export function getTargetLevel(currentLevel: CEFRLevel): TargetCEFRLevel {
  return NEXT_LEVEL_MAP[currentLevel];
}

export interface CEFRDescriptor {
  level: CEFRLevel;
  targetLevel: TargetCEFRLevel;
  titleTr: string;
  summaryTr: string;
  iPlusOneHintTr: string;
}

export const CEFR_DESCRIPTORS: Record<CEFRLevel, CEFRDescriptor> = {
  A2: {
    level: 'A2',
    targetLevel: 'B1',
    titleTr: 'Temel Üstü (Pre-Intermediate)',
    summaryTr: 'Günlük basit cümleler kurabiliyorum, konuşurken sık sık duraklıyorum.',
    iPlusOneHintTr: 'İçerikler B1 köprü seviyesinde, temel bağlaçlar ve günlük deyimlerle hazırlanacak.',
  },
  B1: {
    level: 'B1',
    targetLevel: 'B2',
    titleTr: 'Orta (Intermediate)',
    summaryTr: 'Tanıdık konularda derdimi anlatabiliyorum ama akıcılık ve doğal ifade eksik.',
    iPlusOneHintTr: 'İçerikler B2 seviyesinde, doğal phrasal verb ve daha zengin kelime seçimleriyle üretilecek.',
  },
  B2: {
    level: 'B2',
    targetLevel: 'C1',
    titleTr: 'Orta Üstü (Upper-Intermediate)',
    summaryTr: 'Akıcı iletişim kurabiliyorum, iş ve teknik ortamlarda daha keskin ifade istiyorum.',
    iPlusOneHintTr: 'İçerikler C1 seviyesinde, nüanslı yapılar ve profesyonel collocation odaklı olacak.',
  },
  C1: {
    level: 'C1',
    targetLevel: 'C2',
    titleTr: 'İleri (Advanced)',
    summaryTr: 'Karmaşık konularda rahatım; ana dil doğallığı, ikna ve üslup inceliği hedefliyorum.',
    iPlusOneHintTr: 'İçerikler C2 seviyesinde, yüksek hassasiyetli deyimler ve retorik güçlendirmeler içerecek.',
  },
};
