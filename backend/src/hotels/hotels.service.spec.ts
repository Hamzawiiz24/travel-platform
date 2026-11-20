import { ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { Role } from '../common/enums/role.enum';
import { HotelsService } from './hotels.service';

describe('HotelsService.assertOwnsHotel (ACC-11)', () => {
  const svc = Object.create(HotelsService.prototype) as HotelsService;
  const hotelA = new Types.ObjectId();
  const hotelB = new Types.ObjectId();
  const moderatorOfA = { role: Role.HOTEL_MODERATOR, assignedProvider: { type: 'hotel', id: hotelA } } as any;

  it('allows the moderator of this hotel', () => {
    expect(() => svc.assertOwnsHotel(moderatorOfA, hotelA)).not.toThrow();
  });

  it('blocks a moderator of ANOTHER hotel (403)', () => {
    expect(() => svc.assertOwnsHotel(moderatorOfA, hotelB)).toThrow(ForbiddenException);
  });

  it('blocks an airline moderator even if the id matches (403)', () => {
    const airlineMod = { role: Role.AIRLINE_MODERATOR, assignedProvider: { type: 'airline', id: hotelA } } as any;
    expect(() => svc.assertOwnsHotel(airlineMod, hotelA)).toThrow(ForbiddenException);
  });

  it('blocks a normal user (403)', () => {
    const user = { role: Role.USER, assignedProvider: null } as any;
    expect(() => svc.assertOwnsHotel(user, hotelA)).toThrow(ForbiddenException);
  });
});
