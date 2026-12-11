'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Button, ConfirmDialog } from '@/components/ui';
import { apiFetch } from '@/lib/api';

// ACC-12: deactivate my account (blocked by the backend if there are upcoming confirmed bookings)
export function DeactivateAccount() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Deactivate account
      </Button>
      <ConfirmDialog
        open={open}
        title="Deactivate your account?"
        message="You will be logged out and will not be able to sign in again. Your booking history is kept."
        confirmLabel="Yes, deactivate"
        onCancel={() => setOpen(false)}
        onConfirm={async () => {
          await apiFetch('/users/me', { method: 'DELETE' }); // errors are shown inside the dialog
          setOpen(false);
          setUser(null);
          router.replace('/');
          router.refresh();
        }}
      />
    </>
  );
}
