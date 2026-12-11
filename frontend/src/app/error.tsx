'use client';

import { Container, Button, ErrorMessage } from '@/components/ui';

// Error boundary for every page (must be a Client Component)
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Container className="max-w-2xl">
      <ErrorMessage error={error} title="This page could not be loaded" />
      <div className="mt-4">
        <Button variant="secondary" onClick={reset}>
          Try again
        </Button>
      </div>
    </Container>
  );
}
