'use client';

import { Lock, Mail, User as UserIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Button, Checkbox, ErrorMessage, FormField, Input } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { roleHome } from '@/lib/nav';
import { ApiError, type User } from '@/lib/types';

type Field = 'name' | 'email' | 'password' | 'confirm' | 'acceptTerms';
type FieldErrors = Partial<Record<Field, string>>;

// Same rule as the backend (ACC-01): 8-64 characters with at least one letter and one digit
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterForm() {
  const router = useRouter();
  const { user, loading, setUser } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  // Logged in -> go to the role home
  useEffect(() => {
    if (!loading && user) router.replace(roleHome[user.role]);
  }, [loading, user, router]);

  function validate(): FieldErrors {
    const found: FieldErrors = {};
    if (!name.trim()) found.name = 'Please enter your full name.';
    if (!EMAIL_RULE.test(email.trim())) found.email = 'Please enter a valid email address.';
    if (!PASSWORD_RULE.test(password)) found.password = 'At least 8 characters, with at least one letter and one digit.';
    if (confirm !== password) found.confirm = 'Passwords do not match.';
    if (!acceptTerms) found.acceptTerms = 'You must accept the terms and privacy policy.';
    return found;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: { name: name.trim(), email: email.trim(), password, acceptTerms },
      });
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ email: 'An account with this email already exists. Try signing in instead.' });
      } else if (err instanceof ApiError) {
        // GEN-02: show backend validation messages next to the right field
        const fromServer: FieldErrors = {};
        const nameError = err.fieldError('name');
        const emailError = err.fieldError('email');
        const passwordError = err.fieldError('password');
        const termsError = err.messages.find((m) => m.toLowerCase().includes('terms'));
        if (nameError) fromServer.name = nameError;
        if (emailError) fromServer.email = emailError;
        if (passwordError) fromServer.password = passwordError;
        if (termsError) fromServer.acceptTerms = termsError;
        if (Object.keys(fromServer).length > 0) setErrors(fromServer);
        else setFormError(err);
      } else {
        setFormError(err);
      }
      return;
    }

    // Account created -> log the new traveler in straight away
    try {
      const res = await apiFetch<{ user: User }>('/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password },
      });
      setUser(res.user); // the effect above redirects to the home page
    } catch {
      router.replace('/login');
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? <ErrorMessage error={formError} title="Could not create your account" /> : null}

      <FormField label="Full name" htmlFor="name" error={errors.name} required>
        <Input
          id="name"
          autoComplete="name"
          placeholder="Sara Ahmed"
          icon={<UserIcon className="h-4 w-4" />}
          invalid={!!errors.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </FormField>

      <FormField label="Email" htmlFor="email" error={errors.email} required>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          icon={<Mail className="h-4 w-4" />}
          invalid={!!errors.email}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </FormField>

      <FormField
        label="Password"
        htmlFor="password"
        error={errors.password}
        hint="At least 8 characters, with a letter and a digit."
        required
      >
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          icon={<Lock className="h-4 w-4" />}
          invalid={!!errors.password}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </FormField>

      <FormField label="Confirm password" htmlFor="confirm" error={errors.confirm} required>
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

      <FormField error={errors.acceptTerms}>
        <Checkbox
          checked={acceptTerms}
          onChange={(e) => setAcceptTerms(e.target.checked)}
          label={
            <>
              I accept the{' '}
              <Link href="/terms" target="_blank" className="font-semibold text-coral hover:text-coral-dark">
                terms of service and privacy policy
              </Link>
            </>
          }
        />
      </FormField>

      <Button type="submit" fullWidth size="lg" loading={submitting}>
        Create account
      </Button>
    </form>
  );
}
