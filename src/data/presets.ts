import type {
  AIProviderType,
  CEFRLevel,
  DailyGoalMinutes,
  ErrorCategory,
  InterestTopic,
  LearningGoal,
  RoleplayScenario,
} from '@/types';

export interface OptionMeta<T extends string | number> {
  value: T;
  labelTr: string;
  descriptionTr: string;
  badge?: string;
}

export const CEFR_OPTIONS: CEFRLevel[] = ['A2', 'B1', 'B2', 'C1'];

export const LEARNING_GOAL_OPTIONS: OptionMeta<LearningGoal>[] = [
  {
    value: 'daily_conversation',
    labelTr: 'Günlük Konuşma & Akıcılık',
    descriptionTr: 'Doğal ifadeler, hızlı tepki verme ve günlük sohbetlerde rahat iletişim.',
  },
  {
    value: 'business_interview',
    labelTr: 'İş İngilizcesi & Mülakat',
    descriptionTr: 'İş görüşmeleri, toplantı sunumları, ikna edici ve profesyonel dil.',
  },
  {
    value: 'technical_academic',
    labelTr: 'Teknik & Akademik İngilizce',
    descriptionTr: 'Mühendislik, yazılım, makale yazımı ve teknik tartışmalar.',
  },
  {
    value: 'travel_abroad',
    labelTr: 'Yurt Dışı & Seyahat',
    descriptionTr: 'Havalimanı, otel, restoran ve yurt dışı yaşamında pratik çözümler.',
  },
];

export const DAILY_GOAL_OPTIONS: OptionMeta<DailyGoalMinutes>[] = [
  {
    value: 15,
    labelTr: '15 Dakika / Gün',
    descriptionTr: 'Yoğun günler için sürdürülebilir odak: 5 dk okuma, 7 dk yazma, 3 dk tekrar.',
    badge: 'Hızlı',
  },
  {
    value: 30,
    labelTr: '30 Dakika / Gün',
    descriptionTr: 'Ölçülebilir gelişim için dengeli tempo: okuma, yazma, SRS ve kısa konuşma.',
    badge: 'Önerilen',
  },
  {
    value: 45,
    labelTr: '45 Dakika / Gün',
    descriptionTr: 'Hızlı sıçrama isteyenler için tam günlük akış + derin roleplay oturumu.',
    badge: 'Yoğun',
  },
];

export const INTEREST_TOPIC_OPTIONS: Array<{
  value: InterestTopic;
  labelTr: string;
  englishTopic: string;
}> = [
  { value: 'technology', labelTr: 'Teknoloji & AI', englishTopic: 'Technology and Artificial Intelligence' },
  { value: 'business', labelTr: 'İş Dünyası & Liderlik', englishTopic: 'Business Strategy and Leadership' },
  { value: 'science', labelTr: 'Bilim & Mühendislik', englishTopic: 'Science and Engineering' },
  { value: 'startups', labelTr: 'Girişimcilik & Ürün', englishTopic: 'Startups and Product Design' },
  { value: 'finance', labelTr: 'Finans & Ekonomi', englishTopic: 'Personal Finance and Global Economy' },
  { value: 'sports', labelTr: 'Spor & Performans', englishTopic: 'Sports and Athletic Performance' },
  { value: 'health_fitness', labelTr: 'Sağlık & Psikoloji', englishTopic: 'Health, Habits, and Psychology' },
  { value: 'travel', labelTr: 'Seyahat & Kültürler', englishTopic: 'Travel and World Cultures' },
  { value: 'culture_arts', labelTr: 'Sinema, Kitap & Sanat', englishTopic: 'Cinema, Books, and Arts' },
  { value: 'gaming', labelTr: 'Oyun & Tasarım', englishTopic: 'Video Games and Interactive Media' },
];

export const ERROR_CATEGORY_META: Record<
  ErrorCategory,
  { labelTr: string; shortLabelTr: string; descriptionTr: string; accentClass: string }
