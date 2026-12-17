import {
  BarChart3,
  BookOpenCheck,
  Flame,
  Layers,
  Mic,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { AppRoute } from '@/types';
import { ThemeToggle } from './ThemeToggle';

interface SidebarProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

interface NavItem {
  id: AppRoute;
  label: string;
  icon: typeof BookOpenCheck;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'daily', label: 'Günlük Akış', icon: BookOpenCheck },
  { id: 'roleplay', label: 'Roleplay Studio', icon: Mic },
  { id: 'srs', label: 'Hata & Kelime Bankası', icon: Layers },
  { id: 'dashboard', label: 'İlerleme Paneli', icon: BarChart3 },
  { id: 'settings', label: 'Ayarlar', icon: Settings },
];

export function Sidebar({ activeRoute, onNavigate }: SidebarProps) {
  const { profile, settings, dueCards, dashboardSummary } = useApp();

  const aiBadge =
    settings.aiConfig.provider === 'gemini' && settings.aiConfig.apiKey
      ? { label: 'Gemini API', dot: 'bg-emerald-400' }
      : settings.aiConfig.provider === 'openai' && settings.aiConfig.apiKey
        ? { label: 'OpenAI API', dot: 'bg-emerald-400' }
        : { label: 'Demo Koç', dot: 'bg-amber-400' };

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-zinc-200/80 bg-white dark:border-zinc-800/80 dark:bg-surface-darkElevated">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-white shadow-sm">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <div className="text-base font-semibold tracking-tight text-zinc-900 dark:text-white">
            FluentForge
          </div>
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Active English Studio
          </div>
        </div>
      </div>

      {/* Learner Profile Card */}
      {profile && (
        <div className="mx-3 mb-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-3.5 dark:border-zinc-800/80 dark:bg-surface-darkCard">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {profile.displayName || 'Öğrenci'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Flame className="h-3.5 w-3.5" />
              {dashboardSummary.currentStreakDays}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500/10 px-2 py-0.5 font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              {profile.currentLevel} → {profile.targetLevel} (i+1)
            </span>
            <span>{profile.dailyGoalMinutes} dk/gün</span>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Ana menü">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          const showDueBadge = item.id === 'srs' && dueCards.length > 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-brand-500/10 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 transition ${
                    isActive
                      ? 'text-brand-600 dark:text-brand-400'
                      : 'text-zinc-400 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-200'
                  }`}
                />
                <span>{item.label}</span>
              </span>

              {showDueBadge && (
                <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {dueCards.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer: AI Provider status + Theme Toggle */}
      <div className="border-t border-zinc-200/80 p-3 dark:border-zinc-800/80">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/70"
            title="Yapay zekâ ayarlarını aç"
          >
            <span className={`h-2 w-2 rounded-full ${aiBadge.dot}`} />
            <span>{aiBadge.label}</span>
          </button>
          <ThemeToggle compact />
        </div>
      </div>
    </aside>
  );
}
