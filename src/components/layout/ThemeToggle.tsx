import { Moon, Sun } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { resolvedTheme } = useTheme();
  const { updateSettings } = useApp();

  const isDark = resolvedTheme === 'dark';

  const handleToggle = () => {
    void updateSettings({ theme: isDark ? 'light' : 'dark' });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
      title={isDark ? 'Açık tema' : 'Koyu tema'}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-surface-darkCard dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80"
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400" />
      ) : (
        <Moon className="h-4 w-4 text-indigo-500" />
      )}
      {!compact && <span>{isDark ? 'Açık Mod' : 'Koyu Mod'}</span>}
    </button>
  );
}
