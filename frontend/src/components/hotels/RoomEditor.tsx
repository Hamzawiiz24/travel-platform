'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { fieldErrorsFrom, type ModeratorRoom } from './moderator-types';

const fieldClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-coral';
const labelClass = 'mb-1 block text-sm font-medium text-ink';
const errorClass = 'mt-1 text-sm text-coral';
const FIELDS = ['type', 'beds', 'maxOccupancy', 'pricePerNight', 'amenities'];

// HTL-05: edit beds, occupancy, price (and type/amenities). Price changes do not affect existing reservations.
export default function RoomEditor({ hotelId, room }: { hotelId: string; room: ModeratorRoom }) {
  const router = useRouter();
  const [type, setType] = useState(room.type);
  const [beds, setBeds] = useState(String(room.beds));
  const [maxOccupancy, setMaxOccupancy] = useState(String(room.maxOccupancy));
  const [price, setPrice] = useState(String(room.pricePerNight));
  const [amenities, setAmenities] = useState(room.amenities.join(', '));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [other, setOther] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const e: Record<string, string> = {};
    if (!type.trim()) e.type = 'Enter a room type';
    if (!Number.isInteger(Number(beds)) || Number(beds) < 1 || Number(beds) > 10) e.beds = 'Beds must be 1 to 10';
    if (!Number.isInteger(Number(maxOccupancy)) || Number(maxOccupancy) < 1 || Number(maxOccupancy) > 20)
      e.maxOccupancy = 'Max occupancy must be 1 to 20';
    if (!(Number(price) > 0)) e.pricePerNight = 'Price must be more than 0';
    setErrors(e);
    setOther('');
    if (Object.keys(e).length > 0) return;
    setSaving(true);
    try {
      await apiFetch(`/hotels/${hotelId}/rooms/${room._id}`, {
        method: 'PATCH',
        body: {
          type: type.trim(),
          beds: Number(beds),
          maxOccupancy: Number(maxOccupancy),
          pricePerNight: Number(price),
          amenities: amenities.split(',').map((a) => a.trim()).filter(Boolean),
        },
      });
      setSaved(true);
      router.refresh();
    } catch (err) {
      const { byField, other: rest } = fieldErrorsFrom(err, FIELDS);
      setErrors(byField);
      setOther(rest.join(', '));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl border border-line bg-white p-4">
      <h2 className="font-serif text-xl text-ink">Room details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="e-type" className={labelClass}>
            Type
          </label>
          <input id="e-type" className={fieldClass} value={type} onChange={(e) => setType(e.target.value)} />
          {errors.type && <p className={errorClass}>{errors.type}</p>}
        </div>
        <div>
          <label htmlFor="e-price" className={labelClass}>
            Price per night
          </label>
          <input id="e-price" type="number" min={0} step="0.01" className={fieldClass} value={price} onChange={(e) => setPrice(e.target.value)} />
          {errors.pricePerNight && <p className={errorClass}>{errors.pricePerNight}</p>}
          <p className="mt-1 text-xs text-muted">Existing reservations keep the price they were booked at.</p>
        </div>
        <div>
          <label htmlFor="e-beds" className={labelClass}>
            Beds
          </label>
          <input id="e-beds" type="number" min={1} max={10} className={fieldClass} value={beds} onChange={(e) => setBeds(e.target.value)} />
          {errors.beds && <p className={errorClass}>{errors.beds}</p>}
        </div>
        <div>
          <label htmlFor="e-occ" className={labelClass}>
            Max occupancy
          </label>
          <input id="e-occ" type="number" min={1} max={20} className={fieldClass} value={maxOccupancy} onChange={(e) => setMaxOccupancy(e.target.value)} />
          {errors.maxOccupancy && <p className={errorClass}>{errors.maxOccupancy}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="e-amen" className={labelClass}>
          Amenities
        </label>
        <input id="e-amen" className={fieldClass} value={amenities} onChange={(e) => setAmenities(e.target.value)} />
      </div>
      {other && (
        <p role="alert" className={errorClass}>
          {other}
        </p>
      )}
      {saved && <p className="text-sm text-ink">Saved.</p>}
      <Button type="submit" variant="primary" loading={saving}>
        Save room
      </Button>
    </form>
  );
}
