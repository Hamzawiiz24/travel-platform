import { CalendarDays, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { Badge, ButtonLink, Card, CardTitle, Container, PageHeader, StatusBadge } from '@/components/ui';
import { formatDate, initials } from '@/lib/format';
import { requireRole, serverFetch } from '@/lib/server-api';
import type { Role } from '@/lib/types';
import { DeactivateAccount } from './DeactivateAccount';
import { ProfileForm } from './ProfileForm';

export const metadata = { title: 'My account' };

const roleLabel: Record<Role, string> = {
  user: 'Traveler',
  admin: 'Administrator',
  airline_moderator: 'Airline Moderator',
  hotel_moderator: 'Hotel Moderator',
};

// ACC-11: view my profile (Dynamic SSR - personal data, rendered per request with the user's cookies)
export default async function AccountPage() {
  const user = await requireRole();

  let currencies: string[] = [];
  try {
    currencies = await serverFetch<string[]>('/reference/currencies', { auth: false, revalidate: 3600 });
  } catch {
    currencies = [];
  }

  return (
    <Container>
      <PageHeader title="My account" subtitle="Manage your profile, preferences and security." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="h-fit">
          <div className="flex flex-col items-center text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-ink text-2xl font-bold text-white">
              {initials(user.name)}
            </span>
            <h2 className="mt-4 text-xl font-semibold text-ink">{user.name}</h2>
            <div className="mt-2">
              <Badge tone="coral">{roleLabel[user.role]}</Badge>
            </div>
          </div>
          <div className="mt-6 space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted" />
              <span className="truncate">{user.email}</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-muted" />
              <span>Status:</span>
              <StatusBadge status={user.status} />
            </div>
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-muted" />
              <span>Member since {formatDate(user.createdAt)}</span>
            </div>
          </div>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardTitle>Profile and preferences</CardTitle>
            <p className="mb-5 mt-1 text-sm text-muted">This information is used across your bookings and itineraries.</p>
            <ProfileForm user={user} currencies={currencies} />
          </Card>

          <Card>
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <CardTitle>Password</CardTitle>
                <p className="mt-1 text-sm text-muted">Change the password you use to sign in.</p>
              </div>
              <ButtonLink href="/account/change-password" variant="secondary">
                <KeyRound className="h-4 w-4" /> Change password
              </ButtonLink>
            </div>
          </Card>

          {user.role === 'user' && (
            <Card className="border-danger/30">
              <CardTitle className="text-danger">Deactivate account</CardTitle>
              <p className="mb-4 mt-1 text-sm text-body">
                Deactivating logs you out and blocks future sign-ins. This is not possible while you have upcoming
                confirmed bookings.
              </p>
              <DeactivateAccount />
            </Card>
          )}
        </div>
      </div>
    </Container>
  );
}
