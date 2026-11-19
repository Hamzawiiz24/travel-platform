import { Injectable } from '@nestjs/common';
import { AccountStatus } from '../common/enums/role.enum';
import { UpdateMeDto } from './dto/update-me.dto';
import { UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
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
    user.status = AccountStatus.DEACTIVATED;
    await user.save();
    return { message: 'Your account has been deactivated' };
  }
}
