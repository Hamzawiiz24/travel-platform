import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { parseObjectId } from '../common/utils/object-id';
import { ListQueryDto } from '../itineraries/dto/itinerary.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { PostsService } from '../posts/posts.service';
import { Post, PostDocument } from '../posts/schemas/post.schema';
import type { UserDocument } from '../users/schemas/user.schema';
import { CommentDto } from './dto/comment.dto';
import { Comment, CommentDocument } from './schemas/comment.schema';

@Injectable()
export class CommentsService {
  constructor(
    @InjectModel(Comment.name) private readonly commentModel: Model<CommentDocument>,
    @InjectModel(Post.name) private readonly postModel: Model<PostDocument>,
    private readonly posts: PostsService,
    private readonly notifications: NotificationsService,
  ) {}

  // BLG-05: only on published posts; the post's commentsCount and score go up with $inc
  async create(postId: string, user: UserDocument, dto: CommentDto) {
    const post = await this.posts.getInteractableOrFail(postId);
    const comment = await this.commentModel.create({ post: post._id, author: user._id, content: dto.content });
    await this.postModel.updateOne({ _id: post._id }, { $inc: { commentsCount: 1, score: 1 } });
    if (!post.author.equals(user._id)) {
      await this.notifications.notify(
        post.author,
        'POST_COMMENTED',
        `${user.name} commented on your post "${post.title}"`,
        `/posts/${post._id}`,
      );
    }
    return {
      _id: comment._id,
      content: comment.content,
      createdAt: comment.createdAt,
      author: { _id: user._id, name: user.name },
    };
  }

  // BLG-05: chronological, paginated
  async list(postId: string, viewer: UserDocument | null, query: ListQueryDto) {
    const post = await this.posts.getVisibleOrFail(postId, viewer);
    return this.posts.commentsFor(post._id, viewer, query);
  }

  /** BLG-07: only the author may edit/delete (404 if missing, 403 if not mine) */
  private async getAuthoredOrFail(id: string, userId: Types.ObjectId) {
    const comment = await this.commentModel.findById(parseObjectId(id, 'Comment'));
    if (!comment) throw new NotFoundException('Comment not found');
    if (!comment.author.equals(userId)) throw new ForbiddenException('Only the author can change this comment');
    return comment;
  }

  async update(id: string, userId: Types.ObjectId, dto: CommentDto) {
    const comment = await this.getAuthoredOrFail(id, userId);
    comment.content = dto.content;
    await comment.save();
    return comment;
  }

  async remove(id: string, userId: Types.ObjectId) {
    const comment = await this.getAuthoredOrFail(id, userId);
    await comment.deleteOne();
    // A hidden comment was already subtracted from the count when it was hidden
    if (!comment.isHidden) {
      await this.postModel.updateOne({ _id: comment.post }, { $inc: { commentsCount: -1, score: -1 } });
    }
    return { deleted: true };
  }
}