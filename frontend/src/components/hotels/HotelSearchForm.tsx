'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { Button } from '@/components/ui';

// Reference data from GET /api/reference/cities and /countries (GEN-12)
type City = { cityId: string; name: string; countryCode: string };
type Country = { code: string; name: string };

export type HotelSearchDefaults = {
  city?: string;
  country?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  rooms?: number;
};

type Props = {
  defaults?: HotelSearchDefaults; // pre-fill (e.g. from the URL on /hotels, or an itinerary for ITN-25)
  compact?: boolean; // one-row layout for the home page search card
  onSearch?: (params: URLSearchParams) => void; // optional: P4 handles the search itself instead of navigating
};

type Errors = Partial<Record<'destination' | 'checkIn' | 'checkOut' | 'guests' | 'rooms', string>>;

// Dates are plain "YYYY-MM-DD" strings in UTC, the same format the backend expects
function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const fieldClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-coral';
const labelClass = 'mb-1 block text-sm font-medium text-ink';
const errorClass = 'mt-1 text-sm text-coral';

// HTL-11: search hotels by city OR country, check-in, check-out, guests and rooms (default 1)
export default function HotelSearchForm({ defaults, compact = false, onSearch }: Props) {
  const router = useRouter();
  const initialDestination = defaults?.city
    ? `city:${defaults.city}`
    : defaults?.country
      ? `country:${defaults.country}`
      : '';

  const [destination, setDestination] = useState(initialDestination);
  const [checkIn, setCheckIn] = useState(defaults?.checkIn ?? '');
  const [checkOut, setCheckOut] = useState(defaults?.checkOut ?? '');
  const [guests, setGuests] = useState(String(defaults?.guests ?? 2));
  const [rooms, setRooms] = useState(String(defaults?.rooms ?? 1));
  const [errors, setErrors] = useState<Errors>({});
  const [cities, setCities] = useState<City[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [loadError, setLoadError] = useState('');

  // Load the destination lists once. setState only inside .then/.catch (team lint rule).
  useEffect(() => {
    let active = true;
    Promise.all([apiFetch<City[]>('/reference/cities'), apiFetch<Country[]>('/reference/countries')])
      .then(([cityList, countryList]) => {
        if (!active) return;
        setCities(cityList);
        setCountries(countryList);
      })
      .catch(() => {
        if (active) setLoadError('Could not load destinations. Please refresh the page.');
      });
    return () => {
      active = false;
    };
  }, []);

  // Same rules as the backend (HTL-11), checked here only for quick feedback (GEN-02).
  // The backend validates again - frontend checks never replace backend checks (GEN-13).
  function validate(): Errors {
    const e: Errors = {};
    if (!destination) e.destination = 'Choose a city or a country';
    if (!checkIn) e.checkIn = 'Choose a check-in date';
    else if (checkIn < todayIso()) e.checkIn = 'Check-in cannot be in the past';
    if (!checkOut) e.checkOut = 'Choose a check-out date';
    else if (checkIn && checkOut <= checkIn) e.checkOut = 'Check-out must be after check-in';
    const g = Number(guests);
    if (!Number.isInteger(g) || g < 1 || g > 30) e.guests = 'Guests must be between 1 and 30';
    const r = Number(rooms);
    if (!Number.isInteger(r) || r < 1 || r > 10) e.rooms = 'Rooms must be between 1 and 10';
    return e;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const [kind, value] = destination.split(':'); // "city:cairo" or "country:EG"
    const params = new URLSearchParams();
    params.set(kind, value);
    params.set('checkIn', checkIn);
    params.set('checkOut', checkOut);
    params.set('guests', guests);
    params.set('rooms', rooms);

    if (onSearch) onSearch(params);
    else router.push(`/hotels?${params.toString()}`);
  }

  const layout = compact ? 'grid items-start gap-3 md:grid-cols-6' : 'grid gap-4 sm:grid-cols-2';

  return (
    <form onSubmit={handleSubmit} noValidate className={layout} aria-label="Search hotels">
      <div className={compact ? 'md:col-span-2' : 'sm:col-span-2'}>
        <label htmlFor="hotel-destination" className={labelClass}>
          Destination
        </label>
        <select
          id="hotel-destination"
          className={fieldClass}
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          aria-invalid={!!errors.destination}
        >
          <option value="">City or country</option>
          <optgroup label="Countries">
            {countries.map((c) => (
              <option key={c.code} value={`country:${c.code}`}>
                {c.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Cities">
            {cities.map((c) => (
              <option key={c.cityId} value={`city:${c.cityId}`}>
                {c.name} ({c.countryCode})
              </option>
            ))}
          </optgroup>
        </select>
        {errors.destination && <p className={errorClass}>{errors.destination}</p>}
        {loadError && <p className={errorClass}>{loadError}</p>}
      </div>

      <div>
        <label htmlFor="hotel-check-in" className={labelClass}>
          Check-in
        </label>
        <input
          id="hotel-check-in"
          type="date"
          className={fieldClass}
          min={todayIso()}
          value={checkIn}
          onChange={(e) => setCheckIn(e.target.value)}
          aria-invalid={!!errors.checkIn}
        />
        {errors.checkIn && <p className={errorClass}>{errors.checkIn}</p>}
      </div>

      <div>
        <label htmlFor="hotel-check-out" className={labelClass}>
          Check-out
        </label>
        <input
          id="hotel-check-out"
          type="date"
          className={fieldClass}
          min={checkIn || todayIso()}
          value={checkOut}
          onChange={(e) => setCheckOut(e.target.value)}
          aria-invalid={!!errors.checkOut}
        />
        {errors.checkOut && <p className={errorClass}>{errors.checkOut}</p>}
      </div>

      <div className={compact ? 'grid grid-cols-2 gap-3 md:col-span-1' : 'grid grid-cols-2 gap-3'}>
        <div>
          <label htmlFor="hotel-guests" className={labelClass}>
            Guests
          </label>
          <input
            id="hotel-guests"
            type="number"
            min={1}
            max={30}
            className={fieldClass}
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            aria-invalid={!!errors.guests}
          />
          {errors.guests && <p className={errorClass}>{errors.guests}</p>}
        </div>
        <div>
          <label htmlFor="hotel-rooms" className={labelClass}>
            Rooms
          </label>
          <input
            id="hotel-rooms"
            type="number"
            min={1}
            max={10}
            className={fieldClass}
            value={rooms}
            onChange={(e) => setRooms(e.target.value)}
            aria-invalid={!!errors.rooms}
          />
          {errors.rooms && <p className={errorClass}>{errors.rooms}</p>}
        </div>
      </div>

      <div className={compact ? 'md:col-span-1 md:pt-6' : 'sm:col-span-2'}>
        <Button type="submit" variant="primary" fullWidth>
          Search hotels
        </Button>
      </div>
    </form>
  );
}
