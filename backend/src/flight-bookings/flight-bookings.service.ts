import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model, Types } from 'mongoose';
import { randomInt } from 'crypto';
import {
  BookingStatus,
  FlightBooking,
  FlightBookingDocument,
  PassengerType,
  Segment,
} from './schemas/flight-booking.schema';
import { Flight, FlightDocument, FlightStatus } from '../flights/schemas/flight.schema';
import { Airline, AirlineDocument } from '../airlines/schemas/airline.schema';
import { FlightsService } from '../flights/flights.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { AirlinesService } from '../airlines/airlines.service';
import type { OnModuleInit } from '@nestjs/common';
import type { UserDocument } from '../users/schemas/user.schema';
import { HoldFlightDto } from './dto/hold-flight.dto';
import { AddPassengersDto } from './dto/add-passengers.dto';
import { HOLD_MINUTES, PLATFORM_CURRENCY } from './booking.constants';

// Full years between date of birth and a date (e.g. the departure date)
export function ageOn(dateOfBirth: Date, at: Date): number {
  let age = at.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    at.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (at.getUTCMonth() === dateOfBirth.getUTCMonth() && at.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}

// FLT-12 (b): adult 12+, child 2-11, infant under 2
export function typeForAge(age: number): PassengerType {
  if (age >= 12) return PassengerType.ADULT;
  if (age >= 2) return PassengerType.CHILD;
  return PassengerType.INFANT;
}

// FLT-09 / FLT-26: the tier with the HIGHEST threshold that is <= days remaining.
// No matching tier -> 0% refund.
export function pickRefundTier(
  tiers: { daysBeforeDeparture: number; refundPercent: number }[],
  daysRemaining: number,
) {
  const sorted = [...tiers].sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture);
  return sorted.find((t) => t.daysBeforeDeparture <= daysRemaining) ?? null;
}

@Injectable()
export class FlightBookingsService implements OnModuleInit {
  private readonly logger = new Logger(FlightBookingsService.name);

  constructor(
    @InjectModel(FlightBooking.name) private readonly bookingModel: Model<FlightBookingDocument>,
    @InjectModel(Flight.name) private readonly flightModel: Model<FlightDocument>,
    @InjectModel(Airline.name) private readonly airlineModel: Model<AirlineDocument>,
    private readonly flightsService: FlightsService,
    private readonly notificationsService: NotificationsService,
    private readonly paymentsService: PaymentsService,
    private readonly airlinesService: AirlinesService,
  ) {}

  // Tell Payments: 'flight' bookings are handled by this service (Part 0 contract)
  onModuleInit() {
    this.paymentsService.registerBookingProvider('flight', this);
  }

  // ======================= seat inventory (FLT-22) =======================

  // THE anti-overbooking step: check + decrement in ONE atomic database operation.
  // MongoDB applies it to the document as a whole, so two requests can never both
  // take the last seat: the second one no longer matches "availableSeats >= seats".
  private async reserveSeats(flightId: Types.ObjectId, cabinId: Types.ObjectId, seats: number) {
    const updated = await this.flightModel.findOneAndUpdate(
      {
        _id: flightId,
        status: FlightStatus.SCHEDULED,
        departureTime: { $gt: new Date() },
        cabins: { $elemMatch: { _id: cabinId, availableSeats: { $gte: seats } } },
      },
      { $inc: { 'cabins.$.availableSeats': -seats } },
      { new: true },
    );
    if (!updated) throw new ConflictException('Not enough seats available');
  }

  // Gives seats back (expired hold, cancellation)
  private async releaseSeats(flightId: Types.ObjectId, cabinId: Types.ObjectId, seats: number) {
    await this.flightModel.updateOne(
      { _id: flightId, 'cabins._id': cabinId },
      { $inc: { 'cabins.$.availableSeats': seats } },
    );
  }

  private segmentsOf(booking: FlightBookingDocument): Segment[] {
    return [booking.outbound, booking.returnSegment].filter((s): s is Segment => !!s);
  }

  private async releaseAllSeats(booking: FlightBookingDocument) {
    for (const s of this.segmentsOf(booking)) {
      await this.releaseSeats(s.flight, s.cabinId, booking.seats);
    }
  }

  // ======================= helpers =======================

