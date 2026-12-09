import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { serverFetch } from '@/lib/server-api';
import { BookFlightPanel } from '@/components/flights/BookFlightPanel';
import { cabinLabel, dateIn, durationLabel, timeIn, usd, type FlightView } from '@/components/flights/flight-utils';

// FLT-17: public flight details - ISR (cached, regenerated every 60 s)
export const revalidate = 60;

// No pages are built ahead of time; each flight page is generated on its first visit,
// then cached and refreshed every 60 s (ISR)
export async function generateStaticParams() {
  return [];
}

type Params = Promise<{ id: string }>;

async function loadFlight(id: string): Promise<FlightView | null> {
  try {
    return await serverFetch<FlightView>(`/flights/${id}`, { auth: false, revalidate: 60 });
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const flight = await loadFlight(id);
  return {
    title: flight
      ? `${flight.flightNumber}: ${flight.departure.airport} to ${flight.arrival.airport}`
      : 'Flight not found',
  };
}

export default async function FlightDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const flight = await loadFlight(id);
  if (!flight) notFound();

  const { departure, arrival } = flight;
  const tiers = [...(flight.cancellationPolicy?.tiers ?? [])].sort(
    (a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture,
  );
  const baggage = flight.baggagePolicy;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href="/flights" className="text-sm text-muted underline">
        Back to search
      </Link>

      <header className="space-y-1">
        <h1 className="font-serif text-3xl text-ink">
          {departure.airport} to {arrival.airport}
        </h1>
        <p className="text-body">
          {flight.airline.name} - {flight.flightNumber}
        </p>
        {flight.status !== 'scheduled' && (
          <p className="inline-block rounded-full bg-coral-soft px-3 py-1 text-sm capitalize text-coral">{flight.status}</p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Route + times in each airport's local time (GEN-06) */}
          <section className="rounded-2xl border border-line bg-white p-5">
            <div className="flex items-center gap-4">
              <div>
                <p className="text-3xl font-semibold text-ink">{timeIn(departure.timeUtc, departure.timezone)}</p>
                <p className="text-sm text-body">{dateIn(departure.timeUtc, departure.timezone)}</p>
                <p className="mt-1 font-medium text-ink">{departure.airport}</p>
                <p className="text-xs text-muted">{departure.name}</p>
              </div>
              <div className="flex flex-1 flex-col items-center text-xs text-muted">
                <span>{durationLabel(flight.durationMinutes)}</span>
                <span className="my-1 h-px w-full bg-line" />
                <span>Direct</span>
              </div>
              <div className="text-right">
                <p className="text-3xl font-semibold text-ink">{timeIn(arrival.timeUtc, arrival.timezone)}</p>
                <p className="text-sm text-body">{dateIn(arrival.timeUtc, arrival.timezone)}</p>
                <p className="mt-1 font-medium text-ink">{arrival.airport}</p>
                <p className="text-xs text-muted">{arrival.name}</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-muted">Times are local to each airport.</p>
          </section>

          {/* Cabins (FLT-17) */}
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="mb-3 font-serif text-xl text-ink">Cabins</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2">Cabin</th>
                    <th className="py-2">Price per seat</th>
                    <th className="py-2">Seats left</th>
                    <th className="py-2">Free baggage</th>
                  </tr>
                </thead>
                <tbody>
                  {flight.cabins.map((c) => (
                    <tr key={c.id} className="border-t border-line text-body">
                      <td className="py-2 font-medium text-ink">{cabinLabel(c.class)}</td>
                      <td className="py-2">{usd(c.price)}</td>
                      <td className="py-2">{c.seatsRemaining === 0 ? 'Sold out' : c.seatsRemaining}</td>
                      <td className="py-2">
                        {c.freeBags} x {c.maxBagWeightKg} kg
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Airline policies (FLT-08, FLT-09) */}
          <section className="grid gap-4 rounded-2xl border border-line bg-white p-5 sm:grid-cols-2">
            <div>
              <h2 className="mb-2 font-serif text-lg text-ink">Extra baggage</h2>
              {baggage?.extraBagPrice !== undefined ? (
                <p className="text-sm text-body">
                  {usd(baggage.extraBagPrice)} per extra bag, up to {baggage.maxExtraBagsPerPassenger ?? 0} per passenger.
                </p>
              ) : (
                <p className="text-sm text-body">No extra bags can be added.</p>
              )}
            </div>
            <div>
              <h2 className="mb-2 font-serif text-lg text-ink">Cancellation</h2>
              {tiers.length > 0 ? (
                <ul className="list-disc pl-5 text-sm text-body">
                  {tiers.map((t, i) => (
                    <li key={i}>
                      {t.daysBeforeDeparture}+ days before departure: {t.refundPercent}% refund
                    </li>
                  ))}
                  <li>Later than that: no refund</li>
                </ul>
              ) : (
                <p className="text-sm text-body">No refund on cancellation.</p>
              )}
            </div>
          </section>
        </div>

        <Suspense fallback={<p className="text-sm text-muted">Loading...</p>}>
          <BookFlightPanel flight={flight} />
        </Suspense>
      </div>
    </div>
  );
}