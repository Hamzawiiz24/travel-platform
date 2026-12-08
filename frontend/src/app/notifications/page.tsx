import { Container, PageHeader, Pagination } from '@/components/ui';
import { requireRole, serverFetch } from '@/lib/server-api';
import type { AppNotification, Paginated } from '@/lib/types';
import { NotificationsList } from './NotificationsList';

export const metadata = { title: 'Notifications' };

// GEN-01 (Dynamic SSR + client part): newest first, 10 per page (GEN-05)
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireRole();
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const data = await serverFetch<Paginated<AppNotification>>('/notifications', { query: { page, limit: 10 } });

  return (
    <Container className="max-w-3xl">
      <PageHeader title="Notifications" subtitle="Updates about your bookings, account and posts." />
      {/* key: a new page number gives the list fresh state */}
      <NotificationsList key={page} initialItems={data.items} />
      <Pagination page={data.page} totalPages={data.totalPages} />
    </Container>
  );
}