  // A flight + cabin that can still be booked: Scheduled, in the future, active airline
  private async loadBookableFlight(flightId: string, cabinId: string) {
    const flight = await this.flightModel.findById(flightId);
    if (!flight) throw new NotFoundException('Flight not found');
    if (flight.status !== FlightStatus.SCHEDULED || flight.departureTime.getTime() <= Date.now()) {
      throw new BadRequestException(`Flight ${flight.flightNumber} cannot be booked`);
    }
    const airline = await this.airlineModel.findById(flight.airline);
    if (!airline || !airline.isActive) {
      throw new BadRequestException('This airline is not available for booking');
    }
    const cabin = flight.cabins.id(cabinId);
    if (!cabin) throw new NotFoundException('Cabin not found on this flight');
    return { flight, cabin, airline };
  }

  // ACC-11: a booking is visible only to its owner -> 404 for anyone else
  async getOwnedBooking(bookingId: string, userId: Types.ObjectId | string) {
    if (!Types.ObjectId.isValid(bookingId)) throw new NotFoundException('Booking not found');
    const booking = await this.bookingModel.findOne({ _id: bookingId, user: userId });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  private assertActiveHold(booking: FlightBookingDocument) {
    if (booking.status !== BookingStatus.HELD) {
      throw new BadRequestException(`Booking is ${booking.status}, not pending payment`);
    }
    if (!booking.holdExpiresAt || booking.holdExpiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('The 10-minute hold has expired, please search again');
    }
  }

  private generateReference(): string {
    // No 0/O/1/I to avoid confusion when read aloud
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let ref = 'FL-';
    for (let i = 0; i < 6; i++) ref += chars[randomInt(chars.length)];
    return ref;
  }

  // Short flight info for summaries and tickets (local + UTC times, GEN-06)
  private async segmentView(segment: Segment) {
    const f = await this.flightsService.findDetails(segment.flight.toString());
    return {
      flightId: f.id,
      flightNumber: f.flightNumber,
      airline: f.airline,
      departure: f.departure,
      arrival: f.arrival,
      durationMinutes: f.durationMinutes,
      cabinClass: segment.cabinClass,
      pricePerSeat: segment.pricePerSeat,
      freeBaggage: { bags: segment.freeBags, maxKgPerBag: segment.maxBagWeightKg },
    };
  }

  // FLT-21: booking summary (flights, passengers, baggage, total)
  async toSummary(booking: FlightBookingDocument) {
    const segments = await Promise.all(this.segmentsOf(booking).map((s) => this.segmentView(s)));
    return {
      id: booking._id,
      reference: booking.reference ?? null,
      status: booking.status,
      holdExpiresAt: booking.holdExpiresAt,
      segments,
      adults: booking.adults,
      children: booking.children,
      infants: booking.infants,
      passengers: booking.passengers,
      baggageFee: booking.baggageFee,
      totalPrice: booking.totalPrice,
      currency: PLATFORM_CURRENCY,
      policyAcceptedAt: booking.policyAcceptedAt,
      refundAmount: booking.refundAmount,
    };
  }

  // ======================= POST /api/flight-bookings/hold (FLT-22) =======================
  async hold(dto: HoldFlightDto, user: UserDocument) {
    const adults = dto.adults;
    const children = dto.children ?? 0;
    const infants = dto.infants ?? 0;
    if (infants > adults) {
      throw new BadRequestException('There cannot be more infants than adults');
    }
    const seats = adults + children; // infants take no seat

    const out = await this.loadBookableFlight(dto.outboundFlightId, dto.outboundCabinId);
    let ret: Awaited<ReturnType<typeof this.loadBookableFlight>> | null = null;
    if (dto.returnFlightId) {
      if (!dto.returnCabinId) throw new BadRequestException('returnCabinId is required');
      ret = await this.loadBookableFlight(dto.returnFlightId, dto.returnCabinId);
      const opposite =
        ret.flight.departureAirport.equals(out.flight.arrivalAirport) &&
        ret.flight.arrivalAirport.equals(out.flight.departureAirport);
      if (!opposite) throw new BadRequestException('The return flight must fly the opposite route');
      if (ret.flight.departureTime.getTime() <= out.flight.arrivalTime.getTime()) {
        throw new BadRequestException('The return flight must leave after the outbound flight lands');
      }
    }

    // Reserve each leg atomically; if the return leg fails, give the outbound seats back
    await this.reserveSeats(out.flight._id, out.cabin._id, seats);
    if (ret) {
      try {
        await this.reserveSeats(ret.flight._id, ret.cabin._id, seats);
      } catch (err) {
        await this.releaseSeats(out.flight._id, out.cabin._id, seats);
        throw err;
      }
    }

    const toSegment = (x: NonNullable<typeof ret>) => ({
      flight: x.flight._id,
      cabinId: x.cabin._id,
      cabinClass: x.cabin.class,
      pricePerSeat: x.cabin.price, // price copied now (FLT-05)
      freeBags: x.cabin.freeBags,
      maxBagWeightKg: x.cabin.maxBagWeightKg,
    });

    try {
      const booking = await this.bookingModel.create({
        user: user._id,
        outbound: toSegment(out),
        returnSegment: ret ? toSegment(ret) : null,
        adults,
        children,
        infants,
        seats,
        // Round trips use the OUTBOUND airline's policies (FLT-12 a)
        baggagePolicy: out.airline.baggagePolicy,
        cancellationPolicy: out.airline.cancellationPolicy,
        status: BookingStatus.HELD,
        holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60 * 1000),
      });
      return this.toSummary(booking);
    } catch (err) {
      // Never keep seats for a booking that was not created
      await this.releaseSeats(out.flight._id, out.cabin._id, seats);
      if (ret) await this.releaseSeats(ret.flight._id, ret.cabin._id, seats);
      throw err;
    }
  }

