'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { errorText } from './api-errors';

type Tier = { daysBeforeCheckIn: string; refundPercent: string };

type Props = {
  hotelId: string;
  tiers: { daysBeforeCheckIn: number; refundPercent: number }[];
  otherRules: string;
};

const fieldClass = 'w-24 rounded-lg border border-line bg-white px-2 py-1 text-ink';

// HTL-10: cancellation tiers (unique days-before-check-in threshold >= 0, refund 0-100%) + other rules
export default function HotelPoliciesEditor({ hotelId, tiers, otherRules }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState<Tier[]>(
    tiers.map((t) => ({ daysBeforeCheckIn: String(t.daysBeforeCheckIn), refundPercent: String(t.refundPercent) })),
  );
  const [rules, setRules] = useState(otherRules);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  function change(index: number, key: keyof Tier, value: string) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [key]: value } : r)));
  }

  function validate(): string {
    const seen = new Set<number>();
    for (const r of rows) {
      const days = Number(r.daysBeforeCheckIn);
      const pct = Number(r.refundPercent);
      if (r.daysBeforeCheckIn === '' || !Number.isInteger(days) || days < 0) return 'Days must be a whole number of 0 or more';
      if (r.refundPercent === '' || Number.isNaN(pct) || pct < 0 || pct > 100) return 'Refund must be between 0 and 100%';
      if (seen.has(days)) return 'Each days-before-check-in threshold must be unique';
      seen.add(days);
    }
    return '';
  }

  async function save() {
    setSaved(false);
    const problem = validate();
    setError(problem);
    if (problem) return;
    setSaving(true);
    try {
      await apiFetch(`/hotels/${hotelId}/policies`, {
        method: 'PUT',
        body: {
          cancellationTiers: rows.map((r) => ({
            daysBeforeCheckIn: Number(r.daysBeforeCheckIn),
            refundPercent: Number(r.refundPercent),
          })),
          otherRules: rules,
        },
      });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-white p-4">
      <h2 className="font-serif text-xl text-ink">Cancellation tiers</h2>
      <p className="text-sm text-body">
        The refund uses the tier with the highest threshold that is not more than the days left before check-in. If none
        applies, there is no refund.
      </p>

      {rows.length === 0 && <p className="text-sm text-muted">No tiers: cancellations get no refund.</p>}
      <ul className="space-y-2">
        {rows.map((row, index) => (
          <li key={index} className="flex flex-wrap items-center gap-2 text-sm text-ink">
            Cancel
            <input
              type="number"
              min={0}
              aria-label="Days before check-in"
              className={fieldClass}
              value={row.daysBeforeCheckIn}
              onChange={(e) => change(index, 'daysBeforeCheckIn', e.target.value)}
            />
            or more days before check-in:
            <input
              type="number"
              min={0}
              max={100}
              aria-label="Refund percent"
              className={fieldClass}
              value={row.refundPercent}
              onChange={(e) => change(index, 'refundPercent', e.target.value)}
            />
            % refund
            <button type="button" className="text-coral hover:underline" onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" onClick={() => setRows((prev) => [...prev, { daysBeforeCheckIn: '', refundPercent: '' }])}>
        Add tier
      </Button>

      <div>
        <label htmlFor="p-rules" className="mb-1 block text-sm font-medium text-ink">
          Other rules
        </label>
        <textarea
          id="p-rules"
          rows={3}
          maxLength={1000}
          className="w-full rounded-lg border border-line bg-white px-3 py-2 text-ink"
          value={rules}
          onChange={(e) => setRules(e.target.value)}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      {saved && <p className="text-sm text-ink">Saved. New bookings use these policies; existing ones keep theirs.</p>}
      <Button type="button" variant="primary" loading={saving} onClick={save}>
        Save policies
      </Button>
    </section>
  );
}
