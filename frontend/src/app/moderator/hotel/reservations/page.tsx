import type { Metadata } from 'next';
import { errorText } from '@/components/hotels/api-errors';
import { getMyHotelId } from '@/components/hotels/moderator-server';
import StatusPill from '@/components/hotels/StatusPill';
import type { HotelBookingStatus } from '@/components/hotels/types';
import { Pagination } from '@/components/ui';
import { formatDate, formatMoney } from '@/lib/format';
import { serverFetch } from '@/lib/server-api';

// Dynamic SSR: private, always fresh. Filters are a plain GET form.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Reservations | Dashboard' };

// GET /api/hotels/:id/reservations (HTL-22) - paginated, user populated with name + email
type Reservation = {
  _id: string;
  reference?: string;
  status: HotelBookingStatus;
  checkIn: string;
  checkOut: string;
  guests: number;
  totalPrice: number;
  currency: string;
  rooms: { name: string }[];
  user?: { name: string; email: string } | null;
};
type Page = { items: Reservation[]; total: number; page: number; totalPages: number };

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const STATUSES: HotelBookingStatus[] = ['held', 'confirmed', 'completed', 'cancelled', 'expired'];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function HotelReservationsPage({ searchParams }: PageProps) {
  const query = await searchParams;
  const status = first(query.status) ?? '';
  const from = first(query.from) ?? '';
  const to = first(query.to) ?? '';
  const page = first(query.page) ?? '1';
  const hotelId = await getMyHotelId();

  const filters: Record<string, string> = { page };
  if (status) filters.status = status;
  if (from) filters.from = from;
  if (to) filters.to = to;

  let data: Page | null = null;
  let error = '';
  try {
    data = await serverFetch<Page>(`/hotels/${hotelId}/reservations`, { query: filters });
  } catch (err) {
    error = errorText(err);
  }

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4">
        <label className="text-sm text-ink">
          Status
          <select name="status" defaultValue={status} className="ml-2 rounded-lg border border-line px-3 py-2">
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-ink">
          Check-in from
          <input type="date" name="from" defaultValue={from} className="ml-2 rounded-lg border border-line px-3 py-2" />
        </label>
        <label className="text-sm text-ink">
          to
          <input type="date" name="to" defaultValue={to} className="ml-2 rounded-lg border border-line px-3 py-2" />
        </label>
        <button type="submit" className="rounded-lg bg-coral px-4 py-2 text-sm font-medium text-white">
          Filter
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-lg border border-coral bg-coral-soft p-4 text-ink">
          {error}
        </div>
      )}

      {data && data.items.length === 0 && (
        <div className="rounded-2xl border border-line bg-white p-8 text-center text-body">No reservations found.</div>
      )}

      {data && data.items.length > 0 && (
        <>
          <p className="text-sm text-muted">
            {data.total} reservation{data.total === 1 ? '' : 's'}
          </p>
          <ul className="space-y-3">
            {data.items.map((r) => (
              <li key={r._id} className="rounded-2xl border border-line bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-ink">
                    {r.user ? `${r.user.name} (${r.user.email})` : 'Deleted user'}
                  </p>
                  <StatusPill status={r.status} />
                </div>
                <p className="mt-1 text-sm text-body">
                  {r.reference ?? 'No reference yet'} - {formatDate(r.checkIn)} to {formatDate(r.checkOut)}
                </p>
                <p className="text-sm text-body">
                  Rooms {r.rooms.map((x) => x.name).join(', ')} - {r.guests} guest{r.guests === 1 ? '' : 's'} -{' '}
                  {formatMoney(r.totalPrice, r.currency)}
                </p>
              </li>
            ))}
          </ul>
          {data.totalPages > 1 && <Pagination page={data.page} totalPages={data.totalPages} />}
        </>
      )}
    </div>
  );
}
