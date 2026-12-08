'use client';

import { Check, Copy } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, ConfirmDialog, Modal } from '@/components/ui';
import { generateTempPassword, type AdminAccount } from '@/lib/admin';
import { apiFetch } from '@/lib/api';

type Dialog = 'suspend' | 'reactivate' | 'reset' | null;

// ACC-15 / ACC-16 suspend + reactivate, ACC-07a admin-assisted password reset
export function AccountActions({ account }: { account: AdminAccount }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const close = () => setDialog(null);

  async function copyPassword() {
    if (!tempPassword) return;
    try {
      await navigator.clipboard.writeText(tempPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {account.role !== 'admin' && account.status === 'active' && (
        <Button size="sm" variant="secondary" onClick={() => setDialog('suspend')}>
          Suspend
        </Button>
      )}
      {account.status !== 'active' && (
        <Button size="sm" variant="secondary" onClick={() => setDialog('reactivate')}>
          Reactivate
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => setDialog('reset')}>
        Reset password
      </Button>

      <ConfirmDialog
        open={dialog === 'suspend'}
        title={`Suspend ${account.name}?`}
        message="They are signed out and cannot sign in until an administrator reactivates the account. They receive a notification."
        confirmLabel="Suspend account"
        onCancel={close}
        onConfirm={async () => {
          await apiFetch(`/admin/accounts/${account._id}/suspend`, { method: 'PATCH' });
          close();
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={dialog === 'reactivate'}
        danger={false}
        title={`Reactivate ${account.name}?`}
        message="The account becomes active again and the user can sign in."
        confirmLabel="Reactivate"
        onCancel={close}
        onConfirm={async () => {
          await apiFetch(`/admin/accounts/${account._id}/reactivate`, { method: 'PATCH' });
          close();
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={dialog === 'reset'}
        danger={false}
        title={`Reset the password of ${account.name}?`}
        message="A temporary password is generated and shown once. The user is signed out everywhere and must choose a new password at the next sign-in."
        confirmLabel="Generate temporary password"
        onCancel={close}
        onConfirm={async () => {
          const password = generateTempPassword();
          await apiFetch(`/admin/users/${account._id}/reset-password`, { method: 'POST', body: { newPassword: password } });
          close();
          setCopied(false);
          setTempPassword(password);
          router.refresh();
        }}
      />

      <Modal
        open={tempPassword !== null}
        onClose={() => setTempPassword(null)}
        title="Temporary password"
        size="sm"
        footer={<Button onClick={() => setTempPassword(null)}>Done</Button>}
      >
        <div className="text-left">
          <p className="text-sm text-body">
            Give this password to {account.name} ({account.email}). It is shown only once.
          </p>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-cream px-4 py-3">
            <code className="font-mono text-lg font-semibold text-ink">{tempPassword}</code>
            <Button size="sm" variant="secondary" onClick={copyPassword}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