> = {
  preposition: {
    labelTr: 'Edat Kullanımı (Preposition)',
    shortLabelTr: 'Edatlar',
    descriptionTr: 'in / on / at / to / for gibi edatların yanlış seçimi veya eksikliği.',
    accentClass: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
  },
  tense: {
    labelTr: 'Zaman & Fiil Çekimi (Tense)',
    shortLabelTr: 'Zamanlar',
    descriptionTr: 'Past / Present Perfect / Continuous zaman ayrımları ve fiil çekimleri.',
    accentClass: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
  },
  word_choice: {
    labelTr: 'Kelime Seçimi & Collocation',
    shortLabelTr: 'Kelime Seçimi',
    descriptionTr: 'Bağlama uymayan kelime veya doğal olmayan fiil-isim eşleşmeleri.',
    accentClass: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
  },
  article: {
    labelTr: 'Tanımlık (a / an / the)',
    shortLabelTr: 'a / an / the',
    descriptionTr: 'Belirli/belirsiz tanımlık eksikliği veya gereksiz kullanımı.',
    accentClass: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
  },
  sentence_structure: {
    labelTr: 'Cümle Dizilimi (Word Order)',
    shortLabelTr: 'Cümle Yapısı',
    descriptionTr: 'Özne-fiil-nesne sırası, yan cümlecikler ve bağlaç kurgusu.',
    accentClass: 'text-purple-400 bg-purple-500/15 border-purple-500/30',
  },
  subject_verb_agreement: {
    labelTr: 'Özne-Yüklem Uyumu',
    shortLabelTr: 'Özne-Yüklem',
    descriptionTr: 'Tekil/çoğul özne ile fiil çekimi uyumsuzlukları.',
    accentClass: 'text-orange-400 bg-orange-500/15 border-orange-500/30',
  },
  phrasing_naturalness: {
    labelTr: 'Doğal İfade (Native Phrasing)',
    shortLabelTr: 'Doğallık',
    descriptionTr: 'Gramer doğru olsa da Türkçeden birebir çevrilmiş, doğal durmayan kalıplar.',
    accentClass: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
  },
  spelling_punctuation: {
    labelTr: 'Yazım & Noktalama',
    shortLabelTr: 'Yazım',
    descriptionTr: 'Kelime yazım hataları veya anlamı bozan noktalama eksikleri.',
    accentClass: 'text-zinc-400 bg-zinc-500/15 border-zinc-500/30',
  },
};

export const DEFAULT_AI_MODELS: Record<AIProviderType, string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  demo: 'local-offline-coach',
};

