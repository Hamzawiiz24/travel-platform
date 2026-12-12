'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { CABIN_CLASSES, type CabinClass } from '@/components/flights/FlightSearchForm';
import { card, errorText, inputClass, labelClass, primaryButton } from './types';

// FLT-03, FLT-04: create a flight; times are entered in each airport's LOCAL time

type CabinRow = { enabled: boolean; totalSeats: string; price: string; freeBags: string; maxKg: string };

function initialCabins(): Record<CabinClass, CabinRow> {
  const rows = {} as Record<CabinClass, CabinRow>;
  for (const c of CABIN_CLASSES) {
    rows[c.value] = { enabled: c.value === 'economy', totalSeats: '', price: '', freeBags: '1', maxKg: '23' };
  }
  return rows;
}

export function NewFlightForm() {
  const router = useRouter();
  const [flightNumber, setFlightNumber] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [departureLocal, setDepartureLocal] = useState('');
  const [arrivalLocal, setArrivalLocal] = useState('');
  const [cabins, setCabins] = useState(initialCabins);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateCabin(cls: CabinClass, patch: Partial<CabinRow>) {
    setCabins((current) => ({ ...current, [cls]: { ...current[cls], ...patch } }));
  }

  function buildBody(): { body?: unknown; problem?: string } {
    const number = flightNumber.trim().toUpperCase();
    const dep = from.trim().toUpperCase();
    const arr = to.trim().toUpperCase();
    if (!/^[A-Z0-9]{2,8}$/.test(number)) return { problem: 'The flight number must be 2-8 letters or digits, e.g. MS777.' };
    if (!/^[A-Z]{3}$/.test(dep) || !/^[A-Z]{3}$/.test(arr)) return { problem: 'Airports must be 3-letter codes, e.g. CAI.' };
    if (dep === arr) return { problem: 'Departure and arrival airports must be different.' };
    if (!departureLocal || !arrivalLocal) return { problem: 'Enter the departure and arrival date and time.' };

    const chosen = CABIN_CLASSES.filter((c) => cabins[c.value].enabled);
    if (chosen.length === 0) return { problem: 'Add at least one cabin.' };
    const cabinBody = [];
    for (const c of chosen) {
      const row = cabins[c.value];
      const totalSeats = Number(row.totalSeats);
      const price = Number(row.price);
      const freeBags = Number(row.freeBags);
      const maxBagWeightKg = Number(row.maxKg);
      if (!row.totalSeats.trim() || !Number.isInteger(totalSeats) || totalSeats < 1) {
        return { problem: `${c.label}: seats must be a whole number above 0.` };
      }
      if (!row.price.trim() || !(price > 0)) return { problem: `${c.label}: the price must be more than 0.` };
      if (!Number.isInteger(freeBags) || freeBags < 0) return { problem: `${c.label}: free bags must be 0 or more.` };
      if (!(maxBagWeightKg > 0)) return { problem: `${c.label}: max kg per bag must be more than 0.` };
      cabinBody.push({ class: c.value, totalSeats, price, freeBags, maxBagWeightKg });
    }

    return {
      body: {
        flightNumber: number,
        departureAirport: dep,
        arrivalAirport: arr,
        departureLocal,
        arrivalLocal,
        cabins: cabinBody,
      },
    };
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { body, problem } = buildBody();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const created = await apiFetch<{ id: string }>('/flights', { method: 'POST', body });
      router.push(`/moderator/airline/flights/${created.id}`);
    } catch (err) {
      // Backend checks: arrival after departure (in UTC), not in the past, known airports, unique flight per day
      setError(errorText(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <section className={card}>
        <h2 className="font-serif text-xl text-ink">Flight</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={labelClass}>
            Flight number
            <input className={`${inputClass} uppercase`} maxLength={8} value={flightNumber} onChange={(e) => setFlightNumber(e.target.value)} />
          </label>
          <label className={labelClass}>
            From (airport code)
            <input className={`${inputClass} uppercase`} maxLength={3} placeholder="CAI" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className={labelClass}>
            To (airport code)
            <input className={`${inputClass} uppercase`} maxLength={3} placeholder="DXB" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label className={labelClass}>
            Departure (local time at the departure airport)
            <input type="datetime-local" className={inputClass} value={departureLocal} onChange={(e) => setDepartureLocal(e.target.value)} />
          </label>
          <label className={labelClass}>
            Arrival (local time at the arrival airport)
            <input type="datetime-local" className={inputClass} value={arrivalLocal} onChange={(e) => setArrivalLocal(e.target.value)} />
          </label>
        </div>
      </section>

      <section className={card}>
        <h2 className="font-serif text-xl text-ink">Cabins</h2>
        <p className="text-sm text-body">Each cabin class can be added once.</p>
        {CABIN_CLASSES.map((c) => {
          const row = cabins[c.value];
          return (
            <div key={c.value} className="grid items-end gap-3 rounded-xl border border-line p-3 sm:grid-cols-[160px_repeat(4,1fr)]">
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-coral"
                  checked={row.enabled}
                  onChange={(e) => updateCabin(c.value, { enabled: e.target.checked })}
                />
                {c.label}
              </label>
              <label className={labelClass}>
                Seats
                <input type="number" min={1} disabled={!row.enabled} className={inputClass} value={row.totalSeats} onChange={(e) => updateCabin(c.value, { totalSeats: e.target.value })} />
              </label>
              <label className={labelClass}>
                Price per seat (EGP)
                <input type="number" min={0} step="0.01" disabled={!row.enabled} className={inputClass} value={row.price} onChange={(e) => updateCabin(c.value, { price: e.target.value })} />
              </label>
              <label className={labelClass}>
                Free bags
                <input type="number" min={0} disabled={!row.enabled} className={inputClass} value={row.freeBags} onChange={(e) => updateCabin(c.value, { freeBags: e.target.value })} />
              </label>
              <label className={labelClass}>
                Max kg per bag
                <input type="number" min={1} disabled={!row.enabled} className={inputClass} value={row.maxKg} onChange={(e) => updateCabin(c.value, { maxKg: e.target.value })} />
              </label>
            </div>
          );
        })}
      </section>

      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      <button type="submit" className={primaryButton} disabled={saving}>
        {saving ? 'Creating...' : 'Create flight'}
      </button>
    </form>
  );
}