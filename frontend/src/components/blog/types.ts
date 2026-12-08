import type { Paginated } from '@/lib/types';

// Same shape as PostsService.toListItem in the backend (GET /api/posts)
export interface PostAuthor {
  // null when the author account was deactivated (shown as "Deleted user")
  _id: string | null;
  name: string;
}

export interface PostListItem {
  _id: string;
  title: string;
  excerpt: string;
  tags: string[];
  author: PostAuthor;
  publishedAt: string | null;
  likesCount: number;
  commentsCount: number;
  coverImage: string | null;
}

export type PostList = Paginated<PostListItem>;
