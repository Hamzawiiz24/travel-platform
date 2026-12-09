'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, ErrorMessage, FormField, ImageUploader, Input, Select, Textarea } from '@/components/ui';
import { apiFetch, uploadImage } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import type { Activity, AttractionRef } from './types';

interface Props {
  itineraryId: string;
  dayId: string;
  cityId: string;
  currencies: string[];
  activities: Activity[];
  onChanged: () => Promise<void> | void;
}

// ITN-10..ITN-13: activities of one day (name, time, cost, description, attraction, up to 5 images)
export function ActivityList({ itineraryId, dayId, cityId, currencies, activities, onChanged }: Props) {
  const [editing, setEditing] = useState<Activity | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-ink">Activities</h4>
        {editing === null && (
          <Button size="sm" variant="secondary" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> Add activity
          </Button>
        )}
      </div>
      {activities.length === 0 && editing === null && <p className="text-sm text-muted">No activities yet.</p>}
      <ul className="space-y-2">
        {activities.map((a) =>
          editing !== 'new' && editing?._id === a._id ? (
            <li key={a._id}>
              <ActivityForm
                itineraryId={itineraryId}
                dayId={dayId}
                cityId={cityId}
                currencies={currencies}
                activity={a}
                onDone={async () => {
                  setEditing(null);
                  await onChanged();
                }}
                onCancel={() => setEditing(null)}
                onChanged={onChanged}
              />
            </li>
          ) : (
            <li key={a._id} className="flex items-start justify-between gap-3 rounded-xl bg-cream p-3">
              <div className="text-sm">
                <p className="font-medium text-ink">
                  {a.time ? `${a.time} - ` : ''}
                  {a.name}
                </p>
                {a.cost != null && a.currency && <p className="text-muted">{formatMoney(a.cost, a.currency)}</p>}
                {a.description && <p className="mt-1 text-body">{a.description}</p>}
                {a.images.length > 0 && <p className="mt-1 text-xs text-muted">{a.images.length} photo(s)</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="ghost" aria-label={`Edit ${a.name}`} onClick={() => setEditing(a)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Delete ${a.name}`} onClick={() => setDeleting(a)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ),
        )}
      </ul>
      {editing === 'new' && (
        <ActivityForm
          itineraryId={itineraryId}
          dayId={dayId}
          cityId={cityId}
          currencies={currencies}
          onDone={async () => {
            setEditing(null);
            await onChanged();
          }}
          onCancel={() => setEditing(null)}
          onChanged={onChanged}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        danger
        title="Delete this activity?"
        message="The activity and its photos will be removed."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!deleting) return;
          await apiFetch(`/activities/${deleting._id}`, { method: 'DELETE' });
          setDeleting(null);
          await onChanged();
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

function ActivityForm({
  itineraryId,
  dayId,
  cityId,
  currencies,
  activity,
  onDone,
  onCancel,
  onChanged,
}: Omit<Props, 'activities'> & { activity?: Activity; onDone: () => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState(activity?.name ?? '');
  const [time, setTime] = useState(activity?.time ?? '');
  const [cost, setCost] = useState(activity?.cost != null ? String(activity.cost) : '');
  const [currency, setCurrency] = useState(activity?.currency ?? currencies[0] ?? 'USD');
  const [description, setDescription] = useState(activity?.description ?? '');
  const [attractionId, setAttractionId] = useState('');
  const [attractions, setAttractions] = useState<AttractionRef[]>([]);
  const [images, setImages] = useState(activity?.images ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // ITN-11: suggestions from the day's city
  useEffect(() => {
    let cancelled = false;
    apiFetch<AttractionRef[]>('/reference/attractions', { query: { city: cityId } })
      .then((list) => !cancelled && setAttractions(list))
      .catch(() => !cancelled && setAttractions([]));
    return () => {
      cancelled = true;
    };
  }, [cityId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body: Record<string, unknown> = {
      name: name.trim(),
      description: description.trim(),
      time: time || null,
      cost: cost === '' ? null : Number(cost),
    };
    if (cost !== '') body.currency = currency;
    if (attractionId) body.attractionId = attractionId;
    try {
      if (activity) await apiFetch(`/activities/${activity._id}`, { method: 'PATCH', body });
      else await apiFetch(`/itineraries/${itineraryId}/days/${dayId}/activities`, { method: 'POST', body });
      await onDone();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-line bg-white p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Name" htmlFor={`an-${dayId}`} required>
          <Input id={`an-${dayId}`} value={name} maxLength={100} onChange={(e) => setName(e.target.value)} required />
        </FormField>
        <FormField label="Time" htmlFor={`at-${dayId}`}>
          <Input id={`at-${dayId}`} type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </FormField>
        <FormField label="Cost" htmlFor={`ac-${dayId}`}>
          <Input id={`ac-${dayId}`} type="number" min={0} step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} />
        </FormField>
        <FormField label="Currency" htmlFor={`au-${dayId}`}>
          <Select id={`au-${dayId}`} value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </FormField>
      </div>
      {attractions.length > 0 && (
        <FormField label="Link an attraction (optional)" htmlFor={`aa-${dayId}`}>
          <Select id={`aa-${dayId}`} value={attractionId} onChange={(e) => setAttractionId(e.target.value)}>
            <option value="">None</option>
            {attractions.map((a) => (
              <option key={a.attractionId} value={a.attractionId}>
                {a.name}
              </option>
            ))}
          </Select>
        </FormField>
      )}
      <FormField label="Description" htmlFor={`ad-${dayId}`}>
        <Textarea id={`ad-${dayId}`} rows={2} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </FormField>
      {activity ? (
        <ImageUploader
          label="Photos"
          max={5}
          images={images}
          onAdd={async (file) => {
            const updated = await uploadImage<Activity>(`/activities/${activity._id}/images`, file);
            setImages(updated.images);
            await onChanged();
          }}
          onRemove={async (image) => {
            const imageId = image._id ?? image.id;
            const updated = await apiFetch<Activity>(`/activities/${activity._id}/images/${imageId}`, { method: 'DELETE' });
            setImages(updated.images);
            await onChanged();
          }}
        />
      ) : (
        <p className="text-xs text-muted">Save the activity first, then edit it to add photos.</p>
      )}
      {error != null && <ErrorMessage error={error} />}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={busy} disabled={!name.trim()}>
          {activity ? 'Save activity' : 'Add activity'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