  // ======================= POST /api/flight-bookings (FLT-19, FLT-21) =======================
  async addPassengers(dto: AddPassengersDto, user: UserDocument) {
    const booking = await this.getOwnedBooking(dto.bookingId, user._id);
    this.assertActiveHold(booking);

    // The passenger list must match what was held
    const count = (t: PassengerType) => dto.passengers.filter((p) => p.type === t).length;
    if (
      count(PassengerType.ADULT) !== booking.adults ||
      count(PassengerType.CHILD) !== booking.children ||
      count(PassengerType.INFANT) !== booking.infants
    ) {
      throw new BadRequestException(
        `Expected ${booking.adults} adult(s), ${booking.children} child(ren), ${booking.infants} infant(s)`,
      );
    }

    // FLT-12 (b): the type must match the age on the departure date
    const outboundFlight = await this.flightModel.findById(booking.outbound.flight);
    if (!outboundFlight) throw new NotFoundException('Flight not found');
    const maxExtra = booking.baggagePolicy.maxExtraBagsPerPassenger;

    const passengers = dto.passengers.map((p) => {
      const dob = new Date(`${p.dateOfBirth}T00:00:00Z`);
      if (Number.isNaN(dob.getTime()) || dob.getTime() > Date.now()) {
        throw new BadRequestException(`Invalid date of birth for ${p.firstName} ${p.lastName}`);
      }
      const expected = typeForAge(ageOn(dob, outboundFlight.departureTime));
      if (expected !== p.type) {
        throw new BadRequestException(
          `${p.firstName} ${p.lastName} is a(n) ${expected} by age, not ${p.type}`,
        );
      }
      const extraBags = p.extraBags ?? 0;
      if (extraBags > maxExtra) {
        throw new BadRequestException(`Max ${maxExtra} extra bag(s) per passenger`);
      }
      return { ...p, dateOfBirth: dob, extraBags };
    });

    // Total computed ONLY on the server: fares per segment + extra bags per segment
    const segments = this.segmentsOf(booking);
    const fare = segments.reduce(
      (sum, s) =>
        sum +
        this.flightsService.passengerTotal(s.pricePerSeat, booking.adults, booking.children, booking.infants),
      0,
    );
    const totalExtraBags = passengers.reduce((sum, p) => sum + p.extraBags, 0);
    const baggageFee = totalExtraBags * booking.baggagePolicy.extraBagPrice * segments.length;

    booking.passengers = passengers;
    booking.baggageFee = Math.round(baggageFee * 100) / 100;
    booking.totalPrice = Math.round((fare + baggageFee) * 100) / 100;
    await booking.save();
    return this.toSummary(booking);
  }

