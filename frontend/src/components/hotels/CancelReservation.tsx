'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, ConfirmDialog } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { errorText } from './api-errors';

type Preview = {
  totalPaid: number;
  daysBeforeCheckIn: number;
  refundPercent: number;
  refundAmount: number;
  currency: string;
};

// HTL-21: show the refund from the hotel tiers FIRST, then cancel after confirmation (GEN-03)
export default function CancelReservation({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function start() {
    setBusy(true);
    setError('');
    try {
      const data = await apiFetch<Preview>(`/hotel-bookings/${bookingId}/refund-preview`);
      setPreview(data);
      setOpen(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmCancel() {
    setBusy(true);
    try {
      await apiFetch(`/hotel-bookings/${bookingId}/cancel`, { method: 'POST' });
      setOpen(false);
      router.refresh(); // server page re-loads: status Cancelled + refund status (PAY-03)
    } catch (err) {
      setError(errorText(err));
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  const message = preview
    ? `Cancel the whole reservation? You will get ${formatMoney(preview.refundAmount, preview.currency)} back (${preview.refundPercent}% refund, ${preview.daysBeforeCheckIn} days before check-in). This cannot be undone.`
    : '';

  return (
    <div>
      <Button type="button" variant="danger" loading={busy && !open} onClick={start}>
        Cancel reservation
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-coral">
          {error}
        </p>
      )}
      <ConfirmDialog open={open} message={message} onConfirm={confirmCancel} onCancel={() => setOpen(false)} />
    </div>
  );
}
