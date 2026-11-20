import { BadRequestException, ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { addDays, parseDay, todayUtc } from '../hotels/utils/stay-dates.util';
import { HotelBookingsService, pickHotelRefundTier } from './hotel-bookings.service';
import { HotelBookingStatus } from './schemas/hotel-booking.schema';

// Build the service WITHOUT Nest/database and plug in fake (mock) dependencies
function makeService(deps: Record<string, unknown>): any {
  return Object.assign(Object.create(HotelBookingsService.prototype), deps);
}
const fakeConnection = {
  startSession: async () => ({
    withTransaction: async (work: () => Promise<void>) => work(),
    endSession: async () => undefined,
  }),
};

describe('pickHotelRefundTier (HTL-10, HTL-21)', () => {
  const tiers = [
    { daysBeforeCheckIn: 7, refundPercent: 100 },
    { daysBeforeCheckIn: 2, refundPercent: 50 },
  ];
  it.each([
    [10, 100],
    [7, 100],
    [6, 50],
    [2, 50],
  ])('%i day(s) before check-in -> %i%% refund', (days, percent) => {
    expect(pickHotelRefundTier(tiers, days)?.refundPercent).toBe(percent);
  });
  it('no tier applies -> null (0% refund)', () => {
    expect(pickHotelRefundTier(tiers, 1)).toBeNull();
  });
});

describe('holding rooms (HTL-16, HTL-18)', () => {
  const room101 = new Types.ObjectId();
  const room102 = new Types.ObjectId();
  const hotel = new Types.ObjectId();

  it('reserves every night of every room inside ONE transaction', async () => {
    const bookingModel = { create: jest.fn().mockResolvedValue([{ _id: new Types.ObjectId() }]) };
    const roomNightModel = { insertMany: jest.fn().mockResolvedValue([]) };
    const svc = makeService({ bookingModel, roomNightModel, connection: fakeConnection });
    await svc.createHeldBooking({}, [room101, room102], hotel, parseDay('2026-12-24'), parseDay('2026-12-27'));
    const [nights, options] = roomNightModel.insertMany.mock.calls[0];
    expect(nights).toHaveLength(6); // 2 rooms x 3 nights
    expect(options.session).toBeDefined();
  });

  it('same room and night already taken -> 409 (the second booking gets nothing)', async () => {
    const bookingModel = { create: jest.fn().mockResolvedValue([{ _id: new Types.ObjectId() }]) };
    const roomNightModel = { insertMany: jest.fn().mockRejectedValue({ code: 11000 }) };
    const svc = makeService({ bookingModel, roomNightModel, connection: fakeConnection });
    await expect(
      svc.createHeldBooking({}, [room101], hotel, parseDay('2026-12-24'), parseDay('2026-12-26')),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('expiry / release (HTL-18)', () => {
  it('an expired hold frees its nights exactly once', async () => {
    const id = new Types.ObjectId();
    const bookingModel = { findOneAndUpdate: jest.fn().mockResolvedValueOnce({ _id: id }).mockResolvedValueOnce(null) };
    const roomNightModel = { deleteMany: jest.fn().mockResolvedValue({ deletedCount: 4 }) };
    const paymentsService = { cancelPendingFor: jest.fn().mockResolvedValue(undefined) };
    const svc = makeService({ bookingModel, roomNightModel, paymentsService });

    expect(await svc.release(id.toString())).toBe(true);
    expect(await svc.release(id.toString())).toBe(false);
    expect(roomNightModel.deleteMany).toHaveBeenCalledTimes(1);
    expect(roomNightModel.deleteMany).toHaveBeenCalledWith({ booking: id });
  });
});

describe('confirm (HTL-17)', () => {
  it('returns null when the booking is no longer held', async () => {
    const bookingModel = { findOneAndUpdate: jest.fn().mockResolvedValue(null) };
    const svc = makeService({ bookingModel });
    expect(await svc.confirm(new Types.ObjectId().toString(), new Types.ObjectId().toString())).toBeNull();
  });
});

describe('cancel (HTL-21)', () => {
  function confirmedBooking(checkIn: Date) {
    return {
      _id: new Types.ObjectId(),
      user: new Types.ObjectId(),
      hotel: new Types.ObjectId(),
      status: HotelBookingStatus.CONFIRMED,
      checkIn,
      totalPrice: 400,
      currency: 'usd',
      payment: new Types.ObjectId(),
      reference: 'HT-ABC234',
      policySnapshot: { cancellationTiers: [{ daysBeforeCheckIn: 7, refundPercent: 50 }] },
    };
  }

  it('frees the nights and refunds by the tier (10 days before -> 50% of 400 = 200)', async () => {
    const booking = confirmedBooking(addDays(todayUtc(), 10));
    const bookingModel = {
      findOne: jest.fn().mockResolvedValue(booking),
      findOneAndUpdate: jest.fn().mockResolvedValue(booking),
    };
    const roomNightModel = { deleteMany: jest.fn().mockResolvedValue({ deletedCount: 2 }) };
    const paymentsService = { refund: jest.fn().mockResolvedValue({ _id: 'r1', status: 'refunded' }) };
    const notificationsService = { notify: jest.fn().mockResolvedValue({}) };
    const userModel = { find: jest.fn().mockReturnValue({ select: jest.fn().mockResolvedValue([]) }) };
    const svc = makeService({ bookingModel, roomNightModel, paymentsService, notificationsService, userModel });

    const result = await svc.cancel(booking._id.toString(), { _id: booking.user });

    expect(result.refundAmount).toBe(200);
    expect(roomNightModel.deleteMany).toHaveBeenCalledWith({ booking: booking._id });
    expect(paymentsService.refund).toHaveBeenCalledWith(booking.payment.toString(), 200, expect.any(String), expect.anything());
  });

  it('cannot cancel on the check-in day or later', async () => {
    const booking = confirmedBooking(todayUtc());
    const bookingModel = { findOne: jest.fn().mockResolvedValue(booking) };
    const svc = makeService({ bookingModel });
    await expect(svc.cancel(booking._id.toString(), { _id: booking.user })).rejects.toBeInstanceOf(BadRequestException);
  });
});
