import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { DEFAULT_AI_MODELS } from '@/data/presets';
import {
  AI_USAGE_EVENT,
  clearAIAlertStatus,
  readAIUsageState,
  type AIUsageState,
} from '@/services/ai';
import type { AppRoute } from '@/types';

interface AIStatusBannerProps {
  onNavigate: (route: AppRoute) => void;
}

export function AIStatusBanner({ onNavigate }: AIStatusBannerProps) {
  const { settings, updateSettings } = useApp();
  const [usage, setUsage] = useState<AIUsageState>(() => readAIUsageState());
  const [dismissedWarningKey, setDismissedWarningKey] = useState<string | null>(null);

  useEffect(() => {
    const onUpdate = (event: Event) => {
      const custom = event as CustomEvent<AIUsageState>;
      if (custom.detail) {
        setUsage(custom.detail);
      } else {
        setUsage(readAIUsageState());
      }
    };

    window.addEventListener(AI_USAGE_EVENT, onUpdate);
    return () => window.removeEventListener(AI_USAGE_EVENT, onUpdate);
  }, []);

  if (settings.aiConfig.provider === 'demo') {
    return null;
  }

  const limit = settings.dailyAIRequestLimit;
  const isNearCap =
    limit > 0 &&
    usage.lastStatus === 'healthy' &&
    usage.requestsToday >= Math.ceil(limit * 0.8) &&
    usage.requestsToday < limit;

  const isCritical =
    usage.lastStatus === 'quota_exceeded' ||
    usage.lastStatus === 'auth_error' ||
    usage.lastStatus === 'daily_cap_reached';

  if (!isCritical && !isNearCap) {
    return null;
  }

  const currentAlertKey = `${usage.dateKey}:${usage.lastStatus}:${isNearCap ? 'near' : 'crit'}`;
  if (!isCritical && dismissedWarningKey === currentAlertKey) {
    return null;
  }

  const billingUrl =
    settings.aiConfig.provider === 'gemini'
      ? 'https://aistudio.google.com/usage'
      : 'https://platform.openai.com/settings/organization/billing/overview';

  const handleSwitchToDemo = async () => {
    clearAIAlertStatus();
    await updateSettings({
      aiConfig: {
        provider: 'demo',
        apiKey: settings.aiConfig.apiKey,
        model: DEFAULT_AI_MODELS.demo,
      },
    });
  };

  if (isNearCap) {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            <strong>Günlük AI Koruma Uyarısı:</strong> Bugünkü güvenli istek limitinin %80&apos;ine ulaştın (
            <strong>
              {usage.requestsToday}/{limit}
            </strong>
            ). Limite ulaşınca olası fatura riskini önlemek için istekler otomatik durdurulur.
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDismissedWarningKey(currentAlertKey)}
          aria-label="Uyarıyı kapat"
          className="rounded-lg p-1 hover:bg-amber-500/20"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const title =
    usage.lastStatus === 'quota_exceeded'
      ? `${settings.aiConfig.provider === 'gemini' ? 'Gemini' : 'OpenAI'} API Kotan / Bakiyen Doldu!`
      : usage.lastStatus === 'daily_cap_reached'
        ? `Günlük Harcama Koruma Limiti Doldu (${usage.requestsToday}/${limit})`
        : 'API Anahtarı Doğrulanamadı';

  return (
    <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
          <div className="space-y-1">
            <div className="text-sm font-semibold text-rose-700 dark:text-rose-300">
              {title}
            </div>
            <p className="leading-relaxed">
              {usage.lastErrorMessageTr}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <a
                href={billingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500"
              >
                Kota &amp; Faturalandırmayı Aç <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => void handleSwitchToDemo()}
                className="rounded-xl border border-rose-500/30 bg-white/70 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-white dark:bg-surface-darkElevated dark:text-rose-200"
              >
                Ücretsiz Demo Koç&apos;a Geç
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 px-3 py-1.5 text-xs font-medium hover:bg-rose-500/15"
              >
                <Settings className="h-3.5 w-3.5" /> Ayarlar
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => clearAIAlertStatus()}
          aria-label="Bildirimi temizle"
          className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/20"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
