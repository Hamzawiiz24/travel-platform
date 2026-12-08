'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { errorText, statusOf } from './api-errors';
import { fieldErrorsFrom } from './moderator-types';

const fieldClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-coral';
const labelClass = 'mb-1 block text-sm font-medium text-ink';
const errorClass = 'mt-1 text-sm text-coral';
const FIELDS = ['name', 'type', 'beds', 'maxOccupancy', 'pricePerNight', 'amenities'];

// HTL-03: add a room - number/name unique in the hotel, type, beds, max occupancy (>= 1), price per night (> 0)
export default function AddRoomForm({ hotelId }: { hotelId: string }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [type, setType] = useState('Double');
  const [beds, setBeds] = useState('1');
  const [maxOccupancy, setMaxOccupancy] = useState('2');
  const [price, setPrice] = useState('');
  const [amenities, setAmenities] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [other, setOther] = useState('');
  const [saving, setSaving] = useState(false);

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Enter a room number or name';
    if (!type.trim()) e.type = 'Enter a room type';
    const b = Number(beds);
    if (!Number.isInteger(b) || b < 1 || b > 10) e.beds = 'Beds must be 1 to 10';
    const o = Number(maxOccupancy);
    if (!Number.isInteger(o) || o < 1 || o > 20) e.maxOccupancy = 'Max occupancy must be 1 to 20';
    const p = Number(price);
    if (!price || Number.isNaN(p) || p <= 0) e.pricePerNight = 'Price must be more than 0';
    return e;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setOther('');
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await apiFetch(`/hotels/${hotelId}/rooms`, {
        method: 'POST',
        body: {
          name: name.trim(),
          type: type.trim(),
          beds: Number(beds),
          maxOccupancy: Number(maxOccupancy),
          pricePerNight: Number(price),
          amenities: amenities.split(',').map((a) => a.trim()).filter(Boolean),
        },
      });
      setName('');
      setPrice('');
      setAmenities('');
      router.refresh();
    } catch (err) {
      // 409 = this room name already exists in the hotel (unique index)
      if (statusOf(err) === 409) {
        setErrors({ name: errorText(err) });
      } else {
        const { byField, other: rest } = fieldErrorsFrom(err, FIELDS);
        setErrors(byField);
        setOther(rest.join(', '));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl border border-line bg-white p-4">
      <h2 className="font-serif text-xl text-ink">Add a room</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="r-name" className={labelClass}>
            Number or name
          </label>
          <input id="r-name" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />
          {errors.name && <p className={errorClass}>{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="r-type" className={labelClass}>
            Type
          </label>
          <input id="r-type" className={fieldClass} value={type} onChange={(e) => setType(e.target.value)} />
          {errors.type && <p className={errorClass}>{errors.type}</p>}
        </div>
        <div>
          <label htmlFor="r-price" className={labelClass}>
            Price per night
          </label>
          <input id="r-price" type="number" min={0} step="0.01" className={fieldClass} value={price} onChange={(e) => setPrice(e.target.value)} />
          {errors.pricePerNight && <p className={errorClass}>{errors.pricePerNight}</p>}
        </div>
        <div>
          <label htmlFor="r-beds" className={labelClass}>
            Beds
          </label>
          <input id="r-beds" type="number" min={1} max={10} className={fieldClass} value={beds} onChange={(e) => setBeds(e.target.value)} />
          {errors.beds && <p className={errorClass}>{errors.beds}</p>}
        </div>
        <div>
          <label htmlFor="r-occ" className={labelClass}>
            Max occupancy
          </label>
          <input id="r-occ" type="number" min={1} max={20} className={fieldClass} value={maxOccupancy} onChange={(e) => setMaxOccupancy(e.target.value)} />
          {errors.maxOccupancy && <p className={errorClass}>{errors.maxOccupancy}</p>}
        </div>
        <div>
          <label htmlFor="r-amen" className={labelClass}>
            Amenities
          </label>
          <input id="r-amen" className={fieldClass} value={amenities} onChange={(e) => setAmenities(e.target.value)} />
          <p className="mt-1 text-xs text-muted">Separate with commas</p>
        </div>
      </div>
      {other && (
        <p role="alert" className={errorClass}>
          {other}
        </p>
      )}
      <Button type="submit" variant="primary" loading={saving}>
        Add room
      </Button>
    </form>
  );
}
