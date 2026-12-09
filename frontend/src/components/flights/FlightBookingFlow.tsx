'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { CountdownTimer } from '@/components/ui';
import { PolicyAcceptance } from '@/components/payments/PolicyAcceptance';
import { StripePayment } from '@/components/payments/StripePayment';
import { cabinLabel, dateIn, durationLabel, timeIn, usd } from './flight-utils';
import {
  PASSENGER_LABEL,
  ageOn,
  typeForAge,
  type BookingPassenger,
  type FlightBookingSummary,
  type PassengerType,
} from './booking-types';

// FLT-19, FLT-21, FLT-22, PAY-02, PAY-01: passengers -> summary -> policies -> payment, within the 10-minute hold

const card = 'space-y-4 rounded-2xl border border-line bg-white p-5';
const inputClass = 'w-full rounded-xl border border-line bg-white px-3 py-2 text-ink outline-none focus:border-coral';
const primaryButton =
  'rounded-full bg-coral px-5 py-2.5 font-medium text-white transition hover:opacity-90 disabled:opacity-50';

function errorText(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';
}

function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <h2 className="flex items-center gap-3 font-serif text-xl text-ink">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-sm text-white">{n}</span>
      {title}
    </h2>
  );
}

interface FlowProps {
  initial: FlightBookingSummary;
  extraBagPrice: number;
  maxExtraBags: number;
}

