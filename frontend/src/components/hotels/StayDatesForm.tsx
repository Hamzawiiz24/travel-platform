'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';

type Props = {
  hotelId: string;
  defaults: { checkIn?: string; checkOut?: string; guests?: string; rooms?: string };
};

const fieldClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-coral';
const labelClass = 'mb-1 block text-sm font-medium text-ink';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// Choose dates on the hotel page to see which rooms are free (HTL-02, HTL-15)
export default function StayDatesForm({ hotelId, defaults }: Props) {
  const router = useRouter();
  const [checkIn, setCheckIn] = useState(defaults.checkIn ?? '');
  const [checkOut, setCheckOut] = useState(defaults.checkOut ?? '');
  const [guests, setGuests] = useState(defaults.guests ?? '2');
  const [error, setError] = useState('');

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkIn || !checkOut) return setError('Choose both dates');
    if (checkIn < todayIso()) return setError('Check-in cannot be in the past');
    if (checkOut <= checkIn) return setError('Check-out must be after check-in');
    setError('');
    const params = new URLSearchParams({ checkIn, checkOut, guests, rooms: defaults.rooms ?? '1' });
    router.push(`/hotels/${hotelId}?${params.toString()}`);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="d-in" className={labelClass}>
            Check-in
          </label>
          <input id="d-in" type="date" min={todayIso()} className={fieldClass} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
        </div>
        <div>
          <label htmlFor="d-out" className={labelClass}>
            Check-out
          </label>
          <input id="d-out" type="date" min={checkIn || todayIso()} className={fieldClass} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
        </div>
      </div>
      <div>
        <label htmlFor="d-guests" className={labelClass}>
          Guests
        </label>
        <input id="d-guests" type="number" min={1} max={30} className={fieldClass} value={guests} onChange={(e) => setGuests(e.target.value)} />
      </div>
      {error && <p className="text-sm text-coral">{error}</p>}
      <Button type="submit" variant="secondary" fullWidth>
        Check availability
      </Button>
    </form>
  );
}
