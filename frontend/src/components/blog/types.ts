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

export interface PostImage {
  _id: string;
  url: string;
}

export interface CommentItem {
  _id: string;
  content: string;
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
  author: PostAuthor;
}

// GET /api/posts/:id (BLG-02): likedByMe is always false for the cached public copy (no cookies)
export interface PostDetail {
  _id: string;
  title: string;
  body: string;
  tags: string[];
  images: PostImage[];
  status: 'draft' | 'published';
  isHidden: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  likesCount: number;
  commentsCount: number;
  author: PostAuthor;
  likedByMe: boolean;
  comments: Paginated<CommentItem>;
}

// GET /api/posts/mine (BLG-03)
export interface MyPostItem {
  _id: string;
  title: string;
  status: 'draft' | 'published';
  isHidden: boolean;
  tags: string[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  likesCount: number;
  commentsCount: number;
}

// GET /api/authors/:id (BLG-12)
export interface AuthorPostItem {
  _id: string;
  title: string;
  excerpt: string;
  tags: string[];
  publishedAt: string | null;
  likesCount: number;
  commentsCount: number;
}

export interface AuthorItinerary {
  _id: string;
  title: string;
  countries: string[];
  startDate: string;
  dayCount: number;
}

export interface AuthorPage {
  _id: string;
  name: string;
  joinedAt: string;
  publishedPostCount: number;
  publicItineraryCount: number;
  posts: Paginated<AuthorPostItem>;
  publicItineraries: AuthorItinerary[];
}
