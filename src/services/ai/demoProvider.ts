import { generateId } from '@/lib/id';
import type {
  AIService,
  DetectedError,
  ErrorCategory,
  EvaluateWritingInput,
  GenerateReadingInput,
  GenerateWritingTaskInput,
  InterestTopic,
  LearningGoal,
  LookupWordInput,
  MicroReadingTask,
  RoleplayReplyInput,
  RoleplayReport,
  RoleplayReportInput,
  VocabularyHighlight,
  VocabularyUpgrade,
  WordLookupResult,
  WritingFeedback,
  WritingPromptItem,
} from '@/types';

interface DemoArticle {
  topicTag: InterestTopic;
  topicLabel: string;
  title: string;
  content: string;
  keyVocabulary: VocabularyHighlight[];
  reflectionQuestion: string;
}

const DEMO_ARTICLES: DemoArticle[] = [
  {
    topicTag: 'technology',
    topicLabel: 'Technology & AI',
    title: 'Why Small, Specialized AI Models Are Winning in Industry',
    content: `For the past two years, headlines have focused almost exclusively on massive, general-purpose artificial intelligence models. Yet behind the scenes, many engineering teams are quietly shifting toward smaller, specialized models designed for a single workflow.

The reason comes down to pragmatism rather than hype. A compact model running locally or on modest cloud hardware delivers predictable latency, lowers operational expenses, and keeps sensitive customer data strictly inside a company's perimeter. When a software team only needs to classify support tickets, extract invoice fields, or summarize sensor anomalies, deploying a gigantic model is like renting a freight train to deliver a single letter.

Equally important is reliability. Smaller models fine-tuned on domain-specific examples tend to hallucinate less and produce consistent structured outputs. As hardware efficiency accelerates, the real competitive advantage may no longer belong to whoever owns the largest neural network, but to whoever pairs the right tool with disciplined engineering.`,
    keyVocabulary: [
      {
        word: 'pragmatism',
        partOfSpeech: 'noun',
        pronunciation: '/ˈpræɡ.mə.tɪ.zəm/',
        turkishMeaning: 'faydacılık, gerçekçi yaklaşım',
        exampleSentence: 'Her decision to simplify the architecture showed real pragmatism.',
      },
      {
        word: 'predictable latency',
        partOfSpeech: 'phrase',
        pronunciation: '/prɪˈdɪk.tə.bəl ˈleɪ.tən.si/',
        turkishMeaning: 'öngörülebilir gecikme süresi',
        exampleSentence: 'Real-time voice apps rely heavily on predictable latency.',
      },
      {
        word: 'perimeter',
        partOfSpeech: 'noun',
        pronunciation: '/pəˈrɪm.ɪ.tər/',
        turkishMeaning: 'güvenlik sınırı, çevre hattı',
        exampleSentence: 'Financial institutions keep client logs inside their security perimeter.',
      },
      {
        word: 'fine-tuned',
        partOfSpeech: 'adjective',
        pronunciation: '/ˌfaɪnˈtjuːnd/',
        turkishMeaning: 'ince ayar yapılmış, özelleştirilmiş',
        exampleSentence: 'We deployed a fine-tuned model trained on medical transcripts.',
      },
      {
        word: 'disciplined',
        partOfSpeech: 'adjective',
        pronunciation: '/ˈdɪs.ə.plɪnd/',
        turkishMeaning: 'disiplinli, sistemli',
        exampleSentence: 'Disciplined testing prevented a costly outage during launch week.',
      },
    ],
    reflectionQuestion:
      'In your own work or daily life, where would a fast, focused tool beat an all-in-one platform?',
  },
  {
    topicTag: 'business',
    topicLabel: 'Business & Leadership',
    title: 'The Quiet Power of Clear Written Updates in Remote Teams',
    content: `In fast-moving organizations, meetings often multiply faster than actual decisions. Teams spend hours explaining status updates aloud, only to leave the call unsure about who owns the next step. Increasingly, high-performing leaders are replacing routine syncs with crisp, asynchronous written memos.

Writing forces clarity that verbal brainstorming rarely achieves. When you have to distill a complex project into three concise paragraphs—progress, risks, and decisions needed—vague assumptions immediately surface. Colleagues across different time zones can review the context on their own schedule, reflect carefully, and leave thoughtful feedback without interrupting deep work.

Of course, asynchronous communication does not eliminate live conversation. Sensitive trade-offs, creative debates, and interpersonal conflicts still deserve real-time dialogue. However, when routine alignment moves into well-structured notes, meetings become shorter, sharper, and genuinely energizing rather than a drain on everyone's calendar.`,
    keyVocabulary: [
      {
        word: 'asynchronous',
        partOfSpeech: 'adjective',
        pronunciation: '/eɪˈsɪŋ.krə.nəs/',
        turkishMeaning: 'eşzamansız (aynı anda çevrimiçi olmayı gerektirmeyen)',
        exampleSentence: 'Asynchronous updates save our distributed team five hours a week.',
      },
      {
        word: 'distill',
        partOfSpeech: 'verb',
        pronunciation: '/dɪˈstɪl/',
        turkishMeaning: 'özünü çıkarmak, sadeleştirmek',
        exampleSentence: 'Can you distill this ten-page report into five bullet points?',
      },
      {
        word: 'vague',
        partOfSpeech: 'adjective',
        pronunciation: '/veɪɡ/',
        turkishMeaning: 'belirsiz, muğlak',
        exampleSentence: 'Vague requirements almost always lead to missed deadlines.',
      },
      {
        word: 'trade-offs',
        partOfSpeech: 'noun',
        pronunciation: '/ˈtreɪd.ɒfs/',
        turkishMeaning: 'ödünleşimler, artı-eksi dengesi',
        exampleSentence: 'Every design choice involves trade-offs between speed and flexibility.',
      },
      {
        word: 'alignment',
        partOfSpeech: 'noun',
        pronunciation: '/əˈlaɪn.mənt/',
        turkishMeaning: 'hizalanma, ortak anlayış',
        exampleSentence: 'Early alignment between design and engineering prevents rework.',
      },
    ],
    reflectionQuestion:
      'Which recurring meeting in your week could easily be replaced by a concise written update?',
  },
  {
    topicTag: 'health_fitness',
    topicLabel: 'Habits & Performance',
    title: 'Why Consistency Beats Intensity in Skill Acquisition',
    content: `Most ambitious learners start a new skill with an unsustainable burst of motivation. They block off three hours on Sunday, study until mental fatigue sets in, and then avoid the subject for the rest of the week. Cognitive research suggests that this stop-and-go rhythm works directly against how human memory consolidates knowledge.

Long-term retention relies on frequent retrieval over spaced intervals. Every time you pull a word or sentence structure from memory just before you forget it, the neural pathway strengthens. Twenty focused minutes of active practice every morning consistently outperforms a single marathon session on the weekend.

Building a durable habit also lowers emotional friction. When a daily session feels manageable, you stop negotiating with yourself about whether you have enough energy to begin. Over six months, those modest daily deposits compound into effortless fluency that bursts of willpower alone rarely deliver.`,
    keyVocabulary: [
      {
        word: 'unsustainable',
        partOfSpeech: 'adjective',
        pronunciation: '/ˌʌn.səˈsteɪ.nə.bəl/',
        turkishMeaning: 'sürdürülemez',
        exampleSentence: 'Working twelve hours a day without breaks is completely unsustainable.',
      },
      {
        word: 'consolidates',
        partOfSpeech: 'verb',
        pronunciation: '/kənˈsɒl.ɪ.deɪts/',
        turkishMeaning: 'pekiştirir, sağlamlaştırır',
        exampleSentence: 'Quality sleep consolidates new vocabulary you practiced during the day.',
      },
      {
        word: 'retrieval',
        partOfSpeech: 'noun',
        pronunciation: '/rɪˈtriː.vəl/',
        turkishMeaning: 'hafızadan geri çağırma',
        exampleSentence: 'Active retrieval through speaking builds fluency faster than passive reading.',
      },
      {
        word: 'friction',
        partOfSpeech: 'noun',
        pronunciation: '/ˈfrɪk.ʃən/',
        turkishMeaning: 'sürtünme, başlama zorluğu/engeli',
        exampleSentence: 'Keeping your notebook open on your desk reduces friction to start.',
      },
      {
        word: 'compound',
        partOfSpeech: 'verb',
        pronunciation: '/kəmˈpaʊnd/',
        turkishMeaning: 'katlanarak büyümek, birikmek',
        exampleSentence: 'Small daily improvements compound dramatically over a year.',
      },
    ],
    reflectionQuestion:
      'What small friction could you remove today to make your daily English habit effortless?',
  },
  {
    topicTag: 'travel',
    topicLabel: 'Travel & World Cultures',
    title: 'Slow Travel: Experiencing a City Beyond Its Landmarks',
    content: `Checking off six famous monuments in forty-eight hours used to be the standard template for a European getaway. Lately, however, a growing number of travelers are embracing slow travel—spending a full week in a single neighborhood instead of rushing between capitals.

The shift changes how a place feels from the very first morning. When you buy coffee from the same corner bakery three days in a row, brief exchanges turn into genuine conversations. You begin noticing subtle rhythms: when shopkeepers lower their shutters for lunch, which park benches catch the late afternoon sun, and where locals actually go for dinner after work.

Slow travel is not only kinder to your budget and energy levels; it also transforms language practice. Rather than repeating transactional tourist phrases at crowded ticket booths, you get repeated, relaxed opportunities to listen, improvise, and build real confidence in everyday situations.`,
    keyVocabulary: [
      {
        word: 'getaway',
        partOfSpeech: 'noun',
        pronunciation: '/ˈɡet.ə.weɪ/',
        turkishMeaning: 'kısa tatil, kaçamak',
        exampleSentence: 'We planned a quiet weekend getaway near the coast.',
      },
      {
        word: 'embracing',
        partOfSpeech: 'verb',
        pronunciation: '/ɪmˈbreɪ.sɪŋ/',
        turkishMeaning: 'benimsemek, kucaklamak',
        exampleSentence: 'More companies are embracing flexible hybrid schedules.',
      },
      {
        word: 'subtle',
        partOfSpeech: 'adjective',
        pronunciation: '/ˈsʌt.əl/',
        turkishMeaning: 'ince, ilk bakışta fark edilmeyen',
        exampleSentence: 'There is a subtle difference between "historic" and "historical".',
      },
      {
        word: 'transactional',
        partOfSpeech: 'adjective',
        pronunciation: '/trænˈzæk.ʃən.əl/',
        turkishMeaning: 'sadece iş/alışveriş odaklı, yüzeysel',
        exampleSentence: 'Good networking feels curious rather than purely transactional.',
      },
      {
        word: 'improvise',
        partOfSpeech: 'verb',
        pronunciation: '/ˈɪm.prə.vaɪz/',
        turkishMeaning: 'doğaçlama yapmak',
        exampleSentence: 'Even if you forget a word, learn to improvise with simpler terms.',
      },
    ],
    reflectionQuestion:
      'If you could spend two slow weeks living like a local in any city, where would you choose and why?',
  },
];

