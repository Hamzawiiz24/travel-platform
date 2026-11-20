import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { paginate } from '../common/utils/paginate';
import { Notification, NotificationDocument } from './schemas/notification.schema';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private readonly notificationModel: Model<NotificationDocument>,
  ) {}

  /** Used by EVERY team member to send an in-app notification */
  async notify(userId: string | Types.ObjectId, type: string, message: string, link?: string) {
    return this.notificationModel.create({ user: userId, type, message, link });
  }

  async findMine(userId: Types.ObjectId, query: PaginationQueryDto) {
    return paginate(this.notificationModel, { user: userId }, query);
  }

  // GEN-01: unread count
  async unreadCount(userId: Types.ObjectId) {
    const unread = await this.notificationModel.countDocuments({ user: userId, read: false });
    return { unread };
  }

  // GEN-01: mark all as read
  async markAllAsRead(userId: Types.ObjectId) {
    const result = await this.notificationModel.updateMany({ user: userId, read: false }, { read: true });
    return { updated: result.modifiedCount };
  }

  // GEN-01: mark one as read
  async markAsRead(id: string, userId: Types.ObjectId) {
    const notification = await this.notificationModel.findOneAndUpdate(
      { _id: id, user: userId }, // ownership: only MY notification
      { read: true },
      { new: true },
    );
    if (!notification) throw new NotFoundException('Notification not found');
    return notification;
  }
}
