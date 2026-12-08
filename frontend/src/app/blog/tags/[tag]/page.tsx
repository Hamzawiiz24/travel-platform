import { PostCard } from '@/components/blog/PostCard';
import type { PostList } from '@/components/blog/types';
import { ButtonLink, Container, EmptyState, PageHeader, Pagination } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';

// BLG-08: posts with one tag. Dynamic SSR (depends on the tag and ?page=)
export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ tag: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props) {
  const tag = decodeURIComponent((await params).tag);
  return { title: `#${tag} | Voyage Blog`, description: `Travel posts tagged ${tag}.` };
}

export default async function TagPage({ params, searchParams }: Props) {
  const tag = decodeURIComponent((await params).tag);
  const query = await searchParams;
  const rawPage = Array.isArray(query.page) ? query.page[0] : query.page;
  const page = Math.max(1, Number(rawPage) || 1);

  const data = await serverFetch<PostList>(`/tags/${encodeURIComponent(tag)}/posts`, { query: { page, limit: 10 } });

  return (
    <Container>
      <PageHeader
        serif
        title={`#${tag}`}
        subtitle={`${data.total} ${data.total === 1 ? 'post' : 'posts'} with this tag`}
        actions={<ButtonLink href="/blog">All posts</ButtonLink>}
      />

      {data.items.length === 0 ? (
        <EmptyState title="No posts with this tag" description="Try another tag or browse all posts." />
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
