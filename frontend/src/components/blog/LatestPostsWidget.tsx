import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { serverFetch } from '@/lib/server-api';
import { PostCard } from './PostCard';
import type { PostList, PostListItem } from './types';

// Home page widget: the 3 latest published posts.
// Public data, so it is cached and regenerated every 60 seconds (ISR); it never forwards cookies.
export async function LatestPostsWidget() {
  let posts: PostListItem[] = [];
  let failed = false;
  try {
    const page = await serverFetch<PostList>('/posts', {
      auth: false,
      revalidate: 60,
      query: { limit: 3, sort: 'newest' },
    });
    posts = page.items;
  } catch {
    // A broken widget must never break the whole home page
    failed = true;
  }

  return (
    <section aria-labelledby="latest-posts-title">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 id="latest-posts-title" className="font-serif text-2xl font-semibold text-ink">
          Latest from the community
        </h2>
        <Link href="/blog" className="inline-flex items-center gap-1 text-sm font-semibold text-coral hover:text-coral-dark">
          View all posts <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      {posts.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <PostCard key={post._id} post={post} />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-line bg-white p-6 text-sm text-body">
          {failed ? 'Community posts are unavailable right now. Please try again later.' : 'No posts yet. Be the first to share a trip story.'}
        </p>
      )}
    </section>
  );
}
