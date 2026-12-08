'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import type { AvailableRoom } from './RoomPicker';
import { errorText, statusOf } from './api-errors';

type Props = {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  currency: string;
  rooms: AvailableRoom[];
  guests: number;
};

type RoomGuests = { adults: number; childrenAges: number[] };

const fieldClass = 'rounded-lg border border-line bg-white px-2 py-1 text-ink';

// Spread the searched guests over the rooms as adults (the user can change it)
function initialGuests(rooms: AvailableRoom[], guests: number): Record<string, RoomGuests> {
  let left = guests;
  const result: Record<string, RoomGuests> = {};
  for (const room of rooms) {
    const adults = Math.max(0, Math.min(left, room.maxOccupancy));
    result[room.roomId] = { adults, childrenAges: [] };
    left -= adults;
  }
  const firstRoom = rooms[0];
  if (firstRoom && result[firstRoom.roomId].adults === 0) result[firstRoom.roomId].adults = 1;
  return result;
}

// HTL-16 / HTL-18: assign guests per room, check the rules, then hold all rooms together
export default function BookingGuestsForm({ hotelId, checkIn, checkOut, nights, currency, rooms, guests }: Props) {
  const router = useRouter();
  const [byRoom, setByRoom] = useState<Record<string, RoomGuests>>(() => initialGuests(rooms, guests));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [saving, setSaving] = useState(false);

  const total = rooms.reduce((sum, r) => sum + r.totalStayPrice, 0);

  function update(roomId: string, change: Partial<RoomGuests>) {
    setByRoom((prev) => ({ ...prev, [roomId]: { ...prev[roomId], ...change } }));
  }

  // Same rules as the backend (HTL-16) for quick feedback; the backend checks again
  function validate(): boolean {
    const found: Record<string, string> = {};
    let adults = 0;
    for (const room of rooms) {
      const g = byRoom[room.roomId];
      adults += g.adults;
      const count = g.adults + g.childrenAges.length;
      if (count < 1) found[room.roomId] = 'Each room needs at least one guest';
      else if (count > room.maxOccupancy) found[room.roomId] = `This room fits at most ${room.maxOccupancy} guests`;
    }
    setErrors(found);
    if (adults < 1) {
      setFormError('A reservation needs at least one adult');
      return false;
    }
    setFormError('');
    return Object.keys(found).length === 0;
  }

  async function submit() {
    if (!validate()) return;
    setSaving(true);
    setConflict(false);
    try {
      const created = await apiFetch<{ id: string }>('/hotel-bookings', {
        method: 'POST',
        body: {
          hotelId,
          checkIn,
          checkOut,
          rooms: rooms.map((r) => ({
            roomId: r.roomId,
            adults: byRoom[r.roomId].adults,
            childrenAges: byRoom[r.roomId].childrenAges,
          })),
        },
      });
      router.push(`/hotels/book/${created.id}`);
    } catch (err) {
      // 409 = someone else took one of these rooms a moment ago (unique index on room + night)
      if (statusOf(err) === 409) setConflict(true);
      setFormError(errorText(err));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {rooms.map((room) => {
        const g = byRoom[room.roomId];
        return (
          <div key={room.roomId} className="rounded-2xl border border-line bg-white p-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:justify-between">
              <p className="font-medium text-ink">
                Room {room.name} - {room.type}
              </p>
              <p className="text-sm text-body">
                up to {room.maxOccupancy} guests - {formatMoney(room.totalStayPrice, currency)}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-ink">
                Adults
                <input
                  type="number"
                  min={0}
                  max={room.maxOccupancy}
                  className={`w-20 ${fieldClass}`}
                  value={g.adults}
                  onChange={(e) => update(room.roomId, { adults: Math.max(0, Number(e.target.value) || 0) })}
                />
              </label>
              <Button
                type="button"
                variant="ghost"
                onClick={() => update(room.roomId, { childrenAges: [...g.childrenAges, 5] })}
              >
                Add child
              </Button>
            </div>

            {g.childrenAges.length > 0 && (
              <ul className="mt-3 space-y-2">
                {g.childrenAges.map((age, index) => (
                  <li key={index} className="flex items-center gap-2 text-sm text-ink">
                    Child {index + 1} age
                    <select
                      className={fieldClass}
                      value={age}
                      onChange={(e) => {
                        const next = [...g.childrenAges];
                        next[index] = Number(e.target.value);
                        update(room.roomId, { childrenAges: next });
                      }}
                    >
                      {Array.from({ length: 18 }, (_, a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="text-coral hover:underline"
                      onClick={() => update(room.roomId, { childrenAges: g.childrenAges.filter((_, i) => i !== index) })}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {errors[room.roomId] && <p className="mt-2 text-sm text-coral">{errors[room.roomId]}</p>}
          </div>
        );
      })}

      <div className="rounded-2xl bg-sand p-4">
        <div className="flex justify-between">
          <span className="text-ink">
            Total for {nights} night{nights === 1 ? '' : 's'}
          </span>
          <span className="font-semibold text-ink">{formatMoney(total, currency)}</span>
        </div>
        <p className="mt-1 text-xs text-muted">The price is calculated again by the server when you continue.</p>
        {formError && (
          <p role="alert" className="mt-2 text-sm text-coral">
            {formError}
          </p>
        )}
        {conflict && (
          <Link href={`/hotels/${hotelId}?checkIn=${checkIn}&checkOut=${checkOut}`} className="mt-1 block text-sm text-coral underline">
            Choose rooms again
          </Link>
        )}
        <div className="mt-3">
          <Button type="button" variant="primary" fullWidth loading={saving} onClick={submit}>
            Continue - hold these rooms for 10 minutes
          </Button>
        </div>
      </div>
    </div>
  );
}
