'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button, ConfirmDialog } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { errorText } from './api-errors';

type Range = { from: string; to: string };
type Props = { hotelId: string; roomId: string; ranges: Range[] };

const fieldClass = 'rounded-lg border border-line bg-white px-3 py-2 text-ink';
const day = (iso: string) => iso.slice(0, 10);

// HTL-04: non-overlapping bookable ranges. HTL-05: remove bookable dates (not over reservations).
// HTL-06: block / unblock dates (rejected if they overlap a confirmed or pending reservation).
export default function RoomAvailabilityEditor({ hotelId, roomId, ranges }: Props) {
  const router = useRouter();
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const [blockFrom, setBlockFrom] = useState('');
  const [blockTo, setBlockTo] = useState('');
  const [toRemove, setToRemove] = useState<Range | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  function checkDates(from: string, to: string): string {
    if (!from || !to) return 'Choose both dates';
    if (to < from) return 'The last night cannot be before the first night';
    return '';
  }

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      setInfo(await action());
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function addRange() {
    const problem = checkDates(rangeFrom, rangeTo);
    if (problem) return setError(problem);
    void run(async () => {
      await apiFetch(`/hotels/${hotelId}/rooms/${roomId}/availability`, { method: 'POST', body: { from: rangeFrom, to: rangeTo } });
      setRangeFrom('');
      setRangeTo('');
      return 'Bookable range added.';
    });
  }

  function removeRange() {
    if (!toRemove) return;
    const range = toRemove;
    setToRemove(null);
    void run(async () => {
      await apiFetch(`/hotels/${hotelId}/rooms/${roomId}/availability`, {
        method: 'PATCH',
        body: { action: 'remove-range', from: day(range.from), to: day(range.to) },
      });
      return 'Bookable range removed.';
    });
  }

  function changeBlock(action: 'block' | 'unblock') {
    const problem = checkDates(blockFrom, blockTo);
    if (problem) return setError(problem);
    void run(async () => {
      const result = await apiFetch<{ nightsBlocked?: number; nightsUnblocked?: number }>(
        `/hotels/${hotelId}/rooms/${roomId}/availability`,
        { method: 'PATCH', body: { action, from: blockFrom, to: blockTo } },
      );
      return action === 'block'
        ? `${result.nightsBlocked ?? 0} night(s) blocked.`
        : `${result.nightsUnblocked ?? 0} night(s) unblocked.`;
    });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <h2 className="font-serif text-xl text-ink">Bookable dates</h2>
        <p className="text-sm text-body">The room can only be booked inside these ranges. Ranges cannot overlap.</p>
        {ranges.length === 0 ? (
          <p className="text-sm text-coral">No bookable dates yet - this room cannot be booked.</p>
        ) : (
          <ul className="space-y-2">
            {ranges.map((r) => (
              <li key={r.from} className="flex items-center justify-between rounded-lg bg-sand px-3 py-2 text-sm text-ink">
                {formatDate(r.from)} to {formatDate(r.to)} (last night)
                <button type="button" className="text-coral hover:underline" onClick={() => setToRemove(r)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm text-ink">
            First night
            <input type="date" className={`ml-2 ${fieldClass}`} value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)} />
          </label>
          <label className="text-sm text-ink">
            Last night
            <input type="date" className={`ml-2 ${fieldClass}`} value={rangeTo} onChange={(e) => setRangeTo(e.target.value)} />
          </label>
          <Button type="button" variant="primary" loading={busy} onClick={addRange}>
            Add range
          </Button>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
        <h2 className="font-serif text-xl text-ink">Block dates</h2>
        <p className="text-sm text-body">Blocked nights cannot be booked. Nights with reservations cannot be blocked.</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm text-ink">
            From
            <input type="date" className={`ml-2 ${fieldClass}`} value={blockFrom} onChange={(e) => setBlockFrom(e.target.value)} />
          </label>
          <label className="text-sm text-ink">
            To (last night)
            <input type="date" className={`ml-2 ${fieldClass}`} value={blockTo} onChange={(e) => setBlockTo(e.target.value)} />
          </label>
          <Button type="button" variant="secondary" loading={busy} onClick={() => changeBlock('block')}>
            Block
          </Button>
          <Button type="button" variant="ghost" loading={busy} onClick={() => changeBlock('unblock')}>
            Unblock
          </Button>
        </div>
        <Link href="/moderator/hotel/availability" className="text-sm text-coral underline">
          See the calendar
        </Link>
      </section>

      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      {info && <p className="text-sm text-ink">{info}</p>}

      <ConfirmDialog
        open={toRemove !== null}
        message={toRemove ? `Remove the bookable range ${day(toRemove.from)} to ${day(toRemove.to)}?` : ''}
        onConfirm={removeRange}
        onCancel={() => setToRemove(null)}
      />
    </div>
  );
}
