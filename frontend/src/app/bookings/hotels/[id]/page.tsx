import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import BookingSummary from '@/components/hotels/BookingSummary';
import CancelReservation from '@/components/hotels/CancelReservation';
import ReviewEditor from '@/components/hotels/ReviewEditor';
import StatusPill from '@/components/hotels/StatusPill';
import { statusOf } from '@/components/hotels/api-errors';
import type { HotelBookingDetails } from '@/components/hotels/types';
import { formatDate, formatMoney } from '@/lib/format';
import { requireRole, serverFetch } from '@/lib/server-api';

// Dynamic SSR (private) + Client parts for cancel and review
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Reservation details | Hotels' };

type PageProps = { params: Promise<{ id: string }> };

export default async function HotelBookingDetailsPage({ params }: PageProps) {
  await requireRole('user');
  const { id } = await params;

  let booking: HotelBookingDetails;
  try {
    booking = await serverFetch<HotelBookingDetails>(`/hotel-bookings/${id}`);
  } catch (err) {
    if (statusOf(err) === 404 || statusOf(err) === 400) notFound(); // not mine -> 404 (ACC-11)
    throw err;
  }

  const tiers = [...(booking.policySnapshot?.cancellationTiers ?? [])].sort(
    (a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn,
  );

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href="/bookings/hotels" className="text-sm text-muted hover:text-coral">
        Back to my reservations
      </Link>

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl text-ink">{booking.reference ?? 'Reservation'}</h1>
        <StatusPill status={booking.status} />
      </div>

      <div className="mt-6 space-y-6">
        <BookingSummary booking={booking} />

        {booking.status === 'held' && (
          <Link href={`/hotels/book/${booking.id}`} className="inline-block rounded-lg bg-coral px-4 py-2 text-white">
            Continue to payment
          </Link>
        )}

        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="font-serif text-xl text-ink">Payment and refunds</h2>
          {booking.payment ? (
            <p className="mt-2 text-sm text-body">
              Paid {formatMoney(booking.payment.amount, booking.payment.currency)} - status{' '}
              <span className="font-medium text-ink">{booking.payment.status}</span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-body">No payment yet.</p>
          )}
          {(booking.refunds ?? []).length > 0 && (
            <ul className="mt-2 space-y-1 text-sm text-body">
              {(booking.refunds ?? []).map((r) => (
                <li key={r._id}>
                  Refund {formatMoney(r.amount, r.currency)} on {formatDate(r.createdAt)} - status{' '}
                  <span className="font-medium text-ink">{r.status}</span>
                </li>
              ))}
            </ul>
          )}
          {booking.status === 'cancelled' && (booking.refunds ?? []).length === 0 && (
            <p className="mt-2 text-sm text-body">No refund was due for this cancellation.</p>
          )}
        </section>

        {booking.policySnapshot && (
          <section className="rounded-2xl border border-line bg-white p-4">
            <h2 className="font-serif text-xl text-ink">Policies at booking time</h2>
            <p className="mt-2 text-sm text-body">
              Check-in from {booking.policySnapshot.checkInTime}, check-out until {booking.policySnapshot.checkOutTime}
            </p>
            {tiers.length === 0 ? (
              <p className="text-sm text-body">No refund on cancellation.</p>
            ) : (
              <ul className="mt-1 list-disc pl-5 text-sm text-body">
                {tiers.map((t) => (
                  <li key={t.daysBeforeCheckIn}>
                    Cancel {t.daysBeforeCheckIn}+ days before check-in: {t.refundPercent}% refund
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {booking.canCancel && (
          <section className="rounded-2xl border border-line bg-white p-4">
            <h2 className="font-serif text-xl text-ink">Cancel</h2>
            <p className="mt-1 text-sm text-body">You can cancel the whole reservation before the check-in date.</p>
            <div className="mt-3">
              <CancelReservation bookingId={booking.id} />
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="font-serif text-xl text-ink">Your review</h2>
          {booking.review || booking.canReview ? (
            <div className="mt-3">
              <ReviewEditor bookingId={booking.id} existing={booking.review ?? null} />
            </div>
          ) : (
            <p className="mt-2 text-sm text-body">You can rate your stay after the check-out date.</p>
          )}
        </section>
      </div>
    </div>
  );
}
