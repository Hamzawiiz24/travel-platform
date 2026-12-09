'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';
import { Badge, Button, ConfirmDialog, ErrorMessage, Textarea } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Paginated } from '@/lib/types';
import { ReportButton } from './ReportButton';
import type { CommentItem } from './types';

const MAX = 500;
const LIMIT = 10;

// Shape of POST /api/posts/:id/comments
interface CreatedComment {
  _id: string;
  content: string;
  createdAt: string;
  author: { _id: string; name: string };
}

// BLG-05: comments oldest first with "load more"; BLG-07: edit / delete my own comments; GEN-09: report.
// The first page comes from the cached (ISR) post page. For a logged-in user it is fetched again with
// cookies, so the user also sees their own comments that a moderator hid.
export function CommentsSection({ postId, initial }: { postId: string; initial: Paginated<CommentItem> }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const userId = user?._id;

  const [comments, setComments] = useState<CommentItem[]>(initial.items);
  const [total, setTotal] = useState(initial.total);
  const [page, setPage] = useState(initial.page);
  const [totalPages, setTotalPages] = useState(initial.totalPages);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<unknown>(null);

  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<unknown>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<unknown>(null);

  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    apiFetch<Paginated<CommentItem>>(`/posts/${postId}/comments`, { query: { page: 1, limit: LIMIT } })
      .then((data) => {
        if (cancelled) return;
        setComments(data.items);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      })
      .catch(() => {
        // keep the cached comments
      });
    return () => {
      cancelled = true;
    };
  }, [postId, userId]);

  async function loadMore() {
    setLoadingMore(true);
    setListError(null);
    try {
      const data = await apiFetch<Paginated<CommentItem>>(`/posts/${postId}/comments`, {
        query: { page: page + 1, limit: LIMIT },
      });
      setComments((current) => {
        const seen = new Set(current.map((c) => c._id));
        return [...current, ...data.items.filter((c) => !seen.has(c._id))];
      });
      setTotal(data.total);
      setPage(data.page);
      setTotalPages(data.totalPages);
    } catch (err) {
      setListError(err);
    } finally {
      setLoadingMore(false);
    }
  }

  async function addComment(event: FormEvent) {
    event.preventDefault();
    const content = text.trim();
    if (!content) return;
    setPosting(true);
    setPostError(null);
    try {
      const created = await apiFetch<CreatedComment>(`/posts/${postId}/comments`, {
        method: 'POST',
        body: { content },
      });
      const item: CommentItem = {
        _id: created._id,
        content: created.content,
        isHidden: false,
        createdAt: created.createdAt,
        updatedAt: created.createdAt,
        author: created.author,
      };
      setText('');
      setTotal((n) => n + 1);
      // Oldest first: only show it now if every older page is already loaded
      if (page >= totalPages) setComments((current) => [...current, item]);
    } catch (err) {
      setPostError(err);
    } finally {
      setPosting(false);
    }
  }

  function startEdit(comment: CommentItem) {
    setEditingId(comment._id);
    setEditText(comment.content);
    setEditError(null);
  }

  async function saveEdit(id: string) {
    const content = editText.trim();
    if (!content) return;
    setSaving(true);
    setEditError(null);
    try {
      await apiFetch(`/comments/${id}`, { method: 'PATCH', body: { content } });
      const now = new Date().toISOString();
      setComments((current) => current.map((c) => (c._id === id ? { ...c, content, updatedAt: now } : c)));
      setEditingId(null);
    } catch (err) {
      setEditError(err);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteId) return;
    await apiFetch(`/comments/${deleteId}`, { method: 'DELETE' });
    setComments((current) => current.filter((c) => c._id !== deleteId));
    setTotal((n) => Math.max(0, n - 1));
    setDeleteId(null);
  }

  return (
    <section aria-labelledby="comments-title" className="mt-10">
      <h2 id="comments-title" className="mb-4 font-serif text-2xl font-semibold text-ink">
        {total} {total === 1 ? 'comment' : 'comments'}
      </h2>

      {comments.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white p-6 text-sm text-body">
          No comments yet. Start the conversation.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {comments.map((comment) => {
            const mine = !!userId && comment.author._id === userId;
            const edited = comment.updatedAt !== comment.createdAt;
            return (
              <li key={comment._id} className="rounded-2xl border border-line bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {comment.author._id ? (
                      <Link href={`/authors/${comment.author._id}`} className="font-semibold text-ink hover:text-coral">
                        {comment.author.name}
                      </Link>
                    ) : (
                      <span className="font-semibold text-ink">{comment.author.name}</span>
                    )}
                    <span className="text-xs text-muted">
                      {formatDate(comment.createdAt)}
                      {edited && ' (edited)'}
                    </span>
                    {comment.isHidden && <Badge tone="neutral">Hidden by a moderator</Badge>}
                  </div>
                  <div className="flex items-center gap-1">
                    {mine && editingId !== comment._id && (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => startEdit(comment)}>
                          Edit
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteId(comment._id)}>
                          Delete
                        </Button>
                      </>
                    )}
                    {!mine && !comment.isHidden && (
                      <ReportButton targetType="comment" targetId={comment._id} ownerId={comment.author._id} />
                    )}
                  </div>
                </div>

                {editingId === comment._id ? (
                  <div className="mt-3 space-y-2">
                    <Textarea
                      value={editText}
                      onChange={(event) => setEditText(event.target.value)}
                      maxLength={MAX}
                      rows={3}
                      aria-label="Edit your comment"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">
                        {editText.trim().length}/{MAX}
                      </span>
                      <div className="flex gap-2">
                        <Button variant="secondary" size="sm" onClick={() => setEditingId(null)} disabled={saving}>
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => saveEdit(comment._id)}
                          loading={saving}
                          disabled={!editText.trim()}
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                    <ErrorMessage error={editError} title="Could not save the comment" />
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-line text-sm text-body">{comment.content}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {page < totalPages && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
            Load more comments
          </Button>
        </div>
      )}
      <ErrorMessage error={listError} title="Could not load more comments" className="mt-3" />

      <div className="mt-6">
        {user ? (
          <form onSubmit={addComment} className="space-y-2">
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={MAX}
              rows={3}
              placeholder="Share your thoughts..."
              aria-label="Write a comment"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted">
                {text.trim().length}/{MAX}
              </span>
              <Button type="submit" loading={posting} disabled={!text.trim()}>
                Post comment
              </Button>
            </div>
            <ErrorMessage error={postError} title="Could not post the comment" />
          </form>
        ) : (
          <p className="rounded-2xl border border-line bg-white p-4 text-sm text-body">
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-coral hover:text-coral-dark">
              Log in
            </Link>{' '}
            to join the conversation.
          </p>
        )}
      </div>

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete comment?"
        message="This comment will be removed permanently."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </section>
  );
}
