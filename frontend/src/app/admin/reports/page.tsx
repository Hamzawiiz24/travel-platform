import { Flag } from 'lucide-react';
import Link from 'next/link';
import { FilterForm } from '@/components/admin/FilterForm';
import { Badge, Card, EmptyState, FormField, PageHeader, Pagination, Select, StatusBadge } from '@/components/ui';
import type { AdminReport, ReportTargetType } from '@/lib/admin';
import { formatDateTime } from '@/lib/format';
import { pageParam, param, type SearchParams } from '@/lib/search-params';
import { serverFetch } from '@/lib/server-api';
import type { Paginated } from '@/lib/types';
import { ReportActions } from './ReportActions';

export const metadata = { title: 'Reported content' };

const TYPE_LABELS: Record<ReportTargetType, string> = {
  post: 'Blog post',
  comment: 'Comment',
  itinerary: 'Itinerary',
  review: 'Hotel review',
};

function contentHref(report: AdminReport): string | null {
  if (!report.target) return null;
  if (report.targetType === 'post') return `/blog/${report.targetId}`;
  if (report.targetType === 'itinerary') return `/itineraries/public/${report.targetId}`;
  return null;
}

// GEN-10: open reports with a content preview (Dynamic SSR)
export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const status = param(sp, 'status') ?? 'open';
  const targetType = param(sp, 'targetType');

  const data = await serverFetch<Paginated<AdminReport>>('/admin/reports', {
    query: { page, limit: 10, status, targetType },
  });

  return (
    <>
      <PageHeader title="Reported content" subtitle={`${data.total} ${status} report(s).`} />

      <FilterForm action="/admin/reports">
        <FormField label="Status" htmlFor="status" className="md:w-44">
          <Select id="status" name="status" defaultValue={status}>
            <option value="open">Open</option>
            <option value="dismissed">Dismissed</option>
            <option value="hidden">Hidden</option>
            <option value="deleted">Deleted</option>
          </Select>
        </FormField>
        <FormField label="Content type" htmlFor="targetType" className="md:w-44">
          <Select id="targetType" name="targetType" defaultValue={targetType ?? ''}>
            <option value="">All types</option>
            {(Object.keys(TYPE_LABELS) as ReportTargetType[]).map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </FormField>
      </FilterForm>

      {data.items.length === 0 ? (
        <EmptyState icon={Flag} title="Nothing to review" description="There are no reports with these filters." />
      ) : (
        <ul className="space-y-4">
          {data.items.map((report) => {
            const href = contentHref(report);
            return (
              <li key={report._id}>
                <Card>
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="info">{TYPE_LABELS[report.targetType]}</Badge>
                        <StatusBadge status={report.status} />
                        {report.target && !report.target.publiclyVisible && <Badge>Not public</Badge>}
                      </div>
                      <p className="text-sm text-ink">
                        <span className="font-semibold">Reason:</span> {report.reason}
                      </p>
                      <p className="rounded-xl border-l-4 border-coral bg-cream px-4 py-3 text-sm text-body">
                        {report.target ? report.target.preview : 'This content no longer exists.'}
                      </p>
                      <p className="text-xs text-muted">
                        Reported by {report.reporter?.name ?? 'a user'} on {formatDateTime(report.createdAt)}
                        {report.handledBy ? ` - handled by ${report.handledBy.name}` : ''}
                      </p>
                      {href && (
                        <Link href={href} className="text-sm font-semibold text-coral hover:text-coral-dark">
                          Open content
                        </Link>
                      )}
                    </div>
                    {report.status === 'open' && <ReportActions reportId={report._id} />}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination page={data.page} totalPages={data.totalPages} />
    </>
  );
}
