import Link from 'next/link';
import { Suspense } from 'react';
import { AuthCard } from '@/components/auth/AuthCard';
import { PageSpinner } from '@/components/ui';
import { LoginForm } from './LoginForm';

export const metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to manage your trips, bookings and stories."
      footer={
        <>
          New to Voyage?{' '}
          <Link href="/register" className="font-semibold text-coral hover:text-coral-dark">
            Create an account
          </Link>
        </>
      }
    >
      <Suspense fallback={<PageSpinner />}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
