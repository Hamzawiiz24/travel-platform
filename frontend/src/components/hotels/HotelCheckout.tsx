'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button, CountdownTimer } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { errorText } from './api-errors';

type Policies = {
  cancellationTiers: { daysBeforeCheckIn: number; refundPercent: number }[];
  checkInTime: string;
  checkOutTime: string;
  otherRules: string;
  policyAcceptedAt: string | null;
};

type Props = {
  bookingId: string;
  holdExpiresAt: string;
  totalPrice: number;
  currency: string;
  alreadyAccepted: boolean;
};

// HTL-18 countdown + PAY-02 policies + PAY-01 payment.
// TEMPORARY payment step: pays with Stripe's test card through the backend until P2's
// shared PolicyAcceptance / StripePayment components are merged; then we swap them in here.
export default function HotelCheckout({ bookingId, holdExpiresAt, totalPrice, currency, alreadyAccepted }: Props) {
  const router = useRouter();
  const [expired, setExpired] = useState(false);
  const [policies, setPolicies] = useState<Policies | null>(null);
  const [accepted, setAccepted] = useState(alreadyAccepted);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch<Policies>(`/bookings/hotel/${bookingId}/policies`)
      .then((data) => {
        if (active) setPolicies(data);
      })
      .catch((err) => {
        if (active) setError(errorText(err));
      });
    return () => {
      active = false;
    };
  }, [bookingId]);

  async function acceptPolicies() {
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/bookings/hotel/${bookingId}/accept-policies`, { method: 'POST' });
      setAccepted(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    setBusy(true);
    setError('');
    try {
      const payment = await apiFetch<{ status: string; failureReason: string | null }>('/payments', {
        method: 'POST',
        body: { bookingType: 'hotel', bookingId, testPaymentMethod: 'pm_card_visa' },
      });
      if (payment.status === 'failed') {
        setError(payment.failureReason ?? 'Payment failed, please try again');
        setBusy(false);
        return;
      }
      router.refresh(); // the server page re-loads the booking and shows the confirmation
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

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

  const tiers = [...(policies?.cancellationTiers ?? [])].sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl bg-sand p-4">
        <span className="text-sm text-ink">Rooms held for you</span>
        <CountdownTimer expiresAt={holdExpiresAt} onExpire={() => setExpired(true)} />
      </div>

      <div className="rounded-2xl border border-line bg-white p-4">
        <h2 className="font-serif text-xl text-ink">Hotel policies</h2>
        {!policies ? (
          <p className="mt-2 text-sm text-muted">Loading policies...</p>
        ) : (
          <div className="mt-2 space-y-2 text-sm text-body">
            <p>
              Check-in from {policies.checkInTime}, check-out until {policies.checkOutTime}
            </p>
            {tiers.length === 0 ? (
              <p>No refund on cancellation.</p>
            ) : (
              <ul className="list-disc pl-5">
                {tiers.map((t) => (
                  <li key={t.daysBeforeCheckIn}>
                    Cancel {t.daysBeforeCheckIn}+ days before check-in: {t.refundPercent}% refund
                  </li>
                ))}
                <li>Later than that: no refund</li>
              </ul>
            )}
            {policies.otherRules && <p>{policies.otherRules}</p>}
          </div>
        )}

        {!accepted ? (
          <div className="mt-4 space-y-3">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" className="h-4 w-4 accent-coral" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
              I have read and accept the hotel policies
            </label>
            <Button type="button" variant="secondary" disabled={!checked || !policies} loading={busy} onClick={acceptPolicies}>
              Accept policies
            </Button>
          </div>
        ) : (
          <p className="mt-4 text-sm text-ink">Policies accepted.</p>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-white p-4">
        <h2 className="font-serif text-xl text-ink">Payment</h2>
        <p className="mt-1 text-sm text-body">Total: {formatMoney(totalPrice, currency)}</p>
        <p className="mt-1 text-xs text-muted">Test mode: pays with the Stripe test card (no real money).</p>
        <div className="mt-3">
          <Button type="button" variant="primary" fullWidth disabled={!accepted} loading={busy && accepted} onClick={pay}>
            Pay {formatMoney(totalPrice, currency)}
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
    </div>
  );
}