const DEMO_DICTIONARY: Record<
  string,
  Omit<WordLookupResult, 'word' | 'addedToSRS' | 'srsCardId'>
> = {
  exclusively: {
    lemma: 'exclusively',
    partOfSpeech: 'adverb',
    pronunciation: '/ɪkˈskluː.sɪv.li/',
    turkishMeaning: 'yalnızca, münhasıran',
    englishDefinition: 'Only; to the exclusion of everything else.',
    exampleSentence: 'This scholarship is exclusively available to engineering graduates.',
    exampleTranslationTr: 'Bu burs yalnızca mühendislik mezunlarına açıktır.',
  },
  pragmatism: {
    lemma: 'pragmatism',
    partOfSpeech: 'noun',
    pronunciation: '/ˈpræɡ.mə.tɪ.zəm/',
    turkishMeaning: 'gerçekçi ve sonuç odaklı yaklaşım',
    englishDefinition: 'Dealing with things sensibly and realistically based on practical considerations.',
    exampleSentence: 'Choosing proven technology over trends showed strong pragmatism.',
    exampleTranslationTr: 'Trendler yerine kanıtlanmış teknolojiyi seçmek güçlü bir gerçekçilik gösterdi.',
  },
  latency: {
    lemma: 'latency',
    partOfSpeech: 'noun',
    pronunciation: '/ˈleɪ.tən.si/',
    turkishMeaning: 'gecikme süresi',
    englishDefinition: 'The delay before a transfer of data or response begins.',
    exampleSentence: 'Reducing network latency immediately improved video call quality.',
    exampleTranslationTr: 'Ağ gecikmesini azaltmak görüntülü görüşme kalitesini anında iyileştirdi.',
  },
  reliability: {
    lemma: 'reliability',
    partOfSpeech: 'noun',
    pronunciation: '/rɪˌlaɪ.əˈbɪl.ə.ti/',
    turkishMeaning: 'güvenilirlik, tutarlılık',
    englishDefinition: 'The quality of being trustworthy or performing consistently well.',
    exampleSentence: 'Customers value reliability even more than flashy new features.',
    exampleTranslationTr: 'Müşteriler güvenilirliğe gösterişli yeni özelliklerden daha çok değer verir.',
  },
  consistent: {
    lemma: 'consistent',
    partOfSpeech: 'adjective',
    pronunciation: '/kənˈsɪs.tənt/',
    turkishMeaning: 'tutarlı, istikrarlı',
    englishDefinition: 'Acting or done in the same reliable way over time.',
    exampleSentence: 'Consistent daily output is the fastest path to English fluency.',
    exampleTranslationTr: 'İstikrarlı günlük üretim İngilizce akıcılığının en hızlı yoludur.',
  },
  asynchronous: {
    lemma: 'asynchronous',
    partOfSpeech: 'adjective',
    pronunciation: '/eɪˈsɪŋ.krə.nəs/',
    turkishMeaning: 'eşzamansız',
    englishDefinition: 'Not occurring at the same time; allowing responses on different schedules.',
    exampleSentence: 'Asynchronous reviews let remote engineers work without constant interruptions.',
    exampleTranslationTr: 'Eşzamansız incelemeler uzaktan çalışan mühendislerin kesintisiz çalışmasını sağlar.',
  },
  distill: {
    lemma: 'distill',
    partOfSpeech: 'verb',
    pronunciation: '/dɪˈstɪl/',
    turkishMeaning: 'özetlemek, özünü çıkarmak',
    englishDefinition: 'Extract the essential meaning or most important aspects of something.',
    exampleSentence: 'Try to distill your answer into two clear takeaways.',
    exampleTranslationTr: 'Cevabını iki net ana fikre indirgemeye çalış.',
  },
  vague: {
    lemma: 'vague',
    partOfSpeech: 'adjective',
    pronunciation: '/veɪɡ/',
    turkishMeaning: 'belirsiz, muğlak',
    englishDefinition: 'Of uncertain, indefinite, or unclear character or meaning.',
    exampleSentence: 'His timeline was too vague to commit to a launch date.',
    exampleTranslationTr: 'Zaman çizelgesi bir çıkış tarihine söz vermek için fazla belirsizdi.',
  },
  retention: {
    lemma: 'retention',
    partOfSpeech: 'noun',
    pronunciation: '/rɪˈten.ʃən/',
    turkishMeaning: 'akılda tutma, kalıcılık',
    englishDefinition: 'The continued possession, use, or memory of something learned.',
    exampleSentence: 'Spaced repetition dramatically increases vocabulary retention.',
    exampleTranslationTr: 'Aralıklı tekrar kelime kalıcılığını dramatik biçimde artırır.',
  },
  outperforms: {
    lemma: 'outperform',
    partOfSpeech: 'verb',
    pronunciation: '/ˌaʊt.pəˈfɔːm/',
    turkishMeaning: 'daha iyi performans göstermek, geride bırakmak',
    englishDefinition: 'Perform better than someone or something else.',
    exampleSentence: 'Active speaking practice outperforms passive video watching.',
    exampleTranslationTr: 'Aktif konuşma pratiği pasif video izlemekten çok daha iyi sonuç verir.',
  },
  subtle: {
    lemma: 'subtle',
    partOfSpeech: 'adjective',
    pronunciation: '/ˈsʌt.əl/',
    turkishMeaning: 'ince, nüanslı',
    englishDefinition: 'So delicate or precise as to be difficult to notice immediately.',
    exampleSentence: 'Native speakers rely on subtle tone shifts to sound polite.',
    exampleTranslationTr: 'Ana dili İngilizce olanlar kibar görünmek için ince ton değişimlerine dayanır.',
  },
};

