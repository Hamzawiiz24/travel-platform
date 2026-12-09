'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { cabinLabel, dateIn, timeIn, usd } from '@/components/flights/flight-utils';
import { PASSENGER_LABEL, type FlightBookingSummary } from '@/components/flights/booking-types';

// FLT-23: booking confirmation (client) - reference, details, link to the e-ticket
export default function FlightConfirmationPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const [booking, setBooking] = useState<FlightBookingSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    apiFetch<FlightBookingSummary>(`/flight-bookings/${bookingId}`)
      .then((b) => {
        if (alive) setBooking(b);
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : 'Could not load the booking.');
      });
    return () => {
      alive = false;
    };
  }, [bookingId]);

  if (error) {
    return (
      <p role="alert" className="mx-auto max-w-3xl px-4 py-12 text-coral">
        {error}
      </p>
    );
  }
  if (!booking) {
    return <p className="mx-auto max-w-3xl px-4 py-12 text-muted">Loading your booking...</p>;
  }

  if (booking.status !== 'confirmed') {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 text-center">
        <h1 className="font-serif text-2xl text-ink">We are still confirming your payment</h1>
        <p className="text-body">This usually takes a few seconds.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-full bg-coral px-5 py-2.5 font-medium text-white"
        >
          Check again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div className="space-y-2 rounded-2xl bg-sage-soft p-6 text-center">
        <p className="text-sm uppercase tracking-wide text-muted">Booking confirmed</p>
        <h1 className="font-serif text-3xl text-ink">{booking.reference}</h1>
        <p className="text-body">Keep this reference. Your e-ticket is ready.</p>
      </div>

      <section className="space-y-3 rounded-2xl border border-line bg-white p-5">
        <h2 className="font-serif text-xl text-ink">Flights</h2>
        {booking.segments.map((s, i) => (
          <div key={i} className="text-sm">
            <p className="font-medium text-ink">
              {i === 0 ? 'Outbound' : 'Return'}: {s.departure.airport} to {s.arrival.airport} - {s.flightNumber}
            </p>
            <p className="text-body">
              {dateIn(s.departure.timeUtc, s.departure.timezone)}, {timeIn(s.departure.timeUtc, s.departure.timezone)} -{' '}
              {timeIn(s.arrival.timeUtc, s.arrival.timezone)} - {cabinLabel(s.cabinClass)}
            </p>
          </div>
        ))}
      </section>

      <section className="space-y-2 rounded-2xl border border-line bg-white p-5">
        <h2 className="font-serif text-xl text-ink">Passengers</h2>
        <ul className="text-sm text-body">
          {booking.passengers.map((p, i) => (
            <li key={i}>
              {p.firstName} {p.lastName} - {PASSENGER_LABEL[p.type]}
            </li>
          ))}
        </ul>
        <p className="pt-2 text-lg font-semibold text-ink">Total paid: {usd(booking.totalPrice)}</p>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href={`/bookings/flights/${booking.id}/e-ticket`}
          className="rounded-full bg-coral px-5 py-2.5 font-medium text-white hover:opacity-90"
        >
          View e-ticket
        </Link>
        <Link href="/bookings/flights" className="rounded-full border border-line px-5 py-2.5 text-ink hover:bg-sand">
          My bookings
        </Link>
      </div>
    </div>
  );
}