'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy } from 'lucide-react';
import { Button, ErrorMessage } from '@/components/ui';
import { useAuth } from '@/components/auth/AuthProvider';
import { apiFetch } from '@/lib/api';

// ITN-21: clone a public itinerary into my private ones (logged-in users only)
export function CloneButton({ itineraryId }: { itineraryId: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function clone() {
    if (!user) {
      router.push(`/login?next=/itineraries/public/${itineraryId}`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const copy = await apiFetch<{ _id: string }>(`/itineraries/${itineraryId}/clone`, { method: 'POST' });
      router.push(`/itineraries/${copy._id}/edit`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button onClick={clone} loading={busy}>
        <Copy className="h-4 w-4" /> Clone to my itineraries
      </Button>
      {error != null && <ErrorMessage error={error} />}
    </div>
  );
}
