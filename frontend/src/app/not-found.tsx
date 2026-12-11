import { MapPinOff } from 'lucide-react';
import { ButtonLink, Container, EmptyState } from '@/components/ui';

export default function NotFound() {
  return (
    <Container className="max-w-2xl">
      <EmptyState
        icon={MapPinOff}
        title="Page not found"
        description="This page doesn't exist or was moved. Let's get you back on track."
        action={<ButtonLink href="/">Back to home</ButtonLink>}
      />
    </Container>
  );
}