export function FlightBookingFlow({ initial, extraBagPrice, maxExtraBags }: FlowProps) {
  const router = useRouter();
  const [booking, setBooking] = useState(initial);
  const [expired, setExpired] = useState(false);
  const [editing, setEditing] = useState(initial.passengers.length === 0);
  const [policiesOk, setPoliciesOk] = useState(Boolean(initial.policyAcceptedAt));

  if (expired) {
    return (
      <div className="space-y-3 rounded-2xl border border-line bg-white p-8 text-center">
        <h2 className="font-serif text-2xl text-ink">Your hold has expired</h2>
        <p className="text-body">The seats were released after 10 minutes. Please search again.</p>
        <Link href="/flights" className={`inline-block ${primaryButton}`}>
          Back to search
        </Link>
      </div>
    );
  }

  const passengersSaved = booking.passengers.length > 0 && !editing;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <section className={card}>
          <StepTitle n={1} title="Passengers" />
          {editing ? (
            <PassengersForm
              booking={booking}
              extraBagPrice={extraBagPrice}
              maxExtraBags={maxExtraBags}
              onSaved={(summary) => {
                setBooking(summary);
                setEditing(false);
              }}
            />
          ) : (
            <>
              <ul className="divide-y divide-line text-sm">
                {booking.passengers.map((p, i) => (
                  <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="font-medium text-ink">
                      {p.firstName} {p.lastName}
                    </span>
                    <span className="text-muted">
                      {PASSENGER_LABEL[p.type]} - ID {p.documentNumber}
                      {p.extraBags > 0 ? ` - ${p.extraBags} extra bag(s)` : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <button type="button" className="text-sm text-coral underline" onClick={() => setEditing(true)}>
                Edit passengers
              </button>
            </>
          )}
        </section>

        {passengersSaved && (
          <div className="space-y-3">
            <StepTitle n={2} title="Policies" />
            <PolicyAcceptance bookingType="flight" bookingId={booking.id} onAccepted={() => setPoliciesOk(true)} />
          </div>
        )}

        {passengersSaved && policiesOk && (
          <div className="space-y-3">
            <StepTitle n={3} title="Payment" />
            <StripePayment
              key={booking.totalPrice}
              bookingType="flight"
              bookingId={booking.id}
              onConfirmed={() => router.push(`/flights/book/${booking.id}/confirmation`)}
            />
          </div>
        )}
      </div>

      <aside className="h-fit space-y-4 lg:sticky lg:top-24">
        {booking.holdExpiresAt && (
          <div className="rounded-2xl bg-coral-soft p-4 text-center">
            <p className="text-sm text-coral">Your seats are held for</p>
            <CountdownTimer expiresAt={booking.holdExpiresAt} onExpire={() => setExpired(true)} />
          </div>
        )}
        <TripSummary booking={booking} />
      </aside>
    </div>
  );
}

function blankRows(b: FlightBookingSummary): BookingPassenger[] {
  const rows: BookingPassenger[] = [];
  const add = (type: PassengerType, count: number) => {
    for (let i = 0; i < count; i++) {
      rows.push({ firstName: '', lastName: '', type, dateOfBirth: '', documentNumber: '', extraBags: 0 });
    }
  };
  add('adult', b.adults);
  add('child', b.children);
  add('infant', b.infants);
  return rows;
}

function PassengersForm({
  booking,
  extraBagPrice,
  maxExtraBags,
  onSaved,
}: {
  booking: FlightBookingSummary;
  extraBagPrice: number;
  maxExtraBags: number;
  onSaved: (summary: FlightBookingSummary) => void;
}) {
  const [rows, setRows] = useState<BookingPassenger[]>(
    booking.passengers.length > 0
      ? booking.passengers.map((p) => ({ ...p, dateOfBirth: String(p.dateOfBirth).slice(0, 10), extraBags: p.extraBags ?? 0 }))
      : blankRows(booking),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const departureUtc = booking.segments[0]?.departure.timeUtc;

  function update(index: number, patch: Partial<BookingPassenger>) {
    setRows((current) => current.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function validate(): string | null {
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const who = `Passenger ${i + 1}`;
      if (!r.firstName.trim() || !r.lastName.trim()) return `${who}: enter the first and last name.`;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.dateOfBirth)) return `${who}: enter the date of birth.`;
      if (new Date(`${r.dateOfBirth}T00:00:00Z`).getTime() > Date.now()) {
        return `${who}: the date of birth cannot be in the future.`;
      }
      if (departureUtc) {
        const expected = typeForAge(ageOn(r.dateOfBirth, departureUtc));
        if (expected !== r.type) {
          return `${who}: on the travel date this passenger counts as ${PASSENGER_LABEL[expected]}, not ${PASSENGER_LABEL[r.type]}.`;
        }
      }
      if (!/^[A-Za-z0-9]{5,20}$/.test(r.documentNumber.trim())) {
        return `${who}: the passport/ID number must be 5-20 letters or digits.`;
      }
    }
    return null;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const summary = await apiFetch<FlightBookingSummary>('/flight-bookings', {
        method: 'POST',
        body: {
          bookingId: booking.id,
          passengers: rows.map((r) => ({
            firstName: r.firstName.trim(),
            lastName: r.lastName.trim(),
            type: r.type,
            dateOfBirth: r.dateOfBirth,
            documentNumber: r.documentNumber.trim(),
            extraBags: r.extraBags,
          })),
        },
      });
      onSaved(summary);
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  }

  const extraBagsTotal = rows.reduce((sum, r) => sum + r.extraBags, 0);
  const bagFee = extraBagsTotal * extraBagPrice * booking.segments.length;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {rows.map((r, i) => (
        <fieldset key={i} className="space-y-3 rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-medium text-ink">
            Passenger {i + 1} - {PASSENGER_LABEL[r.type]}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs text-muted">
              First name
              <input className={inputClass} maxLength={50} value={r.firstName} onChange={(e) => update(i, { firstName: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted">
              Last name
              <input className={inputClass} maxLength={50} value={r.lastName} onChange={(e) => update(i, { lastName: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted">
              Date of birth
              <input type="date" className={inputClass} value={r.dateOfBirth} onChange={(e) => update(i, { dateOfBirth: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted">
              Passport / ID number
              <input
                className={`${inputClass} uppercase`}
                maxLength={20}
                value={r.documentNumber}
                onChange={(e) => update(i, { documentNumber: e.target.value })}
              />
            </label>
            {maxExtraBags > 0 && (
              <label className="flex flex-col gap-1 text-xs text-muted">
                Extra bags ({usd(extraBagPrice)} each, per flight)
                <select className={inputClass} value={r.extraBags} onChange={(e) => update(i, { extraBags: Number(e.target.value) })}>
                  {Array.from({ length: maxExtraBags + 1 }, (_, n) => n).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </fieldset>
      ))}

      {extraBagsTotal > 0 && (
        <p className="text-sm text-body">
          Extra bags: {extraBagsTotal} x {usd(extraBagPrice)} x {booking.segments.length} flight(s) = {usd(bagFee)}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      <button type="submit" className={primaryButton} disabled={saving}>
        {saving ? 'Saving...' : 'Save passengers'}
      </button>
    </form>
  );
}

function TripSummary({ booking }: { booking: FlightBookingSummary }) {
  const hasPrice = booking.passengers.length > 0;
  const fares = Math.round((booking.totalPrice - booking.baggageFee) * 100) / 100;
  const travellers = [
    `${booking.adults} adult(s)`,
    booking.children > 0 ? `${booking.children} child(ren)` : null,
    booking.infants > 0 ? `${booking.infants} infant(s)` : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <section className={card}>
      <h2 className="font-serif text-xl text-ink">Your trip</h2>
      {booking.segments.map((s, i) => (
        <div key={i} className="space-y-1 border-b border-line pb-3 text-sm last:border-0">
          <p className="text-xs uppercase tracking-wide text-muted">{i === 0 ? 'Outbound' : 'Return'}</p>
          <p className="font-medium text-ink">
            {s.departure.airport} to {s.arrival.airport}
          </p>
          <p className="text-body">
            {dateIn(s.departure.timeUtc, s.departure.timezone)}, {timeIn(s.departure.timeUtc, s.departure.timezone)} -{' '}
            {timeIn(s.arrival.timeUtc, s.arrival.timezone)} ({durationLabel(s.durationMinutes)})
          </p>
          <p className="text-muted">
            {s.flightNumber} - {cabinLabel(s.cabinClass)} - {s.freeBaggage.bags} x {s.freeBaggage.maxKgPerBag} kg free
          </p>
        </div>
      ))}
      <p className="text-sm text-body">{travellers}</p>
      {hasPrice ? (
        <div className="space-y-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between text-body">
            <span>Flight fares</span>
            <span>{usd(fares)}</span>
          </div>
          <div className="flex justify-between text-body">
            <span>Extra bags</span>
            <span>{usd(booking.baggageFee)}</span>
          </div>
          <div className="flex justify-between pt-1 text-lg font-semibold text-ink">
            <span>Total</span>
            <span>{usd(booking.totalPrice)}</span>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">The total is calculated after you add the passengers.</p>
      )}
    </section>
  );
}