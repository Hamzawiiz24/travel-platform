import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Comment, CommentDocument } from '../comments/schemas/comment.schema';
import { AccountStatus, Role } from '../common/enums/role.enum';
import { escapeRegex, parseObjectId } from '../common/utils/object-id';
import { ListQueryDto } from '../itineraries/dto/itinerary.dto';
import { dayDate } from '../itineraries/itineraries.service';
import { Itinerary, ItineraryDocument } from '../itineraries/schemas/itinerary.schema';
import { MAX_IMAGES } from '../media/image-file.schema';
import { deleteImageFile, toImageRecord } from '../media/image-upload';
import { NotificationsService } from '../notifications/notifications.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { CreatePostDto, MyPostsQueryDto, normalizeTag, PostListQueryDto, UpdatePostDto } from './dto/post.dto';
import { Like, LikeDocument } from './schemas/like.schema';
import { Post, PostDocument, PostStatus } from './schemas/post.schema';

type Viewer = UserDocument | null;

/** BLG-09: short preview of the body */
export function excerpt(text: string, length = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > length ? `${clean.slice(0, length).trimEnd()}...` : clean;
}

/** Only public author fields (never the email). ACC-12: deactivated users appear as "Deleted user" */
export function publicAuthor(author: unknown) {
  const value = author as { _id?: Types.ObjectId; name?: string; status?: string } | null;
  if (!value || !value.name || value.status === AccountStatus.DEACTIVATED) return { _id: null, name: 'Deleted user' };
  return { _id: value._id, name: value.name };
}

