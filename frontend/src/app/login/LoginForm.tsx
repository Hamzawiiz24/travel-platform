'use client';

import { Lock, Mail } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Button, ErrorMessage, FormField, Input } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { roleHome } from '@/lib/nav';
import { ApiError, type User } from '@/lib/types';

interface LoginResponse {
  message: string;
  mustChangePassword: boolean;
  user: User;
}

// ACC-10: only return to pages of our own site
function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return null;
  if (next.startsWith('/login') || next.startsWith('/register') || next.startsWith('/auth/')) return null;
  return next;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const { user, loading, setUser } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Logged in (already, or just now) -> forced password change, the page they wanted, or their role home (ACC-04)
  useEffect(() => {
    if (loading || !user) return;
    if (user.mustChangePassword) router.replace('/account/change-password');
    else router.replace(next ?? roleHome[user.role]);
  }, [loading, user, next, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password },
      });
      setUser(res.user); // the effect above redirects
    } catch (err) {
      // ACC-04: generic message for wrong email OR password; ACC-05: lockout / suspended come as 403
      if (err instanceof ApiError && err.status === 401) setError('Invalid email or password.');
      else if (err instanceof ApiError) setError(err.messages.join(' '));
      else setError('Could not reach the server. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {error && <ErrorMessage error={error} title="Sign in failed" />}

      <FormField label="Email" htmlFor="email" required>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          icon={<Mail className="h-4 w-4" />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </FormField>

      <FormField label="Password" htmlFor="password" required>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          icon={<Lock className="h-4 w-4" />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </FormField>

      <Button type="submit" fullWidth size="lg" loading={submitting}>
        Sign In
      </Button>
    </form>
  );
}
