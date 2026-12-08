'use client';

import { ImagePlus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { errorMessages } from './ErrorMessage';
import { Spinner } from './Spinner';

export interface UploadedImage {
  _id?: string;
  id?: string;
  url: string;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png'];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * GEN-08: JPG or PNG only, max 5 MB each, at most `max` images (5 for posts/activities/hotels, 1 for an airline logo).
 * The parent does the real upload: onAdd={async (file) => { await uploadImage(`/posts/${id}/images`, file); reload(); }}
 * The backend checks the same rules again.
 */
export function ImageUploader({
  images,
  max = 5,
  onAdd,
  onRemove,
  label = 'Images',
}: {
  images: UploadedImage[];
  max?: number;
  onAdd: (file: File) => Promise<void>;
  onRemove?: (image: UploadedImage) => Promise<void>;
  label?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    const list = Array.from(files);

    if (images.length + list.length > max) {
      setError(`You can upload at most ${max} image${max > 1 ? 's' : ''}.`);
      return;
    }
    for (const file of list) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setError(`${file.name}: only JPG or PNG images are allowed.`);
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(`${file.name}: images must be 5 MB or smaller.`);
        return;
      }
    }

    setBusy(true);
    try {
      for (const file of list) await onAdd(file);
    } catch (e) {
      setError(errorMessages(e).join(', '));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove(image: UploadedImage) {
    if (!onRemove) return;
    setError(null);
    try {
      await onRemove(image);
    } catch (e) {
      setError(errorMessages(e).join(', '));
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-ink">{label}</span>
        <span className="text-xs text-muted">
          {images.length}/{max} - JPG or PNG, max 5 MB
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {images.map((image, i) => (
          <div key={image._id ?? image.id ?? image.url} className="relative aspect-square overflow-hidden rounded-xl border border-line bg-cream">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt={`Image ${i + 1}`} className="h-full w-full object-cover" />
            {onRemove && (
              <button
                type="button"
                onClick={() => handleRemove(image)}
                className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-danger shadow"
                aria-label="Remove image"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}

        {images.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-muted transition-colors hover:border-coral hover:text-coral"
          >
            {busy ? (
              <Spinner />
            ) : (
              <>
                <ImagePlus className="h-6 w-6" />
                <span className="text-xs">Add</span>
              </>
            )}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple={max > 1}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {error && (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
