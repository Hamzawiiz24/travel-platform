'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { fieldErrorsFrom, type HotelProfile } from './moderator-types';

type City = { cityId: string; name: string; countryCode: string };

const fieldClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-coral';
const labelClass = 'mb-1 block text-sm font-medium text-ink';
const errorClass = 'mt-1 text-sm text-coral';
const FIELDS = ['name', 'description', 'cityId', 'address', 'stars', 'amenities', 'checkInTime', 'checkOutTime'];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// HTL-01: edit name, address, city/country, description, star class, amenities. HTL-09: check-in/out times.
export default function HotelProfileEditor({ hotel }: { hotel: HotelProfile }) {
  const router = useRouter();
  const [name, setName] = useState(hotel.name);
  const [description, setDescription] = useState(hotel.description);
  const [cityId, setCityId] = useState(hotel.cityId);
  const [address, setAddress] = useState(hotel.address);
  const [stars, setStars] = useState(String(hotel.stars));
  const [amenities, setAmenities] = useState(hotel.amenities.join(', '));
  const [checkInTime, setCheckInTime] = useState(hotel.checkInTime);
  const [checkOutTime, setCheckOutTime] = useState(hotel.checkOutTime);
  const [cities, setCities] = useState<City[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [other, setOther] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<City[]>('/reference/cities')
      .then((list) => {
        if (active) setCities(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Name must have at least 2 characters';
    if (address.trim().length < 3) e.address = 'Address must have at least 3 characters';
    if (!cityId) e.cityId = 'Choose a city';
    const s = Number(stars);
    if (!Number.isInteger(s) || s < 1 || s > 5) e.stars = 'Stars must be 1 to 5';
    if (!HHMM.test(checkInTime)) e.checkInTime = 'Use the format 14:00';
    if (!HHMM.test(checkOutTime)) e.checkOutTime = 'Use the format 12:00';
    return e;
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const found = validate();
    setErrors(found);
    setOther([]);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await apiFetch(`/hotels/${hotel._id}`, {
        method: 'PATCH',
        body: {
          name: name.trim(),
          description: description.trim(),
          cityId,
          address: address.trim(),
          stars: Number(stars),
          amenities: amenities.split(',').map((a) => a.trim()).filter(Boolean),
        },
      });
      await apiFetch(`/hotels/${hotel._id}/policies`, { method: 'PUT', body: { checkInTime, checkOutTime } });
      setSaved(true);
      router.refresh();
    } catch (err) {
      const { byField, other: rest } = fieldErrorsFrom(err, FIELDS);
      setErrors(byField);
      setOther(rest);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4 rounded-2xl border border-line bg-white p-4">
      <h2 className="font-serif text-xl text-ink">Hotel profile</h2>

      <div>
        <label htmlFor="h-name" className={labelClass}>
          Name
        </label>
        <input id="h-name" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />
        {errors.name && <p className={errorClass}>{errors.name}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="h-city" className={labelClass}>
            City
          </label>
          <select id="h-city" className={fieldClass} value={cityId} onChange={(e) => setCityId(e.target.value)}>
            {cities.length === 0 && <option value={cityId}>{cityId}</option>}
            {cities.map((c) => (
              <option key={c.cityId} value={c.cityId}>
                {c.name} ({c.countryCode})
              </option>
            ))}
          </select>
          {errors.cityId && <p className={errorClass}>{errors.cityId}</p>}
        </div>
        <div>
          <label htmlFor="h-stars" className={labelClass}>
            Star class
          </label>
          <select id="h-stars" className={fieldClass} value={stars} onChange={(e) => setStars(e.target.value)}>
            {[1, 2, 3, 4, 5].map((s) => (
              <option key={s} value={String(s)}>
                {s}
              </option>
            ))}
          </select>
          {errors.stars && <p className={errorClass}>{errors.stars}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="h-address" className={labelClass}>
          Address
        </label>
        <input id="h-address" className={fieldClass} value={address} onChange={(e) => setAddress(e.target.value)} />
        {errors.address && <p className={errorClass}>{errors.address}</p>}
      </div>

      <div>
        <label htmlFor="h-desc" className={labelClass}>
          Description
        </label>
        <textarea id="h-desc" rows={4} className={fieldClass} value={description} onChange={(e) => setDescription(e.target.value)} />
        {errors.description && <p className={errorClass}>{errors.description}</p>}
      </div>

      <div>
        <label htmlFor="h-amen" className={labelClass}>
          Amenities
        </label>
        <input id="h-amen" className={fieldClass} value={amenities} onChange={(e) => setAmenities(e.target.value)} />
        <p className="mt-1 text-xs text-muted">Separate with commas, e.g. wifi, pool, breakfast</p>
        {errors.amenities && <p className={errorClass}>{errors.amenities}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="h-in" className={labelClass}>
            Check-in time
          </label>
          <input id="h-in" type="time" className={fieldClass} value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} />
          {errors.checkInTime && <p className={errorClass}>{errors.checkInTime}</p>}
        </div>
        <div>
          <label htmlFor="h-out" className={labelClass}>
            Check-out time
          </label>
          <input id="h-out" type="time" className={fieldClass} value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} />
          {errors.checkOutTime && <p className={errorClass}>{errors.checkOutTime}</p>}
        </div>
      </div>

      {other.length > 0 && (
        <p role="alert" className={errorClass}>
          {other.join(', ')}
        </p>
      )}
      {saved && <p className="text-sm text-ink">Saved.</p>}
      <Button type="submit" variant="primary" loading={saving}>
        Save profile
      </Button>
    </form>
  );
}