@Injectable()
export class PostsService {
  constructor(
    @InjectModel(Post.name) private readonly postModel: Model<PostDocument>,
    @InjectModel(Like.name) private readonly likeModel: Model<LikeDocument>,
    @InjectModel(Comment.name) private readonly commentModel: Model<CommentDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Itinerary.name) private readonly itineraryModel: Model<ItineraryDocument>,
    private readonly notifications: NotificationsService,
  ) {}

  // =================== Visibility helpers ===================

  /** ACC-12: posts of deactivated users are hidden */
  private async deactivatedUserIds(): Promise<Types.ObjectId[]> {
    const users = await this.userModel.find({ status: AccountStatus.DEACTIVATED }).select('_id');
    return users.map((user) => user._id);
  }

  /** Published + not hidden + author not deactivated = visible to everyone */
  private async isPubliclyVisible(post: PostDocument): Promise<boolean> {
    if (post.status !== PostStatus.PUBLISHED || post.isHidden) return false;
    const author = await this.userModel.findById(post.author).select('status');
    return !!author && author.status !== AccountStatus.DEACTIVATED;
  }

  /** BLG-02 + GEN-10: drafts and hidden posts are visible only to their author (and hidden ones to admins) - others get 404 */
  async getVisibleOrFail(id: string, viewer: Viewer): Promise<PostDocument> {
    const post = await this.postModel.findById(parseObjectId(id, 'Post'));
    if (!post) throw new NotFoundException('Post not found');
    if (viewer && post.author.equals(viewer._id)) return post;
    if (viewer?.role === Role.ADMIN && post.status === PostStatus.PUBLISHED) return post;
    if (await this.isPubliclyVisible(post)) return post;
    throw new NotFoundException('Post not found');
  }

  /** Likes and comments are only allowed on published, visible posts */
  async getInteractableOrFail(id: string): Promise<PostDocument> {
    const post = await this.postModel.findById(parseObjectId(id, 'Post'));
    if (!post || !(await this.isPubliclyVisible(post))) throw new NotFoundException('Post not found');
    return post;
  }

  /** BLG-04: only the author may change the post (404 if missing, 403 if not mine) */
  private async getAuthoredOrFail(id: string, userId: Types.ObjectId): Promise<PostDocument> {
    const post = await this.postModel.findById(parseObjectId(id, 'Post'));
    if (!post) throw new NotFoundException('Post not found');
    if (!post.author.equals(userId)) throw new ForbiddenException('Only the author can change this post');
    return post;
  }

  private toListItem(post: PostDocument) {
    return {
      _id: post._id,
      title: post.title,
      excerpt: excerpt(post.body),
      tags: post.tags,
      author: publicAuthor(post.author),
      publishedAt: post.publishedAt,
      likesCount: post.likesCount,
      commentsCount: post.commentsCount,
      coverImage: post.images[0]?.url ?? null,
    };
  }

  // =================== Posts (BLG-01 .. BLG-04, BLG-09) ===================

  async create(userId: Types.ObjectId, dto: CreatePostDto) {
    const status = dto.status ?? PostStatus.DRAFT;
    return this.postModel.create({
      author: userId,
      title: dto.title,
      body: dto.body,
      tags: dto.tags ?? [],
      status,
      publishedAt: status === PostStatus.PUBLISHED ? new Date() : null,
    });
  }

  // BLG-02 + BLG-09: published posts, filter by tag / author, keyword in title, tags or author name
  async list(query: PostListQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const authorFilter: Record<string, unknown> = { $nin: await this.deactivatedUserIds() };
    if (query.author) authorFilter.$eq = parseObjectId(query.author, 'Author');

    const filter: Record<string, any> = { status: PostStatus.PUBLISHED, isHidden: false, author: authorFilter };
    if (query.tag) filter.tags = normalizeTag(query.tag);
    if (query.keyword) {
      const pattern = new RegExp(escapeRegex(query.keyword), 'i');
      const authors = await this.userModel.find({ name: pattern }).select('_id');
      filter.$or = [{ title: pattern }, { tags: pattern }, { author: { $in: authors.map((author) => author._id) } }];
    }

    // BLG-09: interaction score (likes + comments) descending, newest first as tie-breaker
    const mode = query.sort ?? (query.keyword ? 'popular' : 'newest');
    const sort: Record<string, 1 | -1> = mode === 'popular' ? { score: -1, publishedAt: -1 } : { publishedAt: -1 };

    const [docs, total] = await Promise.all([
      this.postModel
        .find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('author', 'name status'),
      this.postModel.countDocuments(filter),
    ]);
    return {
      items: docs.map((post) => this.toListItem(post)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      ...(total === 0 ? { message: 'No results' } : {}),
    };
  }

  // BLG-03: my posts including drafts
  async mine(userId: Types.ObjectId, query: MyPostsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const filter: Record<string, unknown> = { author: userId };
    if (query.status) filter.status = query.status;
    const [docs, total] = await Promise.all([
      this.postModel.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
      this.postModel.countDocuments(filter),
    ]);
    const items = docs.map((post) => ({
      _id: post._id,
      title: post.title,
      status: post.status,
      isHidden: post.isHidden,
      tags: post.tags,
      publishedAt: post.publishedAt,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      likesCount: post.likesCount,
      commentsCount: post.commentsCount,
    }));
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // BLG-02: post page with author, like count, likedByMe and the first page of comments
  async findOne(id: string, viewer: Viewer) {
    const post = await this.getVisibleOrFail(id, viewer);
    await post.populate('author', 'name status');
    const [liked, comments] = await Promise.all([
      viewer ? this.likeModel.exists({ post: post._id, user: viewer._id }) : null,
      this.commentsFor(post._id, viewer, { page: 1, limit: 10 }),
    ]);
    return {
      _id: post._id,
      title: post.title,
      body: post.body,
      tags: post.tags,
      images: post.images,
      status: post.status,
      isHidden: post.isHidden,
      publishedAt: post.publishedAt,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      likesCount: post.likesCount,
      commentsCount: post.commentsCount,
      author: publicAuthor(post.author),
      likedByMe: !!liked,
      comments,
    };
  }

  async update(id: string, userId: Types.ObjectId, dto: UpdatePostDto) {
    const post = await this.getAuthoredOrFail(id, userId);
    if (dto.title !== undefined) post.title = dto.title;
    if (dto.body !== undefined) post.body = dto.body;
    if (dto.tags !== undefined) post.tags = dto.tags;
    if (dto.status !== undefined) {
      post.status = dto.status;
      // publishedAt is set the FIRST time the post is published
      if (dto.status === PostStatus.PUBLISHED && !post.publishedAt) post.publishedAt = new Date();
    }
    await post.save();
    return post;
  }

  async remove(id: string, userId: Types.ObjectId) {
    const post = await this.getAuthoredOrFail(id, userId);
    await this.deleteWithChildren(post);
    return { deleted: true };
  }

  /** Deletes the post with its comments, likes and image files (also used by admin moderation) */
  async deleteWithChildren(post: PostDocument) {
    await Promise.all(post.images.map((image) => deleteImageFile(image.filename)));
    await Promise.all([
      this.commentModel.deleteMany({ post: post._id }),
      this.likeModel.deleteMany({ post: post._id }),
      this.postModel.deleteOne({ _id: post._id }),
    ]);
  }

  // =================== Comments list (BLG-05, used by the comments module too) ===================

  /** Chronological. Hidden comments are visible only to their author and admins (GEN-10) */
  async commentsFor(postId: Types.ObjectId, viewer: Viewer, query: ListQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const filter: Record<string, any> = { post: postId };
    if (viewer?.role !== Role.ADMIN) {
      filter.$or = [{ isHidden: false }, ...(viewer ? [{ author: viewer._id }] : [])];
    }
    const [docs, total] = await Promise.all([
      this.commentModel
        .find(filter)
        .sort({ createdAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('author', 'name status'),
      this.commentModel.countDocuments(filter),
    ]);
    const items = docs.map((comment) => ({
      _id: comment._id,
      content: comment.content,
      isHidden: comment.isHidden,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
      author: publicAuthor(comment.author),
    }));
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // =================== Likes (BLG-06) ===================

  async like(id: string, user: UserDocument) {
    const post = await this.getInteractableOrFail(id);
    try {
      await this.likeModel.create({ post: post._id, user: user._id });
    } catch (error) {
      // The unique index { post, user } refuses a second like
      if ((error as { code?: number }).code === 11000) throw new ConflictException('Already liked');
      throw error;
    }
    const updated = await this.postModel.findByIdAndUpdate(post._id, { $inc: { likesCount: 1, score: 1 } }, { new: true });
    if (!post.author.equals(user._id)) {
      await this.notifications.notify(post.author, 'POST_LIKED', `${user.name} liked your post "${post.title}"`, `/posts/${post._id}`);
    }
    return { liked: true, likesCount: updated?.likesCount ?? post.likesCount + 1 };
  }

  async unlike(id: string, userId: Types.ObjectId) {
    const postId = parseObjectId(id, 'Post');
    const removed = await this.likeModel.findOneAndDelete({ post: postId, user: userId });
    if (!removed) throw new NotFoundException('You have not liked this post');
    const updated = await this.postModel.findByIdAndUpdate(postId, { $inc: { likesCount: -1, score: -1 } }, { new: true });
    return { liked: false, likesCount: updated?.likesCount ?? 0 };
  }

  // =================== Images (BLG-10, GEN-08) ===================

  async addImage(id: string, userId: Types.ObjectId, file: Express.Multer.File | undefined) {
    try {
      const post = await this.getAuthoredOrFail(id, userId);
      if (post.images.length >= MAX_IMAGES) throw new BadRequestException(`A post can have at most ${MAX_IMAGES} images`);
      post.images.push(await toImageRecord(file));
      await post.save();
      return post;
    } catch (error) {
      if (file) await deleteImageFile(file.filename);
      throw error;
    }
  }

  async removeImage(id: string, imageId: string, userId: Types.ObjectId) {
    const post = await this.getAuthoredOrFail(id, userId);
    const image = /^[a-fA-F0-9]{24}$/.test(imageId) ? post.images.id(imageId) : null;
    if (!image) throw new NotFoundException('Image not found');
    const filename = image.filename;
    post.images.pull(image._id);
    await post.save();
    await deleteImageFile(filename);
    return post;
  }

  // =================== Tags (BLG-08) and authors (BLG-12) ===================

  tagPosts(tag: string, query: ListQueryDto) {
    return this.list({ page: query.page, limit: query.limit, tag, sort: 'newest' } as PostListQueryDto);
  }

  async authorPage(id: string, query: ListQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const author = await this.userModel.findById(parseObjectId(id, 'Author')).select('name status createdAt');
    if (!author || author.status === AccountStatus.DEACTIVATED) throw new NotFoundException('Author not found');

    const postFilter = { author: author._id, status: PostStatus.PUBLISHED, isHidden: false };
    const itineraryFilter = { owner: author._id, isPublic: true, isHidden: false };
    const [posts, postCount, itineraries, itineraryCount] = await Promise.all([
      this.postModel.find(postFilter).sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit),
      this.postModel.countDocuments(postFilter),
      this.itineraryModel.find(itineraryFilter).sort({ createdAt: -1 }).limit(10),
      this.itineraryModel.countDocuments(itineraryFilter),
    ]);

    // Public profile only: never the email or other private fields
    return {
      _id: author._id,
      name: author.name,
      joinedAt: author.get('createdAt'),
      publishedPostCount: postCount,
      publicItineraryCount: itineraryCount,
      posts: {
        items: posts.map((post) => ({
          _id: post._id,
          title: post.title,
          excerpt: excerpt(post.body),
          tags: post.tags,
          publishedAt: post.publishedAt,
          likesCount: post.likesCount,
          commentsCount: post.commentsCount,
        })),
        total: postCount,
        page,
        limit,
        totalPages: Math.ceil(postCount / limit),
      },
      publicItineraries: itineraries.map((itinerary) => ({
        _id: itinerary._id,
        title: itinerary.title,
        countries: itinerary.countries,
        startDate: dayDate(itinerary.startDate, 0),
        dayCount: itinerary.days.length,
      })),
    };
  }
}