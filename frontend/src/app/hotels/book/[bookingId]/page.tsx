import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import BookingSummary from '@/components/hotels/BookingSummary';
import HotelCheckout from '@/components/hotels/HotelCheckout';
import { statusOf } from '@/components/hotels/api-errors';
import type { HotelBookingDetails } from '@/components/hotels/types';
import { requireRole, serverFetch } from '@/lib/server-api';

// Dynamic SSR (private booking, changes every minute) + Client checkout
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Complete your booking | Hotels' };

type PageProps = { params: Promise<{ bookingId: string }> };

function holdIsOver(holdExpiresAt: string | null): boolean {
  return !holdExpiresAt || new Date(holdExpiresAt).getTime() <= Date.now();
}

export default async function HotelCheckoutPage({ params }: PageProps) {
  await requireRole('user');
  const { bookingId } = await params;

  let booking: HotelBookingDetails;
  try {
    booking = await serverFetch<HotelBookingDetails>(`/hotel-bookings/${bookingId}`);
  } catch (err) {
    if (statusOf(err) === 404 || statusOf(err) === 400) notFound(); // not mine or does not exist (ACC-11)
    throw err;
  }

  const isHeld = booking.status === 'held' && !holdIsOver(booking.holdExpiresAt);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="font-serif text-3xl text-ink">
        {booking.status === 'confirmed' ? 'Booking confirmed' : 'Complete your booking'}
      </h1>

      <div className="mt-6 grid gap-6">
        {booking.status === 'confirmed' && (
          <div role="status" className="rounded-2xl bg-sage-soft p-6">
            <p className="text-sm text-body">Your booking reference</p>
            <p className="font-serif text-3xl text-ink">{booking.reference}</p>
            <p className="mt-2 text-sm text-body">A confirmation was added to your notifications.</p>
            <Link href={`/bookings/hotels/${booking.id}`} className="mt-3 inline-block text-coral underline">
              View reservation details
            </Link>
          </div>
        )}

        <BookingSummary booking={booking} />

        {isHeld && booking.holdExpiresAt && (
          <HotelCheckout
            bookingId={booking.id}
            holdExpiresAt={booking.holdExpiresAt}
            totalPrice={booking.totalPrice}
            currency={booking.currency}
            alreadyAccepted={!!booking.policyAcceptedAt}
          />
        )}

        {!isHeld && booking.status !== 'confirmed' && (
          <div className="rounded-2xl border border-coral bg-coral-soft p-6 text-center">
            <p className="font-serif text-xl text-ink">This reservation is {booking.status === 'held' ? 'expired' : booking.status}</p>
            <Link href="/hotels" className="mt-3 inline-block text-coral underline">
              Search hotels
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
