import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { randomInt } from 'crypto';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { HOLD_MINUTES, PLATFORM_CURRENCY } from '../flight-bookings/booking.constants';
import { Hotel, HotelDocument } from '../hotels/schemas/hotel.schema';
import { RoomNight, RoomNightDocument } from '../hotels/schemas/room-night.schema';
import { Room, RoomDocument } from '../hotels/schemas/room.schema';
import { coversStay } from '../hotels/utils/availability.util';
import { eachNight, nightsBetween, parseDay, todayUtc, validateStay } from '../hotels/utils/stay-dates.util';
import { NotificationsService } from '../notifications/notifications.service';
import type { BookingProvider } from '../payments/booking-provider.interface';
import { PaymentsService } from '../payments/payments.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { CreateHotelBookingDto } from './dto/create-hotel-booking.dto';
import { HotelBooking, HotelBookingDocument, HotelBookingStatus } from './schemas/hotel-booking.schema';

const money = (n: number) => Math.round(n * 100) / 100;

// HTL-10 / HTL-21 (same rule as FLT-09): the tier with the HIGHEST threshold that is
// <= the days remaining before check-in. No matching tier -> null = 0% refund.
export function pickHotelRefundTier(
  tiers: { daysBeforeCheckIn: number; refundPercent: number }[],
  daysRemaining: number,
) {
  const sorted = [...tiers].sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn);
  const tier = sorted.find((t) => t.daysBeforeCheckIn <= daysRemaining);
  return tier ? { daysBeforeCheckIn: tier.daysBeforeCheckIn, refundPercent: tier.refundPercent } : null;
}

@Injectable()
export class HotelBookingsService implements OnModuleInit, BookingProvider {
  private readonly logger = new Logger(HotelBookingsService.name);

