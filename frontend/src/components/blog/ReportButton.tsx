'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Flag } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Button, ErrorMessage, FormField, Modal, Textarea } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { ApiError } from '@/lib/types';

export type ReportTargetType = 'post' | 'comment' | 'itinerary' | 'review';

// GEN-09: report a post, comment, itinerary or review once, with a reason (3-500 characters).
// Hidden for the owner (the backend refuses reporting your own content). Guests are sent to login.
export function ReportButton({
  targetType,
  targetId,
  ownerId,
  size = 'sm',
}: {
  targetType: ReportTargetType;
  targetId: string;
  ownerId?: string | null;
  size?: 'sm' | 'md';
}) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState(false);

  if (user && ownerId && user._id === ownerId) return null;

  const trimmed = reason.trim();
  const tooShort = trimmed.length < 3;

  function start() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setError(null);
    setOpen(true);
  }

  function close() {
    if (busy) return;
    setOpen(false);
  }

  async function submit() {
    if (tooShort) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch('/reports', { method: 'POST', body: { targetType, targetId, reason: trimmed } });
      setDone(true);
      setOpen(false);
      setReason('');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // already reported by me: treat it as done
        setDone(true);
        setOpen(false);
      } else {
        setError(err);
      }
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return <span className="text-xs font-medium text-muted">Reported. Thank you.</span>;
  }

  return (
    <>
      <Button variant="ghost" size={size} onClick={start} aria-label={`Report this ${targetType}`}>
        <Flag className="h-4 w-4" aria-hidden />
        Report
      </Button>
      <Modal
        open={open}
        onClose={close}
        title={`Report this ${targetType}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={submit} loading={busy} disabled={tooShort}>
              Send report
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField
            label="Why are you reporting it?"
            htmlFor={`report-${targetId}`}
            hint={`${trimmed.length}/500 characters (at least 3)`}
            required
          >
            <Textarea
              id={`report-${targetId}`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              rows={4}
              placeholder="Spam, offensive content, wrong information..."
            />
          </FormField>
          <ErrorMessage error={error} title="Could not send the report" />
        </div>
      </Modal>
    </>
  );
}
