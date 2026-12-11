'use client';

import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';

// PAY-02: shows the provider policies of a held booking and records the user's acceptance.
// Shared by flights (P2) and hotels (P3).

export type BookingType = 'flight' | 'hotel';

interface RefundTier {
  daysBeforeDeparture?: number; // flights
  daysBeforeCheckIn?: number; // hotels
  refundPercent: number;
}

export interface BookingPolicies {
  bookingType: BookingType;
  bookingId: string;
  policyAcceptedAt?: string | null;
  cancellationPolicy?: { tiers?: RefundTier[]; description?: string } | null;
  // flights
  baggagePolicy?: { extraBagPrice?: number; maxExtraBagsPerPassenger?: number } | null;
  freeBaggagePerSegment?: { cabinClass: string; bags: number; maxKgPerBag: number }[];
  // hotels
  checkInTime?: string;
  checkOutTime?: string;
}

interface PolicyAcceptanceProps {
  bookingType: BookingType;
  bookingId: string;
  // Called once the policies are accepted (also on load if they were accepted before)
  onAccepted?: (acceptedAt: string) => void;
}

function errorText(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';
}

function tierDays(t: RefundTier): number {
  return t.daysBeforeDeparture ?? t.daysBeforeCheckIn ?? 0;
}

export function PolicyAcceptance({ bookingType, bookingId, onAccepted }: PolicyAcceptanceProps) {
  const [policies, setPolicies] = useState<BookingPolicies | null>(null);
  const [acceptedAt, setAcceptedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Keep the latest callback without re-running the fetch effect
  const onAcceptedRef = useRef(onAccepted);
  useEffect(() => {
    onAcceptedRef.current = onAccepted;
  }, [onAccepted]);

  useEffect(() => {
    let alive = true;
    apiFetch<BookingPolicies>(`/bookings/${bookingType}/${bookingId}/policies`)
      .then((data) => {
        if (!alive) return;
        setPolicies(data);
        if (data.policyAcceptedAt) {
          setAcceptedAt(data.policyAcceptedAt);
          onAcceptedRef.current?.(data.policyAcceptedAt);
        }
      })
      .catch((e) => {
        if (alive) setError(errorText(e));
      });
    return () => {
      alive = false;
    };
  }, [bookingType, bookingId]);

  async function accept() {
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<{ policyAcceptedAt: string }>(
        `/bookings/${bookingType}/${bookingId}/accept-policies`,
        { method: 'POST' },
      );
      setAcceptedAt(res.policyAcceptedAt);
      onAccepted?.(res.policyAcceptedAt);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  if (!policies) {
    return error ? (
      <p role="alert" className="text-sm text-coral">{error}</p>
    ) : (
      <p className="text-sm text-muted">Loading policies...</p>
    );
  }

  const tiers = [...(policies.cancellationPolicy?.tiers ?? [])].sort((a, b) => tierDays(b) - tierDays(a));
  const when = bookingType === 'flight' ? 'departure' : 'check-in';
  const baggage = policies.baggagePolicy;

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-white p-5">
      <h3 className="font-serif text-lg text-ink">Booking policies</h3>

      <div>
        <h4 className="font-medium text-ink">Cancellation</h4>
        {policies.cancellationPolicy?.description && (
          <p className="text-sm text-body">{policies.cancellationPolicy.description}</p>
        )}
        {tiers.length > 0 ? (
          <ul className="mt-1 list-disc pl-5 text-sm text-body">
            {tiers.map((t, i) => (
              <li key={i}>
                {tierDays(t)}+ days before {when}: {t.refundPercent}% refund
              </li>
            ))}
            <li>Later than that: no refund</li>
          </ul>
        ) : (
          <p className="text-sm text-body">No refund on cancellation.</p>
        )}
      </div>

      {bookingType === 'flight' && (
        <div>
          <h4 className="font-medium text-ink">Baggage</h4>
          <ul className="mt-1 list-disc pl-5 text-sm text-body">
            {(policies.freeBaggagePerSegment ?? []).map((s, i) => (
              <li key={i}>
                Flight {i + 1} ({s.cabinClass}): {s.bags} free bag(s), up to {s.maxKgPerBag} kg each
              </li>
            ))}
            {baggage && baggage.extraBagPrice !== undefined && (
              <li>
                Extra bags: ${baggage.extraBagPrice.toFixed(2)} each, max {baggage.maxExtraBagsPerPassenger ?? 0} per
                passenger
              </li>
            )}
          </ul>
        </div>
      )}

      {bookingType === 'hotel' && (policies.checkInTime || policies.checkOutTime) && (
        <div>
          <h4 className="font-medium text-ink">Check-in / check-out</h4>
          <p className="text-sm text-body">
            Check-in from {policies.checkInTime ?? '-'}, check-out until {policies.checkOutTime ?? '-'}
          </p>
        </div>
      )}

      <label className="flex items-start gap-3 text-sm text-body">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 accent-coral"
          checked={acceptedAt !== null}
          disabled={acceptedAt !== null || saving}
          onChange={(e) => {
            if (e.target.checked) void accept();
          }}
        />
        <span>I have read and accept the cancellation and {bookingType === 'flight' ? 'baggage' : 'check-in'} policies.</span>
      </label>

      {saving && <p className="text-sm text-muted">Saving...</p>}
      {acceptedAt && (
        <p className="text-sm text-sage">Accepted on {new Date(acceptedAt).toLocaleString()}</p>
      )}
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
    </section>
  );
}