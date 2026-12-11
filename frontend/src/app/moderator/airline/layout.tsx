import type { ReactNode } from 'react';
import { requireRole } from '@/lib/server-api';
import { ModeratorTabs } from '@/components/airline-moderator/ModeratorTabs';

// Airline moderator dashboard: only airline moderators (others are redirected)
export default async function AirlineModeratorLayout({ children }: { children: ReactNode }) {
  await requireRole('airline_moderator');
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted">Airline moderator</p>
        <h1 className="font-serif text-3xl text-ink">Moderator portal</h1>
      </div>
      <ModeratorTabs />
      {children}
    </div>
  );
}