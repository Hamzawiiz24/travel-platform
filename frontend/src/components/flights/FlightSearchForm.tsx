'use client';

import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, buildQuery } from '@/lib/api';

// Reusable flight search (FLT-11). Default: goes to /flights?from=..&to=..
// P1 uses it on the home page (compact), P4 uses it for ITN-26 (onSearch).

export type CabinClass = 'economy' | 'premium_economy' | 'business' | 'first';

export const CABIN_CLASSES: { value: CabinClass; label: string }[] = [
  { value: 'economy', label: 'Economy' },
  { value: 'premium_economy', label: 'Premium economy' },
  { value: 'business', label: 'Business' },
  { value: 'first', label: 'First' },
];

export type FlightSearchValues = {
  from: string;
  to: string;
  departureDate: string;
  returnDate?: string;
  adults: number;
  children: number;
  infants: number;
  cabinClass?: CabinClass;
};

interface FlightSearchFormProps {
  defaultValues?: Partial<FlightSearchValues>;
  // Tighter layout for the home page search card
  compact?: boolean;
  // If given, called instead of navigating to /flights
  onSearch?: (values: FlightSearchValues) => void;
  submitLabel?: string;
}

const IATA = /^[A-Z]{3}$/;

const inputClass =
  'w-full rounded-xl border border-line bg-white px-3 py-2 text-ink outline-none focus:border-coral disabled:opacity-50';
const labelClass = 'text-xs font-medium uppercase tracking-wide text-muted';

function todayLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function validate(v: FlightSearchValues, roundTrip: boolean): string | null {
  if (!IATA.test(v.from)) return 'Choose a departure airport (3-letter code, e.g. CAI).';
  if (!IATA.test(v.to)) return 'Choose an arrival airport (3-letter code, e.g. DXB).';
  if (v.from === v.to) return 'Departure and arrival airports must be different.';
  if (!v.departureDate) return 'Choose a departure date.';
  if (v.departureDate < todayLocal()) return 'The departure date cannot be in the past.';
  if (roundTrip) {
    if (!v.returnDate) return 'Choose a return date.';
    if (v.returnDate < v.departureDate) return 'The return date must be on or after the departure date.';
  }
  if (v.adults < 1) return 'At least one adult is required.';
  if (v.infants > v.adults) return 'Each infant needs an adult (no more infants than adults).';
  return null;
}

