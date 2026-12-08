import { BlogFilters } from '@/components/blog/BlogFilters';
import { PostCard } from '@/components/blog/PostCard';
import type { PostList } from '@/components/blog/types';
import { ButtonLink, Container, EmptyState, PageHeader, Pagination } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';

// Dynamic SSR: the results depend on ?keyword=&sort=&page=, so the page is rendered on every request
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Community Blog | Voyage',
  description: 'Travel stories, tips and itineraries shared by the Voyage community.',
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const keyword = first(params.keyword).trim();
  const sort = first(params.sort) === 'newest' ? 'newest' : 'popular'; // BLG-09: interaction score, then newest
  const page = Math.max(1, Number(first(params.page)) || 1);

  const data = await serverFetch<PostList>('/posts', { query: { keyword, sort, page, limit: 10 } });

  return (
    <Container>
      <PageHeader
        serif
        title="Community Blog"
        subtitle="Travel stories and tips from our community."
        actions={<ButtonLink href="/blog/new">Write a post</ButtonLink>}
      />
      <BlogFilters keyword={keyword} sort={sort} />

      {data.items.length === 0 ? (
        <EmptyState title="No posts found" description="Try another keyword, or be the first to write about it." />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((post) => (
              <PostCard key={post._id} post={post} />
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
