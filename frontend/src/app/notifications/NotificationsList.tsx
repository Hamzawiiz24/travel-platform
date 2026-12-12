'use client';

import { Bell, BellOff, CheckCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { NOTIFICATIONS_CHANGED } from '@/components/layout/NotificationsBell';
import { Button, EmptyState, ErrorMessage } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import type { AppNotification } from '@/lib/types';

// The backend stores API-style links; map them to the real frontend pages
function pageLink(link: string): string {
  return link
    .replace(/^\/flight-bookings\//, '/bookings/flights/')
    .replace(/^\/hotel-bookings\//, '/bookings/hotels/')
    .replace(/^\/posts\//, '/blog/')
    .replace(/^\/hotels\/[^/]+\/reservations$/, '/moderator/hotel/reservations');
}

// Client part of /notifications: mark one / mark all as read without reloading the page
export function NotificationsList({ initialItems }: { initialItems: AppNotification[] }) {
  const [items, setItems] = useState(initialItems);
  const [error, setError] = useState<unknown>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const hasUnread = items.some((n) => !n.read);

  const updateBell = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));

  async function markRead(id: string) {
    setItems((list) => list.map((n) => (n._id === id ? { ...n, read: true } : n)));
    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
      updateBell();
    } catch (err) {
      setError(err);
    }
  }

  async function markAll() {
    setMarkingAll(true);
    setError(null);
    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      setItems((list) => list.map((n) => ({ ...n, read: true })));
      updateBell();
    } catch (err) {
      setError(err);
    } finally {
      setMarkingAll(false);
    }
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={BellOff}
        title="No notifications yet"
        description="You will see updates about your bookings, account and posts here."
      />
    );
  }

  return (
    <div className="space-y-4">
      {hasUnread && (
        <div className="flex justify-end">
          <Button variant="secondary" size="sm" onClick={markAll} loading={markingAll}>
            <CheckCheck className="h-4 w-4" /> Mark all as read
          </Button>
        </div>
      )}
      {error ? <ErrorMessage error={error} title="Could not update notifications" /> : null}

      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {items.map((n) => (
          <li key={n._id} className={cn('flex gap-4 p-4 md:p-5', !n.read && 'bg-coral-soft/40')}>
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                n.read ? 'bg-cream text-muted' : 'bg-coral-soft text-coral',
              )}
            >
              <Bell className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className={cn('text-sm', n.read ? 'text-body' : 'font-semibold text-ink')}>{n.message}</p>
              <p className="mt-1 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
              <div className="mt-2 flex flex-wrap gap-4 text-sm">
                {n.link && (
                  <Link
                    href={pageLink(n.link)}
                    onClick={() => {
                      if (!n.read) void markRead(n._id);
                    }}
                    className="font-semibold text-coral hover:text-coral-dark"
                  >
                    View details
                  </Link>
                )}
                {!n.read && (
                  <button type="button" onClick={() => void markRead(n._id)} className="font-medium text-muted hover:text-ink">
                    Mark as read
                  </button>
                )}
              </div>
            </div>
            {!n.read && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-coral" aria-label="Unread" />}
          </li>
        ))}
      </ul>
    </div>
  );
}
