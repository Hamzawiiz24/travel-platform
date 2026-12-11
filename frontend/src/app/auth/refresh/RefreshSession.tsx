'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { PageSpinner } from '@/components/ui';

// Only allow redirects inside our own site (no "//evil.com")
function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

// ACC-06: the 30-minute access cookie is gone -> try the refresh token once, else go to login
export function RefreshSession() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  useEffect(() => {
    fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
      .then((res) => {
        if (res.ok) {
          router.replace(next);
          router.refresh();
        } else {
          router.replace(`/login?next=${encodeURIComponent(next)}`);
        }
      })
      .catch(() => router.replace(`/login?next=${encodeURIComponent(next)}`));
  }, [next, router]);

  return <PageSpinner label="Checking your session..." />;
}