const GOAL_TRANSLATION_DRILLS: Record<
  LearningGoal,
  Array<Pick<WritingPromptItem, 'promptText' | 'instructionTr' | 'hintTr' | 'targetGrammarFocus'>>
> = {
  business_interview: [
    {
      promptText: 'Geçen yıl bu projede yaşadığımız gecikmeyi erken fark ettiğimiz için teslim tarihini yakalayabildik.',
      instructionTr: 'Doğal ve profesyonel bir iş İngilizcesine çevir.',
      hintTr: '"spot early" veya "catch early" + "meet the deadline" kalıbını dene.',
      targetGrammarFocus: 'word_choice',
    },
    {
      promptText: 'Bence bu karar büyük ölçüde müşterilerden bu hafta alacağımız geri bildirimlere bağlı.',
      instructionTr: 'Edat kullanımına (depend on) dikkat ederek çevir.',
      hintTr: '"depend of" değil "depend on" kullanılır; "feedback" sayılamaz (s takısı almaz).',
      targetGrammarFocus: 'preposition',
    },
    {
      promptText: 'Üç yıldır farklı ekiplerle birlikte çalışıyorum ve teknik konuları sade dille anlatmakta iyiyim.',
      instructionTr: 'Süreklilik zamanına (Present Perfect Continuous) dikkat ederek çevir.',
      hintTr: '"I have been working..." + "good at explaining..." yapısını kullan.',
      targetGrammarFocus: 'tense',
    },
  ],
  technical_academic: [
    {
      promptText: 'Yeni algoritma işlem süresini yarıya indirdi, ancak bellek tüketimini biraz artırdı.',
      instructionTr: 'Net ve teknik bir İngilizce cümleye çevir.',
      hintTr: '"cut processing time in half" + "whereas / although" bağlacını dene.',
      targetGrammarFocus: 'sentence_structure',
    },
    {
      promptText: 'Veri setindeki tutarsızlıkları gidermeden modeli canlı ortama almamalıyız.',
      instructionTr: 'Akademik/mühendislik üslubuyla çevir.',
      hintTr: '"deploy to production" + "without resolving inconsistencies" kalıbını dene.',
      targetGrammarFocus: 'word_choice',
    },
    {
      promptText: 'Son iki aydır sistemin kararlılığını ölçmek için düzenli testler yapıyoruz.',
      instructionTr: 'Present Perfect Continuous kullanarak çevir.',
      hintTr: '"We have been running regular tests over the past two months..."',
      targetGrammarFocus: 'tense',
    },
  ],
  daily_conversation: [
    {
      promptText: 'Hafta sonu arkadaşlarımla buluşmayı planlıyordum ama işler uzayınca ertelemek zorunda kaldım.',
      instructionTr: 'Günlük doğal konuşma İngilizcesine çevir.',
      hintTr: '"on the weekend / at the weekend", "put off / postpone", "had to".',
      targetGrammarFocus: 'preposition',
    },
    {
      promptText: 'Son zamanlarda her sabah yürüyüş yapmaya başladım ve enerjim gözle görülür şekilde arttı.',
      instructionTr: 'Doğal bağlaç ve zaman uyumuyla çevir.',
      hintTr: '"Lately, I have started..." + "noticeably increased / boosted".',
      targetGrammarFocus: 'tense',
    },
    {
      promptText: 'Bu konuda seninle tamamen aynı fikirdeyim, ama başka bir açıdan da bakmak lazım.',
      instructionTr: '"I am agree" tuzağına düşmeden doğal çevir.',
      hintTr: '"I completely agree with you on this" ("agree" fiildir, "am" almaz).',
      targetGrammarFocus: 'phrasing_naturalness',
    },
  ],
  travel_abroad: [
    {
      promptText: 'Mümkünse üst katta ve sessiz bir oda rica edebilir miyim? Uzun bir uçuştan yeni geldim.',
      instructionTr: 'Kibar ve doğal bir otel diyaloğu cümlesine çevir.',
      hintTr: '"Would it be possible to get..." + "I have just arrived from..."',
      targetGrammarFocus: 'phrasing_naturalness',
    },
    {
      promptText: 'Havalimanından şehir merkezine trenle gitmek yaklaşık ne kadar sürüyor?',
      instructionTr: '"How long does it take..." kalıbıyla çevir.',
      hintTr: '"How long does it take to get from the airport to the city center by train?"',
      targetGrammarFocus: 'sentence_structure',
    },
    {
      promptText: 'Fıstığa alerjim var, bu yemekte herhangi bir kuruyemiş olup olmadığını kontrol edebilir misiniz?',
      instructionTr: 'Restoranda net ve kibar bir şekilde sor.',
      hintTr: '"I am allergic to peanuts; could you check if this dish contains any nuts?"',
      targetGrammarFocus: 'preposition',
    },
  ],
};

