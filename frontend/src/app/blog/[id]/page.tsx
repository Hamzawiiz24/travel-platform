import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CommentsSection } from '@/components/blog/CommentsSection';
import { LikeButton } from '@/components/blog/LikeButton';
import { ReportButton } from '@/components/blog/ReportButton';
import type { PostDetail } from '@/components/blog/types';
import { Badge, Container } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { serverFetch } from '@/lib/server-api';
import { ApiError } from '@/lib/types';

// ISR: a published post is public and changes rarely, so it is cached and regenerated every 60 seconds
export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ id: string }> };

async function loadPost(id: string): Promise<PostDetail> {
  try {
    return await serverFetch<PostDetail>(`/posts/${id}`, { auth: false, revalidate: 60 });
  } catch (error) {
    // missing, draft, hidden or deactivated author: the backend answers 404 (or 400 for a bad id)
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: Props) {
  const post = await loadPost((await params).id);
  return {
    title: `${post.title} | Voyage Blog`,
    description: post.body.replace(/\s+/g, ' ').trim().slice(0, 160),
  };
}

export default async function PostPage({ params }: Props) {
  const post = await loadPost((await params).id);
  const [cover, ...otherImages] = post.images;

  return (
    <Container>
      <article className="mx-auto max-w-3xl">
        <Link href="/blog" className="text-sm font-medium text-coral hover:text-coral-dark">
          &larr; Community Blog
        </Link>

        <h1 className="mt-4 font-serif text-3xl font-bold leading-tight text-ink md:text-4xl">{post.title}</h1>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
          {post.author._id ? (
            <Link href={`/authors/${post.author._id}`} className="font-medium text-ink hover:text-coral">
              {post.author.name}
            </Link>
          ) : (
            <span className="font-medium text-ink">{post.author.name}</span>
          )}
          {post.publishedAt && <span>{formatDate(post.publishedAt)}</span>}
        </div>

        {post.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {post.tags.map((tag) => (
              <Link key={tag} href={`/blog/tags/${encodeURIComponent(tag)}`}>
                <Badge tone="coral">#{tag}</Badge>
              </Link>
            ))}
          </div>
        )}

        {cover && (
          <div className="relative mt-6 aspect-video w-full overflow-hidden rounded-xl bg-sand">
            <Image src={cover.url} alt={post.title} fill unoptimized sizes="(min-width: 768px) 768px, 100vw" className="object-cover" priority />
          </div>
        )}

        {/* Plain text only (never raw HTML): line breaks of the author are kept */}
        <div className="mt-6 whitespace-pre-line text-base leading-relaxed text-body">{post.body}</div>

        {otherImages.length > 0 && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {otherImages.map((image) => (
              <div key={image._id} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-sand">
                <Image src={image.url} alt="" fill unoptimized sizes="(min-width: 640px) 384px, 100vw" className="object-cover" />
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-6">
          <LikeButton postId={post._id} initialCount={post.likesCount} />
          <div className="ml-auto">
            <ReportButton targetType="post" targetId={post._id} ownerId={post.author._id} />
          </div>
        </div>

        <CommentsSection postId={post._id} initial={post.comments} />
      </article>
    </Container>
  );
}
