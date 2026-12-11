import Image from 'next/image';
import Link from 'next/link';
import { Compass, Heart, MessageCircle } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { formatDate } from '@/lib/format';
import type { PostListItem } from './types';

// Community-style post card (design/community.jpg): cover, tags, serif title, author, likes, comments.
// The whole card is clickable through the title link; tags and author are separate links above it (z-10).
export function PostCard({ post }: { post: PostListItem }) {
  return (
    <Card padded={false} hover className="relative flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[4/3] w-full bg-sand">
        {post.coverImage ? (
          <Image
            src={post.coverImage}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 1024px) 33vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-coral">
            <Compass className="h-10 w-10" aria-hidden />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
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

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-muted">
          <div className="min-w-0 truncate">
            {post.author._id ? (
              <Link href={`/authors/${post.author._id}`} className="relative z-10 font-medium text-ink hover:text-coral">
                {post.author.name}
              </Link>
            ) : (
              <span className="font-medium text-ink">{post.author.name}</span>
            )}
            {post.publishedAt && <span> &middot; {formatDate(post.publishedAt)}</span>}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3.5 w-3.5" aria-hidden />
              {post.likesCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden />
              {post.commentsCount}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
