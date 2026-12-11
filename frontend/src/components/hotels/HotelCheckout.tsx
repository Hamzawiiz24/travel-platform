'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CountdownTimer } from '@/components/ui';
import { PolicyAcceptance } from '@/components/payments/PolicyAcceptance';
import { StripePayment } from '@/components/payments/StripePayment';

type Props = {
  bookingId: string;
  holdExpiresAt: string;
  totalPrice: number; // shown by StripePayment from the server-side amount
  currency: string;
  alreadyAccepted: boolean;
};

// HTL-18: 10-minute countdown. PAY-02: P2's shared PolicyAcceptance (accept before paying).
// PAY-01: P2's shared StripePayment - the card goes straight to Stripe (Stripe Elements), never to our backend;
// it polls GET /api/payments/:id until the backend confirms the booking, then we reload the page.
export default function HotelCheckout({ bookingId, holdExpiresAt, alreadyAccepted }: Props) {
  const router = useRouter();
  const [expired, setExpired] = useState(false);
  const [accepted, setAccepted] = useState(alreadyAccepted);

  if (expired) {
    return (
      <div className="rounded-2xl border border-coral bg-coral-soft p-6 text-center">
        <p className="font-serif text-xl text-ink">Your 10-minute hold has expired</p>
        <p className="mt-1 text-body">The rooms were released. Please search again.</p>
        <Link href="/hotels" className="mt-3 inline-block text-coral underline">
          Search hotels
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl bg-sand p-4">
        <span className="text-sm text-ink">Rooms held for you</span>
        <CountdownTimer expiresAt={holdExpiresAt} onExpire={() => setExpired(true)} />
      </div>

      <PolicyAcceptance bookingType="hotel" bookingId={bookingId} onAccepted={() => setAccepted(true)} />

      {accepted ? (
        <StripePayment bookingType="hotel" bookingId={bookingId} onConfirmed={() => router.refresh()} />
      ) : (
        <p className="text-sm text-muted">Accept the policies to continue to payment.</p>
      )}
    </div>
  );
}
