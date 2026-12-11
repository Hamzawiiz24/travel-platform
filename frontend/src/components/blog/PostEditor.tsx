'use client';

import { useState, type FormEvent, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ErrorMessage,
  FormField,
  ImageUploader,
  Input,
  Textarea,
  errorMessages,
  type UploadedImage,
} from '@/components/ui';
import { apiFetch, uploadImage } from '@/lib/api';
import { ApiError } from '@/lib/types';
import type { PostDetail, PostImage } from './types';

const MAX_TAGS = 5;
const MAX_TAG_LENGTH = 30;
const MAX_IMAGES = 5;

// Same rule as the backend (BLG-08): trimmed, lowercase, no leading #
function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, ' ');
}

interface PendingImage {
  id: string;
  url: string;
  file: File;
}

// BLG-01 create (draft or published), BLG-04 edit and delete my post, BLG-08 tags, BLG-10 images (GEN-08).
// New post: images are kept in the browser and uploaded right after the post is created (the backend needs the
// post id). Existing post: images are uploaded and removed immediately.
export function PostEditor({ post }: { post?: PostDetail }) {
  const router = useRouter();

  const [title, setTitle] = useState(post?.title ?? '');
  const [body, setBody] = useState(post?.body ?? '');
  const [tags, setTags] = useState<string[]>(post?.tags ?? []);
  const [tagText, setTagText] = useState('');
  const [tagNote, setTagNote] = useState('');
  const [images, setImages] = useState<PostImage[]>(post?.images ?? []);
  const [pending, setPending] = useState<PendingImage[]>([]);

  const [busy, setBusy] = useState<'draft' | 'published' | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isPublished = post?.status === 'published';

  // GEN-02: show backend validation messages next to the right field
  const apiError = error instanceof ApiError ? error : null;
  const titleError = apiError?.fieldError('title');
  const bodyError = apiError?.fieldError('body');
  const tagsError = apiError?.messages.find((message) => /tag/i.test(message));
  const otherMessages = apiError
    ? apiError.messages.filter((message) => message !== titleError && message !== bodyError && message !== tagsError)
    : [];
  const generalError = apiError ? (otherMessages.length > 0 ? new ApiError(apiError.status, otherMessages) : null) : error;

  function addTag(raw: string) {
    const tag = normalizeTag(raw);
    if (!tag) return;
    if (tags.includes(tag)) {
      setTagText('');
      return;
    }
    if (tags.length >= MAX_TAGS) {
      setTagNote(`You can add up to ${MAX_TAGS} tags.`);
      return;
    }
    if (tag.length > MAX_TAG_LENGTH) {
      setTagNote(`A tag can have at most ${MAX_TAG_LENGTH} characters.`);
      return;
    }
    setTags([...tags, tag]);
    setTagText('');
    setTagNote('');
  }

  function onTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addTag(tagText);
    } else if (event.key === 'Backspace' && !tagText && tags.length > 0) {
      setTags(tags.slice(0, -1));
    }
  }

  function removeTag(tag: string) {
    setTags(tags.filter((item) => item !== tag));
    setTagNote('');
  }

  // New post: keep the file in the browser until the post exists
  async function addPending(file: File) {
    setPending((current) => [...current, { id: `${Date.now()}-${file.name}`, url: URL.createObjectURL(file), file }]);
  }

  async function removePending(image: UploadedImage) {
    const target = pending.find((item) => item.id === image.id);
    if (target) URL.revokeObjectURL(target.url);
    setPending((current) => current.filter((item) => item.id !== image.id));
  }

  // Existing post: upload / remove at once (POST and DELETE /posts/:id/images)
  async function addImage(file: File) {
    if (!post) return;
    const updated = await uploadImage<{ images: PostImage[] }>(`/posts/${post._id}/images`, file);
    setImages(updated.images);
  }

  async function removeImage(image: UploadedImage) {
    if (!post || !image._id) return;
    const updated = await apiFetch<{ images: PostImage[] }>(`/posts/${post._id}/images/${image._id}`, {
      method: 'DELETE',
    });
    setImages(updated.images);
  }

  async function save(status: 'draft' | 'published') {
    const problems: string[] = [];
    if (!title.trim()) problems.push('title should not be empty');
    if (!body.trim()) problems.push('body should not be empty');
    if (problems.length > 0) {
      setError(new ApiError(400, problems));
      return;
    }

    setBusy(status);
    setError(null);
    setSaved(false);
    const payload = { title: title.trim(), body: body.trim(), tags, status };

    try {
      if (post) {
        await apiFetch(`/posts/${post._id}`, { method: 'PATCH', body: payload });
        if (status === 'published') {
          router.push(`/blog/${post._id}`);
        } else {
          setSaved(true);
          router.refresh();
        }
      } else {
        const created = await apiFetch<{ _id: string }>('/posts', { method: 'POST', body: payload });
        const failed: string[] = [];
        for (const item of pending) {
          try {
            await uploadImage(`/posts/${created._id}/images`, item.file);
          } catch (err) {
            failed.push(`${item.file.name}: ${errorMessages(err).join(', ')}`);
          }
        }
        if (failed.length > 0) {
          setCreatedId(created._id);
          setError(new ApiError(400, failed));
        } else {
          router.push(status === 'published' ? `/blog/${created._id}` : '/blog/mine');
        }
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  }

  async function removePost() {
    if (!post) return;
    await apiFetch(`/posts/${post._id}`, { method: 'DELETE' });
    setConfirmDelete(false);
    router.push('/blog/mine');
    router.refresh();
  }

  const uploaderImages: UploadedImage[] = post
    ? images.map((image) => ({ _id: image._id, url: image.url }))
    : pending.map((item) => ({ id: item.id, url: item.url }));

  return (
    <>
      <Card>
        <form onSubmit={(event: FormEvent) => event.preventDefault()} className="flex flex-col gap-6">
          <FormField label="Title" htmlFor="post-title" error={titleError} hint={`${title.length}/150`} required>
            <Input
              id="post-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={150}
              invalid={!!titleError}
              placeholder="My week in Cairo"
            />
          </FormField>

          <FormField label="Story" htmlFor="post-body" error={bodyError} hint={`${body.length}/20000`} required>
            <Textarea
              id="post-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={20000}
              rows={14}
              invalid={!!bodyError}
              placeholder="Tell the community about your trip..."
            />
          </FormField>

          <FormField
            label="Tags"
            htmlFor="post-tags"
            error={tagNote || tagsError}
            hint={`Up to ${MAX_TAGS} tags, ${MAX_TAG_LENGTH} characters each. Press Enter or comma to add.`}
          >
            <div className="flex flex-col gap-2">
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <Badge key={tag} tone="coral">
                      #{tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="rounded-full hover:text-ink"
                        aria-label={`Remove tag ${tag}`}
                      >
                        <X className="h-3 w-3" aria-hidden />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
              <Input
                id="post-tags"
                value={tagText}
                onChange={(event) => setTagText(event.target.value)}
                onKeyDown={onTagKeyDown}
                onBlur={() => addTag(tagText)}
                placeholder="egypt, food, budget"
                disabled={tags.length >= MAX_TAGS}
              />
            </div>
          </FormField>

          <div>
            <ImageUploader
              label="Images"
              max={MAX_IMAGES}
              images={uploaderImages}
              onAdd={post ? addImage : addPending}
              onRemove={post ? removeImage : removePending}
            />
            {!post && <p className="mt-2 text-xs text-muted">Images are uploaded when you save the post.</p>}
          </div>

          <ErrorMessage error={generalError} title="Could not save the post" />
          {createdId && (
            <p className="text-sm text-body">
              Your post was saved, but some images failed.{' '}
              <Link href={`/blog/${createdId}/edit`} className="font-semibold text-coral hover:text-coral-dark">
                Open it to add them again.
              </Link>
            </p>
          )}
          {saved && (
            <p className="text-sm font-medium text-sage" role="status">
              Saved.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <div>
              {post && (
                <Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={busy !== null}>
                  Delete post
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => save('draft')}
                loading={busy === 'draft'}
                disabled={busy !== null}
              >
                {isPublished ? 'Move to drafts' : 'Save draft'}
              </Button>
              <Button onClick={() => save('published')} loading={busy === 'published'} disabled={busy !== null}>
                {isPublished ? 'Save changes' : 'Publish'}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this post?"
        message="The post, its comments, likes and images will be removed permanently."
        confirmLabel="Delete post"
        onConfirm={removePost}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
