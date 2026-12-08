import { Flag, ScrollText, Ticket, UserPlus, UserX, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { Card, CardTitle, PageHeader } from '@/components/ui';
import type { Query } from '@/lib/api';
import { serverFetch } from '@/lib/server-api';
import type { Paginated } from '@/lib/types';

export const metadata = { title: 'Admin dashboard' };

// Only the total is needed, so ask for 1 item
async function countOf(path: string, query: Query = {}): Promise<number | null> {
  try {
    const res = await serverFetch<Paginated<unknown>>(path, { query: { ...query, page: 1, limit: 1 } });
    return res.total;
  } catch {
    return null;
  }
}

function StatCard({ href, label, value, icon: Icon, hint }: { href: string; label: string; value: number | null; icon: LucideIcon; hint: string }) {
  return (
    <Link href={href} className="group">
      <Card hover className="h-full">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-3xl font-bold text-ink">{value ?? '-'}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-coral-soft text-coral">
            <Icon className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-4 text-sm font-semibold text-coral group-hover:text-coral-dark">{hint}</p>
      </Card>
    </Link>
  );
}

export default async function AdminOverviewPage() {
  const [accounts, suspended, openReports, bookings] = await Promise.all([
    countOf('/admin/accounts'),
    countOf('/admin/accounts', { status: 'suspended' }),
    countOf('/admin/reports', { status: 'open' }),
    countOf('/admin/bookings'),
  ]);

  return (
    <>
      <PageHeader title="Admin dashboard" subtitle="Accounts, providers, bookings and community moderation at a glance." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard href="/admin/accounts" label="Accounts" value={accounts} icon={Users} hint="Manage accounts" />
        <StatCard href="/admin/accounts?status=suspended" label="Suspended" value={suspended} icon={UserX} hint="Review suspended" />
        <StatCard href="/admin/reports" label="Open reports" value={openReports} icon={Flag} hint="Moderate content" />
        <StatCard href="/admin/bookings" label="Bookings" value={bookings} icon={Ticket} hint="Inspect bookings" />
      </div>

      <Card className="mt-6">
        <CardTitle>Quick actions</CardTitle>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link href="/admin/moderators/new" className="flex items-center gap-3 rounded-xl border border-line p-4 hover:bg-cream">
            <UserPlus className="h-5 w-5 text-coral" />
            <span className="font-medium text-ink">Create a moderator account</span>
          </Link>
          <Link href="/admin/audit-logs" className="flex items-center gap-3 rounded-xl border border-line p-4 hover:bg-cream">
            <ScrollText className="h-5 w-5 text-coral" />
            <span className="font-medium text-ink">View the audit log</span>
          </Link>
        </div>
      </Card>
    </>
  );
}
