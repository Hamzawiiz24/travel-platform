'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { formatMoney } from '@/lib/format';

// One item of GET /api/hotels/:id/rooms/available (HTL-15)
export type AvailableRoom = {
  roomId: string;
  name: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  amenities: string[];
  pricePerNight: number;
  totalStayPrice: number;
};

type Props = {
  hotelId: string;
  rooms: AvailableRoom[];
  nights: number;
  currency: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  isLoggedIn: boolean;
  canBook: boolean; // only registered users (role "user") can book
};

// HTL-15: pick one or more free rooms, see the total, then continue to booking
export default function RoomPicker({ hotelId, rooms, nights, currency, checkIn, checkOut, guests, isLoggedIn, canBook }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);

  const chosen = rooms.filter((r) => selected.includes(r.roomId));
  const total = chosen.reduce((sum, r) => sum + r.totalStayPrice, 0);
  const capacity = chosen.reduce((sum, r) => sum + r.maxOccupancy, 0);

  function toggle(roomId: string) {
    setSelected((prev) => (prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]));
  }

  function book() {
    const params = new URLSearchParams({ checkIn, checkOut, guests: String(guests), roomIds: selected.join(',') });
    const bookUrl = `/hotels/${hotelId}/book?${params.toString()}`;
    // ACC-10: a guest goes to login first and comes back to this booking afterwards
    if (!isLoggedIn) router.push(`/login?next=${encodeURIComponent(bookUrl)}`);
    else router.push(bookUrl);
  }

  if (rooms.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-white p-6 text-center">
        <p className="font-serif text-lg text-ink">No rooms free for these dates</p>
        <p className="mt-1 text-sm text-body">Try other dates.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {rooms.map((room) => {
          const isOn = selected.includes(room.roomId);
          return (
            <li key={room.roomId}>
              <label
                className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${isOn ? 'border-coral bg-coral-soft' : 'border-line bg-white'}`}
              >
                <input type="checkbox" className="mt-1 h-4 w-4 accent-coral" checked={isOn} onChange={() => toggle(room.roomId)} />
                <div className="flex flex-1 flex-col gap-1 sm:flex-row sm:justify-between">
                  <div>
                    <p className="font-medium text-ink">
                      Room {room.name} - {room.type}
                    </p>
                    <p className="text-sm text-body">
                      {room.beds} bed{room.beds === 1 ? '' : 's'}, up to {room.maxOccupancy} guest{room.maxOccupancy === 1 ? '' : 's'}
                    </p>
                    {room.amenities.length > 0 && <p className="text-xs text-muted">{room.amenities.join(', ')}</p>}
                  </div>
                  <div className="sm:text-right">
                    <p className="font-semibold text-ink">{formatMoney(room.pricePerNight, currency)} / night</p>
                    <p className="text-sm text-body">
                      {formatMoney(room.totalStayPrice, currency)} for {nights} night{nights === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="rounded-2xl bg-sand p-4">
        <p className="text-sm text-ink">
          {chosen.length} room{chosen.length === 1 ? '' : 's'} selected - total{' '}
          <span className="font-semibold">{formatMoney(total, currency)}</span>
        </p>
        {chosen.length > 0 && capacity < guests && (
          <p className="mt-1 text-sm text-coral">
            These rooms fit {capacity} guest{capacity === 1 ? '' : 's'}, you searched for {guests}. Add another room.
          </p>
        )}
        {isLoggedIn && !canBook && (
          <p className="mt-1 text-sm text-coral">Only traveler accounts can book rooms.</p>
        )}
        <div className="mt-3">
          <Button type="button" variant="primary" fullWidth disabled={chosen.length === 0 || (isLoggedIn && !canBook)} onClick={book}>
            Book selected rooms
          </Button>
        </div>
      </div>
    </div>
  );
}