  constructor(
    @InjectModel(HotelBooking.name) private readonly bookingModel: Model<HotelBookingDocument>,
    @InjectModel(Hotel.name) private readonly hotelModel: Model<HotelDocument>,
    @InjectModel(Room.name) private readonly roomModel: Model<RoomDocument>,
    @InjectModel(RoomNight.name) private readonly roomNightModel: Model<RoomNightDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly paymentsService: PaymentsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // Tell Payments: 'hotel' bookings are handled by this service (Part 0 contract, Person 2's registry)
  onModuleInit() {
    this.paymentsService.registerBookingProvider('hotel', this);
  }

  // ======================= helpers =======================

  private async inTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = await this.connection.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  // ACC-11: a reservation is visible only to its owner -> 404 for anyone else
  async getOwnedBooking(bookingId: string, userId: Types.ObjectId | string) {
    if (!Types.ObjectId.isValid(bookingId)) throw new NotFoundException('Booking not found');
    const booking = await this.bookingModel.findOne({ _id: bookingId, user: userId });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  private assertActiveHold(booking: HotelBookingDocument) {
    if (booking.status !== HotelBookingStatus.HELD) {
      throw new BadRequestException(`Booking is ${booking.status}, not pending payment`);
    }
    if (!booking.holdExpiresAt || booking.holdExpiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('The 10-minute hold has expired, please book again');
    }
  }

  private generateReference(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
    let ref = 'HT-';
    for (let i = 0; i < 6; i++) ref += chars[randomInt(chars.length)];
    return ref;
  }

  private view(b: HotelBookingDocument) {
    return {
      id: b._id,
      reference: b.reference ?? null,
      status: b.status,
      hotel: b.hotel,
      checkIn: b.checkIn.toISOString().slice(0, 10),
      checkOut: b.checkOut.toISOString().slice(0, 10),
      nights: b.nights,
      rooms: b.rooms,
      adults: b.adults,
      children: b.children,
      guests: b.guests,
      totalPrice: b.totalPrice,
      currency: b.currency,
      holdExpiresAt: b.holdExpiresAt,
      policyAcceptedAt: b.policyAcceptedAt,
      cancelledAt: b.cancelledAt,
      refundAmount: b.refundAmount,
    };
  }

  // ======================= POST /api/hotel-bookings (HTL-16, HTL-18) =======================
  async create(dto: CreateHotelBookingDto, user: UserDocument) {
    const checkIn = parseDay(dto.checkIn);
    const checkOut = parseDay(dto.checkOut);
    const nights = validateStay(checkIn, checkOut); // check-out after check-in, check-in not in the past

    // HTL-16: at least one adult per reservation
    const adults = dto.rooms.reduce((sum, r) => sum + r.adults, 0);
    const children = dto.rooms.reduce((sum, r) => sum + (r.childrenAges?.length ?? 0), 0);
    if (adults < 1) throw new BadRequestException('A reservation needs at least one adult');

    const hotel = Types.ObjectId.isValid(dto.hotelId) ? await this.hotelModel.findById(dto.hotelId) : null;
    if (!hotel) throw new NotFoundException('Hotel not found');
    if (!hotel.isActive) throw new BadRequestException('This hotel is not available for booking');

    // All rooms must belong to THIS hotel (same hotel, same dates, one reservation)
    const rooms = await this.roomModel.find({ _id: { $in: dto.rooms.map((r) => r.roomId) }, hotel: hotel._id });
    const roomById = new Map(rooms.map((r) => [r._id.toString(), r]));

    const bookedRooms = dto.rooms.map((wanted) => {
      const room = roomById.get(wanted.roomId);
      if (!room) throw new BadRequestException(`Room ${wanted.roomId} does not belong to this hotel`);
      if (!room.isActive) throw new BadRequestException(`Room ${room.name} is not available`);
      if (!coversStay(room.availability, checkIn, checkOut)) {
        throw new ConflictException(`Room ${room.name} cannot be booked for these dates`);
      }
      const childrenAges = wanted.childrenAges ?? [];
      const guests = wanted.adults + childrenAges.length;
      if (guests < 1) throw new BadRequestException(`Room ${room.name} needs at least one guest`);
      // HTL-16: no room's guests may exceed its maximum occupancy
      if (guests > room.maxOccupancy) {
        throw new BadRequestException(`Room ${room.name} fits at most ${room.maxOccupancy} guests`);
      }
      return {
        room: room._id,
        name: room.name,
        type: room.type,
        adults: wanted.adults,
        childrenAges,
        pricePerNight: room.pricePerNight, // copied now: later price changes do not affect it
        subtotal: money(room.pricePerNight * nights),
      };
    });

    // HTL-18: only UNEXPIRED holds may block rooms -> release holds that just expired first
    await this.expireHolds();

    const booking = await this.createHeldBooking(
      {
        user: user._id,
        hotel: hotel._id,
        rooms: bookedRooms,
        checkIn,
        checkOut,
        nights,
        adults,
        children,
        guests: adults + children,
        // HTL-16: total = sum over rooms of nights x price, computed ONLY on the server
        totalPrice: money(bookedRooms.reduce((sum, r) => sum + r.subtotal, 0)),
        currency: PLATFORM_CURRENCY,
        status: HotelBookingStatus.HELD,
        holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60 * 1000),
        // PAY-02 / HTL-21: copy of the policies at booking time
        policySnapshot: {
          cancellationTiers: hotel.policies.cancellation.tiers.map((t) => ({
            daysBeforeCheckIn: t.daysBeforeCheckIn,
            refundPercent: t.refundPercent,
          })),
          checkInTime: hotel.checkInTime,
          checkOutTime: hotel.checkOutTime,
          otherRules: hotel.policies.otherRules,
        },
      },
      bookedRooms.map((r) => r.room),
      hotel._id,
      checkIn,
      checkOut,
    );
    return this.view(booking);
  }

  // THE concurrency-safe step (HTL-18). Inside ONE transaction:
  //  1. create the booking (status "held")
  //  2. insert one RoomNight per room per night
  // The unique index { room, date } rejects a night that is already booked, held or blocked
  // (error 11000). The transaction then rolls back BOTH steps, so either all rooms are
  // reserved or none, and the half-made booking disappears too.
  async createHeldBooking(
    data: Partial<HotelBooking>,
    roomIds: Types.ObjectId[],
    hotelId: Types.ObjectId,
    checkIn: Date,
    checkOut: Date,
  ): Promise<HotelBookingDocument> {
    try {
      return await this.inTransaction(async (session) => {
        const [booking] = await this.bookingModel.create([data], { session });
        const nights = roomIds.flatMap((room) =>
          eachNight(checkIn, checkOut).map((date) => ({ room, hotel: hotelId, date, booking: booking._id, blocked: false })),
        );
        await this.roomNightModel.insertMany(nights, { session, ordered: true });
        return booking;
      });
    } catch (err: any) {
      if (err?.code === 11000) {
        throw new ConflictException('One or more rooms are no longer available for these dates');
      }
      throw err;
    }
  }

  // ======================= GET /api/hotel-bookings (HTL-20) =======================
  async findMine(user: UserDocument) {
    const bookings = await this.bookingModel
      .find({ user: user._id })
      .sort({ createdAt: -1 })
      .populate('hotel', 'name cityId address');
    const today = todayUtc();
    const S = HotelBookingStatus;
    return {
      upcoming: bookings.filter((b) => b.status === S.CONFIRMED && b.checkIn >= today).map((b) => this.view(b)),
      past: bookings
        .filter((b) => b.status === S.COMPLETED || (b.status === S.CONFIRMED && b.checkIn < today))
        .map((b) => this.view(b)),
      cancelled: bookings.filter((b) => b.status === S.CANCELLED).map((b) => this.view(b)),
      pendingPayment: bookings.filter((b) => b.status === S.HELD).map((b) => this.view(b)),
    };
  }

  // ======================= GET /api/hotel-bookings/:id (HTL-20) =======================
  async findOne(bookingId: string, user: UserDocument) {
    const booking = await this.getOwnedBooking(bookingId, user._id);
    await booking.populate('hotel', 'name cityId address checkInTime checkOutTime');
    return this.view(booking);
  }

  // GET /api/hotel-bookings/:id (HTL-20, PAY-03, HTL-23): details + payment status, refunds,
  // my review, and flags the frontend uses to show the Cancel / Write review buttons.
  async findOneDetails(bookingId: string, user: UserDocument) {
    const booking = await this.getOwnedBooking(bookingId, user._id);
    await booking.populate('hotel', 'name cityId countryCode address checkInTime checkOutTime images');
    const db = this.connection;
    const [payment, refunds, review] = await Promise.all([
      booking.payment
        ? db.collection('payments').findOne(
            { _id: booking.payment },
            { projection: { amount: 1, currency: 1, status: 1, createdAt: 1 } },
          )
        : null,
      db
        .collection('refunds')
        .find({ bookingType: 'hotel', bookingId: booking._id })
        .project({ amount: 1, currency: 1, status: 1, reason: 1, createdAt: 1 })
        .toArray(),
      db
        .collection('reviews')
        .findOne({ booking: booking._id }, { projection: { rating: 1, comment: 1, createdAt: 1, updatedAt: 1 } }),
    ]);
    const S = HotelBookingStatus;
    const today = todayUtc();
    const stayFinished = booking.status === S.COMPLETED || (booking.status === S.CONFIRMED && booking.checkOut <= today);
    return {
      ...this.view(booking),
      policySnapshot: booking.policySnapshot,
      payment,
      refunds,
      review,
      canCancel: booking.status === S.CONFIRMED && booking.checkIn > today,
      canReview: stayFinished && !review,
    };
  }
  // ======================= cancellation + refund (HTL-21, PAY-03) =======================

  private computeRefund(booking: HotelBookingDocument) {
    if (booking.status !== HotelBookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed reservations can be cancelled');
    }
    const today = todayUtc();
    if (booking.checkIn <= today) {
      throw new BadRequestException('Cancellation is only possible before the check-in date (HTL-21)');
    }
    const daysBeforeCheckIn = nightsBetween(today, booking.checkIn);
    const tier = pickHotelRefundTier(booking.policySnapshot.cancellationTiers, daysBeforeCheckIn);
    const refundPercent = tier?.refundPercent ?? 0;
    // Refund on the FULL total; never negative
    const refundAmount = Math.max(0, money((booking.totalPrice * refundPercent) / 100));
    return { daysBeforeCheckIn, tier, refundPercent, refundAmount };
  }

  // GET /api/hotel-bookings/:id/refund-preview - shown BEFORE confirming the cancellation
  async refundPreview(bookingId: string, user: UserDocument) {
    const booking = await this.getOwnedBooking(bookingId, user._id);
    const r = this.computeRefund(booking);
    return {
      bookingId: booking._id,
      totalPaid: booking.totalPrice,
      daysBeforeCheckIn: r.daysBeforeCheckIn,
      tierApplied: r.tier,
      refundPercent: r.refundPercent,
      refundAmount: r.refundAmount,
      currency: booking.currency,
    };
  }

  // POST /api/hotel-bookings/:id/cancel - the whole reservation (no partial cancellation)
  async cancel(bookingId: string, user: UserDocument) {
    const booking = await this.getOwnedBooking(bookingId, user._id);
    const r = this.computeRefund(booking);

    // Atomic confirmed -> cancelled: a double click cannot cancel (and refund) twice
    const cancelled = await this.bookingModel.findOneAndUpdate(
      { _id: booking._id, status: HotelBookingStatus.CONFIRMED },
      { $set: { status: HotelBookingStatus.CANCELLED, cancelledAt: new Date(), refundAmount: r.refundAmount } },
      { new: true },
    );
    if (!cancelled) throw new ConflictException('This reservation was already cancelled');

    // All rooms become free again for those dates
    await this.roomNightModel.deleteMany({ booking: cancelled._id });

    // PAY-03: refund through Stripe only when the amount is positive
    let refund: any = null;
    if (r.refundAmount > 0 && cancelled.payment) {
      refund = await this.paymentsService.refund(
        cancelled.payment.toString(),
        r.refundAmount,
        'Cancelled by guest (HTL-21)',
        { daysBeforeCheckIn: r.daysBeforeCheckIn, refundPercent: r.refundPercent },
      );
    }

    await this.notificationsService.notify(
      cancelled.user,
      'booking_cancelled',
      `Your hotel reservation ${cancelled.reference} was cancelled. Refund: ${r.refundAmount} ${cancelled.currency.toUpperCase()}`,
      `/hotel-bookings/${cancelled._id}`,
    );
    // Tell the hotel's moderator too
    const moderators = await this.userModel
      .find({ 'assignedProvider.type': 'hotel', 'assignedProvider.id': cancelled.hotel })
      .select('_id');
    for (const m of moderators) {
      await this.notificationsService.notify(
        m._id,
        'reservation_cancelled',
        `Reservation ${cancelled.reference} was cancelled by the guest`,
        `/hotels/${cancelled.hotel}/reservations`,
      );
    }

    return {
      bookingId: cancelled._id,
      reference: cancelled.reference,
      status: cancelled.status,
      policyApplied: r.tier,
      refundPercent: r.refundPercent,
      refundAmount: r.refundAmount,
      refund: refund ? { id: refund._id, status: refund.status } : null,
    };
  }

  // ======================= scheduled jobs =======================

  // HTL-18: holds older than 10 minutes become expired and their rooms are released
  @Cron(CronExpression.EVERY_MINUTE)
  async expireHolds() {
    const expired = await this.bookingModel
      .find({ status: HotelBookingStatus.HELD, holdExpiresAt: { $lt: new Date() } })
      .select('_id');
    for (const b of expired) {
      try {
        await this.release(b._id.toString());
      } catch (err: any) {
        this.logger.warn(`Could not expire hotel booking ${b._id}: ${err?.message}`);
      }
    }
    if (expired.length > 0) this.logger.log(`Expired ${expired.length} hotel hold(s)`);
  }

  // GEN-11 / HTL-23: a confirmed stay becomes completed once its check-out date has arrived
  @Cron(CronExpression.EVERY_10_MINUTES)
  async completeFinishedStays() {
    await this.bookingModel.updateMany(
      { status: HotelBookingStatus.CONFIRMED, checkOut: { $lte: todayUtc() } },
      { $set: { status: HotelBookingStatus.COMPLETED } },
    );
  }

  // ======================= Part 0 contract (called by Person 2's PaymentsService) =======================

  // PAY-02: the hotel policies shown before payment
  async getPolicies(bookingId: string, userId: Types.ObjectId | string) {
    const booking = await this.getOwnedBooking(bookingId, userId);
    return {
      bookingType: 'hotel',
      bookingId: booking._id,
      cancellationTiers: booking.policySnapshot.cancellationTiers,
      // Same shape as flights, so P2's shared PolicyAcceptance shows the hotel tiers (PAY-02)
      cancellationPolicy: { tiers: booking.policySnapshot.cancellationTiers },
      checkInTime: booking.policySnapshot.checkInTime,
      checkOutTime: booking.policySnapshot.checkOutTime,
      otherRules: booking.policySnapshot.otherRules,
      policyAcceptedAt: booking.policyAcceptedAt,
    };
  }

  // PAY-02: store the acceptance with a timestamp
  async acceptPolicies(bookingId: string, userId: Types.ObjectId | string) {
    const booking = await this.getOwnedBooking(bookingId, userId);
    this.assertActiveHold(booking);
    booking.policyAcceptedAt = new Date();
    await booking.save();
    return { bookingId: booking._id, policyAcceptedAt: booking.policyAcceptedAt };
  }

  // Amount to charge, computed on the server. Throws if policies not accepted or the hold expired.
  async getPayableAmount(bookingId: string, userId: Types.ObjectId | string) {
    const booking = await this.getOwnedBooking(bookingId, userId);
    this.assertActiveHold(booking);
    if (!booking.policyAcceptedAt) {
      throw new BadRequestException('You must accept the hotel policies before paying (PAY-02)');
    }
    return { amount: booking.totalPrice, currency: PLATFORM_CURRENCY };
  }

  // HTL-17: called ONLY after Stripe verified the payment. Atomic held -> confirmed.
  // Returns null if the booking is no longer held (Payments then refunds the money).
  async confirm(bookingId: string, paymentId: string) {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const booking = await this.bookingModel.findOneAndUpdate(
          { _id: bookingId, status: HotelBookingStatus.HELD },
          {
            $set: {
              status: HotelBookingStatus.CONFIRMED,
              payment: new Types.ObjectId(paymentId),
              reference: this.generateReference(),
              holdExpiresAt: null,
            },
          },
          { new: true },
        );
        if (!booking) return null;
        await this.notificationsService.notify(
          booking.user,
          'booking_confirmed',
          `Your hotel reservation ${booking.reference} is confirmed (${booking.checkIn.toISOString().slice(0, 10)} to ${booking.checkOut.toISOString().slice(0, 10)})`,
          `/hotel-bookings/${booking._id}`,
        );
        return booking;
      } catch (err: any) {
        if (err?.code === 11000) continue; // reference collision -> try a new one
        throw err;
      }
    }
    throw new ConflictException('Could not generate a unique booking reference');
  }

  // Payment failed for good / hold expired -> expired + rooms released.
  // Atomic held -> expired: only ONE caller wins, so the nights are freed exactly once.
  async release(bookingId: string) {
    const booking = await this.bookingModel.findOneAndUpdate(
      { _id: bookingId, status: HotelBookingStatus.HELD },
      { $set: { status: HotelBookingStatus.EXPIRED, holdExpiresAt: null } },
      { new: true },
    );
    if (!booking) return false;
    // PAY-01: when the hold expires, its open PaymentIntent is cancelled
    await this.paymentsService.cancelPendingFor('hotel', bookingId);
    await this.roomNightModel.deleteMany({ booking: booking._id });
    return true;
  }
}
