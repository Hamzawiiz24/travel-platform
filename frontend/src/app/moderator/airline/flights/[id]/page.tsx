import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { serverFetch } from '@/lib/server-api';
import { EmptyState } from '@/components/ui';
import { FlightStatusBadge } from '@/components/airline-moderator/FlightStatusBadge';
import { ManageFlight, type CabinSeats } from '@/components/airline-moderator/ManageFlight';
import { cabinLabel, dateIn, timeIn, type FlightView } from '@/components/flights/flight-utils';
import { loadMyAirline } from '../../load-airline';

// FLT-05, FLT-06, FLT-29: manage one of my flights - Dynamic SSR
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Manage flight' };

interface FlightBookings {
  flightStatus: string;
  seatsRemaining: CabinSeats[];
  bookings: { reference?: string; status: string; cabinClass: string; seats: number; passengers: string[] }[];
}

export default async function ManageFlightPage({ params }: { params: Promise<{ id: string }> }) {
  const { airline } = await loadMyAirline();
  if (!airline) {
    return <EmptyState title="No airline assigned" description="Ask an admin to assign your account to an airline." />;
  }
  const { id } = await params;

  let flight: FlightView;
  try {
    flight = await serverFetch<FlightView>(`/flights/${id}`);
  } catch (e) {
    if ((e as { status?: number }).status === 404) notFound();
    throw e;
  }
  // Only flights of MY airline (ACC-11)
  if (String(flight.airline.id) !== String(airline._id)) notFound();

  const data = await serverFetch<FlightBookings>(`/flights/${id}/bookings`);

  return (
    <div className="space-y-6">
      <Link href="/moderator/airline/flights" className="text-sm text-muted underline">
        Back to flights
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl text-ink">
            {flight.flightNumber}: {flight.departure.airport} to {flight.arrival.airport}
          </h2>
          <p className="text-sm text-body">
            {dateIn(flight.departure.timeUtc, flight.departure.timezone)}, {timeIn(flight.departure.timeUtc, flight.departure.timezone)}{' '}
            - {timeIn(flight.arrival.timeUtc, flight.arrival.timezone)} (local times)
          </p>
        </div>
        <FlightStatusBadge status={flight.status} />
      </header>

      {flight.status !== 'scheduled' && (
        <p className="rounded-xl bg-sand p-3 text-sm text-body">Only scheduled flights can be changed.</p>
      )}

      <ManageFlight flight={flight} seats={data.seatsRemaining} editable={flight.status === 'scheduled'} />

      <section className="space-y-3 rounded-2xl border border-line bg-white p-5">
        <h2 className="font-serif text-xl text-ink">Seats per cabin</h2>
        <ul className="flex flex-wrap gap-2 text-sm">
          {data.seatsRemaining.map((s) => (
            <li key={s.class} className="rounded-full bg-cream px-3 py-1 text-body">
              {cabinLabel(s.class)}: {s.seatsRemaining} of {s.totalSeats} left
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-white p-5">
        <h2 className="font-serif text-xl text-ink">Bookings</h2>
        {data.bookings.length === 0 ? (
          <p className="text-sm text-muted">No bookings yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2">Reference</th>
                  <th className="py-2">Passengers</th>
                  <th className="py-2">Cabin</th>
                  <th className="py-2">Seats</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.bookings.map((b, i) => (
                  <tr key={b.reference ?? i} className="border-t border-line text-body">
                    <td className="py-2 font-medium text-ink">{b.reference ?? '-'}</td>
                    <td className="py-2">{b.passengers.join(', ')}</td>
                    <td className="py-2">{cabinLabel(b.cabinClass)}</td>
                    <td className="py-2">{b.seats}</td>
                    <td className="py-2 capitalize">{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}