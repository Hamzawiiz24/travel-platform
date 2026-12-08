'use client';

import { Button } from '@/components/ui';

export default function ModeratorError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-2xl border border-coral bg-coral-soft p-6 text-center">
      <p className="font-serif text-xl text-ink">Something went wrong</p>
      <p className="mt-1 text-body">{error.message || 'Please try again.'}</p>
      <div className="mt-4">
        <Button variant="secondary" onClick={() => reset()}>
          Try again
        </Button>
      </div>
    </div>
  );
}
