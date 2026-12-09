'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button, ConfirmDialog } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { errorText } from './api-errors';

type Props = { hotelId: string; roomId: string; roomName: string; isActive: boolean };

type Pending = 'deactivate' | 'delete' | null;

// HTL-06: deactivate (hidden from search) or delete (only if never reserved) - both confirmed first (GEN-03).
// The backend refuses both while the room has upcoming reservations; we show its message.
export default function RoomRowActions({ hotelId, roomId, roomName, isActive }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function setActive(active: boolean) {
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/hotels/${hotelId}/rooms/${roomId}`, { method: 'PATCH', body: { isActive: active } });
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/hotels/${hotelId}/rooms/${roomId}`, { method: 'DELETE' });
      router.refresh();
    } catch (err) {
      setError(errorText(err)); // e.g. 409 "has been reserved before ... Deactivate it instead"
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-2">
        <Link href={`/moderator/hotel/rooms/${roomId}`} className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:border-coral">
          Edit and dates
        </Link>
        {isActive ? (
          <Button type="button" variant="secondary" loading={busy && pending === 'deactivate'} onClick={() => setPending('deactivate')}>
            Deactivate
          </Button>
        ) : (
          <Button type="button" variant="secondary" loading={busy} onClick={() => setActive(true)}>
            Activate
          </Button>
        )}
        <Button type="button" variant="danger" loading={busy && pending === 'delete'} onClick={() => setPending('delete')}>
          Delete
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={pending === 'deactivate'}
        message={`Deactivate room ${roomName}? It will be hidden from search.`}
        onConfirm={() => setActive(false)}
        onCancel={() => setPending(null)}
      />
      <ConfirmDialog
        open={pending === 'delete'}
        message={`Delete room ${roomName}? This is only possible if it was never reserved.`}
        onConfirm={remove}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
