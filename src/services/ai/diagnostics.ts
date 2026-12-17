import type { AIConfig, AIProviderType } from '@/types';

/** Removes accidental whitespace, line breaks, zero-width chars, and quotes from pasted mobile keys. */
export function sanitizeApiKey(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\s"'`]+/g, '')
    .trim();
}

/** Detects likely provider from key prefix to prevent pasting a Gemini key into OpenAI or vice versa. */
export function detectKeyProvider(key: string): AIProviderType | null {
  const clean = sanitizeApiKey(key);
  if (/^AIza[0-9A-Za-z_-]{20,}$/.test(clean)) return 'gemini';
  if (/^sk-[0-9A-Za-z_-]{20,}$/.test(clean)) return 'openai';
  return null;
}

export interface ConnectionTestResult {
  ok: boolean;
  messageTr: string;
  rawError?: string;
  resolvedModel?: string;
  availableModels?: string[];
  suggestedProvider?: AIProviderType;
}

const PREFERRED_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-2.5-pro',
  'gemini-pro-latest',
  'gemini-1.5-flash',
  'gemini-1.5-flash-latest',
];

/** Excludes audio-only TTS, image generation, embedding, live, and specialized non-text models. */
const EXCLUDED_MODEL_PATTERNS = [
  'tts',
  'audio',
  'image',
  'imagen',
  'veo',
  'embedding',
  'aqa',
  'live',
  'robotics',
  'computer-use',
  'deep-research',
  'vision-only',
];

export function isTextGeminiModel(modelName: string): boolean {
  const lower = modelName.toLowerCase();
  if (!lower.startsWith('gemini-')) return false;
  return !EXCLUDED_MODEL_PATTERNS.some((token) => lower.includes(token));
}

function translateApiErrorTr(
  provider: 'gemini' | 'openai',
  status: number,
  rawMessage: string
): string {
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    lower.includes('invalid_api_key') ||
    lower.includes('incorrect api key') ||
    status === 401
  ) {
    return provider === 'gemini'
      ? 'Gemini API anahtarı geçersiz görünüyor. Google AI Studio (aistudio.google.com/app/apikey) üzerinden yeni bir "AIza..." anahtarı kopyaladığından emin ol.'
      : 'OpenAI API anahtarı geçersiz görünüyor. platform.openai.com üzerinden aktif bir "sk-..." anahtarı kopyaladığından emin ol.';
  }

  if (
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted') ||
    lower.includes('insufficient_quota') ||
    status === 429
  ) {
    return provider === 'gemini'
      ? 'API anahtarın geçerli, ancak Google Gemini ücretsiz/günlük kullanım kotası şu an dolu görünüyor (HTTP 429). Biraz sonra tekrar deneyebilir veya Google AI Studio kota ekranını kontrol edebilirsin.'
      : 'OpenAI hesabında aktif API kredisi/bakiyesi yok (insufficient_quota). OpenAI API, ChatGPT Plus aboneliğinden ayrı faturalandırılır; ücretsiz kullanım için Google Gemini API seçebilirsin.';
  }

  if (
    lower.includes('referer') ||
    lower.includes('referrer') ||
    lower.includes('restricted') ||
    status === 403
  ) {
    return 'API anahtarında erişim/alan adı kısıtlaması (HTTP 403) veya bölge engeli var. Google Cloud / AI Studio anahtar ayarlarından kısıtlamayı kaldırıp tekrar dene.';
  }

  if (lower.includes('not found') || status === 404) {
    return 'Seçili model bu API anahtarında bulunamadı (HTTP 404). Model listesinden başka bir model seçip tekrar dene.';
  }

  return `${provider === 'gemini' ? 'Gemini' : 'OpenAI'} API hatası (HTTP ${status}): ${rawMessage}`;
}

async function parseErrorText(response: Response): Promise<string> {
  try {
    const text = await response.text();
    if (!text) return `HTTP ${response.status}`;
    try {
      const json = JSON.parse(text) as { error?: { message?: string } };
      return json.error?.message || text.slice(0, 220);
    } catch {
      return text.slice(0, 220);
    }
  } catch {
    return `HTTP ${response.status}`;
  }
}

async function pingGeminiModel(
  apiKey: string,
  model: string
): Promise<{ ok: boolean; status: number; errorMessage: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
      generationConfig: { temperature: 0 },
    }),
  });

  if (response.ok) {
    return { ok: true, status: response.status, errorMessage: '' };
  }
  const errorMessage = await parseErrorText(response);
  return { ok: false, status: response.status, errorMessage };
}

/**
 * Live tests the user's Gemini or OpenAI API key directly from the browser.
 * For Gemini, discovers text-capable generateContent models and auto-selects a working model.
 */
