import type { Metadata } from 'next';
import { errorText } from '@/components/hotels/api-errors';
import { getMyHotelId } from '@/components/hotels/moderator-server';
import { serverFetch } from '@/lib/server-api';

// Dynamic SSR: private and changes with every booking. The date form is a plain GET form (no client JS).
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Availability | Dashboard' };

// GET /api/hotels/:id/availability?from&to (HTL-08)
type DayStatus = { date: string; status: 'available' | 'booked' | 'blocked' | 'unavailable'; reference?: string | null; bookingStatus?: string | null };
type Calendar = { rooms: { roomId: string; name: string; type: string; isActive: boolean; days: DayStatus[] }[] };

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isoDay(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const CELL: Record<DayStatus['status'], string> = {
  available: 'bg-sage-soft text-ink',
  booked: 'bg-coral-soft text-ink',
  blocked: 'bg-ink text-white',
  unavailable: 'bg-sand text-muted',
};

const LABEL: Record<DayStatus['status'], string> = {
  available: 'Free',
  booked: 'Booked',
  blocked: 'Blocked',
  unavailable: '-',
};

export default async function HotelAvailabilityPage({ searchParams }: PageProps) {
  const query = await searchParams;
  const from = first(query.from) ?? isoDay(0);
  const to = first(query.to) ?? isoDay(13);
  const hotelId = await getMyHotelId();

  let calendar: Calendar | null = null;
  let error = '';
  try {
    calendar = await serverFetch<Calendar>(`/hotels/${hotelId}/availability`, { query: { from, to } });
  } catch (err) {
    error = errorText(err); // e.g. "to cannot be before from", "at most 62 days"
  }

  const days = calendar?.rooms[0]?.days.map((d) => d.date) ?? [];

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4">
        <label className="text-sm text-ink">
          From
          <input type="date" name="from" defaultValue={from} className="ml-2 rounded-lg border border-line px-3 py-2" />
        </label>
        <label className="text-sm text-ink">
          To
          <input type="date" name="to" defaultValue={to} className="ml-2 rounded-lg border border-line px-3 py-2" />
        </label>
        <button type="submit" className="rounded-lg bg-coral px-4 py-2 text-sm font-medium text-white">
          Show
        </button>
        <p className="text-xs text-muted">At most 62 days</p>
      </form>

      <ul className="flex flex-wrap gap-3 text-xs" aria-label="Legend">
        {(Object.keys(LABEL) as DayStatus['status'][]).map((s) => (
          <li key={s} className="flex items-center gap-1">
            <span className={`inline-block h-4 w-6 rounded ${CELL[s]}`} /> {s === 'unavailable' ? 'Not bookable' : LABEL[s]}
          </li>
        ))}
      </ul>

      {error && (
        <div role="alert" className="rounded-lg border border-coral bg-coral-soft p-4 text-ink">
          {error}
        </div>
      )}

      {calendar && calendar.rooms.length === 0 && (
        <div className="rounded-2xl border border-line bg-white p-8 text-center text-body">No rooms yet.</div>
      )}

      {calendar && calendar.rooms.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="min-w-full text-xs">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 bg-white p-2 text-left text-ink">
                  Room
                </th>
                {days.map((d) => (
                  <th key={d} scope="col" className="p-2 font-normal text-muted">
                    {d.slice(5)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {calendar.rooms.map((room) => (
                <tr key={room.roomId} className="border-t border-line">
                  <th scope="row" className="sticky left-0 bg-white p-2 text-left font-medium text-ink">
                    {room.name}
                    {!room.isActive && <span className="block text-coral">inactive</span>}
                  </th>
                  {room.days.map((d) => (
                    <td key={d.date} className="p-1">
                      <div
                        className={`rounded px-1 py-2 text-center ${CELL[d.status]}`}
                        title={`${d.date}: ${LABEL[d.status]}${d.reference ? ` ${d.reference}` : ''}`}
                      >
                        {d.status === 'booked' ? d.reference ?? 'Held' : LABEL[d.status]}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
