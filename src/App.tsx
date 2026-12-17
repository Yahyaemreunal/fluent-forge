import { useState } from 'react';
import { DailyHubView } from '@/components/daily/DailyHubView';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { AppShell } from '@/components/layout/AppShell';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { RoleplayStudioView } from '@/components/roleplay/RoleplayStudioView';
import { SettingsView } from '@/components/settings/SettingsView';
import { SRSDeckView } from '@/components/srs/SRSDeckView';
import { AppProvider, useApp } from '@/context/AppContext';
import { ThemeProvider } from '@/context/ThemeContext';
import type { AppRoute } from '@/types';

function AppContent() {
  const { isLoading, profile } = useApp();
  const [activeRoute, setActiveRoute] = useState<AppRoute>('daily');

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-light dark:bg-surface-dark">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            FluentForge yükleniyor...
          </span>
        </div>
      </div>
    );
  }

  if (!profile || !profile.onboardingCompleted) {
    return <OnboardingWizard />;
  }

  return (
    <AppShell activeRoute={activeRoute} onNavigate={setActiveRoute}>
      {activeRoute === 'daily' && <DailyHubView onNavigate={setActiveRoute} />}
      {activeRoute === 'roleplay' && <RoleplayStudioView />}
      {activeRoute === 'srs' && <SRSDeckView />}
      {activeRoute === 'dashboard' && <DashboardView onNavigate={setActiveRoute} />}
      {activeRoute === 'settings' && <SettingsView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ThemeProvider>
  );
}