export async function testAIConnection(
  config: AIConfig
): Promise<ConnectionTestResult> {
  if (config.provider === 'demo') {
    return {
      ok: true,
      messageTr: 'Çevrimdışı Demo Koç aktif (API anahtarı gerektirmez).',
      resolvedModel: 'local-offline-coach',
    };
  }

  const cleanKey = sanitizeApiKey(config.apiKey);
  if (!cleanKey) {
    return {
      ok: false,
      messageTr: 'Lütfen önce API anahtarını yapıştır.',
    };
  }

  const detected = detectKeyProvider(cleanKey);
  if (detected && detected !== config.provider) {
    return {
      ok: false,
      suggestedProvider: detected,
      messageTr:
        detected === 'gemini'
          ? 'Yapıştırdığın anahtar bir Google Gemini anahtarı ("AIza...") gibi görünüyor, ancak şu an OpenAI seçili. Sağlayıcıyı Google Gemini API yapıp tekrar dene.'
          : 'Yapıştırdığın anahtar bir OpenAI anahtarı ("sk-...") gibi görünüyor, ancak şu an Google Gemini seçili. Sağlayıcıyı OpenAI API yapıp tekrar dene.',
    };
  }

  try {
    if (config.provider === 'gemini') {
      const listRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
          cleanKey
        )}`
      );

      if (!listRes.ok) {
        const rawErr = await parseErrorText(listRes);
        return {
          ok: false,
          rawError: rawErr,
          messageTr: translateApiErrorTr('gemini', listRes.status, rawErr),
        };
      }

      const listData = (await listRes.json()) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
      };

      const generateModels = (listData.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
        .map((m) => (m.name ?? '').replace(/^models\//, ''))
        .filter(isTextGeminiModel);

      // Build ordered text-only candidate list
      const candidates: string[] = [];
      const addCandidate = (m: string) => {
        if (m && isTextGeminiModel(m) && !candidates.includes(m)) {
          candidates.push(m);
        }
      };

      if (config.model && generateModels.includes(config.model)) {
        addCandidate(config.model);
      }
      for (const pref of PREFERRED_GEMINI_MODELS) {
        if (generateModels.includes(pref)) addCandidate(pref);
      }
      for (const m of generateModels) {
        if (m.includes('flash')) addCandidate(m);
      }
      for (const m of generateModels) {
        addCandidate(m);
      }
      if (candidates.length === 0) {
        addCandidate('gemini-2.5-flash');
        addCandidate('gemini-2.0-flash');
      }

      let primaryStatus = 400;
      let primaryError = 'Metin modeli yanıt vermedi.';
      const triedSummary: string[] = [];

      for (const candidate of candidates.slice(0, 8)) {
        const ping = await pingGeminiModel(cleanKey, candidate);
        if (ping.ok) {
          return {
            ok: true,
            resolvedModel: candidate,
            availableModels: generateModels.slice(0, 15),
            messageTr:
              candidate !== config.model
                ? `Bağlantı başarılı! Anahtarında çalışan "${candidate}" modeli otomatik seçildi.`
                : `Bağlantı başarılı! "${candidate}" modeli aktif ve yanıt veriyor.`,
          };
        }

        triedSummary.push(`${candidate} (HTTP ${ping.status})`);
        // Preserve the most informative status (429 quota / 401 / 403 over 404/400)
        if (
          triedSummary.length === 1 ||
          ping.status === 429 ||
          ping.status === 401 ||
          ping.status === 403
        ) {
          primaryStatus = ping.status;
          primaryError = ping.errorMessage;
        }

        if (ping.status === 401 || ping.status === 403) break;
      }

      return {
        ok: false,
        rawError: `${primaryError} | Denenenler: ${triedSummary.join(', ')}`,
        availableModels: generateModels.slice(0, 15),
        messageTr: translateApiErrorTr('gemini', primaryStatus, primaryError),
      };
    }

    // OpenAI live ping
    const chosenModel = config.model || 'gpt-4o-mini';
    const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cleanKey}`,
      },
      body: JSON.stringify({
        model: chosenModel,
        messages: [{ role: 'user', content: 'Reply OK' }],
        max_tokens: 5,
      }),
    });

    if (openaiRes.ok) {
      return {
        ok: true,
        resolvedModel: chosenModel,
        messageTr: `Bağlantı başarılı! OpenAI "${chosenModel}" modeli aktif.`,
      };
    }

    const rawErr = await parseErrorText(openaiRes);
    return {
      ok: false,
      rawError: rawErr,
      messageTr: translateApiErrorTr('openai', openaiRes.status, rawErr),
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      rawError: raw,
      messageTr: `Ağ bağlantısı kurulamadı (${raw}). İnternet bağlantını veya VPN/reklam engelleyici ayarlarını kontrol et.`,
    };
  }
}
