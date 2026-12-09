import Link from 'next/link';
import { cabinLabel, dateIn, durationLabel, timeIn, usd, type FlightView } from './flight-utils';

// One flight in the search results (FLT-11, FLT-12): times, duration, cabins, price column
export function FlightResultCard({ flight, href }: { flight: FlightView; href: string }) {
  const { departure, arrival } = flight;
  const depDate = dateIn(departure.timeUtc, departure.timezone);
  const arrDate = dateIn(arrival.timeUtc, arrival.timezone);
  const cheapest = [...flight.cabins].sort((a, b) => a.price - b.price)[0];

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:flex-row md:items-center">
      <div className="flex-1 space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sand text-sm font-semibold text-ink">
            {flight.airline.code}
          </span>
          <div>
            <p className="font-medium text-ink">{flight.airline.name}</p>
            <p className="text-sm text-muted">
              {flight.flightNumber} - {depDate}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div>
            <p className="text-2xl font-semibold text-ink">{timeIn(departure.timeUtc, departure.timezone)}</p>
            <p className="text-sm text-muted" title={departure.name}>
              {departure.airport}
            </p>
          </div>
          <div className="flex flex-1 flex-col items-center text-xs text-muted">
            <span>{durationLabel(flight.durationMinutes)}</span>
            <span className="my-1 h-px w-full bg-line" />
            <span>Direct</span>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold text-ink">{timeIn(arrival.timeUtc, arrival.timezone)}</p>
            <p className="text-sm text-muted" title={arrival.name}>
              {arrival.airport}
              {arrDate !== depDate && <span className="ml-1 text-coral">({arrDate})</span>}
            </p>
          </div>
        </div>

        <ul className="flex flex-wrap gap-2">
          {flight.cabins.map((c) => (
            <li key={c.id} className="rounded-full bg-cream px-3 py-1 text-xs text-body">
              {cabinLabel(c.class)} {usd(c.price)} - {c.seatsRemaining} seats left
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-1 border-line md:w-48 md:border-l md:pl-5 md:text-right">
        {cheapest && (
          <>
            <p className="text-xs text-muted">from</p>
            <p className="text-2xl font-semibold text-ink">{usd(cheapest.price)}</p>
            <p className="text-xs text-muted">
              per person{cheapest.totalPrice !== undefined ? ` - ${usd(cheapest.totalPrice)} total` : ''}
            </p>
          </>
        )}
        <Link
          href={href}
          className="mt-3 rounded-full bg-coral px-4 py-2 text-center text-sm font-medium text-white hover:opacity-90"
        >
          View flight
        </Link>
      </div>
    </article>
  );
}