  // ======================= GET /api/flight-bookings (FLT-25) =======================
  async findMine(user: UserDocument) {
    const bookings = await this.bookingModel
      .find({ user: user._id })
      .sort({ createdAt: -1 })
      .populate({
        path: 'outbound.flight',
        populate: [{ path: 'departureAirport' }, { path: 'arrivalAirport' }],
      })
      .lean();

    const now = Date.now();
    const row = (b: any) => ({
      id: b._id,
      reference: b.reference ?? null,
      status: b.status,
      flightNumber: b.outbound.flight?.flightNumber,
      from: b.outbound.flight?.departureAirport?.iataCode,
      to: b.outbound.flight?.arrivalAirport?.iataCode,
      departureUtc: b.outbound.flight?.departureTime,
      roundTrip: !!b.returnSegment,
      cabinClass: b.outbound.cabinClass,
      passengers: b.passengers.length,
      totalPrice: b.totalPrice,
    });
    const departsLater = (b: any) => new Date(b.outbound.flight?.departureTime).getTime() > now;

    return {
      upcoming: bookings.filter((b) => b.status === BookingStatus.CONFIRMED && departsLater(b)).map(row),
      past: bookings.filter((b) => b.status === BookingStatus.CONFIRMED && !departsLater(b)).map(row),
      cancelled: bookings.filter((b) => b.status === BookingStatus.CANCELLED).map(row),
      pendingPayment: bookings.filter((b) => b.status === BookingStatus.HELD).map(row),
    };
  }

  // ======================= GET /api/flight-bookings/:id (FLT-25) =======================
  async findOne(bookingId: string, user: UserDocument) {
    const booking = await this.getOwnedBooking(bookingId, user._id);
    return this.toSummary(booking);
  }

