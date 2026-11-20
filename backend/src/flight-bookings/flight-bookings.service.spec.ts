import { ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { FlightBookingsService, ageOn, pickRefundTier, typeForAge } from './flight-bookings.service';
import { PassengerType } from './schemas/flight-booking.schema';

// Build the service WITHOUT Nest/database, then plug in fake (mock) dependencies
function makeService(deps: Record<string, unknown>): any {
  const svc = Object.create(FlightBookingsService.prototype);
  return Object.assign(svc, deps);
}

describe('pickRefundTier (FLT-09, FLT-26)', () => {
  const tiers = [
    { daysBeforeDeparture: 7, refundPercent: 80 },
    { daysBeforeDeparture: 2, refundPercent: 50 },
    { daysBeforeDeparture: 0, refundPercent: 0 },
  ];

  it.each([
    [30, 80],
    [7, 80],
    [6, 50],
    [2, 50],
    [1, 0],
    [0, 0],
  ])('%i day(s) before departure -> %i%% refund', (days, percent) => {
    expect(pickRefundTier(tiers, days)?.refundPercent).toBe(percent);
  });

  it('returns null (0% refund) when no tier applies', () => {
    expect(pickRefundTier([{ daysBeforeDeparture: 3, refundPercent: 50 }], 1)).toBeNull();
  });
});

describe('passenger type by age (FLT-12)', () => {
  const departure = new Date('2026-12-20T00:00:00Z');

  it('is a child the day before turning 12', () => {
    const age = ageOn(new Date('2014-12-21T00:00:00Z'), departure);
    expect(age).toBe(11);
    expect(typeForAge(age)).toBe(PassengerType.CHILD);
  });

  it('is an adult on the 12th birthday', () => {
    expect(typeForAge(ageOn(new Date('2014-12-20T00:00:00Z'), departure))).toBe(PassengerType.ADULT);
  });

  it('is an infant under 2', () => {
    expect(typeForAge(ageOn(new Date('2025-06-01T00:00:00Z'), departure))).toBe(PassengerType.INFANT);
  });
});

describe('seat holds (FLT-22)', () => {
  it('fails with 409 when not enough seats, using ONE atomic check+decrement', async () => {
    const flightModel = { findOneAndUpdate: jest.fn().mockResolvedValue(null) };
    const svc = makeService({ flightModel });

    await expect(svc.reserveSeats(new Types.ObjectId(), new Types.ObjectId(), 3)).rejects.toBeInstanceOf(
      ConflictException,
    );

    const [filter, update] = flightModel.findOneAndUpdate.mock.calls[0];
    expect(filter.cabins.$elemMatch.availableSeats).toEqual({ $gte: 3 });
    expect(update).toEqual({ $inc: { 'cabins.$.availableSeats': -3 } });
  });

  it('an expired hold returns its seats exactly once', async () => {
    const booking = {
      _id: new Types.ObjectId(),
      seats: 2,
      outbound: { flight: new Types.ObjectId(), cabinId: new Types.ObjectId() },
      returnSegment: null,
    };
    // first call wins the atomic held -> expired update, the second finds nothing
    const bookingModel = {
      findOneAndUpdate: jest.fn().mockResolvedValueOnce(booking).mockResolvedValueOnce(null),
    };
    const flightModel = { updateOne: jest.fn().mockResolvedValue({}) };
    const paymentsService = { cancelPendingFor: jest.fn().mockResolvedValue(undefined) };
    const svc = makeService({ bookingModel, flightModel, paymentsService });

    expect(await svc.release(booking._id.toString())).toBe(true);
    expect(await svc.release(booking._id.toString())).toBe(false);

    expect(flightModel.updateOne).toHaveBeenCalledTimes(1);
    expect(flightModel.updateOne).toHaveBeenCalledWith(expect.anything(), {
      $inc: { 'cabins.$.availableSeats': 2 },
    });
  });
});
