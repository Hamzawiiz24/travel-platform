import Link from 'next/link';
import { Heart, MessageCircle } from 'lucide-react';
import type { MyPostItem } from '@/components/blog/types';
import { ButtonLink, Card, Container, EmptyState, PageHeader, Pagination, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { requireRole, serverFetch } from '@/lib/server-api';
import type { Paginated } from '@/lib/types';

// BLG-03: my posts including drafts. Private data, so Dynamic SSR (cookies forwarded, never cached)
export const dynamic = 'force-dynamic';

export const metadata = { title: 'My posts | Voyage', description: 'Your drafts and published blog posts.' };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

const TABS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'published', label: 'Published' },
];

export default async function MyPostsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole(); // any logged-in user
  const params = await searchParams;
  const rawStatus = first(params.status);
  const status = rawStatus === 'draft' || rawStatus === 'published' ? rawStatus : '';
  const page = Math.max(1, Number(first(params.page)) || 1);

  const data = await serverFetch<Paginated<MyPostItem>>('/posts/mine', { query: { status, page, limit: 10 } });

  return (
    <Container>
      <PageHeader
        serif
        title="My posts"
        subtitle="Your drafts and published stories."
        actions={<ButtonLink href="/blog/new">Write a post</ButtonLink>}
      />

      <div className="mb-6 flex gap-6 border-b border-line">
        {TABS.map((tab) => (
          <Link
            key={tab.value}
            href={tab.value ? `/blog/mine?status=${tab.value}` : '/blog/mine'}
            className={
              status === tab.value
                ? '-mb-px border-b-2 border-coral pb-2 text-sm font-semibold text-ink'
                : 'pb-2 text-sm font-medium text-muted hover:text-ink'
            }
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-4">
          <EmptyState title="No posts here yet" description="Write your first travel story and share it with the community." />
          <ButtonLink href="/blog/new">Write a post</ButtonLink>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {data.items.map((post) => (
              <Card key={post._id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-serif text-lg font-semibold text-ink">{post.title}</h2>
                    <StatusBadge status={post.status} />
                    {post.isHidden && <StatusBadge status="hidden" />}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {post.publishedAt ? `Published ${formatDate(post.publishedAt)}` : `Updated ${formatDate(post.updatedAt)}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-4 text-sm text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-4 w-4" aria-hidden />
                    {post.likesCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="h-4 w-4" aria-hidden />
                    {post.commentsCount}
                  </span>
                  {post.status === 'published' && !post.isHidden && (
                    <Link href={`/blog/${post._id}`} className="font-semibold text-coral hover:text-coral-dark">
                      View
                    </Link>
                  )}
                  <Link href={`/blog/${post._id}/edit`} className="font-semibold text-coral hover:text-coral-dark">
                    Edit
                  </Link>
                </div>
              </Card>
            ))}
          </div>
          <div className="mt-8">
            <Pagination page={data.page} totalPages={data.totalPages} />
          </div>
        </>
      )}
    </Container>
  );
}
