'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { ConfirmDialog } from '@/components/ui';
import { usd } from './flight-utils';

// FLT-26, PAY-03: show the refund from the airline tiers first, then cancel after confirming

interface RefundPreview {
  totalPaid: number;
  daysBeforeDeparture: number;
  refundPercent: number;
  refundAmount: number;
}

function errorText(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.';
}

export function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [preview, setPreview] = useState<RefundPreview | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function askToCancel() {
    setBusy(true);
    setError(null);
    try {
      const p = await apiFetch<RefundPreview>(`/flight-bookings/${bookingId}/refund-preview`);
      setPreview(p);
      setOpen(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirmCancel() {
    setOpen(false);
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ refundAmount: number }>(`/flight-bookings/${bookingId}/cancel`, { method: 'POST' });
      setDone(
        res.refundAmount > 0
          ? `Booking cancelled. A refund of ${usd(res.refundAmount)} is on its way to your card.`
          : 'Booking cancelled. No refund applies.',
      );
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const message = preview
    ? preview.refundAmount > 0
      ? `The flight leaves in ${preview.daysBeforeDeparture} day(s). You will get back ${usd(preview.refundAmount)} (${preview.refundPercent}% of ${usd(preview.totalPaid)}). This cannot be undone.`
      : `The flight leaves in ${preview.daysBeforeDeparture} day(s), so no refund applies under the airline policy. This cannot be undone.`
    : '';

  if (done) return <p className="rounded-xl bg-sage-soft p-3 text-sm text-body">{done}</p>;

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void askToCancel()}
        disabled={busy}
        className="rounded-full border border-coral px-5 py-2.5 font-medium text-coral hover:bg-coral-soft disabled:opacity-50"
      >
        {busy ? 'Please wait...' : 'Cancel booking'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={open}
        message={message}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}