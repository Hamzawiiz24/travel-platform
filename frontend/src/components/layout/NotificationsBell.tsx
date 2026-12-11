'use client';

import { Bell } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

// Fire this event after marking notifications as read so the bell updates immediately
export const NOTIFICATIONS_CHANGED = 'voyage:notifications-changed';

// GEN-01: bell with the unread count, refreshed every minute, on every page change and on NOTIFICATIONS_CHANGED
export function NotificationsBell() {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () =>
      apiFetch<{ unread: number }>('/notifications/unread-count')
        .then((res) => {
          if (active) setUnread(res.unread);
        })
        .catch(() => {
          // not logged in or backend down: just hide the badge
        });
    load();
    const id = setInterval(load, 60000);
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => {
      active = false;
      clearInterval(id);
      window.removeEventListener(NOTIFICATIONS_CHANGED, load);
    };
  }, [pathname]);

  return (
    <Link
      href="/notifications"
      className="relative rounded-full p-2 text-ink transition-colors hover:bg-sand/60"
      aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}
    >
      <Bell className="h-5 w-5" />
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-coral px-1 text-[11px] font-bold text-white">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
