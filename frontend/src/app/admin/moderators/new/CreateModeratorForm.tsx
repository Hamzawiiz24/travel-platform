'use client';

import { KeyRound, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, ButtonLink, Card, ErrorMessage, FormField, Input, Select } from '@/components/ui';
import { generateTempPassword, type ProviderSummary } from '@/lib/admin';
import { apiFetch } from '@/lib/api';
import { ApiError } from '@/lib/types';

type ProviderType = 'airline' | 'hotel';
type FieldErrors = { name?: string; email?: string; password?: string; providerId?: string };

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

// ACC-13: a moderator account is linked to exactly one airline or hotel
export function CreateModeratorForm({
  airlines,
  hotels,
}: {
  airlines: ProviderSummary[] | null;
  hotels: ProviderSummary[] | null;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [providerType, setProviderType] = useState<ProviderType>('airline');
  const [providerId, setProviderId] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string; provider: string } | null>(null);

  const providers = providerType === 'airline' ? airlines : hotels;

  function reset() {
    setName('');
    setEmail('');
    setPassword('');
    setProviderId('');
    setErrors({});
    setFormError(null);
    setCreated(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const found: FieldErrors = {};
    if (!name.trim()) found.name = 'Enter the moderator name.';
    if (!EMAIL_RULE.test(email.trim())) found.email = 'Enter a valid email address.';
    if (!PASSWORD_RULE.test(password)) found.password = 'At least 8 characters, with a letter and a digit.';
    if (!OBJECT_ID.test(providerId.trim())) {
      found.providerId = providers ? `Choose the ${providerType}.` : 'Enter a valid 24-character ID.';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await apiFetch('/admin/moderators', {
        method: 'POST',
        body: { name: name.trim(), email: email.trim(), password, providerType, providerId: providerId.trim() },
      });
      const providerName = providers?.find((p) => p._id === providerId)?.name ?? providerId;
      setCreated({ email: email.trim(), password, provider: providerName });
    } catch (err) {
      if (err instanceof ApiError) {
        const fromServer: FieldErrors = {};
        const text = err.messages.join(' ');
        if (err.status === 409 && text.toLowerCase().includes('email')) fromServer.email = text;
        else if (err.status === 409 || err.status === 404) fromServer.providerId = text;
        const emailError = err.fieldError('email');
        const passwordError = err.fieldError('password');
        if (emailError) fromServer.email = emailError;
        if (passwordError) fromServer.password = passwordError;
        if (Object.keys(fromServer).length > 0) {
          setErrors(fromServer);
          return;
        }
      }
      setFormError(err);
    } finally {
      setSaving(false);
    }
  }

  if (created) {
    return (
      <Card className="max-w-2xl">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sage">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-ink">Moderator account created</h2>
            <p className="mt-1 text-sm text-body">
              Give these sign-in details to the moderator of {created.provider}. They must choose a new password at the
              first sign-in.
            </p>
            <div className="mt-4 space-y-2 rounded-xl bg-cream p-4 text-sm">
              <p>
                <span className="text-muted">Email: </span>
                <span className="font-semibold text-ink">{created.email}</span>
              </p>
              <p>
                <span className="text-muted">Temporary password: </span>
                <span className="font-mono font-semibold text-ink">{created.password}</span>
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={reset}>Create another</Button>
              <ButtonLink href="/admin/accounts" variant="secondary">
                View accounts
              </ButtonLink>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError ? <ErrorMessage error={formError} title="Could not create the moderator" /> : null}

        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Full name" htmlFor="name" error={errors.name} required>
            <Input id="name" invalid={!!errors.name} value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField label="Email" htmlFor="email" error={errors.email} required>
            <Input id="email" type="email" invalid={!!errors.email} value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
        </div>

        <FormField label="Temporary password" htmlFor="password" error={errors.password} hint="The moderator must change it at the first sign-in." required>
          <div className="flex gap-2">
            <Input id="password" invalid={!!errors.password} value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button variant="secondary" onClick={() => setPassword(generateTempPassword())}>
              <KeyRound className="h-4 w-4" /> Generate
            </Button>
          </div>
        </FormField>

        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Provider type" htmlFor="providerType" required>
            <Select
              id="providerType"
              value={providerType}
              onChange={(e) => {
                setProviderType(e.target.value as ProviderType);
                setProviderId('');
              }}
            >
              <option value="airline">Airline moderator</option>
              <option value="hotel">Hotel moderator</option>
            </Select>
          </FormField>

          <FormField
            label={providerType === 'airline' ? 'Airline' : 'Hotel'}
            htmlFor="providerId"
            error={errors.providerId}
            hint={providers ? undefined : 'The list is not available yet - paste the ID from the database.'}
            required
          >
            {providers ? (
              <Select id="providerId" invalid={!!errors.providerId} value={providerId} onChange={(e) => setProviderId(e.target.value)}>
                <option value="">Choose...</option>
                {providers.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                    {p.code ? ` (${p.code})` : ''}
                    {p.isActive === false ? ' - inactive' : ''}
                  </option>
                ))}
              </Select>
            ) : (
              <Input id="providerId" invalid={!!errors.providerId} placeholder="24-character ID" value={providerId} onChange={(e) => setProviderId(e.target.value)} />
            )}
          </FormField>
        </div>

        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            Create moderator
          </Button>
        </div>
      </form>
    </Card>
  );
}
