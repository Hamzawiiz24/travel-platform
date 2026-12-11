'use client';

import { Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Button, ErrorMessage, FormField, Input } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { roleHome } from '@/lib/nav';
import { ApiError } from '@/lib/types';

type FieldErrors = { current?: string; next?: string; confirm?: string };
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDone(false);
    setFormError(null);

    const found: FieldErrors = {};
    if (!currentPassword) found.current = forced ? 'Enter the temporary password you were given.' : 'Enter your current password.';
    if (!PASSWORD_RULE.test(newPassword)) found.next = 'At least 8 characters, with at least one letter and one digit.';
    else if (newPassword === currentPassword) found.next = 'The new password must be different from the current one.';
    if (confirm !== newPassword) found.confirm = 'Passwords do not match.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await apiFetch('/auth/change-password', { method: 'PATCH', body: { currentPassword, newPassword } });
      const me = await refreshUser(); // mustChangePassword is now false
      if (forced) {
        router.replace(me ? roleHome[me.role] : '/');
        router.refresh();
        return;
      }
      setDone(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
    } catch (err) {
      if (err instanceof ApiError) {
        const text = err.messages.join(' ').toLowerCase();
        if (text.includes('current password')) setErrors({ current: err.messages.join(' ') });
        else if (text.includes('different') || err.fieldError('newPassword')) setErrors({ next: err.messages.join(' ') });
        else setFormError(err);
      } else {
        setFormError(err);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {forced && (
        <p className="rounded-xl border border-amber/30 bg-amber/15 p-3 text-sm text-[#8A5D00]">
          Your password was set by an administrator. You need to choose your own password before you continue.
        </p>
      )}
      {formError ? <ErrorMessage error={formError} title="Could not change your password" /> : null}
      {done && (
        <p role="status" className="rounded-xl border border-sage/20 bg-sage-soft p-3 text-sm font-medium text-sage">
          Your password was changed.
        </p>
      )}

      <FormField label={forced ? 'Temporary password' : 'Current password'} htmlFor="current" error={errors.current} required>
        <Input
          id="current"
          type="password"
          autoComplete="current-password"
          icon={<Lock className="h-4 w-4" />}
          invalid={!!errors.current}
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
      </FormField>

      <FormField label="New password" htmlFor="new" error={errors.next} hint="At least 8 characters, with a letter and a digit." required>
        <Input
          id="new"
          type="password"
          autoComplete="new-password"
          icon={<Lock className="h-4 w-4" />}
          invalid={!!errors.next}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
      </FormField>

      <FormField label="Confirm new password" htmlFor="confirm" error={errors.confirm} required>
        <Input
          id="confirm"
          type="password"
          autoComplete="new-password"
          icon={<Lock className="h-4 w-4" />}
          invalid={!!errors.confirm}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </FormField>

      <Button type="submit" fullWidth size="lg" loading={saving}>
        {forced ? 'Set password and continue' : 'Change password'}
      </Button>
    </form>
  );
}
