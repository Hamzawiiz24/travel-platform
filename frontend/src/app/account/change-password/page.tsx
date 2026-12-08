import Link from 'next/link';
import { AuthCard } from '@/components/auth/AuthCard';
import { requireRole } from '@/lib/server-api';
import { ChangePasswordForm } from './ChangePasswordForm';

export const metadata = { title: 'Change password' };

// Dynamic SSR: needs the logged-in user to know if the change is forced (temporary password)
export default async function ChangePasswordPage() {
  const user = await requireRole();
  const forced = !!user.mustChangePassword;

  return (
    <AuthCard
      title={forced ? 'Set a new password' : 'Change password'}
      subtitle={forced ? 'One last step before you start.' : 'Enter your current password and choose a new one.'}
      footer={
        forced ? undefined : (
          <Link href="/account" className="font-semibold text-coral hover:text-coral-dark">
            Back to my account
          </Link>
        )
      }
    >
      <ChangePasswordForm forced={forced} />
    </AuthCard>
  );
}
