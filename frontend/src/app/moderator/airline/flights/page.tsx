import type { Metadata } from 'next';
import Link from 'next/link';
import { serverFetch } from '@/lib/server-api';
import { buildQuery } from '@/lib/api';
import type { Paginated } from '@/lib/types';
import { EmptyState, Pagination } from '@/components/ui';
import { FlightStatusBadge } from '@/components/airline-moderator/FlightStatusBadge';
import { cabinLabel, dateIn, timeIn, type FlightView } from '@/components/flights/flight-utils';
import { loadMyAirline } from '../load-airline';

// FLT-03, FLT-30: my airline's flights with status - Dynamic SSR
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My flights' };

const FILTERS = [
  { label: 'All', status: undefined },
  { label: 'Scheduled', status: 'scheduled' },
  { label: 'Cancelled', status: 'cancelled' },
  { label: 'Departed', status: 'departed' },
];

export default async function ModeratorFlightsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { airline } = await loadMyAirline();
  if (!airline) {
    return <EmptyState title="No airline assigned" description="Ask an admin to assign your account to an airline." />;
  }

  const sp = await searchParams;
  const rawStatus = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const status = FILTERS.some((f) => f.status === rawStatus) ? rawStatus : undefined;
  const rawPage = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const data = await serverFetch<Paginated<FlightView>>('/flights/mine', { query: { page, limit: 10, status } });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Status filter" className="inline-flex flex-wrap gap-1 rounded-full bg-white p-1">
          {FILTERS.map((f) => {
            const active = f.status === status;
            return (
              <Link
                key={f.label}
                href={`/moderator/airline/flights${buildQuery({ status: f.status })}`}
                aria-current={active ? 'page' : undefined}
                className={`rounded-full px-4 py-1.5 text-sm ${active ? 'bg-coral text-white' : 'text-body hover:bg-sand'}`}
              >
                {f.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/moderator/airline/flights/new" className="rounded-full bg-coral px-5 py-2.5 font-medium text-white hover:opacity-90">
          New flight
        </Link>
      </div>

      {data.items.length === 0 ? (
        <EmptyState title="No flights yet" description="Create your first flight to start selling seats." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Flight</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Departure (local)</th>
                <th className="px-4 py-3">Seats left</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {data.items.map((f) => (
                <tr key={f.id} className="border-t border-line text-body">
                  <td className="px-4 py-3 font-medium text-ink">{f.flightNumber}</td>
                  <td className="px-4 py-3">
                    {f.departure.airport} to {f.arrival.airport}
                  </td>
                  <td className="px-4 py-3">
                    {dateIn(f.departure.timeUtc, f.departure.timezone)}, {timeIn(f.departure.timeUtc, f.departure.timezone)}
                  </td>
                  <td className="px-4 py-3">
                    {f.cabins.map((c) => `${cabinLabel(c.class)} ${c.seatsRemaining}`).join(', ') || '-'}
                  </td>
                  <td className="px-4 py-3">
                    <FlightStatusBadge status={f.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/moderator/airline/flights/${f.id}`} className="text-coral underline">
                      Manage
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={data.page} totalPages={data.totalPages} />
    </section>
  );
}