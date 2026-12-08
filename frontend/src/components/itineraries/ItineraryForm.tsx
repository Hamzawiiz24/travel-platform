'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { Badge, Button, ErrorMessage, FormField, Input, Select, Textarea } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { ApiError } from '@/lib/types';
import type { Country } from './types';

interface Initial {
  title: string;
  description: string;
  countries: string[];
  startDate: string;
}

interface Props {
  countries: Country[];
  /** When given, the form edits this itinerary (PATCH) instead of creating one */
  itineraryId?: string;
  initial?: Initial;
  onSaved?: () => void;
}

// ITN-01 create + ITN-03 edit title / countries / start date
export function ItineraryForm({ countries, itineraryId, initial, onSaved }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [selected, setSelected] = useState<string[]>(initial?.countries ?? []);
  const [startDate, setStartDate] = useState(initial?.startDate ?? '');
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const nameOf = (code: string) => countries.find((c) => c.code === code)?.name ?? code;
  const fe = (f: string) => (error instanceof ApiError ? error.fieldError(f) : undefined);

  function addCountry(code: string) {
    if (code && !selected.includes(code)) setSelected([...selected, code]);
    setPick('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { title: title.trim(), description: description.trim(), countries: selected, startDate };
      if (itineraryId) {
        await apiFetch(`/itineraries/${itineraryId}`, { method: 'PATCH', body });
        onSaved?.();
        setBusy(false);
      } else {
        const created = await apiFetch<{ _id: string }>('/itineraries', { method: 'POST', body });
        router.push(`/itineraries/${created._id}/edit`);
      }
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormField label="Title" htmlFor="it-title" required error={fe('title')}>
        <Input id="it-title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} required />
      </FormField>
      <FormField label="Description" htmlFor="it-desc" error={fe('description')}>
        <Textarea id="it-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
      </FormField>
      <FormField label="Countries" htmlFor="it-country" required error={fe('countries')}>
        <Select id="it-country" value={pick} onChange={(e) => addCountry(e.target.value)}>
          <option value="">Add a country...</option>
          {countries
            .filter((c) => !selected.includes(c.code))
            .map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
        </Select>
      </FormField>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((code) => (
            <Badge key={code} tone="coral">
              {nameOf(code)}
              <button
                type="button"
                aria-label={`Remove ${nameOf(code)}`}
                className="ml-1.5 inline-flex"
                onClick={() => setSelected(selected.filter((c) => c !== code))}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
      <FormField label="Start date" htmlFor="it-start" required error={fe('startDate')}>
        <Input id="it-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
      </FormField>
      {error != null && <ErrorMessage error={error} />}
      <Button type="submit" loading={busy} disabled={!title.trim() || selected.length === 0 || !startDate}>
        {itineraryId ? 'Save changes' : 'Create itinerary'}
      </Button>
    </form>
  );
}
