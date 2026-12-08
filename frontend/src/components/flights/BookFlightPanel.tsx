'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiFetch, buildQuery } from '@/lib/api';
import { cabinLabel, usd, type FlightView } from './flight-utils';

// FLT-12, FLT-22: choose cabin + passengers, then hold the seats (one way or round trip)

function intParam(value: string | null, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (value === null || !Number.isInteger(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

const selectClass = 'w-full rounded-xl border border-line bg-white px-3 py-2 text-ink';

function CountSelect({ label, value, min, onChange }: { label: string; value: number; min: number; onChange: (n: number) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      <select className={selectClass} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {Array.from({ length: 10 - min }, (_, i) => min + i).map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

export function BookFlightPanel({ flight }: { flight: FlightView }) {
  const router = useRouter();
  const sp = useSearchParams();
  const outboundFlightId = sp.get('outboundFlightId');
  const outboundCabinId = sp.get('outboundCabinId');
  const returnDate = sp.get('returnDate');
  const wantedClass = sp.get('cabinClass');

  const available = flight.cabins.filter((c) => c.seatsRemaining > 0);
  const [cabinId, setCabinId] = useState(available.find((c) => c.class === wantedClass)?.id ?? available[0]?.id ?? '');
  const [adults, setAdults] = useState(intParam(sp.get('adults'), 1, 1, 9));
  const [children, setChildren] = useState(intParam(sp.get('children'), 0, 0, 9));
  const [infants, setInfants] = useState(intParam(sp.get('infants'), 0, 0, 9));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cabin = flight.cabins.find((c) => c.id === cabinId);
  const seats = adults + children; // infants take no seat
  const estimate = cabin ? Math.round((cabin.price * seats + cabin.price * 0.1 * infants) * 100) / 100 : 0;
  const bookable = flight.status === 'scheduled' && available.length > 0;
  const choosingOutbound = Boolean(returnDate) && !outboundFlightId; // round trip, step 1
  const choosingReturn = Boolean(outboundFlightId && outboundCabinId); // round trip, step 2

  function validate(): string | null {
    if (!cabin) return 'Choose a cabin.';
    if (infants > adults) return 'Each infant needs an adult (no more infants than adults).';
    if (cabin.seatsRemaining < seats) return `Only ${cabin.seatsRemaining} seats are left in this cabin.`;
    return null;
  }

  async function handleBook() {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);

    if (choosingOutbound) {
      // Remember this flight, then search the way back
      router.push(
        `/flights${buildQuery({
          from: flight.arrival.airport,
          to: flight.departure.airport,
          departureDate: returnDate,
          adults,
          children,
          infants,
          cabinClass: wantedClass,
          outboundFlightId: flight.id,
          outboundCabinId: cabinId,
        })}`,
      );
      return;
    }

    setBusy(true);
    try {
      const body = choosingReturn
        ? { outboundFlightId, outboundCabinId, returnFlightId: flight.id, returnCabinId: cabinId, adults, children, infants }
        : { outboundFlightId: flight.id, outboundCabinId: cabinId, adults, children, infants };
      const res = await apiFetch<{ id?: string; _id?: string; bookingId?: string }>('/flight-bookings/hold', {
        method: 'POST',
        body,
      });
      const bookingId = res.id ?? res._id ?? res.bookingId;
      if (!bookingId) throw new Error('The booking could not be started. Please try again.');
      router.push(`/flights/book/${bookingId}`);
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status === 401) {
        router.push(`/login${buildQuery({ next: `${window.location.pathname}${window.location.search}` })}`);
        return;
      }
      setError(
        status === 403
          ? 'Only traveller accounts can book flights.'
          : e instanceof Error
            ? e.message
            : 'Could not hold the seats. Please try again.',
      );
      setBusy(false);
    }
  }

  const title = choosingOutbound ? 'Choose your outbound cabin' : choosingReturn ? 'Book round trip' : 'Book this flight';
  const buttonText = choosingOutbound
    ? 'Continue to return flight'
    : choosingReturn
      ? 'Hold seats for both flights'
      : 'Hold seats and continue';

  return (
    <aside className="h-fit space-y-4 rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-24">
      <h2 className="font-serif text-xl text-ink">{title}</h2>

      {!bookable ? (
        <p className="text-sm text-coral">This flight is not available for booking.</p>
      ) : (
        <>
          {choosingReturn && (
            <p className="rounded-xl bg-sage-soft p-3 text-sm text-body">Outbound flight selected. This is your return flight.</p>
          )}

          <fieldset className="space-y-2">
            <legend className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">Cabin</legend>
            {flight.cabins.map((c) => (
              <label
                key={c.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
                  c.id === cabinId ? 'border-coral bg-coral-soft' : 'border-line'
                } ${c.seatsRemaining === 0 ? 'opacity-50' : 'cursor-pointer'}`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="cabin"
                    className="accent-coral"
                    checked={c.id === cabinId}
                    disabled={c.seatsRemaining === 0}
                    onChange={() => setCabinId(c.id)}
                  />
                  {cabinLabel(c.class)}
                </span>
                <span className="text-right">
                  <span className="font-medium text-ink">{usd(c.price)}</span>
                  <span className="block text-xs text-muted">
                    {c.seatsRemaining === 0 ? 'Sold out' : `${c.seatsRemaining} seats left`}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>

          <div className="grid grid-cols-3 gap-2">
            <CountSelect label="Adults" value={adults} min={1} onChange={setAdults} />
            <CountSelect label="Children" value={children} min={0} onChange={setChildren} />
            <CountSelect label="Infants" value={infants} min={0} onChange={setInfants} />
          </div>
          <p className="text-xs text-muted">Children 2-11 pay the full fare. Infants under 2 sit on a lap and pay 10%.</p>

          <div className="flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-sm text-muted">Estimated total</span>
            <span className="text-xl font-semibold text-ink">{usd(estimate)}</span>
          </div>
          <p className="text-xs text-muted">Extra bags are added on the next step. Seats are held for 10 minutes.</p>

          {error && (
            <p role="alert" className="text-sm text-coral">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={() => void handleBook()}
            disabled={busy}
            className="w-full rounded-full bg-coral px-5 py-3 font-medium text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Holding seats...' : buttonText}
          </button>
        </>
      )}
    </aside>
  );
}