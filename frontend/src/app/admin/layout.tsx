import type { ReactNode } from 'react';
import { AdminNav } from '@/components/admin/AdminNav';
import { requireRole } from '@/lib/server-api';

// Every /admin page: only admins (others -> login or home). Dynamic SSR.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole('admin');
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 md:py-10">
      <div className="flex flex-col gap-8 lg:flex-row">
        <aside className="lg:w-56 lg:shrink-0">
          <AdminNav />
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
