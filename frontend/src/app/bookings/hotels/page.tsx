import type { Metadata } from 'next';
import Link from 'next/link';
import StatusPill from '@/components/hotels/StatusPill';
import type { HotelBookingDetails } from '@/components/hotels/types';
import { Pagination } from '@/components/ui';
import { formatDate, formatMoney } from '@/lib/format';
import { requireRole, serverFetch } from '@/lib/server-api';

// Dynamic SSR: private data, loaded on every request with the user's cookies
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'My hotel reservations' };

// GET /api/hotel-bookings (HTL-20)
type Grouped = {
  upcoming: HotelBookingDetails[];
  past: HotelBookingDetails[];
  cancelled: HotelBookingDetails[];
  pendingPayment: HotelBookingDetails[];
};

type Tab = 'upcoming' | 'past' | 'cancelled';
const TABS: { key: Tab; label: string }[] = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
];
const PAGE_SIZE = 10; // GEN-05

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function MyHotelBookingsPage({ searchParams }: PageProps) {
  await requireRole('user');
  const query = await searchParams;
  const requested = first(query.tab);
  const tab: Tab = requested === 'past' || requested === 'cancelled' ? requested : 'upcoming';
  const page = Math.max(1, Number(first(query.page) ?? '1') || 1);

  const grouped = await serverFetch<Grouped>('/hotel-bookings');
  const list = grouped[tab];
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const items = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="font-serif text-3xl text-ink">My hotel reservations</h1>

      {grouped.pendingPayment.length > 0 && (
        <div className="mt-4 rounded-2xl bg-sand p-4 text-sm text-ink">
          You have {grouped.pendingPayment.length} reservation{grouped.pendingPayment.length === 1 ? '' : 's'} waiting for
          payment:{' '}
          {grouped.pendingPayment.map((b) => (
            <Link key={b.id} href={`/hotels/book/${b.id}`} className="mr-2 text-coral underline">
              {b.hotel.name} ({formatDate(b.checkIn)})
            </Link>
          ))}
        </div>
      )}

      <nav className="mt-6 flex gap-2 border-b border-line" aria-label="Reservation tabs">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/bookings/hotels?tab=${t.key}`}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${
              t.key === tab ? 'border-coral font-medium text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
            aria-current={t.key === tab ? 'page' : undefined}
          >
            {t.label} ({grouped[t.key].length})
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-white p-10 text-center">
          <p className="font-serif text-xl text-ink">No {tab} reservations</p>
          <Link href="/hotels" className="mt-2 inline-block text-coral underline">
            Find a hotel
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {items.map((b) => (
            <li key={b.id}>
              <Link
                href={`/bookings/hotels/${b.id}`}
                className="block rounded-2xl border border-line bg-white p-4 hover:border-coral"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-ink">{b.hotel.name}</p>
                  <StatusPill status={b.status} />
                </div>
                <p className="mt-1 text-sm text-body">
                  {b.reference ?? 'No reference yet'} - {formatDate(b.checkIn)} to {formatDate(b.checkOut)}
                </p>
                <p className="text-sm text-body">
                  Rooms {b.rooms.map((r) => r.name).join(', ')} - {b.guests} guest{b.guests === 1 ? '' : 's'} -{' '}
                  {formatMoney(b.totalPrice, b.currency)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="mt-6">
          <Pagination page={page} totalPages={totalPages} />
        </div>
      )}
    </div>
  );
}
