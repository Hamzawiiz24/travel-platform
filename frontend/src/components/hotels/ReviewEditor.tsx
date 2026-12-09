'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, ConfirmDialog } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { errorText } from './api-errors';

type Review = { _id: string; rating: number; comment: string };

type Props = { bookingId: string; existing: Review | null };

const MAX = 1000; // HTL-23: review text max 1000 characters

// HTL-23: one rating (1-5) + optional text per completed stay; edit and delete with confirmation
export default function ReviewEditor({ bookingId, existing }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(!existing);
  const [rating, setRating] = useState(existing?.rating ?? 5);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save() {
    if (rating < 1 || rating > 5) return setError('Choose a rating from 1 to 5');
    if (comment.length > MAX) return setError(`The review can be at most ${MAX} characters`);
    setBusy(true);
    setError('');
    try {
      if (existing) {
        await apiFetch(`/reviews/${existing._id}`, { method: 'PATCH', body: { rating, comment } });
      } else {
        await apiFetch(`/hotel-bookings/${bookingId}/review`, { method: 'POST', body: { rating, comment } });
      }
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    setBusy(true);
    try {
      await apiFetch(`/reviews/${existing._id}`, { method: 'DELETE' });
      setConfirmDelete(false);
      setEditing(true);
      setRating(5);
      setComment('');
      router.refresh();
    } catch (err) {
      setError(errorText(err));
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }

  if (existing && !editing) {
    return (
      <div className="space-y-2">
        <p className="text-coral" aria-label={`${existing.rating} out of 5`}>
          {'\u2605'.repeat(existing.rating)}
        </p>
        {existing.comment && <p className="text-body">{existing.comment}</p>}
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={() => setEditing(true)}>
            Edit review
          </Button>
          <Button type="button" variant="ghost" onClick={() => setConfirmDelete(true)}>
            Delete review
          </Button>
        </div>
        {error && <p className="text-sm text-coral">{error}</p>}
        <ConfirmDialog
          open={confirmDelete}
          message="Delete your review? The hotel rating will be recalculated."
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="rv-rating" className="mb-1 block text-sm font-medium text-ink">
          Rating
        </label>
        <select
          id="rv-rating"
          className="rounded-lg border border-line bg-white px-3 py-2 text-ink"
          value={rating}
          onChange={(e) => setRating(Number(e.target.value))}
        >
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} - {'\u2605'.repeat(n)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="rv-comment" className="mb-1 block text-sm font-medium text-ink">
          Your review (optional)
        </label>
        <textarea
          id="rv-comment"
          rows={4}
          maxLength={MAX}
          className="w-full rounded-lg border border-line bg-white px-3 py-2 text-ink"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
        <p className="text-right text-xs text-muted">
          {comment.length} / {MAX}
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="primary" loading={busy} onClick={save}>
          {existing ? 'Save changes' : 'Post review'}
        </Button>
        {existing && (
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}
