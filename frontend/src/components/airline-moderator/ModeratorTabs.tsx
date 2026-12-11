'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/moderator/airline', label: 'Airline profile' },
  { href: '/moderator/airline/policies', label: 'Policies' },
  { href: '/moderator/airline/flights', label: 'Flights' },
];

export function ModeratorTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Moderator sections" className="inline-flex flex-wrap gap-1 rounded-full bg-white p-1">
      {TABS.map((t) => {
        const active = t.href === '/moderator/airline' ? pathname === t.href : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 text-sm ${active ? 'bg-coral text-white' : 'text-body hover:bg-sand'}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}