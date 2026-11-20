import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { AuditService } from '../audit/audit.service';
import { Comment, CommentDocument } from '../comments/schemas/comment.schema';
import { parseObjectId } from '../common/utils/object-id';
import { ItinerariesService } from '../itineraries/itineraries.service';
import { Itinerary, ItineraryDocument } from '../itineraries/schemas/itinerary.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { excerpt, PostsService } from '../posts/posts.service';
import { Post, PostDocument, PostStatus } from '../posts/schemas/post.schema';
import type { UserDocument } from '../users/schemas/user.schema';
import { CreateReportDto, ReportListQueryDto, ResolveReportDto } from './dto/report.dto';
import { Report, ReportDocument, ReportStatus, ReportTargetType } from './schemas/report.schema';

interface TargetInfo {
  owner: Types.ObjectId | null; // author of the content (to notify them)
  preview: string; // short text for the admin list
  visible: boolean; // can a normal user see it right now?
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(Report.name) private readonly reportModel: Model<ReportDocument>,
    @InjectModel(Post.name) private readonly postModel: Model<PostDocument>,
    @InjectModel(Comment.name) private readonly commentModel: Model<CommentDocument>,
    @InjectModel(Itinerary.name) private readonly itineraryModel: Model<ItineraryDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly posts: PostsService,
    private readonly itineraries: ItinerariesService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // =================== Helpers ===================

  /** Person 3's Review model, looked up by name so this module works before it is merged */
  private reviewModel(): Model<any> {
    const model = this.connection.models['Review'];
    if (!model) throw new BadRequestException('Reviews are not available yet');
    return model;
  }

  private parseType(type: string): ReportTargetType {
    const types = Object.values(ReportTargetType) as string[];
    if (!types.includes(type)) throw new BadRequestException(`type must be one of: ${types.join(', ')}`);
    return type as ReportTargetType;
  }

  /** Loads the reported content: its owner, a preview and whether it is publicly visible. 404 if it does not exist. */
  private async loadTarget(type: ReportTargetType, id: Types.ObjectId): Promise<TargetInfo> {
    switch (type) {
      case ReportTargetType.POST: {
        const post = await this.postModel.findById(id);
        if (!post) throw new NotFoundException('Post not found');
        return {
          owner: post.author,
          preview: `${post.title} - ${excerpt(post.body, 120)}`,
          visible: post.status === PostStatus.PUBLISHED && !post.isHidden,
        };
      }
      case ReportTargetType.COMMENT: {
        const comment = await this.commentModel.findById(id);
        if (!comment) throw new NotFoundException('Comment not found');
        return { owner: comment.author, preview: excerpt(comment.content, 120), visible: !comment.isHidden };
      }
      case ReportTargetType.ITINERARY: {
        const itinerary = await this.itineraryModel.findById(id);
        if (!itinerary) throw new NotFoundException('Itinerary not found');
        return { owner: itinerary.owner, preview: itinerary.title, visible: itinerary.isPublic && !itinerary.isHidden };
      }
      case ReportTargetType.REVIEW: {
        const review = await this.reviewModel().findById(id).lean<Record<string, any>>();
        if (!review) throw new NotFoundException('Review not found');
        const text = String(review.comment ?? review.review ?? review.text ?? '');
        return {
          owner: review.user ?? review.author ?? null,
          preview: text ? excerpt(text, 120) : `Rating ${review.rating ?? ''}`,
          visible: !review.isHidden,
        };
      }
      default:
        throw new BadRequestException('Unsupported content type');
    }
  }

  /** GEN-10: hidden content is visible only to its author and admins */
  private async hideTarget(type: ReportTargetType, id: Types.ObjectId) {
    switch (type) {
      case ReportTargetType.POST:
        await this.postModel.updateOne({ _id: id }, { isHidden: true });
        break;
      case ReportTargetType.COMMENT: {
        const comment = await this.commentModel.findById(id);
        if (comment && !comment.isHidden) {
          comment.isHidden = true;
          await comment.save();
          await this.postModel.updateOne({ _id: comment.post }, { $inc: { commentsCount: -1, score: -1 } });
        }
        break;
      }
      case ReportTargetType.ITINERARY:
        await this.itineraryModel.updateOne({ _id: id }, { isHidden: true });
        break;
      case ReportTargetType.REVIEW:
        // Raw driver update, so it works even if Person 3's schema has no isHidden field yet
        await this.reviewModel().collection.updateOne({ _id: id }, { $set: { isHidden: true } });
        break;
    }
  }

  /** Deletes the content and its children (a post's comments, likes and images; an itinerary's days, activities, budgets) */
  private async deleteTarget(type: ReportTargetType, id: Types.ObjectId) {
    switch (type) {
      case ReportTargetType.POST: {
        const post = await this.postModel.findById(id);
        if (post) await this.posts.deleteWithChildren(post);
        break;
      }
      case ReportTargetType.COMMENT: {
        const comment = await this.commentModel.findById(id);
        if (comment) {
          await comment.deleteOne();
          if (!comment.isHidden) {
            await this.postModel.updateOne({ _id: comment.post }, { $inc: { commentsCount: -1, score: -1 } });
          }
        }
        break;
      }
      case ReportTargetType.ITINERARY:
        await this.itineraries.deleteWithChildren(id);
        break;
      case ReportTargetType.REVIEW:
        await this.reviewModel().deleteOne({ _id: id });
        break;
    }
  }
  
