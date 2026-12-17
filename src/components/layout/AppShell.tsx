import type { ReactNode } from 'react';
import type { AppRoute } from '@/types';
import { AIStatusBanner } from './AIStatusBanner';
import { MobileBottomNav, MobileTopBar } from './MobileNav';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: ReactNode;
}

export function AppShell({ activeRoute, onNavigate, children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-surface-light text-zinc-900 transition-colors dark:bg-surface-dark dark:text-zinc-100">
      <Sidebar activeRoute={activeRoute} onNavigate={onNavigate} />

      <div className="flex min-h-screen flex-col md:pl-64">
        <MobileTopBar />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 md:py-8 md:pb-12">
          <AIStatusBanner onNavigate={onNavigate} />
          {children}
        </main>
        <MobileBottomNav activeRoute={activeRoute} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
