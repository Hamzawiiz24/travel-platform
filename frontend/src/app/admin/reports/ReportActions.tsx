'use client';

import { EyeOff, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, ConfirmDialog } from '@/components/ui';
import { apiFetch } from '@/lib/api';

type Action = 'dismiss' | 'hide' | 'delete';

const TEXTS: Record<Action, { title: string; message: string; label: string; danger: boolean }> = {
  dismiss: { title: 'Dismiss this report?', message: 'The content stays visible and the report is closed.', label: 'Dismiss', danger: false },
  hide: {
    title: 'Hide this content?',
    message: 'Only its author and admins can see it. The author is notified and all open reports on it are closed.',
    label: 'Hide content',
    danger: true,
  },
  delete: {
    title: 'Delete this content?',
    message: 'The content and everything attached to it are deleted permanently. The author is notified.',
    label: 'Delete permanently',
    danger: true,
  },
};

// GEN-10: resolve a report (every action is written to the audit log by the backend)
export function ReportActions({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [action, setAction] = useState<Action | null>(null);
  const current = action ? TEXTS[action] : null;

  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      <Button size="sm" variant="secondary" onClick={() => setAction('dismiss')}>
        Dismiss
      </Button>
      <Button size="sm" variant="secondary" onClick={() => setAction('hide')}>
        <EyeOff className="h-4 w-4" /> Hide
      </Button>
      <Button size="sm" variant="danger" onClick={() => setAction('delete')}>
        <Trash2 className="h-4 w-4" /> Delete
      </Button>
      <ConfirmDialog
        open={action !== null}
        title={current?.title}
        message={current?.message ?? ''}
        confirmLabel={current?.label}
        danger={current?.danger ?? true}
        onCancel={() => setAction(null)}
        onConfirm={async () => {
          if (!action) return;
          await apiFetch(`/admin/reports/${reportId}`, { method: 'PATCH', body: { action } });
          setAction(null);
          router.refresh();
        }}
      />
    </div>
  );
}
