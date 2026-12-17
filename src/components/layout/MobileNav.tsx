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

interface MobileNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const MOBILE_TABS: Array<{
  id: AppRoute;
  label: string;
  icon: typeof BookOpenCheck;
}> = [
  { id: 'daily', label: 'Günlük', icon: BookOpenCheck },
  { id: 'roleplay', label: 'Roleplay', icon: Mic },
  { id: 'srs', label: 'SRS', icon: Layers },
  { id: 'dashboard', label: 'Analiz', icon: BarChart3 },
  { id: 'settings', label: 'Ayarlar', icon: Settings },
];

export function MobileTopBar() {
  const { profile, dashboardSummary } = useApp();

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200/80 bg-white/85 px-4 py-3 backdrop-blur-md dark:border-zinc-800/80 dark:bg-surface-dark/85 md:hidden">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-white">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-semibold leading-tight text-zinc-900 dark:text-white">
            FluentForge
          </div>
          {profile && (
            <div className="text-[11px] font-medium text-brand-600 dark:text-brand-400">
              {profile.currentLevel} → {profile.targetLevel} (i+1)
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
          <Flame className="h-3.5 w-3.5" />
          {dashboardSummary.currentStreakDays}
        </span>
        <ThemeToggle compact />
      </div>
    </header>
  );
}

export function MobileBottomNav({ activeRoute, onNavigate }: MobileNavProps) {
  const { dueCards } = useApp();

  return (
    <nav
      aria-label="Mobil menü"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200/80 bg-white/90 px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-md dark:border-zinc-800/80 dark:bg-surface-darkElevated/95 md:hidden"
    >
      <div className="grid grid-cols-5 gap-1">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeRoute === tab.id;
          const showDueDot = tab.id === 'srs' && dueCards.length > 0;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                isActive
                  ? 'text-brand-600 dark:text-brand-400'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {showDueDot && (
                  <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                    {dueCards.length > 9 ? '9+' : dueCards.length}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