  // ======================= GET /api/flight-bookings/:id/e-ticket (FLT-23) =======================
  // Returned as JSON (a PDF needs a PDF package - not installed, see README)
  async eTicket(bookingId: string, user: UserDocument) {
    const booking = await this.getOwnedBooking(bookingId, user._id);
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException('An e-ticket is only available for confirmed bookings');
    }
    const summary = await this.toSummary(booking);
    return {
      eTicket: true,
      reference: booking.reference,
      issuedAt: new Date(),
      passengers: booking.passengers.map((p) => ({
        name: `${p.firstName} ${p.lastName}`,
        type: p.type,
        documentNumber: p.documentNumber,
        extraBags: p.extraBags,
      })),
      segments: summary.segments,
      totalPaid: booking.totalPrice,
      currency: PLATFORM_CURRENCY,
    };
  }

  // ======================= cancellation + refund (FLT-26, PAY-03) =======================

  // Computes what the user would get back right now (shown BEFORE cancelling)
  private async computeRefund(booking: FlightBookingDocument) {
    const flight = await this.flightModel.findById(booking.outbound.flight);
    if (!flight) throw new NotFoundException('Flight not found');
    const msLeft = flight.departureTime.getTime() - Date.now();
    if (msLeft <= 0) {
      throw new BadRequestException('Cancellation is not possible after departure');
    }
    // Whole days remaining before departure (round trips use the OUTBOUND segment, FLT-12 a)
    const daysRemaining = Math.floor(msLeft / (24 * 60 * 60 * 1000));
    const tier = pickRefundTier(booking.cancellationPolicy.tiers, daysRemaining);
    const refundPercent = tier?.refundPercent ?? 0;
    const refundAmount = Math.round(booking.totalPrice * refundPercent) / 100;
    return { daysRemaining, tier, refundPercent, refundAmount };
  }

  // GET /api/flight-bookings/:id/refund-preview
  async refundPreview(bookingId: string, user: UserDocument) {
    const booking = await this.getOwnedBooking(bookingId, user._id);
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be cancelled');
    }
    const r = await this.computeRefund(booking);
    return {
      bookingId: booking._id,
      totalPaid: booking.totalPrice,
      daysBeforeDeparture: r.daysRemaining,
      tierApplied: r.tier,
      refundPercent: r.refundPercent,
      refundAmount: r.refundAmount,
      currency: PLATFORM_CURRENCY,
    };
  }

  // POST /api/flight-bookings/:id/cancel
  async cancel(bookingId: string, user: UserDocument) {
    const booking = await this.getOwnedBooking(bookingId, user._id);
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be cancelled');
    }
    const r = await this.computeRefund(booking);

    // Atomic confirmed -> cancelled: a double click cannot cancel (and refund) twice
    const cancelled = await this.bookingModel.findOneAndUpdate(
      { _id: booking._id, status: BookingStatus.CONFIRMED },
      { $set: { status: BookingStatus.CANCELLED, cancelledAt: new Date(), refundAmount: r.refundAmount } },
      { new: true },
    );
    if (!cancelled) throw new ConflictException('This booking was already cancelled');

    await this.releaseAllSeats(cancelled); // seats return to inventory

    // PAY-03: refund through Stripe only when the amount is positive
    let refund: any = null;
    if (r.refundAmount > 0 && cancelled.payment) {
      refund = await this.paymentsService.refund(
        cancelled.payment.toString(),
        r.refundAmount,
        'Cancelled by user (FLT-26)',
        { daysRemaining: r.daysRemaining, ...(r.tier ?? {}), refundPercent: r.refundPercent },
      );
    }

    await this.notificationsService.notify(
      cancelled.user,
      'booking_cancelled',
      `Your flight booking ${cancelled.reference} was cancelled. Refund: ${r.refundAmount} ${PLATFORM_CURRENCY.toUpperCase()}`,
      `/flight-bookings/${cancelled._id}`,
    );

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

  // ======================= airline moderator (FLT-29) + cancel flight (FLT-06) =======================

  private async getOwnedFlightForModerator(flightId: string, user: UserDocument) {
    if (!Types.ObjectId.isValid(flightId)) throw new NotFoundException('Flight not found');
    const flight = await this.flightModel.findById(flightId);
    if (!flight) throw new NotFoundException('Flight not found');
    this.airlinesService.assertOwnsAirline(user, flight.airline); // ACC-11
    return flight;
  }

  // All bookings that include this flight (outbound or return segment)
  private bookingsOfFlight(flightId: Types.ObjectId, statuses: BookingStatus[]) {
    return this.bookingModel
      .find({
        status: { $in: statuses },
        $or: [{ 'outbound.flight': flightId }, { 'returnSegment.flight': flightId }],
      })
      .sort({ createdAt: 1 });
  }

  private segmentFor(booking: FlightBookingDocument, flightId: Types.ObjectId): Segment {
    return booking.outbound.flight.equals(flightId) ? booking.outbound : booking.returnSegment!;
  }

  // GET /api/flights/:id/bookings (FLT-29)
  async bookingsForFlight(flightId: string, user: UserDocument) {
    const flight = await this.getOwnedFlightForModerator(flightId, user);
    const bookings = await this.bookingsOfFlight(flight._id, [BookingStatus.CONFIRMED, BookingStatus.CANCELLED]);
    return {
      flightId: flight._id,
      flightNumber: flight.flightNumber,
      flightStatus: flight.status,
      seatsRemaining: flight.cabins.map((c) => ({
        class: c.class,
        totalSeats: c.totalSeats,
        seatsRemaining: c.availableSeats,
      })),
      bookings: bookings.map((b) => ({
        reference: b.reference,
        status: b.status,
        cabinClass: this.segmentFor(b, flight._id).cabinClass,
        seats: b.seats,
        passengers: b.passengers.map((p) => `${p.firstName} ${p.lastName}`),
      })),
    };
  }

  // GET /api/flights/:id/passengers/export (FLT-29) - CSV text
  async passengersCsv(flightId: string, user: UserDocument): Promise<string> {
    const flight = await this.getOwnedFlightForModerator(flightId, user);
    const bookings = await this.bookingsOfFlight(flight._id, [BookingStatus.CONFIRMED]);
    // Quote every value and double inner quotes, so commas in names cannot break the CSV
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      ['reference', 'firstName', 'lastName', 'type', 'dateOfBirth', 'documentNumber', 'cabinClass', 'extraBags'].join(','),
    ];
    for (const b of bookings) {
      const seg = this.segmentFor(b, flight._id);
      for (const p of b.passengers) {
        lines.push(
          [b.reference, p.firstName, p.lastName, p.type, p.dateOfBirth.toISOString().slice(0, 10),
            p.documentNumber, seg.cabinClass, p.extraBags].map(esc).join(','),
        );
      }
    }
    return lines.join('\n');
  }

  // POST /api/flights/:id/cancel (FLT-06)
  async cancelFlight(flightId: string, user: UserDocument) {
    const flight = await this.getOwnedFlightForModerator(flightId, user);

    // Atomic Scheduled -> Cancelled (also hides it from search, FLT-30)
    const updated = await this.flightModel.findOneAndUpdate(
      { _id: flight._id, status: FlightStatus.SCHEDULED },
      { $set: { status: FlightStatus.CANCELLED } },
      { new: true },
    );
    if (!updated) throw new BadRequestException('Only scheduled flights can be cancelled');

    // Pending holds are released
    const held = await this.bookingsOfFlight(flight._id, [BookingStatus.HELD]);
    for (const b of held) await this.release(b._id.toString());

    // Confirmed bookings -> Cancelled with a 100% refund (PAY-03) + notification
    const confirmed = await this.bookingsOfFlight(flight._id, [BookingStatus.CONFIRMED]);
    let refundsIssued = 0;
    for (const b of confirmed) {
      const c = await this.bookingModel.findOneAndUpdate(
        { _id: b._id, status: BookingStatus.CONFIRMED },
        { $set: { status: BookingStatus.CANCELLED, cancelledAt: new Date(), refundAmount: b.totalPrice } },
        { new: true },
      );
      if (!c) continue;
      await this.releaseAllSeats(c); // also frees the other leg of a round trip
      if (c.payment && c.totalPrice > 0) {
        await this.paymentsService.refund(
          c.payment.toString(),
          c.totalPrice,
          `Flight ${flight.flightNumber} cancelled by the airline (FLT-06)`,
          { refundPercent: 100, cancelledByProvider: true },
        );
        refundsIssued++;
      }
      await this.notificationsService.notify(
        c.user,
        'flight_cancelled',
        `Flight ${flight.flightNumber} was cancelled by the airline. Booking ${c.reference} is cancelled with a 100% refund.`,
        `/flight-bookings/${c._id}`,
      );
    }

    return {
      flightId: updated._id,
      status: updated.status,
      holdsReleased: held.length,
      bookingsCancelled: confirmed.length,
      refundsIssued,
    };
  }

  // ======================= hold expiry job (FLT-22) =======================
  @Cron(CronExpression.EVERY_MINUTE)
  async expireHolds() {
    const expired = await this.bookingModel
      .find({ status: BookingStatus.HELD, holdExpiresAt: { $lt: new Date() } })
      .select('_id');
    for (const b of expired) {
      await this.release(b._id.toString());
    }
    if (expired.length > 0) this.logger.log(`Expired ${expired.length} flight hold(s)`);
  }

  // ======================= Part 0 contract (called by Payments) =======================

  // PAY-02: the provider policies shown before payment
  async getPolicies(bookingId: string, userId: Types.ObjectId | string) {
    const booking = await this.getOwnedBooking(bookingId, userId);
    return {
      bookingType: 'flight',
      bookingId: booking._id,
      baggagePolicy: booking.baggagePolicy,
      freeBaggagePerSegment: this.segmentsOf(booking).map((s) => ({
        cabinClass: s.cabinClass,
        bags: s.freeBags,
        maxKgPerBag: s.maxBagWeightKg,
      })),
      cancellationPolicy: booking.cancellationPolicy,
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

  // Amount to charge, computed on the server. Throws if not ready to pay.
  async getPayableAmount(bookingId: string, userId: Types.ObjectId | string) {
    const booking = await this.getOwnedBooking(bookingId, userId);
    this.assertActiveHold(booking);
    if (booking.passengers.length === 0) {
      throw new BadRequestException('Add passenger details first');
    }
    if (!booking.policyAcceptedAt) {
      throw new BadRequestException('You must accept the airline policies before paying');
    }
    return { amount: booking.totalPrice, currency: PLATFORM_CURRENCY };
  }

  // Called ONLY after Stripe verified the payment (webhook or server re-check).
  // Atomic held -> confirmed; returns null if the booking is no longer held.
  async confirm(bookingId: string, paymentId: string) {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const booking = await this.bookingModel.findOneAndUpdate(
          { _id: bookingId, status: BookingStatus.HELD },
          {
            $set: {
              status: BookingStatus.CONFIRMED,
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
          `Your flight booking ${booking.reference} is confirmed`,
          `/flight-bookings/${booking._id}`,
        );
        return booking;
      } catch (err: any) {
        if (err?.code === 11000) continue; // reference collision -> try a new one
        throw err;
      }
    }
    throw new ConflictException('Could not generate a unique booking reference');
  }

  // Payment failed for good / hold expired -> expired + seats returned.
  // Atomic held -> expired: only ONE caller can win, so seats are returned exactly once.
  async release(bookingId: string) {
    const booking = await this.bookingModel.findOneAndUpdate(
      { _id: bookingId, status: BookingStatus.HELD },
      { $set: { status: BookingStatus.EXPIRED, holdExpiresAt: null } },
      { new: true },
    );
    if (!booking) return false;
    // PAY-01: when the hold expires, its open PaymentIntent is cancelled
    await this.paymentsService.cancelPendingFor('flight', bookingId);
    await this.releaseAllSeats(booking);
    return true;
  }
}



