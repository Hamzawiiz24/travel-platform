import Link from 'next/link';
import { Heart, MessageCircle } from 'lucide-react';
import { notFound } from 'next/navigation';
import type { AuthorPage } from '@/components/blog/types';
import { Badge, Card, Container, EmptyState } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { serverFetch } from '@/lib/server-api';
import { ApiError } from '@/lib/types';

// ISR: a public author page changes rarely, so it is cached and regenerated every 60 seconds.
// It shows the newest posts; the full list is on /blog.
export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ id: string }> };

async function loadAuthor(id: string): Promise<AuthorPage> {
  try {
    return await serverFetch<AuthorPage>(`/authors/${id}`, { auth: false, revalidate: 60 });
  } catch (error) {
    // unknown or deactivated author: the backend answers 404 (400 for a bad id)
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: Props) {
  const author = await loadAuthor((await params).id);
  return {
    title: `${author.name} | Voyage`,
    description: `Travel posts and public itineraries by ${author.name}.`,
  };
}

export default async function AuthorPageRoute({ params }: Props) {
  const author = await loadAuthor((await params).id);

  return (
    <Container>
      <header className="mb-10 flex items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-coral-soft text-2xl font-bold text-coral-dark" aria-hidden>
          {author.name.trim().charAt(0).toUpperCase()}
        </div>
        <div>
          <h1 className="font-serif text-3xl font-bold text-ink">{author.name}</h1>
          <p className="mt-1 text-sm text-muted">
            Member since {formatDate(author.joinedAt)} &middot; {author.publishedPostCount}{' '}
            {author.publishedPostCount === 1 ? 'post' : 'posts'} &middot; {author.publicItineraryCount} public{' '}
            {author.publicItineraryCount === 1 ? 'itinerary' : 'itineraries'}
          </p>
        </div>
      </header>

      <section className="mb-12">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-ink">Posts</h2>
        {author.posts.items.length === 0 ? (
          <EmptyState title="No posts yet" description="This author has not published anything yet." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {author.posts.items.map((post) => (
              <Card key={post._id} hover className="relative flex flex-col gap-3">
                {post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.slice(0, 3).map((tag) => (
                      <Link key={tag} href={`/blog/tags/${encodeURIComponent(tag)}`} className="relative z-10">
                        <Badge tone="coral">#{tag}</Badge>
                      </Link>
                    ))}
                  </div>
                )}
                <h3 className="font-serif text-lg font-semibold leading-snug text-ink">
                  <Link href={`/blog/${post._id}`} className="after:absolute after:inset-0">
                    {post.title}
                  </Link>
                </h3>
                <p className="line-clamp-3 text-sm text-body">{post.excerpt}</p>
                <div className="mt-auto flex items-center gap-4 text-xs text-muted">
                  {post.publishedAt && <span>{formatDate(post.publishedAt)}</span>}
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-3.5 w-3.5" aria-hidden />
                    {post.likesCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                    {post.commentsCount}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 font-serif text-2xl font-semibold text-ink">Public itineraries</h2>
        {author.publicItineraries.length === 0 ? (
          <EmptyState title="No public itineraries" description="This author has not shared any itineraries yet." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {author.publicItineraries.map((trip) => (
              <Card key={trip._id} hover className="relative flex flex-col gap-2">
                <h3 className="font-serif text-lg font-semibold leading-snug text-ink">
                  <Link href={`/itineraries/public/${trip._id}`} className="after:absolute after:inset-0">
                    {trip.title}
                  </Link>
                </h3>
                <p className="text-sm text-body">{trip.countries.join(', ')}</p>
                <p className="text-xs text-muted">
                  {trip.dayCount} {trip.dayCount === 1 ? 'day' : 'days'} &middot; starts {formatDate(trip.startDate)}
                </p>
              </Card>
            ))}
          </div>
        )}
      </section>
    </Container>
  );
}
