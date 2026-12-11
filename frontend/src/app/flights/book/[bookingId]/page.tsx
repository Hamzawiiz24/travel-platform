import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireRole, serverFetch } from '@/lib/server-api';
import { EmptyState } from '@/components/ui';
import { FlightBookingFlow } from '@/components/flights/FlightBookingFlow';
import type { FlightBookingSummary } from '@/components/flights/booking-types';

// FLT-19, FLT-21, FLT-22, PAY-02, PAY-01 - Dynamic SSR (private, per user) + client steps
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Complete your booking' };

type Policies = { baggagePolicy?: { extraBagPrice?: number; maxExtraBagsPerPassenger?: number } | null };

async function loadBooking(id: string): Promise<FlightBookingSummary> {
  try {
    return await serverFetch<FlightBookingSummary>(`/flight-bookings/${id}`);
  } catch (e) {
    if ((e as { status?: number }).status === 404) notFound();
    throw e;
  }
}

export default async function BookFlightPage({ params }: { params: Promise<{ bookingId: string }> }) {
  await requireRole(); // any logged-in user; the backend only returns the owner's booking
  const { bookingId } = await params;
  const booking = await loadBooking(bookingId);

  if (booking.status === 'confirmed') redirect(`/flights/book/${bookingId}/confirmation`);

  if (booking.status !== 'held') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="This booking is no longer available"
          description={
            booking.status === 'expired'
              ? 'The 10-minute hold expired and the seats were released.'
              : 'This booking was cancelled.'
          }
          action={
            <Link href="/flights" className="rounded-full bg-coral px-5 py-2.5 font-medium text-white">
              Search flights
            </Link>
          }
        />
      </div>
    );
  }

  const policies = await serverFetch<Policies>(`/bookings/flight/${bookingId}/policies`);
  const baggage = policies.baggagePolicy;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <h1 className="font-serif text-3xl text-ink">Complete your booking</h1>
      <FlightBookingFlow
        initial={booking}
        extraBagPrice={baggage?.extraBagPrice ?? 0}
        maxExtraBags={baggage?.maxExtraBagsPerPassenger ?? 0}
      />
    </div>
  );
}