import { ScrollText } from 'lucide-react';
import { FilterForm } from '@/components/admin/FilterForm';
import { Table, Td, Th } from '@/components/admin/Table';
import { Badge, EmptyState, FormField, Input, PageHeader, Pagination } from '@/components/ui';
import { shortId, type AuditLogEntry } from '@/lib/admin';
import { formatDateTime } from '@/lib/format';
import { endOfDay, pageParam, param, type SearchParams } from '@/lib/search-params';
import { serverFetch } from '@/lib/server-api';
import type { Paginated } from '@/lib/types';

export const metadata = { title: 'Audit logs' };

const KNOWN_ACTIONS = [
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_REACTIVATED',
  'PASSWORD_RESET',
  'MODERATOR_CREATED',
  'PROVIDER_DEACTIVATED',
  'PROVIDER_REACTIVATED',
  'REPORT_DISMISS',
  'REPORT_HIDE',
  'REPORT_DELETE',
];

function detailsText(details?: Record<string, unknown>): string {
  if (!details || Object.keys(details).length === 0) return '-';
  const text = JSON.stringify(details);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

// GEN-07: every administrative action, newest first (Dynamic SSR)
export default async function AuditLogsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const action = param(sp, 'action')?.toUpperCase();
  const from = param(sp, 'from');
  const to = param(sp, 'to');

  const data = await serverFetch<Paginated<AuditLogEntry>>('/admin/audit-logs', {
    query: { page, limit: 20, action, from, to: endOfDay(to) },
  });

  return (
    <>
      <PageHeader title="Audit logs" subtitle="Every administrative action is recorded here." />

      <FilterForm action="/admin/audit-logs">
        <FormField label="Action" htmlFor="action" className="md:w-64">
          <Input id="action" name="action" list="audit-actions" defaultValue={action} placeholder="e.g. ACCOUNT_SUSPENDED" />
          <datalist id="audit-actions">
            {KNOWN_ACTIONS.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </FormField>
        <FormField label="From" htmlFor="from" className="md:w-44">
          <Input id="from" name="from" type="date" defaultValue={from} />
        </FormField>
        <FormField label="To" htmlFor="to" className="md:w-44">
          <Input id="to" name="to" type="date" defaultValue={to} />
        </FormField>
      </FilterForm>

      {data.items.length === 0 ? (
        <EmptyState icon={ScrollText} title="No log entries" description="Try other filters." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>When</Th>
              <Th>Administrator</Th>
              <Th>Action</Th>
              <Th>Target</Th>
              <Th>Details</Th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((log) => (
              <tr key={log._id}>
                <Td className="whitespace-nowrap">{formatDateTime(log.createdAt)}</Td>
                <Td>
                  <p className="font-medium text-ink">{log.actor?.name ?? '-'}</p>
                  <p className="text-xs text-muted">{log.actor?.email}</p>
                </Td>
                <Td>
                  <Badge tone="info">{log.action}</Badge>
                </Td>
                <Td>
                  {log.targetType} <span className="font-mono text-xs text-muted">#{shortId(log.targetId)}</span>
                </Td>
                <Td className="max-w-xs truncate font-mono text-xs">{detailsText(log.details)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Pagination page={data.page} totalPages={data.totalPages} />
    </>
  );
}
