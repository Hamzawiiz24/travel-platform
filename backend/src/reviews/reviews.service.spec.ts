import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { HotelBookingStatus } from '../hotel-bookings/schemas/hotel-booking.schema';
import { addDays, todayUtc } from '../hotels/utils/stay-dates.util';
import { ReviewsService } from './reviews.service';

function makeService(deps: Record<string, unknown>): any {
  return Object.assign(Object.create(ReviewsService.prototype), deps);
}

describe('ReviewsService (HTL-23, HTL-24)', () => {
  const user = { _id: new Types.ObjectId() } as any;
  const hotel = new Types.ObjectId();
  const booking = (status: HotelBookingStatus, checkOut: Date) => ({ _id: new Types.ObjectId(), hotel, status, checkOut });

  it('rejects a review before check-out (400) and saves nothing', async () => {
    const b = booking(HotelBookingStatus.CONFIRMED, addDays(todayUtc(), 3));
    const reviewModel = { create: jest.fn() };
    const svc = makeService({ bookingModel: { findOne: jest.fn().mockResolvedValue(b) }, reviewModel });
    await expect(svc.create(b._id.toString(), { rating: 5 }, user)).rejects.toBeInstanceOf(BadRequestException);
    expect(reviewModel.create).not.toHaveBeenCalled();
  });

  it('rejects a second review of the same stay (409)', async () => {
    const b = booking(HotelBookingStatus.COMPLETED, addDays(todayUtc(), -2));
    const reviewModel = { create: jest.fn().mockRejectedValue({ code: 11000 }) };
    const svc = makeService({ bookingModel: { findOne: jest.fn().mockResolvedValue(b) }, reviewModel });
    await expect(svc.create(b._id.toString(), { rating: 4 }, user)).rejects.toBeInstanceOf(ConflictException);
  });

  it('accepts a review after check-out and recalculates the hotel average', async () => {
    const b = booking(HotelBookingStatus.CONFIRMED, addDays(todayUtc(), -1));
    const reviewModel = {
      create: jest.fn().mockResolvedValue({}),
      aggregate: jest.fn().mockResolvedValue([{ average: 4.333, count: 3 }]),
    };
    const hotelModel = { updateOne: jest.fn().mockResolvedValue({}) };
    const svc = makeService({ bookingModel: { findOne: jest.fn().mockResolvedValue(b) }, reviewModel, hotelModel });
    await svc.create(b._id.toString(), { rating: 5 }, user);
    expect(hotelModel.updateOne).toHaveBeenCalledWith({ _id: hotel }, { $set: { averageRating: 4.3, reviewCount: 3 } });
  });

  it('only the author can edit a review (403)', async () => {
    const reviewModel = { findById: jest.fn().mockResolvedValue({ user: new Types.ObjectId() }) };
    const svc = makeService({ reviewModel });
    await expect(svc.update(new Types.ObjectId().toString(), { rating: 1 }, user)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
