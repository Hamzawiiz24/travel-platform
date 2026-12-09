import { UserPlus, Users } from 'lucide-react';
import { FilterForm } from '@/components/admin/FilterForm';
import { Table, Td, Th } from '@/components/admin/Table';
import { Badge, ButtonLink, EmptyState, FormField, Input, PageHeader, Pagination, Select, StatusBadge } from '@/components/ui';
import type { AdminAccount } from '@/lib/admin';
import { formatDate } from '@/lib/format';
import { pageParam, param, type SearchParams } from '@/lib/search-params';
import { serverFetch } from '@/lib/server-api';
import type { Paginated, Role } from '@/lib/types';
import { AccountActions } from './AccountActions';

export const metadata = { title: 'Accounts' };

const ROLE_LABELS: Record<Role, string> = {
  user: 'Traveler',
  admin: 'Administrator',
  airline_moderator: 'Airline moderator',
  hotel_moderator: 'Hotel moderator',
};

// ACC-14: all accounts with search, filters and pagination (Dynamic SSR)
export default async function AdminAccountsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const search = param(sp, 'search');
  const role = param(sp, 'role');
  const status = param(sp, 'status');

  const data = await serverFetch<Paginated<AdminAccount>>('/admin/accounts', {
    query: { page, limit: 10, search, role, status },
  });

  return (
    <>
      <PageHeader
        title="Accounts"
        subtitle={`${data.total} account(s). Search, filter and manage access.`}
        actions={
          <ButtonLink href="/admin/moderators/new">
            <UserPlus className="h-4 w-4" /> New moderator
          </ButtonLink>
        }
      />

      <FilterForm action="/admin/accounts">
        <FormField label="Search" htmlFor="search" className="md:w-64">
          <Input id="search" name="search" defaultValue={search} placeholder="Name or email" />
        </FormField>
        <FormField label="Role" htmlFor="role" className="md:w-48">
          <Select id="role" name="role" defaultValue={role ?? ''}>
            <option value="">All roles</option>
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Status" htmlFor="status" className="md:w-44">
          <Select id="status" name="status" defaultValue={status ?? ''}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </Select>
        </FormField>
      </FilterForm>

      {data.items.length === 0 ? (
        <EmptyState icon={Users} title="No accounts found" description="Try another search or remove the filters." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Name</Th>
              <Th>Role</Th>
              <Th>Status</Th>
              <Th>Registered</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((account) => (
              <tr key={account._id}>
                <Td>
                  <p className="font-semibold text-ink">{account.name}</p>
                  <p className="text-xs text-muted">{account.email}</p>
                </Td>
                <Td>{ROLE_LABELS[account.role]}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    <StatusBadge status={account.status} />
                    {account.mustChangePassword && <Badge tone="warning">Temporary password</Badge>}
                  </div>
                </Td>
                <Td>{formatDate(account.createdAt)}</Td>
                <Td>
                  <AccountActions account={account} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Pagination page={data.page} totalPages={data.totalPages} />
    </>
  );
}
