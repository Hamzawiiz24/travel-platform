import { ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { AirlinesService } from './airlines.service';
import { Role } from '../common/enums/role.enum';

describe('AirlinesService.assertOwnsAirline (ACC-11)', () => {
  const svc = Object.create(AirlinesService.prototype) as AirlinesService;
  const airlineA = new Types.ObjectId();
  const airlineB = new Types.ObjectId();
  const moderatorOfA = {
    role: Role.AIRLINE_MODERATOR,
    assignedProvider: { type: 'airline', id: airlineA },
  } as any;

  it('allows the moderator of this airline', () => {
    expect(() => svc.assertOwnsAirline(moderatorOfA, airlineA)).not.toThrow();
  });

  it('blocks a moderator of ANOTHER airline (403)', () => {
    expect(() => svc.assertOwnsAirline(moderatorOfA, airlineB)).toThrow(ForbiddenException);
  });

  it('blocks a normal user without an assigned provider (403)', () => {
    const user = { role: Role.USER, assignedProvider: null } as any;
    expect(() => svc.assertOwnsAirline(user, airlineA)).toThrow(ForbiddenException);
  });
});
