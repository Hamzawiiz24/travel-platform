'use client';

import { Button } from '@/components/ui';

// Error boundary for /hotels (error.tsx must be a client component)
export default function HotelsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="font-serif text-2xl text-ink">Could not load hotels</h1>
      <p className="mt-2 text-body">{error.message || 'Please try again.'}</p>
      <div className="mt-6">
        <Button variant="secondary" onClick={() => reset()}>
          Try again
        </Button>
      </div>
    </div>
  );
}
