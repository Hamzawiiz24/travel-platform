'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, ConfirmDialog } from '@/components/ui';
import { apiFetch, uploadImage } from '@/lib/api';
import { errorText } from './api-errors';

type Props = { hotelId: string; images: { id: string; url: string }[] };

const MAX_IMAGES = 5;
const MAX_BYTES = 5 * 1024 * 1024;

// GEN-08: hotel photos - JPG or PNG, up to 5 MB each, at most 5. The backend checks all of this again.
export default function HotelPhotosEditor({ hotelId, images }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState<string | null>(null);

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow choosing the same file again later
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) return setError('Only JPG and PNG images are allowed');
    if (file.size > MAX_BYTES) return setError('The image must be 5 MB or smaller');
    if (images.length >= MAX_IMAGES) return setError(`A hotel can have at most ${MAX_IMAGES} photos`);
    setBusy(true);
    setError('');
    try {
      await uploadImage(`/hotels/${hotelId}/images`, file);
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true);
    try {
      await apiFetch(`/hotels/${hotelId}/images/${toDelete}`, { method: 'DELETE' });
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setToDelete(null);
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-line bg-white p-4">
      <h2 className="font-serif text-xl text-ink">
        Photos ({images.length} / {MAX_IMAGES})
      </h2>
      {images.length === 0 && <p className="text-sm text-body">No photos yet.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {images.map((image) => (
          <li key={image.id} className="relative overflow-hidden rounded-lg border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt="Hotel photo" className="h-28 w-full object-cover" />
            <button
              type="button"
              onClick={() => setToDelete(image.id)}
              className="absolute right-1 top-1 rounded bg-white px-2 py-0.5 text-xs text-coral"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      {images.length < MAX_IMAGES && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm text-ink hover:border-coral">
          <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={onFile} disabled={busy} />
          {busy ? 'Uploading...' : 'Add a photo (JPG or PNG, max 5 MB)'}
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={toDelete !== null}
        message="Remove this photo?"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
      {busy && <Button type="button" variant="ghost" loading disabled>Working</Button>}
    </section>
  );
}
