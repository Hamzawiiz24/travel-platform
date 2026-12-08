import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { User, UserDocument } from '../users/schemas/user.schema';

type ProviderType = 'airline' | 'hotel';
const PROVIDER_COLLECTIONS: Record<ProviderType, string> = { airline: 'airlines', hotel: 'hotels' };

@Injectable()
export class AdminProvidersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  // ACC-15: a deactivated hotel/airline is hidden from search and cannot be booked,
  // but its existing Confirmed bookings stay valid. Affected parties are notified.
  async setActive(admin: UserDocument, type: string, id: string, active: boolean) {
    if (type !== 'airline' && type !== 'hotel') {
      throw new BadRequestException('type must be "airline" or "hotel"');
    }
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`Invalid id: ${id}`);
    }
    const providerType = type as ProviderType;
    const providerId = new Types.ObjectId(id);
    const collection = this.connection.collection(PROVIDER_COLLECTIONS[providerType]);

    const provider = await collection.findOne({ _id: providerId });
    if (!provider) {
      throw new NotFoundException(`No ${providerType} found with id ${id}`);
    }
    const currentlyActive = provider.isActive !== false;
    if (currentlyActive === active) {
      throw new BadRequestException(`This ${providerType} is already ${active ? 'active' : 'deactivated'}`);
    }

    await collection.updateOne({ _id: providerId }, { $set: { isActive: active } });

    // Who is affected: the provider's moderator + customers with confirmed bookings
    const moderators = await this.userModel
      .find({ 'assignedProvider.type': providerType, 'assignedProvider.id': providerId })
      .select('_id');
    const customers = await this.customersWithConfirmedBookings(providerType, providerId);
    const recipients = new Set<string>([...moderators.map((m) => m._id.toString()), ...customers]);

    const name = provider.name ?? `This ${providerType}`;
    const action = active ? 'PROVIDER_REACTIVATED' : 'PROVIDER_DEACTIVATED';
    const message = active
      ? `${name} has been reactivated by an administrator.`
      : `${name} has been deactivated by an administrator. Existing confirmed bookings remain valid.`;

    await Promise.all([...recipients].map((userId) => this.notifications.notify(userId, action, message)));
    await this.audit.log(admin._id, action, providerType, providerId);

    return { id, type: providerType, isActive: active, notifiedUsers: recipients.size };
  }

  private async customersWithConfirmedBookings(type: ProviderType, providerId: Types.ObjectId) {
    if (type === 'hotel') {
      const ids = await this.connection
        .collection('hotelbookings')
        .distinct('user', { hotel: providerId, status: 'confirmed' });
      return ids.map(String);
    }
    const flightIds = await this.connection.collection('flights').distinct('_id', { airline: providerId });
    if (flightIds.length === 0) return [];
    const ids = await this.connection.collection('flightbookings').distinct('user', {
      status: 'confirmed',
      $or: [{ 'outbound.flight': { $in: flightIds } }, { 'returnSegment.flight': { $in: flightIds } }],
    });
    return ids.map(String);
  }
}