export function FlightSearchForm({ defaultValues, compact = false, onSearch, submitLabel = 'Search flights' }: FlightSearchFormProps) {
  const router = useRouter();
  const [from, setFrom] = useState(defaultValues?.from ?? '');
  const [to, setTo] = useState(defaultValues?.to ?? '');
  const [departureDate, setDepartureDate] = useState(defaultValues?.departureDate ?? '');
  const [returnDate, setReturnDate] = useState(defaultValues?.returnDate ?? '');
  const [roundTrip, setRoundTrip] = useState(Boolean(defaultValues?.returnDate));
  const [adults, setAdults] = useState(defaultValues?.adults ?? 1);
  const [children, setChildren] = useState(defaultValues?.children ?? 0);
  const [infants, setInfants] = useState(defaultValues?.infants ?? 0);
  const [cabinClass, setCabinClass] = useState<CabinClass | ''>(defaultValues?.cabinClass ?? '');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values: FlightSearchValues = {
      from: from.trim().toUpperCase(),
      to: to.trim().toUpperCase(),
      departureDate,
      returnDate: roundTrip ? returnDate : undefined,
      adults,
      children,
      infants,
      cabinClass: cabinClass || undefined,
    };
    const problem = validate(values, roundTrip);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    if (onSearch) {
      onSearch(values);
      return;
    }
    router.push(
      `/flights${buildQuery({
        from: values.from,
        to: values.to,
        departureDate: values.departureDate,
        returnDate: values.returnDate,
        adults: values.adults,
        children: values.children,
        infants: values.infants,
        cabinClass: values.cabinClass,
      })}`,
    );
  }

  const tripButton = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm transition ${active ? 'bg-ink text-white' : 'text-body hover:bg-sand'}`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={
        compact ? 'space-y-3 rounded-2xl bg-white p-4 shadow-sm' : 'space-y-4 rounded-2xl border border-line bg-white p-5'
      }
    >
      <div className="inline-flex gap-1 rounded-full bg-cream p-1" role="group" aria-label="Trip type">
        <button type="button" className={tripButton(!roundTrip)} aria-pressed={!roundTrip} onClick={() => setRoundTrip(false)}>
          One way
        </button>
        <button type="button" className={tripButton(roundTrip)} aria-pressed={roundTrip} onClick={() => setRoundTrip(true)}>
          Round trip
        </button>
      </div>

      <div className={compact ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4' : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4'}>
        <AirportInput label="From" value={from} onChange={setFrom} placeholder="City or airport" />
        <AirportInput label="To" value={to} onChange={setTo} placeholder="City or airport" />
        <Field label="Departure">
          {(id) => (
            <input id={id} type="date" className={inputClass} value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} />
          )}
        </Field>
        <Field label="Return">
          {(id) => (
            <input
              id={id}
              type="date"
              className={inputClass}
              value={roundTrip ? returnDate : ''}
              disabled={!roundTrip}
              onChange={(e) => setReturnDate(e.target.value)}
            />
          )}
        </Field>
      </div>

      <div className={compact ? 'grid gap-3 sm:grid-cols-3 lg:grid-cols-5' : 'grid gap-4 sm:grid-cols-3 lg:grid-cols-5'}>
        <Field label="Adults (12+)">
          {(id) => <NumberSelect id={id} value={adults} min={1} max={9} onChange={setAdults} />}
        </Field>
        <Field label="Children (2-11)">
          {(id) => <NumberSelect id={id} value={children} min={0} max={9} onChange={setChildren} />}
        </Field>
        <Field label="Infants (under 2)">
          {(id) => <NumberSelect id={id} value={infants} min={0} max={9} onChange={setInfants} />}
        </Field>
        <Field label="Cabin">
          {(id) => (
            <select
              id={id}
              className={inputClass}
              value={cabinClass}
              onChange={(e) => setCabinClass(e.target.value as CabinClass | '')}
            >
              <option value="">Any cabin</option>
              {CABIN_CLASSES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="flex items-end">
          <button
            type="submit"
            className="w-full rounded-full bg-coral px-5 py-2.5 font-medium text-white transition hover:opacity-90"
          >
            {submitLabel}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
    </form>
  );
}

function Field({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children(id)}
    </div>
  );
}

function NumberSelect({
  id,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const options = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <select id={id} className={inputClass} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {options.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </select>
  );
}

type Airport = {
  iataCode?: string;
  iata?: string;
  code?: string;
  name?: string;
  city?: string | { name?: string };
  cityName?: string;
};

function airportCode(a: Airport): string {
  return (a.iataCode ?? a.iata ?? a.code ?? '').toUpperCase();
}

function airportLabel(a: Airport): string {
  const city = typeof a.city === 'string' ? a.city : (a.city?.name ?? a.cityName);
  return [a.name, city].filter(Boolean).join(' - ');
}

// Text input with airport suggestions from GET /api/airports?search=
function AirportInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const id = useId();
  const listId = `${id}-airports`;
  const [options, setOptions] = useState<Airport[]>([]);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) return;
    const timer = setTimeout(() => {
      apiFetch<Airport[] | { items?: Airport[]; data?: Airport[] }>('/airports', { query: { search: q, limit: 8 } })
        .then((res) => setOptions(Array.isArray(res) ? res : (res.items ?? res.data ?? [])))
        .catch(() => {
          // suggestions are optional - typing the code still works
        });
    }, 250);
    return () => clearTimeout(timer);
  }, [value]);

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        list={listId}
        className={inputClass}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={listId}>
        {options.map((a) => {
          const code = airportCode(a);
          return code ? (
            <option key={code} value={code}>
              {airportLabel(a)}
            </option>
          ) : null;
        })}
      </datalist>
    </div>
  );
}