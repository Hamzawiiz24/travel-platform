import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog, AuditLogDocument } from './schemas/audit-log.schema';

@Injectable()
export class AuditService {
  constructor(@InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLogDocument>) {}

  /** Used by admin and moderation actions across the whole team */
  async log(
    actorId: string | Types.ObjectId,
    action: string,
    targetType: string,
    targetId?: string | Types.ObjectId,
    details?: Record<string, any>,
  ) {
    return this.auditModel.create({ actor: actorId, action, targetType, targetId, details });
  }
}
