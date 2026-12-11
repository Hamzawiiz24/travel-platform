'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, ConfirmDialog } from '@/components/ui';
import { apiFetch } from '@/lib/api';

// ACC-15: a deactivated provider is hidden from search and cannot be booked
export function ProviderToggle({ type, id, name, active }: { type: 'airline' | 'hotel'; id: string; name: string; active: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex justify-end">
      <Button size="sm" variant={active ? 'secondary' : 'primary'} onClick={() => setOpen(true)}>
        {active ? 'Deactivate' : 'Reactivate'}
      </Button>
      <ConfirmDialog
        open={open}
        danger={active}
        title={active ? `Deactivate ${name}?` : `Reactivate ${name}?`}
        message={
          active
            ? 'It is hidden from search and cannot be booked. Existing confirmed bookings stay valid. Its moderator and affected customers are notified.'
            : 'It appears in search again and can be booked.'
        }
        confirmLabel={active ? 'Deactivate' : 'Reactivate'}
        onCancel={() => setOpen(false)}
        onConfirm={async () => {
          await apiFetch(`/admin/providers/${type}/${id}/${active ? 'deactivate' : 'reactivate'}`, { method: 'PATCH' });
          setOpen(false);
          router.refresh();
        }}
      />
    </div>
  );
}
