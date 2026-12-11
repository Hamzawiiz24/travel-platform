import { notFound, redirect } from 'next/navigation';
import { PostEditor } from '@/components/blog/PostEditor';
import type { PostDetail } from '@/components/blog/types';
import { Container, PageHeader } from '@/components/ui';
import { requireRole, serverFetch } from '@/lib/server-api';
import { ApiError } from '@/lib/types';

// BLG-04: edit my post. Dynamic SSR: loads the post with my cookies (so my drafts are visible), then hands it
// to the Client Component editor.
export const dynamic = 'force-dynamic';

export const metadata = { title: 'Edit post | Voyage' };

type Props = { params: Promise<{ id: string }> };

async function loadPost(id: string): Promise<PostDetail> {
  try {
    return await serverFetch<PostDetail>(`/posts/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
}

export default async function EditPostPage({ params }: Props) {
  const { id } = await params;
  const user = await requireRole();
  const post = await loadPost(id);

  // Only the author edits a post (the backend also answers 403)
  if (post.author._id !== user._id) redirect(`/blog/${id}`);

  return (
    <Container>
      <div className="mx-auto max-w-3xl">
        <PageHeader serif title="Edit post" subtitle={post.status === 'published' ? 'This post is published.' : 'This post is a draft.'} />
        <PostEditor post={post} />
      </div>
    </Container>
  );
}