  /** All OPEN reports on this content get the same final status */
  private async closeOpenReports(type: ReportTargetType, id: Types.ObjectId, status: ReportStatus, adminId: Types.ObjectId) {
    const result = await this.reportModel.updateMany(
      { targetType: type, targetId: id, status: ReportStatus.OPEN },
      { status, handledBy: adminId, handledAt: new Date() },
    );
    return result.modifiedCount;
  }

  private async notifyOwner(owner: Types.ObjectId | null, type: ReportTargetType, action: 'hide' | 'delete') {
    if (!owner) return;
    await this.notifications.notify(
      owner,
      action === 'hide' ? 'CONTENT_HIDDEN' : 'CONTENT_DELETED',
      `Your ${type} was ${action === 'hide' ? 'hidden' : 'deleted'} by an administrator`,
    );
  }

  // =================== GEN-09: report content ===================

  async create(user: UserDocument, dto: CreateReportDto) {
    const targetId = parseObjectId(dto.targetId, 'Content');
    const target = await this.loadTarget(dto.targetType, targetId);
    if (!target.visible) throw new NotFoundException('Content not found');
    if (target.owner && String(target.owner) === String(user._id)) {
      throw new BadRequestException('You cannot report your own content');
    }
    try {
      return await this.reportModel.create({
        reporter: user._id,
        targetType: dto.targetType,
        targetId,
        targetOwner: target.owner,
        reason: dto.reason,
      });
    } catch (error) {
      // Unique index { reporter, targetType, targetId }: at most once per item
      if ((error as { code?: number }).code === 11000) throw new ConflictException('You have already reported this item');
      throw error;
    }
  }

  // =================== GEN-10: admin moderation ===================

  async list(query: ReportListQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const filter: Record<string, unknown> = { status: query.status ?? ReportStatus.OPEN };
    if (query.targetType) filter.targetType = query.targetType;

    const [docs, total] = await Promise.all([
      this.reportModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('reporter', 'name')
        .populate('handledBy', 'name'),
      this.reportModel.countDocuments(filter),
    ]);

    const items = await Promise.all(
      docs.map(async (report) => {
        let target: { preview: string; owner: Types.ObjectId | null; publiclyVisible: boolean } | null = null;
        try {
          const info = await this.loadTarget(report.targetType, report.targetId);
          target = { preview: info.preview, owner: info.owner, publiclyVisible: info.visible };
        } catch {
          target = null; // content no longer exists
        }
        return {
          _id: report._id,
          targetType: report.targetType,
          targetId: report.targetId,
          reason: report.reason,
          status: report.status,
          reporter: report.reporter,
          handledBy: report.handledBy,
          handledAt: report.handledAt,
          createdAt: report.get('createdAt'),
          target,
        };
      }),
    );
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async resolve(id: string, admin: UserDocument, dto: ResolveReportDto) {
    const report = await this.reportModel.findById(parseObjectId(id, 'Report'));
    if (!report) throw new NotFoundException('Report not found');
    if (report.status !== ReportStatus.OPEN) throw new ConflictException(`This report is already ${report.status}`);

    if (dto.action === 'dismiss') {
      report.status = ReportStatus.DISMISSED;
      report.handledBy = admin._id;
      report.handledAt = new Date();
      await report.save();
    } else {
      if (dto.action === 'hide') await this.hideTarget(report.targetType, report.targetId);
      else await this.deleteTarget(report.targetType, report.targetId);
      const status = dto.action === 'hide' ? ReportStatus.HIDDEN : ReportStatus.DELETED;
      await this.closeOpenReports(report.targetType, report.targetId, status, admin._id);
      await this.notifyOwner(report.targetOwner, report.targetType, dto.action);
    }

    // GEN-07: every moderation action is audited
    await this.audit.log(admin._id, `REPORT_${dto.action.toUpperCase()}`, report.targetType, report.targetId, {
      reportId: report._id,
    });
    return this.reportModel.findById(report._id);
  }

  // GEN-10: hide content directly (without a report)
  async hideContent(type: string, id: string, admin: UserDocument) {
    const targetType = this.parseType(type);
    const targetId = parseObjectId(id, 'Content');
    const target = await this.loadTarget(targetType, targetId);
    await this.hideTarget(targetType, targetId);
    const closedReports = await this.closeOpenReports(targetType, targetId, ReportStatus.HIDDEN, admin._id);
    await this.audit.log(admin._id, 'CONTENT_HIDE', targetType, targetId, { closedReports });
    await this.notifyOwner(target.owner, targetType, 'hide');
    return { hidden: true, targetType, targetId, closedReports };
  }

  // GEN-10: delete content directly (with its children)
  async deleteContent(type: string, id: string, admin: UserDocument) {
    const targetType = this.parseType(type);
    const targetId = parseObjectId(id, 'Content');
    const target = await this.loadTarget(targetType, targetId);
    await this.deleteTarget(targetType, targetId);
    const closedReports = await this.closeOpenReports(targetType, targetId, ReportStatus.DELETED, admin._id);
    await this.audit.log(admin._id, 'CONTENT_DELETE', targetType, targetId, { closedReports });
    await this.notifyOwner(target.owner, targetType, 'delete');
    return { deleted: true, targetType, targetId, closedReports };
  }
}