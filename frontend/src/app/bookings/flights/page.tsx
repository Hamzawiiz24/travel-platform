import type { Metadata } from 'next';
import Link from 'next/link';
import { requireRole, serverFetch } from '@/lib/server-api';
import { EmptyState } from '@/components/ui';
import { cabinLabel, usd } from '@/components/flights/flight-utils';

// FLT-25: my flight bookings - Dynamic SSR (private)
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My flight bookings' };

interface BookingRow {
  id: string;
  reference: string | null;
  status: string;
  flightNumber?: string;
  from?: string;
  to?: string;
  departureUtc?: string;
  roundTrip: boolean;
  cabinClass: string;
  passengers: number;
  totalPrice: number;
}

interface MyBookings {
  upcoming: BookingRow[];
  past: BookingRow[];
  cancelled: BookingRow[];
  pendingPayment: BookingRow[];
}

const TABS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

function formatDate(utc?: string): string {
  if (!utc) return '-';
  return new Date(utc).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export default async function MyFlightBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole();
  const sp = await searchParams;
  const requested = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const tab: TabKey = TABS.some((t) => t.key === requested) ? (requested as TabKey) : 'upcoming';

  const data = await serverFetch<MyBookings>('/flight-bookings');
  const rows = data[tab] ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <h1 className="font-serif text-3xl text-ink">My flight bookings</h1>

      {data.pendingPayment.length > 0 && (
        <div className="space-y-2 rounded-2xl bg-coral-soft p-4 text-sm">
          <p className="font-medium text-coral">Waiting for payment</p>
          {data.pendingPayment.map((b) => (
            <p key={b.id} className="text-body">
              {b.from} to {b.to} ({b.flightNumber}) -{' '}
              <Link href={`/flights/book/${b.id}`} className="text-coral underline">
                continue booking
              </Link>
            </p>
          ))}
        </div>
      )}

      <nav aria-label="Booking tabs" className="inline-flex gap-1 rounded-full bg-white p-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/bookings/flights?tab=${t.key}`}
            aria-current={t.key === tab ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 text-sm ${t.key === tab ? 'bg-coral text-white' : 'text-body hover:bg-sand'}`}
          >
            {t.label} ({data[t.key].length})
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <EmptyState
          title={`No ${tab} bookings`}
          description="Your flight bookings will appear here."
          action={
            <Link href="/flights" className="rounded-full bg-coral px-5 py-2.5 font-medium text-white">
              Search flights
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {rows.map((b) => (
            <li key={b.id}>
              <Link
                href={`/bookings/flights/${b.id}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5 hover:border-coral"
              >
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted">{b.reference ?? 'No reference'}</p>
                  <p className="text-lg font-medium text-ink">
                    {b.from} to {b.to}
                    {b.roundTrip ? ' (round trip)' : ''}
                  </p>
                  <p className="text-sm text-body">
                    {b.flightNumber} - {formatDate(b.departureUtc)} - {cabinLabel(b.cabinClass)} - {b.passengers}{' '}
                    passenger(s)
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm capitalize text-muted">{b.status}</p>
                  <p className="text-lg font-semibold text-ink">{usd(b.totalPrice)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}