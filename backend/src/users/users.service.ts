import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { AccountStatus } from '../common/enums/role.enum';
import { UpdateMeDto } from './dto/update-me.dto';
import { UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  // ACC-12: does the user have a Confirmed booking that has not happened yet?
  private async hasUpcomingConfirmedBookings(user: UserDocument) {
    const now = new Date();
    const upcomingHotel = await this.connection
      .collection('hotelbookings')
      .findOne({ user: user._id, status: 'confirmed', checkIn: { $gt: now } });
    if (upcomingHotel) return true;

    const flightBookings = await this.connection
      .collection('flightbookings')
      .find({ user: user._id, status: 'confirmed' })
      .project({ 'outbound.flight': 1 })
      .toArray();
    if (flightBookings.length === 0) return false;

    const upcomingFlight = await this.connection.collection('flights').findOne({
      _id: { $in: flightBookings.map((booking) => booking.outbound?.flight) },
      departureTime: { $gt: now },
    });
    return !!upcomingFlight;
  }
  // ACC-09: user can change only name and preferences
  async updateMe(user: UserDocument, dto: UpdateMeDto) {
    if (dto.name !== undefined) user.name = dto.name.trim();
    if (dto.phone !== undefined) user.phone = dto.phone; // ACC-09
    if (dto.currency !== undefined) user.set('preferences.currency', dto.currency.toUpperCase());
    if (dto.language !== undefined) user.set('preferences.language', dto.language);
    await user.save();
    return user;
  }

  // ACC-12: "delete my account" = deactivate (keeps bookings history valid)
  async deactivateMe(user: UserDocument) {
    if (await this.hasUpcomingConfirmedBookings(user)) {
      throw new BadRequestException('You cannot deactivate your account while you have upcoming confirmed bookings');
    }
    user.refreshTokenHash = null; // end the session on the server too
    user.refreshTokenExpiresAt = null;
    user.status = AccountStatus.DEACTIVATED;
    await user.save();
    return { message: 'Your account has been deactivated' };
  }
}
