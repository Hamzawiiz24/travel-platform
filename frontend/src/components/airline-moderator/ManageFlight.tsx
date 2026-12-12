'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { ConfirmDialog } from '@/components/ui';
import { cabinLabel, type CabinOption, type FlightView } from '@/components/flights/flight-utils';
import { card, errorText, inputClass, labelClass, primaryButton, secondaryButton } from './types';

// FLT-05 edit times/prices/seats, FLT-06 cancel flight, FLT-29 export passengers

export interface CabinSeats {
  class: string;
  totalSeats: number;
  seatsRemaining: number;
}

// UTC time -> "2026-12-20T09:30" in the airport's time zone (value for <input type="datetime-local">)
function localInputValue(utc: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(utc));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

interface ManageFlightProps {
  flight: FlightView;
  seats: CabinSeats[];
  editable: boolean; // only Scheduled flights can change (FLT-30)
}

export function ManageFlight({ flight, seats, editable }: ManageFlightProps) {
  return (
    <div className="space-y-6">
      <ScheduleForm flight={flight} editable={editable} />

      <section className={card}>
        <h2 className="font-serif text-xl text-ink">Cabins</h2>
        {flight.cabins.map((c) => (
          <CabinRow
            key={c.id}
            flightId={flight.id}
            cabin={c}
            totalSeats={seats.find((s) => s.class === c.class)?.totalSeats}
            editable={editable}
          />
        ))}
      </section>

      <div className="flex flex-wrap items-start gap-3">
        <ExportCsvButton flightId={flight.id} flightNumber={flight.flightNumber} />
        {editable && <CancelFlightButton flightId={flight.id} />}
      </div>
    </div>
  );
}

function ScheduleForm({ flight, editable }: { flight: FlightView; editable: boolean }) {
  const router = useRouter();
  const [dep, setDep] = useState(localInputValue(flight.departure.timeUtc, flight.departure.timezone));
  const [arr, setArr] = useState(localInputValue(flight.arrival.timeUtc, flight.arrival.timezone));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    if (!dep || !arr) {
      setError('Enter the departure and arrival date and time.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await apiFetch(`/flights/${flight.id}`, { method: 'PATCH', body: { departureLocal: dep, arrivalLocal: arr } });
      setMessage('Schedule saved. Passengers with confirmed bookings were notified.');
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={card}>
      <h2 className="font-serif text-xl text-ink">Schedule</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Departure (local time at {flight.departure.airport})
          <input type="datetime-local" disabled={!editable} className={inputClass} value={dep} onChange={(e) => setDep(e.target.value)} />
        </label>
        <label className={labelClass}>
          Arrival (local time at {flight.arrival.airport})
          <input type="datetime-local" disabled={!editable} className={inputClass} value={arr} onChange={(e) => setArr(e.target.value)} />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      {message && <p className="text-sm text-sage">{message}</p>}
      {editable && (
        <button type="submit" className={primaryButton} disabled={saving}>
          {saving ? 'Saving...' : 'Save schedule'}
        </button>
      )}
    </form>
  );
}

function CabinRow({
  flightId,
  cabin,
  totalSeats,
  editable,
}: {
  flightId: string;
  cabin: CabinOption;
  totalSeats?: number;
  editable: boolean;
}) {
  const router = useRouter();
  const [price, setPrice] = useState(String(cabin.price));
  const [seats, setSeats] = useState(totalSeats !== undefined ? String(totalSeats) : '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setMessage(null);
    const body: Record<string, number> = {};
    const p = Number(price);
    if (p !== cabin.price) {
      if (!(p > 0)) {
        setError('The price must be more than 0.');
        return;
      }
      body.price = p;
    }
    if (totalSeats !== undefined && seats.trim()) {
      const s = Number(seats);
      if (s !== totalSeats) {
        if (!Number.isInteger(s) || s < 1) {
          setError('Seats must be a whole number above 0.');
          return;
        }
        body.totalSeats = s;
      }
    }
    if (Object.keys(body).length === 0) {
      setError(null);
      setMessage('Nothing changed.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await apiFetch(`/flights/${flightId}/cabins/${cabin.id}`, { method: 'PATCH', body });
      setMessage('Saved.');
      router.refresh();
    } catch (err) {
      // e.g. "Cannot reduce seats below 12 already booked or held"
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid items-end gap-3 border-t border-line pt-3 sm:grid-cols-[160px_1fr_1fr_auto]">
      <div>
        <p className="font-medium text-ink">{cabinLabel(cabin.class)}</p>
        <p className="text-xs text-muted">
          {cabin.seatsRemaining} seats left - {cabin.freeBags} x {cabin.maxBagWeightKg} kg free
        </p>
      </div>
      <label className={labelClass}>
        Price per seat (EGP)
        <input type="number" min={0} step="0.01" disabled={!editable} className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} />
      </label>
      <label className={labelClass}>
        Total seats
        <input type="number" min={1} disabled={!editable || totalSeats === undefined} className={inputClass} value={seats} onChange={(e) => setSeats(e.target.value)} />
      </label>
      {editable && (
        <button type="button" className={secondaryButton} disabled={saving} onClick={() => void save()}>
          {saving ? 'Saving...' : 'Save'}
        </button>
      )}
      {(error || message) && (
        <p role={error ? 'alert' : undefined} className={`text-sm sm:col-span-4 ${error ? 'text-coral' : 'text-sage'}`}>
          {error ?? message}
        </p>
      )}
    </div>
  );
}

function CancelFlightButton({ flightId }: { flightId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function confirmCancel() {
    // If this throws, ConfirmDialog shows the error inside the dialog
    await apiFetch(`/flights/${flightId}/cancel`, { method: 'POST' });
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full border border-coral px-5 py-2.5 font-medium text-coral hover:bg-coral-soft"
      >
        Cancel flight
      </button>
      <ConfirmDialog
        open={open}
        title="Cancel this flight?"
        message="All confirmed bookings are cancelled with a 100% refund, holds are released and passengers are notified. This cannot be undone."
        confirmLabel="Cancel flight"
        cancelLabel="Keep flight"
        onConfirm={confirmCancel}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

function ExportCsvButton({ flightId, flightNumber }: { flightId: string; flightNumber: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/flights/${flightId}/passengers/export`, { credentials: 'include' });
      if (!res.ok) throw new Error(`The export failed (${res.status}). Please try again.`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `passengers-${flightNumber}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button type="button" className={secondaryButton} disabled={busy} onClick={() => void download()}>
        {busy ? 'Preparing...' : 'Export passengers (CSV)'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
    </div>
  );
}