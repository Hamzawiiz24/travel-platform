'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Button, ErrorMessage, FormField, Input, Select } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { ApiError, type User } from '@/lib/types';

type FieldErrors = { name?: string; phone?: string; currency?: string };
const PHONE_RULE = /^\+?[0-9]{7,15}$/;

// ACC-09: the user can change only name, phone and preferred currency (email/role are fixed)
export function ProfileForm({ user, currencies }: { user: User; currencies: string[] }) {
  const router = useRouter();
  const { setUser } = useAuth();

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [currency, setCurrency] = useState(user.preferences?.currency ?? 'USD');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const options = currencies.includes(currency) ? currencies : [currency, ...currencies];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setFormError(null);

    const found: FieldErrors = {};
    if (!name.trim()) found.name = 'Name cannot be empty.';
    if (phone.trim() && !PHONE_RULE.test(phone.trim())) found.phone = 'Phone must be 7-15 digits, optionally starting with +.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const updated = await apiFetch<User>('/users/me', {
        method: 'PATCH',
        body: { name: name.trim(), currency, ...(phone.trim() ? { phone: phone.trim() } : {}) },
      });
      setUser(updated); // navbar shows the new name immediately
      setSaved(true);
      router.refresh();
    } catch (err) {
      const fromServer: FieldErrors = {};
      if (err instanceof ApiError) {
        const nameError = err.fieldError('name');
        const phoneError = err.fieldError('phone');
        const currencyError = err.fieldError('currency');
        if (nameError) fromServer.name = nameError;
        if (phoneError) fromServer.phone = phoneError;
        if (currencyError) fromServer.currency = currencyError;
      }
      if (Object.keys(fromServer).length > 0) setErrors(fromServer);
      else setFormError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? <ErrorMessage error={formError} title="Could not save your profile" /> : null}
      {saved && (
        <p role="status" className="rounded-xl border border-sage/20 bg-sage-soft p-3 text-sm font-medium text-sage">
          Your profile was saved.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Full name" htmlFor="name" error={errors.name} required>
          <Input id="name" autoComplete="name" invalid={!!errors.name} value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>

        <FormField label="Email" htmlFor="email" hint="Your email cannot be changed.">
          <Input id="email" value={user.email} disabled />
        </FormField>

        <FormField label="Phone" htmlFor="phone" error={errors.phone} hint="Optional, e.g. +201001234567">
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            invalid={!!errors.phone}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </FormField>

        <FormField label="Preferred currency" htmlFor="currency" error={errors.currency} hint="Used to show prices and budgets.">
          <Select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {options.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
