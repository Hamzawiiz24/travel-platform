import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Connection, Model, Types } from 'mongoose';
import { AuditService } from '../audit/audit.service';
import { AuditLog, AuditLogDocument } from '../audit/schemas/audit-log.schema';
import { BCRYPT_ROUNDS } from '../auth/auth.constants';
import { AccountStatus, Role } from '../common/enums/role.enum';
import { paginate } from '../common/utils/paginate';
import { NotificationsService } from '../notifications/notifications.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { AdminResetPasswordDto } from './dto/admin-reset-password.dto';
import { AuditLogsQueryDto } from './dto/audit-logs-query.dto';
import { CreateModeratorDto } from './dto/create-moderator.dto';
import { ListAccountsQueryDto } from './dto/list-accounts-query.dto';

// Collection names of the providers (created by Person 2 and Person 3's schemas)
const PROVIDER_COLLECTIONS = { airline: 'airlines', hotel: 'hotels' } as const;

// Escape special characters so user search text can't break the regex
function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLogDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  // ACC-13: create an airline or hotel moderator assigned to exactly ONE provider
  async createModerator(admin: UserDocument, dto: CreateModeratorDto) {
    const email = dto.email.toLowerCase().trim();
    if (await this.userModel.exists({ email })) {
      throw new ConflictException('An account with this email already exists');
    }

    const providerId = new Types.ObjectId(dto.providerId);
    const provider = await this.connection
      .collection(PROVIDER_COLLECTIONS[dto.providerType])
      .findOne({ _id: providerId });
    if (!provider) {
      throw new NotFoundException(`No ${dto.providerType} found with id ${dto.providerId}`);
    }

    const alreadyAssigned = await this.userModel.exists({
      'assignedProvider.type': dto.providerType,
      'assignedProvider.id': providerId,
      status: { $ne: AccountStatus.DEACTIVATED },
    });
    if (alreadyAssigned) {
      throw new ConflictException(`This ${dto.providerType} already has a moderator`);
    }

    const moderator = await this.userModel.create({
      email,
      name: dto.name.trim(),
      passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
      role: dto.providerType === 'airline' ? Role.AIRLINE_MODERATOR : Role.HOTEL_MODERATOR,
      assignedProvider: { type: dto.providerType, id: providerId },
      mustChangePassword: true, // ACC-13: must change the temporary password on first login
    });

    await this.audit.log(admin._id, 'MODERATOR_CREATED', 'user', moderator._id, {
      providerType: dto.providerType,
      providerId: dto.providerId,
    });
    return moderator;
  }

  // ACC-14: list all accounts with filters + pagination
  async listAccounts(query: ListAccountsQueryDto) {
    const filter: Record<string, any> = {};
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }
    return paginate(this.userModel, filter, query);
  }

  // ACC-15, ACC-16: suspend an account
  async suspend(admin: UserDocument, id: string) {
    const user = await this.findAccountOrFail(id);
    if (user._id.equals(admin._id)) {
      throw new BadRequestException('You cannot suspend your own account');
    }
    if (user.role === Role.ADMIN) {
      throw new ForbiddenException('Administrator accounts cannot be suspended');
    }
    if (user.status === AccountStatus.SUSPENDED) {
      throw new BadRequestException('Account is already suspended');
    }

    user.status = AccountStatus.SUSPENDED;
    await user.save();

    await this.notifications.notify(user._id, 'ACCOUNT_SUSPENDED', 'Your account has been suspended by an administrator');
    await this.audit.log(admin._id, 'ACCOUNT_SUSPENDED', 'user', user._id);
    return user;
  }

  // ACC-15, ACC-16: reactivate a suspended/deactivated account
  async reactivate(admin: UserDocument, id: string) {
    const user = await this.findAccountOrFail(id);
    if (user.status === AccountStatus.ACTIVE) {
      throw new BadRequestException('Account is already active');
    }

    user.status = AccountStatus.ACTIVE;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    await this.notifications.notify(user._id, 'ACCOUNT_REACTIVATED', 'Your account has been reactivated');
    await this.audit.log(admin._id, 'ACCOUNT_REACTIVATED', 'user', user._id);
    return user;
  }

  // ACC-07a: admin-assisted password reset
  async resetPassword(admin: UserDocument, id: string, dto: AdminResetPasswordDto) {
    const user = await this.findAccountOrFail(id);

    user.passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    user.mustChangePassword = true; // ACC-07a: must set a new password at next login
    user.refreshTokenHash = null; // log the user out everywhere
    user.refreshTokenExpiresAt = null;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    await this.notifications.notify(user._id, 'PASSWORD_RESET', 'An administrator reset your password');
    await this.audit.log(admin._id, 'PASSWORD_RESET', 'user', user._id);
    return { message: `Password reset for ${user.email}` };
  }

  // GEN-07: view audit logs with filters + pagination
  async auditLogs(query: AuditLogsQueryDto) {
    const filter: Record<string, any> = {};
    if (query.action) filter.action = query.action;
    if (query.actorId) filter.actor = new Types.ObjectId(query.actorId);
    if (query.from || query.to) {
      filter.createdAt = {};
      if (query.from) filter.createdAt.$gte = new Date(query.from);
      if (query.to) filter.createdAt.$lte = new Date(query.to);
    }
    return paginate(this.auditModel, filter, { ...query, populate: { path: 'actor', select: 'name email role' } });
  }

  private async findAccountOrFail(id: string) {
    const user = await this.userModel.findById(id);
    if (!user) throw new NotFoundException('Account not found');
    return user;
  }
}
