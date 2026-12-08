import Link from 'next/link';
import { AuthCard } from '@/components/auth/AuthCard';
import { RegisterForm } from './RegisterForm';

export const metadata = { title: 'Create an account' };

export default function RegisterPage() {
  return (
    <AuthCard
      title="Start your journey"
      subtitle="Create a free account to book flights and hotels and plan your trips."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-coral hover:text-coral-dark">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
