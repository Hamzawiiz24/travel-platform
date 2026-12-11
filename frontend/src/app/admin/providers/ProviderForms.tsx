'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, ErrorMessage, FormField, Input, Modal, Select, Textarea } from '@/components/ui';
import type { CityOption } from '@/lib/admin';
import { apiFetch } from '@/lib/api';

// FLT-01: admin creates an airline profile (POST /api/airlines)
export function AddAirlineButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [logo, setLogo] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  function close() {
    setOpen(false);
    setName('');
    setCode('');
    setLogo('');
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('The name must be at least 2 characters.');
      return;
    }
    if (!/^[A-Za-z0-9]{2,3}$/.test(code.trim())) {
      setError('The code must be 2-3 letters or digits, e.g. MS.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/airlines', {
        method: 'POST',
        body: { name: name.trim(), code: code.trim().toUpperCase(), ...(logo.trim() ? { logo: logo.trim() } : {}) },
      });
      close();
      router.refresh();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> Add airline
      </Button>
      <Modal open={open} onClose={close} title="Add an airline">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error ? <ErrorMessage error={error} title="Could not create the airline" /> : null}
          <FormField label="Name" htmlFor="airline-name" required>
            <Input id="airline-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="EgyptAir" />
          </FormField>
          <FormField label="Code" htmlFor="airline-code" hint="2-3 letters or digits" required>
            <Input id="airline-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="MS" />
          </FormField>
          <FormField label="Logo URL" htmlFor="airline-logo" hint="Optional">
            <Input id="airline-logo" type="url" value={logo} onChange={(e) => setLogo(e.target.value)} placeholder="https://..." />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create airline
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

// HTL-01: admin creates a hotel profile (POST /api/hotels)
export function AddHotelButton({ cities }: { cities: CityOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [cityId, setCityId] = useState('');
  const [address, setAddress] = useState('');
  const [stars, setStars] = useState('3');
  const [description, setDescription] = useState('');
  const [amenities, setAmenities] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  function close() {
    setOpen(false);
    setName('');
    setCityId('');
    setAddress('');
    setStars('3');
    setDescription('');
    setAmenities('');
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('The name must be at least 2 characters.');
      return;
    }
    if (!cityId) {
      setError('Choose a city.');
      return;
    }
    if (address.trim().length < 3) {
      setError('Enter the address.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/hotels', {
        method: 'POST',
        body: {
          name: name.trim(),
          cityId,
          address: address.trim(),
          stars: Number(stars),
          ...(description.trim() ? { description: description.trim() } : {}),
          amenities: amenities
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean),
        },
      });
      close();
      router.refresh();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> Add hotel
      </Button>
      <Modal open={open} onClose={close} title="Add a hotel" size="lg">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error ? <ErrorMessage error={error} title="Could not create the hotel" /> : null}
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Name" htmlFor="hotel-name" required>
              <Input id="hotel-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nile View Hotel" />
            </FormField>
            <FormField label="City" htmlFor="hotel-city" required>
              <Select id="hotel-city" value={cityId} onChange={(e) => setCityId(e.target.value)}>
                <option value="">Choose a city</option>
                {cities.map((c) => (
                  <option key={c.cityId} value={c.cityId}>
                    {c.name} ({c.countryCode})
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Address" htmlFor="hotel-address" required>
              <Input id="hotel-address" value={address} onChange={(e) => setAddress(e.target.value)} />
            </FormField>
            <FormField label="Stars" htmlFor="hotel-stars" required>
              <Select id="hotel-stars" value={stars} onChange={(e) => setStars(e.target.value)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} star{n > 1 ? 's' : ''}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Description" htmlFor="hotel-description" hint="Optional">
            <Textarea id="hotel-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </FormField>
          <FormField label="Amenities" htmlFor="hotel-amenities" hint="Comma separated, e.g. wifi, pool, breakfast">
            <Input id="hotel-amenities" value={amenities} onChange={(e) => setAmenities(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create hotel
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
