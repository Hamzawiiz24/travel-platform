import { Suspense } from 'react';
import { PageSpinner } from '@/components/ui';
import { RefreshSession } from './RefreshSession';

export const metadata = { title: 'Checking session' };

export default function RefreshPage() {
  return (
    <Suspense fallback={<PageSpinner label="Checking your session..." />}>
      <RefreshSession />
    </Suspense>
  );
}
