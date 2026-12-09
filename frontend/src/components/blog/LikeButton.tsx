'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Button } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { ApiError } from '@/lib/types';
import type { PostDetail } from './types';

interface LikeResult {
  liked: boolean;
  likesCount: number;
}

// BLG-06: like once / unlike. The page itself is cached (ISR) and has no cookies, so after load this
// component asks the API if the logged-in user already liked the post. Guests are sent to login (ACC-10).
export function LikeButton({ postId, initialCount }: { postId: string; initialCount: number }) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const userId = user?._id;

  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    apiFetch<PostDetail>(`/posts/${postId}`)
      .then((post) => {
        if (cancelled) return;
        setLiked(post.likedByMe);
        setCount(post.likesCount);
      })
      .catch(() => {
        // the cached count is still shown
      });
    return () => {
      cancelled = true;
    };
  }, [postId, userId]);

  async function toggle() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await apiFetch<LikeResult>(`/posts/${postId}/like`, { method: liked ? 'DELETE' : 'POST' });
      setLiked(result.liked);
      setCount(result.likesCount);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setLiked(true);
      else setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant={liked ? 'primary' : 'secondary'} onClick={toggle} loading={busy} aria-pressed={liked}>
        <Heart className={liked ? 'h-4 w-4 fill-current' : 'h-4 w-4'} aria-hidden />
        {count} {count === 1 ? 'like' : 'likes'}
      </Button>
      {error && (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
