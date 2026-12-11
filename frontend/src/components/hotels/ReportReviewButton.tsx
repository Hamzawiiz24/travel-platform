'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { errorText, statusOf } from './api-errors';

type Props = { reviewId: string; isLoggedIn: boolean; returnTo: string };

// GEN-09: report a review with a reason, at most once per review (Person 4's POST /api/reports)
export default function ReportReviewButton({ reviewId, isLoggedIn, returnTo }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  async function submit() {
    const text = reason.trim();
    if (text.length < 3 || text.length > 500) return setError('The reason must be 3 to 500 characters');
    setBusy(true);
    setError('');
    try {
      await apiFetch('/reports', { method: 'POST', body: { targetType: 'review', targetId: reviewId, reason: text } });
      setDone('Thank you, the review was reported.');
    } catch (err) {
      if (statusOf(err) === 409) setDone('You already reported this review.');
      else setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  // ACC-10: a guest goes to login first and comes back to the hotel page
  if (!isLoggedIn) {
    return (
      <Link href={`/login?next=${encodeURIComponent(returnTo)}`} className="text-xs text-muted underline hover:text-coral">
        Report
      </Link>
    );
  }
  if (done) return <p className="text-xs text-muted">{done}</p>;
  if (!open) {
    return (
      <button type="button" className="text-xs text-muted underline hover:text-coral" onClick={() => setOpen(true)}>
        Report
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      <label htmlFor={`report-${reviewId}`} className="block text-xs font-medium text-ink">
        Why are you reporting this review?
      </label>
      <textarea
        id={`report-${reviewId}`}
        rows={2}
        maxLength={500}
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      {error && <p className="text-xs text-coral">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" variant="danger" loading={busy} onClick={submit}>
          Send report
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
