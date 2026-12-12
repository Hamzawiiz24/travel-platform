'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { card, errorText, inputClass, labelClass, primaryButton, secondaryButton, type Airline } from './types';

// FLT-08: baggage policy; FLT-09: cancellation tiers (days before departure -> refund %)

type TierRow = { days: string; percent: string };

export function PoliciesForm({ airline }: { airline: Airline }) {
  const router = useRouter();

  const [price, setPrice] = useState(String(airline.baggagePolicy?.extraBagPrice ?? ''));
  const [maxBags, setMaxBags] = useState(String(airline.baggagePolicy?.maxExtraBagsPerPassenger ?? 0));
  const [bagSaving, setBagSaving] = useState(false);
  const [bagMessage, setBagMessage] = useState<string | null>(null);
  const [bagError, setBagError] = useState<string | null>(null);

  const [rows, setRows] = useState<TierRow[]>(
    (airline.cancellationPolicy?.tiers ?? []).map((t) => ({
      days: String(t.daysBeforeDeparture),
      percent: String(t.refundPercent),
    })),
  );
  const [tierSaving, setTierSaving] = useState(false);
  const [tierMessage, setTierMessage] = useState<string | null>(null);
  const [tierError, setTierError] = useState<string | null>(null);

  async function saveBaggage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBagMessage(null);
    const p = Number(price);
    const m = Number(maxBags);
    if (!price.trim() || !Number.isFinite(p) || p <= 0) {
      setBagError('The extra bag price must be more than 0.');
      return;
    }
    if (!Number.isInteger(m) || m < 0) {
      setBagError('Max extra bags must be a whole number (0 or more).');
      return;
    }
    setBagError(null);
    setBagSaving(true);
    try {
      await apiFetch(`/airlines/${airline._id}/baggage-policy`, {
        method: 'PUT',
        body: { extraBagPrice: p, maxExtraBagsPerPassenger: m },
      });
      setBagMessage('Baggage policy saved.');
      router.refresh();
    } catch (err) {
      setBagError(errorText(err));
    } finally {
      setBagSaving(false);
    }
  }

  function updateRow(index: number, patch: Partial<TierRow>) {
    setRows((current) => current.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  async function saveTiers(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTierMessage(null);
    const tiers = rows.map((r) => ({ daysBeforeDeparture: Number(r.days), refundPercent: Number(r.percent) }));
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      if (!rows[i].days.trim() || !Number.isInteger(t.daysBeforeDeparture) || t.daysBeforeDeparture < 0) {
        setTierError(`Row ${i + 1}: days must be a whole number (0 or more).`);
        return;
      }
      if (!rows[i].percent.trim() || !Number.isFinite(t.refundPercent) || t.refundPercent < 0 || t.refundPercent > 100) {
        setTierError(`Row ${i + 1}: the refund must be between 0 and 100%.`);
        return;
      }
    }
    if (new Set(tiers.map((t) => t.daysBeforeDeparture)).size !== tiers.length) {
      setTierError('Each "days before departure" value can be used only once.');
      return;
    }
    setTierError(null);
    setTierSaving(true);
    try {
      await apiFetch(`/airlines/${airline._id}/cancellation-policy`, { method: 'PUT', body: { tiers } });
      // Show them sorted like the backend stores them (highest days first)
      setRows(
        [...tiers]
          .sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture)
          .map((t) => ({ days: String(t.daysBeforeDeparture), percent: String(t.refundPercent) })),
      );
      setTierMessage('Cancellation policy saved.');
      router.refresh();
    } catch (err) {
      setTierError(errorText(err));
    } finally {
      setTierSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={saveBaggage} noValidate className={card}>
        <h2 className="font-serif text-xl text-ink">Extra baggage</h2>
        <label className={labelClass}>
          Price per extra bag (EGP)
          <input type="number" min={0} step="0.01" className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label className={labelClass}>
          Max extra bags per passenger
          <input type="number" min={0} step="1" className={inputClass} value={maxBags} onChange={(e) => setMaxBags(e.target.value)} />
        </label>
        {bagError && (
          <p role="alert" className="text-sm text-coral">
            {bagError}
          </p>
        )}
        {bagMessage && <p className="text-sm text-sage">{bagMessage}</p>}
        <button type="submit" className={primaryButton} disabled={bagSaving}>
          {bagSaving ? 'Saving...' : 'Save baggage policy'}
        </button>
      </form>

      <form onSubmit={saveTiers} noValidate className={card}>
        <h2 className="font-serif text-xl text-ink">Cancellation tiers</h2>
        <p className="text-sm text-body">
          Cancelling at least the given number of days before departure refunds that percentage. Later than the lowest
          tier means no refund.
        </p>
        {rows.length === 0 && <p className="text-sm text-muted">No tiers yet: cancellations get no refund.</p>}
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <label className={labelClass}>
              Days before departure
              <input type="number" min={0} step="1" className={inputClass} value={r.days} onChange={(e) => updateRow(i, { days: e.target.value })} />
            </label>
            <label className={labelClass}>
              Refund %
              <input
                type="number"
                min={0}
                max={100}
                className={inputClass}
                value={r.percent}
                onChange={(e) => updateRow(i, { percent: e.target.value })}
              />
            </label>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => setRows((current) => current.filter((_, j) => j !== i))}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className={secondaryButton}
          disabled={rows.length >= 10}
          onClick={() => setRows((current) => [...current, { days: '', percent: '' }])}
        >
          Add tier
        </button>
        {tierError && (
          <p role="alert" className="text-sm text-coral">
            {tierError}
          </p>
        )}
        {tierMessage && <p className="text-sm text-sage">{tierMessage}</p>}
        <div>
          <button type="submit" className={primaryButton} disabled={tierSaving}>
            {tierSaving ? 'Saving...' : 'Save cancellation policy'}
          </button>
        </div>
      </form>
    </div>
  );
}