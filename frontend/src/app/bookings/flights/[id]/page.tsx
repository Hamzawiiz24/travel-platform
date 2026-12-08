import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireRole, serverFetch } from '@/lib/server-api';
import { CancelBookingButton } from '@/components/flights/CancelBookingButton';
import { cabinLabel, dateIn, durationLabel, timeIn, usd } from '@/components/flights/flight-utils';
import { PASSENGER_LABEL, type FlightBookingSummary } from '@/components/flights/booking-types';

// FLT-25, PAY-03, FLT-26: one of my flight bookings - Dynamic SSR (private)
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Flight booking' };

const PAYMENT_STATUS: Record<string, string> = {
  held: 'Pending payment',
  confirmed: 'Paid',
  cancelled: 'Paid',
  expired: 'Not paid (the hold expired)',
};

export default async function FlightBookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole();
  const { id } = await params;

  let booking: FlightBookingSummary;
  try {
    booking = await serverFetch<FlightBookingSummary>(`/flight-bookings/${id}`);
  } catch (e) {
    if ((e as { status?: number }).status === 404) notFound();
    throw e;
  }

  const fares = Math.round((booking.totalPrice - booking.baggageFee) * 100) / 100;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <Link href="/bookings/flights" className="text-sm text-muted underline">
        Back to my bookings
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted">Booking reference</p>
          <h1 className="font-serif text-3xl text-ink">{booking.reference ?? 'Not confirmed yet'}</h1>
        </div>
        <span className="rounded-full bg-sand px-4 py-1.5 text-sm capitalize text-ink">{booking.status}</span>
      </header>

      <section className="space-y-4 rounded-2xl border border-line bg-white p-5">
        <h2 className="font-serif text-xl text-ink">Flights</h2>
        {booking.segments.map((s, i) => (
          <div key={i} className="space-y-1 border-b border-line pb-4 last:border-0 last:pb-0">
            <p className="text-xs uppercase tracking-wide text-muted">{i === 0 ? 'Outbound' : 'Return'}</p>
            <p className="text-lg font-medium text-ink">
              {s.departure.airport} to {s.arrival.airport}
            </p>
            <p className="text-sm text-body">
              {dateIn(s.departure.timeUtc, s.departure.timezone)}, {timeIn(s.departure.timeUtc, s.departure.timezone)} -{' '}
              {dateIn(s.arrival.timeUtc, s.arrival.timezone)}, {timeIn(s.arrival.timeUtc, s.arrival.timezone)} (
              {durationLabel(s.durationMinutes)})
            </p>
            <p className="text-sm text-muted">
              {s.airline.name} {s.flightNumber} - {cabinLabel(s.cabinClass)} - {s.freeBaggage.bags} x{' '}
              {s.freeBaggage.maxKgPerBag} kg free baggage
            </p>
          </div>
        ))}
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-white p-5">
        <h2 className="font-serif text-xl text-ink">Passengers</h2>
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
      </section>

      <section className="space-y-2 rounded-2xl border border-line bg-white p-5 text-sm">
        <h2 className="font-serif text-xl text-ink">Payment</h2>
        <div className="flex justify-between text-body">
          <span>Flight fares</span>
          <span>{usd(fares)}</span>
        </div>
        <div className="flex justify-between text-body">
          <span>Extra bags</span>
          <span>{usd(booking.baggageFee)}</span>
        </div>
        <div className="flex justify-between text-lg font-semibold text-ink">
          <span>Total</span>
          <span>{usd(booking.totalPrice)}</span>
        </div>
        <p className="pt-2 text-body">
          Payment status: <span className="font-medium text-ink">{PAYMENT_STATUS[booking.status] ?? booking.status}</span>
        </p>
        {booking.status === 'cancelled' && (
          <p className="text-body">
            Refund:{' '}
            <span className="font-medium text-ink">
              {booking.refundAmount > 0 ? `${usd(booking.refundAmount)} refunded to your card` : 'No refund (policy)'}
            </span>
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-start gap-3">
        {booking.status === 'held' && (
          <Link href={`/flights/book/${booking.id}`} className="rounded-full bg-coral px-5 py-2.5 font-medium text-white">
            Continue booking
          </Link>
        )}
        {booking.status === 'confirmed' && (
          <>
            <Link
              href={`/bookings/flights/${booking.id}/e-ticket`}
              className="rounded-full bg-coral px-5 py-2.5 font-medium text-white hover:opacity-90"
            >
              View e-ticket
            </Link>
            <CancelBookingButton bookingId={booking.id} />
          </>
        )}
      </div>
    </div>
  );
}