interface HeuristicRule {
  pattern: RegExp;
  originalMatch: (m: RegExpMatchArray) => string;
  corrected: string;
  applyReplacement?: (text: string) => string;
  category: ErrorCategory;
  explanationTr: string;
  ruleTipTr: string;
}

const COMMON_TR_LEARNER_RULES: HeuristicRule[] = [
  {
    pattern: /\b(i am|i'm|we are|he is|she is)\s+agree\b/i,
    originalMatch: (m) => m[0],
    corrected: 'I agree',
    category: 'phrasing_naturalness',
    explanationTr:
      '"Agree" İngilizcede sıfat değil fiildir; bu yüzden "am/is/are" yardımcı fiiliyle kullanılmaz.',
    ruleTipTr: 'Doğru kullanım: "I agree with you" / "I completely agree".',
  },
  {
    pattern: /\bdepend(s|ed|ing)?\s+of\b/i,
    originalMatch: (m) => m[0],
    corrected: 'depends on',
    category: 'preposition',
    explanationTr: '"Depend" fiili daima "on" edatı ile kullanılır, "of" almaz.',
    ruleTipTr: 'Kalıp: depend on something / someone.',
  },
  {
    pattern: /\bin\s+the\s+weekend\b/i,
    originalMatch: (m) => m[0],
    corrected: 'on the weekend',
    category: 'preposition',
    explanationTr: '"Weekend" ile "in" kullanılmaz; ABD İngilizcesinde "on", İngiltere İngilizcesinde "at" kullanılır.',
    ruleTipTr: 'Kalıp: on the weekend / at the weekend.',
  },
  {
    pattern: /\b(informations|feedbacks|advices|equipments)\b/i,
    originalMatch: (m) => m[0],
    corrected: 'feedback / information (tekil)',
    applyReplacement: (text) =>
      text.replace(/\b(information|feedback|advice|equipment)s\b/gi, '$1'),
    category: 'word_choice',
    explanationTr:
      'İngilizcede information, feedback, advice ve equipment sayılamayan (uncountable) isimlerdir ve "-s" çoğul eki almaz.',
    ruleTipTr: 'Çoğul anlam için: "pieces of feedback" veya yalın "feedback".',
  },
  {
    pattern: /\bdiscuss\s+about\b/i,
    originalMatch: (m) => m[0],
    corrected: 'discuss',
    category: 'preposition',
    explanationTr: '"Discuss" zaten "hakkında konuşmak" anlamını içerdiği için ardından "about" gelmez.',
    ruleTipTr: 'Doğru: "discuss the plan" (talk about the plan).',
  },
  {
    pattern: /\bgood\s+in\s+[a-z]+ing\b/i,
    originalMatch: (m) => m[0],
    corrected: 'good at + -ing',
    category: 'preposition',
    explanationTr: 'Bir beceride iyi olduğunu söylerken "good in" değil "good at" kullanılır.',
    ruleTipTr: 'Kalıp: good at explaining / good at solving problems.',
  },
  {
    pattern: /\bmake\s+(a\s+)?research\b/i,
    originalMatch: (m) => m[0],
    corrected: 'do research / conduct research',
    category: 'word_choice',
    explanationTr: '"Research" kelimesi "make" ile değil "do" veya "conduct" fiiliyle eşleşir (collocation).',
    ruleTipTr: 'Kalıp: do research / conduct research.',
  },
];

const UPGRADE_CATALOG: Array<{
  pattern: RegExp;
  basicWord: string;
  upgradedWord: string;
  meaningTr: string;
  exampleInContext: string;
}> = [
  {
    pattern: /\bvery\s+good\b/i,
    basicWord: 'very good',
    upgradedWord: 'compelling / outstanding',
    meaningTr: 'etkileyici, öne çıkan',
    exampleInContext: 'She delivered a compelling presentation to the stakeholders.',
  },
  {
    pattern: /\bvery\s+important\b|\bimportant\b/i,
    basicWord: 'important',
    upgradedWord: 'pivotal / crucial',
    meaningTr: 'kritik, belirleyici',
    exampleInContext: 'Clear communication played a pivotal role in hitting our launch target.',
  },
  {
    pattern: /\bvery\s+big\b|\bbig\b/i,
    basicWord: 'big',
    upgradedWord: 'substantial',
    meaningTr: 'kayda değer, büyük ölçüde',
    exampleInContext: 'The refactor led to a substantial reduction in response time.',
  },
  {
    pattern: /\bi\s+think\b/i,
    basicWord: 'I think',
    upgradedWord: 'From my perspective / I would argue',
    meaningTr: 'benim bakış açıma göre / kanımca',
    exampleInContext: 'From my perspective, prioritizing stability first makes the most sense.',
  },
  {
    pattern: /\bproblem\b/i,
    basicWord: 'problem',
    upgradedWord: 'bottleneck / challenge',
    meaningTr: 'darboğaz, aşılması gereken zorluk',
    exampleInContext: 'We identified the main bottleneck before the customer demo.',
  },
  {
    pattern: /\bchange\b/i,
    basicWord: 'change',
    upgradedWord: 'shift / transition',
    meaningTr: 'dönüşüm, yön değişimi',
    exampleInContext: 'The shift toward remote collaboration reshaped how we document decisions.',
  },
];

const ROLEPLAY_TURNS: Record<string, string[]> = {
  'rp-job-interview': [
    "That sounds like a solid initiative. What was the trickiest technical or people-related obstacle you ran into during that project, and how did you handle it?",
    "I appreciate how clearly you broke that down. Looking back now, is there anything you would design or communicate differently if you started from scratch?",
    "Great perspective—that kind of ownership really matters on our team. Before we wrap up, what questions do you have for me about the role or our engineering culture?",
  ],
  'rp-tech-standup': [
    "Thanks for flagging that early. Given the current risk, what is our realistic best-case vs. safe fallback date for shipping?",
    "Got it. If we pull one backend engineer to help unblock the integration today, would that keep Friday's demo intact?",
    "Sounds like a solid mitigation plan. Let's post a short summary in the channel after this call so product knows what to expect—anything else you need from me?",
  ],
  'rp-hotel-checkin': [
    "Thank you! I see your booking under a standard double room for three nights. Just to confirm, did you request breakfast included or a quieter room away from the street?",
    "Let me check our availability on the upper floors... Good news, I can move you to room 508 facing the courtyard at no extra charge. Would you also like a late checkout noted for Sunday?",
    "All set! Here is your keycard—the elevators are just to your right. Would you like any local recommendations for dinner tonight?",
  ],
  'rp-restaurant-ordering': [
    "Great choice! Our chef can definitely adjust the sauce on the side. Are there any allergies or dietary preferences I should let the kitchen know about?",
    "Noted—I'll make sure the kitchen prepares it completely nut-free. Would you like to pair that with sparkling water or one of our house lemonades?",
    "Wonderful, I'll get that started right away. By the way, save a little room for our warm pistachio tart—or would you prefer espresso after the meal?",
  ],
  'rp-free-coffee-chat': [
    "Oh, that's really interesting! What drew you into that lately—was it something you read, or a project you've been tinkering with?",
    "Totally makes sense. I feel like balancing deep focus with staying curious is harder than ever these days. How do you usually recharge after a heavy week?",
    "Love that approach. We should definitely catch up again next week and see how your plans pan out—what's the one thing you're most excited about this month?",
  ],
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export class DemoAIProvider implements AIService {
  readonly providerName = 'Çevrimdışı Demo Koç';

  async generateMicroReading(
    input: GenerateReadingInput
  ): Promise<Omit<MicroReadingTask, 'id' | 'lookedUpWords' | 'status' | 'durationSeconds'>> {
    await sleep(320);

    const preferredInterests = new Set(input.profile.interests);
    const avoided = new Set(input.recentTitles ?? []);

    const pool = DEMO_ARTICLES.filter((a) => !avoided.has(a.title));
    const effectivePool = pool.length > 0 ? pool : DEMO_ARTICLES;

    const matching = effectivePool.filter((a) => preferredInterests.has(a.topicTag));
    const candidates = matching.length > 0 ? matching : effectivePool;
    const picked =
      candidates[Math.floor(Math.random() * candidates.length)] ?? DEMO_ARTICLES[0]!;

    const wordCount = picked.content.split(/\s+/).filter(Boolean).length;

    return {
      title: picked.title,
      topic: picked.topicLabel,
      cefrLevel: input.profile.targetLevel,
      content: picked.content,
      wordCount,
      estimatedMinutes: Math.max(5, Math.round(wordCount / 32)),
      keyVocabulary: picked.keyVocabulary,
      reflectionQuestion: picked.reflectionQuestion,
    };
  }

  async lookupWordInContext(
    input: LookupWordInput
  ): Promise<Omit<WordLookupResult, 'addedToSRS' | 'srsCardId'>> {
    await sleep(180);
    const clean = input.word.toLowerCase().replace(/[^a-z-]/g, '');

    // 1. Check built-in dictionary
    const dictHit = DEMO_DICTIONARY[clean];
    if (dictHit) {
      return {
        word: input.word,
        ...dictHit,
        contextNoteTr:
          'Demo Koç sözlüğünden gösteriliyor. Tüm kelimeler için bağlamsal AI analizi adına Ayarlar’dan Gemini/OpenAI anahtarı ekleyebilirsin.',
      };
    }

    // 2. Check demo article keyVocabulary
    for (const article of DEMO_ARTICLES) {
      const vocabHit = article.keyVocabulary.find((v) =>
        v.word.toLowerCase().includes(clean) || clean.includes(v.word.toLowerCase())
      );
      if (vocabHit) {
        return {
          word: input.word,
          lemma: vocabHit.word,
          partOfSpeech: vocabHit.partOfSpeech,
          pronunciation: vocabHit.pronunciation,
          turkishMeaning: vocabHit.turkishMeaning,
          englishDefinition: `Contextual ${vocabHit.partOfSpeech} highlighted in this passage.`,
          exampleSentence: vocabHit.exampleSentence,
          exampleTranslationTr: `"${vocabHit.word}" kelimesinin bağlam içi örnek kullanımı.`,
        };
      }
    }

    // 3. Honest fallback when offline word isn't in static lexicon
    return {
      word: input.word,
      lemma: clean || input.word,
      partOfSpeech: 'word',
      turkishMeaning: `"${input.word}" (Canlı bağlamsal Türkçe çeviri için Ayarlar'dan Gemini/OpenAI API anahtarı ekle)`,
      englishDefinition: `Appears in: "${input.surroundingSentence}"`,
      exampleSentence: input.surroundingSentence,
      exampleTranslationTr: 'Metin içi bağlam cümlesi.',
      contextNoteTr:
        'Demo modunda öne çıkan kelimeler hazırdır; her kelime için anlık AI sözlük adına API anahtarı bağlayabilirsin.',
    };
  }

  async generateWritingPrompts(
    input: GenerateWritingTaskInput
  ): Promise<
    Array<Pick<WritingPromptItem, 'promptText' | 'instructionTr' | 'hintTr' | 'targetGrammarFocus'>>
  > {
    await sleep(260);
    if (input.mode === 'translation') {
      return GOAL_TRANSLATION_DRILLS[input.profile.primaryGoal] ?? GOAL_TRANSLATION_DRILLS.business_interview;
    }

    const openQuestions: Record<LearningGoal, string> = {
      business_interview:
        'Describe a challenging deadline or unexpected problem you faced recently. How did you prioritize your actions, and what was the outcome?',
      technical_academic:
        'Which emerging technology or engineering practice do you think is currently overrated or underrated? Explain your reasoning with a concrete example.',
      daily_conversation:
        'What daily habit has noticeably improved your focus or mood over the past year? Why do you think it works so well for you?',
      travel_abroad:
        'Compare visiting a major city for two rushed days versus staying for a full week. Which experience appeals to you more and why?',
    };

    return [
      {
        promptText: openQuestions[input.profile.primaryGoal],
        instructionTr:
          'En az 3–4 akıcı İngilizce cümle yaz; fikrini bir gerekçe ve somut bir örnekle destekle.',
        hintTr: 'Bağlaç kullan: "First of all,", "For instance,", "As a result,".',
        targetGrammarFocus: 'phrasing_naturalness',
      },
    ];
  }

  async evaluateWriting(input: EvaluateWritingInput): Promise<WritingFeedback> {
    await sleep(420);
    const text = input.userResponse.trim();
    const errors: DetectedError[] = [];
    let polished = text;

    // 1. Apply Turkish-speaker error detector rules
    for (const rule of COMMON_TR_LEARNER_RULES) {
      const match = text.match(rule.pattern);
      if (match) {
        const segment = rule.originalMatch(match);
        errors.push({
          id: generateId('err'),
          originalSegment: segment,
          correctedSegment: rule.corrected,
          category: rule.category,
          explanationTr: rule.explanationTr,
          ruleTipTr: rule.ruleTipTr,
          addedToSRS: false,
        });
        if (rule.applyReplacement) {
          polished = rule.applyReplacement(polished);
        } else if (!rule.corrected.includes('(')) {
          polished = polished.replace(rule.pattern, rule.corrected);
        }
      }
    }

    // 2. Check sentence capitalization / punctuation basics
    if (text.length > 0 && /^[a-z]/.test(text)) {
      errors.push({
        id: generateId('err'),
        originalSegment: text.slice(0, Math.min(18, text.length)),
        correctedSegment: text[0]!.toUpperCase() + text.slice(1, Math.min(18, text.length)),
        category: 'spelling_punctuation',
        explanationTr: 'İngilizce cümleler büyük harfle başlamalıdır.',
        ruleTipTr: 'Cümle başlarında ve tek başına kullanılan "I" zamirinde daima büyük harf kullan.',
        addedToSRS: false,
      });
      polished = polished[0]!.toUpperCase() + polished.slice(1);
    }

    if (/\bi\b/.test(text)) {
      errors.push({
        id: generateId('err'),
        originalSegment: ' i ',
        correctedSegment: ' I ',
        category: 'spelling_punctuation',
        explanationTr: 'Birinci tekil şahıs zamiri "I" cümle içinde her yerde büyük yazılır.',
        ruleTipTr: '"i" değil daima "I".',
        addedToSRS: false,
      });
      polished = polished.replace(/\bi\b/g, 'I');
    }

    // 3. Vocabulary Upgrades
    const upgrades: VocabularyUpgrade[] = [];
    for (const item of UPGRADE_CATALOG) {
      if (item.pattern.test(text)) {
        upgrades.push({
          id: generateId('upg'),
          basicWord: item.basicWord,
          upgradedWord: item.upgradedWord,
          cefrLevel: input.profile.targetLevel,
          meaningTr: item.meaningTr,
          exampleInContext: item.exampleInContext,
          addedToSRS: false,
        });
      }
    }

    // Always provide at least 2 useful i+1 upgrades in Demo Mode
    if (upgrades.length === 0) {
      upgrades.push(
        {
          id: generateId('upg'),
          basicWord: 'because of this',
          upgradedWord: 'consequently / as a result',
          cefrLevel: input.profile.targetLevel,
          meaningTr: 'sonuç olarak, bundan dolayı',
          exampleInContext: 'We caught the issue early; consequently, we met our deadline.',
          addedToSRS: false,
        },
        {
          id: generateId('upg'),
          basicWord: 'really helpful',
          upgradedWord: 'instrumental / highly effective',
          cefrLevel: input.profile.targetLevel,
          meaningTr: 'son derece etkili, belirleyici',
          exampleInContext: 'Regular feedback loops were instrumental in improving our quality.',
          addedToSRS: false,
        }
      );
    }

    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const baseScore = Math.max(
      55,
      Math.min(94, 86 - errors.length * 9 + (wordCount >= 14 ? 4 : -4))
    );

    if (polished && !/[.!?]$/.test(polished)) {
      polished = `${polished}.`;
    }

    return {
      overallScore: baseScore,
      nativePolish: polished || text,
      nativePolishNoteTr:
        errors.length > 0
          ? 'Tespit edilen yapılar doğal İngilizce akışına göre düzeltildi. (Daha derin bağlamsal analiz için Ayarlar’dan Gemini veya OpenAI API anahtarı ekleyebilirsin.)'
          : 'Cümlen anlaşılır ve temiz! Kelime yükseltmelerini kullanarak ifadeni bir üst CEFR seviyesine taşıyabilirsin.',
      errors,
      vocabularyUpgrades: upgrades.slice(0, 3),
      encouragementTr:
        wordCount >= 12
          ? 'Güzel uzunlukta aktif üretim! Kendi cümlelerini kurmaya devam ettikçe akıcılığın hızla oturacak.'
          : 'İyi başlangıç! Bir sonraki denemede sebep veya örnek ekleyerek cümleni biraz daha zenginleştir.',
      evaluatedAt: new Date().toISOString(),
    };
  }

  async generateRoleplayReply(input: RoleplayReplyInput): Promise<string> {
    await sleep(450);
    const userTurns = input.history.filter((m) => m.role === 'user').length;
    const script =
      ROLEPLAY_TURNS[input.scenario.id] ?? ROLEPLAY_TURNS['rp-free-coffee-chat']!;

    const replyIndex = Math.min(Math.max(0, userTurns - 1), script.length - 1);
    return script[replyIndex]!;
  }

  async generateRoleplayReport(input: RoleplayReportInput): Promise<RoleplayReport> {
    await sleep(480);
    const userMessages = input.history.filter((m) => m.role === 'user');
    const combinedText = userMessages.map((m) => m.content).join(' ');
    const avgWords =
      userMessages.length > 0
        ? Math.round(
            combinedText.split(/\s+/).filter(Boolean).length / userMessages.length
          )
        : 0;

    const errors: DetectedError[] = [];
    for (const rule of COMMON_TR_LEARNER_RULES) {
      const match = combinedText.match(rule.pattern);
      if (match) {
        errors.push({
          id: generateId('err'),
          originalSegment: rule.originalMatch(match),
          correctedSegment: rule.corrected,
          category: rule.category,
          explanationTr: rule.explanationTr,
          ruleTipTr: rule.ruleTipTr,
          addedToSRS: false,
        });
      }
    }

    const fluencyScore = Math.min(92, Math.max(62, 65 + avgWords * 1.5));
    const grammarScore = Math.min(92, Math.max(60, 84 - errors.length * 8));
    const vocabularyScore = Math.min(90, Math.max(64, 72 + Math.min(14, userMessages.length * 3)));

    return {
      generatedAt: new Date().toISOString(),
      grammarScore: Math.round(grammarScore),
      vocabularyScore: Math.round(vocabularyScore),
      fluencyScore: Math.round(fluencyScore),
      overallSummaryTr: `Toplam ${userMessages.length} tur boyunca ortalama ${avgWords} kelimelik yanıtlarla senaryoyu akışı bozmadan sürdürdün. Gerçek zamanlı iletişim refleksin gelişiyor.`,
      strengthsTr: [
        'Senaryo bağlamına sadık kalarak kesintisiz yanıt verme',
        avgWords >= 12
          ? 'Tek kelimelik cevaplar yerine tam cümlelerle kendini ifade etme'
          : 'Ana mesajı doğrudan ve anlaşılır şekilde aktarma',
      ],
      errors,
      vocabularyUpgrades: [
        {
          id: generateId('upg'),
          basicWord: 'I want to ask',
          upgradedWord: 'Could I clarify / Would it be possible to',
          cefrLevel: input.profile.targetLevel,
          meaningTr: 'netleştirebilir miyim / mümkün müdür',
          exampleInContext: 'Could I clarify the expected timeline for the next phase?',
          addedToSRS: false,
        },
        {
          id: generateId('upg'),
          basicWord: 'because',
          upgradedWord: 'given that / considering that',
          cefrLevel: input.profile.targetLevel,
          meaningTr: 'göz önüne alındığında, ... nedeniyle',
          exampleInContext: 'Given that our deadline is Friday, we should prioritize core features.',
          addedToSRS: false,
        },
      ],
      nextPracticeTipTr:
        avgWords < 12
          ? 'Bir sonraki oturumda her yanıtına kısa bir gerekçe veya somut örnek ("For example...") eklemeyi hedefle.'
          : 'Bağlaç çeşitliliğini artır (however, meanwhile, on the other hand) ve yukarıdaki ifade yükseltmelerini SRS kartına ekle.',
    };
  }
}
