'use client';

import { Building2, Flag, LayoutDashboard, ScrollText, Ticket, UserPlus, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

const links: { href: string; label: string; icon: LucideIcon; exact?: boolean }[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/accounts', label: 'Accounts', icon: Users },
  { href: '/admin/moderators/new', label: 'New moderator', icon: UserPlus },
  { href: '/admin/providers', label: 'Airlines and hotels', icon: Building2 },
  { href: '/admin/bookings', label: 'Bookings', icon: Ticket },
  { href: '/admin/reports', label: 'Reports', icon: Flag },
  { href: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-2 lg:flex-col lg:overflow-visible">
      <p className="hidden px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-muted lg:block">Admin</p>
      {links.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
              active ? 'bg-coral-soft text-coral-dark' : 'text-body hover:bg-cream hover:text-ink',
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