export const ROLEPLAY_SCENARIOS: RoleplayScenario[] = [
  {
    id: 'rp-job-interview',
    title: 'Senior Role Job Interview',
    titleTr: 'İş Mülakatı (Davranışsal & Teknik)',
    category: 'job_interview',
    descriptionTr: 'İşe alım yöneticisiyle geçmiş projelerin, zorluklarla başa çıkma tarzın ve hedeflerin üzerine gerçekçi mülakat.',
    aiRole: 'Hiring Manager at an international tech company',
    userRole: 'Candidate applying for a mid/senior position',
    setting: 'Video interview room, professional yet friendly tone',
    openingLine:
      "Hi there! Thanks for making time today. Before we dive into the role, could you briefly walk me through a recent project you're particularly proud of and your exact contribution to it?",
    suggestedMinTurns: 5,
    recommendedLevels: ['B1', 'B2', 'C1'],
    keyObjectivesTr: [
      'STAR tekniğiyle (Situation-Task-Action-Result) somut örnek ver',
      'Kendi katkını net fiillerle vurgula (led, designed, optimized)',
      'Mülakat sonunda karşı tarafa güçlü bir soru sor',
    ],
    iconName: 'Briefcase',
  },
  {
    id: 'rp-tech-standup',
    title: 'Product & Engineering Sync',
    titleTr: 'Teknik Toplantı & Blocker Yönetimi',
    category: 'technical_meeting',
    descriptionTr: 'Ekip lideriyle sprint ilerlemesini, yaşanan teknik gecikmeyi ve yeni teslim planını konuş.',
    aiRole: 'Engineering Lead during a weekly cross-functional sync',
    userRole: 'Engineer / Specialist reporting progress and risks',
    setting: 'Remote engineering stand-up meeting',
    openingLine:
      "Morning! Let's check in on the release milestone. How is your part tracking for Friday, and are there any blockers we should unblock early?",
    suggestedMinTurns: 5,
    recommendedLevels: ['B1', 'B2', 'C1'],
    keyObjectivesTr: [
      'Gecikme veya riski savunmaya geçmeden net biçimde açıkla',
      'Alternatif çözüm ve gerçekçi zaman tahmini sun',
      'Diğer ekipten ihtiyaç duyduğun desteği iste',
    ],
    iconName: 'Cpu',
  },
  {
    id: 'rp-hotel-checkin',
    title: 'Hotel Check-in & Room Issue',
    titleTr: 'Yurt Dışı Otel Girişi & Sorun Çözme',
    category: 'travel_hospitality',
    descriptionTr: 'Yurt dışında otele giriş yaparken rezervasyonunda küçük bir karışıklık çıkıyor; kibar ama net biçimde çöz.',
    aiRole: 'Polite front-desk receptionist at a boutique London hotel',
    userRole: 'Traveler checking in after a long flight',
    setting: 'Hotel lobby reception desk in central London',
    openingLine:
      "Good evening and welcome to The Bloomsbury! Let me pull up your reservation—could I please have your last name and passport?",
    suggestedMinTurns: 4,
    recommendedLevels: ['A2', 'B1', 'B2'],
    keyObjectivesTr: [
      'Rezervasyon detaylarını (kahvaltı, oda tipi, geç çıkış) teyit et',
      'Kibar rica kalıplarını kullan (Would it be possible..., Could you check...)',
      'Çevre hakkında pratik bir öneri iste',
    ],
    iconName: 'Building2',
  },
  {
    id: 'rp-restaurant-ordering',
    title: 'Restaurant Ordering & Dietary Needs',
    titleTr: 'Restoranda Sipariş & Özel İstek',
    category: 'travel_hospitality',
    descriptionTr: 'Yabancı bir şehirde restoranda öneri iste, alerji/tercih belirt ve hesapla ilgili detayları konuş.',
    aiRole: 'Warm, attentive server at a busy bistro',
    userRole: 'Guest dining out',
    setting: 'Lively neighborhood bistro at dinner time',
    openingLine:
      "Welcome in! Here are our dinner menus. Can I get you started with something to drink while you look things over, or would you like to hear tonight's specials?",
    suggestedMinTurns: 4,
    recommendedLevels: ['A2', 'B1'],
    keyObjectivesTr: [
      'Yemek içeriği hakkında soru sor ve değişiklik rica et',
      'Doğal sipariş kalıpları kullan (I will have..., Could I swap...)',
      'Yemek sonrası kibar geri bildirim ver ve hesabı iste',
    ],
    iconName: 'UtensilsCrossed',
  },
  {
    id: 'rp-free-coffee-chat',
    title: 'Free Coffee Chat (Open Topic)',
    titleTr: 'Serbest Sohbet (Kafe Muhabbeti)',
    category: 'free_conversation',
    descriptionTr: 'İlgi alanların, güncel teknoloji/kültür trendleri veya günlük hayat üzerine doğal, baskısız sohbet.',
    aiRole: 'Curious, friendly international colleague having coffee with you',
    userRole: 'Yourself — sharing opinions and asking follow-up questions',
    setting: 'Relaxed specialty coffee shop on a Saturday afternoon',
    openingLine:
      "Hey, glad we finally caught up! It's been a busy week—what's been keeping your mind occupied lately, work or something fun outside work?",
    suggestedMinTurns: 5,
    recommendedLevels: ['A2', 'B1', 'B2', 'C1'],
    keyObjectivesTr: [
      'Tek cümlelik kısa cevap yerine gerekçe ve örnek ekleyerek konuş',
      'Fikir belirtme kalıplarını dene (Honestly, From my perspective...)',
      'Sohbeti sürdürmek için karşı tarafa doğal takip soruları yönelt',
    ],
    iconName: 'Coffee',
  },
];
